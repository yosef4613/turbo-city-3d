// כלי רכב — הפרטים (סבב 7): פנסים ראשיים (בית כהה, עדשות הקרנה, פס אור יום, איתות, כיסוי שקוף), גריל לפי סגנון, פתח
// תחתון, לוחיות, פנסים אחוריים (עדשה אדומה, פסי LED, רוורס, איתות), פגוש אחורי ופליטה, מראות, ידיות, מגבים, ציפוי
// הקשתות, ופרטי הגג (מסילות, סנפיר, ספוילר, כנף, שלט מונית, צופרים) — ומשאיות (תיבה, משטח, סולם).
// גם: איפה הדלתות, החלונות והעמודים (glassZones / doorLayout) — לסיווג הגוף ולמרווחי הפחים בחומר (LOOK).
import * as THREE from 'three';
import { luxFeat } from './trim_lux.js';
import { partsOf } from './looks_c.js';
import { drawA } from './looks_a.js';
import { cabSeatD } from './specs.js';
import { lin, LG, LIGHT_COLORS } from './geo.js';
import { surf as surfFull } from './body.js';
import { brandUV, decalUV } from './plates.js';
import { trunkPlan, edgeX } from './trunk_plan.js';
import { onTrunk } from './mesh_trunk.js';
import { lampPlan, headShape, tailShape } from './lamps.js';
import { faceFront, faceRear, faceMirror, faceLod } from './trim_face.js';
import { tractorBody, tankerBody, carrierBody, heavyLod, isHeavy, innerTyres, sideMarkers, tailLift } from './trim_trucks.js';

const C = {
  under: lin('#141618'), black: lin('#0d0f11'), trim: lin('#17191c'), grille: lin('#08090a'), chrome: lin('#dfe4e8'),
  white: lin('#f1f1ee'), headLens: lin('#d4dbe2'), tailLens: lin('#7a0a0f'), tailDeep: lin('#3a0306'), amber: lin('#e08a1a'),
  revLens: lin('#ecebea'), sirenR: lin('#a01010'), sirenB: lin('#1030a8'), rubber: lin('#1a1b1d'), wood: lin('#8a6a45'),
  woodD: lin('#6e5236'), sack: lin('#c9b07a'), metalD: lin('#4a4f55'), silver: lin('#b9bfc5'), steel: lin('#9aa2a8'),
  sign: lin('#f5c400'), housing: lin('#1d2126'), refl: lin('#9b1015'), mirror: lin('#8d9aa5'),
};
const A = {
  under: { c: C.under, mr: [0, 0.95] }, black: { c: C.black, mr: [0, 0.55] }, trim: { c: C.trim, mr: [0, 0.42] },
  satin: { c: C.trim, mr: [0.1, 0.32] }, grille: { c: C.grille, mr: [0.2, 0.62] }, chrome: { c: C.chrome, mr: [1, 0.1] },
  gloss: { c: lin('#0b0c0e'), mr: [0.05, 0.12] }, housing: { c: C.housing, mr: [0.85, 0.24] }, rubber: { c: C.rubber, mr: [0, 0.88] },
  silver: { c: C.silver, mr: [0.9, 0.3] }, steel: { c: C.steel, mr: [0.8, 0.4] }, metalD: { c: C.metalD, mr: [0.6, 0.5] },
  tailHousing: { c: lin('#2a0507'), mr: [0.4, 0.28] }, refl: { c: C.refl, mr: [0.2, 0.25] }, mirror: { c: lin('#a9b8c4'), mr: [0.55, 0.06] },
  frame: { c: lin('#737a82'), mr: [0.75, 0.3] }, reflector: { c: lin('#b9c1c9'), mr: [1, 0.14] }, bezel: { c: lin('#121417'), mr: [0.3, 0.3] },
};
const paint = { c: [1, 1, 1], m: 1 };
const fixed = (c) => ({ c: typeof c === 'string' ? lin(c) : c, m: 0 });
const L_HEAD_OLD = { c: lin('#f7f2e6'), mr: [0.2, 0.22], g: LG.head }; // פנס ישן: זכוכית בהירה על מחזיר כרום
const L_HEAD = { c: lin('#7d8894'), mr: [0.4, 0.06], g: LG.head }; // עדשת הקרנה: זכוכית כהה מבריקה (דולקת — לבנה)
const L_DRL = { c: lin('#e9eef2'), mr: [0, 0.25], g: LG.head };
const L_TAIL = { c: lin('#b3141c'), mr: [0.02, 0.26], g: LG.tail };
const L_TAILLED = { c: lin('#d8262e'), mr: [0, 0.22], g: LG.tail };
const L_REV = { c: C.revLens, mr: [0.2, 0.15], g: LG.rev };
const amberL = (sx) => ({ c: C.amber, mr: [0.1, 0.2], g: sx < 0 ? LG.indL : LG.indR });
const COVER = { t: 0 };
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- עזרי גאומטריה ----------
// REC — "ערימה" של שכבות על החזית והאחור: כמה השכבות שכבר נבנו מורמות מעל הפח בכל תא של 3 ס"מ. השכבה הבאה (שלבקה בתוך
// גריל, עדשה בתוך מסגרת, לוחית) נדגמת מעליהן — אף שכבה לא חותכת את קודמתה
let REC = null;
const RC = 0.03;
const recKey = (x, y) => Math.round(x / RC) * 4096 + Math.round(y / RC);
const onEdge = (f, z0) => {
  const e = edgeOf(f, z0), side = z0 < 0 ? 0 : 1, sg = z0 < 0 ? -1 : 1;
  return (x, y) => { const p = e(x, y); const h = REC && REC[side].get(recKey(p[0], p[1])); return h ? [p[0], p[1], p[2] + sg * h] : p; };
};
function recPatch(V, nu, nv, off, want) {
  const m = REC[want[2] < 0 ? 0 : 1], f = REC.raw[want[2] < 0 ? 0 : 1], sg = want[2];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = V[i][j], b = V[i + 1][j], c = V[i][j + 1], d = V[i + 1][j + 1];
    const ku = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) / RC)), kv = Math.max(1, Math.ceil(Math.abs(c[1] - a[1]) / RC));
    for (let p = 0; p <= ku; p++) for (let q = 0; q <= kv; q++) {
      const u = p / ku, v = q / kv, mix = (k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (c[k] * (1 - u) + d[k] * u) * v;
      const x = mix(0), y = mix(1), s = f(x, y);
      if (!s) continue;
      const h = (mix(2) - s[2]) * sg - off;
      if (h > 0.0008) { const k = recKey(x, y); if (!(m.get(k) >= h)) m.set(k, Math.min(0.03, h)); }
    }
  }
}
export const edgeOf = (f, z0) => (x, y) => {
  const p = f(x, y);
  if (p) return p;
  let a = 0, b = 1, q = null;
  for (let i = 0; i < 9; i++) { const m = (a + b) / 2, r = f(x * m, y); if (r) { a = m; q = r; } else b = m; }
  return q || [x, y, z0];
};
// משטח רשת u×v על פני הגוף: f(u,v) → [x,y,z]; הנורמל לפי הרשת, מכוון לכיוון want; מוזז החוצה ב-off
export function patch(B, f, nu, nv, off, a, want, uvf = null) {
  const G = [];
  for (let i = 0; i <= nu; i++) { const row = []; for (let j = 0; j <= nv; j++) { const p = f(i / nu, j / nv); if (!p) return false; row.push(p); } G.push(row); }
  // הרמה: בין הדגימות הפח יכול לבלוט מעל המיתר של המדבקה (רכס של הרשת) — בודקים באמצעי הצלעות ובמרכז, ומרימים את
  // הקודקודים בדיוק כמה שחסר. כך שום פרט לא "נחתך" בפח
  const LF = G.map((row) => new Float32Array(row.length));
  if (off > 0) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) for (const [di, dj] of [[1, 0], [0, 1], [1, 1]]) {
    if (i + di > nu || j + dj > nv) continue;
    const m = f((i + di / 2) / nu, (j + dj / 2) / nv), a0 = G[i][j], b0 = G[i + di][j + dj];
    if (!m) continue;
    let e = (m[0] - (a0[0] + b0[0]) / 2) * want[0] + (m[1] - (a0[1] + b0[1]) / 2) * want[1] + (m[2] - (a0[2] + b0[2]) / 2) * want[2];
    if (e > 0.0005) { e = Math.min(0.03, e); LF[i][j] = Math.max(LF[i][j], e); LF[i + di][j + dj] = Math.max(LF[i + di][j + dj], e); if (di && dj) { LF[i + 1][j] = Math.max(LF[i + 1][j], e); LF[i][j + 1] = Math.max(LF[i][j + 1], e); } }
  }
  const V = [];
  for (let i = 0; i <= nu; i++) {
    const r = [];
    for (let j = 0; j <= nv; j++) {
      const p = G[i][j], pu = G[Math.min(nu, i + 1)][j], pu0 = G[Math.max(0, i - 1)][j], pv = G[i][Math.min(nv, j + 1)], pv0 = G[i][Math.max(0, j - 1)];
      const ux = pu[0] - pu0[0], uy = pu[1] - pu0[1], uz = pu[2] - pu0[2], vx = pv[0] - pv0[0], vy = pv[1] - pv0[1], vz = pv[2] - pv0[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      if (nx * want[0] + ny * want[1] + nz * want[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const t = uvf ? uvf(i / nu, j / nv) : [0, 0];
      const lf = LF[i][j];
      r.push([p[0] + nx * off + want[0] * lf, p[1] + ny * off + want[1] * lf, p[2] + nz * off + want[2] * lf, nx, ny, nz, t[0], t[1]]);
    }
    V.push(r);
  }
  if (REC && off > 0 && Math.abs(want[2]) === 1 && nu * nv > 1) recPatch(V, nu, nv, off, want);
  const put = (q) => B.vert(q[0], q[1], q[2], q[3], q[4], q[5], a, q[6], q[7]);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const p00 = V[i][j], p10 = V[i + 1][j], p01 = V[i][j + 1], p11 = V[i + 1][j + 1];
    const e1x = p10[0] - p00[0], e1y = p10[1] - p00[1], e1z = p10[2] - p00[2], e2x = p01[0] - p00[0], e2y = p01[1] - p00[1], e2z = p01[2] - p00[2];
    const cx = e1y * e2z - e1z * e2y, cy = e1z * e2x - e1x * e2z, cz = e1x * e2y - e1y * e2x;
    if (cx * p00[3] + cy * p00[4] + cz * p00[5] >= 0) { put(p00); put(p10); put(p11); put(p00); put(p11); put(p01); }
    else { put(p00); put(p11); put(p10); put(p00); put(p01); put(p11); }
  }
  return true;
}
// דיסקה בכיוון n (פנס עגול, עדשה)
function disc(B, p, n, r, a, seg = 16, r0 = 0) {
  const [ux, uy, uz, vx, vy, vz] = basis(n);
  const P = (rr, k) => { const t = (k / seg) * Math.PI * 2, c = Math.cos(t) * rr, s = Math.sin(t) * rr; return [p[0] + ux * c + vx * s, p[1] + uy * c + vy * s, p[2] + uz * c + vz * s]; };
  for (let k = 0; k < seg; k++) {
    const a0 = P(r, k), a1 = P(r, k + 1);
    if (r0 > 0) { const b0 = P(r0, k), b1 = P(r0, k + 1); tri(B, b0, a0, a1, n, a); tri(B, b0, a1, b1, n, a); }
    else tri(B, p, a0, a1, n, a);
  }
}
function basis(n) {
  const l = Math.hypot(n[0], n[1], n[2]) || 1, nx = n[0] / l, ny = n[1] / l, nz = n[2] / l;
  const up = Math.abs(ny) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let ux = up[1] * nz - up[2] * ny, uy = up[2] * nx - up[0] * nz, uz = up[0] * ny - up[1] * nx;
  const lu = Math.hypot(ux, uy, uz) || 1; ux /= lu; uy /= lu; uz /= lu;
  const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
  return [ux, uy, uz, vx, vy, vz];
}
// משולש עם נורמל n (מסדר את הכיוון)
function tri(B, a, b, c, n, at) {
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const ok = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0;
  for (const p of ok ? [a, b, c] : [a, c, b]) B.vert(p[0], p[1], p[2], n[0], n[1], n[2], at);
}
function nrmAt(fn, u, v, h = 0.01) {
  const p = fn(u, v), pu = fn(u + h, v), pv = fn(u, v + h);
  if (!p || !pu || !pv) return [0, 0, 1];
  const ux = pu[0] - p[0], uy = pu[1] - p[1], uz = pu[2] - p[2], vx = pv[0] - p[0], vy = pv[1] - p[1], vz = pv[2] - p[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function ellipsoid(B, c, rx, ry, rz, a, rot = [0, 0, 0], su = 14, sv = 8, phi = [0, Math.PI * 2], theta = [0, Math.PI]) {
  _m.compose(_p.set(c[0], c[1], c[2]), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2], 'YXZ')), _s.set(rx, ry, rz));
  B.addGeom(new THREE.SphereGeometry(1, su, sv, phi[0], phi[1] - phi[0], theta[0], theta[1] - theta[0]), _m, a);
}

