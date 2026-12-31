// מוסך טורבו גדל — החזיתות של המתחם והמטה: מגדל המשרדים (לובי אמיתי מאחורי הזכוכית, עמודת מדרגות עם השם, שלט גג), בניין המשרדים,
// אולם התצוגה, והקיר לרחוב של השירות המהיר. חלונות: סרטים עם חלוקה אנכית בלבד (K.RIBBON) — לעולם לא אנכי ורוחבי יחד.
import { col } from '../geo.js';
import { K } from '../materials.js';
import { wall, flatPoly } from '../buildings.js';
import { Y, ring, rooftop, ramp, entry } from './yard.js';
import * as art from './art.js';

const P0 = [K.PLAIN, 0, 3, 0], GL = [K.GLOW, 0, 3, 0], IN = [K.INDOOR, 0, 3, 0], LV = [K.LOUVER, 0, 3, 0];
const strip = (seed, fl, v = 2) => [K.RIBBON, seed, fl, v];
const at = (fr, u, v) => fr.p(u, v);
// קיר חלונות בין שתי נקודות מקומיות, מגובה h0 עד h1 מעל y0 (הקומות מיושרות ל-y0)
function win(k, fr, a, b, y0, h0, h1, c, par, bays) { wall(k.geo, at(fr, ...a), at(fr, ...b), y0 + h0, y0 + h1, h0, h1, bays, col(c), par); }
// לוח פנים מואר (רצפה / קיר / תקרה) — הצבע אפוי, אותו דבר ביום ובלילה
const inside = (k, fr, a, b, y0, y1, c) => k.face(at(fr, ...a), at(fr, ...b), y0, y1, c, IN);

