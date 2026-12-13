// מוסך טורבו גדל — חפצים קטנים בחומר החזיתות של העיר (צבע לקודקוד): מכונית לתאים (על מתקן / על הרצפה / בתצוגה),
// זרועות מתקן ההרמה, ומכונאי בסרבל שמזיז ידיים (קבוצה: גוף + 2 זרועות על ציר הכתף). הכיוון המקומי: האורך לאורך z.
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';

const P0 = [K.PLAIN, 0, 3, 0];
const GL = [K.PLAIN, 0, 3, 0];

// מכונית: גוף תחתון מעוגל במדרגות, תא נוסעים עם שמשות, גלגלים, פנסים. opts: {hood (מכסה מנוע פתוח), sport, kind:'pickup'|'van'|'tow', old, siren, stripe}
export function carGeo(color, opts = {}) {
  const g = new Geo(1024);
  const c = col(color), dark = col('#16191d'), glass = col('#24384a'), chrome = col('#c9ced2');
  const W = opts.kind === 'van' || opts.kind === 'tow' ? 2.0 : opts.sport ? 1.86 : 1.78, L = opts.kind === 'pickup' ? 4.9 : opts.kind === 'van' ? 4.9 : opts.kind === 'tow' ? 5.6 : opts.sport ? 4.4 : 4.3;
  const lowH = opts.sport ? 0.5 : 0.62, y0 = 0.3;
  // גוף: חלק תחתון, כתף, וקצוות מעוגלים
  g.box(0, y0, 0, W, L - 0.3, lowH, 0, c, P0);
  g.box(0, y0 + 0.06, -(L / 2 - 0.2), W - 0.12, 0.3, lowH - 0.12, 0, c, P0);
  g.box(0, y0 + 0.06, L / 2 - 0.2, W - 0.12, 0.3, lowH - 0.12, 0, c, P0);
  g.box(0, y0 - 0.12, 0, W - 0.1, L - 0.5, 0.14, 0, dark, P0); // סף
  if (opts.kind === 'van') {
    // ואן גבוה (אמבולנס / משלוחים): תא נהג קדמי וארגז גבוה; פסים בצבעי טורבו ונורת חירום לאמבולנס
    g.box(0, y0 + lowH, -1.55, W - 0.1, 1.2, 0.85, 0, c, P0);
    g.box(0, y0 + lowH + 0.15, -2.16, W - 0.3, 0.05, 0.6, 0, glass, GL);
    g.box(0, y0 + lowH, 0.6, W + 0.06, 3.1, 1.55, 0, c, P0);
    g.box(W / 2 + 0.035, y0 + lowH + 0.35, 0.6, 0.02, 3.0, 0.32, 0, col(opts.stripe || '#F5B700'), P0);
    g.box(-W / 2 - 0.035, y0 + lowH + 0.35, 0.6, 0.02, 3.0, 0.32, 0, col(opts.stripe || '#F5B700'), P0);
    g.box(0, y0 + lowH + 0.75, 2.16, W - 0.2, 0.02, 0.32, 0, col('#0a141d'), P0);
    if (opts.siren) { g.box(-0.45, y0 + lowH + 0.86, -1.55, 0.4, 0.25, 0.14, 0, col('#ff3a2a'), [K.GLOW, 0, 3, 0]); g.box(0.45, y0 + lowH + 0.86, -1.55, 0.4, 0.25, 0.14, 0, col('#3a7bff'), [K.GLOW, 0, 3, 0]); }
  } else if (opts.kind === 'tow') {
    // גרר: קבינה, משטח וזרוע הרמה
    g.box(0, y0 + lowH, -1.5, W - 0.1, 1.5, 0.8, 0, c, P0);
    g.box(0, y0 + lowH + 0.12, -2.27, W - 0.3, 0.05, 0.55, 0, glass, GL);
    g.box(0, y0 + lowH, 0.9, W, 2.9, 0.18, 0, col('#3a3f44'), P0);
    g.beam(0, y0 + lowH + 0.2, 0.2, 0, y0 + lowH + 1.5, 2.1, 0.22, col('#30343a'), P0);
    g.beam(0, y0 + lowH + 1.5, 2.1, 0, y0 + 0.5, 2.6, 0.05, col('#1d1d1f'), P0);
    g.box(0, y0 + lowH + 0.8, -1.5, 1.0, 0.25, 0.12, 0, col('#ffb020'), [K.GLOW, 0, 3, 0]);
  } else if (opts.kind === 'pickup') {
    // טנדר: קבינה קדמית וארגז פתוח
    g.box(0, y0 + lowH, -0.75, W - 0.1, 1.5, 0.72, 0, c, P0);
    g.box(0, y0 + lowH + 0.08, -1.52, W - 0.25, 0.05, 0.56, 0, glass, GL);
    g.box(W / 2 - 0.03, y0 + lowH + 0.1, -0.75, 0.05, 1.1, 0.48, 0, glass, GL); g.box(-W / 2 + 0.03, y0 + lowH + 0.1, -0.75, 0.05, 1.1, 0.48, 0, glass, GL);
    for (const s of [-1, 1]) g.box(s * (W / 2 - 0.05), y0 + lowH, 1.2, 0.1, 2.3, 0.42, 0, c, P0);
    g.box(0, y0 + lowH, 2.3, W, 0.1, 0.42, 0, c, P0);
    g.box(0, y0 + lowH - 0.02, 1.2, W - 0.2, 2.3, 0.04, 0, col('#5a4632'), P0);
    if (opts.old) { g.box(0, y0 + 0.2, -(L / 2 + 0.02), W + 0.04, 0.12, 0.16, 0, chrome, P0); g.box(0, y0 + 0.2, L / 2 + 0.02, W + 0.04, 0.12, 0.16, 0, chrome, P0); }
  } else {
    const cabL = opts.sport ? 1.9 : 2.2, cabH = opts.sport ? 0.48 : 0.6;
    g.box(0, y0 + lowH, 0.15, W - 0.22, cabL, cabH * 0.25, 0, c, P0);
    g.box(0, y0 + lowH + cabH * 0.25, 0.15, W - 0.26, cabL - 0.3, cabH * 0.55, 0, glass, GL);
    g.box(0, y0 + lowH + cabH * 0.8, 0.2, W - 0.34, cabL - 0.7, cabH * 0.2, 0, c, P0);
    if (opts.hood) {
      // מכסה מנוע פתוח: לוח מוטה מעל תא המנוע + מנוע אפור
      g.box(0, y0 + lowH, -1.35, W - 0.5, 1.0, 0.25, 0, col('#5c6166'), P0);
      g.beam(-0.7, y0 + lowH + 0.02, -0.95, -0.7, y0 + lowH + 1.0, -1.25, 0.03, chrome, P0);
      const a = [-0.82, y0 + lowH, -0.9], b = [0.82, y0 + lowH, -0.9], cc = [0.82, y0 + lowH + 1.05, -1.3], d = [-0.82, y0 + lowH + 1.05, -1.3];
      g.quadAuto(a, b, cc, d, c, P0); g.quadAuto(a, d, cc, b, c, P0);
    }
  }
  // פנסים קדמיים (זוהרים) ואחוריים
  for (const s of [-1, 1]) {
    g.box(s * (W / 2 - 0.28), y0 + lowH - 0.22, -(L / 2) - 0.02, 0.36, 0.06, 0.12, 0, col('#fff4d6'), [K.GLOW, 0, 3, 0]);
    g.box(s * (W / 2 - 0.25), y0 + lowH - 0.22, L / 2 + 0.02, 0.3, 0.06, 0.12, 0, col('#c4161c'), [K.GLOW, 0, 3, 0]);
  }
  // גלגלים
  const wr = opts.sport ? 0.34 : 0.33, wb = L / 2 - 0.85;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (W / 2 - 0.12), z = sz * wb;
    g.beam(x - 0.13, wr, z, x + 0.13, wr, z, wr * 1.9, dark, P0);
    g.beam(x + sx * 0.12, wr, z, x + sx * 0.15, wr, z, wr * 1.1, chrome, P0);
  }
  return g.build();
}

