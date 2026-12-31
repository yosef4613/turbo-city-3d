// הפארקים (r4-gfx-nature): תכנון טהור ודטרמיניסטי מ-world.json — שבילים, רחבות, אגמים, גני שעשועים, פיקניק וטיילת הנהר.
// משמש את city (src/systems/city/parks — הגאומטריה) ואת world (keepOut — בלי עצים ושיחים על השבילים והמתקנים).
// העיקרון: השביל מתעקל סביב העצים (relax) ולא להפך — מסתירים כמה שפחות עצים (העצים ב-data לא משתנים).
// נקודות העוגן (לולאה, רחבה, אגם…) נבחרו ידנית בקרחות שבין העצים; כל השאר מחושב. בלי three, בלי Math.random.
import { PLACES as CIVIC } from '../systems/city/rooms/entrance_civic_data.js';
import { heightAt, riverInfo, RIVER_LINE, pointInPoly } from './terrain.js';
import { planCablecar } from './cablecar.js';
import { POND_PARK, planPond, shoreKeepOut } from './fishing_places.js';

const TAU = Math.PI * 2;
const hyp = Math.hypot;
export function parkRng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// לולאה = השביל ההיקפי; links = [רוחב, נקודות] (הקצוות נצמדים ללולאה/לשביל קרוב, או נכנסים לרחבה); gates = כניסות מהכבישים
const DEFS = [
  {
    id: 'city_park', name: 'פארק העיר', surf: 'gravel',
    plaza: [2729, 1711, 14], fountain: true,
    lake: { x: 2731, z: 1763, rx: 14, rz: 24, seed: 3, bridge: true },
    play: { x: 2754, z: 1641, r: 11.5, kind: 'city', a: 0.6 },
    picnic: [[2668, 1872, 5], [2612, 1652, 2]],
    pergola: [2697, 1806],
    loopW: 3.6,
    loop: [[2590, 1536], [2640, 1527], [2700, 1522], [2742, 1524], [2756, 1548], [2760, 1588], [2800, 1602], [2811, 1645], [2811, 1700], [2812, 1760], [2811, 1822], [2786, 1862], [2738, 1884], [2690, 1906], [2642, 1914], [2614, 1882], [2597, 1830], [2580, 1782], [2573, 1738], [2580, 1690], [2586, 1640], [2587, 1586]],
    links: [
      [3.2, [[2701, 1522], [2664, 1540], [2654, 1572], [2670, 1604], [2706, 1620], [2715, 1655], [2726, 1690], [2729, 1711]]],
      [3.2, [[2574, 1722], [2612, 1708], [2650, 1716], [2690, 1706], [2729, 1711]]],
      [3.2, [[2729, 1711], [2768, 1722], [2811, 1735]]],
      [2.8, [[2716, 1660], [2736, 1652], [2754, 1641]]],
      [2.8, [[2754, 1641], [2776, 1636], [2811, 1642]]],
      [3.0, [[2731, 1795], [2712, 1822], [2690, 1848], [2668, 1872]]],
      [2.8, [[2668, 1872], [2655, 1892], [2650, 1912]]],
      [2.4, [[2711, 1763], [2670, 1768], [2630, 1762], [2578, 1772]]],
      [2.4, [[2751, 1763], [2780, 1772], [2812, 1780]]],
      [2.4, [[2587, 1610], [2612, 1652], [2650, 1660], [2700, 1645], [2712, 1645]]],
      [2.4, [[2604, 1850], [2640, 1822], [2690, 1806], [2715, 1786]]],
      [2.4, [[2656, 1580], [2640, 1591], [2620, 1600], [2587, 1604]]],
      [2.4, [[2661, 1592], [2668, 1625], [2676, 1660], [2684, 1706]]],
      [2.4, [[2738, 1884], [2736, 1860], [2745, 1820], [2748, 1790]]],
    ],
    gates: [[2585, 1517, 2590, 1536], [2822, 1580, 2800, 1602], [2840, 1868, 2788, 1862]],
    toRiver: [[2648, 1914], [2648, 1934]],
  },
  {
    id: 'north_park', name: 'יער הצפון', surf: 'dirt',
    plaza: [1592, 700, 9], lake: { x: 1735, z: 806, rx: 23, rz: 10.5, seed: 8, rot: -0.12 },
    play: { x: 1794, z: 806, r: 11, kind: 'wood', a: 2.8 },
    picnic: [[1703, 794, 4], [1662, 700, 3]],
    pergola: null,
    loopW: 3.0,
    loop: [[1578, 622], [1620, 613], [1670, 604], [1720, 600], [1770, 588], [1806, 588], [1814, 630], [1820, 680], [1826, 725], [1828, 770], [1822, 812], [1780, 828], [1735, 832], [1690, 862], [1648, 876], [1614, 840], [1586, 800], [1562, 762], [1562, 712], [1570, 662]],
    links: [
      [2.4, [[1562, 700], [1592, 700], [1640, 690], [1690, 690], [1712, 692], [1760, 700], [1822, 700]]],
      [2.4, [[1712, 692], [1706, 740], [1703, 794]]],
      [2.4, [[1703, 794], [1690, 830], [1690, 862]]],
      [2.4, [[1703, 794], [1735, 788], [1770, 798], [1794, 806]]],
      [2.4, [[1712, 600], [1716, 640], [1714, 692]]],
    ],
    gates: [[1840, 727, 1826, 725], [1850, 880, 1822, 812]],
  },
  {
    id: 'south_park', name: 'פארק הדרום', surf: 'gravel',
    plaza: [2378, 2875, 12], lake: { x: 2378, z: 2829, rx: 18, rz: 12, seed: 21 },
    play: { x: 2428, z: 2875, r: 11, kind: 'city', a: 4.2 },
    picnic: [[2470, 2890, 4], [2300, 2800, 3]],
    pergola: [2340, 2880],
    loopW: 3.4,
    loop: [[2256, 2776], [2300, 2768], [2350, 2764], [2400, 2756], [2456, 2748], [2470, 2790], [2480, 2840], [2490, 2890], [2500, 2942], [2450, 2958], [2400, 2972], [2350, 2984], [2312, 2990], [2288, 2950], [2262, 2905], [2246, 2872], [2250, 2822]],
    links: [
      [3.0, [[2350, 2764], [2345, 2800], [2352, 2850], [2378, 2875]]],
      [3.0, [[2378, 2875], [2428, 2875], [2470, 2890], [2492, 2900]]],
      [2.8, [[2378, 2875], [2372, 2920], [2380, 2978]]],
      [2.8, [[2378, 2875], [2340, 2880], [2290, 2870], [2250, 2868]]],
      [2.4, [[2252, 2812], [2300, 2800], [2345, 2806]]],
      [2.4, [[2428, 2875], [2436, 2830], [2430, 2790], [2425, 2754]]],
    ],
    gates: [[2352, 2751, 2350, 2764], [2441, 2736, 2440, 2750], [2447, 2976, 2450, 2958]],
  },
  {
    id: 'west_park', name: 'גן הרכבת', surf: 'gravel',
    plaza: [1300, 990, 11], lake: { x: 1236, z: 1017, rx: 17, rz: 20, seed: 33 },
    play: { x: 1376, z: 982, r: 12, kind: 'train', a: 3.4 },
    picnic: [[1290, 1050, 4], [1330, 905, 2]],
    pergola: null,
    loopW: 3.2,
    loop: [[1200, 916], [1250, 905], [1310, 890], [1366, 882], [1376, 925], [1391, 970], [1396, 1020], [1402, 1068], [1350, 1076], [1300, 1088], [1240, 1108], [1226, 1070], [1206, 1040], [1200, 990], [1196, 950]],
    links: [
      [3.0, [[1300, 990], [1340, 985], [1376, 982]]],
      [2.8, [[1376, 982], [1393, 985]]],
      [2.8, [[1300, 990], [1304, 940], [1308, 890]]],
      [2.8, [[1300, 990], [1295, 1030], [1290, 1050], [1296, 1088]]],
      [2.4, [[1300, 990], [1275, 975], [1240, 975], [1200, 968]]],
      [2.4, [[1258, 1040], [1290, 1050]]],
    ],
    gates: [[1206, 1138, 1238, 1108]],
  },
];

