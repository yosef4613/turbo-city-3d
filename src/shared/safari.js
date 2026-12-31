// ספארי טורבו (r8-safari, מכונה 138) — הפריסה המשותפת, בלי three: השטח הפתוח מדרום לסוף "דרך הכרמים" (קשת 335), מזרחית לכביש הטבעת.
// הכבישים, הבתים והקרקע לא משתנים. מי שמשתמש: safari (ציור, חיות וכללים), world (מקום במפה, שטח בלי עצים, גוון הקרקע), הבדיקות.
// מסגרת מקומית: u — מזרחה, v — דרומה אל תוך הפארק; (0,0) — סוף הדרך. בלי סיבוב. המידות במטרים.
export const SAFARI = { id: 'turbo_safari', name: 'ספארי טורבו', x: 3880, z: 2600, ca: 1, sa: 0, a: 0 };
export const safW = (u, v) => [SAFARI.x + u, SAFARI.z + v];
export const safL = (x, z) => [x - SAFARI.x, z - SAFARI.z];
export const BOUNDS = { u0: -204, v0: 12, u1: 99, v1: 394 };
export const inSafari = (x, z, pad = 0) => { const u = x - SAFARI.x, v = z - SAFARI.z; return u > BOUNDS.u0 - pad && u < BOUNDS.u1 + pad && v > BOUNDS.v0 - pad && v < BOUNDS.v1 + pad; };

export const GATE = { u: 0, v: 14, w: 13 };                                  // השער הגדול
export const PARK = { u0: -70, v0: 24, u1: -10, v1: 60, rows: [32, 52] };    // החניון
export const YARD = { u0: 9, v0: 20, u1: 97, v1: 72 };                       // כפר המבקרים (ברגל)
export const BOOTH = { u: 0, v: 60, w: 2.6, d: 5 };                          // הקופה, בין שני הנתיבים
export const ENTRY = { v: 76, w: 13 };                                       // הכניסה לשטח החיות (קו הגדר הפנימית)
export const KIOSK = { u: 30, v: 31, w: 8, d: 5, st: [30, 36.4] };
export const CLINIC = { u: 76, v: 32, w: 16, d: 10, h: 3.4, top: 5.4, dw: 2.4, bed: [73, 30.5], desk: [81, 34] };
export const JEEPS = [{ u: 17, v: 56, h: Math.PI / 2 }, { u: 17, v: 61, h: Math.PI / 2 }, { u: 17, v: 66, h: Math.PI / 2 }]; // ג'יפים להשכרה
export const RENT = { u: 24.5, v: 61 };
// שביל התצפית: כבש עולה, גשר עץ מעל הגדר, רחבת האכלה ומגדל
export const DECK = { u: 84, w: 3, y: 2.9, ramp: [54, 70], run: [70, 98], pad: { u0: 74, v0: 98, u1: 94, v1: 108 }, tower: { u0: 87, v0: 78, u1: 95, v1: 87, y: 7.2, stair: [98, 87], su: 91 } };
export const FEED = { u: 80, v: 106.6 };                                     // כאן מאכילים את הג'ירפה

