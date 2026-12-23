import * as L from './logic.js';
import { S, all, uid, open, save, setMeta, backup, restore } from './store.js';
import { translate, define, findBooks, DAILY } from './api.js';
import { h, $, icon, marker, toast, sheet, ask } from './ui.js';

const main = $('#main'), now = L.today;
const V = { shelf: 'lombadas', shelfQ: '', tag: '', favs: false, quoteQ: '', words: 'lista', wordQ: '', wordBook: '', rank: 'ranking', period: 'all', tr: { src: '', out: '' } };
const TABS = [['inicio', 'Início', 'home'], ['estante', 'Estante', 'shelf'], ['frases', 'Frases', 'quote'], ['palavras', 'Palavras', 'word'], ['ranking', 'Ranking', 'rank']];
const fmt = n => Number(n).toLocaleString('pt-BR'), dec = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const dateBR = s => s ? s.split('-').reverse().join('/') : '', plural = (n, a, b) => `${fmt(n)} ${n === 1 ? a : b}`;
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const bookOf = id => S.books.get(id), byTitle = (a, b) => a.title.localeCompare(b.title);
const by = b => L.authors(b).join(', ');

// ---------- Pedaços ----------
const head = (t, extra) => h`<header class="top"><h1>${t}</h1><div class="top-act">${extra}<button class="ico" data-a="settings" aria-label="Metas e backup">${icon('gear')}</button></div></header>`;
const seg = (act, opts, cur) => h`<div class="seg">${opts.map(([v, t]) => h`<button data-a="${act}" data-v="${v}" aria-pressed="${v === cur ? 'true' : 'false'}">${t}</button>`)}</div>`;
const chips = (act, opts, cur) => h`<div class="chips">${opts.map(([v, t]) => h`<button data-a="${act}" data-v="${v}" aria-pressed="${v === cur ? 'true' : 'false'}">${t}</button>`)}</div>`;
const bar = (p, label) => h`<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}" aria-label="${label}"><i style="width:${p}%"></i></div>`;
const color = b => (L.genre(b.genre) || L.OTHER).color;
const cover = (b, big) => h`<span aria-hidden="true" class="cover${big ? ' big' : ''}" style="background:${color(b)}"><b>${b.title}</b>${b.cover ? h`<img src="https://covers.openlibrary.org/b/id/${+b.cover}-M.jpg?default=false" alt="" loading="lazy">` : ''}</span>`;
const steps = n => h`<span class="steps" role="img" aria-label="Dificuldade ${n} de 5">${[1, 2, 3, 4, 5].map(i => h`<i class="${i <= n ? 'on' : ''}"></i>`)}</span>`;
const stars = n => h`<span class="stars" role="img" aria-label="Nota ${n} de 5">${'★'.repeat(n)}<s>${'★'.repeat(5 - n)}</s></span>`;
const bookRow = (b, right) => h`<li><button class="item" data-a="book" data-id="${b.id}">${cover(b)}<span class="grow"><b class="title">${b.title}</b><small>${by(b)}</small>${b.status === 'lendo' && b.pages ? bar(L.percent(b), 'Progresso') : ''}</span>${right}</button></li>`;
const quoteCard = q => { const b = bookOf(q.book); return h`<li class="quote${q.fav ? ' fav' : ''}"><button class="quote-main" data-a="quote-edit" data-id="${q.id}" aria-label="Editar frase"><span class="q"><mark>${q.text}</mark></span>${q.tr ? h`<span class="tr">${q.tr}</span>` : ''}<small>${[b?.title, q.page && 'p. ' + q.page].filter(Boolean).join(', ') || 'Sem livro'}${q.tag ? h` <em class="tag">${q.tag}</em>` : ''}</small></button><button class="ico pen" data-a="quote-fav" data-id="${q.id}" aria-pressed="${q.fav ? 'true' : 'false'}" aria-label="Favorita"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${marker}"/></svg></button></li>`; };
// Marca a palavra dentro da frase em que ela apareceu.
function inSentence(w) {
  const i = w.sentence.toLowerCase().indexOf(w.word.toLowerCase()); if (i < 0) return w.sentence;
  return h`${w.sentence.slice(0, i)}<mark>${w.sentence.slice(i, i + w.word.length)}</mark>${w.sentence.slice(i + w.word.length)}`;
}

// ---------- Telas ----------
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent), installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function inicio() {
  const books = all('books'), logs = all('logs'), t = now(), y = t.slice(0, 4), g = S.meta.goals, reading = books.filter(b => b.status === 'lendo').sort((a, b) => b.upd - a.upd);
  const done = L.readIn(books, y).length, days = L.pagesByDay(logs), pg = days[t] || 0, st = L.streak(logs, t), due = L.dueWords(all('words'), t), q = dailyQuote(), ch = L.challenge(books, S.meta.card, 'all'), left = ch.filter(x => !x.count);
  const week = [6, 5, 4, 3, 2, 1, 0].map(n => L.addDays(t, -n)), max = Math.max(1, ...week.map(d => days[d] || 0)), total = books.length + S.quotes.size + S.words.size;
  const late = total >= 5 && (!S.meta.lastBackup || L.daysBetween(S.meta.lastBackup, t) >= 14);
  return h`${head('Biblioteca')}
  ${isIOS && !installed && !S.meta.hideInstall ? h`<section class="card notice"><h2>Antes de começar</h2><p>Toque em Compartilhar e em “Adicionar à Tela de Início”, e use sempre pelo ícone. O que for gravado aqui no Safari pode não aparecer lá.</p><button class="link" data-a="hide-install">Entendi</button></section>` : ''}
  ${reading.length ? reading.map(b => h`<section class="card now"><button class="now-main" data-a="book" data-id="${b.id}">${cover(b, true)}<span class="grow"><small>Lendo agora</small><b class="title">${b.title}</b><small>${by(b)}</small></span></button>
    ${b.pages ? h`${bar(L.percent(b), 'Progresso de ' + b.title)}<p class="under"><span>Página ${fmt(b.page)} de ${fmt(b.pages)}</span><b>${L.percent(b)}%</b></p>` : h`<p class="under"><span>Página ${fmt(b.page)}</span></p>`}
    <div class="row"><button class="btn main" data-a="page" data-id="${b.id}">Atualizar página</button><button class="btn" data-a="finish" data-id="${b.id}">Terminei</button></div></section>`)
      : h`<section class="card"><h2>${books.length ? 'Nenhum livro em leitura' : 'Sua estante está vazia'}</h2><p>${books.length ? 'Abra um livro da estante e marque como “Lendo”, ou adicione outro.' : 'Comece pelo livro que está lendo agora.'}</p><button class="btn main" data-a="add-book">Adicionar livro</button></section>`}
  <section class="card"><div class="goals"><div><small>Hoje</small><p class="num">${fmt(pg)}${g.day ? h`<span> de ${fmt(g.day)} pág.</span>` : h`<span> pág.</span>`}</p>${g.day ? bar(Math.min(100, Math.round(pg / g.day * 100)), 'Meta do dia') : ''}</div><div><small>Em ${y}</small><p class="num">${fmt(done)}${g.year ? h`<span> de ${plural(g.year, 'livro', 'livros')}</span>` : h`<span> ${done === 1 ? 'livro' : 'livros'}</span>`}</p>${g.year ? bar(Math.min(100, Math.round(done / g.year * 100)), 'Meta do ano') : ''}</div></div>
    <div class="week" role="img" aria-label="Páginas nos últimos 7 dias: ${week.map(d => days[d] || 0).join(', ')}">${week.map(d => h`<div><small>${days[d] || ''}</small><i style="height:${Math.round((days[d] || 0) / max * 44) + 2}px"></i><small>${'DSTQQSS'[new Date(d + 'T12:00').getDay()]}</small></div>`)}</div>
    <p class="hint">${st ? `${plural(st, 'dia seguido', 'dias seguidos')} de leitura.` : 'Registre uma página hoje para começar uma sequência.'}</p></section>
  ${q ? h`<section class="card remember"><h2>Para relembrar</h2><p class="q"><mark>${q.text}</mark></p>${q.tr ? h`<p class="tr">${q.tr}</p>` : ''}<small>${[bookOf(q.book)?.title, q.page && 'p. ' + q.page].filter(Boolean).join(', ')}</small>${S.quotes.size > 1 ? h`<button class="link" data-a="recall">Relembrar outras</button>` : ''}</section>` : ''}
  <div class="pair"><button class="card tile" data-a="${due.length ? 'review' : 'go'}" data-v="palavras"><p class="num">${fmt(due.length)}</p><small>${due.length === 1 ? 'palavra para revisar' : 'palavras para revisar'}</small></button><button class="card tile" data-a="to-genres"><p class="num">${ch.length - left.length}<span> de ${ch.length}</span></p><small>gêneros explorados</small></button></div>
  ${late ? h`<section class="card notice"><h2>Faça um backup</h2><p>Seus registros só existem neste aparelho. Guarde uma cópia nos Arquivos ou no iCloud.</p><button class="btn" data-a="export">Fazer backup agora</button></section>` : ''}`;
}
function dailyQuote() {
  const l = all('quotes'); if (!l.length) return null; const t = now(), k = S.meta.dayQuote; if (k.d === t && S.quotes.has(k.id)) return S.quotes.get(k.id);
  const q = L.recallOrder(l, t)[0]; setMeta({ dayQuote: { d: t, id: q.id } }).then(() => save([['quotes', { ...q, seen: t }]])).catch(fail); return q;
}