const CACHE = new WeakMap();

// (r4-inside-civic) השביל אל דלת של מבנה ציבורי נשאר פנוי: בלי פנס, ספסל או פח מול הדלת (מוזיאון המדע)
const DOORWAYS = CIVIC.filter((p) => p.path && p.at).map((p) => { const L = Math.hypot(p.out[0], p.out[1]); return { x: p.at[0], z: p.at[1], ox: p.out[0] / L, oz: p.out[1] / L, len: p.path.len + 2, hw: p.path.w / 2 + 0.6 }; });
const inDoorway = (x, z) => DOORWAYS.some((d) => { const dx = x - d.x, dz = z - d.z, o = dx * d.ox + dz * d.oz, a = dx * -d.oz + dz * d.ox; return o > -1 && o < d.len && Math.abs(a) < d.hw; });
const boxOf = (p) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); } return [a, b, c, d]; };
const near = (paths, x, z) => {
  let best = null;
  for (const p of paths) {
    const q = p.box || (p.box = boxOf(p.pts));
    if (best && (x < q[0] - best.d || x > q[1] + best.d || z < q[2] - best.d || z > q[3] + best.d)) continue;
    for (let i = 0; i + 1 < p.pts.length; i++) {
    const a = p.pts[i], b = p.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1]; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = a[0] + dx * t, qz = a[1] + dz * t, d = hyp(qx - x, qz - z);
    if (!best || d < best.d) best = { d, x: qx, z: qz, p, tx: dx, tz: dz };
    }
  }
  return best;
};
// old — אותה תוכנית מהפתיחה הקודמת, בלי near (core/boot_cache.js)
export function planParks(world, old = null) {
  if (!world || !Array.isArray(world.areas) || !world.props || !Array.isArray(world.props.trees)) return { parks: [], prom: [], keepOut: [] };
  if (CACHE.has(world)) return CACHE.get(world);
  const done = (plan) => { plan.near = (x, z) => near(plan.parks.flatMap((p) => p.paths).concat(plan.prom), x, z); CACHE.set(world, plan); return plan; };
  if (old && Array.isArray(old.parks) && Array.isArray(old.prom) && Array.isArray(old.keepOut)) return done(old);

  // ---------- מה יש בשטח ----------
  const areas = world.areas.filter((a) => a.kind === 'park' && Array.isArray(a.poly));
  const box = boxOf;
  const aBox = areas.map((a) => box(a.poly));
  const nearPark = (x0, x1, z0, z1, m) => { for (const q of aBox) if (x1 > q[0] - m && x0 < q[1] + m && z1 > q[2] - m && z0 < q[3] + m) return true; return false; };
  const TC = 16, trees = new Map();
  for (const t of world.props.trees) { if (!nearPark(t[0], t[0], t[1], t[1], 20)) continue; const k = Math.floor(t[0] / TC) * 1000 + Math.floor(t[1] / TC); let l = trees.get(k); if (!l) trees.set(k, (l = [])); l.push(t); }
  const eachTree = (x, z, r, fn) => {
    for (let i = Math.floor((x - r) / TC); i <= Math.floor((x + r) / TC); i++) for (let j = Math.floor((z - r) / TC); j <= Math.floor((z + r) / TC); j++) {
      const l = trees.get(i * 1000 + j);
      if (l) for (const t of l) { const d = hyp(t[0] - x, t[1] - z); if (d < r) fn(t, d); }
    }
  };
  const treeDist = (x, z, r = 14) => { let b = r; eachTree(x, z, r, (t, d) => { if (d < b) b = d; }); return b; };
  // כבישים ומסילה: קטעים בתאים של 50 מ' (המרחק משפת הכביש; המסילה — מהציר)
  const SC = 50, segs = new Map();
  const addSeg = (a, b, hw, kind) => {
    const pad = 45;
    if (!nearPark(Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1]), 60)) return;
    for (let i = Math.floor((Math.min(a[0], b[0]) - pad) / SC); i <= Math.floor((Math.max(a[0], b[0]) + pad) / SC); i++) for (let j = Math.floor((Math.min(a[1], b[1]) - pad) / SC); j <= Math.floor((Math.max(a[1], b[1]) + pad) / SC); j++) {
      const k = i * 1000 + j; let l = segs.get(k); if (!l) segs.set(k, (l = [])); l.push([a[0], a[1], b[0], b[1], hw, kind]);
    }
  };
  const cls = (world.roads && world.roads.classes) || {};
  for (const e of (world.roads && world.roads.edges) || []) { const hw = ((cls[e.cls] && cls[e.cls].width) || 10) / 2; for (let i = 0; i + 1 < e.pts.length; i++) addSeg(e.pts[i], e.pts[i + 1], hw, 0); }
  const loop = (world.rail && world.rail.loop) || [];
  for (let i = 0; i < loop.length; i++) addSeg(loop[i], loop[(i + 1) % loop.length], 5, 1);
  const roadDist = (x, z) => {
    const l = segs.get(Math.floor(x / SC) * 1000 + Math.floor(z / SC)); let b = 45;
    if (l) for (const s of l) {
      const dx = s[2] - s[0], dz = s[3] - s[1]; let t = ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = hyp(s[0] + dx * t - x, s[1] + dz * t - z) - s[4]; if (d < b) b = d;
    }
    return b;
  };
  // בניינים ומתחמים תפוסים (תחנת הרכבל בפארק העיר) — מצולעים בקרבת הפארקים
  const solids = [];
  const addSolid = (poly) => { const b = box(poly); if (nearPark(b[0], b[1], b[2], b[3], 30)) solids.push({ poly, b }); };
  for (const b of world.buildings || []) if (Array.isArray(b.poly)) addSolid(b.poly);
  try { for (const p of planCablecar(world).keepOut) addSolid(p); } catch { /* בלי רכבל */ }
  const polyDist = (x, z, p) => {
    let b = 1e9;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const ax = p[j][0], az = p[j][1], dx = p[i][0] - ax, dz = p[i][1] - az; let t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = hyp(ax + dx * t - x, az + dz * t - z); if (d < b) b = d;
    }
    return pointInPoly(x, z, p) ? -b : b;
  };
  const SO = 30, solidCells = new Map();
  for (const s of solids) for (let i = Math.floor((s.b[0] - 25) / SO); i <= Math.floor((s.b[1] + 25) / SO); i++) for (let j = Math.floor((s.b[2] - 25) / SO); j <= Math.floor((s.b[3] + 25) / SO); j++) { const k = i * 1000 + j; let l = solidCells.get(k); if (!l) solidCells.set(k, (l = [])); l.push(s); }
  const solidDist = (x, z) => { const l = solidCells.get(Math.floor(x / SO) * 1000 + Math.floor(z / SO)); let b = 25; if (l) for (const s of l) b = Math.min(b, polyDist(x, z, s.poly)); return b; };

  // ---------- שביל: Catmull-Rom → דגימה אחידה → הרפיה סביב העצים והמכשולים ----------
  const spline = (P, closed, step) => {
    const n = P.length, out = [];
    const at = (i) => (closed ? P[((i % n) + n) % n] : P[Math.max(0, Math.min(n - 1, i))]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), k = Math.max(1, Math.round(hyp(c[0] - b[0], c[1] - b[1]) / step));
      for (let j = 0; j < k; j++) {
        const t = j / k, t2 = t * t, t3 = t2 * t, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3);
        out.push([f(0), f(1)]);
      }
    }
    if (!closed) out.push(P[n - 1].slice());
    return out;
  };
  // obs: [{x, z, r}] עיגולים; poly — להישאר בפנים; fix — הקצוות קבועים; clamp — אילוץ נוסף לנקודה
  function relax(P, { closed = false, w = 3, obs = [], poly = null, clamp = null, iters = 60 }) {
    const n = P.length, R = w / 2 + 4.0; // מעל זה העץ לא מוסתר (masks.keptOut: שוליים של 2.5 מ' + תא של 2 מ')
    const X = new Float64Array(n), Z = new Float64Array(n), S = new Float64Array(n), c = [0, 0];
    // העצים והעיגולים שיכולים להשפיע על כל נקודה (רשימה אחת לכל ההרפיה), והאם יש בכלל בניין בסביבה
    const T = new Array(n);
    for (let i = 0; i < n; i++) {
      const x = P[i][0], z = P[i][1], l = [];
      X[i] = x; Z[i] = z; S[i] = solidDist(x, z) < 16 ? 1 : 0;
      eachTree(x, z, R + 6, (t) => { l.push(t[0], t[1], R, 0.45); });
      for (const o of obs) { const m = o.r + w / 2; if (hyp(o.x - x, o.z - z) < m + 8) l.push(o.x, o.z, m, 0.8); }
      T[i] = Float64Array.from(l);
    }
    for (let it = 0; it < iters; it++) {
      const K = it > iters - 6 ? 0.4 : 0.3;
      for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
        const ia = i ? i - 1 : n - 1, ib = i + 1 < n ? i + 1 : 0, l = T[i];
        let x = X[i], z = Z[i], px = 0, pz = 0;
        for (let q = 0; q < l.length; q += 4) {
          const dx = x - l[q], dz = z - l[q + 1], m = l[q + 2], d2 = dx * dx + dz * dz;
          if (d2 >= m * m) continue;
          const d = Math.sqrt(d2) || 1, k = ((m - d) / d) * l[q + 3];
          px += dx * k; pz += dz * k;
        }
        if (S[i]) {
          const sd = solidDist(x, z);
          if (sd < w / 2 + 3) { const e = 0.5, gx = solidDist(x + e, z) - solidDist(x - e, z), gz = solidDist(x, z + e) - solidDist(x, z - e), g = hyp(gx, gz) || 1, k = (w / 2 + 3 - sd) * 0.7; px += (gx / g) * k; pz += (gz / g) * k; }
        }
        x += px + ((X[ia] + X[ib]) / 2 - x) * K; z += pz + ((Z[ia] + Z[ib]) / 2 - z) * K;
        if (clamp && (it % 4 === 3 || it === iters - 1)) { c[0] = x; c[1] = z; clamp(c); x = c[0]; z = c[1]; }
        X[i] = x; Z[i] = z;
      }
    }
    const out = [];
    for (let i = 0; i < n; i++) out.push(poly && !pointInPoly(X[i], Z[i], poly) ? P[i].slice() : [X[i], Z[i]]);
    return out;
  }
  // עידון: העקומה דרך נקודות ההרפיה, בצעדים קצרים (בלי "שברים" בפניות), ואז דילול
  const fine = (P, closed) => {
    const Q = P.map((p, i) => { const n = P.length; if (!closed && (i === 0 || i === n - 1)) return p; const a = P[(i - 1 + n) % n], b = P[(i + 1) % n]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
    return spline(Q, closed, 1.6);
  };
  // דילול לפי עקמומיות (קטע עד maxL מ', סטייה עד tol)
  const thin = (P, closed, tol = 0.12, maxL = 9) => {
    const src = closed ? P.concat([P[0]]) : P, out = [src[0]];
    let i = 0;
    while (i < src.length - 1) {
      let j = i + 1;
      while (j + 1 < src.length && hyp(src[j + 1][0] - src[i][0], src[j + 1][1] - src[i][1]) <= maxL) {
        const a = src[i], b = src[j + 1], L = hyp(b[0] - a[0], b[1] - a[1]) || 1; let ok = true;
        for (let k = i + 1; k <= j; k++) if (Math.abs((src[k][0] - a[0]) * (b[1] - a[1]) - (src[k][1] - a[1]) * (b[0] - a[0])) / L > tol) { ok = false; break; }
        if (!ok) break;
        j++;
      }
      out.push(src[j]); i = j;
    }
    return out;
  };

  const keepOut = [];
  const disc = (x, z, r, n = 14) => { const o = []; for (let i = 0; i < n; i++) o.push([x + Math.cos((i / n) * TAU) * r, z + Math.sin((i / n) * TAU) * r]); return o; };
  // רצועה צרה (חצי רוחב 1.1): שיחים ודשא — שוליים משלהם; עץ מוסתר רק אם הוא ממש על השביל
  const strip = (pts, h = 1.1) => { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], L = hyp(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / L) * h, nz = ((b[0] - a[0]) / L) * h; keepOut.push([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]]); } };

  // ---------- הפארקים ----------
  const parks = [];
  for (const D of DEFS) {
    const area = areas.find((a) => a.id === D.id);
    if (!area) continue;
    const poly = area.poly, rnd = parkRng(D.plaza[0] * 31 + D.plaza[1]);
    const plaza = { x: D.plaza[0], z: D.plaza[1], r: D.plaza[2], fountain: !!D.fountain };
    // האגם: טבעת גלית; פני המים מעל הנקודה הגבוהה בקרקע (השפה — סוללת חלוקים)
    const l0 = D.lake, lr = parkRng(l0.seed), ph = [lr() * TAU, lr() * TAU, lr() * TAU], NL = 30, ring = [];
    const ca = Math.cos(l0.rot || 0), sa = Math.sin(l0.rot || 0);
    for (let i = 0; i < NL; i++) {
      const t = (i / NL) * TAU, k = 1 + 0.09 * Math.sin(2 * t + ph[0]) + 0.07 * Math.sin(3 * t + ph[1]) + 0.04 * Math.sin(5 * t + ph[2]);
      const x = Math.cos(t) * l0.rx * k, z = Math.sin(t) * l0.rz * k;
      ring.push([l0.x + x * ca - z * sa, l0.z + x * sa + z * ca]);
    }
    let hMax = -1e9;
    for (const p of ring) for (const k of [1, 0.66, 0.33]) hMax = Math.max(hMax, heightAt(l0.x + (p[0] - l0.x) * k, l0.z + (p[1] - l0.z) * k));
    const lake = { x: l0.x, z: l0.z, rx: l0.rx, rz: l0.rz, ring, y: hMax + 0.2, bridge: null };
    const play = { ...D.play };
    const picnic = D.picnic.map(([x, z, n]) => ({ x, z, n, r: 3.2 + n * 1.1 }));
    const circles = [plaza, play, ...picnic];
    // האגם כמכשול לשבילים: עיגולים לאורך הציר הארוך
    const lakeObs = [];
    for (let i = 0; i < NL; i += 2) lakeObs.push({ x: l0.x + (ring[i][0] - l0.x) * 0.72, z: l0.z + (ring[i][1] - l0.z) * 0.72, r: Math.min(l0.rx, l0.rz) * 0.3 + 4.2 });
    lakeObs.push({ x: l0.x, z: l0.z, r: Math.min(l0.rx, l0.rz) + 3 });
    const paths = [];
    // קצה שנכנס לרחבה/לגן השעשועים נגמר מיד אחרי השפה שלהם
    const cut = (P) => {
      const c0 = circles.slice(0, 2), into = (p) => c0.find((c) => hyp(p[0] - c.x, p[1] - c.z) < c.r - 0.7);
      for (let e = 0; e < 2; e++) {
        const c = into(P[0]);
        if (c) {
          while (P.length > 2 && into(P[1]) === c) P.shift();
          const a = P[0], b = P[1]; let lo = 0, hi = 1;
          for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (hyp(a[0] + (b[0] - a[0]) * m - c.x, a[1] + (b[1] - a[1]) * m - c.z) < c.r - 0.7) lo = m; else hi = m; }
          P[0] = [a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo];
        }
        P.reverse();
      }
      return P;
    };
    const add = (pts, w, closed, kind) => { const p = { pts: cut(thin(fine(pts, closed), closed, kind === 'lake' ? 0.09 : 0.13, 12)), w, closed, kind, i: paths.length }; paths.push(p); return p; };
    const obsFor = (ends) => circles.filter((c) => !ends.some((e) => hyp(e[0] - c.x, e[1] - c.z) < c.r + 1)).map((c) => ({ x: c.x, z: c.z, r: c.r + 1.5 })).concat(lakeObs);
    add(relax(spline(D.loop, true, 4), { closed: true, w: D.loopW, obs: obsFor([]), poly }), D.loopW, true, 'main');
    // סביב האגם
    const around = ring.map((p) => { const d = hyp(p[0] - l0.x, p[1] - l0.z); return [l0.x + ((p[0] - l0.x) * (d + 5.4)) / d, l0.z + ((p[1] - l0.z) * (d + 5.4)) / d]; });
    add(relax(spline(around, true, 4), { closed: true, w: 2.8, obs: obsFor([]), poly, iters: 24 }), 2.8, true, 'lake');
    const inCircle = (p) => circles.some((c) => hyp(p[0] - c.x, p[1] - c.z) < c.r + 0.5);
    const link = (w, P, kind, snapA = true, snapB = true) => {
      const Q = P.map((p) => p.slice());
      for (const [e, on] of [[0, snapA], [Q.length - 1, snapB]]) if (on && !inCircle(Q[e])) { const s = near(paths, Q[e][0], Q[e][1]); if (s && s.d < 26) Q[e] = [s.x, s.z]; }
      return add(relax(spline(Q, false, 4), { w, obs: obsFor(Q), poly: kind === 'gate' || kind === 'river' ? null : poly }), w, false, kind);
    };
    for (const [w, P] of D.links) link(w, P, 'link');
    const gates = [];
    for (const g of D.gates) {
      // הכניסה: מתחילה בשפת המדרכה (3 מ' מהכביש) ונגמרת בלולאה
      let x = g[0], z = g[1];
      const dx = g[2] - x, dz = g[3] - z, L = hyp(dx, dz) || 1;
      for (let k = 0; k < 30 && roadDist(x, z) < 2.2; k++) { x += dx / L; z += dz / L; }
      const mid = [(x + g[2]) / 2, (z + g[3]) / 2];
      const p = link(D.loopW, [[x, z], mid, [g[2], g[3]]], 'gate', false);
      const q = p.pts[Math.min(1, p.pts.length - 1)];
      gates.push({ x, z, a: Math.atan2(q[1] - z, q[0] - x), w: D.loopW });
    }
    // הגשר על האגם (פארק העיר): ממזרח למערב באמצע, בין שני צדי השביל שסביב
    if (l0.bridge) {
      const half = (() => { let a = 0, b = 0; for (const p of ring) if (Math.abs(p[1] - l0.z) < 4) { a = Math.max(a, p[0] - l0.x); b = Math.max(b, l0.x - p[0]); } return [b + 4.6, a + 4.6]; })();
      lake.bridge = { ax: l0.x - half[0], az: l0.z, bx: l0.x + half[1], bz: l0.z, w: 2.4 };
    }
    // רחבות פיקניק: שולחנות במעגל; הפרגולה — על קטע ישר של שביל קרוב
    const onPath = (x, z, gap) => { const s = near(paths, x, z); return s && s.d < s.p.w / 2 + gap; };
    const used = []; // חפצים שכבר הוצבו
    const freeAt = (x, z, r, gapP = 0.3) => !inDoorway(x, z) && treeDist(x, z, r + 4) > r + 1.3 && !onPath(x, z, r + gapP) && solidDist(x, z) > r + 1.5 && roadDist(x, z) > r + 3.5 && !used.some((u) => hyp(u[0] - x, u[1] - z) < u[2] + r) && !circles.slice(0, 2).some((c) => hyp(c.x - x, c.z - z) < c.r + r) && hyp((x - l0.x) / (l0.rx * 1.2 + 3.4 + r), (z - l0.z) / (l0.rz * 1.2 + 3.4 + r)) > 1;
    // בריכת הדיג (r5-fish-look): 4 מזחי עץ וביתן — לפני הספסלים והפנסים, שלא יעמדו בכניסה למזח
    if (D.id === POND_PARK) {
      lake.fish = planPond(lake, { near: (x, z) => near(paths, x, z), free: (x, z, r) => freeAt(x, z, r, 0.4) });
      for (const p of lake.fish.piers) { const c = Math.cos(p.a), s = Math.sin(p.a), o = (r) => [l0.x + s * r, l0.z - c * r]; for (const k of [1, 3.6]) used.push([...o(p.r1 + k), 1.9]); }
      const k = lake.fish.kiosk; if (k) used.push([k.x, k.z, 3.4]);
    }
    const tables = [];
    for (const c of picnic) for (let k = 0, m = 0; k < 40 && m < c.n; k++) {
      const t = k * 2.4 + 0.5, r = 2.6 + k * 0.42, x = c.x + Math.cos(t) * r, z = c.z + Math.sin(t) * r;
      if (!freeAt(x, z, 1.7)) continue;
      used.push([x, z, 2.2]); tables.push({ x, z, a: rnd() * Math.PI }); m++;
    }
    let pergola = null;
    if (D.pergola) {
      const s = near(paths, D.pergola[0], D.pergola[1]);
      if (s) { pergola = { x: s.x, z: s.z, a: Math.atan2(s.tz, s.tx), len: 13, w: s.p.w + 1.6 }; used.push([s.x, s.z, 7]); }
    }
    // ספסלים ופנסים לאורך השבילים (צדדים מתחלפים), רק במקום פנוי
    const benches = [], lamps = [], bins = [], beds = [];
    for (const p of paths) {
      const stepB = p.kind === 'main' ? 56 : p.kind === 'lake' ? 26 : 50, stepL = p.kind === 'main' ? 42 : p.kind === 'lake' ? 32 : 46;
      let s = 0, nb = 10, nl = 6, sd = 1;
      for (let i = 0; i + 1 < p.pts.length; i++) {
        const a = p.pts[i], b = p.pts[i + 1], L = hyp(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
        for (let q = 0; q < L; q += 1.5, s += 1.5) {
          const x = a[0] + tx * q, z = a[1] + tz * q;
          if (s >= nb) for (const side of p.kind === 'lake' ? [-1] : [sd, -sd]) {
            const o = p.w / 2 + 0.95, bx = x - tz * side * o, bz = z + tx * side * o;
            if (!freeAt(bx, bz, 0.55, 0.05)) continue;
            // בסביבת האגם פונים אל המים, אחרת — אל השביל
            const face = Math.atan2(-tx * side, tz * side);
            used.push([bx, bz, 1.6]); benches.push({ x: bx, z: bz, a: face });
            const cx = bx + tx * 1.5, cz = bz + tz * 1.5;
            if (benches.length % 3 === 0 && freeAt(cx, cz, 0.3, 0.05)) { bins.push([cx, cz]); }
            nb = s + stepB; sd = -sd; break;
          }
          if (s >= nl) for (const side of [-sd, sd]) {
            const o = p.w / 2 + 0.45, lx = x - tz * side * o, lz = z + tx * side * o;
            if (!freeAt(lx, lz, 0.2, 0.0)) continue;
            used.push([lx, lz, 1.0]); lamps.push([lx, lz]); nl = s + stepL; break;
          }
        }
      }
    }
    // ערוגות: סביב הרחבה (בין השבילים), בכניסות, ליד האגם ובצומתי השבילים
    const bed = (x, z, r) => { if (!freeAt(x, z, r, 0.35)) return false; used.push([x, z, r + 0.4]); beds.push({ x, z, r, h: beds.length }); return true; };
    for (let k = 0; k < 14; k++) { const t = (k / 14) * TAU + 0.2; bed(plaza.x + Math.cos(t) * (plaza.r + 2.9), plaza.z + Math.sin(t) * (plaza.r + 2.9), 2.1); }
    for (const g of gates) for (const sd of [1, -1]) for (const f of [5, 9]) bed(g.x + Math.cos(g.a) * f - Math.sin(g.a) * sd * (g.w / 2 + 2.6), g.z + Math.sin(g.a) * f + Math.cos(g.a) * sd * (g.w / 2 + 2.6), 1.7);
    for (const p of paths) for (let i = 2; i < p.pts.length - 2; i += 6) { const a = p.pts[i], b = p.pts[i + 1], L = hyp(b[0] - a[0], b[1] - a[1]) || 1, sd = i % 2 ? 1 : -1, r = 1.4 + rnd() * 0.9, o = p.w / 2 + r + 0.7; if (beds.length < 34) bed(a[0] - ((b[1] - a[1]) / L) * sd * o, a[1] + ((b[0] - a[0]) / L) * sd * o, r); }

    // בלי עצים: שבילים, רחבה, אגם (עם השפה), גן השעשועים, שולחנות וערוגות
    for (const p of paths) strip(p.pts);
    keepOut.push(disc(plaza.x, plaza.z, plaza.r - 1.2), disc(play.x, play.z, play.r - 1), ring.map((p) => { const d = hyp(p[0] - l0.x, p[1] - l0.z), k = (d + 0.6) / d; return [l0.x + (p[0] - l0.x) * k, l0.z + (p[1] - l0.z) * k]; }));
    for (const t of tables) keepOut.push(disc(t.x, t.z, 1.4, 8));
    for (const b of beds) keepOut.push(disc(b.x, b.z, Math.max(1.2, b.r - 0.4), 8));
    if (lake.fish && lake.fish.kiosk) keepOut.push(disc(lake.fish.kiosk.x, lake.fish.kiosk.z, 3, 10));
    parks.push({ id: D.id, name: D.name, surf: D.surf, paths, plaza, lake, play, tables, pergola, benches, lamps, bins, beds, gates, poly });
  }

  // ---------- טיילת הנהר: לאורך שתי הגדות, בתוך פארקי הנהר ----------
  const prom = [];
  for (const [id, sg] of [['river_park_n', 0], ['river_park_s', 1]]) {
    const area = areas.find((a) => a.id === id);
    if (!area) continue;
    let run = [], s = 0;
    const runs = [];
    const flush = () => { if (run.length > 10) runs.push(run); run = []; };
    const sdOf = (() => { // הצד של הפארק ביחס לכיוון הקו
      const m = RIVER_LINE[RIVER_LINE.length >> 1], n = RIVER_LINE[(RIVER_LINE.length >> 1) + 1], L = hyp(n[0] - m[0], n[1] - m[1]) || 1, q = riverInfo(m[0], m[1]).hw + 30;
      return pointInPoly(m[0] - ((n[1] - m[1]) / L) * q, m[1] + ((n[0] - m[0]) / L) * q, area.poly) ? 1 : -1;
    })();
    for (let i = 0; i + 1 < RIVER_LINE.length; i++) {
      const a = RIVER_LINE[i], b = RIVER_LINE[i + 1], L = hyp(b[0] - a[0], b[1] - a[1]) || 1, k = Math.max(1, Math.round(L / 5));
      for (let j = 0; j < k; j++, s += L / k) {
        const t = j / k, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, cx = a[0] + tx * L * t, cz = a[1] + tz * L * t;
        const e = riverInfo(cx, cz).hw + 20 + 2.5 * Math.sin(s / 47 + sg * 2), x = cx - tz * sdOf * e, z = cz + tx * sdOf * e;
        if (pointInPoly(x, z, area.poly) && roadDist(x, z) > 6.5 && solidDist(x, z) > 4 && heightAt(x, z) < 6) run.push([x, z]); else flush();
      }
    }
    flush();
    for (const r0 of runs) {
      const clamp = (p) => { const ri = riverInfo(p[0], p[1]); if (ri.edge < 16.5 || ri.edge > 27) { const e = 0.5, gx = riverInfo(p[0] + e, p[1]).edge - riverInfo(p[0] - e, p[1]).edge, gz = riverInfo(p[0], p[1] + e).edge - riverInfo(p[0], p[1] - e).edge, l = hyp(gx, gz) || 1, d = ri.edge < 16.5 ? 16.5 - ri.edge : 27 - ri.edge; p[0] += (gx / l) * d; p[1] += (gz / l) * d; } };
      const pts = thin(fine(relax(r0, { w: 3, clamp, iters: 50 }), false), false, 0.28, 18);
      const P = { id, pts, w: 3, benches: [], lamps: [], rocks: [] };
      let q0 = 0, nb = 18, nl = 30, nr = 9;
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1], L = hyp(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
        for (let q = 0; q < L; q += 2, q0 += 2) {
          const x = a[0] + tx * q, z = a[1] + tz * q;
          if (Math.abs(x - 1800) < 48) continue; // הקפיצה מעל הנהר (side.json, stunt_07) — בלי מכשולים
          // הספסל בצד הרחוק מהנהר ופונה אליו
          const side = riverInfo(x - tz * 3, z + tx * 3).edge > riverInfo(x + tz * 3, z - tx * 3).edge ? 1 : -1;
          if (q0 >= nb) { const bx = x - tz * side * 2.5, bz = z + tx * side * 2.5; if (treeDist(bx, bz, 4) > 1.9 && roadDist(bx, bz) > 5) { P.benches.push({ x: bx, z: bz, a: Math.atan2(-tx * side, tz * side) }); nb = q0 + 62; } }
          if (q0 >= nl) { const lx = x - tz * side * 2.0, lz = z + tx * side * 2.0; if (treeDist(lx, lz, 3) > 1.4 && roadDist(lx, lz) > 5) { P.lamps.push([lx, lz]); nl = q0 + 62; } }
          if (q0 >= nr) { const e = riverInfo(x, z).edge - 2.2, rx = x + tz * side * e, rz = z - tx * side * e; P.rocks.push([rx, rz]); nr = q0 + 36; }
        }
      }
      strip(pts);
      prom.push(P);
    }
  }
  // מהפארק אל הטיילת: קצה פתוח עד הטיילת
  for (const D of DEFS) if (D.toRiver) {
    const pk = parks.find((p) => p.id === D.id);
    if (!pk) continue;
    const s0 = near(pk.paths, ...D.toRiver[0]), s1 = near(prom, ...D.toRiver[1]);
    if (s0 && s1 && s1.d < 60) { const p = { pts: thin(fine(relax(spline([[s0.x, s0.z], D.toRiver[1], [s1.x, s1.z]], false, 4), { w: 3 }), false), false), w: 3, closed: false, kind: 'river', i: pk.paths.length }; pk.paths.push(p); strip(p.pts); }
  }
  keepOut.push(...shoreKeepOut()); // מתלי הרשתות ושולחן המיון (r5-fish-look)
  return done({ parks, prom, keepOut });
}
