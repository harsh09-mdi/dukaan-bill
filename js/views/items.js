// Samaan: item master, stock, low-stock alerts, reorder messages, price suggestion, barcode, photo.
import { db, save, money, qtyFmt, isOwner } from '../store.js';
import * as S from '../service.js';
import { GST_SLABS } from '../calc.js';
import { $, esc, acts, inputs, openSheet, toast, confirmBox, wa, nav, formObj } from '../ui.js';
import { searchItems, scanBarcode } from './shared.js';
import { CATEGORIES } from '../seed.js';

let q = '', onlyLow = false, cat = '';
const UNITS = [['kg', 'Kilo (kg)'], ['g', 'Gram'], ['l', 'Litre'], ['ml', 'ml'], ['pkt', 'Packet'], ['pc', 'Piece'], ['dz', 'Darjan'], ['box', 'Box'], ['btl', 'Bottle'], ['bag', 'Bori/Bag']];

const row = (i) => {
  const low = i.track !== false && i.min > 0 && i.stock <= i.min;
  return `<div class="li" data-act="editItem" data-id="${i.id}">${i.photo ? `<img class="thumb" src="${i.photo}" alt="">` : `<div class="avatar">${esc(i.name[0])}</div>`}
    <div class="grow"><div class="nm">${esc(i.name)}</div><small>${money(i.price)} / ${esc(i.unit)} · GST ${i.gst}%</small></div>
    ${i.track === false ? '<span class="pill">stock —</span>' : `<span class="pill ${low ? 'red' : 'green'}">${qtyFmt(i.stock)} ${esc(i.unit)}</span>`}</div>`;
};
const listHTML = () => {
  let r = q ? searchItems(q, 200) : db.items.slice().sort((a, b) => a.name.localeCompare(b.name));
  if (cat) r = r.filter(i => (i.cat || 'Aur') === cat);
  if (onlyLow) r = r.filter(i => i.track !== false && i.min > 0 && i.stock <= i.min);
  return r.length ? r.map(row).join('') : '<div class="empty">Koi item nahi mila</div>';
};

