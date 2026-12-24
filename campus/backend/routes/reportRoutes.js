import { Router } from 'express';
import { createReport, listReports, updateReport } from '../controllers/reportController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Any authenticated user can report content.
router.post('/', requireAuth, createReport);
// Only admins can list and moderate reports.
router.get('/', requireAuth, requireRole('admin'), listReports);
router.patch('/:id', requireAuth, requireRole('admin'), updateReport);

export default router;
