// כלי רכב — חלקים לסירות של חנות הסירות (r5-boats), מעל הערכה המשותפת של הסירות (mesh_boat_kit.js):
// משטח בין חתכים (loft), גג מקומר, מנוע חיצוני, מושבים, שמשה, צידנית, חכות, וכל מה ששדרוג מוסיף (gear): לפי visTxt של המשחק הקודם.
// ציר הסירה: x לאורך (+ לחרטום), y לרוחב (+ ימין), z למעלה מקו המים → three: (y, z, ‎-x).
import { lin } from './geo.js';
import { LG } from './mesh_car.js';
import { B3, lerp, clamp, boatKit } from './mesh_boat_kit.js';

export function boatParts(K) {
  const { C, D, Sh, f4, tube, cylB, box, pane, chrome, white, dark, black, hp, st, L, Li } = K;
  const alu = C('#c9ced2', 0.85, 0.32), steel = C('#e3e8ec', 1, 0.2), org = C('#ef7a1a', 0.05, 0.45), red = C('#d8302a', 0.05, 0.45), cork = C('#b98a55', 0, 0.8), rubber = C('#24282c', 0, 0.85);

  // משטח בין חתכים: S — חתכים לאורך, כל אחד רשימת נקודות [x, y, z] באותו מספר. mat — חומר, או (i, k) → חומר (null — בלי הפאה).
  // o: mirror (ברירת מחדל true — גם הצד השני) · crease [k] / creaseS [i] — קפלים חדים · s הצללה (מספר או (i, k)) · inv — פונה פנימה ·
  // cap0 / cap1 — סגירת הקצה (חומר) · y — הזזה לרוחב (אחרי השיקוף)
  function loft(tgt, S, mat, o = {}) {
    const N = S.length, M = S[0].length, cr = new Set(o.crease || []), cs = new Set(o.creaseS || []), mir = o.mirror !== false, dy = o.y || 0;
    const P = S.map((s) => s.map((q) => B3(q[0], q[1], q[2])));
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], X = (u, w) => [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const cen = P.map((p) => { const c = [0, 0, 0]; for (const q of p) for (let j = 0; j < 3; j++) c[j] += q[j] / M; if (mir) c[0] = 0; return c; });
    const face = (i, k) => X(sub(P[i + 1][k + 1], P[i][k]), sub(P[i][k + 1], P[i + 1][k]));
    let vote = 0;
    for (let i = 0; i + 1 < N; i++) for (let k = 0; k + 1 < M; k++) { const n = face(i, k), c = cen[i], d = cen[i + 1]; for (let j = 0; j < 3; j++) vote += n[j] * ((P[i][k][j] + P[i + 1][k + 1][j]) / 2 - (c[j] + d[j]) / 2); }
    const sg = (vote < 0 ? -1 : 1) * (o.inv ? -1 : 1);
    const nrm = (i, k, di, dk, fn) => {
      const i0 = cs.has(i) && di > 0 ? i : Math.max(0, i - 1), i1 = cs.has(i) && di < 0 ? i : Math.min(N - 1, i + 1);
      const k0 = cr.has(k) && dk > 0 ? k : Math.max(0, k - 1), k1 = cr.has(k) && dk < 0 ? k : Math.min(M - 1, k + 1);
      const u = sub(P[i1][k], P[i0][k]); let w = sub(P[i][k1], P[i][k0]);
      if (mir && (k === 0 || k === M - 1) && Math.abs(P[i][k][0]) < 0.004 && !cr.has(k) && Math.abs(w[0]) > 1e-4) w = [w[0], 0, 0]; // קו האמצע — רציף עם הצד השני
      const n = X(u, w), l = Math.hypot(...n);
      return l < 1e-7 || n[0] * fn[0] + n[1] * fn[1] + n[2] * fn[2] <= 0 ? fn : n.map((v) => (v / l) * sg);
    };
    const S1 = (i, k) => (o.s == null ? 1 : typeof o.s === 'function' ? o.s(i, k) : o.s);
    for (let i = 0; i + 1 < N; i++) for (let k = 0; k + 1 < M; k++) {
      const m = typeof mat === 'function' ? mat(i, k) : mat; if (!m) continue;
      let fn = face(i, k); const fl = Math.hypot(...fn); if (fl < 1e-9) continue;
      fn = fn.map((v) => v / fl); const f1 = fn.map((v) => v * sg);
      const n4 = [nrm(i, k, 1, 1, fn), nrm(i + 1, k, -1, 1, fn), nrm(i + 1, k + 1, -1, -1, fn), nrm(i, k + 1, 1, -1, fn)].map((n) => (n === fn ? f1 : n));
      const p4 = [P[i][k], P[i + 1][k], P[i + 1][k + 1], P[i][k + 1]], s4 = [S1(i, k), S1(i + 1, k), S1(i + 1, k + 1), S1(i, k + 1)];
      for (const sd of mir ? [1, -1] : [1]) f4(tgt, p4.map((p) => [p[0] * sd + dy, p[1], p[2]]), [f1[0] * sd, f1[1], f1[2]], m, { n: n4.map((n) => [n[0] * sd, n[1], n[2]]), s: s4 });
    }
    for (const [m, i, j] of [[o.cap0, 0, 1], [o.cap1, N - 1, N - 2]]) if (m) {
      const p = P[i], out = sub(cen[i], cen[j]);
      if (mir) for (let k = 0; k + 1 < M; k++) f4(tgt, [[p[k][0] + dy, p[k][1], p[k][2]], [dy - p[k][0], p[k][1], p[k][2]], [dy - p[k + 1][0], p[k + 1][1], p[k + 1][2]], [p[k + 1][0] + dy, p[k + 1][1], p[k + 1][2]]], out, m, { s: [S1(i, k), S1(i, k), S1(i, k + 1), S1(i, k + 1)] });
      else for (let k = 0; k < (M - 1) / 2; k++) f4(tgt, [p[k], p[k + 1], p[M - 2 - k], p[M - 1 - k]], out, m);
    }
  }
  // גוף עגול לאורך מסלול בצירי הסירה (GeoBuilder.sweep): rx לרוחב, ry בכיוון הניצב. מסלול שפונה לרוחב הסירה — rx לגובה (אחרת הציר מתנוון)
  const sw = (tgt, pts, rad, a, o = {}) => {
    const lat = !o.ref && pts.some((p, i) => { const q = pts[i + 1]; return q && Math.abs(q[1] - p[1]) > 0.9 * Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); });
    tgt.sweep(pts.map((q) => B3(...q)), rad, a, lat ? { ...o, ref: [0, 1, 0] } : o);
  };
  // תיבה עם פינות רכות לפי המרכז: אורך (x), רוחב (y), גובה (z). o כמו cbox (rx חיובי — נוטה אחורה)
  const cb = (tgt, x, y, z, lx, ly, lz, r, a, o) => tgt.cbox(y, z, -x, ly, lz, lx, r, a, o);
  // לוח מקומר לפי מתאר [[x, חצי רוחב]…] מאחור לחרטום: למעלה top, השפה side, ומלמטה בהיר
  const TT = [-1, -0.6, -0.2, 0.2, 0.6, 1];
  function slab(prof, z, th, crown, top, side, tgt = Sh, rise = 0) {
    const xm = (prof[0][0] + prof[prof.length - 1][0]) / 2, h = (prof[prof.length - 1][0] - prof[0][0]) / 2;
    const wm = Math.max(...prof.map((q) => q[1]));
    const p = (i, t, dz) => { const [x, w] = prof[i], u = (x - xm) / h; return B3(x, t * w, z + dz + rise * u + (dz > 0 ? crown * (1 - (t * w / wm) ** 2) * (1 - 0.5 * u * u) : 0)); };
    const n = (t) => { const l = Math.hypot(1, t * crown * 2 / wm); return [(t * crown * 2) / wm / l, 1 / l, 0]; };
    for (let i = 0; i + 1 < prof.length; i++) {
      for (let k = 0; k < 5; k++) f4(tgt, [p(i, TT[k], th), p(i, TT[k + 1], th), p(i + 1, TT[k + 1], th), p(i + 1, TT[k], th)], [0, 1, 0], top, { n: [n(TT[k]), n(TT[k + 1]), n(TT[k + 1]), n(TT[k])] });
      for (const sd of [1, -1]) f4(tgt, [p(i, sd, 0), p(i + 1, sd, 0), p(i + 1, sd, th), p(i, sd, th)], [sd, 0, prof[i + 1][1] < prof[i][1] ? -0.6 : 0.6 * (prof[i + 1][1] > prof[i][1])], side);
      f4(D, [p(i, -1, 0), p(i, 1, 0), p(i + 1, 1, 0), p(i + 1, -1, 0)], [0, -1, 0], C('#c3c9cc', 0, 0.7), { s: [0.62, 0.62, 0.62, 0.62] });
    }
    for (const [i, hz] of [[0, 1], [prof.length - 1, -1]]) for (let k = 0; k < 5; k++) f4(tgt, [p(i, TT[k], 0), p(i, TT[k + 1], 0), p(i, TT[k + 1], th), p(i, TT[k], th)], [0, 0, hz], side);
    return (x, t = 0) => { const u = (x - xm) / h; return z + th + rise * u + crown * (1 - t * t) * (1 - 0.5 * u * u); }; // גובה פני הגג
  }
  // מתאר מלבני עם פינות מעוגלות, ל-slab
  const rect = (x0, x1, w0, w1, r = 0.22) => { const w = (x) => lerp(w0, w1, (x - x0) / (x1 - x0)), k = 0.29; return [[x0, w(x0) - r], [x0 + r * k, w(x0) - r * k], [x0 + r, w(x0 + r)], [(x0 + x1) / 2, w((x0 + x1) / 2)], [x1 - r, w(x1 - r)], [x1 - r * k, w(x1) - r * k], [x1, w(x1) - r]]; };

  // קירות של תא לפי חצי מתאר [[x, w]…] מאחור לחרטום: Z — הגבהים, mat(i, k) — חומר לכל רצועה. החזית נוטה lean לכל מטר, הצדדים נסגרים tum.
  // inset — הקיר הפנימי (פונה פנימה)
  const houseSec = (prof, z, zb, lean, tum, inset = 0) => { const xa = prof[0][0], xm = prof[prof.length - 1][0]; return prof.map(([x, w], i) => { const f = clamp((x - xa) / (xm - xa), 0, 1) ** 3; return [x - lean * (z - zb) * f - (i ? inset * f : 0), Math.max(0, w - (w > 0.05 ? tum * (z - zb) + inset : 0)), z]; }); };
  function house(tgt, prof, Z, mat, o) { const { zb = Z[0], lean = 0, tum = 0, inset = 0, crease, s } = o; loft(tgt, Z.map((z) => houseSec(prof, z, zb, lean, tum, inset)), mat, { inv: !!o.inv, creaseS: Z.map((_, i) => i), crease, s }); }
  // עמוד על קיר כזה: בין נקודות המתאר i ו-i+1 (t), רוחב w, מ-z0 ל-z1. slant — הטיה אחורה למעלה
  function pillar(prof, i, t, z0, z1, w, m, o) { const { zb, lean = 0, tum = 0, slant = 0, out = 0.012, tgt = Sh } = o, n = prof.length - 1; const q = (z, d) => { const a = houseSec(prof, z, zb, lean, tum), j = Math.min(i, n - 1), p = a[j], r = a[j + 1], l = Math.hypot(r[0] - p[0], r[1] - p[1]), u = t + (d - slant * (z - z0)) / l, dx = (r[0] - p[0]) / l, dy = (r[1] - p[1]) / l; return [lerp(p[0], r[0], u) - dy * out, lerp(p[1], r[1], u) + dx * out, z]; }; const a = [q(z0, 0), q(z0, w), q(z1, w), q(z1, 0)]; const d = [a[1][0] - a[0][0], a[1][1] - a[0][1]]; for (const sd of [1, -1]) f4(tgt, a.map((v) => B3(v[0], sd * v[1], v[2])), [sd * d[0], 0, d[1]], m); }

  // סרט צבע צמוד לדופן: z0/z1 — פונקציות של x (גובה), בין x0 ל-x1, בולט out. הגוף חלק, אז מספיק מקטע לכל תחנה
  function band(x0, x1, z0, z1, m, out = 0.006, tgt = Sh) {
    const xs = [x0, ...st.map((s) => s[0]).filter((x) => x > x0 + 0.04 && x < x1 - 0.04), x1];
    for (const sd of [1, -1]) for (let i = 0; i + 1 < xs.length; i++) { const q = (x, z) => { const p = hp(x, z, sd); return [p[0] + sd * out, p[1], p[2] - out * 0.5]; }; f4(tgt, [q(xs[i], z0(xs[i])), q(xs[i + 1], z0(xs[i + 1])), q(xs[i + 1], z1(xs[i + 1])), q(xs[i], z1(xs[i]))], [sd, 0.1, 0], m); }
  }
  // פס התזה: שפה בולטת לאורך הדופן בגובה z (הקו שבו הגוף נשבר במים)
  function strake(z, out, h, m, x0 = -L / 2, x1 = L * 0.42) {
    const xs = [x0, ...st.map((s) => s[0]).filter((x) => x > x0 + 0.05 && x < x1 - 0.05), x1];
    for (const sd of [1, -1]) for (let i = 0; i + 1 < xs.length; i++) {
      const q = (x, dz, e) => { const u = Math.min(1, (x1 - x) / 0.9 + 0.04), p = hp(x, z(x) + dz * u, sd); return [p[0] + sd * (e * u + 0.002), p[1], p[2]]; };
      f4(D, [q(xs[i], h, 0), q(xs[i + 1], h, 0), q(xs[i + 1], 0.01, out), q(xs[i], 0.01, out)], [sd * 0.4, 1, 0], m); f4(D, [q(xs[i], 0.01, out), q(xs[i + 1], 0.01, out), q(xs[i + 1], -0.02, 0), q(xs[i], -0.02, 0)], [sd * 0.3, -1, 0], m, { s: [0.7, 0.7, 0.7, 0.7] });
    }
  }

  // מנוע חיצוני: מכסה מפוסל עם פס, תושבת, רגל, לוח קוויטציה, גוף הילוכים, סנפיר ומדחף. o: {s גודל, z גובה בסיס המכסה, cowl, band}
  function outboard(y, o = {}) {
    const s = o.s || 1, z = o.z, x = -L / 2 - 0.4 * s, cw = o.cowl || C('#1b1e22', 0.2, 0.28), bd = o.band || chrome, lat = [1, 0, 0];
    const R = [[0, 0, 0.13, 0.22, dark], [0.045, 0, 0.185, 0.3, dark], [0.12, 0, 0.2, 0.32, dark], [0.121, 0, 0.206, 0.326, cw], [0.2, 0, 0.212, 0.335, cw], [0.201, 0, 0.214, 0.337, bd], [0.262, 0, 0.214, 0.336, bd], [0.263, 0, 0.212, 0.334, cw], [0.4, -0.005, 0.2, 0.315, cw], [0.5, -0.02, 0.17, 0.265, cw], [0.555, -0.035, 0.11, 0.18, cw]];
    sw(D, R.map(([dz, dx]) => [x + dx * s, y, z + dz * s]), R.map((r) => [r[2] * s, r[3] * s, 3.2]), R.map((r) => r[4]), { seg: 14, cap1: true, capK: 0.22, cap0: 'flat', ref: lat });
    cb(D, x - 0.06 * s, y, z + 0.575 * s, 0.22 * s, 0.09 * s, 0.03 * s, 0.012, dark); // ידית / פתח אוויר
    const zP = -0.06, zG = -0.34 * Math.min(1.1, s);
    // הרגל: ארבעה חתכים מלמעלה למטה, דקה בחזית ומאחור
    const leg = [[z + 0.03, 0.2, -0.18, 0.1], [lerp(z, zP, 0.45), 0.15, -0.15, 0.07], [zP, 0.12, -0.19, 0.05], [zG, 0.09, -0.13, 0.035]];
    loft(D, leg.map(([zz, a, b, w]) => [[x + a * s, 0, zz], [x + (a - 0.06) * s, w * s, zz], [x + (b + 0.08) * s, w * s, zz], [x + b * s, 0, zz]]), dark, { y, s: (i) => 1 - i * 0.1 });
    loft(D, [[x + 0.13 * s, 0.02], [x + 0.02 * s, 0.1 * s], [x - 0.2 * s, 0.15 * s], [x - 0.33 * s, 0.09 * s]].map(([xx, w]) => [[xx, 0, zP + 0.02], [xx, w, zP + 0.012], [xx, w, zP - 0.012], [xx, 0, zP - 0.02]]), dark, { y, crease: [1, 2] });
    sw(D, [[x + 0.24 * s, y, zG], [x + 0.17 * s, y, zG], [x + 0.02 * s, y, zG], [x - 0.2 * s, y, zG]], [0.012 * s, 0.05 * s, 0.068 * s, 0.05 * s], dark, { seg: 8, cap1: 'flat' });
    f4(D, [[y, zG, -x - 0.02], [y, zG, -x + 0.14 * s], [y, zG - 0.17 * s, -x + 0.16 * s], [y, zG - 0.15 * s, -x + 0.06 * s]], [1, 0, 0], dark); f4(D, [[y - 0.012, zG, -x - 0.02], [y - 0.012, zG, -x + 0.14 * s], [y - 0.012, zG - 0.17 * s, -x + 0.16 * s], [y - 0.012, zG - 0.15 * s, -x + 0.06 * s]], [-1, 0, 0], dark);
    for (let k = 0; k < 3; k++) { // להבי המדחף — מפותלים
      const a = (k / 3) * Math.PI * 2 + 0.3, r = 0.17 * s, xp = x - 0.23 * s, q = (t, rr, dx) => B3(xp + dx, y + Math.cos(a + t) * rr, zG + Math.sin(a + t) * rr);
      const bl = [q(-0.5, 0.04, 0.03), q(-0.42, r, 0.035), q(0.42, r, -0.035), q(0.5, 0.04, -0.03)]; f4(D, bl, [0, 0, 1], steel); f4(D, bl, [0, 0, -1], steel);
    }
    sw(D, [[x - 0.18 * s, y, zG], [x - 0.3 * s, y, zG]], [0.042 * s, 0.018 * s], steel, { seg: 7, cap1: 'flat' });
    // תושבת על הירכתיים וצינור ההיגוי
    for (const sd of [1, -1]) box(D, x + 0.17 * s, -L / 2 + 0.015, y + sd * 0.12 * s - 0.022, y + sd * 0.12 * s + 0.022, z - 0.42 * s, z + 0.05, dark, { tb: -0.02, s: 0.75 });
    cylB(x + 0.24 * s, y, z - 0.06, 0.035 * s, 0.035 * s, 0.34 * s, 'x', alu, 8);
    tube([x + 0.28 * s, y + 0.07, z + 0.06], [-L / 2 + 0.1, y + 0.1, z - 0.06], 0.022, rubber, 5);
    return { x, z, s, zP, zG };
  }

  // חרטומית: עמוד מעוגל בחוד, סוגר את מגן הצד
  const stem = (m = steel) => { const z = K.topZ(L / 2, K.at(L / 2)[1]), q = (dz, e) => [-hp(L / 2, z + dz, 1)[2] + e, 0, z + dz]; sw(D, [q(-0.17, 0), q(-0.13, 0.004), q(-0.04, 0.004), q(0.018, -0.01)], [0.014, 0.036, 0.042, 0.034], m, { seg: 9, cap1: 'flat', cap0: 'flat' }); };
  // עמוד לפנס
  const pole = (x, y, z0, z1) => { cylB(x, y, z0 + 0.02, 0.035, 0.03, 0.04, 'y', chrome, 8); tube([x, y, z0], [x, y, z1], 0.013, chrome, 6); cylB(x, y, z1 - 0.1, 0.021, 0.021, 0.04, 'y', chrome, 7); };

  // ---------- ציוד ----------
  // מושב נהג מרופד על רגל: zs — גובה הישבן. o: {w, d, h (גובה המשענת), main, acc, post, floor}
  function seat(x, y, zs, zFloor, o = {}) {
    const w = o.w || 0.52, d = o.d || 0.5, h = o.h || 0.52, m = o.main || white, a = o.acc || dark, x0 = x - 0.02;
    if (o.post !== false) { cylB(x0, y, (zFloor + zs - 0.14) / 2, 0.05, 0.05, zs - 0.14 - zFloor, 'y', chrome, 8); cylB(x0, y, zFloor + 0.015, 0.15, 0.13, 0.03, 'y', chrome, 10); }
    cb(D, x0, y, zs - 0.08, d, w, 0.14, 0.045, m); cb(D, x0 + 0.02, y, zs - 0.005, d * 0.74, w * 0.56, 0.03, 0.012, a);
    for (const sd of [1, -1]) cb(D, x0 - 0.02, y + sd * (w / 2 - 0.05), zs + 0.005, d * 0.8, 0.09, 0.09, 0.035, m); // כריות צד
    cb(D, x0 - d / 2 + 0.005, y, zs + h / 2 - 0.05, 0.13, w, h, 0.05, m, { rx: 0.17, top: [0.86, 0.8] });
    cb(D, x0 - d / 2 + 0.07, y, zs + h / 2 - 0.02, 0.03, w * 0.54, h * 0.66, 0.012, a, { rx: 0.17 });
  }
  // ספסל מרופד: x0–x1, y0–y1, n כריות; back — משענת בצד: 'aft' | 'fore' | null
  function bench(x0, x1, y0, y1, zb, zs, n, m, a, back = 'aft', h = 0.42) {
    box(D, x0 + 0.03, x1 - 0.03, y0 + 0.02, y1 - 0.02, zb, zs - 0.11, C('#e4e6e4', 0, 0.45), { s: 0.55 });
    const w = (y1 - y0) / n;
    for (let k = 0; k < n; k++) {
      const y = y0 + w * (k + 0.5), mm = n > 2 && k % 2 && a ? a : m;
      cb(D, (x0 + x1) / 2, y, zs - 0.055, x1 - x0, w - 0.015, 0.12, 0.04, mm);
      if (back) cb(D, back === 'aft' ? x0 + 0.02 : x1 - 0.02, y, zs + h / 2 - 0.02, 0.13, w - 0.015, h, 0.045, mm, { rx: back === 'aft' ? 0.13 : -0.13 });
    }
  }
  // שמשה: base — נקודות [x, y] מצד לצד, zb(x, y) הבסיס, h גובה, lean נסיגה, nar היצרות. gap — דילוג על לוח (מעבר)
  function screen(base, zb, h, lean, nar, fm, o = {}) {
    const n = base.length, hh = (i) => h * (o.hs ? o.hs[i] : 1);
    const up = base.map(([x, y], i) => [x - lean * (o.hs ? o.hs[i] : 1), y * (1 - (1 - nar) * (o.hs ? o.hs[i] : 1)), zb(x, y) + hh(i)]), lo = base.map(([x, y]) => [x, y, zb(x, y)]), r = o.r || 0.016;
    for (let i = 0; i + 1 < n; i++) {
      if (o.gap === i) continue;
      const mx = (base[i][1] + base[i + 1][1]) / 2, hint = [Math.abs(base[i][1] - base[i + 1][1]) < Math.abs(base[i][0] - base[i + 1][0]) ? Math.sign(mx) * 2 : 0, 0.3, -1];
      pane([B3(...lo[i]), B3(...lo[i + 1]), B3(...up[i + 1]), B3(...up[i])], hint);
      tube(up[i], up[i + 1], r, fm, 5); tube(lo[i], lo[i + 1], r * 0.9, fm, 4);
    }
    for (let i = 0; i < n; i++) tube(lo[i], up[i], r * (i === 0 || i === n - 1 ? 1 : 0.8), fm, 4);
    return { up, lo };
  }
  // צידנית / ארגז קרח: גוף מעוגל, מכסה, תפסים וידיות
  function cooler(x, y, z, lx, ly, lz, lid, body = white) {
    cb(D, x, y, z + (lz - 0.07) / 2, lx, ly, lz - 0.07, 0.04, body, { top: [1.03, 1.03] }); cb(D, x, y, z + lz - 0.04, lx * 1.05, ly * 1.04, 0.085, 0.03, lid);
    for (const k of [-0.28, 0.28]) box(D, x + lx * 0.5, x + lx * 0.5 + 0.03, y + ly * k - 0.03, y + ly * k + 0.03, z + lz - 0.15, z + lz - 0.04, rubber); for (const sd of [1, -1]) cb(D, x, y + sd * ly * 0.53, z + lz * 0.55, lx * 0.4, 0.04, 0.045, 0.012, rubber);
  }
  // חכה בתושבת: p — הבסיס, d — כיוון (יחידה בערך), len, m — צבע הסליל. עבה מספיק כדי להיראות מהמצלמה שמאחור
  function rod(p, d, len, m = org) {
    const q = (k, sag = 0) => [p[0] + d[0] * len * k - sag * 0.12, p[1] + d[1] * len * k, p[2] + d[2] * len * k - sag * 0.05];
    sw(D, [q(0), q(0.17)], [0.024, 0.02], cork, { seg: 6, cap0: 'flat', cap1: 'flat' }); sw(D, [q(0.17), q(0.5), q(0.8, 0.4), q(1, 1.2)], [0.014, 0.011, 0.008, 0.005], black, { seg: 5 });
    const r = q(0.22); cylB(r[0] + 0.05, r[1], r[2], 0.05, 0.05, 0.07, 'x', m, 10); cylB(r[0] + 0.05, r[1], r[2], 0.062, 0.062, 0.012, 'x', chrome, 10); tube([r[0] + 0.05, r[1] + 0.05, r[2]], [r[0] + 0.1, r[1] + 0.06, r[2]], 0.009, chrome, 4);
    for (const k of [0.45, 0.65]) { const g = q(k); cylB(g[0] + 0.015, g[1], g[2], 0.018, 0.018, 0.01, 'y', chrome, 6); }
  }
  const holder = (x, y, z, h = 0.2, d = [-0.2, 0, 1]) => { tube([x, y, z], [x + d[0] * h, y + d[1] * h, z + d[2] * h], 0.032, steel, 7); };
  // כיפת מכ"ם / אנטנה
  const dome = (x, y, z, r, h, m = white) => { sw(D, [[x, y, z], [x, y, z + h * 0.18], [x, y, z + h * 0.55], [x, y, z + h * 0.85], [x, y, z + h]], [r * 0.82, r, r * 0.98, r * 0.72, r * 0.3], m, { seg: 14, cap1: 'flat', cap0: 'flat' }); };
  const whip = (x, y, z, h, rake = 0.12) => { cylB(x, y, z + 0.05, 0.022, 0.018, 0.1, 'y', chrome, 6); sw(D, [[x, y, z + 0.08], [x - rake * h * 0.5, y, z + h * 0.6], [x - rake * h, y, z + h]], [0.012, 0.009, 0.005], white, { seg: 5 }); };
  // מסך: מסגרת כהה ופנים תכלת שמאירים בלילה (קבוצת העזר של הפנסים). פונה אחורה אל הנהג; tilt — נטייה למעלה
  function display(x, y, z, w, h, tilt = 0.25, col = '#3fc8f0') {
    cb(D, x, y, z, 0.05, w, h, 0.014, black, { rx: -tilt });
    const c = B3(x - 0.028 * Math.cos(tilt), y, z + 0.028 * Math.sin(tilt)), hx = w / 2 - 0.018, hy = h / 2 - 0.018, ct = Math.cos(tilt), sn = Math.sin(tilt);
    const p = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]].map(([a, b]) => [c[0] + a, c[1] + b * ct, c[2] - b * sn]);
    f4(Li, p, [0, sn, ct], { c: lin(col), mr: [0, 0.35], g: LG.aux });
  }
  // לוח שעונים קטן: עיגולים בהירים
  const gauges = (x, ys, z, r, tilt = 0.4) => { for (const y of ys) { const m = C('#eef2f4', 0.1, 0.3); sw(D, [[x, y, z], [x - 0.018 * Math.cos(tilt), y, z + 0.018 * Math.sin(tilt)]], [r, r], chrome, { seg: 10 }); const c = [x - 0.016 * Math.cos(tilt), y, z + 0.016 * Math.sin(tilt)]; sw(D, [c, [c[0] - 0.002, y, c[2] + 0.001]], [r * 0.86, r * 0.86], m, { seg: 10, cap1: 'flat' }); } };
  // דגלון משולש בצבע הפס על מוט בחרטום (עיצוב 2)
  function pennant(x, z, s, m) {
    tube([x, 0, z], [x - 0.12 * s, 0, z + 0.95 * s], 0.014 * s, chrome, 5);
    const q = (k, e) => { const u = k / 4, h = 0.16 * (1 - u) + 0.012; return B3(x - (0.09 + u * 0.72) * s - 0.03 * e * s, Math.sin(u * 5.2) * 0.055 * s, z + (0.76 - 0.06 * u + e * h) * s); };
    for (let k = 0; k < 4; k++) for (const sd of [1, -1]) f4(D, [q(k, -1), q(k + 1, -1), q(k + 1, 1), q(k, 1)], [sd, 0, 0], m);
  }
  // שני פסי מרוץ על משטח h(x, t): t = y / hw(x). הפס — בין y0 ל-y1 (בחרטום), מ-xa עד xb
  function racing(h, hw, xa, xb, y0, y1, m, n = 9, tgt = Sh, k1 = 0.55) {
    for (const sd of [1, -1]) for (let i = 0; i < n; i++) {
      const x = [lerp(xa, xb, i / n), lerp(xa, xb, (i + 1) / n)], q = (xx, y) => { const u = (xx - xa) / (xb - xa), yy = y * lerp(1, k1, u); return B3(xx, sd * yy, h(xx, yy / hw(xx)) + 0.014); };
      f4(tgt, [q(x[0], y0), q(x[0], y1), q(x[1], y1), q(x[1], y0)], [0, 1, 0], m);
    }
  }

  // ---------- מה ששדרוג מוסיף (up — הדרגות; at — המקומות על הסירה). מנוע — אצל הדגם ----------
  // S: tank [[x, y, z]…] · bait / chair / table / gaff [x, y, z] · rods [[x, y, z, dirY]…] · rig {x, y, z, len} זרועות צד ·
  //    roofRods {x, z, ys} · screen [x, y, z, w, h, tilt] · ant [x, y, z] · dome [x, y, z, r] · whips [[x, y, z, h]…] · k גודל
  function gear(up, S) {
    const k = S.k || 1, blue = C('#2f86c1', 0, 0.45);
    for (let i = 0; i < Math.min(2, up.tank || 0) && S.tank; i++) { // מיכל אלומיניום: גוף מצולע, פס צהוב, פקק אדום
      const [x, y, z] = S.tank[i], lx = 0.62 * k, ly = 0.4 * k, lz = 0.52 * k;
      cb(D, x, y, z + lz / 2, lx, ly, lz, 0.05 * k, alu); for (const d of [-0.32, 0.32]) cb(D, x + d * lx, y, z + lz / 2, 0.035 * k, ly * 1.05, lz * 1.03, 0.012, steel);
      cb(D, x, y, z + lz / 2, 0.11 * k, ly * 1.04, lz * 1.03, 0.012, C('#f2c230', 0, 0.5)); cylB(x + 0.17 * k, y, z + lz + 0.035 * k, 0.06 * k, 0.055 * k, 0.07 * k, 'y', red, 10);
      tube([x - 0.2 * k, y, z + lz], [x - 0.2 * k, y, z + lz + 0.08 * k], 0.02 * k, rubber, 5); tube([x - 0.2 * k, y, z + lz + 0.07 * k], [x - 0.5 * k, y, z + lz * 0.35], 0.018 * k, rubber, 5);
    }
    const F = up.fishing || 0;
    if (F >= 1 && S.rods) for (const [x, y, z, dy = 0] of S.rods) { holder(x, y, z - 0.04, 0.2 * k); rod([x, y, z + 0.02], [-0.3, dy, 0.95], 2.0 * k, org); }
    if (F >= 1 && S.bait) { const [x, y, z] = S.bait; cooler(x, y, z, 0.36 * k, 0.58 * k, 0.42 * k, blue); }
    if (F >= 2 && S.rig) for (const sd of [1, -1]) { // אאוטריגרים: זרוע ארוכה החוצה ולמעלה, תמוכה וחבלים
      const { x, y, z, len } = S.rig, a = [x, sd * y, z], q = (u) => [x - len * 0.42 * u, sd * (y + len * 0.4 * u), z + len * 0.8 * u];
      cylB(x, sd * y, z + 0.05, 0.05 * k, 0.045 * k, 0.12, 'y', steel, 8); sw(D, [a, q(0.35), q(0.7), q(1)], [0.026 * k, 0.021 * k, 0.015 * k, 0.008], alu, { seg: 6, cap1: 'flat' });
      tube([x - 0.35 * k, sd * y, z + 0.02], q(0.2), 0.014, steel, 4); for (const u of [0.45, 0.7, 0.97]) { const c = q(u); cylB(c[0], c[1], c[2], 0.03 * k, 0.03 * k, 0.018, 'y', org, 6); } tube(q(0.98), [x - 0.1, sd * y, z + 0.2], 0.005, white, 3);
    }
    if (F >= 2 && S.roofRods) { const { x, z, ys } = S.roofRods; ys.forEach((y, i) => { holder(x, y, z, 0.2 * k, [-0.45, 0, 0.9]); rod([x - 0.05, y, z + 0.08], [-0.42, (i - (ys.length - 1) / 2) * 0.03, 0.9], 1.55 * k, i % 2 ? red : org); }); }
    if (F >= 3) {
      if (S.chair) { // כיסא מאבק: עמוד, מושב לבן, משענת, ידיות ומשענת רגליים. פונה אחורה
        const [x, y, z] = S.chair, h = 0.5 * k, m = C('#f7f7f3', 0, 0.45);
        cylB(x, y, z + h * 0.4, 0.09 * k, 0.07 * k, h * 0.8, 'y', steel, 10); cylB(x, y, z + 0.02, 0.2 * k, 0.17 * k, 0.04, 'y', steel, 12); cb(D, x, y, z + h, 0.5 * k, 0.52 * k, 0.12 * k, 0.04, m);
        cb(D, x + 0.24 * k, y, z + h + 0.33 * k, 0.1 * k, 0.52 * k, 0.6 * k, 0.04, m, { rx: -0.14, top: [0.85, 1] }); cb(D, x + 0.185 * k, y, z + h + 0.34 * k, 0.02, 0.3 * k, 0.36 * k, 0.008, blue, { rx: -0.14 });
        for (const sd of [1, -1]) { cb(D, x, y + sd * 0.29 * k, z + h + 0.2 * k, 0.44 * k, 0.06 * k, 0.05 * k, 0.015, m); tube([x + 0.12 * k, y + sd * 0.28 * k, z + h], [x + 0.12 * k, y + sd * 0.29 * k, z + h + 0.18 * k], 0.018 * k, steel, 5); tube([x - 0.2 * k, y + sd * 0.15 * k, z + h - 0.04], [x - 0.5 * k, y + sd * 0.15 * k, z + 0.16 * k], 0.02 * k, steel, 5); }
        cb(D, x - 0.52 * k, y, z + 0.17 * k, 0.16 * k, 0.42 * k, 0.03, 0.01, C('#b98750', 0, 0.6)); tube([x - 0.18 * k, y, z + h + 0.06], [x - 0.24 * k, y, z + h + 0.16 * k], 0.04 * k, steel, 7);
      }
      if (S.table) { const [x, y, z] = S.table; cb(D, x, y, z + 0.76 * k, 0.4 * k, 0.72 * k, 0.05, 0.015, blue); cb(D, x + 0.19 * k, y, z + 0.83 * k, 0.03, 0.72 * k, 0.12 * k, 0.01, white); for (const sd of [1, -1]) tube([x, y + sd * 0.26 * k, z], [x, y + sd * 0.26 * k, z + 0.75 * k], 0.024 * k, steel, 6); cb(D, x - 0.05 * k, y - 0.18 * k, z + 0.8 * k, 0.2 * k, 0.06 * k, 0.02, 0.006, org); }
      if (S.gaff) { const [x, y, z, l = 1.5] = S.gaff; tube([x, y, z], [x + l, y, z + 0.02], 0.018, C('#e8ecee', 0.3, 0.4), 6); tube([x, y, z], [x + 0.28, y, z], 0.026, org, 6); const e = [x + l, y, z + 0.02]; tube(e, [e[0] + 0.1, y, z - 0.05], 0.011, steel, 4); tube([e[0] + 0.1, y, z - 0.05], [e[0] + 0.02, y, z - 0.13], 0.009, steel, 4); }
    }
    const E = up.elec || 0;
    if (E >= 1) { if (S.screen) display(...S.screen); if (S.ant) dome(S.ant[0], S.ant[1], S.ant[2], 0.13 * k, 0.17 * k); if (S.whips) whip(...S.whips[0]); }
    if (E >= 2) { if (S.dome) { const [x, y, z, r] = S.dome; cylB(x, y, z + 0.05, r * 0.45, r * 0.4, 0.1, 'y', white, 10); dome(x, y, z + 0.08, r, r * 0.72); sw(D, [[x, y, z + 0.08 + r * 0.2], [x, y, z + 0.08 + r * 0.28]], [r * 1.005, r * 1.005], C('#2f86c1', 0, 0.4), { seg: 14 }); } if (S.whips && S.whips[1]) whip(...S.whips[1]); }
  }
  // קשת לבנה לכיפת מכ"ם — בסירה בלי גג
  function arch(x, w, z0, z1, m, lean = 0.3, r = 0.05) { const q = (sd) => [[x, sd * w, z0], [x - lean * 0.6, sd * w * 0.97, lerp(z0, z1, 0.7)], [x - lean * 0.92, sd * w * 0.88, z1 - 0.07], [x - lean, sd * w * 0.7, z1], [x - lean, 0, z1 + 0.02]]; for (const sd of [1, -1]) sw(D, q(sd), [r * 1.1, r, r, r, r], m, { seg: 8, ref: [0, 0, 1] }); }

  return { alu, steel, org, red, cork, rubber, loft, sw, cb, slab, rect, band, strake, house, houseSec, pillar, stem, pole, outboard, seat, bench, screen, cooler, rod, holder, dome, whip, display, gauges, pennant, racing, gear, arch, TT };
}

