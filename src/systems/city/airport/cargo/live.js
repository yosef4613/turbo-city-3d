// מי שעובד במסוף (r10-cargo): שמונה עובדים ושומר (peds/standers.js — קריאת ציור אחת, שתיים כשעומדים ממש לידם, רק עד 150 מ'),
// ומלגזה אחת שנוסעת בלולאה בין המדפים למסוע ולשערים. המלגזה היא פריט ברשת התפאורה המשותפת (env.pull): בלי קריאת ציור משלה,
// ובלי עדכון כשהשחקן רחוק. היא עוצרת לשחקן ולרכב שלו, ועוצרת אותו כמו קיר.
import * as THREE from 'three';
import { CARGO } from '../../../../shared/airfield_ext.js';
import { createStanders } from '../../../peds/standers.js';
import { makeLook } from '../../../peds/sim.js';
import { F as PF, HELMET, POSE, STYLE } from '../../../peds/mesh.js';
import { pallet as palletGeo, truckBody, truckForks, truckMast } from '../../../port/life_mesh.js';
import { partOf } from '../../pull.js';
import { K } from '../../materials.js';
import { filletPath, sampleAt } from '../layout.js';
import { P } from './inside.js';

const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, H = CARGO.hall, CX = (H.x0 + H.x1) / 2, CZ = (H.z0 + H.z1) / 2;
const SEE = 230, WAKE = 150; // מצלמה / שחקן, מ' ממרכז האולם
function look(i, guard, office) {
  const L = makeLook(9700 + i * 7919, false, i % 5 === 4 ? 'old' : 'man'); L.pat = 0; L.stoop = 0; L.pants = lin(['#1f2b3d', '#30343a', '#3b3a33'][i % 3]); L.shirt = lin(['#26364f', '#3e5a7d', '#4c5358', '#22313c'][i % 4]);
  if (office) { L.flags = (L.flags & (PF.BEARD | PF.GLASSES | PF.PEOT)) | PF.KIPPAH | PF.TUCK; L.shirt = lin('#e9eef2'); L.style = 0; return L; }
  L.flags = (L.flags & (PF.BEARD | PF.GLASSES | PF.PEOT | PF.TZITZIT)) | PF.VEST | (guard ? PF.CAP : HELMET); L.style = STYLE.HIVIS; L.coat = lin(guard ? '#e8d21c' : i % 3 ? '#f07a1a' : '#e8d21c'); L.acc = lin(guard ? '#123C6B' : ['#f4f5f3', '#f0b818', '#1f6fb0'][i % 3]); return L;
}
/** העובדים: [x, z, כיוון (0 = דרומה), מה הוא עושה]. ‏y — מעל הרצפה */
const MEN = [
  { x: 1469.6, z: 3426.2, yaw: -Math.PI / 2, office: true, pose: 'TALK' }, { x: 1474.0, z: 3429.2, yaw: Math.PI / 2, office: true, sit: true, y: 0.02 },
  { x: 1449.4, z: 3441.7, yaw: Math.PI, pose: 'NONE' }, { x: 1447.1, z: 3446.0, yaw: -0.9, pose: 'TALK' }, { x: 1427.4, z: 3454.6, yaw: -Math.PI / 2, pose: 'CART' }, { x: 1422.9, z: 3454.2, yaw: Math.PI / 2, pose: 'CARRY' },
  { x: 1435.2, z: 3424.6, yaw: 2.4, pose: 'NONE', y: P.dock.y - 0.1 }, { x: 1439.6, z: 3466.2, yaw: -0.5, pose: 'NONE' }, { x: 1442.6, z: 3470.6, yaw: 0.2, pose: 'NONE', out: true },
];

