// המשטח שמצויר באמת ליד השחקן (city.standLift): נעליים וגלגלים עומדים עליו, ולא שקועים בריצוף או מרחפים מעליו.
// הרצפות של העיר נבנות בעשרות מקומות (רחבות, טיילת, שוליים, תחנות דלק, תצפיות…), כל אחת בגובה שלה מעל קרקע המשחק. במקום רשימת
// גבהים — ה-Worker של האריזה (tiles_worker.js) שומר את המשולשים שפונים למעלה וקרובים לקרקע, ולפי בקשה מחזיר את אלה שסביב השחקן,
// מסודרים בתאים של 2 מ'. החוט הראשי רק קורא: כמה משולשים לנקודה, בלי בנייה ובלי סריקה.
// בלי Worker, או לפני התשובה הראשונה, או רחוק מהשחקן — city.standLift כמו קודם (לפי סוג השטח).
import { free } from '../../shared/free.js';
const BIG = 32, FINE = 2;
export const REACH = 36;            // מ' מהשחקן לכל צד
// כמה מותר למשטח להיות מעל / מתחת לקרקע המשחק: רצפה — גם מוגבהת (הטרמינל); משהו שבנוי על הרצפה — עד מדרגה (גבוה יותר — ספסל, קיר נמוך)
const UP = [0.7, 0.35], DOWN = 0.4;

// ---------- בתוך ה-Worker ----------
export function createStore() {
  let T = new Float32Array(9 * 65536), W = new Uint8Array(65536), n = 0; // W: ‏0 — רצפה, 1 — בנוי עליה
  const cells = new Map(), top = new Map(); // top — הרצפה הגבוהה בכל תא (מה שגבוה ממנה הוא גג)
  const key = (i, j) => i * 4096 + j;
  function put(P, a, built) {
    if (n === W.length) { const b = new Float32Array(T.length * 2), c = new Uint8Array(n * 2); b.set(T); c.set(W); free(T, W); T = b; W = c; }
    W[n] = built;
    for (let v = 0; v < 9; v++) T[n * 9 + v] = P[a + v];
    const i0 = Math.floor(Math.min(P[a], P[a + 3], P[a + 6]) / BIG), i1 = Math.floor(Math.max(P[a], P[a + 3], P[a + 6]) / BIG);
    const j0 = Math.floor(Math.min(P[a + 2], P[a + 5], P[a + 8]) / BIG), j1 = Math.floor(Math.max(P[a + 2], P[a + 5], P[a + 8]) / BIG);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j), l = cells.get(k); if (l) l.push(n); else cells.set(k, [n]); }
    n++;
  }
  // פונה למעלה (עד ~37°) ולא פירור
  function flat(P, a) {
    const ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2];
    const cy = uz * vx - ux * vz;
    if (!(Math.abs(cy) > 0.02)) return false;
    const cx = uy * vz - uz * vy, cz = ux * vy - uy * vx;
    return cy * cy > 0.64 * (cx * cx + cy * cy + cz * cz);
  }
  return {
    // הרצפות של אריח (שכבות ground / base). g — { p, count }
    ground(g) {
      const P = g.p;
      for (let a = 0, e = g.count * 3; a < e; a += 9) {
        if (!flat(P, a)) continue;
        put(P, a, 0);
        const k = key(Math.floor(P[a] / BIG), Math.floor(P[a + 2] / BIG)), y = Math.max(P[a + 1], P[a + 4], P[a + 7]), t = top.get(k);
        if (t == null || y > t) top.set(k, y);
      }
    },
    // הנמכות המדרכה במעברי החצייה (street/marks.js) בשכבת הסימונים: רק המשולשים המשופעים — הצבע השטוח עבה ס"מ וחצי ולא נחוץ כאן.
    // בלי זה מי שעומד על ההנמכה מצויר בגובה הכביש שמתחתיה, והנעליים בתוכה
    ramps(g) {
      const P = g.p;
      for (let a = 0, e = g.count * 3; a < e; a += 9) {
        if (Math.max(P[a + 1], P[a + 4], P[a + 7]) - Math.min(P[a + 1], P[a + 4], P[a + 7]) < 0.05 || !flat(P, a)) continue;
        const ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2];
        const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
        if (cx * cx + cz * cz > 0.0225 * cy * cy) put(P, a, 0); // שיפוע מעל 15%
      }
    },
    // מה שבנוי על הרצפה (קירות, בניינים, פרטים) — רק מה שבגובה הקרקע: מדרגות, בסיסים, איי משאבות; לא גגות
    built(g) {
      const P = g.p;
      let li = NaN, lj = NaN, t = 0;
      for (let a = 0, e = g.count * 3; a < e; a += 9) {
        if (!flat(P, a)) continue;
        const i = Math.floor(P[a] / BIG), j = Math.floor(P[a + 2] / BIG);
        if (i !== li || j !== lj) {
          li = i; lj = j; t = -Infinity;
          for (let q = i - 1; q <= i + 1; q++) for (let r = j - 1; r <= j + 1; r++) { const v = top.get(key(q, r)); if (v > t) t = v; }
        }
        if (Math.min(P[a + 1], P[a + 4], P[a + 7]) < t + 1) put(P, a, 1);
      }
    },
    size: () => n,
    query(x, z, r) {
      const x0 = Math.floor((x - r) / FINE) * FINE, z0 = Math.floor((z - r) / FINE) * FINE, w = Math.ceil((2 * r) / FINE) + 1;
      const pick = [], seen = new Set();
      for (let i = Math.floor(x0 / BIG); i <= Math.floor((x0 + w * FINE) / BIG); i++) for (let j = Math.floor(z0 / BIG); j <= Math.floor((z0 + w * FINE) / BIG); j++) {
        for (const t of cells.get(key(i, j)) || []) if (!seen.has(t)) { seen.add(t); pick.push(t); }
      }
      const start = new Uint32Array(w * w + 1), box = new Int16Array(pick.length * 4), cl = (v) => (v < 0 ? 0 : v > w - 1 ? w - 1 : v);
      let m = 0;
      const keep = [];
      for (const t of pick) {
        const a = t * 9, ax = Math.min(T[a], T[a + 3], T[a + 6]), bx = Math.max(T[a], T[a + 3], T[a + 6]), az = Math.min(T[a + 2], T[a + 5], T[a + 8]), bz = Math.max(T[a + 2], T[a + 5], T[a + 8]);
        if (bx < x0 || bz < z0 || ax > x0 + w * FINE || az > z0 + w * FINE) continue;
        const o = m * 4;
        box[o] = cl(Math.floor((ax - x0) / FINE)); box[o + 1] = cl(Math.floor((bx - x0) / FINE)); box[o + 2] = cl(Math.floor((az - z0) / FINE)); box[o + 3] = cl(Math.floor((bz - z0) / FINE));
        for (let i = box[o]; i <= box[o + 1]; i++) for (let j = box[o + 2]; j <= box[o + 3]; j++) start[i * w + j + 1]++;
        keep.push(t); m++;
      }
      for (let k = 0; k < w * w; k++) start[k + 1] += start[k];
      const at = start.slice(0, w * w), idx = new Uint32Array(start[w * w]), tri = new Float32Array(m * 9);
      for (let k = 0; k < m; k++) {
        const o = k * 4, a = keep[k] * 9;
        for (let v = 0; v < 9; v++) tri[k * 9 + v] = T[a + v];
        for (let i = box[o]; i <= box[o + 1]; i++) for (let j = box[o + 2]; j <= box[o + 3]; j++) idx[at[i * w + j]++] = k * 2 + W[keep[k]];
      }
      return { x0, z0, w, start, idx, tri };
    },
  };
}

