document.addEventListener('DOMContentLoaded', function () {
  // Skip dashboard pages - they have their own complete topbar
  if (document.body.classList.contains('dashboard-page')) return;

  const topHome = document.querySelector('.top-home');
  let topActions = null;
  if (topHome) {
    topActions = topHome.closest('.top-actions');
    if (!topActions) {
      topActions = document.createElement('div');
      topActions.className = 'top-actions';
      topHome.parentNode.insertBefore(topActions, topHome);
      topActions.append(topHome);
    }

    let backButton = topActions.querySelector('.top-back');
    if (!backButton) {
      backButton = document.createElement('button');
      backButton.className = 'top-back';
      backButton.type = 'button';
      backButton.innerHTML = '<i class="fa-solid fa-arrow-left" aria-hidden="true"></i><span>Back</span>';
      backButton.setAttribute('aria-label', 'Go back');
      backButton.addEventListener('click', function () {
        if (document.body.classList.contains('po-form-active')) {
          document.getElementById('cancelOrderBtn')?.click();
          return;
        }
        if (document.body.classList.contains('mrn-form-active')) {
          document.getElementById('cancelMrnBtn')?.click();
          return;
        }
        if (window.history.length > 1) window.history.back();
        else window.location.assign(new URL('dashboard.html', window.location.href).href);
      });
    }

    let topUserLink = document.getElementById('topUserLink');
    if (!topUserLink) {
      topUserLink = document.createElement('a');
      topUserLink.id = 'topUserLink';
      topUserLink.className = 'top-user';
      topUserLink.href = 'login.html';
      topUserLink.setAttribute('aria-label', 'Login');
      topUserLink.innerHTML = '<i class="fa-solid fa-user" aria-hidden="true"></i><span id="topUserLabel"></span>';
    }

    // Keep the app's upper ribbon in the same order on every screen.
    topActions.append(topUserLink, backButton, topHome);
  }
  
  // Add sidebar resize functionality
  const sidebar = document.getElementById('dashboardSidebar') || document.getElementById('erpSidebar');
  if (sidebar) {
    // Check if resize handle already exists (added by Sidebar component)
    let dragHandle = sidebar.querySelector('.sidebar-resize-handle');
    if (!dragHandle) {
      dragHandle = document.createElement('div');
      dragHandle.className = 'sidebar-resize-handle';
      dragHandle.setAttribute('role', 'separator');
      dragHandle.setAttribute('aria-label', 'Resize sidebar');
      dragHandle.setAttribute('aria-orientation', 'vertical');
      dragHandle.setAttribute('tabindex', '0');
      sidebar.appendChild(dragHandle);
    }

    let isDragging = false;
    let startX = 0;
    let startWidth = 0;

    const mainContent = document.querySelector('.erp-main') || document.querySelector('.dashboard-main') || document.querySelector('.main-content-wrapper');

    const handleMouseDown = (e) => {
      if (e.button !== 0) return; // Only left mouse button
      isDragging = true;
      startX = e.clientX;
      startWidth = sidebar.offsetWidth;
      
      // Add visual feedback
      document.body.style.cursor = 'ew-resize';
      document.body.style.userSelect = 'none';
      dragHandle.classList.add('resizing');
      
      // Prevent default to avoid text selection
      e.preventDefault();
    };

    const handleMouseMove = (e) => {
      if (!isDragging) return;
      
      const deltaX = e.clientX - startX;
      let newWidth = startWidth + deltaX;
      
      // Clamp to min/max
      newWidth = Math.max(180, Math.min(400, newWidth));
      
      // Apply width
      sidebar.style.width = newWidth + 'px';
      if (mainContent) {
        mainContent.style.marginLeft = newWidth + 'px';
      }
    };

    const handleMouseUp = () => {
      if (!isDragging) return;
      isDragging = false;
      
      // Save to localStorage
      const finalWidth = sidebar.offsetWidth;
      localStorage.setItem('erpSidebarWidth', finalWidth.toString());
      
      // Remove visual feedback
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      dragHandle.classList.remove('resizing');
    };

    // Keyboard support for accessibility
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const step = e.key === 'ArrowLeft' ? -10 : 10;
        const currentWidth = sidebar.offsetWidth;
        const newWidth = Math.max(180, Math.min(400, currentWidth + step));
        sidebar.style.width = newWidth + 'px';
        if (mainContent) {
          mainContent.style.marginLeft = newWidth + 'px';
        }
        localStorage.setItem('erpSidebarWidth', newWidth.toString());
      }
    };

    dragHandle.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    dragHandle.addEventListener('keydown', handleKeyDown);

    // Load saved width from localStorage
    const savedWidth = localStorage.getItem('erpSidebarWidth');
    if (savedWidth) {
      const width = parseInt(savedWidth, 10);
      if (width >= 180 && width <= 400) {
        sidebar.style.width = width + 'px';
        if (mainContent) {
          mainContent.style.marginLeft = width + 'px';
        }
      }
    }
  }
});
