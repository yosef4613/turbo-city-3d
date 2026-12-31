// r9-cars-a: דגמי הקבוצה (הפורמט — looks_a.js)
import { fine } from './looks_a_kit.js';
function mpv(h) {
  const K = fine(h), { lin, near, lod, S, B, patch, disc, SX, shade, paint, lerp, lip, line, ruled } = K, one = 1, z = (d) => d - S.L / 2;
  const BRONZE = { c: lin('#8a7262'), mr: [0.85, 0.32] }, BRONZE_D = { c: lin('#776154'), mr: [0.7, 0.4] }, PANEL = { c: lin('#090a0c'), mr: [0.2, 0.2] };
  const nBody = B.shell.n;
  // ---- חזית ----
  // פס אור דק וישר לכל הרוחב, בקצה המכסה
  const bar = (y, e = 0.9) => [-1, -0.96, -0.9, -0.8, -0.66, -0.4, 0, 0.4, 0.66, 0.8, 0.9, 0.96, 1].map((k) => [k * e, y]);
  ruled('gloss', bar(0.942), bar(0.984), { n: [20, 1], off: 0.004, far: 2, one });
  line('drl', bar(0.966, 0.88), 0.013, { n: 20, off: 0.012, one, far: 2 });
  // כפתור עגול וחלק, בלי צורה בתוכו
  if (near) { const p = K.F(0, 0.872); disc(B.detail, [p[0], p[1], p[2] - 0.007], K.nF, 0.034, BRONZE, 18); }
  // סבכת מעוינים רחבה, ובאמצעה לוח כהה ללוחית
  const G0 = [[-0.862, 0.45], [-0.845, 0.41], [-0.6, 0.385], [0, 0.378], [0.6, 0.385], [0.845, 0.41], [0.862, 0.45]], G1 = [[-0.868, 0.735], [-0.852, 0.775], [-0.6, 0.796], [0, 0.803], [0.6, 0.796], [0.852, 0.775], [0.868, 0.735]];
  K.mouth(G0, G1, { one, n: [22, 2], mesh: [6, 22], mt: 0.0065, inset: 0.05, sm: BRONZE_D, rim: 0.016, out: 0.012 });
  if (near) ruled(PANEL, [[-0.5, 0.488], [0.5, 0.488]], [[-0.5, 0.65], [0.5, 0.65]], { one, n: [8, 1], off: 0.017 });
  // הפנס הזקוף: תאים בחלק העליון, לוח כהה למטה, ומסגרת ברונזה סביבו
  const X = [0.592, 0.704], Y = [0.545, 0.608, 0.671];
  if (!near) { ruled('#24282c', [[0.57, 0.45], [0.825, 0.46]], [[0.57, 0.75], [0.825, 0.74]], { n: [4, 1], off: 0.012, far: 2 }); ruled('head', [[0.6, 0.675], [0.8, 0.68]], [[0.6, 0.715], [0.8, 0.715]], { n: [2, 1], off: 0.02, far: 2 }); } else K.headlamp([[0.57, 0.462], [0.59, 0.444], [0.805, 0.452], [0.826, 0.472]], [[0.57, 0.735], [0.59, 0.754], [0.808, 0.746], [0.828, 0.727]], { lift: 0.021, n: [6, 2], eyes: X.map((x) => [[x + 0.049, Y[2] + 0.026], 0.02]), amber: [[[0.594, 0.553], [0.8, 0.555]], [[0.594, 0.57], [0.8, 0.572]]], glowAt: [0.7, 0.69], glow: 0.36 });
  if (near) {
    for (const x of X) for (const y of Y) ruled({ c: lin('#5b6167'), mr: [0.85, 0.24] }, [[x, y], [x + 0.098, y]], [[x, y + 0.05], [x + 0.098, y + 0.05]], { n: [1, 1], off: 0.03 });
    ruled(PANEL, [[0.585, 0.458], [0.812, 0.466]], [[0.578, 0.53], [0.818, 0.532]], { n: [5, 1], off: 0.041 });
    lip(BRONZE, [[0.556, 0.6], [0.556, 0.462], [0.58, 0.433], [0.81, 0.441], [0.84, 0.468], [0.843, 0.6], [0.842, 0.73], [0.815, 0.758], [0.585, 0.766], [0.556, 0.74], [0.556, 0.6]], [0.009, 0.014], { off: 0.016, seg: 4, want: (s) => [s * 0.25, 0.05, -0.95], cap: 0, ref: [0, 0, 1] });
  }
  // פס ברונזה תחתון ומתחתיו שפה כהה
  ruled('grille', [[-0.8, 0.25], [0, 0.24], [0.8, 0.25]], [[-0.85, 0.3], [0, 0.288], [0.85, 0.3]], { one, n: [18, 1], off: 0.005, far: 1 });
  lip(BRONZE, [[-0.885, 0.335], [-0.7, 0.316], [-0.35, 0.306], [0, 0.303], [0.35, 0.306], [0.7, 0.316], [0.885, 0.335]], [0.011, 0.02], { one, off: 0.004, seg: 5 });
  let dH = 0.12; while (dH < 0.5 && S.section(dH).pts[16][0] < 0.8) dH += 0.01;
  if (near) for (const s of SX) patch(B.shell, (u, v) => { const d = lerp(dH, S.k0 - 0.07, u), x = lerp(0.79, 0.835, u); return K.T(d, s * (x + (v - 0.5) * 0.006)); }, 8, 1, 0.004, K.fixed('#1b1d20'), K.UP); // קו מכסה המנוע
  const cut = (P, o) => line('#1b1d20', P, 0.0055, { off: 0.005, ...o });
  cut([[null, 0.95, 0.27], [null, 0.86, 0.325], [null, 0.78, 0.35], [null, 0.752, 0.38], [null, 0.745, 0.53]], { n: 9 });
  // ---- צד ----
  // קו כתף מקשת אל קשת, וקו תחתון
  // קפל רציף: הצורה והנורמלים מחושבים יחד (הפח + הבליטה), ולכן אין פאות בהירות או כהות. הפאה התחתונה והעליונה נולדות מהפח ונפגשות בקו חד
  const crease = (d0, d1, yOf, lo, hi, out, n, slim) => { if (!near) return; for (const s of SX) for (const [e, k] of [[-lo, 2], [hi, 1]]) {
    const M = B.shell, i0 = M.n, w = (u) => { const t = Math.min(1, u * 3.2, (1 - u) * 3.2); return t * t * (3 - 2 * t); }, W = (u) => (slim ? Math.max(0.12, w(u)) : 1), H = (d, y) => { const u = (d - d0) / (d1 - d0), t = Math.max(0, 1 - Math.abs((y - yOf(u)) / (e * W(u)))); return u <= 0 || u >= 1 ? 0 : out * w(u) * t * t; };
    patch(M, (u, v) => { const d = lerp(d0, d1, u), y = yOf(u) + e * W(u) * (1 - v), p = K.SD(d, y, s); return [p[0] + s * H(d, y), p[1], p[2]]; }, n, k, 0.0015, paint, K.side(s));
    for (let i = i0; i < M.n; i++) { // הנורמל: שיפוע הפח במרווח רחב, ועליו שיפוע הבליטה
      const y = M._pos[i * 3 + 1], d = M._pos[i * 3 + 2] + S.L / 2, dc = Math.min(3.58, Math.max(1.5, d)), X = (a, b) => s * K.SD(a, b, s)[0], u = (d - d0) / (d1 - d0), eu = e * W(u), g = Math.abs((y - yOf(u)) / eu), my = (X(dc, y + 0.04) - X(dc, y - 0.04)) / 0.08 + (g < 1 ? (2 * out * w(u) * (1 - Math.min(1, g)) * -Math.sign(e)) / Math.abs(eu) : 0), mz = (X(dc + 0.06, y) - X(dc - 0.06, y)) / 0.12 + (H(d + 0.03, y) - H(d - 0.03, y)) / 0.06, l = Math.hypot(1, my, mz);
      M._nor[i * 3] = s / l; M._nor[i * 3 + 1] = -my / l; M._nor[i * 3 + 2] = -mz / l;
    }
  } };
  crease(0.98, 4.1, (u) => lerp(0.856, 0.878, u), 0.17, 0.014, 0.011, 10, 1);
  crease(1.45, 3.65, (u) => lerp(0.47, 0.49, u), 0.05, 0.12, 0.011, 9);
  // קשתות נפוחות: מדרגה חדה מעל הגלגל
  if (near) for (const da of S.AX) for (const s of SX) {
    const at = (u, r, k) => { const a = lerp(-0.07, 1.07, u) * Math.PI, p = K.SD(da - Math.cos(a) * r, Math.max(S.gc + 0.07, S.r + Math.sin(a) * r), s); return [p[0] + s * k, p[1], p[2]]; }, r0 = S.ra + 0.016, f = (u) => Math.min(1, u * 5, (1 - u) * 5);
    patch(B.shell, (u, v) => at(u, lerp(r0, S.ra + 0.085, v), lerp(0.008, 0.016, v) * f(u) + 0.001), 14, 1, 0, paint, K.side(s));
    patch(B.shell, (u, v) => at(u, lerp(S.ra + 0.085, S.ra + 0.095, v), lerp(0.016 * f(u) + 0.001, 0.001, v)), 14, 1, 0, shade(0.45), K.side(s));
  }
  // העמוד הקדמי בצבע הגוף: החלון הקבוע הקטן נגמר במשולש
  const yS = (d) => S.ySh(d) - 0.004, yT = (d) => S.section(d).pts[16][1];
  ruled('paint', [0.72, 0.85, 0.97, 1.09].map((d) => [null, yS(d), d]), [0.72, 0.84, 0.93, 1.0].map((d) => [null, yT(d), d]), { n: [6, 3], off: 0.007, far: 1, idx: 1 });
  if (!near) { const D = [0.76, 1.05, 1.35, 1.65, 1.95], e = (i) => D.map((d) => [null, S.section(d).pts[i][1], d]); ruled('paint', e(15), e(17), { n: [9, 1], off: 0.004, far: 1, idx: 1 }); } // העמוד הקדמי נשאר בצבע הגוף גם מרחוק
  if (near) { // חלון הזזה בתוך השמשה של הדלת האחורית, ומפריד דק בין הדלת לחלון האחרון
    const Q = [[1.62, 2.72], [1.24, 2.72], [1.2, 2.76], [1.2, 3.06], [1.24, 3.1], [1.62, 3.1], [1.66, 3.06], [1.66, 2.76], [1.62, 2.72]];
    for (let i = 1; i < Q.length; i++) line('#33373c', [[null, ...Q[i - 1]], [null, ...Q[i]]], 0.007, { n: 1, off: 0.004, want: K.side });
  }
  // מסילת דלת ההזזה: תעלה כהה מתחת לחלון האחורי ופס אור
  ruled('#08090a', [[null, 1.045, 4.02], [null, 1.05, 5.02]], [[null, 1.08, 4.02], [null, 1.085, 5.02]], { n: [5, 1], off: 0.004, far: 1 });
  line('silver', [[null, 1.061, 4.04], [null, 1.066, 5.0]], 0.006, { n: 5, off: 0.007 });
  // שתי ידיות צמודות בשקע אחד, משני צדי עמוד האמצע
  const c1 = S._doors ? S._doors.front.c1 : 2.535;
  if (near) {
    const box = (w, y0, y1, e) => [[-w, y0 + e], [-w + e, y0], [w - e, y0], [w, y0 + e]].map(([d, y]) => [null, y, c1 + d]), top = (w, y0, y1, e) => [[-w, y1 - e], [-w + e, y1], [w - e, y1], [w, y1 - e]].map(([d, y]) => [null, y, c1 + d]), o = { idx: 1, want: K.side };
    ruled('#1b1d20', box(0.19, 0.894, 1.036, 0.026), top(0.19, 0.894, 1.036, 0.026), { ...o, n: [3, 1], off: 0.012 });
    ruled(shade(0.45), box(0.186, 0.898, 1.032, 0.025), top(0.186, 0.898, 1.032, 0.025), { ...o, n: [3, 1], off: 0.0135 });
    ruled(shade(0), box(0.172, 0.99, 1.026, 0.012), top(0.172, 0.99, 1.026, 0.012), { ...o, n: [3, 1], off: 0.015 });
    for (const [d, code] of [[c1 - 0.092, 1], [c1 + 0.092, 4]]) for (const s of SX) { // ידית: מוט שטוח שבולט מהשקע
      const from = h.nowAt(B), P = [-0.07, 0, 0.07].map((e) => { const p = K.SD(d + e, 0.965, s); return [p[0] + s * (e ? 0.02 : 0.032), p[1], p[2]]; });
      B.shell.sweep(P, P.map(() => [0.013, 0.012, 3]), paint, { seg: 6, ref: K.UP, cap0: 'flat', cap1: 'flat' }); h.markDoor(B, from, code + (s > 0 ? 1 : 0));
    }
  }
  K.mirror(1.5, 1.105, { m: 'gloss', gap: 0.03, w: 0.165, h: 0.082, seg: 8 });
  // ---- אחור ----
  const xl = (y) => (y < 1.1 ? 0.81 : 0.81 - (y - 1.1) * 0.15), w2 = (s) => [s * 0.35, 0.1, 0.93], YB = 0.6, YT = 1.74;
  // הפנס הוא גוף אחד חלק: פנים ישרות מלמטה עד מתחת לגג, ודופן שיורדת אל הפח. k — 0 הקצה הפנימי, 1 החיצוני
  const zAt = (y) => { let m = -9; for (const dy of [-0.05, -0.02, 0, 0.02, 0.05]) for (const k of [0.1, 0.5, 0.95]) { const q = K.R(xl(y + dy) + 0.01 + 0.082 * k, y + dy); if (q) m = Math.max(m, q[2] + 0.007 + 0.026 * k * k); } return m; };
  const zz = Array.from({ length: 13 }, (_, i) => { const y = lerp(YB, YT, i / 12); return [y, zAt(y)]; });
  const pod = (s, o) => (k, y) => [s * (xl(y) + 0.01 + 0.082 * k), y, K.curve(zz, y) + o - 0.026 * k * k];
  for (const s of SX) {
    const P = pod(s, 0), G = pod(s, 0.0035), C = pod(s, 0.007), red = { c: lin('#8f0f16'), mr: [0, 0.2], g: K.LG.tail };
    if (!near) { patch(B.lights, (u, v) => pod(s, K.up * (lod === 2 ? 1.4 : 1))(u, lerp(YB, YT, v)), 1, lod === 1 ? 4 : 2, 0, { c: lin('#b01820'), mr: [0, 0.2], g: K.LG.tail }, w2(s)); continue; }
    patch(B.shell, (u, v) => P(u, lerp(YB - 0.008, YT + 0.008, v)), 2, 6, 0, K.fixed('#070708'), w2(s));
    patch(B.shell, (u, v) => { const y = lerp(YB - 0.008, YT + 0.008, v), p = P(1, y); return [p[0] + s * 0.004 * u, y, p[2] - 0.09 * u]; }, 1, 6, 0, K.fixed('#070708'), K.side(s));
    patch(B.shell, (u, v) => { const y = lerp(YB - 0.008, YT + 0.008, v), p = P(0, y); return [p[0], y, p[2] - 0.03 * u]; }, 1, 6, 0, K.fixed('#070708'), K.side(-s));
    for (let k = 0; k < 14; k++) for (const c of [0, 1]) { // ריבועי האור: רוורס, איתות, ומעליהם האדומים
      const y0 = YB + 0.006 + k * 0.081, m = k < 2 ? K.LAMP.rev : k < 4 ? K.amber(s) : (k + c) % 2 ? K.LAMP.led : red;
      patch(B.lights, (u, v) => G(0.07 + c * 0.45 + u * 0.39, y0 + v * 0.069), 1, 1, 0, m, w2(s));
    }
    patch(B.glass, (u, v) => C(u, lerp(YB, YT, v)), 2, 6, 0, { t: 0 }, w2(s));
    h.glows.push({ p: P(0.5, 1.3).map((x, i) => x + (i === 2 ? 0.03 : 0)), n: K.nR, size: 0.32, g: K.LG.tail, col: '#ff2a20' });
  }
  // שמשה אחורית רחבה וכהה עד קווי הדלת
  ruled('gloss', [[-0.765, 1.14], [-0.735, 1.09], [0, 1.06], [0.735, 1.09], [0.765, 1.14]], [[-0.685, 1.74], [-0.67, 1.785], [0, 1.8], [0.67, 1.785], [0.685, 1.74]], { at: 'R', one, n: [12, 2], off: 0.012, far: 1, want: () => K.nR });
  if (near) { // הדופן שבין השמשה לפגוש: נורמלים חלקים, כדי שההשתקפות לא תישבר על הרשת
    const M = B.shell, P = M._pos, N = M._nor;
    for (let i = 0; i < nBody; i++) { const x = P[i * 3], y = P[i * 3 + 1]; if (!M._msk[i] || P[i * 3 + 2] < S.L / 2 - 0.1 || y < 0.3 || y > 1.12 || N[i * 3 + 2] < 0.3) continue; const w = 1 - Math.min(1, Math.max(0, (Math.abs(x) - 0.6) / 0.15)), n = [x * 0.16, 0.1, 0.99].map((v, k) => lerp(N[i * 3 + k], v, w)), l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) N[i * 3 + k] = n[k] / l; }
  }
  K.plateWell('R', 0.62);
  if (near) {
    cut([[0.8, 0.475], [0.802, 0.8], [xl(1.1) - 0.004, 1.1], [xl(1.45) - 0.004, 1.45], [xl(1.78) - 0.004, 1.78]], { at: 'R', n: 12, want: w2 });
    cut([[-0.8, 0.475], [-0.4, 0.475], [0, 0.475], [0.4, 0.475], [0.8, 0.475]], { at: 'R', one, n: 8, want: () => K.nR });
    // קפל רוחבי בדלת, ידית שקועה מעל הלוחית, ומגב
    for (const [e, k] of [[-0.16, 0.95], [0.035, 1]]) patch(B.shell, (u, v) => { const x = (u - 0.5) * 1.56, f = Math.min(1, (1 - Math.abs(u * 2 - 1)) * 6), p = K.R(x, 0.95 + e * (1 - v) * lerp(0.2, 1, f)); return [p[0], p[1], p[2] + 0.015 * (e < 0 ? v * v : v) * f]; }, 12, e < 0 ? 2 : 1, 0.002, shade(k), K.nR);
    ruled('gloss', [[-0.2, 0.775], [0.2, 0.775]], [[-0.21, 0.812], [0.21, 0.812]], { at: 'R', one, n: [4, 1], off: 0.006 });
    lip('black', [[0.03, 1.125], [-0.2, 1.14], [-0.47, 1.175]], [0.008, 0.008], { at: 'R', one, off: 0.022, want: () => K.nR });
  }
  lip(BRONZE, [[-0.86, 0.345], [-0.7, 0.335], [-0.35, 0.33], [0, 0.33], [0.35, 0.33], [0.7, 0.335], [0.86, 0.345]], [0.009, 0.014], { at: 'R', one, seg: 4, off: 0.004, want: () => K.nR });
  // מפריד הפגוש: חריץ כהה לכל הרוחב מתחת לדלת, ותפר שממשיך בצד אל הקשת
  if (near) { ruled('#121416', [[-0.87, 0.428], [-0.6, 0.422], [0, 0.42], [0.6, 0.422], [0.87, 0.428]], [[-0.87, 0.452], [-0.6, 0.452], [0, 0.452], [0.6, 0.452], [0.87, 0.452]], { at: 'R', one, n: [12, 1], off: 0.006, want: () => K.nR }); cut([[null, 0.44, 5.12], [null, 0.443, 4.95], [null, 0.46, 4.68]], { n: 4, want: K.side }); }
  if (!near) ruled('#17191b', [[-0.72, 0.21], [0, 0.2], [0.72, 0.21]], [[-0.76, 0.33], [0, 0.33], [0.76, 0.33]], { at: 'R', one, n: [8, 1], off: 0.012, far: 2, want: () => K.nR });
  // ספוילר גג עם פנס בלימה
  if (lod < 2) (h.onLid || ((f) => f()))(() => {
    const D0 = S.k2 - 0.026, X0 = 0.68, y1 = S.ytop(S.k2 - 0.03) - 0.012, tip = (x) => z(S.L - 0.085 - 0.07 * (x / X0) ** 2), yy1 = (x) => y1 - 0.03 * Math.abs(x / X0) ** 3, sp = (u) => (u - 0.5) * 2 * X0;
    patch(B.shell, (u, v) => { const x = sp(u), a = K.T(D0, x); return [x, lerp(a[1] + 0.003, yy1(x), v), lerp(a[2], tip(x), v)]; }, near ? 10 : 4, near ? 2 : 1, 0, paint, K.UP);
    patch(B.shell, (u, v) => { const x = sp(u); return [x, yy1(x) - v * 0.045, tip(x) - v * 0.012]; }, near ? 10 : 4, 1, 0, paint, K.nR);
    if (!near) return;
    patch(B.detail, (u, v) => { const x = sp(u); return [x, yy1(x) - 0.045, tip(x) - 0.012 - v * 0.12]; }, 8, 1, 0, PANEL, [0, -1, 0]);
    patch(B.lights, (u, v) => { const x = (u - 0.5) * 0.44; return [x, yy1(x) - 0.016 - v * 0.014, tip(x) + 0.002]; }, 4, 1, 0, { ...K.LAMP.led }, K.nR);
  });
}
// ==== grandmpv ====
// מיניוואן בלבוש רכב שטח: מכסה מנוע ארוך, סבכה עם צלעות זקופות, פנס זקוף עם מוליך אור בצורת ר', דלת הזזה עם מסילה, לוח כסוף על העמוד האחורי ופס אור אחורי לכל הרוחב
function grandmpv(h) {
  const K = fine(h), { lin, near, lod, S, B, patch, SX, lerp } = K, one = 1, z = (d) => d - S.L / 2, SATIN = { c: lin('#b4b9be'), mr: [0.75, 0.3] }, DK = { c: lin('#15171a'), mr: [0.1, 0.4] }, INK = K.fixed('#0b0c0e'), X7 = (e, y, up = 0) => [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((k) => [k * e, y + up * k * k]);
  // ---- חזית ----
  K.mouth(X7(0.61, 0.62), X7(0.625, 0.895), { one, n: [11, 2], vert: near ? 21 : 0, slats: 2, st: 0.013, sm: { c: lin('#6d7379'), mr: [0.8, 0.3] }, rim: 0.016, out: 0.02, rimM: near ? SATIN : 0 });
  const lo = [[0.655, 0.77], [0.725, 0.765], [0.755, 0.625], [0.86, 0.6], [null, 0.61, 0.2], [null, 0.75, 0.32]], hi = [[0.655, 0.905], [0.73, 0.915], [0.8, 0.925], [0.88, 0.932], [null, 0.945, 0.24], [null, 0.955, 0.42]];
  if (lod === 2) for (const P of [lo, hi]) { P.length = 4; for (const p of P) p[0] = Math.min(p[0], 0.85); } // הפינה בולטת שם מהרשת הגסה
  K.headlamp(lo, hi, { lift: 0.008, cover: 0, n: [12, 3], house: { c: lin('#121417'), mr: [0.35, 0.12] }, eyes: [[[0.795, 0.82], 0.03], [[0.795, 0.735], 0.026]], amber: [[[null, 0.79, 0.21], [null, 0.82, 0.31]], [[null, 0.83, 0.21], [null, 0.855, 0.33]]] });
  const drl = (a, b, n) => K.ruled('drl', a, b, { n, off: near ? 0.03 : 0.02, want: K.n1, far: 1 });
  drl([[0.675, 0.884], [0.8, 0.894], [0.87, 0.9], [null, 0.91, 0.22]], [[0.675, 0.898], [0.8, 0.91], [0.87, 0.916], [null, 0.928, 0.22]], [8, 1]); if (near) { drl([[0.84, 0.635], [0.862, 0.632]], [[0.846, 0.893], [0.87, 0.898]], [1, 4]); drl([[0.755, 0.66], [0.84, 0.638]], [[0.752, 0.674], [0.84, 0.652]], [3, 1]); }
  K.mouth(X7(0.6, 0.315), X7(0.66, 0.41), { one, n: [12, 2], slats: 3, st: 0.012, rim: 0.012, out: 0.012, rimM: DK, far: 1 });
  if (lod < 2) K.ruled(near ? SATIN : 'silver', [[-0.9, 0.44], [-0.84, 0.255], [-0.5, 0.235], [0.5, 0.235], [0.84, 0.255], [0.9, 0.44]], [[-0.84, 0.47], [-0.735, 0.31], [-0.5, 0.285], [0.5, 0.285], [0.735, 0.31], [0.84, 0.47]], { one, idx: 1, n: [20, 1], off: 0.012, far: 1, want: () => K.nF });
  K.plateWell('F', 0.485);
  // ---- צד: קו כתף, קפל תחתון, דלת הזזה, לוח כסוף ----
  K.fold([[null, 0.9, 0.36], [null, 0.94, 1.6], [null, 0.955, 2.6], [null, 0.965, 3.7], [null, 0.975, 4.9]], 0.07, 0.03, { out: 0.013, n: 8, f0: 3, f1: 4 });
  K.fold([[null, 0.45, 1.5], [null, 0.455, 2.4], [null, 0.475, 3.54]], 0.05, 0.05, { out: 0.013, n: 7, f1: 6 });
  const D = S._doors, r1 = D ? D.rear.c1 : 3.84, r0 = D ? D.rear.c0 : 2.48;
  K.handle(r0 - 0.17, 1.02, 1, { w: 0.19 }); K.handle(r0 + 0.17, 1.022, 4, { w: 0.19 });
  K.ruled('#08090a', [[null, 1.042, r1 + 0.02], [null, 1.046, 4.92]], [[null, 1.074, r1 + 0.02], [null, 1.076, 4.92]], { n: [6, 1], off: 0.016, far: 1, want: K.side });
  if (near) K.line(SATIN, [[null, 1.057, r1 + 0.04], [null, 1.06, 4.9]], 0.007, { n: 6, off: 0.021, want: K.side });
  K.line('silver', [[null, 0.345, 1.42], [null, 0.35, 3.5]], 0.012, { n: 6, off: 0.012, want: K.side, far: 1 });
  K.mirror(1.68, 1.13, { w: 0.18, h: 0.085, gap: 0.045 });
  if (near) for (const s of SX) patch(B.detail, (u, v) => { const t = lerp(0.04, 0.96, u) * Math.PI, r = lerp(S.r + 0.008, S.ra + 0.012, v); return [s * 0.865, S.r + Math.sin(t) * r, z(S.dB - Math.cos(t) * r)]; }, 8, 1, 0, h.A.under, K.side(s)); // בתוך הקשת האחורית: ציפוי כהה, שלא יציצו חלקי פנים
  // לוח העמוד האחורי: משופע, עם חריצים
  const ys = (d) => S.ySh(d) + 0.012, yt = (d) => S.section(d).pts[15][1] + 0.01, pan = (m, a, b, o) => K.ruled(m, [[null, ys(a[0]), a[0]], [null, ys(a[1]), a[1]]], [[null, yt(b[0]), b[0]], [null, yt(b[1]), b[1]]], { n: [2, 4], idx: 1, want: K.side, ...o });
  pan(near ? SATIN : 'silver', [3.66, 3.9], [3.86, 4.13], { off: near ? 0.008 : 0.012, far: 2 });
  if (near) for (let i = 1; i < 5; i++) { const a = 3.66 + i * 0.048, b = 3.86 + i * 0.054; pan('#33383d', [a - 0.004, a + 0.004], [b - 0.004, b + 0.004], { n: [1, 4], off: 0.011 }); }
  // ---- אחור: פס אור לכל הרוחב שיורד בפינות, לוחית בשקע, פגוש כהה עם לוח כסוף ----
  const tLo = [[0.58, 1.03], [0.735, 1.03], [0.775, 0.74], [0.87, 0.72], [null, 0.735, 4.97], [null, 0.99, 4.8]], tHi = [[0.58, 1.1], [0.735, 1.1], [0.8, 1.1], [0.86, 1.1], [null, 1.1, 4.94], [null, 1.09, 4.76]];
  if (!near) K.ruled(h.L_TAIL, tLo, tHi, { at: 'R', n: [lod === 2 ? 20 : 14, 1], off: lod === 2 ? 0.03 : 0.03, far: 2, uv: 1, want: K.n2 }); else K.taillamp(tLo, tHi, { n: [12, 3], cover: 0, rev: [[[0.79, 0.76], [0.865, 0.75]], [[0.79, 0.8], [0.865, 0.795]]], amber: [[[0.79, 0.82], [0.865, 0.815]], [[0.79, 0.86], [0.865, 0.86]]] });
  K.ruled('gloss', X7(0.6, 1.032), X7(0.6, 1.098), { at: 'R', one, n: [12, 1], off: 0.01, far: 1, want: () => K.nR }); K.ruled('led', X7(0.75, 1.066), X7(0.75, 1.082), { at: 'R', one, n: [14, 1], off: near ? 0.024 : 0.03, far: 2, want: () => K.nR });
  if (near) for (const [a, b, m] of [[[[0.8, 0.88], [0.822, 0.878]], [[0.8, 1.066], [0.822, 1.066]], [1, 3]], [[[0.845, 0.88], [0.865, 0.878]], [[0.845, 1.066], [0.865, 1.066]], [1, 3]]]) K.ruled('led', a, b, { at: 'R', n: m, off: 0.021, want: K.n2 });
  K.plateWell('R', 0.715, { w: 0.296, h: 0.13, e: 0.03 }); if (near) K.ruled('paint', X7(0.84, 0.4), X7(0.84, 0.494), { at: 'R', one, n: [12, 1], off: 0.005, want: () => K.nR });
  K.ruled('gloss', X7(0.79, 1.135), [[-0.77, 1.31], [-0.71, 1.25], [0, 1.235], [0.71, 1.25], [0.77, 1.31]], { at: 'R', one, n: [14, 1], off: near ? 0.007 : 0.014, far: 1, want: () => K.nR });
  K.ruled('gloss', [[0.6, 1.2], [0.655, 1.4], [0.69, 1.655]], [[0.785, 1.2], [0.768, 1.4], [0.735, 1.665]], { at: 'R', n: [4, 1], off: near ? 0.0075 : 0.014, far: 1, want: () => K.nR });
  if (near) {
    const cut = (P, o) => K.line({ ...INK, m: 0 }, P, 0.008, { at: 'R', off: 0.006, ...o });
    cut([[-0.8, 0.5], [-0.4, 0.5], [0, 0.5], [0.4, 0.5], [0.8, 0.5]], { one, n: 8, want: () => K.nR }); for (const s of SX) patch(B.shell, (u, v) => K.R(s * (0.8 + (v - 0.5) * 0.008), lerp(0.5, 0.72, u)), 3, 1, 0.005, INK, K.nR);
    K.fold([[-0.72, 0.955], [-0.35, 0.965], [0, 0.968], [0.35, 0.965], [0.72, 0.955]], 0.1, 0.03, { one, at: 'R', out: 0.016, n: 12, f0: 6, f1: 6, want: () => K.nR });
    K.ruled('gloss', [[-0.19, 0.862], [0.19, 0.862]], [[-0.2, 0.895], [0.2, 0.895]], { at: 'R', one, n: [4, 1], off: 0.008 });
    for (const s of SX) patch(B.shell, (u, v) => K.R(s * lerp(0.74, 0.88, u), 0.425 + v * 0.025), 2, 1, 0.012, K.fixed('#a5121a'), K.n2(s));
    K.lip('black', [[0.02, 1.2], [-0.2, 1.215], [-0.44, 1.245]], [0.008, 0.008], { at: 'R', one, off: 0.02, want: () => K.nR });
  }
  K.ruled(near ? DK : '#15171a', X7(0.82, 0.235), X7(0.86, 0.4), { at: 'R', one, n: [14, 2], off: near ? 0.008 : 0.02, far: 2, want: () => K.nR }); K.ruled(near ? SATIN : 'silver', X7(0.44, 0.26), X7(0.5, 0.335), { at: 'R', one, n: [8, 1], off: near ? 0.016 : 0.03, far: 1, want: () => K.nR });
  // שפת גג עם פנס בלימה
  if (lod < 2) (h.onLid || ((f) => f()))(() => {
    const D0 = S.k2 - 0.024, X0 = 0.68, y1 = S.ytop(D0) - 0.006, y = (x) => y1 - 0.028 * Math.abs(x / X0) ** 3, tip = (x) => z(S.k2 + 0.17 - 0.05 * (x / X0) ** 2), X = (u) => (u - 0.5) * 2 * X0, n = near ? 10 : 4;
    patch(B.shell, (u, v) => { const x = X(u), a = K.T(D0, x); return [x, lerp(a[1] + 0.003, y(x) - 0.012, v), lerp(a[2], tip(x), v)]; }, n, near ? 2 : 1, 0, K.paint, K.UP);
    patch(B.shell, (u, v) => { const x = X(u); return [x, y(x) - 0.012 - v * 0.035, tip(x) - v * 0.01]; }, n, 1, 0, near ? INK : K.paint, K.nR); if (!near) return;
    patch(B.detail, (u, v) => { const x = X(u); return [x, y(x) - 0.047, tip(x) - 0.01 - v * 0.13]; }, 8, 1, 0, DK, [0, -1, 0]);
    patch(B.lights, (u, v) => { const x = (u - 0.5) * 0.46; return [x, y(x) - 0.022 - v * 0.013, tip(x) + 0.002]; }, 4, 1, 0, K.LAMP.led, K.nR);
  });
}
// ==== סוף grandmpv ====
// ==== minivan ====
// סלון על גלגלים: סבכה ענקית של שורות מקטעים כסופים שנפתחת כלפי מטה, פנס דק ומשופע, חריץ אלכסוני בפינת הפגוש, קו כרום שקופץ מאחורי הדלת הקדמית, ולהב אור אחורי
function minivan(h) {
  const K = fine(h), { lin, near, lod, S, B, patch, SX, lerp } = K, one = 1, z = (d) => d - S.L / 2, INK = K.fixed('#0b0c0e'), SATIN = { c: lin('#b9bec3'), mr: [0.8, 0.26] }, DK = { c: lin('#15171a'), mr: [0.1, 0.4] }, X7 = (e, y, up = 0) => [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((k) => [k * e, y + up * k * k]);
  // ---- חזית ----
  // הסבכה: צרה למעלה ורחבה למטה. gw — חצי הרוחב בגובה y
  const G0 = 0.315, G1 = 0.845, gw = (y) => lerp(0.69, 0.535, (y - G0) / (G1 - G0)), row = (y) => X7(gw(y), y);
  K.mouth(row(G0), row(G1), { one, n: [10, 2], rim: 0.012, out: 0.012 });
  if (near) for (let k = 0; k < 8; k++) { // השורות: מקטעים משושים בקפיצה של חצי, גדלים כלפי מטה
    const y = 0.352 + k * 0.063, w = gw(y) - 0.02, st = (2 * gw(0.58)) / 8, hw = st * 0.44, th = lerp(0.016, 0.012, k / 7), E = [0.3, 1, 1, 0.3], U = [-1, -0.8, 0.8, 1], m = Math.ceil(w / st) + 1;
    for (let i = -m; i <= m; i++) {
      const c = (i + (k % 2 ? 0.5 : 0)) * st, a = Math.max(-w, c - hw), b = Math.min(w, c + hw); if (b - a < 0.03 || (Math.abs(c) < 0.33 && y > 0.375 && y < 0.55)) continue;
      patch(B.detail, (u, v) => { const q = Math.round(u * 3), j = Math.round(v * 2) - 1, p = K.F(lerp(a, b, (U[q] + 1) / 2), y + j * th * E[q]); return [p[0], p[1], p[2] - (j ? 0.006 : 0.018)]; }, 3, 2, 0, SATIN, K.nF);
    }
  } else for (let k = 0; k < (lod === 1 ? 6 : 3); k++) { const y = lod === 1 ? 0.37 + k * 0.087 : 0.42 + k * 0.17; K.line('silver', X7(gw(y) - 0.02, y), lod === 1 ? 0.022 : 0.03, { one, n: 4, off: 0.012, far: 2 }); }
  if (near) K.ruled('gloss', [[-0.31, 0.388], [0.31, 0.388]], [[-0.31, 0.54], [0.31, 0.54]], { one, n: [4, 1], off: 0.014 });
  // חריץ כהה מתחת למכסה, בין שני הפנסים
  K.ruled('gloss', X7(0.6, 0.905, 0.012), X7(0.6, 0.93, 0.016), { one, n: [12, 1], off: 0.005, far: 1 });
  // פנס דק: חד בפנים, עולה אל הכנף
  let lo = [[0.575, 0.862], [0.7, 0.8], [0.79, 0.795], [0.86, 0.812], [null, 0.84, 0.24], [null, 0.93, 0.5]], hi = [[0.575, 0.93], [0.7, 0.936], [0.79, 0.944], [0.86, 0.952], [null, 0.965, 0.24], [null, 0.985, 0.52]];
  if (lod === 2) { lo = lo.slice(0, 4); hi = hi.slice(0, 4); }
  K.headlamp(lo, hi, { lift: 0.006, cover: 0, n: [11, 2], house: { c: lin('#101215'), mr: [0.35, 0.12] }, eyes: [[[0.7, 0.866], 0.026], [[0.772, 0.868], 0.026], [[0.838, 0.876], 0.024]], glow: 0.38 });
  if (near) { // להב אור יום: קו עליון דק וקו תחתון שיורד אל הסבכה, ואיתות בצד
    const L = (P, Q, n, m = 'drl') => K.ruled(m, P, Q, { n, off: 0.028, want: K.n1 });
    L([[0.6, 0.912], [0.72, 0.918], [0.86, 0.932], [null, 0.944, 0.24], [null, 0.962, 0.42]], [[0.6, 0.922], [0.72, 0.93], [0.86, 0.945], [null, 0.957, 0.24], [null, 0.974, 0.42]], [12, 1]);
    L([[0.6, 0.856], [0.7, 0.806], [0.79, 0.801], [0.855, 0.817]], [[0.612, 0.862], [0.705, 0.817], [0.79, 0.813], [0.855, 0.829]], [7, 1]);
    L([[null, 0.87, 0.235], [null, 0.92, 0.41]], [[null, 0.9, 0.235], [null, 0.94, 0.41]], [3, 1], 'amber');
  }
  // חריץ אלכסוני בפינה עם להב כסוף
  K.mouth([[0.755, 0.37], [0.8, 0.362], [0.84, 0.37]], [[0.855, 0.7], [0.878, 0.715], [0.896, 0.71]], { n: [2, 4], rim: 0.01, out: 0.01, want: K.n1, far: 1 });
  K.ruled(near ? SATIN : 'silver', [[0.755, 0.372], [0.775, 0.367]], [[0.852, 0.698], [0.866, 0.705]], { n: [1, 5], off: 0.014, want: K.n1, far: 1 });
  // שפה תחתונה: חריץ כהה ומתחתיו פס כסוף שעוטף את הפינה
  K.ruled('grille', X7(0.74, 0.245), X7(0.76, 0.285), { one, n: [12, 1], off: 0.005, far: 1 });
  K.lip(near ? SATIN : 'silver', [[0, 0.232], [0.4, 0.234], [0.7, 0.24], [0.84, 0.258], [null, 0.284, 0.3], [null, 0.292, 0.5]], [0.013, 0.02], { off: 0.005, seg: 4, want: K.n1 });
  // ---- צד ----
  K.fold([[null, 0.875, 0.42], [null, 0.885, 1.4], [null, 0.9, 2.45], [null, 0.925, 3.5], [null, 0.95, 4.5]], 0.08, 0.03, { out: 0.012, n: 8, f0: 3, f1: 4 });
  K.fold([[null, 0.4, 1.36], [null, 0.41, 2.3], [null, 0.43, 3.36]], 0.05, 0.08, { out: 0.012, n: 8, f1: 6 });
  // כרום מתחת לחלונות, עם הקפיצה, ופס כסוף בסף
  const by = (d) => S.ySh(d) - 0.012;
  K.line('chrome', [1.0, 1.6, 2.2, 2.3, 2.37, 2.44, 2.6, 3.4, 4.34].map((d) => [null, by(d), d]), 0.02, { n: near ? 10 : 8, off: 0.01, far: 1, want: K.side });
  K.line('silver', [[null, 0.262, 1.36], [null, 0.266, 3.4]], 0.02, { n: 5, off: 0.012, far: 1, want: K.side });
  // דלת הזזה: מסילה בתעלה כהה, ושתי ידיות כרום משני צדי עמוד האמצע
  const D = S._doors, r1 = D ? D.rear.c1 : 3.5, r0 = D ? D.rear.c0 : 2.38;
  K.ruled('#08090a', [[null, 1.052, r1 + 0.02], [null, 1.056, 4.56]], [[null, 1.084, r1 + 0.02], [null, 1.086, 4.56]], { n: [6, 1], off: 0.012, far: 1, want: K.side });
  if (near) K.line(SATIN, [[null, 1.066, r1 + 0.04], [null, 1.07, 4.54]], 0.007, { n: 6, off: 0.016, want: K.side });
  K.handle(r0 - 0.17, 0.968, 1, { w: 0.19, m: 'chrome' }); K.handle(r0 + 0.18, 0.972, 4, { w: 0.19, m: 'chrome' });
  if (near) for (const s of SX) for (const [d0, d1, c] of [[r1 - 0.06, r1 - 0.002, 4 + (s > 0 ? 1 : 0)], [r1 + 0.002, r1 + 0.05, 0]]) { // עמוד שחור אטום בין חלון דלת ההזזה לחלון האחרון
    const from = h.nowAt(B); patch(B.shell, (u, v) => { const d = lerp(d0, d1, u); return K.SD(d, lerp(S.ySh(d) + 0.004, S.section(d).pts[16][1] - 0.012, v), s); }, 1, 3, 0.005, INK, K.side(s)); if (c) h.markDoor(B, from, c);
  }
  K.mirror(1.36, 1.085, { w: 0.18, h: 0.08, gap: 0.045 });
  if (near) for (const s of SX) patch(B.detail, (u, v) => { const t = lerp(0.04, 0.96, u) * Math.PI, r = lerp(S.r + 0.008, S.ra + 0.012, v); return [s * 0.81, S.r + Math.sin(t) * r, z(S.dB - Math.cos(t) * r)]; }, 8, 1, 0, h.A.under, K.side(s)); // בתוך הקשת האחורית: ציפוי כהה
  // ---- אחור: להב אור שמתרחב בפינות ועולה אל הצד ----
  const w2 = () => K.nR, tLo = [[0.5, 0.985], [0.66, 0.94], [0.8, 0.885], [0.86, 0.87], [null, 0.88, 4.74], [null, 1.0, 4.45]], tHi = [[0.5, 1.045], [0.66, 1.058], [0.8, 1.07], [0.86, 1.075], [null, 1.08, 4.74], [null, 1.03, 4.43]];
  if (!near) K.ruled(h.L_TAIL, tLo, tHi, { at: 'R', n: [lod === 2 ? 20 : 14, 1], off: 0.03, far: 2, uv: 1, want: K.n2 }); else {
    K.taillamp(tLo, tHi, { n: [11, 3], cover: 0, rev: [[[0.675, 0.955], [0.76, 0.922]], [[0.675, 0.98], [0.76, 0.96]]], amber: [[[0.775, 0.916], [0.855, 0.89]], [[0.775, 0.954], [0.855, 0.934]]] });
    const L = (P, Q, n) => K.ruled('led', P, Q, { at: 'R', n, off: 0.021, want: K.n2 }), mid = (v, a, b) => { const A = K.run(tLo.map((p) => K.full(p, 'R'))), Z = K.run(tHi.map((p) => K.full(p, 'R'))); return Array.from({ length: 9 }, (_, i) => { const u = lerp(a, b, i / 8), p = A(u), q = Z(u); return [0, 1, 2].map((k) => lerp(p[k], q[k], v)); }); };
    L(mid(0.8, 0.04, 0.92), mid(0.9, 0.04, 0.92), [12, 1]); L(mid(0.1, 0.3, 0.92), mid(0.18, 0.3, 0.92), [10, 1]); 
  }
  K.ruled('gloss', X7(0.52, 0.99), X7(0.52, 1.045), { at: 'R', one, n: [12, 1], off: 0.01, far: 1, want: w2 }); K.ruled('led', X7(0.53, 1.026), X7(0.53, 1.037), { at: 'R', one, n: [12, 1], off: near ? 0.02 : 0.03, far: 2, want: w2 });
  // שמשה אחורית
  K.ruled('gloss', [[-0.752, 1.21], [-0.71, 1.15], [0, 1.122], [0.71, 1.15], [0.752, 1.21]], [[-0.655, 1.6], [-0.63, 1.64], [0, 1.655], [0.63, 1.64], [0.655, 1.6]], { at: 'R', one, n: [14, 2], off: near ? 0.007 : 0.014, far: 1, want: w2 });
  K.plateWell('R', 0.64, { w: 0.29, h: 0.13, e: 0.03 });
  if (near) {
    const cut = (P, o) => K.line({ ...INK, m: 0 }, P, 0.008, { at: 'R', off: 0.006, ...o });
    cut([[-0.755, 0.49], [-0.4, 0.49], [0, 0.49], [0.4, 0.49], [0.755, 0.49]], { one, n: 8, want: w2 }); for (const s of SX) patch(B.shell, (u, v) => K.R(s * (0.755 + (v - 0.5) * 0.008), lerp(0.49, 0.905, u)), 5, 1, 0.005, INK, K.nR);
    K.fold([[-0.7, 0.835], [-0.35, 0.85], [0, 0.854], [0.35, 0.85], [0.7, 0.835]], 0.09, 0.03, { one, at: 'R', out: 0.015, n: 12, f0: 6, f1: 6, want: w2 });
    K.ruled('paint', X7(0.72, 0.365), X7(0.72, 0.484), { at: 'R', one, n: [10, 1], off: 0.004, want: w2 });
    K.ruled('gloss', [[-0.19, 0.795], [0.19, 0.795]], [[-0.2, 0.825], [0.2, 0.825]], { at: 'R', one, n: [4, 1], off: 0.018 });
    K.lip('black', [[0.02, 1.145], [-0.2, 1.165], [-0.46, 1.2]], [0.008, 0.008], { at: 'R', one, off: 0.02, want: w2 });
    for (const s of SX) patch(B.shell, (u, v) => K.R(s * lerp(0.7, 0.83, u), 0.42 + v * 0.022), 2, 1, 0.012, K.fixed('#a5121a'), K.n2(s));
  }
  // פגוש: תחתית כהה (מקרוב — nu.bump), ופס כסוף שעוטף את הפינות
  if (!near) K.ruled('#15171a', [[0, 0.222], [0.45, 0.224], [0.76, 0.228], [null, 0.235, 4.72], [null, 0.238, 4.56]], [[0, 0.342], [0.45, 0.343], [0.76, 0.35], [null, 0.355, 4.72], [null, 0.26, 4.54]], { at: 'R', n: [10, 2], off: near ? 0.008 : 0.02, far: 2, want: K.n2 });
  K.lip(near ? SATIN : 'silver', [[0, 0.35], [0.4, 0.35], [0.72, 0.353], [0.84, 0.365], [null, 0.372, 4.7], [null, 0.375, 4.28]], [0.012, 0.018], { at: 'R', off: 0.006, seg: 4, want: K.n2 });
  // שפת גג עם פנס בלימה
  if (lod < 2) (h.onLid || ((f) => f()))(() => {
    const D0 = S.k2 - 0.024, X0 = 0.65, y1 = S.ytop(D0) - 0.006, y = (x) => y1 - 0.028 * Math.abs(x / X0) ** 3, tip = (x) => z(S.k2 + 0.13 - 0.05 * (x / X0) ** 2), X = (u) => (u - 0.5) * 2 * X0, n = near ? 10 : 4;
    patch(B.shell, (u, v) => { const x = X(u), a = K.T(D0, x); return [x, lerp(a[1] + 0.003, y(x) - 0.012, v), lerp(a[2], tip(x), v)]; }, n, near ? 2 : 1, 0, K.paint, K.UP);
    patch(B.shell, (u, v) => { const x = X(u); return [x, y(x) - 0.012 - v * 0.035, tip(x) - v * 0.01]; }, n, 1, 0, near ? INK : K.paint, K.nR); if (!near) return;
    patch(B.detail, (u, v) => { const x = X(u); return [x, y(x) - 0.047, tip(x) - 0.01 - v * 0.1]; }, 8, 1, 0, DK, [0, -1, 0]);
    patch(B.lights, (u, v) => { const x = (u - 0.5) * 0.44; return [x, y(x) - 0.022 - v * 0.013, tip(x) + 0.002]; }, 4, 1, 0, K.LAMP.led, K.nR);
  });
}
// ==== סוף minivan ====
export const MPV_A = {
  // קופסה גבוהה ויוקרתית. חזית זקופה עם סבכה ענקית של שורות מקטעים, פנס דק ומשופע, חריץ אלכסוני בפינה, "ברק" בקו החלונות מאחורי הדלת הקדמית, עמוד אחורי בצבע הגוף ולהב אור אחורי
  minivan: {
    d: { L: 4.88, W: 1.89, H: 1.79, wb: 2.92, of: 0.91, hood: 0.86, ws: 0.76, roof: 3.0, rw: 0.2, nose: 1.02, belt: 1.05, tail: 1.1, gc: 0.15, wd: 0.7 },
    ds: { tumble: 0.075, rim: 'a_minivan', feat: [], noHead: 1, noTail: 1, noThird: 1, noPipe: 1, ownMirror: 1, mir: 0, privacy: 2.35, own: { flange: 1, handle: 1, seams: 1, back: 1 }, tailgate: 1, hatch: { y: 0.49, x: 0.755, ym: 1.13, m: -0.15 } },
    nu: {
      top: [[0, 0.98], [0.05, 1.03], [0.2, 1.085], [0.5, 1.145], [0.86, 1.2, 1], [1.22, 1.47], [1.63, 1.7], [2.1, 1.775], [2.7, 1.79], [3.9, 1.775], [4.45, 1.74], [4.62, 1.715, 1], [4.82, 1.19, 1], [4.88, 1.17]],
      sh: [[0, 0.96], [0.3, 1.04], [0.86, 1.07], [2.3, 1.06], [2.44, 1.145], [4.6, 1.155], [4.88, 1.09]],
      fr: [[0.15, 0.09], [0.24, 0.02], [0.34, 0], [0.75, 0.014], [0.93, 0.035], [1.02, 0.09]],
      rr: [[0.2, 0.08], [0.34, 0.01], [0.46, 0], [0.6, 0.02], [1.05, 0.04], [1.19, 0.055]],
      zf: 0.36, pf: 3.1, zr: 0.26, pr: 3.8, smooth: 1, hoodCut: 0.05, rE: 0.08, rake: 0.03, liftF: 0.04, liftR: 0.05, tuck: 0.04, waist: 0.02, rC: 0.085, bow: 0.13, bowR: 0.04, fit: 1, dlo: 4.36, crease: 0.5, gap0: 0.06, gap1: 0.08, gap2: 0.11, less: [14, 4, 0], bump: [0, 0.2],
      side: { lo: [0.2, 0.2], hi: [0.86, 0.8], a: 0.02, haunch: 0 },
    },
    lamp: { hf: 0.9, tf: 1.0, pr: 0.64 },
    face: { logo: 0, plate: 0.3 },
    draw: minivan, back: { rib: 'none', seam: false },
  },
  // חללית. קשת אחת מהחרטום לגג: מכסה קצר ומשופע שנגמר בפס אור ישר, שדה חלק, ומתחתיו סבכת מעוינים רחבה שעוטפת שני פנסים זקופים.
  // עמוד קדמי בצבע הגוף, חלון דלת קדמית נמוך, חלונות אחוריים כהים ורצופים, מסילת דלת הזזה, ופנסים אחוריים אנכיים בריבועים
  mpv: {
    d: { L: 5.25, W: 1.997, H: 1.91, wb: 3.27, of: 0.9, hood: 0.74, ws: 1.14, roof: 3.15, rw: 0.16, nose: 1.0, belt: 1.09, tail: 1.12, gc: 0.17, wd: 0.72 },
    ds: { tumble: 0.075, rim: 'a_mpv', feat: ['fin'], noHead: 1, noTail: 1, noThird: 1, noPipe: 1, ownMirror: 1, mir: 0, privacy: 2.6, own: { flange: 1, handle: 1, seams: 1 }, tailgate: 1, door: { c0: 1.41 }, hatch: { y: 0.475, x: 0.8, ym: 1.1, m: -0.15 } },
    nu: {
      top: [[0, 0.93], [0.07, 1.0], [0.3, 1.095], [0.74, 1.255], [1.2, 1.5], [1.6, 1.7], [2.0, 1.83], [2.5, 1.888], [3.0, 1.907], [3.5, 1.91], [4.2, 1.901], [4.7, 1.882], [5.05, 1.855, 1], [5.2, 1.1, 1], [5.25, 1.07]],
      sh: [[0, 0.92], [0.3, 1.05], [0.74, 1.19], [1.0, 1.2], [1.34, 1.15], [1.6, 1.07], [2.45, 1.065], [2.62, 1.105], [4.6, 1.115], [5.25, 1.09]],
      fr: [[0.17, 0.09], [0.26, 0.02], [0.4, 0], [0.62, 0], [0.8, 0.012], [0.92, 0.03], [1.0, 0.07]],
      rr: [[0.2, 0.08], [0.32, 0.01], [0.44, 0], [0.58, 0.008], [1.02, 0.03], [1.12, 0.05], [1.9, 0.19]],
      zf: 0.52, pf: 2.7, zr: 0.2, pr: 3.8, smooth: 1, fit: 1, hoodCut: 0.03, rE: 0.1, rake: 0.04, liftF: 0.04, liftR: 0.05, tuck: 0.05, waist: 0.02, rC: 0.1, bow: 0.2, bowR: 0.03, ridge: 0.14, less: [13, 0, 0], st: [1.66, 2.1, 3, 3.742], stAll: [3.742], st1: 0, gap0: 0.042, gap2: 0.1, gap1: 0.08, dlo: 5.0, crease: 0.4,
      side: { lo: [0.15, 0.15], hi: [0.84, 0.86], a: 0.018, haunch: 0 },
    },
    lamp: { hf: 0.9, tf: 1.0, pr: 0.62 },
    face: { logo: 0, plate: 0.42 },
    draw: mpv, back: { rib: 'none', low: 0.12, seam: false },
  },
  // מיניוואן בלבוש רכב שטח. מכסה מנוע ארוך ושמשה קטנה וזקופה יותר, חזית זקופה, פנסים אנכיים בפינות, לוח כסוף על העמוד האחורי, מסילות, פס אור אחורי שיורד בפינות
  grandmpv: {
    d: { L: 5.155, W: 1.995, H: 1.78, wb: 3.09, of: 0.93, hood: 1.36, ws: 0.72, roof: 2.75, rw: 0.24, nose: 1.05, belt: 1.12, tail: 1.13, gc: 0.18, wd: 0.73 },
    ds: { tumble: 0.1, rim: 'a_grandmpv', feat: ['rails'], noHead: 1, noTail: 1, noThird: 1, noPipe: 1, ownMirror: 1, mir: 0, privacy: 2.6, own: { flange: 1, handle: 1, seams: 1, back: 1 }, tailgate: 1, hatch: { y: 0.5, x: 0.8, ym: 1.13, m: -0.18 } },
    nu: {
      top: [[0, 0.99], [0.05, 1.045], [0.2, 1.1], [0.6, 1.165], [1.36, 1.225, 1], [1.72, 1.5], [2.08, 1.69], [2.5, 1.758], [3.0, 1.78], [3.9, 1.773], [4.6, 1.738], [4.83, 1.71, 1], [5.07, 1.17, 1], [5.155, 1.14]],
      sh: [[0, 0.97], [0.2, 1.06], [1.36, 1.125], [3.0, 1.135], [4.75, 1.16], [5.155, 1.08]],
      fr: [[0.18, 0.09], [0.3, 0.015], [0.45, 0], [0.82, 0.01], [0.97, 0.03], [1.05, 0.1]],
      rr: [[0.22, 0.09], [0.36, 0.01], [0.47, 0], [0.6, 0.02], [1.02, 0.045], [1.17, 0.06]],
      zf: 0.38, pf: 3.1, zr: 0.26, pr: 3.8, smooth: 1, hoodCut: 0.06, rE: 0.07, rake: 0.02, liftF: 0.05, liftR: 0.07, tuck: 0.055, waist: 0.03, rC: 0.085, bow: 0.13, bowR: 0.05, fit: 1, dlo: 4.79, hip: 0.015, crease: 0.5, bump: [0.27, 0.22], less: [8, 0, 0], st: [0.42, 0.7], st1: 0, gap0: 0.06, gap1: 0.08, gap2: 0.11,
      side: { lo: [0.26, 0.26], hi: [0.8, 0.84], a: 0.02, haunch: 0.03 }, sill: 0.13,
    },
    lamp: { hf: 0.92, tf: 0.98, pr: 0.72 },
    face: { logo: 0, plate: 0.35 },
    draw: grandmpv, back: { rib: 'none', seam: false },
  },
};
// חישוקים: אותם שדות כמו ST ב-mesh_wheel.js, FIN — הגימורים שם. השם: a_<דגם>
export const MPV_RIMS = (FIN) => ({
  a_minivan: { dark: 0.4, ar: 0.74, lip: 0.87, tyre: 'road', sp: { n: 9, kind: 'twin', wH: 0.05, wL: 0.062, gap: 0.1, dep: 0.16, th: 0.034, bw: 0.009, bd: 0.006, st: 1, pw: 1.4 }, face: FIN.gun, side: FIN.black, bev: FIN.mach, lipF: FIN.mach, cap: FIN.gunD, ring: FIN.mach, disc: 0.8, lugs: 5, hub: 0.27 },
  // שישה חישורי Y: גזע כהה, ולכל אחד שני מקבילים בהירים אל השפה ומשולש כהה ביניהם
  a_mpv: { ar: 0.74, lip: 0.86, tyre: 'road', cover: 'mpv', lipF: FIN.mach, lugs: 6, draw(k) {
    const { B, r, rimR, rIn, xl, h, lv, sh, TAU, lathe, fan, brake, spoke, hub, bolt, quadF, P3, MET } = k, F = FIN.mach, D = { c: FIN.gun.c.map((c, i) => c * [0.46, 0.4, 0.36][i]), mr: [0.85, 0.32] }, hr = rimR * 0.32, xh = xl - rimR * 0.15, n = 6;
    if (lv === 2) { lathe(B, [[rIn, xl], [rIn * 0.58, xh + 0.02], [0, xh + 0.024]], 12, (i, j) => (i ? sh(D, 0.9) : j % 2 ? sh(D, 0.45) : F)); return; }
    if (lv === 0) brake(B, rimR, r - rimR, 0.84, xh - 0.045, h, 18); else fan(B, xh - 0.03, rimR - 0.02, 10, sh(MET.disc, 0.08), 1);
    const r0 = hr * 0.85, rho = (t) => r0 + (rIn - r0) * t, X = (t) => xh + (xl - 0.004 - xh) * Math.pow(t, 1.2), at = (p, t, w, o = 0) => ({ phi: p, rho: rho(t), x: X(t) - o, w: rimR * w }), o = { th: 0.03, k0: 0.8, topOnly: lv > 0, side: FIN.black };
    for (let q = 0; q < n; q++) {
      const p = ((q + 0.5) / n) * TAU, off = (t) => (rimR * (0.09 + 0.2 * t)) / rho(t);
      spoke(B, [at(p, 0, 0.12), at(p, 0.5, 0.16)], { ...o, face: D });
      for (const g of [-1, 1]) spoke(B, [at(p + g * off(0.36), 0.42, 0.095), at(p + g * off(1), 1, 0.1)], { ...o, face: F });
      quadF(B, [P3(X(0.5) - 0.005, rho(0.5), p - off(0.4)), P3(X(0.5) - 0.005, rho(0.5), p + off(0.4)), P3(X(1) - 0.008, rho(1), p + off(1) * 0.75), P3(X(1) - 0.008, rho(1), p - off(1) * 0.75)], sh(D, 0.7), [1, 0, 0]);
    }
    hub(B, hr, 0.036, xh, { cap: FIN.black, ring: FIN.mach, face: D }, lv ? 8 : 12, lv);
    if (lv === 0) for (let q = 0; q < 6; q++) bolt(B, hr * 0.68, (q / 6) * TAU, 0.009, xh - 0.001, MET.nut);
  } },
  a_grandmpv: { dark: 0.4, ar: 0.7, lip: 0.83, tyre: 'road', sp: { n: 6, kind: 'single', wH: 0.15, wL: 0.27, dep: 0.17, th: 0.04, bw: 0.016, bd: 0.009, st: 1, pw: 1.3 }, face: FIN.gunD, side: FIN.black, bev: FIN.mach, lipF: FIN.gun, cap: FIN.black, ring: FIN.gun, disc: 0.82, lugs: 5, hub: 0.34 },
});
// הטוק־טוק: הרשומה לטבלת הדגמים (specs.js). כאן ולא ב-looks_a_tuk.js — הגאומטריה מייבאת את three, והטבלה נטענת גם בלעדיו
export const TUK = {
  tuk: {
    q: 'TB-TK-01', name: 'טוק־טוק חשמלי "טוקטורבו"', cat: 'moto', kind: 'car', form: 'tuk', seats: 3, mass: 450, power: 12, vmax: 15, drive: 'rwd', mu: 1.05, gears: 1, ev: true, colors: ['#F5B700', '#1F8A70', '#2F7FD1', '#C8312B', '#E06A1A', '#F1F1EE'],
    d: { L: 2.75, W: 1.34, H: 1.84, wb: 1.94, of: 0.36, wd: 0.46, gc: 0.2, nose: 1.0, belt: 0.86, tail: 1.0, hood: 0.4, ws: 0.3, roof: 1.6, rw: 0, trunk: 0.3 }, tyre: 0.12, pTrack: 1.22,
    ds: { rim: 'moto', bk: 'tuk', wx: 0.55, feat: [] },
  },
};