// ---------- הדלתות, החלונות והעמודים ----------
export function frontDoor(S, info) {
  const dm = info.d, ds = info.ds;
  if (!dm || info.kind !== 'car' || info.form) return null;
  if (info.doors) return [S.L - info.doors[0][1], S.L - info.doors[0][0]];
  const d0 = S.k0 + (S.k1 - S.k0) * 0.5;
  return [d0, (ds.doors || 4) >= 4 ? S.dA + dm.wb * 0.5 : S.dA + dm.wb * 0.62];
}
function rearDoor(S, info, fd) {
  const ds = info.ds, feat = new Set(ds.feat || []);
  if (!fd || info.kind !== 'car' || (ds.doors || 4) < 4 || feat.has('vanBox')) return null;
  if (info.doors && info.doors[1]) return [S.L - info.doors[1][1], S.L - info.doors[1][0]];
  const end = S.boxy ? S.AX[1] - S.ra * 0.92 : Math.min(S.gap ? S.k2 + 0.01 : S.k3 - 0.06, S.AX[1] - S.ra * 0.42);
  return [fd[1] + 0.006, Math.max(fd[1] + 0.5, end)];
}
// ---------- הדלת הנפתחת (r8-cardoors) ----------
// frontDoor — לפי המידות של הדגם, וממנה נקבע מקום הנהג (לא לשנות). כאן — איפה הפח נחתך באמת: הקצה הקדמי צמוד לעמוד הקדמי ולקשת,
// הסף נשאר בגוף, והדלת האחורית עוקפת את קשת הגלגל. d — מהחרטום, y — גובה. code — aDoor: 1/2 קדמית שמאל/ימין, 4/5 אחורית.
export const DOOR_REAR = 3;
export function doorPlan(S, info) {
  if (S._doors !== undefined) return S._doors;
  const cab = cabDoors(S, info);
  if (cab) return (S._doors = cab);
  const fd = frontDoor(S, info);
  if (!fd) return (S._doors = null);
  const dm = info.d, feat = new Set(info.ds.feat || []), lip = feat.has('cladding') ? (S.nu && S.nu.clad) || 0.07 : 0.026, arch = S.dA + S.ra + lip + 0.014;
  const y0 = S.gc + Math.min(0.2, (dm.belt - S.gc) * 0.22), hip = (fd[0] + fd[1]) / 2 + 0.12;
  const c0 = info.doors ? Math.max(fd[0], arch) : Math.max(S.k0 + 0.03, arch);
  let c1 = fd[1];
  if (c1 - c0 > 1.35) c1 = Math.min(c1, Math.max(hip + 0.34, c0 + 1)); // ואן: דלת רגילה, ומאחוריה פח — לא דלת של 1.8 מ'
  const dv = info.ds.door || {}; if (dv.c1) c1 = dv.c1; // looks_b.js: קצה הדלת לפי הדגם
  const list = [{ code: 1, c0: dv.fwd || (dv.c0 ? Math.max(arch, dv.c0) : c0), c1, y0: dv.y0 || y0, arc: null }];
  const rd = rearDoor(S, info, fd);
  if (rd) {
    // קשת הגלגל האחורי: מצולע משיקים סביב השפה
    const ra = S.ra * (1 + Math.max(0, S.archN - 2) * 0.07) + lip + 0.016, pl = [];
    for (let k = 0; k <= 3; k++) { const t = Math.PI * (1 - k / 6); pl.push([Math.cos(t), Math.sin(t)]); }
    const V = [[S.AX[1] - ra, y0]], g = Math.tan(Math.PI / 12) * ra;
    for (const [c, q] of pl.slice(0, 3)) V.push([S.AX[1] + c * ra + q * g, S.r + q * ra - c * g]);
    const r1 = rd[1], out = [];
    for (let i = 0; i < V.length; i++) {
      if (V[i][0] >= r1) { if (i) { const a = V[i - 1], b = V[i], t = (r1 - a[0]) / (b[0] - a[0]); out.push([r1, a[1] + (b[1] - a[1]) * t]); } break; }
      if (V[i][1] >= y0 - 1e-6) out.push(V[i]);
    }
    const ln = dv.line; // [[d, y], [d, y]] — הקצה האחורי של הדלת האחורית כקו ישר, מהסף אל קו החלונות
    if (ln) { const dx = ln[1][0] - ln[0][0], dy = ln[1][1] - ln[0][1], l = Math.hypot(dx, dy); list.push({ code: 1 + DOOR_REAR, c0: rd[0] - c1 < 0.05 ? c1 : rd[0], c1: r1, y0, arc: { d: ln[0][0], y: ln[0][1], ra: 0, pl: [[-dy / l, dx / l]], out: [[ln[0][0] + (dx * (y0 - ln[0][1])) / dy, y0], [r1, ln[0][1] + (dy * (r1 - ln[0][0])) / dx]] } }); }
    else list.push({ code: 1 + DOOR_REAR, c0: rd[0] - c1 < 0.05 ? c1 : rd[0], c1: r1, y0, arc: out.length > 1 ? { d: S.AX[1], y: S.r, ra, pl, out } : null });
  }
  return (S._doors = { list, front: list[0], rear: list[1] || null, y0, open: feat.has('openTop') });
}
// קבינה של משאית: הדלת מעל קשת הגלגל (כמו cabGaps ב-trim_trucks.js); קבינה כפולה — גם דלת צוות. אוטובוס — דלת נהג, רק בשמאל
function cabDoors(S, info) {
  const dm = info.d;
  if (info.kind === 'bus') { const dv = info.ds.door || {}, q = { code: 1, c0: dv.c0 || 0.2, c1: dv.c1 || 1.3, y0: dm.gc + 0.2, arc: null, only: -1 }; return { list: [q], front: q, rear: null, y0: q.y0, open: false }; }
  if (!info.cabOnly) return null;
  const dv = info.ds.door || {}, y0 = dv.y0 || dm.wd + 0.13, c0 = dv.c0 || (info.ds.cab && S.k0 < 0.5 ? 0.2 : S.k0 + 0.03), end = S.L - 0.16, crew = (info.ds.doors || 2) >= 4, m = (S.k0 + 0.06 + end) / 2;
  const full = end + 0.03, c1 = crew ? dv.c1 || m : dv.c1 ? dv.c1 : dm.cabWin ? dm.cabWin + 0.03 : full - c0 > 1.35 ? Math.min(full, Math.max(cabSeatD(info) + 0.46, c0 + 1.05)) : full;
  const list = [{ code: 1, c0, c1, y0, arc: null }];
  if (crew) list.push({ code: 1 + DOOR_REAR, c0: dv.c2 || c1, c1: dv.c3 || end + 0.03, y0, arc: null });
  return { list, front: list[0], rear: list[1] || null, y0, open: false };
}
/** המראה הצדדית — על הדלת (ולא על הכנף שלפניה) */
const mirrorD = (S, info) => { const P = doorPlan(S, info), md = S.k0 + Math.min(0.2, (S.k1 - S.k0) * 0.22); return P ? Math.max(md, P.front.c0 + 0.07) : md; };
// כל מה שנבנה מאז from ({shell, detail, lights}: כמה קודקודים היו) — שייך לדלת
export const markDoor = (B, from, code) => {
  for (const k of ['shell', 'detail', 'lights', 'glass']) { if (from[k] == null) continue; const g = B[k]._grp; for (let i = from[k]; i < B[k].n; i++) if (k === 'shell' || k === 'glass') g[i] = code; else if (g[i] < 100) g[i] += 100 * code; }
};
export const nowAt = (B) => ({ shell: B.shell.n, detail: B.detail.n, lights: B.lights.n, glass: B.glass.n });
const SPORTY = new Set(['sport', 'wedge', 'comet', 'superv8', 'superv12', 'superspider', 'hyperev']);
export function glassZones(S, info, lod = 0) {
  const dm = info.d, ds = info.ds, feat = new Set(ds.feat || []), L = S.L, kind = info.kind;
  const Z = { side: [], ws: null, rw: null, any: false, blackBand: null, busDoors: null };
  if (dm.ws > 0.08) Z.ws = [S.k0, S.k1];
  if (!S.boxy && dm.rw > 0.06) Z.rw = [S.k2, S.k3];
  const start = S.k0 + (S.big ? 0.06 : 0.09);
  const bands = [[S.k0 - 0.02, start]];
  if (kind === 'bus') {
    Z.busDoors = [[10.55, 11.75], [5.6, 6.8], [1.6, 2.8]].map(([x0, x1]) => [L - x1, L - x0]);
    let p0 = start;
    if (ds.win) { const gap = (w) => w.slice(1).map((q, i) => [w[i][1], q[0]]); Z.side = ds.win.l.map((q) => [q[0], q[1]]); bands.push(...gap(ds.win.l)); Z.bandsR = gap(ds.win.r).filter(([a, b]) => b - a < 0.3); } else // looks_b.js: החלונות לפי הדגם, כל צד לחוד
    for (let d = 1.3; d < L - 0.4; d += 1.32) { if (d - 0.05 > p0 + 0.2) Z.side.push([p0, d - 0.05]); bands.push([d - 0.05, d + 0.05]); p0 = d + 0.05; }
    if (!ds.win && L - 0.3 > p0 + 0.2) Z.side.push([p0, L - 0.3]);
  } else if (info.cabOnly) {
    const end = L - 0.16;
    if (ds.glass) ds.glass.forEach(([a, b], i) => { Z.side.push([a, b]); if (i) (a - ds.glass[i - 1][1] < 0.3 ? bands : (Z.wall = Z.wall || [])).push([ds.glass[i - 1][1], a]); }); // looks_b.js: חלונות הקבינה לפי הדגם
    else if ((ds.doors || 2) >= 4) { const m = (start + end) / 2; Z.side.push([start, m - 0.04], [m + 0.04, end]); bands.push([m - 0.04, m + 0.04]); }
    else if (dm.cabWin) { Z.side.push([start, dm.cabWin]); if (end - dm.cabWin < 0.3) bands.push([dm.cabWin, end]); }
    else { const c1 = doorPlan(S, info).front.c1; if (end - c1 > 0.2) { Z.side.push([start, c1 - 0.03], [c1 + 0.05, end]); bands.push([c1 - 0.03, c1 + 0.05]); } else Z.side.push([start, end]); } // קבינה ארוכה: עמוד מאחורי הדלת
  } else if (kind === 'car') {
    const fd0 = frontDoor(S, info), rd = rearDoor(S, info, fd0), P = doorPlan(S, info), fd = P ? [P.front.c0, P.front.c1] : fd0;
    const tailEnd = S.nu && !S.boxy && dm.rw < 0.7 ? S.k2 + dm.rw * (S.nu.qw != null ? S.nu.qw : 0.45) : S.boxy ? L - (S.big ? 0.14 : 0.17) : S.k3 - Math.max(0.1, Math.min(0.3, dm.rw * 0.3 + 0.1));
    if (feat.has('vanBox')) Z.side.push([start, fd[1] - 0.03]);
    else if (rd) {
      Z.side.push([start, fd[1] - 0.035]); bands.push([fd[1] - 0.035, fd[1] + 0.045]);
      if (S.nu && rd[0] - fd[1] <= 0.2) bands[bands.length - 1][1] = Math.max(fd[1] + 0.045, rd[0] + 0.039); // העמוד שחור עד החלון האחורי
      if (rd[0] - fd[1] > 0.2) { Z.side.push([fd[1] + 0.045, rd[0] - 0.04]); bands.push([rd[0] - 0.04, rd[0] + 0.04]); }
      if (S.boxy) {
        Z.side.push([Math.max(fd[1] + 0.045, rd[0] + 0.039), rd[1] - 0.035]); bands.push([rd[1] - 0.035, rd[1] + 0.055]);
        if (tailEnd - rd[1] > 0.25) Z.side.push([rd[1] + 0.055, tailEnd]);
      } else Z.side.push([Math.max(fd[1] + 0.045, rd[0] + 0.039), Math.min(tailEnd, rd[1] - 0.03)]), tailEnd - rd[1] > 0.2 ? (bands.push([rd[1] - 0.03, rd[1] + 0.035]), Z.side.push([rd[1] + 0.035, S.nu ? tailEnd : Math.min(tailEnd, rd[1] + 0.3)])) : bands.push([rd[1] - 0.03, rd[1]]);
    } else {
      Z.side.push([start, fd[1] - 0.025]);
      const q0 = fd[1] + 0.06;
      if (ds.qwin) { Z.side.push(ds.qwin); bands.push([fd[1] - 0.025, ds.qwin[0]]); } // r9-cars-c: החלון האחורי הקטן במפורש, או 0 — בלי
      else if (ds.qwin !== 0 && !SPORTY.has(info.id) && tailEnd - q0 > 0.3) { Z.side.push([q0, tailEnd]); bands.push([fd[1] - 0.025, q0]); }
    }
  }
  if (S.nu && S.nu.dlo && Z.side.length) { const q = Z.side[Z.side.length - 1], e = S.nu.dlo; if (e > q[0] + 0.08) q[1] = e; else { Z.side.pop(); if (Z.side.length) Z.side[Z.side.length - 1][1] = Math.min(e, Z.side[Z.side.length - 1][1]); } for (let k = bands.length - 1; k > 0; k--) if (bands[k][0] >= e - 0.01) bands.splice(k, 1); } // r9-cars-a: סוף החלון האחורי
  // הדלת נפתחת: מה שלפני הקצה הקדמי שלה נשאר בגוף — משולש שחור, או חלון קבוע קטן עם עמוד (מיניוואן)
  if (feat.has('floatRoof') && Z.side.length) bands.push([Z.side[Z.side.length - 1][1], S.boxy ? L - 0.13 : S.k3 + 0.05]); // גג צף: העמוד האחורי שחור
  const P = !lod && kind !== 'bus' ? doorPlan(S, info) : null;
  if (P && Z.side.length) {
    const c0 = P.front.c0, s0 = Z.side[0];
    if (c0 + 0.035 > s0[0] && c0 < s0[1] - 0.3) {
      if (c0 - start > 0.24) { Z.side.unshift([s0[0], c0 - 0.03]); bands.push([c0 - 0.03, c0 + 0.035]); } else bands[0][1] = c0 + 0.035;
      s0[0] = c0 + 0.035;
    }
  }
  // עמודים נוספים לאורך החלונות (לימוזינה — ds.pillars, מרחקים מהחרטום)
  if (ds.pillars && kind === 'car') for (const pd of ds.pillars) {
    const a = pd - 0.05, b = pd + 0.05, out = [];
    for (const [s0, s1] of Z.side) { if (a > s0 + 0.15 && b < s1 - 0.15) { out.push([s0, a], [b, s1]); bands.push([a, b]); } else out.push([s0, s1]); }
    Z.side = out;
  }
  Z.bands = Z.wall ? [...bands, ...Z.wall] : bands; // wall — קיר בצבע הרכב בין החלונות: מבפנים עמוד, מבחוץ לא שחור
  Z.blackBand = null;
  Z.any = Z.side.length > 0;
  // העמודים השחורים (B, C, המשולש ליד המראה): רשימת טווחים — הסיווג בודק אותם אחרי החלונות
  Z.blackBand = [Math.min(...bands.map((b) => b[0])), Math.max(...bands.map((b) => b[1]))];
  Z.blackBands = bands;
  return Z;
}
const W2 = (S) => S.W / 2;
/** קווי הדלת של קבינה (LOOK) */
export const boxGaps = (P, z, belt) => P.list.flatMap((q) => [[z(q.c0), q.y0, z(q.c0), belt - 0.01], [z(q.c1), q.y0, z(q.c1), belt - 0.01], [z(q.c0), q.y0, z(q.c1), q.y0]]);
// הדלתות למרווחים (LOOK) ולתחנות הלופט
export function doorLayout(S, info, lod = 0) {
  const dm = info.d, L = S.L, z = (d) => d - L / 2;
  const fd = frontDoor(S, info), rd = rearDoor(S, info, fd);
  const Z = glassZones(S, info, lod), P = doorPlan(S, info);
  const st = [];
  for (const [a, b] of Z.side) st.push(a, b);
  for (const [a, b] of Z.blackBands || []) st.push(a, b);
  if (Z.ws) st.push(Z.ws[0] + 0.05, Z.ws[1] - 0.025, Z.ws[0] - 0.075);
  if (Z.rw) st.push(Z.rw[0] + 0.03, Z.rw[1] - 0.04);
  if (Z.busDoors) for (const [a, b] of Z.busDoors) st.push(a, a + 0.06, (a + b) / 2 - 0.025, (a + b) / 2 + 0.025, b - 0.06, b);
  if ((info.ds.feat || []).some((f) => f === 'oldCargo' || f === 'bed')) st.push(S.bed0, S.bed1);
  const gapsSide = [], gapsTop = [], ds2 = info.ds; // lid — מכסה תא המטען מסומן בקו ציר (r9-cars-c)
  if (!fd && P) for (const q of P.list) st.push(q.c0, q.c1);
  if (!fd && P && info.kind === 'bus') gapsSide.push(...boxGaps(P, z, dm.belt));
  if (ds2.seams) for (const [a, y0, b, y1] of ds2.seams) gapsSide.push([z(a), y0, z(b), y1]); // תפרי לוחות בצד (looks_b.js)
  if (fd && info.kind === 'car') {
    const yTop = dm.belt - 0.012, f = P.front, q = P.rear;
    st.push(f.c0, f.c1); if (q) st.push(q.c0, q.c1);
    // הדלת הקדמית: קצה קדמי, קצה אחורי ותחתית; האחורית — עוקפת את הקשת
    gapsSide.push([z(f.c0), f.y0, z(f.c0), yTop], [z(f.c1), f.y0, z(f.c1), yTop]);
    if (S.nu && S.nu.winTop && !info.ds.xb && !q && L - f.c1 > 2.2) { const a = f.c1 + 0.06, b = f.c1 + 1.02, t = S.nu.winTop + 0.06; gapsSide.push([z(a), f.y0, z(a), t], [z(b), Math.max(f.y0, S.yb(b) + 0.03), z(b), t], [z(a), t, z(b), t]); } // דלת הזזה
    if (q && q.c0 - f.c1 > 0.05) gapsSide.push([z(q.c0), q.y0, z(q.c0), yTop], [z(q.c0), q.y0, z(q.arc ? q.arc.out[0][0] : q.c1), q.y0], [z(f.c0), f.y0, z(f.c1), f.y0]);
    else gapsSide.push([z(f.c0), f.y0, z(q ? (q.arc ? q.arc.out[0][0] : q.c1) : f.c1), f.y0]);
    if (q) {
      const o = q.arc ? q.arc.out : [[q.c1, q.y0]];
      for (let i = 1; i < o.length; i++) gapsSide.push([z(o[i - 1][0]), o[i - 1][1], z(o[i][0]), o[i][1]]);
      gapsSide.push([z(q.c1), o[o.length - 1][1], z(q.c1), yTop]);
    }
    // תפר הכנף / הפגוש: מפינת הפנס אל הקשת הקדמית; והאחורי — מהפנס האחורי אל הקשת האחורית
    // קו הפגוש: כמעט אופקי, מתחתית הפנס אל שפת הקשת
    const noSeam = ds2.own && ds2.own.seams; // looks_a_own.js: התפרים מצוירים בדגם
    const seam = (y, da, s) => { const yy = Math.min(y, S.r + S.ra * 0.8), q = Math.sqrt(Math.max(0, S.ra * S.ra - (yy - S.r) ** 2)); return [z(da + s * (q + 0.004)), yy]; };
    const eF = seam(dm.nose - 0.2, S.dA, -1);
    if (!noSeam) gapsSide.push([z(0.12), eF[1] + 0.03, eF[0], eF[1]]);
    if (S.flatR && !S.gap) {
      // טנדר: התפר בין הקבינה לארגז (אנכי), והדלת האחורית — שני קווים אנכיים בפינות האחוריות
      const dc = S.k3 + 0.03;
      gapsSide.push([z(dc), dm.belt - 0.02, z(dc), S.yb(dc) + 0.03]);
    } else if (!S.boxy && !noSeam) { const eR = seam(Math.min(dm.tail, dm.belt) - 0.24, S.AX[S.AX.length - 1], 1); gapsSide.push([z(L - 0.12), eR[1] + 0.02, eR[0], eR[1]]); }
    // מכסה המנוע (מלמעלה): קצה קדמי ושני צדדים
    const hf = Math.max(0.1, S.recTopF + 0.05);
    const hw = (d) => Math.max(0.2, S.section(d).hw - 0.13);
    const TP = trunkPlan(S, info);
    if (noSeam) { /* קווי המכסה — בדגם */ } else if (TP && TP.front) { // תא קדמי: הקווים במקום שבו הוא נפתח
      const a = TP.xAt(TP.d0), e = TP.xAt(TP.d1); gapsTop.push([-a, z(TP.d0), a, z(TP.d0)], [-a, z(TP.d0), -e, z(TP.d1)], [a, z(TP.d0), e, z(TP.d1)], [-e, z(TP.d1), e, z(TP.d1)]);
    } else if (S.k0 - hf > 0.4) {
      // הקצה הקדמי עוקב אחרי עיגול החרטום (מרכז → פינה), 6 ס"מ מאחורי השפה
      const yh = dm.nose - 0.02, xc = hw(S.k0 * 0.5) * 0.9;
      let dc = hf; while (dc < S.k0 * 0.5 && S.taperY(dc, yh) * W2(S) < xc) dc += 0.01;
      const d0 = ds2.hoodD || S.recF(yh) + 0.075, d1 = Math.min(dc + 0.05, d0 + 0.3);
      if (S.nu && S.nu.hoodCut) { // r9-cars-a: קו המכסה עוקב אחרי עיגול החרטום — שלושה קטעים לכל צד
        const dx = (x) => { let d = S.recF(yh); while (d < S.k0 * 0.5 && S.taperY(d, yh) * W2(S) < x) d += 0.005; return Math.min(d + S.nu.hoodCut, S.k0 * 0.5); }, X = [0.36, 0.72, 1].map((k) => k * xc), D = X.map(dx);
        gapsTop.push([-X[0], z(D[0]), X[0], z(D[0])]);
        for (const sx of [-1, 1]) gapsTop.push([sx * X[0], z(D[0]), sx * X[1], z(D[1])], [sx * X[1], z(D[1]), sx * X[2], z(D[2])], [sx * X[2], z(D[2]), sx * hw(S.k0 - 0.1), z(S.k0 - 0.09)]);
      } else {
      gapsTop.push([-xc * 0.6, z(d0), xc * 0.6, z(d0)]);
      for (const sx of [-1, 1]) {
        gapsTop.push([sx * xc * 0.6, z(d0), sx * xc, z(d1)]);
        gapsTop.push([sx * xc, z(d1), sx * hw(S.k0 - 0.1), z(S.k0 - 0.09)]);
      }
      }
    }
    // תא המטען: הקווים בדיוק במקום שבו הוא נפתח (trunk_plan.js)
    const t1 = L - Math.max(0.06, S.recTopR);
    if (noSeam) { /* תפר הדלת האחורית — בדגם */ } else if (TP && TP.front && ds2.lid && L - S.k3 > 0.45) { // מכסה המנוע שמאחור
      const t0 = S.k3 + 0.035; gapsTop.push([-hw(t0) * 0.95, z(t0), hw(t0) * 0.95, z(t0)]); for (const sx of [-1, 1]) gapsTop.push([sx * hw(t0), z(t0), sx * hw(t1) * 0.97, z(t1)]);
    } else if (TP && !TP.front && (TP.kind === 'lid' || TP.kind === 'hatch')) {
      const x0 = edgeX(TP, S.section(TP.d0).pts[18][1]), m = TP.kind === 'hatch' && !S.boxy ? Math.min(S.k3, t1) : TP.d0;
      gapsTop.push([-x0, z(TP.d0), x0, z(TP.d0)]);
      for (const sx of [-1, 1]) { if (m > TP.d0) gapsTop.push([sx * x0, z(TP.d0), sx * TP.xb, z(m)]); if (t1 > m + 0.02) gapsTop.push([sx * (m > TP.d0 ? TP.xb : x0), z(m), sx * TP.xb, z(t1)]); }
    }
  }
  return { fd, rd, stations: st, gapsSide: ds2.noGap ? [] : gapsSide.slice(0, 16), gapsTop: gapsTop.slice(0, 8), Z };
}

