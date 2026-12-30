// Billing screen: voice -> cart -> checkout (cash / UPI QR / card / udhaar) -> receipt.
import { db, save, uid, money, qtyFmt, itemById, customerById } from '../store.js';
import { parseBill, resolveLines, detectQuery } from '../parser.js';
import { calcBill } from '../calc.js';
import { answerQuery } from '../answers.js';
import * as S from '../service.js';
import { qrSvg, newUpiRef } from '../upi.js';
import { accounts, isUsable, pickAccount, qrLink, describe, defaultAccount } from '../accounts.js';
import { createListener, voiceSupported, VOICE_LANGS } from '../voice.js';
import { $, esc, acts, changes, inputs, openSheet, toast, say, buzz, nav, promptBox, formObj } from '../ui.js';
import { pickItem, pickCustomer, scanBarcode, showReceipt, initials, editCustomerSheet } from './shared.js';

const CK = 'dukaan.cart';
const fresh = () => ({ lines: [], customerId: null, customerDraft: null, discount: null, payHint: null, heard: '', notes: [], pending: [], lastAdded: [] });
export const cart = (() => { try { return { ...fresh(), ...(JSON.parse(localStorage.getItem(CK)) || {}) }; } catch { return fresh(); } })();
const persist = () => { try { localStorage.setItem(CK, JSON.stringify(cart)); } catch { /* ignore */ } };
const reset = () => { Object.assign(cart, fresh()); persist(); };
const customer = () => (cart.customerId ? customerById(cart.customerId) : null);
const gstOf = (l) => (l.itemId && itemById(l.itemId) ? itemById(l.itemId).gst : 0);
const stepOf = (u) => (u === 'kg' || u === 'l' ? 0.5 : 1);
export const calcNow = () => calcBill({ lines: cart.lines.map(l => ({ qty: l.qty, rate: l.rate || 0, gst: gstOf(l) })), discount: cart.discount, shop: db.shop, interState: S.interStateFor(customer()) });

// ---------- voice text -> cart ----------
export function processText(alts) {
  alts = alts.map(a => (a || '').trim()).filter(Boolean);
  if (!alts.length) { toast('Kuch suna nahi - dobara bolo'); return; }
  cart.heard = alts[0]; cart.notes = [];
  const q = detectQuery(alts[0], { customers: db.customers });
  if (q) { const a = answerQuery(q); if (a) { cart.answer = a; persist(); if (db.shop.speak) say(a); return; } }
  cart.answer = '';
  let best = null;
  for (const a of alts) { const p = parseBill(a, { items: db.items, customers: db.customers }); if (!best || p.score > best.score) { best = p; best.text = a; } }
  cart.heard = best.text;
  let touched = false;
  if (best.customerName) {
    touched = true; cart.pending = [];
    if (best.customerMatches.length === 1) { cart.customerId = best.customerMatches[0].id; cart.customerDraft = null; }
    else { cart.customerId = null; cart.customerDraft = { name: best.customerName, phone: '' }; if (best.customerMatches.length > 1) cart.pending = best.customerMatches.map(c => c.id); }
  }
  const resolved = resolveLines(best, { customer: customer() });
  cart.lastAdded = [];
  for (const l of resolved) {
    touched = true;
    const same = cart.lines.find(x => x.itemId && x.itemId === l.itemId && x.rate === l.rate && x.unit === l.unit);
    if (same) { same.qty = Math.round((same.qty + l.qty) * 1000) / 1000; cart.lastAdded.push({ key: same.key, add: l.qty }); }
    else { const nl = { key: uid('k'), ...l, spoken: l.unknown ? l.name : '' }; cart.lines.push(nl); cart.lastAdded.push({ key: nl.key, add: null }); }
  }
  if (best.payment) { cart.payHint = best.payment; touched = true; }
  if (best.discount) { cart.discount = best.discount; touched = true; }
  if (best.leftovers.length) cart.notes = best.leftovers;
  persist();
  if (!touched) { toast('Samajh nahi aaya. Aise bolo: "2 kilo daal, 5 kilo chawal"', 'bad'); return; }
  if (resolved.length && db.shop.speak) {
    const c = calcNow();
    say(`${resolved.map(l => `${qtyFmt(l.qty)} ${({ kg: 'kilo', l: 'litre', pkt: 'packet', pc: 'piece', g: 'gram', ml: 'ml', dz: 'darjan', btl: 'bottle', box: 'box', bag: 'bori' })[l.unit] || l.unit} ${l.name}`).join(', ')}. Kul ${c.total} rupaye.`);
  }
}

