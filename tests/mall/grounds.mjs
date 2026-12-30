// הפיתוח סביב הקניון (src/shared/mall_grounds.js, city/mall/grounds.js): שביל פנוי מהרחוב לכל דלת, שום דבר לא על כביש, ולא על
// המקומות של המשימות והמוניות; הדלת והשלט נראים מהרחוב.
//   TC3D_DIST=<build> node tests/mall/grounds.mjs
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const server = await serve(process.env.TC3D_DIST || 'dist', 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.setDefaultTimeout(240000);
let bad = 0; const errs = [], ok = (t, c, x = '') => { console.log((c ? '✓ ' : '✗ ') + t + (x ? ' — ' + x : '')); if (!c) bad++; };
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (/הפיתוח סביב|העצים סביב/.test(m.text())) errs.push(m.text()); });
await p.goto(server.url + '?test&nosave&nomenu&rq=low&quality=low&tod=12');
await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
const r = await p.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'), C = T.api('city'), M = C.mall(); T.api('traffic').setDensity(0); if (P.mode() === 'drive') { P.exit(); T.step(30); }
  const sides = M.grounds(), out = { sides: [], boxes: 0, onRoad: [], keep: [] };
  const keep = [[2268, 1169, 3], [2281, 1172, 2.5], [2260.1, 1142.8, 4], [2278.1, 1154.8, 1.2]], seen = new Set();
  for (const s of sides) for (let u = -70; u <= 70; u += 8) for (const q of C.collidersNear(s.x + s.ux * u + s.nx * 15, s.z + s.uz * u + s.nz * 15, 20)) {
    if (!String(q.id).startsWith('mallg:') || seen.has(q.id + ':' + q.minX)) continue; seen.add(q.id + ':' + q.minX); out.boxes++;
    for (const [x, z] of [[q.minX, q.minZ], [q.maxX, q.minZ], [q.maxX, q.maxZ], [q.minX, q.maxZ]]) { const o = Math.max(...sides.map((t) => (x - t.x) * t.nx + (z - t.z) * t.nz - t.depth)); if (o > 0) out.onRoad.push([Math.round(x), Math.round(z), +o.toFixed(1)]); }
    for (const [x, z, R] of keep) if (Math.hypot(Math.max(q.minX - x, 0, x - q.maxX), Math.max(q.minZ - z, 0, z - q.maxZ)) < R) out.keep.push([q.id, x, z]);
  }
  for (const g of M.gates()) {
    const s = sides.find((q) => q.nx * g.out[0] + q.nz * g.out[1] > 0.9), res = { id: s.id, walks: [] };
    for (const a of [-2.4, 0, 2.4]) { // שלושה קווים לאורך השביל: מהמדרכה עד מול הדלת
      let h = Math.atan2(-g.out[0], g.out[1]); if (h < 0) h += Math.PI * 2;
      P.teleport(g.x + g.out[0] * (s.depth - 1) - g.out[1] * a, g.z + g.out[1] * (s.depth - 1) + g.out[0] * a, h); T.stepOnly(10);
      T.input.hold('up'); let n = 0, d = 99; const f = () => { const q = P.position(); return (q.x - g.x) * g.out[0] + (q.z - g.z) * g.out[1]; };
      for (; n < 1500 && (d = f()) > 2.6; n += 5) T.stepOnly(5); T.input.release('up'); T.stepOnly(3); res.walks.push(+d.toFixed(1));
    }
    out.sides.push(res);
  }
  return out;
});
ok('ארבעה צדדים, ובכל אחד שביל פנוי מהמדרכה לדלת (שלושה קווים)', r.sides.length === 4 && r.sides.every((s) => s.walks.every((d) => d <= 2.7)), JSON.stringify(r.sides));
ok('יש ערוגות, עמודים ושילוט עם התנגשות', r.boxes > 50, String(r.boxes));
ok('שום דבר לא על הכביש או על המדרכה (הכול בתוך מגרש הקניון)', r.onRoad.length === 0, JSON.stringify(r.onRoad.slice(0, 5)));
ok('המקומות של המשימות, נקודת הקניון ועמוד המוניות פנויים', r.keep.length === 0, JSON.stringify(r.keep.slice(0, 5)));
ok('אין שגיאות', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close(); console.log(bad ? `✗ ${bad} נכשלו` : '✓ הכול עבר'); process.exit(bad ? 1 : 0);
