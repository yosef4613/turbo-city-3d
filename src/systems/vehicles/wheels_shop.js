// החישוקים של המוסך (r9-mygarage): 19 דגמים חדשים מעל 8 הישנים, גימורים נוספים, גודל (קטן / רגיל / גדול / ענק) וצבע קליפר.
// הסגנון: "c:<חישוק>:<גימור>:<הסגנון של המפעל>:<רמת הצמיגים>:<גודל>". חישוק וגימור ישנים בגודל רגיל — בדיוק כמו קודם (mesh_wheel.js).
// הצמיג נשאר של הדגם עצמו (כביש, ספורט, שטח): נלקח מהגלגל של mesh_wheel ונמתח אל קוטר החישוק. כאן נבנים רק השפה, הקערה, החישורים, הטבור והבלם.
// חישוק חדש = שורה ב-RIMS: n — כמה חישורים (אף פעם לא 4: בלי צורה של צלב), parts — הצורה של חישור אחד, [t לאורך 0–1, הצידה, חצי רוחב] ביחידות של רדיוס החישוק.
import { buildWheel as stockWheel, calipers as stockCalipers } from './mesh_wheel.js';
import { GeoBuilder, lin } from './geo.js';

const TAU = Math.PI * 2, M = (hex, metal, rough) => ({ c: lin(hex), mr: [metal, rough] }), sh = (m, k) => (k === 1 ? m : { c: m.c.map((v) => v * k), mr: m.mr });
const DARK = M('#33363a', 0.45, 0.5), BACK = M('#0b0c0d', 0.1, 0.8), DISC = M('#6f757b', 0.9, 0.36), HOLE = M('#050506', 0, 0.7), NUT = M('#cfd4d9', 1, 0.2), CAP = M('#141619', 0.3, 0.3), MACH = M('#e2e6ea', 0.85, 0.27);
const OLD = new Set(['five', 'mesh', 'ten', 'turbine', 'steel', 'star', 'seven', 'disc']), OLD_FIN = new Set(['silver', 'black', 'graphite', 'bronze', 'gold', 'white']);
// face — הפנים, side — הדפנות, bev — הקצה המכורסם, lip — השפה
const fin = (f, s, b, l, m = 0.75, r = 0.32) => ({ face: M(f, m, r), side: M(s, Math.min(m, 0.6), 0.42), bev: M(b, Math.max(m, 0.7), 0.28), lip: M(l, Math.max(m, 0.7), 0.28) });
const FINISH = {
  silver: fin('#cdd2d7', '#7c8187', '#e2e6ea', '#e2e6ea', 0.72, 0.3), black: fin('#1b1d20', '#0c0d0f', '#4a4f56', '#24272b', 0.35, 0.26), graphite: fin('#5d646c', '#23262a', '#a2a9b1', '#878e96'),
  bronze: fin('#8a5a2c', '#3d2612', '#c08a4c', '#a06a34'), gold: fin('#d3a02c', '#5e4310', '#f3d27a', '#e2e6ea', 0.8, 0.27), white: { face: M('#eeeeea', 0.05, 0.32), side: M('#8f9296', 0.05, 0.45), bev: M('#ffffff', 0.05, 0.3), lip: M('#eeeeea', 0.05, 0.32) },
  chrome: fin('#eef2f5', '#8d949b', '#ffffff', '#f4f7f9', 0.97, 0.09), red: { ...fin('#b8181d', '#4d0a0c', '#e8555a', '#e2e6ea', 0.35, 0.26), lip: MACH }, blue: { ...fin('#1c56b0', '#0b2147', '#5b93e6', '#e2e6ea', 0.4, 0.26), lip: MACH }, yellow: { ...fin('#f2b705', '#6b5003', '#ffe07a', '#24272b', 0.1, 0.3), lip: M('#24272b', 0.45, 0.28) },
};
export const CALIPERS = { red: '#c4161c', yellow: '#f2b705', orange: '#ff5a12', blue: '#1c56b0', green: '#2f8f4e', black: '#17191c', silver: '#b9bec4' };

