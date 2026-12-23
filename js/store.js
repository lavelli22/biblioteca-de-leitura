// Dados no próprio aparelho (IndexedDB, o banco interno do navegador). A memória espelha o banco.
import { GENRES, parseBackup, today } from './logic.js';
const LISTS = ['books', 'quotes', 'words', 'logs'];
export const S = { books: new Map(), quotes: new Map(), words: new Map(), logs: new Map(), meta: {} };
export const all = k => [...S[k].values()];
export const uid = () => Date.now().toString(36) + '-' + [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(36)).join('');
let db; const DEFAULTS = { goals: { year: 12, day: 20 }, card: GENRES.map(g => g.id), lastBackup: '', usage: { d: '', n: 0 }, dayQuote: { d: '', id: '' }, hideInstall: false };

export async function open() {
  db = await new Promise((ok, no) => {
    const r = indexedDB.open('biblioteca-leitura', 1);
    r.onupgradeneeded = () => { for (const k of LISTS) r.result.createObjectStore(k, { keyPath: 'id' }); r.result.createObjectStore('meta'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('Feche as outras abas do app.'));
  });
  db.onversionchange = () => db.close(); await load();
}
async function load() {
  const t = db.transaction([...LISTS, 'meta']), get = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const m = t.objectStore('meta'), jobs = LISTS.map(k => get(t.objectStore(k).getAll()).then(l => { S[k] = new Map(l.map(x => [x.id, x])); }));
  const [keys, vals] = await Promise.all([get(m.getAllKeys()), get(m.getAll()), ...jobs]);
  S.meta = { ...structuredClone(DEFAULTS), ...Object.fromEntries(keys.map((k, i) => [k, vals[i]])) };
}
function write(stores, work) {
  return new Promise((ok, no) => { const t = db.transaction(stores, 'readwrite'); t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error || new Error('Não foi possível gravar.')); work(t); });
}
// ops: [['books', objeto], ['logs', null, id]] — tudo grava junto ou nada grava.
export async function save(ops) {
  const now = Date.now(), list = ops.map(([k, o, id]) => [k, o && { ...o, created: o.created || now, upd: now }, id]);
  await write([...new Set(list.map(o => o[0]))], t => { for (const [k, o, id] of list) o ? t.objectStore(k).put(o) : t.objectStore(k).delete(id); });
  for (const [k, o, id] of list) o ? S[k].set(o.id, o) : S[k].delete(id);
}
export async function setMeta(o) { await write(['meta'], t => { for (const k in o) t.objectStore('meta').put(o[k], k); }); Object.assign(S.meta, o); }

export const backup = () => JSON.stringify({ app: 'biblioteca-leitura', version: 1, date: today(), data: { ...Object.fromEntries(LISTS.map(k => [k, all(k)])), goals: S.meta.goals, card: S.meta.card } });
export async function restore(text, replace) {
  const b = parseBackup(text);
  await write([...LISTS, 'meta'], t => {
    for (const k of LISTS) {
      const s = t.objectStore(k); if (replace) s.clear();
      for (const o of b[k]) { const mine = S[k].get(o.id); if (replace || !mine || (o.upd || 0) > (mine.upd || 0)) s.put(o); }
    }
    if (replace) { t.objectStore('meta').put(b.goals, 'goals'); if (b.card.length) t.objectStore('meta').put(b.card, 'card'); }
  });
  await load(); return b;
}
