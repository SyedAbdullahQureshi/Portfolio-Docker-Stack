import { query, queryOne, execute } from '../config/db.js';

export const Notification = {
  async create({ user_id, type, message, link = null }) {
    const res = await execute(
      `INSERT INTO notifications (user_id, type, message, link) VALUES (?, ?, ?, ?)`,
      [user_id, type, message, link]
    );
    return res.insertId;
  },

  async listForUser(userId, { unreadOnly = false, limit = 50 } = {}) {
    const where = 'WHERE user_id = ?';
    const params = [userId];
    let sql = `SELECT * FROM notifications ${where} ORDER BY created_at DESC LIMIT ?`;
    if (unreadOnly) {
      sql = `SELECT * FROM notifications WHERE user_id = ? AND is_read = 0 ORDER BY created_at DESC LIMIT ?`;
    }
    params.push(limit);
    return query(sql, params);
  },

  async unreadCount(userId) {
    const row = await queryOne(
      'SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0',
      [userId]
    );
    return row ? row.n : 0;
  },

  async markRead(id, userId) {
    return execute(
      'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?',
      [id, userId]
    );
  },

  async markAllRead(userId) {
    return execute(
      'UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0',
      [userId]
    );
  },
};
