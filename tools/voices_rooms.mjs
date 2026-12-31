#!/usr/bin/env node
// שורות הדיבור של האנשים שבתוך המבנים (city/rooms/<קובץ>.js · people[].lines) → תור ההקלטות data/voices/QUEUE.json, באותו מבנה.
//   node tools/voices_rooms.mjs [קובץ…]          — מראה מה חסר (לא כותב). בלי שמות: המקומות של 2.3
//   node tools/voices_rooms.mjs [קובץ…] --write  — מוסיף לתור כ-todo
// המפתח: room.<קובץ>.<מזהה האיש>.<מספר השורה>. הקול מושמע ב-kit_run.js (voiceKey) רק כשיש הקלטה; עד אז כתובית, כמו היום.
// שורות שהן פונקציה (תלויות במצב) או עם משתנה — כתובית בלבד. ילדים — כתובית בלבד, אין קול של ילד. לכל איש קול קבוע לפי התפקיד והמזהה.
// טקסט שהשתנה אחרי שהוקלט: לא נוגעים ומדווחים. לכן מוסיפים שורות חדשות בסוף הרשימה, ולא משנים סדר.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'vite';
import { loadWorld } from '../src/shared/worldload.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), QP = path.join(ROOT, 'data/voices/QUEUE.json'), DIR = 'src/systems/city/rooms/';
const names = process.argv.slice(2).filter((a) => !a.startsWith('--')), files = names.length ? names : ['metal', 'distribution', 'customs', 'station', 'hq', 'ferry_isle', 'summit', 'tech'];
// הקולות: לפי התפקיד, ובאותו מקום לא חוזרים על קול כל עוד יש אחר פנוי. בלי Iapetus — זה הקול של יוסף
const STYLE = {
  worker: ['Algenib', 'Orus', 'Zubenelgenubi', 'Enceladus', 'Achird'], tech: ['Alnilam', 'Algieba', 'Achird', 'Umbriel'], clerk: ['Schedar', 'Umbriel', 'Achird', 'Algieba'], officer: ['Orus', 'Alnilam', 'Algieba', 'Enceladus'],
  elder: ['Charon', 'Rasalgethi', 'Sadaltager'], seller: ['Sadachbia', 'Schedar', 'Achird'], other: ['Schedar', 'Achird', 'Enceladus', 'Algieba'],
};
STYLE.cook = STYLE.seller; STYLE.visitor = STYLE.other; STYLE.guard = STYLE.officer;
const HOW = {
  worker: 'a hands-on workman in his forties, dry good humour, natural everyday tone', tech: 'a precise, friendly technician in his thirties, clear and quietly amused', clerk: 'a polite, lively office clerk in his forties, everyday tone, a hint of dry humour',
  officer: 'a courteous uniformed officer in his forties, clear and steady, a wink of humour', elder: 'an old man in his seventies, slow and warm, a storyteller with a twinkle', seller: 'a cheerful shopkeeper in his thirties, lively and welcoming',
  other: 'an ordinary friendly city resident, natural and lively, everyday tone',
};
HOW.cook = HOW.seller; HOW.visitor = HOW.other; HOW.guard = HOW.officer;
// אותו אדם במקום אחר בסיפור (באולם ואז בקרון) — אותו קול
const SAME = { 'station.r_old': 'wait1', 'station.r_cond': 'cond', 'station.driver1': 'driver0' };
const norm = (s) => String(s).replace(/[\u0591-\u05C7]/g, '').replace(/\s+/g, ' ').trim();

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tc3d-voices-'));
await build({ root: ROOT, configFile: false, logLevel: 'error', publicDir: false, build: { outDir: tmp, emptyOutDir: true, minify: false, target: 'node20', lib: { entry: Object.fromEntries(files.map((f) => [f, path.join(ROOT, DIR, f + '.js')])), formats: ['es'] } } });
const world = await loadWorld((n) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world', n), 'utf8')));
const Q = JSON.parse(fs.readFileSync(QP, 'utf8')), byKey = new Map(Q.queue.map((q) => [q.key, q])), add = [], changed = [], skip = [];
for (const f of files) {
  const out = fs.readdirSync(tmp).find((n) => n === f + '.js' || n === f + '.mjs'), mod = await import(pathToFileURL(path.join(tmp, out)).href);
  const place = { id: f, ...(f === 'station' ? { st: 'st_center' } : {}) /* הכרטיסן הזקן עומד רק במרכז */, file: './' + f + '.js', name: f, ctx: { api: () => null, clock: { day: 1 }, on() {}, emit() {} }, world, doors: [{ id: 'main' }], views: [], logo: () => false };
  const def = typeof mod.default === 'function' ? mod.default(place) : mod.default;
  const people = typeof def.people === 'function' ? def.people({ level: 0 }) : def.people || [];
  const used = {};
  for (const p of people) {
    if (!p.lines) continue; if (typeof p.lines === 'function') { skip.push(`${f}.${p.id}: תלוי במצב`); continue; } if (p.role === 'boy' || p.kid) { skip.push(`${f}.${p.id}: ילד`); continue; }
    const V = STYLE[p.role] || STYLE.other, had = byKey.get(`room.${f}.${SAME[f + '.' + p.id] || p.id}.0`), voice = had ? had.voice : [...V].sort((a, b) => (used[a] || 0) - (used[b] || 0))[0], style = had ? had.style : HOW[p.role] || HOW.other; used[voice] = (used[voice] || 0) + 1;
    p.lines.forEach((text, i) => {
      if (typeof text !== 'string') return; const key = `room.${f}.${p.id}.${i}`, q = byKey.get(key);
      if (q) { if (norm(q.text) !== norm(text)) { if (q.status === 'todo') { q.text = text; add.push(q); } else changed.push(`${key}: מוקלט "${q.text}" · עכשיו "${text}"`); } return; }
      const n = { key, char: 'client', voice, style, text, status: 'todo', prio: 9, src: DIR + f + '.js' }; Q.queue.push(n); byKey.set(key, n); add.push(n);
    });
  }
}
fs.rmSync(tmp, { recursive: true, force: true });
for (const q of add) console.log(`  + ${q.key} [${q.voice}] ${q.text}`);
console.log(`חדשות או מעודכנות: ${add.length}${skip.length ? ' · בלי הקלטה: ' + skip.join(' | ') : ''}`); for (const c of changed) console.log('  ! ' + c);
if (process.argv.includes('--write') && add.length) {
  Q.total = Q.queue.length; Q.byChar = Q.queue.reduce((o, q) => ((o[q.char] = (o[q.char] || 0) + 1), o), {});
  const pj = (v) => (Array.isArray(v) ? '[' + v.map(pj).join(', ') + ']' : v && typeof v === 'object' ? '{' + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ': ' + pj(x)).join(', ') + '}' : JSON.stringify(v));
  const { queue, ...head } = Q; fs.writeFileSync(QP, `{\n${Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${pj(v)}`).join(',\n')},\n  "queue": [\n${queue.map((q) => '  ' + pj(q)).join(',\n')}\n]\n}\n`); console.log('נכתב data/voices/QUEUE.json');
}
