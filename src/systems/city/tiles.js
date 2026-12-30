// האריזה הסופית של זוג אריחים (index.js finishTiles) — חישוב טהור על מערכים, בלי three: סיווג המשולשים לרמות הפירוט,
// איחוד השכבות למאגר אחד לזוג (B במראה), אריזת הנורמלים והצבעים, הקופסאות החוסמות ותאי הצל הקרוב.
// רץ ב-Worker (tiles_worker.js) במקביל לשאר עליית המשחק; בלי Worker — אותה פונקציה בחוט הראשי, בחתיכות.
// שכבה = { p, n, c, f, q, count } (המערכים של Geo — geo.js; יכולים להיות ארוכים מ-count).
import { cellsOf, wallPairs } from './occlusion.js';
import { free } from '../../shared/free.js';

const VERT = 0, HTHIN = 1, HWIDE = 2;       // קרקע: אנכי · אופקי צר · אופקי רחב
const SMALL = 1, MIDT = 2, HUGE = 3;        // "שאר הקירות": קטן · דק · רחב (ופנסים/נורות)

function maxEdge2(P, a) {
  let x = P[a] - P[a + 3], y = P[a + 1] - P[a + 4], z = P[a + 2] - P[a + 5];
  let m = x * x + y * y + z * z;
  x = P[a + 3] - P[a + 6]; y = P[a + 4] - P[a + 7]; z = P[a + 5] - P[a + 8];
  m = Math.max(m, x * x + y * y + z * z);
  x = P[a + 6] - P[a]; y = P[a + 7] - P[a + 1]; z = P[a + 8] - P[a + 2];
  return Math.max(m, x * x + y * y + z * z);
}
function cross2of(P, a) { // ריבוע אורך המכפלה הווקטורית (2 × השטח)
  const ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2];
  const vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2];
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  return cx * cx + cy * cy + cz * cz;
}
// opt: { small, thin, thinG (מ'), lamp, glow, mark (סוגי משטח — materials.js K), cell (תאי הצל) }
function classWalls(g, o) {
  const P = g.p, Q = g.q, c = new Uint8Array(g.count / 3), s2 = o.small * o.small;
  for (let k = 0; k < c.length; k++) {
    const kind = Q[k * 12], a = k * 9;
    if (kind === o.lamp || kind === o.glow) { c[k] = HUGE; continue; }
    const e = maxEdge2(P, a);
    c[k] = e < s2 ? SMALL : Math.sqrt(cross2of(P, a)) < o.thin * Math.sqrt(e) ? MIDT : HUGE;
  }
  return c;
}
function classGround(g, o) {
  const P = g.p, N = g.n, c = new Uint8Array(g.count / 3), t2 = o.thinG * o.thinG;
  for (let k = 0; k < c.length; k++) {
    const a = k * 9;
    if (!(Math.abs(N[a + 1]) >= 0.7)) c[k] = VERT;
    else c[k] = cross2of(P, a) / (maxEdge2(P, a) || 1e-9) < t2 ? HTHIN : HWIDE;
  }
  return c;
}

const inUnit = (g) => { const C = g.c, n = g.count * 3; for (let i = 0; i < n; i++) { const v = C[i]; if (!(v >= 0 && v <= 1)) return false; } return true; };

// המאגר של הזוג: הנורמלים והצבעים נארזים תוך כדי ההעתקה (Int8 / Uint16 — כמו Geo.build; צבע מחוץ ל-0..1 — כל המאגר ב-float)
function buffer(layers) {
  let n = 0, unit = true;
  for (const g of layers) if (g && g.count) { n += g.count; if (unit && !inUnit(g)) unit = false; }
  if (!n) return null;
  const B = { n: 0, p: new Float32Array(n * 3), nor: new Int8Array(n * 3), col: unit ? new Uint16Array(n * 3) : new Float32Array(n * 3), f: new Float32Array(n * 2), q: new Float32Array(n * 4), unit };
  return B;
}
function copy(B, g, i, e) { // הקודקודים [i, e)
  const d = B.n, m = e - i;
  if (m > 48) {
    B.p.set(g.p.subarray(i * 3, e * 3), d * 3); B.f.set(g.f.subarray(i * 2, e * 2), d * 2); B.q.set(g.q.subarray(i * 4, e * 4), d * 4);
  } else {
    const sp = g.p, sf = g.f, sq = g.q, dp = B.p, df = B.f, dq = B.q;
    for (let a = i * 3, b = d * 3; a < e * 3; a++, b++) dp[b] = sp[a];
    for (let a = i * 2, b = d * 2; a < e * 2; a++, b++) df[b] = sf[a];
    for (let a = i * 4, b = d * 4; a < e * 4; a++, b++) dq[b] = sq[a];
  }
  const N = g.n, C = g.c, nor = B.nor, col = B.col, unit = B.unit;
  for (let a = i * 3, b = d * 3; a < e * 3; a++, b++) {
    const v = N[a];
    nor[b] = Math.round((v > 1 ? 1 : v < -1 ? -1 : v) * 127);
    col[b] = unit ? Math.round(C[a] * 65535) : C[a];
  }
  B.n += m;
}
function append(B, g, cls = null, want = 0, kind = null) {
  if (!g || !g.count) return;
  const o = B.n;
  if (!cls) copy(B, g, 0, g.count);
  else for (let k = 0, n = cls.length; k < n;) {
    if (cls[k] !== want) { k++; continue; }
    let e = k + 1;
    while (e < n && cls[e] === want) e++;
    copy(B, g, k * 3, e * 3);
    k = e + 1; // המשולש e כבר נבדק ולא נבחר
  }
  if (kind != null) for (let i = o; i < B.n; i++) B.q[i * 4] = kind;
}

