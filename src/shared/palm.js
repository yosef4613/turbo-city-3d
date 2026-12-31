// אי הדקל והגשר האדום (מכונה 57, r4-island) — ההגדרה המשותפת: הצורה, הגובה, הכבישים, המקומות והמגרשים.
// בלי three ובלי DOM: אותו קוד רץ בשטח (terrain.js — גם ב-Worker), בעולם, במפה, במים, בעיר ובבדיקות.
//
// האי בצורת דקל, במפרץ מול הטיילת, מצפון לאי הישן (שלא השתנה): גזע (שדרה), 12 ענפים (סמטאות וילות), וטבעת חיצונית.
// ציר הגזע ממשיך בקו ישר את הגשר האדום — מצומת החוף הצפוני (דרך הכף) אל בסיס הגזע.
// בקצה המזרחי של הטבעת — "פנס המפרץ": מגדלור חדש שעובד. המגדלור של הסיפור (poi "lighthouse", באי הישן) — אחר, ולא קשור.
//
// הקואורדינטות המקומיות: s — לאורך הציר (מהגשר והלאה: שלילי = צד הגשר), l — לרוחב (חיובי = מזרחה, אל הטיילת).
// המרחק palmDist הוא אנליטי (איחוד קפסולות וקשת), חיובי ביבשה: הגובה הוא פונקציה של המרחק בלבד — לכן רשת הקרקע
// (city/island/ground.js) בנויה מאותם פסים בדיוק, והרכב עומד על מה שרואים.
// הנתונים של העולם (data/world/*.json) לא משתנים: addPalm(world) מוסיף צמתים, קשתות, מקומות ושטחים בזמן הטעינה.

import { villaCars, HOTEL_CARS } from './villa_cars.js';

export const PALM = {
  id: 'palm_island', name: 'אי הדקל',
  bridgeName: 'הגשר האדום', lightName: 'פנס המפרץ',
  C: [335, 1270],            // מרכז הכתר
  ax: [524.7, 367.4],        // הצומת בחוף הצפוני שממנו יוצא הגשר (צומת 339 בעולם)
  R: 292, RW: 24,            // הטבעת: רדיוס קו האמצע, חצי רוחב
  RA: 146,                   // הטבעת פתוחה מעבר לזווית הזאת (מעלות מכיוון ראש הדקל, לכל צד)
  tipR: 215, FW: 22,         // הענפים: רדיוס הקצה (קו האמצע), חצי רוחב
  trunk: { s0: -318, s1: 112, w: 34 },
  neck: { s1: 292, w: 15 },
  base: -296,                // הכיכר בבסיס הגזע
  baseR: 12,
  Y: 2.6,                    // גובה הרמה (מ' מעל הים)
  BEACH: 7.5,                // רוחב החוף (מהמים עד הרמה)
  SLOPE: 0.28,               // השיפוע מתחת למים
};
const DEG = Math.PI / 180;
const f = (() => { const dx = PALM.C[0] - PALM.ax[0], dz = PALM.C[1] - PALM.ax[1], l = Math.hypot(dx, dz); return [dx / l, dz / l]; })();
const e = [f[1], -f[0]];     // מזרחה
/** מקומי → עולם */
export const palmXZ = (s, l) => [PALM.C[0] + f[0] * s + e[0] * l, PALM.C[1] + f[1] * s + e[1] * l];
/** עולם → מקומי [s, l] */
export const palmSL = (x, z) => { const dx = x - PALM.C[0], dz = z - PALM.C[1]; return [dx * f[0] + dz * f[1], dx * e[0] + dz * e[1]]; };
/** כיוון (heading: 0 = צפון, עם כיוון השעון) של וקטור מקומי */
export const palmHeading = (ds, dl) => { const x = f[0] * ds + e[0] * dl, z = f[1] * ds + e[1] * dl; let h = Math.atan2(x, -z); if (h < 0) h += Math.PI * 2; return h; };
export const PALM_AXIS = { f, e };

