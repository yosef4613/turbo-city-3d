#!/usr/bin/env node
// הסתרת אריחים (city/occlusion.js, ב-high) לא מעלימה בניינים: נסיעה מהירה וסיבובי מצלמה במרכז העסקים, בעיר העתיקה ובנמל. בכל כמה
// פריימים מציירים את אותו פריים פעמיים למאגר קטן — כמו שהוא, ועם כל האריחים המוסתרים מוצגים — ומשווים. ‏TC3D_DIST — בנייה אחרת.
// node tests/perf/gpu/occl_check.mjs [--q high|low] [--real]
// ‎--real — כמו במשחק: בתנועה ההסתרה מחושבת בפריים אחד מתוך שניים עם שוליים (city lodDue); הדגימה נופלת על שני סוגי הפריימים
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const Q = process.argv.includes('--q') ? process.argv[process.argv.indexOf('--q') + 1] : 'high', REAL = process.argv.includes('--real');
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await page.goto(server.url + '?test&nomenu&nosave&rstill&rsoft=0&rq=' + Q + '&rweak=1&tod=12&weather=clear' + (REAL ? '&realidle' : ''));
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const { out: r, self } = await page.evaluate(async (EVERY) => {
  const T = window.__TC3D, R = T.api('render'), W = T.api('world'), C = T.api('city'), P = T.api('player');
  const ren = R.renderer(), gl = ren.getContext(), scene = R.scene(), cam = R.camera();
  const w = 320, h = 180;
  const probe = scene.children.find((o) => o.name === 'city');
  const tiles = []; probe.traverse((o) => { if (/^city-(walls|ground|detail|prez)-/.test(o.name)) tiles.push(o); });
  const buf = () => new Uint8Array(w * h * 4);
  // ציור ישר לקנבס, בלי הווים של הסצנה (הם היו מעדכנים את מצב ההסתרה) ובלי צל חדש
  const shot = () => {
    const hook = scene.onBeforeRender, au = ren.shadowMap.autoUpdate, ac = ren.autoClear;
    scene.onBeforeRender = () => {}; ren.shadowMap.autoUpdate = false; ren.autoClear = true;
    ren.setRenderTarget(null); ren.render(scene, cam);
    const b = buf(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b);
    scene.onBeforeRender = hook; ren.shadowMap.autoUpdate = au; ren.autoClear = ac;
    return b;
  };
  const diff = (a, b) => { let d = 0; for (let p = 0; p < a.length; p += 4) if (Math.abs(a[p] - b[p]) + Math.abs(a[p + 1] - b[p + 1]) + Math.abs(a[p + 2] - b[p + 2]) > 36) d++; return d / (w * h); };
  const out = [];
  const go = async (poi, steps, steer) => {
    const q = W.poi(poi); const n = C.nearestRoad(q.x, q.z, 400);
    P.teleport(n.x, n.z, n.heading || 0); T.step(30);
    let worst = 0, sum = 0, k = 0, hid = 0;
    T.input.hold('up');
    for (let i = 0; i < steps; i++) {
      if (steer && i % 60 === 0) { T.input.release('left'); T.input.release('right'); T.input.hold((i / 60) % 2 ? 'left' : 'right'); }
      T.step(2); await new Promise((s) => setTimeout(s, 0));
      if (i % EVERY) continue;
      tiles.length = 0; probe.traverse((o) => { if (/^city-(walls|ground|detail|prez)-/.test(o.name)) tiles.push(o); });
      const off = tiles.filter((o) => !(o.layers.mask & 1) && o.visible);
      hid += off.length; k++;
      if (!off.length) continue;
      const a = shot(); for (const o of off) o.layers.enable(0);
      const b = shot(); for (const o of off) o.layers.disable(0);
      const s = diff(a, b); worst = Math.max(worst, s); sum += s;
    }
    T.input.clear();
    out.push({ poi, worst: worst * 100, avg: (sum / k) * 100, hidden: hid / k });
  };
  await go('city_square', 70, false);
  await go('city_square', 70, true);
  await go('old_town_market', 70, true);
  await go('port_containers', 50, false);
  // הבדיקה עצמה תופסת אריח חסר: מסתירים את כל הקירות שרואים — חייב להיות הבדל גדול
  const a = shot(), walls = tiles.filter((o) => /^city-walls/.test(o.name) && (o.layers.mask & 1));
  for (const o of walls) o.layers.disable(0);
  const self = diff(a, shot());
  for (const o of walls) o.layers.enable(0);
  return { out, self };
}, REAL ? 5 : 6);
let bad = 0;
for (const x of r) { const ok = x.worst < 0.35; if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${x.poi}: בפריים הגרוע ${x.worst.toFixed(2)}% פיקסלים שונים, ממוצע ${x.avg.toFixed(3)}% · ${x.hidden.toFixed(1)} רשתות מוסתרות בממוצע`); }
const any = r.some((x) => x.hidden > 1); if (!any) bad++;
console.log(`${any ? '✓' : '✗'} ההסתרה עובדת`);
if (self < 0.05) { bad++; } console.log(`${self < 0.05 ? '✗' : '✓'} הבדיקה תופסת אריח חסר (${(self * 100).toFixed(0)}% פיקסלים כשמסתירים קירות שרואים)`);
if (errs.length) { bad++; console.log('✗ שגיאות:', errs.slice(0, 3).join(' | ')); }
await browser.close(); await server.close();
process.exit(bad ? 1 : 0);
