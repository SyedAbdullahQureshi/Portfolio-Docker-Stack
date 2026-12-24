import { Router } from 'express';
import {
  listEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent,
  registerForEvent,
  unregisterFromEvent,
  listParticipants,
} from '../controllers/eventController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, listEvents);
router.get('/:id', requireAuth, getEvent);
router.get('/:id/participants', requireAuth, listParticipants);
router.post('/', requireAuth, requireRole('faculty', 'admin'), createEvent);
router.put('/:id', requireAuth, updateEvent);
router.delete('/:id', requireAuth, deleteEvent);
router.post('/:id/register', requireAuth, registerForEvent);
router.delete('/:id/register', requireAuth, unregisterFromEvent);

export default router;
