// חלקים משותפים לדירות "רחוב הגדה" ו"שדרות העצמאות" (r5-biz-inside): קשתות, נישות, רצפה מצוירת, מיטות לבית, מנורות, עציצים וציורים.
// הכול מהחומרים של הערכה (m) ובמרחב המקומי של K.put: x ימינה, z אחורה, הפנים אל ‎-z, y מהרצפה.
import { m } from './kit_mat.js';

export const PI = Math.PI;
export const flat = (c, o) => m('flat', c, o);
/** זוהר של מנורה (כבה בהפסקת חשמל) */
export const lit = (c = '#ffe6bd', p = 1) => m('flat', c, { glow: p, kind: 4 });
export const flame = m('flat', '#ff9a34', { glow: 1, kind: 3 }), ember = m('flat', '#e8501c', { glow: 0.9, kind: 3 });
/** עץ; גוון בהיר מאוד — צבע חלק (הפורניר נראה עליו כמו פסים אפורים) */
export const wood = (c, gloss = 0.2) => (parseInt(c.slice(1, 3), 16) > 0xec ? flat(c, { gloss }) : m('veneer', c));
export const BRASS = m('metal', '#cfae6a', { gloss: 0.85 }), COPPER = m('metal', '#d07a45', { gloss: 0.9 }), IRON = m('metal', '#3a3d40', { gloss: 0.25 }), WHITE = flat('#f6f3ea'), DARK = flat('#2c2723'), SILVER = m('metal', '#e4e8ea', { gloss: 0.95 });
export const here = (K, p, draw, y = 0) => K.put(p, 0, 0, 0, draw, { y });

// ---------- תנועות קטנות של חפצים (מכסה שנפתח, דלת של תנור) ----------
/** תור תנועות: to(obj, {x,y,z,rx,ry,rz}, שניות, done); step(dt) מה-step של הדירה */
export function mover() {
  let L = [];
  return {
    clear() { L = []; },
    to(o, t, sec, done) { o.rotation.order = 'YXZ'; const f = {}; for (const k in t) f[k] = k[0] === 'r' ? o.rotation[k[1]] : o.position[k]; L = L.filter((q) => q.o !== o); L.push({ o, t, f, sec, done, k: 0 }); },
    step(dt) { for (const q of L.slice()) { q.k = Math.min(1, q.k + dt / q.sec); const e = q.k * q.k * (3 - 2 * q.k); for (const k in q.t) { const v = q.f[k] + (q.t[k] - q.f[k]) * e; if (k[0] === 'r') q.o.rotation[k[1]] = v; else q.o.position[k] = v; } if (q.k >= 1) { L.splice(L.indexOf(q), 1); if (q.done) q.done(); } } },
  };
}
/** להראות / להסתיר חפץ נייד מיד */
export const show = (R, id, on) => { const o = R.props[id]; if (o) { o.hidden = !on; o.visible = on; } };

