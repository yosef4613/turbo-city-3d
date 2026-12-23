// הולכי הרגל — גרף המדרכות, מתוך רשת הכבישים שהעיר בנתה (city.pedNet()):
//  · נתיב הליכה (lane) לכל צד של כל קשת עם מדרכה (≥ 1.4 מ'), באמצע המדרכה, בגובה פני המדרכה
//  · פינה (corner) — בצומת, בין שני נתיבים סמוכים (זרועות עוקבות), בלי לעבור על משטח כביש (כמו PEDLINKS במשחק הקודם:
//    "אף פעם לא דרך כביש"); אם הקו הישר חוצה כביש — נקודת ביניים בפינה, ואם גם זה לא — אין פינה
//  · מעבר חצייה (cross) — רק איפה שהעיר צבעה מעבר חצייה (net.crossings): מהמדרכה אל שפת המדרכה, דרך הכביש, אל הצד השני
// כל נקודת קצה של נתיב = צומת בגרף (lane*2 + 0 בהתחלה / 1 בסוף); הקישורים יוצאים ממנה.
const ROAD_LIFT = 0.1, CURB_H = 0.15;
const rot = (x, z) => [-z, x]; // ימין לכיוון הנסיעה (כמו roads.js)

export const COMMERCIAL = { downtown: 1, oldtown: 1, marina: 1 };

