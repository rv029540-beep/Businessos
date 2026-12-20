// Environment configuration - bundled by webpack with dotenv-webpack
window.ENV_CONFIG = {
  SUPABASE_URL: process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    'https://your-project-ref.supabase.co',
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    'your-anon-key'
};