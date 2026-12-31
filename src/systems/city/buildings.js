// הבניינים: שחול לפי המצולע והגובה, בסגנון לפי הרובע (תנ"ך העיצוב, סעיף 15): אבן וגגות רעפים בעתיקה, זכוכית במרכז,
// לבן "באוהאוס" במרינה, בתים עם רעפים בפרברים, וילות לבנות בגבעות, פח ומכולות בנמל.
// החלונות — בשיידר (materials.js). פרטים קרובים (מרפסות, דודי שמש, מזגנים, סוככים) — בשכבת "detail" שנבנית לפי מרחק.
// סבב 4 (מהירות): כל בניין נבנה פעמיים — מלא בשכבה 'bld', ומפושט בשכבה 'bldFar' (לאריחים רחוקים, index.js):
// אותם קירות ואותו שיידר (אותם חלונות ביום ובלילה), בלי מה שקטן מפיקסל מרחוק — היסודות נמתחים לתוך הקיר,
// המעקה על הגג (שלוש פאות לכל צלע) הופך לפס אחד והגג עולה לגובה הקופינג. (תחתית המרזב נשארת — היא סוגרת את הגג
// במפת הצל: הרשת המפושטת משמשת גם כמטילת הצל הקרובה ב-low.)
import { Geo, col, mixCol, hash1, rngOf } from './geo.js';
import { K } from './materials.js';
import { LAMP_SODIUM } from './lamps.js';
import { brandFor, brandMeta } from './brands.js';
import { typeOfBrand, T as SHOP_T } from './street/types.js'; // (r4-gfx-streets) סוג החזית לפי מה שהחנות מוכרת
import { drain } from '../../shared/slice.js';
import { hypot2, hypot3 } from '../../shared/hypot.js';

// לוח הצבעים (15.1)
const PAL = {
  white: ['#F4F1EA', '#EFE6D2', '#F2EEE6', '#E9E4DA'],
  sand: ['#E0C9A2', '#D6BF94', '#DEC6A0', '#CFB689'],
  // אבן העיר העתיקה — חמה יותר (r3-buildings-gfx: בצילומים יצאה אפורה־ירקרקה)
  stone: ['#D9BC8A', '#E2C898', '#D0B07C', '#DCC08E', '#CCA870'],
  cream: ['#EFE6D2', '#F4F1EA', '#E8DCC2', '#E6D3B3', '#F1E4C9'],
  ochre: ['#C98E4B', '#D8A866', '#E0B987'],
  terracotta: ['#B5523B', '#C0643F', '#9E4430', '#B85A40'],
  greyRoof: ['#6E6A66', '#7D756C', '#5E5A57'],
  brownRoof: ['#7A4A35', '#6B4232', '#8A5A40'],
  sandRoof: ['#C9835A', '#C27A4E', '#CF9468'],
  // זכוכית: כחול ברור (התכנון, סעיף 6: "זכוכית כחולה במרכז"), ולצדו טורקיז, כסף וברונזה — לא כל המגדלים באותו גוון
  glass: ['#3C78B8', '#346CA8', '#4A86C2', '#2F64A0', '#4B80AE', '#3A70A6'],
  glassTeal: ['#2E7A88', '#3D8C96', '#2F6F7E', '#4A9098'],
  glassSilver: ['#8A9CAC', '#7E92A4', '#97A8B6'],
  glassBronze: ['#7A6A58', '#6E604F', '#85735E'],
  concrete: ['#CFCBC4', '#C9C3B8', '#D8D3CA', '#BDB8B0'],
  metal: ['#A9B1B7', '#8E9BA3', '#C2C6C4', '#7F8C8D', '#B9B19F', '#6F8FA6'],
  hall: ['#5F86A8', '#B9BDBE', '#8FA39A', '#D8D3C8', '#A66A4E', '#7E8C96'],
  fisher: ['#F4F1EA', '#F4F1EA', '#EFE6D2', '#E9F1F4', '#F2E7C9'],
  farm: ['#8E3B2A', '#A0522D', '#7B4A2A', '#E6D3B3'],
  // טיח ים־תיכוני (סבב הפרברים): גוונים חיוורים — "כל רובע 2–4 סגנונות", לא קרקס
  peach: ['#EBCDB6', '#E6C3A7', '#EFD5C0'],
  paleYellow: ['#EEDFB2', '#F1E5BF', '#E8D7A2'],
  ochreLight: ['#E0BE8C', '#DAB27C', '#E6C99D'],
  blueGrey: ['#DCE4E2', '#D0DCDC', '#E3E8E3', '#C9D7D8'],
  jerusalem: ['#DFC797', '#D8BE8A', '#E6D0A2', '#DCC28C'],
  // r4-gfx-buildings: לבנים, וטיח בגוונים עמוקים יותר — שכנים לא באותו לבן־קרם
  brick: ['#AE5A42', '#B96A4A', '#A04E3A', '#C07E58'],
  brickSand: ['#D2A872', '#C99A66', '#D9B586'],
  clay: ['#C98F6B', '#BE8260', '#D2A27A', '#C4785A'],
  sage: ['#A9B08F', '#B5BA9E', '#9CA585'],
  dusty: ['#93A7B2', '#A5B5BC', '#8799A6'],
  greyWarm: ['#B9B1A5', '#A9A196', '#C6BEB2'],
};
// פלטות לפי רובע/סגנון: [שם פלטה, משקל]
const DPAL = {
  'suburbs|house': [['cream', 2.4], ['peach', 1.5], ['paleYellow', 1.5], ['white', 2.2], ['sand', 1.2], ['brick', 0.9], ['brickSand', 0.7], ['clay', 1.1], ['sage', 0.7], ['dusty', 0.7], ['jerusalem', 0.8]],
  'suburbs|apartment': [['cream', 2.4], ['sand', 1.6], ['jerusalem', 1.8], ['peach', 1.4], ['white', 1.8], ['blueGrey', 0.8], ['ochreLight', 0.8], ['paleYellow', 0.6], ['brick', 1], ['brickSand', 0.8], ['greyWarm', 0.6], ['clay', 1]],
  'hills|villa': [['white', 4], ['jerusalem', 3], ['sand', 1.5], ['cream', 1.5]],
  'island|fisher': [['white', 4.5], ['blueGrey', 3], ['paleYellow', 1.4], ['peach', 1.1]],
  'marina|white': [['white', 5], ['cream', 2], ['blueGrey', 1.2], ['sand', 1], ['clay', 0.4], ['dusty', 0.5]],
  'oldtown|stone': [['stone', 6], ['jerusalem', 3], ['ochreLight', 0.7]],
  'oldtown|house': [['jerusalem', 1], ['ochreLight', 1]],
  'port_airport|house': [['cream', 1], ['sand', 1]],
  'downtown|tower': [['glass', 4.4], ['glassTeal', 1.6], ['glassSilver', 1.8], ['glassBronze', 1]],
  'downtown|glass': [['glass', 4], ['glassTeal', 1.6], ['glassSilver', 1.3], ['glassBronze', 1]],
  'downtown|office': [['concrete', 2.2], ['sand', 1.3], ['white', 1.2], ['jerusalem', 1.4], ['brick', 1.2], ['greyWarm', 1.2], ['brickSand', 0.7]],
};
function pickPal(list, r) {
  let tot = 0;
  for (const e of list) tot += e[1];
  let x = r * tot;
  for (const e of list) { x -= e[1]; if (x <= 0) return e[0]; }
  return list[list.length - 1][0];
}
const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];

// סגנון → פרמטרים: kind (שיידר), bay (רוחב מפרץ), flH (גובה קומה), roof, palette
const STYLE = {
  tower: { kind: K.CURTAIN, bay: 1.6, flH: 3.7, roof: 'flat', pal: 'glass', ex: 0, crown: true },
  glass: { kind: K.CURTAIN, bay: 1.5, flH: 3.6, roof: 'flat', pal: 'glass', ex: 1 },
  office: { kind: K.RIBBON, bay: 3.0, flH: 3.6, roof: 'flat', pal: 'concrete' },
  stone: { kind: K.PUNCHED, bay: 2.6, flH: 3.2, roof: 'mix', pal: 'stone', ex: 1.32, rough: true },
  white: { kind: K.PUNCHED, bay: 3.0, flH: 3.1, roof: 'flat', pal: 'white', ex: 2.55, bands: true },
  house: { kind: K.PUNCHED, bay: 2.8, flH: 3.0, roof: 'hip', pal: 'cream', ex: 2.45 },
  apartment: { kind: K.PUNCHED, bay: 3.0, flH: 3.0, roof: 'flat', pal: 'cream', ex: 2.5, balconies: true },
  villa: { kind: K.VILLA, bay: 3.6, flH: 3.4, roof: 'villa', pal: 'white', ex: 0 },
  warehouse: { kind: K.INDUS, bay: 1, flH: 4, roof: 'low', pal: 'metal', ex: 1 },
  hall: { kind: K.INDUS, bay: 1, flH: 5, roof: 'low', pal: 'hall', ex: 0 },
  fisher: { kind: K.PUNCHED, bay: 2.6, flH: 2.9, roof: 'flat', pal: 'fisher', ex: 1.4 },
  farm: { kind: K.PUNCHED, bay: 3.2, flH: 3.2, roof: 'hip', pal: 'farm', ex: 0.35 },
  hangar: { kind: K.METAL, bay: 0.7, flH: 6, roof: 'arch', pal: 'metal', ex: 0 },
  shed: { kind: K.METAL, bay: 0.6, flH: 3, roof: 'low', pal: 'metal', ex: 0 },
};
// בנייני ציון מטופלים ב-landmarks.js
export const LANDMARK_STYLES = new Set(['garage', 'showroom', 'radio', 'civic', 'hospital', 'firehouse', 'mall', 'marina', 'terminal',
  'control_tower', 'stadium', 'lighthouse', 'gas', 'containers',
  'skytower', 'skylobby', 'souk', 'twin', 'dome', 'wheel', 'synagogue', 'dealer', 'shul', 'aquarium']); // מגדל הרקיע, ביתן המבקרים, מבני השוק סביב האגם, התאומים, כיפת המוזיאון והגלגל — skytower/

export function ringArea(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }
  return a / 2;
}
// כיוון אחיד (שטח חיובי לפי הנוסחה) — כך הקירות פונים החוצה
export function normRing(poly) {
  const p = poly.map((q) => [q[0], q[1]]);
  return ringArea(p) < 0 ? p.reverse() : p;
}

// קיר אחד מ-a ל-b (טבעת בכיוון חיובי → הנורמל החוצה), y0..y1, עם קואורדינטות חזית
export function wall(g, a, b, y0, y1, v0, v1, bays, colr, par, u0 = 0) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L = hypot2(dx, dz) || 1;
  g.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [dz / L, 0, -dx / L], colr,
    [u0 + bays, v0], [u0, v0], [u0, v1], [u0 + bays, v1], par);
}
// מצולע אופקי (קמור או כמעט) כמניפה — פונה למעלה
export function flatPoly(g, ring, y, colr, par) {
  if (ring.length > 8 && concave(ring)) {
    const [mx, mz] = centroid(ring);
    for (let i = 0; i < ring.length; i++) {
      const b = ring[i], c = ring[(i + 1) % ring.length];
      g.tri([mx, y, mz], [c[0], y, c[1]], [b[0], y, b[1]], [0, 1, 0], colr, [mx, mz], [c[0], c[1]], [b[0], b[1]], par);
    }
    return;
  }
  for (let i = 1; i + 1 < ring.length; i++) {
    const a = ring[0], b = ring[i], c = ring[i + 1];
    // טבעת חיובית: (a, c, b) פונה למעלה
    g.tri([a[0], y, a[1]], [c[0], y, c[1]], [b[0], y, b[1]], [0, 1, 0], colr, [a[0], a[1]], [c[0], c[1]], [b[0], b[1]], par);
  }
}
function concave(ring) {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], c = ring[(i + 2) % n];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < -1e-3) return true;
  }
  return false;
}
// הזזת הטבעת החוצה/פנימה (d>0 החוצה) — לכל פינה, חיתוך הקווים המוזזים
export function offsetRing(ring, d) {
  const n = ring.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = ring[(i - 1 + n) % n], c = ring[i], q = ring[(i + 1) % n];
    const e1x = c[0] - p[0], e1z = c[1] - p[1], l1 = hypot2(e1x, e1z) || 1;
    const e2x = q[0] - c[0], e2z = q[1] - c[1], l2 = hypot2(e2x, e2z) || 1;
    const n1x = e1z / l1, n1z = -e1x / l1, n2x = e2z / l2, n2z = -e2x / l2;
    let mx = n1x + n2x, mz = n1z + n2z; const ml = hypot2(mx, mz) || 1; mx /= ml; mz /= ml;
    const cosHalf = Math.max(0.35, mx * n1x + mz * n1z);
    out.push([c[0] + (mx * d) / cosHalf, c[1] + (mz * d) / cosHalf]);
  }
  return out;
}
// פאה משופעת עם קואורדינטות רעפים (u לאורך המרזב, v במעלה השיפוע)
function slopeFace(g, pts, eaveA, eaveB, colr, par) {
  const ex = eaveB[0] - eaveA[0], ez = eaveB[2] - eaveA[2];
  const el = Math.hypot(ex, ez) || 1;
  const ux = ex / el, uz = ez / el;
  const fac = pts.map((p) => {
    const rx = p[0] - eaveA[0], rz = p[2] - eaveA[2];
    const u = rx * ux + rz * uz;
    const hz = Math.hypot(rx - u * ux, rz - u * uz);
    const v = Math.hypot(hz, p[1] - eaveA[1]);
    return [u, v];
  });
  const tri = (i, j, k) => {
    const a = pts[i], b = pts[j], c = pts[k];
    const ux1 = b[0] - a[0], uy1 = b[1] - a[1], uz1 = b[2] - a[2];
    const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy1 * wz - uz1 * wy, ny = uz1 * wx - ux1 * wz, nz = ux1 * wy - uy1 * wx;
    if (ny < 0) { g.tri(a, c, b, nrm(-nx, -ny, -nz), colr, fac[i], fac[k], fac[j], par); return; }
    g.tri(a, b, c, nrm(nx, ny, nz), colr, fac[i], fac[j], fac[k], par);
  };
  tri(0, 1, 2);
  if (pts.length === 4) tri(0, 2, 3);
}
const nrm = (x, y, z) => { const l = hypot3(x, y, z) || 1; return [x / l, y / l, z / l]; };

