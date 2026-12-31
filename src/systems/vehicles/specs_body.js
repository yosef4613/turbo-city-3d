// r9-cars (בקשת הבעלים: "מי שנראה גרוע יצטרך לקבל עיצוב מחדש לדגם הזה") — גופים שונים באמת לדגמים שנראו אותו רכב.
// כאן רק מראה: הפרופיל (מכסה, שמשות, גג, גובה חרטום / חלונות / זנב), קווי הצד, פנסים, גריל ופגושים. האורך, הרוחב, הגובה, הסרנים, הגלגלים,
// המשקל, הנהיגה, השם, המחיר והצבעים נשארים בטבלאות (specs.js, specs_lux.js) — tests/vehicles/look/geo_same.mjs בודק את זה.
// BODY — משפחת גוף (body.js · nu) · FRONT / BACK — משפחות חזית ואחור (lamps.js, trim_face.js) · LOOKS — הדגם: איזה משולבים, והמידות שלו
const V = ['hood', 'ws', 'roof', 'rw', 'nose', 'belt', 'tail']; // השדות של d שמותר לשנות (trunk = מה שנשאר)
const S1 = { lo: [0.2, 0.3], hi: [0.7, 0.78], a: 0.026, haunch: 0.05 }; // קו כתף שעולה לאחור
const S2 = { lo: [0.26, 0.26], hi: [0.78, 0.78], a: 0.02, haunch: 0 }; // ישר ורגוע
const S3 = { lo: [0.3, 0.3], hi: [0.74, 0.74], a: 0.03, haunch: 0.1 }; // שרירי
const S4 = { lo: [0.16, 0.42], hi: [0.66, 0.86], a: 0.026, haunch: 0 }; // קו אלכסוני

export const BODY = {
  sedan: { hp: 1.9, rE: 0.1, rake: 0.05, zf: 0.62, pf: 2.5, zr: 0.42, pr: 2.8, liftF: 0.045, liftR: 0.07, tuck: 0.06, waist: 0.026, side: S1, kick: 0.055, rC: 0.09, arcF: 0.035, arcR: 0.045, fast: 0.72, bow: 0.13, bowR: 0.09, dome: 0.018, ridge: 0.18 },
  formal: { hp: 2.1, rE: 0.085, rake: 0.03, zf: 0.52, pf: 2.9, zr: 0.36, pr: 3.2, liftF: 0.04, liftR: 0.06, tuck: 0.062, waist: 0.024, side: S2, kick: 0.035, rC: 0.09, arcF: 0.03, arcR: 0.035, fast: 0.85, bow: 0.12, bowR: 0.08, dome: 0.022, ridge: 0.2 },
  fast: { hp: 1.7, rE: 0.11, rake: 0.07, zf: 0.68, pf: 2.35, zr: 0.46, pr: 2.6, liftF: 0.045, liftR: 0.08, tuck: 0.07, waist: 0.03, side: S3, kick: 0.05, rC: 0.09, arcF: 0.05, arcR: 0.06, arcRt: 0.25, fast: 0.6, bow: 0.14, bowR: 0.1, dome: 0.02, ridge: 0.16 },
  hatch: { hp: 1.7, rE: 0.11, rake: 0.05, zf: 0.58, pf: 2.4, zr: 0.32, pr: 3, liftF: 0.045, liftR: 0.08, tuck: 0.062, waist: 0.028, side: S1, kick: 0.09, rC: 0.1, arcF: 0.05, arcR: 0.05, arcRt: 0.45, fast: 0.95, bow: 0.14, bowR: 0.07, dome: 0.018, ridge: 0.16 },
  wagon: { hp: 1.9, rE: 0.1, rake: 0.05, zf: 0.62, pf: 2.5, zr: 0.32, pr: 3.2, liftF: 0.045, liftR: 0.07, tuck: 0.06, waist: 0.026, side: S2, kick: 0.05, rC: 0.09, arcF: 0.035, arcR: 0.05, arcRt: 0.55, fast: 0.9, bow: 0.13, bowR: 0.06, dome: 0.018, ridge: 0.18 },
  soft: { hp: 1.9, rE: 0.12, rake: 0.05, zf: 0.52, pf: 2.6, zr: 0.36, pr: 3, liftF: 0.05, liftR: 0.09, tuck: 0.07, waist: 0.032, side: S1, kick: 0.09, rC: 0.11, arcF: 0.05, arcR: 0.055, arcRt: 0.45, fast: 0.9, bow: 0.14, bowR: 0.07, dome: 0.025, ridge: 0.18 },
  box: { hp: 2.6, rE: 0.09, rake: 0.02, zf: 0.34, pf: 3.4, zr: 0.22, pr: 4, liftF: 0.05, liftR: 0.07, tuck: 0.05, waist: 0.03, side: S2, kick: 0.02, rC: 0.085, arcF: 0.03, arcR: 0.015, fast: 1, bow: 0.1, bowR: 0.03, dome: 0.03, ridge: 0.3 },
  gbox: { hp: 4, rE: 0.04, rake: 0.005, zf: 0.16, pf: 5, zr: 0.1, pr: 7, liftF: 0.03, liftR: 0.03, tuck: 0.035, waist: 0.03, side: { lo: [0.3, 0.3], hi: [0.86, 0.86], a: 0.012, haunch: 0 }, kick: 0, rC: 0.05, arcF: 0.008, arcR: 0.004, bow: 0.02, dome: 0.015, ridge: 0.3, archN: 3.4, sill: 0.13 }, // קופסה זקופה
  land: { hp: 3, rE: 0.07, rake: 0.01, zf: 0.26, pf: 4, zr: 0.16, pr: 5, liftF: 0.05, liftR: 0.08, tuck: 0.05, waist: 0.036, side: { lo: [0.34, 0.34], hi: [0.8, 0.8], a: 0.024, haunch: 0 }, kick: 0, rC: 0.07, arcF: 0.02, arcR: 0.01, bow: 0.06, dome: 0.03, ridge: 0.34, archN: 3, sill: 0.15 },
  block: { hp: 2.2, rE: 0.07, rake: 0, zf: 0.34, pf: 3.6, zr: 0.18, pr: 5, liftF: 0.03, liftR: 0.03, tuck: 0.045, waist: 0.05, side: { lo: [0.4, 0.4], hi: [0.88, 0.88], a: 0.008, haunch: 0 }, kick: -0.01, rC: 0.065, arcF: 0.03, arcFt: 0.2, arcR: 0.005, bow: 0.12, dome: 0, ridge: 0.2, archN: 4.5, sill: 0.17 }, // עתידני מרובע
  rover: { hp: 2.6, rE: 0.06, rake: 0.02, zf: 0.46, pf: 3.2, zr: 0.48, pr: 2.8, liftF: 0.04, liftR: 0.24, tuck: 0.036, waist: 0.004, side: { lo: [0.2, 0.2], hi: [0.9, 0.9], a: 0.004, haunch: 0 }, kick: -0.015, rC: 0.07, arcF: 0.02, arcR: 0.07, arcRt: 0.15, fast: 1, bow: 0.1, bowR: 0.06, dome: 0.02, ridge: 0.26, sill: 0.09 }, // חלק, והזנב עולה כמו סירה
  cube: { hp: 1.9, rE: 0.1, rake: 0.02, zf: 0.36, pf: 3, zr: 0.26, pr: 3.6, liftF: 0.04, liftR: 0.06, tuck: 0.05, waist: 0.03, side: { lo: [0.36, 0.36], hi: [0.8, 0.8], a: 0.016, haunch: 0 }, kick: 0.02, rC: 0.1, arcF: 0.03, arcR: 0.02, fast: 1, bow: 0.12, bowR: 0.04, dome: 0, ridge: 0.2, archN: 2.6, sill: 0.13 },
  chisel: { hp: 2, rE: 0.1, rake: 0.05, zf: 0.5, pf: 2.8, zr: 0.36, pr: 3, liftF: 0.05, liftR: 0.09, tuck: 0.065, waist: 0.04, side: { lo: [0.12, 0.56], hi: [0.6, 0.9], a: 0.05, haunch: 0 }, kick: 0.13, rC: 0.09, arcF: 0.05, arcR: 0.07, arcRt: 0.35, fast: 0.95, bow: 0.13, bowR: 0.06, dome: 0.03, ridge: 0.3, sill: 0.15 }, // קפלים חדים
  mono: { hp: 1.35, rE: 0.12, rake: 0.05, zf: 0.6, pf: 2.4, zr: 0.26, pr: 3.6, liftF: 0.045, liftR: 0.06, tuck: 0.05, waist: 0.022, side: S2, kick: 0.05, rC: 0.11, arcF: 0.09, arcFt: 0.35, arcR: 0.03, arcRt: 0.5, fast: 1, bow: 0.18, bowR: 0.05, dome: 0.012, ridge: 0.14 },
  egg: { hp: 1.45, rE: 0.13, rake: 0.06, zf: 0.68, pf: 2.2, zr: 0.4, pr: 2.7, liftF: 0.045, liftR: 0.08, tuck: 0.062, waist: 0.022, side: { lo: [0.24, 0.3], hi: [0.76, 0.8], a: 0.018, haunch: 0.05 }, kick: 0.06, rC: 0.12, arcF: 0.08, arcFt: 0.4, arcR: 0.07, arcRt: 0.4, fast: 0.7, bow: 0.18, bowR: 0.1, dome: 0.01, ridge: 0.12 },
  muscle: { hp: 2.4, rE: 0.08, rake: 0.02, zf: 0.42, pf: 3, zr: 0.34, pr: 3, liftF: 0.03, liftR: 0.07, tuck: 0.085, waist: 0.04, side: S3, kick: 0.05, rC: 0.09, arcF: 0.04, arcR: 0.06, arcRt: 0.25, fast: 0.65, bow: 0.13, bowR: 0.1, dome: 0.045, ridge: 0.42 },
  super: { hp: 1.3, rE: 0.07, rake: 0.1, zf: 0.6, pf: 2.5, zr: 0.34, pr: 3, liftF: 0.02, liftR: 0.12, tuck: 0.1, waist: 0.045, side: { lo: [0.22, 0.5], hi: [0.7, 0.84], a: 0.045, haunch: 0.04 }, kick: 0.05, rC: 0.075, arcF: 0.03, arcR: 0.05, arcRt: 0.2, fast: 0.85, bow: 0.2, bowR: 0.12, dome: -0.035, ridge: 0.05, sill: 0.09 },
  drop: { hp: 1.4, rE: 0.1, rake: 0.1, zf: 0.68, pf: 2.15, zr: 0.5, pr: 2.3, liftF: 0.02, liftR: 0.1, tuck: 0.1, waist: 0.04, side: { lo: [0.22, 0.3], hi: [0.68, 0.78], a: 0.035, haunch: 0.12 }, kick: 0.06, rC: 0.1, arcF: 0.05, arcR: 0.07, arcRt: 0.25, fast: 0.6, bow: 0.2, bowR: 0.13, dome: -0.03, ridge: 0.06, sill: 0.08 },
  van: { hp: 1.7, rE: 0.11, rake: 0.05, zf: 0.5, pf: 2.9, zr: 0.1, pr: 6, liftF: 0.05, liftR: 0.05, tuck: 0.05, waist: 0.012, side: { lo: [0.26, 0.26], hi: [0.74, 0.74], a: 0.022, haunch: 0 }, kick: 0, rC: 0.1, arcF: 0.26, arcFt: 0.17, arcR: 0.02, arcRt: 0.6, bow: 0.16, dome: 0.02, ridge: 0.2, sill: 0.16 },
  pick: { hp: 2.4, rE: 0.1, rake: 0.025, zf: 0.38, pf: 3.1, liftF: 0.05, liftR: 0.05, tuck: 0.05, waist: 0.03, side: S2, kick: 0.015, rC: 0.09, arcF: 0.04, arcR: 0.02, fast: 1, bow: 0.11, dome: 0.035, ridge: 0.28 },
};

