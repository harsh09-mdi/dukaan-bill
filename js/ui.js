// Tiny UI toolkit: escaping, toasts, bottom sheets, click delegation, speech output.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const acts = {};      // click handlers:  data-act="name"
export const inputs = {};    // input handlers:  data-input="name"
export const changes = {};   // change handlers: data-change="name"
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && acts[el.dataset.act]) { e.preventDefault(); acts[el.dataset.act](el, e); }
});
document.addEventListener('input', (e) => { const el = e.target.closest('[data-input]'); if (el && inputs[el.dataset.input]) inputs[el.dataset.input](el, e); });
document.addEventListener('change', (e) => { const el = e.target.closest('[data-change]'); if (el && changes[el.dataset.change]) changes[el.dataset.change](el, e); });

let toastTimer;
export function toast(msg, kind = '') {
  const t = $('#toast'); t.textContent = msg; t.className = 'show ' + kind;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, 2600);
}

// ----- bottom sheets (stackable) -----
const stack = [];
export function openSheet(html, { title = '', onMount, onClose, wide = false, id = '' } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet-back" data-close></div><section class="sheet${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <header class="sheet-head"><h2>${esc(title)}</h2><button class="x" data-close aria-label="Band karo">✕</button></header>
    <div class="sheet-body">${html}</div></section>`;
  $('#sheets').appendChild(wrap);
  const api = {
    el: wrap, body: $('.sheet-body', wrap), id,
    close() { const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1); wrap.classList.remove('in'); setTimeout(() => wrap.remove(), 180); onClose && onClose(); },
    set(html) { $('.sheet-body', wrap).innerHTML = html; },
  };
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) api.close(); });
  stack.push(api); requestAnimationFrame(() => wrap.classList.add('in'));
  onMount && onMount(api);
  return api;
}
export const closeTopSheet = () => stack.length && stack[stack.length - 1].close();
export const closeAllSheets = () => [...stack].forEach(s => s.close());
export const topSheet = () => stack[stack.length - 1];

export function confirmBox(msg, okLabel = 'Haan') {
  return new Promise(res => {
    let done = false;
    const s = openSheet(`<p class="big">${esc(msg)}</p><div class="row gap"><button class="btn ghost grow" data-close>Nahi</button><button class="btn danger grow" id="cfm-ok">${esc(okLabel)}</button></div>`,
      { title: 'Pakka?', onClose: () => { if (!done) res(false); } });
    $('#cfm-ok', s.el).onclick = () => { done = true; res(true); s.close(); };
  });
}
export function promptBox(label, { value = '', type = 'text', title = '', ok = 'Theek hai', placeholder = '' } = {}) {
  return new Promise(res => {
    let done = false;
    const s = openSheet(`<label class="field"><span>${esc(label)}</span><input id="pb-in" type="${type}" inputmode="${type === 'number' ? 'decimal' : 'text'}" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off"></label>
      <div class="row gap"><button class="btn ghost grow" data-close>Raho</button><button class="btn primary grow" id="pb-ok">${esc(ok)}</button></div>`,
      { title: title || label, onClose: () => { if (!done) res(null); }, onMount: (a) => setTimeout(() => $('#pb-in', a.el).focus(), 250) });
    const go = () => { done = true; res($('#pb-in', s.el).value); s.close(); };
    $('#pb-ok', s.el).onclick = go; $('#pb-in', s.el).onkeydown = (e) => { if (e.key === 'Enter') go(); };
  });
}

export const formObj = (root) => Object.fromEntries(new FormData(root).entries());

// ----- speech output (confirmation / answers) -----
export function say(text, lang = 'hi-IN') {
  try {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = 0.95;
    const v = speechSynthesis.getVoices().find(v => v.lang === lang) || speechSynthesis.getVoices().find(v => v.lang.startsWith('hi'));
    if (v) u.voice = v; speechSynthesis.speak(u);
  } catch { /* ignore */ }
}
export const buzz = (ms = 25) => { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* ignore */ } };
export const wa = (phone, text) => `https://wa.me/${phone ? '91' + String(phone).replace(/\D/g, '').slice(-10) : ''}?text=${encodeURIComponent(text)}`;
export const sms = (phone, text) => `sms:${phone ? '+91' + String(phone).replace(/\D/g, '').slice(-10) : ''}?body=${encodeURIComponent(text)}`;

// router hooks (set by app.js) so views can ask for a re-render / navigation without circular imports
export const nav = { rerender: () => {}, go: () => {} };