// גג ארבע־שיפועים על מרובע (טבעת חיובית): מחזיר את גובה הרכס
function hipRoof(g, ring, y, rh, colr, par, over = 0.45, far = false) {
  const R = offsetRing(ring, over);
  const [P0, P1, P2, P3] = R;
  const d = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  let A = P0, B = P1, C = P2, D = P3; // AB ו-CD — הצלעות הארוכות
  if (d(P0, P1) + d(P2, P3) < d(P1, P2) + d(P3, P0)) { A = P1; B = P2; C = P3; D = P0; }
  const M1 = [(B[0] + C[0]) / 2, (B[1] + C[1]) / 2], M2 = [(D[0] + A[0]) / 2, (D[1] + A[1]) / 2];
  const longL = d(M1, M2), shortW = (d(B, C) + d(D, A)) / 2;
  let inset = Math.min(shortW / 2, longL / 2 - 0.01);
  const ux = (M2[0] - M1[0]) / (longL || 1), uz = (M2[1] - M1[1]) / (longL || 1);
  const R1 = [M1[0] + ux * inset, y + rh, M1[1] + uz * inset], R2 = [M2[0] - ux * inset, y + rh, M2[1] - uz * inset];
  const a = [A[0], y, A[1]], b = [B[0], y, B[1]], c = [C[0], y, C[1]], dd = [D[0], y, D[1]];
  slopeFace(g, [a, b, R1, R2], a, b, colr, par);
  slopeFace(g, [c, dd, R2, R1], c, dd, colr, par);
  slopeFace(g, [b, c, R1], b, c, colr, par);
  slopeFace(g, [dd, a, R2], dd, a, colr, par);
  // תחתית הבליטה (מרזב) — כהה; מרחוק (bldFar) לא נראית — חוסכים 8 משולשים לגג
  if (far) return rh;
  const under = mixCol(colr, [0.2, 0.18, 0.16], 0.6);
  for (let i = 0; i < 4; i++) {
    const p = R[i], q = R[(i + 1) % 4], pi = ring[i], qi = ring[(i + 1) % 4];
    g.quadAuto([p[0], y, p[1]], [q[0], y, q[1]], [qi[0], y - 0.02, qi[1]], [pi[0], y - 0.02, pi[1]], under, [K.PLAIN, 0, 3, 0]);
  }
  return rh;
}

// מעקה גג (parapet) סביב גג שטוח
export function parapet(g, ring, y, hgt, colr, capCol) {
  const inner = offsetRing(ring, -0.28);
  const par = [K.PLAIN, 0, 3, 0];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], ia = inner[i], ib = inner[(i + 1) % ring.length];
    wall(g, a, b, y, y + hgt, 0, hgt, 1, colr, par);
    wall(g, ib, ia, y, y + hgt, 0, hgt, 1, mixCol(colr, [0.5, 0.5, 0.5], 0.25), par);
    g.quad([a[0], y + hgt, a[1]], [ia[0], y + hgt, ia[1]], [ib[0], y + hgt, ib[1]], [b[0], y + hgt, b[1]], [0, 1, 0], capCol,
      [0, 0], [0, 0], [0, 0], [0, 0], par);
  }
}

// מעקה גג מרחוק (סבב 4): פס קיר אחד לכל צלע, והגג — בגובה הקופינג (2 משולשים לצלע במקום 6)
function parapetFar(g, ring, y, hgt, colr, roofCol, seed) {
  const par = [K.PLAIN, 0, 3, 0];
  for (let i = 0; i < ring.length; i++) wall(g, ring[i], ring[(i + 1) % ring.length], y, y + hgt, 0, hgt, 1, colr, par);
  flatPoly(g, ring, y + hgt, roofCol, [K.ROOF, seed, 3, 0]);
}

// (r4-gfx-streets) צבע חזית החנות: הצבע העמוק של המותג (לא שחור — מוגבל מלמטה), אחרת אפור-חם מהקיר
function storeCol(brand, base) {
  const m = brand ? brandMeta(brand) : null;
  if (!m || !m.colors || !m.colors.deep) return mixCol(base, [0.09, 0.09, 0.095], 0.75);
  const c = col(m.colors.deep), k = Math.max(c[0], c[1], c[2]), f = k < 0.10 ? 0.10 / Math.max(k, 0.004) : 1;
  return mixCol([Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)], [0.16, 0.15, 0.14], f > 4 ? 0.35 : 0.12);
}
// רוחב המפרץ של חזית חנות, מקודד בשבר של הזרע (street/shader.js)
const bayW = (L) => Math.min(0.49, L / Math.max(1, Math.round(L / 4.5)) / 16);
const edgeLen = (a, b) => hypot2(b[0] - a[0], b[1] - a[1]);

/**
 * בונה את כל הבניינים הרגילים.
 * env: { H(x,z), geo(x,z,layer) → Geo, detail(x,z,fn), roadDist(x,z) → {dist, x, z}|null, addCollider(box, tris), addSign(sign) }
 */
// (r8-map) איך כל בניין נראה מלמעלה — הגושים (טבעת וגובה מעל הקרקע), סוג הגג והצבעים כפי שנבנו: המפה הצבעונית
// (ui/map/painter.js) מציירת מזה, כדי שהגג במפה יהיה הגג שרואים ברחוב. ui לוקח פעם אחת (city.roofLooks), והזיכרון משתחרר.
let LOOKS = new Map();
export function takeLooks() { const m = LOOKS; LOOKS = new Map(); return m; }
const toHex = (c) => '#' + c.map((v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))).toString(16).padStart(2, '0')).join('');
const look = (id, wall, roof, kind, mass) => LOOKS.set(id, { wall: toHex(wall), roof: toHex(roof), kind, m: mass });
const LOBBY = { tower: 'bank', glass: 'office', office: 'office', apartment: 'stairs', white: 'stairs' };
export function buildBuildings(world, env) { return drain(buildBuildingsSteps(world, env)); }
// (r4-load) כמחולל — yield אחרי כל בניין (shared/slice.js)
export function* buildBuildingsSteps(world, env) {
  const out = [];
  for (const b of world.buildings || []) {
    if (!b.poly || b.poly.length < 3) continue;
    if (LANDMARK_STYLES.has(b.style) && b.style !== 'containers') continue; // landmarks.js
    if (b.style === 'containers') continue;
    try {
      const info = buildOne(b, env); out.push(info);
      // הכניסות של מגדלים, משרדים ובנייני דירות: יש להן פנים (rooms/lobby.place.js)
      const E = info && LOBBY[b.style] && entrancePose(info); if (E) (env.doorways || (env.doorways = [])).push({ bid: b.id, style: b.style, kind: LOBBY[b.style], shop: !!(b.use === 'mixed' || b.use === 'commercial' || b.use === 'hotel'), x: E.px, z: E.pz, y: info.y0, nx: E.nx, nz: E.nz, w: E.w, h: E.dh, deep: info.A && info.A.pilotis ? 1.5 : 0 });
    } catch (e) { /* בניין פגום — מדלגים */ }
    yield;
  }
  return out;
}

// ---------- גרסה 2 (r3-buildings-gfx): גיוון בתוך כל רובע ----------
// לכל בניין "טיפוס" יציב (hash של המזהה): צורת הגוש — רגיל / קומה עליונה בנסיגה עם מרפסת גג / קומת עמודים (פילוטיס) /
// חדר מדרגות בולט בחזית / קומות מדורגות (משרדים); סוג הגג — ארבעה שיפועים / גמלון / שטוח עם חדר יציאה לגג; חיפוי אבן
// בקומת הקרקע; גובה קומה ורוחב מפרץ (±); סוג החלונות (תריסים צדדיים / תריס גלילה, ורוחב); וצבע. כך באותו רובע לא חוזר
// אותו בית. בפרטים הקרובים: כניסה עם דלת, גגון, מדרגה ומנורה (נדלקת בלילה), פרגולה, ארובה.
const ROLL = (id, k) => hash1(id * 101 + k * 37 + 7);

function pickArch(b, n, totalH, flH, store) {
  const r1 = ROLL(b.id, 1), r2 = ROLL(b.id, 2), r3 = ROLL(b.id, 3);
  const floors = Math.max(1, Math.floor(totalH / flH));
  const quad = n === 4;
  const A = { cut: 0, inset: 0, upFloors: 1, pilotis: false, stair: false, clad: false, roofRoom: false, gable: false, flat: false, lobby: false };
  switch (b.style) {
    case 'house':
      if (r1 < 0.26) A.gable = quad;                                         // גג גמלון
      else if (r1 < 0.46) { A.flat = true; A.roofRoom = true; }              // קובייה מודרנית: גג שטוח, חדר יציאה ופרגולה
      else if (r1 < 0.66 && floors >= 2 && quad) { A.cut = 0.32 + 0.16 * r2; A.flat = r2 < 0.75; }   // קומה שנייה קטנה ומרפסת גג
      A.porch = floors < 2 && r2 > 0.45;   // מרפסת כניסה מקורה (בית בן קומה)
      A.clad = r3 < 0.24;
      break;
    case 'apartment':
      if (store) { if (r1 < 0.5 && floors >= 4) { A.cut = 0.3 + 0.14 * r2; A.upFloors = r3 < 0.4 ? 2 : 1; } }
      else if (r1 < 0.26 && floors >= 4) A.pilotis = true;
      else if (r1 < 0.5 && floors >= 4) { A.cut = 0.3 + 0.14 * r2; A.upFloors = r3 < 0.4 ? 2 : 1; }
      else if (r1 < 0.78) A.stair = true;
      A.balc = floors >= 3 && !A.stair ? (ROLL(b.id, 9) < 0.78 ? 'stack' : '') : floors >= 3 && ROLL(b.id, 9) < 0.6 ? 'side' : '';
      A.tileRoof = quad && floors <= 5 && ROLL(b.id, 4) < 0.18;   // שיכון נמוך עם גג רעפים
      A.clad = !A.pilotis && r3 < 0.36;
      A.roofRoom = true;
      break;
    case 'white':
      if (!store && r1 < 0.3 && floors >= 3) A.pilotis = true;
      else if (r1 < 0.62 && floors >= 3) A.cut = 0.2 + 0.14 * r2;
      A.roofRoom = r3 < 0.5;
      A.balc = floors >= 3 ? (ROLL(b.id, 9) < 0.5 ? 'full' : ROLL(b.id, 9) < 0.85 ? 'stack' : '') : '';
      break;
    case 'stone':
      if (r1 < 0.3 && floors >= 3) A.cut = 0.24 + 0.16 * r2;
      A.gable = quad && r2 < 0.32;
      A.clad = r3 < 0.3;   // קומת קרקע באבן כהה יותר
      break;
    case 'villa':
      if (r1 < 0.45 && quad && floors >= 2) A.cut = 0.3 + 0.2 * r2;
      break;
    case 'fisher':
      if (r1 < 0.32) A.gable = quad;
      else if (r1 < 0.52 && floors >= 2 && quad) A.cut = 0.34 + 0.16 * r2;
      break;
    case 'glass': case 'office':
      // r4: מדורג / שני גושים בגבהים שונים / פינות מגרעת / פינות קטומות / גג משופע / תיבה — צללית שונה לכל בניין
      if (floors >= 6 && r1 < 0.22) { A.inset = 2 + 2.2 * r2; A.upFloors = Math.max(2, Math.round(floors * (0.18 + 0.3 * r3))); }
      else if (floors >= 6 && r1 < 0.46 && quad) { A.cut = 0.32 + 0.24 * r2; A.upFloors = Math.max(2, Math.round(floors * (0.22 + 0.34 * r3))); }
      else if (r1 < 0.60 && quad) A.corner = 'notch';
      else if (r1 < 0.76 && quad) A.corner = 'cham';
      A.slant = quad && !A.corner && b.style === 'glass' && ROLL(b.id, 8) < 0.26;
      A.lobby = r3 < 0.7 && !store;
      break;
  }
  return A;
}

// מרובע: הצלע s (s→s+1) זזה פנימה ב-frac מהעומק (לכיוון הצלע שמולה) — הקומה העליונה בנסיגה
function cutRing(ring, s, frac) {
  const o = ring.map((p) => [p[0], p[1]]);
  const a = s, b = (s + 1) % 4, c = (s + 2) % 4, d = (s + 3) % 4;
  o[a] = [ring[a][0] + (ring[d][0] - ring[a][0]) * frac, ring[a][1] + (ring[d][1] - ring[a][1]) * frac];
  o[b] = [ring[b][0] + (ring[c][0] - ring[b][0]) * frac, ring[b][1] + (ring[c][1] - ring[b][1]) * frac];
  return o;
}
// מעקה לאורך קטע (מרפסת גג): קיר טיח מלא או זכוכית עם מאחז; מוזז פנימה מהקצה
function railSeg(g, a, c, y, colr, glass, seed) {
  const L = edgeLen(a, c);
  if (L < 0.5) return;
  const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
  const mx = (a[0] + c[0]) / 2 - uz * 0.1, mz = (a[1] + c[1]) / 2 + ux * 0.1;
  const ang = Math.atan2(uz, ux);
  void mx; void mz; void ang;
  // משטחים בודדים (פנים המעקה ומעליו — 4 משולשים במקום 10–18)
  const a2 = [a[0] - uz * 0.02, a[1] + ux * 0.02], c2 = [c[0] - uz * 0.02, c[1] + ux * 0.02];
  if (glass) {
    wall(g, a2, c2, y, y + 1.0, 0, 1.0, Math.max(1, Math.round(L / 1.4)), col('#5d6b73'), [K.GLASS, seed, 3, 0]);
    wall(g, c2, a2, y, y + 1.0, 0, 1.0, Math.max(1, Math.round(L / 1.4)), col('#5d6b73'), [K.GLASS, seed, 3, 0]);
  } else {
    const ia = [a[0] - uz * 0.2, a[1] + ux * 0.2], ic = [c[0] - uz * 0.2, c[1] + ux * 0.2];
    wall(g, a2, c2, y, y + 1.0, 0, 1.0, 1, colr, [K.PLAIN, 0, 3, 0]);
    g.quad([a2[0], y + 1.0, a2[1]], [ia[0], y + 1.0, ia[1]], [ic[0], y + 1.0, ic[1]], [c2[0], y + 1.0, c2[1]], [0, 1, 0], mixCol(colr, [1, 1, 1], 0.18), [0, 0], [0, 0], [0, 0], [0, 0], [K.PLAIN, 0, 3, 0]);
  }
}
// לוח אופקי (גגון, מדרגה, רצפה) בזול: פני עליון, חזית (ופני תחתון) — במקום תיבה שלמה. P(u, v) — נקודה ביחס לקיר
function slab(g, P, u0, u1, v0, v1, y, th, colr, under) {
  const a1 = P(u0, v0), a2 = P(u1, v0), b2 = P(u1, v1), b1 = P(u0, v1), y1 = y + th;
  quadDir(g, [a1[0], y1, a1[1]], [a2[0], y1, a2[1]], [b2[0], y1, b2[1]], [b1[0], y1, b1[1]], true, colr, [K.PLAIN, 0, 3, 0]);
  wall(g, b1, b2, y, y1, 0, th, 1, mixCol(colr, [0, 0, 0], 0.08), [K.PLAIN, 0, 3, 0]);
  if (under) quadDir(g, [a1[0], y, a1[1]], [a2[0], y, a2[1]], [b2[0], y, b2[1]], [b1[0], y, b1[1]], false, mixCol(colr, [0, 0, 0], 0.3), [K.PLAIN, 0, 3, 0]);
}
// מרובע לפי הכיוון הרצוי של הנורמל (למעלה/למטה)
function quadDir(g, a, b, c, d, up, colr, par) {
  const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
  const ny = uz * wx - ux * wz;
  if ((ny > 0) === up) g.quadAuto(a, b, c, d, colr, par); else g.quadAuto(a, d, c, b, colr, par);
}

