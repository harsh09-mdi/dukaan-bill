// Hindi / Hinglish / English voice-text -> bill lines.
// Pure module (no DOM) so it runs in the browser and in node tests.

// ---------- Devanagari -> roman ----------
const CONS = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'f', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
};
const VOW = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ऑ': 'o', 'ओ': 'o', 'औ': 'au', 'ऍ': 'e' };
const MATRA = { 'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ॉ': 'o', 'ो': 'o', 'ौ': 'au', 'ॅ': 'e' };
const DEV_DIGITS = '०१२३४५६७८९';
const NUKTA = '़', HALANT = '्';

export function translit(str) {
  const s = String(str || '').normalize('NFC');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const d = DEV_DIGITS.indexOf(c);
    if (d >= 0) { out += d; continue; }
    if (CONS[c]) {
      out += CONS[c];
      let n = s[i + 1];
      if (n === NUKTA) { i++; n = s[i + 1]; }
      if (MATRA[n]) { out += MATRA[n]; i++; }
      else if (n === HALANT) { i++; }
      else if (n && (CONS[n] || VOW[n])) { out += 'a'; } // schwa inside a word
      continue;
    }
    if (VOW[c]) { out += VOW[c]; continue; }
    if (c === 'ं' || c === 'ँ') { out += 'n'; continue; }
    if (c === 'ः') { out += 'h'; continue; }
    if (c === '।') { out += ' '; continue; }
    if (c === NUKTA || c === HALANT) continue;
    out += c;
  }
  return out;
}

// canonical spelling used for fuzzy-equal matching of romanised Hindi
export function norm(w) {
  let s = translit(w).toLowerCase().replace(/[^a-z0-9.]/g, '');
  s = s.replace(/chh/g, 'c').replace(/ch/g, 'c').replace(/sh/g, 's').replace(/kh/g, 'k').replace(/gh/g, 'g')
    .replace(/th/g, 't').replace(/dh/g, 'd').replace(/bh/g, 'b').replace(/jh/g, 'j').replace(/ph/g, 'f').replace(/ck/g, 'k');
  s = s.replace(/aa+/g, 'a').replace(/ee+|ii+/g, 'i').replace(/oo+|uu+/g, 'u').replace(/ai/g, 'e').replace(/au/g, 'o').replace(/ei/g, 'e');
  s = s.replace(/w/g, 'v').replace(/z/g, 'j').replace(/q/g, 'k');
  s = s.replace(/([a-z])\1+/g, '$1');
  return s;
}
// consonant skeleton ("daal","dal","dhal" -> "dl")
function skel(n) { return n.length ? n[0] + n.slice(1).replace(/[aeiou]/g, '') : n; }

function lev(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 1) return 9;
  const d = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}

// ---------- vocab tables ----------
const table = (obj) => { const m = new Map(); for (const [v, words] of Object.entries(obj)) for (const w of words) m.set(norm(w), v); return m; };

const NUMW = new Map();
const addNum = (val, words, kind = 'val') => words.forEach(w => NUMW.set(norm(w), { v: val, kind }));
[
  [0, ['shunya', 'zero']], [1, ['ek', 'one', 'aik']], [2, ['do', 'two']], [3, ['teen', 'tin', 'three']],
  [4, ['char', 'chaar', 'four']], [5, ['paanch', 'panch', 'five']], [6, ['chhe', 'che', 'chhah', 'chah', 'six']],
  [7, ['saat', 'sat', 'seven']], [8, ['aath', 'ath', 'eight']], [9, ['nau', 'nine']], [10, ['das', 'dus', 'ten']],
  [11, ['gyarah', 'eleven']], [12, ['barah', 'twelve']], [13, ['terah', 'thirteen']], [14, ['chaudah', 'fourteen']],
  [15, ['pandrah', 'fifteen']], [16, ['solah', 'sixteen']], [17, ['satrah', 'seventeen']], [18, ['atharah', 'eighteen']],
  [19, ['unnis', 'unnees', 'nineteen']], [20, ['bees', 'bis', 'twenty']], [25, ['pachchis', 'pachees', 'pacchis']],
  [30, ['tees', 'tis', 'thirty']], [40, ['chalis', 'chaalis', 'forty']], [50, ['pachas', 'pachaas', 'fifty']],
  [60, ['sixty']], [70, ['sattar', 'seventy']], [75, ['pachattar']], [80, ['assi', 'eighty']], [90, ['nabbe', 'ninety']],
  [1.5, ['derh', 'dedh', 'der']], [2.5, ['dhai', 'dhaai', 'adhai']], [0.5, ['aadha', 'adha', 'aadhaa', 'half']],
].forEach(([v, w]) => addNum(v, w));
addNum(100, ['sau', 'saw', 'hundred'], 'mult'); addNum(1000, ['hazaar', 'hajar', 'hazar', 'thousand'], 'mult'); addNum(100000, ['lakh'], 'mult');
addNum(0.25, ['sava'], 'sava'); addNum(0.5, ['sadhe', 'saadhe'], 'mod'); addNum(-0.25, ['paune', 'paune'], 'mod');
const AMBIG_NUM = new Set([norm('do'), norm('nau')]); // also verbs: "daal do" / "no discount"

