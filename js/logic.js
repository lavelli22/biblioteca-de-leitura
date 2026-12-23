// Regras do app, sem tela e sem banco (testadas em tests/logic.test.mjs).
export const GENRES = [
  ['romance', 'Romance', '#8a3550', 'fiction'], ['conto', 'Conto e crônica', '#9a4a2f', 'short stories'], ['poesia', 'Poesia', '#6b4a94', 'poetry'],
  ['teatro', 'Teatro', '#a03c3c', 'drama'], ['biografia', 'Biografia e memórias', '#7a5a22', 'biography'], ['ciencia', 'Ciência', '#1f6b7a', 'science'],
  ['historia', 'História', '#6d5140', 'history'], ['filosofia', 'Filosofia', '#4b5568', 'philosophy'], ['psicologia', 'Psicologia', '#2f7361', 'psychology'],
  ['fantasia', 'Fantasia', '#3f6b35', 'fantasy fiction'], ['ficcao', 'Ficção científica', '#3557a0', 'science fiction'], ['policial', 'Policial e suspense', '#33475b', 'detective and mystery stories'],
  ['terror', 'Terror', '#503246', 'horror'], ['quadrinhos', 'Quadrinhos', '#a8431f', 'comics & graphic novels'], ['infantojuvenil', 'Infantojuvenil', '#8f3f7a', 'juvenile fiction'],
].map(([id, name, color, subject]) => ({ id, name, color, subject }));
export const OTHER = { id: 'outro', name: 'Outro', color: '#5c5c68' };
export const genre = id => GENRES.find(g => g.id === id) || (id === 'outro' ? OTHER : null);
export const REASONS = ['Vocabulário', 'Tema', 'Tamanho', 'Estilo'];
export const STATUS = { lendo: 'Lendo', quero: 'Quero ler', lido: 'Lido', parei: 'Parei' };
export const TAGS = ['Vida', 'Amor', 'Coragem', 'Reflexão', 'Humor', 'Conhecimento'];

const two = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const today = () => iso(new Date());
export const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
export const daysBetween = (a, b) => { const t = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((t(b) - t(a)) / 864e5); };
export const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const authors = b => String(b.author || '').split(';').map(s => s.trim()).filter(Boolean);
export const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && addDays(s, 0) === s;

// ---------- Progresso ----------
// Registra o avanço no dia. Voltar a página desconta das leituras mais recentes, para as metas não ficarem erradas.
export function progress(book, logs, page, date) {
  const target = Math.max(0, Math.min(page, book.pages || Infinity));
  let diff = target - (book.page || 0); const put = [], del = [];
  if (diff > 0) {
    const id = `${date}_${book.id}`, old = logs.find(l => l.id === id);
    put.push({ id, book: book.id, date, pages: (old ? old.pages : 0) + diff });
  } else if (diff < 0) {
    for (const l of logs.filter(l => l.book === book.id).sort((a, b) => b.date.localeCompare(a.date))) {
      if (diff === 0) break;
      const cut = Math.min(l.pages, -diff); diff += cut;
      if (l.pages === cut) del.push(l.id); else put.push({ ...l, pages: l.pages - cut });
    }
  }
  return { book: { ...book, page: target }, put, del };
}
export const percent = b => b.status === 'lido' ? 100 : b.pages ? Math.min(100, Math.round((b.page || 0) / b.pages * 100)) : 0;

export function pagesByDay(logs) { const m = {}; for (const l of logs) m[l.date] = (m[l.date] || 0) + l.pages; return m; }
export function streak(logs, now) {
  const m = pagesByDay(logs); let d = m[now] ? now : addDays(now, -1), n = 0;
  while (m[d] > 0) { n++; d = addDays(d, -1); } return n;
}
export function bestStreak(logs) {
  const days = Object.keys(pagesByDay(logs)).sort(); let best = 0, run = 0, prev = '';
  for (const d of days) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; } return best;
}

