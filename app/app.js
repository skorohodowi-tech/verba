'use strict';
/* Verba: one advanced English word and one modern idiom a day + spaced review. All data stays on the device (localStorage). */

const KEY = 'slovo.v1';
const INTERVALS = [1, 3, 7, 21, 60, 180];   // days until next review, by stage
const REVIEW_CAP = 20;                      // max reviews per session
const W = window.WORDS;                     // study order
const BY = Object.fromEntries(W.map(e => [e.w, e]));
const KINDS = ['word', 'idiom'];
const kindOf = w => BY[w].pos === 'idiom' ? 'idiom' : 'word';

/* ---------- dates (local time) ---------- */
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)); };

/* ---------- state ---------- */
function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
function init() {
  const s = { v: 1, mig2: true, created: today(), words: {}, days: {} };
  for (const [w, seed] of Object.entries(window.SEED || {})) if (BY[w]) s.words[w] = { ...seed };
  return s;
}
let S = load() || init();
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
// v2 (18.12.2026): words from the level test no longer sit in review; untouched ones go back to the daily queue.
if (!S.mig2) {
  for (const [w, s] of Object.entries(S.words)) if (s.src === 'test' && s.status === 'learning' && !s.reviews) delete S.words[w];
  S.mig2 = true;
}
save();

const nextNew = kind => W.find(e => !S.words[e.w] && kindOf(e.w) === kind);
function takeNew(t, kind) {
  const e = nextNew(kind);
  if (!e) return null;
  S.words[e.w] = { status: 'learning', stage: 0, seen: t, due: addDays(t, INTERVALS[0]), lapses: 0 };
  (S.days[t] = S.days[t] || []).push(e.w);
  save();
  return e.w;
}
function todayWords() {
  const t = today(), l = S.days[t] = S.days[t] || [];
  for (const k of KINDS) if (!l.some(w => BY[w] && kindOf(w) === k)) takeNew(t, k);
  return l.filter(w => BY[w]);
}
function dueList() {
  const t = today();
  return Object.entries(S.words)
    .filter(([w, s]) => BY[w] && s.due && s.due <= t && s.status !== 'mastered')
    .sort((a, b) => a[1].due.localeCompare(b[1].due))
    .map(([w]) => w);
}
function grade(w, ok) {
  const t = today(), s = S.words[w];
  s.last = t; s.reviews = (s.reviews || 0) + 1;
  if (ok) {
    s.stage += 1;
    if (s.stage >= INTERVALS.length) { s.status = 'mastered'; s.due = null; }
    else s.due = addDays(t, INTERVALS[s.stage]);
  } else {
    s.stage = 0; s.lapses = (s.lapses || 0) + 1; s.status = 'learning'; s.due = addDays(t, INTERVALS[0]);
  }
  save();
}

// A mistake in free practice: the word comes back tomorrow, its stage is kept.
function bringBack(w) {
  const t = addDays(today(), 1), s = S.words[w];
  if (s.status === 'mastered') { s.status = 'learning'; s.stage = 3; }
  if (!s.due || s.due > t) s.due = t;
  s.lapses = (s.lapses || 0) + 1;
  save();
}

