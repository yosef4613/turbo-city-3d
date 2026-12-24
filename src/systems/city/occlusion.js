// העיר — הסתרה לפי קו האופק של הבניינים (r4-low, כל הרמות).
// ברחוב, רוב אריחי העיר שבחרוט הראייה מוסתרים לגמרי מאחורי הבניינים הקרובים — ובכל זאת נשלחו לכרטיס (במרכז העסקים: ‎39
// מתוך 55 קריאות ו-300 אלף מתוך 408 אלף משולשים בלי אף פיקסל בתמונה; tests/perf/gpu/audit.mjs).
// הרעיון (occlusion horizon): קיר אנכי שעומד על הקרקע חוסם כל קרן שעוברת בקו שלו מתחת לראש שלו. לכן מספיק לכל עמודה של
// המסך לזכור את השיפוע הגבוה ביותר שחסום — לכמה טווחי עומק (LAYERS): "מעבר ל-D מ' הכול מתחת לשיפוע E חסום". תא של אריח
// (50 מ', עם הגובה המרבי האמיתי של המשולשים שבו) שראשו מתחת ל-E בכל העמודות שלו — לא נראה.
//  · מחושב לכל פריים מהמצלמה של אותו פריים (בלי שאילתות GPU ובלי איחור) — אין "קפיצות" בפינות.
//  · רק למצלמה הראשית: ההסתרה בשכבה 0 (layers) — האריח ממשיך להטיל צל. כשרואים מים עם השתקפות (מצלמה אחרת) — הכול מוצג.
//  · שמרני בכל שלב: חוסמים רק קירות אמיתיים מהגאומטריה המצוירת (בשתי רמות הפירוט), רצופים מהקרקע (או מפודיום שמכיל אותם),
//    שפונים למצלמה; עמודה שהקיר מכסה רק חלק ממנה לא נחשבת (חוץ מפינה שגם הקיר השכן בה פונה למצלמה); עומק ושיפוע —
//    הגרועים בעמודה. הבדיקה: tests/perf/gpu/low_check.mjs (תמונה עם ובלי — אפס פיקסלים שונים), וב-high בתנועה: occl_check.mjs.
// החליף את occl.js (r4-fast2x, שאילתות GPU על תיבות): ב-high פחות קריאות ומשולשים (מרכז העסקים 126 → 108), בלי ציור התיבות.
// wallPairs / cellsOf — חישוב טהור שרץ ב-Worker של אריזת האריחים (tiles.js). בלי הקצאות בפריים. ‏?occl=0 — כבוי.
import { makeWedge, viewWedge } from '../../shared/view_wedge.js';

const K = 192; // עמודות (קנבס 1024 — ‎~5.3 פיקסלים). r4-stall-gc: קודם 320; עמודה חלקית אף פעם לא נחשבת, ולכן גס יותר = שמרני יותר
const LAYERS = [8, 12, 18, 27, 40, 55, 75, 100, 130, 170, 220, 310], NL = LAYERS.length;
const REACH = 290, MOVE = 12; // קירות עד כאן; הרשימה הקרובה נבנית מחדש כל MOVE מ'
const MINW = 0.03; // קיר צר מזה (יחסית למרחק, ~8 עמודות) לא נבדק. r5-cpu: עם 290 מ' ו-0.03 מוסתרים אותם אריחים (84.4 במקום 84.8) בשליש מהזמן
const NEARZ = 0.6;
const CELL = 50;
const UP = new Uint8Array(LAYERS[NL - 1] + 2), DOWN = new Int8Array(LAYERS[NL - 1] + 2); // עומק שלם → הטווח הראשון שמעבר לו / האחרון שלפניו
for (let d = 0; d < UP.length; d++) {
  let u = 0; while (u < NL && LAYERS[u] < d) u++;
  UP[d] = u;
  let w = -1; while (w + 1 < NL && LAYERS[w + 1] <= d) w++;
  DOWN[d] = w;
}

