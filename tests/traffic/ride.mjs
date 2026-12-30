#!/usr/bin/env node
// (r7-trains) נוסעים ברכבת כמו שחקן: עולים במדרגות מהרחוב אל הרציף, נכנסים בדלת בהליכה, מסתובבים בין הקרונות בנסיעה, יושבים ליד חלון,
// ויורדים בתחנה הבאה. וגם: סוגי הרכבות, המרווח ביניהן, החלפת הקיטור והמשא לפי השעה, הלוח החי, ושמירה באמצע נסיעה.
//   TC3D_DIST=<בנייה> node tests/traffic/ride.mjs [--shots <dir>] [--q low]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SH = arg('--shots', ''); if (SH) fs.mkdirSync(SH, { recursive: true }); let pass = 0, fail = 0; const ok = (n, c, i = '') => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(240000); const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto(`${server.url}?test&nomenu&seed=7&rq=${arg('--q', 'low')}&tod=${arg('--tod', '10')}`); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  const shot = async (n) => { if (!SH) return; await page.evaluate(async () => { for (let i = 0; i < 3; i++) { window.__TC3D.step(1); await new Promise((r) => requestAnimationFrame(r)); } }); await page.screenshot({ path: path.join(SH, n + '.jpg'), type: 'jpeg', quality: 86 }); };
  await page.evaluate(() => {
    const T = window.__TC3D, H = (window.__H = {}); H.P = () => T.api('player'); H.R = () => T.api('traffic').rail(); H.pos = () => H.P().position(); H.keys = (o) => { for (const k of ['up', 'down', 'left', 'right', 'boost']) T.input[o[k] ? 'press' : 'release'] ? T.input[o[k] ? 'press' : 'release'](k) : 0; };
    H.walkTo = (x, z, r = 0.25, max = 1500, run = false) => { // הולכים כמו שחקן: המצלמה אל היעד וקדימה
      let n = 0; for (; n < max; n++) { const p = H.pos(), d = Math.hypot(x - p.x, z - p.z); if (d < r) break; H.P().view(Math.atan2(x - p.x, -(z - p.z)), -0.1); T.key('up', true); if (run) T.key('boost', true); T.stepOnly(1); } T.key('up', false); T.key('boost', false); T.stepOnly(8); const p = H.pos(); return { d: Math.hypot(x - p.x, z - p.z), n, y: p.y };
    };
  });
  console.log(await page.evaluate(() => Object.keys(window.__TC3D).join(' ')));
} finally { await browser.close(); server.close && server.close(); }
console.log(`\n${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
