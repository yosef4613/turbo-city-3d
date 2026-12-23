// עותק מ-quarry/vehicles/planes.js (סבב 1) — המטוסים לתפאורה של traffic. מערכת לא מייבאת מחוץ לתיקייה שלה, לכן הועתק כמו שהוא.
/* ===== quarry/vehicles/planes.js — המטוסים: סוגים, עטיפות ופיוזלז׳ המטוס בתלת־ממד (טורבו סיטי 3D, סבב 1) =====
   המקור (קריאה בלבד): 067_B3_B2_p417.js (A34: הקבועים, LIV, ‏NOSE, ‏TYPES — מ-541 עד הסוף) ו-068_core.js (fusShape, ‏fusP, ‏fusN, ‏liveryFns, ‏face,
   buildFuselage, ‏buildPlate, ‏buildFin, ‏boxFaces, ‏vcyl, ‏cockpit3D, ‏build / buildRaw, ‏bounds). הקוד הועתק כמו שהוא — הוא כבר תלת־ממדי ובמטרים;
   הוצאו: המסוקים, הציור הדו־ממדי (P2, ‏drawFaces, ‏drawPiece, ‏shadowPiece…), רכבי השירות של השדה, והחיבור לעולם הישן (a34*).
   העטיפות של המעצב (TC_LIV3, ‏013d) — רק בסבב 3; בלעדיהן יש 4 העטיפות של LIV (הקוד בודק typeof TC_LIV3 — כאן אין, ולכן LIV).
   מערכת הצירים של המקור: x — לרוחב (+ = צד שמאל של הטייס, "המזרח" כשהאף לדרום), y — לאורך (האף ב-+y: ‏yN = 0.17·L, הזנב ב-yN − L), z — למעלה מהקרקע.
   זו מערכת "שמאלית" (x מזרח, y דרום); planeMesh() ממירה ל-three.js (Y למעלה, האף ל-‎−Z, ימין ל-‎+X): (x, y, z) → (−x, z, −y).
   שני שינויי שמות (בשביל הסינון): סוג החלק של הפיוזלז׳ — 'hull' / 'hull2' (במקור 'hullF' / 'body2'), ושם הדגם הבדיוני ב-TYPES — mk (במקור model).
   המטוסים שבחרנו לתפאורה (PLAN סעיף 2): AC-NB-01 צר־פיוזלז׳ (A320, ‏aurelia), ‏AC-MW-01 רחב־פיוזלז׳ (787‑9, ‏sunbeak), ‏AC-TP-01 טורבו־פרופ (ATR 72, ‏skyline). ===== */
'use strict';
const G = {};   // במקור: window (רק G.C34.SUN ו-G.FFLIV — אין כאן; ברירות המחדל שלהם)
const K = 0.6, TAU = Math.PI * 2, D2R = Math.PI / 180;
const nrm = v => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n] };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x) };
// ---- the sun (c34m.js) and the view ----
const LD = nrm([-0.42, -0.55, 0.72]), VW = nrm([0, K, 1]), HV = nrm([LD[0] + VW[0], LD[1] + VW[1], LD[2] + VW[2]]);
const AMB = .62, DIF = .38, TOPB = AMB + DIF * LD[2];
const MAT = { paint: [.2, 9], metal: [.34, 14], glass: [.75, 30], rubber: [.03, 6], matte: [0, 1] };
function lit(n, mat) { let b = (AMB + DIF * Math.max(0, dot(n, LD))) / TOPB; if (n[2] < 0) b *= 1 + .3 * n[2]; const m = MAT[mat] || MAT.paint; if (m[0]) b += m[0] * Math.pow(Math.max(0, dot(n, HV)), m[1]); return b }
const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255] };
const litC = (hex, b) => { const c = hexRGB(hex); if (b <= 1) return `rgb(${c[0] * b + 14 * (1 - b) | 0},${c[1] * b + 17 * (1 - b) | 0},${c[2] * b + 22 * (1 - b) | 0})`; const k = Math.min(1, (b - 1) * .6); return `rgb(${c[0] + (255 - c[0]) * k | 0},${c[1] + (255 - c[1]) * k | 0},${c[2] + (255 - c[2]) * k | 0})` };
const mixC = (a, b, f) => { const p = hexRGB(a), q = hexRGB(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * f).toString(16).padStart(2, '0')).join('') };
const sh = (h, f) => { const c = hexRGB(h), m = f < 0 ? 0 : 255, k = Math.abs(f); return '#' + c.map(v => Math.round(v + (m - v) * k).toString(16).padStart(2, '0')).join('') };   // the game's sh()
const lum = h => { const c = hexRGB(h); return (c[0] * .299 + c[1] * .587 + c[2] * .114) / 255 };
// the shadow on the ground (D‑277, one sun for the whole game): a point at height z falls z·(C34.SUN.x, C34.SUN.y) = z·(0.25, 0.32) to the
// south-east — 0.41 of its height, as every vehicle's (it was z·(0.583, 0.764), its own sun)
const SUN0 = { x: .25, y: .32 }, SUN = () => (G.C34 && G.C34.SUN) || SUN0;

// ---- the liveries (the game's LIV, the 4 airlines of the sample) and the Hebrew titles (MK_HE) ----
const LIV = {
  aurelia: { n: 'אורליה', w: 'classic', k: 'arc', b: '#f4f6f8', u: '#d9dde2', s: '#1f5aa6', t: '#1f5aa6', m: '#f2c230' },
  sunbeak: { n: 'מקור השמש', w: 'allover', k: 'bird', b: '#f6c518', u: '#d9a60c', s: '#1d1d1f', t: '#1d1d1f', m: '#f6c518', eng: '#1d1d1f' },
  mirage: { n: 'מיראז׳', w: 'nose', k: 'chev', b: '#ffffff', u: '#e3e3ea', s: '#e0218a', t: '#e0218a', m: '#ffd400', eng: '#e0218a' },
  skyline: { n: 'קו הרקיע', w: 'spine', k: 'diamond', b: '#eef2f6', u: '#9fb2c6', s: '#3a3f8f', t: '#3a3f8f', m: '#f2c230', eng: '#3a3f8f' }
};

// ---- the types (metres).  From the game's AC table: L, WS, fw, wc (root chord), tc (tip chord), sw (tip LE sweep offset), the
// engines (spanwise fraction of the half span), ts; from air_({...}): nl, tl, doors, windows, en (nacelle length × fw), hs, extras.
// The heights (zb fuselage bottom, H fin top, wz wing root, dihedral, nacelle diameter) — the real class (src). ----
// R‑14 (4) · the nose of each type from the real aircraft's proportions (side and plan views of the class): x metres aft of the tip →
// the crown and the chin (metres from the fuselage's centre line) and the half width; the cockpit's panes on the east side (mirrored):
// [front-bottom, back-bottom, back-top, front-top] as [a metres aft of the tip, θ degrees round the axis — 90 the crown]
const NOSE = {
  'AC-NB-01': { src: 'A320', x: [0, .3, .7, 1.2, 2.0, 2.3, 2.65, 3.4, 4.4, 5.6, 7.2], top: [-.3, .35, .72, .95, 1.18, 1.7, 1.88, 1.95, 1.99, 2.0, 2.0], bot: [-.3, -.85, -1.2, -1.5, -1.75, -1.8, -1.86, -1.94, -1.99, -2.0, -2.0], hw: [0, .62, .95, 1.25, 1.58, 1.66, 1.76, 1.89, 1.97, 2.0, 2.0],
    cab: { zs: 1.24, h: .36, vd: .2, lean: .15, ls: .32, lr: .21, q: .42, sb: .4 },
    door: 4.4 },
  'AC-MW-01': { src: '787-9', x: [0, .4, 1, 2, 2.9, 3.3, 3.75, 4.7, 5.7, 7.2, 9.2], top: [-.3, .55, 1.12, 1.62, 1.85, 2.42, 2.68, 2.86, 2.94, 2.98, 2.985], bot: [-.3, -1.02, -1.6, -2.2, -2.5, -2.6, -2.68, -2.8, -2.9, -2.97, -2.985], hw: [0, .86, 1.38, 1.98, 2.32, 2.42, 2.52, 2.68, 2.8, 2.87, 2.885],
    cab: { zs: 1.86, h: .55, vd: .3, lean: .2, ls: .46, lr: .31, q: .42, sb: .4 },
    door: 6.9 },
  'AC-LG-01': { src: '747', x: [0, .4, 1, 2, 3, 4.5, 6, 7.5, 9.6], top: [-.3, .5, 1.1, 1.8, 2.3, 2.75, 2.95, 2.98, 2.98], bot: [-.3, -1.1, -1.7, -2.3, -2.65, -2.9, -2.97, -2.98, -2.98], hw: [0, .85, 1.4, 2.0, 2.4, 2.75, 2.92, 2.98, 2.98],
    cab: { zs: 4.25, h: .37, vd: .15, lean: .15, ls: .34, lr: .22, q: .55, sb: .3 }, door: 8.6 },
  'AC-RJ-01': { src: 'E175', x: [0, .25, .55, .95, 1.6, 1.85, 2.15, 2.8, 3.6, 4.5, 5.6], top: [-.4, .15, .48, .7, .9, 1.27, 1.45, 1.57, 1.63, 1.67, 1.675], bot: [-.4, -.75, -1.02, -1.24, -1.44, -1.5, -1.55, -1.62, -1.66, -1.675, -1.675], hw: [0, .45, .72, .95, 1.2, 1.26, 1.33, 1.42, 1.48, 1.5, 1.505],
    cab: { zs: 1.03, h: .29, vd: .16, lean: .12, ls: .26, lr: .17, q: .42, sb: .4 },
    door: 3.5 },
  'AC-TP-01': { src: 'ATR 72', x: [0, .3, .7, 1.2, 1.8, 2.05, 2.35, 3.3, 4.2, 5.0, 6.3], top: [-.45, -.05, .3, .6, .82, 1.1, 1.24, 1.33, 1.38, 1.4, 1.4], bot: [-.45, -.75, -.95, -1.12, -1.25, -1.28, -1.31, -1.38, -1.4, -1.4, -1.4], hw: [0, .38, .62, .85, 1.05, 1.11, 1.18, 1.33, 1.39, 1.4, 1.4],
    cab: { zs: .87, h: .25, vd: .14, lean: .1, ls: .24, lr: .15, q: .45, sb: .4 },
    door: 3.4 },
  // the small types (the owner's photos 15:49–16:17, D‑282: the real type's measures): the cowling and the cabin, the cabin's glazing
  'AC-PR-01': { src: 'Cessna 172S', x: [0, .12, .28, .6, 1.1, 1.45, 2.15, 3.3, 3.9], top: [0, .1, .2, .28, .34, .38, .72, .72, .56], bot: [0, -.1, -.36, -.46, -.52, -.56, -.56, -.56, -.56], hw: [0, .1, .3, .45, .52, .56, .56, .56, .56],
    cab: { zs: .40, h: .28, vd: .45, lean: .04, ls: .9, lr: .75, sb: -.8, pil: .09 }, door: 2.4 },
  'AC-LT-01': { src: 'Beechcraft Baron 58', x: [0, .25, .7, 1.4, 2.0, 2.6, 5.0, 5.8, 6.3], top: [-.15, .05, .2, .3, .34, .7, .7, .62, .61], bot: [-.15, -.38, -.5, -.58, -.6, -.6, -.6, -.6, -.61], hw: [0, .2, .38, .52, .6, .61, .61, .61, .61],
    cab: { zs: .36, h: .25, vd: .4, lean: .1, ls: .8, lr: .62, n: 4, sb: -.6, pil: .11 }, door: 4.4 },
  'AC-BJ-01': { src: 'Citation Mustang', x: [0, .3, .8, 1.5, 2.1, 2.7, 3.4], top: [-.15, .05, .2, .32, .38, .74, .78], bot: [-.15, -.35, -.5, -.62, -.7, -.76, -.78], hw: [0, .22, .42, .6, .7, .77, .78],
    cab: { zs: .40, h: .28, vd: .25, lean: .15, ls: .5, lr: .35, sb: .2, pil: .08 }, door: 3.0 },
  'AC-CN-01': { src: 'Piaggio P.180', x: [0, .5, 1.2, 2.0, 2.6, 3.3, 4.2], top: [-.2, .1, .35, .48, .55, .9, .975], bot: [-.2, -.45, -.62, -.75, -.82, -.9, -.975], hw: [0, .3, .55, .74, .82, .92, .975],
    cab: { zs: .55, h: .3, vd: .3, lean: .18, ls: .55, lr: .4, sb: .25, pil: .08 }, door: 3.8 },
  'AC-AM-01': { src: 'ICON A5', x: [0, .4, 1.0, 1.5, 2.3, 3.0, 3.6, 4.3, 5.2, 6.1, 6.93], top: [-.25, -.02, .12, .18, .6, .62, .56, .42, .4, .44, .5], bot: [-.25, -.48, -.6, -.62, -.65, -.65, -.6, -.3, -.05, .12, .3], hw: [0, .3, .55, .63, .65, .65, .6, .32, .22, .16, .06],
    cab: { zs: .16, h: .42, vd: .3, lean: .12, ls: .7, n: 1, sb: -.1, pil: .06 }, door: 2.0 },
  'AC-TB-01': { src: 'Cessna 408 SkyCourier', x: [0, .4, 1.0, 1.6, 2.4, 3.0], top: [-.3, .1, .4, .55, 1.0, 1.05], bot: [-.3, -.6, -.85, -.98, -1.05, -1.05], hw: [0, .45, .8, .98, 1.05, 1.05],
    cab: { zs: .55, h: .38, vd: .45, lean: .2, ls: .7, lr: .5, sb: -.2, pil: .1 }, door: 3.4 }
};
// a smooth curve through a table (Catmull-Rom on the samples; flat outside them)
function tab(X, Y, x) { const n = X.length; if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (x > X[i + 1]) i++;
  const t = (x - X[i]) / (X[i + 1] - X[i]), y0 = Y[Math.max(0, i - 1)], y1 = Y[i], y2 = Y[i + 1], y3 = Y[Math.min(n - 1, i + 2)], m1 = (y2 - y0) / 2, m2 = (y3 - y1) / 2;
  return (2 * t * t * t - 3 * t * t + 1) * y1 + (t * t * t - 2 * t * t + t) * m1 + (-2 * t * t * t + 3 * t * t) * y2 + (t * t * t - t * t) * m2 }
