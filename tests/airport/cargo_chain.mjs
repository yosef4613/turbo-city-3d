#!/usr/bin/env node
// אזור התובלה במשחק עצמו (189): משאיות מהנמל, הרכבת, החצר והמטוסים. TC3D_DIST=<בנייה> node tests/airport/cargo_chain.mjs [--min 12] [--at yard|port|far]
// עוקב אחרי כל מכולה: אחת לפחות עוברת את כל הדרך — אונייה, נמל, רכבת או משאית, חצר, מטוס. ובחזרה: ממטוס אל משאית.
import { createRequire } from 'node:module'; import { serve } from '../../tools/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✔' : '✘'} ${n}${i !== '' ? ' — ' + i : ''}`); }, errs = [], at = opt('at', 'yard'), min = +opt('min', 12);
const s = await serve(process.env.TC3D_DIST || 'dist', 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 320, height: 180 } }); p.setDefaultTimeout(0);
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /נמל|תובלה|שדה התעופה/.test(m.text())) errs.push(m.text().slice(0, 240)); });
await p.goto(s.url + '?test&nosave&quality=low&tod=11'); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 420000 });
await p.evaluate((at) => {
  const T = window.__TC3D, P = T.api('traffic').port(), pos = { yard: [1140, 3400], port: [1262, 2744], far: [2000, 1600] }[at]; T.api('player').teleport(pos[0], pos[1], 0); T.step(30);
  const out = { paths: {}, trucks: {}, wait: 0, who: '', ms: 0 }, boxes = new Map();
  window.__minute = () => {
    const t0 = performance.now(); for (let i = 0; i < 60; i++) {
      T.simOnly(60); const C = P.cargo(); if (!C) continue; for (const u of P.sim.S.units) for (const b of u.boxes) if (!boxes.has(b.num)) boxes.set(b.num, b);
      for (const t of P.road.trucks) { const k = t.mode + ':' + t.d.D.id; if (t.d.D.id === 'air') { const a = (out.trucks[t.id] = out.trucks[t.id] || []); if (a[a.length - 1] !== k) a.push(k); } if (t.leg.air && (t.wt || 0) > out.wait) { out.wait = t.wt; out.who = `${t.id} s=${Math.round(t.s)} x=${Math.round(t.x)} z=${Math.round(t.z)} cargo=${!!t.cargo} q=${!!t.airQ}`; } }
    }
    out.ms += performance.now() - t0; const C = P.cargo(); return C ? JSON.stringify(C.S.stats) + ' חצר ' + C.count(true) + '/' + C.count(false) : 'אין';
  };
  window.__sum = () => { for (const b of boxes.values()) { const h = b.hist.join('>'); if (/plane/.test(h)) out.paths[h] = (out.paths[h] || 0) + 1; } out.C = !!P.cargo(); out.air = P.cargo() && P.cargo().snapshot(); out.port = P.sim.S.stats; return out; };
}, at);
// משמרת השחקן "מהנמל למטוס": המשאית שלו מקבלת מכולה בנמל, עומדת מתחת למנוף של שדה התעופה, והמכולה עולה לערימה (המקומות — אלה שהמשימה מסמנת)
const portGone = await p.evaluate(() => !window.__TC3D.api('traffic').port()); if (portGone) { console.log('הנמל נפל:', errs.slice(0, 5).join(' | ')); process.exit(1); }
const h = await p.evaluate(() => {
  const T = window.__TC3D, P = T.api('traffic').port(), V = T.api('vehicles'), H = P.shift.haul(false), out = {}; for (let i = 0; i < 60 && !H.dests().length; i++) T.simOnly(30);
  out.dests = H.dests().map((d) => d.id); for (let i = 0; i < 90 && !H.order('air'); i++) T.simOnly(30); if (!H.box) return { ...out, why: 'אין הזמנה' };
  const q = H.stopAt(), vid = V.spawn('conttruck', { x: q.x, z: q.z, heading: q.h }, { driver: 'none' }); H.bind(vid); out.num = H.box.num; const run = (n, f) => { for (let i = 0; i < n * 60; i++) { H.step(1 / 60); T.simOnly(1); if (f()) return Math.round(i / 60); } return -1; };
  out.at = H.at(q); H.load(); out.loaded = run(120, () => H.t.cargo); if (out.loaded < 0) { H.end(); return out; }
  const d = H.destStop(); V.teleport(vid, d); H.step(1 / 60); out.stop = [d.x, d.z].map(Math.round); out.began = run(30, () => H.unload()); out.off = run(120, () => H.unloading() === 'done'); H.end(); V.despawn(vid); const b = P.sim.find(out.num); out.placed = run(60, () => b && b.u.stage === 'airyard'); out.stage = b && b.u.stage; out.hist = b && b.b.hist.slice(-4).join('>'); return out;
});
ok('משמרת "מהנמל למטוס": נטען בנמל ונפרק בחצר האווירית', h.loaded >= 0 && h.off >= 0 && h.stage === 'airyard', JSON.stringify(h));
for (let i = 1; i <= min; i++) { const q = await p.evaluate(() => window.__minute()); if (i % 3 === 0 || i === min) console.log(i + ':', q); }
const r = await p.evaluate(() => window.__sum());
console.log('משאיות:', JSON.stringify(r.trucks)); console.log(Object.entries(r.paths).map(([k, n]) => `${n}× ${k}`).join('\n')); console.log('נמל', JSON.stringify(r.port), Math.round(r.ms / min) + ' מ"ש לדקה');
const P = Object.keys(r.paths), st = r.air ? r.air.stats : {};
ok('אזור התובלה עובד', r.C && st.toPlane > 0 && st.fromPlane > 0, JSON.stringify(st));
ok('משאיות מהנמל פרקו בחצר', st.truckIn > 0, st.truckIn); ok('משאית לקחה מכולה שהגיעה במטוס', st.truckOut > 0 || min < 15, st.truckOut);
ok('מהרכבת או מהמשאית אל תוך מטוס', P.some((h) => /(train|truck).*airyard.*plane$/.test(h)));
if (min >= 25) ok('מהאונייה ועד המטוס', P.some((h) => /^(ship>)?sts.*(train|truck).*airyard.*plane$/.test(h) || /ship.*sts.*plane$/.test(h)));
ok('משאית לא עומדת בחצר מעל 4 דקות', r.wait < 240, Math.round(r.wait) + ' ' + r.who); ok('בלי שגיאות', !errs.length, [...new Set(errs)].slice(0, 4).join(' | '));
if (bad && r.air) console.log(JSON.stringify(r.air).slice(0, 2500));
await br.close(); await s.close(); process.exit(bad ? 1 : 0);
