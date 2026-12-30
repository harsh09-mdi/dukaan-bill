// Bill receipt (HTML for print/PDF, plain text for WhatsApp/SMS) incl. bill-specific UPI QR.
import { db, money, qtyFmt, fmtDate, fmtTime } from './store.js';
import { numberToWordsHinglish } from './calc.js';
import { qrSvg } from './upi.js';
import { pickAccount, qrLink, bankLines, payInfoText, describe } from './accounts.js';

export const e = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function billUpi(bill) {
  const acc = pickAccount(bill.accountId);
  if (bill.due <= 0.009 || !acc) return null;
  const link = qrLink(acc, { amount: bill.due, note: 'Bill ' + bill.no, ref: bill.upiRef });
  return { link, acc, svg: qrSvg(link, { cell: 4, margin: 2 }) };
}

export function receiptHTML(b) {
  const s = db.shop, c = b.calc, reg = b.gstMode === 'regular';
  const upi = billUpi(b);
  const title = reg ? 'TAX INVOICE' : 'BILL OF SUPPLY';
  const rows = b.lines.map((l, i) => `<tr><td>${i + 1}</td><td>${e(l.name)}${reg && l.hsn ? `<small> HSN ${e(l.hsn)}</small>` : ''}</td><td class="r">${qtyFmt(l.qty)} ${e(l.unit)}</td><td class="r">${l.rate}</td>${reg ? `<td class="r">${l.gst}%</td>` : ''}<td class="r">${(l.qty * l.rate).toFixed(2)}</td></tr>`).join('');
  const gstTable = reg && c.tax > 0 ? `<table class="rc-gst"><tr><th>GST%</th><th class="r">Taxable</th>${b.interState ? '<th class="r">IGST</th>' : '<th class="r">CGST</th><th class="r">SGST</th>'}</tr>${c.byRate.filter(r => r.rate > 0).map(r => `<tr><td>${r.rate}%</td><td class="r">${r.taxable.toFixed(2)}</td>${b.interState ? `<td class="r">${r.tax.toFixed(2)}</td>` : `<td class="r">${(r.tax / 2).toFixed(2)}</td><td class="r">${(r.tax / 2).toFixed(2)}</td>`}</tr>`).join('')}</table>` : '';
  const payLines = b.payments.map(p => `<div class="rc-row"><span>Mila (${({ cash: 'Cash', upi: 'UPI', card: 'Card' })[p.mode] || p.mode})</span><span>${money(p.amount)}</span></div>`).join('');
  return `<div class="rc ${s.paper === '58' ? 'p58' : 'p80'}">
    <div class="rc-shop">${e(s.name)}</div>
    ${s.address ? `<div class="rc-c">${e(s.address)}</div>` : ''}${s.phone ? `<div class="rc-c">Ph: ${e(s.phone)}</div>` : ''}
    ${reg && s.gstin ? `<div class="rc-c">GSTIN: ${e(s.gstin)}</div>` : ''}
    <div class="rc-title">${title}</div>
    <div class="rc-row"><span>Bill: <b>${e(b.no)}</b></span><span>${fmtDate(b.ts)} ${fmtTime(b.ts)}</span></div>
    <div class="rc-row"><span>Customer: <b>${e(b.customerName)}</b></span>${b.customerPhone ? `<span>${e(b.customerPhone)}</span>` : ''}</div>
    ${b.customerGstin ? `<div class="rc-row"><span>GSTIN: ${e(b.customerGstin)}</span></div>` : ''}
    <table class="rc-items"><thead><tr><th>#</th><th>Item</th><th class="r">Qty</th><th class="r">Rate</th>${reg ? '<th class="r">GST</th>' : ''}<th class="r">Amt</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="rc-row"><span>Subtotal</span><span>${c.subtotal.toFixed(2)}</span></div>
    ${c.discount ? `<div class="rc-row"><span>Discount${b.discount && b.discount.type === 'pct' ? ` (${b.discount.value}%)` : ''}</span><span>-${c.discount.toFixed(2)}</span></div>` : ''}
    ${reg && c.tax > 0 ? `<div class="rc-row"><span>Taxable</span><span>${c.taxable.toFixed(2)}</span></div>
      ${b.interState ? `<div class="rc-row"><span>IGST</span><span>${c.igst.toFixed(2)}</span></div>` : `<div class="rc-row"><span>CGST</span><span>${c.cgst.toFixed(2)}</span></div><div class="rc-row"><span>SGST</span><span>${c.sgst.toFixed(2)}</span></div>`}` : ''}
    ${c.roundOff ? `<div class="rc-row"><span>Round off</span><span>${c.roundOff.toFixed(2)}</span></div>` : ''}
    <div class="rc-total"><span>TOTAL</span><span>${money(c.total)}</span></div>
    <div class="rc-words">Rupees ${numberToWordsHinglish(c.total)} only</div>
    ${gstTable}
    ${payLines}
    ${b.due > 0.009 ? `<div class="rc-row due"><span>${b.customerId ? 'Udhaar baaki' : 'Baaki'}</span><span>${money(b.due)}</span></div>` : '<div class="rc-paid">✔ PAID</div>'}
    ${upi ? `<div class="rc-qr"><div class="qr">${upi.svg}</div><div>Scan karke <b>${money(b.due)}</b> pay karo<br><small>${e(describe(upi.acc))} · Ref ${e(b.upiRef)}<br>Ye QR sirf is bill ke liye hai</small></div></div>` : ''}
    ${upi && bankLines(upi.acc).length ? `<div class="rc-c"><small>${bankLines(upi.acc).map(e).join('<br>')}</small></div>` : ''}
    ${b.status === 'cancelled' ? '<div class="rc-cancel">CANCELLED</div>' : ''}
    <div class="rc-c foot">${e(s.footer || '')}</div>
  </div>`;
}

export function receiptText(b) {
  const s = db.shop, reg = b.gstMode === 'regular';
  const L = [`*${s.name}*`, s.gstin && reg ? `GSTIN: ${s.gstin}` : '', `${reg ? 'Tax Invoice' : 'Bill'} ${b.no} | ${fmtDate(b.ts)}`, `Customer: ${b.customerName}`, '------------------------'];
  b.lines.forEach((l, i) => L.push(`${i + 1}. ${l.name} ${qtyFmt(l.qty)}${l.unit} x ${l.rate} = ${(l.qty * l.rate).toFixed(2)}`));
  L.push('------------------------');
  if (b.calc.discount) L.push(`Discount: -${b.calc.discount.toFixed(2)}`);
  if (reg && b.calc.tax > 0) L.push(b.interState ? `IGST: ${b.calc.igst.toFixed(2)}` : `CGST: ${b.calc.cgst.toFixed(2)} | SGST: ${b.calc.sgst.toFixed(2)}`);
  L.push(`*Total: ${money(b.calc.total)}*`);
  if (b.due > 0.009) { L.push(`Baaki: ${money(b.due)}`); const acc = pickAccount(b.accountId); if (acc) L.push(payInfoText(acc).replace(/^UPI:/, 'UPI se pay karo:')); } else L.push('Payment mil gaya ✔');
  L.push('', s.footer || 'Dhanyavaad!');
  return L.filter((x, i) => x !== '' || i > 3).join('\n');
}

export function printReceipt(b) {
  const area = document.getElementById('print-area');
  area.innerHTML = receiptHTML(b);
  document.body.classList.add('printing');
  setTimeout(() => { window.print(); setTimeout(() => document.body.classList.remove('printing'), 400); }, 80);
}