// התאים של טווח משולשים [a, b) ב-Geo: [x0, x1, z0, z1, yMax] לכל תא, הגבוהים קודם (אריח נראה נפסל מהר)
export function cellsOf(g, a, b) {
  const P = g.p, map = new Map();
  for (let i = a; i < b; i += 3) {
    const o = i * 3;
    const x0 = Math.min(P[o], P[o + 3], P[o + 6]), x1 = Math.max(P[o], P[o + 3], P[o + 6]);
    const z0 = Math.min(P[o + 2], P[o + 5], P[o + 8]), z1 = Math.max(P[o + 2], P[o + 5], P[o + 8]), y = Math.max(P[o + 1], P[o + 4], P[o + 7]);
    const i0 = Math.floor(x0 / CELL), i1 = Math.floor(x1 / CELL), j0 = Math.floor(z0 / CELL), j1 = Math.floor(z1 / CELL);
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
      const key = k * 4096 + j;
      let c = map.get(key);
      if (!c) map.set(key, (c = [Infinity, -Infinity, Infinity, -Infinity, -Infinity]));
      const a0 = Math.max(x0, k * CELL), a1 = Math.min(x1, (k + 1) * CELL), b0 = Math.max(z0, j * CELL), b1 = Math.min(z1, (j + 1) * CELL);
      if (a0 < c[0]) c[0] = a0; if (a1 > c[1]) c[1] = a1; if (b0 < c[2]) c[2] = b0; if (b1 > c[3]) c[3] = b1;
      if (y > c[4]) c[4] = y;
    }
  }
  const out = new Float32Array(map.size * 5);
  let n = 0;
  for (const c of [...map.values()].sort((p, q) => q[4] - p[4])) { out.set(c, n); n += 5; }
  return out;
}

// קבוצת תאים לבדיקה: התאים, התיבה של כולם (רוב האריחים נפסלים בה — מחוץ לטריז), והתא שנראה בפעם הקודמת (נבדק ראשון)
// g — גושים של 150 מ' (תיבה + טווח התאים שלה): גוש מוסתר = כל התאים שבו מוסתרים, בבדיקה אחת
const BLOCK = 150;
export function cellSet(src) {
  const by = new Map();
  for (let i = 0; i < src.length; i += 5) {
    const k = Math.floor((src[i] + src[i + 1]) / 2 / BLOCK) * 4096 + Math.floor((src[i + 2] + src[i + 3]) / 2 / BLOCK), l = by.get(k);
    if (l) l.push(i); else by.set(k, [i]); // (המקור מהגבוה לנמוך — גם הגושים, וגם התאים בכל גוש)
  }
  const c = new Float32Array(src.length), g = new Float32Array(by.size * 7);
  let n = 0, m = 0;
  for (const l of by.values()) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y = -Infinity;
    g[m + 5] = n;
    for (const i of l) {
      for (let j = 0; j < 5; j++) c[n + j] = src[i + j];
      x0 = Math.min(x0, c[n]); x1 = Math.max(x1, c[n + 1]); z0 = Math.min(z0, c[n + 2]); z1 = Math.max(z1, c[n + 3]); y = Math.max(y, c[n + 4]);
      n += 5;
    }
    g[m] = x0; g[m + 1] = x1; g[m + 2] = z0; g[m + 3] = z1; g[m + 4] = y; g[m + 6] = n;
    m += 7;
  }
  const b = [Infinity, -Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < c.length; i += 5) { b[0] = Math.min(b[0], c[i]); b[1] = Math.max(b[1], c[i + 1]); b[2] = Math.min(b[2], c[i + 2]); b[3] = Math.max(b[3], c[i + 3]); b[4] = Math.max(b[4], c[i + 4]); }
  return { c, g, b: Float32Array.from(b), last: 0, vis: true };
}

