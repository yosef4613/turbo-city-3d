#!/usr/bin/env node
// בדיקת הקריירה "לוגיסטיקה" (missions/jobs/careers/logistics.js):
//   נעולה בלי LIC-03; סבב אספקה (שישה ארגזים, אחד־אחד, תא המטען מתרוקן), מטען כבד (שלוש רצועות, החלקה בנהיגה פרועה, הידוק, הורדה),
//   רוורס אמיתי עם המקשים לשני רציפים, ביטול באמצע מנקה הכול.
// שימוש: node tests/jobs/logistics.mjs [--no-build] [--shots] [--q=low]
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
  await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/jobs/logistics_play.js'), 'utf8') });
  const run = (fn, ...a) => page.evaluate(([f, x]) => window.__lg[f](...x), [fn, a]);
  const j = await run('prepare');
  ok('נעולה בלי רישיון LIC-03, ופתוחה אחריו', j.before && !j.before.available && j.before.lic === 'LIC-03' && !j.startBefore && j.after.available, JSON.stringify(j));
  const seen = new Set();
  for (let k = 0; k < 6 && seen.size < 3; k++) {
    const v = await run('next');
    if (seen.has(v)) { await run('abort'); continue; }
    seen.add(v);
    const r = await run(v, shots);
    if (v === 'round') ok('סבב אספקה: 3 חנויות, 6 ארגזים מהדלת האחורית, התא מתרוקן — שולם', r.done && r.paid > 0 && r.left.join() === '6,5,4,3,2,1,0' && r.doorShut, JSON.stringify(r));
    if (v === 'heavy') ok('מטען כבד: 3 רצועות, נהיגה עדינה לא מזיזה, פרועה מחליקה, מהדקים, יורד לקרקע — שולם', r.done && r.paid > 0 && r.straps === 3 && r.gentle < 0.03 && r.wild > 0.05 && r.afterFix < r.wild && r.dropped, JSON.stringify(r));
    if (v === 'dock') ok('רוורס לרציף: פעמיים, עם המקשים, המשטחים עוברים לרציף ובחזרה — שולם', r.done && r.paid > 0 && r.rounds === 2 && r.onDock === 4, JSON.stringify(r));
    if (!r.done) await run('abort');
  }
  ok('שלושת המצבים הוצעו', seen.size === 3, [...seen].join(', '));
  const b = await run('clean');
  ok('ביטול באמצע (עם ארגז ביד) מנקה הכול', b.yard === 0 && b.truck === 0 && b.shop === 0 && b.panel === 0 && b.solids === 0 && b.act === null && b.tow === 0 && b.control, JSON.stringify(b));
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message); }
await browser.close(); await server.close();
const fail = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - fail}/${results.length} עברו`);
process.exit(fail ? 1 : 0);
