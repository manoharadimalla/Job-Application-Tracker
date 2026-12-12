import { Worker } from 'bullmq';
import { getRedisConnection, closeRedisConnection } from './config/redis';
import { logger } from './config/logger';
import { prisma } from './config/prisma';
import { createQueues, QUEUE_NAMES } from './jobs/queues';
import { runGmailSyncBatch } from './jobs/gmailSync.job';
import { processDueReminders } from './jobs/reminders.job';
import { runWeeklySummaryBatch } from './jobs/weeklySummary.job';

async function startWorker() {
  const connection = getRedisConnection();
  const { gmailSyncQueue, remindersQueue, weeklySummaryQueue } = createQueues();

  // Register repeatable schedules per blueprint Section 5
  await gmailSyncQueue.upsertJobScheduler(
    'gmail-sync-scheduler',
    { every: 10 * 60 * 1000 }, // every 10 minutes
    { name: 'sync-all-users' }
  );

  await remindersQueue.upsertJobScheduler(
    'reminders-scheduler',
    { every: 60 * 1000 }, // every 1 minute
    { name: 'check-due-reminders' }
  );

  await weeklySummaryQueue.upsertJobScheduler(
    'weekly-summary-scheduler',
    { pattern: '0 9 * * 1' }, // Mondays at 09:00 UTC
    { name: 'send-weekly-summaries' }
  );

  const gmailWorker = new Worker(
    QUEUE_NAMES.GMAIL_SYNC,
    async () => {
      return runGmailSyncBatch();
    },
    { connection, concurrency: 2 }
  );

  const remindersWorker = new Worker(
    QUEUE_NAMES.REMINDERS,
    async () => {
      return processDueReminders();
    },
    { connection, concurrency: 2 }
  );

  const weeklyWorker = new Worker(
    QUEUE_NAMES.WEEKLY_SUMMARY,
    async () => {
      return runWeeklySummaryBatch();
    },
    { connection, concurrency: 1 }
  );

  for (const w of [gmailWorker, remindersWorker, weeklyWorker]) {
    w.on('failed', (job, err) => {
      logger.error({ jobId: job?.id, queue: w.name, err }, 'Worker job failed');
    });
  }

  logger.info('BullMQ worker process started (Gmail sync, Reminders, Weekly summary)');

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down BullMQ worker');
    await Promise.all([
      gmailWorker.close(),
      remindersWorker.close(),
      weeklyWorker.close(),
      gmailSyncQueue.close(),
      remindersQueue.close(),
      weeklySummaryQueue.close(),
    ]);
    await prisma.$disconnect();
    await closeRedisConnection();
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startWorker().catch((err) => {
  logger.error({ err }, 'Worker failed to start');
  process.exit(1);
});
