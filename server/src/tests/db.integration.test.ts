import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../app';

const shouldRun = process.env.RUN_REAL_DB_TESTS === 'true';
const describeRealDb = shouldRun ? describe : describe.skip;

function extractCsrfCookie(res: request.Response): string {
  const cookies = res.headers['set-cookie'];
  const list = Array.isArray(cookies) ? cookies : cookies ? [cookies] : [];
  for (const raw of list) {
    const match = raw.match(/(?:^|;\s*)csrf_token=([^;]+)/);
    if (match) return decodeURIComponent(match[1]);
  }
  return '';
}

describeRealDb('PostgreSQL Real Database Integration', () => {
  const prisma = new PrismaClient();
  const app = createApp();
  const testEmail = `ci-real-db-${Date.now()}@example.com`;

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: testEmail } });
    await prisma.$disconnect();
  });

  it('persists users, rotating refresh tokens, and applications in PostgreSQL', async () => {
    const agent = request.agent(app);

    const regRes = await agent.post('/api/auth/register').send({
      name: 'CI Tester',
      email: testEmail,
      password: 'Password123!',
    });
    expect(regRes.status).toBe(201);
    const csrf1 = extractCsrfCookie(regRes);

    const tokensBefore = await prisma.refreshToken.findMany({
      where: { userId: regRes.body.user.id },
    });
    expect(tokensBefore.length).toBe(1);
    expect(tokensBefore[0].revokedAt).toBeNull();

    const refreshRes = await agent
      .post('/api/auth/refresh')
      .set('X-CSRF-Token', csrf1);
    expect(refreshRes.status).toBe(200);
    const csrf2 = extractCsrfCookie(refreshRes);

    const tokensAfter = await prisma.refreshToken.findMany({
      where: { userId: regRes.body.user.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(tokensAfter.length).toBe(2);
    expect(tokensAfter[0].revokedAt).not.toBeNull();
    expect(tokensAfter[1].revokedAt).toBeNull();

    const createAppRes = await agent
      .post('/api/applications')
      .set('X-CSRF-Token', csrf2)
      .send({
        company: 'Supabase',
        roleTitle: 'Backend Engineer',
        status: 'APPLIED',
      });
    expect(createAppRes.status).toBe(201);
  });
});
