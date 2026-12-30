// "Aur" menu: purchases, suppliers, expenses, bill history, settings, staff/PIN, backup, plan, help.
import { db, save, flush, uid, hashPin, money, qtyFmt, fmtDate, fmtTime, isOwner, itemById, supplierById, exportJSON, importJSON, PLANS, currentUser, dayKey } from '../store.js';
import { parseBill, convertQty } from '../parser.js';
import * as S from '../service.js';
import { validVpa } from '../upi.js';
import { accounts, saveAccount, defaultAccount, describe } from '../accounts.js';
import './accounts.js';
import { LANGS } from '../i18n.js';
import { createListener, voiceSupported, VOICE_LANGS } from '../voice.js';
import { backupNow, restoreFromCloud, ensureKey, backupConfigured } from '../sync.js';
import { $, esc, acts, openSheet, toast, confirmBox, promptBox, nav, formObj, wa, closeAllSheets } from '../ui.js';
import { pickItem, showReceipt } from './shared.js';

const MENU = [
  ['openPurchase', '🛒', 'Kharid - maal aaya', 'Stock badhao, kharid rate update', true],
  ['openSuppliers', '🚚', 'Suppliers', 'Kisko kitna dena hai', true],
  ['openExpenses', '💸', 'Kharche', 'Bijli, kiraya, salary…', true],
  ['openHistory', '🧾', 'Purane bills', 'Dhundo, dobara bhejo, cancel', false],
  ['openSettings', '⚙️', 'Dukaan settings', 'Naam, GSTIN, UPI ID, GST, printer', true],
  ['openUsers', '👥', 'Staff aur PIN', 'Naukar ke liye alag login', true],
  ['openAccounts', '🏦', 'Bank / UPI accounts', 'QR ka paisa kis account mein', true],
  ['openBackup', '☁️', 'Backup / Restore', 'Data surakshit rakho', true],
  ['openPlan', '⭐', 'Plan', '', true],
  ['openHelp', '❓', 'Kaise bolein?', 'Voice ke example', false],
];
export function render() {
  const own = isOwner();
  return `<div class="title">☰ Aur</div><div class="card list">${MENU.filter(m => own || !m[4]).map(([a, ic, t, d]) => `<div class="li" data-act="${a}"><div class="avatar">${ic}</div><div class="grow"><div class="nm">${t}</div>${d ? `<small>${d}</small>` : `<small>${a === 'openPlan' ? (PLANS[db.shop.plan]?.name || 'Free') + ' plan' : ''}</small>`}</div><span class="muted">›</span></div>`).join('')}</div>
  <p class="muted c">Dukaan Bill · data aapke phone mein hi rehta hai</p>
  <p class="muted c"><small>Version 4 · bank accounts + bhasha + bill bhejna</small></p>`;
}

