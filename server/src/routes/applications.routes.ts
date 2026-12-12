import { Router } from 'express';
import {
  attachDocumentSchema,
  attachDocumentToApplication,
  autofillApplication,
  autofillSchema,
  createApplication,
  createApplicationSchema,
  deleteApplication,
  detachDocumentFromApplication,
  getApplication,
  listApplications,
  listApplicationsQuerySchema,
  updateApplication,
  updateApplicationSchema,
  updateApplicationStatus,
  updateStatusSchema,
} from '../controllers/applications.controller';
import { createReminder, createReminderSchema } from '../controllers/reminders.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.use(requireAuth);

router.get('/', validate(listApplicationsQuerySchema, 'query'), listApplications);
router.post('/', validate(createApplicationSchema), createApplication);
router.post('/autofill', validate(autofillSchema), autofillApplication);
router.get('/:id', getApplication);
router.patch('/:id', validate(updateApplicationSchema), updateApplication);
router.patch('/:id/status', validate(updateStatusSchema), updateApplicationStatus);
router.delete('/:id', deleteApplication);

router.post('/:id/reminders', validate(createReminderSchema), createReminder);
router.post('/:id/documents', validate(attachDocumentSchema), attachDocumentToApplication);
router.delete('/:id/documents/:documentId', detachDocumentFromApplication);

export default router;
