// רשת הכבישים של המשימות: אינדקס מרחבי של קטעי הכביש (world.roads), הנקודה הקרובה על כביש, ומסלול (דייקסטרה) בין שתי נקודות.
// קוד טהור (בלי three ובלי DOM) — משמש גם את מחולל הפעילויות (tests/missions/gen_activities.mjs).
// הכבישים כאן דו־כיווניים (למשימות — לא לתנועה). יחידות: מטרים; כיוון לפי src/core/util.js (0 = צפון, עם כיוון השעון).

const CELL = 60;

export function headingOf(dx, dz) {
  const h = Math.atan2(dx, -dz);
  return h < 0 ? h + Math.PI * 2 : h;
}

export function polyLength(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}

// נקודה במרחק s לאורך קו שבור → {x, z, heading, i}
export function pointAlong(pts, s) {
  if (!pts.length) return null;
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const ax = pts[i - 1][0], az = pts[i - 1][1], bx = pts[i][0], bz = pts[i][1];
    const L = Math.hypot(bx - ax, bz - az);
    if (acc + L >= s || i === pts.length - 1) {
      const t = L > 0 ? Math.max(0, Math.min(1, (s - acc) / L)) : 0;
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, heading: headingOf(bx - ax, bz - az), i };
    }
    acc += L;
  }
  const p = pts[pts.length - 1];
  return { x: p[0], z: p[1], heading: 0, i: pts.length - 1 };
}

