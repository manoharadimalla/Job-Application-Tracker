import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import passport from 'passport';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { logger } from './config/logger';
import { configurePassport } from './config/passport';
import { apiRateLimiter } from './middleware/rateLimit';
import { errorHandler } from './middleware/errorHandler';
import { requireAuth } from './middleware/auth';
import { validate } from './middleware/validate';
import { getMe, updateMe, updateProfileSchema } from './controllers/auth.controller';
import { getActivityFeed } from './controllers/notifications.controller';
import authRoutes from './routes/auth.routes';
import applicationsRoutes from './routes/applications.routes';
import remindersRoutes from './routes/reminders.routes';
import documentsRoutes from './routes/documents.routes';
import gmailRoutes from './routes/gmail.routes';
import analyticsRoutes from './routes/analytics.routes';
import notificationsRoutes from './routes/notifications.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    })
  );

  if (env.NODE_ENV !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  configurePassport();
  app.use(passport.initialize());

  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      environment: env.NODE_ENV,
    });
  });

  app.use('/api', apiRateLimiter);

  app.use('/api/auth', authRoutes);
  app.get('/api/me', requireAuth, getMe);
  app.patch('/api/me', requireAuth, validate(updateProfileSchema), updateMe);
  app.get('/api/activity', requireAuth, getActivityFeed);

  app.use('/api/applications', applicationsRoutes);
  app.use('/api/reminders', remindersRoutes);
  app.use('/api/documents', documentsRoutes);
  app.use('/api/gmail', gmailRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/notifications', notificationsRoutes);

  app.use(errorHandler);

  return app;
}
