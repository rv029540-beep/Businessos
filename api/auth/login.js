const express = require('express');
const createAuthRateLimit = require('../../lib/auth-rate-limit');
const { signIn } = require('../../lib/auth');

const app = express();

app.set('trust proxy', 1);
app.use((req, res, next) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  return next();
});
app.use(express.json({ limit: '10kb' }));
app.use(createAuthRateLimit());

app.use(async (req, res, next) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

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
    return next(error);
  }
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' });
  }
  console.error('Sign-in request failed:', error);
  return res.status(500).json({ error: 'Unable to sign in right now.' });
});

module.exports = app;
