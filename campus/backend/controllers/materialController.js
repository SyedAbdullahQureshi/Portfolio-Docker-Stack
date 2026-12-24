import { randomUUID } from 'node:crypto';
import { queryOne } from '../config/db.js';
import path from 'node:path';
import fs from 'node:fs';
import { StudyMaterial } from '../models/studyMaterial.js';
import { UPLOAD_DIR } from '../middleware/upload.js';
import { cleanString, cleanLongText, collectErrors } from '../middleware/validate.js';

/** GET /api/materials */
export async function listMaterials(req, res, next) {
  try {
    const { search, department, subject } = req.query;
    const materials = await StudyMaterial.findAll({
      search: search || null,
      departmentId: department ? Number(department) : null,
      subject: subject || null,
    });
    res.json({ materials });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/materials (multipart: file + fields)
 * Validates that a file was provided and that its type/size passed multer's
 * filters, then stores the metadata in the database.
 */
export async function createMaterial(req, res, next) {
  try {
    if (!req.file) {
      return res.status(422).json({ error: 'A file is required.' });
    }
    const title = cleanString(req.body.title, 200);
    const subject = cleanString(req.body.subject, 150);
    const errors = collectErrors({
      title: !title ? 'Title is required.' : null,
      subject: !subject ? 'Subject is required.' : null,
    });
    if (errors) {
      // Remove the uploaded file if the metadata is invalid.
      if (req.file.path) fs.unlink(req.file.path, () => {});
      return res.status(422).json({ error: 'Validation failed.', details: errors });
    }

    const id = await StudyMaterial.create({
      user_id: req.user.id,
      department_id: req.body.department_id ? Number(req.body.department_id) : null,
      subject,
      title,
      description: cleanLongText(req.body.description, 1000),
      file_path: req.file.filename || randomUUID(),
      content: req.file.buffer,
      original_name: req.file.originalname,
      mime_type: req.file.mimetype,
      file_size: req.file.size,
    });
    res.status(201).json({ message: 'Study material uploaded.', material: await StudyMaterial.findById(id) });
  } catch (err) {
    next(err);
  }
}

/** GET /api/materials/:id/download */
export async function downloadMaterial(req, res, next) {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) return res.status(404).json({ error: 'Material not found.' });

    if (process.env.DATABASE_URL) {
      const file = await queryOne('SELECT content FROM material_content WHERE material_id = ?', [material.id]);
      if (!file) return res.status(410).json({ error: 'File unavailable.' });
      return res.attachment(material.original_name).type('application/octet-stream').send(file.content);
    }
    const filePath = path.join(UPLOAD_DIR, material.file_path);
    if (!fs.existsSync(filePath)) {
      return res.status(410).json({ error: 'The file is no longer available on the server.' });
    }
    res.download(filePath, material.original_name);
  } catch (err) {
    next(err);
  }
}

/** DELETE /api/materials/:id (uploader or admin) */
export async function deleteMaterial(req, res, next) {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) return res.status(404).json({ error: 'Material not found.' });
    if (material.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You can only delete materials you uploaded.' });
    }
    // Remove the file from disk and the row from the DB.
    const filePath = path.join(UPLOAD_DIR, material.file_path);
    if (!process.env.DATABASE_URL) fs.unlink(filePath, () => {});
    await StudyMaterial.delete(material.id);
    res.json({ message: 'Study material deleted.' });
  } catch (err) {
    next(err);
  }
}
