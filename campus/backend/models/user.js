import { query, queryOne, execute } from '../config/db.js';

/** Public-safe user shape (never exposes password_hash). */
function toPublicUser(row) {
  if (!row) return null;
  const { password_hash, reset_token, reset_expires, ...pub } = row;
  return pub;
}

export const User = {
  async findByEmail(email) {
    return queryOne('SELECT * FROM users WHERE email = ?', [email]);
  },

  async findById(id) {
    return queryOne('SELECT * FROM users WHERE id = ?', [id]);
  },

  async findByIdPublic(id) {
    return toPublicUser(await queryOne('SELECT * FROM users WHERE id = ?', [id]));
  },

  async create({ email, full_name, password_hash, role = 'student', status = 'active' }) {
    const res = await execute(
      `INSERT INTO users (email, full_name, password_hash, role, status)
       VALUES (?, ?, ?, ?, ?)`,
      [email, full_name, password_hash, role, status]
    );
    return res.insertId;
  },

  async updatePassword(id, password_hash) {
    return execute(
      `UPDATE users
         SET password_hash = ?, reset_token = NULL, reset_expires = NULL
       WHERE id = ?`,
      [password_hash, id]
    );
  },

  async setResetToken(id, token, expires) {
    return execute(
      `UPDATE users SET reset_token = ?, reset_expires = ? WHERE id = ?`,
      [token, expires, id]
    );
  },

  async clearResetToken(id) {
    return execute(
      `UPDATE users SET reset_token = NULL, reset_expires = NULL WHERE id = ?`,
      [id]
    );
  },

  async updateLastLogin(id) {
    return execute('UPDATE users SET last_login_at = NOW() WHERE id = ?', [id]);
  },

  async setStatus(id, status) {
    return execute('UPDATE users SET status = ? WHERE id = ?', [status, id]);
  },

  async delete(id) {
    return execute('DELETE FROM users WHERE id = ?', [id]);
  },

  async countByRole(role) {
    const row = await queryOne('SELECT COUNT(*) AS n FROM users WHERE role = ?', [role]);
    return row ? row.n : 0;
  },

  async listAll({ role, status, limit = 200 } = {}) {
    const where = [];
    const params = [];
    if (role) { where.push('role = ?'); params.push(role); }
    if (status) { where.push('status = ?'); params.push(status); }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    return query(
      `SELECT u.*, s.student_id, f.faculty_id
         FROM users u
         LEFT JOIN student_profiles s ON s.user_id = u.id
         LEFT JOIN faculty_profiles f ON f.user_id = u.id
         ${clause}
        ORDER BY u.created_at DESC
        LIMIT ?`,
      [...params, limit]
    );
  },

  toPublicUser,
};