/** המלגזה לא יוצאת מהאולם: אותו אור אפוי כמו כל מה שבפנים */
function indoor(geo) {
  const n = geo.attributes.position.count, N = geo.attributes.normal, Q = geo.attributes.color, par = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { par[i * 4] = K.INDOOR; par[i * 4 + 2] = 3; const y = N.getY(i), f = y > 0.5 ? 1 : y < -0.5 ? 0.45 : 0.68 + 0.16 * Math.abs(N.getX(i)); Q.setXYZ(i, Q.getX(i) * f, Q.getY(i) * f, Q.getZ(i) * f); }
  geo.setAttribute('aPar', new THREE.Float32BufferAttribute(par, 4)); return geo;
}
export function buildLive(kit, ctx) {
  const { G, env } = kit, yF = G + 0.1, list = MEN.map((m, i) => ({ x: m.x, z: m.z, y: yF + (m.y || 0), yaw: m.yaw, sit: !!m.sit, pose: POSE[m.pose || 'NONE'], L: look(i, false, m.office) })), q = CARGO.gate;
  { const r = [Math.cos(q.h), Math.sin(q.h)], x = q.x + r[0] * 1.45, z = q.z + r[1] * 1.45; void x; void z; const f = [Math.sin(q.h), -Math.cos(q.h)], gx = q.x - f[0] * 2.1 + r[0] * 0.1, gz = q.z - f[1] * 2.1 + r[1] * 0.1; list.push({ x: gx, z: gz, y: G + 0.24, yaw: Math.atan2(-f[0] + r[0] * 0.5, -f[1] + r[1] * 0.5), pose: POSE.NONE, L: look(20, true) }); }
  const men = createStanders(list, 'cargo-men'); men.group.visible = false;
  // ---------- המלגזה ----------
  const pull = env.pull, path = filletPath([[1413.1, 3446], [1413.1, 3434.3], [1420.1, 3434.3], [1436, 3434.3], [1436, 3463.9], [1420.1, 3463.9], [1413.1, 3463.9], [1413.1, 3446]], 2.9, 0.5), LEN = path[path.length - 1].s;
  const T = { s: 0, v: 0, x: 1413.1, z: 3446, h: 0, wait: 3, lift: 0.07, n: 0, blocked: false }, STOPS = [[0, 5, 1.4], [LEN * 0.34, 4, 0.5], [LEN * 0.66, 3.5, 0.07]]; // [היכן, כמה שניות, גובה השיניים]
  const items = []; if (pull) { const mk = (k, build) => pull.kindOf('cargo-fork-' + k, () => { const geo = indoor(build()), a = partOf(geo); geo.dispose(); return [a]; }), I = new THREE.Matrix4(); for (const [k, b] of [['body', truckBody], ['mast', truckMast], ['forks', truckForks], ['pal', () => palletGeo(1)]]) items.push(pull.add(mk(k, b), I, null, 4, k === 'body')); }
  const m = new THREE.Matrix4(), e = new THREE.Euler(), qt = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const draw = () => { if (!items.length) return; qt.setFromEuler(e.set(0, -T.h, 0)); const put = (i, y, back = 0) => { m.compose(p.set(T.x + Math.sin(T.h) * back, yF + y, T.z - Math.cos(T.h) * back), qt, one); pull.setMatrix(items[i], m.elements); }; put(0, 0); put(1, T.lift * 0.5); put(2, T.lift); put(3, T.lift, 1.15); };
  draw();
  let solidB = null, sx = NaN, sz = NaN, seen = 0, stop = 0, at = {}; const C0 = () => { try { return ctx.api('city'); } catch { return null; } };
  const drop = () => { if (solidB) { const c = C0(); if (c && c.removeSolid) c.removeSolid(solidB); solidB = null; sx = NaN; } };
  const wall = () => { if (Math.hypot(T.x - sx, T.z - sz) < 0.12) return; const c = C0(); if (!c || !c.addSolid) return; drop(); sx = T.x; sz = T.z; const s = Math.abs(Math.sin(T.h)), k = Math.abs(Math.cos(T.h)), hx = 0.62 * k + 1.75 * s, hz = 1.75 * k + 0.62 * s; solidB = c.addSolid({ minX: T.x - hx, maxX: T.x + hx, minZ: T.z - hz, maxZ: T.z + hz, y0: G - 0.3, y1: G + 2.2, id: 'cargo-forklift', rail: false }); };
  function step(dt) {
    let pl = null; try { const A = ctx.api('player'); pl = A && A.position ? A.position() : null; } catch { pl = null; }
    if (!pl || Math.hypot(pl.x - CX, pl.z - CZ) > WAKE) { if (seen) { seen = 0; drop(); } return; }
    seen = 1; if (T.wait > 0) { T.wait -= dt; T.lift += Math.max(-dt * 0.5, Math.min(dt * 0.5, (T.wait > 1.6 ? STOPS[stop][2] : 0.07) - T.lift)); draw(); wall(); if (T.wait <= 0) stop = (stop + 1) % STOPS.length; return; }
    // מי שעומד לפניה: השחקן, ברגל או ברכב
    const dx = pl.x - T.x, dz = pl.z - T.z, a = dx * Math.sin(T.h) - dz * Math.cos(T.h), b = Math.abs(dx * Math.cos(T.h) + dz * Math.sin(T.h)); T.blocked = a > -0.6 && a < 5.2 && b < 1.9;
    const goal = stop === 0 ? LEN : STOPS[stop][0], left = goal - T.s, bend = Math.abs(Math.sin(sampleAt(path, Math.min(LEN, T.s + 1.6), {}).h - T.h)), want = T.blocked ? 0 : Math.min(2.3 - bend * 1.5, Math.sqrt(Math.max(0.02, 1.6 * left)));
    T.v += Math.max(-4 * dt, Math.min(1.1 * dt, want - T.v)); T.s += T.v * dt; if (left < 0.06) { T.s = goal >= LEN - 0.01 ? 0 : goal; if (T.s === 0) T.n++; T.v = 0; T.wait = STOPS[stop][1]; }
    at = sampleAt(path, T.s, at); T.x = at.x; T.z = at.z; T.h = at.h; draw(); wall();
  }
  return {
    group: men.group, step, P, men: list,
    frame(night, t, cam) { const d = cam ? Math.min(Math.hypot(cam.x - CX, cam.z - CZ), Math.hypot(cam.x - q.x, cam.z - q.z)) : 0; men.group.visible = d < SEE; if (d < SEE) { men.frame(night, t, cam); men.group.visible = men.count() > 0; } },
    fork: () => ({ ...T, stop, len: LEN }),
  };
}