const two = (...p) => [p, p.map(([t, o, w]) => [t, -o, w])]; // אותו חישור ובבואה שלו
const RIMS = {
  blade: { n: 5, hub: 0.25, dep: 0.1, pw: 1.8, th: 0.03, bw: 0.012, parts: [[[0, 0, 0.1], [0.5, 0.02, 0.17], [1, 0.07, 0.31]]] },
  split: { n: 5, hub: 0.27, dep: 0.27, pw: 1.4, th: 0.036, parts: two([0, 0.075, 0.055], [0.5, 0.12, 0.052], [1, 0.19, 0.075]) },
  vee: { n: 7, hub: 0.24, dep: 0.24, pw: 1.4, th: 0.034, parts: two([0, 0.03, 0.045], [1, 0.25, 0.05]) },
  spider: { n: 18, hub: 0.24, dep: 0.2, pw: 1.7, th: 0.028, parts: [[[0, 0, 0.017], [0.5, 0, 0.02], [1, 0, 0.032]]] },
  bolt: { n: 7, hub: 0.28, dep: 0.16, pw: 1.4, th: 0.034, bw: 0.008, parts: [[[0, 0.02, 0.085], [0.44, 0.12, 0.075], [0.5, -0.07, 0.085], [1, 0.05, 0.09]]] },
  honey: { n: 9, hub: 0.26, dep: 0.16, pw: 1.3, th: 0.026, parts: [[[0, 0, 0.026], [0.3, 0, 0.026]], ...two([0.3, 0, 0.026], [0.55, 0.16, 0.026], [0.78, 0.16, 0.026], [1, 0.02, 0.03])] },
  petal: { n: 6, hub: 0.27, dep: 0.22, pw: 1.4, th: 0.034, parts: two([0, 0.03, 0.035], [0.35, 0.16, 0.035], [0.72, 0.27, 0.035], [1, 0.13, 0.05]) },
  dish: { n: 5, hub: 0.24, dep: 0.34, pw: 1, th: 0.04, inner: 0.74, bw: 0.012, parts: [[[0, 0, 0.13], [1, 0, 0.16]]] },
  wire: { n: 16, hub: 0.17, dep: -0.06, pw: 0.8, th: 0.008, flat: true, cap: 0.13, parts: two([0, 0.1, 0.008], [1, -0.12, 0.008]) },
  shield: { n: 7, hub: 0.3, dep: 0.03, pw: 1, th: 0.02, disc: 0.9, parts: [[[0, 0, 0.12], [0.55, 0.05, 0.27], [1, 0.12, 0.345]]] },
  rally: { n: 8, hub: 0.44, dep: 0.07, pw: 1, th: 0.05, bw: 0.01, parts: [[[0, 0, 0.12], [1, 0, 0.17]]] },
  armor: { n: 6, hub: 0.36, dep: 0.13, pw: 1, th: 0.05, bw: 0.014, lock: 18, parts: [[[0, 0, 0.16], [0.45, 0, 0.11], [1, 0, 0.24]]] },
  saw: { n: 9, hub: 0.27, dep: 0.18, pw: 1.4, th: 0.032, parts: [[[0, -0.02, 0.05], [0.4, 0.1, 0.058], [0.75, 0.29, 0.085], [1, 0.52, 0.12]]] },
  turbo: { n: 5, hub: 0.29, dep: 0.24, pw: 1.4, th: 0.038, ring: '#f2b705', parts: [[[0, 0, 0.14], [0.45, 0, 0.09]], ...two([0.38, 0.03, 0.055], [1, 0.27, 0.075])] },
  royal: { n: 10, hub: 0.26, dep: 0.14, pw: 1.3, th: 0.028, band: 0.6, parts: two([0, 0.03, 0.02], [0.6, 0.05, 0.022], [1, 0.14, 0.026]) },
  fork: { n: 5, hub: 0.27, dep: 0.25, pw: 1.4, th: 0.036, parts: [[[0, 0, 0.1], [0.42, 0, 0.07]], [[0.36, 0, 0.04], [1, 0, 0.045]], ...two([0.36, 0.02, 0.04], [0.68, 0.2, 0.04], [1, 0.3, 0.05])] },
  gear: { n: 12, hub: 0.6, dep: 0.1, pw: 1, th: 0.04, bw: 0.008, dimple: 6, parts: [[[0, 0, 0.1], [0.45, 0, 0.1], [0.5, 0, 0.062], [1, 0, 0.075]]] },
  steelie: { n: 0, plate: 12, hub: 0.3, dep: 0.16, parts: [] },
  // נפתחים מהישגים (data/economy/tuning.json · goal)
  champ: { n: 7, hub: 0.27, dep: 0.29, pw: 1.3, th: 0.038, ring: '#d3a02c', nut: '#f3d27a', parts: [[[0, 0, 0.09], [0.5, 0, 0.06]], ...two([0.42, 0.02, 0.045], [1, 0.2, 0.05])] },
  comet: { n: 11, hub: 0.25, dep: 0.2, pw: 1.4, th: 0.03, parts: [[[0, 0, 0.035], [0.35, 0.07, 0.04], [0.7, 0.24, 0.05], [1, 0.46, 0.055]], [[0.55, 0.0, 0.02], [0.8, 0.09, 0.03], [1, 0.2, 0.035]]] },
  crown: { n: 9, hub: 0.3, dep: 0.2, pw: 1.2, th: 0.034, band: 0.5, ring: '#d3a02c', parts: [[[0, 0, 0.05], [0.5, 0, 0.05]], ...two([0.5, 0, 0.05], [1, 0.17, 0.035]), [[0.5, 0, 0.045], [0.84, 0, 0.012]]] },
  eagle: { n: 6, hub: 0.27, dep: 0.22, pw: 1.4, th: 0.036, bw: 0.008, parts: [[[0, 0, 0.1], [0.4, 0.03, 0.07], [0.7, 0.14, 0.08], [1, 0.34, 0.05]], [[0.42, -0.02, 0.05], [0.7, -0.1, 0.055], [1, -0.16, 0.035]]] },
};
export const SHOP_RIMS = [...OLD, ...Object.keys(RIMS)];
export const RIM_FINISH = Object.keys(FINISH);
export const RIM_SIZE = { s: 0.93, l: 1.075, x: 1.14 }; // קוטר החישוק מול הרגיל; הצמיג נשאר באותו רדיוס חיצוני

