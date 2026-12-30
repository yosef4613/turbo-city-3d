// עט לציור תפאורת החגים: צורות פשוטות במערכת מקומית, לתוך Geo של העיר (חומר החזיתות — בלי שיידר חדש).
// המקומי: r ימינה, y למעלה, f קדימה (הצד שהדבר פונה אליו, לפי heading של המשחק: ‏(sin h, −cos h)).
import { K } from '../materials.js';
import { col, mixCol } from '../geo.js';

const PL = [K.PLAIN, 0, 3, 0], GLOW = [K.GLOW, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0];
const cache = new Map();
export const C = (h) => { if (Array.isArray(h)) return h; let c = cache.get(h); if (!c) cache.set(h, (c = col(h))); return c; };
export const shade = (h, k) => mixCol(C(h), k < 0 ? [0, 0, 0] : [1, 1, 1], Math.abs(k));

export function createPen(g) {
  let X = 0, Y = 0, Z = 0, h = 0, c = 1, s = 0, par = PL;
  const W = (r, y, f) => [X + c * r + s * f, Y + y, Z + s * r - c * f];
  const N = (r, y, f) => [c * r + s * f, y, s * r - c * f];
  const pen = {
    g,
    at(x, y, z, heading = 0) { X = x; Y = y; Z = z; h = heading; c = Math.cos(h); s = Math.sin(h); return pen; },
    // סוג המשטח לצורות הבאות: 'glow' זוהר תמיד · 'lamp' נדלק בלילה · בלי — צבע רגיל
    mat(m) { par = m === 'glow' ? GLOW : m === 'lamp' ? LAMP : Array.isArray(m) ? m : PL; return pen; },
    world: (r, f) => { const p = W(r, 0, f); return { x: p[0], z: p[2] }; },
    // פאה שפונה אל out (מקומי); הסדר של הנקודות לא משנה
    face(a, b, d, e, out, color) {
      const A = W(...a), B = W(...b), D = W(...d), E = W(...e), o = N(...out);
      const ux = D[0] - A[0], uy = D[1] - A[1], uz = D[2] - A[2], vx = E[0] - B[0], vy = E[1] - B[1], vz = E[2] - B[2];
      const dot = (uy * vz - uz * vy) * o[0] + (uz * vx - ux * vz) * o[1] + (ux * vy - uy * vx) * o[2];
      if (dot >= 0) g.quadAuto(A, B, D, E, C(color), par); else g.quadAuto(A, E, D, B, C(color), par);
      return pen;
    },
    tri(a, b, d, color, both = true) { const A = W(...a), B = W(...b), D = W(...d); g.triAuto(A, B, D, C(color), par); if (both) g.triAuto(A, D, B, C(color), par); return pen; },
    /** לוח דק משני הצדדים (בד, שלט) */
    sheet(a, b, d, e, color, back = color) { const A = W(...a), B = W(...b), D = W(...d), E = W(...e); g.quadAuto(A, B, D, E, C(color), par); g.quadAuto(A, E, D, B, C(back), par); return pen; },
    /** תיבה: מרכז הבסיס (r, f), תחתית y; רוחב, גובה, עומק. rot — סיבוב נוסף */
    box(r, y, f, w, hh, d, color, o = {}) { const p = W(r, y, f); g.box(p[0], p[1], p[2], w, d, hh, h + (o.rot || 0), C(color), par, { topCol: o.top ? C(o.top) : null, noTop: o.noTop, bottom: o.bottom }); return pen; },
    cyl(r, y, f, r0, r1, hh, color, seg = 8, o = {}) { const p = W(r, y, f); g.cyl(p[0], p[1], p[2], r0, r1, hh, seg, C(color), par, { smooth: true, topCol: o.top ? C(o.top) : null, noTop: o.noTop }); return pen; },
    beam(a, b, t, color) { const A = W(...a), B = W(...b); g.beam(...A, ...B, t, C(color), par); return pen; },
    /** כדור (sy — מעוך לגובה) */
    ball(r, y, f, R, color, seg = 7, rings = 4, sy = 1) {
      const q = (i, j) => { const a = (i / seg) * Math.PI * 2, b = (j / rings - 0.5) * Math.PI, k = Math.cos(b) * R; return [r + Math.cos(a) * k, y + Math.sin(b) * R * sy, f + Math.sin(a) * k]; };
      for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
        const A = q(i, j), B = q(i + 1, j), D = q(i + 1, j + 1), E = q(i, j + 1), m = [(A[0] + D[0]) / 2 - r, ((A[1] + D[1]) / 2 - y) / sy, (A[2] + D[2]) / 2 - f];
        if (j === 0) { const T = [W(...A), W(...D), W(...E)]; triOut(T, N(...m), color); } else if (j === rings - 1) { const T = [W(...A), W(...B), W(...D)]; triOut(T, N(...m), color); } else pen.face(A, B, D, E, m, color);
      }
      return pen;
    },
    /** גוף סיבוב חלק: profile — [[רדיוס, גובה, צבע], …] מלמטה למעלה; נורמל לכל קודקוד, בלי פאות. bump(a) — עיוות עדין של הרדיוס */
    lathe(r, y, f, profile, seg = 24, bump = null, tint = null) {
      const n = profile.length, pt = (i, j) => { const a = (i / seg) * 6.2832, [R, yy, q] = profile[j], k = R * (bump ? bump(a, j / (n - 1)) : 1); return [Math.cos(a) * k, yy, Math.sin(a) * k, C(q)]; };
      const nr = profile.map((p, j) => { const A = profile[Math.max(0, j - 1)], B = profile[Math.min(n - 1, j + 1)], dr = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dr, dy) || 1; return [dy / L, -dr / L]; });
      const put = (i, j) => { const p = pt(i, j), a = (i / seg) * 6.2832, w = W(r + p[0], y + p[1], f + p[2]), m = N(Math.cos(a) * nr[j][0], nr[j][1], Math.sin(a) * nr[j][0]), q = tint ? mixCol(p[3], tint[0], tint[1](a, j / (n - 1))) : p[3]; g.v(w[0], w[1], w[2], m[0], m[1], m[2], q[0], q[1], q[2], 0, 0, par[0], par[1], par[2], par[3]); };
      for (let j = 0; j + 1 < n; j++) for (let i = 0; i < seg; i++) { put(i, j); put(i, j + 1); put(i + 1, j + 1); put(i, j); put(i + 1, j + 1); put(i + 1, j); }
      return pen;
    },
    /** תפוח: כדור חלק עם שקע למעלה ולמטה, גבעול ועלה */
    apple(r, y, f, R, red = '#C4261F', blush = '#E3A83C') {
      const P = [], n = 22;
      for (let j = 0; j <= n; j++) { const t = Math.PI * (1 - j / n), k = Math.sin(t), R0 = R * k * (1 + 0.09 * Math.cos(t)), dip = Math.exp(-Math.pow(R0 / (0.34 * R), 2)), Y = R * 0.93 * Math.cos(t) + (t < 1.57 ? -0.34 : 0.15) * R * dip; P.push([j === 0 || j === n ? 0 : R0, Y, mixCol(C(red), C(t < 1.57 ? blush : '#8E1B17'), t < 1.57 ? Math.min(0.75, dip * 0.95) : 0.35 * (1 - k))]); }
      pen.lathe(r, y, f, P, 30, (a, v) => 1 + 0.022 * Math.cos(a * 5) * (1 - v), [C(blush), (a, v) => 0.22 * Math.max(0, Math.sin(a * 7) * Math.sin(a * 3 + 1)) * v + 0.16 * Math.max(0, Math.cos(a - 0.9)) * Math.sin(Math.PI * v)]);
      const top = y + R * 0.6; let p = [r, top, f]; // גבעול מתעקל
      for (let i = 1; i <= 5; i++) { const t = i / 5, q = [r + 0.16 * R * t * t, top + 0.72 * R * t, f]; pen.beam(p, q, R * (0.075 + (i === 5 ? 0.03 : 0)), '#5E4026'); p = q; }
      // עלה מקומר עם קפל באמצע
      const G = ['#6FAE45', '#4F8E36'], b = [r + 0.05 * R, top + 0.4 * R, f], at = (t, s) => { const w = Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.36 * R; return [b[0] + t * 0.98 * R, b[1] + Math.sin(t * 2.5) * 0.3 * R + Math.abs(s) * 0.07 * R, b[2] + s * w + 0.1 * R * t]; };
      for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const c0 = shade(G[s > 0 ? 0 : 1], -0.12 * (1 - i / 8)); pen.sheet(at(i / 8, 0), at((i + 1) / 8, 0), at((i + 1) / 8, s), at(i / 8, s), c0, shade(c0, -0.2)); }
      return pen;
    },
    /** טבעת שוכבת (סופגנייה, כתר): R רדיוס, t עובי */
    ring(r, y, f, R, t, color, seg = 10) {
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * 6.2832, b = ((i + 1) / seg) * 6.2832, m = (a + b) / 2, P = (k, rr, yy) => [r + Math.cos(k) * rr, y + yy, f + Math.sin(k) * rr], o = [Math.cos(m), 0, Math.sin(m)];
        pen.face(P(a, R, 0), P(b, R, 0), P(b, R, t), P(a, R, t), o, color).face(P(a, R - t, 0), P(b, R - t, 0), P(b, R - t, t), P(a, R - t, t), [-o[0], 0, -o[2]], color)
          .face(P(a, R, t), P(b, R, t), P(b, R - t, t), P(a, R - t, t), [0, 1, 0], color);
      }
      return pen;
    },
    /** להבה: שני מעוינים מצטלבים. נרשמת ב-flames אם נתנו רשימה (index.js צובע לפי יום החג) */
    flame(r, y, f, k, color = '#FFC24A', flames = null, id = 0) {
      const old = par; par = flames ? LAMP : GLOW; const from = g.count;
      for (const [a, b] of [[1, 0], [0, 1]]) { const q = [[r, y, f], [r + a * k * 0.32, y + k * 0.42, f + b * k * 0.32], [r, y + k, f], [r - a * k * 0.32, y + k * 0.42, f - b * k * 0.32]]; pen.sheet(...q, color); }
      par = old; if (flames) flames.push([from, g.count, id]);
      return pen;
    },
    // ---------- חפצים ----------
    table(r, f, w, d, cloth = '#F4EFE2', hh = 0.86) {
      pen.box(r, 0, f, w, hh, d, cloth, { top: shade(cloth, 0.25) });
      return pen.box(r, 0.05, f, w + 0.02, 0.12, d + 0.02, shade(cloth, -0.35), { noTop: true });
    },
    /** דוכן עם גג בד מפוספס. הלקוחות בצד f */
    stall(r, f, w, c1, c2 = '#FFF8EA', wood = '#A9774A') {
      const d = 1.7, y0 = 2.75, y1 = 2.2, n = Math.max(4, Math.round(w / 0.55));
      pen.box(r, 0, f, w, 0.92, 0.9, wood, { top: shade(wood, 0.25) }).box(r, 0.2, f + 0.46, w - 0.2, 0.5, 0.03, c1);
      for (const k of [-1, 1]) { pen.box(r + (k * (w - 0.1)) / 2, 0, f + 0.55, 0.08, y1 + 0.1, 0.08, '#6F4C2C', { noTop: true }).box(r + (k * (w - 0.1)) / 2, 0, f - 0.9, 0.08, y0, 0.08, '#6F4C2C', { noTop: true }); }
      for (let i = 0; i < n; i++) {
        const a = r - w / 2 - 0.12 + ((w + 0.24) * i) / n, b = a + (w + 0.24) / n, q = i % 2 ? c2 : c1;
        pen.sheet([a, y0, f - 1], [b, y0, f - 1], [b, y1, f + d - 0.6], [a, y1, f + d - 0.6], q, shade(q, -0.3)).sheet([a, y1, f + d - 0.6], [b, y1, f + d - 0.6], [b, y1 - 0.24, f + d - 0.58], [a, y1 - 0.24, f + d - 0.58], q);
      }
      return pen;
    },
    crate(r, y, f, w, d, fruit, seed = 1, wood = '#B98A52') {
      pen.box(r, y, f, w, 0.2, d, wood, { top: '#6B4B2A' });
      const nx = Math.max(2, Math.round(w / 0.17)), nz = Math.max(2, Math.round(d / 0.17));
      if (fruit) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const c2 = Array.isArray(fruit) && typeof fruit[0] === 'string' ? fruit[(i * 3 + j * 5 + seed) % fruit.length] : fruit; pen.ball(r - w / 2 + (w * (i + 0.5)) / nx, y + 0.24 + ((i * 7 + j * 3 + seed) % 3) * 0.02, f - d / 2 + (d * (j + 0.5)) / nz, 0.085, c2, 5, 3); }
      return pen;
    },
    pot(r, y, f, k, color = '#B5653A') { return pen.cyl(r, y, f, 0.16 * k, 0.22 * k, 0.3 * k, color, 8, { top: '#4A3424' }); },
    flowers(r, y, f, k, colors, seed = 1) {
      for (let i = 0; i < 6; i++) pen.ball(r + Math.cos(i * 1.05 + seed) * 0.17 * k, y + 0.08 * k + (i % 3) * 0.06 * k, f + Math.sin(i * 1.05 + seed) * 0.17 * k, 0.13 * k, i % 2 ? '#4E8B3A' : '#6BA84A', 5, 3);
      for (let i = 0; i < 7; i++) pen.ball(r + Math.cos(i * 0.9 + seed * 2) * 0.2 * k * (i ? 1 : 0), y + (0.24 + (i % 3) * 0.05) * k, f + Math.sin(i * 0.9 + seed * 2) * 0.2 * k * (i ? 1 : 0), 0.075 * k, colors[(i + seed) % colors.length], 5, 3);
      return pen;
    },
    tree(r, y, f, k, leaf = '#5E9A3E') { pen.cyl(r, y, f, 0.04 * k, 0.025 * k, 1.1 * k, '#6B4A2C', 5); pen.ball(r, y + 1.25 * k, f, 0.38 * k, leaf, 7, 4).ball(r + 0.2 * k, y + 1.05 * k, f + 0.1 * k, 0.24 * k, shade(leaf, -0.15), 6, 3); return pen.ball(r - 0.18 * k, y + 1.45 * k, f - 0.08 * k, 0.24 * k, shade(leaf, 0.12), 6, 3); },
    pole(r, f, hh, color = '#3A4148') { return pen.cyl(r, 0, f, 0.16, 0.1, 0.35, color, 8).cyl(r, 0, f, 0.055, 0.045, hh, color, 6); },
    /** שרשרת בין שתי נקודות: 'bulbs' נורות, 'flags' דגלונים, 'leaves' ענפים */
    chain(a, b, kind, colors, sag = 0.8) {
      const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(3, Math.round(L / (kind === 'flags' ? 0.62 : 0.9))), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
      const old = par, seg = Math.max(3, Math.round(L / 3));
      par = PL; for (let i = 0; i < seg; i++) pen.beam(at(i / seg), at((i + 1) / seg), 0.025, kind === 'leaves' ? '#4B7A34' : '#2B3034');
      for (let i = 0; i < n; i++) {
        const p = at((i + 0.5) / n), q = colors[i % colors.length];
        if (kind === 'bulbs' || kind === 'dark') { par = kind === 'dark' ? PL : GLOW; bulb(p[0], p[1] - 0.12, p[2], kind === 'dark' ? '#8E8B82' : q); par = PL; } else if (kind === 'flags') { const e = at(i / n), k = at((i + 1) / n), m = [(e[0] + k[0]) / 2, (e[1] + k[1]) / 2 - 0.52, (e[2] + k[2]) / 2]; pen.tri(e, k, m, q); } else { pen.ball(p[0], p[1], p[2], 0.2, i % 2 ? '#4E8B3A' : '#6BA84A', 5, 3); if (i % 2) pen.ball(p[0], p[1] - 0.2, p[2], 0.1, q, 5, 3); }
      }
      par = old; return pen;
    },
    balloons(r, f, colors, y = 2.1) { colors.forEach((q, i) => { const a = i * 2.4, R = 0.28 + (i % 2) * 0.12, p = [r + Math.cos(a) * R, y + (i % 3) * 0.3, f + Math.sin(a) * R]; pen.beam([r, 0.9, f], p, 0.012, '#DDDDDD').ball(p[0], p[1] + 0.2, p[2], 0.21, q, 7, 5, 1.2); }); return pen; },
    /** משלוח מנות: סלסלה עטופה בצלופן עם סרט */
    basket(r, y, f, k, ribbon = '#D8342C', seed = 0) {
      const S = ['#F2C14E', '#7A3FA0', '#2F8FD6', '#E86A92', '#5FA84B'];
      pen.cyl(r, y, f, 0.2 * k, 0.26 * k, 0.2 * k, '#B07A3E', 8, { top: '#7A5228' });
      for (let i = 0; i < 4; i++) pen.box(r + Math.cos(i * 1.6 + seed) * 0.11 * k, y + 0.18 * k, f + Math.sin(i * 1.6 + seed) * 0.11 * k, 0.11 * k, (0.2 + (i % 2) * 0.1) * k, 0.09 * k, S[(i + seed) % 5], { rot: i });
      pen.cyl(r, y + 0.2 * k, f, 0.25 * k, 0.03 * k, 0.42 * k, shade(S[(seed + 2) % 5], 0.75), 6, { noTop: true });
      return pen.ball(r, y + 0.64 * k, f, 0.075 * k, ribbon, 6, 4).ball(r + 0.09 * k, y + 0.67 * k, f, 0.055 * k, ribbon, 5, 3).ball(r - 0.09 * k, y + 0.67 * k, f, 0.055 * k, ribbon, 5, 3);
    },
    basketLite(r, y, f, k, ribbon, seed = 0) { pen.cyl(r, y, f, 0.2 * k, 0.26 * k, 0.2 * k, '#B07A3E', 5, { noTop: true }).cyl(r, y + 0.2 * k, f, 0.25 * k, 0.03 * k, 0.42 * k, shade(['#7A3FA0', '#2F8FD6', '#E86A92'][seed % 3], 0.6), 5, { noTop: true }); return pen.box(r, y + 0.58 * k, f, 0.24 * k, 0.09 * k, 0.07 * k, ribbon, { rot: 0.3 }); },
    /** חנוכייה: רוחב w, גובה הקנים; flames — רשימת הלהבות לצביעה לפי היום */
    menorah(r, y, f, w, color, flames, o = {}) {
      const t = o.t || w * 0.035, H = w * 0.62, st = w / 9;
      pen.cyl(r, y, f, w * 0.2, w * 0.13, t * 1.6, color, o.seg || 8).cyl(r, y, f, t * 0.8, t * 0.7, H, color, o.seg || 6);
      for (let i = 1; i <= 4; i++) {
        const R = st * i, yb = y + H - 0.0 - R * 0.95; let p = [r - R, y + H, f]; const n = o.arc || 5;
        // קשת לכל זוג קנים: מהקנה השמאלי, דרך הגזע, אל הימני
        for (let k = 1; k <= n * 2; k++) { const a = Math.PI + (Math.PI * k) / (n * 2), q = [r + Math.cos(a) * R, y + H + Math.sin(a) * (y + H - yb), f]; pen.beam(p, q, t, color); p = q; }
      }
      for (let i = 0; i < 9; i++) { const x = r + (i - 4) * st, up = i === 4 ? st * 0.9 : 0; if (up) pen.cyl(x, y + H, f, t * 0.8, t * 0.8, up, color, 5); pen.cyl(x, y + H + up, f, t * 0.7, t * 1.5, t * 1.8, color, o.seg || 6); pen.flame(x, y + H + up + t * 1.9, f, st * 0.85, '#FFB73A', flames, i === 4 ? 0 : i < 4 ? i + 1 : i); }
      return pen;
    },
    /** חנוכייה שטוחה לחלון ולדלת (~50 משולשים): צללית מוזהבת ולהבות */
    menorahLite(r, y, f, w, color, flames) {
      const H = w * 0.62, st = w / 9, t = st * 0.3, o = [0, 0, 1], q = (x0, x1, y0, y1) => pen.face([r + x0, y + y0, f], [r + x1, y + y0, f], [r + x1, y + y1, f], [r + x0, y + y1, f], o, color);
      q(-st * 1.6, st * 1.6, 0, t * 1.6); q(-t / 2, t / 2, 0, H + st * 0.8);
      for (let i = 1; i <= 4; i++) { const R = st * i, b = H - R * 0.62; pen.face([r - R * 0.72, y + b, f], [r + R * 0.72, y + b, f], [r + R * 0.72, y + b + t, f], [r - R * 0.72, y + b + t, f], o, color); for (const k of [-1, 1]) pen.face([r + k * R * 0.72, y + b, f], [r + k * R * 0.72, y + b + t, f], [r + k * (R - t / 2), y + H, f], [r + k * (R + t / 2), y + H, f], o, color); }
      const old = par; par = LAMP;
      for (let i = 0; i < 9; i++) { const x = r + (i - 4) * st, y0 = y + H + (i === 4 ? st * 0.8 : 0), k = st * 1.6, from = g.count; pen.face([x, y0, f + 0.01], [x + k * 0.3, y0 + k * 0.42, f + 0.01], [x, y0 + k, f + 0.01], [x - k * 0.3, y0 + k * 0.42, f + 0.01], o, '#FFC24A'); flames.push([from, g.count, i === 4 ? 0 : i < 4 ? i + 1 : i]); }
      par = old; return pen;
    },
    /** סוכה: רוחב, עומק, גובה. סכך עם ענפים, דפנות בד, קישוטים; הפתח בצד f */
    sukkah(r, y, f, w, d, hh, cloth, o = {}) {
      const wood = '#8C6238', w2 = w / 2, d2 = d / 2, t = Math.max(0.05, w * 0.02);
      for (const a of [-1, 1]) for (const b of [-1, 1]) pen.box(r + a * w2, y, f + b * d2, t * 1.6, hh, t * 1.6, wood, { noTop: true });
      const pan = (a, b, q) => { const n = o.simple ? 1 : 3; for (let i = 0; i < n; i++) { const p0 = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n], p1 = [a[0] + ((b[0] - a[0]) * (i + 1)) / n, a[1] + ((b[1] - a[1]) * (i + 1)) / n]; pen.sheet([p0[0], y + 0.08, p0[1]], [p1[0], y + 0.08, p1[1]], [p1[0], y + hh * 0.93, p1[1]], [p0[0], y + hh * 0.93, p0[1]], i % 2 ? shade(q, 0.35) : q); } };
      if (!o.part || o.part >= 1) pan([r - w2, f - d2], [r + w2, f - d2], cloth);
      if (!o.part || o.part >= 2) { pan([r - w2, f - d2], [r - w2, f + d2], cloth); pan([r + w2, f - d2], [r + w2, f + d2], cloth); if (!o.simple) for (const k of [-1, 1]) pan([r + k * w2, f + d2], [r + k * w2 * 0.42, f + d2], cloth); }
      if (!o.part || o.part >= 3) {
        const n = o.simple ? 3 : Math.max(5, Math.round(w / 0.4));
        for (let i = 0; i < n; i++) { const x = r - w2 + (w * (i + 0.5)) / n, q = ['#4E8B3A', '#6B9E44', '#3F7A33'][i % 3]; pen.box(x, y + hh + (i % 2) * 0.05, f, (w / n) * 0.92, 0.1, d + 0.5 + (i % 3) * 0.12, q, { bottom: true }); if (!o.simple) pen.sheet([x - 0.12, y + hh + 0.03, f + d2 + 0.25], [x + 0.12, y + hh + 0.03, f + d2 + 0.25], [x + 0.03, y + hh - 0.32, f + d2 + 0.42], [x - 0.03, y + hh - 0.32, f + d2 + 0.42], q); }
      }
      if (!o.simple && (!o.part || o.part >= 4)) {
        pen.chain([r - w2, y + hh - 0.1, f - d2 + 0.12], [r + w2, y + hh - 0.1, f - d2 + 0.12], 'flags', ['#E2504A', '#F2C14E', '#3F8FD0', '#5FA84B'], 0.25);
        for (let i = 0; i < 5; i++) pen.ball(r - w2 * 0.7 + (w * 0.7 * i) / 4, y + hh - 0.32 - (i % 2) * 0.12, f, 0.1, ['#D8342C', '#F2A93B', '#7A3FA0'][i % 3], 6, 4);
        pen.table(r, f - d2 * 0.2, w * 0.55, d * 0.34, '#FFFFFF', 0.74);
      }
      return pen;
    },
  };
  // נורה של שרשרת: שמונה משולשים — מאות מהן בכיכר
  function bulb(r, y, f, color) { const k = 0.115, h2 = 0.15, P = [[k, 0], [0, k], [-k, 0], [0, -k]]; for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], A = W(r + a[0], y, f + a[1]), B = W(r + b[0], y, f + b[1]), o = N(a[0] + b[0], 0, a[1] + b[1]); triOut([A, B, W(r, y + h2, f)], o, color); triOut([A, B, W(r, y - h2, f)], o, color); } }
  function triOut(T, o, color) {
    const [A, B, D] = T, ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2];
    const dot = (uy * vz - uz * vy) * o[0] + (uz * vx - ux * vz) * o[1] + (ux * vy - uy * vx) * o[2];
    if (dot >= 0) g.triAuto(A, B, D, C(color), par); else g.triAuto(A, D, B, C(color), par);
  }
  return pen;
}
