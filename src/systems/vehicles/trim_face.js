// כלי רכב — חזית ואחור של הגוף החדש (r9-cars): משפחות של גריל, פתח תחתון, פתחי צד, שפה תחתונה, מראה ואחור. נבנה לדגמים שיש להם
// ds.nu (specs_body.js), באותם חומרים ובאותן רשתות. x — חלק מהרוחב W; y — חלק מהגובה בין התחתית (0) לשפת מכסה המנוע (1), ומאחור עד קו הזנב.
import { curve } from './body.js';
import { lin, LG } from './geo.js';
const lerp = (a, b, t) => a + (b - a) * t;
const DRL = { c: [1, 1, 1], mr: [0, 0.3], g: LG.head }; // פס אור יום: לבן גם כשהוא כבוי
const FW = [0, 0, -1], RW = [0, 0, 1];
export const faceY = (dm) => (f) => dm.gc + (dm.nose - dm.gc) * f;
export const backY = (S) => (f) => S.gc + (Math.min(S.tail, S.belt + 0.04) - S.gc) * f;

/** הגריל בתוכנית הפנסים (lamps.js) — אותם מספרים לכל רמות הפירוט */
export function grillePlan(S, info) {
  const g = (info.ds.face || {}).g;
  if (!g) return { s: 'none', w: 0, y0: info.d.nose - 0.2, y1: info.d.nose - 0.2 };
  const Y = faceY(info.d);
  return { s: 'face', w: g.w * S.W, y0: Y(g.y[0]), y1: Y(g.y[1]), pts: g.pts || [[0, 1], [1, 1]] };
}
export const grilleX = (GP) => (u, v) => (u - 0.5) * 2 * GP.w * curve(GP.pts, v);
// מרובע חופשי על הפח: פינות [x, y] — תחתון פנימי, תחתון חיצוני, עליון פנימי, עליון חיצוני
const quadF = (F, c, sx) => (u, v) => F(sx * lerp(lerp(c[0][0], c[1][0], u), lerp(c[2][0], c[3][0], u), v), lerp(lerp(c[0][1], c[1][1], u), lerp(c[2][1], c[3][1], u), v));
const grow = (c, e) => [[c[0][0] - e, c[0][1] - e], [c[1][0] + e, c[1][1] - e], [c[2][0] - e, c[2][1] + e], [c[3][0] + e, c[3][1] + e]];

