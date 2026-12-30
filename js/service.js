// Business operations: bills, udhaar ledger, stock, purchases, expenses, smart suggestions.
import { db, save, uid, round2, itemById, customerById, supplierById, currentUser, PLANS, dayKey } from './store.js';
import { calcBill } from './calc.js';
import { norm } from './parser.js';
import { newUpiRef } from './upi.js';

export const monthStart = (ts = Date.now()) => { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
export const billsThisMonth = () => db.bills.filter(b => b.ts >= monthStart() && b.status !== 'cancelled').length;
export function planStatus() {
  const p = PLANS[db.shop.plan] || PLANS.free;
  const used = billsThisMonth();
  return { plan: p, used, limit: p.billsPerMonth, left: p.billsPerMonth - used, blocked: used >= p.billsPerMonth };
}

export const interStateFor = (customer) => {
  const g = customer && customer.gstin && customer.gstin.slice(0, 2);
  return !!(g && db.shop.stateCode && g !== db.shop.stateCode);
};

export function addCustomer({ name, phone = '', address = '', gstin = '' }) {
  name = String(name || '').trim(); if (!name) throw new Error('Naam zaroori hai');
  const c = { id: uid('c'), name, phone: phone.replace(/\D/g, '').slice(-10), address, gstin: gstin.toUpperCase(), rates: {}, createdAt: Date.now() };
  db.customers.push(c); save(); return c;
}

export function customerBalance(customerId) {
  return round2(db.ledger.filter(e => e.customerId === customerId).reduce((a, e) => a + e.amount, 0));
}
export function totalUdhaar() {
  return round2(db.customers.reduce((a, c) => { const b = customerBalance(c.id); return a + (b > 0 ? b : 0); }, 0));
}
export const pendingWalkinBills = () => db.bills.filter(b => b.status === 'active' && !b.customerId && b.due > 0.009);

/** Create & persist a bill. payments: [{mode:'cash'|'upi'|'card', amount}] ; leftover becomes due (udhaar / pay-later QR). */
export const nextBillNo = () => `${db.shop.billPrefix || 'B'}-${String(db.counters.bill + 1).padStart(4, '0')}`;
export function createBill({ lines, customerId = null, customerDraft = null, discount = null, payments = [], interState, note = '', autoCreateItems = true, upiRef = '', accountId = '' }) {
  const st = planStatus();
  if (st.blocked) throw new Error(`Free plan mein ${st.limit} bills/mahina hi hain. Pro lagao ya agle mahine ka intezar karo.`);
  lines = lines.filter(l => Number(l.qty) > 0);
  if (!lines.length) throw new Error('Bill khaali hai');
  if (lines.some(l => l.rate == null || isNaN(l.rate))) throw new Error('Kuch item ka rate nahi hai - rate daalo');
  let customer = customerId ? customerById(customerId) : null;
  if (!customer && customerDraft && customerDraft.name) customer = addCustomer(customerDraft);
  const user = currentUser();
  const shop = db.shop;
  const inter = interState ?? interStateFor(customer);

  // unknown spoken items become real items (so next time voice recognises them)
  const full = lines.map(l => {
    let it = l.itemId ? itemById(l.itemId) : null;
    if (!it && autoCreateItems) {
      it = { id: uid('i'), name: l.name, aliases: [], unit: l.unit || 'pc', price: l.rate, cost: 0, gst: 0, hsn: '', stock: 0, min: 0, barcode: '', track: false };
      db.items.push(it);
    }
    return { itemId: it ? it.id : null, name: it ? it.name : l.name, hsn: it ? it.hsn : '', qty: Number(l.qty), unit: it ? it.unit : (l.unit || 'pc'), rate: Number(l.rate), gst: l.gst ?? (it ? it.gst : 0), cost: it ? it.cost : 0 };
  });
  const calc = calcBill({ lines: full, discount, shop, interState: inter });
  full.forEach((l, i) => Object.assign(l, { taxable: calc.rows[i].taxable, tax: calc.rows[i].tax, amount: calc.rows[i].total }));

  let remaining = calc.total; const pays = [];
  for (const p of payments) {
    const amt = Math.min(round2(Number(p.amount) || 0), remaining);
    if (amt > 0 && p.mode !== 'credit') { pays.push({ mode: p.mode, amount: amt, ts: Date.now() }); remaining = round2(remaining - amt); }
  }
  const paid = round2(calc.total - remaining), due = remaining;
  if (due > 0.009 && !customer && !note.includes('__payLater')) { /* walk-in with due: allowed -> shows under "Baaki bills" */ }

  const no = ++db.counters.bill;
  const bill = {
    id: uid('b'), no: `${shop.billPrefix || 'B'}-${String(no).padStart(4, '0')}`, ts: Date.now(),
    userId: user.id, userName: user.name,
    customerId: customer ? customer.id : null, customerName: customer ? customer.name : 'Cash Customer', customerPhone: customer ? customer.phone : '', customerGstin: customer ? customer.gstin : '',
    lines: full, discount: discount && discount.value > 0 ? discount : null, calc, interState: inter,
    payments: pays, paid, due, status: 'active', note: note.replace('__payLater', '').trim(),
    gstMode: shop.gstMode, inclusive: shop.priceIncludesGst, upiRef: upiRef || newUpiRef(no), accountId,
  };
  db.bills.push(bill);
  for (const l of full) { const it = itemById(l.itemId); if (it && it.track !== false) it.stock = round2((it.stock || 0) - l.qty); }
  if (customer && due > 0.009) db.ledger.push({ id: uid('l'), ts: bill.ts, customerId: customer.id, type: 'bill', amount: due, billId: bill.id, note: bill.no, by: user.name });
  if (customer) { customer.lastBillAt = bill.ts; }
  save(); return bill;
}

/** Customer pays towards khata: FIFO against oldest dues. */
export function receivePayment({ customerId, amount, mode = 'cash', note = '' }) {
  const c = customerById(customerId); amount = round2(Number(amount));
  if (!c || !(amount > 0)) throw new Error('Amount sahi daalo');
  let left = amount;
  const bills = db.bills.filter(b => b.customerId === customerId && b.status === 'active' && b.due > 0.009).sort((a, b) => a.ts - b.ts);
  for (const b of bills) {
    if (left <= 0) break;
    const x = Math.min(b.due, left);
    b.due = round2(b.due - x); b.paid = round2(b.paid + x); b.payments.push({ mode, amount: x, ts: Date.now(), kind: 'khata' }); left = round2(left - x);
  }
  const e = { id: uid('l'), ts: Date.now(), customerId, type: 'payment', amount: -amount, mode, note: note || 'Payment mili', by: currentUser().name };
  db.ledger.push(e); save(); return e;
}

/** Mark a pay-later / QR bill as paid (walk-in or customer). */
export function payBill(billId, mode = 'upi', amount) {
  const b = db.bills.find(x => x.id === billId); if (!b || b.status !== 'active') throw new Error('Bill nahi mila');
  const x = Math.min(b.due, round2(amount ?? b.due)); if (!(x > 0)) return b;
  b.due = round2(b.due - x); b.paid = round2(b.paid + x); b.payments.push({ mode, amount: x, ts: Date.now(), kind: 'later' });
  if (b.customerId) db.ledger.push({ id: uid('l'), ts: Date.now(), customerId: b.customerId, type: 'payment', amount: -x, billId: b.id, mode, note: b.no + ' paid', by: currentUser().name });
  save(); return b;
}

export function cancelBill(billId, reason = '') {
  const b = db.bills.find(x => x.id === billId); if (!b || b.status === 'cancelled') return;
  for (const l of b.lines) { const it = itemById(l.itemId); if (it && it.track !== false) it.stock = round2((it.stock || 0) + l.qty); }
  if (b.customerId && b.due > 0.009) db.ledger.push({ id: uid('l'), ts: Date.now(), customerId: b.customerId, type: 'adjust', amount: -b.due, billId: b.id, note: b.no + ' cancel', by: currentUser().name });
  b.status = 'cancelled'; b.cancelReason = reason; b.due = 0; save();
}

export function addLedgerAdjust(customerId, amount, note) { // opening balance / manual udhaar
  db.ledger.push({ id: uid('l'), ts: Date.now(), customerId, type: 'adjust', amount: round2(amount), note: note || 'Purana hisaab', by: currentUser().name }); save();
}

// ---- suppliers & purchases ----
export function addSupplier({ name, phone = '' }) { const s = { id: uid('s'), name: name.trim(), phone: phone.replace(/\D/g, '').slice(-10) }; db.suppliers.push(s); save(); return s; }
export const supplierBalance = (id) => round2(db.supLedger.filter(e => e.supplierId === id).reduce((a, e) => a + e.amount, 0));
export function createPurchase({ supplierId, lines, paid = 0, note = '' }) {
  lines = lines.filter(l => Number(l.qty) > 0 && Number(l.cost) >= 0);
  if (!lines.length) throw new Error('Kharid ki list khaali hai');
  const total = round2(lines.reduce((a, l) => a + l.qty * l.cost, 0));
  const p = { id: uid('p'), no: ++db.counters.purchase, ts: Date.now(), supplierId: supplierId || null, lines: lines.map(l => ({ ...l, qty: Number(l.qty), cost: Number(l.cost) })), total, paid: Math.min(round2(paid), total), note };
  for (const l of p.lines) { const it = itemById(l.itemId); if (it) { if (it.track !== false) it.stock = round2((it.stock || 0) + l.qty); it.cost = l.cost; it.lastPurchaseAt = p.ts; } }
  db.purchases.push(p);
  if (supplierId) {
    db.supLedger.push({ id: uid('sl'), ts: p.ts, supplierId, type: 'purchase', amount: total, purchaseId: p.id, note: '#' + p.no });
    if (p.paid > 0) db.supLedger.push({ id: uid('sl'), ts: p.ts, supplierId, type: 'payment', amount: -p.paid, purchaseId: p.id, note: '#' + p.no + ' paid' });
  }
  save(); return p;
}
export function paySupplier(supplierId, amount, note = 'Payment di') { db.supLedger.push({ id: uid('sl'), ts: Date.now(), supplierId, type: 'payment', amount: -round2(amount), note }); save(); }

export function addExpense({ category, amount, note = '', ts = Date.now() }) {
  amount = round2(Number(amount)); if (!(amount > 0)) throw new Error('Amount daalo');
  const e = { id: uid('e'), ts, category: category || 'Other', amount, note, by: currentUser().name }; db.expenses.push(e); save(); return e;
}

// ---- items ----
export function saveItem(data) {
  const clean = { ...data, price: Number(data.price) || 0, cost: Number(data.cost) || 0, gst: Number(data.gst) || 0, stock: Number(data.stock) || 0, min: Number(data.min) || 0 };
  if (clean.aliases && typeof clean.aliases === 'string') clean.aliases = clean.aliases.split(',').map(s => s.trim()).filter(Boolean);
  const ex = db.items.find(i => i.id === clean.id);
  if (ex) Object.assign(ex, clean); else { clean.id = uid('i'); clean.aliases ||= []; db.items.push(clean); }
  save(); return ex || clean;
}
export function learnAlias(itemId, spoken) {
  const it = itemById(itemId); if (!it || !spoken) return;
  const n = norm(spoken); if (!n || norm(it.name) === n || (it.aliases || []).some(a => norm(a) === n)) return;
  (it.aliases ||= []).push(spoken.toLowerCase()); save();
}
export function findByBarcode(code) { code = String(code).trim(); return db.items.find(i => i.barcode && i.barcode === code); }

// ---- smart suggestions ----
export function usualItems(customerId, n = 5) {
  if (!customerId) return [];
  const bills = db.bills.filter(b => b.customerId === customerId && b.status === 'active').slice(-12);
  const map = {};
  for (const b of bills) for (const l of b.lines) { if (!l.itemId) continue; (map[l.itemId] ||= { itemId: l.itemId, name: l.name, unit: l.unit, count: 0, qtys: {} }); const m = map[l.itemId]; m.count++; m.qtys[l.qty] = (m.qtys[l.qty] || 0) + 1; }
  return Object.values(map).filter(m => m.count >= 2).sort((a, b) => b.count - a.count).slice(0, n)
    .map(m => ({ ...m, qty: Number(Object.entries(m.qtys).sort((a, b) => b[1] - a[1])[0][0]) }));
}
export const lowStock = () => db.items.filter(i => i.track !== false && i.min > 0 && i.stock <= i.min).sort((a, b) => (a.stock / (a.min || 1)) - (b.stock / (b.min || 1)));
export const reorderQty = (i) => Math.max(Math.ceil(i.min * 2 - i.stock), i.min);
export function lastPurchaseCost(itemId) { for (let k = db.purchases.length - 1; k >= 0; k--) { const l = db.purchases[k].lines.find(x => x.itemId === itemId); if (l) return l.cost; } return null; }
export const suggestSellPrice = (cost, marginPct = 12) => cost > 0 ? Math.ceil(cost * (1 + marginPct / 100)) : 0;
export function slowMovers(days = 30) {
  const since = Date.now() - days * 864e5; const sold = {};
  db.bills.filter(b => b.status === 'active' && b.ts >= since).forEach(b => b.lines.forEach(l => { if (l.itemId) sold[l.itemId] = (sold[l.itemId] || 0) + l.qty; }));
  return db.items.filter(i => i.track !== false && i.stock > 0).map(i => ({ item: i, sold: sold[i.id] || 0 })).sort((a, b) => a.sold - b.sold || b.item.stock - a.item.stock).slice(0, 8);
}
export { dayKey };