// ---------- מגדל המשרדים (שלב 5) ----------
export function tower(k, fr, o) {
  const { U0, U1, V0, V1, FL, NF, y0, yb } = o, HH = NF * FL, UC = U0 + 7, um = (U0 + U1) / 2, vm = (V0 + V1) / 2, W = '#4f84a8';
  // קומות 1–7: סרטי חלונות עם מדף הצללה; קומת הקרקע: צדדים אטומים בכהה, ולובי זכוכית נסוג בחזית
  win(k, fr, [UC, V1], [U1, V1], y0, FL, HH, W, strip(71, FL), 11); win(k, fr, [U1, V1], [U1, V0], y0, 0, HH, W, strip(72, FL), 8);
  win(k, fr, [U1, V0], [U0, V0], y0, 0, HH, W, strip(73, FL), 13); win(k, fr, [U0, V0], [U0, V1], y0, 0, HH, W, strip(74, FL), 8);
  flatPoly(k.geo, [[U0, V1], [U1, V1], [U1, V0], [U0, V0]].map((q) => at(fr, ...q)), y0 + HH, col('#9aa0a6'), [K.ROOF, 72, 3, 0]);
  ring(k, fr, U0, V0, U1, V1, yb, y0 - yb + 0.7, 0.12, Y.navy);
  for (let f = 1; f < NF; f++) k.box(fr, um, vm, y0 + f * FL - 0.16, U1 - U0 + 1.1, V1 - V0 + 1.1, 0.3, f === 1 ? Y.gold : '#ffffff', f === 1 ? IN : P0, { bottom: true });
  ring(k, fr, U0, V0, U1, V1, y0 + HH - 0.5, 1.7, 0.35, Y.navy); ring(k, fr, U0, V0, U1, V1, y0 + HH + 1.2, 0.35, 0.5, Y.gold, IN);
  // עמודת המדרגות: כהה, בולטת, גבוהה מהגג, עם השם לאורכה
  k.box(fr, U0 + 3.2, V1 - 1.4, yb, 7.6, 6, y0 - yb + HH + 5.5, Y.navy); k.box(fr, U0 + 3.2, V1 - 1.4, y0 + HH + 5.5, 8.1, 6.5, 0.4, Y.gold, IN);
  for (const s of [-1, 1]) k.box(fr, U0 + 3.2 + s * 3.1, V1 + 1.66, y0 + 3.4, 0.2, 0.1, HH + 1.4, Y.gold, IN);
  k.sign(fr, U0 + 3.2, V1 + 1.68, y0 + 6.2, 4.7, 27, art.vertical('טורבו'), 0, [0.55, 0.38], 178);
  // ---- הלובי ----
  const L0 = UC + 0.6, L1 = U1 - 0.3, VG = V1 - 2.6, VB = V1 - 11, hL = FL - 0.35, lc = (L0 + L1) / 2, lm = o.door; // lm — ציר הדלת (הפתח של הלובי: interiorPlaces ב-growth/frames.js)
  k.box(fr, lc, (V1 + VB) / 2, y0 - 0.05, L1 - L0, V1 - VB, 0.1, '#cdc6ba', IN); // רצפה
  inside(k, fr, [L0, VB], [L1, VB], y0, y0 + hL, '#a9713f'); inside(k, fr, [L0, VG], [L0, VB], y0, y0 + hL, '#d8d2c6'); inside(k, fr, [L1, VB], [L1, VG], y0, y0 + hL, '#d8d2c6');
  k.box(fr, lc, (V1 + VB) / 2, y0 + hL, L1 - L0, V1 - VB, 0.1, '#efe9dc', IN, { bottom: true });
  for (let i = 0; i < 5; i++) k.box(fr, L0 + (i + 0.5) * (L1 - L0) / 5, (VG + VB) / 2, y0 + hL - 0.05, 0.28, VG - VB - 1, 0.05, '#fff7e2', IN, { bottom: true });
  for (let i = 0; i < 14; i++) k.box(fr, L0 + 1 + i * (L1 - L0 - 2) / 13, VB + 0.06, y0 + 0.1, 0.12, 0.08, hL - 0.2, '#7c4d28', IN);
  k.box(fr, lm, VB + 0.1, y0 + 1.35, 10.6, 0.1, 1.95, '#1b2a38', IN); k.sign(fr, lm, VB + 0.18, y0 + 1.45, 10, 1.7, art.brand('צוות טורבו'), 0, [0.75, 0.25], 512);
  k.box(fr, lm, VB + 2.6, y0, 7, 0.9, 1.05, '#f1ede4', IN); k.box(fr, lm, VB + 2.6, y0 + 1.05, 7.3, 1.1, 0.08, '#3a2a1c', IN); k.box(fr, lm, VB + 3.07, y0 + 0.12, 6.8, 0.04, 0.12, '#ffc21a', IN);
  for (const s of [-1, 1]) { // ספות, שולחן ואגרטלים
    const u = s < 0 ? lm - 8.2 : lm + 11; k.box(fr, u, VB + 3.4, y0 + 0.1, 3.4, 0.95, 0.4, '#23506e', IN); k.box(fr, u, VB + 2.95, y0 + 0.45, 3.4, 0.28, 0.5, '#2c6286', IN); k.box(fr, u, VB + 5, y0 + 0.1, 1.5, 0.8, 0.35, '#6d4a2b', IN);
    k.box(fr, u + s * 2.6, VB + 2.4, y0, 0.6, 0.6, 0.6, '#e9e4d8', IN); k.box(fr, u + s * 2.6, VB + 2.4, y0 + 0.6, 0.95, 0.95, 1.2, '#4c8136', IN);
  }
  // חזית הלובי: זכוכית עם חלוקה אנכית, דלת הזזה, ועמודים עגולים בקו הבניין
  k.pane(at(fr, L0, VG), at(fr, L1, VG), y0 + 0.1, y0 + hL);
  for (let i = 0; i <= 10; i++) { const u = L0 + i * (L1 - L0) / 10; if (Math.abs(u - lm) > 2.1) k.box(fr, u, VG, y0, 0.09, 0.14, hL, Y.navy); }
  for (const s of [-1, 1]) k.box(fr, lm + s * 2.0, VG + 0.08, y0, 0.16, 0.22, 2.9, Y.gold); k.box(fr, lm, VG + 0.1, y0 + 2.8, 4.2, 0.3, 0.32, Y.gold);
  for (const e of [-1, 1]) { k.box(fr, lm + e * 0.05, VG + 0.05, y0, 0.07, 0.1, 2.8, Y.navy); k.box(fr, lm + e * 1.86, VG + 0.05, y0, 0.08, 0.1, 2.8, Y.navy); k.box(fr, lm + e * 0.2, VG + 0.12, y0 + 0.9, 0.05, 0.06, 0.9, Y.gold, IN); } // כנפי הדלת וידיות
  for (let i = 0; i < 6; i++) { const u = L0 + 0.5 + i * (L1 - L0 - 1) / 5; if (Math.abs(u - lm) < 3.4) continue; k.cyl(fr, u, V1 - 0.55, y0 - 0.4, 0.36, 0.36, FL + 0.2, 10, '#f5f6f6'); k.solid(fr, 'tower-col' + i, u - 0.35, V1 - 0.9, u + 0.35, V1 - 0.2, 4, y0); }
  // סוכך, שלט, שביל וכניסה
  k.box(fr, lm, V1 + 2.1, y0 + 3.55, 14, 4.6, 0.32, Y.navy, P0, { bottom: true, topCol: col('#d9dde0') }); ring(k, fr, lm - 7, V1 - 0.2, lm + 7, V1 + 4.4, y0 + 3.52, 0.4, 0.07, Y.gold, IN);
  for (const s of [-1, 1]) { k.box(fr, lm + s * 6.5, V1 + 3.9, y0 - 0.3, 0.26, 0.26, 3.9, '#f5f6f6'); k.solid(fr, 'canopy' + s, lm + s * 6.5 - 0.15, V1 + 3.75, lm + s * 6.5 + 0.15, V1 + 4.05, 3.8, y0); for (let i = 0; i < 2; i++) k.box(fr, lm + s * (2 + i * 2.6), V1 + 2.1, y0 + 3.5, 0.7, 0.7, 0.06, '#fff4d8', GL, { bottom: true }); }
  ramp(k, fr, lm - 5.8, lm + 5.8, V1, 5, y0); entry(k, fr, lm, VG, y0, 2.82, 3, { off: 9.2 });
  k.sign(fr, lm, V1 + 4.5, y0 + 3.95, 13, 1.65, art.brand('מטה צוות טורבו'), 0, [0.5, 0.42], 768);
  // שלט הגג, משני הצדדים, על שלד
  for (let i = 0; i < 5; i++) { const u = um - 6 + i * 5; k.box(fr, u, V1 - 1.2, y0 + HH, 0.3, 0.3, 6.2, Y.steel); k.beam(fr, u, V1 - 1.4, y0 + HH + 5, u, V1 - 4, y0 + HH, 0.2, Y.steel); }
  k.box(fr, um + 4, V1 - 1, y0 + HH + 1.6, 25, 0.35, 4.9, Y.navy); k.sign(fr, um + 4, V1 - 0.8, y0 + HH + 1.8, 24.6, 4.5, art.brand('צוות טורבו · מוסך ושירות', '', { full: true }), 0, [0.55, 0.38], 1024); k.sign(fr, um + 4, V1 - 1.2, y0 + HH + 1.8, 24.6, 4.5, art.brand('צוות טורבו · מוסך ושירות', '', { full: true }), Math.PI, [0.55, 0.38], 1024);
  rooftop(k, fr, [[U0 + 3, V0 + 3], [U0 + 3, V0 + 7], [U1 - 3, V0 + 3]], y0 + HH);
  k.solid(fr, 'tower', U0, V0, U1, VG, HH + 2, yb); k.solid(fr, 'tower-core', U0 - 0.6, VG, UC, V1 + 1.6, HH + 2, yb); k.solid(fr, 'tower-side', U1 - 0.5, VG, U1, V1, HH + 2, yb);
}

