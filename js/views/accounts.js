// Settings screen for bank / UPI accounts (where the bill QR sends the money).
import * as A from '../accounts.js';
import { $, esc, acts, openSheet, toast, confirmBox, nav } from '../ui.js';

const row = (a) => {
  const def = (A.defaultAccount() || {}).id === a.id;
  return `<div class="li" data-id="${a.id}"><div class="avatar">${a.type === 'bank' ? '🏦' : '📲'}</div><div class="grow"><div class="nm">${esc(a.label)} ${def ? '<span class="pill green">default</span>' : ''}${A.isUsable(a) ? '' : ' <span class="pill red">adhura</span>'}</div><small>${esc(A.describe(a))}</small></div><span class="muted">›</span></div>`;
};

acts.openAccounts = () => {
  const s = openSheet('', { title: '🏦 Bank / UPI accounts', wide: true, onClose: () => nav.rerender() });
  const draw = () => {
    const list = A.accounts();
    s.set(`<p class="muted">Bill ka QR scan hone par paisa yahan aayega. Kai accounts jod sakte ho (jaise SBI aur PhonePe) aur bill banate waqt chun sakte ho.</p>
      <div class="list">${list.length ? list.map(row).join('') : '<div class="empty">Abhi koi account nahi.<br>QR ke liye ek jodo.</div>'}</div>
      <button class="btn primary block mt" data-new>➕ Account jodo</button>
      <div class="banner warn mt"><b>Dhyan do:</b> QR <b>UPI ID</b> se sabse pakka chalta hai. Bank account + IFSC wala QR kuch UPI apps mein nahi chalta - jodne ke baad "Test" zaroor karo.</div>`);
  };
  draw();
  s.el.addEventListener('click', (e) => {
    if (e.target.closest('[data-new]')) return editAccount(null, draw);
    const li = e.target.closest('.li[data-id]'); if (li) editAccount(li.dataset.id, draw);
  });
};

