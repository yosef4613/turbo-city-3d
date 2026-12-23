// צורות עזר לחנויות של סבב 5: כובעים · תיקים ומזוודות · כלי בית (לא חדר — אין export default, ולכן לא נרשם).
// כל צורה עומדת על y (הבסיס), פונה ל-‎-z, ונמדדת במטרים. מספר המשולשים כתוב ליד כל אחת: חדר שלם — עד 8,000.
import { S } from '../material.js';
import { shade } from '../geom.js';
import { Q } from './shapes_r1.js';
const TAU = Math.PI * 2;

/** מגבעת (כ-90 משולשים): שוליים אליפטיים שמתעקלים בצדדים, סרט, כתר עם קפל. o: {s, band, brim, round, up} */
export function hat(K, x, y, z, c, o = {}) {
  const s = o.s || 1, n = o.seg || 9, bw = (o.brim || 0.055) * s, H = (o.h || 0.135) * s, rx = 0.082 * s, rz = 0.1 * s, up = (o.up == null ? 0.02 : o.up) * s, band = o.band || shade(c, 0.35), top = shade(c, 1.35), k = o.k == null ? S.fabric : o.k;
  const P = (i, m, yy) => { const a = i / n * TAU; return [x + Math.sin(a) * rx * m, y + yy, z - Math.cos(a) * rz * m]; };
  const B = (i) => { const a = i / n * TAU, m = 1 + bw / ((rx + rz) / 2), sd = Math.abs(Math.sin(a)); return [x + Math.sin(a) * rx * m, y + 0.004 + up * sd * sd - 0.006 * s * Math.max(0, Math.cos(a)), z - Math.cos(a) * rz * m]; };
  const y1 = 0.036 * s, y0 = 0.004;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * TAU, out = [Math.sin(a), 0, -Math.cos(a)];
    Q(K, P(i, 1, y0), P(i + 1, 1, y0), B(i + 1), B(i), [0, 1, 0], shade(c, 1.12), k, [0.6, 0.6, 1, 1]);
    Q(K, P(i, 1.012, y0), P(i + 1, 1.012, y0), P(i + 1, 1.0, y1), P(i, 1.0, y1), out, band, S.gloss, [0.7, 0.7, 1, 1]);
    Q(K, P(i, 0.99, y1), P(i + 1, 0.99, y1), P(i + 1, 0.84, H), P(i, 0.84, H), out, c, k, [0.8, 0.8, 1, 1]);
    const C = (j) => { const a2 = j / n * TAU; return [x, y + (o.round ? H + 0.018 * s : H - 0.026 * s), z - Math.cos(a2) * rz * 0.55]; };
    Q(K, P(i, 0.84, H), P(i + 1, 0.84, H), C(i + 1), C(i), [0, 1, 0], top, k, o.round ? 1 : [1, 1, 0.62, 0.62]);
  }
}
/** כובע מצחייה (כ-60) */
export function cap(K, x, y, z, c, o = {}) {
  const s = o.s || 1, r = 0.092 * s; K.ball(x, y, z, r, c, S.fabric, { seg: 8, rings: 3, half: true, sy: 1.12, sz: 1.12 });
  const v = o.visor || shade(c, 0.72), n = 5, P = (i, m, dy) => { const a = -1.0 + 2.0 * i / n; return [x + Math.sin(a) * r * (1 + (m - 1) * 0.3), y + dy, z - Math.cos(a) * r * 1.12 * m]; };
  for (let i = 0; i < n; i++) Q(K, P(i, 0.96, 0.012 * s), P(i + 1, 0.96, 0.012 * s), P(i + 1, 1.72, -0.002 * s), P(i, 1.72, -0.002 * s), [0, 1, 0], v, S.fabric, [0.7, 0.7, 1, 1]);
  K.box(x - 0.012 * s, y + 0.045 * s, z - r * 1.13, x + 0.012 * s, y + 0.07 * s, z - r * 0.9, o.mark || '#f2d58a', S.gloss, { skip: 'k' });
}
/** כיפה (כ-50): על כרית או בערימה */
export function kippah(K, x, y, z, c, o = {}) { const s = o.s || 1; K.ball(x, y, z, 0.085 * s, c, S.fabric, { seg: 8, rings: 2, half: true, sy: 0.55 }); if (o.rim) K.cyl(x, y, z, 0.088 * s, 0.01, o.rim, S.fabric, { seg: 10, caps: '' }); }
/** קופסת כובעים עגולה (כ-50) */
export function hatbox(K, x, y, z, r, h, c, lid) { K.cyl(x, y, z, r, h, c, S.gloss, { seg: 11, caps: '' }); K.cyl(x, y + h - 0.05, z, r + 0.008, 0.055, lid, S.gloss, { seg: 11 }); }
/** ראש עץ לעיצוב כובע (לא דמות): גוש עגול על רגל קצרה */
export function block(K, x, y, z, c = '#b98a55') { K.cyl(x, y, z, 0.07, 0.03, shade(c, 0.6), S.wood, { seg: 7 }); K.cyl(x, y + 0.03, z, 0.03, 0.07, shade(c, 0.8), S.wood, { seg: 5, caps: '' }); K.cyl(x, y + 0.1, z, 0.082, 0.08, c, S.wood, { seg: 8, caps: 'b' }); K.ball(x, y + 0.18, z, 0.082, c, S.wood, { seg: 8, rings: 2, half: true, sy: 0.6 }); }

