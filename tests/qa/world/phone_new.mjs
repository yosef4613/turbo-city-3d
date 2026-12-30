#!/usr/bin/env node
// שחקן חדש, בלי ?test: טעינה → מסך פתיחה → משחק חדש → סרט (דילוג) → הדקות הראשונות במקלדת אמיתית, וצילום כל שלב.
// שימוש: node tests/qa/world/phone_new.mjs [רוחב גובה]
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { serve } from '../../../tools/serve.mjs';
import { DIST, SHOTS } from './lib.mjs';
const W = +(process.argv[2] || 1366), H = +(process.argv[3] || 625);
fs.mkdirSync(SHOTS, { recursive: true });
const server = await serve(DIST, 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage({ viewport: { width: W, height: H } });
page.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 200)); });
page.on('pageerror', (e) => console.log('PAGEERR', e.stack));
let n = 0; const t0 = Date.now();
const shot = async (name) => { const p = path.join(SHOTS, `new${H}_${String(++n).padStart(2, '0')}_${name}.jpg`); await page.screenshot({ path: p, type: 'jpeg', quality: 80 }).catch((e) => console.log('shot', name, e.message.slice(0, 80))); console.log(((Date.now() - t0) / 1000).toFixed(1), name); };
const W8 = (ms) => page.waitForTimeout(ms);
const hud = () => page.evaluate(() => ({ hud: document.querySelector('.tcui')?.dataset.hud, op: null, bar: [...document.querySelectorAll('.kline .kb-row')].map((x) => x.innerText.replace(/\s+/g, ' ')), sub: document.querySelector('.sub.on')?.innerText, card: document.querySelector('.tco-steps.on')?.innerText, toast: [...document.querySelectorAll('.toast')].map((x) => x.innerText) }));
await page.goto(server.url + '?quality=low');
await W8(2500); await shot('loading');
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
await W8(6000); await shot('title');
await page.keyboard.press('Enter'); await W8(1200); await shot('slots');
await page.keyboard.press('Enter'); await W8(6000); await shot('film');
await page.keyboard.press('Enter'); await W8(5000); await shot('start');
console.log(JSON.stringify(await hud()));
await W8(8000); await shot('start2'); console.log(JSON.stringify(await hud()));
await page.keyboard.down('KeyW'); await W8(9000); await page.keyboard.up('KeyW'); await shot('walk'); console.log(JSON.stringify(await hud()));
await page.keyboard.press('KeyE'); await W8(4000); await shot('E'); console.log(JSON.stringify(await hud()));
await page.keyboard.press('KeyP'); await W8(2500); await shot('phone'); await page.keyboard.press('KeyP'); await W8(800);
await page.keyboard.press('KeyM'); await W8(2500); await shot('map'); await page.keyboard.press('KeyM'); await W8(800);
await page.keyboard.press('F1'); await W8(2500); await shot('f1'); await page.keyboard.press('Escape'); await W8(800);
await page.keyboard.press('Escape'); await W8(2500); await shot('pause'); await page.keyboard.press('Escape'); await W8(1500);
await shot('after'); console.log(JSON.stringify(await hud()));
await b.close(); await server.close();
