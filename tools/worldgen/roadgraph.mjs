// גרף הכבישים בזמן הבנייה: צמתים וקטעים ישרים קצרים. בסוף — איחוד שרשראות לקשתות עם pts.
import { Grid, segInter, pointSeg, angDiff } from './geom.mjs';

export const CLASSES = {
  highway: { width: 22, lanes: 3, speed: 90 },
  avenue: { width: 16, lanes: 2, speed: 60 },
  street: { width: 11, lanes: 1, speed: 45 },
  lane: { width: 7, lanes: 1, speed: 25 },
  dirt: { width: 6, lanes: 1, speed: 30 },
};
export const hw = cls => CLASSES[cls].width / 2;

export class RoadGraph {
  constructor() { this.nodes = []; this.segs = []; this.ng = new Grid(40); this.sg = new Grid(40); }
  addNode(x, z, props = {}) {
    const n = { id: this.nodes.length, x, z, segs: [], alive: true, ...props };
    this.nodes.push(n); this.ng.insert(n.id, x, z, x, z); return n;
  }
  addSeg(a, b, props) {
    const A = this.nodes[a], B = this.nodes[b];
    const s = { id: this.segs.length, a, b, alive: true, ...props };
    this.segs.push(s); A.segs.push(s.id); B.segs.push(s.id);
    this.sg.insert(s.id, Math.min(A.x, B.x), Math.min(A.z, B.z), Math.max(A.x, B.x), Math.max(A.z, B.z));
    return s;
  }
  removeSeg(id) {
    const s = this.segs[id]; if (!s.alive) return; s.alive = false;
    for (const nid of [s.a, s.b]) { const n = this.nodes[nid]; n.segs = n.segs.filter(x => x !== id); }
  }
  other(s, nid) { return s.a === nid ? s.b : s.a; }
  splitSeg(id, x, z) {
    const s = this.segs[id];
    const props = { ...s }; delete props.id; delete props.a; delete props.b; delete props.alive;
    const n = this.addNode(x, z);
    this.removeSeg(id);
    this.addSeg(s.a, n.id, props); this.addSeg(n.id, s.b, props);
    return n;
  }
  segsNear(minx, minz, maxx, maxz) {
    const out = [];
    for (const id of this.sg.query(minx, minz, maxx, maxz)) { const s = this.segs[id]; if (s.alive) out.push(s); }
    return out;
  }
  nodesNear(x, z, r) {
    const out = [];
    for (const id of this.ng.query(x - r, z - r, x + r, z + r)) {
      const n = this.nodes[id]; if (!n.alive || !n.segs.length) continue;
      const d = Math.hypot(n.x - x, n.z - z); if (d <= r) out.push([d, n]);
    }
    out.sort((a, b) => a[0] - b[0]);
    return out.map(o => o[1]);
  }
  // הפגיעה הראשונה בקטע קיים בדרך מ-A ל-(bx,bz); מתעלם מקטעים שנוגעים בצומת A
  raycast(aid, bx, bz, filter) {
    const A = this.nodes[aid];
    let best = null;
    for (const s of this.segsNear(Math.min(A.x, bx) - 1, Math.min(A.z, bz) - 1, Math.max(A.x, bx) + 1, Math.max(A.z, bz) + 1)) {
      if (s.a === aid || s.b === aid) continue;
      if (filter && !filter(s)) continue;
      const P = this.nodes[s.a], Q = this.nodes[s.b];
      const h = segInter(A.x, A.z, bx, bz, P.x, P.z, Q.x, Q.z);
      if (h && h.t > 1e-6 && (!best || h.t < best.t)) best = { ...h, seg: s };
    }
    return best;
  }
  nearestSeg(x, z, r, filter) {
    let best = null;
    for (const s of this.segsNear(x - r, z - r, x + r, z + r)) {
      if (filter && !filter(s)) continue;
      const P = this.nodes[s.a], Q = this.nodes[s.b];
      const p = pointSeg(x, z, P.x, P.z, Q.x, Q.z);
      if (p.d <= r && (!best || p.d < best.d)) best = { ...p, seg: s };
    }
    return best;
  }
  segAngle(s, fromId) { const A = this.nodes[fromId], B = this.nodes[this.other(s, fromId)]; return Math.atan2(B.z - A.z, B.x - A.x); }
  minAngleAt(nid, ang) {
    let m = Math.PI;
    for (const sid of this.nodes[nid].segs) { const d = angDiff(this.segAngle(this.segs[sid], nid), ang); if (d < m) m = d; }
    return m;
  }
  // חיבור נקודה לרשת: צומת קרוב, או פיצול קטע קרוב, או צומת חדש
  attach(x, z, rNode = 8, rSeg = 0, filter) {
    const nn = this.nodesNear(x, z, rNode); if (nn.length) return nn[0];
    if (rSeg > 0) {
      const ns = this.nearestSeg(x, z, rSeg, filter);
      if (ns) {
        const P = this.nodes[ns.seg.a], Q = this.nodes[ns.seg.b];
        if (Math.hypot(P.x - ns.x, P.z - ns.z) < 6) return P;
        if (Math.hypot(Q.x - ns.x, Q.z - ns.z) < 6) return Q;
        return this.splitSeg(ns.seg.id, ns.x, ns.z);
      }
    }
    return this.addNode(x, z);
  }
  // הכנסת כביש מתוכנן (קו של נקודות צפופות). חיתוך עם קטעים קיימים יוצר צומת.
  insertHand(pts, props, opts = {}) {
    const notMine = s => s.rid !== props.rid;
    let prev = opts.startNode ?? this.attach(pts[0][0], pts[0][1], opts.snap ?? 8, opts.attachStart ?? 0, notMine);
    const first = prev;
    const noCross = opts.noCross || null;
    for (let i = 1; i < pts.length; i++) {
      const [px, pz] = pts[i];
      for (let guard = 0; guard < 50; guard++) {
        const h = this.raycast(prev.id, px, pz, noCross ? s => !noCross(s) : null);
        if (!h) break;
        if (h.t > 0.999 && i === pts.length - 1) break;
        const P = this.nodes[h.seg.a], Q = this.nodes[h.seg.b];
        let n;
        if (Math.hypot(P.x - h.x, P.z - h.z) < 5) n = P;
        else if (Math.hypot(Q.x - h.x, Q.z - h.z) < 5) n = Q;
        else n = this.splitSeg(h.seg.id, h.x, h.z);
        if (n.id === prev.id) break;
        this.addSeg(prev.id, n.id, props); prev = n;
      }
      let node;
      if (i === pts.length - 1) {
        if (opts.endNode) node = opts.endNode;
        else if (opts.attachEnd) node = this.attach(px, pz, opts.snap ?? 8, opts.attachEnd, notMine);
        else node = this.addNode(px, pz);
      } else node = this.addNode(px, pz);
      if (node.id !== prev.id && Math.hypot(node.x - prev.x, node.z - prev.z) > 0.5) { this.addSeg(prev.id, node.id, props); prev = node; }
    }
    return { first, last: prev };
  }
}