// ---------- הפרטים של מכונית (L0) ----------
export function carTrim(S, info, B, glows, sf) {
  const dm = info.d, ds = info.ds, feat = new Set(ds.feat || []), kind = info.kind, L = S.L, W = S.W;
  const Fr = sf.F, Rr = sf.R, SD = sf.S, T = sf.T;
  // מעבר לקצה הגוף — הנקודה האחרונה שקיימת בגובה הזה (ולא קפיצה פנימה)
  REC = [new Map(), new Map()]; REC.raw = [Fr, Rr];
  const F = onEdge(Fr, -L / 2), R = onEdge(Rr, L / 2);
  const nose = dm.nose, belt = dm.belt, gc = dm.gc, tail = Math.min(dm.tail, S.boxy ? dm.H : dm.tail);
  const big = kind !== 'car' || dm.H > 2.2, bare = !!(ds.bare || (S.nu && S.nu.y0)); // bare — מכניקה גלויה: אחור, פליטה וציפוי הקשתות ב-PARTS (looks_c)
  const FW = [0, 0, -1], RW = [0, 0, 1], UP = [0, 1, 0];
  const front = (x0, x1, y0, y1, off, a, nu = 8, nv = 3, tgt = B.detail, yfn = null) => patch(tgt, (u, v) => {
    const x = lerp(x0, x1, u), y = yfn ? yfn(u, v) : lerp(y0, y1, v);
    return F(x, y);
  }, nu, nv, off, a, FW);
  const rear = (x0, x1, y0, y1, off, a, nu = 8, nv = 3, tgt = B.detail, yfn = null) => patch(tgt, (u, v) => {
    const x = lerp(x0, x1, u), y = yfn ? yfn(u, v) : lerp(y0, y1, v);
    return R(x, y);
  }, nu, nv, off, a, RW);
  const flare = (p, n, size, g, col, omni) => glows.push({ p, n, size, g, col, omni });
  const ybF = S.section(Math.min(0.12, S.dA * 0.3)).yb, ybR = S.section(Math.max(L - 0.12, S.AX[S.AX.length - 1] + (L - S.AX[S.AX.length - 1]) * 0.7)).yb;
  // הרוחב הזמין בחזית (לפני הקשת) בגובה y
  const wAtF = (y) => { let m = 0; for (let d = 0.02; d < S.dA - S.ra * 0.85; d += 0.03) m = Math.max(m, sf.sideX(d, y)); return m; };
  const wAtR = (y) => { let m = 0; for (let d = L - 0.02; d > S.AX[S.AX.length - 1] + S.ra * 0.85; d -= 0.03) m = Math.max(m, sf.sideX(d, y)); if (m < W * 0.25) for (const e of [0.08, 0.14, 0.2]) m = Math.max(m, sf.sideX(L - e, y)); return m; }; // הגלגל כמעט בקצה (micro): מודדים גם מעל הקשת

  // ================= החזית =================
  // תוכנית הפנסים (lamps.js): אותם מספרים לכל רמות הפירוט — הגובה, הרוחב, המיקום והסגנון לפי הנתונים של הדגם
  const LP = lampPlan(S, info, sf);
  const headAt = [];
  const nuFace = !!(S.nu && ds.face), round1 = nuFace && LP.head.round; // פנסים עגולים בתוך פאנל כהה: קודם הפאנל
  if (round1) faceFront({ S, info, B, F, LP, patch, disc, A, L_HEAD, L_DRL, ybF, plateFront, headAt });
  if (ds.noHead) { if (nuFace) faceFront({ S, info, B, F, LP, patch, disc, A, L_HEAD, L_DRL, ybF, plateFront, headAt }); if (nuFace && (feat.has('lip') || (SPORTY.has(info.id) && !(ds.own && ds.own.nose)))) splitter(ybF); } // own.nose — השפה הקדמית בדגם. הפנסים ב-PARTS (looks_c)
  else if (feat.has('superFront') && !nuFace) superFront();
  else {
    // ---- פנסים ראשיים ----
    const HP = LP.head, hl = HP.s;
    const hTop = HP.yt, yL0 = HP.yb;
    const x1 = HP.x1, x0 = HP.x0, lampW = x1 - x0;
    if (HP.round) {
      const chromeRing = feat.has('chromeBumpers') || hl === 'round';
      const sg = nuFace && HP.round.length > 1 ? 10 : 20; // ארבעה פנסים: פחות צלעות לכל אחד
      for (const sx of [-1, 1]) for (const [x, cy, rr] of HP.round) {
        const nd = nuFace && ds.a ? rr * 1.5 : 0.03, fn = (u, v) => F(sx * (x + (u - 0.5) * nd), cy + (v - 0.5) * nd); // r9-cars-a: הנטייה לפי כל שטח הפנס, לא לפי פאה אחת
        const p = F(sx * x, cy);
        let n = S.nu && S.nu.mid ? nrmAt((u, v) => F(sx * (x + (u - 0.5) * 1.6 * rr), cy + (v - 0.5) * 1.6 * rr), 0.1, 0.1, 0.8) : nuFace && ds.a ? nrmAt(fn, 0, 0, 1) : nrmAt(fn, 0.5, 0.5); if (n[2] > 0) n = [-n[0], -n[1], -n[2]]; // mid: הנטייה הממוצעת מתחת לכל הפנס, לא בנקודה אחת
        (LP.head.at || (LP.head.at = [])).push([p, n, rr]);
        const lift = (ds.lamp || {}).lift != null ? ds.lamp.lift : nuFace ? (round1 && ds.face.g ? 0.024 : 0.012) : 0; // דיסקה ישרה על פח מעוגל: מעט החוצה, שלא תיבלע
        const at = (o) => [p[0] + n[0] * (o + lift), p[1] + n[1] * (o + lift), p[2] + n[2] * (o + lift)];
        disc(B.detail, at(0.003), n, rr * 1.18, chromeRing ? A.chrome : A.gloss, sg, rr * 0.97); // טבעת (כרום / שחור)
        disc(B.detail, at(0.0025), n, rr * 0.98, feat.has('worn') ? A.chrome : A.housing, sg, rr * 0.55); // קערת המחזיר
        disc(B.lights, at(0.006), n, rr * (feat.has('worn') ? 0.84 : 0.55), feat.has('worn') ? L_HEAD_OLD : L_HEAD, Math.min(16, sg)); // הנורה / עדשה
        disc(B.lights, at(0.005), n, rr * 0.95, L_DRL, sg, rr * 0.86); // טבעת אור יום
        disc(B.glass, at(0.012), n, rr * 1.0, COVER, sg); // כיסוי שקוף
        if (nuFace && (ds.lamp || {}).ring !== 0) disc(B.lights, at(0.0068), n, rr * 0.8, amberL(sx), Math.min(16, sg), rr * 0.7); // איתות: טבעת ענבר בתוך הפנס
        headAt.push([at(0.03), n]);
      }
      // איתות: נקודה עגולה נפרדת (נתונים) או פס קטן מתחת לפנס החיצוני
      const [ox, ocy, orr] = HP.round.reduce((m, q) => (q[0] > m[0] ? q : m));
      for (const sx of [-1, 1]) {
        if (LP.indF && LP.indF.round) {
          const [ix, iy, ir] = LP.indF.round, p = F(sx * ix, iy);
          disc(B.detail, [p[0], p[1], p[2] - 0.004], FW, ir * 1.25, A.chrome, 14, ir * 0.98);
          disc(B.lights, [p[0], p[1], p[2] - 0.007], FW, ir, amberL(sx), 14);
        } else if (!nuFace) front(sx * (ox - orr * 0.75), sx * (ox + orr * 0.55), ocy - orr - 0.06, ocy - orr - 0.026, 0.006, amberL(sx), 2, 1, B.lights);
      }
    } else {
      for (const sx of [-1, 1]) {
        const a0 = sx < 0 ? -x1 : x0, a1 = sx < 0 ? -x0 : x1;
        const uu = (u) => (sx < 0 ? 1 - u : u); // u ביחס לצד (0 פנימי)
        const X = (u) => lerp(a0, a1, sx < 0 ? 1 - u : u); // u יחסי → x
        const lampF = (e) => (u, v) => { const x = lerp(a0 - e, a1 + e, u); const y = headShape(HP, uu(u), v) + (v - 0.5) * 2 * e; return F(x, y); };
        const part = (u0, u1, v0, v1) => (u, v) => { const ur = lerp(u0, u1, u); return F(X(ur), headShape(HP, ur, lerp(v0, v1, v))); };
        // r4-gfx: פנס אחד שלם — בית כהה, פס אור יום, קערות ועדשות — מצויר בשיידר לפי ה-UV (עם עומק), על משטח צמוד לפח
        patch(B.detail, lampF(0.013), ds.a ? 9 : 12, ds.a ? 2 : 3, 0.003, A.gloss, FW); // אטם שחור מסביב
        patch(B.lights, lampF(0), ds.a ? 9 : 12, ds.a ? 2 : 3, 0.0065, L_HEAD, FW, (u, v) => [uu(u), v]);
        patch(B.lights, part(0.72, 0.965, 0.1, 0.2), 4, 1, 0.009, amberL(sx), FW); // איתות: פס דק בתחתית
        for (const u of lampW > 0.3 ? [0.34, 0.66] : [0.5]) {
          const p = F(X(u), headShape(HP, u, 0.42));
          headAt.push([[p[0], p[1], p[2] - 0.03], FW]);
        }
      }
    }
    if (HP.bar || feat.has('lightLine')) front(-x0, x0, hTop - 0.018, hTop - 0.004, 0.008, L_DRL, 10, 1, B.lights);
    if (nuFace) round1 || faceFront({ S, info, B, F, LP, patch, disc, A, L_HEAD, L_DRL, ybF, plateFront, headAt });
    else {
    // ---- גריל ----
    const GP = LP.grille, gr = GP.s;
    const lampY0 = yL0;
    if (gr !== 'none' && gr !== 'intakes') {
      const gw = GP.w, gy1 = GP.y1, gy0 = GP.y0;
      // טרפז: צר מעט למטה (big) או למעלה (wide)
      const taperK = gr === 'big' ? 0.86 : gr === 'oval' ? 0.8 : 0.95;
      const gx = (u, v) => (u - 0.5) * 2 * gw * lerp(taperK, 1, v);
      const grillF = (e) => (u, v) => F(gx(u, v) * (1 + e * 2), lerp(gy0 - e, gy1 + e, v));
      const chromeFrame = gr === 'ribs' || gr === 'big' || gr === 'temple' || feat.has('chromeBumpers') || feat.has('chromeLine') || info.id === 'luxury';
      patch(B.detail, grillF(0.02), 10, 2, 0.006, chromeFrame ? A.chrome : SPORTY.has(info.id) || feat.has('blackPillars') ? A.gloss : A.frame, FW);
      patch(B.detail, grillF(0), 10, 2, 0.009, A.grille, FW);
      // צלעות / רשת
      if (gr === 'ribs' || gr === 'wide' || gr === 'big') {
        const n = gr === 'ribs' ? 6 : gr === 'big' ? 5 : 3;
        for (let k = 1; k < n; k++) {
          const v = k / n;
          patch(B.detail, (u, vv) => F(gx(u, v) * 0.98, lerp(gy0, gy1, v) + (vv - 0.5) * (gr === 'ribs' ? 0.016 : 0.01)), 8, 1, 0.012, gr === 'ribs' || chromeFrame ? A.chrome : A.metalD, FW);
        }
      }
      if (gr === 'vslits' || gr === 'big') {
        const n = gr === 'big' ? 9 : 7;
        for (let k = 1; k < n; k++) {
          const u = k / n;
          patch(B.detail, (uu2, v) => F(gx(u, v) + (uu2 - 0.5) * 0.012, lerp(gy0, gy1, v)), 1, 3, 0.011, gr === 'vslits' ? A.gloss : A.satin, FW);
        }
      }
      // גריל מקדש (r6-luxury): עמודי כרום זקופים וקורה עבה למעלה
      if (gr === 'temple') {
        for (let k = 1; k < 12; k++) patch(B.detail, (uu2, v) => F(gx(k / 12, v) + (uu2 - 0.5) * 0.02, lerp(gy0, gy1, v)), 1, 3, 0.014, A.chrome, FW);
        patch(B.detail, (u, v) => F((u - 0.5) * 2 * gw * 1.05, gy1 - 0.01 + v * 0.045), 6, 1, 0.012, A.chrome, FW);
      }
      // סמל בדיוני: טבעת כרום קטנה במרכז
      const pb = F(0, gy1 - (gy1 - gy0) * 0.45);
      if (gr !== 'slit' && gr !== 'temple') disc(B.detail, [pb[0], pb[1], pb[2] - 0.014], [0, 0.05, -1], 0.032, A.chrome, 16, 0.022);
    } else if (gr === 'none') {
      // חשמלית: פס שחור דק בין הפנסים
      front(-x0 * 0.92, x0 * 0.92, hTop - 0.035, hTop - 0.018, 0.006, A.gloss, 8, 1);
    }
    // ---- פתח תחתון, ערפל, שפה ----
    const iy0 = ybF + 0.05, iy1 = Math.min(lampY0 - 0.06, ybF + (big ? 0.3 : gr === 'intakes' ? 0.24 : 0.16));
    if (iy1 > iy0 + 0.04) {
      const iw = gr === 'intakes' ? W * 0.22 : W * 0.3;
      const iF = (e) => (u, v) => F((u - 0.5) * 2 * (iw + e) * lerp(1, 0.9, v), lerp(iy0 - e, iy1 + e, v));
      patch(B.detail, iF(0.015), 10, 2, 0.004, A.gloss, FW);
      patch(B.detail, iF(0), 10, 2, 0.007, A.grille, FW);
      for (const v of [0.33, 0.66]) patch(B.detail, (u, vv) => F((u - 0.5) * 2 * iw * 0.97 * lerp(1, 0.9, v), lerp(iy0, iy1, v) + (vv - 0.5) * 0.01), 8, 1, 0.01, A.satin, FW);
      // פתחים צדדיים / פנסי ערפל
      const sideK = gr === 'intakes' ? 0.42 : 0.4;
      for (const sx of [-1, 1]) {
        const xa = W * 0.31, xb = Math.min(W * sideK + 0.02, wAtF(iy1) * 0.94);
        if (xb - xa > 0.06) {
          const sF = (e) => (u, v) => F(sx * lerp(xa - e, xb + e, u), lerp(iy0 + 0.02 - e, iy1 + e - (gr === 'intakes' ? 0 : 0.03), v));
          patch(B.detail, sF(0.012), 3, 2, 0.004, A.gloss, FW);
          patch(B.detail, sF(0), 3, 2, 0.007, A.grille, FW);
          if (gr !== 'intakes' && !big) {
            const p = F(sx * (xa + xb) / 2, (iy0 + iy1) / 2);
            disc(B.detail, [p[0], p[1], p[2] - 0.01], FW, Math.min(0.03, (iy1 - iy0) * 0.3), A.chrome, 12, 0.022);
            disc(B.lights, [p[0], p[1], p[2] - 0.011], FW, 0.021, { ...L_HEAD, c: lin('#c8d0d6') }, 12);
          }
        }
      }
    }
    if (ds.gr === 'intakes' || feat.has('lip') || SPORTY.has(info.id)) splitter(ybF);
    // ---- לוחית קדמית ----
    const plW = 0.52, plH = 0.11;
    const py = LP.plateF != null ? LP.plateF : gr === 'big' || gr === 'ribs' || gr === 'temple' ? Math.max(iy0 + 0.02, Math.min(iy1 - plH - 0.01, ybF + 0.08)) : Math.max(ybF + 0.07, Math.min(iy1 - plH * 0.5, iy0 + 0.05));
    plateFront(-plW / 2, plW / 2, py, py + plH);
    }
    if (S.nu && ds.face && (feat.has('lip') || SPORTY.has(info.id))) splitter(ybF);
  }
  for (const [p, n] of headAt) flare(p, n, big ? 0.6 : 0.42, LG.head, LIGHT_COLORS[0]);

  function splitter(yb0) {
    const sy = yb0 + 0.012, xs = Math.min(wAtF(sy + 0.05) * 0.95, W * 0.46);
    const zAt = (x) => { const p = Fr(x, sy + 0.05) || Fr(x * 0.7, sy + 0.05); return p ? p[2] : -L / 2; };
    patch(B.detail, (u, v) => { const x = (u - 0.5) * 2 * xs; return [x, sy, zAt(x) - 0.045 + v * 0.25]; }, 12, 1, 0, nuFace ? A.trim : A.gloss, UP);
    patch(B.detail, (u, v) => { const x = (u - 0.5) * 2 * xs; return [x, sy - 0.025 + v * 0.025, zAt(x) - 0.045]; }, 12, 1, 0, nuFace ? A.trim : A.gloss, FW);
  }
  function plateFront(x0, x1, y0, y1) {
    const c = F(0, (y0 + y1) / 2);
    const c0 = F(0, y0), c1 = F(0, y1), mid = (y) => (S.nu ? Math.min(lerp(c0[2], c1[2], (y - y0) / (y1 - y0)), lerp(c0[2], c1[2], 0.5) + 0.006) : c[2]); // חרטום נטוי: הלוחית נוטה איתו
    const fl = (u, v) => { const p = F(lerp(x0, x1, u), lerp(y0, y1, v)), m = mid(p[1]); return p ? [p[0], p[1], m + (p[2] - m) * 0.25] : null; };
    patch(B.detail, (u, v) => { const p = F(lerp(x0 - 0.014, x1 + 0.014, u), lerp(y0 - 0.012, y1 + 0.012, v)), m = mid(p[1]); return p ? [p[0], p[1], m + (p[2] - m) * 0.25] : null; }, 3, 1, S.nu ? 0.02 : 0.008, A.black, FW); // מעל צלעות הגריל
    patch(B.lights, fl, 4, 1, S.nu ? 0.026 : 0.014, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateF }, FW, (u, v) => [1 - u, v]);
  }
  // מכונית־על: פנסים דקים על פינות המכסה, פתחי אוויר גדולים, שפתון, פתחי מכסה
  function superFront() {
    const k0 = S.k0, topHW = (d) => S.section(Math.max(0.01, d)).pts[19][0];
    const comet = feat.has('lightLine');
    // r4-gfx: פנס דק ומשוך לאחור על כתף המכסה — משטח אחד עם UV (הפנס עצמו בשיידר, עם עומק), במקום ערימת לוחות
    const dF = k0 * (ds.lampD || 0.2), dL = 0.125, sweep = k0 * 0.16;
    const lampX = (d, u, sx, e = 0) => { const hw = topHW(d); return sx * lerp(hw * (comet ? 0.46 : 0.5) - e, hw * 0.95 + e, u); };
    const lampD = (u, v, e = 0) => dF + sweep * u * u + (v - 0.5) * (dL * (0.55 + 0.45 * u) + 2 * e);
    const lamp = (sx, e) => (u, v) => { const d = lampD(u, v, e); return T(d, lampX(d, u, sx, e)); };
    for (const sx of [-1, 1]) {
      patch(B.detail, lamp(sx, 0.012), 12, 3, 0.003, A.gloss, UP);
      patch(B.lights, lamp(sx, 0), 12, 3, 0.0065, L_HEAD, UP, (u, v) => [u, v]);
      patch(B.lights, (u, v) => { const uu = 0.6 + u * 0.32, d = lampD(uu, 0.08 + v * 0.12); return T(d, lampX(d, uu, sx)); }, 4, 1, 0.009, amberL(sx), UP);
      const d = lampD(0.55, 0.5), p = T(d, lampX(d, 0.55, sx));
      headAt.push([[p[0], p[1] + 0.03, p[2] - 0.02], [0, 0.25, -1]]);
    }
    if (comet) { const y = nose - 0.05; front(-W * 0.3, W * 0.3, y, y + 0.012, 0.008, L_DRL, 14, 1, B.lights); }
    const yb0 = ybF;
    const iy0 = yb0 + 0.065, iy1 = nose - Math.max(0.06, (nose - gc) * 0.24);
    const wI = Math.min(wAtF(iy0), wAtF(iy1)) * 0.9, xa = W * 0.17;
    if (iy1 > iy0 + 0.05) {
      for (const sx of [-1, 1]) {
        const a0 = sx < 0 ? -wI : xa, a1 = sx < 0 ? -xa : wI;
        front(a0 - 0.015, a1 + 0.015, iy0 - 0.012, iy1 + 0.012, 0.004, A.gloss, 6, 3);
        front(a0, a1, iy0, iy1, 0.007, A.grille, 6, 3);
        for (const t of [0.35, 0.68]) { const y = iy0 + (iy1 - iy0) * t; front(a0 + 0.01, a1 - 0.01, y - 0.006, y + 0.006, 0.011, A.satin, 6, 1); }
      }
      const cy1 = iy0 + (iy1 - iy0) * (comet ? 0.55 : 0.75);
      front(-xa + 0.05, xa - 0.05, iy0, cy1, 0.007, A.grille, 6, 2);
      front(-xa + 0.03, xa - 0.03, cy1, cy1 + 0.012, 0.01, A.gloss, 6, 1);
    }
    splitter(yb0);
    const vents = comet ? [[0.62, 0.9, 0.3, 0.34], [0.62, 0.9, 0.4, 0.44]] : [[0.5, 0.88, 0.16, 0.2], [0.5, 0.88, 0.25, 0.29], [0.5, 0.88, 0.34, 0.38]];
    for (const [a0, a1, b0, b1] of vents) for (const sx of [-1, 1]) {
      patch(B.detail, (u, v) => { const d = k0 * (a0 + (a1 - a0) * v), hw = topHW(d); return T(d, sx * hw * (b0 + (b1 - b0) * u)); }, 1, 4, 0.004, A.grille, UP);
    }
    const plW = 0.52, plH = 0.11, py = yb0 + 0.08;
    plateFront(-plW / 2, plW / 2, py, py + plH);
  }

  // ================= האחור =================
  if (!info.cabOnly) {
    const TP = LP.tail, tl = TP.s;
    const tTop = TP.yt, ty0 = TP.yb, tH = tTop - ty0;
    const tx1 = TP.x1, tx0 = TP.x0;
    const tailAt = [];
    if (ds.noTail) { /* הפנסים ב-PARTS (looks_c) */ } else if (TP.round) {
      for (const sx of [-1, 1]) for (const [x, cy, rr] of TP.round) {
        const p = R(sx * x, cy); let n = nrmAt((u, v) => R(sx * (x + (u - 0.5) * 0.02), cy + (v - 0.5) * 0.02), 0.5, 0.5); if (n[2] < 0) n = [-n[0], -n[1], -n[2]];
        const at = (o) => [p[0] + n[0] * o, p[1] + n[1] * o, p[2] + n[2] * o];
        disc(B.detail, at(0.004), n, rr * 1.15, A.chrome, 18, rr * 0.97);
        disc(B.lights, at(0.006), n, rr, L_TAIL, 18, rr * 0.38);
        disc(B.lights, at(0.007), n, rr * 0.38, x === TP.round[0][0] ? L_TAIL : L_REV, 12);
        disc(B.glass, at(0.014), n, rr * 1.02, COVER, 18);
        tailAt.push([at(0.03), n]);
      }
      // איתות אחורי: פס ענבר קטן מתחת לפנס הפנימי
      const [ix, icy, irr] = TP.round.reduce((m, q) => (q[0] < m[0] ? q : m));
      for (const sx of [-1, 1]) rear(sx * (ix - irr * 0.7), sx * (ix + irr * 0.7), icy - irr - 0.05, icy - irr - 0.02, 0.006, amberL(sx), 2, 1, B.lights);
    } else {
      for (const sx of [-1, 1]) {
        const a0 = sx < 0 ? -tx1 : tx0, a1 = sx < 0 ? -tx0 : tx1;
        const uu = (u) => (sx < 0 ? 1 - u : u);
        const X = (u) => lerp(a0, a1, sx < 0 ? 1 - u : u);
        const lampF = (e) => (u, v) => R(lerp(a0 - e, a1 + e, u), tailShape(TP, uu(u), v) + (v - 0.5) * 2 * e);
        const part = (u0, u1, v0, v1) => (u, v) => { const ur = lerp(u0, u1, u); return R(X(ur), tailShape(TP, ur, lerp(v0, v1, v))); };
        // r4-gfx: עדשה אחת — מוליך אור לאורך המתאר, מנסרות ועומק בשיידר; רוורס ואיתות כפסים נפרדים
        patch(B.detail, lampF(0.007), ds.a ? 8 : 10, ds.a ? 2 : 3, 0.003, A.gloss, RW);
        patch(B.lights, lampF(0), ds.a ? 8 : 10, ds.a ? 2 : 3, 0.0065, L_TAIL, RW, (u, v) => [uu(u), v]);
        if (tl === 'vert') {
          patch(B.lights, part(0.2, 0.8, 0.1, 0.24), 3, 1, 0.009, L_REV, RW);
          patch(B.lights, part(0.2, 0.8, 0.3, 0.46), 3, 1, 0.009, amberL(sx), RW);
        } else {
          patch(B.lights, part(0.1, 0.36, 0.3, 0.5), 3, 1, 0.009, L_REV, RW);
          patch(B.lights, part(0.42, 0.82, 0.3, 0.5), 4, 1, 0.009, amberL(sx), RW);
        }
        const p = R(X(0.5), tailShape(TP, 0.5, 0.5));
        tailAt.push([[p[0], p[1], p[2] + 0.03], RW]);
      }
      if (TP.bar) { rear(-tx0 - 0.01, tx0 + 0.01, tTop - 0.034, tTop - 0.004, 0.003, A.gloss, 12, 1); rear(-tx0, tx0, tTop - 0.026, tTop - 0.012, 0.006, L_TAILLED, 12, 1, B.lights); }
    }
    for (const [p, n] of tailAt) flare(p, n, 0.3, LG.tail, LIGHT_COLORS[1]);
    // פנס בלימה עליון (על קצה הגג / הספוילר)
    if (kind === 'car' && !big && !feat.has('oldCargo') && !feat.has('tonneau') && !feat.has('openTop') && !ds.noThird) { // noThird — הפנס ב-PARTS
      const d = S.boxy ? L - 0.03 : S.k2 + 0.02;
      if (S.boxy) { const p = R(0, dm.H - 0.08); patch(B.lights, (u, v) => R((u - 0.5) * 0.36, dm.H - 0.09 + v * 0.025) || p, 4, 1, 0.006, L_TAILLED, RW); }
      else patch(B.lights, (u, v) => T(d + v * (S.gap ? 0.006 : 0.02), (u - 0.5) * 0.34), 4, 1, 0.005, L_TAILLED, UP);
    }
    // לוחית אחורית (מוארת), פגוש: פס שחור תחתון, מחזירי אור
    const rpy = LP.plateR;
    const cR = R(0, rpy + 0.055);
    const tiltR = S.nu && S.nu.bk ? (R(0, rpy + 0.11)[2] - R(0, rpy)[2]) / 0.11 : 0; // אחור הפוך / נטוי: הלוחית נוטה איתו (r9-cars-c)
    const flR = (x0, x1, y0, y1) => (u, v) => { const p = R(lerp(x0, x1, u), lerp(y0, y1, v)), m = tiltR ? cR[2] + tiltR * (lerp(y0, y1, v) - rpy - 0.055) : cR[2]; return p ? [p[0], p[1], m + (p[2] - m) * 0.25] : null; };
    if (!(ds.own && ds.own.plate)) patch(B.detail, flR(-0.29, 0.29, rpy - 0.022, rpy + 0.135), 3, 1, 0.006, A.black, RW);
    patch(B.lights, flR(-0.26, 0.26, rpy, rpy + 0.11), 4, 1, 0.012, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR }, RW, (u, v) => [u, v]);
    const by0 = ybR + 0.02, by1 = ybR + (big ? 0.18 : 0.12);
    const ownR = S.flatR && !!S.gap; // r9-cars-a: הפגוש חלק מהפח (nu.rr)
    if (bare || (ds.own && ds.own.back)) { /* PARTS */ } else if (big || (S.flatR && !ownR)) rear(-W * 0.43, W * 0.43, by0, by1, 0.005, A.trim, 12, 1);
    else if (S.nu && ds.face) faceRear({ S, info, B, R, LP, patch, A, L_TAIL, ybR, rpy, feat, wAtR });
    else {
      // r4-gfx — האחור (מה שרואים הכי הרבה ממצלמת הנהיגה): דיפיוזר כהה בצורת טרפז עם צלעות, קו הפגוש, שולי דלת תא המטען
      // מהפנסים אל הפגוש, ופס מעל הלוחית עם שתי נורות
      const dy1 = Math.min(ybR + 0.19, rpy - 0.06), dw = (v) => W * lerp(0.43, 0.33, v);
      if (!feat.has('diffuser')) {
        patch(B.detail, (u, v) => R((u - 0.5) * 2 * dw(v), lerp(by0 - 0.01, dy1, v)), 14, 3, 0.005, A.trim, RW);
        for (const fx of [-0.42, -0.14, 0.14, 0.42]) patch(B.detail, (u, v) => R((fx + (u - 0.5) * 0.035) * W * 0.62, lerp(by0, dy1 - 0.02, v)), 1, 2, 0.013, A.satin, RW);
      }
      const TK0 = trunkPlan(S, info), ys = TK0 ? TK0.yL : rpy - 0.035, xs = wAtR(ys) * 0.93, xt = TK0 ? TK0.xb : TP.round ? W * 0.3 : tx0 + 0.015; // בקו שבו המכסה נפתח
      rear(-xs, xs, ys - 0.004, ys + 0.004, 0.002, A.gloss, 18, 1);
      if (ty0 - ys > 0.08) for (const sx of [-1, 1]) patch(B.detail, (u, v) => R(sx * (xt + (u - 0.5) * 0.008), lerp(ys, ty0, v)), 1, 4, 0.002, A.gloss, RW);
      const barA = feat.has('chromeLine') || feat.has('chromeBumpers') || info.id === 'luxury' || (info.base || info.id) === 'taxi' ? A.chrome : A.gloss;
      if (ty0 - rpy > 0.17 || !TP.bar) rear(-0.31, 0.31, rpy + 0.142, rpy + 0.164, 0.012, barA, 6, 1);
    }
    if (!bare && !ownR && !(ds.own && ds.own.back)) for (const sx of [-1, 1]) rear(sx * W * 0.36, sx * W * 0.43, by1 + 0.02, by1 + 0.045, 0.007, A.refl, 1, 1);
    // טנדר: פגוש מדרגה מתחת לדלת האחורית, וידית באמצע הדלת
    if (S.flatR && !ownR && !feat.has('chromeBumpers') && !bare && !ds.noTail && !ds.cut) {
      const pr = R(0, gc + 0.36);
      B.detail.rbox(0, gc + 0.33, pr[2] + 0.06, W * 0.94, 0.17, 0.17, 0.035, A.metalD, 2);
      B.detail.box(0, gc + 0.42, pr[2] + 0.13, W * 0.5, 0.012, 0.05, A.black);
      rear(-0.13, 0.13, tail - 0.17, tail - 0.115, 0.006, A.gloss, 2, 1);
    }
    if (feat.has('diffuser')) {
      const dy0 = Math.max(gc + 0.02, ybR + 0.012), dy1 = dy0 + Math.min(0.18, (dm.tail - gc) * 0.26); // מעל תחתית הפגוש: קודם הלוח ירד מתחתיו ונראה תלוי באוויר
      rear(-W * 0.4, W * 0.4, dy0, dy1, 0.009, A.grille, 10, 2);
      for (const fx of [-0.3, -0.15, 0.15, 0.3]) { const p = R(fx * W, (dy0 + dy1) / 2); B.detail.box(fx * W, (dy0 + dy1) / 2 - 0.01, p[2] - 0.1, 0.014, dy1 - dy0, 0.28, A.trim); }
    }
    // פליטה
    if (!info.ev && !big && !bare && !ds.noPipe && !(info.tune && info.tune.exhaust)) { // noPipe — הפליטה ב-PARTS (looks_c) // אגזוז של המוסך — mesh_tune.js
      const ey = Math.max(gc + 0.11, ybR + 0.075);
      const xs = S.nu && S.nu.ex ? S.nu.ex : feat.has('centerExhaust') ? [-0.09, -0.03, 0.03, 0.09] : feat.has('quad') ? [-W * 0.38, -W * 0.3, W * 0.3, W * 0.38] : SPORTY.has(info.id) || info.id === 'luxury' ? [-W * 0.34, W * 0.34] : [-W * 0.3];
      for (const [x, ey1, er] of ds.ex || xs.map((x) => [x, ey, 0.038])) { // ds.ex — [[x, y, רדיוס]…]: פליטה במקום אחר (looks_c)
        const p = R(x, ey1 + 0.05);
        B.detail.cyl(x, ey1, p[2] - 0.02, er, er, 0.12, 'z', A.chrome, 14, true);
        B.detail.cyl(x, ey1, p[2] - 0.026, er - 0.008, er - 0.008, 0.11, 'z', A.black, 12, false);
        if (ds.tips) for (const [r1, r0, m, e] of [[1, 0.8, A.chrome, 0], [0.81, 0.62, { c: lin('#26282a'), mr: [0, 0.6] }, 0.0004], [0.63, 0, { c: lin('#020202'), mr: [0, 0.6] }, 0.0008]]) disc(B.detail, [x, ey1, p[2] + 0.0405 + e], RW, er * r1, m, 12, er * r0); // tips — קצה מלא: טבעת, דופן פנימית ופתח
        (glows.ex || (glows.ex = [])).push([x, ey1, p[2] + 0.03, xs.length > 2 ? 0.75 : 1]);
      }
    }
    // שמשה אחורית על הדופן האחורית (רכב "קופסה": שטח, מיניוואן, ג'יפ, ואן) — זכוכית כהה ומסגרת
    if (S.boxy && !feat.has('vanBox') && kind !== 'bus' && !feat.has('openTop')) {
      const gy0 = belt + 0.06, gy1 = dm.H - 0.1, gx = Math.min(wAtR(gy0), wAtR(gy1)) - 0.12;
      if (gx > 0.3 && gy1 > gy0 + 0.15) {
        rear(-gx - 0.03, gx + 0.03, gy0 - 0.03, gy1 + 0.03, 0.004, A.gloss, 8, 3, B.detail);
        rear(-gx, gx, gy0, gy1, 0.008, { t: 2 }, 8, 3, B.glass);
        // מגב אחורי
        const p = R(0, gy0 + 0.02);
        B.detail.box(0.18, gy0 + 0.03, p[2] + 0.02, 0.4, 0.012, 0.012, A.black, 0, 0, 0.35);
      }
    }
    if (feat.has('vanBox') && !ds.ownBack) { // ownBack — הדלתות ב-looks_b_2.js
      // דלתות אחוריות: קו אמצעי וחלונות קטנים
      const gy0 = belt + 0.15, gy1 = dm.H - 0.35;
      rear(-0.006, 0.006, gc + 0.35, dm.H - 0.12, 0.004, A.black, 1, 4);
      for (const sx of [-1, 1]) { rear(sx * 0.095, sx * 0.645, gy0 - 0.025, gy1 + 0.025, 0.004, A.gloss, 4, 6); rear(sx * 0.12, sx * 0.62, gy0, gy1, 0.007, { t: 2 }, 4, 6, B.glass); }
    }
  }

  // ================= הצד =================
  const fd = frontDoor(S, info);
  if ((ds.cab || (ds.own && ds.own.mirror)) && info.cabOnly) { /* מראות גדולות — trim_trucks.js / looks_b_2.js */ } else if (kind !== 'bus') {
    // מראות: בסיס שחור ליד העמוד הקדמי, זרוע, כיפה בצבע הרכב, זכוכית אחורה, איתות
    const md = mirrorD(S, info), onDoor = doorPlan(S, info);
    for (const sx of [-1, 1]) {
      const from = nowAt(B);
      if (ds.noGap) continue; // המראות על מסגרת השמשה (PARTS)
      if (S.nu) { if (!ds.ownMirror) faceMirror({ S, info, B, SD, md, A, paint, amberL, patch }, sx); if (onDoor) markDoor(B, from, sx < 0 ? 1 : 2); continue; }
      const yb0 = belt + (big ? 0.25 : 0.02);
      const p = SD(md, yb0, sx);
      const mw = big ? 0.13 : 0.2, mh = big ? 0.3 : 0.105, mz = big ? 0.09 : 0.075;
      const cx = p[0] + sx * (mw / 2 + (big ? 0.08 : 0.07)), cy = yb0 + mh / 2 + 0.035, cz = p[2] + 0.05;
      // בסיס משולש על הדלת וזרוע
      B.detail.box(p[0] + sx * 0.012, yb0 + 0.03, p[2] + 0.04, 0.03, 0.06, 0.12, A.gloss);
      B.detail.box((p[0] + cx) / 2 - sx * 0.01, yb0 + 0.04, cz + 0.015, Math.abs(cx - p[0]) * 0.8, 0.03, 0.045, A.gloss, 0, 0, sx * 0.12);
      // כיפה: חצי אליפסואיד (הקדמי) בצבע + גב שחור עם מראה
      ellipsoid(B.shell, [cx, cy, cz], mw / 2, mh / 2, mz, paint, [0, sx * 0.08, 0], 14, 8, [Math.PI, Math.PI * 2]);
      ellipsoid(B.detail, [cx, cy, cz], mw / 2, mh / 2, 0.012, A.gloss, [0, sx * 0.08, 0], 14, 6, [0, Math.PI]);
      ellipsoid(B.detail, [cx, cy, cz + 0.004], mw * 0.42, mh * 0.4, 0.012, A.mirror, [0, sx * 0.08, 0], 14, 4, [0, Math.PI]);
      // איתות על הכיפה
      patch(B.lights, (u, v) => [cx + sx * (mw * 0.12 + u * mw * 0.32), cy - mh * 0.22 + v * mh * 0.12, cz - mz * 0.82], 1, 1, 0.003, amberL(sx), [0, 0, -1]);
      if (onDoor) markDoor(B, from, sx < 0 ? 1 : 2); // המראה זזה עם הדלת
    }
  } else {
    for (const sx of [-1, 1]) {
      const p = F(sx * W * 0.47, 2.3);
      B.detail.box(p[0] + sx * 0.18, 2.35, p[2] - 0.1, 0.36, 0.04, 0.04, A.black);
      B.detail.rbox(p[0] + sx * 0.38, 2.05, p[2] - 0.12, 0.08, 0.4, 0.14, 0.03, A.black, 2);
    }
  }
  // ידיות דלתות (שטוחות, בצבע או כרום) מעל קו הכתף
  if (doorPlan(S, info) && !ds.cab && !ds.noGap && !(ds.own && ds.own.handle)) { // noGap — גיגית בלי קווי דלת ובלי ידיות (באגי)
    const handleA = feat.has('chromeLine') || feat.has('chromeBumpers') ? A.chrome : paint;
    const yH = belt - (big ? 0.2 : 0.085);
    for (const sx of [-1, 1]) for (const dr of doorPlan(S, info).list) {
      if (dr.only && dr.only !== sx) continue;
      const d = dr.c1 - 0.2, from = nowAt(B);
      patch(B.detail, (u, v) => SD(d + (u - 0.5) * 0.13, yH + (v - 0.5) * 0.034, sx), 2, 1, 0.0025, A.gloss, [sx, 0, 0]);
      patch(handleA === paint ? B.shell : B.detail, (u, v) => { const q = SD(d + (u - 0.5) * 0.115, yH + 0.003 + (v - 0.5) * 0.02, sx); return q; }, 2, 1, 0.008, handleA, [sx, 0, 0]);
      markDoor(B, from, dr.code + (sx > 0 ? 1 : 0));
    }
    if (feat.has('chromeLine')) for (const sx of [-1, 1]) patch(B.detail, (u, v) => SD(S.k0 + 0.15 + (S.k3 - S.k0 - 0.3) * u, belt - 0.004 + v * 0.01, sx), 10, 1, 0.004, A.chrome, [sx, 0, 0]);
    // פתח אוויר צדי (מכוניות־על): טרפז — השפה הקדמית נוטה לאחור כלפי מעלה, השפה התחתונה ארוכה; מסגרת כהה מבריקה,
    // פנים שחור עמוק ושלושה צלעות אופקיות
    if (feat.has('sideIntake')) for (const sx of [-1, 1]) {
      const z1 = S.AX[1] - S.ra - 0.1, zb = z1 - 0.5, zt = z1 - 0.26, y0 = gc + 0.27, y1 = gc + 0.52;
      const at = (u, v, e) => SD(lerp(zb - e, zt - e, v) + (z1 + e - lerp(zb - e, zt - e, v)) * u, lerp(y0 - e, y1 + e, v), sx);
      patch(B.detail, (u, v) => at(u, v, 0.012), 4, 2, 0.004, A.gloss, [sx, 0, 0]);
      patch(B.detail, (u, v) => at(u, v, 0), 4, 2, 0.006, A.grille, [sx, 0, 0]);
      for (const v of [0.3, 0.55, 0.8]) patch(B.detail, (u, w) => at(u, v + (w - 0.5) * 0.06, -0.004), 3, 1, 0.008, A.gloss, [sx, 0, 0]);
    }
  }
  // ציפוי פנימי של הקשתות: לוח כהה (בלי לראות דרך הרכב)
  for (const da of S.AX) {
    if ((info.cabOnly && da > S.L) || bare) continue;
    for (const sx of [-1, 1]) {
      const x = sx * (W / 2 - info.tw - 0.07);
      let top = Math.min(S.r * 2 + 0.06, S.ytop(da) - 0.08);
      for (let q = -1; q <= 1; q += 0.25) top = Math.min(top, sf.topY(Math.max(0.01, Math.min(L - 0.01, da + q * S.ra)), Math.abs(x) + 0.02) - 0.05);
      const bot = S.nu && (S.nu.liner || S.nu.linerY) ? S.nu.liner || S.nu.linerY : S.gap ? S.gc - 0.02 : Math.max(S.r * 0.3, S.gc - 0.01); // לא נמוך מתחתית הגוף; liner — תחתית הציפוי, כשהסרנים גלויים מתחת; linerY — רק הגובה, הקשתות כרגיל
      if (top > bot + 0.1) B.detail.box(x, (top + bot) / 2, da - L / 2, 0.02, top - bot, S.ra * 2, A.under);
    }
  }
  if (kind === 'car' && !info.cabOnly && !(S.nu && (S.nu.y0 || S.nu.liner || S.nu.trap))) archLips(S, info, B, sf);
  // מגבים על בסיס השמשה
  if (S.k1 - S.k0 > 0.15 && !(ds.own && ds.own.wipers)) { // own.wipers — מגבים ב-looks_b_2.js
    const d = S.k0 + 0.03;
    for (const [x0, x1] of [[-W * 0.36, -0.02], [W * 0.06, W * 0.4]]) {
      patch(B.detail, (u, v) => { const x = lerp(x0, x1, u); const dd = d + 0.03 * Math.abs(u - 0.15) + v * (ds.cab && ds.cab.own ? 0.006 : 0.016); return T(dd, x); }, 6, 1, 0.012, A.gloss, UP);
    }
  }

  liveries(S, info, B, sf, false);
  extraFeat(S, info, B, glows, sf, { F, R, SD, T, FW, RW, UP });
  const PX = partsOf(info); if (PX) PX(partKit(0, { raw: { nowAt, markDoor, patch, disc, A, fixed, paint, glows }, S, info, B, F, R, SD, T, LP, flare, glows, ex: (p) => (glows.ex || (glows.ex = [])).push(p) }));
  drawA(S, info, B, 0, { onLid: lidOf(B, S, info, 0), nowAt, markDoor, F, R, SD, T, patch, disc, ellipsoid, A, fixed, paint, L_HEAD, L_DRL, L_TAIL, glows, LP, wAtF, wAtR }); // r9-cars-a
  luxFeat(S, info, B, sf, 0, { patch, fixed, paint, ellipsoid, A, sf: { T, SD } });

  // ================= הגג ופריטים מיוחדים =================
  if (feat.has('rails') || feat.has('railsBlack')) for (const sx of [-1, 1]) {
    const dm0 = S.k1 + 0.08, dm1 = (S.boxy ? L - 0.25 : S.k2 - 0.05);
    const x = sx * (S.section((dm0 + dm1) / 2).pts[19][0] - 0.02);
    const y = S.Hr + 0.012;
    if (S.nu) { // המסילה עוקבת אחרי קשת הגג
      const X = (d) => S.section(d).pts[18], n = 4, pt = (k) => { const d = lerp(dm0, dm1, k / n), q = X(d); return [sx * (q[0] - 0.03), q[1] + (k && k < n ? 0.05 : 0.005), d - L / 2]; };
      const P = Array.from({ length: n + 1 }, (_, k) => pt(k)); P.splice(1, 0, [P[0][0], X(dm0 + 0.12)[1] + 0.048, dm0 + 0.12 - L / 2]); P.splice(P.length - 1, 0, [P[P.length - 1][0], X(dm1 - 0.12)[1] + 0.048, dm1 - 0.12 - L / 2]);
      B.detail.sweep(P, P.map(() => [0.017, 0.015, 3]), feat.has('railsBlack') ? A.gloss : A.silver, { seg: 6 });
      continue;
    }
    B.detail.box(x, y + 0.045, (dm0 + dm1) / 2 - L / 2, 0.035, 0.028, dm1 - dm0, feat.has('railsBlack') ? A.gloss : A.silver);
    for (const u of [0.02, 0.98]) B.detail.box(x, y + 0.02, dm0 + (dm1 - dm0) * u - L / 2, 0.035, 0.05, 0.09, A.black);
  }
  if (feat.has('fin')) {
    const d = S.boxy ? L - 0.35 : S.k2 - 0.14, y0 = S.ytop(d) - 0.005;
    ellipsoid(B.detail, [0, y0, d - L / 2], 0.03, 0.055, 0.11, A.gloss, [0, 0, 0], 10, 6, [0, Math.PI * 2], [0, Math.PI / 2]);
  }
  const nSp = nowAt(B);
  if (feat.has('spoiler')) {
    const d = L - 0.1, y = S.ytop(d) + 0.006;
    patch(B.shell, (u, v) => [(u - 0.5) * W * 0.8, y + 0.03 * v + 0.006 * Math.sin(Math.PI * u), d - L / 2 - 0.03 + v * 0.1], 8, 1, 0, paint, UP);
    patch(B.shell, (u, v) => [(u - 0.5) * W * 0.8, y + 0.03 * v, d - L / 2 + 0.07], 8, 1, 0, paint, RW);
    // כשתא המטען פתוח רואים אותה מלמטה: גב, ושיפוע אל הפח
    patch(B.shell, (u, v) => [(u - 0.5) * W * 0.8, y + 0.03 * v, d - L / 2 + 0.068], 8, 1, 0, paint, FW);
    for (const n of [UP, [0, -1, 0]]) patch(B.shell, (u, v) => { const x = (u - 0.5) * W * 0.8, q = T(d - 0.17, x)[1]; return [x, q + (y - q) * v - (n === UP ? 0 : 0.002), d - L / 2 - 0.17 + 0.14 * v]; }, 8, 1, 0, paint, n);
  }
  if (feat.has('wing')) {
    const d = L - 0.3, y = S.ytop(d) + 0.24;
    B.detail.box(0, y, d - L / 2, W * 0.86, 0.022, 0.27, A.gloss, 0, -0.1);
    for (const sx of [-1, 1]) B.detail.box(sx * W * 0.43, y - 0.02, d - L / 2, 0.012, 0.1, 0.3, A.gloss);
    for (const sx of [-0.32, 0.32]) B.detail.box(sx, y - 0.12, d - L / 2 + 0.04, 0.025, 0.22, 0.09, A.gloss);
  }
  onTrunk(B, nSp, S, info); // הכנף על המכסה — זזה איתו
  if (feat.has('stripes')) {
    // פסי מרוץ על המכסה והגג (לבן) — מעט מעל הפח
    for (const sx of [-1, 1]) {
      const xs0 = sx * 0.08, xs1 = sx * 0.2;
      const nz = S.recF(nose) + 0.03;
      for (const [d0, d1] of [[nz, S.k0 - 0.09], [S.k1 + 0.03, S.k2 - 0.02], [S.k3 + 0.05, L - S.recTopR - 0.03]]) if (d1 - d0 > 0.12)
        patch(B.shell, (u, v) => T(lerp(d0, d1, u), lerp(xs0, xs1, v)), Math.max(3, Math.round((d1 - d0) / 0.12)), 1, 0.0025, fixed('#f1f1ee'), UP);
    }
  }
  if (feat.has('pushguard')) {
    const p = F(0, gc + 0.35);
    B.detail.box(0, gc + 0.33, p[2] - 0.08, W * 0.5, 0.05, 0.05, A.black);
    B.detail.box(0, gc + 0.55, p[2] - 0.08, W * 0.5, 0.05, 0.05, A.black);
    for (const sx of [-1, 1]) B.detail.box(sx * W * 0.22, gc + 0.45, p[2] - 0.07, 0.05, 0.34, 0.05, A.black);
  }
  if (feat.has('chromeBumpers')) {
    const pf = F(0, gc + 0.3), pr = R(0, gc + 0.35);
    B.detail.rbox(0, gc + 0.3, pf[2] - 0.05, W * 1.0, 0.15, 0.12, 0.05, A.chrome, 2);
    B.detail.rbox(0, gc + 0.35, pr[2] + 0.05, W * 1.0, 0.15, 0.12, 0.05, A.chrome, 2);
  }
  if (feat.has('spare') && !ds.spareOwn) {
    const n0 = nowAt(B);
    const p = R(0, belt - 0.1);
    const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, belt - 0.05, p[2] + 0.14);
    B.detail.addGeom(new THREE.CylinderGeometry(S.r, S.r, 0.24, 20), m, A.rubber);
    B.detail.cyl(0, belt - 0.05, p[2] + 0.27, S.r * 0.62, S.r * 0.62, 0.02, 'z', A.steel, 16);
    onTrunk(B, n0, S, info);
  }
  if (feat.has('taxiSign')) {
    const d = (S.k1 + S.k2) / 2, y = S.ytop(d) + 0.01;
    B.detail.box(0, y + 0.02, d - L / 2, 0.5, 0.04, 0.2, A.black);
    B.lights.rbox(0, y + 0.11, d - L / 2, 0.42, 0.14, 0.16, 0.04, { c: C.sign, mr: [0, 0.3], g: LG.aux }, 2);
    for (const w of [1, -1]) patch(B.lights, (u, v) => [w * (u - 0.5) * 0.36, y + 0.055 + v * 0.11, d - L / 2 + w * 0.0815], 1, 1, 0.001, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, [0, 0, w], (u, v) => decalUV('sign', u, v));
    glows.push({ p: [0, y + 0.11, d - L / 2], n: [0, 1, 0], size: 0.45, g: LG.aux, col: '#ffd040', omni: true });
  }
  if ((feat.has('beacon') || feat.has('beaconAmber')) && !(ds.own && ds.own.beacon)) {
    const amber = feat.has('beaconAmber');
    const d = kind === 'car' && (info.base || info.id) !== 'ambulance' ? S.k1 + 0.22 : Math.max(S.k1 + 0.15, 0.4);
    const y = S.ytop(d) + 0.012;
    const bw = Math.min(W * 0.72, 1.3);
    B.detail.box(0, y + 0.02, d - L / 2, bw + 0.04, 0.04, 0.24, A.black);
    for (const sx of [-1, 1]) {
      const g = amber ? LG.aux : sx < 0 ? LG.sirA : LG.sirB;
      const col = amber ? C.amber : sx < 0 ? C.sirenR : C.sirenB;
      B.lights.rbox(sx * bw * 0.25, y + 0.09, d - L / 2, bw * 0.46, 0.1, 0.2, 0.04, { c: col, mr: [0, 0.1], g }, 2);
      glows.push({ p: [sx * bw * 0.25, y + 0.1, d - L / 2], n: [0, 1, 0], size: 0.55, g, col: amber ? '#ffa020' : LIGHT_COLORS[g], omni: true });
    }
    if ((info.base || info.id) === 'ambulance') for (const sx of [-1, 1]) {
      const g = sx < 0 ? LG.sirA : LG.sirB;
      B.lights.box(sx * (W / 2 - 0.12), S.Hr - 0.05, L / 2 - 0.05, 0.12, 0.08, 0.04, { c: sx < 0 ? C.sirenR : C.sirenB, mr: [0, 0.1], g });
      glows.push({ p: [sx * (W / 2 - 0.12), S.Hr - 0.05, L / 2 - 0.02], n: [0, 0, 1], size: 0.7, g, col: LIGHT_COLORS[g] });
    }
  }
  if (feat.has('destination')) {
    const p = F(0, S.Hr - 0.25);
    B.lights.box(0, S.Hr - 0.22, p[2] + 0.03, W * 0.7, 0.2, 0.02, { c: lin('#1a1405'), mr: [0, 0.3], g: LG.aux });
  }
  if (feat.has('oldCargo')) {
    // ארגז פתוח: דפנות פנימיות, רצפת עץ, דופן הקבינה ודלת אחורית מבפנים; המטען על הרצפה
    const b0 = S.k3 + 0.04, b1 = L - 0.07, fy = dm.floor || 0.78;
    const edge = (d) => S.section(d).pts[18];
    const inner = { c: lin('#2a62a4'), mr: [0, 0.55] }, wood = { c: lin('#8a6a45'), mr: [0, 0.82] };
    for (const sx of [-1, 1]) patch(B.detail, (u, v) => { const d = lerp(b0, b1, u), e = edge(d); return [sx * e[0], lerp(e[1], fy, v), d - L / 2]; }, 10, 1, 0, inner, [-sx, 0, 0]);
    patch(B.detail, (u, v) => { const d = lerp(b0, b1, v), e = edge(d); return [(u - 0.5) * 2 * e[0], fy, d - L / 2]; }, 2, 10, 0, wood, UP);
    for (let k = 1; k < 6; k++) patch(B.detail, (u, v) => { const d = lerp(b0, b1, v), e = edge(d); return [(k / 6 - 0.5) * 2 * e[0] + (u - 0.5) * 0.03, fy + 0.004, d - L / 2]; }, 1, 6, 0, { c: lin('#6e5236'), mr: [0, 0.85] }, UP);
    for (const [d, w] of [[b0, RW], [b1, FW]]) patch(B.detail, (u, v) => { const e = edge(d); return [(u - 0.5) * 2 * e[0], lerp(fy, e[1], v), d - L / 2]; }, 4, 1, 0, inner, w);
    const d0 = b0 + 0.22;
    const crates = [[-0.35, 0.3, 0.42, 0.42, 0.4, C.wood], [0.32, 0.25, 0.5, 0.36, 0.5, C.woodD], [0.0, 1.05, 0.6, 0.3, 0.3, C.sack], [-0.42, 1.2, 0.36, 0.36, 0.34, lin('#d8402e')], [0.4, 1.25, 0.3, 0.3, 0.3, lin('#3f8a3a')]];
    for (const [x, dd, sx, sy, sz, c] of crates) B.detail.rbox(x, fy + sy / 2, d0 + dd - L / 2, sx, sy, sz, 0.03, { c, mr: [0, 0.85] }, 1);
  }
}