// ההתקדמות (מטרים מתחילת הקו) של הנקודה הקרובה ל-(x,z), מחפשים סביב האינדקס הקודם (hint) — זול לכל צעד
export function progressOn(pts, lens, x, z, hint = 0, window = 12) {
  let best = Infinity, bs = 0, bi = hint;
  const lo = Math.max(1, hint - window), hi = Math.min(pts.length - 1, hint + window);
  for (let i = lo; i <= hi; i++) {
    const ax = pts[i - 1][0], az = pts[i - 1][1], bx = pts[i][0], bz = pts[i][1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    let t = L2 ? ((x - ax) * dx + (z - az) * dz) / L2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + dx * t - x, qz = az + dz * t - z, d = qx * qx + qz * qz;
    if (d < best) { best = d; bs = lens[i - 1] + Math.sqrt(L2) * t; bi = i; }
  }
  return { s: bs, i: bi, dist: Math.sqrt(best) };
}

export function runLengths(pts) {
  const c = [0];
  for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return c;
}

// שני צמתים באותה נקודה (עד 0.5 מ') שלא חוברו בנתונים — צומת אחד, אחרת המסלול עוקף רחוב שלם (האי: 233 ו-255).
// לא ליד גשר: שם שני כבישים עוברים זה מעל זה
function joinTwins(nodes, edges, nodeIndex) {
  const onBridge = new Set();
  for (const e of edges) if (e.bridge) { onBridge.add(e.a ?? e.from); onBridge.add(e.b ?? e.to); }
  const at = new Map();
  nodes.forEach((n, i) => {
    if (!Number.isFinite(n.x) || onBridge.has(n.id)) return;
    const k = Math.round(n.x) + ',' + Math.round(n.z), j = at.get(k);
    if (j !== undefined && Math.hypot(nodes[j].x - n.x, nodes[j].z - n.z) <= 0.5) nodeIndex.set(n.id, j);
    else at.set(k, i);
  });
}

export function createRoadNet(roads) {
  const nodes = (roads && roads.nodes) || [];
  const edges = (roads && roads.edges) || [];
  const classes = (roads && roads.classes) || {};
  const nodeIndex = new Map(nodes.map((n, i) => [n.id, i]));
  joinTwins(nodes, edges, nodeIndex);
  const grid = new Map();
  const edgeLen = edges.map((e) => polyLength(e.pts || []));
  const adj = nodes.map(() => []);
  edges.forEach((e, ei) => {
    const pts = e.pts || [];
    for (let i = 1; i < pts.length; i++) {
      const ax = pts[i - 1][0], az = pts[i - 1][1], bx = pts[i][0], bz = pts[i][1];
      const x0 = Math.floor(Math.min(ax, bx) / CELL), x1 = Math.floor(Math.max(ax, bx) / CELL);
      const z0 = Math.floor(Math.min(az, bz) / CELL), z1 = Math.floor(Math.max(az, bz) / CELL);
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        const k = gx * 4096 + gz;
        let a = grid.get(k);
        if (!a) grid.set(k, (a = []));
        a.push(ei, i);
      }
    }
    const ia = nodeIndex.get(e.a), ib = nodeIndex.get(e.b);
    if (ia != null && ib != null) {
      adj[ia].push([ib, ei, 1]);
      adj[ib].push([ia, ei, -1]);
    }
  });

  // הנקודה הקרובה על כביש. opts: maxDist, filter(edge) → bool
  function nearest(x, z, opts = {}) {
    const maxDist = opts.maxDist ?? 400;
    const filter = opts.filter;
    let best = null, bd = maxDist * maxDist;
    const r = Math.ceil(maxDist / CELL);
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    // מחפשים בטבעות מתרחבות — עוצרים כשהטבעת רחוקה יותר מהטוב שנמצא
    const seen = new Set();
    for (let ring = 0; ring <= r; ring++) {
      if (best && (ring - 1) * CELL > Math.sqrt(bd)) break;
      for (let gx = cx - ring; gx <= cx + ring; gx++) for (let gz = cz - ring; gz <= cz + ring; gz++) {
        if (Math.max(Math.abs(gx - cx), Math.abs(gz - cz)) !== ring) continue;
        const a = grid.get(gx * 4096 + gz);
        if (!a) continue;
        for (let j = 0; j < a.length; j += 2) {
          const ei = a[j], i = a[j + 1];
          const key = ei * 10000 + i;
          if (seen.has(key)) continue;
          seen.add(key);
          const e = edges[ei];
          if (filter && !filter(e)) continue;
          const ax = e.pts[i - 1][0], az = e.pts[i - 1][1], bx = e.pts[i][0], bz = e.pts[i][1];
          const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
          let t = L2 ? ((x - ax) * dx + (z - az) * dz) / L2 : 0;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const px = ax + dx * t, pz = az + dz * t;
          const d = (px - x) ** 2 + (pz - z) ** 2;
          if (d < bd) {
            bd = d;
            best = { x: px, z: pz, edge: ei, seg: i, t, dist: Math.sqrt(d), heading: headingOf(dx, dz), cls: e.cls, bridge: !!e.bridge, tag: e.tag || null, name: e.name || '' };
          }
        }
      }
    }
    return best;
  }

  // המרחק לאורך הקשת מתחילתה עד הנקודה
  function offsetOnEdge(p) {
    const pts = edges[p.edge].pts;
    let s = 0;
    for (let i = 1; i < p.seg; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const a = pts[p.seg - 1], b = pts[p.seg];
    return s + Math.hypot(b[0] - a[0], b[1] - a[1]) * p.t;
  }

  // חלק מקשת: מ-s0 עד s1 (מטרים), בכל כיוון
  function edgeSlice(ei, s0, s1) {
    const pts = edges[ei].pts;
    const rev = s1 < s0;
    const lo = Math.min(s0, s1), hi = Math.max(s0, s1);
    const out = [];
    const a = pointAlong(pts, lo);
    out.push([a.x, a.z]);
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (acc > lo && acc < hi) out.push([pts[i][0], pts[i][1]]);
    }
    const b = pointAlong(pts, hi);
    out.push([b.x, b.z]);
    return rev ? out.reverse() : out;
  }

  // מסלול בין שתי נקודות על הכביש → [[x,z]...] (או null)
  function route(from, to, opts = {}) {
    const pa = from.seg != null ? from : nearest(from.x, from.z, { maxDist: 600, filter: opts.filter });
    const pb = to.seg != null ? to : nearest(to.x, to.z, { maxDist: 600, filter: opts.filter });
    if (!pa || !pb) return null;
    const sa = offsetOnEdge(pa), sb = offsetOnEdge(pb);
    if (pa.edge === pb.edge) return edgeSlice(pa.edge, sa, sb);
    const ea = edges[pa.edge], eb = edges[pb.edge];
    const n = nodes.length;
    const dist = new Float64Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    const prevEdge = new Int32Array(n).fill(-1);
    const done = new Uint8Array(n);
    const ia = nodeIndex.get(ea.a), ib = nodeIndex.get(ea.b);
    const costOf = opts.cost || ((e, L) => L * (e.cls === 'dirt' ? 1.6 : e.cls === 'lane' ? 1.25 : 1));
    if (ia != null) dist[ia] = costOf(ea, sa);
    if (ib != null) dist[ib] = Math.min(dist[ib], costOf(ea, edgeLen[pa.edge] - sa));
    const ta = nodeIndex.get(eb.a), tb = nodeIndex.get(eb.b);
    // דייקסטרה פשוטה (תור עדיפויות בינארי)
    const heap = [];
    const push = (d, i) => {
      heap.push([d, i]);
      let k = heap.length - 1;
      while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let k = 0;
        for (;;) {
          const l = 2 * k + 1, r = l + 1;
          let m = k;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k], heap[m]];
          k = m;
        }
      }
      return top;
    };
    if (ia != null) push(dist[ia], ia);
    if (ib != null) push(dist[ib], ib);
    while (heap.length) {
      const [d, i] = pop();
      if (done[i]) continue;
      done[i] = 1;
      if (done[ta] && done[tb]) break;
      for (const [j, ei] of adj[i]) {
        const nd = d + costOf(edges[ei], edgeLen[ei]);
        if (nd < dist[j]) { dist[j] = nd; prev[j] = i; prevEdge[j] = ei; push(nd, j); }
      }
    }
    const endA = ta != null ? dist[ta] + costOf(eb, sb) : Infinity;
    const endB = tb != null ? dist[tb] + costOf(eb, edgeLen[pb.edge] - sb) : Infinity;
    if (!Number.isFinite(endA) && !Number.isFinite(endB)) return null;
    const endNode = endA <= endB ? ta : tb;
    // בונים את רצף הצמתים לאחור
    const chain = [];
    for (let k = endNode; k !== -1; k = prev[k]) chain.push(k);
    chain.reverse();
    const out = [];
    const append = (seg) => {
      for (const p of seg) {
        const l = out[out.length - 1];
        if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) > 0.5) out.push([p[0], p[1]]);
      }
    };
    // מהנקודה הראשונה אל הצומת הראשון בשרשרת
    const first = chain[0];
    append(edgeSlice(pa.edge, sa, first === ia ? 0 : edgeLen[pa.edge]));
    for (let c = 1; c < chain.length; c++) {
      const ei = prevEdge[chain[c]];
      const e = edges[ei];
      const fwd = nodeIndex.get(e.a) === chain[c - 1];
      const pts = fwd ? e.pts : e.pts.slice().reverse();
      append(pts);
    }
    append(edgeSlice(pb.edge, endNode === ta ? 0 : edgeLen[pb.edge], sb));
    return out;
  }

  return {
    nodes, edges, classes,
    count: edges.length,
    nearest,
    route,
    edgeLength: (ei) => edgeLen[ei],
    edge: (ei) => edges[ei] || null,
  };
}

// קו שבור → נקודות ביקורת כל ~spacing מטרים (כולל ההתחלה והסוף), עם כיוון הנסיעה
export function sampleCheckpoints(pts, spacing = 200, minLast = 60) {
  const L = polyLength(pts);
  const n = Math.max(1, Math.round(L / spacing));
  const out = [];
  for (let k = 0; k <= n; k++) {
    const p = pointAlong(pts, (L * k) / n);
    out.push({ x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, heading: Math.round(p.heading * 1000) / 1000 });
  }
  if (out.length > 2) {
    const a = out[out.length - 2], b = out[out.length - 1];
    if (Math.hypot(a.x - b.x, a.z - b.z) < minLast) out.splice(out.length - 2, 1);
  }
  return out;
}
