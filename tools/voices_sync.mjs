#!/usr/bin/env node
// אוסף שורות דיבור חדשות מהנתונים אל תור ההקלטות (data/voices/QUEUE.json) — docs/v2/story_tools.md §7.
//   node tools/voices_sync.mjs            — מראה מה חסר (לא כותב)
//   node tools/voices_sync.mjs --write    — מוסיף לתור כ-todo
//   אוסף גם שורות שכתובות בקוד (הרשימה JS למטה)
//   --from=<תיקיית מאגר>                  — קורא את הנתונים מ-worktree אחר (ענף של מכונה אחרת); שורה שכבר בתור לא משתנה
// הקול והסגנון: אותם אלה שכבר הוקלטו לדמות (מהתור), ולדמות חדשה — מ-characters.json. דמות לא משנה קול.
// שורה שהטקסט שלה השתנה אחרי שהוקלטה — לא נוגעים, מדווחים: ההקלטה אומרת משהו אחר, צריך מזהה חדש.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
const SRC = path.resolve(arg('from') || ROOT);
const read = (r, p) => JSON.parse(fs.readFileSync(path.join(r, p), 'utf8'));
const qp = 'data/voices/QUEUE.json';
const Q = read(ROOT, qp), index = read(ROOT, 'data/voices/index.json');
const byKey = new Map(Q.queue.map((q) => [q.key, q]));
const voice = new Map();
for (const c of read(SRC, 'data/story/characters.json').characters) if (c.geminiVoice) voice.set(c.id, { voice: c.geminiVoice, style: c.style || '' });
// מה שהוקלט קובע: הקול הנפוץ ביותר של הדמות בתור
const tally = {};
for (const q of Q.queue) if (q.status === 'done' && q.voice) { const k = q.voice + '\u0000' + (q.style || ''); const t = (tally[q.char] ||= {}); t[k] = (t[k] || 0) + 1; }
for (const [c, t] of Object.entries(tally)) { const [v, style] = Object.entries(t).sort((a, b) => b[1] - a[1])[0][0].split('\u0000'); voice.set(c, { voice: v, style }); }

// דמות חדשה שעוד לא הוקלטה — הקול שכבר נקבע לה בתור
for (const q of Q.queue) if (q.voice && !voice.has(q.char)) voice.set(q.char, { voice: q.voice, style: q.style || '' });
for (const [k, v, style] of [['sky_nachshon', 'Sadachbia', 'an energetic parachute instructor in his thirties, bright, reassuring, a smile in every word'], ['sky_barak', 'Rasalgethi', 'a hot-air balloon pilot in his late forties, unhurried and poetic, soft and warm'], ['sky_captain', 'Charon', 'an old airship captain in his sixties, deep, calm and courteous, dry humour']]) if (!voice.has(k)) voice.set(k, { voice: v, style });
if (!voice.has('uri')) voice.set('uri', { voice: 'Achird', style: 'a seasoned flight instructor in his fifties, calm and warm, precise and reassuring, a quiet smile in his voice' }); // אורי, טורבו אוויר