const UNITS = table({
  kg: ['kg', 'kgs', 'kilo', 'kilos', 'kilogram', 'kilograms', 'keji'],
  g: ['g', 'gm', 'gms', 'gram', 'grams', 'gramme'],
  l: ['l', 'ltr', 'lit', 'litre', 'liter', 'litres', 'liters', 'leetar'],
  ml: ['ml', 'millilitre', 'milliliter', 'mili'],
  pkt: ['packet', 'pkt', 'paket', 'paiket', 'pack', 'packets', 'pakit'],
  pc: ['piece', 'pieces', 'pc', 'pcs', 'nag', 'dana', 'dane'],
  dz: ['dozen', 'darjan', 'doz', 'darjen'],
  box: ['box', 'dabba', 'dibba', 'carton', 'dabbe'],
  btl: ['bottle', 'botal', 'botel', 'bottles'],
  bag: ['bag', 'bori', 'katta', 'bora'],
  pav: ['pav', 'paav'],
});
const RS = new Set(['rupaye', 'rupay', 'rupya', 'rupees', 'rupee', 'rs', 'rupiye', 'rupaiya', 'inr', 'rupia', 'rupae', 'rupaee', 'rupe', 'rupaiye', 'rupaya', 'ru', 'rupiya', 'rupaia', 'rupayen'].map(norm));
const TOT = new Set(['kul', 'total', 'milakar', 'milake', 'mila', 'poora', 'pura', 'sabka', 'sab'].map(norm)); // "2 kilo gobhi kul 80 rupaye" = 80 for all
const PCT = new Set(['percent', 'pratishat', 'persent', 'pcent', 'prtishat'].map(norm));
const PER = new Set(['per', 'prati', 'hisaab', 'hisab', 'rate', 'bhav', 'bhaav', 'bhaw'].map(norm));
const DISC = new Set(['discount', 'chhut', 'chhoot', 'chut', 'kam', 'off', 'dicount'].map(norm));
const PAY = table({
  credit: ['udhaar', 'udhar', 'udhari', 'khata', 'khate', 'baki', 'baaki', 'credit', 'ugrahi'],
  cash: ['cash', 'nakad', 'nagad', 'naqad'],
  upi: ['upi', 'paytm', 'gpay', 'phonepe', 'online', 'googlepay', 'bhim', 'qr'],
  card: ['card', 'debit'],
});
const LINK = new Set(['ka', 'ki', 'ke', 'ko', 'se', 'me', 'mein', 'men', 'par', 'pe', 'ne', 'wala', 'wali', 'vale', 'wale', 'hai', 'hain', 'ho', 'hu', 'liye', 'lie', 'naam', 'name', 'customer', 'grahak', 'for', 'to', 'ye', 'yeh', 'wo', 'vo', 'ek_', 'ka'].map(norm));
const FILLER = new Set(['aur', 'or', 'and', 'bhi', 'bill', 'banao', 'bana', 'banaiye', 'likho', 'likh', 'add', 'jodo', 'jod', 'dena', 'de', 'diya', 'dijiye', 'dijie', 'lena', 'le', 'please', 'plz', 'with', 'saath', 'phir', 'fir', 'aur', 'next', 'item', 'items', 'saman', 'samaan', 'cheez', 'cheeze', 'chahiye', 'chahie', 'chaiye', 'chahiyen', 'mujhe', 'mereko', 'humko', 'hamko', 'suno', 'sunna', 'zara', 'jara', 'dedo', 'dalo', 'daalo', 'lagao', 'nikalo', 'tolo', 'tol', 'abhi', 'pehle', 'pahle', 'bas', 'wahi', 'ab', 'aur', 'bhaiya', 'bhaisahab', 'uncle', 'aunty', 'hello', 'haan', 'achha', 'accha', 'theek', 'thik', 'okay', 'ok', 'yaar'].map(norm));
const TITLES = new Set(['ji', 'bhai', 'bhaiya', 'sir', 'madam', 'didi', 'uncle', 'aunty', 'sahab', 'saab', 'sahib', 'chacha', 'chachi', 'mama', 'kaka', 'devi', 'babu', 'lala', 'mam', 'behen', 'mausi', 'tau'].map(norm));
const N = (w) => norm(w);

