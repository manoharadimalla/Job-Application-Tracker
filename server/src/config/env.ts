import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: process.env.ENV_FILE || '../.env' });
dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  USE_IN_MEMORY_DB: z.string().optional().default('false'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  DATABASE_URL: z
    .string()
    .default('postgresql://postgres:postgres_password@localhost:5432/job_tracker?schema=public'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-access-secret-key-min-32-chars!!'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-refresh-secret-key-min-32-chars!'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  OAUTH_STATE_SECRET: z.string().min(16).default('dev-oauth-state-secret-min-32-chars!'),
  TOKEN_ENCRYPTION_KEY: z
    .string()
    .default('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
  GOOGLE_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),
  GOOGLE_CALLBACK_URL: z.string().default('http://localhost:4000/api/auth/google/callback'),
  GMAIL_CALLBACK_URL: z.string().default('http://localhost:4000/api/gmail/callback'),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  EMAIL_FROM: z.string().default('JobTracker <noreply@jobtracker.local>'),
  OPENAI_API_KEY: z.string().default(''),
});

export const env = envSchema.parse(process.env);

const PLACEHOLDER_ENCRYPTION_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

if (env.NODE_ENV === 'production') {
  const secrets = [env.JWT_ACCESS_SECRET, env.JWT_REFRESH_SECRET, env.OAUTH_STATE_SECRET];
  const insecure = [
    secrets.some((s) => s.startsWith('dev-') || s.startsWith('CHANGE_ME')),
    env.TOKEN_ENCRYPTION_KEY === PLACEHOLDER_ENCRYPTION_KEY ||
      env.TOKEN_ENCRYPTION_KEY.startsWith('CHANGE_ME'),
    env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET,
    env.OAUTH_STATE_SECRET === env.JWT_ACCESS_SECRET,
    env.OAUTH_STATE_SECRET === env.JWT_REFRESH_SECRET,
  ];
  if (insecure.some(Boolean)) {
    throw new Error('Refusing to start: insecure or default secrets in production');
  }
}
