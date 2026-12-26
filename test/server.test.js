const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const vercelLoginHandler = require('../api/auth/login');
const getMissingVariables = require('../scripts/validate-env');
const { getPublicSupabaseKey } = require('../lib/public-supabase-key');
const app = require('../server');

let server;
let baseUrl;

function createResponseRecorder() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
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
  assert.match(homepage, /Purchasing and inventory tools for B2B operations./);
  assert.match(homepage, /id="signInPanel"[^>]*hidden/);
  assert.match(homepage, /id="loginForm"/);
  assert.match(homepage, /data-show-login/);
  assert.match(homepage, /favicon\.svg\?v=20261222-brand/);
  assert.match(homepage, /marketing-site\.bundle\.js/);
});

test('serves the Business OS browser-tab icon', async () => {
  const response = await fetch(`${baseUrl}/images/favicon.svg`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /image\/svg\+xml/);
  assert.match(await response.text(), /B\./);
});

test('legacy HTML homepage route serves the public website', async () => {
  const response = await fetch(`${baseUrl}/html/index.html`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Purchasing and inventory tools for B2B operations./);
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
  const response = createResponseRecorder();
  await vercelLoginHandler({ method: 'GET', headers: {} }, response);
  assert.equal(response.statusCode, 405);
  assert.equal(response.headers.allow, 'POST');
});

test('Vercel login endpoint rejects missing credentials', async () => {
  const response = createResponseRecorder();
  await vercelLoginHandler({
    method: 'POST',
    headers: { 'x-forwarded-for': '198.51.100.41' },
    body: {}
  }, response);
  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.body, {
    error: 'Enter a valid email address and password.'
  });
});

test('Vercel login endpoint rate-limits repeated attempts from one client', async () => {
  const request = {
    method: 'POST',
    headers: { 'x-forwarded-for': '198.51.100.42' },
    body: {}
  };
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const response = createResponseRecorder();
    await vercelLoginHandler(request, response);
    assert.equal(response.statusCode, 400);
  }

  const limitedResponse = createResponseRecorder();
  await vercelLoginHandler(request, limitedResponse);
  assert.equal(limitedResponse.statusCode, 429);
  assert.ok(Number(limitedResponse.headers['retry-after']) > 0);
  assert.deepEqual(limitedResponse.body, {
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
