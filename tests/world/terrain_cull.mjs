#!/usr/bin/env node
// השטח שלא נראה לא מצויר (world/terrain_cull.js, ‏medium/high) — ושום דבר לא חסר בתמונה: נסיעה ב-100 קמ"ש, סיבוב איטי (0.8° לפריים)
// וסיבוב חד (7° לפריים), ברחוב, בטיילת, בגבעות ומהאוויר. בכל פריים מציירים את אותו פריים פעמיים, עם הסינון ובלעדיו, ומשווים פיקסלים.
// רץ כמו במשחק (‏realidle: בתנועה רכה ההסתרה מחושבת בפריים אחד מתוך שניים). node tests/world/terrain_cull.mjs   ·   ‏SABOTAGE=1 — מסתיר את האריחים הקרובים, חייב להיכשל
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let fails = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };
const line = (c) => ok(!c.bad.length, `${c.name}: ${c.n} פריימים, עד ${c.worst} פיקסלים שונים מתוך ${320 * 180} · משולשי שטח ${(c.t0 / c.n / 1000).toFixed(0)}k → ${(c.t1 / c.n / 1000).toFixed(0)}k ${JSON.stringify(c.bad.slice(0, 5))}`);
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } }), errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); if (m.text().startsWith('PROG ')) line(JSON.parse(m.text().slice(5))); });
await page.goto(server.url + '?test&realidle&tworker&nomenu&nosave&rstill&rsoft=0&rq=high&rweak=1&tod=12&weather=clear');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const r = await page.evaluate(async (SAB) => {
  const T = window.__TC3D, R = T.api('render'), W = T.api('world'), P = T.api('player'), ren = R.renderer(), gl = ren.getContext(), scene = R.scene(), cam = R.camera(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
  try { T.api('traffic').setDensity(0); T.api('peds').setEnabled(false); } catch { /* */ }
  let ter = null; scene.traverse((o) => { if (o.userData.terrain) ter = o.userData.terrain; });
  const M = []; ter.group.traverse((o) => { if (o.isMesh && o.name !== 'terrain_low') M.push(o); });
  let cp = null; const hook0 = scene.onBeforeRender; scene.onBeforeRender = function (a, b, c, d) { hook0.call(this, a, b, c, d); if (c === cam) cp = [c.matrixWorld.clone(), c.projectionMatrix.clone(), c.matrixWorldInverse.clone()]; };
  const shot = (n) => { // אותו פריים בדיוק, ישר לקנבס, בלי ההוקים של הסצנה
    const hook = scene.onBeforeRender, au = ren.shadowMap.autoUpdate, ac = ren.autoClear, ma = cam.matrixAutoUpdate, mw = cam.matrixWorldAutoUpdate, keep = [cam.matrixWorld.clone(), cam.projectionMatrix.clone(), cam.matrixWorldInverse.clone()];
    scene.onBeforeRender = () => {}; ren.shadowMap.autoUpdate = false; ren.autoClear = true; cam.matrixWorldAutoUpdate = false;
    cam.matrixWorld.copy(cp[0]); cam.projectionMatrix.copy(cp[1]); cam.matrixWorldInverse.copy(cp[2]);
    const after = M.map((m) => m.onAfterRender); n.t = 0; M.forEach((m, i) => { m.onAfterRender = function (r, s, c, g, mt, gr) { after[i].call(this, r, s, c, g, mt, gr); n.t += Math.min(g.index.count, g.drawRange.count) / 3; }; });
    ren.setRenderTarget(null); ren.render(scene, cam);
    M.forEach((m, i) => { m.onAfterRender = after[i]; });
    const b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b);
    scene.onBeforeRender = hook; ren.shadowMap.autoUpdate = au; ren.autoClear = ac; cam.matrixWorldAutoUpdate = mw; cam.matrixAutoUpdate = ma;
    cam.matrixWorld.copy(keep[0]); cam.projectionMatrix.copy(keep[1]); cam.matrixWorldInverse.copy(keep[2]);
    return b;
  };
  const out = [], poi = (n, x, z) => { const p = W.poi(n); return [p.x + x, p.z + z]; };
  const [sx, sz] = poi('city_square', 50, 118), [px, pz] = poi('promenade', -6, 70), [hx, hz] = poi('hills_lookout', -25, 20), [ox, oz] = poi('old_town_market', -35, 123);
  for (const [name, x0, z0, up, yaw0, mode] of [['שדרות, נסיעה', sx, sz, 1.7, 0, 'drive'], ['שדרות, סיבוב איטי', sx, sz, 1.7, 0, 'slow'], ['שדרות, סיבוב חד', sx, sz, 1.7, 0, 'spin'], ['טיילת, סיבוב איטי', px, pz, 3, -0.3, 'slow'], ['טיילת, סיבוב חד', px, pz, 3, 0, 'spin'],
    ['גבעות, סיבוב חד', hx, hz, 30, -2.2, 'spin'], ['גבעות, נסיעה', hx, hz, 4, -2.2, 'drive'], ['עתיקה, סיבוב חד', ox, oz, 1.7, 0, 'spin'], ['אוויר, סיבוב חד', sx, sz, 160, 0, 'spin']]) {
    P.teleport(x0, z0, 0); const pose = (i) => { const a = yaw0 + (mode === 'slow' ? i * 0.014 : mode === 'spin' ? i * 0.122 : 0), d = mode === 'drive' ? i * 0.93 : 0, x = x0 + Math.sin(yaw0) * d, z = z0 - Math.cos(yaw0) * d, y = Math.max(0, W.heightAt(x, z)) + up; return { x, y, z, lx: x + Math.sin(a) * 100, ly: y - (up > 20 ? up * 0.3 : 0), lz: z - Math.cos(a) * 100, fov: 65 }; };
    R.setCameraOverride(pose(0)); for (let i = 0; i < 24; i++) { T.step(1); T.render(); await new Promise((q) => setTimeout(q, 8)); }
    const c = { name, n: 0, worst: 0, bad: [], t1: 0, t0: 0 };
    for (let i = 0; i < 27; i++) {
      R.setCameraOverride(pose(i)); T.render(); await new Promise((q) => setTimeout(q, 0));
      if (mode === 'slow' && i % 3 === 2) continue; // הדגימה נופלת על שני סוגי הפריימים
      const A = {}, B = {}; const vis = M.map((m) => m.visible); ter.setCull(true); if (SAB) M.forEach((m) => { if (m.name !== 'terrain_far') m.visible = false; });
      const a = shot(A); M.forEach((m, k) => { m.visible = vis[k]; }); ter.setCull(false); const b = shot(B); ter.setCull(true);
      let d = 0; for (let p = 0; p < a.length; p += 4) if (Math.abs(a[p] - b[p]) + Math.abs(a[p + 1] - b[p + 1]) + Math.abs(a[p + 2] - b[p + 2]) > 12) d++;
      c.n++; c.t1 += A.t; c.t0 += B.t; if (d > c.worst) c.worst = d; if (d > 2) c.bad.push([i, d]);
    }
    out.push(c); console.log("PROG " + JSON.stringify(c));
  }
  return { out, st: T.statuses(), px: w * h };
}, !!process.env.SABOTAGE);


ok(r.st.render === 'ok' && r.st.world === 'ok', 'המערכות תקינות'); ok(!errs.length, 'אין שגיאות ' + errs.slice(0, 3).join(' | '));
await browser.close(); console.log(fails ? `${fails} נכשלו` : 'הכול עבר'); process.exit(fails ? 1 : 0);
