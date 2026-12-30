// קרון נוסעים (r7-trains): בונה אחד לשתי הרכבות החשמליות — העירונית (train_mesh.js · URBAN) והבינעירונית (train_ic.js · IC).
// S — המידות, הצבעים והחרטום. מחזיר { geo, leaves, signs, far, plan, L }:
//   leaves — הכנפיים של צד הרציף (‎+X), קודקודים שזזים לאורך z · signs — שלטי היעד (בחוץ) והתחנה הבאה (בפנים)
//   plan — מה שהולכים בו: { floor, hw, ceil, z0, z1, doors:[{z,w}], gang:[קדימה, אחורה], aisle, seats:[{x,z,f}], blocks:[[x0,z0,x1,z1]] }
// החלונות פתוחים באמת (עם פסי השתקפות דקים), ולכן רואים מבחוץ את המושבים והנוסעים, ומבפנים את העיר.
import { CELL, GLASS, builder, seat, sitter, bogieQ, R } from './train_kit.js';

export const signUV = (i) => { const p = 3; return R((i % 2) * 512 + p, Math.floor(i / 2) * 64 + p, 512 - 2 * p, 64 - 2 * p); };
export const curve = (pts) => (x) => { // ספליין מונוטוני, בלי חריגות
  let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
  const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], t = Math.max(0, Math.min(1, (x - x0) / (x1 - x0)));
  const m = (k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0] || 1); };
  const d = x1 - x0, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * d * m(i) + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * d * m(i + 1);
};
export const st = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const hx = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
export const mixTo = (c, k, a) => { for (let i = 0; i < 3; i++) c[i] += (k[i] - c[i]) * a; };

/** משטח החרטום לפי S: nosePt(f, r, out) → [x, y, f] (f — קדימה מהגוף, r — מהשמלה 0 לציר הגג 1), ו-noseN — הנורמל */
export function noseOf(S) {
  if (S._nose) return S._nose;
  const { PROF, HW, NOSE, nTop, nWid } = S, bot = PROF[0][1], topY = PROF[PROF.length - 1][1], pp = [0, 0];
  const PL = [0]; for (let i = 1; i < PROF.length; i++) PL.push(PL[i - 1] + Math.hypot(PROF[i][0] - PROF[i - 1][0], PROF[i][1] - PROF[i - 1][1])); const tot = PL[PL.length - 1]; for (let i = 0; i < PL.length; i++) PL[i] /= tot;
  const at = (r) => { let i = 0; while (i < PROF.length - 2 && r > PL[i + 1]) i++; const t = (r - PL[i]) / (PL[i + 1] - PL[i]); pp[0] = PROF[i][0] + (PROF[i + 1][0] - PROF[i][0]) * t; pp[1] = PROF[i][1] + (PROF[i + 1][1] - PROF[i][1]) * t; };
  const nosePt = (f, r, out) => {
    const W = nWid(f), T = nTop(f), B = bot + 0.1 * (f / NOSE); at(r);
    const x0 = (pp[0] / HW) * W, y0 = B + ((pp[1] - bot) / (topY - bot)) * (T - B), th = r * Math.PI / 2;
    const x1 = W * Math.pow(Math.max(0, Math.cos(th)), S.nPow || 0.5), y1 = B + (T - B) * Math.pow(Math.max(0, Math.sin(th)), 0.85);
    let k = f / (NOSE * 0.65); k = k > 1 ? 1 : k; k = k * k * (3 - 2 * k);
    out[0] = x0 + (x1 - x0) * k; out[1] = y0 + (y1 - y0) * k; out[2] = f;
  };
  const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], d = [0, 0, 0];
  const noseN = (f, r, s, sgn) => {
    const e = 0.03; nosePt(Math.max(0, f - e), r, a); nosePt(Math.min(NOSE, f + e), r, b); nosePt(f, Math.max(0, r - e), c); nosePt(f, Math.min(1, r + e), d);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - c[0], wy = d[1] - c[1], wz = d[2] - c[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1;
    if (nx + ny * 0.5 + nz * 0.5 < 0) { nx = -nx; ny = -ny; nz = -nz; }
    return r > 0.99 ? [0, ny / l, sgn * nz / l] : [s * nx / l, ny / l, sgn * nz / l];
  };
  return (S._nose = { nosePt, noseN });
}
/** צובע את תא החרטום באטלס: כל פיקסל לפי המקום שלו על המשטח */
export function paintNose(g, S, X, Y, w, h) {
  const img = g.createImageData(w, h), D = img.data, p = [0, 0, 0], c = [0, 0, 0], { nosePt } = noseOf(S);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const f = ((i + 0.5 - 2) / (w - 4)) * S.NOSE, r = 1 - (j + 0.5 - 2) / (h - 4);
    nosePt(Math.max(0, Math.min(S.NOSE, f)), Math.max(0, Math.min(1, r)), p); S.noseColor(p[0], p[1], p[2], c);
    const o = (j * w + i) * 4; D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255;
  }
  g.putImageData(img, X, Y);
}