// r9-cars-c: ערכת הכלים של PARTS (looks_c). put(חומר, f, nu, nv, off, want, uvf) — אותה קריאה בכל הרמות: מקרוב לרשת הפרטים, ומרחוק לרשת הצבע
// (שם אין רשת פרטים). חומר: 'paint', 'glass', שם מ-A ('gloss', 'chrome', 'grille'…), '#hex', או אור: 'head', 'drl', 'tail', 'tailLed', 'rev', 'indL', 'indR'
const LAMP_MAT = { head: L_HEAD, drl: { c: [1, 1, 1], mr: [0, 0.3], g: LG.head }, tail: L_TAIL, tailLed: L_TAILLED, rev: L_REV, indL: amberL(-1), indR: amberL(1) }, HEXA = new Map();
const matOf = (B, m, lod) => {
  if (typeof m !== 'string') return [lod ? B.shell : B.detail, m];
  if (LAMP_MAT[m]) return [B.lights, LAMP_MAT[m]];
  if (m === 'paint') return [B.shell, paint]; if (m === 'glass') return [B.glass, { t: 2 }];
  const k = m + (lod ? '1' : '0'); let a = HEXA.get(k); if (!a) { const q = m[0] === '#' ? { c: lin(m), mr: [0.2, 0.4] } : A[m]; a = lod ? { c: q.c, m: 0 } : q; HEXA.set(k, a); }
  return [lod ? B.shell : B.detail, a];
};
// onLid(f) — כל מה ש-f בונה שייך למכסה של תא המטען וזז איתו שלם (כנף, שפה)
const lidOf = (B, S, info, lod) => (f) => { const n0 = nowAt(B); f(); if (!lod) onTrunk(B, n0, S, info); };
function partKit(lod, h) {
  const { B } = h, mat = (m) => matOf(B, m, lod), sg = h.S.L / 2;
  return { ...h, lod, onLid: lidOf(B, h.S, h.info, lod), L: h.S.L, W: h.S.W, z: (d) => d - sg, lerp, lin, LG, LIGHT_COLORS, mat, patch, FW: [0, 0, -1], RW: [0, 0, 1], UP: [0, 1, 0], doorPlan,
    put: (m, f, nu, nv, off, want, uvf) => { const [b, a] = mat(m); return patch(b, f, nu, nv, off, a, want, uvf); },
    disc: (m, p, n, r, seg, r0) => { const [b, a] = mat(m); disc(b, p, n, r, a, seg, r0); },
    box: (m, x, y, zz, sx, sy, sz, ry, rx, rz) => { const [b, a] = mat(m); b.box(x, y, zz, sx, sy, sz, a, ry, rx, rz); },
    cbox: (m, x, y, zz, sx, sy, sz, r, o) => { const [b, a] = mat(m); b.cbox(x, y, zz, sx, sy, sz, r, a, o); },
    cyl: (m, x, y, zz, r0, r1, len, axis, seg, open) => { const [b, a] = mat(m); b.cyl(x, y, zz, r0, r1, len, axis, a, seg, open); },
    sweep: (m, pts, rad, o) => { const [b, a] = mat(m); b.sweep(pts, rad, a, o); },
    ellipsoid: (m, c, rx, ry, rz, rot, su, sv, phi, theta) => { const [b, a] = mat(m); ellipsoid(b, c, rx, ry, rz, a, rot, su, sv, phi, theta); },
    quad: (m, p0, p1, p2, p3) => { const [b, a] = mat(m); b.quad(p0, p1, p2, p3, a); },
  };
}

