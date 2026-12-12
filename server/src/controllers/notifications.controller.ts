import { Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

export async function listNotifications(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const existing = await prisma.notification.findFirst({ where: { id, userId } });
    if (!existing) {
      return next(new AppError(404, 'Notification not found'));
    }

    const notification = await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });

    res.json({ notification });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user!.userId, isRead: false },
      data: { isRead: true },
    });
    res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    next(err);
  }
}

export async function getActivityFeed(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.userId;

    const [statusChanges, emailEvents, reminders] = await Promise.all([
      prisma.statusHistory.findMany({
        where: { application: { userId } },
        orderBy: { changedAt: 'desc' },
        take: 25,
        include: {
          application: { select: { id: true, company: true, roleTitle: true } },
        },
      }),
      prisma.emailEvent.findMany({
        where: { application: { userId } },
        orderBy: { receivedAt: 'desc' },
        take: 25,
        include: {
          application: { select: { id: true, company: true, roleTitle: true } },
        },
      }),
      prisma.reminder.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: {
          application: { select: { id: true, company: true, roleTitle: true } },
        },
      }),
    ]);

    const feed = [
      ...statusChanges.map((s) => ({
        id: `status-${s.id}`,
        kind: 'status_change' as const,
        timestamp: s.changedAt,
        applicationId: s.applicationId,
        company: s.application.company,
        roleTitle: s.application.roleTitle,
        title: s.fromStatus
          ? `Moved from ${s.fromStatus.replace(/_/g, ' ')} to ${s.toStatus.replace(/_/g, ' ')}`
          : `Added to ${s.toStatus.replace(/_/g, ' ')}`,
        meta: s.source === 'email' ? 'Auto-updated via Gmail' : 'Manual update',
      })),
      ...emailEvents.map((e) => ({
        id: `email-${e.id}`,
        kind: 'email_event' as const,
        timestamp: e.receivedAt,
        applicationId: e.applicationId,
        company: e.application.company,
        roleTitle: e.application.roleTitle,
        title: `Email detected: ${e.subject}`,
        meta: `${e.classification} (${Math.round(e.confidence * 100)}% confidence)`,
      })),
      ...reminders.map((r) => ({
        id: `reminder-${r.id}`,
        kind: 'reminder' as const,
        timestamp: r.createdAt,
        applicationId: r.applicationId,
        company: r.application.company,
        roleTitle: r.application.roleTitle,
        title: `Reminder (${r.type.replace(/_/g, ' ')}): ${r.message}`,
        meta: `Scheduled for ${r.remindAt.toISOString()} (${r.status})`,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 40);

    res.json({ feed });
  } catch (err) {
    next(err);
  }
}