const IN = { hw: 1.33, floor: 0.95, ceil: 3.3 };
/** קרון: L אורך; head/tail — חרטום בקצה הקדמי (‎−Z) / האחורי; doorZ — מרכזי הדלתות; seed — מי יושב איפה */
export function buildCar(S, L, head, tail, doorZ, seed = 0) {
  const B = builder(), { HW, NOSE, PROF, Y_WIN0, Y_WIN1, DOOR_W, DOOR_Y0, DOOR_Y1, C, UV } = S;
  const z0 = -L / 2 + (head ? NOSE : 0), z1 = L / 2 - (tail ? NOSE : 0), zm = (z0 + z1) / 2, dh = DOOR_W / 2 + 0.09;
  const PN = PROF.map((p, i) => { const a = PROF[Math.max(0, i - 1)], b = PROF[Math.min(PROF.length - 1, i + 1)], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return i === PROF.length - 1 ? [0, 1] : [x / l, y / l]; });
  const leaves = [], signs = [], bays = [], roofFix = [], xi = IN.hw;
  const sub = (r, lo, hi) => [r[0] + (r[2] - r[0]) * lo, r[1], r[0] + (r[2] - r[0]) * hi, r[3]];
  const cuts = [z0]; for (const d of doorZ) cuts.push(d - dh, d + dh); cuts.push(z1);
  for (const s of [1, -1]) {
    const X = (x, y, z) => [s * x, y, z], O = [s, 0, 0], I = [-s, 0, 0];
    // שמלה (מלוכלכת בתחתית), שתי שורות
    for (const k of [0, 1]) { const p = PROF[k], q = PROF[k + 1]; B.quad(X(p[0], p[1], z0), X(p[0], p[1], z1), X(q[0], q[1], z1), X(q[0], q[1], z0), [s, 0.1, 0], k ? C.skirt : C.skirtD, [p[2], p[2], q[2], q[2]]); }
    // הגג והכרכוב
    for (let k = 4; k < PROF.length - 1; k++) {
      const p = PROF[k], q = PROF[k + 1], np = [s * PN[k][0], PN[k][1], 0], nq = [s * PN[k + 1][0], PN[k + 1][1], 0], seg = k > 5 ? 3 : 1;
      for (let j = 0; j < seg; j++) { const a = z0 + ((z1 - z0) * j) / seg, b = z0 + ((z1 - z0) * (j + 1)) / seg; B.quad(X(p[0], p[1], a), X(p[0], p[1], b), X(q[0], q[1], b), X(q[0], q[1], a), [s * 0.5, 1, 0], k > 5 ? '#ffffff' : C.top, 1, null, [np, np, nq, nq]); if (k > 5) roofFix.push([B.n() - 6, a, b]); }
      if (k === 4) B.quad(X(p[0] + 0.004, p[1] + 0.05, z0), X(p[0] + 0.004, p[1] + 0.05, z1), X(q[0] + 0.012, q[1] - 0.1, z1), X(q[0] + 0.012, q[1] - 0.1, z0), [s, 0.2, 0], C.line);
    }
    // הצד: קטעים בין הדלתות, ובכל קטע חלונות פתוחים עם עומק
    for (let c = 0; c < cuts.length; c += 2) {
      const a = cuts[c], b = cuts[c + 1], len = b - a, nw = len < 1 ? 0 : Math.max(1, Math.round(len / S.pitch)), pw = nw ? len / nw : len;
      if (len < 1e-3) continue;
      for (let i = 0; i < Math.max(1, nw); i++) {
        const za = a + pw * i, zb = za + pw, y0 = Y_WIN0 + 0.1, y1 = Y_WIN1 - 0.08, wa = za + S.post, wb = zb - S.post;
        B.quad(X(HW, 0.95, s > 0 ? zb : za), X(HW, 0.95, s > 0 ? za : zb), X(HW, Y_WIN0, s > 0 ? za : zb), X(HW, Y_WIN0, s > 0 ? zb : za), O, '#ffffff', [0.84, 0.84, 1, 1], len < 1 ? sub(UV.side, 0.2, 0.5) : UV.side);
        const band = (p0, p1, q0, q1) => { if (p1 - p0 > 1e-3) B.quad(X(HW, q0, p0), X(HW, q0, p1), X(HW, q1, p1), X(HW, q1, p0), O, C.band); };
        B.lit(true); // הדופן מבפנים
        B.quad(X(xi, IN.floor, za), X(xi, IN.floor, zb), X(xi, nw ? y0 : IN.ceil, zb), X(xi, nw ? y0 : IN.ceil, za), I, C.inWall, [0.6, 0.6, 0.95, 0.95]);
        if (nw) { B.quad(X(xi, y1, za), X(xi, y1, zb), X(xi, IN.ceil, zb), X(xi, IN.ceil, za), I, C.inTop, 0.95); for (const [p, q] of [[za, wa], [wb, zb]]) B.quad(X(xi, y0, p), X(xi, y0, q), X(xi, y1, q), X(xi, y1, p), I, C.inTop, 0.9); }
        B.lit(false);
        if (!nw) { band(za, zb, Y_WIN0, Y_WIN1); continue; }
        band(za, zb, Y_WIN0, y0); band(za, zb, y1, Y_WIN1); band(za, wa, y0, y1); band(wb, zb, y0, y1);
        // הזכוכית: רק פסי ההשתקפות מצוירים, השאר פתוח
        B.quad(X(HW - 0.03, y0, s > 0 ? wb : wa), X(HW - 0.03, y0, s > 0 ? wa : wb), X(HW - 0.03, y1, s > 0 ? wa : wb), X(HW - 0.03, y1, s > 0 ? wb : wa), O, '#ffffff', 1, GLASS);
        B.quad(X(HW, y0, wa), X(HW, y0, wb), X(xi, y0, wb), X(xi, y0, wa), [0, 1, 0], '#59636a'); B.quad(X(HW, y1, wa), X(HW, y1, wb), X(xi, y1, wb), X(xi, y1, wa), [0, -1, 0], C.band, 0.6);
        B.quad(X(HW, y0, wa), X(HW, y1, wa), X(xi, y1, wa), X(xi, y0, wa), [0, 0, 1], '#3c454c'); B.quad(X(HW, y0, wb), X(HW, y1, wb), X(xi, y1, wb), X(xi, y0, wb), [0, 0, -1], '#3c454c');
        if (s > 0) bays.push([za, zb]);
      }
    }
    // הדלתות: מסגרת, שלט יעד, סף צהוב, ושתי כנפיים (חוץ ופנים). צד הרציף נפתח
    for (const d of doorZ) {
      B.quad(X(HW, DOOR_Y1, d - dh), X(HW, DOOR_Y1, d + dh), X(HW, Y_WIN1, d + dh), X(HW, Y_WIN1, d - dh), O, C.band);
      B.quad(X(HW, 0.6, d - dh), X(HW, 0.6, d + dh), X(HW, DOOR_Y0, d + dh), X(HW, DOOR_Y0, d - dh), O, '#5a646b');
      B.box(s * (HW + 0.05), DOOR_Y0 - 0.03, d, 0.2, 0.06, DOOR_W + 0.2, '#F2C230', { ao: 0.8 });
      for (const e of [-1, 1]) B.box(s * (HW - 0.03), (DOOR_Y0 + DOOR_Y1) / 2, d + e * (DOOR_W / 2 + 0.06), 0.17, DOOR_Y1 - DOOR_Y0, 0.09, '#C3CACE', { ao: 0.75 });
      B.quad(X(HW + 0.05, 1.75, d + dh + 0.02), X(HW + 0.05, 1.75, d + dh + 0.12), X(HW + 0.05, 1.87, d + dh + 0.12), X(HW + 0.05, 1.87, d + dh + 0.02), O, '#7ff0a0', 1, CELL.warm); // כפתור הדלת
      signs.push(B.n());
      const sx = HW + 0.012, za = d + s * 0.72, zb = d - s * 0.72; B.quad(X(sx, 2.88, za), X(sx, 2.88, zb), X(sx, 3.09, zb), X(sx, 3.09, za), O, '#ffffff', 1, signUV(0));
      B.lit(true); B.quad(X(xi, DOOR_Y1, d - dh), X(xi, DOOR_Y1, d + dh), X(xi, IN.ceil, d + dh), X(xi, IN.ceil, d - dh), I, C.inTop, 0.95); B.quad(X(HW, DOOR_Y1, d - dh), X(HW, DOOR_Y1, d + dh), X(xi, DOOR_Y1, d + dh), X(xi, DOOR_Y1, d - dh), [0, -1, 0], C.inTop, 0.7); B.lit(false);
      B.quad(X(HW + 0.08, DOOR_Y0, d - dh), X(HW + 0.08, DOOR_Y0, d + dh), X(xi - 0.02, DOOR_Y0, d + dh), X(xi - 0.02, DOOR_Y0, d - dh), [0, 1, 0], '#d9b02c', 0.9);
      for (const e of [-1, 1]) {
        const i0 = B.n(), zc = d + e * DOOR_W / 4, h = DOOR_W / 4 - 0.004, x1 = HW + 0.075, x2 = HW + 0.02;
        B.quad(X(x1, DOOR_Y0, zc + s * h), X(x1, DOOR_Y0, zc - s * h), X(x1, DOOR_Y1, zc - s * h), X(x1, DOOR_Y1, zc + s * h), O, '#ffffff', [0.8, 0.8, 1, 1], UV.leaf);
        B.quad(X(x2, DOOR_Y0, zc - s * h), X(x2, DOOR_Y0, zc + s * h), X(x2, DOOR_Y1, zc + s * h), X(x2, DOOR_Y1, zc - s * h), I, '#ffffff', [0.7, 0.7, 0.95, 0.95], UV.leaf);
        for (const t of [-1, 1]) B.quad(X(x1, DOOR_Y0, zc + t * h), X(x2, DOOR_Y0, zc + t * h), X(x2, DOOR_Y1, zc + t * h), X(x1, DOOR_Y1, zc + t * h), [0, 0, t], '#23292e');
        B.quad(X(x1, DOOR_Y1, zc - h), X(x2, DOOR_Y1, zc - h), X(x2, DOOR_Y1, zc + h), X(x1, DOOR_Y1, zc + h), [0, 1, 0], C.line);
        if (s > 0) leaves.push({ i0, n: B.n() - i0, sgn: e });
      }
    }
  }
  // ---------- הפנים ----------
  const plan = { floor: IN.floor, hw: IN.hw, ceil: IN.ceil, z0: z0 + 0.06, z1: z1 - 0.06, doors: doorZ.map((z) => ({ z, w: DOOR_W })), gang: [!head, !tail], aisle: 0.36, seats: [], blocks: [] };
  B.lit(true);
  B.quad([-xi, IN.floor, z0], [xi, IN.floor, z0], [xi, IN.floor, z1], [-xi, IN.floor, z1], [0, 1, 0], C.floor, 0.8);
  B.quad([-0.34, IN.floor + 0.004, z0], [0.34, IN.floor + 0.004, z0], [0.34, IN.floor + 0.004, z1], [-0.34, IN.floor + 0.004, z1], [0, 1, 0], C.runner, 0.9);
  for (const d of doorZ) B.quad([-xi, IN.floor + 0.007, d - 0.55], [xi, IN.floor + 0.007, d - 0.55], [xi, IN.floor + 0.007, d + 0.55], [-xi, IN.floor + 0.007, d + 0.55], [0, 1, 0], '#6d7880', 0.9);
  B.quad([-xi, IN.ceil, z0], [xi, IN.ceil, z0], [xi, IN.ceil, z1], [-xi, IN.ceil, z1], [0, -1, 0], C.inTop, 0.85);
  B.lit(false);
  for (const x of [-0.62, 0.62]) B.quad([x - 0.09, IN.ceil - 0.01, z0 + 0.3], [x + 0.09, IN.ceil - 0.01, z0 + 0.3], [x + 0.09, IN.ceil - 0.01, z1 - 0.3], [x - 0.09, IN.ceil - 0.01, z1 - 0.3], [0, -1, 0], '#ffffff', 1, CELL.warm);
  B.lit(true);
  // בכל חלון: זוג מושבים מול זוג, משני צדי המעבר. חלק מהמקומות תפוסים, והשאר פנויים לשחקן
  let k = seed * 7;
  for (const [a, b] of bays) for (const s of [1, -1]) for (const [z, f] of [[a + 0.36, 1], [b - 0.36, -1]]) {
    seat(B, s * 0.84, IN.floor, z, f, (k + (s > 0 ? 1 : 0)) % 4 === 1 ? C.seat2 : C.seat, 0.92, { trim: C.trim }); plan.blocks.push([s * 0.84 - 0.47, z - 0.27, s * 0.84 + 0.47, z + 0.27]);
    for (const [x, win] of [[s * 1.06, true], [s * 0.6, false]]) { const taken = (k * 5 + seed * 3 + (win ? 1 : 4)) % 11 < (win ? 3 : 1); if (taken) sitter(B, x, IN.floor, z + f * 0.02, f, k + (win ? 0 : 3), (k * 3 + seed) % 11 === 5); else plan.seats.push({ x, z, f, win }); }
    k++;
  }
  // ליד הדלתות: מוטות, ידית תקרה ולולאות אחיזה
  for (const d of doorZ) for (const e of [-1, 1]) for (const s of [-1, 1]) B.beam([s * 0.9, IN.floor, d + e * (dh + 0.02)], [s * 0.9, IN.ceil, d + e * (dh + 0.02)], 0.04, C.grab);
  for (const s of [-1, 1]) { B.beam([s * 0.4, 2.98, z0 + 0.3], [s * 0.4, 2.98, z1 - 0.3], 0.035, C.grab); for (let z = z0 + 0.8; z < z1 - 0.5; z += 2.07) { B.beam([s * 0.4, 2.98, z], [s * 0.4, 2.8, z], 0.025, '#2b3136'); B.box(s * 0.4, 2.76, z, 0.025, 0.09, 0.13, '#eef1f2', { ao: 0.9 }); } }
  // הקצוות מבפנים: פתח מעבר לקרון הבא, או דלת התא של הנהג; מעליהם — מסך "התחנה הבאה"
  for (const [ze, open, n] of [[z0 + 0.05, !head, 1], [z1 - 0.05, !tail, -1]]) {
    const H = [0, 0, n], gw = 0.42, gy = 2.92;
    for (const s of [-1, 1]) B.quad([s * gw, IN.floor, ze], [s * xi, IN.floor, ze], [s * xi, IN.ceil, ze], [s * gw, IN.ceil, ze], H, C.inWall, [0.62, 0.62, 0.95, 0.95]);
    B.quad([-gw, gy, ze], [gw, gy, ze], [gw, IN.ceil, ze], [-gw, IN.ceil, ze], H, C.inTop);
    if (!open) { B.quad([-gw, IN.floor, ze - n * 0.02], [gw, IN.floor, ze - n * 0.02], [gw, gy, ze - n * 0.02], [-gw, gy, ze - n * 0.02], H, C.cab, 0.9); B.quad([-0.24, 2.0, ze], [0.24, 2.0, ze], [0.24, 2.65, ze], [-0.24, 2.65, ze], H, '#101820'); B.box(0.32, 1.95, ze + n * 0.03, 0.04, 0.2, 0.05, C.grab); }
    else for (const s of [-1, 1]) B.box(s * (gw + 0.03), (IN.floor + gy) / 2, ze + n * 0.02, 0.06, gy - IN.floor, 0.06, C.grab, { ao: 0.8 });
    B.lit(false); signs.push(B.n()); const a = -0.62 * n, y = 2.98; B.quad([a, y, ze + n * 0.02], [-a, y, ze + n * 0.02], [-a, y + 0.19, ze + n * 0.02], [a, y + 0.19, ze + n * 0.02], H, '#ffffff', 1, signUV(0)); B.lit(true);
  }
  B.lit(false);
  // ---------- קצוות מבחוץ: חרטום, או דופן ומפוח (עם מעבר פתוח באמצע) ----------
  for (const [on, sgn, ze] of [[head, -1, z0], [tail, 1, z1]]) {
    if (on) { noseInto(B, S, sgn, ze, sgn < 0 ? CELL.head : CELL.tail, signs); continue; }
    for (const s of [1, -1]) for (let j = 0; j < PROF.length - 1; j++) { const p = PROF[j], q = PROF[j + 1], in0 = p[1] > 0.9 && q[1] < 3.2 ? 0.5 : 0; B.quad([s * in0, p[1], ze], [s * p[0], p[1], ze], [s * q[0], q[1], ze], [s * in0, q[1], ze], [0, 0, sgn], '#4d565d', j < 4 ? 0.7 : 0.9); }
    const F = 6, D = S.gap / 2 + 0.01; // המפוח: קפלים — ראש קפל בהיר, שקע כהה; ובפנים — דפנות, רצפה ותקרה של המעבר
    for (let i = 0; i < F; i++) {
      const a = ze + sgn * (D * i) / F, b = ze + sgn * (D * (i + 1)) / F, oa = i % 2 ? 0 : 0.09, ob = i % 2 ? 0.09 : 0, w = 1.12, y0 = 0.72, y1 = 3.36, na = oa ? 0.35 : 1, nb = ob ? 0.35 : 1;
      for (const s of [1, -1]) { B.quad([s * (w - oa), y0, a], [s * (w - ob), y0, b], [s * (w - ob), y1 - ob, b], [s * (w - oa), y1 - oa, a], [s, 0, 0], '#59636A', [na, nb, nb, na]); B.quad([s * 0.5, IN.floor, a], [s * 0.5, IN.floor, b], [s * 0.5, 3.0, b], [s * 0.5, 3.0, a], [-s, 0, 0], '#39424a', [na, nb, nb, na].map((v) => 0.5 + v * 0.5)); }
      B.quad([-(w - oa), y1 - oa, a], [-(w - ob), y1 - ob, b], [w - ob, y1 - ob, b], [w - oa, y1 - oa, a], [0, 1, 0], '#59636A', [na, nb, nb, na]);
    }
    const e = ze + sgn * D; B.quad([-0.5, IN.floor + 0.01, ze - sgn * 0.08], [0.5, IN.floor + 0.01, ze - sgn * 0.08], [0.5, IN.floor + 0.01, e], [-0.5, IN.floor + 0.01, e], [0, 1, 0], '#8b959c', 0.8); B.quad([-0.5, 3.0, ze], [0.5, 3.0, ze], [0.5, 3.0, e], [-0.5, 3.0, e], [0, -1, 0], '#39424a', 0.8);
    for (const s of [-1, 1]) B.quad([s * 0.42, IN.floor, ze - sgn * 0.05], [s * 0.42, 2.92, ze - sgn * 0.05], [s * 0.5, 2.92, ze], [s * 0.5, IN.floor, ze], [-s, 0, 0], '#59636A', 0.8);
  }
  // הגג: מזגנים, תעלה, ומפנטוגרף על הקרון הראשון עד חוט המגע (5.6 מ')
  const top = PROF[PROF.length - 1][1], units = S.units(L, head, tail, z0, z1);
  for (const [z, l] of units) B.box(0, top + 0.1, z, 1.9, 0.32, l, C.unit, { tx: 0.14, tz: 0.16, ao: 0.55, uv: UV.grill, top: UV.grill });
  B.box(0, top + 0.04, zm, 0.34, 0.14, (z1 - z0) - 1.2, '#8b959c', { ao: 0.7 });
  if (S.panto(head, tail)) {
    const pz = S.pantoZ, y = top + 0.1, j = (y + 5.5) / 2;
    B.box(0, y, pz, 1.5, 0.12, 1.9, '#4b545b', { ao: 0.6 });
    for (const e of [-0.55, 0.55]) for (const q of [-0.7, 0.7]) { B.box(e, y - 0.08, pz + q, 0.14, 0.2, 0.14, '#8E3B2C'); }
    for (const e of [-0.42, 0.42]) { B.beam([e, y + 0.08, pz + 0.75], [e * 0.8, j, pz - 0.75], 0.07, '#39424A'); B.beam([e * 0.8, j, pz - 0.75], [e * 0.55, 5.5, pz + 0.35], 0.055, '#39424A'); }
    B.beam([-0.34, j, pz - 0.75], [0.34, j, pz - 0.75], 0.06, '#39424A'); for (const q of [0.22, 0.48]) B.box(0, 5.53, pz + q, 1.5, 0.05, 0.07, '#2A3036'); for (const e of [-1, 1]) B.beam([e * 0.75, 5.53, pz + 0.35], [e * 0.98, 5.36, pz + 0.35], 0.06, '#D6A52A');
  }
  // מתחת לרצפה: תיבות ציוד ושני בוגים
  B.box(0, 0.62, 0, 2.3, 0.34, L - 2.2, '#262c31', { ao: 0.5 });
  for (const [z, l, u] of [[-2.7, 2.0, UV.gear], [0, 2.6, UV.grill], [2.7, 1.9, UV.gear]]) B.box(0, 0.4, z, 2.5, 0.5, l, '#A9B2B8', { ao: 0.45, uv: u });
  for (const bz of [-L / 2 + 3.4, L / 2 - 3.4]) bogieQ(B, bz, 0.42, 2.1, { n: S.wheelN || 9 });
  const geo = B.build(), uv = geo.attributes.uv, pos = geo.attributes.position, u = UV.roof;
  for (const [m, a, b] of roofFix) for (let i = m; i < m + 6; i++) uv.setXY(i, (u[0] + u[2]) / 2, u[1] + ((pos.getZ(i) - a) / (b - a)) * (u[3] - u[1]));
  geo.boundingSphere.radius += 0.7; // הכנפיים הפתוחות
  return { geo, leaves, signs, plan, L, gap: S.gap, far: farParts(S, L, head, tail, doorZ, z0, z1, units) };
}