// גג גמלון על מרובע: שני שיפועים לאורך הצלע הארוכה ושני משולשי קיר בקצוות (במקום ארבעה שיפועים)
function gableRoof(g, ring, y, rh, colr, par, wallCol, wallPar, far = false, over = 0.45) {
  const R = offsetRing(ring, over);
  const d = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  let k = 0;
  if (d(R[0], R[1]) + d(R[2], R[3]) < d(R[1], R[2]) + d(R[3], R[0])) k = 1;
  const A = R[k], B = R[(k + 1) % 4], C = R[(k + 2) % 4], D = R[(k + 3) % 4];
  const iA = ring[k], iB = ring[(k + 1) % 4], iC = ring[(k + 2) % 4], iD = ring[(k + 3) % 4];
  const R1 = [(B[0] + C[0]) / 2, y + rh, (B[1] + C[1]) / 2], R2 = [(D[0] + A[0]) / 2, y + rh, (D[1] + A[1]) / 2];
  const a = [A[0], y, A[1]], b = [B[0], y, B[1]], c = [C[0], y, C[1]], dd = [D[0], y, D[1]];
  slopeFace(g, [a, b, R1, R2], a, b, colr, par);
  slopeFace(g, [c, dd, R2, R1], c, dd, colr, par);
  // משולשי הקיר בקצוות (בתוך קו הקיר): גובה בפינה לפי הבליטה
  const half = d(B, C) / 2 || 1, hc = rh * Math.min(0.9, over / half);
  for (const [p, q] of [[iB, iC], [iD, iA]]) {
    const L = d(p, q) || 1, nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L;
    const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const q0 = [q[0], y, q[1]], p0 = [p[0], y, p[1]], ph = [p[0], y + hc, p[1]], ap = [m[0], y + rh * (1 - over / (half + over)), m[1]], qh = [q[0], y + hc, q[1]];
    g.tri(q0, p0, ph, [nx, 0, nz], wallCol, [L, 0], [0, 0], [0, hc], wallPar);
    g.tri(q0, ph, ap, [nx, 0, nz], wallCol, [L, 0], [0, hc], [L / 2, rh], wallPar);
    g.tri(q0, ap, qh, [nx, 0, nz], wallCol, [L, 0], [L / 2, rh], [L, hc], wallPar);
  }
  if (!far) {
    const under = mixCol(colr, [0.2, 0.18, 0.16], 0.6);
    for (const [p, q, pi, qi] of [[A, B, iA, iB], [C, D, iC, iD]]) g.quadAuto([p[0], y, p[1]], [q[0], y, q[1]], [qi[0], y - 0.02, qi[1]], [pi[0], y - 0.02, pi[1]], under, [K.PLAIN, 0, 3, 0]);
  }
}

// r4: טבעת עם פינות מגרעת (צלב) — כל פינה נסוגה פנימה במדרגה; לכל צלע ארבעה פסי אור וצל אנכיים אמיתיים
function notchRing(ring, k) {
  const out = [], n = ring.length;
  for (let i = 0; i < n; i++) {
    const p = ring[(i - 1 + n) % n], q = ring[i], nx = ring[(i + 1) % n];
    const l1 = edgeLen(p, q), l2 = edgeLen(q, nx), c1 = Math.min(k, l1 * 0.24), c2 = Math.min(k, l2 * 0.24);
    const u1 = [(p[0] - q[0]) / l1, (p[1] - q[1]) / l1], u2 = [(nx[0] - q[0]) / l2, (nx[1] - q[1]) / l2];
    out.push([q[0] + u1[0] * c1, q[1] + u1[1] * c1]);
    out.push([q[0] + u1[0] * c1 + u2[0] * c2, q[1] + u1[1] * c1 + u2[1] * c2]);
    out.push([q[0] + u2[0] * c2, q[1] + u2[1] * c2]);
  }
  return out;
}
// גמלון חזית: משולש קיר ושני שיפועים שנכנסים לגג
function frontGable(gs, ring, s, y, rh, tc, base, seed, r) {
  const a = ring[s], c = ring[(s + 1) % 4], q = ring[(s + 2) % 4], L = edgeLen(a, c), D = edgeLen(c, q);
  if (L < 7) return;
  const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, nx = uz, nz = -ux;
  const w = Math.min(L * 0.42, 5.4), h = Math.min(rh * 0.86, w * 0.42), half = Math.min(L, D) / 2;
  const t = L * (L > 11 ? (r < 0.5 ? 0.3 : 0.7) : 0.5), inn = (h / rh) * (half + 0.45);
  const P = (u, v, yy) => [a[0] + ux * u + nx * v, yy, a[1] + uz * u + nz * v];
  const e0 = P(t - w / 2 - 0.3, 0.5, y - 0.06), e1 = P(t + w / 2 + 0.3, 0.5, y - 0.06), ap = P(t, 0.5, y + h), rd = P(t, 0.45 - inn, y + h);
  for (const g of gs) {
    slopeFace(g, [e0, rd, ap], e0, rd, tc, [K.TILES, seed, 3, 0]);
    slopeFace(g, [e1, ap, rd], e1, rd, tc, [K.TILES, seed, 3, 0]);
    g.tri(P(t + w / 2, 0.3, y - 0.05), P(t - w / 2, 0.3, y - 0.05), P(t, 0.3, y + h - 0.14), [nx, 0, nz], mixCol(base, [1, 1, 1], 0.12), [w, 0], [0, 0], [w / 2, h], [K.PLAIN, 0, 3, 0]);
  }
}
// ראש הקיר מקודד בשבר של ה-seed (materials.js — צל המרזב והכרכוב); מעל 62 מ' — בלי
const withTop = (seed, h) => seed + (h > 1 && h < 62 ? h / 142.2222 : 0);

// r4: עמודת מרפסות — בליטה אמיתית אחת לכל הגובה (10 משולשים), והמרפסות עצמן בשיידר (K.LOGGIA): אותה צורה מקרוב ומרחוק
function balconyStack(gs, a, c, t0, t1, yb, yt, dep, colr, par, bay) {
  const L = edgeLen(a, c), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, nx = uz, nz = -ux;
  const P = (t, d) => [a[0] + (c[0] - a[0]) * t + nx * d, a[1] + (c[1] - a[1]) * t + nz * d];
  const i0 = P(t0, 0), i1 = P(t1, 0), o0 = P(t0, dep), o1 = P(t1, dep), H = yt - yb;
  const bays = Math.max(1, Math.round((L * (t1 - t0)) / bay));
  const p2 = [par[0], par[1] + 3, par[2], par[3]], pt = [K.PLAIN, 0, 3, 0];
  const lt = mixCol(colr, [1, 1, 1], 0.12), dk = mixCol(colr, [0, 0, 0], 0.45);
  for (const g of gs) {
    wall(g, o0, o1, yb, yt, 0, H, bays, colr, par);
    wall(g, i0, o0, yb, yt, 0, H, 1, colr, p2);
    wall(g, o1, i1, yb, yt, 0, H, 1, colr, p2);
    quadDir(g, [i0[0], yt, i0[1]], [o0[0], yt, o0[1]], [o1[0], yt, o1[1]], [i1[0], yt, i1[1]], true, lt, pt);
    if (g === gs[0]) quadDir(g, [i0[0], yb, i0[1]], [o0[0], yb, o0[1]], [o1[0], yb, o1[1]], [i1[0], yb, i1[1]], false, dk, pt);
  }
}

// r4: ציוד על הגג — מה שרואים מול השמיים: מבנה מיזוג ברפפות, מגדלי קירור, חדר מעלית, תורן; אותה צורה בשתי הרמות
function roofGear(g, gf, ring, y, id, big) {
  const [cx, cz] = centroid(ring);
  let s0 = Infinity, k0 = 0, l0 = 0;
  for (let i = 0; i < ring.length; i++) { const L = edgeLen(ring[i], ring[(i + 1) % ring.length]); s0 = Math.min(s0, L); if (L > l0) { l0 = L; k0 = i; } }
  let rad = Infinity; for (const p of ring) rad = Math.min(rad, Math.hypot(p[0] - cx, p[1] - cz));
  if (rad < 4) return;
  const a = ring[k0], c = ring[(k0 + 1) % ring.length], ang = Math.atan2(c[1] - a[1], c[0] - a[0]), cs = Math.cos(ang), sn = Math.sin(ang);
  const at = (u, v) => [cx + u * cs - v * sn, cz + u * sn + v * cs];
  const h = (k) => hash1(id * 211 + k * 17 + 3);
  const R = rad * 0.62, grey = col(pick(['#B5B1AA', '#8F9396', '#C9C6BE', '#74797C'], h(1))), dk = col('#5E6468');
  const both = [g, gf];
  const box = (gs, u, v, w, d, hh, cc, pr, yy = y) => { const q = at(u, v); for (const G of gs) G.box(q[0], yy, q[1], w, d, hh, ang, cc, pr, { topCol: mixCol(cc, [0.3, 0.3, 0.3], 0.3), topPar: [K.PLAIN, 0, 3, 0] }); };
  const T = h(2);
  const LV = [K.LOUVER, 1, 3, 0], PL = [K.PLAIN, 0, 3, 0];
  if (T < 0.4) {            // מסך רפפות גדול, וחדר מעלית שעולה מעליו
    box(both, 0, 0, R * 1.25, R * 0.8, 3.0, grey, LV);
    box(both, (h(3) - 0.5) * R * 0.6, 0, R * 0.42, R * 0.44, 4.9, mixCol(grey, [1, 1, 1], 0.25), PL);
  } else if (T < 0.75) {    // חדר מכונות בצד ושורת יחידות מיזוג
    const sd = h(4) < 0.5 ? -1 : 1;
    box(both, sd * R * 0.5, 0, R * 0.55, R * 0.72, 4.0, mixCol(grey, [1, 1, 1], 0.2), PL);
    box([g], -sd * R * 0.42, -R * 0.3, R * 0.7, R * 0.26, 1.8, grey, LV);
    box([g], -sd * R * 0.42, R * 0.28, R * 0.7, R * 0.26, 1.8, dk, LV);
  } else {                  // שני מגדלי קירור עגולים ליד חדר נמוך
    box(both, 0, R * 0.3, R * 0.9, R * 0.45, 3.2, grey, LV);
    for (const u of [-0.34, 0.34]) { const q = at(u * R, -R * 0.34); g.cyl(q[0], y, q[1], Math.min(2.2, R * 0.24), Math.min(1.9, R * 0.21), 2.9, 6, dk, LV, { topPar: PL }); }
  }
  if (big && h(5) < 0.6) {  // תורן דק עם נורה אדומה
    const q = at(R * 0.62 * (h(6) - 0.5), R * 0.2), mh = 6 + 8 * h(7);
    for (const G of both) { G.cyl(q[0], y + 3, q[1], 0.16, 0.08, mh, 3, col('#D6D9DA'), PL, { noTop: true }); }
    g.box(q[0], y + 3 + mh, q[1], 0.35, 0.35, 0.35, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
  }
}

// r4: ראש משופע (כמה ממגדלי הזכוכית): הקירות נמשכים לקו אלכסוני וגג זכוכית/מתכת אחד
function slantTop(gs, ring, y, dh, s, colr, par, bay, v0, roofC) {
  const h = [0, 0, 0, 0]; h[s] = dh; h[(s + 1) % 4] = dh;
  const T = ring.map((p, i) => [p[0], y + 0.6 + h[i], p[1]]);
  for (const g of gs) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, a = ring[i], c = ring[j], L = edgeLen(a, c) || 1, bays = Math.max(1, Math.round(L / bay));
      g.quad([c[0], y, c[1]], [a[0], y, a[1]], T[i], T[j], [(c[1] - a[1]) / L, 0, -(c[0] - a[0]) / L], colr, [bays, v0], [0, v0], [0, v0 + 0.6 + h[i]], [bays, v0 + 0.6 + h[j]], [par[0], par[1] + i * 13, par[2], par[3]]);
    }
    quadDir(g, T[0], T[1], T[2], T[3], true, roofC, [K.PLAIN, 0, 3, 0]);
  }
}

function centroid(ring) { let x = 0, z = 0; for (const p of ring) { x += p[0]; z += p[1]; } return [x / ring.length, z / ring.length]; }

