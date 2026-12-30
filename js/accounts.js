// Bank / UPI accounts that receive QR payments. A shop can keep several (e.g. "SBI Current", "PhonePe")
// and pick one per bill; one is the default.
//
// Two kinds:
//   vpa  - a UPI ID (name@bank). Most reliable: every UPI app understands it, and the UPI ID is what links
//          the QR to a bank account (the account is chosen inside the UPI app).
//   bank - account number + IFSC, encoded as the NPCI address  <account>@<IFSC>.ifsc.npci .
//          EXPERIMENTAL: not every UPI app accepts it in a scanned QR, so the UI asks the shopkeeper to test it.
import { db, uid, save } from './store.js';
import { upiLink, validVpa } from './upi.js';

export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const ACC_RE = /^\d{9,18}$/;
export const cleanAcc = (s) => String(s || '').replace(/[\s-]/g, '');
export const cleanIfsc = (s) => String(s || '').replace(/\s/g, '').toUpperCase();

/** Old versions kept a single db.shop.upi - move it into the accounts list once. */
export function accounts() {
  const s = db.shop;
  if (!Array.isArray(s.accounts)) s.accounts = [];
  if (!s.accounts.length && s.upi && validVpa(s.upi)) {
    const a = { id: uid('a'), label: 'UPI', type: 'vpa', vpa: s.upi.trim(), showOnBill: false };
    s.accounts.push(a); s.accountId = a.id;
  }
  return s.accounts;
}
export const isUsable = (a) => !!a && (a.type === 'bank' ? ACC_RE.test(a.acc || '') && IFSC_RE.test(cleanIfsc(a.ifsc)) : validVpa(a.vpa));
export const accountById = (id) => accounts().find(a => a.id === id) || null;
export function defaultAccount() {
  const list = accounts();
  return list.find(a => a.id === db.shop.accountId && isUsable(a)) || list.find(isUsable) || null;
}
/** The account for a bill/payment: the chosen one if usable, else the default. */
export const pickAccount = (id) => { const a = id && accountById(id); return a && isUsable(a) ? a : defaultAccount(); };

export const payAddress = (a) => (a.type === 'bank' ? `${cleanAcc(a.acc)}@${cleanIfsc(a.ifsc)}.ifsc.npci` : a.vpa.trim());
export const payeeName = (a) => (a.type === 'bank' && a.holder ? a.holder : db.shop.name);
export const qrLink = (a, { amount, note, ref }) => upiLink({ vpa: payAddress(a), name: payeeName(a), amount, note, ref });
export const mask = (acc) => (acc ? 'XXXX' + String(acc).slice(-4) : '');
export const describe = (a) => (a.type === 'bank' ? [a.bank || 'Bank', mask(a.acc), cleanIfsc(a.ifsc)].filter(Boolean).join(' · ') : a.vpa);

/** Lines to print on a bill / WhatsApp message so the customer can also pay by NEFT/IMPS. */
export function bankLines(a) {
  if (!a || a.type !== 'bank' || !a.showOnBill) return [];
  return [a.bank ? `Bank: ${a.bank}` : '', `A/c Name: ${a.holder}`, `A/c No: ${cleanAcc(a.acc)}`, `IFSC: ${cleanIfsc(a.ifsc)}`].filter(Boolean);
}
/** Short "how to pay" text for WhatsApp reminders / bill messages. */
export function payInfoText(a) {
  if (!a) return '';
  if (a.type === 'vpa') return `UPI: ${a.vpa.trim()}`;
  return bankLines(a).join('\n');
}

export function validateAccount(d) {
  if (!String(d.label || '').trim()) return 'Account ka naam (label) daalo';
  if (d.type === 'bank') {
    if (!String(d.holder || '').trim()) return 'Account holder ka naam daalo (jaisa bank mein hai)';
    if (!ACC_RE.test(cleanAcc(d.acc))) return 'Account number 9 se 18 ank ka hona chahiye';
    if (d.acc2 !== undefined && cleanAcc(d.acc2) !== cleanAcc(d.acc)) return 'Dono account number match nahi karte';
    if (!IFSC_RE.test(cleanIfsc(d.ifsc))) return 'IFSC galat hai (jaise SBIN0001234)';
  } else if (!validVpa(d.vpa)) return 'UPI ID sahi nahi (jaise name@bank)';
  return '';
}

export function saveAccount(d) {
  const err = validateAccount(d); if (err) throw new Error(err);
  accounts();
  const clean = d.type === 'bank'
    ? { type: 'bank', label: d.label.trim(), holder: d.holder.trim(), acc: cleanAcc(d.acc), ifsc: cleanIfsc(d.ifsc), bank: String(d.bank || '').trim(), showOnBill: !!d.showOnBill }
    : { type: 'vpa', label: d.label.trim(), vpa: d.vpa.trim(), showOnBill: !!d.showOnBill };
  const ex = d.id && db.shop.accounts.find(a => a.id === d.id);
  let a;
  if (ex) { for (const k of ['vpa', 'holder', 'acc', 'ifsc', 'bank']) delete ex[k]; Object.assign(ex, clean); a = ex; }
  else { a = { id: uid('a'), ...clean }; db.shop.accounts.push(a); }
  if (!db.shop.accountId || !accountById(db.shop.accountId)) db.shop.accountId = a.id;   // first account is the default
  save(); return a;
}
export function setDefaultAccount(id) { if (accountById(id)) { db.shop.accountId = id; save(); } }
export function removeAccount(id) {
  db.shop.accounts = accounts().filter(a => a.id !== id);
  if (db.shop.accountId === id) db.shop.accountId = (db.shop.accounts.find(isUsable) || {}).id || '';
  save();
}