// ---------- הענפים: [זווית הקצה, מקום החיבור לגזע] ----------
const FR = [[22, 75], [43, 28], [64, -19], [85, -66], [106, -113], [127, -160]];
function quad(a, c, b, n) {
  const o = [];
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); }
  return o;
}
/** הענפים במקומי: { side, i, s0, pts:[[s,l]…] } — pts מקו האמצע של הגזע עד הקצה */
export const FRONDS = [];
FR.forEach(([deg, s0], i) => {
  const T = [PALM.tipR * Math.cos(deg * DEG), PALM.tipR * Math.sin(deg * DEG)];
  const L = Math.hypot(T[0] - s0, T[1]), phi = Math.atan2(T[1], T[0] - s0);
  const p0 = Math.max(58 * DEG, phi - 12 * DEG);
  const c = [s0 + Math.cos(p0) * L * 0.5, Math.sin(p0) * L * 0.5];
  const q = quad([s0, 0], c, T, 8);
  for (const side of [1, -1]) FRONDS.push({ side, i, s0, pts: q.map((p) => [p[0], p[1] * side]) });
});

// ---------- המרחק האנליטי ----------
// קטעים שטוחים: [ax, az, bx, bz, חצי רוחב] בעולם
const DISC = [ // הרחבות עגולות: [s, l, r]
  [PALM.R * Math.cos(PALM.RA * DEG), PALM.R * Math.sin(PALM.RA * DEG), 34],   // קצה מזרחי — פנס המפרץ
  [PALM.R * Math.cos(PALM.RA * DEG), -PALM.R * Math.sin(PALM.RA * DEG), 30],  // קצה מערבי — רחבת התצפית
  [PALM.R + 12, 0, 44],                                                        // אמצע הטבעת — המלון
];
// רחבת הנחיתה של קפיצת הפעלולים: המשך רחבת התצפית בכיוון המשיק של הטבעת (66 מ' מתחילת הרמפה)
// (שני עיגולים — כדי שלא תהיה "מותן" בין הרחבות)
for (const [m, r] of [[42, 31], [66, 34]]) { const a = -(PALM.RA - 3.6) * DEG; DISC.push([PALM.R * Math.cos(a) + Math.sin(a) * m, PALM.R * Math.sin(a) - Math.cos(a) * m, r]); }
export const PALM_DISCS = DISC.map(([s, l, r]) => ({ s, l, r }));
const SEG = (() => {
  const o = [];
  const add = (a, b, w) => { const A = palmXZ(a[0], a[1]), B = palmXZ(b[0], b[1]); o.push(A[0], A[1], B[0], B[1], w); };
  add([PALM.trunk.s0, 0], [PALM.trunk.s1, 0], PALM.trunk.w);
  add([PALM.trunk.s1, 0], [PALM.neck.s1, 0], PALM.neck.w);
  for (const d of DISC) add([d[0], d[1]], [d[0], d[1]], d[2]);
  for (const fr of FRONDS) for (let i = 0; i + 1 < fr.pts.length; i++) add(fr.pts[i], fr.pts[i + 1], PALM.FW);
  return new Float64Array(o);
})();
const NSEG = SEG.length / 5;
export const PALM_FAR = 60;                       // מעבר לזה מהחוף — לא מעניין (המרחק נחתך)
export const PALM_R = PALM.R + 12 + 44 + PALM_FAR; // רדיוס החסימה סביב C
const R2 = PALM_R * PALM_R, COS_RA = Math.cos(PALM.RA * DEG), CX = PALM.C[0], CZ = PALM.C[1], F0 = f[0], F1 = f[1];
/** מרחק חתום מקו החוף של אי הדקל: חיובי ביבשה, שלילי במים, ‎-60 — רחוק */
export function palmDist(x, z) {
  const dx = x - CX, dz = z - CZ, r2 = dx * dx + dz * dz;
  if (r2 > R2) return -PALM_FAR;
  let best = -PALM_FAR;
  const r = Math.sqrt(r2);
  // הטבעת (הקצוות שלה מכוסים בעיגולים)
  if (dx * F0 + dz * F1 >= COS_RA * r) { const d = PALM.RW - Math.abs(r - PALM.R); if (d > best) best = d; }
  for (let i = 0, o = 0; i < NSEG; i++, o += 5) {
    const ax = SEG[o], az = SEG[o + 1], bx = SEG[o + 2] - ax, bz = SEG[o + 3] - az, px = x - ax, pz = z - az;
    const L = bx * bx + bz * bz;
    let t = L > 0 ? (px * bx + pz * bz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = px - bx * t, qz = pz - bz * t, d = SEG[o + 4] - Math.sqrt(qx * qx + qz * qz);
    if (d > best) best = d;
  }
  return best;
}
// הפרופיל: גובה לפי המרחק מהחוף — קווים ישרים בין הנקודות (רשת הקרקע משתמשת באותן נקודות)
export const PALM_PROFILE = [[-8, -2.24], [0, 0], [2.5, 0.62], [6, 2.05], [PALM.BEACH, PALM.Y]];
export function palmProfile(d) {
  if (d <= 0) return d * PALM.SLOPE;
  if (d >= PALM.BEACH) return PALM.Y;
  for (let i = 2; i < PALM_PROFILE.length; i++) { const b = PALM_PROFILE[i]; if (d <= b[0]) { const a = PALM_PROFILE[i - 1]; return a[1] + ((b[1] - a[1]) * (d - a[0])) / (b[0] - a[0]); } }
  return PALM.Y;
}
export const onPalm = (x, z) => palmDist(x, z) > 0;

// ---------- מצולעים (מפה, מסכת המים, שטח בלי צמחייה) ----------
// כל חלק בנפרד; האיחוד — במילוי nonzero (כולם באותו כיוון סיבוב)
function capsulePoly(pts, w, n = 7) {
  const L = [], R = [], m = pts.length;
  for (let i = 0; i < m; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    if (i === 0) for (let k = 0; k < n; k++) { const t = Math.PI * (k / n); L.push([pts[0][0] + w * (Math.sin(t) * tz * 1 * Math.cos(0) * 0 + (-Math.sin(t) * tx) + Math.cos(t) * tz), pts[0][1] + w * (-Math.sin(t) * tz - Math.cos(t) * tx)]); }
    L.push([pts[i][0] - tz * w, pts[i][1] + tx * w]);
    R.push([pts[i][0] + tz * w, pts[i][1] - tx * w]);
    if (i === m - 1) for (let k = 1; k < n; k++) { const t = Math.PI * (k / n); L.push([pts[i][0] + w * (Math.sin(t) * tx - Math.cos(t) * tz), pts[i][1] + w * (Math.sin(t) * tz + Math.cos(t) * tx)]); }
  }
  return L.concat(R.reverse());
}
const r1 = (v) => Math.round(v * 10) / 10;
const W1 = (p) => { const q = palmXZ(p[0], p[1]); return [r1(q[0]), r1(q[1])]; };
const signedArea = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
const cw = (p) => (signedArea(p) < 0 ? p.reverse() : p);
/** קו האמצע של הטבעת במקומי, מהקצה המזרחי (פנס המפרץ) אל המערבי */
export function ringPts(step = 8, a0 = PALM.RA, a1 = -PALM.RA, R = PALM.R) {
  const n = Math.max(2, Math.round((Math.abs(a1 - a0) * DEG * R) / step)), o = [];
  for (let i = 0; i <= n; i++) { const a = (a0 + ((a1 - a0) * i) / n) * DEG; o.push([R * Math.cos(a), R * Math.sin(a)]); }
  return o;
}
export const PALM_POLYS = (() => {
  const out = [];
  out.push(capsulePoly([[PALM.trunk.s0, 0], [PALM.trunk.s1, 0]], PALM.trunk.w));
  out.push(capsulePoly([[PALM.trunk.s1, 0], [PALM.neck.s1, 0]], PALM.neck.w));
  for (const fr of FRONDS) out.push(capsulePoly(fr.pts, PALM.FW));
  out.push(ringPts(10, PALM.RA, -PALM.RA, PALM.R + PALM.RW).concat(ringPts(10, -PALM.RA, PALM.RA, PALM.R - PALM.RW)));
  for (const [s, l, r] of DISC) out.push(Array.from({ length: 28 }, (_, k) => [s + r * Math.cos((k / 28) * 2 * Math.PI), l + r * Math.sin((k / 28) * 2 * Math.PI)]));
  return out.map((p) => cw(p.map(W1)));
})();

// ---------- הכבישים (במקומי) ----------
const line = (a, b, step = 12) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); };
// קו שנדגם מחדש כל step מ', עד len מ' (הענף: הכביש נגמר לפני הקצה)
function resample(pts, step, cut = 0) {
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = S[S.length - 1] - cut, n = Math.max(1, Math.round(L / step)), o = [];
  for (let k = 0, i = 1; k <= n; k++) { const d = (L * k) / n; while (i < S.length - 1 && S[i] < d) i++; const t = (d - S[i - 1]) / (S[i] - S[i - 1] || 1); o.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]); }
  return o;
}
/** קו הכביש של כל ענף (מקומי): מהגזע עד 10 מ' לפני קצה קו האמצע */
export const frondRoad = (fr) => resample(quad(fr.pts[0], fr.pts[0], fr.pts[0], 0).slice(0, 0).concat(fr.pts), 11, 10);
export { resample as palmResample };