// ---------- rendering ----------
function lineHTML(l) {
  const amt = (l.qty || 0) * (l.rate || 0);
  const need = l.rate == null;
  return `<div class="line${need ? ' need' : ''}" data-key="${l.key}">
    <div data-act="lineEdit" data-key="${l.key}" style="cursor:pointer"><div class="nm">${esc(l.name)} ${l.unknown ? '<span class="pill amber">naya item</span>' : ''}</div>
      <div class="sub">${need ? '<b>Rate daalo ✎</b>' : `₹${l.rate} / ${esc(l.unit)}`}${l.warn ? ' · <span class="pill amber">unit check karo</span>' : ''}${l.rateSource === 'customer' ? ' · <span class="pill green">customer rate</span>' : ''}${itemById(l.itemId) && itemById(l.itemId).track !== false && itemById(l.itemId).stock < l.qty ? ' · <span class="pill red">stock kam</span>' : ''}</div></div>
    <div class="amt r">${need ? '—' : money(amt)}</div>
    <div class="stepper"><button data-act="lineMinus" data-key="${l.key}" aria-label="Kam">−</button><span data-act="lineEdit" data-key="${l.key}">${qtyFmt(l.qty)} ${esc(l.unit)}</span><button data-act="linePlus" data-key="${l.key}" aria-label="Zyada">+</button></div>
    <div class="r"><button class="btn sm ghost" data-act="lineDel" data-key="${l.key}" aria-label="Hatao">🗑️</button></div></div>`;
}