// ---------- אבן: קשתות ונישות ----------
/** המילוי שמעל קשת: רוחב w סביב x, תחילת הקשת ys, גובה הקשת rise, עד yt, מ-z0 (חזית) עד z1 */
export function archFill(g, x, w, ys, rise, yt, z0, z1, mt, n = 10) {
  let ax = x - w / 2, ay = ys;
  for (let i = 1; i <= n; i++) {
    const t = PI - (PI * i) / n, bx = x + Math.cos(t) * w / 2, by = ys + Math.sin(t) * rise, mx = -Math.cos(t + PI / n / 2), my = -Math.sin(t + PI / n / 2);
    g.quad([bx, by, z0], [ax, ay, z0], [ax, yt, z0], [bx, yt, z0], [0, 0, -1], mt, [[bx, by], [ax, ay], [ax, yt], [bx, yt]]);
    g.quad([ax, ay, z1], [bx, by, z1], [bx, yt, z1], [ax, yt, z1], [0, 0, 1], mt, [[ax, ay], [bx, by], [bx, yt], [ax, yt]]);
    g.quad([ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1], [mx, my, 0], mt, [[0, 0], [0.3, 0], [0.3, z1 - z0], [0, z1 - z0]], 0.8);
    ax = bx; ay = by;
  }
}
/** אבני הקשת: טבעת של אבנים בולטות, t — עובי, z — החזית, zb — הקיר שמאחור */
export function voussoirs(g, x, w, ys, rise, t, z, zb, mt, n = 9) {
  const P = (a, e) => [x + Math.cos(a) * (w / 2 + e), ys + Math.sin(a) * (rise + e)], uv = [[0, 0], [0.3, 0], [0.3, 0.2], [0, 0.2]];
  for (let i = 0; i < n; i++) {
    const a = PI - (PI * i) / n, b = PI - (PI * (i + 1)) / n, A = P(a, 0), B = P(b, 0), C = P(a, t), D = P(b, t), c = (a + b) / 2, tn = i === (n - 1) / 2 ? 1.1 : i % 2 ? 0.9 : 1.02;
    g.quad([B[0], B[1], z], [A[0], A[1], z], [C[0], C[1], z], [D[0], D[1], z], [0, 0, -1], mt, uv, 1, tn);
    g.quad([C[0], C[1], zb], [D[0], D[1], zb], [D[0], D[1], z], [C[0], C[1], z], [Math.cos(c), Math.sin(c), 0], mt, uv, 0.9, tn);
    g.quad([A[0], A[1], z], [B[0], B[1], z], [B[0], B[1], zb], [A[0], A[1], zb], [-Math.cos(c), -Math.sin(c), 0], mt, uv, 0.8, tn);
  }
}
/** חלון בקשת: מכסה את הפינות של חלון מלבני (אותו u-מרכז, w, y0, y1) באבן, עם מסגרת אבנים */
export function archWindow(K, side, u, w, y0, y1, wall, trim, rise = Math.min(w / 2, 0.85)) {
  const p = K.wall(side, u, 0), ys = y1 - rise;
  here(K, p, (g) => { archFill(g, 0, w, ys, rise, y1 + 0.04, -0.05, 0.1, wall); voussoirs(g, 0, w, ys, rise, 0.2, -0.075, 0, trim); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const h = (ys - y0) / 4; g.box(s * (w / 2 + (i % 2 ? 0.08 : 0.12)), y0 + i * h, -0.03, i % 2 ? 0.16 : 0.24, h, 0.09, trim, { bottom: true, ao: 1 }); } g.box(0, y0 - 0.1, -0.11, w + 0.5, 0.1, 0.22, trim, { bottom: true, bev: 0.015, ao: 1 }); });
}
/** פתח פתוח בין חדרים (דלת kind: 'open'): דפנות, ואם rise — קשת עם אבנים משני הצדדים */
export function opening(K, x, z, axis, w, H, o = {}) {
  const wall = o.wall || flat('#eee6d6'), trim = o.trim || wall, t = 0.12;
  here(K, [x, z, axis === 'x' ? 0 : PI / 2], (g) => {
    if (o.rise) {
      const ys = (o.top || H) - o.rise; archFill(g, 0, w, ys, o.rise, H, -t, t, wall, 12); voussoirs(g, 0, w - 0.001, ys, o.rise, 0.22, -t - 0.03, -t, trim, 11);
      g.at(x, z, (axis === 'x' ? 0 : PI / 2) + PI); voussoirs(g, 0, w - 0.001, ys, o.rise, 0.22, -t - 0.03, -t, trim, 11); g.at(x, z, axis === 'x' ? 0 : PI / 2);
      for (const s of [-1, 1]) { g.box(s * (w / 2 + 0.03), 0, 0, 0.1, ys, 0.3, trim, { noTop: true }); for (let i = 0; i < 5; i += 2) g.box(s * (w / 2 + 0.06), (ys * i) / 5, 0, 0.24, ys / 5, 0.335, trim, { bottom: true }); }
    } else { for (const s of [-1, 1]) g.box(s * (w / 2), 0, 0, 0.1, H, 0.26, trim, { noTop: true }); const y = o.top || H - 0.12; g.box(0, y, 0, w, H - y, 0.26, trim, { bottom: true, noTop: true }); }
  });
}
/** צלע של קמרון: קשת רחבה לרוחב החדר (x0..x1 בעומק z) על שני עמודי קיר */
export function rib(K, x0, x1, z, h, ys, rise, d, mt, cap) {
  const w = x1 - x0 - 0.16, pw = 0.26;
  here(K, [(x0 + x1) / 2, z, 0], (g) => { archFill(g, 0, w - pw * 2, ys, rise, h, -d / 2, d / 2, mt, 16); for (const s of [-1, 1]) { const x = s * (w / 2 - pw / 2); g.box(x, 0, 0, pw, h, d, mt, { noTop: true }); g.box(x, 0, 0, pw + 0.1, 0.22, d + 0.1, cap, { bev: 0.03 }); g.box(x, ys - 0.12, 0, pw + 0.12, 0.13, d + 0.12, cap, { bottom: true, bev: 0.02, ao: 1 }); } });
  for (const x of [x0 + 0.08 + pw / 2, x1 - 0.08 - pw / 2]) K.solid(x, z, pw, d, 0, h);
}
/** קיר עבה עם נישות בקשת. N: [{x, w, y0, ys}] — מרכז, רוחב, גובה המדף, תחילת הקשת. מחזיר את המקום */
export function nicheWall(K, side, u, W, H, D, N, front, back, o = {}) {
  return K.put(K.wall(side, u, D / 2), W, D, H, (g) => {
    const z0 = -D / 2, zb = D / 2; let c = -W / 2;
    for (const n of N) {
      const a = n.x - n.w / 2, b = n.x + n.w / 2, r = n.w / 2; if (a > c) g.plane((a + c) / 2, 0, z0, a - c, H, front, { u: c }); c = b;
      g.plane(n.x, 0, z0, n.w, n.y0, front, { u: a }); archFill(g, n.x, n.w, n.ys, r, H, z0, zb, front, 8); voussoirs(g, n.x, n.w, n.ys, r, 0.13, z0 - 0.025, z0, o.trim || front, 7);
      g.plane(n.x, n.y0, zb - 0.02, n.w, n.ys + r - n.y0, back); g.box(n.x, n.y0 - 0.05, -0.02, n.w + 0.12, 0.06, D + 0.04, o.shelf || o.trim || front, { bottom: true, ao: 1 });
      g.quad([a, n.y0, zb], [a, n.y0, z0], [a, n.ys, z0], [a, n.ys, zb], [1, 0, 0], back, [[0, n.y0], [D, n.y0], [D, n.ys], [0, n.ys]], 0.85); g.quad([b, n.y0, z0], [b, n.y0, zb], [b, n.ys, zb], [b, n.ys, z0], [-1, 0, 0], back, [[0, n.y0], [D, n.y0], [D, n.ys], [0, n.ys]], 0.85);
      if (o.led) g.box(n.x, n.ys + r - 0.06, zb - 0.07, n.w * 0.5, 0.025, 0.03, lit('#ffd796'), { bottom: true });
    }
    if (c < W / 2) g.plane((c + W / 2) / 2, 0, z0, W / 2 - c, H, front, { u: c });
    for (const s of [-1, 1]) { const x = s * W / 2; if (s > 0) g.quad([x, 0, zb], [x, 0, z0], [x, H, z0], [x, H, zb], [1, 0, 0], front, [[0, 0], [D, 0], [D, H], [0, H]]); else g.quad([x, 0, z0], [x, 0, zb], [x, H, zb], [x, H, z0], [-1, 0, 0], front, [[0, 0], [D, 0], [D, H], [0, H]]); }
    g.flat(-W / 2, z0, W / 2, zb, H, o.trim || front, true); g.box(0, 0, z0 - 0.015, W, 0.14, 0.03, o.trim || front);
  });
}
/** קורות עץ בתקרה: לרוחב x או z */
export function beams(K, along, list, mt, w = 0.16, d = 0.2) { const R = K.R; here(K, [0, 0, 0], (g) => { for (const q of list) { if (along === 'x') g.box((R.x0 + R.x1) / 2, R.h - d, q, R.x1 - R.x0 - 0.16, d, w, mt, { bottom: true, noTop: true, ao: 1 }); else g.box(q, R.h - d, (R.z0 + R.z1) / 2, w, d, R.z1 - R.z0 - 0.16, mt, { bottom: true, noTop: true, ao: 1 }); } }); }

// ---------- רצפה מצוירת ----------
/** מרצפות מצוירות: מעוין, לב ופינות. s — גודל מרצפת, C: {a, b (שני צבעי מעוין), core, dot, band (מסגרת), line} */
export function tiles(K, x0, z0, x1, z1, s, C) {
  here(K, [0, 0, 0], (g) => {
    const dia = (x, z, r, y, mt) => g.quad([x, y, z + r], [x + r, y, z], [x, y, z - r], [x - r, y, z], [0, 1, 0], mt, [[0, 0], [r, 0], [r, r], [0, r]]);
    const nx = Math.max(1, Math.round((x1 - x0) / s)), nz = Math.max(1, Math.round((z1 - z0) / s)), sx = (x1 - x0) / nx, sz = (z1 - z0) / nz, r = Math.min(sx, sz) / 2;
    if (C.base) g.flat(x0, z0, x1, z1, 0.003, C.base, true);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + (i + 0.5) * sx, z = z0 + (j + 0.5) * sz; dia(x, z, r * 0.94, 0.006, (i + j) % 2 ? C.a : C.b); if (C.ring) dia(x, z, r * 0.66, 0.008, C.ring); if (C.core) dia(x, z, r * 0.4, 0.01, (i + j) % 2 ? C.b : C.a); if (C.dot && i && j) dia(x - sx / 2, z - sz / 2, r * 0.3, 0.008, C.dot); }
    if (C.band) { const b = C.bw || 0.22, e = C.gap ?? 0.04, B = (a, c, d, f, y, q) => g.flat(a, c, d, f, y, q, true); for (const [o, w, y, q] of [[e, b, 0.007, C.band], ...(C.line ? [[e + b * 0.36, b * 0.28, 0.01, C.line]] : [])]) { B(x0 - o - w, z0 - o - w, x1 + o + w, z0 - o, y, q); B(x0 - o - w, z1 + o, x1 + o + w, z1 + o + w, y, q); B(x0 - o - w, z0 - o, x0 - o, z1 + o, y, q); B(x1 + o, z0 - o, x1 + o + w, z1 + o, y, q); } }
  });
}
/** שטיח: שדה, מסגרת כפולה ומדליונים — מצויר בגאומטריה, עם פרנזים */
export function carpet(K, x, z, w, d, c1, c2, c3, o = {}) {
  here(K, [x, z, o.yaw || 0], (g) => {
    const f = (c) => m('fabric', c), F = (a, b, y, q) => g.flat(-a / 2, -b / 2, a / 2, b / 2, y, q, true); F(w, d, 0.013, f(c1)); F(w - 0.2, d - 0.2, 0.0145, f(c3)); F(w - 0.28, d - 0.28, 0.016, f(c1)); F(w - 0.62, d - 0.62, 0.0175, f(c2));
    const n = o.n || 3, L = Math.max(w, d) - 0.8, ax = w >= d; for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * L, r = Math.min(L / n, Math.min(w, d) - 0.8) * 0.46; for (const [k, y, c] of [[1, 0.019, c3], [0.76, 0.0205, c1], [0.4, 0.022, c3]]) { const cx = ax ? t : 0, cz = ax ? 0 : t, q = r * k; g.quad([cx, y, cz + q], [cx + q, y, cz], [cx, y, cz - q], [cx - q, y, cz], [0, 1, 0], f(c), [[0, 0], [q, 0], [q, q], [0, q]]); } }
    for (const s of [-1, 1]) if (ax) g.flat(s * (w / 2 + 0.04) - 0.04, -d / 2, s * (w / 2 + 0.04) + 0.04, d / 2, 0.012, f('#e9dfc8'), true); else g.flat(-w / 2, s * (d / 2 + 0.04) - 0.04, w / 2, s * (d / 2 + 0.04) + 0.04, 0.012, f('#e9dfc8'), true);
  });
}

