#!/usr/bin/env node
// עשר הקפיצות בעיר — רמפות אמיתיות וטיסה אמיתית (shared/ramps.js, city/stunt_ramps.js):
//  א) הרמפה והנחיתה מחוץ לכל נתיב תנועה, ושטח פנוי מבניינים ומים (בלי דפדפן);
//  ב) בכל אחת נוסעים ברכב רגיל במקשים מ-110 מ' לפני: מגיעים למהירות, עפים, נוחתים בלי נזק של ממש, ומקבלים את הפרס. ובלי מהירות — לא.
//   node tests/missions/stunt_ramps.mjs [--no-build] [--only=stunt_01] [--shots=dir]      (TC3D_DIST — הבנייה)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, loadWorld, makeEnv, readJson } from './world_node.mjs';
import { RAMPS, rampAt, flight } from '../../src/shared/ramps.js';
import { openGame } from './human/human.mjs';
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || null, only = (arg('only') || '').split(',').filter(Boolean);
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${c || !i ? '' : ' — ' + JSON.stringify(i)}`); };
{
  const w = loadWorld(), env = makeEnv(w), S = readJson('data/activities/stunts.json').stunts, cls = w.roads.classes || {}, hit = [];
  for (const [id, R] of Object.entries(RAMPS)) for (let u = -1; u <= 80; u += 2) for (const l of [-R.wid / 2 - 0.4, 0, R.wid / 2 + 0.4]) {
    const [x, z] = rampAt(R, u, l), q = env.net.nearest(x, z, { maxDist: 30 }), hw = q ? ((cls[q.cls] || {}).width || 10) / 2 : 0;
    if (q && Math.hypot(q.x - x, q.z - z) < hw + 0.8) hit.push([id, u, 'כביש']); if (env.isWater(x, z)) hit.push([id, u, 'מים']);
  }
  ok('הרמפות והנחיתה (80 מ\') מחוץ לנתיבי התנועה ולמים', !hit.length, hit.slice(0, 5));
  ok('stunts.json תואם לרמפות', Object.entries(RAMPS).every(([id, R]) => { const s = S.find((q) => q.id === id); return s && s.real && s.ramp.x === R.x && s.ramp.z === R.z && s.minSpeed === R.minSpeed; }));
}
const h = await openGame({ dist: DIST, shots: arg('shots'), params: '&nosave&nomenu', quiet: true });
try {
  await h.skipTo('m16');
  await h.ev(() => { const T = window.__TC3D, M = T.api('missions'); if (M.active()) M.abort(); T.api('police').setEnabled(false); T.setTime(12); T.api('economy').unlock('stunts'); window.__said = []; const U = T.api('ui'), f = U.toast; U.toast = (...a) => { window.__said.push(String(a[0])); return f.apply(U, a); }; });
  const run = (R, back, cap) => h.ev(([a, R, cap]) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), H = window.__H, f = [Math.sin(R.heading), -Math.cos(R.heading)], n = [-f[1], f[0]], c = T.api('traffic').clearArea, m0 = T.api('economy').money();
    if (P.vehicle()) P.exit(true); P.teleport(a[0], a[1], R.heading); H.step(60); for (let k = 0; k < 4; k++) if (c) c(a[0] + f[0] * k * 40, a[1] + f[1] * k * 40, 30);
    const id = V.spawn('sedan', { x: a[0], z: a[1], heading: R.heading }, { driver: 'none' }); P.enter(id, true); H.step(30); window.__said.length = 0; if (cap) V.setSpeedCap(id, cap / 3.6); H.hold('up'); let kR = 0, air = 0, land = 0;
    for (let i = 0; i < 1000; i++) {
      H.step(1); const v = V.get(id), dx = v.x - R.x, dz = v.z - R.z, u = dx * f[0] + dz * f[1], l = dx * n[0] + dz * n[1], k = Math.abs(v.speed) * 3.6, dh = Math.atan2(Math.sin(v.heading - R.heading), Math.cos(v.heading - R.heading)), e = -l * 0.12 - dh * 3;
      H[e > 0.25 ? 'hold' : 'release']('right'); H[e < -0.25 ? 'hold' : 'release']('left');
      if (u > R.len - 1 && !kR) { kR = Math.round(k); H.release('up'); } if (kR && !land) { if (V.telemetry(id).airborne) air++; else if (air > 8) { land = Math.round(u - R.len); H.hold('down'); } } if (land && k < 3) break;
    }
    H.off(); H.step(60); const v = V.get(id), r = { kR, land, air: Math.round(air / 6) / 10, dmg: Math.round((v.damage || 0) * 100), pay: T.api('economy').money() - m0, said: window.__said.filter((t) => /קפיצ|באוויר|מהר/.test(t)) }; V.setSpeedCap(id, 0); P.exit(true); V.despawn(id); return r;
  }, [rampAt(R, -back, 0), R, cap]);
  let slow = null;
  for (const [id, R] of Object.entries(RAMPS)) {
    if (only.length && !only.includes(id)) continue;
    if (!slow) { slow = await run(R, 24, 0); ok('לאט מדי — בלי פרס, ונאמר כמה צריך', slow.pay === 0 && slow.said.some((t) => /צריך/.test(t)), slow); }
    if (id === 'stunt_02') { // המהירות שכתובה באמת מספיקה: תאוצה קצרה יותר, עד שמגיעים כמעט בדיוק אליה
      let q = null; for (let b = 26; b <= 60; b += 4) { q = await run(R, b, 0); if (q.kR >= R.minSpeed) break; }
      ok(`המהירות שכתובה (${R.minSpeed}) מספיקה — ${q.kR} קמ"ש`, q.kR < R.minSpeed + 14 && q.pay > 0, q);
    }
    const r = await run(R, 110, 0);
    ok(`${id} (${R.type}): ${r.kR} קמ"ש, ${r.land} מ' באוויר, ${r.air} שנ', נזק ${r.dmg}%`, r.kR >= R.minSpeed && r.land > flight(R, r.kR).dist * 0.6 && r.air > 0.8 && r.dmg < 12 && (r.pay > 0 || id === 'stunt_02') && r.said.some((t) => /באוויר/.test(t)), r);
    if (h.shotsDir) { const b = rampAt(R, -12, 15); await h.ev(([b, m]) => { const T = window.__TC3D, y = T.api('world').heightAt(b[0], b[1]); T.api('player').cameraCut({ x: b[0], y: y + 4.5, z: b[1], lx: m[0], ly: y + 1.4, lz: m[1], fov: 58, duration: 30 }); }, [b, rampAt(R, 9, 0)]); await h.real(1); await h.shot(id); await h.ev(() => window.__TC3D.api('player').cameraCut(null)); }
  }
  ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.stack); }
await h.close(); console.log(bad ? `✗ ${bad} נכשלו` : '✓ הכול עבר'); process.exit(bad ? 1 : 0);