// ---------- בניין המשרדים והקבלה (שלב 4) ----------
export function office(k, fr, o) {
  const { U0, U1, V0, V1, HH, y0, yb } = o, FL = HH / 2, um = (U0 + U1) / 2, W = '#f3f5f6';
  win(k, fr, [U0, V1], [U1, V1], y0, yb - y0, HH, W, strip(61, FL), 13); win(k, fr, [U1, V1], [U1, V0], y0, yb - y0, HH, W, strip(62, FL), 7);
  win(k, fr, [U1, V0], [U0, V0], y0, yb - y0, HH, W, strip(63, FL), 13); win(k, fr, [U0, V0], [U0, V1], y0, yb - y0, HH, W, strip(64, FL), 7);
  flatPoly(k.geo, [[U0, V1], [U1, V1], [U1, V0], [U0, V0]].map((q) => at(fr, ...q)), y0 + HH, col('#c9c3b8'), [K.ROOF, 65, 3, 0]);
  ring(k, fr, U0, V0, U1, V1, yb, y0 - yb + 0.6, 0.1, Y.navy); ring(k, fr, U0, V0, U1, V1, y0 + HH - 0.3, 1.0, 0.25, Y.navy); ring(k, fr, U0, V0, U1, V1, y0 + HH + 0.7, 0.3, 0.38, Y.gold, IN);
  // בליטת הכניסה: שער כהה סביב פתח מואר, גגון ושלטים. uE — ציר הדלת (growth/frames.js)
  const uE = o.door;
  // העמודים צרים: מ-28.1 ימינה עומד יוסף כשהוא תולה את השלט הישן (g4.s8)
  for (const e of [-1, 1]) { k.box(fr, uE + e * 2.65, V1 + 0.6, yb, 1.3, 1.6, y0 - yb + 3.1, Y.navy); k.solid(fr, 'office-p' + e, uE + e * 2.65 - 0.65, V1, uE + e * 2.65 + 0.65, V1 + 1.4, 4, yb); }
  k.box(fr, uE, V1 + 0.6, y0 + 3.1, 9.4, 1.6, HH - 0.9, Y.navy, P0, { bottom: true }); k.box(fr, uE, V1 + 0.6, y0 + HH + 2.2, 9.9, 2.1, 0.35, Y.gold, IN);
  k.box(fr, uE, V1 + 0.04, y0 - 0.3, 4, 0.06, 3.4, '#1d2a35'); k.sign(fr, uE, V1 + 0.09, y0 + 0.02, 3.8, 3.05, art.lobbyDoor, 0, [0.72, 0.18], 384); // דלתות הזזה ולובי חם
  for (const e of [-1, 1]) k.box(fr, uE + e * 1.95, V1 + 0.5, y0, 0.14, 0.5, 3.05, Y.gold, IN);
  k.box(fr, uE, V1 + 3, y0 + 3.2, 9.4, 3.4, 0.28, Y.navy, P0, { bottom: true }); ring(k, fr, uE - 4.7, V1 + 1.3, uE + 4.7, V1 + 4.7, y0 + 3.2, 0.3, 0.06, Y.gold, IN);
  for (const e of [-1, 1]) k.box(fr, uE + e * 4.3, V1 + 4.4, y0 - 0.4, 0.2, 0.2, 3.6, Y.steel);
  k.sign(fr, uE, V1 + 1.44, y0 + 6.1, 7.6, 1.8, art.brand('צוות טורבו'), 0, [0.45, 0.6], 512); k.sign(fr, uE, V1 + 4.8, y0 + 3.55, 6.4, 0.85, art.plate('קבלה · שירות לקוחות'), 0, [0.35, 0.8], 384);
  ramp(k, fr, uE - 1.85, uE + 1.85, V1 + 0.1, 4.6, y0); entry(k, fr, uE, V1 + 3.0, y0, 2.45, 2.6, { off: 3.6 });
  k.sign(fr, 49, V1 + 0.36, y0 + HH - 0.25, 13, 0.9, art.brand('המתחם של טורבו', '', { mark: false }), 0, [0.4, 0.6], 512);
  rooftop(k, fr, [[22, V0 + 6], [42, V0 + 6], [50, V0 + 9, 3.4, 2]], y0 + HH);
  k.solid(fr, 'office', U0, V0, U1, V1, HH + 1, yb);
}

