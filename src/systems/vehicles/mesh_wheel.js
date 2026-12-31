// כלי רכב — הגלגל (סבב 4, r4-moto): צמיג בפרופיל מסובב (סוליה עם חריצים, כתף מעוגלת, דופן בולטת עם כיתוב "TURBO" ומגן שפה),
// חישוק עם שפה מכורסמת, מדרגה ותוף עמוק וכהה, חישורים בעובי אמיתי (פנים, שיפוע ודפנות), טבור עם ברגים שקועים ומכסה, ודיסק
// בלם מבריק מאחור. ההצללה (AO) אפויה בצבע הקודקודים: מתכת — ההחזרה מוכפלת בצבע, ולכן זה עובד גם ב-low בלי שום עלות.
// גאומטריה אחת לגלגל ('detail': color, aMR, aGrp), משותפת לכל הרכבים מאותו (r, tw, style, lod) — InstancedMesh של 4 ב-index.js.
// הציר — x; המרכז בראשית; פני החישוק בצד ‎+x (הגלגלים השמאליים מסובבים ב-π סביב Y).
// buildWheel(r, tw, style, lod, info?) — r רדיוס חיצוני, tw רוחב הצמיג; info לא משנה את הגאומטריה (המטמון לפי המפתח בלבד).
// lod: false/0 מלא (≤ ~1,120 משולשים — ×4 לרכב; טרקטור ~1,700) · 1 קרוב, ~40–70 מ' (≤ 320) · true/2 רחוק (≤ 110).
// ל-L0 מוצמד userData.tcAlt → ה-L1 של אותו גלגל (ולהפך).
// סגנונות: alloy (ברירת המחדל, 5 חישורים) · twin5 (5 זוגות, פנים מכורסמות) · multi (15 חישורים דקים) · sport (5 חישורי Y, גרפיט,
// צמיג נמוך) · offroad (6 חישורים עבים, טבעת ברגים, צמיג שטח) · aero/turbine (כיסוי אוויר של חשמלית) · steel (פלדה לבנה עם צלחת
// כרום) · van (פלדה כסופה עם חורים) · truck (פלדה, 10 חורי יד, טבור בולט) · bus (פלדה, כיסוי טבור מבריק) · bicycle (חישורי תיל).
// tractor — גלגל חקלאי דו־צדדי עם שברונים (makeTractor).
// צמיג צר (≤ 0.18 מ', לא אופניים) = אופנוע/קטנוע → גלגל דו־צדדי: פרופיל עגול, חישוק ודיסקי בלם משני הצדדים.
// הקליפר לא כאן: הוא לא מסתובב עם הגלגל. calipers(B, info, style) מוסיף אותו לרשת הפרטים (הנייחת) של הרכב.
import { rimsC } from './looks_c.js';
import { GeoBuilder, lin } from './geo.js';
import { rimsA } from './looks_a_rims.js';
import { rimsB } from './looks_b.js';

const TAU = Math.PI * 2;
const M = (hex, metal, rough) => ({ c: lin(hex), mr: [metal, rough] });
// הצללה אפויה: אותו חומר, כהה פי k; ao(m, k0, k1) — מעבר לאורך רצועה
const sh = (m, k) => (k === 1 ? m : { c: [m.c[0] * k, m.c[1] * k, m.c[2] * k], mr: m.mr });
const ao = (m, k0, k1) => [sh(m, k0), sh(m, k1)];

// ---------- החומרים ----------
const RUB = {
  side: M('#2b2c2f', 0, 0.66), // דופן — גומי סאטן (מבליט את הבליטה)
  low: M('#1d1e20', 0, 0.74), // תחתית הדופן, ליד החישוק (בצל השפה)
  tread: M('#26272a', 0, 0.9),
  groove: M('#08090a', 0, 0.8),
  lug: M('#2e2f32', 0, 0.88),
  mark: M('#85888c', 0, 0.6), // הכיתוב בדופן: אפור בהיר
  markW: M('#eceae4', 0, 0.55), // כיתוב לבן (ספורט, שטח)
};
const MET = {
  barrel: M('#33363a', 0.45, 0.5), // התוף הפנימי של החישוק
  back: M('#0b0c0d', 0.1, 0.8), // מגן האבק מאחורי הבלם
  disc: M('#b4b8bc', 0.9, 0.34), // משטח החיכוך של הדיסק
  hat: M('#4a4d52', 0.85, 0.5),
  chrome: M('#e4e8eb', 1, 0.08),
  nut: M('#cfd4d9', 1, 0.2),
  nutDark: M('#7b8086', 0.9, 0.3),
  hole: M('#050506', 0, 0.7),
};
// גימורי החישוק
const FIN = {
  silver: M('#cdd2d7', 0.72, 0.3), silverD: M('#7c8187', 0.7, 0.42),
  hyper: M('#cfd5db', 0.7, 0.3), hyperD: M('#50555b', 0.8, 0.36),
  mach: M('#e2e6ea', 0.85, 0.27), // משטח מכורסם (מבריק; לא מראה — בלילה בלי "טבעת" זוהרת)
  graph: M('#969da5', 0.7, 0.3), graphD: M('#1d1f22', 0.6, 0.42),
  gun: M('#8e949a', 0.8, 0.34), gunD: M('#34383c', 0.7, 0.45),
  black: M('#141619', 0.3, 0.3), gold: M('#d9ab4e', 0.75, 0.3), goldD: M('#6d5426', 0.7, 0.45), chrome: M('#eef2f5', 0.95, 0.12),
  white: M('#ece7da', 0.05, 0.36),
  steel: M('#b3b9bf', 0.6, 0.36),
  truck: M('#dcddd8', 0.3, 0.36),
  aero: M('#25282c', 0.4, 0.34), aeroL: M('#c2c8ce', 0.8, 0.28),
};

