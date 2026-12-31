// המטווח (r9-base): פגזי אימון על לוחות וחביות. התותח יורה רק כשהטנק בתוך המטווח וכשהוא מכוון מערבה, אל המטרות. הפגז בודק פגיעה במטרות ובקרקע
// בלבד, ונעלם בגבול המטווח: הוא לא יכול לפגוע באדם, ברכב או בבניין.
import * as THREE from 'three';
import { RANGE, BASE } from '../../shared/airbase.js';
import { makeMaterials, K } from '../city/materials.js';
import { Geo, createKit } from '../farm/site_kit.js';
import { FR } from './site.js';

const SPEED = 190, G = 9.81, RELOAD = 1.5, ROUND = 60; export const RANGE_MEDALS = [18, 12, 7];
// [סוג, x, z, תנועה]
const SETUP = [['p', 1112, 292], ['p', 1096, 318], ['p', 1106, 352], ['p', 1090, 384], ['b', 1130, 304], ['b', 1126, 337], ['b', 1130, 372], ['b', 1100, 336], ['b', 1076, 300], ['b', 1072, 366], ['m', 1066, 320, 22], ['m', 1058, 356, -22]];
export function createRange({ ctx, call, A, H, inRange }) {
  const group = new THREE.Group(); group.name = 'airbase-range'; group.visible = false; let MATS = null, T = [], shells = [], cool = 0, t = 0, flash = null, round = null, over = null, warnAt = -9;
  const puff = (x, y, z, vx, vy, vz, c) => call('vehicles', 'smokeAt', { x, y, z, vx, vy, vz, life: 0, max: 1.3 + Math.random() * 0.8, s0: 0.6, s1: 3.2, a0: 0.55, rot: Math.random() * 6, vr: 0.3, seed: Math.random(), drag: 1.6, lift: 0.5, r: c[0], g: c[1], b: c[2] });
  function build() {
    if (MATS) return; MATS = makeMaterials(); const k = createKit(() => 0, FR), P0 = [K.PLAIN, 0, 3, 0], geo = {};
    { const g = new Geo(2048); k.g = g; k.box(0, 0, 0, 0.16, 0.16, 1.1, '#6b4e33'); k.box(0, 0, 1.1, 0.1, 2.5, 2.5, '#efe9d8'); const disc = (r, c, o) => { const n = 20; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; k.face([[o, 2.35, 0], [o, 2.35 + Math.sin(a) * r, Math.cos(a) * r], [o, 2.35 + Math.sin(b) * r, Math.cos(b) * r], [o, 2.35 + Math.sin(b) * r, Math.cos(b) * r]], [1, 0, 0], c); } }; disc(1.1, '#c8312b', 0.06); disc(0.74, '#f3efe2', 0.07); disc(0.38, '#c8312b', 0.08); geo.p = geo.m = g.build(); }
    { const g = new Geo(2048); k.g = g; for (const [y, z, c] of [[0, -0.45, '#c8312b'], [0, 0.45, '#3a6ea5'], [1.02, 0, '#e2b530']]) { k.cyl(0, z, y, 0.42, 0.42, 0.98, 12, c); k.cyl(0, z, y + 0.3, 0.435, 0.435, 0.07, 12, '#f3efe2', P0, { noTop: true }); k.cyl(0, z, y + 0.62, 0.435, 0.435, 0.07, 12, '#f3efe2', P0, { noTop: true }); } geo.b = g.build(); }
    T = SETUP.map(([kind, x, z, mv]) => { const m = new THREE.Mesh(geo[kind], MATS.facade); m.castShadow = true; m.receiveShadow = true; m.position.set(x, H(x, z), z); group.add(m); return { kind, x, z, z0: z, mv: mv || 0, m, down: 0, hit: 0, y: H(x, z) }; });
    flash = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffcf6a', fog: false })); flash.visible = false; group.add(flash);
  }
  const hitBox = (q, x, y, z) => (q.kind === 'b' ? Math.abs(x - q.x) < 0.9 && Math.abs(z - q.z) < 1.15 && y < q.y + 2.2 : Math.abs(x - q.x) < 0.9 && Math.abs(z - q.z) < 1.4 && y > q.y + 0.8 && y < q.y + 3.8);
  return {
    group, build, round: () => round, over: () => { const o = over; over = null; return o; }, shells: () => shells.length, targets: () => T.map((q) => ({ x: q.x, y: q.y + (q.kind === 'b' ? 1 : 2.35), z: q.z, up: !q.down })), ready: () => cool <= 0,
    /** יורים. מחזיר true, או הסיבה */
    fire(vid) {
      if (!inRange()) { if (t - warnAt < 3) return ''; warnAt = t; return 'התותח נעול. יורים רק במטווח'; } if (cool > 0) return ''; const m = call('vehicles', 'muzzle', vid); if (!m) return '';
      if (m.dx > -0.6) { if (t - warnAt < 2) return ''; warnAt = t; return 'לכוון מערבה, אל המטרות'; } cool = RELOAD; if (!round) round = { t: ROUND, hits: 0, shots: 0 }; round.shots++; call('vehicles', 'recoil', vid); shells.push({ x: m.x, y: m.y, z: m.z, vx: m.dx * SPEED, vy: m.dy * SPEED, vz: m.dz * SPEED, t: 0 });
      for (let i = 0; i < 7; i++) puff(m.x + m.dx * i * 0.35, m.y, m.z + m.dz * i * 0.35, m.dx * (9 - i), 0.6 + Math.random(), m.dz * (9 - i) + (Math.random() - 0.5) * 3, [0.86, 0.84, 0.78]); call('audio', 'play', 'boom', { x: m.x, y: m.y, z: m.z, volume: 0.75, rate: 1.1 }); call('player', 'shake', 0.35); ctx.emit('airbase:shot', {}); return true;
    },
    reset() { round = null; for (const q of T) { q.down = 0; q.hit = 0; } },
    step(dt) {
      t += dt; cool = Math.max(0, cool - dt); if (round) { round.t -= dt; if (round.t <= 0 && !shells.length) { over = { hits: round.hits, shots: round.shots }; round = null; } }
      for (const q of T) { if (q.mv) { q.z = q.z0 + Math.sin(t * 0.42) * q.mv; } if (q.hit) { q.down = Math.min(1, q.down + dt * 3.4); if ((q.hit += dt) > 7.5) { q.hit = 0; } } else if (q.down) q.down = Math.max(0, q.down - dt * 1.4); }
      for (let i = shells.length - 1; i >= 0; i--) {
        const s = shells[i]; s.t += dt; let dead = false; const n = 8, h = dt / n;
        for (let j = 0; j < n && !dead; j++) { s.vy -= G * h; s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h; const q = T.find((o) => !o.hit && hitBox(o, s.x, s.y, s.z));
          if (q) { q.hit = 0.01; dead = true; if (round) round.hits++; const c = q.kind === 'b' ? [0.98, 0.62, 0.12] : q.kind === 'm' ? [0.35, 0.72, 0.95] : [0.95, 0.36, 0.3]; for (let k = 0; k < 16; k++) puff(q.x, q.y + 1.2 + Math.random(), q.z, (Math.random() - 0.5) * 7 - 2, 1.5 + Math.random() * 4, (Math.random() - 0.5) * 7, c); call('audio', 'play', 'pop', { x: q.x, y: q.y + 1, z: q.z, volume: 1, rate: 0.6 }); ctx.emit('airbase:hit', { kind: q.kind }); }
          else if (s.x < RANGE.x0 - 34 || s.z < RANGE.z0 - 6 || s.z > RANGE.z1 + 6 || s.x > RANGE.x1 + 12 || s.y > BASE.y + 60 || s.t > 4) dead = true; else { const g = H(s.x, s.z); if (s.y <= g) { dead = true; for (let k = 0; k < 9; k++) puff(s.x, g + 0.2, s.z, (Math.random() - 0.5) * 5, 2 + Math.random() * 4, (Math.random() - 0.5) * 5, [0.72, 0.58, 0.38]); } } }
        if (dead) shells.splice(i, 1);
      }
    },
    frame() { for (const q of T) { q.m.position.z = q.z; if (q.kind === 'b') { q.m.rotation.z = q.down * 1.45; } else q.m.rotation.z = q.down * 1.5; } if (flash) { const s = shells[0]; flash.visible = !!s; if (s) flash.position.set(s.x, s.y, s.z); } },
    dispose() { group.removeFromParent(); },
  };
}
