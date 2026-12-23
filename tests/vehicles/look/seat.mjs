#!/usr/bin/env node
// צילומי תא הנהג באולם התצוגה: מכיסא הנהג (העין של seat() ב-vehicles/index.js, FOV ו-near כמו במצלמת "hood" במשחק),
// ומבחוץ דרך הזכוכית — לכמה דגמים מייצגים, ב-low/high, ביום ובלילה.
// node tests/vehicles/look/seat.mjs [--out <dir>] [--m sedan,taxi] [--t 12,22] [--q low,high] [--p f,d,r,b,l,x,w,t] [--w 1280 --h 720] [--sheet]
//   זוויות: f קדימה · d ההגה והשעונים · r ימינה · b אחורה · l הדלת · u התקרה · x החלון מבחוץ · w השמשה מבחוץ · g מבט מהמשחק כמו שהוא
//   ‎--back <מ'> — הזזת העין אחורה (המצלמה במשחק) · ‏TC3D_DIST — תיקיית הבנייה (ברירת מחדל dist)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
import { mkInfo } from '../../../src/systems/vehicles/specs.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : d);
const OUT = path.resolve(arg('out', '/tmp/tc3d-seat'));
const W = +arg('w', 1280), H = +arg('h', 720), BACK = +arg('back', 0);
const list = (k, d) => arg(k, d).split(',');
const MODELS = list('m', 'sedan,taxi,police,suv,sport,luxury,truck,bus,jeepopen');
const TODS = list('t', '12,22').map(Number), QS = list('q', 'low,high'), PS = list('p', 'f,d,r,b,l,x,w');
const POV = {
  g: { near: +arg('near', 0.12) }, f: { near: 0.1, back: BACK }, d: { near: 0.1, back: BACK, yaw: -0.12, pitch: -0.5, fov: 62 }, r: { near: 0.1, back: BACK, yaw: -1.15, pitch: -0.32 },
  b: { near: 0.1, back: BACK - 0.35, dx: 0.25, yaw: -2.75, pitch: -0.3 }, l: { near: 0.1, back: BACK, dx: 0.12, yaw: 1.05, pitch: -0.5 },
  u: { near: 0.1, back: BACK, yaw: -0.4, pitch: 0.45 },
};
fs.mkdirSync(OUT, { recursive: true });
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
let n = 0;
for (const q of QS) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${server.url}/showroom.html?ui=0&still=1&q=${q}&m=${MODELS[0]}&t=${TODS[0]}`);
  const bad = new Promise((_, no) => page.once('pageerror', (e) => no(new Error('שגיאה בטעינת האולם: ' + e)))); // נכשלים מיד, לא אחרי שתי דקות
  bad.catch(() => {});
  await Promise.race([bad, page.waitForFunction(() => window.__showroomReady === true, null, { timeout: 120000 })]);
  for (const m of MODELS) {
    const info = mkInfo(m), L = info.len, bl = info.d.belt;
    for (const t of TODS) for (const p of PS) {
      const o = { m, t, frames: 3 };
      // המחוונים חיים: 87 קמ"ש, 3,400 סל"ד, פנייה קלה ימינה (cockpit.js)
      if (POV[p]) o.pov = { kmh: 87, rpm: 3400, steer: 0.05, ...POV[p] };
      else {
        o.pov = null;
        const zs = info.kind === 'truck' || info.kind === 'bus' ? -L / 2 + 1.1 : -L * 0.02;
        o.cam = p === 'x' ? [-info.w / 2 - 1.5, bl + 0.75, zs - 0.9, 0, bl - 0.05, zs + 0.1] : [0.9, info.h + 0.35, -L / 2 - 0.3, -0.1, bl, zs];
      }
      await page.evaluate((x) => window.__showroom.set(x), o);
      await page.screenshot({ path: path.join(OUT, `${m}_${q}_t${t}_${p}.jpg`), type: 'jpeg', quality: 88 });
      n++;
    }
  }
  await page.close();
}
if (argv.includes('--sheet')) {
  // גיליון לכל איכות+שעה: שורה לכל דגם, עמודה לכל זווית
  const cw = +arg('cw', 480), ch = Math.round((cw * H) / W);
  for (const q of QS) for (const t of TODS) {
    const imgs = MODELS.flatMap((m) => PS.map((p) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(OUT, `${m}_${q}_t${t}_${p}.jpg`)).toString('base64')));
    const sp = await browser.newPage({ viewport: { width: cw * PS.length, height: ch * MODELS.length }, deviceScaleFactor: 1 });
    await sp.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${PS.length},${cw}px)">${imgs.map((s) => `<img src="${s}" style="width:${cw}px;height:${ch}px;display:block">`).join('')}</body>`);
    await sp.screenshot({ path: path.join(OUT, `sheet_${q}_t${t}.jpg`), type: 'jpeg', quality: 85, fullPage: true });
    await sp.close();
  }
}
console.log(`${n} צילומים → ${OUT}`);
if (errors.length) console.log('שגיאות:', errors.slice(0, 8).join('\n'));
await browser.close();
await server.close();
process.exit(errors.length ? 1 : 0);
