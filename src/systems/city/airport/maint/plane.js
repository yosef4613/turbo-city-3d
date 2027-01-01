// המטוס שבעבודה (r10-cargo): אותם דגמים של הצי (traffic/planes_q.js · buildPlane), אפויים לגאומטריה של האולם — אותו אור ביום ובלילה, ובלי
// קריאת ציור משלו. הצי עצמו (fleet.js) לא מתאים כאן: הוא מואר בשמש דרך הגג, חשוך בלילה, ואין בו מטוס בלי מנוע או עם לוחות פתוחים.
// lod — הדגם הפשוט של הצי, למי שמסתכל מהציר דרך הדלת.
import { buildPlane, TYPES } from '../../../traffic/planes_q.js';
import { AIR } from '../../../traffic/airport/livery_field.js';
import { C, G, PL, col } from './kit.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// העטיפות בלי אטלס: [עד איזו זווית (v: ‏0 שדרה, 0.5 בטן), הצבע]. אותם פסים של livery_field.js, על קודקודים — שולי הפס חדים
const LIV = {
  aurelia: (q) => ({ id: 'aurelia', bands: [[0.1721, q.b], [0.1897, q.t], [0.378, q.b], [1, q.u]], fin: q.t, sw: [q.eng, q.t, q.b, q.u] }),
  crateway: (q) => ({ id: 'crateway', bands: [[0.0942, q.t], [0.3103, q.s], [1, q.u]], fin: q.t, sw: [q.eng, q.t, q.b, q.u] }),
};
/** המידות שהאולם צריך: מנועים, גלגלים, הגוף והכנף. מקומי למטוס: גלגל האף ב-0, האף ל-‎-z */
export function planeDims(type) {
  const t = TYPES[type], L = t.L, HS = t.WS / 2, R = t.fw / 2, cz = 0.33 * L, x = t.eng[0] * HS, yw = t.wz + Math.max(0, x - R) * Math.tan((t.dih * Math.PI) / 180), th = t.wt[0] + (t.wt[1] - t.wt[0]) * clamp((x - R) / (HS - R), 0, 1), r = t.ed / 2;
  const zR = cz - 0.06 * L, yr = 0.41 * t.fw, hs1 = HS - yr, LE = (q) => zR + t.sw * clamp((q - yr) / hs1, 0, 1.2), TE = (q) => { const f = (q - yr) / hs1, tip = zR + t.sw + t.tc; return f <= t.kink ? zR + t.wc : zR + t.wc + (tip - zR - t.wc) * ((f - t.kink) / (1 - t.kink)); };
  const n = t.fw * t.elen, zc = cz - (0.06 * L - t.sw * (x / HS) + t.fw * 0.45);
  return { L, HS, R, Rz: (t.fh || t.fw) / 2, zb: t.zb, zm: t.zb + (t.fh || t.fw) / 2, H: t.H, yN: 0.17 * L, gear: { x: t.gear.main[0][0], n: t.gear.main[0][1], z: zR + t.wc * 0.55, r: t.gear.tire[0], w: t.gear.tire[1] }, eng: { x, y: yw - th * 0.3 - r * (t.hang || 0.62), r, z0: zc - n / 2, n }, LE, TE, wY: (q) => t.wz + Math.max(0, q - R) * Math.tan((t.dih * Math.PI) / 180), fin: { z0: cz + t.fin[4] * L, c: t.fin[1] * L, y0: t.zb + t.fw * 0.9 }, stab: { z: cz + 0.36 * L, hs: HS * t.hs, c: 0.1 * L } };
}
/** מצייר. at: { cx, nz (גלגל האף), dy (כמה הורם) } ; האף לדרום. drop — ‎±1: המנוע שבצד הזה (מקומי) ירד, והפילון נשאר */
export function bakePlane(g, type, livery, at, { lod = false, drop = 0, out = false } = {}) {
  if (g.none) return;
  const q0 = AIR[livery].variants[0], V = LIV[livery](q0), P = new Map(), rgb = (h) => { if (!P.has(h)) P.set(h, col(h)); return P.get(h); }, D = planeDims(type), fin = rgb(V.fin), sw = V.sw.map(rgb);
  const br = V.bands.slice(0, -1).map((b) => b[0]);
  const m = buildPlane(type, { lod, winGeo: true, breaks: [...br, ...br.map((v) => 1 - v)], map: { fus: (u, v) => { const d = Math.min(v, 1 - v); return [0, 0, ...rgb(V.bands.find((b) => d <= b[0])[1])]; }, fin: () => [1, 0, ...fin], sw: (k) => [2 + k, 0, ...sw[k]], none: () => [9, 0, 1, 1, 1] } });
  const I = m.index, p = m.position, n = m.normal, c = m.color, uv = m.uv, det = m.det, E = D.eng, { cx, nz, dy } = at, k0 = out ? PL : PL;
  const f = new Float32Array(p.length / 3);
  for (let i = 0; i < f.length; i++) { const ny = n[i * 3 + 1], nx = Math.abs(n[i * 3]), s = 0.54 + 0.14 * nx; f[i] = ny > 0 ? s + (0.9 - s) * ny + 0.14 * sm((ny - 0.55) / 0.2) * sm((0.95 - ny) / 0.2) : s + (s - 0.24) * ny; } // פס אור רך על הכתף: השתקפות של מנורות התקרה
  for (let i = 0; i < I.length; i += 3) {
    if (drop) { const a = I[i], b = I[i + 1], d = I[i + 2], x = (p[a * 3] + p[b * 3] + p[d * 3]) / 3, y = (p[a * 3 + 1] + p[b * 3 + 1] + p[d * 3 + 1]) / 3, z = (p[a * 3 + 2] + p[b * 3 + 2] + p[d * 3 + 2]) / 3; if (Math.hypot(x - drop * E.x, y - E.y) < E.r * 1.16 && z > E.z0 - 0.3 && z < E.z0 + E.n * 1.35 && uv[a * 2] !== 4 && det[a * 4 + 2] !== 4) continue; }
    for (let k = 0; k < 3; k++) { const a = I[i + k]; g.v(cx - p[a * 3], G + dy + p[a * 3 + 1], nz - p[a * 3 + 2], -n[a * 3], n[a * 3 + 1], -n[a * 3 + 2], Math.min(1, c[a * 3] * f[a]), Math.min(1, c[a * 3 + 1] * f[a]), Math.min(1, c[a * 3 + 2] * f[a]), 0, 0, 19, 1, k0[2], 0); }
  }
  return D;
}
/** להבי מאוורר וחרוט, פונים ל-‎dir (‎±1 על z). x, y, z — מרכז המאוורר */
export function fan(b, x, y, z, r, dir, blades = 22) {
  if (b.g.none) return; const hub = r * 0.3;
  for (let i = 0; i < blades; i++) { const a = (i / blades) * Math.PI * 2, w = (Math.PI / blades) * 0.98, P = (rr, da, dz) => [x + Math.cos(a + da) * rr, y + Math.sin(a + da) * rr, z + dz * dir]; const q = [P(hub, -w * 0.9, 0.02), P(hub, w * 0.9, 0.26), P(r, w * 0.75 + 0.12, 0.2), P(r, -w * 0.75 + 0.12, 0.04)], mid = [P(r * 0.66, -w * 0.9 + 0.03, 0.02), P(r * 0.66, w * 0.9 + 0.03, 0.26)];
    for (const [A, B, Cc, Dd, cc] of [[q[0], q[1], mid[1], mid[0], C.steel], [mid[0], mid[1], q[2], q[3], C.steelL]]) { const o = dir > 0 ? [A, B, Cc, Dd] : [Dd, Cc, B, A]; b.quad(o, cc, PL); b.quad(o.slice().reverse(), C.dark, PL); } }
  b.rev(x, y, dir > 0 ? [[z, hub], [z + 0.3, hub * 0.9], [z + 0.62, hub * 0.55], [z + 0.8, 0.03]] : [[z, hub], [z - 0.3, hub * 0.9], [z - 0.62, hub * 0.55], [z - 0.8, 0.03]], 14, C.dark);
  for (let i = 0; i < 7; i++) { const t0 = i / 7, t1 = (i + 1) / 7, R = (t) => hub * (1.02 - 0.93 * t), Z = (t) => z + dir * (0.05 + 0.74 * Math.sqrt(t)) , A = (t) => t * 7; b.beam(x + Math.cos(A(t0)) * R(t0), y + Math.sin(A(t0)) * R(t0), Z(t0), x + Math.cos(A(t1)) * R(t1), y + Math.sin(A(t1)) * R(t1), Z(t1), 0.05, C.white); } // הספירלה הלבנה
}
