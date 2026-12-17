window.addEventListener('DOMContentLoaded', function () {
  // LocalStorage-only mode - auto-login as local user
  // Set default user data if not already set
  if (!localStorage.getItem('softManagerUser')) {
    const defaultUser = {
      username: 'admin',
      fullName: 'Admin User',
      email: 'admin@example.com',
      role: 'Administrator'
    };
    localStorage.setItem('softManagerUser', JSON.stringify(defaultUser));
  }
  window.location.replace('dashboard-new.html');
});
