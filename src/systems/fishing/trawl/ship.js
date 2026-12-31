// דיג ברשת — הדגם של "אורות הים", ספינת דיג של 24 מ' שהולכים עליה: גוף עם לוחות וחלודה, סיפון קרשים, תא הגה שנכנסים אליו, כננת,
// תוף רשת, זרוע אחורית, שולחן מיון, ארגזים ומחסן. הצורה והצבעים לפי trawl של traffic/ships_q.js (גוף כחול, זרוע כתומה, גשר לבן).
// המערכת: ‎+X ימין הספינה (הצד של הרציף), ‎−Z חרטום, Y=0 קו המים. buildShip() → { group, parts, lamps, frame }
import * as THREE from 'three';
import { Geo, S, uvOf, mesh, shipMat, atlas } from './geo.js';

const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k;
export const DECK = 1.75, HOUSE = { x: 2.15, z0: -7.0, z1: -2.6, y: 1.85, w0: 2.92, w1: 3.98, top: 4.35, door: [0.85, 1.75] };
export const GATE = [-0.25, 1.25], RAMP = 1.45;
export const DRUM = { y: 3.0, z: 9.3, w: 3.2 }, GANTRY = { z: 11.0, y: 6.5, x: 2.55 }, WIRE = { z: 7.0, y: 6.75 }, POUND = { x: 1.75, z0: 5.95, z1: 8.05 }, TABLE = { x0: -3.05, x1: -2.0, z0: 3.3, z1: 5.7, y: 0.92 };
export const HELM = { x: 0, z: -5.05 };
// איפה עומדים בכל שלב: x, z מקומיים, h ביחס לספינה (0 — אל החרטום)
export const STAND = { winch: { x: -2.05, z: 0.35, h: Math.PI }, sort: { x: -1.42, z: 4.5, h: -Math.PI / 2 }, helm: { x: 0, z: -5.05, h: 0 }, gate: { x: 2.65, z: 0.5, h: -Math.PI / 2 }, bag: { x: 2.35, z: 6.2, h: -Math.PI / 2 } };

export const plan = (z) => { const u = cl((z + 12) / 24, 0, 1), a = u < 0.42 ? 1 - Math.pow(1 - u / 0.42, 2.3) : 1, b = u > 0.75 ? 1 - 0.1 * Math.pow((u - 0.75) / 0.25, 2) : 1; return 3.6 * a * b; };
export const deckY = (z) => DECK + (z < -7 ? 1.25 * Math.pow((-7 - z) / 5, 1.2) : 0);
const topY = (z) => deckY(z) + (z < -7.6 ? 1.0 : 0.95);
// נקודה על הדופן: u לאורך (0 חרטום), y הגובה
function side(s, u, y) { const zt = -12 + u * 24, t = cl((y + 1.2) / (topY(zt) + 1.2), 0, 1), rake = (1 - t) * 1.9 * Math.pow(1 - u, 3), z = zt + rake, bow = Math.pow(1 - cl(u / 0.45, 0, 1), 1.4), w = plan(zt) * lerp(0.86 - 0.34 * bow, 1, Math.pow(t, 0.8)); return [s * w, y, z]; }

function hull(g) {
  const N = 34, us = []; for (let i = 0; i <= N; i++) us.push(Math.pow(i / N, 1.25)); const gu = (z) => (z + 12) / 24; for (const z of GATE) { let b = 0; us.forEach((u, i) => { if (Math.abs(u - gu(z)) < Math.abs(us[b] - gu(z))) b = i; }); us[b] = gu(z); }
  const rows = (z) => { const d = deckY(z), t = topY(z); return [-1.2, -0.3, 0.35, lerp(0.35, d, 0.55), d - 0.02, t]; }, uvh = (u, y, z) => { const r = uvOf('hull', 0, 0, 1, 1); return [r[0] + (r[2] - r[0]) * u, r[1] + (r[3] - r[1]) * cl((y + 1.2) / (topY(z) + 1.2), 0, 1)]; };
  for (const s of [1, -1]) for (let i = 0; i < N; i++) {
    const u0 = us[i], u1 = us[i + 1], z0 = -12 + u0 * 24, z1 = -12 + u1 * 24, r0 = rows(z0), r1 = rows(z1), nrm = (u, y) => { const a = side(s, Math.max(0, u - 0.01), y), b = side(s, Math.min(1, u + 0.01), y), c = side(s, u, y - 0.1), d = side(s, u, y + 0.1), p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; let n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; if (n[0] * s < 0) n = n.map((e) => -e); const l = Math.hypot(...n) || 1; return n.map((e) => e / l); };
    for (let k = 0; k < 5; k++) { if (k === 4 && s > 0 && u0 >= gu(GATE[0]) - 1e-6 && u1 <= gu(GATE[1]) + 1e-6) continue; const p = [side(s, u0, r0[k]), side(s, u1, r1[k]), side(s, u1, r1[k + 1]), side(s, u0, r0[k + 1])], ao = k === 0 ? [0.5, 0.5, 0.65, 0.65] : k === 1 ? [0.65, 0.65, 0.85, 0.85] : null; g.quad(p, [s, 0.1, -0.2], '#ffffff', S.paint, { ao: ao || undefined, n: [nrm(u0, r0[k]), nrm(u1, r1[k]), nrm(u1, r1[k + 1]), nrm(u0, r0[k + 1])], uvs: [uvh(u0, r0[k], z0), uvh(u1, r1[k], z1), uvh(u1, r1[k + 1], z1), uvh(u0, r0[k + 1], z0)] }); }
    if (z1 > -11.6) { // הצד הפנימי של הדופן, מאחז עץ בראש, ומשענות
      if (!(s > 0 && u0 >= gu(GATE[0]) - 1e-6 && u1 <= gu(GATE[1]) + 1e-6)) {
        const T = 0.11, A = side(s, u0, topY(z0)), B = side(s, u1, topY(z1)), a = [A[0] - s * T, A[1], A[2]], b = [B[0] - s * T, B[1], B[2]], a0 = [side(s, u0, deckY(z0))[0] - s * T, deckY(z0), A[2]], b0 = [side(s, u1, deckY(z1))[0] - s * T, deckY(z1), B[2]];
        g.quad([a0, b0, b, a], [-s, 0, 0], '#e9e7dc', S.paint, { ao: [0.5, 0.5, 0.95, 0.95], uv: uvOf('wall', (i % 4) / 4, 0.3, (i % 4 + 1) / 4, 0.85) });
        const w = 0.09, up = 0.07, C = '#8a5a34', o = (p, k, h) => [p[0] + s * k, p[1] + h, p[2]]; g.quad([o(A, w, up), o(B, w, up), o(B, -T - w, up), o(A, -T - w, up)], [0, 1, 0], C, S.wood); g.quad([o(A, w, 0), o(B, w, 0), o(B, w, up), o(A, w, up)], [s, 0, 0], C, S.wood, { ao: [0.6, 0.6, 1, 1] }); g.quad([o(A, -T - w, 0), o(B, -T - w, 0), o(B, -T - w, up), o(A, -T - w, up)], [-s, 0, 0], C, S.wood, { ao: [0.6, 0.6, 1, 1] });
        if (i % 2 === 0) { const X = a0[0] - s * 0.1, y = deckY(z0); g.quad([[a0[0], y, A[2]], [X - s * 0.16, y, A[2]], [a[0] - s * 0.02, A[1] - 0.05, A[2]], [a[0], A[1] - 0.05, A[2]]], [0, 0, 1], '#d9d6c9', S.paint, { ao: [0.6, 0.6, 1, 1] }); g.quad([[a0[0], y, A[2] - 0.03], [X - s * 0.16, y, A[2] - 0.03], [a[0] - s * 0.02, A[1] - 0.05, A[2] - 0.03], [a[0], A[1] - 0.05, A[2] - 0.03]], [0, 0, -1], '#d9d6c9', S.paint, { ao: [0.6, 0.6, 1, 1] }); }
        if (z0 > -2 && i % 3 === 1) g.box(a0[0] - s * 0.01, deckY(z0) + 0.04, (A[2] + B[2]) / 2, 0.03, 0.12, 0.42, '#1b2126', S.rubber, { ao: 1 }); // פתח ניקוז
      }
    }
  }
  // פגוש גומי לאורך הדופן
  for (const s of [1, -1]) { const P = []; for (let i = 0; i <= 18; i++) { const u = 0.1 + 0.9 * (i / 18), z = -12 + u * 24, p = side(s, u, deckY(z) - 0.22); P.push([p[0] + s * 0.05, p[1], p[2]]); } g.tube(P, 0.085, '#23282c', S.rubber, 5); }
  // הירכתיים: משני צדי המגלש, וגלגלת הרשת בשפה
  const r = 12, w = plan(12), T = topY(12); for (const s of [1, -1]) { const ub = uvOf('stern', s > 0 ? 0.5 : 0, 0, s > 0 ? 1 : 0.5, 1); void ub; g.quad([[s * RAMP, DECK, r], [s * w, DECK, r], [s * w, T, r], [s * RAMP, T, r]], [0, 0, 1], '#1c5c9c', S.paint, { ao: [0.8, 0.8, 1, 1] }); g.quad([[s * RAMP, DECK, r - 0.12], [s * w, DECK, r - 0.12], [s * w, T, r - 0.12], [s * RAMP, T, r - 0.12]], [0, 0, -1], '#e9e7dc', S.paint, { ao: [0.5, 0.5, 1, 1] }); g.box(s * (w + RAMP) / 2, T, r - 0.06, w - RAMP + 0.1, 0.07, 0.3, '#8a5a34', S.wood); g.box(s * RAMP, DECK, r - 0.06, 0.1, T - DECK, 0.2, '#ee8a2a', S.paint); }
  { const a = side(1, 1, DECK)[0], b = side(1, 1, 0.35)[0], c = side(1, 1, -1.2)[0]; g.quad([[-b, 0.35, r], [b, 0.35, r], [a, DECK, r], [-a, DECK, r]], [0, 0, 1], '#1c5c9c', S.paint, { ao: [0.75, 0.75, 1, 1] }); g.quad([[-c, -1.2, r], [c, -1.2, r], [b, 0.35, r], [-b, 0.35, r]], [0, 0, 1], '#8d2f25', S.paint, { ao: [0.5, 0.5, 0.8, 0.8] }); g.quad([[-2.2, 0.62, r + 0.012], [2.2, 0.62, r + 0.012], [2.2, 1.6, r + 0.012], [-2.2, 1.6, r + 0.012]], [0, 0, 1], '#ffffff', S.paint, { uv: uvOf('stern') }); }
  // השם על החרטום: רצועה שיושבת על הדופן
  for (const s of [1, -1]) { const n = 8, u0 = 0.105, u1 = 0.315, R = uvOf('name'), y0 = (z) => lerp(0.35, deckY(z), 0.62), y1 = (z) => deckY(z) + 0.28; for (let i = 0; i < n; i++) { const a = u0 + ((u1 - u0) * i) / n, b = u0 + ((u1 - u0) * (i + 1)) / n, za = -12 + a * 24, zb = -12 + b * 24, o = (p) => [p[0] + s * 0.025, p[1], p[2] - 0.012], f = (t) => (s > 0 ? 1 - t : t), U = (t) => R[0] + (R[2] - R[0]) * t; g.quad([o(side(s, a, y0(za))), o(side(s, b, y0(zb))), o(side(s, b, y1(zb))), o(side(s, a, y1(za)))], [s, 0, -0.3], '#ffffff', S.paint, { uvs: [[U(f(i / n)), R[1]], [U(f((i + 1) / n)), R[1]], [U(f((i + 1) / n)), R[3]], [U(f(i / n)), R[3]]] }); } }
}

