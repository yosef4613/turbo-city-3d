// r9-cars-c · קבוצה 1: ספורט, קופה עם מנוע מאחור, קופה קטנה עם מנוע באמצע, ורודסטר חשמלי. כל דגם — גוף, פנים, אחור, פנסים וחישוק משלו.

const lp = (a, b, t) => a + (b - a) * t;
// ---- עזרים לפרטים (כל הקואורדינטות במטרים; sx — צד) ----
// מרובע חופשי על החזית / האחור: פינות [x, y] — תחתון פנימי, תחתון חיצוני, עליון פנימי, עליון חיצוני
const q4 = (F, sx, c) => (u, v) => F(sx * lp(lp(c[0][0], c[1][0], u), lp(c[2][0], c[3][0], u), v), lp(lp(c[0][1], c[1][1], u), lp(c[2][1], c[3][1], u), v));
// צורה בין שני קווים: תחתון ועליון, כל אחד רשימת [x, y] באותו אורך
const span = (F, sx, B, T) => (u, v) => { const n = B.length - 1, q = Math.min(n - 1e-6, u * n), i = Math.floor(q), t = q - i, a = [lp(B[i][0], B[i + 1][0], t), lp(B[i][1], B[i + 1][1], t)], b = [lp(T[i][0], T[i + 1][0], t), lp(T[i][1], T[i + 1][1], t)]; return F(sx * lp(a[0], b[0], v), lp(a[1], b[1], v)); };
// פס ברוחב w לאורך קו שבור (מוליך אור), עם פינות מחוברות
const band = (F, sx, P, w) => { const n = P.length - 1, N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], d1 = i ? [p[0] - a[0], p[1] - a[1]] : [b[0] - p[0], b[1] - p[1]], d2 = i < n ? [b[0] - p[0], b[1] - p[1]] : d1, l1 = Math.hypot(...d1), l2 = Math.hypot(...d2), m = [-(d1[1] / l1 + d2[1] / l2), d1[0] / l1 + d2[0] / l2], l = Math.hypot(...m), k = Math.min(1.6, 1 / Math.max(0.2, (m[1] * d1[0] - m[0] * d1[1]) / (l * l1))); return [(m[0] / l) * k, (m[1] / l) * k]; });
  return (u, v) => { const q = Math.min(n - 1e-6, u * n), i = Math.floor(q), t = q - i, s = (v - 0.5) * w; return F(sx * (lp(P[i][0], P[i + 1][0], t) + s * lp(N[i][0], N[i + 1][0], t)), lp(P[i][1], P[i + 1][1], t) + s * lp(N[i][1], N[i + 1][1], t)); }; };
const S2 = [-1, 1];
// פרט שיושב על הדלת הקדמית: נפתח איתה (רק בקרוב)
const onDoor = (h, sx, fn) => { const D = h.B.detail, n = D.n; fn(); for (let i = n; i < D.n; i++) D._grp[i] += sx < 0 ? 100 : 200; };
// רמה 1: הלוחית הקדמית מעל הסבכה (y — התחתית שלה)
const plate1 = (h, y) => h.lod === 1 && h.patch(h.B.lights, (u, v) => h.F((u - 0.5) * 0.52, y + v * 0.11), 1, 1, 0.045, { c: [1, 1, 1], mr: [0, 0.38], g: h.LG.plateF }, h.FW, (u, v) => [1 - u, v]);
// שפת זנב בצבע הרכב: מתחילה מאחורי קו המכסה (לא חוצה אותו), עולה, ונשברת חד אל הדופן האחורית. hw — חצי רוחב, y0 — הגובה על הדופן, up — העלייה
const lipR = (h, hw, y0, up, out, nu) => {
  const { put, R, T, S, L } = h, d1 = L - Math.max(0.06, S.recTopR) + 0.005, X = (u) => (u - 0.5) * 2 * hw, lift = (u) => up * (1 - Math.pow(Math.abs(u - 0.5) * 2, 4)) + 0.002;
  const base = (u) => R(X(u), y0), front = (u) => { const b = base(u); return T(Math.min(d1, b[2] + L / 2 - 0.05), X(u)); }, edge = (u) => { const b = base(u), f = front(u); return [b[0], f[1] + lift(u), b[2] + out]; };
  put('paint', (u, v) => { const a = front(u), b = edge(u); return [a[0], lp(a[1] + 0.002, b[1], v), lp(a[2], b[2], v)]; }, nu, nu > 8 ? 2 : 1, 0, h.UP);
  put('paint', (u, v) => { const a = base(u), b = edge(u); return [a[0], lp(a[1], b[1], v), lp(a[2] + 0.002, b[2], v)]; }, nu, 1, 0, h.RW);
};

