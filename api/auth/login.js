const { signIn } = require('../../lib/auth');

const WINDOW_MS = 15 * 60 * 1000;
const ATTEMPT_LIMIT = 10;
const MAX_TRACKED_CLIENTS = 5000;
const attemptsByIp = new Map();

function getClientIp(req) {
  const forwardedFor = req.headers?.['x-forwarded-for'];
  if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
    return forwardedFor.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(ip, now = Date.now()) {
  let attempts = attemptsByIp.get(ip);
  if (!attempts || attempts.resetAt <= now) {
    if (!attempts && attemptsByIp.size >= MAX_TRACKED_CLIENTS) {
      for (const [key, record] of attemptsByIp) {
        if (record.resetAt <= now) attemptsByIp.delete(key);
      }
      if (attemptsByIp.size >= MAX_TRACKED_CLIENTS) {
        attemptsByIp.delete(attemptsByIp.keys().next().value);
      }
    }
    attempts = { count: 0, resetAt: now + WINDOW_MS };
    attemptsByIp.set(ip, attempts);
  }

  attempts.count += 1;
  return {
    limited: attempts.count > ATTEMPT_LIMIT,
    retryAfter: Math.max(1, Math.ceil((attempts.resetAt - now) / 1000))
  };
}

module.exports = async function loginHandler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const rateLimit = checkRateLimit(getClientIp(req));
  if (rateLimit.limited) {
    res.setHeader('Retry-After', String(rateLimit.retryAfter));
    return res.status(429).json({
      error: 'Too many sign-in attempts. Please try again later.'
    });
  }

  let body;
  try {
    body = req.body;
  } catch {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }

  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!email || !password || password.length > 1024) {
    return res.status(400).json({ error: 'Enter a valid email address and password.' });
  }

  try {
    const session = await signIn(email, password);
    return res.status(200).json({ session });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Sign-in request failed:', error);
    return res.status(500).json({ error: 'Unable to sign in right now.' });
  }
};
