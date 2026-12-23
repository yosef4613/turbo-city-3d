// תנועה — גרף הנתיבים: נבנה פעם אחת מ-world.roads (בלי three, אפשר להריץ גם ב-node).
// נתיב (lane) = קו שבור עם מרחק מצטבר. שלושה סוגים: road (נתיב בכביש, בין קווי החיתוך של הצמתים),
// conn (מחבר בתוך צומת — עקומת בזייה מנתיב נכנס לנתיב יוצא), ring (קטע של טבעת בכיכר, נגד כיוון השעון במבט מלמעלה).
// נוסעים בימין. כיוון לפי 12.0 סעיף 6; "ימין" לכיוון (dx,dz) הוא (‎-dz, dx).
// החיתוך בצמתים והחלוקה לנתיבים — באותן נוסחאות כמו הסימונים של city (קו העצירה נופל על הקו הלבן).

const LANE_GEO = { highway: [0.7, 0.55], avenue: [0.2, 0.3] }; // [מרווח פנימי מקו האמצע, שוליים חיצוניים]
const SW = (cls, d) => {
  if (cls === 'avenue') return d === 'downtown' ? 4.6 : 3.6;
  if (cls === 'street') return d === 'downtown' ? 3.6 : d === 'hills' || d === 'rural' ? 1.6 : 2.6;
  if (cls === 'lane') return d === 'oldtown' || d === 'island' || d === 'rural' || d === 'hills' ? 0 : 1.4;
  return 0;
};
export function hash1(n) {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function polyLen(pts) {
  const s = [0];
  let L = 0;
  for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); s.push(L); }
  return { L, s };
}
function at(pts, cum, d) {
  const L = cum[cum.length - 1];
  if (d <= 0) return pts[0];
  if (d >= L) return pts[pts.length - 1];
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
  const t = (d - cum[lo]) / (cum[hi] - cum[lo] || 1);
  return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * t, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * t];
}
function intersect(px, pz, dx, dz, qx, qz, ex, ez) {
  const den = dx * ez - dz * ex;
  if (Math.abs(den) < 1e-4) return null;
  return [((qx - px) * ez - (qz - pz) * ex) / den, ((qx - px) * dz - (qz - pz) * dx) / den];
}

// נתיב חדש מרשימת נקודות
function mkLane(net, kind, xs, zs, extra) {
  const n = xs.length;
  const cs = new Float64Array(n);
  for (let i = 1; i < n; i++) cs[i] = cs[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]);
  const lane = Object.assign({
    id: net.lanes.length, kind, xs: Float64Array.from(xs), zs: Float64Array.from(zs), cs, L: cs[n - 1],
    vmax: 13, vcap: null, next: [], prev: [], edge: -1, dir: 0, li: 0, group: -1, node: -1, from: -1, to: -1,
    turn: '', conf: [], sig: null, stop: false, ring: -1, port: null, entryRing: -1, exitRing: -1, race: false,
    spawnable: false, district: null, main: true,
    // (מהירות שלב 3) כל שאר השדות שנתיב יכול לקבל — כבר כאן ובאותו סדר, ערך undefined (כמו "אין שדה" בקריאה):
    // צורה (hidden class) אחת לכל הנתיבים — הגישה אליהם בלולאות של drive מונומורפית ונשארת ממוטבת
    cls: undefined, off: undefined, startNode: undefined, endNode: undefined, bridge: undefined, busOnly: undefined,
    portStart: undefined, portEnd: undefined, entryPort: undefined, left: undefined, right: undefined, nLanes: undefined,
    zones: undefined, rzones: undefined, minR: undefined, blocked: undefined, waiter: undefined, waitStep: undefined,
    cars: undefined, ghosts: undefined, tails: undefined, inbound: undefined, holders: undefined, capMin: undefined, gateS: undefined,
    cross: undefined, act: false, mark: 0, pedStep: -9,
  }, extra || {});
  net.lanes.push(lane);
  return lane;
}

// נקודה, כיוון ועקמומיות בנתיב: pointAt(lane, s, out) → out = {x, z, tx, tz, i}
export function pointAt(lane, s, out, hint = 0) {
  const cs = lane.cs, n = cs.length;
  if (s <= 0) { segOut(lane, 0, 0, out); out.x += out.tx * s; out.z += out.tz * s; return out; }
  if (s >= lane.L) { segOut(lane, n - 2, 1, out); const e = s - lane.L; out.x += out.tx * e; out.z += out.tz * e; return out; }
  let i = hint > 0 && hint < n - 1 && cs[hint] <= s ? hint : 0;
  if (cs[i + 1] < s) {
    if (s - cs[i] < 40) { while (i < n - 2 && cs[i + 1] < s) i++; } else {
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cs[m] <= s) lo = m; else hi = m; }
      i = lo;
    }
  }
  const t = (s - cs[i]) / (cs[i + 1] - cs[i] || 1);
  return segOut(lane, i, t, out);
}
function segOut(lane, i, t, out) {
  const xs = lane.xs, zs = lane.zs;
  const dx = xs[i + 1] - xs[i], dz = zs[i + 1] - zs[i];
  const l = Math.sqrt(dx * dx + dz * dz) || 1; // (לא Math.hypot: מקצה מספר בכל קריאה ואיטי פי ~10)
  out.x = xs[i] + dx * t;
  out.z = zs[i] + dz * t;
  out.tx = dx / l;
  out.tz = dz / l;
  out.i = i;
  return out;
}