export function render() {
  const cust = customer(), draft = cart.customerDraft, st = S.planStatus(), c = calcNow();
  const bal = cust ? S.customerBalance(cust.id) : 0;
  const usual = cust ? S.usualItems(cust.id).filter(u => !cart.lines.some(l => l.itemId === u.itemId)) : [];
  const low = S.lowStock().length;
  const lang = db.shop.voiceLang;
  return `
  ${Number.isFinite(st.limit) && st.left <= 10 ? `<div class="banner ${st.left <= 0 ? 'bad' : 'warn'}">Free plan: is mahine ${st.used}/${st.limit} bills. <a href="#" data-act="goPlan"><b>Pro dekho</b></a></div>` : ''}
  ${low ? `<div class="banner warn" data-act="goLow" style="cursor:pointer">⚠️ ${low} item ka stock kam hai - <b>dekho</b></div>` : ''}
  <div class="card voice">
    ${voiceSupported && !window.isSecureContext ? '<div class="banner bad">Mic sirf HTTPS (ya localhost) par chalta hai. App ko https link se kholo.</div>' : ''}
    ${voiceSupported ? '' : '<div class="banner warn">Is browser mein mic nahi chalta. Android par <b>Chrome</b> kholo. Tab tak neeche likh kar bhi bill ban sakta hai.</div>'}
    <button class="mic" id="mic" aria-label="Dabake bolo" ${voiceSupported ? '' : 'disabled'}>🎙️</button>
    <div id="mic-label"><b>Dabake bolo</b> <small>(ya ek baar tap karke bolo)</small></div>
    <div class="heard ${cart.heard ? '' : 'muted'}" id="heard" ${cart.heard ? 'data-act="editHeard" style="cursor:pointer"' : ''}>${cart.heard ? '“' + esc(cart.heard) + '” <small>✎ galat suna? tap karo</small>' : 'Jaise: “2 kilo daal, 5 kilo chawal, Ramesh ji ke liye”<br><small>Item ka rate bhi bol sakte ho: “2 kilo singhara 40 rupaye kilo”</small>'}</div>
    ${cart.answer ? `<div class="banner ok" style="text-align:left">🗣️ ${esc(cart.answer)}</div>` : ''}
    ${cart.notes.length ? `<div class="banner warn" style="text-align:left">Samajh nahi aaya: <b>${esc(cart.notes.join(', '))}</b></div>` : ''}
    <div class="typebar"><input id="typed" placeholder="ya yahan likho: 2 kilo daal 5 kilo chawal" autocomplete="off" enterkeyhint="send"><button class="btn primary" data-act="typeGo" aria-label="Bhejo">➤</button></div>
    <div class="row gap between mt"><select data-change="vlang" aria-label="Boli" style="max-width:190px;min-height:38px;padding:4px 8px">${VOICE_LANGS.map(([k, n]) => `<option value="${k}" ${k === lang ? 'selected' : ''}>${n}</option>`).join('')}</select>
      ${cart.lastAdded.length ? '<button class="btn sm ghost" data-act="undoVoice">↩️ Pichla undo</button>' : '<span></span>'}</div>
  </div>

  ${cust ? `<div class="card row gap"><div class="avatar">${esc(initials(cust.name))}</div><div class="grow"><b>${esc(cust.name)}</b><br><small>${cust.phone ? esc(cust.phone) : '<a href="#" data-act="custPhone">number daalo</a>'}${bal ? ` · <span class="amt ${bal > 0 ? 'red' : 'green'}">${bal > 0 ? 'udhaar ' : 'advance '}${money(Math.abs(bal))}</span>` : ''}</small></div><button class="btn sm" data-act="pickCust">Badlo</button><button class="btn sm ghost" data-act="clearCust" aria-label="Hatao">✕</button></div>`
      : draft ? `<div class="card"><div class="row gap"><div class="avatar">${esc(initials(draft.name))}</div><div class="grow"><b>${esc(draft.name)}</b> <span class="pill amber">naya customer</span><br><small>Bill ke saath save hoga</small></div><button class="btn sm" data-act="pickCust">Purana chuno</button><button class="btn sm ghost" data-act="clearCust">✕</button></div>
        ${cart.pending.length ? `<div class="mt"><small>Kaun sa ${esc(draft.name.split(' ')[0])}?</small><div class="chips mt">${cart.pending.map(id => `<button class="chip soft" data-act="pickPending" data-id="${id}">${esc(customerById(id).name)}</button>`).join('')}</div></div>` : ''}</div>`
        : '<button class="btn block mb" data-act="pickCust">👤 Customer chuno / naya banao <small>(optional)</small></button>'}

  ${usual.length ? `<div class="sugg">💡 <span>${esc(cust.name.split(' ')[0])} ke usual:</span><div class="scrollx">${usual.map((u, i) => `<button class="chip" data-act="addUsual" data-i="${i}">${esc(u.name)} ${qtyFmt(u.qty)}${esc(u.unit)} ＋</button>`).join('')}</div></div>` : ''}

  <div class="card">
    <div class="row between"><h3>🧾 Bill (${cart.lines.length} item)</h3>${cart.lines.length ? '<button class="btn sm ghost" data-act="clearCart">Saaf karo</button>' : ''}</div>
    ${cart.lines.length ? cart.lines.map(lineHTML).join('') : '<div class="empty">Abhi koi item nahi.<br>Mic dabao ya neeche se item chuno.</div>'}
    <div class="row gap mt"><button class="btn grow" data-act="addItem">➕ Item chuno</button><button class="btn" data-act="scanAdd" aria-label="Barcode scan">📷</button></div>
  </div>

  ${cart.lines.length ? `<div class="card totals">
    <div class="row between"><span>Subtotal</span><span>${money(c.subtotal)}</span></div>
    <div class="row between"><span>Discount <a href="#" data-act="editDiscount">✎</a></span><span>${c.discount ? '−' + money(c.discount) : '—'}</span></div>
    ${c.taxOn && c.tax > 0 ? `<div class="row between muted"><span>Taxable</span><span>${money(c.taxable)}</span></div>
      ${c.igst ? `<div class="row between muted"><span>IGST</span><span>${money(c.igst)}</span></div>` : `<div class="row between muted"><span>CGST</span><span>${money(c.cgst)}</span></div><div class="row between muted"><span>SGST</span><span>${money(c.sgst)}</span></div>`}` : ''}
    ${c.roundOff ? `<div class="row between muted"><span>Round off</span><span>${c.roundOff > 0 ? '+' : ''}${c.roundOff}</span></div>` : ''}
    <div class="row between grand"><span>Kul</span><span>${money(c.total)}</span></div>
  </div>
  <div class="sticky-cta"><button class="btn primary" data-act="checkout">Bill banao · ${money(c.total)} →</button></div>` : ''}`;
}

