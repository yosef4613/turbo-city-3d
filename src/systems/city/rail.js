// (r3-rail) המסילה בעיר — גרסה 2 (world.rail.version === 2): לפי הפרופיל שהמחולל חישב (tools/worldgen/rail.mjs).
// · גשר רכבת (קורת U מבטון עם מעקות) רק איפה שהפרופיל גבוה; עמודים מהנתונים — כולם מחוץ לכבישים: עמוד עם ראש פטיש,
//   גשרון (שתי רגליים משני צדי הרחוב וקורה), עמוד מוסט עם זרוע; מעל מפתח ארוך (≥ 46 מ') — מסבך פלדה.
// · סוללה (עפר מכוסה עשב, שיפוע 1:1.5) ועל הקרקע: חצץ, אדנים ופסים — בלי גדר. כתף בטון במעבר בין הגשר לסוללה.
// · עמודי חשמל (קטנרי) לאורך כל הקו.
// · תחנות: רציפים בשני הצדדים, גגון עם תאורה, ספסלים, שלט שם, לוח זמנים, מגדל מדרגות ומעלית, כניסה מהמדרכה עם שביל,
//   תחנת אוטובוס ומוניות; מעבר מקורה לטרמינל ולקניון.
// LOD: מבנה (סיפון, עמודים, סוללה, חוטי החשמל) — באריחי העיר (הסתרה אוטומטית של פרטים קטנים/דקים במרחק; בגשר גבוה
// קטעים ישרים מפושטים לאורך); אדנים ופסים — בשכבת הפרטים של העיר (env.detail: נבנים רק לתאים קרובים למצלמה, ורק איפה
// שרואים אותם מהרחוב).
import * as THREE from 'three';
import { col, mixCol, onRoad, offRoad } from './geo.js';
import { K } from './materials.js';
import { containerBox } from './containers.js';
import { SignBoard } from './signs.js';
import { LAMP_LED } from './lamps.js';
import { isWater } from '../../shared/terrain.js';
import { RAIL, railKind, railPath } from '../../shared/rail.js';
import { stationPlan, mouth, STAIR, CROSS, BOARD, IN } from '../../shared/railstation.js'; // r7-trains: מדרגות, גשרון ורציף שהולכים עליהם
import { planCableBridge } from '../../shared/cablebridge.js'; // (r4-bridges) בין s0 ל-s1 — גשר המיתרים (bigbridges/cable) במקום הסיפון, העמודים והמסבך שכאן

const STEP = 4;                 // אורך מקטע הציור (מ')
const BALLAST = 0.37;           // ראש החצץ מתחת לראש המסילה
const CRIB = 0.21;              // החצץ בין האדנים (ברצועת האדנים) מתחת לראש המסילה
const SLEEPER = 0.19;           // ראש האדן מתחת לראש המסילה
const FORM = 0.72;              // משטח הסוללה (מתחת לחצץ) מתחת לראש המסילה
const PARAPET = 0.95;           // גובה המעקה מעל ראש המסילה
const PLAT_UP = 0.95;           // גובה הרציף מעל ראש המסילה (רצפת הקרון)
const TRUSS_H = 6.6;            // גובה המסבך מעל ראש המסילה (מעל חוטי החשמל)
const WIRE_H = 5.6;             // חוט המגע

// מרובע שפונה לכיוון dir (החומרים חד־צדדיים)
function fqDir(L, a, b, c, d, dir, colr, pp) {
  const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
  const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
  if (nx * dir[0] + ny * dir[1] + nz * dir[2] >= 0) L.quadAuto(a, b, c, d, colr, pp); else L.quadAuto(a, d, c, b, colr, pp);
}
// אדנים ופסים של קטע [s0,s1] (שכבת הפרטים): אדן = המשטח העליון בלבד (2 משולשים — החצץ ממולא סביבו עד כמעט הראש),
// פס = ראש ושני צדדים (6 משולשים, רציף לאורך הקטע). centers — מרכזי המסילות (היסט לרוחב); vis(s) — איפה לבנות.
function trackDetail(dg, P, s0, s1, centers, vis, C, par, parM) {
  const UPV = [0, 1, 0];
  const q = {}, q2 = {};
  const at = (p, o, y) => [p.x - p.tz * o, y, p.z + p.tx * o];
  for (let s = s0; s < s1; s += 0.65) {
    if (vis && !vis(s)) continue;
    P.at(s, q);
    const y = q.y - SLEEPER, ax = q.tx * 0.11, az = q.tz * 0.11;
    for (const c of centers) {
      const l = at(q, c - 1.3, y), r = at(q, c + 1.3, y);
      fqDir(dg, [l[0] - ax, y, l[2] - az], [r[0] - ax, y, r[2] - az], [r[0] + ax, y, r[2] + az], [l[0] + ax, y, l[2] + az], UPV, C.sleeper, par);
    }
  }
  const hw = 0.036;
  for (let s = s0; s < s1 - 0.01; s += STEP) {
    const e = Math.min(s + STEP, s1);
    if (vis && !vis(s) && !vis(e)) continue;
    P.at(s, q); P.at(e, q2);
    const ya = q.y, yb = q2.y;
    for (const c of centers) for (const r of [-RAIL.gauge / 2, RAIL.gauge / 2]) {
      const o = c + r;
      fqDir(dg, at(q, o - hw, ya), at(q, o + hw, ya), at(q2, o + hw, yb), at(q2, o - hw, yb), UPV, C.rail, parM);
      for (const sg of [-1, 1]) {
        const oo = o + hw * sg, dir = [-q.tz * sg, 0, q.tx * sg];
        fqDir(dg, at(q, oo, ya), at(q2, oo, yb), at(q2, oo, yb - SLEEPER), at(q, oo, ya - SLEEPER), dir, C.rail, parM);
      }
    }
  }
}

