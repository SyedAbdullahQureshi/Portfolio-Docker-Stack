import { queryOne, execute } from '../config/db.js';

export const StudentProfile = {
  async findByUserId(userId) {
    return queryOne(
      `SELECT sp.*, d.name AS department_name, d.code AS department_code
         FROM student_profiles sp
         LEFT JOIN departments d ON d.id = sp.department_id
        WHERE sp.user_id = ?`,
      [userId]
    );
  },

  async create({ user_id, student_id, department_id, major, enrollment_year, phone, bio, avatar_url }) {
    const res = await execute(
      `INSERT INTO student_profiles
         (user_id, student_id, department_id, major, enrollment_year, phone, bio, avatar_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [user_id, student_id, department_id, major, enrollment_year, phone, bio, avatar_url]
    );
    return res.insertId;
  },

  async update(id, { student_id, department_id, major, enrollment_year, phone, bio, avatar_url }) {
    return execute(
      `UPDATE student_profiles
          SET student_id = ?, department_id = ?, major = ?, enrollment_year = ?,
              phone = ?, bio = ?, avatar_url = ?
        WHERE id = ?`,
      [student_id, department_id, major, enrollment_year, phone, bio, avatar_url, id]
    );
  },
};