export function buildPedGraph(pn) {
  const { E, J, FP, H } = pn;
  const lanes = [];
  const laneOf = new Map(); // ei*2 + (side>0) → lane
  const onRoad = (x, z, y) => FP && FP.yAt(x, z, y) != null;
  for (let ei = 0; ei < E.length; ei++) {
    const q = E[ei];
    if (!q.draw || q.draw.length < 2 || !(q.sw >= 1.4) || q.e.bridge || q.struct || q.e.cls === 'highway') continue;
    if (q.draw.some((p) => p.deck != null)) continue;
    const off = q.hw + q.sw * 0.5;
    for (const side of [-1, 1]) {
      const n = q.draw.length;
      const x = new Float32Array(n), z = new Float32Array(n), y = new Float32Array(n), s = new Float32Array(n), k = new Float32Array(n);
      let L = 0;
      for (let i = 0; i < n; i++) {
        const p = q.draw[i];
        const [rx, rz] = rot(p.tx, p.tz);
        x[i] = p.x + rx * off * side; z[i] = p.z + rz * off * side;
        const ix = p.x + rx * (q.hw - 0.3) * side, iz = p.z + rz * (q.hw - 0.3) * side;
        const yr = (FP && FP.yAt(ix, iz, H(ix, iz) + ROAD_LIFT)) ?? H(ix, iz) + ROAD_LIFT;
        // המדרכה מצוירת כמישור בין שפת הכביש (yr) לשפה החיצונית, שלא שוקעת בקרקע (roads.js · gy) — ולכן הגובה באמצע הוא הממוצע,
        // ו-k הוא השיפוע לרוחב. לפי הקרקע שבאמצע הרגליים ריחפו או שקעו עד 8 ס"מ במדרון (ממצא 71)
        const land = Math.max(yr, H(p.x + rx * (q.hw + q.sw) * side, p.z + rz * (q.hw + q.sw) * side) + ROAD_LIFT);
        const yo = p.flat ? land + p.flat * (yr - land) : land;
        y[i] = (yr + yo) / 2 + CURB_H; k[i] = ((yo - yr) / q.sw) * side;
        if (i) L += Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]);
        s[i] = L;
      }
      if (L < 6) continue;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < n; i++) { minX = Math.min(minX, x[i]); maxX = Math.max(maxX, x[i]); minZ = Math.min(minZ, z[i]); maxZ = Math.max(maxZ, z[i]); }
      const lane = { id: lanes.length, ei, side, x, z, y, k, s, len: L, w: q.sw, dist: q.dist, cls: q.e.cls, na: q.e.a, nb: q.e.b, minX, maxX, minZ, maxZ, links: [[], []], doors: [], benches: [] };
      lanes.push(lane);
      laneOf.set(ei * 2 + (side > 0 ? 1 : 0), lane);
    }
  }
  const nodePt = (lane, end) => { const i = end ? lane.x.length - 1 : 0; return [lane.x[i], lane.z[i], lane.y[i]]; };
  const segClear = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = Math.max(2, Math.ceil(L / 1.2));
    for (let i = 1; i < k; i++) {
      const t = i / k, px = a[0] + (b[0] - a[0]) * t, pz = a[1] + (b[1] - a[1]) * t, py = a[2] + (b[2] - a[2]) * t;
      if (onRoad(px, pz, py - CURB_H)) return false;
    }
    return true;
  };
  let corners = 0, crosses = 0, cornerFail = 0;
  const link = (lane, end, l2) => { lane.links[end].push(l2); };
  // פינות
  for (let ni = 0; ni < J.length; ni++) {
    const j = J[ni];
    if (!j || !j.list || j.type === 'none') continue;
    const cx = j.cx ?? j.n.x, cz = j.cz ?? j.n.z;
    const arms = [];
    for (const it of j.list) {
      if (!it.ok) continue;
      const e = E[it.ei];
      const end = e.e.a === j.n.id ? 0 : e.e.b === j.n.id ? 1 : (it.end ?? 0);
      const ls = [laneOf.get(it.ei * 2), laneOf.get(it.ei * 2 + 1)].filter(Boolean);
      if (!ls.length) continue;
      arms.push({ ang: Math.atan2(it.tz, it.tx), ls, end });
    }
    if (arms.length < 2) continue;
    arms.sort((a, b) => a.ang - b.ang);
    for (let k = 0; k < arms.length; k++) {
      const A = arms[k], B = arms[(k + 1) % arms.length];
      let d = B.ang - A.ang; if (d <= 0) d += Math.PI * 2;
      if (arms.length === 2 && k === 1 && d < 1e-6) continue;
      const mx = Math.cos(A.ang + d / 2), mz = Math.sin(A.ang + d / 2);
      const best = (arm) => { let b = null, bd = -Infinity; for (const l of arm.ls) { const p = nodePt(l, arm.end); const v = (p[0] - cx) * mx + (p[1] - cz) * mz; if (v > bd) { bd = v; b = { l, p, end: arm.end }; } } return b; };
      const a = best(A), b = best(B);
      if (!a || !b || a.l === b.l) continue;
      const pa = [a.p[0], a.p[1], a.p[2]], pb = [b.p[0], b.p[1], b.p[2]];
      if (Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) > 30) { cornerFail++; continue; }
      let path = null;
      if (segClear(pa, pb)) path = [pa, pb];
      else {
        // נקודת ביניים בפינה: מהמרכז החוצה לאורך חוצה הזווית, עד שהקווים פנויים
        for (let r = 4; r < 30 && !path; r += 1) {
          const wx = cx + mx * r, wz = cz + mz * r;
          const wy = Math.max(pa[2], pb[2]);
          if (onRoad(wx, wz, wy - CURB_H)) continue;
          const w = [wx, wz, (pa[2] + pb[2]) / 2];
          if (segClear(pa, w) && segClear(w, pb)) path = [pa, w, pb];
        }
      }
      if (!path) { cornerFail++; continue; }
      link(a.l, a.end, { kind: 'corner', to: b.l, toEnd: b.end, path });
      link(b.l, b.end, { kind: 'corner', to: a.l, toEnd: a.end, path: path.slice().reverse() });
      corners++;
    }
  }
  // מעברי חצייה
  const crossings = [];
  for (const c of pn.crossings || []) {
    const q = E[c.ei];
    const l0 = laneOf.get(c.ei * 2), l1 = laneOf.get(c.ei * 2 + 1);
    if (!l0 || !l1 || !q) continue;
    const j = J[c.node];
    if (!j) continue;
    const end = q.e.a === j.n.id ? 0 : 1;
    const [rx, rz] = rot(c.tx, c.tz);
    // שפת המדרכה משני הצדדים (מעט אחרי אבן השפה), בגובה המדרכה; אם על כביש — החוצה עד 2.5 מ'
    const curb = (sd) => {
      for (let o = c.hw + 0.7; o < c.hw + 3.2; o += 0.3) {
        const px = c.x + rx * o * sd, pz = c.z + rz * o * sd;
        if (!onRoad(px, pz, c.y)) return [px, pz, Math.max(c.y, H(px, pz) + ROAD_LIFT) + CURB_H];
      }
      return null;
    };
    const cA = curb(1), cB = curb(-1);
    if (!cA || !cB) continue;
    // איזה נתיב קרוב לאיזו שפה
    const p0 = nodePt(l0, end), p1 = nodePt(l1, end);
    const d = (p, c2) => Math.hypot(p[0] - c2[0], p[1] - c2[1]);
    const [LA, LB] = d(p0, cA) + d(p1, cB) <= d(p1, cA) + d(p0, cB) ? [l0, l1] : [l1, l0];
    const pA = nodePt(LA, end), pB = nodePt(LB, end);
    if (d(pA, cA) > 14 || d(pB, cB) > 14 || !segClear(pA, cA) || !segClear(pB, cB)) continue;
    const roadY = c.y;
    const X = { id: crossings.length, node: c.node, nid: c.nid, sig: c.sig, x: c.x, z: c.z, tx: c.tx, tz: c.tz, hw: c.hw, heading: Math.atan2(c.tx, -c.tz), roadY, cA, cB,
      greenSince: -1, last: '', gLen: 10, users: 0, redSince: -1.5, redLen: 0.5 };
    X.redSince = -1; X.redLen = 0; // (sim.js: מתי התחיל האדום, וכמה נמשך; ‎-1 / 0 — עוד לא ראינו)
    crossings.push(X);
    // הנתיב: מהמדרכה אל השפה (ממתינים שם), ואז על הכביש (בגובה הכביש) לשפה השנייה, ולנתיב השני
    // ירידה מהמדרכה: 0.45 מ' מהשפה לכיוון הכביש, בגובה הכביש
    const down = (c1, c2) => { const L = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]) || 1, k = 0.45 / L; return [c1[0] + (c2[0] - c1[0]) * k, c1[1] + (c2[1] - c1[1]) * k, roadY + 0.01]; };
    const dA = down(cA, cB), dB = down(cB, cA);
    // wait — האינדקס של נקודת ההמתנה (השפה); הקטעים wait..wait+3 — על המעבר
    link(LA, end, { kind: 'cross', to: LB, toEnd: end, X, path: [pA, cA, dA, dB, cB, pB], wait: 1, roadY });
    link(LB, end, { kind: 'cross', to: LA, toEnd: end, X, path: [pB, cB, dB, dA, cA, pA], wait: 1, roadY });
    crosses++;
  }
  // ספסלים: הצמדה לנתיב הקרוב (עד 3 מ' מהקו)
  const grid = new Map();
  const CELL = 40;
  lanes.forEach((l) => {
    for (let gx = Math.floor(l.minX / CELL); gx <= Math.floor(l.maxX / CELL); gx++)
      for (let gz = Math.floor(l.minZ / CELL); gz <= Math.floor(l.maxZ / CELL); gz++) {
        const k = gx * 100003 + gz; let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(l);
      }
  });
  const nearestLane = (x, z, maxD = 4) => {
    let best = null, bd = maxD;
    for (const l of grid.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || []) {
      for (let i = 0; i + 1 < l.x.length; i++) {
        const ax = l.x[i], az = l.z[i], bx = l.x[i + 1], bz = l.z[i + 1];
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
        const dd = Math.hypot(ax + dx * t - x, az + dz * t - z);
        if (dd < bd) { bd = dd; best = { l, s: l.s[i] + Math.sqrt(L2) * t, d: dd }; }
      }
    }
    return best;
  };
  let benches = 0;
  for (const b of pn.benches || []) {
    const hit = nearestLane(b.x, b.z, 3.2);
    if (!hit) continue;
    hit.l.benches.push({ s: hit.s, x: b.x, z: b.z, y: b.y, ang: b.ang, busy: 0 });
    benches++;
  }
  for (const l of lanes) l.benches.sort((a, b) => a.s - b.s);
  // דלתות חנויות: באזורים המסחריים, איפה שיש בניין צמוד לשפה החיצונית של המדרכה
  let doors = 0;
  if (pn.buildingAt) {
    for (const l of lanes) {
      if (!COMMERCIAL[l.dist]) continue;
      for (let s = 8; s < l.len - 8; s += 17 + ((l.id * 7) % 9)) {
        const p = sampleLane(l, s);
        const ox = p.nx * l.side, oz = p.nz * l.side; // החוצה מהכביש
        const fx = p.x + ox * (l.w * 0.5 + 0.8), fz = p.z + oz * (l.w * 0.5 + 0.8);
        if (!pn.buildingAt(fx, fz)) continue;
        l.doors.push({ s, x: p.x + ox * (l.w * 0.5 - 0.15), z: p.z + oz * (l.w * 0.5 - 0.15), ox, oz, y: p.y });
        doors++;
      }
    }
  }
  return { lanes, crossings, nearestLane, grid, CELL, stats: { lanes: lanes.length, corners, cornerFail, crosses, benches, doors } };
}

