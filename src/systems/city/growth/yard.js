// מוסך טורבו גדל — החצר והסביבה של המקומות: צמחייה, גדר חיה, תאורה, שער, דגלים, צמיגים, עמדות טעינה, שטיפה, מובילית, קולטים.
// הכול נוסף לרשתות של האתר דרך הערכה k (world3d.js) — בלי רשת או חומר משלו. fr — המסגרת המקומית (u ימינה, v אל הרחוב).
import { Geo, col, hash1 } from '../geo.js';
import { K } from '../materials.js';
import { carPart } from '../street/parked_kinds.js';
import * as art from './art.js';

const P0 = [K.PLAIN, 0, 3, 0], GL = [K.GLOW, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], IN = [K.INDOOR, 0, 3, 0];
export const Y = { gold: '#F7B500', navy: '#22364a', white: '#f3f5f6', steel: '#8f989f', dark: '#23282d', sky: '#62C8F4' };

// ---------- רכב רגיל קל (כ-250 משולשים, אותה צללית של הרכבים בעיר; כולל צל מגע) ----------
const CARS = new Map();
export function parkedCar(G, type, color, x, y, z, yaw) {
  let s = CARS.get(type);
  if (!s) { carPart(type, true, (fn) => { s = new Geo(1200); fn(s); return s; }); CARS.set(type, s); }
  const c = Math.cos(yaw), sn = Math.sin(yaw), k = col(color);
  for (let i = 0; i < s.count; i++) {
    const a = i * 3, px = s.p[a], pz = s.p[a + 2], nx = s.n[a], nz = s.n[a + 2], paint = s.q[i * 4] === K.CARPAINT;
    G.v(x + px * c + pz * sn, y + s.p[a + 1], z - px * sn + pz * c, nx * c + nz * sn, s.n[a + 1], -nx * sn + nz * c, s.c[a] * (paint ? k[0] : 1), s.c[a + 1] * (paint ? k[1] : 1), s.c[a + 2] * (paint ? k[2] : 1), 0, 0, s.q[i * 4], 0, 3, 0);
  }
}
// רכב אזרחי חונה במסגרת; solid — חוסם
export function guest(k, fr, u, v, heading, type, color, y) {
  const [x, z] = fr.p(u, v), al = Math.abs(Math.cos(heading - fr.h)) > 0.5, hw = al ? 0.95 : 2.4, hl = al ? 2.4 : 0.95;
  parkedCar(k.geo, type, color, x, y != null ? y : k.hy(fr, u, v) + 0.07, z, -heading);
  k.solid(fr, 'guest' + k.statics.length, u - hw, v - hl, u + hw, v + hl, 1.5);
}

