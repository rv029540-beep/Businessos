const { signIn } = require('../../lib/auth');

module.exports = async function loginHandler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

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
    console.error('Sign-in request failed:', error);
    return res.status(500).json({ error: 'Unable to sign in right now.' });
  }
};
