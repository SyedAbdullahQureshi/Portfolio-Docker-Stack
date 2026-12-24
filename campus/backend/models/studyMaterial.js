import { query, queryOne, execute } from '../config/db.js';

export const StudyMaterial = {
  async findAll({ search, departmentId, subject, limit = 100 } = {}) {
    const where = [];
    const params = [];
    if (search) {
      where.push('(m.title LIKE ? OR m.description LIKE ? OR m.subject LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (departmentId) {
      where.push('m.department_id = ?');
      params.push(departmentId);
    }
    if (subject) {
      where.push('m.subject = ?');
      params.push(subject);
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    return query(
      `SELECT m.*, u.full_name AS uploader_name, d.name AS department_name
         FROM study_materials m
         JOIN users u ON u.id = m.user_id
         LEFT JOIN departments d ON d.id = m.department_id
         ${clause}
        ORDER BY m.created_at DESC
        LIMIT ?`,
      [...params, limit]
    );
  },

  async findById(id) {
    return queryOne(
      `SELECT m.*, u.full_name AS uploader_name, d.name AS department_name
         FROM study_materials m
         JOIN users u ON u.id = m.user_id
         LEFT JOIN departments d ON d.id = m.department_id
        WHERE m.id = ?`,
      [id]
    );
  },

  async create(data) {
    const { user_id, department_id, subject, title, description, file_path, original_name, mime_type, file_size } = data;
    if (process.env.DATABASE_URL) {
      const row = await queryOne(
        `WITH material AS (
          INSERT INTO study_materials
            (user_id,department_id,subject,title,description,file_path,original_name,mime_type,file_size)
          VALUES (?,?,?,?,?,?,?,?,?) RETURNING id
        ) INSERT INTO material_content(material_id,content)
          SELECT id, ? FROM material RETURNING material_id`,
        [user_id, department_id, subject, title, description, file_path, original_name, mime_type, file_size, data.content]
      );
      return row.material_id;
    }
    const res = await execute(
      `INSERT INTO study_materials
         (user_id, department_id, subject, title, description, file_path, original_name, mime_type, file_size)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [user_id, department_id, subject, title, description, file_path, original_name, mime_type, file_size]
    );
    return res.insertId;
  },

  async delete(id) {
    return execute('DELETE FROM study_materials WHERE id = ?', [id]);
  },
};
