#!/usr/bin/env node
// קצב נמוך לרכבים ולהולכי רגל רחוקים (vehicles: SLOW, peds: stepAll): מחושבים 10 פעמים בשנייה ומוחלקים. בודק שמה שמצויר לא קופץ, לא קופא
// ולא נכנס לרכב אחר, גם כשהשחקן מתקרב ומתרחק (מעבר בין הקצבים). בנייה בלי הקצב הנמוך — אותן מדידות, להשוואה.
//   TC3D_DIST=<dist> node tests/traffic/smooth.mjs [--shots <תיקייה>]     רצף צילומים של הרחוב ממרחק 100 מ', פריים אחרי פריים
import fs from 'node:fs'; import path from 'node:path';
import { start } from '../qa/world/lib.mjs';
const si = process.argv.indexOf('--shots'), SHOTS = si > 0 ? path.resolve(process.argv[si + 1]) : '';
const g = await start({ view: SHOTS ? [960, 540] : [320, 180], query: 'realidle&nosave&nomenu&tod=12&seed=7' });
const PED_MAX = 40; // נכנס לחנות, קם מספסל, מחליף מדרכה: קפיצה של עד מטר קיימת גם בלי הקצב הנמוך (32–72 בכיכר)
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
await g.ev(() => {
  const T = window.__TC3D, V = T.api('vehicles'), Pl = T.api('player'), Pd = T.api('peds'), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  if (Pl.mode() === 'drive') { Pl.exit(); T.stepOnly(150); }
  window.watch = (n, move) => {
    const was = new Map(), wasP = new Map(), o = { cars: 0, moved: 0, jumps: 0, jump: 0, jumpAt: null, freeze: 0, turn: 0, slow: 0, full: 0, peds: 0, pedJumps: 0, pedJump: 0, pedFreeze: 0, hit: 0, pairs: 0, dist: 0 }, list = [];
    for (let i = 0; i < n; i++) {
      if (move) move(i); T.stepOnly(1);
      V.listInto(list, true); const p = Pl.position();
      for (const v of list) {
        if (v.driver !== 'ai') continue; const b = was.get(v.id), d2 = (v.x - p.x) ** 2 + (v.z - p.z) ** 2;
        if (b && b.i === i - 1) {
          const d = Math.hypot(v.x - b.x, v.z - b.z), lim = Math.max(Math.abs(v.speed), Math.abs(b.v)) / 60; o.dist += d;
          if (d > 0.002) o.cars++;
          if (d > 3) o.moved++; /* הועבר למקום אחר (התנועה ממחזרת רכבים רחוקים) */ else if (d2 > 2025) { const ex = d - lim; if (ex > 0.12) o.jumps++; if (ex > o.jump) { o.jump = ex; o.jumpAt = [v.id, v.type, Math.round(Math.sqrt(d2)), +d.toFixed(3), +lim.toFixed(3)]; } }
          if (d2 > 2025 && Math.abs(v.speed) > 2 && Math.abs(b.v) > 2 && b.d > 0.02 && d < b.d * 0.2) o.freeze++;
          if (d2 > 2025 && d < 3) o.turn = Math.max(o.turn, Math.abs(wrap(v.heading - b.h)));
          b.d = d; b.x = v.x; b.z = v.z; b.v = v.speed; b.h = v.heading; b.i = i;
        } else was.set(v.id, { x: v.x, z: v.z, v: v.speed, h: v.heading, i, d: 0 });
      }
      if (i % 12 === 0) { // רכב בתוך רכב: המרכז של אחד עמוק בתוך המלבן של השני
        const L = list.filter((v) => v.driver === 'ai');
        for (const v of L) for (const w of L) { if (v === w) continue; const dx = w.x - v.x, dz = w.z - v.z; if (dx * dx + dz * dz > 64 || Math.abs(v.y - w.y) > 2) continue; o.pairs++; const c = Math.cos(v.heading), s = Math.sin(v.heading); if (Math.abs(dx * c + dz * s) < 1.2 && Math.abs(-dx * s + dz * c) < 2.4) o.hit++; }
        if (V.slowStats) { const s = V.slowStats(); if (s) { o.slow = Math.max(o.slow, s.slow); o.full = Math.max(o.full, s.full); } }
      }
      for (const a of Pd.near(p.x, p.z, 190)) {
        const b = wasP.get(a.id); if (b && b.i === i - 1) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > 0.0005) o.peds++; if (d < 1.5) { o.pedJump = Math.max(o.pedJump, d); if (d > 0.12) o.pedJumps++; } if (b.d > 0.01 && b.b > 0.01 && d < 0.001) b.f = 1; else { if (b.f && d > 0.01) o.pedFreeze++; b.f = 0; } b.b = b.d; b.d = d; b.x = a.x; b.z = a.z; b.i = i; } else wasP.set(a.id, { x: a.x, z: a.z, i, d: 0, b: 0, f: 0 });
      }
    }
    for (const k of ['jump', 'turn', 'pedJump']) o[k] = +o[k].toFixed(3); o.dist = Math.round(o.dist); return o;
  };
});
for (const [name, at] of [['השוק', [1335, 1832, 0.151]], ['כיכר העיר', [1961, 1720.6, 6.224]]]) {
  await g.ev((at) => { const T = window.__TC3D; T.api('player').teleport(...at); T.stepOnly(900); T.render(); }, at);
  const a = await g.ev(() => window.watch(900));
  // מתקרב ומתרחק: כל שנייה השחקן עובר 35 מ', וכיוון המבט מתחלף
  const b = await g.ev((at) => { const T = window.__TC3D, P = T.api('player'); return window.watch(900, (i) => { if (i % 60 === 0) { const k = [0, 35, 70, 105, 70, 35][(i / 60) % 6]; P.teleport(at[0], at[1] + k, (i / 60) * 1.3); T.render(); } }); }, at);
  for (const [k, o] of [['עומד, 15 שנ\'', a], ['מתקרב ומתרחק, 15 שנ\'', b]]) {
    console.log('  ', name, k, JSON.stringify(o));
    ok(o.cars > 1000, `${name}, ${k}: יש תנועה (${o.cars} תזוזות, עד ${o.slow} בקצב נמוך)`);
    ok(o.jumps <= 2 && o.turn < 0.12, `${name}, ${k}: רכב רחוק לא קופץ (${o.jumps} פעמים, מעבר למהירות שלו עד ${o.jump} מ' בצעד, סיבוב עד ${o.turn})`);
    ok(o.freeze <= o.cars / 2000, `${name}, ${k}: ולא קופא בין הצעדים (${o.freeze})`);
    ok(o.pedJumps <= PED_MAX, `${name}, ${k}: הולכי רגל לא קופצים (${o.pedJumps} פעמים, עד ${o.pedJump} מ')`);
    ok(o.hit === 0, `${name}, ${k}: אף רכב לא בתוך רכב (${o.pairs} מפגשים)`);
  }
}
if (SHOTS) { // רצף: אותו רחוב ממרחק 100 מ' בקירוב, 12 פריימים עוקבים כל 4 צעדים
  fs.mkdirSync(SHOTS, { recursive: true });
  const t = await g.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); P.teleport(1961, 1720.6, 0); T.stepOnly(600); const p = P.position(); let b = null; for (const v of V.list()) { const d = Math.hypot(v.x - p.x, v.z - p.z); if (v.driver === 'ai' && v.speed > 6 && d > 95 && d < 160 && (!b || d < b.d)) b = { id: v.id, d, x: v.x, y: v.y, z: v.z, h: v.heading, type: v.type }; } return b; });
  if (t) { const s = Math.sin(t.h), c = -Math.cos(t.h); await g.ev(([x, y, z, lx, lz]) => window.__TC3D.api('render').setCameraOverride({ position: [x, y, z], target: [lx, y - 6, lz], x, y, z, lx, ly: y - 6, lz, fov: 45 }), [t.x - c * 16 + s * 6, t.y + 8, t.z + s * 16 + c * 6, t.x + s * 6, t.z + c * 6]);
    for (let i = 0; i < 12; i++) { await g.ev(() => { window.__TC3D.stepOnly(4); window.__TC3D.render(); }); await g.page.screenshot({ path: path.join(SHOTS, `f${String(i).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 80 }); } console.log('צילומים:', t.type, Math.round(t.d) + " מ'", SHOTS); } else console.log('אין רכב לצילום');
}
ok(!g.errors.length, 'בלי שגיאות ' + g.errors.slice(0, 2)); await g.end(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