export const PALM_BAY_PATH = [[-1300, 280], [-700, 370], [-150, 500], [240, 594], [462, 666], [590, 722], [690, 830], [738, 940], [746, 1012]];

// קפיצת הפעלולים: רמפה בקצה דרך הטבעת מערב, ברחבת התצפית (PALM_DISCS[1]) — עולים מהטבעת ונוחתים על הרחבה.
// x,z — תחילת הרמפה (על הקרקע), heading — כיוון הנסיעה (המשיק לטבעת), len/wid/rise — מטרים
export const PALM_RAMP = (() => {
  const a = -(PALM.RA - 3.6) * DEG, [x, z] = palmXZ(PALM.R * Math.cos(a), PALM.R * Math.sin(a));
  return { x: r1(x), z: r1(z), heading: Math.round(palmHeading(Math.sin(a), -Math.cos(a)) * 1000) / 1000, len: 9, wid: 6, rise: 1.5 };
})();

/** מוסיף לעולם את האי והגשר (פעם אחת). מחזיר את world */
export function addPalm(world) {
  if (!world || world.palm || !world.roads || !Array.isArray(world.roads.nodes) || !Array.isArray(world.roads.edges)) return world;
  const N = world.roads.nodes, E = world.roads.edges;
  const hub = N.find((n) => Math.hypot(n.x - PALM.ax[0], n.z - PALM.ax[1]) < 1);
  if (!hub) return world; // עולם אחר (בדיקות עם עיר קטנה) — בלי האי
  const node = (s, l, kind = 'junction', extra) => { const [x, z] = W1([s, l]); const n = { id: N.length, x, z, kind, signal: false, ...extra }; N.push(n); return n; };
  const edge = (a, b, cls, pts, name, extra) => {
    const lanes = cls === 'avenue' ? 2 : 1;
    const p = pts.map(W1); p[0] = [a.x, a.z]; p[p.length - 1] = [b.x, b.z];
    const q = { id: E.length, a: a.id, b: b.id, cls, pts: p, lanesF: lanes, lanesB: lanes, name, bridge: false, ...extra };
    E.push(q); return q;
  };
  const sHub = palmSL(hub.x, hub.z);
  const B = node(PALM.base, 0, 'roundabout', { r: PALM.baseR });
  const bridge = edge(hub, B, 'avenue', line(sHub, [PALM.base, 0]), PALM.bridgeName, { bridge: true, bridgeType: 'golden', tag: 'redbridge' });
  // הגזע: צומת בכל זוג ענפים, ובסוף — הטבעת
  const roads = { bridge: bridge.id, trunk: [], fronds: [], ring: [] };
  let prev = B, ps = PALM.base;
  const names = ['סמטת התמר', 'סמטת הלולב', 'סמטת הדקלים', 'סמטת הסנסן', 'סמטת הגלים', 'סמטת הדוכיפת'];
  for (let i = FR.length - 1; i >= 0; i--) {
    const s = FR[i][1], n = node(s, 0);
    roads.trunk.push(edge(prev, n, 'avenue', line([ps, 0], [s, 0]), 'שדרת הדקל').id);
    for (const fr of FRONDS) if (fr.i === i) {
      const p = frondRoad(fr), T = p[p.length - 1], t = node(T[0], T[1], 'end');
      fr.edge = edge(n, t, 'lane', p, names[i] + (fr.side > 0 ? '' : ' מערב'), { beach: true }).id; // beach: חוף רחצה — בלי מעקה על קו המים (roads.js)
      roads.fronds.push(fr.edge);
    }
    prev = n; ps = s;
  }
  const top = node(PALM.R, 0);
  roads.trunk.push(edge(prev, top, 'avenue', line([ps, 0], [PALM.R, 0]), 'שדרת הדקל').id);
  const EA = PALM.RA - 3.5;
  for (const [a, nm] of [[EA, 'דרך הטבעת'], [-EA, 'דרך הטבעת מערב']]) {
    const t = node(PALM.R * Math.cos(a * DEG), PALM.R * Math.sin(a * DEG), 'end');
    roads.ring.push(edge(top, t, 'street', ringPts(12, 0, a), nm, { tag: 'scenic' }).id);
  }
  // רובע (ראשון ברשימה — הראשון שמכיל קובע), מקומות
  const c = PALM_R - PALM_FAR + 6;
  if (Array.isArray(world.districts)) world.districts.unshift({ id: PALM.id, name: PALM.name, style: 'island', poly: Array.from({ length: 40 }, (_, k) => { const a = (k / 40) * 2 * Math.PI; return [r1(CX + Math.cos(a) * c), r1(CZ + Math.sin(a) * c)]; }) });
  const poi = (id, name, s, l, heading, extra) => { const [x, z] = W1([s, l]); return { id, kind: 'place', name, x, z, heading: Math.round(heading * 1000) / 1000, ...extra }; };
  const L = DISC[0], mid = [(sHub[0] + PALM.trunk.s0 - 34) / 2, 0];
  const add = [
    poi('palm_island', PALM.name, -238, 10.5, palmHeading(1, 0), { edge: roads.trunk[0] }),
    poi('palm_marina', 'מרינת הדקל', -214, 14, palmHeading(0, 1), { edge: roads.trunk[0] }),
    poi('bay_light', PALM.lightName, L[0] + 9, L[1] + 17, palmHeading(-1, 0.2), { edge: roads.ring[0] }),
    poi('palm_hotel', 'מלון הדקל', PALM.R - 1, 11, palmHeading(1, 0), { edge: roads.ring[0] }),
    poi('red_bridge', PALM.bridgeName, mid[0], mid[1], palmHeading(1, 0), { kind: 'bridge', edge: bridge.id, length: Math.round(PALM.trunk.s0 - sHub[0]) }),
  ];
  if (Array.isArray(world.poi)) for (const p of add) if (!world.poi.some((q) => q.id === p.id)) world.poi.push(p);
  if (world.water) world.water.palm = PALM_POLYS;
  // ראש הגשר בחוף הצפוני: בניין אחד ושני דקלים עמדו בדיוק בתוואי — זזים הצידה (המזהים והמספרים של העולם נשארים)
  const near = (x, z, p, r) => Math.hypot(p[0] - x, p[1] - z) < r;
  const hb = (world.buildings || []).find((b) => b && b.poly && b.poly.length === 4 && near(541.9, 409.4, b.poly[0], 1) && near(520.1, 398.9, b.poly[1], 1));
  if (hb) hb.poly = [[546.4, 411.6], [534.5, 405.8], [542.7, 388.9], [554.5, 394.7]];
  if (world.props && Array.isArray(world.props.trees)) for (const [x, z, nx, nz] of [[513.1, 384.4, 505.5, 383], [522.1, 381.2, 535, 386.5]]) { const i = world.props.trees.findIndex((t) => near(x, z, t, 0.6)); if (i >= 0) world.props.trees[i] = [nx, nz, world.props.trees[i][2]]; }
  // נתיב שיט מתחת לאמצע הגשר האדום (traffic/transit.js): מהים הפתוח בצפון־מערב אל המפרץ מול המרינה
  if (world.paths) (world.paths.ships || (world.paths.ships = [])).push({ id: 'palm_bay', kind: 'palm', pts: PALM_BAY_PATH.map((p) => p.slice()) });
  // הצמחייה, הפנסים והרכבים החונים — במערכות הרגילות של העיר (עצים עם רמות פירוט, פנסים שמאירים את הכביש, תנועה)
  const pl = palmPlan();
  if (world.props) {
    if (Array.isArray(world.props.trees)) for (const t of pl.trees) { const q = W1(t); world.props.trees.push([q[0], q[1], 'palm']); }
    if (Array.isArray(world.props.lamps)) for (const t of pl.lamps) { const q = W1(t); world.props.lamps.push([q[0], q[1], Math.round(palmHeading(t[2], t[3]) * 1000) / 1000]); }
  }
  if (world.spawns && Array.isArray(world.spawns.parked)) {
    const put = (t, h, x) => { const q = W1([t.s, t.l]); world.spawns.parked.push({ x: q[0], z: q[1], heading: Math.round(h * 1000) / 1000, ...x }); };
    for (const t of pl.parked) if (t.place) put(t, t.h, t.type ? { type: t.type, place: true } : null); // פנס המפרץ והמלון
    for (const c of villaCars()) put(c, palmHeading(c.f[0], c.f[1]), { type: c.type, villa: c.lot, k: c.k }); // ליד הבתים — לפי הערך של הבית (villa_cars.js)
  }
  world.palm = { roads, hub: hub.id, base: B.id };
  return world;
}

