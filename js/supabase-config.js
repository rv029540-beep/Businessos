// Supabase configuration
// Uses ENV_CONFIG from env-config.bundle.js (bundled with dotenv-webpack)
const SUPABASE_URL = (typeof window !== 'undefined' && window.ENV_CONFIG && window.ENV_CONFIG.SUPABASE_URL) || 'https://your-project-ref.supabase.co';
const SUPABASE_ANON_KEY = (typeof window !== 'undefined' && window.ENV_CONFIG && window.ENV_CONFIG.SUPABASE_ANON_KEY) || 'your-anon-key';

let supabaseClient = null;

function initSupabase() {
  if (typeof window.supabase === 'undefined') {
    console.warn('Supabase client not loaded. Make sure to include the Supabase JS library.');
    return null;
  }

  if (!supabaseClient && SUPABASE_URL && SUPABASE_ANON_KEY &&
      !SUPABASE_URL.includes('your-project-ref') &&
      !SUPABASE_ANON_KEY.includes('your-anon-key')) {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }

  return supabaseClient;
}

function getSupabase() {
  return supabaseClient;
}

window.SUPABASE_CONFIG = {
  url: SUPABASE_URL,
  anonKey: SUPABASE_ANON_KEY,
  init: initSupabase,
  getClient: getSupabase,
  isConfigured: () => !SUPABASE_URL.includes('your-project-ref') && !SUPABASE_ANON_KEY.includes('your-anon-key')
};