// איחוד שרשראות של צמתים בדרגה 2 (אותו כביש) לקשתות עם pts
export function toEdges(g, keyOf) {
  const alive = g.nodes.filter(n => n.alive && n.segs.length);
  const isJ = n => n.segs.length !== 2 || n.kind === 'roundabout' || n.keep || (() => {
    const [s1, s2] = n.segs.map(i => g.segs[i]); return keyOf(s1) !== keyOf(s2);
  })();
  const used = new Set(); const edges = [];
  const walk = (startNode, sid) => {
    const chain = [startNode.id]; const segIds = [];
    let cur = startNode.id, s = g.segs[sid];
    for (;;) {
      used.add(s.id); segIds.push(s.id);
      const nx = g.other(s, cur); chain.push(nx); cur = nx;
      const N = g.nodes[cur];
      if (isJ(N) || cur === startNode.id) break;
      const ns = N.segs.map(i => g.segs[i]).find(t => t.id !== s.id);
      if (!ns || used.has(ns.id)) break;
      s = ns;
    }
    return { chain, segIds };
  };
  for (const n of alive) if (isJ(n)) for (const sid of n.segs) if (!used.has(sid)) edges.push(walk(n, sid));
  // מעגלים בלי צומת (למשל מסלול סגור לגמרי)
  for (const n of alive) for (const sid of n.segs) if (!used.has(sid)) { n.keep = true; edges.push(walk(n, sid)); }
  return edges;
}