export function faceFront(h) {
  const { S, info, B, F, LP, patch, disc, A, L_HEAD, ybF, plateFront, headAt } = h, W = S.W, D = B.detail, fc = info.ds.face || {}, Y = faceY(info.d);
  const GP = LP.grille, g = fc.g, clad = (info.ds.feat || []).includes('cladding');
  const mat = { chrome: A.chrome, gloss: A.gloss, frame: A.frame, silver: A.silver };
  // שפה תחתונה כהה ונקייה לכל הרוחב (ברכב פנאי — גבוהה, עם מגן כסוף באמצע)
  const lipH = clad ? 0.1 : 0.03; // (הפס הכהה עצמו — בשיידר הצבע, trim.js · liveryBands)
  if (fc.skid) patch(D, (u, v) => F((u - 0.5) * 2 * W * lerp(0.2, 0.25, v), ybF + 0.012 + v * (lipH - 0.02)), 4, 1, 0.011, A.silver, FW);
  // ---- גריל ----
  if (g) {
    const gx = grilleX(GP), gf = (e) => (u, v) => F(gx(u, v) * (1 + e / GP.w), lerp(GP.y0 - e, GP.y1 + e, v)), nv = g.pts && g.pts.length > 2 ? 4 : 2;
    if (g.frame !== 'none') patch(D, gf(g.fw || 0.018), 10, nv, 0.006, mat[g.frame] || A.gloss, FW);
    patch(D, gf(0), 10, nv, 0.012, g.fill === 'solid' ? A.gloss : A.grille, FW);
    const bar = mat[g.bar] || A.metalD, n = g.n || 0, t = g.t || 0.012;
    if (g.fill === 'bars') for (let k = 1; k <= n; k++) { const v = k / (n + 1); patch(D, (u, q) => F(gx(u, v) * 0.97, lerp(GP.y0, GP.y1, v) + (q - 0.5) * t), 6, 1, 0.016, bar, FW); }
    if (g.fill === 'vert') for (let k = 1; k <= n; k++) patch(D, (q, v) => F(gx(k / (n + 1), v) + (q - 0.5) * t, lerp(GP.y0 + 0.008, GP.y1 - 0.008, v)), 1, 2, 0.017, bar, FW);
    if (g.fill === 'mesh') {
      for (let k = 1; k <= 3; k++) patch(D, (u, q) => F(gx(u, k / 4) * 0.97, lerp(GP.y0, GP.y1, k / 4) + (q - 0.5) * 0.007), 4, 1, 0.011, A.satin, FW);
      for (let k = 1; k < 9; k++) patch(D, (q, v) => F(gx(k / 9, v) + (q - 0.5) * 0.008, lerp(GP.y0, GP.y1, v)), 1, 1, 0.011, A.satin, FW);
    }
    if (g.wing) for (const sx of [-1, 1]) patch(D, (u, q) => F(sx * lerp(GP.w * curve(GP.pts, 0.9) + 0.02, LP.head.x0 + 0.05, u), lerp(GP.y1 - 0.01, LP.head.yb + 0.01, u) + (q - 0.5) * 0.02), 3, 1, 0.012, mat[g.frame] || A.gloss, FW); // קו שממשיך מהגריל אל הפנס
    if (g.logo !== 0) { const p = F(0, lerp(GP.y0, GP.y1, g.logo || 0.55)); disc(D, [p[0], p[1], p[2] - 0.016], FW, 0.04, A.chrome, 14, 0.026); }
  } else if (fc.logo !== 0) { const p = F(0, info.d.nose - 0.075); disc(D, [p[0], p[1], p[2] - 0.006], FW, 0.036, A.chrome, 14, 0.024); }
  // ---- פתח תחתון (טרפז אחד נקי) ----
  const lo = fc.low;
  if (lo) {
    const y0 = Math.max(ybF + lipH + 0.012, Y(lo.y[0])), y1 = Y(lo.y[1]), lf = (e) => (u, v) => F((u - 0.5) * 2 * (W * lerp(lo.w[0], lo.w[1], v) + e), lerp(y0 - e, y1 + e, v) + (lo.sm || 0) * Math.pow(Math.abs(u - 0.5) * 2, 2) * (1 - v));
    if (y1 > y0 + 0.03) {
      if (lo.frame !== 'none') patch(D, lf(0.012), 10, 2, 0.005, mat[lo.frame] || A.gloss, FW);
      patch(D, lf(0), 10, 2, 0.008, A.grille, FW);
      for (let k = 1; k <= (lo.n || 0); k++) { const v = k / (lo.n + 1); patch(D, (u, q) => F((u - 0.5) * 1.95 * W * lerp(lo.w[0], lo.w[1], v), lerp(y0, y1, v) + (q - 0.5) * 0.01), 6, 1, 0.011, A.satin, FW); }
    }
  }
  // ---- פתחי צד / פנס תחתון ----
  const du = fc.duct;
  if (du) for (const sx of [-1, 1]) {
    const lim = (x, y) => Math.min(x * W, LP.wAtF(y) * 0.95), c = du.c.map(([x, f]) => [lim(x, Y(f)), Math.max(ybF + lipH + 0.01, Y(f))]);
    patch(D, quadF(F, grow(c, 0.01), sx), 4, 3, 0.005, mat[du.frame] || A.gloss, FW); patch(D, quadF(F, c, sx), 4, 3, 0.008, A.grille, FW);
    if (du.lamp) { // הפנס הראשי בפגוש: אותה עדשה עם עומק בשיידר
      const m = (k0, k1, a, b) => (u, v) => { const uu = lerp(k0, k1, u), vv = lerp(a, b, v); return quadF(F, c, sx)(uu, vv); }, q = du.lamp;
      patch(B.lights, m(q[0], q[1], q[2], q[3]), 4, 2, 0.0125, L_HEAD, FW, (u, v) => [u, v]);
      const p = quadF(F, c, sx)((q[0] + q[1]) / 2, (q[2] + q[3]) / 2); headAt.push([[p[0], p[1], p[2] - 0.03], FW]);
    } else if (du.fog) patch(B.lights, (u, v) => quadF(F, c, sx)(lerp(0.2, 0.85, u), lerp(0.42, 0.68, v)), 4, 1, 0.0125, { ...L_HEAD, c: lin('#c8d0d6') }, FW);
    else if (du.drl) patch(B.lights, (u, v) => quadF(F, c, sx)(0.82 + u * 0.12, lerp(0.08, 0.92, v)), 1, 3, 0.0125, DRL, FW);
  }
  // ---- מקטעי אור חופשיים: [x0,y0, x1,y0', x0,y1, x1,y1'] — תחתון פנימי, תחתון חיצוני, עליון פנימי, עליון חיצוני ----
  for (const q of fc.drl || []) for (const sx of [-1, 1]) { const c = [[q[0], q[1]], [q[2], q[3]], [q[4], q[5]], [q[6], q[7]]].map(([x, f]) => [Math.min(x * W, LP.wAtF(Y(f)) * 0.97), Y(f)]); patch(B.lights, quadF(F, c, sx), 3, 2, 0.016, DRL, FW); }
  const py = Y(fc.plate != null ? fc.plate : 0.3);
  plateFront(-0.26, 0.26, py, py + 0.11);
}