// ---------- item index ----------
export function buildIndex(items = []) {
  const exact = new Map(), sk = new Map();
  for (const it of items) {
    for (const al of [it.name, ...(it.aliases || [])]) {
      const toks = String(al).split(/\s+/).filter(Boolean).map(norm).filter(Boolean);
      if (!toks.length) continue;
      const key = toks.join(' ');
      if (!exact.has(key)) exact.set(key, it);
      const sKey = toks.map(skel).join(' ');
      if (!sk.has(sKey)) sk.set(sKey, []);
      sk.get(sKey).push({ it, toks });
    }
  }
  return { exact, sk };
}

function matchItem(idx, nws, exactOnly = false) {
  // nws: array of normalised tokens (consecutive). returns item or null
  const key = nws.join(' ');
  if (idx.exact.has(key)) return idx.exact.get(key);
  if (exactOnly) return null; // number words (sava, do, chhe...) must never fuzzy-match a product
  const s = nws.map(skel).join(' ');
  if (s.replace(/ /g, '').length >= 2 && idx.sk.has(s)) {
    // same consonant skeleton AND at most 1 spelling edit per word (stops "kairi" -> "kheera", "pedha" -> "pad")
    const hit = idx.sk.get(s).find(c => c.toks.length === nws.length && c.toks.every((t, i) => t.length >= 4 && nws[i].length >= 4 && lev(t, nws[i]) <= 1));
    if (hit) return hit.it;
  }
  if (nws.length === 1 && nws[0].length >= 5) {
    for (const [k, it] of idx.exact) if (!k.includes(' ') && k.length >= 5 && k[0] === nws[0][0] && lev(k, nws[0]) <= 1) return it;
  }
  return null;
}

// ---------- tokenising ----------
function tokenise(text, idx) {
  let s = translit(String(text || '')).toLowerCase();
  s = s.replace(/₹/g, ' rs ').replace(/%/g, ' percent ').replace(/(\d),(\d{3})/g, '$1$2')
    .replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2');
  const raw = s.split(/[\s,;!?\-]+/).map(t => t.replace(/^\.+|\.+$/g, '')).filter(Boolean);
  const toks = raw.map(r => {
    if (/^\d+(\.\d+)?$/.test(r)) return { k: 'n', kind: 'val', v: parseFloat(r), digit: true, r };
    const nw = norm(r);
    if (!nw) return { k: 'skip', r, nw };
    if (NUMW.has(nw)) { const o = NUMW.get(nw); return { k: 'n', kind: o.kind, v: o.v, amb: AMBIG_NUM.has(nw), r, nw }; }
    if (UNITS.has(nw)) return { k: 'unit', u: UNITS.get(nw), r, nw };
    if (RS.has(nw)) return { k: 'rs', r, nw };
    if (PCT.has(nw)) return { k: 'pct', r, nw };
    if (PER.has(nw)) return { k: 'per', r, nw };
    if (DISC.has(nw)) return { k: 'disc', r, nw };
    if (PAY.has(nw)) return { k: 'pay', mode: PAY.get(nw), r, nw };
    if (TOT.has(nw)) return { k: 'tot', r, nw };
    if (LINK.has(nw)) return { k: 'link', r, nw };
    if (FILLER.has(nw)) return { k: 'skip', r, nw };
    return { k: 'w', r, nw };
  });
  // item n-gram matching over runs of unknown words (longest first)
  for (let i = 0; i < toks.length; i++) {
    if (!(toks[i].k === 'w' || (toks[i].k === 'n' && !toks[i].digit))) continue;
    for (let n = Math.min(4, toks.length - i); n >= 1; n--) {
      const seg = toks.slice(i, i + n);
      if (seg.some(t => !(t.k === 'w' || (t.k === 'n' && !t.digit)))) continue;
      const it = matchItem(idx, seg.map(t => t.nw), seg.some(t => t.k === 'n'));
      if (it) { toks.splice(i, n, { k: 'item', item: it, r: seg.map(t => t.r).join(' '), nw: seg[0].nw }); break; }
    }
  }
  // pav before kilo/litre = 0.25
  for (let i = 0; i < toks.length - 1; i++) {
    if (toks[i].k === 'unit' && toks[i].u === 'pav' && toks[i + 1].k === 'unit' && (toks[i + 1].u === 'kg' || toks[i + 1].u === 'l'))
      toks[i] = { k: 'n', kind: 'val', v: 0.25, r: toks[i].r };
  }
  return toks;
}

