import { Server } from 'socket.io';
import { Conversation } from '../models/conversation.js';
import { Message } from '../models/message.js';
import { notifyNewMessage } from './notificationService.js';

// userId -> Set(socketId)
const onlineUsers = new Map();

export function setupSocket(httpServer, sessionMiddleware) {
  const io = new Server(httpServer, {
    cors: { origin: configureCorsOrigins(), credentials: true },
  });

  // Reuse the session middleware so we can authenticate socket connections.
  io.use((socket, next) => {
    sessionMiddleware(socket.request, {}, next);
  });

  // Auth guard for the socket: reject unauthenticated connections.
  io.use((socket, next) => {
    const user = socket.request.session?.user;
    if (!user) {
      return next(new Error('Unauthorized'));
    }
    socket.data.user = user;
    next();
  });

  io.on('connection', (socket) => {
    const userId = socket.data.user.id;
    addOnline(userId, socket.id);
    io.emit('presence:update', { userId, online: true });

    socket.on('chat:send', async (payload, ack) => {
      try {
        const { conversationId, content } = payload || {};
        if (!conversationId || typeof content !== 'string' || !content.trim()) {
          if (ack) ack({ error: 'Invalid payload.' });
          return;
        }
        // Enforce authorization: the sender must be a participant.
        const allowed = await Conversation.belongsTo(conversationId, userId);
        if (!allowed) {
          if (ack) ack({ error: 'Not authorized for this conversation.' });
          return;
        }

        const message = await Message.create({
          conversation_id: conversationId,
          sender_id: userId,
          content: content.trim().slice(0, 2000),
        });
        await Conversation.touch(conversationId);

        const sender = socket.data.user;
        const payloadOut = {
          ...message,
          sender_name: sender.full_name,
        };
        // Deliver to the other participant if they are online.
        const conv = await Conversation.findById(conversationId);
        const peerId = conv.user1_id === userId ? conv.user2_id : conv.user1_id;
        io.to(peerId, 'chat:message').emit('chat:message', payloadOut);
        // Echo back to sender for confirmation.
        socket.emit('chat:message', payloadOut);

        // Persist a notification for the recipient.
        notifyNewMessage(peerId, sender.full_name).catch(() => {});

        if (ack) ack({ ok: true, message: payloadOut });
      } catch (err) {
        console.error('[socket chat:send]', err.message);
        if (ack) ack({ error: 'Failed to send message.' });
      }
    });

    socket.on('typing', async (payload) => {
      const { conversationId, isTyping } = payload || {};
      if (!conversationId) return;
      try {
        const peerSockets = await onlineSocketsForConversation(conversationId, userId);
        for (const peer of peerSockets) {
          io.to(peer).emit('typing', { conversationId, userId, isTyping });
        }
      } catch (err) {
        console.error('[socket typing]', err.message);
      }
    });

    socket.on('disconnect', () => {
      const stillOnline = removeOnline(userId, socket.id);
      if (!stillOnline) {
        io.emit('presence:update', { userId, online: false });
      }
    });
  });

  return io;
}

function addOnline(userId, socketId) {
  if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
  onlineUsers.get(userId).add(socketId);
}

function removeOnline(userId, socketId) {
  const set = onlineUsers.get(userId);
  if (!set) return false;
  set.delete(socketId);
  if (set.size === 0) onlineUsers.delete(userId);
  return onlineUsers.has(userId);
}

async function onlineSocketsForConversation(conversationId, userId) {
  // Find the peer in this conversation and return their socket ids.
  const conv = await Conversation.findById(conversationId);
  if (!conv) return [];
  const peerId = conv.user1_id === userId ? conv.user2_id : conv.user1_id;
  return [...(onlineUsers.get(peerId) || [])];
}

export function isOnline(userId) {
  return onlineUsers.has(userId);
}

export function configureCorsOrigins() {
  const origins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (origins.length) return origins;
  return true; // allow all in dev when unset
}
