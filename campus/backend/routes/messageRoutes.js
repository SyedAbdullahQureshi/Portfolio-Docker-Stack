import { Router } from 'express';
import {
  listConversations,
  startConversation,
  getConversation,
  sendMessage,
  listChatableUsers,
} from '../controllers/messageController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/users', requireAuth, listChatableUsers);
router.get('/conversations', requireAuth, listConversations);
router.post('/conversations', requireAuth, startConversation);
router.get('/conversations/:id', requireAuth, getConversation);
router.post('/conversations/:id/messages', requireAuth, sendMessage);

export default router;
