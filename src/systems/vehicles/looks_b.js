// r9-cars-b (סבב שני) — מסחריות, משאיות, גררים, אמבולנסים, כבאיות וקמפר: כל דגם לפי רכב אמיתי ומודרני אחד. כאן רק טבלאות (בלי three).
// הגאומטריה המיוחדת (תריסים, מדרגות, גשרי אורות, מרכבים) — looks_b_2.js. הטבלאות מוחלות אחרי specs_body.js וצי טורבו (specs.js).
//
// רשומה: { like, d, ds, nu, face, back, lamp, drop, add, top }
//   like  — מתחילים מהרשומה של דגם אחר (אחרי שהוחלה) · top — שדות של הדגם עצמו (doors, tyre, com…)
//   d     — מידות במטרים (L/W/H עד 8% מהמקור; trunk מחושב לבד) · d.seat — מושב הנהג במשאית (מהחרטום)
//   ds    — מוזג לתוך ds. rim, hl, gr, tl, doors, cab, dual (גלגל אחורי כפול), door {c0, c1, y0, c2, c3} — קווי הדלת מהחרטום,
//           bands [[y0, y1, צבע, mode, z0, z1]], decals (ראו trim.js · decals), xb — שם ב-EXTRA (looks_b_2.js),
//           rearDoors { kind: 'barn' | 'lift' | 'roll' | 'gate', x, y0, y1 } — הדלת האחורית / הארגז: איפה הקו, לפתיחה
//   nu    — הגוף (body.js), מחליף את כל nu הקודם. חוץ מהמפתחות של specs_body.js: top [[d, y]] — קו גג חופשי (מ-k1),
//           bl [[d, y]] — קו חלונות חופשי, winTop + wt [[d, y]] — ראש החלון, st [d…] — תחנות נוספות, backK — נטיית הגב
//   face / back / lamp — כמו ב-specs_body.js, אבל lamp במטרים ממש (hx0, hh, ht, hc, hr, hy, tx0, tt, th…)
//   drop / add — שינוי ברשימת feat