// הטלה של נקודה על הנתיב, סביב s משוער (חיפוש מקומי) → {s, d (מרחק צידי, + = ימין), i}
export function project(lane, x, z, sGuess, out) {
  const xs = lane.xs, zs = lane.zs, cs = lane.cs, n = xs.length;
  let i0 = 0, i1 = n - 2;
  if (sGuess != null && Number.isFinite(sGuess)) {
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cs[m] <= sGuess) lo = m; else hi = m; }
    i0 = Math.max(0, lo - 3); i1 = Math.min(n - 2, lo + 3);
  }
  let best = Infinity, bs = 0, bd = 0, bi = 0;
  for (let i = i0; i <= i1; i++) {
    const ax = xs[i], az = zs[i], dx = xs[i + 1] - ax, dz = zs[i + 1] - az;
    const L2 = dx * dx + dz * dz || 1e-9;
    let t = ((x - ax) * dx + (z - az) * dz) / L2;
    const ext = (i === 0 && t < 0) || (i === n - 2 && t > 1);
    if (!ext) t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = ax + dx * t, pz = az + dz * t;
    const d2 = (x - px) ** 2 + (z - pz) ** 2;
    if (d2 < best) {
      best = d2;
      const l = Math.sqrt(L2);
      bs = cs[i] + t * l;
      bd = ((x - ax) * -dz + (z - az) * dx) / l; // חיובי = ימין לכיוון הנסיעה (‎-dz, dx)
      bi = i;
    }
  }
  out.s = bs; out.d = bd; out.i = bi; out.dist = Math.sqrt(best);
  return out;
}

// עקומת בזייה מעוקבת מ-P0 (כיוון t0) אל P1 (כיוון t1)
function bezier(p0x, p0z, t0x, t0z, p1x, p1z, t1x, t1z, kind) {
  const ch = Math.hypot(p1x - p0x, p1z - p0z);
  let c1x, c1z, c2x, c2z;
  const hit = kind === 'u' ? null : intersect(p0x, p0z, t0x, t0z, p1x, p1z, -t1x, -t1z);
  if (hit && hit[0] > 0.2 && hit[1] > 0.2 && hit[0] < ch * 1.6 && hit[1] < ch * 1.6) {
    const qx = p0x + t0x * hit[0], qz = p0z + t0z * hit[0];
    c1x = p0x + (qx - p0x) * (2 / 3); c1z = p0z + (qz - p0z) * (2 / 3);
    c2x = p1x + (qx - p1x) * (2 / 3); c2z = p1z + (qz - p1z) * (2 / 3);
  } else {
    const k = kind === 'u' ? Math.max(5.5, ch * 1.1) : ch * 0.4;
    c1x = p0x + t0x * k; c1z = p0z + t0z * k;
    c2x = p1x - t1x * k; c2z = p1z - t1z * k;
  }
  // אורך משוער → מספר דגימות
  const est = ch + (kind === 'u' ? 12 : 0) + Math.hypot(c1x - p0x, c1z - p0z) * 0.3;
  const n = Math.max(4, Math.min(24, Math.ceil(est / 1.6)));
  const xs = [], zs = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    xs.push(a * p0x + b * c1x + c * c2x + d * p1x);
    zs.push(a * p0z + b * c1z + c * c2z + d * p1z);
  }
  return [xs, zs];
}

// מהירות מרבית בכל נקודה לפי העקמומיות (תאוצה צידית נוחה ~2.6 מ"ש²)
function computeCaps(lane, aLat) {
  const n = lane.xs.length;
  const cap = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    if (b - a < 2 || n < 3) { cap[i] = lane.vmax; continue; }
    const ax = lane.xs[i] - lane.xs[a], az = lane.zs[i] - lane.zs[a];
    const bx = lane.xs[b] - lane.xs[i], bz = lane.zs[b] - lane.zs[i];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (la < 1e-3 || lb < 1e-3) { cap[i] = lane.vmax; continue; }
    const ang = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
    const k = ang / ((la + lb) / 2); // 1/R
    cap[i] = Math.min(lane.vmax, k > 1e-4 ? Math.sqrt(aLat / k) : lane.vmax);
  }
  lane.vcap = cap;
}

/**
 * buildNet(world, {district(x,z)→id|null}) → net
 * net: { lanes, groups (edge*2+(dir<0)) → [laneId מהימני], nodes: [{sig, ring, arms}], signals: [...], rings: [...], slots (מקומות להופעה), grid }
 */