function decks(g) {
  const R = uvOf('deck'), uv = (x, z) => [R[0] + ((R[2] - R[0]) * (z + 12)) / 24, R[1] + ((R[3] - R[1]) * (x + 3.6)) / 7.2];
  const Z = []; for (let z = -7.6; z < 12; z += 0.8) Z.push(z); Z.push(12);
  const near = (x, z) => { let k = 1; const e = plan(z) - Math.abs(x); if (e < 0.7) k *= 0.62 + 0.38 * cl(e / 0.7, 0, 1); for (const [x0, x1, z0, z1] of [[-2.15, 2.15, -7, -2.6], [-2, 2, -1.6, -0.3], [-1, 1, 1.4, 2.9], [-1.75, 1.75, 8.7, 9.9]]) { const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); if (d < 0.55) k *= 0.66 + 0.34 * (d / 0.55); } return k; };
  for (let i = 0; i + 1 < Z.length; i++) { const z0 = Z[i], z1 = Z[i + 1], n = 9; for (let k = 0; k < n; k++) { const t = (q, z) => -plan(z) + (2 * plan(z) * q) / n, p = [[t(k, z0), z0], [t(k + 1, z0), z0], [t(k + 1, z1), z1], [t(k, z1), z1]]; g.quad(p.map(([x, z]) => [x, deckY(z), z]), [0, 1, 0], '#ffffff', S.wood, { ao: p.map(([x, z]) => near(x, z)), uvs: p.map(([x, z]) => uv(x, z)) }); } }
  // סיפון החרטום המוגבה
  const y = (z) => deckY(z) + 0.55; for (let i = 0; i < 8; i++) { const z0 = -11.8 + i * 0.525, z1 = z0 + 0.525; g.quad([[-plan(z0) + 0.05, y(z0), z0], [plan(z0) - 0.05, y(z0), z0], [plan(z1) - 0.05, y(z1), z1], [-plan(z1) + 0.05, y(z1), z1]], [0, 1, 0], '#5f7f86', S.paint, { ao: [0.8, 0.8, 0.9, 0.9] }); }
  g.quad([[-plan(-7.6), deckY(-7.6), -7.6], [plan(-7.6), deckY(-7.6), -7.6], [plan(-7.6), y(-7.6), -7.6], [-plan(-7.6), y(-7.6), -7.6]], [0, 0, 1], '#ffffff', S.paint, { uv: uvOf('wall', 0, 0, 1, 0.5), ao: [0.6, 0.6, 1, 1] });
  // כננת העוגן, עוגן, בולי קשירה, חבל מגולגל
  const f = y(-10); g.lathe([-0.7, f + 0.36, -10], [0.7, f + 0.36, -10], [[0, 0.34, '#c43b2f'], [0.1, 0.34, '#c43b2f'], [0.1, 0.2], [0.9, 0.2], [0.9, 0.34, '#c43b2f'], [1, 0.34, '#c43b2f']], '#6f7a80', S.steel, 12); g.box(0, f, -9.7, 0.6, 0.5, 0.3, '#3f6b5c');
  for (const s of [1, -1]) { for (const z of [-9, -8.4]) g.rod([s * 1.5, y(z), z], [s * 1.5, y(z) + 0.42, z], 0.09, '#2a2f35', S.paint, 8); const p = side(s, 0.09, 1.7); g.box(p[0] + s * 0.1, 1.45, p[2], 0.12, 0.75, 0.16, '#23272b', S.galv); g.box(p[0] + s * 0.16, 1.35, p[2], 0.16, 0.16, 0.7, '#23272b', S.galv); }
  for (let i = 0; i < 4; i++) g.ring(-0.95, y(-8.3) + 0.05 + i * 0.08, -8.3, 'y', 0.34 - i * 0.03, 0.045, '#d8c79a', S.rope, 14);
}

