import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AppError } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';
import {
  clearAuthCookies,
  hashToken,
  parseDurationMs,
  REFRESH_COOKIE_NAME,
  setAuthCookies,
  verifyRefreshToken,
} from '../utils/jwt';
import { CSRF_COOKIE_NAME, generateCsrfToken, setCsrfCookie } from '../middleware/csrf';
import { env } from '../config/env';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  emailNotifications: z.boolean().optional(),
  weeklySummary: z.boolean().optional(),
});

function sanitizeUser(user: {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  emailNotifications: boolean;
  weeklySummary: boolean;
  createdAt: Date;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    emailNotifications: user.emailNotifications,
    weeklySummary: user.weeklySummary,
    createdAt: user.createdAt,
  };
}

async function createSessionAndSetCookies(
  res: Response,
  user: { id: string; email: string }
): Promise<string> {
  const { refreshToken, csrfToken } = setAuthCookies(res, {
    userId: user.id,
    email: user.email,
  });
  const expiresAt = new Date(Date.now() + parseDurationMs(env.JWT_REFRESH_EXPIRES_IN));

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt,
    },
  });

  return csrfToken;
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, password } = req.body as z.infer<typeof registerSchema>;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return next(new AppError(409, 'An account with this email already exists'));
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
      },
    });

    const csrfToken = await createSessionAndSetCookies(res, user);
    res.status(201).json({ user: sanitizeUser(user), csrfToken });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
      return next(new AppError(401, 'Invalid email or password'));
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return next(new AppError(401, 'Invalid email or password'));
    }

    const csrfToken = await createSessionAndSetCookies(res, user);
    res.json({ user: sanitizeUser(user), csrfToken });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!token) {
      return next(new AppError(401, 'Refresh token missing'));
    }

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      return next(new AppError(401, 'Invalid or expired refresh token'));
    }

    const tokenHash = hashToken(token);
    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!stored) {
      clearAuthCookies(res);
      return next(new AppError(401, 'Refresh token revoked or unrecognized'));
    }

    if (stored.revokedAt !== null) {
      // Reuse detection: revoke all active refresh tokens for this user
      await prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      clearAuthCookies(res);
      return next(new AppError(401, 'Refresh token reuse detected'));
    }

    if (stored.expiresAt <= new Date()) {
      clearAuthCookies(res);
      return next(new AppError(401, 'Refresh token expired'));
    }

    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user) {
      return next(new AppError(401, 'User no longer exists'));
    }

    // Rotate: revoke old token and issue a fresh pair
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const csrfToken = await createSessionAndSetCookies(res, user);
    res.json({ user: sanitizeUser(user), csrfToken });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (token) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: hashToken(token), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    clearAuthCookies(res);
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      include: {
        gmailConnection: {
          select: { status: true, lastSyncedAt: true },
        },
      },
    });
    if (!user) {
      return next(new AppError(404, 'User not found'));
    }

    let csrfToken = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
    if (!csrfToken) {
      csrfToken = generateCsrfToken();
      setCsrfCookie(res, csrfToken);
    }

    res.json({
      user: {
        ...sanitizeUser(user),
        gmailConnected: user.gmailConnection?.status === 'active',
        gmailLastSyncedAt: user.gmailConnection?.lastSyncedAt ?? null,
      },
      csrfToken,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateMe(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = req.body as z.infer<typeof updateProfileSchema>;
    const user = await prisma.user.update({
      where: { id: req.user!.userId },
      data,
    });
    res.json({ user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function googleAuthCallback(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const googleUser = req.user;
    if (!googleUser) {
      res.redirect(`${env.CLIENT_URL}/login?error=google_auth_failed`);
      return;
    }

    await createSessionAndSetCookies(res, {
      id: googleUser.userId,
      email: googleUser.email,
    });
    res.redirect(`${env.CLIENT_URL}/dashboard`);
  } catch (err) {
    next(err);
  }
}