// ---------- הגוף והחלקים של דגם, והדרגות ----------
const FISH0 = { boat_f600: 1, boat_f740: 1, boat_f1100: 2 }; // ציוד הדיג מהמפעל (catalog.js — fish0)
export function upOf(id, custom) {
  const u = (custom && custom.up) || { fishing: FISH0[id] || 0 }, q = (v, m) => clamp(v | 0, 0, m);
  return { engine: q(u.engine, 2), tank: q(u.tank, 2), fishing: q(u.fishing, 3), elec: q(u.elec, 2), design: q(u.design, 2) };
}
export const lum = (hex) => { const c = lin(hex); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };

// הגוף ועוד כל החלקים, בקריאה אחת
export function hull5(info, lv, up, H) {
  const K = boatKit(info, lv, { v5: true, ...H }), P = boatParts(K);
  // פסי המרוץ: בצבע הפס, ואם הוא בהיר כמו הסיפון הלבן — בצבע הגוף
  const race = (deckLight) => (deckLight && lum(lv.stripe) > 0.6 ? K.paint : K.stripe);
  return { ...K, ...P, rubM: H.rub ? K.C(...H.rub) : K.chrome, up, lv, race, vin: K.C(lv.stripe, 0, 0.5) };
}
// רצועות הצבע בדופן של סירה קטנה: תחתית, קו מים, גוף, פס (ובעיצוב 2 — פס רחב), גוף. s0 — הגובה היחסי של הפס, th — עוביו
export const levels = (wide, s0 = 0.6, th = 0.09, cap = null) => ({ keel, bootZ, boot, stripe, paint, gel }) => [
  [(x) => keel(x) * 0.98, boot], [(x) => keel(x) * 0.42, boot], [() => bootZ, gel], [() => bootZ + 0.035, paint],
  [(x, T) => T * s0 - (wide ? 0.16 : 0), stripe], [(x, T) => T * s0 + th * 0.5, stripe], [(x, T) => T * s0 + th + (wide ? 0.08 : 0), paint], [(x, T) => T - 0.09, cap || paint], [(x, T) => T, null]];
