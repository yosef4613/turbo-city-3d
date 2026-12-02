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

const VS = '__gps_from', VT = '__gps_to';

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
    // r6-cpu: חיפוש A* אחד (במקום 4 — לכל זוג קצוות של שתי הקשתות) מצומת "התחלה" וירטואלי, שמחובר לשני קצוות הקשת
    // של המיקום באורך החלקי אליהם, אל צומת "סוף" וירטואלי שמחובר כך לקצוות של קשת היעד. המסלול הקצר ביותר ביניהם
    // הוא בדיוק המינימום על 4 הצירופים של קודם (ראש + אמצע + זנב). הצמתים הווירטואליים מוסרים אחרי החיפוש.
    const heads = new Map(), tails = new Map();
    for (const sa of [A.edge.a, A.edge.b]) if (!heads.has(sa)) heads.set(sa, partial(A, sa));
    for (const sb of [B.edge.a, B.edge.b]) if (!tails.has(sb)) tails.set(sb, partial(B, sb).reverse());
    graph.addNode(VS); graph.addNode(VT);
    nodeXZ.set(VS, [A.x, A.z]); nodeXZ.set(VT, [B.x, B.z]);
    for (const [sa, h] of heads) graph.addLink(VS, sa, { virt: true, len: plen(h) });
    for (const [sb, t] of tails) graph.addLink(sb, VT, { virt: true, len: plen(t) });
    let nodes = [];
    try { nodes = finder.find(VS, VT); } catch { nodes = []; }
    graph.removeNode(VS); graph.removeNode(VT);
    nodeXZ.delete(VS); nodeXZ.delete(VT);
    if (!nodes.length) return null;
    const ids = nodes.map((n) => n.id).reverse(); // VS, sa, …, sb, VT
    const sa = ids[1], sb = ids[ids.length - 2];
    const all = heads.get(sa).slice();
    for (let i = 1; i < ids.length - 2; i++) {
      const l = graph.getLink(ids[i], ids[i + 1]) || graph.getLink(ids[i + 1], ids[i]);
      if (!l) continue;
      const p = edgePts(l.data.e, ids[i]);
      // הנקודה הראשונה של הקשת היא הצומת — כבר בסוף מה שנאסף
      for (let k = 1; k < p.length; k++) all.push(p[k]);
    }
    const tail = tails.get(sb);
    for (let k = 1; k < tail.length; k++) all.push(tail[k]);
    return { pts: all, len: plen(all) };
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