function house(g) {
  const H = HOUSE, W = '#ffffff', wv = (a, b, c, d) => uvOf('wall', a, b, c, d), T = 0.1, in0 = '#d8b487', IN = [0.7, 0, 0.3], zm = (H.z0 + H.z1) / 2, D = H.z1 - H.z0;
  const seg = (x0, z0, x1, z1, y0, y1, u = 0) => { const w = Math.max(T, Math.abs(x1 - x0)), d = Math.max(T, Math.abs(z1 - z0)), L = Math.max(w, d); const q = wv(u, y0 > 3 ? 0.7 : 0, Math.min(1, u + L / 5), y0 > 3 ? 1 : 0.95); g.box((x0 + x1) / 2, y0, (z0 + z1) / 2, w, y1 - y0, d, W, S.paint, { uv: { f: q, k: q, l: q, r: q }, ao: y0 < 2 ? 0.6 : 0.95 }); };
  const wall = (x0, z0, x1, z1, posts) => { seg(x0, z0, x1, z1, H.y - 0.15, H.w0); seg(x0, z0, x1, z1, H.w1, H.top); for (const t of posts) { const x = lerp(x0, x1, t), z = lerp(z0, z1, t); g.box(x, H.w0, z, 0.13, H.w1 - H.w0, 0.13, W, S.paint, { no: 'tb', ao: 1 }); } };
  wall(-H.x, H.z0, H.x, H.z0, [0, 0.25, 0.5, 0.75, 1]); wall(-H.x, H.z0, -H.x, H.z1, [0.36, 0.72, 1]); wall(H.x, H.z0, H.x, H.z1, [0.36, 0.72, 1]);
  wall(-H.x, H.z1, H.door[0], H.z1, [0.45, 1]); seg(H.door[1], H.z1, H.x, H.z1, H.y - 0.15, H.top); seg(H.door[0], H.z1, H.door[1], H.z1, H.w1, H.top); // הפתח
  // הדלת הפתוחה, צמודה לקיר
  g.box((H.door[0] + H.door[1]) / 2 - 0.92, H.y, H.z1 + 0.1, 0.86, 1.98, 0.05, W, S.paint, { uv: { k: uvOf('door'), f: uvOf('door') }, ao: 1 });
  // בפנים: רצפה, ציפוי עץ, תקרה, לוח המכשירים, מפה, ספסל, כיסא הקברניט וקומקום
  g.quad([[-H.x, H.y, H.z1], [H.x, H.y, H.z1], [H.x, H.y, H.z0], [-H.x, H.y, H.z0]], [0, 1, 0], '#8d6a48', IN, { uv: uvOf('deck', 0.1, 0.2, 0.4, 0.7) });
  g.quad([[-H.x, H.top - 0.02, H.z1], [H.x, H.top - 0.02, H.z1], [H.x, H.top - 0.02, H.z0], [-H.x, H.top - 0.02, H.z0]], [0, -1, 0], '#f1ead8', IN);
  const e = T / 2 + 0.012, lin2 = (a, b, n) => { for (const [y0, y1] of [[H.y, H.w0], [H.w1, H.top]]) g.quad([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], n, in0, IN, { ao: [0.7, 0.7, 1, 1] }); };
  lin2([-H.x + e, H.z0], [-H.x + e, H.z1], [1, 0, 0]); lin2([H.x - e, H.z0], [H.x - e, H.z1], [-1, 0, 0]); lin2([-H.x, H.z0 + e], [H.x, H.z0 + e], [0, 0, 1]); lin2([-H.x, H.z1 - e], [H.door[0], H.z1 - e], [0, 0, -1]);
  g.box(0, H.y, H.z0 + 0.42, 3.6, 0.92, 0.66, '#7a5433', IN, { ao: 0.6 }); g.quad([[-1.8, H.y + 0.92, H.z0 + 0.76], [1.8, H.y + 0.92, H.z0 + 0.76], [1.8, H.y + 1.14, H.z0 + 0.14], [-1.8, H.y + 1.14, H.z0 + 0.14]], [0, 1, 0.5], '#2b3238', S.paint);
  g.quad([[-0.75, H.y + 0.955, H.z0 + 0.7], [0.75, H.y + 0.955, H.z0 + 0.7], [0.75, H.y + 1.14, H.z0 + 0.18], [-0.75, H.y + 1.14, H.z0 + 0.18]], [0, 1, 0.5], '#ffffff', [0.3, 0, 0.5], { uv: uvOf('gauge') });
  for (const [x, id] of [[-1.22, 'radar'], [1.24, 'sonar']]) { g.box(x, H.y + 1.02, H.z0 + 0.34, 0.72, 0.56, 0.36, '#20262b', S.plastic); g.quad([[x - 0.31, H.y + 1.06, H.z0 + 0.53], [x + 0.31, H.y + 1.06, H.z0 + 0.53], [x + 0.31, H.y + 1.54, H.z0 + 0.53], [x - 0.31, H.y + 1.54, H.z0 + 0.53]], [0, 0, 1], '#ffffff', [0.2, 0, 1], { uv: uvOf(id) }); }
  g.box(-1.55, H.y, H.z1 + 0.95 - 1.6, 1.0, 0.86, 1.3, '#7a5433', IN, { ao: 0.6 }); g.quad([[-1.98, H.y + 0.875, H.z1 - 0.1], [-1.1, H.y + 0.875, H.z1 - 0.1], [-1.1, H.y + 0.875, H.z1 - 1.2], [-1.98, H.y + 0.875, H.z1 - 1.2]], [0, 1, 0], '#ffffff', IN, { uv: uvOf('chart') });
  g.lathe([-1.3, H.y + 0.87, H.z1 - 0.28], [-1.3, H.y + 1.08, H.z1 - 0.28], [[0, 0.1], [0.7, 0.1], [1, 0.05]], '#c7ccd0', S.steel, 10); g.rod([1.0, H.y, H.z0 + 1.9], [1.0, H.y + 0.55, H.z0 + 1.9], 0.06, '#4a5359', S.steel); g.box(1.0, H.y + 0.55, H.z0 + 1.9, 0.5, 0.12, 0.5, '#27323a', S.plastic); g.box(1.0, H.y + 0.65, H.z0 + 2.13, 0.5, 0.55, 0.1, '#27323a', S.plastic);
  g.box(0.2, H.top - 0.07, zm, 0.5, 0.05, 0.5, '#fff1cf', [0.4, 0, 1.6]); // מנורת התקרה
  // הגג, מאחז סביבו, כנף שמש מעל החלונות
  g.box(0, H.top, zm + 0.1, H.x * 2 + 0.8, 0.16, D + 0.9, '#1c5c9c', S.paint, { bot: true, top: '#e6e6de', ao: 1 }); g.box(0, H.top - 0.02, H.z0 - 0.32, H.x * 2 + 0.6, 0.06, 0.5, '#1c5c9c', S.paint, { bot: true });
  const y = H.top + 0.16, rx = H.x + 0.25, z0 = H.z0 - 0.1, z1 = H.z1 + 0.35; for (const [a, b] of [[[-rx, z1], [-rx, z0]], [[rx, z1], [rx, z0]], [[-rx, z1], [rx, z1]]]) { for (const h of [0.4, 0.78]) g.rod([a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.022, '#f2f1ea', S.paint, 5); for (let i = 0; i <= 4; i++) { const x = lerp(a[0], b[0], i / 4), z = lerp(a[1], b[1], i / 4); g.rod([x, y, z], [x, y + 0.78, z], 0.022, '#f2f1ea', S.paint, 5); } }
  // סולם לגג, צופר, ארובה, תיבת סירת הצלה, מצופי חירום
  for (const x of [-1.75, -1.35]) g.rod([x, DECK, H.z1 + 0.16], [x, y + 0.7, H.z1 + 0.16], 0.022, '#f2f1ea', S.paint, 5); for (let i = 0; i < 9; i++) g.rod([-1.75, DECK + 0.35 + i * 0.3, H.z1 + 0.16], [-1.35, DECK + 0.35 + i * 0.3, H.z1 + 0.16], 0.018, '#f2f1ea', S.paint, 4);
  g.box(1.35, y, H.z1 + 0.05 - 0.55, 0.8, 1.35, 0.95, '#1c5c9c', S.paint, { ch: 0.05, uv: {} }); g.box(1.35, y + 0.95, H.z1 - 0.5, 0.79, 0.2, 0.94, '#f1f0e8'); g.rod([1.2, y + 1.3, H.z1 - 0.5], [1.2, y + 1.75, H.z1 - 0.35], 0.1, '#2a2f35', S.steel, 8); g.rod([1.5, y + 1.3, H.z1 - 0.5], [1.5, y + 1.62, H.z1 - 0.38], 0.07, '#2a2f35', S.steel, 8);
  g.lathe([-1.55, y + 0.32, H.z1 - 1.5], [-1.55, y + 0.32, H.z1 - 0.3], [[0, 0.2], [0.08, 0.3], [0.92, 0.3], [1, 0.2]], '#f4f3ec', S.plastic, 12); for (const z of [-1.25, -0.55]) g.lathe([-1.55, y + 0.32, H.z1 + z - 0.03], [-1.55, y + 0.32, H.z1 + z + 0.03], [[0, 0.315], [1, 0.315]], '#ee8a2a', S.plastic, 12, { caps: false });
  for (const s of [1, -1]) { g.ring(s * (H.x + 0.1), 2.45, -4.4, 'x', 0.27, 0.065, '#f4f1e8', S.plastic, 16, '#e0472e'); g.box(s * (H.x + 0.12), H.w1 + 0.12, H.z0 + 0.5, 0.12, 0.2, 0.34, '#22282d'); g.box(s * (H.x + 0.2), H.w1 + 0.15, H.z0 + 0.5, 0.05, 0.13, 0.2, s > 0 ? '#2fe07a' : '#ff3b2a', [0.3, 0, 1.4]); }
  // התורן: עמוד מתחדד, זרועות, מכ"ם, אנטנות ופנסי עבודה לכיוון הסיפון
  const mz = -3.9; g.lathe([0, y, mz], [0, 9.7, mz], [[0, 0.15], [0.55, 0.11], [1, 0.05]], '#f2f1ea', S.paint, 8); for (const s of [1, -1]) g.rod([s * 0.9, y, mz + 0.8], [0, 7.7, mz], 0.05, '#f2f1ea', S.paint, 5);
  g.rod([-1.5, 8.0, mz + 0.12], [1.5, 8.0, mz + 0.12], 0.05, '#f2f1ea', S.paint, 6); for (const x of [-1.25, -0.45, 0.45, 1.25]) { g.box(x, 7.68, mz + 0.24, 0.42, 0.26, 0.2, '#2a2f35', S.paint, { bot: true }); g.quad([[x - 0.18, 7.7, mz + 0.35], [x + 0.18, 7.7, mz + 0.35], [x + 0.18, 7.92, mz + 0.345], [x - 0.18, 7.92, mz + 0.345]], [0, -0.3, 1], '#fff6dc', [0.3, 0, 4]); }
  g.box(0, 6.0, mz - 0.35, 0.5, 0.1, 0.6, '#f2f1ea'); g.rod([-0.5, 8.0, mz], [-0.5, 10.6, mz], 0.014, '#dfe3e3', S.paint, 4); g.rod([0.6, 8.0, mz], [0.6, 10.1, mz], 0.014, '#dfe3e3', S.paint, 4); g.box(0, 9.65, mz, 0.16, 0.2, 0.16, '#ffffff', [0.3, 0, 3]); g.box(0, 6.9, mz + 0.16, 0.14, 0.18, 0.1, '#6dff9d', [0.3, 0, 3]); // אור עליון ואור ירוק: ספינה שגוררת רשת
  for (const [a, b] of [[[0, 9.4, mz], [0, topY(-11.5) + 0.1, -11.7]], [[0, 9.2, mz], [-GANTRY.x, GANTRY.y, GANTRY.z]], [[0, 9.2, mz], [GANTRY.x, GANTRY.y, GANTRY.z]]]) g.rod(a, b, 0.014, '#3a4046', S.galv, 3);
}

function gear(g) {
  // כננת: בסיס, שני תומכים ותיבת תמסורת; התופים מסתובבים (parts)
  g.box(0, DECK, -0.95, 4.0, 0.16, 1.25, '#3f6b5c', S.paint); for (const x of [-1.95, -0.62, 0.62, 1.95]) { g.box(x, DECK + 0.1, -0.95, 0.13, 0.98, 0.85, '#4c8070', S.paint, { ch: 0.02 }); } g.box(0, DECK + 0.1, -0.95, 1.05, 0.85, 0.8, '#4c8070', S.paint, { ch: 0.05 }); g.box(0, DECK + 0.95, -0.95, 0.5, 0.2, 0.5, '#f0b818', S.paint);
  // עמדת ההפעלה: עמוד עם שלוש ידיות
  g.box(-2.62, DECK, 0.75, 0.34, 0.95, 0.34, '#4c8070', S.paint); g.box(-2.62, DECK + 0.95, 0.75, 0.44, 0.08, 0.42, '#2a3036', S.paint); for (const i of [-1, 0, 1]) { g.rod([-2.62 + i * 0.12, DECK + 1.02, 0.78], [-2.62 + i * 0.12, DECK + 1.28, 0.72], 0.015, '#c9ced0', S.steel, 5); g.ball(-2.62 + i * 0.12, DECK + 1.3, 0.715, 0.035, ['#e2453a', '#f0b818', '#3e9a5b'][i + 1]); }
  // כבלים מהכננת אל הגלגלות שבזרוע
  for (const s of [1, -1]) g.rod([s * 1.28, DECK + 0.95, -0.7], [s * GANTRY.x, GANTRY.y - 0.55, GANTRY.z - 0.1], 0.016, '#59636a', S.galv, 4);
  // פתח המחסן
  g.box(0, DECK, 2.15, 1.96, 0.42, 1.5, '#d9d6c9', S.paint, { ao: 0.6 }); g.box(0, DECK + 0.42, 2.15, 2.06, 0.09, 1.6, '#ffffff', S.paint, { uv: { t: uvOf('hatch') } }); for (const x of [-0.7, 0.7]) g.rod([x, DECK + 0.51, 1.7], [x, DECK + 0.56, 2.6], 0.025, '#59636a', S.steel, 5);
  // שולחן המיון: מגש נירוסטה עם שפה, מגלש קצר אל פתח בדופן
  const t = TABLE, cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2, L = t.z1 - t.z0, y = DECK + t.y; for (const z of [t.z0 + 0.1, cz, t.z1 - 0.1]) for (const x of [t.x0 + 0.08, t.x1 - 0.08]) g.rod([x, DECK, z], [x, y, z], 0.03, '#aab2b7', S.steel, 5);
  g.box(cx, y - 0.05, cz, t.x1 - t.x0, 0.05, L, '#dfe5e8', S.steel, { uv: { t: uvOf('steel') }, bot: true }); for (const [x, z, w, d] of [[t.x0, cz, 0.04, L], [t.x1, cz, 0.04, L], [cx, t.z0, 1.05, 0.04], [cx, t.z1, 1.05, 0.04]]) g.box(x, y, z, w, 0.1, d, '#c3cbd0', S.steel);
  g.quad([[t.x0 + 0.1, y + 0.06, t.z0], [t.x1 - 0.1, y + 0.06, t.z0], [t.x1 - 0.35, y - 0.12, t.z0 - 0.8], [t.x0 - 0.35, y - 0.12, t.z0 - 0.8]], [0, 1, 0], '#cfd6da', S.steel, { uv: uvOf('steel') });
  // המקום שבו השק נפתח: לוחות נמוכים, והסיפון שבתוכם רטוב וכהה
  const p = POUND, pz = (p.z0 + p.z1) / 2; for (const s of [1, -1]) g.box(s * p.x, DECK, pz, 0.07, 0.36, p.z1 - p.z0, '#b8793f', S.wood, { ao: 0.6 }); for (const z of [p.z0, p.z1]) g.box(0, DECK, z, p.x * 2, 0.36, 0.07, '#a96c37', S.wood, { ao: 0.6 }); g.quad([[-p.x, DECK + 0.012, p.z1], [p.x, DECK + 0.012, p.z1], [p.x, DECK + 0.012, p.z0], [-p.x, DECK + 0.012, p.z0]], [0, 1, 0], '#7f6f60', [0.25, 0, 0], { uv: uvOf('deck', 0.5, 0.2, 0.7, 0.7) });
  // תומכי התוף והמנוע שלו
  for (const s of [1, -1]) { g.box(s * (DRUM.w / 2 + 0.16), DECK, DRUM.z, 0.14, 1.36, 0.95, '#c43b2f', S.paint, { ch: 0.03 }); g.rod([s * (DRUM.w / 2 + 0.05), DRUM.y, DRUM.z], [s * (DRUM.w / 2 + 0.34), DRUM.y, DRUM.z], 0.16, '#59636a', S.steel, 10); } g.box(DRUM.w / 2 + 0.42, DRUM.y - 0.2, DRUM.z, 0.3, 0.4, 0.4, '#3f6b5c');
  // הזרוע האחורית: שתי רגליים, קורות, גלגלות ופנסים
  const G = GANTRY, O = '#ee7a1c'; for (const s of [1, -1]) { g.box(s * G.x, DECK, G.z, 0.3, G.y - DECK, 0.36, O, S.paint, { ao: 0.7 }); g.rod([s * G.x, DECK + 0.1, G.z - 1.5], [s * G.x, G.y - 1.0, G.z - 0.1], 0.1, O, S.paint, 7); g.box(s * G.x, DECK, G.z - 1.5, 0.34, 0.1, 0.34, '#a9551a'); g.quad([[s * (G.x - 0.75), G.y - 0.02, G.z - 0.12], [s * G.x, G.y - 0.75, G.z - 0.12], [s * G.x, G.y, G.z - 0.12], [s * G.x, G.y, G.z - 0.12]], [0, 0, -1], O, S.paint);
    g.lathe([s * G.x - 0.07, G.y - 0.62, G.z + 0.1], [s * G.x + 0.07, G.y - 0.62, G.z + 0.1], [[0, 0.24], [0.2, 0.24], [0.35, 0.18], [0.65, 0.18], [0.8, 0.24], [1, 0.24]], '#3a4248', S.steel, 12); g.box(s * G.x, G.y - 0.42, G.z + 0.1, 0.2, 0.42, 0.08, '#59636a', S.steel);
    for (let i = 0; i < 9; i++) g.rod([s * (G.x + 0.16), DECK + 0.4 + i * 0.42, G.z - 0.12], [s * (G.x + 0.16), DECK + 0.4 + i * 0.42, G.z + 0.12], 0.018, '#f2f1ea', S.paint, 4); g.box(s * 1.35, G.y - 0.3, G.z - 0.26, 0.46, 0.26, 0.2, '#2a2f35', S.paint, { bot: true }); g.quad([[s * 1.35 - 0.19, G.y - 0.29, G.z - 0.37], [s * 1.35 + 0.19, G.y - 0.29, G.z - 0.37], [s * 1.35 + 0.19, G.y - 0.07, G.z - 0.365], [s * 1.35 - 0.19, G.y - 0.07, G.z - 0.365]], [0, -0.3, -1], '#fff6dc', [0.3, 0, 4]); }
  g.box(0, G.y, G.z, G.x * 2 + 0.5, 0.34, 0.4, O, S.paint, { bot: true }); g.box(0, G.y - 1.0, G.z, G.x * 2, 0.16, 0.2, O, S.paint, { bot: true }); g.rod([0, WIRE.y + 0.9, -3.9], [0, G.y + 0.2, G.z], 0.02, '#3a4046', S.galv, 4);
  g.lathe([-RAMP, DECK + 0.04, 11.95], [RAMP, DECK + 0.04, 11.95], [[0, 0.15], [1, 0.15]], '#aab2b7', S.steel, 12); // גלגלת השפה
}

const CRATE = ['#2f7fd1', '#e2b32c', '#2f7fd1', '#3e9a5b', '#c43b2f', '#f2f0e8'];
export function crateGeo(col, full = 0) { const g = new Geo(), u = uvOf('crate'), c = full ? col : col; g.box(0, 0, 0, 0.82, 0.3, 0.5, c, S.plastic, { no: 't', uv: { f: u, k: u, l: u, r: u }, ao: 0.7 }); g.quad([[-0.38, 0.07, 0.22], [0.38, 0.07, 0.22], [0.38, 0.07, -0.22], [-0.38, 0.07, -0.22]], [0, 1, 0], c, S.plastic, { ao: [0.4, 0.4, 0.4, 0.4] }); for (const [x, z, w, d] of [[0, 0.25, 0.88, 0.05], [0, -0.25, 0.88, 0.05], [0.41, 0, 0.05, 0.5], [-0.41, 0, 0.05, 0.5]]) g.box(x, 0.27, z, w, 0.05, d, c, S.plastic, { bot: true, ao: 1 }); for (const s of [1, -1]) { g.quad([[-0.38, 0.07, s * 0.225], [0.38, 0.07, s * 0.225], [0.38, 0.3, s * 0.225], [-0.38, 0.3, s * 0.225]], [0, 0, -s], c, S.plastic, { ao: [0.4, 0.4, 0.8, 0.8] }); g.quad([[s * 0.385, 0.07, -0.22], [s * 0.385, 0.07, 0.22], [s * 0.385, 0.3, 0.22], [s * 0.385, 0.3, -0.22]], [-s, 0, 0], c, S.plastic, { ao: [0.4, 0.4, 0.8, 0.8] }); } return g; }
function addAt(g, o, x, y, z, ry = 0) { const c = Math.cos(ry), s = Math.sin(ry), n = g.P.length / 3; for (let i = 0; i < o.P.length; i += 3) { g.P.push(x + o.P[i] * c + o.P[i + 2] * s, y + o.P[i + 1], z - o.P[i] * s + o.P[i + 2] * c); g.N.push(o.N[i] * c + o.N[i + 2] * s, o.N[i + 1], -o.N[i] * s + o.N[i + 2] * c); } g.C.push(...o.C); g.U.push(...o.U); g.S.push(...o.S); for (const k of o.I) g.I.push(k + n); }

function clutter(g) {
  // ארגזים ריקים בערמות ליד הדופן, ערמת רשת עם מצופים, דליים, צינור מים, צמיגים על הדופן, דגלי מצוף
  const o = CRATE.map((c) => crateGeo(c)); [[2.75, 2.7, 4], [2.72, 3.3, 5], [2.78, 3.9, 3], [2.7, 4.5, 2]].forEach(([x, z, n], i) => { for (let k = 0; k < n; k++) addAt(g, o[(i * 2 + k) % 4], x + ((k * 7) % 3) * 0.02, DECK + k * 0.31, z, 0.04 * (((i + k) % 3) - 1)); });
  let q = 5; const R = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; for (let i = 0; i < 22; i++) { const a = R() * 6.28, r = R() * 0.62; g.ball(2.55 + Math.cos(a) * r * 0.75, DECK + 0.1 + R() * 0.28, 8.7 + Math.sin(a) * r * 1.4, 0.2 + R() * 0.16, ['#2f7a57', '#3a8a66', '#276a4b'][i % 3], S.net, 6, 0.55); } for (let i = 0; i < 9; i++) g.ball(2.3 + R() * 0.7, DECK + 0.38 + R() * 0.16, 8.1 + R() * 1.4, 0.11, i % 3 ? '#ee7a1c' : '#f2ead2', S.plastic, 8);
  for (const [x, z, c] of [[-2.85, 2.35, '#e9b521'], [-2.55, 2.75, '#2f7fd1'], [1.55, 5.4, '#e9b521']]) { g.lathe([x, DECK, z], [x, DECK + 0.34, z], [[0, 0.13], [1, 0.17]], c, S.plastic, 12, { caps: false }); g.lathe([x, DECK + 0.33, z], [x, DECK + 0.03, z], [[0, 0.165], [1, 0.125]], c, S.plastic, 12, { inv: true, caps: false }); }
  { const P = []; for (let i = 0; i <= 34; i++) { const a = i * 0.62, r = 0.24 + i * 0.006; P.push([-2.95 + Math.cos(a) * r, DECK + 0.05 + (i % 11) * 0.004, 6.6 + Math.sin(a) * r * 1.2]); } P.push([-2.6, DECK + 0.04, 7.4], [-2.2, DECK + 0.04, 7.9]); g.tube(P, 0.032, '#d9582f', S.rubber, 5); }
  for (const [s, z] of [[1, -5.2], [1, -1.6], [1, 3.2], [1, 7.4], [-1, -2.4], [-1, 5.0]]) { const w = plan(z) * 0.985; g.ring(s * (w + 0.12), 1.05, z, 'x', 0.34, 0.13, '#1b1f22', S.rubber, 14); g.rod([s * (w + 0.12), 1.35, z], [s * (w + 0.06), topY(z), z], 0.018, '#d8c79a', S.rope, 4); }
  for (const [x, z, c] of [[-3.1, 9.6, '#ff6a2a'], [-3.05, 10.0, '#111820'], [-3.0, 10.4, '#ff6a2a']]) { g.rod([x, DECK, z], [x, DECK + 3.1, z + 0.12], 0.02, '#e8e2d0', S.paint, 5); g.ball(x, DECK + 1.25, z + 0.05, 0.17, '#ee7a1c', S.plastic, 8); for (const n of [1, -1]) g.quad([[x, DECK + 2.6, z + 0.1], [x + 0.02, DECK + 2.7, z + 0.6], [x + 0.02, DECK + 3.0, z + 0.6], [x, DECK + 3.05, z + 0.12]], [n, 0, 0], c, S.rope); }
  for (const s of [1, -1]) for (const z of [-2.1, 10.5]) { const x = s * (plan(z) - 0.32); for (const d of [-0.16, 0.16]) g.rod([x, DECK, z + d], [x, DECK + 0.42, z + d], 0.07, '#2a2f35', S.paint, 8); }
  g.box(-1.0, DECK, 10.6, 0.5, 0.3, 0.4, '#9c7248', S.wood); g.lathe([1.55, DECK, 8.35], [1.55, DECK + 0.05, 8.35], [[0, 0.3], [1, 0.26]], '#d8c79a', S.rope, 14); g.lathe([1.55, DECK + 0.05, 8.35], [1.55, DECK + 0.1, 8.35], [[0, 0.24], [1, 0.2]], '#cdbb8c', S.rope, 14);
}

// ---------- החלקים שזזים ----------
function drumGeo() { const g = new Geo(), w = DRUM.w; g.lathe([-w / 2, 0, 0], [w / 2, 0, 0], [[0, 0.16], [1, 0.16]], '#7c868c', S.steel, 10); for (const s of [1, -1]) { g.lathe([s * w / 2 - 0.04, 0, 0], [s * w / 2 + 0.04, 0, 0], [[0, 0.98], [1, 0.98]], '#c43b2f', S.paint, 20); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832; g.rod([s * (w / 2 - 0.05), Math.cos(a) * 0.2, Math.sin(a) * 0.2], [s * (w / 2 - 0.05), Math.cos(a) * 0.93, Math.sin(a) * 0.93], 0.03, '#93291f', S.paint, 4); } } return g.build('drum'); }
function rollGeo() { // הרשת המלופפת: שכבות לא אחידות, מצופים כתומים תקועים בה; רדיוס 1 ביחידות
  const g = new Geo(), w = DRUM.w - 0.16, pr = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pr.push([t, 0.86 + 0.07 * Math.sin(t * 21) + 0.05 * Math.sin(t * 47 + 1) - (i === 0 || i === 16 ? 0.1 : 0), ['#2b7352', '#347f5d', '#266848'][i % 3]]); } g.lathe([-w / 2, 0, 0], [w / 2, 0, 0], pr, '#2f7a57', S.net, 16);
  for (let i = 0; i < 26; i++) { const a = i * 2.4, x = -w / 2 + 0.12 + ((i * 0.618) % 1) * (w - 0.24); g.ball(x, Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.1, i % 4 ? '#ee7a1c' : '#f2ead2', S.plastic, 7); } for (let i = 0; i < 9; i++) { const x = -w / 2 + 0.2 + i * 0.34; g.ring(x, 0, 0, 'x', 0.95, 0.025, i % 2 ? '#d8c79a' : '#1f5c40', S.rope, 18); } return g.build('netroll');
}
function winchGeo() { const g = new Geo(); for (const s of [1, -1]) { const x0 = s * 0.72, x1 = s * 1.85; g.lathe([x0, 0, 0], [x1, 0, 0], [[0, 0.52, '#c43b2f'], [0.06, 0.52, '#c43b2f'], [0.06, 0.38], [0.94, 0.38], [0.94, 0.52, '#c43b2f'], [1, 0.52, '#c43b2f']], '#8d979c', S.steel, 14); for (let i = 0; i < 9; i++) g.ring(lerp(x0, x1, 0.12 + i * 0.095), 0, 0, 'x', 0.375, 0.035, i % 2 ? '#7b858b' : '#99a3a8', S.galv, 14); for (let i = 0; i < 5; i++) { const a = i * 1.2566; g.box(x1 + s * 0.02, Math.cos(a) * 0.36 - 0.04, Math.sin(a) * 0.36, 0.05, 0.08, 0.08, '#f0b818'); } } return g.build('winch'); }
function wheelGeo() { const g = new Geo(); g.ring(0, 0, 0, 'z', 0.34, 0.028, '#7a4a26', S.wood, 20); for (let i = 0; i < 8; i++) { const a = i * 0.7854; g.rod([Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0], [Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0], 0.017, '#8f5a30', S.wood, 5); } g.rod([0, 0, 0.05], [0, 0, -0.28], 0.06, '#c9a13a', S.steel, 8); return g.build('wheel'); }
function doorGeo() { const g = new Geo(); g.box(0, -0.62, 0, 0.09, 1.24, 1.7, '#d9a02a', S.paint, { uv: { l: uvOf('steel'), r: uvOf('steel') } }); g.box(0, -0.72, 0, 0.16, 0.16, 1.74, '#59636a', S.steel); for (const z of [-0.5, 0.1]) g.box(0.08, -0.5, z, 0.08, 1.0, 0.07, '#a87418'); g.rod([0.05, 0.1, -0.2], [0.34, 0.0, 0], 0.03, '#59636a', S.steel, 5); return g.build('trawldoor'); }
function gateGeo() { const g = new Geo(), z0 = GATE[0], z1 = GATE[1], y = DECK, h = 0.95, w = plan(0.5); g.box(w - 0.06, y, (z0 + z1) / 2, 0.1, h, z1 - z0 - 0.02, '#ffffff', S.paint, { uv: { r: uvOf('hull', 0.5, 0, 0.56, 0.24), l: uvOf('wall', 0, 0.2, 0.3, 0.8) } }); g.box(w - 0.06, y + h, (z0 + z1) / 2, 0.3, 0.07, z1 - z0, '#8a5a34', S.wood); return g.build('gate'); }
export function gangGeo(len, drop) { // הכבש: קרשים עם פסי עצירה ומאחזי חבל. לאורך ‎+X, מ-0 עד len; הקצה השני נמוך/גבוה ב-drop
  const g = new Geo(), n = Math.round(len / 0.3), y = (t) => drop * t; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 0.92) / n; g.quad([[a * len, y(a), 0.62], [b * len, y(b), 0.62], [b * len, y(b), -0.62], [a * len, y(a), -0.62]], [0, 1, 0], ['#b58a5c', '#a97d50', '#c09668'][i % 3], S.wood); if (i % 2) g.box(((a + b) / 2) * len, y((a + b) / 2), 0, 0.05, 0.035, 1.1, '#7a5433', S.wood); }
  for (const s of [1, -1]) { g.rod([0, y(0) - 0.06, s * 0.62], [len, y(1) - 0.06, s * 0.62], 0.055, '#c9ced0', S.steel, 6); for (const t of [0.04, 0.5, 0.96]) g.rod([t * len, y(t) - 0.05, s * 0.64], [t * len, y(t) + 0.95, s * 0.64], 0.025, '#f2f1ea', S.paint, 6); for (const h of [0.5, 0.92]) g.tube([[0.04 * len, y(0.04) + h, s * 0.64], [0.27 * len, y(0.27) + h - 0.06, s * 0.64], [0.5 * len, y(0.5) + h, s * 0.64], [0.73 * len, y(0.73) + h - 0.06, s * 0.64], [0.96 * len, y(0.96) + h, s * 0.64]], 0.018, '#d8c79a', S.rope, 4); }
  return g.build('gangway');
}

