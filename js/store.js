// Local-first data store. Everything lives in localStorage (works offline);
// server.js can keep an optional cloud backup of the same JSON.
import { SEED_ITEMS, SEED_VERSION } from './seed.js';

const KEY = 'dukaan.v1';
const mem = (() => { let m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; })();
const ls = (() => { try { const t = '__t'; localStorage.setItem(t, '1'); localStorage.removeItem(t); return localStorage; } catch { return mem; } })();

export const PLANS = { free: { name: 'Free', billsPerMonth: 50 }, pro: { name: 'Pro', billsPerMonth: Infinity } };

export function defaults() {
  return {
    v: 1,
    shop: {
      name: 'Meri Dukaan', owner: '', phone: '', address: '', gstin: '', stateCode: '', gstMode: 'regular', // regular | composition | none
      priceIncludesGst: true, upi: '', billPrefix: 'B', paper: '80', voiceLang: 'hi-IN', uiLang: 'hinglish', plan: 'free', planCode: '',
      footer: 'Dhanyavaad! Phir padhariye 🙏', setupDone: false, speak: true, backupKey: '', backupUrl: '',
    },
    users: [{ id: 'u_owner', name: 'Malik', role: 'owner', pin: '' }],
    items: JSON.parse(JSON.stringify(SEED_ITEMS)),
    customers: [], suppliers: [], bills: [], ledger: [], purchases: [], expenses: [], supLedger: [],
    counters: { bill: 0, purchase: 0 },
    session: { userId: 'u_owner' },
    meta: { updated: 0, lastBackup: 0, seedV: SEED_VERSION },
  };
}

// add catalog items that an existing shop doesn't have yet (never touches items the shopkeeper edited)
function mergeSeed(d) {
  if ((d.meta && d.meta.seedV) === SEED_VERSION) return d;
  const have = new Set(d.items.map(i => i.id));
  const haveName = new Set(d.items.map(i => String(i.name).toLowerCase()));
  for (const it of SEED_ITEMS) if (!have.has(it.id) && !haveName.has(it.name.toLowerCase())) d.items.push(JSON.parse(JSON.stringify(it)));
  d.meta = { ...(d.meta || {}), seedV: SEED_VERSION };
  return d;
}
function load() {
  try {
    const raw = ls.getItem(KEY);
    if (raw) { const d = JSON.parse(raw); return mergeSeed({ ...defaults(), ...d, shop: { ...defaults().shop, ...d.shop } }); }
  } catch (e) { console.warn('load failed', e); }
  return defaults();
}

export let db = load();
let timer = null; const listeners = new Set();
export const onSave = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export function save() {
  db.meta.updated = Date.now();
  clearTimeout(timer);
  timer = setTimeout(flush, 200);
}
export function flush() {
  clearTimeout(timer);
  try { ls.setItem(KEY, JSON.stringify(db)); } catch (e) { console.warn('save failed', e); }
  listeners.forEach(f => f());
}
if (typeof addEventListener === 'function') { addEventListener('pagehide', flush); addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); }); }

export const uid = (p = 'x') => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const exportJSON = () => JSON.stringify(db, null, 1);
export function importJSON(text) {
  const d = JSON.parse(text);
  if (!d || typeof d !== 'object' || !Array.isArray(d.items) || !d.shop) throw new Error('Ye backup file sahi nahi hai');
  db = mergeSeed({ ...defaults(), ...d, shop: { ...defaults().shop, ...d.shop } });
  flush();
}
export function resetAll() { db = defaults(); flush(); }

// ---- small helpers used everywhere ----
export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const money = (n, d = true) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: d && Math.abs(n % 1) > 0.004 ? 2 : 0, maximumFractionDigits: 2 });
export const qtyFmt = (q) => String(Math.round(q * 1000) / 1000);
export const itemById = (id) => db.items.find(i => i.id === id);
export const customerById = (id) => db.customers.find(c => c.id === id);
export const supplierById = (id) => db.suppliers.find(s => s.id === id);
export const currentUser = () => db.users.find(u => u.id === db.session.userId) || db.users[0];
export const isOwner = () => currentUser().role === 'owner';
export const dayKey = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const fmtDate = (ts) => new Date(ts).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
export const fmtTime = (ts) => new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

export async function hashPin(pin) {
  const s = 'dukaan:' + pin;
  try {
    if (globalThis.crypto && crypto.subtle) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    }
  } catch { /* fall through */ }
  let h = 5381; for (const ch of s) h = ((h << 5) + h + ch.charCodeAt(0)) | 0; return 'd' + (h >>> 0).toString(16);
}
