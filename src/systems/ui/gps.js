// GPS: מסלול על רשת הכבישים (world.roads) — ngraph.graph + ngraph.path (A*).
// מהנקודה הקרובה על הכביש למיקום, לאורך הקשתות, אל הנקודה הקרובה על הכביש ליעד. הגרף נבנה פעם אחת.
import createGraph from 'ngraph.graph';
import { aStar } from 'ngraph.path';
import { nearestRoad } from './mapdata.js';

const plen = (pts) => {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
};

export function createGps(M) {
  const graph = createGraph();
  const nodeXZ = new Map();
  for (const n of M.nodes) { graph.addNode(n.id); nodeXZ.set(n.id, [n.x, n.z]); }
  // קשת אחת לכל זוג צמתים — הקצרה מביניהן
  const best = new Map();
  for (const e of M.edges) {
    if (!e.pts || e.pts.length < 2 || e.a === e.b) continue;
    const L = plen(e.pts);
    const k = e.a < e.b ? e.a + ':' + e.b : e.b + ':' + e.a;
    const cur = best.get(k);
    if (!cur || L < cur.len) best.set(k, { e, len: L });
  }
  for (const { e, len } of best.values()) graph.addLink(e.a, e.b, { e, len });

  const finder = aStar(graph, {
    oriented: false,
    distance: (a, b, link) => link.data.len,
    heuristic: (a, b) => {
      const p = nodeXZ.get(a.id), q = nodeXZ.get(b.id);
      return p && q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 0;
    },
  });

  // הנקודות של קשת מהצומת `from` (בכיוון הנכון)
  const edgePts = (e, from) => (e.a === from ? e.pts : e.pts.slice().reverse());
  // חלק מקשת: מנקודת ההטלה (seg, t) אל הצומת end
  const partial = (proj, end) => {
    const e = proj.edge;
    const out = [[proj.x, proj.z]];
    if (end === e.a) for (let i = proj.seg; i >= 0; i--) out.push(e.pts[i]);
    else for (let i = proj.seg + 1; i < e.pts.length; i++) out.push(e.pts[i]);
    return out;
  };

  /** מסלול מ-from אל to: [[x,z]...] או null */
  function route(from, to) {
    const A = nearestRoad(M, from.x, from.z, 600);
    const B = nearestRoad(M, to.x, to.z, 600);
    if (!A || !B) return null;
    if (A.edge.id === B.edge.id) {
      const e = A.edge;
      const pa = A.seg + A.t, pb = B.seg + B.t;
      const out = [[A.x, A.z]];
      if (pa <= pb) for (let i = A.seg + 1; i <= B.seg; i++) out.push(e.pts[i]);
      else for (let i = A.seg; i > B.seg; i--) out.push(e.pts[i]);
      out.push([B.x, B.z]);
      return { pts: out, len: plen(out) };
    }
    let bestR = null;
    for (const sa of [A.edge.a, A.edge.b]) for (const sb of [B.edge.a, B.edge.b]) {
      let nodes;
      try { nodes = finder.find(sa, sb); } catch { nodes = []; }
      if (!nodes.length && sa !== sb) continue;
      const ids = nodes.length ? nodes.map((n) => n.id).reverse() : [sa];
      const head = partial(A, sa);
      const tail = partial(B, sb).reverse();
      let mid = [];
      for (let i = 0; i < ids.length - 1; i++) {
        const l = graph.getLink(ids[i], ids[i + 1]) || graph.getLink(ids[i + 1], ids[i]);
        if (!l) continue;
        const p = edgePts(l.data.e, ids[i]);
        mid = mid.concat(i ? p.slice(1) : p);
      }
      const all = head.concat(mid.length ? mid.slice(1) : [], tail);
      const L = plen(all);
      if (!bestR || L < bestR.len) bestR = { pts: all, len: L };
    }
    return bestR;
  }

  /** המרחק מנקודה לקו המסלול, והאינדקס של הקטע הקרוב */
  function distTo(pts, x, z) {
    let bd = Infinity, bi = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const L = dx * dx + dz * dz || 1;
      let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
      if (d < bd) { bd = d; bi = i; }
    }
    return { d: bd, i: bi };
  }

  return { route, distTo, length: plen, graph };
}
