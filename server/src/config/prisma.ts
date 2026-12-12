import { PrismaClient } from '@prisma/client';
import { env } from './env';
import { createInMemoryPrisma } from './inMemoryPrisma';
import { logger } from './logger';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function initPrisma(): PrismaClient {
  if (env.USE_IN_MEMORY_DB === 'true') {
    logger.warn('USE_IN_MEMORY_DB=true — running with in-memory seeded dev store (demo@jobtracker.dev / DemoPass123!)');
    return createInMemoryPrisma();
  }
  return new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
}

export const prisma = globalForPrisma.prisma ?? initPrisma();

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
