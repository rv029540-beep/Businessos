window.addEventListener('DOMContentLoaded', function () {
  const form = document.getElementById('loginForm');
  const message = document.getElementById('loginMessage');

  if (!form) return;

  const client = window.SUPABASE_CLIENT;
  const submitButton = form.querySelector('[type="submit"]');

  if (!client) {
    message.textContent = 'Database configuration is unavailable. Please contact your administrator.';
    message.hidden = false;
    submitButton.disabled = true;
    return;
  }

  const isPublicLandingPage = ['/', '/index.html', '/html/index.html']
    .includes(window.location.pathname);
  if (!isPublicLandingPage) {
    client.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      if (data.session) window.location.replace('dashboard.html');
    }).catch((error) => {
      message.textContent = `Unable to check your sign-in session: ${error.message}`;
      message.hidden = false;
    });
  }

  // Token refresh: rotate access token every 4 minutes (240 seconds)
  const TOKEN_REFRESH_INTERVAL = 4 * 60 * 1000; // 4 minutes
  let refreshTimer = null;

  function startTokenRefresh() {
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(async () => {
      try {
        const session = client.auth.getSession();
        const refreshToken = session?.refresh_token;
        if (!refreshToken) return;

        const response = await fetch('/api/auth/refresh-token', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken })
        });

        if (!response.ok) {
          console.warn('Token refresh failed, will retry on next interval');
          return;
        }

        const data = await response.json();
        if (data.accessToken && data.refreshToken) {
          await client.auth.setSession({
            access_token: data.accessToken,
            refresh_token: data.refreshToken
          });
          console.log('Token rotated successfully');
        }
      } catch (error) {
        console.warn('Token refresh error:', error.message);
      }
    }, TOKEN_REFRESH_INTERVAL);
  }

  function stopTokenRefresh() {
    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    if (!email || !password) {
      message.textContent = 'Please enter both email and password.';
      message.hidden = false;
      return;
    }

    submitButton.disabled = true;
    message.textContent = 'Signing in…';
    message.hidden = false;
    fetch('/api/csrf-token', { credentials: 'same-origin' })
      .then((response) => response.json())
      .then(({ csrfToken }) => fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
        body: JSON.stringify({ email, password, csrfToken })
      }))
      .then(async (response) => {
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(`The sign-in API returned an unexpected response (HTTP ${response.status}). Check that the deployed API route is available.`);
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Sign-in failed.');
      if (!result.session?.access_token || !result.session?.refresh_token) {
        throw new Error('The server did not return a valid sign-in session.');
      }
      const { error } = await client.auth.setSession(result.session);
      if (error) throw error;
      startTokenRefresh();
      window.location.replace('dashboard.html');
    }).catch((error) => {
      message.textContent = `Sign-in failed: ${error.message}`;
      message.hidden = false;
      submitButton.disabled = false;
    });
  });

  // Password toggle
  const toggleBtn = document.querySelector('.password-toggle');
  const passwordInput = document.getElementById('password');
  if (toggleBtn && passwordInput) {
    toggleBtn.addEventListener('click', function () {
      const type = passwordInput.type === 'password' ? 'text' : 'password';
      passwordInput.type = type;
      toggleBtn.setAttribute('aria-label', type === 'password' ? 'Show password' : 'Hide password');
    });
  }
});
