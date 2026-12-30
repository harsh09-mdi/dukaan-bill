// Khata: udhaar ledger, payment collection (with UPI QR), WhatsApp reminders, special rates.
import { db, save, money, fmtDate, fmtTime, customerById, itemById, isOwner } from '../store.js';
import * as S from '../service.js';
import { qrSvg, newUpiRef } from '../upi.js';
import { pickAccount, qrLink, payInfoText } from '../accounts.js';
import { norm } from '../parser.js';
import { $, esc, acts, inputs, openSheet, toast, confirmBox, promptBox, wa, nav } from '../ui.js';
import { initials, pickCustomer, pickItem, editCustomerSheet, showReceipt } from './shared.js';

let q = '';
const listHTML = () => {
  const t = norm(q), d = q.replace(/\D/g, '');
  const rows = db.customers.map(c => ({ c, b: S.customerBalance(c.id) })).filter(({ c }) => !q.trim() || (t && norm(c.name).includes(t)) || (d && c.phone.includes(d)))
    .sort((a, b) => b.b - a.b || (b.c.lastBillAt || 0) - (a.c.lastBillAt || 0));
  if (!rows.length) return `<div class="empty">${db.customers.length ? 'Koi nahi mila' : 'Abhi koi customer nahi.<br>Bill banate waqt naam bolo, apne aap judd jayega.'}</div>`;
  return rows.map(({ c, b }) => `<div class="li" data-act="openCust" data-id="${c.id}"><div class="avatar">${esc(initials(c.name))}</div><div class="grow"><div class="nm">${esc(c.name)}</div><small>${esc(c.phone || 'number nahi')}</small></div>${b ? `<div class="r"><div class="amt ${b > 0 ? 'red' : 'green'}">${money(Math.abs(b))}</div><small>${b > 0 ? 'baaki' : 'advance'}</small></div>` : '<span class="pill green">saaf</span>'}</div>`).join('');
};

export function render() {
  const tot = S.totalUdhaar(), n = db.customers.filter(c => S.customerBalance(c.id) > 0).length, pend = S.pendingWalkinBills();
  return `<div class="title">📒 Khata</div>
  <div class="kpis"><div class="kpi accent"><small>Kul udhaar baaki</small><b>${money(tot)}</b></div><div class="kpi"><small>Kitno ka</small><b>${n}</b></div></div>
  ${pend.length ? `<div class="card"><h3>⏳ Baaki bills (QR se pay karna hai)</h3>${pend.slice(-8).reverse().map(b => `<div class="li" data-act="openBill" data-id="${b.id}"><div class="grow"><div class="nm">${esc(b.no)}</div><small>${fmtDate(b.ts)} ${fmtTime(b.ts)}</small></div><span class="amt red">${money(b.due)}</span></div>`).join('')}</div>` : ''}
  <div class="row gap mb"><input data-input="khataSearch" placeholder="Naam ya number se dhundo" value="${esc(q)}"><button class="btn primary" data-act="newCust">➕</button></div>
  <div class="card list" id="khata-list">${listHTML()}</div>`;
}

inputs.khataSearch = (el) => { q = el.value; $('#khata-list').innerHTML = listHTML(); };
acts.newCust = () => editCustomerSheet(null, {}, () => nav.rerender());
acts.openBill = (el) => showReceipt(el.dataset.id, { onClose: () => nav.rerender() });
acts.openCust = (el) => openCustomer(el.dataset.id);

export function openCustomer(id) {
  const s = openSheet('', { title: 'Customer', wide: true, onClose: () => nav.rerender() });
  const draw = () => {
    const c = customerById(id); if (!c) return s.close();
    const b = S.customerBalance(id);
    const led = db.ledger.filter(e => e.customerId === id).sort((a, z) => z.ts - a.ts).slice(0, 60);
    s.set(`<div class="row gap mb"><div class="avatar" style="width:54px;height:54px;font-size:1.2rem">${esc(initials(c.name))}</div><div class="grow"><div class="big"><b>${esc(c.name)}</b></div><small>${esc(c.phone || 'number nahi')}${c.gstin ? ' · ' + esc(c.gstin) : ''}</small></div><button class="btn sm" data-a="edit">✎</button></div>
      <div class="kpi ${b > 0 ? '' : 'accent'} mb"><small>${b > 0 ? 'Udhaar baaki' : b < 0 ? 'Advance jama' : 'Hisaab saaf'}</small><b class="${b > 0 ? 'amt red' : ''}">${money(Math.abs(b))}</b></div>
      <div class="grid2 mb"><button class="btn green" data-a="pay">💰 Payment mili</button><button class="btn" data-a="remind" ${b > 0 ? '' : 'disabled'}>💬 Yaad dilao</button><button class="btn" data-a="old">➕ Purana udhaar</button><button class="btn" data-a="rates">₹ Special rates</button></div>
      <h3 class="mb">Hisaab</h3><div class="list">${led.length ? led.map(e => `<div class="li" ${e.billId ? `data-a="bill" data-id="${e.billId}"` : ''}><div class="grow"><div class="nm">${e.type === 'bill' ? '🧾 Bill ' + esc(e.note) : e.type === 'payment' ? '💰 ' + esc(e.note || 'Payment') + (e.mode ? ' (' + e.mode + ')' : '') : '✏️ ' + esc(e.note)}</div><small>${fmtDate(e.ts)} ${fmtTime(e.ts)}</small></div><span class="amt ${e.amount > 0 ? 'red' : 'green'}">${e.amount > 0 ? '+' : '−'}${money(Math.abs(e.amount))}</span></div>`).join('') : '<div class="empty">Abhi koi len-den nahi</div>'}</div>`);
  };
  draw();
  s.el.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-a]'); if (!el) return; const c = customerById(id), a = el.dataset.a;
    if (a === 'edit') editCustomerSheet(id, {}, draw);
    if (a === 'bill') showReceipt(el.dataset.id, { onClose: draw });
    if (a === 'pay') payment(id, draw);
    if (a === 'remind') { const bal = S.customerBalance(id); window.open(wa(c.phone, `Namaste ${c.name} ji,\n${db.shop.name} se aapka ${money(bal)} baaki hai. Kripya jald bhugtan kar dein.${pickAccount() ? `\n${payInfoText(pickAccount())}` : ''}\nDhanyavaad 🙏`), '_blank'); }
    if (a === 'old') { const v = await promptBox('Purana udhaar kitna? (₹)', { type: 'number', title: 'Purana hisaab jodo' }); const n = parseFloat(v); if (n > 0) { S.addLedgerAdjust(id, n, 'Purana udhaar'); toast('Jud gaya', 'ok'); draw(); } }
    if (a === 'rates') rates(id);
  });
}

