// שדה התעופה החי — הרשתות של הצי: לכל סוג מטוס ולכל רמת פירוט — הגאומטריה (planes_q.js: buildPlane) עם UV לאטלס העטיפות (fleet.js),
// נקודות האורות, הגלגלים והרגליים (לקיפול) והמדחפים (טורבו־פרופ).
// מערכת המטוס: גלגל האף ב-(0,0,0), האף ל-‎-Z, ימין ל-‎+X, ‏y=0 בקרקע.
//
// ה-UV — בתוך שורה של עטיפה באטלס (u 0..1 לרוחב האטלס, v 0..1 לגובה השורה); u שלילי = בלי טקסטורה (לבן).
//   הפיוזלאז׳: גליל (u אף→זנב באזור FUS_U, ‏v היקפי דרך rowV — הצדדים פרוסים רחב יותר, livery_q.js).
//   הסנפיר: הקרנה מישורית על (z, y) — לצד שמאל tail_left, לימין tail_right. המנועים והכנפונים — ריבועי הצבע.
//   aDet — הפרטים שהשיידר מצייר (חלונות, דלתות, זכוכית, קווי הכנף, מאוורר): ראו planes_q.js.
import * as THREE from 'three';
import { buildPlane, planeGeometry, TYPES } from '../planes_q.js';
import { rowV, ROW_KNOTS } from './livery_field.js';

/** פריסת שורה באטלס (פיקסלים, רוחב 2048) */
export const ROW = { W: 2048, FUS: 1472, SW: 64, TAIL: 256 };
const FUS_U = ROW.FUS / ROW.W, SW_U = (ROW.FUS + ROW.SW / 2) / ROW.W;
const TL_U0 = (ROW.W - 2 * ROW.TAIL) / ROW.W, TR_U0 = (ROW.W - ROW.TAIL) / ROW.W, T_DU = ROW.TAIL / ROW.W;
const PX = 0.6 / ROW.W;   // חצי פיקסל פנימה — שלא ייכנס הצבע של השכן באטלס
const MAP = {
  fus: (u, v) => [Math.max(PX, Math.min(1 - PX, u)) * FUS_U, rowV(v), 1, 1, 1],
  fin: (left, s, h) => [left ? TL_U0 + (1 - s) * T_DU : TR_U0 + s * T_DU, h, 1, 1, 1],
  sw: (k) => [SW_U, (k + 0.5) / 4, 1, 1, 1],
  none: () => [-1, -1, 1, 1, 1],
};

// תעופה כללית: בלי אטלס. ‏u < ‎-1.5 אומר לשיידר לצבוע לבד לפי העטיפה הפרטית (fleet.js: PRIV): ‎-2-u הגוף (במטוס קל הפס עולה מאוחר יותר), ‎-4-s הסנפיר, ‎-6-k לוח צבע אחיד ;
// ‏v — ‏2 ועוד גובה הנקודה (הגוף: שבר הגובה מהבטן; הסנפיר: מלמעלה)
const mapGA = (t) => ({
  fus: (u, v, y) => [-2 - Math.pow(Math.max(0, Math.min(1, u)), t.light ? 1.8 : 1), 2 + (y - t.zb) / (t.fh || t.fw), 1, 1, 1],
  fin: (left, s, h) => [-4 - s, 2 + h, 1, 1, 1],
  sw: (k) => [-6 - k, 2, 1, 1, 1],
  none: MAP.none,
});

/** buildType(type, lod) → { geo, tris, info, gear: {legs, tyres}, props: [{x,y,z,r}], eng, anchors }. lod: false, true או 'far' */
export function buildType(type, lod) {
  const m = buildPlane(type, { lod: !!lod, far: lod === 'far', ...(TYPES[type] && TYPES[type].ga ? { map: mapGA(TYPES[type]) } : { map: MAP, knots: ROW_KNOTS }) });
  return { geo: planeGeometry(m), tris: m.tris, info: m.info, props: m.props, eng: m.eng, anchors: m.anchors, gear: { legs: m.legs, tyres: m.tyres } };
}