// ---- ספורט: קופה 2+2 קטנה עם מנוע מלפנים (Toyota GR86) ----
const sport = {
  t: { tyre: 0.25, doors: [[1.52, 2.86, 0.2, 1.2]] },
  d: { L: 4.27, W: 1.79, H: 1.31, wb: 2.575, of: 0.855, hood: 1.5, ws: 0.66, roof: 0.7, rw: 0.9, nose: 0.64, belt: 0.94, tail: 0.99, gc: 0.12, wd: 0.68 },
  ds: {
    tumble: 0.2, fl: 2.2, feat: ['lip'], rim: 'c1ten', hl: 'slim', tl: 'L', noTail: 1, lid: 1, qwin: [2.83, 3.31],
    nu: {
      top: [[0, 0.6], [0.14, 0.655], [0.5, 0.765], [0.95, 0.85], [1.5, 0.925, 1], [1.85, 1.125], [2.16, 1.258], [2.44, 1.308], [2.8, 1.278], [3.3, 1.125], [3.76, 0.975, 1], [3.95, 0.968], [4.16, 0.995], [4.27, 1.0]],
      sh: [[0, 0.58], [0.2, 0.68], [0.55, 0.775], [0.88, 0.81], [1.5, 0.875], [2.4, 0.905], [2.9, 0.935], [3.4, 0.95], [3.76, 0.935], [4.27, 0.925]],
      wid: [[0, 0.985], [0.86, 1], [1.7, 0.965], [2.4, 0.965], [3.43, 1], [4.27, 0.97]],
      fr: [[0, 0.09], [0.2, 0.02], [0.42, 0], [0.7, 0.03], [0.9, 0.08], [1, 0.14]], bk: [[0, 0.12], [0.3, 0.03], [0.48, 0], [0.72, 0.025], [0.9, 0.05], [1, 0.12]],
      zf: 0.62, pf: 2.4, zr: 0.36, pr: 3.3, liftF: 0.03, liftR: 0.1, tuck: 0.08, waist: 0.02, fend: 0.03, hip: 0.035, less: [0, 0, 1], side: { lo: [0.2, 0.34], hi: [0.72, 0.8], a: 0.03, haunch: 0.06 }, rC: 0.085, crown: [0.03, 0.02, 0.02],
      bow: 0.16, bowR: 0.12, ridge: 0.3, sill: 0.09,
    },
    face: { g: { w: 0.3, y: [0.12, 0.58], pts: [[0, 0.8], [0.45, 1], [1, 0.84]], frame: 'gloss', fill: 'mesh', logo: 0 }, duct: { c: [[0.36, 0.13], [0.445, 0.17], [0.4, 0.5], [0.462, 0.62]] }, plate: 0.2 }, back: { bar: 'none', low: 0.2 }, lamp: { hT: [[0, 0.7], [0.5, 0.96], [1, 1.1]], hB: [[0, 0.3], [0.4, 0], [1, 0.3]], hh: 0.11, hx0: 0.43, pr: 0.46 },
  },
};
// פנס אחורי בצורת C (פתוח פנימה) בתוך עדשה כהה, פתח אוורור מאחורי הגלגל הקדמי
const sportParts = (h) => {
  const { put, R, SD, lod, LP, S, W } = h, x1 = LP.wAtR(0.8) * (lod ? 0.9 : 0.955), B = [[0.5, 0.79], [0.6, 0.71], [x1, 0.7]], T = [[0.47, 0.862], [0.6, 0.87], [x1, 0.872]];
  for (const sx of S2) {
    if (lod) { put('tail', span(R, sx, B, T), lod > 1 ? 1 : 4, 1, 0.03, h.RW); if (lod === 1) put('#14080a', q4(R, sx, [[0.5, 0.745], [0.72, 0.745], [0.48, 0.835], [0.72, 0.835]]), 1, 1, 0.038, h.RW); continue; }
    put('gloss', span(R, sx, B, T), 8, 3, 0.005, h.RW);
    put('tailLed', band(R, sx, [[0.5, 0.846], [0.62, 0.853], [x1 - 0.03, 0.856], [x1 - 0.036, 0.722], [0.62, 0.732]], 0.02), 8, 1, 0.011, h.RW);
    put('tail', q4(R, sx, [[0.6, 0.755], [0.7, 0.75], [0.57, 0.83], [0.7, 0.838]]), 2, 1, 0.009, h.RW, (u, v) => [u, v]);
    put(sx < 0 ? 'indL' : 'indR', q4(R, sx, [[0.715, 0.8], [x1 - 0.065, 0.803], [0.715, 0.838], [x1 - 0.062, 0.842]]), 1, 1, 0.009, h.RW);
    put('rev', q4(R, sx, [[0.715, 0.752], [x1 - 0.066, 0.75], [0.715, 0.785], [x1 - 0.065, 0.788]]), 1, 1, 0.009, h.RW);
    const p = R(sx * 0.7, 0.79); h.flare([p[0], p[1], p[2] + 0.03], h.RW, 0.3, h.LG.tail, h.LIGHT_COLORS[1]);
  }
  plate1(h, 0.224);
  if (lod < 2) lipR(h, 0.66, 0.925, 0.024, 0.014, lod ? 6 : 16);
  if (lod < 2) for (const sx of S2) put('gloss', (u, v) => SD(1.275 + v * 0.05 + u * lp(0.05, 0.11, v), lp(0.4, 0.63, v), sx), 1, lod ? 1 : 3, 0.005, [sx, 0, 0]);
};