/** מזוודה קשיחה (כ-90): צלעות, פינות, גלגלים וידית. w×h×d; o: {lie — שוכבת, handle, tag} */
export function suitcase(K, x, y, z, w, h, d, c, o = {}) {
  const { geo } = K, b = 0.03, wy = o.lie ? 0 : 0.045, hx = w / 2, hz = d / 2, dk = shade(c, 0.6), y0 = y + wy, y1 = y + wy + h;
  geo.box(x - hx, y0 + b, z - hz, x + hx, y1 - b, z + hz, c, S.gloss, { aoB: 0.72 }); geo.box(x - hx + b, y0, z - hz + 0.012, x + hx - b, y1, z + hz - 0.012, c, S.gloss, { aoB: 0.72 });
  const n = Math.max(3, Math.round(w / 0.1)); for (let i = 0; i < n; i++) { const X = x - hx + b * 1.4 + (w - b * 2.8) * (i + 0.5) / n; geo.box(X - 0.012, y0 + b * 1.6, z - hz - 0.011, X + 0.012, y1 - b * 1.6, z - hz, shade(c, 1.18), S.gloss, { skip: 'kb' }); }
  geo.box(x - hx - 0.003, y0 + b, z - 0.008, x + hx + 0.003, y1 + 0.004, z + 0.008, dk, S.metal, { skip: 'b' });
  if (!o.lie) { for (const s of [-1, 1]) geo.box(x + s * (hx - 0.05) - 0.02, y, z - hz + 0.03, x + s * (hx - 0.05) + 0.02, y + wy, z + hz - 0.03, '#17191c', S.gloss, { skip: 'tb' }); if (o.handle) { const H = y1 + o.handle; for (const s of [-1, 1]) geo.box(x + s * w * 0.2 - 0.008, y1, z + hz * 0.5, x + s * w * 0.2 + 0.008, H, z + hz * 0.5 + 0.014, '#c3c9ce', S.metal, { skip: 'tb' }); geo.box(x - w * 0.24, H, z + hz * 0.5 - 0.012, x + w * 0.24, H + 0.03, z + hz * 0.5 + 0.026, '#17191c', S.gloss); } }
  geo.box(x - 0.07, y1, z - 0.014, x + 0.07, y1 + 0.028, z + 0.014, '#17191c', S.gloss);
  if (o.tag) geo.box(x + hx * 0.45, y1 - 0.12, z - hz - 0.02, x + hx * 0.45 + 0.05, y1 - 0.03, z - hz - 0.012, o.tag, S.plain, { skip: 'k' });
}
/** תיק עור עם שתי ידיות ודש (כ-60) */
export function satchel(K, x, y, z, w, h, d, c, o = {}) {
  const { geo } = K, dk = shade(c, 0.62), br = '#d9b25a'; geo.box(x - w / 2, y, z - d / 2, x + w / 2, y + h * 0.9, z + d / 2, c, S.gloss, { aoB: 0.62 }); geo.box(x - w / 2 + 0.015, y + h * 0.9, z - d / 2 + 0.02, x + w / 2 - 0.015, y + h, z + d / 2 - 0.02, shade(c, 0.85), S.gloss);
  geo.box(x - w / 2 - 0.004, y + h * 0.45, z - d / 2 - 0.012, x + w / 2 + 0.004, y + h * 0.93, z - d / 2, shade(c, 1.14), S.gloss, { skip: 'k' }); for (const s of [-1, 1]) { geo.box(x + s * w * 0.27 - 0.012, y + h * 0.2, z - d / 2 - 0.018, x + s * w * 0.27 + 0.012, y + h * 0.95, z - d / 2 - 0.01, dk, S.gloss, { skip: 'k' }); geo.box(x + s * w * 0.27 - 0.018, y + h * 0.36, z - d / 2 - 0.024, x + s * w * 0.27 + 0.018, y + h * 0.44, z - d / 2 - 0.016, br, S.gloss, { skip: 'k' }); }
  const hy = y + h, R = o.handle || 0.075; let p = null; for (let i = 0; i <= 5; i++) { const a = Math.PI * i / 5, q = [x - Math.cos(a) * w * 0.2, hy + Math.sin(a) * R, z]; if (p) geo.rod(p, q, 0.011, dk, S.gloss, { seg: 4 }); p = q; }
}