/** החלקים של הגלגלים לסוג: [{ leg (אינדקס), kind: 'tyre'|'strut', local: Matrix4 (ביחס לציר הקיפול), spin, lv }] וצירי הקיפול.
 *  lv — רמת הפירוט שבה החלק מצויר (0 קרוב, 1 רחוק: צמיג אחד רחב לכל סרן ורגל פשוטה) */
export function gearParts(g) {
  const legs = g.legs.map((l) => ({ x: l.x, z: l.z, top: l.y1, bot: l.y0, r: l.r, nose: Math.abs(l.z) < 0.5, ...(l.k ? { k: l.k } : {}), ...(l.fixed ? { fixed: true } : {}) }));
  const parts = [];
  const Y = new THREE.Vector3(0, 1, 0);
  // מוט / לוח בין שתי נקודות (מקומיות לציר הקיפול): חצאי העובי rx (לרוחב) ו-rz (לאורך)
  const bar = (leg, lv, a, b, rx, rz = rx) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(Y, d.normalize());
    parts.push({ leg, lv, kind: 'strut', local: new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(rx, len, rz)) });
  };
  legs.forEach((l, li) => {
    const mine = g.tyres.filter((t) => Math.abs(t.x - l.x) < 1.2 && Math.abs(t.z - l.z) < 3.4);
    const zs = [...new Set(mine.map((t) => Math.round(t.z * 100) / 100))];
    const H = l.top - l.bot, r = l.r, sg = Math.sign(l.x) || 1, ty = mine[0].y - l.top, R = mine[0].r;
    if (l.fixed) {   // גלגל קבוע (מטוס קל): הרגל ברשת של המטוס; כאן רק הצמיג
      for (const lv of [0, 1]) for (const t of mine) parts.push({ leg: li, lv, kind: 'tyre', spin: true, r: t.r, pos: [t.x - l.x, t.y - l.top, t.z - l.z], sc: [t.w, t.r, t.r] });
      return;
    }
    const k = l.k || 1;   // מטוס קטן — זרועות ודלתות קצרות יותר
    // הרגל: צילינדר עבה למעלה ובוכנה דקה עד הסרן
    bar(li, 0, [0, 0.1, 0], [0, -H * 0.6, 0], r); bar(li, 0, [0, -H * 0.55, 0], [0, -H, 0], r * 0.68);
    bar(li, 1, [0, 0, 0], [0, -H, 0], r);
    // זרועות: אלכסון לאחור, וחיזוק לצד (פנימה) ברגליים הראשיות
    bar(li, 0, [0, -0.02, (l.nose ? -0.75 : 0.8) * k], [0, -H * 0.55, 0], r * 0.42);
    if (!l.nose) bar(li, 0, [-sg * 0.8 * k, -0.02, 0], [0, -H * 0.55, 0], r * 0.42);
    // מספריים (torque link) ודלתות הבור
    bar(li, 0, [0, -H * 0.5, r * 1.1], [0, -H * 0.72, r * 2.6], r * 0.5, r * 0.22); bar(li, 0, [0, -H * 0.72, r * 2.6], [0, -H * 0.93, r * 0.8], r * 0.5, r * 0.22);
    if (l.nose) for (const s of [-1, 1]) bar(li, 0, [s * 0.36 * k, -0.12, -0.1], [s * 0.42 * k, -0.12 - Math.min(0.62, H * 0.45), -0.1], 0.025, 0.62 * k);
    else bar(li, 0, [sg * (r + 0.1), 0.05, 0], [sg * (r + 0.16), -H * 0.62, 0], 0.03, R * 0.8);
    for (const t of mine) parts.push({ leg: li, lv: 0, kind: 'tyre', spin: true, r: t.r, pos: [t.x - l.x, t.y - l.top, t.z - l.z], sc: [t.w, t.r, t.r] });
    for (const z of zs) {   // סרן; מרחוק — צמיג אחד רחב
      const row = mine.filter((t) => Math.abs(t.z - z) < 0.05), x0 = Math.min(...row.map((t) => t.x)), x1 = Math.max(...row.map((t) => t.x));
      bar(li, 0, [x0 - l.x, ty, z - l.z], [x1 - l.x, ty, z - l.z], 0.09);
      parts.push({ leg: li, lv: 1, kind: 'tyre', spin: true, r: R, pos: [(x0 + x1) / 2 - l.x, ty, z - l.z], sc: [x1 - x0 + row[0].w, R, R] });
    }
    if (zs.length > 1) bar(li, 0, [0, ty + 0.05, Math.min(...zs) - l.z - 0.15], [0, ty + 0.05, Math.max(...zs) - l.z + 0.15], 0.13);   // ה-bogie
  });
  return { legs, parts };
}