// ---------- מיטות וארונות ----------
/** מיטת בית: הראש ב-‎+z (הקיר). o: {w, l, wood, blanket, sheet, throw, head: 'panel'|'soft'|'iron'} */
export function homeBed(K, p, o = {}) {
  const w = o.w || 1.5, l = o.l || 2.05, wd = m('veneer', o.wood || '#8a5a33'), sh = m('fabric', o.sheet || '#f4f0e6'), bl = m('fabric', o.blanket || '#7a93a8');
  const r = K.put(p, w + 0.08, l + 0.1, 0.55, (g) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (w / 2 - 0.05), 0, z * (l / 2 - 0.05), 0.08, 0.2, 0.08, wd, { noTop: true });
    g.box(0, 0.18, 0, w + 0.06, 0.16, l + 0.04, wd, { bev: 0.015 }); g.box(0, 0.34, 0.01, w - 0.04, 0.18, l - 0.06, sh, { bev: 0.05 });
    if (o.head === 'iron') { for (const [z, h] of [[l / 2 + 0.02, 1.15], [-l / 2 - 0.02, 0.72]]) { for (const x of [-w / 2, w / 2]) { g.cyl(x, 0, z, 0.025, 0.025, h, IRON, 7); g.ball(x, h + 0.03, z, 0.045, 0.045, 0.045, BRASS, 8, 5); } g.rod([-w / 2, h - 0.08, z], [w / 2, h - 0.08, z], 0.018, IRON, 5); for (let i = 1; i < 7; i++) g.rod([-w / 2 + (w * i) / 7, 0.4, z], [-w / 2 + (w * i) / 7, h - 0.08, z], 0.01, IRON, 4); } }
    else if (o.head === 'soft') { const s = m('fabric', o.headC || '#c9b697'), n = Math.round(w / 0.38); for (let i = 0; i < n; i++) g.box(-w / 2 - 0.06 + ((w + 0.12) * (i + 0.5)) / n, 0.2, l / 2 + 0.05, (w + 0.12) / n - 0.015, 1.05, 0.11, s, { bev: 0.045 }); }
    else { g.box(0, 0.2, l / 2 + 0.04, w + 0.1, 0.85, 0.06, wd, { bev: 0.025 }); g.box(0, 0.62, l / 2 - 0.0, w - 0.16, 0.32, 0.03, m('veneer', o.wood2 || '#a87447')); g.box(0, 0.2, -l / 2 - 0.02, w + 0.1, 0.36, 0.05, wd, { bev: 0.02 }); }
    const n = w > 1.2 ? 2 : 1; for (let i = 0; i < n; i++) { const x = n > 1 ? (i ? 1 : -1) * w * 0.24 : 0; g.box(x, 0.5, l / 2 - 0.26, Math.min(0.66, w * 0.44), 0.13, 0.4, sh, { bev: 0.055 }); if (o.cushion) g.box(x, 0.55, l / 2 - 0.52, 0.4, 0.3, 0.13, m('fabric', o.cushion), { bev: 0.05 }); }
    const e = l * 0.72; g.box(0, 0.3, -l / 2 + e / 2 + 0.01, w + 0.09, 0.27, e, bl, { bev: 0.055 }); g.box(0, 0.5, -l / 2 + e + 0.04, w + 0.05, 0.085, 0.24, sh, { bev: 0.03 }); if (o.throw) g.box(0, 0.29, -l / 2 + 0.36, w + 0.12, 0.295, 0.5, m('fabric', o.throw), { bev: 0.055 });
  });
  r.lie = { ...K.pt(r, 0, -l / 2 + 0.2), y: 0.56, lie: true }; r.edge = { ...K.pt(r, -w / 2 + 0.1, -0.2, -PI / 2), sit: true }; return r;
}
/** מיטת קומתיים עם סולם ומעקה */
export function bunk(K, p, o = {}) {
  const w = 0.98, l = 2.0, wd = wood(o.wood || '#c79a63'), sh = m('fabric', '#f7f4ea');
  return K.put(p, w + 0.1, l + 0.1, 1.75, (g) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * w / 2, 0, z * l / 2, 0.08, 1.78, 0.08, wd, { bev: 0.015 });
    [0.28, 1.18].forEach((y, i) => { g.box(0, y, 0, w, 0.14, l, wd, { bottom: true }); g.box(0, y + 0.12, 0, w - 0.1, 0.13, l - 0.1, sh, { bev: 0.04 }); const c = m('fabric', (o.blankets || ['#3f8fc4', '#e08a3a'])[i]); g.box(0, y + 0.2, -0.28, w - 0.06, 0.1, 1.34, c, { bev: 0.04 }); g.box(0, y + 0.23, l / 2 - 0.26, 0.56, 0.11, 0.34, sh, { bev: 0.05 }); });
    for (const z of [-1, 1]) for (const y of [0.62, 1.55]) g.box(0, y, z * l / 2, w - 0.08, 0.1, 0.035, wd, { bottom: true }); for (const y of [1.5, 1.63]) { g.box(w / 2, y, 0, 0.03, 0.07, l, wd, { bottom: true }); g.box(-w / 2, y, 0.32, 0.03, 0.07, l - 0.64, wd, { bottom: true }); }
    const z = -l / 2 + 0.34; for (const s of [-0.19, 0.19]) g.box(-w / 2 - 0.09, 0, z + s, 0.04, 1.72, 0.05, wd); for (let i = 0; i < 5; i++) g.box(-w / 2 - 0.09, 0.26 + i * 0.27, z, 0.045, 0.035, 0.36, wd, { bottom: true });
  });
}
/** ארון עם דלתות: panel — מסגרת פנימית לכל דלת, crown — כרכוב */
export function wardrobe(K, p, o = {}) {
  const w = o.w || 1.8, h = o.h || 2.2, d = o.d || 0.58, n = o.n || Math.round(w / 0.5), c = wood(o.color || '#8a5a33'), c2 = wood(o.color2 || o.color || '#a06c40'), k = o.knob || BRASS;
  return K.put(p, w, d, h, (g) => { g.box(0, 0.08, 0.01, w, h - 0.08, d - 0.02, c); g.box(0, 0, 0.03, w - 0.06, 0.08, d - 0.08, DARK, { noTop: true }); if (o.crown) { g.box(0, h, 0, w + 0.1, 0.07, d + 0.06, c, { bottom: true, bev: 0.03 }); } for (let i = 0; i < n; i++) { const x = -w / 2 + (w * (i + 0.5)) / n, q = w / n; g.box(x, 0.11, -d / 2 - 0.005, q - 0.02, h - 0.16, 0.03, c, { bev: 0.006 }); if (o.panel !== false) for (const [y, hh] of [[0.2, h * 0.36], [h * 0.36 + 0.3, h * 0.64 - 0.45]]) g.box(x, y, -d / 2 - 0.024, q - 0.14, hh, 0.012, c2, { bottom: true, bev: 0.004 }); g.box(x + (i % 2 ? -1 : 1) * (q / 2 - 0.05), h * 0.46, -d / 2 - 0.035, 0.022, 0.12, 0.03, k, { bottom: true }); } });
}
/** שידה נמוכה עם מגירות; top — חומר המשטח */
export function chest(K, p, o = {}) {
  const w = o.w || 1.2, h = o.h || 0.8, d = o.d || 0.45, c = wood(o.color || '#8a5a33'), c2 = wood(o.color2 || o.color || '#9c6a40'), cols = o.cols || Math.max(1, Math.round(w / 0.6)), rows = o.rows || Math.max(1, Math.round((h - 0.1) / 0.24));
  return K.put(p, w, d, h, (g) => { for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05), 0.05, 0.12, 0.05, c, { noTop: true }); g.box(0, 0.1, 0, w, h - 0.14, d, c, { bottom: true }); g.box(0, h - 0.04, 0, w + 0.05, 0.045, d + 0.04, o.top || c2, { bottom: true, bev: 0.012 }); for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const q = w / cols, hh = (h - 0.17) / rows, x = -w / 2 + q * (i + 0.5), y = 0.12 + j * hh; g.box(x, y, -d / 2 - 0.008, q - 0.03, hh - 0.025, 0.02, c2, { bev: 0.005 }); g.box(x, y + hh * 0.45, -d / 2 - 0.028, 0.1, 0.018, 0.02, o.knob || BRASS, { bottom: true }); } });
}
/** מדפים פתוחים עם חפצים וספרים: w, h, n, color, fill [צבעים], back; glass — דלת זכוכית */
export function display(K, p, o = {}) {
  const w = o.w || 1.2, h = o.h || 2, d = o.d || 0.34, n = o.n || 5, c = wood(o.color || '#c99d68'), C = o.fill || ['#c8714a', '#e9e2d2', '#5f8f86', '#d9a23c'], sh = (h - 0.08) / n;
  const r = K.put(p, w, d, h, (g) => {
    for (const s of [-1, 1]) g.box(s * (w / 2 - 0.02), 0, 0, 0.04, h, d, c); g.box(0, 0, d / 2 - 0.01, w, h, 0.02, o.back ? wood(o.back) : c); for (let i = 0; i <= n; i++) g.box(0, 0.05 + i * sh - (i === n ? 0.01 : 0), 0, w - 0.05, 0.03, d - 0.01, c, { bottom: true });
    for (let i = 0; i < n; i++) { const y = 0.08 + i * sh, k = Math.floor((w - 0.16) / 0.2), H = sh - 0.07; for (let j = 0; j < k; j++) { const q = i * 5 + j * 3, x = -w / 2 + 0.08 + ((w - 0.16) * (j + 0.5)) / k, f = flat(C[q % C.length], { gloss: 0.45 }); if (q % 7 === 6) continue; if (q % 4 === 0) { for (let b = 0; b < 4; b++) g.box(x - 0.066 + b * 0.044, y, 0, 0.038, H * (0.72 + ((b * 3 + q) % 4) * 0.08), 0.2, flat(C[(q + b) % C.length], { gloss: 0.15 })); } else if (q % 4 === 1) { g.cyl(x, y, 0, 0.05, 0.08, H * 0.34, f, 10, { noTop: true }); g.cyl(x, y + H * 0.34, 0, 0.08, 0.035, H * 0.36, f, 10); } else if (q % 4 === 2) g.box(x, y, 0, 0.17, H * 0.6, 0.18, f, { bev: 0.012 }); else g.cyl(x, y, 0, 0.055, 0.085, H * 0.4, f, 11); } }
  });
  if (o.glass) { const f = K.pt(r, 0, -d / 2); K.glass(f.x, 0.08, f.z, w - 0.06, h - 0.14, r.yaw); } return r;
}
/** כורסה: כנפיים (wing) — כורסת לימוד */
export function armchair(K, p, o = {}) {
  const c = m(o.tex || 'leather', o.color || '#7a4630'), w = 0.8, lg = m('veneer', o.wood || '#5a3820');
  const r = K.put(p, w, 0.82, 0.5, (g) => { for (const x of [-1, 1]) for (const z of [-0.3, 0.32]) g.box(x * 0.32, 0, z, 0.05, 0.14, 0.05, lg, { noTop: true }); g.box(0, 0.13, 0.02, w - 0.02, 0.18, 0.74, c, { bev: 0.03, bottom: true }); g.box(0, 0.31, -0.05, 0.54, 0.15, 0.6, c, { bev: 0.055 }); g.box(0, 0.3, 0.32, w - 0.1, o.wing ? 0.82 : 0.56, 0.18, c, { bev: 0.07 }); for (const s of [-1, 1]) { g.box(s * 0.34, 0.16, -0.02, 0.15, 0.44, 0.7, c, { bev: 0.06 }); if (o.wing) g.box(s * 0.34, 0.58, 0.2, 0.09, 0.46, 0.26, c, { bev: 0.04 }); } if (o.cushion) g.box(0, 0.44, 0.17, 0.4, 0.34, 0.12, m('fabric', o.cushion), { bev: 0.05 }); });
  r.seat = { x: r.x, z: r.z, yaw: r.yaw, sit: true }; return r;
}
/** כריות על ספה או ספסל: [[x, צבע], …] במרחב של p */
export const cushions = (K, p, L, y = 0.45, z = 0.14) => here(K, p, (g) => { for (const [x, c, zz] of L) g.box(x, y, zz ?? z, 0.4, 0.36, 0.14, m('fabric', c), { bev: 0.06 }); });
/** וילון עד הרצפה בקפלים בין x0 ל-x1 (או לאורך z אם axis='z') */
export function drape(K, a, b, at, o = {}) {
  const h = o.h || 2.5, y = o.y ?? 0.06, c = m('fabric', o.color || '#e9dcc0'), n = Math.max(4, Math.round((b - a) / 0.11)), z = o.axis === 'z';
  here(K, [0, 0, 0], (g) => { let pu = a, pv = at - 0.04; for (let i = 1; i <= n; i++) { const u = a + ((b - a) * i) / n, v = at + (i % 2 ? 0.04 : -0.04), A = z ? [pv, pu] : [pu, pv], B = z ? [v, u] : [u, v], dl = Math.hypot(B[0] - A[0], B[1] - A[1]); for (const f of [1, -1]) { const [P, Q] = f > 0 ? [A, B] : [B, A]; g.quad([P[0], y, P[1]], [Q[0], y, Q[1]], [Q[0], h, Q[1]], [P[0], h, P[1]], [-(Q[1] - P[1]) / dl, 0, (Q[0] - P[0]) / dl], c, [[0, y], [dl, y], [dl, h], [0, h]], [0.8, 0.8, 1, 1], i % 2 ? 1 : 0.86); } pu = u; pv = v; } });
}
export function drapeRod(K, x0, x1, z, y, mt = BRASS) { here(K, [0, 0, 0], (g) => { g.rod([x0, y, z], [x1, y, z], 0.018, mt, 6); for (const x of [x0, x1]) g.ball(x, y, z, 0.04, 0.04, 0.04, mt, 7, 5); }); }

