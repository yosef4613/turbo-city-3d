// חלקים משותפים לארבע קומות המשרדים (off_hq.js, off_sq.js): עמדות עבודה, מסכים עם ציור, מכונות שעובדות, קיר ירוק, לוח דיירים ועוד.
// הכול על הערכה (kit_furn / kit_signs) — בלי חומרים חדשים. מקום — כמו בערכה: [x, z, yaw] או K.wall(...). העובד יושב בצד ‎+z המקומי ומביט לכיוון yaw.
import { m } from './kit_mat.js';

export const PI = Math.PI;
export const FT = 'Rubik, Assistant, Heebo, "Arial Hebrew", Arial, sans-serif';
export const WHITE = m('flat', '#f5f4ef'), OFFW = m('flat', '#e9e5da'), DARK = m('flat', '#23282e'), BLACK = m('flat', '#111417', { gloss: 0.4 }), STEEL = m('metal', '#c3cad0', { gloss: 0.7 }), CHROME = m('metal', '#e4e9ec', { gloss: 0.9 }), IRON = m('metal', '#3b4249', { gloss: 0.4 }),
  BRASS = m('metal', '#cfa04a', { gloss: 0.9 }), BRASSD = m('metal', '#9a7230', { gloss: 0.7 }), OAK = m('veneer', '#c19a68'), WALNUT = m('veneer', '#6b452b', { gloss: 0.3 }), MAHOG = m('veneer', '#5a2f20', { gloss: 0.4 }), PAPER = m('flat', '#fbfaf5'), WARMG = m('flat', '#ffdf9e', { glow: 1 }), COOLG = m('flat', '#dff0ff', { glow: 1 }), KEYS = m('keys', '#c9ced3');
const LEAF = [m('flat', '#3f7a3c'), m('flat', '#569447'), m('flat', '#2f6635'), m('flat', '#7fae4e')];

export const pos = (p) => (Array.isArray(p) ? { x: p[0], z: p[1], yaw: p[2] || 0 } : p);
/** נקודה במרחב של רהיט → הקומה */
export const loc = (p0, lx, lz, dy = 0) => { const p = pos(p0), c = Math.cos(p.yaw), s = Math.sin(p.yaw); return { x: p.x + lx * c - lz * s, z: p.z + lx * s + lz * c, yaw: p.yaw + dy }; };
/** היכן יושב מי שעובד בשולחן (מתאים ל-station / K.desk) */
export const seatAt = (p, d = 0.78, o = {}) => { const q = loc(p, o.x || 0, d / 2 + 0.36); return { x: q.x, z: q.z, yaw: q.yaw, sit: true, ...(o.h ? { seatH: o.h } : {}) }; };