// הקירות האנכיים של Geo (המרובעים של wall() / box()): מפה מנקודת ההתחלה → [{ax, az, bx, bz, nx, nz, iv: [[y0, y1], ...]}]
const pk = (x, z) => Math.round(x * 100 + 1e6) * 4194304 + Math.round(z * 100 + 1e6); // נקודה בס"מ → מספר אחד (מפתחות מחרוזת — פי 3 זמן טעינה)
const find = (l, bx, bz) => { if (l) for (let i = 0; i < l.length; i++) if (Math.abs(l[i].bx - bx) < 0.01 && Math.abs(l[i].bz - bz) < 0.01) return l[i]; return null; };
function wallsOf(g, out, pick) {
  const P = g.p, N = g.n;
  for (let i = 0; i + 6 <= g.count; i += 3) {
    const o = i * 3;
    if (Math.abs(N[o + 1]) > 0.01 || (pick && !(pick(g, i) && i + 6 <= g.count && pick(g, i + 3)))) continue;
    // quad(a, b, c, d): a b c · a c d, כש-a, b למטה ו-c, d מעליהם
    const same = (p, q) => P[o + p * 3] === P[o + q * 3] && P[o + p * 3 + 1] === P[o + q * 3 + 1] && P[o + p * 3 + 2] === P[o + q * 3 + 2];
    if (!same(0, 3) || !same(2, 4)) continue;
    const y0 = P[o + 1], y1 = P[o + 7];
    if (P[o + 4] !== y0 || P[o + 16] !== y1 || !(y1 > y0)) continue;
    const ax = P[o + 3], az = P[o + 5], bx = P[o], bz = P[o + 2];
    if (P[o + 6] !== ax || P[o + 8] !== az || P[o + 15] !== bx || P[o + 17] !== bz) continue;
    if (Math.hypot(bx - ax, bz - az) < 1) continue;
    const k = pk(ax, az);
    let l = out.get(k);
    if (!l) out.set(k, (l = []));
    let e = find(l, bx, bz);
    if (!e) l.push((e = { ax, az, bx, bz, nx: N[o], nz: N[o + 2], iv: [] }));
    e.iv.push([y0, y1]);
    i += 3; // המשולש השני של אותו מרובע
  }
  return out;
}
// הקטעים הרצופים מתוך רשימת [y0, y1]
function runs(iv) {
  iv.sort((p, q) => p[0] - q[0]);
  const out = [];
  for (const [a, b] of iv) {
    const l = out[out.length - 1];
    if (l && a <= l[1] + 0.02) l[1] = Math.max(l[1], b); else out.push([a, b]);
  }
  return out;
}
// הקירות שיכולים לחסום: full — הבניינים ברמה הקרובה, far — המפושטים. רק מה שקיים בשניהם (האריח יכול להיות בכל רמה)
// pick(g, i) — רק המשולשים האלה (הראשון i). מחזיר [ax, az, bx, bz, nx, nz, תחתית, ראש] לכל קטע
export function wallPairs(full, far, pick = null) {
  const out = [];
  if (!full || !far || !full.count || !far.count) return new Float64Array(0);
  const A = wallsOf(full, new Map(), pick), B = full === far ? A : wallsOf(far, new Map(), pick);
  for (const [k, l] of A) for (const a of l) {
    const b = find(B.get(k), a.bx, a.bz);
    if (!b) continue;
    const ra = runs(a.iv), rb = runs(b.iv);
    for (const p of ra) for (const q of rb) { const lo = Math.max(p[0], q[0]), hi = Math.min(p[1], q[1]); if (hi - lo > 0.5) out.push(a.ax, a.az, a.bx, a.bz, a.nx, a.nz, lo, hi); }
  }
  return Float64Array.from(out);
}
function inPoly(x, z, R) {
  let c = false;
  for (let i = 0, j = R.length - 1; i < R.length; j = i++) if (R[i][1] > z !== R[j][1] > z && x < ((R[j][0] - R[i][0]) * (z - R[i][1])) / (R[j][1] - R[i][1]) + R[i][0]) c = !c;
  return c;
}

