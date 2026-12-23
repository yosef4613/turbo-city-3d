#!/usr/bin/env node
// "זבוב" הנהיגה: עשרות נקודות על כבישים, גשרים, צמתים, קצוות מפה ומים — הצבה ונסיעה קצרה בקלט אקראי (זרע קבוע).
// בודק בכל צעד: אין NaN, אין נפילה מתחת לקרקע/לסיפון, אין ריחוף, אין קפיצת מהירות בלי מגע, ובסוף — הרכב לא לכוד.
// שימוש: node tests/qa/world/nav_fly.mjs [--n 60] [--seed 7] [--types sedan,bus,motorbike] [--sec 4]
import fs from 'node:fs';
import path from 'node:path';
import { drive } from './nav_lib.mjs';
import { ROOT } from './lib.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const N = Number(arg('n', 60)), SEED = Number(arg('seed', 7)), SEC = Number(arg('sec', 4));
const TYPES = arg('types', 'sedan,motorbike,truck,sport,jeep,bus,atv,pickup').split(',');
let rs = SEED >>> 0; const rnd = () => ((rs = (rs * 1664525 + 1013904223) >>> 0) / 4294967296);

// הנקודות מתוך הנתונים: מהגשרים, מהצמתים, מכבישים רגילים, מהקצוות ומחוץ לכביש
const w = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world/world.json'), 'utf8'));
const edges = w.roads.edges;
const ptsOf = (e) => e.pts || e.points || e.path;
const pts = [];
const onEdge = (e, t, kind, lane = 0) => {
  const P = ptsOf(e); let L = 0; const seg = [];
  for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(d); L += d; }
  let r = t * L, i = 0; while (i < seg.length - 1 && r > seg[i]) r -= seg[i++];
  const a = P[i], b = P[i + 1], k = seg[i] ? Math.min(1, r / seg[i]) : 0, h = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
  pts.push({ kind, id: e.id, x: a[0] + (b[0] - a[0]) * k + Math.cos(h) * lane, z: a[1] + (b[1] - a[1]) * k + Math.sin(h) * lane, heading: rnd() < 0.5 ? h : h + Math.PI });
};
const br = edges.filter((e) => e.bridge), plain = edges.filter((e) => !e.bridge);
const only = arg('only', null);
for (let i = 0; i < N; i++) {
  const m = i % 5;
  if (m === 0) onEdge(br[Math.floor(rnd() * br.length)], rnd(), 'גשר', (rnd() - 0.5) * 6);
  else if (m === 1) onEdge(plain[Math.floor(rnd() * plain.length)], rnd() < 0.5 ? 0.01 : 0.99, 'צומת', 1.5);
  else if (m === 2) onEdge(plain[Math.floor(rnd() * plain.length)], rnd(), 'כביש', (rnd() - 0.5) * 8);
  else if (m === 3) { const s = Math.floor(rnd() * 4), u = 20 + rnd() * 3960, e = 8 + rnd() * 40; pts.push({ kind: 'קצה', x: s === 0 ? e : s === 1 ? 4000 - e : u, z: s === 2 ? e : s === 3 ? 4000 - e : u, heading: rnd() * 6.28 }); }
  else pts.push({ kind: 'שטח', x: 100 + rnd() * 3800, z: 100 + rnd() * 3800, heading: rnd() * 6.28 });
}
const g = await drive({ view: [320, 200] });
await g.ev(() => window.__NAV.sky(true));
const bad = [], stat = {};
const t0 = Date.now();
for (let i = 0; i < pts.length; i++) {
  const p = pts[i], type = TYPES[i % TYPES.length];
  if (only && String(i) !== only) { for (let k = 0; k < Math.ceil((SEC * 60) / 24) * 4; k++) rnd(); continue; }
  const plan = [];
  for (let k = 0; k < Math.ceil((SEC * 60) / 24); k++) {
    const a = [], r = rnd(), s = rnd(), b = rnd(), c = rnd();
    a.push(r < 0.75 ? 'up' : r < 0.9 ? 'down' : 'up');
    if (s < 0.25) a.push('left'); else if (s < 0.5) a.push('right');
    if (b < 0.12) a.push('handbrake');
    if (c < 0.3) a.push('boost');
    plan.push([a, 24]);
  }
  const r = await g.ev(([type, p, plan]) => {
    const T = window.__TC3D, N = window.__NAV, W = T.api('world');
    const inBox = (T.api('city').collidersNear(p.x, p.z, 1) || []).some((b) => !b.rail && p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ);
    if (inBox) return { skip: 'בתוך בניין' };
    if (!N.sit(type, p, { clear: 14 })) return { err: 'לא נכנס לרכב' };
    let hits = 0, resc = [];
    const seq0 = (T.events(1)[0] || { seq: 0 }).seq;
    const out = { min: 9, max: -9, jump: 0, maxTilt: 0, nan: 0, vy: 0 };
    let last = N.sample(), lastBad = null;
    const spawnGap = last.y - last.g;
    let n = 0;
    for (const [acts, k] of plan) {
      T.input.clear(); for (const a of acts) T.input.hold(a);
      for (let j = 0; j < k; j++) {
        T.stepOnly(1); n++;
        const s = N.sample();
        if (!s || ![s.x, s.y, s.z, s.h, s.kmh].every(Number.isFinite)) { out.nan++; continue; }
        const dy = s.y - s.g;
        const moved = Math.hypot(s.x - last.x, s.z - last.z);
        if (moved < 6) {
          if (!s.wet && dy < out.min) { out.min = dy; out.minAt = [n, +s.x.toFixed(1), +s.y.toFixed(2), +s.z.toFixed(1), +s.g.toFixed(2), +s.t.toFixed(2), s.kmh | 0]; }
          if (dy > out.max) { out.max = dy; out.maxAt = [n, +s.x.toFixed(1), +s.y.toFixed(2), +s.z.toFixed(1), +s.g.toFixed(2), s.kmh | 0]; }
          const dv = Math.abs(s.kmh - last.kmh) / 3.6; if (dv > out.jump) { out.jump = dv; out.jumpAt = [n, last.kmh | 0, s.kmh | 0, +s.x.toFixed(1), +s.z.toFixed(1)]; }
          out.vy = Math.max(out.vy, Math.abs(s.y - last.y) * 60);
          const tilt = Math.max(Math.abs(s.pitch), Math.abs(s.roll), s.upY < 0 ? 180 : 0); if (tilt > out.maxTilt) { out.maxTilt = tilt; out.tiltAt = [n, +s.x.toFixed(1), +s.z.toFixed(1), s.kmh | 0]; }
        }
        last = s;
      }
    }
    // לכוד? עוצרים, ואז גז 2.5 שנ' / רוורס 2.5 שנ' (ישר ועם הגה)
    N.run([[['handbrake'], 50]]);
    const e0 = N.sample();
    let free = 0;
    for (const acts of [['up'], ['down'], ['down', 'left'], ['up', 'right']]) { const a = N.sample(); N.run([[acts, 110], [['handbrake'], 20]]); const b = N.sample(); if (b) free = Math.max(free, Math.hypot(a.x - b.x, a.z - b.z)); if (free > 2) break; }
    for (const e of T.events(400)) if (e.seq > seq0) { if (e.type === 'vehicle:collision' && e.payload.vid === N.vid) hits++; if (e.type.startsWith('player:unstuck') || e.type === 'player:rescued' || e.type === 'player:recovered') resc.push(e.payload.reason || e.payload.kind); }
    return { spawnGap, ...out, free, hits, resc, wet: e0 && e0.wet, dmg: e0 && +e0.dmg.toFixed(2), end: e0 && [e0.x | 0, +e0.y.toFixed(1), e0.z | 0] };
  }, [type, p, plan]);
  if (r.skip) continue;
  const why = [];
  if (r.err) why.push(r.err);
  else {
    if (r.nan) why.push('NaN');
    if (Math.abs(r.spawnGap) > 0.35 && !r.wet) why.push('הוצב ' + r.spawnGap.toFixed(2));
    if (r.min < -0.45) why.push(`מתחת לקרקע ${r.min.toFixed(2)} @${r.minAt}`);
    if (r.max > 2.5) why.push(`ריחוף ${r.max.toFixed(1)} @${r.maxAt}`);
    if (r.jump > 4 && !r.hits) why.push(`קפיצת מהירות ${r.jump.toFixed(1)} @${r.jumpAt}`);
    if (r.jump > 14) why.push(`מכה ${r.jump.toFixed(1)} @${r.jumpAt}`);
    if (r.maxTilt > 50) why.push(`נטייה ${r.maxTilt | 0}° @${r.tiltAt}`);
    if (r.free < 1.5 && !r.wet && !r.resc.length) why.push(`לכוד (${r.free.toFixed(1)} מ') @${r.end}`);
    if (r.resc.length) why.push('חילוץ: ' + r.resc.join(','));
  }
  stat[p.kind] = (stat[p.kind] || 0) + 1;
  if (why.length) { bad.push([i, p.kind, type]); console.log(`#${i} ${p.kind} ${type} (${p.x.toFixed(0)}, ${p.z.toFixed(0)}, ${p.heading.toFixed(2)}) ${why.join(' · ')} ${r.wet ? '[מים]' : ''}`); }
}
console.log(`זבוב: ${pts.length} נקודות, ${JSON.stringify(stat)}, חריגות ${bad.length}, ${((Date.now() - t0) / 1000).toFixed(0)} שנ', שגיאות ${g.errors.length} ${g.errors.slice(0, 2).join(' | ')}`);
await g.end();