// ---- קווי הפנסים: [u מבפנים החוצה, חלק מהגובה] ----
const L = {
  swept: { hT: [[0, 0.78], [0.5, 0.94], [1, 1.16]], hB: [[0, 0.36], [0.35, 0.06], [0.75, 0.12], [1, 0.66]] }, // חד לפנים, עולה אל הכנף
  eye: { hT: [[0, 0.7], [0.3, 0.98], [0.7, 1.06], [1, 1]], hB: [[0, 0.42], [0.35, 0.02], [0.75, 0], [1, 0.42]] }, // עין גדולה ועגולה
  block: { hT: [[0, 1], [0.8, 1], [1, 0.9]], hB: [[0, 0.12], [0.12, 0], [0.85, 0], [1, 0.2]] },
  hook: { hT: [[0, 1], [1, 1.05]], hB: [[0, 0.45], [0.55, 0.42], [0.72, 0], [1, 0.06]] }, // דק, ויורד בקצה
  blade: { hT: [[0, 0.95], [1, 1.12]], hB: [[0, 0.55], [0.5, 0.42], [1, 0.72]] }, // פס דק
  drop: { hT: [[0, 0.62], [0.4, 0.92], [1, 1.25]], hB: [[0, 0.2], [0.4, 0], [1, 0.55]] },
};
const TL = {
  wide: { tT: [[0, 0.9], [1, 1.02]], tB: [[0, 0.42], [0.45, 0.2], [0.8, 0], [1, 0.12]] },
  cee: { tT: [[0, 1], [1, 1.04]], tB: [[0, 0.55], [0.5, 0.5], [0.66, 0], [1, 0.02]] },
  tall: { tT: [[0, 0.9], [0.3, 1], [1, 1]], tB: [[0, 0.1], [0.3, 0], [1, 0.05]] },
  boom: { tT: [[0, 1], [0.5, 1], [1, 0.96]], tB: [[0, 0.72], [0.42, 0.6], [0.62, 0], [1, 0.05]] },
  thin: { tT: [[0, 1], [1, 1.1]], tB: [[0, 0.4], [0.7, 0.3], [1, 0]] },
  tri: { tT: [[0, 0.72], [1, 1.06]], tB: [[0, 0.5], [0.6, 0.1], [1, 0]] },
};
const hex = [[0, 0.7], [0.45, 1], [1, 0.9]], trap = [[0, 0.82], [1, 1]], shield = [[0, 0.55], [0.6, 1], [1, 0.95]], smile = [[0, 0.9], [0.5, 1], [1, 0.86]];
const DUCT = (x0, x1, y0, y1, k = 0.03) => [[x0 + k, y0], [x1, y0], [x0, y1], [x1 + 0.005, y1]];
export const FRONT = {
  family: { face: { g: { w: 0.215, y: [0.66, 0.9], pts: trap, frame: 'gloss', fill: 'bars', rib: 'frame', n: 3, wing: 1 }, low: { y: [0.1, 0.36], w: [0.3, 0.24], n: 2 }, duct: { c: DUCT(0.345, 0.43, 0.14, 0.4), fog: 1 }, plate: 0.38 }, lamp: { ...L.swept, hh: 0.135, hx0: 0.36 } },
  plain: { face: { g: { w: 0.24, y: [0.7, 0.83], pts: smile, frame: 'chrome', fg: 1, fill: 'bars', rib: 'gloss', n: 1, logo: 0.5 }, low: { y: [0.1, 0.44], w: [0.24, 0.31], n: 3 }, plate: 0.44 }, lamp: { ...L.eye, hh: 0.165, hx0: 0.42 } },
  sport: { face: { g: { w: 0.25, y: [0.42, 0.88], pts: hex, frame: 'gloss', fill: 'mesh' }, duct: { c: DUCT(0.33, 0.45, 0.12, 0.46, 0.05), drl: 1 }, low: { y: [0.1, 0.24], w: [0.27, 0.25] }, plate: 0.29 }, lamp: { ...L.blade, hh: 0.13, hx0: 0.42 } },
  kidney: { face: { g: { w: 0.19, y: [0.36, 0.92], pts: shield, frame: 'silver', fill: 'vert', rib: 'silver', n: 9, logo: 0 }, low: { y: [0.09, 0.24], w: [0.24, 0.26] }, duct: { c: DUCT(0.32, 0.45, 0.12, 0.38, 0.03) }, plate: 0.17 }, lamp: { ...L.hook, hh: 0.14, hx0: 0.4 } },
  star: { face: { g: { w: 0.27, y: [0.42, 0.9], pts: trap, frame: 'chrome', fw: 0.022, fill: 'bars', rib: 'chrome', n: 3, t: 0.016, logo: 0.6 }, low: { y: [0.1, 0.28], w: [0.33, 0.3], n: 1, frame: 'chrome' }, plate: 0.2 }, lamp: { ...L.drop, hh: 0.15, hx0: 0.56 } },
  ev: { face: { low: { y: [0.12, 0.34], w: [0.26, 0.32], n: 1 }, duct: { c: DUCT(0.38, 0.45, 0.2, 0.52, 0.0), drl: 1 }, plate: 0.42 }, lamp: { ...L.blade, hh: 0.115, hx0: 0.42 } },
  evbar: { face: { g: { w: 0.42, y: [0.7, 0.8], pts: [[0, 1], [1, 1]], frame: 'none', fill: 'solid', logo: 0.5 }, low: { y: [0.1, 0.32], w: [0.32, 0.28], n: 2 }, plate: 0.42 }, lamp: { ...L.block, hh: 0.1, hx0: 0.5, rib: 1, hf: 0.885 } },
  cute: { face: { g: { w: 0.17, y: [0.8, 0.88], pts: smile, frame: 'none', fill: 'solid', logo: 0.4 }, low: { y: [0.12, 0.5], w: [0.36, 0.28], n: 3, sm: 0.02 }, plate: 0.42 }, lamp: { ...L.eye, hh: 0.19, hx0: 0.4 } },
  ladder: { face: { g: { w: 0.3, y: [0.56, 0.9], pts: [[0, 0.94], [1, 1]], frame: 'chrome', fill: 'bars', rib: 'silver', n: 3, t: 0.03 }, low: { y: [0.16, 0.36], w: [0.34, 0.38], n: 1 }, skid: 1, plate: 0.36 }, lamp: { ...L.block, hh: 0.19, hx0: 0.6 } },
  xface: { face: { g: { w: 0.24, y: [0.5, 0.9], pts: hex, frame: 'chrome', fill: 'mesh', wing: 1 }, low: { y: [0.17, 0.34], w: [0.3, 0.26], n: 1 }, duct: { c: DUCT(0.36, 0.455, 0.2, 0.46), fog: 1 }, skid: 1, plate: 0.35 }, lamp: { ...L.swept, hh: 0.15, hx0: 0.46 } },
  split: { face: { g: { w: 0.4, y: [0.8, 0.93], pts: [[0, 0.98], [1, 1]], frame: 'none', fill: 'solid', logo: 0.5 }, low: { y: [0.2, 0.5], w: [0.27, 0.3], n: 3 }, duct: { c: DUCT(0.33, 0.46, 0.44, 0.7, 0.0), lamp: [0.08, 0.92, 0.1, 0.9] }, skid: 1, plate: 0.36 }, lamp: { ...L.blade, hh: 0.075, hx0: 0.6 } }, // פס יום דק למעלה, הפנס הראשי בפגוש
  mask: { face: { g: { w: 0.33, y: [0.6, 0.9], pts: [[0, 0.8], [0.4, 1], [1, 1]], frame: 'gloss', fill: 'bars', rib: 'gloss', n: 2, t: 0.03 }, low: { y: [0.17, 0.4], w: [0.36, 0.3], n: 2 }, skid: 1, plate: 0.42 }, lamp: { ...L.block, hh: 0.14, hx0: 0.63 } },
  grand: { face: { g: { w: 0.29, y: [0.4, 0.94], pts: [[0, 0.8], [0.5, 1], [1, 0.97]], frame: 'chrome', fw: 0.026, fill: 'bars', rib: 'chrome', n: 5, t: 0.014, logo: 0.62 }, duct: { c: DUCT(0.36, 0.455, 0.14, 0.4, 0.02) }, low: { y: [0.12, 0.25], w: [0.3, 0.27] }, plate: 0.25 }, lamp: { ...L.hook, hh: 0.155, hx0: 0.6 } },
  muscle: { face: { g: { w: 0.44, y: [0.55, 0.9], pts: [[0, 0.94], [1, 1]], frame: 'gloss', fill: 'bars', rib: 'metalD', n: 3, t: 0.008, logo: 0.5 }, low: { y: [0.1, 0.34], w: [0.33, 0.36] }, plate: 0.24 }, hl: 'round', lamp: { hcW: [0.375, 0.275], hr: 0.07, hf: 0.725 } }, // ארבעה פנסים עגולים בתוך פאנל כהה לכל הרוחב
  beetle: { face: { low: { y: [0.1, 0.36], w: [0.25, 0.22], n: 2 }, duct: { c: DUCT(0.3, 0.44, 0.12, 0.38, 0.0), drl: 1 }, plate: 0.42 }, hl: 'round', lamp: { hcW: [0.365], hr: 0.115, hf: 0.86 } },
  blades: { face: { low: { y: [0.14, 0.46], w: [0.19, 0.12], n: 2 }, duct: { c: [[0.22, 0.14], [0.45, 0.16], [0.3, 0.52], [0.455, 0.66]] }, plate: 0.42 }, lamp: { hT: [[0, 0.5], [0.5, 0.86], [1, 1.25]], hB: [[0, 0.36], [0.5, 0.3], [0.62, 0], [1, 0.62]], hh: 0.12, hx0: 0.44, hf: 0.96 } },
  slash: { face: { low: { y: [0.1, 0.52], w: [0.34, 0.27], n: 2 }, duct: { c: [[0.385, 0.2], [0.455, 0.24], [0.36, 0.6], [0.455, 0.72]], drl: 1 }, plate: 0.34 }, lamp: { hT: [[0, 0.62], [1, 1.1]], hB: [[0, 0.4], [0.6, 0.3], [1, 0.6]], hh: 0.12, hx0: 0.3, hf: 0.95 } },
  orbit: { face: { g: { w: 0.44, y: [0.82, 0.9], pts: [[0, 1], [1, 1]], frame: 'none', fill: 'solid', logo: 0.5 }, low: { y: [0.12, 0.6], w: [0.17, 0.22], n: 2 }, duct: { c: [[0.24, 0.14], [0.44, 0.16], [0.29, 0.6], [0.45, 0.6]] }, plate: 0.36 }, lamp: { ...L.block, hh: 0.045, hx0: 0.26, hf: 0.91 } },
  // ---- משאיות ----
  eLight: { face: { g: { w: 0.4, y: [0.62, 0.74], pts: [[0, 1], [1, 1]], frame: 'none', fill: 'solid', logo: 0.5 }, low: { y: [0.12, 0.34], w: [0.34, 0.36], n: 1 }, plate: 0.36 }, lamp: { hT: [[0, 1], [1, 1.1]], hB: [[0, 0.3], [0.4, 0], [1, 0]], hh: 0.2, hx0: 0.6, hf: 0.56 } },
  cityTruck: { face: { g: { w: 0.33, y: [0.5, 0.84], pts: trap, frame: 'gloss', fill: 'bars', rib: 'silver', n: 2, t: 0.03, logo: 0.8 }, plate: 0.27 }, lamp: { hT: [[0, 0.7], [1, 1]], hB: [[0, 0], [1, 0.1]], hh: 0.24, hx0: 0.66, hf: 0.5 } },
  nosed: { face: { g: { w: 0.27, y: [0.42, 0.92], pts: [[0, 1], [0.8, 1], [1, 0.9]], frame: 'chrome', fw: 0.03, fill: 'bars', rib: 'chrome', n: 4, t: 0.018, logo: 0.9 }, low: { y: [0.1, 0.26], w: [0.36, 0.36] }, plate: 0.3 }, lamp: { ...L.block, hh: 0.2, hx0: 0.68, hf: 0.86 } },
  heavy: { face: { g: { w: 0.37, y: [0.42, 0.92], pts: [[0, 0.8], [0.3, 1], [1, 0.95]], frame: 'gloss', fill: 'bars', rib: 'silver', n: 3, t: 0.05, logo: 0.62 }, plate: 0.22 }, lamp: { hT: [[0, 1], [1, 1]], hB: [[0, 0.4], [0.4, 0], [1, 0.1]], hh: 0.22, hx0: 0.82, hf: 0.34 } },
  pumper: { face: { g: { w: 0.24, y: [0.4, 0.72], pts: [[0, 1], [1, 1]], frame: 'chrome', fw: 0.035, fill: 'bars', rib: 'chrome', n: 5, t: 0.02, logo: 0 }, plate: 0.3 }, hl: 'quad', lamp: { hcW: [0.42, 0.33], hr: 0.075, hf: 0.6 } },
  master: { face: { g: { w: 0.36, y: [0.58, 0.74], pts: [[0, 0.92], [1, 1]], frame: 'none', fill: 'solid', logo: 0.5 }, low: { y: [0.14, 0.42], w: [0.34, 0.3], n: 2 }, drl: [[0.36, 0.44, 0.4, 0.44, 0.39, 0.62, 0.43, 0.62]], plate: 0.42 }, lamp: { hT: [[0, 0.8], [1, 1.1]], hB: [[0, 0.2], [0.5, 0], [1, 0.4]], hh: 0.2, hx0: 0.64 } },
  sprint: { face: { g: { w: 0.29, y: [0.44, 0.76], pts: [[0, 0.8], [0.6, 1], [1, 0.96]], frame: 'silver', fill: 'bars', rib: 'silver', n: 2, t: 0.03, logo: 0.55 }, low: { y: [0.12, 0.3], w: [0.34, 0.32], n: 1 }, plate: 0.3 }, lamp: { hT: [[0, 0.55], [0.5, 0.86], [1, 1.2]], hB: [[0, 0], [0.7, 0.1], [1, 0.62]], hh: 0.34, hx0: 0.62 } },
  capsule: { face: { g: { w: 0.44, y: [0.46, 0.9], pts: [[0, 0.96], [1, 1]], frame: 'none', fill: 'solid', logo: 0 }, low: { y: [0.12, 0.26], w: [0.34, 0.34] }, plate: 0.3 }, hl: 'round', lamp: { hcW: [0.37], hr: 0.12, hf: 0.68 } }, // מסכה כהה ושני פנסים עגולים גדולים
  porter: { face: { g: { w: 0.3, y: [0.74, 0.82], pts: [[0, 1], [1, 1]], frame: 'chrome', fw: 0.012, fill: 'solid', logo: 0.5 }, low: { y: [0.14, 0.52], w: [0.38, 0.32], n: 4 }, plate: 0.4 }, lamp: { ...L.hook, hh: 0.2, hx0: 0.6 } },
  custom: { face: { g: { w: 0.31, y: [0.42, 0.74], pts: hex, frame: 'silver', fill: 'mesh', logo: 0.6 }, low: { y: [0.1, 0.26], w: [0.28, 0.3] }, duct: { c: DUCT(0.36, 0.45, 0.14, 0.36, 0.02), fog: 1 }, plate: 0.26 }, lamp: { ...L.swept, hh: 0.2, hx0: 0.58 } },
  transit: { face: { g: { w: 0.35, y: [0.4, 0.72], pts: [[0, 0.78], [0.45, 1], [1, 0.92]], frame: 'chrome', fill: 'bars', rib: 'chrome', n: 3, t: 0.022, logo: 0 }, low: { y: [0.1, 0.24], w: [0.3, 0.33] }, plate: 0.24 }, lamp: { hT: [[0, 0.7], [1, 1.15]], hB: [[0, 0], [0.8, 0], [1, 0.3]], hh: 0.3, hx0: 0.72 } },
  minibus: { face: { g: { w: 0.36, y: [0.5, 0.62], pts: [[0, 1], [1, 1]], frame: 'none', fill: 'solid', logo: 0.5 }, low: { y: [0.12, 0.3], w: [0.34, 0.38], n: 1 }, drl: [[0.3, 0.7, 0.44, 0.74, 0.3, 0.74, 0.45, 0.79]], plate: 0.36 }, lamp: { ...L.eye, hh: 0.2, hx0: 0.72, hf: 0.64 } },
  gface: { face: { g: { w: 0.245, y: [0.5, 0.93], pts: [[0, 0.86], [0.45, 1], [1, 1]], frame: 'gloss', fw: 0.03, fill: 'bars', rib: 'gloss', n: 3, t: 0.045, logo: 0.5 }, low: { y: [0.1, 0.27], w: [0.32, 0.34], n: 1 }, skid: 1, plate: 0.33 }, hl: 'round', lamp: { hcW: [0.37], hr: 0.125, hf: 0.73 } },
  roundbar: { face: { g: { w: 0.45, y: [0.5, 0.86], pts: [[0, 1], [1, 1]], frame: 'none', fill: 'solid', logo: 0.5 }, drl: [[0.08, 0.66, 0.44, 0.66, 0.08, 0.7, 0.44, 0.7]], low: { y: [0.14, 0.3], w: [0.28, 0.32], n: 1 }, skid: 1, plate: 0.3 }, hl: 'round', lamp: { hcW: [0.355], hr: 0.1, hf: 0.68 } }, // עגולים שהפס חוצה
  heritage: { face: { g: { w: 0.29, y: [0.5, 0.9], pts: [[0, 0.94], [1, 1]], frame: 'silver', fill: 'bars', rib: 'silver', n: 2, t: 0.05, logo: 0.5 }, low: { y: [0.16, 0.36], w: [0.3, 0.34], n: 1 }, duct: { c: DUCT(0.36, 0.44, 0.2, 0.36, 0), fog: 1 }, skid: 1, plate: 0.33 }, lamp: { hT: [[0, 1], [1, 1]], hB: [[0, 0], [1, 0]], hh: 0.17, hx0: 0.62 } },
  hammer: { face: { g: { w: 0.33, y: [0.16, 0.6], pts: [[0, 0.82], [0.7, 1], [1, 0.96]], frame: 'gloss', fill: 'mesh', logo: 0 }, drl: [[0.405, 0.56, 0.44, 0.58, 0.415, 0.86, 0.46, 0.9], [0.34, 0.56, 0.42, 0.56, 0.34, 0.61, 0.42, 0.61]], skid: 1, plate: 0.4 }, lamp: { hT: [[0, 1], [1, 1.1]], hB: [[0, 0.5], [0.3, 0.2], [1, 0.2]], hh: 0.12, hx0: 0.5 } }, // חזית "פטיש" ופנסי C
  jewel: { face: { g: { w: 0.45, y: [0.42, 0.9], pts: [[0, 0.5], [0.45, 1], [1, 0.97]], frame: 'none', fill: 'mesh', logo: 0.62 }, drl: [[0.27, 0.72, 0.31, 0.74, 0.29, 0.86, 0.335, 0.87], [0.32, 0.67, 0.365, 0.69, 0.345, 0.84, 0.395, 0.86], [0.285, 0.55, 0.33, 0.58, 0.31, 0.67, 0.35, 0.67], [0.375, 0.68, 0.42, 0.71, 0.405, 0.84, 0.45, 0.86]], low: { y: [0.17, 0.33], w: [0.26, 0.3], n: 1 }, duct: { c: DUCT(0.36, 0.46, 0.2, 0.42, 0.03), lamp: [0.1, 0.9, 0.12, 0.9] }, skid: 1, plate: 0.3 }, lamp: { hT: [[0, 0.8], [1, 1]], hB: [[0, 0.2], [1, 0]], hh: 0.045, hx0: 0.72, hf: 0.98 } }, // הפנסים נעלמים בתוך הסבכה
  thor: { face: { g: { w: 0.33, y: [0.8, 0.9], pts: [[0, 1], [1, 1]], frame: 'none', fill: 'solid', logo: 0.5 }, low: { y: [0.1, 0.5], w: [0.2, 0.25], n: 3 }, skid: 1, drl: [[0.29, 0.745, 0.42, 0.745, 0.29, 0.785, 0.42, 0.785]], plate: 0.38 }, lamp: { hT: [[0, 1], [1, 1]], hB: [[0, 0], [1, 0]], hh: 0.17, hx0: 0.62, hf: 0.92 } },
  quadpt: { face: { low: { y: [0.1, 0.34], w: [0.2, 0.26], n: 2 }, duct: { c: [[0.31, 0.2], [0.45, 0.22], [0.31, 0.5], [0.46, 0.62]], lamp: [0.12, 0.94, 0.3, 0.95] }, plate: 0.4 }, lamp: { hT: [[0, 0.9], [1, 1.25]], hB: [[0, 0.3], [0.6, 0], [1, 0.4]], hh: 0.085, hx0: 0.52 } },
  thinbar: { face: { low: { y: [0.08, 0.34], w: [0.3, 0.36], n: 1 }, plate: 0.42 }, lamp: { hT: [[0, 1], [1, 1.1]], hB: [[0, 0.3], [1, 0.1]], hh: 0.06, hx0: 0.5, hf: 0.94, rib: 1 }, hl: 'line' },
  tiger: { face: { g: { w: 0.4, y: [0.14, 0.4], pts: [[0, 0.9], [1, 1]], frame: 'none', fill: 'mesh', logo: 0 }, drl: [[0.3, 0.62, 0.325, 0.62, 0.33, 0.9, 0.355, 0.9], [0.35, 0.56, 0.372, 0.56, 0.375, 0.86, 0.397, 0.86]], skid: 1, plate: 0.42 }, lamp: { hT: [[0, 1], [1, 1]], hB: [[0, 0], [1, 0.06]], hh: 0.36, hx0: 0.79 } }, // פנסים אנכיים
  slit: { face: { g: { w: 0.29, y: [0.64, 0.92], pts: [[0, 0.96], [1, 1]], frame: 'chrome', fw: 0.018, fill: 'bars', rib: 'chrome', n: 3, t: 0.014, logo: 0 }, low: { y: [0.1, 0.24], w: [0.4, 0.42], n: 1, frame: 'chrome' }, plate: 0.38 }, lamp: { hT: [[0, 1], [1, 1.02]], hB: [[0, 0.1], [0.5, 0], [1, 0.1]], hh: 0.1, hx0: 0.55 } },
  round: { face: { g: { w: 0.24, y: [0.52, 0.8], pts: hex, frame: 'chrome', fill: 'bars', rib: 'chrome', n: 2, t: 0.01, logo: 0 }, low: { y: [0.1, 0.32], w: [0.3, 0.27], n: 1 }, plate: 0.28 }, hl: 'round', lamp: { hcW: [0.345], hr: 0.105, hf: 0.76 } },
  super: { face: { low: { y: [0.12, 0.5], w: [0.25, 0.2] }, duct: { c: [[0.29, 0.14], [0.45, 0.16], [0.33, 0.52], [0.455, 0.56]] }, plate: 0.4 }, lamp: { ...L.swept, hh: 0.13, hx0: 0.46 } },
  gt: { face: { g: { w: 0.29, y: [0.3, 0.76], pts: [[0, 0.72], [0.45, 1], [1, 0.8]], frame: 'chrome', fill: 'vert', rib: 'gloss', n: 11, logo: 0.6 }, duct: { c: DUCT(0.35, 0.45, 0.12, 0.34, 0.02) }, plate: 0.16 }, lamp: { ...L.drop, hh: 0.14, hx0: 0.52 } },
  work: { face: { g: { w: 0.43, y: [0.58, 0.88], pts: [[0, 1], [1, 1]], frame: 'gloss', fill: 'bars', rib: 'metalD', n: 3, t: 0.022 }, low: { y: [0.16, 0.36], w: [0.3, 0.32], n: 1 }, plate: 0.36 }, lamp: { ...L.block, hh: 0.17, hx0: 0.62 } },
  van: { face: { g: { w: 0.3, y: [0.6, 0.8], pts: smile, frame: 'none', fill: 'bars', rib: 'metalD', n: 2, logo: 0.5 }, low: { y: [0.2, 0.4], w: [0.36, 0.33], n: 2 }, plate: 0.42 }, lamp: { hT: [[0, 0.62], [0.5, 0.9], [1, 1.15]], hB: [[0, 0.3], [0.3, 0], [0.8, 0.06], [1, 0.5]], hh: 0.26, hx0: 0.58 } },
};
export const BACK = {
  family: { back: { bw: 0.2 }, lamp: { ...TL.wide, th: 0.17, tx0: 0.42 }, tl: 'L' },
  rib: { back: { rib: 'none' }, lamp: { ...TL.thin, th: 0.12, tx0: 0.42, rib: 1 }, tl: 'line' },
  cee: { back: { rib: 'chrome', bw: 0.24 }, lamp: { ...TL.cee, th: 0.2, tx0: 0.44 }, tl: 'L' },
  tri: { back: {}, lamp: { ...TL.tri, th: 0.23, tx0: 0.55 }, tl: 'L' },
  tall: { back: {}, lamp: { ...TL.tall, th: 0.42, tx0: 0.7 }, tl: 'vert' },
  thinbar: { back: { rib: 'none' }, lamp: { tT: [[0, 1], [1, 1.1]], tB: [[0, 0], [1, 0]], th: 0.05, tx0: 0.16, rib: 1 }, tl: 'line' },
  round: { back: {}, lamp: { tcW: [0.36, 0.25], tr: 0.07 }, tl: 'round' },
  panel: { back: { bw: 0.16 }, lamp: { tT: [[0, 1], [1, 1]], tB: [[0, 0], [1, 0.06]], th: 0.15, tx0: 0.34 }, tl: 'line' },
  lowbox: { back: { rib: 'none' }, lamp: { tT: [[0, 1], [1, 1]], tB: [[0, 0], [1, 0]], th: 0.13, tx0: 0.62, tf: 0.42 }, tl: 'line', nobar: 1 },
  tower: { back: { rib: 'none' }, lamp: { tT: [[0, 1], [1, 1]], tB: [[0, 0], [1, 0]], th: 0.42, tx0: 0.72, tf: 1.04 }, tl: 'vert' },
  hammerR: { back: { panel: [0.3, 0.78, 0.86], rib: 'none' }, lamp: { tT: [[0, 1], [1, 1.05]], tB: [[0, 0.62], [0.55, 0.56], [0.7, 0], [1, 0]], th: 0.26, tx0: 0.4 }, tl: 'L' },
  claws: { back: { rib: 'none', rl: [[0.33, 0.52, 0.37, 0.52, 0.37, 0.8, 0.41, 0.8], [0.4, 0.52, 0.44, 0.52, 0.44, 0.8, 0.48, 0.8]] }, lamp: { tT: [[0, 1], [1, 1.05]], tB: [[0, 0], [1, 0]], th: 0.05, tx0: 0.2, rib: 1 }, tl: 'line' },
  pillars: { back: { rib: 'none', panel: [0.4, 0.62, 0.9] }, lamp: { tT: [[0, 1], [1, 1]], tB: [[0, 0], [1, 0]], th: 0.24, tx0: 0.74, tf: 0.92 }, tl: 'vert' },
  slimtall: { back: { rib: 'none', rl: [[0.33, 0.62, 0.36, 0.62, 0.36, 0.98, 0.385, 0.98]] }, lamp: { tT: [[0, 1], [1, 1]], tB: [[0, 0], [1, 0]], th: 0.62, tx0: 0.84, tf: 1.08 }, tl: 'vert' },
  black: { back: { rib: 'none', panel: [0.44, 0.56, 0.72] }, lamp: { tT: [[0, 1], [1, 1]], tB: [[0, 0], [1, 0]], th: 0.42, tx0: 0.79, tf: 0.94 }, tl: 'vert' },
  boom: { back: { bw: 0.22 }, lamp: { ...TL.boom, th: 0.36, tx0: 0.5 }, tl: 'L' },
};
const LOOKS = {
  // ---- משפחתיות ----
  sedan: ['sedan', 'family', 'family', { hood: 1.34, ws: 0.8, roof: 1.27, rw: 0.76, nose: 0.77, belt: 0.95, tail: 1.05 }],
  taxi: ['sedan', 'plain', 'family', { hood: 1.32, ws: 0.76, roof: 1.36, rw: 0.66, nose: 0.78, belt: 0.95, tail: 1.04 }, { nu: { side: S2 } }],
  police: ['sedan', 'star', 'cee', { hood: 1.4, ws: 0.76, roof: 1.36, rw: 0.7, nose: 0.79, belt: 0.96, tail: 1.05 }],
  compact: ['formal', 'plain', 'tri', { hood: 1.24, ws: 0.72, roof: 1.42, rw: 0.56, nose: 0.76, belt: 0.95, tail: 1.05 }, { nu: { side: S4, kick: 0.05 } }],
  liftback: ['fast', 'mask', 'cee', { hood: 1.3, ws: 0.82, roof: 1.02, rw: 1.14, nose: 0.77, belt: 0.96, tail: 1.04 }, { lamp: { hx0: 0.58, hh: 0.12 } }],
  sedan3: ['fast', 'sport', 'rib', { hood: 1.42, ws: 0.78, roof: 1.0, rw: 0.92, nose: 0.74, belt: 0.94, tail: 1.04 }],
  ev: ['egg', 'ev', 'rib', { hood: 1.1, ws: 1.06, roof: 1.0, rw: 1.12, nose: 0.72, belt: 0.93, tail: 1.02 }],
  wagon: ['wagon', 'kidney', 'cee', { hood: 1.32, ws: 0.76, roof: 1.98, rw: 0.44, nose: 0.76, belt: 0.95, tail: 0.98 }],
  allroad: ['wagon', 'xface', 'family', { hood: 1.34, ws: 0.72, roof: 2.3, rw: 0.36, nose: 0.88, belt: 1.03, tail: 1.05 }, { nu: { rake: 0.03, zf: 0.5, pf: 2.8 } }],
  // ---- עירוניות ----
  polo: ['hatch', 'plain', 'tri', { hood: 0.98, ws: 0.76, roof: 1.42, rw: 0.56, nose: 0.76, belt: 0.95, tail: 0.98 }, { lamp: { hx0: 0.38 } }],
  hothatch: ['hatch', 'sport', 'cee', { hood: 1.1, ws: 0.8, roof: 1.34, rw: 0.66, nose: 0.74, belt: 0.95, tail: 1.0 }, { nu: { side: S3, tuck: 0.075, waist: 0.036 } }],
  evhatch: ['egg', 'evbar', 'rib', { hood: 0.86, ws: 1.02, roof: 1.52, rw: 0.56, nose: 0.82, belt: 0.98, tail: 1.0 }, { nu: { zr: 0.32, kick: 0.09, fast: 0.95 } }],
  // ---- רכבי פנאי ----
  suv: ['cube', 'hammer', 'hammerR', { hood: 1.2, ws: 0.62, roof: 2.12, rw: 0.44, nose: 1.05, belt: 1.09, tail: 1.1 }, { nu: { bump: [0.27, 0.27], archN: 3, kick: 0.05, qw: 0.3 }, rim: 'twin7', drop: ['rails'], add: ['roofBlack', 'visor'] }],
  crossover: ['chisel', 'jewel', 'claws', { hood: 1.14, ws: 0.74, roof: 1.72, rw: 0.56, nose: 0.95, belt: 1.03, tail: 1.1 }, { nu: { qw: 0.2 }, rim: 'swirl8', drop: ['railsBlack'], add: ['visor'] }],
  minisuv: ['cube', 'thor', 'pillars', { hood: 0.92, ws: 0.66, roof: 2.16, rw: 0.2, nose: 0.88, belt: 1.02, tail: 1.02 }, { nu: { bump: [0.19, 0.19], arcF: 0.05, kick: 0.03, archN: 2.4, sill: 0.13, qw: 0.1 }, rim: 'blade5', drop: ['railsBlack', 'cladding'] }],
  coupesuv: ['fast', 'quadpt', 'thinbar', { hood: 1.26, ws: 0.76, roof: 0.88, rw: 1.44, nose: 0.96, belt: 1.05, tail: 1.1 }, { nu: { hp: 2.4, rE: 0.12, rake: 0.06, zf: 0.56, pf: 2.4, tuck: 0.09, hip: 0.06, fend: 0.035, dome: -0.02, sill: 0.13 }, rim: 'y6', drop: ['cladding'], add: ['ducktail', 'glassRoof'] }],
  evsuv: ['egg', 'thinbar', 'thinbar', { hood: 0.84, ws: 1.18, roof: 1.42, rw: 0.84, nose: 0.82, belt: 0.98, tail: 1.13 }, { nu: { arcF: 0.1, arcR: 0.09, side: { lo: [0.2, 0.24], hi: [0.8, 0.84], a: 0.01, haunch: 0 } }, lamp: { hx0: 0.5 }, drop: ['railsBlack'], add: ['glassRoof', 'ducktail'] }],
  midsuv: ['block', 'tiger', 'slimtall', { hood: 0.98, ws: 0.62, roof: 2.7, rw: 0.04, nose: 1.0, belt: 1.08, tail: 1.08 }, { rim: 'geo', drop: ['railsBlack', 'roofBlack'], add: ['visor', 'floatRoof'] }],
  luxsuv: ['rover', 'slit', 'black', { hood: 1.36, ws: 0.68, roof: 2.14, rw: 0.44, nose: 1.02, belt: 1.13, tail: 1.12 }, { rim: 'mesh10', drop: ['rails'], add: ['floatRoof', 'roofBlack'] }],
  policesuv: ['box', 'mask', 'tall', { hood: 1.3, ws: 0.6, roof: 2.4, rw: 0.28, nose: 1.02, belt: 1.12, tail: 1.1 }],
  jeep: ['gbox', 'gface', 'lowbox', { nose: 1.17, belt: 1.24, tail: 1.24 }, { nu: { zf: 0.09, pf: 7, waist: 0.012, hp: 5, tuck: 0.02, bump: [0.34, 0.26] }, rim: 'bead', drop: ['roofContrast'], add: ['gbits'] }],
  jeepopen: ['gbox', 'roundbar', 'tower', { nose: 1.13, belt: 1.22, tail: 1.22 }, { nu: { zf: 0.24, pf: 4, waist: 0.045, archN: 4 }, lamp: { th: 0.3 }, rim: 'offroad' }],
  // ---- מיניוואנים ----
  minivan: ['mono', 'cute', 'boom', { hood: 0.9, ws: 1.02, roof: 2.05, rw: 0.32, nose: 0.88, belt: 1.0, tail: 1.02 }],
  mpv: ['mono', 'family', 'tall', { hood: 1.0, ws: 1.04, roof: 2.62, rw: 0.28, nose: 0.92, belt: 1.04, tail: 1.04 }, { lamp: { hh: 0.16 } }],
  grandmpv: ['box', 'grand', 'rib', { hood: 1.08, ws: 0.86, roof: 2.78, rw: 0.2, nose: 0.98, belt: 1.06, tail: 1.05 }, { nu: { arcF: 0.07, bow: 0.15, hp: 1.8 } }],
  jogger: ['wagon', 'split', 'tall', { hood: 1.0, ws: 0.76, roof: 2.2, rw: 0.28, nose: 0.94, belt: 1.05, tail: 1.05 }, { nu: { rake: 0.03, zf: 0.44, pf: 2.8, side: S3 } }],
  taximpv: ['mono', 'plain', 'tall', { hood: 0.96, ws: 1.0, roof: 2.35, rw: 0.28, nose: 0.92, belt: 1.03, tail: 1.03 }, { lamp: { hh: 0.18 } }],
  // ---- ספורט ----
  sportsedan: ['fast', 'sport', 'boom', { hood: 1.5, ws: 0.76, roof: 1.12, rw: 0.84, nose: 0.76, belt: 0.95, tail: 1.05 }, { nu: { tuck: 0.09, waist: 0.045, dome: 0.03 }, face: { g: { w: 0.27, y: [0.34, 0.9], frame: 'silver' } }, lamp: { th: 0.24 } }],
  muscle: ['muscle', 'muscle', 'panel', { hood: 1.76, ws: 0.66, roof: 0.82, rw: 0.86, nose: 0.82, belt: 0.95, tail: 1.03 }],
  rearsport: ['drop', 'beetle', 'rib', { hood: 1.28, ws: 0.78, roof: 0.56, rw: 1.42, nose: 0.7, belt: 0.89, tail: 0.93 }, { nu: { rC: 0.1 }, lamp: { th: 0.08, tx0: 0.3 } }],
  wedge: ['super', 'blades', 'rib', { hood: 1.16, ws: 1.12, roof: 0.42, rw: 1.4, nose: 0.55, belt: 0.79, tail: 0.95 }, { lamp: { rib: 0, th: 0.12, tx0: 0.42 } }],
  superv12: ['super', 'slash', 'tri', { hood: 1.08, ws: 1.22, roof: 0.4, rw: 1.5, nose: 0.56, belt: 0.81, tail: 0.98 }, { nu: { zf: 0.44, pf: 2.9, side: { lo: [0.16, 0.56], hi: [0.62, 0.88], a: 0.05, haunch: 0 } }, lamp: { th: 0.12, tx0: 0.44 } }],
  comet: ['drop', 'orbit', 'rib', { hood: 1.22, ws: 0.92, roof: 0.52, rw: 1.48, nose: 0.52, belt: 0.72, tail: 0.84 }, { nu: { arcF: 0.015 }, lamp: { th: 0.07, tx0: 0.24 } }],
  hatch: ['hatch', 'round', 'tall', { hood: 1.0, ws: 0.6, roof: 1.62, rw: 0.44, nose: 0.82, belt: 0.98, tail: 1.0 }, { nu: { rake: 0.02, kick: 0.03, side: S2, rC: 0.09, bow: 0.12 }, lamp: { th: 0.3, tx0: 0.6 } }],
  sport: ['fast', 'super', 'thinbar', { hood: 1.72, ws: 0.82, roof: 0.5, rw: 0.92, nose: 0.68, belt: 0.88, tail: 0.95 }, { nu: { rake: 0.08, tuck: 0.1, waist: 0.045 } }],
  gt: ['fast', 'gt', 'rib', { hood: 1.76, ws: 0.76, roof: 0.72, rw: 1.0, nose: 0.72, belt: 0.92, tail: 0.98 }, { nu: { rake: 0.05 }, lamp: { th: 0.08 } }],
  midengine: ['super', 'slash', 'round', { hood: 1.06, ws: 1.08, roof: 0.52, rw: 1.12, nose: 0.6, belt: 0.82, tail: 0.96 }, { nu: { rC: 0.09 } }],
  superv8: ['drop', 'blades', 'round', { hood: 1.18, ws: 1.06, roof: 0.44, rw: 1.24, nose: 0.6, belt: 0.82, tail: 0.94 }],
  hyperev: ['drop', 'orbit', 'thinbar', { hood: 1.12, ws: 1.14, roof: 0.54, rw: 1.4, nose: 0.6, belt: 0.82, tail: 0.92 }],
  limo: ['formal', 'star', 'cee', { hood: 1.6, ws: 0.74, roof: 4.5, rw: 0.72, nose: 0.8, belt: 0.97, tail: 1.05 }],
  offroader: ['land', 'heritage', 'tower', { hood: 1.3, ws: 0.44, roof: 2.76, rw: 0.13, nose: 1.1, belt: 1.2, tail: 1.18 }, { rim: 'six' }],
  // ---- טנדרים ----
  pickup: ['pick', 'ladder', 'tall', { hood: 1.42, ws: 0.6, roof: 1.44, rw: 0.1, nose: 1.08, belt: 1.18, tail: 1.18 }],
  workpickup: ['pick', 'work', 'tall', { hood: 1.4, ws: 0.56, roof: 0.78, rw: 0.1, nose: 1.0, belt: 1.12, tail: 1.1 }],
  offpickup: ['pick', 'grand', 'tall', { hood: 1.5, ws: 0.6, roof: 1.44, rw: 0.1, nose: 1.2, belt: 1.3, tail: 1.24 }, { nu: { waist: 0.045 }, face: { g: { frame: 'gloss', rib: 'gloss', n: 3, t: 0.03, logo: 0.55 }, skid: 1 } }],
  maint: ['pick', 'work', 'tall', { hood: 1.42, ws: 0.6, roof: 1.44, rw: 0.1, nose: 1.08, belt: 1.2, tail: 1.18 }],
  minipickup: ['pick', 'split', 'tall', { hood: 1.2, ws: 0.6, roof: 1.06, rw: 0.1, nose: 0.98, belt: 1.1, tail: 1.1 }, { lamp: { th: 0.34 } }],
  // ---- ואנים והצלה ----
  citivan: ['van', 'van', null, { hood: 0.94, ws: 0.78, roof: 3.0, rw: 0, nose: 0.94, belt: 1.12, tail: 1.08 }, { nu: { arcF: 0.12, winTop: 1.68, zf: 0.58, pf: 2.4, kick: 0.02 }, face: { g: { w: 0.24 } }, lamp: { hh: 0.22, hx0: 0.5 }, rim: 'twin7' }],
  cargovan: ['van', 'master', null, { hood: 0.96, ws: 0.92, roof: 3.42, rw: 0, nose: 1.04, belt: 1.27, tail: 1.22 }, { nu: { arcF: 0.3, arcFt: 0.22, winTop: 1.9, zf: 0.62, pf: 2.3, rake: 0.08, rC: 0.13 } }],
  longvan: ['van', 'sprint', null, { hood: 1.04, ws: 0.78, roof: 3.98, rw: 0, nose: 1.1, belt: 1.29, tail: 1.2 }, { nu: { arcF: 0.42, arcFt: 0.12, winTop: 1.94, kick: 0.05 } }],
  delivan: ['van', 'capsule', null, { hood: 0.62, ws: 0.44, roof: 4.26, rw: 0, nose: 1.12, belt: 1.31, tail: 1.2 }, { nu: { hp: 1.4, arcF: 0.12, arcFt: 0.08, winTop: 1.98, zf: 0.42, pf: 3, rake: 0.02, rC: 0.16, bow: 0.16 }, rim: 'blade5' }],
  servicevan: ['van', 'porter', null, { hood: 1.0, ws: 0.8, roof: 3.02, rw: 0, nose: 1.02, belt: 1.18, tail: 1.14 }, { nu: { arcF: 0.14, winTop: 1.78, zf: 0.44, pf: 3.2 }, rim: 'alloy' }],
  ambulance: ['van', 'sprint', null, { hood: 1.04, ws: 0.82, roof: 4.42, rw: 0, nose: 1.12, belt: 1.34, tail: 1.2 }, { nu: { arcF: 0.62, arcFt: 0.13, winTop: 2.0 } }],
  // ---- יוקרה ----
  exec: ['formal', 'kidney', 'cee', { hood: 1.5, ws: 0.76, roof: 1.3, rw: 0.78, nose: 0.8, belt: 0.97, tail: 1.06 }],
  luxury: ['formal', 'star', 'boom', { hood: 1.62, ws: 0.74, roof: 1.52, rw: 0.74, nose: 0.82, belt: 0.98, tail: 1.07 }, { nu: { kick: 0.02, side: S2 }, lamp: { th: 0.26 } }],
};
const CAB = (x = {}) => ({ cab: 1, hp: 1.2, rE: 0.05, rake: 0.02, zf: 0.2, pf: 4.5, liftF: 0.02, tuck: 0.03, waist: 0, side: { lo: [0.3, 0.3], hi: [0.86, 0.86], a: 0.008, haunch: 0 }, kick: 0, rC: 0.09, arcF: 0.03, arcFt: 0.3, arcR: 0, bow: 0.1, ...x });
// קבינות: d — מידות הקבינה (hood + ws + roof קבוע: המרכב מתחיל באותו מקום), nu — קו החלון, face — חזית משלה
const CABS = {
  lighttruck: { d: { hood: 0.17, ws: 0.4, nose: 1.32, belt: 1.66, cabH: 2.44 }, nu: { winTop: 2.14, tuck: 0.05, rC: 0.12 }, front: 'eLight' },
  turbo_light: { d: { hood: 0.17, ws: 0.36, nose: 1.34, belt: 1.67, cabH: 2.46 }, nu: { winTop: 2.16, gap2: 0.16 }, front: 'cityTruck' },
  tow: { d: { hood: 0.86, ws: 0.44, nose: 1.28, belt: 1.61, cabH: 2.36 }, nu: { winTop: 2.06, hp: 2.6, zf: 0.34, pf: 3.6, rE: 0.1, dome: 0.03, ridge: 0.3 }, front: 'nosed' },
  turbo_tow: { d: { hood: 0.86, ws: 0.44, nose: 1.28, belt: 1.61, cabH: 2.36 }, nu: { winTop: 2.06, hp: 2.6, zf: 0.34, pf: 3.6, rE: 0.1, dome: 0.03, ridge: 0.3 }, front: 'nosed' },
  boxamb: { d: { hood: 1.0, ws: 0.52, nose: 1.28, belt: 1.55, cabH: 2.4 }, nu: { winTop: 2.1, hp: 2.4, zf: 0.36, pf: 3.2, rE: 0.1, dome: 0.04, ridge: 0.34 }, front: 'nosed' },
  heavytow: { d: { hood: 0.17, ws: 0.34, nose: 1.5, belt: 1.84, cabH: 2.86 }, nu: { winTop: 2.52 }, front: 'heavy' },
  turbo_heavytow: { d: { hood: 0.17, ws: 0.34, nose: 1.5, belt: 1.84, cabH: 2.86 }, nu: { winTop: 2.52 }, front: 'heavy' },
  turbo_flatbed: { d: { hood: 0.17, ws: 0.38, nose: 1.44, belt: 1.8, cabH: 2.78 }, nu: { winTop: 2.44, rC: 0.12, zf: 0.28 }, front: 'cityTruck' },
  firetruck: { d: { hood: 0.18, ws: 0.32, nose: 1.46, belt: 1.83, cabH: 2.78 }, nu: { winTop: 2.4 }, fire: 1 },
  pumper: { d: { hood: 0.16, ws: 0.2, nose: 1.46, belt: 1.83, cabH: 2.72 }, nu: { winTop: 2.42, zf: 0.12, pf: 7, rC: 0.06, bow: 0.02 }, fire: 1, front: 'pumper' },
};
const FLEET = {
  turbo_van: ['van', 'custom', null, { hood: 1.16, ws: 0.64, roof: 3.52, rw: 0, nose: 1.1, belt: 1.24, tail: 1.2 }, { nu: { arcF: 0.12, arcFt: 0.1, arcR: 0.1, arcRt: 0.5, winTop: 1.86, zf: 0.5, pf: 3, rake: 0.04, hp: 2.2, rC: 0.14 } }],
  turbo_bus: ['van', 'minibus', null, { hood: 0.42, ws: 0.44, roof: 4.94, rw: 0, nose: 1.02, belt: 1.12, tail: 1.1 }, { nu: { hp: 1.2, rE: 0.08, rake: 0.02, zf: 0.34, pf: 3.4, arcF: 0.1, arcFt: 0.1, winTop: 2.06, bow: 0.14 }, rim: 'bus', doors: [[3.62, 4.52, 0.4, 2], [2.5, 3.56, 0.4, 2]] }],
  turbo_ambulance: ['van', 'transit', null, { hood: 0.9, ws: 1.0, roof: 4.38, rw: 0, nose: 1.02, belt: 1.32, tail: 1.2 }, { nu: { arcF: 0.6, arcFt: 0.34, arcR: 0.06, arcRt: 0.7, winTop: 2.0, zf: 0.44, pf: 3.2 } }],
};
const cabLook = (T) => { for (const [id, c] of Object.entries(CABS)) if (T[id]) {
  const t = T[id], d = { ...t.d, ...c.d }, f = c.front ? ribs(FRONT[c.front]) : null, lamp = f ? { ...f.lamp } : t.ds.lamp; d.roof = Math.round((t.d.hood + t.d.ws + t.d.roof - d.hood - d.ws) * 1000) / 1000; d.tail = Math.min(t.d.tail, d.belt);
  if (f) { if (lamp.hcW) { lamp.hc = lamp.hcW.map((q) => q * d.W); lamp.hy = d.gc + (d.nose - d.gc) * lamp.hf; } else { lamp.ht = d.gc + (d.nose - d.gc) * lamp.hf; } }
  T[id] = { ...t, d, ds: { ...t.ds, nu: CAB(c.nu), ...(c.fire ? { hl: 'rect', gr: 'slit' } : {}), ...(f ? { face: f.face, hl: f.hl || 'slim', lamp } : {}), ...(id === 'boxamb' ? {} : { cab: { visor: !!c.fire, ...(c.fire ? { fire: true } : {}) } }) } };
} };
const merge = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b || {})) o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] ? merge(o[k], v) : v; return o; };
/** אחרי צי טורבו: הקבינות, והדגמים של הצי שיש להם מראה משלהם */
// בטבלאות פס הגריל / פס האור נקרא rib; ב-trim_face.js וב-lamps.js שמו bar
const ribs = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k === 'rib' ? 'bar' : k, ribs(v)])) : o);
export function applyFleet(T) { cabLook(T); applyBodies(T, FLEET); }
export function applyBodies(T, list = LOOKS) {
  for (const [id, [body, front, back, d, x = {}]] of Object.entries(list)) {
    const t = T[id], nd = { ...t.d }, W = t.d.W, f = ribs(FRONT[front]), b = ribs(BACK[back] || {}), ft = x.drop ? (t.ds.feat || []).filter((q) => !x.drop.includes(q)) : (t.ds.feat || []).map((q) => (q === 'spoiler' ? 'ducktail' : q)); // הלוח השטוח בלט מעבר לזנב המעוגל
    for (const k of V) if (d[k] != null) nd[k] = d[k];
    nd.trunk = Math.round((nd.L - nd.hood - nd.ws - nd.roof - nd.rw) * 1000) / 1000;
    const lamp = { ...f.lamp, ...b.lamp, ...ribs(x.lamp || {}) };
    if (lamp.hcW) { lamp.hc = lamp.hcW.map((q) => q * W); lamp.hy = nd.gc + (nd.nose - nd.gc) * lamp.hf; }
    else if (lamp.hf) lamp.ht = nd.gc + (nd.nose - nd.gc) * lamp.hf;
    if (lamp.tf) lamp.tt = nd.gc + (Math.min(nd.tail, nd.belt + 0.04) - nd.gc) * lamp.tf;
    if (b.nobar) lamp.bar = 0;
    if (lamp.tcW) lamp.tc = lamp.tcW.map((q) => q * W);
    if (lamp.hx0) lamp.hx0 *= W / 1.85; if (lamp.tx0) lamp.tx0 *= W / 1.85;
    T[id] = { ...t, d: nd, ...(x.doors ? { doors: x.doors } : {}), ds: { ...t.ds, ...(x.rim ? { rim: x.rim } : {}), feat: [...new Set([...(ft || []), ...(x.add || [])])], hl: f.hl || (front === 'evbar' ? 'line' : 'slim'), tl: b.tl || t.ds.tl, nu: merge(BODY[body], x.nu), face: merge(f.face, x.face), back: merge(b.back, x.back), lamp } };
  }
}
