// מסכות השטח — רסטר של world.json לרשתות (Uint8), בלי three:
//   A (2048², ‏~2 מ'): חול (מחוץ למלבן החול — צל העצים) · מדשאה/פארק · ריצוף · אספלט (מסלולי המראה, חניות)
//   B (512², ‏~8 מ'): יובש (לפי הרובע) · שדות · בלאי עירוני · שולי כביש (מטושטש)
//   C (256², ‏~16 מ'): קרבה לחוף · קרבה לנהר · האי
//   road/bld (2048²): טביעת הכבישים (בלי גשרים) והבניינים — לשקיעת השטח מתחת לכביש ולצמחייה (לא על כביש ולא בתוך בניין)
// זיכרון (r6-gpu, ממצא של r6-flow: 7 מערכים של 2048² — ‏~28 מ"ב שנשארו לכל המשחק): חול/מדשאה/ריצוף/אספלט נשמרים רק
// ב-texA (הם בדיוק הערוצים שלה — הטקסטורה צריכה אותם בכל מקרה), והבניינים והשטחים בלי צמחייה — מערך ביטים אחד (blk).
// masks.sand / lawn / paved / asphalt — "סמנים" לערוץ ב-texA, כך ש-masks.at(masks.sand, x, z) עובד כמו קודם. road — מערך
// כמו קודם (terrain_tiles וכלי הכבישים קוראים אותו ישירות). חיסכון: ~20 מ"ב.
// הטקסטורות עצמן (DataTexture) נוצרות ב-ground_material.js מהמערכים האלה.
import { inBase } from '../../shared/airbase.js';
import { WORK_PADS, AIR } from '../../shared/air_plan.js';
import { inNorth, northOccupied, northDry, northReeds } from '../../shared/north.js'; // הצפון (r8-north): מעבר לקצה המפה — לפי ההגדרה, בלי רסטר
import { SITE, LANE } from '../../shared/homesite.js';
import { coastSigned, riverInfo, onIsland } from '../../shared/terrain.js';
import { drain } from '../../shared/slice.js';
import { free } from '../../shared/free.js';

export const MAP = 4000;
export const NA = 2048, NB = 512, NC = 256;

// פרמטרים לפי סגנון הרובע: [יובש, שדות, בלאי עירוני]
const STYLE = {
  downtown: [0.25, 0, 0.75],
  oldtown: [0.45, 0, 0.65],
  marina: [0.3, 0, 0.45],
  port_airport: [0.62, 0, 0.55],
  sports: [0.28, 0, 0.3],
  hills: [0.86, 0, 0],
  suburbs: [0.18, 0, 0.22],
  island: [0.62, 0, 0.08],
  rural: [0.5, 1, 0],
};
export const RURAL = STYLE.rural;

// מילוי מצולע בשורות סריקה (even-odd), ערך = max
export function rasterPolygon(arr, N, poly, val, overwrite = false) {
  const cs = MAP / N;
  const n = poly.length;
  if (n < 3) return;
  let z0 = Infinity, z1 = -Infinity;
  for (const p of poly) { if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
  const j0 = Math.max(0, Math.floor(z0 / cs)), j1 = Math.min(N - 1, Math.ceil(z1 / cs));
  const xs = [];
  for (let j = j0; j <= j1; j++) {
    const z = (j + 0.5) * cs;
    xs.length = 0;
    for (let a = 0, b = n - 1; a < n; b = a++) {
      const za = poly[a][1], zb = poly[b][1];
      if ((za > z) !== (zb > z)) xs.push(poly[a][0] + ((z - za) / (zb - za)) * (poly[b][0] - poly[a][0]));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil(xs[k] / cs - 0.5)), i1 = Math.min(N - 1, Math.floor(xs[k + 1] / cs - 0.5));
      const row = j * N;
      for (let i = i0; i <= i1; i++) if (overwrite || arr[row + i] < val) arr[row + i] = val;
    }
  }
}

