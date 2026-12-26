document.addEventListener('DOMContentLoaded', function () {
  const pageParams = new URLSearchParams(window.location.search);
  const mode = pageParams.get('mode') || '';

  const docNoField = document.getElementById('docNo');
  const dateField = document.getElementById('voucherDate');
  const itemsBody = document.getElementById('voucherItemsBody');
  const requestedByField = document.getElementById('requestedBy');

  if (!docNoField || !dateField || !itemsBody || !requestedByField) return;

  const isDesignPreview = window.BUSINESSOS_PREVIEW_MODE === true;
  const appStorageReady = window.APP_STORAGE_READY || Promise.resolve();
  let storageReady = !window.APP_STORAGE_READY;
  if (isDesignPreview) {
    IMS.setEmployeeOptions = (select) => {
      select.replaceChildren(new Option('Select employee / requested by', ''));
    };
    IMS.departmentMaster = () => ['MEP', 'Civil', 'Housekeeping'];
    IMS.warehouseMaster = () => ['Umbrella', 'Main Warehouse', 'Central Store'];
    IMS.items = () => [];
  }

  IMS.setEmployeeOptions(requestedByField);
  const departmentOptions = IMS.departmentMaster();
  const warehouseOptions = IMS.warehouseMaster();
  const warehouseSelect = document.getElementById('warehouse');
  warehouseSelect.innerHTML = `<option value="">Select warehouse</option>${warehouseOptions.map((warehouse) =>
    `<option value="${IMS.esc(warehouse)}">${IMS.esc(warehouse)}</option>`
  ).join('')}`;
  function renderDepartmentOptions() {
    ['department', 'toDepartment'].forEach((id) => {
      const departmentSelect = document.getElementById(id);
      if (!departmentSelect) return;
      const selectedDepartment = departmentSelect.value;
      const options = departmentOptions.map((department) =>
        `<option value="${IMS.esc(department)}">${IMS.esc(department)}</option>`
      ).join('');
      departmentSelect.innerHTML = `<option value="">Select department</option>${options}`;
      if (departmentOptions.includes(selectedDepartment)) departmentSelect.value = selectedDepartment;
    });
  }
  renderDepartmentOptions();

  const vouchersKey = 'materialRequisitionVouchers';
  const saveButton = document.getElementById('saveVoucherBtn');
  const returnLink = document.getElementById('returnToIssueList');
  const previousButton = document.getElementById('previousVoucherBtn');
  const nextButton = document.getElementById('nextVoucherBtn');
  if (isDesignPreview && saveButton) {
    saveButton.disabled = true;
    saveButton.textContent = 'Preview Only';
    saveButton.title = 'Saving is disabled in design preview.';
  }
  if (!storageReady && saveButton && !isDesignPreview) saveButton.disabled = true;
  const requestedDocNo = pageParams.get('docNo');
  const returnTo = pageParams.get('returnTo') === 'pending' ? 'pending' : 'all';
  let currentDocNo = '';
  let isSaving = false;
  const availableStockCache = new Map();
  if (returnLink) returnLink.href = `material-issue-list.html?view=${returnTo}`;

  function getVoucherStatus(voucher) {
    return String(voucher?.authorizationStatus || voucher?.status || 'Pending').trim() || 'Pending';
  }

  function normalizeCode(value) {
    return String(value || '').trim().toLocaleLowerCase();
  }

  function readStoredArray(key) {
    const records = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(records)) throw new Error(`Saved ${key} data is invalid.`);
    return records;
  }

  function getAvailableStockByCode(excludedDocNo = currentDocNo, refresh = false) {
    const cacheKey = String(excludedDocNo || '');
    if (refresh) availableStockCache.delete(cacheKey);
    if (availableStockCache.has(cacheKey)) return availableStockCache.get(cacheKey);

    const vouchers = readVouchers().filter((voucher) =>
      !cacheKey || String(voucher.docNo || '') !== cacheKey
    );
    const stockByCode = WarehouseStockReport.availableStockByCode(
      IMS.items(),
      readStoredArray('ims_mrn'),
      vouchers,
      readStoredArray('ims_warehouse_opening_assignments')
    );
    availableStockCache.set(cacheKey, stockByCode);
    return stockByCode;
  }

  window.addEventListener('storage', (event) => {
    const inventoryKeys = [
      'ims_items',
      'softManagerItems',
      'ims_mrn',
      'materialRequisitionVouchers',
      'ims_warehouse_opening_assignments'
    ];
    if (event.key && !inventoryKeys.some((key) =>
      event.key === key || event.key.endsWith(`:${key}`)
    )) return;
    availableStockCache.clear();
    if (!storageReady) return;
    itemsBody.querySelectorAll('select[aria-label="Item"]').forEach((select) => {
      const row = select.closest('tr');
      const selectedCode = select.value;
      select.innerHTML = itemOptionsHtml(selectedCode);
      populateItemDetails(row);
    });
  });

  function itemOptionsHtml(selectedCode = '') {
    const items = IMS.items();
    const availableStock = getAvailableStockByCode();
    const selected = normalizeCode(selectedCode);
    const eligibleItems = items.filter((item) => {
      const code = normalizeCode(item.code);
      return item.name.trim() && ((availableStock.get(code) || 0) > 0 || code === selected);
    });
    const prompt = eligibleItems.length ? 'Select saved item' : 'No items currently in stock';
    return `<option value="">${prompt}</option>${eligibleItems.map((item) =>
      `<option value="${IMS.esc(item.code)}"${normalizeCode(item.code) === selected ? ' selected' : ''}>${IMS.esc(item.name)}</option>`
    ).join('')}`;
  }

  function localDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function voucherPrefix(date = new Date()) {
    const year = date.getFullYear();
    const startYear = date.getMonth() >= 3 ? year : year - 1;
    return `${String(startYear).slice(-2)}-${String(startYear + 1).slice(-2)}`;
  }

  function readVouchers() {
    if (isDesignPreview) return [];
    const stored = JSON.parse(localStorage.getItem(vouchersKey) || '[]');
    if (!Array.isArray(stored)) throw new Error('Saved voucher data is invalid.');
    if (!stored.every((voucher) => voucher && typeof voucher === 'object' && !Array.isArray(voucher))) {
      throw new Error('Saved voucher data contains an invalid record.');
    }
    return stored;
  }

  function createDocumentNumber() {
    const savedVouchers = readVouchers();
    const period = voucherPrefix();
    const savedNumbers = new Set(savedVouchers.map((voucher) => String(voucher.docNo || '')));
    const numberPrefix = `MRIU/${period}/`;
    let nextNumber = savedVouchers.reduce((highest, voucher) => {
      const docNo = String(voucher.docNo || '');
      if (!docNo.startsWith(numberPrefix)) return highest;
      const sequence = Number(docNo.slice(numberPrefix.length));
      return Number.isInteger(sequence) && sequence > highest ? sequence : highest;
    }, 0);
    let docNo = '';
    do {
      nextNumber += 1;
      docNo = `MRIU/${period}/${String(nextNumber).padStart(5, '0')}`;
    } while (savedNumbers.has(docNo));
    return docNo;
  }

  function addItemRow(item = {}) {
    const row = document.createElement('tr');
    const fields = [
      { value: '', type: 'text', label: 'Brand' },
      { value: '', type: 'text', label: 'Item' },
      { value: '', type: 'text', label: 'Description' },
      { value: '', type: 'text', label: 'Units' },
      { value: '', type: 'number', label: 'Quantity', min: '0', step: '0.01' },
      { value: '', type: 'number', label: 'Stock in hand', min: '0', step: '0.01', readonly: true }
    ];

    row.innerHTML = `<td></td>${fields.map((field, index) => {
      const key = ['brand', 'item', 'description', 'unit', 'quantity', 'stock'][index];
      const value = item[key] ?? field.value;
      if (index === 1) return `<td><select aria-label="Item">${itemOptionsHtml(item.code || '')}</select></td>`;
      return `<td><input type="${field.type}" value="${String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" aria-label="${field.label}"${field.min ? ` min="${field.min}"` : ''}${field.step ? ` step="${field.step}"` : ''}${field.readonly ? ' readonly' : ''}></td>`;
    }).join('')}`;
    row.dataset.itemCode = item.code || '';
    itemsBody.appendChild(row);
    populateItemDetails(row);
    renumberItems();
  }

  function populateItemDetails(row) {
    const inputs = row.querySelectorAll('input, select');
    const itemSelect = inputs[1];
    const code = normalizeCode(itemSelect.value);
    if (!code) {
      row.dataset.itemCode = '';
      [0, 2, 3, 5].forEach((index) => { inputs[index].value = ''; });
      return;
    }
    const item = IMS.items().find((entry) => normalizeCode(entry.code) === code);
    if (!item) {
      itemSelect.value = '';
      row.dataset.itemCode = '';
      [0, 2, 3, 5].forEach((index) => { inputs[index].value = ''; });
      return;
    }
    const availableStock = getAvailableStockByCode().get(code) || 0;
    row.dataset.itemCode = item.code;
    inputs[0].value = item.brand || '';
    inputs[2].value = item.description || '';
    inputs[3].value = item.unit || 'Nos';
    inputs[5].value = String(availableStock);
    setStatus('');
  }

  function renumberItems() {
    Array.from(itemsBody.rows).forEach((row, index) => {
      row.cells[0].textContent = String(index + 1);
    });
  }

  function collectItems() {
    const masterItems = new Map(IMS.items().map((item) => [normalizeCode(item.code), item]));
    return Array.from(itemsBody.rows).map((row) => {
      const values = Array.from(row.querySelectorAll('input, select')).map((input) => input.value.trim());
      const masterItem = masterItems.get(normalizeCode(row.dataset.itemCode));
      return {
        brand: values[0],
        item: masterItem?.name || '',
        code: masterItem?.code || '',
        description: values[2],
        unit: values[3],
        quantity: values[4],
        stock: values[5]
      };
    }).filter((item) => item.brand || item.item || item.description || item.quantity);
  }

  function setStatus(message) {
    let status = document.getElementById('voucherStatus');
    if (!status) {
      status = document.createElement('p');
      status.id = 'voucherStatus';
      status.className = 'ims-message';
      status.setAttribute('role', 'status');
      document.querySelector('.voucher-footer')?.appendChild(status);
    }
    status.textContent = message;
  }

  function resetForm({ preserveStatus = false } = {}) {
    currentDocNo = createDocumentNumber();
    docNoField.value = currentDocNo;
    dateField.value = localDateString();
    ['warehouse', 'department', 'location', 'requestedBlock', 'receivingBlock', 'toDepartment', 'requestType'].forEach((id) => {
      const field = document.getElementById(id);
      if (field) field.selectedIndex = 0;
    });
    IMS.setEmployeeOptions(requestedByField);
    ['narration'].forEach((id) => {
      const field = document.getElementById(id);
      if (field) field.value = '';
    });
    itemsBody.replaceChildren();
    for (let index = 0; index < 5; index += 1) addItemRow();
    if (!preserveStatus) setStatus('');
  }

  function loadVoucher(voucher) {
    currentDocNo = voucher.docNo;
    docNoField.value = voucher.docNo;
    dateField.value = voucher.date || localDateString();
    IMS.setEmployeeOptions(requestedByField, voucher.requestedBy || voucher.authorizedPerson || '');
    ['warehouse', 'department', 'location', 'narration', 'requestType', 'requestedBlock', 'receivingBlock', 'toDepartment']
      .forEach((id) => {
        const field = document.getElementById(id);
        if (field && voucher[id] !== undefined) field.value = voucher[id];
      });
    requestedByField.value = voucher.requestedBy || voucher.authorizedPerson || '';
    itemsBody.replaceChildren();
    (voucher.items || []).forEach(addItemRow);
    while (itemsBody.rows.length < 5) addItemRow();
    setStatus(`Viewing saved voucher ${voucher.docNo} (${getVoucherStatus(voucher)}).`);
  }

  function collectVoucherData() {
    const items = collectItems();
    if (!dateField.value) {
      window.alert('Please select a voucher date.');
      return null;
    }
    if (!items.length) {
      window.alert('Add at least one item with an item name and quantity greater than zero.');
      return null;
    }
    const masterItems = new Map(IMS.items().map((item) => [normalizeCode(item.code), item]));
    const requestedByCode = new Map();
    for (const line of items) {
      const code = normalizeCode(line.code);
      const masterItem = masterItems.get(code);
      const quantity = Number(line.quantity);
      if (!masterItem || line.item.trim().toLocaleLowerCase() !== masterItem.name.trim().toLocaleLowerCase()) {
        window.alert('Select an item saved in Item Master.');
        return null;
      }
      if (!Number.isFinite(quantity) || quantity <= 0) {
        window.alert('Enter a quantity greater than zero for each item.');
        return null;
      }
      requestedByCode.set(code, (requestedByCode.get(code) || 0) + quantity);
    }
    let availableStock;
    try {
      availableStock = getAvailableStockByCode(currentDocNo, true);
    } catch (error) {
      console.error('Could not verify available material stock.', error);
      setStatus('Current stock could not be verified. Check the saved stock records and try again.');
      window.alert('Current stock could not be verified. The voucher was not saved.');
      return null;
    }
    for (const [code, requestedQuantity] of requestedByCode) {
      const stock = availableStock.get(code) || 0;
      if (requestedQuantity > stock) {
        const item = masterItems.get(code);
        const message = `Only ${stock} ${item.unit || 'units'} of ${item.name} are available; ${requestedQuantity} requested.`;
        setStatus(message);
        window.alert(message);
        return null;
      }
    }

    return {
      docNo: currentDocNo,
      date: dateField.value,
      warehouse: document.getElementById('warehouse').value,
      department: document.getElementById('department').value,
      location: document.getElementById('location').value,
      requestedBlock: document.getElementById('requestedBlock').value,
      receivingBlock: document.getElementById('receivingBlock').value,
      toDepartment: document.getElementById('toDepartment').value,
      requestedBy: requestedByField.value.trim(),
      narration: document.getElementById('narration').value.trim(),
      requestType: document.getElementById('requestType').value,
      items
    };
  }

  function persistVoucher(formData) {
    const vouchers = readVouchers();
    const now = new Date();
    const existingIndex = vouchers.findIndex((saved) => saved.docNo === currentDocNo);
    const existing = existingIndex >= 0 ? vouchers[existingIndex] : null;

    const existingStatus = existing ? getVoucherStatus(existing) : 'Pending';
    const voucher = {
      ...(existing || {}),
      ...formData,
      createdBy: existing?.createdBy || localStorage.getItem('loggedInUser') || 'User',
      createdDate: existing?.createdDate || localDateString(now),
      createdTime: existing?.createdTime || now.toLocaleTimeString(),
      authorizationStatus: existingStatus,
      status: existing?.status || existingStatus
    };

    if (existingIndex >= 0) vouchers[existingIndex] = voucher;
    else vouchers.push(voucher);
    localStorage.setItem(vouchersKey, JSON.stringify(vouchers));
    return voucher;
  }

  function setActionBusy(isBusy) {
    isSaving = isBusy;
    if (!saveButton) return;
    saveButton.disabled = isBusy;
    if (isBusy) saveButton.setAttribute('aria-busy', 'true');
    else saveButton.removeAttribute('aria-busy');
  }

  function saveVoucher() {
    if (isDesignPreview) {
      setStatus('This design preview is read-only. Voucher saving is disabled.');
      return;
    }
    if (!storageReady) {
      setStatus('Database is still connecting. Please wait a moment and try again.');
      return;
    }
    if (isSaving) return;
    const formData = collectVoucherData();
    if (!formData) return;

    setActionBusy(true);
    try {
      const voucher = persistVoucher(formData);
      const approved = ['approved', 'authorized', 'issued', 'completed']
        .includes(getVoucherStatus(voucher).toLocaleLowerCase());
      const params = new URLSearchParams({
        view: approved ? 'all' : 'pending',
        saved: voucher.docNo
      });
      window.location.href = `material-issue-list.html?${params.toString()}`;
    } catch (error) {
      console.error('Could not save material issue voucher.', error);
      window.alert('Voucher could not be saved. Please check browser storage and try again.');
    } finally {
      setActionBusy(false);
    }
  }

  document.getElementById('createVoucherBtn')?.addEventListener('click', () => {
    window.location.href = 'voucher-create.html';
  });
  document.getElementById('addItemBtn')?.addEventListener('click', () => addItemRow());
  itemsBody.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || event.shiftKey || !event.target.matches('input')) return;
    const row = event.target.closest('tr');
    const rowInputs = [...row.querySelectorAll('input:not([readonly])')];
    if (row !== itemsBody.lastElementChild || event.target !== rowInputs.at(-1)) return;

    event.preventDefault();
    addItemRow();
    itemsBody.lastElementChild.querySelector('input')?.focus();
  });
  itemsBody.addEventListener('change', (event) => {
    if (!event.target.matches('select[aria-label="Item"]')) return;
    populateItemDetails(event.target.closest('tr'));
  });
  document.getElementById('deleteItemBtn')?.addEventListener('click', () => {
    if (itemsBody.rows.length > 1) itemsBody.deleteRow(-1);
    else {
      itemsBody.rows[0]?.querySelectorAll('input, select').forEach((input) => { input.value = ''; });
      if (itemsBody.rows.length === 1) itemsBody.rows[0].dataset.itemCode = '';
    }
    renumberItems();
  });
  document.getElementById('saveVoucherBtn')?.addEventListener('click', saveVoucher);
  document.getElementById('newVoucherBtn')?.addEventListener('click', () => {
    if (collectItems().some((item) => item.item || item.quantity) &&
        !window.confirm('Discard this unsaved voucher and create a new one?')) return;
    resetForm();
  });
  previousButton?.addEventListener('click', () => {
    if (isSaving || previousButton.disabled) return;
    previousButton.disabled = true;
    nextButton && (nextButton.disabled = true);
    try {
      const vouchers = readVouchers();
      const index = vouchers.findIndex((voucher) => voucher.docNo === currentDocNo);
      const targetIndex = index < 0 ? vouchers.length - 1 : index - 1;
      if (targetIndex >= 0) loadVoucher(vouchers[targetIndex]);
    } finally {
      previousButton.disabled = false;
      nextButton && (nextButton.disabled = false);
    }
  });
  nextButton?.addEventListener('click', () => {
    if (isSaving || nextButton.disabled) return;
    previousButton && (previousButton.disabled = true);
    nextButton.disabled = true;
    try {
      const vouchers = readVouchers();
      const index = vouchers.findIndex((voucher) => voucher.docNo === currentDocNo);
      if (index >= 0 && index < vouchers.length - 1) loadVoucher(vouchers[index + 1]);
      else resetForm();
    } finally {
      previousButton && (previousButton.disabled = false);
      nextButton.disabled = false;
    }
  });
  document.getElementById('printVoucherBtn')?.addEventListener('click', () => window.print());

  appStorageReady.then(() => {
    storageReady = true;
    IMS.setEmployeeOptions(requestedByField);
    const currentWarehouse = warehouseSelect.value;
    const currentDepartment = document.getElementById('department')?.value || '';
    const readyWarehouses = IMS.warehouseMaster();
    warehouseSelect.innerHTML = `<option value="">Select warehouse</option>${readyWarehouses.map((warehouse) =>
      `<option value="${IMS.esc(warehouse)}">${IMS.esc(warehouse)}</option>`
    ).join('')}`;
    if (readyWarehouses.includes(currentWarehouse)) warehouseSelect.value = currentWarehouse;
    departmentOptions.splice(0, departmentOptions.length, ...IMS.departmentMaster());
    renderDepartmentOptions();
    const departmentField = document.getElementById('department');
    if (departmentOptions.includes(currentDepartment) && departmentField) departmentField.value = currentDepartment;
    if (saveButton && !isDesignPreview) saveButton.disabled = false;

    try {
      if (requestedDocNo) {
        const vouchers = readVouchers();
        const existingVoucher = vouchers.find((voucher) => voucher.docNo === requestedDocNo);
        if (existingVoucher) {
          loadVoucher(existingVoucher);
        } else {
          window.alert('The selected voucher could not be found. Opening a new voucher instead.');
          resetForm();
        }
      } else {
        resetForm();
      }
    } catch (error) {
      console.error('Could not initialize material issue voucher.', error);
      window.alert('A new voucher could not be created. Please check browser storage.');
    }
  }, (error) => {
    console.error('Could not initialize material issue voucher storage.', error);
    setStatus('Database connection is not ready. Please sign in again or retry once connected.');
    window.alert('Database connection is not ready. The material issue form could not be loaded.');
  });
});
