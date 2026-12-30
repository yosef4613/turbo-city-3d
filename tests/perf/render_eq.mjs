// השוואה בין שתי בניות באותם צעדים: צל המגע (מופעים), שכבות הצל של כל מטיל, וערכי העותקים של החומרים מול המקור
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const [A, B, Q = 'low'] = process.argv.slice(2);
async function run(dir) {
  const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const srv = await serve(dir, 0), page = await br.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(600000);
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${srv.url}?test&rstill&nomenu&nosave&rq=${Q}&tod=15&seed=3`); await page.waitForFunction(() => document.body.dataset.state === 'ready');
  const out = await page.evaluate(() => {
    const T = window.__TC3D, X = (i) => T.api(i), P = X('player'), V = X('vehicles'), W = X('world'), C = X('city'), R = X('render'), sc = R.scene ? (typeof R.scene === 'function' ? R.scene() : R.scene) : null, res = [];
    const p0 = P.position(), vid = V.nearest(p0.x, p0.z, 300); const v = V.get(vid); P.teleport(v.x + 1.2, v.z, v.heading); T.step(5); P.enter(vid); T.step(200);
    const ids = ['city_square', 'old_town_market', 'mall', 'hospital'].map((i) => W.poi(i)).filter(Boolean); let pts = [];
    for (let i = 0; i + 1 < ids.length; i++) for (const p of C.route({ x: ids[i].x, z: ids[i].z }, { x: ids[i + 1].x, z: ids[i + 1].z }) || []) pts.push(p);
    const cm = sc.getObjectByName('tc-contact');
    for (let k = 0; k < 60; k++) {
      const a = pts[Math.floor(k * (pts.length - 2) / 60)], b = pts[Math.floor(k * (pts.length - 2) / 60) + 1];
      V.teleport(P.vehicle() || vid, { x: a[0], z: a[1], heading: Math.atan2(b[0] - a[0], -(b[1] - a[1])) }); T.step(7); T.render();
      const m = {}; sc.traverse((o) => { if (o.castShadow && o.userData.tcShadowMask && o.visible) { const pa = []; for (let q = o; q; q = q.parent) pa.push(q.name || q.type + (q.parent ? q.parent.children.indexOf(q) : '')); const key = pa.slice(0, 5).join('<'); m[key] = (m[key] || '') + (o.layers.mask >>> 0).toString(16) + (o.isInstancedMesh ? 'i' : '') + ','; } });
      res.push({ n: cm ? cm.count : 0, M: cm ? Array.from(cm.instanceMatrix.array.slice(0, cm.count * 16)) : [], F: cm ? Array.from(cm.geometry.attributes.iFx.array.slice(0, cm.count * 4)) : [], m, st: R.stats ? R.stats().shadowCasters : null });
    }
    return res;
  });
  await br.close(); return { out, errs };
}
const [a, b] = [await run(A), await run(B)];
let cd = 0, mx = 0, tot = 0, md = 0, mt = 0; const ex = [];
a.out.forEach((x, i) => { const y = b.out[i]; tot += x.n; if (x.n !== y.n) cd++; else { x.M.forEach((q, j) => { mx = Math.max(mx, Math.abs(q - y.M[j])); }); x.F.forEach((q, j) => { mx = Math.max(mx, Math.abs(q - y.F[j])); }); }
  for (const k of new Set([...Object.keys(x.m), ...Object.keys(y.m)])) { mt++; if (x.m[k] !== y.m[k]) { md++; if (ex.length < 12) ex.push([i, k, x.m[k], y.m[k]]); } } });
console.log(`צל מגע: ${tot} מופעים, מספר שונה ב-${cd} נקודות, הפרש מרבי ${mx} | מטילים: ${mt} קבוצות, שונות ${md}`, a.errs, b.errs, JSON.stringify(a.out.at(-1).st), JSON.stringify(b.out.at(-1).st)); for (const e of ex) console.log(' ', JSON.stringify(e).slice(0, 300));
process.exit(0);
