import { queryOne, execute } from '../config/db.js';

export const EventRegistration = {
  async find(eventId, userId) {
    return queryOne(
      'SELECT * FROM event_registrations WHERE event_id = ? AND user_id = ?',
      [eventId, userId]
    );
  },

  async register(eventId, userId) {
    const res = await execute(
      'INSERT INTO event_registrations (event_id, user_id) VALUES (?, ?)',
      [eventId, userId]
    );
    return res.insertId;
  },

  async unregister(eventId, userId) {
    return execute(
      'DELETE FROM event_registrations WHERE event_id = ? AND user_id = ?',
      [eventId, userId]
    );
  },

  async listParticipants(eventId) {
    return queryOne('SELECT COUNT(*) AS n FROM event_registrations WHERE event_id = ?', [eventId]);
  },
};
