import { ApplicationStatus, DocumentType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { APPLICATION_STATUSES, STATUS_LABELS } from '../utils/statusMachine';

export interface AnalyticsApplicationInput {
  id: string;
  status: ApplicationStatus;
  dateApplied: Date | null;
  createdAt: Date;
  resumeVersionId: string | null;
  statusHistory: Array<{
    fromStatus: ApplicationStatus | null;
    toStatus: ApplicationStatus;
    changedAt: Date;
  }>;
  emailEvents: Array<{
    classification: string;
    receivedAt: Date;
  }>;
}

export interface AnalyticsDocumentInput {
  id: string;
  name: string;
  versionLabel: string | null;
  type: DocumentType;
}

export interface AnalyticsSummary {
  totalApplications: number;
  appliedCount: number;
  activeCount: number;
  interviewCount: number;
  offerCount: number;
  rejectedCount: number;
  responseRate: number;
  offerRate: number;
  avgDaysToFirstReply: number | null;
}

export interface FunnelStage {
  status: ApplicationStatus;
  label: string;
  count: number;
  reachedCount: number;
  conversionFromApplied: number;
}

export interface WeeklyActivityPoint {
  week: string;
  applications: number;
}

export interface ResumePerformancePoint {
  documentId: string;
  name: string;
  versionLabel: string;
  totalApplications: number;
  callbacks: number;
  offers: number;
  callbackRate: number;
}

const CALLBACK_STATUSES = new Set<ApplicationStatus>([
  'ONLINE_ASSESSMENT',
  'INTERVIEW',
  'OFFER',
]);

export function computeAnalyticsSummary(apps: AnalyticsApplicationInput[]): AnalyticsSummary {
  const totalApplications = apps.length;
  const nonWishlist = apps.filter((a) => a.status !== 'WISHLIST');
  const appliedCount = nonWishlist.length;
  const activeCount = apps.filter(
    (a) => a.status !== 'REJECTED' && a.status !== 'OFFER'
  ).length;
  const interviewCount = apps.filter(
    (a) =>
      a.status === 'INTERVIEW' ||
      a.status === 'OFFER' ||
      a.statusHistory.some((h) => h.toStatus === 'INTERVIEW')
  ).length;
  const offerCount = apps.filter((a) => a.status === 'OFFER').length;
  const rejectedCount = apps.filter((a) => a.status === 'REJECTED').length;

  const respondedApps = nonWishlist.filter((app) => {
    const reachedCallback =
      CALLBACK_STATUSES.has(app.status) ||
      app.statusHistory.some((h) => CALLBACK_STATUSES.has(h.toStatus));
    const hasRecruiterEmail = app.emailEvents.some(
      (e) => e.classification !== 'application_received' && e.classification !== 'other'
    );
    return reachedCallback || hasRecruiterEmail || app.status === 'REJECTED';
  });

  const responseRate =
    appliedCount > 0 ? Math.round((respondedApps.length / appliedCount) * 1000) / 10 : 0;
  const offerRate =
    appliedCount > 0 ? Math.round((offerCount / appliedCount) * 1000) / 10 : 0;

  const replyDurationsDays: number[] = [];
  for (const app of nonWishlist) {
    const startDate = app.dateApplied || app.createdAt;
    const replyTimestamps: number[] = [];

    for (const h of app.statusHistory) {
      if (
        h.toStatus === 'ONLINE_ASSESSMENT' ||
        h.toStatus === 'INTERVIEW' ||
        h.toStatus === 'OFFER' ||
        h.toStatus === 'REJECTED'
      ) {
        replyTimestamps.push(h.changedAt.getTime());
      }
    }
    for (const e of app.emailEvents) {
      if (e.classification !== 'application_received' && e.classification !== 'other') {
        replyTimestamps.push(e.receivedAt.getTime());
      }
    }

    if (replyTimestamps.length > 0) {
      const earliestReply = Math.min(...replyTimestamps);
      const diffDays = (earliestReply - startDate.getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays >= 0) {
        replyDurationsDays.push(diffDays);
      }
    }
  }

  const avgDaysToFirstReply =
    replyDurationsDays.length > 0
      ? Math.round(
          (replyDurationsDays.reduce((acc, d) => acc + d, 0) / replyDurationsDays.length) *
            10
        ) / 10
      : null;

  return {
    totalApplications,
    appliedCount,
    activeCount,
    interviewCount,
    offerCount,
    rejectedCount,
    responseRate,
    offerRate,
    avgDaysToFirstReply,
  };
}

export function computeFunnel(apps: AnalyticsApplicationInput[]): FunnelStage[] {
  const appliedBase = apps.filter((a) => a.status !== 'WISHLIST').length;

  return APPLICATION_STATUSES.map((status) => {
    const count = apps.filter((a) => a.status === status).length;
    const reachedCount = apps.filter((a) => {
      if (a.status === status) return true;
      if (a.statusHistory.some((h) => h.toStatus === status)) return true;
      if (status === 'APPLIED' && a.status !== 'WISHLIST') return true;
      if (status === 'ONLINE_ASSESSMENT' && (a.status === 'INTERVIEW' || a.status === 'OFFER')) {
        return a.statusHistory.some((h) => h.toStatus === 'ONLINE_ASSESSMENT');
      }
      if (status === 'INTERVIEW' && a.status === 'OFFER') return true;
      return false;
    }).length;

    const conversionFromApplied =
      appliedBase > 0 ? Math.round((reachedCount / appliedBase) * 1000) / 10 : 0;

    return {
      status,
      label: STATUS_LABELS[status],
      count,
      reachedCount,
      conversionFromApplied,
    };
  });
}

function getWeekStartIso(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1);
  d.setUTCDate(diff);
  return d.toISOString().slice(0, 10);
}