// ---- קופה עם מנוע מאחור (Porsche 911): פנסים עגולים זקופים על כנפיים גבוהות, מכסה נמוך ביניהן, וקו גג אחד רצוף עד הזנב ----
const rearsport = {
  t: { tyre: 0.29, doors: [[1.8, 3.1, 0.2, 1.2]] },
  d: { L: 4.52, W: 1.88, H: 1.3, wb: 2.45, of: 0.96, hood: 1.4, ws: 0.64, roof: 0.66, rw: 0.86, nose: 0.62, belt: 0.88, tail: 0.82, gc: 0.115, wd: 0.7 },
  ds: { frunk: { w: [0.36, 0.5] },
    tumble: 0.23, fl: 2.4, feat: ['quad'], rim: 'c1twin', hl: 'round', tl: 'line', noHead: 1, noTail: 1, lid: 1, qwin: [2.79, 3.3],
    nu: {
      top: [[0, 0.5], [0.2, 0.63], [0.5, 0.722], [0.95, 0.8], [1.4, 0.885, 1], [1.72, 1.085], [2.02, 1.23], [2.34, 1.297], [2.7, 1.278], [3.1, 1.19], [3.56, 1.04], [3.95, 0.91], [4.25, 0.825], [4.52, 0.74]],
      sh: [[0, 0.5], [0.16, 0.6], [0.36, 0.71], [0.62, 0.765], [0.95, 0.79], [1.4, 0.85], [2.2, 0.885], [3.0, 0.915], [3.4, 0.92], [3.8, 0.855], [4.2, 0.765], [4.52, 0.67]],
      wid: [[0, 0.95], [0.96, 0.968], [1.7, 0.93], [2.5, 0.93], [3.41, 1], [4.52, 0.97]],
      fr: [[0, 0.08], [0.2, 0.02], [0.42, 0], [0.65, 0.04], [0.85, 0.11], [1, 0.2]], bk: [[0, 0.12], [0.3, 0.02], [0.48, 0], [0.7, 0.045], [0.86, 0.1], [1, 0.18]],
      zf: 0.58, pf: 2.7, zr: 0.62, pr: 2.4, liftF: 0.03, liftR: 0.12, tuck: 0.1, waist: 0.03, side: { lo: [0.22, 0.26], hi: [0.7, 0.74], a: 0.026, haunch: 0.12 }, rC: 0.095, crown: [0.02, 0.02, 0.03], lipL: 0.3,
      bow: 0.17, bowR: 0.1, less: [1, 2, 1], sill: 0.08,
    },
    face: { g: { w: 0.2, y: [0.1, 0.3], pts: [[0, 1], [1, 0.9]], frame: 'none', fill: 'bars', bar: 'satin', n: 1, logo: 0 }, duct: { c: [[0.25, 0.1], [0.435, 0.14], [0.27, 0.36], [0.45, 0.42]] }, drl: [[0.28, 0.45, 0.44, 0.52, 0.28, 0.485, 0.44, 0.56]], plate: 0.4 }, back: { bar: 'none', low: 0.19 }, lamp: { hc: [0.66], hy: 0.66, hr: 0.11, pr: 0.42 },
  },
};
// פנס עגול "עומד": גוף בצבע הרכב שבולט מהכנף, טבעת, קערה כהה, עדשה וארבע נקודות אור. c — המרכז, n — הכיוון, r — הרדיוס
const frame = (n) => { const l = Math.hypot(...n), w = n.map((x) => x / l), a = Math.hypot(w[2], w[0]), u = [-w[2] / a, 0, w[0] / a], v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]]; return { w, u, v }; };
const podLamp = (h, sx, c, n0, r, o = {}) => {
  const { put, lod } = h, n = [n0[0] * sx, n0[1], n0[2]], { w, u, v } = frame(n), P = (q, t, e) => { const a = Math.cos(t) * q, b = Math.sin(t) * q; return [0, 1, 2].map((k) => c[k] * (k ? 1 : sx) + u[k] * a + v[k] * b + w[k] * e); }, TAU = Math.PI * 2, seg = lod ? 10 : o.seg || 18;
  const ring = (m, q0, q1, e0, e1, off, nv = 1) => put(m, (s, t) => P(lp(q0, q1, t), s * TAU, lp(e0, e1, t)), seg, nv, off, w);
  if (o.pod !== 0) for (let k = 0; k < (lod ? 4 : 6); k++) { const K = lod ? 4 : 6, a0 = (k / K) * TAU, m = P(1, a0 + TAU / K / 2, 0), m0 = P(0, 0, 0), wn = m.map((x, i) => x - m0[i]); put('paint', (s, t) => P(r * lp(1.42, 1.09, Math.sqrt(t)), a0 + (s * TAU) / K, lp(-0.2, 0.004, t * t)), lod ? 1 : 3, lod ? 1 : 3, 0, wn); }
  if (lod) { h.disc('drl', P(0, 0, 0.03), w, r * 1.02, lod > 1 ? 6 : 10); return; }
  h.disc('gloss', P(0, 0, 0.004), w, r * 1.1, seg, r * 0.95);
  h.disc('housing', P(0, 0, 0.004), w, r * 0.97, seg);
  h.disc('head', P(0, 0, 0.008), w, r * 0.42, o.seg || 14); if (!(o.seg < 14)) h.disc('chrome', P(0, 0, 0.007), w, r * 0.5, 14, r * 0.42);
  if (o.ring) { h.disc('drl', P(0, 0, 0.009), w, r * 0.94, seg, r * 0.8); h.disc('chrome', P(0, 0, 0.0065), w, r * 0.78, seg, r * 0.55); }
  else for (let k = 0; k < 4; k++) h.disc('drl', P(r * 0.7, TAU * (k / 4 + 0.125), 0.009), w, r * 0.13, 8);
  if (o.ind !== 0) put(sx < 0 ? 'indL' : 'indR', (s, t) => P(r * lp(0.84, 0.92, t), TAU * (0.55 + s * 0.4), 0.008), 8, 1, 0, w);
  h.patch(h.B.glass, (s, t) => P(r * 0.99 * lp(0.05, 1, t), s * TAU, 0.012 + 0.016 * (1 - t * t)), o.seg || 14, o.seg < 14 ? 1 : 2, 0, { t: 0 }, w);
  h.flare(P(0, 0, 0.04), w, 0.42, h.LG.head, h.LIGHT_COLORS[0]);
};
const rearParts = (h) => {
  const { put, F, R, T, lod, LP, S } = h, x1 = LP.wAtR(0.76) * (lod ? 0.88 : 0.95);
  for (const sx of S2) { const p = F(sx * 0.672, 0.682); podLamp(h, sx, [0.668, 0.686, p[2] - 0.024], [0.16, 0.48, -1], 0.121); }
  // סוף החלון האחורי מתחדד לטיפה: פח מעל הפינה העליונה
  if (lod < 2) for (const sx of S2) put('paint', (u, v) => { const d = lp(2.96, 3.315, u), P = S.section(d).pts, y1 = P[16][1]; return h.SD(d, lp(lp(P[15][1], P[11][1] + 0.012, Math.pow(u, 1.5)), y1, v), sx); }, lod ? 2 : 6, 1, 0.005, [sx, 0, 0]);
  const Y = (x) => 0.755 + 0.018 * Math.pow(Math.abs(x) / x1, 2);
  if (!lod) put('gloss', (u, v) => { const x = (u - 0.5) * 2 * x1; return R(x, Y(x) - 0.026 + v * 0.052); }, 16, 1, 0.004, h.RW);
  put('tailLed', (u, v) => { const x = (u - 0.5) * 2 * x1 * 0.985, k = lod ? 0.026 : 0.009 + 0.009 * Math.pow(Math.abs(u - 0.5) * 2, 3); return R(x, Y(x) + (v - 0.5) * 2 * k); }, lod > 1 ? 4 : lod ? 8 : 18, 1, lod ? 0.025 : 0.009, h.RW);
  if (lod < 2) { // מכסה המנוע: פתח כהה מתחת לשמשה עם צלעות לאורך
    const X = (v) => lp(0.5, 0.4, v), D = (v) => lp(3.61, 3.93, v);
    put('grille', (u, v) => T(D(v), (u - 0.5) * 2 * X(v)), lod ? 2 : 8, lod ? 1 : 3, lod ? 0.012 : 0.005, h.UP);
    const n = lod ? 0 : 11; for (let k = 0; k <= n && n; k++) put('satin', (u, v) => T(D(v), ((k / n - 0.5) * 2) * X(v) + (u - 0.5) * 0.022), 1, 3, 0.014, h.UP);
  }
  if (lod) return;
  for (const sx of S2) {
    put(sx < 0 ? 'indL' : 'indR', (u, v) => R(sx * lp(0.6, x1 * 0.94, u), 0.722 + 0.012 * u + v * 0.014), 3, 1, 0.006, h.RW);
    put('rev', (u, v) => R(sx * lp(0.42, 0.56, u), 0.714 + 0.005 * u + v * 0.014), 2, 1, 0.006, h.RW);
    const p = R(sx * 0.7, 0.765); h.flare([p[0], p[1], p[2] + 0.03], h.RW, 0.3, h.LG.tail, h.LIGHT_COLORS[1]);
  }
};