// זרועות מתקן ההרמה: שתי קורות לאורך + 4 זרועות אל נקודות ההרמה (הרכב יושב עליהן)
export function liftGeo() {
  const g = new Geo(256);
  const y = 0.06, c = col('#d9b52c'), d = col('#3a3f44');
  for (const s of [-1, 1]) {
    g.box(s * 1.32, 0, 0, 0.22, 0.6, 0.22, 0, d, P0);
    g.beam(s * 1.3, y + 0.1, 0, s * 0.75, y + 0.1, -1.25, 0.12, c, P0);
    g.beam(s * 1.3, y + 0.1, 0, s * 0.75, y + 0.1, 1.25, 0.12, c, P0);
    for (const z of [-1.25, 1.25]) g.cyl(s * 0.75, y + 0.06, z, 0.12, 0.12, 0.12, 8, d, P0);
  }
  return g.build();
}

// מכונאי: גוף (רגליים, סרבל, ראש, כובע) + שתי זרועות שמזיזות כלים. update(T) — תנועת עבודה (לכל אחד קצב אחר)
const SKIN = ['#c99673', '#b98a66', '#d6a582', '#a87a58'];
let mechN = 0;
export function mechanic(mat, suit = '#2d5f8a') {
  const n = mechN++;
  const grp = new THREE.Group();
  const g = new Geo(256);
  const sc = col(suit), skin = col(SKIN[n % SKIN.length]), boot = col('#1e1a16'), gold = col('#F5B700');
  for (const s of [-1, 1]) { g.box(s * 0.11, 0, 0, 0.16, 0.24, 0.1, 0, boot, P0); g.box(s * 0.11, 0.1, 0, 0.15, 0.17, 0.78, 0, sc, P0); }
  g.box(0, 0.86, 0, 0.42, 0.24, 0.6, 0, sc, P0);           // גוף הסרבל
  g.box(0, 1.2, -0.125, 0.3, 0.02, 0.12, 0, gold, P0);      // פס טורבו על החזה
  g.box(0, 0.85, 0, 0.44, 0.25, 0.06, 0, col('#1d2b3a'), P0); // חגורה
  g.box(0, 1.46, 0, 0.12, 0.12, 0.08, 0, skin, P0);          // צוואר
  g.box(0, 1.53, 0, 0.22, 0.24, 0.26, 0, skin, P0);          // ראש
  g.box(0, 1.77, 0, 0.24, 0.26, 0.07, 0, sc, P0);            // כובע
  g.box(0, 1.78, -0.16, 0.2, 0.1, 0.03, 0, sc, P0);          // מצחייה
  const body = new THREE.Mesh(g.build(), mat);
  grp.add(body);
  const arm = () => {
    const a = new Geo(64);
    a.box(0, -0.56, 0, 0.11, 0.11, 0.58, 0, sc, P0);
    a.box(0, -0.66, 0, 0.09, 0.09, 0.12, 0, skin, P0);
    a.box(0, -0.74, -0.04, 0.04, 0.2, 0.04, 0, col('#c9ced2'), P0); // מפתח ברגים
    const m = new THREE.Mesh(a.build(), mat);
    const piv = new THREE.Group(); piv.add(m); return piv;
  };
  const L = arm(), R = arm();
  L.position.set(-0.27, 1.4, 0); R.position.set(0.27, 1.4, 0);
  grp.add(L, R);
  const ph = n * 1.7, rate = 2.2 + (n % 3) * 0.6;
  return {
    group: grp,
    update(T) {
      const w = T * rate + ph;
      // עבודה מול הרכב: הזרועות קדימה (למעלה ולמטה), הגוף מתכופף מעט, ולפעמים מסתובב לכלים
      R.rotation.x = 1.15 + Math.sin(w) * 0.35;
      L.rotation.x = 0.9 + Math.sin(w * 0.5 + 1) * 0.2;
      body.rotation.x = -0.06 + Math.sin(w * 0.25) * 0.04;
      const turn = Math.sin(T * 0.11 + ph);
      L.rotation.z = 0.05; R.rotation.z = -0.05;
      if (turn > 0.92) { R.rotation.x = 0.3; L.rotation.x = 0.2; }
    },
  };
}
