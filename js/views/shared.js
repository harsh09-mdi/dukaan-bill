// Shared pickers & sheets: item picker, customer picker/editor, barcode scan, receipt sheet.
import { db, save, money, qtyFmt, customerById, isOwner } from '../store.js';
import { norm } from '../parser.js';
import * as S from '../service.js';
import { $, esc, openSheet, toast, confirmBox, wa, sms, formObj, acts, inputs } from '../ui.js';
import { receiptHTML, receiptText, printReceipt, billUpi } from '../receipt.js';

export const initials = (n) => (n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const sk = (w) => { const n = norm(w); return n ? n[0] + n.slice(1).replace(/[aeiou]/g, '') : ''; };

export function searchItems(q, limit = 40) {
  q = (q || '').trim(); if (!q) return db.items.slice(0, limit);
  const n = norm(q), s = sk(q);
  const score = (it) => {
    if (it.barcode && it.barcode === q) return 100;
    let best = 0;
    for (const a of [it.name, ...(it.aliases || [])]) {
      const an = norm(a);
      if (an === n) best = Math.max(best, 90); else if (an.startsWith(n)) best = Math.max(best, 70); else if (an.includes(n)) best = Math.max(best, 50); else if (sk(a) === s && s.length > 1) best = Math.max(best, 60);
    }
    return best;
  };
  return db.items.map(i => [i, score(i)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, limit).map(x => x[0]);
}

// ---- barcode ----
export function scanBarcode() {
  return new Promise(resolve => {
    let stream, stop = false, done = false;
    const finish = (v) => { if (done) return; done = true; stop = true; stream && stream.getTracks().forEach(t => t.stop()); s.close(); resolve(v); };
    const can = 'BarcodeDetector' in window && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    const s = openSheet(`${can ? '<div class="scanner"><video id="scan-v" playsinline muted></video></div><p class="muted c">Barcode camera ke saamne laao</p>' : '<p class="banner warn">Is phone/browser mein camera-scan nahi chalta. Barcode number likho ya USB scanner se scan karo.</p>'}
      <label class="field"><span>Barcode number</span><input id="scan-in" inputmode="numeric" autocomplete="off" placeholder="scanner se ya haath se"></label>
      <button class="btn primary block" id="scan-ok">Theek hai</button>`, { title: '📷 Barcode scan', onClose: () => { stop = true; stream && stream.getTracks().forEach(t => t.stop()); if (!done) { done = true; resolve(null); } } });
    $('#scan-ok', s.el).onclick = () => finish($('#scan-in', s.el).value.trim() || null);
    $('#scan-in', s.el).onkeydown = (e) => { if (e.key === 'Enter') finish(e.target.value.trim() || null); };
    if (can) (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        const v = $('#scan-v', s.el); v.srcObject = stream; await v.play();
        const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'] });
        const tick = async () => { if (stop) return; try { const r = await det.detect(v); if (r.length) return finish(r[0].rawValue); } catch { /* retry */ } setTimeout(tick, 250); };
        tick();
      } catch { toast('Camera nahi khula - number likh do', 'bad'); }
    })();
  });
}

// ---- item picker ----
export function pickItem({ onPick, title = 'Item chuno', allowNew = true }) {
  const row = (i) => `<div class="li" data-act="pickItemRow" data-id="${i.id}"><div class="grow"><div class="nm">${esc(i.name)}</div><small>${money(i.price)}/${i.unit}${i.track === false ? '' : ` · stock ${qtyFmt(i.stock)}`}</small></div><span class="pill ${i.gst ? '' : 'green'}">${i.gst}%</span></div>`;
  const s = openSheet(`<div class="row gap mb"><input id="pk-q" placeholder="Naam likho (daal, cheeni…) ya barcode" autocomplete="off"><button class="btn" id="pk-scan" aria-label="Barcode scan">📷</button></div><div class="list" id="pk-list">${db.items.slice(0, 40).map(row).join('')}</div>${allowNew ? '<button class="btn block mt" id="pk-new">➕ Naya item banao</button>' : ''}`, { title });
  const list = $('#pk-list', s.el), q = $('#pk-q', s.el);
  const refresh = () => { const r = searchItems(q.value); list.innerHTML = r.length ? r.map(row).join('') : '<div class="empty">Nahi mila</div>'; };
  q.oninput = refresh;
  list.onclick = (e) => { const el = e.target.closest('[data-act="pickItemRow"]'); if (!el) return; e.stopPropagation(); const it = db.items.find(i => i.id === el.dataset.id); s.close(); onPick(it); };
  $('#pk-scan', s.el).onclick = async () => { const code = await scanBarcode(); if (!code) return; const it = S.findByBarcode(code); if (it) { s.close(); onPick(it); } else { q.value = code; refresh(); toast('Ye barcode kisi item se juda nahi'); } };
  if (allowNew) $('#pk-new', s.el).onclick = async () => { const { editItemSheet } = await import('./items.js'); s.close(); editItemSheet(null, (it) => onPick(it)); };
  setTimeout(() => q.focus(), 280);
  return s;
}

