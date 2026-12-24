#!/usr/bin/env node
// רחבת בית הכנסת הגדול: בכל נקודה פתוחה על הפודיום (מחוץ לקירות) יש רצפה בגובה הרחבה — אין פס שנופלים דרכו 6 מ'.
// צריך dist בנוי (או TC3D_DIST). כחצי דקה.   node tests/world/synagogue_floor.mjs
const { start } = await import('../qa/world/lib.mjs');
const { SYN, F, toWorld } = await import('../../src/systems/city/synagogue/layout.js');
const g = await start({});
await g.step(10);
const { hall: H, wing: W, podium: P, tower: T } = SYN, m = 0.8 + 0.3, tv = H.v - T.half + 1.2, ts = H.s1 - T.half + 1.2;
const wall = (v, s) => { const a = Math.abs(v); return (a < H.v + m && s > H.s0 - m && s < H.s1 + m) || (a < W.v1 + m && s > W.s0 - m && s < W.s1 + m) || (Math.abs(a - tv) < T.half + 0.9 && Math.abs(Math.abs(s) - ts) < T.half + 0.9); };
const pts = [];
for (let v = -P.v + 0.7; v <= P.v - 0.7; v += 0.25) for (let s = P.s0 + 0.7; s <= P.s1 - 0.7; s += 0.25) if (!wall(v, s)) pts.push([v, s, ...toWorld(v, s)]);
const y = await g.ev((q) => q.map((p) => window.__TC3D.api('world').raycastGround(p[2], p[3])), pts);
const bad = pts.filter((_, i) => !(Math.abs(y[i] - F) < 0.3));
console.log(`${bad.length ? '✘' : '✔'} רצפה רציפה על הפודיום — ${pts.length} נקודות, ${bad.length} חורים${bad.length ? ' · למשל (v,s) ' + bad.filter((_, i) => i % Math.ceil(bad.length / 6) === 0).map((p) => p.slice(0, 2).map((n) => n.toFixed(1)).join(',')).join(' | ') : ''}`);
await g.end();
process.exit(bad.length ? 1 : 0);
