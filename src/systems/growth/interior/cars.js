// מוסך מבפנים — רכבים אמיתיים (r4-gfx-inside2): אותם דגמים שנוסעים בעיר (vehicles/mesh_car.js, רמת הפירוט הבינונית), ממוזגים
// לרשת של החדר עם סוגי החומר של הפנים (SURF): צבע רכב מבריק, זכוכית, גומי, חישוקים, פנסים. בלי קריאת ציור לכל רכב.
// map — המרת סוג החומר (SURF) לחומר אחר (החזיתות של העיר: K); לא חל על openHood.
// addCar(G, type, color, {x, y, z, yaw, s, lod, hood, map}) — מוסיף לבונה G (Geo של העיר). הכיוון: חזית הרכב ל-‎-z כש-yaw=0 (כמו carGeo).
import { col, Geo } from '../../city/geo.js';
import { mkInfo } from '../../vehicles/specs.js';
import { buildCar, buildWheel } from '../../vehicles/mesh_car.js';
import { liveryBands } from '../../vehicles/trim.js';
import { LG } from '../../vehicles/geo.js';
import { PLATE_COLS, PLATE_ROWS } from '../../vehicles/plates.js';
import { beacon, trim } from '../../city/street/parked_kinds.js';
import { CARS } from '../../city/street/parked_data.js';
import { K } from '../../city/materials.js';
import { Fb } from '../../city/street/furniture_kinds.js';
import { SURF, markBox, markKind } from '../../../shared/interior_surf.js';

const LAMP = [[0.95, 0.93, 0.86], [0.5, 0.02, 0.02], [0.8, 0.8, 0.8], [0.7, 0.3, 0.03], [0.7, 0.3, 0.03], [0.75, 0.03, 0.03], [0.05, 0.13, 0.8], [0.75, 0.42, 0.05], [0.85, 0.85, 0.8], [0.8, 0.62, 0.05]];
const P0 = [0, 0, 0, 0];
const PLATE = col('#F2C21B');
// (r9-realcars) פסי הצי, חריצי הדלתות, הידיות ושלט המונית — אותם פרטים של הרכבים החונים (city/street/parked_kinds.js), פעם אחת לדגם
const TRIM = new Map();
function trimOf(type, info, M) {
  let t = TRIM.get(type);
  if (t === undefined) { t = new Geo(600); const b = new Fb(t); if (CARS[type]) trim(b, type, info, M, true); else beacon(b, info, M.S); TRIM.set(type, t); }
  return t;
}

// סוגי הרכב של הערכה → דגם אמיתי. בלי kind — לפי הצבע (קבוע לאותו צבע), כדי שהרכבים במוסך לא יהיו זהים
const PLAIN = ['sedan', 'hatch', 'suv', 'sedan', 'minivan', 'hatch'];
export function carType(color, o = {}) {
  if (o.type) return o.type;
  if (o.kind === 'pickup') return o.old ? 'pickup_old' : 'pickup';
  if (o.kind === 'van') return o.siren ? 'ambulance' : 'minivan';
  if (o.kind === 'tow') return 'tow';
  if (o.sport) return 'sport';
  let h = 0; for (const ch of String(color)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PLAIN[h % PLAIN.length];
}
export function carInfo(type) { return mkInfo(type) || mkInfo('sedan'); }

// הפסים של ניידת, אמבולנס, מונית ורכבי שירות: ברכב הנוסע הם בשיידר; כאן — חיתוך של משולשי הצבע לפי הגובה, צמוד לדופן
function bands(M, info, tri) {
  if (!M.S) return;
  const A = M.shell.attributes, P = A.position.array, N = A.normal.array, C = A.aPaint.array, L = liveryBands(M.S, info).filter((b) => !b.mode);
  const clip = (poly, ax, v, up) => { const o = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ia = up ? a[ax] >= v : a[ax] <= v, ib = up ? b[ax] >= v : b[ax] <= v; if (ia) o.push(a); if (ia !== ib) { const t = (v - a[ax]) / (b[ax] - a[ax]); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); } } return o; };
  for (const B of L) { const k = col(B.c);
    for (let i = 0; i < A.position.count; i += 3) {
      if (C[i * 4 + 3] < 0.5 || Math.abs(N[i * 3]) < 0.6) continue;
      const n = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]; let g = [0, 1, 2].map((j) => [P[(i + j) * 3], P[(i + j) * 3 + 1], P[(i + j) * 3 + 2]]);
      g = clip(clip(clip(clip(g, 1, B.y0, true), 1, B.y1, false), 2, B.z0, true), 2, B.z1, false);
      if (g.length < 3) continue; g = g.map((q) => [q[0] + n[0] * 0.006, q[1], q[2]]);
      for (let j = 1; j + 1 < g.length; j++) tri(g[0], g[j], g[j + 1], n, k);
    }
  }
}
// הרכב כרשימת קודקודים {n, p, no, c (ליניארי), k (SURF)} — לערכות פנים אחרות (city/street/real_car.js)
const SOUP = new Map();
export function carSoup(type, color, o = {}) {
  const key = type + color + (o.hood ? 'h' : ''); let s = SOUP.get(key);
  if (!s) { const G = new Geo(12000); addCar(G, type, color, o); const n = G.count, k = new Uint8Array(n); for (let i = 0; i < n; i++) k[i] = G.q[i * 4]; s = { n, p: G.p.slice(0, n * 3), no: G.n.slice(0, n * 3), c: G.c.slice(0, n * 3), k }; SOUP.set(key, s); if (SOUP.size > 6) SOUP.delete(SOUP.keys().next().value); }
  return s;
}