// ---- customer picker & editor ----
export function pickCustomer({ onPick, title = 'Customer chuno', allowNone = false }) {
  const row = (c) => { const b = S.customerBalance(c.id); return `<div class="li" data-id="${c.id}"><div class="avatar">${esc(initials(c.name))}</div><div class="grow"><div class="nm">${esc(c.name)}</div><small>${esc(c.phone || 'number nahi')}</small></div>${b ? `<span class="amt ${b > 0 ? 'red' : 'green'}">${money(Math.abs(b))}</span>` : ''}</div>`; };
  const s = openSheet(`<input id="pc-q" placeholder="Naam ya number…" autocomplete="off" class="mb"><div class="list" id="pc-list"></div>
    <button class="btn primary block mt" id="pc-new">➕ Naya customer</button>${allowNone ? '<button class="btn ghost block mt" id="pc-none">Bina customer ke (Cash)</button>' : ''}`, { title });
  const list = $('#pc-list', s.el), q = $('#pc-q', s.el);
  const refresh = () => {
    const t = norm(q.value), d = q.value.replace(/\D/g, '');
    const r = db.customers.filter(c => !q.value.trim() || (t && norm(c.name).includes(t)) || (d && c.phone.includes(d))).sort((a, b) => (b.lastBillAt || 0) - (a.lastBillAt || 0)).slice(0, 50);
    list.innerHTML = r.length ? r.map(row).join('') : '<div class="empty">Koi customer nahi mila</div>';
  };
  refresh(); q.oninput = refresh;
  list.onclick = (e) => { const el = e.target.closest('.li'); if (!el) return; e.stopPropagation(); s.close(); onPick(customerById(el.dataset.id)); };
  $('#pc-new', s.el).onclick = () => { s.close(); editCustomerSheet(null, { name: /\D/.test(q.value) ? q.value : '', phone: /^\d{6,}$/.test(q.value) ? q.value : '' }, onPick); };
  if (allowNone) $('#pc-none', s.el).onclick = () => { s.close(); onPick(null); };
  setTimeout(() => q.focus(), 280);
}

export function editCustomerSheet(id, preset = {}, onDone) {
  const c = id ? customerById(id) : { name: '', phone: '', address: '', gstin: '', ...preset };
  const s = openSheet(`<form id="cf"><label class="field"><span>Naam *</span><input name="name" value="${esc(c.name)}" required autocomplete="off"></label>
    <label class="field"><span>Mobile number (WhatsApp ke liye)</span><input name="phone" inputmode="tel" value="${esc(c.phone)}" maxlength="14"></label>
    <label class="field"><span>Address (optional)</span><input name="address" value="${esc(c.address || '')}"></label>
    <label class="field"><span>GSTIN (sirf business customer ke liye)</span><input name="gstin" value="${esc(c.gstin || '')}" maxlength="15" style="text-transform:uppercase"></label>
    <button class="btn primary block" type="submit">Save karo</button>${id && isOwner() ? '<button type="button" class="btn danger block mt" id="cf-del">Customer hatao</button>' : ''}</form>`, { title: id ? 'Customer badlo' : 'Naya customer' });
  $('#cf', s.el).onsubmit = (e) => {
    e.preventDefault(); const f = formObj(e.target);
    try { let r; if (id) { Object.assign(c, { name: f.name.trim(), phone: f.phone.replace(/\D/g, '').slice(-10), address: f.address, gstin: f.gstin.toUpperCase() }); r = c; } else r = S.addCustomer(f);
      save(); s.close(); toast('Save ho gaya', 'ok'); onDone && onDone(r); } catch (err) { toast(err.message, 'bad'); }
  };
  const del = $('#cf-del', s.el);
  if (del) del.onclick = async () => { if (S.customerBalance(id) !== 0) return toast('Pehle hisaab saaf karo', 'bad'); if (await confirmBox(`${c.name} ko hata dein?`)) { db.customers = db.customers.filter(x => x.id !== id); save(); s.close(); onDone && onDone(null); } };
}

