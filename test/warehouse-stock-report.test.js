const assert = require('node:assert/strict');
const { test } = require('node:test');
const { availableStockByCode } = require('../js/warehouse-stock-report');

test('available stock includes posted receipts and opening stock without double counting', () => {
  const stock = availableStockByCode(
    [{ code: 'MAT-1', name: 'Copper Pipe', stock: 8 }],
    [{ warehouse: 'Main Store', lines: [{ code: 'MAT-1', receivedQty: 5 }] }],
    []
  );

  assert.equal(stock.get('mat-1'), 8);
});

test('available stock subtracts approved issues but not pending vouchers', () => {
  const stock = availableStockByCode(
    [{ code: 'MAT-1', name: 'Copper Pipe', stock: 10 }],
    [],
    [
      { status: 'Pending', items: [{ code: 'MAT-1', quantity: 3 }] },
      { authorizationStatus: 'Approved', items: [{ code: 'mat-1', quantity: 4 }] }
    ]
  );

  assert.equal(stock.get('mat-1'), 6);
});

test('available stock is zero for unreceived items and never negative', () => {
  const stock = availableStockByCode(
    [
      { code: 'MAT-1', name: 'Copper Pipe', stock: 0 },
      { code: 'MAT-2', name: 'Steel Bolt', stock: 2 }
    ],
    [],
    [{ status: 'Completed', items: [{ code: 'MAT-2', quantity: 5 }] }]
  );

  assert.equal(stock.get('mat-1'), 0);
  assert.equal(stock.get('mat-2'), 0);
});
