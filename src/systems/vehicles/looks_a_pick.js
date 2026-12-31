// r9-cars-a: טנדרים (הפורמט — looks_a.js). nu.gap — החריץ האמיתי שבין הקבינה לארגז (body.js); הפגוש האחורי הוא מדרגה בפרופיל nu.rr
import { fine } from './looks_a_kit.js';
import { trunkPlan } from './trunk_plan.js';
import { decalUV } from './plates.js';
const box = (x0, x1, y0, y1, k = 0) => ({ lo: [[x0, y0], [x1, y0]], hi: [[x0 + k, y1], [x1 + k, y1]] }); // מלבן על החזית / האחור
const gate = (x, y0, y1 = 0.965) => ({ ...box(-x, x, y0, y1), one: 1, m: 'paint', n: [6, 2], off: 0.004 }); // לוח דלת הארגז
const low = (x0, y1, y0 = 0.1) => ({ ...box(x0, 0.472, y0, y1), m: 'trim', n: [4, 3], off: 0.005 }); // פינות הפגוש האחורי בפלסטיק כהה
const handle = (y, w = 0.075) => ({ ...box(-w, w, y, y + 0.055), one: 1, m: 'gloss', n: [2, 1], off: 0.008 }); // ידית דלת הארגז
// סוגר [ ] של אור יום: זקוף בצד out (1 — חיצוני, 0 — פנימי), ושתי זרועות. tx, ty — העובי
const clamp = (x0, x1, y0, y1, tx, ty, out, off = 0.016) => [box(out ? x1 - tx : x0, out ? x1 : x0 + tx, y0, y1), box(out ? x0 : x0 + tx, out ? x1 - tx : x1, y1 - ty, y1), box(out ? x0 : x0 + tx, out ? x1 - tx : x1, y0, y0 + ty)].map((q) => ({ ...q, m: 'drl', n: [1, 1], off }));
// טבעת בצורת אצטדיון זקוף: מרכז, חצי רוחב, חצי גובה ועובי במטרים; W ו-hgt — קנה המידה של החזית
const stadium = (cx, cy, hw, hh, t, W, hgt) => { const P = (k) => Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI * 2 - Math.PI, q = hh - hw; return [cx + ((hw - k) * Math.sin(a)) / W, cy + ((q > 0 && Math.abs(Math.cos(a)) > 1e-6 ? Math.sign(Math.cos(a)) * q : 0) + (hw - k) * Math.cos(a)) / hgt]; }); return { lo: P(0), hi: P(t), n: [14, 1], idx: 1 }; };