function rangeBox(P, a, b) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = a * 3; i < b * 3; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  return x1 < x0 || y1 < y0 || z1 < z0 ? [0, 0, 0, 0, 0, 0] : [x0, y0, z0, x1, y1, z1];
}

function areaOf(P, a, b) {
  let q = 0;
  for (let i = a * 3; i < b * 3; i += 9) {
    const ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2], vx = P[i + 6] - P[i], vy = P[i + 7] - P[i + 1], vz = P[i + 8] - P[i + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    q += Math.sqrt(cx * cx + cy * cy + cz * cz);
  }
  return q;
}

// המשולשים [a, b) לתאי הצל (לפי המרכז), עם גבולות מדויקים לכל תא: [{ k, pos, b: [x0, x1, y0, y1, z0, z1] }]
function shadowCells(P, a, b, S) {
  const slotOf = new Map(), out = [], n = new Array(0), slot = new Int32Array(Math.max(0, (b - a) / 3));
  let lastK = NaN, last = -1;
  for (let t = 0; t < slot.length; t++) {
    const o = (a + t * 3) * 3;
    const k = Math.floor((P[o] + P[o + 3] + P[o + 6]) / 3 / S) * 100000 + Math.floor((P[o + 2] + P[o + 5] + P[o + 8]) / 3 / S);
    if (k !== lastK) {
      lastK = k; last = slotOf.has(k) ? slotOf.get(k) : -1;
      if (last < 0) { last = out.length; slotOf.set(k, last); out.push({ k, pos: null, b: null }); n.push(0); }
    }
    slot[t] = last; n[last] += 9;
  }
  const fill = new Int32Array(out.length);
  out.forEach((c, i) => { c.pos = new Float32Array(n[i]); });
  for (let t = 0; t < slot.length; t++) {
    const o = (a + t * 3) * 3, s = slot[t], arr = out[s].pos, d = fill[s];
    for (let v = 0; v < 9; v++) arr[d + v] = P[o + v];
    fill[s] = d + 9;
  }
  for (const c of out) { const q = rangeBox(c.pos, 0, c.pos.length / 3); c.b = [q[0], q[3], q[1], q[4], q[2], q[5]]; }
  return out;
}