export function buildNet(world, opts = {}) {
  const R = (world && world.roads) || { nodes: [], edges: [], classes: {} };
  const classes = R.classes || {};
  const nodes = R.nodes || [];
  const edges = R.edges || [];
  const districtOf = opts.district || (() => null);
  const aLat = opts.aLat || 2.6;
  const net = { lanes: [], groups: new Map(), nodes: nodes.map(() => ({ sig: null, ring: -1, arms: [] })), signals: [], rings: [], slots: [], grid: new Map(), cell: 100, stats: {} };
  const nodeIdx = new Map(nodes.map((n, i) => [n.id, i]));
  // פניות פרסה שקווי האוטובוס צריכים (אותה קשת הלוך וחזור): "צומת:קשת"
  const busU = new Set();
  for (const lp of (world && world.bus && world.bus.loops) || []) {
    const ed = lp.edges || [], dr = lp.dirs || [];
    for (let i = 0; i < ed.length; i++) {
      const k = (i + 1) % ed.length;
      if (ed[k] !== ed[i]) continue;
      const e = edges[ed[i]];
      if (!e) continue;
      const end = (dr[i] || 1) > 0 ? e.b : e.a;
      busU.add((nodeIdx.has(end) ? nodeIdx.get(end) : end) + ':' + ed[i]);
    }
  }

  // ---- הכנה לכל קשת ----
  const E = edges.map((e, ei) => {
    const ia = nodeIdx.has(e.a) ? nodeIdx.get(e.a) : e.a, ib = nodeIdx.has(e.b) ? nodeIdx.get(e.b) : e.b;
    const pts = e.pts && e.pts.length >= 2 ? e.pts : [[nodes[ia].x, nodes[ia].z], [nodes[ib].x, nodes[ib].z]];
    const { L, s } = polyLen(pts);
    const mid = at(pts, s, L / 2);
    const dist = districtOf(mid[0], mid[1]);
    const width = (classes[e.cls] && classes[e.cls].width) || 10;
    const speed = ((classes[e.cls] && classes[e.cls].speed) || 45) / 3.6;
    let sw = SW(e.cls, dist);
    if (e.bridge) sw = e.cls === 'highway' ? 0 : Math.min(sw, 2.4);
    const skip = ia === ib || e.tag === 'racetrack' || L < 1;
    return { e, ei, a: ia, b: ib, pts, cum: s, L, hw: width / 2, sw, cls: e.cls, speed, dist, nF: Math.max(0, e.lanesF ?? 1), nB: Math.max(0, e.lanesB ?? 1), skip, trimA: 0, trimB: 0, marginA: 0.6, marginB: 0.6 };
  });

  // ---- הקשרים בכל צומת (כמו city: כיוון מהצומת אל נקודה במרחק min(14, L/2)) ----
  const inc = nodes.map(() => []);
  for (const q of E) {
    if (q.skip) continue;
    const d = Math.min(14, q.L / 2);
    const p0 = q.pts[0], pA = at(q.pts, q.cum, d);
    const p1 = q.pts[q.pts.length - 1], pB = at(q.pts, q.cum, q.L - d);
    let ax = pA[0] - p0[0], az = pA[1] - p0[1]; let l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
    let bx = pB[0] - p1[0], bz = pB[1] - p1[1]; l = Math.hypot(bx, bz) || 1; bx /= l; bz /= l;
    inc[q.a].push({ ei: q.ei, end: 0, dx: ax, dz: az, ang: Math.atan2(az, ax) });
    inc[q.b].push({ ei: q.ei, end: 1, dx: bx, dz: bz, ang: Math.atan2(bz, bx) });
  }
  const J = nodes.map((n, ni) => {
    const list = inc[ni].sort((a, b) => a.ang - b.ang);
    let type = 'junction';
    if (n.kind === 'roundabout' && list.length >= 2) type = 'round';
    else if (list.length === 1) type = 'end';
    else if (list.length === 2) {
      const [a, b] = list, qa = E[a.ei], qb = E[b.ei];
      const straight = a.dx * b.dx + a.dz * b.dz < -0.55;
      if (straight && Math.abs(qa.hw - qb.hw) < 0.5 && Math.abs(qa.sw - qb.sw) < 0.5 && !n.signal) type = 'smooth';
    } else if (list.length === 0) type = 'none';
    return { n, ni, list, type, R: 0, rc: 0, island: n.r || 0 };
  });

  // ---- החיתוך בצמתים (אותה נוסחה כמו city) ----
  const rot = (x, z) => [-z, x];
  for (const j of J) {
    const L = j.list;
    if (j.type === 'none') continue;
    if (j.type === 'end') { const it = L[0]; const q = E[it.ei]; const t = Math.min(1.0, q.L * 0.3); if (it.end === 0) q.trimA = t; else q.trimB = t; continue; }
    if (j.type === 'smooth') { for (const it of L) { const q = E[it.ei]; const t = Math.min(2.0, q.L * 0.3); if (it.end === 0) q.trimA = t; else q.trimB = t; } continue; }
    const cx = j.n.x, cz = j.n.z;
    const trims = L.map(() => 0), trimsO = L.map(() => 0);
    if (j.type === 'round') {
      let maxW = 0;
      for (const it of L) maxW = Math.max(maxW, E[it.ei].hw * 2);
      const rw = Math.max(7, Math.min(10, maxW * 0.62));
      j.R = j.island + rw;
      j.rc = j.island + rw * 0.5;
      for (let k = 0; k < L.length; k++) { const hw = E[L[k].ei].hw; trims[k] = Math.sqrt(Math.max(0, (j.R + 1.5) ** 2 - hw * hw)) + 2.5; }
    } else {
      for (let k = 0; k < L.length; k++) {
        const a = L[k], b = L[(k + 1) % L.length];
        if (L.length < 2) break;
        const qa = E[a.ei], qb = E[b.ei];
        const [ra0, ra1] = rot(a.dx, a.dz), [rb0, rb1] = rot(b.dx, b.dz);
        for (const [extra, arr] of [[0, trims], [1, trimsO]]) {
          const wa = qa.hw + (extra ? qa.sw : 0), wb = qb.hw + (extra ? qb.sw : 0);
          const hit = intersect(cx + ra0 * wa, cz + ra1 * wa, a.dx, a.dz, cx - rb0 * wb, cz - rb1 * wb, b.dx, b.dz);
          const cross = a.dx * b.dz - a.dz * b.dx;
          if (hit && cross > 0.05) {
            arr[k] = Math.max(arr[k], Math.min(45, hit[0]));
            arr[(k + 1) % L.length] = Math.max(arr[(k + 1) % L.length], Math.min(45, hit[1]));
          }
        }
      }
    }
    for (let k = 0; k < L.length; k++) {
      const it = L[k], q = E[it.ei];
      let t = Math.max(trims[k], trimsO[k] - 1.2, q.hw * 0.7);
      let margin = 0.6;
      const alley = q.cls === 'lane' && (q.dist === 'oldtown' || q.dist === 'island');
      const xw = j.type === 'junction' && L.length >= 3 && (q.cls === 'avenue' || q.cls === 'street') && !alley && (j.n.signal || hash1(j.ni * 13 + k) < 0.45);
      if (xw) margin = 4.6;
      t = Math.min(t + margin, q.L * 0.45);

      if (it.end === 0) { q.trimA = t; q.marginA = margin; } else { q.trimB = t; q.marginB = margin; }
    }
  }

  // ---- הנתיבים בכל קשת ----
  const tmpOff = (q, n, other) => {
    const g = LANE_GEO[q.cls] || [0, 0];
    if (other === 0) { const lw = (q.hw * 2 - g[1] * 2) / n; return Array.from({ length: n }, (_, k) => -q.hw + g[1] + lw * (n - 1 - k + 0.5)); }
    const lw = (q.hw - g[1] - g[0]) / n;
    return Array.from({ length: n }, (_, k) => g[0] + lw * (n - 1 - k + 0.5)); // 0 = הימני (החיצוני)
  };
  for (const q of E) {
    q.lanes = { F: [], B: [] };
    if (q.skip) continue;
    const s0 = q.trimA, s1 = q.L - q.trimB;
    if (s1 - s0 < 0.5) continue;
    // דגימה כל ≤5 מ' בין החיתוכים, כיוון מוחלק (כמו city)
    const ss = [s0];
    for (let i = 1; i < q.cum.length - 1; i++) if (q.cum[i] > s0 + 0.5 && q.cum[i] < s1 - 0.5) ss.push(q.cum[i]);
    ss.push(s1);
    const S = [];
    for (let i = 0; i < ss.length - 1; i++) {
      const a = ss[i], b = ss[i + 1];
      const nseg = Math.max(1, Math.ceil((b - a) / 5));
      for (let k = 0; k < nseg; k++) S.push(a + ((b - a) * k) / nseg);
    }
    S.push(s1);
    const smp = S.map((s) => {
      const p = at(q.pts, q.cum, s);
      const pa = at(q.pts, q.cum, Math.max(0, s - 2)), pb = at(q.pts, q.cum, Math.min(q.L, s + 2));
      let tx = pb[0] - pa[0], tz = pb[1] - pa[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      return [p[0], p[1], tx, tz];
    });
    for (const [dirKey, n, other, sign] of [['F', q.nF, q.nB, 1], ['B', q.nB, q.nF, -1]]) {
      if (n <= 0) continue;
      const offs = tmpOff(q, n, other);
      const gid = q.ei * 2 + (sign < 0 ? 1 : 0);
      const ids = [];
      for (let k = 0; k < n; k++) {
        const o = offs[k] * sign; // לכיוון b→a: הצד הימני הוא השמאלי של a→b
        const xs = [], zs = [];
        const order = sign > 0 ? smp : smp.slice().reverse();
        for (const [x, z, tx, tz] of order) { xs.push(x - tz * o); zs.push(z + tx * o); }
        const lane = mkLane(net, 'road', xs, zs, { edge: q.ei, dir: sign, li: k, group: gid, vmax: q.speed, district: q.dist, cls: q.cls, off: offs[k], startNode: sign > 0 ? q.a : q.b, endNode: sign > 0 ? q.b : q.a, bridge: !!q.e.bridge });
        ids.push(lane.id);
      }
      for (let k = 0; k < ids.length; k++) {
        const ln = net.lanes[ids[k]];
        ln.right = k > 0 ? ids[k - 1] : -1; // שכן ימני
        ln.left = k < ids.length - 1 ? ids[k + 1] : -1; // שכן שמאלי
        ln.nLanes = ids.length;
      }
      net.groups.set(gid, ids);
      q.lanes[dirKey] = ids;
    }
  }

  // נתיבים נכנסים / יוצאים לכל זרוע בצומת
  const armLanes = (it) => {
    const q = E[it.ei];
    // end 0 = הצומת הוא a: נכנסים = B (b→a), יוצאים = F
    return it.end === 0 ? { inn: q.lanes.B, out: q.lanes.F } : { inn: q.lanes.F, out: q.lanes.B };
  };
  const laneEnd = (ln) => { const n = ln.xs.length; const dx = ln.xs[n - 1] - ln.xs[n - 2], dz = ln.zs[n - 1] - ln.zs[n - 2]; const l = Math.hypot(dx, dz) || 1; return [ln.xs[n - 1], ln.zs[n - 1], dx / l, dz / l]; };
  const laneStart = (ln) => { const dx = ln.xs[1] - ln.xs[0], dz = ln.zs[1] - ln.zs[0]; const l = Math.hypot(dx, dz) || 1; return [ln.xs[0], ln.zs[0], dx / l, dz / l]; };
  const link = (a, b) => { if (!a.next.includes(b.id)) a.next.push(b.id); if (!b.prev.includes(a.id)) b.prev.push(a.id); };
  const conn = (ni, fromId, toId, turn, extra) => {
    const A = net.lanes[fromId], B = net.lanes[toId];
    const [p0x, p0z, t0x, t0z] = laneEnd(A);
    const [p1x, p1z, t1x, t1z] = laneStart(B);
    const [xs, zs] = bezier(p0x, p0z, t0x, t0z, p1x, p1z, t1x, t1z, turn === 'U' ? 'u' : '');
    const c = mkLane(net, 'conn', xs, zs, Object.assign({ node: ni, from: fromId, to: toId, turn, vmax: Math.min(A.vmax, B.vmax) }, extra || {}));
    link(A, c); link(c, B);
    return c;
  };

  // ---- מחברים בצמתים רגילים ----
  for (const j of J) {
    if (j.type === 'none' || j.type === 'round') continue;
    const arms = j.list.map((it) => Object.assign({ it }, armLanes(it))).filter((a) => a.inn.length || a.out.length);
    if (!arms.length) continue;
    const ni = j.ni;
    const conns = [];
    // רמזור: קבוצת שלב לכל זרוע (0 — הציר של הזרוע הראשונה לפי הזווית, 1 — השאר), כמו ב-city
    let sig = null;
    if (j.n.signal && arms.length >= 2) {
      const ref = arms[0].it;
      sig = { node: ni, nodeId: j.n.id, x: j.n.x, z: j.n.z, arms: [], g: [0, 0] };
      // שני צירים: הזרוע הראשונה, והזרוע הכי ניצבת לה. כל זרוע — לציר הקרוב אליה (גם בצמתים "עקומים":
      // זרועות כמעט נגדיות באותו שלב, וזרועות כמעט ניצבות בשלבים שונים)
      let ax1 = null, md = 2;
      for (const a of arms) { const d = Math.abs(a.it.dx * ref.dx + a.it.dz * ref.dz); if (d < md) { md = d; ax1 = a.it; } }
      if (md > 0.7) ax1 = null; // כל הזרועות על אותו ציר
      for (const a of arms) {
        const d0 = Math.abs(a.it.dx * ref.dx + a.it.dz * ref.dz);
        const d1 = ax1 ? Math.abs(a.it.dx * ax1.dx + a.it.dz * ax1.dz) : -1;
        a.phase = d0 >= d1 ? 0 : 1;
        const q = E[a.it.ei];
        const big = q.cls === 'highway' ? 26 : q.cls === 'avenue' ? 22 : 15;
        sig.g[a.phase] = Math.max(sig.g[a.phase], big);
        sig.arms.push({ phase: a.phase, dx: a.it.dx, dz: a.it.dz, ei: a.it.ei, hw: q.hw, trim: a.it.end === 0 ? q.trimA : q.trimB, margin: a.it.end === 0 ? q.marginA : q.marginB });
      }
      if (!sig.g[1]) sig.g[1] = 12;
      if (!sig.g[0]) sig.g[0] = 12;
      net.signals.push(sig);
      net.nodes[ni].sig = net.signals.length - 1;
    }
    for (const A of arms) {
      if (!A.inn.length) continue;
      const inDx = -A.it.dx, inDz = -A.it.dz;
      const targets = [];
      for (const B of arms) {
        if (!B.out.length) continue;
        let turn;
        if (B === A) { if (arms.length > 1 && j.type !== 'end' && !busU.has(ni + ':' + A.it.ei)) continue; turn = 'U'; }
        else {
          const cr = inDx * B.it.dz - inDz * B.it.dx, dt = inDx * B.it.dx + inDz * B.it.dz;
          const ang = Math.atan2(cr, dt);
          turn = Math.abs(ang) < 0.6 ? 'S' : Math.abs(ang) > 2.7 ? 'U' : ang > 0 ? 'R' : 'L';
        }
        targets.push({ B, turn });
      }
      const nIn = A.inn.length;
      const has = new Array(nIn).fill(false);
      const add = (i, B, turn, oi) => {
        const c = conn(ni, A.inn[i], B.out[Math.max(0, Math.min(B.out.length - 1, oi))], turn, B === A && arms.length > 1 ? { busOnly: true } : null);
        conns.push(c);
        has[i] = true;
      };
      for (const { B, turn } of targets) {
        const nOut = B.out.length;
        if (turn === 'S') for (let i = 0; i < nIn; i++) add(i, B, turn, Math.min(i, nOut - 1));
        else if (turn === 'R') { add(0, B, turn, 0); if (nIn >= 3 && nOut >= 2) add(1, B, turn, 1); }
        else if (turn === 'L' || turn === 'U') { add(nIn - 1, B, turn, nOut - 1); if (nIn >= 3 && nOut >= 2 && turn === 'L') add(nIn - 2, B, turn, nOut - 2); }
      }
      // נתיב בלי מחבר — לפנייה הקרובה
      for (let i = 0; i < nIn; i++) {
        if (has[i]) continue;
        const pref = i < nIn / 2 ? ['R', 'S', 'L', 'U'] : ['L', 'S', 'R', 'U'];
        for (const p of pref) {
          const t = targets.find((x) => x.turn === p);
          if (t) { add(i, t.B, t.turn, p === 'R' ? 0 : t.B.out.length - 1); break; }
        }
      }
      if (sig) for (const id of A.inn) net.lanes[id].sig = { s: net.nodes[ni].sig, phase: A.phase };
      for (const id of A.inn) net.lanes[id].stop = arms.length >= 3 || !!sig || j.type === 'end';
    }
    net.nodes[ni].conns = conns.map((c) => c.id);
  }

  // ---- כיכרות ----
  for (const j of J) {
    if (j.type !== 'round') continue;
    const ni = j.ni, cx = j.n.x, cz = j.n.z, rc = j.rc;
    const arms = j.list.map((it) => Object.assign({ it, th: Math.atan2(it.dz, it.dx) }, armLanes(it))).filter((a) => a.inn.length || a.out.length);
    if (arms.length < 2) continue;
    const ports = [];
    for (const a of arms) {
      const q = E[a.it.ei];
      const o = (LANE_GEO[q.cls] || [0])[0] + (q.hw - (LANE_GEO[q.cls] || [0, 0])[1] - (LANE_GEO[q.cls] || [0])[0]) / Math.max(1, a.out.length || 1) * 0.5;
      const dl = Math.asin(Math.min(0.95, o / rc)) + 0.26;
      if (a.out.length) ports.push({ ang: a.th + dl, type: 'X', arm: a });
      if (a.inn.length) ports.push({ ang: a.th - dl, type: 'E', arm: a });
    }
    const norm = (x) => { while (x < 0) x += Math.PI * 2; while (x >= Math.PI * 2) x -= Math.PI * 2; return x; };
    for (const p of ports) p.ang = norm(p.ang);
    ports.sort((a, b) => b.ang - a.ang); // הנסיעה: הזווית יורדת (נגד כיוון השעון במבט מלמעלה)
    const ring = { node: ni, nodeId: j.n.id, x: cx, z: cz, rc, lanes: [], ports };
    const rid = net.rings.length;
    net.rings.push(ring);
    net.nodes[ni].ring = rid;
    for (let k = 0; k < ports.length; k++) {
      const p = ports[k], nx = ports[(k + 1) % ports.length];
      let a0 = p.ang, a1 = nx.ang;
      while (a1 >= a0) a1 -= Math.PI * 2;
      const n = Math.max(2, Math.ceil((a0 - a1) / 0.12));
      const xs = [], zs = [];
      for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; xs.push(cx + Math.cos(a) * rc); zs.push(cz + Math.sin(a) * rc); }
      const ln = mkLane(net, 'ring', xs, zs, { ring: rid, node: ni, vmax: 8.5, portStart: k, portEnd: (k + 1) % ports.length, district: E[arms[0].it.ei].dist });
      p.out = ln.id; nx.inLane = ln.id;
      ring.lanes.push(ln.id);
    }
    for (let k = 0; k < ring.lanes.length; k++) link(net.lanes[ring.lanes[k]], net.lanes[ring.lanes[(k + 1) % ring.lanes.length]]);
    const conns = [];
    for (const p of ports) {
      const a = p.arm;
      const px = cx + Math.cos(p.ang) * rc, pz = cz + Math.sin(p.ang) * rc;
      const tx = Math.sin(p.ang), tz = -Math.cos(p.ang); // כיוון הנסיעה בטבעת (הזווית יורדת)
      if (p.type === 'X') {
        const ringIn = net.lanes[p.inLane];
        const B = net.lanes[a.out[0]];
        const [p1x, p1z, t1x, t1z] = laneStart(B);
        const [xs, zs] = bezier(px, pz, tx, tz, p1x, p1z, t1x, t1z, '');
        const c = mkLane(net, 'conn', xs, zs, { node: ni, from: ringIn.id, to: B.id, turn: 'X', vmax: 8, exitRing: rid });
        link(ringIn, c); link(c, B);
        conns.push(c);
        p.conn = c.id;
      } else {
        const ringOut = net.lanes[p.out];
        for (const id of a.inn) {
          const A = net.lanes[id];
          const [p0x, p0z, t0x, t0z] = laneEnd(A);
          const [xs, zs] = bezier(p0x, p0z, t0x, t0z, px, pz, tx, tz, '');
          const c = mkLane(net, 'conn', xs, zs, { node: ni, from: A.id, to: ringOut.id, turn: 'E', vmax: 7.5, entryRing: rid, entryPort: ports.indexOf(p) });
          link(A, c); link(c, ringOut);
          A.stop = true;
          conns.push(c);
        }
      }
    }
    net.nodes[ni].conns = conns.map((c) => c.id);
  }

  computeAllConflicts(net);
  computeRoadZones(net);
  // ---- מהירויות בעקומות ----
  for (const ln of net.lanes) {
    computeCaps(ln, ln.kind === 'road' ? aLat : aLat * 0.95);
    if (ln.kind === 'conn') { let mr = 1e9; for (let i = 0; i < ln.vcap.length; i++) mr = Math.min(mr, (ln.vcap[i] * ln.vcap[i]) / aLat); ln.minR = mr; }
  }

  // ---- רכיב הקשירות הגדול (Tarjan, בלי רקורסיה) — מופיעים ובוחרים פניות רק בתוכו ----
  markMain(net);

  // ---- מקומות להופעה (כל ~28 מ' בנתיבי כביש) + רשת מרחבית ----
  const C = net.cell;
  for (const ln of net.lanes) {
    if (ln.kind !== 'road' || !ln.main || ln.L < 30) continue;
    ln.spawnable = true;
    for (let s = 10; s < ln.L - 14; s += 28) {
      const p = pointAt(ln, s, {});
      const idx = net.slots.length;
      net.slots.push({ lane: ln.id, s, x: p.x, z: p.z });
      const k = Math.floor(p.x / C) * 1000 + Math.floor(p.z / C);
      let arr = net.grid.get(k);
      if (!arr) net.grid.set(k, (arr = []));
      arr.push(idx);
    }
  }
  // רשת לנתיבים (להטלה של רכבים חיצוניים על נתיב)
  // connGrid — המחברים בתוך הצמתים בנפרד: בשביל מכשולים (השחקן, רכב עזוב, הולכי רגל) בתוך צומת, לא להצמדה של רכבים
  net.laneGrid = new Map();
  net.connGrid = new Map();
  for (const ln of net.lanes) {
    const grid = ln.kind === 'conn' ? net.connGrid : net.laneGrid;
    for (let i = 0; i < ln.xs.length; i++) {
      const k = Math.floor(ln.xs[i] / 40) * 1000 + Math.floor(ln.zs[i] / 40);
      let arr = grid.get(k);
      if (!arr) grid.set(k, (arr = []));
      if (arr[arr.length - 1] !== ln.id) arr.push(ln.id);
    }
  }
  net.E = E;
  net.J = J;
  net.stats = Object.assign(net.stats || {}, {
    lanes: net.lanes.length,
    road: net.lanes.filter((l) => l.kind === 'road').length,
    conn: net.lanes.filter((l) => l.kind === 'conn').length,
    ring: net.lanes.filter((l) => l.kind === 'ring').length,
    signals: net.signals.length, rings: net.rings.length, slots: net.slots.length,
    main: net.lanes.filter((l) => l.main).length,
    noLanes: E.filter((q) => !q.skip && !q.lanes.F.length && !q.lanes.B.length).length,
  });
  return net;
}

