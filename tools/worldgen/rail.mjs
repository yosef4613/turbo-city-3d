// (r3-rail) המסילה החדשה — רצה בסוף fixups, על העולם המוכן (כבישים, בניינים, עצים ופנסים במקומם הסופי).
// דיווח הבעלים (13.12): "היום זה רק גשר אחד ארוך שמסתובב סביב כל העיר, ובחלק מהכבישים יש עמודי גשר רכבת באמצע הכביש.
// שגם ירדו — יהיה להם שטח נסיעה בפסים בשדה בלי גדר — ושיהיה להם תחנות. וגם תחנה ליד הטרמינל והקניון".
//  1. התוואי: הלולאה הישנה (populate — RAIL_CTRL, הרצועה בלי בניינים נשמרת) + עקיפות מקומיות:
//     · בנמל: הרכבת נסעה 267 מ' על כביש הטבעת עצמו → זזה לשדה שמחוץ לטבעת (~45 מ' ממנה) ויורדת לקרקע
//     · בקניון: עברה דרך הבניין → זזה דרומה, צמוד לחזית הדרומית (תחנת הקניון)
//  2. פרופיל גובה אמיתי (שיפוע ≤ 2.5%): מוגבה רק מעל כבישים (5.1 מ' מעבר חופשי), הנהר והעיר הצפופה; בשטח פתוח —
//     יורדת לסוללה ולקרקע (חצץ, אדנים ופסים, בלי גדר). קטע קרקע קצר מ-MIN_GROUND — נשאר גשר נמוך (בלי "קפיצה" למטה ולמעלה).
//  3. עמודים רק מחוץ למשטחי כביש, מדרכה וצומת (המשולשים שהמשחק באמת בונה — tests/roads/lib.mjs): מפתח רגיל ~30 מ',
//     מפתח ארוך (מסבך) מעל כביש רחב, וכשהמסילה נוסעת לאורך רחוב — גשרון (שתי רגליים משני צדי הרחוב) או עמוד מוסט.
//  4. תחנות: רציפים, יציאה (מדרגות ומעלית) לצד הקרוב למדרכה, תחנת אוטובוס ומוניות; תחנה צמודה לטרמינל ולקניון עם מעבר מקורה.
//  5. ניקוי הרצועה: עצים, פנסים, שלטים ורכבים חונים על המסילה/מתחת לסיפון — מוסרים; בניין שנכנס לרצועה — נסוג.
// דטרמיניסטי ובלי RNG.
import { buildNet, hits, triY } from '../../tests/roads/lib.mjs';
import { heightAt, isWater, pointInPoly, RIVER_LEVEL } from '../../src/shared/terrain.js';
import { RAIL, railKind, railPath } from '../../src/shared/rail.js';
import { catmull, polyBBox, polyArea, Grid } from './geom.mjs';

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const TAU = Math.PI * 2;
const headingOf = (tx, tz) => { let h = Math.atan2(tx, -tz) % TAU; if (h < 0) h += TAU; return Math.round(h * 1000) / 1000; };
const DS = 2;            // צעד הפרופיל (מ')
const LOOP_STEP = 8;     // מרווח הנקודות בלולאה השמורה
const CTRL_STEP = 40;    // נקודות הבקרה של התוואי
const MIN_GROUND = 40;   // קטע קרקע קצר מזה — נשאר גשר נמוך (בשדה האצטדיון יוצאת סוללה של ~100 מ' בין שני גשרים)
const LOW_BRIDGE = 5.0;  // ... בגובה הזה לפחות
const DENSE = new Set(['downtown', 'oldtown']);

// ---- עקיפות בתוואי: מחליפים את נקודות הבקרה שבין from ל-to (כולל) ב-[from, ...pts, to] ----
export const RAIL_EDITS = [
  // הקניון: המסילה עברה דרך הבניין (z 1168–1272) → צמוד לחזית הדרומית, תחנה מול הקניון
  { name: 'קניון', from: [2120, 1255.5], to: [2447, 1276], pts: [[2140, 1258], [2160, 1263.5], [2176, 1271], [2192, 1278], [2210, 1281], [2240, 1281.5], [2280, 1281.5], [2320, 1281.5], [2360, 1280.5], [2400, 1278.5]] },
  // בית החולים: המסילה עברה דרך הצד הצפוני של הבניין (z 1275–1345) → ברצועה שמדרום לו (בין הבניין לבתים, z≈1361)
  { name: 'בית החולים', from: [2499.7, 1280.6], to: [2888.1, 1388.5], pts: [[2525, 1300], [2552, 1328], [2580, 1350], [2615, 1359], [2655, 1361], [2695, 1361], [2730, 1364], [2765, 1369], [2800, 1375], [2845, 1381]] },
  // הנמל ושדה התעופה: במקום לעלות על כביש הטבעת (e25) — בשדה שמחוץ לטבעת, ~45 מ' ממנה, עד תחנת הטרמינל מעל דרך שדה התעופה
  { name: 'נמל–טרמינל', from: [1452, 2773], to: [1992, 3294], pts: [[1461, 2810], [1466, 2850], [1467, 2890], [1468, 2930], [1474, 2975], [1488, 3022], [1504, 3060], [1528, 3103], [1568, 3148], [1612, 3185], [1660, 3214], [1710, 3238], [1760, 3257], [1810, 3272], [1860, 3285], [1905, 3292], [1950, 3295]] },
];

