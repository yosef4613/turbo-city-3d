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
const G1 = {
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
const G4 = {
};


// ==================================================================================================================
// ---- קבוצה 5: אמבולנסים — ambulance, boxamb, turbo_ambulance ----
// ==================================================================================================================
const G5 = {
};


// ==================================================================================================================
// ---- קבוצה 6: כבאיות — firetruck, pumper ----
// ==================================================================================================================
const G6 = {
};


// ==================================================================================================================
// ---- חישוקים (mesh_wheel.js · ST) — כל קבוצה בשורות שלה. FIN — הגימורים ----
export const rimsB = (FIN) => ({ // eslint-disable-line no-unused-vars
  // קבוצה 1

  // קבוצה 2

  // קבוצה 3
  g3six: { ar: 0.66, lip: 0.7, tyre: 'truck', sp: { n: 6, kind: 'single', wH: 0.16, wL: 0.27, dep: 0.1, th: 0.04, st: 1, pw: 1 }, face: FIN.silver, side: FIN.graphD, lipF: FIN.silver, cap: FIN.black, ring: FIN.silver, disc: 0.7, lugs: 6, hub: 0.42 },
  g3ring: { ar: 0.66, lip: 0.7, tyre: 'truck', sp: { n: 10, kind: 'single', wH: 0.1, wL: 0.14, dep: 0.12, th: 0.04, st: 1, pw: 1 }, face: FIN.black, side: FIN.black, lipF: FIN.gold, cap: FIN.black, ring: FIN.gold, disc: 0.7, lugs: 6, hub: 0.4 },
  g3bus: { ar: 0.64, lip: 0.66, tyre: 'truck', cover: 'bus', lipF: FIN.steel, paint: FIN.silver, lugs: 8 },
  g3steel: { ar: 0.62, lip: 0.66, tyre: 'truck', cover: 'truck', lipF: FIN.graph, paint: FIN.gunD, lugs: 6 },
  g3van: { ar: 0.64, lip: 0.7, tyre: 'truck', cover: 'van', lipF: FIN.white, paint: FIN.white, lugs: 6 },
  // קבוצה 4

  // קבוצה 5

  // קבוצה 6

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
