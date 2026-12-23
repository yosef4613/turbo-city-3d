// דיג — שחפים שחגים מעל נקודת הדיג ומדי פעם צוללים אל המים. כל הלהקה — קריאת ציור אחת, באותו חומר.
import * as THREE from 'three';
import { MB, SF, lin } from './mb.js';
import { fishInst, setAnim } from './mat.js';

let geo = null, users = 0;
function gull() { // אורך גוף 0.42 מ', מוטת כנפיים 1.25 מ'; ‎-z קדימה
  const m = new MB(), W = lin('#f6f7f5'), G = lin('#aeb8bf'), B = lin('#1d2126');
  m.set(W, SF.skin); m.lathe([0, 0, -0.2], [0, 0, 0.17], [[0, 0.012, W], [0.1, 0.034, W], [0.22, 0.038, W], [0.34, 0.044, W], [0.55, 0.06, W], [0.8, 0.038, W], [1, 0.012, W]], 7, { squash: 0.9 });
  m.set('#f0b429', SF.gloss).lathe([0, 0.002, -0.19], [0, -0.008, -0.262], [[0, 0.011], [0.6, 0.008], [1, 0]], 4); for (const s of [1, -1]) m.set('#0b0c0e', SF.eye).lathe([s * 0.024, 0.012, -0.163], [s * 0.031, 0.013, -0.163], [[0, 0.006], [1, 0.002]], 5);
  m.set(W, SF.skin); { const a = m.v(-0.012, 0.002, 0.15), b = m.v(0.012, 0.002, 0.15), c = m.v(0.06, 0, 0.27), d = m.v(-0.06, 0, 0.27); m.q(a, b, c, d); }
  // הכנף: חמישה חתכים; הקצה בפיגור — הכנף "נשברת" במפרק
  const S = [[0.035, 0.02, -0.075, 0.09, 0, 0], [0.2, 0.05, -0.105, 0.065, 0.55, 0.1], [0.34, 0.055, -0.095, 0.045, 0.85, 0.45], [0.5, 0.045, -0.055, 0.045, 1.0, 0.8], [0.64, 0.03, 0.015, 0.04, 1.08, 1.05]];
  for (const s of [1, -1]) { let p = null; S.forEach(([x, y, z0, z1, w, lag], i) => { const mv = [w, lag, 0, 6], zm = z0 + (z1 - z0) * 0.3, q = [m.v(s * x, y, z0, undefined, i > 3 ? B : G, SF.skin, mv), m.v(s * x, y + 0.014 * (1 - i / 5), zm, undefined, i > 3 ? B : G, SF.skin, mv), m.v(s * x, y - 0.004, z1, undefined, i > 2 ? B : W, SF.skin, mv)]; if (p) { m.q(p[0], q[0], q[1], p[1]); m.q(p[1], q[1], q[2], p[2]); } p = q; }); }
  const g = m.build('gull'); g.userData = { tris: m.tris }; return g;
}
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new THREE.Vector3(), _m = new THREE.Matrix4();
export function birds(x, z, { n = 6, y = 0, r = 11, h = 9 } = {}) {
  if (!geo) geo = gull(); users++;
  const mesh = fishInst(geo, n), group = new THREE.Group(), st = []; group.name = 'gulls'; group.add(mesh); group.position.set(x, y, z); let gone = false, dives = 0;
  const f = (i, k) => { const q = Math.sin(i * 12.99 + k * 78.2) * 43758.5; return q - Math.floor(q); };
  for (let i = 0; i < n; i++) st.push({ a: f(i, 1) * 6.28, w: (0.32 + 0.2 * f(i, 2)) * (f(i, 3) > 0.35 ? 1 : -1), r: r * (0.45 + 0.75 * f(i, 4)), h: h * (0.6 + 0.6 * f(i, 5)), p: f(i, 6) * 6.28, s: 0.92 + 0.25 * f(i, 7), T: 9 + 14 * f(i, 8), o: f(i, 9) * 20 });
  return {
    group, mesh, tris: geo.userData.tris * n, get dives() { return dives; },
    // onDive(x, z) — שחף נגע במים (לקורא: splash קטן)
    frame(t, onDive = null) {
      for (let i = 0; i < n; i++) {
        const b = st[i], a = b.a + t * b.w, R = b.r * (1 + 0.18 * Math.sin(t * 0.31 + b.p)), c = ((t + b.o) % b.T) / 2.6, dive = c < 1 ? Math.sin(Math.PI * c) ** 2 : 0, hh = b.h * (1 + 0.12 * Math.sin(t * 0.5 + b.p)) * (1 - 0.985 * dive) + 0.12 * dive, sg = Math.sign(b.w);
        const X = Math.cos(a) * R, Z = Math.sin(a) * R, vx = -Math.sin(a) * sg, vz = Math.cos(a) * sg, pit = c < 1 ? (c < 0.5 ? -0.75 : 0.55) * Math.sin(Math.PI * 2 * Math.min(c, 1 - c)) : 0;
        _e.set(pit, Math.atan2(-vx, -vz), -sg * 0.35 * (1 - dive)); _m.compose(_p.set(X, hh, Z), _q.setFromEuler(_e), _s.setScalar(b.s)); mesh.setMatrixAt(i, _m);
        const glide = 0.5 + 0.5 * Math.sin(t * 0.55 + b.p * 3), fl = Math.max(c > 0.5 && c < 1.4 ? 1 : 0, glide > 0.55 ? 1 : 0.12); setAnim(mesh, i, t * 7.6 + b.p, 0.52 * fl, c < 0.5 ? 0.5 : 0.14);
        if (c >= 0.5 && c < 0.62) { if (!b.hit) { b.hit = true; dives++; if (onDive) onDive(x + X, z + Z); } } else b.hit = false;
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { if (gone) return; gone = true; group.removeFromParent(); mesh.dispose(); if (--users <= 0 && geo) { geo.dispose(); geo = null; } },
  };
}
