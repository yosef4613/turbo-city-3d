#!/usr/bin/env node
// צילום של מצב במשחק: מריץ קובץ תסריט בדף, והתסריט מחזיר רשימת צילומים [{name, cam:{x,y,z,lx,ly,lz,fov}|null, ui:true}] או קורא ל-shot(name, cam).
// שימוש: node tests/jobs/look.mjs <script.js> --out <תיקייה> [--q low,high] [--tod 11] [--w 1280 --h 720] [--dist dist] [--jpg]
// בתסריט: T = __TC3D, A(id) = api, H = helpers, shot(name, cam) מצלם מיד, sleep(ms).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const src = fs.readFileSync(process.argv[2], 'utf8'), OUT = path.resolve(arg('--out', '.'));
fs.mkdirSync(OUT, { recursive: true });
const server = await serve(path.resolve(ROOT, arg('--dist', 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const q of arg('--q', 'low').split(',')) {
  const page = await browser.newPage({ viewport: { width: +arg('--w', 1280), height: +arg('--h', 720) } });
  page.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('שגיאה:', m.text().slice(0, 400)); } });
  page.on('pageerror', (e) => { bad++; console.log('שגיאה:', e.message, (e.stack || '').slice(0, 400)); });
  await page.exposeFunction('__shot', async (name) => { await page.screenshot({ path: path.join(OUT, `${name}_${q}.jpg`), type: 'jpeg', quality: 82 }); });
  await page.goto(`${server.url}?test&seed=3&q=${q}&quality=${q}&tod=${arg('--tod', '11')}`);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 200000 });
  await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/jobs/helpers.js'), 'utf8') });
  const r = await page.evaluate(async ({ src, q }) => {
    const T = window.__TC3D, A = (i) => T.api(i), H = window.__jobs, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    try { T.setQuality ? T.setQuality(q) : 0; } catch { /* */ }
    const shot = async (name, cam) => {
      const R = A('render');
      if (cam) R.setCameraOverride({ fov: 45, ...cam });
      for (let i = 0; i < 3; i++) { T.render(); await sleep(30); }
      await window.__shot(name);
      if (cam) R.setCameraOverride(null);
    };
    return await (new Function('T', 'A', 'H', 'shot', 'sleep', 'q', `return (async () => {${src}\n})()`))(T, A, H, shot, sleep, q);
  }, { src, q });
  console.log(q, JSON.stringify(r));
  await page.close();
}
await browser.close(); await server.close();
process.exit(bad ? 1 : 0);
