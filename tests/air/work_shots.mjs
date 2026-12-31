#!/usr/bin/env node
// r9-planes: צילומי מסוקי העבודה בתוך המשחק. TC3D_DIST=<בנייה> node tests/air/work_shots.mjs [--out תיקייה] [--only pads,cargo,...] [--q low|high]
import fs from 'node:fs'; import path from 'node:path'; import { start, argv } from './lib.mjs';
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; }, out = opt('out', '/tmp/work_shots'), q = opt('q', 'low'), only = opt('only', '').split(',').filter(Boolean); fs.mkdirSync(out, { recursive: true });
const B = await start(), { page, errors } = await B.open(`?test&keys&nosave&nomenu&rstill&seed=7&quality=${q}&rq=${q}&tod=15`);
page.on('console', (m) => { if (/מסוק|אוויר/.test(m.text())) console.log('[' + m.type() + ']', m.text().slice(0, 300)); });
// wait — עד שהמסוק id נמצא במצב הזה (או חלפו sec שניות); cam — יחסית למסוק: [קדימה, ימינה, למעלה]
const SH = { pads: { at: [2690, 3490], cam: { x: 2690, y: 12, z: 3492, lx: 2692, ly: 3, lz: 3452, fov: 62 } }, medpad: { at: [2600, 1300], id: 'medevac', rel: [13, 12, 5] }, medfly: { id: 'medevac', send: 1, wait: ['go', 0], extra: 14, rel: [16, 14, 1] }, cargo: { id: 'cargo', send: 1, wait: ['go', 2], extra: 9, rel: [26, 26, -4] }, hoist: { id: 'rescue', send: 1, wait: ['hover', 3], extra: 13, rel: [14, 18, -3] }, firefill: { fire: 1, id: 'fire', send: 1, wait: ['hover', 1], extra: 3, rel: [14, 13, 1] }, firedrop: { id: 'fire', wait: ['drop', 2], open: 1, extra: 1.6, rel: [30, 26, -2] } };
await page.evaluate(() => { document.head.insertAdjacentHTML('beforeend', '<style>.tcui{display:none!important}</style>'); const T = window.__TC3D; T.api('player').teleport(2560, 3440, 0); T.stepOnly(40); window.W = T.api('air').work(); });
for (const [n, s] of Object.entries(SH)) {
  if (only.length && !only.includes(n)) continue;
  const st = await page.evaluate(async (s) => {
    const T = window.__TC3D, W = window.W, me = () => W.state().find((q) => q.id === s.id); if (s.at) { T.api('player').teleport(s.at[0], s.at[1], 0); T.stepOnly(20); }
    if (s.fire) { T.api('player').teleport(1700, 1500, 0); T.stepOnly(60); for (const r of [200, 350, 500]) if (T.api('traffic').fire().start(1700, 1500, 0, r)) break; T.api('traffic').fire().air.lead = true; T.stepOnly(900); }
    if (s.send) W.send(s.id); if (s.wait) for (let i = 0; i < 1600; i++) { const q = me(); if (q.mode === s.wait[0] && q.i === s.wait[1] && (!s.open || W.open9())) break; W.update(1 / 20); }
    for (let i = 0; i < (s.extra || 0) * 60; i++) { W.update(1 / 60); if (s.id === 'fire') T.api('traffic').fire().update(1 / 60, { ok: true, x: 1700, z: 1500, mode: 'foot' }, false); } return s.id ? me() : null;
  }, s);
  if (s.id) await page.evaluate((id) => { const T = window.__TC3D, H = window.W.pose9(id); T.api('player').teleport(H.x + 30, H.z + 30, 0); T.stepOnly(2); }, s.id); // הציור לפי המרחק מהשחקן
  for (let i = 0; i < 40; i++) { const r = await page.evaluate((s) => { const T = window.__TC3D; T.render(); return s.id ? window.W.ready9(s.id) : true; }, s); if (r) break; await page.waitForTimeout(250); }
  const url = await page.evaluate(({ s }) => {
    const T = window.__TC3D; let c = s.cam; if (s.rel) { const H = window.W.pose9(s.id), k = Math.sin(H.h), m = -Math.cos(H.h), [f, r, u] = s.rel; c = { x: H.x + k * f - m * r, y: H.y + u + 1.5, z: H.z + m * f + k * r, lx: H.x, ly: H.y + (s.id === 'cargo' ? -6 : s.id === 'rescue' ? -4 : 1), lz: H.z, fov: 50 }; }
    T.api('render').setCameraOverride(c); T.render(); T.render(); T.render(); const o = T.api('render').stats(); return { u: T.api('render').canvas().toDataURL('image/jpeg', 0.85), c: o.calls, t: o.triangles };
  }, { s });
  const f = path.join(out, `${n}_${q}.jpg`); fs.writeFileSync(f, Buffer.from(url.u.split(',')[1], 'base64')); console.log(f, url.c, url.t, JSON.stringify(st));
}
console.log(errors.slice(0, 4)); await B.close();
