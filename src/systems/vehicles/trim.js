// כלי רכב — הפרטים (סבב 7): פנסים ראשיים (בית כהה, עדשות הקרנה, פס אור יום, איתות, כיסוי שקוף), גריל לפי סגנון, פתח
// תחתון, לוחיות, פנסים אחוריים (עדשה אדומה, פסי LED, רוורס, איתות), פגוש אחורי ופליטה, מראות, ידיות, מגבים, ציפוי
// הקשתות, ופרטי הגג (מסילות, סנפיר, ספוילר, כנף, שלט מונית, צופרים) — ומשאיות (תיבה, משטח, סולם).
// גם: איפה הדלתות, החלונות והעמודים (glassZones / doorLayout) — לסיווג הגוף ולמרווחי הפחים בחומר (LOOK).
import * as THREE from 'three';
import { lin, LG, LIGHT_COLORS } from './geo.js';
import { surf as surfFull } from './body.js';
import { decalUV } from './plates.js';
import { lampPlan, headShape, tailShape } from './lamps.js';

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
const edgeOf = (f, z0) => (x, y) => {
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
  const end = S.boxy ? S.dB - S.ra * 0.92 : Math.min(S.k3 - 0.06, S.dB - S.ra * 0.42);
  return [fd[1] + 0.006, Math.max(fd[1] + 0.5, end)];
}
const SPORTY = new Set(['sport', 'wedge', 'comet']);
export function glassZones(S, info) {
  const dm = info.d, ds = info.ds, feat = new Set(ds.feat || []), L = S.L, kind = info.kind;
  const Z = { side: [], ws: null, rw: null, any: false, blackBand: null, busDoors: null };
  if (dm.ws > 0.08) Z.ws = [S.k0, S.k1];
  if (!S.boxy && dm.rw > 0.06) Z.rw = [S.k2, S.k3];
  const start = S.k0 + (S.big ? 0.06 : 0.09);
  const bands = [[S.k0 - 0.02, start]];
  if (kind === 'bus') {
    Z.busDoors = [[10.55, 11.75], [5.6, 6.8], [1.6, 2.8]].map(([x0, x1]) => [L - x1, L - x0]);
    let p0 = start;
    for (let d = 0.95; d < L - 0.4; d += 1.32) { if (d - 0.05 > p0 + 0.2) Z.side.push([p0, d - 0.05]); bands.push([d - 0.05, d + 0.05]); p0 = d + 0.05; }
    if (L - 0.3 > p0 + 0.2) Z.side.push([p0, L - 0.3]);
  } else if (info.cabOnly) {
    const end = L - 0.16;
    if ((ds.doors || 2) >= 4) { const m = (start + end) / 2; Z.side.push([start, m - 0.04], [m + 0.04, end]); bands.push([m - 0.04, m + 0.04]); }
    else Z.side.push([start, end]);
  } else if (kind === 'car') {
    const fd = frontDoor(S, info), rd = rearDoor(S, info, fd);
    const tailEnd = S.boxy ? L - (S.big ? 0.14 : 0.17) : S.k3 - Math.max(0.1, Math.min(0.3, dm.rw * 0.3 + 0.1));
    if (feat.has('vanBox')) Z.side.push([start, fd[1] - 0.03]);
    else if (rd) {
      Z.side.push([start, fd[1] - 0.035]); bands.push([fd[1] - 0.035, fd[1] + 0.045]);
      if (S.boxy) {
        Z.side.push([fd[1] + 0.045, rd[1] - 0.035]); bands.push([rd[1] - 0.035, rd[1] + 0.055]);
        if (tailEnd - rd[1] > 0.25) Z.side.push([rd[1] + 0.055, tailEnd]);
      } else Z.side.push([fd[1] + 0.045, Math.min(tailEnd, rd[1] + 0.12)]);
    } else {
      Z.side.push([start, fd[1] - 0.025]);
      const q0 = fd[1] + 0.06;
      if (!SPORTY.has(info.id) && tailEnd - q0 > 0.3) { Z.side.push([q0, tailEnd]); bands.push([fd[1] - 0.025, q0]); }
    }
  }
  // עמודים נוספים לאורך החלונות (לימוזינה — ds.pillars, מרחקים מהחרטום)
  if (ds.pillars && kind === 'car') for (const pd of ds.pillars) {
    const a = pd - 0.05, b = pd + 0.05, out = [];
    for (const [s0, s1] of Z.side) { if (a > s0 + 0.15 && b < s1 - 0.15) { out.push([s0, a], [b, s1]); bands.push([a, b]); } else out.push([s0, s1]); }
    Z.side = out;
  }
  Z.bands = bands;
  Z.blackBand = null;
  Z.any = Z.side.length > 0;
  // העמודים השחורים (B, C, המשולש ליד המראה): רשימת טווחים — הסיווג בודק אותם אחרי החלונות
  Z.blackBand = [Math.min(...bands.map((b) => b[0])), Math.max(...bands.map((b) => b[1]))];
  Z.blackBands = bands;
  return Z;
}
const W2 = (S) => S.W / 2;
// הדלתות למרווחים (LOOK) ולתחנות הלופט
export function doorLayout(S, info) {
  const dm = info.d, L = S.L, z = (d) => d - L / 2;
  const fd = frontDoor(S, info), rd = rearDoor(S, info, fd);
  const Z = glassZones(S, info);
  const st = [];
  for (const [a, b] of Z.side) st.push(a, b);
  for (const [a, b] of Z.blackBands || []) st.push(a, b);
  if (Z.ws) st.push(Z.ws[0] + 0.05, Z.ws[1] - 0.025, Z.ws[0] - 0.075);
  if (Z.rw) st.push(Z.rw[0] + 0.03, Z.rw[1] - 0.04);
  if (Z.busDoors) for (const [a, b] of Z.busDoors) st.push(a, a + 0.06, (a + b) / 2 - 0.025, (a + b) / 2 + 0.025, b - 0.06, b);
  if ((info.ds.feat || []).some((f) => f === 'oldCargo' || f === 'bed')) st.push(S.k3 + 0.04, L - 0.07);
  const gapsSide = [], gapsTop = [];
  if (fd && info.kind === 'car') {
    st.push(fd[0], fd[1]);
    const ySill = dm.gc + Math.min(0.2, (dm.belt - dm.gc) * 0.22);
    const yTop = dm.belt - 0.012;
    // הדלת הקדמית: קצה קדמי (צמוד לקשת), קצה אחורי, תחתית
    gapsSide.push([z(fd[0]), ySill, z(fd[0]) + 0.02, yTop]);
    const back = rd ? rd[1] : fd[1];
    gapsSide.push([z(fd[1]), ySill, z(fd[1]), yTop]);
    if (rd) {
      st.push(rd[1]);
      const yArch = Math.min(yTop - 0.08, S.r * 2 + 0.07);
      gapsSide.push([z(rd[1]), yArch, z(rd[1]) - 0.01, yTop]);
      gapsSide.push([z(rd[1]), yArch, z(Math.max(rd[0] + 0.3, S.dB - S.ra * 0.95)), ySill + 0.03]);
    }
    gapsSide.push([z(fd[0]) + 0.01, ySill, z(Math.min(back, rd ? S.dB - S.ra * 0.95 : back)), ySill]);
    // תפר הכנף / הפגוש: מפינת הפנס אל הקשת הקדמית; והאחורי — מהפנס האחורי אל הקשת האחורית
    // קו הפגוש: כמעט אופקי, מתחתית הפנס אל שפת הקשת
    const seam = (y, da, s) => { const yy = Math.min(y, S.r + S.ra * 0.8), q = Math.sqrt(Math.max(0, S.ra * S.ra - (yy - S.r) ** 2)); return [z(da + s * (q + 0.004)), yy]; };
    const eF = seam(dm.nose - 0.2, S.dA, -1);
    gapsSide.push([z(0.12), eF[1] + 0.03, eF[0], eF[1]]);
    if (S.flatR) {
      // טנדר: התפר בין הקבינה לארגז (אנכי), והדלת האחורית — שני קווים אנכיים בפינות האחוריות
      const dc = S.k3 + 0.03;
      gapsSide.push([z(dc), dm.belt - 0.02, z(dc), S.yb(dc) + 0.03]);
    } else if (!S.boxy) { const eR = seam(Math.min(dm.tail, dm.belt) - 0.24, S.dB, 1); gapsSide.push([z(L - 0.12), eR[1] + 0.02, eR[0], eR[1]]); }
    // מכסה המנוע (מלמעלה): קצה קדמי ושני צדדים
    const hf = Math.max(0.1, S.recTopF + 0.05);
    const hw = (d) => Math.max(0.2, S.section(d).hw - 0.13);
    if (S.k0 - hf > 0.4) {
      // הקצה הקדמי עוקב אחרי עיגול החרטום (מרכז → פינה), 6 ס"מ מאחורי השפה
      const yh = dm.nose - 0.02, xc = hw(S.k0 * 0.5) * 0.9;
      let dc = hf; while (dc < S.k0 * 0.5 && S.taperY(dc, yh) * W2(S) < xc) dc += 0.01;
      const d0 = S.recF(yh) + 0.075, d1 = Math.min(dc + 0.05, d0 + 0.3);
      gapsTop.push([-xc * 0.6, z(d0), xc * 0.6, z(d0)]);
      for (const sx of [-1, 1]) {
        gapsTop.push([sx * xc * 0.6, z(d0), sx * xc, z(d1)]);
        gapsTop.push([sx * xc, z(d1), sx * hw(S.k0 - 0.1), z(S.k0 - 0.09)]);
      }
    }
    // מכסה תא המטען (סדאן): קצה קדמי ושני צדדים
    if (!S.boxy && L - S.k3 > 0.45 && !(info.ds.feat || []).some((f) => f === 'tonneau' || f === 'oldCargo' || f === 'bed')) {
      const t0 = S.k3 + 0.035, t1 = L - Math.max(0.06, S.recTopR);
      gapsTop.push([-hw(t0) * 0.95, z(t0), hw(t0) * 0.95, z(t0)]);
      for (const sx of [-1, 1]) gapsTop.push([sx * hw(t0), z(t0), sx * hw(t1) * 0.97, z(t1)]);
    }
  }
  return { fd, rd, stations: st, gapsSide: gapsSide.slice(0, 16), gapsTop: gapsTop.slice(0, 8), Z };
}

