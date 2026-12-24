import { query, queryOne, execute } from '../config/db.js';

export const Message = {
  async history(conversationId, { limit = 100 } = {}) {
    // Return newest last, then reverse so the client renders chronologically.
    const rows = await query(
      `SELECT m.*, u.full_name AS sender_name
         FROM messages m
         JOIN users u ON u.id = m.sender_id
        WHERE m.conversation_id = ?
        ORDER BY m.created_at DESC
        LIMIT ?`,
      [conversationId, limit]
    );
    return rows.reverse();
  },

  async create({ conversation_id, sender_id, content }) {
    const res = await execute(
      `INSERT INTO messages (conversation_id, sender_id, content) VALUES (?, ?, ?)`,
      [conversation_id, sender_id, content]
    );
    return queryOne('SELECT * FROM messages WHERE id = ?', [res.insertId]);
  },

  async countForConversation(conversationId) {
    const row = await queryOne(
      'SELECT COUNT(*) AS n FROM messages WHERE conversation_id = ?',
      [conversationId]
    );
    return row ? row.n : 0;
  },
};