// ambiguous 'do' / 'nau' only count as numbers when a unit/item follows (not "daal do")
function resolveAmbiguous(toks) {
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.k !== 'n' || !t.amb) continue;
    const nx = toks[i + 1], pv = toks[i - 1];
    const nextOk = nx && (nx.k === 'unit' || (nx.kind === 'mult') || ((nx.k === 'item' || nx.k === 'w') && (!pv || pv.k !== 'item')));
    if (!nextOk) toks[i] = { k: 'skip', r: t.r, nw: t.nw };
  }
}

function collapseNumbers(toks) {
  const out = [];
  for (let i = 0; i < toks.length;) {
    if (toks[i].k !== 'n') { out.push(toks[i++]); continue; }
    let total = 0, cur = 0, k = i, prev = null, got = false;
    while (k < toks.length && toks[k].k === 'n') {
      const t = toks[k];
      if (t.kind === 'mult') {
        cur = (cur || 1) * t.v;
        if (t.v >= 1000) { total += cur; cur = 0; }
        prev = t; k++; got = true; continue;
      }
      if (t.kind === 'sava' || t.kind === 'mod') {
        const nx = toks[k + 1];
        if (nx && nx.k === 'n' && nx.kind === 'val' && !nx.digit) {
          if (prev && prev.kind === 'val') break;
          cur += nx.v + t.v; prev = nx; k += 2; got = true; continue;
        }
        if (t.kind === 'sava') { if (prev && prev.kind === 'val') break; cur += 1.25; prev = t; k++; got = true; continue; }
        break;
      }
      // plain value
      if (prev) {
        const ok = prev.kind === 'mult' ||
          (prev.kind === 'val' && !prev.digit && !t.digit && prev.v >= 20 && prev.v % 10 === 0 && t.v < 10);
        if (!ok) break;
      }
      cur += t.v; prev = t; k++; got = true;
    }
    if (!got) { out.push({ k: 'skip', r: toks[i].r }); i++; continue; }
    out.push({ k: 'num', v: Math.round((total + cur) * 1000) / 1000, r: toks.slice(i, k).map(t => t.r).join(' ') });
    i = k;
  }
  return out;
}

// ---------- customer / discount / payment extraction ----------
function takeNameBack(toks, c, max = 3) {
  const idxs = [];
  for (let i = c - 1; i >= 0 && idxs.length < max; i--) {
    if (toks[i].k !== 'w') break;
    idxs.unshift(i);
  }
  return idxs;
}
function takeNameFwd(toks, c, max = 3) {
  const idxs = [];
  for (let i = c + 1; i < toks.length && idxs.length < max; i++) {
    if (toks[i].k !== 'w') break;
    idxs.push(i);
  }
  return idxs;
}
const titleOnly = (toks, idxs) => idxs.length && idxs.every(i => TITLES.has(toks[i].nw));

