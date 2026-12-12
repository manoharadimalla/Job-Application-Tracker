import { prisma } from '../config/prisma';
import { logger } from '../config/logger';
import { syncGmailForUser } from '../services/gmail.service';

export async function runGmailSyncBatch(): Promise<{ usersProcessed: number; errors: number }> {
  const activeConnections = await prisma.gmailConnection.findMany({
    where: { status: 'active' },
    select: { userId: true },
  });

  let usersProcessed = 0;
  let errors = 0;

  for (const conn of activeConnections) {
    try {
      const result = await syncGmailForUser(conn.userId);
      usersProcessed++;
      logger.info({ userId: conn.userId, ...result }, 'Synced Gmail for user');
    } catch (err) {
      errors++;
      logger.error({ err, userId: conn.userId }, 'Failed Gmail sync for user');
    }
  }

  return { usersProcessed, errors };
}