const matches = b => !V.shelfQ || L.fold(b.title + ' ' + b.author + ' ' + (L.genre(b.genre)?.name || '')).includes(L.fold(V.shelfQ));
function spine(b) { // largura pelo número de páginas, altura variada para parecer uma estante de verdade
  const w = Math.round(Math.max(28, Math.min(54, 22 + (b.pages || 200) / 18))), n = [...b.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 4;
  return h`<button class="spine" data-a="book" data-id="${b.id}" style="width:${w}px;height:${140 + n * 9}px;background:${color(b)}" aria-label="${b.title}${b.author ? ', ' + by(b) : ''}"><span>${b.title}</span></button>`;
}
function shelfList() {
  const l = all('books').filter(matches), g = s => l.filter(b => b.status === s), read = g('lido').sort((a, b) => (b.end || '').localeCompare(a.end || '') || byTitle(a, b));
  if (!S.books.size) return h`<p class="empty">Nenhum livro ainda. Busque pela internet ou preencha à mão.</p><button class="btn main wide" data-a="add-book">Adicionar livro</button>`;
  if (!l.length) return h`<p class="empty">Nada encontrado na sua estante.</p>`;
  const sec = (t, x, r) => x.length ? h`<h2 class="sec">${t} <span>${x.length}</span></h2><ul class="list">${x.map(b => bookRow(b, r(b)))}</ul>` : '';
  return h`${sec('Lendo', g('lendo'), b => b.pages ? h`<b class="pct">${L.percent(b)}%</b>` : '')}
  ${read.length ? h`<div class="sec-row"><h2 class="sec">Lidos <span>${read.length}</span></h2>${seg('shelf', [['lombadas', 'Estante'], ['lista', 'Lista']], V.shelf)}</div>${V.shelf === 'lombadas' ? h`<div class="shelf">${read.map(spine)}</div>` : h`<ul class="list">${read.map(b => bookRow(b, h`<span class="marks">${b.rating ? stars(b.rating) : ''}${b.diff ? steps(b.diff) : ''}</span>`))}</ul>`}` : ''}
  ${sec('Quero ler', g('quero').sort(byTitle), () => '')}${sec('Parei', g('parei').sort(byTitle), () => '')}`;
}
const addBtn = (a, label) => h`<button class="ico add" data-a="${a}" aria-label="${label}">${icon('plus')}</button>`;
const estante = () => h`${head('Estante', addBtn('add-book', 'Adicionar livro'))}${S.books.size > 4 ? h`<input class="find" type="search" data-live="shelfQ" value="${V.shelfQ}" placeholder="Título, autor ou gênero" aria-label="Procurar na estante">` : ''}<div id="live">${shelfList()}</div>`;

function livro(id) {
  const b = bookOf(id); if (!b) return h`${head('Livro')}<p class="empty">Este livro não está mais na estante.</p><button class="btn wide" data-a="go" data-v="estante">Voltar para a estante</button>`;
  const qs = all('quotes').filter(q => q.book === id).sort((a, c) => (parseInt(a.page) || 0) - (parseInt(c.page) || 0)), ws = all('words').filter(w => w.book === id).sort((a, c) => a.word.localeCompare(c.word)), g = L.genre(b.genre);
  return h`<header class="top"><button class="back" data-a="back">${icon('back')}Voltar</button><div class="top-act"><button class="ico" data-a="book-edit" data-id="${id}" aria-label="Editar livro">${icon('edit')}</button></div></header>
  <div class="hero">${cover(b, true)}<div class="grow"><h1>${b.title}</h1><p>${by(b)}</p><small>${[L.STATUS[b.status], g?.name, b.pages && plural(b.pages, 'página', 'páginas')].filter(Boolean).join(', ')}</small></div></div>
  ${b.status === 'lendo' ? h`<section class="card">${b.pages ? bar(L.percent(b), 'Progresso') : ''}<p class="under"><span>Página ${fmt(b.page)}${b.pages ? ` de ${fmt(b.pages)}` : ''}</span>${b.pages ? h`<b>${L.percent(b)}%</b>` : ''}</p><div class="row"><button class="btn main" data-a="page" data-id="${id}">Atualizar página</button><button class="btn" data-a="finish" data-id="${id}">Terminei</button></div></section>` : b.status !== 'lido' ? h`<button class="btn main wide" data-a="start" data-id="${id}">${b.status === 'parei' ? 'Voltar a ler' : 'Começar a ler'}</button>` : ''}
  <section class="card"><dl><div><dt>Nota</dt><dd>${b.rating ? stars(b.rating) : 'Sem nota'}</dd></div><div><dt>Dificuldade</dt><dd>${b.diff ? steps(b.diff) : 'Sem nota'}</dd></div>${b.why.length ? h`<div><dt>Motivo</dt><dd>${b.why.join(', ')}</dd></div>` : ''}${b.start || b.end ? h`<div><dt>Leitura</dt><dd>${[b.start && 'de ' + dateBR(b.start), b.end && 'até ' + dateBR(b.end)].filter(Boolean).join(' ')}</dd></div>` : ''}</dl>${b.diffNote ? h`<p class="pre">${b.diffNote}</p>` : ''}<button class="link" data-a="rate" data-id="${id}">${b.rating || b.diff ? 'Mudar avaliação' : 'Avaliar'}</button></section>
  ${b.note ? h`<section class="card"><h2>Anotações</h2><p class="pre">${b.note}</p></section>` : ''}
  <div class="sec-row"><h2 class="sec">Frases <span>${qs.length}</span></h2><button class="link" data-a="quote-new" data-book="${id}">Adicionar</button></div><ul class="list">${qs.map(quoteCard)}</ul>
  <div class="sec-row"><h2 class="sec">Palavras <span>${ws.length}</span></h2><button class="link" data-a="word-new" data-book="${id}">Adicionar</button></div><ul class="list">${ws.map(wordRow)}</ul>`;
}

function quoteList() {
  if (!S.quotes.size) return h`<p class="empty">Guarde aqui as frases que você marcaria no papel. As favoritas ficam com marca-texto e voltam mais vezes para você relembrar.</p><button class="btn main wide" data-a="quote-new">Adicionar frase</button>`;
  const l = all('quotes').filter(q => (!V.tag || q.tag === V.tag) && (!V.favs || q.fav) && (!V.quoteQ || L.fold([q.text, q.tr, q.tag, bookOf(q.book)?.title].join(' ')).includes(L.fold(V.quoteQ)))).sort((a, b) => b.created - a.created);
  return l.length ? h`<ul class="list">${l.map(quoteCard)}</ul>` : h`<p class="empty">Nenhuma frase com esse filtro.</p>`;
}
const usedTags = () => [...new Set(all('quotes').map(q => q.tag).filter(Boolean))].sort((a, b) => a.localeCompare(b));
function frases() {
  const tags = usedTags(); if (V.tag && !tags.includes(V.tag)) V.tag = '';
  return h`${head('Frases', addBtn('quote-new', 'Adicionar frase'))}${S.quotes.size ? h`<button class="btn main wide" data-a="recall">Relembrar frases</button>${S.quotes.size > 4 ? h`<input class="find" type="search" data-live="quoteQ" value="${V.quoteQ}" placeholder="Procurar nas frases" aria-label="Procurar nas frases">` : ''}<div class="chips"><button data-a="favs" aria-pressed="${V.favs ? 'true' : 'false'}">Favoritas</button>${tags.map(t => h`<button data-a="tag" data-v="${t}" aria-pressed="${t === V.tag ? 'true' : 'false'}">${t}</button>`)}</div>` : ''}<div id="live">${quoteList()}</div>`;
}

const wordRow = w => h`<li><button class="item" data-a="word-edit" data-id="${w.id}"><span class="grow"><b class="title">${w.word}</b><span class="mean">${w.meaning || 'Sem significado ainda'}</span>${w.sentence ? h`<small class="ctx">${inSentence(w)}</small>` : ''}<small>${[bookOf(w.book)?.title, w.lang === 'en' && 'inglês', w.meaning && (w.due <= now() ? 'revisar hoje' : 'volta em ' + dateBR(w.due).slice(0, 5))].filter(Boolean).join(', ')}</small></span></button></li>`;
function wordList() {
  if (!S.words.size) return h`<p class="empty">Anote as palavras que você não conhecia e a frase em que apareceram. Elas voltam em cartões até ficarem na memória.</p><button class="btn main wide" data-a="word-new">Adicionar palavra</button>`;
  const l = all('words').filter(w => (!V.wordBook || w.book === V.wordBook) && (!V.wordQ || L.fold([w.word, w.meaning, w.sentence, bookOf(w.book)?.title].join(' ')).includes(L.fold(V.wordQ)))).sort((a, b) => b.created - a.created);
  return l.length ? h`<ul class="list">${l.map(wordRow)}</ul>` : h`<p class="empty">Nenhuma palavra com esse filtro.</p>`;
}
const left = () => { const u = S.meta.usage; return Math.max(0, DAILY - (u.d === now() ? u.n : 0)); };
const count = n => { const u = S.meta.usage, t = now(); return setMeta({ usage: { d: t, n: (u.d === t ? u.n : 0) + n } }); };
function palavras() {
  const due = L.dueWords(all('words'), now()).length, ready = all('words').filter(w => w.meaning).length;
  return h`${head('Palavras', addBtn('word-new', 'Adicionar palavra'))}${seg('words', [['lista', 'Minhas palavras'], ['tradutor', 'Tradutor']], V.words)}
  ${V.words === 'tradutor' ? h`<form data-f="translate" class="stack"><label>Texto em inglês<textarea name="src" rows="5" maxlength="2000" lang="en" required>${V.tr.src}</textarea></label><button class="btn main wide">Traduzir para o português</button><label>Tradução (pode corrigir)<textarea name="out" rows="5" maxlength="5000">${V.tr.out}</textarea></label><div class="row"><button type="button" class="btn" data-a="tr-quote">Guardar como frase</button><button type="button" class="btn" data-a="tr-word">Guardar como palavra</button></div></form>
    <p class="hint">Serviço gratuito MyMemory: precisa de internet e pode errar, então confira. Restam cerca de <b id="left">${fmt(left())}</b> letras hoje. O texto é enviado ao serviço; não coloque dados pessoais.</p>`
    : h`${ready ? h`<button class="btn main wide" data-a="review">${due ? `Revisar ${plural(due, 'palavra', 'palavras')}` : 'Treinar mesmo assim'}</button>${due ? '' : h`<p class="hint">Nada para revisar hoje.</p>`}` : ''}${S.words.size > 4 ? h`<input class="find" type="search" data-live="wordQ" value="${V.wordQ}" placeholder="Procurar palavra" aria-label="Procurar palavra">` : ''}<div id="live">${wordList()}</div>`}`;
}

const rankRow = (b, i, right) => h`<li><button class="item" data-a="book" data-id="${b.id}"><span class="pos">${i + 1}</span>${cover(b)}<span class="grow"><b class="title">${b.title}</b><small>${by(b)}</small></span>${right}</button></li>`;
const favRow = (e, i) => h`<li class="item flat"><span class="pos">${i + 1}</span><span class="grow"><b class="title">${e.name}</b><small>${plural(e.count, 'livro', 'livros')}</small></span><b class="pct">${e.avg ? dec(e.avg) + ' ★' : 'sem nota'}</b></li>`;
function ranking() {
  const books = all('books'), ys = L.years(books); if (V.period !== 'all' && !ys.includes(V.period)) V.period = 'all';
  const r = L.ranking(books, all('logs'), V.period), k = r.records, more = (id, l, f) => l.length ? h`<ul class="list">${l.slice(0, V['more-' + id] ? 50 : 5).map(f)}</ul>${l.length > 5 && !V['more-' + id] ? h`<button class="link" data-a="more" data-v="${id}">Ver todos (${l.length})</button>` : ''}` : h`<p class="hint">Ainda não há avaliações.</p>`;
  const top = h`${head('Ranking')}${seg('rank', [['ranking', 'Ranking'], ['generos', 'Desafio de gêneros']], V.rank)}${ys.length ? chips('period', [['all', 'Sempre'], ...ys.map(y => [y, y])], V.period) : ''}`;
  if (V.rank === 'generos') return h`${top}${generos()}`;
  if (!r.read.length && !r.hard.length) return h`${top}<p class="empty">O ranking aparece quando você marcar livros como lidos e der notas.</p>`;
  const recs = [k.longest && ['Livro mais longo', plural(k.longest.pages, 'página', 'páginas'), k.longest.title], k.fastest && ['Leitura mais rápida', `${fmt(Math.round(k.fastest.speed))} pág. por dia`, `${k.fastest.book.title}, em ${plural(k.fastest.days, 'dia', 'dias')}`], k.day && ['Melhor dia', plural(k.day[1], 'página', 'páginas'), dateBR(k.day[0])], k.streak && ['Maior sequência', plural(k.streak, 'dia seguido', 'dias seguidos'), 'com leitura registrada'], k.month && ['Melhor mês', plural(k.month[1], 'livro', 'livros'), `${MONTHS[+k.month[0].slice(5) - 1]} de ${k.month[0].slice(0, 4)}`]].filter(Boolean);
  return h`${top}<div class="pair"><div class="card tile"><p class="num">${fmt(r.read.length)}</p><small>${r.read.length === 1 ? 'livro lido' : 'livros lidos'}</small></div><div class="card tile"><p class="num">${fmt(r.pages)}</p><small>páginas nos lidos</small></div></div>
  <h2 class="sec">Melhores livros</h2>${more('best', r.best, (b, i) => rankRow(b, i, stars(b.rating)))}
  <h2 class="sec">Mais difíceis</h2>${more('hard', r.hard, (b, i) => rankRow(b, i, steps(b.diff)))}${r.why.length ? h`<p class="hint">O que mais pesou: ${r.why.map(([w, n]) => `${w.toLowerCase()} (${n})`).join(', ')}.</p>` : ''}
  <h2 class="sec">Gêneros favoritos</h2>${more('genres', r.genres, favRow)}<h2 class="sec">Autores favoritos</h2>${more('authors', r.authors, favRow)}<p class="hint">Favoritos usam a média das suas notas, com peso maior para quem tem mais livros lidos.</p>
  ${recs.length ? h`<h2 class="sec">Recordes</h2><ul class="list">${recs.map(([a, b, c]) => h`<li class="item flat"><span class="grow"><small>${a}</small><b class="title">${b}</b><small>${c}</small></span></li>`)}</ul>` : ''}`;
}
function generos() {
  const c = L.challenge(all('books'), S.meta.card, V.period), miss = c.filter(g => !g.count);
  return h`<p class="lead">Você explorou <b>${c.length - miss.length} de ${c.length}</b> gêneros.</p>${bar(c.length ? Math.round((c.length - miss.length) / c.length * 100) : 0, 'Gêneros explorados')}
  <div class="grid">${c.map(g => h`<button class="cell${g.count ? ' on' : ''}" data-a="genre" data-v="${g.id}" ${g.count ? h`style="background:${g.color}"` : ''}><b>${g.name.replace('Infantoj', 'Infanto\u00adj')}</b><small>${g.count ? plural(g.count, 'livro', 'livros') : 'falta'}</small></button>`)}</div>
  ${miss.length ? h`<p><b>Falta explorar:</b> ${miss.map(g => g.name.toLowerCase()).join(', ')}.</p><button class="btn main wide" data-a="draw">${icon('dice')}Sortear um que falta</button>` : c.length ? h`<p><b>Cartela completa.</b> Você passou por todos os gêneros escolhidos.</p>` : ''}<button class="link" data-a="card-edit">Escolher os gêneros da cartela</button>`;
}

const SCREENS = { inicio, estante, frases, palavras, ranking };
let route = '';
function render() {
  const [r, id] = location.hash.slice(1).split('/'), name = r === 'livro' ? r : SCREENS[r] ? r : 'inicio', key = name + '/' + (id || ''), y = key === route ? scrollY : 0;
  main.innerHTML = name === 'livro' ? livro(id) : SCREENS[name]();
  $('#tabs').innerHTML = h`${TABS.map(([v, t, i]) => h`<a href="#${v}" ${v === name || (name === 'livro' && v === 'estante') ? h`aria-current="page"` : ''}>${icon(i)}<span>${t}</span></a>`)}`;
  route = key; scrollTo(0, y);
}
const go = v => { if (location.hash === '#' + v) render(); else location.hash = v; };
const fail = e => { if (e?.name !== 'Error') console.warn(e); // os avisos do próprio app são Error simples
  toast(e?.message || 'Algo deu errado.', true); };

// ---------- Formulários ----------
const field = (label, el, hint) => h`<label>${label}${el}${hint ? h`<small>${hint}</small>` : ''}</label>`;
const radios = (name, opts, cur, legend, hint) => h`<fieldset><legend>${legend}</legend><div class="opts">${opts.map(([v, t]) => h`<label><input type="radio" name="${name}" value="${v}" ${String(v) === String(cur) ? h`checked` : ''}><span>${t}</span></label>`)}</div>${hint ? h`<small>${hint}</small>` : ''}</fieldset>`;
const bookSelect = cur => field('Livro', h`<select name="book"><option value="">Sem livro</option>${all('books').sort((a, b) => (b.status === 'lendo') - (a.status === 'lendo') || byTitle(a, b)).map(b => h`<option value="${b.id}" ${b.id === cur ? h`selected` : ''}>${b.title}</option>`)}</select>`);
const five = [[0, '–'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']];
const rateFields = b => h`${radios('rating', five, b.rating || 0, 'O quanto gostei', '1 é pouco, 5 é muito.')}${radios('diff', five, b.diff || 0, 'Dificuldade', '1 é muito fácil, 5 é muito difícil.')}<fieldset><legend>Por que foi difícil</legend><div class="opts wrap">${L.REASONS.map(r => h`<label><input type="checkbox" name="why" value="${r}" ${(b.why || []).includes(r) ? h`checked` : ''}><span>${r}</span></label>`)}</div></fieldset>${field('Detalhe do motivo (opcional)', h`<textarea name="diffNote" rows="2" maxlength="1000">${b.diffNote}</textarea>`)}`;
const actions = (id, del) => h`<div class="row end">${id ? h`<button type="button" class="btn danger-link" data-a="${del}" data-id="${id}">Excluir</button>` : ''}<button class="btn main">Salvar</button></div>`;
const reading = () => { const l = all('books').filter(b => b.status === 'lendo'); return l.length === 1 ? l[0].id : ''; };

function bookForm(b) {
  sheet(b.id ? 'Editar livro' : 'Novo livro', h`<form data-f="book" data-id="${b.id}" data-cover="${b.cover || 0}" class="stack">${field('Título', h`<input name="title" required maxlength="300" value="${b.title}">`)}${field('Autor', h`<input name="author" maxlength="300" value="${b.author}">`, 'Mais de um? Separe com ponto e vírgula.')}
  ${field('Gênero', h`<select name="genre"><option value="">Escolher</option>${[...L.GENRES, L.OTHER].map(g => h`<option value="${g.id}" ${g.id === b.genre ? h`selected` : ''}>${g.name}</option>`)}</select>`, b.id ? '' : 'Confira: a busca tenta adivinhar, mas pode errar.')}
  ${radios('status', Object.entries(L.STATUS), b.status || 'quero', 'Situação')}
  <div class="two">${field('Total de páginas', h`<input name="pages" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${b.pages || ''}">`)}${field('Página atual', h`<input name="page" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${b.page || ''}">`)}</div><small class="hint">A página informada aqui não conta como leitura de hoje. Para contar, use “Atualizar página”.</small>
  <div class="two">${field('Início', h`<input name="start" type="date" max="${now()}" value="${b.start}">`)}${field('Fim', h`<input name="end" type="date" max="${now()}" value="${b.end}">`)}</div><small class="hint">Sem a data do fim, o livro lido entra só no ranking “Sempre”.</small>
  ${rateFields(b)}${field('Anotações', h`<textarea name="note" rows="3" maxlength="5000">${b.note}</textarea>`)}${actions(b.id, 'book-del')}</form>`, { form: true });
}
function quoteForm(q) {
  sheet(q.id ? 'Editar frase' : 'Nova frase', h`<form data-f="quote" data-id="${q.id}" class="stack">${field('Frase', h`<textarea name="text" rows="4" required maxlength="5000">${q.text}</textarea>`)}<div class="two">${field('Página', h`<input name="page" maxlength="12" inputmode="numeric" value="${q.page}">`)}${field('Etiqueta', h`<input name="tag" maxlength="40" value="${q.tag}" autocomplete="off">`)}</div>
  <div class="chips">${[...new Set([...usedTags(), ...L.TAGS])].slice(0, 12).map(t => h`<button type="button" data-a="fill" data-to="tag" data-v="${t}">${t}</button>`)}</div>${bookSelect(q.book)}<label class="check"><input type="checkbox" name="fav" ${q.fav ? h`checked` : ''}><span>Favorita, com marca-texto</span></label>
  ${field('Tradução (se for em inglês)', h`<textarea name="tr" rows="3" maxlength="5000">${q.tr}</textarea>`)}<button type="button" class="btn" data-a="quote-tr">Traduzir do inglês</button>${actions(q.id, 'quote-del')}</form>`, { form: true });
}
function wordForm(w) {
  sheet(w.id ? 'Editar palavra' : 'Nova palavra', h`<form data-f="word" data-id="${w.id}" class="stack">${radios('lang', [['pt', 'Português'], ['en', 'Inglês']], w.lang || 'pt', 'Idioma')}${field('Palavra', h`<input name="word" required maxlength="120" autocapitalize="none" autocomplete="off" value="${w.word}">`)}${field('Frase em que apareceu', h`<textarea name="sentence" rows="3" maxlength="1000">${w.sentence}</textarea>`)}${bookSelect(w.book)}
  <button type="button" class="btn" data-a="lookup"><span class="pt">Buscar no dicionário</span><span class="en">Traduzir palavra e frase</span></button><div class="found" aria-live="polite"></div>
  ${field('Significado', h`<textarea name="meaning" rows="4" maxlength="3000">${w.meaning}</textarea>`, 'Escreva ou corrija à vontade. Sem significado, a palavra não entra nos cartões.')}<div class="en">${field('Tradução da frase', h`<textarea name="sentenceTr" rows="3" maxlength="1000">${w.sentenceTr}</textarea>`)}</div>${actions(w.id, 'word-del')}</form>`, { form: true });
}
function searchSheet(q = '', gid = '') {
  const g = L.genre(gid), d = sheet(g ? 'Ideias de ' + g.name.toLowerCase() : 'Adicionar livro', h`${g ? h`<p class="hint">Sugestões da Open Library. O gênero vem de lá e pode não bater.</p>` : h`<form data-f="search" class="stack">${field('Título, autor ou ISBN', h`<input name="q" type="search" required maxlength="200" value="${q}" enterkeyhint="search">`, 'O ISBN é o número do código de barras; costuma achar a edição brasileira certa.')}<button class="btn main">Buscar na internet</button></form>`}<button type="button" class="link" data-a="manual">Preencher à mão</button><div class="results" aria-live="polite"></div>`, { form: true });
  d.dataset.genre = gid; if (g) runSearch(d, '', g.subject); return d;
}
let found = [];
async function runSearch(d, q, subject) {
  const box = $('.results', d); box.innerHTML = '<p class="empty">Buscando…</p>';
  try {
    const l = await findBooks(q, subject); if (!d.isConnected) return; found = l;
    box.innerHTML = l.length ? h`<ul class="list">${l.map((b, i) => h`<li><button type="button" class="item" data-a="pick" data-i="${i}">${cover(b)}<span class="grow"><b class="title">${b.title}</b><small>${L.authors(b).join(', ')}</small><small>${[b.year && 'de ' + b.year, b.pages && `cerca de ${fmt(b.pages)} pág.`].filter(Boolean).join(', ')}</small></span></button></li>`)}</ul>` : h`<p class="empty">Nada encontrado. Tente só o título ou preencha à mão.</p>`;
  } catch (e) { if (d.isConnected) box.innerHTML = h`<p class="empty">${e.message}</p>`; }
}
function rateSheet(b, first) { sheet(first ? 'Terminou! Como foi?' : 'Avaliação', h`<form data-f="rate" data-id="${b.id}" class="stack"><p class="lead">${b.title}</p>${rateFields(b)}${actions('', '')}</form>`, { form: true }); }

// ---------- Cartões e frases para relembrar ----------
function reviewSheet() {
  const due = L.dueWords(all('words'), now()), practice = !due.length, queue = (practice ? all('words').filter(w => w.meaning).sort(() => Math.random() - .5) : due).slice(0, 30).map(w => w.id);
  if (!queue.length) return toast('Nenhuma palavra com significado ainda.');
  const total = queue.length, again = new Set(); let done = 0, open = false; const d = sheet(practice ? 'Treino' : 'Revisão', '', { form: true, cls: 'full' }), body = $('.sheet-body', d);
  const draw = () => {
    const w = S.words.get(queue[0]);
    if (!w) { body.innerHTML = h`<div class="done"><p class="num">${plural(total, 'palavra', 'palavras')}</p><p>${practice ? 'Treino feito. Ele não muda a data das próximas revisões.' : 'Revisão de hoje concluída.'}</p><button class="btn main wide" data-a="close">Fechar</button></div>`; return; }
    body.innerHTML = h`${bar(Math.round(done / total * 100), 'Andamento')}<div class="flash"><p class="word">${w.word}</p>${w.sentence ? h`<p class="q">${inSentence(w)}</p>` : ''}<small>${bookOf(w.book)?.title}</small>${open ? h`<hr><p class="pre">${w.meaning}</p>${w.sentenceTr ? h`<p class="tr">${w.sentenceTr}</p>` : ''}` : ''}</div>${open ? h`<div class="row three"><button class="btn" data-g="errei">Errei</button><button class="btn" data-g="dificil">Foi difícil</button><button class="btn main" data-g="lembrei">Lembrei</button></div>` : h`<button class="btn main wide" data-show>Mostrar significado</button>`}`;
  };
  body.addEventListener('click', async e => {
    if (e.target.closest('[data-show]')) { open = true; return draw(); }
    const g = e.target.closest('[data-g]')?.dataset.g; if (!g || !open) return; open = false; const id = queue.shift(), w = S.words.get(id);
    try { if (!practice && w && !again.has(id)) await save([['words', L.grade(w, g, now())]]); } catch (x) { fail(x); }
    if (g === 'errei') { again.add(id); queue.push(id); } else done++; draw();
  });
  d.onend = render; draw();
}
function recallSheet() {
  const l = L.recallOrder(all('quotes'), now()).slice(0, 10); if (!l.length) return; let i = 0; const d = sheet('Relembrar', '', { form: true, cls: 'full' }), body = $('.sheet-body', d);
  const draw = () => {
    const q = S.quotes.get(l[i]?.id); if (!q) { body.innerHTML = h`<div class="done"><p class="lead">Por hoje é isso. As frases que você acabou de ver vão para o fim da fila.</p><button class="btn main wide" data-a="close">Fechar</button></div>`; return; }
    body.innerHTML = h`<p class="hint">${i + 1} de ${l.length}</p><div class="flash"><p class="q"><mark>${q.text}</mark></p>${q.tr ? h`<p class="tr">${q.tr}</p>` : ''}<small>${[bookOf(q.book)?.title, q.page && 'p. ' + q.page].filter(Boolean).join(', ')}</small>${q.tag ? h`<small><em class="tag">${q.tag}</em></small>` : ''}</div><button class="btn main wide" data-next>${i + 1 < l.length ? 'Próxima' : 'Terminar'}</button>`;
    save([['quotes', { ...q, seen: now() }]]).catch(fail);
  };
  body.addEventListener('click', e => { if (e.target.closest('[data-next]')) { i++; draw(); } }); d.onend = render; draw();
}

function settings() {
  const g = S.meta.goals, m = S.meta.lastBackup;
  sheet('Metas e backup', h`<form data-f="goals" class="stack"><div class="two">${field('Livros por ano', h`<input name="year" inputmode="numeric" pattern="[0-9]*" maxlength="3" value="${g.year || ''}">`)}${field('Páginas por dia', h`<input name="day" inputmode="numeric" pattern="[0-9]*" maxlength="4" value="${g.day || ''}">`)}</div><button class="btn main">Salvar metas</button></form>
  <h3>Backup</h3><p>Tudo fica gravado só neste aparelho. Se o app for apagado ou o iPhone trocado, só o backup traz os registros de volta.</p><p class="hint">Último backup: ${m ? dateBR(m) : 'nenhum ainda'}.</p><div class="row"><button class="btn" data-a="export">Exportar backup</button><label class="btn">Importar backup<input type="file" data-import accept=".json,application/json" hidden></label></div>
  <h3>O que sai do aparelho</h3><p>Só o texto que você manda traduzir (MyMemory), a palavra procurada no dicionário (Dicionário Aberto e Wikcionário) e a busca de livros com as capas (Open Library e BrasilAPI). O resto não é enviado a ninguém.</p>`, { form: true });
}
async function doExport() {
  const text = backup(), name = `biblioteca-backup-${now()}.json`, file = new File([text], name, { type: 'application/json' });
  if (navigator.maxTouchPoints && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; download(file, name); } } else download(file, name);
  await setMeta({ lastBackup: now() }); const old = $('dialog[open]'); if (old) { old.close(); settings(); } render(); toast('Backup gerado. Confira se o arquivo foi salvo.');
}
function download(file, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
function importSheet(text, b) {
  const n = k => b[k].length, d = sheet('Importar backup', h`<p>Backup${b.date ? ' de ' + dateBR(b.date) : ''} com ${plural(n('books'), 'livro', 'livros')}, ${plural(n('quotes'), 'frase', 'frases')} e ${plural(n('words'), 'palavra', 'palavras')}.${b.skipped ? ` ${plural(b.skipped, 'registro inválido será ignorado', 'registros inválidos serão ignorados')}.` : ''}</p><p><b>Juntar</b> mantém o que já está aqui e, se o registro existir nos dois, fica o mais recente. <b>Substituir</b> apaga o que está aqui.</p><div class="row"><button class="btn" data-m="replace">Substituir</button><button class="btn main" data-m="merge">Juntar</button></div>`);
  d.addEventListener('click', async e => {
    const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return;
    if (m === 'replace' && S.books.size + S.quotes.size + S.words.size && !await ask('Substituir tudo?', `Os ${plural(S.books.size, 'livro', 'livros')}, ${plural(S.quotes.size, 'frase', 'frases')} e ${plural(S.words.size, 'palavra', 'palavras')} deste aparelho serão apagados e trocados pelos do backup.`, 'Substituir', true)) return;
    try { await restore(text, m === 'replace'); document.querySelectorAll('dialog').forEach(x => x.close()); render(); toast('Backup importado.'); } catch (x) { fail(x); }
  });
}

// ---------- Ações ----------
const busy = async (btn, text, work) => { const old = btn.innerHTML; btn.disabled = true; btn.textContent = text; try { return await work(); } catch (e) { fail(e); } finally { btn.disabled = false; btn.innerHTML = old; } };
const close = el => el.closest('dialog')?.close();
async function setProgress(b, page, extra = {}) { const r = L.progress(b, all('logs'), page, now()); await save([['books', { ...r.book, ...extra }], ...r.put.map(l => ['logs', l]), ...r.del.map(id => ['logs', null, id])]); return bookOf(b.id); }
async function finish(b) { const x = await setProgress(b, b.pages && b.page < b.pages ? b.pages : b.page, { status: 'lido', end: now(), start: b.start || '' }); render(); rateSheet(x, true); }
const A = {
  close: d => {}, go: d => go(d.v), back: () => { if (history.length > 1) history.back(); else go('estante'); }, book: d => { document.querySelectorAll('dialog').forEach(x => x.close()); go('livro/' + d.id); }, settings,
  'hide-install': async () => { await setMeta({ hideInstall: true }); render(); }, 'to-genres': () => { V.rank = 'generos'; go('ranking'); },
  shelf: d => { V.shelf = d.v; render(); }, words: d => { V.words = d.v; render(); }, rank: d => { V.rank = d.v; render(); }, period: d => { V.period = d.v; render(); }, more: d => { V['more-' + d.v] = true; render(); },
  tag: d => { V.tag = V.tag === d.v ? '' : d.v; render(); }, favs: () => { V.favs = !V.favs; render(); },
  'add-book': () => searchSheet(), manual: (d, el) => { const s = el.closest('dialog'), q = $('[name=q]', s)?.value || ''; s.close(); bookForm({ title: /^[\d\s-]+$/.test(q) ? '' : q, genre: s.dataset.genre }); },
  pick: (d, el) => { const b = found[d.i], s = el.closest('dialog'), twin = all('books').find(x => L.fold(x.title) === L.fold(b.title) && L.fold(x.author) === L.fold(b.author)); s.close(); if (twin) { go('livro/' + twin.id); return toast('Esse livro já está na sua estante.'); } bookForm({ ...b, genre: s.dataset.genre || b.genre }); },
  'book-edit': d => bookForm(bookOf(d.id)), rate: d => rateSheet(bookOf(d.id)),
  start: async d => { const b = bookOf(d.id); await save([['books', { ...b, status: 'lendo', start: b.start || now(), end: '' }]]); render(); toast('Boa leitura!'); },
  page: d => { const b = bookOf(d.id); sheet('Atualizar página', h`<form data-f="page" data-id="${b.id}" class="stack"><p class="lead">${b.title}</p>${field(b.pages ? `Em que página parou? (de ${b.pages})` : 'Em que página parou?', h`<input name="page" class="huge" inputmode="numeric" pattern="[0-9]*" maxlength="5" required value="${b.page || ''}">`)}<button class="btn main wide">Salvar</button></form>`, { form: true, cls: 'small' }).querySelector('input').select(); },
  finish: async d => { const b = bookOf(d.id), left = b.pages - b.page; if (b.pages && left > 0 && !await ask('Terminou o livro?', `Faltam ${plural(left, 'página', 'páginas')}, que serão contadas como lidas hoje.`, 'Terminei')) return; await finish(b); },
  'book-del': async (d, el) => { const n = all('quotes').filter(q => q.book === d.id).length + all('words').filter(w => w.book === d.id).length; if (!await ask('Excluir o livro?', `“${bookOf(d.id).title}” e o histórico de páginas dele serão apagados.${n ? ' As frases e palavras ficam, sem livro.' : ''}`, 'Excluir', true)) return;
    await save([['books', null, d.id], ...all('logs').filter(l => l.book === d.id).map(l => ['logs', null, l.id]), ...['quotes', 'words'].flatMap(k => all(k).filter(x => x.book === d.id).map(x => [k, { ...x, book: '' }]))]); close(el); go('estante'); toast('Livro excluído.'); },
  'quote-new': d => quoteForm({ book: d.book || reading() }), 'quote-edit': d => quoteForm(S.quotes.get(d.id)), 'quote-fav': async d => { const q = S.quotes.get(d.id); await save([['quotes', { ...q, fav: !q.fav }]]); render(); },
  'quote-del': async (d, el) => { if (!await ask('Excluir a frase?', 'Não dá para desfazer.', 'Excluir', true)) return; await save([['quotes', null, d.id]]); close(el); render(); toast('Frase excluída.'); },
  'quote-tr': (d, el) => busy(el, 'Traduzindo…', async () => { const f = el.form, t = f.text.value.trim(); if (!t) throw new Error('Escreva a frase primeiro.'); const r = await translate(t, count); if (f.isConnected) { f.tr.value = r.text; toast('Confira a tradução: o serviço pode errar.'); } }),
  fill: (d, el) => { const f = el.closest('form'); f[d.to].value = d.v; }, recall: recallSheet, review: reviewSheet,
  'word-new': d => wordForm({ book: d.book || reading(), lang: V.lastLang }), 'word-edit': d => wordForm(S.words.get(d.id)),
  'word-del': async (d, el) => { if (!await ask('Excluir a palavra?', 'Não dá para desfazer.', 'Excluir', true)) return; await save([['words', null, d.id]]); close(el); render(); toast('Palavra excluída.'); },
  lookup: (d, el) => busy(el, 'Buscando…', async () => {
    const f = el.form, w = f.word.value.trim(), s = f.sentence.value.trim(), box = $('.found', f); if (!w) throw new Error('Escreva a palavra primeiro.'); box.textContent = '';
    if (f.lang.value === 'pt') { const r = await define(w); if (!f.isConnected) return; const free = !f.meaning.value.trim(); if (free) f.meaning.value = r.text; box.innerHTML = h`<p class="hint">Fonte: ${r.source}. Confira se o sentido combina com a frase.</p>${free ? '' : h`<div class="chips"><button type="button" data-a="fill" data-to="meaning" data-v="${r.text}">Usar o significado encontrado</button></div>`}`; }
    else { const r = await translate(w, count); if (!f.isConnected) return; if (!f.meaning.value.trim()) f.meaning.value = r.text; box.innerHTML = h`<p class="hint">Fonte: MyMemory. Pode errar: confira com a frase.</p><div class="chips">${r.alts.map(a => h`<button type="button" data-a="fill" data-to="meaning" data-v="${a}">${a}</button>`)}</div>`; if (s && !f.sentenceTr.value.trim()) { const x = await translate(s, count); if (f.isConnected) f.sentenceTr.value = x.text; } }
  }),
  'tr-quote': (d, el) => { const f = el.form; if (!f.src.value.trim()) return toast('Escreva um texto primeiro.'); quoteForm({ text: f.src.value, tr: f.out.value, book: reading() }); },
  'tr-word': (d, el) => { const f = el.form; if (!f.src.value.trim()) return toast('Escreva um texto primeiro.'); if (f.src.value.trim().length > 120) return toast('Para guardar como palavra, traduza só a palavra ou expressão.'); wordForm({ word: f.src.value.trim(), meaning: f.out.value, lang: 'en', book: reading() }); },
  genre: d => { const g = L.genre(d.v), mine = all('books').filter(b => b.genre === g.id), w = s => mine.filter(b => b.status === s).sort(byTitle), sec = (t, l) => l.length ? h`<h3>${t}</h3><ul class="list">${l.map(b => bookRow(b, ''))}</ul>` : ''; sheet(g.name, h`${mine.length ? '' : h`<p>Nenhum livro de ${g.name.toLowerCase()} na estante ainda.</p>`}${sec('Lidos', w('lido'))}${sec('Lendo', w('lendo'))}${sec('Quero ler', w('quero'))}<button class="btn wide" data-a="ideas" data-v="${g.id}">Ver ideias na internet</button>`); },
  ideas: (d, el) => { close(el); searchSheet('', d.v); }, draw: () => { const l = L.challenge(all('books'), S.meta.card, V.period).filter(g => !g.count); if (l.length) A.genre({ v: l[Math.floor(Math.random() * l.length)].id }); },
  'card-edit': () => sheet('Gêneros da cartela', h`<form data-f="card" class="stack"><div class="opts wrap">${L.GENRES.map(g => h`<label><input type="checkbox" name="g" value="${g.id}" ${S.meta.card.includes(g.id) ? h`checked` : ''}><span>${g.name}</span></label>`)}</div><button class="btn main wide">Salvar</button></form>`, { form: true }),
  export: doExport,
};
const n = v => /^\d+$/.test(String(v).trim()) ? +v : 0, t = (f, k) => String(f.get(k) || '').trim();
const F = {
  search: (f, el) => runSearch(el.closest('dialog'), t(f, 'q')),
  book: async (f, el) => {
    const old = bookOf(el.dataset.id) || {}, status = t(f, 'status'), pages = n(f.get('pages')); let page = n(f.get('page')); const start = t(f, 'start'), end = t(f, 'end');
    if (pages && page > pages) throw new Error('A página atual é maior que o total de páginas.'); if (start && end && end < start) throw new Error('A data do fim é anterior ao início.');
    if (status === 'lido' && pages) page = pages;
    const b = L.clean.books({ ...old, id: old.id || uid(), created: old.created || 0, upd: 0, title: t(f, 'title'), author: t(f, 'author'), genre: t(f, 'genre'), status, pages, page, start, end: ['lido', 'parei'].includes(status) ? end : '', rating: f.get('rating'), diff: f.get('diff'), why: f.getAll('why'), diffNote: t(f, 'diffNote'), note: t(f, 'note'), cover: el.dataset.cover });
    if (!b) throw new Error('Escreva o título.'); await save([['books', b]]); close(el); if (!old.id) go('livro/' + b.id); render(); toast('Livro salvo.');
  },
  rate: async (f, el) => { await save([['books', L.clean.books({ ...bookOf(el.dataset.id), rating: f.get('rating'), diff: f.get('diff'), why: f.getAll('why'), diffNote: t(f, 'diffNote') })]]); close(el); render(); toast('Avaliação salva.'); },
  page: async (f, el) => {
    const b = bookOf(el.dataset.id), p = n(f.get('page')), before = b.page; if (b.pages && p > b.pages) throw new Error(`O livro tem ${b.pages} páginas.`); close(el);
    if (b.pages && p === b.pages) return finish(b); await setProgress(b, p); render(); toast(p > before ? `Mais ${plural(p - before, 'página lida', 'páginas lidas')}.` : 'Página corrigida.');
  },
  quote: async (f, el) => { const old = S.quotes.get(el.dataset.id) || {}, q = L.clean.quotes({ ...old, id: old.id || uid(), created: old.created || 0, upd: 0, text: t(f, 'text'), tr: t(f, 'tr'), page: t(f, 'page'), tag: t(f, 'tag'), book: t(f, 'book'), fav: !!f.get('fav') }); if (!q) throw new Error('Escreva a frase.'); await save([['quotes', q]]); close(el); render(); toast('Frase guardada.'); },
  word: async (f, el) => {
    const old = S.words.get(el.dataset.id) || {}, w = L.clean.words({ ...old, id: old.id || uid(), created: old.created || 0, upd: 0, due: old.due || now(), word: t(f, 'word'), lang: t(f, 'lang'), sentence: t(f, 'sentence'), sentenceTr: t(f, 'sentenceTr'), meaning: t(f, 'meaning'), book: t(f, 'book') });
    if (!w) throw new Error('Escreva a palavra.'); const twin = !old.id && all('words').find(x => x.lang === w.lang && L.fold(x.word) === L.fold(w.word)); if (twin && !await ask('Palavra repetida', `“${twin.word}” já está na sua lista. Guardar outra?`, 'Guardar')) return;
    V.lastLang = w.lang; await save([['words', w]]); close(el); render(); toast('Palavra guardada.');
  },
  translate: async (f, el) => { V.tr.src = t(f, 'src'); await busy($('.btn.main', el), 'Traduzindo…', async () => { const r = await translate(V.tr.src, count); V.tr.out = r.text; if (el.isConnected) { el.out.value = r.text; $('#left').textContent = fmt(left()); } }); },
  goals: async (f, el) => { await setMeta({ goals: { year: n(f.get('year')), day: n(f.get('day')) } }); close(el); render(); toast('Metas salvas.'); },
  card: async (f, el) => { const g = f.getAll('g'); if (!g.length) throw new Error('Escolha pelo menos um gênero.'); await setMeta({ card: g }); close(el); render(); },
};

document.addEventListener('click', async e => { const el = e.target.closest('[data-a]'); if (!el) return; if (el.dataset.a === 'close') return close(el); try { await A[el.dataset.a]?.(el.dataset, el); } catch (x) { fail(x); } });
document.addEventListener('submit', async e => { const el = e.target; if (!el.dataset.f) return; e.preventDefault(); if (el.dataset.busy) return; el.dataset.busy = '1'; try { await F[el.dataset.f](new FormData(el), el); } catch (x) { fail(x); } finally { delete el.dataset.busy; } });
document.addEventListener('input', e => { const k = e.target.dataset?.live; if (k) { V[k] = e.target.value; $('#live').innerHTML = k === 'shelfQ' ? shelfList() : k === 'quoteQ' ? quoteList() : wordList(); } if (e.target.form?.dataset.f === 'translate') V.tr[e.target.name] = e.target.value; });
document.addEventListener('change', async e => { if (!e.target.matches?.('[data-import]')) return; const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { if (f.size > 3e7) throw new Error('Arquivo grande demais para ser um backup.'); const s = await f.text(); importSheet(s, L.parseBackup(s)); } catch (x) { fail(x); } });
// Capa que não carrega some e deixa à mostra a capa colorida com o título.
document.addEventListener('error', e => { if (e.target.matches?.('.cover img')) e.target.remove(); }, true);
addEventListener('hashchange', () => { document.querySelectorAll('dialog').forEach(d => d.close()); render(); });
let day = now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && day !== now()) { day = now(); if (!$('dialog[open]')) render(); } });

try { await open(); render(); navigator.storage?.persist?.().catch(() => {}); }
catch (e) { console.warn(e); main.innerHTML = h`<p class="empty">Não consegui abrir o banco de dados deste navegador. Saia da navegação privada e abra de novo. (${e?.message})</p>`; }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('Modo offline indisponível', e));