const TYPES = {
  'AC-MW-01': { he: 'רחב-פיוזלז׳ דו-מנועי', mk: 'TD-789', fit: [1, 1], L: 62.81, WS: 60.12, fw: 5.77, fh: 5.97, wc: 9.6, tc: 1.9, sw: 14.5, nl: .085, tl: .22, zb: 1.95, H: 17.02, wz: 2.6, dih: 6, wt: [1.35, .28], kink: .34,
    winglet: 0, eng: [.32], ed: 3.3, elen: 1.3, hs: .33, gear: { main: [[4.9, 2]], tire: [.68, .45] }, doors: [.109, .40, .64, .86], win: [.13, .88, 48, [[.37, .42], [.62, .66]]], liv: 'sunbeak',
    src: 'Boeing 787-9 במקום התלת-מנועי (הבעלים 16:46, סעיף 3 — ברירת מחדל שממתינה לאישור; אותו תפקיד, בלי מטוס נוסף): אורך 62.81 מ׳, מוטה 60.12, גובה 17.02, פיוזלז׳ 5.77 × 5.97; כנף משוכה 32° עם קצה כנף נטוי (בלי כנפון), שני מנועים גדולים מתחת לכנף, זנב רגיל, 4 דלתות לצד, חלונות גדולים. לא בטוח: מוטת המייצב (≈19.8), קוטר המעטפת של המנוע (3.3)' },
  'AC-LG-01': { he: 'מטוס נוסעים גדול', mk: 'TW-350', fit: [1, 0.9839], L: 70.66, WS: 64.44, fw: 5.96, wc: 10, tc: 2, sw: 16, nl: .075, tl: .2, zb: 2.6, H: 19.41, wz: 3.2, dih: 7, wt: [1.5, .32], kink: .34,
    winglet: 1.8, eng: [.27, .5], ed: 2.9, elen: 1.1, hump: 1.95, hr: [.85, .7], hs: .33, gear: { main: [[5.6, 2], [1.9, 2]], tire: [.62, .42] }, doors: [.121, .40, .62, .86], win: [.095, .9, 56, [[.38, .42], [.6, .64]]], liv: 'mirage',
    src: 'Boeing 747-400: אורך 70.66 מ׳, מוטה 64.44 מ׳, גובה 19.41 מ׳ (הבעלים 16:46: היה 66.8); קומה עליונה בחלק הקדמי; 4 מנועים מתחת לכנף, winglets נטויים 1.8 מ׳, זנב רגיל' },
  'AC-NB-01': { he: 'צר-פיוזלז׳', mk: 'TN-320', fit: [0.9911, 0.9666], L: 37.57, WS: 35.8, fw: 4, wc: 6.4, tc: 1.5, sw: 9, nl: .1, tl: .22, zb: 1.65, H: 11.76, wz: 2.1, dih: 6, wt: [.95, .22], kink: .34,
    winglet: 2.2, eng: [.34], ed: 2.2, elen: 1.15, hs: .36, gear: { main: [[3.8, 1]], tire: [.58, .38] }, doors: [.116, .88], win: [.17, .84, 28, [[.4, .46]]], liv: 'aurelia',
    src: 'Airbus A320ceo עם sharklets: אורך 37.57 מ׳, מוטה 35.80 מ׳, גובה 11.76 מ׳' },
  'AC-TP-01': { he: 'טורבו-פרופ אזורי', mk: 'TP-72', fit: [0.9854, 1], L: 27.17, WS: 27.05, fw: 2.8, wc: 2.6, tc: 1.7, sw: .5, nl: .12, tl: .26, zb: .95, H: 7.65, high: true, dih: 1.2, wt: [.5, .25], kink: 0,
    winglet: 0, prop: [.27], ttail: true, hs: .3, gear: { main: [[2.05, 1]], tire: [.45, .3], sponson: true }, doors: [.123, .86], win: [.22, .8, 18, []], liv: 'skyline',
    src: 'ATR 72-600: אורך 27.17 מ׳, מוטה 27.05 מ׳, גובה 7.65 מ׳; כנף עליונה, זנב T ומדחפים' },
  // p390 · the rest of the game's fleet (the AC table: L, WS, fw, wc, tc, sw, the engines; the heights of the real class)
  'AC-RJ-01': { he: 'סילון אזורי', mk: 'TR-75', fit: [0.9848, 0.9706], L: 31.68, WS: 26.0, fw: 3.01, fh: 3.35, wc: 4.7, tc: 1.25, sw: 5.6, nl: .1, tl: .24, zb: 1.15, H: 9.86, wz: 1.55, dih: 5, wt: [.6, .16], kink: .32,
    winglet: 1.3, eng: [.34], ed: 1.5, elen: 1.05, hs: .38, gear: { main: [[2.6, 1]], tire: [.5, .3] }, doors: [.109, .87], win: [.2, .83, 21, [[.43, .47]]], liv: 'aurelia',
    src: 'Embraer E175 (הבעלים 16:46, סעיף 2 — דגם אחד, כל הצורה ממנו): אורך 31.68 מ׳, מוטה 26.00 (כנף STD), גובה 9.86, פיוזלז׳ 3.01 × 3.35 (בועה כפולה); כנף נמוכה משוכה 23.5° עם כנפונים, שני CF34-8E מתחת לכנף, זנב רגיל עם מייצב על הפיוזלז׳, 21 חלונות. לא בטוח: מפשק הגלגלים (5.2), מוטת המייצב (≈9.9)' },
  'AC-QJ-01': { he: 'ארבע-מנועי אזורי', mk: 'TQ-410', fit: [0.9946, 1], L: 31.0, WS: 26.21, fw: 3.56, wc: 5.4, tc: 1.6, sw: 4, nl: .1, tl: .22, zb: 1.0, H: 8.59, high: true, dih: -3, wt: [.6, .2], kink: 0,
    winglet: 0, eng: [.22, .4], ed: 1.25, elen: 1.1, ttail: true, hs: .4, gear: { main: [[2.4, 1]], tire: [.5, .3], sponson: true }, doors: [.22, .86], win: [.17, .84, 26, [[.4, .46]]], liv: 'aurelia', src: 'BAe 146-300 / Avro RJ100: אורך 31.0 מ׳, מוטה 26.21 מ׳, גובה 8.59 מ׳, פיוזלז׳ 3.56 מ׳ (הבעלים 16:46: היה 35 × 31); כנף עליונה, 4 מנועים, זנב T' },
  'AC-CG-01': { he: 'מטוס מטען', mk: 'TF-76F', fit: [0.9876, 1], L: 54.94, WS: 47.57, fw: 5.03, wc: 8.6, tc: 2.0, sw: 12, nl: .09, tl: .22, zb: 1.6, H: 15.85, wz: 2.4, dih: 6, wt: [1.15, .28], kink: .34,
    winglet: 0, eng: [.34], ed: 2.9, elen: 1.25, hs: .39, cargo: true, gear: { main: [[4.65, 2]], tire: [.62, .42] }, doors: [.12], liv: 'aurelia', src: 'Boeing 767-300F: אורך 54.94 מ׳, מוטה 47.57 מ׳, גובה 15.85 מ׳; כנף נמוכה משוכה 31.5°, שני מנועים מתחת לכנף, זנב רגיל, בלי חלונות נוסעים (הבעלים 18:21: לא כנף עליונה וזנב T)' },
  'AC-HC-01': { he: 'מטוס מטען כבד', mk: 'TH-40F', fit: [0.9715, 1], L: 69.1, WS: 73.3, fw: 6.4, wc: 10, tc: 3, sw: 10, nl: .07, tl: .2, zb: 1.6, H: 21.08, high: true, dih: -3, wt: [1.5, .4], kink: 0,
    winglet: 0, eng: [.22, .46], ed: 2.8, elen: 1.1, hs: .36, cargo: true, gear: { main: [[3.4, 5]], tire: [.62, .42], sponson: true }, doors: [.1], liv: 'aurelia', src: 'Antonov An-124-100: אורך 69.1 מ׳, מוטה 73.3 מ׳, גובה 21.08 מ׳; כנף עליונה עם שיפוע כלפי מטה, 4 מנועים מתחת לכנף, זנב רגיל (הבעלים 18:21: לא T)' },
  'AC-BJ-01': { he: 'סילון עסקים', mk: 'TJ-60', fit: [0.9642, 1], L: 12.37, WS: 13.16, fw: 1.55, wc: 2.4, tc: 1.0, sw: .5, nl: .14, tl: .28, zb: .45, H: 4.09, wz: .55, dih: 4, wt: [.32, .11], kink: .25, wingU: .096,
    winglet: 0, reng: { at: .72, ed: .58, elen: 1.75 }, ttail: true, hs: .36, gear: { main: [[1.6, 1]], tire: [.3, .17] }, doors: [.2], win: [.31, .5, 4, []], liv: 'aurelia',
    src: 'Cessna Citation Mustang 510 (Textron Aviation): אורך 12.37 מ׳, מוטה 13.16 מ׳, גובה 4.09 מ׳, רוחב התא 1.40 מ׳ מבפנים; שני מנועים על הפיוזלז׳ מאחור' },
  'AC-PR-01': { he: 'מטוס קל חד-מנועי', mk: 'TA-12', fit: [1, 1], L: 8.28, WS: 11.0, fw: 1.12, wc: 1.63, tc: 1.12, sw: 0, nl: .16, tl: .32, zb: .62, H: 2.72, high: true, dih: 1.7, wt: [.2, .13], kink: .5, wingU: .24,
    winglet: 0, nprop: { r: .965 }, strut: true, hs: .31, gear: { main: [[1.27, 1]], tire: [.24, .14] }, doors: [], win: null, liv: 'aurelia',
    src: 'Cessna 172S (Textron Aviation): אורך 8.28 מ׳, מוטה 11.00 מ׳, גובה 2.72 מ׳, רוחב התא 1.0 מ׳ מבפנים, מדחף 1.93 מ׳; כנף גבוהה עם תומכות' },
  'AC-LT-01': { he: 'דו-מנועי קל', mk: 'TB-58', fit: [0.9934, 1], L: 9.09, WS: 11.53, fw: 1.22, wc: 2.13, tc: .95, sw: .45, nl: .2, tl: .32, zb: .55, H: 2.97, wz: .62, dih: 6, wt: [.28, .12], kink: 0, wingU: .148,
    winglet: 0, prop: [.28], pr: .99, pn: .34, hs: .42, gear: { main: [[1.46, 1]], tire: [.3, .17] }, doors: [], win: null, liv: 'aurelia',
    src: 'Beechcraft Baron 58 (Textron Aviation): אורך 9.09 מ׳, מוטה 11.53 מ׳, גובה 2.97 מ׳, מדחפים 1.98 מ׳, רוחב מסלול 2.92 מ׳; כנף נמוכה, שני מנועים בכנף' },
  'AC-CN-01': { he: 'מטוס קנרד עם מדחפים דוחפים', mk: 'TV-180', fit: [1, 1], L: 14.41, WS: 14.03, fw: 1.95, wc: 1.65, tc: .7, sw: .35, nl: .16, tl: .3, zb: .6, H: 3.97, wz: 1.2, dih: 2, wt: [.22, .1], kink: 0, wingU: -.069,
    winglet: 0, prop: [.27], pusher: true, pr: 1.08, pn: .34, canard: { u: .36, span: 1.9, chord: .65 }, ttail: true, hs: .3, gear: { main: [[1.4, 1]], tire: [.3, .18] }, doors: [.22], win: [.33, .55, 6, []], liv: 'aurelia',
    src: 'Piaggio P.180 Avanti II (Piaggio Aerospace): אורך 14.41 מ׳, מוטה 14.03 מ׳, גובה 3.97 מ׳, מדחפים דוחפים 2.16 מ׳; כנף קדמית קטנה (canard), כנף ראשית מאחור וזנב T' },
  'AC-AM-01': { he: 'מטוס אמפיבי', mk: 'TS-12', fit: [0.9714, 1], L: 7.01, WS: 10.61, fw: 1.3, wc: 1.5, tc: 1.05, sw: .1, nl: .2, tl: .35, zb: .42, H: 2.47, high: true, dih: 1, wt: [.2, .12], kink: 0, wingU: .154,
    winglet: 0, cpush: { r: .84, at: .64, z: .6 }, seawing: { at: .3, span: .85, chord: 1.4, z: -.32 }, hull: true, ttail: true, hs: .31, gear: { main: [[.95, 1]], tire: [.22, .13] }, doors: [], win: null, liv: 'aurelia',
    src: 'ICON A5 (ICON Aircraft, iconaircraft.com/a5): אורך 7.01 מ׳, מוטה 10.61 מ׳, גובה 2.47 מ׳ (הבעלים 18:21); פיוזלז׳ סירה, כנף גבוהה, מדחף דוחף אחד מאחורי תא הטייס, "כנפי ים" בצדי הפיוזלז׳ וזנב T' },
  'AC-TB-01': { he: 'מטען קטן דו-מנועי', mk: 'TK-20F', fit: [0.952, 1], L: 16.8, WS: 22.02, fw: 2.1, wc: 2.0, tc: 1.3, sw: .2, nl: .1, tl: .3, zb: .9, H: 6.3, high: true, dih: 2, wt: [.3, .18], kink: .4, wingU: .105, box: 4.5,
    winglet: 0, prop: [.32], pr: 1.4, pn: .45, strut: true, cargo: true, cargoAt: .6, ttail: true, hs: .3, gear: { main: [[1.7, 1]], tire: [.42, .25], sponson: true }, doors: [], win: null, liv: 'aurelia',
    src: 'Cessna 408 SkyCourier (Textron Aviation) במקום Skyvan (ברירת מחדל של המתאם 16:15, לאישור הבעלים): אורך 16.80 מ׳, מוטה 22.02 מ׳, גובה 6.30 מ׳ (Wikipedia); פיוזלז׳ קופסתי, כנף גבוהה עם תומכות, שני טורבו-פרופ, כן נסע קבוע, זנב אחד עם מייצב בראשו (התמונות של הבעלים 16:36); 3 מכולות LD3. לא בטוח: רוחב הפיוזלז׳ (2.1)' }
};

