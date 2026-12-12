import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import {
  getFunnelForUser,
  getResumePerformanceForUser,
  getSummaryForUser,
  getWeeklyForUser,
} from '../services/analytics.service';

export async function getAnalyticsSummary(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const summary = await getSummaryForUser(req.user!.userId);
    res.json({ summary });
  } catch (err) {
    next(err);
  }
}

export async function getAnalyticsFunnel(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const funnel = await getFunnelForUser(req.user!.userId);
    res.json({ funnel });
  } catch (err) {
    next(err);
  }
}

export async function getAnalyticsWeekly(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const weekly = await getWeeklyForUser(req.user!.userId);
    res.json({ weekly });
  } catch (err) {
    next(err);
  }
}

export async function getAnalyticsResumePerformance(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const resumePerformance = await getResumePerformanceForUser(req.user!.userId);
    res.json({ resumePerformance });
  } catch (err) {
    next(err);
  }
}
