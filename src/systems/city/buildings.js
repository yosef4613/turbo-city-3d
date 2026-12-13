// הבניינים: שחול לפי המצולע והגובה, בסגנון לפי הרובע (תנ"ך העיצוב, סעיף 15): אבן וגגות רעפים בעתיקה, זכוכית במרכז,
// לבן "באוהאוס" במרינה, בתים עם רעפים בפרברים, וילות לבנות בגבעות, פח ומכולות בנמל.
// החלונות — בשיידר (materials.js). פרטים קרובים (מרפסות, דודי שמש, מזגנים, סוככים) — בשכבת "detail" שנבנית לפי מרחק.
// סבב 4 (מהירות): כל בניין נבנה פעמיים — מלא בשכבה 'bld', ומפושט בשכבה 'bldFar' (לאריחים רחוקים, index.js):
// אותם קירות ואותו שיידר (אותם חלונות ביום ובלילה), בלי מה שקטן מפיקסל מרחוק — היסודות נמתחים לתוך הקיר,
// המעקה על הגג (שלוש פאות לכל צלע) הופך לפס אחד והגג עולה לגובה הקופינג. (תחתית המרזב נשארת — היא סוגרת את הגג
// במפת הצל: הרשת המפושטת משמשת גם כמטילת הצל הקרובה ב-low.)
import { Geo, col, mixCol, hash1, rngOf } from './geo.js';
import { K } from './materials.js';
import { brandFor, brandMeta } from './brands.js';

