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
  family: { face: { g: { w: 0.215, y: [0.66, 0.9], pts: trap, frame: 'gloss', fill: 'bars', bar: 'frame', n: 3, wing: 1 }, low: { y: [0.1, 0.36], w: [0.3, 0.24], n: 2 }, duct: { c: DUCT(0.345, 0.43, 0.14, 0.4), fog: 1 }, plate: 0.38 }, lamp: { ...L.swept, hh: 0.135, hx0: 0.36 } },
  plain: { face: { g: { w: 0.24, y: [0.7, 0.83], pts: smile, frame: 'chrome', fg: 1, fill: 'bars', bar: 'gloss', n: 1, logo: 0.5 }, low: { y: [0.1, 0.44], w: [0.24, 0.31], n: 3 }, plate: 0.44 }, lamp: { ...L.eye, hh: 0.165, hx0: 0.42 } },
  sport: { face: { g: { w: 0.25, y: [0.42, 0.88], pts: hex, frame: 'gloss', fill: 'mesh' }, duct: { c: DUCT(0.33, 0.45, 0.12, 0.46, 0.05), drl: 1 }, low: { y: [0.1, 0.24], w: [0.27, 0.25] }, plate: 0.29 }, lamp: { ...L.blade, hh: 0.13, hx0: 0.42 } },
  kidney: { face: { g: { w: 0.19, y: [0.36, 0.92], pts: shield, frame: 'silver', fill: 'vert', bar: 'silver', n: 9, logo: 0 }, low: { y: [0.09, 0.24], w: [0.24, 0.26] }, duct: { c: DUCT(0.32, 0.45, 0.12, 0.38, 0.03) }, plate: 0.17 }, lamp: { ...L.hook, hh: 0.14, hx0: 0.4 } },
  star: { face: { g: { w: 0.27, y: [0.42, 0.9], pts: trap, frame: 'chrome', fw: 0.022, fill: 'bars', bar: 'chrome', n: 3, t: 0.016, logo: 0.6 }, low: { y: [0.1, 0.28], w: [0.33, 0.3], n: 1, frame: 'chrome' }, plate: 0.2 }, lamp: { ...L.drop, hh: 0.15, hx0: 0.56 } },
  ev: { face: { low: { y: [0.12, 0.34], w: [0.26, 0.32], n: 1 }, duct: { c: DUCT(0.38, 0.45, 0.2, 0.52, 0.0), drl: 1 }, plate: 0.42 }, lamp: { ...L.blade, hh: 0.115, hx0: 0.42 } },
  evbar: { face: { g: { w: 0.42, y: [0.7, 0.8], pts: [[0, 1], [1, 1]], frame: 'none', fill: 'solid', logo: 0.5 }, low: { y: [0.1, 0.32], w: [0.32, 0.28], n: 2 }, plate: 0.42 }, lamp: { ...L.block, hh: 0.1, hx0: 0.5, bar: 1, hf: 0.885 } },
  cute: { face: { g: { w: 0.17, y: [0.8, 0.88], pts: smile, frame: 'none', fill: 'solid', logo: 0.4 }, low: { y: [0.12, 0.5], w: [0.36, 0.28], n: 3, sm: 0.02 }, plate: 0.42 }, lamp: { ...L.eye, hh: 0.19, hx0: 0.4 } },
  ladder: { face: { g: { w: 0.3, y: [0.56, 0.9], pts: [[0, 0.94], [1, 1]], frame: 'chrome', fill: 'bars', bar: 'silver', n: 3, t: 0.03 }, low: { y: [0.16, 0.36], w: [0.34, 0.38], n: 1 }, skid: 1, plate: 0.36 }, lamp: { ...L.block, hh: 0.19, hx0: 0.6 } },
  xface: { face: { g: { w: 0.24, y: [0.5, 0.9], pts: hex, frame: 'chrome', fill: 'mesh', wing: 1 }, low: { y: [0.17, 0.34], w: [0.3, 0.26], n: 1 }, duct: { c: DUCT(0.36, 0.455, 0.2, 0.46), fog: 1 }, skid: 1, plate: 0.35 }, lamp: { ...L.swept, hh: 0.15, hx0: 0.46 } },
  split: { face: { g: { w: 0.4, y: [0.8, 0.93], pts: [[0, 0.98], [1, 1]], frame: 'none', fill: 'solid', logo: 0.5 }, low: { y: [0.2, 0.5], w: [0.27, 0.3], n: 3 }, duct: { c: DUCT(0.33, 0.46, 0.44, 0.7, 0.0), lamp: [0.08, 0.92, 0.1, 0.9] }, skid: 1, plate: 0.36 }, lamp: { ...L.blade, hh: 0.075, hx0: 0.6 } }, // פס יום דק למעלה, הפנס הראשי בפגוש
  mask: { face: { g: { w: 0.33, y: [0.6, 0.9], pts: [[0, 0.8], [0.4, 1], [1, 1]], frame: 'gloss', fill: 'bars', bar: 'gloss', n: 2, t: 0.03 }, low: { y: [0.17, 0.4], w: [0.36, 0.3], n: 2 }, skid: 1, plate: 0.42 }, lamp: { ...L.block, hh: 0.14, hx0: 0.63 } },
  grand: { face: { g: { w: 0.29, y: [0.4, 0.94], pts: [[0, 0.8], [0.5, 1], [1, 0.97]], frame: 'chrome', fw: 0.026, fill: 'bars', bar: 'chrome', n: 5, t: 0.014, logo: 0.62 }, duct: { c: DUCT(0.36, 0.455, 0.14, 0.4, 0.02) }, low: { y: [0.12, 0.25], w: [0.3, 0.27] }, plate: 0.25 }, lamp: { ...L.hook, hh: 0.155, hx0: 0.6 } },
  muscle: { face: { g: { w: 0.44, y: [0.55, 0.9], pts: [[0, 0.94], [1, 1]], frame: 'gloss', fill: 'bars', bar: 'metalD', n: 3, t: 0.008, logo: 0.5 }, low: { y: [0.1, 0.34], w: [0.33, 0.36] }, plate: 0.24 }, hl: 'round', lamp: { hcW: [0.375, 0.275], hr: 0.07, hf: 0.725 } }, // ארבעה פנסים עגולים בתוך פאנל כהה לכל הרוחב
  beetle: { face: { low: { y: [0.1, 0.36], w: [0.25, 0.22], n: 2 }, duct: { c: DUCT(0.3, 0.44, 0.12, 0.38, 0.0), drl: 1 }, plate: 0.42 }, hl: 'round', lamp: { hcW: [0.365], hr: 0.115, hf: 0.86 } },
  blades: { face: { low: { y: [0.14, 0.46], w: [0.19, 0.12], n: 2 }, duct: { c: [[0.22, 0.14], [0.45, 0.16], [0.3, 0.52], [0.455, 0.66]] }, plate: 0.42 }, lamp: { hT: [[0, 0.5], [0.5, 0.86], [1, 1.25]], hB: [[0, 0.36], [0.5, 0.3], [0.62, 0], [1, 0.62]], hh: 0.12, hx0: 0.44, hf: 0.96 } },
  slash: { face: { low: { y: [0.1, 0.52], w: [0.34, 0.27], n: 2 }, duct: { c: [[0.385, 0.2], [0.455, 0.24], [0.36, 0.6], [0.455, 0.72]], drl: 1 }, plate: 0.34 }, lamp: { hT: [[0, 0.62], [1, 1.1]], hB: [[0, 0.4], [0.6, 0.3], [1, 0.6]], hh: 0.12, hx0: 0.3, hf: 0.95 } },
  orbit: { face: { g: { w: 0.44, y: [0.82, 0.9], pts: [[0, 1], [1, 1]], frame: 'none', fill: 'solid', logo: 0.5 }, low: { y: [0.12, 0.6], w: [0.17, 0.22], n: 2 }, duct: { c: [[0.24, 0.14], [0.44, 0.16], [0.29, 0.6], [0.45, 0.6]] }, plate: 0.36 }, lamp: { ...L.block, hh: 0.045, hx0: 0.26, hf: 0.91 } },
  round: { face: { g: { w: 0.24, y: [0.52, 0.8], pts: hex, frame: 'chrome', fill: 'bars', bar: 'chrome', n: 2, t: 0.01, logo: 0 }, low: { y: [0.1, 0.32], w: [0.3, 0.27], n: 1 }, plate: 0.28 }, hl: 'round', lamp: { hcW: [0.345], hr: 0.105, hf: 0.76 } },
  super: { face: { low: { y: [0.12, 0.5], w: [0.25, 0.2] }, duct: { c: [[0.29, 0.14], [0.45, 0.16], [0.33, 0.52], [0.455, 0.56]] }, plate: 0.4 }, lamp: { ...L.swept, hh: 0.13, hx0: 0.46 } },
  gt: { face: { g: { w: 0.29, y: [0.3, 0.76], pts: [[0, 0.72], [0.45, 1], [1, 0.8]], frame: 'chrome', fill: 'vert', bar: 'gloss', n: 11, logo: 0.6 }, duct: { c: DUCT(0.35, 0.45, 0.12, 0.34, 0.02) }, plate: 0.16 }, lamp: { ...L.drop, hh: 0.14, hx0: 0.52 } },
  work: { face: { g: { w: 0.43, y: [0.58, 0.88], pts: [[0, 1], [1, 1]], frame: 'gloss', fill: 'bars', bar: 'metalD', n: 3, t: 0.022 }, low: { y: [0.16, 0.36], w: [0.3, 0.32], n: 1 }, plate: 0.36 }, lamp: { ...L.block, hh: 0.17, hx0: 0.62 } },
  van: { face: { g: { w: 0.3, y: [0.6, 0.8], pts: smile, frame: 'none', fill: 'bars', bar: 'metalD', n: 2, logo: 0.5 }, low: { y: [0.2, 0.4], w: [0.36, 0.33], n: 2 }, plate: 0.42 }, lamp: { hT: [[0, 0.62], [0.5, 0.9], [1, 1.15]], hB: [[0, 0.3], [0.3, 0], [0.8, 0.06], [1, 0.5]], hh: 0.26, hx0: 0.58 } },
};
export const BACK = {
  family: { back: { bw: 0.2 }, lamp: { ...TL.wide, th: 0.17, tx0: 0.42 }, tl: 'L' },
  bar: { back: { bar: 'none' }, lamp: { ...TL.thin, th: 0.12, tx0: 0.42, bar: 1 }, tl: 'line' },
  cee: { back: { bar: 'chrome', bw: 0.24 }, lamp: { ...TL.cee, th: 0.2, tx0: 0.44 }, tl: 'L' },
  tri: { back: {}, lamp: { ...TL.tri, th: 0.23, tx0: 0.55 }, tl: 'L' },
  tall: { back: {}, lamp: { ...TL.tall, th: 0.42, tx0: 0.7 }, tl: 'vert' },
  thinbar: { back: { bar: 'none' }, lamp: { tT: [[0, 1], [1, 1.1]], tB: [[0, 0], [1, 0]], th: 0.05, tx0: 0.16, bar: 1 }, tl: 'line' },
  round: { back: {}, lamp: { tcW: [0.36, 0.25], tr: 0.07 }, tl: 'round' },
  panel: { back: { bw: 0.16 }, lamp: { tT: [[0, 1], [1, 1]], tB: [[0, 0], [1, 0.06]], th: 0.15, tx0: 0.34 }, tl: 'line' },
  boom: { back: { bw: 0.22 }, lamp: { ...TL.boom, th: 0.36, tx0: 0.5 }, tl: 'L' },
};
const LOOKS = {
  // ---- משפחתיות ----
  sedan: ['sedan', 'family', 'family', { hood: 1.34, ws: 0.8, roof: 1.27, rw: 0.76, nose: 0.77, belt: 0.95, tail: 1.05 }],
  taxi: ['sedan', 'plain', 'family', { hood: 1.32, ws: 0.76, roof: 1.36, rw: 0.66, nose: 0.78, belt: 0.95, tail: 1.04 }, { nu: { side: S2 } }],
  police: ['sedan', 'star', 'cee', { hood: 1.4, ws: 0.76, roof: 1.36, rw: 0.7, nose: 0.79, belt: 0.96, tail: 1.05 }],
  compact: ['formal', 'plain', 'tri', { hood: 1.24, ws: 0.72, roof: 1.42, rw: 0.56, nose: 0.76, belt: 0.95, tail: 1.05 }, { nu: { side: S4, kick: 0.05 } }],
  liftback: ['fast', 'mask', 'cee', { hood: 1.3, ws: 0.82, roof: 1.02, rw: 1.14, nose: 0.77, belt: 0.96, tail: 1.04 }, { lamp: { hx0: 0.58, hh: 0.12 } }],
  sedan3: ['fast', 'sport', 'bar', { hood: 1.42, ws: 0.78, roof: 1.0, rw: 0.92, nose: 0.74, belt: 0.94, tail: 1.04 }],
  ev: ['egg', 'ev', 'bar', { hood: 1.1, ws: 1.06, roof: 1.0, rw: 1.12, nose: 0.72, belt: 0.93, tail: 1.02 }],
  wagon: ['wagon', 'kidney', 'cee', { hood: 1.32, ws: 0.76, roof: 1.98, rw: 0.44, nose: 0.76, belt: 0.95, tail: 0.98 }],
  allroad: ['wagon', 'xface', 'family', { hood: 1.34, ws: 0.72, roof: 2.3, rw: 0.36, nose: 0.88, belt: 1.03, tail: 1.05 }, { nu: { rake: 0.03, zf: 0.5, pf: 2.8 } }],
  // ---- עירוניות ----
  polo: ['hatch', 'plain', 'tri', { hood: 0.98, ws: 0.76, roof: 1.42, rw: 0.56, nose: 0.76, belt: 0.95, tail: 0.98 }, { lamp: { hx0: 0.38 } }],
  hothatch: ['hatch', 'sport', 'cee', { hood: 1.1, ws: 0.8, roof: 1.34, rw: 0.66, nose: 0.74, belt: 0.95, tail: 1.0 }, { nu: { side: S3, tuck: 0.075, waist: 0.036 } }],
  evhatch: ['egg', 'evbar', 'bar', { hood: 0.86, ws: 1.02, roof: 1.52, rw: 0.56, nose: 0.82, belt: 0.98, tail: 1.0 }, { nu: { zr: 0.32, kick: 0.09, fast: 0.95 } }],
  // ---- רכבי פנאי ----
  suv: ['box', 'ladder', 'tall', { hood: 1.3, ws: 0.56, roof: 2.46, rw: 0.22, nose: 1.02, belt: 1.11, tail: 1.1 }],
  crossover: ['soft', 'xface', 'family', { hood: 1.12, ws: 0.76, roof: 1.62, rw: 0.62, nose: 0.94, belt: 1.05, tail: 1.08 }],
  minisuv: ['soft', 'split', 'tri', { hood: 1.0, ws: 0.72, roof: 1.62, rw: 0.44, nose: 0.94, belt: 1.02, tail: 1.05 }, { nu: { rake: 0.03, zf: 0.42, pf: 2.8, side: S4 } }],
  coupesuv: ['fast', 'kidney', 'bar', { hood: 1.22, ws: 0.8, roof: 1.0, rw: 1.36, nose: 0.94, belt: 1.06, tail: 1.1 }, { nu: { rE: 0.12, rake: 0.04, zf: 0.5, pf: 2.7, tuck: 0.08 }, lamp: { hx0: 0.46 } }],
  evsuv: ['egg', 'evbar', 'bar', { hood: 1.0, ws: 0.96, roof: 1.5, rw: 0.74, nose: 0.86, belt: 1.0, tail: 1.06 }],
  midsuv: ['box', 'mask', 'boom', { hood: 1.16, ws: 0.6, roof: 2.08, rw: 0.34, nose: 0.98, belt: 1.09, tail: 1.08 }, { nu: { kick: 0.05, arcR: 0.04, side: S3 } }],
  luxsuv: ['soft', 'grand', 'boom', { hood: 1.34, ws: 0.7, roof: 2.04, rw: 0.5, nose: 1.0, belt: 1.1, tail: 1.1 }, { nu: { rake: 0.02, zf: 0.44, pf: 3, hp: 2.2 } }],
  policesuv: ['box', 'mask', 'tall', { hood: 1.3, ws: 0.6, roof: 2.4, rw: 0.28, nose: 1.02, belt: 1.12, tail: 1.1 }],
  // ---- מיניוואנים ----
  minivan: ['mono', 'cute', 'boom', { hood: 0.9, ws: 1.02, roof: 2.05, rw: 0.32, nose: 0.88, belt: 1.0, tail: 1.02 }],
  mpv: ['mono', 'family', 'tall', { hood: 1.0, ws: 1.04, roof: 2.62, rw: 0.28, nose: 0.92, belt: 1.04, tail: 1.04 }, { lamp: { hh: 0.16 } }],
  grandmpv: ['box', 'grand', 'bar', { hood: 1.08, ws: 0.86, roof: 2.78, rw: 0.2, nose: 0.98, belt: 1.06, tail: 1.05 }, { nu: { arcF: 0.07, bow: 0.15, hp: 1.8 } }],
  jogger: ['wagon', 'split', 'tall', { hood: 1.0, ws: 0.76, roof: 2.2, rw: 0.28, nose: 0.94, belt: 1.05, tail: 1.05 }, { nu: { rake: 0.03, zf: 0.44, pf: 2.8, side: S3 } }],
  taximpv: ['mono', 'plain', 'tall', { hood: 0.96, ws: 1.0, roof: 2.35, rw: 0.28, nose: 0.92, belt: 1.03, tail: 1.03 }, { lamp: { hh: 0.18 } }],
  // ---- ספורט ----
  sportsedan: ['fast', 'sport', 'boom', { hood: 1.5, ws: 0.76, roof: 1.12, rw: 0.84, nose: 0.76, belt: 0.95, tail: 1.05 }, { nu: { tuck: 0.09, waist: 0.045, dome: 0.03 }, face: { g: { w: 0.27, y: [0.34, 0.9], frame: 'silver' } }, lamp: { th: 0.24 } }],
  muscle: ['muscle', 'muscle', 'panel', { hood: 1.76, ws: 0.66, roof: 0.82, rw: 0.86, nose: 0.82, belt: 0.95, tail: 1.03 }],
  rearsport: ['drop', 'beetle', 'bar', { hood: 1.28, ws: 0.78, roof: 0.56, rw: 1.42, nose: 0.7, belt: 0.89, tail: 0.93 }, { nu: { rC: 0.1 }, lamp: { th: 0.08, tx0: 0.3 } }],
  wedge: ['super', 'blades', 'bar', { hood: 1.16, ws: 1.12, roof: 0.42, rw: 1.4, nose: 0.55, belt: 0.79, tail: 0.95 }, { lamp: { bar: 0, th: 0.12, tx0: 0.42 } }],
  superv12: ['super', 'slash', 'tri', { hood: 1.08, ws: 1.22, roof: 0.4, rw: 1.5, nose: 0.56, belt: 0.81, tail: 0.98 }, { nu: { zf: 0.44, pf: 2.9, side: { lo: [0.16, 0.56], hi: [0.62, 0.88], a: 0.05, haunch: 0 } }, lamp: { th: 0.12, tx0: 0.44 } }],
  comet: ['drop', 'orbit', 'bar', { hood: 1.22, ws: 0.92, roof: 0.52, rw: 1.48, nose: 0.52, belt: 0.72, tail: 0.84 }, { nu: { arcF: 0.015 }, lamp: { th: 0.07, tx0: 0.24 } }],
  hatch: ['hatch', 'round', 'tall', { hood: 1.0, ws: 0.6, roof: 1.62, rw: 0.44, nose: 0.82, belt: 0.98, tail: 1.0 }, { nu: { rake: 0.02, kick: 0.03, side: S2, rC: 0.09, bow: 0.12 }, lamp: { th: 0.3, tx0: 0.6 } }],
  sport: ['fast', 'super', 'thinbar', { hood: 1.72, ws: 0.82, roof: 0.5, rw: 0.92, nose: 0.68, belt: 0.88, tail: 0.95 }, { nu: { rake: 0.08, tuck: 0.1, waist: 0.045 } }],
  gt: ['fast', 'gt', 'bar', { hood: 1.76, ws: 0.76, roof: 0.72, rw: 1.0, nose: 0.72, belt: 0.92, tail: 0.98 }, { nu: { rake: 0.05 }, lamp: { th: 0.08 } }],
  midengine: ['super', 'slash', 'round', { hood: 1.06, ws: 1.08, roof: 0.52, rw: 1.12, nose: 0.6, belt: 0.82, tail: 0.96 }, { nu: { rC: 0.09 } }],
  superv8: ['drop', 'blades', 'round', { hood: 1.18, ws: 1.06, roof: 0.44, rw: 1.24, nose: 0.6, belt: 0.82, tail: 0.94 }],
  hyperev: ['drop', 'orbit', 'thinbar', { hood: 1.12, ws: 1.14, roof: 0.54, rw: 1.4, nose: 0.6, belt: 0.82, tail: 0.92 }],
  limo: ['formal', 'star', 'cee', { hood: 1.6, ws: 0.74, roof: 4.5, rw: 0.72, nose: 0.8, belt: 0.97, tail: 1.05 }],
  offroader: ['box', 'ladder', 'tall', { hood: 1.26, ws: 0.44, roof: 2.8, rw: 0.13, nose: 1.08, belt: 1.18, tail: 1.16 }, { nu: { arcF: 0.02, kick: 0.01 }, face: { g: { frame: 'gloss', fill: 'vert', bar: 'gloss', n: 7, w: 0.27 } }, lamp: { hh: 0.2 } }],
  // ---- טנדרים ----
  pickup: ['pick', 'ladder', 'tall', { hood: 1.42, ws: 0.6, roof: 1.44, rw: 0.1, nose: 1.08, belt: 1.18, tail: 1.18 }],
  workpickup: ['pick', 'work', 'tall', { hood: 1.4, ws: 0.56, roof: 0.78, rw: 0.1, nose: 1.0, belt: 1.12, tail: 1.1 }],
  offpickup: ['pick', 'grand', 'tall', { hood: 1.5, ws: 0.6, roof: 1.44, rw: 0.1, nose: 1.2, belt: 1.3, tail: 1.24 }, { nu: { waist: 0.045 }, face: { g: { frame: 'gloss', bar: 'gloss', n: 3, t: 0.03, logo: 0.55 }, skid: 1 } }],
  maint: ['pick', 'work', 'tall', { hood: 1.42, ws: 0.6, roof: 1.44, rw: 0.1, nose: 1.08, belt: 1.2, tail: 1.18 }],
  minipickup: ['pick', 'split', 'tall', { hood: 1.2, ws: 0.6, roof: 1.06, rw: 0.1, nose: 0.98, belt: 1.1, tail: 1.1 }, { lamp: { th: 0.34 } }],
  // ---- ואנים והצלה ----
  citivan: ['van', 'van', null, { hood: 0.94, ws: 0.72, roof: 3.05, rw: 0, nose: 0.94, belt: 1.09, tail: 1.06 }, { nu: { arcF: 0.12, winTop: 1.68 }, face: { g: { w: 0.24 } }, lamp: { hh: 0.22, hx0: 0.5 } }],
  cargovan: ['van', 'van', null, { hood: 1.0, ws: 0.76, roof: 3.55, rw: 0, nose: 1.08, belt: 1.24, tail: 1.2 }, { nu: { arcF: 0.24, winTop: 1.93 } }],
  longvan: ['van', 'van', null, { hood: 1.02, ws: 0.76, roof: 4.0, rw: 0, nose: 1.1, belt: 1.26, tail: 1.2 }, { nu: { arcF: 0.38, arcFt: 0.18, winTop: 1.95 }, face: { g: { y: [0.42, 0.8], w: 0.27, pts: hex, fill: 'bars', n: 4, frame: 'silver' } }, lamp: { hh: 0.36 } }],
  delivan: ['van', 'van', null, { hood: 0.74, ws: 0.5, roof: 4.08, rw: 0, nose: 1.14, belt: 1.26, tail: 1.2 }, { nu: { arcF: 0.16, arcFt: 0.1, winTop: 2.0, zf: 0.34, pf: 3.6, rake: 0.02, bow: 0.12 }, face: { g: { y: [0.66, 0.8], w: 0.38, frame: 'none', fill: 'solid' }, low: { y: [0.2, 0.52], w: [0.38, 0.36], n: 4 } }, lamp: { ...L.block, hh: 0.2, hx0: 0.68 } }],
  servicevan: ['van', 'van', null, { hood: 0.94, ws: 0.72, roof: 3.16, rw: 0, nose: 1.02, belt: 1.17, tail: 1.14 }, { nu: { arcF: 0.2, winTop: 1.82 }, face: { g: { y: [0.5, 0.8], w: 0.26, pts: shield, frame: 'chrome', n: 3 } } }],
  ambulance: ['van', 'van', null, { hood: 1.04, ws: 0.82, roof: 4.42, rw: 0, nose: 1.12, belt: 1.3, tail: 1.2 }, { nu: { arcF: 0.5, arcFt: 0.15, winTop: 2.02 }, face: { g: { y: [0.44, 0.8], w: 0.32, pts: hex, frame: 'chrome', n: 4 } }, lamp: { hh: 0.32, hx0: 0.68 } }],
  // ---- יוקרה ----
  exec: ['formal', 'kidney', 'cee', { hood: 1.5, ws: 0.76, roof: 1.3, rw: 0.78, nose: 0.8, belt: 0.97, tail: 1.06 }],
  luxury: ['formal', 'star', 'boom', { hood: 1.62, ws: 0.74, roof: 1.52, rw: 0.74, nose: 0.82, belt: 0.98, tail: 1.07 }, { nu: { kick: 0.02, side: S2 }, lamp: { th: 0.26 } }],
};
// כבאיות: קבינה של משאית כיבוי (שמשה כמעט זקופה, גג נמוך מהמרכב, מראות גדולות ומדרגות — trim_trucks.js heavyCab), ולא חזית של ואן
const FIRE = { d: { hood: 0.18, ws: 0.29, nose: 1.4, belt: 1.56, tail: 1.4, cabH: 2.78 }, ds: { hl: 'rect', gr: 'slit', cab: { visor: true, fire: true } } };
const merge = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b || {})) o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] ? merge(o[k], v) : v; return o; };
export function applyBodies(T) {
  for (const id of ['firetruck', 'pumper']) { const t = T[id], d = { ...t.d, ...FIRE.d }; d.roof = Math.round((t.d.hood + t.d.ws + t.d.roof - d.hood - d.ws) * 1000) / 1000; T[id] = { ...t, d, ds: { ...t.ds, ...FIRE.ds } }; }
  for (const [id, [body, front, back, d, x = {}]] of Object.entries(LOOKS)) {
    const t = T[id], nd = { ...t.d }, W = t.d.W, f = FRONT[front], b = BACK[back] || {}, ft = x.drop ? (t.ds.feat || []).filter((q) => !x.drop.includes(q)) : (t.ds.feat || []).map((q) => (q === 'spoiler' ? 'ducktail' : q)); // הלוח השטוח בלט מעבר לזנב המעוגל
    for (const k of V) if (d[k] != null) nd[k] = d[k];
    nd.trunk = Math.round((nd.L - nd.hood - nd.ws - nd.roof - nd.rw) * 1000) / 1000;
    const lamp = { ...f.lamp, ...b.lamp, ...(x.lamp || {}) };
    if (lamp.hcW) { lamp.hc = lamp.hcW.map((q) => q * W); lamp.hy = nd.gc + (nd.nose - nd.gc) * lamp.hf; }
    else if (lamp.hf) lamp.ht = nd.gc + (nd.nose - nd.gc) * lamp.hf;
    if (lamp.tcW) lamp.tc = lamp.tcW.map((q) => q * W);
    if (lamp.hx0) lamp.hx0 *= W / 1.85; if (lamp.tx0) lamp.tx0 *= W / 1.85;
    T[id] = { ...t, d: nd, ds: { ...t.ds, feat: ft, hl: f.hl || (front === 'evbar' ? 'line' : 'slim'), tl: b.tl || t.ds.tl, nu: merge(BODY[body], x.nu), face: merge(f.face, x.face), back: merge(b.back, x.back), lamp } };
  }
}
