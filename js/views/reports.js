// Reports: sales, profit, GST, best / slow sellers, customer-wise, expenses + CSV exports for the CA.
import { db, money, qtyFmt, isOwner } from '../store.js';
import { range, summary, toCSV, gstInvoiceRows, hsnSummaryRows, salesRows, customerRows, download } from '../reports.js';
import * as S from '../service.js';
import { esc, acts, nav } from '../ui.js';

let period = 'today';
const PERIODS = [['today', 'Aaj'], ['yesterday', 'Kal'], ['week', 'Hafta'], ['month', 'Mahina'], ['lastmonth', 'Pichla mahina'], ['year', 'Saal']];
const dayLab = (k) => { const d = new Date(k + 'T00:00'); return d.getDate() + '/' + (d.getMonth() + 1); };

export function render() {
  if (!isOwner()) return '<div class="empty">🔒 Report sirf malik dekh sakta hai.</div>';
  const r = range(period), s = summary(r);
  const max = Math.max(...s.days.map(d => d.sales), 1);
  const pay = s.collected; const payTotal = (pay.cash || 0) + (pay.upi || 0) + (pay.card || 0) + s.due || 1;
  const meter = (v) => `<div class="meter"><i style="width:${Math.min(100, v / payTotal * 100)}%"></i></div>`;
  const slow = S.slowMovers(30);
  return `<div class="title">📊 Report</div>
  <div class="scrollx mb">${PERIODS.map(([k, n]) => `<button class="chip ${k === period ? 'on' : ''}" data-act="period" data-p="${k}">${n}</button>`).join('')}</div>
  <div class="kpis">
    <div class="kpi accent"><small>Bikri (${esc(r.label)})</small><b>${money(s.sales)}</b></div>
    <div class="kpi"><small>Bills</small><b>${s.bills}</b></div>
    <div class="kpi"><small>Munafa (kharche ke pehle)</small><b>${money(s.grossProfit)}</b></div>
    <div class="kpi"><small>Asli munafa (kharche ke baad)</small><b class="${s.netProfit < 0 ? 'amt red' : ''}">${money(s.netProfit)}</b></div>
    <div class="kpi"><small>GST (collect hua)</small><b>${money(s.gst)}</b></div>
    <div class="kpi"><small>Udhaar / baaki bana</small><b>${money(s.due)}</b></div>
  </div>
  ${s.days.length > 1 ? `<div class="card"><h3>Din-ba-din bikri</h3><div class="bars">${s.days.slice(-14).map(d => `<div style="height:${Math.max(3, d.sales / max * 100)}%" title="${money(d.sales)}"></div>`).join('')}</div><div class="barlab">${s.days.slice(-14).map(d => `<span>${dayLab(d.day)}</span>`).join('')}</div></div>` : ''}
  <div class="card"><h3>Paisa kaise aaya</h3>
    ${[['💵 Cash', pay.cash || 0], ['📲 UPI', pay.upi || 0], ['💳 Card', pay.card || 0], ['📒 Udhaar/Baaki', s.due]].map(([n, v]) => `<div class="mb"><div class="row between"><span>${n}</span><b>${money(v)}</b></div>${meter(v)}</div>`).join('')}</div>
  <div class="card"><h3>🏆 Sabse zyada bikne wale</h3>${s.topItems.length ? s.topItems.slice(0, 6).map(i => `<div class="li"><div class="grow"><div class="nm">${esc(i.name)}</div><small>${qtyFmt(i.qty)} ${esc(i.unit)} · munafa ${money(i.profit)}</small></div><span class="amt">${money(i.amount)}</span></div>`).join('') : '<div class="empty">Is period mein bikri nahi hui</div>'}</div>
  <div class="card"><h3>🐌 Dheere bikne wale (pichle 30 din)</h3>${slow.length ? slow.map(x => `<div class="li"><div class="grow"><div class="nm">${esc(x.item.name)}</div><small>stock ${qtyFmt(x.item.stock)} ${esc(x.item.unit)}</small></div><span class="pill ${x.sold ? 'amber' : 'red'}">${x.sold ? qtyFmt(x.sold) + ' bika' : 'bika hi nahi'}</span></div>`).join('') : '<div class="empty">—</div>'}</div>
  <div class="card"><h3>👥 Customer-wise</h3>${s.topCustomers.length ? s.topCustomers.slice(0, 8).map(c => `<div class="li"><div class="grow"><div class="nm">${esc(c.name)}</div><small>${c.bills} bill</small></div><span class="amt">${money(c.amount)}</span></div>`).join('') : '<div class="empty">—</div>'}</div>
  <div class="card"><h3>💸 Kharche</h3>${Object.keys(s.expenseByCat).length ? Object.entries(s.expenseByCat).map(([k, v]) => `<div class="row between mb"><span>${esc(k)}</span><b>${money(v)}</b></div>`).join('') + `<div class="row between"><b>Kul</b><b>${money(s.expenses)}</b></div>` : '<div class="empty">Koi kharcha nahi likha</div>'}<button class="btn block mt" data-act="openExpenses">Kharche likho / dekho</button></div>
  <div class="card"><h3>🧾 CA ke liye export (CSV)</h3><p class="muted">Period: ${esc(r.label)}. Excel / Google Sheets mein khulta hai.</p>
    <div class="grid2"><button class="btn" data-act="exp" data-k="gst">GST invoice-wise (GSTR-1)</button><button class="btn" data-act="exp" data-k="hsn">HSN summary</button><button class="btn" data-act="exp" data-k="sales">Sab bills</button><button class="btn" data-act="exp" data-k="cust">Udhaar list</button></div>
    <p class="muted mt">GST ka data sirf madad ke liye hai - filing se pehle CA se check karwa lo.</p></div>`;
}
acts.period = (el) => { period = el.dataset.p; nav.rerender(); };
acts.exp = (el) => {
  const r = range(period), k = el.dataset.k, tag = `${db.shop.name.replace(/\W+/g, '_')}_${new Date().toISOString().slice(0, 10)}`;
  const rows = k === 'gst' ? gstInvoiceRows(r) : k === 'hsn' ? hsnSummaryRows(r) : k === 'sales' ? salesRows(r) : customerRows();
  download(`${k}_${tag}.csv`, toCSV(rows));
};