// סבב 4 (הקצאות): Math.hypot של שני מספרים בלי הקריאה המובנית, שמקצה בכל קריאה גם בקוד ממוטב — אותו חישוב של V8 (נרמול
// לפי הגדול), אותה תוצאה בדיוק
export function hyp(x, z) {
  const a = Math.abs(x), b = Math.abs(z), m = a > b ? a : b;
  if (m === 0) return 0;
  const p = a / m, q = b / m;
  return Math.sqrt(p * p + q * q) * m;
}

// נקודה על נתיב במרחק s: מיקום, גובה, כיוון (tx,tz) והנורמל ימינה (nx,nz)
const _sp = { x: 0, y: 0, z: 0, tx: 1, tz: 0, nx: 0, nz: 1, k: 0, i: 0 }; // k — שיפוע לרוחב, לאורך (nx,nz)
export function sampleLane(l, s, out = _sp) {
  const S = l.s, n = S.length;
  if (s <= 0) s = 0; else if (s >= l.len) s = l.len;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
  const seg = S[hi] - S[lo] || 1e-6, t = (s - S[lo]) / seg;
  const dx = l.x[hi] - l.x[lo], dz = l.z[hi] - l.z[lo], L = hyp(dx, dz) || 1;
  out.x = l.x[lo] + dx * t; out.z = l.z[lo] + dz * t; out.y = l.y[lo] + (l.y[hi] - l.y[lo]) * t; out.k = l.k[lo] + (l.k[hi] - l.k[lo]) * t;
  out.tx = dx / L; out.tz = dz / L;
  out.nx = -out.tz; out.nz = out.tx; out.i = lo; // ימין לכיוון הנסיעה (rot)
  return out;
}