export function createOcclusion({ H }) {
  let S = []; // הקירות המאושרים
  let W = null, nW = 0; // [ax, az, bx, bz, nx, nz, top] לכל קיר
  let nbA = null, nbB = null; // השכן בקצה A / B (או ‎-1)
  let near = null, nNear = 0, NW = null; // NW — הקירות הקרובים ברצף: [ax, az, bx, bz, nx, nz, top] (r5-cpu: קודם גישה מפוזרת לזיכרון קר)
  const E = new Float32Array(K * NL), V = makeWedge();
  const C = new Float64Array(8); // px, py, pz, fx, fz, U, scale, פעיל
  const at = { x: 1e9, z: 0 }, cam0 = new Float64Array(11).fill(NaN);
  const st = { walls: 0, near: 0, front: 0 };
  let mK = 0, mY = 0; // שוליים לבדיקה (margin): כשהתוצאה משמשת גם את הפריים הבא — עמודות לכל צד, ומטרים לגובה

  // הקירות של אריח (wallPairs — מחושב ב-Worker של אריזת האריחים, tiles.js)
  function addWalls(w) {
    const cand = [];
    for (let i = 0; i < w.length; i += 8) cand.push({ a: { ax: w[i], az: w[i + 1], bx: w[i + 2], bz: w[i + 3], nx: w[i + 4], nz: w[i + 5] }, lo: w[i + 6], hi: w[i + 7], ok: false });
    // עומד על הקרקע: תחתית הקיר לא מעל הקרקע לכל אורכו. אחרת — צריך לעמוד בתוך מצולע (טבעת סגורה של קירות מאושרים) שגבוה עד תחתיתו
    for (const c of cand) {
      const { ax, az, bx, bz } = c.a, n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / 10));
      c.ok = true;
      for (let i = 0; i <= n && c.ok; i++) { const t = i / n; if (H(ax + (bx - ax) * t, az + (bz - az) * t) < c.lo - 0.05) c.ok = false; }
    }
    let wait = cand.filter((c) => !c.ok);
    for (let round = 0; round < 4 && wait.length; round++) {
      // רק הטבעות החדשות של הסבב, לפי משבצות של 32 מ' (זמן טעינה)
      const next = rings(cand.filter((c) => c.ok && !c.ringed)), by = new Map();
      if (!next.length) break;
      const at32 = (x, z) => Math.floor(x / 32) * 4096 + Math.floor(z / 32);
      for (const p of next) for (let x = Math.floor((p.x0 - 1) / 32); x <= Math.floor((p.x1 + 1) / 32); x++) for (let z = Math.floor((p.z0 - 1) / 32); z <= Math.floor((p.z1 + 1) / 32); z++) {
        const k = x * 4096 + z, l = by.get(k);
        if (l) l.push(p); else by.set(k, [p]);
      }
      let any = false;
      for (const c of wait) {
        const { ax, az, bx, bz } = c.a, polys = by.get(at32(ax, az));
        if (polys) for (const p of polys) {
          if (p.top < c.lo - 0.05 || p.lo > c.lo || ax < p.x0 - 1 || ax > p.x1 + 1 || az < p.z0 - 1 || az > p.z1 + 1) continue;
          const q = (x, z) => inPoly(x + (p.cx - x) * 0.02, z + (p.cz - z) * 0.02, p.R);
          if (q(ax, az) && q(bx, bz) && q((ax + bx) / 2, (az + bz) / 2)) { c.ok = true; any = true; break; }
        }
      }
      if (!any) break;
      wait = wait.filter((c) => !c.ok);
    }
    for (const c of cand) if (c.ok) S.push([c.a.ax, c.a.az, c.a.bx, c.a.bz, c.a.nx, c.a.nz, c.hi - 0.05]);
  }
  // טבעות סגורות מקטעים מכוונים (סוף של אחד = התחלה של הבא)
  function rings(list) {
    const from = new Map(), out = [];
    for (const c of list) { const k = pk(c.a.ax, c.a.az); if (!from.has(k)) from.set(k, []); from.get(k).push(c); }
    for (const c0 of list) {
      if (c0.ringed) continue;
      const seq = [c0], end = pk(c0.a.ax, c0.a.az);
      let c = c0, ok = false;
      for (let n = 0; n < 24; n++) {
        const k = pk(c.a.bx, c.a.bz);
        if (k === end) { ok = true; break; }
        const nx = (from.get(k) || []).find((q) => !q.ringed && !seq.includes(q));
        if (!nx) break;
        seq.push(nx); c = nx;
      }
      if (!ok || seq.length < 3) continue;
      const R = seq.map((q) => [q.a.ax, q.a.az]), p = { R, top: Infinity, lo: -Infinity, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, cx: 0, cz: 0 };
      for (const q of seq) { q.ringed = true; p.top = Math.min(p.top, q.hi); p.lo = Math.max(p.lo, q.lo); }
      for (const [x, z] of R) { p.x0 = Math.min(p.x0, x); p.x1 = Math.max(p.x1, x); p.z0 = Math.min(p.z0, z); p.z1 = Math.max(p.z1, z); p.cx += x / R.length; p.cz += z / R.length; }
      out.push(p);
    }
    return out;
  }
  function finish() {
    S = S.filter((s) => Math.hypot(s[2] - s[0], s[3] - s[1]) >= 0.8);
    nW = S.length; W = new Float32Array(nW * 7);
    nbA = new Int32Array(nW).fill(-1); nbB = new Int32Array(nW).fill(-1); near = new Int32Array(nW); NW = new Float32Array(nW * 7);
    const ends = new Map();
    S.forEach((s, i) => {
      W.set(s, i * 7);
      for (const e of [0, 1]) { const k = pk(s[e * 2], s[e * 2 + 1]); if (!ends.has(k)) ends.set(k, []); ends.get(k).push([i, e]); }
    });
    // השכן: סוף של קיר = התחלה של הבא באותה טבעת (שניים בלבד בנקודה; יותר — לא יודעים מי, בלי שכן)
    for (const l of ends.values()) if (l.length === 2 && l[0][1] !== l[1][1]) for (const [p, q] of [[l[0], l[1]], [l[1], l[0]]]) (p[1] ? nbB : nbA)[p[0]] = q[0];
    S = []; st.walls = nW; cam0.fill(NaN);
  }

  function gather(px, py, pz) {
    at.x = px; at.z = pz; nNear = 0;
    for (let i = 0; i < nW; i++) {
      const o = i * 7, mx = (W[o] + W[o + 2]) / 2 - px, mz = (W[o + 1] + W[o + 3]) / 2 - pz, lx = W[o + 2] - W[o], lz = W[o + 3] - W[o + 1];
      const L = Math.sqrt(lx * lx + lz * lz), d = Math.max(1, Math.sqrt(mx * mx + mz * mz) - L / 2 - MOVE);
      if (d > REACH || L < d * MINW) continue; // צר — כמעט לא חוסם
      // הגב פונה לכאן מכל נקודה שבתוך MOVE — לא יכול לחסום עד האיסוף הבא
      if ((px - W[o]) * W[o + 4] + (pz - W[o + 1]) * W[o + 5] < -MOVE - 0.05) continue;
      near[nNear] = i;
      for (let k = 0, q = nNear * 7; k < 7; k++) NW[q + k] = W[o + k];
      nNear++;
    }
    st.near = nNear;
  }
  const front = (i, px, pz) => (px - W[i * 7]) * W[i * 7 + 4] + (pz - W[i * 7 + 1]) * W[i * 7 + 5] > 0.05;

  // בונה את האופק לפריים; false — לא פעיל (מבט תלול / מצלמה גבוהה מכול) — הכול נראה
  // wedgeOnly (r5-fly) — מעל הגגות אף קיר לא מסתיר: רק מה שמחוץ לתמונה, בלי לעבור על הקירות
  function begin(camera, wedgeOnly = false) {
    // המצלמה לא זזה ולא הסתובבה מאז הפריים הקודם — האופק אותו אופק
    const me = camera.matrixWorld.elements, pe = camera.projectionMatrix.elements;
    if (cam0[0] === me[12] && cam0[1] === me[13] && cam0[2] === me[14] && cam0[3] === me[8] && cam0[4] === me[9] && cam0[5] === me[10] && cam0[6] === me[0] && cam0[7] === me[5] && cam0[8] === pe[0] && cam0[9] === pe[5] && cam0[10] === +wedgeOnly) return C[7] === 1;
    cam0[0] = me[12]; cam0[1] = me[13]; cam0[2] = me[14]; cam0[3] = me[8]; cam0[4] = me[9]; cam0[5] = me[10]; cam0[6] = me[0]; cam0[7] = me[5]; cam0[8] = pe[0]; cam0[9] = pe[5]; cam0[10] = +wedgeOnly;
    C[7] = 0;
    if (!nW || !viewWedge(camera, V) || V.half > 1.25) return false;
    const m = camera.matrixWorld.elements, px = m[12], py = m[13], pz = m[14];
    if (!wedgeOnly && (px - at.x) * (px - at.x) + (pz - at.z) * (pz - at.z) > MOVE * MOVE) gather(px, py, pz);
    const fx = V.fx, fz = V.fz, U = Math.tan(V.half + 0.02), sc = K / (2 * U);
    C[0] = px; C[1] = py; C[2] = pz; C[3] = fx; C[4] = fz; C[5] = U; C[6] = sc;
    E.fill(-1e9);
    let nf = 0;
    if (!wedgeOnly) for (let q = 0; q < nNear; q++) {
      const o = q * 7;
      const dax = NW[o] - px, daz = NW[o + 1] - pz;
      if (-dax * NW[o + 4] - daz * NW[o + 5] <= 0.05) continue; // הגב — לא מצויר
      const dbx = NW[o + 2] - px, dbz = NW[o + 3] - pz;
      let fa = dax * fx + daz * fz, fb = dbx * fx + dbz * fz;
      if (fa < NEARZ && fb < NEARZ) continue;
      const i = near[q];
      let sa = daz * fx - dax * fz, sb = dbz * fx - dbx * fz;
      let freeA = 1, freeB = 1; // הקצה פתוח: העמודה החלקית שלו לא נחשבת
      if (fa < NEARZ) { const t = (NEARZ - fa) / (fb - fa); sa += (sb - sa) * t; fa = NEARZ; } else if (nbA[i] >= 0 && front(nbA[i], px, pz)) freeA = 0;
      if (fb < NEARZ) { const t = (NEARZ - fb) / (fa - fb); sb += (sa - sb) * t; fb = NEARZ; } else if (nbB[i] >= 0 && front(nbB[i], px, pz)) freeB = 0;
      let ia = 1 / fa, ib = 1 / fb, ca = (sa * ia + U) * sc, cb = (sb * ib + U) * sc, swap = false;
      if (ca > cb) { let t = ca; ca = cb; cb = t; t = ia; ia = ib; ib = t; t = freeA; freeA = freeB; freeB = t; swap = true; }
      if (cb <= 0 || ca >= K || cb - ca < 1e-3) continue;
      nf++;
      const dh = NW[o + 6] - py, g = (ib - ia) / (cb - ca);
      let k0 = Math.ceil(ca), k1 = Math.floor(cb); // העמודות המלאות: [k0, k1)
      if (k0 < 0) k0 = 0; if (k1 > K) k1 = K;
      let w0 = ia + (k0 - ca) * g;
      for (let k = k0; k < k1; k++) {
        const w1 = w0 + g, lo = w0 < w1 ? w0 : w1, hi = w0 < w1 ? w1 : w0, D = 1 / lo + 0.2;
        w0 = w1;
        if (!(D < LAYERS[NL - 1])) continue;
        const e = dh >= 0 ? dh * lo : dh * hi, c = UP[Math.ceil(D)] * K + k;
        if (e > E[c]) E[c] = e;
      }
      // הפינה המשותפת (הצד הימני של הקיר — פעם אחת לכל פינה): העמודה שבה הקיר נגמר והשכן ממשיך
      if (!freeB && cb > 0 && cb < K) corner(swap ? nbA[i] : nbB[i], Math.floor(cb), ca, ib, dh, g);
    }
    // מצטבר: מה שחסום מעבר לטווח קרוב חסום גם מעבר לרחוק ממנו
    for (let l = 1; l < NL; l++) for (let k = 0, o = l * K; k < K; k++) if (E[o - K + k] > E[o + k]) E[o + k] = E[o - K + k];
    st.front = nf;
    C[7] = 1;
    return true;
  }
  // העמודה k מכוסה בחלקה בקיר אחד (מ-ca שלו; עד הפינה, 1/עומק = ib) ובחלקה בשכן j שממשיך ימינה
  function corner(j, k, ca, ib, dh, g) {
    if (ca > k) return; // הקיר עצמו מתחיל בתוך העמודה
    const o = j * 7, px = C[0], py = C[1], pz = C[2], fx = C[3], fz = C[4], U = C[5], sc = C[6];
    const x1 = W[o] - px, z1 = W[o + 1] - pz, x2 = W[o + 2] - px, z2 = W[o + 3] - pz;
    const f1 = x1 * fx + z1 * fz, f2 = x2 * fx + z2 * fz;
    if (f1 < NEARZ || f2 < NEARZ) return;
    const i1 = 1 / f1, i2 = 1 / f2, c1 = ((z1 * fx - x1 * fz) * i1 + U) * sc, c2 = ((z2 * fx - x2 * fz) * i2 + U) * sc;
    const cr = c1 > c2 ? c1 : c2, cl = c1 > c2 ? c2 : c1, ir = c1 > c2 ? i1 : i2, il = c1 > c2 ? i2 : i1;
    if (cr < k + 1 || cr - cl < 1e-3) return; // השכן נגמר לפני סוף העמודה
    const wl = ib - g * 1, wr = il + (ir - il) * Math.min(1, (k + 1 - cl) / (cr - cl)); // הערכים בקצות העמודה (בקיר — עמודה שלמה אחורה: שמרני)
    const lo = Math.min(wl, ib, wr), hi = Math.max(wl, ib, wr);
    if (!(lo > 0)) return;
    const D = 1 / lo + 0.2;
    if (!(D < LAYERS[NL - 1])) return;
    const d2 = W[o + 6] - py, d = d2 < dh ? d2 : dh, e = d >= 0 ? d * lo : d * hi, c = UP[Math.ceil(D)] * K + k;
    if (e > E[c]) E[c] = e;
  }

  // האם כל התאים מוסתרים (או מחוץ לטריז הראייה)
  function hidden(set) {
    if (!C[7] || !set) return false;
    const c = set.c, b = set.b, l = set.last;
    if (set.vis && l < c.length && seen(c[l], c[l + 1], c[l + 2], c[l + 3], c[l + 4])) return false;
    set.vis = false;
    if (!seen(b[0], b[1], b[2], b[3], b[4])) return true;
    const g = set.g;
    for (let j = 0; j < g.length; j += 7) {
      const e = g[j + 6];
      if (e - g[j + 5] > 5 && !seen(g[j], g[j + 1], g[j + 2], g[j + 3], g[j + 4])) continue;
      for (let i = g[j + 5]; i < e; i += 5) if (seen(c[i], c[i + 1], c[i + 2], c[i + 3], c[i + 4])) { set.last = i; set.vis = true; return false; }
    }
    return true;
  }
  function seen(x0, x1, z0, z1, y) {
    const px = C[0], pz = C[2], fx = C[3], fz = C[4];
    x0 -= px; x1 -= px; z0 -= pz; z1 -= pz;
    const U = C[5], sc = C[6];
    {
      // רוב התיבות מחוץ לטריז: פסילה מהמרכז ומחצי הרוחב, לפני החישוב של ארבע הפינות
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, R = (x1 - x0 + z1 - z0) / 2, f = mx * fx + mz * fz, s = Math.abs(mz * fx - mx * fz);
      if (f + R + mY < 0 || s - f * U > (R + mY) * (1 + U)) return false;
    }
    let fmin = Infinity, fmax = -Infinity, umin = Infinity, umax = -Infinity, nr = 0, nl = 0;
    for (let j = 0; j < 4; j++) {
      const x = j & 1 ? x1 : x0, z = j & 2 ? z1 : z0, f = x * fx + z * fz, s = z * fx - x * fz;
      if (f < fmin) fmin = f; if (f > fmax) fmax = f;
      if (s > f * U + mY) nr++; else if (-s > f * U + mY) nl++;
      const u = s / f;
      if (u < umin) umin = u; if (u > umax) umax = u;
    }
    // מחוץ לטריז: מאחורי המצלמה, או שכל הפינות מעבר לאותה דופן (גם תא שלצד המצלמה וחוצה את הקו שלה)
    if (fmax < 0 || nr === 4 || nl === 4) return false;
    if (fmin < LAYERS[0]) return true;
    const dh = y + 0.3 + mY - C[1], e = dh >= 0 ? dh / fmin : dh / fmax;
    const o = DOWN[fmin >= UP.length - 1 ? UP.length - 1 : Math.floor(fmin)] * K;
    let k0 = Math.floor((umin + U) * sc) - 1 - mK, k1 = Math.floor((umax + U) * sc) + 1 + mK;
    if (k0 < 0) k0 = 0; if (k1 > K - 1) k1 = K - 1;
    for (let k = k0; k <= k1; k++) if (E[o + k] < e) return true;
    return false;
  }

  return { addWalls, finish, begin, hidden, seen, margin(k, y) { mK = k; mY = y; }, stats: () => ({ ...st }), get active() { return C[7] === 1; } };
}