// ---------- r3-car-types: פרטים לדגמים החדשים (r7-cars2) — ארגז פתוח, קשת גלגול, ספוילר גג, פתחי מכסה, חלון גג ----------
function extraFeat(S, info, B, glows, sf, h) {
  const dm = info.d, feat = new Set(info.ds.feat || []), L = S.L, W = S.W, { SD, T, UP } = h;
  void SD;
  const z = (d) => d - L / 2;
  const edge = (d) => S.section(d).pts[18];
  let rollD = null, rollY0 = 0;
  if (feat.has('bed') && !info.ds.cut) {
    // ארגז פתוח: דפנות פנימיות בצבע הרכב, רצפת "ציפוי ארגז" שחורה עם צלעות, דופן הקבינה והדלת האחורית מבפנים, כיסויי השפה
    const b0 = S.bed0, b1 = S.bed1, fy = dm.floor || 0.85;
    const liner = { c: lin('#1b1d20'), mr: [0, 0.9] };
    for (const sx of [-1, 1]) patch(B.shell, (u, v) => { const d = lerp(b0, b1, u), e = edge(d); return [sx * (e[0] - 0.02), lerp(e[1], fy, v), z(d)]; }, 10, 1, 0, paint, [-sx, 0, 0]);
    patch(B.detail, (u, v) => { const d = lerp(b0, b1, v), e = edge(d); return [(u - 0.5) * 2 * (e[0] - 0.02), fy, z(d)]; }, 2, 10, 0, liner, UP);
    for (let k = 1; k < 8; k++) patch(B.detail, (u, v) => { const d = lerp(b0 + 0.04, b1 - 0.04, v), e = edge(d); return [(k / 8 - 0.5) * 2 * (e[0] - 0.05) + (u - 0.5) * 0.035, fy + 0.012, z(d)]; }, 1, 6, 0, { c: lin('#25282c'), mr: [0, 0.8] }, UP);
    for (const [d, w] of [[b0, [0, 0, 1]], [b1, [0, 0, -1]]]) patch(B.shell, (u, v) => { const e = edge(d); return [(u - 0.5) * 2 * (e[0] - 0.02), lerp(fy, e[1], v), z(d)]; }, 4, 1, 0, paint, w);
    for (const sx of [-1, 1]) patch(B.detail, (u, v) => { const d = lerp(b0, b1, u), e = edge(d); return [sx * (e[0] - 0.045 + v * 0.05), e[1] + 0.008, z(d)]; }, 8, 1, 0, A.black, UP);
    if (info.livery === 'maint') {
      // טנדר תחזוקה: ארגז כלים רוחבי בראש הארגז, וקונוסים
      B.detail.rbox(0, fy + 0.24, z(b0 + 0.27), W * 0.82, 0.44, 0.46, 0.025, A.silver, 2);
      B.detail.box(0, fy + 0.47, z(b0 + 0.27), W * 0.82, 0.012, 0.47, A.steel);
      for (const [x, dd] of [[-0.45, 1.05], [-0.15, 1.15], [0.4, 1.0]]) {
        B.detail.box(x, fy + 0.02, z(b0 + dd), 0.32, 0.03, 0.32, { c: lin('#e85a10'), mr: [0, 0.6] });
        B.detail.cyl(x, fy + 0.26, z(b0 + dd), 0.13, 0.025, 0.46, 'y', { c: lin('#ff6a14'), mr: [0, 0.55] }, 10);
        B.detail.cyl(x, fy + 0.28, z(b0 + dd), 0.085, 0.062, 0.09, 'y', { c: lin('#f1f1ee'), mr: [0, 0.4] }, 10);
      }
    }
    if (feat.has('rollbar')) { rollD = b0 + 0.16; rollY0 = edge(b0 + 0.16)[1]; }
  } else if (feat.has('rollbar')) { rollD = S.k1 + 0.95; rollY0 = dm.belt; }
  if (rollD != null) {
    // קשת גלגול מצינורות שחורים, עם פס פנסי שטח עליו
    const xe = edge(rollD)[0] - 0.08, top = Math.max(rollY0 + 0.42, dm.H - 0.02);
    const tube = { c: lin('#121315'), mr: [0.6, 0.3] };
    for (const sx of [-1, 1]) {
      B.detail.cyl(sx * xe, (rollY0 + top) / 2, z(rollD), 0.032, 0.032, top - rollY0, 'y', tube, 10);
      // תמיכות אלכסוניות לאחור
      const dl = 0.9, m = new THREE.Matrix4().makeRotationX(-Math.atan2(dl, top - rollY0)).setPosition(sx * xe, (rollY0 + top) / 2, z(rollD + dl / 2));
      B.detail.addGeom(new THREE.CylinderGeometry(0.026, 0.026, Math.hypot(dl, top - rollY0), 8), m, tube);
    }
    B.detail.cyl(0, top, z(rollD), 0.034, 0.034, xe * 2 + 0.06, 'x', tube, 10);
    for (const x of [-0.42, -0.14, 0.14, 0.42]) {
      if (Math.abs(x) > xe) continue;
      B.detail.rbox(x, top + 0.07, z(rollD) - 0.02, 0.18, 0.1, 0.08, 0.015, A.black, 1);
      patch(B.lights, (u, v) => [x + (u - 0.5) * 0.15, top + 0.035 + v * 0.07, z(rollD) - 0.065], 1, 1, 0, { c: lin('#e9eef2'), mr: [0, 0.2], g: LG.aux }, [0, 0, -1]);
    }
  }
  if (feat.has('roofSpoiler') && !S.boxy) {
    // ספוילר גג (האצ׳בק ספורטיבית): לוח שחור מבריק מעל קצה הגג, שבולט מעל השמשה האחורית
    const d = S.k2, y = S.ytop(d - 0.04) + 0.008, n0 = nowAt(B);
    const w8 = S.nu ? S.section(d).pts[18][0] * 2.02 : W * 0.8;
    patch(B.shell, (u, v) => [(u - 0.5) * w8, y + 0.015 * v - 0.02 * v * v, z(d - 0.12 + 0.3 * v)], 8, 2, 0, fixed('#0b0c0e'), UP);
    for (const sx of [-1, 1]) B.shell.box(sx * w8 / 2, y - 0.01, z(d + 0.06), 0.02, 0.05, 0.3, fixed('#0b0c0e'));
    onTrunk(B, n0, S, info);
  }
  if (S.nu && !info.ds.xb && info.livery === 'ambulance' && info.kind === 'car') for (const sx of [-1, 1]) { // חלון אטום קטן מאחור
    const f = (e) => (u, v) => SD(L * 0.9 + (u - 0.5) * (0.56 + e), dm.belt + 0.3 - e / 2 + v * (0.42 + e), sx);
    patch(B.detail, f(0.06), 3, 2, 0.004, A.gloss, [sx, 0, 0]); patch(B.glass, f(0), 3, 2, 0.008, { t: 2 }, [sx, 0, 0]);
  }
  if (S.nu && S.nu.winTop && !info.ds.xb && !info.cabOnly && info.livery !== 'svc' && (info.livery !== 'turbo' || feat.has('vanBox'))) for (const sx of [-1, 1]) { // ואן: פס מגן לאורך הצד, ומסילה לדלת ההזזה
    const P = doorPlan(S, info), c1 = P ? P.front.c1 : 2, a1 = S.dB - S.ra - 0.08;
    patch(B.detail, (u, v) => SD(lerp(P ? P.front.c1 + 0.03 : 2, a1, u), dm.gc + 0.3 + v * 0.07, sx), 5, 1, 0.009, A.trim, [sx, 0, 0]);
    if (P) { const from = nowAt(B); patch(B.detail, (u, v) => SD(lerp(P.front.c0 + 0.03, c1 - 0.03, u), dm.gc + 0.3 + v * 0.07, sx), 3, 1, 0.009, A.trim, [sx, 0, 0]); markDoor(B, from, sx < 0 ? 1 : 2); }
    if (feat.has('vanBox') && info.livery !== 'turbo' && L - c1 > 2.2) patch(B.detail, (u, v) => SD(lerp(c1 + 1.05, Math.min(L - 0.3, c1 + 2.3), u), dm.belt - 0.03 + v * 0.028, sx), 6, 1, 0.006, A.black, [sx, 0, 0]);
  }
  if (feat.has('visor')) { // מצחייה מעל השמשה האחורית, בצבע הרכב
    const d = S.boxy ? L - 0.1 : S.k2 - 0.02, len = S.boxy ? 0.2 : 0.24, w8 = S.section(Math.min(d, L - 0.25)).pts[18][0] * 1.0, y0 = S.ytop(d - 0.06), n0 = nowAt(B), hg = trunkPlan(S, info), a0 = hg && hg.kind === 'hatch' ? Math.max(d - 0.06, hg.d0 + 0.004) : d - 0.06; // לא לפני הציר: אחרת הקצה שלה נכנס בגג כשהדלת עולה
    const at = (u, v, o) => { const x = (u - 0.5) * 2 * w8, q = Math.abs(u - 0.5) * 2, p = T(a0, x * 0.97); return p && [x, Math.min(p[1], y0) + 0.006 - o - v * 0.02, z(a0 + (d + len - a0) * v * (1 - 0.25 * q * q))]; };
    patch(B.shell, (u, v) => at(u, v, 0), 6, 1, 0, feat.has('roofBlack') ? fixed('#0b0c0e') : paint, UP);
    patch(B.shell, (u, v) => { const a = at(u, 1, 0); return a && [a[0], a[1] - v * 0.035, a[2] - v * 0.02]; }, 6, 1, 0, fixed('#0b0c0e'), [0, 0, 1]);
    onTrunk(B, n0, S, info);
  }
  if (feat.has('gbits')) for (const sx of [-1, 1]) { // קופסת שטח: איתות על הכנף, וצירים בולטים
    const p = SD(0.3, dm.nose - 0.05, sx), q = T(0.34, sx * (Math.abs(p[0]) - 0.13));
    B.lights.rbox(q[0], q[1] + 0.035, q[2], 0.1, 0.065, 0.16, 0.02, { c: C.amber, mr: [0.1, 0.2], g: sx < 0 ? LG.indL : LG.indR }, 1);
    const P = doorPlan(S, info); if (P) for (const dr of P.list) for (const k of [0.3, 0.72]) { const y = lerp(P.y0 + 0.1, dm.belt - 0.08, k), h = SD(dr.c0 - 0.035, y, sx); B.shell.box(h[0] + sx * 0.012, y, h[2], 0.03, 0.07, 0.05, paint); }
  }
  if (feat.has('hoodvents')) for (const sx of [-1, 1]) {
    // שני פתחי אוורור על מכסה המנוע (גרנד טורר)
    const d0 = S.k0 * 0.42, d1 = S.k0 * 0.68;
    patch(B.detail, (u, v) => T(lerp(d0, d1, v), sx * lerp(0.2, 0.38, u)), 3, 4, 0.004, A.gloss, UP);
    for (let k = 1; k < 5; k++) patch(B.detail, (u, v) => T(lerp(d0, d1, k / 5) + (v - 0.5) * 0.012, sx * lerp(0.21, 0.37, u)), 2, 1, 0.007, A.satin, UP);
  }
  if (feat.has('sun') && S.k2 - S.k1 > 0.9) {
    // חלון גג (סאנרוף): זכוכית כהה במסגרת שחורה בחלק הקדמי של הגג
    const d0 = S.k1 + 0.16, d1 = d0 + Math.min(0.8, (S.k2 - S.k1) * 0.48);
    patch(B.detail, (u, v) => T(lerp(d0 - 0.025, d1 + 0.025, v), (u - 0.5) * W * 0.54), 4, 4, 0.003, A.gloss, UP);
    patch(B.glass, (u, v) => T(lerp(d0, d1, v), (u - 0.5) * W * 0.49), 4, 4, 0.006, { t: 2 }, UP);
  }
}

// מגן דוד אדום (קו, שני משולשים): at(x, y) → נקודה על הפח; r — רדיוס במטרים. 12 משולשים
function magenDavid(B, at, r, off, n) {
  const a = fixed('#d3141c'), k = 0.7;
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
    const p = (j, q) => { const t = (j / 3) * Math.PI * 2; return [Math.sin(t) * r * q, s * Math.cos(t) * r * q]; };
    const A = p(i, 1), Bq = p(i + 1, 1), C = p(i, k), D = p(i + 1, k);
    patch(B, (u, v) => at(lerp(lerp(A[0], Bq[0], u), lerp(C[0], D[0], u), v), lerp(lerp(A[1], Bq[1], u), lerp(C[1], D[1], u), v)), 1, 1, off + (s > 0 ? 0 : 0.0006), a, n);
  }
}

// r4-gfx: פסי הצבע של רכבי השירות — בשיידר של הצבע (LOOK.bands → uLivB/uLivC): חדים בכל מרחק, נחתכים נקי בקשתות ובחלונות,
// ובלי משולשים. { y0, y1, z0, z1 (מקומי), c, mode: 0 אחיד · 1 משבצות מונית · 2 שברון צהוב־שחור }
export function liveryBands(S, info) {
  const dm = info.d, b = dm.belt, h = S.L / 2, lv = info.livery, gc = dm.gc, A0 = -99, Z = 99;
  const at = (y0, y1, c, mode = 0, z0 = A0, z1 = Z) => ({ y0, y1, z0, z1, c, mode });
  if ((info.ds.feat || []).includes('worn')) { const q = doorPlan(S, info), r = q && (q.rear || q.front); return [at(0, 9, '#b9c4c6', 0.45), ...(r ? [at(r.y0 + 0.01, b - 0.005, '#8fa6a0', 0.15, r.c0 - h + 0.012, Math.min(r.c1, S.dB - S.ra * 0.75) - h)] : []), at(gc, b + 0.1, '#6a4a35', 0.35)]; } // הטנדר של זאב
  if (info.ds.bands) return info.ds.bands.map((q) => at(...q)); // looks_b.js: פסים לפי הדגם
  if (S.nu && !lv) { // הגוף החדש: חלק תחתון כהה ונקי מסביב; nu.bump — פגוש כהה גבוה מלפנים ומאחור (עד קשת הגלגל)
    const N = S.nu, y = gc + (N.sill != null ? N.sill : (info.ds.feat || []).includes('cladding') ? 0.15 : 0.075), dark = '#1a1c1f', out = [at(gc - 0.2, y, dark)];
    if (N.bump) { if (N.bump[0]) out.push(at(gc - 0.2, gc + N.bump[0], dark, 0.25, A0, S.dA - S.ra - h)); if (N.bump[1]) out.push(at(gc - 0.2, gc + N.bump[1], dark, 0.25, S.dB + S.ra - h, Z)); }
    return out;
  }
  if (lv === 'police') return [at(b - 0.33, b - 0.14, '#1f4fa8'), at(b - 0.385, b - 0.355, '#1f4fa8'), at(gc - 0.1, gc + 0.09, '#1f4fa8')];
  if (lv === 'ambulance') return [at(b - 0.3, b - 0.1, '#d02a2a'), at(b - 0.36, b - 0.33, '#d02a2a')];
  if (lv === 'taxi') return [at(b - 0.2, b - 0.07, '#f1f1ee', 1, S.k0 - h - 0.55, S.k3 - h + 0.25), at(gc - 0.1, gc + 0.1, '#17181a')];
  if (lv === 'fire') { const z = truckPlan(info).z0 - 0.06; return [at(1.0, 1.16, '#f1f1ee', 0, A0, z), at(0.5, 0.68, '#f1f1ee', 2, A0, z)]; } // הקבינה בלבד — למרכב פסים משלו
  if (lv === 'bus') return [at(0.5, 0.62, '#f1f1ee')];
  if (lv === 'deliv') return [at(b - 0.15, b - 0.02, '#E06A1A'), at(gc + 0.3, gc + 0.38, '#E06A1A')];
  if (lv === 'svc') return [at(gc + 0.3, gc + 0.46, '#f5c400', 2), at(b - 0.09, b - 0.02, '#f5c400')];
  if (lv === 'maint') return [at(b - 0.31, b - 0.21, '#f4f6f8'), at(b - 0.38, b - 0.34, '#f4f6f8')];
  if (lv === 'turbo' && info.kind === 'bus') return [at(gc - 0.1, gc + 0.1, '#15171b'), at(b - 0.1, b + 0.03, '#15171b')]; // הצהוב מתחת לחלונות נשאר רחב
  if (lv === 'turbo') return [at(gc - 0.1, info.kind === 'truck' ? gc + 0.34 : gc + 0.2, '#15171b'), at(b - 0.13, b - 0.03, '#15171b'), at(b - 0.17, b - 0.15, '#f1f1ee')];
  return [];
}
// כיתוב על הדלתות / הצד — תא באטלס הלוחיות, ברשת הפנסים (בלי חומר ובלי קריאת ציור)
function decals(S, info, B, sf, coarse) {
  const dm = info.d, b = dm.belt, lv = info.livery, L = S.L, fd = frontDoor(S, info);
  const mk = info.ds.marks || {}; // r9-cars-a: מקום הכיתוב לפי הדלתות של הדגם — { שם: [d, y] }
  const put = (name, dc, y0, w, h) => {
    if (mk[name]) [dc, y0] = mk[name];
    for (const sx of [-1, 1]) patch(B.lights, (u, v) => sf.S(dc + (u - 0.5) * w, y0 + v * h, sx), coarse ? 2 : 8, coarse ? 1 : 2, coarse ? 0.012 : 0.005, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, [sx, 0, 0], (u, v) => decalUV(name, sx > 0 ? 1 - u : u, v));
  };
  const mid = fd ? (fd[0] + fd[1]) / 2 : 1;
  if (info.ds.decals) { // looks_b.js: [שם באטלס, d, y תחתון, רוחב, גובה] · ['md', d, y, רדיוס] · ['rear', שם, y תחתון, רוחב, גובה, x]
    const e = coarse ? 0.012 : 0.005;
    for (const q of info.ds.decals) {
      if (q[0] === 'md') for (const sx of [-1, 1]) magenDavid(B.shell, (x, y) => sf.S(q[1] + x, q[2] + y, sx), q[3], e, [sx, 0, 0]);
      else if (q[0] === 'rear') patch(B.lights, (u, v) => sf.R((q[5] || 0) + (u - 0.5) * q[3], q[2] + v * q[4]), coarse ? 2 : 6, coarse ? 1 : 3, coarse ? 0.012 : 0.007, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, [0, 0, 1], (u, v) => decalUV(q[1], u, v));
      else put(...q);
    }
    return;
  }
  if (lv === 'police') put('police', mid + 0.35, b - 0.33, 0.78, 0.19);
  if ((lv === 'ambulance' || info.id === 'turbo_ambulance') && info.kind === 'car') {
    const e = coarse ? 0.012 : 0.005;
    const tb = info.id === 'turbo_ambulance'; // אמבולנס טורבו: גם מגן דוד וגם "אמבולנס", והלוגו של טורבו מאחוריהם
    for (const sx of [-1, 1]) magenDavid(B.shell, (x, y) => sf.S(L * (tb ? 0.7 : 0.768) + x, b + 0.5 + y, sx), tb ? 0.4 : 0.42, e, [sx, 0, 0]);
    put('ambulance', L * (tb ? 0.515 : 0.6), b + 0.36, 1.12, 0.28);
  }
  if (lv === 'taxi') put('taxi', mid + 0.1, b - 0.45, 0.56, 0.15);
  if (lv === 'deliv') put('deliv', L * 0.62, b - 0.4, 0.9, 0.2);
  if (lv === 'svc') put('svc', L * 0.62, b - 0.36, 0.9, 0.2);
  if (lv === 'turbo' && info.kind === 'car') {
    // גם מאחור (הבעלים: רואים את הלוגו מכל צד): על הדלתות האחוריות / דלת הארגז. במונית — אין מקום בין הפנסים
    if (S.boxy || S.flatR) {
      const h = S.gap ? 0.33 : S.flatR ? 0.3 : 0.4, y0 = S.gap ? dm.gc + (Math.min(dm.tail, b + 0.04) - dm.gc) * info.ds.boot.y + 0.03 : S.flatR ? dm.tail - 0.52 : b - 0.36; // הארגז החדש: בין קו הדלת התחתון לידית
      patch(B.lights, (u, v) => sf.R((u - 0.5) * h * 2, y0 + v * h), coarse ? 2 : 6, coarse ? 1 : 3, coarse ? 0.012 : S.gap ? 0.014 : 0.007, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, [0, 0, 1], (u, v) => decalUV('turboRear', u, v));
    }
    if (info.id === 'turbo_pickup') { const q = S.gap && doorPlan(S, info).front; put('turbo', q ? (q.c0 + q.c1) / 2 : mid + 0.05, b - (q ? 0.67 : 0.62), 0.82, 0.41); } // במרכז הדלת, שלא ייחתך כשהיא נפתחת
    else if (info.id === 'turbo_bus') put('turbo', L * 0.6, dm.gc + 0.22, 1.16, b - dm.gc - 0.4);
    else if (info.id === 'turbo_taxi') { put('turbo', mid + 0.1, b - 0.6, 0.76, 0.38); put('taxi', (fd[1] + S.dB - S.ra) / 2 + 0.1, b - 0.46, 0.5, 0.13); }
    else if (info.id === 'turbo_ambulance') put('turbo', L * 0.865, b + 0.22, 1.12, 0.56);
    else put('turbo', L * (S.nu ? 0.69 : 0.64), b - (S.nu ? 0.14 : 0.42), S.nu ? 1.6 : 1.9, S.nu ? 0.8 : 0.95);
  }
  if (lv === 'turbo' && info.kind === 'bus') {
    // האוטובוס העירוני: לוגו ענק מעל החלונות (עטיפה מלאה). בצד הדלתות — בין הדלת הקדמית לאמצעית; בצד הנהג — ארוך יותר; ומאחור
    const sign = (sx, dc, y0, w) => { const h = w * 256 / 704; patch(B.lights, (u, v) => sf.S(dc + (u - 0.5) * w, y0 + v * h, sx), coarse ? 1 : 8, coarse ? 2 : 6, coarse ? 0.02 : 0.012, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, [sx, 0, 0], (u, v) => decalUV('turboBus', sx > 0 ? 1 - u : u, v)); };
    sign(1, 3.33, b + 0.12, 3.56);
    sign(-1, 5.65, b + 0.06, 4.3);
    patch(B.lights, (u, v) => sf.R((u - 0.5) * 1.9, b + 0.12 + v * 1.52), coarse ? 1 : 4, coarse ? 1 : 4, coarse ? 0.02 : 0.012, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, [0, 0, 1], (u, v) => decalUV('turboBusRear', u, v));
  }
  if (lv === 'maint') put('maint', mid + 0.1, b - 0.55, 0.62, 0.15);
}

// r4-gfx: שפת הקשת — פרופיל שלם סביב הגלגל: קיפול פנימה אל בית הגלגל, קצה בולט ומשטח שיורד אל הפח. בצבע הרכב (רוב
// הדגמים) או חיפוי פלסטיק רחב (רכבי שטח). הגובה על הפח נדגם מחוץ לקשת, ולכן אין חורים ושברים בשפה.
function archLips(S, info, B, sf) {
  const clad = new Set(info.ds.feat || []).has('cladding');
  const thin = !!(info.ds.own && info.ds.own.lip), w = clad ? (S.nu && S.nu.clad) || 0.07 : thin ? 0.014 : 0.026, out = clad ? (S.nu && S.nu.cladOut) || 0.02 : thin ? 0.004 : 0.009, ra = S.ra, bot = S.gc + 0.035, st = Math.max(0.02, S.r - bot);
  const a = clad ? { c: lin('#1a1c1f'), mr: [0, 0.72] } : paint;
  const arc = Math.PI * ra, len = arc + 2 * st, nu = clad ? 20 : S.archN === 8 ? 15 : 16;
  for (const da of S.AX) for (const sx of [-1, 1]) {
    // u → נקודה וכיוון החוצה (d, y): ישר למטה — חצי עיגול — ישר למטה
    const legF = S.nu ? S.ybase(Math.max(0.02, da - ra)) + 0.03 : bot, legR = S.nu ? S.ybase(Math.min(S.L - 0.02, da + ra)) + 0.03 : bot; // הרגליים נגמרות בתחתית הפח, לא תלויות מתחתיו
    const at = (u, off) => {
      const q = S.L - da - ra < 0.06 ? Math.min(u * len, st + arc * 0.86) : u * len; // הקשת נגמרת בקצה הרכב (micro): אין פח מתחתיה, והרגל האחורית נפלה לאמצע
      if (S.archN === 8) { const e = ra + off, k = 0.4142 * e, V = [[-e, null, legF], [-e, k], [-k, e], [k, e], [e, k], [e, null, legR]], s = Math.min(4.999, u * 5), i = Math.floor(s), [a0, b0] = [V[i], V[i + 1]].map((p) => [da + p[0], p[1] == null ? p[2] : S.r + p[1]]); return [lerp(a0[0], b0[0], s - i), lerp(a0[1], b0[1], s - i)]; } // טרפז
      if (S.nu && q < st) return [da - ra - off, lerp(legF, S.r, q / st)];
      if (S.nu && q > st + arc) return [da + ra + off, lerp(S.r, legR, (q - st - arc) / st)];
      if (q < st) return [da - ra - off, bot + q];
      if (q > st + arc) return [da + ra + off, bot + (len - q)];
      const th = ((q - st) / arc) * Math.PI;
      if (S.archN !== 2) { const c = Math.cos(th), n = 2 / S.archN; return [da - Math.sign(c) * Math.pow(Math.abs(c), n) * (ra + off), S.r + Math.pow(Math.max(0, Math.sin(th)), n) * (ra + off)]; }
      return [da - Math.cos(th) * (ra + off), S.r + Math.sin(th) * (ra + off)];
    };
    const X = (u, o = w + 0.012) => { let [d, y] = at(u, o); if (S.gap && d > S.gap[0] - 0.02 && d < S.gap[1] + 0.02) d = S.gap[0] - 0.025; return sf.S(d, Math.min(y, S.ySh(d) - 0.015), sx)[0] * sx; }, wide = clad && S.nu && S.nu.clad; // wide: חיפוי רחב — השפה החיצונית נדגמת במקומה, והפח המעוגל לא פורץ דרכה
    if (thin) patch(B.detail, (u, v) => { const [d, y] = at(u, -0.01); return [sx * (X(u) - (v ? 0.012 : 0.1)), y, d - S.L / 2]; }, 12, 1, 0, A.under, [sx, 0, 0]); // looks_a_own.js: שפה דקה, ומתחתיה שחור
    patch(clad ? B.detail : B.shell, (u, v) => {
      const k = thin ? 1 + Math.round(v) : Math.round(v * 2), x = X(u);
      const [d, y] = at(u, k === 2 ? w : -0.006);
      if (wide && k) { const q = X(u, w), m = Math.max(q, X(u, w * 0.5), X(u, 0.02)); return [sx * (k === 1 ? m + out * 0.7 : q + 0.004), y, d - S.L / 2]; }
      return [sx * (k === 0 ? x - 0.08 : k === 1 ? x + out : x + (thin ? 0.004 : 0.0015)), y, d - S.L / 2];
    }, thin ? 18 : nu, thin ? 1 : 2, 0, a, [sx, 0, 0]);
  }
}

