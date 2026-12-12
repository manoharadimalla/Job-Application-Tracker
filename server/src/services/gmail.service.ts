import { google } from 'googleapis';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { decryptToken, encryptToken } from '../utils/crypto';
import { classifyEmailWithFallback } from './classifier.service';
import { matchEmailWithSignal } from './emailMatch.service';
import { classificationToStatus, shouldAutoAdvanceStatus } from '../utils/statusMachine';
import { AppError } from '../middleware/errorHandler';
import { logger } from '../config/logger';

const GMAIL_READONLY_SCOPE = ['https://www.googleapis.com/auth/gmail.readonly'];

function createOAuthClient() {
  return new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GMAIL_CALLBACK_URL
  );
}

export function getGmailConsentUrl(stateToken: string): string {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new AppError(503, 'Google OAuth credentials are not configured on the server');
  }
  const client = createOAuthClient();
  return client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: GMAIL_READONLY_SCOPE,
    state: stateToken,
  });
}

export async function connectGmailWithCode(userId: string, code: string): Promise<void> {
  const client = createOAuthClient();
  const { tokens } = await client.getToken(code);

  if (!tokens.refresh_token) {
    const existing = await prisma.gmailConnection.findUnique({ where: { userId } });
    if (!existing) {
      throw new AppError(
        400,
        'Google did not return a refresh token. Please revoke previous access and try connecting again.'
      );
    }
    await prisma.gmailConnection.update({
      where: { userId },
      data: { status: 'active' },
    });
    return;
  }

  const encryptedRefreshToken = encryptToken(tokens.refresh_token);

  await prisma.gmailConnection.upsert({
    where: { userId },
    create: {
      userId,
      encryptedRefreshToken,
      status: 'active',
    },
    update: {
      encryptedRefreshToken,
      status: 'active',
    },
  });
}

export async function disconnectGmail(userId: string): Promise<void> {
  const connection = await prisma.gmailConnection.findUnique({ where: { userId } });
  if (!connection) return;

  try {
    const refreshToken = decryptToken(connection.encryptedRefreshToken);
    if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
      const client = createOAuthClient();
      await client.revokeToken(refreshToken).catch(() => {});
    }
  } catch {
    // Ignore decryption/revocation errors and proceed with token deletion
  }

  await prisma.gmailConnection.delete({ where: { userId } });
}

export interface IncomingGmailMessage {
  gmailMessageId: string;
  sender: string;
  subject: string;
  snippet: string;
  receivedAt: Date;
}

export interface SyncResult {
  scanned: number;
  matched: number;
  updated: number;
  pendingReview: number;
}