export function buildRailV2(world, env) {
  const R = world.rail;
  const P = railPath(R);
  const H = env.H;
  const hw = RAIL.hw;
  const C = {
    concrete: col('#D6D1C7'), concreteD: col('#B8B2A6'), soffit: col('#B7B6B1'), cap: col('#C9C3B7'),
    ballast: col('#8E8A84'), sleeperBand: col('#6F6A63'), shoulder: col('#9A958D'), earth: col('#7E8656'), earthD: col('#6E7148'),
    steel: col('#5E6E74'), rail: col('#7B7F84'), sleeper: col('#A8A49C'), mast: col('#8C9398'), wire: col('#4A5056'),
    platform: col('#CFC8BA'), edge: col('#E8C33A'), roof: col('#F2EFE8'), roofU: col('#F4F7FA'), glass: col('#9FC8D8'),
    lamp: col('#EAF2FF'), bench: col('#9A6236'), warm: col('#C4502E'), benchLeg: col('#5A6066'), tower: col('#E6E1D6'), path: col('#BDB5A6'),
  };
  const BAND_MIX = mixCol(C.ballast, C.sleeperBand, 0.55);
  const par = [K.PLAIN, 0, 3, 0], parM = [K.METAL, 0, 3, 0], parG = [K.GLASS, 3, 1.0, 0], parL = [K.LAMP, 0, 3, 0];
  const gDirt = [K.DIRT, 0, 3, 0], gGrass = [K.GRASS, 0, 3, 0], gPav = [K.PAVERS, 0, 3, 0], gConc = [K.CONCRETE, 0, 3, 0];

  // ---- דגימה לאורך הלולאה ----
  const n = Math.max(8, Math.round(P.L / STEP)), ds = P.L / n;
  const X = new Float64Array(n), Z = new Float64Array(n), Y = new Float64Array(n), G = new Float64Array(n), NX = new Float64Array(n), NZ = new Float64Array(n), TX = new Float64Array(n), TZ = new Float64Array(n);
  const KIND = new Array(n);
  // (r4-bridges) טווח גשר המיתרים: שם bigbridges/cable מצייר סיפון, עמודים ועמודי קטנרי משלו. בלי תכנון (מסילה אחרת) — הכול כרגיל
  const cb = planCableBridge(world);
  const inCB = (s, m = 0) => !!cb && cb.inRange(s, m);
  const tmp = {}, ta = {}, tb = {};
  for (let k = 0; k < n; k++) {
    P.at(k * ds, tmp); P.at(k * ds - 2, ta); P.at(k * ds + 2, tb);
    let tx = tb.x - ta.x, tz = tb.z - ta.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    X[k] = tmp.x; Z[k] = tmp.z; Y[k] = tmp.y; TX[k] = tx; TZ[k] = tz; NX[k] = -tz; NZ[k] = tx;
    G[k] = isWater(tmp.x, tmp.z) ? -2.5 : H(tmp.x, tmp.z);
  }
  // גשר: לפי הגובה, ובכל מקום שיש בו עמוד או מים
  for (let k = 0; k < n; k++) KIND[k] = G[k] < -2 ? 'v' : railKind(Y[k], G[k]);
  // קטעים קצרים מאוד של סוג אחד בין שניים אחרים (דגימה) — מתיישרים לשכנים
  for (let k = 0; k < n; k++) { const a = KIND[(k - 1 + n) % n], b = KIND[(k + 1) % n]; if (a === b && KIND[k] !== a) KIND[k] = a; }
  const segV = (k) => KIND[k] === 'v' && KIND[(k + 1) % n] === 'v';
  const off = (k, o, y) => [X[k] + NX[k] * o, y, Z[k] + NZ[k] * o];
  // מרובע שפונה לכיוון d (החומרים חד־צדדיים): הופכים את הסדר אם הנורמל המחושב הפוך
  const UP = [0, 1, 0], DOWN = [0, -1, 0];
  const fq = (L, a, b, c, d, dir, colr, pp) => {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    if (nx * dir[0] + ny * dir[1] + nz * dir[2] >= 0) L.quadAuto(a, b, c, d, colr, pp); else L.quadAuto(a, d, c, b, colr, pp);
  };
  const side = (k, sg) => [NX[k] * sg, 0, NZ[k] * sg];

  // ---- תחנות: טווחי הרציפים ----
  const stations = (R.stations || []).map((st) => ({ ...st }));
  const half = RAIL.platformLen / 2;
  const sdist = (a, b) => { let d = (a - b) % P.L; if (d > P.L / 2) d -= P.L; if (d < -P.L / 2) d += P.L; return d; };
  const stationAt = (s) => stations.find((st) => Math.abs(sdist(s, st.s)) <= half);

  // איפה רואים את האדנים והפסים: על הקרקע, בסוללה, בתחנות ובגשר נמוך. בגשר גבוה (ראש המסילה יותר מ-4.2 מ' מעל הקרקע)
  // קירות קורת ה-U מסתירים אותם מהרחוב — שם אין אדנים (שכבת הפרטים) ורצועת האדנים נשארת בגובה החצץ (בלי מדרגה).
  const VIS = new Uint8Array(n);
  for (let k = 0; k < n; k++) VIS[k] = KIND[k] !== 'v' || Y[k] - G[k] < 4.2 || stationAt((k + 0.5) * ds) ? 1 : 0;
  const railVis = (s) => VIS[((Math.floor(P.wrap(s) / ds) % n) + n) % n] === 1;
  // פישוט לאורך (שער הביצועים): בגשר גבוה, קטע ישר (סטייה ≤ 4 ס"מ מהקו — גם בגובה) מצויר כמקטע אחד עד 40 מ'
  // במקום מקטע לכל 4 מ' — הסיפון נראה מכל העיר, וכל משולש שלו מצויר גם מרחוק. סוללה, קרקע, תחנות ומעברים — כל 4 מ'.
  const simple = (k) => segV(k) && VIS[k] === 0 && !stationAt((k + 0.5) * ds) && !inCB((k + 0.5) * ds, 1.5 * ds); // (ליד גשר המיתרים — מקטעים קצרים, שהחיתוך יהיה בקצה)
  const nodes = [];
  {
    const TOL = 0.04, MAXJ = Math.max(1, Math.round(40 / ds));
    const dev = (k, e) => {
      const ke = e % n;
      for (let i = k + 1; i < e; i++) {
        const t = (i - k) / (e - k), ii = i % n;
        if (Math.hypot(X[ii] - (X[k] + (X[ke] - X[k]) * t), Z[ii] - (Z[k] + (Z[ke] - Z[k]) * t), Y[ii] - (Y[k] + (Y[ke] - Y[k]) * t)) > TOL) return false;
      }
      return true;
    };
    for (let k = 0; k < n;) {
      nodes.push(k);
      let j = k + 1;
      if (simple(k)) while (j < n && j - k < MAXJ && simple(j) && dev(k, j + 1)) j++;
      k = j;
    }
  }
  // ---- הסיפון, הסוללה והחצץ ----
  for (let ni = 0; ni < nodes.length; ni++) {
    const k = nodes[ni];
    const j = (ni + 1 < nodes.length ? nodes[ni + 1] : n) % n;
    const g = env.geo((X[k] + X[j]) / 2, (Z[k] + Z[j]) / 2, 'walls');
    const gr = env.geo((X[k] + X[j]) / 2, (Z[k] + Z[j]) / 2, 'ground');
    const st = stationAt((k + 0.5) * ds);
    if (inCB(k * ds, 0.1) && inCB((k + 1) * ds, 0.1)) continue; // (r4-bridges) הסיפון של גשר המיתרים
    const crib = VIS[k] === 1;
    const Q = (kk, o, dy) => off(kk, o, Y[kk] + dy);
    // החצץ: כתפיים, רצועת האדנים לכל מסילה, ובאמצע (נראה גם מרחוק — האדנים והפסים עצמם רק בקרבה)
    const bands = [[-hw + 0.45, -RAIL.track - 1.35, C.shoulder], [-RAIL.track - 1.35, -RAIL.track + 1.35, C.sleeperBand], [-RAIL.track + 1.35, RAIL.track - 1.35, C.ballast], [RAIL.track - 1.35, RAIL.track + 1.35, C.sleeperBand], [RAIL.track + 1.35, hw - 0.45, C.shoulder]];
    // בגשר גבוה (לא רואים את החצץ מהרחוב — רק מלמעלה ומרחוק): רצועה אחת בצבע ממוצע (2 משולשים במקום 10)
    if (!crib) bands.splice(0, bands.length, [-hw + 0.45, hw - 0.45, BAND_MIX]);
    for (const [o0, o1, c] of bands) {
      // רצועת האדנים — חצץ ממולא עד כמעט ראש האדן (האדן עצמו בשכבת הפרטים: רק המשטח העליון), עם מדרגה קטנה בשוליים
      const yb = c === C.sleeperBand && crib ? -CRIB : -BALLAST;
      fq(gr, Q(k, o0, yb), Q(j, o0, yb), Q(j, o1, yb), Q(k, o1, yb), UP, c, gDirt);
      if (yb !== -BALLAST) for (const [o, sg] of [[o0, -1], [o1, 1]]) fq(gr, Q(k, o, -BALLAST), Q(j, o, -BALLAST), Q(j, o, yb), Q(k, o, yb), side(k, sg), c, gDirt);
    }
    if (segV(k)) {
      // מקטעים טרומיים: גוון מתחלף בין מקטע למקטע (בדפנות מעט, בתחתית יותר) — תפרים נראים לעין בלי משולש אחד נוסף
      const seg = ((ni * 7) % 5) / 4, wallC = mixCol(C.concrete, C.concreteD, seg * 0.28), botC = mixCol(C.soffit, [0, 0, 0], 0.08 + seg * 0.14), slopeC = mixCol(C.soffit, [0, 0, 0], seg * 0.12);
      // קורת U: דפנות חיצוניות, מעקה, תחתית עם שיפוע (מעל רציף — אין מעקה בצד הרציף)
      for (const sg of [-1, 1]) {
        const o = hw * sg, oi = (hw - 0.32) * sg, out = side(k, sg), inn = side(k, -sg);
        const top = st ? -BALLAST + 0.05 : PARAPET;
        fq(g, Q(j, o, -RAIL.girder + 0.25), Q(k, o, -RAIL.girder + 0.25), Q(k, o, top), Q(j, o, top), out, wallC, par);
        if (!st) {
          // הצד הפנימי של המעקה וכיסוי עליון
          fq(g, Q(k, oi, -BALLAST), Q(j, oi, -BALLAST), Q(j, oi, PARAPET), Q(k, oi, PARAPET), inn, C.concreteD, par);
          fq(g, Q(k, oi, PARAPET), Q(j, oi, PARAPET), Q(j, o, PARAPET), Q(k, o, PARAPET), UP, C.cap, par);
        }
        // שיפוע תחתון אל התחתית הצרה
        fq(g, Q(k, o, -RAIL.girder + 0.25), Q(j, o, -RAIL.girder + 0.25), Q(j, o * 0.72, -RAIL.girder), Q(k, o * 0.72, -RAIL.girder), [out[0], -1, out[2]], slopeC, par);
      }
      fq(g, Q(k, -hw * 0.72, -RAIL.girder), Q(j, -hw * 0.72, -RAIL.girder), Q(j, hw * 0.72, -RAIL.girder), Q(k, hw * 0.72, -RAIL.girder), DOWN, botC, par);
    } else {
      // סוללה / קרקע: כתפי חצץ ומדרון עפר עד הקרקע (גם חתך — אם הקרקע גבוהה)
      for (const sg of [-1, 1]) {
        const fa = Y[k] - FORM, fb = Y[j] - FORM;
        const ga = H(X[k] + NX[k] * (hw + 1) * sg, Z[k] + NZ[k] * (hw + 1) * sg), gb = H(X[j] + NX[j] * (hw + 1) * sg, Z[j] + NZ[j] * (hw + 1) * sg);
        const wa = hw + 1.5 * Math.abs(fa - ga), wb = hw + 1.5 * Math.abs(fb - gb);
        // כתף החצץ (מראש החצץ אל משטח הסוללה)
        const s0a = Q(k, (hw - 0.45) * sg, -BALLAST), s0b = Q(j, (hw - 0.45) * sg, -BALLAST), s1a = off(k, hw * sg, fa), s1b = off(j, hw * sg, fb);
        const upOut = [NX[k] * sg * 0.5, 1, NZ[k] * sg * 0.5];
        fq(gr, s0a, s1a, s1b, s0b, upOut, C.shoulder, gDirt);
        const e0a = off(k, wa * sg, ga - 0.12), e0b = off(j, wb * sg, gb - 0.12);
        const ec = Math.max(fa - ga, fb - gb) > 1.2 ? C.earth : mixCol(C.earth, C.shoulder, 0.35);
        // מדרון: סוללה — פונה החוצה ולמעלה; חתך (קרקע גבוהה) — פונה פנימה ולמעלה
        const cut = (ga + gb) / 2 > (fa + fb) / 2;
        fq(gr, s1a, e0a, e0b, s1b, cut ? [-NX[k] * sg * 0.5, 1, -NZ[k] * sg * 0.5] : upOut, ec, gGrass);
      }
    }
  }
  // ---- כתפיים: מעבר בין גשר לסוללה ----
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    if ((KIND[k] === 'v') === (KIND[j] === 'v')) continue;
    const kk = KIND[k] === 'v' ? j : k; // הצד של הסוללה
    const g = env.geo(X[kk], Z[kk], 'walls');
    const ang = Math.atan2(TZ[kk], TX[kk]);
    const gy = Math.min(G[kk], H(X[kk] + NX[kk] * hw, Z[kk] + NZ[kk] * hw), H(X[kk] - NX[kk] * hw, Z[kk] - NZ[kk] * hw)) - 0.4;
    g.box(X[kk], gy, Z[kk], 1.6, 2 * hw + 1.0, Y[kk] - BALLAST - gy, ang, C.concreteD, par);
    for (const sg of [-1, 1]) {
      const dir = KIND[k] === 'v' ? 1 : -1; // כנפיים לתוך הסוללה
      const ax = X[kk] + NX[kk] * (hw + 0.3) * sg, az = Z[kk] + NZ[kk] * (hw + 0.3) * sg;
      g.box(ax + TX[kk] * 2.5 * dir, gy, az + TZ[kk] * 2.5 * dir, 5.0, 0.5, Y[kk] - FORM - gy + 0.2, ang, C.concreteD, par);
    }
    env.addCollider({ minX: X[kk] - hw - 1, maxX: X[kk] + hw + 1, minZ: Z[kk] - hw - 1, maxZ: Z[kk] + hw + 1, h: Y[kk] - gy, y0: gy, y1: Y[kk], id: 'rail-abut-' + k, rail: true }, null);
  }
  // סוללה גבוהה — קיר התנגשות (רכב לא נכנס לתוך העפר)
  for (let k = 0; k < n; k += 2) {
    if (KIND[k] !== 'e' || Y[k] - FORM - G[k] < 1.0) continue;
    const e = Y[k] - FORM - G[k];
    const r = hw + 1.5 * e * 0.6;
    env.addCollider({ minX: X[k] - r, maxX: X[k] + r, minZ: Z[k] - r, maxZ: Z[k] + r, h: e, y0: G[k] - 0.5, y1: Y[k] - FORM, id: 'rail-bank-' + k, rail: true }, null);
  }

  // ---- עמודים ----
  const yAt = (s) => P.at(s, tmp).y;
  const gAt = (x, z) => (isWater(x, z) ? -3 : H(x, z) - 0.4);
  const colBox = (x, z, r, y0, y1, id) => {
    const ring = [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]];
    env.addCollider({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, h: y1 - y0, y0, y1, id, rail: true }, ring); // rail: true — רכבים בודקים רק את הרשת הזו (vehicles queryExtra)
  };
  (R.piers || []).forEach((p, i) => {
    if (inCB(p.s, -2)) return; // (r4-bridges) בלי עמודים בנהר — שני עמודי הקצה נשארים
    const a = P.at(p.s, {});
    const yb = a.y - RAIL.girder; // תחתית הקורה
    const ang = Math.atan2(a.tz, a.tx);
    const g = env.geo(p.x, p.z, 'walls');
    if (p.t === 'c') {
      const gy = gAt(p.x, p.z);
      g.box(p.x, yb - 1.0, p.z, 1.9, 2 * hw - 0.8, 1.0, ang, C.cap, par, { bottom: true });
      g.cyl(p.x, gy, p.z, 0.95, 0.85, yb - 1.0 - gy, 10, C.concrete, par, { noTop: true });
      colBox(p.x, p.z, 0.95, gy, yb, 'rail-pier-' + i);
    } else {
      const legs = [p.a, p.b].filter(Boolean);
      for (const [lx, lz] of legs) {
        const gy = gAt(lx, lz);
        g.cyl(lx, gy, lz, 0.72, 0.65, yb - 1.1 - gy, 8, C.concrete, par, { noTop: true });
        colBox(lx, lz, 0.72, gy, yb - 1.1, 'rail-pier-' + i + '-' + lx);
      }
      // קורת רוחב מתחת לסיפון: מרגל לרגל (גשרון) או מהרגל עד מעבר לציר (מוסט)
      const A = legs[0], B = legs[1] || [p.x + (p.x - A[0]) * ((hw - 0.6) / (Math.hypot(p.x - A[0], p.z - A[1]) || 1)), p.z + (p.z - A[1]) * ((hw - 0.6) / (Math.hypot(p.x - A[0], p.z - A[1]) || 1))];
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      g.box((A[0] + B[0]) / 2, yb - 1.1, (A[1] + B[1]) / 2, L + 1.5, 1.6, 1.1, Math.atan2(B[1] - A[1], B[0] - A[0]), C.cap, par, { bottom: true });
    }
  });

  // ---- תאורה מתחת לסיפון מעל רחובות (נדלקת בלילה; גם כתם אור על הכביש — env.spots, כמו תרני הנמל) ----
  for (const [lx, lz, ly] of R.lights || []) {
    const g = env.geo(lx, lz, 'walls');
    // (שער הביצועים) בלי פאה עליונה — הגוף תלוי 25 ס"מ מתחת לסיפון, ומלמעלה הסיפון מסתיר אותו
    g.box(lx, ly - 0.12, lz, 0.9, 0.5, 0.12, 0, C.lamp, parL, { bottom: true, noTop: true });
    const gh = H(lx, lz);
    if (ly - gh > 2) (env.spots || (env.spots = [])).push([lx, lz, 1.7 * (ly - gh)]);
  }

  // ---- מסבך פלדה מעל מפתח ארוך ----
  const ps = (R.piers || []).map((p) => p.s).sort((a, b) => a - b);
  const allV = (s0, s1) => { for (let s = s0; s <= s1; s += STEP) { const k = ((Math.round(P.wrap(s) / ds) % n) + n) % n; if (KIND[k] !== 'v') return false; } return true; };
  const trusses = [];
  for (let i = 0; i < ps.length; i++) {
    const s0 = ps[i], s1 = i + 1 < ps.length ? ps[i + 1] : ps[0] + P.L;
    if (inCB((s0 + s1) / 2)) continue; // (r4-bridges)
    if (s1 - s0 < RAIL.trussSpan || !allV(s0 + 1, s1 - 1)) continue;
    if (stationAt((s0 + s1) / 2)) continue;
    trusses.push([s0, s1]);
    const np = Math.max(4, Math.round((s1 - s0) / 6));
    const pt = (s, o, dy) => { const q = P.at(s, {}); return [q.x - q.tz * o, q.y + dy, q.z + q.tx * o]; };
    for (const sg of [-1, 1]) {
      const o = (hw - 0.15) * sg;
      for (let m = 0; m < np; m++) {
        const sa = s0 + ((s1 - s0) * m) / np, sb = s0 + ((s1 - s0) * (m + 1)) / np;
        const a0 = pt(sa, o, PARAPET), b0 = pt(sb, o, PARAPET), a1 = pt(sa, o, TRUSS_H), b1 = pt(sb, o, TRUSS_H);
        const g = env.geo(a0[0], a0[2], 'walls');
        if (m > 0) g.beam(a0[0], a0[1], a0[2], a1[0], a1[1], a1[2], 0.32, C.steel, parM); // אנכי
        // אלכסון (וורן): לסירוגין
        if (m % 2 === 0) g.beam(a0[0], a0[1], a0[2], b1[0], b1[1], b1[2], 0.3, C.steel, parM); else g.beam(a1[0], a1[1], a1[2], b0[0], b0[1], b0[2], 0.3, C.steel, parM);
        if (m > 0 && m < np) g.beam(a1[0], a1[1], a1[2], b1[0], b1[1], b1[2], 0.45, C.steel, parM); // מיתר עליון
        if (m === 0) g.beam(a0[0], a0[1], a0[2], b1[0], b1[1], b1[2], 0.45, C.steel, parM);
        g.beam(a0[0], a0[1] - 0.1, a0[2], b0[0], b0[1] - 0.1, b0[2], 0.4, C.steel, parM); // מיתר תחתון
        // חיזוק עליון בין שני הצדדים
        if (sg > 0 && m > 0 && m % 2 === 0) { const c1 = pt(sa, -(hw - 0.15), TRUSS_H); g.beam(a1[0], a1[1], a1[2], c1[0], c1[1], c1[2], 0.25, C.steel, parM); }
      }
    }
  }

  // ---- עמודי חשמל (כל ~48 מ', לסירוגין) ----
  const masts = [];
  for (let s = 10, m = 0; s < P.L - 5; s += 48, m++) {
    if (stationAt(s) || inCB(s)) continue; // (r4-bridges) על גשר המיתרים — עמודי קטנרי משלו
    const k = ((Math.round(s / ds) % n) + n) % n;
    const sg = m % 2 ? 1 : -1;
    const isV = KIND[k] === 'v';
    const o = (isV ? hw - 0.15 : hw + 0.8) * sg;
    const [x, , z] = off(k, o, 0);
    const y0 = isV ? Y[k] + PARAPET : Math.min(Y[k] - FORM, H(x, z)) - 0.2;
    const top = Y[k] + WIRE_H + 1.2;
    const g = env.geo(x, z, 'walls');
    g.box(x, y0, z, 0.32, 0.32, top - y0, Math.atan2(TZ[k], TX[k]), C.mast, parM);
    // זרוע מעל שתי המסילות
    const [ex, , ez] = off(k, -(RAIL.track + 0.9) * sg, 0);
    g.beam(x, top - 0.25, z, ex, top - 0.25, ez, 0.16, C.mast, parM);
    g.beam(x, top - 1.3, z, ex, top - 0.45, ez, 0.08, C.mast, parM);
    masts.push(s);
  }
  // ---- חוטי המגע — באריחים (מיתרים של 16 מ', ובקו ישר עד 48 מ'; דקים — האריח מסתיר אותם במרחק) ----
  // (שער הביצועים) חוט של 4 ס"מ: חתך משולש (6 משולשים במקום 8) — ברוחב של פחות מפיקסל אין הבדל
  const WH = 0.02;
  const wire = (g, q, q2, c) => {
    const nx = -q.tz, nz = q.tx, mx = -q2.tz, mz = q2.tx, y = q.y + WIRE_H, y2 = q2.y + WIRE_H;
    const x = q.x + nx * c, z = q.z + nz * c, x2 = q2.x + mx * c, z2 = q2.z + mz * c;
    const l = [x - nx * WH, y - WH, z - nz * WH], r = [x + nx * WH, y - WH, z + nz * WH], t = [x, y + WH, z];
    const l2 = [x2 - mx * WH, y2 - WH, z2 - mz * WH], r2 = [x2 + mx * WH, y2 - WH, z2 + mz * WH], t2 = [x2, y2 + WH, z2];
    fq(g, l, r, r2, l2, DOWN, C.wire, parM);
    fq(g, l, l2, t2, t, [-nx, 0.5, -nz], C.wire, parM);
    fq(g, r, t, t2, r2, [nx, 0.5, nz], C.wire, parM);
  };
  // קטע ארוך מותר רק אם כל נקודות הביניים של 16 מ' יושבות עליו (עד 2 ס"מ)
  const straight = (s0, s1) => {
    const a = P.at(s0, {}), b = P.at(s1, {});
    for (let s = s0 + 16; s < s1 - 0.01; s += 16) {
      const m = P.at(s, {}), t = (s - s0) / (s1 - s0);
      if (Math.hypot(m.x - a.x - (b.x - a.x) * t, m.z - a.z - (b.z - a.z) * t, m.y - a.y - (b.y - a.y) * t) > 0.02) return false;
    }
    return true;
  };
  for (let s = 0; s < P.L - 0.01;) {
    let e = Math.min(P.L, s + 16);
    while (e < P.L && e - s < 47.9 && straight(s, Math.min(P.L, e + 16))) e = Math.min(P.L, e + 16);
    const q = P.at(s, {}), q2 = P.at(e, {});
    const g = env.geo((q.x + q2.x) / 2, (q.z + q2.z) / 2, 'walls');
    for (const c of [-RAIL.track, RAIL.track]) wire(g, q, q2, c);
    s = e;
  }
  // ---- אדנים ופסים — בשכבת הפרטים (רק ליד המצלמה), ורק איפה שרואים אותם (railVis) ----
  const CH = 60; // אורך עבודה (מ')
  for (let s0 = 0; s0 < P.L; s0 += CH) {
    const s1 = Math.min(P.L, s0 + CH);
    let any = false;
    for (let s = s0; s < s1 && !any; s += STEP) any = railVis(s);
    if (!any) continue;
    const mid = P.at((s0 + s1) / 2, {});
    env.detail(mid.x, mid.z, (dg) => trackDetail(dg, P, s0, s1, [-RAIL.track, RAIL.track], railVis, C, par, parM));
  }

  // ---- תחנות ----
  const board = env.signBoard || (env.signBoard = new SignBoard());
  const out = [];
  const cycle = (st) => {
    // הבאה והקודמת בכיוון הנסיעה (s עולה)
    const sorted = stations.slice().sort((a, b) => a.s - b.s);
    const i = sorted.findIndex((q) => q.id === st.id);
    return { next: sorted[(i + 1) % sorted.length], prev: sorted[(i - 1 + sorted.length) % sorted.length] };
  };
  const drawText = (lines, bg, fg, fg2) => (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((t, i) => {
      let size = i === 0 ? h * (lines.length > 1 ? 0.42 : 0.6) : h * 0.24;
      g.font = `${i === 0 ? 800 : 600} ${size}px Arial, sans-serif`;
      while (g.measureText(t).width > w * 0.92 && size > 8) { size *= 0.92; g.font = `${i === 0 ? 800 : 600} ${size}px Arial, sans-serif`; }
      g.fillStyle = i === 0 ? fg : fg2;
      g.fillText(t, w / 2, lines.length === 1 ? h * 0.53 : lines.length > 2 ? h * [0.27, 0.58, 0.83][i] : i === 0 ? h * 0.36 : h * (0.36 + 0.3 * i)); // שלוש שורות: האחרונה נחתכה בתחתית
    });
  };
  const cellBus = board.cell(512, 160, drawText(['תחנת אוטובוס', 'רכבת טורבו סיטי ←'], '#1F5FA8', '#FFFFFF', '#DCE8F5'));
  const cellTaxi = board.cell(512, 160, drawText(['מוניות', 'תחנת רכבת'], '#F2C21B', '#1B1B1B', '#2A2A2A'));
  const cellIn = board.cell(512, 128, drawText(['רכבת · כניסה'], '#0F3E5A', '#FFFFFF'));
  const cellLink = { airport_terminal: board.cell(512, 128, drawText(['לטרמינל ←'], '#0F3E5A', '#FFE08A')), mall: board.cell(512, 128, drawText(['לקניון ←'], '#0F3E5A', '#FFE08A')) };
  const sign = (cell, w, h, x, y, z, rotY, two = true) => {
    board.add(cell, new THREE.PlaneGeometry(w, h), x, y, z, rotY, [0.15, 1.0]);
    if (two) board.add(cell, new THREE.PlaneGeometry(w, h), x - Math.sin(rotY) * 0.06, y, z - Math.cos(rotY) * 0.06, rotY + Math.PI, [0.15, 1.0]);
  };
  // נוסע בתחנה: מיקום להמתנה ולירידה (לרכבת — transit.js)
  for (const st of stations) {
        const cellName = board.cell(1024, 180, drawText([st.name, 'רכבת טורבו סיטי'], '#123E63', '#FFFFFF', '#BFD6EA'), 1024, 5); // על הרציף — הקרקע למטה מטעה (signs.js fitCells)
    const tt = ['הקווים בתחנה', 'העירונית עוצרת בכל התחנות', 'שאר הרכבות: בלוח החי שמתחת לגג'];
    const cellTT = board.cell(768, 384, drawText(tt, '#14181D', '#FFD36A', '#E9EEF2'), 1024, 2.5);
    const yp = st.y + PLAT_UP; // גובה הרציף
    const s0 = st.s - half, s1 = st.s + half;
    const q = {}, q2 = {};
    const plan = stationPlan(P, st, H, world);
    // המעקה החיצוני נפתח מול הגשרון של המדרגות ומול המעבר המקורה
    const open = (sg, a, b) => { for (const e of plan.exits) { const m = mouth(e); if (e.sg === sg && b > m[0] + 0.05 && a < m[1] - 0.05) return true; } if (st.link && st.link.a) { const n = P.nearest(st.link.a[0], st.link.a[1]); P.at(n.s, tmp); const l = (st.link.a[0] - tmp.x) * -tmp.tz + (st.link.a[1] - tmp.z) * tmp.tx; if (Math.sign(l) === sg && b > n.s - 2.1 && a < n.s + 2.1) return true; } return false; };
    for (const sg of [-1, 1]) {
      const oi = IN * sg, oo = (hw + RAIL.platformW) * sg;
      for (let s = s0; s < s1 - 0.01; s += STEP) {
        const sb = Math.min(s1, s + STEP);
        P.at(s, q); P.at(sb, q2);
        const A = (o, y, p = q) => [p.x - p.tz * o, y, p.z + p.tx * o];
        const gr = env.geo(q.x, q.z, 'ground'), g = env.geo(q.x, q.z, 'walls');
        // משטח הרציף (מרצפות), קו צהוב בשפה
        const oe = (IN + 0.55) * sg;
        const quad = (L, o0, o1, y, c, pp, dir = UP) => fq(L, A(o0, y), A(o1, y), A(o1, y, q2), A(o0, y, q2), dir, c, pp);
        quad(gr, oe, oo, yp, C.platform, gPav);
        quad(gr, oi, oe, yp + 0.005, C.edge, gConc);
        // חזית הרציף (אל המסילה) ודופן חיצונית עד מתחת לסיפון
        const yLow = st.elevated ? st.y - RAIL.girder : Math.min(H(q.x, q.z), H(q2.x, q2.z)) - 0.3;
        const nO = [-q.tz * sg, 0, q.tx * sg], nI = [q.tz * sg, 0, -q.tx * sg];
        fq(g, A(oi, yLow), A(oi, yLow, q2), A(oi, yp, q2), A(oi, yp), nI, C.concreteD, par);
        const seg = ((Math.round((s - s0) / STEP) * 7) % 5) / 4; // מקטעים טרומיים, כמו בסיפון
        fq(g, A(oo, yLow, q2), A(oo, yLow), A(oo, yp), A(oo, yp, q2), nO, mixCol(C.concrete, C.concreteD, seg * 0.28), par);
        if (st.elevated) quad(g, oi, oo, yLow, mixCol(C.soffit, [0, 0, 0], seg * 0.14), par, DOWN);
        // מעקה חיצוני (זכוכית, משני הצדדים)
        const og = oo - 0.05 * sg;
        for (let t = s; t < sb - 0.01; t += 1) { // מטר־מטר ליד פתח, ובמקום אחר — המקטע כולו
          const near = open(sg, s, sb), te = near ? Math.min(sb, t + 1) : sb; if (near && open(sg, t, te)) continue;
          const a = P.at(t, {}), b = P.at(te, {});
          fq(g, A(og, yp, b), A(og, yp, a), A(og, yp + 1.1, a), A(og, yp + 1.1, b), nO, C.glass, parG); fq(g, A(og, yp, b), A(og, yp, a), A(og, yp + 1.1, a), A(og, yp + 1.1, b), nI, C.glass, parG);
          fq(g, A(og - 0.05, yp + 1.13, a), A(og + 0.05, yp + 1.13, a), A(og + 0.05, yp + 1.13, b), A(og - 0.05, yp + 1.13, b), UP, C.warm, parM); // מאחז היד
          if (!near) break;
        }
      }
      // קצוות הרציף
      for (const [se, d] of [[s0, -1], [s1, 1]]) {
        P.at(se, q);
        const ang = Math.atan2(q.tz, q.tx);
        const cx = q.x - q.tz * (hw + RAIL.platformW / 2) * sg, cz = q.z + q.tx * (hw + RAIL.platformW / 2) * sg;
        env.geo(cx, cz, 'walls').box(cx, yp, cz, 0.12, RAIL.platformW, 1.1, ang, C.glass, parG);
        if (plan.cross && d > 0 && sg > 0) { // תחנה עם כניסה מצד אחד: מעבר לוחות עץ בין הרציפים בקצה, עם רמפה קטנה משני הצדדים
          const a = P.at(st.s + CROSS.s0, {}), b = P.at(st.s + CROSS.s1, {}), g2 = env.geo(a.x, a.z, 'walls'), yr = st.y + CROSS.y, i = IN - CROSS.ramp, A = (o, y, p) => [p.x - p.tz * o, y, p.z + p.tx * o];
          fq(g2, A(-i, yr, a), A(i, yr, a), A(i, yr, b), A(-i, yr, b), UP, C.bench, par);
          for (const e of [-1, 1]) { fq(g2, A(i * e, yr, a), A(IN * e, yp, a), A(IN * e, yp, b), A(i * e, yr, b), UP, C.edge, gConc); for (const [k, m] of [[a, -1], [b, 1]]) fq(g2, A(i * e, yr - 0.3, k), A(IN * e, yr - 0.3, k), A(IN * e, yp, k), A(i * e, yr, k), [k.tx * m, 0, k.tz * m], C.concreteD, par); }
        }
      }
      // גגון: עמודים, גג משופע, תאורה
      for (const bk of plan.blocks) {
        if (!bk.post) continue;
        P.at(st.s + bk.s, q);
        const o = (hw + RAIL.platformW - 0.7) * sg;
        const x = q.x - q.tz * o, z = q.z + q.tx * o;
        env.geo(x, z, 'walls').cyl(x, yp, z, 0.14, 0.14, 3.7, 8, C.mast, parM, { noTop: true });
      }
      for (let s = s0 + 1; s < s1 - 1; s += STEP) {
        const sb = Math.min(s1 - 1, s + STEP);
        P.at(s, q); P.at(sb, q2);
        const A = (o, y, p = q) => [p.x - p.tz * o, y, p.z + p.tx * o];
        const g = env.geo(q.x, q.z, 'walls');
        const r0 = (hw - 0.3) * sg, r1 = (hw + RAIL.platformW + 0.4) * sg;
        const ya = yp + 3.95, yb2 = yp + 3.55;
        // גג (מלמעלה ומלמטה) ושפה
        fq(g, A(r0, ya), A(r1, yb2), A(r1, yb2, q2), A(r0, ya, q2), UP, C.roof, par);
        fq(g, A(r0, ya - 0.15), A(r1, yb2 - 0.15), A(r1, yb2 - 0.15, q2), A(r0, ya - 0.15, q2), DOWN, C.roofU, par);
        fq(g, A(r1, yb2 - 0.15), A(r1, yb2 - 0.15, q2), A(r1, yb2, q2), A(r1, yb2), [-q.tz * sg, 0, q.tx * sg], C.roof, par);
        // פס תאורה מתחת לגג
        const lo = (hw + RAIL.platformW * 0.45) * sg;
        g.box(q.x - q.tz * lo, yp + 3.42, q.z + q.tx * lo, Math.hypot(q2.x - q.x, q2.z - q.z) * 0.7, 0.3, 0.1, Math.atan2(q.tz, q.tx), C.lamp, parL);
      }
      // בלילה: כתם אור על הרציף מתחת לפס התאורה (שדה האור של פנסי הרחוב — בלי עלות בציור)
      for (let s = s0 + 5; s < s1; s += 10.3) { P.at(s, q); const o = (hw + RAIL.platformW * 0.4) * sg; (env.spots || (env.spots = [])).push([q.x - q.tz * o, q.z + q.tx * o, 13, 0xfff0d8, 0.95, LAMP_LED, yp + 3.4 - H(q.x, q.z)]); }
      // ספסלים
      for (const bk of plan.blocks) {
        if (!bk.bench) continue;
        P.at(st.s + bk.s, q);
        const o = (hw + RAIL.platformW - 1.15) * sg, x = q.x - q.tz * o, z = q.z + q.tx * o, ang = Math.atan2(q.tz, q.tx);
        const g = env.geo(x, z, 'walls');
        g.box(x, yp + 0.42, z, 1.9, 0.48, 0.08, ang, C.bench, par);
        g.box(x - q.tz * 0.22 * sg, yp + 0.5, z + q.tx * 0.22 * sg, 1.9, 0.07, 0.48, ang, C.bench, par);
        for (const e of [-0.8, 0.8]) g.box(x + q.tx * e, yp, z + q.tz * e, 0.07, 0.42, 0.42, ang, C.benchLeg, parM);
      }
      // שלטי שם (תלויים מתחת לגג, אל המסילה) ולוח זמנים
      for (const d of [-26, 0, 26]) {
        P.at(st.s + d, q);
        const o = (hw + 0.9) * sg, x = q.x - q.tz * o, z = q.z + q.tx * o;
        const rot = Math.atan2(-q.tz * -sg, q.tx * -sg); // הפנים אל המסילה
        sign(cellName, 4.2, 0.74, x, yp + 2.75, z, rot);
        env.geo(x, z, 'walls').box(x, yp + 3.12, z, 0.05, 0.05, 0.45, 0, C.mast, parM);
      }
      {
        P.at(st.s + plan.blocks.find((o) => o.board).s, q);
        const o = (hw + RAIL.platformW - 0.9) * sg, x = q.x - q.tz * o, z = q.z + q.tx * o;
        const rot = Math.atan2(-q.tz * -sg, q.tx * -sg);
        const g = env.geo(x, z, 'walls'), ab = Math.atan2(q.tz, q.tx), frame = mixCol(C.steel, [0, 0, 0], 0.4);
        g.box(x, yp, z, 1.9, 0.18, 2.3, ab, frame, parM);
        board.add(cellTT, new THREE.PlaneGeometry(1.7, 0.85), x + Math.sin(rot) * 0.1, yp + 1.75, z + Math.cos(rot) * 0.1, rot, [0.2, 1.0]);
        // הלוח החי והשעון, תלויים מהגג (הפנים שלהם — traffic/rail_board.js, רק ליד השחקן): הגוף הכהה ושני מוטות
        P.at(st.s + BOARD.s, q);
        const o2 = BOARD.lat * sg, bx = q.x - q.tz * o2, bz = q.z + q.tx * o2, a2 = Math.atan2(q.tz, q.tx) + Math.PI / 2;
        g.box(bx, yp + BOARD.y - 0.05, bz, BOARD.w + 0.1, 0.16, BOARD.h + 0.1, a2, frame, parM, { bottom: true });
        for (const e of [-1, 1]) g.box(bx - q.tz * e * BOARD.w * 0.36, yp + BOARD.y + BOARD.h, bz + q.tx * e * BOARD.w * 0.36, 0.05, 0.05, 0.75, a2, C.mast, parM);
      }
    }
    // ---- מגדל מדרגות ומעלית, גשרון לרציף, כניסה מהמדרכה ----
    const exits = [st.exit, st.exit2].filter(Boolean);
    for (const ex of exits) {
      P.at(st.s + (ex.ds || 0), q);
      const sg = ex.side || 1, ang = Math.atan2(q.tz, q.tx);
      const gx = ex.x, gz = ex.z, gy = H(gx, gz);
      const g = env.geo(gx, gz, 'walls');
      const E = plan.exits.find((e) => e.ex === ex);
      if (E) {
        // המידות מ-shared/railstation.js — אותן מידות שהולכים עליהן. a לאורך המסילה, b החוצה ממנה
        const { ux, uz, nx, nz, gy: g0, half: h2, run, D } = E, W = STAIR.w, at = (a, b, y) => [E.x + ux * a + nx * b, y, E.z + uz * a + nz * b];
        const bx = (a, b, y, la, lb, h, c, pp, o) => { const m = at(a, b, y); g.box(m[0], y, m[2], la, lb, h, ang, c, pp, o); };
        // פיר המעלית (זכוכית) עם דלת בקרקע וברציף
        const lc = STAIR.top + STAIR.lift / 2, [ex2, , ez2] = at(lc, 0, 0);
        bx(lc, 0, g0 - 0.2, STAIR.lift, STAIR.lift, yp - g0 + 3.4, C.glass, parG); bx(lc, 0, yp + 3.2, 3.0, 3.0, 0.3, C.tower, par);
        for (const y of [g0, yp]) { bx(STAIR.top - 0.03, 0, y, 0.06, 1.5, 2.3, C.mast, parM); for (const e of [-1, 1]) bx(STAIR.top - 0.08, e * 0.34, y + 0.04, 0.05, 0.64, 2.1, C.warm, parM); bx(STAIR.top - 0.1, 0, y + 2.36, 0.08, 1.0, 0.3, C.lamp, parL); }
        const steps = Math.max(6, Math.round(h2 / 0.17));
        for (let fl = 0; fl < 2; fl++) {
          const b0 = fl ? 0.03 : -W, b1 = fl ? W : -0.03, cl = fl ? 1 : -1, aS = fl ? -run : 0, y0f = g0 + fl * h2, L1 = run / steps, back = [-ux * cl, 0, -uz * cl], fwd = [ux * cl, 0, uz * cl];
          let yPrev = y0f;
          for (let i = 0; i < steps; i++) { // שן מסור: זקף ומשטח לכל מדרגה
            const a0 = aS + cl * i * L1, a1 = a0 + cl * L1, yT = y0f + ((i + 1) / steps) * h2;
            fq(g, at(a0, b0, yPrev), at(a0, b1, yPrev), at(a0, b1, yT), at(a0, b0, yT), back, i % 2 ? C.tower : C.concreteD, par);
            fq(g, at(a0, b0, yT), at(a0, b1, yT), at(a1, b1, yT), at(a1, b0, yT), UP, C.tower, par);
            yPrev = yT;
          }
          const aE = aS + cl * run, yT = y0f + h2;
          for (const [b, sd] of [[b0, -1], [b1, 1]]) {
            fq(g, at(aS, b, y0f - 0.1), at(aE, b, yT - 0.45), at(aE, b, yT + 0.12), at(aS, b, y0f + 0.29), [nx * sd, 0, nz * sd], mixCol(C.tower, C.concreteD, 0.5), par);
            if ((fl ? 1 : -1) !== sd) continue; // מעקה זכוכית ומאחז בצד החיצוני של כל גרם
            for (const e of [-1, 1]) fq(g, at(aS, b, y0f + 0.2), at(aE, b, yT + 0.1), at(aE, b, yT + 1.05), at(aS, b, y0f + 1.05), [nx * e, 0, nz * e], C.glass, parG);
            const p = at(aS, b, y0f + 1.07), r = at(aE, b, yT + 1.07); g.beam(p[0], p[1], p[2], r[0], r[1], r[2], 0.07, C.warm, parM);
          }
          fq(g, at(aS, b0, y0f - 0.1), at(aS, b1, y0f - 0.1), at(aE, b1, yT - 0.45), at(aE, b0, yT - 0.45), [fwd[0] * 0.3, -1, fwd[2] * 0.3], C.concreteD, par);
        }
        { const p = at(0, 0, g0 + 1.07), m = at(-run, 0, g0 + h2 + 1.07), r = at(0, 0, yp + 1.07); g.beam(p[0], p[1], p[2], m[0], m[1], m[2], 0.06, C.mast, parM); g.beam(m[0], m[1], m[2], r[0], r[1], r[2], 0.06, C.mast, parM); }
        // פודסט ומשענו, ומעקה סביבו
        const rail2 = (a0, b0, a1, b1, y) => { const p = at(a0, b0, y), r = at(a1, b1, y), n2 = [-(r[2] - p[2]), 0, r[0] - p[0]]; for (const e of [-1, 1]) fq(g, p, r, [r[0], y + 1.05, r[2]], [p[0], y + 1.05, p[2]], [n2[0] * e, 0, n2[2] * e], C.glass, parG); g.beam(p[0], y + 1.07, p[2], r[0], y + 1.07, r[2], 0.07, C.warm, parM); };
        bx(-run - STAIR.land / 2, 0, g0 + h2 - 0.25, STAIR.land, 2 * W + 0.2, 0.25, C.tower, par, { bottom: true });
        rail2(-run, -W, -run - STAIR.land, -W, g0 + h2); rail2(-run - STAIR.land, -W, -run - STAIR.land, W, g0 + h2); rail2(-run - STAIR.land, W, -run, W, g0 + h2);
        for (const e of [-1, 1]) { const m = at(-run - STAIR.land + 0.3, e * (W - 0.3), 0); g.cyl(m[0], g0 - 0.3, m[2], 0.13, 0.13, h2 + 0.05, 6, C.mast, parM, { noTop: true }); }
        // המשטח העליון: גשרון אל הרציף (רוחב מ-‎−1.5 עד המעלית) והמעבר מהגרם העליון; גג ומעקות
        bx((STAIR.top - 1.5) / 2, -D / 2, yp - 0.3, STAIR.top + 1.5, D, 0.3, C.tower, par, { bottom: true }); bx(STAIR.top / 2, W / 2 + 0.05, yp - 0.3, STAIR.top, W + 0.1, 0.3, C.tower, par, { bottom: true });
        bx((STAIR.top - 1.5) / 2, (W - D) / 2, yp + 3.0, STAIR.top + 2.1, D + W + 0.6, 0.2, C.roof, par, { bottom: true });
        if (D > 0.3) { rail2(-1.5, 0, -1.5, -D, yp); rail2(STAIR.top, -1.35, STAIR.top, -D, yp); } rail2(-1.5, 0, 0, 0, yp); rail2(0, W, STAIR.top, W, yp);
        for (const [a, b] of [[-1.4, 0], [STAIR.top - 0.1, W]]) { const m = at(a, b, 0); g.cyl(m[0], yp, m[2], 0.08, 0.08, 3.0, 6, C.mast, parM, { noTop: true }); }
        colBox(ex2, ez2, 1.3, gy - 0.5, yp + 3.4, 'rail-lift-' + st.id);
      }
      // כניסה: גגון קטן ושלט, שביל אל המדרכה
      g.box(gx, gy + 2.9, gz, 4.2, 3.6, 0.22, ang, C.roof, par);
      sign(cellIn, 2.4, 0.6, gx - q.tz * 1.9 * sg, gy + 3.45, gz + q.tx * 1.9 * sg, Math.atan2(-q.tz * sg, q.tx * sg) + Math.PI);
      if (ex.walk) {
        const [wx, wz] = ex.walk;
        const L = Math.hypot(wx - gx, wz - gz);
        if (L > 1) {
          const ux = (wx - gx) / L, uz = (wz - gz) / L, w = 1.4;
          const gr = env.geo(gx, gz, 'ground');
          const nSeg = Math.max(1, Math.ceil(L / 6));
          for (let i = 0; i < nSeg; i++) {
            const t0 = i / nSeg, t1 = (i + 1) / nSeg;
            const x0 = gx + (wx - gx) * t0, z0 = gz + (wz - gz) * t0, x1 = gx + (wx - gx) * t1, z1 = gz + (wz - gz) * t1;
            const a = [x0 - uz * w, H(x0 - uz * w, z0 + ux * w) + 0.06, z0 + ux * w], b = [x0 + uz * w, H(x0 + uz * w, z0 - ux * w) + 0.06, z0 - ux * w];
            const c = [x1 + uz * w, H(x1 + uz * w, z1 - ux * w) + 0.06, z1 - ux * w], d = [x1 - uz * w, H(x1 - uz * w, z1 + ux * w) + 0.06, z1 + ux * w];
            fq(gr, a, d, c, b, UP, C.path, gPav);
          }
        }
      }
    }
    // ---- תחנת אוטובוס ומוניות ----
    if (st.bus) {
      let { x, z } = st.bus; const { heading } = st.bus;
      const fx = Math.sin(heading), fz = -Math.cos(heading); // אל הכביש
      [x, z] = offRoad(env, x, z, 0.5, 20, (X, Z) => !onRoad(env, X + fz * 2.6, Z - fx * 2.6, 0.4)); // (r7-roads) הסככה ועמוד התחנה לא על הכביש
      const ang = Math.atan2(fz, fx) + Math.PI / 2, gy = H(x, z) + 0.15;
      const bx = x - fx * 1.0, bz = z - fz * 1.0;
      const g = env.geo(bx, bz, 'walls');
      g.box(bx - fx * 0.7, gy, bz - fz * 0.7, 3.8, 0.08, 2.4, ang, C.glass, parG);
      g.box(bx, gy + 2.4, bz, 4.0, 1.7, 0.12, ang, C.roof, par);
      for (const e of [-1.85, 1.85]) g.box(bx + fz * -e - fx * 0.7, gy, bz + fx * e - fz * 0.7, 0.1, 0.1, 2.4, ang, C.mast, parM);
      g.box(bx - fx * 0.35, gy + 0.45, bz - fz * 0.35, 2.4, 0.45, 0.07, ang, C.bench, par);
      const px = x + fz * 2.6, pz = z - fx * 2.6;
      g.cyl(px, gy, pz, 0.05, 0.05, 2.6, 6, C.mast, parM, { noTop: true });
      sign(cellBus, 1.1, 0.34, px, gy + 2.45, pz, Math.atan2(fx, fz) + Math.PI / 2);
    }
    if (st.taxi) {
      let { x, z } = st.taxi; const { heading } = st.taxi;
      const fx = Math.sin(heading), fz = -Math.cos(heading);
      [x, z] = offRoad(env, x, z, 0.5, 20);
      const gy = H(x, z) + 0.15;
      const g = env.geo(x, z, 'walls');
      g.cyl(x, gy, z, 0.05, 0.05, 2.6, 6, C.mast, parM, { noTop: true });
      sign(cellTaxi, 1.0, 0.31, x, gy + 2.45, z, Math.atan2(fx, fz) + Math.PI / 2);
    }
    // ---- מעבר מקורה לטרמינל/לקניון ----
    if (st.link && st.link.a && st.link.b) {
      const [ax, az] = st.link.a, [bx, bz] = st.link.b;
      const L = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax);
      const cx = (ax + bx) / 2, cz = (az + bz) / 2, yf = yp;
      const g = env.geo(cx, cz, 'walls');
      g.box(cx, yf - 0.55, cz, L + 0.6, 4.2, 0.55, ang, C.concrete, par, { bottom: true });
      g.box(cx, yf + 2.75, cz, L + 0.6, 4.6, 0.3, ang, C.roof, par);
      const ux = (bx - ax) / (L || 1), uz = (bz - az) / (L || 1);
      for (const sg of [-1, 1]) {
        const ox = -uz * 2.0 * sg, oz = ux * 2.0 * sg;
        g.box(cx + ox, yf, cz + oz, L, 0.1, 2.75, ang, C.glass, parG);
      }
      { // הדלת שבקצה: משקוף מואר, ושתי כנפיים כהות פתוחות לצדדים
        const x = bx - ux * 0.35, z = bz - uz * 0.35, W2 = (o, y, w, d, h, c, pp) => g.box(x - uz * o, yf + y, z + ux * o, w, d, h, ang + Math.PI / 2, c, pp, { bottom: true });
        W2(0, 2.35, 3.9, 0.3, 0.4, C.warm, parM); W2(0, 2.27, 3.2, 0.2, 0.08, C.lamp, parL); W2(0, 0, 3.0, 0.06, 2.3, mixCol(C.glass, [0, 0, 0], 0.6), parG); for (const e of [-1, 1]) W2(e * 1.75, 0, 0.5, 0.3, 2.4, C.tower, par);
      }
      for (const [px, pz] of st.link.piers || []) {
        const gy = gAt(px, pz);
        g.cyl(px, gy, pz, 0.45, 0.45, yf - 0.55 - gy, 8, C.concrete, par, { noTop: true });
        colBox(px, pz, 0.45, gy, yf - 0.55, 'rail-link-' + st.id + '-' + px);
      }
      const lc = cellLink[st.link.to];
      if (lc) sign(lc, 2.0, 0.5, ax + ux * 1.2, yf + 2.3, az + uz * 1.2, Math.atan2(ux, uz) + Math.PI);
    }
    out.push({ id: st.id, name: st.name, x: st.x, z: st.z, y: st.y, platY: yp, ang: Math.atan2(TZ[0], TX[0]), s: st.s, elevated: st.elevated });
  }
  const freight = R.freight && Array.isArray(R.freight.pts) ? drawFreight(R.freight, env, board, drawText, sign, colBox, C) : null;
  return {
    version: 2, stations: out, trusses: trusses.length, masts: masts.length, piers: (R.piers || []).length, freight,
    deckY: (x, z) => { const q = P.nearest(x, z); return P.at(q.s, {}).y; },
    path: P,
  };
}

