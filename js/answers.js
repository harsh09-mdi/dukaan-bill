// Answers voice questions like "aaj kitni bikri hui?" in Hinglish.
import { db, money, qtyFmt } from './store.js';
import { range, summary } from './reports.js';
import { customerBalance, totalUdhaar, lowStock } from './service.js';
import { norm } from './parser.js';

const PERIOD = { today: 'aaj', yesterday: 'kal', week: 'is hafte', month: 'is mahine' };

export function answerQuery(q) {
  if (!q) return null;
  if (q.type === 'sales') {
    const s = summary(range(q.period));
    return `${PERIOD[q.period]} ${s.bills} bill bane, kul bikri ${money(s.sales)} hui. GST ${money(s.gst)} shamil hai.`;
  }
  if (q.type === 'profit') {
    const s = summary(range(q.period));
    return `${PERIOD[q.period]} ka munafa lagbhag ${money(s.grossProfit)} hai, kharche hatane ke baad ${money(s.netProfit)}.`;
  }
  if (q.type === 'udhaar') {
    if (q.customer) { const b = customerBalance(q.customer.id); return b > 0 ? `${q.customer.name} ka ${money(b)} udhaar baaki hai.` : b < 0 ? `${q.customer.name} ne ${money(-b)} advance diya hua hai.` : `${q.customer.name} ka koi udhaar baaki nahi hai.`; }
    const n = db.customers.filter(c => customerBalance(c.id) > 0).length;
    return `Kul udhaar ${money(totalUdhaar())} baaki hai, ${n} customers ka.`;
  }
  if (q.type === 'stock') {
    const w = (q.itemWords || []);
    const it = db.items.find(i => [i.name, ...(i.aliases || [])].some(a => a.split(/\s+/).every(p => w.includes(norm(p)))));
    if (it && !w.includes(norm('kam')) && !w.includes(norm('khatam'))) return it.track === false ? `${it.name} ka stock track nahi ho raha.` : `${it.name} ka stock ${qtyFmt(it.stock)} ${it.unit} hai.`;
    const low = lowStock();
    return low.length ? `Ye saman kam hai: ${low.slice(0, 6).map(i => `${i.name} (${qtyFmt(i.stock)} ${i.unit})`).join(', ')}.` : 'Abhi kisi cheez ka stock kam nahi hai.';
  }
  if (q.type === 'top') {
    const s = summary(range('month')); const t = s.topItems.slice(0, 3);
    return t.length ? `Is mahine sabse zyada bika: ${t.map(i => `${i.name} (${qtyFmt(i.qty)} ${i.unit})`).join(', ')}.` : 'Is mahine abhi koi bikri nahi hui.';
  }
  return null;
}
