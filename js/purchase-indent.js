(() => {
    console.log('Purchase Indent: initializing form controls');
    const appStorageReady = window.APP_STORAGE_READY || Promise.resolve();
    let storageReady = !window.APP_STORAGE_READY;
    const requiredIds = ['piListView', 'piFormView', 'piNewBtn', 'piListBody', 'piCount', 'piVoucherNo', 'piDate', 'piLinesBody', 'piItemOptions', 'piSaveBtn', 'piCancelBtn', 'piMessage', 'piAddRowBtn'];
    const elements = {};
    requiredIds.forEach((id) => {
        elements[id] = document.getElementById(id);
        if (!elements[id]) console.warn(`Purchase Indent: missing #${id}`);
    });
    if (requiredIds.some((id) => !elements[id])) {
        console.error('Purchase Indent: Missing required elements, aborting');
        return;
    }

    console.log('Purchase Indent: All required elements found, setting up listeners');
    const esc = IMS.esc;
    const isDesignPreview = window.BUSINESSOS_PREVIEW_MODE === true;
    const baseRowCount = 3;
    let editingPiId = null;
    let formOpen = false;
    let itemCache = null;
    const requestedByField = document.getElementById('piRequestedBy');
    IMS.setEmployeeOptions(requestedByField);

    if (isDesignPreview) {
        elements.piSaveBtn.disabled = true;
        elements.piSaveBtn.textContent = 'Preview Only';
        elements.piSaveBtn.title = 'Voucher saving is disabled in design preview.';
    }

    function getItems() {
        if (!storageReady) return [];
        if (itemCache === null) itemCache = IMS.items();
        return itemCache;
    }

    function message(text, error) {
        elements.piMessage.textContent = text;
        elements.piMessage.style.color = error ? 'var(--status-red-text)' : 'var(--erp-text-muted)';
    }

    function renderList(filter = '') {
        let vouchers = [];
        try {
            vouchers = IMS.piAll().slice().reverse();
        } catch (error) {
            console.error('Purchase Indent: could not read saved indents.', error);
            message('Saved indent data is invalid. Restore or clear the damaged data before continuing.', true);
        }
        const filtered = vouchers.filter(pi =>
            String(pi?.no || '').toLowerCase().includes(filter.toLowerCase()) ||
            String(pi?.requestedBy || '').toLowerCase().includes(filter.toLowerCase())
        );

        elements.piListBody.innerHTML = filtered.length ? filtered.map((pi, index) => `
            <tr data-open-pi="${esc(pi.id)}" style="cursor:pointer">
                <td>${vouchers.length - index}</td>
                <td>${esc(IMS.fmtDate(pi.date))}</td>
                <td><strong>${esc(pi.no)}</strong></td>
                <td>${esc(pi.requestedBy || 'N/A')}</td>
                <td>${Number((pi.lines || []).length)}</td>
                <td>${esc(pi.linkStatus || IMS.piStatus(pi))}</td>
                <td style="text-align:center">
                    <button class="btn-secondary" style="padding: 4px 12px; font-size: 12px;" type="button" data-open-pi-button="${esc(pi.id)}">Open</button>
                </td>
            </tr>`).join('') : '<tr><td colspan="7" style="text-align:center; padding: 20px;">No purchase indent records found.</td></tr>';
        elements.piCount.textContent = String(filtered.length);
    }

    function renderEmptyRow(index) {
        return `<tr class="line-row">
            <td style="text-align:center">${index + 1}</td>
            <td>
                <input data-line-item type="text" list="piItemOptions" placeholder="Search Item..." autocomplete="off" style="width:100%; border:none; background:transparent; outline:none;">
            </td>
            <td data-line-unit style="text-align:center">—</td>
            <td><input data-line-qty type="number" min="0.01" step="any" placeholder="0.00" style="width:100%; border:none; background:transparent; outline:none; text-align:right;"></td>
            <td style="text-align:right"><output data-line-stock aria-label="Current stock" aria-readonly="true">0</output></td>
        </tr>`;
    }

    function renderRows(count = baseRowCount) {
        elements.piItemOptions.replaceChildren();
        elements.piLinesBody.innerHTML = Array.from({ length: count }, (_, index) => renderEmptyRow(index)).join('');
        updateRowNumbers();
    }

    function updateRowNumbers() {
        [...elements.piLinesBody.querySelectorAll('tr')].forEach((row, i) => {
            row.cells[0].textContent = i + 1;
        });
    }

    function fillItemDetails(row) {
        const input = row.querySelector('[data-line-item]');
        const val = input.value.trim().toLowerCase();
        if (!val) {
            row.dataset.itemCode = '';
            row.querySelector('[data-line-unit]').textContent = '—';
            row.querySelector('[data-line-stock]').textContent = '0';
            return;
        }
        const item = getItems().find(i => i.name.toLowerCase() === val || i.code.toLowerCase() === val);
        
        if (item) {
            input.value = item.name;
            row.dataset.itemCode = item.code;
            row.querySelector('[data-line-unit]').textContent = item.unit;
            row.querySelector('[data-line-stock]').textContent = String(item.stock);
            message('', false);
        } else {
            row.dataset.itemCode = '';
            row.querySelector('[data-line-unit]').textContent = '—';
            row.querySelector('[data-line-stock]').textContent = '0';
        }
    }

    function openForm(piId = null) {
        console.log('Purchase Indent: openForm called with piId:', piId);
        formOpen = true;
        elements.piListView.hidden = true;
        elements.piFormView.hidden = false;
        try {
            editingPiId = piId;
            itemCache = null;
            message('', false);
            document.getElementById('piFormTitle').textContent = piId ? 'Edit Purchase Indent' : 'Create Purchase Indent';
            elements.piDate.value = IMS.todayISO();
            try {
                elements.piVoucherNo.value = piId
                    ? ''
                    : IMS.peekNo('PIU', elements.piDate.value);
            } catch (error) {
                console.error('Purchase Indent: could not calculate document number.', error);
                const stamp = Date.now().toString().slice(-5);
                elements.piVoucherNo.value = `PIU/NEW/${stamp}`;
                message('Document counter could not be read. The document number will be regenerated on save.', true);
            }
            document.getElementById('piLocation').value = 'Office';
            document.getElementById('piNarration').value = '';

            if (piId) {
                const pi = IMS.piAll().find(p => String(p.id) === String(piId));
                if (pi) {
                    elements.piDate.value = pi.date;
                    elements.piVoucherNo.value = pi.no;
                    document.getElementById('piLocation').value = pi.location || 'Office';
                    document.getElementById('piNarration').value = pi.narration || '';
                    IMS.setEmployeeOptions(requestedByField, pi.requestedBy);

                    renderRows(Math.max(baseRowCount, (pi.lines || []).length));
                    (pi.lines || []).forEach((line, i) => {
                        const row = elements.piLinesBody.rows[i];
                        const input = row.querySelector('[data-line-item]');
                        input.value = line.name;
                        row.dataset.itemCode = line.code;
                        row.querySelector('[data-line-unit]').textContent = line.unit;
                        const master = getItems().find(item => item.code === line.code);
                        row.querySelector('[data-line-stock]').textContent = String(master?.stock ?? line.stock);
                        row.querySelector('[data-line-qty]').value = line.qty;
                    });
                } else {
                    throw new Error('The selected indent could not be found.');
                }
            } else {
                IMS.setEmployeeOptions(requestedByField, '');
                renderRows();
            }
        } catch (error) {
            console.error('Purchase Indent: could not open the form.', error);
            message(`Could not open the indent: ${error?.message || 'Unknown error'}`, true);
            IMS.setEmployeeOptions(requestedByField, '');
            renderRows();
        }

        window.requestAnimationFrame(() => {
            elements.piFormView.scrollIntoView({ behavior: 'auto', block: 'start' });
        });
    }

    function updateItemOptions(query) {
        if (!storageReady) {
            elements.piItemOptions.replaceChildren();
            return;
        }
        const normalizedQuery = query.trim().toLowerCase();
        if (!normalizedQuery) {
            elements.piItemOptions.replaceChildren();
            return;
        }
        const matchingItems = getItems()
            .filter((item) => item.name.toLowerCase().includes(normalizedQuery) ||
                item.code.toLowerCase().includes(normalizedQuery))
            .slice(0, 50);
        elements.piItemOptions.innerHTML = matchingItems
            .map((item) => `<option value="${esc(item.name)}">`)
            .join('');
    }

    async function saveIndent() {
        if (isDesignPreview) return message('Voucher saving is disabled in design preview.', true);
        if (!storageReady) return message('Database is still connecting. Please wait a moment and try again.', true);

        const lines = [];
        const rows = [...elements.piLinesBody.querySelectorAll('tr')];
        
        for (const row of rows) {
            const itemCode = row.dataset.itemCode;
            const qty = parseFloat(row.querySelector('[data-line-qty]').value);
            if (!itemCode || isNaN(qty) || qty <= 0) continue;
            
            const item = getItems().find(i => i.code === itemCode);
            if (!item) continue;
            lines.push({
                code: itemCode,
                name: item.name,
                unit: item.unit,
                qty: qty,
                stock: item.stock
            });
        }

        if (lines.length === 0) return message('Please add at least one valid item with quantity.', true);

        const saveButton = elements.piSaveBtn;
        const originalLabel = saveButton.textContent;
        saveButton.disabled = true;
        saveButton.textContent = 'Creating...';

        try {
            const isNew = !editingPiId;
            const data = {
                id: editingPiId || Date.now(),
                no: isNew ? IMS.nextNo('PIU', elements.piDate.value) : elements.piVoucherNo.value,
                date: elements.piDate.value,
                location: document.getElementById('piLocation').value,
                requestedBy: requestedByField.value,
                narration: document.getElementById('piNarration').value,
                lines,
                status: 'Pending'
            };
            editingPiId = data.id;
            elements.piVoucherNo.value = data.no;

            const allIndents = IMS.piAll();
            const existingIndex = allIndents.findIndex(p => String(p.id) === String(data.id));
            if (existingIndex >= 0) allIndents[existingIndex] = { ...allIndents[existingIndex], ...data };
            else allIndents.push(data);
            IMS.piSave(allIndents);
            await window.APP_STORAGE.flush();

            message(`Indent voucher ${data.no} created successfully.`, false);
            setTimeout(closeForm, 1000);
        } catch (error) {
            console.error('Could not create purchase indent voucher.', error);
            message(`Could not create voucher: ${error?.message || 'Unknown database error'}. Check the connection and retry.`, true);
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = originalLabel;
        }
    }

    function closeForm() {
        formOpen = false;
        elements.piFormView.hidden = true;
        elements.piListView.hidden = false;
        renderList();
    }

    // Listeners
    console.log('Purchase Indent: Adding click listener to piNewBtn');
    if (elements.piNewBtn) {
        elements.piNewBtn.addEventListener('click', (e) => {
            console.log('Purchase Indent: piNewBtn clicked');
            e.preventDefault();
            e.stopPropagation();
            openForm();
        });
    }
    elements.piCancelBtn.addEventListener('click', closeForm);
    elements.piSaveBtn.addEventListener('click', saveIndent);
    elements.piAddRowBtn.addEventListener('click', () => {
        elements.piLinesBody.insertAdjacentHTML('beforeend', renderEmptyRow(elements.piLinesBody.rows.length));
    });

    elements.piListBody.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-open-pi-button]');
        if (btn) openForm(btn.dataset.openPiButton);
    });

    elements.piListBody.addEventListener('dblclick', (e) => {
        const row = e.target.closest('[data-open-pi]');
        if (row) openForm(row.dataset.openPi);
    });

    // Search field removed - no longer needed

    elements.piLinesBody.addEventListener('input', (e) => {
        if (e.target.matches('[data-line-item]')) {
            updateItemOptions(e.target.value);
            fillItemDetails(e.target.closest('tr'));
        }
    });

    renderList();
    console.log('Purchase Indent: Initial render complete, checking URL params');
    if (new URLSearchParams(window.location.search).get('view') === 'new') {
        console.log('Purchase Indent: view=new param found, calling openForm');
        sessionStorage.removeItem('softManagerPendingNavigation');
        openForm();
    }

    appStorageReady.then(() => {
        storageReady = true;
        itemCache = null;
        renderList();
        if (!formOpen) return;
        IMS.setEmployeeOptions(requestedByField, requestedByField.value);
        if (!editingPiId) {
            elements.piVoucherNo.value = IMS.peekNo('PIU', elements.piDate.value);
        }
        elements.piLinesBody.querySelectorAll('[data-line-item]').forEach((input) => {
            updateItemOptions(input.value);
            fillItemDetails(input.closest('tr'));
        });
    }, (error) => {
        console.error('Purchase Indent: database storage did not become ready.', error);
        message('Database connection is not ready. Please sign in again or retry once connected.', true);
    });
})();