// ---------- רכבת המשא (בקשת הבעלים): נמל ↔ אזור המטען של שדה התעופה ----------
// מסילה אחת על הקרקע (חצץ, אדנים, פסים — בלי גדר), עוצרי סוף, ובכל מסוף: עגורן שער מעל המסילה, ערימות מכולות (בנמל)
// או מחסן מטען עם רמפת טעינה (בשדה התעופה), ושלט. העגלה של העגורן והמכולה שזזה — ב-traffic/train.js.
export const FR_CRANE = { h: 15, legIn: -5.5, legOut: 21, span: 9 }; // גובה הקורה מעל ראש המסילה, הרגליים (לרוחב, בצד הערימה +), מרווח המסגרות לאורך
function drawFreight(F, env, board, drawText, sign, colBox, C) {
  const P = railPath(F);
  const H = env.H, hw = F.hw;
  const par = [K.PLAIN, 0, 3, 0], parM = [K.METAL, 0, 3, 0], gDirt = [K.DIRT, 0, 3, 0], gGrass = [K.GRASS, 0, 3, 0];
  const UP = [0, 1, 0];
  const fq = (L, a, b, c, d, dir, colr, pp) => {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    if (nx * dir[0] + ny * dir[1] + nz * dir[2] >= 0) L.quadAuto(a, b, c, d, colr, pp); else L.quadAuto(a, d, c, b, colr, pp);
  };
  const q = {}, q2 = {};
  const A = (p, o, y) => [p.x - p.tz * o, y, p.z + p.tx * o];
  const STEP_F = 4;
  for (let s = 0; s < P.L - 0.01; s += STEP_F) {
    P.at(s, q); P.at(Math.min(P.L, s + STEP_F), q2);
    const gr = env.geo(q.x, q.z, 'ground');
    // חצץ: רצועת אדנים באמצע וכתפיים
    for (const [o0, o1, c] of [[-hw + 0.4, -1.35, C.shoulder], [-1.35, 1.35, C.sleeperBand], [1.35, hw - 0.4, C.shoulder]]) {
      const yb = c === C.sleeperBand ? CRIB : BALLAST; // רצועת האדנים — חצץ ממולא עד כמעט ראש האדן (כמו בקו הנוסעים)
      fq(gr, A(q, o0, q.y - yb), A(q2, o0, q2.y - yb), A(q2, o1, q2.y - yb), A(q, o1, q.y - yb), UP, c, gDirt);
      if (yb !== BALLAST) for (const [o, sg] of [[o0, -1], [o1, 1]]) fq(gr, A(q, o, q.y - BALLAST), A(q2, o, q2.y - BALLAST), A(q2, o, q2.y - yb), A(q, o, q.y - yb), [-q.tz * sg, 0, q.tx * sg], c, gDirt);
    }
    for (const sg of [-1, 1]) {
      const fa = q.y - FORM, fb = q2.y - FORM;
      const ga = H(q.x - q.tz * (hw + 1) * sg, q.z + q.tx * (hw + 1) * sg), gb = H(q2.x - q2.tz * (hw + 1) * sg, q2.z + q2.tx * (hw + 1) * sg);
      const wa = hw + 1.5 * Math.abs(fa - ga), wb = hw + 1.5 * Math.abs(fb - gb);
      const out = [-q.tz * sg * 0.5, 1, q.tx * sg * 0.5];
      fq(gr, A(q, (hw - 0.4) * sg, q.y - BALLAST), A(q, hw * sg, fa), A(q2, hw * sg, fb), A(q2, (hw - 0.4) * sg, q2.y - BALLAST), out, C.shoulder, gDirt);
      fq(gr, A(q, hw * sg, fa), A(q, wa * sg, ga - 0.12), A(q2, wb * sg, gb - 0.12), A(q2, hw * sg, fb), out, mixCol(C.earth, C.shoulder, 0.35), gGrass);
    }
  }
  // אדנים ופסים — בשכבת הפרטים
  for (let s0 = 0; s0 < P.L; s0 += 60) {
    const s1 = Math.min(P.L, s0 + 60), mid = P.at((s0 + s1) / 2, {});
    env.detail(mid.x, mid.z, (dg) => trackDetail(dg, P, s0, s1, [0], null, C, par, parM));
  }
  // עוצרי סוף
  for (const se of [0.6, P.L - 0.6]) {
    P.at(se, q);
    const g = env.geo(q.x, q.z, 'walls'), ang = Math.atan2(q.tz, q.tx);
    g.box(q.x, q.y - BALLAST, q.z, 0.8, 2.8, 1.1, ang, col('#B83A2E'), par);
    g.box(q.x, q.y + 0.75, q.z, 0.3, 2.2, 0.35, ang, col('#F2D04A'), par);
    colBox(q.x, q.z, 1.4, q.y - 1, q.y + 1.2, 'fr-buffer-' + Math.round(se));
  }
  // מסופים
  const cols = ['#C0392B', '#2471A3', '#1E8449', '#D68910', '#7D3C98', '#566573'].map((h) => col(h));
  const out = [];
  for (const t of F.terminals || []) {
    P.at(t.s, q);
    const sg = t.stack || 1, ang = Math.atan2(q.tz, q.tx), y0 = t.y;
    const nx = -q.tz * sg, nz = q.tx * sg; // לצד הערימה
    const at = (along, lat) => [q.x + q.tx * along + nx * lat, q.z + q.tz * along + nz * lat];
    const g = env.geo(q.x, q.z, 'walls');
    // משטח בטון של המסוף (הקרקע מתחת לעגורן ולערימות)
    const gr = env.geo(q.x, q.z, 'ground');
    {
      const L2 = t.len / 2 + 4;
      const c0 = at(-L2, hw + 0.6), c1 = at(L2, hw + 0.6), c2 = at(L2, FR_CRANE.legOut + 3), c3 = at(-L2, FR_CRANE.legOut + 3);
      const yg = (p) => H(p[0], p[1]) + 0.05;
      fq(gr, [c0[0], yg(c0), c0[1]], [c1[0], yg(c1), c1[1]], [c2[0], yg(c2), c2[1]], [c3[0], yg(c3), c3[1]], UP, col('#A9A59D'), [K.CONCRETE, 0, 3, 0]);
    }
    // עגורן שער: שתי מסגרות (רגליים משני צדי המסילה ומעבר לערימה), קורה עליונה, תא מפעיל
    const ytop = y0 + FR_CRANE.h;
    const yellow = col('#E3B11F');
    for (const d of [-FR_CRANE.span / 2, FR_CRANE.span / 2]) {
      for (const lat of [FR_CRANE.legIn, FR_CRANE.legOut]) {
        const [x, z] = at(d, lat), gy = H(x, z) - 0.2;
        g.box(x, gy, z, 0.9, 0.9, ytop - gy, ang, yellow, parM);
        colBox(x, z, 0.6, gy, ytop, 'fr-crane-' + t.id + d + lat);
      }
      const [ax, az] = at(d, FR_CRANE.legIn - 1.5), [bx, bz] = at(d, FR_CRANE.legOut + 1.5);
      g.beam(ax, ytop + 0.6, az, bx, ytop + 0.6, bz, 1.2, yellow, parM);
      // רגליים: קורת קשר תחתונה (מעל גובה הקרונות)
      const [cx, cz] = at(d, FR_CRANE.legIn), [ex, ez] = at(d, FR_CRANE.legOut);
      g.beam(cx, ytop - 3.2, cz, ex, ytop - 3.2, ez, 0.4, yellow, parM);
    }
    for (const lat of [FR_CRANE.legIn - 1.5, FR_CRANE.legOut + 1.5]) { const [ax, az] = at(-FR_CRANE.span / 2, lat), [bx, bz] = at(FR_CRANE.span / 2, lat); g.beam(ax, ytop + 0.6, az, bx, ytop + 0.6, bz, 0.8, yellow, parM); }
    { const [x, z] = at(-FR_CRANE.span / 2 - 1.2, FR_CRANE.legOut - 2); g.box(x, ytop - 2.6, z, 2.0, 2.4, 2.4, ang, col('#F4F1EA'), par); }
    // ערימות מכולות (נמל) או מחסן מטען עם רמפה (שדה התעופה)
    if (t.id === 'fr_port') {
      let k = 0;
      for (const row of [9.5, 12.4, 15.3]) for (let al = -t.len / 2 + 8; al <= t.len / 2 - 8; al += 13.2) {
        if (Math.abs(al) < FR_CRANE.span / 2 + 7 && row < 13) continue; // מקום להורדה ליד העגורן
        const tiers = 1 + ((k * 7 + Math.round(al)) % 3 === 0 ? 2 : (k % 2));
        const [x, z] = at(al, row);
        const gy = H(x, z) + 0.05;
        for (let ti = 0; ti < tiers; ti++) containerBox(g, x, gy + ti * 2.6, z, ang, cols[(k + ti * 3) % cols.length], k * 7 + ti * 3 + 5);
        colBox(x, z, 1.3, gy, gy + tiers * 2.6, 'fr-stack-' + t.id + '-' + k);
        k++;
      }
    } else {
      // (r5-port) המחסן מצד אחד של העגורן; מתחת לעגורן — רחבה פתוחה שאליה הוא מוריד מכולות מהרכבת
      const L2 = t.len * 0.19, shift = L2 + 13, at2 = (al, lat) => at(al + shift, lat), d0 = 7.5, d1 = 19.5, hh = 8.5;
      const c = at2(0, (d0 + d1) / 2), gy = H(c[0], c[1]) - 0.1;
      g.box(c[0], gy, c[1], L2 * 2, d1 - d0, hh, ang, col('#B9C2CA'), [K.METAL, 0, 4, 0], { topCol: col('#8E99A3') });
      // רמפת טעינה לאורך המסילה וגגון
      const r = at2(0, d0 - 1.3);
      g.box(r[0], gy, r[1], L2 * 2, 2.6, y0 + 1.1 - gy, ang, col('#9C978E'), par);
      const rf = at2(0, d0 - 2.2);
      g.box(rf[0], gy + hh - 1.2, rf[1], L2 * 2, 4.4, 0.25, ang, col('#DDE3E8'), parM);
      for (const al of [-L2 * 0.55, 0, L2 * 0.55]) { const dr = at2(al, d0 - 0.02); g.box(dr[0], gy + 1.2, dr[1], 4.2, 0.1, 4.2, ang, col('#5B6670'), parM); }
      colBox(c[0], c[1], Math.min(L2, (d1 - d0) / 2), gy, gy + hh, 'fr-shed');
      // משטחי מטען (ULD) על הרמפה
      for (let i = 0; i < 4; i++) { const u = at2(-L2 + 6 + i * (L2 * 2 - 12) / 3, d0 - 1.6); g.box(u[0], y0 + 1.1, u[1], 1.6, 1.5, 1.6, ang, col(i % 2 ? '#C7CDD3' : '#9AA4AD'), parM); }
    }
    // שלט המסוף
    const cell = board.cell(1024, 180, drawText([t.name, 'רכבת המשא · נמל ↔ שדה התעופה'], '#5A3E12', '#FFE7A8', '#F2E4C8'));
    const [sx, sz] = at(-t.len / 2 + 4, hw + 3.2), gy = H(sx, sz);
    const sgx = env.geo(sx, sz, 'walls');
    for (const e of [-1.6, 1.6]) sgx.box(sx + q.tx * e, gy, sz + q.tz * e, 0.12, 0.12, 3.2, ang, col('#8C9398'), parM);
    sign(cell, 3.6, 0.64, sx, gy + 2.8, sz, Math.atan2(-nx, -nz));
    out.push({ id: t.id, s: t.s, x: q.x, z: q.z, y: y0 });
  }
  return { len: P.L, terminals: out, path: P };
}
