import { query, queryOne, execute } from '../config/db.js';

export const Department = {
  async findAll() {
    return query('SELECT * FROM departments ORDER BY name');
  },

  async findById(id) {
    return queryOne('SELECT * FROM departments WHERE id = ?', [id]);
  },

  async create({ name, code, description = null }) {
    const res = await execute(
      'INSERT INTO departments (name, code, description) VALUES (?, ?, ?)',
      [name, code, description]
    );
    return res.insertId;
  },

  async update(id, { name, code, description }) {
    return execute(
      'UPDATE departments SET name = ?, code = ?, description = ? WHERE id = ?',
      [name, code, description, id]
    );
  },

  async delete(id) {
    return execute('DELETE FROM departments WHERE id = ?', [id]);
  },

  async count() {
    const row = await queryOne('SELECT COUNT(*) AS n FROM departments');
    return row ? row.n : 0;
  },
};