/* ---------- helpers ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = s => s.replace(/[{}]/g, '');
const exHTML = s => esc(s).replace(/\{([^}]+)\}/g, '<b>$1</b>');
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const SPK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
const MIC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v5"/></svg>';
// Does the spoken or typed sentence contain the target word (any form)?
const SMALL = new Set(('a an the to of in on at by for with and or be is are it its your you my his her their our someone someone\'s something ' +
  'yourself myself himself herself themselves ourselves itself that this not no as so up out off down over into from do have').split(' '));
function usesWord(w, text) {
  const tokens = String(text).toLowerCase().replace(/’/g, "'").split(/[^a-z0-9']+/).filter(Boolean);
  const stemOf = x => x.slice(0, Math.min(Math.max(x.length - 1, 1), Math.max(4, x.length - 3)));   // defy -> defied, cajole -> cajoled
  if (kindOf(w) === 'word') return tokens.some(t => t.startsWith(stemOf(w.toLowerCase())));
  const all = w.toLowerCase().split(/[^a-z0-9']+/).filter(Boolean);
  const main = all.filter(x => !SMALL.has(x)), need = main.length ? main : all;
  const short = x => x.length <= 4 ? x.replace(/e$/, '') : stemOf(x);   // short words must match whole: top is not to, shot is not shop
  const hit = need.filter(x => tokens.some(t => t.startsWith(short(x)))).length;
  return hit >= (need.length > 1 ? need.length - 1 : 1);   // one miss allowed: throw shade -> threw shade
}
function mineHTML(w, text) {
  const ok = usesWord(w, text);
  return `<div class="mine"><button class="speak" data-act="say" data-text="${esc(text)}" aria-label="Прослухати">${SPK}</button><span>«${esc(text)}»</span></div>
    <p class="small ${ok ? 'okc' : 'noc'}">${ok ? 'Розпізнано: вимова зрозуміла.' : '«' + esc(w) + '» у реченні не розпізнано. Спробуй ще раз, чіткіше.'}</p>`;
}
const POS = { adj: 'прикм.', noun: 'ім.', verb: 'дієсл.', adv: 'присл.', prep: 'прийм.', conj: 'спол.', excl: 'вигук', idiom: 'ідіома' };
const STATUS = { learning: 'вчу', known: 'знав', mastered: 'засвоєно' };

/* ---------- speech (iOS system voice) ---------- */
let voice = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices();
  voice = vs.find(v => /^en[-_]US/i.test(v.lang) && /Samantha|Ava|Allison|Alex|Google US/i.test(v.name))
       || vs.find(v => /^en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US'; if (voice) u.voice = voice; u.rate = 0.9;
  speechSynthesis.speak(u);
}

/* ---------- speech recognition (Safari uses Siri dictation) ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
function listen(w, btn) {
  const box = document.getElementById('heard-' + w);
  if (!SR) { box.innerHTML = '<p class="small noc">Цей браузер не вміє розпізнавати мову. Напиши речення текстом нижче.</p>'; btn.closest('.card').querySelector('details.typed').open = true; return; }
  if (rec) { rec.stop(); return; }
  rec = new SR();
  rec.lang = 'en-US'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  let text = '', failed = false;
  btn.classList.add('on'); btn.querySelector('span').textContent = 'Слухаю... натисни, щоб зупинити';
  rec.onresult = ev => {
    text = Array.from(ev.results).map(r => r[0].transcript).join(' ').trim();
    box.innerHTML = `<p class="small">«${esc(text)}»</p>`;
  };
  rec.onerror = ev => {
    failed = true;
    const why = {
      'not-allowed': 'Немає доступу до мікрофона. Дозволь його для цього сайту, а на iPhone увімкни Параметри > Загальні > Клавіатура > Диктування.',
      'service-not-allowed': 'Розпізнавання вимкнене. На iPhone увімкни Параметри > Загальні > Клавіатура > Диктування.',
      'no-speech': 'Нічого не почув. Натисни ще раз і говори одразу після натискання.',
      'network': 'Для розпізнавання потрібен інтернет.',
    }[ev.error] || 'Не вдалося розпізнати (' + ev.error + '). Спробуй ще раз.';
    box.innerHTML = `<p class="small noc">${esc(why)}</p>`;
  };
  rec.onend = () => {
    rec = null;
    btn.classList.remove('on'); btn.querySelector('span').textContent = 'Натисни і скажи речення англійською';
    if (text) {
      S.words[w].mine = text; save();
      box.innerHTML = mineHTML(w, text);
      const ta = btn.closest('.card').querySelector('textarea[data-own]'); if (ta) ta.value = text;
    } else if (!failed) box.innerHTML = '<p class="small noc">Нічого не почув. Спробуй ще раз.</p>';
  };
  try { rec.start(); } catch (e) { rec = null; box.innerHTML = `<p class="small noc">${esc(e.message)}</p>`; }
}

/* ---------- views ---------- */
const view = document.getElementById('view');
let tab = (location.hash || '#today').slice(1);
let todayKind = 'word';       // word | idiom
let todayIdx = null;          // which of today's words is shown
let detail = null;            // word opened from the list
let session = null;           // review session

