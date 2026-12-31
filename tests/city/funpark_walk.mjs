#!/usr/bin/env node
// פארק הטיילת ברגל (איחוד 3.3): מתחילים על המדרכה מול השער, והולכים באמת (מקש קדימה, צעד אחרי צעד) לכל מקום שאפשר להגיע אליו.
// לכל מתקן ולכל דוכן — יש דרך ברגל אל התור שלו. funpark.mjs מגיע אליהם בטלפורט, ולכן לא תפס קיר בלתי נראה מול הגלגל.
//   TC3D_DIST=<בנייה> node tests/city/funpark_walk.mjs
import { launch, open } from '../ui/lib/menus_kit.mjs';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch(), G = await open(L, { size: { width: 320, height: 200 } });
const r = await G.ev(() => {
  // רשת של 1.6 מ': מכל משבצת הולכים אל המרכז של ארבע השכנות. y — הגובה שבו עומדים באמת (דק, מדרגות, רציף)
  const T = window.__TC3D, P = T.api('player'), K = T.api('city').funpark(), I = T.input, D = 1.6, X0 = 899, Z0 = 1494, key = (i, j, y) => i + ',' + j + ',' + Math.round(y / 1.5);
  if (P.vehicle()) P.exit(true); T.stepOnly(150); const st = (n) => T.engine.loop.step(n, false);
  P.teleport(X0, Z0, -Math.PI / 2); st(20); const y0 = P.position().y, Q = [[0, 0, X0, y0, Z0]], seen = new Set([key(0, 0, y0)]), all = [[X0, y0, Z0]], t0 = Date.now();
  while (Q.length && Date.now() - t0 < 150000) {
    const [i, j, x, y, z] = Q.shift(); if (x > 902 || x < 786 || z < 1392 || z > 1511) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const tx = X0 + (i + a) * D, tz = Z0 + (j + b) * D, h = Math.atan2(tx - x, -(tz - z)); if (seen.has(key(i + a, j + b, y))) continue;
      P.teleport(x, z, h, y); P.view(h, 0); I.hold('up'); let q = null, best = 9; for (let k = 0; k < 14; k++) { st(4); q = P.position(); const d = Math.hypot(q.x - tx, q.z - tz); if (d < 0.35 || d > best + 0.05) break; best = Math.min(best, d); } I.release('up');
      if (Math.hypot(q.x - tx, q.z - tz) > 0.6) continue; const kk = key(i + a, j + b, q.y); if (seen.has(kk)) continue; seen.add(kk); all.push([q.x, q.y, q.z]); Q.push([i + a, j + b, q.x, q.y, q.z]);
    }
  }
  const at = (f) => all.filter(f).length, out = { n: all.length, sec: Math.round((Date.now() - t0) / 1000), left: Q.length, rides: {}, stalls: {} };
  for (const R of K.all) { const z = R.zone; out.rides[R.id] = at((q) => q[0] > z.x0 && q[0] < z.x1 && q[2] > z.z0 && q[2] < z.z1 && Math.abs(q[1] - R.at.y) < 1.2); }
  for (const c of all) { const g = K.games.near({ x: c[0], y: c[1], z: c[2] }), m = K.manage.near({ x: c[0], y: c[1], z: c[2] }); if (g) out.stalls['משחק ' + (g.id || g.name)] = 1; if (m) out.stalls['דלפק ' + (m.id || m.text)] = 1; }
  return out;
});
ok('נכנסים בשער ומסתובבים בפארק', r.n > 600 && !r.left, `${r.n} נקודות ב-${r.sec} שנ'`);
for (const [id, n] of Object.entries(r.rides)) ok(`מגיעים ברגל אל התור: ${id}`, n > 0, `${n} נקודות`);
ok('מגיעים אל הדוכנים והדלפקים', Object.keys(r.stalls).length >= 4, Object.keys(r.stalls).join(', '));
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
