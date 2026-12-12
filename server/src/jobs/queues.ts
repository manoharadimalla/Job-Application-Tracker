import { Queue } from 'bullmq';
import { getRedisConnection } from '../config/redis';

export const QUEUE_NAMES = {
  GMAIL_SYNC: 'gmail-sync',
  REMINDERS: 'reminders',
  WEEKLY_SUMMARY: 'weekly-summary',
} as const;

export function createQueues() {
  const connection = getRedisConnection();

  const gmailSyncQueue = new Queue(QUEUE_NAMES.GMAIL_SYNC, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 50,
      removeOnFail: 100,
    },
  });

  const remindersQueue = new Queue(QUEUE_NAMES.REMINDERS, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 100,
      removeOnFail: 100,
    },
  });

  const weeklySummaryQueue = new Queue(QUEUE_NAMES.WEEKLY_SUMMARY, {
    connection,
    defaultJobOptions: {
      attempts: 2,
      backoff: { type: 'exponential', delay: 10000 },
      removeOnComplete: 20,
      removeOnFail: 50,
    },
  });

  return { gmailSyncQueue, remindersQueue, weeklySummaryQueue };
}
