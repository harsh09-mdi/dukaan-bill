import { db, round2, dayKey, fmtDate, money } from './store.js';

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export function range(period, now = new Date()) {
  const t0 = startOfDay(now), day = 864e5;
  switch (period) {
    case 'today': return { from: t0, to: t0 + day, label: 'Aaj' };
    case 'yesterday': return { from: t0 - day, to: t0, label: 'Kal' };
    case 'week': { const dow = (now.getDay() + 6) % 7; return { from: t0 - dow * day, to: t0 + day, label: 'Is hafte' }; }
    case 'month': return { from: new Date(now.getFullYear(), now.getMonth(), 1).getTime(), to: t0 + day, label: 'Is mahine' };
    case 'lastmonth': return { from: new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(), to: new Date(now.getFullYear(), now.getMonth(), 1).getTime(), label: 'Pichla mahina' };
    case 'year': { const y = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1; return { from: new Date(y, 3, 1).getTime(), to: t0 + day, label: 'Is saal (Apr-Mar)' }; }
    default: return { from: 0, to: Infinity, label: 'Sab' };
  }
}

export function summary({ from, to }) {
  const bills = db.bills.filter(b => b.status === 'active' && b.ts >= from && b.ts < to);
  const s = { bills: bills.length, sales: 0, taxable: 0, gst: 0, cgst: 0, sgst: 0, igst: 0, discount: 0, cogs: 0, collected: { cash: 0, upi: 0, card: 0 }, due: 0, byItem: {}, byCustomer: {}, byDay: {} };
  for (const b of bills) {
    s.sales += b.calc.total; s.taxable += b.calc.taxable; s.gst += b.calc.tax; s.cgst += b.calc.cgst; s.sgst += b.calc.sgst; s.igst += b.calc.igst; s.discount += b.calc.discount;
    s.due += b.due;
    b.payments.forEach(p => { if (p.kind) return; s.collected[p.mode] = (s.collected[p.mode] || 0) + p.amount; });
    for (const l of b.lines) {
      s.cogs += l.qty * (l.cost || 0);
      const k = l.itemId || l.name; const r = (s.byItem[k] ||= { name: l.name, unit: l.unit, qty: 0, amount: 0, profit: 0 });
      r.qty += l.qty; r.amount += l.amount; r.profit += l.taxable - l.qty * (l.cost || 0);
    }
    const ck = b.customerId || 'walkin'; const c = (s.byCustomer[ck] ||= { name: b.customerName, bills: 0, amount: 0 }); c.bills++; c.amount += b.calc.total;
    const dk = dayKey(b.ts); const d = (s.byDay[dk] ||= { day: dk, sales: 0, bills: 0 }); d.sales += b.calc.total; d.bills++;
  }
  const exp = db.expenses.filter(e => e.ts >= from && e.ts < to);
  s.expenses = round2(exp.reduce((a, e) => a + e.amount, 0));
  s.expenseByCat = {}; exp.forEach(e => { s.expenseByCat[e.category] = round2((s.expenseByCat[e.category] || 0) + e.amount); });
  s.sales = round2(s.sales); s.taxable = round2(s.taxable); s.gst = round2(s.gst); s.cogs = round2(s.cogs);
  s.grossProfit = round2(s.taxable - s.cogs); s.netProfit = round2(s.grossProfit - s.expenses);
  s.topItems = Object.values(s.byItem).sort((a, b) => b.amount - a.amount);
  s.topCustomers = Object.values(s.byCustomer).sort((a, b) => b.amount - a.amount);
  s.days = Object.values(s.byDay).sort((a, b) => a.day.localeCompare(b.day));
  return s;
}

const csvCell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const toCSV = (rows) => '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');

/** GSTR-1 style data for the CA: one row per invoice x GST rate. */
export function gstInvoiceRows({ from, to }) {
  const rows = [['Invoice No', 'Date', 'Customer', 'Customer GSTIN', 'Supply', 'Invoice Value', 'GST Rate %', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Cess']];
  for (const b of db.bills.filter(b => b.status === 'active' && b.ts >= from && b.ts < to)) {
    for (const r of b.calc.byRate) {
      const half = round2(r.tax / 2);
      rows.push([b.no, new Date(b.ts).toISOString().slice(0, 10), b.customerName, b.customerGstin || '', b.customerGstin ? 'B2B' : 'B2C', b.calc.total, r.rate, r.taxable, b.interState ? 0 : half, b.interState ? 0 : round2(r.tax - half), b.interState ? r.tax : 0, 0]);
    }
  }
  return rows;
}
export function hsnSummaryRows({ from, to }) {
  const m = {};
  for (const b of db.bills.filter(b => b.status === 'active' && b.ts >= from && b.ts < to)) for (const l of b.lines) {
    const k = (l.hsn || '-') + '|' + l.gst; const r = (m[k] ||= { hsn: l.hsn || '-', gst: l.gst, desc: l.name, unit: l.unit, qty: 0, taxable: 0, tax: 0 });
    r.qty += l.qty; r.taxable += l.taxable; r.tax += l.tax;
  }
  return [['HSN', 'Description', 'UQC', 'Total Qty', 'Taxable Value', 'GST Rate %', 'Total Tax'], ...Object.values(m).map(r => [r.hsn, r.desc, r.unit, round2(r.qty), round2(r.taxable), r.gst, round2(r.tax)])];
}
export function salesRows({ from, to }) {
  const rows = [['Bill No', 'Date', 'Customer', 'Items', 'Subtotal', 'Discount', 'GST', 'Total', 'Paid', 'Due', 'Status']];
  for (const b of db.bills.filter(b => b.ts >= from && b.ts < to)) rows.push([b.no, new Date(b.ts).toISOString().slice(0, 16).replace('T', ' '), b.customerName, b.lines.map(l => `${l.name} ${l.qty}${l.unit}`).join('; '), b.calc.subtotal, b.calc.discount, b.calc.tax, b.calc.total, b.paid, b.due, b.status]);
  return rows;
}
export function customerRows() {
  return [['Customer', 'Phone', 'Udhaar Baaki'], ...db.customers.map(c => [c.name, c.phone, round2(db.ledger.filter(e => e.customerId === c.id).reduce((a, e) => a + e.amount, 0))])];
}

export function download(filename, text, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export { fmtDate, money };
