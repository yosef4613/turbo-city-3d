#!/usr/bin/env node
// r9-cars: הגלריה — תמונה אחת לכל דגם במשחק עצמו: ברחוב בעיר, ביום, שלושת רבעי מלפנים, 1280×800, בצבע שמתאים לדגם. אותו מקום ואותה תאורה לכולם.
// node tests/vehicles/look/gallery.mjs [--out docs/v2/r9-cars/g] [--m a,b] [--part 1/2 — חלוקה לכמה תהליכים] [--names — רק names.json] [--spot x,z] · TC3D_DIST
// יוצא: <מזהה>.webp, ו-names.json — [{ id, name, group, desc }]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
import { TYPES, mkInfo, catOf, CAT_NAMES } from '../../../src/systems/vehicles/specs.js';
import { DESC } from './gallery_text.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : d);
const OUT = path.resolve(arg('out', path.join(ROOT, 'docs/v2/r9-cars/g'))), [pi, pn] = arg('part', '1/1').split('/').map(Number);
const ALL = TYPES.filter((t) => mkInfo(t).kind !== 'boat' && t !== 'horse');
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'names.json'), '[\n' + ALL.map((t) => '  ' + JSON.stringify({ id: t, name: mkInfo(t).name, group: CAT_NAMES[catOf(t)] || '', desc: DESC[t] || '' })).join(',\n') + '\n]\n');
const miss = ALL.filter((t) => !DESC[t]); if (miss.length) console.log('✗ בלי תיאור:', miss.join(', '));
if (argv.includes('--names')) process.exit(miss.length ? 1 : 0);
// צבע לכל דגם רגיל, כדי שהגלריה לא תהיה בצבע אחד; השאר — הצבע הראשון של הדגם
const COLOR = { hatch: '#C8312B', sedan: '#24476B', suv: '#2F4A3E', minivan: '#7C848C', ev: '#F1F1EE', polo: '#2F7FD1', hothatch: '#C8312B', micro: '#E06A1A', evhatch: '#2AA6B8', compact: '#6E1F2B', liftback: '#AEB4BA', wagon: '#24476B', allroad: '#1F8A70', crossover: '#F1F1EE', minisuv: '#E06A1A', offroader: '#E9DFC8', coupesuv: '#4A4F55', evsuv: '#AEB4BA', mpv: '#2F4A3E', pickup: '#AEB4BA', workpickup: '#F1F1EE', sedan3: '#C8312B', midsuv: '#7C848C', grandmpv: '#15181C', luxsuv: '#2F4A3E', exec: '#4A4F55', gt: '#6E1F2B', luxury: '#15181C', jeep: '#1F8A70', cargovan: '#AEB4BA', citivan: '#2F7FD1', longvan: '#F1F1EE', superv12: '#5FA02C' };
const list = (arg('m', '') ? arg('m', '').split(',') : ALL).filter((_, i) => i % pn === pi - 1);
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(300000);
await p.goto(`${server.url}?test&nosave&nomenu&nohud&seed=7&weather=clear&tod=${arg('tod', 11)}&rq=${arg('q', 'high')}`);
await p.waitForFunction(() => document.body.dataset.state === 'ready');
await p.addStyleTag({ content: '#app > *:not(#game), body > *:not(#app) { visibility: hidden !important }' });
const spot = arg('spot', '985,1180').split(',').map(Number);
const S = await p.evaluate(async (at) => {
  const T = window.__TC3D, C = T.api('city'), q = T.api('world').poi('city_square'), n = C.nearestRoad(at.length > 1 ? at[0] : q.x, at.length > 1 ? at[1] : q.z, 300);
  T.api('traffic').setDensity(0); if (T.api('player').mode() === 'drive') T.api('player').exit(true); T.api('player').teleport(n.x, n.z, n.heading || 0);
  for (let i = 0; i < 40; i++) { T.step(20); await new Promise((r) => setTimeout(r, 60)); }
  T.api('traffic').clearArea(n.x, n.z, 200); const h = n.heading || 0, off = 2.6; return { x: n.x + Math.cos(h) * off, z: n.z + Math.sin(h) * off, h }; // בנתיב, לא על הקו
}, spot);
console.log('המקום', JSON.stringify(S));
const conv = await browser.newPage();
for (const t of list) {
  const i = mkInfo(t);
  await p.evaluate(async ([t, c, S, g, az, el]) => {
    const T = window.__TC3D, V = T.api('vehicles'), R = T.api('render');
    for (const v of V.list()) V.despawn(v.id);
    const f = [Math.sin(S.h), -Math.cos(S.h)], r = [-f[1], f[0]], P = T.api('player'); P.teleport(S.x - f[0] * 26 + r[0] * 9, S.z - f[1] * 26 + r[1] * 9, S.h);
    V.spawn(t, { x: S.x, z: S.z, heading: S.h }, { driver: 'none', color: c });
    const th = Math.tan((34 * Math.PI) / 360), sp = g.len * Math.sin(az) + g.w * Math.cos(az), d = Math.max((sp * 0.56) / (th * 1.6), (g.h * 0.85) / th) + (g.len / 2) * Math.cos(az) * 0.9;
    const y0 = T.api('world').raycastGround(S.x, S.z), F = Math.cos(az) * Math.cos(el) * d, X = Math.sin(az) * Math.cos(el) * d;
    const cam = { x: S.x + f[0] * F - r[0] * X, y: y0 + g.h * 0.42 + Math.sin(el) * d, z: S.z + f[1] * F - r[1] * X, lx: S.x, ly: y0 + g.h * 0.46, lz: S.z, fov: 34 };
    for (let k = 0; k < 10; k++) { R.setCameraOverride(cam); T.step(4); await new Promise((q) => setTimeout(q, 50)); }
    T.render();
  }, [t, COLOR[t] || i.colors[0], S, { len: i.len, w: i.w, h: i.h }, (36 * Math.PI) / 180, (9 * Math.PI) / 180]);
  const b = await p.screenshot({ type: 'png' });
  const w = await conv.evaluate(async (s) => { const m = new Image(); m.src = 'data:image/png;base64,' + s; await m.decode(); const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; c.getContext('2d').drawImage(m, 0, 0); return c.toDataURL('image/webp', 0.84).split(',')[1]; }, b.toString('base64'));
  fs.writeFileSync(path.join(OUT, t + '.webp'), Buffer.from(w, 'base64'));
}
console.log(list.length, 'תמונות', errs.length ? '✗ ' + errs.slice(0, 3).join(' | ') : '✓ בלי שגיאות');
await browser.close(); server.close && server.close(); process.exit(errs.length ? 1 : 0);