export function render() {
  const low = S.lowStock();
  return `<div class="row between"><div class="title">📦 Samaan</div><button class="btn primary sm" data-act="newItem">➕ Naya</button></div>
  ${low.length ? `<div class="banner warn"><b>${low.length} item ka stock kam hai:</b> ${low.slice(0, 4).map(i => esc(i.name)).join(', ')}${low.length > 4 ? '…' : ''}<div class="row gap mt"><button class="btn sm" data-act="reorder">📲 Order list banao</button><button class="btn sm ghost" data-act="toggleLow">${onlyLow ? 'Sab dikhao' : 'Sirf kam wale'}</button></div></div>` : ''}
  <div class="row gap mb"><input data-input="itemSearch" placeholder="Item dhundo (naam / barcode)" value="${esc(q)}"><button class="btn" data-act="scanFind" aria-label="Scan">📷</button></div>
  <div class="scrollx mb"><button class="chip ${cat ? '' : 'on'}" data-act="setCat" data-c="">Sab (${db.items.length})</button>${[...CATEGORIES, 'Aur'].filter(c => db.items.some(i => (i.cat || 'Aur') === c)).map(c => `<button class="chip ${cat === c ? 'on' : ''}" data-act="setCat" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
  <div class="card list" id="item-list">${listHTML()}</div>
  <p class="muted c">${db.items.length} items · rate/GST yahan se badlo</p>`;
}
inputs.itemSearch = (el) => { q = el.value; $('#item-list').innerHTML = listHTML(); };
acts.newItem = () => editItemSheet(null, () => nav.rerender());
acts.editItem = (el) => editItemSheet(el.dataset.id, () => nav.rerender());
acts.setCat = (el) => { cat = el.dataset.c; nav.rerender(); };
acts.toggleLow = () => { onlyLow = !onlyLow; nav.rerender(); };
acts.scanFind = async () => { const c = await scanBarcode(); if (!c) return; const it = S.findByBarcode(c); if (it) editItemSheet(it.id, () => nav.rerender()); else { toast('Naya barcode - naya item banao'); editItemSheet(null, () => nav.rerender(), { barcode: c }); } };

export function editItemSheet(id, onDone, preset = {}) {
  const it = id ? db.items.find(i => i.id === id) : { name: '', aliases: [], unit: 'kg', price: '', cost: '', gst: 0, hsn: '', stock: 0, min: 0, barcode: '', ...preset };
  const owner = isOwner();
  const s = openSheet(`<form id="if">
    <div class="row gap mb">${it.photo ? `<img class="thumb" id="if-ph" src="${it.photo}" alt="">` : '<div class="thumb" id="if-ph" style="display:grid;place-items:center">📷</div>'}<label class="btn sm grow" style="margin:0">Photo lagao<input type="file" id="if-file" accept="image/*" capture="environment" hidden></label></div>
    <label class="field"><span>Item ka naam *</span><input name="name" value="${esc(it.name)}" required autocomplete="off"></label>
    <label class="field"><span>Bolne ke aur naam (comma se alag) - voice ke liye</span><input name="aliases" value="${esc((it.aliases || []).join(', '))}" placeholder="dal, दाल, arhar"></label>
    <label class="field"><span>Category</span><select name="cat">${[...CATEGORIES, 'Aur'].map(c => `<option value="${c}" ${(it.cat || 'Aur') === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <div class="grid2"><label class="field"><span>Naap</span><select name="unit">${UNITS.map(([k, n]) => `<option value="${k}" ${it.unit === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="field"><span>GST %</span><select name="gst">${GST_SLABS.map(g => `<option value="${g}" ${+it.gst === g ? 'selected' : ''}>${g}%</option>`).join('')}</select></label></div>
    <div class="grid2"><label class="field"><span>Bechne ka rate ₹</span><input name="price" type="number" step="any" inputmode="decimal" value="${it.price}" required></label>
    ${owner ? `<label class="field"><span>Kharid rate ₹</span><input name="cost" type="number" step="any" inputmode="decimal" value="${it.cost}"></label>` : '<div></div>'}</div>
    ${owner ? '<button type="button" class="btn sm mb" id="if-sug">💡 Rate suggest karo (kharid + 12%)</button><div id="if-sugmsg" class="muted mb"></div>' : ''}
    <div class="check"><input type="checkbox" name="track" id="if-track" ${it.track === false ? '' : 'checked'}><label for="if-track">Stock ginna hai</label></div>
    <div class="grid2"><label class="field"><span>Abhi stock</span><input name="stock" type="number" step="any" inputmode="decimal" value="${it.stock}"></label><label class="field"><span>Kam stock alert (min)</span><input name="min" type="number" step="any" inputmode="decimal" value="${it.min}"></label></div>
    <div class="grid2"><label class="field"><span>HSN code</span><input name="hsn" value="${esc(it.hsn || '')}" inputmode="numeric"></label>
    <label class="field"><span>Barcode</span><div class="row gap"><input name="barcode" id="if-bc" value="${esc(it.barcode || '')}" inputmode="numeric"><button type="button" class="btn" id="if-scan">📷</button></div></label></div>
    <button class="btn primary block" type="submit">Save karo</button>
    ${id && owner ? '<button type="button" class="btn danger block mt" id="if-del">Item hatao</button>' : ''}</form>`, { title: id ? 'Item badlo' : 'Naya item', wide: true });
  let photo = it.photo || '';
  $('#if-file', s.el).onchange = (e) => {
    const f = e.target.files[0]; if (!f) return; const img = new Image(); const url = URL.createObjectURL(f);
    img.onload = () => { const cv = document.createElement('canvas'); const k = 160 / Math.max(img.width, img.height); cv.width = img.width * k; cv.height = img.height * k; cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); photo = cv.toDataURL('image/jpeg', .7); URL.revokeObjectURL(url); const ph = $('#if-ph', s.el); ph.outerHTML = `<img class="thumb" id="if-ph" src="${photo}" alt="">`; };
    img.src = url;
  };
  $('#if-scan', s.el).onclick = async () => { const c = await scanBarcode(); if (c) $('#if-bc', s.el).value = c; };
  const sug = $('#if-sug', s.el);
  if (sug) sug.onclick = () => {
    const f = $('#if', s.el); const last = id ? S.lastPurchaseCost(id) : null; const cost = parseFloat(f.cost.value) || last || 0;
    if (!cost) return toast('Pehle kharid rate daalo', 'bad');
    const p = S.suggestSellPrice(cost); f.price.value = p; $('#if-sugmsg', s.el).textContent = `Kharid ₹${cost} par 12% munafa = ₹${p}${last ? ` (aakhri purchase ₹${last})` : ''}`;
  };
  $('#if', s.el).onsubmit = (e) => {
    e.preventDefault(); const f = formObj(e.target);
    const data = { ...(id ? it : {}), id: id || undefined, name: f.name.trim(), aliases: f.aliases, unit: f.unit, gst: +f.gst, price: f.price, cost: owner ? f.cost : it.cost, stock: f.stock, min: f.min, hsn: f.hsn, barcode: f.barcode.trim(), track: !!f.track, photo, cat: f.cat };
    if (data.barcode && db.items.some(x => x.barcode === data.barcode && x.id !== id)) return toast('Ye barcode kisi aur item par hai', 'bad');
    const r = S.saveItem(data); s.close(); toast('Item save ho gaya', 'ok'); onDone && onDone(r);
  };
  const del = $('#if-del', s.el);
  if (del) del.onclick = async () => { if (await confirmBox(`${it.name} hata dein? Purane bills par asar nahi padega.`)) { db.items = db.items.filter(x => x.id !== id); save(); s.close(); onDone && onDone(null); } };
}

acts.reorder = () => {
  const low = S.lowStock();
  const s = openSheet(`<label class="field"><span>Kis supplier ko bhejna hai?</span><select id="ro-sup"><option value="">- chuno -</option>${db.suppliers.map(x => `<option value="${x.id}" data-ph="${x.phone}">${esc(x.name)}</option>`).join('')}</select></label>
    <div class="list">${low.map(i => `<div class="li"><div class="grow"><div class="nm">${esc(i.name)}</div><small>abhi ${qtyFmt(i.stock)} ${esc(i.unit)}</small></div><input style="width:84px" type="number" data-id="${i.id}" value="${S.reorderQty(i)}" inputmode="decimal"> <small>${esc(i.unit)}</small></div>`).join('')}</div>
    <button class="btn green block mt" id="ro-wa">💬 WhatsApp par order bhejo</button><button class="btn block mt" id="ro-copy">📋 Copy karo</button>`, { title: 'Order list' });
  const text = () => `Namaste, ${db.shop.name} ko ye saman chahiye:\n` + [...s.el.querySelectorAll('input[data-id]')].filter(i => +i.value > 0).map(i => { const it = db.items.find(x => x.id === i.dataset.id); return `• ${it.name} - ${i.value} ${it.unit}`; }).join('\n') + '\nKripya bhej dein. Dhanyavaad 🙏';
  $('#ro-wa', s.el).onclick = () => { const o = $('#ro-sup', s.el).selectedOptions[0]; window.open(wa(o && o.dataset.ph, text()), '_blank'); };
  $('#ro-copy', s.el).onclick = async () => { try { await navigator.clipboard.writeText(text()); toast('Copy ho gaya', 'ok'); } catch { toast('Copy nahi hua', 'bad'); } };
};
