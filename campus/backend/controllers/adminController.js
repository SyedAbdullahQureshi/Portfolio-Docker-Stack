import { User } from '../models/user.js';
import { Department } from '../models/department.js';
import { Announcement } from '../models/announcement.js';
import { Event } from '../models/event.js';
import { Post } from '../models/post.js';
import { Report } from '../models/report.js';
import { cleanString, collectErrors } from '../middleware/validate.js';

/** GET /api/admin/stats */
export async function stats(req, res, next) {
  try {
    const [students, faculty, announcements, events, posts, pendingReports] = await Promise.all([
      User.countByRole('student'),
      User.countByRole('faculty'),
      Announcement.count(),
      Event.count(),
      Post.count(),
      Report.countByStatus('pending'),
    ]);
    const departments = await Department.count();

    const recentRegistrations = await User.listAll({ limit: 5 });
    const { query } = await import('../config/db.js');
    const activity = await query(
      `SELECT type, COUNT(*) AS n FROM (
         SELECT 'announcement' AS type FROM announcements
         UNION ALL SELECT 'post' FROM posts
         UNION ALL SELECT 'event' FROM events
         UNION ALL SELECT 'material' FROM study_materials
         UNION ALL SELECT 'registration' FROM users
       ) t GROUP BY type ORDER BY n DESC`
    );

    res.json({
      stats: {
        students,
        faculty,
        announcements,
        events,
        posts,
        departments,
        pendingReports,
      },
      recentRegistrations: recentRegistrations.map((u) => ({
        id: u.id,
        email: u.email,
        full_name: u.full_name,
        role: u.role,
        student_id: u.student_id,
        faculty_id: u.faculty_id,
        created_at: u.created_at,
      })),
      activity,
    });
  } catch (err) {
    next(err);
  }
}

/** GET /api/admin/users */
export async function listUsers(req, res, next) {
  try {
    const { role, status } = req.query;
    const users = await User.listAll({ role: role || null, status: status || null });
    res.json({ users: users.map(User.toPublicUser) });
  } catch (err) {
    next(err);
  }
}

/** PATCH /api/admin/users/:id/status */
export async function updateUserStatus(req, res, next) {
  try {
    const status = ['active', 'pending', 'suspended'].includes(req.body?.status)
      ? req.body.status
      : null;
    if (!status) return res.status(422).json({ error: 'Invalid status.' });
    if (Number(req.params.id) === req.user.id) {
      return res.status(400).json({ error: 'You cannot change your own account status.' });
    }
    await User.setStatus(req.params.id, status);
    res.json({ message: `User status set to ${status}.`, user: await User.findByIdPublic(req.params.id) });
  } catch (err) {
    next(err);
  }
}

/** POST /api/admin/users — create an account (admin only) */
export async function createUser(req, res, next) {
  try {
    const { email, full_name, password, role } = req.body || {};
    const errors = collectErrors({
      email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '') ? 'A valid email is required.' : null,
      full_name: !cleanString(full_name, 150) ? 'Full name is required.' : null,
      password: !password || password.length < 8 ? 'Password must be at least 8 characters.' : null,
      role: !['student', 'faculty', 'admin'].includes(role) ? 'Invalid role.' : null,
    });
    if (errors) return res.status(422).json({ error: 'Validation failed.', details: errors });

    if (await User.findByEmail(email.trim().toLowerCase())) {
      return res.status(409).json({ error: 'Email already in use.' });
    }
    const bcrypt = (await import('bcryptjs')).default;
    const password_hash = await bcrypt.hash(password, 10);
    const id = await User.create({
      email: email.trim().toLowerCase(),
      full_name,
      password_hash,
      role,
      status: 'active',
    });
    res.status(201).json({ message: 'User created.', user: await User.findByIdPublic(id) });
  } catch (err) {
    next(err);
  }
}

/** GET /api/admin/departments */
export async function listDepartments(req, res, next) {
  try {
    res.json({ departments: await Department.findAll() });
  } catch (err) {
    next(err);
  }
}

/** POST /api/admin/departments */
export async function createDepartment(req, res, next) {
  try {
    const errors = collectErrors({
      name: !cleanString(req.body?.name, 100) ? 'Name is required.' : null,
      code: !cleanString(req.body?.code, 20) ? 'Code is required.' : null,
    });
    if (errors) return res.status(422).json({ error: 'Validation failed.', details: errors });
    const id = await Department.create({
      name: cleanString(req.body.name, 100),
      code: cleanString(req.body.code, 20),
      description: cleanString(req.body.description, 500),
    });
    res.status(201).json({ message: 'Department created.', department: await Department.findById(id) });
  } catch (err) {
    next(err);
  }
}

/** PUT /api/admin/departments/:id */
export async function updateDepartment(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!(await Department.findById(id))) return res.status(404).json({ error: 'Department not found.' });
    await Department.update(id, {
      name: cleanString(req.body?.name, 100) || (await Department.findById(id)).name,
      code: cleanString(req.body?.code, 20) || (await Department.findById(id)).code,
      description: cleanString(req.body?.description, 500),
    });
    res.json({ message: 'Department updated.', department: await Department.findById(id) });
  } catch (err) {
    next(err);
  }
}

/** DELETE /api/admin/departments/:id */
export async function deleteDepartment(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!(await Department.findById(id))) return res.status(404).json({ error: 'Department not found.' });
    await Department.delete(id);
    res.json({ message: 'Department deleted.' });
  } catch (err) {
    next(err);
  }
}