function buildOne(b, env) {
  let ring = normRing(b.poly);
  let n = ring.length;
  const [cx, cz] = centroid(ring);
  const r = rngOf(b.id * 7919 + 13);
  const st0 = STYLE[b.style] || STYLE.house;
  const g = env.geo(cx, cz, 'bld');
  const gf = env.geo(cx, cz, 'bldFar');
  let gMin = Infinity, gMax = -Infinity;
  for (const p of ring) { const h = env.H(p[0], p[1]); if (h < gMin) gMin = h; if (h > gMax) gMax = h; }
  const yb = gMin - 0.6, y0 = gMax + 0.05;
  const seed = (b.id % 499) * 2;   // קטן — שיישאר דיוק לשבר (withTop)
  // צבע
  let pal = st0.pal;
  const dl = DPAL[b.district + '|' + b.style] || (b.style === 'house' ? DPAL['suburbs|house'] : b.style === 'apartment' ? DPAL['suburbs|apartment']
    : b.style === 'villa' ? DPAL['hills|villa'] : b.style === 'fisher' ? DPAL['island|fisher'] : b.style === 'white' ? DPAL['marina|white'] : b.style === 'stone' ? DPAL['oldtown|stone']
      : b.style === 'glass' ? DPAL['downtown|glass'] : b.style === 'office' ? DPAL['downtown|office'] : b.style === 'tower' ? DPAL['downtown|tower'] : null);
  if (dl) pal = pickPal(dl, hash1(b.id * 17 + 3));
  // r4: חלק ממגדלי המרכז — מגורים: מרפסות סביב כל הקומות, בלבן/חול/אפור (לא עוד זכוכית)
  const resid = (b.style === 'tower' || b.style === 'glass') && ROLL(b.id, 10) < (b.style === 'tower' ? 0.2 : 0.17);
  if (resid) pal = pickPal([['white', 3], ['sand', 1.4], ['greyWarm', 1.5], ['concrete', 1]], hash1(b.id * 19 + 3));
  let base = col(pick(PAL[pal], r()));
  const jitter = 0.94 + r() * 0.1;
  // r4: צבע באמצע מדרגה של 1/255 — ה-hash לבניין בשיידר (floor(base·255)) יציב; קודם הוא קפץ בין פיקסלים (נקודות על תריסים)
  base = base.map((x) => (Math.floor(x * jitter * 255) + 0.5) / 255);
  // גובה קומה ורוחב מפרץ ± לכל בניין, וסוג החלונות (וריאנט + רוחב) — לא אותה רשת חלונות בכל בית
  const st = Object.assign({}, st0, { flH: st0.flH * (0.96 + 0.1 * hash1(b.id * 61 + 5)), bay: st0.bay * (0.88 + 0.28 * hash1(b.id * 67 + 9)) });
  let ex = st0.ex || 0;
  const wr = hash1(b.id * 73 + 11), ww = hash1(b.id * 79 + 13);
  if (b.style === 'house') ex = (wr < 0.38 ? 1 : 2) + 0.34 + 0.26 * ww;
  else if (b.style === 'apartment') ex = (wr < 0.24 ? 1 : 2) + 0.4 + 0.22 * ww;
  else if (b.style === 'white') ex = 2 + 0.44 + 0.18 * ww;
  else if (b.style === 'stone') ex = 1 + 0.27 + 0.16 * ww;
  else if (b.style === 'fisher') ex = 1 + 0.3 + 0.2 * ww;
  else if (b.style === 'glass') ex = [0, 1, 2, 3, 4, 5, 0][Math.floor(r() * 7)];
  else if (b.style === 'tower') ex = [0, 1, 2, 2, 5, 4, 0][Math.floor(r() * 7)];
  else if (b.style === 'office') ex = Math.floor(r() * 4);
  if (resid) { st.kind = K.LOGGIA; st.bay = 3.6; st.flH = 3.25; ex = 2.5; }
  // r4: חומר הקיר (ex + 80·m): לבנים / לוחות בטון / טיח עם חריצים
  const brick = pal === 'brick' || pal === 'brickSand';
  if (b.style === 'office' && (brick || ww < 0.3)) { st.kind = K.PUNCHED; st.bay = 2.7; st.flH = 3.5; ex = 2.52 + 0.08 * wr; }
  const wm = st.kind !== K.PUNCHED || b.style === 'stone' || b.style === 'farm' ? 0 : brick ? 1 : b.style === 'office' ? 2 : b.style === 'apartment' ? (ww < 0.36 ? 2 : ww < 0.6 ? 3 : 0) : ww < 0.3 ? 3 : 0;
  // וריאנט 1 בשיידר: קומה > 3.05 → אבן מסותתת, < 3.0 → תריסי האי. בטיח של הפרברים/המרינה — בין לבין
  if (st.kind === K.PUNCHED && Math.floor(ex) === 1) {
    if (b.style === 'stone') st.flH = Math.max(3.08, st.flH);
    else if (b.style === 'fisher') st.flH = Math.min(2.97, st.flH);
    else st.flH = Math.min(3.04, Math.max(3.015, st.flH));   // לא 3.0 בדיוק: סף ה"אי" בשיידר — רעש אינטרפולציה הפך תריסים לנקודות
  }
  ex += wm * 80;
  // גג
  let roof = st0.roof;
  if (roof === 'mix') roof = r() < 0.62 && n === 4 ? 'hip' : 'flat';
  if (roof === 'hip' && n !== 4) roof = 'flat';
  let short0 = Infinity, long0 = 0;
  for (let i = 0; i < n; i++) { const L = edgeLen(ring[i], ring[(i + 1) % n]); short0 = Math.min(short0, L); long0 = Math.max(long0, L); }
  const rr = hash1(b.id * 29 + 11);
  if (roof === 'villa') roof = n === 4 && (rr < 0.45 || (long0 < 18 && rr < 0.7)) ? 'hip' : 'flat';
  if (b.style === 'fisher' && n === 4 && long0 < 22 && rr < 0.58) roof = 'hip';
  if (b.style === 'house' && rr < 0.1) roof = 'flat';
  const totalH = Math.max(3, b.h);
  // הקיר הפונה לרחוב (לחנויות, לשלט ולכניסה)
  const shop = (b.use === 'mixed' || b.use === 'commercial' || b.use === 'hotel') && b.style !== 'hall' && b.style !== 'warehouse';
  let streetWall = -1, bestD = Infinity;
  for (let i = 0; i < n; i++) {
    const a = ring[i], c = ring[(i + 1) % n];
    const L = edgeLen(a, c);
    if (L < 4) continue;
    const mx = (a[0] + c[0]) / 2 + ((c[1] - a[1]) / L) * 3, mz = (a[1] + c[1]) / 2 - ((c[0] - a[0]) / L) * 3;
    const rd = env.roadDist(mx, mz);
    if (rd && rd.dist < bestD) { bestD = rd.dist; streetWall = i; }
  }
  const store = shop; // (r8-doors) חזית חנות מוארת — רק היכן שיש חנות. בבנייני מגורים: חלונות ותריסים כמו בשאר הקומות
  if (b.style === 'tower' && n === 4) {
    const t = towerMass(g, gf, b, ring, y0, yb, totalH, base, seed, ex, r, env, streetWall, resid);
    const info = { b, ring, cx, cz, y0, top: t.top, roof: 'flat', roofTop: t.top + 1, st, base, seed, shop: false, streetWall, pal, ringTop: ring, wallTop: t.top, groundH: 0, A: {} };
    env.detail(cx, cz, (dg) => details(dg, info, env));
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    env.addCollider({ minX, maxX, minZ, maxZ, h: t.top + 1 - gMin, id: b.id, y0: yb, y1: t.top + 1, exact: true }, ring);
    return info;
  }
  const kind = st.kind;
  // הטיפוס
  const A = pickArch(b, n, totalH, st.flH, store);
  if (resid) { A.lobby = !store; A.corner = null; A.slant = false; }
  if (A.corner) {
    ring = A.corner === 'notch' ? notchRing(ring, 2.6 + 2.2 * ROLL(b.id, 11)) : chamfer(ring, 2.4 + 3.4 * ROLL(b.id, 11));
    // הצלע שפונה לרחוב — אותו קיר, במספור החדש
    if (streetWall >= 0) streetWall = A.corner === 'notch' ? streetWall * 3 + 2 : streetWall * 2 + 1;
    n = ring.length;
  }
  if (A.flat) roof = 'flat';
  if (A.tileRoof) { roof = 'hip'; A.roofRoom = false; A.stair = false; }
  if (A.gable && roof === 'hip') roof = 'gable';
  if (b.style === 'stone' && A.gable && roof === 'flat' && rr < 0.4 && n === 4) roof = 'gable';
  // צלע הנסיגה: הפונה לרחוב (מרפסת הגג לרחוב), אחרת הארוכה
  let cutSide = streetWall;
  if (cutSide < 0) { let bl = 0; for (let i = 0; i < n; i++) { const L = edgeLen(ring[i], ring[(i + 1) % n]); if (L > bl) { bl = L; cutSide = i; } } }
  let ringTop = ring;
  if (A.cut && n === 4) ringTop = cutRing(ring, cutSide, A.cut);
  else if (A.cut) ringTop = offsetRing(ring, -2.2);
  else if (A.inset) ringTop = offsetRing(ring, -A.inset);
  let shortT = Infinity;
  for (let i = 0; i < ringTop.length; i++) shortT = Math.min(shortT, edgeLen(ringTop[i], ringTop[(i + 1) % ringTop.length]));
  // רכס: לא גבוה מכדי שהקיר יישאר ≥ 2.6 — כך גובה הגג העליון (וההתנגשות) = הגובה המקורי
  const pitched = roof === 'hip' || roof === 'gable';
  let roofH = pitched ? Math.min(3.2, Math.max(1.4, shortT * 0.28)) : roof === 'arch' ? Math.min(10, short0 * 0.2) : roof === 'low' ? 1.2 : 0;
  if (pitched && b.style !== 'house') roofH = Math.max(1.0, Math.min(roofH, totalH - 2.6));
  const wallH = Math.max(2.6, totalH - (pitched ? roofH : roof === 'arch' ? roofH * 0.8 : 0) - (roof === 'flat' ? 0.9 : 0));
  const top = y0 + wallH;
  // קומת הקרקע: חנויות / עמודים / חיפוי אבן / לובי זכוכית
  let groundH = store ? 4.4 : 0;
  if (!store && A.pilotis) groundH = st.flH + 0.5;
  else if (!store && A.lobby) groundH = 4.4;
  if (groundH && wallH - groundH < st.flH) { groundH = store ? groundH : 0; A.pilotis = false; A.lobby = false; }
  // חיפוי אבן בקומת הקרקע — דגל בשיידר (ex + 20), בלי לפצל קירות
  const cladEx = A.clad && kind === K.PUNCHED && !store && !A.pilotis ? 20 : 0;
  // עמודות בצבע מבטא (בשיידר, ex + 40) — חלק מהשיכונים ומבנייני המרינה
  const accEx = kind === K.PUNCHED && ((b.style === 'apartment' && ROLL(b.id, 5) < 0.5) || (b.style === 'white' && ROLL(b.id, 5) < 0.2)) ? 40 : 0;
  // גובה הנסיגה: מספר שלם של קומות מעל קומת הקרקע
  let midTop = top;
  if (ringTop !== ring) {
    const fl = Math.floor((wallH - groundH) / st.flH + 0.25);   // קומה עליונה חלקית (≥ 2.25 מ') נחשבת
    const below = fl - A.upFloors;
    if (below >= 1) midTop = y0 + groundH + below * st.flH; else ringTop = ring;
  }
  const setback = ringTop !== ring;
  const plinthCol = mixCol(base, [0.35, 0.33, 0.3], 0.35);
  const stoneCol = b.style === 'stone' ? mixCol(base, [0.42, 0.36, 0.28], 0.28) : col(pick(PAL.jerusalem, hash1(b.id * 83 + 1)));
  void stoneCol;
  const upEx = (wk) => (wk === K.PUNCHED || wk === K.LOGGIA ? ex + 10 + accEx : wk === K.INDUS ? wallH : ex);
  // ראש הקיר (לצל המרזב/הכרכוב בשיידר) — ביחס לתחילת קטע הקיר; רק בקירות עם חלונות בודדים
  const sTop = (wk, sd, h) => (wk === K.PUNCHED ? withTop(sd, h) : sd);
  const gSeg = new Array(n).fill(0);   // לכל צלע: גובה קטע הקרקע הנפרד (לרצף הקומות בגוש העליון)
  // הקירות של הגוש התחתון
  for (let i = 0; i < n; i++) {
    const a = ring[i], c = ring[(i + 1) % n];
    const L = edgeLen(a, c);
    // אולמות ומחסנים: מספר שלם של מודולים (9 יחידות) לקיר — ששער או חלון לא ייחתך בפינה
    const bays = kind === K.INDUS && L > 5 ? Math.max(1, Math.round(L / 9)) * 9 : Math.max(1, Math.round(L / st.bay));
    const wk = L < 1.6 ? K.PLAIN : kind;
    const storeEdge = store && (i === streetWall || (shop && bestD < 12 && L > 8 && i !== streetWall && hash1(b.id * 31 + i) < 0.3));
    if (storeEdge) {
      gSeg[i] = 4.4;
      const sb = Math.max(1, Math.round(L / 4.5));
      // (r4-gfx-streets) הפרמטר = 2·סוג + קשת אבן; צבע הקיר — צבע המותג (street/shader.js). הזרע אחיד לכל חזיתות החנות
      const bid = shop ? brandFor(b.id) : null, sty = bid ? typeOfBrand(bid) : SHOP_T.GENERIC;
      const sc = b.style === 'stone' ? base : storeCol(bid, base), sp = [K.STORE, seed + 5 + bayW(L), 4.4, 2 * sty + (b.style === 'stone' ? 1 : 0)];
      const up = [wk, sTop(wk, seed + i * 13, midTop - y0 - 4.4), st.flH, upEx(wk)];
      wall(g, a, c, yb, y0 + 4.4, -(y0 - yb), 4.4, sb, sc, sp);
      wall(g, a, c, y0 + 4.4, midTop, 0, midTop - y0 - 4.4, bays, base, up);
      wall(gf, a, c, yb, y0 + 4.4, -(y0 - yb), 4.4, sb, sc, sp);
      wall(gf, a, c, y0 + 4.4, midTop, 0, midTop - y0 - 4.4, bays, base, up);
    } else if (groundH && !store && !A.pilotis) {
      gSeg[i] = groundH;
      // לובי זכוכית גבוה (משרדים)
      const gp = [K.CURTAIN, seed + i * 13 + 5, 4.4, 21];
      const gc = mixCol(base, [0.2, 0.22, 0.25], 0.35);
      const gb = Math.max(1, Math.round(L / 2.2));
      const up = [wk, sTop(wk, seed + i * 13, midTop - y0 - groundH), st.flH, upEx(wk)];
      wall(g, a, c, yb, y0 + groundH, -(y0 - yb), groundH, gb, gc, gp);
      wall(g, a, c, y0 + groundH, midTop, 0, midTop - y0 - groundH, bays, base, up);
      wall(gf, a, c, yb, y0 + groundH, -(y0 - yb), groundH, gb, gc, gp);
      wall(gf, a, c, y0 + groundH, midTop, 0, midTop - y0 - groundH, bays, base, up);
    } else if (A.pilotis) {
      gSeg[i] = groundH;
      const up = [wk, sTop(wk, seed + i * 13, midTop - y0 - groundH), st.flH, upEx(wk)];
      wall(g, a, c, y0 + groundH, midTop, 0, midTop - y0 - groundH, bays, base, up);
      if (y0 - yb > 0.05) for (const G of [g, gf]) wall(G, a, c, yb, y0, -(y0 - yb), 0, bays, plinthCol, [K.PLAIN, seed, st.flH, 0]);
      wall(gf, a, c, y0 + groundH, midTop, 0, midTop - y0 - groundH, bays, base, up);
    } else {
      const ce = wk === K.PUNCHED ? cladEx + accEx : 0;
      const pw = [wk, sTop(wk, seed + i * 13, midTop - y0), st.flH, wk === K.INDUS ? midTop - y0 : wk === K.LOGGIA ? upEx(wk) : ex + ce];
      // בית על מדרון תלול (r5: ליד דרך הגבעה המיושרת, עד 14 מ' הפרש): במקום קיר חלק — קומות עם חלונות גם מתחת לכניסה, ומתחתן
      // מסד האבן. בקיר צד הקומות יורדות במדרגות עם הקרקע, מפתח אחרי מפתח. אותה רשת ואותו חומר
      const slope = kind === K.VILLA && wk === kind && y0 - yb > 6.6 && bays > 1, at = (u) => [a[0] + ((c[0] - a[0]) * u) / bays, a[1] + ((c[1] - a[1]) * u) / bays];
      const low = slope ? Array.from({ length: bays }, (_, u) => { let h = -Infinity; for (const t of [0, 0.5, 1]) { const p = at(u + t); h = Math.max(h, env.H(p[0], p[1])); } return Math.max(0, Math.floor((y0 - h - 0.7) / st.flH)); }) : null;
      const M = low ? Math.max(...low) : 0;
      for (const G of [g, gf]) {
        if (!M) { wall(G, a, c, yb, midTop, -(y0 - yb), midTop - y0, bays, base, pw); continue; }
        for (let u = 0; u < bays;) {
          let e = u + 1; while (e < bays && low[e] === low[u]) e++;
          const yl = y0 - low[u] * st.flH, v0 = (M - low[u]) * st.flH, A1 = at(u), C1 = at(e);
          wall(G, A1, C1, yb, yl, -(yl - yb), 0, e - u, base, pw);
          wall(G, A1, C1, yl, midTop, v0, v0 + midTop - yl, e - u, base, pw, u);
          u = e;
        }
      }
    }
  }
  // קומת עמודים: קיר פנימי (לובי זכוכית לרחוב), תקרה, ריצוף ועמודים
  if (A.pilotis) pilotisFloor(g, gf, ring, y0, groundH, base, seed, streetWall);
  const roofCol = col(pick(PAL.concrete, r()), 0.9);
  // נסיגה: גג־מרפסת בגובה midTop, מעקה בקצוות, והגוש העליון
  if (setback) {
    flatPoly(g, ring, midTop, roofCol, [K.ROOF, seed + 1, 3, 0]);
    flatPoly(gf, ring, midTop, roofCol, [K.ROOF, seed + 1, 3, 0]);
    const glassRail = b.style === 'white' || b.style === 'apartment' || b.style === 'glass' || b.style === 'office' || (b.style === 'villa' && ww < 0.6);
    const railC = mixCol(base, [1, 1, 1], 0.08);
    if (n === 4 && A.cut) {
      const s = cutSide, P0 = ring[s], P1 = ring[(s + 1) % 4], Q0 = ringTop[s], Q1 = ringTop[(s + 1) % 4];
      railSeg(g, P0, P1, midTop, railC, glassRail, seed);
      railSeg(g, P1, Q1, midTop, railC, glassRail, seed);
      railSeg(g, Q0, P0, midTop, railC, glassRail, seed);
    } else for (let i = 0; i < n; i++) railSeg(g, ring[i], ring[(i + 1) % n], midTop, railC, glassRail, seed);
    for (let i = 0; i < ringTop.length; i++) {
      const a = ringTop[i], c = ringTop[(i + 1) % ringTop.length];
      const L = edgeLen(a, c);
      const bays = Math.max(1, Math.round(L / st.bay));
      const wk = L < 1.6 ? K.PLAIN : kind;
      const vBase = gSeg[i] || 0;
      const v0 = midTop - y0 - vBase;
      const pp = [wk, sTop(wk, seed + i * 13, v0 + top - midTop), st.flH, vBase || wk === K.LOGGIA ? upEx(wk) : ex + (wk === K.PUNCHED ? accEx : 0)];
      wall(g, a, c, midTop, top, v0, v0 + top - midTop, bays, base, pp);
      wall(gf, a, c, midTop, top, v0, v0 + top - midTop, bays, base, pp);
    }
  }
  // r4: עמודות מרפסות בולטות (שיכונים ומרינה) — על הגוש התחתון, מקומה א׳ ועד ראשו
  const balcTop = []; // ראש כל עמודת מרפסות: [x, z, כיוון הקיר, גובה, רוחב, עומק] — לסוכות (feasts)
  if (A.balc && kind === K.PUNCHED) {
    const y1 = y0 + (groundH || st.flH), nf0 = Math.floor((midTop - y1 + 0.3) / st.flH), yt = y1 + nf0 * st.flH;
    const bp = [K.LOGGIA, seed + 71, st.flH, (ex % 80) + 10], dep = b.style === 'white' ? 1.5 : 1.35;
    let made = 0;
    for (let k = 0; k < n && nf0 >= 1 && made < 3; k++) {
      const i = (streetWall < 0 ? k : streetWall + k) % n, a = ring[i], c = ring[(i + 1) % n], L = edgeLen(a, c);
      if (L < 8 || (A.balc === 'side' && i === streetWall) || (k && hash1(b.id * 37 + i) < 0.3)) continue;
      // לא מעל הכביש: המרפסת לא יוצאת מעבר לקו המדרכה
      if (i === streetWall && bestD < dep + 0.8) continue;
      made++;
      const bc = mixCol(base, [1, 1, 1], 0.0);
      if (A.balc === 'full') balconyStack([g, gf], a, c, 0.06, 0.94, y1, yt, dep, bc, bp, 4.4);
      else {
        const w = Math.min(5.2, L * (L > 16 ? 0.26 : 0.36)) / L;
        const cen = L > 24 ? [0.16, 0.5, 0.84] : L > 12 ? [0.24, 0.76] : [ROLL(b.id, 12) < 0.5 ? 0.3 : 0.7];
        for (const t of cen) { balconyStack([g, gf], a, c, t - w / 2, t + w / 2, y1, yt, dep, bc, bp, 5); balcTop.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, (c[0] - a[0]) / L, (c[1] - a[1]) / L, yt, w * L, dep]); }
      }
    }
  }
  // הגג (על הגוש העליון)
  let roofTop = top, eave = null, lc = roofCol;
  const nT = ringTop.length;
  let roofY = top;   // גובה משטח הגג (לציוד שעל הגג)
  if (roof === 'flat') {
    if (A.slant && nT === 4) {
      const dh = Math.min(16, 5 + 0.35 * edgeLen(ringTop[0], ringTop[1]));
      slantTop([g, gf], ringTop, top, dh, Math.floor(ROLL(b.id, 13) * 4) % 4, base, [kind, seed, st.flH, ex], st.bay, top - y0 - (gSeg[0] || 0), mixCol(base, [0.55, 0.57, 0.6], 0.6));
    } else {
    // מעקה של בניין זכוכית — מתכת אפורה (בצבע הזכוכית הוא נראה כפס כחול זוהר)
    const pc = b.style === 'glass' && !resid ? mixCol(base, [0.42, 0.45, 0.48], 0.82) : base;
    // בתים פרטיים (1–2 קומות): מעקה פשוט גם מקרוב — הגג בגובה הקופינג (מהרחוב לא רואים את השקע; חוסך משולשים). r4: גם בעיר העתיקה — מממן את המרפסות וציוד הגג
    if (b.style === 'house' || b.style === 'farm' || b.style === 'stone' || nT > 4) { parapetFar(g, ringTop, top, 0.9, pc, roofCol, seed); roofY = top + 0.9; } else {
      flatPoly(g, offsetRing(ringTop, -0.27), top, roofCol, [K.ROOF, seed, 3, 0]);
      const capCol = (b.style === 'fisher' || b.style === 'white') && hash1(b.id * 7 + 5) < 0.35 ? col(pick(['#3C7FA8', '#2F6E96', '#5C9BB8'], hash1(b.id))) : mixCol(base, [1, 1, 1], 0.15);
      parapet(g, ringTop, top, 0.9, pc, capCol);
    }
    parapetFar(gf, ringTop, top, 0.9, pc, roofCol, seed);
    }
    roofTop = top + 0.9;
    // חדר יציאה לגג / חדר מדרגות ומעלית (מגורים): קופסה קטנה בפינה
    if (A.roofRoom && nT >= 3) roofRoom(g, gf, ringTop, roofY, base, roofCol, seed, b.style === 'house');
  } else if (pitched) {
    const rk = ROLL(b.id, 14);   // r4: לא כל הגגות באותו אדום
    const tc = col(pick(b.style === 'stone' ? (rk < 0.7 ? PAL.terracotta : PAL.sandRoof) : rk < 0.5 ? PAL.terracotta : rk < 0.68 ? PAL.sandRoof : rk < 0.84 ? PAL.brownRoof : PAL.greyRoof, r()));
    if (roof === 'gable') {
      const gwp = [K.PLAIN, seed, 3, 0];
      gableRoof(g, ringTop, top, roofH, tc, [K.TILES, seed, 3, 0], base, gwp, true);
      gableRoof(gf, ringTop, top, roofH, tc, [K.TILES, seed, 3, 0], base, gwp, true);
    } else {
      hipRoof(g, ringTop, top, roofH, tc, [K.TILES, seed, 3, 0], 0.45, true);
      hipRoof(gf, ringTop, top, roofH, tc, [K.TILES, seed, 3, 0], 0.45, true);
    }
    // r4: גמלון קטן מעל החזית לרחוב (3 משולשים) — שובר את קו הגג של הבתים
    if (roof === 'hip' && streetWall >= 0 && setback === false && (b.style === 'house' || b.style === 'villa' || b.style === 'fisher') && ROLL(b.id, 15) < 0.5) frontGable([g, gf], ring, streetWall, top, roofH, tc, base, seed, ROLL(b.id, 16));
    roofTop = top + roofH;
    eave = { tc, gable: roof === 'gable' };
    lc = tc;
  } else if (roof === 'low' || roof === 'arch') {
    const mc = lc = col(pick(PAL.metal, r()), 0.85);
    if (roof === 'arch' && n === 4) { archRoof(g, ring, top, roofH, mc, seed); archRoof(gf, ring, top, roofH, mc, seed); } else {
      hipRoof(g, ring, top, roofH, mc, [K.METAL, seed, 3, 0], 0.3);
      hipRoof(gf, ring, top, roofH, mc, [K.METAL, seed, 3, 0], 0.3, true);
    }
    roofTop = top + roofH;
  }
  look(b.id, base, lc, roof, setback ? [[ring, midTop - y0], [ringTop, top - y0]] : [[ring, top - y0]]);
  if (st.crown) { towerCrown(g, ringTop, top, totalH, base, seed, b.id); towerCrown(gf, ringTop, top, totalH, base, seed, b.id, true); } else if (b.style === 'glass' || b.style === 'office') {
    if (!A.slant || nT !== 4) roofGear(g, gf, ringTop, roofY, b.id, totalH > 45);
    // חלק מהמשרדים: פס אור בראש הבניין (נדלק בלילה — נראה מהגבעות)
    if (hash1(b.id * 89 + 3) < 0.26 && !A.slant) crownBand(g, gf, ringTop, top - 1.5, b.id);
  }
  // חדר מדרגות בולט בחזית (שיכונים): קופסה מהקרקע עד מעל הגג, עם חלון לכל קומה
  let stair = null;
  if (A.stair && streetWall >= 0 && !store && roof === 'flat') {
    const a = ring[streetWall], c = ring[(streetWall + 1) % n], L = edgeLen(a, c);
    if (L >= 9) {
      const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, nx = uz, nz = -ux;
      const t = 0.5 + (hash1(b.id * 97) - 0.5) * 0.3;
      const sx = a[0] + (c[0] - a[0]) * t + nx * 0.55, sz = a[1] + (c[1] - a[1]) * t + nz * 0.55;
      const sh = top + 2.4 - y0, sc = mixCol(base, [1, 1, 1], 0.12);
      const par = [K.PUNCHED, seed + 91, st.flH, 2.36];
      g.box(sx, y0, sz, 2.8, 1.1, sh, Math.atan2(uz, ux), sc, par, { bays: 2.8, topCol: roofCol, topPar: [K.ROOF, seed, 3, 0] });
      gf.box(sx, y0, sz, 2.8, 1.1, sh, Math.atan2(uz, ux), sc, par, { bays: 2.8, topCol: roofCol, topPar: [K.ROOF, seed, 3, 0] });
      if (y0 - yb > 0.05) g.box(sx, yb, sz, 2.8, 1.1, y0 - yb, Math.atan2(uz, ux), plinthCol, [K.PLAIN, 0, 3, 0], { noTop: true });
      stair = { x: sx + nx * 0.55, z: sz + nz * 0.55, ux, uz, nx, nz };
      const cs = [[-1.4, -0.55], [1.4, -0.55], [1.4, 0.55], [-1.4, 0.55]].map(([u, v]) => [sx + ux * u + nx * v, sz + uz * u + nz * v]);
      let mnX = Infinity, mxX = -Infinity, mnZ = Infinity, mxZ = -Infinity;
      for (const p of cs) { mnX = Math.min(mnX, p[0]); mxX = Math.max(mxX, p[0]); mnZ = Math.min(mnZ, p[1]); mxZ = Math.max(mxZ, p[1]); }
      env.addCollider({ minX: mnX, maxX: mxX, minZ: mnZ, maxZ: mxZ, h: y0 + sh - gMin, id: b.id, y0: yb, y1: y0 + sh, exact: true }, normRing(cs));
    }
  }
  // פנסי קיר בעיר העתיקה (r3-buildings-gfx): פנס ברזל על הקיר לרחוב — אור חם על הסמטה בלילה (שדה הפנסים, env.spots)
  let lantern = null;
  if (b.style === 'stone' && streetWall >= 0 && ROLL(b.id, 6) < 0.6 && env.spots) {
    const a = ring[streetWall], c = ring[(streetWall + 1) % n], L = edgeLen(a, c);
    if (L > 6) {
      const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, nx = uz, nz = -ux;
      const ly = y0 + (store ? 4.95 : 3.3);
      const ts = L > 20 ? [0.15, 0.85] : [ROLL(b.id, 7) < 0.5 ? 0.18 : 0.82];
      lantern = ts.map((t) => {
        const lx = a[0] + (c[0] - a[0]) * t + nx * 0.55, lz = a[1] + (c[1] - a[1]) * t + nz * 0.55;
        env.spots.push([lx + nx * 0.4, lz + nz * 0.4, 9.5, 0xffb35c, 1, LAMP_SODIUM, ly - env.H(lx, lz) + 0.1]);
        return { x: lx, z: lz, y: ly, ux, uz, nx, nz };
      });
    }
  }
  // פרטים קרובים
  const info = { b, ring, cx, cz, y0, top, roof, roofTop, lantern, st, base, seed, shop: store, streetWall, pal, ringTop, wallTop: midTop, groundH, A, stair, bestD, eave, roofY };
  env.detail(cx, cz, (dg) => details(dg, info, env));
  // r8-chagim: תיאור קצר של החזית לרחוב — לקישוטי החגים (feasts/): חלונות, דלת וראשי מרפסות
  if (env.facades && streetWall >= 0) env.facades.push({ id: b.id, a: ring[streetWall], c: ring[(streetWall + 1) % n], y0, gH: groundH, flH: st.flH, bay: st.bay, floors: Math.floor((midTop - y0 - groundH) / st.flH + 0.05), kind, style: b.style, use: b.use, district: b.district, store: !!store, pilotis: !!A.pilotis, stair: !!A.stair, road: bestD, tops: balcTop });
  // שלט מותג (מכונה 17 — שלט אמיתי לכל חנות; לא נוגעים)
  if (shop && streetWall >= 0) {
    const a = ring[streetWall], c = ring[(streetWall + 1) % n];
    const L = edgeLen(a, c);
    if (L > 4.5) env.addSign({ bid: b.id, brand: b.brand || null, use: b.use, district: b.district, a, c, y0, y: y0 + (b.style === 'stone' ? 4.45 : 3.35), h: b.style === 'stone' ? 0.8 : 1.0, w: Math.min(L * 0.72, b.style === 'stone' ? 6 : 9), style: b.style });
  }
  // התנגשויות
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
  env.addCollider({ minX, maxX, minZ, maxZ, h: roofTop - gMin, id: b.id, y0: yb, y1: roofTop, exact: true }, ring);
  return info;
}