// מסלול הנסיעה: חד־סטרי, נגד כיוון השעון (מהכניסה מזרחה)
export const ROAD_W = 7;
const RAW = [[0, 96], [16, 105], [35, 119], [48, 142], [52, 172], [50, 206], [43, 240], [29, 270], [8, 294], [-20, 309], [-48, 317], [-86, 323], [-112, 328], [-136, 337], [-160, 334], [-175, 314], [-173, 287], [-154, 268], [-126, 260], [-98, 252], [-78, 241], [-69, 220], [-74, 195], [-83, 169], [-79, 142], [-62, 121], [-36, 107], [-15, 99]];
// ספליין סגור (Catmull-Rom), נקודה כל ~4 מ'
export const LOOP = (() => { const n = RAW.length, o = []; for (let i = 0; i < n; i++) { const p = RAW[(i + n - 1) % n], a = RAW[i], b = RAW[(i + 1) % n], c = RAW[(i + 2) % n], m = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let k = 0; k < m; k++) { const t = k / m, f = (j) => a[j] + 0.5 * t * (b[j] - p[j] + t * (2 * p[j] - 5 * a[j] + 4 * b[j] - c[j] + t * (3 * (a[j] - b[j]) + c[j] - p[j]))); o.push([f(0), f(1)]); } } return o; })();
export const LOOP_LEN = LOOP.reduce((s, p, i) => { const q = LOOP[(i + 1) % LOOP.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
/** המקום על המסלול: { i, d (מרחק מהציר), t (0–1 לאורך הסיבוב) } */
export function loopAt(u, v) { let b = 0, d = 1e9; for (let i = 0; i < LOOP.length; i++) { const p = LOOP[i], q = (p[0] - u) ** 2 + (p[1] - v) ** 2; if (q < d) { d = q; b = i; } } return { i: b, d: Math.sqrt(d), t: b / LOOP.length }; }

// אזור האריות: גדר גבוהה ושני שערים כפולים (כניסה ויציאה). axis — כיוון הנסיעה
export const LIONS = { u0: -200, v0: 240, u1: -92, v1: 356 };
export const inLions = (u, v, pad = 0) => u > LIONS.u0 - pad && u < LIONS.u1 + pad && v > LIONS.v0 - pad && v < LIONS.v1 + pad;
export const LION_GATES = [{ id: 'in', u: [-80, -98], v: [322, 325], dir: -1 }, { id: 'out', u: [-104, -86], v: [254, 246], dir: 1 }]; // u, v — הכנף הראשונה והשנייה לפי סדר הנסיעה

export const POOL = { u: 66, v: 306, a: 25, b: 19, y: 0.35 };                // בריכת ההיפופוטמים: אליפסה, y — כמה המים מתחת לשפה
export const HOLE = { u: -8, v: 262, a: 11, b: 8, y: 0.3 };                  // בור המים של הפילים
export const HILL = { u: -124, v: 158, r: 19, h: 8 };                        // הר היעלים
export const APES = { u: -48, v: 184, r: 13 };                               // סלעי הקופים

// החיות: מין, מקום הבית, רדיוס השיטוט. rest — מתחיל רובץ; mane — רעמה; k — גודל
export const HERDS = {
  giraffe: [{ u: 56, v: 126, r: 6, k: 1 }, { u: 72, v: 134, r: 9, k: 0.94 }, { u: 63, v: 150, r: 6, k: 0.9 }],
  zebra: [{ u: 63, v: 174, r: 5.5 }, { u: 70, v: 184, r: 8 }, { u: 62, v: 190, r: 5.5 }, { u: 76, v: 172, r: 8 }, { u: 66, v: 202, r: 7 }],
  ostrich: [{ u: 60, v: 224, r: 6 }, { u: 70, v: 232, r: 9 }, { u: 56, v: 246, r: 7, k: 0.9 }],
  gazelle: [{ u: 34, v: 142, r: 5 }, { u: 24, v: 134, r: 6 }, { u: 36, v: 158, r: 6 }, { u: 26, v: 150, r: 7, rest: true }, { u: 16, v: 146, r: 8 }, { u: 30, v: 168, r: 8 }],
  elephant: [{ u: 28, v: 238, r: 6.5, k: 1 }, { u: 12, v: 246, r: 7, k: 0.92 }, { u: 30, v: 216, r: 8, k: 0.9 }, { u: 18, v: 234, r: 6, k: 0.5 }],
  hippo: [{ u: 52, v: 301, r: 8, wet: true }, { u: 64, v: 312, r: 9, wet: true }, { u: 41, v: 288, r: 4.5 }],
  rhino: [{ u: 6, v: 314, r: 7 }, { u: 20, v: 330, r: 9, k: 0.95 }],
  camel: [{ u: -26, v: 328, r: 7 }, { u: -46, v: 334, r: 7, rest: true }, { u: -10, v: 336, r: 8, k: 0.95 }],
  lion: [{ u: -146, v: 320, r: 6.5, mane: true }, { u: -132, v: 320, r: 6, rest: true, k: 0.9 }, { u: -158, v: 306, r: 7, k: 0.9 }, { u: -120, v: 308, r: 7, rest: true, k: 0.88 }],
  monkey: [{ u: -48, v: 184, r: 7, up: 2.6 }, { u: -56, v: 180, r: 5 }, { u: -52, v: 192, r: 6 }, { u: -58, v: 196, r: 5 }, { u: -50, v: 174, r: 6 }, { u: -34, v: 192, r: 5 }],
  ibex: [{ u: -118, v: 158, r: 5 }, { u: -110, v: 164, r: 6 }, { u: -106, v: 154, r: 6 }, { u: -114, v: 172, r: 6 }, { u: -112, v: 148, r: 6, rest: true }],
  pavo: [{ u: 40, v: 46, r: 5 }, { u: 58, v: 60, r: 6 }, { u: 68, v: 48, r: 5 }],
};
// עדרים נוספים ליד הדרך (הבעלים והמתאם ביקשו פארק מלא): [מין, u, v, כמה, רדיוס]. מכל מקום במסלול רואים לפחות שתי קבוצות
const PACKS = [['zebra', -14, 115, 5, 6], ['gazelle', 19, 119, 6, 6], ['zebra', 37, 188, 6, 7], ['giraffe', 38, 208, 3, 5], ['rhino', 25, 296, 2, 4], ['camel', -34, 297, 4, 6], ['giraffe', -66, 335, 3, 5], ['lion', -160, 285, 3, 4], ['lion', -115, 274, 2, 4], ['elephant', -57, 233, 3, 7], ['ostrich', -90, 197, 4, 6], ['monkey', -60, 206, 4, 4], ['ibex', -96, 150, 5, 5], ['giraffe', -63, 141, 2, 4], ['gazelle', -40, 122, 6, 6], ['ostrich', 57, 262, 3, 4], ['lion', -130, 350, 2, 4], ['lion', -187, 316, 2, 3], ['lion', -140, 251, 2, 3], ['zebra', -74, 305, 5, 6], ['gazelle', -89, 232, 4, 4], ['gazelle', -96, 172, 3, 4]];
export const NAMES = { giraffe: "ג'ירפות", zebra: 'זברות', ostrich: 'יענים', gazelle: 'צבאים', elephant: 'פילים', hippo: 'היפופוטמים', rhino: 'קרנפים', camel: 'גמלים', lion: 'אריות', monkey: 'קופים', ibex: 'יעלים', pavo: 'טווסים' };
// עצי שיטה (צמרת שטוחה): [u, v, גודל]
export const ACACIA = [[88, 116, 1.1], [60, 140, 0.9], [90, 160, 1.15], [62, 170, 0.85], [88, 208, 1], [60, 214, 0.9], [90, 250, 1.1], [58, 258, 0.85], [32, 138, 0.95], [-12, 156, 1.05], [28, 178, 0.9], [6, 192, 1.15], [-26, 218, 1], [24, 252, 1.05], [-38, 272, 0.95], [0, 280, 0.8], [-58, 292, 0.9], [-30, 130, 0.95], [-56, 148, 1], [-60, 172, 0.8], [-54, 214, 1.05], [92, 330, 1], [88, 282, 0.95], [40, 300, 0.75], [60, 344, 1], [54, 374, 1.1], [2, 356, 0.9], [22, 380, 1], [-70, 340, 0.9], [-76, 372, 1.05], [-112, 312, 1.05], [-152, 296, 0.95], [-140, 284, 0.9], [-188, 300, 1], [-186, 252, 0.9], [-120, 246, 0.8], [-150, 350, 1], [-104, 346, 0.85], [-100, 180, 0.9], [-160, 186, 1.05], [-176, 146, 1], [-150, 118, 1.1], [-108, 110, 0.95], [-186, 104, 1], [-66, 98, 0.9], [-120, 212, 1], [-168, 222, 0.95]];
// סלעים: [u, v, רדיוס, גובה, זרע]
export const ROCKS = [[-138, 306, 4.2, 2.6, 1], [-133.5, 304, 2.6, 1.7, 2], [-142, 309, 3, 1.5, 3], [-128, 286, 1.8, 1, 4], [-108, 296, 2.6, 1.6, 5], [-186, 276, 3.2, 2.2, 6], [-184, 330, 2.6, 1.8, 7], [-148, 252, 2.4, 1.4, 8], [92, 306, 2.4, 1.6, 9], [84, 322, 1.6, 1, 10], [40, 318, 1.4, 0.9, 11], [36, 286, 1.2, 0.7, 12], [-22, 266, 1.5, 0.9, 13], [4, 268, 1.1, 0.6, 14], [26, 366, 2, 1.2, 15], [-24, 384, 2.4, 1.4, 16], [-60, 376, 2, 1.1, 17], [90, 222, 1.8, 1.2, 18], [58, 180, 1.1, 0.7, 19], [-24, 176, 1.3, 0.8, 20], [-168, 128, 2.6, 1.7, 21], [-90, 100, 2, 1.2, 22]];

// בריכות שתייה קטנות, ליד העדרים
export const PONDS = [{ u: -43, v: 138, a: 7, b: 5 }, { u: -99, v: 212, a: 8, b: 6 }];
export const WATERS = [POOL, HOLE, ...PONDS];
// גבעות נמוכות: [u, v, רדיוס, גובה]
export const MOUNDS = [[8, 214, 13, 1.7], [-20, 197, 12, 1.5], [-32, 250, 11, 1.4], [78, 264, 9, 1.2], [-40, 361, 14, 1.8], [-144, 198, 14, 1.8], [-148, 144, 13, 1.7], [6, 168, 9, 1.2]];
export const moundH = (u, v) => { let h = 0; for (const [a, b, r, k] of MOUNDS) { const d = ((u - a) ** 2 + (v - b) ** 2) / (r * r); if (d < 1) h = Math.max(h, k * (1 - d) * (1 - d)); } return h; };
{ // חברי העדרים: ספירלה סביב המרכז, לא על המסלול, לא במים ולא בסלע. r — כמה רחוק מותר לשוטט בלי להגיע לקורות
  const bad = (u, v) => loopAt(u, v).d < 7.6 || WATERS.some((P) => ((u - P.u) / (P.a * 1.25)) ** 2 + ((v - P.v) / (P.b * 1.25)) ** 2 < 1) || ACACIA.some((t) => Math.hypot(t[0] - u, t[1] - v) < 1.9) || ROCKS.some((t) => Math.hypot(t[0] - u, t[1] - v) < t[2] + 1.4) || Math.hypot(u - APES.u, v - APES.v) < 8.5 || hillH(u, v) > 0 && Math.hypot(u - HILL.u, v - HILL.v) < HILL.r * 0.7;
  for (const [kind, cu, cv, n, R] of PACKS) for (let i = 0, k = 0; i < n * 6 && k < n; i++) { const a = i * 2.39996 + cu, q = R * Math.sqrt((i + 0.4) / (n * 1.3)), u = cu + Math.cos(a) * q, v = cv + Math.sin(a) * q; if (bad(u, v)) continue; const kid = n > 3 && k === n - 1; HERDS[kind].push({ u, v, r: Math.max(1.5, Math.min(5, loopAt(u, v).d - 6)), k: kid ? 0.72 : 1 - (k % 3) * 0.05, yaw: cu + i * 1.1, pack: true, rest: k % 4 === 2 && ['gazelle', 'camel', 'lion', 'ibex', 'monkey'].includes(kind), mane: kind === 'lion' && k === 0 }); k++; }
  for (const [u, v] of [[60, 297], [73, 303], [55, 311]]) HERDS.hippo.push({ u, v, r: 6, wet: true, pack: true, k: 0.95 });
}
{ // עצי צל ליד הדרך, כל כ-45 מ', פעם מימין ופעם משמאל
  const homes = Object.values(HERDS).flat(), n = LOOP.length; for (let i = 3, k = 0; i < n; i += 11, k++) for (const [s, d] of [[k % 2 ? 1 : -1, 9.6], [k % 2 ? -1 : 1, 10.4], [k % 2 ? 1 : -1, 13.5]]) {
    const a = LOOP[(i + n - 1) % n], b = LOOP[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = LOOP[i][0] - ((b[1] - a[1]) / l) * d * s, v = LOOP[i][1] + ((b[0] - a[0]) / l) * d * s;
    if (loopAt(u, v).d < 9 || v < 104 || u > 90 || homes.some((q) => Math.hypot(q.u - u, q.v - v) < 3.4) || ACACIA.some((q) => Math.hypot(q[0] - u, q[1] - v) < 15) || ROCKS.some((q) => Math.hypot(q[0] - u, q[1] - v) < q[2] + 3) || WATERS.some((P) => ((u - P.u) / (P.a * 1.5)) ** 2 + ((v - P.v) / (P.b * 1.5)) ** 2 < 1) || Math.hypot(u - APES.u, v - APES.v) < 14 || Math.hypot(u - HILL.u, v - HILL.v) < HILL.r * 1.35 || LION_GATES.some((g) => u > Math.min(...g.u) - 9 && u < Math.max(...g.u) + 9 && Math.abs(v - g.v[0]) < 15) || Math.abs(u - LIONS.u1) < 5 || Math.abs(v - LIONS.v1) < 5) continue;
    ACACIA.push([+u.toFixed(1), +v.toFixed(1), 0.8 + 0.12 * (k % 3)]); break; }
}
/** מרכז העדר הראשי של כל מין — לתחנות המדריך ולמפה */
export function herdAt(kind) { const L = HERDS[kind].filter((q) => !q.pack); return [L.reduce((a, q) => a + q.u, 0) / L.length, L.reduce((a, q) => a + q.v, 0) / L.length]; }
// מה שבין העדרים: שיחים, גזעים, תלי טרמיטים וסלעים לאורך הדרך: [סוג, u, v, גודל, זרע]
export const SCATTER = (() => {
  const o = [], rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, homes = Object.values(HERDS).flat(), n = LOOP.length;
  for (let i = 0; i < 230 && o.length < 120; i++) {
    const j = Math.floor(rnd(i) * n), s = rnd(i + 500) > 0.5 ? 1 : -1, d = 7 + rnd(i + 900) ** 1.5 * 34, a = LOOP[(j + n - 1) % n], b = LOOP[(j + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = LOOP[j][0] - ((b[1] - a[1]) / l) * d * s, v = LOOP[j][1] + ((b[0] - a[0]) / l) * d * s, t = rnd(i + 1300), kind = t < 0.62 ? 'bush' : t < 0.76 ? 'log' : t < 0.87 ? 'nest' : 'rock';
    if (loopAt(u, v).d < 6.6 || u > BOUNDS.u1 - 3 || u < BOUNDS.u0 + 3 || v > BOUNDS.v1 - 3 || v < 82 || (Math.abs(u) < 11 && v < 100) || (u > 68 && v < 114) || hillH(u, v) > 0) continue;
    if (homes.some((q) => Math.hypot(q.u - u, q.v - v) < 3) || WATERS.some((P) => ((u - P.u) / (P.a * 1.35)) ** 2 + ((v - P.v) / (P.b * 1.35)) ** 2 < 1) || ACACIA.some((q) => Math.hypot(q[0] - u, q[1] - v) < 2.4) || ROCKS.some((q) => Math.hypot(q[0] - u, q[1] - v) < q[2] + 1.6) || Math.hypot(u - APES.u, v - APES.v) < 11 || o.some((q) => Math.hypot(q[1] - u, q[2] - v) < 3.4)) continue;
    if (LION_GATES.some((g) => u > Math.min(...g.u) - 8 && u < Math.max(...g.u) + 8 && Math.abs(v - g.v[0]) < 14) || Math.abs(u - LIONS.u1) < 2.5 || Math.abs(v - LIONS.v0) < 2.5 && u < LIONS.u1 + 2 || Math.abs(v - LIONS.v1) < 2.5 && u < LIONS.u1 + 2) continue;
    o.push([kind, u, v, 0.75 + 0.6 * rnd(i + 1700), i]);
  } return o;
})();

export function safariPoi() { return { id: SAFARI.id, kind: 'place', name: SAFARI.name, x: SAFARI.x - 1.5, z: SAFARI.z + 5, heading: Math.PI, radius: 30, building: null }; }
const quad = (u0, v0, u1, v1) => [safW(u0, v0), safW(u1, v0), safW(u1, v1), safW(u0, v1)];
export const safariKeepOut = () => [quad(BOUNDS.u0 - 2, BOUNDS.v0 - 2, BOUNDS.u1 + 2, BOUNDS.v1 + 2), quad(-24, -7, 24, 13)];
// גוון הקרקע (מסכת היובש של השטח): סוואנה זהובה בכל הפארק — בלי ציור נוסף. 1 = סוואנה: מעברים רכים בין עשב, אדמה וחול (ground_material.js)
export const safariDry = () => [{ poly: quad(BOUNDS.u0 - 18, 66, BOUNDS.u1 + 16, BOUNDS.v1 + 18), dry: 1 }, { poly: quad(BOUNDS.u0 + 130, 14, BOUNDS.u1, 70), dry: 0.12 }];

// הר היעלים: מדרגות סלע. גובה מעל הקרקע — אותה נוסחה לציור, לחיות ולהולך הרגל
export function hillH(u, v) {
  const x = u - HILL.u, z = v - HILL.v, a = Math.atan2(z, x), R = HILL.r * (1 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7)), d = Math.hypot(x, z) / R; if (d >= 1) return 0;
  const q = (1 - d) * 3.4, s = Math.floor(q), f = q - s, t = Math.min(1, Math.max(0, (f - 0.12) / 0.4)); // שלוש מדרגות: עלייה תלולה ואז מדף
  return Math.min(1, (s + t * t * (3 - 2 * t)) / 3) * HILL.h * (0.92 + 0.08 * Math.sin(a * 5 + d * 4));
}

// ---------- משימות הווטרינר ----------
// דרך הכרמים (קשת 335) מהרחוק אל השער, ואז פנימה — המסלול של הזברה הביתה
export const LANE = [[-16.6, -203], [-14.4, -191.2], [-12.5, -179.3], [-10.8, -167.5], [-9.4, -155.5], [-8.1, -143.6], [-7, -131.7], [-6.1, -119.7], [-5.3, -107.7], [-4.7, -95.7], [-4.1, -83.8], [-3.5, -71.8], [-3.1, -59.8], [-2.6, -47.8], [-2.2, -35.8], [-1.7, -23.8], [-1, -11.8], [-1, 0], [-3.6, 14], [-4.4, 40], [-4.2, 62], [-3, 78], [4, 90]];
export const WASH = { u: 25, v: 72.6, el: { u: 26, v: 82 } };            // הברז, והפיל שמעבר לגדר
export const HIDES = [{ u: 36.6, v: 26.6, name: 'מאחורי הקיוסק' }, { u: 90, v: 63, name: 'ליד הכבש' }, { u: -52, v: 58.6, name: 'בחניון' }, { u: 60, v: 21, name: 'בין השיחים' }];
export const PEN = { u: 81.4, v: 29.4 };                                     // המיטה עם הקש במרפאה
export const VET_AT = { u: 73.6, v: 32.2, r: 3.4 };