// קונפליקטים: כל זוג מחברים (גם מצמתים שונים — צמתים צפופים שהקופסאות שלהם חופפות) שקווי האמצע שלהם מתקרבים מתחת ל-2.7 מ'.
// לכל זוג — הטווח על השני (s) שבו רכב עוד חוסם. ובנוסף "אזורים": נתיב כביש שעובר בתוך קופסה של צומת אחר —
// רכב בנתיב כזה נותן זכות קדימה למי שמחזיק את המחבר, ומי שמבקש את המחבר מחכה לרווח בנתיב.
function computeAllConflicts(net) {
  const R = 2.7, R2 = R * R, CELL = R;
  const conns = net.lanes.filter((l) => l.kind === 'conn');
  const N = conns.length;
  const sx = [], sz = [], ss = [], own = [];
  const off = new Int32Array(N + 1);
  const o = {};
  for (let ci = 0; ci < N; ci++) {
    const c = conns[ci];
    off[ci] = sx.length;
    const m = Math.max(1, Math.ceil(c.L / 1.2));
    for (let k = 0; k <= m; k++) { const s = (c.L * k) / m; pointAt(c, s, o); sx.push(o.x); sz.push(o.z); ss.push(s); own.push(ci); }
  }
  off[N] = sx.length;
  const grid = new Map();
  for (let p = 0; p < sx.length; p++) { const k = Math.floor(sx[p] / CELL) * 100003 + Math.floor(sz[p] / CELL); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(p); }
  // זוגות מחבר-מחבר: הטווח על b שקרוב ל-a
  const pairs = new Map();
  for (let b = 0; b < N; b++) {
    for (let p = off[b]; p < off[b + 1]; p++) {
      const x = sx[p], z = sz[p], gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const arr = grid.get((gx + dx) * 100003 + gz + dz);
        if (!arr) continue;
        for (const q of arr) {
          const a = own[q];
          if (a === b) continue;
          if ((sx[q] - x) ** 2 + (sz[q] - z) ** 2 >= R2) continue;
          const pk = a * N + b;
          const r = pairs.get(pk);
          if (!r) pairs.set(pk, [ss[p], ss[p]]);
          else { if (ss[p] < r[0]) r[0] = ss[p]; if (ss[p] > r[1]) r[1] = ss[p]; }
        }
      }
    }
  }
  // מיזוג (אותו נתיב יעד) — חוסם עד שהשני יצא לגמרי
  for (const A of conns) {
    for (const cid of net.lanes[A.to].prev) {
      if (cid === A.id) continue;
      const B = net.lanes[cid];
      if (B.kind === 'conn') A.conf.push({ c: B.id, end: 1e9, merge: true });
    }
  }
  for (const [pk, r] of pairs) {
    const a = Math.floor(pk / N), b = pk % N;
    const A = conns[a], B = conns[b];
    if (A.to === B.to) continue;
    A.conf.push({ c: B.id, end: r[1] + 1.0, start: r[0] });
  }
  // אזורים: נתיבי כביש/טבעת שעוברים ליד מחבר שאינו שלהם. סינון גס: רשת של 24 מ' עם המחברים
  const CC = 24;
  const coarse = new Set();
  for (let p = 0; p < sx.length; p++) coarse.add(Math.floor(sx[p] / CC) * 100003 + Math.floor(sz[p] / CC));
  const nearConn = (x, z) => {
    const gx = Math.floor(x / CC), gz = Math.floor(z / CC);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (coarse.has((gx + dx) * 100003 + gz + dz)) return true;
    return false;
  };
  for (const ln of net.lanes) {
    if (ln.kind === 'conn' || ln.bridge) continue;
    const hits = new Map(); // ci → [s0, s1 על הנתיב, cs0, cs1 על המחבר]
    const n = ln.xs.length;
    for (let i = 0; i + 1 < n; i++) {
      if (!nearConn(ln.xs[i], ln.zs[i]) && !nearConn(ln.xs[i + 1], ln.zs[i + 1])) continue;
      const segL = ln.cs[i + 1] - ln.cs[i];
      const m = Math.max(1, Math.ceil(segL / 1.2));
      for (let k = 0; k <= m; k++) {
        const t = k / m;
        const x = ln.xs[i] + (ln.xs[i + 1] - ln.xs[i]) * t, z = ln.zs[i] + (ln.zs[i + 1] - ln.zs[i]) * t, s = ln.cs[i] + segL * t;
        const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
          const arr = grid.get((gx + dx) * 100003 + gz + dz);
          if (!arr) continue;
          for (const q of arr) {
            if ((sx[q] - x) ** 2 + (sz[q] - z) ** 2 >= R2) continue;
            const ci = own[q];
            const C = conns[ci];
            if (C.from === ln.id || C.to === ln.id) continue;
            const F = net.lanes[C.from], T = net.lanes[C.to];
            void F; void T;
            if (ln.kind === 'ring' && (F.ring === ln.ring || T.ring === ln.ring)) continue;
            const r = hits.get(ci);
            if (!r) hits.set(ci, [s, s, ss[q], ss[q]]);
            else { if (s < r[0]) r[0] = s; if (s > r[1]) r[1] = s; if (ss[q] < r[2]) r[2] = ss[q]; if (ss[q] > r[3]) r[3] = ss[q]; }
          }
        }
      }
    }
    if (!hits.size) continue;
    ln.zones = [];
    for (const [ci, r] of hits) {
      const C = conns[ci];
      ln.zones.push({ c: C.id, s0: r[0], s1: r[1], cs0: r[2], cs1: r[3] });
      if (!C.cross) C.cross = [];
      C.cross.push({ lane: ln.id, s0: r[0], s1: r[1], cs0: r[2], cs1: r[3] });
    }
    ln.zones.sort((p, q) => p.s0 - q.s0);
  }
}