// ---------- Ranking ----------
export const readIn = (books, period) => books.filter(b => b.status === 'lido' && (period === 'all' || (b.end || '').startsWith(period)));
export const years = books => [...new Set(books.filter(b => b.status === 'lido' && b.end).map(b => b.end.slice(0, 4)))].sort().reverse();
// Média com um voto neutro (3), para um único livro nota 5 não passar na frente de vários bem avaliados.
function favorites(books, keys) {
  const m = new Map();
  for (const b of books) for (const [k, name] of keys(b)) { const e = m.get(k) || { key: k, name, count: 0, sum: 0, rated: 0 }; e.count++; if (b.rating) { e.sum += b.rating; e.rated++; } m.set(k, e); }
  return [...m.values()].map(e => ({ ...e, avg: e.rated ? e.sum / e.rated : 0, score: (e.sum + 3) / (e.rated + 1) }))
    .sort((a, b) => b.score - a.score || b.count - a.count || a.name.localeCompare(b.name));
}
export function ranking(books, logs, period) {
  const read = readIn(books, period), inP = d => period === 'all' || (d || '').startsWith(period);
  const recent = (a, b) => (b.end || '').localeCompare(a.end || '') || a.title.localeCompare(b.title);
  const hard = books.filter(b => b.diff && b.status !== 'quero' && inP(b.end || b.start));
  const plog = logs.filter(l => inP(l.date)), byDay = Object.entries(pagesByDay(plog)).sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]));
  const timed = read.filter(b => b.pages && b.start && b.end && b.end >= b.start).map(b => ({ book: b, days: daysBetween(b.start, b.end) + 1 })).map(x => ({ ...x, speed: x.book.pages / x.days })).sort((a, b) => b.speed - a.speed);
  const months = {}; for (const b of read) if (b.end) months[b.end.slice(0, 7)] = (months[b.end.slice(0, 7)] || 0) + 1;
  const month = Object.entries(months).sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0];
  const why = {}; for (const b of hard) for (const r of b.why || []) why[r] = (why[r] || 0) + 1;
  return {
    read, best: read.filter(b => b.rating).sort((a, b) => b.rating - a.rating || recent(a, b)), hard: hard.sort((a, b) => b.diff - a.diff || recent(a, b)),
    why: Object.entries(why).sort((a, b) => b[1] - a[1]),
    genres: favorites(read, b => genre(b.genre) ? [[b.genre, genre(b.genre).name]] : []), authors: favorites(read, b => authors(b).map(a => [fold(a), a])),
    pages: read.reduce((s, b) => s + (b.pages || 0), 0),
    records: { longest: read.filter(b => b.pages).sort((a, b) => b.pages - a.pages)[0], fastest: timed[0], day: byDay[0], streak: bestStreak(plog), month },
  };
}
export function challenge(books, card, period) {
  const read = readIn(books, period);
  return GENRES.filter(g => card.includes(g.id)).map(g => ({ ...g, count: read.filter(b => b.genre === g.id).length }));
}

// ---------- Cartões de palavras: cada acerto aumenta o intervalo ----------
export const STEPS = [0, 1, 3, 7, 15, 30, 60];
export function grade(word, answer, now) {
  const box = word.box || 0;
  if (answer === 'errei') return { ...word, box: 0, due: addDays(now, 1), reviews: (word.reviews || 0) + 1, lapses: (word.lapses || 0) + 1 };
  const next = answer === 'lembrei' ? Math.min(box + 1, STEPS.length - 1) : Math.max(box, 1);
  const wait = answer === 'lembrei' ? STEPS[next] : Math.max(1, Math.ceil(STEPS[next] / 2));
  return { ...word, box: next, due: addDays(now, wait), reviews: (word.reviews || 0) + 1 };
}
export const dueWords = (words, now) => words.filter(w => w.meaning && (!w.due || w.due <= now)).sort((a, b) => (a.due || '').localeCompare(b.due || ''));

// ---------- Frases que reaparecem: volta antes a que está há mais tempo sem ser vista; favorita vale o dobro ----------
export function recallOrder(quotes, now) {
  const score = q => { const d = q.seen ? daysBetween(q.seen, now) : 1000; return Math.max(0, d) * (q.fav ? 2 : 1); };
  return [...quotes].sort((a, b) => score(b) - score(a) || (a.created || 0) - (b.created || 0));
}

