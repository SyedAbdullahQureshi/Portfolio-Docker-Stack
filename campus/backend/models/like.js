import { queryOne, execute } from '../config/db.js';

export const Like = {
  async find(postId, userId) {
    return queryOne(
      'SELECT * FROM post_likes WHERE post_id = ? AND user_id = ?',
      [postId, userId]
    );
  },

  async add(postId, userId) {
    const res = await execute(
      'INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)',
      [postId, userId]
    );
    return res.insertId;
  },

  async remove(postId, userId) {
    return execute(
      'DELETE FROM post_likes WHERE post_id = ? AND user_id = ?',
      [postId, userId]
    );
  },

  async count(postId) {
    const row = await queryOne('SELECT COUNT(*) AS n FROM post_likes WHERE post_id = ?', [postId]);
    return row ? row.n : 0;
  },
};