// ---------- תאורה ----------
/** מנורה תלויה: kind 'cone' | 'globe' | 'lantern' | 'drum' | 'bulb' | 'basket'. (האור עצמו — ב-lamps של החדר עם hide: true) */
export function pendant(K, x, z, y, o = {}) {
  const k = o.kind || 'cone', r = o.r || 0.24, c = o.m || m('metal', o.color || '#b98f45', { gloss: 0.6 }), gl = lit(o.light || '#ffe8c0');
  here(K, [x, z, 0], (g) => {
    g.rod([0, y + 0.2, 0], [0, K.R.h, 0], 0.01, IRON, 4); g.cyl(0, K.R.h - 0.05, 0, 0.05, 0.07, 0.05, c, 10, { noTop: true, bottom: true });
    if (k === 'cone') { g.cyl(0, y, 0, r, 0.05, r * 0.85, c, 14, { noTop: true }); g.cyl(0, y + 0.012, 0, r * 0.92, r * 0.92, 0.004, gl, 14, { noTop: true, bottom: true }); }
    else if (k === 'globe') { g.ball(0, y + r, 0, r, r, r, lit(o.light || '#fff0d2', 0.85), 14, 9); g.cyl(0, y + r * 1.9, 0, 0.06, 0.04, 0.08, c, 10); }
    else if (k === 'bulb') { g.ball(0, y + 0.08, 0, 0.07, 0.085, 0.07, gl, 9, 6); g.cyl(0, y + 0.15, 0, 0.03, 0.025, 0.08, IRON, 7); }
    else if (k === 'drum') { g.cyl(0, y, 0, r, r, r * 0.8, m('fabric', o.color || '#f1dcb2', { glow: 0.45, kind: 4 }), 18, { noTop: true, bottom: false }); g.cyl(0, y + 0.01, 0, r * 0.97, r * 0.97, 0.004, gl, 18, { noTop: true, bottom: true }); for (const e of [0, r * 0.78]) g.cyl(0, y + e, 0, r + 0.008, r + 0.008, 0.02, c, 18, { noTop: true }); }
    else if (k === 'basket') { const b = m('fabric', o.color || '#c9a062'); g.ball(0, y + r * 0.75, 0, r * 0.45, r * 0.5, r * 0.45, gl, 10, 6); for (let i = 0; i < 14; i++) { const a = (i * PI) / 7, C = Math.cos(a), S = Math.sin(a), P = [[0.5, 0], [0.98, 0.35], [1, 0.8], [0.62, 1.3], [0.12, 1.6]]; for (let j = 0; j < 4; j++) g.rod([C * r * P[j][0], y + r * P[j][1], S * r * P[j][0]], [C * r * P[j + 1][0], y + r * P[j + 1][1], S * r * P[j + 1][0]], 0.009, b, 3); } for (const [q, e] of [[0.5, 0], [1, 0.6], [0.62, 1.3]]) g.cyl(0, y + r * e, 0, r * q + 0.01, r * q + 0.01, 0.025, b, 16, { noTop: true, bottom: true }); }
    else { for (let i = 0; i < 6; i++) { const a = (i * PI) / 3 + 0.52, C = Math.cos(a) * r * 0.62, S = Math.sin(a) * r * 0.62; g.rod([C, y, S], [C, y + r * 1.5, S], 0.012, c, 4); } g.cyl(0, y - 0.03, 0, r * 0.5, r * 0.72, 0.05, c, 6, { bottom: true }); g.cyl(0, y + r * 1.5, 0, r * 0.76, 0.04, r * 0.55, c, 6, { bottom: true }); g.cyl(0, y + 0.02, 0, r * 0.5, r * 0.5, r * 1.46, lit(o.light || '#ffdf9e', 0.8), 6, { noTop: true }); }
  });
}
/** נברשת: זרועות עם נרות */
export function chandelier(K, x, z, y, o = {}) {
  const n = o.n || 8, r = o.r || 0.55, c = o.m || BRASS; here(K, [x, z, 0], (g) => { g.rod([0, y, 0], [0, K.R.h, 0], 0.014, c, 5); g.ball(0, y, 0, 0.1, 0.13, 0.1, c, 10, 7); g.ball(0, y + 0.3, 0, 0.06, 0.08, 0.06, c, 8, 5); g.cyl(0, K.R.h - 0.05, 0, 0.04, 0.1, 0.05, c, 10, { noTop: true, bottom: true }); for (let i = 0; i < n; i++) { const a = (i * 2 * PI) / n, C = Math.cos(a), S = Math.sin(a); g.rod([C * 0.08, y, S * 0.08], [C * r * 0.6, y - 0.1, S * r * 0.6], 0.012, c, 4); g.rod([C * r * 0.6, y - 0.1, S * r * 0.6], [C * r, y + 0.06, S * r], 0.012, c, 4); g.cyl(C * r, y + 0.05, S * r, 0.025, 0.045, 0.03, c, 7, { bottom: true }); g.cyl(C * r, y + 0.08, S * r, 0.014, 0.014, 0.1, WHITE, 5); g.ball(C * r, y + 0.215, S * r, 0.02, 0.042, 0.02, lit('#ffd98a'), 6, 5); } });
}
/** מנורת שולחן במרחב הנוכחי: בגובה y */
export function lampOn(g, x, y, z, o = {}) { const s = o.s || 1, b = o.base || BRASS; g.cyl(x, y, z, 0.07 * s, 0.06 * s, 0.02, b, 10); g.ball(x, y + 0.1 * s, z, 0.05 * s, 0.075 * s, 0.05 * s, b, 9, 6); g.cyl(x, y + 0.2 * s, z, 0.14 * s, 0.09 * s, 0.17 * s, m('fabric', o.shade || '#ffe2ae', { glow: 0.75, kind: 4 }), 14); }
export const floorLamp = (K, p, o = {}) => K.put(p, 0.3, 0.3, 1.6, (g) => { const b = o.m || BRASS; g.cyl(0, 0, 0, 0.15, 0.14, 0.025, b, 14); g.cyl(0, 0.02, 0, 0.014, 0.014, 1.4, b, 6); g.cyl(0, 1.36, 0, 0.23, 0.15, 0.27, m('fabric', o.shade || '#ffe2ae', { glow: 0.7, kind: 4 }), 16, { noTop: true, bottom: true }); });
/** מנורת קיר */
export const sconce = (K, p, y = 1.75, o = {}) => here(K, p, (g) => { const b = o.m || BRASS; g.box(0, y - 0.1, -0.01, 0.09, 0.24, 0.03, b, { bottom: true, ao: 1 }); g.rod([0, y, -0.02], [0, y - 0.02, -0.12], 0.012, b, 5); g.cyl(0, y, -0.13, 0.085, 0.055, 0.15, lit(o.light || '#ffdca0', 0.9), 10, { bottom: true }); });

