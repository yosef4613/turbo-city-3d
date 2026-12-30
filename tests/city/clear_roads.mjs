#!/usr/bin/env node
// (r7-roads) שום דבר לא עומד על כביש, חוסם מדרכה, עומד מול דלת, בתוך מבנה או בתוך עצם אחר, ולא מרחף.
// עובר על כל המשולשים שבסצנה (גם ציורים בלי התנגשות — דגלים, עמודים), על קופסאות ההתנגשות, מצולעי הרכבים, ריהוט הרחוב,
// העצים והמכוניות החונות — בכל 5 שלבי המוסך, באתרי הבנייה ובכל 8 רמות הבית.
// node tests/city/clear_roads.mjs [--no-build] [--out=דוח.json] [--only=base]   (TC3D_DIST — בנייה אחרת)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { install } from './clear_roads_page.mjs';
import { ALLOW } from './clear_roads_allow.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const a = process.argv.find((s) => s.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
// keep=0 — מערכי הקודקודים נשארים בזיכרון גם אחרי ההעלאה לכרטיס (render/keep.js), כדי שאפשר לקרוא אותם
await page.goto(server.url + '?test&keep=0&rq=high&tod=12');
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
await page.evaluate(() => { window.__TC3D.step(10); window.__TC3D.api('traffic').setDensity(0); });
await page.evaluate(install);

const found = [];
async function scan(state, scope) {
  const t = Date.now();
  const r = await page.evaluate((s) => window.__CR.scan(s), scope);
  console.log(`  ${state}: ${r.issues.length} ממצאים (${r.tris} משולשים, ${r.items} עצמים, ${Math.round((Date.now() - t) / 1000)} ש')`);
  for (const i of r.issues) found.push({ state, ...i });
}
const settle = () => page.evaluate(async () => { const T = window.__TC3D; for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 400)); T.step(31); } });

await settle();
await scan('base', { all: true, debug: process.argv.includes('--debug') });
if (arg('only') !== 'base') {
  // שלבי המוסך: כל שלב, ואתר הבנייה של השלב הבא
  for (let n = 1; n <= 5; n++) {
    await page.evaluate((v) => window.__TC3D.api('growth').setStage(v), n); await settle();
    if (n > 1) await scan('garage-' + n, { roots: ['growth'] });
    if (n < 4) { await page.evaluate((v) => window.__TC3D.api('growth').story(v, 0.5), n + 1); await settle(); await scan('garage-' + n + '-build', { roots: ['growth'] }); await page.evaluate((v) => window.__TC3D.api('growth').story(v, null), n + 1); }
  }
  // רמות הבית
  for (let n = 1; n <= 8; n++) {
    await page.evaluate((v) => window.__TC3D.api('home').setLevels(v, v), n); await settle();
    await scan('home-' + n, { roots: ['house8', 'home'], around: [3374, 803, 90] });
  }
}
await browser.close();
if (server.close) server.close();

// אותו ממצא בכמה מצבים — פעם אחת
const key = (i) => `${i.type}|${i.what}|${Math.round(i.x / 2)}|${Math.round(i.z / 2)}`;
const uniq = new Map();
for (const i of found) { const k = key(i); if (uniq.has(k)) uniq.get(k).states.push(i.state); else uniq.set(k, { ...i, states: [i.state] }); }
const all = [...uniq.values()];
const allowed = (i) => ALLOW.find((a) => (!a.type || a.type === i.type) && (!a.what || i.what.startsWith(a.what)) && (a.x == null || Math.hypot(i.x - a.x, i.z - a.z) < a.r));
const bad = all.filter((i) => !allowed(i));
const out = arg('out');
if (out) fs.writeFileSync(out, JSON.stringify(all, null, 1));
const byType = {};
for (const i of bad) byType[i.type] = (byType[i.type] || 0) + 1;
for (const i of bad.slice(0, 60)) console.log(`✗ ${i.type} ${i.what} (${i.x}, ${i.z})${i.info ? ' ' + i.info : ''} [${i.states[0]}]`);
for (const [n, t] of [['lane', 'על נתיב נסיעה'], ['walk', 'מדרכה חסומה'], ['door', 'מול דלת'], ['inside', 'בתוך מבנה או עצם'], ['float', 'מרחף'], ['sunk', 'שקוע']]) console.log(`${byType[n] ? '✗' : '✓'} ${t}: ${byType[n] || 0}`);
if (errs.length) console.log('✗ שגיאות בדף: ' + errs.slice(0, 5).join(' | '));
console.log(`${bad.length} ממצאים (${all.length - bad.length} מותרים ברשימה)`);
process.exit(bad.length || errs.length ? 1 : 0);
