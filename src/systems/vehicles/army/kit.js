// ערכת הדגמים של רכבי הבסיס (r9-base): חלקים קשיחים עם פינות קטומות, לופט פאות, ואפייה לחומר הפרטים המשותף של הרכבים
// (materials.js · detailMaterial — אותה תוכנית שיידר כמו בכל רכב, קריאת ציור אחת לכל חלק שזז לבד).
import * as THREE from 'three';
import { Part, lathe, tube, box, round, body, wheel, skin, SIDE, TOP, FRONT } from '../air/models_shop_kit.js';
import { facet, faceted } from './jet_model.js';
export { Part, lathe, tube, box, round, body, wheel, skin, facet, faceted, SIDE, TOP, FRONT };

/** תיבה עם שפות קטומות (b — רוחב הקטימה): מבריקה בקצוות כמו פלדה מרותכת. 44 משולשים */
export function cbox(w, h, l, x, y, z, tag = 'arm', b = 0.03, o = {}) {
  const X = w / 2, Y = h / 2, Z = l / 2, P = new Part(), q = Math.min(b, X * 0.8, Y * 0.8, Z * 0.8), S = [-1, 1], tw = o.tw ?? 1, tl = o.tl ?? 1, dz = o.dz || 0;
  const v = (a, c, d) => { const t = (c + Y) / h; return [a * (1 + (tw - 1) * t), c, d * (1 + (tl - 1) * t) + dz * t]; }, O = [0, 0, dz / 2];
  const f = (pts) => facet(P, pts.map((p) => v(...p)), O, tag);
  for (const s of S) { f([[s * X, -Y + q, -Z + q], [s * X, Y - q, -Z + q], [s * X, Y - q, Z - q], [s * X, -Y + q, Z - q]]); f([[-X + q, s * Y, -Z + q], [X - q, s * Y, -Z + q], [X - q, s * Y, Z - q], [-X + q, s * Y, Z - q]]); f([[-X + q, -Y + q, s * Z], [X - q, -Y + q, s * Z], [X - q, Y - q, s * Z], [-X + q, Y - q, s * Z]]); }
  for (const a of S) for (const c of S) { f([[a * X, c * (Y - q), -Z + q], [a * (X - q), c * Y, -Z + q], [a * (X - q), c * Y, Z - q], [a * X, c * (Y - q), Z - q]]); f([[a * X, -Y + q, c * (Z - q)], [a * (X - q), -Y + q, c * Z], [a * (X - q), Y - q, c * Z], [a * X, Y - q, c * (Z - q)]]); f([[-X + q, a * Y, c * (Z - q)], [-X + q, a * (Y - q), c * Z], [X - q, a * (Y - q), c * Z], [X - q, a * Y, c * (Z - q)]]); for (const d of S) f([[a * X, c * (Y - q), d * (Z - q)], [a * (X - q), c * Y, d * (Z - q)], [a * (X - q), c * (Y - q), d * Z]]); }
  let R = P; for (const k of ['x', 'y', 'z']) if (o['r' + k]) R = R.rot(k, o['r' + k]); return R.move(x, y, z);
}
/** לוח עם עובי מעל מצולע (פונה למעלה/לצד): pts — הפינות בחוץ, d — וקטור העובי פנימה */
export function slab(pts, d, tag = 'arm') { const P = new Part(), B = pts.map((p) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]]), c = [0, 1, 2].map((k) => [...pts, ...B].reduce((s, p) => s + p[k], 0) / (2 * pts.length)); facet(P, pts, c, tag); facet(P, B, c, tag); for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; facet(P, [pts[i], pts[j], B[j], B[i]], c, tag); } return P; }
/** ברגים לאורך קו */
export function bolts(a, b, n, r, ax, s, tag = 'armD') { const P = new Part(); for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5, p = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t); P.add(lathe([[r, 0], [r * 0.8, s * r * 0.7], [0.001, s * r * 0.8]], { ax, at: p, seg: 5, tag, crease: 0.2 })); } return P; }