// ---------- צמחים ----------
export const GREEN = [flat('#4f9a45'), flat('#6bb354'), flat('#3d8240'), flat('#86c263')], OLIVE = [flat('#7d9a6a'), flat('#93ad7a'), flat('#6a8a5e')];
/** עלה אחד: מעוין דו־צדדי מ-A ל-B ברוחב w */
export function leaf(g, A, B, w, mt, tint = 1) {
  const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], h = Math.hypot(dx, dz); let sx = -dz, sz = dx; if (h < 0.01) { sx = 1; sz = 0; } else { sx /= h; sz /= h; } const M = [A[0] + dx * 0.45, A[1] + dy * 0.45 + h * 0.12, A[2] + dz * 0.45], P = [M[0] + sx * w, M[1], M[2] + sz * w], Q = [M[0] - sx * w, M[1], M[2] - sz * w];
  let nx = -dx * dy, ny = h * h + 0.001, nz = -dz * dy; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L; const uv = [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], ao = [0.62, 0.9, 1, 0.9];
  g.quad(A, P, B, Q, [nx, ny, nz], mt, uv, ao, tint); g.quad(A, Q, B, P, [-nx, -ny * 0.4, -nz], mt, uv, ao, tint * 0.82);
}
/** שיח מעל נקודה: n עלים, רדיוס R, גובה H, רוחב עלה w */
export function bush(g, x, y, z, n, R, H, w, mats = GREEN, o = {}) { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = i * 2.39996 + (o.seed || 0), r = R * (1 - t * 0.7) * (0.82 + ((i * 7) % 5) / 14), C = Math.cos(a), S = Math.sin(a), h = H * (0.18 + 0.82 * t) + (o.droop ? -R * o.droop * (1 - t) : 0), b = o.in ?? 0.25; leaf(g, [x + C * r * b, y + H * t * 0.45, z + S * r * b], [x + C * r, y + h, z + S * r], w * (1.1 - t * 0.35), mats[i % mats.length], 0.88 + ((i * 5) % 7) / 28); } }
/** ענף נופל עם עלים */
export function vine(g, x, y, z, len, w = 0.05, mats = GREEN, seed = 0, dx = 0, dz = 0) { const n = Math.max(3, Math.round(len / 0.085)); g.rod([x, y, z], [x + dx, y - len, z + dz], 0.004, mats[2] || mats[0], 3); for (let i = 0; i < n; i++) { const t = (i + 0.6) / n, a = i * 2.2 + seed, X = x + dx * t, Y = y - len * t, Z = z + dz * t; leaf(g, [X, Y, Z], [X + Math.cos(a) * w * 1.7, Y - w * 0.9, Z + Math.sin(a) * w * 1.7], w * 0.62, mats[i % mats.length], 0.9 + (i % 3) * 0.08); } }
export const SOIL = m('concrete', '#5a4230');
const potM = (c) => flat(c, { gloss: 0.25 });
export function pot(g, x, y, z, r, h, c = '#c8714a', seg = 12) { g.cyl(x, y, z, r * 0.74, r, h, potM(c), seg, { top: SOIL }); g.cyl(x, y + h * 0.84, z, r * 1.06, r * 1.08, h * 0.17, potM(c), seg, { noTop: true, bottom: true }); }
/** עציץ תלוי בחבלים: y — תחתית העציץ, len — אורך הענפים */
export function hangPot(K, x, z, y, o = {}) { const r = o.r || 0.15, len = o.len || 0.6, M = o.m || GREEN; here(K, [x, z, 0], (g) => { pot(g, 0, y, 0, r, r * 1.25, o.pot || '#e9e2d2', 10); for (let i = 0; i < 3; i++) { const a = i * 2.094; g.rod([Math.cos(a) * r, y + r * 1.2, Math.sin(a) * r], [0, y + 0.75, 0], 0.006, m('fabric', '#d9c49a'), 3); } g.rod([0, y + 0.75, 0], [0, K.R.h, 0], 0.007, m('fabric', '#d9c49a'), 3); bush(g, 0, y + r * 1.15, 0, o.n || 12, r * 1.9, 0.26, 0.055, M, { droop: 0.5, seed: o.seed }); const n = o.v ?? 6; for (let i = 0; i < n; i++) { const a = i * (6.283 / n) + (o.seed || 0); vine(g, Math.cos(a) * r, y + r * 1.2, Math.sin(a) * r, len * (0.55 + ((i * 3) % 5) / 9), 0.05, M, i, Math.cos(a) * 0.09, Math.sin(a) * 0.09); } }); }
/** צמח בעציץ על הרצפה או מדף: kind 'bush' | 'tall' | 'fern' | 'monstera' | 'tree' | 'herb' */
export function potPlant(K, p, o = {}) {
  const k = o.kind || 'bush', s = o.s || 1, r = (o.r || 0.17) * s, h = (o.ph || 0.3) * s, y0 = o.y || 0;
  return K.put(p, y0 ? 0 : r * 2, r * 2, 0.4, (g) => {
    pot(g, 0, 0, 0, r, h, o.pot); const M = o.m || GREEN;
    if (k === 'bush') bush(g, 0, h * 0.9, 0, o.n || 26, 0.32 * s, 0.5 * s, 0.075 * s, M); else if (k === 'herb') bush(g, 0, h * 0.9, 0, o.n || 16, 0.16 * s, 0.22 * s, 0.035 * s, M);
    else if (k === 'fern') bush(g, 0, h * 0.9, 0, o.n || 30, 0.5 * s, 0.5 * s, 0.05 * s, M, { droop: 0.35, in: 0.1 });
    else if (k === 'tall') { for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.1 * s; leaf(g, [Math.cos(a) * q * 0.4, h * 0.9, Math.sin(a) * q * 0.4], [Math.cos(a) * q * 1.6, h + (0.55 + (i % 4) * 0.13) * s, Math.sin(a) * q * 1.6], 0.045 * s, M[i % M.length]); } }
    else if (k === 'monstera') { for (let i = 0; i < 11; i++) { const a = i * 2.4, t = i / 11, R = (0.42 - t * 0.22) * s, H = h + (0.35 + t * 0.75) * s, C = Math.cos(a), S = Math.sin(a), b = [C * R * 0.55, H, S * R * 0.55]; g.rod([0, h * 0.9, 0], b, 0.009 * s, M[2], 3); leaf(g, b, [C * R * 1.35, H - 0.1 * s, S * R * 1.35], 0.15 * s, M[i % M.length]); } }
    else { const T = m('veneer', '#7a5a3a'), H = (o.th || 1.0) * s; g.cyl(0, h * 0.9, 0, 0.032 * s, 0.022 * s, H, T, 7); for (const [a, l] of [[0.4, 0.3], [2.5, 0.28], [4.4, 0.32]]) g.rod([0, h + H * 0.75, 0], [Math.cos(a) * l * s, h + H * 1.08, Math.sin(a) * l * s], 0.012 * s, T, 4); bush(g, 0, h + H * 0.72, 0, o.n || 46, 0.46 * s, 0.62 * s, 0.075 * s, M, { droop: 0.25, in: 0.45 }); if (o.fruit) for (let i = 0; i < 9; i++) { const a = i * 2.4 + 0.5; g.ball(Math.cos(a) * 0.33 * s, h + H * 0.85 + (i % 4) * 0.1 * s, Math.sin(a) * 0.33 * s, 0.042 * s, 0.046 * s, 0.042 * s, flat(o.fruit, { gloss: 0.4 }), 8, 5); } }
  }, { ...(y0 ? { y: y0, noCol: true, noShadow: true } : {}), a: 0.4 });
}
/** קיר ירוק: לוח עלים עם מאות עלים אמיתיים ופרחים */
export function greenWall(K, p, w, h, y, o = {}) { here(K, p, (g) => { const f = m('veneer', o.frame || '#c9a673'); g.box(0, y - 0.05, 0, w + 0.12, h + 0.1, 0.07, f, { bottom: true, ao: 1 }); g.plane(0, y, -0.04, w, h, m('leaf', '#4f8a45', { scale: 0.8 })); const nx = Math.round(w / (o.step || 0.2)), ny = Math.round(h / (o.step || 0.2)); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const q = i * 37 + j * 61, x = -w / 2 + ((i + 0.3 + ((q * 13) % 10) / 22) * w) / nx, yy = y + ((j + 0.4 + ((q * 7) % 10) / 22) * h) / ny, a = ((q * 29) % 63) / 10, k = 0.1 + ((q * 11) % 7) / 60, P = Math.sin(i * 0.9 + j * 0.5) > 0.35 ? OLIVE : GREEN; for (let n = 0; n < 2; n++) { const b = a + n * 2.6; leaf(g, [x, yy, -0.05], [x + Math.cos(b) * k, yy + Math.sin(b) * k * 0.6 - 0.05, -0.1 - ((q + n) % 4) * 0.025], k * 0.36, P[(q + n) % P.length], 0.85 + (q % 5) / 14); } if (q % 11 === 3) g.ball(x, yy, -0.15, 0.032, 0.032, 0.025, flat(['#f2c84b', '#e8794f', '#f4efe2', '#b98ad6'][q % 4]), 6, 4); } }); }