const dirs = ['data/story', 'data/story/side', 'data/jobs', 'data/radio', 'data/air'];
// סיפורי הצד: הקול של כל דמות חדשה כתוב בקובץ הסיפור (cast)
{ const p = path.join(SRC, 'data/story/side'); if (fs.existsSync(p)) for (const f of fs.readdirSync(p).filter((x) => x.endsWith('.json'))) { const j = read(SRC, 'data/story/side/' + f); for (const st of j.stories || [j]) for (const [id, c] of Object.entries(st.cast || {})) if (c.voice && !voice.has(id)) voice.set(id, { voice: c.voice, style: c.style || '' }); } }
const files = dirs.flatMap((d) => { const p = path.join(SRC, d); return fs.existsSync(p) ? fs.readdirSync(p).filter((f) => f.endsWith('.json')).map((f) => d + '/' + f) : []; });
const norm = (s) => String(s).replace(/[\u0591-\u05C7]/g, '').replace(/\s+/g, ' ').trim();
let texts = 0;
const add = [], changed = [], noVoice = [], bad = [], seen = new Map();
function line(o, f, ch, msg) {
  const had = seen.get(o.id);
  if (had && norm(had) !== norm(o.text)) bad.push(`${f}: המזהה ${o.id} מופיע פעמיים עם טקסט שונה`);
  if (!had) {
    seen.set(o.id, o.text);
    const q = byKey.get(o.id);
    if (q) { if (norm(q.text) !== norm(o.text)) { if (q.status === 'todo') { if (SRC === ROOT) { q.text = o.text; add.push(q); } } else !/[{}]/.test(o.text) && changed.push({ key: o.id, was: q.text, now: o.text }); } }
    else if (!index[o.id]) {
      const v = voice.get(o.char);
      if (/[{}]/.test(o.text)) bad.push(`${f}: ${o.id} — טקסט עם משתנה, לא מקליטים`);
      else if (!v) noVoice.push(`${o.id} (${o.char})`);
      else { const n = { key: o.id, char: o.char, voice: v.voice, style: v.style, text: o.text, status: msg ? 'skip' : 'todo', prio: ch || 9, src: f }; Q.queue.push(n); byKey.set(o.id, n); add.push(n); if (msg) texts++; }
    }
  }
}
for (const f of files) {
  // הרדיו מוקלט גם מתור נפרד (QUEUE_shows.json) — כאן רק השדרן
  if (f.startsWith('data/radio/') && !/mordechai\.json$/.test(f)) continue;
  const ch = Number((f.match(/missions_ch(\d)/) || [])[1]) || 0;
  const walk = (o, msg) => {
    if (Array.isArray(o)) return o.forEach((x) => walk(x, msg));
    if (!o || typeof o !== 'object') return;
    if (o.lines && (o.kind || o.do)) msg = (o.kind || o.do) === 'msg'; // הודעת טקסט — לא מקליטים
    if (typeof o.id === 'string' && typeof o.text === 'string' && typeof o.char === 'string') {
      line(o, f, ch, msg);
    }
    for (const k of Object.keys(o)) if (o[k] && typeof o[k] === 'object') walk(o[k], msg);
  };
  walk(read(SRC, f));
}
// שורות שכתובות בקוד: L('מזהה', 'טקסט', 'דמות') עם קידומת קבועה בקובץ
const JS = [
  { f: 'src/systems/missions/jobs/taxi.js', pre: 'taxi.', char: 'client' },
  { f: 'src/systems/city/fortress/mission.js', pre: 'side.fort.', char: 'elkana' },
];
for (const { f, pre, char } of JS) {
  const p = path.join(SRC, f);
  if (!fs.existsSync(p)) continue;
  for (const m of fs.readFileSync(p, 'utf8').matchAll(/\bL\('([\w.]+)',\s*'((?:[^'\\]|\\.)*)'(?:,\s*'(\w+)')?\)/g)) line({ id: pre + m[1], char: m[3] || char, text: m[2].replace(/\\(.)/g, '$1') }, f, 9, /kid/.test(m[1])); // ילד — כתובית בלבד, אין לנו קול של ילד
}
// r9-sky: נחשון המדריך, ברק הכדוראי ורב־החובל אביגדור
if (fs.existsSync(path.join(SRC, 'data/sky/sky.json'))) {
  const K = read(SRC, 'data/sky/sky.json'), f = 'data/sky/sky.json', g = 'src/systems/sky/ship/lines.js';
  for (const [k, text] of Object.entries(K.lines)) line({ id: 'sky.n.' + k, char: 'sky_nachshon', text }, f, 9);
  K.pilot.lines.tour.forEach((text, i) => line({ id: 'sky.b.' + i, char: 'sky_barak', text }, f, 9)); line({ id: 'sky.b.bye', char: 'sky_barak', text: K.pilot.lines.bye }, f, 9);
  for (const m of fs.readFileSync(path.join(SRC, g), 'utf8').matchAll(/^ {2}(\w+): '([^']*)',$/gm)) line({ id: 'sky.cap.' + m[1], char: 'sky_captain', text: m[2] }, g, 9);
}
const todo = Q.queue.filter((q) => q.status === 'todo');
console.log(`חדשות: ${add.length} (מהן הודעות טקסט בלי הקלטה: ${texts}) · ממתינות להקלטה: ${todo.length} · מוקלטות: ${Q.queue.filter((q) => q.status === 'done').length}`);
for (const q of add.slice(0, 200)) console.log(`  + ${q.key} [${q.char}] ${q.text}`);
if (changed.length) { console.log(`\nטקסט שהשתנה אחרי ההקלטה (${changed.length}) — צריך מזהה חדש:`); for (const c of changed) console.log(`  ! ${c.key}\n      מוקלט: ${c.was}\n      עכשיו: ${c.now}`); }
if (noVoice.length) console.log('\nדמות בלי קול:', noVoice.join(', '));
for (const b of bad) console.log('  ✗', b);
if (process.argv.includes('--write') && add.length) {
  Q.total = Q.queue.length;
  Q.byChar = Q.queue.reduce((o, q) => ((o[q.char] = (o[q.char] || 0) + 1), o), {});
  // שורה אחת לכל רשומה — כמו שהקובץ תמיד נכתב (הבדלים קטנים ב-git)
  const pj = (v) => (Array.isArray(v) ? '[' + v.map(pj).join(', ') + ']' : v && typeof v === 'object' ? '{' + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ': ' + pj(x)).join(', ') + '}' : JSON.stringify(v));
  const { queue, ...head } = Q;
  const top = Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${pj(v)}`).join(',\n');
  fs.writeFileSync(path.join(ROOT, qp), `{\n${top},\n  "queue": [\n${queue.map((q) => '  ' + pj(q)).join(',\n')}\n]\n}\n`);
  console.log('נכתב', qp);
}
