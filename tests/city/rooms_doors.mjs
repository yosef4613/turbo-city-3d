#!/usr/bin/env node
// הכניסות מבחוץ של המבנים הציבוריים (r4-inside-civic): אפשר להגיע ברגל לכל דלת ולחצות את הסף, המשקופים עוצרים,
// הכנפיים נפתחות ונסגרות, ואין שגיאות. צריך dist בנוי (או TC3D_DIST).
//   node tests/city/rooms_doors.mjs [--shots <dir>] [--tod 12] [--ids radio_station,archive]  (אפשר להריץ שני חלקים במקביל)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SHOTS = arg('--shots', ''), TOD = arg('--tod', '12');
let fails = 0;
const ok = (name, cond, info = '') => { if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' || /הכניס/.test(m.text())) errs.push(m.text()); });
await page.goto(`${server.url}?test&nosave&nomenu&quality=low&tod=${TOD}`);
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player');
  T.api('traffic').setDensity(0);
  if (P.mode() === 'drive') P.exit(); T.step(60);
  // הליכה קדימה מנקודה בכיוון נתון; מחזיר את המרחק הכי קטן (החוצה) מהסף
  window.__walk = (d, a, from, n) => {
    const [ox, oz] = d.out, ux = -oz, uz = ox;
    P.teleport(d.at[0] + ox * from + ux * a, d.at[1] + oz * from + uz * a, Math.atan2(-ox, oz)); T.step(5);
    let min = 1e9, crossed = null;
    for (let i = 0; i < n; i++) { // stepOnly — בלי לצייר כל צעד (הציור בתוכנה איטי, ואין בו צורך כאן)
      T.input.hold('up'); T.stepOnly(1);
      const p = P.position(), o = (p.x - d.at[0]) * ox + (p.z - d.at[1]) * oz, s = (p.x - d.at[0]) * ux + (p.z - d.at[1]) * uz;
      if (o < min) min = o; if (o <= 0 && !crossed) crossed = { s, y: p.y };
    }
    T.input.clear(); T.step(3);
    return { min: +min.toFixed(2), crossed, mode: P.mode() };
  };
});
const built = await page.evaluate(() => window.__TC3D.api('city').civicDoors().ids), only = arg('--ids', '');
const ids = only ? only.split(',') : built;
ok('חמש כניסות נבנו', built.length === 5, built.join(', '));
for (const id of ids) {
  const r = await page.evaluate((id) => {
    const T = window.__TC3D, E = T.api('city').civicDoors().get(id), d = E.door;
    const has = T.api('city').rooms().places().some((p) => p.id === E.room), jamb = window.__walk(d, d.halfW + 0.3, 3, 100), mid = has ? null : window.__walk(d, 0, 3, 100);
    E.setOpen(1); const o1 = E.open(); T.step(2); const vis = E.group.visible; E.setOpen(0);
    return { mid, jamb, o1, o0: E.open(), vis, y: d.y, halfW: d.halfW };
  }, id);
  // למבנה שיש לו פנים: הכניסה בהליכה נבדקת ב-tests/city/rooms.mjs (חציית הסף מכניסה פנימה)
  if (r.mid) ok(`${id}: הולכים ישר וחוצים את הסף`, r.mid.mode === 'foot' && r.mid.crossed && Math.abs(r.mid.crossed.s) < r.halfW, JSON.stringify(r.mid));
  ok(`${id}: לא עוברים דרך הקיר`, !(r.mid && r.mid.min < -2.2) && !(r.jamb.crossed && Math.abs(r.jamb.crossed.s) > r.halfW + 0.1), `אמצע ${r.mid ? r.mid.min : 'פנים'}, משקוף ${JSON.stringify(r.jamb)}`);
  ok(`${id}: הכנפיים נראות, נפתחות ונסגרות`, r.vis && r.o1 === 1 && r.o0 === 0);
  if (SHOTS) {
    await page.evaluate((id) => {
      const T = window.__TC3D, E = T.api('city').civicDoors().get(id), d = E.door, [x, z] = d.at, [nx, nz] = d.out, f = { stadium: 15, science_museum: 15, archive: 8 }[id] || 9;
      T.api('player').teleport(x + nx * 25, z + nz * 25, 0); E.setOpen(0.7);
      T.api('render').setCameraOverride({ x: x + nx * f + nz * f * 0.3, y: d.y + 2.2, z: z + nz * f - nx * f * 0.3, lx: x, ly: d.y + 2.3, lz: z, fov: 58 }); T.step(10); T.step(2);
    }, id);
    await page.screenshot({ path: path.join(SHOTS, `door_${id}_${TOD}.png`) });
    await page.evaluate((id) => { const T = window.__TC3D; T.api('render').setCameraOverride(null); T.api('city').civicDoors().get(id).setOpen(0); }, id);
  }
}
ok('בלי שגיאות', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `נכשלו ${fails}` : 'הכול עבר');
process.exit(fails ? 1 : 0);
