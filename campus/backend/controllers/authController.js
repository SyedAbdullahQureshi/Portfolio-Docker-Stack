import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { User } from '../models/user.js';
import { StudentProfile } from '../models/studentProfile.js';
import { Department } from '../models/department.js';
import {
  validateEmail,
  validatePassword,
  cleanString,
  cleanLongText,
  isValidDate,
  collectErrors,
} from '../middleware/validate.js';

const BCRYPT_ROUNDS = 10;

function publicUserWithProfile(user) {
  const pub = User.toPublicUser(user);
  return pub;
}

/** POST /api/auth/register */
export async function register(req, res, next) {
  try {
    const body = req.body || {};
    const email = (body.email || '').trim().toLowerCase();
    const full_name = cleanString(body.full_name, 150);
    const password = body.password;
    if (body.role !== undefined && body.role !== 'student') {
      return res.status(403).json({ error: 'Staff accounts require administrator approval.' });
    }
    const role = 'student';

    const errors = collectErrors({
      email: !validateEmail(email) ? 'A valid email is required.' : null,
      full_name: !full_name ? 'Full name is required.' : null,
      password: !validatePassword(password)
        ? 'Password must be at least 8 characters with a letter and a number.'
        : null,
    });
    if (errors) return res.status(422).json({ error: 'Validation failed.', details: errors });

    // Duplicate account prevention.
    const existing = await User.findByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Staff accounts are created through the administrator workflow.
    const userId = await User.create({ email, full_name, password_hash, role, status: 'active' });

    // Create the matching profile skeleton.
    if (role === 'student') {
      const studentId = cleanString(body.student_id, 50) || `S-${new Date().getFullYear()}-${String(userId).padStart(5, '0')}`;
      await StudentProfile.create({
        user_id: userId,
        student_id: studentId,
        department_id: body.department_id ? Number(body.department_id) : null,
        major: cleanString(body.major, 150),
        enrollment_year: body.enrollment_year ? Number(body.enrollment_year) : null,
        phone: cleanString(body.phone, 30),
        bio: cleanLongText(body.bio, 1000),
        avatar_url: cleanString(body.avatar_url, 255),
      });
    }

    const user = await User.findById(userId);
    await new Promise((resolve, reject) => {
      req.session.regenerate(err => err ? reject(err) : resolve());
    });
    req.session.user = { id: user.id, role: user.role, email: user.email };
    res.status(201).json({ message: 'Registration successful.', user: publicUserWithProfile(user) });
  } catch (err) {
    next(err);
  }
}

/** POST /api/auth/login */
export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!validateEmail(email) || !password) {
      return res.status(422).json({ error: 'A valid email and password are required.' });
    }
    const user = await User.findByEmail(email.trim().toLowerCase());
    if (!user) {
      // Generic message to avoid leaking which emails exist.
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (user.status !== 'active') {
      return res.status(403).json({ error: 'This account is pending or suspended. Contact an administrator.' });
    }

    await User.updateLastLogin(user.id);
    await new Promise((resolve, reject) => {
      req.session.regenerate(err => err ? reject(err) : resolve());
    });
    req.session.user = { id: user.id, role: user.role, email: user.email };
    res.json({ message: 'Login successful.', user: publicUserWithProfile(user) });
  } catch (err) {
    next(err);
  }
}

/** POST /api/auth/change-password — change password while logged in. */
export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!validatePassword(newPassword)) {
      return res.status(422).json({
        error: 'New password must be at least 8 characters with a letter and a number.',
      });
    }
    const user = await User.findById(req.user.id);
    const match = await bcrypt.compare(currentPassword || '', user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    const password_hash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await User.updatePassword(user.id, password_hash);
    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    next(err);
  }
}

/** POST /api/auth/logout */
export function logout(req, res) {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: 'Logout failed.' });
    res.clearCookie('connect.sid');
    res.json({ message: 'Logged out.' });
  });
}

/** GET /api/auth/me */
export async function me(req, res) {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated.' });
  res.json({ user: req.user });
}

/** POST /api/auth/request-reset */
export async function requestPasswordReset(req, res, next) {
  try {
    const email = (req.body?.email || '').trim().toLowerCase();
    if (!validateEmail(email)) {
      return res.status(422).json({ error: 'A valid email is required.' });
    }
    const user = await User.findByEmail(email);
    // Always respond the same way to avoid email enumeration.
    const generic = { message: 'If an account exists for that email, a reset link has been generated.' };
    if (!user) return res.json(generic);

    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + (Number(process.env.RESET_TOKEN_TTL_MINUTES || 60) * 60 * 1000));
    await User.setResetToken(user.id, token, expires);

    // No mailer configured in dev: surface the token so the workflow can be tested.
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[password-reset] Token for ${email}: ${token}`);
      return res.json({ ...generic, devResetToken: token });
    }
    // In production you would email a link here.
    return res.json(generic);
  } catch (err) {
    next(err);
  }
}

/** POST /api/auth/reset-password */
export async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body || {};
    if (!token || !validatePassword(password)) {
      return res.status(422).json({
        error: 'Invalid token or password. Password must be 8+ chars with a letter and a number.',
      });
    }
    // Look up the user by their reset token.
    const { queryOne } = await import('../config/db.js');
    const row = await queryOne('SELECT * FROM users WHERE reset_token = ?', [token]);
    if (!row || !row.reset_expires || new Date(row.reset_expires) < new Date()) {
      return res.status(400).json({ error: 'Reset token is invalid or expired.' });
    }
    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await User.updatePassword(row.id, password_hash);
    res.json({ message: 'Password has been reset. You can now log in.' });
  } catch (err) {
    next(err);
  }
}
