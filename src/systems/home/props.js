// הבתים מבפנים — חפצים (r4-gfx-inside2): ארון ספרי קודש, שולחן שבת, כלי מטבח, וילונות, מנורות ונברשות, עציצים, תמונות נוף,
// ציורי ילדים (בלי דמויות), צעצועי עץ, כובע ומעיל, שעון. הכול בקוד, על הבונה של inside.js. הציר המקומי: החזית ל-+Z, הרצפה y=0.
// ספרי קודש — גב הספר בלבד, בלי שמות ובלי כתב.
import { K } from './geom.js';
import { S, mul, mix, rnd } from './inside.js';

const PI = Math.PI;
const b0 = (B, w, h, d, x, y0, z, c, k, skip = null, ry = 0) => B.box(w, h, d, x, y0 + h / 2, z, c, k, ry, skip);
const SB = { bottom: true }, SBN = { bottom: true, nz: true }, SN = { nz: true };
export const GOLD = 0xb48f42, SILVER = 0xd9dde0;

// ---------- ספרים ----------
const BOOKC = [0x6d3a2a, 0x7c2430, 0x2c3f63, 0x4a3526, 0x2f4d3a, 0x8a5a34, 0x3c3a44, 0x7a6a44];
// שורת ספרים מ-x0 עד x1 על מדף y, חזית ב-z, גובה המדף h: קבוצות בגבהים וצבעים שונים, מדי פעם ערימה שוכבת או ספר נשען
export function booksRow(B, x0, x1, y, z, h, d, seed, fill = 0.93) {
  const R = rnd(seed); let x = x0 + 0.01;
  while (x < x1 - 0.09) {
    const r = R(), left = x1 - x;
    if (r < 0.12 && left > 0.3) { // ערימה שוכבת
      const w = 0.24; let yy = y; for (let i = 0; i < 3; i++) { const t = 0.035 + R() * 0.02; b0(B, w - i * 0.015, t, d * 0.8, x + w / 2 + (R() - 0.5) * 0.02, yy, z - d * 0.4, BOOKC[(R() * 8) | 0], K.fabric, SBN); yy += t; }
      x += w + 0.02;
    } else if (r < 0.2 && left > 0.2 && fill < 1) x += 0.05 + R() * 0.06;
    else {
      const w = Math.min(left - 0.01, 0.18 + Math.floor(R() * 5) * 0.045), hh = Math.min(h * 0.94, h * (0.72 + R() * 0.2));
      b0(B, w, hh, d, x + w / 2, y, z - d / 2 - R() * 0.012, BOOKC[(R() * 8) | 0], S.books, SBN); x += w + 0.002;
      if (R() < 0.25 && x < x1 - 0.12) { B.tilt(x + 0.045, y, z - d / 2, 0.2, 'z'); b0(B, 0.035, hh * 0.92, d * 0.95, 0, 0, 0, BOOKC[(R() * 8) | 0], K.fabric, SBN); B.pop(); x += 0.1; }
    }
  }
}
// ארון ספרי קודש: ארון תחתון עם דלתות, ומעליו מדפים מלאים מאחורי דלתות זכוכית, וכרכוב. t — רמת הפאר
export function seforim(B, w, d, h, { wood, metal, t = 3, seed = 1, glass = true, light = true } = {}) {
  const base = h > 1.5 ? Math.min(0.72, h * 0.34) : 0.08, dk = mul(wood, 0.72), lt = mul(wood, 1.12), z0 = -d / 2, z1 = d / 2, tk = 0.035, n = Math.max(2, Math.round(w / 0.5)), dw = w / n, up = h - 0.09;
  b0(B, w - 0.04, 0.07, d - 0.05, 0, 0, -0.01, dk, K.wood, SBN);
  if (base > 0.3) {
    b0(B, w, base - 0.07, d, 0, 0.07, 0, wood, K.wood, SBN);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * dw;
      b0(B, dw - 0.03, base - 0.13, 0.018, x, 0.09, z1 + 0.009, lt, K.wood, SN); b0(B, dw - 0.15, base - 0.27, 0.012, x, 0.16, z1 + 0.022, wood, K.wood, SN);
      B.ball(0.014, x + (i % 2 ? -1 : 1) * (dw / 2 - 0.05), base * 0.62, z1 + 0.032, metal, K.metal, 6, 3);
    }
  }
  b0(B, w + 0.03, 0.035, d + 0.03, 0, base - 0.01, 0.005, dk, K.wood, SN);
  // גב, דפנות, מדפים
  const ud = d - 0.05, uz = z0 + ud, y0 = base + 0.025;
  B.plate(-w / 2 + tk, w / 2 - tk, y0, up, z0 + 0.012, mul(wood, 0.45), K.wood);
  for (const s of [-1, 1]) b0(B, tk, up - y0, ud, s * (w / 2 - tk / 2), y0, z0 + ud / 2, wood, K.wood, SBN);
  const ns = Math.max(2, Math.round((up - y0) / 0.36)), sp = (up - y0) / ns;
  for (let i = 0; i < ns; i++) {
    if (i) b0(B, w - tk * 2, 0.024, ud - 0.03, 0, y0 + i * sp - 0.012, z0 + ud / 2 - 0.015, lt, K.wood, { nz: true, px: true, nx: true });
    booksRow(B, -w / 2 + tk, w / 2 - tk, y0 + i * sp + (i ? 0.012 : 0), uz - 0.05, sp - 0.03, Math.min(0.2, ud - 0.08), seed + i * 1.7);
  }
  // מסגרות הדלתות והזכוכית
  if (glass) for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * dw, H = up - y0, st = 0.035;
    for (const s of [-1, 1]) b0(B, st, H, 0.022, x + s * (dw / 2 - st / 2 - 0.002), y0, uz + 0.011, wood, K.wood, SB);
    for (const yy of [y0, up - st - 0.02]) b0(B, dw - st * 2, st + (yy > y0 ? 0.02 : 0), 0.022, x, yy, uz + 0.011, wood, K.wood);
    B.pane(dw - st * 2, H - st * 2, x, y0 + H / 2, uz + 0.012, 0.09, 0.2);
    B.ball(0.012, x + (i % 2 ? -1 : 1) * (dw / 2 - 0.018), y0 + H * 0.36, uz + 0.03, metal, K.metal, 6, 3);
  }
  // כרכוב
  b0(B, w + 0.03, 0.045, d + 0.01, 0, up, 0, dk, K.wood, SN); b0(B, w + 0.08, 0.045, d + 0.05, 0, up + 0.045, 0, t >= 7 ? metal : wood, t >= 7 ? K.metal : K.wood, SN);
  if (light) b0(B, w - 0.1, 0.012, 0.02, 0, up - 0.014, uz - 0.03, 0xffe2b0, K.lamp, SN);
}

