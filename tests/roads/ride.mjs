// בדיקת הכביש מול הקרקע והנסיעה (סבב 5) — חלק מ-tests/roads/check.mjs:
//  ח. ride_profile — "קפיצה אנכית בנסיעה" (אנליטי): הקרקע הפיזית שהרכב רואה (heightAt, ועל גשר — הסיפון מ-heightOnRoad,
//     בדיוק כמו vehicles/ground.js) לאורך הנתיב הימני בשני הכיוונים, בכל הקשתות highway/avenue ובכל הגשרים (כולל גישות);
//     ממוצע נע (בסיס הגלגלים, ובמהירות — ~0.12 שנ' נסיעה, כמו סינון המתלים), תאוצה אנכית a = v²·y'' במהירות הנסיעה (כביש מהיר 90, שדרה 60, גשר 110 קמ"ש).
//     a < −9.8 (ניתוק בפסגה) — גבוהה; |a| > 6 — בינונית; קפיצה של ≥ 6 ס"מ בחצי מטר — מדרגה.
//     (הבוט עם הפיזיקה האמיתית — tests/roads/drive.mjs; הדוח שלו מצורף לדוח הזה כ-drive_jump.)
//  ט. road_vs_ground — המשטח המצויר מול: (1) רשת השטח שהמשחק מצייר (world/terrain_gen.js, רמת הפירוט הקרובה, כולל השקיעה
//     מתחת לכבישים) — שטח שבוקע מעל האספלט/המדרכה = "כביש ששוקע בקרקע"; (2) הקרקע הפיזית של הרכב — משטח שגבוה ממנה ביותר
//     מ-0.35 מ' (הגלגלים "נבלעים") או נמוך ממנה (הרכב מרחף מעל האספלט).
//  י. edge_gap — השפה החיצונית של המדרכה/השוליים מול השטח שלידה: "תלויה" באוויר (מתחת לדופן רואים רווח) או קבורה בשטח.
import { hits, triY } from './lib.mjs';
import { ROAD_LIFT, CURB_H } from '../../src/systems/city/roads.js';
import { buildMasks, MAP, NA } from '../../src/systems/world/masks.js';
import { LODS } from '../../src/systems/world/terrain_tiles.js';
import { heightAt } from '../../src/shared/terrain.js';

const G = 9.81;

