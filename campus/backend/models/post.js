import { query, queryOne, execute } from '../config/db.js';

export const Post = {
  async findAll({ search, limit = 100 } = {}) {
    const params = [];
    let clause = '';
    if (search) {
      clause = 'WHERE p.title LIKE ? OR p.content LIKE ?';
      params.push(`%${search}%`, `%${search}%`);
    }
    return query(
      `SELECT p.*,
              u.full_name AS author_name,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count,
              (SELECT COUNT(*) FROM post_likes l WHERE l.post_id = p.id) AS like_count
         FROM posts p
         JOIN users u ON u.id = p.user_id
         ${clause}
        ORDER BY p.created_at DESC
        LIMIT ?`,
      [...params, limit]
    );
  },

  async findById(id) {
    return queryOne(
      `SELECT p.*, u.full_name AS author_name, u.role AS author_role
         FROM posts p
         JOIN users u ON u.id = p.user_id
        WHERE p.id = ?`,
      [id]
    );
  },

  async findComments(postId) {
    return query(
      `SELECT c.*, u.full_name AS author_name, u.role AS author_role
         FROM comments c
         JOIN users u ON u.id = c.user_id
        WHERE c.post_id = ?
        ORDER BY c.created_at ASC`,
      [postId]
    );
  },

  async create({ user_id, title, content }) {
    const res = await execute(
      'INSERT INTO posts (user_id, title, content) VALUES (?, ?, ?)',
      [user_id, title, content]
    );
    return res.insertId;
  },

  async update(id, { title, content }) {
    return execute('UPDATE posts SET title = ?, content = ? WHERE id = ?', [title, content, id]);
  },

  async delete(id) {
    return execute('DELETE FROM posts WHERE id = ?', [id]);
  },

  async count() {
    const row = await queryOne('SELECT COUNT(*) AS n FROM posts');
    return row ? row.n : 0;
  },
};