function headHTML(e) {
  return `<h1 class="word${e.pos === 'idiom' ? ' idiom' : ''}">${esc(e.w)}</h1>
  <div class="pron">
    <button class="speak" data-act="say" data-text="${esc(e.w)}" aria-label="Озвучити">${SPK}</button>
    ${e.say ? `<span class="say">${esc(e.say)}</span>` : ''}${e.ipa ? `<span class="ipa">${esc(e.ipa)}</span>` : ''}<span class="pos">${POS[e.pos] || e.pos}</span>
  </div>`;
}
// Where the translation and the definition come from. e.uas: l Oxford/Lingea, c Cambridge (K Dictionaries), s slovnyk.me, w Wiktionary; e.alt: spelling the dictionaries use
const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
function sourcesHTML(e) {
  const w = e.alt || e.w, k = encodeURIComponent(w);
  const uk = {
    l: () => 'Oxford/Lingea',
    c: () => link('https://dictionary.cambridge.org/dictionary/english-ukrainian/' + encodeURIComponent(w.replace(/[ ']/g, '-')), 'Cambridge'),
    s: () => link('https://slovnyk.me/dict/engukr/' + encodeURIComponent(e.sk || w), 'slovnyk.me'),
    w: () => link('https://en.wiktionary.org/wiki/' + encodeURIComponent((e.pos === 'idiom' ? e.enw || w : w).replace(/ /g, '_')) + '#Translations', 'Wiktionary'),
  };
  const def = e.ens === 'wn' ? link('https://en-word.net/view/lemma/' + encodeURIComponent(e.w), 'Open English WordNet') : link('https://en.wiktionary.org/wiki/' + encodeURIComponent((e.enw || e.w).replace(/ /g, '_')), 'Wiktionary');
  return `<p class="small src">Переклад: ${e.uas ? [...e.uas].map(x => uk[x]()).join(', ') : 'приблизний, відповідника для цього значення у словниках не знайдено'}</p>
  <p class="small src">Визначення дослівно: ${def}</p>
  <p class="small src">Вимова і значення: ${link(e.src, e.src.includes('cambridge') ? 'Cambridge Dictionary' : 'Wiktionary')}</p>`;
}
function bodyHTML(e) {
  const s = S.words[e.w] || {};
  return `<p class="ua">${esc(e.ua)}</p>
  <p class="en">${esc(e.en)}</p>
  <div class="label">Приклади (торкнись, щоб почути)</div>
  <ul class="ex">${e.ex.map(x => `<li data-act="say" data-text="${esc(plain(x))}">${exHTML(x)}</li>`).join('')}</ul>
  ${e.note ? `<div class="note">${esc(e.note)}</div>` : ''}
  ${e.show ? `<p class="small src">Звучить у What We Do in the Shadows: сезон ${Number(e.show.slice(1, 3))}, серія ${Number(e.show.slice(4))}</p>` : ''}
  ${sourcesHTML(e)}
  <div class="label">Скажи своє речення з ${e.pos === 'idiom' ? 'цією ідіомою' : 'цим словом'}</div>
  <button class="btn mic" data-act="mic" data-w="${esc(e.w)}">${MIC}<span>Натисни і скажи речення англійською</span></button>
  <div class="heard" id="heard-${esc(e.w)}">${s.mine ? mineHTML(e.w, s.mine) : ''}</div>
  <details class="typed"><summary>або написати текстом</summary>
  <textarea data-own="${esc(e.w)}" placeholder="Твоє речення">${esc(s.mine || '')}</textarea>
  <div class="saved" id="saved-${esc(e.w)}"></div></details>`;
}

function renderToday() {
  const all = todayWords(), idiom = todayKind === 'idiom';
  const list = all.filter(w => kindOf(w) === todayKind);
  const d0 = new Date().toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' });
  const dateStr = d0.charAt(0).toUpperCase() + d0.slice(1);
  const due = dueList().length;
  const top = `<div class="date">${esc(dateStr)}</div>
    <div class="seg">${KINDS.map(k => `<button class="${k === todayKind ? 'on' : ''}" data-act="kind" data-k="${k}">${k === 'idiom' ? 'Ідіома дня' : 'Слово дня'}</button>`).join('')}</div>`;
  if (!list.length) {
    view.innerHTML = `${top}
      <div class="empty"><div class="big">${idiom ? 'Нові ідіоми' : 'Нові слова'} закінчились</div>Усе вже в роботі. Продовжуй повторення.</div>
      ${due ? `<button class="btn" data-act="go-review">Повторити: ${due}</button>` : ''}`;
    return;
  }
  if (todayIdx === null || todayIdx >= list.length) todayIdx = list.length - 1;
  const e = BY[list[todayIdx]], s = S.words[e.w];
  const open = !!s.opened;
  view.innerHTML = `${top}
    <div class="card">${headHTML(e)}
      ${open ? bodyHTML(e) : `<p class="hint">Спершу спробуй згадати або вгадати, що це означає. Потім відкрий.</p>
        <div class="row"><button class="btn ghost" data-act="knew" data-w="${esc(e.w)}">${idiom ? 'Знаю цю ідіому' : 'Знаю це слово'}</button>
        <button class="btn" data-act="open" data-w="${esc(e.w)}">Показати значення</button></div>`}
    </div>
    ${open && s.status === 'learning' && s.stage === 0 && !s.reviews ? `<button class="btn ghost" data-act="knew" data-w="${esc(e.w)}">${idiom ? 'Я цю ідіому вже знав, дай іншу' : 'Я це слово вже знав, дай інше'}</button>` : ''}
    ${due ? `<button class="btn" data-act="go-review">Повторити: ${due}</button>` : ''}
    ${list.length > 1 ? `<p class="small">Сьогодні: ${list.map((w, i) => i === todayIdx ? `<b>${esc(w)}</b>` : `<a href="#" data-act="show-today" data-i="${i}">${esc(w)}</a>`).join(', ')}</p>` : ''}
    ${open && nextNew(todayKind) ? `<button class="btn ghost" data-act="more">${idiom ? 'Ще одна ідіома сьогодні' : 'Ще одне слово сьогодні'}</button>` : ''}`;
}

/* ---------- pairs: match Ukrainian and English tiles ---------- */
const PAIRS = 5, PAIRS_MIN = 3, ROUNDS = 3;
const uaKeys = w => BY[w].ua.toLowerCase().replace(/\([^)]*\)/g, '').split(/[,;]/).map(x => x.trim()).filter(Boolean);
const clash = (a, b) => { const k = uaKeys(a); return uaKeys(b).some(x => k.includes(x)); };   // same translation: two right answers
const addable = (w, list) => !list.includes(w) && !list.some(x => clash(x, w));
const seenWords = () => Object.keys(S.words).filter(w => BY[w] && (S.words[w].opened || S.words[w].reviews || S.words[w].status !== 'learning'));
function makePairs(graded, fillers) {
  const words = [];
  for (const w of [...graded, ...fillers]) if (words.length < PAIRS && addable(w, words)) words.push(w);
  if (words.length < PAIRS_MIN) return null;
  return { type: 'pairs', words, graded: graded.filter(w => words.includes(w)), left: shuffle(words), right: shuffle(words), done: [], miss: [], sel: null, bad: null, answered: null };
}
function practiceItems() {
  const items = [], used = new Set();
  const byKind = Object.fromEntries(KINDS.map(k => [k, shuffle(seenWords().filter(w => kindOf(w) === k)).sort((a, b) => (S.words[b].lapses || 0) - (S.words[a].lapses || 0))]));
  for (let i = 0; i < ROUNDS; i++) {
    const free = k => byKind[k].filter(w => !used.has(w));
    const kinds = i % 2 ? ['idiom', 'word'] : ['word', 'idiom'];
    const q = makePairs([], free(kinds[0])) || makePairs([], free(kinds[1])) || makePairs([], shuffle([...free('word'), ...free('idiom')]));
    if (!q) break;
    q.words.forEach(w => used.add(w)); items.push(q);
  }
  return items;
}
function pairsHTML(q) {
  const tile = (w, side) => {
    const id = side + w, cls = ['tile'];
    if (q.done.includes(w)) cls.push('done'); else if (q.bad && q.bad.includes(id)) cls.push('wrong'); else if (q.sel === id) cls.push('sel');
    return `<button class="${cls.join(' ')}" data-act="tile" data-side="${side}" data-w="${esc(w)}" ${q.done.includes(w) ? 'disabled' : ''}>${esc(side === 'u' ? BY[w].ua : w)}</button>`;
  };
  const lost = q.miss.length ? `Сплутано, повернеться завтра: ${q.miss.map(esc).join(', ')}` : 'Усі пари без помилок';
  return `<div class="label">З'єднай пари</div>
    <div class="pairs">${q.left.map((w, i) => tile(w, 'u') + tile(q.right[i], 'e')).join('')}</div>
    ${q.answered ? `<p class="verdict ${q.miss.length ? 'no' : 'ok'}">${lost}</p>` : ''}`;
}
function tapTile(q, side, w) {
  if (q.answered || q.done.includes(w)) return;
  q.bad = null;
  if (side === 'e') speak(w);
  if (!q.sel || q.sel[0] === side) { q.sel = side + w; render(); return; }
  const other = q.sel.slice(1);
  if (other === w) {
    q.done.push(w); q.sel = null;
    if (q.done.length === q.words.length) {
      q.answered = 'done';
      for (const x of q.words) {
        const ok = !q.miss.includes(x);
        if (ok) session.ok++;
        if (q.graded.includes(x)) grade(x, ok); else if (!ok) bringBack(x);
      }
    }
  } else {
    for (const x of [other, w]) if (!q.miss.includes(x)) q.miss.push(x);
    q.bad = [q.sel, side + w]; q.sel = null;
    setTimeout(() => { if (q.bad && tab === 'review' && session && session.items[session.i] === q) { q.bad = null; render(); } }, 600);
  }
  render();
}

function makeQuestion(w) {
  const e = BY[w], s = S.words[w];
  const types = s.stage <= 1 ? ['meaning', 'cloze'] : ['cloze', 'recall', 'meaning'];
  const type = pick(types);
  const fits = x => x !== w && kindOf(x) === kindOf(w) && !clash(x, w);
  const seen = Object.keys(S.words).filter(x => BY[x] && fits(x));
  const pool = shuffle(seen.length >= 6 ? seen : W.map(x => x.w).filter(fits));
  const samePos = pool.filter(x => BY[x].pos === e.pos);
  const distract = [...new Set([...samePos, ...pool])].slice(0, 3);
  return { w, type, ex: pick(e.ex), opts: shuffle([w, ...distract]), answered: null };
}

// Up to half of the due words (early stages only) are checked with pairs, the rest with harder questions.
function reviewItems(due) {
  const early = due.filter(w => S.words[w].stage <= 2);
  const kind = early.length ? kindOf(early[0]) : 'word';
  const graded = shuffle(early.filter(w => kindOf(w) === kind)).slice(0, Math.min(PAIRS, Math.ceil(due.length / 2)));
  const rest = shuffle(seenWords().filter(w => !due.includes(w)));
  const q = graded.length ? makePairs(graded, [...rest.filter(w => kindOf(w) === kind), ...rest.filter(w => kindOf(w) !== kind)]) : null;
  const inPairs = q ? q.graded : [];
  return [...(q ? [q] : []), ...due.filter(w => !inPairs.includes(w)).map(makeQuestion)];
}
const startSession = (items, practice) => ({ items, practice, i: 0, ok: 0, total: items.reduce((n, q) => n + (q.type === 'pairs' ? q.words.length : 1), 0) });
const practiceBtn = cls => seenWords().length >= PAIRS_MIN ? `<button class="btn ${cls}" data-act="practice">Тренування: з'єднай пари</button>` : '';

function renderReview() {
  if (!session) {
    const due = dueList();
    if (!due.length) {
      const next = Object.values(S.words).filter(s => s.due).map(s => s.due).sort()[0];
      view.innerHTML = `<div class="empty"><div class="big">На сьогодні все повторено</div>${next ? `Наступне повторення: ${esc(next.split('-').reverse().join('.'))}` : 'Повторень поки немає.'}</div>${practiceBtn('')}`;
      return;
    }
    session = startSession(reviewItems(due.slice(0, REVIEW_CAP)), false);
  }
  const { items, i } = session;
  if (i >= items.length) {
    const left = dueList().length;
    view.innerHTML = `<div class="empty"><div class="big">Готово: ${session.ok} з ${session.total}</div>
      ${session.practice ? 'Сплутані слова повернуться завтра.' : "Помилки повернуться завтра, правильні слова з'являться пізніше."}</div>
      ${left ? `<button class="btn" data-act="new-session">Ще ${Math.min(left, REVIEW_CAP)} повторень</button>` : ''}
      ${practiceBtn(left ? 'ghost' : '')}
      <button class="btn ghost" data-act="go-today">До слова дня</button>`;
    return;
  }
  const q = items[i], e = q.w && BY[q.w];
  const bar = `<div class="progress"><div style="width:${(i / items.length) * 100}%"></div></div>`;
  let body = '';
  if (q.type === 'pairs') body = pairsHTML(q);
  else if (q.type === 'recall') {
    body = `<div class="card">${headHTML(e)}
      ${q.answered === null ? `<p class="hint">Згадай значення, потім перевір себе.</p><button class="btn" data-act="reveal-recall">Перевірити</button>`
        : `<p class="ua">${esc(e.ua)}</p><p class="en">${esc(e.en)}</p><ul class="ex"><li data-act="say" data-text="${esc(plain(q.ex))}">${exHTML(q.ex)}</li></ul>`}
    </div>
    ${q.answered === 'shown' ? `<div class="row"><button class="btn bad" data-act="self" data-ok="0">Не згадав</button><button class="btn good" data-act="self" data-ok="1">Згадав</button></div>` : ''}`;
  } else {
    const prompt = q.type === 'cloze'
      ? `<div class="label">Встав ${e.pos === 'idiom' ? 'пропущену ідіому' : 'пропущене слово'}</div><p class="q">${esc(q.ex).replace(/\{[^}]+\}/, '<span class="blank">&nbsp;</span>')}</p>`
      : `<div class="label">${e.pos === 'idiom' ? 'Яка ідіома' : 'Яке слово'} означає</div><p class="q">${esc(e.ua)}</p>`;
    const opts = q.opts.map(o => {
      let cls = 'opt';
      if (q.answered !== null) { if (o === q.w) cls += ' right'; else if (o === q.answered) cls += ' wrong'; }
      return `<button class="${cls}" data-act="answer" data-o="${esc(o)}" ${q.answered !== null ? 'disabled' : ''}>${esc(o)}</button>`;
    }).join('');
    body = `<div class="card">${prompt}<div class="opts">${opts}</div>
      ${q.answered !== null ? `<p class="verdict ${q.answered === q.w ? 'ok' : 'no'}">${q.answered === q.w ? 'Правильно' : 'Ні, правильно: ' + esc(q.w)}</p>
        <div class="pron"><button class="speak" data-act="say" data-text="${esc(q.w)}">${SPK}</button><span class="say">${esc(e.say || e.w)}</span></div>
        <p class="en" style="margin-top:8px">${esc(e.ua)}</p>` : ''}
    </div>`;
  }
  const next = q.answered !== null && q.answered !== 'shown' ? `<button class="btn" data-act="next">Далі</button>` : '';
  view.innerHTML = `${bar}<p class="small">${i + 1} з ${items.length}</p>${body}${next}`;
}

function renderList() {
  if (detail) {
    const e = BY[detail], s = S.words[detail];
    view.innerHTML = `<button class="back" data-act="back">‹ Мої слова</button>
      <div class="card">${headHTML(e)}${bodyHTML(e)}</div>
      <p class="small">Статус: ${STATUS[s.status] || s.status}. ${s.due ? 'Наступне повторення: ' + s.due.split('-').reverse().join('.') : ''} ${s.lapses ? 'Помилок: ' + s.lapses : ''}</p>`;
    return;
  }
  const entries = Object.entries(S.words).filter(([w]) => BY[w]);
  const count = st => entries.filter(([, s]) => s.status === st).length;
  const ahead = W.length - entries.length;
  const order = entries.sort((a, b) => (b[1].seen || '').localeCompare(a[1].seen || '') || a[0].localeCompare(b[0]));
  view.innerHTML = `<div class="stats">
      <div class="stat"><b>${count('learning')}</b><span>вчу</span></div>
      <div class="stat"><b>${count('known')}</b><span>знав</span></div>
      <div class="stat"><b>${count('mastered')}</b><span>засвоєно</span></div>
      <div class="stat"><b>${ahead}</b><span>попереду</span></div></div>
    <input type="search" id="q" placeholder="Пошук слова або перекладу">
    <ul class="list" id="wl">${order.map(([w, s]) => `<li data-act="detail" data-w="${esc(w)}" data-s="${esc((w + ' ' + BY[w].ua).toLowerCase())}">
      <span class="w">${esc(w)}${kindOf(w) === 'idiom' ? '<span class="tag">ідіома</span>' : ''}${s.status !== 'learning' ? `<span class="tag">${STATUS[s.status]}</span>` : ''}</span><span class="m">${esc(BY[w].ua.split(',')[0])}</span></li>`).join('')}</ul>
    <details><summary>Налаштування і резервна копія</summary>
      <p class="small">Прогрес зберігається лише на цьому телефоні. Раз на місяць варто зберегти копію.</p>
      <button class="btn ghost" data-act="export">Зберегти копію прогресу</button>
      <button class="btn ghost" data-act="import">Відновити з копії</button>
      <input type="file" id="imp" accept="application/json,.json" hidden>
      <p class="small">Щоденне нагадування: застосунок «Команди», вкладка «Автоматизація», «Час доби», дія «Показати сповіщення» з текстом «Слово дня».</p>
      <p class="small">У застосунку слів: ${W.filter(e => e.pos !== 'idiom').length}, ідіом: ${W.filter(e => e.pos === 'idiom').length}.</p>
    </details>`;
}

function render() {
  if (rec) { try { rec.abort(); } catch {} rec = null; }
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const due = dueList().length;
  document.getElementById('due-badge').textContent = due ? String(due) : '';
  if (tab === 'review') renderReview(); else if (tab === 'list') renderList(); else renderToday();
}
function go(t) { tab = t; location.hash = t; window.scrollTo(0, 0); render(); }

/* ---------- events ---------- */
document.getElementById('tabs').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.tab === 'list') detail = null;
  if (b.dataset.tab === 'review' && session && session.i >= session.items.length) session = null;
  go(b.dataset.tab);
});

