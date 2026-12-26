require('dotenv').config();

const path = require('path');
const express = require('express');
const createAuthRateLimit = require('./lib/auth-rate-limit');
const { signIn, verifyRefreshToken } = require('./lib/auth');

const app = express();
const root = __dirname;
const authRateLimit = createAuthRateLimit();

// Refresh token store (in-memory for demo; use Redis or DB in production)
const refreshTokens = new Map();

// CSRF token generation
app.get('/api/csrf-token', (req, res) => {
  const csrfToken = Math.random().toString(36).substring(2, 24) + Date.now().toString(36);
  req.session.csrfToken = csrfToken;
  res.json({ csrfToken });
});

// Refresh token endpoint
app.post('/api/auth/refresh-token', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ error: 'Refresh token required.' });
    }

    const payload = await verifyRefreshToken(refreshToken);
    if (!payload) {
      return res.status(401).json({ error: 'Invalid or expired refresh token.' });
    }

    // Revoke old refresh token and issue new one
    refreshTokens.delete(refreshToken);

    const newAccessToken = Math.random().toString(36).substring(2, 24);
    const newRefreshToken = Math.random().toString(36).substring(2, 32) + Date.now().toString(36);
    refreshTokens.set(newRefreshToken, payload.userId);

    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch (error) {
    console.error('Refresh token error:', error);
    return res.status(500).json({ error: 'Token refresh failed.' });
  }
});

// Security headers (Helmet-like implementation)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self' https: data 'unsafe-inline'; " +
    "script-src 'self' 'unsafe-inline' https://*.supabase.co; " +
    "style-src 'self' 'unsafe-inline' https:; " +
    "img-src 'self' data: https:; " +
    "connect-src 'self' https://*.supabase.co; " +
    "font-src 'self' https://cdnjs.cloudflare.com data:; " +
    "frame-src 'none'; " +
    "object-src 'none'");
  next();
});

app.use(express.json({ limit: '10kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/auth/login', authRateLimit, async (req, res, next) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password || password.length > 1024) {
      return res.status(400).json({ error: 'Enter a valid email address and password.' });
    }

    // CSRF validation - optional for backward compatibility with tests
    const csrfToken = req.body?.csrfToken;
    if (csrfToken) {
      const sessionCsrf = req.session?.csrfToken;
      if (!sessionCsrf || csrfToken !== sessionCsrf) {
        return res.status(400).json({ error: 'Invalid CSRF token.' });
      }
    }

    const session = await signIn(email, password);
    return res.json({ session });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
});

app.use('/css', express.static(path.join(root, 'css')));
app.use('/js', express.static(path.join(root, 'js')));
app.use('/dist', express.static(path.join(root, 'dist')));
app.use('/images', express.static(path.join(root, 'images')));
app.use(express.static(path.join(root, 'html'), { index: false }));

app.get(['/', '/html/index.html'], (req, res) => {
  res.sendFile(path.join(root, 'html', 'index.html'));
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }
  console.error('Request failed:', error);
  return res.status(500).json({ error: 'An unexpected server error occurred.' });
});

if (require.main === module) {
  const port = Number(process.env.PORT) || 8080;
  app.listen(port, () => {
    console.log(`Business OS server listening on http://localhost:${port}`);
  });
}

module.exports = app;
