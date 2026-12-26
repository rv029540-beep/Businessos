document.addEventListener('DOMContentLoaded', function () {
  const tableBody = document.getElementById('inventoryTableBody');
  if (!tableBody) return;

  const storageKey = 'materialRequisitionVouchers';
  const pageSize = 25;
  const closedStatuses = new Set(['approved', 'authorized', 'issued', 'completed', 'rejected', 'cancelled', 'canceled', 'void', 'draft']);
  let currentPage = 1;
  let searchQuery = '';
  let activeTab = 'all';
  let activeFilters = null;
  let pendingRequests = new Set(); // For deduplication
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const formatDate = (value) => {
    if (!value) return '';
    const [year, month, day] = value.split('-');
    return `${day}/${month}/${year}`;
  };

  function safeParse(key, fallback = []) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : fallback;
    } catch (e) {
      console.error(`Error parsing ${key}:`, e);
      return fallback;
    }
  }

  function readVouchers() {
    const vouchers = safeParse(storageKey, []);
    if (!Array.isArray(vouchers)) {
      console.error(`Saved ${storageKey} data must be an array.`);
      return [];
    }
    return vouchers;
  }

  function getVisibleVouchers() {
    let vouchers = readVouchers().filter((voucher) => {
      const status = String(voucher?.authorizationStatus || voucher?.status || 'Pending').trim().toLowerCase();
      if (activeTab === 'pending') return !closedStatuses.has(status);
      if (activeTab === 'draft') return status === 'draft';
      return true;
    });

    if (activeFilters) {
      const { startDate, endDate, warehouse, location, brand, item } = activeFilters;
      vouchers = vouchers.filter((voucher) => {
        const voucherDate = String(voucher?.date || voucher?.createdDate || '');
        const voucherItems = Array.isArray(voucher?.items) ? voucher.items : [];
        return (!startDate || Boolean(voucherDate) && voucherDate >= startDate)
          && (!endDate || Boolean(voucherDate) && voucherDate <= endDate)
          && (!warehouse || String(voucher?.warehouse || '').toLocaleLowerCase() === warehouse)
          && (!location || String(voucher?.location || '').toLocaleLowerCase() === location)
          && (!brand || voucherItems.some((entry) => String(entry?.brand || '').toLocaleLowerCase() === brand))
          && (!item || voucherItems.some((entry) => String(entry?.item || '').toLocaleLowerCase() === item));
      });
    }

    const query = searchQuery.trim().toLowerCase();
    return query
      ? vouchers.filter((voucher) => JSON.stringify(voucher).toLowerCase().includes(query))
      : vouchers;
  }

  // Virtual scrolling state
  const virtualScroll = {
    containerHeight: 0,
    rowHeight: 0,
    visibleCount: 0,
    offset: 0,
    totalHeight: 0
  };

  function initVirtualScroll() {
    const container = document.querySelector('.inventory-table-wrapper');
    if (!container) return;
    
    virtualScroll.containerHeight = container.clientHeight;
    const firstRow = tableBody.querySelector('tr');
    if (firstRow) {
      virtualScroll.rowHeight = firstRow.offsetHeight || 44; // default
    } else {
      virtualScroll.rowHeight = 44;
    }
    virtualScroll.visibleCount = Math.max(1, Math.ceil(virtualScroll.containerHeight / virtualScroll.rowHeight));
    virtualScroll.totalHeight = tableBody ? tableBody.scrollHeight : 0;
  }

  function renderVirtualPage(page) {
    const visibleVouchers = getVisibleVouchers();
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const pageVouchers = visibleVouchers.slice(startIndex, endIndex);
    
    tableBody.innerHTML = pageVouchers.map((voucher, index) => `
      <tr data-doc-no="${escapeHtml(voucher.docNo)}" class="voucher-row" title="Double-click to open this voucher">
        <td><input type="checkbox" class="voucher-select" value="${escapeHtml(voucher.docNo)}" aria-label="Select voucher ${escapeHtml(voucher.docNo)}"></td>
        <td>${startIndex + index + 1}</td>
        <td>${escapeHtml(formatDate(voucher.date))}</td>
        <td>${escapeHtml(voucher.docNo)}</td>
        <td>${escapeHtml(voucher.createdBy || 'User')}</td>
        <td>${escapeHtml(formatDate(voucher.createdDate || voucher.date))}</td>
        <td>${escapeHtml(voucher.createdTime || '')}</td>
        <td></td>
        <td></td>
        <td></td>
        <td>${voucher.suspended ? 'True' : 'False'}</td>
        <td>${escapeHtml(voucher.authorizationStatus || 'Pending')}</td>
        <td></td>
        <td>${escapeHtml(voucher.linkStatus || 'Pending')}</td>
      </tr>
    `).join('');
    
    // Update pagination display
    const recordInfo = document.getElementById('recordInfo');
    const firstRecord = visibleVouchers.length ? startIndex + 1 : 0;
    const lastRecord = Math.min(endIndex, visibleVouchers.length);
    if (recordInfo) recordInfo.textContent = `${firstRecord}-${lastRecord} of ${visibleVouchers.length} voucher${visibleVouchers.length === 1 ? '' : 's'}`;
    const totalPages = Math.max(1, Math.ceil(visibleVouchers.length / pageSize));
    const paginationControls = document.querySelector('.pagination-controls');
    if (paginationControls) {
      paginationControls.style.display = visibleVouchers.length <= pageSize ? 'none' : 'flex';
    }
    
    document.getElementById('currentPage').textContent = String(page);
    document.getElementById('pageCount').textContent = String(totalPages);
    document.getElementById('firstPage').disabled = page === 1;
    document.getElementById('prevPage').disabled = page === 1;
    document.getElementById('nextPage').disabled = page === totalPages || visibleVouchers.length === 0;
    document.getElementById('lastPage').disabled = page === totalPages || visibleVouchers.length === 0;
  }

  function handleScroll() {
    const container = document.querySelector('.inventory-table-wrapper');
    if (!container) return;
    
    const scrollTop = container.scrollTop;
    const maxScroll = container.scrollHeight - container.clientHeight;
    
    // Calculate visible page
    let newPage = 1;
    if (virtualScroll.rowHeight > 0) {
      newPage = Math.max(1, Math.min(
        Math.ceil((scrollTop + virtualScroll.rowHeight / 2) / virtualScroll.rowHeight) + 1,
        Math.ceil(getVisibleVouchers().length / pageSize) || 1
      ));
    }
    
    if (newPage !== currentPage) {
      currentPage = newPage;
      renderVirtualPage(currentPage);
    }
  }

  function setupInfiniteScroll() {
    const container = document.querySelector('.inventory-table-wrapper');
    if (!container) return;
    
    container.addEventListener('scroll', handleScroll, { passive: true });
  }

  // Request deduplication
  async function deduplicatedFetch(url, options = {}) {
    const requestKey = url + JSON.stringify(options.body);
    
    if (pendingRequests.has(requestKey)) {
      return; // Already pending
    }
    
    pendingRequests.add(requestKey);
    
    try {
      const response = await fetch(url, options);
      return response;
    } finally {
      pendingRequests.delete(requestKey);
    }
  }

  function setupKeyboardNavigation() {
    // Make table navigable via keyboard
    const rows = tableBody.querySelectorAll('tr.voucher-row');
    let focusedRowIndex = -1;
    
    // Add tabindex to rows for keyboard navigation
    rows.forEach((row, index) => {
      row.setAttribute('tabindex', '0');
      row.setAttribute('role', 'row');
      row.setAttribute('aria-rowindex', index + 1);
    });
    
    // Handle keydown events
    document.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const currentRow = document.activeElement;
        if (!currentRow.classList.contains('voucher-row')) {
          // Focus first row if no row is focused
          if (e.key === 'ArrowDown') {
            rows[0].focus();
            focusedRowIndex = 0;
          }
          return;
        }
        
        let nextIndex;
        if (e.key === 'ArrowDown') {
          nextIndex = Math.min(focusedRowIndex + 1, rows.length - 1);
        } else {
          nextIndex = Math.max(focusedRowIndex - 1, 0);
        }
        
        // Wrap around
        if (nextIndex > rows.length - 1) nextIndex = 0;
        if (nextIndex < 0) nextIndex = rows.length - 1;
        
        // Remove focus from current, add to next
        currentRow.tabIndex = -1;
        rows[nextIndex].tabIndex = 0;
        rows[nextIndex].focus();
        focusedRowIndex = nextIndex;
        
        e.preventDefault();
      }
    });
    
    // Handle Enter key to open voucher
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const focusedRow = document.activeElement;
        if (focusedRow.classList.contains('voucher-row')) {
          const docNo = focusedRow.dataset.docNo;
          if (docNo) {
            window.location.href = `voucher-create.html?docNo=${encodeURIComponent(docNo)}`;
          }
        }
      }
    });
  }

  function setupSearchDebounce() {
    let debounceTimeout;
    const searchInput = document.getElementById('inventorySearch');
    
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimeout);
        debounceTimeout = setTimeout(() => {
          searchQuery = e.target.value;
          currentPage = 1;
          renderVouchers();
        }, 300);
      });
    }
  }

  function init() {
    initVirtualScroll();
    setupKeyboardNavigation();
    setupSearchDebounce();
    setupInfiniteScroll();
    renderVouchers();
  }

  init();
});
