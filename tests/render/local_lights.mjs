#!/usr/bin/env node
// הדילוג על אורות מקומיים כבויים (render/shadows.js, ‏patchLocal): אותה תמונה עם ובלי (‏?lskip=0), מכבוי ועד אור מלא, בלי קפיצה ברגע
// ההדלקה, ובלי אף תוכנית חדשה. לילה; חמשת האורות של המשחק מוצבים ליד המצלמה.  node tests/render/local_lights.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };
const K = [0, 0.001, 0.02, 0.3, 1, 0];
for (const Q of ['high', 'low']) {
  const R = {}, errs = [];
  for (const [n, x] of [['new', ''], ['old', '&lskip=0'], ['old2', '&lskip=0']]) {
    const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
    page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
    await page.goto(server.url + `?test&nosave&nomenu&seed=7&rq=${Q}&quality=${Q}&rstill&rweak=1&rsoft=0&weather=clear&tod=22${x}`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
    R[n] = await page.evaluate(async (K) => {
      const T = window.__TC3D, A = T.api('render'), P = T.api('player'), W = T.api('world'), ren = A.renderer(), gl = ren.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      T.api('traffic').setDensity(0); T.api('peds').setEnabled(false); P.teleport(1335, 1835, 0); T.step(3); const y = W.heightAt(1335, 1832) + 8;
      A.setCameraOverride({ x: 1335, y, z: 1832, lx: 1400, ly: y - 8, lz: 1900, fov: 62 }); for (let i = 0; i < 30; i++) { T.step(1); T.render(); await new Promise((z) => setTimeout(z, 10)); }
      const L = []; A.scene().traverse((o) => { if (o.isPointLight || o.isSpotLight) L.push(o); });
      // בתוך הציור, אחרי שהמערכות קבעו את העוצמות שלהן לפריים (police/fx, traffic/fire מאפסות אותן)
      let kk = 0; const S = A.scene(), hook = S.onBeforeRender; S.onBeforeRender = function (a, b, c, d) { hook.call(this, a, b, c, d); if (c === A.camera()) put(kk); };
      const set = (k) => { kk = k; };
      const put = (k) => L.forEach((o, i) => { o.color.setHex(0xffe0b0); o.intensity = k * (o.isSpotLight ? 900 : 300); o.distance = 45; o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; o.matrixWorld.setPosition(1349 + i * 7, y - 3, 1848 + i * 5); if (o.target) { o.target.matrixAutoUpdate = o.target.matrixWorldAutoUpdate = false; o.target.matrixWorld.setPosition(1400, y - 10, 1900); } for (let p = o; p; p = p.parent) p.visible = true; });
      set(0); T.render(); T.render(); const p0 = ren.info.programs.length, out = [];
      for (const k of K) { set(k); T.render(); const b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); out.push(btoa(s)); }
      return { out, lights: L.length, programs: ren.info.programs.length - p0 };
    }, K);
    R[n].im = R[n].out.map((s) => Buffer.from(s, 'base64')); await page.close();
  }
  const diff = (a, b, t) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > t) n++; return (n * 400) / a.length; };
  ok(R.new.lights === 5, `${Q}: ${R.new.lights} אורות מקומיים בסצנה`);
  K.forEach((k, i) => { const d = diff(R.new.im[i], R.old.im[i], 3), z = diff(R.old.im[i], R.old2.im[i], 3); ok(d <= z + 0.15, `${Q}, עוצמה ${k}: ${d.toFixed(3)}% פיקסלים שונים מהשיטה הקודמת (רעש ${z.toFixed(3)}%)`); });
  ok(diff(R.new.im[0], R.new.im[4], 3) > 3, `${Q}: האורות באמת מאירים (${diff(R.new.im[0], R.new.im[4], 3).toFixed(1)}% מהתמונה)`);
  const j = diff(R.new.im[0], R.new.im[1], 3), j0 = diff(R.old.im[0], R.old.im[1], 3); ok(j <= j0 + 0.15, `${Q}: אין קפיצה בהדלקה (${j.toFixed(3)}%, קודם ${j0.toFixed(3)}%)`);
  ok(R.new.programs === 0, `${Q}: אף תוכנית חדשה בהדלקה ובכיבוי`);
  ok(!errs.length, `${Q}: אין שגיאות ` + errs.slice(0, 3).join(' | '));
}
await browser.close(); console.log(fails ? `${fails} נכשלו` : 'הכול עבר'); process.exit(fails ? 1 : 0);
