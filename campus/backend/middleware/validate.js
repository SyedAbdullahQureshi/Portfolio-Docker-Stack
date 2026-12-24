/**
 * Lightweight, dependency-free server-side validation helpers.
 * All controllers validate input here before touching the database.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value) {
  return typeof value === 'string' && EMAIL_RE.test(value.trim());
}

export function isNonEmptyString(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}

/** Trim and return a sanitized string, or null if invalid. */
export function cleanString(value, max = 255) {
  if (typeof value !== 'string') return null;
  const v = value.trim();
  if (v.length === 0 || v.length > max) return null;
  return v;
}

export function cleanLongText(value, max = 5000) {
  if (typeof value !== 'string') return null;
  const v = value.trim();
  if (v.length === 0 || v.length > max) return null;
  return v;
}

/** Validate a password policy: min 8 chars, at least one letter and one digit. */
export function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) return false;
  return /[A-Za-z]/.test(value) && /[0-9]/.test(value);
}

/** Validate a date string (ISO or MySQL datetime) is a real date. */
export function isValidDate(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

/**
 * Collect validation errors into a single object. Returns null when valid,
 * otherwise an object mapping field -> message for the client.
 */
export function collectErrors(fields) {
  const errors = {};
  for (const [name, msg] of Object.entries(fields)) {
    if (msg) errors[name] = msg;
  }
  return Object.keys(errors).length ? errors : null;
}