// ---------- mic ----------
const VOICE_ERR = {
  'no-speech': 'Awaaz nahi aayi - phone mic ke paas rakho, ya neeche likh kar bhejo',
  'empty': 'Kuch samajh nahi aaya - dobara bolo ya neeche likh do',
  'not-allowed': 'Mic ki permission band hai - Chrome ki site settings mein Microphone "Allow" karo',
  'service-not-allowed': 'Mic ki permission band hai - Chrome ki site settings mein Microphone "Allow" karo',
  'audio-capture': 'Mic nahi mil raha - dusra app mic use kar raha hoga',
  'network': 'Voice ke liye internet chahiye - abhi neeche likh kar bhejo',
  'language-not-supported': 'Ye boli is phone par nahi chalti - "Hindi / Hinglish" chuno',
  'start-failed': 'Mic shuru nahi hua - ek baar aur dabao',
};
function voiceError(e) { toast(VOICE_ERR[e] || 'Mic error: ' + e, e === 'no-speech' || e === 'empty' ? '' : 'bad'); }
let listener = null, pressAt = 0;
function getListener() {
  if (listener) return listener;
  listener = createListener({
    lang: db.shop.voiceLang,
    onInterim: (t) => { const h = $('#heard'); if (h) { h.textContent = t; h.className = 'heard live'; } },
    onState: (s) => { const m = $('#mic'); if (m) m.classList.toggle('on', s === 'listening'); const l = $('#mic-label'); if (l) l.innerHTML = s === 'listening' ? '<b>Sun raha hoon… bolo</b> <small>(roko: chhodo / dobara tap)</small>' : '<b>Dabake bolo</b> <small>(ya ek baar tap karke bolo)</small>'; },
    onFinal: (alts) => { processText(alts); nav.rerender(); },
    onError: voiceError,
  });
  return listener;
}
export function mount() {
  const mic = $('#mic'); if (!mic || !voiceSupported) return;
  const L = getListener(); L.setLang(db.shop.voiceLang);
  mic.onpointerdown = (e) => { e.preventDefault(); try { mic.setPointerCapture(e.pointerId); } catch { /* ignore */ } if (L.active) { L.stop(); pressAt = 0; return; } pressAt = Date.now(); buzz(); L.start(); };
  const release = () => { if (L.active && pressAt && Date.now() - pressAt > 500) L.stop(); pressAt = 0; };   // long hold = push-to-talk, quick tap = toggle
  mic.onpointerup = release; mic.onpointercancel = release; mic.onlostpointercapture = release;
  mic.oncontextmenu = (e) => e.preventDefault();
  const typed = $('#typed'); if (typed) typed.onkeydown = (e) => { if (e.key === 'Enter') acts.typeGo(); };
}