// ---------- Gênero sugerido a partir dos assuntos da busca ----------
const GUESS = [['quadrinhos', /comic|graphic novel|manga|quadrinhos/], ['ficcao', /science fiction|ficcao cientifica|dystopia|distopia/], ['fantasia', /fantasy|fantasia|wizards|magic\b/], ['terror', /horror|ghost stories|terror/], ['policial', /detective|mystery|thriller|crime|suspense|policial/], ['poesia', /poetry|poesia|poems/], ['teatro', /\bdrama\b|\bplays\b|teatro/], ['conto', /short stories|contos|cronicas/], ['biografia', /biograph|biografia|autobiograph|memoirs|diaries/], ['infantojuvenil', /juvenile|children|infantil|young adult/], ['filosofia', /philosophy|filosofia/], ['psicologia', /psycholog|psicologia/], ['romance', /fiction|ficcao|romance|novel/], ['ciencia', /science|ciencia|biology|physics|medicine|evolution/], ['historia', /history|historia/]];
export function guessGenre(subjects) {
  const s = (subjects || []).slice(0, 12).map(fold); let best = '', top = 0;
  for (const [id, re] of GUESS) { const n = s.filter(x => re.test(x)).length; if (n > top) { top = n; best = id; } } return best;
}

// ---------- Limpeza de dados vindos de fora (backup): só passam campos conhecidos, no tipo certo ----------
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', int = (v, a, b) => Number.isFinite(+v) && v !== null && v !== '' ? Math.max(a, Math.min(b, Math.round(+v))) : 0;
const day = v => typeof v === 'string' && isDate(v) ? v : '', okId = v => typeof v === 'string' && /^[\w-]{1,80}$/.test(v), one = (v, l, d) => l.includes(v) ? v : d;
const base = o => ({ id: o.id, created: int(o.created, 0, 9e15), upd: int(o.upd, 0, 9e15) });
export const clean = {
  books: o => okId(o?.id) && str(o.title, 300).trim() ? { ...base(o), title: str(o.title, 300).trim(), author: str(o.author, 300), genre: genre(o.genre) ? o.genre : '', pages: int(o.pages, 0, 20000), page: int(o.page, 0, 20000), status: one(o.status, Object.keys(STATUS), 'quero'), start: day(o.start), end: day(o.end), rating: int(o.rating, 0, 5), diff: int(o.diff, 0, 5), why: Array.isArray(o.why) ? REASONS.filter(r => o.why.includes(r)) : [], diffNote: str(o.diffNote, 1000), note: str(o.note, 5000), cover: int(o.cover, 0, 1e12) } : null,
  quotes: o => okId(o?.id) && str(o.text, 5000).trim() ? { ...base(o), text: str(o.text, 5000).trim(), tr: str(o.tr, 5000), book: okId(o.book) ? o.book : '', page: str(o.page, 12), tag: str(o.tag, 40).trim(), fav: o.fav === true, seen: day(o.seen) } : null,
  words: o => okId(o?.id) && str(o.word, 120).trim() ? { ...base(o), word: str(o.word, 120).trim(), lang: one(o.lang, ['pt', 'en'], 'pt'), sentence: str(o.sentence, 1000), sentenceTr: str(o.sentenceTr, 1000), meaning: str(o.meaning, 3000), book: okId(o.book) ? o.book : '', box: int(o.box, 0, STEPS.length - 1), due: day(o.due), reviews: int(o.reviews, 0, 1e6), lapses: int(o.lapses, 0, 1e6) } : null,
  logs: o => okId(o?.id) && okId(o.book) && day(o.date) && int(o.pages, 0, 20000) ? { id: o.id, book: o.book, date: o.date, pages: int(o.pages, 0, 20000), upd: int(o.upd, 0, 9e15) } : null,
};
export function parseBackup(text) {
  let j; try { j = JSON.parse(text); } catch { throw new Error('O arquivo não é um backup válido.'); }
  if (j?.app !== 'biblioteca-leitura' || !j.data) throw new Error('Este arquivo não é um backup da Biblioteca de leitura.');
  if (j.version > 1) throw new Error('Este backup é de uma versão mais nova do app.');
  const out = { skipped: 0, date: day(j.date) };
  for (const k of Object.keys(clean)) { const l = Array.isArray(j.data[k]) ? j.data[k] : []; out[k] = l.map(clean[k]).filter(Boolean); out.skipped += l.length - out[k].length; }
  const g = j.data.goals || {}; out.goals = { year: int(g.year, 0, 999), day: int(g.day, 0, 2000) };
  out.card = Array.isArray(j.data.card) ? GENRES.map(x => x.id).filter(x => j.data.card.includes(x)) : []; return out;
}