function payment(id, done) {
  const c = customerById(id), bal = Math.max(S.customerBalance(id), 0), ref = newUpiRef('KH' + Date.now().toString(36));
  let mode = 'cash';
  const s = openSheet(`<label class="field"><span>Kitna mila? (₹)</span><input id="pm-amt" type="number" inputmode="decimal" value="${bal || ''}"></label>
    <div class="chips mb">${['cash', 'upi', 'card'].map(m => `<button class="chip ${m === mode ? 'on' : ''}" data-m="${m}">${({ cash: '💵 Cash', upi: '📲 UPI', card: '💳 Card' })[m]}</button>`).join('')}</div>
    <div id="pm-qr"></div><button class="btn green block" id="pm-ok">✔ Payment likh lo</button>`, { title: c.name + ' - Payment' });
  const amt = () => parseFloat($('#pm-amt', s.el).value) || 0;
  const qr = () => { const box = $('#pm-qr', s.el); if (mode !== 'upi') { box.innerHTML = ''; return; } const acc = pickAccount(); if (!acc) { box.innerHTML = '<div class="banner bad">Bank / UPI account nahi jura (Aur → Bank / UPI accounts)</div>'; return; } box.innerHTML = `<div class="qrbox">${qrSvg(qrLink(acc, { amount: amt() || 1, note: 'Khata ' + c.name, ref }))}</div><p class="c muted">Ye QR ${money(amt())} ka hai</p>`; };
  s.el.onclick = (e) => { const m = e.target.closest('[data-m]'); if (m) { mode = m.dataset.m; s.el.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === m)); qr(); } };
  $('#pm-amt', s.el).oninput = qr;
  $('#pm-ok', s.el).onclick = () => {
    try {
      const a = amt(); S.receivePayment({ customerId: id, amount: a, mode }); const left = S.customerBalance(id);
      s.set(`<div class="banner ok">✔ ${money(a)} mil gaye. ${left > 0 ? `Ab ${money(left)} baaki.` : 'Hisaab saaf!'}</div>
        <a class="btn green block mb" target="_blank" rel="noopener" href="${wa(c.phone, `Namaste ${c.name} ji, ${db.shop.name} ko aapse ${money(a)} mile. ${left > 0 ? `Baaki: ${money(left)}.` : 'Aapka hisaab saaf hai.'} Dhanyavaad 🙏`)}">💬 WhatsApp par rasid bhejo</a><button class="btn block" data-close>Theek hai</button>`);
      done && done();
    } catch (err) { toast(err.message, 'bad'); }
  };
}

function rates(id) {
  const c = customerById(id);
  const s = openSheet('', { title: c.name + ' ke special rate' });
  const draw = () => {
    const r = Object.entries(c.rates || {});
    s.set(`<p class="muted">In items par bill mein yahi rate lagega (voice mein rate bolo to wo chalega).</p><div class="list">${r.length ? r.map(([iid, v]) => `<div class="li"><div class="grow"><div class="nm">${esc(itemById(iid)?.name || iid)}</div><small>Normal ${money(itemById(iid)?.price)}</small></div><span class="amt">${money(v)}</span><button class="btn sm ghost" data-del="${iid}">🗑️</button></div>`).join('') : '<div class="empty">Koi special rate nahi</div>'}</div><button class="btn primary block mt" data-add>➕ Item ka rate lagao</button>`);
  };
  draw();
  s.el.addEventListener('click', async (e) => {
    const d = e.target.closest('[data-del]'); if (d) { delete c.rates[d.dataset.del]; save(); draw(); }
    if (e.target.closest('[data-add]')) pickItem({ allowNew: false, onPick: async (it) => { const v = await promptBox(`${it.name} ka rate (₹/${it.unit})`, { type: 'number', value: it.price }); const n = parseFloat(v); if (n >= 0 && v !== null) { (c.rates ||= {})[it.id] = n; save(); draw(); } } });
  });
}