// ---- רכבת המשא (בקשת הבעלים): נמל ↔ אזור המטען של שדה התעופה — מסילה יחידה על הקרקע, בשטח הנמוך שממערב לגבעה,
// בלי לחצות כביש ובלי לחצות את קו הנוסעים; מסוף טעינה עם עגורן בכל קצה ----
export const FREIGHT = {
  hw: 2.4, // חצי רוחב הסוללה (מסילה אחת)
  ctrl: [[1388, 3070], [1340, 3070], [1290, 3070], [1250, 3072], [1228, 3092], [1222, 3130], [1222, 3180], [1224, 3240], [1228, 3300], [1246, 3350], [1285, 3384], [1330, 3392], [1400, 3393], [1480, 3393], [1560, 3393], [1638, 3393]],
  terminals: [
    { id: 'fr_port', name: 'מסוף המטענים — הנמל', near: [1310, 3070], stack: -1 },
    { id: 'fr_air', name: 'מסוף המטען האווירי', near: [1560, 3393], stack: 1 },
  ],
};

// ---- התחנות (near — נקודה על התוואי החדש; link — בניין צמוד עם מעבר מקורה) ----
export const RAIL_STATIONS_V2 = [
  { id: 'st_oldtown', name: 'תחנת העיר העתיקה', near: [1179, 1760] },
  { id: 'st_center', name: 'תחנת המרכז', near: [2002, 1250] },
  { id: 'st_mall', name: 'תחנת הקניון', near: [2296, 1280], link: 'mall' },
  { id: 'st_park', name: 'תחנת הפארק', near: [2902, 1395] },
  { id: 'st_suburbs', name: 'תחנת הפרברים', near: [3284, 2357] },
  { id: 'st_sports', name: 'תחנת היכל התערוכות', near: [2716, 3056] }, // (r3-skytower) האצטדיון הפך להיכל התערוכות
  { id: 'st_airport', name: 'תחנת הטרמינל — שדה התעופה', near: [1902, 3292], link: 'airport_terminal' },
  { id: 'st_port', name: 'תחנת הנמל', near: [1440, 2725] },
];

