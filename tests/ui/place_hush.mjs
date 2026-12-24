#!/usr/bin/env node
// הנחיה אחת על המסך: כשהמשימה קורית ליד המקום (או מבקשת E), "F — המוסך של טורבו" שותק — ו-F עצמו עדיין פותח.
//   node tests/ui/place_hush.mjs   (dist בנוי, או TC3D_DIST)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${server.url}?test=missions&nosave&nomenu&seed=5&tod=12&rq=low`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
  const r = await page.evaluate(async () => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), E = T.api('economy'), W = T.api('world'), out = {};
    const wait = async (n) => { T.step(n); await new Promise((q) => setTimeout(q, 60)); T.step(7); };
    const see = () => { const u = T.state().ui, a = M.active(), el = document.querySelector('.actprompt'), seen = !!el && el.classList.contains('on') && /המוסך של טורבו/.test(el.textContent); return { place: u.place, name: T.api('ui').placeNear(), seen, step: a && a.stepId, phase: a && a.phase, need: a && a.need }; };
    try { E.unlock('garage'); } catch { /* */ }
    const g = W.poi('garage_turbo'), q = W.nearestRoad(g.x, g.z, 60) || g;
    const park = async () => { if (P.vehicle()) { P.exit(); T.step(90); } P.teleport(g.x + (q.x - g.x) * 0.6, g.z + (q.z - g.z) * 0.6, 0); await wait(30); };
    await park(); out.free = see();
    M.start('m06', { force: true, from: 1 }); await wait(60); out.role = see();   // "היכנס לקופה של זאב (E)" — ליד המוסך
    T.input.tap('action'); T.step(8); out.f = { open: T.state().ui.open, menu: T.state().ui.placeOpen };
    T.input.tap('action'); T.step(8); if (T.state().ui.open) { T.api('ui').closePhone && T.api('ui').closePhone(); T.step(8); }
    M.abort(); M.start('m03', { force: true }); await wait(60); await park(); out.far = see(); // המשימה בשוק — המוסך כאן מותר
    { const p = P.position(), v = T.api('vehicles').spawn('minivan', { x: p.x, z: p.z }, { driver: 'none' }); T.step(5); P.enter(v); await wait(90); out.car = see(); } // ברכב, והמטרה רחוקה: ההנחיה של המוסך מותרת, עד שמדברים
    T.api('ui').subtitle('זאב', 'בודקים שיש F אחד על המסך', { ms: 4000 }); await wait(20); out.talk = { ...see(), sub: !!document.querySelector('.subs .sub.on'), f: [...document.querySelectorAll('.tcui kbd')].filter((k) => k.textContent === 'F' && k.offsetParent && !k.closest('.actprompt:not(.on)')).length };
    M.abort(); await wait(30); out.after = see();
    return out;
  });
  ok('בלי משימה: ההנחיה מוצגת', r.free.place === 'garage' && r.free.seen && !!r.free.name, JSON.stringify(r.free));
  ok('המשימה מבקשת E ליד המוסך: ההנחיה שותקת', r.role.place === 'garage' && r.role.need && !r.role.name && !r.role.seen, JSON.stringify(r.role));
  ok('F עצמו עדיין פותח את המוסך', r.f.open === 'phone' && r.f.menu === 'garage', JSON.stringify(r.f));
  ok('אחרי המשימה: ההנחיה חוזרת', r.after.place === 'garage' && r.after.seen && !!r.after.name, JSON.stringify(r.after));
  ok('בזמן דיבור במשימה: F אחד על המסך', r.car.seen && r.talk.sub && !r.talk.seen && r.talk.f <= 1, JSON.stringify([r.car, r.talk]));
  console.log('  (משימה במקום אחר:', JSON.stringify(r.far) + ')');
  ok('אין שגיאות', !errors.length, errors.slice(0, 2).join(' | '));
} finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} נכשלו` : 'הכול עבר');
process.exit(bad ? 1 : 0);
