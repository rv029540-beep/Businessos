const { createClient } = require('@supabase/supabase-js');
const { getPublicSupabaseKey } = require('./public-supabase-key');

async function signIn(email, password) {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = getPublicSupabaseKey(process.env);

  if (!url || !anonKey || url.includes('your-project-ref') ||
      anonKey.includes('your-anon-key') || anonKey.includes('your-publishable-key')) {
    const error = new Error('Authentication is not configured on the server.');
    error.statusCode = 503;
    throw error;
  }

  const supabase = createClient(url, anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false
    }
  });
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.session) {
    const authError = new Error('Email or password is incorrect.');
    authError.statusCode = 401;
    throw authError;
  }

  return {
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token
  };
}

module.exports = { signIn };
