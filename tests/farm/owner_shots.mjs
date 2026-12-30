#!/usr/bin/env node
// ארבע תמונות לבעלים: תחילת הצמיחה, לפני הקציר, הטרקטור בעבודה, דוכן המכירה. שימוש: --no-build --q=high --out=<תיקייה>
import path from 'node:path';
import fs from 'node:fs';
import { start, arg } from './lib.mjs';
const OUT = path.resolve(arg('out', 'owner')); fs.mkdirSync(OUT, { recursive: true });
const S = await start({ query: `quality=${arg('q', 'high')}&tod=16.2`, viewport: { width: 1600, height: 900 } }), { page, step } = S, E = (f, a) => page.evaluate(f, a);
await page.addStyleTag({ content: '#hud{display:none!important}body>*:not(#app):not(#game):not(canvas){visibility:hidden}' });
const cam = async (n, u, v, h, tu, tv, th, fov = 50) => { await E((a) => { const [u, v, h, tu, tv, th, fov] = a, [x, z] = __F.W(u, v), [lx, lz] = __F.W(tu, tv), W = __F.A('world'); __F.A('render').setCameraOverride({ x, y: W.heightAt(x, z) + h, z, lx, ly: W.heightAt(lx, lz) + th, lz, fov }); for (let i = 0; i < 40; i++) __TC3D.render(); }, [u, v, h, tu, tv, th, fov]); await page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 78 }); };
await E(() => { __F.go(-49, 120, 0); __F.st(120); __F.A('farm').debugStage(1); __F.st(5); }); await cam('1_growth_start', -52, 119, 2.6, -84, 60, 2);
await E(() => { __F.A('farm').debugStage(4); __F.st(5); }); await cam('2_before_harvest', -52, 119, 2.6, -84, 60, 2);
await E(() => { __F.go(-4, 58); __F.st(60); const t = __F.A('farm').tractor(); window.__T = t.vid; const [x, z] = __F.W(-150, 100); __F.A('vehicles').teleport(t.vid, { x, z, heading: Math.PI / 2 - 0.0718 }); __F.A('player').enter(t.vid); __F.st(300); });
await page.keyboard.down('KeyF'); await step(page, 2); await page.keyboard.up('KeyF'); await page.keyboard.down('KeyW'); await step(page, 230);
const p = await E(() => { const q = __F.A('vehicles').get(__T), c = Math.cos(0.0718), s = Math.sin(0.0718), x = q.x - 1880, z = q.z - 93.6; return [x * c - z * s, x * s + z * c]; }); await cam('3_tractor', p[0] + 8.5, p[1] - 8, 2.7, p[0] - 1, p[1], 1.2); await page.keyboard.up('KeyW');
await E(() => { __F.A('player').exit(); __F.st(200); __F.go(-126.5, 10.4, Math.PI); for (let i = 0; i < 90; i++) __TC3D.step(2); }); await cam('4_stand', -125, 3.6, 2, -128, 14, 1.6);
await S.browser.close(); process.exit(0);
