import { query, queryOne, execute } from '../config/db.js';

export const Conversation = {
  /**
   * Find an existing conversation between two users, or create one.
   * The pair is normalized so user1_id < user2_id, which lets us rely on the
   * (user1_id, user2_id) unique constraint to prevent duplicate conversations.
   */
  async findOrCreate(userA, userB) {
    const [a, b] = [userA, userB].sort((x, y) => x - y);
    let conv = await queryOne(
      'SELECT * FROM conversations WHERE user1_id = ? AND user2_id = ?',
      [a, b]
    );
    if (conv) return conv;
    try {
      const res = await execute(
        'INSERT INTO conversations (user1_id, user2_id) VALUES (?, ?)',
        [a, b]
      );
      conv = { id: res.insertId, user1_id: a, user2_id: b };
    } catch (err) {
      // Race condition: another request created it first — re-fetch.
      conv = await queryOne(
        'SELECT * FROM conversations WHERE user1_id = ? AND user2_id = ?',
        [a, b]
      );
    }
    return conv;
  },

  async findById(id) {
    return queryOne('SELECT * FROM conversations WHERE id = ?', [id]);
  },

  /**
   * List conversations for a user with the other participant and last message.
   * The current user is matched against either user1_id or user2_id.
   */
  async listForUser(userId) {
    return query(
      `SELECT c.id, c.updated_at,
              u.id AS peer_id, u.full_name AS peer_name, u.role AS peer_role,
              u.status AS peer_status,
              m.content AS last_message, m.created_at AS last_message_at,
              (SELECT COUNT(*) FROM messages m2
                WHERE m2.conversation_id = c.id AND m2.user_id != ?) AS unread_count
         FROM conversations c
         JOIN users u ON u.id = CASE WHEN c.user1_id = ? THEN c.user2_id ELSE c.user1_id END
         LEFT JOIN messages m ON m.id = (
             SELECT id FROM messages
              WHERE conversation_id = c.id
              ORDER BY created_at DESC LIMIT 1
         )
        WHERE c.user1_id = ? OR c.user2_id = ?
        ORDER BY c.updated_at DESC`,
      [userId, userId, userId, userId]
    );
  },

  async touch(id) {
    return execute('UPDATE conversations SET updated_at = NOW() WHERE id = ?', [id]);
  },

  async belongsTo(conversationId, userId) {
    const row = await queryOne(
      'SELECT id FROM conversations WHERE id = ? AND (user1_id = ? OR user2_id = ?)',
      [conversationId, userId, userId]
    );
    return !!row;
  },
};