// ---------- גאומטריה ----------
/** תיבה בכיוון חופשי: מרכז c, צירים X, Y, Z (יחידה, ימניים), מידות w h d; top — חומר לצד ‎+Y */
export function obox(g, c, X, Y, Z, w, h, d, mt, top = mt) {
  const f = (n, sn, p, hp, q, hq, mat) => { const P = (a, b) => [0, 1, 2].map((i) => c[i] + n[i] * sn + p[i] * a * hp + q[i] * b * hq), N = n.map((v) => v * Math.sign(sn)); g.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), N, mat, [[0, 0], [hp * 2, 0], [hp * 2, hq * 2], [0, hq * 2]]); };
  const a = w / 2, b = h / 2, e = d / 2;
  f(X, a, Y, b, Z, e, mt); f(X, -a, Z, e, Y, b, mt); f(Y, b, Z, e, X, a, top); f(Y, -b, X, a, Z, e, mt); f(Z, e, X, a, Y, b, mt); f(Z, -e, Y, b, X, a, mt);
}
/** לוח משופע (שולחן שרטוט): הקצה הרחוק מהיושב (‎-z) גבוה. מחזיר ציור מלבן על הלוח: (u, v, w, d, חומר) — u ימינה, v לעבר היושב */
export function slope(g, y, z, w, d, t, a, top, side) {
  const X = [1, 0, 0], N = [0, Math.cos(a), Math.sin(a)], V = [0, -Math.sin(a), Math.cos(a)], c = [0, y, z]; obox(g, c, X, N, V, w, t, d, side, top);
  return (u, v, w2, d2, mt, up = 0.003) => { const P = (i, j) => [u + i * w2 / 2, c[1] + N[1] * (t / 2 + up) + V[1] * (v + j * d2 / 2), c[2] + N[2] * (t / 2 + up) + V[2] * (v + j * d2 / 2)]; g.quad(P(-1, 1), P(1, 1), P(1, -1), P(-1, -1), N, mt, [[0, 0], [w2, 0], [w2, d2], [0, d2]]); };
}
/** מנסרה: מצולע [[x, z]…] מגובה y, גובה h */
export function prism(g, P, y, h, mt, top = mt, open = false) {
  let ar = 0; const n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; ar += a[0] * b[1] - b[0] * a[1]; } const s = ar > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = dz / L * s, nz = -dx / L * s; const [l, r] = dx * nz - dz * nx > 0 ? [a, b] : [b, a]; g.quad([l[0], y, l[1]], [r[0], y, r[1]], [r[0], y + h, r[1]], [l[0], y + h, l[1]], [nx, 0, nz], mt, [[0, y], [L, y], [L, y + h], [0, y + h]], [0.8, 0.8, 1, 1]); }
  if (open) return; const v = P.map((q) => g.v(q[0], y + h, q[1], 0, 1, 0, q[0], q[1], top, 1, 1)); for (let i = 1; i < n - 1; i++) { if (s < 0) g.tri(v[0], v[i], v[i + 1]); else g.tri(v[0], v[i + 1], v[i]); }
}

