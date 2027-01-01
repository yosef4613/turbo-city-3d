#!/usr/bin/env node
// בדיקות התנהגות של התנועה (traffic) מול vehicles ו-city האמיתיים — ב-?test=traffic:
// 1) עקיפה בנתיב יחיד: רכב חונה בכביש דו־סטרי צר → רכב המחשב שמאחוריו עוקף דרך הנתיב הנגדי וממשיך.
// 2) צפירה: ניידת עם צפירה (vehicles.telemetry.siren) מאחורי רכב → הרכב מאט וזז הצידה.
// 2ב) spawnAi(type, pose, {route}) עובר דרך כל הנקודות לפי הסדר; transit().planes — מערך מיקומים (לקול).
// 3) רמזור לכל זרוע: traffic.signal(nodeId, heading) — heading = כיוון הזרוע החוצה מהצומת (כמו ב-city) —
//    תואם למה שרואה רכב שמגיע בזרוע, זרועות נגדיות באותו מצב, ואין שתי זרועות ניצבות בירוק.
// שימוש: node tests/traffic/behave.mjs [--no-build]
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0); // TC3D_DIST — בנייה אחרת
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(q) {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  return { page, errors };
}
// מעמיד את השחקן ליד הכביש (מחוץ לו), מנקה את האזור ומחזיר את הכביש
const SETUP = (k) => {
  const T = window.__TC3D, D = window.__TC3D_trafficDbg, C = T.api('city');
  const sq = T.api('world').poi('city_square');
  // כמה מועמדים — לוקחים את ה-k
  const tries = [[sq.x, sq.z], [sq.x + 600, sq.z], [sq.x - 600, sq.z + 300], [sq.x, sq.z - 700], [sq.x + 300, sq.z + 700]];
  const [x0, z0] = tries[k % tries.length];
  const R = D.singleLane(x0, z0, 150);
  if (!R) return null;
  const m = R.at(75);
  const rx = Math.cos(m.heading), rz = Math.sin(m.heading);
  let stand = null;
  for (const off of [22, 28, 36, -22, -28, -36]) { const x = m.x + rx * off, z = m.z + rz * off; if (!C.onRoad(x, z)) { stand = { x, z }; break; } }
  stand = stand || { x: m.x + rx * 30, z: m.z + rz * 30 };
  T.api('player').teleport(stand.x, stand.z, m.heading);
  T.step(5);
  T.api('traffic').clearArea(m.x, m.z, 260);
  T.step(2);
  return R;
};
try {
  // ---------- 1) עקיפה ----------
  {
    const { page, errors } = await open('?test=traffic&seed=2&tod=12');
    let res = null;
    for (let k = 0; k < 5 && !(res && res.passed); k++) {
      res = await page.evaluate(({ k, SETUP }) => {
        const T = window.__TC3D, D = window.__TC3D_trafficDbg, V = T.api('vehicles'), A = T.api('traffic');
        const R = (0, eval)('(' + SETUP + ')')(k);
        if (!R) return { err: 'אין כביש מתאים' };
        const pk = R.at(70);
        const parked = V.spawn('sedan', pk, { driver: 'none' });
        T.step(30);
        const p0 = R.at(18);
        const vid = A.spawnAi('hatch', p0, { behavior: 'cruise' });
        let ever = false, maxLat = 0, passed = false, minGap = 1e9;
        for (let i = 0; i < 45; i++) {
          T.step(60);
          const a = D.agent(vid);
          if (!a) break;
          if (a.overtake) ever = true;
          maxLat = Math.min(maxLat, a.lat);
          const g = V.get(vid), q = V.get(parked);
          if (g && q) minGap = Math.min(minGap, Math.hypot(g.x - q.x, g.z - q.z));
          if (a.lane !== R.id || a.s > 82) { passed = true; break; }
        }
        A.release(vid); V.despawn(vid); V.despawn(parked);
        return { lane: R.id, ever, maxLat, passed, minGap: Math.round(minGap * 10) / 10, st: D.stats() };
      }, { k, SETUP: SETUP.toString() });
    }
    ok('עקיפה: רכב המחשב עוקף רכב חונה בנתיב יחיד וממשיך', res && res.ever && res.passed, JSON.stringify(res));
    ok('עקיפה: בלי מגע ברכב החונה (מרחק מרכזים ≥ 2.2 מ\')', res && res.minGap >= 2.2, res && String(res.minGap));
    ok('אין שגיאות בקונסול (עקיפה)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
  // ---------- 2) צפירה ----------
  {
    const { page, errors } = await open('?test=traffic&seed=4&tod=12');
    let res = null;
    for (let k = 0; k < 5 && !(res && res.ok); k++) {
      res = await page.evaluate(({ k, SETUP }) => {
        const T = window.__TC3D, D = window.__TC3D_trafficDbg, V = T.api('vehicles'), A = T.api('traffic');
        const R = (0, eval)('(' + SETUP + ')')(k);
        if (!R) return { err: 'אין כביש מתאים' };
        const car = A.spawnAi('sedan', R.at(55), { behavior: 'cruise' });
        T.step(20);
        const pol = A.spawnAi('police', R.at(12), { behavior: 'cruise' });
        V.setSiren(pol, true);
        let yielded = false, maxLat = 0, minV = 99, vNo = 0;
        for (let i = 0; i < 60; i++) {
          T.step(10);
          const a = D.agent(car);
          if (!a) break;
          if (i === 5) vNo = a.v;
          if (a.yieldT > 0) yielded = true;
          if (yielded) { maxLat = Math.max(maxLat, a.lat); minV = Math.min(minV, a.v); }
        }
        const tel = V.telemetry(pol);
        A.release(car); A.release(pol); V.despawn(car); V.despawn(pol);
        return { ok: yielded && maxLat > 0.6 && minV < 4, yielded, maxLat, minV: Math.round(minV * 10) / 10, siren: tel && tel.siren };
      }, { k, SETUP: SETUP.toString() });
    }
    ok('צפירה: רכב לפני ניידת עם צפירה מאט וזז ימינה', res && res.ok, JSON.stringify(res));
    ok('אין שגיאות בקונסול (צפירה)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
  // ---------- 2ב) spawnAi עם route: עובר דרך כל הנקודות לפי הסדר; transit().planes — מיקומים ----------
  {
    const { page, errors } = await open('?test=traffic&seed=6&tod=12');
    const r = await page.evaluate(() => {
      const T = window.__TC3D, D = window.__TC3D_trafficDbg, C = T.api('city'), A = T.api('traffic'), V = T.api('vehicles');
      const sq = T.api('world').poi('city_square');
      const s0 = C.nearestRoad(sq.x + 120, sq.z, 200), s1 = C.nearestRoad(sq.x + 120, sq.z + 520, 200);
      const full = C.route({ x: s0.x, z: s0.z }, { x: s1.x, z: s1.z });
      // נקודות כל ~120 מ' לאורך המסלול (כמו שמשימה נותנת)
      const pts = [];
      let acc = 0;
      for (let i = 1; i < full.length; i++) { acc += Math.hypot(full[i][0] - full[i - 1][0], full[i][1] - full[i - 1][1]); if (acc > 120 || i === full.length - 1) { pts.push(full[i]); acc = 0; } }
      T.api('player').teleport(s0.x + 30, s0.z + 30, 0);
      T.step(10);
      const h = Math.atan2(full[1][0] - full[0][0], -(full[1][1] - full[0][1]));
      const vid = A.spawnAi('sedan', { x: s0.x, z: s0.z, heading: (h + Math.PI * 2) % (Math.PI * 2) }, { behavior: 'cruise', route: pts });
      let a = null, t = 0;
      const trace = [];
      for (; t < 300; t += 2) { const g0 = V.get(vid); if (g0) A.clearArea(g0.x, g0.z, 90); T.step(120); a = D.agent(vid); const g = V.get(vid); if (t % 20 === 0 && g) trace.push([Math.round(g.x), Math.round(g.z), a && a.routeI, a && a.reason, a && a.v]); if (!a || a.routeI >= a.routeN) break; }
      const planes = A.transit().planes;
      return { n: pts.length, reached: a ? a.routeI : -1, t, st: D.stats(), pts: pts.map((p) => [Math.round(p[0]), Math.round(p[1])]), trace, planes: Array.isArray(planes) ? planes.length : planes, pl0: Array.isArray(planes) ? planes[0] : null };
    });
    ok('spawnAi עם route: עובר דרך כל הנקודות לפי הסדר', r.reached >= r.n && r.n >= 3, JSON.stringify(r));
    const p0 = r.pl0;
    ok('transit().planes: מערך מיקומים {id,x,y,z,vx,vy,vz,phase}', r.planes >= 3 && p0 && typeof p0.id === 'string' && [p0.x, p0.y, p0.z, p0.vx, p0.vy, p0.vz].every(Number.isFinite) && /^(parked|docking|undock|pushback|start|taxi_in|taxi_out|tow_in|tow_out|ring_hold|park_push|park_start|hold|lineup|roll|rotate|climb|approach|flare|rollout|gone)$/.test(p0.phase), JSON.stringify(p0));
    ok('אין שגיאות בקונסול (מסלול)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
  // ---------- 3) רמזור לכל זרוע ----------
  {
    const { page, errors } = await open('?test=traffic&seed=1&tod=12');
    const r = await page.evaluate(() => {
      const T = window.__TC3D, D = window.__TC3D_trafficDbg, A = T.api('traffic'), C = T.api('city');
      const nodes = C.signals();
      let arms = 0, mism = 0, oppBad = 0, perpBad = 0, tee = 0, teeOk = 0, samples = 0;
      const ex = [];
      for (let rep = 0; rep < 8; rep++) {
        for (const n of nodes) {
          const L = D.arms(n.nodeId);
          if (!L) continue;
          if (rep === 0 && L.length === 3) tee++;
          for (const a of L) {
            arms++;
            const st = A.signal(n.nodeId, a.heading);
            if (st !== a.state) { mism++; if (ex.length < 4) ex.push([n.nodeId, a.heading.toFixed(2), st, a.state]); }
          }
          for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
            const c = Math.cos(L[i].heading - L[j].heading);
            // "נגדית" = בן הזוג הכי נגדי של הזרוע (בצומת עקום זרוע אחרת יכולה להיות כמעט נגדית אבל שייכת לציר השני)
            const best = (k) => { let b = -1, bc = 2; for (let m = 0; m < L.length; m++) { if (m === k) continue; const cc = Math.cos(L[k].heading - L[m].heading); if (cc < bc) { bc = cc; b = m; } } return b; };
            if (c < -0.85 && best(i) === j && best(j) === i && L[i].state !== L[j].state) { oppBad++; if (ex.length < 8) ex.push(['opp', n.nodeId, L.map((a) => a.heading.toFixed(2) + ':' + a.phase).join(' ')]); }
            if (Math.abs(c) < 0.5 && L[i].state === 'green' && L[j].state === 'green') { perpBad++; if (ex.length < 8) ex.push(['perp', n.nodeId, L.map((a) => a.heading.toFixed(2) + ':' + a.phase).join(' ')]); }
          }
          if (L.length === 3) { const s = new Set(L.map((a) => A.signal(n.nodeId, a.heading))); if (s.size > 1 || L.every((a) => a.state === 'red')) teeOk++; }
          samples++;
        }
        T.step(331);
      }
      return { nodes: nodes.length, arms, mism, oppBad, perpBad, tee, teeOk, samples, ex };
    });
    ok('רמזור לכל זרוע: signal(nodeId, heading) תואם לזרוע', r.arms > 100 && r.mism === 0, JSON.stringify(r));
    ok('זרועות נגדיות באותו מצב, אף פעם לא ירוק לשתי זרועות ניצבות', r.oppBad === 0 && r.perpBad === 0, `נגדיות ${r.oppBad}, ניצבות ${r.perpBad}`);
    ok('אין שגיאות בקונסול (רמזורים)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} catch (err) {
  ok('הבדיקה רצה עד הסוף', false, String(err && err.stack ? err.stack : err));
} finally {
  await browser.close();
  await server.close();
}
const failed = results.filter((r) => !r.pass);
console.log(failed.length ? `נכשלו ${failed.length} מתוך ${results.length}` : `הכול עבר (${results.length} בדיקות)`);
process.exit(failed.length ? 1 : 0);