// ---------- actions ----------
const byKey = (k) => cart.lines.find(l => l.key === k);
const after = () => { persist(); nav.rerender(); };
Object.assign(acts, {
  editHeard() { const i = $('#typed'); if (!i) return; i.value = cart.heard; i.focus(); i.select(); toast('Theek karke ➤ dabao'); },
  typeGo() { const i = $('#typed'); const v = (i && i.value || '').trim(); if (!v) return toast('Kuch likho ya bolo'); processText([v]); nav.rerender(); },
  undoVoice() { for (const a of cart.lastAdded) { const l = byKey(a.key); if (!l) continue; if (a.add == null) cart.lines = cart.lines.filter(x => x.key !== a.key); else l.qty = Math.round((l.qty - a.add) * 1000) / 1000; } cart.lastAdded = []; cart.heard = ''; cart.notes = []; after(); },
  goPlan() { nav.go('more'); setTimeout(() => acts.openPlan && acts.openPlan(), 50); },
  goLow() { nav.go('items'); },
  pickCust() { pickCustomer({ onPick: (c) => { cart.customerId = c ? c.id : null; cart.customerDraft = null; cart.pending = []; if (c) cart.lines.forEach(l => { const sp = c.rates && l.itemId && c.rates[l.itemId]; if (sp != null && l.rateSource !== 'voice') { l.rate = sp; l.rateSource = 'customer'; } }); after(); } }); },
  clearCust() { cart.customerId = null; cart.customerDraft = null; cart.pending = []; after(); },
  pickPending(el) { cart.customerId = el.dataset.id; cart.customerDraft = null; cart.pending = []; after(); },
  async custPhone() { const v = await promptBox('Mobile number', { type: 'tel', title: 'Customer ka number' }); if (v == null) return; const c = customer(); c.phone = v.replace(/\D/g, '').slice(-10); save(); nav.rerender(); },
  addUsual(el) { const cust = customer(); const u = S.usualItems(cust.id).filter(x => !cart.lines.some(l => l.itemId === x.itemId))[+el.dataset.i]; const it = itemById(u.itemId); const sp = cust.rates && cust.rates[it.id]; cart.lines.push({ key: uid('k'), itemId: it.id, name: it.name, qty: u.qty, unit: it.unit, rate: sp ?? it.price, rateSource: sp != null ? 'customer' : 'master', unknown: false }); after(); },
  linePlus(el) { const l = byKey(el.dataset.key); l.qty = Math.round((l.qty + stepOf(l.unit)) * 1000) / 1000; after(); },
  lineMinus(el) { const l = byKey(el.dataset.key); const n = Math.round((l.qty - stepOf(l.unit)) * 1000) / 1000; if (n <= 0) cart.lines = cart.lines.filter(x => x !== l); else l.qty = n; after(); },
  lineDel(el) { cart.lines = cart.lines.filter(l => l.key !== el.dataset.key); after(); },
  clearCart() { reset(); nav.rerender(); },
  addItem() { pickItem({ onPick: addFromItem }); },
  async scanAdd() { const code = await scanBarcode(); if (!code) return; const it = S.findByBarcode(code); if (it) addFromItem(it); else toast('Ye barcode kisi item se juda nahi - Samaan mein jod do', 'bad'); },
  lineEdit(el) { editLine(el.dataset.key); },
  async editDiscount() {
    const s = openSheet(`<div class="chips mb"><button class="chip ${!cart.discount || cart.discount.type === 'flat' ? 'on' : ''}" data-t="flat">₹ Rupaye</button><button class="chip ${cart.discount?.type === 'pct' ? 'on' : ''}" data-t="pct">% Percent</button></div>
      <label class="field"><span>Discount</span><input id="dv" type="number" inputmode="decimal" value="${cart.discount ? cart.discount.value : ''}" placeholder="0"></label>
      <div class="row gap"><button class="btn ghost grow" id="dno">Hatao</button><button class="btn primary grow" id="dok">Lagao</button></div>`, { title: 'Discount' });
    let t = cart.discount?.type || 'flat';
    s.el.onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { t = b.dataset.t; s.el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); } };
    $('#dno', s.el).onclick = () => { cart.discount = null; s.close(); after(); };
    $('#dok', s.el).onclick = () => { const v = parseFloat($('#dv', s.el).value); cart.discount = v > 0 ? { type: t, value: v } : null; s.close(); after(); };
  },
  checkout() { openCheckout(); },
});
changes.vlang = (el) => { db.shop.voiceLang = el.value; save(); listener && listener.setLang(el.value); };

function addFromItem(it) {
  const cust = customer(); const sp = cust && cust.rates && cust.rates[it.id];
  const same = cart.lines.find(l => l.itemId === it.id);
  if (same) same.qty = Math.round((same.qty + stepOf(it.unit)) * 1000) / 1000;
  else cart.lines.push({ key: uid('k'), itemId: it.id, name: it.name, qty: 1, unit: it.unit, rate: sp ?? it.price, rateSource: sp != null ? 'customer' : 'master', unknown: false });
  after();
}

