// בניית רשת הכבישים: שלד מתוכנן → גידול אורגני → ניקוי → קשתות, צמתים, כיכרות, רמזורים
import { RoadGraph, toEdges, CLASSES } from './roadgraph.mjs';
import { resample, pointInPoly, polyBBox, Grid, r1, angDiff, segDist } from './geom.mjs';
import { isWater } from '../../src/shared/terrain.js';
import { handRoads, downtownGrid, areas as makeAreas, NO_ROAD_KINDS, districtAt, SUBURB_CENTERS, RING } from './skeleton.mjs';
import { grow, cleanup, GROW } from './growth.mjs';
import { streetName } from './names.mjs';

export function buildRoads(rng, log) {
  const g = new RoadGraph();
  const AREAS = makeAreas();
  // שטחים בלי רחובות אורגניים
  const ag = new Grid(100); const noRoadAreas = AREAS.filter(a => NO_ROAD_KINDS.has(a.kind));
  noRoadAreas.forEach((a, i) => { const b = polyBBox(a.poly); ag.insert(i, b[0], b[1], b[2], b[3]); });
  // רצועה ירוקה לאורך הכביש הטבעתי (בלי רחובות אורגניים)
  const ringG = new Grid(60); const RS = [];
  for (let i = 0; i < RING.length; i++) { const a = RING[i], b = RING[(i + 1) % RING.length]; RS.push([a[0], a[1], b[0], b[1]]); ringG.insert(RS.length - 1, Math.min(a[0], b[0]) - 60, Math.min(a[1], b[1]) - 60, Math.max(a[0], b[0]) + 60, Math.max(a[1], b[1]) + 60); }
  const nearRing = (x, z) => { for (const i of ringG.query(x, z, x, z)) { const s = RS[i]; if (segDist(x, z, s[0], s[1], s[2], s[3]) < 42) return true; } return false; };
  const noRoad = (x, z) => { if (nearRing(x, z)) return true; for (const i of ag.query(x, z, x, z)) if (pointInPoly(x, z, noRoadAreas[i].poly)) return true; return false; };

  // סדר ההכנסה: קודם הכבישים שאחרים מתחברים אליהם
  const FIRST = ['ring', 'a1', 'a3', 'a11', 'a2', 'a4', 'track', 'isl', 'quay', 'term', 'a10', 'a12'];
  const roads = handRoads().sort((a, b) => (FIRST.indexOf(a.id) + 1 || 99) - (FIRST.indexOf(b.id) + 1 || 99));
  const byId = {};
  // הכנסת כביש מתוכנן, מפוצל לקטעי יבשה וקטעי גשר
  function insertRoad(r) {
    let pts = resample(r.line, 12);
    if (r.closed) pts.push([pts[0][0], pts[0][1]]);
    const wet = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, mz = (pts[i][1] + pts[i + 1][1]) / 2;
      wet.push(isWater(mx, mz) || isWater(pts[i][0], pts[i][1]) || isWater(pts[i + 1][0], pts[i + 1][1]));
    }
    // הרחבת הגשר בקטע אחד לכל צד (מעגנים על היבשה)
    const w2 = wet.slice();
    for (let i = 0; i < wet.length; i++) if (wet[i]) { if (i > 0) w2[i - 1] = true; if (i < wet.length - 1) w2[i + 1] = true; }
    const pieces = []; let cur = { wet: w2[0], pts: [pts[0]] };
    for (let i = 0; i < w2.length; i++) {
      if (w2[i] !== cur.wet) { pieces.push(cur); cur = { wet: w2[i], pts: [pts[i]] }; }
      cur.pts.push(pts[i + 1]);
    }
    pieces.push(cur);
    let node = null, first = null;
    for (let k = 0; k < pieces.length; k++) {
      const p = pieces[k];
      const props = { cls: r.cls, rid: r.id, name: r.name, hand: true, barrier: !!r.barrier || p.wet, bridge: p.wet, tag: r.tag || null };
      if (p.wet) props.bridgeType = r.bridgeType || 'beam';
      const isLast = k === pieces.length - 1;
      const res = g.insertHand(p.pts, props, {
        startNode: node || undefined,
        endNode: isLast && r.closed ? first : undefined,
        attachStart: k === 0 ? (r.attach || 0) : 0, attachEnd: isLast ? (r.attach || 0) : 0, snap: 8,
      });
      if (!first) first = res.first;
      node = res.last;
    }
    byId[r.id] = r;
  }
  for (const r of roads) insertRoad(r);
  // רשת מרכז העסקים
  const grid = downtownGrid();
  grid.forEach((l, i) => insertRoad({ id: 'dt' + i, name: l.name, cls: 'street', line: l.pts, attach: 12, seed: false, dt: true }));
  log(`שלד: ${g.segs.filter(s => s.alive).length} קטעים`);

  // זרעים לאורך כבישים מתוכננים
  const seeds = [];
  for (const r of roads) {
    if (!r.seed) continue;
    const pts = resample(r.line, 6);
    let acc = 0, next = 30;
    for (let i = 1; i < pts.length; i++) {
      acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (acc < next) continue;
      const [x, z] = pts[i];
      const d = districtAt(x, z); const c = GROW[d.style];
      next = acc + (c ? c.spacing : 120) * (0.8 + rng() * 0.4);
      if (!c || isWater(x, z) || noRoad(x, z)) continue;
      const ns = g.nearestSeg(x, z, 4, s => s.rid === r.id && !s.bridge);
      if (!ns) continue;
      const nn = g.nodesNear(ns.x, ns.z, 18);
      if (nn.some(n => n.segs.length > 2)) continue;
      const P = g.nodes[ns.seg.a], Q = g.nodes[ns.seg.b];
      const ang = Math.atan2(Q.z - P.z, Q.x - P.x);
      const n = g.splitSeg(ns.seg.id, ns.x, ns.z);
      seeds.push({ node: n.id, ang: ang + Math.PI / 2 }, { node: n.id, ang: ang - Math.PI / 2 });
    }
  }
  const made = grow(g, { rng, noRoad, seeds, budget: 12000 });
  const removed = cleanup(g);
  log(`גידול: ${made} קטעים אורגניים, ניקוי: ${removed}`);

  // רכיב קשירות אחד: משאירים רק את הגדול
  const comp = new Map(); let best = null, bestSize = 0;
  for (const n of g.nodes) {
    if (!n.alive || !n.segs.length || comp.has(n.id)) continue;
    const stack = [n.id], members = []; comp.set(n.id, n.id);
    while (stack.length) { const u = stack.pop(); members.push(u); for (const sid of g.nodes[u].segs) { const v = g.other(g.segs[sid], u); if (!comp.has(v)) { comp.set(v, n.id); stack.push(v); } } }
    if (members.length > bestSize) { bestSize = members.length; best = n.id; }
  }
  let dropped = 0;
  const dropRid = new Map();
  for (const s of g.segs) if (s.alive && comp.get(s.a) !== best) { g.removeSeg(s.id); dropped++; if (s.hand) dropRid.set(s.rid, (dropRid.get(s.rid) || 0) + 1); }
  if (dropRid.size) log(`כבישים מתוכננים מנותקים: ${[...dropRid].map(x => x.join(":")).join(", ")}`);
  if (dropped) log(`הוסרו ${dropped} קטעים מנותקים`);

  // שמות לרחובות האורגניים
  const ridName = new Map();
  for (const s of g.segs) {
    if (!s.alive || s.name) continue;
    if (!ridName.has(s.rid)) { const A = g.nodes[s.a]; ridName.set(s.rid, streetName(districtAt(A.x, A.z).style, rng)); }
    s.name = ridName.get(s.rid);
  }
  // כיכרות: במרכזי הפרברים, בצומת של 3–4 דרכים בלי צמתים צפופים סביבו
  for (const c of SUBURB_CENTERS) {
    const cand = g.nodesNear(c[0], c[1], 70).filter(n => n.segs.length >= 3 && !n.segs.some(i => g.segs[i].cls === 'highway' || g.segs[i].bridge));
    for (const n of cand) {
      const crowd = g.nodesNear(n.x, n.z, 32).filter(m => m.id !== n.id && m.segs.length >= 3);
      if (!crowd.length) { n.kind = 'roundabout'; n.r = 14; break; }
    }
  }
  // אחד: איחוד לשרשראות
  const keyOf = s => `${s.rid}|${s.cls}|${s.bridge ? 1 : 0}|${s.name}`;
  const chains = toEdges(g, keyOf);
  const nodeIdx = new Map(); const nodes = [];
  const useNode = id => {
    if (nodeIdx.has(id)) return nodeIdx.get(id);
    const n = g.nodes[id]; const k = nodes.length; nodeIdx.set(id, k);
    nodes.push({ id: k, x: r1(n.x), z: r1(n.z), kind: n.kind || 'junction', signal: false, _g: id, ...(n.r ? { r: n.r } : {}) });
    return k;
  };
  const edges = [];
  for (const ch of chains) {
    const s0 = g.segs[ch.segIds[0]];
    const a = useNode(ch.chain[0]), b = useNode(ch.chain[ch.chain.length - 1]);
    const pts = ch.chain.map(id => [r1(g.nodes[id].x), r1(g.nodes[id].z)]);
    const C = CLASSES[s0.cls];
    const e = { id: edges.length, a, b, cls: s0.cls, pts, lanesF: C.lanes, lanesB: C.lanes, name: s0.name, bridge: !!s0.bridge };
    if (s0.bridge) e.bridgeType = s0.bridgeType;
    if (s0.tag) e.tag = s0.tag;
    edges.push(e);
  }
  // סוג הצומת ורמזורים
  const deg = new Array(nodes.length).fill(0), clsAt = nodes.map(() => new Set());
  for (const e of edges) { for (const k of [e.a, e.b]) { deg[k]++; clsAt[k].add(e.cls); } if (e.a === e.b) deg[e.a]--; }
  for (const n of nodes) {
    if (deg[n.id] === 1) n.kind = 'end';
    if (n.kind === 'junction' && deg[n.id] >= 3) {
      n.signal = junctionSignal(deg[n.id], clsAt[n.id], districtAt(n.x, n.z).style === 'downtown', edges.some(e => e.tag === 'racetrack' && (e.a === n.id || e.b === n.id)));
    }
    delete n._g;
  }
  return { nodes, edges, areas: AREAS, graph: g, roads };
}

// רמזור בצומת רגיל בדרגה ≥ 3 (cl = סוגי הכבישים בצומת). משותף לבנייה ולתיקונים שאחריה (fixups.mjs)
export function junctionSignal(deg, cl, downtown, racetrack) {
  if (cl.has('lane') && !cl.has('avenue') && !cl.has('highway')) return false;
  const big = cl.has('highway') || cl.has('avenue');
  return (big && (cl.size > 1 || deg >= 4) && !(cl.size === 1 && cl.has('avenue') && racetrack)) || (downtown && deg >= 4);
}
