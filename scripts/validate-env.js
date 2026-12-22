require('dotenv').config({ quiet: true });
const { getPublicSupabaseKey } = require('../lib/public-supabase-key');

function getMissingVariables(env = process.env) {
  const missingVariables = [];

  if (!env.SUPABASE_URL && !env.NEXT_PUBLIC_SUPABASE_URL) {
    missingVariables.push('SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL');
  }
  if (!getPublicSupabaseKey(env)) {
    missingVariables.push('a valid Supabase publishable/anon key (service-role keys are not allowed)');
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