// ---- "שביט": קופה קטנה ורכה עם מנוע באמצע (Alpine A110): ארבעה פנסים עגולים, רכס ושתי שקערוריות במכסה, שמשה אחורית עוטפת ----
const comet = {
  t: { doors: [[1.8, 3.1, 0.16, 1.1]] },
  d: { L: 4.42, W: 1.84, H: 1.144, wb: 2.56, of: 0.9, hood: 1.2, ws: 0.74, roof: 0.76, rw: 0.92, nose: 0.58, belt: 0.79, tail: 0.76, gc: 0.1, wd: 0.66 },
  ds: { frunk: { w: [0.3, 0.46] },
    tumble: 0.26, fl: 1.8, feat: ['centerExhaust'], rim: 'c1sun', hl: 'round', tl: 'line', noHead: 1, noTail: 1, lid: 1, qwin: 0,
    nu: {
      top: [[0, 0.47], [0.2, 0.585], [0.5, 0.665], [0.92, 0.712], [1.2, 0.775, 1], [1.58, 0.965], [1.94, 1.105], [2.2, 1.142], [2.7, 1.105], [3.15, 1.01], [3.62, 0.885], [4.05, 0.795], [4.42, 0.73]],
      sh: [[0, 0.46], [0.2, 0.575], [0.5, 0.67], [0.92, 0.705], [1.2, 0.74], [1.9, 0.77], [2.6, 0.795], [3.1, 0.82], [3.55, 0.795], [4.05, 0.725], [4.42, 0.66]],
      wid: [[0, 0.96], [0.92, 0.985], [1.6, 0.945], [2.5, 0.945], [3.48, 1], [4.42, 0.965]],
      fr: [[0, 0.1], [0.2, 0.025], [0.42, 0], [0.65, 0.035], [0.85, 0.1], [1, 0.19]], bk: [[0, 0.14], [0.3, 0.03], [0.48, 0], [0.7, 0.03], [0.86, 0.07], [1, 0.15]],
      zf: 0.66, pf: 2.35, zr: 0.56, pr: 2.5, liftF: 0.02, liftR: 0.12, tuck: 0.09, waist: 0.045, side: { lo: [0.26, 0.4], hi: [0.74, 0.8], a: 0.055, haunch: 0.08 }, rC: 0.09, crown: [0.01, 0.022, 0.03], lipL: 0.3,
      bow: 0.2, bowR: 0.17, stx: [2.24], less: [8, 5, 1], sill: 0.09,
    },
    face: { g: { w: 0.25, y: [0.1, 0.38], pts: [[0, 0.88], [0.5, 1], [1, 0.9]], frame: 'none', fill: 'bars', bar: 'satin', n: 2, logo: 0 }, duct: { c: [[0.33, 0.14], [0.43, 0.18], [0.35, 0.4], [0.45, 0.46]] }, plate: 0.32 }, back: { bar: 'none', low: 0.2 }, lamp: { hc: [0.66], hy: 0.6, hr: 0.09, pr: 0.43 },
  },
};
const cometParts = (h) => {
  const { put, F, R, T, SD, lod, LP, S } = h;
  for (const sx of S2) {
    const p = F(sx * 0.665, 0.565), q = F(sx * 0.4, 0.545);
    podLamp(h, sx, [0.665, 0.57, p[2] - 0.016], [0.16, 0.42, -1], 0.092, { ring: 1, pod: lod ? 0 : 1, seg: 16 });
    podLamp(h, sx, [0.4, 0.548, q[2] - 0.014], [0.06, 0.42, -1], 0.06, { ring: 1, pod: 0, ind: 0, seg: 12 });
  }
  plate1(h, 0.254);
  // רכס לאורך מכסה המנוע, בין שתי השקערוריות
  if (lod < 2) put('paint', (u, v) => { const d = lp(0.3, 1.17, u), w = lp(0.05, 0.15, u), k = (v - 0.5) * 2, a = Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.02)), p = T(d, k * w); return [p[0], p[1] + 0.003 + 0.045 * Math.pow(Math.max(0, a), 0.6) * Math.pow(1 - k * k, 1.2), p[2]]; }, lod ? 4 : 7, lod ? 2 : 4, 0, h.UP);
  // קו החלונות נגמר בחוד שחור מאחורי הדלת
  if (lod < 2) for (const sx of S2) put('gloss', (u, v) => { const d = lp(lod ? 2.58 : 2.622, 3.04, u), P = S.section(d).pts; return SD(d, lp(lp(P[11][1] + 0.006, 0.862, u), lp(P[16][1] - 0.004, 0.872, Math.pow(u, 0.85)), v), sx); }, lod ? 2 : 5, 1, 0.005, [sx, 0, 0]);
  if (!lod) for (const sx of S2) onDoor(h, sx, () => put('gloss', (u, v) => { const d = lp(2.585, 2.618, u), P = S.section(d).pts; return SD(d, lp(P[11][1], P[15][1] + 0.004, v), sx); }, 1, 2, 0.005, [sx, 0, 0]));
  // אחור: שני פנסים דקים ואופקיים
  const x1 = LP.wAtR(0.68) * (lod ? 0.88 : 0.94), B = [[0.36, 0.67], [0.6, 0.659], [x1, 0.664]], Tt = [[0.36, 0.692], [0.6, 0.692], [x1, 0.704]];
  for (const sx of S2) {
    if (lod) { put('tail', span(R, sx, B, Tt), lod > 1 ? 1 : 3, 1, 0.028, h.RW); continue; }
    put('gloss', span(R, sx, B.map(([x, y], i) => [x + (i - 1) * 0.012, y - 0.01]), Tt.map(([x, y], i) => [x + (i - 1) * 0.012, y + 0.01])), 8, 1, 0.004, h.RW);
    put('tailLed', span(R, sx, B, Tt), 8, 1, 0.009, h.RW);
    put(sx < 0 ? 'indL' : 'indR', q4(R, sx, [[0.62, 0.632], [x1 * 0.97, 0.634], [0.62, 0.641], [x1 * 0.97, 0.643]]), 3, 1, 0.006, h.RW);
    put('rev', q4(R, sx, [[0.46, 0.637], [0.58, 0.633], [0.46, 0.648], [0.58, 0.643]]), 2, 1, 0.006, h.RW);
    const p = R(sx * 0.62, 0.68); h.flare([p[0], p[1], p[2] + 0.03], h.RW, 0.3, h.LG.tail, h.LIGHT_COLORS[1]);
  }
  if (lod) return;
  // מפלט אליפטי אחד באמצע (מכסה את הצינורות), וסנפירים דקים בחלק הכהה
  const yb = S.section(Math.max(h.L - 0.12, S.dB + (h.L - S.dB) * 0.7)).yb, ey = Math.max(S.gc + 0.11, yb + 0.075), ez = R(0.05, ey + 0.05)[2] + 0.05, E = (kx, ky, t, dz) => [Math.cos(t * Math.PI * 2) * kx, ey + Math.sin(t * Math.PI * 2) * ky, ez + dz];
  put('chrome', (u, v) => E(lp(0.13, 0.144, v), lp(0.036, 0.049, v), u, 0), 16, 1, 0, h.RW);
  put('black', (u, v) => E(0.131 * v + 0.001, 0.037 * v + 0.001, u, -0.008), 16, 1, 0, h.RW);
  for (let k = 0; k < 4; k++) put('chrome', (u, v) => E(0.144, 0.049, (k + u) / 4, -v * 0.12), 4, 1, 0, [k === 0 || k === 3 ? 1 : -1, k < 2 ? 1 : -1, 0]);
  for (const x of [-0.42, -0.26, 0.26, 0.42]) { const p = R(x, yb + 0.1); h.box('trim', x, yb + 0.085, p[2] - 0.045, 0.012, 0.13, 0.13); }
};

