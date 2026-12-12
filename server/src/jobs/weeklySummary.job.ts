import { prisma } from '../config/prisma';
import { getSummaryForUser } from '../services/analytics.service';
import { sendEmail } from '../services/email.service';
import { logger } from '../config/logger';

export async function runWeeklySummaryBatch(): Promise<{ sent: number }> {
  const users = await prisma.user.findMany({
    where: { weeklySummary: true },
    select: { id: true, name: true, email: true },
  });

  let sent = 0;
  for (const user of users) {
    try {
      const summary = await getSummaryForUser(user.id);
      if (summary.totalApplications === 0) continue;

      const text = [
        `Hi ${user.name},`,
        '',
        'Here is your weekly JobTracker summary:',
        `- Total Applications: ${summary.totalApplications}`,
        `- Active Pipeline: ${summary.activeCount}`,
        `- Interviews: ${summary.interviewCount}`,
        `- Offers: ${summary.offerCount}`,
        `- Response Rate: ${summary.responseRate}%`,
        '',
        'Keep up the momentum!',
      ].join('\n');

      await sendEmail({
        to: user.email,
        subject: 'Your Weekly Job Search Summary',
        text,
      });
      sent++;
    } catch (err) {
      logger.error({ err, userId: user.id }, 'Failed to send weekly summary');
    }
  }

  return { sent };
}