// r4-fast2x: קודקוד שזהה בכל המאפיינים (ביט מול ביט) לאחד מ-WIN האחרונים — אותו קודקוד. ריבוע שולח לכרטיס 4 קודקודים ולא 6,
// והתמונה זהה. האינדקס באותו סדר של הקודקודים המקוריים, ולכן כל הטווחים (wr / gr / pz / r2…) נשארים אותם מספרים.
const WIN = 8;
function indexed(B) {
  const n = B.n, idx = new Uint32Array(n), { p, nor, col, f, q } = B;
  // השוואת ביטים (‎-0 מול 0, NaN): דרך Uint32
  const P = new Uint32Array(p.buffer, p.byteOffset, n * 3), F = new Uint32Array(f.buffer, f.byteOffset, n * 2), Q = new Uint32Array(q.buffer, q.byteOffset, n * 4);
  let m = 0;
  for (let i = 0; i < n; i++) {
    const a = i * 3, c = i * 2, d = i * 4;
    let j = m - 1;
    const lo = Math.max(0, m - WIN);
    for (; j >= lo; j--) {
      const b = j * 3, e = j * 2, g = j * 4;
      if (P[a] === P[b] && P[a + 1] === P[b + 1] && P[a + 2] === P[b + 2] && nor[a] === nor[b] && nor[a + 1] === nor[b + 1] && nor[a + 2] === nor[b + 2]
        && F[c] === F[e] && F[c + 1] === F[e + 1] && col[a] === col[b] && col[a + 1] === col[b + 1] && col[a + 2] === col[b + 2]
        && Q[d] === Q[g] && Q[d + 1] === Q[g + 1] && Q[d + 2] === Q[g + 2] && Q[d + 3] === Q[g + 3]) break;
    }
    if (j < lo) {
      j = m++;
      if (j !== i) {
        const b = j * 3, e = j * 2, g = j * 4;
        P[b] = P[a]; P[b + 1] = P[a + 1]; P[b + 2] = P[a + 2]; nor[b] = nor[a]; nor[b + 1] = nor[a + 1]; nor[b + 2] = nor[a + 2];
        col[b] = col[a]; col[b + 1] = col[a + 1]; col[b + 2] = col[a + 2]; F[e] = F[c]; F[e + 1] = F[c + 1];
        Q[g] = Q[d]; Q[g + 1] = Q[d + 1]; Q[g + 2] = Q[d + 2]; Q[g + 3] = Q[d + 3];
      }
    }
    idx[i] = j;
  }
  const out = { p: p.slice(0, m * 3), nor: nor.slice(0, m * 3), col: col.slice(0, m * 3), f: f.slice(0, m * 2), q: q.slice(0, m * 4), i: m <= 65535 ? Uint16Array.from(idx) : idx };
  free(p, nor, col, f, q); if (out.i !== idx) free(idx);
  return out;
}

/**
 * זוג אריחים: A, B — רשימות של אריחים ({ walls, bld, bldFar, ground, marks, base }); ב"זוג קל" A = שני האריחים ו-B ריק.
 * מחזיר: w / g — המאפיינים של הקירות / הקרקע (‏i — האינדקס, באורך מספר הקודקודים לפני האיחוד: הטווחים הם בתוכו); sides — לכל צד הטווחים לרמות הפירוט והקופסאות; pair — רשת הזוג; cells — תאי הצל.
 */