// ---------- הסגנונות ----------
// ar — רדיוס שפת החישוק / r (פרופיל הצמיג) · lip — מיקום פני השפה (חלק מחצי הרוחב) · tyre — סוג הצמיג
// sp — חישורים: n, kind (single | twin | y), wH/wL חצי רוחב בטבור/בשפה (חלק מרדיוס החישוק), dep — עומק הקעירות, th — עובי,
//   bw/bd — רוחב ועומק השיפוע שבין הפנים לדופן (מטר; בלי — פינה חדה), st — מקטעים לאורך, pw — צורת הקעירות
// face/side/bev — גימור הפנים, הדפנות והשיפוע · lipF — השפה · cap/ring — המכסה המרכזי · disc — רדיוס הדיסק (חלק מהחישוק)
// cal — צבע הקליפר (ברירת מחדל: אפור, ובסגנון sport אדום) · dt — כהות דיסק הבלם (1)
// cover — חישוק "דיסק" בלי חישורים (steel | van | truck | bus | aero) · hub — רדיוס הטבור (חלק מהחישוק)
const ST = {
  alloy: { ar: 0.7, lip: 0.8, tyre: 'road', sp: { n: 5, kind: 'single', wH: 0.15, wL: 0.2, dep: 0.27, th: 0.04, bw: 0.012, bd: 0.009, st: 2, pw: 1.5 }, face: FIN.silver, side: FIN.silverD, bev: FIN.mach, lipF: FIN.silver, cap: FIN.black, ring: FIN.mach, disc: 0.82, lugs: 5, hub: 0.34 },
  twin5: { ar: 0.71, lip: 0.82, tyre: 'road', sp: { n: 5, kind: 'twin', wH: 0.062, wL: 0.075, gap: 0.17, dep: 0.26, th: 0.036, st: 2, pw: 1.4 }, face: FIN.mach, side: FIN.graphD, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.82, lugs: 5, hub: 0.34, hubF: FIN.graph },
  multi: { ar: 0.73, lip: 0.84, tyre: 'road', sp: { n: 15, kind: 'single', wH: 0.034, wL: 0.046, dep: 0.2, th: 0.03, st: 2, pw: 1.6 }, face: FIN.hyper, side: FIN.hyperD, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.8, lugs: 5, hub: 0.32 },
  sport: { ar: 0.76, lip: 0.9, tyre: 'sport', sp: { n: 5, kind: 'y', wH: 0.11, wL: 0.06, gap: 0.24, dep: 0.3, th: 0.036, st: 2, pw: 1.3 }, face: FIN.graph, side: FIN.graphD, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.88, lugs: 5, hub: 0.3 },
  // r5-careers — חישוקים שקונים במוסך (027_D3 VEHICLE_RIMS): 10 חישורים, 7 חישורים ודיסק כרום; השאר — הסגנונות הקיימים (GARAGE_RIMS)
  ten: { ar: 0.75, lip: 0.88, tyre: 'sport', sp: { n: 10, kind: 'single', wH: 0.055, wL: 0.075, dep: 0.24, th: 0.034, st: 2, pw: 1.5 }, face: FIN.gun, side: FIN.graphD, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.84, lugs: 5, hub: 0.3 },
  seven: { ar: 0.74, lip: 0.86, tyre: 'road', sp: { n: 7, kind: 'single', wH: 0.09, wL: 0.15, dep: 0.3, th: 0.04, bw: 0.01, bd: 0.009, st: 2, pw: 1.3 }, face: FIN.gold, side: FIN.goldD, bev: FIN.mach, lipF: FIN.mach, cap: FIN.black, ring: FIN.gold, disc: 0.84, lugs: 5, hub: 0.3 },
  chrome: { ar: 0.74, lip: 0.88, tyre: 'road', sp: { n: 9, kind: 'single', wH: 0.105, wL: 0.225, dep: 0.1, th: 0.03, st: 2, pw: 1.8 }, face: FIN.chrome, side: FIN.silverD, lipF: FIN.chrome, cap: FIN.chrome, ring: FIN.black, disc: 0.7, lugs: 5, hub: 0.36 },
  // r6-luxury: עשרה חישורים דקים כהים (מכוניות־על), ועשרים חישורים מלוטשים (סלון ושטח יוקרה)
  super10: { ar: 0.77, lip: 0.91, tyre: 'sport', sp: { n: 10, kind: 'single', wH: 0.058, wL: 0.07, dep: 0.3, th: 0.036, st: 2, pw: 1.3 }, face: FIN.gun, side: FIN.gunD, bev: FIN.mach, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.88, lugs: 5, hub: 0.2 },
  lux20: { ar: 0.75, lip: 0.86, tyre: 'road', sp: { n: 20, kind: 'single', wH: 0.026, wL: 0.036, dep: 0.16, th: 0.028, st: 1, pw: 1.5 }, face: FIN.mach, side: FIN.silverD, lipF: FIN.mach, cap: FIN.silver, ring: FIN.mach, disc: 0.78, lugs: 5, hub: 0.24 },
  offroad: { ar: 0.56, lip: 0.7, tyre: 'at', sp: { n: 6, kind: 'single', wH: 0.17, wL: 0.19, dep: 0.16, th: 0.045, bw: 0.012, bd: 0.012, st: 1, pw: 1 }, face: FIN.gun, side: FIN.gunD, bev: FIN.mach, lipF: FIN.gun, cap: FIN.black, ring: FIN.gun, disc: 0.78, lugs: 6, hub: 0.44, lock: 12 },
  // r9-cars: חישוקים לגופים החדשים — שני דגמים באותה קבוצה לא חולקים חישוק
  twin7: { ar: 0.72, lip: 0.84, tyre: 'road', sp: { n: 7, kind: 'twin', wH: 0.04, wL: 0.05, gap: 0.1, dep: 0.22, th: 0.034, st: 1, pw: 1.3 }, face: FIN.gun, side: FIN.graphD, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.82, lugs: 5, hub: 0.32 },
  blade5: { ar: 0.74, lip: 0.86, tyre: 'road', sp: { n: 5, kind: 'single', wH: 0.2, wL: 0.44, dep: 0.16, th: 0.036, st: 1, pw: 1.4 }, face: FIN.mach, side: FIN.graphD, lipF: FIN.black, cap: FIN.black, ring: FIN.mach, disc: 0.8, lugs: 5, hub: 0.32 }, // להבים רחבים
  geo: { ar: 0.74, lip: 0.86, tyre: 'road', sp: { n: 4, kind: 'twin', wH: 0.1, wL: 0.075, gap: 0.3, dep: 0.16, th: 0.036, st: 1, pw: 1.2 }, face: FIN.mach, side: FIN.black, lipF: FIN.black, cap: FIN.black, ring: FIN.black, disc: 0.8, lugs: 5, hub: 0.36, hubF: FIN.black }, // גאומטרי: ארבעה משולשים
  swirl8: { ar: 0.74, lip: 0.86, tyre: 'road', sp: { n: 8, kind: 'swirl', wH: 0.07, wL: 0.15, dep: 0.2, th: 0.034, st: 2, pw: 1.4 }, face: FIN.hyper, side: FIN.graphD, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.8, lugs: 5, hub: 0.3 },
  mesh10: { ar: 0.75, lip: 0.87, tyre: 'road', sp: { n: 8, kind: 'mesh', wH: 0.04, wL: 0.04, dep: 0.18, th: 0.03, st: 1, pw: 1.4 }, face: FIN.silver, side: FIN.silverD, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.8, lugs: 5, hub: 0.26 },
  y6: { ar: 0.73, lip: 0.85, tyre: 'road', sp: { n: 6, kind: 'y', wH: 0.1, wL: 0.06, gap: 0.17, dep: 0.24, th: 0.036, st: 1, pw: 1.3 }, face: FIN.black, side: FIN.black, bev: FIN.mach, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.84, lugs: 5, hub: 0.32 },
  six: { ar: 0.62, lip: 0.76, tyre: 'at', sp: { n: 6, kind: 'single', wH: 0.2, wL: 0.3, dep: 0.14, th: 0.045, st: 1, pw: 1 }, face: FIN.silver, side: FIN.graphD, lipF: FIN.gunD, cap: FIN.black, ring: FIN.gun, disc: 0.78, lugs: 6, hub: 0.4 },
  bead: { ar: 0.58, lip: 0.72, tyre: 'at', sp: { n: 8, kind: 'single', wH: 0.13, wL: 0.17, dep: 0.12, th: 0.045, st: 1, pw: 1 }, face: FIN.black, side: FIN.black, lipF: FIN.aeroL, cap: FIN.black, ring: FIN.gun, disc: 0.78, lugs: 6, hub: 0.4, lock: 12 },
  aero: { ar: 0.73, lip: 0.84, tyre: 'road', cover: 'aero', lipF: FIN.aeroL, lugs: 5 },
  steel: { ar: 0.57, lip: 0.7, tyre: 'classic', cover: 'steel', lipF: FIN.white, lugs: 5 },
  van: { ar: 0.63, lip: 0.72, tyre: 'road', cover: 'van', lipF: FIN.steel, lugs: 6 },
  truck: { ar: 0.62, lip: 0.66, tyre: 'truck', cover: 'truck', lipF: FIN.truck, lugs: 10 },
  bus: { ar: 0.62, lip: 0.66, tyre: 'truck', cover: 'bus', lipF: FIN.truck, lugs: 10 },
  bicycle: { ar: 0.92 }, // אופניים (r3-car-types): makeBicycle
  moto: { ar: 0.74 }, // אופנוע/קטנוע: makeMoto
  tractor: { ar: 0.6 }, // טרקטור (r5-farm): makeTractor
};
Object.assign(ST, rimsA(FIN)); // r9-cars-a
// ---------- החישוקים של המוסך (r8-tuning, tune.js) ----------
// הסגנון "c:<חישוק>:<גימור>:<הסגנון של המפעל>:<רמת הצמיגים>" — שמונת החישוקים של המשחק הישן בששה גימורים, על הצמיג של הדגם עצמו
// (שטח נשאר שטח). בלי <חישוק> — החישוק של המפעל, עם הצמיגים ששודרגו. face — הפנים, side — הדפנות, bev — השיפוע, lip — השפה
Object.assign(ST, rimsB(FIN)); // חישוקים של מסחריות ומשאיות (looks_b.js)
const FINISH = {
  silver: { face: FIN.silver, side: FIN.silverD, bev: FIN.mach, lip: FIN.mach },
  black: { face: M('#1b1d20', 0.35, 0.26), side: M('#0c0d0f', 0.3, 0.4), bev: M('#4a4f56', 0.7, 0.3), lip: M('#24272b', 0.45, 0.28) },
  graphite: { face: M('#5d646c', 0.75, 0.32), side: M('#23262a', 0.6, 0.42), bev: M('#a2a9b1', 0.85, 0.28), lip: M('#878e96', 0.8, 0.28) },
  bronze: { face: M('#8a5a2c', 0.75, 0.32), side: M('#3d2612', 0.6, 0.45), bev: M('#c08a4c', 0.85, 0.28), lip: M('#a06a34', 0.8, 0.28) },
  gold: { face: M('#d3a02c', 0.8, 0.27), side: M('#5e4310', 0.6, 0.42), bev: M('#f3d27a', 0.9, 0.24), lip: M('#e2e6ea', 0.85, 0.25) },
  white: { face: M('#eeeeea', 0.05, 0.32), side: M('#8f9296', 0.05, 0.45), bev: M('#ffffff', 0.05, 0.3), lip: M('#eeeeea', 0.05, 0.32) },
};
const RIMS = {
  five: { sp: { n: 5, kind: 'single', wH: 0.17, wL: 0.23, dep: 0.27, th: 0.042, bw: 0.013, bd: 0.01, st: 2, pw: 1.5 }, hub: 0.34 },
  mesh: { sp: { n: 9, kind: 'mesh', wH: 0.03, wL: 0.036, dep: 0.17, th: 0.024, st: 2, pw: 1.3 }, hub: 0.25 },
  ten: { sp: { n: 10, kind: 'single', wH: 0.056, wL: 0.072, dep: 0.28, th: 0.036, st: 2, pw: 1.4 }, hub: 0.24 },
  turbine: { sp: { n: 11, kind: 'swirl', wH: 0.045, wL: 0.105, dep: 0.2, th: 0.03, st: 3, pw: 1.4 }, hub: 0.27 },
  star: { sp: { n: 5, kind: 'y', wH: 0.12, wL: 0.066, gap: 0.24, dep: 0.29, th: 0.038, st: 2, pw: 1.3 }, hub: 0.3 },
  seven: { sp: { n: 7, kind: 'single', wH: 0.1, wL: 0.125, dep: 0.27, th: 0.038, bw: 0.009, bd: 0.008, st: 2, pw: 1.4 }, hub: 0.29 },
  steel: { cover: 'steel' }, disc: { cover: 'disc' },
};
const specs = new Map();
/** המפרט של סגנון (רגיל או של המוסך) */
function specOf(sty) {
  if (!sty.startsWith('c:')) return ST[sty];
  let q = specs.get(sty); if (q) return q;
  const [, id, fin, stock0, lv] = sty.split(':'), stock = ST[ALIAS[stock0] || stock0] || ST.alloy, F = FINISH[fin] || FINISH.silver, R = RIMS[id], at = stock.tyre === 'at', big = stock.tyre === 'truck';
  q = { ...stock, grip: Number(lv) || 0 };
  if (R) q = { ar: at ? 0.6 : big ? 0.66 : Math.max(stock.ar, 0.74), lip: at ? 0.72 : big ? 0.7 : 0.87, tyre: stock.tyre === 'classic' ? 'road' : stock.tyre, face: F.face, side: F.side, bev: F.bev, lipF: F.lip, cap: FIN.black, ring: F.bev, hubF: F.face, paint: F.face, disc: 0.84, lugs: at ? 6 : 5, grip: q.grip, ...R };
  if (q.grip > 1 && q.tyre === 'road') q.tyre = 'sport';
  specs.set(sty, q);
  return q;
}
Object.assign(ST, rimsC(M, FIN)); // r9-cars-c
const ALIAS = { turbine: 'aero', mesh: 'multi', classic: 'steel' };
// הצמיגים: te — קצה הסוליה (חלק מחצי הרוחב), gx/gw — מיקום החריצים ההיקפיים וחצי רוחבם, sq — כתף מרובעת, lugs — גושי שטח בכתף,
// text — כיתוב בדופן (0 בלי, 1 אפור, 2 לבן)
const TY = {
  road: { te: 0.76, gx: 0.34, gw: 0.075, text: 1 },
  sport: { te: 0.82, gx: 0.34, gw: 0.08, sq: true, text: 2 },
  classic: { te: 0.72, gx: 0.34, gw: 0.06, text: 0, white: true },
  at: { te: 0.8, gx: 0.3, gw: 0.08, sq: true, lugs: 18, text: 2 },
  atq: { te: 0.8, gx: 0.3, gw: 0.08, sq: true, lugs: 18, text: 0 }, // שטח, בלי כיתוב על הדופן
  truck: { te: 0.84, gx: 0.38, gw: 0.07, sq: true, text: 1 },
};