// הבנייה בצעדים (כל yield — אפשר לעצור עד הפריים הבא); buildShip — הכול מיד
export function buildShip() { const it = shipSteps(); let r; while (!(r = it.next()).done); return r.value; }
export function* shipSteps() {
  atlas(); yield; const g = new Geo(); hull(g); yield; decks(g); yield; house(g); yield; gear(g); yield; clutter(g); yield;
  const group = new THREE.Group(); group.name = 'trawler'; const parts = {}, P = (id, geo, x, y, z, m) => { const o = mesh(geo, 'trawl-' + id, m); o.position.set(x, y, z); group.add(o); parts[id] = o; return o; };
  const body = mesh(g.build('trawl-body'), 'trawl-body', shipMat(), true); group.add(body); parts.body = body;
  yield; P('winch', winchGeo(), 0, DECK + 0.62, -0.95); P('drum', drumGeo(), 0, DRUM.y, DRUM.z); P('roll', rollGeo(), 0, DRUM.y, DRUM.z); P('wheel', wheelGeo(), HELM.x, HOUSE.y + 1.05, HELM.z - 0.78); parts.wheel.rotation.x = -0.18;
  const dg = doorGeo(); P('doorR', dg, GANTRY.x + 0.45, GANTRY.y - 2.35, GANTRY.z + 0.75); P('doorL', dg, -GANTRY.x - 0.45, GANTRY.y - 2.35, GANTRY.z + 0.75); parts.doorL.scale.x = -1; P('gate', gateGeo(), 0, 0, 0);
  { const r = new Geo(); r.box(0, 0, 0, 1.9, 0.14, 0.2, '#f4f3ec'); r.box(0, 0, 0.09, 1.7, 0.08, 0.05, '#1c5c9c'); P('radar', r.build('radar'), 0, 6.12, -4.25); }
  // נקודות האור (הילות): x, y, z, גודל, צבע
  const lamps = [[-1.25, 7.8, -3.5, 1.5, '#fff0c8'], [-0.45, 7.8, -3.5, 1.5, '#fff0c8'], [0.45, 7.8, -3.5, 1.5, '#fff0c8'], [1.25, 7.8, -3.5, 1.5, '#fff0c8'], [-1.35, 6.32, 10.6, 1.3, '#fff0c8'], [1.35, 6.32, 10.6, 1.3, '#fff0c8'], [0, 9.8, -3.9, 0.9, '#ffffff'], [0, 7.0, -3.7, 0.8, '#6dff9d'], [2.4, 4.2, -6.5, 0.7, '#2fe07a'], [-2.4, 4.2, -6.5, 0.7, '#ff4a38']];
  return { group, parts, lamps, tris: g.tris, dispose() { group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); group.removeFromParent(); } };
}

