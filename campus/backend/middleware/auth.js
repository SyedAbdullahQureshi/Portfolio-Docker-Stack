import { User } from '../models/user.js';

/**
 * Require an authenticated session. Loads the current user from the DB on each
 * request (cheap with the primary-key lookup and keeps authorization fresh if
 * a user's role/status changes mid-session).
 */
export async function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }
  const user = await User.findById(req.session.user.id);
  if (!user) {
    req.session.destroy(() => {});
    return res.status(401).json({ error: 'Session is no longer valid. Please log in again.' });
  }
  if (user.status !== 'active') {
    return res.status(403).json({ error: 'Your account is not active. Contact an administrator.' });
  }
  // Attach a public-safe user object for downstream handlers/authorization.
  req.user = User.toPublicUser(user);
  next();
}

/** Require one or more roles. `requireRole('faculty','admin')`. */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action.' });
    }
    next();
  };
}

/** Optional auth: attach user if present but never block. */
export async function optionalAuth(req, res, next) {
  if (req.session && req.session.user) {
    const user = await User.findById(req.session.user.id);
    if (user && user.status === 'active') {
      req.user = User.toPublicUser(user);
    }
  }
  next();
}
