// משטרה — רשת הכבישים לניווט: גרף ngraph מ-city.roadGraph(), חיפוש מסלול A* (ngraph.path),
// אינדקס מרחבי של צמתים וקטעים (כדי לא לסרוק את כל העיר בכל שאלה), ומסלול כרשימת נקודות.
import createGraph from 'ngraph.graph';
import { aStar } from 'ngraph.path';

const CELL = 80;

export function createRoadNet(rg) {
  const nodes = new Map(); // id → {id,x,z,signal,links:[{to,edge,len}]}
  const edges = new Map(); // id → {id,a,b,cls,pts,len,speed}
  const pair = new Map(); // "a|b" → edge (הקצר מביניהם)
  const nodeGrid = new Map();
  const segGrid = new Map();
  const classes = (rg && rg.classes) || {};
  const g = createGraph();
  const key = (i, j) => i * 100003 + j;
  const put = (grid, x, z, v) => {
    const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
    let l = grid.get(k);
    if (!l) grid.set(k, (l = []));
    l.push(v);
  };

  for (const n of (rg && rg.nodes) || []) {
    if (!Number.isFinite(n.x) || !Number.isFinite(n.z)) continue;
    const id = String(n.id);
    nodes.set(id, { id, x: n.x, z: n.z, signal: !!n.signal, links: [] });
    g.addNode(id, { x: n.x, z: n.z });
    put(nodeGrid, n.x, n.z, nodes.get(id));
  }
  for (const e of (rg && rg.edges) || []) {
    const a = String(e.a), b = String(e.b);
    const na = nodes.get(a), nb = nodes.get(b);
    if (!na || !nb || a === b) continue;
    const pts = e.pts && e.pts.length >= 2 ? e.pts : [[na.x, na.z], [nb.x, nb.z]];
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const c = classes[e.cls] || {};
    const ed = { id: String(e.id), a, b, cls: e.cls, pts, len: Math.max(1, len), speed: (c.speed || 50) / 3.6, width: c.width || 10, off: e.tag === 'offroad' || e.tag === 'racetrack' }; // off — מסלול נהיגה (הראלי, המירוצים): אין בו תנועה, וסיור לא נוסע בו
    edges.set(ed.id, ed);
    const k1 = a + '|' + b, k2 = b + '|' + a;
    if (!pair.has(k1) || pair.get(k1).len > ed.len) { pair.set(k1, ed); pair.set(k2, ed); }
    // סמטה צרה "ארוכה" פי 2.5: ניידת נכנסת אליה רק כשאין דרך אחרת (כביש רגיל מהיר ממנה בכל מקרה)
    if (!g.hasLink(a, b)) g.addLink(a, b, { len: ed.len * (e.cls === 'lane' ? 2.5 : ed.off ? 3 : 1) });
    na.links.push({ to: b, edge: ed });
    nb.links.push({ to: a, edge: ed });
    for (let i = 1; i < pts.length; i++) {
      const s = { ax: pts[i - 1][0], az: pts[i - 1][1], bx: pts[i][0], bz: pts[i][1], edge: ed, i };
      // קטע ארוך — נרשם בכמה תאים
      const L = Math.hypot(s.bx - s.ax, s.bz - s.az);
      const n = Math.max(1, Math.ceil(L / (CELL * 0.5)));
      const seen = new Set();
      for (let j = 0; j <= n; j++) {
        const x = s.ax + ((s.bx - s.ax) * j) / n, z = s.az + ((s.bz - s.az) * j) / n;
        const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
        if (seen.has(k)) continue;
        seen.add(k);
        let l = segGrid.get(k);
        if (!l) segGrid.set(k, (l = []));
        l.push(s);
      }
    }
  }

  const finder = aStar(g, {
    distance: (a, b, link) => (link.data && link.data.len) || Math.hypot(a.data.x - b.data.x, a.data.z - b.data.z),
    heuristic: (a, b) => Math.hypot(a.data.x - b.data.x, a.data.z - b.data.z),
  });

  function near(grid, x, z, r, fn) {
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL);
    const j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const l = grid.get(key(i, j));
      if (l) for (const v of l) fn(v);
    }
  }

  function nodesNear(x, z, r) {
    const out = [];
    near(nodeGrid, x, z, r, (n) => { if ((n.x - x) ** 2 + (n.z - z) ** 2 <= r * r) out.push(n); });
    return out;
  }

  function nearestNode(x, z, r = 400, ok = null) {
    let best = null, bd = Infinity;
    for (let rr = Math.min(120, r); ; rr *= 2) {
      near(nodeGrid, x, z, rr, (n) => {
        if (ok && !ok(n)) return;
        const d = (n.x - x) ** 2 + (n.z - z) ** 2;
        if (d < bd || (d === bd && n.id < best.id)) { bd = d; best = n; }
      });
      if (best || rr >= r) return best;
    }
  }

  // הנקודה הקרובה על כביש: {x,z,dist,heading,edge,t} — heading לאורך הקטע (מ-a ל-b)
  function nearestRoad(x, z, r = 60) {
    let best = null;
    near(segGrid, x, z, r, (s) => {
      const dx = s.bx - s.ax, dz = s.bz - s.az;
      const L = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / L));
      const px = s.ax + dx * t, pz = s.az + dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d <= r && (!best || d < best.dist)) best = { x: px, z: pz, dist: d, heading: Math.atan2(dx, -dz), edge: s.edge, i: s.i };
    });
    return best;
  }

  // מסלול בין צמתים → רשימת נקודות [[x,z]...] לאורך ה-pts של הקטעים, או null
  function pathNodes(fromId, toId) {
    if (fromId === toId) return [fromId];
    if (!nodes.has(fromId) || !nodes.has(toId)) return null;
    let p;
    try { p = finder.find(fromId, toId); } catch { return null; }
    if (!p || !p.length) return null;
    return p.map((n) => n.id).reverse();
  }

  function pointsOf(ids) {
    const out = [];
    for (let i = 0; i < ids.length; i++) {
      const n = nodes.get(ids[i]);
      if (i === 0) { out.push([n.x, n.z]); continue; }
      const e = pair.get(ids[i - 1] + '|' + ids[i]);
      if (!e) { out.push([n.x, n.z]); continue; }
      const fwd = e.a === ids[i - 1];
      const pts = e.pts;
      if (fwd) for (let k = 1; k < pts.length; k++) out.push(pts[k]);
      else for (let k = pts.length - 2; k >= 0; k--) out.push(pts[k]);
    }
    return out;
  }

  return {
    nodes, edges, classes,
    size: nodes.size,
    nodesNear, nearestNode, nearestRoad, pathNodes, pointsOf,
    edgeBetween: (a, b) => pair.get(a + '|' + b) || null,
    // הנקודות מההיטל על הקטע (תוצאה של nearestRoad) עד לצומת toId בקצה הקטע, לאורך העקומה
    partial(r, toId) {
      const e = r.edge, pts = e.pts, out = [[r.x, r.z]];
      if (toId === e.b) for (let k = r.i; k < pts.length; k++) out.push(pts[k]);
      else for (let k = r.i - 1; k >= 0; k--) out.push(pts[k]);
      return out;
    },
  };
}

// אורך מסלול (רשימת נקודות)
export function pathLength(p) {
  let L = 0;
  for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return L;
}
