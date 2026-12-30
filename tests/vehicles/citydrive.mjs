#!/usr/bin/env node
// בדיקת "תחושה" בעיר (סבב 4): דקה של נהיגה במרכז העסקים עם נהג אוטומטי שלוחץ על אותם מקשים כמו שחקן
// (W/S/A/D, הכול או כלום — דרך הקלט הווירטואלי של ?test), בתנועה האמיתית. הנהג מסתכל קדימה לאורך city.route,
// בולם ב-S לפני פניות, שומר מרחק מהרכב שלפניו, ונחלץ ברוורס כשנתקע.
// סופר את ההתנגשויות של רכב השחקן (vehicle:collision) לפי סוג, סחרורים, זמן תקוע ומהירות ממוצעת.
// "בלי התנגשויות מיותרות": בניינים/חפצים — עד 1 לדקה; רכבים — עד 2 לדקה (חלק מהן באשמת התנועה); בלי סחרור, בלי להיתקע.
// צריך dist בנוי (npm run build). שימוש: node tests/vehicles/citydrive.mjs [--minutes 1] [--car sedan] [--seed 7] [--no-build]
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const MINUTES = Number(arg('--minutes', 1));
const CAR = arg('--car', 'sedan');
const SEED = Number(arg('--seed', 7));
if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let code = 1;
try {
  const page = await browser.newPage({ viewport: { width: 160, height: 100 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`${server.url}?test&nosave&nomenu&seed=${SEED}&tod=12`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });

  const setup = await page.evaluate(({ car, seed, trace }) => {
    const T = window.__TC3D, A = (id) => T.api(id), V = A('vehicles'), P = A('player'), C = A('city'), W = A('world');
    // מרכז העסקים — הרובע 'downtown' של world
    const dt = (W.districts ? W.districts() : []).find((d) => d.id === 'downtown');
    const poly = dt && dt.poly ? dt.poly : [[1583, 1161], [2460.5, 1109.4], [2513.2, 2006.9], [1635.8, 2058.5]];
    const inside = (x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
    let cx = 0, cz = 0; for (const p of poly) { cx += p[0]; cz += p[1]; } cx /= poly.length; cz /= poly.length;
    let rs = seed >>> 0; const rnd = () => ((rs = (rs * 1664525 + 1013904223) >>> 0) / 4294967296);
    // הרכב: נכנסים לרכב חדש על הכביש ליד מרכז הרובע (המצלמה לשמיים — הציור זול)
    if (P.mode() === 'drive') P.exit();
    T.step(90);
    const nr = C.nearestRoad(cx, cz, 300);
    P.teleport(nr.x + 4, nr.z + 4, nr.heading);
    T.step(5);
    const vid = V.spawn(car, { x: nr.x, z: nr.z, heading: nr.heading }, { driver: 'none' });
    T.step(5);
    P.enter(vid);
    for (let i = 0; i < 60 && P.mode() !== 'drive'; i++) T.step(10);
    T.step(30);
    A('render').setCameraOverride({ x: cx, y: 3000, z: cz, lx: cx, ly: 6000, lz: cz + 1, fov: 10 });
    const Q = (window.__CD = { vid, route: null, wp: 0, legs: 0, stuckT: 0, recT: 0, recSteer: 1, recov: 0, maxBeta: 0, spinT: 0, spins: 0, dist: 0, n: 0, kmhSum: 0, last: null, t: 0, stuckTotal: 0, outside: 0, queue: 0 });
    Q.pickRoute = () => {
      const me = P.position();
      for (let k = 0; k < 30; k++) {
        const x = poly[0][0] + rnd() * 950, z = poly[0][1] - 80 + rnd() * 1000;
        if (!inside(x, z)) continue;
        const r = C.nearestRoad(x, z, 120);
        if (!r || !inside(r.x, r.z) || Math.hypot(r.x - me.x, r.z - me.z) < 250) continue;
        const route = C.route({ x: me.x, z: me.z }, { x: r.x, z: r.z });
        if (route && route.length > 2) { Q.route = route; Q.wp = 0; Q.legs++; return true; }
      }
      return false;
    };
    Q.inside = inside;
    Q.trace = trace ? [] : null;
    return { vid, mode: P.mode(), start: P.position(), district: dt ? dt.name : '(ברירת מחדל)', routeOk: Q.pickRoute() };
  }, { car: CAR, seed: SEED, trace: argv.includes('--trace') });
  ok('נכנסים לרכב במרכז העסקים', setup.mode === 'drive' && setup.routeOk, JSON.stringify({ mode: setup.mode, district: setup.district, route: setup.routeOk }));

  const CH = 4; // צעדים בין החלטות של הנהג (15 החלטות בשנייה)
  const total = Math.round(MINUTES * 3600 / CH);
  const n0 = await page.evaluate(() => window.__TC3D.events(2000).length);
  for (let k = 0; k < total; k += 50) {
    await page.evaluate(({ n, CH }) => {
      const T = window.__TC3D, A = (id) => T.api(id), V = A('vehicles'), P = A('player'), Q = window.__CD, I = T.input;
      const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      for (let it = 0; it < n; it++) {
        const me = P.position(), tel = V.telemetry(Q.vid), kmh = Math.abs(me.kmh);
        if (!Q.route || Q.wp >= Q.route.length - 1) Q.pickRoute();
        const R = Q.route;
        // ההתקדמות על המסלול
        while (Q.wp < R.length - 1 && Math.hypot(R[Q.wp][0] - me.x, R[Q.wp][1] - me.z) < 10) Q.wp++;
        if (Q.wp >= R.length - 1 && Math.hypot(R[R.length - 1][0] - me.x, R[R.length - 1][1] - me.z) < 14) { Q.wp = R.length; }
        // נקודת מבט קדימה (6 מ' + 0.35 שנ׳ × מהירות) לאורך המסלול
        const look = 6 + (kmh / 3.6) * 0.35;
        let px = me.x, pz = me.z, rem = look, i = Math.min(Q.wp, R.length - 1), tx = R[i][0], tz = R[i][1];
        for (; i < R.length; i++) { const d = Math.hypot(R[i][0] - px, R[i][1] - pz); if (d >= rem) { tx = px + ((R[i][0] - px) * rem) / d; tz = pz + ((R[i][1] - pz) * rem) / d; break; } rem -= d; px = R[i][0]; pz = R[i][1]; tx = px; tz = pz; }
        const want = Math.atan2(tx - me.x, -(tz - me.z));
        const err = wrap(want - me.heading);
        // מהירות יעד: כמו שחקן — בולמים מאוחר. לכל פנייה ב-90 מ' הבאים: מהירות הפנייה, ומותר להגיע אליה במהירות
        // שאפשר לבלום ממנה עד הפנייה (‎√(v² + 2·a·d), a = 6 מ"ש²)
        let lead = null, vT = 70, turn = 0, acc = Math.hypot(R[Math.min(Q.wp, R.length - 1)][0] - me.x, R[Math.min(Q.wp, R.length - 1)][1] - me.z);
        for (let j = Math.max(1, Q.wp); j < R.length - 1 && acc < 90; j++) {
          const h0 = Math.atan2(R[j][0] - R[j - 1][0], -(R[j][1] - R[j - 1][1])), h1 = Math.atan2(R[j + 1][0] - R[j][0], -(R[j + 1][1] - R[j][1]));
          const a = Math.abs(wrap(h1 - h0));
          turn = Math.max(turn, a);
          const vc = (a > 1.2 ? 22 : a > 0.7 ? 32 : a > 0.35 ? 45 : 70) / 3.6;
          vT = Math.min(vT, Math.sqrt(vc * vc + 2 * 6 * Math.max(0, acc - 4)) * 3.6);
          acc += Math.hypot(R[j + 1][0] - R[j][0], R[j + 1][1] - R[j][1]);
        }
        if (Math.abs(err) > 0.5) vT = Math.min(vT, 22);
        // שומרים מרחק מהרכב שלפנינו
        const fx = Math.sin(me.heading), fz = -Math.cos(me.heading);
        for (const o of V.list()) {
          if (o.id === Q.vid) continue;
          const dx = o.x - me.x, dz = o.z - me.z; if (dx * dx + dz * dz > 1600) continue;
          const along = dx * fx + dz * fz, side = Math.abs(dx * -fz + dz * fx);
          if (along > 0 && along < 8 + kmh * 0.5 && side < 2.4) { vT = Math.min(vT, Math.max(0, (along - 8) * 2.2)); if (Math.abs(o.speed) < 1.5 && along < 12) lead = o; }
        }
        I.clear();
        if (Q.recT > 0) {
          // חילוץ: רוורס עם הגה הפוך
          Q.recT -= CH / 60;
          I.hold('down'); I.hold(Q.recSteer > 0 ? 'right' : 'left');
        } else {
          if (kmh < vT - 2) I.hold('up');
          else if (kmh > vT + 6) I.hold('down');
          const dead = kmh > 50 ? 0.025 : 0.05;
          if (err > dead) I.hold('right'); else if (err < -dead) I.hold('left');
          // תקוע: מחזיקים גז ולא זזים
          if (kmh < 2 && vT > 5) Q.stuckT += CH / 60; else Q.stuckT = Math.max(0, Q.stuckT - CH / 60);
          if (Q.stuckT > 2.5) { Q.recT = 1.4; Q.recSteer = -(Math.sign(err) || 1); Q.stuckT = 0; Q.recov++; }
        }
        T.step(CH);
        // מדידות
        Q.t += CH / 60;
        const beta = Math.abs(tel.drift || 0);
        Q.maxBeta = Math.max(Q.maxBeta, beta);
        if (beta > 35 && kmh > 15) { Q.spinT += CH / 60; if (Q.spinT > 0.4 && !Q.spinning) { Q.spins++; Q.spinning = true; } } else { Q.spinT = 0; Q.spinning = false; }
        if (Q.last) Q.dist += Math.hypot(me.x - Q.last.x, me.z - Q.last.z);
        Q.last = { x: me.x, z: me.z };
        Q.kmhSum += kmh; Q.n++;
        if (kmh < 2) Q.stuckTotal += CH / 60;
        if (kmh < 3 && lead) Q.queue += CH / 60; // עומדים בתור: הרכב שלפנינו עצמו עומד (רמזור אדום) — לא מדד של הנהיגה
        if (Q.trace && Q.n % 30 === 0) Q.trace.push([Math.round(Q.t), Math.round(kmh), Math.round(vT), Q.wp, R.length, turn.toFixed(2), err.toFixed(2), Math.round(me.x), Math.round(me.z)]);
        if (!Q.inside(me.x, me.z)) Q.outside += CH / 60;
      }
    }, { n: Math.min(50, total - k), CH });
  }
  const res = await page.evaluate((n0) => {
    const T = window.__TC3D, Q = window.__CD;
    const ev = T.events(5000).slice(n0).filter((e) => e.type === 'vehicle:collision' && e.payload.vid === Q.vid).map((e) => e.payload);
    const by = {}; for (const e of ev) by[e.other] = (by[e.other] || 0) + 1;
    const big = ev.filter((e) => e.impulse > 6).length;
    return { trace: Q.trace, t: Q.t, dist: Q.dist, avg: Q.kmhSum / Math.max(1, Q.n), legs: Q.legs, recov: Q.recov, spins: Q.spins, maxBeta: Q.maxBeta, stuck: Q.stuckTotal, queue: Q.queue, outside: Q.outside, by, big, list: ev.slice(0, 12), errs: T.errors() };
  }, n0);
  const walls = (res.by.building || 0) + (res.by.prop || 0) + (res.by.wall || 0);
  const cars = res.by.vehicle || 0;
  const perMin = (x) => x / Math.max(0.25, res.t / 60);
  const drive = Math.max(1, res.t - res.queue), avgDrive = (res.dist / drive) * 3.6;
  console.log(`נסיעה: ${res.t.toFixed(0)} שנ׳, ${res.dist.toFixed(0)} מ', ממוצע ${res.avg.toFixed(0)} קמ"ש, בלי ${res.queue.toFixed(0)} שנ׳ בתור ברמזור ${avgDrive.toFixed(0)} קמ"ש, ${res.legs} יעדים, התנגשויות: ${JSON.stringify(res.by)} (חזקות ${res.big}), חילוצים ${res.recov}, החלקה מרבית ${res.maxBeta}°`);
  if (res.list.length) console.log('  ' + res.list.map((e) => `${e.other}:${e.impulse}`).join(' · '));
  if (argv.includes('--trace')) for (const r of res.trace || []) console.log('  ' + r.join('\t'));
  ok('נוסעים באמת (ממוצע בלי עמידה בתור ≥ 22 קמ"ש, ולא עומדים רוב הזמן)', avgDrive >= 22 && res.queue < res.t * 0.6, `${avgDrive.toFixed(0)} קמ"ש, ${res.dist.toFixed(0)} מ', בתור ${res.queue.toFixed(0)} שנ׳`);
  ok('בלי התנגשויות מיותרות בבניינים/חפצים (≤ 1 לדקה)', perMin(walls) <= 1, `${walls} ב-${(res.t / 60).toFixed(1)} דק׳`);
  ok('מעט התנגשויות ברכבים (≤ 2 לדקה)', perMin(cars) <= 2, `${cars}`);
  ok('בלי סחרור (החלקה ‎> 35° במשך ‎> 0.4 שנ׳)', res.spins === 0, `${res.spins} סחרורים, החלקה מרבית ${res.maxBeta}°`);
  ok('לא נתקעים (חילוצים ≤ 1 לדקה)', perMin(res.recov) <= 1, `${res.recov} חילוצים, עמידה ${res.stuck.toFixed(1)} שנ׳`);
  ok('אין שגיאות', errors.length === 0 && Object.keys(res.errs || {}).length === 0, errors.slice(0, 3).join(' | ') + JSON.stringify(res.errs || {}));
  code = results.every((r) => r.pass) ? 0 : 1;
} catch (e) {
  console.error(e);
} finally {
  await browser.close();
  server.close();
}
console.log(`\nנהיגה בעיר: ${results.filter((r) => r.pass).length}/${results.length} עברו`);
process.exit(code);
