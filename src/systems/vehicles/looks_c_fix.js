// סבב 8.5 (צ'אט 173): השלמות אחור לדגמים שכבר בנויים — בלי לבנות אותם מחדש. מידות במטרים, x מהאמצע, y מהקרקע, d מהחרטום.
//   sm [d0, y0, y1, x1]   נורמלים חלקים על הדופן האחורית (בלי קו שבירה באמצע) · deck [d0, d1, x1]  אותו דבר על מכסה תא המטען
//   crease [y, גובה, x, בליטה]  קפל אופקי עם צל מתחתיו · cut [[x, y]…]  קו פתיחה, מהאמצע החוצה ולמעלה או להפך, משוקף (cut2 — קו נוסף)
//   strip [y, x, חומר]  פס דק · low [y0, y1, x0, x1]  לוח תחתון שחור · fins [x…]  להבי מפזר · lip [d, אורך, x, גובה]  שפת זנב · panel [x, y0, y1]  הבלטה בדלת ארגז
//   smf [d1, y0, y1, x1]  נורמלים חלקים על החזית · oval: 1  סמל אליפסה שלם וניטרלי במקום הטבעת
//   bar [y, x]  פס אור דק בשקע שחור · tips: 1 — קצה אגזוז מלא (trim.js) · pr — גובה הלוחית
import { kit } from './kit85.js';
//   spare [y, 'rim' | 'cover']  גלגל רזרבי שלם: צמיג מעוגל, חישוק או כיסוי · nu {…} — תיקון לשדות הגוף · old {…}  חזית כרום ישנה: סורג שטוח ופנסים עם בית
export const FIX = {
  policesuv: { smf: [0.5, 0.5, 1.12, 0.95], hood: [0, 0.6, 0.8], tips: 1, sm: [4.5, 0.32, 0.92, 0.7], crease: [0.75, 0.045, 0.6], cut: [[0.74, 0.78], [0.74, 0.485]], strip: [0.36, 0.5, 'satin'] },
  suv: { nu: { mid: 1, smooth: 1 }, tips: 1, sm: [4.4, 0.34, 1.08, 0.7], crease: [0.76, 0.05, 0.62], cut: [[0.74, 0.8], [0.74, 0.515]], strip: [0.36, 0.5, 'chrome'] },
  crossover: { nu: { clad: 0.07, side: { lo: [0.12, 0.44], hi: [0.6, 0.82], a: 0.036, haunch: 0 } }, tips: 1, sm: [4.2, 0.34, 0.98, 0.7], crease: [0.74, 0.045, 0.48], cut: [[0.7, 0.96], [0.7, 0.49]] },
  jeep: { spare: [1.19, 'cover'], tips: 1, cut: [[0.72, 1.16], [0.72, 0.62], [0.66, 0.6], [0, 0.6]] },
  offroader: { spare: [1.15, 'rim'], pr: 0.6, tips: 1, cut: [[0.66, 1.1], [0.66, 0.53]], strip: [0.4, 0.5, 'satin'] },
  jeepopen: { spare: [1.17, 'rim'], pr: 0.6, tips: 1, cut: [[0.62, 1.16], [0.62, 0.55]], strip: [0.4, 0.5, 'satin'] },
  oldpickup: { tips: 1, old: { hood: 0.24, x: 0.52, y0: 0.62, y1: 0.98, n: 5, lamp: [0.72, 0.86, 0.125] } },
  pickup_old: { sm: [5.1, 0.62, 1.12, 0.66], crease: [0.94, 0.045, 0.52, 0.012], cut: [[0.66, 1.15], [0.66, 0.64]], old: { x: 0.48, y0: 0.62, y1: 0.98, n: 5, lamp: [0.67, 0.86, 0.12] } }, // הטנדר של זאב: ds ב-specs.js (נבנה אחרי הטבלה)
  oldtaxi: { pr: 0.62, tips: 1, old: { hood: 0.24, x: 0.45, y0: 0.53, y1: 0.79, n: 5, lamp: [0.62, 0.7, 0.1] } },
  exec: { tips: 1, sm: [4.6, 0.3, 0.84, 0.7], deck: [4.52, 4.92, 0.66], crease: [0.755, 0.05, 0.74], cut: [[0.72, 0.84], [0.72, 0.61], [0.66, 0.59], [0, 0.585]], strip: [0.385, 0.74, 'chrome'] },
  sportsedan: { oval: 1, tips: 1, sm: [4.5, 0.36, 0.76, 0.7], deck: [4.4, 4.82, 0.62], crease: [0.66, 0.05, 0.68], cut: [[0.7, 0.74], [0.64, 0.6], [0.58, 0.585], [0, 0.58]], lip: [4.8, 0.2, 0.62, 0.026] },
  limo: { tips: 1, sm: [8.1, 0.3, 0.86, 0.74], deck: [7.8, 8.44, 0.7], crease: [0.76, 0.05, 0.78], cut: [[0.74, 0.8], [0.74, 0.52], [0.68, 0.5], [0, 0.495]], strip: [0.41, 0.8, 'chrome'] },
  flagship: { smf: [0.35, 0.36, 0.98, 0.95], tips: 1, sm: [5.3, 0.4, 1.04, 0.74], deck: [4.8, 5.6, 0.72], crease: [0.93, 0.055, 0.7], cut: [[0.74, 1.08], [0.74, 0.545], [0.68, 0.525], [0, 0.52]], strip: [0.47, 0.88, 'chrome'] },
  luxsuv: { tips: 1, sm: [4.6, 0.45, 1.08, 0.66], crease: [0.9, 0.05, 0.62], cut: [[0.7, 1.12], [0.7, 0.6], [0.64, 0.585], [0, 0.58]], strip: [0.5, 0.78, 'chrome'], bar: [1.03, 0.7] },
  cabrio: { tips: 1, sm: [4.4, 0.4, 0.76, 0.66], deck: [4.0, 4.74, 0.6], crease: [0.665, 0.045, 0.7], cut: [[0.62, 0.74], [0.6, 0.6], [0.54, 0.585], [0, 0.58]] },
  gt: { tips: 1, sm: [4.35, 0.34, 0.86, 0.7], deck: [4.3, 4.72, 0.6], crease: [0.68, 0.045, 0.68], cut: [[0.56, 0.78], [0.54, 0.61], [0.48, 0.595], [0, 0.59]], bar: [0.86, 0.42] },
  muscle: { tips: 1, sm: [4.3, 0.46, 0.74, 0.76], deck: [4.25, 4.7, 0.68], crease: [0.675, 0.04, 0.8] },
  roadster: { oval: 1, tips: 1, sm: [4.0, 0.36, 0.78, 0.68], deck: [3.6, 4.42, 0.58], crease: [0.685, 0.045, 0.68], cut: [[0.6, 0.76], [0.58, 0.61], [0.52, 0.6], [0, 0.595]] },
  rearsport: { oval: 1, tips: 1, sm: [4.0, 0.34, 0.72, 0.6], crease: [0.6, 0.04, 0.6], strip: [0.385, 0.62, 'gloss'] },
  midengine: { oval: 1, sm: [4.1, 0.4, 0.93, 0.6], crease: [0.765, 0.035, 0.36] },
  superv8: { oval: 1, tips: 1, sm: [4.1, 0.5, 0.95, 0.66], deck: [3.7, 4.52, 0.55], crease: [0.7, 0.045, 0.62] },
  wedge: { oval: 1 }, superv12: { oval: 1 },
  hyperev: { oval: 1, pr: 0.5, sm: [4.2, 0.4, 0.6, 0.6] },
  grandcoupe: { smf: [0.35, 0.3, 0.9, 0.9], tips: 1, sm: [4.8, 0.36, 0.96, 0.66], deck: [4.7, 5.15, 0.62], crease: [0.8, 0.05, 0.64], cut: [[0.68, 0.98], [0.68, 0.485], [0.62, 0.465], [0, 0.46]], strip: [0.415, 0.8, 'chrome'] },
  vision: { low: [0.215, 0.345, 0.78, 0.82], fins: [0.2, 0.42, 0.64], cut: [[0.86, 0.7], [0.86, 0.41], [0, 0.405]] },
  celest: { sm: [4.9, 0.34, 0.95, 0.58], deck: [5.1, 5.4, 0.55], crease: [0.76, 0.05, 0.56], cut: [[0.6, 0.94], [0.6, 0.48], [0.54, 0.46], [0, 0.455]] },
  sixsix: { tips: 1, panel: [0.6, 1.13, 1.27], cut: [[0.73, 1.45], [0.73, 0.915], [0, 0.915]] },
};
export function drawFix(h) {
  const o = FIX[h.info.id]; if (!o || !h.raw) return;
  const k = kit({ ...h.raw, S: h.S, info: h.info, B: h.B, lod: h.lod, F: h.F, R: h.R, SD: h.SD, T: h.T, onLid: h.onLid }), { rear, near, lod } = k, INK = '#050607';
  if (o.old) (near ? oldFace : oldFar)(h, k, o.old);
  if (lod > 1) return;
  if (o.spare) spare(h, k, o.spare);
  if (near && o.sm) k.smoothRear({ d0: o.sm[0], y0: o.sm[1], y1: o.sm[2], x1: o.sm[3], n: [0.5, 0.12, 0.98] });
  if (near && o.smf) k.smoothFront({ d1: o.smf[0], y0: o.smf[1], y1: o.smf[2], x1: o.smf[3] });
  if (near && o.hood) k.smoothTop({ d0: o.hood[0], d1: o.hood[1], x1: o.hood[2], k: 0.12 });
  if (near && o.oval) k.oval('front', h.info.d.nose - 0.1, 0.036, 0.022, 0.009, 'chrome', '#15181c', 12);
  if (near && o.deck) k.smoothTop({ d0: o.deck[0], d1: o.deck[1], x1: o.deck[2], k: 0.12 });
  const wide = (m, x, y0, y1, nu, off, e) => rear(m, [[-x, y0], [x, y0]], [[-x, y1], [x, y1]], near ? nu : 8, 1, off, { one: 1, lod: 1, ...e });
  if (o.low) { const [y0, y1, x0, x1] = o.low; rear('gloss', [[-x0, y0], [x0, y0]], [[-x1, y1], [x1, y1]], near ? 12 : 8, near ? 2 : 1, 0.012, { one: 1, lod: 1 }); if (near) for (const x of o.fins || []) rear(INK, [[x, y0], [x + 0.014, y0]], [[x + 0.02, y1 - 0.01], [x + 0.034, y1 - 0.01]], 1, 1, 0.035); }
  if (o.strip) wide(near ? o.strip[2] : '#9aa0a5', o.strip[1], o.strip[0], o.strip[0] + 0.012, 14, 0.014);
  if (o.bar) { wide('#0a0b0c', o.bar[1], o.bar[0] - 0.012, o.bar[0] + 0.024, 12, 0.005); wide('led', o.bar[1] - 0.01, o.bar[0], o.bar[0] + 0.011, 12, 0.012); }
  if (!near) return;
  if (o.crease) { const [y, g, x, p = 0.017] = o.crease; k.lid(() => { rear('paint', [[-x, y], [x, y]], [[-x - 0.01, y + g], [x + 0.01, y + g]], 14, 2, 0.002, { one: 1, push: [p, 0] }); rear(k.shade(0.35), [[-x, y - 0.013], [x, y - 0.013]], [[-x, y], [x, y]], 14, 1, 0.002, { one: 1, push: [0, p] }); }); }
  if (o.cut) k.lid(() => { for (let i = 0; i < o.cut.length - 1; i++) { const a = o.cut[i], b = o.cut[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = ((b[1] - a[1]) / l) * 0.0035, ny = (-(b[0] - a[0]) / l) * 0.0035; rear(INK, [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny]], [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny]], Math.max(2, Math.round(l / 0.07)), 1, 0.004); } });
  if (o.panel) { const [x, y0, y1] = o.panel, p = 0.016; k.lid(() => { rear('paint', [[-x, y0], [x, y0]], [[-x + 0.02, y0 + 0.025], [x - 0.02, y0 + 0.025]], 8, 1, 0.003, { one: 1, push: [0, p] }); rear('paint', [[-x + 0.02, y0 + 0.025], [x - 0.02, y0 + 0.025]], [[-x + 0.02, y1 - 0.025], [x - 0.02, y1 - 0.025]], 8, 1, 0.003, { one: 1, push: p }); rear('paint', [[-x + 0.02, y1 - 0.025], [x - 0.02, y1 - 0.025]], [[-x, y1], [x, y1]], 8, 1, 0.003, { one: 1, push: [p, 0] }); rear(INK, [[-x, y0 - 0.01], [x, y0 - 0.01]], [[-x, y0], [x, y0]], 8, 1, 0.004, { one: 1 }); }); }
  if (o.lip) { const [d, len, X, up] = o.lip, c = (u) => ((u - 0.5) * 2) ** 2, e = (u) => k.T(d - 0.12 * c(u), (u - 0.5) * 2 * X), { patch } = h.raw, B = h.B.shell; k.lid(() => { patch(B, (u, v) => { const q = e(u), a = k.T(d - len - 0.12 * c(u), (u - 0.5) * 2 * X); return [q[0], a[1] + (q[1] + up - a[1]) * v * v + 0.003, a[2] + (q[2] + 0.045 - a[2]) * v]; }, 14, 3, 0, h.raw.paint, [0, 1, 0]); patch(B, (u, v) => { const q = e(u); return [q[0], q[1] + up + 0.003 - (up + 0.002) * v, q[2] + 0.045 - 0.018 * v]; }, 14, 1, 0, h.raw.fixed('#0b0c0e'), [0, 0, 1]); }); }
}
const TAU = Math.PI * 2;
function spare(h, k, [y, kind]) {
  const { A, paint, disc } = h.raw, D = h.B.detail, r = h.S.r * 0.96, near = k.near, seg = near ? 24 : 12, c = [0, y, h.R(0, y - 0.05)[2] + 0.02], w = 0.24;
  k.lid(() => {
    const tyre = [[r * 0.8, 0.0], [r * 0.97, 0.03], [r, 0.07], [r, w - 0.06], [r * 0.965, w - 0.02], [r * 0.86, w], [r * 0.7, w - 0.012]];
    // הדופן ההיקפית פונה החוצה: כל מקטע לפי הכיוון שלו
    const ring = (B, prof, at) => { for (let i = 0; i < prof.length - 1; i++) { const [r0, z0] = prof[i], [r1, z1] = prof[i + 1]; for (let q = 0; q < 4; q++) h.raw.patch(B, (u, v) => { const a = ((q + u) / 4) * TAU, R = r0 + (r1 - r0) * v; return [c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R, c[2] + z0 + (z1 - z0) * v]; }, seg / 4, 1, 0, at, (() => { const a = ((q + 0.5) / 4) * TAU, nr = z1 - z0, nz = r0 - r1; return [Math.cos(a) * nr, Math.sin(a) * nr, nz]; })()); } };
    ring(D, near ? tyre : [tyre[0], tyre[3], tyre[6]], A.rubber);
    disc(D, c, [0, 0, -1], r * 0.81, A.rubber, near ? 16 : 8); // הגב: שלא יראו דרך הגלגל מלפנים
    const F = c[2] + w;
    if (kind === 'cover') { const S = h.B.shell; ring(S, [[r * 1.012, 0.05], [r * 1.012, w - 0.03], [r * 0.95, w + 0.012], [r * 0.8, w + 0.02]], paint); disc(S, [0, y, F + 0.02], [0, 0, 1], r * 0.81, paint, seg); if (near) { disc(D, [0, y, F + 0.0215], [0, 0, 1], r * 0.8, A.chrome, seg, r * 0.775); disc(D, [0, y, F + 0.0215], [0, 0, 1], r * 0.3, A.black, 20, r * 0.27); } return; }
    disc(D, [0, y, F - 0.075], [0, 0, 1], r * 0.7, A.gloss, seg); // עומק החישוק
    ring(D, [[r * 0.7, w - 0.012], [r * 0.655, w - 0.012], [r * 0.62, w - 0.07]], A.silver);
    if (!near) { disc(D, [0, y, F - 0.05], [0, 0, 1], r * 0.45, A.silver, 8); return; }
    for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU, ca = Math.cos(a), sa = Math.sin(a); h.raw.patch(D, (u, v) => { const R = r * (0.16 + 0.48 * v), t = (u - 0.5) * r * (0.2 + 0.07 * v); return [ca * R - sa * t, y + sa * R + ca * t, F - 0.034 - 0.022 * v]; }, 1, 2, 0, A.silver, [0, 0, 1]); }
    disc(D, [0, y, F - 0.03], [0, 0, 1], r * 0.23, A.silver, 16); disc(D, [0, y, F - 0.026], [0, 0, 1], r * 0.09, A.black, 12);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; disc(D, [Math.cos(a) * r * 0.155, y + Math.sin(a) * r * 0.155, F - 0.027], [0, 0, 1], 0.011, A.chrome, 6); }
  });
}
// חזית של רכב ישן: סורג כרום שטוח שבולט מהפח, ופנס עגול בתוך בית מעוגל
function oldFace(h, k, { x, y0, y1, n, lamp }) {
  const { A, patch, disc } = h.raw, D = h.B.detail, FW = [0, 0, -1]; let zf = 1e9;
  for (const a of [0, 0.5, 1]) for (const b of [0, 0.5, 1]) { const q = h.F(a * x, y0 + (y1 - y0) * b); if (q) zf = Math.min(zf, q[2]); }
  const z0 = zf - 0.02, q4 = (m, xa, xb, ya, yb, z, B = D) => patch(B, (u, v) => [xa + (xb - xa) * u, ya + (yb - ya) * v, z], 1, 1, 0, m, FW), t = 0.022;
  q4(A.black, -x, x, y0, y1, z0);
  D.box(0, y1, z0 + 0.03, x * 2 + t * 2, t, 0.1, A.chrome); D.box(0, y0, z0 + 0.03, x * 2 + t * 2, t, 0.1, A.chrome);
  for (const s of [-1, 1]) D.box(s * (x + t / 2), (y0 + y1) / 2, z0 + 0.03, t, y1 - y0, 0.1, A.chrome);
  for (let i = 1; i <= n; i++) D.box(0, y0 + ((y1 - y0) * i) / (n + 1), z0 - 0.004, x * 2, 0.013, 0.014, A.chrome);
  for (const s of [-1, 0, 1]) D.box(s * x * 0.5, (y0 + y1) / 2, z0 - 0.002, 0.008, y1 - y0, 0.01, A.silver);
  // הלוחית על הפגוש, ושני בולמי כרום לצידה
  const by = h.info.d.gc + 0.3, bz = h.F(0, by)[2] - 0.112;
  patch(h.B.lights, (u, v) => [(u - 0.5) * 0.52, by - 0.055 + v * 0.11, bz - 0.012], 1, 1, 0, { c: [1, 1, 1], mr: [0, 0.38], g: h.LG.plateF }, FW, (u, v) => [1 - u, v]); D.box(0, by, bz, 0.55, 0.135, 0.02, A.black);
  for (const s of [-1, 1]) D.rbox(s * 0.42, by + 0.005, bz + 0.01, 0.055, 0.21, 0.07, 0.022, A.chrome, 2);
  const [lx, ly, r] = lamp, L = { c: k.mat('head')[1].c, mr: [0.2, 0.22], g: k.mat('head')[1].g };
  for (const s of [-1, 1]) { let zz = 1e9; for (let i = 0; i < 8; i++) { const q = h.F(s * (lx + Math.cos((i / 8) * TAU) * r), ly + Math.sin((i / 8) * TAU) * r); if (q) zz = Math.min(zz, q[2]); } const c = [s * lx, ly, zz - 0.012]; let zb = zz; for (let i = 0; i < 8; i++) { const q = h.F(s * (lx + Math.cos((i / 8) * TAU) * r), ly + Math.sin((i / 8) * TAU) * r); if (q) zb = Math.max(zb, q[2]); }
    D.sweep([[c[0], ly, zb + 0.01], [c[0], ly, c[2]]], [[r, r, 2], [r, r, 2]], A.chrome, { seg: 20 });
    disc(D, c, FW, r, A.chrome, 24, r * 0.84); disc(D, [c[0], ly, c[2] + 0.004], FW, r * 0.86, A.black, 24, r * 0.78); disc(h.B.lights, [c[0], ly, c[2] + 0.002], FW, r * 0.8, L, 24); disc(D, [c[0], ly, c[2] - 0.001], FW, r * 0.3, A.silver, 14, r * 0.24); }
}
// אותה חזית מרחוק: סורג שחור במסגרת כרום, ושני פגושי כרום
function oldFar(h, k, { x, y0, y1 }) {
  const { patch, fixed } = h.raw, B = h.B.shell, FW = [0, 0, -1], CH = fixed('#c9ced3'), gc = h.info.d.gc, W = h.S.W; let zf = 1e9;
  for (const a of [0, 1]) for (const b of [0, 0.5, 1]) { const q = h.F(a * x, y0 + (y1 - y0) * b); if (q) zf = Math.min(zf, q[2]); }
  const q4 = (m, X, a, b, z) => patch(B, (u, v) => [(u - 0.5) * 2 * X, a + (b - a) * v, z], 1, 1, 0, m, FW);
  q4(CH, x + 0.03, y0 - 0.03, y1 + 0.03, zf - 0.02); q4(fixed('#15171a'), x, y0, y1, zf - 0.035);
  const f = h.F(0, gc + 0.3), r = h.R(0, gc + 0.35); B.box(0, gc + 0.3, f[2] - 0.05, W, 0.14, 0.12, CH); B.box(0, gc + 0.35, r[2] + 0.05, W, 0.14, 0.12, CH);
  if (h.lod === 1) patch(h.B.lights, (u, v) => [(u - 0.5) * 0.52, gc + 0.245 + v * 0.11, f[2] - 0.125], 1, 1, 0, { c: [1, 1, 1], mr: [0, 0.38], g: h.LG.plateF }, FW, (u, v) => [1 - u, v]);
}