function extractCustomer(toks) {
  const nm = (i) => toks[i] && toks[i].nw;
  let nameIdx = null, cueIdx = [];
  for (let c = 0; c < toks.length && !nameIdx; c++) {
    const t = toks[c];
    // "<name> ke liye|ke naam [par]|ke khate [me]|ka bill|ka khata"
    if (t.k === 'link' && (t.nw === N('ke') || t.nw === N('ka') || t.nw === N('ki'))) {
      const nx = nm(c + 1);
      const isCue = (t.nw === N('ke') && [N('liye'), N('lie'), N('naam')].includes(nx)) ||
        (t.nw === N('ke') && nx === N('khate')) ||
        (t.nw === N('ka') && (nx === N('bill') || nx === N('khata'))) ||
        (t.nw === N('ka') && toks[c + 1] && toks[c + 1].k === 'pay');
      if (isCue) {
        const idxs = takeNameBack(toks, c);
        if (idxs.length && !titleOnly(toks, idxs)) {
          nameIdx = idxs; cueIdx = [c, c + 1];
          if ([N('par'), N('pe')].includes(nm(c + 2))) cueIdx.push(c + 2);
        }
      }
    }
    // "<name> ko 2 kilo ..."
    if (!nameIdx && t.k === 'link' && t.nw === N('ko')) {
      const idxs = takeNameBack(toks, c);
      const nx = toks[c + 1];
      if (idxs.length && !titleOnly(toks, idxs) && nx && (nx.k === 'num' || nx.k === 'item')) { nameIdx = idxs; cueIdx = [c]; }
    }
    // "customer <name>", "naam <name>", "grahak <name>", "for <name>"
    if (!nameIdx && t.k === 'link' && [N('customer'), N('grahak'), N('naam'), N('name'), N('for')].includes(t.nw) && !(toks[c - 1] && toks[c - 1].nw === N('ke'))) {
      let f = c + 1; if (toks[f] && toks[f].k === 'link') f++; // "naam hai Ramesh"
      const idxs = []; for (let i = f; i < toks.length && idxs.length < 3 && toks[i].k === 'w'; i++) idxs.push(i);
      if (idxs.length) { nameIdx = idxs; cueIdx = []; for (let i = c; i < f; i++) cueIdx.push(i); }
    }
  }
  // leading "Ramesh ji ..." with a title and no cue
  if (!nameIdx) {
    const lead = []; for (let i = 0; i < toks.length && toks[i].k === 'w' && lead.length < 3; i++) lead.push(i);
    if (lead.length && lead.some(i => TITLES.has(toks[i].nw)) && !titleOnly(toks, lead)) nameIdx = lead;
  }
  if (!nameIdx) return null;
  const name = nameIdx.map(i => TITLES.has(toks[i].nw) && toks[i].nw === N('ji') ? 'ji' : toks[i].r).join(' ');
  [...nameIdx, ...cueIdx].forEach(i => { toks[i] = { k: 'skip', r: toks[i].r, nw: toks[i].nw }; });
  return name.replace(/\b\w/g, m => m.toUpperCase());
}

function extractDiscount(toks) {
  for (let d = 0; d < toks.length; d++) {
    if (toks[d].k !== 'disc') continue;
    const isNum = (i) => toks[i] && toks[i].k === 'num';
    const unit = (i) => toks[i] && (toks[i].k === 'pct' ? 'pct' : toks[i].k === 'rs' ? 'flat' : null);
    let val = null, type = 'flat', span = [];
    if (isNum(d + 1)) { val = toks[d + 1].v; span = [d, d + 1]; const u = unit(d + 2); if (u) { type = u; span.push(d + 2); } }
    else if (isNum(d - 1) || (unit(d - 1) && isNum(d - 2))) {
      if (isNum(d - 1)) { val = toks[d - 1].v; span = [d - 1, d]; }
      else { val = toks[d - 2].v; type = unit(d - 1); span = [d - 2, d - 1, d]; }
    }
    if (val != null) { span.forEach(i => { toks[i] = { k: 'skip', r: toks[i].r }; }); return { type, value: val }; }
  }
  return null;
}