// ---------- שולחן שבת ----------
export function candlestick(B, x, y, z, h, c, seg = 6) {
  B.lathe(x, y, z, [[0.045, 0], [0.042, 0.012], [0.01, 0.03], [0.018, h * 0.42], [0.009, h * 0.55], [0.028, h * 0.74]], seg, c, K.metal);
  B.lathe(x, y + h * 0.74, z, [[0.011, 0], [0.011, h * 0.5], [0, h * 0.52]], 5, 0xfaf6ec, K.lacquer);
}
export function goblet(B, x, y, z, c, s = 1) { B.lathe(x, y, z, [[0.032 * s, 0], [0.008 * s, 0.018 * s], [0.008 * s, 0.055 * s], [0.032 * s, 0.08 * s], [0.036 * s, 0.13 * s], [0, 0.09 * s]], 7, c, K.metal); }
export function challah(B, x, y, z, ry = 0) { B.at(x, y, z, ry); for (let i = 0; i < 4; i++) B.soft(0.075, 0.07 - Math.abs(i - 1.5) * 0.012, 0.11 - Math.abs(i - 1.5) * 0.02, -0.1 + i * 0.066, 0.005, 0, i % 2 ? 0xb5742e : 0xc4853a, S.leather, 0.03, 0.01); B.pop(); }
export function plate(B, x, y, z, r = 0.13, rim = 0x3f6fa8) { B.lathe(x, y, z, [[r * 0.6, 0.002], [r, 0.016, rim], [r * 0.92, 0.017, 0xfbfaf6], [0, 0.008]], 9, 0xfbfaf6, S.carpaint); }
// מפה לבנה עם שוליים רקומים שנופלת מהשולחן, פמוטים, גביע, חלות מכוסות וצלחות. h — גובה פני השולחן
// plates: false — הצלחות של יוסף (house8/keep8.js) במקום הרגילות
export function shabbat(B, w, d, h, t, { plates = true } = {}) {
  const drop = 0.2, o = 0.02, white = 0xf8f6f0, trim = t >= 7 ? GOLD : 0x4a6fa8, silver = t >= 8 ? GOLD : SILVER;
  b0(B, w + o * 2, 0.008, d + o * 2, 0, h, 0, white, K.fabric, SB);
  // השוליים: קפלים — לוחות צרים בזווית מתחלפת
  for (const [L, off, ry] of [[w, d / 2 + o, 0], [w, d / 2 + o, PI], [d, w / 2 + o, PI / 2], [d, w / 2 + o, -PI / 2]]) {
    B.at(0, 0, 0, ry); const n = Math.max(4, Math.round(L / 0.16)), s = (L + o * 2) / n; B.edge = 0;
    for (let i = 0; i < n; i++) {
      const a = -L / 2 - o + i * s, zz = off + (i % 2 ? 0.016 : 0), z2 = off + (i % 2 ? 0 : 0.016), nn = [i % 2 ? 0.35 : -0.35, 0, 0.93];
      B.quad([a, h - drop, zz], [a + s, h - drop, z2], [a + s, h + 0.006, off], [a, h + 0.006, off], nn, i % 2 ? mul(white, 0.93) : white, K.fabric);
      B.quad([a, h - drop + 0.018, zz + 0.002], [a + s, h - drop + 0.018, z2 + 0.002], [a + s, h - drop + 0.034, z2 + 0.002], [a, h - drop + 0.034, zz + 0.002], nn, trim, K.fabric);
    }
    B.edge = 1; B.pop();
  }
  if (t >= 4) b0(B, w * 0.98, 0.003, Math.min(0.34, d * 0.34), 0, h + 0.008, 0, t >= 7 ? mix(trim, white, 0.55) : mix(trim, white, 0.72), K.fabric, SB); // ראנר
  const y = h + 0.011, sm = w < 1, cz = sm ? -d * 0.22 : 0, tx = sm ? -0.14 : -w * 0.12;
  // מגש כסף, פמוטים, גביע
  b0(B, 0.32, 0.01, 0.16, tx, y, cz, silver, K.metal, SB);
  for (const s of [-1, 1]) candlestick(B, tx + s * 0.075, y + 0.01, cz, t >= 6 ? 0.3 : 0.22, silver);
  if (t >= 7) for (const s of [-1, 1]) candlestick(B, tx + s * 0.21, y, cz, 0.24, silver);
  goblet(B, sm ? 0.12 : w * 0.05, y, cz + 0.03, silver, 1);
  // חלות, אחת תחת כיסוי רקום
  const hx = sm ? 0.16 : w * 0.17, hz = sm ? 0.12 : 0;
  b0(B, 0.42, 0.014, 0.26, hx, y, hz, 0x9a6a3c, K.wood, SB); challah(B, hx, y + 0.014, hz + 0.05);
  B.soft(0.3, 0.085, 0.13, hx, y + 0.014, hz - 0.055, t >= 7 ? 0x23306a : 0x7c2430, K.fabric, 0.05); B.box(0.18, 0.002, 0.03, hx, y + 0.1, hz - 0.055, GOLD, K.fabric);
  // צלחות מול הכיסאות
  if (!sm) { const n = Math.max(1, Math.round(w / 0.75)); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const px = -w / 2 + (w * (i + 0.5)) / n; if (plates) plate(B, px, y, s * (d / 2 - 0.16), 0.115, trim); if (t >= 5) goblet(B, px + 0.15, y, s * (d / 2 - 0.2), t >= 8 ? GOLD : 0xcfe0e6, 0.7); } }
}

