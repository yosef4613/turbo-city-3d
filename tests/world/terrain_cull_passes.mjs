#!/usr/bin/env node
// הסינון של השטח (world/terrain_cull.js) לא נוגע בצל ובהשתקפות, ולא במבט מגובה: הפריים המלא של המשחק (צל, השתקפות, סצנה, עיבוד)
// עם הסינון ובלעדיו, מול הרעש של שני פריימים זהים. שמש נמוכה בגבעות (צל של השטח), הים בטיילת, מסוק ב-220 ו-400 מ', ומלמעלה ישר למטה.
// node tests/world/terrain_cull_passes.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };
const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await page.goto(server.url + '?test&nomenu&nosave&rstill&rsoft=0&rq=high&rweak=1&weather=clear&tod=17');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const r = await page.evaluate(async () => {
  const T = window.__TC3D, R = T.api('render'), W = T.api('world'), P = T.api('player'), ren = R.renderer(), gl = ren.getContext(), scene = R.scene(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
  try { T.api('traffic').setDensity(0); T.api('peds').setEnabled(false); } catch { /* */ }
  let ter = null; scene.traverse((o) => { if (o.userData.terrain) ter = o.userData.terrain; });
  const px = () => { T.render(); const b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  const four = (on) => { ter.setCull(on); T.render(); T.render(); T.render(); return px(); }; // ארבעה: כל שכבות הצל וההשתקפות התחדשו
  const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++; return n / (w * h); };
  const out = [], hl = W.poi('hills_lookout'), pr = W.poi('promenade'), cs = W.poi('city_square');
  for (const [name, p, up, dx, dz, down, tod] of [['גבעות, שמש נמוכה (צל)', hl, 30, -90, 60, 25, 17.2], ['גבעות, גובה אדם', hl, 2, 80, 60, 4, 17.2], ['טיילת מול הים (השתקפות)', pr, 5, -100, 10, 3, 17], ['מסוק 220 מ׳', cs, 220, 80, 60, 60, 12], ['מסוק 400 מ׳', cs, 400, -80, 60, 90, 12], ['מלמעלה ישר למטה', cs, 600, 0.5, 0.5, 600, 12]]) {
    T.setTime(tod); P.teleport(p.x, p.z, 0); const y = Math.max(0, W.heightAt(p.x, p.z)) + up;
    R.setCameraOverride({ x: p.x, y, z: p.z, lx: p.x + dx, ly: y - down, lz: p.z + dz, fov: 62 }); for (let i = 0; i < 30; i++) { T.step(1); T.render(); await new Promise((q) => setTimeout(q, 8)); }
    // לסירוגין: הצמחייה זזה והעננים נאפים גם בלי צעדים, ולכן משווים לפריים שלפני ולפריים שאחרי
    const A = four(true), B = four(false), C = four(true), D = four(false), noise = Math.max(diff(A, C), diff(B, D)), d = Math.min(diff(A, B), diff(B, C), diff(C, D));
    out.push({ name, d: d * 100, noise: noise * 100, refl: R.waterSeen() });
  }
  return { out, st: T.statuses() };
});
for (const c of r.out) ok(c.d <= c.noise + 0.05, `${c.name}: ${c.d.toFixed(3)}% פיקסלים שונים (רעש ${c.noise.toFixed(3)}%)${c.refl ? ' · עם השתקפות' : ''}`);
ok(r.out[2].refl, 'בטיילת ההשתקפות באמת מצוירת'); ok(r.st.render === 'ok' && r.st.world === 'ok', 'המערכות תקינות'); ok(!errs.length, 'אין שגיאות ' + errs.slice(0, 3).join(' | '));
await browser.close(); console.log(fails ? `${fails} נכשלו` : 'הכול עבר'); process.exit(fails ? 1 : 0);