// ---------- הקיר לרחוב של אולם השירות המהיר: ציור קיר ענק, שערי גלילה, סרט חלונות, דלת, מנורות ----------
export function fastBack(k, fr, o) {
  const { U0, U1, V, y0, HH } = o, um = (U0 + U1) / 2; // V — קו הקיר, פונה ל-‎+v
  k.box(fr, um + 0.5, V + 0.1, y0 + 1.55, 27.4, 0.2, 5.5, Y.navy); k.sign(fr, um + 0.5, V + 0.23, y0 + 1.75, 27, 5.1, art.mural, 0, [0.45, 0.5], 1024);
  for (let i = 0; i < 5; i++) { const u = um - 11 + i * 5.8; k.box(fr, u, V + 0.6, y0 + 7.35, 0.12, 1.0, 0.1, Y.dark); k.box(fr, u, V + 1.05, y0 + 7.2, 1.1, 0.4, 0.2, Y.dark); k.box(fr, u, V + 1.05, y0 + 7.15, 0.95, 0.3, 0.06, '#fff2cf', [K.LAMP, 0, 3, 0], { bottom: true }); }
  for (const [u, n] of [[U0 + 3.6, 14], [U1 - 3.2, 15]]) { // שערי גלילה במסגרת צהובה
    k.box(fr, u, V + 0.06, y0, 4.6, 0.14, 4.6, '#b4bbc1', LV); for (const s of [-1, 1]) k.box(fr, u + s * 2.45, V + 0.14, y0 - 0.2, 0.34, 0.3, 5.0, Y.gold); k.box(fr, u, V + 0.14, y0 + 4.6, 5.24, 0.3, 0.4, Y.gold);
    k.sign(fr, u, V + 0.32, y0 + 5.25, 1.7, 1.15, art.plate(String(n)), 0, [0.35, 0.8], 128);
  }
  for (const u of [U0 + 6.6, U1 - 6.3]) k.box(fr, u, V + 0.12, y0 - 0.2, 0.2, 0.2, HH - 2, '#c3c9cd');
}

