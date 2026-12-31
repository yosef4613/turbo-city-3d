// חלקי השדרוג על המרכב (r8-tuning): ספוילר, גגון / ארגז / פס אורות, ספים, פגוש, אגזוז, פתחי מכסה ומכלי ניטרו. נבנים לתוך אותן
// רשתות של הרכב (shell — בצבע הרכב, detail, lights), ולכן בלי קריאת ציור נוספת. כל חלק נמדד על הפח של הדגם עצמו (S, sf — body.js):
// יושב עליו בדיוק, לא מרחף ולא חודר. מה מתאים למה — tune.js. נקרא מ-mesh_car.js (רכב) ומ-mesh_moto.js (דו־גלגלי וטרקטורון).
import * as THREE from 'three';
import { lin, LG, LIGHT_COLORS } from './geo.js';
import { bodyOf } from './tune.js';
import { nowAt } from './trim.js';
import { onTrunk } from './mesh_trunk.js';

const lerp = (a, b, t) => a + (b - a) * t, UP = [0, 1, 0], DN = [0, -1, 0], FW = [0, 0, -1], RW = [0, 0, 1], SX = [-1, 1];
const D3 = (c, m, r) => ({ c: lin(c), mr: [m, r] });
const BLK = D3('#0b0c0e', 0.05, 0.14), MAT = D3('#17191c', 0, 0.5), CARB = D3('#101215', 0.25, 0.3), CHR = D3('#dfe4e8', 1, 0.1), TUBE = D3('#131518', 0.6, 0.32), STEEL = D3('#9aa2a8', 0.85, 0.34), HOLE = D3('#050607', 0.1, 0.7);
const GRILLE = D3('#08090a', 0.2, 0.62), BLUE = D3('#1f6fd6', 0.55, 0.25), BURN = D3('#3b62b8', 1, 0.16), HOUSE = D3('#1d2126', 0.85, 0.24);
const paint = { c: [1, 1, 1], m: 1 }, paintLo = { c: [1, 1, 1], m: 1, ao: 0.55 }, GLOSS = { c: lin('#0a0b0d'), m: 0 };
const LAMP = { c: lin('#e9eef2'), mr: [0, 0.2], g: LG.aux };

