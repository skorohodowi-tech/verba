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

// A word never opened on its own day is offered again before anything new, and is not reviewed until it has been seen.
const nextNew = kind => W.find(e => kindOf(e.w) === kind && (!S.words[e.w] || (fresh(e.w) && !(S.days[today()] || []).includes(e.w))));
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
    .filter(([w, s]) => BY[w] && s.due && s.due <= t && s.status !== 'mastered' && !fresh(w))
    .sort((a, b) => a[1].due.localeCompare(b[1].due))
    .map(([w]) => w);
}
function grade(w, ok) {
  const t = today(), s = S.words[w];
  s.last = t; s.reviews = (s.reviews || 0) + 1;
  S.rev = { [t]: ((S.rev && S.rev[t]) || 0) + 1 };   // reviewed today, for the day plan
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
const ico = (d, n = 24) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  out: ico('<path d="M8 16 16 8M9.500 8H16v6.500"/>', 18),
  check: ico('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 18), close: ico('<path d="M6 6l12 12M18 6 6 18"/>', 20), back: ico('<path d="m15 5-7 7 7 7"/>'), next: ico('<path d="m9 6 6 6-6 6"/>', 18),
  gear: ico('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
};
const SPK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
const MIC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v5"/></svg>';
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
const SR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
const LANG = { uk: 'uk-UA', en: 'en-US' };
let rec = null;
// Listen once. The words appear in `box` as they are heard; done(text) gets the result. A second tap on the button stops listening.
function hear(lang, btn, box, done) {
  const no = t => { box.innerHTML = `<p class="small noc">${esc(t)}</p>`; };
  if (!SR()) { no('Цей браузер не вміє розпізнавати мову. Напиши текстом.'); const d = view.querySelector('details.typed'); if (d) d.open = true; return; }
  if (rec) { rec.stop(); return; }
  if (window.speechSynthesis) speechSynthesis.cancel();
  const me = rec = new (SR())(), span = btn.querySelector('span'), label = span.textContent;
  me.lang = lang; me.interimResults = true; me.continuous = false; me.maxAlternatives = 1;
  let text = '', failed = false;
  btn.classList.add('on'); span.textContent = 'Слухаю... натисни, щоб зупинити';
  const rest = () => { btn.classList.remove('on'); span.textContent = label; };
  me.onresult = ev => {
    if (rec !== me) return;
    text = Array.from(ev.results).map(r => r[0].transcript).join(' ').trim();
    box.innerHTML = `<p class="small">«${esc(text)}»</p>`;
  };
  me.onerror = ev => {
    if (rec !== me) return;
    failed = true;
    no({
      'not-allowed': 'Немає доступу до мікрофона. Дозволь його для цього сайту, а на iPhone увімкни Параметри > Загальні > Клавіатура > Диктування.',
      'service-not-allowed': 'Розпізнавання вимкнене. На iPhone увімкни Параметри > Загальні > Клавіатура > Диктування.',
      'no-speech': 'Нічого не почув. Натисни ще раз і говори одразу після натискання.',
      'network': 'Для розпізнавання потрібен інтернет.',
      'language-not-supported': 'Телефон не розпізнає цю мову. Спробуй іншу або напиши текстом.',
    }[ev.error] || 'Не вдалося розпізнати (' + ev.error + '). Спробуй ще раз.');
  };
  me.onend = () => {
    rest();
    if (rec !== me) return;   // the screen or the language changed meanwhile
    rec = null;
    if (text) done(text); else if (!failed) no('Нічого не почув. Спробуй ще раз.');
  };
  try { me.start(); } catch (e) { rec = null; rest(); no(e.message); }
}
function hush() { const r = rec; rec = null; if (r) { try { r.abort(); } catch {} } }
const listen = (w, btn) => {
  const box = document.getElementById('heard-' + w);
  hear(LANG.en, btn, box, text => {
    S.words[w].mine = text; save();
    box.innerHTML = mineHTML(w, text);
    const ta = btn.closest('.own').querySelector('textarea[data-own]'); if (ta) ta.value = text;
  });
};

/* ---------- say what it means first, then see the card ---------- */
const guessLang = () => S.gl === 'en' ? 'en' : 'uk';
const guessAsk = idiom => `<section class="guess"><p class="hint">Як ти розумієш ${idiom ? 'цю ідіому' : 'це слово'}? Скажи своїми словами, потім відкрию картку.</p>
  <div class="seg" role="group" aria-label="Мова відповіді">${[['uk', 'Українською'], ['en', 'Англійською']].map(([k, n]) => `<button data-act="guess-lang" data-k="${k}" aria-pressed="${guessLang() === k}">${n}</button>`).join('')}</div>
  <div class="heard" id="guess-box" aria-live="polite"></div>
  <details class="typed"><summary>Написати текстом</summary><textarea id="guess-text" lang="${guessLang()}" placeholder="Що це означає?" aria-label="Що це означає?"></textarea></details></section>`;
const guessBar = w => `<footer class="bar"><button class="btn mic" data-act="guess" data-w="${esc(w)}">${MIC}<span>Сказати, що це означає</span></button><button class="btn text" data-act="open" data-w="${esc(w)}">Не знаю, покажи</button></footer>`;
// True only when a whole translation from the card was said. Anything else is left for the reader to compare: free wording cannot be judged by matching.
function guessHit(w, text) {
  const cut = t => t.toLowerCase().replace(/[’ʼ']/g, '').split(/[^\p{L}]+/u).filter(Boolean), said = cut(text);
  const stem = x => x.length <= 4 ? x : x.slice(0, Math.max(4, x.length - 3));
  return uaKeys(w).some(k => { const need = cut(k); return need.length > 0 && said.includes('не') === need.includes('не') && need.every(n => said.some(t => n.length <= 4 ? t === n : t.startsWith(stem(n)))); });
}
const guessHTML = (w, text) => !text ? '' : `<div class="yours"><p class="small">Твоя версія</p><p>«${esc(text)}»</p><p class="small${guessHit(w, text) ? ' okc' : ''}">${guessHit(w, text) ? 'Збігається з перекладом.' : 'Порівняй зі значенням нижче.'}</p></div>`;
function reveal(w, text) {
  const ta = document.getElementById('guess-text'), said = text || (ta && ta.value.trim()) || '';
  if (path() === 'session') { const q = session.items[session.i]; q.guess = said; q.answered = 'shown'; }
  else { S.words[w].opened = true; if (said) S.words[w].guess = said; save(); }
  render(); window.scrollTo(0, 0); speak(w);
}

/* ---------- wording ---------- */
const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
const nWords = n => `${n} ${plural(n, 'слово', 'слова', 'слів')}`;
const nDays = n => `${n} ${plural(n, 'день', 'дні', 'днів')}`;
const dayNo = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
function whenText(due) {
  const n = dayNo(due) - dayNo(today());
  return n <= 0 ? 'сьогодні' : n === 1 ? 'завтра' : `за ${nDays(n)}`;
}
const nextText = w => { const s = S.words[w]; return s.status === 'mastered' || !s.due ? 'Засвоєно, більше не питатиму' : `Повторимо ${whenText(s.due)}`; };

/* ---------- navigation: #today #lesson/word #lesson/idiom #session #practice #words #w/<word> #settings ---------- */
const view = document.getElementById('view'), tabs = document.getElementById('tabs');
const OLD = { review: 'practice', list: 'words' };
const path = () => { const h = decodeURIComponent(location.hash.slice(1)) || 'today'; return OLD[h] || h; };
const depth = () => (history.state && history.state.n) || 0;
function go(h) { history.pushState({ n: depth() + 1 }, '', '#' + encodeURIComponent(h)); render(); window.scrollTo(0, 0); }
function swap(h) { history.replaceState(history.state, '', '#' + encodeURIComponent(h)); render(); window.scrollTo(0, 0); }
function back(fallback) { if (depth() > 0) history.back(); else swap(fallback); }
window.addEventListener('popstate', () => { render(); window.scrollTo(0, 0); });

/* ---------- toast with undo ---------- */
let toastTimer = null, undoState = null;
function toast(text, before) {
  const t = document.getElementById('toast');
  undoState = before || null;
  t.innerHTML = `<span>${esc(text)}</span>${before ? '<button data-undo>Скасувати</button>' : ''}`;
  t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 6000);
}
document.getElementById('toast').addEventListener('click', ev => {
  if (!ev.target.closest('[data-undo]') || !undoState) return;
  S = JSON.parse(undoState); undoState = null; save();
  document.getElementById('toast').classList.remove('on'); render();
});

/* ---------- the day plan ---------- */
let session = null;           // review session
const ofKind = k => todayWords().filter(w => kindOf(w) === k);
const fresh = w => S.words[w].status === 'learning' && !S.words[w].opened && !S.words[w].reviews;
const pending = k => ofKind(k).some(fresh);
function nextStep() {
  for (const k of KINDS) if (pending(k)) return 'lesson/' + k;
  return dueList().length ? 'session' : null;
}
const STEP = { 'lesson/word': 'слово дня', 'lesson/idiom': 'ідіома дня', session: 'повторення' };
function dayDone(d) {
  if (S.done && S.done[d]) return true;
  const l = (S.days[d] || []).filter(w => S.words[w]);
  return d < today() && l.length > 0 && l.every(w => !fresh(w));
}
function weekHTML() {
  const t = today(), wd = (new Date().getDay() + 6) % 7;
  return `<ol class="week" aria-label="Цей тиждень">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map((n, i) => {
    const d = addDays(t, i - wd), done = dayDone(d);
    return `<li class="${done ? 'done' : ''}${d === t ? ' now' : ''}" aria-label="${n}: ${done ? 'виконано' : d > t ? 'попереду' : d === t ? 'сьогодні' : 'пропущено'}"><span>${n}</span><i></i></li>`;
  }).join('')}</ol>`;
}

/* ---------- shared pieces ---------- */
const speakBtn = (text, cls = '') => `<button class="speak ${cls}" data-act="say" data-text="${esc(text)}" aria-label="Прослухати: ${esc(text)}">${SPK}</button>`;
function headHTML(e) {
  return `<div class="head"><div><h1 class="word${e.pos === 'idiom' ? ' idiom' : ''}" lang="en">${esc(e.w)}</h1>
    <p class="pron">${e.say ? `<span class="say">${esc(e.say)}</span>` : ''}${e.ipa ? `<span class="ipa">${esc(e.ipa)}</span>` : ''}<span class="pos">${POS[e.pos] || e.pos}</span></p></div>
    ${speakBtn(e.w, 'big')}</div>`;
}
const meaningHTML = e => `<p class="ua">${esc(e.ua)}${e.uas ? '' : ' <span class="tag warn">приблизно</span>'}</p><p class="en" lang="en">${esc(e.en)}</p>`;
const exRow = x => `<li><button data-act="say" data-text="${esc(plain(x))}"><span lang="en">${exHTML(x)}</span>${SPK}</button></li>`;

// Where the translation and the definition come from. e.uas: l Oxford/Lingea, c Cambridge (K Dictionaries), s slovnyk.me, w Wiktionary; e.alt: spelling the dictionaries use
const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
function sourcesHTML(e) {
  const w = e.alt || e.w;
  const uk = {
    l: () => 'Oxford/Lingea',
    c: () => link('https://dictionary.cambridge.org/dictionary/english-ukrainian/' + encodeURIComponent(w.replace(/[ ']/g, '-')), 'Cambridge'),
    s: () => link('https://slovnyk.me/dict/engukr/' + encodeURIComponent(e.sk || w), 'slovnyk.me'),
    w: () => link('https://en.wiktionary.org/wiki/' + encodeURIComponent((e.pos === 'idiom' ? e.enw || w : w).replace(/ /g, '_')) + '#Translations', 'Wiktionary'),
  };
  const def = e.ens === 'wn' ? link('https://en-word.net/view/lemma/' + encodeURIComponent(e.w), 'Open English WordNet') : link('https://en.wiktionary.org/wiki/' + encodeURIComponent((e.enw || e.w).replace(/ /g, '_')), 'Wiktionary');
  return `<details class="src"><summary>Джерела</summary>
    <p>Переклад: ${e.uas ? [...e.uas].map(x => uk[x]()).join(', ') : 'приблизний, відповідника для цього значення у словниках не знайдено'}</p>
    <p>Визначення дослівно: ${def}</p>
    <p>Вимова і значення: ${link(e.src, e.src.includes('cambridge') ? 'Cambridge Dictionary' : 'Wiktionary')}</p></details>`;
}
const MIC_TXT = 'Сказати речення';
// People say idioms with a real person inside, so search for the longest part without "someone", "one's" and the like; e.clip is set where that part alone would find something else.
const heardAs = e => e.clip ? e.clip : e.pos !== 'idiom' ? e.w : e.w.split(/\b(?:someone's|somebody's|someone|somebody|something|one's|oneself)\b/).map(x => x.trim()).sort((a, b) => b.length - a.length)[0] || e.w;
function bodyHTML(e) {
  const s = S.words[e.w] || {};
  return `${meaningHTML(e)}
  <h2>Приклади</h2>
  <ul class="ex">${e.ex.map(exRow).join('')}</ul>
  ${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}
  ${e.show ? `<p class="small">Звучить у What We Do in the Shadows: сезон ${Number(e.show.slice(1, 3))}, серія ${Number(e.show.slice(4))}</p>` : ''}
  <h2>Почути вживу</h2>
  <div class="clips"><a href="https://www.playphrase.me/#/search?q=${encodeURIComponent(heardAs(e))}" target="_blank" rel="noopener"><span>У серіалах і кіно</span><small>PlayPhrase</small>${I.out}</a>
  <a href="https://youglish.com/pronounce/${encodeURIComponent(heardAs(e))}/english" target="_blank" rel="noopener"><span>У виступах та інтерв’ю</span><small>YouGlish</small>${I.out}</a></div>
  <section class="own"><h2>Твоє речення, за бажанням</h2>
    <button class="btn soft mic" data-act="mic" data-w="${esc(e.w)}">${MIC}<span>${MIC_TXT}</span></button>
    <div class="heard" id="heard-${esc(e.w)}" aria-live="polite">${s.mine ? mineHTML(e.w, s.mine) : ''}</div>
    <details class="typed"><summary>Написати текстом</summary>
    <textarea data-own="${esc(e.w)}" lang="en" placeholder="Речення англійською" aria-label="Твоє речення">${esc(s.mine || '')}</textarea>
    <div class="saved" id="saved-${esc(e.w)}" aria-live="polite"></div></details></section>
  ${sourcesHTML(e)}`;
}
const topbar = (mid, close = 'close') => `<header class="top"><button class="icon" data-act="${close}" aria-label="${close === 'close' ? 'Закрити' : 'Назад'}">${close === 'close' ? I.close : I.back}</button>${mid}<span class="icon"></span></header>`;

/* ---------- Today ---------- */
function renderToday() {
  todayWords();
  const step = nextStep(), due = dueList().length, t = today();
  if (!step && !(S.done && S.done[t])) { (S.done = S.done || {})[t] = 1; save(); }
  const d0 = new Date().toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' });
  const rows = KINDS.map(k => {
    const l = ofKind(k), w = l.find(fresh) || l[l.length - 1], name = k === 'idiom' ? 'Ідіома дня' : 'Слово дня';
    if (!w) return { done: true, name, title: k === 'idiom' ? 'Усі ідіоми вже в роботі' : 'Усі слова вже в роботі' };
    const done = !fresh(w);
    return { done, name, title: w, en: true, sub: done ? BY[w].ua : '', act: done ? 'detail' : 'step', arg: done ? w : 'lesson/' + k };
  });
  const reviewed = (S.rev && S.rev[t]) || 0;
  rows.push(due ? { done: false, name: 'Повторення', title: `${nWords(due)} на сьогодні`, act: 'step', arg: 'session' }
    : { done: true, name: 'Повторення', title: reviewed ? `Повторено ${nWords(reviewed)}` : 'На сьогодні немає' });
  const left = rows.filter(r => !r.done).length, first = rows.findIndex(r => !r.done);
  const soon = Object.values(S.words).filter(s => s.due && s.due === addDays(t, 1) && s.status !== 'mastered').length;
  view.innerHTML = `<header class="title"><div><p class="date">${esc(d0.charAt(0).toUpperCase() + d0.slice(1))}</p><h1>Сьогодні</h1></div>
      <button class="icon" data-act="nav" data-to="settings" aria-label="Налаштування">${I.gear}</button></header>
    ${weekHTML()}
    ${S.tip ? '' : `<div class="tip"><p><b>Як це працює.</b> Щодня три короткі кроки: нове слово, нова ідіома і повторення. Вивчене повертається через 1, 3, 7 і 21 день, далі рідше, щоб не забулося.</p><button data-act="tip">Зрозуміло</button></div>`}
    <ol class="plan">${rows.map((r, i) => `<li class="${r.done ? 'done' : i === first ? 'next' : ''}">
      <${r.act ? `button data-act="${r.act}" data-arg="${esc(r.arg)}"` : 'div'} class="row"><i class="mark">${r.done ? I.check : ''}</i>
      <span class="txt"><small>${r.name}</small><b ${r.en ? 'lang="en"' : ''}>${esc(r.title)}</b>${r.sub ? `<em>${esc(r.sub)}</em>` : ''}</span>${r.act ? I.next : ''}</${r.act ? 'button' : 'div'}></li>`).join('')}</ol>
    ${step ? `<button class="btn cta" data-act="step" data-arg="${step}">${left === 3 || (left === 2 && !reviewed && rows[2].done) ? 'Почати' : 'Продовжити'}: ${STEP[step]}</button>`
      : `<div class="alldone"><b>На сьогодні все</b><p>${soon ? `Завтра повторимо ${nWords(soon)} і додамо нове.` : 'Завтра буде нове слово та ідіома.'}</p></div>
        <h2>Хочеш ще?</h2><div class="pair">${nextNew('word') ? '<button class="btn soft" data-act="more" data-k="word">Ще слово</button>' : ''}${nextNew('idiom') ? '<button class="btn soft" data-act="more" data-k="idiom">Ще ідіома</button>' : ''}</div>`}`;
}

/* ---------- Lesson: one new word or idiom ---------- */
function renderLesson(kind) {
  const l = ofKind(kind), idiom = kind === 'idiom';
  const w = l.find(fresh) || l[l.length - 1];
  if (!w) { swap('today'); return; }
  const e = BY[w], s = S.words[w], open = !fresh(w), step = nextStep();
  const now = KINDS.indexOf(kind);
  const mid = `<div class="steps" role="img" aria-label="Крок ${now + 1} з 3">${[0, 1, 2].map(i => `<i class="${i < now || (i === now && open) ? 'on' : i === now ? 'half' : ''}"></i>`).join('')}</div>`;
  view.innerHTML = `${topbar(mid)}
    <p class="kicker">${idiom ? 'Ідіома дня' : 'Слово дня'}</p>
    <div class="card">${headHTML(e)}${open ? guessHTML(w, s.guess) + bodyHTML(e) : guessAsk(idiom)}</div>
    ${open ? `<footer class="bar"><button class="btn" data-act="advance">${step ? 'Далі: ' + STEP[step] : 'Готово'}</button>${s.status === 'learning' && !s.reviews ? `<button class="btn text" data-act="knew" data-w="${esc(w)}">Я це вже знав, дай інше</button>` : ''}</footer>` : guessBar(w)}`;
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
  return `<p class="kicker">З'єднай пари</p>${q.done.length || q.sel || q.miss.length ? '' : '<p class="small tiphint">Торкнись перекладу, а потім слова.</p>'}
    <div class="pairs">${q.left.map((w, i) => tile(w, 'u') + tile(q.right[i], 'e')).join('')}</div>`;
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
        if (ok) session.ok++; else session.miss.push(x);
        if (q.graded.includes(x)) grade(x, ok); else if (!ok) bringBack(x);
      }
    }
  } else {
    for (const x of [other, w]) if (!q.miss.includes(x)) q.miss.push(x);
    q.bad = [q.sel, side + w]; q.sel = null;
    setTimeout(() => { if (q.bad && session && session.items[session.i] === q) { q.bad = null; render(); } }, 600);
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
const startSession = (items, practice) => ({ items, practice, i: 0, ok: 0, miss: [], total: items.reduce((n, q) => n + (q.type === 'pairs' ? q.words.length : 1), 0) });

/* ---------- Practice tab ---------- */
function renderPractice() {
  const due = dueList().length, canPairs = seenWords().length >= PAIRS_MIN;
  const next = Object.entries(S.words).filter(([w, s]) => BY[w] && s.due && s.status !== 'mastered' && !fresh(w)).map(([, s]) => s.due).sort()[0];
  const hard = seenWords().filter(w => (S.words[w].lapses || 0) > 0 && S.words[w].status !== 'mastered').sort((a, b) => S.words[b].lapses - S.words[a].lapses).slice(0, 5);
  view.innerHTML = `<header class="title"><h1>Практика</h1></header>
    <section class="card">
      <h2 class="first">Повторення за розкладом</h2>
      ${due ? `<p class="lead">${nWords(due)} на сьогодні</p><p class="small">Згадуй значення з пам'яті. Що забудеш, повернеться завтра.</p><button class="btn" data-act="step" data-arg="session">Повторити</button>`
        : `<p class="lead">На сьогодні все повторено</p><p class="small">${next ? `Наступне повторення: ${whenText(next)}.` : "Слова з'являться тут наступного дня після знайомства."}</p>`}
    </section>
    <section class="card">
      <h2 class="first">З'єднай пари</h2>
      <p class="small">${canPairs ? 'Швидка гра зі знайомими словами. Правильні відповіді розклад не змінюють, сплутане повернеться завтра.' : `Відкриється, коли вивчиш ${nWords(PAIRS_MIN)}. Зараз: ${seenWords().length}.`}</p>
      ${canPairs ? `<button class="btn ${due ? 'soft' : ''}" data-act="practice">Грати</button>` : ''}
    </section>
    ${hard.length ? `<h2>Найважчі для тебе</h2><ul class="list">${hard.map(rowHTML).join('')}</ul>` : ''}`;
}

/* ---------- Review session ---------- */
function renderSession() {
  if (!session) {
    const due = dueList();
    if (!due.length) { swap('practice'); return; }
    session = startSession(reviewItems(due.slice(0, REVIEW_CAP)), false);
  }
  const { items, i } = session;
  if (i >= items.length) {
    const left = dueList().length, miss = session.miss, step = nextStep();
    view.innerHTML = `${topbar('')}
      <div class="finish"><h1>${session.ok} з ${session.total}</h1>
        <p>${miss.length ? 'Ці слова повернуться завтра:' : 'Без жодної помилки.'}</p></div>
      ${miss.length ? `<ul class="list">${miss.map(rowHTML).join('')}</ul>` : ''}
      <footer class="bar">${left && !session.practice ? `<button class="btn" data-act="new-session">Ще ${nWords(Math.min(left, REVIEW_CAP))}</button><button class="btn text" data-act="close">На сьогодні досить</button>`
        : session.practice ? '<button class="btn" data-act="close">Готово</button><button class="btn text" data-act="practice">Ще раз</button>'
        : `<button class="btn" data-act="advance">${step ? 'Далі: ' + STEP[step] : 'Готово'}</button>`}</footer>`;
    return;
  }
  const q = items[i], e = q.w && BY[q.w], answered = q.answered !== null && q.answered !== 'shown';
  const pct = ((i + (answered ? 1 : 0)) / items.length) * 100;
  const mid = `<div class="progress" role="progressbar" aria-label="Питання ${i + 1} з ${items.length}" aria-valuemin="0" aria-valuemax="${items.length}" aria-valuenow="${i + 1}"><div style="width:${pct}%"></div></div>`;
  let body = '', foot = '';
  if (q.type === 'pairs') {
    body = pairsHTML(q);
    if (answered) foot = sheet(!q.miss.length, q.miss.length ? 'Є сплутані пари' : 'Усі пари правильні', q.miss.length ? `Повернуться завтра: ${q.miss.map(esc).join(', ')}` : '');
  } else if (q.type === 'recall') {
    const s = S.words[q.w], after = s.stage + 1 >= INTERVALS.length ? 'засвоєно' : `за ${nDays(INTERVALS[s.stage + 1])}`;
    body = `<p class="kicker">Згадай значення</p><div class="card">${headHTML(e)}${q.answered === null ? guessAsk(e.pos === 'idiom') : `${guessHTML(q.w, q.guess)}${meaningHTML(e)}<ul class="ex">${exRow(q.ex)}</ul>`}</div>`;
    foot = q.answered === null ? guessBar(q.w)
      : `<footer class="bar"><p class="ask">Згадав ще до підказки?</p><div class="pair"><button class="btn soft" data-act="self" data-ok="0">Ні<small>завтра</small></button><button class="btn" data-act="self" data-ok="1">Так<small>${after}</small></button></div></footer>`;
  } else {
    const idiom = e.pos === 'idiom', cloze = q.type === 'cloze';
    body = `<p class="kicker">${cloze ? `Яке${idiom ? ' сполучення' : ' слово'} пропущене?` : idiom ? 'Яка це ідіома?' : 'Яке це слово?'}</p>
      <p class="q" ${cloze ? 'lang="en"' : ''}>${cloze ? esc(q.ex).replace(/\{[^}]+\}/, answered ? `<b>${esc((q.ex.match(/\{([^}]+)\}/) || [])[1] || q.w)}</b>` : '<span class="blank">&nbsp;</span>') : esc(e.ua)}</p>
      <div class="opts">${q.opts.map(o => {
        const cls = !answered ? '' : o === q.w ? ' right' : o === q.answered ? ' wrong' : ' off';
        return `<button class="opt${cls}" lang="en" data-act="answer" data-o="${esc(o)}" ${answered ? 'disabled' : ''}>${esc(o)}${cls === ' right' ? I.check : cls === ' wrong' ? I.close : ''}</button>`;
      }).join('')}</div>`;
    if (answered) {
      const ok = q.answered === q.w;
      foot = sheet(ok, ok ? 'Правильно' : `Правильно: ${q.w}`, `${esc(e.ua)}<br><span>${nextText(q.w)}</span>`, q.w);
    }
  }
  view.innerHTML = `${topbar(mid)}${body}${foot}`;
}
const sheet = (ok, title, text, say) => `<footer class="bar sheet ${ok ? 'ok' : 'no'}" role="status"><div class="res"><i class="mark">${ok ? I.check : I.close}</i><div><b>${esc(title)}</b>${text ? `<p>${text}</p>` : ''}</div>${say ? speakBtn(say) : ''}</div><button class="btn" data-act="next">Далі</button></footer>`;

/* ---------- My words ---------- */
const FILTERS = { all: 'Усі', word: 'Слова', idiom: 'Ідіоми', learning: 'Вчу', known: 'Знав раніше', mastered: 'Засвоєно' };
let filter = 'all', query = '';
const inFilter = w => filter === 'all' || kindOf(w) === filter || S.words[w].status === filter;
const strength = s => s.status === 'mastered' ? INTERVALS.length : s.stage;
const dots = s => `<i class="dots" role="img" aria-label="Етап ${strength(s)} з ${INTERVALS.length}">${INTERVALS.map((_, i) => `<i class="${i < strength(s) ? 'on' : ''}"></i>`).join('')}</i>`;
const rowHTML = w => `<li><button data-act="detail" data-arg="${esc(w)}"><span class="txt"><b lang="en">${esc(w)}</b><em>${esc(BY[w].ua)}</em></span>${dots(S.words[w])}</button></li>`;
const listed = () => Object.entries(S.words).filter(([w]) => BY[w] && !fresh(w))
  .sort((a, b) => (b[1].seen || '').localeCompare(a[1].seen || '') || a[0].localeCompare(b[0])).map(([w]) => w);
function listHTML() {
  const q = query.trim().toLowerCase();
  const l = listed().filter(w => inFilter(w) && (!q || (w + ' ' + BY[w].ua).toLowerCase().includes(q)));
  if (l.length) return `<ul class="list">${l.map(rowHTML).join('')}</ul>`;
  return `<div class="empty"><b>${q ? 'Нічого не знайдено' : 'Тут поки порожньо'}</b><p>${q ? 'Пошук іде лише серед слів, які ти вже відкривав.' : filter === 'mastered' ? 'Слово стає засвоєним після шести вдалих повторень.' : "Слова з'являться тут, щойно ти їх відкриєш."}</p></div>`;
}
function renderWords() {
  const all = listed();
  view.innerHTML = `<header class="title"><div><h1>Мої слова</h1><p class="date">Відкрито ${all.length} з ${W.length}</p></div></header>
    <input type="search" id="q" placeholder="Слово або переклад" aria-label="Пошук" value="${esc(query)}" autocapitalize="off" autocorrect="off">
    <div class="chips">${Object.entries(FILTERS).map(([k, n]) => `<button class="chip ${filter === k ? 'on' : ''}" aria-pressed="${filter === k}" data-act="filter" data-k="${k}">${n} <span>${k === 'all' ? all.length : all.filter(w => kindOf(w) === k || S.words[w].status === k).length}</span></button>`).join('')}</div>
    <div id="wl">${listHTML()}</div>`;
}
function renderDetail(w) {
  const e = BY[w], s = S.words[w];
  if (!e || !s) { swap('words'); return; }
  const st = s.status === 'mastered' ? 'Засвоєно' : s.status === 'known' ? 'Ти знав це слово раніше' : 'Вчиш';
  view.innerHTML = `${topbar('', 'back')}
    <div class="card">${headHTML(e)}${bodyHTML(e)}</div>
    <section class="card state"><div><b>${st}</b>${dots(s)}</div>
      <p class="small">${nextText(w)}.${s.lapses ? ` Помилок: ${s.lapses}.` : ''}</p>
      ${s.status === 'learning' ? `<button class="btn soft" data-act="mark-known" data-w="${esc(w)}">Я це добре знаю</button>` : `<button class="btn soft" data-act="relearn" data-w="${esc(w)}">Вчити з початку</button>`}</section>`;
}

/* ---------- Settings ---------- */
function renderSettings() {
  view.innerHTML = `${topbar('<b>Налаштування</b>', 'back')}
    <section class="card"><h2 class="first">Як це працює</h2>
      <p>Щодня нове слово, нова ідіома і повторення. Після знайомства слово повертається через ${INTERVALS.slice(0, -1).join(', ')} і ${INTERVALS[INTERVALS.length - 1]} днів. Помилка повертає його на завтра.</p>
      <p class="small">Крапки біля слова показують, скільки з шести повторень пройдено.</p></section>
    <section class="card"><h2 class="first">Копія прогресу</h2>
      <p>Прогрес зберігається лише на цьому телефоні. Раз на місяць варто зберегти копію.</p>
      <button class="btn soft" data-act="export">Зберегти копію</button>
      <button class="btn text" data-act="import">Відновити з копії</button>
      <input type="file" id="imp" accept="application/json,.json" hidden></section>
    <section class="card"><h2 class="first">Щоденне нагадування</h2>
      <p>Застосунок «Команди», вкладка «Автоматизація», «Час доби», дія «Показати сповіщення» з текстом «Слово дня».</p></section>
    <section class="card"><h2 class="first">Джерела</h2>
      <p class="small">Слів: ${W.filter(e => e.pos !== 'idiom').length}, ідіом: ${W.filter(e => e.pos === 'idiom').length}. Визначення: ${link('https://en-word.net', 'Open English WordNet')} (CC BY 4.0) і ${link('https://en.wiktionary.org', 'Wiktionary')} (CC BY-SA 4.0). Переклади: Oxford/Lingea, Cambridge, slovnyk.me, Wiktionary. Приклади власні.</p></section>`;
}

function render() {
  hush();
  const [p, arg] = path().split(/\/(.*)/s);
  const full = ['lesson', 'session', 'settings', 'w'].includes(p);
  document.body.classList.toggle('full', full);
  const due = dueList().length;
  document.getElementById('due-badge').textContent = due ? String(due) : '';
  tabs.querySelectorAll('button').forEach(b => { const on = b.dataset.tab === p; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (p === 'lesson') renderLesson(arg === 'idiom' ? 'idiom' : 'word');
  else if (p === 'session') renderSession();
  else if (p === 'practice') renderPractice();
  else if (p === 'words') renderWords();
  else if (p === 'w') renderDetail(arg);
  else if (p === 'settings') renderSettings();
  else renderToday();
}

/* ---------- events ---------- */
tabs.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { if (b.dataset.tab === 'words') { filter = 'all'; query = ''; } swap(b.dataset.tab); } });
const top0 = () => window.scrollTo(0, 0);

view.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act, t = today(), q = session && session.items[session.i];
  switch (act) {
    case 'say': speak(el.dataset.text); break;
    case 'mic': listen(el.dataset.w, el); break;
    case 'nav': go(el.dataset.to); break;
    case 'step': if (el.dataset.arg === 'session') session = null; go(el.dataset.arg); break;
    case 'advance': { const n = nextStep(); session = null; swap(n || 'today'); break; }
    case 'close': session = null; back('today'); break;
    case 'back': back('today'); break;
    case 'tip': S.tip = 1; save(); render(); break;
    case 'open': reveal(el.dataset.w); break;
    case 'guess': hear(LANG[guessLang()], el, document.getElementById('guess-box'), text => reveal(el.dataset.w, text)); break;
    case 'guess-lang': hush(); S.gl = el.dataset.k; save(); document.getElementById('guess-text').lang = S.gl;
      view.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', String(b === el))); break;
    case 'knew': {
      const before = JSON.stringify(S), w = el.dataset.w, k = kindOf(w);
      Object.assign(S.words[w], { status: 'known', stage: 3, due: addDays(t, INTERVALS[3]) });
      save(); takeNew(t, k); render(); top0(); toast(`Позначено як знайоме. Перевіримо за ${nDays(INTERVALS[3])}.`, before); break;
    }
    case 'mark-known': case 'relearn': {
      const before = JSON.stringify(S), known = act === 'mark-known';
      Object.assign(S.words[el.dataset.w], known ? { status: 'known', stage: 3, due: addDays(t, INTERVALS[3]) } : { status: 'learning', stage: 0, opened: true, due: addDays(t, 1) });
      save(); render(); toast(known ? `Перевіримо за ${nDays(INTERVALS[3])}.` : 'Повторимо завтра.', before); break;
    }
    case 'more': takeNew(t, el.dataset.k); go('lesson/' + el.dataset.k); break;
    case 'detail': go('w/' + el.dataset.arg); break;
    case 'filter': filter = el.dataset.k; renderWords(); break;
    case 'new-session': session = null; render(); top0(); break;
    case 'practice': session = startSession(practiceItems(), true); if (path() === 'session') { render(); top0(); } else go('session'); break;
    case 'answer': {
      if (q.answered !== null) break;
      q.answered = el.dataset.o; settle(q.w, q.answered === q.w); render(); break;
    }
    case 'tile': tapTile(q, el.dataset.side, el.dataset.w); break;
    case 'self': settle(q.w, el.dataset.ok === '1'); session.i++; render(); top0(); break;
    case 'next': session.i++; render(); top0(); break;
    case 'export': exportData(); break;
    case 'import': document.getElementById('imp').click(); break;
  }
});
// Count the answer in the session and move the word on its schedule.
function settle(w, ok) {
  if (ok) session.ok++; else session.miss.push(w);
  grade(w, ok);
}

let ownTimer = null;
view.addEventListener('input', ev => {
  if (ev.target.id === 'q') {
    query = ev.target.value; document.getElementById('wl').innerHTML = listHTML();
    return;
  }
  if (ev.target.id === 'guess-text') { view.querySelector('.bar [data-act=open]').textContent = ev.target.value.trim() ? 'Перевірити' : 'Не знаю, покажи'; return; }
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
    S = data; save(); session = null; swap('today'); toast('Прогрес відновлено');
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
  if (document.visibilityState === 'visible' && today() !== shownDay) { shownDay = today(); session = null; swap('today'); }
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
render();