// תג → [צבע, מתכתיות, חספוס]
const T = {
  arm: ['#6f6a4d', 0.05, 0.82], armL: ['#7d7858', 0.05, 0.8], armD: ['#4c4936', 0.08, 0.85], armS: ['#5b573f', 0.06, 0.86], sand: ['#8d8262', 0.02, 0.92], dark: ['#1b1d1b', 0.05, 0.85], void: ['#0a0b0a', 0, 1], rub: ['#191a1a', 0, 0.92], rubD: ['#26241f', 0, 0.95],
  steel: ['#6b6a64', 0.75, 0.42], steelD: ['#3b3a36', 0.6, 0.55], track: ['#3a3833', 0.45, 0.6], pad: ['#1a1a19', 0, 0.95], optic: ['#0b1a26', 0.4, 0.06], glass: ['#070c10', 0.1, 0.07], lamp: ['#e9e4cf', 0.1, 0.18], amber: ['#c8761a', 0, 0.3], red: ['#8d1712', 0, 0.3], canvas: ['#5f5a3e', 0, 1], canvasD: ['#4a462f', 0, 1], rope: ['#8b7a55', 0, 1], chain: ['#474641', 0.55, 0.5], chrome: ['#b7bbbd', 0.85, 0.25], seat: ['#3a3a2b', 0, 0.95], wood: ['#7a5c38', 0, 0.9], white: ['#dfe0d8', 0, 0.6], black: ['#121312', 0.1, 0.5], yellow: ['#d9a91a', 0, 0.6],
};
const COL = {}; for (const k in T) COL[k] = [new THREE.Color(T[k][0]), T[k][1], T[k][2]];
/** Part → מערכים. o.dust — כמה אבק בתחתית (0..1), y0..y1 — הגובה שלו; o.ao(x, y, z, ny) — הצללה */
export function bakeArmy(part, o = {}) {
  const n = part.t.length * 3, P = [], N = [], C = [], M = [], I = [], key = new Map(), d = o.dust ?? 0.35, y0 = o.y0 ?? 0.1, y1 = o.y1 ?? 1.6, S = COL.sand[0]; void n;
  for (const t of part.t) { const c = COL[t.tag] || COL.arm, id = [t.a, t.b, t.c].map((v) => {
    const l = Math.hypot(v[3], v[4], v[5]) || 1, nx = v[3] / l, ny = v[4] / l, nz = v[5] / l, k = `${Math.round(v[0] * 1e3)},${Math.round(v[1] * 1e3)},${Math.round(v[2] * 1e3)},${Math.round(nx * 20)},${Math.round(ny * 20)},${Math.round(nz * 20)},${t.tag}`;
    let i = key.get(k); if (i !== undefined) return i; i = P.length / 3; key.set(k, i); P.push(v[0], v[1], v[2]); N.push(nx, ny, nz);
    let u = Math.min(1, Math.max(0, (y1 - v[1]) / (y1 - y0))) * d; if (ny > 0.5) u = Math.max(u, d * 0.5); if (c[2] < 0.3) u *= 0.15; let q = 1 - 0.34 * Math.max(0, -ny); if (o.ao) q *= o.ao(v[0], v[1], v[2], ny);
    C.push((c[0].r + (S.r - c[0].r) * u) * q, (c[0].g + (S.g - c[0].g) * u) * q, (c[0].b + (S.b - c[0].b) * u) * q); M.push(c[1] * (1 - u), c[2] + (0.95 - c[2]) * u); return i; });
    if (id[0] !== id[1] && id[1] !== id[2] && id[0] !== id[2]) I.push(...id); }
  return { pos: new Float32Array(P), nor: new Float32Array(N), col: new Float32Array(C), mr: new Float32Array(M), idx: P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I) };
}
export function armyGeom(b) {
  const g = new THREE.BufferGeometry(), A = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(a, n)); A('position', b.pos, 3); A('normal', b.nor, 3); A('color', b.col, 3); A('aMR', b.mr, 2); A('aGrp', new Float32Array(b.pos.length / 3), 1); g.setIndex(new THREE.BufferAttribute(b.idx, 1)); g.computeBoundingSphere(); return g;
}