// ---------- כלים ----------
// משולש עם נורמלים לכל קודקוד; הכיוון (סדר הקודקודים) נקבע לפי הנורמלים — כך שהפנים תמיד פונות החוצה
function triN(B, P, N, a, i0, i1, i2) {
  const p0 = P[i0], p1 = P[i1], p2 = P[i2];
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
  const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
  if (cx * cx + cy * cy + cz * cz < 1e-14) return; // משולש מנוון (על הציר)
  const s = cx * (N[i0][0] + N[i1][0] + N[i2][0]) + cy * (N[i0][1] + N[i1][1] + N[i2][1]) + cz * (N[i0][2] + N[i1][2] + N[i2][2]);
  const o = s >= 0 ? [i0, i1, i2] : [i0, i2, i1];
  for (const j of o) B.vert(P[j][0], P[j][1], P[j][2], N[j][0], N[j][1], N[j][2], Array.isArray(a) ? a[j] : a);
}
function quadN(B, P, N, a) { triN(B, P, N, a, 0, 1, 2); triN(B, P, N, a, 0, 2, 3); }
// מרובע שטוח: נורמל מהמכפלה הווקטורית, בכיוון hint
function quadF(B, P, a, hint) {
  const n = faceN(P[0], P[1], P[2], hint);
  quadN(B, P, [n, n, n, n], a);
}
function triF(B, p0, p1, p2, a, hint) {
  const n = faceN(p0, p1, p2, hint);
  triN(B, [p0, p1, p2], [n, n, n], a, 0, 1, 2);
}
function faceN(p0, p1, p2, hint) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
  const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  const l = Math.hypot(nx, ny, nz) || 1;
  nx /= l; ny /= l; nz /= l;
  if (hint && nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
  return [nx, ny, nz];
}
const P3 = (x, rho, ang) => [x, rho * Math.cos(ang), rho * Math.sin(ang)];
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

// גוף סיבוב סביב ציר x. prof — [[ρ, x], …]; att(i, k) או att[i] — החומר של הרצועה i (בין נקודה i ל-i+1) בקטע k
// (null — מדלגים; זוג [התחלה, סוף] — מעבר צבע לאורך הרצועה); hard — אינדקסים של נקודות עם קפל חד.
// הנורמלים אנליטיים (חלקים גם בפחות קטעים).
function lathe(B, prof, seg, att, hard = null, a0 = 0) {
  const n = prof.length, bn = [];
  for (let i = 0; i < n - 1; i++) {
    const dr = prof[i + 1][0] - prof[i][0], dx = prof[i + 1][1] - prof[i][1];
    const l = Math.hypot(dr, dx) || 1;
    bn.push([dx / l, -dr / l]); // [nρ, nx] — הצד "השמאלי" של כיוון ההתקדמות בפרופיל
  }
  const nAt = (i, s) => {
    const j = i + s;
    if (j === 0 || j === n - 1 || (hard && hard.has(j))) return bn[i];
    const o = s ? bn[i + 1] : bn[i - 1], c = bn[i];
    const x = c[0] + o[0], y = c[1] + o[1], l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  };
  const cs = [], sn = [];
  for (let k = 0; k <= seg; k++) { const t = a0 + (k / seg) * TAU; cs.push(Math.cos(t)); sn.push(Math.sin(t)); }
  for (let i = 0; i < n - 1; i++) {
    const [r0, x0] = prof[i], [r1, x1] = prof[i + 1];
    const na = nAt(i, 0), nb = nAt(i, 1);
    for (let k = 0; k < seg; k++) {
      let a = typeof att === 'function' ? att(i, k) : att[i];
      if (!a) continue;
      if (Array.isArray(a)) a = [a[0], a[1], a[1], a[0]];
      const c0 = cs[k], s0 = sn[k], c1 = cs[k + 1], s1 = sn[k + 1];
      quadN(B,
        [[x0, r0 * c0, r0 * s0], [x1, r1 * c0, r1 * s0], [x1, r1 * c1, r1 * s1], [x0, r0 * c1, r0 * s1]],
        [[na[1], na[0] * c0, na[0] * s0], [nb[1], nb[0] * c0, nb[0] * s0], [nb[1], nb[0] * c1, nb[0] * s1], [na[1], na[0] * c1, na[0] * s1]], a);
    }
  }
}

// דיסקה שטוחה (מניפה) בגובה x, פונה ל-sgn·x
function fan(B, x, rho, seg, a, sgn = 1, a0 = 0) {
  const n = [sgn, 0, 0];
  for (let k = 0; k < seg; k++) {
    const t0 = a0 + (k / seg) * TAU, t1 = a0 + ((k + 1) / seg) * TAU;
    triN(B, [[x, 0, 0], P3(x, rho, t0), P3(x, rho, t1)], [n, n, n], a, 0, 1, 2);
  }
}

// משושה שטוח שפונה ל-dir·x (ראש בורג / שקע)
function hex(B, rho, ang, rn, x, a, sides = 6, dir = 1) {
  const c = P3(0, rho, ang), P = [], n = [dir, 0, 0];
  for (let k = 0; k < sides; k++) { const t = (k / sides) * TAU + 0.3; P.push([x, c[1] + rn * Math.cos(t), c[2] + rn * Math.sin(t)]); }
  for (let k = 1; k < sides - 1; k++) triN(B, [P[0], P[k], P[k + 1]], [n, n, n], a, 0, 1, 2);
}
// בורג: שקע כהה ובתוכו ראש מתכת (בלי דפנות — ההפרש 4 מ"מ, לא רואים את החסר)
function bolt(B, rho, ang, rn, x, a) {
  hex(B, rho, ang, rn * 1.42, x + 0.0012, MET.hole);
  hex(B, rho, ang, rn, x + 0.005, a);
}

// חישור בעובי אמיתי. secs — חתכים מהטבור אל השפה: { phi, rho, x, w } (w — חצי רוחב, מטר). לכל חתך: פנים, שיפוע (bw × bd, אם יש)
// ודופן בעומק th שמתרחבת מעט לאחור. הצבע: הפנים כהות מעט ליד הטבור, הדפנות מתכהות לעומק (AO).
function spoke(B, secs, o) {
  const bw = o.bw || 0, bd = o.bd || 0, th = o.th, fl = th * 0.22, sq = o.square;
  const at = (s, t, dx) => P3(s.x - dx, s.rho, s.phi + t / s.rho);
  const S = secs.map((s) => ({
    s,
    tl: at(s, -s.w + bw, 0), tr: at(s, s.w - bw, 0), sl: at(s, -s.w, bd), sr: at(s, s.w, bd),
    bl: at(s, -s.w - fl, th), br: at(s, s.w + fl, th),
  }));
  const fn = [];
  for (let i = 0; i < S.length - 1; i++) fn.push(faceN(S[i].tl, S[i].tr, S[i + 1].tr, [1, 0, 0]));
  const vn = S.map((_, i) => (i === 0 ? fn[0] : i === S.length - 1 ? fn[fn.length - 1] : norm([fn[i - 1][0] + fn[i][0], fn[i - 1][1] + fn[i][1], fn[i - 1][2] + fn[i][2]])));
  const N = S.length - 1;
  for (let i = 0; i < N; i++) {
    const A = S[i], C = S[i + 1], k0 = o.k0 + (1 - o.k0) * (i / N), k1 = o.k0 + (1 - o.k0) * ((i + 1) / N);
    const f0 = sh(o.face, k0), f1 = sh(o.face, k1);
    quadN(B, [A.tl, A.tr, C.tr, C.tl], [vn[i], vn[i], vn[i + 1], vn[i + 1]], [f0, f0, f1, f1]);
    if (o.topOnly) continue;
    const sT = sh(o.side, 0.95), sB = sh(o.side, 0.22);
    const L = sub(A.tl, A.tr), R = sub(A.tr, A.tl);
    if (bw) {
      const b0 = sh(o.bev, k0), b1 = sh(o.bev, k1);
      quadF(B, [A.sl, A.tl, C.tl, C.sl], [b0, b0, b1, b1], [1, L[1] * 9, L[2] * 9]);
      quadF(B, [A.tr, A.sr, C.sr, C.tr], [b0, b0, b1, b1], [1, R[1] * 9, R[2] * 9]);
    }
    quadF(B, [A.bl, A.sl, C.sl, C.bl], [sB, sT, sT, sB], L);
    quadF(B, [A.sr, A.br, C.br, C.sr], [sT, sB, sB, sT], R);
    if (sq) quadF(B, [A.br, A.bl, C.bl, C.br], [f0, f0, f1, f1], [-1, 0, 0]); // דו־צדדי: גם גב
  }
}

// ---------- הכיתוב בדופן ----------
// "TURBO" — קווים (x0, y0, x1, y1 בתוך אות של 1 × 1; y למעלה = החוצה). שתי מילים, זו מול זו.
const GLYPH = {
  T: [[0, 0.76, 1, 1], [0.38, 0, 0.62, 0.76]],
  U: [[0, 0, 0.25, 1], [0.75, 0, 1, 1], [0.25, 0, 0.75, 0.24]],
  R: [[0, 0, 0.25, 1], [0.25, 0.78, 1, 1], [0.75, 0.5, 1, 0.78], [0.25, 0.36, 0.86, 0.58], [0.66, 0, 0.92, 0.36]],
  B: [[0, 0, 0.25, 1], [0.25, 0.79, 0.9, 1], [0.25, 0.4, 0.92, 0.6], [0.25, 0, 0.95, 0.2], [0.72, 0.2, 0.97, 0.79]],
  O: [[0, 0, 0.25, 1], [0.75, 0, 1, 1], [0.25, 0, 0.75, 0.22], [0.25, 0.78, 0.75, 1]],
};
function sideText(B, r0, r1, xAt, a) {
  const hgt = r1 - r0, rm = (r0 + r1) / 2, w = (hgt * 1.02) / rm, gap = w * 0.42, word = 'TURBO', n = [1, 0, 0];
  const tot = word.length * w + (word.length - 1) * gap;
  for (const c of [0, Math.PI]) for (let i = 0; i < word.length; i++) {
    const a0 = c + tot / 2 - i * (w + gap); // הקריאה — עם כיוון השעון (הזווית יורדת)
    for (const [x0, y0, x1, y1] of GLYPH[word[i]]) {
      const q = (x, y) => { const rho = r0 + hgt * y; return P3(xAt(rho) + 0.0016, rho, a0 - x * w); };
      quadN(B, [q(x0, y0), q(x1, y0), q(x1, y1), q(x0, y1)], [n, n, n, n], a);
    }
  }
}