// נתיבי כביש שמתקרבים זה לזה מתחת ל-2.6 מ' (קשתות קצרות ומעוקלות, כבישים מקבילים צמודים):
// "אזור הדדי" — מי שמגיע ראשון עובר, השני מחכה לפני האזור (drive.js).
function computeRoadZones(net) {
  const R = 2.6, R2 = R * R, CELL = 3;
  const roads = net.lanes.filter((l) => (l.kind === 'road' || l.kind === 'ring') && !l.bridge);
  let total = 0;
  for (const l of roads) total += Math.ceil(l.L / 1.2) + l.xs.length;
  const PX = new Float64Array(total), PZ = new Float64Array(total), PS = new Float64Array(total), PL = new Int32Array(total);
  let n = 0;
  const grid = new Map();
  for (const l of roads) {
    for (let i = 0; i + 1 < l.xs.length; i++) {
      const segL = l.cs[i + 1] - l.cs[i];
      const m = Math.max(1, Math.ceil(segL / 1.2));
      for (let k = 0; k < m && n < total; k++) {
        const t = k / m, x = l.xs[i] + (l.xs[i + 1] - l.xs[i]) * t, z = l.zs[i] + (l.zs[i + 1] - l.zs[i]) * t;
        PX[n] = x; PZ[n] = z; PS[n] = l.cs[i] + segL * t; PL[n] = l.id;
        const key = Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
        const a = grid.get(key);
        if (a) a.push(n); else grid.set(key, [n]);
        n++;
      }
    }
  }
  const pairs = new Map();
  const lanes = net.lanes;
  for (let p = 0; p < n; p++) {
    const x = PX[p], z = PZ[p], s = PS[p], li = PL[p];
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const arr = grid.get((gx + dx) * 100003 + gz + dz);
      if (!arr) continue;
      for (let k = 0; k < arr.length; k++) {
        const q = arr[k];
        const mi = PL[q];
        if (mi === li) continue;
        if ((PX[q] - x) ** 2 + (PZ[q] - z) ** 2 >= R2) continue;
        const l = lanes[li], m = lanes[mi], ms = PS[q];
        if (l.kind === 'ring' && m.kind === 'ring') continue;
        // ההמשך הישיר (קצה של אחד ליד תחילת השני) — לא אזור
        if (l.endNode === m.startNode && s > l.L - 3 && ms < 3) continue;
        if (m.endNode === l.startNode && ms > m.L - 3 && s < 3) continue;
        const key = li * 1000003 + mi;
        const r = pairs.get(key);
        if (!r) pairs.set(key, [li, mi, s, s, ms, ms]);
        else { if (s < r[2]) r[2] = s; if (s > r[3]) r[3] = s; if (ms < r[4]) r[4] = ms; if (ms > r[5]) r[5] = ms; }
      }
    }
  }
  let cnt = 0;
  for (const r of pairs.values()) {
    const l = lanes[r[0]];
    if (!l.rzones) l.rzones = [];
    l.rzones.push({ lane: r[1], s0: r[2], s1: r[3], os0: r[4], os1: r[5] });
    cnt++;
  }
  for (const l of roads) if (l.rzones) l.rzones.sort((a, b) => a.s0 - b.s0);
  net.stats.rzones = cnt;
}