// ==================================================================================================================
// ---- קבוצה 1: ואנים — cargovan, longvan, delivan, citivan ----
// ==================================================================================================================
// ארבעה ואנים, ארבע צלליות: קטן עם מכסה מנוע וגג שיורד · חרטום ושמשה בקו אחד · מכסה מובלט ו"מצח" · קופסה עגולה עם חרטום קצרצר
const g1c = (L, a) => a.map(([x0, x1, y0, y1]) => [L - x1, L - x0, y0, y1]); // doors במטרים מהחרטום
// rearDoors.w — חצי הרוחב של הפתח (עד הצירים); x — הקו בין שתי הכנפיים
const G1 = {
  // ואן עירוני צרפתי (קנגו): נמוך, מכסה מנוע קצר ומורגש, פנסי C, פס כרום, מגיני צד שחורים, גג שיורד קלות
  citivan: {
    top: { doors: g1c(4.56, [[1.2, 2.36, 0.3, 1.6]]) },
    d: { L: 4.56, W: 1.89, H: 1.88, wb: 2.74, of: 0.89, hood: 0.98, ws: 0.86, roof: 2.72, rw: 0, nose: 0.95, belt: 1.12, tail: 1.1, gc: 0.17 },
    ds: { xb: 'citivan', sit: 0.56, ownBack: 1, ownRear: 1, ownMirror: 1, rim: 'g1city', hl: 'slim', tl: 'vert', bands: [[0, 0.3, '#1c1e21', 0]], door: { c1: 2.34, y0: 0.36 }, rearDoors: { kind: 'barn', x: 0.14, w: 0.7, y0: 0.53, y1: 1.66 } },
    nu: { cab: 1, lip: 1, hp: 1.75, rE: 0.12, rake: 0.05, zf: 0.52, pf: 2.6, zr: 0.13, pr: 4.4, liftF: 0.05, liftR: 0.06, tuck: 0.045, waist: 0.016, side: { lo: [0.2, 0.24], hi: [0.76, 0.86], a: 0.024, haunch: 0 }, rC: 0.1, bow: 0.15, dome: 0.025, ridge: 0.24, winTop: 1.65,
      bl: [[0.98, 1.1], [1.6, 1.125], [2.4, 1.165], [4.56, 1.2]], top: [[1.84, 1.75], [2.1, 1.83], [2.5, 1.875], [3.0, 1.88], [3.8, 1.865], [4.56, 1.84]], st: [2.1, 2.7, 2.38, 3.4, 4.36], st1: 2 },
    face: { g: { w: 0.29, y: [0.8, 0.9], pts: [[0, 0.94], [1, 1]], frame: 'none', fill: 'bars', bar: 'chrome', n: 1, t: 0.03, logo: 0.5 }, low: { y: [0.17, 0.52], w: [0.36, 0.3], n: 3 }, plate: 0.42 },
    back: { bar: 'none', low: 0.1, seam: -0.22 },
    lamp: { hT: [[0, 0.92], [0.5, 1.02], [1, 1.12]], hB: [[0, 0.5], [0.5, 0.42], [0.66, 0], [1, 0.12]], hh: 0.19, hx0: 0.53, tT: [[0, 1], [1, 1]], tB: [[0, 0], [1, 0]], th: 0.5, tx0: 0.73, tx1: 0.805, tt: 1.42, pr: 0.62 },
  },
  // ואן "אווירודינמי" (מאסטר 2024): החרטום והשמשה כמעט קו אחד, גג שמתעגל לפנים, חזית זקופה עם גריל שחור ענק ופנסי C אנכיים דקים
  cargovan: {
    top: { doors: g1c(5.7, [[1.42, 2.5, 0.4, 2.1]]) },
    d: { L: 5.7, W: 2.08, H: 2.5, wb: 3.58, of: 0.98, hood: 0.74, ws: 1.06, roof: 3.9, rw: 0, nose: 1.14, belt: 1.38, tail: 1.3, gc: 0.15 },
    ds: { xb: 'cargovan', tumble: 0.022, ownBack: 1, ownRear: 1, ownMirror: 1, rim: 'g1aero', hl: 'slim', tl: 'vert', bands: [[0, 0.36, '#1c1e21', 0], [0, 0.47, '#1c1e21', 0, -9, -2.45]], door: { c1: 2.46, y0: 0.42 }, rearDoors: { kind: 'barn', x: 0, w: 0.8, y0: 0.55, y1: 2.24 } },
    nu: { cab: 1, lip: 1, hp: 1.05, rE: 0.16, rake: 0.05, zf: 0.4, pf: 3.3, zr: 0.1, pr: 5, liftF: 0.03, liftR: 0.04, tuck: 0.05, waist: 0.01, side: { lo: [0.3, 0.3], hi: [0.84, 0.84], a: 0.014, haunch: 0 }, rC: 0.12, bow: 0.2, dome: 0, ridge: 0.12, winTop: 2.09,
      bl: [[0.74, 1.3], [1.5, 1.32], [1.7, 1.42], [5.7, 1.42]], top: [[1.8, 2.198], [2.1, 2.325], [2.5, 2.43], [3.0, 2.49], [3.8, 2.5], [5.7, 2.45]], st: [2.15, 2.8, 1.97, 3.3, 5.46], st1: 2 },
    face: { drl: [[0.375, 0.475, 0.462, 0.475, 0.375, 0.5, 0.462, 0.5]], g: { w: 0.355, y: [0.4, 0.93], pts: [[0, 0.88], [0.5, 1], [1, 1]], frame: 'none', fill: 'bars', bar: 'metalD', n: 4, t: 0.012, logo: 0.72 }, low: { y: [0.02, 0.31], w: [0.42, 0.445], n: 2, frame: 'none' }, plate: 0.29 },
    back: { bar: 'none' },
    lamp: { hT: [[0, 0.94], [1, 1.02]], hB: [[0, 0.04], [1, 0.06]], hh: 0.46, ht: 1.09, hx0: 0.8, tT: [[0, 1], [1, 1]], tB: [[0, 0], [1, 0]], th: 0.66, tx0: 0.83, tx1: 0.905, tt: 1.78, pr: 0.62 },
  },
  // ואן ארוך (ספרינטר): מכסה מנוע מובלט ונפרד, "מצח" של גג גבוה מעל השמשה, גריל טרפז עם שני פסים, פנסי טיפה, קו שקוע בדופן
  longvan: {
    top: { doors: g1c(6.4, [[1.44, 2.5, 0.4, 2.1]]) },
    d: { L: 6.4, W: 2.06, H: 2.67, wb: 4.13, of: 1.03, hood: 1.18, ws: 0.7, roof: 4.52, rw: 0, nose: 1.1, belt: 1.38, tail: 1.3, gc: 0.15 },
    ds: { xb: 'longvan', tumble: 0.03, ownBack: 1, ownRear: 1, ownMirror: 1, rim: 'g1star', hl: 'slim', tl: 'vert', bands: [[0, 0.3, '#1c1e21', 0]], door: { c1: 2.44, y0: 0.42 }, rearDoors: { kind: 'barn', x: 0, w: 0.79, y0: 0.55, y1: 2.36 } },
    nu: { cab: 1, lip: 1, hp: 2.3, rE: 0.11, rake: 0.05, zf: 0.5, pf: 2.7, zr: 0.09, pr: 6, liftF: 0.04, liftR: 0.05, tuck: 0.06, waist: 0.014, side: { lo: [0.5, 0.5], hi: [0.78, 0.78], a: 0.034, haunch: 0 }, rC: 0.11, bow: 0.14, dome: 0.045, ridge: 0.36, winTop: 2.09,
      bl: [[1.18, 1.33], [1.7, 1.37], [2.5, 1.4], [6.4, 1.4]], top: [[1.88, 2.13], [1.98, 2.31], [2.14, 2.46], [2.4, 2.59], [2.9, 2.66], [4.4, 2.67], [6.4, 2.62]], st: [2.04, 2.16, 2.62, 2.9, 6.14], st1: 1 },
    face: { g: { w: 0.27, y: [0.46, 0.86], pts: [[0, 0.74], [1, 1]], frame: 'gloss', fill: 'bars', bar: 'silver', n: 2, t: 0.032, logo: 0.5 }, low: { y: [0.13, 0.34], w: [0.3, 0.34], n: 2 }, duct: { c: [[0.36, 0.16], [0.44, 0.18], [0.37, 0.34], [0.455, 0.38]], fog: 1 }, plate: 0.3 },
    back: { bar: 'none' },
    lamp: { hT: [[0, 0.5], [0.35, 0.76], [1, 1.22]], hB: [[0, 0.2], [0.3, 0], [0.75, 0.04], [1, 0.42]], hh: 0.33, hx0: 0.58, hx1: 0.9, tT: [[0, 1], [1, 1]], tB: [[0, 0], [1, 0]], th: 0.46, tx0: 0.83, tx1: 0.96, tt: 1.2, pr: 0.72 },
  },
  // ואן החלוקה החשמלי: קופסה עגולת פינות, חזית שטוחה וקצרה, שמשה ענקית וקמורה, פנסי אליפסה, דלת גלילה ופס אור מאחור
  delivan: {
    top: { doors: g1c(5.6, [[1.26, 2.36, 0.4, 2.1]]) },
    d: { L: 5.6, W: 2.12, H: 2.59, wb: 3.68, of: 0.84, hood: 0.4, ws: 0.72, roof: 4.48, rw: 0, nose: 1.22, belt: 1.42, tail: 1.3, gc: 0.15 },
    ds: { xb: 'delivan', tumble: 0.022, ownBack: 1, ownRear: 1, ownMirror: 1, rim: 'g1disc', hl: 'slim', tl: 'vert', bands: [[0, 0.44, '#1c1e21', 0], [0, 0.56, '#1c1e21', 0, -9, -2.36], [0.62, 0.7, '#E06A1A', 0, -1.42]], decals: [['deliv', 3.55, 0.9, 1.25, 0.28]], door: { c1: 2.39, y0: 0.46 }, rearDoors: { kind: 'roll', x: 0, w: 0.77, y0: 0.8, y1: 2 } },
    nu: { cab: 1, lip: 1, hp: 1.6, rE: 0.15, rake: 0.01, zf: 0.4, pf: 3.2, zr: 0.15, pr: 3.8, liftF: 0.03, liftR: 0.03, tuck: 0.05, waist: 0.006, side: { lo: [0.3, 0.3], hi: [0.86, 0.86], a: 0.006, haunch: 0 }, rC: 0.17, bow: 0.19, bowL: 0.36, dome: 0, ridge: 0.1, winTop: 2.12,
      bl: [[0.4, 1.31], [1.3, 1.42], [5.6, 1.42]], top: [[1.12, 2.268], [1.29, 2.4], [2.39, 2.565], [2.9, 2.59], [3.8, 2.59], [4.6, 2.57], [5.1, 2.51], [5.32, 2.47], [5.48, 2.42], [5.6, 2.34]], st: [5.1, 5.32], st1: 0 },
    face: { g: { w: 0.1, y: [0.752, 0.79], pts: [[0, 1], [1, 1]], frame: 'none', fill: 'solid', logo: 0 }, low: { y: [0.06, 0.33], w: [0.458, 0.466], n: 0, frame: 'none' }, plate: 0.15 },
    back: { bar: 'none' },
    lamp: { hT: [[0, 1], [1, 1]], hB: [[0, 0], [1, 0]], hh: 0.16, ht: 0.98, hx0: 0.655, hx1: 0.725, tT: [[0, 1], [1, 1]], tB: [[0, 0], [1, 0]], th: 0.5, tx0: 0.875, tx1: 0.93, tt: 1.5, pr: 0.62 },
  },
};


// ==================================================================================================================
// ---- קבוצה 2: ואנים ונוסעים — servicevan, turbo_van, turbo_bus, camper ----
// ==================================================================================================================
const G2 = {
};