// ---------- כלי מטבח ----------
export function pot(B, x, y, z, r, h, c, lid = true, k = K.metal) {
  B.lathe(x, y, z, [[r * 0.94, 0], [r, 0.02], [r, h], ...(lid ? [[r * 1.02, h], [r * 1.02, h + 0.008], [0.02, h + 0.032], [0.02, h + 0.05], [0, h + 0.055]] : [[r * 0.94, h], [r * 0.9, 0.02], [0, 0.02]])], 12, c, k);
  for (const s of [-1, 1]) b0(B, 0.035, 0.014, 0.05, x + s * (r + 0.015), y + h * 0.72, z, 0x2a2d2f, S.rubber);
}
export function pan(B, x, y, z, r, ry = 0.5) { B.lathe(x, y, z, [[r * 0.85, 0], [r, 0.04], [r * 0.95, 0.04], [r * 0.82, 0.008], [0, 0.008]], 12, 0x2f3336, K.metal); B.at(x, y, z, ry); b0(B, 0.17, 0.014, 0.025, r + 0.075, 0.03, 0, 0x1c1f21, S.rubber); B.pop(); }
export function kettle(B, x, y, z, c = 0xd5d9dc) {
  B.lathe(x, y, z, [[0.075, 0], [0.085, 0.015], [0.08, 0.1], [0.05, 0.155], [0.045, 0.16], [0.012, 0.17], [0.014, 0.19], [0, 0.195]], 12, c, K.metal);
  B.rod([x + 0.07, y + 0.08, z], [x + 0.13, y + 0.15, z], 0.014, c, K.metal, 6);
  for (const s of [-1, 1]) B.rod([x + s * 0.045, y + 0.15, z], [x + s * 0.03, y + 0.235, z], 0.006, 0x26292b, S.rubber, 5);
  B.rod([x - 0.035, y + 0.235, z], [x + 0.035, y + 0.235, z], 0.011, 0x26292b, S.rubber, 6);
}
export function spices(B, x, y, z, w = 0.42, wood = 0x9a6a3c) {
  b0(B, w, 0.012, 0.075, x, y, z, wood, K.wood); for (const s of [-1, 1]) b0(B, 0.012, 0.2, 0.075, x + s * w / 2, y, z, wood, K.wood); b0(B, w, 0.012, 0.075, x, y + 0.1, z, wood, K.wood);
  const c = [0xc8462a, 0xd9a441, 0x6d7a35, 0x8a4a2a, 0xe6d9b8, 0x3f2e24, 0xc9782a], n = Math.floor(w / 0.058);
  for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const px = x - w / 2 + 0.035 + i * ((w - 0.06) / Math.max(1, n - 1)); B.lathe(px, y + 0.012 + r * 0.1, z, [[0.02, 0], [0.02, 0.05]], 5, c[(i + r * 3) % 7], S.carpaint); B.lathe(px, y + 0.062 + r * 0.1, z, [[0.021, 0], [0.021, 0.014], [0, 0.014]], 5, 0xd5d9dc, K.metal); }
}
export function jars(B, x, y, z, n, c = 0xf3efe4, lid = 0x9a6a3c) { for (let i = 0; i < n; i++) { const r = 0.055 - i * 0.006, h = 0.2 - i * 0.035; B.lathe(x + i * 0.125, y, z, [[r, 0], [r, h]], 8, c, S.carpaint); B.lathe(x + i * 0.125, y + h, z, [[r * 1.03, 0], [r * 1.03, 0.018], [0, 0.022]], 8, lid, K.wood); } }
export function cutting(B, x, y, z) { b0(B, 0.36, 0.022, 0.24, x, y, z, 0xc79a62, K.wood, SB); b0(B, 0.2, 0.09, 0.1, x - 0.03, y + 0.022, z, 0xb5742e, S.leather, SB); for (let i = 0; i < 2; i++) b0(B, 0.014, 0.085, 0.09, x + 0.09 + i * 0.025, y + 0.022, z, 0xe7c48c, S.leather, SB); b0(B, 0.2, 0.004, 0.02, x + 0.02, y + 0.022, z + 0.09, 0xd5d9dc, K.metal, SB); }
export function knifeBlock(B, x, y, z) { B.tilt(x, y, z, -0.25); b0(B, 0.1, 0.2, 0.1, 0, 0, 0, 0x6a4326, K.wood); for (let i = 0; i < 4; i++) b0(B, 0.014, 0.07, 0.022, -0.033 + i * 0.022, 0.2, i % 2 ? 0.02 : -0.02, 0x1c1f21, S.rubber); B.pop(); }
export function fruitBowl(B, x, y, z, s = 1, c = 0x9a6a3c) {
  B.lathe(x, y, z, [[0.07 * s, 0], [0.15 * s, 0.07 * s], [0.14 * s, 0.07 * s], [0, 0.02 * s]], 12, c, K.wood);
  for (const [a, r, q] of [[0, 0.07, 0xc8312b], [1.3, 0.075, 0xe0962a], [2.5, 0.07, 0x7a9a38], [3.8, 0.075, 0xe0962a], [5, 0.07, 0xc8312b], [0, 0, 0xd9c23a]]) B.ball(0.04 * s, x + Math.cos(a) * r * s, y + (r ? 0.075 : 0.115) * s, z + Math.sin(a) * r * s, q, S.carpaint, 7, 4);
}
export function towel(B, w, h, x, y, z, c = 0xd8e2ea, st = 0x3f6fa8) { b0(B, w, h, 0.014, x, y, z, c, K.fabric); for (const q of [0.12, 0.2]) b0(B, w + 0.002, 0.016, 0.016, x, y + h * q, z, st, K.fabric); }
export function mug(B, x, y, z, c) { B.lathe(x, y, z, [[0.032, 0], [0.036, 0.085], [0.031, 0.085], [0.028, 0.02], [0, 0.02]], 9, c, S.carpaint); }

// ---------- וילון עם קפלים: תלוי מ-y=0, יורד h, מרכז x=0 ----------
export function curtain(B, w, h, c, { tie = false, band = null } = {}) {
  const n = Math.max(3, Math.round(w / 0.085)), s = w / n, q = (i, y) => { const pinch = tie ? 1 - 0.45 * Math.exp(-((y + h * 0.62) ** 2) / (h * h * 0.02)) : 1; return [(-w / 2 + i * s) * pinch, y, i % 2 ? 0.045 : 0]; };
  const ys = tie ? [0, -h * 0.42, -h * 0.62, -h] : [0, -h];
  B.edge = 0;
  for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i < n; i++) {
    const nn = i % 2 ? [0.5, 0, 0.86] : [-0.5, 0, 0.86], cc = i % 2 ? mul(c, 0.8) : c;
    B.quad(q(i, ys[j + 1]), q(i + 1, ys[j + 1]), q(i + 1, ys[j]), q(i, ys[j]), nn, cc, K.fabric);
    if (band && j === ys.length - 2) { const a = q(i, -h + 0.08), b = q(i + 1, -h + 0.08), a1 = q(i, -h + 0.13), b1 = q(i + 1, -h + 0.13); for (const p of [a, b, a1, b1]) p[2] += 0.003; B.quad(a, b, b1, a1, nn, band, K.fabric); }
  }
  B.edge = 1;
  if (tie) b0(B, w * 0.6, 0.04, 0.07, 0, -h * 0.62 - 0.02, 0.022, band || mul(c, 0.7), K.fabric);
}

