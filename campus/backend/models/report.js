import { query, queryOne, execute } from '../config/db.js';

export const Report = {
  async create({ report_type, post_id = null, comment_id = null, reported_user_id = null, reporter_id, reason }) {
    const res = await execute(
      `INSERT INTO reports
         (report_type, post_id, comment_id, reported_user_id, reporter_id, reason)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [report_type, post_id, comment_id, reported_user_id, reporter_id, reason]
    );
    return res.insertId;
  },

  async findAll({ status, limit = 100 } = {}) {
    const params = [];
    let clause = '';
    if (status) { clause = 'WHERE r.status = ?'; params.push(status); }
    return query(
      `SELECT r.*,
              reporter.full_name AS reporter_name,
              reported.full_name AS reported_user_name
         FROM reports r
         JOIN users reporter ON reporter.id = r.reporter_id
         LEFT JOIN users reported ON reported.id = r.reported_user_id
         ${clause}
        ORDER BY r.created_at DESC
        LIMIT ?`,
      [...params, limit]
    );
  },

  async findById(id) {
    return queryOne('SELECT * FROM reports WHERE id = ?', [id]);
  },

  async setStatus(id, status) {
    return execute('UPDATE reports SET status = ? WHERE id = ?', [status, id]);
  },

  async countByStatus(status) {
    const row = await queryOne('SELECT COUNT(*) AS n FROM reports WHERE status = ?', [status]);
    return row ? row.n : 0;
  },
};