// ---------- בחוט הראשי ----------
export function createSurface(worker) {
  let S = null, cx = NaN, cz = NaN, busy = false, seq = 0, rev = 0;
  const sent = new Set();
  return {
    // פעם בכמה צעדים: השחקן התרחק מהמרכז — מבקשים את הסביבה החדשה (בקשה אחת בכל פעם)
    follow(x, z) {
      if (busy || (Math.abs(x - cx) < 10 && Math.abs(z - cz) < 10)) return;
      busy = true; cx = x; cz = z;
      worker.postMessage({ surf: ++seq, x, z, r: REACH });
    },
    // תא פרטים שנבנה עכשיו (איי משאבות, מדרגות): המערך של הבונה עובר ל-Worker בלי העתקה, פעם אחת לכל תא
    detail(id, g, x, z, half) {
      if (sent.has(id)) return;
      sent.add(id);
      worker.postMessage({ surf: -1, p: g.p, count: g.count }, [g.p.buffer]);
      if (Math.abs(x - cx) < half + REACH && Math.abs(z - cz) < half + REACH) cx = NaN; // קרוב — לבקש שוב
    },
    got(m) { busy = false; if (m.surf === seq && m.start) { S = m; rev++; } },
    rev: () => rev,
    covers: (x, z) => !!S && x > S.x0 && z > S.z0 && x < S.x0 + S.w * FINE && z < S.z0 + S.w * FINE,
    // הגובה של המשטח המצויר מעל (או מתחת) לקרקע g; null — לא מצויר כאן כלום
    lift(x, z, g) {
      if (!S) return null;
      const i = Math.floor((x - S.x0) / FINE), j = Math.floor((z - S.z0) / FINE);
      if (i < 0 || j < 0 || i >= S.w || j >= S.w) return null;
      const T = S.tri;
      let best = null;
      for (let k = S.start[i * S.w + j], e = S.start[i * S.w + j + 1]; k < e; k++) {
        const id = S.idx[k], a = (id >> 1) * 9, ux = T[a + 3] - T[a], uz = T[a + 5] - T[a + 2], vx = T[a + 6] - T[a], vz = T[a + 8] - T[a + 2], px = x - T[a], pz = z - T[a + 2];
        const den = ux * vz - uz * vx, s = (px * vz - pz * vx) / den, t = (ux * pz - uz * px) / den;
        if (!(s >= -1e-5 && t >= -1e-5 && s + t <= 1.00001)) continue;
        const d = T[a + 1] + s * (T[a + 4] - T[a + 1]) + t * (T[a + 7] - T[a + 1]) - g;
        if (d <= UP[id & 1] && d >= -DOWN && (best == null || d > best)) best = d;
      }
      return best;
    },
  };
}