// ---------- מנורות ----------
export function pendant(B, x, yc, z, t, metal, big) { // yc — התקרה. מחזיר את גובה האור
  if (t <= 2) { // כיפת זכוכית חלבית
    B.lathe(x, yc, z, [[0, -0.13], [0.12, -0.115], [0.2, -0.06], [0.215, -0.02]], 14, 0xfff0d2, K.lamp); B.lathe(x, yc, z, [[0.225, -0.025], [0.225, 0]], 14, metal, K.metal); return yc - 0.1;
  }
  if (t <= 4) { // אהיל בד תלוי
    const R = big ? 0.27 : 0.2, c = t === 3 ? 0xe8d8b8 : 0xf3efe6; B.rod([x, yc, z], [x, yc - 0.16, z], 0.008, 0x3a3f44, K.metal, 5);
    B.lathe(x, yc - 0.36, z, [[R, 0], [R * 0.86, 0.2]], 16, mix(c, 0xffe2ae, 0.5), K.lamp); B.lathe(x, yc - 0.362, z, [[R * 1.01, -0.006], [R * 1.01, 0.012]], 16, metal, K.metal);
    B.lathe(x, yc - 0.16, z, [[R * 0.87, -0.006], [R * 0.87, 0.006], [0, 0.006]], 16, mul(metal, 0.8), K.metal); B.lathe(x, yc - 0.352, z, [[0, 0], [R * 0.95, 0]], 12, 0xfff3d8, K.lamp); return yc - 0.35;
  }
  const R = big ? 0.42 : 0.24; // טבעת אור שטוחה
  B.lathe(x, yc, z, [[R - 0.07, -0.05], [R - 0.05, -0.062], [R - 0.01, -0.05]], 20, 0xfff3dc, K.lamp); B.lathe(x, yc, z, [[R - 0.01, -0.05], [R, -0.045], [R, 0]], 20, metal, K.metal); B.lathe(x, yc, z, [[0, -0.02], [R - 0.07, -0.02], [R - 0.07, -0.05]], 20, 0xf4f1ea, K.lacquer);
  return yc - 0.08;
}
// נברשת: גוף מסתובב, זרועות מעוגלות, נרות דולקים ונטיפי בדולח
export function chandelier(B, x, yc, z, t, drop = 0.75) {
  const c = GOLD, n = t >= 8 ? 10 : 8, R = t >= 8 ? 0.62 : 0.5, y = yc - drop;
  B.lathe(x, yc, z, [[0.02, -0.05], [0.09, -0.02], [0.1, 0]], 10, c, K.metal); B.rod([x, yc, z], [x, y + 0.18, z], 0.012, c, K.metal, 6);
  B.lathe(x, y, z, [[0, -0.16], [0.03, -0.13], [0.012, -0.09], [0.09, -0.03], [0.1, 0.02], [0.03, 0.07], [0.05, 0.13], [0.015, 0.19]], 12, c, K.metal);
  B.ball(0.045, x, y - 0.2, z, 0xe8f2f6, S.chrome, 8, 5);
  const arm = (r, dy, m, ph, big) => { for (let i = 0; i < m; i++) {
    const a = ph + (i / m) * PI * 2, ca = Math.cos(a), sa = Math.sin(a), p = (q, h) => [x + ca * q, y + h, z + sa * q];
    const pts = [p(0.06, dy), p(r * 0.35, dy - 0.07), p(r * 0.7, dy - 0.06), p(r, dy + 0.03)]; for (let j = 0; j < 3; j++) B.rod(pts[j], pts[j + 1], 0.009, c, K.metal, 3);
    const e = pts[3]; B.lathe(e[0], e[1], e[2], [[0.006, 0], [0.034, 0.022]], 6, c, K.metal); B.lathe(e[0], e[1] + 0.02, e[2], [[0.012, 0], [0.018, 0.075], [0, 0.125]], 5, 0xffe9bf, K.lamp);
    if (big) { B.lathe(e[0], e[1] - 0.075, e[2], [[0, 0], [0.013, 0.028], [0, 0.075]], 4, 0xe8f4fa, S.chrome); const q = p(r * 0.55, dy - 0.13); B.lathe(q[0], q[1], q[2], [[0, 0], [0.011, 0.024], [0, 0.06]], 4, 0xe8f4fa, S.chrome); }
  } };
  arm(R, 0, n, 0, true); if (t >= 7) arm(R * 0.55, 0.13, 6, 0.3, false);
  return y;
}
export function floorLamp(B, h, metal, shade = 0xffe6b8) {
  B.lathe(0, 0, 0, [[0.15, 0], [0.15, 0.018], [0.012, 0.04]], 12, metal, K.metal); B.cyl(0.011, h - 0.32, 0, (h - 0.32) / 2 + 0.02, 0, metal, K.metal, 6, false);
  B.lathe(0, h - 0.34, 0, [[0.2, 0], [0.13, 0.28]], 12, shade, K.lamp); B.lathe(0, h - 0.34, 0, [[0.203, -0.004], [0.202, 0.012]], 12, mul(metal, 0.9), K.metal); B.lathe(0, h - 0.06, 0, [[0.131, -0.006], [0.131, 0.004]], 12, mul(metal, 0.9), K.metal);
}
export function tableLamp(B, x, y, z, c, s = 1) { B.lathe(x, y, z, [[0.05 * s, 0], [0.022 * s, 0.025 * s], [0.055 * s, 0.09 * s], [0.012 * s, 0.17 * s], [0.01 * s, 0.22 * s]], 8, c, S.carpaint); B.lathe(x, y + 0.2 * s, z, [[0.12 * s, 0], [0.075 * s, 0.17 * s]], 12, 0xffe6b8, K.lamp); }
export function sconce(B, x, y, z, metal) { b0(B, 0.07, 0.16, 0.02, x, y, z + 0.01, metal, K.metal); B.rod([x, y + 0.05, z + 0.02], [x, y + 0.05, z + 0.1], 0.008, metal, K.metal, 5); B.lathe(x, y + 0.05, z + 0.1, [[0.045, 0], [0.07, 0.13]], 9, 0xffe6b8, K.lamp); }