function markMain(net) {
  const N = net.lanes.length;
  const index = new Int32Array(N).fill(-1), low = new Int32Array(N), onStack = new Uint8Array(N), comp = new Int32Array(N).fill(-1);
  const stack = [];
  let idx = 0, nc = 0;
  const it = new Int32Array(N);
  for (let s0 = 0; s0 < N; s0++) {
    if (index[s0] >= 0) continue;
    const call = [s0];
    index[s0] = low[s0] = idx++; stack.push(s0); onStack[s0] = 1; it[s0] = 0;
    while (call.length) {
      const v = call[call.length - 1];
      const nx = net.lanes[v].next;
      if (it[v] < nx.length) {
        const w = nx[it[v]++];
        if (index[w] < 0) { index[w] = low[w] = idx++; stack.push(w); onStack[w] = 1; it[w] = 0; call.push(w); }
        else if (onStack[w]) low[v] = Math.min(low[v], index[w]);
      } else {
        call.pop();
        if (call.length) { const u = call[call.length - 1]; low[u] = Math.min(low[u], low[v]); }
        if (low[v] === index[v]) {
          let w;
          do { w = stack.pop(); onStack[w] = 0; comp[w] = nc; } while (w !== v);
          nc++;
        }
      }
    }
  }
  const size = new Map();
  for (let i = 0; i < N; i++) size.set(comp[i], (size.get(comp[i]) || 0) + net.lanes[i].L);
  let best = -1, bs = -1;
  for (const [c, s] of size) if (s > bs) { bs = s; best = c; }
  for (let i = 0; i < N; i++) net.lanes[i].main = comp[i] === best;
  net.stats.components = nc;
}