// מרחוק: אותה צללית בכמה מאות משולשים
export function buildFar() {
  const g = new Geo(), n = 9, c = ['#8d2f25', '#1c5c9c', '#1c5c9c']; for (const s of [1, -1]) for (let i = 0; i < n; i++) { const u0 = i / n, u1 = (i + 1) / n, z0 = -12 + u0 * 24, z1 = -12 + u1 * 24, r = (z) => [-0.6, 0.35, deckY(z), topY(z)], a = r(z0), b = r(z1); for (let k = 0; k < 3; k++) g.quad([side(s, u0, a[k]), side(s, u1, b[k]), side(s, u1, b[k + 1]), side(s, u0, a[k + 1])], [s, 0, 0], c[k], S.paint, {}); g.quad([side(s, u0, deckY(z0)), side(s, u1, deckY(z1)), [0, deckY(z1), z1], [0, deckY(z0), z0]], [0, 1, 0], '#9c8060', S.wood); }
  g.quad([[-3.2, -0.6, 12], [3.2, -0.6, 12], [3.2, 2.7, 12], [-3.2, 2.7, 12]], [0, 0, 1], '#1c5c9c'); const H = HOUSE; g.box(0, DECK, -4.8, 4.3, 1.2, 4.4, '#f3f2ec'); g.box(0, 2.95, -4.8, 4.2, 1.05, 4.3, '#24465e', S.win); g.box(0, H.w1, -4.7, 5, 0.5, 5.2, '#e9e7dc'); g.box(0, 4.5, -3.9, 0.25, 5.2, 0.25, '#f2f1ea'); g.box(1.35, 4.5, -3.1, 0.8, 1.4, 0.9, '#1c5c9c');
  for (const s of [1, -1]) g.box(s * GANTRY.x, DECK, GANTRY.z, 0.3, 4.8, 0.36, '#ee7a1c'); g.box(0, GANTRY.y, GANTRY.z, 5.6, 0.34, 0.4, '#ee7a1c'); g.lathe([-1.6, 3, 9.3], [1.6, 3, 9.3], [[0, 0.9], [1, 0.9]], '#2f7a57', S.net, 8); g.box(0, DECK, -0.95, 4, 1, 0.9, '#4c8070'); g.box(2.75, DECK, 3.6, 0.8, 1.2, 2.3, '#2f7fd1');
  const o = mesh(g.build('trawl-far'), 'trawl-far', shipMat(), false); return { group: o, dispose() { o.geometry.dispose(); o.removeFromParent(); } };
}