// ---------- התוכנית: מגרשים, מזחים, פנסים, דקלים, חניות (משותף לציור, להתנגשות, למפה ולעבודות) ----------
const rnd = (n) => { let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const distSL = (s, l) => { const p = palmXZ(s, l); return palmDist(p[0], p[1]); };
function polyDistSL(s, l, pts) { let d = Infinity; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], x = b[0] - a[0], y = b[1] - a[1], L = x * x + y * y || 1e-9; let t = ((s - a[0]) * x + (l - a[1]) * y) / L; t = t < 0 ? 0 : t > 1 ? 1 : t; d = Math.min(d, Math.hypot(s - a[0] - x * t, l - a[1] - y * t)); } return d; }
// הדקלים, הפנסים והרכבים החונים של המקומות: פנס המפרץ, המלון והמרינה (city/island/light.js, resort.js)
function palmPlaces(trees, lamps, parked) {
  // פנס המפרץ: u — מהמגדל אל הכביש, v — החוצה (כמו LF ב-light.js)
  const a = PALM.RA * DEG, t = [-Math.sin(a), Math.cos(a)], r = [Math.cos(a), Math.sin(a)], o = [DISC[0][0] + 5 * t[0], DISC[0][1] + 5 * t[1]];
  const L = (u, v) => [o[0] - t[0] * u + r[0] * v, o[1] - t[1] * u + r[1] * v], dir = (u, v) => [-t[0] * u + r[0] * v, -t[1] * u + r[1] * v];
  for (const [u, v] of [[13.5, 12.5], [21, 8.5], [-5, 19.5], [9, 21.5], [-3, -19], [21.5, -11.5]]) trees.push(L(u, v));
  for (const [u, v] of [[12.5, 9.5], [12.5, -9], [-11, 11], [-11, -11]]) { const n = Math.hypot(u, v), d = dir(-u / n, -v / n); lamps.push([...L(u, v), ...d]); }
  for (const u of [11.7, 17.7]) { const q = L(u, -16.4), d = dir(0, 1); parked.push({ s: q[0], l: q[1], h: palmHeading(d[0], d[1]), place: true }); }
  // המלון: שדרת דקלים בצדי הרחבה, ליד הבריכה ובטיילת שמאחור
  const hs = DISC[2][0];
  for (const sd of [1, -1]) { for (const [u, v] of [[0.6, 14.2], [-2.4, 32.2], [10, 13.5], [-28, 14.2]]) trees.push([hs + u, v * sd]); for (const [u, v] of [[2.2, 10.5], [1.9, 32.6], [14.5, 8.2]]) lamps.push([hs + u, v * sd, 0.6, -0.8 * sd]); }
  // רכבי יוקרה לפני האגפים, בין הגדר החיה למדרכה, פונים אל הרחבה (r6-luxury)
  for (const [v, type] of HOTEL_CARS) { const sd = Math.sign(v); parked.push({ s: hs - 2.25, l: v, h: palmHeading(0, -sd), type, place: true }); }
  for (const [u, v] of [[-26, 43], [-34, -20], [-30, -27]]) trees.push([hs + u, v]);
  for (const k of [0, 1, 2]) trees.push([PALM.base + 1.6 * Math.cos(k * 2.09 + 0.5), 1.6 * Math.sin(k * 2.09 + 0.5)]); // הכיכר שלפני השער
  // המרינה: דקלים ופנסים לאורך הרציף
  for (const u of [-44, -21, -7, 13.5, 29.5, 46]) trees.push([-237 + u, 26.2]);
  for (const u of [-41, -16, 5, 20, 41]) lamps.push([-237 + u, 24.8, 0, 1]);
}
export const DOCK_CUT = { 21: 6, 53: 3, 62: 11, 89: 4, 97: 8, 98: 5, 107: 5, 117: 6, 118: 6, 135: 7, 144: 4, 145: 8, 168: 3 };
let PLAN = null;
/** הכול במקומי [s, l]; dir — וקטור יחידה מקומי. מגרש: { id, fr, s, l, dir (מהכביש לים), w, d, type, tip } */
export function palmPlan() {
  if (PLAN) return PLAN;
  const roads = FRONDS.map((fr) => frondRoad(fr));
  const lots = [], docks = [], lamps = [], trees = [], parked = [];
  const PITCH = 19, OFF = 11.2;
  FRONDS.forEach((fr, k) => {
    const pts = resample(roads[k], 1);
    const n = pts.length;
    const T = (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    for (const sd of [1, -1]) {
      for (let i = n - 9; i > 20; i -= PITCH) {
        const p = pts[i], t = T(i), dir = [-t[1] * sd, t[0] * sd];
        const s = p[0] + dir[0] * OFF, l = p[1] + dir[1] * OFF;
        if (Math.abs(l) < PALM.trunk.w + 9 && s < PALM.trunk.s1 + 40) continue;
        // לא על כביש של ענף אחר, ולא על מגרש אחר
        if (roads.some((q, j) => j !== k && polyDistSL(s, l, q) < 13.5)) continue;
        if (lots.some((o) => Math.hypot(o.s - s, o.l - l) < 15.5)) continue;
        if (Math.abs(l) < PALM.neck.w + 12) continue;
        const id = lots.length;
        lots.push({ id, fr: k, s, l, dir, w: 12.5, d: 8, type: Math.floor(rnd(id * 7 + 3) * 6), tip: false });
        // מזח: מקו המים החוצה — רק אם יש מים פתוחים
        const e0 = [s + dir[0] * 9.5, l + dir[1] * 9.5], e1 = [s + dir[0] * 25, l + dir[1] * 25];
        if (distSL(e1[0], e1[1]) < -7 && distSL(e0[0], e0[1]) < 3.5 && rnd(id * 11 + 5) < 0.72) docks.push({ lot: id, a: e0, b: e1, dir, boat: rnd(id * 13 + 1) < 0.62 ? 1 + Math.floor(rnd(id * 17 + 2) * 3) : 0 });
      }
      // דקלים בין המגרשים, ופנסים
      for (let i = n - 18; i > 26; i -= PITCH) {
        const p = pts[i], t = T(i), dir = [-t[1] * sd, t[0] * sd];
        const a = [p[0] + dir[0] * 6.6, p[1] + dir[1] * 6.6], b = [p[0] + dir[0] * 16.4, p[1] + dir[1] * 16.4];
        if (!roads.some((q, j) => j !== k && polyDistSL(a[0], a[1], q) < 7) && Math.abs(a[1]) > PALM.trunk.w - 6) trees.push(a);
        if (!roads.some((q, j) => j !== k && polyDistSL(b[0], b[1], q) < 9) && distSL(b[0], b[1]) > 4 && Math.abs(b[1]) > PALM.trunk.w) trees.push(b);
      }
    }
    for (let i = n - 14, m = 0; i > 24; i -= 34, m++) {
      const sd = m % 2 ? 1 : -1, p = pts[i], t = T(i), dir = [-t[1] * sd, t[0] * sd];
      lamps.push([p[0] + dir[0] * 4.6, p[1] + dir[1] * 4.6, -dir[0], -dir[1]]);
    }
    // קצה הענף: וילה גדולה שפונה לים
    const p = fr.pts[fr.pts.length - 1], t = T(n - 1), id = lots.length;
    lots.push({ id, fr: k, s: p[0] + t[0] * 4.5, l: p[1] + t[1] * 4.5, dir: t, w: 17, d: 11, type: 6, tip: true });
    docks.push({ lot: id, a: [p[0] + t[0] * 19, p[1] + t[1] * 19], b: [p[0] + t[0] * 38, p[1] + t[1] * 38], dir: t, boat: 3 });
  });
  // הגזע: שדרת דקלים כפולה ופנסים
  for (let s = PALM.base + 30, k = 0; s < PALM.neck.s1 - 24; s += 13, k++) {
    if (FR.some(([, s0]) => Math.abs(s - s0) < 17)) continue;
    for (const sd of [1, -1]) if (distSL(s, 13.6 * sd) > 1) { if (k % 3 === 1) lamps.push([s, 11.2 * sd, 0, -sd]); else trees.push([s, 13.4 * sd]); }
  }
  // הטבעת: דקלים משני הצדדים, פנסים
  for (let a = -PALM.RA + 9, k = 0; a < PALM.RA - 9; a += 2.6, k++) {
    if (Math.abs(a) < 9) continue;
    const c = Math.cos(a * DEG), q = Math.sin(a * DEG);
    if (k % 3 === 2) { const sd = (k / 3) % 2 < 1 ? 1 : -1, r = PALM.R + 6.9 * sd; lamps.push([r * c, r * q, -c * sd, -q * sd]); } else for (const o of [k % 2 ? 11 : 9.6, k % 2 ? -11 : -9.6]) trees.push([(PALM.R + o) * c, (PALM.R + o) * q]);
  }
  // r7-villas: מזחים ששתי הגדות שלהם כמעט נפגשו סגרו "כיס" שאי אפשר לשוט ממנו — מקוצרים (מטרים). נמצא ב-tools/bake_villa_boats.mjs --search
  for (const d of docks) { const c = DOCK_CUT[d.lot]; if (c) d.b = [d.b[0] - d.dir[0] * c, d.b[1] - d.dir[1] * c]; }
  palmPlaces(trees, lamps, parked);
  // ליד הצומת של המלון ובקצות הטבעת — בלי קטעים חשוכים
  for (const a of [5.5, PALM.RA - 7]) for (const sg of [1, -1]) { const c = Math.cos(a * DEG), q = Math.sin(a * DEG) * sg, r = PALM.R - 6.9; if (!lamps.some((t) => Math.hypot(t[0] - r * c, t[1] - r * q) < 16)) lamps.push([r * c, r * q, c, q]); }
  // הרחבה המערבית: שדרת דקלים משני צדי מסלול הנחיתה, ומסביב למרפסת התצפית (city/island/west.js)
  {
    const fx = Math.sin(PALM_RAMP.heading), fz = -Math.cos(PALM_RAMP.heading), W = (u, l) => palmSL(PALM_RAMP.x + fx * u - fz * l, PALM_RAMP.z + fz * u + fx * l);
    for (let u = 12; u < 66; u += 12) for (const sd of [-1, 1]) { const q = W(u, sd * 9.6); if (distSL(q[0], q[1]) > 4) trees.push(q); }
    for (const a of [-2.1, -1.2, -0.4, 0.4, 1.2, 2.1]) { const q = W(78 + Math.cos(a) * 16.5, Math.sin(a) * 16.5); if (distSL(q[0], q[1]) > 3) trees.push(q); }
    for (const [u, l] of [[18, 8.6], [34, -8.6], [50, 8.6], [64, -8.6]]) { const q = W(u, l), p = W(u, 0), d = Math.hypot(p[0] - q[0], p[1] - q[1]); lamps.push([q[0], q[1], (p[0] - q[0]) / d, (p[1] - q[1]) / d]); }
  }
  PLAN = { lots, docks, lamps, trees, parked, roads };
  return PLAN;
}
