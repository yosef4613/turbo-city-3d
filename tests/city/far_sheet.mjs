#!/usr/bin/env node
// האריחים הרחוקים בקריאה אחת (city/far_sheet.js), ב-low וב-high (שם גם הצל וההשתקפות במים, r4-fast2x): אותה תמונה בדיוק כמו אריח־אריח. טיסה, נסיעה וסיבובי מצלמה מעל כל העיר —
// בכל עצירה מציירים את אותו פריים פעמיים, עם הרשתות המאוחדות ובלעדיהן, ומשווים פיקסל־פיקסל (מול כל אריח לבדו, בלי זוגות: זוג מצייר את שני האריחים ברמה של הקרוב מביניהם). וגם: כמה קריאות זה חסך.
// ב-high גם: הסתרת הבניינים (occlusion) דלוקה וכבויה — אותה תמונה, כולל ההשתקפות בים (הוסתר מהמצלמה, עדיין משתקף).
// TC3D_DIST=<בנייה> node tests/city/far_sheet.mjs [low|high]   ·   ‏SABOTAGE=sheet — מסתיר את רשת הקירות: הבדיקה חייבת להיכשל
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };
for (const Q of process.argv[2] ? [process.argv[2]] : ['low', 'high']) {
const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await page.goto(server.url + '?test&nosave&nomenu&seed=7&rq=' + Q + '&quality=' + Q + '&rstill&rweak=1&tod=12');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
const r = await page.evaluate(async ([Q, SAB]) => {
  const T = window.__TC3D, P = T.api('player'), W = T.api('world'), R = T.api('render'), ren = R.renderer(), gl = ren.getContext(), nap = (m) => new Promise((q) => setTimeout(q, m));
  const city = R.scene().children.find((o) => o.name === 'city'), FS = city.userData.farSheet; if (!FS) return { none: true };
  try { T.api('traffic').setDensity(0); T.api('peds').setEnabled(false); } catch { /* */ }
  if (SAB) { const S = R.scene(), prev = S.onBeforeRender; S.onBeforeRender = function (r, s, c, t) { prev.call(this, r, s, c, t); const m = city.children.find((o) => o.name === 'city-walls-sheet'); if (m) m.visible = false; }; }
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = () => { T.render(); const b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return [b, R.stats().calls]; };
  const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 12 || Math.abs(a[i + 1] - b[i + 1]) > 12 || Math.abs(a[i + 2] - b[i + 2]) > 12) n++; return n / (a.length / 4); };
  // [x, z, גובה] — רחוב, גגות ואוויר; בכל אחת מצלמה שמסתובבת בצעדים לא שווים (אריחים נכנסים, יוצאים ומשנים רמה)
  const path = [[2004, 1690, 2], [2030, 1500, 60], [2100, 1300, 180], [2700, 1100, 220], [3320, 870, 90], [3427, 572, 30], [2600, 1700, 320], [1900, 2300, 140], [1335, 1832, 40], [1300, 1955, 2], [1150, 2300, 260], [1400, 2800, 70], [1900, 3500, 180], [2300, 3300, 12], [2800, 2600, 480], [1000, 1240, 25]];
  // high: פחות נקודות (פריים איטי בתוכנה), ומול המים — הטיילת, הנמל והמזח
  if (Q === 'high') path.splice(0, 99, [2004, 1690, 2], [2100, 1300, 180], [3427, 572, 30], [1335, 1832, 40], [1300, 1955, 2], [905, 1050, 3], [1150, 2300, 260], [1000, 1240, 25]);
  const OC = city.userData.occl, turns = Q === 'high' ? [0, 1, 3, 5] : [0, 1, 2, 3, 4, 5, 6];
  const out = { o: 0, obad: [], refl: 0, n: 0, bad: [], noise: 0, c1: 0, c0: 0, worst: 0 };
  let yaw = 0.3;
  for (const [x, z, a] of path) {
    P.cameraCut(null, { jump: true }); P.teleport(x, z + 3, 0); T.step(3);
    const y = Math.max(0, W.heightAt(x, z)) + a;
    for (const k of turns) {
      yaw += [0.35, 0.9, 0.12, 1.7, 0.5, 2.6, 0.25][k]; const d = 200;
      P.cameraCut({ x: x + k * 6, y, z: z - k * 9, lx: x + k * 6 + Math.sin(yaw) * d, ly: y - (a > 20 ? a * 0.55 : 0), lz: z - k * 9 - Math.cos(yaw) * d, fov: 62, duration: 1e9, then: 'hold' });
      T.step(2); T.render(); if (!k) { for (let i = 0; i < 40 && T.loopStats().pending; i++) { await nap(10); T.render(); } }
      let [A, ca] = px(), A2 = px()[0]; for (let i = 0; i < 25 && diff(A, A2) > 0.0005; i++) { await nap(15); T.step(1); [A, ca] = px(); A2 = px()[0]; } // עד שהתמונה יציבה (חשיפה, דברים שנטענים)
      FS.reset(); const [F] = px(); FS.set(false, false); // F — רשת טרייה: חייבת להיות זהה. A — הרשת כמו במשחק: מותר לה פרט רחוק נוסף (אריח שהתרחק ועוד לא נבנה מחדש)
      const [B, cb] = px(); FS.set(true); T.render();
      const noise = diff(A, A2), q = diff(F, B), g = diff(A, B); out.game = Math.max(out.game || 0, g); out.n++; out.c1 += ca; out.c0 += cb; out.noise = Math.max(out.noise, noise); out.worst = Math.max(out.worst, q);
      if (Q === 'high') { if (R.waterSeen()) out.refl++; FS.set(false, false); OC.set(false); const [C] = px(); OC.set(true); const [B2] = px(), o = Math.min(diff(C, B), diff(C, B2)); FS.set(true); // הצמחייה זזה והעננים נאפים גם בזמן הבדיקה: משווים לפני ואחרי
      out.o = Math.max(out.o, o); if (o > noise + 0.004) out.obad.push([x, z, a, k, +(o * 100).toFixed(2)]); T.render(); }
      if (q > noise + 0.004) out.bad.push([x, z, a, k, +(q * 100).toFixed(2)]);
    }
    await nap(5);
  }
  out.stats = FS.stats(); return out;
}, [Q, process.env.SABOTAGE || '']);
console.log('— ' + Q);
ok(!r.none, 'הרשתות המאוחדות נבנו');
if (!r.none) {
  ok(!r.bad.length, `${r.n} תמונות זהות עם הרשתות ובלעדיהן (הכי הרבה פיקסלים שונים: ${(r.worst * 100).toFixed(3)}%, רעש ${(r.noise * 100).toFixed(3)}%) ${JSON.stringify(r.bad.slice(0, 6))}`);
  ok(r.game < 0.04, `הרשת כמו שהיא במשחק: עד ${(r.game * 100).toFixed(2)}% פיקסלים שונים (פרטים רחוקים)`);
  ok(r.c1 < r.c0, `קריאות ציור בממוצע: ${(r.c0 / r.n).toFixed(1)} → ${(r.c1 / r.n).toFixed(1)}`);
  console.log('  ' + JSON.stringify(r.stats));
}
if (!r.none && Q === 'high') ok(!r.obad.length && r.refl > 3, `הסתרת הבניינים לא משנה את התמונה, גם בהשתקפות (${r.refl} תמונות עם מים; עד ${(r.o * 100).toFixed(3)}%) ${JSON.stringify(r.obad.slice(0, 6))}`);
ok(!errs.length, 'אין שגיאות ' + errs.slice(0, 3).join(' | '));
await page.close();
}
await browser.close(); console.log(fails ? `${fails} נכשלו` : 'הכול עבר'); process.exit(fails ? 1 : 0);