// ---- receipt sheet ----
export function showReceipt(billId, { onClose } = {}) {
  const b = db.bills.find(x => x.id === billId); if (!b) return;
  let typedPhone = null;
  const draw = (s) => {
    const bb = db.bills.find(x => x.id === billId);
    const phone = typedPhone ?? (bb.customerPhone || (bb.customerId && customerById(bb.customerId)?.phone) || '');
    s.set(`${receiptHTML(bb)}
      <div class="card mt"><label class="field" style="margin:0"><span>📱 Customer ka mobile number - bill seedha bhejo</span>
        <input id="rc-phone" type="tel" inputmode="numeric" maxlength="14" placeholder="98765 43210" value="${esc(phone)}"></label>
        <div class="grid2 mt"><button class="btn green" data-act="rcSendSms">✉️ SMS se bhejo</button><button class="btn green" data-act="rcSendWa">💬 WhatsApp se bhejo</button></div>
        <small class="muted">Number daalo aur dabao - messaging app number aur poore bill ke saath khulegi, bas Send dabana hai.</small></div>
      <div class="grid2 mt">
        <button class="btn" data-act="rcPrint">🖨️ Print / PDF</button>
        <button class="btn" data-act="rcShare">📤 Share</button>
      </div>
      ${bb.status === 'active' && bb.due > 0.009 ? `<div class="card mt"><b>${money(bb.due)} baaki hai</b><div class="chips mt">${['upi', 'cash', 'card'].map(m => `<button class="chip soft" data-act="rcPaid" data-mode="${m}">✔ ${({ upi: 'UPI', cash: 'Cash', card: 'Card' })[m]} se mila</button>`).join('')}</div></div>` : ''}
      ${bb.status === 'active' && isOwner() ? '<button class="btn ghost block mt" data-act="rcCancel">🗑️ Bill cancel karo</button>' : ''}
      <button class="btn primary block mt" data-close>Theek hai</button>`);
  };
  const s = openSheet('', { title: 'Bill ' + b.no, onClose, id: 'receipt' });
  draw(s);
  s.el.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return; const bb = db.bills.find(x => x.id === billId);
    if (el.dataset.act === 'rcSendSms' || el.dataset.act === 'rcSendWa') {
      const inp = s.el.querySelector('#rc-phone'); const digits = inp.value.replace(/\D/g, '').slice(-10);
      if (!/^[6-9]\d{9}$/.test(digits)) { inp.focus(); return toast('10 ank ka sahi mobile number daalo', 'bad'); }
      typedPhone = digits;
      if (bb.customerId) { const c = customerById(bb.customerId); if (c && !c.phone) { c.phone = digits; save(); } }
      if (!bb.customerPhone) { bb.customerPhone = digits; save(); }
      if (el.dataset.act === 'rcSendSms') location.href = sms(digits, receiptText(bb)); else window.open(wa(digits, receiptText(bb)), '_blank');
      return;
    }
    if (el.dataset.act === 'rcPrint') printReceipt(bb);
    if (el.dataset.act === 'rcShare') { try { await navigator.share({ title: 'Bill ' + bb.no, text: receiptText(bb) }); } catch { /* cancelled */ } }
    if (el.dataset.act === 'rcPaid') { S.payBill(billId, el.dataset.mode); toast('Payment likh liya ✔', 'ok'); draw(s); }
    if (el.dataset.act === 'rcCancel') { if (await confirmBox('Ye bill cancel kar dein? Stock wapas aa jayega.', 'Haan, cancel')) { S.cancelBill(billId, 'owner'); toast('Bill cancel ho gaya'); draw(s); } }
  });
  return s;
}
