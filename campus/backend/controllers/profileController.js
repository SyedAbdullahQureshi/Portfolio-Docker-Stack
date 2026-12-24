import { User } from '../models/user.js';
import { StudentProfile } from '../models/studentProfile.js';
import { FacultyProfile } from '../models/facultyProfile.js';
import { Department } from '../models/department.js';
import { cleanString, cleanLongText, collectErrors } from '../middleware/validate.js';

/** GET /api/profile */
export async function getProfile(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    let profile = null;
    if (user.role === 'student') profile = await StudentProfile.findByUserId(user.id);
    if (user.role === 'faculty') profile = await FacultyProfile.findByUserId(user.id);
    res.json({ user: User.toPublicUser(user), profile });
  } catch (err) {
    next(err);
  }
}

/** PUT /api/profile */
export async function updateProfile(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    const body = req.body || {};
    let profileId;

    if (user.role === 'student') {
      let profile = await StudentProfile.findByUserId(user.id);
      const errors = collectErrors({
        student_id: !cleanString(body.student_id, 50) && !profile
          ? 'Student ID is required.'
          : null,
      });
      if (errors) return res.status(422).json({ error: 'Validation failed.', details: errors });

      if (!profile) {
        const student_id = cleanString(body.student_id, 50) || `S-${new Date().getFullYear()}-${String(user.id).padStart(5, '0')}`;
        const id = await StudentProfile.create({
          user_id: user.id,
          student_id,
          department_id: body.department_id ? Number(body.department_id) : null,
          major: cleanString(body.major, 150),
          enrollment_year: body.enrollment_year ? Number(body.enrollment_year) : null,
          phone: cleanString(body.phone, 30),
          bio: cleanLongText(body.bio, 1000),
          avatar_url: cleanString(body.avatar_url, 255),
        });
        profileId = id;
      } else {
        profileId = profile.id;
        await StudentProfile.update(profile.id, {
          student_id: cleanString(body.student_id, 50) || profile.student_id,
          department_id: body.department_id !== undefined ? Number(body.department_id) || null : profile.department_id,
          major: body.major !== undefined ? cleanString(body.major, 150) : profile.major,
          enrollment_year: body.enrollment_year !== undefined ? Number(body.enrollment_year) || null : profile.enrollment_year,
          phone: body.phone !== undefined ? cleanString(body.phone, 30) : profile.phone,
          bio: body.bio !== undefined ? cleanLongText(body.bio, 1000) : profile.bio,
          avatar_url: body.avatar_url !== undefined ? cleanString(body.avatar_url, 255) : profile.avatar_url,
        });
      }
    } else if (user.role === 'faculty') {
      let profile = await FacultyProfile.findByUserId(user.id);
      if (!profile) {
        const faculty_id = cleanString(body.faculty_id, 50) || `F-${new Date().getFullYear()}-${String(user.id).padStart(5, '0')}`;
        profileId = await FacultyProfile.create({
          user_id: user.id,
          faculty_id,
          department_id: body.department_id ? Number(body.department_id) : null,
          designation: cleanString(body.designation, 100),
          phone: cleanString(body.phone, 30),
          bio: cleanLongText(body.bio, 1000),
          avatar_url: cleanString(body.avatar_url, 255),
        });
      } else {
        profileId = profile.id;
        await FacultyProfile.update(profile.id, {
          faculty_id: cleanString(body.faculty_id, 50) || profile.faculty_id,
          department_id: body.department_id !== undefined ? Number(body.department_id) || null : profile.department_id,
          designation: body.designation !== undefined ? cleanString(body.designation, 100) : profile.designation,
          phone: body.phone !== undefined ? cleanString(body.phone, 30) : profile.phone,
          bio: body.bio !== undefined ? cleanLongText(body.bio, 1000) : profile.bio,
          avatar_url: body.avatar_url !== undefined ? cleanString(body.avatar_url, 255) : profile.avatar_url,
        });
      }
    }

    // Also allow updating the basic name on the user record.
    if (body.full_name) {
      const { execute } = await import('../config/db.js');
      await execute('UPDATE users SET full_name = ? WHERE id = ?', [cleanString(body.full_name, 150), user.id]);
    }

    const updated = await User.findById(user.id);
    const updatedProfile = updated.role === 'student'
      ? await StudentProfile.findByUserId(updated.id)
      : updated.role === 'faculty'
        ? await FacultyProfile.findByUserId(updated.id)
        : null;
    res.json({ message: 'Profile updated.', user: User.toPublicUser(updated), profile: updatedProfile });
  } catch (err) {
    next(err);
  }
}

/** GET /api/departments */
export async function listDepartments(req, res, next) {
  try {
    const departments = await Department.findAll();
    res.json({ departments });
  } catch (err) {
    next(err);
  }
}
