import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import {
  connectGmailWithCode,
  disconnectGmail,
  getGmailConsentUrl,
  syncGmailForUser,
} from '../services/gmail.service';
import { classificationToStatus } from '../utils/statusMachine';

export const reviewEmailEventSchema = z.object({
  classification: z.enum([
    'interview',
    'rejection',
    'assessment',
    'offer',
    'application_received',
    'other',
  ]),
  applyStatusUpdate: z.boolean().default(true),
});

export async function connectGmail(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const stateToken = jwt.sign(
      { userId: req.user!.userId, purpose: 'gmail_oauth' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '10m' }
    );
    const url = getGmailConsentUrl(stateToken);
    res.json({ url });
  } catch (err) {
    next(err);
  }
}

export async function gmailCallback(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { code, state, error } = req.query as {
      code?: string;
      state?: string;
      error?: string;
    };

    if (error || !code || !state) {
      res.redirect(`${env.CLIENT_URL}/settings?gmail=error`);
      return;
    }

    let decoded: { userId: string; purpose: string };
    try {
      decoded = jwt.verify(state, env.JWT_ACCESS_SECRET) as {
        userId: string;
        purpose: string;
      };
    } catch {
      res.redirect(`${env.CLIENT_URL}/settings?gmail=invalid_state`);
      return;
    }

    if (decoded.purpose !== 'gmail_oauth') {
      res.redirect(`${env.CLIENT_URL}/settings?gmail=invalid_state`);
      return;
    }

    await connectGmailWithCode(decoded.userId, code);
    res.redirect(`${env.CLIENT_URL}/settings?gmail=connected`);
  } catch (err) {
    next(err);
  }
}

export async function getGmailStatus(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const connection = await prisma.gmailConnection.findUnique({
      where: { userId: req.user!.userId },
      select: { status: true, lastSyncedAt: true },
    });

    res.json({
      connected: connection?.status === 'active',
      status: connection?.status ?? 'disconnected',
      lastSyncedAt: connection?.lastSyncedAt ?? null,
    });
  } catch (err) {
    next(err);
  }
}

export async function manualSyncGmail(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await syncGmailForUser(req.user!.userId);
    res.json({ result });
  } catch (err) {
    next(err);
  }
}

export async function disconnectGmailHandler(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await disconnectGmail(req.user!.userId);
    res.json({ message: 'Gmail disconnected and tokens deleted' });
  } catch (err) {
    next(err);
  }
}

export async function listGmailEvents(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const events = await prisma.emailEvent.findMany({
      where: {
        application: { userId },
      },
      orderBy: { receivedAt: 'desc' },
      take: 50,
      include: {
        application: {
          select: { id: true, company: true, roleTitle: true, status: true },
        },
      },
    });
    res.json({ events });
  } catch (err) {
    next(err);
  }
}

export async function reviewEmailEvent(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);
    const { classification, applyStatusUpdate } = req.body as z.infer<
      typeof reviewEmailEventSchema
    >;

    const event = await prisma.emailEvent.findFirst({
      where: { id, application: { userId } },
      include: { application: true },
    });

    if (!event) {
      return next(new AppError(404, 'Email event not found'));
    }

    const nextStatus = classificationToStatus(classification);

    const updated = await prisma.$transaction(async (tx) => {
      const updatedEvent = await tx.emailEvent.update({
        where: { id },
        data: {
          classification,
          isReviewed: true,
          suggestedStatus: nextStatus,
        },
      });

      if (applyStatusUpdate && nextStatus && event.application.status !== nextStatus) {
        await tx.application.update({
          where: { id: event.applicationId },
          data: { status: nextStatus },
        });
        await tx.statusHistory.create({
          data: {
            applicationId: event.applicationId,
            fromStatus: event.application.status,
            toStatus: nextStatus,
            source: 'email',
            emailEventId: id,
          },
        });
      }

      return updatedEvent;
    });

    res.json({ event: updated });
  } catch (err) {
    next(err);
  }
}
