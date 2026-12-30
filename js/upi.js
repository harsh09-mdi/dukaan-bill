import { qrcode } from './vendor/qrcode.mjs';

// UPI deep link. Amount + transaction ref are fixed per bill, so the QR is bill-specific.
// NOTE: without a payment gateway, UPI apps cannot call back - shopkeeper confirms receipt manually.
export function upiLink({ vpa, name, amount, note, ref }) {
  const p = new URLSearchParams({ pa: vpa, pn: name || 'Dukaan', am: Number(amount).toFixed(2), cu: 'INR' });
  if (note) p.set('tn', note);
  if (ref) p.set('tr', ref);
  return 'upi://pay?' + p.toString().replace(/\+/g, '%20');
}
export const validVpa = (v) => /^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test((v || '').trim());

export function qrSvg(text, { cell = 4, margin = 2 } = {}) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  return q.createSvgTag({ cellSize: cell, margin, scalable: true });
}
export const newUpiRef = (billNo) => (String(billNo).replace(/[^A-Za-z0-9]/g, '') + Math.random().toString(36).slice(2, 6)).toUpperCase().slice(0, 35);