function resampleClosed(pts, step) {
  const n = pts.length, cs = [0];
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; cs.push(cs[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = cs[n], k = Math.max(8, Math.round(L / step)), out = [];
  let j = 0;
  for (let q = 0; q < k; q++) {
    const s = (q * L) / k;
    while (cs[j + 1] < s) j++;
    const a = pts[j], b = pts[(j + 1) % n], t = (s - cs[j]) / (cs[j + 1] - cs[j] || 1);
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

export function railAlign(loop0) {
  let C = resampleClosed(loop0, CTRL_STEP);
  for (const ed of RAIL_EDITS) {
    const near = (p) => { let bi = 0, bd = Infinity; C.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; bi = i; } }); return bi; };
    let ia = near(ed.from), ib = near(ed.to), rep = [ed.from, ...ed.pts, ed.to];
    const n = C.length;
    // הכיוון של הלולאה: אם from→to קדימה ארוך מחצי הלולאה — העקיפה הפוכה
    if ((ib - ia + n) % n > n / 2) { [ia, ib] = [ib, ia]; rep = rep.slice().reverse(); }
    // מסובבים כך ש-ia בהתחלה, ומחליפים את ia..ib (קדימה)
    const rot = C.slice(ia).concat(C.slice(0, ia));
    const cnt = ((ib - ia + n) % n) + 1;
    C = rep.concat(rot.slice(cnt));
  }
  // catmull דוגם כל קטע לפי אורכו; אחר כך דגימה אחידה
  return resampleClosed(catmull(C, 2, true), LOOP_STEP).map(([x, z]) => [r1(x), r1(z)]);
}

// ---- פרופיל: Y(s) = max_j (L_j − g·|s − s_j|) — הפרופיל הנמוך ביותר שמקיים את החסמים והשיפוע ----
function cone(L, ds, g) {
  const n = L.length, Y = new Float64Array(n);
  // שני מעברים (קדימה ואחורה) פעמיים — מעגלי
  for (let i = 0; i < n; i++) Y[i] = L[i];
  for (let rep = 0; rep < 2; rep++) {
    for (let i = 0; i < 2 * n; i++) { const a = i % n, b = (i + 1) % n; Y[b] = Math.max(Y[b], Y[a] - g * ds); }
    for (let i = 2 * n; i > 0; i--) { const a = i % n, b = (i - 1 + n) % n; Y[b] = Math.max(Y[b], Y[a] - g * ds); }
  }
  return Y;
}
function smooth(Y, k) {
  const n = Y.length, out = new Float64Array(n);
  let acc = 0;
  for (let j = -k; j <= k; j++) acc += Y[(j + n) % n];
  for (let i = 0; i < n; i++) { out[i] = acc / (2 * k + 1); acc += Y[(i + k + 1) % n] - Y[(i - k + n) % n]; }
  return out;
}

export function railRebuild(world, log = () => {}) {
  const res = { stations: 0, piers: 0, bents: 0, offset: 0, bad: [], ground: 0, embank: 0, viaduct: 0, removed: { trees: 0, lamps: 0, billboards: 0, parked: 0 }, buildings: [] };
  const old = world.rail;
  const loop = railAlign(old.loop);
  const B = buildNet(world);
  const P = railPath({ loop });
  const N = Math.ceil(P.L / DS), ds = P.L / N;
  const S = new Array(N);
  const hw = RAIL.hw;
  const roadAt = (x, z) => hits(B, x, z, () => true, 0);
  const LAT = [-hw - 0.6, -hw / 2, 0, hw / 2, hw + 0.6];
  const L = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const p = P.at(i * ds);
    const nx = -p.tz, nz = p.tx; // ימין לכיוון הנסיעה? (x מזרח, z דרום): (−tz, tx)
    const H = heightAt(p.x, p.z);
    let lo = H + RAIL.groundTop, road = null, water = false;
    for (const o of LAT) {
      const x = p.x + nx * o, z = p.z + nz * o;
      for (const t of roadAt(x, z)) { const y = triY(t, x, z) + RAIL.clearRoad; if (y > lo) lo = y; road = road || t.o; }
      if (isWater(x, z)) water = true;
    }
    if (water) lo = Math.max(lo, RIVER_LEVEL + RAIL.clearWater);
    const dist = B.districtAt(p.x, p.z);
    if (DENSE.has(dist)) lo = Math.max(lo, H + RAIL.dense);
    L[i] = lo;
    S[i] = { s: i * ds, x: p.x, z: p.z, tx: p.tx, tz: p.tz, nx, nz, H, road, water, dist };
  }
  // תחנות: מיקום על התוואי
  const stations = RAIL_STATIONS_V2.map((st) => ({ ...st, s: P.nearest(st.near[0], st.near[1]).s }));
  const half = RAIL.platformLen / 2 + 6;
  const idxRange = (s0, s1, f) => { for (let s = s0; s <= s1; s += ds) f(((Math.round(s / ds) % N) + N) % N); };
  const G = RAIL.grade * 0.99;
  let Y = cone(L, ds, G);
  for (let it = 0; it < 6; it++) {
    // קטעי קרקע קצרים — גשר נמוך
    let changed = false;
    const kindAt = (i) => Y[i] - S[i].H < RAIL.groundMax && !S[i].road && !S[i].water;
    let i0 = 0; while (i0 < N && kindAt(i0)) i0++;
    if (i0 < N) {
      for (let k = 0; k < N;) {
        const i = (i0 + k) % N;
        if (!kindAt(i)) { k++; continue; }
        let len = 0; while (len < N && kindAt((i + len) % N)) len++;
        if (len * ds < MIN_GROUND) { for (let j = 0; j < len; j++) { const q = (i + j) % N; L[q] = Math.max(L[q], S[q].H + LOW_BRIDGE); } changed = true; }
        k += len;
      }
    }
    // החלקה (עקומות אנכיות) ורציפים שטוחים
    Y = cone(L, ds, G);
    const Ys = smooth(Y, 12);
    const L2 = new Float64Array(N); for (let q = 0; q < N; q++) L2[q] = Math.max(L[q], Ys[q]);
    for (const st of stations) { let m = -Infinity; idxRange(st.s - half, st.s + half, (q) => { m = Math.max(m, Y[q]); }); idxRange(st.s - half, st.s + half, (q) => { L2[q] = Math.max(L2[q], m); }); }
    Y = cone(L2, ds, G);
    if (!changed && it > 0) break;
  }
  // שיפוע בפועל
  let gmax = 0; for (let i = 0; i < N; i++) gmax = Math.max(gmax, Math.abs(Y[(i + 1) % N] - Y[i]) / ds);
  const yAtS = (s) => { const f = P.wrap(s) / ds, i = Math.floor(f) % N, t = f - Math.floor(f); return Y[i] + (Y[(i + 1) % N] - Y[i]) * t; };
  const yLoop = loop.map((_, i) => Math.round(yAtS(P.cs[i]) * 1000) / 1000);

  // ---- בניינים ברשת ----
  const BC = 40, bgrid = new Map();
  world.buildings.forEach((b, i) => {
    const [x0, z0, x1, z1] = polyBBox(b.poly);
    for (let a = Math.floor(x0 / BC); a <= Math.floor(x1 / BC); a++) for (let c = Math.floor(z0 / BC); c <= Math.floor(z1 / BC); c++) { const k = a * 1000 + c; let l = bgrid.get(k); if (!l) bgrid.set(k, (l = [])); l.push(i); }
  });
  const RING = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
  const inBuilding = (x, z, pad = 0) => {
    for (const i of bgrid.get(Math.floor(x / BC) * 1000 + Math.floor(z / BC)) || []) {
      const Pl = world.buildings[i].poly;
      if (pointInPoly(x, z, Pl)) return true;
      if (pad > 0) for (const [a, b] of RING) if (pointInPoly(x + a * pad, z + b * pad, Pl)) return true;
    }
    return false;
  };
  // עמוד חופשי: לא על משטח כביש/מדרכה/צומת/אי (גם בשוליים), לא בבניין, (ועדיף) לא במים
  const PIER_R = 1.7;
  const free = (x, z, r = PIER_R, wet = false) => {
    if (roadAt(x, z).length) return false;
    for (const [a, b] of RING) if (roadAt(x + a * r, z + b * r).length) return false;
    if (inBuilding(x, z, r + 0.5)) return false;
    if (!wet && isWater(x, z)) return false;
    return true;
  };

  // ---- עמודים ----
  const viaAt = (i) => Y[i] - S[i].H >= RAIL.viaductMin || !!S[i].road || S[i].water;
  const piers = [];
  const runs = [];
  {
    let i0 = 0; while (i0 < N && viaAt(i0)) i0++;
    if (i0 >= N) runs.push([0, N]); // כולה גשר (לא אמור לקרות)
    else for (let k = 0; k < N;) { const i = (i0 + k) % N; if (!viaAt(i)) { k++; continue; } let len = 0; while (len < N && viaAt((i + len) % N)) len++; runs.push([i, len]); k += len; }
  }
  const pAt = (s) => S[((Math.round(P.wrap(s) / ds) % N) + N) % N];
  for (const [i, len] of runs) {
    const sA = i * ds, sB = sA + len * ds; // הקצוות: כתפיים (מעבר לסוללה)
    let prev = sA;
    while (sB - prev > RAIL.span + 4) {
      let pick = null;
      // חלון רגיל: 18–34 מ'; ואז עד 70 מ' (מפתח ארוך — מסבך); הקרוב ביותר ל-30
      for (const [lo, hi] of [[18, 34], [34, 52], [52, 80]]) {
        const cand = [];
        for (let d = lo; d <= hi && prev + d < sB - 8; d += 1) cand.push(d);
        cand.sort((a, b) => Math.abs(a - 30) - Math.abs(b - 30));
        for (const d of cand) { const p = pAt(prev + d); if (free(p.x, p.z)) { pick = { s: prev + d, x: p.x, z: p.z, t: 'c' }; break; } }
        if (pick) break;
        // במים — אחרי שאין חלופה בחלון הראשון
        if (lo === 18) for (const d of cand) { const p = pAt(prev + d); if (p.water && free(p.x, p.z, PIER_R, true)) { pick = { s: prev + d, x: p.x, z: p.z, t: 'c', wet: 1 }; break; } }
        if (pick) break;
      }
      if (!pick) {
        // לאורך רחוב: גשרון (רגל בכל צד) או עמוד מוסט
        for (const d of [30, 28, 26, 32, 24, 34, 22, 36, 20, 38, 18, 40, 16, 14, 12, 10]) {
          if (pick || prev + d > sB - 6) continue;
          const p = pAt(prev + d);
          const side = (sg) => { for (let o = hw + 1.2; o <= 28; o += 0.5) { const x = p.x + p.nx * o * sg, z = p.z + p.nz * o * sg; if (free(x, z, 1.2)) return { x, z, o }; } return null; };
          const a = side(-1), b = side(1);
          if (a && b && a.o + b.o < 48) pick = { s: prev + d, x: p.x, z: p.z, t: 'b', a: [a.x, a.z], b: [b.x, b.z] };
          else if (a && a.o < 13) pick = { s: prev + d, x: p.x, z: p.z, t: 'o', a: [a.x, a.z] };
          else if (b && b.o < 13) pick = { s: prev + d, x: p.x, z: p.z, t: 'o', a: [b.x, b.z] };
        }
      }
      if (!pick) { const p = pAt(prev + 30); pick = { s: prev + 30, x: p.x, z: p.z, t: 'c', bad: 1 }; res.bad.push([r1(p.x), r1(p.z)]); }
      piers.push(pick);
      prev = pick.s;
    }
  }
  for (const p of piers) { if (p.t === 'b') res.bents++; else if (p.t === 'o') res.offset++; }

  // ---- תאורה מתחת לסיפון: איפה שהגשר עובר מעל רחוב מואר או צמוד אליו (הפנסים שמתחתיו הוסרו/זזו) ----
  const litCls = new Set(['highway', 'avenue', 'street']);
  const litRoad = (t) => (t.o.t === 'n' ? true : (() => { const e = world.roads.edges[t.o.id]; return !!e && !e.bridge && (litCls.has(e.cls) || (e.cls === 'lane' && DENSE.has(B.districtAt(t.ax, t.az)))); })());
  const lights = [];
  let lastL = -1e9, alt = 1;
  for (let i = 0; i < N; i++) {
    if (!viaAt(i)) continue;
    const sp = S[i];
    let near = false;
    for (const o of [-8, -4, 0, 4, 8]) { if (roadAt(sp.x + sp.nx * o, sp.z + sp.nz * o).some(litRoad)) { near = true; break; } }
    if (!near || i * ds - lastL < 12) continue;
    lastL = i * ds; alt = -alt;
    const o = (hw - 1.2) * alt;
    lights.push([r1(sp.x + sp.nx * o), r1(sp.z + sp.nz * o), r2(Y[i] - RAIL.girder - 0.25)]);
  }
  res.lights = lights.length;
  res.piers = piers.length;

  // ---- סוגים לאורך המסילה (לדוח) ----
  for (let i = 0; i < N; i++) { const k = viaAt(i) ? 'v' : railKind(Y[i], S[i].H); if (k === 'v') res.viaduct += ds; else if (k === 'e') res.embank += ds; else res.ground += ds; }

  // ---- תחנות: נתונים, יציאה, אוטובוס/מוניות, מעבר מקורה ----
  const walkNear = (x, z, R) => {
    let best = null;
    for (let dx = -R; dx <= R; dx += 4) for (let dz = -R; dz <= R; dz += 4) {
      const d = Math.hypot(dx, dz); if (d > R || (best && d >= best.d)) continue;
      const h = hits(B, x + dx, z + dz, (t) => t.cls === 'walk', 0);
      if (h.length) best = { d, x: x + dx, z: z + dz, t: h[0] };
    }
    return best;
  };
  const roadNear = (x, z, R) => {
    let best = null;
    for (let dx = -R; dx <= R; dx += 2) for (let dz = -R; dz <= R; dz += 2) {
      const d = Math.hypot(dx, dz); if (d > R || (best && d >= best.d)) continue;
      const h = hits(B, x + dx, z + dz, (t) => t.cls === 'road' && t.o.t === 'e', 0);
      if (h.length) best = { d, x: x + dx, z: z + dz, e: h[0].o.id };
    }
    return best;
  };
  const outStations = [];
  for (const st of stations) {
    const p = P.at(st.s), H = heightAt(p.x, p.z), y = yAtS(st.s);
    const nx = -p.tz, nz = p.tx;
    const elevated = y - H >= RAIL.viaductMin;
    const o = { id: st.id, name: st.name, x: r1(p.x), z: r1(p.z), heading: headingOf(p.tx, p.tz), index: nearestIdx(loop, p.x, p.z), s: r1(st.s), y: r2(y), elevated };
    // יציאה: מגדל מדרגות ומעלית בצד אחד, מחוץ לרציף, על קרקע פנויה, הכי קרוב למדרכה
    let best = null;
    const bestSide = {};
    for (const sg of [1, -1]) for (const dd of [0, -14, 14, -26, 26, -34, 34]) for (const ex of [3.4, 6, 9, 12]) {
      const exOff = hw + RAIL.platformW + ex;
      const q = P.at(st.s + dd), qx = q.x + -q.tz * exOff * sg, qz = q.z + q.tx * exOff * sg;
      let ok = true;
      for (const [a, b] of [[0, 0], [3, 3], [-3, 3], [3, -3], [-3, -3]]) if (!free(qx + a, qz + b, 1.0)) { ok = false; break; }
      if (!ok) continue;
      const w = walkNear(qx, qz, 70);
      const score = (w ? w.d : 120) + Math.abs(dd) * 0.3 + ex;
      const cand = { score, sg, dd, x: qx, z: qz, w, ex };
      if (!best || score < best.score) best = cand;
      if (!bestSide[sg] || score < bestSide[sg].score) bestSide[sg] = cand;
    }
    // יציאה שנייה בצד השני (לרציף השני), אם יש שם מקום ומדרכה קרובה
    const b2 = best && bestSide[-best.sg];
    if (b2 && b2.w) o.exit2 = { x: r1(b2.x), z: r1(b2.z), side: b2.sg, ds: b2.dd, off: r1(hw + RAIL.platformW + b2.ex), walk: [r1(b2.w.x), r1(b2.w.z)] };
    if (best) {
      o.exit = { x: r1(best.x), z: r1(best.z), side: best.sg, ds: best.dd, off: r1(hw + RAIL.platformW + best.ex) };
      if (best.w) {
        o.exit.walk = [r1(best.w.x), r1(best.w.z)];
        const rd = roadNear(best.w.x, best.w.z, 16);
        if (rd) {
          const hdg = headingOf(rd.x - best.w.x, rd.z - best.w.z);
          o.bus = { x: r1(best.w.x), z: r1(best.w.z), heading: hdg, edge: rd.e };
          // מוניות — 14 מ' לאורך המדרכה (בניצב לכיוון הכביש)
          const ux = Math.cos(hdg), uz = Math.sin(hdg); // ניצב לווקטור (sin h, −cos h)
          const tx2 = best.w.x + ux * 14, tz2 = best.w.z + uz * 14;
          // ליד הטרמינל — בלי: תחנת המוניות האמיתית בחזית הטרמינל (מכונה 35, r3-terminal-landside)
          if (st.link === 'airport_terminal') { /* בלי שלט מוניות */ }
          else if (hits(B, tx2, tz2, (t) => t.cls === 'walk', 0).length) o.taxi = { x: r1(tx2), z: r1(tz2), heading: hdg };
          else o.taxi = { x: r1(best.w.x - ux * 14), z: r1(best.w.z - uz * 14), heading: hdg };
        }
      }
    } else res.bad.push(['exit', st.id]);
    // מעבר מקורה לבניין הצמוד
    if (st.link) {
      const poi = world.poi.find((q) => q.id === st.link);
      const bld = poi && poi.building != null ? world.buildings[poi.building] : null;
      if (bld) o.link = linkTo(bld, st, P, y, free, hw);
      if (o.link) o.link.to = st.link;
    }
    outStations.push(o);
  }
  res.stations = outStations.length;

  // ---- רכבת המשא ----
  const fr = freightBuild(roadAt, inBuilding, res);

  // ---- ניקוי הרצועה ----
  const SG = new Grid(40);
  for (let i = 0; i < N; i++) { const a = S[i], b = S[(i + 1) % N]; SG.insert(i, Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)); }
  const nearRail = (x, z, R = 30) => {
    let best = null;
    for (const i of SG.query(x - R, z - R, x + R, z + R)) {
      const a = S[i], b = S[(i + 1) % N], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
      const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
      if (!best || d < best.d) best = { d, i };
    }
    return best;
  };
  const stAt = (s) => outStations.find((o) => Math.abs(((s - o.s + P.L * 1.5) % P.L) - P.L / 2) < RAIL.platformLen / 2 + 8);
  // רוחב הרצועה בנקודה: גשר — הסיפון; סוללה/קרקע — כולל המדרון; תחנה — כולל הרציפים
  const corridor = (i) => {
    const e = Y[i] - S[i].H;
    let w = viaAt(i) ? hw + 0.5 : hw + Math.max(0, e) * 1.5 + 1.5;
    if (stAt(i * ds)) w = Math.max(w, hw + RAIL.platformW + 1.2);
    return w;
  };
  const isVia = (i) => viaAt(i);
  const keep = (arr, getXZ, need) => arr.filter((it) => { const [x, z] = getXZ(it); const r = nearRail(x, z); return !r || r.d >= need(r.i); });
  const t0 = world.props.trees.length; world.props.trees = keep(world.props.trees, (t) => t, (i) => corridor(i) + (isVia(i) ? 3 : 1.5)); res.removed.trees = t0 - world.props.trees.length;
  // פנסים: פנס שעומד מתחת לסיפון/על המסילה זז לאורך הרחוב אל מחוץ לרצועה (כדי שהרחוב לא יישאר חשוך — tests/roads/clean.mjs);
  // רק אם אין מקום — מוסר. כיוון הפנס (heading) פונה אל הכביש, ולכן הרחוב לאורכו: (cos h, sin h)
  const lampNeed = (i) => corridor(i) + (isVia(i) ? 2 : 1);
  const lampOk = (x, z) => { const r = nearRail(x, z); if (r && r.d < lampNeed(r.i)) return false; if (roadAt(x, z).length || inBuilding(x, z, 0.6) || isWater(x, z)) return false; return !piers.some((p) => Math.hypot(p.x - x, p.z - z) < 3 || (p.a && Math.hypot(p.a[0] - x, p.a[1] - z) < 2.5) || (p.b && Math.hypot(p.b[0] - x, p.b[1] - z) < 2.5)); };
  let lampsMoved = 0;
  const l0 = world.props.lamps.length;
  world.props.lamps = world.props.lamps.map((l) => {
    const r = nearRail(l[0], l[1]);
    if (!r || r.d >= lampNeed(r.i)) return l;
    const tx = Math.cos(l[2]), tz = Math.sin(l[2]);
    for (let d = 3; d <= 30; d += 1.5) for (const sg of [1, -1]) {
      const x = l[0] + tx * d * sg, z = l[1] + tz * d * sg;
      if (lampOk(x, z)) { lampsMoved++; return [r1(x), r1(z), l[2]]; }
    }
    return null;
  }).filter(Boolean);
  res.removed.lamps = l0 - world.props.lamps.length; res.lampsMoved = lampsMoved;
  const b0 = world.props.billboards.length; world.props.billboards = keep(world.props.billboards, (t) => [t.x, t.z], (i) => corridor(i) + 5); res.removed.billboards = b0 - world.props.billboards.length;
  const p0 = world.spawns.parked.length; world.spawns.parked = keep(world.spawns.parked, (t) => [t.x, t.z], (i) => (isVia(i) && !stAt(i * ds) ? 0 : corridor(i) + 2)); res.removed.parked = p0 - world.spawns.parked.length;
  // עצים/פנסים בנקודות העמודים ובמגדלי היציאה
  const spots = [];
  for (const p of piers) { if (p.t === 'c') spots.push([p.x, p.z, 3]); if (p.a) spots.push([p.a[0], p.a[1], 2.5]); if (p.b) spots.push([p.b[0], p.b[1], 2.5]); }
  for (const o of outStations) { if (o.exit) spots.push([o.exit.x, o.exit.z, 6]); if (o.exit2) spots.push([o.exit2.x, o.exit2.z, 6]); }
  const offSpot = (x, z) => !spots.some(([a, b, r]) => Math.hypot(x - a, z - b) < r);
  world.props.trees = world.props.trees.filter((t) => offSpot(t[0], t[1]));
  world.props.lamps = world.props.lamps.filter((t) => offSpot(t[0], t[1]));
  // רכבת המשא: הרצועה והמסופים
  if (fr) {
    const FP = railPath({ pts: fr.pts });
    const offFr = (x, z, extra) => { const q = FP.nearest(x, z); if (q.d < FREIGHT.hw + 3 + extra) return false; for (const t of fr.terminals) { const c = FP.at(t.s); if (Math.abs((x - c.x) * c.tx + (z - c.z) * c.tz) < t.len / 2 + 6 && Math.abs((x - c.x) * -c.tz + (z - c.z) * c.tx) < 22) return false; } return true; };
    const n0 = [world.props.trees.length, world.props.lamps.length, world.props.billboards.length, world.spawns.parked.length];
    world.props.trees = world.props.trees.filter((t) => offFr(t[0], t[1], 1));
    world.props.lamps = world.props.lamps.filter((t) => offFr(t[0], t[1], 0));
    world.props.billboards = world.props.billboards.filter((t) => offFr(t.x, t.z, 4));
    world.spawns.parked = world.spawns.parked.filter((t) => offFr(t.x, t.z, 1));
    res.freightRemoved = n0[0] - world.props.trees.length + n0[1] - world.props.lamps.length + n0[2] - world.props.billboards.length + n0[3] - world.spawns.parked.length;
  }
  // מקום פנוי לבניין שזז: בלי כביש/מדרכה, בלי מים, בלי חפיפה (מרווח 1.5 מ') עם בניין אחר
  const placeOk = (poly, self) => {
    const [x0, z0, x1, z1] = polyBBox(poly);
    const pts = poly.concat(poly.map((q, k) => { const d = poly[(k + 1) % poly.length]; return [(q[0] + d[0]) / 2, (q[1] + d[1]) / 2]; }));
    pts.push([(x0 + x1) / 2, (z0 + z1) / 2]);
    for (const q of pts) { if (roadAt(q[0], q[1]).length || isWater(q[0], q[1])) return false; }
    for (let a = Math.floor((x0 - 2) / BC); a <= Math.floor((x1 + 2) / BC); a++) for (let c = Math.floor((z0 - 2) / BC); c <= Math.floor((z1 + 2) / BC); c++) {
      for (const j of bgrid.get(a * 1000 + c) || []) {
        if (j === self) continue;
        const O = world.buildings[j].poly;
        for (const q of pts) if (pointInPoly(q[0], q[1], O)) return false;
        for (const q of O) if (pointInPoly(q[0], q[1], poly)) return false;
        for (const q of poly) for (const [u, v] of RING) if (pointInPoly(q[0] + u * 1.5, q[1] + v * 1.5, O)) return false;
      }
    }
    return true;
  };
  // בניינים ברצועה — הקודקודים הקרובים נסוגים בניצב למסילה (כמו תיקון 7)
  world.buildings.forEach((b, bi) => {
    const [x0, z0, x1, z1] = polyBBox(b.poly);
    const c = nearRail((x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2 + 30);
    if (!c) return;
    let hit = false;
    const test = (x, z) => { const r = nearRail(x, z, 25); return r && r.d < corridor(r.i) ? r : null; };
    for (const q of b.poly) if (test(q[0], q[1])) hit = true;
    // גם צלע שחוצה את המסילה
    if (!hit) for (let k = 0; k < b.poly.length && !hit; k++) { const a = b.poly[k], d = b.poly[(k + 1) % b.poly.length]; for (let t = 0.25; t < 1; t += 0.25) if (test(a[0] + (d[0] - a[0]) * t, a[1] + (d[1] - a[1]) * t)) { hit = true; break; } }
    if (!hit) return;
    const a0 = Math.abs(polyArea(b.poly));
    // קודם: הזזה של כל הבניין בניצב למסילה (לצד של המרכז, ואם לא — לצד השני), אם המקום החדש פנוי
    const cx = b.poly.reduce((a, q) => a + q[0], 0) / b.poly.length, cz = b.poly.reduce((a, q) => a + q[1], 0) / b.poly.length;
    const rc = nearRail(cx, cz, 40), s0 = S[rc.i];
    const lat = (x, z) => (x - s0.x) * s0.nx + (z - s0.z) * s0.nz;
    const need = corridor(rc.i) + 1.0;
    let moved = null;
    for (const sg of [Math.sign(lat(cx, cz)) || 1, -(Math.sign(lat(cx, cz)) || 1)]) {
      let sh = 0;
      for (const q of b.poly) sh = Math.max(sh, need - lat(q[0], q[1]) * sg);
      for (const extra of [0, 3, 6, 10]) for (const tg of [0, 6, -6, 12, -12]) {
        if (moved || sh + extra > 40) continue;
        const d = sh + extra;
        const np = b.poly.map(([x, z]) => [r1(x + s0.nx * d * sg + s0.tx * tg), r1(z + s0.nz * d * sg + s0.tz * tg)]);
        if (np.some((q) => test(q[0], q[1]))) continue;
        if (!placeOk(np, bi)) continue;
        moved = np;
      }
      if (moved) break;
    }
    // ואם אין: חיפוש מקום פנוי בסביבה (ספירלה עד 70 מ'), באותה צורה
    if (!moved && !b.poi) {
      for (let rr = 8; rr <= 70 && !moved; rr += 4) for (let k = 0; k < 16 && !moved; k++) {
        const an = (k / 16) * TAU, dx = Math.cos(an) * rr, dz = Math.sin(an) * rr;
        const np = b.poly.map(([x, z]) => [r1(x + dx), r1(z + dz)]);
        if (np.some((q) => test(q[0], q[1]))) continue;
        // גם המרכז והצלעות מחוץ לרצועה
        const c2 = [cx + dx, cz + dz]; if (test(c2[0], c2[1])) continue;
        if (!placeOk(np, bi)) continue;
        moved = np;
      }
    }
    if (moved) { res.buildings.push({ id: bi, style: b.style, moved: 1 }); b.poly = moved; return; }
    const np = b.poly.map(([x, z]) => {
      const r = test(x, z); if (!r) return [x, z];
      const s1 = S[r.i], nd = corridor(r.i) + 0.3;
      const side = (x - s1.x) * s1.nx + (z - s1.z) * s1.nz >= 0 ? 1 : -1;
      const along = (x - s1.x) * s1.tx + (z - s1.z) * s1.tz;
      return [r1(s1.x + s1.tx * along + s1.nx * nd * side), r1(s1.z + s1.tz * along + s1.nz * nd * side)];
    });
    const a1 = Math.abs(polyArea(np));
    res.buildings.push({ id: bi, style: b.style, poi: b.poi || null, keep: r2(a1 / (a0 || 1)) });
    if (!b.poi && a1 > a0 * 0.35 && a1 <= a0 * 1.02) b.poly = np;
    else res.bad.push(['building', bi]);
  });

  world.rail = {
    version: 2,
    elevated: false,
    deckHeight: RAIL.viaductMin, // תאימות: הגובה האמיתי — y
    loop,
    y: yLoop,
    piers: piers.map((p) => {
      const q = { s: r1(P.wrap(p.s)), x: r1(p.x), z: r1(p.z), t: p.t };
      if (p.a) q.a = [r1(p.a[0]), r1(p.a[1])];
      if (p.b) q.b = [r1(p.b[0]), r1(p.b[1])];
      if (p.wet) q.wet = 1;
      return q;
    }),
    stations: outStations,
    crossings: [],
    lights,
    freight: fr,
  };
  res.gmax = r2(gmax * 100);
  log(`רכבת (r3-rail): לולאה ${Math.round(P.L)} מ' — גשר ${Math.round(res.viaduct)} מ', סוללה ${Math.round(res.embank)} מ', על הקרקע ${Math.round(res.ground)} מ'; שיפוע מרבי ${res.gmax}%; ` +
    `${fr ? 'משא ' + Math.round(fr.len) + " מ' (" + fr.terminals.length + ' מסופים); ' : ''}${res.piers} עמודים (${res.bents} גשרונים, ${res.offset} מוסטים${res.bad.length ? ', בעייתיים: ' + JSON.stringify(res.bad) : ''}); ${res.stations} תחנות; ${res.lights} אורות מתחת לסיפון; ` +
    `הוסרו: ${res.removed.trees} עצים, ${res.removed.lamps} פנסים (${res.lampsMoved || 0} זזו לאורך הרחוב), ${res.removed.billboards} שלטים, ${res.removed.parked} רכבים חונים; בניינים ברצועה: ${res.buildings.length ? JSON.stringify(res.buildings) : 'אין'}`);
  return res;
}

