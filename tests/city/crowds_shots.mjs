#!/usr/bin/env node
// צילומי הקהלים שמשתמשים ברשת של הולכי הרגל (peds/mesh.js): גני השעשועים, המבצר והרחבה של בית הכנסת. מדפיס כמה אנשים בכל קהל, ושגיאות.
// שימוש: node tests/city/crowds_shots.mjs --dist <בנייה> --out <תיקייה> [--only park,fort]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const D = path.resolve(arg('--dist', path.join(ROOT, 'dist'))), O = path.resolve(arg('--out', '/tmp/crowds_shots')), only = arg('--only', '').split(',').filter(Boolean);
// [שם, [שחקן x, z], [מצלמה x, גובה, z, מבט x, z, גובה המבט, רצפה?]]
const SHOTS = [["park",[2768,1650],[2764,2.6,1652,2754,1641,0.9]],["park2",[1808,814],[1803,2.2,816,1794,806,0.9]],["fort",[3538,392],[3538,2.2,388,3531.5,381,1.1,210]],["terminal",[1902,3377],[1902,2,3376,1897,3372,1]],["syn_out",[1790,1150],[1789,2.2,1141,1783,1122,1.0]]].filter((s) => !only.length || only.includes(s[0]));
fs.mkdirSync(O, { recursive: true });
const server = await serve(D, 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = new Set();
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.add(m.text().slice(0, 1500)); }); p.on('pageerror', (e) => errs.add('PE ' + e.stack.slice(0, 400)));
await p.addInitScript(() => { const w = console.warn; console.warn = (...a) => { if (/roughness|metalness/.test(String(a[0]))) w('TRACE ' + a.join(' ') + new Error().stack); else w(...a); }; });
await p.goto(`${server.url}?test&nosave&nomenu&rq=low&tod=11`);
await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 200000 });
await p.addStyleTag({ content: '#app > *:not(#game) { visibility: hidden !important }' });
const shot = async (n, pos, cam) => {
  await p.evaluate(async ([pos, cam]) => { const T = window.__TC3D, P = T.api('player'), R = T.api('render'); if (P.mode() === 'drive') { P.exit(); T.step(60); } P.teleport(pos[0], pos[1], 0);
    for (let i = 0; i < 40; i++) { T.step(6); await new Promise((r) => setTimeout(r, 40)); }
    const W = T.api('world'), g = (x, z) => W.raycastGround(x, z);
    const y = cam[6] ?? g(cam[3], cam[4]); R.setCameraOverride({ x: cam[0], y: y + cam[1], z: cam[2], lx: cam[3], ly: y + cam[5], lz: cam[4], fov: 45 }); for (let i = 0; i < 12; i++) { T.step(4); await new Promise((r) => setTimeout(r, 40)); } T.render(); }, [pos, cam]);
  await p.screenshot({ path: `${O}/${n}.jpg`, type: 'jpeg', quality: 88 });
};
const sites = await p.evaluate(() => { const T = window.__TC3D, s = T.api('render').scene(), out = {}; s.traverse((o) => { if (/park-kids|fortress-people|synagogue-out|landside-people|peds-near/.test(o.name)) out[o.name] = [o.visible, o.count]; }); return out; });
console.log(JSON.stringify(sites));
for (const a of SHOTS) { await shot(...a); console.log(a[0], await p.evaluate(() => { const T = window.__TC3D, s = T.api('render').scene(), o = []; s.traverse((q) => { if (/park-kids|fortress-people|landside-people|synagogue-out/.test(q.name)) o.push([q.name, q.visible, q.count]); }); return JSON.stringify(o); })); }
for (const e of errs) console.log('!', e);
await b.close(); server.close && server.close(); process.exit(0);
