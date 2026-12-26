const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const window = {};
const storeSource = fs.readFileSync(path.join(__dirname, '../js/bos-store.js'), 'utf8');
vm.runInNewContext(storeSource, { window });

test('9% component rate produces 18% total GST and 9% CGST/SGST', () => {
  const item = { gst: 18, gstComponentRate: 9 };
  const totalRate = window.BOS.itemGstTotalRate(item);
  const componentRate = window.BOS.itemGstComponentRate(item);
  const taxPerComponent = 150 * componentRate / 100;

  assert.equal(totalRate, 18);
  assert.equal(componentRate, 9);
  assert.equal(taxPerComponent, 13.5);
});

test('existing Item Master rates keep their total-rate meaning except 9%', () => {
  assert.equal(window.BOS.itemGstTotalRate({ gst: 9 }), 18);
  assert.equal(window.BOS.itemGstTotalRate({ gst: 18 }), 18);
  assert.equal(window.BOS.itemGstComponentRate({ gst: 18 }), 9);
  assert.equal(window.BOS.itemGstTotalRate({ gst: 5 }), 5);
});
