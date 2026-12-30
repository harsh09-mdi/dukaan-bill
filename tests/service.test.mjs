import { db, resetAll } from '../js/store.js';
import { calcBill, numberToWordsHinglish } from '../js/calc.js';
import * as S from '../js/service.js';
import { summary, range, gstInvoiceRows } from '../js/reports.js';
import { upiLink, qrSvg } from '../js/upi.js';

let fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) { fail++; console.log('FAIL', name, '\n  got ', JSON.stringify(got), '\n  want', JSON.stringify(want)); } else console.log('ok  ', name); };

// GST inclusive: 105 incl 5% => taxable 100, tax 5
let c = calcBill({ lines: [{ qty: 1, rate: 105, gst: 5 }], shop: { gstMode: 'regular', priceIncludesGst: true } });
eq('inclusive 5%', [c.taxable, c.tax, c.cgst, c.sgst, c.total], [100, 5, 2.5, 2.5, 105]);
// exclusive
c = calcBill({ lines: [{ qty: 2, rate: 100, gst: 18 }], shop: { gstMode: 'regular', priceIncludesGst: false } });
eq('exclusive 18%', [c.taxable, c.tax, c.total], [200, 36, 236]);
// interstate
c = calcBill({ lines: [{ qty: 1, rate: 118, gst: 18 }], shop: { gstMode: 'regular', priceIncludesGst: true }, interState: true });
eq('igst', [c.igst, c.cgst, c.sgst], [18, 0, 0]);
// discount pct spreads, composition = no tax
c = calcBill({ lines: [{ qty: 1, rate: 100, gst: 5 }, { qty: 1, rate: 100, gst: 0 }], discount: { type: 'pct', value: 10 }, shop: { gstMode: 'composition', priceIncludesGst: true } });
eq('composition', [c.subtotal, c.discount, c.tax, c.total], [200, 20, 0, 180]);
// rounding
c = calcBill({ lines: [{ qty: 2.5, rate: 45.5, gst: 0 }], shop: { gstMode: 'regular', priceIncludesGst: true } });
eq('roundoff', [c.total, c.roundOff], [114, 0.25]);
eq('words', numberToWordsHinglish(12345), 'Twelve Thousand Three Hundred and Forty Five');

resetAll();
db.shop.upi = 'shop@upi';
const daal = db.items.find(i => i.id === 'i_daal'), cheeni = db.items.find(i => i.id === 'i_cheeni');
const ram = S.addCustomer({ name: 'Ramesh', phone: '+91 98765 43210' });
eq('phone cleaned', ram.phone, '9876543210');
const b1 = S.createBill({ lines: [{ itemId: 'i_daal', name: 'Daal', qty: 2, rate: 120, unit: 'kg' }, { itemId: 'i_cheeni', name: 'Cheeni', qty: 1, rate: 45 }], customerId: ram.id, payments: [{ mode: 'cash', amount: 100 }] });
eq('bill total', b1.calc.total, 285);
eq('paid/due', [b1.paid, b1.due], [100, 185]);
eq('stock reduced', [daal.stock, cheeni.stock], [58, 79]);
eq('balance', S.customerBalance(ram.id), 185);
const b2 = S.createBill({ lines: [{ itemId: 'i_daal', name: 'Daal', qty: 1, rate: 120 }], customerId: ram.id, payments: [] });
eq('balance 2', S.customerBalance(ram.id), 305);
S.receivePayment({ customerId: ram.id, amount: 200, mode: 'upi' });
eq('FIFO payment', [db.bills.find(b => b.id === b1.id).due, db.bills.find(b => b.id === b2.id).due, S.customerBalance(ram.id)], [0, 105, 105]);
S.cancelBill(b2.id);
eq('cancel restores', [daal.stock, S.customerBalance(ram.id)], [58, 0]);
// walk-in pay later
const w = S.createBill({ lines: [{ itemId: 'i_maggi', name: 'Maggi', qty: 2, rate: 14 }], payments: [] });
eq('walk-in pending', [S.pendingWalkinBills().length, w.due], [1, 28]);
S.payBill(w.id, 'upi');
eq('walk-in paid', [S.pendingWalkinBills().length, db.bills.find(b => b.id === w.id).paid], [0, 28]);
// unknown item auto-created
const g = S.createBill({ lines: [{ itemId: null, name: 'Gobhi', qty: 2, rate: 30, unit: 'kg' }], payments: [{ mode: 'cash', amount: 60 }] });
eq('auto item', db.items.some(i => i.name === 'Gobhi' && i.track === false), true);
// usual items
for (let k = 0; k < 2; k++) S.createBill({ lines: [{ itemId: 'i_chawal', name: 'Chawal', qty: 5, rate: 60 }], customerId: ram.id, payments: [{ mode: 'cash', amount: 300 }] });
eq('usual', S.usualItems(ram.id).map(u => [u.name, u.qty]), [['Chawal', 5]]);
// purchase & supplier
const sup = S.addSupplier({ name: 'Gupta Traders' });
S.createPurchase({ supplierId: sup.id, lines: [{ itemId: 'i_daal', name: 'Daal', qty: 50, cost: 100 }], paid: 2000 });
eq('purchase stock/cost/payable', [daal.stock, daal.cost, S.supplierBalance(sup.id)], [108, 100, 3000]);
// plan limit
db.shop.plan = 'free'; for (let k = 0; k < 60; k++) { try { S.createBill({ lines: [{ itemId: 'i_namak', name: 'Namak', qty: 1, rate: 20 }], payments: [{ mode: 'cash', amount: 20 }] }); } catch (e) { eq('plan limit hit', /Free plan/.test(e.message), true); break; } }
// reports
const s = summary(range('today'));
eq('report counts', s.bills > 5 && s.sales > 0 && s.cogs > 0, true);
eq('gst rows', gstInvoiceRows(range('today')).length > 1, true);
// upi
const link = upiLink({ vpa: 'shop@upi', name: 'Meri Dukaan', amount: 285, note: 'Bill B-0001', ref: 'B0001ABCD' });
eq('upi link', link, 'upi://pay?pa=shop%40upi&pn=Meri%20Dukaan&am=285.00&cu=INR&tn=Bill%20B-0001&tr=B0001ABCD');
eq('qr svg', qrSvg(link).startsWith('<svg'), true);
console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED'); process.exit(fail ? 1 : 0);
