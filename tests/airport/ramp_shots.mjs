#!/usr/bin/env node
// צילומי תקריב של כלי הרחבה, מהמשחק עצמו (r10-ramp): כל כלי לבד על הבטון, בכל זווית, ביום או בלילה.
//   node tests/airport/ramp_shots.mjs --dist dist --out <תיקייה> [--kinds water,lav] [--angles 0.6,2.5] [--work 1] [--tod 10.5] [--size 640x420]
// מחליפים את sim.visit ב"חלון ראווה" — אין שינוי בסימולציה. --work: מצב העבודה של החלקים הנעים (0–1).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const OUT = path.resolve(arg('out', 'test-results/ramp')), [W, H] = arg('size', '640x420').split('x').map(Number), TOD = +arg('tod', 10.5), WORK = +arg('work', 0);
const KINDS = arg('kinds', 'water,lav,clean,loader,crew,tug,belt,fuel,cater,stairs,bus,gpu,push,cart').split(','), ANG = arg('angles', '0.6,2.5').split(',').map(Number);
fs.mkdirSync(OUT, { recursive: true });
const server = await serve(path.resolve(ROOT, arg('dist', 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => console.log('שגיאה:', e.message));
await page.goto(server.url + '?test&seed=3&tod=7');
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 200000 });
await page.evaluate(() => document.querySelectorAll('#hud, .hud, [data-hud]').forEach((e) => { e.style.visibility = 'hidden'; }));
for (const k of KINDS) for (const [i, a] of ANG.entries()) {
  await page.evaluate(([kind, ang, tod, w]) => {
    const T = window.__TC3D, R = T.api('render'), G = R.scene().getObjectByName('airport-ground').userData.ground; T.api('core').setTime(tod);
    const X = 1900, Z = 3506, L = { tug: 3.4, cart: 3.4, gpu: 3.4, push: 5.5, crew: 6, lav: 6.5, water: 7, belt: 7.5, clean: 8, cater: 8.5, stairs: 8, loader: 9.5, fuel: 10, bus: 13.5 }[kind] || 8, r = L * (w ? 0.8 : 0.66) + 2.6;
    const v = { id: 'GV7', state: 'work', legs: [], anim: { lift: w, ramp: w, hose: 0, doors: w, box: w * 0.3 }, sv: { lift: 2.1, sill: 3, top: 3.4 }, ta: null, scale: 1 };
    G.sim.visit = (cb) => (kind === 'cart' ? cb('cart', { x: X, z: Z, h: 0, load: 9 }) : cb('veh', { kind, x: X, z: Z, h: 0, scale: 1, anim: v.anim, v }));
    const c = { x: X + Math.sin(ang) * r, y: 3 + 1.3 + L * 0.2 + w * 1.4, z: Z - Math.cos(ang) * r, lx: X, ly: 3 + 1.15 + w, lz: Z, fov: 50 }; R.setCameraOverride(c); G.setTestCamera(c); T.step(1); T.render();
  }, [k, a, TOD, WORK]);
  await page.screenshot({ path: path.join(OUT, `${k}_${i}.jpg`), type: 'jpeg', quality: 86 });
}
console.log('צולמו', KINDS.length * ANG.length, '→', OUT);
await browser.close(); await server.close();