// ======================================================================================================================================
// the fuselage: rings along a (metres aft of the nose tip).  ring(a) → {zm, rv, rs, hump}; the point at angle θ (0 = east side,
// 90° = crown): (rs·cos θ, yN − a, zm + rv·sin θ + hump·g(sin θ))
function fusShape(t) {
  const L = t.L, R = t.fw / 2, Rz = (t.fh || t.fw) / 2, zc = t.zb + Rz, nl = t.nl * L, tlv = t.tl * L * 1.3, zTip = zc - .12 * Rz, NR = NOSE[t.id],   // Rz: the half height (t.fh, the E175's 3.35 on 3.01)
  xN = NR ? NR.x[NR.x.length - 1] : 0;
  // D‑278 (the owner 09:21, "the front must be real"): an ogive — the plan narrows over 1.6 nose lengths to a rounder point, the crown
  // rises over 1.9 (the cockpit's slope), the chin over 1.0
  const At = 1.9 * nl, Ab = 1.0 * nl, As = 1.6 * nl, aT = L - tlv, ze = zc + .4 * Rz, re = .15 * R;
  const sq = (x, A, e) => x >= A ? 1 : Math.pow(Math.max(0, 1 - Math.pow(1 - x / A, e || 2.3)), .5);
  const hr = t.hr || [.2, 2.2], hump = a => !t.hump ? 0 : t.hump * sm((a - hr[0] * nl) / (hr[1] * nl)) * (1 - sm((a - .3 * L) / (.1 * L)));
  const f = a => {
    let top, bot, rs;
    if (NR && a < xN) { top = zc + tab(NR.x, NR.top, a); bot = zc + tab(NR.x, NR.bot, a); rs = tab(NR.x, NR.hw, a); if (a < .02) { rs = Math.max(rs, .0) } }   // R‑14: the real nose
    else if (a < aT) { top = zTip + (zc + Rz - zTip) * sq(a, At, 2.1); bot = zTip - (zTip - (zc - Rz)) * sq(a, Ab, 2.4); rs = R * sq(a, As, 1.75) }
    else { const s = (a - aT) / (L - aT); top = zc + Rz + (ze + re - (zc + Rz)) * Math.pow(s, 1.8); bot = zc - Rz + (ze - re - (zc - Rz)) * Math.pow(s, .8); rs = R + (re - R) * Math.pow(s, 1.3) }
    return { zm: (top + bot) / 2, rv: (top - bot) / 2, rs, hump: hump(a) };
  };
  // D‑281 (option 1): round the cockpit the upper half of the section is broader (a superellipse, q < 1), so the sill runs across the
  // nose in a very shallow V — the crown itself (q⁰ = 1) unchanged; ahead and aft of the cockpit as approved
  if (t.hump && NR && NR.cab) f.hgW = 1;
  if (NR && NR.cab && NR.cab.q) { const zs = zc + NR.cab.zs; let aC = 0; while (aC < L * .5) { const r = f(aC); if (r.zm + r.rv + r.hump >= zs) break; aC += .02 }
    const q0 = NR.cab.q; f.q = a => lerp(1, lerp(q0, 1, sm((a - aC - 2.2) / 2)), sm((a - aC + 1.1) / .9)) }
  if (t.box) { const n = t.box, nl2 = nl * 1.6; f.box = a => a < nl2 ? 2 + (n - 2) * sm(a / nl2) : a > L - tlv * .7 ? 2 + (n - 2) * (1 - sm((a - (L - tlv * .7)) / (tlv * .7))) : n }   // round at the nose and the tail's end
  f.R = R; f.Rz = Rz; f.zc = zc; f.nl = nl; f.At = At; f.As = As; f.aT = aT; f.aC = Math.max(At, Ab, As, xN, t.hump ? .42 * L : 0); f.L = L; f.NR = NR;
  return f;
}
const hg = s => sm((s - .4) / .6);   // the upper deck: a ridge on the crown
const hgW = s => sm((s - .12) / .7);   // D‑281: the 747's upper deck as broad as the real one (its cockpit ~3.5 m wide)
function fusP(F, yN, a, th) { const r = F(a), q = F.q ? F.q(a) : 1; let s = Math.sin(th), c = Math.cos(th);
  if (F.box) { const e = 2 / F.box(a); c = Math.sign(c) * Math.pow(Math.abs(c), e); s = Math.sign(s) * Math.pow(Math.abs(s), e) }   // a box-like section (t.box): a superellipse
  return [r.rs * c, yN - a, r.zm + r.rv * (s > 0 && q !== 1 ? Math.pow(s, q) : s) + (s > 0 ? r.hump * (F.hgW ? hgW(s) : hg(s)) : 0)] }