// ---------- פסי צבע וחיפוי: מדבקות על הצד, מפוצלות סביב הקשתות (coarse — לרמות הפירוט הנמוכות) ----------
function liveries(S, info, B, sf, coarse) {
  const dm = info.d, feat = new Set(info.ds.feat || []), L = S.L, belt = dm.belt, SD = sf.S;
  const sideSpans = (y0, y1, d0 = S.zfL * 0.85 + 0.04, d1 = L - S.zrL * 0.85 - 0.04) => {
    // הקטעים לאורך הצד שבהם קיים משטח בכל הגובה [y0, y1] (בלי חורי הקשתות)
    const cut = [];
    for (const da of S.AX) {
      if (info.cabOnly && da > L) continue;
      const q = y0 - S.r;
      if (q < S.ra) cut.push([da - Math.sqrt(Math.max(0, S.ra * S.ra - q * q)) - 0.015, da + Math.sqrt(Math.max(0, S.ra * S.ra - q * q)) + 0.015]);
    }
    cut.sort((a, b) => a[0] - b[0]);
    const out = []; let p = d0;
    for (const [a, b] of cut) { if (a > p + 0.05) out.push([p, Math.min(a, d1)]); p = Math.max(p, b); }
    if (d1 > p + 0.05) out.push([p, d1]);
    return out;
  };
  const stripe = (y0, y1, a, d0, d1, tgt = B.shell, cells = 0, cc = null) => {
    for (const sx of [-1, 1]) for (const [a0, a1] of sideSpans(y0, y1, d0, d1)) {
      const n = coarse ? Math.max(3, Math.round((a1 - a0) / 0.35)) : Math.max(2, Math.round((a1 - a0) / 0.12));
      if (!cells) patch(tgt, (u, v) => SD(lerp(a0, a1, u), lerp(y0, y1, v), sx), n, 1, coarse ? 0.006 : 0.0025, a, [sx, 0, 0]);
      else {
        // משבצות (מונית): 2 שורות, תא של ~10 ס"מ
        const nc = Math.max(1, Math.round((a1 - a0) / cells));
        for (let k = 0; k < nc; k++) for (let r = 0; r < 2; r++) {
          const col = (k + r) % 2 ? fixed(cc ? cc[1] : '#15181c') : fixed(cc ? cc[0] : '#f1f1ee');
          patch(tgt, (u, v) => SD(lerp(a0, a1, (k + u) / nc), lerp(y0, y1, (r + v) / 2), sx), 1, 1, 0.0025, col, [sx, 0, 0]);
        }
      }
    }
  };
  const lv = info.livery;
  decals(S, info, B, sf, coarse);
  // r3-car-types: ואן משלוחים (פס כתום וסמל חבילה), ואן שירות (פס צהוב־שחור "שברון"), טנדר תחזוקה (פסים מחזירי אור)
  if (lv === 'deliv') {
    const bx = info.ds.box, dc = bx ? bx[0] : (S.k1 + L) / 2 + 0.2, y0 = bx ? bx[1] : belt + (S.nu ? 0.07 : 0.2), s2 = bx ? 0.5 : 0.62; // ds.box — [d, y] של סמל החבילה
    for (const sx of [-1, 1]) {
      const at = (u, v, e = 0) => SD(dc + (u - 0.5) * (s2 + e), y0 + v * (s2 * 0.82 + e) - e / 2, sx);
      patch(B.shell, (u, v) => at(u, v), coarse ? 1 : 3, coarse ? 1 : 3, coarse ? 0.006 : 0.003, fixed('#c8913f'), [sx, 0, 0]);
      if (!coarse) {
        patch(B.shell, (u, v) => at(0.5 + (u - 0.5) * 0.2, v), 1, 3, 0.0045 /* סרט הדבקה אחד לאורך — בלי סרט רוחב, שלא ייראה כמו צלב */, fixed('#8a5a26'), [sx, 0, 0]);
        patch(B.shell, (u, v) => at(u, v, 0.05), 3, 3, 0.0022, fixed('#f1f1ee'), [sx, 0, 0]);
      }
    }
  }
  // הטנדר של סבא: פס לבן לאורך הצד (spear)
  if (feat.has('chromeBumpers')) stripe(belt - 0.23, belt - 0.19, fixed('#f1efe6'));
  if (feat.has('cladding') && !coarse) {
    const clad = { c: lin('#1d1f22'), mr: [0, 0.78] };
    for (const sx of [-1, 1]) {
      const a0 = S.dA + S.ra + 0.06, a1 = S.dB - S.ra - 0.06;
      if (a1 > a0) patch(B.detail, (u, v) => { const d = lerp(a0, a1, u); return SD(d, S.yb(d) + 0.04 + v * 0.1, sx); }, 8, 1, 0.01, clad, [sx, 0, 0]);
    }
  }

}

// ---------- רמות הפירוט הנמוכות: פנסים ולוחיות פשוטים, מראות ----------
export function lodTrim(S, info, B, glows, level) {
  const dm = info.d, W = dm.W, L = S.L, sf = surfFull(S);
  if (info.livery) liveries(S, info, B, sf, true);
  const big = info.kind !== 'car' || dm.H > 2.2;
  REC = null;
  const F = onEdge(sf.F, -L / 2), R = onEdge(sf.R, L / 2);
  const FW = [0, 0, -1], RW = [0, 0, 1];
  const LP0 = lampPlan(S, info, sf), n = level === 1 ? 3 : 2, round = level === 1 && (S.nu ? LP0.head.round && LP0.head.round.length === 1 : (info.ds.pf || 3) < 2.6);
  // אותה תוכנית פנסים כמו ב-L0 (lamps.js) — הפנסים באותם מקומות בכל המרחקים
  const LP = LP0, HP = LP.head, TP = LP.tail;
  const hy1 = HP.yt, hy0 = HP.yb;
  const ty1 = TP ? TP.yt : 0, ty0 = TP ? TP.yb : 0;
  const noH = info.ds.noHead, noT = info.ds.noTail;
  for (const sx of [-1, 1]) {
    if (noH) { /* PARTS */ } else if (HP.round) for (const [x, cy, r] of HP.round) patch(B.lights, (u, v) => { // ריבוע → עיגול, כשיש חרטום עגול ורשת של 3×3
      const a = (u - 0.5) * 2, b = (v - 0.5) * 2, k = round ? 1.05 : 0.85;
      return F(sx * (x + a * k * r * (round ? Math.sqrt(1 - b * b / 2) : 1)), cy + b * k * r * (round ? Math.sqrt(1 - a * a / 2) : 1));
    }, round ? 3 : 1, round ? 3 : 1, S.nu ? 0.03 : round ? 0.022 : 0.008, { ...L_DRL, mr: [0.4, 0.1] }, FW);
    else patch(B.lights, (u, v) => F(sx * lerp(HP.x0, HP.x1, u), headShape(HP, u, v)), round ? (info.ds.a ? 4 : 6) : n, 1, S.nu && S.nu.mid ? 0.045 : S.nu && S.nu.smooth ? 0.03 : round ? 0.02 : 0.012, L_HEAD, FW, (u, v) => [u, v]); // חרטום עגול: בלי זה הפח בולט דרך הפנס
    if (!info.cabOnly && !noT) {
      if (TP.round) for (const [x, cy, r] of TP.round) patch(B.lights, (u, v) => R(sx * (x + (u - 0.5) * 1.7 * r), cy + (v - 0.5) * 1.7 * r), 1, 1, 0.008, L_TAIL, RW);
      else patch(B.lights, (u, v) => R(sx * lerp(TP.x0, S.nu && S.nu.smooth ? Math.min(TP.x1, W * 0.44) : info.ds.a && !(S.nu && (S.nu.mid || S.gap)) ? TP.x1 * 0.93 : TP.x1, u), tailShape(TP, u, v)), n, 1, S.nu && S.nu.mid ? (level === 2 ? 0.06 : 0.035) : S.nu && S.nu.smooth ? 0.035 : info.ds.a ? 0.03 : 0.012, L_TAIL, RW, (u, v) => [u, v]);
    }
    if (level === 1 && !info.cabOnly && info.kind !== 'bus' && !info.ds.noGap && info.ds.mir !== 0) {
      const md = mirrorD(S, info), p = [sx * S.section(md).hw, dm.belt + 0.04, md - L / 2];
      B.shell.box(p[0] + sx * 0.1, p[1] + 0.05, p[2] + 0.05, 0.18, 0.1, 0.08, paint);
    }
  }
  const PX = partsOf(info); if (PX) PX(partKit(level, { raw: { patch, disc, A, fixed, paint, glows }, S, info, B, F, R, SD: sf.S, T: sf.T, LP, flare: () => {}, glows: {} }));
  drawA(S, info, B, level, { F, R, SD: sf.S, T: sf.T, patch, disc, ellipsoid, A, fixed, paint, L_HEAD, L_DRL, L_TAIL, glows, LP }); // r9-cars-a
  if (level === 2 && (info.ds.feat || []).includes('taxiSign')) { const d = (S.k1 + S.k2) / 2; B.lights.box(0, S.ytop(d) + 0.1, d - L / 2, 0.44, 0.19, 0.18, { c: C.sign, mr: [0, 0.3], g: LG.aux }); } // שלט המונית גם מרחוק
  if (level === 2 && S.nu && info.ds.face) faceLod({ S, info, B, F, R, LP, patch, fixed, L_DRL, L_TAIL, L_HEAD, far: true });
  if (level === 1) {
    // גריל ופתח תחתון כהים, לוחיות
    const GP = LP.grille;
    const gy1 = GP.w ? GP.y1 : hy0 - 0.02, gy0 = GP.w ? GP.y0 : Math.max(dm.gc + 0.18, gy1 - (big ? 0.35 : 0.14)), gw = GP.w || W * 0.18;
    if (S.nu && info.ds.face) faceLod({ S, info, B, F, R, LP, patch, fixed, L_DRL, L_TAIL, L_HEAD });
    else {
    if (GP.s === 'temple') patch(B.shell, (u, v) => F((u - 0.5) * 2 * (gw + 0.03), lerp(gy0 - 0.02, gy1 + 0.035, v)), 3, 1, 0.004, fixed('#c9ced3'), FW);
    if (GP.s !== 'none') patch(B.shell, (u, v) => F((u - 0.5) * 2 * gw, lerp(gy0, gy1, v)), 3, 1, GP.s === 'temple' ? 0.01 : 0.006, fixed('#0b0c0e'), FW);
    if (GP.s === 'temple') for (let k = 1; k < 8; k++) patch(B.shell, (u, v) => F((k / 4 - 1) * gw + (u - 0.5) * 0.024, lerp(gy0, gy1, v)), 1, 1, 0.016, fixed('#b9bec4'), FW);
    }
    luxFeat(S, info, B, sf, 1, { patch, fixed, paint, ellipsoid, A });
    const py = S.nu && info.ds.face ? dm.gc + (dm.nose - dm.gc) * (info.ds.face.plate != null ? info.ds.face.plate : 0.3) : LP.plateF != null ? LP.plateF : Math.max(dm.gc + 0.2, Math.min(gy0, hy0) - 0.14);
    patch(B.lights, (u, v) => { const p = F(info.ds.a ? 0 : (u - 0.5) * 0.52, py + v * 0.11); return info.ds.a ? [(u - 0.5) * 0.52, p[1], p[2]] : p; }, 1, 1, info.ds.a ? 0.066 : S.nu ? 0.024 : 0.01, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateF }, FW, (u, v) => [1 - u, v]);
    if (!info.cabOnly) { const ry = LP.plateR; patch(B.lights, (u, v) => R((u - 0.5) * 0.52, ry + v * 0.11), 1, 1, 0.01, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR }, RW, (u, v) => [u, v]); }
  }
}
// שלטי טורבו על התיבה של המשאית (צדדים ואחור) / על דלתות הגרר — באטלס הלוחיות
export function truckSigns(info, B, level) {
  const lv = info.livery;
  if (info.ds.noSigns) return; // השלטים ב-looks_b_2.js
  if (lv === 'fire' || (lv === 'ambulance' && info.kind === 'truck')) {
    const { z0, z1, W, fb, top } = truckPlan(info), zm = (z0 + z1) / 2, B2 = B.shell;
    const sign = (name, zc, y0, w, h) => { for (const sx of [-1, 1]) patch(B.lights, (u, v) => [sx * (W / 2 + 0.012), y0 + v * h, zc + (u - 0.5) * w], 1, 1, 0.001, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, [sx, 0, 0], (u, v) => decalUV(name, sx > 0 ? 1 - u : u, v)); };
    if (lv === 'fire') { const q = info.ds.sign || [zm, top - 0.43, 1.52, 0.38]; sign('fire', ...q); return; } // ds.sign (looks_b.js): [z, y תחתון, רוחב, גובה]
    for (const sx of [-1, 1]) magenDavid(B2, (x, y) => [sx * (W / 2 + 0.012), fb + 1.32 + y, lerp(z0, z1, 0.785) + x], 0.4, 0.001, [sx, 0, 0]);
    sign('ambulance', lerp(z0, z1, 0.36), fb + 0.8, 1.2, 0.3);
    return;
  }
  if (lv !== 'turbo' || (info.ds.own && info.ds.own.sign)) return; // own — מה ש-looks_b_2.js בונה בעצמו
  const dm = info.d, L = dm.L, feat = new Set(info.ds.feat || []), at = { c: [1, 1, 1], mr: [0, 0.4], g: 10 };
  const z0 = dm.hood + dm.ws + dm.roof + 0.1 - L / 2 + 0.08, z1 = L / 2 - 0.02;
  const side = (name, zc, y0, w, h, x) => { for (const sx of [-1, 1]) patch(B.lights, (u, v) => [sx * x, y0 + v * h, zc + (u - 0.5) * w], 1, 1, 0.001, at, [sx, 0, 0], (u, v) => decalUV(name, sx > 0 ? 1 - u : u, v)); };
  if (isHeavy(info) || feat.has('skeletal')) {
    // על הדלת, ובראש התורן — גדול על הגג הגבוה (המכלית: על המכל, trim_trucks.js)
    side('turbo', ((dm.cabWin || 1.4) + 0.2) / 2 - L / 2 + 0.05, info.ds.signY || dm.belt - 0.46, 0.64, 0.32, dm.W / 2 + 0.014);
    if (feat.has('tractor')) side('turbo', dm.hood + dm.ws + dm.roof - 0.82 - L / 2, dm.cabH + 0.12, 1.3, 0.65, dm.W * 0.466 + 0.02);
  } else if (feat.has('cargoBox')) {
    const { top, fb: bot } = truckPlan(info), h = Math.min((top - bot) * 0.8, (z1 - z0) * 0.46), w = h * 2, yc = (top + bot) / 2 - h / 2;
    side('turbo', (z0 + z1) / 2, yc, w, h, dm.W / 2 + 0.03);
    patch(B.lights, (u, v) => [(u - 0.5) * dm.W * 0.8, top - 0.16 - dm.W * 0.4 + v * dm.W * 0.4, z1 + 0.06], 1, 1, 0.001, at, [0, 0, 1], (u, v) => decalUV('turboRear', u, v));
  } else {
    // גרר: שלט על ארגז הכלים שמאחורי הגלגל, ועל דלת הקבינה
    const { zr, r } = truckPlan(info), a = zr + r + 0.2, sp = Math.max(0.6, z1 - 0.25 - a), w = Math.min(0.78, sp * 0.86);
    side('turbo', a + sp / 2, dm.gc + 0.43, w, w * 0.5, dm.W * 0.4 + 0.226);
    if (dm.hood > 0.5 && info.ds.nu) side('turbo', z0 - 0.48, dm.belt - 0.38, 0.6, 0.3, dm.W / 2 + 0.012); else side('turbo', z0 - 0.82, dm.belt - 0.66, 0.84, 0.42, dm.W / 2 + 0.012);
  }
  void level;
}
// ---------- משאיות: שלדה, תיבה / משטח / סולם, פנסים אחוריים ----------
// סבב 4 (r4-moto): קופסאות עם פאות שטוחות ושפה מעוגלת (GeoBuilder.cbox), מסגרת אלומיניום ודלתות עם מוטות נעילה, רצפה מעל
// הגלגלים, ושלדה אמיתית מתחת: קורות, מיכל דלק, סרן עם דיפרנציאל, כנפי בוץ עגולות, מעקי צד וסולם/מדרגה. הצל — אפוי בצבע.
export const TK = {
  box: fixed('#f1f3f4'), boxLo: { c: lin('#f1f3f4'), m: 0, ao: 0.62 }, seam: fixed('#c2c7cb'), gfx: fixed('#2c3e55'), alu: { c: lin('#c6ccd2'), mr: [0.85, 0.32] }, aluD: { c: lin('#7f868d'), mr: [0.8, 0.42] },
  slat: { c: lin('#d3d8dd'), mr: [0.75, 0.34] }, slatD: { c: lin('#7c8389'), mr: [0.7, 0.45] }, deck: { c: lin('#8b9298'), mr: [0.75, 0.46] }, void: { c: lin('#060708'), mr: [0, 0.8] },
  frame: { c: lin('#22252a'), mr: [0.35, 0.5] }, frameD: { c: lin('#0c0d0f'), mr: [0.2, 0.7] }, yellow: { c: lin('#e8b51e'), mr: [0.2, 0.4] }, hose: { c: lin('#c33026'), mr: [0, 0.6] },
  redR: { c: lin('#d5201f'), mr: [0, 0.35] }, whiteR: { c: lin('#f2f2ee'), mr: [0, 0.35] }, amberR: { c: lin('#ef8f1c'), mr: [0, 0.3] }, rubber: { c: lin('#191a1c'), mr: [0, 0.85] },
};
const paintD = { c: [1, 1, 1], m: 1, ao: 0.6 };
export const SIDES = [-1, 1];
// הגבהים המשותפים ל-L0 ולרמות הרחוקות
export function truckPlan(info) {
  const dm = info.d, L = dm.L, r = dm.wd / 2, cabL = (dm.pad || 0) + dm.hood + dm.ws + dm.roof + 0.1;
  const fb = Math.max(dm.gc + 0.62, r * 2 + 0.1); // תחתית התיבה — מעל הגלגלים
  return { z0: cabL - L / 2 + 0.08, z1: L / 2 - 0.02, W: dm.W, r, zr: info.zR, fb, top: dm.box || 3.2, frameY: dm.gc + 0.45 };
}
// מלבן צבוע על דופן הצד (x = ±, מ-z0..z1, y0..y1; sk — הטיה של הקצוות: לוחית אלכסונית)
export function sideQuad(B, x, za, zb, y0, y1, a, sk = 0) {
  const s = Math.sign(x), P = [[x, y0, za], [x, y0, zb], [x, y1, zb + sk], [x, y1, za + sk]];
  if (s < 0) B.quad(P[0], P[1], P[2], P[3], a); else B.quad(P[0], P[3], P[2], P[1], a);
}
export function backQuad(B, z, xa, xb, y0, y1, a, sk = 0) { B.quad([xa, y0, z], [xb, y0, z], [xb + sk, y1, z], [xa + sk, y1, z], a); }

export const axlesOf = (info) => (info.tandem ? [info.zR - info.tandem / 2, info.zR + info.tandem / 2] : [info.zR]);
export function truckChassis(p, info, B, o = {}) {
  const D = B.detail, { z0, z1, W, r, frameY: fy } = p, zr = axlesOf(info)[0], gc = info.d.gc, tw = info.tw;
  const len = z1 - z0, zm = (z0 + z1) / 2, axles = axlesOf(info), dual = info.ds.rim === 'truck' || !!info.ds.dual; // dual — שני גלגלים בכל צד של סרן אחורי
  if (dual) innerTyres(D, info, r);
  const sp = dual ? 0.225 : 0.27, fw = dual ? tw * 2 + 0.1 : tw + 0.08; // קפיצי העלים, ורוחב כנף הבוץ
  // קורות אורך וקורות רוחב
  for (const sx of SIDES) D.cbox(sx * W * 0.2, fy, zm, 0.09, 0.24, len, 0.015, TK.frame, { bot: TK.frameD });
  for (let z = z0 + 0.4; z < z1 - 0.3; z += 1.1) D.box(0, fy, z, W * 0.4, 0.12, 0.1, TK.frameD);
  // סרן אחורי (או שניים): צינור, דיפרנציאל, קפיצי עלים וגל הינע
  for (const zr of axles) {
  D.cyl(0, r, zr, 0.085, 0.085, W - tw * 2, 'x', TK.frame, 10);
  D.sweep([[0, r, zr - 0.24], [0, r, zr - 0.08], [0, r, zr + 0.1], [0, r, zr + 0.2]], [0.1, 0.19, 0.19, 0.08], TK.frame, { seg: 10, cap1: true });
  D.sweep([[0, fy - 0.02, z0 + 0.1], [0, r + 0.02, zr - 0.22]], [0.05, 0.05], TK.aluD, { seg: 8 });
  for (const sx of SIDES) {
    D.sweep([[sx * W * sp, fy - 0.05, zr - 0.62], [sx * W * sp, r + 0.12, zr], [sx * W * sp, fy - 0.05, zr + 0.62]], [[0.035, 0.022, 4], [0.035, 0.05, 4], [0.035, 0.022, 4]], TK.frame, { seg: 8 });
    // כנף בוץ עגולה מעל הגלגל, ומגן בוץ
    const x = sx * (W / 2 + 0.01 - fw / 2), R = r + 0.075, a0 = 0.32, a1 = Math.PI - 0.12;
    const arc = (d) => (u, v) => { const t = lerp(a0, a1, u); return [x + (v - 0.5) * fw, r + Math.min(Math.sin(t) * (R - d), p.lid ? p.lid - r - d : 9), zr - Math.cos(t) * (R - d)]; };
    patch(D, arc(0), 10, 1, 0, TK.rubber, [0, 1, 0]); patch(D, arc(0.012), 10, 1, 0, TK.void, [0, -1, 0]);
    D.cbox(x, r + 0.0, zr + R + 0.03, fw - 0.02, 0.5, 0.02, 0.006, TK.rubber);
    D.box(x, r - 0.12, zr + R + 0.042, fw * 0.7, 0.05, 0.004, TK.whiteR);
  }
  }
  // מיכל דלק (שמאל) ותיבת מצברים / מיכלי אוויר (ימין)
  const zt = Math.min(z0 + 1.0, zr - r - 0.75), tl = Math.max(0.5, Math.min(1.15, (zr - r - 0.2 - z0) * 0.55));
  if (zr - r - z0 > 0.9 && o.tanks !== false) {
    const x = W * 0.36;
    D.sweep([[-x, fy - 0.1, zt - tl / 2], [-x, fy - 0.1, zt + tl / 2]], [[0.23, 0.23, 3.2], [0.23, 0.23, 3.2]], TK.alu, { seg: 14, cap0: 'flat', cap1: 'flat' });
    for (const k of [-0.3, 0.3]) D.sweep([[-x, fy - 0.1, zt + k * tl - 0.025], [-x, fy - 0.1, zt + k * tl + 0.025]], [[0.236, 0.236, 3.2], [0.236, 0.236, 3.2]], TK.frameD, { seg: 14 });
    D.cyl(-x - 0.12, fy + 0.13, zt - tl * 0.36, 0.05, 0.045, 0.05, 'y', TK.frameD, 8);
    D.cbox(x, fy - 0.06, zt - tl * 0.2, 0.42, 0.36, tl * 0.5, 0.03, TK.frame, { bot: TK.frameD });
    D.cyl(x + 0.02, fy - 0.03, zt + tl * 0.38, 0.12, 0.12, 0.42, 'x', TK.aluD, 12);
  }
  // מעקי צד מאלומיניום בין הגלגלים
  const ga = z0 + 0.12, gb = zr - r - 0.22;
  if (o.guards && gb - ga > 0.8) for (const sx of SIDES) {
    for (const y of [gc + 0.17, gc + 0.38]) D.cbox(sx * (W / 2 - 0.05), y, (ga + gb) / 2, 0.028, 0.095, gb - ga, 0.01, TK.alu);
    for (const k of [0.12, 0.5, 0.88]) D.box(sx * (W / 2 - 0.08), (gc + p.fb) / 2 + 0.05, lerp(ga, gb, k), 0.035, p.fb - gc - 0.1, 0.05, TK.frame);
  }
  // פגוש אחורי נמוך עם פסים מחזירי אור
  const by = gc + 0.24;
  if (o.lift) return; // רמפת הרמה במקום הפגוש
  D.cbox(0, by, z1 - 0.06, W * 0.92, 0.13, 0.1, 0.02, TK.frame);
  for (const sx of SIDES) D.box(sx * W * 0.24, (by + fy) / 2, z1 - 0.1, 0.07, fy - by + 0.1, 0.08, TK.frame);
  const n = 8, bw = (W * 0.88) / n;
  for (let k = 0; k < n; k++) backQuad(D, z1 - 0.0085, -W * 0.44 + k * bw, -W * 0.44 + (k + 1) * bw, by - 0.045, by + 0.045, k % 2 ? TK.redR : TK.whiteR);
}

