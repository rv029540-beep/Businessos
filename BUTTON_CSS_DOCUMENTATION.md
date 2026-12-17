# Business OS - Button CSS Documentation

## Overview

Sabhi ERP pages par buttons ka size, shape, aur style consistent hai. Light gray aur dark gray color palette use ki gayi hai.

## File Locations

| File | Path |
|------|------|
| Main CSS | `css/common-erp.css` |
| Dashboard CSS | `css/dashboard.css` |
| Components CSS | `css/components.css` |
| Skeuomorphic CSS | `css/skeuomorphic.css` |

## Button Classes

### Base Button

| Class | Description |
|-------|-------------|
| `.btn` | Base button class |
| `.erp-btn` | ERP button class (alias for `.btn`) |

**Properties:**
- Padding: `8px 14px`
- Border radius: `12px`
- Font size: `0.9rem`
- Font weight: `600`
- Gap (icon + text): `8px`
- Display: `inline-flex`
- Border: `1px solid transparent`

### Button Variants

| Class | Background | Text Color | Border | Use Case |
|-------|-----------|------------|--------|----------|
| `.btn-primary` / `.erp-btn-primary` | Dark gray (`var(--text)`) | White (`var(--card)`) | None | Primary actions (Save, New, Create) |
| `.btn-secondary` / `.erp-btn-secondary` | Light gray (`var(--bg-dark)`) | Dark gray (`var(--text)`) | None | Secondary actions (Cancel, Refresh, Filter) |
| `.btn-danger` / `.erp-btn-danger` | Dark gray (`var(--text)`) | White (`var(--card)`) | None | Delete actions |
| `.btn-outline` / `.erp-btn-outline` | Transparent | Dark gray (`var(--text)`) | `1px solid var(--text)` | Outline buttons |

### Button Sizes

| Class | Padding | Font Size | Border Radius |
|-------|---------|-----------|---------------|
| `.btn-sm` / `.erp-btn-sm` | `8px 14px` | `0.9rem` | `12px` |
| `.btn-lg` / `.erp-btn-lg` | `8px 14px` | `1rem` | `12px` |

**Note:** Sabhi buttons ki height same hai (`8px 14px` padding). Size variant sirf font size badalta hai.

### Button Spacing

All button variants include `margin-right: 8px` for consistent spacing between buttons.

### Tab Buttons

| Class | Padding | Font Size | Border Radius | Margin Right |
|-------|---------|-----------|---------------|--------------|
| `.erp-tab-btn` / `.tab-btn` | `10px 18px` | `0.9rem` | `12px` | `8px` |

### Action Buttons (Inventory Page)

| Class | Padding | Font Size | Border Radius | Margin Right |
|-------|---------|-----------|---------------|--------------|
| `.action-btn` | `8px 14px` | `0.9rem` | `12px` | `8px` |
| `.page-btn` | `8px 14px` | `0.9rem` | `12px` | `8px` |

### Toolbar Icons (Right Side)

| Class | Width | Height | Icon Size | Gap | Border Radius |
|-------|-------|--------|-----------|-----|---------------|
| `.shared-voucher-action` | `44px` | `44px` | `1.25rem` | `20px` | `10px` |

**Icons:** Filter, Delete, Refresh, Print, Export CSV

## Pages Using Common ERP CSS

1. `dashboard.html`
2. `dashboard-new.html`
3. `purchase-indent.html`
4. `stock-ledger.html`
5. `registers.html`
6. `quotation-receive.html`
7. `material-receipt-note.html`
8. `purchase-order-creation.html`
9. `request-for-quotation.html`
10. `material-issue-list.html`
11. `material-authorize.html`
12. `item-master.html`
13. `inventory.html`
14. `warehouse-stock.html`
15. `purchase-order-list.html`
16. `purchase-workflow.html`
17. `voucher-create.html`
18. `data-backup.html`
19. `index.html`

## Color Palette

| Variable | Value | Usage |
|----------|-------|-------|
| `--text` | `#1e293b` | Dark gray - primary text, button bg |
| `--card` | `#ffffff` | White - button text, card bg |
| `--bg-dark` | `#f1f5f9` | Light gray - secondary button bg |
| `--bg-light` | `#f8fafc` | Lighter gray - hover states |
| `--muted` | `#64748b` | Muted gray - hover bg, muted text |
| `--border` | `#e2e8f0` | Light border |

## Testing

All 19 pages verified loading with HTTP 200 status:
- Dashboard pages: `dashboard.html`, `dashboard-new.html`
- Purchase pages: `purchase-indent.html`, `purchase-order-creation.html`, `purchase-order-list.html`, `purchase-workflow.html`
- RFQ/Quotation: `request-for-quotation.html`, `quotation-receive.html`
- Material: `material-receipt-note.html`, `material-issue-list.html`, `material-authorize.html`
- Inventory: `stock-ledger.html`, `item-master.html`, `inventory.html`, `warehouse-stock.html`
- Reports: `registers.html`
- System: `voucher-create.html`, `data-backup.html`, `index.html`

## Debug Fixes Applied (2026-12-15)

1. **Tab buttons spacing** - Added `margin-right: 8px` to `.erp-tab-btn` for consistent gap
2. **RFQ page tabs** - Wrapped tabs in `.workflow-heading-actions` for proper spacing from subtitle
3. **Purchase Order page tabs** - Same fix applied
4. **Quotation Receive page tabs** - Same fix applied
5. **Voucher create buttons** - Removed inline `padding: 6px 12px` and `font-size: 12px` overrides
6. **Item master category button** - Removed inline padding/font-size/border-radius overrides
7. **Delete All Items button** - Changed from `.btn-secondary` with inline red styles to `.btn-danger`
8. **Inventory page buttons** - Added `.action-btn` and `.page-btn` CSS definitions
9. **Inline tab styles** - Removed redundant `display: flex; gap: 8px` from `.erp-tabs` inline styles (CSS already handles it)

## Debug Mode

VS Code Run and Debug configuration available at `.vscode/launch.json`:
- "Debug Webpack Dev Server" - launches Chrome at `http://localhost:8080/dashboard.html`
- Source maps enabled for JS/CSS debugging
- Dev server runs on port 8080 with hot reload

## Usage Example

```html
<!-- Primary button -->
<button class="btn-primary" type="button">Save Indent</button>

<!-- Secondary button -->
<button class="btn-secondary" type="button">Cancel</button>

<!-- Danger button -->
<button class="btn-danger" type="button">Delete</button>

<!-- With icon -->
<button class="btn-primary" type="button">
  <i class="fa-solid fa-plus"></i> New Indent
</button>

<!-- Small button -->
<button class="btn-secondary btn-sm" type="button">Filter</button>
```
