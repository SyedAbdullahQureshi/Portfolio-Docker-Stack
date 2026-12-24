import { Router } from 'express';
import {
  listAnnouncements,
  getAnnouncement,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
} from '../controllers/announcementController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, listAnnouncements);
router.get('/:id', requireAuth, getAnnouncement);
router.post('/', requireAuth, requireRole('faculty', 'admin'), createAnnouncement);
router.put('/:id', requireAuth, updateAnnouncement);
router.delete('/:id', requireAuth, deleteAnnouncement);

export default router;
