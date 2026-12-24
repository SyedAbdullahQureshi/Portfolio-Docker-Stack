import { queryOne, execute } from '../config/db.js';

export const Comment = {
  async findById(id) {
    return queryOne(
      `SELECT c.*, u.full_name AS author_name, p.title AS post_title, p.user_id AS post_user_id
         FROM comments c
         JOIN users u ON u.id = c.user_id
         JOIN posts p ON p.id = c.post_id
        WHERE c.id = ?`,
      [id]
    );
  },

  async create({ post_id, user_id, content }) {
    const res = await execute(
      'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)',
      [post_id, user_id, content]
    );
    return res.insertId;
  },

  async update(id, { content }) {
    return execute('UPDATE comments SET content = ? WHERE id = ?', [content, id]);
  },

  async delete(id) {
    return execute('DELETE FROM comments WHERE id = ?', [id]);
  },
};