function fusN(F, yN, a, th) {   // the outward normal
  const e = .004, p = fusP(F, yN, a, th), pa = fusP(F, yN, a + .05, th), pt = fusP(F, yN, a, th + e);
  let n = nrm(crs(sub(pt, p), sub(pa, p))); const r = F(a); if (dot(n, [p[0], 0, p[2] - r.zm]) < 0) n = [-n[0], -n[1], -n[2]]; return n;
}
// D‑278: the point of the nose at height z in the direction phi (degrees; 0 ahead, 90 abeam) seen from the axis at the full-width
// station a = F.As, on the side sd (+1 east) → { p, a, th } (null when the nose does not reach that height there)
function nosePt(F, yN, phi, z, sd) {
  const at = a => { const r = F(a); let s = (z - r.zm) / (r.rv || 1e-6); if (s > 1 || s < -1) return null; const th = Math.asin(s), x = r.rs * Math.cos(th); return { a, th, ph: Math.atan2(x, F.As - a) / D2R } };
  const A1 = F.As * 1.8; let best = null, prev = null;
  for (let i = 0; i <= 240; i++) { const a = A1 * i / 240, q = at(a); if (!q) { prev = null; continue }
    if (prev && (prev.ph - phi) * (q.ph - phi) <= 0) { let lo = prev, hi = q; for (let k = 0; k < 24; k++) { const m = at((lo.a + hi.a) / 2); if (!m) break; if ((lo.ph - phi) * (m.ph - phi) <= 0) hi = m; else lo = m } best = lo; break }
    prev = q }
  if (!best) return null;
  const th = sd > 0 ? best.th : Math.PI - best.th;
  return { p: fusP(F, yN, best.a, th), a: best.a, th };
}
// the livery on the hullF: colour at (a, θ) and the breaks along a for the strip at θ (so a boundary is a smooth curve)
function liveryFns(t, lv, F) {
  const L = t.L, nl = F.nl, tl = t.tl * L, tail0 = L - 1.35 * tl;
  const tailAt = th => tail0 + .14 * tl * Math.max(0, Math.sin(th));
  if (lv.rf && typeof TC_LIV3 !== 'undefined' && TC_LIV3.on) return TC_LIV3.fns(t, lv, tailAt);   // design309: העטיפה של המעצב (D‑710)   // the tail section's front edge bulges aft on the crown (the game's curve)
  const w = lv.w, bA0 = 1.1 * nl, bP = (tail0 - bA0) / 8, beak = w === 'allover' ? mixC(lv.s, lv.b, .42) : lv.s;
  // fieldfix 17.11 (הבעלים 12.11 01:40: "המטוסים ב-3/4 קיבלו את הצבעים הישנים והפחות צבעוניים של חברות התעופה, ולא מה שיש להם במבט הרגיל"):
  // המקור — הצבעים זהים (LIV של 013, אותו מספר), אבל הצייר של 3/4 צייר ארבעה סגנונות בגרסה הישנה והפשוטה: dots בלי הנקודות, split — רק החצי התחתון,
  // swoosh — פס דק, spine — פס צר בלי הקווים. עכשיו כמו הצייר מלמעלה (013:wrap): הנקודות הצבעוניות (lv.d), האחורי בצבע הזנב עם התפר, הגל שעולה
  // מהבטן אל השדרה ונמשך עד הזנב עם הקו בצבע הסמל, הפס הרחב בשדרה עם שני קווי הסמל. FFLIV.on = false — הישן.
  const FF = (G.FFLIV || (G.FFLIV = { on: true })).on !== false, R = t.fw / 2, D = lv.d || [lv.s, lv.t, lv.m];
  const DOTS = []; if (FF && w === 'dots') { let i = 0; for (let a = .6 * nl; a < tail0 - .2 * R; a += .9 * R) for (let k = 0; k < 8; k++) { const r = 1.3 * R * (.14 + .08 * ((i * 7) % 3)), da = ((i * 13) % 5 - 2) * R * .06; DOTS.push({ a: a + da, th: (-20 + 32 * k) * D2R, r: Math.max(.22, r), c: D[i % D.length] }); i++ } }
  const dotsAt = (() => { const M = new Map(); return th => { let q = M.get(th); if (q) return q; q = []; for (const d of DOTS) { let e = th - d.th; e = Math.atan2(Math.sin(e), Math.cos(e)); const v = R * e / d.r; if (Math.abs(v) < 1) q.push({ d, ha: d.r * Math.sqrt(1 - v * v) }) } M.set(th, q); return q } })();
  const spS = a => -20 + 110 * sm((a - .12 * L) / (.54 * L));   // swoosh: הגבול (מעלות) לאורך הפיוזלז׳ — מהבטן ליד האף אל השדרה ב-0.66 L
  const spA = d => { if (d <= -20) return .12 * L; if (d >= 90) return .66 * L; let lo = .12 * L, hi = .66 * L; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (spS(m) < d) lo = m; else hi = m } return (lo + hi) / 2 };
  const seam = th => .47 * L - .05 * L * Math.cos(th);   // split: התפר המעוקל (האחורי בצבע הזנב)
  const col = (a, th) => {
    const s = Math.sin(th), c = Math.abs(Math.cos(th)), deg = Math.asin(cl(s, -1, 1)) / D2R;
    if (a > tailAt(th)) return lv.t;
    if (FF) {
      if (w === 'dots') { for (const q of dotsAt(th)) if (Math.abs(a - q.d.a) < q.ha) return q.d.c; if (s < -.5) return lv.u; return lv.b }
      if (w === 'split') { const z = seam(th); if (a > z) return lv.t; if (a > z - .28 * R && a < z - .12 * R) return lv.s; if (s < -.5) return lv.u; return lv.b }
      if (w === 'swoosh') { if (a > .12 * L) { const b = spS(a); if (deg < b) return lv.s; if (deg < b + 7) return lv.m } if (s < -.5) return lv.u; return lv.b }
      if (w === 'spine') { if (a > .5 * nl && s > 0 && c < .46) return lv.s; if (a > .5 * nl && s > 0 && c < .54) return lv.m; if (deg > 5 && deg < 9) return lv.s; if (s < -.45) return lv.u; return lv.b }
    }
    if (w === 'allover') { if (a < .09 * nl) return beak;   // the beak: a small soft tip (the owner 14:39 (4): smaller, softer; it was .16 · nl, black)
      if (deg > 4 && deg < 8) return lv.s; if (s < -.45) return lv.u; return lv.b }
    if (w === 'nose') { const nb = 1.15 * nl - .12 * nl * Math.max(0, s); if (a < nb) return lv.s; if (deg > 5 && deg < 8) return lv.s; if (s < -.5) return lv.u; return lv.b }
    if (w === 'spine') { if (a > .8 * nl && c < .36 && s > 0) return lv.s; if (deg > 5 && deg < 9) return lv.s; if (s < -.45) return lv.u; return lv.b }
    // p390 · the game's other styles: bands (two stripes along the side), split (the lower half in the second colour), swoosh (a band
    // that rises from the belly at the nose to the crown at the tail), dots (as classic; the confetti is left out)
    if (w === 'bands') { const u = a - bA0 - .9 * Math.cos(th) * t.fw / 2; if (a > bA0 && a < tail0 - .2 * bP && u > 0 && (u % bP) < .42 * bP) return lv.s; if (s < -.5) return lv.u; return lv.b }   // the game's: slanted stripes across the hullF
    if (w === 'split') { if (a > .9 * nl && s < -.08) return lv.s; return lv.b }
    if (w === 'swoosh') { const q = a / L, d0 = -35 + 85 * q; if (a > nl && deg > d0 && deg < d0 + 10) return lv.s; if (s < -.5) return lv.u; return lv.b }
    // classic: the cheat line under the windows, a thin one above
    if (a > 1.3 * nl && deg > 5 && deg < 13) return lv.s; if (a > 1.6 * nl && deg > 29 && deg < 31.5) return lv.s; if (s < -.5) return lv.u; return lv.b;
  };
  const breaks = th => { const s = Math.sin(th), B = [tailAt(th)];
    if (FF && w === 'dots') { for (const q of dotsAt(th)) B.push(q.d.a - q.ha, q.d.a + q.ha); return B }
    if (FF && w === 'split') { const z = seam(th); B.push(z, z - .28 * R, z - .12 * R); return B }
    if (FF && w === 'swoosh') { const d = Math.asin(cl(s, -1, 1)) / D2R; B.push(.12 * L, spA(d), spA(d - 7)); return B }
    if (FF && w === 'spine') { B.push(.5 * nl); return B }
    if (w === 'allover') B.push(.09 * nl); if (w === 'nose') B.push(1.15 * nl - .12 * nl * Math.max(0, s)); if (w === 'spine') B.push(.8 * nl); if (w === 'classic') B.push(1.3 * nl, 1.6 * nl);
    if (w === 'bands') { const o = .9 * Math.cos(th) * t.fw / 2; for (let k = 0; k < 9; k++) B.push(bA0 + o + k * bP, bA0 + o + (k + .42) * bP) }
    return B };
  return { col, breaks, tailAt };
}

// ======================================================================================================================================
// a face: { P: [[x,y,z] …], c: hex, m: material, n?: normal, g?: [nA, nB] (a gradient across the face from edge 0–3 to edge 1–2),
//           both?: no back-face test, a?: alpha, line?: stroke only (w metres) }
function face(P, c, m, o) { return Object.assign({ P, c, m: m || 'paint' }, o || {}) }
const orient = (f, d) => { if (dot(faceN(f.P), d) < 0) f.P.reverse(); return f };
const faceN = P => { let n = [0, 0, 0]; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; n[0] += (p[1] - q[1]) * (p[2] + q[2]); n[1] += (p[2] - q[2]) * (p[0] + q[0]); n[2] += (p[0] - q[0]) * (p[1] + q[1]) } return nrm(n) };

// the fuselage as strips: per θ facet, along a; merged where the section is constant and the colour does not change
function buildFuselage(t, lv, yN, F, LF, opt) {
  const faces = [], N = opt && opt.lod ? 40 : 72, L = t.L, base = [];
  const nA = 18, step = a => a < F.aC ? Math.max(.12, F.nl / 12) : a > F.aT ? Math.max(.15, (L - F.aT) / 16) : 1.2;
  for (let a = 0; a < L - 1e-6;) { base.push(a); a = Math.min(L, a + step(a)) } base.push(L);
  for (let k = 0; k < N; k++) {
    const t0 = -Math.PI / 2 + k * TAU / N, t1 = t0 + TAU / N, tm = (t0 + t1) / 2;
    const A = base.concat(LF.breaks(tm).filter(x => x > 0 && x < L)).sort((p, q) => p - q);
    let run = null;
    const flush = () => { if (!run) return; const P = [fusP(F, yN, run.a0, t0), fusP(F, yN, run.a0, t1), fusP(F, yN, run.a1, t1), fusP(F, yN, run.a1, t0)], am = (run.a0 + run.a1) / 2;
      faces.push(face(P, run.c, 'paint', { g: [fusN(F, yN, am, t0), fusN(F, yN, am, t1)], g4: [fusN(F, yN, run.a0, t0), fusN(F, yN, run.a0, t1), fusN(F, yN, run.a1, t1), fusN(F, yN, run.a1, t0)], fus: 1 })); run = null };   // g4: the corners' normals (the owner 14:39 (1): the light smooth along the hullF too)
    for (let i = 0; i + 1 < A.length; i++) {
      const a0 = A[i], a1 = A[i + 1]; if (a1 - a0 < 1e-4) continue;
      const c = LF.col((a0 + a1) / 2, tm), flat = a0 >= F.aC - 1e-6 && a1 <= F.aT + 1e-6;
      if (run && run.flat && flat && run.c === c && Math.abs(run.a1 - a0) < 1e-6) { run.a1 = a1; continue }
      flush(); run = { a0, a1, c, flat };
    }
    flush();
  }
  return faces;
}

// a hullF of revolution along y (a nacelle): rings (y, ρ) around the axis (x0, ·, z0); strips with gradients
function buildRevolve(x0, z0, rings, col, mat, N) {
  const faces = []; N = N || 40;
  for (let k = 0; k < N; k++) {
    const t0 = k * TAU / N, t1 = t0 + TAU / N;
    for (let i = 0; i + 1 < rings.length; i++) {
      const [ya, ra, ca] = rings[i], [yb, rb] = rings[i + 1];
      const P = [[x0 + ra * Math.cos(t0), ya, z0 + ra * Math.sin(t0)], [x0 + ra * Math.cos(t1), ya, z0 + ra * Math.sin(t1)], [x0 + rb * Math.cos(t1), yb, z0 + rb * Math.sin(t1)], [x0 + rb * Math.cos(t0), yb, z0 + rb * Math.sin(t0)]];
      const rp = (rb - ra) / ((yb - ya) || 1e-6), nn = th => nrm([Math.cos(th), -rp, Math.sin(th)]);
      faces.push(face(P, ca || col, mat, { g: [nn(t0), nn(t1)] }));
    }
  }
  return faces;
}
// a disc facing +y (south) at y, centre (x0, z0): ellipse on the screen
function disc(x0, y, z0, r, col, mat, o) { const P = []; for (let i = 0; i < 28; i++) { const t = i / 28 * TAU; P.push([x0 + r * Math.cos(t), y, z0 + r * Math.sin(t)]) } return face(P, col, mat, Object.assign({ n: [0, 1, 0] }, o || {})) }

// a lofted plate along a span (wing, tailplane, winglet): stations [{x, yLE, yTE, z, t}] (x = |span position| × side), chord profile
const CH = [0, .03, .12, .3, .55, .8, 1], TOP = [0, .3, .44, .5, .42, .27, .05], BOT = [0, .26, .36, .38, .3, .17, .03];
function buildPlate(st, col, o) {
  o = o || {}; const faces = [];
  const pt = (s, i, up) => { const y = lerp(s.yLE, s.yTE, CH[i]); return [s.x, y, s.z + (up ? TOP[i] : -BOT[i]) * s.t] };
  for (let j = 0; j + 1 < st.length; j++) {
    const A = st[j], B = st[j + 1];
    for (let i = 0; i + 1 < CH.length; i++) {
      faces.push(orient(face([pt(A, i, 1), pt(B, i, 1), pt(B, i + 1, 1), pt(A, i + 1, 1)], col, o.mat || 'paint'), [0, i === 0 ? .5 : 0, 1]));
      faces.push(orient(face([pt(A, i + 1, 0), pt(B, i + 1, 0), pt(B, i, 0), pt(A, i, 0)], sh(col, -.12), o.mat || 'paint'), [0, i === 0 ? .5 : 0, -1]));
    }
  }
  // the ends (the root is inside the fuselage; the tip cap)
  const cap = s => { const U = [], D = []; for (let i = 0; i < CH.length; i++) { U.push(pt(s, i, 1)); D.push(pt(s, i, 0)) } return U.concat(D.reverse()) };
  faces.push(face(cap(st[st.length - 1]), sh(col, -.06), 'paint', { both: false }));
  return faces;
}
// the same plate standing up (fin): stations [{z, yLE, yTE, t}] at x = 0
function buildFin(st, col) {
  const faces = [];
  const pt = (s, i, side) => [side * (side > 0 ? TOP[i] : BOT[i]) * s.t * (BOT[i] > 0 || TOP[i] > 0 ? 1 : 1), lerp(s.yLE, s.yTE, CH[i]), s.z];
  const half = (s, i, side) => [side * .5 * s.t * (i === 0 ? 0 : [0, .55, .82, .97, 1, .82, .2][i]), lerp(s.yLE, s.yTE, CH[i]), s.z];
  for (let j = 0; j + 1 < st.length; j++) {
    const A = st[j], B = st[j + 1];
    for (let i = 0; i + 1 < CH.length; i++) for (const sd of [1, -1]) {
      faces.push(orient(face([half(A, i, sd), half(A, i + 1, sd), half(B, i + 1, sd), half(B, i, sd)], col, 'paint'), [sd, i === 0 ? .3 : 0, 0]));
    }
  }
  const T = st[st.length - 1], U = [], D = []; for (let i = 0; i < CH.length; i++) { U.push(half(T, i, 1)); D.push(half(T, i, -1)) }
  faces.push(orient(face(U.concat(D.reverse()), sh(col, .06), 'paint'), [0, 0, 1]));
  void pt; return faces;
}
// an oriented box: the plan polygon (4 corners, any order around), z bottom / top per corner
function boxFaces(plan, zb, zt, cols, o) {
  o = o || {}; const faces = [], n = plan.length, Zb = i => Array.isArray(zb) ? zb[i] : zb, Zt = i => Array.isArray(zt) ? zt[i] : zt;
  // orientation: make the plan counter-clockwise in (x, y) with y south → use the signed area
  let ar = 0; for (let i = 0; i < n; i++) { const p = plan[i], q = plan[(i + 1) % n]; ar += p[0] * q[1] - q[0] * p[1] }
  const pl = ar > 0 ? plan : plan.slice().reverse(), zbb = ar > 0 ? i => Zb(i) : i => Zb(n - 1 - i), ztt = ar > 0 ? i => Zt(i) : i => Zt(n - 1 - i);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = pl[i], q = pl[j];
    faces.push(face([[p[0], p[1], zbb(i)], [q[0], q[1], zbb(j)], [q[0], q[1], ztt(j)], [p[0], p[1], ztt(i)]], cols.side || cols.top, o.mat || 'matte', { side: i })) }
  faces.push(face(pl.map((p, i) => [p[0], p[1], ztt(i)]), cols.top, o.mat || 'matte', { top: 1 }));
  return faces;
}
// a vertical cylinder: centre, radius, z0..z1 (the drum of the bridge, a column)
function vcyl(cx, cy, r, z0, z1, col, mat, N) {
  const faces = []; N = N || 24;
  for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 1) / N * TAU;
    faces.push(face([[cx + r * Math.cos(a), cy + r * Math.sin(a), z0], [cx + r * Math.cos(b), cy + r * Math.sin(b), z0], [cx + r * Math.cos(b), cy + r * Math.sin(b), z1], [cx + r * Math.cos(a), cy + r * Math.sin(a), z1]], col, mat, { g: [[Math.cos(a), Math.sin(a), 0], [Math.cos(b), Math.sin(b), 0]] })) }
  const T = []; for (let i = 0; i < N; i++) { const a = i / N * TAU; T.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z1]) }
  faces.push(face(T, sh(col, .05), mat, { n: [0, 0, 1] }));
  return faces;
}

