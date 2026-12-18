window.addEventListener('DOMContentLoaded', function () {
  const form = document.getElementById('loginForm');
  const message = document.getElementById('loginMessage');

  if (!form) return;

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    if (!email || !password) {
      message.textContent = 'Please enter both email and password.';
      message.hidden = false;
      return;
    }

    // LocalStorage-only mode - accept any credentials and set default user
    const defaultUser = {
      username: 'admin',
      fullName: 'Admin User',
      email: email,
      role: 'Administrator',
      loggedInAt: new Date().toISOString()
    };
    localStorage.setItem('softManagerUser', JSON.stringify(defaultUser));
    localStorage.setItem('softManagerLoggedIn', 'true');

    message.textContent = '';
    message.hidden = true;

    window.location.replace('dashboard-new.html');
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
