import { Conversation } from '../models/conversation.js';
import { Message } from '../models/message.js';
import { User } from '../models/user.js';
import { cleanLongText } from '../middleware/validate.js';

/** GET /api/messages/conversations */
export async function listConversations(req, res, next) {
  try {
    const conversations = await Conversation.listForUser(req.user.id);
    res.json({ conversations });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/messages/conversations
 * Start a conversation with another user. Enforces authorization: you can only
 * message active users and never yourself.
 */
export async function startConversation(req, res, next) {
  try {
    const peerId = Number(req.body?.userId);
    if (!peerId || peerId === req.user.id) {
      return res.status(422).json({ error: 'Select a valid user to message.' });
    }
    const peer = await User.findById(peerId);
    if (!peer || peer.status !== 'active') {
      return res.status(404).json({ error: 'User not found or unavailable.' });
    }
    const conversation = await Conversation.findOrCreate(req.user.id, peerId);
    res.status(201).json({ message: 'Conversation started.', conversation });
  } catch (err) {
    next(err);
  }
}

/** GET /api/messages/conversations/:id */
export async function getConversation(req, res, next) {
  try {
    const conversationId = Number(req.params.id);
    const allowed = await Conversation.belongsTo(conversationId, req.user.id);
    if (!allowed) return res.status(403).json({ error: 'You are not authorized to view this conversation.' });

    const messages = await Message.history(conversationId);
    const conv = await Conversation.findById(conversationId);
    const peerId = conv.user1_id === req.user.id ? conv.user2_id : conv.user1_id;
    const peer = await User.findById(peerId);
    res.json({
      conversation: { id: conv.id, peer: User.toPublicUser(peer) },
      messages,
    });
  } catch (err) {
    next(err);
  }
}

/** GET /api/messages/users — users the current user can start a chat with. */
export async function listChatableUsers(req, res, next) {
  try {
    const { query } = await import('../config/db.js');
    const rows = await query(
      `SELECT u.id, u.full_name, u.role
         FROM users u
        WHERE u.status = 'active'
          AND u.id != ?
        ORDER BY u.full_name`,
      [req.user.id]
    );
    res.json({ users: rows });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/messages/conversations/:id/messages
 * Persist a message via HTTP (also supported over Socket.IO). Enforces that the
 * sender is a participant of the conversation.
 */
export async function sendMessage(req, res, next) {
  try {
    const conversationId = Number(req.params.id);
    const allowed = await Conversation.belongsTo(conversationId, req.user.id);
    if (!allowed) return res.status(403).json({ error: 'You are not authorized to message in this conversation.' });

    const content = cleanLongText(req.body?.content, 2000);
    if (!content) return res.status(422).json({ error: 'Message content is required.' });

    const message = await Message.create({ conversation_id: conversationId, sender_id: req.user.id, content });
    await Conversation.touch(conversationId);
    res.status(201).json({ message, conversation_id: conversationId });
  } catch (err) {
    next(err);
  }
}
