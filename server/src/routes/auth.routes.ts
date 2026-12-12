import { Router, Request, Response } from 'express';
import passport from 'passport';
import {
  googleAuthCallback,
  login,
  loginSchema,
  logout,
  refresh,
  register,
  registerSchema,
} from '../controllers/auth.controller';
import { validate } from '../middleware/validate';
import { authRateLimiter } from '../middleware/rateLimit';
import { env } from '../config/env';

const router = Router();

router.post('/register', authRateLimiter, validate(registerSchema), register);
router.post('/login', authRateLimiter, validate(loginSchema), login);
router.post('/refresh', authRateLimiter, refresh);
router.post('/logout', logout);

router.get('/google', (req: Request, res: Response, next) => {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    res.status(503).json({ error: 'Google OAuth is not configured on this server' });
    return;
  }
  passport.authenticate('google', {
    scope: ['profile', 'email'],
    session: false,
  })(req, res, next);
});

router.get(
  '/google/callback',
  (req: Request, res: Response, next) => {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      res.redirect(`${env.CLIENT_URL}/login?error=google_not_configured`);
      return;
    }
    passport.authenticate('google', {
      session: false,
      failureRedirect: `${env.CLIENT_URL}/login?error=google_auth_failed`,
    })(req, res, next);
  },
  googleAuthCallback
);

export default router;