function editLine(key) {
  const l = byKey(key); if (!l) return;
  const cust = customer();
  const s = openSheet(`<form id="lf"><div class="row between mb"><b class="big">${esc(l.name)}</b><button type="button" class="btn sm" id="lf-pick">${l.unknown ? 'Item se jodo' : 'Item badlo'}</button></div>
    ${l.unknown ? '<p class="banner warn">Ye naya item hai. Bill banate hi Samaan mein save ho jayega, ya "Item se jodo" dabake purane item se mila do - agli baar voice pehchaan lega.</p>' : ''}
    <div class="grid2"><label class="field"><span>Matra (${esc(l.unit)})</span><input name="qty" type="number" inputmode="decimal" step="any" value="${l.qty}"></label>
    <label class="field"><span>Rate ₹ / ${esc(l.unit)}</span><input name="rate" type="number" inputmode="decimal" step="any" value="${l.rate ?? ''}" ${l.rate == null ? 'autofocus' : ''}></label></div>
    ${cust && l.itemId ? `<label class="check"><input type="checkbox" name="remember"> <span>${esc(cust.name)} ke liye ye rate yaad rakho</span></label>` : ''}
    <button class="btn primary block" type="submit">Theek hai</button></form>`, { title: 'Item badlo' });
  $('#lf', s.el).onsubmit = (e) => {
    e.preventDefault(); const f = formObj(e.target);
    l.qty = parseFloat(f.qty) || l.qty; const r = f.rate === '' ? null : parseFloat(f.rate); l.rate = r; l.rateSource = 'manual';
    if (f.remember && cust && l.itemId && r != null) { (cust.rates ||= {})[l.itemId] = r; save(); toast(cust.name + ' ka special rate save', 'ok'); }
    s.close(); after();
  };
  $('#lf-pick', s.el).onclick = () => pickItem({ onPick: (it) => { if (l.unknown && l.spoken) S.learnAlias(it.id, l.spoken); Object.assign(l, { itemId: it.id, name: it.name, unit: it.unit, unknown: false, rate: l.rate ?? it.price, rateSource: 'master' }); s.close(); after(); } });
}

