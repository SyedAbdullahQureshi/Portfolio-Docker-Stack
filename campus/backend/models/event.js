import { query, queryOne, execute } from '../config/db.js';

export const Event = {
  async findAll({ search, category, upcomingOnly = false, limit = 100 } = {}) {
    const where = [];
    const params = [];
    if (search) {
      where.push('(e.title LIKE ? OR e.description LIKE ? OR e.location LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (category) {
      where.push('e.category = ?');
      params.push(category);
    }
    if (upcomingOnly) where.push('e.event_date >= NOW()');
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    return query(
      `SELECT e.*,
              u.full_name AS organizer_name,
              (SELECT COUNT(*) FROM event_registrations r WHERE r.event_id = e.id) AS registered_count
         FROM events e
         JOIN users u ON u.id = e.user_id
         ${clause}
        ORDER BY e.event_date ASC
        LIMIT ?`,
      [...params, limit]
    );
  },

  async findById(id) {
    return queryOne(
      `SELECT e.*, u.full_name AS organizer_name,
              (SELECT COUNT(*) FROM event_registrations r WHERE r.event_id = e.id) AS registered_count
         FROM events e
         JOIN users u ON u.id = e.user_id
        WHERE e.id = ?`,
      [id]
    );
  },

  async create({ user_id, category, title, description, location, event_date, capacity }) {
    const res = await execute(
      `INSERT INTO events (user_id, category, title, description, location, event_date, capacity)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [user_id, category, title, description, location, event_date, capacity]
    );
    return res.insertId;
  },

  async update(id, { category, title, description, location, event_date, capacity }) {
    return execute(
      `UPDATE events
          SET category = ?, title = ?, description = ?, location = ?, event_date = ?, capacity = ?
        WHERE id = ?`,
      [category, title, description, location, event_date, capacity, id]
    );
  },

  async delete(id) {
    return execute('DELETE FROM events WHERE id = ?', [id]);
  },

  async count() {
    const row = await queryOne('SELECT COUNT(*) AS n FROM events');
    return row ? row.n : 0;
  },
};