// ================= Purchases =================
acts.openPurchase = () => {
  const st = { supplierId: '', lines: [], paid: '' };
  const s = openSheet('', { title: '🛒 Kharid (maal aaya)', wide: true });
  let L = null;
  const total = () => Math.round(st.lines.reduce((a, l) => a + (+l.qty || 0) * (+l.cost || 0), 0) * 100) / 100;
  const draw = () => {
    s.set(`<label class="field"><span>Supplier</span><div class="row gap"><select id="pu-sup"><option value="">- chuno (optional) -</option>${db.suppliers.map(x => `<option value="${x.id}" ${x.id === st.supplierId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select><button class="btn" id="pu-newsup">➕</button></div></label>
      <div class="typebar"><input id="pu-text" placeholder='bolo/likho: "50 kilo daal 105 rupaye kilo"'>${voiceSupported ? '<button class="btn" id="pu-mic">🎙️</button>' : ''}<button class="btn primary" id="pu-go">➤</button></div>
      <div class="list mt">${st.lines.length ? st.lines.map((l, i) => `<div class="li" style="cursor:default"><div class="grow"><div class="nm">${esc(l.name)}</div><small>${esc(l.unit)}${itemById(l.itemId)?.cost ? ` · pichla kharid ₹${itemById(l.itemId).cost}` : ''}</small></div>
        <input style="width:78px" type="number" step="any" data-f="qty" data-i="${i}" value="${l.qty}" aria-label="Matra"><input style="width:84px" type="number" step="any" data-f="cost" data-i="${i}" value="${l.cost}" aria-label="Rate"><button class="btn sm ghost" data-del="${i}">🗑️</button></div>`).join('') : '<div class="empty">Item jodo: bolo, likho ya neeche se chuno</div>'}</div>
      <button class="btn block mt" id="pu-add">➕ Item chuno</button>
      <div class="card mt"><div class="row between"><b>Kul kharid</b><b id="pu-total">${money(total())}</b></div><label class="field mt"><span>Abhi kitna diya? (₹)</span><input id="pu-paid" type="number" inputmode="decimal" value="${st.paid}"></label></div>
      <button class="btn green block" id="pu-save" style="min-height:54px">✔ Stock mein jodo</button>`);
    wire();
  };
  const addParsed = (text) => {
    const p = parseBill(text, { items: db.items });
    let n = 0;
    for (const pl of p.lines) if (pl.item) { const q = convertQty(pl.qty, pl.unit, pl.item.unit).qty; st.lines.push({ itemId: pl.item.id, name: pl.item.name, unit: pl.item.unit, qty: q, cost: pl.rate ?? pl.item.cost ?? 0 }); n++; }
    if (!n) toast('Samajh nahi aaya - item ka naam Samaan mein hona chahiye', 'bad'); draw();
  };
  const wire = () => {
    $('#pu-sup', s.el).onchange = (e) => { st.supplierId = e.target.value; };
    $('#pu-newsup', s.el).onclick = async () => { const n = await promptBox('Supplier ka naam', { title: 'Naya supplier' }); if (n && n.trim()) { const sp = S.addSupplier({ name: n }); st.supplierId = sp.id; draw(); } };
    $('#pu-go', s.el).onclick = () => { const v = $('#pu-text', s.el).value.trim(); if (v) addParsed(v); };
    $('#pu-text', s.el).onkeydown = (e) => { if (e.key === 'Enter') $('#pu-go', s.el).click(); };
    const mic = $('#pu-mic', s.el);
    if (mic) { L ||= createListener({ lang: db.shop.voiceLang, onInterim: (t) => { const i = $('#pu-text', s.el); if (i) i.value = t; }, onFinal: (alts) => { if (alts[0]) addParsed(alts[0]); }, onState: (x) => { const m = $('#pu-mic', s.el); if (m) m.textContent = x === 'listening' ? '⏹️' : '🎙️'; }, onError: (e) => toast('Mic error: ' + e, 'bad') }); mic.onclick = () => (L.active ? L.stop() : L.start()); }
    s.el.querySelectorAll('input[data-f]').forEach(inp => { inp.oninput = () => { st.lines[+inp.dataset.i][inp.dataset.f] = parseFloat(inp.value) || 0; $('#pu-total', s.el).textContent = money(total()); }; });
    s.el.querySelectorAll('[data-del]').forEach(b => { b.onclick = () => { st.lines.splice(+b.dataset.del, 1); draw(); }; });
    $('#pu-add', s.el).onclick = () => pickItem({ onPick: (it) => { st.lines.push({ itemId: it.id, name: it.name, unit: it.unit, qty: 1, cost: it.cost || 0 }); draw(); } });
    $('#pu-paid', s.el).oninput = (e) => { st.paid = e.target.value; };
    $('#pu-save', s.el).onclick = () => {
      try {
        const p = S.createPurchase({ supplierId: st.supplierId || null, lines: st.lines, paid: parseFloat(st.paid) || 0 });
        const weak = p.lines.map(l => ({ l, it: itemById(l.itemId) })).filter(x => x.it && x.it.price < x.l.cost * 1.05);
        s.set(`<div class="banner ok">✔ Stock jud gaya. Kul ${money(p.total)}${p.total - p.paid > 0 && p.supplierId ? ` · ${money(p.total - p.paid)} supplier ko dena baaki` : ''}</div>
          ${weak.length ? `<div class="card"><h3>💡 Rate badhana chahiye?</h3>${weak.map(({ l, it }) => `<div class="li" style="cursor:default"><div class="grow"><div class="nm">${esc(it.name)}</div><small>kharid ₹${l.cost} · bechne ka ₹${it.price}</small></div><button class="btn sm primary" data-up="${it.id}" data-p="${S.suggestSellPrice(l.cost)}">₹${S.suggestSellPrice(l.cost)} karo</button></div>`).join('')}</div>` : ''}
          <button class="btn block" data-close>Theek hai</button>`);
        s.el.querySelectorAll('[data-up]').forEach(b => { b.onclick = () => { itemById(b.dataset.up).price = +b.dataset.p; save(); b.textContent = '✔ ho gaya'; b.disabled = true; }; });
      } catch (err) { toast(err.message, 'bad'); }
    };
  };
  draw();
};

// ================= Suppliers =================
acts.openSuppliers = () => {
  const s = openSheet('', { title: '🚚 Suppliers', wide: true });
  const draw = () => {
    s.set(`<div class="list">${db.suppliers.length ? db.suppliers.map(x => { const b = S.supplierBalance(x.id); return `<div class="li" data-id="${x.id}"><div class="avatar">${esc(x.name[0])}</div><div class="grow"><div class="nm">${esc(x.name)}</div><small>${esc(x.phone || 'number nahi')}</small></div>${b ? `<span class="amt ${b > 0 ? 'red' : 'green'}">${money(Math.abs(b))}<br><small>${b > 0 ? 'dena hai' : 'advance'}</small></span>` : ''}</div>`; }).join('') : '<div class="empty">Koi supplier nahi</div>'}</div><button class="btn primary block mt" data-new>➕ Naya supplier</button>`);
  };
  draw();
  s.el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-new]')) {
      const f = openSheet(`<form id="sf"><label class="field"><span>Naam</span><input name="name" required></label><label class="field"><span>Mobile</span><input name="phone" inputmode="tel"></label><button class="btn primary block">Save</button></form>`, { title: 'Naya supplier' });
      $('#sf', f.el).onsubmit = (ev) => { ev.preventDefault(); const d = formObj(ev.target); S.addSupplier(d); f.close(); draw(); };
    }
    const li = e.target.closest('.li[data-id]'); if (li) supplierDetail(li.dataset.id, draw);
  });
};
function supplierDetail(id, done) {
  const sp = supplierById(id);
  const s = openSheet('', { title: sp.name });
  const draw = () => {
    const b = S.supplierBalance(id), led = db.supLedger.filter(e => e.supplierId === id).sort((a, z) => z.ts - a.ts).slice(0, 40);
    s.set(`<div class="kpi ${b > 0 ? '' : 'accent'} mb"><small>${b > 0 ? 'Supplier ko dena hai' : 'Hisaab saaf'}</small><b class="${b > 0 ? 'amt red' : ''}">${money(Math.abs(b))}</b></div>
      <div class="grid2 mb"><button class="btn green" data-pay>💰 Payment di</button>${sp.phone ? `<a class="btn" target="_blank" rel="noopener" href="${wa(sp.phone, 'Namaste')}">💬 WhatsApp</a>` : '<span></span>'}</div>
      <div class="list">${led.map(e => `<div class="li" style="cursor:default"><div class="grow"><div class="nm">${e.type === 'purchase' ? '🛒 Kharid ' : '💰 '}${esc(e.note)}</div><small>${fmtDate(e.ts)}</small></div><span class="amt ${e.amount > 0 ? 'red' : 'green'}">${e.amount > 0 ? '+' : '−'}${money(Math.abs(e.amount))}</span></div>`).join('') || '<div class="empty">Koi len-den nahi</div>'}</div>`);
  };
  draw();
  s.el.addEventListener('click', async (e) => { if (e.target.closest('[data-pay]')) { const v = await promptBox('Kitna diya? (₹)', { type: 'number', value: Math.max(S.supplierBalance(id), 0) || '' }); const n = parseFloat(v); if (n > 0) { S.paySupplier(id, n); draw(); done && done(); } } });
}

// ================= Expenses =================
const CATS = ['Kiraya', 'Bijli', 'Salary', 'Chai-Naashta', 'Transport', 'Packing', 'Repair', 'Other'];
acts.openExpenses = () => {
  const s = openSheet('', { title: '💸 Kharche', wide: true });
  let cat = 'Other';
  const draw = () => {
    const since = Date.now() - 30 * 864e5, list = db.expenses.filter(e => e.ts >= since).sort((a, b) => b.ts - a.ts);
    s.set(`<form id="ef"><div class="chips mb">${CATS.map(c => `<button type="button" class="chip ${c === cat ? 'on' : ''}" data-c="${c}">${c}</button>`).join('')}</div>
      <div class="grid2"><label class="field"><span>Kitna ₹</span><input name="amount" type="number" inputmode="decimal" required></label><label class="field"><span>Note</span><input name="note"></label></div><button class="btn primary block">➕ Kharcha likho</button></form>
      <h3 class="mt2 mb">Pichle 30 din: ${money(list.reduce((a, e) => a + e.amount, 0))}</h3><div class="list">${list.map(e => `<div class="li" style="cursor:default"><div class="grow"><div class="nm">${esc(e.category)}</div><small>${fmtDate(e.ts)} ${esc(e.note || '')}</small></div><span class="amt">${money(e.amount)}</span>${isOwner() ? `<button class="btn sm ghost" data-del="${e.id}">🗑️</button>` : ''}</div>`).join('') || '<div class="empty">Koi kharcha nahi</div>'}</div>`);
    $('#ef', s.el).onsubmit = (ev) => { ev.preventDefault(); const f = formObj(ev.target); try { S.addExpense({ category: cat, amount: f.amount, note: f.note }); toast('Likh liya', 'ok'); draw(); } catch (err) { toast(err.message, 'bad'); } };
  };
  draw();
  s.el.addEventListener('click', (e) => {
    const c = e.target.closest('[data-c]'); if (c) { cat = c.dataset.c; s.el.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === c)); }
    const d = e.target.closest('[data-del]'); if (d) { db.expenses = db.expenses.filter(x => x.id !== d.dataset.del); save(); draw(); }
  });
};

// ================= History =================
acts.openHistory = () => {
  const s = openSheet(`<input id="hs-q" placeholder="Bill number ya naam" class="mb"><div class="list" id="hs-list"></div>`, { title: '🧾 Purane bills', wide: true });
  const draw = () => {
    const t = $('#hs-q', s.el).value.trim().toLowerCase();
    const r = db.bills.slice().reverse().filter(b => !t || b.no.toLowerCase().includes(t) || b.customerName.toLowerCase().includes(t)).slice(0, 100);
    $('#hs-list', s.el).innerHTML = r.map(b => `<div class="li" data-id="${b.id}"><div class="grow"><div class="nm">${esc(b.no)} · ${esc(b.customerName)}</div><small>${fmtDate(b.ts)} ${fmtTime(b.ts)} · ${esc(b.userName || '')}</small></div><div class="r"><div class="amt" ${b.status === 'cancelled' ? 'style="text-decoration:line-through"' : ''}>${money(b.calc.total)}</div>${b.status === 'cancelled' ? '<span class="pill red">cancel</span>' : b.due > 0.009 ? `<span class="pill amber">baaki ${money(b.due)}</span>` : ''}</div></div>`).join('') || '<div class="empty">Koi bill nahi</div>';
  };
  draw(); $('#hs-q', s.el).oninput = draw;
  $('#hs-list', s.el).onclick = (e) => { const li = e.target.closest('.li'); if (li) showReceipt(li.dataset.id, { onClose: draw }); };
};

// ================= Settings =================
const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/;
acts.openSettings = () => {
  const sh = db.shop;
  const s = openSheet(`<form id="st">
    <label class="field"><span>Dukaan ka naam *</span><input name="name" value="${esc(sh.name)}" required></label>
    <div class="grid2"><label class="field"><span>Malik ka naam</span><input name="owner" value="${esc(sh.owner)}"></label><label class="field"><span>Phone</span><input name="phone" inputmode="tel" value="${esc(sh.phone)}"></label></div>
    <label class="field"><span>Address</span><input name="address" value="${esc(sh.address)}"></label>
    ${accounts().length ? `<button type="button" class="btn block mb" data-act="openAccounts">🏦 Bank / UPI accounts (${esc((defaultAccount() || {}).label || 'adhura')})</button>` : `<label class="field"><span>UPI ID (QR ke liye) - jaise shop@upi</span><input name="upi" autocapitalize="off" placeholder="9876543210@ybl"></label><button type="button" class="btn block mb" data-act="openAccounts">🏦 Bank account bhi jodo</button>`}
    <h3 class="mt mb">GST</h3>
    <label class="field"><span>Aap kaun se dealer ho?</span><select name="gstMode"><option value="regular" ${sh.gstMode === 'regular' ? 'selected' : ''}>GST registered (Tax Invoice)</option><option value="composition" ${sh.gstMode === 'composition' ? 'selected' : ''}>Composition dealer (Bill of Supply)</option><option value="none" ${sh.gstMode === 'none' ? 'selected' : ''}>GST nahi hai (simple bill)</option></select></label>
    <label class="field"><span>GSTIN (15 akshar)</span><input name="gstin" value="${esc(sh.gstin)}" maxlength="15" style="text-transform:uppercase"></label>
    <div class="check"><input type="checkbox" name="inc" id="st-inc" ${sh.priceIncludesGst ? 'checked' : ''}><label for="st-inc">Item ke rate mein GST pehle se shamil hai (kirana mein aam taur par haan)</label></div>
    <h3 class="mt mb">Bill aur voice</h3>
    <div class="grid2"><label class="field"><span>Bill series</span><input name="billPrefix" value="${esc(sh.billPrefix)}" maxlength="6"></label><label class="field"><span>Printer paper</span><select name="paper"><option value="80" ${sh.paper === '80' ? 'selected' : ''}>80mm</option><option value="58" ${sh.paper === '58' ? 'selected' : ''}>58mm</option></select></label></div>
    <label class="field"><span>Bill ke neeche likha</span><input name="footer" value="${esc(sh.footer)}"></label>
    <label class="field"><span>App ki bhasha (screen par likha hua)</span><select name="uiLang">${LANGS.map(l => `<option value="${l.code}" ${l.code === (sh.uiLang || 'hinglish') ? 'selected' : ''}>${l.name}</option>`).join('')}</select></label>
    <label class="field"><span>Boli (voice)</span><select name="voiceLang">${VOICE_LANGS.map(([k, n]) => `<option value="${k}" ${k === sh.voiceLang ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <div class="check"><input type="checkbox" name="speak" id="st-sp" ${sh.speak ? 'checked' : ''}><label for="st-sp">Bill ka total bolkar sunao (shor mein confirm karne ke liye)</label></div>
    <button class="btn primary block" type="submit">Save karo</button></form>`, { title: '⚙️ Dukaan settings', wide: true });
  $('#st', s.el).onsubmit = (e) => {
    e.preventDefault(); const f = formObj(e.target);
    const gstin = f.gstin.trim().toUpperCase();
    if (f.gstMode === 'regular' && gstin && !GSTIN_RE.test(gstin)) return toast('GSTIN ka format galat lag raha hai', 'bad');
    if (f.upi && f.upi.trim() && !validVpa(f.upi)) return toast('UPI ID sahi nahi (jaise name@bank)', 'bad');
    Object.assign(db.shop, { name: f.name.trim() || 'Meri Dukaan', owner: f.owner, phone: f.phone, address: f.address, gstMode: f.gstMode, gstin, stateCode: gstin.slice(0, 2), priceIncludesGst: !!f.inc, billPrefix: f.billPrefix.trim() || 'B', paper: f.paper, footer: f.footer, voiceLang: f.voiceLang, uiLang: f.uiLang || 'hinglish', speak: !!f.speak, setupDone: true });
    if (f.upi && f.upi.trim()) saveAccount({ type: 'vpa', label: 'UPI', vpa: f.upi, showOnBill: false });
    save(); s.close(); toast('Settings save ho gayi', 'ok'); nav.rerender(); document.dispatchEvent(new Event('shop-changed'));
  };
};

// ================= Staff & PIN =================
acts.openUsers = () => {
  const s = openSheet('', { title: '👥 Staff aur PIN', wide: true });
  const draw = () => {
    s.set(`<p class="muted">Malik ka PIN lagao to app khulte hi PIN maangega. Naukar ko alag PIN do - wo sirf bill, khata aur samaan dekh payega (report, settings, kharid rate nahi).</p>
      <div class="list">${db.users.map(u => `<div class="li" style="cursor:default"><div class="avatar">${esc(u.name[0])}</div><div class="grow"><div class="nm">${esc(u.name)} <span class="pill ${u.role === 'owner' ? 'green' : ''}">${u.role === 'owner' ? 'malik' : 'staff'}</span></div><small>${u.pin ? 'PIN laga hai' : 'PIN nahi'}</small></div><button class="btn sm" data-pin="${u.id}">PIN</button>${u.role !== 'owner' ? `<button class="btn sm ghost" data-del="${u.id}">🗑️</button>` : ''}</div>`).join('')}</div>
      <button class="btn primary block mt" data-new>➕ Naya staff</button>`);
  };
  draw();
  s.el.addEventListener('click', async (e) => {
    const p = e.target.closest('[data-pin]');
    if (p) { const u = db.users.find(x => x.id === p.dataset.pin); const v = await promptBox('Naya PIN (4 ank) - khaali = PIN hatao', { type: 'number', title: u.name + ' ka PIN' }); if (v === null) return; if (v && !/^\d{4}$/.test(v)) return toast('PIN 4 ank ka hona chahiye', 'bad'); u.pin = v ? await hashPin(v) : ''; save(); toast(v ? 'PIN set' : 'PIN hata diya', 'ok'); draw(); }
    const d = e.target.closest('[data-del]'); if (d && await confirmBox('Is staff ko hata dein?')) { db.users = db.users.filter(x => x.id !== d.dataset.del); save(); draw(); }
    if (e.target.closest('[data-new]')) { const n = await promptBox('Staff ka naam', { title: 'Naya staff' }); if (!n || !n.trim()) return; const v = await promptBox('Uska PIN (4 ank)', { type: 'number' }); if (!/^\d{4}$/.test(v || '')) return toast('PIN 4 ank ka hona chahiye', 'bad'); db.users.push({ id: uid('u'), name: n.trim(), role: 'staff', pin: await hashPin(v) }); save(); draw(); }
  });
};

// ================= Backup =================
acts.openBackup = () => {
  const sh = db.shop;
  const s = openSheet('', { title: '☁️ Backup / Restore', wide: true });
  const draw = () => {
    s.set(`<div class="banner ${db.meta.lastBackup ? 'ok' : 'warn'}">${db.meta.lastBackup ? 'Aakhri cloud backup: ' + fmtDate(db.meta.lastBackup) + ' ' + fmtTime(db.meta.lastBackup) : 'Abhi tak cloud backup nahi hua'}</div>
      <div class="card"><h3>📁 File mein backup</h3><p class="muted">Phone kho jaye to bhi data wapas aa sakta hai. Haftey mein ek baar zaroor lo.</p><div class="grid2"><button class="btn primary" data-a="export">⬇️ Backup file lo</button><label class="btn" style="margin:0">⬆️ File se wapas lao<input type="file" accept="application/json,.json" data-a="import" hidden></label></div></div>
      <div class="card"><h3>☁️ Cloud backup (apna server)</h3><p class="muted">Server chalane ke liye README dekho (<code>node server.js</code>). Internet na ho to backup ruka rehta hai, net aate hi chala jata hai.</p>
        <label class="field"><span>Server address (khaali = yahi server)</span><input id="bk-url" value="${esc(sh.backupUrl)}" placeholder="https://meri-dukaan.example.com"></label>
        <label class="field"><span>Dukaan ki secret key</span><div class="row gap"><input id="bk-key" value="${esc(sh.backupKey)}" placeholder="banao ya purani daalo"><button class="btn" data-a="gen">Banao</button></div></label>
        <div class="check"><input type="checkbox" id="bk-auto" ${sh.autoBackup ? 'checked' : ''}><label for="bk-auto">Har badlav ke baad apne aap backup</label></div>
        <div class="grid2"><button class="btn green" data-a="up">☁️ Abhi backup</button><button class="btn" data-a="down">⬇️ Cloud se wapas</button></div></div>
      <button class="btn danger block" data-a="wipe">⚠️ Poora data mita do</button>`);
  };
  draw();
  const saveCfg = () => { sh.backupUrl = $('#bk-url', s.el).value.trim(); sh.backupKey = $('#bk-key', s.el).value.trim(); sh.autoBackup = $('#bk-auto', s.el).checked; save(); };
  s.el.addEventListener('change', (e) => {
    if (e.target.dataset.a === 'import') {
      const f = e.target.files[0]; if (!f) return; const rd = new FileReader();
      rd.onload = async () => { if (await confirmBox('Maujooda data hat kar is file ka data aa jayega. Pakka?', 'Haan, wapas lao')) { try { importJSON(rd.result); toast('Data wapas aa gaya', 'ok'); closeAllSheets(); nav.rerender(); document.dispatchEvent(new Event('shop-changed')); } catch (err) { toast(err.message, 'bad'); } } };
      rd.readAsText(f);
    }
  });
  s.el.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]'); if (!a) return;
    const act = a.dataset.a;
    if (act === 'export') { const url = URL.createObjectURL(new Blob([exportJSON()], { type: 'application/json' })); const l = document.createElement('a'); l.href = url; l.download = `dukaan-backup-${dayKey(Date.now())}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); }
    if (act === 'gen') { sh.backupKey = ''; ensureKey(); $('#bk-key', s.el).value = sh.backupKey; toast('Key ban gayi - kahin likh kar rakh lo!'); }
    if (act === 'up') { saveCfg(); try { if (!backupConfigured()) throw new Error('Pehle key banao'); await backupNow(); toast('Cloud backup ho gaya ✔', 'ok'); draw(); } catch (err) { toast(err.message === 'Failed to fetch' ? 'Server nahi mila / internet nahi' : err.message, 'bad'); } }
    if (act === 'down') { saveCfg(); if (await confirmBox('Cloud ka data aayega aur yahan ka data badal jayega. Pakka?', 'Haan')) { try { await restoreFromCloud(); toast('Wapas aa gaya ✔', 'ok'); closeAllSheets(); nav.rerender(); document.dispatchEvent(new Event('shop-changed')); } catch (err) { toast(err.message === 'Failed to fetch' ? 'Server nahi mila / internet nahi' : err.message, 'bad'); } } }
    if (act === 'wipe') { if (await confirmBox('SAB kuch mit jayega - bills, khata, items. Pehle backup le lo. Pakka?', 'Haan, mita do')) { localStorage.clear(); location.reload(); } }
  });
};

// ================= Plan =================
acts.openPlan = () => {
  const st = S.planStatus();
  const s = openSheet(`<div class="kpi accent mb"><small>Aapka plan</small><b>${esc(st.plan.name)}</b></div>
    ${Number.isFinite(st.limit) ? `<div class="card"><div class="row between"><span>Is mahine ke bills</span><b>${st.used} / ${st.limit}</b></div><div class="meter mt"><i style="width:${Math.min(100, st.used / st.limit * 100)}%"></i></div></div>` : '<div class="banner ok">Unlimited bills ✔</div>'}
    <div class="card"><h3>Free</h3><p class="muted">50 bills / mahina. Voice, GST, UPI QR, khata sab milta hai.</p><h3 class="mt">Pro</h3><p class="muted">Unlimited bills, multi-staff, cloud backup, priority support.</p></div>
    <label class="field"><span>Pro code (dukaandaar ko aapse milega)</span><input id="pl-code" value="${esc(db.shop.planCode)}" placeholder="PRO-XXXX" autocapitalize="characters"></label>
    <button class="btn primary block" id="pl-ok">Code lagao</button>
    ${db.shop.plan === 'pro' ? '<button class="btn ghost block mt" id="pl-free">Free par wapas</button>' : ''}`, { title: '⭐ Plan' });
  $('#pl-ok', s.el).onclick = () => { const c = $('#pl-code', s.el).value.trim().toUpperCase(); if (/^PRO-[A-Z0-9]{4,}$/.test(c)) { db.shop.plan = 'pro'; db.shop.planCode = c; save(); toast('Pro chalu ✔', 'ok'); s.close(); nav.rerender(); } else toast('Code galat hai', 'bad'); };
  const f = $('#pl-free', s.el); if (f) f.onclick = () => { db.shop.plan = 'free'; save(); s.close(); nav.rerender(); };
};

// ================= Help =================
acts.openHelp = () => openSheet(`
  <p class="big">Mic dabake (ya tap karke) aise bolo:</p>
  <div class="card"><b>Bill:</b><br>“2 kilo daal, 5 kilo chawal”<br>“do kilo daal aur paanch kilo chawal, Ramesh ji ke liye”<br>“dhai sau gram cheeni, aadha kilo namak”<br>“ek packet maggi 14 rupaye, ek litre tel udhaar”</div>
  <div class="card"><b>Rate bolna ho to:</b><br>“2 kilo daal 130 rupaye kilo”<br>“20 rupaye ki chai patti” (rate se apne aap matra nikalega)</div>
  <div class="card"><b>Customer / udhaar / discount:</b><br>“Sharma ji ko 1 litre tel udhaar”<br>“Gupta ji ke khate mein 5 kilo aata”<br>“10 percent discount”, “20 rupaye kam”<br>“upi”, “cash”, “card” bolo to wahi payment chunega</div>
  <div class="card"><b>Sawaal poochho:</b><br>“aaj kitni bikri hui?” · “is mahine ka munafa?”<br>“Sharma ji ka kitna udhaar hai?” · “kaunsa stock kam hai?”<br>“daal ka stock kitna hai?”</div>
  <div class="card"><b>Tips:</b> Dukaan mein shor ho to phone paas rakho, mic dabake bolo, aur bolne ke baad screen par check kar lo. Galat suna ho to item par tap karke theek karo.</div>
  <p class="muted">Voice ke liye Chrome (Android) sabse achha chalta hai aur internet chahiye. Internet na ho to likh kar bolo - baaki sab offline chalta hai.</p>`, { title: '❓ Kaise bolein?', wide: true });
