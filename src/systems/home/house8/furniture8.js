// בית השחקן — הריהוט של הפנים: כל פריט של המחולל (plan8.js, סוגי HIN.K) נבנה בקוד. רהיטים שיש להם בונה בערכה של
// home/furniture.js (מיטה, ספה, כורסה, כיסא, שולחן, שולחן עבודה, ארון, מקרר, כיור, אסלה, אמבטיה, מקלחת) — דרכה, בצבעי הפלטה
// של הרמה; החפצים הקטנים (ספרים, שולחן שבת, כלי מטבח, מנורות, צמחים, צעצועים) — home/props.js; השאר — כאן.
// המערכת המקומית: המקור במרכז הפריט על הרצפה, החזית ל-+Z (כמו furniture.js).
import * as THREE from 'three';
import { K } from '../geom.js';
import { addFurniture } from '../furniture.js';
import { S, SURF, hex, mul, mix, rnd } from '../inside.js';
import * as Pr from '../props.js';
import { cup as winCup, empty as winEmpty } from '../../goals/cups.js'; // הגביעים שהשחקן הרוויח
import { drawPiece } from '../mine/pieces.js'; // מה שקנו בחנויות העיר
import { piece } from '../../../shared/furnish.js';
import * as Kp from './keep8.js'; // מה שיוסף קנה בחנות כלי הבית

const SB = { bottom: true }, SBN = { bottom: true, nz: true }, SN = { nz: true };
const b0 = (B, w, h, d, x, y0, z, c, k, skip = null, ry = 0) => B.box(w, h, d, x, y0 + h / 2, z, c, k, ry, skip);
const TOYC = [0xc8312b, 0x2f6fb0, 0xf2c62e, 0x2b2f36, 0x4f9a4a, 0xe06a1a];
const CHROME = 0xd5d9dc;
// משטח העבודה והחזיתות של המטבח, לפי הרמה (משותף לארונות, לאי ולמילוי בין הארונות)
export function kitchenStyle(P, t) {
  const wood = hex(P.wood);
  return {
    front: [0, mul(wood, 1.12), mix(0x8f9a72, wood, 0.15), mix(wood, 0x6b4428, 0.3), 0xe9e4d8, 0xf2f0ea, 0xefeadf, 0x5a2a22, 0x24305c][t], frontK: t <= 3 ? SURF.wood : SURF.carpaint,
    top: [0, 0xd8cdb8, 0xe6ddc8, 0x5a5650, 0xeceae4, 0xf2f0ea, 0xf0ebe0, 0xe6dcc4, 0xf6f1e6][t], topK: t <= 1 ? S.terrazzo : K.marble, handle: t >= 6 ? Pr.GOLD : hex(P.metal), splash: [0, 0xf0ebdd, 0xe3ead8, 0xd9cfb8, 0xdfe8ea, 0xe9eef0, 0xf2ede2, 0xe9dcc0, 0xf4efe4][t],
  };
}