function editAccount(id, done) {
  const ex = id ? A.accountById(id) : null;
  const a = ex ? { ...ex } : { label: '', type: 'vpa', vpa: '', holder: '', acc: '', ifsc: '', bank: '', showOnBill: false };
  let type = a.type;
  const isDef = ex && (A.defaultAccount() || {}).id === ex.id;
  const s = openSheet(`<form id="af" autocomplete="off">
    <label class="field"><span>Is account ka naam (label) *</span><input name="label" value="${esc(a.label)}" placeholder="jaise: SBI Current, PhonePe" required></label>
    <div class="chips mb"><button type="button" class="chip" data-t="vpa">📲 UPI ID (sabse pakka)</button><button type="button" class="chip" data-t="bank">🏦 Bank account + IFSC</button></div>
    <div id="af-vpa">
      <label class="field"><span>UPI ID *</span><input name="vpa" value="${esc(a.vpa || '')}" autocapitalize="off" placeholder="9876543210@ybl"></label>
      <p class="muted">UPI ID apne PhonePe / GPay / Paytm / bank app ki Profile mein milti hai. Wo usi bank account se judi hoti hai jo us app mein lagaya hai.</p>
    </div>
    <div id="af-bank">
      <div class="banner warn">Bank account se bana QR <b>kuch UPI apps mein nahi chalta</b>. Save karne ke baad neeche "Test" se check karo. Na chale to UPI ID wala tareeka use karo.</div>
      <label class="field"><span>Account holder ka naam * (jaisa bank mein hai)</span><input name="holder" value="${esc(a.holder || '')}"></label>
      <label class="field"><span>Account number *</span><input name="acc" inputmode="numeric" value="${esc(a.acc || '')}" maxlength="22"></label>
      <label class="field"><span>Account number dobara *</span><input name="acc2" inputmode="numeric" value="${esc(a.acc || '')}" maxlength="22"></label>
      <div class="grid2"><label class="field"><span>IFSC *</span><input name="ifsc" value="${esc(a.ifsc || '')}" maxlength="11" style="text-transform:uppercase" placeholder="SBIN0001234"></label>
      <label class="field"><span>Bank ka naam</span><input name="bank" value="${esc(a.bank || '')}" placeholder="SBI"></label></div>
    </div>
    <div class="check"><input type="checkbox" name="showOnBill" id="af-show" ${a.showOnBill ? 'checked' : ''}><label for="af-show" id="af-showlab">Bill par ye details bhi likho</label></div>
    <button type="button" class="btn block mb" id="af-test">🔍 ₹1 ka test QR dekho</button>
    <div id="af-testbox"></div>
    <button class="btn primary block" type="submit">Save karo</button>
    ${ex && !isDef && A.isUsable(ex) ? '<button type="button" class="btn block mt" id="af-def">⭐ Isko default banao</button>' : ''}
    ${ex ? '<button type="button" class="btn danger block mt" id="af-del">Account hatao</button>' : ''}</form>`, { title: ex ? 'Account badlo' : 'Account jodo', wide: true });

  const form = $('#af', s.el);
  const sync = () => {
    s.el.querySelectorAll('[data-t]').forEach(c => c.classList.toggle('on', c.dataset.t === type));
    $('#af-vpa', s.el).classList.toggle('hide', type !== 'vpa'); $('#af-bank', s.el).classList.toggle('hide', type !== 'bank');
    $('#af-showlab', s.el).textContent = type === 'bank' ? 'Bill par bank details (naam, number, IFSC) bhi chhapo' : 'Reminder / bill message mein UPI ID bhi likho';
    $('#af-testbox', s.el).innerHTML = '';
  };
  const read = () => {
    const f = Object.fromEntries(new FormData(form).entries());
    return { id: id || undefined, type, label: f.label, vpa: f.vpa, holder: f.holder, acc: f.acc, acc2: f.acc2, ifsc: f.ifsc, bank: f.bank, showOnBill: !!f.showOnBill };
  };
  s.el.addEventListener('click', (e) => { const c = e.target.closest('[data-t]'); if (c) { type = c.dataset.t; if (!ex) $('#af-show', s.el).checked = type === 'bank'; sync(); } });
  sync();

  $('#af-test', s.el).onclick = () => {
    const d = read(); const err = A.validateAccount(d);
    const box = $('#af-testbox', s.el);
    if (err) { box.innerHTML = `<div class="banner bad">${esc(err)}</div>`; return; }
    const tmp = { type: d.type, vpa: d.vpa, holder: d.holder, acc: A.cleanAcc(d.acc), ifsc: A.cleanIfsc(d.ifsc) };
    const link = A.qrLink(tmp, { amount: 1, note: 'Test', ref: 'TEST' + Date.now().toString(36).toUpperCase() });
    box.innerHTML = `<div class="qrbox">${qrSvgLazy(link)}</div>
      <p class="c muted">Doosre phone ke UPI app se ye QR scan karo. Payee ka naam <b>${esc(tmp.type === 'bank' ? tmp.holder : 'aapki dukaan / aapka naam')}</b> dikhna chahiye. <b>Pay karna zaroori nahi</b> - sirf naam dekho.</p>
      <a class="btn block mb" href="${esc(link)}">📲 Is phone ke UPI app mein kholo</a>`;
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    try { A.saveAccount(read()); s.close(); toast('Account save ho gaya', 'ok'); done && done(); } catch (err) { toast(err.message, 'bad'); }
  };
  const def = $('#af-def', s.el); if (def) def.onclick = () => { A.setDefaultAccount(id); s.close(); toast('Default account badal gaya', 'ok'); done && done(); };
  const del = $('#af-del', s.el);
  if (del) del.onclick = async () => { if (await confirmBox(`"${ex.label}" hata dein? Purane bills par asar nahi padega.`)) { A.removeAccount(id); s.close(); done && done(); } };
}

import { qrSvg } from '../upi.js';
const qrSvgLazy = (t) => qrSvg(t);
