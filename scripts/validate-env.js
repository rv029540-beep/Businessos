require('dotenv').config({ quiet: true });

const requiredVariables = ['SUPABASE_URL', 'SUPABASE_ANON_KEY'];
const missingVariables = requiredVariables.filter((name) => !process.env[name]);

if (missingVariables.length) {
  console.error(`Missing required environment variables: ${missingVariables.join(', ')}`);
  process.exit(1);
}