export function addCar(G, type, color, { x = 0, y = 0, z = 0, yaw = 0, s = 1, lod = 1, hood = false, map = null, decals = null } = {}) {
  const info = carInfo(type); if (type === 'pickup_old' && s > 0.3) lod = 0; // הטנדר של זאב: הפנסים העגולים, הסבכה והכרום רק בפירוט המלא (רכב אחד לחדר)
  const M = buildCar(info, lod), body = col(color), c = Math.cos(yaw) * s, sn = Math.sin(yaw) * s, c1 = Math.cos(yaw), s1 = Math.sin(yaw);
  const g0 = G.count;
  const put = (P, N, i, r, g, b, kind, ox = 0, oy = 0, oz = 0, flip = 1) => {
    const px = P[i * 3] * flip + ox, py = P[i * 3 + 1] + oy, pz = P[i * 3 + 2] * flip + oz, nx = N[i * 3] * flip, ny = N[i * 3 + 1], nz = N[i * 3 + 2] * flip;
    G.v(x + px * c + pz * sn, y + py * s, z - px * sn + pz * c, nx * c1 + nz * s1, ny, -nx * s1 + nz * c1, r, g, b, 0, 0, map ? map(kind) : kind, 0, 0, 0);
  };
  { // הגוף
    const A = M.shell.attributes, P = A.position.array, N = A.normal.array, C = A.aPaint.array, O = A.aAO && A.aAO.array, n = A.position.count;
    const worn = (info.ds.feat || []).includes('worn') ? col('#b9c4c6') : null; // הטנדר של זאב: הצבע שדהה בשמש, כמו בשיידר (materials.js)
    for (let i = 0; i < n; i++) { const m = C[i * 4 + 3] > 0.5, o = O ? 0.35 + 0.65 * O[i] : 1, w = worn && m ? 0.22 + 0.37 * Math.max(0, Math.min(1, (N[i * 3 + 1] - 0.4) / 0.55)) : 0; const f = (j) => (m ? (w ? body[j] * (1 - w) + worn[j] * w : body[j]) : C[i * 4 + j]), r = f(0), g = f(1), b = f(2); put(P, N, i, r * o, g * o, b * o, m ? SURF.carpaint : r + g + b > 1.2 ? SURF.chrome : SURF.rubber); }
  }
  if (!lod && M.detail) { const A = M.detail.attributes, P = A.position.array, N = A.normal.array, C = A.color.array, R = A.aMR.array, n = A.position.count; for (let i = 0; i < n; i++) put(P, N, i, C[i * 3], C[i * 3 + 1], C[i * 3 + 2], R[i * 2] > 0.4 ? SURF.chrome : SURF.rubber); } // סבכה, פגושים, תא וארגז — רק בפירוט המלא
  { const A = M.glass.attributes, P = A.position.array, N = A.normal.array, T = A.aTint && A.aTint.array, n = A.position.count; for (let i = 0; i < n; i++) { const lens = T && T[i] < 0.5, k = Math.max(0, Math.min(1, (P[i * 3 + 1] / info.h - 0.55) / 0.42)); put(P, N, i, lens ? 0.6 : 0.03 + 0.07 * k, lens ? 0.62 : 0.045 + 0.1 * k, lens ? 0.62 : 0.06 + 0.13 * k, SURF.glass); } }
  if (M.lights) { const A = M.lights.attributes, P = A.position.array, N = A.normal.array, Gq = A.aGrp.array.map((g) => g % 100), pn = Math.floor(Math.abs(x * 7.3 + z * 3.1)) % 40, n = A.position.count; for (let i = 0; i < n; i++) {
    // כיתוב (קבוצה 10) ולוחיות — טקסטורה מאטלס הלוחיות, לא צבע: נאספים ל-decals {P, N, UV}. בלי decals — הלוחית צהובה חלקה, והכיתוב מדולג
    const pl = Math.round(Gq[i]) === LG.plateF || Math.round(Gq[i]) === LG.plateR;
    if (Gq[i] > 9.5 || pl) { if (decals && A.uv) { const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], nx = N[i * 3], nz = N[i * 3 + 2]; decals.P.push(x + px * c + pz * sn, y + py * s, z - px * sn + pz * c); decals.N.push(nx * c1 + nz * s1, N[i * 3 + 1], -nx * s1 + nz * c1); decals.UV.push(A.uv.getX(i) + (pl ? (pn % PLATE_COLS) / PLATE_COLS : 0), A.uv.getY(i) - (pl ? Math.floor(pn / PLATE_COLS) / PLATE_ROWS : 0)); } else if (pl) put(P, N, i, PLATE[0], PLATE[1], PLATE[2], SURF.paint); continue; }
    const q = LAMP[Math.round(Gq[i])] || LAMP[0]; put(P, N, i, q[0], q[1], q[2], SURF.glass); } }
  { const t = lod === 1 && trimOf(type, info, M); if (t) for (let i = 0; i < t.count; i++) { const a = i * 3, m = t.q[i * 4] === K.CARPAINT; put(t.p, t.n, i, t.c[a] * (m ? body[0] : 1), t.c[a + 1] * (m ? body[1] : 1), t.c[a + 2] * (m ? body[2] : 1), m ? SURF.carpaint : SURF.paint); } }
  if (lod === 1 && !type.startsWith('turbo')) bands(M, info, (p, q, r, n, k) => { for (const v of [p, q, r]) put(v, n, 0, k[0], k[1], k[2], SURF.paint); });
  { const W = buildWheel(info.r, info.tw, info.ds.rim || (info.kind !== 'car' ? 'truck' : 'alloy'), Math.max(1, lod), info), A = W.attributes, P = A.position.array, N = A.normal.array, C = A.color.array, R = A.aMR.array, n = W.index ? W.index.count : A.position.count, X = W.index && W.index.array;
    for (const w of M.wheels || []) for (let q = 0; q < n; q++) { const i = X ? X[q] : q; put(P, N, i, C[i * 3], C[i * 3 + 1], C[i * 3 + 2], R[i * 2] > 0.4 ? SURF.metal : SURF.rubber, w.x, w.y, w.z, w.left ? -1 : 1); } }
  if (hood) openHood(G, info, M, color, { x, y, z, yaw, s });
  return { info, start: g0, count: G.count - g0 };
}

