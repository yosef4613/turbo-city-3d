#!/usr/bin/env node
// בדיקת משימות הצד על המשלוחים והמונית (src/systems/missions/jobs/gigs.js, data/jobs/gigs.json).
// שימוש: node tests/jobs/gigs.mjs [--no-build]
//  א) נתונים (Node): 4–8 משימות; לכל אחת עבודה (משלוח/מונית), דרגה, נותן שהוא דמות קיימת, שורות פתיחה וסיום;
//     משלוח — חנות, חבילות ויעדים קיימים; מונית — יעד, איסוף וסוג נוסע מוכרים, מראה של גבר/בחור בלבד;
//     הדרגות עולות לפי הסדר; על המסך רק גברים (דמות אישה — רק בהודעה).
//  ב) דפדפן: בהתחלה רק הראשונה פתוחה · מתחילים אותה מההצעות (בלי כפייה) ומסיימים · הבאה נפתחת · משימה של דרגה 2 —
//     סגורה עד שהדרגה עולה, ואז נפתחת · כולן — מתחילות, נגמרות ומשלמות (הפותר הכללי), והסטטוס נשמר.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { TYPES } from '../../src/systems/missions/jobs/taxi.js';
import { applySite } from '../../src/systems/city/synagogue/layout.js';
import { mergeWorldPart } from '../../src/shared/worldload.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
// העולם כמו במשחק: כל החלקים, והמגרש של בית הכנסת הגדול (great_synagogue)
function loadWorld() {
  const dir = path.join(ROOT, 'data/world'), rd = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), W = rd('world.json');
  for (const p of W.parts || []) mergeWorldPart(W, rd(p));
  return applySite(W);
}
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

// ---------- א) נתונים ----------
console.log('— א) נתונים');
const G = readJson('data/jobs/gigs.json').gigs;
const dlv = readJson('data/jobs/delivery.json');
const world = loadWorld(); // + המקום great_synagogue, כמו במשחק
const pois = new Set((world.pois || world.poi).map((p) => p.id));
const chars = new Set(readJson('data/story/characters.json').characters.map((c) => c.id));
const WOMEN = new Set(['rivi', 'chani', 'esti', 'malki']); // רק קול / טלפון / טקסט
ok('4–8 משימות צד', G.length >= 4 && G.length <= 8, String(G.length));
ok('משלוחים וגם מוניות', G.some((g) => g.job === 'delivery') && G.some((g) => g.job === 'taxi'));
const badBase = G.filter((g) => !g.id || !g.title || !['delivery', 'taxi'].includes(g.job) || !(g.rank >= 1 && g.rank <= 5) || !chars.has(g.giver) || !(g.intro || []).length || !(g.done || []).length);
ok('לכל משימה: כותרת, עבודה, דרגה, נותן קיים, פתיחה וסיום', !badBase.length, badBase.map((g) => g.id).join(','));
ok('נפתחות בהדרגה (הדרגה לא יורדת לאורך הרשימה, ומגיעה לפחות ל-3)', G.every((g, i) => !i || g.rank >= G[i - 1].rank) && G[G.length - 1].rank >= 3, G.map((g) => g.rank).join(','));
const badDlv = G.filter((g) => g.job === 'delivery').filter((g) => !dlv.shops.some((s) => s.id === g.shop) || !(g.types || []).length || g.types.some((t) => !dlv.parcels[t]) || (g.to || []).flat().some((t) => !pois.has(t)));
ok('משלוח: חנות, חבילות ויעדים קיימים', !badDlv.length, badDlv.map((g) => g.id).join(','));
const badTaxi = G.filter((g) => g.job === 'taxi').filter((g) => !g.ride || !pois.has(g.ride.dest) || !pois.has(g.pickup) || !TYPES[g.ride.type] || !(g.ride.looks || []).length || !g.ride.board || !g.ride.thanks);
ok('מונית: איסוף, יעד, סוג נוסע, מראה ושורות', !badTaxi.length, badTaxi.map((g) => g.id).join(','));
const MALE_LOOKS = new Set(['bochur', 'avrech', 'elder', 'suit', 'father', 'kid', 'tourist', 'chef', 'fan']);
ok('נוסעים — רק גברים ובחורים (מראות של taxi.js)', G.filter((g) => g.job === 'taxi').every((g) => g.ride.looks.every((l) => MALE_LOOKS.has(l))));
const lines = G.flatMap((g) => [...(g.intro || []), ...(g.done || []), ...(g.ride ? [g.ride.board, g.ride.thanks, g.ride.late, g.ride.wild, ...(g.ride.ride || [])].filter(Boolean) : [])]);
ok('כל השורות בעברית, עם מזהה ודמות', lines.every((l) => l.id && l.char && /[א-ת]/.test(l.text)), String(lines.length));
ok('נשים — רק בהודעה/טלפון (לא נוסעות ולא נותנות בשיחה פנים אל פנים)', G.every((g) => !WOMEN.has(g.giver) || g.kind === 'msg' || g.kind === 'call') && G.filter((g) => g.ride).every((g) => ![g.ride.board, g.ride.thanks].some((l) => WOMEN.has(l.char))));
const used = new Set(G.flatMap((g) => g.types || []).map((t) => dlv.parcels[t] && (dlv.parcels[t].kind || (dlv.parcels[t].fragile >= 0.5 ? 'fragile' : ''))));
ok('המשלוחים משתמשים בסוגי המטען (עדין, חם, ספרי קודש)', ['fragile', 'hot', 'holy'].every((k) => used.has(k)), [...used].join(','));

