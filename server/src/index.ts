import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { prisma } from './config/prisma';
import { closeRedisConnection } from './config/redis';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(`JobTracker API server running on http://localhost:${env.PORT}`);
});

async function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down API server');
  server.close(async () => {
    await prisma.$disconnect();
    await closeRedisConnection();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
