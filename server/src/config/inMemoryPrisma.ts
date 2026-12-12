import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

let seq = 1;
const nextId = (prefix: string) => `${prefix}_${seq++}`;

function matchesWhere(item: Record<string, any>, where: Record<string, any> | undefined): boolean {
  if (!where) return true;
  for (const [key, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (key === 'OR' && Array.isArray(cond)) {
      if (!cond.some((sub) => matchesWhere(item, sub))) return false;
      continue;
    }
    if (key === 'application' && cond && typeof cond === 'object') {
      // Handled by caller when needed
      continue;
    }
    const val = item[key];
    if (cond === null) {
      if (val !== null && val !== undefined) return false;
      continue;
    }
    if (typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
      if ('contains' in cond) {
        const needle = String(cond.contains).toLowerCase();
        const hay = String(val ?? '').toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      if ('has' in cond) {
        if (!Array.isArray(val) || !val.includes(cond.has)) return false;
      }
      if ('lte' in cond) {
        const d = val instanceof Date ? val.getTime() : new Date(val).getTime();
        const target = cond.lte instanceof Date ? cond.lte.getTime() : new Date(cond.lte).getTime();
        if (d > target) return false;
      }
      continue;
    }
    if (val !== cond) return false;
  }
  return true;
}

export function createInMemoryPrisma(): PrismaClient {
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000);

  const demoUserId = 'user_demo_1';
  const users: any[] = [
    {
      id: demoUserId,
      name: 'Alex Rivera',
      email: 'demo@jobtracker.dev',
      passwordHash: bcrypt.hashSync('DemoPass123!', 10),
      googleId: null,
      avatarUrl: null,
      emailNotifications: true,
      weeklySummary: true,
      createdAt: daysAgo(25),
    },
  ];

  const documents: any[] = [
    {
      id: 'doc_res_1',
      userId: demoUserId,
      name: 'Alex_Rivera_SWE_2026_v1.pdf',
      type: 'resume',
      fileUrl: 'https://example.com/resumes/swe-v1.pdf',
      versionLabel: 'SWE v1 (General)',
      createdAt: daysAgo(24),
    },
    {
      id: 'doc_res_2',
      userId: demoUserId,
      name: 'Alex_Rivera_Backend_v2.pdf',
      type: 'resume',
      fileUrl: 'https://example.com/resumes/backend-v2.pdf',
      versionLabel: 'Backend v2 (Node/Go)',
      createdAt: daysAgo(20),
    },
  ];

  const applications: any[] = [
    {
      id: 'app_1',
      userId: demoUserId,
      company: 'Stripe',
      roleTitle: 'Software Engineer Intern',
      jobUrl: 'https://stripe.com/jobs/listing/swe-intern',
      location: 'San Francisco, CA',
      salaryRange: '$55/hr',
      source: 'Careers Page',
      status: 'INTERVIEW',
      dateApplied: daysAgo(14),
      notes: 'Completed HackerRank with 100% score. System design round next.',
      tags: ['fintech', 'backend'],
      resumeVersionId: 'doc_res_2',
      createdAt: daysAgo(14),
      updatedAt: daysAgo(4),
    },
    {
      id: 'app_2',
      userId: demoUserId,
      company: 'Linear',
      roleTitle: 'Full Stack Engineer',
      jobUrl: 'https://linear.app/careers',
      location: 'Remote',
      salaryRange: '$165k - $195k',
      source: 'LinkedIn',
      status: 'ONLINE_ASSESSMENT',
      dateApplied: daysAgo(9),
      notes: 'Take-home React + TypeScript state sync exercise.',
      tags: ['typescript', 'react'],
      resumeVersionId: 'doc_res_1',
      createdAt: daysAgo(9),
      updatedAt: daysAgo(5),
    },
    {
      id: 'app_3',
      userId: demoUserId,
      company: 'Vercel',
      roleTitle: 'Frontend Platform Intern',
      jobUrl: 'https://vercel.com/careers',
      location: 'Remote',
      salaryRange: '$52/hr',
      source: 'Referral',
      status: 'OFFER',
      dateApplied: daysAgo(21),
      notes: 'Received verbal offer on Tuesday!',
      tags: ['nextjs', 'frontend'],
      resumeVersionId: 'doc_res_2',
      createdAt: daysAgo(21),
      updatedAt: daysAgo(2),
    },
    {
      id: 'app_4',
      userId: demoUserId,
      company: 'Datadog',
      roleTitle: 'Backend Engineer Intern',
      jobUrl: 'https://careers.datadoghq.com',
      location: 'New York, NY',
      salaryRange: '$50/hr',
      source: 'LinkedIn',
      status: 'APPLIED',
      dateApplied: daysAgo(6),
      notes: null,
      tags: ['observability', 'go'],
      resumeVersionId: 'doc_res_2',
      createdAt: daysAgo(6),
      updatedAt: daysAgo(6),
    },
    {
      id: 'app_5',
      userId: demoUserId,
      company: 'Figma',
      roleTitle: 'Product Engineer Intern',
      jobUrl: 'https://figma.com/careers',
      location: 'San Francisco, CA',
      salaryRange: null,
      source: 'Careers Page',
      status: 'WISHLIST',
      dateApplied: null,
      notes: 'Reach out to alumni referral before applying.',
      tags: ['design-tools'],
      resumeVersionId: 'doc_res_1',
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
    {
      id: 'app_6',
      userId: demoUserId,
      company: 'Airbnb',
      roleTitle: 'Software Engineer Intern',
      jobUrl: 'https://careers.airbnb.com',
      location: 'Seattle, WA',
      salaryRange: '$54/hr',
      source: 'Careers Page',
      status: 'REJECTED',
      dateApplied: daysAgo(18),
      notes: null,
      tags: ['marketplace'],
      resumeVersionId: 'doc_res_1',
      createdAt: daysAgo(18),
      updatedAt: daysAgo(11),
    },
  ];

  const statusHistory: any[] = [
    { id: 'hist_1', applicationId: 'app_1', fromStatus: null, toStatus: 'APPLIED', changedAt: daysAgo(14), source: 'manual', emailEventId: null },
    { id: 'hist_2', applicationId: 'app_1', fromStatus: 'APPLIED', toStatus: 'ONLINE_ASSESSMENT', changedAt: daysAgo(10), source: 'email', emailEventId: 'ev_1' },
    { id: 'hist_3', applicationId: 'app_1', fromStatus: 'ONLINE_ASSESSMENT', toStatus: 'INTERVIEW', changedAt: daysAgo(4), source: 'email', emailEventId: null },
    { id: 'hist_4', applicationId: 'app_2', fromStatus: null, toStatus: 'APPLIED', changedAt: daysAgo(9), source: 'manual', emailEventId: null },
    { id: 'hist_5', applicationId: 'app_2', fromStatus: 'APPLIED', toStatus: 'ONLINE_ASSESSMENT', changedAt: daysAgo(5), source: 'email', emailEventId: null },
    { id: 'hist_6', applicationId: 'app_3', fromStatus: null, toStatus: 'APPLIED', changedAt: daysAgo(21), source: 'manual', emailEventId: null },
    { id: 'hist_7', applicationId: 'app_3', fromStatus: 'APPLIED', toStatus: 'INTERVIEW', changedAt: daysAgo(12), source: 'email', emailEventId: null },
    { id: 'hist_8', applicationId: 'app_3', fromStatus: 'INTERVIEW', toStatus: 'OFFER', changedAt: daysAgo(2), source: 'email', emailEventId: null },
    { id: 'hist_9', applicationId: 'app_4', fromStatus: null, toStatus: 'APPLIED', changedAt: daysAgo(6), source: 'manual', emailEventId: null },
    { id: 'hist_10', applicationId: 'app_5', fromStatus: null, toStatus: 'WISHLIST', changedAt: daysAgo(3), source: 'manual', emailEventId: null },
    { id: 'hist_11', applicationId: 'app_6', fromStatus: null, toStatus: 'APPLIED', changedAt: daysAgo(18), source: 'manual', emailEventId: null },
    { id: 'hist_12', applicationId: 'app_6', fromStatus: 'APPLIED', toStatus: 'REJECTED', changedAt: daysAgo(11), source: 'email', emailEventId: null },
  ];

  const reminders: any[] = [
    {
      id: 'rem_1',
      applicationId: 'app_1',
      userId: demoUserId,
      type: 'interview',
      remindAt: new Date(now.getTime() + 2 * 86400000),
      message: 'Prepare distributed rate-limiter design notes before Stripe interview',
      status: 'pending',
      createdAt: daysAgo(3),
    },
  ];

  const applicationDocuments: any[] = [];

  const emailEvents: any[] = [
    {
      id: 'ev_1',
      applicationId: 'app_1',
      gmailMessageId: 'demo-msg-stripe-1',
      sender: 'recruiting@stripe.com',
      subject: 'Your HackerRank Online Assessment for Stripe',
      snippet: 'Thank you for applying! Please complete the coding challenge within 7 days.',
      classification: 'assessment',
      confidence: 0.92,
      suggestedStatus: 'ONLINE_ASSESSMENT',
      isReviewed: true,
      receivedAt: daysAgo(10),
    },
  ];

  const gmailConnections: any[] = [];
  const refreshTokens: any[] = [];

  const notifications: any[] = [
    {
      id: 'notif_1',
      userId: demoUserId,
      applicationId: 'app_3',
      message: 'Vercel (Frontend Platform Intern) moved to OFFER based on a recruiter email.',
      type: 'email_status_update',
      isRead: false,
      createdAt: daysAgo(2),
    },
  ];

  const hydrateApp = (app: any) => ({
    ...app,
    resumeVersion: documents.find((d) => d.id === app.resumeVersionId) || null,
    attachments: applicationDocuments
      .filter((ad) => ad.applicationId === app.id)
      .map((ad) => ({
        ...ad,
        document: documents.find((d) => d.id === ad.documentId),
      }))
      .filter((ad) => ad.document),
    statusHistory: statusHistory
      .filter((h) => h.applicationId === app.id)
      .sort((a, b) => b.changedAt.getTime() - a.changedAt.getTime())
      .map((h) => ({
        ...h,
        emailEvent: emailEvents.find((e) => e.id === h.emailEventId) || null,
      })),
    reminders: reminders
      .filter((r) => r.applicationId === app.id)
      .sort((a, b) => a.remindAt.getTime() - b.remindAt.getTime()),
    emailEvents: emailEvents
      .filter((e) => e.applicationId === app.id)
      .sort((a, b) => b.receivedAt.getTime() - a.receivedAt.getTime()),
    _count: {
      reminders: reminders.filter((r) => r.applicationId === app.id).length,
      emailEvents: emailEvents.filter((e) => e.applicationId === app.id).length,
    },
  });

  const client: any = {
    user: {
      findUnique: async ({ where, include }: any) => {
        const u = users.find((x) => matchesWhere(x, where));
        if (!u) return null;
        if (include?.gmailConnection) {
          return {
            ...u,
            gmailConnection: gmailConnections.find((g) => g.userId === u.id) || null,
          };
        }
        return { ...u };
      },
      findFirst: async ({ where }: any) => {
        const u = users.find((x) => matchesWhere(x, where));
        return u ? { ...u } : null;
      },
      findMany: async ({ where }: any = {}) => users.filter((u) => matchesWhere(u, where)),
      create: async ({ data }: any) => {
        const u = {
          id: nextId('user'),
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash ?? null,
          googleId: data.googleId ?? null,
          avatarUrl: data.avatarUrl ?? null,
          emailNotifications: data.emailNotifications ?? true,
          weeklySummary: data.weeklySummary ?? true,
          createdAt: new Date(),
        };
        users.push(u);
        return { ...u };
      },
      update: async ({ where, data }: any) => {
        const idx = users.findIndex((x) => matchesWhere(x, where));
        if (idx === -1) throw new Error('User not found');
        users[idx] = { ...users[idx], ...data };
        return { ...users[idx] };
      },
    },
    application: {
      findMany: async ({ where, orderBy, skip = 0, take }: any = {}) => {
        let list = applications.filter((a) => matchesWhere(a, where)).map(hydrateApp);
        if (orderBy?.updatedAt === 'desc') list.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
        if (orderBy?.createdAt === 'desc') list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        if (orderBy?.createdAt === 'asc') list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        if (orderBy?.company === 'asc') list.sort((a, b) => a.company.localeCompare(b.company));
        if (take !== undefined) list = list.slice(skip, skip + take);
        return list;
      },
      count: async ({ where }: any = {}) => applications.filter((a) => matchesWhere(a, where)).length,
      findFirst: async ({ where }: any) => {
        const a = applications.find((x) => matchesWhere(x, where));
        return a ? hydrateApp(a) : null;
      },
      create: async ({ data }: any) => {
        const a = {
          id: nextId('app'),
          userId: data.userId,
          company: data.company,
          roleTitle: data.roleTitle,
          jobUrl: data.jobUrl ?? null,
          location: data.location ?? null,
          salaryRange: data.salaryRange ?? null,
          source: data.source ?? null,
          status: data.status ?? 'WISHLIST',
          dateApplied: data.dateApplied ?? null,
          notes: data.notes ?? null,
          tags: data.tags ?? [],
          resumeVersionId: data.resumeVersionId ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        applications.push(a);
        if (data.statusHistory?.create) {
          statusHistory.push({
            id: nextId('hist'),
            applicationId: a.id,
            fromStatus: data.statusHistory.create.fromStatus ?? null,
            toStatus: data.statusHistory.create.toStatus,
            changedAt: data.statusHistory.create.changedAt ?? new Date(),
            source: data.statusHistory.create.source ?? 'manual',
            emailEventId: null,
          });
        }
        return hydrateApp(a);
      },
      update: async ({ where, data }: any) => {
        const idx = applications.findIndex((x) => matchesWhere(x, where));
        if (idx === -1) throw new Error('Application not found');
        applications[idx] = { ...applications[idx], ...data, updatedAt: new Date() };
        return hydrateApp(applications[idx]);
      },
      delete: async ({ where }: any) => {
        const idx = applications.findIndex((x) => matchesWhere(x, where));
        if (idx === -1) throw new Error('Application not found');
        const [removed] = applications.splice(idx, 1);
        return removed;
      },
    },
    statusHistory: {
      findMany: async ({ where, take }: any = {}) => {
        const userId = where?.application?.userId;
        let list = statusHistory
          .filter((h) => {
            if (!userId) return true;
            const app = applications.find((a) => a.id === h.applicationId);
            return app?.userId === userId;
          })
          .sort((a, b) => b.changedAt.getTime() - a.changedAt.getTime())
          .map((h) => ({
            ...h,
            application: applications.find((a) => a.id === h.applicationId),
          }));
        if (take) list = list.slice(0, take);
        return list;
      },
      create: async ({ data }: any) => {
        const h = {
          id: nextId('hist'),
          applicationId: data.applicationId,
          fromStatus: data.fromStatus ?? null,
          toStatus: data.toStatus,
          changedAt: data.changedAt ?? new Date(),
          source: data.source ?? 'manual',
          emailEventId: data.emailEventId ?? null,
        };
        statusHistory.push(h);
        return h;
      },
    },
    reminder: {
      findMany: async ({ where, take }: any = {}) => {
        let list = reminders
          .filter((r) => matchesWhere(r, where))
          .sort((a, b) => a.remindAt.getTime() - b.remindAt.getTime())
          .map((r) => ({
            ...r,
            user: users.find((u) => u.id === r.userId),
            application: applications.find((a) => a.id === r.applicationId),
          }));
        if (take) list = list.slice(0, take);
        return list;
      },
      findFirst: async ({ where }: any) => reminders.find((r) => matchesWhere(r, where)) || null,
      create: async ({ data }: any) => {
        const r = {
          id: nextId('rem'),
          ...data,
          createdAt: new Date(),
        };
        reminders.push(r);
        return r;
      },
      update: async ({ where, data }: any) => {
        const idx = reminders.findIndex((r) => matchesWhere(r, where));
        if (idx === -1) throw new Error('Reminder not found');
        reminders[idx] = { ...reminders[idx], ...data };
        return reminders[idx];
      },
      delete: async ({ where }: any) => {
        const idx = reminders.findIndex((r) => matchesWhere(r, where));
        if (idx === -1) throw new Error('Reminder not found');
        return reminders.splice(idx, 1)[0];
      },
    },
    document: {
      findMany: async ({ where }: any = {}) =>
        documents
          .filter((d) => matchesWhere(d, where))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .map((d) => ({
            ...d,
            _count: {
              resumeApplications: applications.filter((a) => a.resumeVersionId === d.id).length,
              attachments: applicationDocuments.filter((ad) => ad.documentId === d.id).length,
            },
          })),
      findFirst: async ({ where }: any) => documents.find((d) => matchesWhere(d, where)) || null,
      create: async ({ data }: any) => {
        const d = {
          id: nextId('doc'),
          userId: data.userId,
          name: data.name,
          type: data.type,
          fileUrl: data.fileUrl,
          versionLabel: data.versionLabel ?? null,
          createdAt: new Date(),
        };
        documents.push(d);
        return d;
      },
      delete: async ({ where }: any) => {
        const idx = documents.findIndex((d) => matchesWhere(d, where));
        if (idx === -1) throw new Error('Document not found');
        return documents.splice(idx, 1)[0];
      },
    },
    applicationDocument: {
      upsert: async ({ create }: any) => {
        const exists = applicationDocuments.find(
          (ad) => ad.applicationId === create.applicationId && ad.documentId === create.documentId
        );
        if (!exists) applicationDocuments.push({ ...create });
        return create;
      },
      deleteMany: async ({ where }: any) => {
        for (let i = applicationDocuments.length - 1; i >= 0; i--) {
          if (matchesWhere(applicationDocuments[i], where)) {
            applicationDocuments.splice(i, 1);
          }
        }
        return { count: 1 };
      },
    },
    emailEvent: {
      findUnique: async ({ where }: any) =>
        emailEvents.find((e) => matchesWhere(e, where)) || null,
      findFirst: async ({ where }: any) => {
        const userId = where?.application?.userId;
        const ev = emailEvents.find((e) => {
          if (where.id && e.id !== where.id) return false;
          if (userId) {
            const app = applications.find((a) => a.id === e.applicationId);
            if (app?.userId !== userId) return false;
          }
          return true;
        });
        if (!ev) return null;
        return { ...ev, application: applications.find((a) => a.id === ev.applicationId) };
      },
      findMany: async ({ where, take }: any = {}) => {
        const userId = where?.application?.userId;
        let list = emailEvents
          .filter((e) => {
            if (!userId) return true;
            const app = applications.find((a) => a.id === e.applicationId);
            return app?.userId === userId;
          })
          .sort((a, b) => b.receivedAt.getTime() - a.receivedAt.getTime())
          .map((e) => ({
            ...e,
            application: applications.find((a) => a.id === e.applicationId),
          }));
        if (take) list = list.slice(0, take);
        return list;
      },
      create: async ({ data }: any) => {
        const ev = { id: nextId('ev'), ...data };
        emailEvents.push(ev);
        return ev;
      },
      update: async ({ where, data }: any) => {
        const idx = emailEvents.findIndex((e) => matchesWhere(e, where));
        if (idx === -1) throw new Error('EmailEvent not found');
        emailEvents[idx] = { ...emailEvents[idx], ...data };
        return emailEvents[idx];
      },
    },
    gmailConnection: {
      findUnique: async ({ where }: any) =>
        gmailConnections.find((g) => matchesWhere(g, where)) || null,
      findMany: async ({ where }: any = {}) =>
        gmailConnections.filter((g) => matchesWhere(g, where)),
      upsert: async ({ where, create, update }: any) => {
        const idx = gmailConnections.findIndex((g) => matchesWhere(g, where));
        if (idx === -1) {
          const g = { id: nextId('gc'), lastSyncedAt: null, ...create };
          gmailConnections.push(g);
          return g;
        }
        gmailConnections[idx] = { ...gmailConnections[idx], ...update };
        return gmailConnections[idx];
      },
      update: async ({ where, data }: any) => {
        const idx = gmailConnections.findIndex((g) => matchesWhere(g, where));
        if (idx === -1) throw new Error('GmailConnection not found');
        gmailConnections[idx] = { ...gmailConnections[idx], ...data };
        return gmailConnections[idx];
      },
      delete: async ({ where }: any) => {
        const idx = gmailConnections.findIndex((g) => matchesWhere(g, where));
        if (idx === -1) throw new Error('GmailConnection not found');
        return gmailConnections.splice(idx, 1)[0];
      },
    },
    refreshToken: {
      findUnique: async ({ where }: any) =>
        refreshTokens.find((t) => matchesWhere(t, where)) || null,
      create: async ({ data }: any) => {
        const record = {
          id: nextId('rt'),
          userId: data.userId,
          tokenHash: data.tokenHash,
          expiresAt: data.expiresAt,
          revokedAt: data.revokedAt ?? null,
          createdAt: new Date(),
        };
        refreshTokens.push(record);
        return record;
      },
      update: async ({ where, data }: any) => {
        const idx = refreshTokens.findIndex((t) => matchesWhere(t, where));
        if (idx === -1) throw new Error('RefreshToken not found');
        refreshTokens[idx] = { ...refreshTokens[idx], ...data };
        return refreshTokens[idx];
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (let i = 0; i < refreshTokens.length; i++) {
          if (matchesWhere(refreshTokens[i], where)) {
            refreshTokens[i] = { ...refreshTokens[i], ...data };
            count++;
          }
        }
        return { count };
      },
    },
    notification: {
      findMany: async ({ where, take }: any = {}) => {
        let list = notifications
          .filter((n) => matchesWhere(n, where))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        if (take) list = list.slice(0, take);
        return list;
      },
      findFirst: async ({ where }: any) =>
        notifications.find((n) => matchesWhere(n, where)) || null,
      create: async ({ data }: any) => {
        const n = {
          id: nextId('notif'),
          isRead: false,
          createdAt: new Date(),
          ...data,
        };
        notifications.push(n);
        return n;
      },
      update: async ({ where, data }: any) => {
        const idx = notifications.findIndex((n) => matchesWhere(n, where));
        if (idx === -1) throw new Error('Notification not found');
        notifications[idx] = { ...notifications[idx], ...data };
        return notifications[idx];
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (let i = 0; i < notifications.length; i++) {
          if (matchesWhere(notifications[i], where)) {
            notifications[i] = { ...notifications[i], ...data };
            count++;
          }
        }
        return { count };
      },
    },
    $transaction: async (arg: any) => {
      if (Array.isArray(arg)) return Promise.all(arg);
      return arg(client);
    },
    $disconnect: async () => {},
  };

  return client as PrismaClient;
}
