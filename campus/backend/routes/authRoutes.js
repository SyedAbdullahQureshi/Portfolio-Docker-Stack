import { Router } from 'express';
import {
  register,
  login,
  logout,
  me,
  requestPasswordReset,
  resetPassword,
  changePassword,
} from '../controllers/authController.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', optionalAuth, me);
router.post('/request-reset', requestPasswordReset);
router.post('/reset-password', resetPassword);
router.post('/change-password', requireAuth, changePassword);

// These are session-aware but the CSRF middleware handles state changes globally.
router.get('/session', requireAuth, me);

export default router;