// ======================================================================================================================================
// the aircraft: pieces in local metres (origin at the nose gear on the ground, nose to the south = +y)
// ======================================================================================================================================
// D‑281 (the owner 13:50, a standing rule: every detail where the 3D hullF and the real type's proportions put it, every direction
// from the one model in the one projection, no fix for one direction): the cockpit's windows as one fixed shape on the nose's surface — every view comes from the one hullF in the one projection (x, y − K·z), only what faces the camera drawn.
//  * the sill: one straight line along the cockpit at the height zs over the axis (a small fall aft, sl, allowed);
//  * the stations along the hullF (metres from the nose tip): the windscreen from the centre post (where the crown reaches the sill)
//    up to aw on the crown; the pillars [bottom, top] between the windscreen and the opening window, between it and the rear one,
//    and the rear one's end — every pillar leans aft;
//  * the upper edge of every side window just under the roof line of its station (m below the crown in the profile; the rear one
//    m3); the windscreen's from the crown at aw down to the first pillar's top;
//  * per type (NOSE[id].cab) or, for the other types, in fuselage radii from the crown's crossing of the sill.
function cabOf(t, NR, F) {
  // the owner 14:39 (3): the row lower (h ×0.8) and its wrap to the sides shorter (ls ×0.75, lr ×0.7) — the NOSE tables.
  // D‑281 (option 1, the coordinator 14:15 for the owner; agent 3 14:10): one low row (~11 % of the nose's width) on the surface — no
  // cut, the outline smooth: the sill zs one height for the windscreen and the side windows; the windscreen's two panes from the centre
  // post to a corner only vd aft of it (a very shallow V), up to zs + h on the steep part of the crown; then on each side a short
  // opening window and a shorter rear one (ls, lr), their pillars leaning aft (lean); the rear one lower (80 %)
  const R = F.R, C = NR && NR.cab ? NR.cab : {};
  return { zs: C.zs != null ? C.zs : .62 * R, h: C.h != null ? C.h : .22 * R, vd: C.vd != null ? C.vd : .075 * R, lean: C.lean != null ? C.lean : .1 * R, ls: C.ls != null ? C.ls : .28 * R, lr: C.lr != null ? C.lr : .2 * R, sb: C.sb != null ? C.sb : .4, n: C.n || 2, pil: C.pil };
}
function cockpit3D(F, yN, t, NR, decor) {
  const R = F.R, zc = F.zc, C = cabOf(t, NR, F), sc = NR && NR.cab ? 1 : R / 2, post = .022 * sc, pil = C.pil || .028 * sc, pad = .02 * sc;   // the owner 14:39 (2): thin frame and posts (a light aircraft's pillars: cab.pil)
  const crown = a => { const r = F(a); return r.zm + r.rv + r.hump - zc };
  const cross = z => { let a = 0; while (a < F.L * .5 && crown(a) < z) a += .05; let lo = Math.max(0, a - .05), hi = a; for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (crown(m) < z) lo = m; else hi = m } return hi };
  const aC = cross(C.zs), aT = cross(C.zs + C.h), zS = C.zs, zH = C.zs + C.h;
  // the stations: the windscreen's corner, then n side windows (the first ls long, the others lr) — the airliners 2, a light aircraft's cabin more
  const PB = []; { let b = aC + C.vd; PB.push([b, b + C.lean]); for (let k = 1; k <= C.n; k++) { b += k === 1 ? C.ls : C.lr; PB.push([b, b + C.lean * (1 + .15 * k)]) } }
  const b1 = PB[0][0], b2 = PB[1][0], b3 = PB[PB.length - 1][0], aw = aT;
  const zSill = () => zS;
  const thAt = (a, z) => { const r = F(a), Z = zc + z, zt = r.zm + r.rv + r.hump; if (Z >= zt) return Math.PI / 2; if (Z <= r.zm - r.rv) return -Math.PI / 2;
    const q = F.q ? F.q(a) : 1; let lo = -1, hi = 1; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2, zz = r.zm + r.rv * (m > 0 && q !== 1 ? Math.pow(m, q) : m) + (m > 0 ? r.hump * (F.hgW ? hgW(m) : hg(m)) : 0); if (zz < Z) lo = m; else hi = m } return Math.asin((lo + hi) / 2) };
  const pt = (a, z, sd, xMin) => { let th = thAt(a, z); if (xMin) { const r = F(a), tm = Math.acos(Math.min(1, xMin / Math.max(1e-3, r.rs))); th = Math.min(th, tm) } const T = sd > 0 ? th : Math.PI - th; return { p: fusP(F, yN, a, T), n: fusN(F, yN, a, T) } };
  // the side windows' lower edge: one horizontal line sb·h above the windscreen's (agent 3 14:30: cut level, on aft, not down); the rear one's top a little lower
  const pane = k => { const [p0, q0] = k === 0 ? [aC, aT] : PB[k - 1], [p1, q1] = PB[k], zb = k === 0 ? zS : zS + C.sb * C.h, zt = k === C.n ? zH - .12 * C.h : zH;
    return { B: u => [lerp(p0, p1, u), zb], T: u => [lerp(q0, q1, u), zt], k } };
  const GL = ['#2a4256', '#57748c', '#c4d9e8'], info = { panes: [], aRef: aC, bend: 0, cab: { aC, aw, PB, zs: C.zs, sl: 0, h: C.h } };
  for (const sd of [1, -1]) {
    const frame = [], glass = [], extra = [];
    for (let k = 0; k <= C.n; k++) {
      const P = pane(k), len = Math.hypot(P.B(1)[0] - P.B(0)[0], .5 * (P.T(1)[0] - P.T(0)[0])) || 1, n = k === 0 ? 8 : 5;
      for (const grow of [true, false]) {
        const du0 = grow ? 0 : (k === 0 ? 0 : pil / len), du1 = grow ? -.01 : pil / len, dwb = grow ? -pad : pil * .8, dwt = grow ? 0 : pil * .8 + pad, xMin = k === 0 && !grow ? post : 0;
        const at = (u, w) => { const B = P.B(u), T = P.T(u), hb = (T[1] - B[1]) || 1, wb = dwb / hb, wt = 1 - dwt / hb, W = lerp(wb, wt, w), a = lerp(B[0], T[0], W);
          if (grow && k === 0 && u <= 1e-9) { const p = fusP(F, yN, a, Math.PI / 2); return { p, n: fusN(F, yN, a, Math.PI / 2) } }   // the frame closes on the centre post
          return pt(a, lerp(B[1], T[1], W), sd, xMin) };
        const U = i => lerp(du0, 1 - du1, i / n), outl = [];
        const nm = at(.5, .5).n;
        for (let i = 0; i < n; i++) { const u0 = U(i), u1 = U(i + 1), um = (u0 + u1) / 2, Q = [at(u0, 0), at(um, 0), at(u1, 0), at(u1, 1), at(um, 1), at(u0, 1)], c = at(um, .5);
          let PP = Q.map(q => q.p); if (dot(faceN(PP), c.n) < 0) PP = PP.reverse();
          if (grow) frame.push(face(PP, '#28323b', 'matte', { n: c.n, noSeam: 1 }));
          else glass.push(face(PP, GL[1], 'glass', { g: [nm, nm], grad: GL, gax: [at(um, 0).p, at(um, 1).p], noSeam: 1 })) }
        if (!grow) { for (let i = 0; i <= n; i++) outl.push(at(U(i), 0)); for (let j = 1; j <= 4; j++) outl.push(at(U(n), j / 4)); for (let i = n; i >= 0; i--) outl.push(at(U(i), 1)); for (let j = 3; j >= 1; j--) outl.push(at(U(0), j / 4));
          info.panes.push({ sd, k, far: false, P: outl.map(q => q.p), N: outl.map(q => q.n), AZ: [P.B(0), P.B(1), P.T(1), P.T(0)] }) }
        if (!grow && k === 0) for (const f of [.3, .72]) { const A = at(f, .02), Bq = at(f - .08, .25); extra.push({ line: 1, P: [A.p, Bq.p], c: '#1b2229', w: .022 * sc, n: A.n }) }
        // the sky in the glass: a soft slanted streak across the pane (on its surface)
        if (!grow) { const S = [at(.16, .08), at(.34, .08), at(.56, .94), at(.38, .94)]; let SP = S.map(q => q.p.map((v, i) => v + q.n[i] * .004)); const cn = at(.36, .5).n; if (dot(faceN(SP), cn) < 0) SP = SP.reverse();
          extra.push(face(SP, '#ffffff', 'matte', { n: cn, a: .2, noSeam: 1 })) }
      }
    }
    decor.push(...frame, ...glass, ...extra);
  }
  return info;
}
function bandFor(m, h) {
  const I = m.info, dec = [], BD = cockpit3D(I.F, I.yN, I.t, NOSE[I.id], dec), hullF = m.pieces.find(p => p.kind === 'hull');
  const pieces = m.pieces.map(p => p !== hullF ? p : Object.assign({}, p, { decor: p.decor.slice(0, I.bandAt).concat(dec, p.decor.slice(I.bandAt)) }));
  return { pieces, info: Object.assign({}, I, { band: BD }) };
}
// the owner 16:46 (1): the model as drawn takes exactly the real length and span — the fin's and the T-tail's trailing edge past the tail
// cone and the winglets' cant outward used to add up to 3.6% (HC-01 2.5 m, NB-01 1.2 m of span); the first build of a type measures its plan
// box and the type is built from then on with L and WS scaled so that the box is L × WS (one factor per type: the row's fit [kL, kW], measured
// offline so that the game pays nothing; a row without it is measured on its first build and kept in FIT)
const FIT = {};
function fitOf(id, livKey, opt, t0) { const m = buildRaw(id, livKey, Object.assign({}, opt, { lod: 1 }), t0); let xa = 1e9, xb = -1e9, ya = 1e9, yb = -1e9;
  for (const p of m.pieces) { for (const f of p.faces || []) for (const q of f.P) { xa = Math.min(xa, q[0]); xb = Math.max(xb, q[0]); ya = Math.min(ya, q[1]); yb = Math.max(yb, q[1]) } }
  const kL = t0.L / Math.max(.1, yb - ya), kW = t0.WS / Math.max(.1, xb - xa);
  return FIT[id] = { kL: Math.abs(kL - 1) < .002 ? 1 : Math.min(1.05, kL), kW: Math.abs(kW - 1) < .002 ? 1 : Math.min(1.05, kW) } }