// מכסה מנוע פתוח: תא מנוע כהה עם גוש מנוע, סוללה, מכסה שסתומים, רדיאטור ומיכלים; המכסה מורם ונשען על מוט
function openHood(G, info, M, color, { x, y, z, yaw, s }) {
  const c = Math.cos(yaw), sn = Math.sin(yaw), L = info.len, dm = info.d, W = info.w;
  // גובה המכסה בשתי נקודות לאורכו (מהגאומטריה עצמה)
  const P = M.shell.attributes.position.array, zf = -L / 2 + 0.32, zb = -L / 2 + Math.max(0.6, dm.hood - 0.1);
  let yf = 0, yb = 0;
  for (let i = 0; i < P.length; i += 3) { if (Math.abs(P[i]) > W * 0.36) continue; if (Math.abs(P[i + 2] - zf) < 0.22) yf = Math.max(yf, P[i + 1]); if (Math.abs(P[i + 2] - zb) < 0.16) yb = Math.max(yb, P[i + 1]); }
  if (!yf) yf = dm.belt - 0.15; if (!yb) yb = dm.belt; yf = Math.min(yf, yb);
  const w2 = W * 0.37, T = (lx, ly, lz) => [x + (lx * c + lz * sn) * s, y + ly * s, z + (-lx * sn + lz * c) * s];
  const quad = (a, b, cc, d, cl, k) => { const n0 = G.count; G.quadAuto(T(...a), T(...b), T(...cc), T(...d), cl, P0); markKind(G, n0, k); };
  const box = (lx, ly, lz, w, d, h, cl, k) => { const [px, py, pz] = T(lx, ly, lz), n0 = G.count; G.box(px, py, pz, w * s, d * s, h * s, -yaw, cl, P0); markBox(G, n0, px, py, pz, w * s, d * s, h * s, yaw, k); };
  const dark = col('#15171a'), e = 0.012;
  quad([-w2, yf + e, zf], [-w2, yb + e, zb], [w2, yb + e, zb], [w2, yf + e, zf], dark, SURF.rubber);
  const zm = (zf + zb) / 2, ym = (yf + yb) / 2, dl = zb - zf;
  box(0.05, ym - 0.03, zm + 0.02, w2 * 0.85, dl * 0.5, 0.13, col('#8d959b'), SURF.metal);          // גוש
  box(0.05, ym + 0.1, zm + 0.02, w2 * 0.6, dl * 0.36, 0.06, col('#b3261e'), SURF.carpaint);        // מכסה שסתומים
  for (let i = 0; i < 4; i++) box(0.05 + (i - 1.5) * w2 * 0.15, ym + 0.16, zm + 0.02, 0.035, 0.035, 0.05, col('#1b1d20'), SURF.rubber);
  box(-w2 * 0.72, ym - 0.01, zm + dl * 0.2, 0.2, 0.26, 0.14, col('#23262a'), SURF.rubber); box(-w2 * 0.78, ym + 0.13, zm + dl * 0.2, 0.04, 0.04, 0.03, col('#c8312b'), SURF.paint); box(-w2 * 0.66, ym + 0.13, zm + dl * 0.2, 0.04, 0.04, 0.03, col('#8d959b'), SURF.metal); // מצבר
  box(w2 * 0.74, ym - 0.01, zm + dl * 0.24, 0.16, 0.16, 0.14, col('#dfe4e6'), SURF.paint); box(w2 * 0.74, ym + 0.13, zm + dl * 0.24, 0.06, 0.06, 0.03, col('#1f5fd1'), SURF.paint); // מיכל
  box(0, yf - 0.01, zf + 0.08, w2 * 1.6, 0.07, 0.07, col('#40464b'), SURF.metal);                    // רדיאטור
  { const n0 = G.count, a = T(w2 * 0.55, ym + 0.1, zm + dl * 0.2), b = T(w2 * 0.1, yf + 0.08, zf + 0.12); G.beam(a[0], a[1], a[2], b[0], b[1], b[2], 0.05 * s, dark, P0); markKind(G, n0, SURF.rubber); }
  // המכסה: ציר ליד השמשה, מורם 58°
  const A = 1.0, len = dl + 0.12, cy = Math.sin(A), cz = Math.cos(A), h0 = yb + 0.03, body = col(color), th = 0.025;
  const at = (lx, t, o) => [lx, h0 + t * cy + o * cz, zb - t * cz + o * cy];
  quad(at(-w2, 0, th), at(-w2, len, th), at(w2, len, th), at(w2, 0, th), body, SURF.carpaint); quad(at(-w2, 0, th), at(w2, 0, th), at(w2, len, th), at(-w2, len, th), body, SURF.carpaint);
  quad(at(-w2, 0, 0), at(w2, 0, 0), at(w2, len, 0), at(-w2, len, 0), col('#2a2d31'), SURF.fabric); quad(at(-w2, 0, 0), at(-w2, len, 0), at(w2, len, 0), at(w2, 0, 0), col('#2a2d31'), SURF.fabric);
  { const n0 = G.count, a = T(-w2 * 0.9, ym + 0.02, zm - dl * 0.1), b = T(...at(-w2 * 0.9, len * 0.62, 0)); G.beam(a[0], a[1], a[2], b[0], b[1], b[2], 0.018 * s, col('#c9ced2'), P0); markKind(G, n0, SURF.chrome); }
}

// רשת עצמאית (רכב שזז: מתקן הרמה, במה מסתובבת): הגאומטריה בלבד — החומר מהערכה
const CACHE = new Map();
export function carMeshGeo(type, color, o = {}) {
  const key = type + color + (o.hood ? 'h' : '') + (o.lod || 1);
  let g = CACHE.get(key);
  if (!g) { const G = new Geo(9000); addCar(G, type, color, o); g = G.build(); CACHE.set(key, g); if (CACHE.size > 12) { const k = CACHE.keys().next().value; CACHE.get(k).dispose(); CACHE.delete(k); } }
  return g.clone();
}