// ---------- הצמיג ----------
// הפרופיל מהצד הפנימי (‎-x) דרך הסוליה אל החרוז החיצוני (‎+x); הנורמל — לצד "השמאלי" של כיוון ההתקדמות = החוצה
function tyre(B, r, rimR, h, xl, T, seg, lv) {
  const sw = r - rimR;
  const shd = Math.min(sw * (T.sq ? 0.24 : 0.32), T.sq ? 0.03 : 0.04); // גובה הכתף
  const te = T.te * h;
  const P = [], A = [], hard = new Set();
  const add = (rho, x, a, hd) => { if (hd) hard.add(P.length); P.push([rho, x]); A.push(a); };
  if (lv === 0) {
    // הצד הפנימי (פונה אל הרכב): רצועה אחת
    add(rimR + sw * 0.2, -h, ao(RUB.side, 0.5, 0.9));
    add(r, -te, RUB.tread);
    if (T.lugs) {
      add(r, -0.3 * te, RUB.tread);
      add(r, 0.3 * te, RUB.tread);
    } else {
      // הסוליה: שני חריצים היקפיים — רצועות כהות (בלי דפנות: אין סדקים בין הרצועות)
      const gx = T.gx * h, gw = T.gw * h;
      add(r, -gx - gw, RUB.groove);
      add(r, -gx + gw, RUB.tread);
      add(r, gx - gw, RUB.groove);
      add(r, gx + gw, RUB.tread);
    }
    // הצד החיצוני: כתף בשתי רצועות, הדופן (כמעט שטוחה — עליה הכיתוב), בליטה, ומגן השפה שיורד אל מאחורי החישוק
    const y1 = r - shd, y2 = rimR + sw * 0.34, xs = 0.985 * h;
    add(r, te, ao(RUB.tread, 1, 0.8));
    if (!T.lugs) add(r - shd * 0.34, te + (h - te) * 0.62, ao(RUB.side, 0.7, 1.25));
    add(y1, xs, T.white ? ao(RUB.side, 1.1, 1) : ao(RUB.side, 0.85, 1.05), true);
    add(y2, h, ao(RUB.side, 1.25, 0.55), true);
    add(rimR + 0.012, xl + 0.006, ao(RUB.low, 0.6, 0.3));
    add(rimR - 0.004, xl - 0.012, RUB.low);
    if (T.text) sideText(B, y2 + (y1 - y2) * (T.lugs ? 0.1 : 0.24), y2 + (y1 - y2) * (T.lugs ? 0.62 : 0.78), (rho) => h + ((xs - h) * (rho - y2)) / (y1 - y2), T.text === 2 ? RUB.markW : RUB.mark);
  } else if (lv === 1) {
    add(rimR - 0.004, -0.8 * h, RUB.side);
    add(rimR + sw * 0.5, -h, RUB.tread);
    add(r, -te, RUB.tread);
    add(r, te, ao(RUB.side, 0.75, 1.15));
    add(rimR + sw * 0.5, h, ao(RUB.side, 1.15, 0.4));
    add(rimR - 0.004, xl - 0.006, RUB.side);
  } else {
    add(rimR - 0.004, -0.85 * h, RUB.tread);
    add(r, -0.7 * h, RUB.tread);
    add(r, 0.7 * h, ao(RUB.side, 0.9, 0.55));
    add(rimR - 0.004, xl - 0.006, RUB.side);
  }
  // הסוליה של צמיג השטח: גושים מתחלפים (צבע) — רק ברמה המלאה
  const att = T.lugs && lv === 0 ? (i, k) => (i >= 1 && i <= 3 && (k + (i === 2 ? 1 : 0)) % 2 ? RUB.groove : A[i]) : A;
  lathe(B, P, seg, att, hard, T.lugs ? Math.PI / seg : 0);
  if (T.lugs && lv === 0) shoulderLugs(B, r, h, te, shd, sw, T.lugs);
}

// גושי שטח בכתף החיצונית: גוש קצר וגוש ארוך לסירוגין, בולטים מעל הכתף והדופן, עם צל בין הגושים
function shoulderLugs(B, r, h, te, shd, sw, n) {
  const up = 0.011;
  for (let k = 0; k < n; k++) {
    const ang = ((k + 0.5) / n) * TAU, long = k % 2 === 0;
    const al = (0.6 * TAU) / n / 2; // חצי הרוחב הזוויתי
    const xIn = te * (long ? 0.42 : 0.66), xEdge = te + (h - te) * 0.6, xSide = h * 0.995 + up * 0.45;
    const rTop = r + up * 0.3, rEdge = r - shd * 0.42 + up * 0.3, rLow = r - shd - sw * (long ? 0.13 : 0.02);
    const a0 = ang - al, a1 = ang + al, mid = P3(0, 1, ang);
    const lt = sh(RUB.lug, 1.3), dk = sh(RUB.lug, 0.55);
    quadF(B, [P3(xIn, rTop - 0.003, a0), P3(xEdge, rTop, a0), P3(xEdge, rTop, a1), P3(xIn, rTop - 0.003, a1)], RUB.lug, mid);
    quadF(B, [P3(xEdge, rTop, a0), P3(xSide, rEdge, a0), P3(xSide, rEdge, a1), P3(xEdge, rTop, a1)], lt, [1, mid[1], mid[2]]);
    quadF(B, [P3(xSide, rEdge, a0), P3(xSide * 0.985, rLow, a0), P3(xSide * 0.985, rLow, a1), P3(xSide, rEdge, a1)], [lt, dk, dk, lt], [1, 0, 0]);
    for (const [aa, s2] of [[a0, -1], [a1, 1]]) {
      const tg = [0, -Math.sin(aa) * s2, Math.cos(aa) * s2];
      quadF(B, [P3(xEdge, rTop, aa), P3(xSide, rEdge, aa), P3(h * 0.96, r - shd - 0.004, aa), P3(xEdge * 0.98, r - 0.012, aa)], RUB.groove, tg);
    }
  }
}

// ---------- החישוק ----------
// השפה והתוף: מאחורי השפה (בתוך הצמיג) → קצה השפה → פני השפה → מדרגה כהה → התוף הפנימי (מתכהה לעומק) עד הגב
function rimLathe(B, rimR, xl, h, lipA, seg, lv, lipW = 0.012) {
  if (lv === 0) {
    const P = [[rimR + 0.008, xl - 0.004], [rimR + 0.002, xl + 0.007], [rimR - lipW, xl + 0.006], [rimR - lipW - 0.006, xl - 0.008], [rimR - lipW - 0.018, -0.6 * h]];
    lathe(B, P, seg, [sh(lipA, 0.75), lipA, ao(lipA, 0.7, 0.35), ao(MET.barrel, 0.95, 0.12)], new Set([1, 2, 3]));
  } else if (lv === 1) {
    lathe(B, [[rimR + 0.005, xl], [rimR - 0.018, xl + 0.003], [rimR - 0.03, xl - 0.04]], seg, [lipA, ao(MET.barrel, 0.6, 0.2)], new Set([1]));
  } else {
    lathe(B, [[rimR + 0.004, xl], [rimR - 0.018, xl + 0.002]], seg, [lipA]);
  }
}

// מגן האבק, דו־צדדי: מאחורי הבלם, וגם סוגר את הגלגל מהצד הפנימי (רואים אותו מתחת לרכב ובטרקטורון). הרדיוס — מעבר לתוף
function backPlate(B, rimR, sw, h, x) { if (x != null) fan(B, x, rimR * 1.04, 8, MET.back, 1); fan(B, -0.93 * h, (rimR + 0.2 * sw) * 1.09, 8, MET.back, -1); }
// דיסק הבלם (מסתובב עם הגלגל — נכון) ומגן האבק הכהה מאחור. הצבע של הדיסק: בהיר בחוץ, מוצל ליד הטבור
function brake(B, rimR, sw, f, xd, h, seg, dt = 1) {
  const rd = rimR * f, ri = rd * 0.5;
  lathe(B, [[rd, xd], [ri, xd]], seg, [ao(MET.disc, 1.1 * dt, 0.5 * dt)]);
  backPlate(B, rimR, sw, h, Math.min(xd - 0.02, -0.5 * h));
}

// הטבור והמכסה: פני הטבור (מוצלות בשוליים) → טבעת → המכסה (קמור, בלי סמל)
function hub(B, hubR, capR, xh, st, seg, lv) {
  const cap = st.cap || FIN.black, ring = st.ring || FIN.black, face = st.hubF || st.face || st.lipF;
  if (lv === 0) {
    lathe(B, [[hubR, xh - 0.004], [capR + 0.006, xh], [capR, xh + 0.011], [0, xh + 0.015]], seg, [ao(face, 0.6, 0.85), ring, cap], new Set([1, 2]));
  } else {
    lathe(B, [[hubR, xh - 0.01], [capR, xh + 0.004], [0, xh + 0.016]], seg, [sh(face, 0.75), cap], new Set([1]));
  }
}

