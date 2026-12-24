import rateLimit from 'express-rate-limit';

/** Stricter limit on authentication endpoints to blunt brute-force attacks. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

/** General API limit to protect against abuse and noisy clients. */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down.' },
});

/** Per-connection limit for the chat socket to avoid message flooding. */
export const socketMessageLimiter = {
  windowMs: 60 * 1000,
  max: 60,
  message: 'Too many messages. Please slow down.',
};