// ---------- כלים ----------
export function jug(g, x, y, z, s, mt = COPPER, o = {}) { g.cyl(x, y, z, 0.07 * s, 0.13 * s, 0.13 * s, mt, 10, { noTop: true }); g.cyl(x, y + 0.13 * s, z, 0.13 * s, 0.05 * s, 0.15 * s, mt, 10, { noTop: true }); g.cyl(x, y + 0.28 * s, z, 0.05 * s, 0.075 * s, 0.08 * s, mt, 10, { top: DARK }); if (o.handle !== false) { g.rod([x + 0.06 * s, y + 0.33 * s, z], [x + 0.17 * s, y + 0.27 * s, z], 0.012 * s, mt, 4); g.rod([x + 0.17 * s, y + 0.27 * s, z], [x + 0.12 * s, y + 0.13 * s, z], 0.012 * s, mt, 4); } }
export function bowl(g, x, y, z, r, mt, fruit) { g.cyl(x, y, z, r * 0.45, r, r * 0.5, mt, 14, { top: DARK }); if (fruit) for (let i = 0; i < 6; i++) { const a = i * 1.05, q = i ? r * 0.55 : 0; g.ball(x + Math.cos(a) * q, y + r * 0.58 + (i ? 0 : r * 0.25), z + Math.sin(a) * q, r * 0.3, r * 0.3, r * 0.3, flat(fruit[i % fruit.length], { gloss: 0.4 }), 8, 6); } }
/** מחבת או סיר תלוי על וו (מול הקיר) */
export function pan(g, x, y, z, r, mt = COPPER) { g.rod([x, y, z], [x, y - 0.2, z], 0.011, IRON, 4); const q = (a) => [x + Math.cos(a) * r, y - 0.2 - r + Math.sin(a) * r]; for (let i = 0; i < 12; i++) { const a = q((i * PI) / 6), b = q(((i + 1) * PI) / 6), n = ((i + 0.5) * PI) / 6; g.quad([b[0], b[1], z - 0.05], [a[0], a[1], z - 0.05], [x, y - 0.2 - r, z - 0.05], [x, y - 0.2 - r, z - 0.05], [0, 0.25, -0.97], mt, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], 1, i % 2 ? 1 : 0.93); g.quad([a[0], a[1], z + 0.01], [a[0], a[1], z - 0.05], [b[0], b[1], z - 0.05], [b[0], b[1], z + 0.01], [Math.cos(n), Math.sin(n), 0], mt, [[0, 0], [0.06, 0], [0.06, 0.1], [0, 0.1]]); } }
export function plates(g, x, y, z, n, c = '#f4f1e8', step = 0.25) { for (let i = 0; i < n; i++) { const X = x + i * step; g.cyl(X, y, z, 0.05, 0.1, 0.02, flat(c, { gloss: 0.5 }), 12); } }
/** ערימת ספרים שוכבת */
export function books(g, x, y, z, n, o = {}) { const C = o.c || ['#7a2f2a', '#23486e', '#2f6246', '#c79a3e', '#4b3a5e']; let h = y; for (let i = 0; i < n; i++) { const t = 0.03 + ((i * 7) % 3) * 0.012, w = 0.26 - ((i * 5) % 4) * 0.015; g.box(x + ((i * 3) % 3) * 0.008, h, z, w, t, 0.19, flat(C[(i + (o.s || 0)) % C.length], { gloss: 0.15 }), { bottom: !i }); g.box(x + ((i * 3) % 3) * 0.008 + 0.004, h + 0.006, z - 0.004, w, t - 0.012, 0.192, flat('#efe5cd'), { noTop: true }); h += t; } return h; }