// ---------- החישורים לפי הסגנון ----------
function spokes(B, st, rimR, xl, xh, hubR, lv) {
  const sp = st.sp, n = sp.n;
  const rIn = rimR - 0.013; // הקצה הפנימי של פני השפה
  const r0 = hubR * 0.86;
  const xE = xl - 0.001;
  const xAt = (t) => (xh - 0.002) + (xE - xh + 0.002) * Math.pow(t, sp.pw || 1.5);
  const rAt = (t) => r0 + (rIn - r0) * t;
  const steps = lv === 0 ? sp.st || 2 : 1;
  const ts = (a, b, m) => { const o = []; for (let i = 0; i <= m; i++) o.push(a + ((b - a) * i) / m); return o; };
  const o = { face: st.face, side: st.side, bev: st.bev || st.face, th: sp.th, bw: lv === 0 ? sp.bw : 0, bd: lv === 0 ? sp.bd : 0, topOnly: lv > 0, k0: 0.62 };
  const mk = (phi, t, w) => ({ phi, rho: rAt(t), x: lv === 0 ? xAt(t) : xh + (xl - 0.01 - xh) * t, w });
  for (let k = 0; k < n; k++) {
    const phi = (k / n) * TAU;
    if (sp.kind === 'single') {
      spoke(B, ts(0, 1, steps).map((t) => mk(phi, t, rimR * (sp.wH + (sp.wL - sp.wH) * t))), o);
    } else if (sp.kind === 'mesh') {
      // רשת: שתי סדרות חישורים נטויות שמצטלבות (הסדרה השנייה עמוקה מעט יותר — בלי הבהוב בהצטלבות)
      for (const sg of [-1, 1]) spoke(B, ts(0, 1, steps).map((t) => { const q = mk(phi + sg * (TAU / n) * (0.95 * t - 0.2), t, rimR * (sp.wH + (sp.wL - sp.wH) * t)); if (sg > 0) q.x -= 0.004; return q; }), o);
    } else if (sp.kind === 'swirl') {
      // טורבינה: להבים מעוקלים שנפתחים אל השפה
      spoke(B, ts(0, 1, steps).map((t) => mk(phi + 0.62 * t * t + 0.1 * t, t, rimR * (sp.wH + (sp.wL - sp.wH) * t))), o);
    } else if (sp.kind === 'twin') {
      // זוג חישורים: צמודים בטבור, נפרדים אל השפה
      for (const sg of [-1, 1]) spoke(B, ts(0, 1, steps).map((t) => mk(phi + (sg * rimR * (0.065 + sp.gap * t)) / rAt(t), t, rimR * (sp.wH + (sp.wL - sp.wH) * t))), o);
    } else {
      // חישור Y: גזע מהטבור עד ~45%, ומשם שני ענפים אל השפה
      spoke(B, [0, 0.46].map((t) => mk(phi, t, rimR * sp.wH * (1 - 0.1 * t))), { ...o, k0: 0.6 });
      for (const sg of [-1, 1]) {
        spoke(B, ts(0.36, 1, steps).map((t) => { const u = (t - 0.36) / 0.64; return mk(phi + (sg * rimR * (0.035 + sp.gap * u)) / rAt(t), t, rimR * sp.wL * (1 - 0.1 * u)); }), { ...o, k0: 0.8 });
      }
    }
  }
}

// ---------- חישוקי "דיסק" (בלי חישורים) ----------
function cover(B, st, r, rimR, xl, h, seg, lv) {
  const kind = st.cover;
  const rIn = rimR - 0.013;
  if (st.draw) { st.draw({ B, st, r, rimR, rIn, xl, h, seg, lv, lathe, fan, hex, bolt, spoke, hub, brake, quadF, triF, P3, sh, ao, MET, FIN, TAU }); return; } // r9-cars-c: חישוק שמצויר ב-looks_c
  if (kind === 'aero') {
    // כיסוי אוויר של חשמלית: דיסקה קמורה כהה ועליה 7 להבים כסופים רחבים בעובי אמיתי, ומכסה
    const xf = xl - 0.012, X = (rho) => xf + 0.014 * (1 - (rho / rIn) ** 2);
    if (lv === 2) { lathe(B, [[rIn, xl - 0.004], [rIn * 0.5, xf + 0.006], [0, xf + 0.012]], 10, (i, k) => (i ? FIN.aeroL : sh(FIN.aeroL, k % 2 ? 0.3 : 0.9))); return; }
    lathe(B, [[rIn, xf - 0.004], [0, xf + 0.012]], lv === 0 ? seg : 12, [ao(FIN.aero, 0.6, 1.1)]);
    const nb = 7, steps = lv === 0 ? 2 : 1, up = 0.009;
    for (let k = 0; k < nb; k++) {
      const a0 = (k / nb) * TAU, S = [];
      for (let s = 0; s <= steps; s++) {
        const t = s / steps, rho = rIn * (0.2 + 0.79 * t), ang = a0 + 0.36 * t, w = rIn * (0.05 + 0.2 * t) / rho, x = X(rho) + up * (1 - 0.35 * t);
        S.push([P3(x, rho, ang - w), P3(x, rho, ang + w * 0.55), P3(x - up, rho, ang - w - 0.012 / rho), P3(x - up, rho, ang + w * 0.55 + 0.004 / rho)]);
      }
      for (let s = 0; s < steps; s++) {
        const A = S[s], C = S[s + 1];
        quadF(B, [A[0], A[1], C[1], C[0]], FIN.aeroL, [1, 0, 0]);
        if (lv) continue;
        quadF(B, [A[2], A[0], C[0], C[2]], sh(FIN.aeroL, 0.5), sub(A[0], A[1]));
        quadF(B, [A[1], A[3], C[3], C[1]], sh(FIN.aeroL, 0.3), sub(A[1], A[0]));
      }
    }
    const xc = xf + 0.014 + up;
    if (lv === 0) lathe(B, [[rIn * 0.25, xc - 0.008], [rIn * 0.21, xc + 0.004], [0, xc + 0.007]], 8, [FIN.aeroL, FIN.aeroL], new Set([1]));
    else fan(B, xc, rIn * 0.2, 8, FIN.aeroL, 1);
    return;
  }
  if (kind === 'disc') {
    // דיסק כרום: צלחת קמורה מלוטשת עם מדרגה, 12 חריצי אוורור בשוליים ומכסה מרכזי (הגימור צובע את הצלחת; כסף — כרום)
    const a = st.paint === FIN.silver ? MET.chrome : st.paint, x0 = xl - 0.008;
    if (lv === 2) { lathe(B, [[rIn, x0], [rIn * 0.55, x0 + 0.02], [0, x0 + 0.03]], 10, [ao(a, 0.7, 1), a]); return; }
    if (st.holes && lv) lathe(B, [[rIn, x0 - 0.002], [rIn * 0.6, x0 + 0.016], [rIn * 0.24, x0 + 0.036], [0, x0 + 0.05]], 12, [ao(a, 0.5, 1), ao(a, 0.6, 0.95), a], new Set([1, 2])); // r9-cars-c: רמת הביניים בפחות טבעות
    else lathe(B, [[rIn, x0 - 0.004], [rIn * 0.9, x0 + 0.004], [rIn * 0.62, x0 + 0.012], [rIn * 0.58, x0 + 0.026], [rIn * 0.24, x0 + 0.034], [rIn * 0.21, x0 + 0.046], [0, x0 + 0.05]], lv === 0 ? seg + 4 : 12, [ao(a, 0.5, 1), a, ao(a, 0.55, 0.9), a, ao(a, 0.6, 1), a], new Set([2, 3, 4, 5]));
    const nh = (lv && st.holes ? 9 : st.holes) || 12, hk = 12 / nh; // holes — דיסק עם יותר חורים (looks_c)
    for (let k = 0; k < nh; k++) { const c = (k / nh) * TAU, r0 = rIn * 0.68, r1 = rIn * 0.86, X = (q) => x0 + 0.0125 - 0.0085 * ((q / rIn - 0.62) / 0.28); quadF(B, [P3(X(r0), r0, c - 0.05 * hk), P3(X(r0), r0, c + 0.05 * hk), P3(X(r1), r1, c + 0.075 * hk), P3(X(r1), r1, c - 0.075 * hk)], MET.hole, [1, 0, 0]); }
    return;
  }
  // פלדה מוטבעת: קיר עמוק מהשפה → טבעת (עם חורים) → מדרגה מורמת → אזור הטבור. הצל בפינות אפוי.
  const paint = st.paint ? st.paint : kind === 'steel' ? FIN.white : kind === 'van' ? FIN.steel : FIN.truck;
  const big = kind === 'truck' || kind === 'bus';
  const xr = xl - (big ? 0.085 : 0.05); // עומק הטבעת
  const rr0 = rIn - 0.012, rr1 = rimR * (big ? 0.52 : 0.6);
  const xc = xr + (big ? 0.036 : 0.026); // המרכז המורם
  const rc = rimR * (big ? 0.42 : 0.5);
  if (lv === 0) {
    lathe(B, [[rIn - 0.002, xl - 0.004], [rr0 - 0.01, xr], [rr1 + 0.01, xr + 0.004], [rc, xc], [rc * 0.5, xc]], seg,
      [ao(paint, 0.72, 0.3), ao(paint, 0.55, 0.95), ao(paint, 0.7, 1), kind === 'van' || kind === 'truck' ? ao(paint, 1, 0.7) : null], new Set([1, 2, 3]));
  } else if (lv === 1) {
    lathe(B, [[rIn, xl + 0.003], [rr0, xr], [rr1, xr], [rc, xc], [rc * 0.6, xc]], seg, [ao(paint, 0.7, 0.35), ao(paint, 0.55, 0.95), paint, paint], new Set([1, 2]));
  } else {
    // רחוק: קערה אחת בגוון החישוק, והמרכז (כרום בפלדה הקלאסית)
    const ca = kind === 'steel' || kind === 'bus' ? MET.chrome : sh(paint, 0.6);
    lathe(B, [[rIn, xl + 0.003], [rc, xc], [0, xc + 0.02]], 10, (i, k) => (i ? ca : kind === 'steel' || k % 2 === 0 ? ao(paint, 0.55, 0.95) : sh(paint, 0.22)), new Set([1]));
    return;
  }
  // חורים (אוורור / ידיות): שפה בהירה בצד הפנימי, ובתוכה פתח כהה — נראה כעומק
  const nh = kind === 'truck' ? 10 : kind === 'bus' ? 8 : kind === 'van' ? 8 : 6;
  const rh = (rr0 + rr1) / 2 - 0.002, hw = (rr0 - rr1) * (big ? 0.33 : 0.34), ha = (TAU / nh) * (big ? 0.23 : 0.27);
  const hs = lv === 0 ? 6 : 4;
  for (let k = 0; k < nh; k++) {
    const ang = ((k + 0.5) / nh) * TAU;
    for (const [g, dr, dx, a] of kind === 'steel' && lv === 0 ? [[1.22, -0.002, 0.0042, sh(paint, 1.05)], [1, 0.0015, 0.0056, MET.hole]] : [[1, 0, 0.0048, MET.hole]]) {
      const P = [];
      for (let s = 0; s < hs; s++) { const t = (s / hs) * TAU; P.push(P3(xr + dx, rh + dr + Math.cos(t) * hw * g, ang + Math.sin(t) * ha * g)); }
      for (let s = 1; s < hs - 1; s++) triF(B, P[0], P[s], P[s + 1], a, [1, 0, 0]);
    }
  }
  const lugs = st.lugs;
  const rl = rc * (big ? 0.76 : 0.7), rn = Math.min(0.017, Math.max(0.01, rimR * 0.055));
  if (kind === 'steel') {
    // צלחת כרום ("dog dish") מכסה את כל המרכז
    const R = rimR * 0.6;
    if (lv === 0) lathe(B, [[R + 0.002, xc - 0.014], [R, xc + 0.006], [R * 0.82, xc + 0.03], [R * 0.45, xc + 0.045], [0, xc + 0.048]], 18, [ao(MET.chrome, 0.2, 0.8), MET.chrome, MET.chrome, MET.chrome], new Set([1]));
    else lathe(B, [[R, xc + 0.004], [R * 0.7, xc + 0.034], [0, xc + 0.046]], 12, [MET.chrome, MET.chrome]);
    return;
  }
  if (kind === 'bus') {
    // כיסוי טבור מבריק (כיפה) מעל האומים
    const R = rc * 0.98;
    if (lv === 0) lathe(B, [[R, xc], [R * 0.96, xc + 0.03], [R * 0.6, xc + 0.075], [R * 0.3, xc + 0.085], [0, xc + 0.088]], 20, [ao(MET.chrome, 0.4, 1), MET.chrome, MET.chrome, MET.chrome], new Set([1]));
    else lathe(B, [[R, xc], [R * 0.6, xc + 0.07], [0, xc + 0.085]], 10, [MET.chrome, MET.chrome]);
    return;
  }
  // van / truck: אומים חשופים סביב טבור מרכזי
  if (lv === 0) for (let k = 0; k < lugs; k++) bolt(B, rl, (k / lugs) * TAU, rn, xc, MET.nut);
  else for (let k = 0; k < lugs; k++) { const c = P3(xc + 0.006, rl, (k / lugs) * TAU); triF(B, [c[0], c[1] - rn, c[2] - rn], [c[0], c[1] + rn, c[2]], [c[0], c[1] - rn, c[2] + rn], MET.nutDark, [1, 0, 0]); }
  if (kind === 'truck') {
    // הטבור הבולט (כמו גלגל קדמי של משאית): צווארון, גליל ומכסה עם שפה
    const R = rl - rn * 1.75;
    if (lv === 0) lathe(B, [[R, xc], [R * 0.92, xc + 0.05], [R * 0.7, xc + 0.06], [0, xc + 0.064]], 14, [ao(MET.hat, 0.45, 1.1), sh(MET.nut, 0.6), sh(MET.nut, 0.85)], new Set([1, 2]));
    else lathe(B, [[R, xc], [R * 0.8, xc + 0.06], [0, xc + 0.065]], 8, [MET.hat, FIN.truck]);
  } else {
    // ואן: מכסה מרכזי שחור
    const R = rl - rn * 1.6;
    lathe(B, [[R, xc], [R * 0.9, xc + 0.016], [0, xc + 0.02]], lv === 0 ? 12 : 8, [FIN.black, FIN.black], new Set([1]));
  }
}