view.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act, t = today();
  if (el.tagName === 'A') ev.preventDefault();
  switch (act) {
    case 'say': speak(el.dataset.text); break;
    case 'mic': if (window.speechSynthesis) speechSynthesis.cancel(); listen(el.dataset.w, el); break;
    case 'open': S.words[el.dataset.w].opened = true; save(); speak(el.dataset.w); render(); break;
    case 'knew': {
      const s = S.words[el.dataset.w];
      Object.assign(s, { status: 'known', stage: 3, due: addDays(t, INTERVALS[3]) });
      save(); takeNew(t, todayKind); todayIdx = null; render(); window.scrollTo(0, 0); break;
    }
    case 'more': takeNew(t, todayKind); todayIdx = null; render(); window.scrollTo(0, 0); break;
    case 'kind': todayKind = el.dataset.k; todayIdx = null; render(); break;
    case 'show-today': todayIdx = Number(el.dataset.i); render(); break;
    case 'go-review': session = null; go('review'); break;
    case 'go-today': session = null; go('today'); break;
    case 'new-session': session = null; render(); break;
    case 'answer': {
      const q = session.items[session.i]; if (q.answered !== null) break;
      q.answered = el.dataset.o;
      const ok = q.answered === q.w; if (ok) session.ok++;
      grade(q.w, ok); render(); break;
    }
    case 'tile': tapTile(session.items[session.i], el.dataset.side, el.dataset.w); break;
    case 'practice': session = startSession(practiceItems(), true); go('review'); break;
    case 'reveal-recall': session.items[session.i].answered = 'shown'; speak(session.items[session.i].w); render(); break;
    case 'self': {
      const q = session.items[session.i], ok = el.dataset.ok === '1';
      if (ok) session.ok++;
      grade(q.w, ok); session.i++; render(); window.scrollTo(0, 0); break;
    }
    case 'next': session.i++; render(); window.scrollTo(0, 0); break;
    case 'detail': detail = el.dataset.w; render(); window.scrollTo(0, 0); break;
    case 'back': detail = null; render(); break;
    case 'export': exportData(); break;
    case 'import': document.getElementById('imp').click(); break;
  }
});