// ---------- צמחים ----------
const GREENS = [0x4f7a3a, 0x5f8a42, 0x3f6a34, 0x6f9448, 0x557f3f];
// עלה מקופל (4 משולשים, משני הצדדים): מנקודה p בכיוון a, בהגבהה e, אורך l, רוחב w
function leaf(B, p, a, e, l, w, c) {
  const dx = Math.cos(a), dz = Math.sin(a), ce = Math.cos(e), se = Math.sin(e), tip = [p[0] + dx * l * ce, p[1] + l * se - l * 0.12, p[2] + dz * l * ce], mid = [p[0] + dx * l * 0.5 * ce, p[1] + l * 0.55 * se + l * 0.05, p[2] + dz * l * 0.5 * ce];
  const sx = -dz * w / 2, sz = dx * w / 2, L = [mid[0] + sx, mid[1] - w * 0.12, mid[2] + sz], R = [mid[0] - sx, mid[1] - w * 0.12, mid[2] - sz];
  const n1 = [sx * 2 - dx * se * 0.4, 0.8, sz * 2 - dz * se * 0.4], n2 = [-sx * 2 - dx * se * 0.4, 0.8, -sz * 2 - dz * se * 0.4], c2 = mul(c, 0.8), c3 = mul(c, 0.6);
  B.tri(p, L, tip, n1, c, K.leaf); B.tri(p, tip, R, n2, c2, K.leaf); B.tri(p, tip, L, [-n1[0], -0.5, -n1[2]], c3, K.leaf); B.tri(p, R, tip, [-n2[0], -0.5, -n2[2]], c3, K.leaf);
}
export function plant(B, h, r, { pot: pc = 0xb7774f, seed = 1, kind = 0 } = {}) {
  const R = rnd(seed + 3.1), pr = Math.min(0.19, r * 0.7), ph = Math.min(0.34, h * 0.27);
  B.lathe(0, 0, 0, [[pr * 0.72, 0], [pr * 0.96, ph * 0.86], [pr * 1.06, ph * 0.87], [pr * 1.06, ph], [pr * 0.9, ph - 0.01]], 10, pc, S.carpaint); B.lathe(0, ph - 0.03, 0, [[pr * 0.93, 0], [0, 0.01]], 10, 0x4a3626, K.soil);
  if (h > 0.9 && kind % 2 === 0) { // פיקוס: גזע וכתר עלים
    B.rod([0, ph - 0.03, 0], [0.02, h * 0.62, 0.015], 0.016, 0x6a5238, K.wood, 5); B.rod([0.015, h * 0.45, 0.01], [-0.09, h * 0.7, 0.05], 0.01, 0x6a5238, K.wood, 4);
    for (let i = 0; i < 25; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 25), yy = h * (0.56 + 0.34 * (1 - q) + R() * 0.12), rr = r * 0.55 * q; leaf(B, [Math.cos(a) * rr * 0.6, yy, Math.sin(a) * rr * 0.6], a + (R() - 0.5), 0.5 - q * 0.7 + R() * 0.3, 0.2 + R() * 0.08, 0.1, GREENS[i % 5]); }
  } else { // עלים רחבים מהעציץ
    const n = h > 0.9 ? 16 : 11;
    for (let i = 0; i < n; i++) { const a = i * 2.4 + R(), up = 0.35 + 0.65 * ((i * 7) % n) / n, sy = ph + (h - ph) * up * 0.72, q = r * (0.25 + 0.5 * (1 - up)), p = [Math.cos(a) * q, sy, Math.sin(a) * q]; B.rod([Math.cos(a) * 0.02, ph - 0.02, Math.sin(a) * 0.02], p, 0.006, 0x4f6a34, K.leaf, 3); leaf(B, p, a, 0.55 - up * 0.2, r * 0.85, r * 0.62, GREENS[i % 5]); }
  }
}
export function vase(B, x, y, z, h, c, { gold = false, branch = 0, seed = 1, k = S.carpaint } = {}) {
  const r = h * 0.28; B.lathe(x, y, z, [[r * 0.6, 0], [r * 0.62, h * 0.03], [r, h * 0.42], [r * 0.9, h * 0.62], [r * 0.4, h * 0.84], [r * 0.58, h], [r * 0.3, h * 0.9]], 10, c, k);
  if (gold) { B.lathe(x, y, z, [[r * 1.012, h * 0.4], [r * 1.02, h * 0.45]], 10, GOLD, K.metal); B.lathe(x, y, z, [[r * 0.6, h * 0.98], [r * 0.6, h * 1.005]], 10, GOLD, K.metal); }
  const R = rnd(seed);
  for (let i = 0; i < branch; i++) { const a = i * 2.4 + R(), l = h * (0.7 + R() * 0.5), e = [x + Math.cos(a) * l * 0.35, y + h + l, z + Math.sin(a) * l * 0.35], s = [x, y + h * 0.9, z]; B.rod(s, e, 0.004, 0x6a5238, K.wood, 3); for (let j = 1; j <= 4; j++) { const q = 0.3 + j * 0.18, p = s.map((v, d) => v + (e[d] - v) * q); leaf(B, p, a + (j % 2 ? 1.2 : -1.2), 0.5, h * 0.2, h * 0.08, j % 2 ? 0x8a9a6a : 0x6f8450); } }
}
export function flowers(B, x, y, z, s, c, seed = 1) {
  const R = rnd(seed); B.lathe(x, y, z, [[0.035 * s, 0], [0.05 * s, 0.05 * s], [0.03 * s, 0.14 * s], [0.042 * s, 0.17 * s]], 9, 0xe9eef0, S.carpaint);
  for (let i = 0; i < 7; i++) { const a = i * 2.4, q = i ? 0.075 * s : 0, p = [x + Math.cos(a) * q, y + (0.26 + R() * 0.05) * s, z + Math.sin(a) * q]; B.rod([x, y + 0.15 * s, z], p, 0.003, 0x4f7a3a, K.leaf, 3); B.ball(0.028 * s, p[0], p[1], p[2], i % 3 ? c : mix(c, 0xffffff, 0.5), K.fabric, 6, 3); }
}