// ---------- אופנוע / קטנוע: גלגל דו־צדדי ----------
// צמיג בפרופיל עגול, חישוק (שפה משני הצדדים, תוף פנימי), 5 זוגות חישורים (קטנוע: 5 בודדים), טבור, ושני דיסקי בלם מחוררים
function makeMoto(B, r, tw, lv, cs = null) { // cs — ['c', חישוק, גימור, …] של המוסך
  const h = tw / 2, big = tw > 0.15, rimR = r * (big ? 0.75 : 0.67), sw = r - rimR, lx = h * 0.66;
  const seg = lv === 0 ? 24 : lv === 1 ? 12 : 10;
  const cf = cs && cs[1] ? FINISH[cs[2]] || FINISH.silver : null, id = cf ? cs[1] : '';
  const face = cf ? cf.face : big ? FIN.graph : FIN.silver, side = cf ? cf.side : big ? FIN.graphD : FIN.silverD, lipF = cf ? cf.lip : big ? FIN.mach : FIN.silver;
  const mir = (H) => [...H.map(([a, x]) => [a, -x]), ...H.slice().reverse()]; // פרופיל סימטרי מ-‎-x אל ‎+x
  if (lv === 2) {
    lathe(B, [[rimR, -lx], [r, -h * 0.5], [r, h * 0.5], [rimR, lx]], seg, [RUB.side, RUB.tread, RUB.side]);
    for (const s of [-1, 1]) lathe(B, s > 0 ? [[rimR, lx], [0, 0.03]] : [[0, -0.03], [rimR, -lx]], seg, s > 0 ? [ao(lipF, 0.8, 0.25)] : [ao(lipF, 0.25, 0.8)]);
    return;
  }
  const half = lv === 0
    ? [[rimR + 0.002, lx], [rimR + sw * 0.5, h * 0.97], [r - sw * 0.24, h * 0.86], [r - sw * 0.05, h * 0.46], [r, h * 0.09]]
    : [[rimR + 0.002, lx], [r - sw * 0.12, h * 0.72]];
  const hA = lv === 0 ? [ao(RUB.side, 0.45, 1.15), ao(RUB.side, 1.15, 0.8), RUB.tread, sh(RUB.tread, 1.15)] : [ao(RUB.side, 0.5, 1)];
  const flip = (a) => (Array.isArray(a) ? [a[1], a[0]] : a);
  lathe(B, mir(half), seg, [...hA, lv === 0 ? RUB.groove : RUB.tread, ...hA.slice().reverse().map(flip)]);
  // החישוק: פני השפה (משני הצדדים) והתוף הפנימי — פונה אל הציר
  const rl = rimR - (lv === 0 ? 0.014 : 0.018);
  if (lv === 0) lathe(B, [[rimR + 0.004, lx], [rl, lx + 0.004], [rl - 0.008, lx * 0.35], [rl - 0.008, -lx * 0.35], [rl, -lx - 0.004], [rimR + 0.004, -lx]], seg, [lipF, ao(side, 1.1, 0.5), sh(side, 0.45), ao(side, 0.5, 1.1), lipF], new Set([1, 4]));
  else lathe(B, [[rimR + 0.004, lx], [rl, lx + 0.004], [rl, -lx - 0.004], [rimR + 0.004, -lx]], seg, [lipF, sh(side, 0.7), lipF], new Set([1, 2]));
  const hubR = rimR * 0.25, hx = h * 0.42;
  const n = id === 'ten' ? 10 : id === 'star' ? 3 : 5, wk = id === 'ten' ? 0.62 : id === 'star' ? 2.3 : id === 'five' ? 1.5 : 1;
  if (cs && cs[4] > 1) for (const s of [1, -1]) { const a = M(cs[4] > 2 ? '#d8202a' : '#f2b705', 0, 0.55); lathe(B, s > 0 ? [[rimR + 0.012, lx + 0.003], [rimR + 0.004, lx + 0.004]] : [[rimR + 0.004, -lx - 0.004], [rimR + 0.012, -lx - 0.003]], seg, [a]); }
  if (id === 'disc') for (const s of [1, -1]) { // דיסק מלא משני הצדדים
    const a = cf === FINISH.silver ? MET.chrome : face, P = [[rl - 0.002, lx * 0.5], [rl * 0.7, lx * 0.5 + 0.012], [hubR, lx * 0.5 + 0.014]];
    lathe(B, s > 0 ? P : P.map(([q, x]) => [q, -x]).reverse(), seg, [ao(a, 0.7, 1), a]);
  }
  for (let k = 0; k < (id === 'disc' ? 0 : n); k++) {
    const phi = (k / n) * TAU;
    for (const sg of lv === 0 && big && (!id || id === 'five') ? [-1, 1] : [0]) {
      const w0 = (big ? 0.013 : 0.02) * wk, w1 = (big ? 0.011 : 0.017) * wk;
      const sc = (t) => { const rho = hubR * 0.8 + (rl - 0.004 - hubR * 0.8) * t; return { phi: phi + (sg * (0.016 + 0.036 * t)) / rho, rho, x: 0.017 - 0.003 * t, w: w0 + (w1 - w0) * t }; };
      if (lv === 0) spoke(B, [sc(0), sc(0.5), sc(1)], { face, side, bev: face, th: 0.03, bw: 0, bd: 0, k0: 0.7, square: true });
      else { const a = sc(0), b = sc(1); a.w *= 1.5; b.w *= 1.5; for (const s of [1, -1]) { const X = (q, t) => P3(s * 0.017, q.rho, q.phi + t / q.rho); quadF(B, [X(a, -a.w), X(a, a.w), X(b, b.w), X(b, -b.w)], face, [s, 0, 0]); } }
    }
  }
  const hs = lv === 0 ? 14 : 6;
  lathe(B, lv === 0 ? [[hubR * 0.45, hx + 0.012], [hubR, hx], [hubR, -hx], [hubR * 0.45, -hx - 0.012]].reverse() : [[hubR * 0.5, -hx], [hubR, 0], [hubR * 0.5, hx]], hs, lv === 0 ? [side, ao(face, 0.7, 0.7), side] : [side, side], lv === 0 ? new Set([1, 2]) : null);
  for (const s of [1, -1]) hex(B, 0, 0, hubR * 0.47, s * (hx + 0.0115), MET.nutDark, lv === 0 ? 8 : 5, s); // קצה הציר
  // דיסקי הבלם: טבעת לכל צד (פנים וגב), עם חורים
  const rd = rimR * (big ? 0.68 : 0.62), ri = rd * 0.62, xd = Math.min(hx + 0.012, h * 0.62);
  if (lv === 0) for (const s of [1, -1]) {
    lathe(B, s > 0 ? [[rd, xd], [ri, xd]] : [[ri, -xd], [rd, -xd]], 20, [s > 0 ? ao(MET.disc, 1, 0.75) : ao(MET.disc, 0.75, 1)]);
    lathe(B, s > 0 ? [[ri, xd - 0.004], [rd, xd - 0.004]] : [[rd, -xd + 0.004], [ri, -xd + 0.004]], 12, [sh(MET.disc, 0.35)]);
    for (let k = 0; k < 10; k++) for (const q of [0, 1]) {
      const rr = ri + (rd - ri) * (q ? 0.7 : 0.32), a0 = ((k + q * 0.5) / 10) * TAU, d = 0.0052, x = s * (xd + 0.0012);
      triF(B, P3(x, rr + d, a0), P3(x, rr - d * 0.6, a0 - d / rr), P3(x, rr - d * 0.6, a0 + d / rr), MET.hole, [s, 0, 0]);
    }
  }
}