let ownTimer = null;
view.addEventListener('input', ev => {
  if (ev.target.id === 'q') {
    const q = ev.target.value.trim().toLowerCase();
    document.querySelectorAll('#wl li').forEach(li => { li.style.display = !q || li.dataset.s.includes(q) ? '' : 'none'; });
    return;
  }
  const w = ev.target.dataset && ev.target.dataset.own; if (!w) return;
  clearTimeout(ownTimer);
  ownTimer = setTimeout(() => {
    S.words[w].mine = ev.target.value; save();
    const box = document.getElementById('heard-' + w); if (box) box.innerHTML = ev.target.value.trim() ? mineHTML(w, ev.target.value.trim()) : '';
    const m = document.getElementById('saved-' + w); if (m) { m.textContent = 'Збережено'; setTimeout(() => { m.textContent = ''; }, 1500); }
  }, 500);
});
view.addEventListener('change', async ev => {
  if (ev.target.id !== 'imp' || !ev.target.files[0]) return;
  try {
    const data = JSON.parse(await ev.target.files[0].text());
    if (!data || !data.words || !data.days) throw new Error('не той файл');
    if (!confirm(`Замінити поточний прогрес копією (${Object.keys(data.words).length} слів)?`)) return;
    S = data; save(); detail = null; todayIdx = null; render(); alert('Прогрес відновлено');
  } catch (e) { alert('Не вдалося прочитати файл: ' + e.message); }
});

async function exportData() {
  const name = `slovo-${today()}.json`;
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// A new day can start while the app sits in the background.
let shownDay = today();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && today() !== shownDay) { shownDay = today(); todayIdx = null; session = null; render(); }
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
render();