function noseInto(B, S, sgn, ze, lamp, signs) {
  const { NOSE } = S, { nosePt, noseN } = noseOf(S), Fs = S.noseF, Rn = S.noseR || 11, nu = S.UV.nose;
  const V = (f, r, s, off = 0) => { const p = [0, 0, 0]; nosePt(f, r, p); const n = off ? noseN(f, r, s, sgn) : null; return n ? [s * p[0] + n[0] * off, p[1] + n[1] * off, ze + sgn * p[2] + n[2] * off] : [s * p[0], p[1], ze + sgn * p[2]]; };
  const uvAt = (f, r) => [nu[0] + (f / NOSE) * (nu[2] - nu[0]), nu[1] + r * (nu[3] - nu[1])];
  const ao = (r) => (r < 0.05 ? 0.5 : r < 0.14 ? 0.8 : 1);
  for (const s of [1, -1]) {
    for (let i = 0; i < Fs.length - 1; i++) for (let j = 0; j < Rn; j++) {
      const f0 = Fs[i], f1 = Fs[i + 1], r0 = j / Rn, r1 = (j + 1) / Rn, a = uvAt(f0, r0), b = uvAt(f1, r1);
      B.quad(V(f0, r0, s), V(f1, r0, s), V(f1, r1, s), V(f0, r1, s), [s * 0.6, 0.5, sgn * 0.5], '#ffffff', [ao(r0), ao(r0), ao(r1), ao(r1)], [a[0], a[1], b[0], b[1]], [noseN(f0, r0, s, sgn), noseN(f1, r0, s, sgn), noseN(f1, r1, s, sgn), noseN(f0, r1, s, sgn)]);
    }
    for (let j = 0; j < Rn; j++) { const p = V(NOSE, j / Rn, s), q = V(NOSE, (j + 1) / Rn, s); B.quad([0, p[1], p[2]], p, q, [0, q[1], q[2]], [0, 0, sgn], S.C.noseCap || '#2f373d', 0.9); }
    // פנסים על המשטח: r שבו המשטח בגובה הרצוי
    const p = [0, 0, 0], rAt = (f, y) => { let a = 0, b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; nosePt(f, m, p); if (p[1] < y) a = m; else b = m; } return a; };
    for (const [fa, fb, ya, yb, k] of S.lamps) for (let i = 0; i < k; i++) { const f0 = fa + ((fb - fa) * i) / k, f1 = fa + ((fb - fa) * (i + 1)) / k; B.quad(V(f0, rAt(f0, ya), s, 0.015), V(f1, rAt(f1, ya), s, 0.015), V(f1, rAt(f1, yb), s, 0.015), V(f0, rAt(f0, yb), s, 0.015), [s * 0.5, 0.2, sgn], '#ffffff', 1, lamp); }
  }
  // מצמד ומפנה מכשולים מתחת לאף, שלט היעד בראש השמשה, ופנס עליון
  const zt = ze + sgn * NOSE; B.box(0, 0.55, zt + sgn * 0.02, 0.34, 0.3, 0.34, '#20262b', { ao: 0.6 }); const zp = zt - sgn * (S.plough || 0.62); B.box(0, 0.34, zp, 1.9, 0.34, 0.12, '#2b3238', { ao: 0.6 }); for (const s of [-1, 1]) B.box(s * 0.72, 0.16, zp + sgn * 0.12, 0.16, 0.2, 0.1, '#1d2226', { ao: 0.7 });
  const pt = [0, 0, 0], top = (f) => { nosePt(f, 1, pt); return pt[1]; }, [f0, f1, w] = S.dest, h = sgn < 0 ? -1 : 1, o = 0.05;
  signs.push(B.n()); B.quad([-w * h, top(f0) + o, ze + sgn * f0], [w * h, top(f0) + o, ze + sgn * f0], [w * h, top(f1) + o, ze + sgn * f1], [-w * h, top(f1) + o, ze + sgn * f1], [0, 0.5, sgn], '#ffffff', 1, signUV(0));
  const q = (f, x) => [x, top(f) + 0.02, ze + sgn * f]; B.quad(q(f1 - 0.14, -0.2), q(f1 - 0.14, 0.2), q(f1 - 0.3, 0.2), q(f1 - 0.3, -0.2), [0, 1, 0], '#ffffff', 1, lamp);
}

