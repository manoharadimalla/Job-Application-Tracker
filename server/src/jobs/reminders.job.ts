import { prisma } from '../config/prisma';
import { logger } from '../config/logger';
import { sendEmail } from '../services/email.service';

/**
 * Processes due reminders where remindAt <= now() and status = 'pending'.
 * Marks reminder as 'sent' on success or 'failed' if delivery throws after retries.
 */
export async function processDueReminders(now = new Date()): Promise<{
  checked: number;
  sent: number;
  failed: number;
}> {
  const dueReminders = await prisma.reminder.findMany({
    where: {
      status: 'pending',
      remindAt: { lte: now },
    },
    include: {
      user: { select: { id: true, name: true, email: true, emailNotifications: true } },
      application: { select: { id: true, company: true, roleTitle: true } },
    },
    take: 100,
  });

  let sent = 0;
  let failed = 0;

  for (const reminder of dueReminders) {
    try {
      const subject = `[JobTracker Reminder] ${reminder.application.company} — ${reminder.application.roleTitle}`;
      const body = `Hi ${reminder.user.name},\n\nReminder (${reminder.type.replace(/_/g, ' ')}): ${reminder.message}\n\nApplication: ${reminder.application.roleTitle} at ${reminder.application.company}\n`;

      if (reminder.user.emailNotifications) {
        await sendEmail({
          to: reminder.user.email,
          subject,
          text: body,
        });
      }

      await prisma.$transaction([
        prisma.reminder.update({
          where: { id: reminder.id },
          data: { status: 'sent' },
        }),
        prisma.notification.create({
          data: {
            userId: reminder.userId,
            applicationId: reminder.applicationId,
            type: 'reminder_due',
            message: `Reminder for ${reminder.application.company}: ${reminder.message}`,
          },
        }),
      ]);

      sent++;
    } catch (err) {
      failed++;
      logger.error({ err, reminderId: reminder.id }, 'Failed to deliver reminder');
      await prisma.reminder
        .update({
          where: { id: reminder.id },
          data: { status: 'failed' },
        })
        .catch(() => {});
    }
  }

  return { checked: dueReminders.length, sent, failed };
}