// ---------- ציורים (קנבס) ----------
const sun = (g, x, y, r) => { g.fillStyle = '#f7c531'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#f7a531'; g.lineWidth = r * 0.22; for (let i = 0; i < 10; i++) { const a = i * 0.628; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25); g.lineTo(x + Math.cos(a) * r * 1.75, y + Math.sin(a) * r * 1.75); g.stroke(); } };
/** ציורי ילדים בעפרונות: בית, רכבת, סירה, עץ, מכונית, קשת */
export const kid = (k) => (g, w, h) => {
  g.fillStyle = ['#fffdf4', '#fdf6e3', '#f4fbff'][k % 3]; g.fillRect(0, 0, w, h); g.lineCap = 'round'; const S = (c, l) => { g.strokeStyle = c; g.lineWidth = w * (l || 0.025); }, L = (...p) => { g.beginPath(); g.moveTo(p[0] * w, p[1] * h); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] * w, p[i + 1] * h); g.stroke(); }, B = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(x * w, y * h, a * w, b * h); }, C = (c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x * w, y * h, r * w, 0, 7); g.fill(); };
  if (k === 0) { sun(g, w * 0.82, h * 0.2, w * 0.09); B('#8ccf6a', 0, 0.8, 1, 0.2); B('#f2a35a', 0.2, 0.45, 0.42, 0.38); g.fillStyle = '#d8473a'; g.beginPath(); g.moveTo(w * 0.13, h * 0.47); g.lineTo(w * 0.41, h * 0.2); g.lineTo(w * 0.69, h * 0.47); g.fill(); B('#7a4a2a', 0.36, 0.62, 0.11, 0.21); C('#7cc4ee', 0.28, 0.58, 0.045); C('#7cc4ee', 0.54, 0.58, 0.045); }
  else if (k === 1) { S('#6b6f76', 0.03); L(0.04, 0.8, 0.96, 0.8); B('#2f7fd1', 0.08, 0.42, 0.28, 0.3); B('#e8553a', 0.4, 0.5, 0.24, 0.22); B('#f2b93a', 0.68, 0.5, 0.24, 0.22); B('#2f7fd1', 0.12, 0.26, 0.09, 0.16); for (const x of [0.15, 0.29, 0.46, 0.58, 0.74, 0.86]) C('#2a2e33', x, 0.76, 0.045); C('#c3cad0', 0.22, 0.16, 0.05); C('#d6dbdf', 0.32, 0.1, 0.06); }
  else if (k === 2) { B('#5ab4e4', 0, 0.62, 1, 0.38); S('#2f86c4', 0.02); L(0.05, 0.75, 0.2, 0.71, 0.35, 0.75, 0.5, 0.71, 0.65, 0.75, 0.8, 0.71, 0.95, 0.75); g.fillStyle = '#c8452f'; g.beginPath(); g.moveTo(w * 0.22, h * 0.56); g.lineTo(w * 0.78, h * 0.56); g.lineTo(w * 0.66, h * 0.7); g.lineTo(w * 0.34, h * 0.7); g.fill(); S('#5a3a22'); L(0.5, 0.56, 0.5, 0.15); g.fillStyle = '#ffd14a'; g.beginPath(); g.moveTo(w * 0.53, h * 0.17); g.lineTo(w * 0.76, h * 0.5); g.lineTo(w * 0.53, h * 0.5); g.fill(); sun(g, w * 0.16, h * 0.18, w * 0.07); }
  else if (k === 3) { B('#93d06f', 0, 0.82, 1, 0.18); B('#7a4f2c', 0.45, 0.5, 0.1, 0.34); for (const [x, y, r] of [[0.5, 0.33, 0.2], [0.34, 0.42, 0.14], [0.66, 0.42, 0.14]]) C('#4ea34a', x, y, r); for (const [x, y] of [[0.4, 0.33], [0.55, 0.25], [0.62, 0.42], [0.48, 0.43], [0.32, 0.45]]) C('#e23b34', x, y, 0.035); C('#f28ab0', 0.15, 0.78, 0.04); C('#f7c531', 0.85, 0.78, 0.04); }
  else if (k === 4) { B('#9aa0a6', 0, 0.76, 1, 0.24); S('#ffffff', 0.02); L(0.08, 0.88, 0.25, 0.88); L(0.42, 0.88, 0.6, 0.88); L(0.76, 0.88, 0.92, 0.88); B('#e23b34', 0.14, 0.48, 0.72, 0.22); B('#e23b34', 0.3, 0.28, 0.4, 0.22); B('#bfe4f5', 0.34, 0.33, 0.14, 0.14); B('#bfe4f5', 0.52, 0.33, 0.14, 0.14); C('#2a2e33', 0.3, 0.71, 0.085); C('#2a2e33', 0.7, 0.71, 0.085); sun(g, w * 0.86, h * 0.16, w * 0.06); }
  else { ['#e23b34', '#f2902f', '#f7c531', '#4ea34a', '#2f7fd1', '#7d56b8'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = w * 0.05; g.beginPath(); g.arc(w * 0.5, h * 0.82, w * (0.42 - i * 0.05), PI, 0); g.stroke(); }); C('#e6eef4', 0.12, 0.82, 0.09); C('#e6eef4', 0.88, 0.82, 0.09); }
};
/** עיר עתיקה על הנהר — ציור שמן */
export const oldTown = (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#e9b36a'); l.addColorStop(0.5, '#f3dcae'); l.addColorStop(1, '#7fa6a8'); g.fillStyle = l; g.fillRect(0, 0, w, h); for (let i = 0; i < 13; i++) { const x = ((i * 0.083) % 1) * w, bw = w * (0.07 + ((i * 7) % 4) * 0.012), bh = h * (0.16 + ((i * 5) % 7) * 0.035), y = h * 0.64 - bh; g.fillStyle = ['#c79a63', '#b8875a', '#d9b47c', '#a87a52'][i % 4]; g.fillRect(x, y, bw, bh); g.fillStyle = '#5a4030'; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + bw * (0.25 + (k % 2) * 0.5), y + bh * (0.3 + k * 0.22), bw * 0.09, PI, 0); g.fill(); g.fillRect(x + bw * (0.25 + (k % 2) * 0.5) - bw * 0.09, y + bh * (0.3 + k * 0.22), bw * 0.18, bh * 0.09); } } g.fillStyle = '#4f7f86'; g.fillRect(0, h * 0.64, w, h); g.fillStyle = 'rgba(243,214,160,.55)'; for (let i = 0; i < 22; i++) g.fillRect(((i * 53) % 97) / 100 * w, h * (0.67 + (i % 9) * 0.035), w * 0.07, h * 0.008); g.fillStyle = '#a87a52'; g.beginPath(); g.moveTo(w * 0.3, h * 0.64); g.quadraticCurveTo(w * 0.5, h * 0.5, w * 0.72, h * 0.64); g.lineTo(w * 0.72, h * 0.6); g.quadraticCurveTo(w * 0.5, h * 0.45, w * 0.3, h * 0.6); g.fill(); };
/** איור בוטני: ענף עם עלים */
export const botanic = (k) => (g, w, h) => { g.fillStyle = '#f6f0df'; g.fillRect(0, 0, w, h); g.strokeStyle = '#5d7a48'; g.lineWidth = w * 0.014; g.beginPath(); g.moveTo(w * 0.5, h * 0.92); g.quadraticCurveTo(w * (0.42 + k * 0.05), h * 0.5, w * 0.52, h * 0.12); g.stroke(); for (let i = 0; i < 9; i++) { const y = h * (0.82 - i * 0.078), s = i % 2 ? 1 : -1; g.save(); g.translate(w * 0.49, y); g.rotate(s * (0.9 - i * 0.05)); g.fillStyle = ['#6f9a55', '#4f8a4a', '#8fae5e'][(i + k) % 3]; g.beginPath(); g.ellipse(0, -h * 0.1, w * (0.055 + (k % 2) * 0.03), h * 0.1, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = ['#d8653a', '#d9a13a', '#8a5fae'][k % 3]; for (const [x, y] of [[0.52, 0.12], [0.44, 0.18], [0.6, 0.17]]) { g.beginPath(); g.arc(w * x, h * y, w * 0.04, 0, 7); g.fill(); } };
/** קלף: עמודות של שורות (קישוט — בלי טקסט אמיתי) */
export const klaf = (cols, fill = 1) => (g, w, h) => { g.fillStyle = '#f0e2bd'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(160,120,60,.14)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(((i * 61) % 100) / 100 * w, ((i * 37) % 100) / 100 * h, h * 0.05, 0, 7); g.fill(); } const cw = w / cols; for (let c = 0; c < cols; c++) { const n = 16, x1 = w - c * cw - cw * 0.12, L = cw * 0.76; for (let i = 0; i < n; i++) { if ((c * n + i) / (cols * n) >= fill) return; let x = x1; const y = h * (0.12 + (i * 0.76) / n); g.fillStyle = '#2a211a'; let q = c * 31 + i * 17; while (x > x1 - L + 3) { const lw = L * (0.05 + ((q * 7) % 5) * 0.022); g.fillRect(x - lw, y, lw - L * 0.02, h * 0.022); if (q % 3) g.fillRect(x - lw, y, L * 0.014, h * 0.032); x -= lw; q += 3; } } } };
