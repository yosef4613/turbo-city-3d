#!/usr/bin/env node
// הקיצורים שאסור שישנו פיקסל (r4-fast2x): השטח הרחוק הממוין (world/terrain_tiles.js — sortFar), העומק המקדים של הקירות
// (city — prez), והרשת הגדולה של הקניון (shared/view_sort.js). באותו דף ובאותו רגע מציירים פעם איתם ופעם בלעדיהם, ומשווים פיקסל מול פיקסל.
// node tests/perf/gpu/same_look.mjs [--q high]   (‏TC3D_DIST — בנייה אחרת)
// ביקורת: גם מצב "שבור בכוונה" (השטח הרחוק לא מצויר בכלל) חייב להיתפס, אחרת הבדיקה לא בודקת כלום.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const av = process.argv.slice(2), arg = (k, d) => { const i = av.indexOf(k); return i >= 0 ? av[i + 1] : d; };
const Q = arg('--q', 'high');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 640, height: 360 } }), errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await page.goto(server.url + `?test&nomenu&nosave&rstill&rsoft=0&rq=${Q}&tod=12&weather=clear&rweak=1&inner=1&occl=0`);
await page.waitForFunction(() => window.__TC3D && window.__TC3D.state && window.__TC3D.state().render, null, { timeout: 120000 });
await page.waitForTimeout(2500);
const rows = await page.evaluate(async () => {
  const T = window.__TC3D, R = T.api('render'), W = T.api('world'), C = T.api('city'), P = T.api('player'), ren = R.renderer(), gl = ren.getContext(), main = R.scene(), out = [];
  const tick = () => new Promise((r) => setTimeout(r, 0));
  let far = null; main.traverse((o) => { if (o.name === 'terrain_far') far = o; });
  if (!far || !far.onBeforeShadow) return [{ n: 'terrain_far לא נמצא', fail: true }];
  const pick = far.onBeforeRender;
  const grab = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, d = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
  // ציור אחרי ציור באותה משימה: הצל, מפת הסביבה והשמיים מתקדמים בפרוסות — 8 ציורים (שני מחזורי צל) לפני כל צילום
  const shot = (cuts) => { far.onBeforeRender = cuts === 'broken' ? () => far.geometry.setDrawRange(0, 0) : cuts ? pick : far.onBeforeShadow; C.setPrepass(cuts ? 'auto' : false); for (let i = 0; i < 8; i++) T.render(); return grab(); };
  const diff = (a, c) => { let k = 0, m = 0; for (let j = 0; j < a.length; j += 4) { const e = Math.max(Math.abs(a[j] - c[j]), Math.abs(a[j + 1] - c[j + 1]), Math.abs(a[j + 2] - c[j + 2])); if (e > 8) k++; if (e > m) m = e; } return [400 * k / a.length, m]; };
  for (const [name, id, h] of [['הנמל', 'port_containers', 6], ['המרכז', 'city_square', 5], ['הגבעות', 'hills_lookout', 12]]) {
    const p = W.poi(id), y = W.heightAt(p.x, p.z);
    P.teleport(p.x, p.z, 0); T.step(30);
    for (const a of [0, 90, 180, 270]) {
      const r = a * Math.PI / 180;
      R.setCameraOverride({ x: p.x, y: y + h, z: p.z, lx: p.x + Math.cos(r) * 50, ly: y + h - 2, lz: p.z + Math.sin(r) * 50, fov: 60 });
      for (let i = 0; i < 6; i++) { T.render(); await tick(); }
      shot(true);
      const A = shot(true), full = shot(false), A2 = shot(true), br = shot('broken');
      let lum = 0; for (let j = 0; j < A.length; j += 4) lum += A[j];
      out.push({ n: name + ' ' + a + '°', d: diff(A2, full), noise: diff(A, A2), broken: diff(A2, br)[0], lum: lum / (A.length / 4) });
      shot(true); await tick();
    }
  }
  // הקניון מבפנים: הרשת הגדולה הממוינת (shared/view_sort.js) מול כולה
  R.setCameraOverride(null);
  const m = C.mall && C.mall();
  if (!m) { out.push({ n: 'הקניון לא נמצא', fail: true }); return out; }
  const sleep = (ms) => new Promise((z) => setTimeout(z, ms)), dr = m.door();
  if (P.mode() === 'drive') { P.exit(); T.step(40); }
  P.teleport(dr.x - 6, dr.z - 9, 0); T.step(10); Promise.resolve(m.enter()).catch(() => 0);
  for (let i = 0; i < 600 && !m.inside(); i++) { await sleep(50); if (i % 5 === 4) T.step(2); }
  T.step(60); await sleep(1500);
  let mm = null; main.traverse((o) => { if (o.name === 'mall-main') mm = o; });
  if (!m.inside() || !mm || !mm.userData.viewSort) { out.push({ n: 'הקניון: אין רשת ממוינת', fail: true }); return out; }
  const V = mm.userData.viewSort, ms = (k) => { mm.onBeforeRender = k === 'broken' ? () => mm.geometry.setDrawRange(0, 3000) : k ? V.pick : V.all; ren.setRenderTarget(null); ren.clear(); ren.render(main, R.camera()); return grab(); }; // ישירות, בלי עדכון של המשחק: המצלמה והאנשים לא זזים בין צילום לצילום
  for (const [x, z, a] of [[0, 30, 0], [0, 30, 1.6], [0, 30, 3.1], [40, 30, 4.7], [-45, 25, 0.8], [0, 8, 3.1]]) {
    m.walkTo(x, z, a); T.step(30); for (let i = 0; i < 20; i++) T.render(); await sleep(0);
    ms(true); ms(true);
    const A = ms(true), full = ms(false), rg = (ms(true), mm.geometry.drawRange.count / V.orders[0].attr.count), A2 = ms(true), br = ms('broken');
    let lum = 0; for (let j = 0; j < A.length; j += 4) lum += A[j];
    out.push({ n: `הקניון (${x}, ${z}) ${a} — ${(rg * 100).toFixed(0)}% מהרשת`, d: diff(A2, full), noise: diff(A, A2), broken: diff(A2, br)[0], lum: lum / (A.length / 4) });
    ms(true);
  }
  return out;
});
let bad = 0, caught = 0;
for (const r of rows) {
  if (r.fail) { console.log('✗ ' + r.n); bad++; continue; }
  const ok = r.lum > 5 && r.noise[0] < 2 && r.d[0] <= r.noise[0] + 0.01; if (!ok) bad++; if (r.broken > 0.5) caught++;
  console.log(`${ok ? '✓' : '✗'} ${r.n}: ${r.d[0].toFixed(3)}% שונה (הפרש ${r.d[1]}) · רעש ${r.noise[0].toFixed(3)}% (${r.noise[1]}) · שבור בכוונה ${r.broken.toFixed(1)}%`);
}
if (!caught) { console.log('✗ הביקורת: אף מצב שבור לא נתפס'); bad++; } else console.log(`✓ הביקורת תפסה ${caught} מצבים שבורים`);
for (const e of errs) { console.log('✗ שגיאה בקונסול:', e); bad++; }
await b.close(); await server.close();
console.log(bad ? `נכשל: ${bad}` : 'אותה תמונה'); process.exit(bad ? 1 : 0);
