#!/usr/bin/env node
// ההקלטות באמת מתנגנות בבנייה. שורה בלי הקלטה נשמעת ב"קול משחק" בלי שום שגיאה, ולכן תקלה בפענוח או בחלוקה לקבצים (vite.config.js) לא נראית בבדיקות אחרות.
//   TC3D_DIST=<בנייה> node tests/audio/recorded.mjs      (כחצי דקה)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let bad = 0; const ok = (n, c, i = '') => { console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); if (!c) bad++; };
const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(server.url + '?test&run&nomenu&rq=low&seed=3&kt');
await page.waitForFunction(() => window.__TC3D && window.__TC3D.ready && window.__TC3D.state().audio, null, { timeout: 90000 });
await page.mouse.click(200, 40);
await page.waitForFunction(() => window.__TC3D.state().audio.ctx === 'running', null, { timeout: 15000 });
for (const id of ['m01.01', 'm13.01']) {
  const e = await page.evaluate(async (id) => {
    const T = window.__TC3D, find = () => T.events(300).filter((x) => x.type === 'audio:voice-start' && x.payload.lineId === id).pop();
    T.api('audio').say('rivi', 'בדיקה', { lineId: id });
    for (let k = 0; k < 100 && !find(); k++) await new Promise((r) => setTimeout(r, 100));
    const f = find(); return f ? { recorded: f.payload.recorded, duration: f.payload.duration } : null;
  }, id);
  ok('שורה מוקלטת מתנגנת מההקלטה: ' + id, !!e && e.recorded === true && e.duration > 0.5, JSON.stringify(e));
}
const pods = await page.evaluate(() => ((window.__TC3D.api('audio').kolTurbo() || {}).pods || []).map((p) => p.state));
ok('יש פודקאסטים מוקלטים בקול טורבו', pods.length > 0 && pods.some((s) => s !== 'norec'), JSON.stringify(pods));
ok('בלי שגיאות', !errs.length, errs.slice(0, 2).join(' | '));
await browser.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
