#!/usr/bin/env node
// שבת: אף חלק בסיפור לא קורה בתוך השבת. (א) השעון, (ב) כל שעה שמשימה מכתיבה, מכל יום ושעה, (ג) במשחק: כרטיס, ומשימה פעילה עוצרת את השעון.
// שימוש: node tests/missions/shabbat.mjs [dist]   (בלי dist — רק א ו-ב, בלי דפדפן)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClock } from '../../src/core/clock.js';
import { isShabbat } from '../../src/shared/shabbat.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
{ // א. השעון רץ שלושה שבועות ולא נמצא בשבת אף רגע
  const ev = [], c = createClock({ emit: (t) => ev.push(t) }, { tod: 8, day: 1, scale: 60 }); let inside = 0;
  for (let i = 0; i < 24 * 60 * 21; i++) { c.advance(1 / 60 * 60 / 60 * 60); if (isShabbat(c.day, c.tod)) inside++; }
  ok('השעון לא נכנס לשבת', !inside && c.day > 14, `יום ${c.day}, כרטיסים ${ev.filter((t) => t === 'clock:shabbat').length}`);
  const k = createClock({ emit() {} }, { tod: 17.9, day: 6 }); k.keeper = true; for (let i = 0; i < 6000; i++) k.advance(1 / 20);
  ok('כל עוד מחכים (משימה פעילה) — נשארים לפני השקיעה', k.day === 6 && k.tod < 18, k.label()); k.pass(); ok('אחרי הכרטיס — מוצאי שבת', k.day === 7 && k.tod >= 19.5, k.label());
}
{ // ב. כל שעה שכתובה בנתונים או בקוד של המשימות
  const T = new Set([5.5, 6.3, 7, 8, 12, 17.5, 18, 18.5, 19, 20.2, 21, 22, 2, 4]); let n = 0;
  const src = fs.readFileSync(path.join(ROOT, 'src/systems/missions/engine.js'), 'utf8'), m = src.match(/const TOD = \{([^}]*)\}/); if (m) for (const q of m[1].matchAll(/:\s*([\d.]+)/g)) T.add(+q[1]);
  const walk = (o) => { if (Array.isArray(o)) return o.forEach(walk); if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (['tod', 'hour', 'from', 'to'].includes(k) && Number.isFinite(v) && v >= 0 && v < 24) T.add(v); walk(v); } };
  for (const f of fs.readdirSync(path.join(ROOT, 'data/story'))) if (/^missions_.*\.json$/.test(f)) walk(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story', f), 'utf8')));
  const wrong = []; for (const tod of T) for (let day = 1; day <= 14; day++) { const c = createClock({ emit() {} }, { tod: 10, day: 1 }); c.set(tod, day); n++; if (isShabbat(c.day, c.tod)) wrong.push([day, tod]); if (c.day < day || c.day > day + 1) wrong.push(['קפיצה', day, tod, c.day]); }
  ok('אין שעה מוכתבת שנופלת בשבת', !wrong.length, `${T.size} שעות × 14 ימים = ${n}${wrong.length ? ' ' + JSON.stringify(wrong.slice(0, 4)) : ''}`);
}
const dist = process.argv[2];
if (dist) {
  const { open } = await import('./probe_lib.mjs'); const h = await open(dist);
  const r = await h.ev(() => {
    const T = window.__TC3D, C = T.api('core'), M = T.api('missions'), out = {}, U = T.api('ui'); const txt = []; const f0 = U.fadeText; U.fadeText = (a, b) => { if (a) txt.push(a); return f0.call(U, a, b); };
    if (M.active()) M.abort(); T.step(60); if (T.api('player').vehicle()) { T.api('player').exit(); T.step(90); }
    M.start('g2', { force: true, cut: true }); T.step(30); C.setTime(17.95, 6); T.step(60 * 20); out.mission = { t: C.time().label, day: C.time().day, card: txt.length, active: !!M.active() };
    M.abort(); T.step(60 * 14); out.free = { t: C.time().label, day: C.time().day, card: txt.slice(), ctl: T.state().player.state };
    // כל משימות הסיפור, כשהן מתחילות ביום שישי בשעה שמונה בערב לפי הלוח הישן, או בשבת בצהריים
    out.bad = []; const days = [[17.98, 6], [12, 7], [2, 7]];
    for (const id of ['h2', 'm11', 'g2', 'm10', 'm21', 'm29']) for (const [t, d] of days) { if (M.active()) M.abort(); T.step(5); C.setTime(t, d); M.start(id, { force: true, cut: true }); T.step(200); const q = C.time(), w = (q.day - 1) % 7; if ((w === 5 && q.tod >= 18) || (w === 6 && q.tod < 19.5)) out.bad.push([id, d, t, q.day, q.label]); }
    if (M.active()) M.abort(); return out;
  });
  ok('במשימה: השעון נעצר ב-17:59 ואין כרטיס', r.mission.day === 6 && r.mission.t.startsWith('17:') && !r.mission.card && r.mission.active, JSON.stringify(r.mission));
  ok('פנוי: "שבת שלום" וממשיכים במוצאי שבת', r.free.day === 7 && r.free.t >= '19:30' && r.free.card.length === 1, JSON.stringify(r.free));
  ok('h2, m11, g2, m10, m21, m29 לא בתוך השבת', !r.bad.length, JSON.stringify(r.bad));
  if (h.errors.length) console.log('קונסול:', h.errors.slice(0, 3).join(' | ')); await h.close();
}
process.exit(bad ? 1 : 0);