// קומת עמודים: קיר פנימי מוכנס (לובי זכוכית בצד הרחוב), תקרה מתחת לקומה א׳, ריצוף ועמודים בהיקף
function pilotisFloor(g, gf, ring, y0, gH, base, seed, streetWall) {
  const n = ring.length;
  const inner = offsetRing(ring, -1.5);
  const plaster = mixCol(base, [0.62, 0.6, 0.57], 0.3), back = mixCol(base, [0.42, 0.37, 0.30], 0.45).map((x) => (Math.floor(x * 255) + 0.5) / 255);
  const y1 = y0 + gH;
  for (let i = 0; i < n; i++) {
    const a = inner[i], c = inner[(i + 1) % n], L = edgeLen(a, c);
    const lobby = i === streetWall || i === (streetWall + 2) % n;
    const par = lobby ? [K.CURTAIN, seed + i * 13 + 5, gH, 20] : [K.PUNCHED, seed + i * 13 + 5, gH, 22.36];   // r4: חיפוי אבן, חלונות קטנים ודלת מחסן — לא קיר חלק
    const cc = lobby ? col('#3A4A56') : back;
    wall(g, a, c, y0, y1, 0, gH, Math.max(1, Math.round(L / (lobby ? 1.8 : 3.4))), cc, par);
    wall(gf, a, c, y0, y1, 0, gH, Math.max(1, Math.round(L / (lobby ? 1.8 : 3.4))), cc, par);
    // תקרת הקומה (פונה למטה) בין הקיר החיצוני לפנימי
    const o0 = ring[i], o1 = ring[(i + 1) % n];
    quadDir(g, [o0[0], y1, o0[1]], [o1[0], y1, o1[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], false, mixCol(base, [0.5, 0.5, 0.5], 0.35), [K.PLAIN, 0, 3, 0]);
    quadDir(gf, [o0[0], y1, o0[1]], [o1[0], y1, o1[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], false, mixCol(base, [0.5, 0.5, 0.5], 0.35), [K.PLAIN, 0, 3, 0]);
    // ריצוף בין העמודים
    quadDir(g, [o0[0], y0 + 0.02, o0[1]], [o1[0], y0 + 0.02, o1[1]], [c[0], y0 + 0.02, c[1]], [a[0], y0 + 0.02, a[1]], true, col('#B9B2A6'), [K.PLAIN, 0, 3, 0]);
    // עמודים: בפינות ולאורך הצלע כל ~6 מ'
    const oL = edgeLen(o0, o1), ux = (o1[0] - o0[0]) / (oL || 1), uz = (o1[1] - o0[1]) / (oL || 1), nx = uz, nz = -ux;
    const k = 1;   // בשכבת הבניין — רק עמודי הפינות; עמודי הביניים בשכבת הפרטים (pilotisCols)
    for (let j = 0; j < k; j++) {
      const t = j / k, px = o0[0] + (o1[0] - o0[0]) * t + ux * 0.35 - nx * 0.35, pz = o0[1] + (o1[1] - o0[1]) * t + uz * 0.35 - nz * 0.35;
      g.box(px, y0, pz, 0.55, 0.55, gH, Math.atan2(uz, ux), plaster, [K.PLAIN, 0, 3, 0], { noTop: true });
    }
  }
}

// עמודי הביניים של קומת העמודים (שכבת הפרטים — מקרוב)
function pilotisCols(g, ring, y0, gH, base) {
  const plaster = mixCol(base, [0.62, 0.6, 0.57], 0.3);
  for (let i = 0; i < ring.length; i++) {
    const o0 = ring[i], o1 = ring[(i + 1) % ring.length], oL = edgeLen(o0, o1);
    const ux = (o1[0] - o0[0]) / (oL || 1), uz = (o1[1] - o0[1]) / (oL || 1), nx = uz, nz = -ux;
    const k = Math.max(1, Math.round(oL / 6));
    for (let j = 1; j < k; j++) {
      const t = j / k, px = o0[0] + (o1[0] - o0[0]) * t - nx * 0.35, pz = o0[1] + (o1[1] - o0[1]) * t - nz * 0.35;
      g.box(px, y0, pz, 0.55, 0.55, gH, Math.atan2(uz, ux), plaster, [K.PLAIN, 0, 3, 0], { noTop: true });
    }
  }
}
// r4: תיבות דואר ליד הלובי, ספסל אבן ועציץ מתחת לקומת העמודים (פרטים — מקרוב)
function pilotisStuff(g, ring, y0, streetWall) {
  const inner = offsetRing(ring, -1.5), n = ring.length;
  for (const i of [streetWall, (streetWall + 1) % n]) {
    if (i < 0) continue;
    const a = inner[i], c = inner[(i + 1) % n], L = edgeLen(a, c);
    if (L < 7) continue;
    const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, nx = uz, nz = -ux, ang = Math.atan2(uz, ux);
    const P = (u, v) => [a[0] + ux * u + nx * v, a[1] + uz * u + nz * v];
    const m0 = P(L * 0.72, 0.16), m1 = P(L * 0.72 + 1.9, 0.16);
    wall(g, P(L * 0.72 - 0.08, 0.1), P(L * 0.72 + 1.98, 0.1), y0 + 0.75, y0 + 1.85, 0, 1.1, 1, col('#3A2A1E'), [K.PLAIN, 0, 3, 0]);
    wall(g, m0, m1, y0 + 0.83, y0 + 1.77, 0, 0.94, 6, col('#A9AEB2'), [K.CURTAIN, 3, 0.235, 0]);
    const s = P(L * 0.2, 0.5), t = P(L * 0.2 + 1.7, 0.5);
    g.box(s[0], y0, s[1], 1.8, 0.45, 0.45, ang, col('#B9AE9A'), [K.PLAIN, 0, 3, 0]);
    g.box(t[0], y0, t[1], 0.6, 0.6, 0.55, ang, col('#8A5A3C'), [K.PLAIN, 0, 3, 0], { noTop: true });
    g.cyl(t[0], y0 + 0.5, t[1], 0.42, 0.1, 0.9, 5, col('#4E7A3A'), [K.PLAIN, 0, 3, 0], { noTop: true });
  }
}
// תחתית הבליטה של גג רעפים (בין קו הקיר לקצה הגג) — כהה; בגמלון רק בצלעות הארוכות
function eaves(g, ring, y, colr, gable, over = 0.45) {
  if (ring.length !== 4) return;
  const R = offsetRing(ring, over);
  const under = mixCol(colr, [0.2, 0.18, 0.16], 0.6);
  const d = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const k = d(R[0], R[1]) + d(R[2], R[3]) < d(R[1], R[2]) + d(R[3], R[0]) ? 1 : 0;
  for (let i = 0; i < 4; i++) {
    if (gable && (i % 2) !== k) continue;
    const p = R[i], q = R[(i + 1) % 4], pi = ring[i], qi = ring[(i + 1) % 4];
    g.quadAuto([p[0], y, p[1]], [q[0], y, q[1]], [qi[0], y - 0.02, qi[1]], [pi[0], y - 0.02, pi[1]], under, [K.PLAIN, 0, 3, 0]);
    // r4: לוח מרזב בקצה הגג — לגג יש עובי
    wall(g, p, q, y - 0.16, y + 0.05, 0, 0.2, 1, mixCol(colr, [0.75, 0.72, 0.68], 0.7), [K.PLAIN, 0, 3, 0]);
  }
}
// חדר על הגג: בבתים — חדר יציאה לגג בפינה (עם פרגולה בפרטים); בבנייני מגורים — חדר מדרגות/מעלית
function roofRoom(g, gf, ring, top, base, roofCol, seed, house) {
  const [cx, cz] = centroid(ring);
  const p = ring[0];
  const t = house ? 0.42 : 0.3;
  const x = cx + (p[0] - cx) * t, z = cz + (p[1] - cz) * t;
  const ang = Math.atan2(ring[1][1] - ring[0][1], ring[1][0] - ring[0][0]);
  let s0 = Infinity; for (let i = 0; i < ring.length; i++) s0 = Math.min(s0, edgeLen(ring[i], ring[(i + 1) % ring.length]));
  const w = Math.min(house ? 4.2 : 3.4, s0 * 0.42), d = Math.min(house ? 3.6 : 3.2, s0 * 0.38);
  if (w < 1.8) return;
  const c = mixCol(base, [1, 1, 1], 0.06);
  const par = house ? [K.PUNCHED, seed + 57, 2.98, 2.42] : [K.PLAIN, 0, 3, 0];
  g.box(x, top, z, w, d, 2.6, ang, c, par, { bays: 2.4, topCol: roofCol, topPar: [K.ROOF, seed, 3, 0] });
  gf.box(x, top, z, w, d, 2.6, ang, c, par, { bays: 2.4, topCol: roofCol, topPar: [K.ROOF, seed, 3, 0] });
}

// פס אור בראש מגדל/משרד (LED): נדלק בלילה — קו רקיע מואר שנראה מרחוק
function crownBand(g, gf, ring, y, id) {
  const lc = col(pick(['#BFE6FF', '#FFFFFF', '#FFD9A0', '#9FE8DA', '#C9D2FF'], hash1(id * 13 + 1)));
  const o = offsetRing(ring, 0.06);
  for (let i = 0; i < o.length; i++) {
    const a = o[i], c = o[(i + 1) % o.length];
    wall(g, a, c, y, y + 0.7, 0, 0.7, 1, lc, [K.LAMP, 0, 3, 0]);
    wall(gf, a, c, y, y + 0.7, 0, 0.7, 1, lc, [K.LAMP, 0, 3, 0]);
  }
}

function archRoof(g, ring, y, rh, colr, seed) {
  // גג קשתי (האנגר): לאורך הצלע הארוכה
  let [A, B, C, D] = ring;
  if (edgeLen(A, B) < edgeLen(B, C)) { [A, B, C, D] = [B, C, D, A]; }
  // הקשת חוצה את AD↔BC? הרוחב = BC, האורך = AB. הקשת לאורך הכיוון AB
  const seg = 10;
  for (let i = 0; i < seg; i++) {
    const t0 = i / seg, t1 = (i + 1) / seg;
    const P = (t, s) => { // t לרוחב (A→D), s לאורך (A→B)
      const x0 = A[0] + (D[0] - A[0]) * t, z0 = A[1] + (D[1] - A[1]) * t;
      const x1 = B[0] + (C[0] - B[0]) * t, z1 = B[1] + (C[1] - B[1]) * t;
      return [x0 + (x1 - x0) * s, y + Math.sin(t * Math.PI) * rh, z0 + (z1 - z0) * s];
    };
    const a = P(t0, 0), bb = P(t0, 1), c = P(t1, 1), d = P(t1, 0);
    const fa = [0, t0 * 20], fb = [edgeLen(A, B) / 0.7, t0 * 20], fc = [edgeLen(A, B) / 0.7, t1 * 20], fd = [0, t1 * 20];
    // נורמל כלפי מעלה
    const ux = bb[0] - a[0], uy = bb[1] - a[1], uz = bb[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    if (ny >= 0) g.quad(a, bb, c, d, nrm(nx, ny, nz), colr, [fa[1], 0], [fb[1], 0], [fc[1], 0], [fd[1], 0], [K.METAL, seed, 3, 0]);
    else g.quad(a, d, c, bb, nrm(-nx, -ny, -nz), colr, [fa[1], 0], [fd[1], 0], [fc[1], 0], [fb[1], 0], [K.METAL, seed, 3, 0]);
  }
  // הקירות בקצוות הקשת (מילוי חצי עיגול)
  for (const [E, F] of [[A, D], [B, C]]) {
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg, t1 = (i + 1) / seg;
      const p0 = [E[0] + (F[0] - E[0]) * t0, y, E[1] + (F[1] - E[1]) * t0];
      const p1 = [E[0] + (F[0] - E[0]) * t1, y, E[1] + (F[1] - E[1]) * t1];
      const q0 = [p0[0], y + Math.sin(t0 * Math.PI) * rh, p0[2]], q1 = [p1[0], y + Math.sin(t1 * Math.PI) * rh, p1[2]];
      g.quadAuto(p0, p1, q1, q0, mixCol(colr, [1, 1, 1], 0.1), [K.METAL, seed, 3, 0]);
      g.quadAuto(p0, q0, q1, p1, mixCol(colr, [1, 1, 1], 0.1), [K.METAL, seed, 3, 0]);
    }
  }
}

// מגדל: בסיס (פודיום) רחב עם לובי זכוכית, גוף מוכנס, לפעמים פינות קטומות ונסיגה עליונה, ועטרה
function chamfer(ring, c) {
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const p = ring[(i - 1 + ring.length) % ring.length], q = ring[i], nx = ring[(i + 1) % ring.length];
    const l1 = edgeLen(p, q), l2 = edgeLen(q, nx);
    const c1 = Math.min(c, l1 * 0.3), c2 = Math.min(c, l2 * 0.3);
    out.push([q[0] + ((p[0] - q[0]) / l1) * c1, q[1] + ((p[1] - q[1]) / l1) * c1]);
    out.push([q[0] + ((nx[0] - q[0]) / l2) * c2, q[1] + ((nx[1] - q[1]) / l2) * c2]);
  }
  return out;
}
function ringWalls(g, ring, y0, y1, v0, colr, par, bay) {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length];
    const L = edgeLen(a, c);
    wall(g, a, c, y0, y1, v0, v0 + (y1 - y0), Math.max(1, Math.round(L / bay)), colr, L < 1.6 ? [K.PLAIN, par[1], par[2], 0] : [par[0], par[1] + i * 13, par[2], par[3]]);
  }
}
// מגדל (גרסה 2 — גיוון): פודיום (זכוכית/סרטים או חיפוי אבן), גוף ישר או קטום, 0–3 נסיגות (עוגת חתונה), ועטרה:
// תורן עם אור אדום / חדר מכונות / צריח מחודד / פס אור LED (נדלק בלילה — קו רקיע מואר מהגבעות)
function towerMass(g, gf, b, ring, y0, yb, totalH, base, seed, ex, r, env, streetWall, resid) {
  const flH = 3.7;
  const podH = 4.4 + flH * 2;
  const plinth = mixCol(base, [0.3, 0.3, 0.3], 0.4);
  ringWalls(g, ring, yb, y0, -(y0 - yb), plinth, [K.PLAIN, seed, 3, 0], 3);
  // פודיום: קומת לובי + 2 קומות; מסגרת בהירה או חיפוי אבן ירושלמית
  const stonePod = hash1(b.id * 113 + 5) < 0.38;
  const podCol = stonePod ? col(pick(PAL.jerusalem, r())) : col(pick(['#D8D3CA', '#CFCBC4', '#E2DDD3'], r()));
  const podPar = (i) => stonePod ? [K.PUNCHED, seed + i * 13, 3.6, 1.42] : [K.RIBBON, seed + i * 13, flH, 0];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length], L = edgeLen(a, c);
    const pb = Math.max(1, Math.round(L / (stonePod ? 3.2 : 3)));
    wall(g, a, c, y0, y0 + 4.4, 0, 4.4, Math.max(1, Math.round(L / 4.5)), storeCol(brandFor(b.id), podCol), [K.STORE, seed + 5 + bayW(L), 4.4, 2 * (brandFor(b.id) ? typeOfBrand(brandFor(b.id)) : SHOP_T.BANK)]);
    wall(g, a, c, y0 + 4.4, y0 + podH, stonePod ? 3.6 : 0, (stonePod ? 3.6 : 0) + podH - 4.4, pb, podCol, podPar(i));
    wall(gf, a, c, yb, y0 + 4.4, -(y0 - yb), 4.4, Math.max(1, Math.round(L / 4.5)), storeCol(brandFor(b.id), podCol), [K.STORE, seed + 5 + bayW(L), 4.4, 2 * (brandFor(b.id) ? typeOfBrand(brandFor(b.id)) : SHOP_T.BANK)]);
    wall(gf, a, c, y0 + 4.4, y0 + podH, stonePod ? 3.6 : 0, (stonePod ? 3.6 : 0) + podH - 4.4, pb, podCol, podPar(i));
  }
  flatPoly(g, ring, y0 + podH, col('#9b978f'), [K.ROOF, seed, 3, 0]);
  parapet(g, ring, y0 + podH, 1.0, podCol, mixCol(podCol, [1, 1, 1], 0.2));
  parapetFar(gf, ring, y0 + podH, 1.0, podCol, col('#9b978f'), seed);
  // הגוף
  let shaft = offsetRing(ring, -1.6);
  const shape = hash1(b.id * 127 + 1);
  if (shape < 0.2) shaft = chamfer(shaft, 3.2); else if (shape < 0.36) shaft = chamfer(shaft, 7.5); else if (shape < 0.62) shaft = notchRing(shaft, 3 + 2.4 * hash1(b.id * 139 + 3));
  // r4: מגדל מגורים — מרפסות עמוקות בכל הקומות; אחרת קיר מסך
  const sk = resid ? K.LOGGIA : K.CURTAIN, sx = resid ? 12.5 : ex + (totalH > 75 ? 10 : 0), sb = resid ? 4.2 : 1.6, sf = resid ? 3.25 : flH;
  const top = y0 + Math.max(podH + 20, totalH - 9);
  // נסיגות: כמה ובאילו גבהים (חלק יחסי מהגוף)
  const tr = hash1(b.id * 131 + 7);
  const nT = totalH > 110 ? (tr < 0.28 ? 2 : tr < 0.55 ? 1 : tr < 0.75 ? 3 : 0) : totalH > 80 ? (tr < 0.55 ? 1 : 0) : (tr < 0.25 ? 1 : 0);
  const fr = nT === 1 ? [0.72] : nT === 2 ? [0.55, 0.8] : nT === 3 ? [0.45, 0.68, 0.86] : [];
  let y = y0 + podH;
  const sh0 = y0 + podH, lk = [[ring, podH]];
  for (let k = 0; k <= fr.length; k++) {
    const yTop = k < fr.length ? sh0 + (top - sh0) * fr[k] : top;
    lk.push([shaft, yTop - y0]);
    const tint = (k === 0 ? base : mixCol(base, [1, 1, 1], 0.05 * k)).map((x) => (Math.floor(x * 255) + 0.5) / 255);
    ringWalls(g, shaft, y, yTop, y - sh0, tint, [sk, seed + k * 3, sf, sx], sb);
    ringWalls(gf, shaft, y, yTop, y - sh0, tint, [sk, seed + k * 3, sf, sx], sb);
    if (k < fr.length) {
      const wasNotch = shaft.length > 8;
      parapetFar(g, shaft, yTop, 1.1, mixCol(base, [0.85, 0.87, 0.9], 0.6), col('#9b978f'), seed);   // מדף נסיגה גבוה — מעקה פשוט גם מקרוב
      parapetFar(gf, shaft, yTop, 1.1, mixCol(base, [0.85, 0.87, 0.9], 0.6), col('#9b978f'), seed);
      shaft = offsetRing(shaft, -(wasNotch ? 1.6 : 2.0 + 0.5 * k));
    }
    y = yTop;
  }
  // ראש מגדל בגובה 80+ מ' — מעקה פשוט גם מקרוב (הפנים שלו לא נראים מהרחוב)
  parapetFar(g, shaft, top, 1.0, mixCol(base, [0.8, 0.83, 0.86], 0.6), col('#8f8b84'), seed);
  parapetFar(gf, shaft, top, 1.0, mixCol(base, [0.8, 0.83, 0.86], 0.6), col('#8f8b84'), seed);
  towerCrown(g, shaft, top, totalH, base, seed, b.id);
  towerCrown(gf, shaft, top, totalH, base, seed, b.id, true);
  void streetWall; void env;
  lk.push([offsetRing(shaft, -1.6), top - y0 + 8.3]);
  look(b.id, base, mixCol(base, [0.74, 0.76, 0.78], 0.82), 'flat', lk);
  return { top };
}