// ---------- כלים ----------
const P3 = (x, rho, a) => [x, rho * Math.cos(a), rho * Math.sin(a)], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
function tri(B, P, N, A) { const c = cross(sub(P[1], P[0]), sub(P[2], P[0])); if (Math.hypot(...c) < 1e-8) return; const n = [0, 1, 2].map((i) => N[0][i] + N[1][i] + N[2][i]), o = c[0] * n[0] + c[1] * n[1] + c[2] * n[2] >= 0 ? [0, 1, 2] : [0, 2, 1]; for (const j of o) B.vert(...P[j], ...N[j], A[j]); }
function quad(B, P, N, A) { tri(B, [P[0], P[1], P[2]], [N[0], N[1], N[2]], [A[0], A[1], A[2]]); tri(B, [P[0], P[2], P[3]], [N[0], N[2], N[3]], [A[0], A[2], A[3]]); }
function flat(B, P, A, hint) { let n = norm(cross(sub(P[1], P[0]), sub(P[2], P[0]))); if (n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0) n = n.map((v) => -v); quad(B, P, [n, n, n, n], Array.isArray(A) ? A : [A, A, A, A]); }
/** גוף סיבוב: prof — [[ρ, x], …] מבחוץ פנימה; mats — חומר לכל רצועה, או [התחלה, סוף] */
function lathe(B, prof, seg, mats) {
  for (let i = 0; i < prof.length - 1; i++) {
    const [r0, x0] = prof[i], [r1, x1] = prof[i + 1], l = Math.hypot(r1 - r0, x1 - x0) || 1, nr = (x1 - x0) / l, nx = -(r1 - r0) / l, m = Array.isArray(mats[i]) ? mats[i] : [mats[i], mats[i]];
    for (let k = 0; k < seg; k++) { const a = (k / seg) * TAU, b = ((k + 1) / seg) * TAU, na = [nx, nr * Math.cos(a), nr * Math.sin(a)], nb = [nx, nr * Math.cos(b), nr * Math.sin(b)]; quad(B, [P3(x0, r0, a), P3(x1, r1, a), P3(x1, r1, b), P3(x0, r0, b)], [na, na, nb, nb], [m[0], m[1], m[1], m[0]]); }
  }
}
function dot(B, rho, a, r, x, m, k = 6, dir = 1) { const c = P3(0, rho, a), n = [dir, 0, 0], q = (i) => { const t = (i / k) * TAU + 0.3; return [x, c[1] + r * Math.cos(t), c[2] + r * Math.sin(t)]; }; for (let i = 1; i < k - 1; i++) tri(B, [q(0), q(i), q(i + 1)], [n, n, n], [m, m, m]); }

