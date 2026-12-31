#!/usr/bin/env node
// בדיקת הקריירה "מחסן ומלגזה" (missions/jobs/careers/warehouse.js + forklift.js + yard.js):
//   מבחן המלגזה (סלאלום בנהיגה אמיתית, הנחה בריבוע, הדגל cert_fork), העמסת משאית (כולל משטח לא נכון שמורידים), סידור מדפים, ליקוט וסריקה,
//   שלוש טעויות סריקה = נכשל, ביטול באמצע מנקה הכול. ההכנסה לתוך המשטחים והמדפים — בנסיעה קדימה עם W, לא בטלפורט.
// שימוש: node tests/jobs/warehouse.mjs [--no-build] [--shots] [--q=low]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { setQuality } from './quality.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), shots = argv.includes('--shots'), Q = (argv.find((a) => a.startsWith('--q=')) || '--q=low').slice(4);
if (!argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); } }
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const SHOTS = path.join(ROOT, 'docs/v2/r5-careers');
try {
  const page = await browser.newPage({ viewport: shots ? { width: 1280, height: 720 } : { width: 640, height: 360 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  if (shots) fs.mkdirSync(SHOTS, { recursive: true });
  await page.exposeFunction('__shot', async (n) => { if (shots) await page.screenshot({ path: path.join(SHOTS, `${n}_${Q}.jpg`), type: 'jpeg', quality: 80 }); });
  await page.goto(server.url + `?test&seed=3&tod=9`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
  await setQuality(page, Q);
  await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/jobs/helpers.js'), 'utf8') });
  await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/jobs/warehouse_play.js'), 'utf8') });
  const run = (fn, ...a) => page.evaluate(([f, x]) => window.__wh[f](...x), [fn, a]);
  const j = await run('prepare');
  ok('הקריירה ברשימה ופתוחה', j && j.available, JSON.stringify(j));
  const c = await run('cert', shots);
  ok('מבחן: סלאלום בנהיגה אמיתית, הנחה בריבוע — עבר ושולם', c.done && c.paid > 0 && c.flag, JSON.stringify(c));
  ok('מבחן: המלגזה פונה עם הזנב החוצה (גלגלים אחוריים)', c.tail > 0.3, `הזנב זז ${c.tail} מ׳ לצד הנגדי`);
  const seen = new Set();
  for (let k = 0; k < 6 && seen.size < 3; k++) {
    const v = await run('next');
    if (seen.has(v)) { await run('abort'); continue; }
    seen.add(v);
    const r = await run(v, shots);
    if (v === 'load') ok('העמסת משאית: משטח לא נכון = טעות, הורדה, הזמנה מלאה, המשאית נוסעת — שולם', r.done && r.paid > 0 && r.wrongErr === 1 && r.trackGone, JSON.stringify(r));
    if (v === 'racks') ok('מדפים: ארבעה משטחים בכתובת הנכונה, גם בקומה 3 — שולם', r.done && r.paid > 0 && r.top >= 3 && r.err === 0, JSON.stringify(r));
    if (v === 'pick') ok('ליקוט ברגל: סריקה, קרטון ביד אל השולחן, החזרת הסורק — שולם', r.done && r.paid > 0 && r.carried === 4, JSON.stringify(r));
    if (!r.done) await run('abort');
  }
  ok('שלושת המצבים הוצעו', seen.size === 3, [...seen].join(', '));
  const f = await run('strikes');
  ok('שלוש טעויות סריקה — המשמרת נכשלה', f.failed && f.err === 3, JSON.stringify(f));
  const b = await run('clean');
  ok('ביטול באמצע (עם משטח על השיניים) מנקה הכול', b.hadLoad && b.yard === 0 && b.fork === 0 && b.panel === 0 && b.solids === 0 && b.vid === null && b.control, JSON.stringify(b));
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message); }
await browser.close(); await server.close();
const fail = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - fail}/${results.length} עברו`);
process.exit(fail ? 1 : 0);
