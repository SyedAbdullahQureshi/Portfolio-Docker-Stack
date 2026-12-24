import { queryOne, execute } from '../config/db.js';

export const FacultyProfile = {
  async findByUserId(userId) {
    return queryOne(
      `SELECT fp.*, d.name AS department_name, d.code AS department_code
         FROM faculty_profiles fp
         LEFT JOIN departments d ON d.id = fp.department_id
        WHERE fp.user_id = ?`,
      [userId]
    );
  },

  async create({ user_id, faculty_id, department_id, designation, phone, bio, avatar_url }) {
    const res = await execute(
      `INSERT INTO faculty_profiles
         (user_id, faculty_id, department_id, designation, phone, bio, avatar_url)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [user_id, faculty_id, department_id, designation, phone, bio, avatar_url]
    );
    return res.insertId;
  },

  async update(id, { faculty_id, department_id, designation, phone, bio, avatar_url }) {
    return execute(
      `UPDATE faculty_profiles
          SET faculty_id = ?, department_id = ?, designation = ?, phone = ?, bio = ?, avatar_url = ?
        WHERE id = ?`,
      [faculty_id, department_id, designation, phone, bio, avatar_url, id]
    );
  },
};
