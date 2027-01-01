#!/usr/bin/env node
// המשחק האמיתי: מטוסים עוברים בין השערים לחניון בדרך ההיקפית, ואף אחד לא חוצה את המסלול (189). TC3D_DIST=<בנייה> node tests/airport/ring_live.mjs [--min 25] [--shots תיקייה]
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const av = process.argv, opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; }, MIN = +opt('min', 25), OUT = opt('shots', ''); let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✔' : '✘'} ${n}${i ? ' — ' + i : ''}`); };
const S = await serve(path.resolve(process.env.TC3D_DIST || 'dist'), 0), B = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), page = await B.newPage({ viewport: { width: 960, height: 540 } }), errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /חניון המטוסים|שדה התעופה/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await page.goto(S.url + '?test&nosave&nomenu&quality=low&tod=11'); await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 420000 });
// ליד השדה, כדי שהכול ירוץ בקצב מלא
await page.evaluate(() => { const T = window.__TC3D; T.api('player').teleport(1750, 3700, 0); T.step(4); window.W = { seen: {}, cross: [], on: {}, shot: {} }; });
const shot = async (n, c) => { if (!OUT) return; fs.mkdirSync(OUT, { recursive: true }); const url = await page.evaluate((c) => { const T = window.__TC3D; T.api('render').setCameraOverride({ x: c[0], y: c[1], z: c[2], lx: c[3], ly: c[4], lz: c[5], fov: 50 }); for (let i = 0; i < 4; i++) T.step(1); return T.render ? (T.render(), document.querySelector('canvas').toDataURL('image/jpeg', 0.85)) : document.querySelector('canvas').toDataURL('image/jpeg', 0.85); }, c); fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(url.split(',')[1], 'base64')); };
const done = new Set(); let st = null;
for (let m = 0; m < MIN * 4; m++) { // רבעי דקה
  st = await page.evaluate(() => {
    const T = window.__TC3D, W = window.W, L = T.api('city') && T.api('traffic'); void L; let ring = null;
    for (let k = 0; k < 15; k++) { T.simOnly(60);
      for (const p of T.api('traffic').transit().planes) { const o = W.seen[p.id] || (W.seen[p.id] = { ph: [], x0: p.x, zs: [] }); if (o.ph[o.ph.length - 1] !== p.phase) o.ph.push(p.phase);
        const ground = p.y < 8, moving = ['taxi_in', 'taxi_out', 'p_taxi', 'p_ring', 'p_in', 'p_push', 'start', 'pushback', 'tow_out', 'tow_in', 'ring_hold', 'park_push', 'park_start'].includes(p.phase);
        if (['tow_out', 'tow_in'].includes(p.phase) && p.z > 3560 && p.z < 3650) { ring = { id: p.id, x: p.x, z: p.z }; (o.ring = o.ring || []).push([Math.round(p.x), Math.round(p.z)]); }
        if (ground && moving) { const S0 = o.side; const side = p.z < 3570 ? 'n' : p.z > 3640 ? 's' : 'on'; if (side === 'on' && p.x > 960 && p.x < 2690 && p.phase !== 'taxi_out' && p.phase !== 'taxi_in') W.cross.push([p.id, p.phase, Math.round(p.x), Math.round(p.z)]); if (S0 && side !== 'on' && S0 !== side) (o.turns = o.turns || []).push(S0 + side + (p.x < 1000 ? ' מערב' : p.x > 2650 ? ' מזרח' : ' באמצע ' + Math.round(p.x) + ' ' + p.phase)); if (side !== 'on') o.side = side; } } 
      if (ring && ring.z > 3590 && ring.z < 3700) break; }
    return { ring, t: T.state().traffic.transit.airpark };
  });
  if (st.ring && OUT) { const w = st.ring.x < 1500 ? 'west' : 'east'; if (!done.has(w)) { done.add(w); await shot('ring_' + w, w === 'west' ? [780, 55, 3800, 930, 0, 3640] : [2880, 55, 3800, 2720, 0, 3640]); } }
}
const W = await page.evaluate(() => window.W), T = Object.entries(W.seen).filter(([, o]) => o.turns);
for (const [id, o] of T) console.log(id, o.turns.join(','), o.ph.join('>'));
const turns = T.flatMap(([, o]) => o.turns), park = Object.values(W.seen).filter((o) => o.ring).length;
ok('מטוסים הקיפו את המסלול', turns.some((q) => /^ns מערב/.test(q)) && turns.some((q) => /^sn מזרח/.test(q)), `${park} מטוסים, ${JSON.stringify(st.t).slice(0, 300)}`);
ok('אף מטוס לא עבר מצד לצד באמצע', !turns.some((q) => /^(ns|sn) באמצע .* (tow|park)/.test(q)) && !W.cross.length, JSON.stringify(W.cross.slice(0, 5)) + turns.filter((q) => /באמצע/.test(q)).slice(0, 5).join(' · '));
ok('בלי שגיאות', !errs.length, [...new Set(errs)].slice(0, 4).join(' · '));
await B.close(); await S.close(); process.exit(bad ? 1 : 0);