function nearestIdx(loop, x, z) { let bi = 0, bd = Infinity; loop.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; }

// מעבר מקורה (גשר הולכי רגל סגור) מהרציף שבצד הבניין אל החזית הקרובה שלו; עמודים — רק בנקודות פנויות
function linkTo(bld, st, P, y, free, hw) {
  // free(x,z,r) — לא כביש/מדרכה/בניין/מים
  const p = P.at(st.s);
  const nx = -p.tz, nz = p.tx;
  // הצד של הבניין
  const c = bld.poly.reduce((a, q) => [a[0] + q[0] / bld.poly.length, a[1] + q[1] / bld.poly.length], [0, 0]);
  const sg = (c[0] - p.x) * nx + (c[1] - p.z) * nz >= 0 ? 1 : -1;
  const edgeOff = hw + RAIL.platformW;
  // הנקודה הקרובה בחזית לכל נקודה לאורך הרציף; בוחרים את המקום שבו כל העמודים פנויים והמעבר קצר
  let best = null;
  for (let dd = -RAIL.platformLen / 2 + 6; dd <= RAIL.platformLen / 2 - 6; dd += 2) {
    const q = P.at(st.s + dd);
    const ax = q.x + -q.tz * edgeOff * sg, az = q.z + q.tx * edgeOff * sg;
    let bp = null, bd = Infinity;
    for (let k = 0; k < bld.poly.length; k++) {
      const a = bld.poly[k], b = bld.poly[(k + 1) % bld.poly.length], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0.08, Math.min(0.92, ((ax - a[0]) * dx + (az - a[1]) * dz) / l2));
      const x = a[0] + dx * t, z = a[1] + dz * t, d = Math.hypot(x - ax, z - az);
      if (d < bd) { bd = d; bp = [x, z]; }
    }
    if (!bp) continue;
    const piers = [];
    let ok = true;
    if (bd > 16) {
      const n = Math.ceil(bd / 28);
      for (let k = 1; k < n + 1; k++) {
        // עמוד קרוב לנקודה k/(n+1); מחפשים מקום פנוי בטווח ±6 מ' לאורך המעבר
        let got = null;
        for (const e of [0, 2, -2, 4, -4, 6, -6, 8, -8]) {
          const f = Math.min(0.97, Math.max(0.1, k / (n + 1) + e / bd));
          const x = ax + (bp[0] - ax) * f, z = az + (bp[1] - az) * f;
          if (free(x, z, 1.0)) { got = [r1(x), r1(z)]; break; }
        }
        if (!got) { ok = false; break; }
        piers.push(got);
      }
    }
    // המעבר עצמו — עדיף לא מעל כביש/מדרכה לאורכו (רק לחצות אותם)
    let over = 0;
    for (let f = 0.05; f < 1; f += 0.05) { const x = ax + (bp[0] - ax) * f, z = az + (bp[1] - az) * f; if (!free(x, z, 1.6)) over++; }
    const score = bd + (ok ? 0 : 1000) + Math.abs(dd) * 0.05 + over * 6;
    if (!best || score < best.score) best = { score, a: [r1(ax), r1(az)], b: [r1(bp[0]), r1(bp[1])], piers, ok };
  }
  if (!best) return null;
  return { a: best.a, b: best.b, y: r2(y), piers: best.piers, ok: best.ok };
}