// Words that are not in the item master but sit next to a quantity / price become a *new item*
// ("2 kilo gobhi 40 rupaye kilo", "kachi kairi 60 rupaye kilo"). Max 3 words per name.
function mergeUnknown(toks) {
  const out = []; let i = 0;
  const cap = (ws) => ws.map(w => w.r).join(' ').replace(/\b\w/g, m => m.toUpperCase());
  while (i < toks.length) {
    if (toks[i].k !== 'w') { out.push(toks[i++]); continue; }
    let j = i; while (j < toks.length && toks[j].k === 'w') j++;
    const run = toks.slice(i, j), prev = out[out.length - 1], prev2 = out[out.length - 2], next = toks[j];
    const afterQty = prev && (prev.k === 'unit' || prev.k === 'num' || prev.k === 'rs' || (prev.k === 'link' && prev2 && (prev2.k === 'unit' || prev2.k === 'rs')));
    const beforeNum = next && next.k === 'num';
    if (afterQty || beforeNum) {
      const take = afterQty ? run.slice(0, 3) : run.slice(-3);
      const rest = afterQty ? run.slice(3) : run.slice(0, Math.max(run.length - 3, 0));
      if (!afterQty) rest.forEach(t => out.push(t));
      out.push({ k: 'item', item: null, name: cap(take), r: take.map(t => t.r).join(' '), nw: take[0].nw });
      if (afterQty) rest.forEach(t => out.push(t));
    } else run.forEach(t => out.push(t));
    i = j;
  }
  return out;
}