// ---------- אופניים: צמיג דק, חישוק אלומיניום, 24 חישורי תיל מוצלבים בין שתי אוגני הטבור, טבור ----------
function makeBicycle(B, r, tw, lv) {
  const h = tw / 2, rimR = r * 0.915;
  const seg = lv === 0 ? 32 : lv === 1 ? 12 : 10;
  if (lv === 2) {
    lathe(B, [[rimR, -h], [r, -h * 0.3], [r, h * 0.3], [rimR, h]], seg, [RUB.side, RUB.tread, RUB.side]);
    lathe(B, [[rimR, h], [rimR - 0.012, 0], [rimR, -h]], seg, [FIN.silver, FIN.silver]);
    return;
  }
  if (lv === 0) lathe(B, [[rimR, -h * 0.7], [rimR + (r - rimR) * 0.5, -h], [r, -h * 0.35], [r, h * 0.35], [rimR + (r - rimR) * 0.5, h], [rimR, h * 0.7]], seg, [ao(RUB.side, 0.8, 1.5), RUB.side, RUB.tread, RUB.side, ao(RUB.side, 1.5, 0.8)]);
  else lathe(B, [[rimR, -h * 0.7], [r, -h * 0.4], [r, h * 0.4], [rimR, h * 0.7]], seg, [RUB.side, RUB.tread, RUB.side]);
  lathe(B, [[rimR + 0.002, h * 0.72], [rimR - 0.017, h * 0.6], [rimR - 0.024, 0], [rimR - 0.017, -h * 0.6], [rimR + 0.002, -h * 0.72]], seg, [FIN.mach, FIN.silver, FIN.silver, FIN.mach], new Set([1, 3]));
  // חישורים: מנסרה משולשת דקה, מתחלפים בין שני האוגנים ונוטים משיקית (הצלבה)
  const n = lv === 0 ? 24 : 8, w = lv === 0 ? 0.0021 : 0.003, fr = 0.022, fx = 0.03;
  for (let k = 0; k < n; k++) {
    const s = k % 2 ? 1 : -1, a1 = (k / n) * TAU, a0 = a1 + (k % 4 < 2 ? 1 : -1) * 1.1;
    const p0 = P3(s * fx, fr, a0), p1 = P3(0, rimR - 0.02, a1), rd = norm(sub(p1, p0)), t = norm([0, -rd[2], rd[1]]);
    const u = norm([rd[1] * t[2] - rd[2] * t[1], rd[2] * t[0] - rd[0] * t[2], rd[0] * t[1] - rd[1] * t[0]]);
    const C = [[1, 0], [-0.5, 0.87], [-0.5, -0.87]].map(([a, b]) => [0, 1, 2].map((q) => (u[q] * a + t[q] * b) * w));
    for (let i = 0; i < 3; i++) {
      const c = C[i], d = C[(i + 1) % 3], ad = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
      quadF(B, [ad(p0, c), ad(p0, d), ad(p1, d), ad(p1, c)], FIN.mach, ad(c, d));
    }
  }
  if (lv === 0) lathe(B, [[0.006, -0.042], [0.026, -0.032], [0.013, -0.022], [0.013, 0.022], [0.026, 0.032], [0.006, 0.042]], 10, [FIN.silverD, FIN.silver, FIN.silverD, FIN.silver, FIN.silverD]);
}

// ---------- טרקטור (r5-farm): גלגל דו־צדדי (בלי היפוך לצד שמאל, כדי שהשברונים יפנו קדימה בשני הצדדים) ----------
// סוליה חקלאית: זיזים אלכסוניים גבוהים משני הצדדים, לסירוגין, החוד במרכז ובכיוון הנסיעה; חישוק צהוב עמוק עם צלחת, אומים ומשקולת
const TRY = M('#f2b705', 0.05, 0.36), TRD = M('#2a2c2e', 0.3, 0.5);
function makeTractor(B, r, tw, lv) {
  const h = tw / 2, up = r * 0.062, rc = r - up, rimR = r * 0.6, sw = rc - rimR, seg = lv === 0 ? 24 : lv === 1 ? 16 : 12;
  const mir = (H) => [...H.map(([a, x]) => [a, -x]), ...H.slice().reverse()], flip = (a) => (Array.isArray(a) ? [a[1], a[0]] : a);
  const two = (H, A, n, hard) => { // אותו פרופיל בשני הצדדים, פונה החוצה
    lathe(B, H, n, A, hard);
    lathe(B, H.map(([a, x]) => [a, -x]).reverse(), n, A.slice().reverse().map(flip), hard && new Set([...hard].map((i) => H.length - 1 - i)));
  };
  if (lv === 2) {
    lathe(B, mir([[rimR, h * 0.8], [rc, h * 0.95], [r - up * 0.3, h * 0.5]]), seg, [RUB.side, RUB.tread, RUB.groove, RUB.tread, RUB.side]);
    two([[rimR, h * 0.8], [rimR * 0.8, h * 0.35], [0, h * 0.5]], [ao(TRY, 1, 0.55), ao(TRY, 0.75, 1)], 12);
    return;
  }
  // הגוף: דופן בולטת, כתף, סוליה כהה בין הזיזים
  const wall = lv === 0 ? [[rimR - 0.004, h * 0.72], [rimR + sw * 0.4, h], [rc - sw * 0.16, h * 0.95], [rc, h * 0.72]] : [[rimR - 0.004, h * 0.75], [rimR + sw * 0.45, h], [rc, h * 0.75]];
  const wA = lv === 0 ? [ao(RUB.side, 0.45, 1.2), ao(RUB.side, 1.2, 0.8), ao(RUB.side, 0.7, 0.4)] : [ao(RUB.side, 0.5, 1.2), ao(RUB.side, 1.1, 0.5)];
  lathe(B, mir(wall), seg, [...wA, sh(RUB.groove, 1.4), ...wA.slice().reverse().map(flip)]);
  // הזיזים: חתכים לאורך x — [x, הרדיוס העליון, הסטת הזווית]
  const n = lv === 0 ? 18 : 14, dA = 0.36, wI = 0.036, wO = 0.056; // חצי רוחב הזיז (מטר), במרכז ובכתף
  const lug = M('#36373a', 0, 0.82), hi = sh(lug, 1.35), lo = sh(RUB.lug, 0.4);
  for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
    const a0 = ((k + (s > 0 ? 0.5 : 0)) / n) * TAU;
    const S = (lv === 0 ? [[0.03, r, 0], [0.5, r, 0.5], [0.93, r - up * 0.25, 1]] : [[0.03, r, 0], [0.95, r - up * 0.2, 1]]).map(([x, R, t]) => {
      const w = (wI + (wO - wI) * t) / r, a = a0 + dA * t, X = s * x * h;
      return { l: P3(X, R, a - w), r: P3(X, R, a + w), bl: P3(X, rc - 0.012, a - w * 1.25), br: P3(X, rc - 0.012, a + w * 1.25), a, w, X };
    });
    for (let i = 0; i < S.length - 1; i++) {
      const A = S[i], C = S[i + 1], m = P3(0, 1, (A.a + C.a) / 2), tg = [0, -m[2], m[1]];
      quadF(B, [A.l, A.r, C.r, C.l], i === S.length - 2 ? [lug, lug, hi, hi] : lug, m);
      if (lv) continue;
      quadF(B, [A.bl, A.l, C.l, C.bl], [lo, lug, lug, lo], [0, -tg[1], -tg[2]]);
      quadF(B, [A.r, A.br, C.br, C.r], [lug, lo, lo, lug], tg);
    }
    // הקצה הפנימי, והקצה החיצוני שיורד על הדופן
    const I = S[0], O = S[S.length - 1], rl = rc - sw * 0.3, e0 = P3(s * h * 1.015, rl, O.a - O.w * 0.8), e1 = P3(s * h * 1.015, rl, O.a + O.w * 0.8);
    if (!lv) quadF(B, [I.l, I.r, I.br, I.bl], [lug, lug, lo, lo], [-s, 0, 0]);
    quadF(B, [O.l, O.r, e1, e0], [hi, hi, lo, lo], [s, 0.01, 0]);
    if (!lv) for (const [p, e, sg] of [[O.l, e0, -1], [O.r, e1, 1]]) { const a = O.a + sg * O.w * 1.2; triF(B, p, e, P3(s * h * 0.9, rc - sw * 0.1, a), lo, [0, -Math.sin(a) * sg, Math.cos(a) * sg]); }
  }
  // החישוק: שפה, מדרגה, תוף עמוק, צלחת קמורה וטבור
  const L = h * 0.76;
  if (lv === 1) { two([[rimR + 0.006, L], [rimR - 0.035, L], [rimR * 0.8, h * 0.28], [rimR * 0.5, h * 0.42], [0, h * 0.46]], [TRY, ao(TRY, 0.8, 0.4), ao(TRY, 0.6, 1), TRD], 14, new Set([1, 2, 3])); return; }
  two([[rimR + 0.008, L - 0.01], [rimR + 0.004, L + 0.008], [rimR - 0.026, L + 0.006], [rimR - 0.045, L - 0.03], [rimR * 0.8, h * 0.26], [rimR * 0.54, h * 0.4], [rimR * 0.5, h * 0.4]],
    [sh(TRY, 0.8), TRY, ao(TRY, 0.95, 0.75), ao(TRY, 0.7, 0.32), ao(TRY, 0.5, 1), TRY], 18, new Set([1, 2, 3, 4, 5]));
  two([[rimR * 0.52, h * 0.4], [rimR * 0.2, h * 0.42], [rimR * 0.18, h * 0.62], [0, h * 0.64]], [ao(TRY, 0.8, 0.6), ao(TRD, 0.6, 1.2), TRD], 14, new Set([1, 2]));
  for (const s of [-1, 1]) for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    hex(B, rimR * 0.36, a, rimR * 0.034, s * (h * 0.42 + 0.012), MET.nut, 6, s);
    // חורי הצלחת — בין הטבור לתוף
    const c = a + TAU / 16, R0 = rimR * 0.6, R1 = rimR * 0.73, X = (q) => s * (h * (0.4 - 0.14 * ((q / rimR - 0.54) / 0.26)) + 0.004);
    quadF(B, [P3(X(R0), R0, c - 0.09), P3(X(R0), R0, c + 0.09), P3(X(R1), R1, c + 0.11), P3(X(R1), R1, c - 0.11)], MET.hole, [s, 0, 0]);
  }
}