/** S — צורת הגוף, sf — surf(S), h — { patch, edgeOf } מ-trim.js */
export function tuneParts(S, info, B, glows, sf, h) {
  const st = info.tune; if (!st) return;
  const { patch } = h, body = bodyOf(info.cabOnly ? { ...info, cabOnly: false } : info), dm = info.d, L = S.L, W = S.W, z = (d) => d - L / 2, D = B.detail, P = B.shell;
  const T = sf.T, SD = sf.S, F = h.edgeOf(sf.F, -L / 2), R = h.edgeOf(sf.R, L / 2), feat = new Set(info.ds.feat || []);
  // לוח בעובי th: f(u, v) — הפנים העליונות (v לאורך, אל האחור)
  const slab = (b, f, nu, nv, th, a, under = a) => {
    const g = (u, v) => { const p = f(u, v); return p && [p[0], p[1] - th, p[2]]; }, mix = (u, v, t) => { const p = f(u, v); return p && [p[0], p[1] - th * (1 - t), p[2]]; };
    patch(b, f, nu, nv, 0, a, UP); patch(b, g, nu, nv, 0, under, DN);
    patch(b, (u, t) => mix(u, 1, t), nu, 1, 0, a, RW); patch(b, (u, t) => mix(u, 0, t), nu, 1, 0, a, FW);
    for (const s of SX) patch(b, (v, t) => mix(s < 0 ? 0 : 1, v, t), nv, 1, 0, a, [s, 0, 0]);
  };
  const tube = (b, pts, r, a, seg = 8, ref) => b.sweep(pts, pts.map(() => r), a, { seg, cap0: true, cap1: true, ref: ref || [0, 1, 0] });
  const flare = (p, n, size, g, col) => glows.push({ p, n, size, g, col });
  // מוט דו־צדדי: נקודות של צד ימין מהאמצע החוצה → כל הרוחב
  const across = (pts) => [...pts.slice().reverse().map((p) => [-p[0], p[1], p[2]]), ...pts];
  const spotLamp = (x, y, zz, r, g = LG.aux) => {
    D.cyl(x, y, zz + 0.035, r * 0.72, r * 1.08, 0.07, 'z', MAT, 14); D.cyl(x, y, zz - 0.002, r * 1.1, r * 1.1, 0.012, 'z', CHR, 16, true);
    B.lights.cyl(x, y, zz - 0.004, r, r * 0.97, 0.008, 'z', { ...LAMP, g }, 16); flare([x, y, zz - 0.03], FW, 0.42, g, LIGHT_COLORS[0]);
  };

  // ================= ספוילר =================
  if (body === 'truck') { if (st.spoiler) deflector(); } else if (st.spoiler === 'bar') sportBar();
  else if (st.spoiler) { const n0 = nowAt(B); if (body === 'hatch' || body === 'van') roofEdge(); else deckWing(); onTrunk(B, n0, S, info); }

  // קצה הגג (האצ׳בק, סטיישן, רכב שטח, ואן): ממשיך את הגג מעל השמשה האחורית
  function roofEdge() {
    const big = st.spoiler === 'wing', e = S.boxy ? L - 0.05 : S.k2 + 0.02, ext = body === 'van' ? 0.2 : big ? 0.34 : 0.2, d0 = e - 0.1, th = big ? 0.03 : 0.022;
    const hw = Math.max(0.3, S.section(Math.min(L - 0.02, e - 0.03)).pts[18][0] * 0.98);
    const base = (u) => T(d0, (u - 0.5) * 2 * hw * (1 - 0.0 * u));
    const f = (u, v) => { const p = base(u), s = Math.abs(u - 0.5) * 2, len = ext * (1 - 0.16 * s ** 4); return p && [p[0] * (1 - 0.05 * v * v), p[1] + 0.006 + (big ? 0.035 : 0.012) * v * v + 0.012 * Math.sin(Math.PI * v), z(d0) + (0.1 + len) * v]; };
    slab(P, f, 12, 5, th, paint, GLOSS);
    // בין הלוח לפח: דפנות צד שיורדות אל העמוד האחורי
    for (const s of SX) {
      const q = (v, t) => { const p = f(s < 0 ? 0 : 1, 0.15 + 0.85 * v), dd = d0 + (0.1 + ext * 0.84) * (0.15 + 0.85 * v), y1 = p[1] - th; const yb = Math.max(y1 - (big ? 0.1 : 0.06) * (1 - v * 0.75), S.ytop(Math.min(L - 0.01, dd)) - 0.05); return [p[0] - s * 0.004, lerp(Math.min(yb, y1), y1, t), p[2]]; };
      patch(P, q, 4, 1, 0, GLOSS, [s, 0, 0]); patch(P, (v, t) => { const p = q(v, t); return [p[0] - s * 0.014, p[1], p[2]]; }, 4, 1, 0, GLOSS, [-s, 0, 0]);
    }
    if (big) { // להב שני כהה, מוגבה מעל הלוח, על שלושה עמודים
      const c = f(0.5, 0.86), y = c[1] + 0.085, w = hw * 0.84, zc = c[2] - 0.03;
      D.sweep([-1, -0.6, 0, 0.6, 1].map((s) => [s * w, y - 0.02 * s * s, zc]), [-1, -0.6, 0, 0.6, 1].map(() => [0.085, 0.009, 2.4]), CARB, { seg: 10, ref: [0, -0.16, 1], cap0: 'flat', cap1: 'flat' });
      for (const s of [-0.62, 0, 0.62]) { const q = f(0.5 + s * 0.42, 0.8); D.box(s * w, (q[1] + y - 0.02 * s * s) / 2 - 0.002, zc, 0.014, y - 0.02 * s * s - q[1] + 0.01, 0.09, BLK); }
      for (const s of SX) D.box(s * w, y - 0.03, zc, 0.01, 0.075, 0.2, CARB);
    }
    // פנס בלימה עליון בשפה
    patch(B.lights, (u, v) => { const p = f(0.5 + (u - 0.5) * 0.3, 1); return [p[0], p[1] - th * 0.8 + v * th * 0.6, p[2]]; }, 6, 1, 0.003, { c: lin('#d8262e'), mr: [0, 0.22], g: LG.tail }, RW);
  }
  // על מכסה תא המטען (סדאן, קופה, קבריולט) או על הזנב המשופע
  function deckWing() {
    const k = st.spoiler, d1 = L - S.recTopR - (S.nu ? 0.14 : 0.045), hw = Math.min(W * 0.43, S.section(d1).pts[19][0] * 0.97);
    if (k === 'lip' || k === 'duck') {
      const len = k === 'lip' ? 0.13 : 0.24, H = k === 'lip' ? 0.032 : 0.078, d0 = Math.max(S.k3 + 0.02 < d1 - 0.08 ? S.k3 + 0.02 : 0, d1 - len), nu = 14;
      const up = (u) => H * (1 - Math.pow(Math.abs(u - 0.5) * 2, 6) * 0.9) + 0.004, top = (u) => { const p = T(d1, (u - 0.5) * 2 * hw); return p && [p[0], p[1] + up(u), p[2] + 0.05]; };
      patch(P, (u, v) => { const p = T(d0, (u - 0.5) * 2 * hw * 0.97), q = top(u); return p && q ? [lerp(p[0], q[0], v), lerp(Math.max(p[1] + 0.003, 0), q[1], v * v * (k === 'duck' ? 0.35 + 0.65 * v : 1)), lerp(p[2], q[2], v)] : null; }, nu, 5, 0.001, paint, UP);
      patch(P, (u, v) => { const p = T(d1 + 0.02, (u - 0.5) * 2 * hw), q = top(u); return p && q ? [q[0], lerp(p[1] - 0.014, q[1], v), lerp(p[2] - 0.004, q[2], v)] : null; }, nu, 2, 0, paint, RW);
      patch(D, (u, v) => { const q = top(0.03 + u * 0.94); return q && [q[0], q[1] - 0.012 + 0.006 * v, q[2] + 0.001]; }, nu, 1, 0.001, BLK, RW);
      return;
    }
    const gt = k === 'gt', dc = L - (gt ? 0.17 : 0.2), rise = gt ? 0.3 : 0.17, ch = gt ? 0.15 : 0.115, w = gt ? W * 0.44 : Math.min(W * 0.42, hw * 1.06), c = T(Math.min(dc, d1), 0);
    const y = c[1] + rise, zc = z(dc), xs = [-1, -0.75, -0.4, 0, 0.4, 0.75, 1], mat = gt ? CARB : paint, b = gt ? D : P;
    b.sweep(xs.map((s) => [s * w, y - (gt ? 0 : 0.02) * s * s, zc]), xs.map(() => [ch, gt ? 0.013 : 0.015, 2.5]), mat, { seg: 14, ref: [0, -0.14, 1], cap0: 'flat', cap1: 'flat' });
    if (gt) D.sweep(xs.map((s) => [s * w, y + 0.05, zc + ch * 0.95]), xs.map(() => [0.045, 0.008, 2.4]), CARB, { seg: 8, ref: [0, -0.5, 1], cap0: 'flat', cap1: 'flat' }); // מדף אחורי נטוי
    for (const s of SX) {
      if (gt) D.cbox(s * w, y - 0.01, zc + 0.02, 0.012, 0.19, 0.4, 0.004, BLK); else P.cbox(s * w, y - 0.035, zc + 0.005, 0.016, 0.1, 0.25, 0.006, paint);
      const df = S.nu ? Math.min(dc, d1) : 9, xf = s * Math.min(gt ? 0.36 : 0.44, S.nu ? S.section(df).pts[19][0] * 0.82 : 9), q = T(Math.min(dc + 0.02, d1, df), xf); // העמוד: מהמכסה אל הלהב, נטוי מעט קדימה
      const p0 = [xf, q[1] - 0.02, S.nu ? q[2] : z(Math.min(dc + 0.03, d1))], p1 = [xf, y - 0.008, zc];
      D.sweep([p0, [xf, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2 + 0.012], p1], [[0.075, 0.011, 3], [0.05, 0.01, 3], [0.055, 0.01, 3]], BLK, { seg: 8, ref: [0, 0, 1] });
      patch(D, (u, v) => { const p = T(Math.min(dc - 0.05 + 0.14 * u, d1 + 0.03, S.nu ? df - 0.05 + 0.1 * u : 9), xf + (v - 0.5) * 0.07); return p; }, 2, 1, 0.006, BLK, UP); // בסיס על הפח
    }
  }
  // קשת ספורט בארגז הטנדר
  function sportBar() {
    const e = (d) => S.section(d).pts[18], db = S.k3 + 0.2, q = e(db), x = Math.abs(q[0]) - 0.07, y0 = q[1] - 0.01, y1 = Math.min(dm.H - 0.03, y0 + 0.62), zb = z(db);
    const len = Math.min(1.15, (L - S.k3) * 0.6);
    for (const dz of [0, 0.13]) tube(D, across([[x * 0.4, y1, zb + dz], [x - 0.14, y1 - 0.004, zb + dz], [x - 0.04, y1 - 0.05, zb + dz], [x, y1 - 0.2, zb + dz], [x, y0, zb + dz]]), 0.03, CHR, 10, [0, 0, 1]);
    for (const s of SX) { tube(D, [[s * (x - 0.02), y1 - 0.09, zb + 0.13], [s * x, lerp(y0, y1, 0.42), zb + len * 0.55], [s * x, y0 + 0.02, zb + len]], 0.026, CHR, 8, [1, 0, 0]); D.cbox(s * x, y0 + 0.004, zb + 0.06, 0.11, 0.02, 0.26, 0.006, BLK); D.cbox(s * x, y0 + 0.004, zb + len, 0.1, 0.02, 0.14, 0.006, BLK); }
    D.cbox(0, y1 - 0.005, zb + 0.065, x * 1.1, 0.045, 0.1, 0.012, BLK);
    patch(B.lights, (u, v) => [(u - 0.5) * 0.3, y1 - 0.018 + v * 0.024, zb + 0.117], 4, 1, 0, { c: lin('#d8262e'), mr: [0, 0.22], g: LG.tail }, RW);
  }
  // מסיט רוח על גג הקבינה (משאית)
  function deflector() {
    const d0 = S.k1 + 0.1, d1 = L - 0.06, w = W * 0.4, H = 0.52;
    const f = (u, v) => { const x = (u - 0.5) * 2 * w * lerp(0.86, 1, v), p = T(Math.min(d0 + (d1 - d0) * v, L - 0.03), x), s = Math.abs(u - 0.5) * 2; return p && [x, p[1] + 0.012 + H * (1 - (1 - v) ** 1.9) * (1 - 0.14 * s ** 4), z(d0 + (d1 - d0) * v)]; };
    patch(P, f, 10, 8, 0, paint, [0, 0.7, -0.7]);
    for (const s of SX) for (const t of [1, -1]) patch(P, (v, q) => { const p = f(s < 0 ? 0 : 1, v), g = T(Math.min(d0 + (d1 - d0) * v, L - 0.03), p[0]); return [p[0] - (t < 0 ? s * 0.012 : 0), lerp(g[1] - 0.01, p[1], q), p[2]]; }, 8, 1, 0, t > 0 ? paint : GLOSS, [s * t, 0, 0]);
    patch(P, (u, q) => { const p = f(u, 1), g = T(L - 0.05, p[0]); return [p[0], lerp(g[1] - 0.01, p[1], q), p[2]]; }, 8, 1, 0, GLOSS, RW);
  }

  // ================= הגג =================
  if (st.roof === 'rack' || st.roof === 'box') rack(st.roof === 'box');
  if (st.roof === 'light') lightBar();
  function rack(box) {
    const a0 = S.k1 + 0.2, a1 = S.boxy ? L - 0.35 : S.k2 - 0.1, van = body === 'van', xAt = (d) => S.section(d).pts[18][0] - (feat.has('rails') || feat.has('railsBlack') ? 0.05 : 0.03);
    const len = van ? Math.min(a1 - a0, 3.2) : a1 - a0, n = box ? 2 : Math.max(2, Math.round(len / 1.05) + 1 - (len < 1.9 ? 1 : 0)), H = van ? 0.13 : 0.105, y = Math.max(S.ytop(a0), S.ytop((a0 + a1) / 2), S.ytop(a0 + len)) + H;
    // ארגז: שתי קורות מתחתיו (גם על גג של לימוזינה); סל — קורה לכל מטר
    const l = Math.min(1.95, Math.max(1.15, len * 1.12)), mid = a0 + len / 2, ds = []; for (let k = 0; k < n; k++) ds.push(box ? mid + (k ? 1 : -1) * Math.min(len * 0.36, l * 0.33) : a0 + len * (n === 2 ? [0.14, 0.86][k] : 0.06 + (0.88 * k) / (n - 1)));
    for (const d of ds) {
      const x = xAt(d);
      D.sweep([[-x - 0.02, y, z(d)], [x + 0.02, y, z(d)]], [[0.035, 0.013, 3], [0.035, 0.013, 3]], box ? STEEL : TUBE, { seg: 8, ref: [0, 0, 1], cap0: 'flat', cap1: 'flat' });
      for (const s of SX) { const p = T(d, s * x), h2 = y - p[1]; D.cbox(s * x, p[1] + h2 / 2 - 0.008, z(d), 0.045, h2 + 0.022, 0.1, 0.012, BLK); }
    }
    if (box) { // ארגז גג: צורת טיפה שחורה מבריקה
      const c = z(mid) + 0.02, h2 = 0.17, w = Math.min(0.4, W * 0.22), q = [[-0.5, 0.35, 0.3], [-0.42, 0.72, 0.66], [-0.25, 0.94, 0.93], [0, 1, 1], [0.28, 0.98, 0.98], [0.44, 0.88, 0.84], [0.5, 0.74, 0.62]];
      P.sweep(q.map((k) => [0, y + 0.018 + h2 * k[2], c + k[0] * l]), q.map((k) => [w * k[1], h2 * k[2], 4]), GLOSS, { seg: 18, cap0: true, cap1: 'flat', capK: 0.5 });
      D.sweep(q.map((k) => [0, y + 0.018 + h2 * k[2] * 0.96, c + k[0] * l]), q.map((k) => [w * k[1] + 0.004, 0.007, 4]), STEEL, { seg: 18, cap1: 'flat' }); // קו הסגירה
      return;
    }
    // סל: מסגרת צינורות וקורות אורך
    const x0 = Math.min(xAt(ds[0]), xAt(ds[ds.length - 1])) - 0.06, z0 = z(a0) - 0.02, z1 = z(a0 + len) + 0.02, r = 0.0135, rim = (yy, k) => D.sweep([[-x0 + 0.08, yy, z0], [x0 - 0.08, yy, z0], [x0, yy, z0 + 0.08], [x0, yy, z1 - 0.08], [x0 - 0.08, yy, z1], [-x0 + 0.08, yy, z1], [-x0, yy, z1 - 0.08], [-x0, yy, z0 + 0.08], [-x0 + 0.08, yy, z0]], new Array(9).fill(k), TUBE, { seg: 6, ref: UP });
    rim(y + 0.022, r); if (!van || len < 2.4) rim(y + 0.115, r * 1.1); else rim(y + 0.09, r * 1.1);
    const m = Math.max(4, Math.round((x0 * 2) / 0.2)); for (let k = 1; k < m; k++) D.box(lerp(-x0, x0, k / m), y + 0.022, (z0 + z1) / 2, 0.028, 0.012, z1 - z0, TUBE);
    const pz = Math.max(3, Math.round((z1 - z0) / 0.5)); for (const s of SX) for (let k = 0; k <= pz; k++) D.box(s * x0, y + 0.068, lerp(z0 + 0.09, z1 - 0.09, k / pz), 0.016, 0.1, 0.016, TUBE);
    for (const zz of [z0, z1]) for (const x of [-x0 * 0.45, x0 * 0.45]) D.box(x, y + 0.068, zz, 0.016, 0.1, 0.016, TUBE);
  }
  function lightBar() {
    const d = S.k1 + (body === 'truck' ? 0.12 : 0.07), c = T(d, 0), w = Math.min(W * 0.36, S.section(d).pts[18][0] * 0.82), y = c[1] + 0.085, zz = z(d);
    D.sweep(across([[0, y, zz], [w * 0.6, y - 0.004, zz + 0.012], [w, y - 0.016, zz + 0.04]].slice(1)), [[0.04, 0.036, 4], [0.042, 0.038, 4], [0.042, 0.038, 4], [0.04, 0.036, 4]], MAT, { seg: 10, ref: [0, 0, 1], cap0: 'flat', cap1: 'flat' });
    for (const s of SX) { const p = T(d + 0.03, s * w * 0.8); D.cbox(s * w * 0.8, (p[1] + y) / 2 - 0.01, zz + 0.03, 0.03, y - p[1] + 0.03, 0.06, 0.008, BLK); }
    const n = 8; for (let k = 0; k < n; k++) { const x = lerp(-w * 0.9, w * 0.9, (k + 0.5) / n), zf = zz - 0.044 + 0.04 * Math.max(0, (Math.abs(x) / w - 0.6) / 0.4); patch(B.lights, (u, v) => [x + (u - 0.5) * (w * 1.8 / n) * 0.84, y - 0.026 + v * 0.05, zf], 1, 1, 0, LAMP, FW); }
    for (const s of [-0.5, 0.5]) flare([s * w, y, zz - 0.07], FW, 0.6, LG.aux, LIGHT_COLORS[0]);
  }

  // ================= פנסי ראלי =================
  if (st.lamps === 'rally' && !info.cabOnly) {
    const yb = S.section(Math.min(0.12, S.dA * 0.3)).yb, tall = dm.H > 1.58, r = tall ? 0.088 : 0.07, y = st.bumper === 'bull' ? dm.nose - 0.07 : Math.min(dm.nose - 0.1, yb + (tall ? 0.42 : 0.4)), xs = tall ? [0.13, 0.36] : [0.12, 0.31]; // מעל הלוחית
    let zf = 1e9; for (const x of [0, xs[0], xs[1]]) for (const dy of [-r, 0, r]) zf = Math.min(zf, F(x, y + dy)[2]);
    const zl = zf - (st.bumper === 'bull' ? 0.2 : 0.1);
    tube(D, across([[0, y - r - 0.012, zl + 0.045], [xs[1] + r, y - r - 0.012, zl + 0.05]].slice(1)), 0.014, TUBE, 8);
    for (const x of [xs[0] + 0.11, -xs[0] - 0.11]) D.box(x, y - r - 0.012, (zl + 0.05 + F(x, y - r)[2] + 0.03) / 2, 0.03, 0.03, Math.max(0.04, F(x, y - r)[2] + 0.03 - zl - 0.05), TUBE);
    for (const x of xs) for (const s of SX) spotLamp(s * x, y, zl, r, LG.head);
  }

  // ================= ספים =================
  if (st.skirt && !info.cabOnly) {
    const d0 = S.dA + S.ra + 0.045, d1 = S.dB - S.ra - 0.045, yb = (d) => S.yb(d);
    if (st.skirt === 'steps') {
      const y = yb((d0 + d1) / 2) + 0.045, xo = SD((d0 + d1) / 2, y + 0.1, 1)[0] + 0.055;
      for (const s of SX) {
        const p = [[s * (xo - 0.12), y + 0.02, z(d0 + 0.06)], [s * (xo - 0.03), y, z(d0 + 0.13)], [s * xo, y, z(d0 + 0.26)], [s * xo, y, z(d1 - 0.26)], [s * (xo - 0.03), y, z(d1 - 0.13)], [s * (xo - 0.12), y + 0.02, z(d1 - 0.06)]];
        D.sweep(p, p.map(() => 0.034), CHR, { seg: 10, cap0: true, cap1: true, ref: UP });
        for (const u of [0.24, 0.68]) { D.cbox(s * (xo + 0.004), y + 0.03, z(lerp(d0, d1, u)) + 0.08, 0.07, 0.014, 0.42, 0.005, MAT); D.box(s * (xo - 0.1), y + 0.014, z(lerp(d0, d1, u)) + 0.08, 0.2, 0.024, 0.05, TUBE); }
      }
    } else {
      const col = st.skirt === 'black', a = col ? GLOSS : paint, out = col ? 0.04 : 0.055, yAt = (d) => yb(d) + 0.002;
      const taper = (u) => Math.min(1, Math.min(u, 1 - u) * 9) ** 0.7, hgt = col ? 0.1 : 0.15;
      for (const s of SX) {
        const at = (k) => (u) => { const d = lerp(d0, d1, u), t = taper(u), y0 = yAt(d), q = SD(d, y0 + hgt, s), b = SD(d, y0 + 0.05, s), o = out * t * (1 + 0.35 * u);
          return k === 0 ? [q[0] + s * 0.002, y0 + hgt, q[2]] : k === 1 ? [b[0] + s * o * 0.72, y0 + hgt * 0.45, q[2]] : k === 2 ? [b[0] + s * o, y0 - 0.004, q[2]] : k === 3 ? [b[0] + s * (o - 0.012), y0 - 0.022, q[2]] : [b[0] - s * 0.09, y0 - 0.012, q[2]]; };
        const rows = [0, 1, 2, 3, 4].map(at), strip = (i, m, w) => patch(P, (u, v) => { const p = rows[i](u), q = rows[i + 1](u); return [lerp(p[0], q[0], v), lerp(p[1], q[1], v), p[2]]; }, 12, 1, 0, m, w);
        strip(0, a, [s, 0.5, 0]); strip(1, a, [s, 0.2, 0]); strip(2, GLOSS, [s, -0.1, 0]); strip(3, GLOSS, DN);
      }
    }
  }

  // ================= פגוש =================
  if (st.bumper) {
    const ybF = S.section(Math.min(0.12, S.dA * 0.3)).yb;
    const wAt = (y) => { let m = 0; for (let d = 0.02; d < S.dA - S.ra * 0.85; d += 0.03) m = Math.max(m, sf.sideX(d, y)); return m; };
    if (st.bumper === 'bull') {
      const big = info.kind === 'truck', y0 = Math.max(ybF + 0.02, big ? 0.5 : 0), y1 = Math.min(dm.nose + (big ? 0.12 : 0.06), y0 + (big ? 0.75 : 0.62)), w = Math.min(wAt(y0 + 0.1) * 0.8, W * 0.4), zf = Math.min(F(0, y0 + 0.1)[2], F(0, y0 + 0.25)[2], F(0, dm.nose - 0.08)[2]) - 0.11, r = big ? 0.036 : 0.03;
      const wi = w * 0.62;
      tube(D, across([[wi * 0.5, y1, zf + 0.05], [wi - 0.09, y1 - 0.004, zf + 0.05], [wi - 0.015, y1 - 0.06, zf + 0.045], [wi, lerp(y0, y1, 0.5), zf + 0.01], [wi, y0, zf]]), r, CHR, 10, FW);
      tube(D, across([[wi * 0.98, lerp(y0, y1, 0.55), zf + 0.012]]), r * 0.8, CHR, 8, UP);
      { const zc = F(w, y0 + 0.04)[2]; tube(D, across([[wi * 0.5, y0 + 0.02, zf], [wi + 0.03, y0 + 0.02, zf], [w - 0.03, y0 + 0.03, Math.min(zf + 0.05, zc - 0.05)], [w, y0 + 0.05, zc + 0.04]]), r * 1.05, CHR, 10, UP); }
      for (const s of SX) { const x = s * wi * 0.72; D.box(x, y0 + 0.02, (zf + F(x, y0 + 0.03)[2] + 0.04) / 2, 0.045, 0.07, F(x, y0 + 0.03)[2] + 0.04 - zf, TUBE); D.box(x, lerp(y0, y1, 0.55), (zf + F(x, lerp(y0, y1, 0.55))[2] + 0.03) / 2, 0.028, 0.04, Math.max(0.05, F(x, lerp(y0, y1, 0.55))[2] + 0.03 - zf), TUBE); }
      slab(D, (u, v) => [(u - 0.5) * wi * 1.7 * lerp(0.86, 1, v), y0 - 0.02 - 0.1 * v, zf - 0.015 + 0.2 * v], 6, 2, 0.008, STEEL, MAT); // מגן גחון
    } else {
      const sport = st.bumper === 'sport', y = ybF + 0.012, xs = Math.min(wAt(y + 0.05) * 0.96, W * 0.47), ext = sport ? 0.085 : 0.06, th = sport ? 0.022 : 0.028, a = sport ? BLK : paint, b = sport ? D : P;
      const zb = (x) => Math.min(F(x, y + 0.05)[2], F(x, y + 0.02)[2]);
      slab(b, (u, v) => { const x = (u - 0.5) * 2 * xs, s = Math.abs(u - 0.5) * 2; return [x, y + 0.006 * s, lerp(zb(x) - ext * (1 - 0.25 * s ** 6), zb(x) + 0.13, v)]; }, 18, 2, th, a, a === paint ? GLOSS : BLK);
      for (const s of SX) {
        const x = s * xs * 0.985, q = zb(x);
        b.cbox(x, y + 0.03, q + 0.06, 0.013, 0.085, 0.2, 0.004, a);
        if (!sport) continue;
        // שני סנפירים בכל צד, צמודים לפינת הפגוש
        for (const [k, dy] of [[0, 0.17], [1, 0.27]]) patch(D, (u, v) => { const d = lerp(0.16, 0.38 - k * 0.05, u), p = SD(d, y + dy + 0.045 * u, s); return [p[0] + s * (0.05 - 0.012 * k) * v * Math.sin(Math.PI * (0.18 + 0.7 * u)), p[1] + 0.006 * v, p[2]]; }, 5, 1, 0.002, BLK, UP);
        for (const [k, dy] of [[0, 0.17], [1, 0.27]]) patch(D, (u, v) => { const d = lerp(0.16, 0.38 - k * 0.05, u), p = SD(d, y + dy + 0.045 * u, s); return [p[0] + s * (0.05 - 0.012 * k) * v * Math.sin(Math.PI * (0.18 + 0.7 * u)), p[1] + 0.003 * v - 0.004, p[2]]; }, 5, 1, 0, BLK, DN);
        D.box(s * xs * 0.42, y + 0.02, zb(xs * 0.42) - ext * 0.45, 0.01, 0.045, ext * 0.9, BLK);
      }
    }
  }

  // ================= אגזוז =================
  const nitro = st.pf ? st.pf.n : 0;
  if (st.exhaust === 'stack') {
    for (const s of SX) { const x = s * (W / 2 - 0.17), zz = z(L) + 0.1, y1 = S.Hr + 0.22; D.cyl(x, (0.62 + y1) / 2, zz, 0.055, 0.055, y1 - 0.62, 'y', CHR, 14, true); D.cyl(x, y1 - 0.004, zz, 0.047, 0.047, 0.004, 'y', HOLE, 12); D.cyl(x, 1.15, zz, 0.085, 0.085, 0.62, 'y', STEEL, 14); for (let k = 0; k < 4; k++) D.cyl(x, 0.92 + k * 0.15, zz, 0.088, 0.088, 0.02, 'y', TUBE, 14, true); D.box(x - s * 0.09, 1.5, zz - 0.03, 0.2, 0.03, 0.05, TUBE); }
  } else if (st.exhaust) {
    const ybR = S.section(Math.max(L - 0.12, S.dB + (L - S.dB) * 0.7)).yb, gc = dm.gc, k = st.exhaust, r = k === 'big' ? 0.062 : k === 'quad' ? 0.042 : 0.05, ey = Math.max(gc + 0.1, ybR + 0.07) + (r - 0.04);
    const xs = k === 'big' ? [W * 0.29] : k === 'twin' ? [-W * 0.32, W * 0.32] : k === 'quad' ? [-W * 0.36, -W * 0.36 + 0.105, W * 0.36 - 0.105, W * 0.36] : [-0.06, 0.06], tip = nitro ? BURN : CHR;
    for (const x of xs) {
      const p = R(x, ey + 0.03)[2], z1 = p + 0.055, z0 = p - 0.14;
      D.cyl(x, ey, (z0 + z1) / 2, r, r * 1.04, z1 - z0, 'z', tip, 18, true);
      const m = new THREE.Matrix4().makeRotationX(0).setPosition(x, ey, z1); D.addGeom(new THREE.TorusGeometry(r * 0.96, r * 0.13, 6, 18), m, tip);
      D.cyl(x, ey, z1 - 0.05, r * 0.86, r * 0.86, 0.02, 'z', HOLE, 16);
      patch(D, (u, v) => { const t = u * Math.PI * 2, q = R(x + Math.cos(t) * r * lerp(1.04, 1.26, v), ey + Math.sin(t) * r * lerp(1.04, 1.26, v)); return q; }, 14, 1, 0.012, BLK, RW); // שקע כהה סביב הפייה
      (glows.ex || (glows.ex = [])).push([x, ey, z1 + 0.01, k === 'big' ? 1.25 : xs.length > 2 ? 0.8 : 1]);
    }
  }

  // ================= מה שרואים מהמנוע ומהניטרו =================
  const eng = st.pf ? st.pf.e : 0, hoodL = S.k0;
  if (eng > 1 && hoodL > 0.8 && info.kind === 'car' && !info.ev && !info.cabOnly && !feat.has('superFront') && !feat.has('sideIntake') && !feat.has('hoodvents')) {
    if (eng > 2) { // כונס אוויר על מכסה המנוע
      const d0 = hoodL * 0.42, d1 = hoodL * 0.88, w = (v) => lerp(0.21, 0.13, v), hh = (v) => 0.075 * (1 - v) ** 0.7 + 0.004, at = (v, x, k) => { const p = T(lerp(d0, d1, v), x); return p && [p[0], p[1] + hh(v) * k - (1 - k) * 0.01, p[2]]; };
      patch(P, (u, v) => at(v, (u - 0.5) * 1.72 * w(v), 1), 6, 8, 0, paint, UP);
      for (const s of SX) patch(P, (u, v) => at(v, s * lerp(0.86, 1, u) * w(v), 1 - u), 1, 8, 0, paint, [s, 0.4, 0]);
      patch(D, (u, v) => { const x = (u - 0.5) * 2 * w(0) * lerp(1, 0.86, v), p = T(d0, x); return p && [p[0], p[1] - 0.004 + v * (hh(0) + 0.003), p[2] - 0.003]; }, 4, 1, 0, HOLE, FW);
      patch(D, (u, v) => { const x = (u - 0.5) * 1.9 * w(0), p = T(d0, x); return p && [p[0], p[1] + hh(0) * (0.42 + 0.12 * v), p[2] - 0.005]; }, 4, 1, 0, STEEL, FW);
    } else for (const s of SX) { // פתחי אוורור
      const d0 = hoodL * 0.45, d1 = hoodL * 0.7;
      patch(D, (u, v) => T(lerp(d0, d1, v), s * lerp(0.2, 0.37, u)), 3, 4, 0.004, BLK, UP);
      for (let k = 1; k < 5; k++) patch(D, (u, v) => T(lerp(d0, d1, k / 5) + (v - 0.5) * 0.014, s * lerp(0.21, 0.36, u)), 2, 1, 0.009, HOUSE, UP);
    }
  }
  if (nitro && body === 'pickup' && !info.ev) { // שני מכלים כחולים בראש הארגז
    const d = S.k3 + 0.2, y = feat.has('tonneau') ? S.ytop(d + 0.1) + 0.085 : (dm.floor || (feat.has('oldCargo') ? 0.78 : 0.85)) + 0.1;
    for (let k = 0; k < Math.min(2, nitro); k++) { const zz = z(d) + 0.02 + k * 0.2; D.cyl(0, y, zz, 0.075, 0.075, 0.5, 'x', BLUE, 14); for (const s of SX) D.cyl(s * 0.27, y, zz, s > 0 ? 0.075 : 0.03, s > 0 ? 0.03 : 0.075, 0.05, 'x', BLUE, 14); D.cyl(0.31, y, zz, 0.022, 0.022, 0.04, 'x', STEEL, 8); for (const x of [-0.13, 0.13]) D.box(x, y - 0.045, zz, 0.04, 0.1, 0.17, TUBE); }
  }
  void GRILLE; void paintLo;
}

