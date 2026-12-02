#!/usr/bin/env node
// שימוש: TC3D_DIST=/tmp/ch3/save/dist_nomin node tests/chapters/ch3/seq_cond.mjs [--only=clock,chase_night,chase_dawn,chase_storm,chase_jam,jump_night,jump_storm] [--shots]
//
// פרק 3 בתנאים שונים (‏?test&rstill&keys, מקלדת אמיתית; קיצורים רק כדי להגיע למקום):
//  clock       — m11 (start.time "morning"): G בשעות 12:00 / 05:30 / 22:00 / 17:00 → השעה והיום אחרי הקפיצה (קדימה, לא אחורה באותו יום)
//  chase_night — m13 ב-22:00: המרדף כולו בבוט; צילומים — רואים את האפור?
//  chase_dawn  — m13 ב-05:30: צילומים בלבד (התחלת המרדף)
//  chase_storm — m13 בסערה (render.setWeather('storm')): המרדף כולו — אחיזה, ראות
//  chase_jam   — m13 בתנועה בצפיפות מרבית (traffic.setDensity(2)) ב-17:30: האפור נתקע? (זמן מרבי בלי תזוזה)
//  jump_night  — m14.s2 ב-22:00: רואים את הרמפה? (צילום מ-80 מ'), והקפיצה בבוט
//  jump_storm  — m14.s2 בסערה: הקפיצה בבוט (120 קמ"ש על כביש רטוב)
// צילומים ל-/tmp/ch3/save/shots/cond/
import fs from 'node:fs';
import path from 'node:path';
import { launch, open, player, skipTo, carAt, census, checker, roadPath, OUT, fmt } from './save_lib.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ONLY = arg('only', '').split(',').filter(Boolean);
const want = (k) => !ONLY.length || ONLY.includes(k);
const SHOTDIR = path.join(OUT, 'shots', 'cond');
fs.mkdirSync(SHOTDIR, { recursive: true });
const C = checker();
const browser = await launch();
const g = await open(browser, '?test&rstill&keys&nosave&tod=12');
const page = g.page;
const P = await player(page, { quiet: false });
const { ev, step, tap } = P;
const fast = (n) => ev((n) => { const T = window.__TC3D; for (let i = 0; i < n; i += 60) T.step(Math.min(60, n - i)); }, n);
async function shot(name) {
  await page.setViewportSize({ width: 960, height: 540 });
  await ev(() => { window.__TC3D.render(); window.__TC3D.render(); });
  await page.screenshot({ path: path.join(SHOTDIR, name + '.png') });
  await page.setViewportSize({ width: 480, height: 270 });
  console.log('   צילום: ' + path.join(SHOTDIR, name + '.png'));
}
const reset = () => ev(() => { const T = window.__TC3D, M = T.api('missions'); if (M.active()) M.abort(); T.api('render').setWeather('clear', 0); T.api('traffic').setDensity(1); });
const table = [];

// ---------- השעון של m11 ----------
if (want('clock')) {
  await skipTo(page, 'm11');
  await carAt(page, 3452, 552, 0);
  for (const h of [12, 5.5, 22, 17]) {
    await ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); });
    await ev((h) => window.__TC3D.setTime(h), h);
    await fast(60 * 32);
    const b = await ev(() => { const s = window.__TC3D.state(); return { tod: s.tod, day: s.day }; });
    await tap('mission');
    await fast(60);
    const a = await ev(() => { const T = window.__TC3D, s = T.state(); return { tod: s.tod, day: s.day, act: (T.api('missions').active() || {}).id }; });
    const back = a.day === b.day && a.tod < b.tod - 0.1;
    C.ok(`m11 ב-${String(h).replace('.5', ':30')}: G → ${a.act || '—'} · ${b.tod.toFixed(2)} יום ${b.day} → ${a.tod.toFixed(2)} יום ${a.day}`, a.act === 'm11' && a.tod >= 6.5 && a.tod < 11 && !back, back ? 'השעון חזר אחורה באותו יום (הלילה/הערב → הבוקר של אותו יום)' : '');
    table.push({ cond: `m11 · ${h}:00`, res: `${b.tod.toFixed(1)}/${b.day} → ${a.tod.toFixed(1)}/${a.day}${back ? ' אחורה!' : ''}` });
    if (h === 22) await shot('m11_after_jump_from_22');
  }
  await ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); });
}

