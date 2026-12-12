import { Router } from 'express';
import {
  connectGmail,
  disconnectGmailHandler,
  getGmailStatus,
  gmailCallback,
  listGmailEvents,
  manualSyncGmail,
  reviewEmailEvent,
  reviewEmailEventSchema,
} from '../controllers/gmail.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.get('/callback', gmailCallback);

router.use(requireAuth);

router.get('/connect', connectGmail);
router.get('/status', getGmailStatus);
router.post('/sync', manualSyncGmail);
router.delete('/disconnect', disconnectGmailHandler);
router.get('/events', listGmailEvents);
router.patch('/events/:id/review', validate(reviewEmailEventSchema), reviewEmailEvent);

export default router;
