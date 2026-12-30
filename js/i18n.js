// App-language (UI text) switcher. The app is written in Hinglish; every other language is a dictionary
// keyed by the Hinglish source text. Missing entries fall back to English, then to the original text.
// Works on the DOM (text nodes + placeholder/title/aria-label) so every screen is covered, and a
// MutationObserver translates screens that are drawn later (sheets, lists, toasts).
import { PACKS, LANGS } from './i18n/packs.js';
export { LANGS };

let lang = 'hinglish', dict = null, en = null, rules = [], obs = null, busy = false;
export const missing = new Set();           // used by tests to find untranslated text
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']);
const hasLetters = (s) => /[A-Za-zऀ-෿]/.test(s);

function compile(map) {
  // keys containing {n} style holes become regex rules: "{n} item" -> /^(.+?) item$/
  const exact = new Map(), rs = [];
  for (const [k, v] of Object.entries(map || {})) {
    if (/\{\w+\}/.test(k)) {
      const names = []; const re = '^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, (_, n) => { names.push(n); return '(.+?)'; }) + '$';
      rs.push({ re: new RegExp(re), names, out: v });
    } else exact.set(k, v);
  }
  return { exact, rs };
}
let D = { exact: new Map(), rs: [] }, E = { exact: new Map(), rs: [] };

function lookup(table, s) {
  const hit = table.exact.get(s); if (hit !== undefined) return hit;
  for (const r of table.rs) { const m = s.match(r.re); if (m) return r.out.replace(/\{(\w+)\}/g, (_, n) => { const v = m[1 + r.names.indexOf(n)] || ''; return tr(v, true); }); }
  return undefined;
}
/** Translate one string (the whole string, or a piece of it). */
export function tr(src, quiet) {
  if (lang === 'hinglish' || !src) return src;
  const t = src.trim(); if (!t || !hasLetters(t)) return src;
  let out = lookup(D, t); if (out === undefined && en) out = lookup(E, t);
  if (out === undefined) { if (!quiet) missing.add(t); return src; }
  return src.replace(t, out);
}
const original = new WeakMap();             // node -> original Hinglish text (so we can switch language again)

function doText(n) {
  if (n.parentNode && SKIP.has(n.parentNode.nodeName)) return;
  const cur = n.nodeValue; let o = original.get(n);
  if (o === undefined || (cur !== o && cur !== o.__shown)) { o = { v: cur }; original.set(n, o); }
  const out = lang === 'hinglish' ? o.v : tr(o.v);
  if (out !== cur) { o.__shown = out; n.nodeValue = out; }
}
function doEl(el) {
  if (el.nodeType !== 1 || SKIP.has(el.nodeName)) return;
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const key = '__o_' + a; const cur = el.getAttribute(a);
    if (el[key] === undefined || (cur !== el[key].v && cur !== el[key].shown)) el[key] = { v: cur };
    const out = lang === 'hinglish' ? el[key].v : tr(el[key].v);
    if (out !== cur) { el[key].shown = out; el.setAttribute(a, out); }
  }
  if (el.nodeName === 'INPUT' && (el.type === 'button' || el.type === 'submit') && el.value) { /* values are data, leave */ }
}
function walk(root) {
  if (root.nodeType === 3) return doText(root);
  if (root.nodeType !== 1) return;
  doEl(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? doText(n) : doEl(n);
}
export function applyAll() { if (!document.body) return; busy = true; try { walk(document.body); document.title = lang === 'hinglish' ? (document.title) : document.title; } finally { busy = false; } }

export function setLang(code) {
  if (!LANGS.some(l => l.code === code)) code = 'hinglish';
  lang = code;
  const pack = PACKS[code] || null;
  D = compile(pack); E = compile(PACKS.en);
  en = code !== 'en' && code !== 'hinglish' ? PACKS.en : null;
  const meta = LANGS.find(l => l.code === code);
  document.documentElement.lang = meta.html;
  applyAll();
}
export const getLang = () => lang;
export function startI18n(code) {
  setLang(code || 'hinglish');
  if (obs) return;
  obs = new MutationObserver((muts) => {
    if (busy || lang === 'hinglish') return;
    busy = true;
    try { for (const m of muts) { if (m.type === 'childList') m.addedNodes.forEach(walk); else if (m.type === 'characterData') doText(m.target); else if (m.type === 'attributes') doEl(m.target); } } finally { busy = false; }
  });
  obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