function build(id, livKey, opt) {
  opt = opt || {}; const t0 = TYPES[id]; if (!t0) throw new Error('A34: unknown type ' + id); t0.id = id;
  const f = opt.raw ? { kL: 1, kW: 1 } : t0.fit ? { kL: t0.fit[0], kW: t0.fit[1] } : FIT[id] || fitOf(id, livKey, opt, t0);   // t0.fit: measured once (dev/fleet_dims.js checks it)
  return buildRaw(id, livKey, opt, f.kL === 1 && f.kW === 1 ? t0 : Object.assign({}, t0, { L: t0.L * f.kL, WS: t0.WS * f.kW, Lr: t0.L, WSr: t0.WS })) }
function buildRaw(id, livKey, opt, t) {
  opt = opt || {};
  const lv = livKey && typeof livKey === 'object' ? livKey : LIV[livKey || t.liv], L = t.L, R = t.fw / 2, HS = t.WS / 2, yN = .17 * L, yC = -.33 * L, x0 = .06 * L, TF = t.boom ? Object.assign({}, t, { L: t.L * t.boom.pod }) : t, F = fusShape(TF), LF = liveryFns(TF, lv, F), NRV = opt.lod ? 24 : 44;
  const ofU = u => yC + u * L;   // game frame u (fraction of L from the centre, + forward) → local y
  const L3 = lv && lv.rf && typeof TC_LIV3 !== 'undefined' && TC_LIV3.on && TC_LIV3.full ? TC_LIV3 : null;   // brandin2 24.11 (D‑710): העטיפה המלאה של המעצב
  const pieces = [];
  const piece = (kind, faces, extra) => { const p = Object.assign({ kind, faces, decor: [] }, extra || {}); pieces.push(p); return p };
  const topAt = a => { const r = F(a); return r.zm + r.rv + r.hump };
  // ---- the hullF ----
  const hullF = buildFuselage(TF, lv, yN, F, LF, opt);
  const decor = [];
  // the cockpit's windows (D‑281): one low row fixed on the nose — cockpit3D() below
  const bandAt = decor.length, BD = opt.noBand ? null : cockpit3D(F, yN, t, NOSE[id], decor);   // p390: noBand — the game adds the band of each direction (bandFor)
  // the nose's gloss (R‑14 (2)): a soft highlight along the upper curve of the nose
  { const nl = F.nl, a0 = .12 * nl, a1 = Math.min(F.aC * .55, 1.1 * nl), P = [];
    for (let i = 0; i <= 8; i++) P.push(fusP(F, yN, lerp(a0, a1, i / 8), 101 * D2R)); for (let i = 8; i >= 0; i--) P.push(fusP(F, yN, lerp(a0, a1, i / 8), 118 * D2R));
    decor.push(face(P.map(p => [p[0], p[1], p[2] + .01]), '#ffffff', 'matte', { n: [0, 0, 1], a: .16, noSeam: 1 })) }
  // the front door, the bridge's (R‑14 (3)): the port side's first door — a panel, its outline, its window
  { const NR = NOSE[id], a = NR ? NR.door : (t.doors && t.doors[0] || .2) * L, P = [], W = [];
    for (const d of [4, 14, 24, 34]) P.push(fusP(F, yN, a - .5, d * D2R)); for (const d of [34, 24, 14, 4]) P.push(fusP(F, yN, a + .5, d * D2R));
    decor.push(face(P.map(p => [p[0], p[1], p[2] + .01]), '#000000', 'matte', { n: fusN(F, yN, a, 19 * D2R), a: .07, noSeam: 1 }));
    decor.push({ line: 1, P: P.concat([P[0]]).map(p => [p[0], p[1], p[2] + .015]), c: 'rgba(20,30,40,.75)', w: .07 });
    for (const [d, da] of [[24, -.18], [24, .18], [30, .18], [30, -.18]]) W.push(fusP(F, yN, a + da, d * D2R));
    decor.push(face(W.map(p => [p[0], p[1], p[2] + .02]), '#22384e', 'glass', { n: fusN(F, yN, a, 27 * D2R) })) }
  // the radome's seam (D‑278): a thin line round the nose cone, ahead of the windscreen
  { const P = []; for (let d = 8; d <= 172; d += 8) P.push(fusP(F, yN, .40 * F.nl - .05 * F.nl * Math.abs(Math.cos(d * D2R)), d * D2R).map((v, i) => i === 2 ? v + .015 : v)); decor.push({ line: 1, P, c: 'rgba(40,52,64,.24)', w: .03 }) }
  // the passenger windows (both sides, just above the widest line) and the doors (outlines)
  if (t.cargo) { const a = (t.cargoAt || .16) * L, P = []; for (const d of [8, 40, 62]) P.push(fusP(F, yN, a - 1.8, d * D2R)); for (const d of [62, 40, 8]) P.push(fusP(F, yN, a + 1.8, d * D2R)); decor.push({ line: 1, P: P.concat([P[0]]), c: 'rgba(28,38,50,.65)', w: .08 }) }   // p390: the cargo door
  if (t.win) { const [w0, w1, n, skip] = t.win, ww = Math.min(.3, (w1 - w0) * L / n * .5);
    for (let i = 0; i < n; i++) { const u = w0 + (w1 - w0) * i / (n - 1); if (skip.some(([p, q]) => u > p && u < q)) continue; const a = u * L;
      for (const [d0, d1] of [[17, 26], [154, 163]]) decor.push(face([fusP(F, yN, a - ww / 2, d0 * D2R), fusP(F, yN, a + ww / 2, d0 * D2R), fusP(F, yN, a + ww / 2, d1 * D2R), fusP(F, yN, a - ww / 2, d1 * D2R)], '#22384e', 'glass', { n: fusN(F, yN, a, (d0 + d1) / 2 * D2R) })) } }
  // the owner 14:46 (1): the upper deck's windows (the 747) — a row on both sides along the hump, the passenger windows' size and pitch,
  // from a little aft of the cockpit's side windows to before the hump falls; each on the hump's side wall, its centre 1.1 m under the
  // hump's top (the upper cabin), found on the section of its station — the model's own surface (D‑281)
  if (t.hump && t.win && BD) { const [w0, w1, n] = t.win, pitch = (w1 - w0) * L / (n - 1), ww = Math.min(.3, pitch * .5), hh = .47;
    let aE = BD.cab.PB[2][0]; while (aE < L * .5 && F(aE).hump < .97 * t.hump) aE += .05; while (aE < L * .5 && F(aE).hump >= .97 * t.hump) aE += .05;   // where the hump begins to fall
    const a0 = BD.cab.PB[2][0] + 1.0, a1 = aE - .7, nU = Math.max(0, Math.floor((a1 - a0) / pitch) + 1);
    const thAt = (a, z) => { let lo = 0, hi = Math.PI / 2; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (fusP(F, yN, a, m)[2] < z) lo = m; else hi = m } return (lo + hi) / 2 };
    for (let i = 0; i < nU; i++) { const a = a0 + i * pitch, zt = topAt(a), tc = thAt(a, zt - 1.1), d = Math.hypot(...sub(fusP(F, yN, a, tc + .01), fusP(F, yN, a, tc))) / .01, dt = hh / 2 / Math.max(.2, d);
      for (const sd of [1, -1]) { const th = v => sd > 0 ? v : Math.PI - v, Q = [fusP(F, yN, a - ww / 2, th(tc - dt)), fusP(F, yN, a + ww / 2, th(tc - dt)), fusP(F, yN, a + ww / 2, th(tc + dt)), fusP(F, yN, a - ww / 2, th(tc + dt))];
        const nn = fusN(F, yN, a, th(tc)); let PP = Q.map(p => p.map((v, k) => v + nn[k] * .01)); if (dot(faceN(PP), nn) < 0) PP = PP.reverse();
        decor.push(face(PP, '#22384e', 'glass', { n: nn, noSeam: 1 })) } } }
  for (const [di, u] of (t.doors || []).entries()) { const a = u * L; for (const sd of [1, -1]) { if (di === 0 && sd > 0) continue; const P = [], th = d => (sd > 0 ? d : 180 - d) * D2R;
    for (const d of [3, 12, 22, 33]) P.push(fusP(F, yN, a - .55, th(d))); for (const d of [33, 22, 12, 3]) P.push(fusP(F, yN, a + .55, th(d)));
    decor.push({ line: 1, P, c: 'rgba(28,38,50,.7)', w: .07 }) } }
  // the titles on the crown and the model behind the cockpit (the game's mkBody), the airline's mark on the tail section
  const dark = lum(lv.b) < .45, nameCol = Math.abs(lum(lv.s) - lum(lv.b)) > .3 ? lv.s : Math.abs(lum(lv.t) - lum(lv.b)) > .3 ? lv.t : (dark ? '#f4f6f8' : '#1d2730');
  const aT = .37 * L, zT = topAt(aT);
  decor.push({ text: lv.n, at: [0, yN - aT, zT], size: R * .82, maxW: .34 * L, col: nameCol, halo: dark ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.55)' });
  decor.push({ text: t.mk, at: [-R * .55, yN - F.nl * 1.9, topAt(F.nl * 1.9) - .3], size: R * .3, maxW: F.nl * 1.4, col: dark ? '#f4f6f8' : '#1d2730', light: 1 });
  decor.push({ mark: lv.k, al: lv.n, at: [0, yN - (L - 1.35 * t.tl * L + .5 * t.tl * L), topAt(L - .8 * t.tl * L)], size: R * .75, col: lv.m });
  if (L3) L3.body34(decor, lv, t, F, yN, L, fusP, fusN, face);
  // the tri-jet's third engine at the fin root (the game: fan(-L*.35, 0, L*.17, hw*1.05))
  const extra = [];
  let finZ0 = topAt(.8 * L) - .25;
  if (t.tailEng) {
    const ec = ofU(-.35), n = .17 * L, r = t.fw * .26, z0 = topAt(.85 * L) + r * .55;
    const rings = [[ec + n / 2, r * .9], [ec + n / 2 - .25, r], [ec + n * .1, r * 1.04], [ec - n * .3, r * .95], [ec - n / 2, r * .7]];
    extra.push(...buildRevolve(0, z0, rings, lv.eng || lv.t, 'metal', 40));
    extra.push(disc(0, ec + n / 2 + .02, z0, r * .9, '#c9ced3', 'metal'), disc(0, ec + n / 2 + .04, z0, r * .74, '#16191c', 'matte'), disc(0, ec + n / 2 + .3, z0, r * .17, '#6f7880', 'metal'));
    finZ0 = z0 + r * .7;
  }
  // the fin (from u −.30 to −.50, the class height, swept ~35°); fin thickness × opt.finThick (the readability option)
  if (!t.boom) { const ttail = t.ttail, y0 = ofU(-.30), y1 = ofU(-.50), c0 = y0 - y1, span = t.H - finZ0, swp = Math.tan((ttail ? 30 : 36) * D2R), ct = c0 * (ttail ? .62 : .42), th = (opt.finThick || 1) * .115;
    const st = [0, .5, 1].map(f => { const z = finZ0 + span * f, yLE = y0 - span * f * swp, c = lerp(c0, ct, f); return { z, yLE, yTE: yLE - c, t: c * th } });
    extra.push(...buildFin(st, L3 ? L3.finBase(lv) : lv.t)); if (L3) decor.push(...L3.fin34(lv, st, CH, face));
    const T = st[2]; decor.push({ line: 1, P: [[0, lerp(st[0].yLE, st[0].yTE, .68), st[0].z + .3], [0, lerp(T.yLE, T.yTE, .68), T.z - .1]], c: 'rgba(0,0,0,.3)', w: .08, late: 1 });
    // the T-tail (the turboprop): the tailplane on top of the fin
    if (ttail) { const zt = t.H - .15, rc = .07 * L, tcc = .04 * L, sw = .05 * L, hs = HS * t.hs, yl = T.yLE + .4;
      for (const sd of [1, -1]) extra.push(...buildPlate([{ x: sd * .1, yLE: yl, yTE: yl - rc, z: zt, t: .16 }, { x: sd * hs, yLE: yl - sw, yTE: yl - sw - tcc, z: zt + .1, t: .08 }], lv.t)) }
  }
  // the high wing's centre box (over the fuselage) belongs to the hullF
  let wingSt = null;
  const yRLE = ofU(t.wingU != null ? t.wingU : .06), yRTE = yRLE - t.wc, yTLE = yRLE - t.sw, yTTE = yTLE - t.tc, yr = .41 * t.fw;
  const wingLE = x => lerp(yRLE, yTLE, (x - yr) / (HS - yr)), wingTE = x => x <= yr + (HS - yr) * t.kink ? yRTE : lerp(yRTE, yTTE, ((x - yr) / (HS - yr) - t.kink) / (1 - t.kink));
  const wingZ = x => (t.high ? t.zb + t.fw + .25 : t.wz) + Math.max(0, x - R) * Math.tan(t.dih * D2R);
  const wingT = x => lerp(t.wt[0], t.wt[1], cl((x - R) / (HS - R), 0, 1));
  const wingCol = L3 ? L3.wingBase(lv) : lv.w === 'allover' ? sh(lv.b, -.04) : '#dfe3e7';
  // (the small types: drawn after the cabin's windows — the wing lies on the roof, over the windows' upper edge)
  if (t.high) { const s0 = { x: -R, yLE: wingLE(R), yTE: wingTE(R), z: wingZ(R), t: wingT(R) }, s1 = Object.assign({}, s0, { x: R }), B = buildPlate([s0, s1], wingCol);
    if (NOSE[id] && NOSE[id].cab && t.L < 20) decor.push(...B.map(f => Object.assign(f, { late: 1 }))); else extra.push(...B) }
  piece('hull', hullF.concat(extra), { decor });
  // ---- the wings (each side a piece), with the trailing-edge kink, the dihedral and the winglet ----
  for (const sd of [1, -1]) {
    const xs = (t.high ? [R, R + (HS - R) * .5, HS] : [R * .72, yr + (HS - yr) * t.kink, HS]).map(x => Math.max(x, 0));
    const st = xs.map(x => ({ x: sd * x, yLE: wingLE(x), yTE: wingTE(x), z: wingZ(x), t: wingT(x) }));
    const f = buildPlate(st, wingCol), dec = [];
    // the flaps, the aileron, the slats (lines on the upper surface)
    const onTop = (x, c) => { const y = lerp(wingLE(x), wingTE(x), c), i = c < .3 ? 2 : c < .55 ? 3 : c < .8 ? 4 : 5; return [sd * x, y, wingZ(x) + TOP[i] * wingT(x) + .02] };
    const xa = xs[0] + .3, xk = xs[1], xt = HS - .4;
    dec.push({ line: 1, P: [onTop(xa, .74), onTop(xk, .72), onTop(xt, .7)], c: 'rgba(30,40,50,.38)', w: .06 });
    for (const x of [xa + (xk - xa) * .5, xk, xk + (xt - xk) * .45, xk + (xt - xk) * .72]) dec.push({ line: 1, P: [onTop(x, .72), onTop(x, .98)], c: 'rgba(30,40,50,.3)', w: .05 });
    if (!t.high) dec.push({ line: 1, P: [onTop(xa + 1, .12), onTop(xt - .5, .12)], c: 'rgba(30,40,50,.26)', w: .05, dash: [.9, .6] });
    if (L3) L3.wing34(dec, lv, onTop, xs[0], HS, sd, face, 0);
    if (t.winglet) { const xT = HS, yl = wingLE(HS) - t.tc * .1, zt = wingZ(HS), h = t.winglet, cant = Math.tan(14 * D2R), c0 = t.tc * .85, c1 = t.tc * .38, swp = h * .7;
      const P0 = [sd * xT, yl, zt], P1 = [sd * (xT + h * cant), yl - swp, zt + h], P2 = [sd * (xT + h * cant), yl - swp - c1, zt + h], P3 = [sd * xT, yl - c0, zt];
      const off = v => [v[0] - sd * .07, v[1], v[2]], off2 = v => [v[0] + sd * .07, v[1], v[2]];
      f.push(orient(face([P0, P1, P2, P3].map(off), lv.t, 'paint'), [-sd, 0, .25]), orient(face([P0, P1, P2, P3].map(off2), sh(lv.t, -.1), 'paint'), [sd, 0, -.25]));
      f.push(orient(face([off(P0), off2(P0), off2(P1), off(P1)], sh(lv.t, .1), 'paint'), [0, 1, .3])) }
    if (t.strut) { const xs2 = HS * .52; dec.push({ line: 1, P: [[sd * R * .95, wingLE(R) - t.wc * .5, t.zb + .35], [sd * xs2, lerp(wingLE(xs2), wingTE(xs2), .3), wingZ(xs2) - wingT(xs2) * .4]], c: '#8a9198', w: .07 }) }   // p390
    wingSt = st;
    piece('wing', f, { decor: dec, side: sd });
  }
  // ---- the engines: turbofans under the wing (pylons), or turboprop nacelles with the propeller ----
  if (t.eng) for (const f0 of t.eng) for (const sd of [1, -1]) {
    const x = f0 * HS, n = t.fw * t.elen, r = t.ed / 2, yc = (x0 - t.sw * f0 + t.fw * .45) + yC, zw = wingZ(x) - wingT(x) * .3, z0 = zw - r * .62;
    const rings = [[yc + n / 2, r * .86, '#d4d8dc'], [yc + n / 2 - .12, r * .97], [yc + n / 2 - .45, r], [yc + n * .05, r * .99], [yc - n * .32, r * .88], [yc - n * .44, r * .74, '#8a9198'], [yc - n / 2, r * .66, '#8a9198']];
    if (L3) L3.engRings(rings, lv, yc, n);
    const fc = buildRevolve(sd * x, z0, rings, lv.eng || sh(lv.b, -.03), 'metal', NRV);
    // the pylon (a thin wall to the wing) and the core cone behind
    fc.unshift(...boxFaces([[sd * x - .18, yc + n * .1], [sd * x + .18, yc + n * .1], [sd * x + .18, yc - n * .75], [sd * x - .18, yc - n * .75]], z0 + r * .6, zw + .05, { top: sh(lv.eng || lv.b, -.15), side: sh(lv.eng || lv.b, -.2) }, { mat: 'paint' }));
    fc.unshift(...buildRevolve(sd * x, z0, [[yc - n / 2 + .05, r * .5, '#5c636a'], [yc - n / 2 - n * .2, r * .12]], '#5c636a', 'metal', 24));
    fc.push(disc(sd * x, yc + n / 2 + .01, z0, r * .86, '#c9ced3', 'metal'), disc(sd * x, yc + n / 2 + .03, z0, r * .72, '#16191c', 'matte'), disc(sd * x, yc + n / 2 + .25, z0, r * .16, '#7a838b', 'metal', { spin: 1 }));
    piece('engine', fc, { side: sd, decor: L3 ? L3.eng34(lv, sd * x, z0, yc, n, r, sd) : [] });
  }
  if (t.prop) for (const f0 of t.prop) for (const sd of [1, -1]) {
    const x = f0 * HS, zw = wingZ(x), r = t.pn || .62, z0 = zw - (t.pn ? t.pn * .4 : .3), sc = (t.pn || .62) / .62, yF = t.pusher ? wingLE(x) + .3 * sc : wingLE(x) + 2.3 * sc, yB = t.pusher ? wingTE(x) - 1.4 * sc : wingTE(x) - 1.6 * sc;
    const rings = [[yF, r * .55], [yF - .4, r * .9], [yF - 1.2, r], [yB + 1.2, r * .95], [yB, r * .45]];
    const fc = buildRevolve(sd * x, z0, rings, lv.b, 'paint', 32);
    // the propeller: six blades in the disc (parked), the spinner
    const pr = t.pr || 1.96, yP = t.pusher ? yB - .3 * sc : yF + .35 * sc, dn = t.pusher ? -1 : 1;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + .3, b = a + .1, c0 = .3;
      fc.push(face([[sd * x + c0 * Math.cos(a - .25), yP, z0 + c0 * Math.sin(a - .25)], [sd * x + pr * Math.cos(a), yP, z0 + pr * Math.sin(a)], [sd * x + pr * Math.cos(b), yP, z0 + pr * Math.sin(b)], [sd * x + c0 * Math.cos(b + .25), yP, z0 + c0 * Math.sin(b + .25)]], '#2a2e33', 'metal', { n: [0, 1, 0], both: true })) }
    fc.push(...buildRevolve(sd * x, z0, [[yP + dn * .7 * sc, .02], [yP + dn * .45 * sc, .2 * sc], [yP, .32 * sc]], lv.b, 'paint', 20));
    piece('engine', fc, { side: sd });
  }
  // ---- p390 · the odd ones: rear-mounted jets, the nose propeller, the tandem push-pull pair, the canard, wing floats, the strut, the
  // twin booms (their fins and the tailplane between them) ----
  const zcB = t.zb + R;
  if (t.reng) for (const sd of [1, -1]) { const e = t.reng, r = e.ed / 2, n = e.elen, yc = yN - e.at * L, x = sd * (R + r + .18), z0 = zcB + .25 * R;
    const fc = buildRevolve(x, z0, [[yc + n / 2, r * .86, '#d4d8dc'], [yc + n / 2 - .12, r * .98], [yc + n * .1, r], [yc - n * .3, r * .9], [yc - n / 2, r * .7, '#8a9198']], lv.eng || sh(lv.b, -.03), 'metal', NRV);
    fc.unshift(...boxFaces([[sd * R * .7, yc + .3], [x, yc + .3], [x, yc - .6], [sd * R * .7, yc - .6]], z0 - .12, z0 + .12, { top: sh(lv.b, -.08), side: sh(lv.b, -.16) }, { mat: 'paint' }));
    fc.push(disc(x, yc + n / 2 + .01, z0, r * .86, '#c9ced3', 'metal'), disc(x, yc + n / 2 + .03, z0, r * .7, '#16191c', 'matte'));
    piece('engine', fc, { side: sd }) }
  if (t.nprop) { const r0 = F(0.02), z0 = r0.zm, yP = yN + .12, pr = t.nprop.r, fc = [];
    fc.push(...buildRevolve(0, z0, [[yP + .42, .02], [yP + .22, .15], [yP, .22]], '#d8dce0', 'metal', 20));
    for (const a of [.4, .4 + Math.PI]) fc.push(face([[.06 * Math.cos(a - 1.4), yP + .05, z0 + .06 * Math.sin(a - 1.4)], [pr * Math.cos(a), yP + .05, z0 + pr * Math.sin(a)], [pr * Math.cos(a + .12), yP + .05, z0 + pr * Math.sin(a + .12)], [.06 * Math.cos(a + 1.6), yP + .05, z0 + .06 * Math.sin(a + 1.6)]], '#2a2e33', 'metal', { n: [0, 1, 0], both: true }));
    extra.push(...fc) }
  if (t.tandem) { const yl = wingLE(R), yt = wingTE(R), zw = wingZ(0) + wingT(0) * .5, z0 = zw + 1.0, r = .42, pr = t.tandem.r, yF = yl + .9, yB = yt - .9, fc = [];
    fc.push(...boxFaces([[-.12, yl - .4], [.12, yl - .4], [.12, yt + .4], [-.12, yt + .4]], zw, z0 - r * .6, { top: sh(lv.b, -.1), side: sh(lv.b, -.2) }, { mat: 'paint' }));
    fc.push(...buildRevolve(0, z0, [[yF, r * .5], [yF - .3, r * .9], [(yF + yB) / 2, r], [yB + .3, r * .9], [yB, r * .5]], lv.b, 'paint', 24));
    for (const [yP, dn] of [[yF + .1, 1], [yB - .1, -1]]) { for (const a of [0, 2.09, 4.19]) fc.push(face([[.05 * Math.cos(a - 1.4), yP, z0 + .05 * Math.sin(a - 1.4)], [pr * Math.cos(a), yP, z0 + pr * Math.sin(a)], [pr * Math.cos(a + .12), yP, z0 + pr * Math.sin(a + .12)], [.05 * Math.cos(a + 1.6), yP, z0 + .05 * Math.sin(a + 1.6)]], '#2a2e33', 'metal', { n: [0, dn, 0], both: true }));
      fc.push(...buildRevolve(0, z0, [[yP + dn * .4, .02], [yP + dn * .2, .14], [yP, .2]], lv.b, 'paint', 16)) }
    piece('engine', fc, { side: 0 }) }
  if (t.cpush) { const c = t.cpush, yP = yN - c.at * L, z0 = F.zc + c.z, pr = c.r, fc = [];
    fc.push(...buildRevolve(0, z0, [[yP + 1.25, .06], [yP + 1.0, .3], [yP + .45, .33], [yP + .12, .2], [yP + .02, .09]], lv.b, 'paint', 20));
    for (const a of [0, 2.09, 4.19]) fc.push(face([[.05 * Math.cos(a - 1.4), yP, z0 + .05 * Math.sin(a - 1.4)], [pr * Math.cos(a), yP, z0 + pr * Math.sin(a)], [pr * Math.cos(a + .1), yP, z0 + pr * Math.sin(a + .1)], [.05 * Math.cos(a + 1.6), yP, z0 + .05 * Math.sin(a + 1.6)]], '#2a2e33', 'metal', { n: [0, -1, 0], both: true }));
    piece('engine', fc, { side: 0 }) }
  if (t.seawing) { const c = t.seawing, yl = yN - c.at * L, z = F.zc + c.z; for (const sd of [1, -1])
    piece('stab', buildPlate([{ x: sd * R * .85, yLE: yl, yTE: yl - c.chord, z, t: .22 }, { x: sd * (R + c.span), yLE: yl - .35, yTE: yl - c.chord * .8, z: z + .12, t: .1 }], lv.w === 'allover' ? sh(lv.b, -.06) : sh(lv.b, -.03)), { side: sd }) }
  if (t.canard) { const c = t.canard, yl = ofU(c.u), z = zcB - .15 * R; for (const sd of [1, -1])
    piece('stab', buildPlate([{ x: sd * R * .8, yLE: yl, yTE: yl - c.chord, z, t: c.chord * .1 }, { x: sd * (R + c.span), yLE: yl - .25, yTE: yl - .25 - c.chord * .6, z: z + .05, t: c.chord * .07 }], lv.w === 'allover' ? sh(lv.b, -.06) : '#e3e6e9'), { side: sd }) }
  if (t.floats) for (const sd of [1, -1]) { const x = sd * HS * .82, zw = wingZ(Math.abs(x)) - wingT(Math.abs(x)) * .3, z0 = zw - .95, yc = (wingLE(Math.abs(x)) + wingTE(Math.abs(x))) / 2;
    const fc = buildRevolve(x, z0, [[yc + .8, .05], [yc + .55, .2], [yc, .24], [yc - .7, .12]], sh(lv.b, -.04), 'paint', 16);
    fc.unshift(...boxFaces([[x - .04, yc + .2], [x + .04, yc + .2], [x + .04, yc - .2], [x - .04, yc - .2]], z0 + .15, zw, { top: '#6c737a', side: '#5a6067' }, { mat: 'metal' }));
    piece('engine', fc, { side: sd }) }
  if (t.boom) { const xb = t.boom.x * HS, yW = wingTE(xb), yT = yN - L, r0 = .32, z0 = wingZ(xb) - .25, hs = xb + .6;
    for (const sd of [1, -1]) { const fc = buildRevolve(sd * xb, z0, [[yW + 1.2, r0 * .9], [yW, r0], [yT + 2.2, r0 * .75], [yT, r0 * .5]], lv.b, 'paint', 16);
      const y0 = yT + 2.2, y1 = yT + .2, st = [0, 1].map(f => { const z = z0 + r0 + (t.H - z0 - r0) * f, yLE = y0 - f * 1.0, c = lerp(y0 - y1, (y0 - y1) * .6, f); return { z, yLE, yTE: yLE - c, t: c * .12 } });
      fc.push(...buildFin(st, lv.t).map(f => Object.assign(f, { P: f.P.map(q => [q[0] + sd * xb, q[1], q[2]]) })));
      piece('hull2', fc, { side: sd }) }
    const zt = t.H - .2, yl = yT + 1.9; piece('stab', buildPlate([{ x: -hs, yLE: yl, yTE: yl - 1.3, z: zt, t: .12 }, { x: hs, yLE: yl, yTE: yl - 1.3, z: zt, t: .12 }], lv.t), { side: 0 }) }
  // ---- the low tailplanes ----
  if (!t.ttail && !t.boom) for (const sd of [1, -1]) {
    const yl = ofU(-.36), rc = .1 * L, tcc = .045 * L, sw = .07 * L, hs = HS * t.hs, a = yN - yl, r = F(a), z = r.zm + r.rv * .15, x0s = Math.max(.2, r.rs * .55);
    const st = [{ x: sd * x0s, yLE: yl, yTE: yl - rc, z, t: rc * .11 }, { x: sd * hs, yLE: yl - sw, yTE: yl - sw - tcc, z: z + (hs - x0s) * Math.tan(6 * D2R), t: tcc * .09 }];
    piece('stab', buildPlate(st, L3 ? L3.stabBase(lv) : lv.w === 'allover' ? sh(lv.b, -.06) : '#e3e6e9'), { side: sd, decor: L3 ? L3.stab34(lv, st, CH, TOP, face) : [] });
  }
  // ---- the gear: tyres (dark discs seen edge-on), legs, bogies ----
  const tyre = (x, y, r, w) => ({ tyre: 1, x, y, r, w });
  const gearPiece = (list, legs) => piece('gear', [], { tyres: list, legs });
  { const [tr, tw] = t.gear.tire, ymg = yC + x0 - t.wc * .55;
    for (const [gx, nAx] of t.gear.main) for (const sd of [1, -1]) {
      const T = [], X = sd * gx; for (let i = 0; i < nAx; i++) { const y = ymg + (nAx > 1 ? (i - (nAx - 1) / 2) * tr * 2.3 : 0); for (const dx of [-.42, .42]) T.push(tyre(X + dx * (tr * 1.25), y, tr, tw)) }
      const top = t.high ? t.zb + .6 : Math.min(wingZ(gx) - .2, t.zb + 1.4);
      gearPiece(T, [{ x: X, y: ymg, z0: tr * .9, z1: top, r: .17 }]);
    }
    if (t.gear.centre) { const T = [], y0 = ymg - 1.2; for (let i = 0; i < t.gear.centre; i++) for (const dx of [-.5, .5]) T.push(tyre(dx, y0 + (i - .5) * tr * 2.3, tr, tw)); gearPiece(T, [{ x: 0, y: y0, z0: tr, z1: t.zb + .3, r: .16 }]) }
    const nr = tr * .72; gearPiece([tyre(-.32, 0, nr, tw * .9), tyre(.32, 0, nr, tw * .9)], [{ x: 0, y: 0, z0: nr, z1: t.zb + .2, r: .1 }]);
    if (t.gear.sponson) for (const sd of [1, -1]) { const f = boxFaces([[sd * R * .7, ymg + 1.8], [sd * (R + .55), ymg + 1.5], [sd * (R + .55), ymg - 1.9], [sd * R * .7, ymg - 2.2]], t.zb + .1, t.zb + 1.2, { top: sh(lv.b, -.06), side: sh(lv.b, -.12) }, { mat: 'paint' }); piece('hull2', f) }
  }
  // the piece's bounding values (local metres): yMax (the south edge), zMin (the lowest point), x range; the sort key comes from them
  for (const p of pieces) bounds(p);
  const info = { id, t, lv, L, R, HS, yN, yC, yTail: yN - L, wingLE, wingTE, wingZ, wingT, finTop: t.H, F, x0, band: BD, bandAt };
  return { pieces, info };
}
function bounds(p) { let yM = -1e9, zm = 1e9, xa = 1e9, xb = -1e9;
  const acc = q => { yM = Math.max(yM, q[1]); zm = Math.min(zm, q[2]); xa = Math.min(xa, q[0]); xb = Math.max(xb, q[0]) };
  for (const f of p.faces || []) for (const q of f.P) acc(q);
  if (p.tyres) for (const r of p.tyres) { acc([r.x - r.w / 2, r.y + r.r, 0]); acc([r.x + r.w / 2, r.y - r.r, 0]) }
  p.yMax = yM; p.zMin = Math.max(0, zm); p.x0 = xa; p.x1 = xb; return p }