// ==================================================================================================================
// ---- קבוצה 3: משאיות קלות — lighttruck, turbo_light, turbo_flatbed, tow, turbo_tow ----
// ==================================================================================================================
const g3cab = (x) => ({ cab: 2, hp: 1.3, rE: 0.05, rake: 0.02, liftF: 0.04, waist: 0, side: { lo: [0.3, 0.3], hi: [0.84, 0.84], a: 0.012, haunch: 0 }, kick: 0, arcF: 0.03, arcFt: 0.3, bow: 0.15, bowL: 0.26, ...x });
// lighttruck / turbo_light — משאית עירונית חשמלית: חזית זקופה, פס שחור עם פנסי LED צרים, פינות רכות, קו חלון שיורד לפנים · turbo_flatbed / turbo_tow — הדור החדש
// של הקבינה היפנית: גריל "חיוך" ופנסים אלכסוניים בשתי קומות · tow — הדור הקודם: פנסים מרובעים זקופים ופס כרום. own — מה שנבנה ב-looks_b_2.js
const G3 = {
  lighttruck: {
    top: { tyre: 0.27 },
    d: { L: 6.95, W: 2.28, H: 2.55, cabH: 2.43, cabWin: 1.27, wb: 3.92, of: 1.13, hood: 0.28, ws: 0.22, roof: 1.2, rw: 0.02, nose: 1.4, belt: 1.62, tail: 1.3, gc: 0.25, wd: 0.85, seat: 1.02 },
    ds: { cab: null, rim: 'g3six', dual: true, hl: 'rect', tumble: 0.05, xb: 'g3elec', own: { mirror: 1 }, door: { c0: 0.32, c1: 1.34, y0: 0.99 }, rearDoors: { kind: 'gate', x: 1.06, y0: 1.23, y1: 1.65 }, bands: [[0, 0.5, '#1a1c1f', 0]] },
    nu: g3cab({ zf: 0.38, pf: 3, tuck: 0.05, bl: [[0.28, 1.46], [0.5, 1.48], [0.84, 1.6], [1.27, 1.62], [1.8, 1.62]], st: [0.5, 0.84], winTop: 2.1, rC: 0.1 }),
    face: { g: { w: 0.29, y: [0.55, 0.72], pts: [[0, 1], [1, 1]], frame: 'none', fill: 'solid', logo: 0.5 }, low: { y: [0.12, 0.3], w: [0.31, 0.28], n: 2 }, plate: 0.34 },
    lamp: { hT: [[0, 1], [1, 1]], hB: [[0, 0], [1, 0]], ht: 1.07, hh: 0.13, hx0: 0.7 },
  },
  turbo_light: {
    like: 'lighttruck',
    d: { L: 7.2, H: 2.9, box: 2.9, wb: 4.1 },
    ds: { rim: 'g3ring', xb: 'g3box', own: { mirror: 1, sign: 1 }, bands: [[0, 0.55, '#15171b', 0], [1.27, 1.33, '#15171b', 0, -99, -1.7]], rearDoors: { kind: 'barn', x: 1.09, y0: 1.07, y1: 2.81 } },
  },
  turbo_flatbed: {
    top: { tyre: 0.28 },
    d: { L: 8.9, W: 2.4, H: 2.88, cabH: 2.5, cabWin: 1.36, wb: 5.0, of: 1.2, hood: 0.28, ws: 0.3, roof: 1.26, rw: 0.02, nose: 1.42, belt: 1.68, tail: 1.24, gc: 0.28, wd: 0.88, seat: 1.1 },
    ds: { cab: null, rim: 'g3bus', dual: true, hl: 'rect', tumble: 0.06, xb: 'g3long', own: { mirror: 1, sign: 1, beacon: 1 }, door: { c0: 0.32, c1: 1.43, y0: 1.02 }, bands: [[0, 0.6, '#15171b', 0, -99, -2.5]] },
    nu: g3cab({ zf: 0.42, pf: 2.7, rake: 0.05, tuck: 0.055, bl: [[0.28, 1.5], [0.42, 1.51], [0.7, 1.64], [1.4, 1.68], [1.95, 1.68]], st: [0.42, 0.7], winTop: 2.18, rC: 0.1, arcF: 0.05, arcFt: 0.35, bow: 0.15 }),
    face: { g: { w: 0.3, y: [0.42, 0.66], pts: [[0, 0.72], [0.5, 1], [1, 0.96]], frame: 'chrome', fill: 'bars', bar: 'metalD', n: 3, logo: 0.6 }, low: { y: [0.1, 0.24], w: [0.3, 0.33], n: 2 }, plate: 0.28 },
    lamp: { hT: [[0, 0.62], [0.5, 0.86], [1, 1.12]], hB: [[0, 0.1], [0.4, 0], [1, 0.34]], ht: 1.08, hh: 0.32, hx0: 0.76 },
  },
  tow: {
    top: { tyre: 0.27 },
    d: { L: 6.8, W: 2.2, H: 2.72, cabH: 2.4, cabWin: 1.22, wb: 3.85, of: 1.12, hood: 0.18, ws: 0.24, roof: 1.18, rw: 0.02, nose: 1.5, belt: 1.64, tail: 1.06, gc: 0.25, wd: 0.88, seat: 0.98 },
    ds: { cab: null, rim: 'g3steel', dual: true, hl: 'rect', tumble: 0.03, xb: 'g3tow', own: { mirror: 1, sign: 1, beacon: 1 }, door: { c0: 0.22, c1: 1.29, y0: 1.0 }, bands: [] },
    nu: g3cab({ zf: 0.18, pf: 4, tuck: 0.03, bl: [[0.18, 1.62], [1.8, 1.64]], winTop: 2.12, rC: 0.07, arcF: 0.02, bow: 0.06, bowL: 0.12 }),
    face: { g: { w: 0.31, y: [0.57, 0.655], pts: [[0, 1], [1, 1]], frame: 'chrome', fill: 'bars', bar: 'silver', n: 1, logo: 0 }, plate: 0.35 },
    lamp: { hT: [[0, 1], [1, 1]], hB: [[0, 0], [1, 0]], ht: 1.1, hh: 0.3, hx0: 0.72 },
  },
  turbo_tow: {
    like: 'turbo_flatbed',
    d: { L: 7.0, W: 2.14, H: 2.8, cabH: 2.38, cabWin: 1.2, wb: 3.95, of: 1.12, roof: 1.1, ws: 0.26, gc: 0.25, wd: 0.86, seat: 0.98, nose: 1.36, belt: 1.6 },
    ds: { rim: 'g3van', xb: 'g3ttow', door: { c0: 0.32, c1: 1.27, y0: 0.99 }, bands: [[0, 0.55, '#15171b', 0, -99, -1.7]] },
    nu: g3cab({ zf: 0.36, pf: 3, rake: 0.05, tuck: 0.05, bl: [[0.28, 1.46], [0.42, 1.47], [0.66, 1.57], [1.25, 1.6], [1.8, 1.6]], st: [0.42, 0.66], winTop: 2.065, rC: 0.09, arcF: 0.04, bow: 0.14 }),
    face: { g: { w: 0.33, y: [0.5, 0.7], pts: [[0, 0.9], [0.5, 1], [1, 0.97]], frame: 'none', fill: 'mesh', logo: 0.55 }, plate: 0.3 },
    lamp: { hT: [[0, 0.88], [1, 1.1]], hB: [[0, 0.05], [0.5, 0], [1, 0.2]], ht: 1.04, hh: 0.27, hx0: 0.74 },
  },
};