// ---------- תמונות ----------
export function frame(B, w, h, c, k = K.wood, f = 0.05) {
  for (const s of [-1, 1]) { B.box(w, f, 0.035, 0, s * (h / 2 - f / 2), 0.0175, c, k, 0, SN); B.box(f, h - f * 2, 0.035, s * (w / 2 - f / 2), 0, 0.0175, c, k, 0, { nz: true, top: true, bottom: true }); }
}
// נוף מצויר: שמיים במעבר צבע, שמש, רכסי הרים, ים / שדות / בתי אבן, ברושים. בלי דמויות. המקור במרכז, החזית ל-+Z
export function landscape(B, w, h, fc, seed, fk = K.wood) {
  const mini = w < 0.3;
  const f = Math.min(0.06, w * 0.06), R = rnd(seed * 7.7 + 0.31), W = w - f * 2, H = h - f * 2, X0 = -W / 2, Y0 = -H / 2, z = 0.01;
  frame(B, w, h, fc, fk, f);
  const SK = [[0x5f97c4, 0xd8e8ee], [0x7b6aa0, 0xf3b27a], [0x4f88b8, 0xf0d9b0], [0x86b4cf, 0xf6ecd2]][(R() * 4) | 0], kind = Math.floor(seed) % 4, hz = Y0 + H * 0.42;
  B.quadC([X0, hz - 0.02, z], [-X0, hz - 0.02, z], [-X0, -Y0, z], [X0, -Y0, z], [0, 0, 1], [SK[1], SK[1], SK[0], SK[0]]);
  const sx = X0 + W * (0.2 + R() * 0.6);
  const ns = mini ? 5 : 10; for (let i = 0; i < ns; i++) { const a = (i / ns) * PI * 2, b = ((i + 1) / ns) * PI * 2, r = H * 0.06, cy = hz + H * 0.3, zz = z + 0.001; B.tri([sx, cy, zz], [sx + Math.cos(a) * r, cy + Math.sin(a) * r, zz], [sx + Math.cos(b) * r, cy + Math.sin(b) * r, zz], [0, 0, 1], 0xfff0b8); }
  const ridge = (y, amp, c1, c2, zz, n0 = 6) => { const n = mini ? 2 : n0; let py = y + amp * R(); for (let i = 0; i < n; i++) { const a = X0 + (W * i) / n, b = X0 + (W * (i + 1)) / n, ny = y + amp * R(); B.quadC([a, Y0, zz], [b, Y0, zz], [b, ny, zz], [a, py, zz], [0, 0, 1], [c2, c2, c1, c1]); py = ny; } };
  ridge(hz, H * 0.2, 0x8a9fb4, 0x8a9fb4, z + 0.002);
  if (kind === 0) { // ים, חוף ומפרש
    B.quadC([X0, Y0, z + 0.003], [-X0, Y0, z + 0.003], [-X0, hz, z + 0.003], [X0, hz, z + 0.003], [0, 0, 1], [0x1f6f92, 0x1f6f92, 0x6fb4cc, 0x6fb4cc]);
    ridge(Y0 + H * 0.08, H * 0.05, 0xe4cf9c, 0xcfb47c, z + 0.005, 5); B.tri([sx - W * 0.05, hz - H * 0.06, z + 0.004], [sx + W * 0.02, hz - H * 0.06, z + 0.004], [sx, hz + H * 0.14, z + 0.004], [0, 0, 1], 0xfdfaf0); B.plate(sx - W * 0.06, sx + W * 0.04, hz - H * 0.09, hz - H * 0.065, z + 0.004, 0x6a4326);
  } else {
    ridge(Y0 + H * 0.28, H * 0.12, kind === 2 ? 0xc9a466 : 0x7f9f56, kind === 2 ? 0xa8843e : 0x5a7c3c, z + 0.003);
    if (kind >= 2) for (let i = 0; i < (mini ? 2 : 6); i++) { const q = X0 + W * (0.12 + i * 0.13 + R() * 0.03), hh = H * (0.12 + R() * 0.1), ww = W * 0.08, y = Y0 + H * 0.24 + R() * H * 0.05; B.plate(q - ww / 2, q + ww / 2, y, y + hh, z + 0.004 + i * 0.0002, [0xeadbb8, 0xddcaa0, 0xf0e4c8][i % 3]); if (i % 2) B.tri([q - ww * 0.6, y + hh, z + 0.005], [q + ww * 0.6, y + hh, z + 0.005], [q, y + hh * 1.45, z + 0.005], [0, 0, 1], 0xb5583a); B.plate(q - ww * 0.12, q + ww * 0.12, y + hh * 0.4, y + hh * 0.7, z + 0.0055, 0x5a6a78); }
    ridge(Y0 + H * 0.1, H * 0.1, 0x5f8242, 0x3f5e2c, z + 0.006, 6);
    if (!mini) for (let i = 0; i < 4; i++) { const q = X0 + W * (0.08 + 0.27 * i + R() * 0.08), hh = H * (0.2 + R() * 0.16); B.tri([q - W * 0.018, Y0 + H * 0.08, z + 0.007], [q + W * 0.018, Y0 + H * 0.08, z + 0.007], [q, Y0 + H * 0.08 + hh, z + 0.007], [0, 0, 1], i % 2 ? 0x2f5230 : 0x3a6238); }
  }
}
// ציור ילדים: דף לבן, צורות פשוטות (בית ושמש, מכונית, פרחים, קשת) — בלי דמויות
export function kidDrawing(B, x, y, z, s, kind, tilt = 0) {
  B.tilt(x, y, z, tilt, 'z'); const w = 0.28 * s, h = 0.21 * s, Z = 0.004;
  b0(B, w, h, 0.004, 0, -h / 2, 0, 0xfdfcf7, K.plain, SN);
  const p = (a, b, c, d, col) => B.plate(a * w, b * w, c * h, d * h, Z, col);
  const dot = (cx, cy, r, col, n = 7) => { for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, q = ((i + 1) / n) * PI * 2; B.tri([cx * w, cy * h, Z + 0.0015], [cx * w + Math.cos(a) * r * h, cy * h + Math.sin(a) * r * h, Z + 0.0015], [cx * w + Math.cos(q) * r * h, cy * h + Math.sin(q) * r * h, Z + 0.0015], [0, 0, 1], col); } };
  p(-0.45, 0.45, -0.44, -0.34, 0x6fae4a);
  if (kind % 4 === 0) { p(-0.2, 0.12, -0.34, 0.02, 0xe5b04a); B.tri([-0.26 * w, 0.02 * h, Z + 0.001], [0.18 * w, 0.02 * h, Z + 0.001], [-0.04 * w, 0.26 * h, Z + 0.001], [0, 0, 1], 0xc8462a); p(-0.09, 0.01, -0.34, -0.12, 0x6a4326); dot(0.32, 0.28, 0.13, 0xf2c62e); }
  else if (kind % 4 === 1) { p(-0.32, 0.26, -0.24, -0.04, 0xc8312b); p(-0.2, 0.1, -0.04, 0.14, 0x3f8fc4); dot(-0.18, -0.26, 0.1, 0x2a2d2f); dot(0.13, -0.26, 0.1, 0x2a2d2f); dot(-0.32, 0.3, 0.11, 0xf2c62e); }
  else if (kind % 4 === 2) { for (let i = 0; i < 3; i++) { const q = -0.28 + i * 0.28; p(q - 0.012, q + 0.012, -0.34, -0.02, 0x3f7a34); dot(q, 0.04, 0.12, [0xe0608a, 0x7a5ac4, 0xe5852a][i], 6); dot(q, 0.04, 0.045, 0xf6d84a, 6); } }
  else [0xc8312b, 0xe5852a, 0xf2c62e, 0x5fa84a, 0x3f7fc4].forEach((c, i) => { const r0 = 0.62 - i * 0.075, r1 = r0 - 0.075; for (let j = 0; j < 8; j++) { const a = (j / 8) * PI, q = ((j + 1) / 8) * PI, P = (r, g) => [Math.cos(g) * r * h, -0.3 * h + Math.sin(g) * r * h, Z + 0.001]; B.quad(P(r1, a), P(r0, a), P(r0, q), P(r1, q), [0, 0, 1], c, K.plain); } });
  B.pop();
}
export function wallClock(B, r, c, k = K.wood, hour = 10.17) {
  const disc = (rr, dep, z, col, kk, n = 20) => { for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, b = ((i + 1) / n) * PI * 2, P = (q, zz) => [Math.cos(q) * rr, Math.sin(q) * rr, zz]; B.tri([0, 0, z + dep], P(a, z + dep), P(b, z + dep), [0, 0, 1], col, kk); B.edge = 0; B.quad(P(a, z), P(b, z), P(b, z + dep), P(a, z + dep), [Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0], col, kk); B.edge = 1; } };
  disc(r, 0.035, 0, c, k); disc(r * 0.88, 0.003, 0.035, 0xfaf7ee, K.plain);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, q = r * 0.76; B.tilt(Math.sin(a) * q, Math.cos(a) * q, 0.0395, -a, 'z'); B.plate(-0.006, 0.006, i % 3 ? -0.012 : -0.022, i % 3 ? 0.012 : 0.022, 0, 0x2a2d2f); B.pop(); }
  for (const [a, l, w] of [[(hour / 12) * PI * 2, 0.45, 0.012], [(hour % 1) * PI * 2, 0.68, 0.008]]) { B.tilt(0, 0, 0.041, -a, 'z'); B.plate(-w, w, -0.03, r * l, 0, 0x1c1f21); B.pop(); }
}