// ---- רודסטר (MG Cyberster): מכסה ארוך, זנב קצר וקטוע, מסגרת שמשה שחורה, שני גבנונים מאחורי המושבים, ופנס אחורי לכל הרוחב שנגמר בחצים ----
const roadster = {
  t: { tyre: 0.26, doors: [[1.6, 2.94, 0.2, 1.1]] },
  d: { L: 4.5, W: 1.9, H: 1.32, wb: 2.66, of: 0.87, hood: 1.7, ws: 0.58, roof: 0.7, rw: 0.52, nose: 0.6, belt: 0.84, tail: 0.98, gc: 0.12, wd: 0.7 },
  ds: {
    tumble: 0.2, fl: 2, feat: ['openTop', 'centerExhaust'], rim: 'c1blade', hl: 'slim', tl: 'line', noTail: 1, lid: 1, qwin: 0,
    nu: {
      top: [[0, 0.47], [0.2, 0.6], [0.5, 0.695], [0.87, 0.775], [1.3, 0.845], [1.7, 0.925, 1], [2.0, 1.115], [2.28, 1.295], [2.98, 1.26], [3.42, 1.003], [3.5, 1.0, 1], [3.9, 0.985], [4.3, 0.995], [4.5, 0.98]],
      sh: [[0, 0.46], [0.2, 0.585], [0.5, 0.7], [0.87, 0.765], [1.3, 0.81], [1.7, 0.87], [2.3, 0.885], [2.9, 0.91], [3.5, 0.945], [4.0, 0.93], [4.5, 0.9]],
      wid: [[0, 0.96], [0.87, 1], [1.7, 0.95], [2.5, 0.95], [3.53, 1], [4.5, 0.965]],
      fr: [[0, 0.07], [0.22, 0.02], [0.42, 0], [0.62, 0.04], [0.82, 0.11], [1, 0.22]], bk: [[0, 0.17], [0.25, 0.05], [0.48, 0], [0.7, 0.02], [0.9, 0.03], [1, 0.05]],
      zf: 0.66, pf: 2.2, zr: 0.36, pr: 3.1, liftF: 0.02, liftR: 0.13, tuck: 0.09, waist: 0.035, side: { lo: [0.16, 0.42], hi: [0.68, 0.84], a: 0.038, haunch: 0.04 }, rC: 0.08, crown: [0.025, 0.02, 0.02],
      bow: 0.16, bowR: 0, ridge: 0.2, less: [2, 1, 1], sill: 0.1,
    },
    face: { g: { w: 0.35, y: [0.1, 0.4], pts: [[0, 0.84], [0.55, 1], [1, 0.93]], frame: 'none', fill: 'mesh', logo: 0 }, duct: { c: [[0.41, 0.16], [0.45, 0.2], [0.435, 0.52], [0.462, 0.56]] }, plate: 0.44 }, back: { bar: 'none', low: 0.2 }, lamp: { hT: [[0, 0.5], [0.45, 0.8], [1, 1.25]], hB: [[0, 0.34], [0.45, 0.2], [1, 0.72]], hh: 0.105, hx0: 0.4, ht: 0.6, pr: 0.45 },
  },
};
const roadParts = (h) => {
  const { put, R, T, lod, LP, S, L } = h, k3 = S.k3, sm = (t) => { const q = Math.max(0, Math.min(1, t)); return q * q * (3 - 2 * q); };
  // מסגרת השמשה: שני עמודים וקורה, שחור מבריק
  const A = (d, sx) => { const p = S.section(d).pts[17]; return [sx * (p[0] - 0.004), p[1] + 0.004, h.z(d)]; }, seg = lod ? 3 : 6;
  if (lod < 2) for (const sx of S2) h.sweep('gloss', [A(S.k0 + 0.03, sx), A((S.k0 + S.k1) / 2, sx), A(S.k1 - 0.03, sx)], lod ? 0.026 : [0.028, 0.026, 0.024], { seg });
  const E1 = A(S.k1 - 0.03, 1), C1 = T(S.k1 - 0.03, 0), X1 = E1[0], nh = lod ? 2 : 8;
  h.sweep('gloss', Array.from({ length: nh + 1 }, (_, i) => { const k = (i / nh) * 2 - 1, q = 1 - k * k; return [k * X1, lp(E1[1], C1[1] + 0.002, Math.sqrt(q)), lp(E1[2], C1[2] + 0.012, q)]; }), 0.024, { seg, cap0: 'flat', cap1: 'flat', ref: [0, 1, 0] });
  // הסיפון שמאחורי המושבים, ושני גבנונים שיורדים אל מכסה תא המטען (נגמרים לפניו)
  const d0 = 3.03, d1 = k3 + 0.022, XB = (d) => S.section(d).pts[10][0] - 0.004, X3 = S.section(k3 + 0.005).pts[11][0];
  const deck = (d, x) => { const p = T(k3 + 0.023, Math.min(X3 - 0.004, Math.abs(x) * (X3 / XB(d)))), b = Math.max(0, 1 - Math.pow((Math.abs(x) - 0.37) / 0.23, 2)); return [x, p[1] + 0.008 - (S.ySh(k3) - S.ySh(Math.min(k3, d))) + 0.15 * b * b * (3 - 2 * b) * (1 - sm((d - d0 - 0.06) / (d1 - d0 - 0.06))), h.z(d)]; };
  const nx = lod ? (lod > 1 ? 6 : 12) : 26;
  put('paint', (u, v) => { const d = lp(d0, d1, v); return deck(d, (u - 0.5) * 2 * XB(d)); }, nx, lod ? 1 : 5, 0, h.UP);
  put('rubber', (u, v) => { const x = (u - 0.5) * 2 * XB(d0), p = deck(d0, x); return [x, lp(0.72, p[1], v), p[2]]; }, nx, 1, 0, h.FW);
  for (const sx of S2) put('paint', (u, v) => { const d = lp(d0, d1, u), x = XB(d), p = deck(d, x); return [sx * (x + 0.005 - 0.004 * v), lp(S.ySh(d) - 0.012, p[1], v), p[2]]; }, lod ? 1 : 5, 1, 0, [sx, 0, 0]);
  // אחור: פנס דק לכל הרוחב בתוך פס כהה, ובקצותיו חצים שמצביעים החוצה
  const x1 = LP.wAtR(0.8) * (lod ? 0.88 : 0.95), y0 = 0.805;
  if (lod) { put('tailLed', (u, v) => R((u - 0.5) * 2 * x1, y0 - 0.02 + v * 0.04), lod > 1 ? 4 : 8, 1, 0.026, h.RW); if (lod === 1) for (const sx of S2) put('tailLed', q4(R, sx, [[x1 - 0.17, y0 - 0.085], [x1 - 0.12, y0 - 0.085], [x1 - 0.06, y0], [x1, y0]]), 1, 1, 0.03, h.RW); return; }
  put('gloss', (u, v) => { const x = (u - 0.5) * 2 * x1; return R(x, y0 + (v - 0.5) * Math.min(lp(0.065, 0.19, sm((Math.abs(x) - x1 + 0.36) / 0.12)), 0.05 + (x1 - Math.abs(x)) * 1.02)); }, 26, 2, 0.004, h.RW);
  put('tailLed', (u, v) => R((u - 0.5) * 2 * (x1 - 0.05), y0 + (v - 0.5) * 0.02), 16, 1, 0.009, h.RW);
  for (const sx of S2) {
    put('tailLed', band(R, sx, [[x1 - 0.17, y0 + 0.068], [x1 - 0.03, y0], [x1 - 0.17, y0 - 0.068]], 0.026), 6, 1, 0.0095, h.RW);
    put(sx < 0 ? 'indL' : 'indR', band(R, sx, [[x1 - 0.235, y0 + 0.066], [x1 - 0.195, y0 + 0.044], [x1 - 0.13, y0 + 0.018]], 0.014), 2, 1, 0.009, h.RW);
    put('rev', band(R, sx, [[x1 - 0.235, y0 - 0.066], [x1 - 0.195, y0 - 0.044], [x1 - 0.13, y0 - 0.018]], 0.014), 2, 1, 0.009, h.RW);
    const p = R(sx * (x1 - 0.12), y0); h.flare([p[0], p[1], p[2] + 0.03], h.RW, 0.3, h.LG.tail, h.LIGHT_COLORS[1]);
  }
  // מרכז המפזר: בית כהה שמסתיר את הצינורות, ובו פנס אדום צר
  const yb = S.section(Math.max(L - 0.12, S.dB + (L - S.dB) * 0.7)).yb, ey = Math.max(S.gc + 0.11, yb + 0.075), ez = R(0.05, ey + 0.05)[2];
  h.cbox('black', 0, ey + 0.004, ez - 0.02, 0.32, 0.105, 0.15, 0.018);
  for (const x of [-0.1, 0.1]) h.box('metalD', x, ey + 0.004, ez + 0.056, 0.012, 0.08, 0.008);
  put('tailLed', (u, v) => [(u - 0.5) * 0.13, ey - 0.012 + v * 0.032, ez + 0.057], 1, 1, 0, h.RW);
  for (const x of [-0.36, 0.36]) h.box('trim', x, yb + 0.09, R(x, yb + 0.1)[2] - 0.045, 0.012, 0.13, 0.13);
};
export const LOOKS = { sport, rearsport, comet, roadster };
export const NEW = {};
export const PARTS = { sport: sportParts, rearsport: rearParts, comet: cometParts, roadster: roadParts };
export const RIMS = (M, FIN) => ({
  c1ten: { ar: 0.74, lip: 0.88, tyre: 'sport', sp: { n: 10, kind: 'single', wH: 0.05, wL: 0.078, dep: 0.26, th: 0.034, st: 2, pw: 1.4 }, face: FIN.gun, side: FIN.gunD, lipF: FIN.mach, cap: FIN.black, ring: FIN.gun, disc: 0.84, lugs: 5, hub: 0.26 }, // עשרה חישורים דקים
  c1twin: { ar: 0.75, lip: 0.89, tyre: 'sport', sp: { n: 5, kind: 'twin', wH: 0.06, wL: 0.066, gap: 0.13, dep: 0.24, th: 0.036, st: 2, pw: 1.3 }, face: FIN.silver, side: FIN.silverD, lipF: FIN.mach, cap: FIN.silver, ring: FIN.mach, disc: 0.88, lugs: 5, hub: 0.3 }, // חמישה זוגות
  c1sun: { ar: 0.74, lip: 0.88, tyre: 'sport', sp: { n: 7, kind: 'y', wH: 0.06, wL: 0.045, gap: 0.13, dep: 0.22, th: 0.03, st: 1, pw: 1.3 }, face: FIN.mach, side: FIN.black, lipF: FIN.black, cap: FIN.black, ring: FIN.gunD, disc: 0.84, lugs: 5, hub: 0.24 }, // שבעה מזלגות
  c1blade: { ar: 0.77, lip: 0.89, tyre: 'sport', sp: { n: 9, kind: 'swirl', wH: 0.06, wL: 0.12, dep: 0.18, th: 0.03, st: 2, pw: 1.4 }, face: FIN.mach, side: FIN.black, lipF: FIN.black, cap: FIN.black, ring: FIN.black, disc: 0.84, lugs: 5, hub: 0.26 }, // להבי טורבינה
});