export async function processIncomingEmailsForUser(
  userId: string,
  messages: IncomingGmailMessage[]
): Promise<SyncResult> {
  const applications = await prisma.application.findMany({
    where: { userId },
    select: {
      id: true,
      company: true,
      roleTitle: true,
      jobUrl: true,
      status: true,
      updatedAt: true,
    },
  });

  let matched = 0;
  let updated = 0;
  let pendingReview = 0;

  for (const msg of messages) {
    const existingEvent = await prisma.emailEvent.findUnique({
      where: { gmailMessageId: msg.gmailMessageId },
    });
    if (existingEvent) {
      continue;
    }

    const match = matchEmailWithSignal(
      applications,
      msg.sender,
      msg.subject,
      msg.snippet
    );

    if (!match) {
      // Privacy rule: discard unrelated emails immediately without storing
      continue;
    }

    const matchedApp = match.application;
    matched++;
    const result = await classifyEmailWithFallback(msg.subject, msg.snippet);
    const needsReview = result.needsReview || !match.strongSignal;
    const targetStatus = classificationToStatus(result.classification);
    const canAdvance = targetStatus ? shouldAutoAdvanceStatus(matchedApp.status, targetStatus) : false;

    const emailEvent = await prisma.emailEvent.create({
      data: {
        applicationId: matchedApp.id,
        gmailMessageId: msg.gmailMessageId,
        sender: msg.sender.slice(0, 255),
        subject: msg.subject.slice(0, 500),
        snippet: msg.snippet.slice(0, 1000),
        classification: result.classification,
        confidence: result.confidence,
        suggestedStatus: canAdvance ? targetStatus : null,
        isReviewed: !(canAdvance && needsReview),
        receivedAt: msg.receivedAt,
      },
    });

    if (canAdvance && targetStatus && !needsReview) {
      await prisma.$transaction([
        prisma.application.update({
          where: { id: matchedApp.id },
          data: { status: targetStatus },
        }),
        prisma.statusHistory.create({
          data: {
            applicationId: matchedApp.id,
            fromStatus: matchedApp.status,
            toStatus: targetStatus,
            source: 'email',
            emailEventId: emailEvent.id,
          },
        }),
        prisma.notification.create({
          data: {
            userId,
            applicationId: matchedApp.id,
            type: 'email_status_update',
            message: `${matchedApp.company} (${matchedApp.roleTitle}) moved to ${targetStatus.replace(/_/g, ' ')} based on a recruiter email.`,
          },
        }),
      ]);
      matchedApp.status = targetStatus;
      updated++;
    } else if (canAdvance && targetStatus && needsReview) {
      pendingReview++;
      await prisma.notification.create({
        data: {
          userId,
          applicationId: matchedApp.id,
          type: 'email_review',
          message: `Review suggested update for ${matchedApp.company}: email looks like ${result.classification} (${Math.round(result.confidence * 100)}% confidence).`,
        },
      });
    } else if (result.classification === 'application_received') {
      await prisma.notification.create({
        data: {
          userId,
          applicationId: matchedApp.id,
          type: 'email_logged',
          message: `Logged application confirmation email from ${matchedApp.company}.`,
        },
      });
    }
  }

  return {
    scanned: messages.length,
    matched,
    updated,
    pendingReview,
  };
}

export async function syncGmailForUser(userId: string): Promise<SyncResult> {
  const connection = await prisma.gmailConnection.findUnique({ where: { userId } });
  if (!connection || connection.status !== 'active') {
    throw new AppError(400, 'Gmail is not connected for this account');
  }

  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new AppError(503, 'Google OAuth credentials are not configured on the server');
  }

  const refreshToken = decryptToken(connection.encryptedRefreshToken);
  const authClient = createOAuthClient();
  authClient.setCredentials({ refresh_token: refreshToken });

  const gmail = google.gmail({ version: 'v1', auth: authClient });

  let query = 'newer_than:7d';
  if (connection.lastSyncedAt) {
    const epochSeconds = Math.floor(connection.lastSyncedAt.getTime() / 1000) - 60;
    if (epochSeconds > 0) {
      query = `after:${epochSeconds}`;
    }
  }

  const listResponse = await gmail.users.messages.list({
    userId: 'me',
    q: query,
    maxResults: 50,
  });

  const messageRefs = listResponse.data.messages || [];
  const incoming: IncomingGmailMessage[] = [];

  for (const ref of messageRefs) {
    if (!ref.id) continue;
    try {
      const detail = await gmail.users.messages.get({
        userId: 'me',
        id: ref.id,
        format: 'metadata',
        metadataHeaders: ['From', 'Subject', 'Date'],
      });
      const headers = detail.data.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

      const internalDate = detail.data.internalDate
        ? new Date(Number(detail.data.internalDate))
        : new Date();

      incoming.push({
        gmailMessageId: ref.id,
        sender: getHeader('From') || 'unknown',
        subject: getHeader('Subject') || '(No Subject)',
        snippet: detail.data.snippet || '',
        receivedAt: internalDate,
      });
    } catch (err) {
      logger.warn({ err, messageId: ref.id }, 'Failed to fetch Gmail message metadata');
    }
  }

  const syncResult = await processIncomingEmailsForUser(userId, incoming);

  await prisma.gmailConnection.update({
    where: { userId },
    data: { lastSyncedAt: new Date() },
  });

  return syncResult;
}