// ---------- main ----------
export function parseBill(text, { items = [], customers = [] } = {}) {
  const idx = buildIndex(items);
  let toks = tokenise(text, idx);
  resolveAmbiguous(toks);
  toks = collapseNumbers(toks);
  // "rs 50" -> "50 rs"
  for (let i = 0; i < toks.length - 1; i++) if (toks[i].k === 'rs' && toks[i + 1].k === 'num' && !(toks[i - 1] && toks[i - 1].k === 'num')) { const a = toks[i]; toks[i] = toks[i + 1]; toks[i + 1] = a; i++; }

  const discount = extractDiscount(toks);
  let payment = null;
  toks.forEach((t, i) => { if (t.k === 'pay') { payment = t.mode; } });
  const customerName = extractCustomer(toks);
  for (let i = 0; i < toks.length; i++) if (toks[i].k === 'pay') toks[i] = { k: 'skip', r: toks[i].r };
  // titles / stray noise never become items
  toks.forEach((t, i) => { if (t.k === 'w' && TITLES.has(t.nw)) toks[i] = { k: 'skip', r: t.r, nw: t.nw }; });
  const live = mergeUnknown(toks.filter(t => t.k !== 'skip'));

  const lines = [], leftovers = [];
  let pendRate = null, pendAmt = null;
  const isNum = (t) => t && t.k === 'num', isUnit = (t) => t && t.k === 'unit', isRs = (t) => t && t.k === 'rs', isItem = (t) => t && t.k === 'item';
  const nameOf = (t) => (t.item ? t.item.name : t.name);
  const itemFirst = live.length > 0 && live[0].k === 'item' && !!live[0].item; // "daal 2 kilo chawal 3 kilo" style
  // money phrase at j: "[kul] 40 [rupaye] [per|kilo] [kul]". Bare numbers only when allowed and not a qty/next line.
  const readMoney = (j, bare) => {
    let k = j, total = false;
    if (live[k] && live[k].k === 'tot') { total = true; k++; }
    if (!isNum(live[k])) return null;
    const amt = live[k].v; k++;
    if (isRs(live[k])) k++;
    else if (!(bare || total) || isUnit(live[k]) || isItem(live[k]) || isNum(live[k])) return null;
    let unit = null, per = false;
    if (live[k] && live[k].k === 'link' && live[k + 1] && live[k + 1].k === 'per') k++;
    if (live[k] && live[k].k === 'per') { per = true; k++; if (live[k] && live[k].k === 'link' && live[k].nw === N('se')) k++; }
    if (isUnit(live[k])) { unit = live[k].u; per = true; k++; }
    if (live[k] && live[k].k === 'tot') { total = true; k++; }
    return { amt, unit, per, total, end: k };
  };
  const apply = (l, m) => { if (m.total) l.totalAmt = m.amt; else { l.rate = m.amt; l.rateUnit = m.unit; } };
  const newLine = (t, qty, unit, qtyGiven) => {
    const l = { item: t.item, name: nameOf(t), qty, unit, qtyGiven, rate: null, rateUnit: null, totalAmt: null, amountOnly: pendAmt, raw: t.r };
    if (pendRate) apply(l, pendRate); pendRate = pendAmt = null; lines.push(l); return l;
  };
  let i = 0;
  while (i < live.length) {
    const t = live[i];
    if (t.k === 'tot' || (isNum(t) && isRs(live[i + 1]))) {
      const m = readMoney(i, true);
      if (!m) { i++; continue; }
      const e = m.end;
      if (!m.per && !m.total && live[e] && live[e].k === 'link' && [N('ka'), N('ki')].includes(live[e].nw) && isItem(live[e + 1])) { pendAmt = m.amt; i = e + 1; continue; } // "50 rupaye ka tel"
      const last = lines[lines.length - 1];
      if (last && last.rate == null && last.totalAmt == null && last.amountOnly == null) apply(last, m); else pendRate = m;
      i = e; continue;
    }
    if (isNum(t)) {                                   // quantity first: "2 kilo daal", "2 maggi"
      let j = i + 1, unit = null;
      if (isUnit(live[j])) { unit = live[j].u; j++; }
      if (live[j] && live[j].k === 'link' && isItem(live[j + 1])) j++;
      if (isItem(live[j])) {
        const l = newLine(live[j], t.v, unit, true); j++;
        const m = readMoney(j, true); if (m) { apply(l, m); j = m.end; }
        i = j; continue;
      }
      leftovers.push(unit ? `${t.r} ${live[i + 1].r}` : t.r); i = unit ? i + 2 : i + 1; continue;
    }
    if (isItem(t)) {                                  // item first: "daal 2 kilo", "gobhi 40 rupaye kilo 2 kilo"
      let j = i + 1, qty = null, unit = null, m = null;
      if (isNum(live[j]) && isRs(live[j + 1])) { m = readMoney(j, false); j = m.end; }
      const nextIsItem = (k) => isItem(live[k]) || (live[k] && live[k].k === 'link' && isItem(live[k + 1]));
      if (isNum(live[j]) && isUnit(live[j + 1]) && (itemFirst || !nextIsItem(j + 2))) { qty = live[j].v; unit = live[j + 1].u; j += 2; }
      else if (!m && t.item && isNum(live[j]) && !isRs(live[j + 1]) && !isItem(live[j + 1]) && !isUnit(live[j + 1])) { qty = live[j].v; j++; }
      if (!m) { m = readMoney(j, true); if (m) j = m.end; }
      if (!t.item && qty == null && !m && pendAmt == null) { leftovers.push(nameOf(t)); i++; continue; }  // stray word, not a product
      const l = newLine(t, qty ?? 1, unit, qty != null); if (m) apply(l, m);
      i = j; continue;
    }
    if (t.k === 'w') leftovers.push(t.r);
    i++;
  }

  // resolve customer against saved customers
  let customerMatches = [];
  if (customerName) {
    const first = norm(customerName.split(' ')[0]), full = customerName.split(' ').map(norm).join(' ');
    customerMatches = customers.filter(c => c.name.split(' ').map(norm).join(' ') === full);
    if (!customerMatches.length) customerMatches = customers.filter(c => { const cn = norm(c.name.split(' ')[0]); return cn === first || skel(cn) === skel(first); });
  }
  const matched = lines.filter(l => l.item).length, unknown = lines.length - matched;
  return { lines, customerName, customerMatches, payment, discount, leftovers, score: matched * 3 + unknown + (customerName ? 1 : 0) + (payment ? 1 : 0) - leftovers.length };
}

// ---------- units & price resolution ----------
const FACT = { kg: ['m', 1], g: ['m', 0.001], pav: ['m', 0.25], l: ['v', 1], ml: ['v', 0.001] };
export function convertQty(qty, from, to) {
  if (!from || !to || from === to) return { qty, ok: true };
  if (from === 'dz' && ['pc', 'pkt', 'btl'].includes(to)) return { qty: qty * 12, ok: true };
  const a = FACT[from], b = FACT[to];
  if (a && b && a[0] === b[0]) return { qty: Math.round(qty * a[1] / b[1] * 1000) / 1000, ok: true };
  const countish = ['pc', 'pkt', 'btl', 'box', 'bag', 'dz'];
  if (countish.includes(from) && countish.includes(to)) return { qty, ok: true };
  return { qty, ok: false };
}