// ======================================================================================================================================
// התוספות של טורבו סיטי 3D (סבב 1): הבחירה, והמרה לרשת משולשים
/** המטוסים לתפאורה */
export const PLANE_PICK = [
  { id: 'AC-NB-01', liv: 'aurelia', he: 'צר־פיוזלז׳ (כמו A320)', role: 'ממריא ונוחת במסלול הקבוע; חונה בטרמינל' },
  { id: 'AC-MW-01', liv: 'sunbeak', he: 'רחב־פיוזלז׳ (כמו 787‑9)', role: 'חונה בטרמינל; נחיתה פעם בכמה דקות' },
  { id: 'AC-TP-01', liv: 'skyline', he: 'טורבו־פרופ אזורי (כמו ATR 72)', role: 'טיסה נמוכה מעל המפרץ אל האי (מדחפים מסתובבים)' }
];
const hexOk = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const rgbOf = c => { const n = parseInt(c.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255] };
/** planeMesh(id, liv, opt) → { position: Float32Array, color: Float32Array, groups:{kind→[start,count]}, tyres, legs, info }
    כל פאה (מצולע קמור) — מניפת משולשים; הצבע לכל קודקוד (sRGB 0..1). הפרטים (decor: חלונות, דלתות, ברק) נכנסים אם אינם שקופים (a ≥ 0.5),
    מורמים 1–2 ס״מ כבר במקור. בצד three.js: BufferGeometry + computeVertexNormals(), ‏MeshStandardMaterial({vertexColors:true, side:DoubleSide}).
    הצמיגים והרגליים — רשימות נפרדות (tyres: {x,y,r,w}, ‏legs: {x,y,z0,z1,r}) במערכת של three.js. opt.lod — פחות פאות. */