// ---------- קירות ----------
/** שלט על קיר: side, u — מ' מהפינה, y — תחתית */
export const onWall = (K, side, u, y, w, h, o = {}) => { const p = K.wall(side, u, o.out ?? 0.012); K.sign({ x: p.x, z: p.z, yaw: p.yaw, y, w, h, ...o }); return p; };
/** ציור ממוסגר (מסגרת דקה, ציור מהאטלס) */
export function framed(K, side, u, y, w, h, o = {}) { const p = K.wall(side, u, 0.025); K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => { g.box(0, y - 0.035, 0, w + 0.07, h + 0.07, 0.04, o.frame || BLACK, { bottom: true, ao: 1 }); if (o.mat) g.plane(0, y - 0.01, -0.0215, w + 0.02, h + 0.02, PAPER); }); const f = loc(p, 0, -0.027), k = o.mat ? 0.12 : 0; K.sign({ x: f.x, z: f.z, yaw: p.yaw, y: y + h * k / 2, w: w * (1 - k), h: h * (1 - k), px: o.px || 256, key: o.key, draw: o.draw, text: o.text, bg: o.bg, fg: o.fg }); return p; }
/** חיפוי פנלים חלקים (עץ / אבן) על קטע קיר: לוחות עם רווח צל דק ביניהם */
export function panels(K, side, a, b, mt, o = {}) { const n = o.n || Math.max(1, Math.round((b - a) / (o.step || 1.1))), y0 = o.y0 ?? 0.11, y1 = o.y1 ?? K.R.h, c = (a + b) / 2, p = K.wall(side, c, 0.012), w = b - a; K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => { g.plane(0, y0, -0.006, w, y1 - y0, o.gap || DARK, { ao: 1 }); for (let i = 0; i < n; i++) g.box(-w / 2 + (w * (i + 0.5)) / n, y0 + 0.01, -0.016, w / n - 0.018, y1 - y0 - 0.02, 0.022, mt, { ao: 1, bottom: true }); if (o.rail) g.box(0, y1, -0.03, w, 0.05, 0.07, o.rail, { ao: 1, bottom: true }); }); }
/** קיר ירוק חי: מסגרת, מצע עלים, וצמחים בולטים; פס אור מלמעלה */
export function greenWall(K, side, u, w, h = 2.6, y0 = 0.35, seed = 1) {
  const p = K.wall(side, u, 0.07); K.put([p.x, p.z, p.yaw], w, 0.3, 1, (g) => {
    g.box(0, y0, 0.03, w, h, 0.07, m('leaf', '#4a8a42'), { ao: 1, bottom: true }); g.box(0, 0, -0.03, w + 0.08, y0 - 0.02, 0.3, DARK, { bev: 0.02 }); for (const s of [-1, 1]) g.box(s * (w / 2 + 0.03), y0, 0.01, 0.06, h + 0.06, 0.16, WALNUT, { ao: 1 }); g.box(0, y0 + h, 0, w + 0.12, 0.07, 0.24, WALNUT, { ao: 1, bottom: true }); g.box(0, y0 + h - 0.012, -0.08, w - 0.1, 0.012, 0.03, WARMG, { bottom: true });
    const n = Math.round(w * h * 13); for (let i = 0; i < n; i++) { const a = (i * 0.618034 + seed * 0.37) % 1, b = (i * 0.754877 + seed * 0.21) % 1, x = (a - 0.5) * (w - 0.24), y = y0 + 0.08 + b * (h - 0.24), r = 0.09 + ((i * 7) % 5) * 0.022, t = ((i * 13) % 9 - 4) * 0.16, mt = LEAF[Math.floor((Math.abs(Math.sin(i * 12.9898 + seed) * 43758.5) % 1) * 4)], q = (dx, up) => { const X = [x + dx * r * 0.5, y + 0.03, -0.01], T = [x + dx * r * 1.5 + t * 0.05, y + up * r, -0.11 - (i % 3) * 0.03]; const N = [0, 0.45, -0.89]; g.quad([X[0] + r * 0.42, X[1], X[2]], [X[0] - r * 0.42, X[1], X[2]], [T[0] - r * 0.12, T[1], T[2]], [T[0] + r * 0.12, T[1], T[2]], N, mt, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], [0.6, 0.6, 1, 1], 0.9 + ((i * 5) % 4) * 0.08); }; q(-1, 1.1); q(1, 0.9); q(0, 1.7); }
  });
}
/** שטיח אריג עם שוליים */
export function bordered(K, x, z, w, d, color, edge, b = 0.12) { K.rug(x, z, w, d, { tex: 'carpet', color: edge }); K.put([x, z, 0], 0, 0, 0, (g) => { const c = m('carpet', color), e = m('flat', edge); g.flat(-w / 2 + b, -d / 2 + b, w / 2 - b, d / 2 - b, 0.017, c, true); for (const [a0, b0, a1, b1] of [[-w / 2 + b * 2, -d / 2 + b * 2, w / 2 - b * 2, -d / 2 + b * 2.3], [-w / 2 + b * 2, d / 2 - b * 2.3, w / 2 - b * 2, d / 2 - b * 2], [-w / 2 + b * 2, -d / 2 + b * 2, -w / 2 + b * 2.3, d / 2 - b * 2], [w / 2 - b * 2.3, -d / 2 + b * 2, w / 2 - b * 2, d / 2 - b * 2]]) g.flat(a0, b0, a1, b1, 0.021, e, true); }); }
/** ארון ספרים מלא לאורך קיר */
export const bookcase = (K, side, u, w, h, o = {}) => K.shelf(K.wall(side, u, (o.d || 0.36) / 2), { w, h, d: o.d || 0.36, kind: o.kind || 'books', n: o.n, color: o.color || '#5b3a26', gaps: o.gaps, fill: o.fill });

