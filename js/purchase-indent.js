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
    let activePickerRow = null;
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
                <div class="pi-item-picker">
                    <input data-line-item type="text" role="combobox" aria-autocomplete="list"
                        aria-haspopup="listbox" aria-expanded="false" aria-controls="piItemOptions"
                        aria-label="Item" placeholder="Type to find a saved item" autocomplete="off">
                </div>
            </td>
            <td data-line-unit style="text-align:center">—</td>
            <td><input data-line-qty type="number" min="0.01" step="any" placeholder="0.00" style="width:100%; border:none; background:transparent; outline:none; text-align:right;"></td>
            <td style="text-align:right"><output data-line-stock aria-label="Current stock" aria-readonly="true">0</output></td>
        </tr>`;
    }

    function renderRows(count = baseRowCount) {
        elements.piLinesBody.innerHTML = Array.from({ length: count }, (_, index) => renderEmptyRow(index)).join('');
        updateRowNumbers();
        hideItemOptions();
    }

    function updateRowNumbers() {
        [...elements.piLinesBody.querySelectorAll('tr')].forEach((row, i) => {
            row.cells[0].textContent = i + 1;
        });
    }

    function fillItemDetails(row, preferredCode = '', clearInvalid = false) {
        if (!storageReady) return;
        const input = row.querySelector('[data-line-item]');
        const query = input.value.trim().toLocaleLowerCase();
        if (!query) {
            row.dataset.itemCode = '';
            row.querySelector('[data-line-unit]').textContent = '—';
            row.querySelector('[data-line-stock]').textContent = '0';
            return;
        }
        const items = getItems();
        const preferredItem = preferredCode
            ? items.find((item) => item.code.toLocaleLowerCase() === String(preferredCode).trim().toLocaleLowerCase())
            : null;
        const matches = items.filter((item) =>
            [item.name, item.code, `${item.name} (${item.code})`]
                .some((candidate) => candidate.trim().toLocaleLowerCase() === query)
        );
        const item = preferredItem || (matches.length === 1 ? matches[0] : null);
        if (item) {
            input.value = item.name;
            row.dataset.itemCode = item.code;
            row.querySelector('[data-line-unit]').textContent = item.unit;
            row.querySelector('[data-line-stock]').textContent = String(item.stock);
            if (clearInvalid) hideItemOptions(row);
            message('', false);
        } else {
            row.dataset.itemCode = '';
            row.querySelector('[data-line-unit]').textContent = '—';
            row.querySelector('[data-line-stock]').textContent = '0';
            if (clearInvalid) {
                input.value = '';
                hideItemOptions(row);
                if (query) message('Choose an item saved in Item Master.', true);
            }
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
                        row.dataset.itemCode = line.code;
                        row.querySelector('[data-line-item]').value = line.name;
                        fillItemDetails(row, line.code);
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

    function hideItemOptions(row) {
        if (row && activePickerRow && row !== activePickerRow) return;
        if (activePickerRow) {
            const input = activePickerRow.querySelector('[data-line-item]');
            input.setAttribute('aria-expanded', 'false');
            input.removeAttribute('aria-activedescendant');
        }
        elements.piItemOptions.hidden = true;
        elements.piItemOptions.dataset.activeIndex = '-1';
        activePickerRow = null;
    }

    function updateItemOptions(row, query = row.querySelector('[data-line-item]').value) {
        const input = row.querySelector('[data-line-item]');
        const suggestions = elements.piItemOptions;
        if (document.activeElement !== input) return;
        if (!storageReady) {
            suggestions.replaceChildren();
            hideItemOptions();
            return;
        }
        activePickerRow = row;
        const normalizedQuery = String(query || '').trim().toLocaleLowerCase();
        const items = getItems();
        if (!items.length) {
            suggestions.replaceChildren();
            hideItemOptions();
            if (document.activeElement === input) {
                message('No Item Master items are available here. Check that the items are saved in the active organization.', true);
            }
            return;
        }
        const matches = items.filter((item) =>
            !normalizedQuery || item.name.toLocaleLowerCase().includes(normalizedQuery)
            || item.code.toLocaleLowerCase().includes(normalizedQuery)
        );
        if (normalizedQuery && matches.length === 0) {
            message(`No saved item matches "${String(query).trim()}". Check the active organization in Item Master.`, true);
        } else if (matches.length) {
            message('', false);
        }
        suggestions.innerHTML = matches
            .map((item, index) => `<button id="${suggestions.id}-option-${index}" class="pi-item-option"
                type="button" role="option" tabindex="-1" aria-selected="false" data-select-item-code="${esc(item.code)}">
                <span>${esc(item.name)}</span><span class="pi-item-option-code">${esc(item.code)}</span>
            </button>`)
            .join('');
        suggestions.dataset.activeIndex = '-1';
        suggestions.hidden = matches.length === 0;
        input.setAttribute('aria-expanded', String(!suggestions.hidden));
        input.removeAttribute('aria-activedescendant');
        positionItemOptions(row);
    }

    function setActiveItemOption(row, index) {
        const input = row.querySelector('[data-line-item]');
        const suggestions = elements.piItemOptions;
        const options = [...suggestions.querySelectorAll('[data-select-item-code]')];
        if (!options.length) return;
        const activeIndex = Math.max(0, Math.min(options.length - 1, index));
        suggestions.dataset.activeIndex = String(activeIndex);
        options.forEach((option, optionIndex) => {
            const isActive = optionIndex === activeIndex;
            option.setAttribute('aria-selected', String(isActive));
            if (isActive) input.setAttribute('aria-activedescendant', option.id);
        });
        options[activeIndex].scrollIntoView({ block: 'nearest' });
    }

    function positionItemOptions(row) {
        if (!row || elements.piItemOptions.hidden) return;
        const input = row.querySelector('[data-line-item]');
        const bounds = input.getBoundingClientRect();
        const belowSpace = window.innerHeight - bounds.bottom;
        const placeAbove = belowSpace < 160 && bounds.top > belowSpace;
        elements.piItemOptions.style.left = `${Math.round(bounds.left)}px`;
        elements.piItemOptions.style.width = `${Math.round(bounds.width)}px`;
        elements.piItemOptions.style.top = placeAbove ? 'auto' : `${Math.round(bounds.bottom + 4)}px`;
        elements.piItemOptions.style.bottom = placeAbove ? `${Math.round(window.innerHeight - bounds.top + 4)}px` : 'auto';
    }

    function selectItem(row, code) {
        const item = getItems().find((entry) =>
            entry.code.toLocaleLowerCase() === String(code).trim().toLocaleLowerCase()
        );
        if (!item) return;
        const input = row.querySelector('[data-line-item]');
        input.value = item.name;
        fillItemDetails(row, item.code, true);
    }

    function refreshItemCatalog() {
        itemCache = null;
        if (!formOpen || !storageReady) return;
        elements.piLinesBody.querySelectorAll('[data-line-item]').forEach((input) => {
            const row = input.closest('tr');
            if (row.dataset.itemCode) fillItemDetails(row, row.dataset.itemCode, true);
            if (row === activePickerRow && document.activeElement === input) {
                updateItemOptions(row, input.value);
            }
        });
    }

    async function saveIndent() {
        if (isDesignPreview) return message('Voucher saving is disabled in design preview.', true);
        if (!storageReady) return message('Database is still connecting. Please wait a moment and try again.', true);

        const lines = [];
        const rows = [...elements.piLinesBody.querySelectorAll('tr')];
        
        for (const row of rows) {
            const itemCode = row.dataset.itemCode;
            const quantity = row.querySelector('[data-line-qty]').value.trim();
            if (!itemCode) {
                if (row.querySelector('[data-line-item]').value.trim() || quantity) {
                    return message('Choose an item saved in Item Master for each requested quantity.', true);
                }
                continue;
            }
            const qty = Number(quantity);
            if (!Number.isFinite(qty) || qty <= 0) {
                return message('Enter a quantity greater than zero for each selected item.', true);
            }
            
            const item = getItems().find(i => i.code === itemCode);
            if (!item) return message('The selected item is no longer in Item Master. Choose a saved item before saving.', true);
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
        const params = new URLSearchParams(window.location.search);
        if (params.get('returnTo') === 'rfq') {
            const tab = params.get('returnTab') === 'pending' ? 'pending' : 'all';
            window.location.replace(`request-for-quotation.html?tab=${tab}`);
            return;
        }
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

    elements.piLinesBody.addEventListener('input', (event) => {
        if (!event.target.matches('[data-line-item]')) return;
        updateItemOptions(event.target.closest('tr'), event.target.value);
        fillItemDetails(event.target.closest('tr'));
    });
    elements.piLinesBody.addEventListener('change', (e) => {
        if (e.target.matches('[data-line-item]')) {
            const row = e.target.closest('tr');
            fillItemDetails(row, row.dataset.itemCode, true);
        }
    });
    elements.piItemOptions.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        const option = event.target.closest('[data-select-item-code]');
        if (!option || !activePickerRow) return;
        event.preventDefault();
        selectItem(activePickerRow, option.dataset.selectItemCode);
    });
    elements.piItemOptions.addEventListener('click', (event) => {
        if (event.detail !== 0) return;
        const option = event.target.closest('[data-select-item-code]');
        if (!option || !activePickerRow) return;
        selectItem(activePickerRow, option.dataset.selectItemCode);
    });
    elements.piLinesBody.addEventListener('keydown', (event) => {
        if (!event.target.matches('[data-line-item]')) return;
        const row = event.target.closest('tr');
        const suggestions = elements.piItemOptions;
        const options = [...suggestions.querySelectorAll('[data-select-item-code]')];
        const activeIndex = Number(suggestions.dataset.activeIndex || -1);
        if (event.key === 'ArrowDown' && options.length) {
            event.preventDefault();
            setActiveItemOption(row, activeIndex < 0 ? 0 : activeIndex + 1);
        } else if (event.key === 'ArrowUp' && options.length) {
            event.preventDefault();
            setActiveItemOption(row, activeIndex < 0 ? options.length - 1 : activeIndex - 1);
        } else if (event.key === 'Enter' && !suggestions.hidden && activeIndex >= 0) {
            event.preventDefault();
            selectItem(row, options[activeIndex].dataset.selectItemCode);
        } else if (event.key === 'Escape') {
            hideItemOptions(row);
        }
    });
    elements.piLinesBody.addEventListener('focusin', (event) => {
        if (!event.target.matches('[data-line-item]')) return;
        itemCache = null;
        updateItemOptions(event.target.closest('tr'), event.target.value);
    });
    elements.piLinesBody.addEventListener('focusout', (event) => {
        if (!event.target.matches('[data-line-item]')) return;
        const row = event.target.closest('tr');
        fillItemDetails(row, row.dataset.itemCode, true);
        hideItemOptions(row);
    });
    window.addEventListener('scroll', () => positionItemOptions(activePickerRow), true);
    window.addEventListener('resize', () => positionItemOptions(activePickerRow));
    window.addEventListener('focus', refreshItemCatalog);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') refreshItemCatalog();
    });

    renderList();
    console.log('Purchase Indent: Initial render complete, checking URL params');
    const pageParams = new URLSearchParams(window.location.search);
    const requestedPiId = pageParams.get('openPi');
    if (requestedPiId && pageParams.get('returnTo') === 'rfq') {
        const sourceTab = pageParams.get('returnTab') === 'pending' ? 'Pending Purchase Indents' : 'All Vouchers';
        document.getElementById('piPageTitle').textContent = 'Request For Quotation';
        document.getElementById('piPageDescription').textContent = sourceTab;
        document.title = `${sourceTab} | Request For Quotation | Business OS`;
    }
    if (pageParams.get('view') === 'new' && !requestedPiId) {
        console.log('Purchase Indent: view=new param found, calling openForm');
        sessionStorage.removeItem('softManagerPendingNavigation');
        openForm();
    }

    appStorageReady.then(() => {
        storageReady = true;
        itemCache = null;
        renderList();
        if (requestedPiId) {
            openForm(requestedPiId);
            return;
        }
        if (!formOpen) return;
        IMS.setEmployeeOptions(requestedByField, requestedByField.value);
        if (!editingPiId) {
            elements.piVoucherNo.value = IMS.peekNo('PIU', elements.piDate.value);
        }
        elements.piLinesBody.querySelectorAll('[data-line-item]').forEach((input) => {
            const row = input.closest('tr');
            updateItemOptions(row, input.value);
            fillItemDetails(row, row.dataset.itemCode, true);
        });
    }, (error) => {
        console.error('Purchase Indent: database storage did not become ready.', error);
        message('Database connection is not ready. Please sign in again or retry once connected.', true);
    });

    window.addEventListener('storage', (event) => {
        const itemKeys = ['ims_items', 'softManagerItems'];
        if (event.key && !itemKeys.some((key) => event.key === key || event.key.endsWith(`:${key}`))) return;
        refreshItemCatalog();
    });
})();
