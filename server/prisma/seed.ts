import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const demoEmail = 'demo@jobtracker.dev';
  const existing = await prisma.user.findUnique({ where: { email: demoEmail } });
  if (existing) {
    console.log('Demo user already exists:', demoEmail);
    return;
  }

  const passwordHash = await bcrypt.hash('DemoPass123!', 12);
  const user = await prisma.user.create({
    data: {
      name: 'Alex Rivera',
      email: demoEmail,
      passwordHash,
    },
  });

  const resumeV1 = await prisma.document.create({
    data: {
      userId: user.id,
      name: 'Alex_Rivera_SWE_2026_v1.pdf',
      type: 'resume',
      fileUrl: 'https://example.com/resumes/swe-v1.pdf',
      versionLabel: 'SWE v1 (General)',
    },
  });

  const resumeV2 = await prisma.document.create({
    data: {
      userId: user.id,
      name: 'Alex_Rivera_Backend_v2.pdf',
      type: 'resume',
      fileUrl: 'https://example.com/resumes/backend-v2.pdf',
      versionLabel: 'Backend v2 (Node/Go)',
    },
  });

  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000);

  await prisma.application.create({
    data: {
      userId: user.id,
      company: 'Stripe',
      roleTitle: 'Software Engineer Intern',
      jobUrl: 'https://stripe.com/jobs/listing/swe-intern',
      location: 'San Francisco, CA',
      salaryRange: '$55/hr',
      source: 'Careers Page',
      status: 'INTERVIEW',
      dateApplied: daysAgo(14),
      notes: 'Completed HackerRank with 100% score. System design round next.',
      tags: ['fintech', 'backend', 'remote-friendly'],
      resumeVersionId: resumeV2.id,
      statusHistory: {
        create: [
          { fromStatus: null, toStatus: 'APPLIED', changedAt: daysAgo(14), source: 'manual' },
          {
            fromStatus: 'APPLIED',
            toStatus: 'ONLINE_ASSESSMENT',
            changedAt: daysAgo(10),
            source: 'email',
          },
          {
            fromStatus: 'ONLINE_ASSESSMENT',
            toStatus: 'INTERVIEW',
            changedAt: daysAgo(4),
            source: 'email',
          },
        ],
      },
      reminders: {
        create: {
          userId: user.id,
          type: 'interview',
          remindAt: new Date(now.getTime() + 2 * 86400000),
          message: 'Prepare distributed rate-limiter design notes before Stripe interview',
          status: 'pending',
        },
      },
    },
  });

  await prisma.application.create({
    data: {
      userId: user.id,
      company: 'Linear',
      roleTitle: 'Full Stack Engineer',
      jobUrl: 'https://linear.app/careers',
      location: 'Remote',
      salaryRange: '$165k - $195k',
      source: 'LinkedIn',
      status: 'ONLINE_ASSESSMENT',
      dateApplied: daysAgo(9),
      notes: 'Take-home React + TypeScript state sync exercise.',
      tags: ['typescript', 'react', 'product'],
      resumeVersionId: resumeV1.id,
      statusHistory: {
        create: [
          { fromStatus: null, toStatus: 'APPLIED', changedAt: daysAgo(9), source: 'manual' },
          {
            fromStatus: 'APPLIED',
            toStatus: 'ONLINE_ASSESSMENT',
            changedAt: daysAgo(5),
            source: 'email',
          },
        ],
      },
    },
  });

  await prisma.application.create({
    data: {
      userId: user.id,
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
      resumeVersionId: resumeV2.id,
      statusHistory: {
        create: [
          { fromStatus: null, toStatus: 'APPLIED', changedAt: daysAgo(21), source: 'manual' },
          { fromStatus: 'APPLIED', toStatus: 'INTERVIEW', changedAt: daysAgo(12), source: 'email' },
          { fromStatus: 'INTERVIEW', toStatus: 'OFFER', changedAt: daysAgo(2), source: 'email' },
        ],
      },
    },
  });

  await prisma.application.create({
    data: {
      userId: user.id,
      company: 'Datadog',
      roleTitle: 'Backend Engineer Intern',
      location: 'New York, NY',
      source: 'LinkedIn',
      status: 'APPLIED',
      dateApplied: daysAgo(6),
      tags: ['observability', 'go'],
      resumeVersionId: resumeV2.id,
      statusHistory: {
        create: [{ fromStatus: null, toStatus: 'APPLIED', changedAt: daysAgo(6), source: 'manual' }],
      },
    },
  });

  await prisma.application.create({
    data: {
      userId: user.id,
      company: 'Figma',
      roleTitle: 'Product Engineer Intern',
      location: 'San Francisco, CA',
      source: 'Careers Page',
      status: 'WISHLIST',
      tags: ['design-tools', 'canvas'],
      resumeVersionId: resumeV1.id,
      statusHistory: {
        create: [{ fromStatus: null, toStatus: 'WISHLIST', changedAt: daysAgo(3), source: 'manual' }],
      },
    },
  });

  await prisma.application.create({
    data: {
      userId: user.id,
      company: 'Airbnb',
      roleTitle: 'Software Engineer Intern',
      location: 'Seattle, WA',
      source: 'Careers Page',
      status: 'REJECTED',
      dateApplied: daysAgo(18),
      tags: ['marketplace'],
      resumeVersionId: resumeV1.id,
      statusHistory: {
        create: [
          { fromStatus: null, toStatus: 'APPLIED', changedAt: daysAgo(18), source: 'manual' },
          { fromStatus: 'APPLIED', toStatus: 'REJECTED', changedAt: daysAgo(11), source: 'email' },
        ],
      },
    },
  });

  console.log('Seeded demo user (demo@jobtracker.dev / DemoPass123!) with 6 sample applications.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
