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

  client.auth.getSession().then(({ data, error }) => {
    if (error) throw error;
    if (data.session) window.location.replace('dashboard.html');
  }).catch((error) => {
    message.textContent = `Unable to check your sign-in session: ${error.message}`;
    message.hidden = false;
  });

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
    client.auth.signInWithPassword({ email, password }).then(({ data, error }) => {
      if (error) throw error;
      if (!data.session) throw new Error('Supabase did not return an authenticated session.');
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