// ---------- צמחייה ----------
function blob(g, x, y, z, r, ry, c, seed) {
  const L = [-1.0, -0.25, 0.45, 1.05, 1.5708], S = 7;
  const P = (i, j) => { const a = L[i], b = ((j % S) / S) * 6.28319 + seed, q = 1 + (hash1(seed * 97 + i * 13 + (j % S) * 7) - 0.5) * 0.28, n = [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)]; return [[x + n[0] * r * q, y + n[1] * ry * q, z + n[2] * r * q], n]; };
  const V = (p) => { const [q, n] = p, s = 0.52 + 0.55 * (n[1] * 0.5 + 0.5); g.v(q[0], q[1], q[2], n[0], n[1], n[2], c[0] * s, c[1] * s, c[2] * s, 0, 0, K.PLAIN, 0, 3, 0); };
  for (let i = 0; i < 4; i++) for (let j = 0; j < S; j++) { const a = P(i, j), b = P(i, j + 1), d = P(i + 1, j), e = P(i + 1, j + 1); V(a); V(e); V(b); if (i < 3) { V(a); V(d); V(e); } }
}
export function tree(k, fr, u, v, h = 5.5, seed = 1) {
  const [x, z] = fr.p(u, v), y = k.hy(fr, u, v), c = col(['#52802a', '#447a2f', '#628a34'][seed % 3]);
  k.geo.cyl(x, y - 0.2, z, 0.2, 0.13, h * 0.55, 6, col('#6b5138'), P0, { noTop: true });
  blob(k.geo, x, y + h * 0.68, z, h * 0.33, h * 0.27, c, seed); blob(k.geo, x + 0.5, y + h * 0.87, z - 0.3, h * 0.22, h * 0.18, c, seed + 3);
  k.solid(fr, 'tree' + k.statics.length, u - 0.25, v - 0.25, u + 0.25, v + 0.25, 3, y);
}
export function palm(k, fr, u, v, h = 7, seed = 1) {
  const [x, z] = fr.p(u, v), y = k.hy(fr, u, v), g = k.geo, c0 = col('#4a7a30'), c1 = col('#6b9440');
  g.cyl(x, y - 0.2, z, 0.27, 0.17, h + 0.2, 7, col('#8a7152'), P0, { noTop: true });
  g.cyl(x, y + h - 0.5, z, 0.2, 0.36, 0.6, 7, col('#6d5a3c'), P0);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * 6.28319 + seed, up = i % 2 ? 0.55 : 0.05, ca = Math.cos(a), sa = Math.sin(a), pt = (r, dy, w) => [[x + ca * r - sa * w, y + h + dy, z + sa * r + ca * w], [x + ca * r + sa * w, y + h + dy, z + sa * r - ca * w]];
    const R = [pt(0.1, 0.05, 0.1), pt(1.2, 0.55 + up, 0.34), pt(2.3, 0.35 + up, 0.3), pt(3.1, -0.65 + up, 0.05)];
    for (let j = 0; j < 3; j++) { const [p, q] = R[j], [r, s] = R[j + 1], c = j ? c1 : c0; g.quad(p, q, s, r, [0, 1, 0], c, [0, 0], [0, 0], [0, 0], [0, 0], P0); g.quad(p, r, s, q, [0, 0.4, 0], [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6], [0, 0], [0, 0], [0, 0], [0, 0], P0); }
  }
  k.solid(fr, 'palm' + k.statics.length, u - 0.3, v - 0.3, u + 0.3, v + 0.3, 4, y);
}
export function hedge(k, fr, u0, v0, u1, v1, h = 0.95, w = 0.8, flowers = 0) {
  const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / 2.2)), along = Math.abs(u1 - u0) > Math.abs(v1 - v0);
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n, u = u0 + (u1 - u0) * f, v = v0 + (v1 - v0) * f, q = hash1(i * 31 + Math.round(u0 * 7)), y = k.hy(fr, u, v), hh = h * (0.92 + 0.16 * q);
    k.box(fr, u, v, y - 0.1, along ? L / n + 0.05 : w, along ? w : L / n + 0.05, hh + 0.1, col('#4a7a2c', 0.72 + 0.2 * q), P0, { topCol: col('#7aa83c', 0.85 + 0.3 * q) });
    if (flowers) for (let j = 0; j < 2; j++) { const o = (hash1(i * 7 + j) - 0.5) * (L / n), s = (hash1(i * 5 + j * 3) - 0.5) * w * 0.7; k.box(fr, u + (along ? o : s), v + (along ? s : o), y + hh - 0.02, 0.26, 0.26, 0.12, flowers === 1 ? (j % 2 ? '#e8402a' : '#ffd34a') : (j % 2 ? '#d85a9c' : '#ffffff')); }
  }
}
export function lawn(k, fr, u0, v0, u1, v1) {
  k.pad(fr, u0, v0, u1, v1, '#86a552', K.GRASS, 0.12, 6);
  for (const [a, b, c, d] of [[u0, v0, u1, v0], [u1, v0, u1, v1], [u1, v1, u0, v1], [u0, v1, u0, v0]]) curb(k, fr, a, b, c, d);
}
export function curb(k, fr, a, b, c, d) { const L = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(L / 8)), al = Math.abs(c - a) > Math.abs(d - b); for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, u = a + (c - a) * f, v = b + (d - b) * f; k.box(fr, u, v, k.hy(fr, u, v) - 0.1, al ? L / n + 0.1 : 0.18, al ? 0.18 : L / n + 0.1, 0.3, '#d5d2ca'); } }
export function planter(k, fr, u, v, w = 2, d = 0.9, fl = 1) {
  const y = k.hy(fr, u, v); k.box(fr, u, v, y, w, d, 0.62, Y.navy); k.box(fr, u, v, y + 0.62, w - 0.16, d - 0.16, 0.34, '#58862f', P0, { topCol: col('#82ad40') });
  for (let i = 0; i < 6; i++) k.box(fr, u + (i / 5 - 0.5) * (w - 0.4), v + (i % 2 ? 0.16 : -0.16), y + 0.92, 0.24, 0.24, 0.14, fl === 1 ? (i % 2 ? '#e8402a' : '#ffd34a') : '#ffffff');
}