export function rideChecks(B, add, opts = {}) {
  const { net, H } = B;
  const E = net.E;
  const out = { profiles: 0, km: 0, samples: 0 };

  // ---- עותק של city.heightOnRoad (index.js): קטעי הסיפון מ-q.samples, ברוחב hw+sw+0.6, הקטע הקרוב (קטע ext — null) ----
  const CELL = 50, grid = new Map();
  for (const q of E) {
    if (!q.e.bridge || !q.samples) continue;
    const S = q.samples;
    for (let i = 0; i + 1 < S.length; i++) {
      const seg = { ax: S[i].x, az: S[i].z, bx: S[i + 1].x, bz: S[i + 1].z, ya: S[i].deck, yb: S[i + 1].deck, w: q.hw + q.sw + 0.6, ext: !!(S[i].ext || S[i + 1].ext) };
      const x0 = Math.floor((Math.min(seg.ax, seg.bx) - 20) / CELL), x1 = Math.floor((Math.max(seg.ax, seg.bx) + 20) / CELL);
      const z0 = Math.floor((Math.min(seg.az, seg.bz) - 20) / CELL), z1 = Math.floor((Math.max(seg.az, seg.bz) + 20) / CELL);
      for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) { const k = a * 1000 + b; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(seg); }
    }
  }
  const heightOnRoad = (x, z) => {
    const l = grid.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL));
    if (!l) return null;
    let best = null;
    for (const s of l) {
      const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / L2));
      const d = Math.hypot(s.ax + dx * t - x, s.az + dz * t - z);
      if (d <= s.w && (!best || d < best.d)) best = { d, y: s.ya + (s.yb - s.ya) * t, ext: s.ext };
    }
    return best && !best.ext ? best.y : null; // כמו index.js: הקטע הקרוב הוא "המשך" אחרי קצה הגשר — אין סיפון
  };
  // הקרקע הפיזית (vehicles/ground.js + physics.js): גשר מתקבל אם הוא מעל heightAt − 0.5, ואז max(קרקע, גשר)
  const ground = (x, z) => { const h = H(x, z); const b = heightOnRoad(x, z); return b != null && b > h - 0.5 ? Math.max(h, b) : h; };

  // ---- רשת השטח שהמשחק מצייר (רמה 0: 128 קטעים לאריח של 500 מ', שקיעה מתחת לכבישים) ----
  const masks = opts.masks || buildMasks(B.world);
  const road = masks.road, cs = MAP / NA;
  const L0 = LODS[0], TILE = 500, d = TILE / L0.segs;
  const vcache = new Map();
  const vy = (gx, gz) => {
    const k = gx * 4096 + gz;
    let y = vcache.get(k);
    if (y === undefined) {
      const x = gx * d, z = gz * d;
      y = heightAt(x, z);
      if (x >= 0 && z >= 0 && x < MAP && z < MAP && road[Math.floor(z / cs) * NA + Math.floor(x / cs)]) y -= L0.sink;
      vcache.set(k, y);
    }
    return y;
  };
  const meshY = (x, z) => {
    const gx = Math.floor(x / d), gz = Math.floor(z / d);
    const fx = x / d - gx, fz = z / d - gz;
    // האלכסון מתחלף כמו ב-tileIndex: (i+j) זוגי — (i,j+1)→(i+1,j); אי־זוגי — (i,j)→(i+1,j+1) (האינדקסים מקומיים לאריח; 128 זוגי — אותה זוגיות)
    const y00 = vy(gx, gz), y10 = vy(gx + 1, gz), y01 = vy(gx, gz + 1), y11 = vy(gx + 1, gz + 1);
    if ((gx + gz) & 1) return fx >= fz ? y00 + (y10 - y00) * fx + (y11 - y10) * fz : y00 + (y01 - y00) * fz + (y11 - y01) * fx;
    return fx + fz <= 1 ? y00 + (y10 - y00) * fx + (y01 - y00) * fz : y11 + (y01 - y11) * (1 - fx) + (y10 - y11) * (1 - fz);
  };

  // המשטח המצויר בנקודה: המשולש (כביש/שוליים/מדרכה) הקרוב לגובה הצפוי
  const drawnY = (x, z, near, filter) => {
    let best = null;
    for (const t of hits(B, x, z, filter, 0.03)) { const y = triY(t, x, z); if (Math.abs(y - near) < 2.5 && (best == null || Math.abs(y - near) < Math.abs(best - near))) best = y; }
    return best;
  };
  const isRoadT = (t) => t.cls === 'road' || t.cls === 'shoulder';
  const isWalkT = (t) => t.cls === 'walk';

  const agg = new Map();
  const bump = (key, sev, x, z, val, info) => {
    const order = { high: 0, medium: 1, low: 2 };
    const a = agg.get(key);
    if (!a || order[sev] < order[a.sev] || (sev === a.sev && Math.abs(val) > Math.abs(a.val))) agg.set(key, { sev, x, z, val, info, n: (a ? a.n : 0) + 1 });
    else a.n++;
  };

  const along = (q, s) => {
    const P = q.pts, A = q.arcS;
    s = Math.max(0, Math.min(q.L, s));
    let i = 1; while (i < A.length - 1 && A[i] < s) i++;
    const a = P[i - 1], b = P[i], seg = A[i] - A[i - 1] || 1e-6, t = (s - A[i - 1]) / seg;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / seg, (b[1] - a[1]) / seg];
  };

  // ---- ח. פרופיל הנסיעה ----
  for (const q of E) {
    const cls = q.e.cls;
    const brg = !!q.e.bridge;
    if (!(cls === 'highway' || cls === 'avenue' || brg)) continue;
    if (q.L < 8) continue;
    const v = brg && q.e.bridgeType !== 'approach' && q.e.bridgeType !== 'quay' ? 110 / 3.6 : cls === 'highway' ? 90 / 3.6 : 60 / 3.6; // גישה לגשר (עד צומת) ורציף — מהירות הכביש
    const lane = Math.max(1.8, q.hw * 0.5);
    for (const dir of [1, -1]) {
      const h = 0.5, n = Math.floor(q.L / h);
      const Y = new Float64Array(n + 1), X = new Float64Array(n + 1), Z = new Float64Array(n + 1);
      for (let i = 0; i <= n; i++) {
        const s = dir > 0 ? i * h : q.L - i * h;
        const p = along(q, s);
        // כיוון מוחלק (±2 מ', כמו ב-roads.js) — בפינה של הקו ההיסט לא "קופץ" מצד לצד
        const pa = along(q, s - 2), pb = along(q, s + 2);
        let tx = (pb[0] - pa[0]) * dir, tz = (pb[1] - pa[1]) * dir; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        const x = p[0] - tz * lane, z = p[1] + tx * lane; // ימין לכיוון הנסיעה = (-tz, tx)
        X[i] = x; Z[i] = z; Y[i] = ground(x, z);
      }
      out.profiles++; out.km += q.L / 1000; out.samples += n + 1;
      // המרכב "רואה" את הממוצע של הגלגלים, אחרי סינון של המתלים: ממוצע נע על ~0.12 שנ' נסיעה (לפחות בסיס הגלגלים)
      const wb = Math.max(1, Math.round(Math.max(2.7, v * 0.12) / 2 / h));
      const C = (i) => { let sum = 0; for (let k = -wb; k <= wb; k++) sum += Y[Math.max(0, Math.min(n, i + k))]; return sum / (2 * wb + 1); };
      const k1 = Math.round(1 / h);
      for (let i = k1 + wb; i <= n - k1 - wb; i++) {
        const a = (v * v * (C(i + k1) - 2 * C(i) + C(i - k1))) / ((k1 * h) ** 2);
        const where = `e${q.e.id}${dir > 0 ? '→' : '←'}`;
        if (a < -G) bump(`ride|${q.e.id}|${dir}|${Math.floor(i * h / 25)}`, 'high', X[i], Z[i], a, `${where} ניתוק בפסגה: ${a.toFixed(1)} מ'/ש² ב-${Math.round(v * 3.6)} קמ"ש${brg ? ' (גשר)' : ''}`);
        else if (Math.abs(a) > 6) bump(`ride|${q.e.id}|${dir}|${Math.floor(i * h / 25)}`, 'medium', X[i], Z[i], a, `${where} תאוצה אנכית ${a.toFixed(1)} מ'/ש² ב-${Math.round(v * 3.6)} קמ"ש${brg ? ' (גשר)' : ''}`);
      }
      for (let i = 1; i + 1 < n; i++) {
        // קפיצה ביחס לשיפוע (הפרש שני) — לא שיפוע תלול וחלק
        const dy = Y[i + 1] - Y[i] - (Y[i] - Y[i - 1] + Y[i + 2] - Y[i + 1]) / 2;
        if (Math.abs(dy) >= 0.06) bump(`step|${q.e.id}|${Math.floor(i * h / 10)}`, Math.abs(dy) > 0.2 ? 'high' : 'medium', X[i], Z[i], dy, `e${q.e.id} מדרגה בקרקע הפיזית ${dy.toFixed(2)} מ'`);
      }
    }
  }
  for (const [key, a] of agg) add(key.startsWith('step') ? 'ride_step' : 'ride_profile', a.sev, a.x, a.z, a.info + (a.n > 1 ? ` · ${a.n} נקודות` : ''));
  agg.clear();

  // ---- ט+י. המשטח מול השטח ----
  // הדפנות האנכיות (אבן שפה / הדופן החיצונית של המדרכה) — לחיפוש התחתית של הדופן ליד השפה
  // שני המשולשים של כל מרובע מאוחדים (באותם קצוות) — לכל קצה: התחתית והראש
  const CG = 6, cgrid = new Map(), quads = new Map();
  for (const c of B.curbs) {
    const r = (v) => Math.round(v * 100);
    const fwd = r(c.x0) < r(c.x1) || (r(c.x0) === r(c.x1) && r(c.z0) <= r(c.z1));
    const e0 = fwd ? [c.x0, c.z0, c.lo0, c.hi0] : [c.x1, c.z1, c.lo1, c.hi1], e1 = fwd ? [c.x1, c.z1, c.lo1, c.hi1] : [c.x0, c.z0, c.lo0, c.hi0];
    const key = [r(e0[0]), r(e0[1]), r(e1[0]), r(e1[1])].join(':');
    const m = quads.get(key);
    if (m) { m.lo0 = Math.min(m.lo0, e0[2]); m.hi0 = Math.max(m.hi0, e0[3]); m.lo1 = Math.min(m.lo1, e1[2]); m.hi1 = Math.max(m.hi1, e1[3]); continue; }
    const f = { x0: e0[0], z0: e0[1], lo0: e0[2], hi0: e0[3], x1: e1[0], z1: e1[1], lo1: e1[2], hi1: e1[3] };
    quads.set(key, f);
    const k = Math.floor((f.x0 + f.x1) / 2 / CG) * 100003 + Math.floor((f.z0 + f.z1) / 2 / CG);
    let a = cgrid.get(k); if (!a) cgrid.set(k, (a = [])); a.push(f);
  }
  const skirtBottom = (x, z, top) => {
    let best = null;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of cgrid.get((Math.floor(x / CG) + i) * 100003 + Math.floor(z / CG) + j) || []) {
      const dx = c.x1 - c.x0, dz = c.z1 - c.z0, l2 = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - c.x0) * dx + (z - c.z0) * dz) / l2));
      if (Math.hypot(c.x0 + dx * t - x, c.z0 + dz * t - z) > 0.35) continue;
      if (Math.abs(c.hi0 + (c.hi1 - c.hi0) * t - top) > 0.2) continue; // הדופן של המשטח הזה (ראש הדופן = פני המדרכה)
      const yb = c.lo0 + (c.lo1 - c.lo0) * t;
      if (best == null || yb < best) best = yb;
    }
    return best;
  };
  let nPts = 0;
  for (const q of E) {
    const S = q.draw || q.samples;
    if (!S || S.length < 2) continue;
    const sOut = q.sw > 0 ? q.sw : q.shoulder && !q.struct ? 1.6 : 0.6;
    for (let s = S[0].s + 1; s < S[S.length - 1].s - 1; s += 2) {
      const p = along(q, s);
      const rx = -p[3], rz = p[2];
      const phys0 = ground(p[0], p[1]);
      // על הכביש: כמה נקודות לרוחב
      for (const o of [-q.hw + 0.4, -q.hw * 0.4, 0, q.hw * 0.4, q.hw - 0.4]) {
        const x = p[0] + rx * o, z = p[1] + rz * o;
        const yd = drawnY(x, z, phys0 + ROAD_LIFT, isRoadT);
        if (yd == null) continue;
        nPts++;
        const ph = ground(x, z), tm = q.struct ? -Infinity : meshY(x, z);
        if (tm > yd - 0.005) bump(`thru|${q.e.id}|${Math.floor(s / 30)}`, tm > yd + 0.08 ? 'medium' : 'low', x, z, tm - yd, `e${q.e.id} השטח בוקע מעל האספלט (${(tm - yd).toFixed(2)} מ')`);
        const dd = yd - ph;
        if (dd > 0.35) bump(`sink|${q.e.id}|${Math.floor(s / 30)}`, dd > 0.6 ? 'medium' : 'low', x, z, dd, `e${q.e.id} האספלט ${dd.toFixed(2)} מ' מעל הקרקע הפיזית — הגלגלים "נבלעים"`);
        else if (dd < -0.04) bump(`hover|${q.e.id}|${Math.floor(s / 30)}`, dd < -0.15 ? 'medium' : 'low', x, z, dd, `e${q.e.id} הקרקע הפיזית ${(-dd).toFixed(2)} מ' מעל האספלט — הרכב מרחף`);
      }
      // השפה החיצונית (מדרכה/שוליים) מול השטח שלידה — רק ביבשה (לא על מבנה גשר)
      if (q.struct) continue;
      for (const sd of [-1, 1]) {
        const oi = q.hw + sOut - 0.15, oo = q.hw + sOut + 0.35;
        const xi = p[0] + rx * oi * sd, zi = p[1] + rz * oi * sd;
        const filt = q.sw > 0 ? isWalkT : isRoadT;
        const yo = drawnY(xi, zi, phys0 + ROAD_LIFT + (q.sw > 0 ? CURB_H : 0), filt);
        if (yo == null) continue;
        const xo = p[0] + rx * oo * sd, zo = p[1] + rz * oo * sd;
        if (hits(B, xo, zo, () => true, 0).length) continue; // מעבר לשפה יש משטח אחר (צומת, כביש שכן)
        const tm = meshY(xo, zo);
        // תחתית הדופן החיצונית (נמדדת בגאומטריה); בשוליים בלי דופן — השפה עצמה
        const xe = p[0] + rx * (q.hw + sOut) * sd, ze = p[1] + rz * (q.hw + sOut) * sd;
        const bot = q.sw > 0 ? skirtBottom(xe, ze, yo) : null;
        const gap = (bot != null ? bot : yo) - tm;
        if (gap > 0.05) bump(`gap|${q.e.id}|${sd}|${Math.floor(s / 30)}`, gap > 0.4 ? 'medium' : 'low', xo, zo, gap, `e${q.e.id} שפה "תלויה": רווח של ${gap.toFixed(2)} מ' מתחת ל${q.sw > 0 ? 'מדרכה' : 'שוליים'}`);
        if (tm - yo > 0.3) bump(`bury|${q.e.id}|${sd}|${Math.floor(s / 30)}`, tm - yo > 0.8 ? 'medium' : 'low', xo, zo, tm - yo, `e${q.e.id} השטח ${(tm - yo).toFixed(2)} מ' מעל שפת ה${q.sw > 0 ? 'מדרכה' : 'שוליים'} (שפה חדה)`);
      }
    }
  }
  const T = { thru: 'terrain_through', sink: 'surface_float', hover: 'surface_hover', gap: 'edge_gap', bury: 'edge_buried' };
  for (const [key, a] of agg) add(T[key.split('|')[0]], a.sev, a.x, a.z, a.info + (a.n > 1 ? ` · ${a.n} נקודות` : ''));
  out.surfacePts = nPts;
  return out;
}