// ==================================================================================================================
// ---- קבוצה 4: כבדות — heavytow, turbo_heavytow, carrier, carrier_empty, carrier_turbo, maint ----
// ==================================================================================================================
const FLATS = { lo: [0.3, 0.3], hi: [0.86, 0.86], a: 0.012, haunch: 0 };
const G4 = {
  // גרר כבד — מרצדס ארוקס: קבינה גבוהה וזוויתית, שמשה זקופה, גריל "שיניים", פנסים נמוכים בפגוש פלדה בשלושה חלקים
  heavytow: {
    d: { H: 2.96, cabH: 2.96, hood: 0.2, ws: 0.24, roof: 2.04, nose: 1.64, belt: 1.76, cabWin: 1.4 },
    ds: { xb: 'arocs', rim: 'g4aro', dual: 1, cab: { own: 1 }, door: { c0: 0.31, c1: 1.43, y0: 1.08, yt: 2.56 } },
    nu: { hp: 2, rE: 0.05, rake: 0.03, zf: 0.2, pf: 3.4, liftF: 0.02, fewB: 1, tuck: 0.02, waist: 0, side: FLATS, kick: 0, rC: 0.075, bow: 0.03, winTop: 2.42, sill: 0.02, bl: [[0, 1.65], [0.26, 1.66], [0.5, 1.72], [1.4, 1.74], [2.58, 1.74]], top: [[0.44, 2.86], [0.62, 2.95], [1.6, 2.96], [2.58, 2.93]] },
    face: { g: { w: 0.37, y: [0.5, 0.93], pts: [[0, 0.86], [0.5, 1], [1, 1]], frame: 'gloss', fw: 0.02, fill: 'solid', logo: 0 }, plate: 0.1 },
    lamp: { hx0: 0.8, hx1: 1.17, ht: 0.86, hh: 0.24, hT: [[0, 1], [1, 1]], hB: [[0, 0.42], [0.45, 0.42], [0.55, 0], [1, 0]] },
  },
  // גרר כבד טורבו — אותה משפחה, קבינת גג גבוה עם תא שינה: חרטום גג משופע, פנסים אנכיים גבוהים, גריל עם ארבעה להבי כרום ומגן צינורות עם פנסי עזר
  turbo_heavytow: {
    drop: ['beaconAmber'], // גשר האורות שלו — על ראש הגג (looks_b_2.js)
    d: { H: 3.34, cabH: 3.34, hood: 0.2, ws: 0.26, roof: 2.02, nose: 1.58, belt: 1.76, cabWin: 1.36 },
    ds: { xb: 'arocsT', rim: 'g4act', dual: 1, cab: { own: 1 }, door: { c0: 0.31, c1: 1.39, y0: 1.08, yt: 2.5 }, bands: [[0.1, 0.6, '#15171b'], [2.62, 2.8, '#15171b', 0, -99, 99], [2.84, 2.875, '#f1f1ee', 0, -99, 99]] },
    nu: { fewB: 1, hp: 2, rE: 0.07, rake: 0.04, zf: 0.34, pf: 2.8, liftF: 0.02, tuck: 0.03, waist: 0, side: { lo: [0.34, 0.34], hi: [0.8, 0.8], a: 0.016, haunch: 0 }, kick: 0, rC: 0.13, bow: 0.05, winTop: 2.36, sill: 0.02, bl: [[0, 1.6], [0.26, 1.61], [0.75, 1.63], [0.95, 1.75], [2.58, 1.75]], top: [[0.46, 2.72], [0.62, 2.95], [0.95, 3.2], [1.35, 3.32], [2.0, 3.34], [2.58, 3.28]], st: [0.62, 1.35] },
    face: { g: { w: 0.3, y: [0.3, 0.9], pts: [[0, 0.8], [0.4, 1], [1, 0.94]], frame: 'gloss', fill: 'solid', logo: 0 }, drl: [[0.36, 0.43, 0.385, 0.4, 0.4, 0.86, 0.425, 0.88]], plate: 0.12 },
    lamp: { hx0: 0.86, hx1: 1.19, ht: 1.24, hh: 0.5, hT: [[0, 0.72], [1, 1]], hB: [[0, 0], [1, 0.3]] },
  },
  // מובילית — וולוו (קבינה נמוכה): פינות מעוגלות, שמשה גדולה משופעת, גג שיורד קדימה, פנסי V, גריל עם פס אלכסוני דק
  carrier: {
    d: { hood: 0.22, ws: 0.36, roof: 1.17, nose: 1.44, belt: 1.6, cabWin: 1.34, cabH: 2.4 },
    ds: { xb: 'fm', rim: 'g4vol', dual: 1, cab: { own: 1 }, door: { c0: 0.33, c1: 1.37, y0: 0.98, yt: 2.27 } },
    nu: { fewB: 1, hp: 1.6, rE: 0.1, rake: 0.05, zf: 0.42, pf: 2.6, liftF: 0.05, tuck: 0.035, waist: 0, side: { lo: [0.26, 0.26], hi: [0.76, 0.76], a: 0.02, haunch: 0 }, kick: 0, rC: 0.13, bow: 0.07, winTop: 2.16, sill: 0.03, bl: [[0, 1.46], [0.28, 1.5], [0.7, 1.56], [1.4, 1.61], [1.85, 1.62]], top: [[0.58, 2.27], [0.8, 2.36], [1.2, 2.4], [1.85, 2.38]] },
    face: { g: { w: 0.33, y: [0.36, 0.82], pts: [[0, 0.9], [0.5, 1], [1, 0.92]], frame: 'gloss', fw: 0.02, fill: 'mesh', logo: 0 }, low: { y: [0.1, 0.24], w: [0.24, 0.27] }, drl: [], plate: 0.14 },
    lamp: { hx0: 0.8, hx1: 1.16, ht: 1.2, hh: 0.52, hT: [[0, 0.62], [1, 1]], hB: [[0, 0.3], [0.45, 0], [1, 0.42]] },
  },
  // משאית חלוקה בינונית — מאן TGL: קבינה מלבנית חדה בלי מסיט, גריל שחור רחב ש"מחייך", פנסים אופקיים בפגוש
  truck: {
    d: { W: 2.42, H: 3.2, box: 3.2, cabH: 2.74, hood: 0.17, ws: 0.27, roof: 1.444, nose: 1.5, belt: 1.7, cabWin: 1.36 },
    ds: { xb: 'tgl', rim: 'g4tgl', dual: 1, slabs: 1, cab: { own: 1 }, door: { c0: 0.29, c1: 1.39, y0: 1.08, yt: 2.4 }, bands: [[0.1, 0.5, '#23262a', 0, -99, -2.02]], rearDoors: { kind: 'barn', x: 1.17, y0: 1.17, y1: 3.12 } },
    nu: { fewB: 1, hp: 2, rE: 0.045, rake: 0.02, zf: 0.17, pf: 3.6, liftF: 0.01, tuck: 0.018, waist: 0, side: { lo: [0.34, 0.34], hi: [0.88, 0.88], a: 0.014, haunch: 0 }, kick: 0, rC: 0.07, bow: 0.03, winTop: 2.26, sill: 0.02, bl: [[0, 1.51], [0.26, 1.52], [0.42, 1.64], [1.36, 1.7], [1.98, 1.7]], top: [[0.44, 2.6], [0.56, 2.7], [1.0, 2.74], [1.98, 2.73]] },
    face: { g: { w: 0.42, y: [0.5, 0.9], pts: [[0, 0.7], [0.3, 0.88], [0.6, 0.97], [1, 1]], frame: 'gloss', fw: 0.02, fill: 'bars', bar: 'gloss', n: 3, t: 0.02, logo: 0 }, low: { y: [0.1, 0.26], w: [0.24, 0.24] }, plate: 0.33 },
    lamp: { hx0: 0.68, hx1: 1.12, ht: 0.86, hh: 0.2, hT: [[0, 0.86], [1, 1]], hB: [[0, 0], [0.8, 0], [1, 0.25]] },
  },
  // משאית טורבו — וולוו FE חשמלית: חזית סגורה ונקייה, פנסי V קטנים עם פס אור ביניהם, מסיט רוח מעוגל ולוחות צד
  turbo_truck: {
    d: { cabH: 2.68, hood: 0.22, ws: 0.34, roof: 1.324, nose: 1.5, belt: 1.68, cabWin: 1.36 },
    ds: { xb: 'fe', rim: 'g4fe', dual: 1, slabs: 1, cab: { own: 1 }, door: { c0: 0.33, c1: 1.39, y0: 1.08, yt: 2.38 }, bands: [[0.1, 0.56, '#15171b']], decals: [['turbo', 0.74, 1.13, 0.6, 0.3]], rearDoors: { kind: 'barn', x: 1.21, y0: 1.17, y1: 3.32 } },
    nu: { fewB: 1, hp: 1.6, rE: 0.12, rake: 0.05, zf: 0.44, pf: 2.5, liftF: 0.05, tuck: 0.04, waist: 0, side: { lo: [0.24, 0.24], hi: [0.74, 0.74], a: 0.022, haunch: 0 }, kick: 0, rC: 0.14, bow: 0.07, winTop: 2.24, sill: 0.02, bl: [[0, 1.52], [0.28, 1.55], [0.6, 1.6], [1.36, 1.68], [1.98, 1.69]], top: [[0.56, 2.48], [0.8, 2.62], [1.1, 2.67], [1.98, 2.68]] },
    face: { g: { w: 0.29, y: [0.18, 0.34], pts: [[0, 0.9], [1, 1]], frame: 'none', fill: 'solid', logo: 0 }, plate: 0.215 },
    lamp: { hx0: 0.86, hx1: 1.17, ht: 1.12, hh: 0.36, hT: [[0, 0.5], [1, 1]], hB: [[0, 0.2], [0.4, 0], [1, 0.4]] },
  },
  carrier_empty: { like: 'carrier', d: { H: 2.95 } },
  // מובילית טורבו — דאף XG: חזית מלבנית חדה, שמשה ענקית, גריל אנכי גדול, פנסים אופקיים וקו חלון נמוך בקדמת הדלת
  carrier_turbo: {
    d: { hood: 0.14, ws: 0.2, roof: 1.41, nose: 1.32, belt: 1.62, cabWin: 1.36, cabH: 2.42 },
    ds: { xb: 'xg', rim: 'g4daf', dual: 1, frame: 2, signY: 0.92, cab: { own: 1 }, door: { c0: 0.26, c1: 1.39, y0: 0.98, yt: 2.3 }, bands: [[0.1, 0.5, '#15171b'], [0.54, 0.575, '#f1f1ee']] },
    nu: { fewB: 1, hp: 2, rE: 0.035, rake: 0.015, zf: 0.13, pf: 4, liftF: 0.01, tuck: 0.016, waist: 0, side: { lo: [0.2, 0.2], hi: [0.9, 0.9], a: 0.006, haunch: 0 }, kick: 0, rC: 0.06, bow: 0.02, winTop: 2.2, sill: 0.02, bl: [[0, 1.33], [0.6, 1.36], [0.78, 1.6], [1.85, 1.62]], top: [[0.34, 2.36], [0.44, 2.41], [1.85, 2.42]], st: [0.6, 0.78] },
    face: { g: { w: 0.25, y: [0.37, 0.9], pts: [[0, 0.98], [1, 1]], frame: 'gloss', fw: 0.03, fill: 'vert', bar: 'silver', n: 9, t: 0.026, logo: 0 }, plate: 0.257 },
    lamp: { hx0: 0.7, hx1: 1.17, ht: 0.84, hh: 0.17, hT: [[0, 0.8], [1, 1]], hB: [[0, 0.25], [0.3, 0], [1, 0]] },
  },
};


