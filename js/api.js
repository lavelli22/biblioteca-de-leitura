// Serviços gratuitos da internet. Tudo que volta é tratado como texto puro.
import { fold, guessGenre } from './logic.js';
export const DAILY = 5000; // limite diário por conexão informado pelo MyMemory
async function get(url) {
  if (!navigator.onLine) throw new Error('Sem internet. Você pode preencher à mão.');
  let r; try { r = await fetch(url, { signal: AbortSignal.timeout(20000), referrerPolicy: 'no-referrer', credentials: 'omit' }); }
  catch (e) { throw new Error(e.name === 'TimeoutError' ? 'O serviço demorou demais. Tente de novo ou preencha à mão.' : 'Não consegui falar com o serviço. Confira a internet ou preencha à mão.'); }
  if (r.status === 404) return null;
  if (r.status === 429) throw new Error('O serviço gratuito chegou ao limite de uso. Tente mais tarde ou preencha à mão.');
  if (!r.ok) throw new Error('O serviço está fora do ar agora. Tente mais tarde ou preencha à mão.');
  try { return await r.json(); } catch { throw new Error('O serviço respondeu algo que não entendi. Tente de novo.'); }
}
// Documento separado da página: decodifica &#39; e afins sem executar nada.
const plain = s => new DOMParser().parseFromString(String(s ?? ''), 'text/html').documentElement.textContent.replace(/\s+/g, ' ').trim();
const bytes = s => new TextEncoder().encode(s).length;

export function split(text, max = 480) { // o serviço aceita até 500 bytes por vez
  const out = []; let cur = '';
  const add = (p, sep) => { if (bytes(cur + sep + p) <= max) cur = cur ? cur + sep + p : p; else { if (cur) out.push(cur); cur = p; } };
  for (const s of text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?…;:])\s+/)) {
    if (bytes(s) <= max) { add(s, ' '); continue; }
    for (const w of s.split(' ')) { if (bytes(w) <= max) add(w, ' '); else for (const c of w.match(/.{1,100}/gu)) add(c, ''); }
  }
  if (cur) out.push(cur); return out;
}
const cache = new Map();
export async function translate(text, count) {
  const out = [], alts = [];
  for (const part of split(text)) {
    if (!cache.has(part)) {
      const j = await get('https://api.mymemory.translated.net/get?langpair=en%7Cpt-br&q=' + encodeURIComponent(part)); await count?.(part.length);
      const t = plain(j?.responseData?.translatedText);
      if (j?.quotaFinished || /MYMEMORY WARNING|USED ALL AVAILABLE/i.test(t) || +j?.responseStatus === 429) throw new Error('Acabou o limite gratuito de hoje. Amanhã volta; por enquanto, escreva a tradução à mão.');
      if (+j?.responseStatus !== 200 || !t) throw new Error('O serviço não conseguiu traduzir. Escreva a tradução à mão.');
      const same = (Array.isArray(j.matches) ? j.matches : []).filter(m => fold(plain(m.segment)) === fold(part)).map(m => plain(m.translation));
      cache.set(part, { t, same });
    }
    const c = cache.get(part); out.push(c.t); alts.push(c.t, ...c.same);
  }
  const seen = new Set(), uniq = out.length === 1 ? alts.filter(a => a && a.length < 80 && !seen.has(fold(a)) && seen.add(fold(a))) : [];
  return { text: out.join(' '), alts: uniq.slice(0, 4) };
}

const CLASSES = /substantivo|adjetivo|verbo|adv[ée]rbio|pronome|preposi|conjun|interjei|locu|forma|numeral|artigo|contra[çc]/i;
export function wiktionary(extract) {
  const pt = String(extract || '').split(/^= (?=[^=])/m).find(s => /^Português/.test(s)); if (!pt) return '';
  const out = [];
  for (const sec of pt.split(/^== (?=[^=])/m).slice(1)) {
    const [head, ...body] = sec.split(/^=== /m)[0].split('\n'), name = head.replace(/[=\d]/g, '').trim(); if (!CLASSES.test(name)) continue;
    const lines = body.map(l => l.trim()).filter(Boolean).slice(1, 5); if (lines.length) out.push(`(${name.toLowerCase()}) ${lines.join('; ')}`);
  }
  return out.join('\n').slice(0, 900);
}
export async function define(word) {
  const w = word.trim().toLowerCase(); let err;
  try {
    const j = await get('https://api.dicionario-aberto.net/word/' + encodeURIComponent(w)), out = [];
    for (const e of Array.isArray(j) ? j.slice(0, 3) : []) for (const s of new DOMParser().parseFromString(String(e.xml || ''), 'text/xml').querySelectorAll('sense')) {
      const d = [...s.querySelectorAll('def')].map(x => x.textContent.trim().split(/\n+/).join('; ')).join('; ').replace(/_/g, '').replace(/\s+/g, ' ').replace(/\.;/g, ';'); const g = s.querySelector('gramGrp')?.textContent.trim();
      if (d) out.push((g ? `(${g}) ` : '') + d);
    }
    if (out.length) return { text: out.slice(0, 4).join('\n').slice(0, 900), source: 'Dicionário Aberto' };
  } catch (e) { err = e; }
  const k = await get('https://pt.wiktionary.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=extracts&explaintext=1&titles=' + encodeURIComponent(w)).catch(e => { throw err || e; });
  const text = wiktionary(Object.values(k?.query?.pages || {})[0]?.extract);
  if (text) return { text, source: 'Wikcionário' };
  throw err || new Error('Não achei essa palavra. Tente a forma do dicionário (singular, verbo no infinitivo) ou escreva o significado.');
}

const num = v => Number.isFinite(+v) && +v > 0 ? Math.round(+v) : 0, list = v => Array.isArray(v) ? v.filter(x => typeof x === 'string') : [];
export async function findBooks(q, subject) {
  const isbn = q.replace(/[\s-]/g, ''), out = [];
  if (!subject && /^(\d{13}|\d{9}[\dXx])$/.test(isbn)) {
    const b = await get('https://brasilapi.com.br/api/isbn/v1/' + isbn).catch(() => null);
    if (b?.title) out.push({ title: String(b.title), author: list(b.authors).join('; '), pages: num(b.page_count), year: num(b.year), cover: 0, genre: guessGenre(list(b.subjects)) });
  }
  const query = subject ? `subject:"${subject}" language:por` : q;
  const j = await get('https://openlibrary.org/search.json?limit=20&lang=pt' + (subject ? '&sort=readinglog' : '') + '&fields=key,title,author_name,cover_i,number_of_pages_median,first_publish_year,subject,editions,editions.title,editions.cover_i,editions.language&q=' + encodeURIComponent(query)).catch(e => { if (out.length) return null; throw e; });
  for (const d of Array.isArray(j?.docs) ? j.docs : []) {
    const e = d.editions?.docs?.[0], pt = list(e?.language).includes('por');
    const r = { title: String((pt && e.title) || d.title || ''), author: list(d.author_name).slice(0, 3).join('; '), pages: num(d.number_of_pages_median), year: num(d.first_publish_year), cover: num((pt && e.cover_i) || d.cover_i), genre: guessGenre(list(d.subject)) };
    if (!r.title) continue;
    const twin = out.find(o => fold(o.title) === fold(r.title) && fold(o.author) === fold(r.author)); if (twin) { twin.cover ||= r.cover; twin.pages ||= r.pages; } else out.push(r);
  }
  return out;
}