// ---------- ציוד ----------
export function mast(k, fr, u, v, h = 9, arms = 2) {
  const y = k.hy(fr, u, v); k.box(fr, u, v, y - 0.2, 0.7, 0.7, 0.8, '#c9c7c0'); k.cyl(fr, u, v, y + 0.6, 0.11, 0.07, h - 0.6, 6, '#5a636b');
  for (let i = 0; i < arms; i++) { const s = i ? -1 : 1; k.box(fr, u + s * 0.75, v, y + h - 0.08, 1.5, 0.09, 0.09, '#5a636b'); k.box(fr, u + s * 1.35, v, y + h - 0.2, 1.0, 0.42, 0.14, Y.dark); k.box(fr, u + s * 1.35, v, y + h - 0.27, 0.86, 0.32, 0.07, '#fff2cf', LAMP, { bottom: true }); }
  k.solid(fr, 'mast' + k.statics.length, u - 0.35, v - 0.35, u + 0.35, v + 0.35, h, y);
}
export function tires(k, fr, u, v, n = 4, y = null) {
  const y0 = y != null ? y : k.hy(fr, u, v) + 0.08, [x, z] = fr.p(u, v);
  for (let i = 0; i < n; i++) { const o = (i % 2) * 0.05, c = i % 3 === 2 ? '#2b2e32' : '#1b1d20'; k.geo.cyl(x + o, y0 + i * 0.25, z, 0.33, 0.37, 0.07, 8, col('#0f1012'), P0, { noTop: true }); k.geo.cyl(x + o, y0 + i * 0.25 + 0.07, z, 0.37, 0.33, 0.16, 8, col(c), P0, { noTop: i < n - 1 }); }
  k.geo.cyl(x, y0 + n * 0.25 - 0.02, z, 0.2, 0.2, 0.03, 8, col('#8d959b'), P0);
}
export function cone(k, fr, u, v) { const y = k.hy(fr, u, v) + 0.07; k.box(fr, u, v, y, 0.4, 0.4, 0.05, '#23282d'); k.cyl(fr, u, v, y + 0.05, 0.15, 0.03, 0.62, 6, '#f0611a'); k.cyl(fr, u, v, y + 0.27, 0.112, 0.082, 0.16, 6, '#f4f4f0'); }
// ארונית כלים / עגלת כלים אדומה
export function toolcart(k, fr, u, v, y) { k.box(fr, u, v, y + 0.12, 0.95, 0.5, 0.8, '#c8312b'); for (let i = 0; i < 3; i++) k.box(fr, u, v + 0.26, y + 0.25 + i * 0.22, 0.8, 0.03, 0.05, '#e9e9e6'); k.box(fr, u, v, y + 0.92, 1.0, 0.55, 0.05, '#2b2f34'); }
// דגלים: עמוד + בד מתנופף (שני צדדים, 3 מקטעים)
export function flagpole(k, fr, u, v, n, h = 9) {
  const y = k.hy(fr, u, v), [x, z] = fr.p(u, v), cell = k.cellOnce('flag' + n, 192, 120, art.flag(n));
  k.cyl(fr, u, v, y - 0.2, 0.075, 0.045, h + 0.2, 6, '#e6e8ea'); k.box(fr, u, v, y + h, 0.16, 0.16, 0.16, Y.gold, IN);
  const W = 2.7, Hh = 1.7, N = 3, wv = (f) => Math.sin(f * 4.2 + u) * 0.22 * f;
  for (const s of [1, -1]) for (let i = 0; i < N; i++) {
    const a = i / N, b = (i + 1) / N, p = (f, t) => { const uu = u + 0.08 + f * W, vv = v + wv(f), q = fr.p(uu, vv); return [q[0], y + h - 0.15 - (1 - t) * Hh - f * 0.18, q[1]]; };
    const A = p(a, 0), B = p(b, 0), C = p(b, 1), D = p(a, 1), uv = s > 0 ? (f) => f : (f) => 1 - f;
    k.quadSign(cell, s > 0 ? [A, B, C, D] : [B, A, D, C], s > 0 ? [uv(a), uv(b)] : [uv(b), uv(a)], [0.3, 0.55]);
  }
}
// עמדת טעינה: גגון עם קולטים, עמודי טעינה עם מסך ירוק, סימון בכחול. n מקומות ברוחב w, הכניסה מ-‎-v
export function charging(k, fr, u0, v, n, w = 3.2) {
  const u1 = u0 + n * w, y = k.hy(fr, (u0 + u1) / 2, v), top = y + 3.3;
  for (let i = 0; i <= n; i += 2) { const u = u0 + i * w; k.box(fr, u, v + 2.7, y - 0.2, 0.24, 0.24, 3.5, Y.navy); }
  k.box(fr, (u0 + u1) / 2, v + 0.6, top, n * w + 0.8, 5.8, 0.24, Y.white, P0, { bottom: true, topCol: col('#16283f') });
  k.box(fr, (u0 + u1) / 2, v - 2.32, top - 0.02, n * w + 0.84, 0.08, 0.34, '#35d07a', GL);
  for (let i = 0; i < n * 2; i++) k.box(fr, u0 + (i + 0.5) * w / 2, v + 0.6, top + 0.25, w / 2 - 0.14, 5.3, 0.03, i % 2 ? '#1d3a5f' : '#234670', P0);
  k.box(fr, (u0 + u1) / 2, v + 0.6, top - 0.06, n * w - 1, 0.3, 0.05, '#f2fff6', GL, { bottom: true });
  for (let i = 0; i < n; i++) {
    const u = u0 + (i + 0.5) * w; k.box(fr, u, v + 2.75, y, 0.55, 0.36, 1.65, Y.white); k.box(fr, u, v + 2.55, y + 1.05, 0.42, 0.05, 0.42, '#35d07a', GL); k.box(fr, u, v + 2.55, y + 0.18, 0.5, 0.06, 0.1, Y.gold);
    k.beam(fr, u + 0.3, v + 2.7, y + 1.2, u + 0.55, v + 2.3, y + 0.5, 0.05, '#15181b');
  }
  k.sign(fr, (u0 + u1) / 2, v - 2.4, top + 0.3, 5.2, 0.9, art.plate('טעינה חשמלית', { bg: '#0f6b3c', fr: '#ffffff', fg: '#ffffff' }), Math.PI, [0.35, 0.8], 384);
  k.sign(fr, (u0 + u1) / 2, v - 2.3, top + 0.3, 5.2, 0.9, art.plate('טעינה חשמלית', { bg: '#0f6b3c', fr: '#ffffff', fg: '#ffffff' }), 0, [0.35, 0.8], 384);
  k.solid(fr, 'charging', u0, v + 2.4, u1, v + 3.0, 3, y);
}
// שטיפה פתוחה: מנהרה עם מברשות אדומות־כחולות, קשתות ופסי אזהרה
export function wash(k, fr, u, v, L = 9) {
  const y = k.hy(fr, u, v), W = 5.6;
  k.pad(fr, u - W / 2, v - L / 2, u + W / 2, v + L / 2, '#7f97a3', K.CONCRETE, 0.12, 5);
  for (const s of [-1, 1]) { k.box(fr, u + s * W / 2, v, y - 0.1, 0.24, L, 0.95, '#1f5fa8'); for (let i = 0; i < 4; i++) k.box(fr, u + s * W / 2, v - L / 2 + 0.3 + i * (L - 0.6) / 3, y, 0.26, 0.26, 4.2, Y.white); k.solid(fr, 'wash' + s, u + s * W / 2 - 0.15, v - L / 2, u + s * W / 2 + 0.15, v + L / 2, 4, y); }
  k.box(fr, u, v, y + 4.2, W + 0.8, L + 0.6, 0.4, '#1f5fa8', P0, { bottom: true, topCol: col('#e9edf0') });
  for (const e of [-1, 1]) k.box(fr, u, v + e * (L / 2 + 0.34), y + 4.16, W + 0.8, 0.06, 0.48, Y.sky, GL);
  for (const [s, q, c] of [[-1, -1.4, '#d63a2a'], [1, -1.4, '#d63a2a'], [-1, 1.6, '#2a6fd6'], [1, 1.6, '#2a6fd6']]) for (let j = 0; j < 4; j++) k.cyl(fr, u + s * (W / 2 - 0.75), v + q, y + 0.15 + j * 0.92, j % 2 ? 0.42 : 0.5, j % 2 ? 0.5 : 0.42, 0.92, 9, j % 2 ? c : '#f2f4f5');
  k.sign(fr, u, v + L / 2 + 0.4, y + 4.7, 4.8, 1.0, art.plate('שטיפה', { bg: '#1f5fa8', fr: '#ffffff', fg: '#ffffff' }), 0, [0.35, 0.8], 384); k.sign(fr, u, v - L / 2 - 0.4, y + 4.7, 4.8, 1.0, art.plate('שטיפה', { bg: '#1f5fa8', fr: '#ffffff', fg: '#ffffff' }), Math.PI, [0.35, 0.8], 384);
}
// מובילית: משאית הצי (עם הלוגו) מושכת נגרר דו־קומתי עם מכוניות. החזית אל ‎+u; u — קדמת המשאית
export function transporter(k, fr, uf, v, heading) {
  k.park('compound', fr, uf - 4, v, heading, 'truck');
  const a = uf - 9.4, L = 12.6, b = a - L, m = (a + b) / 2, y = k.hy(fr, m, v) + 0.08;
  k.beam(fr, uf - 8, v, y + 0.75, a + 0.2, v, y + 0.75, 0.16, Y.dark);
  k.box(fr, m, v, y + 0.72, L, 2.35, 0.16, Y.dark); k.box(fr, m - 0.6, v, y + 2.62, L - 1.2, 2.35, 0.12, Y.dark);
  for (const s of [-1, 1]) {
    k.box(fr, m, v + s * 1.2, y + 0.66, L, 0.07, 0.26, Y.gold); k.box(fr, m - 0.6, v + s * 1.2, y + 2.56, L - 1.2, 0.07, 0.24, Y.gold);
    for (let i = 0; i < 5; i++) k.box(fr, b + 0.3 + i * (L - 1.6) / 4, v + s * 1.18, y + 0.8, 0.12, 0.1, 1.85, Y.gold);
    for (const w of [-1.7, -0.6]) { const [x0, z0] = fr.p(m + w, v + s * 1.12), [x1, z1] = fr.p(m + w, v + s * 0.82); k.geo.beam(x0, y + 0.42, z0, x1, y + 0.42, z1, 0.78, col('#15171a'), P0); k.geo.box(x0, y + 0.24, z0, 0.34, 0.06, 0.36, fr.h, col('#b9c0c5'), P0); }
  }
  k.beam(fr, b, v - 0.8, y + 0.8, b - 1.9, v - 0.8, y + 0.1, 0.24, '#7d868d'); k.beam(fr, b, v + 0.8, y + 0.8, b - 1.9, v + 0.8, y + 0.1, 0.24, '#7d868d');
  const car = (u, dy, t, c) => { const [x, z] = fr.p(u, v); parkedCar(k.geo, t, c, x, y + dy, z, -heading); };
  car(a - 2.5, 0.88, 'suv', '#c8312b'); car(a - 7.4, 0.88, 'sedan', '#dfe3e6'); car(a - 3.4, 2.74, 'hatch', '#2f7fd1'); car(a - 8.2, 2.74, 'crossover', '#f1f1ee');
  k.solid(fr, 'transporter', b, v - 1.25, a, v + 1.25, 4, y);
  k.shadowBox(fr, m, v, L, 2.4, 4.0, y);
}
// קולטי שמש על הגג: שורות מוטות לדרום
export function solar(k, fr, u0, v0, u1, v1, y) {
  for (let v = v0 + 1; v < v1 - 0.6; v += 2.7) for (let u = u0; u + 4 <= u1 + 0.01; u += 4.3) {
    const p = (a, b, h) => { const [x, z] = fr.p(a, b); return [x, y + h, z]; }, c = col('#1c3b63', 0.85 + 0.35 * hash1(u * 3 + v * 7));
    k.geo.quadAuto(p(u, v, 0.18), p(u + 4, v, 0.18), p(u + 4, v + 1.7, 0.85), p(u, v + 1.7, 0.85), c, P0);
    k.geo.quadAuto(p(u + 4, v + 1.7, 0), p(u, v + 1.7, 0), p(u, v + 1.7, 0.85), p(u + 4, v + 1.7, 0.85), col('#6f7a84'), P0);
  }
}
export function rooftop(k, fr, list, y) { // מזגנים ומפוחים
  for (const [u, v, w = 2.4, d = 1.6, h = 1.3] of list) { k.box(fr, u, v, y, w, d, h, '#d5dade', [K.LOUVER, 0, 3, 0], { topPar: P0, topCol: col('#c3c9cd') }); k.cyl(fr, u, v, y + h, 0.45, 0.45, 0.14, 8, '#3a4046'); }
}
// רמפה מהרצפה המוגבהת של בניין אל הקרקע: מ-v0 לאורך run (עם סימן), ברוחב u0..u1, ומעקות נמוכים בצדדים
export function ramp(k, fr, u0, u1, v0, run, y0) {
  const N = 4, at = (u, i, dy = 0) => { const v = v0 + (run * i) / N, [x, z] = fr.p(u, v), g = k.hy(fr, u, v) + 0.1; return [x, Math.max(g, y0 + (g - y0) * (i / N)) + dy, z]; };
  for (let i = 0; i < N; i++) {
    const A = at(u0, i), B = at(u1, i), C = at(u1, i + 1), D = at(u0, i + 1), up = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]) >= 0;
    if (up) k.geo.quadAuto(A, B, C, D, col('#d3cbbd'), P0); else k.geo.quadAuto(A, D, C, B, col('#d3cbbd'), P0);
    for (const u of [u0, u1]) { const p = at(u, i), q = at(u, i + 1); k.geo.beam(p[0], p[1] - 0.35, p[2], q[0], q[1] - 0.35, q[2], 0.9, col('#e8e4da'), P0); k.geo.beam(p[0], p[1] + 0.8, p[2], q[0], q[1] + 0.8, q[2], 0.07, col('#8f989f'), P0); if (i % 2 === 0) k.geo.beam(p[0], p[1], p[2], p[0], p[1] + 0.8, p[2], 0.06, col('#8f989f'), P0); }
  }
}
// פתח שנכנסים בו: שלט "כניסה" ירוק, ומשטח וחץ צבועים לפניו. (u, v) — אמצע הפתח בקו הקיר, dir — כיוון החוצה לאורך v
export function entry(k, fr, u, v, y, h, w = 3.2, o = {}) {
  if (o.sign !== false) k.sign(fr, u, v + 0.3, y + h, w, w * 0.25, art.plate('כניסה', { bg: '#0f7a45', fr: '#ffffff', fg: '#ffffff' }), 0, [0.5, 0.5], 256);
  if (o.floor !== false) k.ground(fr, u, v + (o.off || 3.2), 1.5, 2.6, art.arrow('#ffffff'), 64, 0, [0.12, 0.35], o.lift || 0.17);
}
// ---------- מסגרת צבע סביב בניין (4 קורות דקות) ----------
export function ring(k, fr, U0, V0, U1, V1, y, h, t, c, par = P0) {
  const um = (U0 + U1) / 2, vm = (V0 + V1) / 2, w = U1 - U0 + t * 2, d = V1 - V0;
  k.box(fr, um, V1 + t / 2, y, w, t, h, c, par); k.box(fr, um, V0 - t / 2, y, w, t, h, c, par); k.box(fr, U0 - t / 2, vm, y, t, d, h, c, par); k.box(fr, U1 + t / 2, vm, y, t, d, h, c, par);
}
// ---------- שער הכניסה ----------
export function gate(k, fr, v, hw, big) {
  const yb = Math.min(k.hy(fr, -hw, v), k.hy(fr, hw, v)), yt = Math.max(k.hy(fr, -hw, v), k.hy(fr, hw, v)) + 0.1;
  if (!big) { // המתחם: שני קירות שלט נמוכים ועמודים
    for (const s of [-1, 1]) {
      const y = k.hy(fr, s * (hw + 3.4), v); k.box(fr, s * hw, v, y - 0.2, 0.9, 0.9, 3.6, Y.navy); k.box(fr, s * hw, v, y + 3.4, 1.0, 1.0, 0.22, Y.gold, IN); k.solid(fr, 'gate' + s, s * hw - 0.45, v - 0.45, s * hw + 0.45, v + 0.45, 3.5, y);
      k.box(fr, s * (hw + 3.7), v, y - 0.2, 6.4, 0.45, 2.2, Y.white); k.box(fr, s * (hw + 3.7), v, y + 2.0, 6.5, 0.55, 0.14, Y.gold); k.solid(fr, 'gatewall' + s, s > 0 ? hw + 0.5 : -hw - 6.9, v - 0.25, s > 0 ? hw + 6.9 : -hw - 0.5, v + 0.25, 2.2, y);
      k.sign(fr, s * (hw + 3.7), v + 0.25, y + 0.45, 6.0, 1.35, art.brand('המתחם של טורבו'), 0, [0.45, 0.6], 512);
    }
    return;
  }
  const H = 6.3, B = 2.7;
  for (const s of [-1, 1]) {
    const u = s * (hw + 1.1);
    k.box(fr, u, v, yb - 0.4, 2.2, 1.7, yt - yb + H + B + 1.2, Y.navy); k.box(fr, u, v, yb - 0.35, 2.7, 2.2, 1.2, '#cfd4d7');
    k.box(fr, u - s * 1.12, v, yt + 0.9, 0.06, 0.5, H + B - 0.6, Y.gold, IN); k.box(fr, u, v + 0.87, yt + 1.3, 0.35, 0.06, H + B - 1.2, Y.gold, IN);
    k.box(fr, u, v, yt + H + B + 0.8, 2.5, 2.0, 0.3, Y.gold, IN);
    k.solid(fr, 'gate' + s, u - 1.35, v - 1.1, u + 1.35, v + 1.1, H + B, yb);
  }
  k.box(fr, 0, v, yt + H, hw * 2, 1.2, B, Y.navy, P0, { bottom: true }); k.box(fr, 0, v, yt + H + B, hw * 2, 1.4, 0.24, Y.gold, IN); k.box(fr, 0, v, yt + H - 0.12, hw * 2, 1.4, 0.14, Y.gold, IN, { bottom: true });
  for (const [e, a] of [[1, 0], [-1, Math.PI]]) k.sign(fr, 0, v + e * 0.64, yt + H + 0.2, hw * 2 - 1.6, B - 0.4, art.brand('צוות טורבו', '', {}), a, [0.5, 0.42], 1024);
  for (let u = -hw + 3; u < hw; u += 5.2) k.box(fr, u, v, yt + H - 0.3, 0.9, 0.5, 0.18, '#fff2cf', LAMP, { bottom: true });
}
// ביתן שומר ומחסומים מורמים
export function booth(k, fr, u, v) {
  const y = k.hy(fr, u, v); k.box(fr, u, v, y - 0.2, 2.6, 2.6, 0.35, '#c9c7c0'); k.box(fr, u, v, y + 0.15, 2.0, 2.0, 0.95, Y.navy); k.box(fr, u, v, y + 1.1, 1.9, 1.9, 1.15, '#4d7288', [K.CARGLASS, 0, 3, 0]);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box(fr, u + a * 0.95, v + b * 0.95, y + 1.1, 0.12, 0.12, 1.15, Y.navy); k.box(fr, u, v, y + 2.25, 2.7, 2.7, 0.26, Y.gold, P0, { bottom: true });
  k.sign(fr, u, v + 1.38, y + 2.55, 2.0, 0.6, art.plate('שומר'), 0, [0.35, 0.7], 192);
  k.solid(fr, 'booth', u - 1.1, v - 1.1, u + 1.1, v + 1.1, 2.5, y);
}
export function barrier(k, fr, u, v, dir) {
  const y = k.hy(fr, u, v), n = 5, L = 5; k.box(fr, u, v, y, 0.5, 0.5, 1.15, Y.gold); k.solid(fr, 'barrier' + u, u - 0.25, v - 0.25, u + 0.25, v + 0.25, 1.2, y);
  for (let i = 0; i < n; i++) { const a = 1.38, f = (t) => [u + dir * Math.cos(a) * L * t, y + 1.05 + Math.sin(a) * L * t]; const [ua, ya] = f(i / n), [ub, yb] = f((i + 1) / n); k.beam(fr, ua, v, ya, ub, v, yb, 0.13, i % 2 ? '#ffffff' : '#d6281e'); }
}
export { IN };
