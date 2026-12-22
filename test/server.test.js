const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const vercelLoginHandler = require('../api/auth/login');
const getMissingVariables = require('../scripts/validate-env');
const app = require('../server');

let server;
let baseUrl;

function createResponseRecorder() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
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
  assert.match(homepage, /Purchasing and inventory, connected/);
  assert.match(homepage, /id="signInPanel"[^>]*hidden/);
  assert.match(homepage, /id="loginForm"/);
  assert.match(homepage, /data-show-login/);
  assert.match(homepage, /marketing-site\.bundle\.js/);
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

test('Vercel login function only accepts POST requests', async () => {
  const response = createResponseRecorder();
  await vercelLoginHandler({ method: 'GET' }, response);

  assert.equal(response.statusCode, 405);
  assert.equal(response.headers.Allow, 'POST');
});

test('Vercel login function rejects missing credentials', async () => {
  const response = createResponseRecorder();
  await vercelLoginHandler({ method: 'POST', body: {} }, response);

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.body, {
    error: 'Enter a valid email address and password.'
  });
});

test('build accepts the Supabase environment variable names set in Vercel', () => {
  assert.deepEqual(getMissingVariables({
    NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example'
  }), []);
});
