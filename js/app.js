// App shell: routing, PIN lock / staff login, first-run setup, offline service worker.
import { db, save, flush, hashPin, currentUser, isOwner } from './store.js';
import './sync.js';
import { startI18n, setLang } from './i18n.js';
import { $, $$, acts, nav, toast, closeAllSheets, esc } from './ui.js';
import * as bill from './views/bill.js';
import * as khata from './views/khata.js';
import * as items from './views/items.js';
import * as reports from './views/reports.js';
import * as more from './views/more.js';

const views = { bill, khata, items, reports, more };
let route = 'bill';

function header() {
  $('#shopname').textContent = db.shop.name || 'Meri Dukaan';
  const u = currentUser(); $('#who').textContent = '👤 ' + u.name;
  document.title = (db.shop.name || 'Dukaan') + ' – Bill';
}
export function rerender() {
  const y = window.scrollY, v = views[route];
  $('#view').innerHTML = v.render();
  v.mount && v.mount();
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.nav === route));
  header();
  window.scrollTo(0, y);
}
export function go(r) {
  if (r === 'reports' && !isOwner()) return toast('Report sirf malik dekh sakta hai', 'bad');
  route = r; window.scrollTo(0, 0); rerender();
}
nav.rerender = rerender; nav.go = go;

document.addEventListener('click', (e) => { const b = e.target.closest('#nav [data-nav]'); if (b) go(b.dataset.nav); });
acts.goSettings = () => { if (isOwner()) acts.openSettings(); else toast('Settings sirf malik badal sakta hai'); };
document.addEventListener('shop-changed', () => { setLang(db.shop.uiLang); header(); rerender(); });

// ---------- lock / login ----------
const needsLock = () => db.users.some(u => u.pin);
let unlocked = (() => { try { return sessionStorage.getItem('dukaan.unlocked') === '1'; } catch { return false; } })();
function lockScreen() {
  closeAllSheets();
  const el = document.createElement('div');
  el.id = 'lock';
  el.style.cssText = 'position:fixed;inset:0;z-index:500;background:var(--bg);display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto';
  let uid = (db.users.find(u => u.id === db.session.userId && u.pin) || db.users.find(u => u.pin) || db.users[0]).id, pin = '';
  const draw = () => {
    el.innerHTML = `<div class="card" style="max-width:360px;width:100%;text-align:center"><div style="font-size:2.6rem">🔐</div><h2>${esc(db.shop.name)}</h2><p class="muted">Kaun hai? PIN daalo</p>
      <div class="chips" style="justify-content:center;margin-bottom:12px">${db.users.map(u => `<button class="chip ${u.id === uid ? 'on' : ''}" data-u="${u.id}">${esc(u.name)}</button>`).join('')}</div>
      <div style="font-size:2rem;letter-spacing:.5em;min-height:44px">${'●'.repeat(pin.length)}${'○'.repeat(4 - pin.length)}</div>
      <div class="grid2" style="grid-template-columns:repeat(3,1fr);margin-top:10px">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✔'].map(k => `<button class="btn" data-k="${k}" style="min-height:58px;font-size:1.3rem">${k}</button>`).join('')}</div></div>`;
  };
  const tryIn = async () => {
    const u = db.users.find(x => x.id === uid);
    if (!u.pin || (await hashPin(pin)) === u.pin) { db.session.userId = uid; save(); unlocked = true; try { sessionStorage.setItem('dukaan.unlocked', '1'); } catch { /* ignore */ } el.remove(); header(); go(isOwner() || route !== 'reports' ? route : 'bill'); }
    else { pin = ''; toast('PIN galat hai', 'bad'); draw(); }
  };
  el.addEventListener('click', (e) => {
    const u = e.target.closest('[data-u]'); if (u) { uid = u.dataset.u; pin = ''; draw(); if (!db.users.find(x => x.id === uid).pin) tryIn(); return; }
    const k = e.target.closest('[data-k]'); if (!k) return; const v = k.dataset.k;
    if (v === '⌫') pin = pin.slice(0, -1); else if (v === '✔') return tryIn(); else if (pin.length < 4) pin += v;
    draw(); if (pin.length === 4) tryIn();
  });
  draw(); document.body.appendChild(el);
}
acts.switchUser = () => {
  if (!needsLock() && db.users.length < 2) return toast('Pehle Aur → Staff aur PIN mein staff jodo');
  if (!needsLock()) { // no PINs: just cycle users
    const i = db.users.findIndex(u => u.id === db.session.userId); db.session.userId = db.users[(i + 1) % db.users.length].id; save(); if (route === 'reports' && !isOwner()) route = 'bill'; rerender(); return toast('Ab: ' + currentUser().name);
  }
  try { sessionStorage.removeItem('dukaan.unlocked'); } catch { /* ignore */ }
  unlocked = false; lockScreen();
};

// ---------- online dot ----------
const net = () => $('#net').classList.toggle('off', !navigator.onLine);
addEventListener('online', net); addEventListener('offline', net);

// ---------- start ----------
header(); net(); rerender();
if (needsLock() && !unlocked) lockScreen();
else if (!db.shop.setupDone) {
  db.shop.setupDone = true; save();
  setTimeout(() => { toast('Pehle apni dukaan ki details bharo 🙏'); acts.openSettings(); }, 400);
}
startI18n(db.shop.uiLang);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  let hadSW = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW) location.reload(); hadSW = true; });
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* offline cache optional */ }));
}