// ---------- הגרסה למרחק: צבעי קודקודים בלבד ----------
function farParts(S, L, head, tail, doorZ, z0, z1, units) {
  const B = builder(), G = builder(), LH = builder(), LT = builder(), { HW, NOSE, PROF, DOOR_W, DOOR_Y0, DOOR_Y1, C } = S, { nosePt, noseN } = noseOf(S), wy0 = S.Y_WIN0, wy1 = S.Y_WIN1, dh = DOOR_W / 2 + 0.09, top = PROF[PROF.length - 1][1];
  for (const s of [1, -1]) {
    const X = (x, y, z) => [s * x, y, z], O = [s, 0, 0];
    for (const [x0, y0, x1, y1, c, ao] of S.farRows) B.quad(X(x0, y0, z0), X(x0, y0, z1), X(x1, y1, z1), X(x1, y1, z0), [s, 0.3, 0], c, ao);
    const cuts = [z0]; for (const d of doorZ) cuts.push(d - dh, d + dh); cuts.push(z1);
    for (let c = 0; c < cuts.length; c += 2) {
      const a = cuts[c], b = cuts[c + 1], nw = b - a < 1 ? 0 : Math.round((b - a) / S.pitch), pw = nw ? (b - a) / nw : 0; if (b - a < 1e-3) continue;
      B.quad(X(HW, wy0, a), X(HW, wy0, b), X(HW, wy1, b), X(HW, wy1, a), O, C.band);
      for (let i = 0; i < nw; i++) G.quad(X(HW + 0.02, wy0 + 0.1, a + pw * i + S.post + 0.02), X(HW + 0.02, wy0 + 0.1, a + pw * (i + 1) - S.post - 0.02), X(HW + 0.02, wy1 - 0.08, a + pw * (i + 1) - S.post - 0.02), X(HW + 0.02, wy1 - 0.08, a + pw * i + S.post + 0.02), O, '#5F7C8D', [0.45, 0.45, 1.1, 1.1]);
    }
    for (const d of doorZ) {
      B.quad(X(HW, wy0, d - dh), X(HW, wy0, d + dh), X(HW, wy1, d + dh), X(HW, wy1, d - dh), O, C.band);
      B.quad(X(1.53, DOOR_Y0, d - DOOR_W / 2), X(1.53, DOOR_Y0, d + DOOR_W / 2), X(1.53, DOOR_Y1, d + DOOR_W / 2), X(1.53, DOOR_Y1, d - DOOR_W / 2), O, C.door, [0.8, 0.8, 1, 1]);
      for (const e of [-1, 1]) G.quad(X(1.55, 1.75, d + e * 0.32 - 0.19), X(1.55, 1.75, d + e * 0.32 + 0.19), X(1.55, 2.68, d + e * 0.32 + 0.19), X(1.55, 2.68, d + e * 0.32 - 0.19), O, '#5F7C8D', [0.5, 0.5, 1.1, 1.1]);
    }
  }
  for (const [on, sgn, ze] of [[head, -1, z0], [tail, 1, z1]]) {
    if (!on) { B.quad([-1.35, 0.6, ze], [1.35, 0.6, ze], [1.3, 3.5, ze], [-1.3, 3.5, ze], [0, 0, sgn], '#4d565d', 0.8); B.box(0, 2.02, ze + sgn * 0.2, 2.2, 2.66, 0.42, '#3c444a', { ao: 0.7 }); continue; }
    // רצועות לפי גובה: הצבע נדגם מפונקציית הצבע של החרטום המלא, כך שהגבולות באותו מקום
    const Fs = S.farF, p = [0, 0, 0], n = 7, c = [0, 0, 0], hex = (q) => '#' + q.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const V = (f, r, s) => { nosePt(f, r, p); return [s * p[0], p[1], ze + sgn * f]; }, rs = S.farR;
    for (const s of [1, -1]) {
      for (let i = 0; i < Fs.length - 1; i++) for (let j = 0; j < rs.length - 1; j++) { const f = (Fs[i] + Fs[i + 1]) / 2, r = (rs[j] + rs[j + 1]) / 2, N2 = (a, b) => noseN(a, b, s, sgn); nosePt(f, r, p); S.noseColor(p[0], p[1], p[2], c, true); const h = hex(c); B.quad(V(Fs[i], rs[j], s), V(Fs[i + 1], rs[j], s), V(Fs[i + 1], rs[j + 1], s), V(Fs[i], rs[j + 1], s), [s * 0.6, 0.5, sgn * 0.5], h, j ? 1 : 0.8, null, [N2(Fs[i], rs[j]), N2(Fs[i + 1], rs[j]), N2(Fs[i + 1], rs[j + 1]), N2(Fs[i], rs[j + 1])]); }
      const e = V(NOSE, 0, s), t = V(NOSE, 1, s); B.quad([0, e[1], e[2]], e, [e[0] * 0.8, t[1], t[2]], [0, t[1], t[2]], [0, 0, sgn], '#2f373d');
      const Q = sgn < 0 ? LH : LT, [fa, fb, ya, yb] = S.lamps[0], rAt = (f, y) => { let a = 0, b = 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; nosePt(f, m, p); if (p[1] < y) a = m; else b = m; } return a; }, a = V(fa, rAt(fa, ya), s), b = V(fb, rAt(fb, ya), s);
      Q.quad([a[0] + s * 0.05, ya - 0.05, a[2]], [b[0] + s * 0.05, ya - 0.05, b[2] + sgn * 0.05], [b[0], yb + 0.05, b[2] + sgn * 0.05], [a[0] + s * 0.02, yb + 0.05, a[2]], [s * 0.6, 0, sgn], sgn < 0 ? '#fffdf2' : '#c81c12');
    }
    void n;
  }
  for (const [z, l] of units) B.box(0, top + 0.1, z, 1.9, 0.32, l, '#99a2a8', { tx: 0.14, tz: 0.16, ao: 0.6 });
  if (S.panto(head, tail)) { const z = S.pantoZ, y = top + 0.1, j = (y + 5.5) / 2; B.box(0, y, z, 1.5, 0.12, 1.9, '#4b545b'); B.beam([0, y + 0.08, z + 0.75], [0, j, z - 0.75], 0.14, '#39424A'); B.beam([0, j, z - 0.75], [0, 5.5, z + 0.35], 0.12, '#39424A'); B.box(0, 5.53, z + 0.35, 1.8, 0.07, 0.3, '#2A3036'); }
  B.box(0, 0.5, 0, 2.4, 0.5, L - 9, '#565f66', { ao: 0.5 });
  for (const bz of [-L / 2 + 3.4, L / 2 - 3.4]) B.box(0, 0.4, bz, 2.1, 0.62, 3.0, '#343b41', { ao: 0.5 });
  const out = [{ g: B.build() }, { g: G.build(), glow: 3 }]; if (LH.n()) out.push({ g: LH.build(), glow: 1 }); if (LT.n()) out.push({ g: LT.build(), glow: 2 });
  return out;
}

/** כותב את תא השלט של תחנה i לכל שלטי הקרון */
export function setSigns(geo, signs, i) {
  const u = signUV(i), uv = geo.attributes.uv, T = [[u[0], u[1]], [u[2], u[1]], [u[2], u[3]], [u[0], u[1]], [u[2], u[3]], [u[0], u[3]]];
  for (const s of signs) { // הסדר ברשת: 0,1,2,0,2,3 או הפוך (0,2,1,0,3,2)
    const flip = geo.userData.signFlip && geo.userData.signFlip.has(s), O = flip ? [0, 2, 1, 0, 5, 2] : [0, 1, 2, 0, 2, 5];
    for (let k = 0; k < 6; k++) uv.setXY(s + k, T[O[k]][0], T[O[k]][1]);
  }
  uv.needsUpdate = true;
}
/** הכנה: אילו שלטים נכתבו בסדר הפוך (לפי תא 0) */
export function prepSigns(geo, signs) {
  const u = signUV(0), uv = geo.attributes.uv, S = new Set(); for (const s of signs) if (Math.abs(uv.getY(s + 1) - u[3]) < 1e-6) S.add(s); geo.userData.signFlip = S;
}