/** דו־גלגלי וטרקטורון: X — ההקשר של mesh_moto.js (B, r, zF, zR, bk, flare), seat — [y, z] */
export function tuneMoto(X, seat, k) {
  const { B, r, zF, zR, bk, info, flare } = X, st = info.tune; if (!st) return;
  const { sheet, tube } = k, D = B.detail, P = B.shell, sc = bk === 'scooter', atv = bk === 'atv', fy = r + 0.42;
  const barY = sc ? r + 0.86 : r + 0.78, barZ = sc ? zF + 0.32 : zF + 0.42;
  if (st.spoiler === 'screen') { // מגן רוח שקוף על הכידון
    const y0 = barY - (sc ? 0.01 : 0.02), zz = sc ? barZ - 0.12 : zF + 0.17, hgt = sc ? 0.46 : 0.4, wd = sc ? 0.2 : 0.185;
    const g = (u, v) => { const s = u * 2 - 1; return [s * wd * (1 + 0.1 * Math.sin(Math.PI * v) - 0.28 * v ** 3), y0 + hgt * v - 0.03 * s * s * v, zz + 0.17 * v + 0.1 * s * s]; };
    sheet(B.glass, g, 10, 4, { t: 0 }, [0, 0.35, -1]);
    const e = []; for (let i = 0; i <= 5; i++) e.push(g(0, i / 5)); for (let i = 1; i < 9; i++) e.push(g(i / 9, 1)); for (let i = 5; i >= 0; i--) e.push(g(1, i / 5));
    D.sweep(e, e.map(() => 0.006), BLK, { seg: 5, ref: [0, 0.3, 1] });
    sheet(D, (u, v) => { const p = g(u, v * 0.16); return [p[0], p[1], p[2] - 0.004]; }, 10, 1, BLK, [0, 0.35, -1], BLK);
    for (const s of SX) tube(D, g(s < 0 ? 0.24 : 0.76, 0.1), [s * 0.1, barY - 0.03, barZ - 0.03], 0.008, TUBE, 6);
  }
  if (st.roof === 'box') { // ארגז אחורי
    const y0 = atv ? fy + 0.175 : sc ? r + 0.63 : r + 0.62, zz = atv ? zR + 0.08 : sc ? zR + 0.12 : zR + 0.12, w = atv ? 0.62 : 0.4, hh = atv ? 0.26 : 0.29, l = atv ? 0.44 : 0.38;
    D.cbox(0, y0 + 0.01, zz, w * 0.8, 0.02, l * 0.95, 0.006, TUBE);
    if (!atv) for (const s of SX) tube(D, [s * 0.09, y0, zz - 0.08], [s * 0.08, y0 - (sc ? 0.07 : 0.1), zz - 0.12], 0.011, TUBE, 6);
    P.cbox(0, y0 + 0.02 + hh * 0.31, zz, w, hh * 0.62, l, 0.04, GLOSS, { top: [1.06, 1.05] }); P.cbox(0, y0 + 0.024 + hh * 0.8, zz, w * 1.08, hh * 0.36, l * 1.07, 0.045, paint, { top: [0.86, 0.86] });
    D.cbox(0, y0 + 0.02 + hh * 0.6, zz + l * 0.54, 0.07, 0.05, 0.014, 0.004, STEEL);
    B.lights.cbox(0, y0 + 0.02 + hh * 0.42, zz + l * 0.515, w * 0.6, 0.026, 0.012, 0.004, { c: lin('#b3141c'), mr: [0.02, 0.26], g: LG.tail });
  }
  if (st.bumper === 'bull') {
    if (atv) { const y = r + 0.12, zz = zF - 0.46; for (const [a, b, q] of [[0.3, 0.34, 0], [0.22, 0.44, 0.03]]) D.sweep([[-0.2, r + 0.02, zF - 0.2], [-a, y, zz + q], [-a + 0.04, y + b - 0.12, zz + q], [a - 0.04, y + b - 0.12, zz + q], [a, y, zz + q], [0.2, r + 0.02, zF - 0.2]], new Array(6).fill(0.0175), CHR, { seg: 8, ref: UP, cap0: true, cap1: true }); } else for (const s of SX) { // מוטות הגנה בצדי המנוע
      const p = [[s * 0.12, r + 0.42, zF + 0.5], [s * 0.27, r + 0.38, zF + 0.52], [s * 0.315, r + 0.24, zF + 0.55], [s * 0.285, r + 0.06, zF + 0.6], [s * 0.12, r + 0.0, zF + 0.64]];
      D.sweep(p, p.map(() => 0.0145), CHR, { seg: 8, ref: RW, cap0: true, cap1: true }); D.cyl(s * 0.316, r + 0.23, zF + 0.55, 0.024, 0.024, 0.09, 'y', BLK, 10);
    }
  }
  if (st.exhaust === 'twin') { // דוד שני, בצד שמאל — תמונת ראי של הימני
    const ez = zF + 0.76, x = -1, tip = st.pf && st.pf.n ? BURN : STEEL;
    D.sweep([[x * 0.03, r - 0.09, ez + 0.03], [x * 0.1, r - 0.08, ez + 0.17], [x * 0.175, r - 0.03, ez + 0.32], [x * 0.19, r + 0.015, ez + 0.42]], [0.03, 0.027, 0.025, 0.027], STEEL, { seg: 9 });
    D.sweep([[x * 0.19, r + 0.005, ez + 0.4], [x * 0.197, r + 0.03, ez + 0.45], [x * 0.211, r + 0.13, ez + 0.66], [x * 0.215, r + 0.165, ez + 0.735]], [[0.026, 0.03], [0.047, 0.06, 2.6], [0.05, 0.066, 2.6], [0.042, 0.054, 2.6]], [TUBE, tip, tip, TUBE], { seg: 12, cap1: 'flat' });
    D.cyl(x * 0.215, r + 0.167, ez + 0.739, 0.024, 0.024, 0.012, 'z', HOLE, 10);
  }
  if (st.lamps === 'rally') for (const s of SX) {
    const x = s * (atv ? 0.2 : 0.2), y = atv ? fy + 0.27 : r + 0.38, zz = atv ? zF - 0.33 : zF + 0.36;
    D.cyl(x, y, zz + 0.03, 0.03, 0.044, 0.06, 'z', MAT, 12); B.lights.cyl(x, y, zz - 0.002, 0.041, 0.041, 0.008, 'z', { ...LAMP, g: LG.head }, 14); flare([x, y, zz - 0.03], FW, 0.34, LG.head);
    if (atv) tube(D, [x, y - 0.03, zz + 0.03], [x, fy + 0.2, zz + 0.03], 0.008, TUBE, 5); else tube(D, [x, y, zz + 0.05], [s * 0.12, y - 0.01, zz + 0.12], 0.009, TUBE, 5);
  }
}
