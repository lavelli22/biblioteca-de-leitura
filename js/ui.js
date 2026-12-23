// Peças da tela. h`...` escapa todo valor inserido; só o que nasce de outro h`...` entra como HTML.
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const out = v => v == null || v === false || v === true ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(out).join('') : String(v).replace(/[&<>"']/g, c => MAP[c]);
export const h = (p, ...v) => new Safe(p.reduce((a, s, i) => a + s + (i < v.length ? out(v[i]) : ''), ''));
export const $ = (s, r = document) => r.querySelector(s);

const P = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', shelf: 'M5 4h4v16H5zM9 7h4v13H9zM14.2 7.6l3.8-1 3.3 12.4-3.9 1z', quote: 'M4 6h16v11h-8l-4 3.5V17H4zM8 10h8M8 13h5', word: 'M4 19l5-13 5 13M6 14.500h6M15 19c0-6 5-6 5-2s-5 3-5 0M20 12v7', rank: 'M4 20v-7h5v7M9.500 20V5h5v15M15 20v-10h5v10',
  plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', check: 'M5 12.500l4.500 4.500L19 7.500', search: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13M15.500 15.500L20 20', edit: 'M4 20l1-4L16 5l3 3L8 19z', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', dice: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01',
};
export const icon = n => h`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
export const marker = 'M14 4l6 6-9 9H5v-6z';

export function toast(msg, bad) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.setAttribute('role', bad ? 'alert' : 'status'); t.textContent = msg;
  ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(t); setTimeout(() => t.remove(), bad ? 6000 : 3000);
}
// Diálogo criado na hora e retirado da página ao fechar, para não sobrar campo duplicado.
export function sheet(title, body, { form = false, cls = '' } = {}) {
  const d = document.createElement('dialog'); d.className = 'sheet ' + cls; d.setAttribute('aria-label', title);
  d.innerHTML = h`<div class="sheet-top"><h2>${title}</h2><button type="button" class="ico" data-a="close" aria-label="Fechar">${icon('x')}</button></div><div class="sheet-body">${body}</div>`;
  // O evento "close" pode atrasar; por isso a limpeza roda na hora, uma vez só (o evento cobre a tecla Esc).
  let ended = false; const native = d.close.bind(d), end = () => { if (ended) return; ended = true; d.remove(); if (!$('dialog[open]')) document.documentElement.classList.remove('locked'); d.onend?.(); };
  d.close = () => { native(); end(); }; d.addEventListener('close', end);
  if (!form) d.addEventListener('click', e => { if (e.target === d) d.close(); });
  document.body.append(d); document.documentElement.classList.add('locked'); d.showModal(); return d;
}
export function ask(title, text, yes, danger) {
  return new Promise(ok => {
    const d = sheet(title, h`<p>${text}</p><div class="row"><button type="button" class="btn" data-a="close">Cancelar</button><button type="button" class="btn ${danger ? 'danger' : 'main'}" data-yes>${yes}</button></div>`, { cls: 'small' });
    let v = false; d.onend = () => ok(v); $('[data-yes]', d).onclick = () => { v = true; d.close(); };
  });
}
