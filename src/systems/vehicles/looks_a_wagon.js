// r9-cars-a: סטיישנים ומונית המיניוואן (הפורמט — looks_a.js)
import { fine } from './looks_a_kit.js';
// מסילת גג: מוט רציף מעל שפת הגג, ורגליים (feet — מרחקים מהחרטום)
function rail(h, d0, d1, o) {
  if (h.lod) return;
  const { S, B, A, z } = h, up = o.up || 0.05, m = A[o.m] || A.gloss, n = o.n || 3;
  for (const sx of [-1, 1]) {
    const Y = (d) => S.section(d).pts[18][1], ya = Y(d0), yb = Y(d1); // str: מוט ישר, גם כשבגג יש מדרגה
    const P = (d, y) => [sx * (S.section(d).pts[18][0] - (o.in || 0.03)), (o.str && y ? ya + (yb - ya) * (d - d0) / (d1 - d0) : Y(d)) + y, z(d)];
    const L = [P(d0, 0), P(d0 + up * 2, up)]; for (let k = 1; k < n; k++) L.push(P(d0 + (d1 - d0) * k / n, up)); L.push(P(d1 - up * 2, up), P(d1, 0));
    B.detail.sweep(L, L.map(() => [o.w || 0.022, o.h || 0.018, 3]), m, { seg: 6 });
    for (const f of o.feet || []) { const p = P(f, up / 2); B.detail.box(p[0], p[1], p[2], (o.w || 0.022) * 1.7, up, o.fl || 0.16, A[o.fm] || A.black); }
  }
}
// פנס עגול בתוך הפח (taximpv): הכנף עולה בשיפוע חלק אל טבעת, ובתוכה קערה שקועה, טבעת אור יום, מקרן וכיפת זכוכית. c — [x, y], r — רדיוס העדשה
function roundLamp(K, c, r) {
  const { near, lod, B, patch, disc, lin, SX, lerp, LG } = K, p0 = K.full(c);
  for (const s of SX) {
    const P = K.snap(p0, s), n = [s * 0.4, 0.13, -0.907], ux = [n[2], 0, -n[0]].map((x) => x / Math.hypot(n[0], n[2])), uy = [n[1] * ux[2], n[2] * ux[0] - n[0] * ux[2], -n[1] * ux[0]];
    const on = (t, e) => { const q = [0, 1, 2].map((i) => P[i] + (ux[i] * Math.cos(t) + uy[i] * Math.sin(t)) * e), g = K.snap([s * q[0], q[1], q[2] + K.hL], s); return [q, g.reduce((m, x, i) => m + (x - P[i]) * n[i], 0)]; }; // הנקודה במישור הפנס, וגובה הפח שם
    let K0 = 0; for (let i = 0; i < 12; i++) K0 = Math.max(K0, on((i / 12) * Math.PI * 2, r * 1.05)[1]);
    K0 += near ? 0.022 : 0.012 + K.up;
    const at = (t, e, k) => [0, 1, 2].map((i) => P[i] + (ux[i] * Math.cos(t) + uy[i] * Math.sin(t)) * e + n[i] * (K0 + k)), mid = (k) => P.map((x, i) => x + n[i] * (K0 + k));
    if (!near) { disc(B.shell, mid(0), n, r * 1.16, K.fixed('#b9bfc5'), lod === 2 ? 6 : 10); disc(B.lights, mid(0.006), n, r * 0.95, K.LAMP.head, lod === 2 ? 6 : 10); continue; }
    const ring = (b, m, q, N = 16) => patch(b, (u, v) => { const [e, k] = q[Math.round(v * (q.length - 1))]; return at(u * Math.PI * 2, r * e, k); }, N, q.length - 1, 0, m, n);
    patch(B.shell, (u, v) => { const t = u * Math.PI * 2, e = r * lerp(1.12, 1.95, v), h = on(t, e)[1], q = v * v * (3 - 2 * v); return at(t, e, lerp(0, h - K0 + 0.0015, q)); }, 20, 3, 0, K.paint, n);
    ring(B.detail, { c: lin('#c3c9ce'), mr: [0.9, 0.2] }, [[1.13, -0.002], [1.09, 0.008], [1.01, 0.003]]);
    ring(B.detail, { c: lin('#15171a'), mr: [0.4, 0.3] }, [[1.01, 0.003], [0.94, -0.016]]);
    disc(B.lights, mid(-0.0155), n, r * 0.95, K.LAMP.drl, 16, r * 0.79);
    disc(B.detail, mid(-0.017), n, r * 0.8, { c: lin('#1b1e22'), mr: [0.7, 0.2] }, 18);
    disc(B.detail, mid(-0.012), n, r * 0.56, { c: lin('#a9b0b6'), mr: [0.95, 0.15] }, 16, r * 0.42); disc(B.lights, mid(-0.013), n, r * 0.43, K.LAMP.head, 14);
    patch(B.glass, (u, v) => at(u * Math.PI * 2, r * lerp(0.04, 1.02, v), 0.003 + 0.016 * (1 - v * v)), 12, 2, 0, { t: 0 }, n);
    K.glows.push({ p: mid(0.03), n: K.nF, size: 0.42, g: LG.head, col: '#fff3dc' });
  }
}
function cab(h) {
  const K = fine(h), { near, lin, S, B, SX, patch, lerp } = K, one = 1, nF = () => K.nF, nR = () => K.nR;
  if (h.lod === 1) { const d = (S.k1 + S.k2) / 2; B.lights.box(0, S.ytop(d) + 0.11, h.z(d), 0.42, 0.16, 0.16, { c: lin('#f5c400'), mr: [0, 0.3], g: K.LG.aux }); } // שלט המונית גם ברמה הבינונית
  // ---- חזית ----
  roundLamp(K, [0.665, 0.775], 0.098);
  K.well([[-0.27, 0.5], [0, 0.492], [0.27, 0.5]], [[-0.335, 0.8], [-0.29, 0.852], [-0.16, 0.878], [0, 0.886], [0.16, 0.878], [0.29, 0.852], [0.335, 0.8]], { one, sl: [[[-0.27, 0.5], [0, 0.492], [0.27, 0.5]], [[-0.328, 0.862], [0, 0.888], [0.328, 0.862]]], slats: 6, st: [0.0075, 0.011], sm: 'silver', so: 0.012, rim: 0.05, out: 0.036, inn: 0.012, frame: 'chrome', fr: [0.008, 0.014], want: nF });
  K.well([[-0.5, 0.265], [0, 0.257], [0.5, 0.265]], [[-0.44, 0.45], [0, 0.457], [0.44, 0.45]], { one, slats: 3, gap: 0.31, st: [0.006, 0.008], so: 0.009, rim: 0.03, out: 0.02, want: nF });
  K.well([[0.6, 0.31], [0.79, 0.325, 0.16]], [[0.58, 0.43], [0.8, 0.445, 0.16]], { rim: 0.02, out: 0.014, inn: 0.008, far: 1, n: [4, 2], want: K.n1 });
  if (near) { K.ruled('amber', [[0.615, 0.395], [0.775, 0.408, 0.14]], [[0.613, 0.415], [0.777, 0.428, 0.14]], { n: [4, 1], off: 0.008, want: K.n1 }); for (const s of SX) { const p = K.snap(K.full([0.68, 0.357]), s), n = K.n1(s), q = (k) => p.map((x, i) => x + n[i] * k); K.disc(B.detail, q(0.008), n, 0.028, { c: lin('#a9b0b6'), mr: [0.9, 0.2] }, 12); K.disc(B.lights, q(0.011), n, 0.021, K.LAMP.head, 12); } }
  // ---- צד: כנפיים נפוחות מעל הגלגלים (הקו הנפרד של המונית הקלאסית), קפל תחתון, סף ----
  if (near) for (const da of S.AX) for (const s of SX) {
    const at = (u, r, k) => { const a = lerp(-0.06, 1.06, u) * Math.PI, p = K.SD(da - Math.cos(a) * r, Math.max(S.gc + 0.07, S.r + Math.sin(a) * r), s); return [p[0] + s * k, p[1], p[2]]; }, r0 = S.ra + 0.016, f = (u) => Math.min(1, u * 5, (1 - u) * 5);
    patch(B.shell, (u, v) => at(u, lerp(r0, S.ra + 0.105, v), lerp(0.006, 0.02, v) * f(u) + 0.001), 13, 1, 0, K.paint, K.side(s));
    patch(B.shell, (u, v) => at(u, lerp(S.ra + 0.105, S.ra + 0.118, v), lerp(0.02 * f(u) + 0.001, 0.001, v)), 13, 1, 0, K.shade(0.35), K.side(s));
  }
  K.fold([[null, 0.42, 1.42], [null, 0.42, 2.4], [null, 0.43, 3.36]], 0.06, 0.09, { out: 0.012, n: 8 });
  K.ruled('trim', [[null, 0.18, 1.32], [null, 0.18, 3.38]], [[null, 0.268, 1.32], [null, 0.268, 3.38]], { off: 0.007, far: 1, n: [6, 1] });
  K.line('silver', [[null, 0.276, 1.34], [null, 0.276, 3.36]], 0.012, { off: 0.018, n: 6, want: K.side });
  // דלת הזזה: תעלה כהה מהדלת האחורית עד הזנב ובה מוט, ושתי ידיות משני צדי עמוד האמצע
  const D = (S._doors && S._doors.list) || [], c1 = D[0] ? D[0].c1 : 2.3, e1 = D[1] ? D[1].c1 : 3.55;
  K.ruled('#08090a', [[null, 0.9, e1 + 0.03], [null, 0.903, 4.62]], [[null, 0.932, e1 + 0.03], [null, 0.935, 4.62]], { n: [6, 1], off: 0.006, far: 1 });
  K.lip('silver', [[null, 0.911, e1 + 0.05], [null, 0.914, 4.58]], [0.004, 0.005], { off: 0.007, seg: 4, want: K.side });
  if (near) for (const [d, code] of D[1] ? [[c1 - 0.13, 1], [c1 + 0.14, 4]] : [[c1 - 0.13, 1]]) for (const s of SX) {
    const from = h.nowAt(B), P = [-0.085, 0, 0.085].map((e) => { const p = K.SD(d + e, 0.885, s); return [p[0] + s * (e ? 0.012 : 0.03), p[1], p[2]]; });
    patch(B.shell, (u, v) => K.SD(d + (u - 0.5) * 0.12, 0.885 + (v - 0.5) * 0.058, s), 2, 1, 0.004, K.shade(0.5), K.side(s));
    B.detail.sweep(P, P.map(() => [0.011, 0.013, 3]), h.A.black, { seg: 5, ref: K.UP, cap0: 'flat', cap1: 'flat' }); h.markDoor(B, from, code + (s > 0 ? 1 : 0));
  }
  K.mirror(1.4, 1.1, { m: 'black', gap: 0.04, w: 0.17, h: 0.085, seg: 8 });
  // מסגרות החלונות: פס כהה למטה ולמעלה, וקו סאטן דק מתחתיו
  const R0 = 1.3, R1 = 4.36, dd = Array.from({ length: 9 }, (_, i) => lerp(R0, R1, i / 8)), row = (i, k) => dd.map((d) => { const p = S.section(d).pts[i]; return [null, p[1] + k, d]; });
  K.line('trim', row(11, 0.008), 0.03, { off: 0.006, n: 10, want: K.side }); K.line('trim', row(15, -0.004).slice(1), 0.03, { off: 0.006, n: 9, want: K.side });
  K.line('silver', row(10, -0.012), 0.008, { off: 0.007, n: 10, want: K.side });
  // ---- אחור ----
  const inn = [[0.72, 0.7], [0.715, 0.86], [0.705, 1.02], [0.69, 1.15]], outr = [[null, 0.7, 4.76], [null, 0.86, 4.74], [null, 1.02, 4.71], [null, 1.15, 4.66]];
  K.taillamp(inn, outr, { n: [6, 2], rev: [[[0.742, 0.73], [0.812, 0.732, 4.78]], [[0.742, 0.79], [0.812, 0.792, 4.78]]], amber: [[[0.738, 0.815], [0.81, 0.817, 4.775]], [[0.736, 0.88], [0.81, 0.882, 4.77]]],
    led: [[[[0.735, 0.92], [0.715, 1.12], [0.76, 1.125], [null, 1.12, 4.7], [null, 0.92, 4.755], [0.79, 0.91], [0.735, 0.92]], 0.014]] });
  if (near) K.lip('gloss', [[0.722, 0.93], [0.718, 0.7], [0.735, 0.688], [0.8, 0.688, 4.79], [null, 0.69, 4.75]], [0.006, 0.012], { at: 'R', seg: 5, off: 0.004, want: K.n2, ref: [0, 0, 1] });
  if (!near) K.ruled('#17191b', [[-0.68, 0.24], [0, 0.235], [0.68, 0.24]], [[-0.66, 0.36], [0, 0.36], [0.66, 0.36]], { at: 'R', one, n: [6, 1], off: 0.012, far: 2, want: nR });
  // שמשה אחורית כהה עם פינות נקיות, ופנס בלימה בראשה
  K.ruled('gloss', [[-0.68, 1.29], [-0.635, 1.225], [0, 1.188], [0.635, 1.225], [0.68, 1.29]], [[-0.59, 1.62], [-0.565, 1.655], [0, 1.672], [0.565, 1.655], [0.59, 1.62]], { at: 'R', one, n: [12, 2], off: 0.012, far: 2, want: nR });
  if (near) K.ruled('led', [[-0.19, 1.636], [0.19, 1.636]], [[-0.19, 1.654], [0.19, 1.654]], { at: 'R', one, n: [4, 1], off: 0.017, want: nR });
  K.plateWell('R', 0.64);
  if (near) {
    K.ruled('gloss', [[-0.3, 0.8], [0.3, 0.8]], [[-0.31, 0.838], [0.31, 0.838]], { at: 'R', one, n: [4, 1], off: 0.01, want: nR });
    K.lip('chrome', [[-0.3, 0.842], [0, 0.844], [0.3, 0.842]], [0.006, 0.009], { at: 'R', one, seg: 5, off: 0.012, want: nR });
    K.line('#0b0c0e', [[0.655, 0.527], [0.8, 0.533], [null, 0.54, 4.74], [null, 0.55, 4.6], [null, 0.56, 4.35]], 0.008, { at: 'R', n: 8, off: 0.004, want: K.n2 });
    K.well([[-0.66, 0.255], [0.66, 0.255]], [[-0.6, 0.375], [0.6, 0.375]], { one, at: 'R', m: 'trim', rim: 0.02, out: 0.02, off: 0.014, n: [16, 2], want: nR });
    K.ruled('tail', [[0.7, 0.41], [0.8, 0.41]], [[0.7, 0.432], [0.8, 0.432]], { at: 'R', n: [3, 1], off: 0.006 });
  }
}
// קו שעוטף את הפינה: מהנקודה x0 על החזית (או האחור) ועד המרחק d1 על הצד. y0 → y1 לאורכו. הנקודות מהפח עצמו
function wrapper(K, at) {
  const G = at === 'R' ? K.R : K.F, L = K.S.L, sg = at === 'R' ? -1 : 1, D = (q) => q[2] + K.hL, e = K.S.W / 2;
  return (x0, d1, y0, y1 = y0, n = 5) => {
    const P = []; let d = 0;
    for (let i = 0; i <= n; i++) { const x = x0 + (e * 0.85 - x0) * i / n; if (x < x0) break; const q = G(x, y0); d = D(q); P.push([x, y0, d]); }
    if (x0 >= e * 0.85) { d = D(G(x0, y0)); P.push([x0, y0, d]); }
    for (let i = 1; i <= n; i++) { const t = i / n, dd = d + (d1 - d) * t; if ((dd - d) * sg < 0) break; const q = K.SD(dd, y0, 1); P.push([q[0], y0, dd]); }
    void L; const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); const l = s[s.length - 1] || 1;
    return P.map((p, i) => [p[0], y0 + (y1 - y0) * s[i] / l, p[2]]);
  };
}
function allroad(h) {
  const K = fine(h), { near, lod, S, B, A, lin, SX, patch, disc, ruled, line, nR, lerp } = K, one = 1, FW = wrapper(K), RW = wrapper(K, 'R'), at = 'R';
  const SKID = near ? { c: lin('#8d9398'), mr: [0.75, 0.38] } : '#8d9398', AMB = { c: lin('#b9772a'), mr: [0.7, 0.3] }, DK = { c: lin('#2a2d31'), mr: [0.4, 0.4] }, cut = (P, o) => { if (near) line('#141618', P, 0.006, { off: 0.0045, ...o }); };
  // ---- חזית ----
  const hw = (P, y, n) => Array.from({ length: n + 1 }, (_, i) => [lerp(-P, P, i / n), y]);
  // שדה הסבכה: טרפז שחור רחב עם צלעות, ומשני צדיו זרועות כהות שיורדות אל הפגוש
  K.mouth([[-0.49, 0.705], [0, 0.695], [0.49, 0.705]], [[-0.52, 0.92], [0, 0.938], [0.52, 0.92]], { one, n: [10, 2], mesh: [2, 8], mt: 0.0065, inset: 0.05, sm: DK, rim: 0.011, out: 0.009, rimM: 'gloss' });
  if (near) line({ c: lin('#5d6369'), mr: [0.8, 0.3] }, [[-0.5, 0.822], [0, 0.826], [0.5, 0.822]], 0.02, { one, off: 0.017, n: 8 });
  ruled('trim', [[0.425, 0.4], [0.61, 0.4]], [[0.44, 0.71], [0.59, 0.71]], { n: [2, 3], off: 0.012 });
  if (near) for (const e of [0.43, 0.6]) K.lip('trim', [[e, 0.41], [e + (e < 0.5 ? 0.004 : -0.008), 0.7]], [0.008, 0.016], { off: 0.008, seg: 4, want: () => K.nF });
  // הפנס: דק, עוטף את הפינה, ומתחתיו שקע שחור
  const hLo = FW(0.545, 0.6, 0.835, 0.905), hHi = FW(0.545, 0.62, 0.925, 0.975);
  K.headlamp(hLo, hHi, { n: [12, 1], cover: 0, lift: 0.006, house: { c: lin('#0b0c0e'), mr: [0.4, 0.12] }, eyes: [[[0.597, 0.873], 0.025], [[0.665, 0.876], 0.025]], drl: [[FW(0.56, 0.5, 0.913, 0.95, 3), 0.011], [FW(0.795, 0.42, 0.855, 0.888, 3), 0.012]], amber: [FW(0.8, 0.44, 0.888, 0.91, 3), FW(0.8, 0.44, 0.9, 0.922, 3)] });
  ruled('gloss', FW(0.625, 0.3, 0.735, 0.76), FW(0.62, 0.36, 0.81, 0.835), { n: [8, 1], off: 0.006, far: 1 });
  // פתח תחתון, ומעליו הפס הצבוע
  K.mouth([[-0.43, 0.43], [0, 0.425], [0.43, 0.43]], [[-0.44, 0.605], [0, 0.6], [0.44, 0.605]], { one, n: [6, 2], rim: 0.012, out: 0.01, rimM: 'trim' });
  if (near) for (const y of [0.47, 0.515, 0.56]) line(DK, [[0.29, y], [0.425, y]], 0.012, { off: 0.008, n: 2, want: () => K.nF });
  if (near) ruled('trim', hw(0.3, 0.33, 4), hw(0.3, 0.42, 4), { one, n: [4, 1], off: 0.007 });
  // פינות הפגוש: גוש כהה שעולה אל הקשת, ובו פנס ערפל עם טבעת
  if (near) {
    K.lip('trim', FW(0.6, 0.5, 0.588, 0.592, 3), [0.01, 0.014], { off: 0.002, seg: 4 });
    for (const s of SX) { const p = K.snap(K.full([0.745, 0.49]), s), w = [s * 0.42, 0, -0.9], q = (k) => p.map((x, i) => x + w[i] * k); disc(B.detail, q(0.03), w, 0.056, AMB, 14, 0.043); B.detail.sweep([q(0), q(0.03)], [[0.055, 0.055, 2], [0.055, 0.055, 2]], A.black, { seg: 8, cap0: false, cap1: false }); disc(B.detail, q(0.02), w, 0.05, { c: lin('#060708'), mr: [0.2, 0.3] }, 10); disc(B.lights, q(0.026), w, 0.027, K.LAMP.head, 10); }
  }
  // מגן תחתון מתכתי
  ruled(SKID, hw(0.5, 0.27, 6), hw(0.46, 0.355, 6), { one, n: [10, 2], off: 0.016, far: 1 });
  if (near) { K.lip('silver', [[-0.44, 0.345], [0, 0.34], [0.44, 0.345]], [0.01, 0.012], { one, off: 0.016, seg: 4, want: () => K.nF }); }
  // קו מכסה המנוע
  if (near) { const Q = [[0, 0.115], [0.4, 0.135], [0.62, 0.185], [0.72, 0.27], [0.76, 0.42], [0.785, 0.8], [0.775, 1.22]]; for (const s of SX) for (let i = 1; i < Q.length; i++) { const [a, b] = [Q[i - 1], Q[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); patch(B.shell, (u, v) => K.T(lerp(a[1], b[1], u) + ((v - 0.5) * 0.006 * (b[0] - a[0])) / l, s * (lerp(a[0], b[0], u) - ((v - 0.5) * 0.006 * (b[1] - a[1])) / l)), Math.max(1, Math.round(l / 0.3)), 1, 0.0045, K.fixed('#141618'), K.UP); } }
  // ---- צד ----
  K.fold([[null, 0.86, 1.52], [null, 0.875, 2.5], [null, 0.895, 3.5], [null, 0.9, 4.1]], 0.07, 0.03, { out: 0.013, n: 6 });
  K.fold([[null, 0.605, 1.56], [null, 0.605, 2.4], [null, 0.612, 3.1]], 0.03, 0.08, { out: 0.013, n: 6, f0: 5, f1: 5 });
  // מגן הדלתות: לוח נפרד מעל הסף
  ruled('trim', [[null, 0.37, 1.47], [null, 0.37, 3.15]], [[null, 0.53, 1.5], [null, 0.55, 3.13]], { n: [6, 2], off: 0.016, far: 1 });
  if (near) { K.lip('trim', [[null, 0.53, 1.5], [null, 0.54, 2.35], [null, 0.55, 3.13]], [0.008, 0.012], { off: 0.008, seg: 4 }); line('#0a0b0c', [[null, 0.435, 1.5], [null, 0.445, 3.13]], 0.01, { off: 0.019, n: 6 }); }
  K.handles(0.13, { m: 'paint' }); K.mirror(1.62, 1.075, { m: 'gloss', gap: 0.05, w: 0.18, h: 0.072, seg: 8 });
  // העמוד שמאחורי הדלת בצבע הרכב, נוטה, ובו לוח כהה קטן; החלון האחרון אחריו
  { const e = (d) => [S.ySh(d) - 0.004, S.section(d).pts[16][1]], P = (a, b, k) => [[null, e(a)[0], a], [null, lerp(e(a)[0], e(b)[1], 0.5), lerp(a, b, 0.5)], [null, e(b)[1] + (k || 0), b]];
    ruled('paint', P(3.6, 3.46), P(3.84, 3.66), { n: [4, 2], off: 0.007, far: 1, want: K.side });
    if (near) ruled('gloss', [[null, 1.2, 3.63], [null, 1.31, 3.585]], [[null, 1.2, 3.74], [null, 1.31, 3.7]], { n: [2, 1], off: 0.012, want: K.side }); }
  if (near) line('gloss', [[null, 1.07, 1.55], [null, 1.075, 2.5], [null, 1.09, 3.55], [null, 1.093, 4.25]], 0.016, { off: 0.007, n: 9 });
  // ---- אחור ----
  const tLo = RW(0.42, 4.42, 0.93, 0.93), tHi = RW(0.4, 4.36, 1.05, 1.06);
  K.taillamp(tLo, tHi, { n: [8, 1], cover: 0, led: [[RW(0.44, 4.44, 1.028, 1.036, 3), 0.014], [RW(0.62, 4.5, 0.95, 0.95, 2), 0.012], [[[0.44, 1.028], [0.455, 0.985], [0.56, 0.985], [0.62, 0.95]], 0.012]], rev: [[[0.45, 0.945], [0.55, 0.945]], [[0.45, 0.967], [0.55, 0.967]]], amber: [RW(0.66, 4.6, 0.975), RW(0.66, 4.6, 1.0)] });
  K.mouth([[-0.42, 0.985], [0.42, 0.985]], [[-0.41, 1.05], [0.41, 1.05]], { one, at, m: 'gloss', rim: 0, n: [10, 1], far: 1, off: 0.006 });
  K.plateWell('R', 0.76, { e: 0.05 });
  // פגוש אחורי כהה וגבוה שעוטף אל הקשת, מגן מתכתי ומחזירי אור
  if (near) {
    K.lip('trim', RW(0, 4.17, 0.607, 0.613, 4), [0.012, 0.016], { at, off: 0.003, seg: 4, cap: 0 });
    for (const s of SX) patch(B.detail, (u, v) => K.R(s * lerp(0.52, 0.68, u), lerp(0.5, 0.53, v)), 3, 1, 0.022, K.fixed('#b0141b'), K.n2(s));
    cut([[-0.7, 0.632], [0, 0.632], [0.7, 0.632]], { at, one, n: 10, want: () => nR }); cut([[0.7, 0.632], [0.7, 0.78], [0.69, 0.925]], { at, n: 4, off: 0.008, want: () => nR });
    ruled('trim', hw(0.62, 0.36, 6), hw(0.56, 0.5, 6), { at, one, n: [10, 1], off: 0.007, want: () => nR });
    K.lip('black', [[0.02, 1.13], [-0.2, 1.145], [-0.42, 1.17]], [0.008, 0.008], { at, one, off: 0.02, want: () => nR });
  }
  ruled(SKID, hw(0.46, 0.3, 6), hw(0.42, 0.42, 6), { at, one, n: [8, 1], off: near ? 0.02 : 0.03, far: 1, want: () => nR });
  // כנפון גג
  if (lod < 2) (near ? h.onLid : (f) => f())(() => {
    const X = 0.6, D0 = S.k2 - 0.025, y0 = S.ytop(D0), z = (d) => d - S.L / 2, tip = (x) => S.k2 + 0.15 - 0.05 * (x / X) ** 2, yy = (x) => K.T(D0, x)[1] - 0.008, sp = (u) => (u - 0.5) * 2 * X, n = near ? 8 : 3; void y0;
    patch(B.shell, (u, v) => { const x = sp(u), a = K.T(D0, x); return [x, lerp(a[1] + 0.003, yy(x), v), lerp(a[2], z(tip(x)), v)]; }, n, near ? 2 : 1, 0, K.paint, K.UP);
    patch(B.shell, (u, v) => { const x = sp(u); return [x, yy(x) - v * 0.04, z(tip(x)) - v * 0.012]; }, n, 1, 0, K.fixed('#0b0c0e'), nR);
    if (!near) return;
    patch(B.detail, (u, v) => { const x = sp(u); return [x, yy(x) - 0.04, z(tip(x)) - 0.012 - v * 0.12]; }, 6, 1, 0, A.black, [0, -1, 0]);
    patch(B.lights, (u, v) => { const x = (u - 0.5) * 0.36; return [x, yy(x) - 0.012 - v * 0.015, z(tip(x)) + 0.001]; }, 4, 1, 0, K.LAMP.led, nR);
  });
  // ---- גג: מסילות גבוהות עם רגליים ושני מוטות רוחב ----
  rail(h, 2.2, 4.28, { m: 'black', up: 0.05, w: 0.026, h: 0.02, feet: [2.33, 3.2, 4.15], fl: 0.2 });
  if (near) for (const d of [2.72, 3.72]) { const p = S.section(d).pts[18], x = p[0] - 0.03, y = p[1] + 0.052; B.detail.sweep([[-x, y, d - S.L / 2], [x, y, d - S.L / 2]], [[0.03, 0.012, 3], [0.03, 0.012, 3]], A.black, { seg: 6, ref: [0, 0, 1] }); }
}
function jogger(h) {
  const K = fine(h), { near, lod, S, B, A, lin, SX, patch, disc, ruled, line, nF, nR, lerp } = K, one = 1, FW = wrapper(K), at = 'R', side = K.side, wR = () => nR, wF = () => nF;
  const DK = { c: lin('#2a2d31'), mr: [0.4, 0.4] }, SKID = near ? { c: lin('#8d9398'), mr: [0.75, 0.38] } : '#8d9398', cut = (P, o) => { if (near) line('#141618', P, 0.006, { off: 0.0055, ...o }); };
  const hw = (P, y, n) => Array.from({ length: n + 1 }, (_, i) => [lerp(-P, P, i / n), y]);
  // ---- חזית: פס שחור מפנס לפנס ובו שתי שורות של מלבנים בהירים; הפנס מתחדד אל הכנף, ובו ניב אור ----
  ruled('gloss', hw(0.44, 0.748, 6), hw(0.44, 0.872, 6), { one, n: [10, 2], off: 0.008, far: 2 });
  if (near) {
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) for (const [y, w] of [[0.79, 0.042], [0.828, 0.05]]) { const x = s * (0.1 + k * 0.061); patch(B.detail, (u, v) => K.F(x + (u - 0.5) * w, y + (v - 0.5) * 0.019), 1, 1, 0.014, { c: lin('#d5d8da'), mr: [0.2, 0.35] }, nF); }
  } else for (const s of [-1, 1]) ruled('#aeb3b7', [[s * 0.1, 0.795], [s * 0.4, 0.795]], [[s * 0.1, 0.825], [s * 0.4, 0.825]], { one, n: [2, 1], off: 0.014, far: 1 });
  const hLo = FW(0.44, 0.34, 0.748, 0.79), hHi = FW(0.44, 0.44, 0.872, 0.905);
  K.headlamp(hLo, hHi, { n: [12, 1], cover: 0, lift: 0.009, house: { c: lin('#0c0d10'), mr: [0.4, 0.12] }, eyes: [[[0.5, 0.806], 0.025], [[0.575, 0.808], 0.025]], drl: [[FW(0.64, 0.36, 0.822, 0.88, 3), 0.013], [FW(0.65, 0.26, 0.818, 0.79, 3), 0.013], [[[0.46, 0.857], [0.62, 0.86]], 0.008]], amber: [FW(0.76, 0.32, 0.822, 0.83, 2), FW(0.76, 0.32, 0.834, 0.845, 2)] });
  // פה תחתון רחב, ומשני צדיו כיסים כהים זקופים עם פנס ערפל
  K.mouth([[-0.56, 0.36], [0, 0.35], [0.56, 0.36]], [[-0.43, 0.63], [0, 0.638], [0.43, 0.63]], { one, n: [10, 2], rim: 0.012, out: 0.01, rimM: 'trim' });
  if (near) K.mouth([[0.29, 0.37], [0.54, 0.37]], [[0.29, 0.622], [0.425, 0.62]], { n: [3, 2], mesh: [4, 4], mt: 0.0055, sm: DK, rim: 0, off: 0.004, want: () => nF });
  const pLo = [[0.6, 0.41], [0.7, 0.4], ...FW(0.76, 0.22, 0.42, 0.44, 3)], pHi = [[0.585, 0.56], [0.7, 0.63], ...FW(0.76, 0.27, 0.65, 0.67, 3)];
  ruled('gloss', pLo, pHi, { n: [9, 2], off: 0.007, far: 1 });
  if (near) {
    K.lip('trim', [[0.58, 0.41], [0.565, 0.56], [0.7, 0.642], ...FW(0.76, 0.27, 0.662, 0.682, 2)], [0.008, 0.014], { off: 0.006, seg: 4 });
    for (const s of SX) { const p = K.snap(K.full([0.72, 0.505]), s), w = [s * 0.4, 0, -0.9], q = (k) => p.map((x, i) => x + w[i] * k); disc(B.detail, q(0.02), w, 0.05, { c: lin('#9aa1a7'), mr: [0.9, 0.2] }, 14, 0.041); disc(B.detail, q(0.016), w, 0.042, { c: lin('#15171a'), mr: [0.6, 0.15] }, 12); disc(B.lights, q(0.021), w, 0.024, K.LAMP.head, 10); }
  }
  ruled('trim', hw(0.66, 0.26, 6), hw(0.6, 0.345, 6), { one, n: [10, 1], off: near ? 0.007 : 0.02, far: 1 });
  if (near) K.lip(SKID, [[-0.5, 0.305], [0, 0.3], [0.5, 0.305]], [0.016, 0.014], { one, off: 0.006, seg: 5, want: wF });
  if (near) { const Q = [[0, 0.15], [0.36, 0.165], [0.56, 0.2], [0.67, 0.265], [0.71, 0.38], [0.735, 0.65], [0.725, 1.02]]; for (const s of SX) for (let i = 1; i < Q.length; i++) { const [a, b] = [Q[i - 1], Q[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); patch(B.shell, (u, v) => K.T(lerp(a[1], b[1], u) + ((v - 0.5) * 0.006 * (b[0] - a[0])) / l, s * (lerp(a[0], b[0], u) - ((v - 0.5) * 0.006 * (b[1] - a[1])) / l)), Math.max(1, Math.round(l / 0.25)), 1, 0.0045, K.fixed('#141618'), K.UP); } }
  // ---- צד: קפל כתף, מגני דלת אלכסוניים, מסגרת חלונות כהה ----
  K.fold([[null, 0.885, 1.32], [null, 0.9, 2.3], [null, 0.925, 3.22]], 0.07, 0.03, { out: 0.013, n: 8, f0: 5, f1: 5 });
  for (const [a, b, y0, y1, y2, y3] of [[1.62, 2.255, 0.405, 0.42, 0.49, 0.525], [2.295, 3.2, 0.422, 0.45, 0.528, 0.6]]) {
    ruled('trim', [[null, y0, a], [null, y1, b]], [[null, y2, a + 0.05], [null, y3, b]], { n: [4, 2], off: 0.014, far: 1, want: side });
    if (near) K.lip('trim', [[null, y2, a + 0.05], [null, (y2 + y3) / 2, (a + b) / 2], [null, y3, b]], [0.007, 0.012], { off: 0.006, seg: 4, want: side });
  }
  K.handles(0.13); K.mirror(1.46, 1.055, { gap: 0.05, w: 0.18, h: 0.07, seg: 8 });
  if (near) {
    const D = [1.38, 2.2, 2.9, 3.25, 3.42, 3.6, 3.97]; line('gloss', D.map((d) => [null, S.ySh(d) + 0.004, d]), 0.024, { off: 0.008, n: 12, want: side });
    for (const [a, b] of [[2.24, 2.32], [3.45, 3.56]]) ruled('gloss', [[null, S.ySh(a), a], [null, S.section(a).pts[16][1], a - 0.02]], [[null, S.ySh(b), b], [null, S.section(b).pts[16][1], b - 0.02]], { n: [3, 1], off: 0.012, want: side });
  }
  // ---- אחור: פנסים גבוהים וזקופים על העמוד, לוחית בשקע, פגוש כהה ----
  const Y = [0.93, 1.02, 1.1, 1.2, 1.3, 1.41], tIn = (e) => Y.map((y) => [lerp(0.655, 0.665, (y - 0.93) / 0.48) + e, y]), tOut = (e) => Y.map((y) => [null, y, lerp(4.38, 4.27, (y - 0.93) / 0.48) + e]);
  if (near) {
    K.taillamp(tIn(0), tOut(0), { n: [8, 3], cover: 0, led: [[tIn(0.022), 0.012]], cells: [] });
    const G = (y0, y1, k0, k1) => { const f = (y) => { const o = K.full([null, y, lerp(4.38, 4.27, (y - 0.93) / 0.48)]), i = K.full([lerp(0.655, 0.665, (y - 0.93) / 0.48), y], at); return (k) => [0, 1, 2].map((j) => lerp(i[j], o[j], k)); }; return [[f(y0)(k0), f(y0)((k0 + k1) / 2), f(y0)(k1)], [f(y1)(k0), f(y1)((k0 + k1) / 2), f(y1)(k1)]]; }, q = { at, off: 0.017, n: [3, 1], want: K.n2 };
    ruled('rev', ...G(0.965, 1.02, 0.3, 0.8), q); ruled('amber', ...G(1.045, 1.1, 0.3, 0.8), q); for (const y of [1.14, 1.21, 1.28, 1.35]) ruled('led', ...G(y, y + 0.03, 0.3, 0.8), q);
  } else { const M = Y.map((y) => [lerp(0.79, 0.735, (y - 0.93) / 0.48), y]); for (const [P, Q] of [[tIn(0), M], [M, tOut(0)]]) ruled('tail', P, Q, { at, n: [4, 1], off: lod === 2 ? 0 : 0.004, far: 2, want: K.n2 }); } // שני חלקים סביב הפינה, שלא ירחף
  K.plateWell('R', 0.8, { e: 0.05 });
  ruled('gloss', hw(0.32, 0.945, 4), hw(0.31, 0.985, 4), { at, one, n: [6, 1], off: 0.01, far: 1, want: wR });
  if (near) {
    cut([[-0.67, 0.6], [0, 0.6], [0.67, 0.6]], { at, one, n: 10, want: wR }); cut([[0.67, 0.6], [0.665, 0.78], [0.65, 0.93]], { at, n: 4, off: 0.008, want: wR });
    ruled('trim', hw(0.6, 0.3, 6), hw(0.6, 0.474, 6), { at, one, n: [10, 1], off: 0.007, want: wR });
    for (const s of SX) patch(B.detail, (u, v) => K.R(s * lerp(0.56, 0.72, u), lerp(0.525, 0.55, v)), 3, 1, 0.01, K.fixed('#b0141b'), K.n2(s));
    K.lip('black', [[0.02, 1.19], [-0.2, 1.2], [-0.42, 1.225]], [0.008, 0.008], { at, one, off: 0.02, want: wR });
    cut(wrapper(K, 'R')(0.67, 4.14, 0.6, 0.64, 4), { at, n: 9, want: K.n2 });
  }
  ruled(SKID, hw(0.42, 0.27, 6), hw(0.39, 0.36, 6), { at, one, n: [8, 1], off: near ? 0.014 : 0.03, far: 1, want: wR });
  if (lod < 2) (near ? h.onLid : (f) => f())(() => { // כנפון גג קצר
    const X = 0.55, D0 = S.k2 - 0.025, z = (d) => d - S.L / 2, tip = (x) => S.k2 + 0.12 - 0.05 * (x / X) ** 2, yy = (x) => K.T(D0, x)[1] - 0.006, sp = (u) => (u - 0.5) * 2 * X, n = near ? 8 : 3;
    patch(B.shell, (u, v) => { const x = sp(u), a = K.T(D0, x); return [x, lerp(a[1] + 0.003, yy(x), v), lerp(a[2], z(tip(x)), v)]; }, n, near ? 2 : 1, 0, K.paint, K.UP);
    patch(B.shell, (u, v) => { const x = sp(u); return [x, yy(x) - v * 0.035, z(tip(x)) - v * 0.012]; }, n, 1, 0, K.paint, nR);
    if (!near) return;
    patch(B.detail, (u, v) => { const x = sp(u); return [x, yy(x) - 0.035, z(tip(x)) - 0.012 - v * 0.1]; }, 6, 1, 0, A.black, [0, -1, 0]);
    patch(B.lights, (u, v) => { const x = (u - 0.5) * 0.34; return [x, yy(x) - 0.01 - v * 0.014, z(tip(x)) + 0.001]; }, 4, 1, 0, K.LAMP.led, nR);
  });
  rail(h, 1.84, 4.18, { m: 'satin', up: 0.05, str: 1, n: 2, w: 0.022, h: 0.02, feet: [1.96, 3.05, 4.06], fl: 0.18 });
}
export const WAGON_A = {
  // סטיישן ארוך ומוגבה — חרטום גבוה וזקוף, גג ארוך וישר, זנב משופע, חיפוי כהה עבה, מסילות עבות עם רגליים
  allroad: {
    d: { L: 4.87, W: 1.88, H: 1.66, wb: 2.75, of: 0.94, hood: 1.3, ws: 0.83, roof: 2.23, rw: 0.36, nose: 1.0, belt: 1.07, tail: 1.08, gc: 0.22, wd: 0.74 },
    doors: [[2.45, 3.41], [1.34, 2.444]],
    ds: { tumble: 0.13, rim: 'a_allroad', feat: ['cladding'], noHead: 1, noTail: 1, noThird: 1, noPipe: 1, ownMirror: 1, tailgate: 1, privacy: 2.5, own: { flange: 1, handle: 1, back: 1, seams: 1 }, hatch: { y: 0.632, x: 0.7 } },
    nu: {
      top: [[0, 0.93], [0.07, 1.0], [0.3, 1.075], [0.8, 1.135], [1.3, 1.175, 1], [1.72, 1.435], [2.08, 1.605], [2.4, 1.65], [3.0, 1.66], [3.7, 1.648], [4.36, 1.605, 1], [4.7, 1.12, 1], [4.87, 1.08]],
      sh: [[0, 0.92], [0.3, 1.05], [0.8, 1.06], [1.3, 1.062], [2.4, 1.075], [3.6, 1.09], [4.3, 1.095], [4.7, 1.075], [4.87, 1.03]],
      fr: [[0.22, 0.12], [0.34, 0.03], [0.48, 0], [0.7, 0.008], [0.9, 0.025], [1.0, 0.075]],
      rr: [[0.26, 0.1], [0.4, 0.01], [0.52, 0], [0.62, 0.012], [0.8, 0.05], [1.0, 0.075], [1.1, 0.12]],
      zf: 0.5, pf: 2.9, zr: 0.34, pr: 3.2, smooth: 1, fit: 1, hoodCut: 0.05, rE: 0.09, rake: 0.03, liftF: 0.05, liftR: 0.08, tuck: 0.06, waist: 0.028, rC: 0.085, bow: 0.13, bowR: 0.02, ridge: 0.42, dlo: 4.3, less: [27, 0, 0], gap0: 0.038, gap1: 0.1, gap2: 0.15, clad: 0.09, sill: 0.19, bump: [0.37, 0.395], hip: 0.02, fend: 0.02, crease: 0.5,
      side: { lo: [0.3, 0.3], hi: [0.78, 0.8], a: 0.026, haunch: 0.02 },
    },
    lamp: { hf: 0.93, tf: 0.98, pr: 0.76 },
    face: { logo: 0, plate: 0.33 },
    draw: allroad, back: { rib: 'none', low: 0.02 },
  },
  // קופסה פשוטה — חרטום קצר וזקוף, מדרגה בגג מעל הדלת האחורית, זנב כמעט אנכי עם פנסים גבוהים על העמוד
  jogger: {
    d: { L: 4.55, W: 1.78, H: 1.63, wb: 2.9, of: 0.82, hood: 1.1, ws: 0.62, roof: 2.54, rw: 0.17, nose: 0.94, belt: 1.07, tail: 1.08, gc: 0.2, wd: 0.66 },
    doors: [[2.28, 3.18], [1.05, 2.274]],
    ds: { tumble: 0.11, rim: 'a_jogger', feat: ['cladding'], noHead: 1, noTail: 1, noThird: 1, noPipe: 1, ownMirror: 1, tailgate: 1, privacy: 2.3, own: { flange: 1, handle: 1, back: 1, seams: 1 }, hatch: { y: 0.6, x: 0.66 } },
    nu: {
      top: [[0, 0.87], [0.07, 0.938], [0.3, 1.035], [0.7, 1.105], [1.1, 1.145, 1], [1.42, 1.4], [1.74, 1.545], [2.1, 1.578], [2.86, 1.57], [3.04, 1.625], [3.6, 1.63], [4.26, 1.6, 1], [4.43, 1.13, 1], [4.55, 1.09]],
      sh: [[0, 0.86], [0.3, 1.0], [0.7, 1.04], [1.1, 1.05], [2.3, 1.065], [3.2, 1.08], [3.42, 1.125], [3.6, 1.145], [4.2, 1.15], [4.42, 1.1], [4.55, 1.05]],
      fr: [[0.2, 0.09], [0.32, 0.02], [0.46, 0], [0.7, 0.006], [0.86, 0.022], [0.94, 0.07]],
      rr: [[0.24, 0.09], [0.36, 0.012], [0.48, 0], [0.6, 0.014], [0.8, 0.03], [1.04, 0.05], [1.12, 0.07]],
      zf: 0.36, pf: 2.9, zr: 0.22, pr: 3.8, smooth: 1, fit: 1, hoodCut: 0.05, rE: 0.08, rake: 0.02, liftF: 0.05, liftR: 0.07, tuck: 0.045, waist: 0.03, rC: 0.08, bow: 0.1, bowR: 0.005, ridge: 0.3, dlo: 4.0, less: [27, 0, 0], gap0: 0.036, gap1: 0.085, gap2: 0.21, clad: 0.075, sill: 0.1, bump: [0, 0.28], hip: 0.03, fend: 0.02, crease: 0.5,
      side: { lo: [0.32, 0.32], hi: [0.72, 0.76], a: 0.024, haunch: 0.05 },
    },
    lamp: { hf: 0.93, tf: 1.2, pr: 0.8 },
    face: { logo: 0, plate: 0.33 },
    draw: jogger, back: { rib: 'none', low: 0.02 },
  },
  // המונית הלונדונית החשמלית: גג גבוה ומעוגל, קבינה זקופה, פנסים עגולים, גריל זקוף, כנף מצוירת בקו נפרד
  taximpv: {
    d: { L: 4.86, W: 1.87, H: 1.85, wb: 2.98, of: 0.86, hood: 1.2, ws: 0.64, roof: 2.68, rw: 0.2, nose: 1.0, belt: 1.14, tail: 1.16, gc: 0.17, wd: 0.7 },
    ds: { tumble: 0.12, rim: 'a_taximpv', feat: ['taxiSign'], noHead: 1, noTail: 1, noThird: 1, ownMirror: 1, noPipe: 1, own: { flange: 1, handle: 1, back: 1 } },
    nu: {
      top: [[0, 0.93], [0.06, 1.02], [0.3, 1.1], [0.7, 1.175], [1.2, 1.235, 1], [1.52, 1.545], [1.84, 1.745], [2.25, 1.825], [2.8, 1.85], [3.6, 1.835], [4.2, 1.77], [4.52, 1.69, 1], [4.72, 1.25, 1], [4.86, 1.21]],
      sh: [[0, 0.9], [0.3, 1.0], [0.75, 1.085], [1.2, 1.115], [2.4, 1.13], [3.6, 1.15], [4.4, 1.17], [4.72, 1.15], [4.86, 1.1]],
      fr: [[0.17, 0.09], [0.26, 0.02], [0.4, 0], [0.62, 0.006], [0.8, 0.025], [0.92, 0.06], [1.0, 0.12]],
      rr: [[0.22, 0.08], [0.36, 0.01], [0.5, 0], [0.66, 0.01, 1], [0.9, 0.035], [1.1, 0.07], [1.2, 0.12]],
      zf: 0.57, pf: 2.6, zr: 0.24, pr: 3.2, smooth: 1, fit: 1, hoodCut: 0.05, crease: 0.4, less: [17, 0, 0], gap0: 0.042, gap1: 0.07, rE: 0.1, rake: 0.03, liftF: 0.03, liftR: 0.05, tuck: 0.06, waist: 0.035, rC: 0.115, bow: 0.14, bowR: 0.01, ridge: 0.1, dlo: 4.36, mid: 1, hip: 0.02, fend: 0.03,
      side: { lo: [0.2, 0.2], hi: [0.8, 0.8], a: 0.02, haunch: 0 },
    },
    lamp: { hf: 0.9, tf: 1.0, pr: 0.64 }, face: { logo: 0, plate: 0.2 },
    back: { rib: 'none', low: 0.02 }, boot: { w: 0.35, y: 0.36 },
    draw: cab,
  },
};
// חישוקים: אותם שדות כמו ST ב-mesh_wheel.js, FIN — הגימורים שם. השם: a_<דגם>
export const WAGON_RIMS = (FIN) => ({
  a_allroad: { ar: 0.68, lip: 0.84, tyre: 'road', sp: { n: 5, kind: 'y', wH: 0.14, wL: 0.075, gap: 0.3, dep: 0.17, th: 0.038, st: 1, pw: 1.3 }, face: FIN.gunD, side: FIN.black, bev: FIN.gun, lipF: FIN.mach, cap: FIN.black, ring: FIN.gun, disc: 0.82, lugs: 5, hub: 0.32 },
  a_jogger: { ar: 0.68, lip: 0.84, tyre: 'road', sp: { n: 6, kind: 'single', wH: 0.11, wL: 0.2, dep: 0.16, th: 0.036, bw: 0.01, bd: 0.01, st: 1, pw: 1.3 }, face: FIN.gunD, side: FIN.black, bev: FIN.mach, lipF: FIN.gun, cap: FIN.black, ring: FIN.gun, disc: 0.8, lugs: 4, hub: 0.32 },
  a_taximpv: { ar: 0.68, lip: 0.8, tyre: 'road', sp: { n: 9, kind: 'single', wH: 0.085, wL: 0.12, dep: 0.1, th: 0.032, st: 1, pw: 1.6 }, face: FIN.silver, side: FIN.graphD, lipF: FIN.silver, cap: FIN.silver, ring: FIN.mach, disc: 0.76, lugs: 5, hub: 0.3 },
});