// קפסולה (קטע עם רדיוס) — הכבישים
export function rasterCapsule(arr, N, ax, az, bx, bz, r, val) {
  const cs = MAP / N;
  const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r) / cs)), i1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + r) / cs));
  const j0 = Math.max(0, Math.floor((Math.min(az, bz) - r) / cs)), j1 = Math.min(N - 1, Math.ceil((Math.max(az, bz) + r) / cs));
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1e-9, r2 = r * r;
  for (let j = j0; j <= j1; j++) {
    const z = (j + 0.5) * cs;
    // (r4-load) בכל שורה — רק התאים ליד הקטע שלה (החלק של הקטע במרחק r מהשורה, ± r ותא לביטחון), לא כל רוחב התיבה
    let ta = 0, tb = 1;
    if (dz > 1e-6 || dz < -1e-6) {
      const u = (z - r - az) / dz, v = (z + r - az) / dz;
      ta = Math.min(1, Math.max(0, Math.min(u, v))); tb = Math.min(1, Math.max(0, Math.max(u, v)));
    }
    const xa = ax + dx * ta, xb = ax + dx * tb;
    const a0 = Math.max(i0, Math.floor((Math.min(xa, xb) - r) / cs) - 1), a1 = Math.min(i1, Math.ceil((Math.max(xa, xb) + r) / cs) + 1);
    for (let i = a0; i <= a1; i++) {
      const x = (i + 0.5) * cs;
      let t = ((x - ax) * dx + (z - az) * dz) / L;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + dx * t - x, qz = az + dz * t - z;
      if (qx * qx + qz * qz <= r2 && arr[j * N + i] < val) arr[j * N + i] = val;
    }
  }
}

// טשטוש קופסה נפרד (פעמיים ≈ גאוסיאני): שורות בסכומים מצטברים, עמודות — אחרי היפוך (transpose) לגישה רציפה לזיכרון
function blurRows(a, b, N, r) {
  const P = new Float64Array(N + 1);
  for (let j = 0; j < N; j++) {
    const row = j * N;
    P[0] = 0;
    for (let i = 0; i < N; i++) P[i + 1] = P[i] + a[row + i];
    for (let i = 0; i < N; i++) {
      const lo = i - r < 0 ? 0 : i - r, hi = i + r + 1 > N ? N : i + r + 1;
      b[row + i] = (P[hi] - P[lo]) / (hi - lo);
    }
  }
}
function transpose(a, b, N) {
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) b[i * N + j] = a[j * N + i];
}
export function blur(src, N, r, passes = 2) {
  let a = Float32Array.from(src);
  const b = new Float32Array(N * N);
  for (let p = 0; p < passes; p++) {
    blurRows(a, b, N, r); transpose(b, a, N);
    blurRows(a, b, N, r); transpose(b, a, N);
  }
  return a;
}

// ממוצע "תפוס" לכל משבצת של f×f תאים (road — 0/255; blk — בניין בביט 1)
function occupancy(road, blk, N, f) {
  const M = N / f, out = new Float32Array(M * M), B = Math.fround(255 * 0.7);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    let s = 0;
    for (let y = 0; y < f; y++) { const o = (j * f + y) * N + i * f; for (let x = 0; x < f; x++) { if (road[o + x]) s += 255; else if (blk[o + x]) s += B; } }
    out[j * M + i] = s / (f * f);
  }
  return out;
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildMasks(world) { return drain(buildMasksSteps(world)); }
// (r4-load) כמחולל — yield בין השלבים (מסך הטעינה, shared/slice.js); אותם מערכים בדיוק.
// ready — הרסטר מוכן מהבנייה (baked.js), או null: מחשבים כאן
export function* buildMasksSteps(world, ready = null) { return masksOf(world, ready || (yield* rasterSteps(world))); }