// ---------- הפרטים של מכונית (L0) ----------
export function carTrim(S, info, B, glows, sf) {
  const dm = info.d, ds = info.ds, feat = new Set(ds.feat || []), kind = info.kind, L = S.L, W = S.W;
  const Fr = sf.F, Rr = sf.R, SD = sf.S, T = sf.T;
  // מעבר לקצה הגוף — הנקודה האחרונה שקיימת בגובה הזה (ולא קפיצה פנימה)
  REC = [new Map(), new Map()]; REC.raw = [Fr, Rr];
  const F = onEdge(Fr, -L / 2), R = onEdge(Rr, L / 2);
  const nose = dm.nose, belt = dm.belt, gc = dm.gc, tail = Math.min(dm.tail, S.boxy ? dm.H : dm.tail);
  const big = kind !== 'car' || dm.H > 2.2;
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
  const ybF = S.section(Math.min(0.12, S.dA * 0.3)).yb, ybR = S.section(Math.max(L - 0.12, S.dB + (L - S.dB) * 0.7)).yb;
  // הרוחב הזמין בחזית (לפני הקשת) בגובה y
  const wAtF = (y) => { let m = 0; for (let d = 0.02; d < S.dA - S.ra * 0.85; d += 0.03) m = Math.max(m, sf.sideX(d, y)); return m; };
  const wAtR = (y) => { let m = 0; for (let d = L - 0.02; d > S.dB + S.ra * 0.85; d -= 0.03) m = Math.max(m, sf.sideX(d, y)); return m; };

  // ================= החזית =================
  // תוכנית הפנסים (lamps.js): אותם מספרים לכל רמות הפירוט — הגובה, הרוחב, המיקום והסגנון לפי הנתונים של הדגם
  const LP = lampPlan(S, info, sf);
  const headAt = [];
  if (feat.has('superFront')) superFront();
  else {
    // ---- פנסים ראשיים ----
    const HP = LP.head, hl = HP.s;
    const hTop = HP.yt, yL0 = HP.yb;
    const x1 = HP.x1, x0 = HP.x0, lampW = x1 - x0;
    if (HP.round) {
      const chromeRing = feat.has('chromeBumpers') || hl === 'round';
      for (const sx of [-1, 1]) for (const [x, cy, rr] of HP.round) {
        const fn = (u, v) => F(sx * (x + (u - 0.5) * 0.03), cy + (v - 0.5) * 0.03);
        const p = F(sx * x, cy);
        let n = nrmAt(fn, 0.5, 0.5); if (n[2] > 0) n = [-n[0], -n[1], -n[2]];
        const at = (o) => [p[0] + n[0] * o, p[1] + n[1] * o, p[2] + n[2] * o];
        disc(B.detail, at(0.003), n, rr * 1.18, chromeRing ? A.chrome : A.gloss, 20, rr * 0.97); // טבעת (כרום / שחור)
        disc(B.detail, at(0.0025), n, rr * 0.98, A.housing, 20, rr * 0.55); // קערת המחזיר
        disc(B.lights, at(0.006), n, rr * 0.55, L_HEAD, 16); // הנורה / עדשה
        disc(B.lights, at(0.005), n, rr * 0.95, L_DRL, 20, rr * 0.86); // טבעת אור יום
        disc(B.glass, at(0.012), n, rr * 1.0, COVER, 20); // כיסוי שקוף
        headAt.push([at(0.03), n]);
      }
      // איתות: נקודה עגולה נפרדת (נתונים) או פס קטן מתחת לפנס החיצוני
      const [ox, ocy, orr] = HP.round.reduce((m, q) => (q[0] > m[0] ? q : m));
      for (const sx of [-1, 1]) {
        if (LP.indF && LP.indF.round) {
          const [ix, iy, ir] = LP.indF.round, p = F(sx * ix, iy);
          disc(B.detail, [p[0], p[1], p[2] - 0.004], FW, ir * 1.25, A.chrome, 14, ir * 0.98);
          disc(B.lights, [p[0], p[1], p[2] - 0.007], FW, ir, amberL(sx), 14);
        } else front(sx * (ox - orr * 0.75), sx * (ox + orr * 0.55), ocy - orr - 0.06, ocy - orr - 0.026, 0.006, amberL(sx), 2, 1, B.lights);
      }
    } else {
      for (const sx of [-1, 1]) {
        const a0 = sx < 0 ? -x1 : x0, a1 = sx < 0 ? -x0 : x1;
        const uu = (u) => (sx < 0 ? 1 - u : u); // u ביחס לצד (0 פנימי)
        const X = (u) => lerp(a0, a1, sx < 0 ? 1 - u : u); // u יחסי → x
        const lampF = (e) => (u, v) => { const x = lerp(a0 - e, a1 + e, u); const y = headShape(HP, uu(u), v) + (v - 0.5) * 2 * e; return F(x, y); };
        const part = (u0, u1, v0, v1) => (u, v) => { const ur = lerp(u0, u1, u); return F(X(ur), headShape(HP, ur, lerp(v0, v1, v))); };
        // r4-gfx: פנס אחד שלם — בית כהה, פס אור יום, קערות ועדשות — מצויר בשיידר לפי ה-UV (עם עומק), על משטח צמוד לפח
        patch(B.detail, lampF(0.013), 12, 3, 0.003, A.gloss, FW); // אטם שחור מסביב
        patch(B.lights, lampF(0), 12, 3, 0.0065, L_HEAD, FW, (u, v) => [uu(u), v]);
        patch(B.lights, part(0.72, 0.965, 0.1, 0.2), 4, 1, 0.009, amberL(sx), FW); // איתות: פס דק בתחתית
        for (const u of lampW > 0.3 ? [0.34, 0.66] : [0.5]) {
          const p = F(X(u), headShape(HP, u, 0.42));
          headAt.push([[p[0], p[1], p[2] - 0.03], FW]);
        }
      }
    }
    if (HP.bar || feat.has('lightLine')) front(-x0, x0, hTop - 0.018, hTop - 0.004, 0.008, L_DRL, 10, 1, B.lights);
    // ---- גריל ----
    const GP = LP.grille, gr = GP.s;
    const lampY0 = yL0;
    if (gr !== 'none' && gr !== 'intakes') {
      const gw = GP.w, gy1 = GP.y1, gy0 = GP.y0;
      // טרפז: צר מעט למטה (big) או למעלה (wide)
      const taperK = gr === 'big' ? 0.86 : gr === 'oval' ? 0.8 : 0.95;
      const gx = (u, v) => (u - 0.5) * 2 * gw * lerp(taperK, 1, v);
      const grillF = (e) => (u, v) => F(gx(u, v) * (1 + e * 2), lerp(gy0 - e, gy1 + e, v));
      const chromeFrame = gr === 'ribs' || gr === 'big' || feat.has('chromeBumpers') || feat.has('chromeLine') || info.id === 'luxury';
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
      // סמל בדיוני: טבעת כרום קטנה במרכז
      const pb = F(0, gy1 - (gy1 - gy0) * 0.45);
      if (gr !== 'slit') disc(B.detail, [pb[0], pb[1], pb[2] - 0.014], [0, 0.05, -1], 0.032, A.chrome, 16, 0.022);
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
    const py = LP.plateF != null ? LP.plateF : gr === 'big' || gr === 'ribs' ? Math.max(iy0 + 0.02, Math.min(iy1 - plH - 0.01, ybF + 0.08)) : Math.max(ybF + 0.07, Math.min(iy1 - plH * 0.5, iy0 + 0.05));
    plateFront(-plW / 2, plW / 2, py, py + plH);
  }
  for (const [p, n] of headAt) flare(p, n, big ? 0.6 : 0.42, LG.head, LIGHT_COLORS[0]);

  function splitter(yb0) {
    const sy = yb0 + 0.012, xs = Math.min(wAtF(sy + 0.05) * 0.95, W * 0.46);
    const zAt = (x) => { const p = Fr(x, sy + 0.05) || Fr(x * 0.7, sy + 0.05); return p ? p[2] : -L / 2; };
    patch(B.detail, (u, v) => { const x = (u - 0.5) * 2 * xs; return [x, sy, zAt(x) - 0.045 + v * 0.25]; }, 12, 1, 0, A.gloss, UP);
    patch(B.detail, (u, v) => { const x = (u - 0.5) * 2 * xs; return [x, sy - 0.025 + v * 0.025, zAt(x) - 0.045]; }, 12, 1, 0, A.gloss, FW);
  }
  function plateFront(x0, x1, y0, y1) {
    const c = F(0, (y0 + y1) / 2);
    const fl = (u, v) => { const p = F(lerp(x0, x1, u), lerp(y0, y1, v)); return p ? [p[0], p[1], c[2] + (p[2] - c[2]) * 0.25] : null; };
    patch(B.detail, (u, v) => { const p = F(lerp(x0 - 0.014, x1 + 0.014, u), lerp(y0 - 0.012, y1 + 0.012, v)); return p ? [p[0], p[1], c[2] + (p[2] - c[2]) * 0.25] : null; }, 3, 1, 0.008, A.black, FW);
    patch(B.lights, fl, 4, 1, 0.014, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateF }, FW, (u, v) => [1 - u, v]);
  }
  // מכונית־על: פנסים דקים על פינות המכסה, פתחי אוויר גדולים, שפתון, פתחי מכסה
  function superFront() {
    const k0 = S.k0, topHW = (d) => S.section(Math.max(0.01, d)).pts[19][0];
    const comet = feat.has('lightLine');
    // r4-gfx: פנס דק ומשוך לאחור על כתף המכסה — משטח אחד עם UV (הפנס עצמו בשיידר, עם עומק), במקום ערימת לוחות
    const dF = k0 * 0.2, dL = 0.125, sweep = k0 * 0.16;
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
    if (TP.round) {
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
        patch(B.detail, lampF(0.007), 10, 3, 0.003, A.gloss, RW);
        patch(B.lights, lampF(0), 10, 3, 0.0065, L_TAIL, RW, (u, v) => [uu(u), v]);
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
    if (kind === 'car' && !big && !feat.has('oldCargo') && !feat.has('tonneau') && !feat.has('openTop')) {
      const d = S.boxy ? L - 0.03 : S.k2 + 0.02;
      if (S.boxy) { const p = R(0, dm.H - 0.08); patch(B.lights, (u, v) => R((u - 0.5) * 0.36, dm.H - 0.09 + v * 0.025) || p, 4, 1, 0.006, L_TAILLED, RW); }
      else patch(B.lights, (u, v) => T(d + v * 0.02, (u - 0.5) * 0.34), 4, 1, 0.005, L_TAILLED, UP);
    }
    // לוחית אחורית (מוארת), פגוש: פס שחור תחתון, מחזירי אור
    const rpy = LP.plateR;
    const cR = R(0, rpy + 0.055);
    const flR = (x0, x1, y0, y1) => (u, v) => { const p = R(lerp(x0, x1, u), lerp(y0, y1, v)); return p ? [p[0], p[1], cR[2] + (p[2] - cR[2]) * 0.25] : null; };
    patch(B.detail, flR(-0.29, 0.29, rpy - 0.022, rpy + 0.135), 3, 1, 0.006, A.black, RW);
    patch(B.lights, flR(-0.26, 0.26, rpy, rpy + 0.11), 4, 1, 0.012, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR }, RW, (u, v) => [u, v]);
    const by0 = ybR + 0.02, by1 = ybR + (big ? 0.18 : 0.12);
    if (big || S.flatR) rear(-W * 0.43, W * 0.43, by0, by1, 0.005, A.trim, 12, 1);
    else {
      // r4-gfx — האחור (מה שרואים הכי הרבה ממצלמת הנהיגה): דיפיוזר כהה בצורת טרפז עם צלעות, קו הפגוש, שולי דלת תא המטען
      // מהפנסים אל הפגוש, ופס מעל הלוחית עם שתי נורות
      const dy1 = Math.min(ybR + 0.19, rpy - 0.06), dw = (v) => W * lerp(0.43, 0.33, v);
      if (!feat.has('diffuser')) {
        patch(B.detail, (u, v) => R((u - 0.5) * 2 * dw(v), lerp(by0 - 0.01, dy1, v)), 14, 3, 0.005, A.trim, RW);
        for (const fx of [-0.42, -0.14, 0.14, 0.42]) patch(B.detail, (u, v) => R((fx + (u - 0.5) * 0.035) * W * 0.62, lerp(by0, dy1 - 0.02, v)), 1, 2, 0.013, A.satin, RW);
      }
      const ys = rpy - 0.035, xs = wAtR(ys) * 0.93, xt = TP.round ? W * 0.3 : tx0 + 0.015;
      rear(-xs, xs, ys - 0.004, ys + 0.004, 0.002, A.gloss, 18, 1);
      if (ty0 - ys > 0.08) for (const sx of [-1, 1]) patch(B.detail, (u, v) => R(sx * (xt + (u - 0.5) * 0.008), lerp(ys, ty0, v)), 1, 4, 0.002, A.gloss, RW);
      const barA = feat.has('chromeLine') || feat.has('chromeBumpers') || info.id === 'luxury' || (info.base || info.id) === 'taxi' ? A.chrome : A.gloss;
      if (ty0 - rpy > 0.17 || !TP.bar) rear(-0.31, 0.31, rpy + 0.142, rpy + 0.164, 0.012, barA, 6, 1);
    }
    for (const sx of [-1, 1]) rear(sx * W * 0.36, sx * W * 0.43, by1 + 0.02, by1 + 0.045, 0.007, A.refl, 1, 1);
    // טנדר: פגוש מדרגה מתחת לדלת האחורית, וידית באמצע הדלת
    if (S.flatR && !feat.has('chromeBumpers')) {
      const pr = R(0, gc + 0.36);
      B.detail.rbox(0, gc + 0.33, pr[2] + 0.06, W * 0.94, 0.17, 0.17, 0.035, A.metalD, 2);
      B.detail.box(0, gc + 0.42, pr[2] + 0.13, W * 0.5, 0.012, 0.05, A.black);
      rear(-0.13, 0.13, tail - 0.17, tail - 0.115, 0.006, A.gloss, 2, 1);
    }
    if (feat.has('diffuser')) {
      const dy0 = gc + 0.02, dy1 = gc + Math.min(0.2, (dm.tail - gc) * 0.3);
      rear(-W * 0.4, W * 0.4, dy0, dy1, 0.009, A.grille, 10, 2);
      for (const fx of [-0.3, -0.15, 0.15, 0.3]) { const p = R(fx * W, (dy0 + dy1) / 2); B.detail.box(fx * W, (dy0 + dy1) / 2 - 0.01, p[2] - 0.1, 0.014, dy1 - dy0, 0.28, A.trim); }
    }
    // פליטה
    if (!info.ev && !big) {
      const ey = Math.max(gc + 0.11, ybR + 0.075);
      const xs = feat.has('centerExhaust') ? [-0.09, -0.03, 0.03, 0.09] : feat.has('quad') ? [-W * 0.38, -W * 0.3, W * 0.3, W * 0.38] : SPORTY.has(info.id) || info.id === 'luxury' ? [-W * 0.34, W * 0.34] : [-W * 0.3];
      for (const x of xs) {
        const p = R(x, ey + 0.05);
        B.detail.cyl(x, ey, p[2] - 0.02, 0.038, 0.038, 0.12, 'z', A.chrome, 14, true);
        B.detail.cyl(x, ey, p[2] - 0.026, 0.03, 0.03, 0.11, 'z', A.black, 12, false);
        (glows.ex || (glows.ex = [])).push([x, ey, p[2] + 0.03, xs.length > 2 ? 0.75 : 1]);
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
    if (feat.has('vanBox')) {
      // דלתות אחוריות: קו אמצעי וחלונות קטנים
      const gy0 = belt + 0.15, gy1 = dm.H - 0.35;
      rear(-0.006, 0.006, gc + 0.35, dm.H - 0.12, 0.004, A.black, 1, 4);
      for (const sx of [-1, 1]) { rear(sx * 0.095, sx * 0.645, gy0 - 0.025, gy1 + 0.025, 0.004, A.gloss, 4, 6); rear(sx * 0.12, sx * 0.62, gy0, gy1, 0.007, { t: 2 }, 4, 6, B.glass); }
    }
  }

  // ================= הצד =================
  const fd = frontDoor(S, info), rd = rearDoor(S, info, fd);
  if (kind !== 'bus') {
    // מראות: בסיס שחור ליד העמוד הקדמי, זרוע, כיפה בצבע הרכב, זכוכית אחורה, איתות
    const md = S.k0 + Math.min(0.2, (S.k1 - S.k0) * 0.22);
    for (const sx of [-1, 1]) {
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
    }
  } else {
    for (const sx of [-1, 1]) {
      const p = F(sx * W * 0.47, 2.3);
      B.detail.box(p[0] + sx * 0.18, 2.35, p[2] - 0.1, 0.36, 0.04, 0.04, A.black);
      B.detail.rbox(p[0] + sx * 0.38, 2.05, p[2] - 0.12, 0.08, 0.4, 0.14, 0.03, A.black, 2);
    }
  }
  // ידיות דלתות (שטוחות, בצבע או כרום) מעל קו הכתף
  if (kind === 'car' && fd) {
    const handleA = feat.has('chromeLine') || feat.has('chromeBumpers') ? A.chrome : paint;
    const yH = belt - (big ? 0.2 : 0.085);
    for (const sx of [-1, 1]) for (const dr of [fd, rd]) {
      if (!dr) continue;
      const d = dr[1] - 0.2;
      patch(B.detail, (u, v) => SD(d + (u - 0.5) * 0.13, yH + (v - 0.5) * 0.034, sx), 2, 1, 0.0025, A.gloss, [sx, 0, 0]);
      patch(handleA === paint ? B.shell : B.detail, (u, v) => { const q = SD(d + (u - 0.5) * 0.115, yH + 0.003 + (v - 0.5) * 0.02, sx); return q; }, 2, 1, 0.008, handleA, [sx, 0, 0]);
    }
    if (feat.has('chromeLine')) for (const sx of [-1, 1]) patch(B.detail, (u, v) => SD(S.k0 + 0.15 + (S.k3 - S.k0 - 0.3) * u, belt - 0.004 + v * 0.01, sx), 10, 1, 0.004, A.chrome, [sx, 0, 0]);
    // פתח אוויר צדי (מכוניות־על): טרפז — השפה הקדמית נוטה לאחור כלפי מעלה, השפה התחתונה ארוכה; מסגרת כהה מבריקה,
    // פנים שחור עמוק ושלושה צלעות אופקיות
    if (feat.has('sideIntake')) for (const sx of [-1, 1]) {
      const z1 = S.dB - S.ra - 0.1, zb = z1 - 0.5, zt = z1 - 0.26, y0 = gc + 0.27, y1 = gc + 0.52;
      const at = (u, v, e) => SD(lerp(zb - e, zt - e, v) + (z1 + e - lerp(zb - e, zt - e, v)) * u, lerp(y0 - e, y1 + e, v), sx);
      patch(B.detail, (u, v) => at(u, v, 0.012), 4, 2, 0.004, A.gloss, [sx, 0, 0]);
      patch(B.detail, (u, v) => at(u, v, 0), 4, 2, 0.006, A.grille, [sx, 0, 0]);
      for (const v of [0.3, 0.55, 0.8]) patch(B.detail, (u, w) => at(u, v + (w - 0.5) * 0.06, -0.004), 3, 1, 0.008, A.gloss, [sx, 0, 0]);
    }
  }
  // ציפוי פנימי של הקשתות: לוח כהה (בלי לראות דרך הרכב)
  for (const da of [S.dA, S.dB]) {
    if (info.cabOnly && da > S.L) continue;
    for (const sx of [-1, 1]) {
      const x = sx * (W / 2 - info.tw - 0.07);
      let top = Math.min(S.r * 2 + 0.06, S.ytop(da) - 0.08);
      for (let q = -1; q <= 1; q += 0.25) top = Math.min(top, sf.topY(Math.max(0.01, Math.min(L - 0.01, da + q * S.ra)), Math.abs(x) + 0.02) - 0.05);
      const bot = S.r * 0.3;
      if (top > bot + 0.1) B.detail.box(x, (top + bot) / 2, da - L / 2, 0.02, top - bot, S.ra * 2, A.under);
    }
  }
  if (kind === 'car' && !info.cabOnly) archLips(S, info, B, sf);
  // מגבים על בסיס השמשה
  if (S.k1 - S.k0 > 0.15) {
    const d = S.k0 + 0.03;
    for (const [x0, x1] of [[-W * 0.36, -0.02], [W * 0.06, W * 0.4]]) {
      patch(B.detail, (u, v) => { const x = lerp(x0, x1, u); const dd = d + 0.03 * Math.abs(u - 0.15) + v * 0.016; return T(dd, x); }, 6, 1, 0.012, A.gloss, UP);
    }
  }

  liveries(S, info, B, sf, false);
  extraFeat(S, info, B, glows, sf, { F, R, SD, T, FW, RW, UP });

  // ================= הגג ופריטים מיוחדים =================
  if (feat.has('rails') || feat.has('railsBlack')) for (const sx of [-1, 1]) {
    const dm0 = S.k1 + 0.08, dm1 = (S.boxy ? L - 0.25 : S.k2 - 0.05);
    const x = sx * (S.section((dm0 + dm1) / 2).pts[19][0] - 0.02);
    const y = S.Hr + 0.012;
    B.detail.box(x, y + 0.045, (dm0 + dm1) / 2 - L / 2, 0.035, 0.028, dm1 - dm0, feat.has('railsBlack') ? A.gloss : A.silver);
    for (const u of [0.02, 0.98]) B.detail.box(x, y + 0.02, dm0 + (dm1 - dm0) * u - L / 2, 0.035, 0.05, 0.09, A.black);
  }
  if (feat.has('fin')) {
    const d = S.boxy ? L - 0.35 : S.k2 - 0.14, y0 = S.ytop(d) - 0.005;
    ellipsoid(B.detail, [0, y0, d - L / 2], 0.03, 0.055, 0.11, A.gloss, [0, 0, 0], 10, 6, [0, Math.PI * 2], [0, Math.PI / 2]);
  }
  if (feat.has('spoiler')) {
    const d = L - 0.1, y = S.ytop(d) + 0.006;
    patch(B.shell, (u, v) => [(u - 0.5) * W * 0.8, y + 0.03 * v + 0.006 * Math.sin(Math.PI * u), d - L / 2 - 0.03 + v * 0.1], 8, 1, 0, paint, UP);
    patch(B.shell, (u, v) => [(u - 0.5) * W * 0.8, y + 0.03 * v, d - L / 2 + 0.07], 8, 1, 0, paint, RW);
  }
  if (feat.has('wing')) {
    const d = L - 0.3, y = S.ytop(d) + 0.24;
    B.detail.box(0, y, d - L / 2, W * 0.86, 0.022, 0.27, A.gloss, 0, -0.1);
    for (const sx of [-1, 1]) B.detail.box(sx * W * 0.43, y - 0.02, d - L / 2, 0.012, 0.1, 0.3, A.gloss);
    for (const sx of [-0.32, 0.32]) B.detail.box(sx, y - 0.12, d - L / 2 + 0.04, 0.025, 0.22, 0.09, A.gloss);
  }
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
  if (feat.has('spare')) {
    const p = R(0, belt - 0.1);
    const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, belt - 0.05, p[2] + 0.14);
    B.detail.addGeom(new THREE.CylinderGeometry(S.r, S.r, 0.24, 20), m, A.rubber);
    B.detail.cyl(0, belt - 0.05, p[2] + 0.27, S.r * 0.62, S.r * 0.62, 0.02, 'z', A.steel, 16);
  }
  if (feat.has('taxiSign')) {
    const d = (S.k1 + S.k2) / 2, y = S.ytop(d) + 0.01;
    B.detail.box(0, y + 0.02, d - L / 2, 0.5, 0.04, 0.2, A.black);
    B.lights.rbox(0, y + 0.11, d - L / 2, 0.42, 0.14, 0.16, 0.04, { c: C.sign, mr: [0, 0.3], g: LG.aux }, 2);
    for (const w of [1, -1]) patch(B.lights, (u, v) => [w * (u - 0.5) * 0.36, y + 0.055 + v * 0.11, d - L / 2 + w * 0.0815], 1, 1, 0.001, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, [0, 0, w], (u, v) => decalUV('sign', u, v));
    glows.push({ p: [0, y + 0.11, d - L / 2], n: [0, 1, 0], size: 0.45, g: LG.aux, col: '#ffd040', omni: true });
  }
  if (feat.has('beacon') || feat.has('beaconAmber')) {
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

// ---------- r3-car-types: פרטים לדגמים החדשים (r7-cars2) — ארגז פתוח, קשת גלגול, ספוילר גג, פתחי מכסה, חלון גג ----------
function extraFeat(S, info, B, glows, sf, h) {
  const dm = info.d, feat = new Set(info.ds.feat || []), L = S.L, W = S.W, { SD, T, UP } = h;
  void SD;
  const z = (d) => d - L / 2;
  const edge = (d) => S.section(d).pts[18];
  let rollD = null, rollY0 = 0;
  if (feat.has('bed')) {
    // ארגז פתוח: דפנות פנימיות בצבע הרכב, רצפת "ציפוי ארגז" שחורה עם צלעות, דופן הקבינה והדלת האחורית מבפנים, כיסויי השפה
    const b0 = S.k3 + 0.04, b1 = L - 0.07, fy = dm.floor || 0.85;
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
    const d = S.k2, y = S.ytop(d - 0.04) + 0.008;
    patch(B.shell, (u, v) => [(u - 0.5) * W * 0.8, y + 0.015 * v - 0.02 * v * v, z(d - 0.12 + 0.3 * v)], 8, 2, 0, fixed('#0b0c0e'), UP);
    for (const sx of [-1, 1]) B.shell.box(sx * W * 0.4, y - 0.01, z(d + 0.06), 0.02, 0.05, 0.3, fixed('#0b0c0e'));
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

// r4-gfx: פסי הצבע של רכבי השירות — בשיידר של הצבע (LOOK.bands → uLivB/uLivC): חדים בכל מרחק, נחתכים נקי בקשתות ובחלונות,
// ובלי משולשים. { y0, y1, z0, z1 (מקומי), c, mode: 0 אחיד · 1 משבצות מונית · 2 שברון צהוב־שחור }
export function liveryBands(S, info) {
  const dm = info.d, b = dm.belt, h = S.L / 2, lv = info.livery, gc = dm.gc, A0 = -99, Z = 99;
  const at = (y0, y1, c, mode = 0, z0 = A0, z1 = Z) => ({ y0, y1, z0, z1, c, mode });
  if (lv === 'police') return [at(b - 0.33, b - 0.14, '#1f4fa8'), at(b - 0.385, b - 0.355, '#1f4fa8'), at(gc - 0.1, gc + 0.09, '#1f4fa8')];
  if (lv === 'ambulance') return [at(b - 0.3, b - 0.1, '#d02a2a'), at(b - 0.36, b - 0.33, '#d02a2a')];
  if (lv === 'taxi') return [at(b - 0.2, b - 0.07, '#f1f1ee', 1, S.k0 - h - 0.55, S.k3 - h + 0.25), at(gc - 0.1, gc + 0.1, '#17181a')];
  if (lv === 'fire') return [at(1.0, 1.16, '#f1f1ee'), at(0.5, 0.68, '#f1f1ee', 2)];
  if (lv === 'bus') return [at(0.5, 0.62, '#f1f1ee')];
  if (lv === 'deliv') return [at(b - 0.15, b - 0.02, '#E06A1A'), at(gc + 0.3, gc + 0.38, '#E06A1A')];
  if (lv === 'svc') return [at(gc + 0.3, gc + 0.46, '#f5c400', 2), at(b - 0.09, b - 0.02, '#f5c400')];
  if (lv === 'maint') return [at(b - 0.31, b - 0.21, '#f4f6f8'), at(b - 0.38, b - 0.34, '#f4f6f8')];
  if (lv === 'turbo') return [at(gc - 0.1, info.kind === 'truck' ? gc + 0.34 : gc + 0.2, '#15171b'), at(b - 0.13, b - 0.03, '#15171b'), at(b - 0.17, b - 0.15, '#f1f1ee')];
  return [];
}
// כיתוב על הדלתות / הצד — תא באטלס הלוחיות, ברשת הפנסים (בלי חומר ובלי קריאת ציור)
function decals(S, info, B, sf, coarse) {
  const dm = info.d, b = dm.belt, lv = info.livery, L = S.L, fd = frontDoor(S, info);
  const put = (name, dc, y0, w, h) => {
    for (const sx of [-1, 1]) patch(B.lights, (u, v) => sf.S(dc + (u - 0.5) * w, y0 + v * h, sx), coarse ? 2 : 8, coarse ? 1 : 2, coarse ? 0.012 : 0.005, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, [sx, 0, 0], (u, v) => decalUV(name, sx > 0 ? 1 - u : u, v));
  };
  const mid = fd ? (fd[0] + fd[1]) / 2 : 1;
  if (lv === 'police') put('police', mid + 0.35, b - 0.33, 0.78, 0.19);
  if (lv === 'ambulance') put('ambulance', L * 0.62, b - 0.3, 0.84, 0.2);
  if (lv === 'taxi') put('taxi', mid + 0.1, b - 0.45, 0.56, 0.15);
  if (lv === 'deliv') put('deliv', L * 0.62, b - 0.4, 0.9, 0.2);
  if (lv === 'svc') put('svc', L * 0.62, b - 0.36, 0.9, 0.2);
  if (lv === 'turbo' && info.kind === 'car') {
    if (info.id === 'turbo_pickup') put('turbo', mid + 0.05, b - 0.62, 0.82, 0.41);
    else if (info.id === 'turbo_bus') put('turbo', L * 0.6, dm.gc + 0.22, 1.16, b - dm.gc - 0.4);
    else if (info.id === 'turbo_taxi') { put('turbo', mid + 0.1, b - 0.6, 0.76, 0.38); put('taxi', (fd[1] + S.dB - S.ra) / 2 + 0.1, b - 0.46, 0.5, 0.13); }
    else if (info.id === 'turbo_ambulance') put('turbo', L * 0.57, b - 0.36, 1.5, 0.75);
    else put('turbo', L * 0.64, b - 0.42, 1.9, 0.95);
  }
  if (lv === 'maint') put('maint', mid + 0.1, b - 0.55, 0.62, 0.15);
}

// r4-gfx: שפת הקשת — פרופיל שלם סביב הגלגל: קיפול פנימה אל בית הגלגל, קצה בולט ומשטח שיורד אל הפח. בצבע הרכב (רוב
// הדגמים) או חיפוי פלסטיק רחב (רכבי שטח). הגובה על הפח נדגם מחוץ לקשת, ולכן אין חורים ושברים בשפה.
function archLips(S, info, B, sf) {
  const clad = new Set(info.ds.feat || []).has('cladding');
  const w = clad ? 0.07 : 0.026, out = clad ? 0.02 : 0.009, ra = S.ra, bot = S.gc + 0.035, st = Math.max(0.02, S.r - bot);
  const a = clad ? { c: lin('#1a1c1f'), mr: [0, 0.72] } : paint;
  const arc = Math.PI * ra, len = arc + 2 * st, nu = clad ? 20 : 16;
  for (const da of [S.dA, S.dB]) for (const sx of [-1, 1]) {
    // u → נקודה וכיוון החוצה (d, y): ישר למטה — חצי עיגול — ישר למטה
    const at = (u, off) => {
      const q = u * len;
      if (q < st) return [da - ra - off, bot + q];
      if (q > st + arc) return [da + ra + off, bot + (len - q)];
      const th = ((q - st) / arc) * Math.PI;
      return [da - Math.cos(th) * (ra + off), S.r + Math.sin(th) * (ra + off)];
    };
    const X = (u) => { const [d, y] = at(u, w + 0.012); return sf.S(d, Math.min(y, S.ySh(d) - 0.015), sx)[0] * sx; };
    patch(clad ? B.detail : B.shell, (u, v) => {
      const k = Math.round(v * 2), x = X(u);
      const [d, y] = at(u, k === 2 ? w : -0.006);
      return [sx * (k === 0 ? x - 0.08 : k === 1 ? x + out : x + 0.0015), y, d - S.L / 2];
    }, nu, 2, 0, a, [sx, 0, 0]);
  }
}

// ---------- פסי צבע וחיפוי: מדבקות על הצד, מפוצלות סביב הקשתות (coarse — לרמות הפירוט הנמוכות) ----------
function liveries(S, info, B, sf, coarse) {
  const dm = info.d, feat = new Set(info.ds.feat || []), L = S.L, belt = dm.belt, SD = sf.S;
  const sideSpans = (y0, y1, d0 = S.zfL * 0.85 + 0.04, d1 = L - S.zrL * 0.85 - 0.04) => {
    // הקטעים לאורך הצד שבהם קיים משטח בכל הגובה [y0, y1] (בלי חורי הקשתות)
    const cut = [];
    for (const da of [S.dA, S.dB]) {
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
    const dc = (S.k1 + L) / 2 + 0.2, y0 = belt + 0.2, s2 = 0.62;
    for (const sx of [-1, 1]) {
      const at = (u, v, e = 0) => SD(dc + (u - 0.5) * (s2 + e), y0 + v * (s2 * 0.82 + e) - e / 2, sx);
      patch(B.shell, (u, v) => at(u, v), coarse ? 1 : 3, coarse ? 1 : 3, coarse ? 0.006 : 0.003, fixed('#c8913f'), [sx, 0, 0]);
      if (!coarse) {
        patch(B.shell, (u, v) => at(0.5 + (u - 0.5) * 0.14, v), 1, 3, 0.0045, fixed('#8a5a26'), [sx, 0, 0]);
        patch(B.shell, (u, v) => at(u, 0.62 + (v - 0.5) * 0.14), 3, 1, 0.0047, fixed('#8a5a26'), [sx, 0, 0]);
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
  const n = level === 1 ? 3 : 2;
  // אותה תוכנית פנסים כמו ב-L0 (lamps.js) — הפנסים באותם מקומות בכל המרחקים
  const LP = lampPlan(S, info, sf), HP = LP.head, TP = LP.tail;
  const hy1 = HP.yt, hy0 = HP.yb;
  const ty1 = TP ? TP.yt : 0, ty0 = TP ? TP.yb : 0;
  for (const sx of [-1, 1]) {
    if (HP.round) for (const [x, cy, r] of HP.round) patch(B.lights, (u, v) => F(sx * (x + (u - 0.5) * 1.7 * r), cy + (v - 0.5) * 1.7 * r), 1, 1, 0.008, { ...L_DRL, mr: [0.4, 0.1] }, FW);
    else patch(B.lights, (u, v) => F(sx * lerp(HP.x0, HP.x1, u), headShape(HP, u, v)), n, 1, 0.012, L_HEAD, FW, (u, v) => [u, v]);
    if (!info.cabOnly) {
      if (TP.round) for (const [x, cy, r] of TP.round) patch(B.lights, (u, v) => R(sx * (x + (u - 0.5) * 1.7 * r), cy + (v - 0.5) * 1.7 * r), 1, 1, 0.008, L_TAIL, RW);
      else patch(B.lights, (u, v) => R(sx * lerp(TP.x0, TP.x1, u), tailShape(TP, u, v)), n, 1, 0.012, L_TAIL, RW, (u, v) => [u, v]);
    }
    if (level === 1 && !info.cabOnly && info.kind !== 'bus') {
      const md = S.k0 + Math.min(0.2, (S.k1 - S.k0) * 0.22), p = [sx * S.section(md).hw, dm.belt + 0.04, md - L / 2];
      B.shell.box(p[0] + sx * 0.1, p[1] + 0.05, p[2] + 0.05, 0.18, 0.1, 0.08, paint);
    }
  }
  if (level === 1) {
    // גריל ופתח תחתון כהים, לוחיות
    const GP = LP.grille;
    const gy1 = GP.w ? GP.y1 : hy0 - 0.02, gy0 = GP.w ? GP.y0 : Math.max(dm.gc + 0.18, gy1 - (big ? 0.35 : 0.14)), gw = GP.w || W * 0.18;
    if (GP.s !== 'none') patch(B.shell, (u, v) => F((u - 0.5) * 2 * gw, lerp(gy0, gy1, v)), 3, 1, 0.006, fixed('#0b0c0e'), FW);
    const py = LP.plateF != null ? LP.plateF : Math.max(dm.gc + 0.2, Math.min(gy0, hy0) - 0.14);
    patch(B.lights, (u, v) => F((u - 0.5) * 0.52, py + v * 0.11), 1, 1, 0.01, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateF }, FW, (u, v) => [1 - u, v]);
    if (!info.cabOnly) { const ry = LP.plateR; patch(B.lights, (u, v) => R((u - 0.5) * 0.52, ry + v * 0.11), 1, 1, 0.01, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR }, RW, (u, v) => [u, v]); }
  }
}
// שלטי טורבו על התיבה של המשאית (צדדים ואחור) / על דלתות הגרר — באטלס הלוחיות
export function truckSigns(info, B, level) {
  if (info.livery !== 'turbo') return;
  const dm = info.d, L = dm.L, feat = new Set(info.ds.feat || []), at = { c: [1, 1, 1], mr: [0, 0.4], g: 10 };
  const z0 = dm.hood + dm.ws + dm.roof + 0.1 - L / 2 + 0.08, z1 = L / 2 - 0.02;
  const side = (name, zc, y0, w, h, x) => { for (const sx of [-1, 1]) patch(B.lights, (u, v) => [sx * x, y0 + v * h, zc + (u - 0.5) * w], 1, 1, 0.001, at, [sx, 0, 0], (u, v) => decalUV(name, sx > 0 ? 1 - u : u, v)); };
  if (feat.has('cargoBox')) {
    const top = dm.box || 3.2, bot = dm.gc + 0.62, h = Math.min((top - bot) * 0.8, (z1 - z0) * 0.46), w = h * 2, yc = (top + bot) / 2 - h / 2;
    side('turbo', (z0 + z1) / 2, yc, w, h, dm.W / 2 + 0.03);
    patch(B.lights, (u, v) => [(u - 0.5) * dm.W * 0.84, yc + h * 0.1 + v * dm.W * 0.42, z1 + 0.05], 1, 1, 0.001, at, [0, 0, 1], (u, v) => decalUV('turboRear', u, v));
  } else {
    // גרר: שלט על מגן הראש שמאחורי הקבינה, משני הצדדים של המשטח
    side('turbo', (z0 + z1) / 2, dm.gc + 0.45, 1.0, 0.5, dm.W / 2 + 0.012);
  }
  void level;
}
// ---------- משאיות: שלדה, תיבה / משטח / סולם, פנסים אחוריים ----------
export function truckBack(S, info, B, glows) {
  const dm = info.d, feat = new Set(info.ds.feat || []), L = dm.L, W = dm.W;
  const cabL = dm.hood + dm.ws + dm.roof + 0.1;
  const z0 = cabL - L / 2 + 0.08, z1 = L / 2 - 0.02;
  const frameY = dm.gc + 0.45;
  for (const sx of [-1, 1]) B.detail.box(sx * W * 0.3, frameY, (z0 + z1) / 2, 0.12, 0.22, z1 - z0, A.black);
  B.detail.box(0, frameY - 0.05, z1 - 0.1, W * 0.92, 0.18, 0.14, A.trim);
  const r = dm.wd / 2;
  const tailLight = (y) => {
    for (const sx of [-1, 1]) {
      B.lights.box(sx * W * 0.4, y, z1 + 0.01, 0.2, 0.09, 0.03, L_TAIL);
      B.lights.box(sx * W * 0.4 - sx * 0.14, y, z1 + 0.01, 0.07, 0.09, 0.03, L_REV);
      B.lights.box(sx * W * 0.4 + sx * 0.1, y, z1 + 0.012, 0.05, 0.09, 0.03, amberL(sx));
      glows.push({ p: [sx * W * 0.4, y, z1 + 0.06], n: [0, 0, 1], size: 0.5, g: LG.tail, col: LIGHT_COLORS[1] });
    }
    B.lights.box(0, y - 0.02, z1 + 0.015, 0.52, 0.11, 0.01, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR });
  };
  if (feat.has('cargoBox') || feat.has('ladder') || feat.has('shutters')) {
    const bh = (dm.box || 3.2) - (dm.gc + 0.62);
    const by = dm.gc + 0.62 + bh / 2;
    const isFire = feat.has('ladder') || feat.has('shutters');
    const boxA = isFire ? paint : fixed('#eef0f1');
    B.shell.rbox(0, by, (z0 + z1) / 2, W, bh, z1 - z0, 0.05, boxA, 2);
    if (!isFire) {
      const band = info.livery === 'ambulance' ? fixed('#d02a2a') : paint; // אמבולנס עם תיבה: פס אדום
      patch(B.shell, (u, v) => [W / 2 + 0.004, dm.gc + 1.1 + v * 0.35, z0 + 0.2 + (z1 - z0 - 0.4) * u], 6, 1, 0, band, [1, 0, 0]);
      patch(B.shell, (u, v) => [-W / 2 - 0.004, dm.gc + 1.1 + v * 0.35, z0 + 0.2 + (z1 - z0 - 0.4) * u], 6, 1, 0, band, [-1, 0, 0]);
      B.detail.box(0, by, z1 + 0.003, 0.02, bh * 0.94, 0.01, A.black);
      for (const sx of [-0.5, 0.5]) B.detail.box(sx * W * 0.5, by, z1 + 0.006, 0.04, bh * 0.85, 0.015, A.steel);
      // מסילות ותפרים על הדופן
      for (const sx of [-1, 1]) for (let k = 1; k < 6; k++) B.detail.box(sx * (W / 2 + 0.003), by, z0 + (z1 - z0) * (k / 6), 0.006, bh * 0.96, 0.025, A.metalD);
    } else {
      for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
        const zc = z0 + 0.5 + k * ((z1 - z0 - 1) / 3.5);
        B.detail.box(sx * (W / 2 + 0.004), by - 0.1, zc + 0.6, 0.01, bh * 0.7, 1.15, { c: lin('#c9ced3'), mr: [0.8, 0.35] });
        for (let q = 0; q < 6; q++) B.detail.box(sx * (W / 2 + 0.008), by - 0.1 - bh * 0.3 + q * bh * 0.12, zc + 0.6, 0.006, 0.012, 1.1, A.metalD);
      }
      if (feat.has('ladder')) {
        const ly = dm.box + 0.18;
        for (const sx of [-1, 1]) B.detail.box(sx * 0.42, ly, (z0 + z1) / 2 - 0.6, 0.07, 0.12, z1 - z0 + 1.6, A.silver);
        for (let k = 0; k < 18; k++) B.detail.box(0, ly, z0 - 1.3 + k * ((z1 - z0 + 1.6) / 17), 0.84, 0.03, 0.035, A.silver);
        B.detail.cyl(0, dm.box + 0.08, z1 - 1.2, 0.18, 0.18, 0.3, 'y', A.metalD, 12);
      } else {
        // כבאית מים: תותח מים על הגג, מעקה גג, סולם קטן מאחור וגלגלת זרנוק
        const ty = dm.box + 0.02;
        for (const sx of [-1, 1]) B.detail.box(sx * (W / 2 - 0.08), ty + 0.12, (z0 + z1) / 2, 0.04, 0.04, z1 - z0 - 0.3, A.silver);
        B.detail.cyl(0, ty + 0.1, z0 + 1.0, 0.16, 0.2, 0.2, 'y', A.metalD, 12);
        const m = new THREE.Matrix4().makeRotationX(-Math.PI / 2 + 0.35).setPosition(0, ty + 0.32, z0 + 0.82);
        B.detail.addGeom(new THREE.CylinderGeometry(0.035, 0.06, 0.62, 10), m, { c: lin('#c9ced3'), mr: [0.9, 0.3] });
        for (let k = 0; k < 7; k++) B.detail.box(W * 0.3, dm.gc + 0.9 + k * 0.3, z1 + 0.05, 0.4, 0.025, 0.03, A.silver);
        for (const sx of [-1, 1]) B.detail.box(W * 0.3 + sx * 0.2, dm.gc + 1.8, z1 + 0.05, 0.03, 1.95, 0.03, A.silver);
        B.detail.cyl(-W * 0.22, dm.gc + 1.5, z1 + 0.12, 0.32, 0.32, 0.22, 'z', { c: lin('#d02a2a'), mr: [0.3, 0.5] }, 14);
        B.detail.cyl(-W * 0.22, dm.gc + 1.5, z1 + 0.24, 0.12, 0.12, 0.03, 'z', A.silver, 12);
      }
      B.detail.box(0, dm.gc + 0.75, z1 + 0.15, W * 0.9, 0.1, 0.25, A.steel);
    }
    tailLight(dm.gc + 0.85);
  }
  if (feat.has('dropside')) {
    // משאית קלה עם דפנות נפתחות: רצפת עץ, דפנות אלומיניום עם עמודים, מגן ראש מאחורי הקבינה, ומטען
    const fy = dm.gc + 0.98, zm = (z0 + z1) / 2, len = z1 - z0;
    B.detail.box(0, fy - 0.07, zm, W * 0.98, 0.12, len, A.metalD);
    B.detail.box(0, fy, zm, W * 0.96, 0.025, len - 0.04, { c: C.wood, mr: [0, 0.8] });
    for (let k = 1; k < 10; k++) B.detail.box((k / 10 - 0.5) * W * 0.96, fy + 0.014, zm, 0.012, 0.004, len - 0.06, { c: C.woodD, mr: [0, 0.85] });
    const sh = 0.45, al = { c: lin('#c5cbd1'), mr: [0.85, 0.32] };
    for (const sx of [-1, 1]) {
      B.detail.box(sx * (W / 2 - 0.015), fy + sh / 2, zm, 0.03, sh, len, al);
      for (let k = 0; k <= 4; k++) B.detail.box(sx * (W / 2 + 0.002), fy + sh / 2, z0 + 0.03 + (len - 0.06) * (k / 4), 0.035, sh + 0.02, 0.06, A.steel);
      for (const yy of [0.15, 0.3]) B.detail.box(sx * (W / 2 + 0.004), fy + yy, zm, 0.006, 0.012, len - 0.1, A.metalD);
    }
    B.detail.box(0, fy + sh / 2, z1 - 0.015, W * 0.98, sh, 0.03, al);
    B.detail.box(0, fy + 0.6, z0 + 0.03, W * 0.98, 1.2, 0.05, al);
    for (let k = 1; k < 6; k++) B.detail.box((k / 6 - 0.5) * W * 0.98, fy + 0.6, z0 + 0.06, 0.03, 1.2, 0.02, A.steel);
    const crates = [[-0.55, 0.6, 0.7, 0.55, 0.7, C.wood], [0.4, 0.75, 0.8, 0.5, 0.9, C.woodD], [-0.3, 1.9, 0.9, 0.35, 0.6, C.sack], [0.45, 2.1, 0.6, 0.6, 0.6, lin('#3f6fa8')], [-0.5, 3.1, 0.55, 0.42, 0.55, C.wood]];
    for (const [x, dd, sx2, sy, sz, c] of crates) if (dd + sz / 2 < len - 0.2) B.detail.rbox(x, fy + sy / 2 + 0.02, z0 + dd, sx2, sy, sz, 0.03, { c, mr: [0, 0.85] }, 1);
    tailLight(dm.gc + 0.75);
  }
  if (feat.has('flatdeck')) {
    const fy = dm.gc + 0.95;
    B.shell.rbox(0, fy, (z0 + z1) / 2 + 0.2, W * 0.98, 0.12, z1 - z0 - 0.3, 0.03, paint, 1);
    B.detail.box(0, fy + 0.065, (z0 + z1) / 2 + 0.2, W * 0.9, 0.012, z1 - z0 - 0.4, A.steel);
    for (let k = 0; k < 10; k++) B.detail.box(0, fy + 0.075, z0 + 0.5 + k * 0.45, W * 0.9, 0.01, 0.03, A.metalD);
    B.detail.box(0, fy + 0.6, z0 + 0.15, W * 0.9, 1.1, 0.12, A.black);
    B.detail.box(0, dm.gc + 0.55, z1 + 0.1, 0.18, 0.18, 0.5, A.metalD);
    B.detail.box(0, dm.gc + 0.42, z1 + 0.35, 1.2, 0.1, 0.12, A.black);
    tailLight(dm.gc + 0.75);
  }
  if (feat.has('boom')) {
    // גרר כבד: מנוף מאחורי הקבינה — עמוד, זרוע משופעת לאחור מעל המשטח (גבוה מגג הרכב הנגרר), בוכנה הידראולית, כבל ווו;
    // ומאחור — זרוע הרמה לגלגלים (wheel-lift) מקופלת מתחת לזנב
    const fy = dm.gc + 0.95, zb = z0 + 0.45, colH = 1.75;
    const top = [0, fy + colH, zb], tip = [0, fy + 2.45, zb + 3.6];
    B.shell.rbox(0, fy + colH / 2, zb, 0.42, colH, 0.42, 0.04, paint, 2);
    B.detail.box(0, fy + 0.12, zb, 0.9, 0.24, 0.7, A.metalD);
    const len = Math.hypot(tip[1] - top[1], tip[2] - top[2]), ang = Math.atan2(tip[1] - top[1], tip[2] - top[2]);
    B.shell.box(0, (top[1] + tip[1]) / 2, (top[2] + tip[2]) / 2, 0.3, 0.32, len, paint, 0, -ang);
    B.detail.box(0, (top[1] + tip[1]) / 2 - 0.02, (top[2] + tip[2]) / 2 + 0.6, 0.22, 0.24, len * 0.55, A.steel, 0, -ang);
    // בוכנה: מבסיס העמוד אל אמצע הזרוע
    const pb = [0, fy + 0.5, zb + 0.35], pm = [0, top[1] + (tip[1] - top[1]) * 0.45 - 0.14, top[2] + (tip[2] - top[2]) * 0.45];
    const pl = Math.hypot(pm[1] - pb[1], pm[2] - pb[2]), pa = Math.atan2(pm[2] - pb[2], pm[1] - pb[1]);
    const mm = new THREE.Matrix4().makeRotationX(pa).setPosition(0, (pb[1] + pm[1]) / 2, (pb[2] + pm[2]) / 2);
    B.detail.addGeom(new THREE.CylinderGeometry(0.06, 0.08, pl, 10), mm, A.chrome);
    // גלגלת, כבל ווו
    B.detail.cyl(0, tip[1] - 0.05, tip[2] + 0.12, 0.13, 0.13, 0.16, 'x', A.metalD, 12);
    const hookY = fy + 1.25;
    B.detail.box(0, (tip[1] + hookY) / 2, tip[2] + 0.22, 0.02, tip[1] - hookY, 0.02, A.black);
    B.detail.rbox(0, hookY - 0.08, tip[2] + 0.22, 0.12, 0.16, 0.08, 0.03, { c: lin('#e0b020'), mr: [0.3, 0.4] }, 1);
    B.detail.cyl(0, hookY - 0.2, tip[2] + 0.22, 0.06, 0.06, 0.03, 'x', A.steel, 10);
    // מתלים (outriggers) בצדדים, מאחורי הקבינה
    for (const sx of [-1, 1]) {
      B.detail.box(sx * (W / 2 + 0.02), dm.gc + 0.45, zb, 0.16, 0.12, 0.16, A.metalD);
      B.detail.box(sx * (W / 2 + 0.02), dm.gc + 0.18, zb, 0.06, 0.4, 0.06, A.steel);
      B.detail.box(sx * (W / 2 + 0.02), dm.gc + 0.0, zb, 0.25, 0.03, 0.25, A.black);
    }
    // זרוע ההרמה לגלגלים, מקופלת מאחור
    B.detail.box(0, dm.gc + 0.35, z1 + 0.22, 0.24, 0.16, 0.5, { c: lin('#e0b020'), mr: [0.3, 0.45] });
    B.detail.box(0, dm.gc + 0.3, z1 + 0.5, 1.5, 0.1, 0.14, A.black);
    for (const sx of [-1, 1]) B.detail.box(sx * 0.62, dm.gc + 0.36, z1 + 0.5, 0.08, 0.12, 0.34, A.black);
  }
  const zr = S.dB - L / 2;
  for (const sx of [-1, 1]) B.detail.box(sx * (W / 2 - 0.15), r * 2 + 0.06, zr, 0.34, 0.04, r * 2.5, A.black);
}
export function truckBackLod(info, B, glows, level) {
  const dm = info.d, feat = new Set(info.ds.feat || []);
  const cabL = dm.hood + dm.ws + dm.roof + 0.1;
  const z0 = cabL - dm.L / 2 + 0.08, z1 = dm.L / 2 - 0.02;
  if (feat.has('flatdeck')) B.shell.box(0, dm.gc + 0.95, (z0 + z1) / 2, dm.W, 0.14, z1 - z0, paint);
  else if (feat.has('dropside')) {
    const fy = dm.gc + 0.98, zm = (z0 + z1) / 2, len = z1 - z0, al = fixed('#c5cbd1');
    B.shell.box(0, fy - 0.04, zm, dm.W, 0.1, len, fixed('#8a6a45'));
    for (const sx of [-1, 1]) B.shell.box(sx * (dm.W / 2 - 0.015), fy + 0.22, zm, 0.03, 0.45, len, al);
    B.shell.box(0, fy + 0.22, z1 - 0.015, dm.W, 0.45, 0.03, al);
    B.shell.box(0, fy + 0.6, z0 + 0.03, dm.W, 1.2, 0.05, al);
  } else {
    const bh = (dm.box || 3.2) - (dm.gc + 0.62);
    B.shell.box(0, dm.gc + 0.62 + bh / 2, (z0 + z1) / 2, dm.W, bh, z1 - z0, feat.has('ladder') || feat.has('shutters') ? paint : fixed('#eef0f1'));
  }
  if (feat.has('boom')) {
    // גרר כבד (רחוק): עמוד וזרוע המנוף
    const fy = dm.gc + 0.95, zb = z0 + 0.45;
    B.shell.box(0, fy + 0.87, zb, 0.42, 1.75, 0.42, paint);
    B.shell.box(0, fy + 2.1, zb + 1.8, 0.3, 0.32, 3.67, paint, 0, -Math.atan2(0.7, 3.6));
  }
  B.shell.box(0, dm.gc + 0.45, (z0 + z1) / 2, dm.W * 0.7, 0.22, z1 - z0, fixed('#0d0f11'));
  for (const sx of [-1, 1]) B.lights.box(sx * dm.W * 0.4, dm.gc + 0.85, z1 + 0.01, 0.2, 0.09, 0.03, L_TAIL);
  void level; void glows;
}
