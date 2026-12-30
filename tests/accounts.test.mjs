import assert from 'node:assert/strict';
import { db } from '../js/store.js';
import * as A from '../js/accounts.js';
import { receiptText } from '../js/receipt.js';
import * as S from '../js/service.js';
db.shop.name = 'Test Shop'; db.shop.upi = 'old@okicici';
// legacy shop.upi migrates into an account
assert.equal(A.accounts().length, 1); assert.equal(A.defaultAccount().vpa, 'old@okicici');
// validation
assert.match(A.validateAccount({ label: 'X', type: 'bank', holder: 'R', acc: '123', ifsc: 'SBIN0001234' }), /9 se 18/);
assert.match(A.validateAccount({ label: 'X', type: 'bank', holder: 'R', acc: '123456789012', ifsc: 'BAD' }), /IFSC/);
assert.match(A.validateAccount({ label: 'X', type: 'bank', holder: 'R', acc: '123456789012', acc2: '1', ifsc: 'SBIN0001234' }), /match/);
assert.match(A.validateAccount({ label: 'X', type: 'vpa', vpa: 'nope' }), /UPI ID/);
const b = A.saveAccount({ label: 'SBI', type: 'bank', holder: 'Sharma Store', acc: '1234 5678 9012', acc2: '123456789012', ifsc: 'sbin0001234', bank: 'SBI', showOnBill: true });
assert.equal(A.payAddress(b), '123456789012@SBIN0001234.ifsc.npci');
const link = A.qrLink(b, { amount: 50, note: 'Bill B-1', ref: 'R1' });
assert.ok(link.startsWith('upi://pay?pa=123456789012%40SBIN0001234.ifsc.npci') || link.includes('ifsc.npci'), link);
assert.ok(link.includes('am=50') && link.includes('Sharma'), link);
assert.equal(A.defaultAccount().vpa, 'old@okicici');          // first account stays default
A.setDefaultAccount(b.id); assert.equal(A.defaultAccount().id, b.id);
assert.equal(A.pickAccount('nonexistent').id, b.id);
assert.deepEqual(A.bankLines(b).slice(-2), ['A/c No: 123456789012', 'IFSC: SBIN0001234']);
// bill remembers the account chosen; receipt text shows its pay info
const it = db.items[0];
const bill = S.createBill({ lines: [{ itemId: it.id, name: it.name, qty: 1, unit: it.unit, rate: 100 }], payments: [], accountId: b.id });
assert.equal(bill.accountId, b.id);
assert.match(receiptText(bill), /A\/c No: 123456789012/);
A.removeAccount(b.id); assert.equal(A.defaultAccount().vpa, 'old@okicici');
console.log('ACCOUNTS PASSED');