export function computeWeeklyActivity(
  apps: Array<Pick<AnalyticsApplicationInput, 'dateApplied' | 'createdAt'>>
): WeeklyActivityPoint[] {
  const counts = new Map<string, number>();

  for (const app of apps) {
    const refDate = app.dateApplied || app.createdAt;
    const weekKey = getWeekStartIso(refDate);
    counts.set(weekKey, (counts.get(weekKey) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([week, applications]) => ({ week, applications }));
}

export function computeResumePerformance(
  apps: AnalyticsApplicationInput[],
  documents: AnalyticsDocumentInput[]
): ResumePerformancePoint[] {
  const resumes = documents.filter((d) => d.type === 'resume');
  return resumes.map((doc) => {
    const linked = apps.filter((a) => a.resumeVersionId === doc.id);
    const callbacks = linked.filter(
      (a) =>
        CALLBACK_STATUSES.has(a.status) ||
        a.statusHistory.some((h) => CALLBACK_STATUSES.has(h.toStatus))
    ).length;
    const offers = linked.filter((a) => a.status === 'OFFER').length;
    const callbackRate =
      linked.length > 0 ? Math.round((callbacks / linked.length) * 1000) / 10 : 0;

    return {
      documentId: doc.id,
      name: doc.name,
      versionLabel: doc.versionLabel || doc.name,
      totalApplications: linked.length,
      callbacks,
      offers,
      callbackRate,
    };
  });
}

async function fetchUserAnalyticsData(userId: string) {
  return prisma.application.findMany({
    where: { userId },
    select: {
      id: true,
      status: true,
      dateApplied: true,
      createdAt: true,
      resumeVersionId: true,
      statusHistory: {
        select: { fromStatus: true, toStatus: true, changedAt: true },
      },
      emailEvents: {
        select: { classification: true, receivedAt: true },
      },
    },
  });
}

export async function getSummaryForUser(userId: string) {
  const apps = await fetchUserAnalyticsData(userId);
  return computeAnalyticsSummary(apps);
}

export async function getFunnelForUser(userId: string) {
  const apps = await fetchUserAnalyticsData(userId);
  return computeFunnel(apps);
}

export async function getWeeklyForUser(userId: string) {
  const apps = await fetchUserAnalyticsData(userId);
  return computeWeeklyActivity(apps);
}

export async function getResumePerformanceForUser(userId: string) {
  const [apps, documents] = await Promise.all([
    fetchUserAnalyticsData(userId),
    prisma.document.findMany({
      where: { userId, type: 'resume' },
      select: { id: true, name: true, versionLabel: true, type: true },
    }),
  ]);
  return computeResumePerformance(apps, documents);
}
