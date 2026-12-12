import request from 'supertest';

// In-memory store backing a mocked Prisma client for self-contained Supertest integration tests
interface MemUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string | null;
  googleId: string | null;
  avatarUrl: string | null;
  emailNotifications: boolean;
  weeklySummary: boolean;
  createdAt: Date;
}

interface MemApplication {
  id: string;
  userId: string;
  company: string;
  roleTitle: string;
  jobUrl: string | null;
  location: string | null;
  salaryRange: string | null;
  source: string | null;
  status: string;
  dateApplied: Date | null;
  notes: string | null;
  tags: string[];
  resumeVersionId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MemStatusHistory {
  id: string;
  applicationId: string;
  fromStatus: string | null;
  toStatus: string;
  changedAt: Date;
  source: string;
  emailEventId: string | null;
}

interface MemEmailEvent {
  id: string;
  applicationId: string;
  gmailMessageId: string;
  sender: string;
  subject: string;
  snippet: string;
  classification: string;
  confidence: number;
  suggestedStatus: string | null;
  isReviewed: boolean;
  receivedAt: Date;
}

interface MemNotification {
  id: string;
  userId: string;
  applicationId: string | null;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: Date;
}

const store = {
  users: [] as MemUser[],
  applications: [] as MemApplication[],
  statusHistory: [] as MemStatusHistory[],
  emailEvents: [] as MemEmailEvent[],
  notifications: [] as MemNotification[],
  seq: 1,
};

const nextId = (prefix: string) => `${prefix}-${store.seq++}`;

const mockPrisma: any = {
  user: {
    findUnique: jest.fn(async ({ where }: any) => {
      if (where.email) return store.users.find((u) => u.email === where.email) || null;
      if (where.id) return store.users.find((u) => u.id === where.id) || null;
      return null;
    }),
    create: jest.fn(async ({ data }: any) => {
      const user: MemUser = {
        id: nextId('user'),
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash ?? null,
        googleId: data.googleId ?? null,
        avatarUrl: data.avatarUrl ?? null,
        emailNotifications: true,
        weeklySummary: true,
        createdAt: new Date(),
      };
      store.users.push(user);
      return user;
    }),
    update: jest.fn(async ({ where, data }: any) => {
      const idx = store.users.findIndex((u) => u.id === where.id);
      if (idx === -1) throw new Error('Not found');
      store.users[idx] = { ...store.users[idx], ...data };
      return store.users[idx];
    }),
  },
  application: {
    findMany: jest.fn(async ({ where }: any) => {
      return store.applications
        .filter((a) => (!where?.userId || a.userId === where.userId))
        .filter((a) => (!where?.status || a.status === where.status))
        .map((a) => ({
          ...a,
          resumeVersion: null,
          statusHistory: store.statusHistory.filter((h) => h.applicationId === a.id),
          emailEvents: store.emailEvents.filter((e) => e.applicationId === a.id),
          _count: { reminders: 0, emailEvents: 0 },
        }));
    }),
    count: jest.fn(async ({ where }: any) => {
      return store.applications.filter((a) => !where?.userId || a.userId === where.userId).length;
    }),
    findFirst: jest.fn(async ({ where }: any) => {
      const app = store.applications.find(
        (a) => a.id === where.id && (!where.userId || a.userId === where.userId)
      );
      if (!app) return null;
      return {
        ...app,
        resumeVersion: null,
        attachments: [],
        statusHistory: store.statusHistory.filter((h) => h.applicationId === app.id),
        reminders: [],
        emailEvents: store.emailEvents.filter((e) => e.applicationId === app.id),
      };
    }),
    create: jest.fn(async ({ data }: any) => {
      const app: MemApplication = {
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
      store.applications.push(app);
      if (data.statusHistory?.create) {
        store.statusHistory.push({
          id: nextId('hist'),
          applicationId: app.id,
          fromStatus: data.statusHistory.create.fromStatus,
          toStatus: data.statusHistory.create.toStatus,
          changedAt: new Date(),
          source: data.statusHistory.create.source,
          emailEventId: null,
        });
      }
      return {
        ...app,
        resumeVersion: null,
        statusHistory: store.statusHistory.filter((h) => h.applicationId === app.id),
      };
    }),
    update: jest.fn(async ({ where, data }: any) => {
      const idx = store.applications.findIndex((a) => a.id === where.id);
      if (idx === -1) throw new Error('Not found');
      store.applications[idx] = {
        ...store.applications[idx],
        ...data,
        updatedAt: new Date(),
      };
      return { ...store.applications[idx], resumeVersion: null };
    }),
    delete: jest.fn(async ({ where }: any) => {
      const idx = store.applications.findIndex((a) => a.id === where.id);
      if (idx === -1) throw new Error('Not found');
      const [removed] = store.applications.splice(idx, 1);
      return removed;
    }),
  },
  statusHistory: {
    create: jest.fn(async ({ data }: any) => {
      const h: MemStatusHistory = {
        id: nextId('hist'),
        applicationId: data.applicationId,
        fromStatus: data.fromStatus,
        toStatus: data.toStatus,
        changedAt: new Date(),
        source: data.source || 'manual',
        emailEventId: data.emailEventId ?? null,
      };
      store.statusHistory.push(h);
      return h;
    }),
  },
  emailEvent: {
    findUnique: jest.fn(async ({ where }: any) => {
      return store.emailEvents.find((e) => e.gmailMessageId === where.gmailMessageId) || null;
    }),
    create: jest.fn(async ({ data }: any) => {
      const ev: MemEmailEvent = {
        id: nextId('email'),
        ...data,
      };
      store.emailEvents.push(ev);
      return ev;
    }),
  },
  notification: {
    create: jest.fn(async ({ data }: any) => {
      const n: MemNotification = {
        id: nextId('notif'),
        userId: data.userId,
        applicationId: data.applicationId ?? null,
        message: data.message,
        type: data.type,
        isRead: false,
        createdAt: new Date(),
      };
      store.notifications.push(n);
      return n;
    }),
  },
  document: {
    findMany: jest.fn(async () => []),
  },
  gmailConnection: {
    findUnique: jest.fn(async () => null),
  },
  $transaction: jest.fn(async (arg: any) => {
    if (Array.isArray(arg)) return Promise.all(arg);
    return arg(mockPrisma);
  }),
};

jest.mock('../config/prisma', () => ({
  prisma: mockPrisma,
}));

import { createApp } from '../app';
import { processIncomingEmailsForUser } from '../services/gmail.service';

const app = createApp();

describe('API Integration & Authorization Isolation', () => {
  beforeEach(() => {
    store.users.length = 0;
    store.applications.length = 0;
    store.statusHistory.length = 0;
    store.emailEvents.length = 0;
    store.notifications.length = 0;
  });

  it('returns 200 on GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('registers, logs in, creates an application, moves Kanban status, and isolates users', async () => {
    const agentA = request.agent(app);
    const agentB = request.agent(app);

    // Register User A
    const regA = await agentA.post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(regA.status).toBe(201);
    expect(regA.body.user.email).toBe('alice@example.com');
    expect(regA.headers['set-cookie']).toBeDefined();

    // Register User B
    const regB = await agentB.post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'Password123!',
    });
    expect(regB.status).toBe(201);

    // User A creates an application
    const createRes = await agentA.post('/api/applications').send({
      company: 'Stripe',
      roleTitle: 'Backend Intern',
      status: 'APPLIED',
      tags: ['fintech', 'node'],
    });
    expect(createRes.status).toBe(201);
    const appId = createRes.body.application.id;
    expect(createRes.body.application.status).toBe('APPLIED');

    // User A moves status via drag-and-drop endpoint
    const moveRes = await agentA
      .patch(`/api/applications/${appId}/status`)
      .send({ status: 'INTERVIEW' });
    expect(moveRes.status).toBe(200);
    expect(moveRes.body.application.status).toBe('INTERVIEW');
    expect(store.statusHistory.some((h) => h.toStatus === 'INTERVIEW')).toBe(true);

    // Authorization check: User B CANNOT read, update, or delete User A's application
    const bRead = await agentB.get(`/api/applications/${appId}`);
    expect(bRead.status).toBe(404);

    const bPatch = await agentB
      .patch(`/api/applications/${appId}/status`)
      .send({ status: 'REJECTED' });
    expect(bPatch.status).toBe(404);

    const bDelete = await agentB.delete(`/api/applications/${appId}`);
    expect(bDelete.status).toBe(404);

    // User A still sees their application
    const aRead = await agentA.get(`/api/applications/${appId}`);
    expect(aRead.status).toBe(200);
    expect(aRead.body.application.company).toBe('Stripe');
  });

