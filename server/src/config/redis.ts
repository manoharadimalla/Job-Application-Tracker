import IORedis from 'ioredis';
import { env } from './env';
import { logger } from './logger';

let connection: IORedis | null = null;

export function getRedisConnection(): IORedis {
  if (!connection) {
    connection = new IORedis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      lazyConnect: true,
    });

    connection.on('error', (err) => {
      logger.warn({ err: err.message }, 'Redis connection error');
    });
  }
  return connection;
}

export async function closeRedisConnection(): Promise<void> {
  if (connection) {
    await connection.quit().catch(() => {});
    connection = null;
  }
}