// ---------- ההליכה על הסיפון: מה חוסם. מלבנים במערכת הספינה [x0, x1, z0, z1]; גבוה — חוסם גם את המצלמה ----------
const H = HOUSE;
export const BLOCK = [
  [-H.x - 0.05, -H.x + 0.06, H.z0, H.z1, 1], [H.x - 0.06, H.x + 0.05, H.z0, H.z1, 1], [-H.x, H.x, H.z0 - 0.05, H.z0 + 0.78, 1], [-H.x, H.door[0], H.z1 - 0.06, H.z1 + 0.06, 1], [H.door[1], H.x, H.z1 - 0.06, H.z1 + 0.06, 1], [-2.05, -1.0, H.z1 - 1.35, H.z1, 0], [0.7, 1.3, H.z0 + 1.6, H.z0 + 2.2, 0], [0.0, 0.8, H.z1 - 0.02, H.z1 + 0.2, 0],
  [-2.05, 2.05, -1.62, -0.28, 0], [-2.85, -2.42, 0.52, 0.98, 0], [-1.02, 1.02, 1.36, 2.94, 0], [TABLE.x0 - 0.3, TABLE.x1, TABLE.z0 - 0.7, TABLE.z1, 0], [2.3, 3.6, 2.4, 4.8, 0], [-POUND.x, POUND.x, POUND.z0, POUND.z1, 0], [-1.85, 2.3, 8.6, 10.0, 0], [2.0, 3.4, 7.7, 9.6, 0], [GANTRY.x - 0.2, GANTRY.x + 0.2, 9.4, 11.2, 0], [-GANTRY.x - 0.2, -GANTRY.x + 0.2, 9.4, 11.2, 0], [-RAMP - 0.1, RAMP + 0.1, 10.9, 12, 0], [-3.4, -2.7, 9.4, 10.6, 0],
];
const Rr = 0.27;
/** מזיז נקודה בתוך הגבולות של הסיפון (במקום). o.gate — הפתח בדופן פתוח */
export function keepOn(p, open) {
  p.z = cl(p.z, -7.3, 11.55);
  for (let it = 0; it < 2; it++) for (const [x0, x1, z0, z1] of BLOCK) { const X0 = x0 - Rr, X1 = x1 + Rr, Z0 = z0 - Rr, Z1 = z1 + Rr; if (p.x > X0 && p.x < X1 && p.z > Z0 && p.z < Z1) { const a = p.x - X0, b = X1 - p.x, c = p.z - Z0, d = Z1 - p.z, m = Math.min(a, b, c, d); if (m === a) p.x = X0; else if (m === b) p.x = X1; else if (m === c) p.z = Z0; else p.z = Z1; } }
  const w = plan(p.z) - 0.42, g = open && p.z > GATE[0] + 0.2 && p.z < GATE[1] - 0.2; p.x = cl(p.x, -w, g ? 4 : w); return p;
}
export const floorAt = (x, z) => (Math.abs(x) < H.x && z > H.z0 && z < H.z1 ? H.y : deckY(z));
export const inHouse = (x, z) => Math.abs(x) < H.x && z > H.z0 && z < H.z1 + 0.1;