// ---- פריטים גדולים שיש להם ציור משלהם ----
function openCloset(B, w, d, h, wood, metal) { // ארון פתוח: חולצות לבנות, חליפות, כובעים
  const dark = mul(wood, 0.7);
  b0(B, w, h, 0.03, 0, 0, -d / 2 + 0.015, dark, K.wood, SB); for (const s of [-1, 1]) b0(B, 0.03, h, d, s * (w / 2 - 0.015), 0, 0, wood, K.wood, SBN);
  for (const yy of [0, 0.42, h - 0.42, h - 0.03]) b0(B, w - 0.06, 0.03, d - 0.02, 0, yy, 0, wood, K.wood, SN);
  for (const yy of [0.05, 0.24]) { b0(B, w - 0.08, 0.17, 0.02, 0, yy, d / 2 - 0.02, mul(wood, 1.15), K.wood); b0(B, 0.2, 0.014, 0.02, 0, yy + 0.1, d / 2, metal, K.metal); }
  B.rod([-w / 2 + 0.03, h - 0.5, 0], [w / 2 - 0.03, h - 0.5, 0], 0.012, metal, K.metal, 6);
  const n = Math.floor((w - 0.14) / 0.085);
  for (let i = 0; i < n; i++) { const px = -w / 2 + 0.1 + i * 0.085, sh = i < n * 0.55, l = sh ? 0.72 : 0.98, c = sh ? (i % 4 === 3 ? 0xcfe0ee : 0xf6f5f1) : i % 3 ? 0x22252b : 0x2c3348; b0(B, 0.05, l, d - 0.16, px, h - 0.52 - l, 0, c, K.fabric, SBN); }
  Pr.hat(B, -w / 4, h - 0.39, 0.02, 0.95); Pr.hat(B, w / 4, h - 0.39, 0.02, 0.95); b0(B, w - 0.12, 0.012, 0.02, 0, h - 0.045, d / 2 - 0.05, 0xffe2b0, K.lamp);
}
function stove(B, w, d, h, t, seed, kp) { // תנור נירוסטה עם שתי כיריים נפרדות (חלב — כחול, בשר — אדום), כפתורים, מגבת על הידית וסירים
  const z = d / 2, sw = w / 2 - 0.05;
  b0(B, w - 0.02, 0.7, 0.024, 0, 0.12, z, 0xc3c9cc, K.metal, SN); b0(B, w - 0.16, 0.36, 0.008, 0, 0.24, z + 0.014, 0x14181b, K.glass, SN); b0(B, w - 0.22, 0.09, 0.004, 0, 0.27, z + 0.019, 0x7a3a12, S.glow, SN); b0(B, w - 0.24, 0.012, 0.004, 0, 0.4, z + 0.019, 0x8a9094, K.metal, SN);
  B.rod([-w / 2 + 0.09, 0.67, z + 0.05], [w / 2 - 0.09, 0.67, z + 0.05], 0.012, 0xe4e8ea, K.metal, 6); for (const s of [-1, 1]) b0(B, 0.02, 0.02, 0.05, s * (w / 2 - 0.12), 0.66, z + 0.025, 0xe4e8ea, K.metal, SN);
  for (let i = 0; i < 5; i++) { B.push(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(-w / 2 + 0.14 + i * (w - 0.28) / 4, 0.755, z + 0.02)); B.cyl(0.02, 0.022, 0, 0, 0, i < 2 ? 0x3f6fb0 : i > 2 ? 0xb5342a : 0x2a2d2f, S.carpaint, 9, true); B.pop(); }
  Pr.towel(B, 0.2, 0.32, w * 0.2, 0.36, z + 0.066, t >= 7 ? 0xf6efe0 : 0xe6edf0, t >= 7 ? Pr.GOLD : 0xc0503a);
  for (const s of [-1, 1]) {
    const px = s * (w / 4); b0(B, sw, 0.012, 0.5, px, h, 0, 0x181b1d, K.glass, SB); b0(B, sw, 0.004, 0.02, px, h + 0.012, 0.235, s < 0 ? 0x3f6fb0 : 0xb5342a, S.carpaint, SB);
    for (const q of [-0.13, 0.11]) B.lathe(px, h + 0.012, q, [[0.075, 0], [0.075, 0.012], [0.05, 0.014], [0.05, 0.004], [0, 0.004]], 10, 0x3a3f42, K.metal);
  }
  if (kp.pots) Kp.pots(B, w, h + 0.026); else {
  Pr.pot(B, -w / 4, h + 0.026, -0.13, 0.1, 0.13, t >= 7 ? 0xc77f3a : CHROME); Pr.pot(B, w / 4, h + 0.026, -0.13, 0.115, 0.17, t <= 3 ? 0xb5342a : CHROME, true, t <= 3 ? S.carpaint : K.metal);
  }
  // הלהבות הקדמיות פנויות לבישול: הקומקום והמחבת שעליהן — life/room.js
}
// מה שמונח על המשטח: צנצנות, קרש חיתוך, סכינים, תבלינים, קומקום, מצנם…
function counterTop(B, w, d, h, t, i, KS, wood, acc, kp = {}) {
  if (kp.prep) { if (kp.bread) Kp.bread(B, -w / 2 + 0.24, h, -0.06); else if (w > 0.6) Pr.jars(B, -w / 2 + 0.1, h, -0.2, 2, KS.splash, wood); if (w > 0.7) Pr.knifeBlock(B, w / 2 - 0.12, h, -0.17); return; } // כאן חותכים: האמצע פנוי, והקרש — life/room.js
  if (kp.bread) { Kp.bread(B, w > 0.7 ? -w / 2 + 0.24 : 0, h, -0.06); if (w > 0.85) Pr.cutting(B, w / 2 - 0.22, h, 0.05); return; } // ארגז הלחם של יוסף, ולידו קרש החיתוך
  if (w < 0.3) return;
  if (w <= 0.7) { if (i % 2) Pr.jars(B, -0.06, h, -0.1, 2, KS.splash, wood); else Pr.knifeBlock(B, 0, h, -0.15); return; }
  if (i === 0) { Pr.jars(B, -w / 2 + 0.1, h, -0.12, 4, KS.splash, wood); Pr.cutting(B, w / 2 - 0.26, h, 0.05); }
  else if (i === 1) { Pr.cutting(B, -0.05, h, 0.06); Pr.knifeBlock(B, w / 2 - 0.12, h, -0.15); Pr.fruitBowl(B, -w / 2 + 0.17, h, -0.1, 0.85); }
  else if (i === 2) { Pr.spices(B, -w / 2 + 0.26, h, -d / 2 + 0.06, 0.42, wood); B.lathe(w / 2 - 0.13, h, -0.1, [[0.05, 0], [0.055, 0.01], [0.055, 0.24], [0.02, 0.24], [0.012, 0.3], [0, 0.3]], 9, 0xf6f5f0, K.fabric); Pr.mug(B, 0.12, h, 0.08, acc); Pr.mug(B, 0.24, h, 0.02, 0xf4f1ea); }
  else { b0(B, 0.3, 0.2, 0.2, -w / 2 + 0.22, h, -0.12, t >= 5 ? 0xc3c9cc : 0xb5342a, t >= 5 ? K.metal : S.carpaint, SB); for (const q of [-0.05, 0.05]) b0(B, 0.18, 0.012, 0.022, -w / 2 + 0.22, h + 0.2, -0.12 + q, 0x1c1f21, S.rubber, SB); Pr.kettle(B, w / 2 - 0.17, h, -0.05, t >= 7 ? Pr.GOLD : CHROME); }
}
function fireplace(B, w, d, h, t, rich, dark, acc, seed) { // אח: מסגרת אבן/שיש, תא לבנים, בולי עץ ואש, אדן עם שעון ופמוטים
  const st = rich ? 0xf2ede4 : 0xd8c8a8, sk = rich ? K.marble : K.stone, z = d / 2, iw = w * 0.56, ih = h * 0.56, zb = -d / 2 + 0.1;
  for (const s of [-1, 1]) b0(B, (w - iw) / 2, h, d, s * (iw / 2 + (w - iw) / 4), 0, 0, st, sk, SBN);
  b0(B, iw, h - ih, d, 0, ih, 0, st, sk, { nz: true, px: true, nx: true }); B.plate(-iw / 2, iw / 2, 0, ih, zb, 0x4a2a20, S.brick);
  b0(B, w + 0.1, 0.03, 0.36, 0, 0, z + 0.12, mul(st, 0.85), sk, SB);
  for (let i = 0; i < 3; i++) B.rod([-0.2 + i * 0.03, 0.09 + (i === 2 ? 0.08 : 0), -0.02 + (i % 2) * 0.1], [0.2 - i * 0.02, 0.09 + (i === 2 ? 0.1 : 0), 0.03 + (i % 2) * 0.08], 0.04, 0x4a3020, K.wood, 7, true);
  const R = rnd(seed); for (let i = 0; i < 9; i++) { const px = -0.2 + i * 0.05, hh = 0.14 + R() * 0.2, zz = 0.02 + R() * 0.08; B.tri([px - 0.045, 0.1, zz], [px + 0.045, 0.1, zz], [px + (R() - 0.5) * 0.05, 0.1 + hh, zz], [0, 0, 1], [0xff8a2a, 0xffc04a, 0xff5a1a][i % 3], K.lamp); }
  b0(B, w + 0.16, 0.07, d + 0.12, 0, h, 0.04, rich ? st : dark, rich ? K.marble : K.wood, SN);
  if (t >= 7) { b0(B, w * 0.9, 0.02, 0.012, 0, h - 0.06, z + 0.006, Pr.GOLD, K.metal); for (const s of [-1, 1]) b0(B, 0.06, h - 0.12, 0.02, s * (w / 2 - 0.09), 0.04, z + 0.01, Pr.GOLD, K.metal); }
  const yy = h + 0.07; b0(B, 0.2, 0.26, 0.1, 0, yy, 0.02, dark, K.wood, SB); B.at(0, yy + 0.15, 0.071, 0); Pr.wallClock(B, 0.075, Pr.GOLD, K.metal); B.pop();
  for (const s of [-1, 1]) { Pr.candlestick(B, s * w * 0.26, yy, 0.02, 0.26, rich ? Pr.GOLD : Pr.SILVER); Pr.vase(B, s * w * 0.42, yy, 0.02, 0.2, rich ? 0x23306a : acc, { gold: rich, branch: 3, seed: seed + s }); }
}
function cases(B, it, w, d, hh, t, low, wood, dark, fab, acc, seed, cups = null) { // גביעים, ויטרינה של דגמים, מדף
  const n = it.k === 'trophy' ? 4 : Math.max(2, Math.floor(hh / 0.42)), glass = it.k !== 'shelf', tk = 0.03, m = Math.max(2, Math.floor(w / 0.34));
  if (!low) b0(B, w, hh, 0.02, 0, 0, -d / 2 + 0.01, it.k === 'trophy' ? mix(fab, 0x101018, 0.35) : mul(wood, 0.8), it.k === 'trophy' ? K.fabric : K.wood, SBN);
  for (const s of [-1, 1]) b0(B, tk, hh, d, s * (w / 2 - tk / 2), 0, 0, wood, K.wood, low ? SB : SBN);
  b0(B, w + 0.03, 0.04, d + 0.03, 0, hh, 0, dark, K.wood, low ? null : SN); b0(B, w - tk * 2, 0.08, d - 0.03, 0, 0, 0, dark, K.wood, SB);
  for (let r = 0; r < n; r++) {
    const yy = 0.08 + ((hh - 0.08) * r) / n; if (r) b0(B, w - tk * 2, 0.02, d - 0.03, 0, yy - 0.02, 0, glass ? 0xcfe2e8 : mul(wood, 1.12), glass ? K.glass : K.wood);
    for (let c = 0; c < (it.k === 'trophy' ? 0 : m); c++) {
      const px = -w / 2 + 0.17 + (c * (w - 0.34)) / Math.max(1, m - 1), q = (r * 3 + c + seed) % 6;
      if (it.k === 'vitrine') Pr.toyCar(B, px, yy, 0, 0.35, TOYC[(r * 2 + c) % 6], 1);
      else if (q === 0) Pr.vase(B, px, yy, 0, 0.2, acc, {});
      else if (q === 1) Pr.booksRow(B, px - 0.13, px + 0.14, yy, d / 2 - 0.05, 0.3, 0.18, seed + r + c);
      else if (q === 2) b0(B, 0.22, 0.17, d * 0.66, px, yy, 0, 0xb08a5a, S.card, SB);
      else if (q === 3) Pr.toyCar(B, px, yy, 0, 0.4, TOYC[(r + c) % 6], 1);
      else if (q === 4) Pr.jars(B, px - 0.05, yy, 0, 2, 0xf0e8d6, wood);
      else B.lathe(px, yy, 0, [[0.09, 0], [0.12, 0.14], [0.11, 0.14], [0.08, 0.02], [0, 0.02]], 10, 0xc79a62, K.fabric);
    }
    if (glass) b0(B, w - 0.1, 0.01, 0.015, 0, yy + (hh - 0.08) / n - 0.035, d / 2 - 0.04, 0xffecc8, K.lamp);
  }
  if (glass) { const N = w > 1.2 ? 2 : 1, cw = (w - tk * 2) / N; for (let i = 0; i < N; i++) B.pane(cw - 0.01, hh - 0.1, -w / 2 + tk + (i + 0.5) * cw, hh / 2 + 0.04, d / 2 - 0.006, 0.08, 0.2); }
  if (cups) for (const q of cups.at) { const g = cups.wins[q.i]; B.push(new THREE.Matrix4().makeScale(q.k, q.k, q.k).setPosition(q.x, q.y, -0.02)); if (g.on) winCup(B, g.t, g.p); else winEmpty(B); B.pop(); } // רק מה שהרווחת באמת; מקום ריק — כן כהה
  if (low) { B.at(-w * 0.28, hh + 0.04, 0); Pr.plant(B, 0.42, 0.2, { seed, kind: 1 }); B.pop(); Pr.fruitBowl(B, w * 0.22, hh + 0.04, 0, 1); }
}
function toyShelf(B, w, d, h, seed) { // כוננית צעצועים: תאים עם קופסאות צבעוניות, ספרים, מכונית, קוביות, ורכבת עץ למעלה
  const n = Math.max(2, Math.round(w / 0.4)), cw = w / n, wd = 0xc79a62;
  b0(B, w, h, 0.015, 0, 0, -d / 2 + 0.008, 0xe9dcc4, K.wood, SBN); for (let i = 0; i <= n; i++) b0(B, 0.022, h, d, -w / 2 + i * cw, 0, 0, wd, K.wood, SBN); for (const q of [0.03, h / 2, h]) b0(B, w + 0.02, 0.022, d, 0, q, 0, wd, K.wood, SN);
  for (let i = 0; i < n; i++) { b0(B, cw - 0.08, h / 2 - 0.12, d - 0.06, -w / 2 + (i + 0.5) * cw, 0.055, 0.01, TOYC[(i + seed) % 6], K.fabric, SBN); b0(B, 0.09, 0.03, 0.01, -w / 2 + (i + 0.5) * cw, h / 2 - 0.16, d / 2 - 0.018, 0xfdfcf7, K.plain, SN); }
  Pr.booksRow(B, -w / 2 + 0.03, -w / 2 + cw - 0.03, h / 2 + 0.022, d / 2 - 0.05, h / 2 - 0.1, 0.18, seed); if (n > 1) Pr.toyCar(B, -w / 2 + cw * 1.5, h / 2 + 0.022, 0.05, 0.3, 0xe06a1a, 1.05); if (n > 2) Pr.toyBlocks(B, -w / 2 + cw * 2.42, h / 2 + 0.022, 0, seed);
  Pr.toyTrain(B, w / 2 - 0.16, h + 0.022, 0.02, 0, Math.min(4, Math.floor((w - 0.1) / 0.2)));
}
function toolBench(B, w, d, h) { // לוח כלים מעל שולחן עבודה קטן
  b0(B, w, 0.06, d, 0, 0.84, 0, 0x9a6a3c, K.wood); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b0(B, 0.06, 0.84, 0.06, sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05), 0x5c646b, K.metal, SB);
  b0(B, w - 0.1, 0.03, d - 0.08, 0, 0.25, 0, 0x8a5f38, K.wood); b0(B, 0.4, 0.26, 0.34, -0.25, 0.28, 0, 0xb5342a, S.carpaint, SB); b0(B, 0.34, 0.2, 0.3, 0.26, 0.28, 0, 0xb08a5a, S.card, SB);
  b0(B, w, h - 1.0, 0.025, 0, 1.0, -d / 2 + 0.013, 0xb79b6c, S.peg, SN); const zz = -d / 2 + 0.05;
  for (let i = 0; i < 6; i++) {
    const px = -w / 2 + 0.14 + i * (w - 0.28) / 5, yy = h - 0.14;
    if (i % 3 === 0) { B.rod([px, yy - 0.3, zz], [px, yy, zz], 0.014, 0xa5794a, K.wood, 5); b0(B, 0.13, 0.04, 0.035, px, yy, zz, 0x5c646b, K.metal); }
    else if (i % 3 === 1) { B.rod([px, yy - 0.26, zz], [px, yy, zz], 0.01, CHROME, K.metal, 5); B.ball(0.025, px, yy + 0.01, zz, CHROME, K.metal, 6, 3); }
    else { B.rod([px, yy - 0.12, zz], [px, yy, zz], 0.018, TOYC[i % 6], S.carpaint, 6); B.rod([px, yy - 0.28, zz], [px, yy - 0.12, zz], 0.006, CHROME, K.metal, 4); }
    b0(B, 0.12, 0.13, 0.08, px, 1.12, zz + 0.01, TOYC[(i + 2) % 6], S.carpaint, SB);
  }
  b0(B, 0.16, 0.1, 0.12, w / 2 - 0.2, 0.9, 0.05, 0x2f6fb0, S.carpaint, SB); Pr.mug(B, 0, 0.9, 0.08, 0xd9a441);
}
function billiard(B, w, d, rich, wood, dark) {
  const G = rich ? 0x1f4a6a : 0x1f6a48;
  for (const s of [-1, 1]) { b0(B, w, 0.15, 0.12, 0, 0.74, s * (d / 2 - 0.06), wood, K.wood); b0(B, 0.12, 0.15, d - 0.24, s * (w / 2 - 0.06), 0.74, 0, wood, K.wood); }
  b0(B, w - 0.2, 0.02, d - 0.2, 0, 0.82, 0, G, K.fabric);
  for (const s of [-1, 1]) { b0(B, w - 0.3, 0.03, 0.04, 0, 0.84, s * (d / 2 - 0.14), mul(G, 0.8), K.fabric); b0(B, 0.04, 0.03, d - 0.34, s * (w / 2 - 0.14), 0.84, 0, mul(G, 0.8), K.fabric); }
  for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) { B.lathe(sx * (w / 2 - 0.12), 0.892, sz * (d / 2 - 0.12), [[0.055, 0], [0, 0.001]], 9, 0x101214, K.plain); if (sz) B.lathe(sx * (w / 2 - 0.16), 0, sz * (d / 2 - 0.2), [[0.05, 0], [0.07, 0.08], [0.045, 0.2], [0.08, 0.6], [0.09, 0.74]], 9, dark, K.wood); }
  let i = 0; for (let r = 0; r < 4; r++) for (let c = 0; c <= r; c++) B.ball(0.03, (c - r / 2) * 0.062, 0.87, -d * 0.2 - r * 0.054, [0xf2c62e, 0x2f4fb0, 0xc8312b, 0x5a2a7a, 0xe06a1a, 0x2f7a4a, 0x7a2430, 0x15171a, 0xf2c62e, 0x2f4fb0][i++], S.carpaint, 6, 4);
  B.ball(0.03, 0.05, 0.87, d * 0.22, 0xfaf7ee, S.carpaint, 6, 4); B.rod([0.1, 0.9, d * 0.1], [0.3, 0.93, d * 0.48], 0.011, 0xc79a62, K.wood, 5);
}
function foosball(B, w, d, wood, dark) {
  b0(B, w, 0.24, d, 0, 0.66, 0, wood, K.wood, { top: true }); B.box(w - 0.08, 0.005, d - 0.08, 0, 0.8, 0, 0x2f7a4a, K.fabric);
  for (const s of [-1, 1]) { b0(B, w, 0.02, 0.05, 0, 0.9, s * (d / 2 - 0.025), dark, K.wood); b0(B, 0.05, 0.02, d, s * (w / 2 - 0.025), 0.9, 0, dark, K.wood); }
  for (let i = 0; i < 6; i++) { const z = -d / 2 + 0.2 + i * (d - 0.4) / 5, e = i % 2 ? 1 : -1; B.rod([-w / 2 - 0.14, 0.87, z], [w / 2 + 0.14, 0.87, z], 0.009, CHROME, K.metal, 5); B.rod([e * (w / 2 + 0.1), 0.87, z], [e * (w / 2 + 0.2), 0.87, z], 0.018, 0x24262a, S.rubber, 6, true); for (let j = 0; j < 3; j++) b0(B, 0.03, 0.08, 0.022, -w * 0.25 + j * w * 0.25, 0.815, z, i % 2 ? 0x2f6fb0 : 0xc8312b, S.carpaint); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b0(B, 0.08, 0.66, 0.08, sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.08), dark, K.wood, SB);
}
function chess(B, h, dark) {
  b0(B, 0.46, 0.018, 0.46, 0, h, 0, dark, K.wood, SB); b0(B, 0.41, 0.003, 0.41, 0, h + 0.018, 0, 0xf0e4c8, K.wood, SB);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) b0(B, 0.05, 0.002, 0.05, -0.175 + i * 0.05, h + 0.021, -0.175 + j * 0.05, 0x4a2a1a, K.wood, { bottom: true, px: true, nx: true, pz: true, nz: true });
  for (let i = 0; i < 16; i++) { const s = i < 8 ? -1 : 1, q = i % 8, bk = q % 3 !== 1; B.lathe(-0.175 + q * 0.05, h + 0.022, s * (bk ? 0.175 : 0.075), bk ? [[0.016, 0], [0.007, 0.02], [0.014, 0.052], [0, 0.07]] : [[0.014, 0], [0.008, 0.025], [0, 0.04]], 5, s < 0 ? 0x2a1c14 : 0xf4ead2, S.carpaint); }
}
function minis(B, w, d, h, wood, dark, seed) { // שולחן דגמים: כבישים, בתים קטנים ומכוניות
  b0(B, w, 0.08, d, 0, h - 0.08, 0, wood, K.wood); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b0(B, 0.08, h - 0.08, 0.08, sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), dark, K.wood, SB); b0(B, w - 0.08, 0.01, d - 0.08, 0, h, 0, 0x6f9a4a, S.carpet, SB);
  for (const q of [-0.22, 0.24]) { b0(B, w - 0.08, 0.004, 0.15, 0, h + 0.01, q, 0x4a4f54, S.rubber, SB); for (let i = 0; i < 8; i++) b0(B, 0.08, 0.002, 0.008, -w / 2 + 0.2 + i * (w - 0.4) / 7, h + 0.014, q, 0xf4f1e6, K.plain, SB); }
  const R = rnd(seed);
  for (let i = 0; i < 7; i++) { const px = -w / 2 + 0.2 + i * (w - 0.4) / 6, hh = 0.1 + R() * 0.22; b0(B, 0.14, hh, 0.12, px, h + 0.01, 0.01, [0xeadbb8, 0xd8c8a0, 0xf0e8d6, 0xc9b088][i % 4], K.stone, SB); b0(B, 0.15, 0.015, 0.13, px, h + 0.01 + hh, 0.01, i % 2 ? 0xb5583a : 0x8a9094, K.plain, SB); }
  for (let i = 0; i < 7; i++) Pr.toyCar(B, -w / 2 + 0.24 + i * (w - 0.48) / 6, h + 0.014, i % 2 ? -0.22 : 0.24, i % 2 ? Math.PI : 0, TOYC[i % 6], 0.8);
}
function piano(B, w, d, t) { // פסנתר כנף: גוף מעוגל, מכסה פתוח, קלידים וספסל. הקלידים ל-+Z
  const bl = t >= 8 ? 0xf4f1ea : 0x15171a, X1 = w / 2, k = S.carpaint, zk = d / 2 - 0.3, out = [[-X1, zk], [-X1, -d / 2 + 0.18], [-X1 * 0.72, -d / 2 + 0.03], [-X1 * 0.3, -d / 2], [X1 * 0.05, -d / 2 + 0.12], [X1 * 0.3, -d / 2 + 0.42], [X1 * 0.62, -d / 2 + 0.6], [X1, -d / 2 + 0.72], [X1, zk]];
  B.prism(out, 0.66, 0.92, bl, k, true, true); B.flat(out.map(([a, b]) => [a * 0.94, b * 0.94]), 0.923, 0xb58a3a, K.metal, true);
  b0(B, w, 0.1, 0.3, 0, 0.62, zk + 0.13, bl, k); b0(B, w - 0.14, 0.018, 0.16, 0, 0.72, zk + 0.16, 0xfaf8f0, S.carpaint, SB);
  for (let i = 0; i < 22; i++) if (i % 7 !== 2 && i % 7 !== 6) b0(B, 0.022, 0.014, 0.095, -w / 2 + 0.1 + i * ((w - 0.2) / 21), 0.738, zk + 0.125, 0x15171a, K.plain, SB);
  for (const s of [-1, 1]) b0(B, 0.07, 0.14, 0.32, s * (w / 2 - 0.035), 0.68, zk + 0.13, bl, k);
  B.push(new THREE.Matrix4().makeRotationZ(0.62).setPosition(-X1, 0.94, 0)); B.prism(out.map(([a, b]) => [a + X1, b]), 0, 0.022, bl, k, true, true); B.pop(); B.rod([X1 * 0.55, 0.92, 0], [X1 * 0.35, 1.72, 0], 0.01, Pr.GOLD, K.metal, 5);
  B.tilt(0, 0.93, zk - 0.05, -0.25); b0(B, 0.6, 0.24, 0.015, 0, 0, 0, bl, k); for (const s of [-0.11, 0.1]) b0(B, 0.2, 0.26, 0.004, s, 0.015, 0.01, 0xfbfaf6, K.plain); B.pop();
  for (const [lx, lz] of [[-X1 + 0.12, zk], [X1 - 0.12, zk], [-X1 * 0.4, -d / 2 + 0.2]]) B.lathe(lx, 0, lz, [[0.03, 0], [0.025, 0.06], [0.045, 0.1], [0.06, 0.6], [0.06, 0.66]], 8, bl, k);
  for (const s of [-1, 0, 1]) b0(B, 0.02, 0.02, 0.09, s * 0.05, 0.05, zk - 0.02, Pr.GOLD, K.metal); B.rod([0, 0.06, zk - 0.06], [0, 0.66, zk - 0.06], 0.02, bl, k, 6);
  B.soft(0.7, 0.09, 0.34, 0, 0.42, d / 2 + 0.2, t >= 7 ? 0x7a2430 : 0x24262a, S.leather, 0.03, 0.008); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b0(B, 0.04, 0.42, 0.04, sx * 0.3, 0, d / 2 + 0.2 + sz * 0.13, bl, k, SB);
}
function gym(B, k, w, d, h) {
  if (k === 'tread') {
    b0(B, w, 0.14, d, 0, 0.03, 0, 0x2b2f36, S.carpaint, SB); b0(B, w - 0.16, 0.006, d - 0.3, 0, 0.17, 0.08, 0x15171a, S.rubber, SB);
    for (const sx of [-1, 1]) { const x = sx * (w / 2 - 0.05); b0(B, 0.05, 0.02, d - 0.3, x, 0.17, 0.08, 0xb9c0c5, K.metal, SB); B.rod([x, 0.16, -d / 2 + 0.3], [x, 1.2, -d / 2 + 0.12], 0.025, 0xb9c0c5, K.metal, 6); B.rod([x, 0.98, -d / 2 + 0.16], [x, 0.94, -d / 2 + 0.75], 0.02, 0x24262a, S.rubber, 6, true); }
    B.tilt(0, 1.18, -d / 2 + 0.14, -0.35); b0(B, w, 0.26, 0.05, 0, 0, 0, 0x2b2f36, S.carpaint); B.plate(-w / 2 + 0.12, w / 2 - 0.12, 0.05, 0.21, 0.027, 0x2f8a9a, S.glow); B.pop();
  } else if (k === 'bench') {
    B.soft(w * 0.55, 0.09, d, 0, 0.4, 0, 0x24262a, S.leather, 0.03); for (const sz of [-1, 1]) { b0(B, 0.05, 0.4, 0.05, 0, 0, sz * (d / 2 - 0.2), 0x8a9094, K.metal, SB); b0(B, w * 0.8, 0.05, 0.05, 0, 0, sz * (d / 2 - 0.2), 0x8a9094, K.metal, SB); }
    const z = -d / 2 + 0.12; for (const s of [-1, 1]) B.rod([s * w * 0.42, 0, z], [s * w * 0.42, 1.0, z], 0.022, 0x8a9094, K.metal, 6); B.rod([-w * 0.95, 1.0, z], [w * 0.95, 1.0, z], 0.014, CHROME, K.metal, 6);
    for (const s of [-1, 1]) for (const q of [0.72, 0.82]) B.rod([s * w * q, 1.0, z], [s * w * (q + 0.06), 1.0, z], q > 0.8 ? 0.12 : 0.16, 0x24262a, S.rubber, 12, true);
  } else {
    [0.35, 0.75, 1.15].forEach((yy, j) => { b0(B, w, 0.05, d * 0.8, 0, yy, 0, 0x5c646b, K.metal); for (let i = 0; i < 5; i++) { const px = -w / 2 + 0.14 + i * (w - 0.28) / 4, r = 0.075 - j * 0.012, y = yy + 0.05 + r; B.rod([px, y, -0.13], [px, y, 0.13], 0.014, CHROME, K.metal, 4); for (const s of [-1, 1]) B.rod([px, y, s * 0.07], [px, y, s * 0.14], r, [0x24262a, 0x2f6fb0, 0xc8312b][j], S.rubber, 6, true); } });
    for (const sx of [-1, 1]) b0(B, 0.05, h, d, sx * (w / 2 - 0.025), 0, 0, 0x3a3f44, K.metal, SB);
  }
}
const mirrorPlate = (B, w, h, y, z, fc, fk) => { B.at(0, y, z, 0); Pr.frame(B, w, h, fc, fk, 0.045); B.plate(-w / 2 + 0.045, w / 2 - 0.045, -h / 2 + 0.045, h / 2 - 0.045, 0.012, 0xc4d2d8, S.mirror); B.pop(); };

