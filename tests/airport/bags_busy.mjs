#!/usr/bin/env node
// אולם המיון בעומס: 11 עמדות, מטוס חדש בכל עמדה 45 שנ' אחרי שהקודם יצא (יותר מ-45 תנועות ב-30 דקות). בלי דפדפן, שניות.
// בודק: כל המזוודות עולות, הרכבות באולם לא נפגשות ולא נתקעות, וכמה זמן מטוס מחכה למזוודות מעבר ללוח.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), I = (p) => import(path.join(ROOT, 'src/systems/traffic/airport', p)), MIN = +(process.argv[2] || 60);
const { airportLayout, PLANE_INFO, standOriginZ } = await I('layout.js'), { createGroundSim } = await I('ground/sim.js'), { BAYS } = await import(path.join(ROOT, 'src/shared/bag_hall.js'));
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const L = airportLayout(w), mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let bad = 0, n = 0, crash = new Map(), stuck = 0; const ok = (a, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${a}${i ? ' — ' + i : ''}`); };
const g = createGroundSim({ layout: L, rng: mul(9), emit() {} }), S = L.stands.filter((s) => BAYS.some((b) => b.id === s.id)).map((s, i) => ({ s, p: null, t: -i * 47 })), planes = [], dt = 1 / 15, waits = [], diff = [], still = new Map();
for (let i = 0, T = 0; (T = i * dt) < MIN * 60; i++) {
  for (const q of S) {
    q.t += dt; const p = q.p;
    if (!p) { if (q.t > 45) { const type = q.s.types[n % q.s.types.length], I2 = PLANE_INFO[type], zo = standOriginZ(q.s, type); q.p = { id: 'B' + ++n, type, info: I2, stand: q.s, phase: 'approach', t: 0, x: 0, z: 0, nx: 0, nz: 0, y: 300, heading: 0, v: 60, zo }; planes.push(q.p); q.t = 0; } continue; }
    p.t += dt; const go = (f) => { p.phase = f; q.t = 0; };
    if (p.phase === 'approach' && q.t > 110) go('rollout'); else if (p.phase === 'rollout' && q.t > 80) { Object.assign(p, { x: q.s.x, z: p.zo + p.info.mainZ, nx: q.s.x, nz: p.zo, y: L.ground + 0.07 }); go('docking'); } else if (p.phase === 'docking' && q.t > 22) { p.t = 22; go('parked'); }
    else if (p.phase === 'parked' && g.ready(p)) { const st = g.snapshot().stands.find((e) => e.plane === p.id); waits.push(Math.round(st.t)); if (st.bags[1] !== st.bags[2] && st.bags[1] < st.bags[2]) diff.push(st); go('gone'); planes.splice(planes.indexOf(p), 1); g.drop && g.drop(p); q.p = null; }
  }
  g.update(dt, [...planes]); if (i % 8) continue;
  const H = g.debug().vehicles.filter((v) => v.kind === 'train' && v.z < L.terminal.zFace + 2);
  const Q = g.bags.trains().filter((q) => q.parts[0][1] < 110);   // באולם, בדלת ובתור שלפניה for (const a of Q) for (const b of Q) if (a.id < b.id) for (const p of a.parts) for (const r of b.parts) if (Math.hypot(p[0] - r[0], p[1] - r[1]) < 1.55 && !crash.has(a.id + b.id)) crash.set(a.id + b.id, `${a.name}/${b.name} ${p.map(Math.round)} t${Math.round(T)}`);
  for (const a of H) { const q = still.get(a.id); if (!q || Math.hypot(q.x - a.x, q.z - a.z) > 0.5) still.set(a.id, { x: a.x, z: a.z, t: T }); else if (T - q.t > 150) { stuck++; q.t = T; console.log('תקוע', a.name, a.state, Math.round(T), Math.round(a.x - 1900), Math.round(a.z - 3376)); } }
}
waits.sort((a, b) => a - b); const X = g.bags.flow.total;
ok('קצב', waits.length > MIN * 0.75, `${waits.length} יציאות ב-${MIN} דק'`); ok('כל מטוס יצא עם כל המזוודות', !diff.length, String(diff.length)); ok('נמסרו = מוינו = עלו', X.sorted === X.carted && X.carted >= X.left, JSON.stringify(X)); ok('הרכבות באולם לא נפגשות', !crash.size, [...crash.values()].slice(0, 8).join(' | ')); ok('אף רכבת לא תקועה מעל 150 שנ\'', !stuck, String(stuck));
console.log(`זמן בעמדה עד "מוכן": חציון ${waits[waits.length >> 1]}, הארוך ${waits[waits.length - 1]} שנ'`); process.exitCode = bad ? 1 : 0;