export function planeMesh(id, liv, opt) {
  const m = build(id, liv, opt || {}), pos = [], col = [], groups = {}, conv = q => [-q[0], q[2], -q[1]];
  const push = (f, kind) => { if (!f || !f.P || f.P.length < 3 || f.line || !hexOk(f.c) || (f.a != null && f.a < .5)) return; const c = rgbOf(f.c), Q = f.P.map(conv);
    for (let i = 1; i + 1 < Q.length; i++) for (const q of [Q[0], Q[i + 1], Q[i]]) { pos.push(q[0], q[1], q[2]); col.push(c[0], c[1], c[2]) } };
  const tyres = [], legs = [];
  for (const p of m.pieces) { const s0 = pos.length / 3; for (const f of p.faces || []) push(f, p.kind); for (const d of p.decor || []) push(d, p.kind);
    const g = groups[p.kind] || (groups[p.kind] = []); g.push([s0, pos.length / 3 - s0]);
    for (const r of p.tyres || []) tyres.push({ x: -r.x, y: r.r, z: -r.y, r: r.r, w: r.w });
    for (const l of p.legs || []) legs.push({ x: -l.x, z: -l.y, y0: l.z0, y1: l.z1, r: l.r }) }
  // r4-stall-gc: wingY (פונקציה) חולקת הקשר עם הבנייה ומחזיקה את כל הפאות של הדגם לכל המשחק — אחרי ההמרה לרשת הן לא נחוצות
  m.pieces.length = 0;
  const I = m.info;
  return { position: new Float32Array(pos), color: new Float32Array(col), groups, tyres, legs,
    info: { id, L: I.L, span: I.HS * 2, height: I.finTop, noseZ: -I.yN, tailZ: -(I.yN - I.L), wingY: I.wingZ, type: TYPES[id] } };
}
export { TYPES, LIV, NOSE, tab, fusShape, fusP, fusN, liveryFns, face, faceN, buildFuselage, buildRevolve, buildPlate, buildFin, boxFaces, vcyl, cockpit3D, cabOf, build, buildRaw, bounds, lit, litC, sh, mixC };
