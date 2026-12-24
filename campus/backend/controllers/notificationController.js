import { Notification } from '../models/notification.js';

/** GET /api/notifications */
export async function listNotifications(req, res, next) {
  try {
    const { unread } = req.query;
    const notifications = await Notification.listForUser(req.user.id, {
      unreadOnly: unread === 'true' || unread === '1',
    });
    res.json({ notifications, unreadCount: await Notification.unreadCount(req.user.id) });
  } catch (err) {
    next(err);
  }
}

/** GET /api/notifications/unread-count */
export async function unreadCount(req, res, next) {
  try {
    res.json({ unreadCount: await Notification.unreadCount(req.user.id) });
  } catch (err) {
    next(err);
  }
}

/** POST /api/notifications/:id/read */
export async function markRead(req, res, next) {
  try {
    await Notification.markRead(req.params.id, req.user.id);
    res.json({ message: 'Notification marked as read.' });
  } catch (err) {
    next(err);
  }
}

/** POST /api/notifications/read-all */
export async function markAllRead(req, res, next) {
  try {
    await Notification.markAllRead(req.user.id);
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
}