// לוח הצבעים (15.1)
const PAL = {
  white: ['#F4F1EA', '#EFE6D2', '#F2EEE6', '#E9E4DA'],
  sand: ['#E0C9A2', '#D6BF94', '#DEC6A0', '#CFB689'],
  stone: ['#D2B98E', '#DCC69E', '#C9AE80', '#D6BF94', '#C4A676'],
  cream: ['#EFE6D2', '#F4F1EA', '#E8DCC2', '#E6D3B3', '#F1E4C9'],
  ochre: ['#C98E4B', '#D8A866', '#E0B987'],
  terracotta: ['#B5523B', '#C0643F', '#9E4430', '#B85A40'],
  greyRoof: ['#6E6A66', '#7D756C', '#5E5A57'],
  glass: ['#3E6E8E', '#2F5873', '#36627E', '#4A7A8F', '#2E6A78', '#57708A'],
  concrete: ['#CFCBC4', '#C9C3B8', '#D8D3CA', '#BDB8B0'],
  metal: ['#A9B1B7', '#8E9BA3', '#C2C6C4', '#7F8C8D', '#B9B19F', '#6F8FA6'],
  hall: ['#2F7FD1', '#E06A1A', '#1F8A70', '#C8312B', '#AEB4BA'],
  fisher: ['#F4F1EA', '#F4F1EA', '#EFE6D2', '#E9F1F4', '#F2E7C9'],
  farm: ['#8E3B2A', '#A0522D', '#7B4A2A', '#E6D3B3'],
  // טיח ים־תיכוני (סבב הפרברים): גוונים חיוורים — "כל רובע 2–4 סגנונות", לא קרקס
  peach: ['#EBCDB6', '#E6C3A7', '#EFD5C0'],
  paleYellow: ['#EEDFB2', '#F1E5BF', '#E8D7A2'],
  ochreLight: ['#E0BE8C', '#DAB27C', '#E6C99D'],
  blueGrey: ['#DCE4E2', '#D0DCDC', '#E3E8E3', '#C9D7D8'],
  jerusalem: ['#DCC79C', '#D4BF90', '#E3D0A8', '#D9C291'],
};
// פלטות לפי רובע/סגנון: [שם פלטה, משקל]
const DPAL = {
  'suburbs|house': [['cream', 3], ['peach', 2], ['paleYellow', 1.6], ['white', 2], ['sand', 1.4]],
  'suburbs|apartment': [['cream', 3], ['sand', 2], ['jerusalem', 2], ['peach', 1.2]],
  'hills|villa': [['white', 4], ['jerusalem', 3], ['sand', 1.5], ['cream', 1.5]],
  'island|fisher': [['white', 4.5], ['blueGrey', 3], ['paleYellow', 1.4], ['peach', 1.1]],
  'marina|white': [['white', 5], ['cream', 2.5], ['blueGrey', 1.5], ['sand', 1]],
  'oldtown|stone': [['stone', 6], ['jerusalem', 3], ['ochreLight', 0.7]],
  'oldtown|house': [['jerusalem', 1], ['ochreLight', 1]],
  'port_airport|house': [['cream', 1], ['sand', 1]],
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
  warehouse: { kind: K.METAL, bay: 0.6, flH: 4, roof: 'low', pal: 'metal', ex: 1 },
  hall: { kind: K.LOUVER, bay: 4, flH: 5, roof: 'low', pal: 'hall', ex: 0 },
  fisher: { kind: K.PUNCHED, bay: 2.6, flH: 2.9, roof: 'flat', pal: 'fisher', ex: 1.4 },
  farm: { kind: K.PUNCHED, bay: 3.2, flH: 3.2, roof: 'hip', pal: 'farm', ex: 0.35 },
  hangar: { kind: K.METAL, bay: 0.7, flH: 6, roof: 'arch', pal: 'metal', ex: 0 },
  shed: { kind: K.METAL, bay: 0.6, flH: 3, roof: 'low', pal: 'metal', ex: 0 },
};
// בנייני ציון מטופלים ב-landmarks.js
export const LANDMARK_STYLES = new Set(['garage', 'showroom', 'radio', 'civic', 'hospital', 'firehouse', 'mall', 'marina', 'terminal',
  'control_tower', 'stadium', 'lighthouse', 'gas', 'containers',
  'skytower', 'skylobby', 'souk', 'twin', 'dome', 'wheel']); // מגדל הרקיע, ביתן המבקרים, מבני השוק סביב האגם, התאומים, כיפת המוזיאון והגלגל — skytower/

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
export function wall(g, a, b, y0, y1, v0, v1, bays, colr, par) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L = Math.hypot(dx, dz) || 1;
  g.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [dz / L, 0, -dx / L], colr,
    [bays, v0], [0, v0], [0, v1], [bays, v1], par);
}
// מצולע אופקי (קמור או כמעט) כמניפה — פונה למעלה
export function flatPoly(g, ring, y, colr, par) {
  for (let i = 1; i + 1 < ring.length; i++) {
    const a = ring[0], b = ring[i], c = ring[i + 1];
    // טבעת חיובית: (a, c, b) פונה למעלה
    g.tri([a[0], y, a[1]], [c[0], y, c[1]], [b[0], y, b[1]], [0, 1, 0], colr, [a[0], a[1]], [c[0], c[1]], [b[0], b[1]], par);
  }
}
// הזזת הטבעת החוצה/פנימה (d>0 החוצה) — לכל פינה, חיתוך הקווים המוזזים
export function offsetRing(ring, d) {
  const n = ring.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = ring[(i - 1 + n) % n], c = ring[i], q = ring[(i + 1) % n];
    const e1x = c[0] - p[0], e1z = c[1] - p[1], l1 = Math.hypot(e1x, e1z) || 1;
    const e2x = q[0] - c[0], e2z = q[1] - c[1], l2 = Math.hypot(e2x, e2z) || 1;
    const n1x = e1z / l1, n1z = -e1x / l1, n2x = e2z / l2, n2z = -e2x / l2;
    let mx = n1x + n2x, mz = n1z + n2z; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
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
const nrm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

// גג ארבע־שיפועים על מרובע (טבעת חיובית): מחזיר את גובה הרכס
function hipRoof(g, ring, y, rh, colr, par, over = 0.45) {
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
  // תחתית הבליטה (מרזב) — כהה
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

const edgeLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/**
 * בונה את כל הבניינים הרגילים.
 * env: { H(x,z), geo(x,z,layer) → Geo, detail(x,z,fn), roadDist(x,z) → {dist, x, z}|null, addCollider(box, tris), addSign(sign) }
 */
export function buildBuildings(world, env) {
  const out = [];
  for (const b of world.buildings || []) {
    if (!b.poly || b.poly.length < 3) continue;
    if (LANDMARK_STYLES.has(b.style) && b.style !== 'containers') continue; // landmarks.js
    if (b.style === 'containers') continue;
    try { out.push(buildOne(b, env)); } catch (e) { /* בניין פגום — מדלגים */ }
  }
  return out;
}

function buildOne(b, env) {
  const ring = normRing(b.poly);
  const n = ring.length;
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= n; cz /= n;
  const r = rngOf(b.id * 7919 + 13);
  const st = STYLE[b.style] || STYLE.house;
  const g = env.geo(cx, cz, 'bld');
  const gf = env.geo(cx, cz, 'bldFar');
  // גובה הקרקע בפינות
  let gMin = Infinity, gMax = -Infinity;
  for (const p of ring) { const h = env.H(p[0], p[1]); if (h < gMin) gMin = h; if (h > gMax) gMax = h; }
  const yb = gMin - 0.6, y0 = gMax + 0.05;
  const seed = (b.id % 997) * 7;
  // צבע
  let pal = st.pal;
  const dl = DPAL[b.district + '|' + b.style] || (b.style === 'house' ? DPAL['suburbs|house'] : b.style === 'apartment' ? DPAL['suburbs|apartment']
    : b.style === 'villa' ? DPAL['hills|villa'] : b.style === 'fisher' ? DPAL['island|fisher'] : b.style === 'white' ? DPAL['marina|white'] : b.style === 'stone' ? DPAL['oldtown|stone'] : null);
  if (dl) pal = pickPal(dl, hash1(b.id * 17 + 3));
  if (b.style === 'office' && r() < 0.35) pal = 'sand';
  let base = col(pick(PAL[pal], r()));
  const jitter = 0.94 + r() * 0.1;
  base = base.map((x) => x * jitter);
  // גג
  let roof = st.roof;
  if (roof === 'mix') roof = r() < 0.62 && n === 4 ? 'hip' : 'flat';
  if (roof === 'hip' && n !== 4) roof = 'flat';
  // גגות רעפים: וילות קטנות, בתי האי (דייגים) ובתי הפרברים — רובם עם רעפים; השאר שטוחים עם מעקה
  let short0 = Infinity, long0 = 0;
  for (let i = 0; i < n; i++) { const L = edgeLen(ring[i], ring[(i + 1) % n]); short0 = Math.min(short0, L); long0 = Math.max(long0, L); }
  const rr = hash1(b.id * 29 + 11);
  if (roof === 'villa') roof = n === 4 && (rr < 0.45 || (long0 < 18 && rr < 0.7)) ? 'hip' : 'flat';
  if (b.style === 'fisher' && n === 4 && long0 < 22 && rr < 0.58) roof = 'hip';
  if (b.style === 'house' && rr < 0.1) roof = 'flat';
  let short = Infinity;
  for (let i = 0; i < n; i++) short = Math.min(short, edgeLen(ring[i], ring[(i + 1) % n]));
  const totalH = Math.max(3, b.h);
  // רכס: לא גבוה מכדי שהקיר יישאר ≥ 2.6 — כך גובה הגג העליון (וההתנגשות) = הגובה המקורי
  let roofH = roof === 'hip' ? Math.min(3.2, Math.max(1.4, short * 0.28)) : roof === 'arch' ? Math.min(10, short * 0.2) : roof === 'low' ? 1.2 : 0;
  if (roof === 'hip' && b.style !== 'house') roofH = Math.max(1.0, Math.min(roofH, totalH - 2.6)); // בבתים — הרכס כמו קודם (ההתנגשות לא משתנה)
  const wallH = Math.max(2.6, totalH - (roof === 'hip' ? roofH : roof === 'arch' ? roofH * 0.8 : 0) - (roof === 'flat' ? 0.9 : 0));
  const top = y0 + wallH;
  // הקיר הפונה לרחוב (לחנויות ולשלט)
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
  // מגורים מעורבים ליד כבישים: חלק מבנייני הדירות מקבלים חזית חנויות בקומת הקרקע (מראה בלבד — בלי שלט/מותג)
  const store = shop || ((b.style === 'apartment' || b.style === 'white' || b.style === 'stone') && (b.floors || 0) >= 3 && bestD < 9 && hash1(b.id * 53 + 1) < 0.4);
  const groundH = store ? 4.4 : 0;
  let ex = st.ex || 0;
  if (b.style === 'glass') ex = Math.floor(r() * 4);
  if (b.style === 'tower') ex = [0, 1, 2, 2][Math.floor(r() * 4)];
  const kind = st.kind;
  if (b.style === 'tower' && n === 4) {
    const t = towerMass(g, gf, b, ring, y0, yb, totalH, base, seed, ex, r, env, streetWall);
    const info = { b, ring, cx, cz, y0, top: t.top, roof: 'flat', roofTop: t.top + 1, st, base, seed, shop: false, streetWall, pal };
    env.detail(cx, cz, (dg) => details(dg, info));
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    env.addCollider({ minX, maxX, minZ, maxZ, h: t.top + 1 - gMin, id: b.id, y0: yb, y1: t.top + 1 }, ring);
    return info;
  }
  const plinthCol = mixCol(base, [0.35, 0.33, 0.3], 0.35);
  for (let i = 0; i < n; i++) {
    const a = ring[i], c = ring[(i + 1) % n];
    const L = edgeLen(a, c);
    const bays = Math.max(1, Math.round(L / st.bay));
    const wk = L < 1.6 ? K.PLAIN : kind;
    // יסודות (מרחוק: הקיר עצמו יורד עד yb — בשיידר קואורדינטה שלילית = יסוד כהה בלי חלונות)
    if (y0 - yb > 0.05) wall(g, a, c, yb, y0, -(y0 - yb), 0, bays, plinthCol, [K.PLAIN, seed, st.flH, 0]);
    if (store && (i === streetWall || (shop && bestD < 12 && L > 8 && i !== streetWall && hash1(b.id * 31 + i) < 0.3))) {
      const sb = Math.max(1, Math.round(L / 4.5));
      const sc = b.style === 'stone' ? base : mixCol(base, [0.25, 0.25, 0.26], 0.25), sp = [K.STORE, seed + i * 13 + 5, 4.4, b.style === 'stone' ? 1 : 0];
      const up = [wk, seed + i * 13, st.flH, wk === K.PUNCHED ? ex + 10 : ex];
      wall(g, a, c, y0, y0 + groundH, 0, groundH, sb, sc, sp);
      // ex + 10: קטע עליון מעל חנויות (בשיידר — בלי פס יסוד/לכלוך תחתון, וקומה 0 היא כבר קומה א׳)
      wall(g, a, c, y0 + groundH, top, 0, top - y0 - groundH, bays, base, up);
      wall(gf, a, c, yb, y0 + groundH, -(y0 - yb), groundH, sb, sc, sp);
      wall(gf, a, c, y0 + groundH, top, 0, top - y0 - groundH, bays, base, up);
    } else {
      wall(g, a, c, y0, top, 0, top - y0, bays, base, [wk, seed + i * 13, st.flH, ex]);
      wall(gf, a, c, yb, top, -(y0 - yb), top - y0, bays, base, [wk, seed + i * 13, st.flH, ex]);
    }
  }
  // פסי מרפסות "באוהאוס" (לבן): בליטה אופקית לכל קומה בצלע הארוכה
  let roofTop = top;
  const roofCol = col(pick(PAL.concrete, r()), 0.9);
  if (roof === 'flat') {
    flatPoly(g, offsetRing(ring, -0.27), top, roofCol, [K.ROOF, seed, 3, 0]);
    // קופינג: בהיר; באי ובמרינה לפעמים כחול/תכלת (מסגרת ים־תיכונית)
    const capCol = (b.style === 'fisher' || b.style === 'white') && hash1(b.id * 7 + 5) < 0.35 ? col(pick(['#3C7FA8', '#2F6E96', '#5C9BB8'], hash1(b.id))) : mixCol(base, [1, 1, 1], 0.15);
    parapet(g, ring, top, 0.9, base, capCol);
    parapetFar(gf, ring, top, 0.9, base, roofCol, seed);
    roofTop = top + 0.9;
  } else if (roof === 'hip') {
    const tc = b.style === 'house' && pal === 'white' && r() < 0.35 ? col(pick(PAL.greyRoof, r())) : col(pick(PAL.terracotta, r()));
    hipRoof(g, ring, top, roofH, tc, [K.TILES, seed, 3, 0]);
    hipRoof(gf, ring, top, roofH, tc, [K.TILES, seed, 3, 0]);
    roofTop = top + roofH;
  } else if (roof === 'low' || roof === 'arch') {
    const mc = col(pick(PAL.metal, r()), 0.85);
    if (roof === 'arch' && n === 4) { archRoof(g, ring, top, roofH, mc, seed); archRoof(gf, ring, top, roofH, mc, seed); } else {
      hipRoof(g, ring, top, roofH, mc, [K.METAL, seed, 3, 0], 0.3);
      hipRoof(gf, ring, top, roofH, mc, [K.METAL, seed, 3, 0], 0.3);
    }
    roofTop = top + roofH;
  }
  // עטרה למגדלים: נסיגה עליונה + חדר מכונות + תורן עם אור אדום
  if (st.crown) { towerCrown(g, ring, top, totalH, base, seed, b.id); towerCrown(gf, ring, top, totalH, base, seed, b.id, true); } else if (b.style === 'glass' || b.style === 'office') mechBox(g, ring, roofTop - 0.9, r, gf);
  // פרטים קרובים
  const info = { b, ring, cx, cz, y0, top, roof, roofTop, st, base, seed, shop: store, streetWall, pal };
  env.detail(cx, cz, (dg) => details(dg, info));
  // שלט מותג
  if (shop && streetWall >= 0) {
    const a = ring[streetWall], c = ring[(streetWall + 1) % n];
    const L = edgeLen(a, c);
    if (L > 4.5) env.addSign({ bid: b.id, brand: b.brand || null, use: b.use, district: b.district, a, c, y0, y: y0 + (b.style === 'stone' ? 4.45 : 3.35), h: b.style === 'stone' ? 0.8 : 1.0, w: Math.min(L * 0.72, b.style === 'stone' ? 6 : 9), style: b.style });
  }
  // התנגשויות
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
  env.addCollider({ minX, maxX, minZ, maxZ, h: roofTop - gMin, id: b.id, y0: yb, y1: roofTop }, ring);
  return info;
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
function towerMass(g, gf, b, ring, y0, yb, totalH, base, seed, ex, r, env, streetWall) {
  const flH = 3.7;
  const podH = 4.4 + flH * 2;
  const plinth = mixCol(base, [0.3, 0.3, 0.3], 0.4);
  ringWalls(g, ring, yb, y0, -(y0 - yb), plinth, [K.PLAIN, seed, 3, 0], 3);
  // פודיום: קומת לובי + 2 קומות, מסגרת בהירה
  const podCol = col(pick(['#D8D3CA', '#CFCBC4', '#E2DDD3'], r()));
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length], L = edgeLen(a, c);
    wall(g, a, c, y0, y0 + 4.4, 0, 4.4, Math.max(1, Math.round(L / 4.5)), mixCol(podCol, [0.2, 0.2, 0.2], 0.3), [K.STORE, seed + i * 13 + 5, 4.4, 0]);
    wall(g, a, c, y0 + 4.4, y0 + podH, 0, podH - 4.4, Math.max(1, Math.round(L / 3)), podCol, [K.RIBBON, seed + i * 13, flH, 0]);
    wall(gf, a, c, yb, y0 + 4.4, -(y0 - yb), 4.4, Math.max(1, Math.round(L / 4.5)), mixCol(podCol, [0.2, 0.2, 0.2], 0.3), [K.STORE, seed + i * 13 + 5, 4.4, 0]);
    wall(gf, a, c, y0 + 4.4, y0 + podH, 0, podH - 4.4, Math.max(1, Math.round(L / 3)), podCol, [K.RIBBON, seed + i * 13, flH, 0]);
  }
  flatPoly(g, ring, y0 + podH, col('#9b978f'), [K.ROOF, seed, 3, 0]);
  parapet(g, ring, y0 + podH, 1.0, podCol, mixCol(podCol, [1, 1, 1], 0.2));
  parapetFar(gf, ring, y0 + podH, 1.0, podCol, col('#9b978f'), seed);
  // הגוף
  let shaft = offsetRing(ring, -1.6);
  if (r() < 0.45) shaft = chamfer(shaft, 3.2);
  const top = y0 + Math.max(podH + 20, totalH - 9);
  const setback = r() < 0.55 && totalH > 80;
  const midY = setback ? y0 + podH + (top - y0 - podH) * 0.72 : top;
  ringWalls(g, shaft, y0 + podH, midY, 0, base, [K.CURTAIN, seed, flH, ex], 1.6);
  ringWalls(gf, shaft, y0 + podH, midY, 0, base, [K.CURTAIN, seed, flH, ex], 1.6);
  if (setback) {
    const upper = offsetRing(shaft, -2.2);
    flatPoly(g, shaft, midY, col('#9b978f'), [K.ROOF, seed, 3, 0]);
    parapet(g, shaft, midY, 1.1, mixCol(base, [0.85, 0.87, 0.9], 0.6), col('#C9D3DA'));
    ringWalls(g, upper, midY, top, midY - y0 - podH, mixCol(base, [1, 1, 1], 0.06), [K.CURTAIN, seed + 3, flH, ex], 1.6);
    parapetFar(gf, shaft, midY, 1.1, mixCol(base, [0.85, 0.87, 0.9], 0.6), col('#9b978f'), seed);
    ringWalls(gf, upper, midY, top, midY - y0 - podH, mixCol(base, [1, 1, 1], 0.06), [K.CURTAIN, seed + 3, flH, ex], 1.6);
    shaft = upper;
  }
  flatPoly(g, shaft, top, col('#8f8b84'), [K.ROOF, seed, 3, 0]);
  parapet(g, shaft, top, 1.0, mixCol(base, [0.8, 0.83, 0.86], 0.6), col('#C9D3DA'));
  parapetFar(gf, shaft, top, 1.0, mixCol(base, [0.8, 0.83, 0.86], 0.6), col('#8f8b84'), seed);
  towerCrown(g, shaft, top, totalH, base, seed, b.id);
  towerCrown(gf, shaft, top, totalH, base, seed, b.id, true);
  void streetWall; void env;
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
  if (far) parapetFar(g, inner, t2, 1.2, mixCol(base, [0.8, 0.83, 0.86], 0.6), col('#9a9a96'), seed);
  else {
    flatPoly(g, inner, t2, col('#9a9a96'), [K.ROOF, seed, 3, 0]);
    parapet(g, inner, t2, 1.2, mixCol(base, [0.8, 0.83, 0.86], 0.6), col('#C9D3DA'));
  }
  let cx = 0, cz = 0;
  for (const p of inner) { cx += p[0]; cz += p[1]; }
  cx /= inner.length; cz /= inner.length;
  if (hash1(id * 3) < 0.55 || totalH > 140) {
    const mh = 6 + hash1(id) * 10 + (totalH > 140 ? 14 : 0);
    g.cyl(cx, t2, cz, 0.45, 0.2, mh, far ? 4 : 6, col('#C9D3DA'), [K.PLAIN, 0, 3, 0], far ? { noTop: true } : {});
    g.box(cx, t2 + mh, cz, 0.7, 0.7, 0.7, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
  } else {
    g.box(cx, t2, cz, 6, 5, 3.4, 0.3, col('#B9B6AF'), [K.LOUVER, seed, 3, 0]);
    g.box(cx + 2.4, t2 + 3.4, cz, 0.4, 0.4, 0.4, 0, col('#ff2a1a'), [K.GLOW, 0, 3, 0]);
  }
}

function mechBox(g, ring, y, r, gf = null) {
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  const a = Math.atan2(ring[1][1] - ring[0][1], ring[1][0] - ring[0][0]);
  const w = 5 + r() * 4, d = 4 + r() * 3;
  g.box(cx, y, cz, w, d, 3, a, col('#B5B1AA'), [K.LOUVER, 1, 3, 0]);
  if (gf) gf.box(cx, y, cz, w, d, 3, a, col('#B5B1AA'), [K.LOUVER, 1, 3, 0]);
}

// ---------- שכבת הפרטים (נבנית רק לאריחים קרובים) ----------
function details(g, info) {
  const { b, ring, y0, top, roof, st, base, seed, shop, streetWall } = info;
  const r = rngOf(b.id * 131 + 7);
  const n = ring.length;
  const flH = st.flH;
  const floors = Math.max(1, Math.floor((top - y0 - (shop ? 4.4 : 0)) / flH));
  const startY = y0 + (shop ? 4.4 : 0);
  // קרניז בולט (רק קרוב; מרחוק — הפס המצויר בשיידר): בראש הקיר בגגות שטוחים, ופס מעל קומת החנויות
  if (st.kind === K.PUNCHED && b.style !== 'farm') {
    const cc = mixCol(base, [1, 1, 1], 0.22);
    const ys = [];
    if (roof === 'flat') ys.push([top - 0.34, 0.3, 0.16]);
    if (shop) ys.push([y0 + 4.4 - 0.06, 0.22, 0.2]);
    for (const [yy, hh, dd] of ys) {
      for (let i = 0; i < n; i++) {
        const a = ring[i], c = ring[(i + 1) % n];
        const L = edgeLen(a, c);
        if (L < 1.6) continue;
        const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L;
        const mx = (a[0] + c[0]) / 2 + uz * (dd / 2 - 0.04), mz = (a[1] + c[1]) / 2 - ux * (dd / 2 - 0.04);
        g.box(mx, yy, mz, L + dd * 2 - 0.08, dd + 0.08, hh, Math.atan2(uz, ux), cc, [K.PLAIN, 0, 3, 0]);
      }
    }
  }
  // מרפסות
  if ((st.balconies || st.bands || b.style === 'villa') && floors >= 2) {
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
    const inner = offsetRing(ring, -1.2);
    let cx = 0, cz = 0;
    for (const p of inner) { cx += p[0]; cz += p[1]; }
    cx /= inner.length; cz /= inner.length;
    const ang = Math.atan2(ring[1][1] - ring[0][1], ring[1][0] - ring[0][0]);
    const cnt = Math.min(6, 1 + Math.floor((info.b.floors || 2) / 2));
    const ux = Math.cos(ang), uz = Math.sin(ang);
    for (let k = 0; k < cnt; k++) {
      const o = (k - (cnt - 1) / 2) * 2.2;
      const px = cx + ux * o, pz = cz + uz * o;
      // קולט שמש משופע + דוד לבן
      const tilt = 0.6;
      const L = 2.0, W = 1.0;
      const p1 = [px - uz * 0.5 - ux * W / 2, top + 0.35, pz + ux * 0.5 - uz * W / 2];
      const p2 = [px - uz * 0.5 + ux * W / 2, top + 0.35, pz + ux * 0.5 + uz * W / 2];
      const p3 = [p2[0] + uz * L * Math.cos(tilt), top + 0.35 + L * Math.sin(tilt) * 0.6, p2[2] - ux * L * Math.cos(tilt)];
      const p4 = [p1[0] + uz * L * Math.cos(tilt), top + 0.35 + L * Math.sin(tilt) * 0.6, p1[2] - ux * L * Math.cos(tilt)];
      g.quadAuto(p1, p2, p3, p4, col('#20344a'), [K.CURTAIN, 9, 0.5, 1]);
      g.quadAuto(p1, p4, p3, p2, col('#9aa0a4'), [K.PLAIN, 0, 3, 0]);
      g.cyl(p4[0] + uz * 0.4, top, p4[2] - ux * 0.4, 0.3, 0.3, 1.6, 6, col('#ECECEA'), [K.PLAIN, 0, 3, 0]);
    }
    if (r() < 0.7) g.box(cx - uz * 3, top, cz + ux * 3, 1.0, 0.7, 0.8, ang, col('#D9D9D6'), [K.LOUVER, 0, 3, 0]);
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
      for (let f = 0; f < floors; f++) for (let k = 0; k < bays; k++) {
        if (hash1(b.id * 977 + i * 131 + f * 17 + k) > 0.16) continue;
        const t = (k + 0.86) / bays;
        const px = a[0] + (c[0] - a[0]) * t + uz * 0.35, pz = a[1] + (c[1] - a[1]) * t - ux * 0.35;
        g.box(px, startY + f * flH + 0.25, pz, 0.8, 0.6, 0.55, ang, col('#E4E4E0'), [K.LOUVER, 0, 3, 0]);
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
      g.quadAuto(p1, p4, p3, p2, ac, [K.PLAIN, 0, 3, 0]);
      g.quadAuto(p1, p2, p3, p4, mixCol(ac, [0, 0, 0], 0.4), [K.PLAIN, 0, 3, 0]);
      // שוליים
      g.quadAuto(p4, [p4[0], yB - 0.35, p4[2]], [p3[0], yB - 0.35, p3[2]], p3, fringe, [K.PLAIN, 0, 3, 0]);
    }
  }
}
