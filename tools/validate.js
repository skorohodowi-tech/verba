// Usage: node tools/validate.js data/*.json
// Checks every word entry; exits 1 on any problem.
const fs = require('fs');
const files = process.argv.slice(2);
const seen = new Map();
let problems = 0;
const bad = (f, w, msg) => { problems++; console.log(`${f} | ${w} | ${msg}`); };

for (const f of files) {
  let arr;
  try { arr = JSON.parse(fs.readFileSync(f, 'utf8')); }
  catch (e) { bad(f, '-', 'invalid JSON: ' + e.message); continue; }
  if (!Array.isArray(arr)) { bad(f, '-', 'not an array'); continue; }
  for (const e of arr) {
    const w = e && e.w;
    const idiom = e.pos === 'idiom';
    for (const k of ['w', 'pos', 'lvl', 'ua', 'en', 'ex', 'src', ...(idiom ? [] : ['ipa', 'say'])]) {
      if (e[k] === undefined || e[k] === '') bad(f, w, 'missing ' + k);
    }
    if (!['adj', 'noun', 'verb', 'adv', 'prep', 'conj', 'excl', 'idiom'].includes(e.pos)) bad(f, w, 'unknown pos ' + e.pos);
    if (e.src && !/^https:\/\/(dictionary\.cambridge\.org|en\.wiktionary\.org)\//.test(e.src)) bad(f, w, 'src must link to Cambridge or Wiktionary');
    if (!['wn', 'wk'].includes(e.ens)) bad(f, w, 'ens: the English definition must be quoted from WordNet (wn) or Wiktionary (wk)');
    if (e.uas !== undefined && !/^[lcsw]+$/.test(e.uas)) bad(f, w, 'uas must list l, c, s, w');
    if (e.uas === undefined && !idiom && !e.uaown) bad(f, w, 'translation has no dictionary source (uas); set uaown if none exists');
    if (e.show && !/^s\d\de\d\d$/.test(e.show)) bad(f, w, 'show must look like s01e03');
    if (![1, 2, 3].includes(e.lvl)) bad(f, w, 'lvl must be 1|2|3');
    if (e.ipa && !/^\/.+\/$/.test(e.ipa)) bad(f, w, 'ipa must be wrapped in /slashes/');
    if (e.ipa && !e.ipa.includes('ˈ')) bad(f, w, 'ipa has no primary stress mark ˈ');
    if (e.say && !/[А-ЯІЇЄҐ]{1,}/.test(e.say)) bad(f, w, 'say has no UPPERCASE stressed syllable');
    if (e.say && /[a-z]/i.test(e.say)) bad(f, w, 'say must be Cyrillic only');
    if (!Array.isArray(e.ex) || e.ex.length < 2 || e.ex.length > 3) bad(f, w, 'ex must have 2 or 3 sentences');
    else e.ex.forEach((s, i) => {
      const m = s.match(/\{([^}]+)\}/g);
      if (!m || m.length !== 1) bad(f, w, `ex[${i}] must contain exactly one {target}`);
      else {
        const form = m[0].slice(1, -1).toLowerCase();
        const stem = idiom ? '' : w.toLowerCase().slice(0, Math.min(4, w.length - 1));   // defy -> defied
        if (!form.startsWith(stem)) bad(f, w, `ex[${i}] target "${form}" does not look like a form of ${w}`);
      }
    });
    const text = JSON.stringify(e);
    if (/[—–]/.test(text)) bad(f, w, 'contains a long dash');
    const key = (w || '').toLowerCase();
    if (seen.has(key)) bad(f, w, 'duplicate, also in ' + seen.get(key));
    else seen.set(key, f);
  }
}
console.log(`${seen.size} entries, ${problems} problems`);
process.exit(problems ? 1 : 0);
