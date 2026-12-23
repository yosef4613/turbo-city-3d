#!/usr/bin/env node
// צילומי הרכבים באולם התצוגה (סבב 7, r7-cars): כל דגם מכמה זוויות, ביום ובלילה — לבדיקה בעין מול רכב אמיתי.
// node tests/vehicles/look/shots.mjs [--out <dir>] [--m sedan,sport] [--t 12,22] [--v 0,1,2,3,4,5] [--lod 0] [--w 1280 --h 720]
//   [--q low|medium|high] [--sheet] — גם גיליון אחד לכל דגם (כל הזוויות בתמונה אחת) · ‏TC3D_DIST — תיקיית הבנייה (ברירת מחדל dist)
// הצילומים לא נכנסים למאגר: ברירת המחדל /tmp/tc3d-look.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : d);
const OUT = path.resolve(arg('out', '/tmp/tc3d-look'));
const W = +arg('w', 1280), H = +arg('h', 720);
const TODS = arg('t', '12,22').split(',').map(Number);
const VIEWS = arg('v', '0,1,2,3,4,5').split(',').map(Number);
const LODS = arg('lod', '0').split(',').map(Number);
const SHEET = argv.includes('--sheet');
// r3-car-types: כל הדגמים מהטבלה (specs.js) — לא רשימה קבועה
const { PRIVATE, SERVICE } = await import('../../../src/systems/vehicles/specs.js');
const MODELS = arg('m', [...PRIVATE, ...SERVICE].join(',')).split(',');
const COLOR = arg('c', null);
const QUAL = arg('q', 'high'); // low / medium / high — כמו במשחק

fs.mkdirSync(OUT, { recursive: true });
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`${server.url}/showroom.html?ui=0&still=1&q=${QUAL}&m=${MODELS[0]}&t=${TODS[0]}`);
await page.waitForFunction(() => window.__showroomReady === true, null, { timeout: 120000 });
const files = [];
for (const m of MODELS) {
  for (const lod of LODS) for (const t of TODS) {
    const row = [];
    for (const v of VIEWS) {
      await page.evaluate((o) => window.__showroom.set(o), { m, t, v, lod, c: COLOR || undefined, frames: 4 });
      const f = path.join(OUT, `${m}_l${lod}_t${String(t).replace('.', '_')}_v${v}.png`);
      await page.screenshot({ path: f });
      row.push(f);
      files.push(f);
    }
    if (SHEET) {
      // גיליון: 3 עמודות — בדפדפן עצמו (בלי ספריות תמונה)
      const imgs = row.map((f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64'));
      const sp = await browser.newPage({ viewport: { width: 1920, height: Math.ceil(imgs.length / 3) * 360 }, deviceScaleFactor: 1 });
      await sp.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(3,640px)">${imgs.map((s) => `<img src="${s}" style="width:640px;height:360px;display:block">`).join('')}</body>`);
      const f = path.join(OUT, `sheet_${m}_l${lod}_t${String(t).replace('.', '_')}.png`);
      await sp.screenshot({ path: f, fullPage: true });
      await sp.close();
      files.push(f);
    }
  }
  const st = await page.evaluate(() => window.__showroom.state());
  console.log(`${m}: ${st.tris} משולשים (lod ${st.lod})`);
}
console.log(`${files.length} צילומים → ${OUT}`);
if (errors.length) { console.log('שגיאות:', errors.slice(0, 10).join('\n')); }
await browser.close();
await server.close();
process.exit(errors.length ? 1 : 0);
