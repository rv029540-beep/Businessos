function isPublishableKey(value) {
  const key = typeof value === 'string' ? value.trim() : '';
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
  if (key.startsWith('sb_secret_')) return false;

  const segments = key.split('.');
  if (segments.length !== 3) return false;

  try {
    const payload = JSON.parse(Buffer.from(segments[1], 'base64url').toString('utf8'));
    return payload.role === 'anon';
  } catch {
    return false;
  }
}

function getPublicSupabaseKey(env = process.env) {
  const candidates = [
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    env.SUPABASE_ANON_KEY
  ];
  return candidates.find(isPublishableKey)?.trim() || '';
}

module.exports = { getPublicSupabaseKey, isPublishableKey };
