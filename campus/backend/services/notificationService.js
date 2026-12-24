import { Notification } from '../models/notification.js';

/**
 * Centralized notification creation. Controllers call these helpers so that the
 * same rules (who gets notified, what they see) are applied consistently.
 */

// Cache of active users ids to fan out announcement notifications.
export async function notifyNewAnnouncement(announcement) {
  // Notify every active user that a new announcement exists.
  const { query } = await import('../config/db.js');
  const users = await query("SELECT id FROM users WHERE status = 'active'");
  for (const u of users) {
    await Notification.create({
      user_id: u.id,
      type: 'announcement',
      message: `New announcement: ${announcement.title}`,
      link: '/announcements.html',
    });
  }
}

export async function notifyNewMessage(recipientId, senderName) {
  return Notification.create({
    user_id: recipientId,
    type: 'message',
    message: `New message from ${senderName}`,
    link: '/messages.html',
  });
}

export async function notifyNewComment(postAuthorId, commenterName, postTitle) {
  return Notification.create({
    user_id: postAuthorId,
    type: 'comment',
    message: `${commenterName} commented on "${postTitle}"`,
    link: '/community.html',
  });
}

export async function notifyEventRegistration(eventCreatorId, registrantName, eventTitle) {
  return Notification.create({
    user_id: eventCreatorId,
    type: 'event',
    message: `${registrantName} registered for "${eventTitle}"`,
    link: '/events.html',
  });
}

export async function notifyAdmin(message, link = null) {
  const { query } = await import('../config/db.js');
  const admins = await query("SELECT id FROM users WHERE role = 'admin' AND status = 'active'");
  for (const a of admins) {
    await Notification.create({ user_id: a.id, type: 'admin', message, link });
  }
}