/** הגאומטריות היחידה: צמיג (גליל לאורך x, רוחב 1, רדיוס 1, כתפיים מעוגלות וחישוק), רגל (גליל לאורך y, גובה 1, רדיוס 1), מדחף (זוג להבים, רדיוס 1, ציר z; טורבו־פרופ — שלושה זוגות, מטוס קל — אחד) */
export function unitGeos() {
  const SG = 15, tp = [], tn = [], tc = [], ti = [];
  // הפרופיל מצד אחד לשני: [x, r, נורמל x, נורמל r, צבע]
  const HUB = 0.4, RIM = 0.16, RUB = 0.022;
  const half = [[0.38, 0, 1, 0, HUB], [0.3, 0.24, 1, 0.2, HUB * 0.8], [0.3, 0.38, 1, 0, -1], [0.38, 0.5, 0.95, -0.3, HUB], [0.44, 0.56, 1, 0, RIM], [0.46, 0.57, 1, 0, RUB], [0.47, 0.84, 0.92, 0.4, RUB * 1.5], [0.32, 1, 0.3, 0.95, RUB]];
  const prof = [...half, ...half.slice().reverse().map(([x, r, nx, nr, c]) => [-x, r, -nx, nr, c])];
  prof.forEach(([x, r, nx, nr, c]) => { for (let j = 0; j <= SG; j++) { const a = (j / SG) * Math.PI * 2, C = Math.cos(a), S = Math.sin(a); tp.push(x, r * C, r * S); tn.push(nx, nr * C, nr * S); const q = c < 0 ? (j % 3 === 1 ? 0.02 : HUB * 0.8) : c; tc.push(q, q, q); } });   // ‎-1 — טבעת החורים בחישוק
  for (let i = 0; i + 1 < prof.length; i++) {
    if (i === 4 || i === prof.length - 6) continue;   // מעבר הצבע חישוק/צמיג — בלי משולשים
    for (let j = 0; j < SG; j++) { const A = i * (SG + 1) + j, B = A + 1, C = A + SG + 1, D = C + 1; if (prof[i][1] > 0) ti.push(A, B, D); if (prof[i + 1][1] > 0) ti.push(A, D, C); }
  }
  const tyre = new THREE.BufferGeometry();
  tyre.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tyre.setAttribute('normal', new THREE.Float32BufferAttribute(tn, 3)); tyre.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); tyre.setIndex(ti);
  const strut = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  // המדחף: להבים מפותלים — צרים בשורש, רחבים באמצע, קצה מעוגל
  const prop = new THREE.BufferGeometry(), pp = [], ST = [[0.12, 0.04, 1.1], [0.34, 0.085, 0.85], [0.72, 0.085, 0.5], [0.94, 0.06, 0.36], [1, 0.025, 0.34]];
  for (let i = 0; i < 2; i++) {
    const a = (i / 2) * Math.PI * 2, P = ([r, w, tw], s) => { const q = s * w * Math.cos(tw); return [Math.cos(a) * r - Math.sin(a) * q, Math.sin(a) * r + Math.cos(a) * q, s * w * Math.sin(tw)]; };
    for (let k = 0; k + 1 < ST.length; k++) { const A = P(ST[k], -1), B = P(ST[k + 1], -1), C = P(ST[k + 1], 1), D = P(ST[k], 1); pp.push(...A, ...B, ...C, ...A, ...C, ...D); }
  }
  prop.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
  prop.computeVertexNormals();
  return { tyre, strut, prop };
}