// ---------- צעצועים ----------
const TOY = [0xc8312b, 0x2f6fb0, 0xf2c62e, 0x4f9a4a, 0xe5852a];
export function toyBlocks(B, x, y, z, seed = 1) { const R = rnd(seed); for (const [px, py, pz, i] of [[0, 0, 0, 0], [0.13, 0, 0.03, 1], [0.05, 0.1, 0.01, 2], [-0.14, 0, 0.09, 3], [0.28, 0, -0.06, 4], [0.2, 0, 0.17, 2]]) B.box(0.1, 0.1, 0.1, x + px, y + py + 0.05, z + pz, TOY[i], K.wood, R() * 1.2, SB); }
export function toyTrain(B, x, y, z, ry = 0, n = 4) {
  B.at(x, y, z, ry);
  for (let i = 0; i < n; i++) {
    const px = -i * 0.2, c = TOY[(i + 1) % 5]; b0(B, 0.17, 0.02, 0.085, px, 0.03, 0, 0xc79a62, K.wood);
    if (!i) { B.rod([px - 0.03, 0.088, 0], [px + 0.075, 0.088, 0], 0.036, TOY[0], K.wood, 9, true); b0(B, 0.06, 0.1, 0.08, px - 0.05, 0.05, 0, TOY[1], K.wood); b0(B, 0.075, 0.012, 0.095, px - 0.05, 0.15, 0, TOY[2], K.wood); B.lathe(px + 0.05, 0.12, 0, [[0.01, 0], [0.018, 0.04], [0, 0.04]], 7, 0x2a2d2f, K.wood); }
    else { b0(B, 0.15, 0.05, 0.075, px, 0.05, 0, c, K.wood); if (i % 2) for (let j = 0; j < 3; j++) B.rod([px - 0.05, 0.11, -0.022 + j * 0.022], [px + 0.05, 0.11, -0.022 + j * 0.022], 0.011, 0xa5794a, K.wood, 5, true); }
    for (const a of [-0.05, 0.05]) B.rod([px + a, 0.025, -0.052], [px + a, 0.025, 0.052], 0.025, 0x3a2a1e, K.wood, 8, true);
  }
  B.pop();
}
export function toyBall(B, x, y, z, r = 0.12) { // כדור בפלחי צבע
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) {
    const a0 = (i / 9) * PI * 2, a1 = ((i + 1) / 9) * PI * 2, e0 = (j / 4 - 0.5) * PI, e1 = ((j + 1) / 4 - 0.5) * PI, P = (g, e) => [Math.cos(e) * Math.cos(g), Math.sin(e), Math.cos(e) * Math.sin(g)], W = (v) => [x + v[0] * r, y + r + v[1] * r, z + v[2] * r];
    const A = P(a0, e0), Q = P(a0, e1), C = P(a1, e1), D = P(a1, e0), n = P((a0 + a1) / 2, (e0 + e1) / 2), c = [0xc8312b, 0xfaf7ee, 0x2f6fb0][i % 3];
    if (j < 3) B.tri(W(A), W(Q), W(C), n, c, S.carpaint); if (j) B.tri(W(A), W(C), W(D), n, c, S.carpaint); if (j === 3) B.tri(W(A), W(Q), W(D), n, c, S.carpaint);
  }
}
export function toyCar(B, x, y, z, ry, c, s = 1) {
  B.at(x, y, z, ry); b0(B, 0.24 * s, 0.045 * s, 0.1 * s, 0, 0.022 * s, 0, c, S.carpaint);
  const lo = 0.067 * s, hi = 0.108 * s, g = 0x24303a;
  B.quad([-0.075 * s, lo, 0.045 * s], [0.06 * s, lo, 0.045 * s], [0.03 * s, hi, 0.038 * s], [-0.055 * s, hi, 0.038 * s], [0, 0.2, 1], g, K.glass); B.quad([0.06 * s, lo, -0.045 * s], [-0.075 * s, lo, -0.045 * s], [-0.055 * s, hi, -0.038 * s], [0.03 * s, hi, -0.038 * s], [0, 0.2, -1], g, K.glass);
  B.quad([0.06 * s, lo, 0.045 * s], [0.06 * s, lo, -0.045 * s], [0.03 * s, hi, -0.038 * s], [0.03 * s, hi, 0.038 * s], [1, 0.6, 0], g, K.glass); B.quad([-0.075 * s, lo, -0.045 * s], [-0.075 * s, lo, 0.045 * s], [-0.055 * s, hi, 0.038 * s], [-0.055 * s, hi, -0.038 * s], [-1, 0.6, 0], g, K.glass);
  b0(B, 0.09 * s, 0.005 * s, 0.078 * s, -0.012 * s, 0.107 * s, 0, c, S.carpaint); for (const a of [-0.07, 0.07]) B.rod([a * s, 0.024 * s, -0.052 * s], [a * s, 0.024 * s, 0.052 * s], 0.024 * s, 0x1c1f21, S.rubber, 6, true);
  B.pop();
}