export function truckBack(S, info, B, glows) {
  const dm = info.d, feat = new Set(info.ds.feat || []), p = truckPlan(info), { z0, z1, W } = p, D = B.detail;
  const len = z1 - z0, zm = (z0 + z1) / 2;
  const deck = feat.has('flatdeck') || feat.has('dropside');
  if (deck) p.lid = dm.gc + 0.98 - 0.07 - 0.075; // הכנף לא עוברת את תחתית המשטח
  // פנסים אחוריים: בית כהה, ובתוכו אדום, איתות ורוורס; והלוחית במסגרת
  const tailLight = (y, plate) => { // plate — [y, z] ללוחית במקום אחר (על רמפת ההרמה)
    for (const sx of SIDES) {
      const x = sx * W * 0.4;
      D.cbox(x, y, z1 + 0.004, 0.36, 0.13, 0.05, 0.015, TK.frameD);
      B.lights.cbox(x + sx * 0.02, y, z1 + 0.028, 0.15, 0.095, 0.02, 0.008, L_TAIL);
      B.lights.cbox(x - sx * 0.105, y, z1 + 0.028, 0.075, 0.095, 0.02, 0.008, L_REV);
      B.lights.cbox(x + sx * 0.135, y, z1 + 0.028, 0.06, 0.095, 0.02, 0.008, amberL(sx));
      glows.push({ p: [x, y, z1 + 0.06], n: [0, 0, 1], size: 0.5, g: LG.tail, col: LIGHT_COLORS[1] });
    }
    const py = plate ? plate[0] : y - 0.02, pz = plate ? plate[1] : z1;
    D.cbox(0, py, pz + 0.004, 0.57, 0.16, 0.03, 0.008, TK.frameD);
    B.lights.box(0, py, pz + 0.016, 0.52, 0.11, 0.01, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR });
  };
  if (isHeavy(info)) { // ראש תורן / מכלית / מוביל רכבים — trim_trucks.js
    if (feat.has('tractor')) tractorBody(info, B, glows, tailLight); else if (feat.has('tanker')) tankerBody(info, B, glows, tailLight); else carrierBody(info, B, glows, tailLight, feat.has('cars'));
    return;
  }
  if (feat.has('ladder') || feat.has('shutters')) fireBody(p, info, B, feat, tailLight);
  else if (feat.has('cargoBox')) cargoBody(p, info, B, glows, tailLight, S);
  if (feat.has('dropside')) {
    // משאית קלה עם דפנות נפתחות: רצפת עץ, דפנות אלומיניום עם עמודים וסגרים, מגן ראש מאחורי הקבינה, ומטען
    truckChassis(p, info, B, { guards: true });
    const fy = dm.gc + 0.98;
    D.cbox(0, fy - 0.065, zm, W * 0.99, 0.12, len, 0.02, TK.aluD, { bot: TK.frame });
    D.box(0, fy, zm, W * 0.96, 0.025, len - 0.04, { c: C.wood, mr: [0, 0.8] });
    for (let k = 1; k < 10; k++) D.box((k / 10 - 0.5) * W * 0.96, fy + 0.014, zm, 0.012, 0.004, len - 0.06, { c: C.woodD, mr: [0, 0.85] });
    const sh = 0.45, y = fy + sh / 2;
    for (const sx of SIDES) {
      // דופן: שלושה פרופילים אופקיים עם חריץ צל ביניהם
      for (let k = 0; k < 3; k++) D.cbox(sx * (W / 2 - 0.015), fy + sh * (k + 0.5) / 3, zm, 0.036, sh / 3 - 0.008, len - 0.02, 0.012, TK.alu, { bot: TK.aluD });
      for (let k = 0; k <= 4; k++) D.cbox(sx * (W / 2 + 0.002), y + 0.01, z0 + 0.04 + (len - 0.08) * (k / 4), 0.06, sh + 0.05, 0.075, 0.012, TK.frame);
      for (let k = 0; k < 4; k++) D.cbox(sx * (W / 2 + 0.012), fy + 0.06, z0 + 0.04 + (len - 0.08) * ((k + 0.5) / 4), 0.02, 0.1, 0.05, 0.006, TK.slatD);
    }
    const nG = nowAt(B);
    for (let k = 0; k < 3; k++) D.cbox(0, fy + sh * (k + 0.5) / 3, z1 - 0.015, W * 0.95, sh / 3 - 0.008, 0.036, 0.012, TK.alu, { bot: TK.aluD });
    onTrunk(B, nG, S, info); // הדופן האחורית יורדת
    // מגן ראש: מסגרת צינורות ורשת אנכית
    D.cbox(0, fy + 0.3, z0 + 0.03, W * 0.97, 0.6, 0.05, 0.015, TK.alu);
    for (const yy of [0.66, 1.17]) D.cyl(0, fy + yy, z0 + 0.03, 0.028, 0.028, W * 0.95, 'x', TK.frame, 8);
    for (let k = 0; k <= 8; k++) D.cyl((k / 8 - 0.5) * W * 0.95, fy + 0.89, z0 + 0.03, k % 8 ? 0.012 : 0.028, k % 8 ? 0.012 : 0.028, 0.58, 'y', TK.frame, k % 8 ? 5 : 8);
    const crates = [[-0.55, 0.6, 0.7, 0.55, 0.7, C.wood], [0.4, 0.75, 0.8, 0.5, 0.9, C.woodD], [-0.3, 1.9, 0.9, 0.35, 0.6, C.sack], [0.45, 2.1, 0.6, 0.6, 0.6, lin('#3f6fa8')], [-0.5, 3.1, 0.55, 0.42, 0.55, C.wood]];
    crates.forEach(([x, dd, sx2, sy, sz, c], i) => {
      if (dd + sz / 2 >= len - 0.2) return;
      const a = { c, mr: [0, 0.8] }, lo = { c: c.map((q) => q * 0.45), mr: [0, 0.85] }, yb = fy + 0.015;
      D.cbox(x, yb + sy / 2, z0 + dd, sx2, sy, sz, i === 2 ? 0.1 : 0.015, a, { bot: lo });
      if (i !== 2) for (const k of [0.3, 0.72]) D.box(x, yb + sy * k, z0 + dd, sx2 + 0.012, 0.05, sz + 0.012, { c: c.map((q) => q * 0.6), mr: [0, 0.8] }); // לוחות הארגז
      if (i < 2) for (const e of SIDES) D.box(x, yb + sy / 2, z0 + dd + e * sz * 0.42, sx2 + 0.02, sy + 0.012, 0.035, TK.yellow); // רצועות קשירה
    });
    tailLight(dm.gc + 0.75);
  }
  if (feat.has('skeletal')) { contFrame(p, info, B, tailLight); sideMarkers(B, glows, W / 2 - 0.02, 0.83, [z0 + 0.3, zm - 0.3, z1 - 0.12]); }
  if (feat.has('flatdeck')) towDeck(p, info, B, tailLight);
  if (feat.has('boom') && !info.ds.crane) boom(p, info, B); // crane — מנוף מקופל משלו (looks_b_2.js)
  void S;
}

// שלדת מכולות: קורות משנה על השלדה, ארבע קורות רוחב עם נועלי פינה מסתובבים, מגן ראש נמוך ופנסי צד. ראש הנועלים = המשטח של
// CONT_DECK (systems/port/mesh.js) — מכולת 20 רגל (6.06 × 2.44) יושבת בדיוק עליהם
const CONT = { y: 1.16, z: 1.02, half: 3.03 }, CONT_FR = fixed('#3b424a'), CONT_FD = fixed('#16191c'), CONT_Y = fixed('#d9a514');
function contFrame(p, info, B, tailLight) {
  const { z0, z1, W } = p, D = B.detail, P = B.shell, zm = (z0 + z1) / 2, len = z1 - z0, Y = CONT.y;
  p.lid = Y - 0.13;
  truckChassis(p, info, B, { guards: true });
  // הקורות — בגוף (shell), לא בפרטים: מהן נדגמת הצללית הרחוקה (traffic/farcars.js), וכך היא נמוכה מאחורי הקבינה
  for (const sx of SIDES) P.cbox(sx * W * 0.2, 0.925, zm, 0.1, 0.2, len - 0.06, 0.015, CONT_FR, { bot: CONT_FD });
  const ends = [CONT.z - CONT.half + 0.1, CONT.z + CONT.half - 0.1];
  for (const z of [...ends, CONT.z - 1.0, CONT.z + 1.0]) {
    const end = ends.includes(z), w = end ? 2.42 : 1.5;
    P.cbox(0, Y - 0.085, z, w, 0.15, end ? 0.2 : 0.12, 0.015, end ? CONT_Y : CONT_FR, { bot: CONT_FD });
    if (end) for (const sx of SIDES) {
      const x = sx * 1.12;
      D.cbox(x, Y - 0.02, z, 0.19, 0.035, 0.19, 0.008, TK.aluD); // לוחית
      D.cbox(x, Y + 0.012, z, 0.07, 0.03, 0.11, 0.01, TK.yellow); // הנועל (בתוך יציקת הפינה של המכולה)
      D.cyl(x + sx * 0.02, Y - 0.17, z, 0.02, 0.02, 0.16, 'x', TK.yellow, 6); // ידית
      D.cbox(sx * 1.215, Y - 0.085, z, 0.012, 0.06, 0.12, 0.003, TK.amberR);
    }
  }
  // מגן ראש נמוך מאחורי הקבינה, וקורת קצה עם פסים מחזירי אור
  for (const sx of SIDES) D.cbox(sx * W * 0.4, Y + 0.18, z0 + 0.04, 0.08, 0.62, 0.05, 0.012, TK.frame);
  D.cbox(0, Y + 0.45, z0 + 0.04, W * 0.88, 0.1, 0.05, 0.012, TK.yellow);
  P.cbox(0, 0.93, z1 - 0.05, W * 0.92, 0.18, 0.08, 0.015, CONT_FR);
  for (let k = 0; k < 8; k++) backQuad(D, z1 - 0.0085, -W * 0.44 + (k * W * 0.88) / 8, -W * 0.44 + ((k + 1) * W * 0.88) / 8, 0.9, 0.97, k % 2 ? TK.redR : TK.whiteR);
  tailLight(0.74);
}

// לוח אלכסוני עם שלט של עסק מהעיר (ds.brand): התא באטלס נבחר לכל רכב בחומר (קבוצה 11 — plates.js · brandShift), ולצדו פס כתום ופס בצבע המשאית
function brandSide(B, W, sx, z0, len, fb, h, off) {
  const x = sx * (W / 2 + off), y0 = fb + h * 0.2, y1 = fb + h * 0.79, hh = y1 - y0, sk = hh * 0.28, tw = hh * 2.6, w = tw - sk, a = z0 + (len - tw) * 0.5;
  patch(B.lights, (u, v) => [x, lerp(y0, y1, v), a + u * w + v * sk], 1, 1, 0.001, { c: [1, 1, 1], mr: [0, 0.4], g: 11 }, [sx, 0, 0], (u, v) => { const q = (u * w + v * sk) / tw; return brandUV(sx > 0 ? 1 - q : q, v); });
  sideQuad(B.shell, x, a - 0.2, a - 0.08, y0, y1, fixed('#e8912a'), sk); sideQuad(B.shell, x, a + w + 0.08, a + w + 0.34, y0, y1, paint, sk);
}
// תיבת מטען (משאית) או תא אמבולנס
function cargoBody(p, info, B, glows, tailLight, S) {
  const { z0, z1, W, fb, top } = p, D = B.detail, P = B.shell, len = z1 - z0, zm = (z0 + z1) / 2, h = top - fb, yc = (fb + top) / 2;
  const amb = info.livery === 'ambulance', lift = info.ds.feat.includes('tailLift');
  truckChassis(p, info, B, { guards: !amb, lift });
  if (!amb) sideMarkers(B, glows, W / 2 + 0.012, fb + 0.05, [0, 1, 2, 3].map((k) => lerp(z0 + 0.35, z1 - 0.35, k / 3)));
  const sl = info.ds.slabs ? 0.06 : 0; // slabs — הדלתות האחוריות הן לוחות נפרדים (looks_b.js), עם חריץ ביניהם
  P.cbox(0, yc, zm - sl / 2, W, h, len - sl, amb ? 0.09 : 0.035, TK.box, { bot: TK.boxLo });
  if (sl) for (const sx of SIDES) P.cbox(sx * (W / 4 - 0.012), yc + 0.02, z1 - sl / 2, W / 2 - 0.036, h - 0.17, sl, 0.008, TK.box);
  if (amb) {
    // פס אדום רחב ופס צהוב־ירקרק מתחתיו, חלונות כהים, קו הדלת הצדדית, תאי ציוד וחלונות בדלתות האחוריות
    const red = fixed('#d3242b'), hi = fixed('#d9e021'), ink = fixed('#8d9499');
    for (const sx of SIDES) {
      const x = sx * (W / 2 + 0.003);
      sideQuad(P, x, z0 + 0.1, z1 - 0.1, fb + 0.42, fb + 0.7, red);
      for (let k = 0, n = 12, w = (len - 0.2) / n; k < n; k++) sideQuad(P, x, z0 + 0.1 + k * w, z0 + 0.1 + (k + 1) * w, fb + 0.28, fb + 0.4, k % 2 ? hi : red);
      const zw = lerp(z0, z1, 0.36), y0 = top - 0.92, y1 = top - 0.34;
      D.cbox(sx * (W / 2 - 0.012), (y0 + y1) / 2, zw, 0.04, y1 - y0 + 0.07, 1.09, 0.015, TK.frameD);
      B.glass.box(sx * (W / 2 + 0.0095), (y0 + y1) / 2, zw, 0.004, y1 - y0, 1.02, { t: 2 });
      { // קווי תאי הציוד
        const a = lerp(z0, z1, 0.62), b = lerp(z0, z1, 0.95), ya = fb + 0.78, yb = top - 0.2, t = 0.008;
        sideQuad(P, x, a, b, ya, ya + t, ink); sideQuad(P, x, a, b, yb - t, yb, ink); sideQuad(P, x, a, a + t, ya, yb, ink); sideQuad(P, x, b - t, b, ya, yb, ink); sideQuad(P, x, (a + b) / 2 - t / 2, (a + b) / 2 + t / 2, ya, yb, ink);
        D.cbox(x + sx * 0.008, (ya + yb) / 2, (a + b) / 2 + 0.09, 0.022, 0.05, 0.11, 0.006, TK.frameD);
      }
      D.cbox(sx * (W / 2 - 0.02), top - 0.14, lerp(z0, z1, 0.75), 0.07, 0.09, 0.2, 0.015, TK.alu); // פנס זירה
      // מהבהבים בפינות האחוריות
      const g = sx < 0 ? LG.sirA : LG.sirB;
      B.lights.cbox(sx * (W / 2 - 0.2), top - 0.1, z1 + 0.014, 0.22, 0.09, 0.035, 0.012, { c: sx < 0 ? C.sirenR : C.sirenB, mr: [0, 0.1], g });
      glows.push({ p: [sx * (W / 2 - 0.2), top - 0.1, z1 + 0.06], n: [0, 0, 1], size: 0.5, g, col: LIGHT_COLORS[g], omni: true });
    }
    for (const sx of SIDES) {
      D.cbox(sx * W * 0.2, top - 0.62, z1 + 0.002, W * 0.27, 0.62, 0.02, 0.01, TK.frameD);
      B.glass.box(sx * W * 0.2, top - 0.62, z1 + 0.0135, W * 0.24, 0.55, 0.004, { t: 2 });
      backQuad(P, z1 + 0.003, sx > 0 ? 0.03 : -W * 0.46, sx > 0 ? W * 0.46 : -0.03, fb + 0.42, fb + 0.7, red);
      D.cbox(sx * 0.09, fb + 0.95, z1 + 0.014, 0.03, 0.2, 0.03, 0.008, TK.frameD);
    }
    D.cbox(0, fb - 0.08, z1 + 0.1, W * 0.8, 0.05, 0.3, 0.012, TK.deck); // מדרגה
    D.box(0, fb + h * 0.48, z1 + 0.002, 0.014, h * 0.9, 0.006, TK.frameD);
    tailLight(fb + 0.16);
    return;
  }
  // מסגרת אלומיניום: פינות, מסילות עליונות ותחתונות, מסגרת אחורית
  const e = 0.055;
  for (const sx of SIDES) {
    D.cbox(sx * (W / 2 - e / 2 + 0.008), top - e / 2 + 0.006, zm, e, e, len + 0.014, 0.012, TK.alu);
    D.cbox(sx * (W / 2 - 0.02), fb + 0.045, zm, 0.06, 0.11, len + 0.014, 0.012, TK.alu, { bot: TK.aluD });
    for (const z of [z0 + e / 2 - 0.007, z1 - e / 2 + 0.007]) D.cbox(sx * (W / 2 - e / 2 + 0.008), yc, z, e, h, e, 0.012, TK.alu);
    // תפרי הפנלים — עדינים, ושורת מסמרות בהירה
    for (let k = 1; k < 7; k++) { const z = lerp(z0, z1, k / 7); sideQuad(P, sx * (W / 2 + 0.002), z - 0.007, z + 0.007, fb + 0.1, top - e, TK.seam); }
    if (info.livery === 'turbo') continue; // צי טורבו — שלט הלוגו (truckSigns) במקום הגרפיקה
    if (info.ds.brand) { brandSide(B, W, sx, z0, len, fb, h, 0.0035); continue; }
    // גרפיקה: לוחיות אלכסוניות — גרפיט, צבע המשאית וכתום
    const x = sx * (W / 2 + 0.0035), zg = z0 + len * 0.16, yb = fb + 0.32, yt = fb + h * 0.7, sk = (yt - yb) * 0.55;
    sideQuad(P, x, zg + len * 0.12, zg + len * 0.5, yb, yt, TK.gfx, sk);
    sideQuad(P, x, zg + len * 0.54, zg + len * 0.6, yb, yt, paint, sk);
    sideQuad(P, x, zg + len * 0.05, zg + len * 0.08, yb, yt, fixed('#e8912a'), sk);
  }
  D.cbox(0, top - e / 2 + 0.006, z1 - e / 2 + 0.007, W, e, e, 0.012, TK.alu);
  D.cbox(0, top - e / 2 + 0.006, z0 + e / 2 - 0.007, W, e, e, 0.012, TK.alu);
  D.cbox(0, fb + 0.045, z1 - 0.02, W, 0.11, 0.06, 0.012, TK.alu);
  // דלתות אחוריות: תפר, צירים, שני מוטות נעילה לכל דלת עם ידית
  const zd = z1 + 0.004, dy0 = fb + 0.12, dy1 = top - 0.075;
  const roll = trunkPlan(S, info), rods = !roll || roll.kind !== 'roll'; // מקרוב — תריס שנפתח (mesh_trunk.js) במקום הדלתות
  if (rods) D.box(0, (dy0 + dy1) / 2, zd, 0.018, dy1 - dy0, 0.008, TK.frameD);
  for (const sx of SIDES) {
    if (rods) for (const k of [0.1, 0.33]) {
      const x = sx * W * k;
      D.cyl(x, (dy0 + dy1) / 2, zd + 0.024, 0.014, 0.014, dy1 - dy0 - 0.02, 'y', TK.alu, 7);
      for (const t of [0.04, 0.35, 0.65, 0.96]) D.cbox(x, lerp(dy0, dy1, t), zd + 0.018, 0.07, 0.05, 0.035, 0.008, TK.aluD);
      D.cbox(x + sx * 0.09, lerp(dy0, dy1, 0.36), zd + 0.036, 0.2, 0.032, 0.02, 0.006, TK.alu);
    }
    if (rods) for (const t of [0.08, 0.36, 0.64, 0.92]) D.cbox(sx * (W / 2 - 0.05), lerp(dy0, dy1, t), zd + 0.006, 0.13, 0.055, 0.02, 0.006, TK.aluD);
    for (let k = 0; k < 2; k++) D.cbox(sx * (W / 2 - 0.12 - k * 0.16), top - 0.02, z1 + 0.012, 0.09, 0.03, 0.012, 0.004, TK.redR);
  }
  for (let k = 0; k < 6; k++) backQuad(P, z1 + 0.003, lerp(-W * 0.45, W * 0.45, k / 6), lerp(-W * 0.45, W * 0.45, (k + 1) / 6), dy0 + 0.05, dy0 + 0.13, k % 2 ? fixed('#f2f2ee') : fixed('#d5201f'));
  if (lift) { tailLift(info, B, z1); tailLight(fb - 0.09, [fb - 0.34, z1 + 0.143]); } else tailLight(fb - 0.09);
}