// ---------- עמדות עבודה ----------
/** מסך מחשב עם ציור מהאטלס, פונה אל היושב: מקום השולחן, x מקומי, y — פני השולחן */
export function monitor(K, p, lx, y, lz, w, h, key, draw) { K.put(p, 0, 0, 0, (g) => { g.box(lx, y, lz - 0.05, 0.22, 0.014, 0.16, IRON); g.box(lx, y + 0.01, lz - 0.09, 0.04, 0.2, 0.03, IRON); g.box(lx, y + 0.14, lz - 0.055, w + 0.03, h + 0.03, 0.03, BLACK, { bottom: true, ao: 1 }); }); const f = loc(p, lx, lz - 0.036, PI); K.sign({ x: f.x, z: f.z, yaw: f.yaw, y: y + 0.155, w, h, key, draw, px: 256, glow: 1 }); }
/** עמדה מודרנית: משטח דק על רגלי פלדה, מסכים מצוירים, מקלדת, ניירת, מנורה, כיסא. מחזיר worker, visitor */
export function station(K, p, o = {}) {
  const w = o.w || 1.6, d = o.d || 0.78, y = 0.74, top = o.top || OAK, leg = o.leg || IRON, n = o.mons ?? 1, k = o.i || 0;
  const r = K.put(p, w, d, 0.76, (g) => {
    g.box(0, y - 0.035, 0, w, 0.035, d, top, { bev: 0.01, bottom: true }); for (const s of [-1, 1]) { g.box(s * (w / 2 - 0.06), 0, 0, 0.05, 0.03, d - 0.08, leg); for (const z of [-1, 1]) g.box(s * (w / 2 - 0.06), 0.03, z * (d / 2 - 0.08), 0.05, y - 0.065, 0.05, leg, { noTop: true }); } g.box(0, y - 0.09, -d / 2 + 0.1, w - 0.16, 0.05, 0.03, leg);
    if (o.ped !== false) { g.box(w / 2 - 0.34, 0.05, 0.04, 0.38, 0.55, d - 0.2, o.pedM || WHITE, { back: m('drawers', o.pedC || '#eef0ee', { scale: 0.5 }) }); }
    if (n) { g.box(-0.02, y, 0.17, 0.42, 0.016, 0.14, DARK, { top: KEYS }); g.box(0.3, y, 0.17, 0.06, 0.022, 0.1, DARK); }
    if (o.papers !== false) { g.box(-w / 2 + 0.24, y, 0.08, 0.22, 0.012 + (k % 3) * 0.02, 0.3, PAPER); g.box(-w / 2 + 0.27, y + 0.012 + (k % 3) * 0.02, 0.06, 0.21, 0.008, 0.29, m('flat', ['#e7d9a8', '#cfe0ea', '#f2ede0'][k % 3])); g.cyl(w / 2 - 0.2, y, 0.02 + (k % 2) * 0.12, 0.036, 0.042, 0.09, m('flat', ['#c8553d', '#2f6f86', '#e0b23f', '#f1efe8'][k % 4], { gloss: 0.5 }), 9); g.cyl(w / 2 - 0.12, y, -0.22, 0.035, 0.035, 0.1, DARK, 8); for (let i = 0; i < 3; i++) g.rod([w / 2 - 0.12, y + 0.06, -0.22], [w / 2 - 0.14 + i * 0.025, y + 0.17, -0.24 + i * 0.02], 0.005, m('flat', ['#c8372d', '#2f6fae', '#e0b23f'][i]), 4); }
    if (o.lamp) { const lx = -w / 2 + 0.14, lm = o.lampM || IRON; g.cyl(lx, y, -0.2, 0.075, 0.075, 0.018, lm, 10); g.rod([lx, y + 0.01, -0.2], [lx - 0.02, y + 0.3, -0.28], 0.009, lm, 5); g.rod([lx - 0.02, y + 0.3, -0.28], [lx + 0.2, y + 0.42, -0.08], 0.009, lm, 5); g.cyl(lx + 0.2, y + 0.36, -0.08, 0.075, 0.03, 0.08, lm, 10); g.cyl(lx + 0.2, y + 0.357, -0.08, 0.066, 0.066, 0.006, WARMG, 10, { bottom: true }); }
    if (o.screen) { g.box(0, y, -d / 2 + 0.02, w, 0.42, 0.03, o.screen, { ao: 1 }); }
  });
  for (let i = 0; i < n; i++) monitor(K, p, n === 1 ? 0 : (i ? 0.31 : -0.31), y, -0.1, n === 1 ? 0.62 : 0.56, n === 1 ? 0.36 : 0.33, (o.key || 'cad') + (k + i) % (o.keys || 4), o.draw ? o.draw(k + i) : null);
  if (o.chair !== null) K.chair(loc(p, 0, d / 2 + 0.36), { kind: 'office', color: o.chair || '#2b323b', tex: o.chairTex }); r.worker = seatAt(p, d); r.visitor = loc(p, 0, -(d / 2 + 0.5), PI); return r;
}
/** ערמת ניירות / עיתונים קטנה */
export function stack(g, x, y, z, w, d, h, mt = PAPER) { const n = Math.max(1, Math.round(h / 0.045)); for (let i = 0; i < n; i++) g.box(x + ((i * 7) % 5 - 2) * 0.006, y + (h * i) / n, z + ((i * 11) % 5 - 2) * 0.006, w, h / n - 0.003, d, mt, { ao: 1 }); }
/** מדפסת משרדית: הדף יוצא מהמגש הקדמי. הפעולה: copierRun(R, id) */
export function copier(K, p, id, o = {}) { const r = K.put(p, 0.72, 0.62, 1.12, (g) => { const c = m('flat', o.color || '#e8eaea'); g.box(0, 0.05, 0, 0.7, 0.62, 0.6, c, { bev: 0.015, front: m('drawers', '#dfe3e4', { scale: 0.62 }) }); g.box(0, 0, 0.02, 0.64, 0.05, 0.5, DARK); g.box(-0.1, 0.67, 0.12, 0.5, 0.2, 0.36, DARK); g.box(0, 0.87, 0, 0.7, 0.17, 0.6, c, { bev: 0.02, bottom: true }); g.box(0.2, 0.67, -0.02, 0.3, 0.2, 0.56, c); g.box(-0.02, 1.04, 0.02, 0.6, 0.06, 0.5, m('flat', '#4a545c'), { bev: 0.02 }); g.box(0.2, 1.0, -0.31, 0.24, 0.02, 0.1, BLACK); g.box(0.2, 1.018, -0.31, 0.2, 0.004, 0.08, m('flat', '#7fd0f0', { glow: 1 })); g.box(-0.13, 0.675, -0.1, 0.42, 0.012, 0.34, m('flat', '#c9cfd2')); }); const q = loc(p, -0.13, 0.12); K.prop(id, [q.x, q.z, q.yaw], (g) => { g.box(0, 0, 0, 0.24, 0.012, 0.32, PAPER, { ao: 1 }); for (let i = 0; i < 5; i++) g.box(-0.02, 0.0122, -0.1 + i * 0.045, 0.16, 0.001, 0.012, m('flat', i ? '#8a929a' : '#2f6fae')); }, { y: 0.69 }); return r; }
export function pushOut(R, id, p, dist, o = {}) { const me = R.props[id]; if (!me || me.userData.busy) return; me.userData.busy = true; me.hidden = false; const q0 = loc(p, o.x0 ?? -0.13, o.z0 ?? 0.12), q1 = loc(p, o.x0 ?? -0.13, (o.z0 ?? 0.12) - dist); me.position.x = q0.x; me.position.z = q0.z; R.sfx(o.sfx || 'whoosh', { volume: 0.35 }); R.slide(me, { x: q1.x, z: q1.z }, o.sec || 1.4, () => { R.sfx('place', { volume: 0.4 }); me.userData.busy = false; if (o.done) o.done(); }); }
/** פינת קפה: ארון, מכונה, ספלים; הספל מתמלא (prop) */
export function coffee(K, p, id, o = {}) {
  const w = o.w || 1.8, c = o.body || m('veneer', '#e3e0d6'), top = o.top || m('marble', '#3b4046'); const r = K.put(p, w, 0.6, 0.94, (g) => {
    g.box(0, 0.08, 0.01, w, 0.79, 0.56, c); g.box(0, 0, 0.05, w, 0.08, 0.48, DARK); const n = Math.max(2, Math.round(w / 0.6)); for (let i = 0; i < n; i++) { const x = -w / 2 + (w * (i + 0.5)) / n; g.box(x, 0.11, -0.28, w / n - 0.02, 0.73, 0.02, c, { bev: 0.006 }); g.box(x, 0.76, -0.297, 0.14, 0.014, 0.018, BRASS); } g.box(0, 0.87, 0, w + 0.03, 0.045, 0.62, top, { bev: 0.01, bottom: true });
    const mx = w / 2 - 0.42; g.box(mx, 0.915, 0.06, 0.46, 0.4, 0.36, o.machine || m('metal', '#b8322a', { gloss: 0.6 }), { bev: 0.03 }); g.box(mx, 0.915, -0.16, 0.42, 0.04, 0.16, IRON); g.box(mx, 1.2, -0.15, 0.42, 0.09, 0.1, CHROME, { bottom: true, bev: 0.01 }); for (const s of [-0.1, 0.1]) { g.cyl(mx + s, 1.13, -0.16, 0.028, 0.03, 0.07, IRON, 8); g.rod([mx + s, 1.16, -0.18], [mx + s, 1.15, -0.29], 0.011, BLACK, 5); } for (let i = 0; i < 6; i++) g.cyl(mx - 0.16 + (i % 3) * 0.16, 1.315, 0.0 + Math.floor(i / 3) * 0.13, 0.036, 0.042, 0.075, WHITE, 8);
    for (let i = 0; i < 3; i++) g.cyl(-w / 2 + 0.22 + i * 0.17, 0.915, 0.12, 0.058, 0.058, 0.17 + (i % 2) * 0.05, m('flat', ['#8a5a33', '#e2c98f', '#5f7f59'][i], { gloss: 0.4 }), 10, { top: IRON });
  }); const mx = w / 2 - 0.42, q = loc(p, mx - 0.1, -0.17); K.prop(id, [q.x, q.z, q.yaw], (g) => { g.cyl(0, 0, 0, 0.034, 0.042, 0.08, WHITE, 10, { top: m('flat', '#4a2a16', { gloss: 0.6 }) }); g.cyl(0, 0.085, 0, 0.018, 0.034, 0.1, m('flat', '#e9eef0', { glow: 0.35 }), 7, { noTop: true }); }, { y: 0.956 }); return r;
}
export const coffeeRun = (R, id) => { const c = R.props[id]; if (!c) return null; c.hidden = true; R.sfx('whoosh', { volume: 0.25 }); R.work(1.6, 'הקפה נמזג…', () => { c.hidden = false; R.sfx('ding', { volume: 0.4 }); R.toast('כוס קפה חמה. הריח מגיע עד המעלית.', 'shop'); }); return null; };
/** כדור הארץ על כן פליז; הכדור עצמו — prop שמסתובב */
export function globe(K, p, id, s = 1) { const q = pos(p); K.put(p, 0.7 * s, 0.7 * s, 1.1 * s, (g) => { g.cyl(0, 0, 0, 0.3 * s, 0.26 * s, 0.05 * s, WALNUT, 16); g.cyl(0, 0.05 * s, 0, 0.045 * s, 0.03 * s, 0.42 * s, BRASS, 10); g.ball(0, 0.3 * s, 0, 0.06 * s, 0.05 * s, 0.06 * s, BRASS, 10, 6); const R = 0.36 * s, cy = 0.86 * s; for (let i = 0; i < 14; i++) { const a = -PI / 2 + (i * PI) / 14 + 0.2, b = a + PI / 14; g.rod([Math.cos(a) * R, cy + Math.sin(a) * R, 0], [Math.cos(b) * R, cy + Math.sin(b) * R, 0], 0.014 * s, BRASS, 5); } for (let i = 0; i < 20; i++) { const a = (i * PI) / 10, b = a + PI / 10; g.rod([Math.cos(a) * R * 1.07, cy, Math.sin(a) * R * 1.07], [Math.cos(b) * R * 1.07, cy, Math.sin(b) * R * 1.07], 0.02 * s, WALNUT, 5); } for (let i = 0; i < 3; i++) { const a = i * 2.094; g.rod([Math.cos(a) * R * 1.07, cy, Math.sin(a) * R * 1.07], [Math.cos(a) * 0.2 * s, 0.04, Math.sin(a) * 0.2 * s], 0.018 * s, WALNUT, 6); } });
  K.prop(id, [q.x, q.z, q.yaw], (g) => { const r = 0.31 * s; g.ball(0, 0, 0, r, r, r, m('flat', '#2f7396', { gloss: 0.6 }), 24, 14); const land = m('flat', '#c9ad6a'), L2 = m('flat', '#8fa35a'); for (const [la, lo, a, b, k] of [[50, 20, 26, 14, 0], [8, 20, 20, 30, 1], [-15, 25, 13, 16, 0], [45, 80, 40, 20, 1], [25, 78, 9, 13, 0], [50, -100, 32, 18, 1], [22, -100, 10, 10, 0], [-10, -58, 17, 18, 1], [-35, -66, 7, 16, 0], [-25, 134, 18, 11, 0], [70, -40, 14, 9, 0]]) patch(g, r * 1.012, la, lo, a, b, k ? L2 : land); g.cyl(0, r, 0, 0.012, 0.012, 0.05 * s, BRASS, 6); g.cyl(0, -r - 0.05 * s, 0, 0.012, 0.012, 0.05 * s, BRASS, 6); }, { y: 0.86 * s }); }