// ---------- אישי: כובע, מעיל, נעליים, מטרייה ----------
export function hat(B, x, y, z, s = 1) { B.lathe(x, y, z, [[0.15 * s, 0.006], [0.155 * s, 0.012], [0.085 * s, 0.01], [0.082 * s, 0.03]], 12, 0x17181b, K.fabric); B.lathe(x, y + 0.028, z, [[0.084 * s, 0], [0.083 * s, 0.022]], 12, 0x2c2e33, S.leather); B.lathe(x, y + 0.05, z, [[0.082 * s, 0], [0.074 * s, 0.065], [0, 0.066]], 12, 0x17181b, K.fabric); }
export function coat(B, x, y, z, c, l = 0.85, w = 0.4) { B.soft(w, l, 0.12, x, y - l, z, c, K.fabric, 0.05); for (const s of [-1, 1]) B.soft(0.1, l * 0.66, 0.1, x + s * (w / 2 + 0.03), y - l * 0.72, z, mul(c, 0.92), K.fabric, 0.04); B.plate(x - 0.006, x + 0.006, y - l + 0.03, y - 0.1, z + 0.062, mul(c, 0.6), K.fabric); for (let i = 0; i < 3; i++) B.ball(0.009, x + 0.03, y - 0.25 - i * 0.14, z + 0.062, 0x2a2a2a, S.carpaint, 5, 3); }
export function shoePair(B, x, y, z, c, ry = 0, s = 1) { // נעל: גוף נמוך לפנים (שפוע), עקב וסוליה
  B.at(x, y, z, ry); const g = mul(c, 1.25);
  for (const q of [-0.055, 0.055]) { const X = 0.043 * s, o = q * s, L = 0.135 * s, h1 = 0.055 * s, h2 = 0.095 * s; b0(B, X * 2, h1, L * 2, o, 0.004, 0, c, S.leather, { bottom: true, top: true }); B.edge = 0; B.quad([o - X, h1, L], [o + X, h1, L], [o + X * 0.8, h2, -0.02 * s], [o - X * 0.8, h2, -0.02 * s], [0, 0.95, 0.3], g, S.leather); B.quad([o - X * 0.8, h2, -0.02 * s], [o + X * 0.8, h2, -0.02 * s], [o + X * 0.8, h2, -L], [o - X * 0.8, h2, -L], [0, 1, 0], mul(c, 0.45), K.fabric); for (const e of [-1, 1]) B.quad(...(e > 0 ? [[o + X, h1, L], [o + X, h1, -L], [o + X * 0.8, h2, -L], [o + X * 0.8, h2, -0.02 * s]] : [[o - X, h1, -L], [o - X, h1, L], [o - X * 0.8, h2, -0.02 * s], [o - X * 0.8, h2, -L]]), [e, 0.3, 0], c, S.leather); B.quad([o + X, h1, -L], [o - X, h1, -L], [o - X * 0.8, h2, -L], [o + X * 0.8, h2, -L], [0, 0, -1], c, S.leather); B.edge = 1; }
  B.pop();
}
export function umbrella(B, x, z) { B.lathe(x, 0, z, [[0.11, 0], [0.12, 0.42], [0.11, 0.42], [0.1, 0.04]], 12, 0x7a5a3a, K.wood); B.rod([x + 0.03, 0.05, z], [x - 0.02, 0.8, z + 0.02], 0.026, 0x1f2c4a, K.fabric, 7); B.rod([x - 0.02, 0.8, z + 0.02], [x - 0.025, 0.88, z + 0.02], 0.012, 0x6a4326, K.wood, 6, true); }

// ---------- שטיח ----------
export function rug(B, w, d, c, { t = 3, kids = false } = {}) {
  const y = 0.012, k = K.grass, e = (a, b, q, r, yy, col) => { B.edge = 0; B.quad([a, yy, r], [b, yy, r], [b, yy, q], [a, yy, q], [0, 1, 0], col, k); B.edge = 1; };
  const X = w / 2, Z = d / 2, dk = mul(c, 0.62), lt = mix(c, 0xf1e4c4, 0.62), ac = t >= 7 ? 0xcfa648 : mix(c, 0x20304a, 0.55);
  b0(B, w, y, d, 0, 0, 0, dk, k, SB);
  if (kids) { // שטיח משחק: כבישים, דשא ואגם
    e(-X + 0.05, X - 0.05, -Z + 0.05, Z - 0.05, y + 0.002, 0x7fb85f); for (const q of [-0.28, 0.3]) e(-X + 0.05, X - 0.05, q * d - 0.08, q * d + 0.08, y + 0.004, 0x5a6066); for (const q of [-0.3, 0.12]) e(q * w - 0.08, q * w + 0.08, -Z + 0.05, Z - 0.05, y + 0.006, 0x5a6066);
    for (let i = 0; i < 9; i++) e(-X + 0.14 + i * w * 0.108, -X + 0.22 + i * w * 0.108, -0.28 * d - 0.008, -0.28 * d + 0.008, y + 0.008, 0xf4f1e6);
    e(w * 0.24, w * 0.42, -d * 0.12, d * 0.12, y + 0.006, 0x4f9fc8); for (const [a, b, col] of [[-0.42, 0, 0xc8462a], [-0.1, 0.02, 0xe5b04a], [-0.12, 0.42, 0x8a6ab0], [0.34, -0.42, 0xe5852a]]) e(a * w - 0.07, a * w + 0.07, b * d - 0.06, b * d + 0.06, y + 0.008, col); return;
  }
  e(-X + 0.05, X - 0.05, -Z + 0.05, Z - 0.05, y + 0.002, lt); e(-X + 0.09, X - 0.09, -Z + 0.09, Z - 0.09, y + 0.004, dk); e(-X + 0.2, X - 0.2, -Z + 0.2, Z - 0.2, y + 0.006, lt); e(-X + 0.225, X - 0.225, -Z + 0.225, Z - 0.225, y + 0.008, c);
  // עיטור: מעוינים בשוליים ומדליון במרכז
  const dia = (x, z, a, b, col, yy) => { B.tri([x - a, yy, z], [x, yy, z + b], [x + a, yy, z], [0, 1, 0], col, k); B.tri([x - a, yy, z], [x + a, yy, z], [x, yy, z - b], [0, 1, 0], col, k); };
  const nx = Math.max(4, Math.round(w / 0.24)), nz = Math.max(3, Math.round(d / 0.24));
  for (const s of [-1, 1]) { for (let i = 0; i < nx; i++) dia(-X + 0.2 + ((w - 0.4) * (i + 0.5)) / nx, s * (Z - 0.145), 0.055, 0.038, i % 2 ? lt : ac, y + 0.007); for (let i = 0; i < nz; i++) dia(s * (X - 0.145), -Z + 0.2 + ((d - 0.4) * (i + 0.5)) / nz, 0.038, 0.055, i % 2 ? lt : ac, y + 0.007); }
  const q = Math.min(X, Z) * 0.62; [[1.35, 1, dk], [1.18, 0.86, lt], [0.95, 0.68, ac], [0.5, 0.36, lt]].forEach(([a, b, col], i) => dia(0, 0, q * a, q * b, col, y + 0.01 + i * 0.002));
  for (const s of [-1, 1]) for (const g of [-1, 1]) dia(s * (X - 0.33), g * (Z - 0.33), 0.09, 0.09, ac, y + 0.01);
  if (t >= 3) for (const s of [-1, 1]) for (let i = 1; i < Math.round(d / 0.06); i += 2) { const z = -Z + 0.03 + i * 0.06; e(s > 0 ? X : -X - 0.05, s > 0 ? X + 0.05 : -X, z - 0.012, z + 0.012, 0.006, 0xefe4c8); }
}