// מרכב כבאית: שני גושים (לפני הגלגל ואחריו) וגוש עליון מעליהם — קשת גלגל אמיתית; תריסים, פס מחזיר, סולם / תותח מים
function fireBody(p, info, B, feat, tailLight) {
  const { z0, z1, W, r, zr, top } = p, D = B.detail, P = B.shell, dm = info.d, len = z1 - z0, zm = (z0 + z1) / 2;
  p.lid = r * 2 + 0.05;
  truckChassis(p, info, B);
  const lo = dm.gc + 0.2, mid = r * 2 + 0.12, ga = zr - r - 0.13, gb = zr + r + 0.13;
  P.cbox(0, (mid + top) / 2, zm, W, top - mid, len, 0.05, paint);
  P.cbox(0, (lo + mid) / 2 + 0.03, (z0 + ga) / 2, W - 0.004, mid - lo + 0.06, ga - z0, 0.03, paint, { bot: paintD });
  P.cbox(0, (lo + mid) / 2 + 0.03, (gb + z1) / 2, W - 0.004, mid - lo + 0.06, z1 - gb, 0.03, paint, { bot: paintD });
  const wh = fixed('#f3f3ee'), yel = fixed('#e6e22c');
  // תריסים: מסגרת כהה, פסי אלומיניום עם צל ביניהם, ידית
  const bays = [[z0 + 0.12, z0 + 0.12 + (ga - z0 - 0.24) * 0.5, lo + 0.3], [z0 + 0.12 + (ga - z0 - 0.24) * 0.5 + 0.1, ga - 0.06, lo + 0.3], [ga + 0.06, gb - 0.06, mid + 0.3], [gb + 0.06, z1 - 0.12, lo + 0.3]];
  for (const sx of SIDES) {
    const x = sx * (W / 2 + 0.003);
    for (const [a, b, y0] of bays) {
      const y1 = top - 0.46, zc = (a + b) / 2, w = b - a;
      if (w < 0.3) continue;
      D.cbox(sx * (W / 2 - 0.012), (y0 + y1) / 2, zc, 0.05, y1 - y0, w, 0.015, TK.frameD);
      const n = Math.max(5, Math.round((y1 - y0) / 0.13)), sh = (y1 - y0 - 0.1) / n;
      for (let k = 0; k < n; k++) { // כל פס — שתי פאות: עליונה בהירה, תחתונה מוצלת (נראה גלי)
        const ya = y0 + 0.05 + k * sh, xx = sx * (W / 2 + 0.016);
        sideQuad(D, xx, a + 0.045, b - 0.045, ya + sh * 0.3, ya + sh * 0.97, TK.slat);
        sideQuad(D, xx, a + 0.045, b - 0.045, ya, ya + sh * 0.3, TK.slatD);
      }
      D.cbox(sx * (W / 2 + 0.022), y0 + 0.09, zc, 0.02, 0.035, Math.min(0.5, w * 0.5), 0.008, TK.frame);
    }
    // פס לבן־צהוב מתחת לתריסים
    for (const [a, b] of [[z0 + 0.03, ga - 0.02], [gb + 0.02, z1 - 0.03]]) { sideQuad(P, x, a, b, lo + 0.13, lo + 0.25, wh); sideQuad(P, x, a, b, lo + 0.08, lo + 0.12, yel); }
    sideQuad(P, x, ga, gb, mid + 0.1, mid + 0.22, wh);
    // שפת הקשת
    const f = (u, v) => { const t = lerp(0.12, Math.PI - 0.12, u); return [sx * (W / 2 + 0.006 - v * 0.05), Math.min(r + Math.sin(t) * (r + 0.13), mid), zr - Math.cos(t) * (r + 0.13)]; };
    patch(D, f, 10, 1, 0, TK.frameD, [sx, 0.4, 0]);
    // מעקה גג
    D.cyl(sx * (W / 2 - 0.08), top + 0.14, zm, 0.02, 0.02, len - 0.3, 'z', TK.alu, 7);
    for (let k = 0; k < 5; k++) D.box(sx * (W / 2 - 0.08), top + 0.07, lerp(z0 + 0.2, z1 - 0.2, k / 4), 0.03, 0.14, 0.03, TK.alu);
  }
  // הגב: פסי שברון אדום־צהוב, תריס משאבה, מדרגה
  for (const s of SIDES) for (let k = 0; k < 4; k++) { const xa = s * (0.24 + k * 0.25), xb = xa + s * 0.13; backQuad(P, z1 + 0.003, Math.min(xa, xb), Math.max(xa, xb), lo + 0.42, lo + 0.92, yel, -s * 0.22); }
  D.cbox(0, dm.gc + 0.42, z1 + 0.15, W * 0.94, 0.07, 0.32, 0.015, TK.deck);
  const yh = (lo + 1.0 + top - 0.25) / 2, hh = top - 0.25 - lo - 1.0;
  if (feat.has('ladder')) {
    D.cbox(0, yh, z1 - 0.012, W * 0.62, hh, 0.05, 0.015, TK.frameD);
    const m = 9, s2 = (hh - 0.1) / m;
    for (let k = 0; k < m; k++) { const y = lo + 1.05 + k * s2; backQuad(D, z1 + 0.016, -W * 0.29, W * 0.29, y + s2 * 0.3, y + s2 * 0.96, TK.slat); backQuad(D, z1 + 0.016, -W * 0.29, W * 0.29, y, y + s2 * 0.3, TK.slatD); }
    // סולם נפתח על הגג: שני חלקים, שלבים עגולים, וצריח מסתובב
    const za = z0 - 1.3, zb = z1 + 0.25;
    for (const [w, y, a, b] of [[0.42, top + 0.2, za + 0.5, zb], [0.31, top + 0.3, za, zb - 0.9]]) {
      for (const sx of SIDES) { D.cbox(sx * w, y - 0.045, (a + b) / 2, 0.045, 0.045, b - a, 0.01, TK.alu); D.cbox(sx * w, y + 0.07, (a + b) / 2, 0.035, 0.035, b - a, 0.008, TK.alu); for (let k = 0; k <= 10; k++) D.box(sx * w, y + 0.012, lerp(a + 0.05, b - 0.05, k / 10), 0.02, 0.1, 0.025, TK.aluD); }
      const q = Math.round((b - a) / 0.36);
      for (let k = 0; k <= q; k++) D.cyl(0, y - 0.045, lerp(a + 0.05, b - 0.05, k / q), 0.017, 0.017, w * 2, 'x', TK.aluD, 6);
    }
    D.cyl(0, top + 0.06, z1 - 1.2, 0.42, 0.36, 0.12, 'y', TK.frame, 16);
    D.cbox(0, top + 0.12, z1 - 1.2, 0.98, 0.12, 0.4, 0.03, TK.aluD);
  } else {
    // כבאית מים: תותח מים על הגג, סולם קטן מאחור וגלגלת זרנוק
    D.cyl(0, top + 0.1, z0 + 1.0, 0.2, 0.15, 0.2, 'y', TK.frame, 14);
    D.sweep([[0, top + 0.18, z0 + 1.05], [0, top + 0.34, z0 + 1.02], [0, top + 0.44, z0 + 0.8], [0, top + 0.56, z0 + 0.42], [0, top + 0.6, z0 + 0.3]], [0.07, 0.075, 0.06, 0.045, 0.058], [TK.frame, TK.redR, TK.redR, TK.alu, TK.alu], { seg: 12, cap1: 'flat' });
    for (const sx of SIDES) D.sweep([[0, top + 0.36, z0 + 1.06], [sx * 0.18, top + 0.4, z0 + 1.16], [sx * 0.18, top + 0.52, z0 + 1.2]], [0.014, 0.014, 0.018], TK.frame, { seg: 6, ref: [0, 0, 1] });
    for (const sx of SIDES) D.cyl(W * 0.3 + sx * 0.2, (lo + top) / 2 + 0.35, z1 + 0.06, 0.018, 0.018, top - lo - 0.45, 'y', TK.alu, 7);
    for (let k = 0; k < 8; k++) D.cyl(W * 0.3, lo + 0.7 + (k * (top - lo - 0.75)) / 8, z1 + 0.06, 0.014, 0.014, 0.4, 'x', TK.alu, 6);
    const rx = -W * 0.2, ry = lo + 1.42;
    D.cyl(rx, ry, z1 + 0.03, 0.42, 0.42, 0.05, 'z', TK.frame, 20);
    for (let k = 0; k < 4; k++) D.cyl(rx, ry, z1 + 0.075 + k * 0.042, 0.35, 0.35, 0.034, 'z', k % 2 ? TK.hose : { c: C.sirenR, mr: [0, 0.6] }, 18);
    D.cyl(rx, ry, z1 + 0.25, 0.4, 0.4, 0.016, 'z', TK.alu, 20);
    D.cyl(rx, ry, z1 + 0.27, 0.12, 0.09, 0.05, 'z', TK.frame, 12);
  }
  tailLight(dm.gc + 0.85 - 0.1);
}

// משטח גרר: קורת צד בצבע, משטח מתכת עם פסי אחיזה ומסילות, מגן ראש ברשת, כננת, תיבות כלים ורמפות
function towDeck(p, info, B, tailLight) {
  const { z0, z1, W, zr, r } = p, D = B.detail, P = B.shell, dm = info.d, fy = dm.gc + 0.95, zc = (z0 + z1) / 2 + 0.2, len = z1 - z0 - 0.3;
  p.lid = fy - 0.1;
  truckChassis(p, info, B, { guards: false });
  P.cbox(0, fy - 0.015, zc, W * 0.98, 0.15, len, 0.03, paint, { bot: paintD });
  D.box(0, fy + 0.065, zc, W * 0.9, 0.012, len - 0.1, TK.deck);
  for (const sx of SIDES) {
    D.cbox(sx * W * 0.475, fy + 0.095, zc, 0.05, 0.08, len - 0.02, 0.015, TK.alu); // מעקה נמוך
    for (const x of [0.2, 0.4]) D.box(sx * W * x, fy + 0.0735, zc, 0.03, 0.005, len - 0.2, TK.frameD); // מסילות
    for (let k = 0; k < 6; k++) sideQuad(D, sx * (W * 0.49 + 0.002), lerp(zc - len / 2 + 0.1, zc + len / 2 - 0.3, k / 5), lerp(zc - len / 2 + 0.1, zc + len / 2 - 0.3, k / 5) + 0.2, fy - 0.045, fy + 0.0, k % 2 ? TK.redR : TK.whiteR);
  }
  for (let k = 0, n = Math.floor((len - 0.4) / 0.3); k <= n; k++) D.box(0, fy + 0.075, zc - len / 2 + 0.2 + k * 0.3, W * 0.86, 0.01, 0.045, k % 2 ? TK.aluD : TK.slat);
  // מגן ראש: מסגרת צינורות, רשת ופס צהוב־שחור; כננת עם כבל לפניו
  const zh = z0 + 0.14, hy = fy + 1.12;
  for (const sx of SIDES) { D.cbox(sx * W * 0.44, fy + 0.58, zh, 0.09, 1.08, 0.09, 0.02, TK.frame); D.sweep([[sx * W * 0.44, hy - 0.15, zh], [sx * W * 0.44, fy + 0.05, zh + 0.5]], [0.028, 0.028], TK.frame, { seg: 7 }); }
  D.cbox(0, hy, zh, W * 0.96, 0.09, 0.09, 0.02, TK.frame); D.cbox(0, fy + 0.42, zh, W * 0.88, 0.06, 0.06, 0.015, TK.frame);
  for (let k = 1; k < 12; k++) D.box((k / 12 - 0.5) * W * 0.88, fy + 0.77, zh, 0.018, 0.64, 0.018, TK.aluD);
  for (let k = 1; k < 4; k++) D.box(0, fy + 0.42 + k * 0.16, zh, W * 0.88, 0.018, 0.018, TK.aluD);
  D.cbox(0, fy + 0.23, zh, W * 0.88, 0.3, 0.05, 0.012, TK.yellow);
  for (let k = 0; k < 7; k++) backQuad(D, zh + 0.027, lerp(-W * 0.42, W * 0.36, k / 7), lerp(-W * 0.42, W * 0.36, k / 7) + W * 0.055, fy + 0.09, fy + 0.37, TK.frameD, 0.14);
  if (!(info.ds.feat || []).includes('boom')) {
    D.cyl(0, fy + 0.22, zh + 0.3, 0.1, 0.1, 0.42, 'x', TK.aluD, 14);
    for (const sx of SIDES) D.cyl(sx * 0.22, fy + 0.22, zh + 0.3, 0.16, 0.16, 0.03, 'x', TK.frame, 14);
    D.cbox(0.38, fy + 0.2, zh + 0.3, 0.24, 0.2, 0.22, 0.03, TK.yellow);
    D.sweep([[0, fy + 0.3, zh + 0.34], [0, fy + 0.13, zh + 1.1], [0, fy + 0.11, zh + 1.4]], [0.01, 0.01, 0.01], TK.frameD, { seg: 5 });
    D.cbox(0, fy + 0.11, zh + 1.45, 0.08, 0.05, 0.14, 0.015, TK.yellow);
  }
  // תיבות כלים מתחת למשטח, משני צדי הגלגל
  for (const sx of SIDES) for (const [a, b] of [[Math.min(z0 + 1.75, zr - r - 0.9), zr - r - 0.18], [zr + r + 0.22, z1 - 0.25]]) {
    if (b - a < 0.35) continue;
    P.cbox(sx * W * 0.4, fy - 0.33, (a + b) / 2, 0.42, 0.42, b - a, 0.025, paint, { bot: paintD });
    D.cbox(sx * (W * 0.4 + 0.212), fy - 0.3, (a + b) / 2, 0.012, 0.045, 0.12, 0.004, TK.frameD);
  }
  // רמפות מקופלות בקצה, ווו גרירה
  for (const sx of SIDES) { D.cbox(sx * W * 0.27, fy + 0.02, z1 + 0.16, W * 0.22, 0.05, 0.34, 0.012, TK.slatD, { rx: 0.28 }); for (let k = 0; k < 3; k++) D.box(sx * W * 0.27, fy + 0.078 - k * 0.028, z1 + 0.07 + k * 0.095, W * 0.2, 0.014, 0.025, TK.slat, 0, 0.28); }
  D.cbox(0, dm.gc + 0.47, z1 + 0.12, 0.16, 0.16, 0.4, 0.02, TK.frame);
  D.cbox(0, dm.gc + 0.42, z1 + 0.33, 1.2, 0.09, 0.11, 0.02, TK.yellow);
  tailLight(dm.gc + 0.73);
}

// גרר כבד: מנוף מאחורי הקבינה — צריח, זרוע טלסקופית משופעת לאחור (גבוה מגג הרכב הנגרר), בוכנות הידראוליות, כבל ווו;
// רגלי ייצוב, וזרוע הרמה לגלגלים (wheel-lift) מקופלת מתחת לזנב
function boom(p, info, B) {
  const { z0, z1, W } = p, D = B.detail, P = B.shell, dm = info.d, fy = dm.gc + 0.95, zb = z0 + 0.45, colH = 1.75;
  const topP = [0, fy + colH, zb], tip = [0, fy + 2.45, zb + 3.6];
  D.cyl(0, fy + 0.14, zb, 0.42, 0.36, 0.22, 'y', TK.frame, 16);
  P.cbox(0, fy + colH / 2 + 0.05, zb, 0.44, colH - 0.1, 0.46, 0.04, paint, { bot: paintD, top: [0.78, 0.85] });
  const len = Math.hypot(tip[1] - topP[1], tip[2] - topP[2]), ang = Math.atan2(tip[1] - topP[1], tip[2] - topP[2]);
  const on = (t, dy = 0) => [0, lerp(topP[1], tip[1], t) + dy * Math.cos(ang), lerp(topP[2], tip[2], t) - dy * Math.sin(ang)];
  const bx = (B2, t0, t1, w, h, a, o = {}) => { const a0 = on(t0), a1 = on(t1); B2.cbox(0, (a0[1] + a1[1]) / 2, (a0[2] + a1[2]) / 2, w, h, (t1 - t0) * len, 0.025, a, { rx: -ang, ...o }); };
  bx(P, -0.09, 0.62, 0.32, 0.34, paint, { bot: paintD });
  bx(D, 0.6, 0.86, 0.25, 0.27, TK.alu); bx(P, 0.84, 1.0, 0.2, 0.21, paint);
  for (const sx of SIDES) { // לוחית אזהרה על הזרוע ובוכנה בכל צד
    const a = on(0.06, 0.05), b = on(0.55, 0.05);
    for (let k = 0; k < 6; k++) { const u = k / 6, v = (k + 0.55) / 6, q = (t, d) => [sx * 0.1615, lerp(a[1], b[1], t) + d, lerp(a[2], b[2], t)]; const Q = [q(u, -0.05), q(v, -0.05), q(v + 0.05, 0.06), q(u + 0.05, 0.06)]; if (sx < 0) D.quad(Q[0], Q[1], Q[2], Q[3], TK.frameD); else D.quad(Q[0], Q[3], Q[2], Q[1], TK.frameD); }
    const pb = [sx * 0.13, fy + 0.5, zb + 0.3], pm = on(0.42, -0.2); pm[0] = sx * 0.13;
    const mid = pb.map((q, i) => lerp(q, pm[i], 0.55));
    D.sweep([pb, mid], [0.062, 0.062], TK.frame, { seg: 10, cap0: true, cap1: 'flat' }); D.sweep([mid, pm], [0.035, 0.035], A.chrome, { seg: 9 });
  }
  // גלגלת, כבל כפול ווו
  for (const sx of SIDES) D.cbox(sx * 0.1, tip[1] - 0.03, tip[2] + 0.1, 0.025, 0.28, 0.3, 0.01, TK.frame);
  D.cyl(0, tip[1] - 0.05, tip[2] + 0.12, 0.13, 0.13, 0.12, 'x', TK.aluD, 16);
  const hookY = fy + 1.25, zh = tip[2] + 0.22;
  for (const sx of SIDES) D.cyl(sx * 0.035, (tip[1] + hookY) / 2, zh, 0.009, 0.009, tip[1] - hookY, 'y', TK.frameD, 5);
  D.cbox(0, hookY - 0.06, zh, 0.16, 0.2, 0.1, 0.03, TK.yellow);
  D.sweep([[0, hookY - 0.15, zh], [0, hookY - 0.24, zh], [0, hookY - 0.31, zh + 0.05], [0, hookY - 0.29, zh + 0.12], [0, hookY - 0.22, zh + 0.13]], [0.025, 0.026, 0.028, 0.022, 0.01], TK.frame, { seg: 7, cap1: true });
  // רגלי ייצוב
  for (const sx of SIDES) {
    D.cbox(sx * (W / 2 - 0.06), dm.gc + 0.45, zb, 0.32, 0.14, 0.18, 0.02, TK.yellow);
    D.cbox(sx * (W / 2 + 0.02), dm.gc + 0.3, zb, 0.12, 0.42, 0.12, 0.02, TK.frame);
    D.cyl(sx * (W / 2 + 0.02), dm.gc + 0.06, zb, 0.035, 0.035, 0.2, 'y', A.chrome, 9);
    D.cbox(sx * (W / 2 + 0.02), dm.gc - 0.03, zb, 0.26, 0.03, 0.26, 0.01, TK.frame);
  }
  // זרוע ההרמה
  D.cbox(0, dm.gc + 0.3, z1 + 0.24, 0.24, 0.16, 0.56, 0.02, TK.yellow);
  D.cbox(0, dm.gc + 0.27, z1 + 0.52, 1.5, 0.1, 0.14, 0.02, TK.frame);
  for (const sx of SIDES) D.cbox(sx * 0.62, dm.gc + 0.33, z1 + 0.52, 0.09, 0.13, 0.36, 0.015, TK.yellow);
}

export function truckBackLod(info, B, glows, level) {
  const dm = info.d, feat = new Set(info.ds.feat || []), p = truckPlan(info), { z0, z1, W, r, zr, fb, top } = p, P = B.shell, zm = (z0 + z1) / 2, len = z1 - z0;
  const near = level === 1, dark = fixed('#0d0f11'), alu = fixed('#c5cbd1');
  if (isHeavy(info)) heavyLod(info, B, level);
  else if (feat.has('skeletal')) {
    P.box(0, 0.925, zm, W * 0.46, 0.2, len - 0.06, CONT_FR);
    for (const e of [-1, 1]) P.box(0, CONT.y - 0.085, CONT.z + e * (CONT.half - 0.1), 2.42, 0.15, 0.2, CONT_Y);
    P.box(0, CONT.y + 0.45, z0 + 0.04, W * 0.88, 0.1, 0.05, fixed('#e8b51e'));
    P.box(0, 0.93, z1 - 0.05, W * 0.92, 0.18, 0.08, CONT_FR);
  } else if (feat.has('flatdeck')) {
    P.box(0, dm.gc + 0.93, zm, W, 0.17, len, paint);
    P.box(0, dm.gc + 1.02, zm + 0.1, W * 0.9, 0.012, len - 0.3, fixed('#7d848a'));
    P.box(0, dm.gc + 1.18, z0 + 0.14, W * 0.94, 0.4, 0.06, fixed('#c79a1c'));
    if (near) for (const sx of SIDES) { P.box(sx * W * 0.44, dm.gc + 1.6, z0 + 0.14, 0.08, 0.9, 0.08, dark); P.box(sx * W * 0.4, dm.gc + 0.62, (zr + r + 0.22 + z1 - 0.25) / 2, 0.42, 0.42, z1 - zr - r - 0.47, paint); }
    P.box(0, dm.gc + 2.05, z0 + 0.14, W * 0.94, 0.08, 0.08, dark);
  } else if (feat.has('dropside')) {
    const fy = dm.gc + 0.98;
    P.box(0, fy - 0.04, zm, W, 0.1, len, fixed('#8a6a45'));
    for (const sx of SIDES) {
      P.box(sx * (W / 2 - 0.015), fy + 0.22, zm, 0.03, 0.45, len, alu);
      if (near) for (let k = 0; k <= 4; k++) P.box(sx * (W / 2 + 0.004), fy + 0.23, z0 + 0.04 + (len - 0.08) * (k / 4), 0.05, 0.48, 0.07, dark);
    }
    P.box(0, fy + 0.22, z1 - 0.015, W, 0.45, 0.03, alu);
    P.box(0, fy + 0.45, z0 + 0.03, W, 0.9, 0.05, alu);
    if (near) { P.box(-0.55, fy + 0.29, z0 + 0.6, 0.7, 0.55, 0.7, fixed(C.wood)); P.box(0.4, fy + 0.27, z0 + 0.75, 0.8, 0.5, 0.9, fixed(C.woodD)); P.box(0.45, fy + 0.32, z0 + 2.1, 0.6, 0.6, 0.6, fixed('#3f6fa8')); }
  } else {
    const fire = feat.has('ladder') || feat.has('shutters'), amb = info.livery === 'ambulance', lo = dm.gc + 0.2;
    P.box(0, (fb + top) / 2, zm, W, top - fb, len, fire ? paint : TK.box);
    if (fire) {
      const ga = zr - r - 0.13, gb = zr + r + 0.13, y0 = lo + 0.3, y1 = top - 0.46;
      P.box(0, (lo + fb) / 2, (z0 + ga) / 2, W, fb - lo, ga - z0, paintD); P.box(0, (lo + fb) / 2, (gb + z1) / 2, W, fb - lo, z1 - gb, paintD);
      const zc = z0 + 0.12 + (ga - z0 - 0.24) * 0.5;
      for (const sx of SIDES) for (const [a, b, y] of [[z0 + 0.12, zc, y0], [zc + 0.1, ga - 0.06, y0], [ga + 0.06, gb - 0.06, fb + 0.3], [gb + 0.06, z1 - 0.12, y0]]) sideQuad(P, sx * (W / 2 + 0.01), a, b, y, y1, alu);
      if (near) for (const sx of SIDES) { sideQuad(P, sx * (W / 2 + 0.01), z0 + 0.03, ga, lo + 0.1, lo + 0.25, TK.box); sideQuad(P, sx * (W / 2 + 0.01), gb, z1 - 0.03, lo + 0.1, lo + 0.25, TK.box); }
      if (feat.has('ladder')) P.box(0, top + 0.22, zm - 0.6, 0.84, 0.12, len + 1.4, fixed('#8b9298'));
    } else for (const sx of SIDES) {
      const x = sx * (W / 2 + 0.01);
      if (amb) { sideQuad(P, x, z0 + 0.1, z1 - 0.1, fb + 0.28, fb + 0.7, fixed('#d3242b')); sideQuad(P, x, lerp(z0, z1, 0.36) - 0.51, lerp(z0, z1, 0.36) + 0.51, top - 0.92, top - 0.34, dark); } else {
        if (info.ds.brand) brandSide(B, W, sx, z0, len, fb, top - fb, 0.01); else {
        const zg = z0 + len * 0.16, yb = fb + 0.32, yt = fb + (top - fb) * 0.7, sk = (yt - yb) * 0.55;
        sideQuad(P, x, zg + len * 0.12, zg + len * 0.5, yb, yt, TK.gfx, sk); sideQuad(P, x, zg + len * 0.54, zg + len * 0.6, yb, yt, paint, sk); sideQuad(P, x, zg + len * 0.05, zg + len * 0.08, yb, yt, fixed('#e8912a'), sk);
        }
        if (near && sx > 0 && info.ds.rollLod) for (const k of [0.2, 0.36, 0.52, 0.68, 0.84]) backQuad(P, z1 + 0.006, -W * 0.45, W * 0.45, lerp(fb, top, k) - 0.008, lerp(fb, top, k) + 0.008, alu); // תריס גלילה — שלבים לרוחב
        else if (near && sx > 0) { backQuad(P, z1 + 0.006, -0.012, 0.012, fb + 0.1, top - 0.06, dark); for (const k of [-0.33, -0.1, 0.1, 0.33]) backQuad(P, z1 + 0.008, W * k - 0.014, W * k + 0.014, fb + 0.1, top - 0.06, alu); }
        if (near) { P.box(x, fb + 0.045, zm, 0.02, 0.11, len, alu); P.box(x, top - 0.03, zm, 0.02, 0.06, len, alu); }
      }
    }
  }
  if (feat.has('boom') && !info.ds.crane) {
    // גרר כבד (רחוק): עמוד וזרוע המנוף
    const fy = dm.gc + 0.95, zb = z0 + 0.45;
    P.box(0, fy + 0.87, zb, 0.42, 1.75, 0.42, paint);
    P.box(0, fy + 2.1, zb + 1.8, 0.3, 0.32, 3.67, paint, 0, -Math.atan2(0.7, 3.6));
  }
  if (!isHeavy(info)) P.box(0, dm.gc + 0.45, zm, W * 0.5, 0.24, len, dark);
  if (feat.has('tailLift')) P.box(0, 0.79, z1 + 0.085, 1.5, 0.74, 0.06, alu);
  if (near) {
    for (const sx of SIDES) for (const zr of axlesOf(info)) P.box(sx * (W / 2 - info.tw / 2 - 0.03), Math.min(r * 2 + 0.05, fb - 0.03), zr, info.tw + 0.06, 0.03, r * 1.5, dark);
    if (zr - r - z0 > 0.9 && !isHeavy(info)) P.box(-W * 0.36, dm.gc + 0.35, z0 + 0.95, 0.44, 0.44, 1.0, fixed('#9aa1a7'));
  }
  const ty = feat.has('cargoBox') ? (info.livery === 'ambulance' ? fb + 0.16 : fb - 0.09) : feat.has('skeletal') || feat.has('tanker') ? 0.74 : feat.has('tractor') ? 0.72 : feat.has('carrier') ? 0.62 : dm.gc + 0.75;
  for (const sx of SIDES) B.lights.box(sx * W * 0.4, ty, z1 + 0.012, 0.2, 0.09, 0.03, L_TAIL);
  void glows;
}