// ---------- אולם התצוגה ----------
export function showroom(k, fr, o) {
  const { U0, U1, V0, V1, HH, y0, yb } = o, um = (U0 + U1) / 2, vm = (V0 + V1) / 2;
  k.box(fr, um, vm, yb, U1 - U0, V1 - V0, y0 - yb + 0.12, '#dfe2e2', P0, { topPar: IN, topCol: col('#b9bcba') }); ring(k, fr, U0, V0, U1, V1, yb, y0 - yb + 0.3, 0.14, Y.navy);
  // הקיר האחורי: אטום. מבפנים — לוח כהה עם הלוגו; מבחוץ (אל החצר) — לבן עם שלט
  k.face(at(fr, U1, V0), at(fr, U0, V0), yb, y0 + HH, Y.white); inside(k, fr, [U0, V0 + 0.15], [U1, V0 + 0.15], y0, y0 + HH, '#dad6cc');
  k.box(fr, um, V0 + 0.3, y0 + 1.0, 19, 0.2, 4.6, '#1b2a38', IN); k.sign(fr, um, V0 + 0.42, y0 + 1.6, 16, 3.2, art.brand('צוות טורבו', '', { dark: true }), 0, [0.75, 0.25], 512);
  k.sign(fr, um, V0 - 0.1, y0 + 2.2, 17, 2.7, art.brand('אולם התצוגה', 'הדגמים של טורבו'), Math.PI, [0.45, 0.55], 512);
  for (const [u, v] of [[U0, V1], [U1, V1], [um - 6, V1], [um + 6, V1], [U1, vm], [U0, vm]]) k.box(fr, u, v, yb, 0.36, 0.36, y0 + HH - yb, Y.white);
  // הגג: לוח עבה עם שפה כהה, קו זהב מאיר, ובתקרה פסי אור
  k.box(fr, um, vm, y0 + HH, U1 - U0 + 2.4, V1 - V0 + 2.4, 1.25, Y.navy, P0, { bottom: true, topPar: [K.ROOF, 7, 3, 0], topCol: col('#d5d8da') }); ring(k, fr, U0 - 1.2, V0 - 1.2, U1 + 1.2, V1 + 1.2, y0 + HH + 1.22, 0.3, 0.08, Y.gold, IN); ring(k, fr, U0 - 1.2, V0 - 1.2, U1 + 1.2, V1 + 1.2, y0 + HH - 0.04, 0.14, 0.05, Y.gold, IN);
  for (let i = 0; i < 6; i++) k.box(fr, U0 + 3 + i * 6, vm, y0 + HH - 0.1, 0.4, V1 - V0 - 3, 0.08, '#fff8e6', GL, { bottom: true });
  k.sign(fr, um, V1 + 1.32, y0 + HH + 0.2, 20, 2.5, art.brand('אולם התצוגה של טורבו'), 0, [0.5, 0.42], 1024);
  k.pane(at(fr, U0, V1), at(fr, U1, V1), y0 + 0.1, y0 + HH); k.pane(at(fr, U1, V1), at(fr, U1, V0), y0 + 0.1, y0 + HH); k.pane(at(fr, U0, V0), at(fr, U0, V1), y0 + 0.1, y0 + HH);
  for (const s of [-1, 1]) { k.box(fr, um + s * 1.95, V1 + 0.1, y0, 0.16, 0.24, 3, Y.gold); } k.box(fr, um, V1 + 0.1, y0 + 3, 4.06, 0.24, 0.22, Y.gold); // מסגרת הדלת
  k.ground(fr, um, vm, 19, 12, art.paintLogo, 512, 0, [0.3, 0.45], 0, y0 + HH + 1.4); rooftop(k, fr, [[U0 + 3, V0 + 3], [U0 + 3, V0 + 7], [U1 - 3, V0 + 4]], y0 + HH + 1.25);
  // חסום הכול חוץ מהפתח של הדלת (u ‎±1.95 סביב האמצע), שהסף שלו בקו החזית
  ramp(k, fr, um - 2.6, um + 2.6, V1 + 0.14, 5, y0 + 0.1); entry(k, fr, um, V1, y0, 3.35, 3.4, { off: 7 });
  k.solid(fr, 'showroom', U0, V0, U1, V1 - 1.6, HH, yb); k.solid(fr, 'showroom-l', U0, V1 - 1.6, um - 1.95, V1, HH, yb); k.solid(fr, 'showroom-r', um + 1.95, V1 - 1.6, U1, V1, HH, yb);
}