// it: פריט מהמחולל (x0..x1, y0..y1 במרחב הבניין, face), P: הפלטה, y: גובה הרצפה. toL(x, y) → [x, z] מקומי.
// X: { keep — מה שיוסף קנה ועומד על הרהיט הזה (keep8.js), lamps — לרישום מנורות לאפייה, kids — חדר ילדים, low — מדף נמוך (מחיצה פתוחה), closet — חדר הלבשה }
const NONE = {};
export function placeItem(B, it, P, y, toL, t, X = {}) {
  const face = it.face || 'S', side = face === 'E' || face === 'W';
  const ry = face === 'S' ? 0 : face === 'N' ? Math.PI : face === 'E' ? Math.PI / 2 : -Math.PI / 2;
  const ew = it.x1 - it.x0, eh = it.y1 - it.y0, w = side ? eh : ew, d = side ? ew : eh;
  const [cx, cz] = toL((it.x0 + it.x1) / 2, (it.y0 + it.y1) / 2);
  const wood = hex(P.wood), fab = hex(P.fab), acc = hex(P.acc), metal = hex(P.metal), rugC = hex(P.rug), KS = kitchenStyle(P, t);
  const h = it.h || 1, seed = Math.round(it.x0 * 13 + it.y0 * 7 + 3), dark = mul(wood, 0.7), rich = t >= 6, TAP = rich ? Pr.GOLD : CHROME;
  const kp = X.keep || NONE;
  const lamp = (x, yy, z, I, r) => { if (X.lamps) { const o = B.origin(x, yy, z); X.lamps.push([o[0], o[1], o[2], I, r]); } };
  B.at(cx, y, cz, ry);
  const F = (kind, opt = {}, ww = w, dd = d, hh = h) => addFurniture(B, kind, ww, dd, hh, opt);
  const FL = (lac, ...a) => { B.lacquer = lac; F(...a); B.lacquer = null; };
  const cab = (opt = {}, ww = w) => FL(KS.frontK, 'cabinet', { color: KS.front, top: KS.top, topK: KS.topK, handle: KS.handle, ...opt }, ww);
  const woodCab = (opt = {}) => FL(SURF.wood, 'cabinet', { color: wood, top: mul(wood, 0.9), handle: metal, ...opt, topK: opt.top > 0xd00000 ? K.marble : K.wood });
  const sofaMix = mix(fab, 0xf1e6d0, 0.25);
  if (it.p) { const L = drawPiece(B, piece(it.p)); if (L) lamp(L[0], L[1], L[2], 0.55, 3.6); B.pop(); return; }
  if (kp.prizes) Kp.prizes(B, kp.prizes, w, it.k === 'cabinet' ? h : h + 0.005, d, it.k === 'cabinet'); // הפרסים מפארק הטיילת
  switch (it.k) {
    case 'cot1': case 'cot2': case 'cot3':
      if (X.kids && w > 1.3) for (const s of [-1, 1]) { B.at(s * (w / 2 - 0.37), 0, 0); F('bed', { accent: s < 0 ? 0x3f7fb8 : 0xe0963a, wood: 0xc79a62, head: s < 0 ? 0x7fb0d4 : 0xf0c070, duvet: s < 0 ? 0xeaf3f8 : 0xfbf1dc }, 0.74, d, 0.95); B.pop(); } // שתי מיטות צרות זו ליד זו
      else F('bed', { accent: X.kids ? 0x3f8f7a : fab, wood, head: rich ? fab : mix(fab, 0xe8dcc4, 0.45), accent2: acc }, w, d, 1.05);
      break;
    case 'night': woodCab({ top: rich ? 0xece4d6 : mul(wood, 0.9) }); if (kp.lamp) Kp.lamp(B, 0.06, h, -0.03); else Pr.tableLamp(B, 0.08, h, -0.04, rich ? Pr.GOLD : acc, 1); lamp(0.08, h + 0.3, 0.1, kp.lamp ? 0.38 : 0.3, 2.4); b0(B, 0.12, 0.03, 0.17, -0.12, h, 0.04, 0x6d3a2a, S.leather, SB, 0.2); break;
    case 'wardrobe': case 'pantry':
      if (it.k === 'wardrobe' && X.closet && t >= 3 && face === 'S') { openCloset(B, w, d, h, wood, metal); break; }
      if (it.k === 'pantry') FL(KS.frontK, 'wardrobe', { color: KS.front, handle: KS.handle }); else FL(rich ? SURF.carpaint : SURF.wood, 'wardrobe', { color: t >= 8 ? 0xf0e8d6 : rich ? mul(wood, 1.3) : mul(wood, 1.08), handle: metal });
      b0(B, w + 0.03, 0.05, d + 0.02, 0, h, 0.005, it.k === 'pantry' ? mul(KS.front, 0.85) : dark, K.wood, SBN); break;
    case 'mirror': mirrorPlate(B, w, h, h / 2 + 0.12, -d / 2, rich ? Pr.GOLD : wood, rich ? K.metal : K.wood); break;
    case 'shoes': case 'shoewall': {
      const rows = Math.max(2, Math.floor(h / 0.3)), cols = Math.max(2, Math.floor(w / 0.3)), rh = h / rows, cs = [0x1f2024, 0x3a2418, 0x5a3420, 0x2b2f36, 0x6a4a2e, 0x8a8f94];
      b0(B, w, h, 0.02, 0, 0, -d / 2 + 0.01, dark, K.wood, SBN); for (const s of [-1, 1]) b0(B, 0.025, h, d, s * (w / 2 - 0.012), 0, 0, wood, K.wood, SBN); b0(B, w + 0.02, 0.03, d + 0.02, 0, h, 0, wood, K.wood, SN);
      for (let r = 0; r < rows; r++) { b0(B, w - 0.05, 0.02, d - 0.02, 0, 0.03 + r * rh, 0.01, mul(wood, 1.12), K.wood, SN); for (let c = 0; c < cols; c++) if ((r * 5 + c * 3) % 7) Pr.shoePair(B, -w / 2 + 0.16 + c * ((w - 0.32) / Math.max(1, cols - 1)), 0.05 + r * rh, 0.02, cs[(r * 3 + c) % cs.length], Math.PI, 0.92); }
      break;
    }
    case 'ottoman': B.soft(w, h - 0.08, d, 0, 0.08, 0, fab, K.fabric, 0.07, 0.03); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.cyl(0.018, 0.09, sx * (w / 2 - 0.08), 0.045, sz * (d / 2 - 0.08), wood, K.wood, 6, false, 0.026); break;
    case 'fridge': {
      FL(SURF.carpaint, 'fridge', { color: t >= 5 ? 0xb9c0c5 : 0xf4f2ec }); const z = d / 2 + 0.003;
      if (t <= 4) { for (let i = 0; i < Math.min(4, t + 1); i++) Pr.kidDrawing(B, 0.02 + (i % 2 ? 0.17 : -0.12), h - 0.32 - Math.floor(i / 2) * 0.27, z, 0.85, i + t, (i % 2 ? -1 : 1) * 0.06); for (let i = 0; i < 4; i++) b0(B, 0.025, 0.025, 0.012, -0.2 + i * 0.13, h - 0.86, z + 0.004, TOYC[i], S.carpaint); } // ציורי הילדים על המקרר
      else b0(B, 0.2, 0.3, 0.006, 0.12, h * 0.6, z, 0x15191c, K.glass, SN);
      if (!kp.top) b0(B, 0.3, 0.16, 0.3, 0.08, h, 0, 0xa8794a, S.card, SB); break;
    }
    case 'stove': cab(); stove(B, w, d, h, t, seed, kp); break;
    case 'sink': // שני כיורים נפרדים (חלב ובשר): כל אחד עם ברז, סבון, ספוג ומגבת בצבע שלו
      for (const s of [-1, 1]) { B.at((s * w) / 4, 0, 0); cab({ sink: 0, tap: TAP }, w / 2 + 0.001); b0(B, 0.09, 0.03, 0.06, -0.17, h, -d / 2 + 0.08, s < 0 ? 0x5f9fd0 : 0xd0604a, K.fabric, SB); B.lathe(0.17, h, -d / 2 + 0.08, [[0.028, 0], [0.03, 0.1], [0.01, 0.12], [0.01, 0.15], [0, 0.15]], 8, s < 0 ? 0x8fc4e4 : 0xe89a80, S.carpaint); Pr.towel(B, 0.16, 0.3, 0, 0.42, d / 2 + 0.022, s < 0 ? 0xdfeaf2 : 0xf4e6df, s < 0 ? 0x3f6fb0 : 0xb5342a); B.pop(); }
      break;
    case 'counter': case 'filler': cab(); counterTop(B, w, d, h, t, seed % 4, KS, wood, acc, kp); break;
    case 'island': {
      FL(KS.frontK, 'cabinet', { color: t >= 7 ? KS.front : mix(KS.front, acc, t <= 4 ? 0.35 : 0.12), top: KS.top, topK: KS.topK, handle: KS.handle });
      b0(B, w + 0.16, 0.045, d + 0.22, 0, h, 0.06, KS.top, KS.topK); for (const s of [-1, 1]) b0(B, 0.02, h - 0.12, d - 0.06, s * (w / 2 + 0.008), 0.1, 0, mul(KS.front, 0.92), t <= 3 ? K.wood : S.carpaint);
      b0(B, w, h - 0.12, 0.02, 0, 0.1, -d / 2, mul(KS.front, 0.96), t <= 3 ? K.wood : S.carpaint); // גב האי
      const yy = h + 0.045; if (w > 1.3) { Pr.fruitBowl(B, -w * 0.28, yy, 0, 1.15, rich ? 0xf2ede4 : 0x9a6a3c); if (kp.bread) Kp.bread(B, w * 0.1, yy, 0.02); else Pr.cutting(B, w * 0.12, yy, 0.02); Pr.flowers(B, w * 0.38, yy, -0.05, 1.3, acc, seed); } else Pr.fruitBowl(B, 0, yy, 0, 1);
      break;
    }
    case 'snack': woodCab(); b0(B, w + 0.1, 0.05, d + 0.2, 0, h, 0.07, KS.top, KS.topK); Pr.kettle(B, -w * 0.32, h + 0.05, 0, TAP); for (let i = 0; i < 4; i++) Pr.mug(B, -w * 0.12 + (i % 2) * 0.1, h + 0.05, -0.08 + (i >> 1) * 0.12, i % 2 ? acc : 0xf4f1ea); Pr.fruitBowl(B, w * 0.18, h + 0.05, 0, 1); Pr.jars(B, w * 0.34, h + 0.05, -0.12, 2, KS.splash, wood); break;
    case 'table2': case 'table4': case 'table6': case 'table8': case 'table10': F('table', { wood }, w, d, 0.75); b0(B, w - 0.05, 0.0015, d - 0.05, 0, 0.7502, 0, mix(acc, 0xf8f4ea, 0.78), K.fabric, SB); /* מה שעל השולחן — ביום חול, בערב שבת ובארוחה — life/room.js */ if (kp.plates) Kp.plates(B, w, d, 0.761); if (kp.glasses) Kp.glasses(B, -w * (t >= 7 && w > 1.8 ? 0.3 : 0.5) + (t >= 7 && w > 1.8 ? 0 : 0.15), 0.761, 0, true); if (kp.vase) Kp.vase(B, w / 2 - 0.12, 0.761, 0); if (t >= 7) for (const s of [-1, 1]) if (w > 1.8 || !(s < 0 ? kp.glasses : kp.vase)) Pr.flowers(B, s * w * 0.4, 0.765, 0, 1.3, 0xf4e6d0, seed + s); break;
    case 'chair':
      if (it.stool) { B.soft(0.36, 0.07, 0.36, 0, 0.7, 0, fab, S.leather, 0.03, 0.01); B.lathe(0, 0, 0, [[0.19, 0], [0.19, 0.012], [0.03, 0.03], [0.022, 0.7]], 12, rich ? Pr.GOLD : metal, K.metal); B.lathe(0, 0.28, 0, [[0.14, 0], [0.152, 0.008], [0.14, 0.016]], 12, metal, K.metal); break; }
      F('chair', { wood, color: t >= 2 ? fab : mix(fab, 0xf1e6d0, 0.35) }, w, d, t >= 7 ? 1.05 : h);
      if (rich) { B.tilt(0, 0.52, -d / 2 + 0.05, -0.05); B.soft(w - 0.1, 0.4, 0.05, 0, 0, 0, fab, K.fabric, 0.022); B.pop(); }
      break;
    case 'dchair': F('officechair', { color: t >= 5 ? 0x2b2f36 : fab }); break;
    case 'sofa': case 'sofa3': F('sofa', { color: fab, wood, accent: acc, accent2: mix(rugC, 0xf0e4cc, 0.35), leather: t === 3 || t === 7 }); if (rich) b0(B, w - 0.1, 0.02, 0.012, 0, 0.09, d / 2 - 0.02, Pr.GOLD, K.metal); break;
    case 'arm': F('armchair', { color: rich ? mix(acc, fab, 0.35) : t >= 3 ? acc : mix(fab, 0xf1e6d0, 0.3), wood, accent: rich ? 0xf0e4cc : fab, leather: t === 3 || t === 7 }); break;
    case 'coffee': F('table', { wood, ...(rich ? { top: 0xece4d6 } : null) }); b0(B, 0.26, 0.03, 0.19, -w * 0.25, h, 0.02, 0x6d3a2a, S.leather, SB, 0.15); b0(B, 0.23, 0.028, 0.17, -w * 0.25, h + 0.03, 0.02, 0x2c3f63, S.leather, SB, -0.1); if (kp.vase) Kp.vase(B, w * 0.2, h, -0.05, 1.1); else Pr.flowers(B, w * 0.22, h, -0.04, 1.15, acc, seed); Pr.mug(B, 0.02, h, 0.12, 0xf4f1ea); if (kp.horizon) { Kp.horizon(B, -0.01, h, -0.1); lamp(-0.01, h + 0.14, 0.05, 0.3, 1.9); } break;
    case 'cabinet': { // מזנון: אגרטל, נופים קטנים במסגרת, פמוטים ודגמי מכוניות — מתרבים עם הרמה
      woodCab({ top: rich ? 0xece4d6 : mul(wood, 0.88) }); if (kp.vase) Kp.vase(B, -w / 2 + 0.2, h, 0, 1.2); else if (kp.lamp) { Kp.lamp(B, -w / 2 + 0.2, h, 0); lamp(-w / 2 + 0.2, h + 0.3, 0.1, 0.35, 2.4); } else Pr.vase(B, -w / 2 + 0.2, h, 0, 0.3, rich ? 0x23306a : acc, { gold: rich, branch: 5, seed });
      if (kp.glasses) Kp.glasses(B, 0.3, h, 0.02);
      [0xc8312b, 0x2f6fb0, 0xf2c62e].forEach((c, i) => { if (t >= 1 + i * 2 && !(kp.glasses && i) && !kp.carmodel) Pr.toyCar(B, w / 2 - 0.2 - i * 0.26, h, 0.07, 0.35, c, 0.95); });
      for (let i = 0; i < Math.min(3, 1 + (t >> 1)); i++) { B.tilt(-w / 2 + 0.5 + i * 0.24, h + 0.1, -0.1, -0.18); Pr.landscape(B, 0.2, 0.17, rich ? Pr.GOLD : wood, seed + i * 3, rich ? K.metal : K.wood); B.pop(); }
      if (kp.carmodel) Kp.carmodel(B, w / 2 - 0.25, h, 0.06); if (kp.deskbot) Kp.deskbot(B, 0.03, h, 0.1); if (kp.horizon) Kp.horizon(B, -w / 2 + 0.46, h, 0.13);
      if (t >= 2 && !kp.glasses && !kp.deskbot) Pr.candlestick(B, 0.06, h, 0.02, 0.2, t >= 8 ? Pr.GOLD : Pr.SILVER); if (t >= 4 && !kp.glasses) Pr.candlestick(B, 0.2, h, 0.02, 0.26, t >= 8 ? Pr.GOLD : Pr.SILVER); break;
    }
    case 'seforim': case 'books': Pr.seforim(B, w, d, h, { wood: t >= 8 ? mul(wood, 1.7) : rich ? mul(wood, 1.35) : wood, metal: rich ? Pr.GOLD : metal, t, seed }); if (it.k === 'seforim' && t >= 2) Pr.vase(B, -w / 2 + 0.2, h, 0, 0.22, acc, { gold: rich }); lamp(0, 1.5, d / 2 + 0.25, 0.28, 2.2); break;
    case 'toys': toyShelf(B, w, d, h, seed); break;
    case 'vanity': FL(SURF.wood, 'desk', { wood, color: mul(wood, 1.1), handle: metal }); mirrorPlate(B, 0.7, 0.86, h + 0.5, -d / 2, rich ? Pr.GOLD : metal, K.metal); if (kp.lamp) Kp.lamp(B, w / 2 - 0.17, h, -0.06, 0.9); else Pr.tableLamp(B, w / 2 - 0.16, h, -0.08, rich ? Pr.GOLD : acc, 0.9); lamp(w / 2 - 0.16, h + 0.3, 0, 0.25, 2); b0(B, 0.2, 0.09, 0.13, -w / 2 + 0.2, h, 0, dark, S.leather, SB); B.lathe(-0.05, h, 0.02, [[0.03, 0], [0.035, 0.05], [0.012, 0.075], [0.014, 0.1], [0, 0.1]], 8, 0x9fc4d4, S.chrome); break;
    case 'fire': fireplace(B, w, d, h, t, rich, dark, acc, seed); lamp(0, 0.5, d / 2 + 0.35, 0.55, 3.2); break;
    case 'desk': {
      const y1 = 0.76, zs = -d / 2; FL(SURF.wood, 'desk', { wood, color: mul(wood, 1.1), handle: metal }, w, d, y1);
      b0(B, 0.56, 0.35, 0.02, 0, y1 + 0.1, zs + 0.16, 0x1c1f22, S.carpaint); B.plate(-0.26, 0.26, y1 + 0.12, y1 + 0.43, zs + 0.1715, 0x2f6a94, S.glow); for (let i = 0; i < 4; i++) B.plate(-0.22, -0.02 + (i % 2) * 0.1, y1 + 0.36 - i * 0.055, y1 + 0.385 - i * 0.055, zs + 0.174, 0xbfe0f0, S.glow); b0(B, 0.05, 0.1, 0.03, 0, y1, zs + 0.15, 0x2a2d2f, K.metal); b0(B, 0.2, 0.01, 0.14, 0, y1, zs + 0.17, 0x2a2d2f, K.metal);
      b0(B, 0.4, 0.016, 0.13, 0, y1, 0.08, 0x2a2d2f, S.rubber, SB); if (kp.lamp) Kp.lamp(B, w / 2 - 0.17, y1, -0.14, 0.95); else Pr.tableLamp(B, w / 2 - 0.16, y1, -0.14, rich ? Pr.GOLD : acc, 0.95); lamp(w / 2 - 0.16, y1 + 0.3, 0, 0.3, 2.4); b0(B, 0.21, 0.004, 0.29, -w / 2 + 0.2, y1, 0.04, 0xfbfaf6, K.plain, SB, 0.15); b0(B, 0.2, 0.05, 0.15, -w / 2 + 0.17, y1, -0.2, 0x6d3a2a, S.leather, SB); Pr.mug(B, 0.3, y1, 0.1, 0xf4f1ea); break;
    }
    case 'trophy': case 'vitrine': case 'shelf': cases(B, it, w, d, X.low ? 0.95 : h, t, !!X.low, wood, dark, fab, acc, seed, X.cups); if (it.k !== 'shelf') lamp(0, 1.4, d / 2 + 0.2, 0.25, 2); break;
    case 'tools': toolBench(B, w, d, h); break;
    case 'rods': b0(B, w, 0.1, d, 0, 0, 0, wood, K.wood, SB); b0(B, w, 0.05, 0.05, 0, 1.0, -d / 2 + 0.03, wood, K.wood); for (let i = 0; i < 4; i++) { const px = -w / 2 + 0.14 + i * 0.2; B.rod([px, 0.1, 0], [px - 0.03, h, -0.08], 0.009, [0x2a4a6a, 0x6a2a2a, 0x2a5a3a, 0x3a3f44][i], S.carpaint, 5); B.rod([px, 0.12, 0.002], [px - 0.004, 0.42, -0.012], 0.016, 0xa5794a, K.wood, 6); B.ball(0.03, px + 0.01, 0.48, 0.03, CHROME, K.metal, 7, 4); } break;
    case 'pingpong': b0(B, w, 0.035, d, 0, 0.74, 0, 0x2a6a54, S.carpaint); for (const s of [-1, 0, 1]) b0(B, s ? 0.02 : 0.008, 0.002, d, s * (w / 2 - 0.01), 0.775, 0, 0xf6f5f0, K.plain, SB); for (const s of [-1, 1]) b0(B, w, 0.002, 0.02, 0, 0.775, s * (d / 2 - 0.01), 0xf6f5f0, K.plain, SB); b0(B, w + 0.1, 0.14, 0.008, 0, 0.785, 0, 0xdfe6ea, K.fabric); b0(B, w + 0.1, 0.012, 0.012, 0, 0.92, 0, 0xffffff, K.plain); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b0(B, 0.045, 0.74, 0.045, sx * (w / 2 - 0.12), 0, sz * (d / 2 - 0.3), 0x3a3f44, K.metal, SB); for (const s of [-1, 1]) { B.lathe(s * 0.3, 0.777, s * 0.8, [[0.075, 0], [0.075, 0.012], [0, 0.012]], 10, s < 0 ? 0xb5342a : 0x24262a, K.fabric); b0(B, 0.025, 0.014, 0.09, s * 0.3, 0.777, s * 0.8 + 0.11, 0xc79a62, K.wood, SB); } B.ball(0.02, 0.1, 0.795, 0.5, 0xf6f0e0, S.carpaint, 6, 4); break;
    case 'cue': billiard(B, w, d, rich, wood, dark); break;
    case 'foosball': foosball(B, w, d, wood, dark); break;
    case 'chess': F('table', { wood }); chess(B, h, dark); break;
    case 'tread': case 'bench': case 'weights': gym(B, it.k, w, d, h); break;
    case 'minis': minis(B, w, d, h, wood, dark, seed); break;
    case 'tub': B.lacquer = SURF.carpaint; if (w >= d) F('bathtub', { color: 0xf7f6f2, tap: TAP }); else { B.at(0, 0, 0, Math.PI / 2); F('bathtub', { color: 0xf7f6f2, tap: TAP }, d, w); B.pop(); } B.lacquer = null; Pr.towel(B, 0.3, 0.4, w * 0.2, h - 0.38, d / 2 + 0.008, 0xf4f1ea, acc); break;
    case 'rain': FL(SURF.carpaint, 'shower', { frame: rich ? Pr.GOLD : 0x8a9094 }); break;
    case 'wc': FL(SURF.carpaint, 'toilet', { color: 0xf9f8f4 }); break;
    case 'basin': {
      FL(t <= 4 ? SURF.wood : SURF.carpaint, 'vanity', { color: t >= 7 ? KS.front : mul(wood, 1.15), top: KS.top, tap: TAP, frame: rich ? Pr.GOLD : metal, handle: metal });
      const mw = Math.min(w - 0.1, 0.8), zs = -d / 2; b0(B, mw * 0.8, 0.03, 0.05, 0, 2.19, zs + 0.03, 0xfff0d2, K.lamp, SN); lamp(0, 2.1, 0.15, 0.35, 2.6);
      Pr.towel(B, 0.2, 0.36, 0, 0.36, d / 2 + 0.012, 0xf4f1ea, acc); B.lathe(-w / 2 + 0.09, h, zs + 0.12, [[0.03, 0], [0.032, 0.09], [0.028, 0.09], [0, 0.01]], 8, 0x7fb0d4, S.carpaint); for (let i = 0; i < 3; i++) B.rod([-w / 2 + 0.09, h + 0.02, zs + 0.12], [-w / 2 + 0.07 + i * 0.02, h + 0.19, zs + 0.11], 0.005, TOYC[i], S.carpaint, 4); break;
    }
    case 'plant': F('plant', { pot: t >= 7 ? 0xf2ede4 : t >= 5 ? 0x4a5258 : [0xb7774f, 0xd9cbb0, 0x6f8fae][seed % 3], seed, kind: seed }); break;
    case 'lamp': Pr.floorLamp(B, h, rich ? Pr.GOLD : metal); lamp(0, h - 0.2, 0, 0.5, 3.4); break;
    case 'coat': // קולב: מעיל, כובע שחור ומטרייה
      B.lathe(0, 0, 0, [[0.2, 0], [0.2, 0.02], [0.03, 0.05], [0.022, h - 0.1], [0.035, h - 0.06], [0, h]], 10, wood, K.wood); for (let i = 0; i < 5; i++) { const a = i * 1.257; B.rod([0, h - 0.16, 0], [Math.cos(a) * 0.17, h - 0.08, Math.sin(a) * 0.17], 0.01, wood, K.wood, 5); }
      Pr.coat(B, 0.02, h - 0.12, 0.14, 0x24262c, 0.95, 0.36); Pr.hat(B, -0.13, h - 0.08, -0.06); if (t >= 3) Pr.umbrella(B, 0.18, 0.02); break;
    case 'shoebench': {
      b0(B, w, 0.04, d, 0, h - 0.07, 0, wood, K.wood); B.soft(w - 0.06, 0.07, d - 0.04, 0, h - 0.03, 0, fab, K.fabric, 0.025, 0.006); for (const s of [-1, 1]) b0(B, 0.035, h - 0.07, d - 0.02, s * (w / 2 - 0.03), 0, 0, wood, K.wood, SB); b0(B, w - 0.07, 0.025, d - 0.05, 0, 0.1, 0, mul(wood, 1.1), K.wood);
      const n = Math.min(4, 2 + (t >> 2)), cs = [0x1f2024, 0x5a3420, 0x8a8f94, 0x2f4a7a]; for (let i = 0; i < n; i++) Pr.shoePair(B, -w / 2 + 0.17 + i * (w - 0.34) / Math.max(1, n - 1), 0.125, 0.02, cs[i], Math.PI, 0.95); break;
    }
    case 'panel': { const z = -d / 2; b0(B, 0.34, 0.24, 0.025, 0, 1.38, z + 0.012, rich ? Pr.GOLD : 0xf4f1ea, rich ? K.metal : S.carpaint); B.plate(-0.14, 0.14, 1.41, 1.59, z + 0.028, 0x1f5a5a, S.glow); for (let i = 0; i < 3; i++) B.plate(-0.11 + i * 0.08, -0.06 + i * 0.08, 1.44, 1.49, z + 0.031, [0x6fe0b0, 0xf2c64a, 0x6fb0e0][i], S.glow); B.plate(-0.11, 0.1, 1.53, 1.56, z + 0.031, 0xd8f0ea, S.glow); break; }
    case 'mat': b0(B, w, 0.016, d, 0, 0, 0, mul(rugC, 0.55), S.carpet, SB); b0(B, w - 0.1, 0.004, d - 0.1, 0, 0.016, 0, mul(rugC, 0.85), S.carpet, SB); b0(B, w - 0.2, 0.003, 0.03, 0, 0.02, 0, 0xe8dcc0, S.carpet, SB); break;
    case 'rug': F('rug', { color: X.kids ? 0x4f9a4a : rugC, t, kids: X.kids }, w, d, 0.012); if (X.kids) { Pr.toyTrain(B, 0.25, 0.022, 0.12, 0.25, 4); Pr.toyBlocks(B, -w * 0.34, 0.022, -d * 0.22, seed); Pr.toyCar(B, w * 0.32, 0.022, -d * 0.28, 1.2, 0xc8312b, 1.1); Pr.toyBall(B, w * 0.36, 0.022, d * 0.3, 0.12); } break;
    case 'chairs2':
      for (const sx of [-0.48, 0.48]) { for (const q of [-0.2, 0.2]) { B.rod([sx + q, 0, 0.2], [sx + q, 0.62, 0.16], 0.014, wood, K.wood, 5); B.rod([sx + q, 0, -0.2], [sx + q, 0.9, -0.28], 0.014, wood, K.wood, 5); B.rod([sx + q, 0.62, 0.2], [sx + q, 0.64, -0.24], 0.016, wood, K.wood, 5, true); } B.soft(0.44, 0.08, 0.46, sx, 0.38, 0, sofaMix, K.fabric, 0.03, 0.01); B.tilt(sx, 0.47, -0.2, -0.18); B.soft(0.44, 0.44, 0.08, 0, 0, 0, sofaMix, K.fabric, 0.03); B.pop(); }
      B.lathe(0, 0, 0.1, [[0.16, 0], [0.16, 0.015], [0.02, 0.03], [0.018, 0.5], [0.24, 0.51], [0.24, 0.53], [0, 0.53]], 14, rich ? Pr.GOLD : 0x3a3f44, K.metal); Pr.mug(B, 0.07, 0.53, 0.12, acc); Pr.flowers(B, -0.06, 0.53, 0.06, 0.7, acc, seed); break;
    case 'turntable': B.cyl(w / 2, 0.22, 0, 0.11, 0, 0x3b4248, K.metal, 28); B.cyl(w / 2 - 0.15, 0.02, 0, 0.23, 0, 0x9aa0a4, K.metal, 28); break;
    case 'ddesk': F('desk', { color: 0xf3f1ec }, w, d, 0.78); for (let i = 0; i < 6; i++) b0(B, 0.18, 0.005, 0.12, -w / 2 + 0.3 + i * 0.3, 0.78, 0, TOYC[i], K.fabric, SB); break;
    case 'swatch': for (let i = 0; i < 8; i++) b0(B, w / 8 - 0.02, 1.4, 0.02, -w / 2 + (i + 0.5) * (w / 8), 0.5, -d / 2 + 0.03, [0xefe4cf, 0xb98a5e, 0x9c6b46, 0xc2b8a6, 0xd9d4cb, 0xe3dccf, 0x7a4a2a, 0xefe6d4][i], K.plaster); break;
    case 'statue': { // כד גדול על כן, עם ענפי זית (במקום הפסל)
      const st = rich ? 0xf2ede4 : 0xd8c8a8, k = rich ? K.marble : K.stone; b0(B, 0.46, 0.08, 0.46, 0, 0, 0, st, k, SB); b0(B, 0.34, 0.5, 0.34, 0, 0.08, 0, st, k, SB); b0(B, 0.44, 0.06, 0.44, 0, 0.58, 0, st, k); if (t >= 7) for (const yy of [0.1, 0.55]) b0(B, 0.352, 0.02, 0.352, 0, yy, 0, Pr.GOLD, K.metal);
      Pr.vase(B, 0, 0.64, 0, 0.55, t >= 8 ? 0x23306a : rich ? 0xf4efe4 : acc, { gold: rich, branch: 7, seed }); break;
    }
    case 'piano': piano(B, w, d, t); break;
    case 'chand': break; // הנברשת נבנית עם התקרה (interior8.js)
    default: b0(B, w, h, d, 0, 0, 0, wood, K.wood, SB);
  }
  B.pop();
}