/** סיר (כ-70): ידיות ומכסה. */
export function pot(K, x, y, z, r, h, c, o = {}) { const { geo } = K, k = o.k == null ? S.gloss : o.k; geo.cyl(x, y, z, r * 0.94, h, c, k, { seg: 12, r2: r, caps: o.lid === 0 ? '' : 't', aoB: 0.7 }); for (const s of [-1, 1]) geo.box(x + s * r, y + h * 0.7, z - r * 0.28, x + s * (r + 0.035), y + h * 0.82, z + r * 0.28, o.hc || '#22262a', S.gloss, { skip: '' }); if (o.lid !== 0) { geo.cyl(x, y + h, z, r * 1.02, r * 0.2, shade(c, 1.12), k, { seg: 12, r2: r * 0.3 }); geo.ball(x, y + h + r * 0.27, z, r * 0.13, o.hc || '#22262a', S.gloss, { seg: 5, rings: 3 }); } else { geo.cyl(x, y + h * 0.6, z, r * 0.95, 0.004, shade(c, 0.35), S.plain, { seg: 12 }); } }
/** קומקום עגול עם זרבובית וידית (כ-80) */
export function kettle(K, x, y, z, r, c, o = {}) { const { geo } = K, k = o.k == null ? S.gloss : o.k; geo.cyl(x, y, z, r, r * 0.75, c, k, { seg: 12, r2: r * 0.9, caps: '', aoB: 0.7 }); geo.ball(x, y + r * 0.75, z, r * 0.9, c, k, { seg: 12, rings: 2, half: true, sy: 0.62 }); geo.ball(x, y + r * 1.4, z, r * 0.13, '#22262a', S.gloss, { seg: 5, rings: 3 }); geo.rod([x + r * 0.7, y + r * 0.5, z], [x + r * 1.45, y + r * 1.15, z], r * 0.14, c, k, { seg: 5 }); let p = null; for (let i = 0; i <= 5; i++) { const a = Math.PI * i / 5, q = [x - Math.cos(a) * r * 0.75, y + r * 1.0 + Math.sin(a) * r * 1.0, z]; if (p) geo.rod(p, q, r * 0.08, '#22262a', S.gloss, { seg: 4 }); p = q; } }
/** מחבת תלויה: פונה ל-‎-z, הידית למעלה בנקודה (x, y) (כ-40) */
export function panHung(K, x, y, z, r, c, o = {}) { const { geo } = K; geo.box(x - 0.014, y - 0.2, z - 0.012, x + 0.014, y, z + 0.004, o.hc || '#22262a', S.gloss); const n = 12, cy = y - 0.2 - r, P = (i, m) => { const a = i / n * TAU; return [x + Math.cos(a) * r * m, cy + Math.sin(a) * r * m, z - (m < 1 ? 0 : 0.04)]; }; for (let i = 0; i < n; i++) Q(K, P(i, 0.82), P(i + 1, 0.82), P(i + 1, 1), P(i, 1), [0, 0, -1], shade(c, 1.15), S.gloss, [0.6, 0.6, 1, 1]); for (let i = 0; i < n; i += 2) K.geo.quad([x, cy, z], P(-i, 0.82), P(-i - 1, 0.82), P(-i - 2, 0.82), [0, 0, -1], shade(c, 0.8), S.gloss); }
/** מנורת שולחן עם אהיל זוהר (כ-50) */
export function lamp(K, x, y, z, s, c, shadeC = '#ffe2ae') { const { geo } = K; geo.cyl(x, y, z, 0.075 * s, 0.02 * s, c, S.gloss, { seg: 9 }); geo.ball(x, y + 0.11 * s, z, 0.075 * s, c, S.gloss, { seg: 8, rings: 4, sy: 1.25 }); geo.cyl(x, y + 0.18 * s, z, 0.012 * s, 0.09 * s, '#c79a45', S.gloss, { seg: 4, caps: '' }); geo.cyl(x, y + 0.25 * s, z, 0.15 * s, 0.17 * s, shadeC, S.lamp, { seg: 11, r2: 0.095 * s, caps: 't' }); }
/** אגרטל (כ-45) */
export function vase(K, x, y, z, r, h, c) { const { geo } = K; geo.cyl(x, y, z, r * 0.6, h * 0.45, c, S.gloss, { seg: 9, r2: r, caps: '', aoB: 0.7 }); geo.cyl(x, y + h * 0.45, z, r, h * 0.35, c, S.gloss, { seg: 9, r2: r * 0.42, caps: '' }); geo.cyl(x, y + h * 0.8, z, r * 0.42, h * 0.2, shade(c, 1.15), S.gloss, { seg: 9, r2: r * 0.6, top: shade(c, 0.3) }); }
/** ציור של שלט קצר (K.label): רקע, צבע, טקסט שמתכווץ לרוחב */
export function txt(g, w, h, bg, fg, t) { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; let s = h * 0.66; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; do { g.font = `800 ${s}px Rubik,Arial`; s -= 2; } while (g.measureText(t).width > w - 18 && s > 10); g.fillText(t, w / 2, h / 2 + 2); }