// ==================================================================================================================
// ---- קבוצה 5: אמבולנסים — ambulance, boxamb, turbo_ambulance ----
// ==================================================================================================================
const G5 = {
  // אמבולנס ספרינטר (הגג הגבוה, כמו באמבולנסים בישראל): חרטום בולט, "מצח" תלול מעל השמשה וגשר אורות משולב בו, פנסי טיפה, גריל טרפז
  ambulance: {
    top: { doors: [[3.88, 4.98]] }, // הדלת 1.36–2.46 מהחרטום; המושב נגזר ממנה (2.01)
    d: { L: 6.34, W: 2.08, H: 2.92, wb: 3.92, of: 0.98, hood: 1.06, ws: 0.78, roof: 4.4, rw: 0, nose: 1.15, belt: 1.44, tail: 1.25, gc: 0.2, wd: 0.72 },
    ds: {
      xb: 'g5sprint', rim: 'g5ten', sit: 0.27, ownBack: 1, door: { y0: 0.42 },
      bands: [[0, 0.4, '#1b1d20'], [1.17, 1.3, '#d3202a', 0, -1.78, 99], [0.91, 1.13, '#d3202a', 1.25, -1.78, 99]],
      decals: [['md', 4.66, 1.98, 0.37], ['ambulance', 5.6, 1.85, 1.0, 0.25], ['rear', 'ambulance', 2.31, 0.84, 0.21]],
      rearDoors: { kind: 'barn', x: 0.81, y0: 0.5, y1: 2.56 },
    },
    drop: ['beacon'],
    nu: {
      cab: 1, lip: 1, hp: 1.5, rE: 0.12, rake: 0.06, zf: 0.5, pf: 2.8, zr: 0.09, pr: 7, liftF: 0.06, liftR: 0.05, tuck: 0.05, waist: 0.012, side: { lo: [0.24, 0.24], hi: [0.8, 0.8], a: 0.02, haunch: 0 }, kick: 0, rC: 0.11, bow: 0.16, dome: 0.03, ridge: 0.2, sill: 0.16,
      top: [[1.84, 2.22], [1.93, 2.33], [2.1, 2.53], [2.3, 2.7], [2.6, 2.83], [3.0, 2.895], [3.6, 2.915], [5.7, 2.915], [6.34, 2.87]],
      bl: [[1.06, 1.31], [1.5, 1.38], [2.1, 1.45], [6.34, 1.45]], winTop: 2.11, st: [2.3, 2.1, 1.93, 2.6, 3.0], st1: 1, n1: 5, n2: 1,
    },
    face: { g: { w: 0.3, y: [0.46, 0.83], pts: [[0, 0.8], [0.3, 0.88], [1, 1]], frame: 'chrome', fw: 0.014, fill: 'bars', bar: 'silver', n: 2, t: 0.028, logo: 0.5 }, low: { y: [0.16, 0.34], w: [0.4, 0.37], n: 2 }, plate: 0.35 },
    lamp: { ht: 1.1, hh: 0.34, hx0: 0.6, hT: [[0, 0.4], [0.45, 0.78], [1, 1.12]], hB: [[0, 0.16], [0.25, 0], [0.7, 0.12], [1, 0.62]], tt: 1.42, th: 0.62, tx0: 0.835, pr: 0.6 },
  },
  // אמבולנס טורבו — טרנזיט הגדול: חרטום קצר, גריל משושה גבוה, פנסים שמטפסים אל הכנף, מדרגה יורדת בקו החלון, גג בינוני עם יחידת מיזוג
  turbo_ambulance: {
    top: { doors: [[3.6, 4.6]] }, // הדלת 1.4–2.4
    d: { L: 6.0, W: 2.1, H: 2.56, wb: 3.72, of: 1.0, hood: 0.74, ws: 0.96, roof: 4.2, rw: 0, nose: 1.11, belt: 1.42, tail: 1.2, gc: 0.2, wd: 0.72 },
    ds: {
      xb: 'g5transit', rim: 'g5twin', sit: 0.27, ownBack: 1, door: { y0: 0.42 },
      bands: [[0, 0.44, '#15171b'], [0.94, 1.14, '#f6d71c', 2, -99, 99], [1.14, 1.2, '#15171b']],
      decals: [['ambulance', 3.2, 2.13, 0.96, 0.24], ['md', 4.2, 1.83, 0.27], ['turbo', 5.12, 1.54, 1.12, 0.56], ['rear', 'turboRear', 0.94, 0.68, 0.34, -0.4]],
      rearDoors: { kind: 'barn', x: 0.82, y0: 0.5, y1: 2.34 },
    },
    drop: ['beacon'],
    nu: {
      cab: 1, lip: 1, hp: 1.35, rE: 0.1, rake: 0.09, zf: 0.42, pf: 3.1, zr: 0.1, pr: 6, liftF: 0.05, liftR: 0.05, tuck: 0.055, waist: 0.016, side: { lo: [0.3, 0.3], hi: [0.7, 0.7], a: 0.026, haunch: 0 }, kick: 0, rC: 0.1, bow: 0.17, dome: 0.035, ridge: 0.24, sill: 0.16,
      top: [[1.7, 2.17], [1.85, 2.29], [2.1, 2.42], [2.5, 2.51], [3.2, 2.55], [5.0, 2.54], [6.0, 2.47]],
      bl: [[0.74, 1.23], [1.6, 1.29], [1.76, 1.42], [6, 1.45]], winTop: 2.05, st: [1.6, 1.76], st1: 2, n1: 4, n2: 1,
    },
    face: { g: { w: 0.25, y: [0.32, 0.9], pts: [[0, 0.76], [0.42, 1], [1, 0.84]], frame: 'gloss', fw: 0.03, fill: 'bars', bar: 'chrome', n: 3, t: 0.03, logo: 0.62 }, low: { y: [0.09, 0.24], w: [0.3, 0.33], n: 1 }, duct: { c: [[0.33, 0.1], [0.46, 0.14], [0.34, 0.3], [0.47, 0.32]], fog: 1 }, plate: 0.28 },
    lamp: { ht: 1.2, hh: 0.5, hx0: 0.62, hT: [[0, 0.5], [0.5, 0.74], [1, 1.06]], hB: [[0, 0.12], [0.35, 0], [1, 0.5]], tt: 1.86, th: 0.8, tx0: 0.85, pr: 0.6 },
  },
  // אמבולנס קופסה על פורד F‑550: קבינת טנדר כבד עם מכסה מנוע ארוך ומרובע, ומאחור תיבה עם פינות חתוכות (looks_b_2.js · g5box)
  boxamb: {
    d: { L: 7.3, W: 2.4, H: 3.06, wb: 4.3, of: 1.0, hood: 1.42, ws: 0.62, roof: 0.9, rw: 0.02, nose: 1.48, belt: 1.45, tail: 1.2, gc: 0.24, wd: 0.82, box: 3.04, cabH: 2.19, cabW: 2.12, seat: 2.24 },
    ds: {
      xb: 'g5box', rim: 'g5alu', dual: 1, sit: 0.24, noSigns: 1, mirH: 0.21, mirX: 0.17, door: { c0: 1.51, c1: 2.86, y0: 0.5 },
      bands: [[0, 0.44, '#1b1d20'], [1.12, 1.36, '#d3202a'], [1.03, 1.08, '#d9e021']], decals: [],
      rearDoors: { kind: 'barn', x: 0.98, y0: 0.66, y1: 2.72 },
    },
    drop: ['beacon'],
    nu: {
      cab: 1, lip: 1, hp: 2.4, rE: 0.06, rake: 0.0, zf: 0.22, pf: 5, zr: 0.06, pr: 7, liftF: 0.02, liftR: 0, tuck: 0.05, waist: 0, side: { lo: [0.3, 0.3], hi: [0.82, 0.82], a: 0.02, haunch: 0 }, kick: 0, rC: 0.085, bow: 0.12, dome: 0.055, ridge: 0.22, lipL: 0.3,
      top: [[2.04, 2.1], [2.2, 2.16], [2.5, 2.19], [3.04, 2.17]], bl: [[1.42, 1.42], [1.75, 1.43], [3.04, 1.44]], winTop: 2.03, st: [2.2],
    },
    face: { g: { w: 0.3, y: [0.42, 0.97], pts: [[0, 0.94], [1, 1]], frame: 'chrome', fw: 0.03, fill: 'bars', bar: 'chrome', n: 2, t: 0.085, logo: 0.5 }, plate: 0.235,
      drl: [[0.335, 0.925, 0.485, 0.925, 0.335, 0.965, 0.485, 0.965], [0.46, 0.66, 0.488, 0.66, 0.46, 0.925, 0.488, 0.925], [0.335, 0.62, 0.485, 0.62, 0.335, 0.66, 0.485, 0.66]] },
    lamp: { ht: 1.44, hh: 0.4, hx0: 0.7, hT: [[0, 1], [1, 1]], hB: [[0, 0], [1, 0]] },
  },
};