  it('processes Gmail batch idempotently and auto-updates matched application', async () => {
    const agent = request.agent(app);
    const reg = await agent.post('/api/auth/register').send({
      name: 'Charlie',
      email: 'charlie@example.com',
      password: 'Password123!',
    });
    const userId = reg.body.user.id;

    const appRes = await agent.post('/api/applications').send({
      company: 'Linear',
      roleTitle: 'Product Engineer',
      status: 'APPLIED',
    });
    const appId = appRes.body.application.id;

    const messages = [
      {
        gmailMessageId: 'msg-linear-001',
        sender: 'talent@linear.app',
        subject: 'Invite you to interview with Linear',
        snippet: 'We would love to schedule an interview for next week.',
        receivedAt: new Date(),
      },
      {
        gmailMessageId: 'msg-spam-002',
        sender: 'deals@store.com',
        subject: '50% off shoes',
        snippet: 'Limited time offer!',
        receivedAt: new Date(),
      },
    ];

    const firstRun = await processIncomingEmailsForUser(userId, messages);
    expect(firstRun.matched).toBe(1);
    expect(firstRun.updated).toBe(1);

    const updatedApp = store.applications.find((a) => a.id === appId);
    expect(updatedApp?.status).toBe('INTERVIEW');
    expect(store.emailEvents.length).toBe(1);

    // Running again with the same gmailMessageId must not duplicate
    const secondRun = await processIncomingEmailsForUser(userId, messages);
    expect(secondRun.matched).toBe(0);
    expect(secondRun.updated).toBe(0);
    expect(store.emailEvents.length).toBe(1);
  });
});
