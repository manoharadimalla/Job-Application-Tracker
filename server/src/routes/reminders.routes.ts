import { Router } from 'express';
import {
  deleteReminder,
  listReminders,
  updateReminder,
  updateReminderSchema,
} from '../controllers/reminders.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.use(requireAuth);

router.get('/', listReminders);
router.patch('/:id', validate(updateReminderSchema), updateReminder);
router.delete('/:id', deleteReminder);

export default router;