function patch(g, r, la, lo, a, b, mt) { const n = 12, P = (t, k) => { const w = 0.82 + 0.18 * Math.sin(t * 3 + la), A = ((la + Math.sin(t) * b * k * w) * PI) / 180, O = ((lo + (Math.cos(t) * a * k * w) / Math.max(0.35, Math.cos((la * PI) / 180))) * PI) / 180; return [Math.cos(A) * Math.sin(O) * r, Math.sin(A) * r, Math.cos(A) * Math.cos(O) * r]; }, V = (q) => g.v(q[0], q[1], q[2], q[0] / r, q[1] / r, q[2] / r, 0, 0, mt, 1, 1); const R1 = [], R2 = []; const c = V(P(0, 0)); for (let i = 0; i <= n; i++) { const t = (i / n) * PI * 2; R1.push(V(P(t, 0.55))); R2.push(V(P(t, 1))); } for (let i = 0; i < n; i++) { g.tri(c, R1[i], R1[i + 1]); g.tri(R1[i], R2[i], R2[i + 1]); g.tri(R1[i], R2[i + 1], R1[i + 1]); } }
/** מנורה תלויה: אהיל וחוט (האור עצמו — ברשימת lamps של החדר) */
export function pendant(K, x, z, y, r = 0.22, mt = IRON, h = 0.2, r1 = 0.4) { K.put([x, z, 0], 0, 0, 0, (g) => { g.cyl(0, y, 0, r, r * r1, h, mt, 14, { bottom: false }); g.cyl(0, y + 0.02, 0, r * 0.86, r * 0.86, 0.006, WARMG, 14, { bottom: true }); g.rod([0, y + h, 0], [0, K.R.h, 0], 0.007, IRON, 4); }); }
/** דמות: קיצור */
export const P = (id, role, v, room, at, o = {}) => ({ id, role, v, room, at, ...o });