// ==================================================================================================================
// ---- קבוצה 6: כבאיות — firetruck, pumper ----
// ==================================================================================================================
const G6 = {
  // כבאית סולם: קופסה חשמלית אחת — קבינה ומרכב באותו קו גג, חזית זקופה עם מסכה שחורה, רצפה נמוכה, הדלת לפני הגלגל
  firetruck: {
    d: { L: 9, W: 2.5, H: 3.14, wb: 4.5, of: 1.95, hood: 0.2, ws: 0.22, roof: 3.06, rw: 0.02, nose: 1.24, belt: 1.64, tail: 1.4, gc: 0.24, wd: 0.98, box: 2.84, cabH: 2.84, seat: 1.02 },
    ds: { cab: null, ownMirror: 1, hl: 'slim', gr: 'none', rim: 'g6turb', tumble: 0.005, doors: 4, dual: true, cut: 3.53, xb: 'g6rt', door: { c0: 0.3, y0: 0.5, c1: 1.3, c2: 2.57, c3: 3.42 }, glass: [[0.16, 1.265], [1.345, 2.5], [2.605, 3.37]],
      sign: [2.4, 2.345, 1.16, 0.29], bands: [[-1, 0.44, '#16181b'], [1.14, 1.3, '#f1f1ee', 0, -4.2, 4.42], [1.335, 1.375, '#e6e22c', 0, -4.2, 4.42]],
      rearDoors: { kind: 'roll', x: 0.66, y0: 0.98, y1: 2.3 } },
    nu: { cab: 1, hp: 1, rE: 0.05, rake: 0.015, zf: 0.37, pf: 2.7, zr: 0.04, pr: 8, liftF: 0.05, liftR: 0, tuck: 0.012, waist: 0, side: { lo: [0.2, 0.2], hi: [0.92, 0.92], a: 0.002, haunch: 0 }, kick: 0, rC: 0.12, arcF: 0.09, arcFt: 0.14, arcR: 0, bow: 0.1, winTop: 2.46, lip: 1,
      bl: [[0.1, 1.28], [0.34, 1.34], [1.0, 1.6], [1.27, 1.66], [4, 1.66]], st: [0.7] },
    face: { g: { w: 0.468, y: [0.77, 0.88], pts: [[0, 1], [1, 1]], frame: 'none', fill: 'solid', logo: 0 }, low: { y: [0.12, 0.34], w: [0.33, 0.36], n: 2, frame: 'none' }, drl: [[0.44, 0.44, 0.465, 0.46, 0.44, 0.74, 0.465, 0.74]], plate: 0.4 },
    lamp: { hT: [[0, 1], [1, 1.05]], hB: [[0, 0.1], [0.6, 0], [1, -0.35]], ht: 1.02, hh: 0.085, hx0: 0.62 },
    drop: ['beacon'],
  },
  // כבאית מים אמריקאית: פגוש פלדה ארוך, גריל כרום, קבינה זקופה בשני גוונים עם גג מוגבה מאחור, פאנל משאבה, מרכב נמוך עם ארגז צינורות פתוח
  pumper: {
    d: { L: 9.1, W: 2.5, H: 3.3, wb: 4.5, of: 2.25, pad: 0.5, hood: 0.18, ws: 0.3, roof: 2.78, rw: 0.02, nose: 1.56, belt: 1.7, tail: 1.4, gc: 0.3, wd: 1.0, box: 2.5, cabH: 3.02, seat: 1.5 },
    ds: { cab: null, ownMirror: 1, hl: 'quad', gr: 'none', rim: 'g6us', tumble: 0.012, doors: 4, dual: true, cut: 3.3, xb: 'g6us', door: { c0: 0.15, y0: 0.58, c1: 1.16, c2: 2.36, c3: 3.2 }, glass: [[0.16, 1.11], [2.44, 3.13]],
      sign: [2.6, 2.1, 1.3, 0.325], bands: [[1.18, 1.4, '#f1f1ee'], [1.43, 1.47, '#e6e22c'], [1.11, 1.15, '#e6e22c']],
      rearDoors: { kind: 'roll', x: 0.5, y0: 1.0, y1: 1.78 } },
    nu: { cab: 1, hp: 1, rE: 0.03, rake: 0.01, zf: 0.17, pf: 3.4, zr: 0.04, pr: 8, liftF: 0, liftR: 0, tuck: 0.02, waist: 0, side: { lo: [0.2, 0.2], hi: [0.9, 0.9], a: 0.003, haunch: 0 }, kick: 0, rC: 0.1, arcR: 0, bow: 0.04, winTop: 2.38, lip: 1,
      top: [[0.48, 2.66], [0.8, 2.72], [1.24, 2.73], [1.52, 3.0], [1.9, 3.02], [4, 3.02]], st: [1.24, 1.52], st2: 1 },
    face: { g: { w: 0.2, y: [0.45, 0.86], pts: [[0, 1], [1, 1]], frame: 'chrome', fw: 0.05, fill: 'vert', bar: 'chrome', n: 9, t: 0.026, logo: 0 }, plate: 0.1 },
    lamp: { hc: [1.035, 0.825], hr: 0.09, hy: 1.03 },
    drop: ['beacon'], add: ['whiteRoof'],
  },
  // טנדר תחזוקה: מנשא ציוד גבוה — אף קצר ומשופע, קבינה כפולה, צמיגי שטח גדולים, שנורקל, ומשטח מתכת נפרד עם דפנות על שלדה
  maint: {
    top: { tyre: 0.33, com: 0.82, doors: [[2.86, 4.02, 0.6, 2], [2.17, 2.84, 0.6, 2]] },
    d: { L: 5, W: 2.04, H: 2.1, wb: 2.98, of: 0.82, hood: 0.7, ws: 0.4, roof: 1.76, rw: 0.08, nose: 1.15, belt: 1.42, tail: 1.42, gc: 0.5, floor: 1.2, wd: 0.98 },
    ds: { ownMirror: 1, mir: 0, cut: 2.99, hl: 'rect', gr: 'none', rim: 'g6uni', tumble: 0.05, doors: 4, xb: 'g6uni', door: { y0: 0.68 },
      bands: [[1.12, 1.2, '#f4f6f8', 0, -1.35, 0.5], [1.225, 1.25, '#f4f6f8', 0, -1.35, 0.5], [1.32, 1.4, '#f4f6f8', 0, 0.6, 9]], decals: [['maint', 1.77, 0.86, 0.64, 0.16]], rearDoors: { kind: 'gate', x: 0.98, y0: 1.2, y1: 1.6 } },
    nu: { hp: 1.25, rE: 0.07, rake: 0.05, zf: 0.3, pf: 3.4, zr: 0.1, pr: 5, liftF: 0.02, liftR: 0, tuck: 0.03, waist: 0.012, side: { lo: [0.3, 0.3], hi: [0.84, 0.84], a: 0.01, haunch: 0 }, kick: 0, rC: 0.085, arcF: 0.03, arcR: 0.01, fast: 1, bow: 0.1, dome: 0.02, ridge: 0.3, archN: 2.8, sill: 0.1, bl: [[0.7, 1.27], [1.0, 1.3], [1.36, 1.42], [5, 1.42]], st: [1.0] },
    face: { g: { w: 0.37, y: [0.62, 0.92], pts: [[0, 0.95], [1, 1]], frame: 'gloss', fw: 0.03, fill: 'bars', bar: 'silver', n: 2, t: 0.035, logo: 0.5 }, plate: 0.3 },
    back: { bar: 'none' },
    lamp: { hT: [[0, 0.9], [0.14, 1], [0.86, 1], [1, 0.9]], hB: [[0, 0.1], [0.14, 0], [0.86, 0], [1, 0.1]], ht: 0.87, hh: 0.21, hx0: 0.6, hx1: 0.93, tT: [[0, 1], [1, 1]], tB: [[0, 0], [1, 0]], tt: 1.0, th: 0.14, tx0: 0.6, tx1: 0.94, pr: 0.86 },
    drop: ['beaconAmber'], add: ['cladding'],
  },
};