// ---------- הקליפר (נייח — לא חלק מהגלגל המסתובב) ----------
// calipers(B, info, style) — מוסיף לרשת הפרטים של הרכב (GeoBuilder) ארבעה קליפרים במקום הנכון מאחורי החישורים.
// 20 משולשים לקליפר. רק בסגנונות עם חישורים; ספורט — אדום, השאר — אפור מתכת. info: r, tw, w, zF, zR (כמו ב-mkInfo).
export function calipers(B, info, style, lv = 0) { // lv — רמת הבלמים (המוסך): צבועים, ומרמה 2 גם גדולים יותר
  const sty = ALIAS[style] || style, st = specOf(sty);
  if (!st || !st.sp || info.tw <= 0.18) return;
  const { r, tw } = info, h = tw / 2, rimR = r * st.ar, xh = h * st.lip - rimR * st.sp.dep;
  const xw = info.w / 2 - h; // מרכז הגלגל (לפני fl; הקורא יכול לתת info.xw)
  const a = lv ? M(['#c4161c', '#f2b705', '#ff5a12'][lv - 1], 0.1, 0.3) : st.cal ? M(st.cal, 0.1, 0.32) : sty === 'sport' ? M('#c4161c', 0.1, 0.32) : M('#74797f', 0.7, 0.4);
  const r1 = rimR - (lv > 1 ? 0.014 : 0.022), r0 = rimR * (lv > 1 ? 0.4 : 0.46), x1 = xh - 0.024, x0 = xh - 0.075;
  for (const [z, dir] of info.tandem ? [[info.zF, 1], [info.zR - info.tandem / 2, 1], [info.zR + info.tandem / 2, 1]] : [[info.zF, 1], [info.zR, 1]]) for (const s of [-1, 1]) {
    const cx = s * (info.xw || xw), aa = dir * 0.62, al = lv > 1 ? 0.62 : 0.5;
    const p = (x, rho, t) => { const q = P3(x, rho, aa + t); return [cx + s * q[0], r + q[1], z + q[2]]; };
    const c = [cx, r + 0.8 * rimR * Math.cos(aa), z + 0.8 * rimR * Math.sin(aa)];
    const cells = [-al, 0, al], lt = a, dk = sh(a, 0.5);
    for (let i = 0; i < 2; i++) {
      const t0 = cells[i], t1 = cells[i + 1];
      quadF(B, [p(x1, r0, t0), p(x1, r1, t0), p(x1, r1, t1), p(x1, r0, t1)], [dk, lt, lt, dk], [s, 0, 0]);
      const m = p(0, 1, (t0 + t1) / 2);
      quadF(B, [p(x0, r1, t0), p(x1, r1, t0), p(x1, r1, t1), p(x0, r1, t1)], dk, [0, m[1] - r, m[2] - z]);
      quadF(B, [p(x0, r0, t0), p(x1, r0, t0), p(x1, r0, t1), p(x0, r0, t1)], dk, [0, r - m[1], z - m[2]]);
    }
    for (const t of [-al, al]) { const e = [p(x0, r0, t), p(x1, r0, t), p(x1, r1, t), p(x0, r1, t)]; quadF(B, e, dk, sub(e[1], c)); }
  }
}

// ---------- הכניסה ----------
const PAIRS = new Map(); // "r:tw:style" → { l0, l1 }

function make(r, tw, sty, lv) {
  const B = new GeoBuilder();
  if (sty === 'moto') makeMoto(B, r, tw, lv);
  else if (sty === 'bicycle') makeBicycle(B, r, tw, lv);
  else if (sty === 'tractor') makeTractor(B, r, tw, lv);
  else if (tw <= 0.18) makeMoto(B, r, tw, lv, sty.split(':'));
  else makeCar(B, r, tw, sty, lv);
  const g = B.build('detail');
  g.userData.tcLv = lv;
  return g;
}
// צמיגי ספורט / מסלול (שדרוג האחיזה): פס צבע דק מסביב לדופן — צהוב ברמה 2, אדום ברמה 3
function gripRing(B, r, rimR, h, g, seg) {
  const a = M(g > 2 ? '#d8202a' : '#f2b705', 0, 0.55), sw = r - rimR, r0 = rimR + sw * 0.6, r1 = rimR + sw * 0.74;
  lathe(B, [[r1, h * 0.985 + 0.004], [r0, h + 0.005]], seg, [a]);
}
function makeCar(B, r, tw, sty, lv) {
  const st = specOf(sty), T = st.text == null ? TY[st.tyre] : { ...TY[st.tyre], text: st.text }; // text — בלי כיתוב על הצמיג (ברירת המחדל: של סוג הצמיג)
  const r1 = r; if (st.rk && lv === 0) r *= st.rk; // rk — הצמיג נמוך יותר, וגושים גבוהים מגיעים עד הרדיוס (st.add)
  const h = tw / 2;
  const rimR = r * st.ar;
  const xl = h * st.lip; // פני השפה
  const big = st.tyre === 'truck';
  // מספר הקטעים: הצללית של הצמיג היא מה שרואים קודם (הנורמלים אנליטיים, כך שההצללה חלקה)
  const seg0 = T.lugs ? 18 : big || st.cover === 'van' ? 20 : 24, segT = T.lugs ? 18 : 22;
  const seg = lv === 0 ? seg0 : lv === 1 ? 12 : 10;
  const n0 = B.n;
  tyre(B, r, rimR, h, xl, T, lv === 0 ? segT : seg, lv);
  if (st.dark) for (let i = n0; i < B.n; i++) { for (let k = 0; k < 3; k++) B._col[i * 3 + k] *= st.dark; if (B._mr[i * 2 + 1] > 0.85) B._mr[i * 2 + 1] = 0.85; } // dark — גומי כהה יותר (looks_a_own.js)
  if (st.add) st.add(B, { r, r1, rimR, h, xl, lv, quadF, P3, sh, RUB, lathe, hex }); // תוספת של הדגם לגלגל (looks_c)
  if (st.grip > 1 && lv < 2) gripRing(B, r, rimR, h, st.grip, lv === 0 ? 24 : 12);
  rimLathe(B, rimR, xl, h, st.lipF, seg, lv, st.lock ? 0.024 : 0.012);
  if (st.cover) { if (lv === 0) backPlate(B, rimR, r - rimR, h); cover(B, st, r, rimR, xl, h, lv === 0 ? seg0 : 12, lv); return; }
  // הטבור שקוע בעומק הקעירות; האומים על פני הטבור
  const hubR = rimR * st.hub, capR = Math.min(0.034, hubR * 0.46);
  const xh = xl - rimR * st.sp.dep;
  if (lv === 2) {
    // רחוק (תנועה וכל הרכבים החונים): אותן 10 פאות של הקערה, לסירוגין חישור בהיר ורווח כהה — חמישה חישורים, ולא דיסק חלק
    const spoke = ao(st.face, 1, 0.72), gap = sh(MET.disc, 0.1);
    lathe(B, [[rimR - 0.016, xl], [hubR, xh + 0.01], [0, xh + 0.016]], 10, (i, k) => (i ? sh(st.face, 0.6) : k % 2 ? gap : spoke));
    return;
  }
  // מאחורי החישורים: הדיסק (L0) או רקע כהה (L1)
  if (lv === 0) brake(B, rimR, r - rimR, st.disc, xh - 0.048, h, st.sp.n > 9 ? 16 : 20, st.dt);
  else fan(B, xh - 0.03, rimR - 0.02, 10, sh(MET.disc, 0.16), 1);
  spokes(B, st, rimR, xl, xh, hubR, lv);
  hub(B, hubR, capR, xh, st, lv === 0 && st.sp.n < 10 ? 13 : 10, lv);
  if (lv === 0) {
    const rn = Math.min(0.0125, Math.max(0.0085, rimR * 0.045)), rl = hubR * 0.5 + capR * 0.5 + 0.003;
    for (let k = 0; k < st.lugs; k++) bolt(B, rl, ((k + 0.5) / st.lugs) * TAU, rn, xh - 0.001, st.face === FIN.graph ? MET.nutDark : MET.nut);
    // טבעת הברגים של חישוק השטח ("beadlock")
    for (let k = 0; k < (st.lock || 0); k++) hex(B, rimR - 0.011, ((k + 0.5) / st.lock) * TAU, 0.0075, xl + 0.009, MET.nut, 5);
  }
}

export function buildWheel(r, tw, style, lod, info) {
  void info; // הגאומטריה תלויה רק ב-(r, tw, style, lod) — היא משותפת בין דגמים
  let sty = ALIAS[style] || style;
  if (!sty.startsWith('c:') && !ST[sty]) sty = 'alloy';
  if (tw <= 0.18 && sty !== 'bicycle' && !sty.startsWith('c:')) sty = 'moto'; // צמיג צר — דו־גלגלי (רואים את הגלגל משני הצדדים)
  const lv = !lod ? 0 : lod === 1 ? 1 : 2;
  if (lv === 2) return make(r, tw, sty, 2);
  const key = `${r.toFixed(4)}:${tw}:${sty}`;
  let e = PAIRS.get(key);
  if (!e) { e = { l0: null, l1: null }; PAIRS.set(key, e); }
  if (!e.l1) e.l1 = make(r, tw, sty, 1);
  if (lv === 1) return e.l1;
  if (!e.l0) {
    e.l0 = make(r, tw, sty, 0);
    e.l0.userData.tcAlt = e.l1;
    e.l1.userData.tcAlt = e.l0;
  }
  return e.l0;
}

// 8 סוגי החישוקים של המוסך (המשחק הקודם, 027_D3 VEHICLE_RIMS, באותו סדר): [מזהה, שם]
export const GARAGE_RIMS = [['alloy', '5 חישורים'], ['multi', 'רשת'], ['ten', '10 חישורים'], ['aero', 'טורבינה'], ['steel', 'פלדה'], ['sport', 'כוכב'], ['seven', '7 חישורים'], ['chrome', 'דיסק כרום']];

// לבדיקות ולאולם התצוגה: שמות הסגנונות
export const WHEEL_STYLES = Object.keys(ST);
