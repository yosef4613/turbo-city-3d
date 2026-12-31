#!/usr/bin/env node
// החיים בנמל (port/life_sim.js, city/portyard.js). בלי דפדפן: מחסום פתוח בכל רגע שמשאית בתוכו, מלגזות לא חופפות לכלום ולא חוצות
// משאיות, עובדים אף פעם לא בנתיב. עם TC3D_DIST — גם בדפדפן: מצויר ליד, אפס קריאות ציור ואפס עבודה רחוק, משאיות אמיתיות בשער.
import path from 'node:path';
import { createPortSim } from '../../src/systems/port/sim.js';
import { createLifeSim, FK, RUNS, POSTS, WALKS, BOOTHS, ARM, PALLET_X } from '../../src/systems/port/life_sim.js';
import { GATES, SOUTH, LANE_STOP, LANE_PASS, LANE_IN, LANE_OUT, LANE_BACK, RTG, truckRoute, makeRoute, at, loopRoute, railRoute } from '../../src/systems/port/plan.js';
let fails = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };

// ---------- משאיות מדומות על המסלולים, גם נגררים ארוכים ----------
const south = makeRoute([[1301.8, SOUTH.zin + 9], [1301.8, SOUTH.zin, 8], [SOUTH.x0, SOUTH.zin, 7], [SOUTH.x0, SOUTH.zout, 7], [1298, SOUTH.zout, 8], [1298, SOUTH.zout + 14]], 8);
const north = truckRoute({ x: 1301.8, z: 0 }, { x: 1298.2, z: 0 });
const T = [];
for (let i = 0; i < 5; i++) T.push({ R: i % 2 ? south : north, s: i * 60, len: i < 2 ? 8.4 : 16, mode: 'port', x: 0, z: 0, h: 0, v: 0, w: 0 });
let seed = 77; const rng = { next: () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; } };
const sim = createPortSim({ rng, groundAt: () => 2.7, rail: { x: 1310, z: 3070, y: 3.27 }, crossClear: () => true });
[2648, 2674, 2700, 2726].forEach((z, k) => sim.addSts({ k, z, y0: 2.7 }));
const life = createLifeSim({ road: { trucks: T }, sim });
const p = { x: 0, z: 0, h: 0 }, loopA = loopRoute(), loopB = railRoute({ x: 1310, z: 3070 });
const lanes = [loopA, loopB, north, south];
const laneD = (x, z) => { let d = 1e9; for (const R of lanes) for (let i = 1; i < R.p.length; i++) { const a = R.p[i - 1], b = R.p[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } for (const l of [LANE_STOP, LANE_PASS]) if (z > 2600 && z < 3036) d = Math.min(d, Math.abs(x - l)); return d; };
let shut = 0, closedN = 0, inLane = [], forkBad = [], forkGap = 1e9, forkLane = 1e9, moves = [0, 0, 0], dupPal = 0, jump = 0;
const lastPal = life.forks.map((f) => f.drop), prev = life.men.map((m) => [m.x, m.z]);
const corners = (f) => { const fx = Math.sin(f.h), fz = -Math.cos(f.h), out = []; for (const a of [f.pal ? FK.load + 0.6 : 1.55, -FK.tail]) for (const s of [-FK.hw, FK.hw]) out.push([f.x + fx * a - fz * s, f.z + fz * a + fx * s]); return out; };
const dt = 1 / 60;
for (let i = 0; i < 60 * 1500; i++) {
  for (const t of T) { if (t.w > 0) t.w -= dt; else { t.v = 6.5; t.s += t.v * dt; if (t.s > t.R.L) { t.s = 0; t.w = 7 + (i % 11); } } at(t.R, t.s, p); t.x = p.x; t.z = p.z; t.h = p.h; }
  // השחקן: רכב ששועט פעם בדקה דרך השער הצפוני, ואחרת אדם על הרצועה של המלגזות
  const c = (i * dt) % 60, car = c < 12 ? { x: 1330 - c * 9, z: 2767.5, half: 2.2 } : c < 40 ? { x: XL(c), z: 2800 + (i * dt) % 160, half: 0 } : null;
  sim.step(dt); life.step(dt, car, i % 9000 < 1500 ? 2 : 1);
  for (const q of life.gates) {
    const g = q.g; let under = false;
    for (const t of T) { if (t.R === north ? g.id[0] === 's' : g.id[0] !== 's') continue; const back = t.len / 2; for (let k = -back; k <= back; k += 1.4) { at(t.R, Math.max(0, Math.min(t.R.L, t.s + k)), p); if (Math.abs(p.x - g.x) < 1 && Math.abs(p.z - g.z) < 2) under = true; } }
    if (car && car.half && Math.abs(car.x - g.x) < 2.6 && Math.abs(car.z - g.z) < 2) under = true;
    if (under && q.a < 0.85) shut++;
    if (q.a < 0.02) closedN++;
  }
  if (i % 6) continue;
  life.forks.forEach((f, k) => {
    if (f.drop !== lastPal[k]) { lastPal[k] = f.drop; moves[k]++; }
    for (const [x, z] of corners(f)) { forkLane = Math.min(forkLane, laneD(x, z)); if (x < 1270.6 || x > 1287.4) forkBad.push([k, x.toFixed(1), z.toFixed(1)]); }
    for (const [x, z] of corners(f)) for (const s of [...f.A, ...f.B]) if (s.pal && s !== f.to && s !== f.from && Math.abs(x - s.pal.x) < 0.5 && Math.abs(z - s.pal.z) < 0.6) forkBad.push(['pal', k, f.ph]);
    for (const o of life.forks) if (o !== f) forkGap = Math.min(forkGap, Math.hypot(o.x - f.x, o.z - f.z));
    if ([...f.A, ...f.B].filter((s) => s.pal).length + (f.pal ? 1 : 0) !== 4) dupPal++;
  });
  life.men.forEach((m, k) => { const q = prev[k] || [m.x, m.z]; if (Math.hypot(m.x - q[0], m.z - q[1]) > 0.35) jump++; prev[k] = [m.x, m.z]; const d = laneD(m.x, m.z); if (d < 2.2 || Math.abs(m.x - (RTG.cx + 13)) < 1.4 || Math.abs(m.x - (RTG.cx - 13)) < 1.4 && m.z < 2790) inLane.push([m.role, m.x.toFixed(1), m.z.toFixed(1), d.toFixed(1)]); });
}
function XL(c) { return 1274 + (c % 3); }
ok(shut === 0, `מחסום פתוח בכל רגע שמשאית או רכב בתוכו (${shut} צעדים סגורים)`);
ok(closedN > 5000, `המחסומים גם נסגרים (${closedN})`);
ok(forkBad.length === 0, `מלגזות: לא נוגעות בגושי המכולות, בגדר או במשטחים ${JSON.stringify(forkBad.slice(0, 4))}`);
ok(forkLane > 4, `מלגזות רחוקות מכל נתיב של משאיות וגוררים (${forkLane.toFixed(1)} מ')`);
ok(forkGap > 12, `מלגזות רחוקות זו מזו (${forkGap.toFixed(1)} מ')`);
ok(dupPal === 0 && moves.every((n) => n > 8), `משטחים: אף אחד לא נעלם או מוכפל, ${moves.join('/')} הרמות והנחות`);
ok(inLane.length === 0, `עובדים אף פעם לא בנתיב או על מסילת מנוף החצר ${JSON.stringify(inLane.slice(0, 4))}`);
ok(jump === 0, `עובדים לא קופצים (${jump})`);
ok(life.men.length >= 12 && life.men.length <= 21, `${life.men.length} עובדים (מהם 3 במגרש היבוא)`);
ok(BOOTHS.every((b) => laneD(b.x, b.z) > 4.4) && GATES.every((g) => ARM.z(g) < g.z - 3), 'הביתנים והעמודים מצפון לנתיב, מחוץ לו');
// המגרש של משמרת המלגזה של השחקן (missions/jobs/port.js FORK.bounds) והמנוף של m27 — פנויים
const free = [[1248, 1286.5, 2684, 2766], [1274, 1288, 2790, 2803]], inFree = (x, z, r) => free.some(([a, b, c, d]) => x + r > a && x - r < b && z + r > c && z - r < d);
ok(RUNS.every((r) => [r.a[0], r.b[0], r.a[2], r.b[2]].every(([z], k) => !inFree(PALLET_X, z + (k < 2 ? -1 : 1) * (FK.R + FK.tail), 0.6))) && WALKS.every((w) => !inFree(w[1], w[2], 0) && !inFree(w[1], w[3], 0)) && POSTS.every((q) => !inFree(q[1], q[2], 0.3)), 'מגרש המשמרת של השחקן והמנוף של m27 פנויים'); void LANE_IN; void LANE_OUT; void LANE_BACK;

if (process.env.TC3D_DIST) {
  const { chromium } = await import('playwright'), { serve } = await import('../../tools/serve.mjs');
  const server = await serve(path.resolve(process.env.TC3D_DIST), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /נמל/.test(m.text()))) errs.push(m.text().slice(0, 300)); });
    await page.goto(`${server.url}?test&tod=10&quality=low`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
    const near = await page.evaluate(() => { const T = window.__TC3D; T.api('player').teleport(1277, 2776, 0); for (let i = 0; i < 24; i++) T.step(2); /* הצורות נבנות מנה בפריים */ const L = T.api('traffic').port().life; return L.info(); });
    ok(near.awake && near.workers >= 12 && near.men >= 5 && near.puts > 5, 'ליד השער: ' + JSON.stringify(near));
    // הצליל: אחרי לחיצה, ליד העגורנים — לולאה אחת או שתיים; רחוק — אף אחת (למטה)
    await page.mouse.click(160, 90);
    const snd = await page.evaluate(async () => { const T = window.__TC3D, L = T.api('traffic').port().life, A = T.api('audio'); A.unlock && A.unlock(); T.api('player').teleport(1203, 2700, 0); let max = 0; for (let i = 0; i < 60; i++) { T.simOnly(20); T.step(1); max = Math.max(max, L.info().loops); await new Promise((r) => setTimeout(r, 20)); } const c = A.context && A.context(); return { max, ctx: c ? c.state : 'none' }; });
    ok(snd.ctx !== 'running' || (snd.max >= 1 && snd.max <= 2), 'צליל מנופים: לכל היותר שתי לולאות ' + JSON.stringify(snd));
    await page.evaluate(() => window.__TC3D.api('player').teleport(1277, 2776, 0));
    // רבע שעה ליד השער: המשאיות האמיתיות עוברות רק במחסום פתוח
    const g = await page.evaluate(() => {
      const T = window.__TC3D, P = T.api('traffic').port(), L = P.life; let bad = 0, pass = 0, seen = new Set();
      for (let i = 0; i < 3600; i++) { T.simOnly(15); for (const q of L.sim.gates) for (const t of P.road.trucks) { if (t.hid || t.mode === 'go' || t.mode === 'back') continue; if (Math.abs(t.x - q.g.x) < (t.len || 8.4) / 2 + 0.3 && Math.abs(t.z - q.g.z) < 2) { if (q.a < 0.85) bad++; const k = t.id + q.g.id + t.trips; if (!seen.has(k)) { seen.add(k); pass++; } } } }
      return { bad, pass };
    });
    ok(g.bad === 0 && g.pass >= 4, `משאיות אמיתיות: ${g.pass} מעברים, ${g.bad} דרך מחסום סגור`);
    const far = await page.evaluate(() => { const T = window.__TC3D, L = T.api('traffic').port().life; T.api('player').teleport(2900, 1300, 0); T.step(30); const a = L.info(); T.step(60); const b = L.info(); return { steps: b.steps - a.steps, draws: b.draws - a.draws, vis: b.visible, awake: b.awake, loops: b.loops }; });
    ok(far.steps === 0 && far.draws === 0 && !far.vis && !far.awake && !far.loops, 'רחוק מהנמל: אפס עבודה ואפס ציור ' + JSON.stringify(far));
    ok(errs.length === 0, 'אין שגיאות ' + errs.slice(0, 3).join(' | '));
  } finally { await browser.close(); server.close?.(); }
}
console.log(fails ? `נכשלו ${fails}` : 'הכול עבר');
process.exit(fails ? 1 : 0);
