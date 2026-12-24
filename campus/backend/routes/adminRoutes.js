import { Router } from 'express';
import {
  stats,
  listUsers,
  updateUserStatus,
  createUser,
  listDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Everything under /api/admin requires an authenticated admin.
router.use(requireAuth, requireRole('admin'));

router.get('/stats', stats);

router.get('/users', listUsers);
router.post('/users', createUser);
router.patch('/users/:id/status', updateUserStatus);

router.get('/departments', listDepartments);
router.post('/departments', createDepartment);
router.put('/departments/:id', updateDepartment);
router.delete('/departments/:id', deleteDepartment);

export default router;
