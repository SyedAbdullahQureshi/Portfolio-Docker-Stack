import { query, queryOne, execute } from '../config/db.js';

const VALID_CATEGORIES = ['Academic', 'Examination', 'Events', 'Administration', 'General Notices'];

export const Announcement = {
  validCategories: VALID_CATEGORIES,

  async findAll({ search, category, pinnedOnly = false, limit = 100 } = {}) {
    const where = [];
    const params = [];
    if (search) {
      where.push('(a.title LIKE ? OR a.content LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (category && VALID_CATEGORIES.includes(category)) {
      where.push('a.category = ?');
      params.push(category);
    }
    if (pinnedOnly) where.push('a.is_pinned = 1');
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    // Pinned announcements first, then newest.
    return query(
      `SELECT a.*, u.full_name AS author_name, u.role AS author_role
         FROM announcements a
         JOIN users u ON u.id = a.user_id
         ${clause}
        ORDER BY a.is_pinned DESC, a.created_at DESC
        LIMIT ?`,
      [...params, limit]
    );
  },

  async findById(id) {
    return queryOne(
      `SELECT a.*, u.full_name AS author_name, u.role AS author_role
         FROM announcements a
         JOIN users u ON u.id = a.user_id
        WHERE a.id = ?`,
      [id]
    );
  },

  async create({ user_id, category, title, content, is_pinned }) {
    const res = await execute(
      `INSERT INTO announcements (user_id, category, title, content, is_pinned)
       VALUES (?, ?, ?, ?, ?)`,
      [user_id, category, title, content, is_pinned ? 1 : 0]
    );
    return res.insertId;
  },

  async update(id, { category, title, content, is_pinned }) {
    return execute(
      `UPDATE announcements
          SET category = ?, title = ?, content = ?, is_pinned = ?
        WHERE id = ?`,
      [category, title, content, is_pinned ? 1 : 0, id]
    );
  },

  async delete(id) {
    return execute('DELETE FROM announcements WHERE id = ?', [id]);
  },

  async count() {
    const row = await queryOne('SELECT COUNT(*) AS n FROM announcements');
    return row ? row.n : 0;
  },
};
