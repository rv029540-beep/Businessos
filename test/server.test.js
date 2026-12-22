const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const vercelLoginApp = require('../api/auth/login');
const getMissingVariables = require('../scripts/validate-env');
const { getPublicSupabaseKey } = require('../lib/public-supabase-key');
const app = require('../server');

let server;
let vercelServer;
let baseUrl;
let vercelBaseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  vercelServer = vercelLoginApp.listen(0);
  await new Promise((resolve) => vercelServer.once('listening', resolve));
  vercelBaseUrl = `http://127.0.0.1:${vercelServer.address().port}`;
});

after(async () => {
  await Promise.all([server, vercelServer].map((instance) => new Promise((resolve, reject) => {
    instance.close((error) => error ? reject(error) : resolve());
  })));
});

test('health endpoint reports the server is ready', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('root serves the public Business OS website', async () => {
  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  const homepage = await response.text();
  assert.match(homepage, /Purchasing and inventory, connected/);
  assert.match(homepage, /id="signInPanel"[^>]*hidden/);
  assert.match(homepage, /id="loginForm"/);
  assert.match(homepage, /data-show-login/);
  assert.match(homepage, /marketing-site\.bundle\.js/);
});

test('legacy HTML homepage route serves the public website', async () => {
  const response = await fetch(`${baseUrl}/html/index.html`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Purchasing and inventory, connected/);
});

test('legacy login URL opens the inline sign-in on the public website', async () => {
  const response = await fetch(`${baseUrl}/login.html`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /\/\?signin=1/);
});

test('login endpoint rejects missing credentials without contacting Supabase', async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: 'Enter a valid email address and password.'
  });
});

test('login endpoint reports malformed JSON as a client error', async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{'
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: 'Request body must be valid JSON.'
  });
});

test('Vercel login endpoint only accepts POST requests', async () => {
  const response = await fetch(`${vercelBaseUrl}/api/auth/login`);
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'POST');
});

test('Vercel login endpoint rejects missing credentials', async () => {
  const response = await fetch(`${vercelBaseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: 'Enter a valid email address and password.'
  });
});

test('Vercel login endpoint rate-limits repeated attempts from one client', async () => {
  const url = `${vercelBaseUrl}/api/auth/login`;
  const headers = {
    'Content-Type': 'application/json',
    'X-Forwarded-For': '198.51.100.42'
  };

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify({}) });
    assert.equal(response.status, 400);
  }

  const limitedResponse = await fetch(url, { method: 'POST', headers, body: JSON.stringify({}) });
  assert.equal(limitedResponse.status, 429);
  assert.deepEqual(await limitedResponse.json(), {
    error: 'Too many sign-in attempts. Please try again later.'
  });
});

test('build accepts the Supabase environment variable names set in Vercel', () => {
  assert.deepEqual(getMissingVariables({
    NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example'
  }), []);
});

test('browser config rejects service-role keys', () => {
  const serviceRolePayload = Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url');
  const serviceRoleJwt = `header.${serviceRolePayload}.signature`;

  assert.equal(getPublicSupabaseKey({
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_example'
  }), '');
  assert.equal(getPublicSupabaseKey({
    SUPABASE_ANON_KEY: serviceRoleJwt
  }), '');
  assert.deepEqual(getMissingVariables({
    NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_ANON_KEY: serviceRoleJwt
  }), ['a valid Supabase publishable/anon key (service-role keys are not allowed)']);
});
