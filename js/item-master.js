document.addEventListener('DOMContentLoaded', function () {
  // File validation utility
  const FileValidator = {
    allowedTypes: {
      excel: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              'application/vnd.ms-excel',
              '.xlsx', '.xls'],
      csv: ['text/csv', 'text/plain', '.csv', '.txt'],
      image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
      pdf: ['application/pdf'],
      general: ['.pdf', '.doc', '.docx', '.jpg', '.png', '.jpeg', '.csv', '.xlsx', '.xls']
    },
    maxSizes: {
      excel: 50 * 1024 * 1024,
      csv: 10 * 1024 * 1024,
      image: 5 * 1024 * 1024,
      pdf: 10 * 1024 * 1024,
      general: 50 * 1024 * 1024
    },
    validate: function(file, type, maxSize) {
      if (!file) {
        return { isValid: false, errorMessage: 'No file selected.' };
      }
      const size = maxSize || (this.maxSizes[type] || this.maxSizes.general);
      const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
      const mimeType = file.type;
      const allowedExts = this.allowedTypes[type] || this.allowedTypes.general;
      const extValid = allowedExts.some(allowed => typeof allowed === 'string' ? allowed === ext : false);
      const mimeValid = mimeType ? allowedExts.some(allowed => typeof allowed === 'string' ? allowed === mimeType : false) : false;
      if (!extValid && !mimeValid) {
        const allowedList = allowedExts.map(a => typeof a === 'string' ? a.replace('.', '').join(', ') : 'unknown');
        return { isValid: false, errorMessage: `Invalid file type. Allowed types: ${allowedList}.` };
      }
      if (file.size > size) {
        const maxMB = Math.round(size / (1024 * 1024));
        return { isValid: false, errorMessage: `File size exceeds ${maxMB}MB limit.` };
      }
      return { isValid: true };
    },
    addValidatorToInput: function(inputId, validationType, messageContainer) {
      const input = document.getElementById(inputId);
      if (!input) return false;
      input.addEventListener('change', (e) => {
        const file = e.target.files[0];
        const result = this.validate(file, validationType);
        if (!result.isValid) {
          e.target.value = '';
          if (messageContainer) {
            messageContainer.textContent = result.errorMessage;
            messageContainer.style.display = 'block';
          } else {
            window.alert(result.errorMessage);
          }
          return false;
        }
        if (messageContainer) {
          messageContainer.style.display = 'none';
        }
        return true;
      });
      return true;
    }
  };

  const storageKey = 'softManagerItems';
  const accountStorageKey = 'softManagerAccounts';
  const form = document.getElementById('itemForm');
  const tableBody = document.getElementById('itemTableBody');
  const itemsView = document.getElementById('itemsView');
  const formPanel = document.getElementById('itemFormPanel');
  const statusMessage = document.getElementById('statusMessage');
  const importStockButton = document.getElementById('importStockBtn');
  const updateItemDepartmentsButton = document.getElementById('updateItemDepartmentsBtn');
  const stockImportFile = document.getElementById('stockImportFile');
  const downloadStockTemplateButton = document.getElementById('downloadStockTemplateBtn');
  const addMasterRecordButton = document.getElementById('addMasterRecordBtn');
  const gstSelect = document.getElementById('itemGst');
  const priceInput = document.getElementById('itemPrice');
  const itemNameInput = document.getElementById('itemName');
  const itemBrandInput = document.getElementById('itemBrand');
  const itemBrandHint = document.getElementById('itemBrandHint');
  const accountForm = document.getElementById('accountForm');
  const accountTableBody = document.getElementById('accountTableBody');
  const accountSearch = document.getElementById('accountSearch');
  const accountMasterPanel = document.getElementById('accountMasterPanel');
  const departmentMasterPanel = document.getElementById('departmentMasterPanel');
  const departmentForm = document.getElementById('departmentForm');
  const departmentTableBody = document.getElementById('departmentTableBody');
  const newDepartmentInput = document.getElementById('newDepartment');
  const warehouseMasterPanel = document.getElementById('warehouseMasterPanel');
  const warehouseForm = document.getElementById('warehouseForm');
  const warehouseTableBody = document.getElementById('warehouseTableBody');
  const newWarehouseInput = document.getElementById('newWarehouse');
  const cancelWarehouseFormButton = document.getElementById('cancelWarehouseFormBtn');
  const employeeMasterPanel = document.getElementById('employeeMasterPanel');
  const employeeForm = document.getElementById('employeeForm');
  const employeeTableBody = document.getElementById('employeeTableBody');
  const employeeNameInput = document.getElementById('employeeName');
  const excelMasterPanel = document.getElementById('excelMasterPanel');
  const excelForm = document.getElementById('excelForm');
  const excelFileInput = document.getElementById('excelFile');
  const accountsView = document.getElementById('accountsView');
  const accountFormPanel = document.getElementById('accountFormPanel');
  const itemLayout = document.getElementById('itemLayout');
  const itemCategories = [
    'Building Material',
    'Electrical',
    'Electronics',
    'Fire And Safety',
    'Hardware',
    'Housekeeping',
    'Stationery'
  ];

  let items = [];
  let accounts = [];
  let departments = [];
  let warehouses = [];
  let employees = [];
  let editingWarehouseName = null;
  let editingEmployeeName = null;
  let editingExcelFile = null;
  let editingId = null;
  let editingAccountId = null;
  let activeCategory = 'all';
  let activeMaster = 'item';
  let stockImportMode = 'stock';
  let itemsStorageReady = true;
  let accountsStorageReady = true;
  let departmentsStorageReady = true;
  let warehousesStorageReady = true;
  let employeesStorageReady = true;

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);

  function setHidden(element, isHidden) {
    element.hidden = isHidden;
    element.classList.toggle('hidden', isHidden);
  }

  function showMessage(message, isError) {
    statusMessage.textContent = message;
    statusMessage.hidden = !message;
    statusMessage.classList.toggle('error', Boolean(isError));
    statusMessage.classList.toggle('visible', Boolean(message));
  }

  function loadItems() {
    const storedItems = localStorage.getItem(storageKey);
    if (!storedItems) return [];

    const parsedItems = JSON.parse(storedItems);
    if (!Array.isArray(parsedItems) || parsedItems.some((item) =>
      !item || typeof item !== 'object' || !Number.isFinite(Number(item.id))
    )) {
      throw new Error('Saved item data is not in the expected format.');
    }
    return parsedItems;
  }

  function persistItems(nextItems) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextItems));
      items = nextItems;
      return true;
    } catch (error) {
      showMessage(`Could not save item data: ${error.message}`, true);
      return false;
    }
  }

  function loadAccounts() {
    const storedAccounts = localStorage.getItem(accountStorageKey);
    if (!storedAccounts) return [];

    const parsedAccounts = JSON.parse(storedAccounts);
    if (!Array.isArray(parsedAccounts) || parsedAccounts.some((account) =>
      !account || typeof account !== 'object' || !Number.isFinite(Number(account.id))
    )) {
      throw new Error('Saved account data is not in the expected format.');
    }
    return parsedAccounts;
  }

  function persistAccounts(nextAccounts) {
    try {
      localStorage.setItem(accountStorageKey, JSON.stringify(nextAccounts));
      accounts = nextAccounts;
      return true;
    } catch (error) {
      showMessage(`Could not save account data: ${error.message}`, true);
      return false;
    }
  }

  function switchMaster(master) {
    activeMaster = master;
    closeForm();
    closeAccountForm();
    closeEmployeeForm();
    closeExcelForm();
    const masterTabs = {
      item: { tab: document.getElementById('itemsMasterTab'), panel: itemLayout, title: 'Item Master', description: 'Manage item details, stock, and GST rates.', addLabel: 'item', ready: itemsStorageReady },
      account: { tab: document.getElementById('accountsMasterTab'), panel: accountMasterPanel, title: 'Account Master', description: 'Manage vendors and account details used for purchase orders.', addLabel: 'account', ready: accountsStorageReady },
      department: { tab: document.getElementById('departmentsMasterTab'), panel: departmentMasterPanel, title: 'Department Master', description: 'Manage departments available in Material Issue.', addLabel: 'department', ready: departmentsStorageReady },
      warehouse: { tab: document.getElementById('warehousesMasterTab'), panel: warehouseMasterPanel, title: 'Warehouse Master', description: 'Manage warehouses available in Material Issue and Purchase Order.', addLabel: 'warehouse', ready: warehousesStorageReady },
      employee: { tab: document.getElementById('employeesMasterTab'), panel: employeeMasterPanel, title: 'Employee Master', description: 'Manage names available in Employee and Requested By fields.', addLabel: 'employee', ready: employeesStorageReady },
      excel: { tab: document.getElementById('excelMasterBtn'), panel: document.getElementById('excelMasterPanel'), title: 'Excel Import', description: 'Import items from Excel files', addLabel: 'excel', ready: true }
    };
    const selected = masterTabs[master] || masterTabs.item;
    Object.entries(masterTabs).forEach(([key, entry]) => {
      const active = key === master;
      entry.tab.classList.toggle('active', active);
      entry.tab.setAttribute('aria-selected', String(active));
      setHidden(entry.panel, !active);
    });
    document.getElementById('masterBreadcrumb').textContent = master === 'item' ? 'Item' : master === 'account' ? 'Account' : master === 'department' ? 'Department' : master === 'warehouse' ? 'Warehouse' : master === 'employee' ? 'Employee' : 'Excel';
    document.getElementById('masterTitle').textContent = selected.title;
    document.getElementById('masterDescription').textContent = selected.description;
    addMasterRecordButton.innerHTML = `<i class="fa-solid fa-plus" aria-hidden="true"></i> Add ${selected.addLabel}`;
    addMasterRecordButton.disabled = !selected.ready;
    showMessage('', false);
  }

  function importExcelFile(file) {
    // Validate file type and size
    const validationResult = FileValidator.validate(file, 'excel');
    if (!validationResult.isValid) {
      window.alert(validationResult.errorMessage);
      return;
    }
    const reader = new FileReader();
    reader.onload = async function(e) {
      const data = e.target.result;
      const workbook = new window.ExcelJS.Workbook();
      const fileBuffer = await file.arrayBuffer();
      await workbook.xlsx.load(fileBuffer);
      
      if (!workbook.worksheets.length) {
        showMessage('No readable sheet found', true);
        return;
      }
      
      const worksheet = workbook.worksheets[0];
      const processedItems = [];
      let headerRow = null;
      
      worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
        if (!headerRow) {
          headerRow = row;
          return;
        }
        
        const itemCode = row.getCell(1).text || row.getCell(0).text;
        const itemName = row.getCell(2).text || row.getCell(1).text;
        const category = row.getCell(3).text || row.getCell(4).text || 'Uncategorized';
        const gstRate = row.getCell(4).text || row.getCell(5).text || '0';
        const unitPrice = row.getCell(5).text || row.getCell(6).text || '0';
        const stock = row.getCell(6).text || row.getCell(7).text || '0';
        
        if (itemCode && itemName) {
          processedItems.push({
            id: itemCode,
            name: itemName,
            category: category,
            gst: parseFloat(gstRate) || 0,
            price: parseFloat(unitPrice) || 0,
            stock: parseInt(stock) || 0
          });
        }
      });
      
      if (processedItems.length > 0) {
        items = processedItems;
        persistItems(items);
        showMessage(`Successfully imported ${processedItems.length} items`, false);
        renderItems();
      } else {
        showMessage('No valid items found in the Excel file', true);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  document.getElementById('importExcelBtn').addEventListener('click', () => {
    const file = document.getElementById('excelFile').files[0];
    if (file) {
      importExcelFile(file);
      document.getElementById('excelFile').value = '';
    } else {
      showMessage('Please select an Excel file first', true);
    }
  });

  function renderCategories() {
    const categories = [...new Set([
      ...itemCategories,
      ...items.map((item) => item.category).filter(Boolean)
    ])].sort((first, second) => first.localeCompare(second));
    const categoryList = document.getElementById('categoryList');

    document.getElementById('categoryCount').textContent = String(categories.length);
    document.getElementById('allItemsCount').textContent = String(items.length);
    categoryList.innerHTML = `<button class="category-option${activeCategory === 'all' ? ' active' : ''}" type="button" data-category="all">
      <span>All items</span> <span id="allItemsCount" class="category-count">${items.length}</span>
    </button>${categories.map((category) => {
      const count = items.filter((item) => item.category === category).length;
      return `<button class="category-option${activeCategory === category ? ' active' : ''}" type="button" data-category="${escapeHtml(category)}">
        <span>${escapeHtml(category)}</span> <span class="category-count">${count}</span>
      </button>`;
    }).join('')}`;
  }

  function clearWarehouseAssignmentsForCodes(codes) {
    const normalized = [...new Set((Array.isArray(codes) ? codes : []).map((code) => String(code || '').trim().toLocaleLowerCase()).filter(Boolean))];
    if (!normalized.length) return;
    try {
      const previousAssignments = JSON.parse(localStorage.getItem('ims_warehouse_opening_assignments') || '[]');
      const nextAssignments = Array.isArray(previousAssignments)
        ? previousAssignments.filter((assignment) => {
            const code = String(assignment?.itemCode || assignment?.code || '').trim().toLocaleLowerCase();
            return !normalized.includes(code);
          })
        : [];
      localStorage.setItem('ims_warehouse_opening_assignments', JSON.stringify(nextAssignments));
    } catch (error) {
      console.error('Could not remove warehouse assignments for deleted items.', error);
    }
  }

  function assignDefaultWarehouseForCodes(codes) {
    const warehouseName = 'Umbrella Facility Management Services Pvt Ltd';
    const normalizedByCode = new Map();
    (Array.isArray(codes) ? codes : []).forEach((code) => {
      const cleaned = String(code || '').trim();
      if (!cleaned) return;
      normalizedByCode.set(cleaned.toLocaleLowerCase(), cleaned);
    });
    if (!normalizedByCode.size) return;
    try {
      const previousAssignments = JSON.parse(localStorage.getItem('ims_warehouse_opening_assignments') || '[]');
      const nextAssignments = Array.isArray(previousAssignments)
        ? previousAssignments.filter((assignment) => {
            const code = String(assignment?.itemCode || assignment?.code || '').trim().toLocaleLowerCase();
            return !normalizedByCode.has(code);
          })
        : [];
      for (const code of normalizedByCode.values()) {
        nextAssignments.push({ itemCode: code, warehouse: warehouseName });
      }
      localStorage.setItem('ims_warehouse_opening_assignments', JSON.stringify(nextAssignments));
    } catch (error) {
      console.error('Could not store default warehouse assignment for uploaded stock.', error);
      showMessage(`Could not assign uploaded stock to ${warehouseName}: ${error.message}`, true);
    }
  }

  function renderItems() {
    const visibleItems = items;
    tableBody.innerHTML = visibleItems.map((item) => `
      <tr>
        <td class="master-id">${escapeHtml(item.id)}</td>
        <td class="item-name-cell">${escapeHtml(item.name)}</td>
        <td>${escapeHtml(item.code)}</td>
        <td>${escapeHtml(item.category || '—')}</td>
        <td>${escapeHtml(item.type || '—')}</td>
        <td><span class="gst-badge">${escapeHtml(IMS.itemGstTotalRate(item))}%</span></td>
        <td>${escapeHtml(item.stock)}</td>
        <td>
          <div style="display: flex; gap: 6px; justify-content: center;">
            <button class="row-action" type="button" data-edit-id="${escapeHtml(item.id)}" aria-label="Edit ${escapeHtml(item.name)}">
              <i class="fa-solid fa-pen" aria-hidden="true"></i>
            </button>
            <button class="row-action" type="button" data-delete-id="${escapeHtml(item.id)}" aria-label="Delete ${escapeHtml(item.name)}" style="color: #b91c1c; border-color: #fecaca; background: #fff7ed;">
              <i class="fa-solid fa-trash" aria-hidden="true"></i>
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    const emptyState = document.getElementById('emptyState');
    const noItems = items.length === 0;
    document.querySelector('#emptyState h3').textContent = noItems ? 'No items yet' : 'No matching items';
    document.querySelector('#emptyState p').textContent = noItems
      ? 'Add an item to start building your catalogue.'
      : 'Try another search or choose a different category.';
    setHidden(emptyState, visibleItems.length !== 0);
    document.getElementById('itemsSummary').textContent =
      `Showing ${visibleItems.length} of ${items.length} ${items.length === 1 ? 'item' : 'items'}`;
    renderCategories();
  }

  async function importStockFile(file, mode = 'stock') {
    try {
      const importData = await StockImport.read(file, window.ExcelJS);
      if (mode === 'departments') {
        const { items: updatedItems, updatedCount } = StockImport.applyCategoriesToItems(items, importData);
        if (!window.confirm(`Update departments for ${updatedCount} items from "${file.name}"?\n\nStock quantities will not change.`)) return;
        if (!persistItems(updatedItems)) return;
        renderItems();
        showMessage(`Departments updated for ${updatedCount} items. Stock quantities were not changed.`, false);
        return;
      }
      const { items: updatedItems, updatedCount, createdCount } = StockImport.applyToItems(items, importData);
      const { quantities } = importData;
      const totalQuantity = [...quantities.values()].reduce((total, quantity) => total + quantity, 0);
      const summary = `${quantities.size} items, ${totalQuantity} units; ${createdCount} new, ${updatedCount} existing`;
      if (!window.confirm(`Import stock from "${file.name}"?\n\n${summary}\n\nNew codes will create Item Master entries; existing stock will be increased.`)) return;
      if (!persistItems(updatedItems)) return;
      assignDefaultWarehouseForCodes([...importData.quantities.keys()]);
      renderItems();
      showMessage(`Stock import complete: ${summary}. Default warehouse assigned: Umbrella Facility Management Services Pvt Ltd.`, false);
    } catch (error) {
      console.error('Could not import warehouse stock from the selected spreadsheet.', error);
      showMessage(`Stock import failed: ${error.message}`, true);
    } finally {
      stockImportFile.value = '';
    }
  }

  function setActiveTab(panelId) {
    document.querySelectorAll('.form-tab').forEach((tab) => {
      const selected = tab.dataset.tab === panelId;
      tab.classList.toggle('active', selected);
      tab.setAttribute('aria-selected', String(selected));
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      setHidden(panel, panel.id !== panelId);
    });
  }

  function updateGstPreview() {
    const price = Number(priceInput.value) || 0;
    const rate = (Number(gstSelect.value) || 0) * 2;
    document.getElementById('gstAmount').textContent =
      `₹${(price * rate / 100).toFixed(2)}`;
  }

  function openForm(item) {
    form.reset();
    itemBrandHint.hidden = true;
    editingId = item ? Number(item.id) : null;
    document.getElementById('formTitle').textContent = item ? 'Edit item' : 'Add item';
    document.getElementById('formBreadcrumb').textContent = item ? 'Edit item' : 'New item';
    document.querySelector('#itemForm button[type="submit"]').innerHTML =
      `<i class="fa-solid fa-check" aria-hidden="true"></i> ${item ? 'Save changes' : 'Save item'}`;

    if (item) {
      document.getElementById('itemName').value = item.name || '';
      document.getElementById('itemCode').value = item.code || '';
      document.getElementById('itemType').value = item.type || 'Finished goods';
      document.getElementById('itemCategory').value = item.category || '';
      document.getElementById('itemBrand').value = item.brand || '';
      document.getElementById('itemUnit').value = item.unit || 'Nos';
      document.getElementById('itemStock').value = item.stock ?? 0;
      document.getElementById('itemPrice').value = item.price ?? 0;
      document.getElementById('itemDescription').value = item.description || '';
      document.getElementById('itemGst').value = String(IMS.itemGstComponentRate(item));
      itemBrandHint.hidden = Boolean(item.brand);
    }

    setActiveTab('generalPanel');
    setHidden(itemsView, true);
    setHidden(formPanel, false);
    showMessage('', false);
    updateGstPreview();
    document.getElementById('itemName').focus();
  }

  function closeForm() {
    setHidden(formPanel, true);
    setHidden(itemsView, false);
    editingId = null;
    showMessage('', false);
  }

  function renderAccounts() {
    const query = accountSearch.value.trim().toLowerCase();
    const visibleAccounts = accounts.filter((account) =>
      [account.name, account.code, account.type, account.gstin, account.contact, account.phone]
        .some((value) => String(value || '').toLowerCase().includes(query))
    );
    accountTableBody.innerHTML = visibleAccounts.map((account) => `
      <tr>
        <td class="master-id">${escapeHtml(account.code)}</td>
        <td class="item-name-cell">${escapeHtml(account.name)}</td>
        <td>${escapeHtml(account.type || 'Vendor')}</td>
        <td>${escapeHtml(account.gstin || '—')}</td>
        <td>${escapeHtml(account.contact || '—')}</td>
        <td>${escapeHtml(account.phone || '—')}</td>
        <td>${escapeHtml(account.paymentTerms || '—')}</td>
        <td><button class="row-action" type="button" data-edit-account-id="${escapeHtml(account.id)}" aria-label="Edit ${escapeHtml(account.name)}">
          <i class="fa-solid fa-pen" aria-hidden="true"></i>
        </button></td>
      </tr>
    `).join('');

    const emptyState = document.getElementById('accountEmptyState');
    const noAccounts = accounts.length === 0;
    emptyState.querySelector('h3').textContent = noAccounts ? 'No accounts yet' : 'No matching accounts';
    emptyState.querySelector('p').textContent = noAccounts
      ? 'Add a vendor account to use its details when creating purchase orders.'
      : 'Try another search.';
    setHidden(emptyState, visibleAccounts.length !== 0);
    document.getElementById('accountsSummary').textContent =
      `Showing ${visibleAccounts.length} of ${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'}`;
  }

  function renderDepartments() {
    departmentTableBody.innerHTML = departments.map((department) =>
      `<tr><td>${escapeHtml(department)}</td></tr>`
    ).join('');
    document.getElementById('departmentsSummary').textContent =
      `${departments.length} ${departments.length === 1 ? 'department' : 'departments'} available in Material Issue`;
  }

  function renderWarehouses() {
    warehouseTableBody.innerHTML = warehouses.map((warehouse) =>
      `<tr>
        <td class="item-name-cell">${escapeHtml(warehouse.name)}</td>
        <td>${escapeHtml([warehouse.address, warehouse.city, warehouse.state, warehouse.pincode].filter(Boolean).join(', ') || '—')}</td>
        <td>${escapeHtml(warehouse.shippingAddress || '—')}</td>
        <td>${escapeHtml(warehouse.gstin || '—')}</td>
        <td>${escapeHtml(warehouse.pan || '—')}</td>
        <td>${escapeHtml(warehouse.contact || '—')}</td>
        <td>${escapeHtml(warehouse.phone || '—')}</td>
        <td>${escapeHtml(warehouse.email || '—')}</td>
        <td><button class="row-action" type="button" data-edit-warehouse="${escapeHtml(warehouse.name)}" aria-label="Edit ${escapeHtml(warehouse.name)}">
          <i class="fa-solid fa-pen" aria-hidden="true"></i>
        </button></td>
      </tr>`
    ).join('');
    document.getElementById('warehousesSummary').textContent =
      `${warehouses.length} ${warehouses.length === 1 ? 'warehouse' : 'warehouses'} available in Material Issue and Purchase Order`;
  }

  function renderEmployees() {
    employeeTableBody.innerHTML = employees.map((name) => `
      <tr>
        <td class="item-name-cell">${escapeHtml(name)}</td>
        <td><button class="row-action" type="button" data-edit-employee="${escapeHtml(name)}" aria-label="Edit ${escapeHtml(name)}">
          <i class="fa-solid fa-pen" aria-hidden="true"></i>
        </button></td>
      </tr>
    `).join('');
    document.getElementById('employeesSummary').textContent =
      `${employees.length} ${employees.length === 1 ? 'employee' : 'employees'} available for Employee and Requested By fields`;
  }

  function closeEmployeeForm() {
    employeeForm.reset();
    setHidden(employeeForm, true);
    editingEmployeeName = null;
  }

  function closeExcelForm() {
    excelForm.reset();
    setHidden(excelForm, true);
    editingExcelFile = null;
  }

  function openExcelForm() {
    excelForm.reset();
    editingExcelFile = null;
    document.getElementById('excelFile').value = '';
    setHidden(excelForm, false);
    document.getElementById('excelFile').focus();
  }

  function openWarehouseForm(warehouse = null) {
    warehouseForm.reset();
    editingWarehouseName = warehouse?.name || null;
    document.getElementById('saveWarehouseBtn').innerHTML =
      `<i class="fa-solid fa-check" aria-hidden="true"></i> ${warehouse ? 'Save changes' : 'Save warehouse'}`;
    if (warehouse) {
      Object.entries({
        newWarehouse: 'name',
        warehouseGstin: 'gstin',
        warehousePan: 'pan',
        warehouseContact: 'contact',
        warehousePhone: 'phone',
        warehouseEmail: 'email',
        warehouseAddress: 'address',
        warehouseShippingAddress: 'shippingAddress',
        warehouseCity: 'city',
        warehouseState: 'state',
        warehousePincode: 'pincode'
      }).forEach(([id, key]) => {
        document.getElementById(id).value = warehouse[key] || '';
      });
    }
    setHidden(warehouseForm, false);
    newWarehouseInput.focus();
  }

  function closeWarehouseForm() {
    warehouseForm.reset();
    setHidden(warehouseForm, true);
    editingWarehouseName = null;
  }

  function openAccountForm(account) {
    accountForm.reset();
    editingAccountId = account ? Number(account.id) : null;
    document.getElementById('accountFormTitle').textContent = account ? 'Edit account' : 'Add account';
    document.getElementById('accountFormBreadcrumb').textContent = account ? 'Edit account' : 'New account';
    accountForm.querySelector('button[type="submit"]').innerHTML =
      `<i class="fa-solid fa-check" aria-hidden="true"></i> ${account ? 'Save changes' : 'Save account'}`;

    if (account) {
      document.getElementById('accountName').value = account.name || '';
      document.getElementById('accountCode').value = account.code || '';
      document.getElementById('accountType').value = account.type || 'Vendor';
      document.getElementById('accountContact').value = account.contact || '';
      document.getElementById('accountPhone').value = account.phone || '';
      document.getElementById('accountEmail').value = account.email || '';
      document.getElementById('accountGstin').value = account.gstin || '';
      document.getElementById('accountPan').value = account.pan || '';
      document.getElementById('accountAddress').value = account.address || '';
      document.getElementById('accountCity').value = account.city || '';
      document.getElementById('accountState').value = account.state || '';
      document.getElementById('accountPincode').value = account.pincode || '';
      document.getElementById('accountPaymentTerms').value = account.paymentTerms || 'Net 30';
    }

    setHidden(accountsView, true);
    setHidden(accountFormPanel, false);
    showMessage('', false);
    document.getElementById('accountName').focus();
  }

  function closeAccountForm() {
    if (!accountFormPanel) return;
    setHidden(accountFormPanel, true);
    setHidden(accountsView, false);
    editingAccountId = null;
  }

  document.querySelectorAll('.form-tab').forEach((tab) => {
    tab.addEventListener('click', () => setActiveTab(tab.dataset.tab));
  });

  document.querySelector('.category-panel').addEventListener('click', (event) => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    activeCategory = button.dataset.category;
    renderItems();
  });

  tableBody.addEventListener('click', (event) => {
    const editButton = event.target.closest('[data-edit-id]');
    if (editButton) {
      const item = items.find((entry) => Number(entry.id) === Number(editButton.dataset.editId));
      if (item) openForm(item);
      return;
    }

    const deleteButton = event.target.closest('[data-delete-id]');
    if (!deleteButton) return;
    const item = items.find((entry) => Number(entry.id) === Number(deleteButton.dataset.deleteId));
    if (!item) return;
    const confirmed = window.confirm(`Delete item "${item.name}" (${item.code}) from Item Master?\n\nThis removes it from the catalogue and clears any assigned warehouse tracking.`);
    if (!confirmed) return;
    const nextItems = items.filter((entry) => Number(entry.id) !== Number(item.id));
    if (!persistItems(nextItems)) return;
    clearWarehouseAssignmentsForCodes([item.code]);
    renderItems();
    showMessage(`Item "${item.name}" was deleted successfully.`, false);
  });

  importStockButton.addEventListener('click', () => {
    if (!itemsStorageReady) {
      showMessage('Stock import is unavailable because Item Master data could not be loaded.', true);
      return;
    }
    stockImportFile.click();
  });
  updateItemDepartmentsButton.addEventListener('click', () => {
    if (!itemsStorageReady) {
      showMessage('Department update is unavailable because Item Master data could not be loaded.', true);
      return;
    }
    stockImportMode = 'departments';
    stockImportFile.click();
  });
  stockImportFile.addEventListener('change', () => {
    const [file] = stockImportFile.files || [];
    if (file) {
      // Validate file type and size
      const validationResult = FileValidator.validate(file, 'excel');
      if (!validationResult.isValid) {
        window.alert(validationResult.errorMessage);
        stockImportFile.value = '';
        return;
      }
    }
    if (file) importStockFile(file, stockImportMode);
    stockImportMode = 'stock';
  });
  downloadStockTemplateButton.addEventListener('click', () => {
    const template = new Blob(['Item Name,Item Code,Department,Unit,Quantity\r\n'], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(template);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'warehouse-stock-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  });
  priceInput.addEventListener('input', updateGstPreview);
  gstSelect.addEventListener('input', updateGstPreview);
  itemNameInput.addEventListener('input', () => {
    itemBrandHint.hidden = !itemNameInput.value.trim() || Boolean(itemBrandInput.value.trim());
  });
  itemBrandInput.addEventListener('input', () => {
    itemBrandHint.hidden = !itemNameInput.value.trim() || Boolean(itemBrandInput.value.trim());
  });

  document.querySelectorAll('[data-master]').forEach((tab) => {
    tab.addEventListener('click', () => switchMaster(tab.dataset.master));
  });
  addMasterRecordButton.addEventListener('click', () => {
    if (activeMaster === 'item') openForm();
    else if (activeMaster === 'account') openAccountForm();
    else if (activeMaster === 'department') newDepartmentInput.focus();
    else if (activeMaster === 'warehouse') openWarehouseForm();
    else if (activeMaster === 'excel') openExcelForm();
    else openEmployeeForm();
  });
  document.querySelectorAll('[data-add-item]').forEach((button) => {
    button.addEventListener('click', () => openForm());
  });
  document.querySelectorAll('[data-add-account]').forEach((button) => {
    button.addEventListener('click', () => openAccountForm());
  });
  document.getElementById('closeFormBtn').addEventListener('click', closeForm);
  document.getElementById('cancelFormBtn').addEventListener('click', closeForm);
  document.getElementById('closeAccountFormBtn').addEventListener('click', closeAccountForm);
  document.getElementById('cancelAccountFormBtn').addEventListener('click', closeAccountForm);
  cancelWarehouseFormButton.addEventListener('click', closeWarehouseForm);
  document.getElementById('cancelEmployeeBtn').addEventListener('click', closeEmployeeForm);
  document.getElementById('cancelExcelBtn').addEventListener('click', () => closeExcelForm());
  employeeForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = employeeNameInput.value.trim();
    if (!name) {
      showMessage('Enter an employee name.', true);
      employeeNameInput.focus();
      return;
    }
    const isEditing = Boolean(editingEmployeeName);
    if (employees.some((entry) =>
      entry.toLocaleLowerCase() === name.toLocaleLowerCase()
      && entry.toLocaleLowerCase() !== String(editingEmployeeName || '').toLocaleLowerCase()
    )) {
      showMessage('This employee already exists.', true);
      employeeNameInput.focus();
      return;
    }
    try {
      employees = IMS.employeeSave(isEditing
        ? employees.map((entry) => entry === editingEmployeeName ? name : entry)
        : [...employees, name]);
      closeEmployeeForm();
      renderEmployees();
      showMessage(`Employee "${name}" ${isEditing ? 'updated' : 'added'} successfully.`, false);
    } catch (error) {
      showMessage(`Could not save employee: ${error.message}`, true);
    }
  });
  employeeTableBody.addEventListener('click', (event) => {
    const button = event.target.closest('[data-edit-employee]');
    if (button) openEmployeeForm(button.dataset.editEmployee);
  });
  accountSearch.addEventListener('input', renderAccounts);
  departmentForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = newDepartmentInput.value.trim();
    if (!name) {
      showMessage('Enter a department name.', true);
      newDepartmentInput.focus();
      return;
    }
    if (departments.some((department) => department.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      showMessage('This department already exists.', true);
      newDepartmentInput.focus();
      return;
    }
    try {
      departments = IMS.departmentSave([...departments, name]);
      newDepartmentInput.value = '';
      renderDepartments();
      showMessage(`Department "${name}" added successfully.`, false);
    } catch (error) {
      showMessage(`Could not save department: ${error.message}`, true);
    }
  });
  warehouseForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = newWarehouseInput.value.trim();
    if (!name) {
      showMessage('Enter a warehouse name.', true);
      newWarehouseInput.focus();
      return;
    }
    if (warehouses.some((warehouse) =>
      warehouse.name.toLocaleLowerCase() === name.toLocaleLowerCase()
      && warehouse.name.toLocaleLowerCase() !== String(editingWarehouseName || '').toLocaleLowerCase()
    )) {
      showMessage('This warehouse already exists.', true);
      newWarehouseInput.focus();
      return;
    }
    try {
      const isEditing = Boolean(editingWarehouseName);
      const warehouse = {
        name,
        gstin: document.getElementById('warehouseGstin').value.trim().toUpperCase(),
        pan: document.getElementById('warehousePan').value.trim().toUpperCase(),
        contact: document.getElementById('warehouseContact').value.trim(),
        phone: document.getElementById('warehousePhone').value.trim(),
        email: document.getElementById('warehouseEmail').value.trim(),
        address: document.getElementById('warehouseAddress').value.trim(),
        shippingAddress: document.getElementById('warehouseShippingAddress').value.trim(),
        city: document.getElementById('warehouseCity').value.trim(),
        state: document.getElementById('warehouseState').value.trim(),
        pincode: document.getElementById('warehousePincode').value.trim()
      };
      const nextWarehouses = editingWarehouseName
        ? warehouses.map((entry) => entry.name === editingWarehouseName ? warehouse : entry)
        : [...warehouses, warehouse];
      warehouses = IMS.warehouseSave(nextWarehouses);
      closeWarehouseForm();
      renderWarehouses();
      showMessage(`Warehouse "${name}" ${isEditing ? 'updated' : 'added'} successfully.`, false);
    } catch (error) {
      showMessage(`Could not save warehouse: ${error.message}`, true);
    }
  });
  warehouseTableBody.addEventListener('click', (event) => {
    const button = event.target.closest('[data-edit-warehouse]');
    if (!button) return;
    const warehouse = warehouses.find((entry) => entry.name === button.dataset.editWarehouse);
    if (warehouse) openWarehouseForm(warehouse);
  });

  accountTableBody.addEventListener('click', (event) => {
    const button = event.target.closest('[data-edit-account-id]');
    if (!button) return;
    const account = accounts.find((entry) => Number(entry.id) === Number(button.dataset.editAccountId));
    if (account) openAccountForm(account);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.checkValidity()) {
      setActiveTab('generalPanel');
      form.reportValidity();
      return;
    }

    const name = document.getElementById('itemName').value.trim();
    const code = document.getElementById('itemCode').value.trim();
    const brand = itemBrandInput.value.trim();
    if (!brand && editingId === null) {
      showMessage('Enter the item brand. It will be filled automatically in Purchase Indent.', true);
      setActiveTab('generalPanel');
      itemBrandInput.focus();
      return;
    }
    const duplicateCode = items.some((item) =>
      item.code.toLowerCase() === code.toLowerCase() && Number(item.id) !== editingId
    );
    if (duplicateCode) {
      showMessage('An item with this code already exists. Please use a unique code.', true);
      setActiveTab('generalPanel');
      document.getElementById('itemCode').focus();
      return;
    }

    const existingItem = items.find((item) => Number(item.id) === editingId);
    const gstComponentRate = Number(gstSelect.value);
    const item = {
      id: editingId ?? Math.max(0, ...items.map((entry) => Number(entry.id) || 0)) + 1,
      createdDate: existingItem?.createdDate || existingItem?.createdAt || new Date().toISOString().slice(0, 10),
      name,
      code,
      type: document.getElementById('itemType').value,
      category: document.getElementById('itemCategory').value.trim(),
      brand,
      unit: document.getElementById('itemUnit').value,
      stock: Number(document.getElementById('itemStock').value) || 0,
      price: Number(document.getElementById('itemPrice').value) || 0,
      gst: gstComponentRate * 2,
      gstComponentRate,
      description: document.getElementById('itemDescription').value.trim()
    };
    const nextItems = existingItem
      ? items.map((entry) => Number(entry.id) === editingId ? item : entry)
      : [...items, item];

    if (!persistItems(nextItems)) return;
    closeForm();
    renderItems();
    showMessage(`Item ${existingItem ? 'updated' : 'added'} successfully.`, false);
  });

  accountForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!accountForm.checkValidity()) {
      accountForm.reportValidity();
      return;
    }

    const name = document.getElementById('accountName').value.trim();
    const codeInput = document.getElementById('accountCode').value.trim();
    const existingAccount = accounts.find((account) => Number(account.id) === editingAccountId);
    let code = codeInput;
    if (!code) {
      let sequence = 1;
      do {
        code = `ACC-${String(sequence).padStart(4, '0')}`;
        sequence += 1;
      } while (accounts.some((account) => String(account.code || '').toLowerCase() === code.toLowerCase()));
    }

    const duplicateCode = accounts.some((account) =>
      String(account.code || '').toLowerCase() === code.toLowerCase()
      && Number(account.id) !== editingAccountId
    );
    if (duplicateCode) {
      showMessage('An account with this code already exists. Please use a unique code.', true);
      document.getElementById('accountCode').focus();
      return;
    }

    const account = {
      id: editingAccountId ?? Math.max(0, ...accounts.map((entry) => Number(entry.id) || 0)) + 1,
      name,
      code,
      type: document.getElementById('accountType').value,
      contact: document.getElementById('accountContact').value.trim(),
      phone: document.getElementById('accountPhone').value.trim(),
      email: document.getElementById('accountEmail').value.trim(),
      gstin: document.getElementById('accountGstin').value.trim().toUpperCase(),
      pan: document.getElementById('accountPan').value.trim().toUpperCase(),
      address: document.getElementById('accountAddress').value.trim(),
      city: document.getElementById('accountCity').value.trim(),
      state: document.getElementById('accountState').value.trim(),
      pincode: document.getElementById('accountPincode').value.trim(),
      paymentTerms: document.getElementById('accountPaymentTerms').value
    };
    const nextAccounts = existingAccount
      ? accounts.map((entry) => Number(entry.id) === editingAccountId ? account : entry)
      : [...accounts, account];

    if (!persistAccounts(nextAccounts)) return;
    closeAccountForm();
    renderAccounts();
    showMessage(`Account ${existingAccount ? 'updated' : 'added'} successfully.`, false);
  });

  try {
    items = loadItems();
  } catch (error) {
    itemsStorageReady = false;
    addMasterRecordButton.disabled = true;
    showMessage(`Could not load saved items: ${error.message}`, true);
  }

  if (!itemsStorageReady) {
    document.querySelectorAll('[data-add-item]').forEach((button) => {
      button.disabled = true;
    });
    importStockButton.disabled = true;
  }
  try {
    accounts = loadAccounts();
  } catch (error) {
    accountsStorageReady = false;
    showMessage(`Could not load saved accounts: ${error.message}`, true);
  }
  try {
    departments = IMS.departmentMaster();
  } catch (error) {
    departmentsStorageReady = false;
    showMessage(`Could not load saved departments: ${error.message}`, true);
  }
  try {
    warehouses = IMS.warehouseRecords();
  } catch (error) {
    warehousesStorageReady = false;
    showMessage(`Could not load saved warehouses: ${error.message}`, true);
  }
  try {
    employees = IMS.employeeMaster();
  } catch (error) {
    employeesStorageReady = false;
    showMessage(`Could not load saved employees: ${error.message}`, true);
  }
  if (!accountsStorageReady) {
    document.querySelectorAll('[data-add-account]').forEach((button) => {
      button.disabled = true;
    });
  }
  renderItems();
  renderAccounts();
  renderDepartments();
  renderWarehouses();
  renderEmployees();
  const requestedMaster = new URLSearchParams(window.location.search).get('master');
  switchMaster(['account', 'department', 'warehouse', 'employee'].includes(requestedMaster) ? requestedMaster : 'item');
  if (!itemsStorageReady) {
    showMessage('Could not load saved items. Check the browser storage data before adding items.', true);
  } else if (!accountsStorageReady) {
    showMessage('Could not load saved accounts. Check the browser storage data before adding accounts.', true);
  } else if (!departmentsStorageReady) {
    showMessage('Could not load saved departments. Check the browser storage data before adding departments.', true);
  } else if (!warehousesStorageReady) {
    showMessage('Could not load saved warehouses. Check the browser storage data before adding warehouses.', true);
  } else if (!employeesStorageReady) {
    showMessage('Could not load saved employees. Check the browser storage data before adding employees.', true);
  }
});
