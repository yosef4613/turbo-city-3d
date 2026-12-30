#!/usr/bin/env node
// m16→m17: הרכב שנשאר בנתיב של המשאית עובר לשול; מי שחוסם מקבל כיוון ("זוז אחורה"), ואחרי 25 שנ' המשאית עוקפת.
// m18: "ניתקת אותם" רק כשאין ניידת מול העיניים. m20: ברכב — הסמן על הכביש, לא מעבר למים.
// שימוש: node tests/missions/m17_block.mjs <dist>
import { open } from './probe_lib.mjs';
const h = await open(process.argv[2] || process.env.TC3D_DIST || 'dist'); let bad = 0;
const ok = (n, c, i) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n} — ${JSON.stringify(i)}`); };
const lib = () => { const T = window.__TC3D; window.M = T.api('missions'); window.P = T.api('player'); window.V = T.api('vehicles'); window.T = T; };
await h.ev(lib);
let r = await h.ev(() => {
  if (P.vehicle()) { P.exit(true); T.step(5); }
  P.teleport(1394, 2760, 0); const c = V.spawn('sedan', { x: 1405, z: 2805.6, heading: -1.6 }, { driver: 'none' }); T.step(5);
  M.start('m17', { force: true, cut: true }); T.step(30); const v = V.get(c); return { z: +v.z.toFixed(1), step: M.active().stepId };
});
ok('m17: הרכב שנשאר בנתיב עבר לשול', r.z < 2798, r);
r = await h.ev(() => {
  M.start('m17', { force: true, from: 1 }); T.step(5); const c = V.spawn('sedan', { x: 1392, z: 2805.6, heading: -Math.PI / 2 }, { driver: 'none' }); P.teleport(1392, 2800, 0); T.step(5); P.enter(c, true); T.step(30);
  const seen = [], o = { car: c, t: 0 }; let truck = null, minD = 1e9, hit = 0;
  for (let i = 0; i < 240; i++) {
    T.step(15); const a = M.active(); if (!a || a.stepId !== 'm17.s2') { o.end = a && a.stepId; break; }
    if (seen[seen.length - 1] !== a.objective) seen.push(a.objective);
    const me = V.get(c); truck = V.list().filter((v) => v.type === 'truck' && Math.hypot(v.x - me.x, v.z - me.z) < 120).sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z))[0];
    if (truck) { o.t = i / 4; o.gap = +(truck.x - me.x).toFixed(1); minD = Math.min(minD, Math.hypot(truck.x - me.x, truck.z - me.z)); if (o.gap > 25) break; }
  }
  o.hit = T.events(300).filter((e) => e.type === 'vehicle:collision' && (e.payload.vid === c || e.payload.otherVid === c)).map((e) => +(e.payload.impulse || 0).toFixed(1)); o.min = +minD.toFixed(1); o.seen = seen.slice(0, 6); return o;
});
ok('m17: מי שחוסם מקבל כיוון', r.seen.some((s) => /זוז (קדימה|אחורה|ימינה|שמאלה), אתה חוסם/.test(s)), r.seen);
ok('m17: לא זז — המשאית עוקפת ולא נתקעת', r.gap > 25 && r.t < 55, { t: r.t, gap: r.gap, min: r.min, hit: r.hit, end: r.end });
r = await h.ev(() => {
  if (P.vehicle()) P.exit(true); T.step(10); const p = P.position(); M.start('m18', { force: true, from: 0 }); T.step(20);
  const c = V.spawn('sedan', { x: 1700, z: 2801, heading: 1.57 }, { driver: 'none' }); const q = P.position(); V.teleport(c, { x: q.x + 4, z: q.z, heading: 0 }); T.step(5); P.enter(c, true); T.step(60);
  const me = V.get(c), cop = V.spawn('police', { x: me.x + 14, z: me.z, heading: 0 }, { driver: 'none' }); T.step(30);
  T.api('police').clear('mission'); T.step(60); const near = M.active().objective; const k0 = M.active().phase; V.despawn(cop); for (const v of V.list()) if (/^police/.test(v.type)) V.despawn(v.id); T.step(60); return { near, k0, after: M.active().objective, step: M.active().stepId };
});
ok('m18: ניידת מול העיניים — עוד לא "ניתקת אותם"', r.near === 'התרחק מהניידות', r);
ok('m18: הניידת איננה — "ניתקת אותם"', r.after === 'ניתקת אותם' || r.step === 'm18.s2', r);
r = await h.ev(() => {
  if (P.vehicle()) P.exit(true); T.step(5); P.teleport(1000, 1236, 0); M.start('m20', { force: true, cut: true }); T.step(30);
  const c = V.spawn('sedan', { x: 981, z: 1225, heading: 0 }, { driver: 'none' }); T.step(5); P.enter(c, true); T.step(30); const a = M.active(), W = T.api('world'); let wet = 0; const v = V.get(c), n = 20;
  for (let i = 0; i <= n; i++) if (W.isWater(v.x + (a.target.x - v.x) * i / n, v.z + (a.target.z - v.z) * i / n)) wet++;
  return { step: a.stepId, obj: a.objective, target: a.target, wet };
});
ok('m20: ברכב, ליד המרינה — הסמן על הכביש', r.step === 'm20.s0' && !r.wet && /המרינה/.test(r.target.label || ''), r);
ok('אין שגיאות בקונסול', !h.errors.length, h.errors.slice(0, 2));
await h.close(); process.exit(bad ? 1 : 0);
