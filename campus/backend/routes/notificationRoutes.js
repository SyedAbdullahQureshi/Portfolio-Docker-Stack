import { Router } from 'express';
import {
  listNotifications,
  unreadCount,
  markRead,
  markAllRead,
} from '../controllers/notificationController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, listNotifications);
router.get('/unread-count', requireAuth, unreadCount);
router.post('/read-all', requireAuth, markAllRead);
router.post('/:id/read', requireAuth, markRead);

export default router;