// Turn parser output into editable bill lines with prices.
// Spoken price wins over master/customer price. Works for items that are NOT in the master too.
const r2 = (n) => Math.round(n * 100) / 100;
const SMALL = new Set(['g', 'ml', 'pav']);
export function resolveLines(parsed, { customer = null } = {}) {
  return parsed.lines.map(l => {
    const it = l.item;
    let unit = it ? it.unit : (l.unit || l.rateUnit || 'pc');
    let qty = l.qty ?? 1, warn = null;
    if (it && l.unit) { const c = convertQty(qty, l.unit, it.unit); qty = c.qty; if (!c.ok) warn = 'unit_mismatch'; }
    if (!it && SMALL.has(unit)) { const base = unit === 'ml' ? 'l' : 'kg'; qty = convertQty(qty, unit, base).qty; unit = base; }
    let rate = null, rateSource = null;
    if (l.totalAmt != null) { rate = r2(l.totalAmt / (qty || 1)); rateSource = 'voice'; }
    else if (l.rate != null) {
      rate = l.rate; rateSource = 'voice';
      if (l.rateUnit) { if (l.rateUnit !== unit) { const c = convertQty(1, l.rateUnit, unit); if (c.ok && c.qty) rate = r2(l.rate / c.qty); } }
      else if (l.unit && SMALL.has(l.unit)) rate = r2(l.rate / (qty || 1)); // "250 gram dhaniya 10 rupaye" = Rs10 for that much
    } else if (it) {
      const special = customer && customer.rates && customer.rates[it.id];
      if (special != null) { rate = special; rateSource = 'customer'; } else if (it.price != null) { rate = it.price; rateSource = 'master'; }
    }
    if (l.amountOnly != null) {
      if (rate) { qty = Math.round(l.amountOnly / rate * 1000) / 1000; }
      else { rate = l.amountOnly; qty = 1; rateSource = 'voice'; }
    }
    return { itemId: it ? it.id : null, name: it ? it.name : l.name, qty, unit, rate, rateSource, warn, unknown: !it };
  });
}

// ---------- voice questions ("aaj kitni bikri hui?") ----------
export function detectQuery(text, { customers = [] } = {}) {
  const toks = String(translit(text)).toLowerCase().split(/[\s,?!.]+/).filter(Boolean).map(norm);
  const has = (...ws) => ws.some(w => toks.includes(norm(w)));
  const asks = has('kitna', 'kitni', 'kitne', 'kya', 'batao', 'bataiye', 'dikhao', 'dikha', 'show', 'how', 'what', 'bata', 'hai', 'hui', 'hua', 'huye');
  if (!asks) return null;
  const hasQty = toks.some(t => /^\d+/.test(t) || NUMW.has(t)) && toks.some(t => UNITS.has(t));
  if (hasQty) return null; // looks like a bill line
  let period = 'today';
  if (has('kal', 'yesterday')) period = 'yesterday';
  else if (has('hafte', 'hafta', 'week', 'saptah')) period = 'week';
  else if (has('mahine', 'mahina', 'month', 'maah')) period = 'month';
  if (has('munafa', 'profit', 'fayda', 'naafa', 'labh')) return { type: 'profit', period };
  if (has('bikri', 'sale', 'sales', 'becha', 'bika', 'bikra', 'kamai', 'bikre')) return { type: 'sales', period };
  if (has('udhaar', 'udhar', 'baaki', 'baki', 'khata', 'due', 'credit')) {
    const name = customers.find(c => c.name.split(' ').some(p => p.length > 2 && toks.includes(norm(p))));
    return { type: 'udhaar', customer: name || null };
  }
  if (has('stock', 'khatam', 'kam')) return { type: 'stock', itemWords: toks };
  if (has('zyada', 'sabse', 'best', 'top')) return { type: 'top' };
  return null;
}