// ---------- חישור אחד ----------
function limb(B, D, phi, pts, lv, dx = 0) {
  const { R, F, rIn, r0, xh, xE, d } = D, xAt = (t) => xh + (xE - xh) * Math.pow(t, d.pw || 1.4) - dx, th = d.th, bw = lv ? 0 : d.bw || 0, bd = bw * 0.75;
  const S = pts.map(([t, o, w]) => { const rho = r0 + (rIn - r0) * t, x = xAt(t), c = phi + (o * R) / rho, at = (q, e) => P3(x - e, rho, c + q / rho), W = w * R; return { t, tl: at(-W + bw, 0), tr: at(W - bw, 0), sl: at(-W, bd), sr: at(W, bd), bl: at(-W * 1.06, th), br: at(W * 1.06, th) }; });
  for (let i = 0; i < S.length - 1; i++) {
    const a = S[i], b = S[i + 1], k0 = 0.66 + 0.34 * a.t, k1 = 0.66 + 0.34 * b.t, f0 = sh(F.face, k0), f1 = sh(F.face, k1);
    flat(B, [a.tl, a.tr, b.tr, b.tl], [f0, f0, f1, f1], [1, 0, 0]); if (lv) continue;
    const L = sub(a.tl, a.tr), Q = sub(a.tr, a.tl), e = F.bev;
    if (bw) { flat(B, [a.sl, a.tl, b.tl, b.sl], e, [1, L[1] * 9, L[2] * 9]); flat(B, [a.tr, a.sr, b.sr, b.tr], e, [1, Q[1] * 9, Q[2] * 9]); }
    if (d.flat) continue;
    const s0 = sh(F.side, 0.95), s1 = sh(F.side, 0.25);
    flat(B, [a.bl, a.sl, b.sl, b.bl], [s1, s0, s0, s1], L); flat(B, [a.sr, a.br, b.br, b.sr], [s0, s1, s1, s0], Q);
  }
}

// ---------- הגלגל ----------
/** הצמיג של הדגם, מתוך הגלגל של mesh_wheel: המשולשים של הגומי בלבד, נמתחים אל קוטר החישוק. מחזיר { h, rim0, tris } */
function tyreOf(r, tw, stock, grip, lod) {
  const g = stockWheel(r, tw, `c:disc:silver:${stock}:${grip}`, lod), P = g.attributes.position.array, A = g.attributes, C = A.color.array, N = A.normal.array, MR = A.aMR.array, ix = g.index ? g.index.array : null, n = ix ? ix.length : P.length / 3, cs = A.color.itemSize, at = (i) => (ix ? ix[i] : i);
  const K = A.aMR.normalized ? 1 / (MR instanceof Uint8Array ? 255 : MR instanceof Uint16Array ? 65535 : 1) : 1, KC = A.color.normalized ? 1 / (C instanceof Uint8Array ? 255 : 65535) : 1, KN = A.normal.normalized ? 1 / (N instanceof Int8Array ? 127 : N instanceof Int16Array ? 32767 : 1) : 1;
  let rim0 = 0; for (let i = 0; i < P.length / 3; i++) if (MR[i * 2] * K > 0.2) rim0 = Math.max(rim0, Math.hypot(P[i * 3 + 1], P[i * 3 + 2])); rim0 -= lod === 0 || !lod ? 0.008 : lod === 1 ? 0.005 : 0.004;
  const out = []; for (let i = 0; i < n; i += 3) { const t = [at(i), at(i + 1), at(i + 2)]; if (t.every((v) => MR[v * 2] * K < 0.02 && Math.hypot(P[v * 3 + 1], P[v * 3 + 2]) > rim0 - 0.003)) out.push(...t); }
  return { rim0, out, P, N, C, MR, cs, K, KC, KN };
}
function putTyre(B, T, r, R) {
  const k = (r - R) / (r - T.rim0);
  for (const v of T.out) { const y = T.P[v * 3 + 1], z = T.P[v * 3 + 2], q = Math.hypot(y, z), e = q > r ? 1 : Math.max(R + 0.001, r - (r - q) * k) / q; B.vert(T.P[v * 3], y * e, z * e, T.N[v * 3] * T.KN, T.N[v * 3 + 1] * T.KN, T.N[v * 3 + 2] * T.KN, { c: [T.C[v * T.cs] * T.KC, T.C[v * T.cs + 1] * T.KC, T.C[v * T.cs + 2] * T.KC], mr: [T.MR[v * 2] * T.K, T.MR[v * 2 + 1] * T.K] }); }
}
const parse = (sty) => { const [, id, f, stock, grip, size] = sty.split(':'); return { id, f, stock, grip: Number(grip) || 0, size: RIM_SIZE[size] ? size : '' }; };
const sizeOf = (r, rim0, size) => Math.min(r - 0.035, rim0 * (RIM_SIZE[size] || 1));