const isDistrict = (d) => Array.isArray(d.poly) && d.poly.length >= 3;
/** הרסטר: רק מהנתונים של העולם (areas, roads, buildings, districts) ומהשטח המשותף → { road, blk, dIdx, texA, texB, texC } */
export function* rasterSteps(world) {
  const A2 = NA * NA;
  const sand = new Uint8Array(A2), lawn = new Uint8Array(A2), paved = new Uint8Array(A2), asphalt = new Uint8Array(A2);
  // blk — ביט 1: בניין; ביט 2: שטח בלי צמחייה שנוסף מבחוץ (keepout.js: שדה התעופה של city, מגרש הבית) — addKeepOut
  const road = new Uint8Array(A2), blk = new Uint8Array(A2);
  for (const a of world.areas || []) {
    if (!Array.isArray(a.poly) || a.poly.length < 3) continue;
    switch (a.kind) {
      case 'park': case 'infield': rasterPolygon(lawn, NA, a.poly, 255); break;
      case 'plaza': case 'site': case 'dealer': case 'shul': rasterPolygon(paved, NA, a.poly, 255); break;
      case 'yard': rasterPolygon(paved, NA, a.poly, 255); rasterPolygon(asphalt, NA, a.poly, 105); break;
      case 'apron': rasterPolygon(paved, NA, a.poly, 255); rasterPolygon(asphalt, NA, a.poly, 150); break;
      case 'sand': rasterPolygon(sand, NA, a.poly, 255); break;
      // (r4-gfx-inside2) שדה התעופה: מדשאה מכוסחת בתוך הגדר, ורצועה ירוקה סביב הטרמינל — במקום שיחים וכתמי חול
      case 'airfield': {
        const xs = a.poly.map((p) => p[0]), zs = a.poly.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), m = 10;
        rasterPolygon(lawn, NA, [[x0 + m, z0], [x1 - m, z0], [x1 - m, z1 - m], [x0 + m, z1 - m]], 255);
        { const b = AIR.big.box; rasterPolygon(paved, NA, [[b.x0 - 1, b.z0 - 1], [b.x1 + 1, b.z0 - 1], [b.x1 + 1, b.z1], [b.x0 - 1, b.z1]], 255); } // r10-planes: העמדה של הסילון הגדול
        for (const p of Object.values(WORK_PADS)) { const q = p.r + 1.5; rasterPolygon(paved, NA, [[p.x - q, p.z - q], [p.x + q, p.z - q], [p.x + q, p.z + q], [p.x - q, p.z + q]], 255); } // r9-planes: משטחי מסוקי העבודה
        rasterPolygon(lawn, NA, [[1650, z0 - 112], [2150, z0 - 112], [2150, z0 + 1], [1650, z0 + 1]], 255);
        break;
      }
      case 'runway': rasterPolygon(asphalt, NA, a.poly, 255); break;
      case 'taxiway': rasterPolygon(asphalt, NA, a.poly, 240); break;
      case 'parking': rasterPolygon(asphalt, NA, a.poly, 225); break;
      default: break;
    }
  }
  yield;
  const roads = world.roads || {};
  const classes = roads.classes || {};
  for (const e of roads.edges || []) {
    if (e.bridge) continue;
    const w = ((classes[e.cls] && classes[e.cls].width) || 10) / 2 + 1.2;
    const p = e.pts || [];
    for (let k = 0; k + 1 < p.length; k++) rasterCapsule(road, NA, p[k][0], p[k][1], p[k + 1][0], p[k + 1][1], w, 255);
    yield;
  }
  rasterCapsule(road, NA, SITE.ox + LANE.x0, SITE.oz + LANE.z, SITE.ox + LANE.x1, SITE.oz + LANE.z, LANE.hw, 255); // הכניסה לרכב של בית השכן
  for (const n of roads.nodes || []) if (n.kind === 'roundabout' && n.r) rasterCapsule(road, NA, n.x, n.z, n.x, n.z, n.r + 8, 255);
  for (const b of world.buildings || []) if (Array.isArray(b.poly)) rasterPolygon(blk, NA, b.poly, 1);
  yield;

  // טקסטורה A (הקצוות מתרככים בסינון הליניארי של הטקסטורה)
  const texA = new Uint8Array(A2 * 4);
  for (let i = 0; i < A2; i++) {
    const a = sand[i], b = lawn[i], c = paved[i], d = asphalt[i];
    if (a | b | c | d) { const o = i * 4; texA[o] = a; texA[o + 1] = b; texA[o + 2] = c; texA[o + 3] = d; }
  }
  free(sand, lawn, paved, asphalt);
  yield;
  // טקסטורה B — לפי הרובעים (הראשון שמכיל קובע: מציירים בסדר הפוך ודורסים)
  const B2 = NB * NB;
  const dIdx = new Uint8Array(B2).fill(255);
  const dists = (world.districts || []).filter(isDistrict);
  for (let k = dists.length - 1; k >= 0; k--) rasterPolygon(dIdx, NB, dists[k].poly, k, true);
  const dry = new Float32Array(B2), fields = new Float32Array(B2), urban = new Float32Array(B2);
  for (let i = 0; i < B2; i++) {
    const d = dIdx[i] === 255 ? null : dists[dIdx[i]];
    const s = (d && STYLE[d.style]) || RURAL;
    dry[i] = s[0] * 255; fields[i] = s[1] * 255; urban[i] = s[2] * 255;
  }
  // תפוס: כביש 255, בניין 178.5 (‏0.7), הגבוה מביניהם — ישר מהמסכות (בלי מערך ביניים של 16 מ"ב)
  yield;
  const verge = blur(occupancy(road, blk, NA, NA / NB), NB, 1, 2);
  yield;
  const bd = blur(dry, NB, 5);
  yield;
  const bf = blur(fields, NB, 3);
  yield;
  const bu = blur(urban, NB, 5);
  yield;
  const texB = new Uint8Array(B2 * 4);
  for (let i = 0; i < B2; i++) {
    texB[i * 4] = bd[i]; texB[i * 4 + 1] = bf[i]; texB[i * 4 + 2] = bu[i]; texB[i * 4 + 3] = Math.min(255, verge[i] * 1.25);
  }
  // טקסטורה C — מהשטח המשותף
  const C2 = NC * NC, csC = MAP / NC;
  const texC = new Uint8Array(C2 * 4);
  for (let j = 0; j < NC; j++) { if ((j & 15) === 0) yield; for (let i = 0; i < NC; i++) {
    const x = (i + 0.5) * csC, z = (j + 0.5) * csC;
    const c = coastSigned(x, z);
    const ri = riverInfo(x, z);
    const k = (j * NC + i) * 4;
    texC[k] = 255 * Math.min(1, Math.max(0, 0.5 + c / 300)); // מרחק חתום מהחוף: 0.5 = קו החוף, פחות — ים
    texC[k + 1] = 255 * (1 - smooth(0, 40, ri.edge));
    texC[k + 2] = onIsland(x, z) ? 255 : 0;
    texC[k + 3] = 255;
  } }
  return { road, blk, dIdx, texA, texB, texC };
}

