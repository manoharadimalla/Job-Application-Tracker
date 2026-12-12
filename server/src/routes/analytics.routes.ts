import { Router } from 'express';
import {
  getAnalyticsFunnel,
  getAnalyticsResumePerformance,
  getAnalyticsSummary,
  getAnalyticsWeekly,
} from '../controllers/analytics.controller';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.use(requireAuth);

router.get('/summary', getAnalyticsSummary);
router.get('/funnel', getAnalyticsFunnel);
router.get('/weekly', getAnalyticsWeekly);
router.get('/resume-performance', getAnalyticsResumePerformance);

export default router;