// המנוף שעל הרציף: עמוד, תא, זרוע שמסתובבת, וו, ומשטח עם ארגזים. מערכת: מרכז הבסיס, הזרוע אל ‎−Z
export const JIB = 8.5;
export function buildCrane() {
  const group = new THREE.Group(), b = new Geo(); b.box(0, 0, 0, 1.0, 0.25, 1.0, '#59636a', S.steel); b.lathe([0, 0.2, 0], [0, 5.2, 0], [[0, 0.3], [1, 0.22]], '#f0b818', S.paint, 12); for (let i = 0; i < 12; i++) b.rod([-0.2, 0.7 + i * 0.36, 0.34], [0.2, 0.7 + i * 0.36, 0.34], 0.018, '#2a2f35', S.steel, 4); group.add(mesh(b.build('crane-base'), 'trawl-crane', shipMat(), true));
  const j = new Geo(), Y = 5.35; j.box(0, 5.15, 0.1, 0.9, 0.9, 1.0, '#f0b818', S.paint, { ch: 0.05 }); j.box(0, 5.2, 1.0, 0.7, 0.7, 0.9, '#2a2f35'); for (const s of [1, -1]) { j.rod([s * 0.28, Y + 0.1, -0.3], [s * 0.1, Y + 1.5, -JIB], 0.05, '#f0b818', S.paint, 5); j.rod([s * 0.28, Y + 0.75, -0.3], [0, Y + 1.95, -JIB], 0.035, '#f0b818', S.paint, 5); for (let i = 0; i < 9; i++) { const t = i / 9, u = (i + 0.5) / 9; j.rod([s * (0.28 - 0.18 * t), Y + 0.1 + 1.4 * t, -0.3 - (JIB - 0.3) * t], [s * (0.28 - 0.28 * u), Y + 0.75 + 1.2 * u, -0.3 - (JIB - 0.3) * u], 0.02, '#d9a215', S.paint, 4); } } j.rod([0, Y + 0.8, 0.6], [0, Y + 2.3, -0.2], 0.05, '#f0b818'); j.rod([0, Y + 2.3, -0.2], [0, Y + 1.95, -JIB], 0.02, '#3a4046', S.galv, 4); const jib = mesh(j.build('crane-jib'), 'trawl-jib', shipMat(), true); group.add(jib);
  const w = new Geo(); w.rod([0, 0, 0], [0, 1, 0], 0.018, '#3a4046', S.galv, 4); const rope = mesh(w.build('crane-rope'), 'trawl-rope'); jib.add(rope);
  const l = new Geo(), cs = CRATE.slice(0, 4).map((c) => crateGeo(c)); l.box(0, 0, 0, 1.75, 0.12, 1.1, '#a97d50', S.wood, { bot: true }); for (let y = 0; y < 2; y++) for (let i = 0; i < 4; i++) addAt(l, cs[(i + y * 2) % 4], (i % 2 ? 0.43 : -0.43), 0.13 + y * 0.31, i < 2 ? 0.27 : -0.27); let q = 3; const R = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; for (let i = 0; i < 90; i++) l.box((R() - 0.5) * 1.5, 0.66 + R() * 0.06, (R() - 0.5) * 0.9, 0.08 + R() * 0.12, 0.05, 0.05, ['#cfe3ec', '#9fb4bf', '#7f97a5', '#f3fafd'][i % 4], S.ice, { ry: R() * 3 }); for (const [x, z] of [[-0.8, -0.5], [0.8, -0.5], [-0.8, 0.5], [0.8, 0.5]]) l.rod([x, 0.1, z], [0, 1.9, 0], 0.012, '#d8c79a', S.rope, 4); const load = mesh(l.build('crane-load'), 'trawl-load'); load.visible = false; jib.add(load);
  return { group, jib, load, set(yaw, y) { jib.rotation.y = yaw; load.position.set(0, y - group.position.y - 1.9 + 1.9, -JIB); const top = Y + 1.5, bot = y - group.position.y + 1.9; rope.position.set(0, bot, -JIB); rope.scale.set(1, Math.max(0.05, top - bot), 1); }, dispose() { group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); group.removeFromParent(); } };
}