// ---------- ב) דפדפן ----------
if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const solverSrc = fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8');
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  console.log('— ב) נפתחות, מתחילות, נגמרות');
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  page.setDefaultTimeout(600000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test=missions');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 60000 });
  await page.addScriptTag({ content: solverSrc });
  const r = await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), EC = T.api('economy');
    const status = () => T.state().missions.side.gigs;
    const st = (id) => status().find((g) => g.id === id) || {};
    const until = (fn, n = 10, max = 200) => { for (let i = 0; i < max; i++) { if (fn()) return true; T.step(n); } return !!fn(); };
    const out = { runs: [] };
    T.step(30);
    out.before = status().map((g) => g.open);
    for (const id of ['m01', 'm02', 'm03', 'm04', 'm05']) M.start(id, { force: true }) && M.complete();
    EC.unlock('jobs:delivery'); EC.unlock('jobs:taxi');
    T.setTime(11);
    until(() => !T.state().missions.comms, 60, 90);
    T.step(150);
    out.after = status().map((g) => ({ id: g.id, open: g.open, done: g.done }));
    // מעלה את הדרגה בעבודה (כמו עבודות שהושלמו) עד הדרגה שצריך
    const rankUp = (job, rank) => { for (let i = 0; i < 40 && ((EC.jobs().find((j) => j.id === job) || {}).rank || 1) < rank; i++) T.emit('job:completed', { job, pay: 400 }); T.step(5); };
    const runGig = (id) => {
      const o = { id };
      // ההצעה מתרעננת (refreshAvailability) — ומתחילים אותה כמו שחקן, בלי כפייה
      if (M.active()) { M.abort(); T.step(5); }
      T.step(80);
      o.open = st(id).open;
      const p = P.position();
      if (!P.vehicle()) { const vid = V.spawn('sedan', { x: p.x + 4, z: p.z, heading: p.heading || 0 }, { driver: 'none' }); P.teleport(p.x + 5.2, p.z, 0); T.step(1); P.enter(vid); T.step(60); }
      o.started = M.start('gig:' + id);
      o.def = M.active() ? { id: M.active().id } : null;
      o.brief = M.brief();
      const m0 = EC.money();
      const seq0 = (T.events(1)[0] || { seq: 0 }).seq;
      const res = o.started ? window.__solveMission('gig:' + id, { noStart: true }) : { ok: false, why: 'no start', forced: [] };
      o.res = { ok: res.ok, forced: res.forced, why: res.why };
      const evs = T.events(500).filter((e) => e.seq > seq0);
      o.completed = evs.some((e) => e.type === 'mission:completed' && e.payload.id === 'gig:' + id);
      o.pay = EC.money() - m0;
      o.done = st(id).done;
      return o;
    };
    // הראשונה פתוחה, השנייה עוד לא (רק אחת בכל פעם)
    out.firstOnly = status().filter((g) => g.open).map((g) => g.id);
    out.runs.push(runGig('lab_samples'));
    out.runs.push(runGig('flight_engineer'));
    // דרגה 2 — סגורה עד שהדרגה עולה
    T.step(80);
    out.lockedR2 = st('friend_shop').open;
    out.startLocked = M.start('gig:friend_shop');
    rankUp('delivery', 2);
    out.runs.push(runGig('friend_shop'));
    out.runs.push(runGig('seforim_shul'));
    rankUp('taxi', 2);
    out.runs.push(runGig('menashe_mincha'));
    rankUp('delivery', 3);
    out.runs.push(runGig('captain_meal'));
    // בית הכנסת הגדול (r4-synagogue): ספסלים — לא בשבת; ההסעה — רק בערב
    const C = T.api('core');
    C.setTime(11, 7, true); T.step(80); out.shabbatBenches = st('shul_benches').open;
    C.setTime(11, 9); T.step(80);
    out.runs.push(runGig('shul_benches'));
    rankUp('taxi', 3);
    C.setTime(11, 9); T.step(80); out.elderNoon = st('elder_maariv').open;
    C.setTime(17.5, 13); T.step(80); out.elderFriday = st('elder_maariv').open;
    C.setTime(17.5, 9); T.step(80);
    out.runs.push(runGig('elder_maariv'));
    out.final = status();
    return out;
  });
  ok('לפני הסיפור — אף משימת צד לא פתוחה', r.before.every((x) => !x), JSON.stringify(r.before));
  ok('אחרי m05 — רק הראשונה פתוחה (לא כולן בבת אחת)', r.firstOnly.length === 1 && r.firstOnly[0] === 'lab_samples', JSON.stringify(r.firstOnly));
  ok('משימה של דרגה 2 — סגורה ואי אפשר להתחיל לפני הדרגה', r.lockedR2 === false && !r.startLocked, JSON.stringify([r.lockedR2, r.startLocked]));
  for (const o of r.runs) {
    ok(`${o.id}: נפתחת, מתחילה (בלי כפייה), נגמרת ומשלמת`, o.open && o.started && o.res.ok && !o.res.forced.length && o.completed && o.pay > 0 && o.done, JSON.stringify({ open: o.open, started: o.started, res: o.res, pay: o.pay, done: o.done }));
  }
  const fb = r.runs.find((o) => o.id === 'seforim_shul');
  ok('בכרטיס ההוראות של משימת צד — הסיכום והכלל של המטען', fb && fb.brief && /ספרי קודש/.test(fb.brief.note) && /מרדכי/.test(fb.brief.summary), fb && fb.brief && (fb.brief.summary + ' | ' + fb.brief.note));
  const mn = r.runs.find((o) => o.id === 'menashe_mincha');
  ok('במונית של משימת צד — בקשת הנוסע בכרטיס', mn && mn.brief && /בעדינות/.test(mn.brief.note), mn && mn.brief && mn.brief.note);
  ok('אל בית הכנסת הגדול: לא בשבת (וגם לא ביום שישי לפנות ערב), וההסעה — רק בערב', r.shabbatBenches === false && r.elderFriday === false && r.elderNoon === false, JSON.stringify([r.shabbatBenches, r.elderFriday, r.elderNoon]));
  ok('בסוף — כולן הושלמו', r.final.length === 8 && r.final.every((g) => g.done), JSON.stringify(r.final.map((g) => g.id + ':' + g.done)));
  const se = await page.evaluate(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.error).join('; ')));
  ok('בלי שגיאות', !se.length && !errors.filter((e) => !/favicon|requestfailed/.test(e)).length, se.concat(errors).slice(0, 4).join(' | '));
  await page.close();
} finally {
  await browser.close();
  server.close();
}
const failed = results.filter((x) => !x.pass);
console.log(`\n${results.length - failed.length}/${results.length} עברו`);
process.exit(failed.length ? 1 : 0);