function build(r, tw, q, lv) {
  const B = new GeoBuilder(), lod = lv === 0 ? false : lv === 1 ? 1 : true, T = tyreOf(r, tw, q.stock, q.grip, lod), R = sizeOf(r, T.rim0, q.size), h = tw / 2, at = T.rim0 / r < 0.63, d = RIMS[q.id] || RIMS.blade, F = FINISH[q.f] || FINISH.silver, xl = h * (at ? 0.72 : T.rim0 / r < 0.7 ? 0.7 : 0.87), seg = lv === 0 ? 24 : lv === 1 ? 12 : 10;
  putTyre(B, T, r, R);
  const inner = d.inner || 1, rIn = (R - 0.013) * inner, hubR = R * d.hub, xh = xl - R * (d.dep || 0.2), lip = d.ring ? M(d.ring, 0.3, 0.3) : F.lip;
  if (lv === 2) { lathe(B, [[R + 0.004, xl], [R - 0.018, xl + 0.002], [hubR, xh + 0.01], [0.001, xh + 0.016]], 10, [lip, [sh(F.face, 0.8), sh(DISC, 0.12)], sh(F.face, 0.6)]); return done(B, lv); }
  // השפה, מדרגה, והתוף הכהה. "צלחת עמוקה" — שפה רחבה ומבריקה שיורדת פנימה
  const wide = inner < 1 ? [[rIn + 0.006, xl - R * 0.17]] : [];
  lathe(B, lv ? [[R + 0.005, xl], [R - 0.018, xl + 0.003], ...wide, [rIn - 0.012, xl - 0.05]] : [[R + 0.008, xl - 0.004], [R + 0.002, xl + 0.007], [R - 0.012, xl + 0.006], [R - 0.018, xl - 0.008], ...wide, [rIn - 0.012, -0.6 * h]], seg, lv ? [lip, ...(wide.length ? [F.lip] : []), [sh(DARK, 0.6), sh(DARK, 0.2)]] : [sh(lip, 0.75), lip, [sh(lip, 0.8), sh(lip, 0.45)], ...(wide.length ? [[MACH, sh(MACH, 0.6)]] : []), [sh(DARK, 0.95), sh(DARK, 0.12)]]);
  const xE = inner < 1 ? xl - R * 0.17 : xl - 0.001, D = { R, F, rIn, r0: hubR * 0.86, xh: xh - 0.002, xE, d };
  if (lv === 0) { // הבלם מאחור, ומגן האבק
    const rd = R * (d.disc || 0.84) * Math.min(1, inner + 0.12), xd = xh - 0.05; lathe(B, [[rd, xd], [rd * 0.5, xd]], 18, [[DISC, sh(DISC, 0.5)]]); lathe(B, [[R * 1.03, Math.min(xd - 0.02, -0.5 * h)], [0.001, Math.min(xd - 0.02, -0.5 * h)]], 8, [BACK]); lathe(B, [[0.001, -0.93 * h], [R * 1.05, -0.93 * h]], 8, [BACK]);
  } else lathe(B, [[R - 0.02, xh - 0.03], [0.001, xh - 0.03]], 10, [sh(DISC, 0.14)]);
  if (d.plate) { // פלדה: צלחת אחת עם חורים עגולים
    lathe(B, [[rIn, xl - 0.03], [R * 0.72, xh + 0.03], [R * 0.44, xh + 0.028], [hubR, xh]], seg, [[sh(F.face, 0.7), F.face], F.face, [F.face, sh(F.face, 0.7)]]);
    if (!lv) for (let k = 0; k < d.plate; k++) dot(B, R * 0.61, (k / d.plate) * TAU, R * 0.075, xh + 0.0315, HOLE, 9);
  }
  for (let k = 0; k < d.n; k++) d.parts.forEach((p, i) => limb(B, D, (k / d.n) * TAU, p, lv, d.flat || d.parts.length > 1 ? i * 0.0025 : 0));
  if (d.band) { const rb = D.r0 + (rIn - D.r0) * d.band, xb = D.xh + (xE - D.xh) * Math.pow(d.band, d.pw || 1.4) + 0.003, w = R * 0.022; lathe(B, [[rb + w, xb - 0.012], [rb + w, xb], [rb - w, xb], [rb - w, xb - 0.012]], lv ? 12 : 20, [sh(F.side, 0.8), F.bev, sh(F.side, 0.6)]); }
  // הטבור, המכסה והברגים
  const cap = d.cap ? R * d.cap : Math.min(0.034, hubR * 0.46); lathe(B, lv ? [[hubR, xh - 0.01], [cap, xh + 0.004], [0.001, xh + 0.016]] : [[hubR, xh - 0.004], [cap + 0.006, xh], [cap, xh + (d.cap ? 0.045 : 0.011)], [0.001, xh + (d.cap ? 0.058 : 0.015)]], lv ? 8 : 13, lv ? [sh(F.face, 0.75), d.cap ? F.bev : CAP] : [[sh(F.face, 0.6), sh(F.face, 0.85)], F.bev, d.cap ? F.bev : CAP]);
  if (!lv) {
    const nut = d.nut ? M(d.nut, 0.85, 0.25) : NUT, rl = Math.max(cap + 0.012, Math.min(hubR * 0.62, R * 0.2)), rn = Math.min(0.012, R * 0.042); if (!d.cap) for (let k = 0; k < 5; k++) { const a = ((k + 0.5) / 5) * TAU; dot(B, rl, a, rn * 1.4, xh + 0.001, HOLE); dot(B, rl, a, rn, xh + 0.005, nut); }
    for (let k = 0; k < (d.dimple || 0); k++) dot(B, hubR * 0.72, (k / d.dimple) * TAU, R * 0.05, xh + 0.002, HOLE, 8);
    for (let k = 0; k < (d.lock || 0); k++) dot(B, R - 0.011, ((k + 0.5) / d.lock) * TAU, 0.0075, xl + 0.009, NUT, 5);
  }
  return done(B, lv);
}
// חישוק ישן בגודל או בגימור חדש: אותה צורה, נמתחת אל הקוטר, והמתכת מקבלת את הגוון
function restyle(r, tw, q, lv) {
  const B = new GeoBuilder(), lod = lv === 0 ? false : lv === 1 ? 1 : true, g = stockWheel(r, tw, `c:${q.id}:${OLD_FIN.has(q.f) ? q.f : 'silver'}:${q.stock}:${q.grip}`, lod), T = tyreOf(r, tw, q.stock, q.grip, lod), R = sizeOf(r, T.rim0, q.size), e = R / T.rim0; putTyre(B, T, r, R);
  const A = g.attributes, P = A.position.array, N = A.normal.array, C = A.color.array, ix = g.index ? g.index.array : null, n = ix ? ix.length : P.length / 3, F = OLD_FIN.has(q.f) ? null : FINISH[q.f], base = FINISH.silver.face.c;
  for (let i = 0; i < n; i += 3) {
    const t = [0, 1, 2].map((k) => (ix ? ix[i + k] : i + k)); if (t.every((v) => A.aMR.array[v * 2] * T.K < 0.02 && Math.hypot(P[v * 3 + 1], P[v * 3 + 2]) > T.rim0 - 0.003)) continue;
    for (const v of t) { const c = [0, 1, 2].map((k) => C[v * T.cs + k] * T.KC); let mr = [A.aMR.array[v * 2] * T.K, A.aMR.array[v * 2 + 1] * T.K]; if (F && mr[0] > 0.6 && Math.hypot(P[v * 3 + 1], P[v * 3 + 2]) > 0.05 && P[v * 3] > -0.02) { const k = Math.min(1.25, (c[0] + c[1] + c[2]) / (base[0] + base[1] + base[2])); for (let j = 0; j < 3; j++) c[j] = F.face.c[j] * k; mr = F.face.mr; } B.vert(P[v * 3], P[v * 3 + 1] * e, P[v * 3 + 2] * e, N[v * 3] * T.KN, N[v * 3 + 1] * T.KN, N[v * 3 + 2] * T.KN, { c, mr }); }
  }
  return done(B, lv);
}
const done = (B, lv) => { const g = B.build('detail'); g.userData.tcLv = lv; return g; };

