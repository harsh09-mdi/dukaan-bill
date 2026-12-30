// GST + totals. Pure functions.
export const GST_SLABS = [0, 5, 12, 18, 28, 40];
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * lines: [{qty, rate, gst}] ; discount: {type:'pct'|'flat', value}
 * shop: {gstMode:'regular'|'composition'|'none', priceIncludesGst}
 * interState: true -> IGST, else CGST+SGST
 */
export function calcBill({ lines, discount, shop, interState = false }) {
  const taxOn = shop.gstMode === 'regular';
  const gross = lines.map(l => r2((Number(l.qty) || 0) * (Number(l.rate) || 0)));
  const subtotal = r2(gross.reduce((a, b) => a + b, 0));
  let discAmt = 0;
  if (discount && discount.value > 0) discAmt = discount.type === 'pct' ? r2(subtotal * Math.min(discount.value, 100) / 100) : Math.min(r2(discount.value), subtotal);
  const rows = lines.map((l, i) => {
    const share = subtotal ? gross[i] / subtotal : 0;
    const disc = r2(discAmt * share);
    const net = r2(gross[i] - disc);
    const g = taxOn ? (Number(l.gst) || 0) : 0;
    let taxable, tax;
    if (!g) { taxable = net; tax = 0; }
    else if (shop.priceIncludesGst) { taxable = r2(net / (1 + g / 100)); tax = r2(net - taxable); }
    else { taxable = net; tax = r2(net * g / 100); }
    return { gross: gross[i], disc, taxable, tax, gstRate: g, total: r2(taxable + tax) };
  });
  const taxable = r2(rows.reduce((a, r) => a + r.taxable, 0));
  const tax = r2(rows.reduce((a, r) => a + r.tax, 0));
  const exact = r2(rows.reduce((a, r) => a + r.total, 0));
  const total = Math.round(exact);
  const byRate = {};
  rows.forEach(r => { const k = r.gstRate; (byRate[k] ||= { rate: k, taxable: 0, tax: 0 }); byRate[k].taxable = r2(byRate[k].taxable + r.taxable); byRate[k].tax = r2(byRate[k].tax + r.tax); });
  return {
    rows, subtotal, discount: discAmt, taxable, tax,
    cgst: interState ? 0 : r2(tax / 2), sgst: interState ? 0 : r2(tax - r2(tax / 2)), igst: interState ? tax : 0,
    roundOff: r2(total - exact), total, byRate: Object.values(byRate).sort((a, b) => a.rate - b.rate), taxOn,
  };
}

export function numberToWordsHinglish(n) { // for "Rupaye ... mAtra" line on bill (English words, Indian system)
  n = Math.round(n);
  if (n === 0) return 'Zero';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (x) => x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : '');
  const parts = [];
  const cr = Math.floor(n / 1e7); n %= 1e7; const lk = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1e3); n %= 1e3; const h = Math.floor(n / 100); const r = n % 100;
  if (cr) parts.push(two(cr) + ' Crore'); if (lk) parts.push(two(lk) + ' Lakh'); if (th) parts.push(two(th) + ' Thousand');
  if (h) parts.push(a[h] + ' Hundred'); if (r) parts.push((parts.length ? 'and ' : '') + two(r));
  return parts.join(' ');
}