// האחור: שקע ללוחית, קו פגוש, חלק תחתון כהה וצר, וקו מעל הלוחית
export function faceRear(h) {
  const { S, info, B, R, LP, patch, A, ybR, rpy, feat, wAtR } = h, W = S.W, D = B.detail, bk = info.ds.back || {}, clad = feat.has('cladding');
  const lo = bk.low != null ? bk.low : clad ? 0.22 : 0.15, y0 = ybR + 0.004, dy = Math.min(lo, rpy - 0.035 - y0);
  if (!feat.has('diffuser')) {
    patch(D, (u, v) => R((u - 0.5) * 2 * W * lerp(0.36, 0.31, v), lerp(y0, y0 + dy, v)), S.nu.smooth ? 14 : 10, S.nu.smooth ? 3 : 2, S.nu.smooth ? 0.01 : 0.006, A.trim, RW);
    if (bk.skid) patch(D, (u, v) => R((u - 0.5) * 2 * W * 0.24, y0 + 0.012 + v * dy * 0.6), 4, 1, 0.011, A.silver, RW);
  }
  // מסגרת הלוחית ופס מעליה (כרום / שחור מבריק), וקו הפגוש
  const bar = { chrome: A.chrome, gloss: A.gloss }[bk.bar || 'gloss'], bw = (bk.bw || 0.18) * W;
  if (bk.bar !== 'none' && (!LP.tail.bar || LP.tail.yb - rpy > 0.2)) patch(D, (u, v) => R((u - 0.5) * 2 * bw, rpy + 0.138 + v * 0.024), 6, 1, 0.012, bar, RW);
  for (const q of bk.rl || []) for (const sx of [-1, 1]) { const Yb = backY(S), c = [[q[0], q[1]], [q[2], q[3]], [q[4], q[5]], [q[6], q[7]]].map(([x, f]) => [Math.min(x * W, wAtR(Yb(f)) * 0.98), Yb(f)]); patch(B.lights, quadF(R, c, sx), 2, 2, 0.012, h.L_TAIL, RW, (u, v) => [u, v]); }
  if (bk.panel) { const Yb = backY(S), [w, f0, f1] = bk.panel; patch(D, (u, v) => R((u - 0.5) * 2 * w * W, lerp(Yb(f0), Yb(f1), v)), 10, 1, 0.004, A.gloss, RW); }
  const ys = rpy + (bk.seam != null ? bk.seam : -0.045), xs = wAtR(ys) * 0.94;
  if (bk.seam !== false) patch(D, (u, v) => R((u - 0.5) * 2 * xs, ys + (v - 0.5) * 0.009), 16, 1, 0.002, A.gloss, RW);
}
// מראה: קליפה מעוגלת אחת בצבע הרכב, זכוכית אחורה ורגל דקה
export function faceMirror(h, sx) {
  const { S, info, B, SD, md, A, paint, amberL, patch } = h, big = S.big, y0 = S.belt + (big ? 0.12 : 0.015), p = SD(md, y0 + 0.02, sx), D = B.detail;
  const mh = big ? info.ds.mirH || 0.15 : 0.062, mw = big ? 0.17 : 0.2, cy = y0 + mh + 0.045, xa = sx * (Math.max(p[0] * sx + 0.055, S.nu.y0 ? 0 : S.W / 2 - 0.07) + (info.ds.mirX || 0)), arm = Math.abs(xa - p[0]), cz = p[2] + 0.055, xb = xa + sx * mw, f = big ? 0.085 : 0.07;
  B.shell.sweep([[xa, cy - 0.006, cz], [xa + sx * mw * 0.3, cy, cz + 0.004], [xa + sx * mw * 0.75, cy + 0.004, cz + 0.014], [xb, cy + 0.002, cz + 0.034]], [[mh * 0.72, f * 0.72, 3], [mh, f, 3], [mh, f * 0.95, 3], [mh * 0.66, f * 0.6, 3]], paint, { seg: 10, cap0: 'flat', cap1: true, ref: [0, 1, 0] });
  D.box((p[0] + xa) / 2, y0 + 0.03, cz - 0.005, arm + 0.05, 0.035, 0.06, A.gloss);
  const q = (x, y) => [xa + sx * x * mw, cy + y * mh, cz + f * 0.92 + 0.014 * x + 0.006], P = [q(0.08, -0.72), q(0.95, -0.68), q(0.95, 0.72), q(0.08, 0.76)];
  if (sx > 0) D.quad(P[0], P[1], P[2], P[3], A.mirror); else D.quad(P[1], P[0], P[3], P[2], A.mirror);
  patch(B.lights, (u, v) => [xa + sx * mw * (0.42 + u * 0.4), cy - mh * 0.1 + v * mh * 0.16, cz - f * (0.99 - 0.12 * u) + 0.012 * u], 2, 1, 0.004, amberL(sx), FW);
}
/** רמת הביניים: גריל בצורתו, מסגרת, ופתח תחתון */
export function faceLod(h) {
  const { S, info, B, F, R, LP, patch, fixed } = h, fc = info.ds.face || {}, g = fc.g, W = S.W, Y = faceY(info.d), GP = LP.grille, bl = fixed('#0b0c0e');
  if (g) { const gx = grilleX(GP), nv = g.pts && g.pts.length > 2 ? 2 : 1; if (g.frame === 'chrome' || g.frame === 'silver') patch(B.shell, (u, v) => F(gx(u, v) * 1.06, lerp(GP.y0 - 0.018, GP.y1 + 0.018, v)), 2, nv, 0.006, fixed('#c9ced3'), FW); patch(B.shell, (u, v) => F(gx(u, v), lerp(GP.y0, GP.y1, v)), S.nu.smooth && !h.far ? 4 : 2, S.nu.smooth ? 1 : nv, S.nu.smooth && h.far ? 0.06 : 0.03, bl, FW); }
  if (h.far) return;
  for (const q of fc.drl || []) for (const sx of [-1, 1]) patch(B.lights, quadF(F, [[q[0], q[1]], [q[2], q[3]], [q[4], q[5]], [q[6], q[7]]].map(([x, f]) => [x * W * 0.98, Y(f)]), sx), 1, 1, 0.026, DRL, FW);
  for (const q of (info.ds.back || {}).rl || []) for (const sx of [-1, 1]) patch(B.lights, quadF(R, [[q[0], q[1]], [q[2], q[3]], [q[4], q[5]], [q[6], q[7]]].map(([x, f]) => [x * W * 0.98, backY(S)(f)]), sx), 1, 1, 0.016, h.L_TAIL, RW);
  // רמה 2: רק הגריל — זה מה שמבדיל דגם מדגם מרחוק
  if (fc.low && !fc.low.own) patch(B.shell, (u, v) => F((u - 0.5) * 2 * W * lerp(fc.low.w[0], fc.low.w[1], v), lerp(Y(fc.low.y[0]), Y(fc.low.y[1]), v)), 2, fc.low.nv || 1, info.ds.a ? 0.026 : 0.008, bl, FW);
  if (fc.duct && fc.duct.lamp) for (const sx of [-1, 1]) { const c = fc.duct.c.map(([x, f]) => [x * W * 0.95, Y(f)]); patch(B.lights, quadF(F, c, sx), 1, 1, 0.014, h.L_HEAD, FW, (u, v) => [u, v]); }
  void LG;
}