const kept = new Map(); // "r:tw:סגנון" → { l0, l1 }
const mine = (style, tw) => { if (tw <= 0.18 || typeof style !== 'string' || !style.startsWith('c:')) return null; const q = parse(style); return RIMS[q.id] || (OLD.has(q.id) && (q.size || !OLD_FIN.has(q.f))) ? q : null; };
/** כמו buildWheel של mesh_wheel.js, ועם החישוקים, הגימורים והגדלים של המוסך */
export function buildWheel(r, tw, style, lod, info) {
  const q = mine(style, tw); if (!q) return stockWheel(r, tw, style, lod, info);
  const lv = !lod ? 0 : lod === 1 ? 1 : 2, make = RIMS[q.id] ? build : restyle; if (lv === 2) return make(r, tw, q, 2);
  const key = `${r.toFixed(4)}:${tw}:${style}`; let e = kept.get(key); if (!e) { if (kept.size > 24) { const [k] = kept.keys(); kept.delete(k); } kept.set(key, (e = {})); }
  if (!e.l1) e.l1 = make(r, tw, q, 1); if (lv === 1) return e.l1;
  if (!e.l0) { e.l0 = make(r, tw, q, 0); e.l0.userData.tcAlt = e.l1; e.l1.userData.tcAlt = e.l0; }
  return e.l0;
}