// רכבת המשא: קו פתוח על הקרקע (פרופיל: לפחות 0.55 מ' מעל הקרקע, שיפוע ≤ 2.5%, שטוח במסופים). בודקים שאין כביש/בניין/מים ברצועה.
function freightBuild(roadAt, inBuilding, res) {
  const raw = resampleOpen(catmull(FREIGHT.ctrl, 2, false), LOOP_STEP);
  const pts = raw.map(([x, z]) => [r1(x), r1(z)]);
  const P = railPath({ pts });
  const N = Math.ceil(P.L / DS), ds = P.L / N;
  const L = new Float64Array(N + 1), H = new Float64Array(N + 1);
  const bad = [];
  for (let i = 0; i <= N; i++) {
    const p = P.at(i * ds);
    H[i] = heightAt(p.x, p.z); L[i] = H[i] + RAIL.groundTop;
    for (const o of [-FREIGHT.hw - 0.8, 0, FREIGHT.hw + 0.8]) {
      const x = p.x - p.tz * o, z = p.z + p.tx * o;
      if (roadAt(x, z).length || isWater(x, z) || inBuilding(x, z, 0.5)) { bad.push([r1(x), r1(z)]); break; }
    }
  }
  const terms = FREIGHT.terminals.map((t) => ({ ...t, s: P.nearest(t.near[0], t.near[1]).s, len: 110 }));
  const G = RAIL.grade * 0.99;
  let Y = coneOpen(L, ds, G);
  for (let it = 0; it < 3; it++) {
    for (const t of terms) {
      let m = -Infinity; const i0 = Math.max(0, Math.round((t.s - t.len / 2) / ds)), i1 = Math.min(N, Math.round((t.s + t.len / 2) / ds));
      for (let i = i0; i <= i1; i++) m = Math.max(m, Y[i]);
      for (let i = i0; i <= i1; i++) L[i] = Math.max(L[i], m);
    }
    Y = coneOpen(L, ds, G);
  }
  const yAt = (s) => { const f = Math.max(0, Math.min(N, s / ds)), i = Math.min(N - 1, Math.floor(f)), t = f - i; return Y[i] + (Y[i + 1] - Y[i]) * t; };
  if (bad.length) res.bad.push(['freight', bad.slice(0, 4)]);
  return {
    hw: FREIGHT.hw, len: Math.round(P.L),
    pts, y: pts.map((_, i) => Math.round(yAt(P.cs[i]) * 1000) / 1000),
    terminals: terms.map((t) => { const p = P.at(t.s); return { id: t.id, name: t.name, s: r1(t.s), x: r1(p.x), z: r1(p.z), heading: headingOf(p.tx, p.tz), len: t.len, stack: t.stack, y: r2(yAt(t.s)) }; }),
  };
}
function resampleOpen(pts, step) {
  const cs = [0];
  for (let i = 1; i < pts.length; i++) cs.push(cs[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cs[cs.length - 1], k = Math.max(2, Math.round(L / step)), out = [];
  let j = 0;
  for (let q = 0; q <= k; q++) {
    const s = (q * L) / k;
    while (j < pts.length - 2 && cs[j + 1] < s) j++;
    const a = pts[j], b = pts[j + 1], t = (s - cs[j]) / (cs[j + 1] - cs[j] || 1);
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}
function coneOpen(L, ds, g) {
  const n = L.length, Y = Float64Array.from(L);
  for (let i = 1; i < n; i++) Y[i] = Math.max(Y[i], Y[i - 1] - g * ds);
  for (let i = n - 2; i >= 0; i--) Y[i] = Math.max(Y[i], Y[i + 1] - g * ds);
  return Y;
}