export function packPair({ A, B, opt }) {
  const all = [...A, ...B];
  const W = buffer(all.flatMap((t) => [t.bld, t.walls, t.bldFar])), G = buffer(all.flatMap((t) => [t.ground, t.base, t.marks]));
  const cw = new Map(), cg = new Map();
  for (const t of all) { if (t.walls) cw.set(t, classWalls(t.walls, opt)); if (t.ground) cg.set(t.ground, classGround(t.ground, opt)); if (t.base) cg.set(t.base, classGround(t.base, opt)); }
  // A: [מלא | קטנים | שאר דק | שאר רחב | מפושט] · B במראה: [מפושט | שאר רחב | שאר דק | קטנים | מלא] (וכך גם בקרקע)
  // — הרחוקים באמצע
  const wPart = { bld: (t) => append(W, t.bld), small: (t) => append(W, t.walls, cw.get(t), SMALL), mid: (t) => append(W, t.walls, cw.get(t), MIDT), huge: (t) => append(W, t.walls, cw.get(t), HUGE), far: (t) => append(W, t.bldFar) };
  const flat = (t, c) => { append(G, t.ground, cg.get(t.ground), c); append(G, t.base, cg.get(t.base), c); };
  const gPart = { v: (t) => flat(t, VERT), m: (t) => append(G, t.marks, null, 0, opt.mark), ht: (t) => flat(t, HTHIN), hw: (t) => flat(t, HWIDE) };
  const emit = (grp, order, part, buf) => {
    const at = {};
    for (const k of order) { at[k] = buf ? buf.n : 0; if (buf) for (const t of grp) part[k](t); at[k + '1'] = buf ? buf.n : 0; }
    return at;
  };
  const wa = emit(A, ['bld', 'small', 'mid', 'huge', 'far'], wPart, W), ga = emit(A, ['v', 'm', 'ht', 'hw'], gPart, G);
  const wb = emit(B, ['far', 'huge', 'mid', 'small', 'bld'], wPart, W), gb = emit(B, ['hw', 'ht', 'm', 'v'], gPart, G);
  // טווחים [התחלה, אורך] לכל רמה: 0 קרוב, 1 בינוני, 2 רחוק, 3 רחוק מאוד (בקרקע — כמו 2)
  // pz — מעבר העומק המקדים: [רמה 0: הבניינים המלאים | רמה 1: "שאר רחב" + המפושטים] — רציפים בשני הצדדים
  const R = (a, b) => [a, b - a];
  // r4-fast2x: אריחי הנמל (205, 306, 606) — רוב השטח שלהם הוא מכולות ומנופים ("שאר רחב") ולא בניינים, והמעבר המקדים של
  // הבניינים כיסה שם רק 13–24%: כל פיקסל של ערימת מכולות הוצלל כמה פעמים. שם יש ל-pz טווח שלישי לרמה 0: "שאר רחב"
  const wide = (w) => (W && areaOf(W.p, w.huge, w.huge1) > areaOf(W.p, w.bld, w.bld1) ? R(w.huge, w.huge1) : []);
  const sides = [], cells = [];
  const side = (which, wr, gr, pz, sh) => {
    sides.push({
      which, wr, gr, pz,
      wBox: wr[1] + wr[3] > 0 ? rangeBox(W.p, Math.min(wr[0], wr[2]), Math.max(wr[0] + wr[1], wr[2] + wr[3])) : null,
      gBox: gr[1] > 0 ? rangeBox(G.p, gr[0], gr[0] + gr[1]) : null,
      // התאים להסתרה (occlusion.js)
      wc: wr[1] + wr[3] > 0 ? cellsOf(W, Math.min(wr[0], wr[2]), Math.max(wr[0] + wr[1], wr[2] + wr[3])) : null,
      gc: gr[1] > 0 ? cellsOf(G, gr[0], gr[0] + gr[1]) : null,
    });
    if (W) for (const c of shadowCells(W.p, sh[0], sh[1], opt.cell)) cells.push(c);
  };
  if (A.length) side('A', [...R(wa.bld, wa.huge1), ...R(wa.small, wa.far1), ...R(wa.mid, wa.far1), ...R(wa.huge, wa.far1)], [...R(ga.v, ga.hw1), ...R(ga.m, ga.hw1), ...R(ga.ht, ga.hw1), ...R(ga.hw, ga.hw1)], [...R(wa.bld, wa.bld1), ...R(wa.huge, wa.far1), ...wide(wa)], [wa.mid, wa.far1]);
  if (B.length) side('B', [...R(wb.huge, wb.bld1), ...R(wb.far, wb.small1), ...R(wb.far, wb.mid1), ...R(wb.far, wb.huge1)], [...R(gb.hw, gb.v1), ...R(gb.hw, gb.m1), ...R(gb.hw, gb.ht1), ...R(gb.hw, gb.hw1)], [...R(wb.bld, wb.bld1), ...R(wb.far, wb.huge1), ...wide(wb)], [wb.far, wb.mid1]);
  // רשת הזוג (רק כששני האריחים קיימים): החלקים הרחוקים של שניהם — מ"שאר" של A עד "שאר" של B
  // r2 / r3 — הטווח של רמה 2 / 3 (רמה 3 רק כששני האריחים ברמה 3)
  let pair = null;
  if (A.length && B.length) {
    pair = { r2: R(wa.mid, wb.mid1), r3: R(wa.huge, wb.huge1), g2: R(ga.ht, gb.ht1), g3: R(ga.hw, gb.hw1), wBox: null, gBox: null };
    if (pair.r2[1] > 0) pair.wBox = rangeBox(W.p, wa.mid, wb.mid1);
    if (pair.g2[1] > 0) pair.gBox = rangeBox(G.p, ga.ht, gb.ht1);
  }
  const attrs = (B0) => (B0 && B0.n ? indexed(B0) : null);
  // הקירות החוסמים (occlusion.js): הבניינים, ו"שאר הקירות" (בנייני ציון, גדרות, מחסנים) — רק מה שמצויר בכל רמות הפירוט (רחב, לא פנסים)
  const occ = [];
  for (const t of all) {
    const c = cw.get(t), Q = t.walls && t.walls.q;
    for (const w of [wallPairs(t.bld, t.bldFar), t.walls ? wallPairs(t.walls, t.walls, (g, i) => c[i / 3] === HUGE && Q[i * 4] !== opt.lamp && Q[i * 4] !== opt.glow) : null]) if (w && w.length) occ.push(w);
  }
  return { w: attrs(W), g: attrs(G), sides, pair, cells, occ };
}
// המאגרים של שכבה / תוצאה — להעברה בלי העתקה (postMessage)
export function transfers(o) {
  const out = [];
  for (const L of o.w || o.g || o.cells ? [o.w, o.g] : [o]) if (L) for (const k in L) if (L[k] && L[k].buffer) out.push(L[k].buffer);
  for (const c of o.cells || []) out.push(c.pos.buffer);
  return out;
}