// ---------- המרדף ----------
async function chase(tag, { tod, weather, density, full = true, shots = [6, 15] } = {}) {
  await reset();
  await skipTo(page, 'm13');
  if (density) await ev((d) => window.__TC3D.api('traffic').setDensity(d), density);
  const av = await (async () => { for (let i = 0; i < 60; i++) { const a = await ev(() => window.__TC3D.api('missions').available().find((x) => x.id === 'm13')); if (a) return a; await fast(60); } return null; })();
  if (!av) { C.ok(`${tag}: m13 זמינה`, false); return; }
  const pts = roadPath({ x: av.x + 60, z: av.z + 20 }, { x: av.x, z: av.z });
  const q = pts[Math.max(0, pts.length - 3)];
  await carAt(page, q[0], q[1], 0);
  if (tod != null) await ev((h) => window.__TC3D.setTime(h), tod);
  if (weather) await ev((w) => window.__TC3D.api('render').setWeather(w, 0), weather);
  await fast(60 * 3);
  await tap('mission');
  await step(5);
  const a0 = await ev(() => window.__TC3D.api('missions').active());
  if (!C.ok(`${tag}: G התחיל את m13`, a0 && a0.id === 'm13', JSON.stringify(a0))) return;
  const greyTrack = []; let k0 = 0, done = new Set();
  const iter = async (s) => {
    if (s.a.type !== 'chase') return;
    if (!k0) k0 = s.tick;
    const c = await census(page, { gc: false });
    const gpos = c.own.find((x) => /:sedan:ai@/.test(x));
    if (gpos) { const [x, z] = gpos.split('@')[1].split(',').map(Number); greyTrack.push({ t: (s.tick - k0) / 60, x, z, d: Math.round(Math.hypot(x - s.p.x, z - s.p.z)) }); }
    for (const sec of shots) if ((s.tick - k0) / 60 >= sec && !done.has(sec)) { done.add(sec); await shot(`${tag}_${sec}s`); }
    if (!full && (s.tick - k0) / 60 > Math.max(...shots) + 1) return 'stop';
  };
  if (!full) {
    // צילומים בלבד: נוסעים אחרי האפור כמה שניות
    for (let i = 0; i < 12; i++) {
      const s = await P.st(); if (!s.a) break;
      if ((await iter(s)) === 'stop') break;
      if (s.a.target) await P.driveTo({ x: s.a.target.x, z: s.a.target.z }, { speed: 30, race: true, chase: true, max: 60 * 3 });
    }
    await ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); });
    table.push({ cond: tag, res: 'צילומים בלבד' });
    return;
  }
  const r = await P.play('m13', { onIter: iter });
  // תקיעה של האפור: הזמן הארוך ביותר שבו זז פחות מ-3 מ'
  let stuck = 0, st0 = null;
  for (let i = 1; i < greyTrack.length; i++) {
    const a = greyTrack[i - 1], b = greyTrack[i];
    if (Math.hypot(b.x - a.x, b.z - a.z) < 3) { st0 = st0 ?? a.t; stuck = Math.max(stuck, b.t - st0); } else st0 = null;
  }
  const chaseT = greyTrack.length ? greyTrack[greyTrack.length - 1].t : 0;
  C.ok(`${tag}: m13 הושלמה (${fmt(r.secs)} דק׳ משחק, המרדף ${chaseT.toFixed(0)} שנ׳${r.failed.length ? ', כישלונות: ' + r.failed.join(',') : ''})`, r.completed, JSON.stringify(r.s.a));
  C.ok(`${tag}: האפור לא נתקע יותר מ-6 שנ׳ (מרבי ${stuck.toFixed(1)} שנ׳; מרחק מרבי מהשחקן ${Math.max(0, ...greyTrack.map((x) => x.d))} מ')`, stuck <= 6);
  table.push({ cond: tag, res: `${r.completed ? '✓' : '✗'} ${fmt(r.secs)} · מרדף ${chaseT.toFixed(0)} שנ׳ · תקוע ${stuck.toFixed(1)} שנ׳${r.failed.length ? ' · ' + r.failed.join(',') : ''}` });
}
if (want('chase_night')) await chase('chase_night', { tod: 22 });
if (want('chase_dawn')) await chase('chase_dawn', { tod: 5.5, full: false, shots: [4, 9] });
if (want('chase_storm')) await chase('chase_storm', { tod: 13, weather: 'storm', shots: [6] });
if (want('chase_jam')) await chase('chase_jam', { tod: 17.5, density: 2, shots: [6] });

// ---------- הקפיצה ----------
async function jump(tag, { tod, weather } = {}) {
  await reset();
  await skipTo(page, 'm14');
  await ev(() => { const T = window.__TC3D, M = T.api('missions'); M.start('m14', { force: true, from: 1 }); T.step(5); });
  const tg = (await ev(() => window.__TC3D.api('missions').active())).target;
  if (tod != null) await ev((h) => window.__TC3D.setTime(h), tod);
  if (weather) await ev((w) => window.__TC3D.api('render').setWeather(w, 0), weather);
  const fx = Math.sin(tg.heading), fz = -Math.cos(tg.heading);
  // מבט על הרמפה מ-80 מ' (קיצור)
  await carAt(page, tg.x - fx * 80, tg.z - fz * 80, tg.heading);
  await ev(([x, z, h]) => { const T = window.__TC3D; T.api('vehicles').teleport(T.api('player').vehicle(), { x, z, heading: h }); }, [tg.x - fx * 80, tg.z - fz * 80, tg.heading]);
  await fast(60 * 2);
  await shot(`${tag}_ramp80m`);
  const r = await P.play('m14', { onKey: async (s) => { if (s.a.stepId === 'm14.s3') { await shot(`${tag}_landed`); return 'stop'; } } });
  const a = await ev(() => window.__TC3D.api('missions').active());
  const ok = a && a.stepId === 'm14.s3';
  const fails = P.evlog.filter((e) => e.type === 'mission:failed' && e.p.id === 'm14').length;
  C.ok(`${tag}: הקפיצה הצליחה (עבר ל-m14.s3)`, ok, JSON.stringify(a && a.stepId));
  table.push({ cond: tag, res: `${ok ? '✓' : '✗'} קפיצה${fails ? ' · כישלונות ' + fails : ''}` });
}
if (want('jump_night')) await jump('jump_night', { tod: 22 });
if (want('jump_storm')) await jump('jump_storm', { tod: 13, weather: 'storm' });

console.log('\n| תנאי | תוצאה |');
for (const t of table) console.log(`| ${t.cond} | ${t.res} |`);
if (P.notes.length) console.log('הערות:\n  ' + P.notes.join('\n  '));
const se = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
C.ok('אין שגיאות מערכת', !se.length, se.join(' | '));
C.ok('אין שגיאות בקונסול', !g.errors.length, g.errors.slice(0, 3).join(' | '));
await browser.close();
process.exit(C.done());