function masksOf(world, { road, blk, dIdx, texA, texB, texC }) {
  const dists = (world.districts || []).filter(isDistrict);
  let runway = null, field = null;
  for (const a of world.areas || []) {
    if (!Array.isArray(a.poly) || a.poly.length < 3) continue;
    if (a.kind === 'runway') runway = a.poly;
    else if (a.kind === 'airfield') { const xs = a.poly.map((p) => p[0]), zs = a.poly.map((p) => p[1]); field = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; }
  }
  // (r4-gfx-nature) ערוץ החול משמש רק בתוך המלבן של שטחי החול (sandBox); מחוצה לו — צל העצים על הקרקע (addTreeShade):
  // כתם רך מתחת לכל עץ, גם הרחוק שאין לו צל אמיתי. בלי טקסטורה ובלי דגימה נוספת
  const sandBox = [1e9, 1e9, -1e9, -1e9];
  for (const a of world.areas || []) if (a.kind === 'sand' && Array.isArray(a.poly)) for (const p of a.poly) {
    sandBox[0] = Math.min(sandBox[0], p[0] - 6); sandBox[1] = Math.min(sandBox[1], p[1] - 6);
    sandBox[2] = Math.max(sandBox[2], p[0] + 6); sandBox[3] = Math.max(sandBox[3], p[1] + 6);
  }
  const inSandBox = (x, z) => x > sandBox[0] && x < sandBox[2] && z > sandBox[1] && z < sandBox[3];
  // סמנים לערוצים (במקום ארבעת המערכים — ראו למעלה)
  const CH = (c) => ({ ch: c });
  const chSand = CH(0), chLawn = CH(1), chPaved = CH(2), chAsphalt = CH(3);

  // תא תפוס ברדיוס pad סביב (x,z) לפי test(k)
  const anyIn = (x, z, pad, test) => {
    const cs = MAP / NA;
    const i0 = Math.floor((x - pad) / cs), i1 = Math.floor((x + pad) / cs);
    const j0 = Math.floor((z - pad) / cs), j1 = Math.floor((z + pad) / cs);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (i < 0 || j < 0 || i >= NA || j >= NA) continue;
      if (test(j * NA + i)) return true;
    }
    return false;
  };
  // ריצוף בפועל (r4-gfx-nature): רשת ביטים של 1 מ' מכל המשטחים הקשיחים שהעיר ציירה ליד הקרקע — מדרכות, ריצוף בלוקים,
  // רחבות, מדרגות ורחבות כניסה (city/index.js קורא addPaving על כל אריח לפני finishTiles). כלל אחד במקום רשימת מקומות.
  let pave = null;
  const PE = 0.45; // הרחבת המשולש (מ')
  const ED = new Float64Array(15); // הצלעות של המשולש הנוכחי: px, pz, ex, ez, PE·l
  function addPaving(P, Q, count, low, skipKind, H) {
    if (!pave) pave = new Uint8Array((MAP * MAP) >> 3);
    const known = (x, z) => { // כבר חסום במסכות של 2 מ' (כביש/בניין) — חוסך את בדיקת הגובה
      if (x < 0 || z < 0 || x >= MAP || z >= MAP) return true;
      const k = Math.floor((z / MAP) * NA) * NA + Math.floor((x / MAP) * NA);
      return road[k] !== 0 || (blk[k] & 1) !== 0;
    };
    for (let i = 0; i < count; i += 3) {
      const kind = Q[i * 4];
      if (kind === skipKind || kind === 29) continue; // דשא, סימוני כביש (K.MARK)
      const a = i * 3, ax = P[a], az = P[a + 2], bx = P[a + 3], bz = P[a + 5], cx = P[a + 6], cz = P[a + 8];
      const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az); // כפול שטח ההיטל האופקי
      if (ny < 0.05 && ny > -0.05) continue;
      const ay = P[a + 1], by = P[a + 4], cy = P[a + 7];
      const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (ny * ny < 0.4 * (nx * nx + ny * ny + nz * nz)) continue; // לא אופקי
      const mx = (ax + bx + cx) / 3, mz = (az + bz + cz) / 3;
      const xl = ax < bx ? (ax < cx ? ax : cx) : bx < cx ? bx : cx, xh = ax > bx ? (ax > cx ? ax : cx) : bx > cx ? bx : cx;
      const zl = az < bz ? (az < cz ? az : cz) : bz < cz ? bz : cz, zh = az > bz ? (az > cz ? az : cz) : bz > cz ? bz : cz;
      // (הקיצור רק למשולש קטן: בגוש גדול ארבע הנקודות יושבות בכביש ובבניין, והרצועה שביניהם נשארה לא מסומנת — עשב על הריצוף ליד הטיילת)
      if (xh - xl < 6 && zh - zl < 6 && known(ax, az) && known(bx, bz) && known(cx, cz) && known(mx, mz)) continue;
      if (low || kind === 20) { // הגובה (יקר) — רק איפה שהמשטח יכול להיות גבוה: אספלט של גשר, גג, מרפסת
        const dy = (ay + by + cy) / 3 - H(mx, mz);
        if (dy > (low ? 0.8 : 2) || dy < -1.5) continue;
      }
      // סריקה בשורות: לכל שורה — הקטע שבתוך שלושת חצאי המישור (מוזזים PE החוצה), בלי בדיקה לכל תא
      const s = ny > 0 ? 1 : -1, x0 = xl - PE, x1 = xh + PE;
      const j0 = Math.max(0, Math.ceil(zl - PE - 0.5)), j1 = Math.min(MAP - 1, Math.floor(zh + PE - 0.5));
      // שלוש הצלעות — פעם אחת למשולש (לא בכל שורה): ez·(x − px) − ex·(z − pz) ≥ −PE·l
      for (let k = 0; k < 3; k++) {
        const px = k === 0 ? ax : k === 1 ? bx : cx, pz = k === 0 ? az : k === 1 ? bz : cz, qx = k === 0 ? bx : k === 1 ? cx : ax, qz = k === 0 ? bz : k === 1 ? cz : az;
        const ex = (qx - px) * s, ez = (qz - pz) * s, o = k * 5;
        ED[o] = px; ED[o + 1] = pz; ED[o + 2] = ex; ED[o + 3] = ez; ED[o + 4] = PE * Math.sqrt(ex * ex + ez * ez);
      }
      for (let j = j0; j <= j1; j++) {
        const z = j + 0.5;
        let lo = x0, hi = x1;
        for (let o = 0; o < 15; o += 5) {
          const ez = ED[o + 3], rhs = ED[o + 2] * (z - ED[o + 1]) - ED[o + 4];
          if (ez > 1e-6) { const v = ED[o] + rhs / ez; if (v > lo) lo = v; } else if (ez < -1e-6) { const v = ED[o] + rhs / ez; if (v < hi) hi = v; } else if (rhs > 0) hi = -1;
        }
        const i0 = Math.max(0, Math.ceil(lo - 0.5)), i1 = Math.min(MAP - 1, Math.floor(hi - 0.5));
        for (let n = j * MAP + i0, e = j * MAP + i1; n <= e; n++) {
          if ((n & 7) === 0 && n + 7 <= e) { pave[n >> 3] = 255; n += 7; } else pave[n >> 3] |= 1 << (n & 7);
        }
      }
    }
  }
  const paved1 = (x, z, r) => {
    const i0 = Math.max(0, Math.floor(x - r)), i1 = Math.min(MAP - 1, Math.floor(x + r)), j0 = Math.max(0, Math.floor(z - r)), j1 = Math.min(MAP - 1, Math.floor(z + r));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const n = j * MAP + i; if (pave[n >> 3] & (1 << (n & 7))) return true; }
    return false;
  };
  const occTest = (k) => road[k] || blk[k] || texA[k * 4 + 2] > 128 || texA[k * 4 + 3] > 128;
  const keepTest = (k) => (blk[k] & 2) !== 0;
  // ביט 2 במצולע (addKeepOut) — אותה סריקה כמו rasterPolygon, לתוך מערך זמני קטן לפי התחום
  const keepPoly = (poly, bit = 2) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of poly) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
    const cs = MAP / NA;
    const i0 = Math.max(0, Math.floor(x0 / cs) - 1), i1 = Math.min(NA - 1, Math.ceil(x1 / cs) + 1);
    const j0 = Math.max(0, Math.floor(z0 / cs) - 1), j1 = Math.min(NA - 1, Math.ceil(z1 / cs) + 1);
    const n = poly.length, xs = [];
    for (let j = j0; j <= j1; j++) {
      const z = (j + 0.5) * cs;
      xs.length = 0;
      for (let a = 0, b = n - 1; a < n; b = a++) {
        const za = poly[a][1], zb = poly[b][1];
        if ((za > z) !== (zb > z)) xs.push(poly[a][0] + ((z - za) / (zb - za)) * (poly[b][0] - poly[a][0]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a0 = Math.max(i0, Math.ceil(xs[k] / cs - 0.5)), a1 = Math.min(i1, Math.floor(xs[k + 1] / cs - 0.5));
        for (let i = a0; i <= a1; i++) blk[j * NA + i] |= bit;
      }
    }
  };

  return {
    sand: chSand, lawn: chLawn, paved: chPaved, asphalt: chAsphalt, road, dIdx, dists, texA, texB, texC, runway, field,
    // דגימה (הקרוב) בערכי 0..1 — מערך, או סמן ערוץ של texA (sand/lawn/paved/asphalt)
    at(arr, x, z, N = NA) {
      const i = Math.floor((x / MAP) * N), j = Math.floor((z / MAP) * N);
      if (i < 0 || j < 0 || i >= N || j >= N) return 0;
      if (arr && arr.ch === 0 && !inSandBox(x, z)) return 0;
      if (arr && arr.ch !== undefined) return texA[(j * NA + i) * 4 + arr.ch] / 255;
      return arr[j * N + i] / 255;
    },
    // תפוס (כביש, בניין, ריצוף/אספלט, או שטח בלי צמחייה) ברדיוס קטן — לשיחים ולדשא
    // כולל הריצוף שצויר בפועל (addPaving)
    occupied(x, z, pad = 1) { if (z < 0) return !inNorth(x, z) || northOccupied(x, z, pad) || (z > -90 && inBase(x, z, pad)); /* r9-base: המסלול */
      return anyIn(x, z, pad, occTest) || (pave !== null && paved1(x, z, Math.min(3, pad * 1.2))); },
    addPaving,
    // רק השטחים שנוספו (keep) — לעצים של world.json (שכבר מוקמו הרחק מכבישים ובניינים)
    keptOut(x, z, pad = 1) { return anyIn(x, z, pad, keepTest); },
    addBuilt(polys) { for (const p of polys || []) if (Array.isArray(p) && p.length >= 3) keepPoly(p, 1); }, // כמו בניין (r4-island): בלי שיחים ודשא, העצים של world.json נשארים
    sandBox,
    // צל העץ על הקרקע: כתם רך ברדיוס r (מ'), עוצמה k (0..1) — מצטבר בין עצים סמוכים. לפני ההעלאה הראשונה של texA
    addTreeShade(x, z, r, k) {
      const cs = MAP / NA, i0 = Math.max(0, Math.floor((x - r) / cs)), i1 = Math.min(NA - 1, Math.floor((x + r) / cs));
      const j0 = Math.max(0, Math.floor((z - r) / cs)), j1 = Math.min(NA - 1, Math.floor((z + r) / cs));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const X = (i + 0.5) * cs, Z = (j + 0.5) * cs, d = Math.hypot(X - x, Z - z) / r;
        if (d >= 1 || inSandBox(X, Z)) continue;
        const o = (j * NA + i) * 4, v = k * (1 - d * d) * (1 - texA[o] / 255);
        texA[o] = Math.min(255, texA[o] + v * 255);
      }
    },
    // (r8-safari) עשב יבש במלבן (עולם): dry 0..1 במקום הגוון של הרובע, ובלי שדות. בלי ציור נוסף — אותה מסכה
    addDry(poly, dry) {
      const cs = MAP / NB, X = poly.map((p) => p[0]), Z = poly.map((p) => p[1]), i0 = Math.max(0, Math.floor(Math.min(...X) / cs)), i1 = Math.min(NB - 1, Math.floor(Math.max(...X) / cs)), j0 = Math.max(0, Math.floor(Math.min(...Z) / cs)), j1 = Math.min(NB - 1, Math.floor(Math.max(...Z) / cs));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const o = (j * NB + i) * 4; texB[o] = Math.round(dry * 255); texB[o + 1] = 0; }
    },
    addKeepOut(poly) { if (Array.isArray(poly) && poly.length >= 3) keepPoly(poly); },
    style(x, z) {
      const i = Math.floor((x / MAP) * NB), j = Math.floor((z / MAP) * NB);
      if (i < 0 || j < 0 || i >= NB || j >= NB) return RURAL;
      const d = dIdx[j * NB + i];
      return d === 255 ? RURAL : STYLE[dists[d].style] || RURAL;
    },
    dryness(x, z) {
      if (z < 0 && inNorth(x, z)) return northDry(x, z);
      const i = Math.floor((x / MAP) * NB), j = Math.floor((z / MAP) * NB);
      if (i < 0 || j < 0 || i >= NB || j >= NB) return RURAL[0];
      return texB[(j * NB + i) * 4] / 255;
    },
    // החצץ שהשיידר מצייר ליד כביש ובניין (ground_material.js · שולי הכביש והבלאי), בלי הרעש: 0 אדמה/דשא .. 1 חצץ
    gravel(x, z) {
      const i = Math.floor((x / MAP) * NB), j = Math.floor((z / MAP) * NB);
      if (i < 0 || j < 0 || i >= NB || j >= NB) return 0;
      const k = (j * NB + i) * 4;
      return Math.min(1, Math.max(0, ((texB[k + 3] / 255) * (0.95 - (0.5 * texB[k + 2]) / 255) - 0.35) / 0.3));
    },
    // קרבה לחוף ביבשה: 1 על קו החוף (ובים), 0 מעבר ל-95 מ'
    coast(x, z) {
      const i = Math.floor((x / MAP) * NC), j = Math.floor((z / MAP) * NC);
      if (i < 0 || j < 0 || i >= NC || j >= NC) return x < 0 ? 1 : 0;
      const c = (texC[(j * NC + i) * 4] / 255 - 0.5) * 300;
      return c <= 0 ? 1 : 1 - smooth(0, 95, c);
    },
    river(x, z) {
      if (z < 0 && inNorth(x, z)) return northReeds(x, z);
      const i = Math.floor((x / MAP) * NC), j = Math.floor((z / MAP) * NC);
      if (i < 0 || j < 0 || i >= NC || j >= NC) return 0;
      return texC[(j * NC + i) * 4 + 1] / 255;
    },
  };
}