// ---------- checkout ----------
function openCheckout() {
  const c = calcNow(), total = c.total;
  if (cart.lines.some(l => l.rate == null)) return toast('Pehle sab item ka rate daalo', 'bad');
  const cust = customer(), hasCust = !!(cust || cart.customerDraft);
  const ref = newUpiRef(S.nextBillNo());
  const hint = cart.payHint;
  let accId = (defaultAccount() || {}).id || '';
  const usable = accounts().filter(isUsable);
  const s = openSheet(`
    <div class="kpi accent mb"><small>${esc(cust ? cust.name : cart.customerDraft ? cart.customerDraft.name : 'Cash Customer')} · Bill ${esc(S.nextBillNo())}</small><b>${money(total)}</b></div>
    <div class="chips mb"><button class="chip" data-p="cash">💵 Poora Cash</button><button class="chip" data-p="upi">📲 UPI QR</button><button class="chip" data-p="card">💳 Card</button><button class="chip" data-p="later">${hasCust ? '📒 Udhaar' : '⏳ Baad mein (QR)'}</button></div>
    <div class="grid2" style="grid-template-columns:repeat(3,1fr)"><label class="field"><span>Cash</span><input id="p-cash" type="number" inputmode="decimal" min="0" placeholder="0"></label><label class="field"><span>UPI</span><input id="p-upi" type="number" inputmode="decimal" min="0" placeholder="0"></label><label class="field"><span>Card</span><input id="p-card" type="number" inputmode="decimal" min="0" placeholder="0"></label></div>
    <div id="p-msg" class="banner"></div>${usable.length > 1 ? `<label class="field"><span>Kis account mein paisa aaye?</span><select id="p-acc">${usable.map(a => `<option value="${a.id}" ${a.id === accId ? 'selected' : ''}>${esc(a.label)} - ${esc(describe(a))}</option>`).join('')}</select></label>` : ''}<div id="p-qr"></div>
    <button class="btn green block" id="p-save" style="min-height:56px;font-size:1.1rem">✔ Bill save karo</button>`, { title: 'Payment' });
  const inp = { cash: $('#p-cash', s.el), upi: $('#p-upi', s.el), card: $('#p-card', s.el) };
  const val = (k) => Math.max(parseFloat(inp[k].value) || 0, 0);
  const setAll = (cash, upi, card) => { inp.cash.value = cash || ''; inp.upi.value = upi || ''; inp.card.value = card || ''; update(); };
  function update() {
    const paid = val('cash') + val('upi') + val('card'), due = Math.max(Math.round((total - paid) * 100) / 100, 0), change = Math.max(paid - total, 0);
    const msg = $('#p-msg', s.el);
    if (change > 0) { msg.className = 'banner ok'; msg.textContent = `Wapas dena: ${money(change)}`; }
    else if (due > 0) { msg.className = 'banner warn'; msg.innerHTML = hasCust ? `📒 ${money(due)} <b>${esc(cust ? cust.name : cart.customerDraft.name)}</b> ke khate mein jayega` : `⏳ ${money(due)} baaki - bill par QR chhapega, baad mein pay karega${pickAccount(accId) ? '' : '<br><b>Bank / UPI account abhi set nahi hai (Aur → Bank / UPI accounts)</b>'}`; }
    else { msg.className = 'banner ok'; msg.textContent = '✔ Poora paisa mil gaya'; }
    const qr = $('#p-qr', s.el), u = val('upi');
    if (u > 0) {
      const acc = pickAccount(accId);
      if (acc) { const link = qrLink(acc, { amount: Math.min(u, total), note: 'Bill ' + S.nextBillNo(), ref }); qr.innerHTML = `<div class="qrbox">${qrSvg(link)}</div><p class="c muted">Customer se ${money(Math.min(u, total))} scan karwao.<br>Ye QR sirf <b>is bill</b> ka hai (amount fixed).</p>`; }
      else qr.innerHTML = '<div class="banner bad">Bank / UPI account nahi jura. <a href="#" data-act="goSettingsFromSheet"><b>Account jodo</b></a></div>';
    } else qr.innerHTML = '';
    $('#p-save', s.el).textContent = u > 0 ? '✔ UPI mil gaya - bill save karo' : '✔ Bill save karo';
  }
  const preset = {
    cash: () => setAll(total, 0, 0), upi: () => setAll(0, total, 0), card: () => setAll(0, 0, total),
    later: () => { setAll(0, 0, 0); },
  };
  s.el.onclick = (e) => {
    const b = e.target.closest('[data-p]'); if (b) { s.el.querySelectorAll('[data-p]').forEach(x => x.classList.toggle('on', x === b)); preset[b.dataset.p](); }
    if (e.target.closest('[data-act="goSettingsFromSheet"]')) { s.close(); nav.go('more'); setTimeout(() => acts.openAccounts && acts.openAccounts(), 60); }
  };
  Object.values(inp).forEach(i => { i.oninput = update; });
  const sel = $('#p-acc', s.el); if (sel) sel.onchange = () => { accId = sel.value; update(); };
  const start = hint === 'credit' ? 'later' : (['upi', 'card', 'cash'].includes(hint) ? hint : 'cash');
  $(`[data-p="${start}"]`, s.el).click();
  $('#p-save', s.el).onclick = () => {
    try {
      const payments = [{ mode: 'upi', amount: val('upi') }, { mode: 'card', amount: val('card') }, { mode: 'cash', amount: val('cash') }].filter(p => p.amount > 0);
      const bill = S.createBill({ lines: cart.lines.map(l => ({ itemId: l.itemId, name: l.name, qty: l.qty, unit: l.unit, rate: l.rate })), customerId: cart.customerId, customerDraft: cart.customerDraft, discount: cart.discount, payments, upiRef: ref, accountId: (pickAccount(accId) || {}).id || '' });
      reset(); s.close(); showReceipt(bill.id, { onClose: () => nav.rerender() }); nav.rerender();
      if (db.shop.speak) say(bill.due > 0.009 ? `Bill ban gaya. ${bill.due} rupaye baaki.` : 'Bill ban gaya. Dhanyavaad.');
    } catch (err) { toast(err.message, 'bad'); }
  };
}
