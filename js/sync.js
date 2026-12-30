// Optional cloud backup. Talks to server.js (/api/backup). Works fully offline otherwise:
// if offline, the backup is queued and sent when the internet comes back.
import { db, exportJSON, importJSON, onSave, uid, flush } from './store.js';

const base = () => (db.shop.backupUrl || '').replace(/\/$/, '') || location.origin;
const headers = () => ({ 'x-shop-key': db.shop.backupKey, 'content-type': 'application/json' });
let timer = null, dirty = false, syncing = false;

export const backupConfigured = () => !!db.shop.backupKey;
export function ensureKey() { if (!db.shop.backupKey) { db.shop.backupKey = uid('shop') + Math.random().toString(36).slice(2, 10); flush(); } return db.shop.backupKey; }

export async function backupNow() {
  if (!backupConfigured()) throw new Error('Pehle backup key banao');
  const r = await fetch(base() + '/api/backup', { method: 'PUT', headers: headers(), body: exportJSON() });
  if (!r.ok) throw new Error('Server ne mana kiya (' + r.status + ')');
  syncing = true; db.meta.lastBackup = Date.now(); dirty = false; flush(); syncing = false;
}
export async function restoreFromCloud() {
  const r = await fetch(base() + '/api/backup', { headers: headers() });
  if (r.status === 404) throw new Error('Is key par koi backup nahi mila');
  if (!r.ok) throw new Error('Server error ' + r.status);
  importJSON(await r.text());
}
function schedule() {
  if (syncing || !backupConfigured() || !db.shop.autoBackup) return;
  dirty = true; clearTimeout(timer);
  timer = setTimeout(async () => { if (!navigator.onLine) return; try { await backupNow(); } catch { /* retry on next change / online */ } }, 20000);
}
onSave(schedule);
addEventListener('online', () => { if (dirty) schedule(); });
