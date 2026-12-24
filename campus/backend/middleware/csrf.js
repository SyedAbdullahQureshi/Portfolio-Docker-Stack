import crypto from 'node:crypto';

/**
 * CSRF protection via the double-submit cookie pattern.
 *
 * A non-sensitive CSRF token is stored in a readable cookie and must also be
 * sent in a request header (`X-CSRF-Token`) on every state-changing request.
 * Because an attacker on another origin cannot read the cookie (same-origin
 * policy) nor read the response, they cannot forge the matching header.
 *
 * GET/HEAD/OPTIONS are safe (no state change) and are exempt.
 */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const COOKIE_NAME = 'csrf_token';
const HEADER_NAME = 'x-csrf-token';

function ensureToken(req, res, next) {
  let token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    token = crypto.randomBytes(32).toString('hex');
    res.cookie(COOKIE_NAME, token, {
      httpOnly: false, // must be readable by client JS to echo back in the header
      sameSite: 'strict',
      secure: req.secure,
      maxAge: 24 * 60 * 60 * 1000,
    });
  }
  req.csrfToken = token;
  next();
}

export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const cookieToken = req.cookies?.[COOKIE_NAME];
  const headerToken = req.get(HEADER_NAME);

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({ error: 'CSRF token validation failed. Please refresh the page.' });
  }
  next();
}

export { COOKIE_NAME, ensureToken };
