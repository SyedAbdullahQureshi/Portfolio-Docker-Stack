import { Router } from 'express';
import { getProfile, updateProfile, listDepartments } from '../controllers/profileController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, getProfile);
router.put('/', requireAuth, updateProfile);

// Departments are needed by several forms; auth is optional for listing.
router.get('/departments', requireAuth, listDepartments);

export default router;