/** הקליפרים: של המפעל, או בצבע שנבחר ובמקום שמתאים לחישוק. info.tune.calC — הצבע */
export function calipers(B, info, style, lv = 0) {
  const q = mine(style, info.tw), col = info.tune && CALIPERS[info.tune.calC]; if (info.tw <= 0.18) return; if (!q && !col) { stockCalipers(B, info, style, lv); return; }
  const id = q ? q.id : String(style).split(':')[1], d = RIMS[id]; if (!q && ['steel', 'disc'].includes(id)) return; if (d && d.plate) return;
  const T = tyreOf(info.r, info.tw, q ? q.stock : /^c:/.test(style) ? style.split(':')[3] : style, 0, 1), R = sizeOf(info.r, T.rim0, q ? q.size : ''), h = info.tw / 2, xl = h * (T.rim0 / info.r < 0.63 ? 0.72 : 0.87), xh = xl - R * (d ? Math.max(0.1, d.dep || 0.2) : 0.27), m = M(col || ['#74797f', '#c4161c', '#f2b705', '#ff5a12'][lv] || '#74797f', col || lv ? 0.1 : 0.7, 0.3), dk = sh(m, 0.5);
  const big = lv > 1 || !!col, r1 = (R - (big ? 0.016 : 0.022)) * (d && d.inner ? 0.86 : 1), r0 = R * (big ? 0.42 : 0.46), x1 = xh - 0.022, x0 = xh - 0.075, al = big ? 0.6 : 0.5, xw = info.xw || info.w / 2 - h;
  for (const [z, dir] of info.tandem ? [[info.zF, 1], [info.zR - info.tandem / 2, 1], [info.zR + info.tandem / 2, 1]] : [[info.zF, 1], [info.zR, 1]]) for (const s of [-1, 1]) {
    const p = (x, rho, t) => { const v = P3(x, rho, dir * 0.62 + t); return [s * xw + s * v[0], info.r + v[1], z + v[2]]; }, c = p(0, (r0 + r1) / 2, 0);
    for (const [t0, t1] of [[-al, 0], [0, al]]) {
      flat(B, [p(x1, r0, t0), p(x1, r1, t0), p(x1, r1, t1), p(x1, r0, t1)], [dk, m, m, dk], [s, 0, 0]); const o = sub(p(0, 1, (t0 + t1) / 2), [s * xw, info.r, z]);
      flat(B, [p(x0, r1, t0), p(x1, r1, t0), p(x1, r1, t1), p(x0, r1, t1)], dk, [0, o[1], o[2]]); flat(B, [p(x0, r0, t0), p(x1, r0, t0), p(x1, r0, t1), p(x0, r0, t1)], dk, [0, -o[1], -o[2]]);
    }
    for (const t of [-al, al]) flat(B, [p(x0, r0, t), p(x1, r0, t), p(x1, r1, t), p(x0, r1, t)], dk, sub(p((x0 + x1) / 2, (r0 + r1) / 2, t), c));
  }
}