// ---------- ציורים ----------
export const rtl = (g, s, x, y, px, color, o = {}) => { g.direction = 'rtl'; g.textBaseline = 'middle'; g.textAlign = o.align || 'center'; g.font = `${o.w || 700} ${px}px ${o.font || FT}`; g.fillStyle = color; g.fillText(s, x, y, o.max); };
/** לוח דיירים: [[קומה, שם, תיאור]…] */
export const tenants = (title, rows, c) => (g, w, h) => { g.fillStyle = c.bg; g.fillRect(0, 0, w, h); g.strokeStyle = c.line; g.lineWidth = h * 0.012; g.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h * 0.94); rtl(g, title, w / 2, h * 0.115, h * 0.095, c.hi, { w: 900 }); const n = rows.length, y0 = h * 0.21, rh = (h * 0.74) / n; rows.forEach((r, i) => { const y = y0 + rh * (i + 0.5); if (r[3]) { g.fillStyle = c.row; g.fillRect(w * 0.05, y - rh * 0.46, w * 0.9, rh * 0.92); } g.fillStyle = c.line; g.fillRect(w * 0.06, y + rh * 0.48, w * 0.88, 1); rtl(g, r[0], w * 0.885, y, rh * 0.62, c.hi, { w: 900 }); rtl(g, r[1], w * 0.8, y - (r[2] ? rh * 0.15 : 0), rh * 0.4, c.fg, { align: 'right', w: 700, max: w * 0.7 }); if (r[2]) rtl(g, r[2], w * 0.8, y + rh * 0.25, rh * 0.25, c.dim, { align: 'right', w: 500, max: w * 0.7 }); }); };
/** צללית עיר לעיתון, לתמונות ולמסכים */
export function skyline(g, x0, y0, w, h, cs, seed = 1, win = null) { const n = Math.max(5, Math.round(w / (h * 0.22))); for (let i = 0; i < n; i++) { const bw = w / n, bh = h * (0.35 + (((i * 37 + seed * 53) % 17) / 17) * 0.62), x = x0 + i * bw; g.fillStyle = cs[(i + seed) % cs.length]; g.fillRect(x, y0 + h - bh, bw * 0.92, bh); if (win) { g.fillStyle = win; const c = bw * 0.92 / 7; for (let a = 0; a < 3; a++) for (let b = 0; b < Math.floor(bh / (c * 2.2)) - 1; b++) if ((a * 5 + b * 3 + i) % 4) g.fillRect(x + c * (1 + a * 2), y0 + h - bh + c * (1 + b * 2.2), c, c * 1.2); } } }
/** ציור שעון אחד: שעה עשרונית t, ותווית מתחתיו */
export function clockFace(g, x, y, w, t, c, label) { const r = w / 2, X = x + r, Y = y + r; for (const [k, f] of [[0.47, c.rim], [0.41, '#fbfaf4']]) { g.fillStyle = f; g.beginPath(); g.arc(X, Y, w * k, 0, 7); g.fill(); } g.strokeStyle = '#20262c'; g.lineCap = 'round'; for (let k = 0; k < 12; k++) { const a = (k * PI) / 6; g.lineWidth = w * (k % 3 ? 0.014 : 0.03); g.beginPath(); g.moveTo(X + Math.cos(a) * w * 0.32, Y + Math.sin(a) * w * 0.32); g.lineTo(X + Math.cos(a) * w * 0.37, Y + Math.sin(a) * w * 0.37); g.stroke(); } for (const [a, q, l] of [[((t % 12) * PI) / 6, 0.21, 0.05], [(t % 1) * PI * 2, 0.32, 0.028]]) { g.lineWidth = w * l; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.sin(a) * w * q, Y - Math.cos(a) * w * q); g.stroke(); } if (label) rtl(g, label, X, y + w * 1.13, w * 0.17, c.fg, { w: 800, max: w * 0.98 }); }
/** שורת שעונים חיה לפי שעת המשחק: [[שם, הפרש שעות]…] מימין לשמאל */
export const clocks = (rows, c) => (g, w, h, t, R) => { const tod = R && R.tod ? R.tod() : 12, n = rows.length, q = w / n; g.fillStyle = c.bg; g.fillRect(0, 0, w, h); rows.forEach((r, i) => clockFace(g, w - (i + 1) * q + q * 0.03, h * 0.01, q * 0.94, (tod + r[1] + 24) % 24, c, r[0])); };