// ==== r9 3.6: הטנדרים המפורטים ====
// ברמה הרחוקה הפנס נשאר על החזית: הפינה בולטת שם מהרשת הגסה
const flat2 = (lod, P) => (lod === 2 ? P.filter((p) => p[0] != null).map(([x, y]) => [Math.min(x, 0.84), y]) : P);
// דלת ארגז: פח חלק ורציף (הנורמלים נקיים, לא של הרשת שמתחתיו), ובו לוח שקוע. gateZ — המשטח; w — חצי רוחב, P — הלוח השקוע [חצי רוחב, y0, y1]
const gateZ = (K, y0, y1) => { const a = K.R(0, y0)[2], b = K.R(0, y1)[2], c = Math.max(0, a - K.R(0.75, y0)[2]), zz = (x, y) => K.lerp(a, b, (y - y0) / (y1 - y0)) - (c * x * x) / 0.5625; let e = 0; for (let i = 1; i < 12; i++) for (const x of [0, 0.2, 0.4, 0.6]) { const y = K.lerp(y0, y1, i / 12); e = Math.max(e, K.R(x, y)[2] - zz(x, y) - 0.006); } return (x, y, k) => [x, y, zz(x, y) + e + k]; }; // e — הפח שמתחת לא בולט דרך הלוח
function gateSkin(K, G, w, y0, y1, [pw, p0, p1], k = 0.03, e = 0.03) {
  const { B, patch, lerp, paint, nR } = K, f = (xa, xb, ya, yb, n) => patch(B.shell, (u, v) => G(lerp(xa, xb, u), lerp(ya, yb, v), k), n, 1, 0, paint, nR);
  f(-w, w, p1, y1, 8); f(-w, w, y0, p0, 8); for (const s of [1, -1]) f(s * pw, s * w, p0, p1, 1);
  const O = [[-pw, p0], [pw, p0], [pw, p1], [-pw, p1]], I = [[-pw + e, p0 + e], [pw - e, p0 + e], [pw - e, p1 - e], [-pw + e, p1 - e]];
  patch(B.shell, (u, v) => G(lerp(I[0][0], I[1][0], u), lerp(I[0][1], I[2][1], v), 0.01), 8, 1, 0, paint, nR);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; patch(B.shell, (u, v) => { const q = [0, 1].map((c) => lerp(lerp(O[i][c], O[j][c], u), lerp(I[i][c], I[j][c], u), v)); return G(q[0], q[1], lerp(k, 0.01, v)); }, i % 2 ? 1 : 8, 1, 0, K.shade([1, 0.7, 0.45, 0.7][i]), nR); }
  // שולי הדלת: דופן דקה אל תוך התפר
  for (const s of [1, -1]) patch(B.shell, (u, v) => G(s * w, lerp(y0, y1, u), k - 0.034 * v), 1, 1, 0, K.shade(0.4), K.side(s));
  patch(B.shell, (u, v) => G(lerp(-w, w, u), y0, k - 0.034 * v), 4, 1, 0, K.shade(0.2), [0, -1, 0]);
}
// ארגז: שפה עליונה עבה עם כיסוי פלסטיק, דופן פנימית עם מסילה, בתי גלגלים בתוך הארגז, תפר ומסגרת לדלת הארגז, וידית שקועה
function bedKit(K, h, o = {}) {
  const { S, B, near, lod, lerp, patch, SX, z } = K, info = h.info, q = trunkPlan(S, info), xb = q.xb, yL = q.yL, b0 = S.bed0, b1 = S.bed1, e = (d) => S.section(d).pts[18], D = near ? B.detail : B.shell, PL = near ? { c: K.lin('#1b1d20'), mr: [0, 0.6] } : K.fixed('#1b1d20'), INK = K.fixed('#0b0c0e');
  // כיסוי השפה: פס שחור מעוגל לאורך הדופן, ועוד אחד על ראש הדלת
  if (lod < 2) for (const s of SX) { const n = near ? 6 : 1, P = Array.from({ length: n + 1 }, (_, i) => { const d = lerp(b0 - 0.03, b1 + 0.02, i / n), p = e(d); return [s * (p[0] - 0.012), p[1] + 0.006, z(d)]; }); D.sweep(P, P.map(() => [0.044, 0.014, 4]), PL, { seg: near ? 8 : 4, cap0: 'flat', cap1: 'flat' }); }
  if (!near) { // מרחוק: החריץ שבין הקבינה לארגז, קווי הדלת והידית, והשמשה האחורית
    const g = S.gap, V = (d) => [[null, S.yb(d) + 0.03, d], [null, S.ySh(d) - 0.03, d]], y1 = e(b1)[1] - 0.04, zz = K.R(0, y1 - 0.1)[2] + (lod === 2 ? 0.04 : 0.025) + (o.fz || 0), Q = (x0, x1, ya, yb) => B.shell.quad([x0, ya, zz], [x1, ya, zz], [x1, yb, zz], [x0, yb, zz], INK);
    K.ruled('#060708', V(g[0] - 0.005), V(g[1] + 0.005), { idx: 1, n: [6, 1], off: 0.014, far: 2, want: K.side });
    Q(-xb, xb, yL - 0.01, yL + 0.012); Q(-0.13, 0.13, y1 - 0.12, y1 - 0.05); if (lod === 1) for (const s of [-1, 1]) Q(s * xb - 0.007, s * xb + 0.007, yL, y1);
    return { xb, yL };
  }
  const yT = e(b1)[1];
  { const n = 6, w = e(b1)[0] - 0.06, P = Array.from({ length: n + 1 }, (_, i) => [lerp(-w, w, i / n), yT + 0.006, z(b1 + 0.022)]); D.sweep(P, P.map(() => [0.03, 0.013, 4]), PL, { seg: 8, ref: [0, 0, 1], cap0: 'flat', cap1: 'flat' }); }
  // בפנים: מסילת קשירה, ובית גלגל בכל צד (o.cover — ארגז מכוסה, בלעדיהם)
  const fy = info.d.floor, xin = (d) => e(d)[0] - 0.02;
  if (!o.cover) for (const s of SX) {
    patch(D, (u, v) => { const d = lerp(b0 + 0.08, b1 - 0.08, u); return [s * (xin(d) - 0.012), yT - 0.085 + v * 0.032, z(d)]; }, 4, 1, 0, { c: K.lin('#4a4f55'), mr: [0.6, 0.4] }, K.side(-s));
    const a = S.dB - 0.4, c = Math.min(b1 - 0.1, S.dB + 0.4), x0 = Math.min(xin(a), xin(c)) - 0.004; // בית הגלגל: קופסה שלמה ומעוגלת, צמודה לדופן
    D.cbox(s * (x0 - 0.1), fy + 0.08, z((a + c) / 2), 0.2, 0.2, c - a, 0.035, { c: K.lin('#33383d'), mr: [0, 0.65] });
  }
  // תפר הדלת: שני קווים זקופים וקו תחתון, בדיוק במקום שבו היא נפתחת
  const gy = yT - 0.02, G = gateZ(K, yL, gy);
  for (const s of SX) patch(B.shell, (u, v) => K.R(s * (xb - 0.004 + (v - 0.5) * 0.018), lerp(yL, gy, u)), 6, 1, 0.004, INK, K.nR);
  patch(B.shell, (u, v) => K.R(lerp(-xb, xb, u), yL + (v - 0.5) * 0.016), 8, 1, 0.004, INK, K.nR);
  gateSkin(K, G, xb - 0.008, yL + 0.007, gy, o.panel);
  // ידית: שקע שחור, כף מורמת ומצלמה קטנה
  const yh = o.yh || yT - 0.13, wh = o.wh || 0.15, zh = G(0, yh, 0.03)[2];
  patch(B.shell, (u, v) => G(lerp(-wh, wh, u), yh + (v - 0.5) * 0.085, 0.034), 4, 1, 0, INK, K.nR);
  D.cbox(0, yh + 0.012, zh + 0.018, wh * 1.7, 0.036, 0.02, 0.008, o.hm || { c: K.lin('#24272b'), mr: [0.2, 0.35] });
  K.disc(D, [0, yh - 0.027, zh + 0.0095], K.nR, 0.011, { c: K.lin('#3c434a'), mr: [0.6, 0.1] }, 10);
  return { xb, yL, yT };
}
// חיפוי הקשתות מרחוק (מקרוב — trim.js · archLips): טבעת כהה סביב הגלגל. w — רוחב
function archFar(K, w) {
  const { S, B, lod, lerp } = K; if (!lod) return; const a = K.fixed('#1a1c1f'), n = lod === 1 ? 6 : 4;
  for (const da of S.AX) for (const s of K.SX) { const X = Math.max(...[-1, -0.5, 0, 0.5, 1].map((k) => K.SD(da + k * (S.ra + w), S.r + (S.ra + w) * Math.sqrt(1 - k * k * 0.98), 1)[0])) + 0.012;
    K.patch(B.shell, (u, v) => { const t = u * Math.PI, r = S.ra + lerp(-0.08, w, v); return [s * X, Math.max(S.gc, S.r + Math.sin(t) * r), da - Math.cos(t) * r - S.L / 2]; }, n, 1, 0, a, K.side(s)); }
}
// פגוש אחורי של טנדר: גוף כהה עם מדרגות בפינות, שקע ללוחית ומחבר גרירה. y0, y1 — תחתית וראש, X — חצי רוחב
function stepBumper(K, y0, y1, X, yp) {
  const { R, B, near, lerp, patch, SX, nR } = K; if (!near) return;
  const D = B.detail, PL = { c: K.lin('#202327'), mr: [0, 0.55] }, z0 = R(0, (y0 + y1) / 2)[2];
  // משטח הדריכה למעלה: פס עבה, ובכל פינה שקע עם צלעות
  K.lip(PL, [[-X, y1 - 0.012], [-X * 0.6, y1 - 0.004], [0, y1 - 0.004], [X * 0.6, y1 - 0.004], [X, y1 - 0.012]], [0.02, 0.026], { at: 'R', one: 1, off: 0.004, seg: 6, want: () => nR });
  for (const s of SX) { const x0 = X * 0.62, x1 = X * 0.97; patch(D, (u, v) => R(s * lerp(x0, x1, u), lerp(y0 + 0.07, y1 - 0.05, v)), 3, 1, 0.006, { c: K.lin('#0c0d0f'), mr: [0, 0.7] }, nR); for (const k of [0.25, 0.5, 0.75]) patch(D, (u, v) => R(s * lerp(x0 + 0.01, x1 - 0.01, u), lerp(y0 + 0.07, y1 - 0.05, k) + (v - 0.5) * 0.012), 3, 1, 0.013, { c: K.lin('#3a3f45'), mr: [0.1, 0.5] }, nR); }
  K.plateWell('R', yp, { m: PL, e: 0.03 });
  D.cbox(0, y0 + 0.005, z0 - 0.01, 0.1, 0.07, 0.08, 0.008, PL); D.box(0, y0 + 0.005, z0 + 0.031, 0.056, 0.042, 0.004, K.A.black);
  for (const s of SX) patch(D, (u, v) => R(s * lerp(0.4, 0.5, u), lerp(y0 + 0.05, y0 + 0.075, v)), 1, 1, 0.008, K.A.refl || K.fixed('#8c1016'), nR);
}
function mini(h) {
  const K = fine(h), { near, S } = K, DK = { c: K.lin('#1d2023'), mr: [0, 0.5] };
  // ---- חזית: סבכה רחבה, פנס בצורת ר' בכל צד, ופגוש כהה עם פה ושני כיסים ----
  K.mouth([[-0.592, 0.79], [0.592, 0.79]], [[-0.592, 0.99], [0.592, 0.99]], { one: 1, mesh: [4, 15], mt: 0.012, inset: 0.04, sm: { c: K.lin('#33373c'), mr: [0.4, 0.4] }, rim: 0.012, out: 0.014, rimM: 'gloss', n: [12, 2] });
  const u = 0.005, hy = (P) => flat2(K.lod, P).map(([x, y, d]) => [x, y + u, d]), lo = hy([[0.615, 0.885], [0.735, 0.878], [0.765, 0.79], [0.86, 0.765], [null, 0.785, 0.17], [null, 0.88, 0.25]]), hi = hy([[0.62, 0.985], [0.735, 0.988], [0.8, 0.988], [0.87, 0.985], [null, 0.985, 0.18], [null, 0.985, 0.26]]);
  K.headlamp(lo, hi, { lift: 0.008, cover: 0, n: [12, 3], house: { c: K.lin('#15171a'), mr: [0.3, 0.12] }, eyes: [[[0.663, 0.93 + u], 0.027], [[0.738, 0.928 + u], 0.027]], drl: [[hy([[0.63, 0.976], [0.8, 0.977], [0.87, 0.972], [null, 0.97, 0.2]]), 0.009]], amber: [hy([[null, 0.86, 0.17], [null, 0.88, 0.235]]), hy([[null, 0.91, 0.17], [null, 0.92, 0.24]])] });
  if (near) K.ruled('drl', hy([[0.785, 0.795], [0.808, 0.795]]), hy([[0.785, 0.965], [0.808, 0.965]]), { n: [1, 3], off: 0.027, want: K.n1 });
  K.mouth([[-0.45, 0.335], [0.45, 0.335]], [[-0.47, 0.465], [0.47, 0.465]], { one: 1, slats: 3, st: 0.014, rim: 0.016, out: 0.014, rimM: DK, n: [10, 2] });
  K.mouth([[0.55, 0.35], [0.7, 0.352], [0.82, 0.365]], [[0.55, 0.462], [0.7, 0.464], [0.83, 0.468]], { slats: 3, st: 0.012, sm: { c: K.lin('#3a3f45'), mr: [0.2, 0.45] }, rim: 0, n: [5, 2], far: 1, want: K.n1, off: 0.006 });
  K.ruled('silver', [[-0.4, 0.25], [0.4, 0.25]], [[-0.44, 0.298], [0.44, 0.298]], { one: 1, n: [8, 1], off: 0.012, far: 1 });
  K.plateWell('F', 0.606);
  // ---- צד ----
  K.fold([[null, 0.985, 0.5], [null, 1.0, 1.3], [null, 1.012, 2.3], [null, 1.02, 3.38]], 0.055, 0.03, { out: 0.011, n: 10 });
  K.fold([[null, 0.47, 1.4], [null, 0.475, 2.3], [null, 0.48, 3.36]], 0.05, 0.06, { out: 0.012, n: 8 });
  K.fold([[null, 1.02, 3.47], [null, 1.022, 4.2], [null, 1.02, 4.96]], 0.055, 0.03, { out: 0.011, n: 8, f0: 9, f1: 6 });
  K.handles(0.105, { w: 0.19 }); K.mirror(1.52, 1.13, { m: 'gloss', w: 0.19, h: 0.082, gap: 0.045 });
  K.ruled('gloss', [[null, 0.93, 1.285], [null, 0.93, 1.33]], [[null, 1.06, 1.235], [null, 1.06, 1.28]], { n: [1, 2], idx: 1, want: K.side, off: 0.016 });
  // ---- ארגז ואחור ----
  const { xb } = bedKit(K, h, { yh: 1.085, panel: [0.74, 0.79, 1.02] });
  const L0 = 0.77, L1 = 1.125, tl = (y, a = 0.012, d = 4.86) => [[xb + a, y], [0.885, y], [null, y, 4.965], [null, y, d]];
  K.taillamp(tl(L0), tl(L1), { lift: near ? 0.007 : 0, n: [8, 3], cells: [[tl(0.8, 0.028, 4.89), tl(1.095, 0.028, 4.89)]], led: [[[[xb + 0.03, 0.8], [xb + 0.03, 1.098], [0.885, 1.098], [null, 1.098, 4.965], [null, 1.098, 4.9]], 0.013], [tl(0.8, 0.028, 4.9), 0.013]], rev: [tl(0.845, 0.048, 4.93), tl(0.9, 0.048, 4.93)], amber: [tl(0.92, 0.048, 4.93), tl(0.975, 0.048, 4.93)] });
  stepBumper(K, 0.36, 0.66, 0.86, 0.46); archFar(K, 0.075);
}
function work(h) {
  const K = fine(h), { near, S, B, lod } = K, DK = { c: K.lin('#1d2023'), mr: [0, 0.5] }, one = 1, X9 = (e, y) => [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((k) => [k * e, y]);
  // ---- חזית: לוח סבכה כהה, פס אור דק שעולה אל הכנף, פנס בשקע זקוף, ופגוש עבודה עבה ----
  K.mouth(X9(0.6, 0.79), X9(0.585, 0.98), { one, slats: 5, st: 0.016, sm: { c: K.lin('#34383d'), mr: [0.35, 0.45] }, rim: 0.014, out: 0.016, rimM: 'gloss', n: [12, 2] });
  const lo = flat2(lod, [[0.628, 0.918], [0.75, 0.925], [0.88, 0.94], [null, 0.96, 0.24], [null, 0.99, 0.42]]), hi = flat2(lod, [[0.62, 0.975], [0.75, 0.985], [0.88, 0.998], [null, 1.008, 0.24], [null, 1.012, 0.42]]);
  const A = K.run(lo.map((p) => K.full(p))), Z = K.run(hi.map((p) => K.full(p))), at = (v, u0, u1) => Array.from({ length: 9 }, (_, i) => { const u = K.lerp(u0, u1, i / 8), p = A(u), q = Z(u); return [0, 1, 2].map((k) => K.lerp(p[k], q[k], v)); });
  K.headlamp(lo, hi, { lift: 0.012, cover: 0, n: [12, 2], house: { c: K.lin('#15171a'), mr: [0.3, 0.12] }, glow: 0 });
  K.ruled('drl', at(0.5, 0.03, 0.62), at(0.8, 0.03, 0.62), { n: [8, 1], off: near ? 0.032 : 0.02, far: 1, want: K.n1 }); if (near) K.ruled('amber', at(0.3, 0.66, 0.95), at(0.75, 0.66, 0.95), { n: [5, 1], off: 0.03, want: K.n1 });
  const a0 = [[0.7, 0.655], [0.72, 0.63], [0.87, 0.645], [0.885, 0.67]], a1 = [[0.68, 0.835], [0.7, 0.86], [0.88, 0.86], [0.895, 0.835]];
  K.headlamp(flat2(lod, a0), flat2(lod, a1), { lift: 0.006, cover: 0, n: [6, 2], house: { c: K.lin('#0d0f11'), mr: [0.3, 0.14] }, sq: [[[[0.735, 0.768], [0.85, 0.768]], [[0.735, 0.83], [0.85, 0.83]]], [[[0.74, 0.69], [0.85, 0.69]], [[0.74, 0.745], [0.85, 0.745]]]], glowAt: [0.79, 0.8] });
  if (near) K.lip('gloss', [...a0.slice(1), ...a1.slice().reverse().slice(0, 3), a1[0], a0[0], a0[1]], [0.008, 0.012], { off: 0.012, seg: 4, want: K.n1, cap: 0, ref: [0, 0, 1] });
  K.mouth([[-0.47, 0.44], [0.47, 0.44]], [[-0.5, 0.555], [0.5, 0.555]], { one, slats: 3, st: 0.014, rim: 0.014, out: 0.012, rimM: DK, n: [10, 2], far: 1 });
  if (near) K.ruled({ c: K.lin('#3b4046'), mr: [0.3, 0.45] }, X9(0.72, 0.285), X9(0.66, 0.375), { one, n: [12, 1], off: 0.012, want: () => K.nF });
  K.plateWell('F', 0.63);
  // ---- צד: קו כתף ארוך, קפל תחתון, מדרגה, ומפרש ----
  K.fold([[null, 1.02, 0.55], [null, 1.035, 1.4], [null, 1.045, 2.3], [null, 1.05, 3.15]], 0.06, 0.03, { out: 0.012, n: 10 });
  K.fold([[null, 0.5, 1.5], [null, 0.51, 2.3], [null, 0.53, 3.14]], 0.05, 0.08, { out: 0.013, n: 8 });
  K.fold([[null, 1.052, 3.26], [null, 1.055, 4.3], [null, 1.05, 5.5]], 0.06, 0.03, { out: 0.012, n: 9, f0: 9, f1: 6 });
  K.handles(0.115, { w: 0.2 }); K.mirror(1.42, 1.15, { m: 'gloss', w: 0.2, h: 0.1, gap: 0.05 });
  for (const s of K.SX) { // מדרגה לאורך הצד
    const x = K.SD(2.4, 0.34, 1)[0] + 0.03; if (lod === 1) B.shell.box(s * x, 0.292, K.z(2.61), 0.12, 0.04, 2.1, K.fixed('#1d2023')); if (!near) continue;
    B.detail.sweep([1.52, 1.6, 2.6, 3.62, 3.7].map((d, i) => [s * (x - (i % 4 ? 0 : 0.08)), 0.292, K.z(d)]), [0, 1, 2, 3, 4].map(() => [0.062, 0.02, 4]), DK, { seg: 8, cap0: 'flat', cap1: 'flat' });
    for (const d of [1.75, 2.15, 2.75, 3.15]) B.detail.box(s * x, 0.3135, K.z(d + 0.1), 0.085, 0.003, 0.24, { c: K.lin('#3c4248'), mr: [0.3, 0.5] });
  }
  sail(h, 4.12);
  // ---- ארגז ואחור ----
  const { xb } = bedKit(K, h, { yh: 1.085, wh: 0.13, panel: [0.79, 0.86, 1.03] });
  const tl = (y, a = 0.012, d = near ? 5.35 : 5.46) => [[xb + a, y], [0.915, y], [null, y, 5.525], [null, y, d]];
  K.taillamp(tl(0.76), tl(1.125), { lift: near ? 0.007 : 0, n: [8, 3], cells: [[tl(0.95, 0.06, 5.4), tl(1.065, 0.06, 5.4)]], led: [[tl(1.095, 0.03, 5.39), 0.018], [tl(0.79, 0.03, 5.39), 0.013]], rev: [tl(0.825, 0.065, 5.45), tl(0.875, 0.065, 5.45)], amber: [tl(0.89, 0.065, 5.45), tl(0.93, 0.065, 5.45)] });
  if (near) K.ruled('led', [[xb + 0.026, 0.79], [xb + 0.046, 0.79]], [[xb + 0.026, 1.095], [xb + 0.046, 1.095]], { at: 'R', n: [1, 3], off: 0.02, want: K.n2 });
  stepBumper(K, 0.37, 0.68, 0.9, 0.47); archFar(K, 0.09);
}
// טנדר השטח: החזית והצללית נשארות. דופן עם קו כתף וקפל, קשתות עבות עם ברגים, מדרגת צינור, דלת ארגז, פנסים בנפח ופגוש מדרגה
function off(h) {
  const K = fine(h), { near, S, B, lod } = K, DK = { c: K.lin('#1d2023'), mr: [0, 0.5] };
  scoop(h, 0.62, 1.12, 0.26, 0.07); hoop(h);
  K.fold([[null, 1.15, 0.55], [null, 1.165, 1.5], [null, 1.17, 2.5], [null, 1.175, 3.5]], 0.075, 0.03, { out: 0.016, n: 10 });
  K.fold([[null, 0.62, 1.55], [null, 0.63, 2.5], [null, 0.645, 3.48]], 0.06, 0.09, { out: 0.016, n: 8 });
  K.fold([[null, 1.178, 3.62], [null, 1.18, 4.4], [null, 1.175, 5.12]], 0.075, 0.03, { out: 0.016, n: 8, f0: 9, f1: 5 });
  K.handles(0.12, { w: 0.2, m: 'black' }); K.mirror(1.73, 1.33, { m: 'gloss', w: 0.2, h: 0.1, gap: 0.05 });
  if (near) for (const da of S.AX) for (const s of K.SX) for (let i = 0; i < 5; i++) { // ראשי ברגים בחיפוי הקשת
    const n = 2 / S.archN, t = (0.13 + 0.185 * i) * Math.PI, c = Math.cos(t), r = S.ra + 0.05, d = da - Math.sign(c) * Math.abs(c) ** n * r, y = S.r + Math.sin(t) ** n * r, p = K.SD(d, y, s); K.disc(B.detail, [p[0] + s * 0.03, y, p[2]], K.side(s), 0.011, { c: K.lin('#6a7077'), mr: [0.7, 0.4] }, 6); }
  for (const s of K.SX) { const x = K.SD(2.5, 0.5, 1)[0] + 0.02; if (lod === 1) B.shell.box(s * x, 0.4, K.z(2.56), 0.08, 0.07, 1.85, K.fixed('#141618')); if (!near) continue; // סף צינור
    B.detail.sweep([1.56, 1.66, 2.56, 3.42, 3.52].map((d, i) => [s * (x - (i % 4 ? 0 : 0.12)), 0.4, K.z(d)]), [0, 1, 2, 3, 4].map(() => 0.04), DK, { seg: 8 });
    for (const d of [2.05, 3.0]) B.detail.box(s * (x + 0.005), 0.437, K.z(d), 0.075, 0.01, 0.42, { c: K.lin('#454b51'), mr: [0.4, 0.5] }); }
  const { xb } = bedKit(K, h, { yh: 1.225, wh: 0.16, panel: [0.76, 0.93, 1.15] });
  const tl = (y, a = 0.012, d = near ? 4.98 : 5.06) => [[xb + a, y], [0.955, y], [null, y, 5.135], [null, y, d]];
  if (!near) { const X = 0.925; K.ruled(h.L_TAIL, tl(0.86), tl(1.255), { at: 'R', n: [lod === 2 ? 12 : 6, 1], off: 0.035, far: 2, uv: 1, want: K.n2 }); // מרחוק: פנסים מורמים מהפח הגס
    K.ruled('#15171a', [[0.6, 0.955], [X, 0.955]], [[0.6, 1.16], [X, 1.16]], { n: [lod === 2 ? 12 : 5, 1], off: 0.05, far: 2, want: () => K.nF }); K.ruled('drl', [[0.62, 1.115], [X - 0.02, 1.115]], [[0.62, 1.145], [X - 0.02, 1.145]], { n: [lod === 2 ? 8 : 4, 1], off: 0.062, far: 2, want: () => K.nF }); K.ruled('drl', [[0.62, 0.975], [0.65, 0.975]], [[0.62, 1.12], [0.65, 1.12]], { n: [1, 1], off: 0.062, far: 2, want: () => K.nF }); K.ruled('head', [[0.7, 1.0], [X - 0.06, 1.0]], [[0.7, 1.08], [X - 0.06, 1.08]], { n: [2, 1], off: 0.062, far: 2, want: () => K.nF }); }
  else K.taillamp(tl(0.86), tl(1.255), { lift: 0.01, n: [9, 4], led: [[tl(1.225, 0.03, 5.02), 0.016], [tl(1.035, 0.03, 5.02), 0.016]], rev: [tl(0.89, 0.04, 5.05), tl(0.94, 0.04, 5.05)], amber: [tl(0.96, 0.04, 5.05), tl(1.01, 0.04, 5.05)] });
  if (near) { K.ruled('led', [[xb + 0.026, 1.035], [xb + 0.044, 1.035]], [[xb + 0.026, 1.23], [xb + 0.044, 1.23]], { at: 'R', n: [1, 3], off: 0.02, want: K.n2 });
    for (const s of K.SX) { const p = K.R(s * 0.42, 0.62); B.detail.sweep([[p[0] - 0.045, 0.64, p[2] - 0.01], [p[0] - 0.04, 0.62, p[2] + 0.055], [p[0] + 0.04, 0.62, p[2] + 0.055], [p[0] + 0.045, 0.64, p[2] - 0.01]], [0.014, 0.015, 0.015, 0.014], { c: K.lin('#a32018'), mr: [0.2, 0.4] }, { seg: 6 }); } }
  stepBumper(K, 0.5, 0.76, 0.94, 0.575); archFar(K, 0.09);
}
// ==== pickup ====
// הטנדר החשמלי: פס אור עבה במסגרת שחורה שעובר דרך שני פנסים אליפטיים זקופים, פגוש כהה עם פה דק, ידיות חבויות, ארגז מכוסה ופס אור על דלת הארגז
function pick(h) {
  const K = fine(h), { near, lod, S, B, patch, SX, lerp } = K, one = 1, DK = { c: K.lin('#1d2023'), mr: [0, 0.5] }, SATIN = { c: K.lin('#a9afb5'), mr: [0.75, 0.3] }, X7 = (e, y, up = 0) => [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((k) => [k * e, y + up * k * k]);
  // ---- חזית ----
  const cx = 0.735, cy = 0.885, HW = 0.082, HH = 0.158, q = HH - HW, arc = (k, up, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n), r = HW + k; return [cx + Math.cos(a) * r, cy + up * (q + Math.sin(a) * r)]; }); // חצי פנס: מהקצה הפנימי לחיצוני
  const wing = (y, d = 0.3) => (lod === 2 ? [[0.81, y], [0.87, y]] : [[0.8, y], [0.87, y], [null, y, 0.16], [null, y, d]]);
  // פס האור: מסגרת שחורה ומפזר לבן, באמצע ובצד עד הכנף
  K.ruled('gloss', X7(0.67, 0.842), X7(0.67, 0.928), { one, n: [14, 2], off: 0.006, far: 2 }); K.ruled('gloss', wing(0.842), wing(0.928), { n: [8, 2], off: 0.006, far: 2, want: K.n1 });
  K.ruled('drl', X7(0.645, 0.858), X7(0.645, 0.912), { one, n: [14, 1], off: near ? 0.012 : 0.018, far: 2 }); K.ruled('drl', wing(0.858, 0.28), wing(0.912, 0.28), { n: [8, 1], off: near ? 0.012 : 0.018, far: 2, want: K.n1 });
  K.headlamp(arc(0.012, -1), arc(0.012, 1), { lift: 0.016, cover: 0, n: [12, 3], house: { c: K.lin('#0e1012'), mr: [0.3, 0.12] }, eyes: [[[cx, cy + 0.056], 0.038], [[cx, cy - 0.056], 0.038]], glow: 0.42 });
  if (near) { const c = [...arc(-0.004, 1), ...arc(-0.004, -1).reverse()]; c.push(c[0]); K.lip('drl', c, [0.0105, 0.012], { off: 0.022, seg: 5, cap: 0, want: () => K.nF, ref: [0, 0, 1] }); }
  // פגוש כהה עד הקשת, פה דק עם רשת, פנסי ערפל, ווי גרירה ומגן כסוף
  const bl = [[0, 0.3], [0.5, 0.302], [0.75, 0.31], [0.88, 0.325], [null, 0.33, 0.25], [null, 0.33, 0.4]], bh = [[0, 0.605], [0.5, 0.605], [0.75, 0.6], [0.88, 0.585], [null, 0.57, 0.25], [null, 0.56, 0.4]], flat = (P) => (lod === 2 ? P.slice(0, 4).map(([x, y]) => [Math.min(x, 0.85), y]) : P);
  if (!near) K.ruled('#1d2023', flat(bl), flat(bh), { n: [16, 3], off: 0.007, far: 2, want: K.n1 });
  if (near) K.line('#08090a', bh, 0.012, { off: 0.0085, n: 16, want: K.n1 });
  K.mouth(X7(0.52, 0.535), X7(0.52, 0.585), { one, off: 0.01, n: [10, 1], vert: near ? 25 : 0, st: 0.006, rim: 0.008, out: 0.014, rimM: 'gloss', far: 1 });
  K.mouth(X7(0.6, 0.41), X7(0.64, 0.488), { one, off: 0.01, n: [10, 1], slats: 2, st: 0.01, rim: 0.012, out: 0.016, rimM: DK, far: 1 });
  K.ruled('head', [[0.6, 0.545], [0.76, 0.545]], [[0.6, 0.576], [0.75, 0.576]], { n: [3, 1], off: 0.014, far: 1, want: K.n1 });
  K.ruled(near ? SATIN : 'silver', X7(0.56, 0.315), X7(0.63, 0.372), { one, n: [12, 1], off: 0.015, far: 1, want: () => K.nF });
  if (near) for (const s of SX) { const p = K.F(s * 0.52, 0.45); B.detail.cbox(p[0], 0.45, p[2] - 0.012, 0.12, 0.026, 0.03, 0.008, SATIN); }
  K.plateWell('F', 0.519, { m: DK });
  // ---- צד: גוף נקי, קו כתף רך, קפל תחתון, ידיות חבויות ----
  K.fold([[null, 1.05, 0.5], [null, 1.065, 1.4], [null, 1.075, 2.5], [null, 1.08, 3.74]], 0.075, 0.03, { out: 0.011, n: 10 });
  K.fold([[null, 0.56, 1.45], [null, 0.565, 2.4], [null, 0.575, 3.5]], 0.05, 0.09, { out: 0.015, n: 8 });
  K.fold([[null, 1.08, 3.87], [null, 1.08, 4.6], [null, 1.075, 5.15]], 0.075, 0.03, { out: 0.011, n: 8, f0: 9, f1: 5 });
  K.handles(0.2, { w: 0.2, flush: 1 }); K.mirror(1.52, 1.2, { m: 'paint', w: 0.2, h: 0.09, gap: 0.05 });
  if (near) K.ruled('amber', [[null, 0.72, 0.36], [null, 0.76, 0.375]], [[null, 0.72, 0.385], [null, 0.76, 0.4]], { n: [1, 1], off: 0.006, want: K.side });
  // ---- ארגז ואחור ----
  const { xb } = bedKit(K, h, { cover: 1, fz: 0.02, yh: 0.965, wh: 0.14, panel: [0.74, 0.805, 1.025] }), nR = () => K.nR;
  K.ruled('gloss', X7(xb - 0.02, 1.062), X7(xb - 0.02, 1.13), { at: 'R', one, n: [12, 1], off: near ? 0.036 : 0.03, far: 2, want: nR }); K.ruled(near ? 'led' : h.L_TAIL, X7(xb - 0.03, 1.082), X7(xb - 0.03, 1.11), { at: 'R', one, n: [12, 1], off: near ? 0.04 : 0.036, far: 2, uv: near ? 0 : 1, want: nR });
  const tl = (y, a = 0.012, d = near ? 5.12 : 5.2) => [[xb + a, y], [0.935, y], [null, y, 5.3], [null, y, d]];
  K.taillamp(tl(1.03), tl(1.155), { lift: near ? 0.008 : 0, n: [8, 3], led: [[tl(1.096, 0.012, 5.16), 0.028]], rev: [[[xb + 0.024, 1.044], [0.938, 1.044]], [[xb + 0.024, 1.07], [0.938, 1.07]]], amber: [[[null, 1.045, 5.31], [null, 1.045, 5.16]], [[null, 1.07, 5.31], [null, 1.07, 5.16]]] });
  stepBumper(K, 0.4, 0.7, 0.92, 0.5); archFar(K, 0.075);
}
// ==== סוף pickup ====
// ==== טנדר טורבו ====
// סבכה כהה בין פנסי C, פגוש כהה עם מגן כסוף, מדרגת צד, מפרש שחור מאחורי הקבינה, ודלת ארגז עם לוח שקוע שבו הלוגו
function crew(h) {
  const K = fine(h), { near, lod, S, B, patch, SX, lerp, z } = K, one = 1, DK = { c: K.lin('#1d2023'), mr: [0, 0.5] }, SATIN = { c: K.lin('#a9afb5'), mr: [0.75, 0.3] }, GUN = { c: K.lin('#33383e'), mr: [0.6, 0.35] }, nF = () => K.nF, nR = () => K.nR, X7 = (e, y, up = 0) => [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((k) => [k * e, y + up * k * k]), wide = (P) => (lod === 2 ? P.filter((p) => p[0] != null).map(([x, y]) => [Math.min(x, 0.83), y]) : P);
  // ---- חזית ----
  K.mouth(X7(0.6, 0.695), X7(0.635, 0.985), { one, off: 0.006, n: [12, 3], mesh: near ? [3, 11] : 0, mt: 0.007, inset: 0.04, sm: GUN, rim: 0.016, out: 0.018, rimM: 'gloss', want: nF });
  K.ruled(near ? GUN : '#33383e', X7(0.625, 0.815), X7(0.63, 0.87), { one, n: [12, 1], off: near ? 0.022 : 0.02, far: 1, want: nF });
  if (near) { K.lip('gloss', X7(0.625, 0.813), [0.007, 0.014], { one, off: 0.014, seg: 4, want: nF }); K.lip('gloss', X7(0.63, 0.872), [0.007, 0.014], { one, off: 0.014, seg: 4, want: nF }); K.line(SATIN, X7(0.6, 0.843), 0.008, { one, off: 0.024, n: 12, want: nF }); }
  const hx = (y, d) => wide([[0.655, y], [0.76, y], [0.87, y], [null, y, 0.17], [null, y, d]]);
  K.headlamp(hx(0.735, 0.27), hx(0.985, 0.33), { lift: 0.01, cover: 0, n: [14, 3], house: { c: K.lin('#0e1012'), mr: [0.35, 0.12] }, eyes: [[[0.725, 0.865], 0.038], [[0.81, 0.865], 0.032]], glow: 0.42,
    drl: [[[[0.672, 0.963], [0.76, 0.963], [0.865, 0.963], [null, 0.963, 0.17], [null, 0.963, 0.25]], 0.02], [[[0.672, 0.757], [0.76, 0.757], [0.865, 0.757], [null, 0.757, 0.17], [null, 0.757, 0.25]], 0.02], [[[null, 0.757, 0.25], [null, 0.963, 0.25]], 0.02]], amber: [[[0.69, 0.793], [0.84, 0.793]], [[0.69, 0.806], [0.84, 0.806]]] });
  // הפגוש: חלק תחתון כהה שעולה בפינות, פתח ארוך, פנסי ערפל, מגן כסוף ולוחית במסגרת
  const bl = wide([[0, 0.3], [0.5, 0.302], [0.75, 0.31], [0.86, 0.325], [null, 0.33, 0.25], [null, 0.33, 0.44]]), bh = wide([[0, 0.55], [0.5, 0.552], [0.7, 0.6], [0.86, 0.615], [null, 0.61, 0.25], [null, 0.6, 0.42]]);
  K.ruled(near ? DK : '#1d2023', bl, bh, { n: [20, 3], off: 0.014, far: 2, want: K.n1 }); if (near) K.line('#08090a', bh, 0.012, { off: 0.0155, n: 16, want: K.n1 });
  K.mouth(X7(0.55, 0.4), X7(0.6, 0.515), { one, off: 0.018, n: [10, 1], slats: near ? 3 : 0, st: 0.012, sm: GUN, rim: 0.012, out: 0.016, rimM: 'gloss', far: 1, want: nF });
  K.ruled('gloss', [[0.69, 0.475], [0.84, 0.48]], [[0.7, 0.57], [0.85, 0.575]], { n: [3, 2], off: 0.02, far: 1, want: K.n1 }); K.ruled('head', [[0.715, 0.51], [0.825, 0.513]], [[0.718, 0.537], [0.83, 0.54]], { n: [3, 1], off: 0.025, want: K.n1 });
  K.ruled(near ? SATIN : 'silver', X7(0.56, 0.305), [[-0.66, 0.4], ...X7(0.5, 0.372).slice(1, 6), [0.66, 0.4]], { one, n: [14, 2], off: 0.026, far: 1, want: nF });
  K.plateWell('F', 0.561, { m: DK });
  // ---- צד: כתף, פתח בכנף, ידיות ומראות שחורות, מדרגה ----
  K.fold([[null, 1.02, 0.55], [null, 1.035, 1.4], [null, 1.05, 2.5], [null, 1.055, 3.52]], 0.07, 0.025, { out: 0.013, n: 10 });
  K.fold([[null, 1.045, 3.7], [null, 1.045, 4.5], [null, 1.04, 5.15]], 0.07, 0.025, { out: 0.012, n: 8, f0: 9, f1: 5 });
  K.handles(0.155, { w: 0.2, m: 'gloss' }); K.mirror(1.63, 1.185, { m: 'gloss', w: 0.2, h: 0.098, gap: 0.05, seg: 8 });
  if (near) {
    K.ruled('gloss', [[null, 0.84, 1.36], [null, 0.84, 1.41]], [[null, 0.99, 1.33], [null, 0.99, 1.4]], { n: [1, 2], off: 0.006, want: K.side }); for (const y of [0.88, 0.92, 0.96]) K.line(SATIN, [[null, y, 1.35], [null, y, 1.4]], 0.007, { off: 0.011, n: 1, want: K.side });
    const d0 = S.dA + S.ra + 0.06, d1 = S.dB - S.ra - 0.06, X = K.SD((d0 + d1) / 2, 0.42, 1)[0];
    for (const s of SX) { const P = [d0, d0 + 0.12, d1 - 0.12, d1].map((d, i) => [s * (X + (i % 3 ? 0.045 : 0)), 0.325, z(d)]); B.detail.sweep(P, P.map(() => [0.075, 0.026, 4]), { c: K.lin('#17191b'), mr: [0, 0.6] }, { seg: 8, cap0: 'flat', cap1: 'flat' }); patch(B.detail, (u, v) => [s * (X + 0.02 + v * 0.075), 0.352, z(lerp(d0 + 0.2, d1 - 0.2, u))], 1, 1, 0.001, { c: K.lin('#4a4f55'), mr: [0.4, 0.5] }, K.UP); }
  } else K.line('#17191b', [[null, 0.33, S.dA + S.ra + 0.06], [null, 0.33, S.dB - S.ra - 0.06]], 0.05, { off: 0.05, far: 1, n: 2, want: K.side });
  sail({ ...h, paint: K.fixed('#0d0e10') }, 4.2);
  // ---- ארגז ואחור ----
  const { xb, yL, yT } = bedKit(K, h, { yh: 1.098, wh: 0.13, panel: [0.62, 0.738, 1.052] });
  if (near) { const G = gateZ(K, yL, yT - 0.02); patch(B.lights, (u, v) => G((u - 0.5) * 0.56, 0.755 + v * 0.28, 0.024), 6, 3, 0, { c: [1, 1, 1], mr: [0, 0.4], g: 10 }, K.nR, (u, v) => decalUV('turboRear', u, v)); }
  if (near) { // הפנס בשני חלקים שנפגשים בפינה: פנים אחוריות, וצד
    const xa = xb + 0.014, xe = 0.915, b = (y) => [[xa, y], [(xa + xe) / 2, y], [xe, y]], sd = (y, d) => [[null, y, 5.262], [null, y, d]], n = [2, 3];
    K.taillamp(b(0.755), b(1.12), { n, cover: 0, lift: 0.01, led: [[b(1.092), 0.02], [b(0.783), 0.02], [[[xa + 0.012, 0.783], [xa + 0.012, 1.092]], 0.018]], rev: [[[xa + 0.035, 0.87], [xe - 0.012, 0.87]], [[xa + 0.035, 0.915], [xe - 0.012, 0.915]]], amber: [[[xa + 0.035, 0.95], [xe - 0.012, 0.95]], [[xa + 0.035, 0.985], [xe - 0.012, 0.985]]] });
    K.taillamp(sd(0.755, 5.09), sd(1.12, 5.06), { n, cover: 0, glow: 0, lift: 0.004, led: [[sd(1.092, 5.08), 0.02], [sd(0.783, 5.1), 0.02]] });
  } else { const tl = (y) => [[xb + 0.012, y], [0.915, y], [null, y, 5.27], [null, y, 5.18]]; K.taillamp(tl(0.76), tl(1.12), { n: [8, 4] }); }
  stepBumper(K, 0.4, 0.655, 0.8, 0.5); archFar(K, 0.075);
}
// ==== סוף 3.6 ====
export const PICK_A = {
  // חלק ומעוגל־מרובע, שני פנסי "אצטדיון" זקופים ופס אור עבה לכל הרוחב, בלי גריל, פגושים וקשתות כהים, גלגלים בפינות, ארגז קצר ומכוסה
  pickup: {
    d: { L: 5.42, W: 1.98, H: 1.87, wb: 3.32, of: 0.88, hood: 1.2, ws: 0.82, roof: 1.58, rw: 0.15, nose: 1.1, belt: 1.2, tail: 1.23, gc: 0.27, wd: 0.82, floor: 0.88 },
    ds: { tumble: 0.13, rim: 'a_pickup', feat: ['tonneau', 'cladding', 'pano'], noHead: 1, noTail: 1, noPipe: 1, ownMirror: 1, mir: 0, own: { flange: 1, handle: 1, seams: 1, back: 1 } },
    nu: {
      top: [[0, 1.04], [0.05, 1.095], [0.2, 1.155], [0.6, 1.225], [1.2, 1.28, 1], [1.6, 1.6], [2.02, 1.82], [2.45, 1.87], [3.25, 1.862], [3.6, 1.83, 1], [3.75, 1.27, 1], [5.42, 1.25]],
      sh: [[0, 1.02], [0.3, 1.13], [1.2, 1.18], [3.7, 1.195], [5.42, 1.19]],
      fr: [[0.27, 0.1], [0.38, 0.015], [0.5, 0], [0.85, 0.012], [1.02, 0.035], [1.1, 0.1]],
      rr: [[0.4, 0.08], [0.48, 0.01], [0.58, 0], [0.7, 0.012, 1], [0.715, 0.07, 1], [1.21, 0.085]],
      gap: [3.79, 3.838, 1.17], smooth: 1, sq: 1, fit: 1, hoodCut: 0.06, crease: 0.45, bump: [0.33, 0.445], clad: 0.075, gap1: 0.075, gap2: 0.09,
      zf: 0.4, pf: 3.1, zr: 0.12, pr: 5, st: [5.26, 5.3], st1: 0, rE: 0.1, rake: 0.03, liftF: 0.05, liftR: 0.05, tuck: 0.05, waist: 0.02, rC: 0.09, bow: 0.12, sill: 0.15,
      side: { lo: [0.24, 0.24], hi: [0.84, 0.84], a: 0.014, haunch: 0 },
    },
    lamp: { hf: 0.93, tf: 0.96, pr: 0.5 },
    face: { logo: 0, plate: 0.3 },
    back: { rib: 'none', seam: false }, boot: { gate: 1, y: 0.49, w: 0.38 },
    draw: pick,
  },
  // קבינה קדימה, מכסה קצר ושמשה שטוחה, מפרש שיורד מהגג אל הארגז, שתי דלתות וארגז ארוך. לוח סבכה כהה בין פסי אור דקים, פנסים בשקעים זקופים ופגוש עבודה
  workpickup: {
    d: { L: 5.68, W: 1.94, H: 1.82, wb: 3.33, of: 0.94, hood: 1.05, ws: 0.92, roof: 1.05, rw: 0.12, nose: 1.08, belt: 1.16, tail: 1.18, gc: 0.23, wd: 0.82, floor: 0.77 },
    doors: [[3.06, 4.36, 0.46, 1.7]],
    ds: { doors: 2, tumble: 0.13, rim: 'a_work', feat: ['bed', 'cladding'], noHead: 1, noTail: 1, noPipe: 1, ownMirror: 1, mir: 0, own: { flange: 1, handle: 1, seams: 1, back: 1 } },
    nu: {
      top: [[0, 1.03], [0.05, 1.08], [0.2, 1.13], [0.55, 1.188], [1.05, 1.235, 1], [1.5, 1.54], [1.97, 1.765], [2.35, 1.82], [3.02, 1.79, 1], [3.14, 1.25, 1], [5.68, 1.235]],
      sh: [[0, 1.01], [0.2, 1.09], [1.05, 1.145], [3.0, 1.185], [4.2, 1.19], [5.68, 1.18]],
      fr: [[0.23, 0.08], [0.34, 0.01], [0.46, 0], [0.85, 0.014], [1.0, 0.03], [1.08, 0.1]],
      rr: [[0.36, 0.08], [0.44, 0.01], [0.52, 0], [0.68, 0.012, 1], [0.695, 0.07, 1], [1.18, 0.085]],
      gap: [3.18, 3.225, 1.12], smooth: 1, sq: 1, gap2: 0.09, gap1: 0.075, less: [0, 2, 0], fit: 1, hoodCut: 0.06, crease: 0.5, bump: [0.35, 0.455], clad: 0.09, archN: 2.6,
      zf: 0.4, pf: 3.2, zr: 0.13, pr: 4.5, rake: 0.03, liftF: 0.05, liftR: 0.06, tuck: 0.055, waist: 0.035, rC: 0.08, bow: 0.13, sill: 0.17,
      side: { lo: [0.26, 0.3], hi: [0.78, 0.82], a: 0.022, haunch: 0.02 },
    },
    lamp: { hf: 0.92, tf: 0.98, pr: 0.47 },
    face: { logo: 0, plate: 0.47 },
    back: { rib: 'none', seam: false }, boot: { gate: 1, y: 0.47, w: 0.38 },
    draw: work,
  },
  // גבוה, כנפיים מרובעות, גריל טרפז עם שפה, פתח אוויר במכסה, פנסי C מרובעים, קשת גלגול ופנסי עבודה
  offpickup: {
    d: { L: 5.3, W: 2.03, H: 1.97, wb: 3.26, of: 0.93, hood: 1.42, ws: 0.58, roof: 1.42, rw: 0.08, nose: 1.2, belt: 1.33, tail: 1.32, gc: 0.33, wd: 0.88, floor: 0.85 },
    ds: { tumble: 0.12, rim: 'a_off', feat: ['bed', 'cladding', 'rollbar'], noTail: 1, noPipe: 1, ownMirror: 1, mir: 0, own: { flange: 1, handle: 1, seams: 1, back: 1 } },
    nu: {
      top: [[0, 1.14], [0.1, 1.205], [0.3, 1.275], [0.6, 1.33], [1.42, 1.385, 1], [1.7, 1.69], [2.0, 1.9], [2.3, 1.965], [3.1, 1.955], [3.42, 1.92, 1], [3.5, 1.38, 1], [5.3, 1.37]],
      sh: [[0, 1.13], [0.25, 1.25], [1.4, 1.3], [3.5, 1.32], [5.3, 1.3]],
      fr: [[0.33, 0.14], [0.5, 0.02], [0.62, 0], [0.76, 0.01, 1], [0.78, 0.045, 1], [1.12, 0.06], [1.2, 0.12]],
      rr: [[0.5, 0.1], [0.57, 0.01], [0.66, 0], [0.76, 0.01, 1], [0.775, 0.09, 1], [1.31, 0.1]],
      gap: [3.535, 3.585, 1.28], archN: 3.6,
      zf: 0.36, pf: 3.4, zr: 0.12, pr: 5, rake: 0.02, liftF: 0.12, liftR: 0.1, tuck: 0.045, waist: 0.055, rC: 0.07, bow: 0.09, ridge: 0.4, fit: 1, sill: 0.15, clad: 0.1, crease: 0.6, cladOut: 0.036, less: [3, 2, 0], gap2: 0.1, bump: [0, 0.445],
      side: { lo: [0.34, 0.34], hi: [0.78, 0.78], a: 0.03, haunch: 0.04 },
    },
    lamp: { hT: [[0, 1], [1, 1]], hB: [[0, 0], [1, 0]], hh: 0.2, hx0: 0.29, hx1: 0.46, hf: 0.93, tT: [[0, 1], [1, 1]], tB: [[0, 0], [1, 0]], th: 0.36, tx0: 0.385, tx1: 0.455, tf: 0.96, pr: 0.575 },
    tl: 'vert',
    face: {
      g: { w: 0.255, y: [0.42, 0.93], pts: [[0, 1.12], [0.55, 1], [1, 0.9]], frame: 'gloss', fw: 0.035, fill: 'bars', rib: 'frame', n: 4, t: 0.012, logo: 0 },
      low: { y: [0.12, 0.3], w: [0.24, 0.28], n: 0 }, skid: 1, duct: { c: [[0.33, 0.2], [0.44, 0.22], [0.33, 0.42], [0.45, 0.44]], fog: 1 }, plate: 0.33,
    },
    front: clamp(0.299, 0.41, 0.735, 0.905, 0.014, 0.026, 0),
    back: { rib: 'none', seam: false },
    boot: { gate: 1, y: 0.47, w: 0.368 },
    draw: off,
  },
  // קטן, נמוך ומרובע: מכסה גבוה ושטוח, קבינה זקופה, סבכת חלת דבש, פנסים בצורת ר', פגושים וקשתות כהים, ארגז קצר
  minipickup: {
    d: { L: 5.1, W: 1.86, H: 1.75, wb: 3.1, of: 0.86, hood: 1.2, ws: 0.58, roof: 1.49, rw: 0.1, nose: 1.09, belt: 1.13, tail: 1.17, gc: 0.22, wd: 0.76, floor: 0.73 },
    ds: { tumble: 0.1, rim: 'a_mini', feat: ['bed', 'cladding'], noHead: 1, noTail: 1, noThird: 0, ownMirror: 1, mir: 0, own: { flange: 1, handle: 1, seams: 1, back: 1 } },
    nu: {
      top: [[0, 1.04], [0.05, 1.09], [0.2, 1.135], [0.6, 1.175], [1.2, 1.205, 1], [1.48, 1.5], [1.78, 1.705], [2.1, 1.748], [2.7, 1.75], [3.27, 1.727, 1], [3.37, 1.2, 1], [3.47, 1.205], [5.1, 1.205]],
      sh: [[0, 1.02], [0.2, 1.1], [1.2, 1.125], [3.395, 1.135, 1], [3.445, 1.16, 1], [5.1, 1.16]],
      fr: [[0.22, 0.07], [0.32, 0.012], [0.46, 0], [0.8, 0.012], [1.0, 0.03], [1.09, 0.11]],
      rr: [[0.34, 0.07], [0.42, 0.01], [0.5, 0], [0.66, 0.01, 1], [0.675, 0.06, 1], [1.17, 0.07]],
      gap: [3.4, 3.44, 1.1], smooth: 1, sq: 1, gap2: 0.08, fit: 1, hoodCut: 0.05, crease: 0.5, bump: [0.3, 0.445], clad: 0.075,
      zf: 0.34, pf: 3.4, zr: 0.12, pr: 5, rake: 0.01, liftF: 0.04, liftR: 0.05, tuck: 0.045, waist: 0.03, rC: 0.07, bow: 0.1, sill: 0.13,
      side: { lo: [0.26, 0.26], hi: [0.82, 0.82], a: 0.016, haunch: 0 },
    },
    lamp: { hf: 0.92, tf: 0.97, pr: 0.43 },
    face: { logo: 0, plate: 0.445 },
    back: { rib: 'none', seam: false }, boot: { gate: 1, y: 0.45, w: 0.38 },
    draw: mini,
  },
  // פנסי C גדולים בפינות, גריל עם פס אופקי עבה, כתפיים רחבות, קבינה כפולה
  turbo_pickup: {
    d: { L: 5.38, W: 1.94, H: 1.82, wb: 3.27, of: 0.9, hood: 1.33, ws: 0.66, roof: 1.45, rw: 0.12, nose: 1.09, belt: 1.2, tail: 1.17, gc: 0.25, wd: 0.8, floor: 0.7 },
    ds: { doors: 4, bands: [[0.15, 0.45, '#15171b', 0.25], [1.07, 1.17, '#15171b'], [1.03, 1.05, '#f1f1ee']], tumble: 0.13, rim: 'a_turbo', feat: ['bed', 'rails', 'cladding'], noHead: 1, noTail: 1, noPipe: 1, ownMirror: 1, mir: 0, own: { flange: 1, handle: 1, seams: 1, back: 1 } },
    nu: {
      top: [[0, 1.01], [0.08, 1.06], [0.25, 1.12], [0.55, 1.19], [1.33, 1.265, 1], [1.65, 1.56], [1.99, 1.765], [2.35, 1.82], [3.1, 1.81], [3.44, 1.775, 1], [3.56, 1.25, 1], [3.67, 1.21], [5.38, 1.2]],
      sh: [[0, 1.0], [0.25, 1.1], [1.3, 1.16], [3.595, 1.19, 1], [3.65, 1.14, 1], [5.38, 1.14]],
      fr: [[0.25, 0.12], [0.38, 0.015], [0.5, 0], [0.62, 0.012], [1.0, 0.04], [1.09, 0.1]],
      rr: [[0.4, 0.08], [0.47, 0.01], [0.56, 0], [0.66, 0.012, 1], [0.675, 0.08, 1], [1.16, 0.09]],
      gap: [3.6, 3.645, 1.11], smooth: 1, sq: 1, fit: 1, hoodCut: 0.06, crease: 0.45, clad: 0.075, less: [22, 0, 0], gap1: 0.075, gap2: 0.09, st: [5.22, 5.26], st1: 0,
      zf: 0.4, pf: 3.1, zr: 0.13, pr: 5, rake: 0.03, liftF: 0.06, liftR: 0.07, tuck: 0.06, waist: 0.045, rC: 0.08, bow: 0.11, ridge: 0.34, archN: 2.5,
      side: { lo: [0.28, 0.28], hi: [0.76, 0.78], a: 0.026, haunch: 0.03 },
    },
    lamp: { hf: 0.93, tf: 0.965, pr: 0.5 },
    face: { logo: 0, plate: 0.37 },
    back: { rib: 'none', seam: false },
    boot: { gate: 1, y: 0.46, w: 0.362 },
    draw: crew,
  },
};

// המפרש: עמוד אחורי משופע מהגג אל שפת הארגז (עד d1), בעובי אמיתי, ומילוי כהה בינו לבין דופן הקבינה
function sail({ S, B, lod, paint, fixed, z, lerp }, d1) {
  if (lod > 1) { // רחוק: משולש אחד לכל צד (משני הכיוונים)
    const a = S.section(S.k2).pts[15], e = S.section(d1).pts[15], y = e[1] - 0.02;
    for (const s of [1, -1]) { const p = [s * e[0], y, z(S.k3)], q = [s * e[0], y, z(d1)], t = [s * a[0], a[1] + 0.02, z(S.k2)]; B.shell.tri(p, q, t, paint); B.shell.tri(q, p, t, paint); }
    return;
  }
  const c = S.section(S.k2).pts[15], g = S.gap[1], n = lod ? 2 : 5, w = 0.055, P = [], ink = fixed('#0b0c0e');
  for (let k = 0; k <= n; k++) {
    const u = k / n, db = lerp(g, d1, u), dt = lerp(S.k2 + 0.035, d1, u), e = S.section(db).pts[15], yb = e[1] - 0.02, q = 1 - Math.pow(1 - u, 1.2);
    P.push([[e[0] + 0.002, yb, z(db)], [lerp(c[0] + 0.004, e[0], q), lerp(c[1] + 0.03, yb, q), z(dt)]]);
  }
  for (const s of [1, -1]) {
    const v = (p, t) => [s * (p[0] - t), p[1], p[2]], Q = (a, b, e, f, m = paint) => (s > 0 ? B.shell.quad(a, b, e, f, m) : B.shell.quad(b, a, f, e, m));
    for (let k = 0; k < n; k++) { const [a, A] = P[k], [b, D] = P[k + 1]; Q(v(b, 0), v(a, 0), v(A, 0), v(D, 0)); Q(v(a, w), v(b, w), v(D, w), v(A, w)); Q(v(D, 0), v(A, 0), v(A, w), v(D, w)); }
    const [a, A] = P[0], k = S.section(S.k3).pts[15], i = [k[0], k[1] - 0.02, z(S.k3 - 0.03)], I = [c[0], c[1] + 0.02, z(S.k2 - 0.01)], a1 = [a[0], a[1], a[2] + 0.02], A1 = [A[0], A[1] - 0.02, A[2] + 0.02];
    Q(v(a1, 0.02), v(i, 0.02), v(I, 0.02), v(A1, 0.02), ink); Q(v(i, 0.05), v(a1, 0.05), v(A1, 0.05), v(I, 0.05), ink);
  }
}
// קשת הגלגול ופס הפנסים מרחוק (מקרוב — trim.js · rollbar), כדי שהצללית לא תשתנה בין הרמות
function hoop({ S, B, lod, fixed, z, info }) {
  if (!lod) return;
  const d = S.bed0 + 0.16, e = S.section(d).pts[18], x = e[0] - 0.08, y = info.d.H - 0.02, k = fixed('#121315');
  for (const s of [1, -1]) B.shell.box(s * x, (e[1] + y) / 2, z(d), 0.07, y - e[1], 0.07, k);
  B.shell.box(0, y + 0.04, z(d), x * 2 + 0.07, 0.13, 0.08, k);
}
// פתח אוויר מורם במכסה המנוע: פח בצבע הרכב ופה שחור מלפנים
function scoop({ S, B, T, lod, paint, patch, fixed, lerp, UP, FW }, d0, d1, x, hgt) {
  if (lod > 1) return;
  const at = (u, v) => { const X = lerp(-x, x, u), d = lerp(d0, d1, v), p = T(d, X), e = Math.min(1, (0.5 - Math.abs(u - 0.5)) * 5); return [p[0], p[1] + 0.004 + hgt * e * (1 - v * v), p[2]]; };
  patch(B.shell, at, lod ? 5 : 10, lod ? 1 : 3, 0, paint, UP);
  patch(B.shell, (u, v) => { const p = at(lerp(0.08, 0.92, u), 0), g = T(d0, p[0]); return [p[0], lerp(g[1] - 0.01, p[1], v), p[2] + 0.004]; }, lod ? 5 : 8, 1, 0, fixed('#08090a'), FW);
}

// חישוקים: אותם שדות כמו ST ב-mesh_wheel.js, FIN — הגימורים שם. השם: a_<דגם>
export const PICK_RIMS = (FIN) => ({
  a_pickup: { dark: 0.4, ar: 0.66, lip: 0.8, tyre: 'road', sp: { n: 5, kind: 'y', wH: 0.17, wL: 0.1, gap: 0.24, dep: 0.17, th: 0.042, bw: 0.016, bd: 0.008, st: 1, pw: 1.2 }, face: FIN.gun, side: FIN.black, bev: FIN.mach, lipF: FIN.mach, cap: FIN.black, ring: FIN.gun, disc: 0.82, lugs: 5, hub: 0.32 },
  a_work: { dark: 0.4, ar: 0.66, lip: 0.8, tyre: 'road', sp: { n: 6, kind: 'y', wH: 0.15, wL: 0.1, gap: 0.2, dep: 0.16, th: 0.045, bw: 0.012, bd: 0.008, st: 1, pw: 1.1 }, face: FIN.gunD, side: FIN.black, bev: FIN.gun, lipF: FIN.gun, cap: FIN.black, ring: FIN.gun, disc: 0.8, lugs: 6, hub: 0.36 },
  a_off: { ar: 0.55, lip: 0.7, tyre: 'at', sp: { n: 6, kind: 'y', wH: 0.15, wL: 0.09, gap: 0.16, dep: 0.12, th: 0.045, st: 1, pw: 1 }, face: FIN.black, side: FIN.black, lipF: FIN.gun, cap: FIN.black, ring: FIN.gun, disc: 0.78, lugs: 6, hub: 0.42 },
  a_mini: { dark: 0.4, ar: 0.7, lip: 0.82, tyre: 'road', sp: { n: 5, kind: 'twin', wH: 0.08, wL: 0.1, gap: 0.2, dep: 0.2, th: 0.04, bw: 0.014, bd: 0.008, st: 1, pw: 1.2 }, face: FIN.gunD, side: FIN.black, bev: FIN.mach, lipF: FIN.gun, cap: FIN.black, ring: FIN.gunD, disc: 0.8, lugs: 5, hub: 0.36 },
  a_turbo: { ar: 0.64, lip: 0.78, tyre: 'road', sp: { n: 6, kind: 'single', wH: 0.13, wL: 0.24, dep: 0.16, th: 0.04, st: 1, pw: 1.2 }, face: FIN.gun, side: FIN.black, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.8, lugs: 6, hub: 0.36 },
});
