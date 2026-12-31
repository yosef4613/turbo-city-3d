// ראלי היער מקרוב (r8-north, סיבוב 2): שער עץ ובד עם מספר בכל נקודה, סרטים אדום־לבן בצד החיצוני של הפניות, דגלונים, וצופים מאחורי הסרט.
// הכול לאריחי העיר (env.geo) — אפס קריאות ציור. מחזיר את הצופים (people.js).
import * as THREE from 'three';
import { FONT } from '../brands.js';
import { stepMark } from '../../../core/far_region.js';
import { PL, C, mul, triOut } from '../parks/prims.js';
import { NROADS, nroad, rallyGates, northKind } from '../../../shared/north.js';

export function* dressRally(env, kit) {
  const { W, H, collide, fine } = kit, fans = [], gt = rallyGates(), wood = C('#A9713F'), woodD = C('#7A4E2B'), red = C('#D3321F'), wht = C('#F6F2E6'), TONE = ['#D3321F', '#2C6FB4', '#E3A018', '#2F8A57'];
  // בד: שני צדדים, a→b למעלה, c→d למטה
  const cloth = (g, a, b, c, d, col) => { const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], ux = b[0] - a[0], uz = b[2] - a[2], l = Math.hypot(ux, uz) || 1; for (const s of [1, -1]) { const e = 0.012 * s, k = (p) => [p[0] - (uz / l) * e, p[1], p[2] + (ux / l) * e]; const [A, B, D, E] = [a, b, d, c].map(k); triOut(g, A, B, D, m, col); triOut(g, A, D, E, m, col); } };

  stepMark.at = 'north gates';
  // ---------- השערים ----------
  for (const [i, p] of gt.entries()) {
    if (!i) continue; yield; const c = Math.cos(p.heading), s = Math.sin(p.heading), g = W(p.x, p.z), D = 4.7, tone = C(TONE[i % 4]), at = (u, v = 0) => [p.x + c * u + s * v, p.z + s * u - c * v];
    const ys = [-1, 1].map((e) => { const q = at(e * D); return H(q[0], q[1]); }), top = Math.max(ys[0], ys[1], H(p.x, p.z)) + 4.7;
    [-1, 1].forEach((e, j) => {
      const q = at(e * D), y = ys[j]; g.cyl(q[0], y - 0.4, q[1], 0.17, 0.13, top - y + 0.75, 7, woodD, PL, { topCol: wood }); collide(q[0], q[1], 0.2, 0.2, y, 4.5);
      const b = at(e * (D + 1.3)); g.beam(b[0], H(b[0], b[1]) - 0.1, b[1], q[0], y + 2.3, q[1], 0.12, woodD, PL); // תמוכה
      for (let k = 0; k < 4; k++) g.cyl(q[0], y + 0.25 + k * 0.32, q[1], 0.185, 0.185, 0.16, 7, k % 2 ? wht : red, PL); // פסים בגובה הפנסים
      const f0 = [q[0], top + 1.0, q[1]], f1 = [q[0], top + 0.45, q[1]], f2 = at(e * (D + 0.95), 0.15), t = [f2[0], top + 0.72, f2[1]]; g.cyl(q[0], top + 0.3, q[1], 0.03, 0.03, 0.75, 4, wood, PL); triOut(g, f0, f1, t, [q[0] - s, top, q[1] + c], tone); triOut(g, f0, f1, t, [q[0] + s, top, q[1] - c], tone);
    });
    const a = at(-D), b = at(D); g.beam(a[0], top, a[1], b[0], top, b[1], 0.17, wood, PL); g.beam(a[0], top - 1.32, a[1], b[0], top - 1.32, b[1], 0.05, C('#D9CBA6'), PL);
    const N = 10; for (let k = 0; k < N; k++) { // הבד: מתנפח מעט, שפה תחתונה גלית
      const u0 = -D + 0.25 + ((2 * D - 0.5) * k) / N, u1 = -D + 0.25 + ((2 * D - 0.5) * (k + 1)) / N, bl = (u) => 0.16 * Math.sin((u / D) * 3.1 + i), q0 = at(u0, bl(u0)), q1 = at(u1, bl(u1)), z = (u) => top - 1.16 - 0.07 * Math.cos(u * 3.3), T0 = at(u0), T1 = at(u1);
      cloth(g, [T0[0], top - 0.06, T0[1]], [T1[0], top - 0.06, T1[1]], [q0[0], z(u0), q0[1]], [q1[0], z(u1), q1[1]], mul(k % 2 ? tone : wht, k % 2 ? 1 : 0.97));
    }
    const cell = env.signBoard.cell(170, 170, (x, w, h) => { x.fillStyle = '#fbf7ea'; x.fillRect(0, 0, w, h); x.fillStyle = TONE[i % 4]; x.fillRect(0, 0, w, 20); x.fillRect(0, h - 20, w, 20); x.fillStyle = '#1b1b1b'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 118px ${FONT}`; x.fillText(String(i), w / 2, h / 2 + 5); });
    for (const e of [0, Math.PI]) { const h = p.heading + e; env.signBoard.add(cell, new THREE.PlaneGeometry(1.35, 1.35), p.x + Math.sin(h) * 0.24, top - 0.68, p.z - Math.cos(h) * 0.24, Math.PI - h, [0.1, 0.5]); }
  }
  yield;

  stepMark.at = 'north tapes';
  // ---------- הסרטים בפניות והצופים ----------
  const near = (x, z, d) => NROADS.some((r) => r.pts.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < d * d)); let bends = 0;
  const P = [...nroad('rallyA').pts, ...nroad('rallyB').pts.slice(1), ...nroad('rallyC').pts.slice(1)], ang = (i, d) => { const a = P[Math.max(0, i - d)], b = P[Math.min(P.length - 1, i + d)]; return Math.atan2(b[0] - a[0], -(b[1] - a[1])); };
  const turn = P.map((_, i) => { const d = ang(Math.min(P.length - 1, i + 4), 2) - ang(Math.max(0, i - 4), 2); return Math.atan2(Math.sin(d), Math.cos(d)); });
  for (let i = 6; i < P.length - 6; i++) {
    if (Math.abs(turn[i]) < 0.42) continue; let j = i; const sg = Math.sign(turn[i]); while (j < P.length - 6 && Math.abs(turn[j]) > 0.3 && Math.sign(turn[j]) === sg) j++;
    const sd = -sg, stakes = []; for (let k = i - 2; k <= j + 1; k++) { const h = ang(k, 1), x = P[k][0] + Math.cos(h) * sd * 6.3, z = P[k][1] + Math.sin(h) * sd * 6.3; stakes.push(near(x, z, 5.3) || northKind(x, z) === 4 ? null : [x, H(x, z), z, h]); }
    stakes.forEach((a, k) => {
      if (!a) return; const g = W(a[0], a[2]); g.box(a[0], a[1] - 0.3, a[2], 0.09, 0.09, 1.42, a[3], woodD, PL, { topCol: red }); const b = stakes[k + 1]; if (!b) return;
      fine(a[0], a[2], (g) => { for (const [y, hh] of [[1.0, 0.13], [0.55, 0.1]]) for (let q = 0; q < 8; q++) { const p = (t) => { const v = y - 0.12 * 4 * t * (1 - t); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + v, a[2] + (b[2] - a[2]) * t]; }, A = p(q / 8), B = p((q + 1) / 8); cloth(g, A, B, [A[0], A[1] - hh, A[2]], [B[0], B[1] - hh, B[2]], q % 2 ? red : wht); } });
    });
    if (bends++ % 2 === 0) { // צופים מאחורי הסרט
      const m = Math.floor((i + j) / 2), h = ang(m, 1), n = 3 + (bends % 3); for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * 1.15, q = P[m], d = 7.9 + (k % 2) * 0.8, x = q[0] + Math.cos(h) * sd * d + Math.sin(h) * o, z = q[1] + Math.sin(h) * sd * d - Math.cos(h) * o; if (near(x, z, 6.6)) continue; fans.push({ x, z, y: null, h: Math.atan2(q[0] - x, -(q[1] - z)), kind: ['man', 'kid', 'bochur', 'man', 'kid', 'old'][(k + bends) % 6], fan: true, from: 8, to: 18.6 }); }
    }
    i = j + 3;
    yield;
  }
  // ליד הזינוק
  const s = gt[0], c = Math.cos(s.heading), d = Math.sin(s.heading); for (let k = 0; k < 6; k++) { const u = -8.4 - (k % 2) * 0.7, v = 5 + k * 1.05, x = s.x + c * u + d * v, z = s.z + d * u - c * v; if (!near(x, z, 6)) fans.push({ x, z, y: null, h: Math.atan2(s.x + d * v - x, -(s.z - c * v - z)), kind: ['man', 'kid', 'bochur', 'kid', 'man', 'old'][k], fan: true, from: 8, to: 18.6 }); }
  kit.stat.bends = bends; kit.stat.gates = gt.length - 1; kit.stat.fans = fans.length;
  return fans;
}
