require('dotenv').config({ quiet: true });

function getMissingVariables(env = process.env) {
  const missingVariables = [];

  if (!env.SUPABASE_URL && !env.NEXT_PUBLIC_SUPABASE_URL) {
    missingVariables.push('SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL');
  }
  if (!env.SUPABASE_ANON_KEY && !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    missingVariables.push('SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  }

  return missingVariables;
}

if (require.main === module) {
  const missingVariables = getMissingVariables();
  if (missingVariables.length) {
    console.error(`Missing required environment variables: ${missingVariables.join(', ')}`);
    process.exit(1);
  }
}

module.exports = getMissingVariables;