// ==================================================================================================================
// ---- חישוקים (mesh_wheel.js · ST) — כל קבוצה בשורות שלה. FIN — הגימורים ----
export const rimsB = (FIN) => ({ // eslint-disable-line no-unused-vars
  // קבוצה 1
  g1city: { ar: 0.66, lip: 0.78, tyre: 'road', sp: { n: 6, kind: 'single', wH: 0.22, wL: 0.34, dep: 0.14, th: 0.034, st: 1, pw: 1.3 }, face: FIN.graph, side: FIN.graphD, lipF: FIN.graph, cap: FIN.black, ring: FIN.silverD, disc: 0.76, lugs: 5, hub: 0.36 }, // כיסוי פלסטיק כסוף עם שישה חלונות
  g1aero: { ar: 0.63, lip: 0.72, tyre: 'road', cover: 'van', paint: FIN.graph, lipF: FIN.graph, lugs: 5 }, // פלדה אפורה כהה
  g1star: { ar: 0.67, lip: 0.8, tyre: 'road', sp: { n: 5, kind: 'twin', wH: 0.085, wL: 0.1, gap: 0.2, dep: 0.2, th: 0.04, st: 1, pw: 1.3 }, face: FIN.silver, side: FIN.silverD, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.78, lugs: 6, hub: 0.36 }, // סגסוגת: חמישה זוגות
  g1disc: { ar: 0.66, lip: 0.76, tyre: 'road', cover: 'aero', lipF: FIN.aeroL, lugs: 5 }, // כיסוי אוויר של חשמלי

  // קבוצה 2

  // קבוצה 3
  g3six: { ar: 0.66, lip: 0.7, tyre: 'truck', sp: { n: 6, kind: 'single', wH: 0.16, wL: 0.27, dep: 0.1, th: 0.04, st: 1, pw: 1 }, face: FIN.silver, side: FIN.graphD, lipF: FIN.silver, cap: FIN.black, ring: FIN.silver, disc: 0.7, lugs: 6, hub: 0.42 },
  g3ring: { ar: 0.66, lip: 0.7, tyre: 'truck', sp: { n: 10, kind: 'single', wH: 0.1, wL: 0.14, dep: 0.12, th: 0.04, st: 1, pw: 1 }, face: FIN.black, side: FIN.black, lipF: FIN.gold, cap: FIN.black, ring: FIN.gold, disc: 0.7, lugs: 6, hub: 0.4 },
  g3bus: { ar: 0.64, lip: 0.66, tyre: 'truck', cover: 'bus', lipF: FIN.steel, paint: FIN.silver, lugs: 8 },
  g3steel: { ar: 0.62, lip: 0.66, tyre: 'truck', cover: 'truck', lipF: FIN.graph, paint: FIN.gunD, lugs: 6 },
  g3van: { ar: 0.64, lip: 0.7, tyre: 'truck', cover: 'van', lipF: FIN.white, paint: FIN.white, lugs: 6 },
  // קבוצה 4
  g4aro: { ar: 0.62, lip: 0.66, tyre: 'truck', cover: 'truck', lipF: FIN.gun, paint: FIN.gun, lugs: 10 },
  g4act: { ar: 0.64, lip: 0.72, tyre: 'truck', sp: { n: 10, kind: 'single', wH: 0.1, wL: 0.13, dep: 0.1, th: 0.05, st: 1, pw: 1 }, face: FIN.mach, side: FIN.graphD, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.6, lugs: 10, hub: 0.5 },
  g4tgl: { ar: 0.6, lip: 0.64, tyre: 'truck', cover: 'truck', lipF: FIN.silver, paint: FIN.silver, lugs: 8 },
  g4fe: { ar: 0.68, lip: 0.72, tyre: 'truck', cover: 'aero', lipF: FIN.aeroL, lugs: 10 },
  g4vol: { ar: 0.66, lip: 0.7, tyre: 'truck', cover: 'bus', lipF: FIN.truck, lugs: 10 },
  g4daf: { ar: 0.62, lip: 0.72, tyre: 'truck', sp: { n: 8, kind: 'single', wH: 0.16, wL: 0.2, dep: 0.12, th: 0.05, st: 1, pw: 1 }, face: FIN.black, side: FIN.black, lipF: FIN.mach, cap: FIN.silver, ring: FIN.mach, disc: 0.6, lugs: 10, hub: 0.46 },

  // קבוצה 5
  g5ten: { ar: 0.64, lip: 0.76, tyre: 'road', sp: { n: 10, kind: 'single', wH: 0.07, wL: 0.12, dep: 0.1, th: 0.03, st: 1, pw: 1.2 }, face: FIN.silver, side: FIN.graphD, lipF: FIN.silver, cap: FIN.silver, ring: FIN.black, disc: 0.7, lugs: 6, hub: 0.42 }, // כיסוי גלגל של ואן: עשרה חריצים
  g5twin: { ar: 0.66, lip: 0.78, tyre: 'road', sp: { n: 5, kind: 'twin', wH: 0.075, wL: 0.09, gap: 0.2, dep: 0.16, th: 0.036, st: 1, pw: 1.3 }, face: FIN.black, side: FIN.black, lipF: FIN.mach, cap: FIN.black, ring: FIN.gold, disc: 0.76, lugs: 5, hub: 0.36, hubF: FIN.black },
  g5alu: { ar: 0.63, lip: 0.62, tyre: 'truck', cover: 'truck', lipF: FIN.chrome, paint: FIN.mach, lugs: 8 }, // אלומיניום מלוטש של משאית כבדה

  // קבוצה 6
  g6uni: { ar: 0.54, lip: 0.66, tyre: 'at', cover: 'van', paint: FIN.truck, lipF: FIN.truck, lugs: 8 }, // מנשא ציוד: פלדה וצמיג שטח גבוה
  g6us: { ar: 0.62, lip: 0.68, tyre: 'truck', cover: 'truck', paint: FIN.chrome, lipF: FIN.chrome, lugs: 10 }, // כבאית אמריקאית: אלומיניום מלוטש
  g6turb: { ar: 0.64, lip: 0.7, tyre: 'truck', sp: { n: 10, kind: 'single', wH: 0.1, wL: 0.17, dep: 0.1, th: 0.04, st: 1, pw: 1.2 }, face: FIN.silver, side: FIN.graphD, lipF: FIN.mach, cap: FIN.black, ring: FIN.mach, disc: 0.7, lugs: 10, hub: 0.44 }, // כבאית חשמלית: עשר כנפיים רחבות

});

// ---- ההחלה ----
export const LOOKS_B = { ...G1, ...G2, ...G3, ...G4, ...G5, ...G6 };
export function applyB(T) {
  for (const [id, x] of Object.entries(LOOKS_B)) {
    const src = x.like ? T[x.like] : T[id], t = T[id] || src;
    if (!src) continue;
    const d = { ...t.d, ...(x.like ? src.d : {}), ...(x.d || {}) };
    d.trunk = Math.round((d.L - d.hood - d.ws - d.roof - d.rw) * 1000) / 1000;
    const feat = [...new Set([...(t.ds.feat || []).filter((f) => !(x.drop || []).includes(f)), ...(x.add || [])])];
    const ds = { ...t.ds, ...(x.like ? src.ds : {}), ...(x.ds || {}), feat };
    for (const k of ['nu', 'face', 'back', 'lamp']) if (x[k]) ds[k] = x[k];
    T[id] = { ...t, ...(x.top || {}), d, ds };
  }
}