function towerCrown(g, ring, top, totalH, base, seed, id, far = false) {
  // נסיגה: שתי קומות זכוכית מוקטנות + חדר מכונות + תורן
  const inner = offsetRing(ring, -1.6);
  const glassCol = mixCol(base, [1, 1, 1], 0.12);
  const h1 = 7.4;
  // הגג של הבניין הראשי כבר עם מעקה; העטרה מעליו
  for (let i = 0; i < inner.length; i++) {
    const a = inner[i], c = inner[(i + 1) % inner.length];
    wall(g, a, c, top + 0.9, top + 0.9 + h1, 0, h1, Math.max(1, Math.round(edgeLen(a, c) / 1.6)), glassCol, [K.CURTAIN, seed + 3, 3.7, 0]);
  }
  const t2 = top + 0.9 + h1;
  parapetFar(g, inner, t2, 1.2, mixCol(base, [0.8, 0.83, 0.86], 0.6), col('#9a9a96'), seed);
  let cx = 0, cz = 0;
  for (const p of inner) { cx += p[0]; cz += p[1]; }
  cx /= inner.length; cz /= inner.length;
  const ct = hash1(id * 137 + 11);
  // פס אור LED סביב העטרה (חלק מהמגדלים)
  if (ct < 0.4) {
    const lc = col(pick(['#BFE6FF', '#FFFFFF', '#FFD9A0', '#9FE8DA', '#C9D2FF'], hash1(id * 13 + 1)));
    const o = offsetRing(inner, 0.06);
    for (let i = 0; i < o.length; i++) wall(g, o[i], o[(i + 1) % o.length], t2 - 1.6, t2 - 0.9, 0, 0.7, 1, lc, [K.LAMP, 0, 3, 0]);
  }
  if (ct > 0.72 && totalH > 95) {
    // צריח מחודד עם אור בקצה
    const sh = 16 + hash1(id * 7) * 18;
    g.cyl(cx, t2, cz, 1.5, 0.12, sh, far ? 4 : 8, col('#C9D3DA'), [K.PLAIN, 0, 3, 0], { noTop: true });
    g.box(cx, t2 + sh, cz, 0.5, 0.5, 0.5, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
  } else if (hash1(id * 3) < 0.55 || totalH > 140) {
    const mh = 6 + hash1(id) * 10 + (totalH > 140 ? 14 : 0);
    g.cyl(cx, t2, cz, 0.45, 0.2, mh, far ? 4 : 6, col('#C9D3DA'), [K.PLAIN, 0, 3, 0], far ? { noTop: true } : {});
    g.box(cx, t2 + mh, cz, 0.7, 0.7, 0.7, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
  } else {
    g.box(cx, t2, cz, 6, 5, 3.4, 0.3, col('#B9B6AF'), [K.LOUVER, seed, 3, 0]);
    g.box(cx + 2.4, t2 + 3.4, cz, 0.4, 0.4, 0.4, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
  }
}

// ---------- שכבת הפרטים (נבנית רק לאריחים קרובים) ----------
function details(g, info, env) {
  const { b, ring, y0, top, roof, st, base, seed, shop, streetWall } = info;
  const ringTop = info.ringTop || ring, wallTop = info.wallTop || top, A = info.A || {};
  const r = rngOf(b.id * 131 + 7);
  const n = ring.length;
  const flH = st.flH;
  const gH = info.groundH || 0;
  const floors = Math.max(1, Math.floor((wallTop - y0 - gH) / flH));
  const startY = y0 + gH;
  // קרניז בולט (רק קרוב; מרחוק — הפס המצויר בשיידר): בראש הקיר בגגות שטוחים (על הגוש העליון), ופס מעל קומת החנויות
  if (st.kind === K.PUNCHED && b.style !== 'farm') {
    const cc = mixCol(base, [1, 1, 1], 0.22);
    const ys = [];
    if (roof === 'flat') ys.push([top - 0.34, 0.3, 0.16, ringTop]);
    if (shop) ys.push([y0 + 4.4 - 0.06, 0.22, 0.2, ring]);
    for (const [yy, hh, dd, R] of ys) {
      for (let i = 0; i < R.length; i++) {
        const a = R[i], c = R[(i + 1) % R.length];
        const L = edgeLen(a, c);
        if (L < 1.6) continue;
        const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
        // r4: רק הפאות שרואים מהרחוב — חזית ותחתית (4 משולשים במקום 10)
        const e = dd - 0.04, o0 = [a[0] - ux * e + uz * dd, a[1] - uz * e - ux * dd], o1 = [c[0] + ux * e + uz * dd, c[1] + uz * e - ux * dd];
        wall(g, o0, o1, yy, yy + hh, 0, hh, 1, cc, [K.PLAIN, 0, 3, 0]);
        quadDir(g, [o0[0], yy, o0[1]], [o1[0], yy, o1[1]], [c[0], yy, c[1]], [a[0], yy, a[1]], false, mixCol(cc, [0, 0, 0], 0.35), [K.PLAIN, 0, 3, 0]);
      }
    }
  }
  entrance(g, info, env);
  if (info.lantern) for (const L of info.lantern) wallLantern(g, L);
  // תחתית הבליטה של הגג (מרזב) — רק מקרוב
  if (info.eave) eaves(g, ringTop, top, info.eave.tc, info.eave.gable);
  if (A.pilotis) { pilotisCols(g, ring, y0, gH, base); pilotisStuff(g, ring, y0, streetWall); }
  // פרגולה ליד חדר היציאה לגג (בתים מודרניים) וארובה בבתים עם רעפים
  const rY = info.roofY != null ? info.roofY : top;
  if (b.style === 'house' && roof === 'flat' && A.roofRoom && hash1(b.id * 151 + 3) < 0.5) pergola(g, ringTop, rY, seed);
  if ((roof === 'hip' || roof === 'gable') && (b.style === 'house' || b.style === 'villa' || b.style === 'fisher') && hash1(b.id * 43 + 2) < 0.35) {
    const [qx, qz] = centroid(ringTop), p = ringTop[1];
    g.box(qx + (p[0] - qx) * 0.35, top, qz + (p[1] - qz) * 0.35, 0.7, 0.7, info.roofTop - top + 0.6, 0, mixCol(base, [0.6, 0.5, 0.45], 0.3), [K.PLAIN, 0, 3, 0], { topCol: col('#3a3633') });
  }
  // מרפסות
  if (b.style === 'villa' && floors >= 2) {
    for (let i = 0; i < n; i++) {
      const a = ring[i], c = ring[(i + 1) % n];
      const L = edgeLen(a, c);
      if (L < 8) continue;
      if (st.bands ? (i % 2 === 1 && L < 20) : r() < 0.45) continue;
      const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
      const nx = uz, nz = -ux;
      const dep = st.bands ? 1.5 : 1.3;
      const w = st.bands ? L * 0.92 : b.style === 'villa' ? L * 0.6 : Math.min(L * 0.5, 4.2);
      const sx = (a[0] + c[0]) / 2 + nx * dep / 2, sz = (a[1] + c[1]) / 2 + nz * dep / 2;
      const ang = Math.atan2(uz, ux);
      const slabCol = mixCol(base, [1, 1, 1], 0.2);
      const rail = st.bands ? col('#EDEDE6') : b.style === 'villa' ? mixCol(base, [1, 1, 1], 0.3) : col('#3b4146');
      const offs = st.bands || b.style === 'villa' ? [0] : [-L * 0.25, L * 0.25];
      for (let f = 1; f < floors; f++) {
        const yy = startY + f * flH;
        for (const o of offs) {
          const px = sx + ux * o, pz = sz + uz * o;
          g.box(px, yy - 0.18, pz, w, dep, 0.18, ang, slabCol, [K.PLAIN, 0, 3, 0]);
          // מעקה: בבאוהאוס — קיר מלא לבן; אחרת — מעקה מתכת דק וזכוכית
          if (st.bands || b.style === 'villa') g.box(px + nx * (dep / 2 - 0.08), yy, pz + nz * (dep / 2 - 0.08), w, 0.16, 1.05, ang, rail, [K.PLAIN, 0, 3, 0]);
          else {
            g.box(px + nx * (dep / 2 - 0.03), yy + 0.95, pz + nz * (dep / 2 - 0.03), w, 0.06, 0.06, ang, rail, [K.PLAIN, 0, 3, 0]);
            g.box(px + nx * (dep / 2 - 0.03), yy, pz + nz * (dep / 2 - 0.03), w, 0.04, 0.95, ang, col('#5d6b73'), [K.GLASS, seed, 3, 0], { noTop: true });
          }
        }
      }
    }
  }
  // דודי שמש ומזגנים על גגות שטוחים (מגורים)
  if (roof === 'flat' && (b.use === 'residential' || b.use === 'mixed') && b.style !== 'tower' && b.style !== 'glass') {
    const inner = offsetRing(ringTop, -1.2);
    let [cx, cz] = centroid(inner);
    if (A.roofRoom) { const q = ringTop[2 % ringTop.length]; cx += (q[0] - cx) * 0.25; cz += (q[1] - cz) * 0.25; }
    const ang = Math.atan2(ringTop[1][1] - ringTop[0][1], ringTop[1][0] - ringTop[0][0]);
    const cnt = Math.min(6, 1 + Math.floor((info.b.floors || 2) / 2));
    const ux = Math.cos(ang), uz = Math.sin(ang);
    for (let k = 0; k < cnt; k++) {
      const o = (k - (cnt - 1) / 2) * 2.2;
      const px = cx + ux * o, pz = cz + uz * o;
      // קולט שמש משופע + דוד לבן
      const tilt = 0.6;
      const L = 2.0, W = 1.0;
      const p1 = [px - uz * 0.5 - ux * W / 2, rY + 0.35, pz + ux * 0.5 - uz * W / 2];
      const p2 = [px - uz * 0.5 + ux * W / 2, rY + 0.35, pz + ux * 0.5 + uz * W / 2];
      const p3 = [p2[0] + uz * L * Math.cos(tilt), rY + 0.35 + L * Math.sin(tilt) * 0.6, p2[2] - ux * L * Math.cos(tilt)];
      const p4 = [p1[0] + uz * L * Math.cos(tilt), rY + 0.35 + L * Math.sin(tilt) * 0.6, p1[2] - ux * L * Math.cos(tilt)];
      g.quadAuto(p1, p2, p3, p4, col('#20344a'), [K.CURTAIN, 9, 0.5, 1]);
      g.quadAuto(p1, p4, p3, p2, col('#9aa0a4'), [K.PLAIN, 0, 3, 0]);
      g.cyl(p4[0] + uz * 0.4, rY, p4[2] - ux * 0.4, 0.3, 0.3, 1.6, 6, col('#ECECEA'), [K.PLAIN, 0, 3, 0]);
    }
    if (r() < 0.7) g.box(cx - uz * 3, rY, cz + ux * 3, 1.0, 0.7, 0.8, ang, col('#D9D9D6'), [K.LOUVER, 0, 3, 0]);
  }
  // מזגנים על הקירות (מגורים)
  if ((b.style === 'apartment' || b.style === 'stone' || b.style === 'white') && floors >= 2) {
    for (let i = 0; i < n; i++) {
      if (i === streetWall) continue;
      const a = ring[i], c = ring[(i + 1) % n];
      const L = edgeLen(a, c);
      if (L < 6) continue;
      const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
      const ang = Math.atan2(uz, ux);
      const bays = Math.max(1, Math.round(L / st.bay));
      // (r7-roads) בלי מזגנים בקומת הקרקע: בגובה הברך, בולטים 65 ס"מ אל המדרכה ואל פתחי חנויות
      for (let f = gH ? 0 : 1; f < floors; f++) for (let k = 0; k < bays; k++) {
        if (hash1(b.id * 977 + i * 131 + f * 17 + k) > 0.16) continue;
        const t = (k + 0.86) / bays;
        const px = a[0] + (c[0] - a[0]) * t + uz * 0.35, pz = a[1] + (c[1] - a[1]) * t - ux * 0.35;
        const by = startY + f * flH + 0.25, Q = (u, v) => [px + ux * u + uz * v, pz + uz * u - ux * v], ac = col('#E4E4E0'), lp = [K.LOUVER, 0, 3, 0];
        const q0 = Q(-0.4, -0.3), q1 = Q(0.4, -0.3), q2 = Q(0.4, 0.3), q3 = Q(-0.4, 0.3);   // r4: בלי הגב הצמוד לקיר
        wall(g, q3, q2, by, by + 0.55, 0, 0.55, 1, ac, lp); wall(g, q0, q3, by, by + 0.55, 0, 0.55, 1, ac, lp); wall(g, q2, q1, by, by + 0.55, 0, 0.55, 1, ac, lp);
        quadDir(g, [q0[0], by, q0[1]], [q1[0], by, q1[1]], [q2[0], by, q2[1]], [q3[0], by, q3[1]], false, mixCol(ac, [0, 0, 0], 0.4), [K.PLAIN, 0, 3, 0]);
      }
    }
  }
  // סוכך מעל החנות
  if (shop && streetWall >= 0 && b.style !== 'tower' && b.style !== 'glass') {
    const a = ring[streetWall], c = ring[(streetWall + 1) % n];
    const L = edgeLen(a, c);
    if (L > 5 && r() < 0.75) {
      const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
      const nx = uz, nz = -ux;
      const AW = ['#1F8A70', '#C8312B', '#2F5873', '#C98E4B', '#6E1F2B', '#E9DFC8', '#2AA6B8'];
      // גרסה 2: הסוכך בצבע המותג של החנות (shops.js) — הצבע העמוק למעלה, פס השוליים בצבע ההדגשה
      const bm = brandMeta(brandFor(b.id));
      const pickAw = AW[Math.floor(r() * AW.length)];
      const ac = col((bm && bm.colors && bm.colors.deep) || pickAw);
      const fringe = bm && bm.colors && bm.colors.accent ? col(bm.colors.accent) : mixCol(ac, [1, 1, 1], 0.1);
      const w = Math.min(L * 0.85, 12);
      const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      // בעיר העתיקה (stone) החנות היא קשת אבן עד ~3.9 מ' (materials.js): סוכך ב-2.6–3.2 מ' חצה את פתח הקשת ונראה
      // מרחף מול החלל (דוח GPU, s3) — שם הסוכך מעל הקשת, צר יותר
      const arch = b.style === 'stone';
      const d = arch ? 1.2 : 1.6, yA = y0 + (arch ? 4.3 : 3.2), yB = y0 + (arch ? 3.85 : 2.6);
      const p1 = [mx - ux * w / 2 + nx * 0.05, yA, mz - uz * w / 2 + nz * 0.05];
      const p2 = [mx + ux * w / 2 + nx * 0.05, yA, mz + uz * w / 2 + nz * 0.05];
      const p3 = [mx + ux * w / 2 + nx * d, yB, mz + uz * w / 2 + nz * d];
      const p4 = [mx - ux * w / 2 + nx * d, yB, mz - uz * w / 2 + nz * d];
      // (r4-gfx-streets) סוכך בד מפוספס (הפסים בשיידר — K.AWNING), עם צדדים סגורים
      const ns = Math.max(3, Math.round(w / 0.9)), aT = [K.AWNING, 0, 3, 0], aU = [K.AWNING, 0, 3, 1];
      const wc = [Math.max(ac[0], 0.03), Math.max(ac[1], 0.03), Math.max(ac[2], 0.03)];
      g.quadAuto(p1, p4, p3, p2, wc, aT, [0, 0], [0, 1], [ns, 1], [ns, 0]);
      g.quadAuto(p1, p2, p3, p4, wc, aU);
      g.triAuto(p1, [p1[0], yB, p1[2]], p4, wc, aU); g.triAuto(p1, p4, [p1[0], yB, p1[2]], wc, aU);
      g.triAuto(p2, [p2[0], yB, p2[2]], p3, wc, aU); g.triAuto(p2, p3, [p2[0], yB, p2[2]], wc, aU);
      // שוליים
      g.quadAuto(p4, [p4[0], yB - 0.35, p4[2]], [p3[0], yB - 0.35, p3[2]], p3, wc, aT, [0, 1], [0, 1.3], [ns, 1.3], [ns, 1]);
      g.quadAuto([p4[0], yB - 0.35, p4[2]], [p4[0], yB - 0.4, p4[2]], [p3[0], yB - 0.4, p3[2]], [p3[0], yB - 0.35, p3[2]], fringe, [K.PLAIN, 0, 3, 0]);
    }
  }
}

// ---------- כניסה לבניין (r3-buildings-gfx): דלת במסגרת, גגון, מדרגה, מנורה שנדלקת בלילה ושלט מספר ----------
// בתים — דלת עץ צבועה; בנייני מגורים — דלת זכוכית כפולה (או בחדר המדרגות הבולט / בלובי של קומת העמודים);
// משרדים ומגדלים — כניסת זכוכית רחבה עם גגון גדול ותאורה מתחתיו. (מחסנים — בלי: חיסכון בקריאות ציור בנמל.)
// נקודת חיבור למכונות אחרות (חנוכייה בחלון/בכניסה וכו'): env.entrances — {bid, x, y, z, nx, nz, ang, w, h, use, style}
const DOORS = ['#7A5232', '#8C6238', '#3F6B52', '#3F5F8F', '#7D8286', '#8F3E32', '#9A6A3E', '#2F7391'];
/** איפה דלת הכניסה של הבניין ומה המידות שלה, או null. משמש גם את הפנים (rooms/lobby.place.js) */
export function entrancePose(info) {
  const { b, ring, shop, streetWall } = info;
  const A = info.A || {};
  if (streetWall < 0) return null;
  const tall = b.style === 'tower' || b.style === 'glass' || b.style === 'office';
  // מחסנים ואולמות: בלי (לא היו להם פרטים קרובים — כניסה הייתה מוסיפה רשת וקריאת ציור לאריח בנמל)
  if (b.style === 'warehouse' || b.style === 'shed' || b.style === 'hangar' || b.style === 'hall' || b.style === 'farm' || b.style === 'villa') return null;
  if (shop && !tall) return null;                       // חזית חנויות — הדלת שלה מתחת לשלט (inside/doorway.js)
  const n = ring.length;
  let a = ring[streetWall], c = ring[(streetWall + 1) % n];
  if (A.pilotis) { const inner = offsetRing(ring, -1.5); a = inner[streetWall]; c = inner[(streetWall + 1) % n]; }
  const L = edgeLen(a, c);
  if (L < 3) return null;
  const small = b.style === 'house' || b.style === 'fisher', ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, t = small ? 0.5 + (hash1(b.id * 47 + 1) - 0.5) * 0.5 : 0.5;
  const px = info.stair ? info.stair.x : a[0] + (c[0] - a[0]) * t, pz = info.stair ? info.stair.z : a[1] + (c[1] - a[1]) * t;
  return { px, pz, ux, uz, nx: uz, nz: -ux, L, tall, w: tall ? Math.min(3.2, L * 0.3) : small ? 1.0 : 1.5, dh: tall ? 3.2 : small ? 2.2 : 2.45 };
}
function entrance(g, info, env) {
  const { b, y0, seed, shop } = info, A = info.A || {}, E = entrancePose(info);
  if (!E) return;
  const { px, pz, ux, uz, nx, nz, L, tall, w, dh } = E, ind = false;
  const off = 0.04, ang = Math.atan2(uz, ux);
  const P = (u, v) => [px + ux * u + nx * v, pz + uz * u + nz * v];
  const p1 = P(-w / 2, off), p2 = P(w / 2, off);
  // הדלת
  if (ind) wall(g, p1, p2, y0, y0 + dh, 0, dh, 1, col('#9AA0A4'), [K.LOUVER, 0, 3, 0]);
  else if (tall || b.style === 'apartment' || b.style === 'white') wall(g, p1, p2, y0, y0 + dh, 0, dh, tall ? 4 : 2, col('#33434E'), [K.GLASS, seed + 5, dh, 20]);   // 20 — מבואה מוארת בלילה
  else {
    // דלת עץ סגורה: כנף אחת, שני פנלים, ידית ומזוזה (r8-doors: הדלת הכהה עם הצוהר נראתה כמו פתח)
    const dc = col(DOORS[Math.floor(hash1(b.id * 59 + 3) * DOORS.length)]), pc = mixCol(dc, [1, 1, 1], 0.16), at = (u0, u1, v0, v1, o, c) => wall(g, P(u0, o), P(u1, o), y0 + v0, y0 + v1, 0, 1, 1, c, [K.PLAIN, 0, 3, 0]), m = w / 2 - 0.16;
    wall(g, p1, p2, y0, y0 + dh, 0, dh, 1, dc, [K.PLAIN, 0, 3, 0]);
    at(-m, m, 0.22, dh * 0.42, off + 0.015, pc); at(-m, m, dh * 0.52, dh - 0.2, off + 0.015, pc);
    at(w / 2 - 0.13, w / 2 - 0.04, 0.94, 1.1, off + 0.05, col('#D9C27A'));
    at(-w / 2 - 0.1, -w / 2 - 0.055, dh * 0.62, dh * 0.62 + 0.15, off + 0.03, col('#C9CDD0'));
  }
  // מסגרת: משקוף ומזוזות
  const fc = ind ? col('#6E757A') : tall ? col('#2A2F33') : mixCol(info.base, [1, 1, 1], 0.35);
  // (חסכוני במשולשים: משטחים בודדים במקום תיבות — שכבת הפרטים צפופה בעיר העתיקה)
  wall(g, P(-w / 2 - 0.15, 0.02), P(w / 2 + 0.15, 0.02), y0, y0 + dh + 0.15, 0, 1, 1, fc, [K.PLAIN, 0, 3, 0]);
  let q;
  // גגון
  const lampC = col('#FFE2B0');
  const porch = A.porch && (info.bestD == null || info.bestD > 3.2) && L > 7;
  const hasCanopy = !porch && (tall || ind || b.style === 'apartment' || b.style === 'white' || hash1(b.id * 41 + 9) < 0.6);
  if (porch) {
    // מרפסת כניסה מקורה: גג משופע (רעפים/עץ) על עמודים, רצפת אבן
    const pw = Math.min(L * 0.6, 6.5), pd = 2.2, yA = y0 + 2.75, yB = y0 + 2.35;
    const tc = hash1(b.id * 3 + 1) < 0.6 ? col(pick(PAL.terracotta, hash1(b.id * 5))) : col('#8B6B4A');
    const a1 = P(-pw / 2, 0.05), a2 = P(pw / 2, 0.05), b2 = P(pw / 2, pd), b1 = P(-pw / 2, pd);
    g.quadAuto([a1[0], yA, a1[1]], [b1[0], yB, b1[1]], [b2[0], yB, b2[1]], [a2[0], yA, a2[1]], tc, [K.TILES, seed + 7, 3, 0], [0, 0], [0, pd], [pw, pd], [pw, 0]);
    g.quadAuto([a1[0], yA - 0.05, a1[1]], [a2[0], yA - 0.05, a2[1]], [b2[0], yB - 0.05, b2[1]], [b1[0], yB - 0.05, b1[1]], mixCol(tc, [0.2, 0.18, 0.16], 0.5), [K.PLAIN, 0, 3, 0]);
    const postC = col('#EDE8DE');
    for (const u of [-pw / 2 + 0.15, 0, pw / 2 - 0.15]) { if (u === 0 && pw < 5) continue; const qq = P(u, pd - 0.15); g.box(qq[0], y0, qq[1], 0.16, 0.16, yB - y0, ang, postC, [K.PLAIN, 0, 3, 0], { noTop: true }); }
    slab(g, P, -pw / 2, pw / 2, 0, pd, y0 - 0.2, 0.2, col('#C9BFAE'), false);
  }
  if (hasCanopy) {
    const cw = tall ? Math.min(L * 0.6, w + 4) : w + 1.0, cd = tall ? 2.8 : ind ? 1.2 : 1.2, ch = tall ? 0.32 : 0.12;
    const cy = tall && shop ? y0 + 4.5 : y0 + dh + (tall ? 0.7 : 0.3); // במגדל עם חנות: מעל השלט שלה (3.35–4.35 מ'), ולא לפניו
    const cc = tall ? col('#8C979E') : ind ? col('#7F8C8D') : b.style === 'house' && hash1(b.id * 7) < 0.4 ? col(pick(PAL.terracotta, hash1(b.id))) : mixCol(info.base, [1, 1, 1], 0.25);
    slab(g, P, -cw / 2, cw / 2, 0.02, cd, cy, ch, cc, true);
    // תאורה מתחת לגגון (מגדלים) — שתי נורות
    if (tall) for (const u of [-cw * 0.3, cw * 0.3]) { const a1 = P(u - 0.3, cd * 0.4), a2 = P(u + 0.3, cd * 0.4), b2 = P(u + 0.3, cd * 0.7), b1 = P(u - 0.3, cd * 0.7); quadDir(g, [a1[0], cy - 0.02, a1[1]], [a2[0], cy - 0.02, a2[1]], [b2[0], cy - 0.02, b2[1]], [b1[0], cy - 0.02, b1[1]], false, lampC, [K.LAMP, 0, 3, 0]); }
  }
  // מנורת קיר ליד הדלת (בלילה זוהרת)
  if (!tall) { const lw = ind ? 0.25 : 0.09, lh = ind ? 0.22 : 0.28, ly = y0 + dh - 0.35, u = w / 2 + 0.42; wall(g, P(u - lw, 0.12), P(u + lw, 0.12), ly, ly + lh, 0, 1, 1, lampC, [K.LAMP, 0, 3, 0]); }
  // מדרגה
  if (!ind) { const a1 = P(-w / 2 - 0.35, 0.02), a2 = P(w / 2 + 0.35, 0.02), b2 = P(w / 2 + 0.35, 0.87), b1 = P(-w / 2 - 0.35, 0.87); quadDir(g, [a1[0], y0, a1[1]], [a2[0], y0, a2[1]], [b2[0], y0, b2[1]], [b1[0], y0, b1[1]], true, col('#BDB6AA'), [K.PLAIN, 0, 3, 0]); }
  // שלט מספר הבית (כחול, כמו בעיר אמיתית) — מגורים
  if (!tall && !ind) wall(g, P(-w / 2 - 0.72, 0.03), P(-w / 2 - 0.38, 0.03), y0 + 1.9, y0 + 2.12, 0, 1, 1, col('#1F4E9A'), [K.PLAIN, 0, 3, 0]);
  void q;
  if (env) (env.entrances || (env.entrances = [])).push({ bid: b.id, x: px + nx * 0.3, y: y0, z: pz + nz * 0.3, nx, nz, ang, w, h: dh, use: b.use, style: b.style });
}

// פנס קיר מברזל (העיר העתיקה): זרוע מהקיר, גוף פנס כהה וזכוכית זוהרת (K.LAMP — רק בלילה)
function wallLantern(g, L) {
  const ang = Math.atan2(L.uz, L.ux), dk = col('#26292A');
  g.beam(L.x - L.nx * 0.55, L.y + 0.45, L.z - L.nz * 0.55, L.x, L.y + 0.45, L.z, 0.06, dk, [K.PLAIN, 0, 3, 0]);
  g.box(L.x, L.y - 0.02, L.z, 0.24, 0.24, 0.42, ang, col('#FFD9A0'), [K.LAMP, 0, 3, 0], { topCol: dk, topPar: [K.PLAIN, 0, 3, 0] });
}

// פרגולה מעץ על הגג, ליד חדר היציאה
function pergola(g, ring, top, seed) {
  const [cx, cz] = centroid(ring), p = ring[2 % ring.length];
  const x = cx + (p[0] - cx) * 0.2, z = cz + (p[1] - cz) * 0.2;
  const ang = Math.atan2(ring[1][1] - ring[0][1], ring[1][0] - ring[0][0]);
  let s0 = Infinity; for (let i = 0; i < ring.length; i++) s0 = Math.min(s0, edgeLen(ring[i], ring[(i + 1) % ring.length]));
  const W = Math.min(4, s0 * 0.4), D = Math.min(3.2, s0 * 0.35);
  if (W < 1.8) return;
  const wc = hash1(seed * 3 + 1) < 0.5 ? col('#8B6B4A') : col('#E8E4DA');
  const c = Math.cos(ang), s = Math.sin(ang);
  const at = (u, v) => [x + u * c - v * s, z + u * s + v * c];
  for (const [u, v] of [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]]) { const q = at(u, v); g.box(q[0], top, q[1], 0.12, 0.12, 2.4, ang, wc, [K.PLAIN, 0, 3, 0], { noTop: true }); }
  for (let k = 0; k < 4; k++) {
    const v = -D / 2 + (k + 0.5) * D / 4, a1 = at(-W / 2 - 0.2, v - 0.05), a2 = at(W / 2 + 0.2, v - 0.05), b2 = at(W / 2 + 0.2, v + 0.05), b1 = at(-W / 2 - 0.2, v + 0.05), y = top + 2.5;
    quadDir(g, [a1[0], y, a1[1]], [a2[0], y, a2[1]], [b2[0], y, b2[1]], [b1[0], y, b1[1]], true, wc, [K.PLAIN, 0, 3, 0]);
    quadDir(g, [a1[0], y - 0.1, a1[1]], [a2[0], y - 0.1, a2[1]], [b2[0], y - 0.1, b2[1]], [b1[0], y - 0.1, b1[1]], false, wc, [K.PLAIN, 0, 3, 0]);
  }
}
