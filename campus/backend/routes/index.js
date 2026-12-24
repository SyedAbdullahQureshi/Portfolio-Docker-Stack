import { Router } from 'express';
import authRoutes from './authRoutes.js';
import profileRoutes from './profileRoutes.js';
import announcementRoutes from './announcementRoutes.js';
import postRoutes from './postRoutes.js';
import messageRoutes from './messageRoutes.js';
import eventRoutes from './eventRoutes.js';
import materialRoutes from './materialRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import reportRoutes from './reportRoutes.js';
import adminRoutes from './adminRoutes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/profile', profileRoutes);
router.use('/announcements', announcementRoutes);
router.use('/posts', postRoutes);
router.use('/messages', messageRoutes);
router.use('/events', eventRoutes);
router.use('/materials', materialRoutes);
router.use('/notifications', notificationRoutes);
router.use('/reports', reportRoutes);
router.use('/admin', adminRoutes);

export default router;
