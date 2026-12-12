import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

export const createReminderSchema = z.object({
  type: z.enum(['follow_up', 'interview', 'deadline']),
  remindAt: z.string().datetime('Valid ISO datetime is required'),
  message: z.string().trim().min(1, 'Reminder message is required').max(500),
});

export const updateReminderSchema = z.object({
  type: z.enum(['follow_up', 'interview', 'deadline']).optional(),
  remindAt: z.string().datetime().optional(),
  message: z.string().trim().min(1).max(500).optional(),
  status: z.enum(['pending', 'sent', 'failed']).optional(),
});

export async function listReminders(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const reminders = await prisma.reminder.findMany({
      where: { userId },
      orderBy: { remindAt: 'asc' },
      include: {
        application: {
          select: { id: true, company: true, roleTitle: true, status: true },
        },
      },
    });
    res.json({ reminders });
  } catch (err) {
    next(err);
  }
}

export async function createReminder(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const applicationId = String(req.params.id);
    const data = req.body as z.infer<typeof createReminderSchema>;

    const app = await prisma.application.findFirst({
      where: { id: applicationId, userId },
    });
    if (!app) {
      return next(new AppError(404, 'Application not found'));
    }

    const reminder = await prisma.reminder.create({
      data: {
        applicationId,
        userId,
        type: data.type,
        remindAt: new Date(data.remindAt),
        message: data.message,
        status: 'pending',
      },
    });

    res.status(201).json({ reminder });
  } catch (err) {
    next(err);
  }
}

export async function updateReminder(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);
    const data = req.body as z.infer<typeof updateReminderSchema>;

    const existing = await prisma.reminder.findFirst({ where: { id, userId } });
    if (!existing) {
      return next(new AppError(404, 'Reminder not found'));
    }

    const reminder = await prisma.reminder.update({
      where: { id },
      data: {
        ...(data.type ? { type: data.type } : {}),
        ...(data.remindAt ? { remindAt: new Date(data.remindAt) } : {}),
        ...(data.message ? { message: data.message } : {}),
        ...(data.status ? { status: data.status } : {}),
      },
    });

    res.json({ reminder });
  } catch (err) {
    next(err);
  }
}

export async function deleteReminder(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const existing = await prisma.reminder.findFirst({ where: { id, userId } });
    if (!existing) {
      return next(new AppError(404, 'Reminder not found'));
    }

    await prisma.reminder.delete({ where: { id } });
    res.json({ message: 'Reminder deleted' });
  } catch (err) {
    next(err);
  }
}
