// בניינים וכבישים (city) — המערכת המלאה. החוזה: PLAN.md סעיף 12.4.
// הכול נבנה בקוד מ-world.json: כבישים וצמתים (roads.js), גשרים ומסילה (bridges.js), בניינים (buildings.js),
// בנייני ציון (landmarks.js), שטחים בנויים (areas.js), תפאורה ושלטים (props.js, brands.js).
// הגאומטריה ממוזגת לאריחים של 500×500 מ' — חומר אחד לבניינים, אחד לכבישים, אחד לסימונים (מעט קריאות ציור).
// שכבת הפרטים (מרפסות, דודי שמש, סוככים) נבנית רק לאריחים קרובים למצלמה ונעלמת ברחוקים.
import * as THREE from 'three';
import createGraph from 'ngraph.graph';
import { aStar } from 'ngraph.path';
import { MeshBVH } from 'three-mesh-bvh';
import { Geo } from './geo.js';
import { makeMaterials, U, skyAt, nightAt, litAt } from './materials.js';
import { prepareRoads, buildRoads } from './roads.js';
import { makeDeckFn, buildBridges, buildRail } from './bridges.js';
import { buildBuildings } from './buildings.js';
import { buildLandmarks } from './landmarks.js';
import { buildAreas, buildBlocks } from './areas.js';
import { buildProps } from './props.js';
import * as brands from './brands.js';
import createFallback from './fallback.js';

const TILE = 500;
const CELL = 50;
const DETAIL = { high: 540, medium: 400, low: 260 };
// סבב 4: עד איזה מרחק החלונות מקבלים חדר בעומק (interior mapping); ב-low — רק קרוב
const INT_DIST = { high: 420, medium: 280, low: 110 };

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) inside = !inside;
  }
  return inside;
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const L = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L));
  const x = ax + dx * t, z = az + dz * t;
  return { d: Math.hypot(px - x, pz - z), x, z, t, heading: Math.atan2(dx, -dz) };
}

export default function create() {
  let ctx = null;
  let world = null;
  let fb = null; // בלי world.json — גרסת הגיבוי עושה את העבודה
  const root = new THREE.Group();
  root.name = 'city';
  const tiles = new Map();
  const boxes = [];
  const buildingIds = new Set();
  const boxGrid = new Map();
  const segGrid = new Map();
  const bridgeGrid = new Map();
  const railGrid = new Map(); // מעקות הגשרים בלבד (collidersNear(x, z, r, 'rail') — בדיקה זולה לכל רכב)
  const nodeR = new Map();
  const nodeGrid = new Map();
  let graph = { nodes: [], edges: [], classes: {} };
  let net = null;
  let props = null;
  let mats = null;
  let bvh = null, bvhIds = null;
  let lm = null;
  let ng = null, finder = null, edgeByPair = null;
  let detailDist = DETAIL.high;
  let stats = { initMs: 0, tris: 0, layer: {} };
  let tick = 0;
  let districts = [];
  const signs = [];
  const colTris = { pos: [], ids: [] };
  const reAdd = (e) => { if (e && e.id === 'render') ctx.api('render').add(root); };

  const H = (x, z) => {
    const h = ctx.api('world').heightAt(x, z);
    return Number.isFinite(h) ? h : 0;
  };
  const districtAt = (x, z) => {
    for (const d of districts) {
      if (x < d.minX || x > d.maxX || z < d.minZ || z > d.maxZ) continue;
      if (pointInPoly(x, z, d.poly)) return d.id;
    }
    return 'rural';
  };
  const tileKey = (x, z) => {
    const i = Math.max(-2, Math.min(9, Math.floor(x / TILE))), j = Math.max(-2, Math.min(9, Math.floor(z / TILE)));
    return i * 100 + j;
  };
  const tileOf = (x, z) => {
    const k = tileKey(x, z);
    let t = tiles.get(k);
    if (!t) {
      t = { key: k, cx: 0, cz: 0, walls: null, ground: null, marks: null, base: null, jobs: [], meshes: [], detail: null, dState: 0 };
      t.cx = (Math.floor(x / TILE) + 0.5) * TILE; t.cz = (Math.floor(z / TILE) + 0.5) * TILE;
      tiles.set(k, t);
    }
    return t;
  };
  const geo = (x, z, layer) => {
    const t = tileOf(x, z);
    if (!t[layer]) t[layer] = new Geo();
    return t[layer];
  };

  function indexBox(b, grid = boxGrid) {
    const x0 = Math.floor(b.minX / CELL), x1 = Math.floor(b.maxX / CELL);
    const z0 = Math.floor(b.minZ / CELL), z1 = Math.floor(b.maxZ / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = i * 1000 + j;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(b);
    }
  }
  // התנגשות: קופסה לאינדקס + מנסרה ל-BVH
  // קופסאות מדויקות: בניין מסובב מתפרק לרצועות שכולן בתוך המצולע — כך אין קופסה שבולטת לכביש
  function tightBoxes(box, ring) {
    const W = box.maxX - box.minX, D = box.maxZ - box.minZ;
    let area = 0;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; area += a[0] * b[1] - b[0] * a[1]; }
    area = Math.abs(area) / 2;
    if (area >= W * D * 0.93 || W * D > 40000) return [box];
    const cell = Math.max(1.5, Math.min(3, Math.sqrt(area) / 8));
    const nx = Math.ceil(W / cell), nz = Math.ceil(D / cell);
    const out = [];
    for (let j = 0; j < nz; j++) {
      const z0 = box.minZ + j * cell, z1 = Math.min(box.maxZ, z0 + cell);
      let run = -1;
      for (let i = 0; i <= nx; i++) {
        const x0 = box.minX + i * cell, x1 = Math.min(box.maxX, x0 + cell);
        // התא בפנים אם כל ארבע פינותיו בפנים
        const inside = i < nx && pointInPoly(x0 + 0.01, z0 + 0.01, ring) && pointInPoly(x1 - 0.01, z0 + 0.01, ring) && pointInPoly(x0 + 0.01, z1 - 0.01, ring) && pointInPoly(x1 - 0.01, z1 - 0.01, ring);
        if (inside && run < 0) run = i;
        if (!inside && run >= 0) {
          out.push({ minX: box.minX + run * cell, maxX: Math.min(box.maxX, box.minX + i * cell), minZ: z0, maxZ: z1, h: box.h, id: box.id, y0: box.y0, y1: box.y1 });
          run = -1;
        }
      }
    }
    return out.length ? out : [];
  }
  function addCollider(box, ring) {
    if (typeof box.id === 'number') buildingIds.add(box.id);
    const list = ring && ring.length >= 3 ? tightBoxes(box, ring) : [box];
    for (const b of list) { boxes.push(b); indexBox(b); if (b.rail) indexBox(b, railGrid); }
    if (!ring) return;
    const id = box.id;
    const y0 = box.y0 != null ? box.y0 : 0, y1 = box.y1 != null ? box.y1 : y0 + box.h;
    const P = colTris.pos, I = colTris.ids;
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n];
      P.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]);
      for (let k = 0; k < 6; k++) I.push(id);
    }
    for (let i = 1; i + 1 < n; i++) {
      P.push(ring[0][0], y1, ring[0][1], ring[i][0], y1, ring[i][1], ring[i + 1][0], y1, ring[i + 1][1]);
      I.push(id, id, id);
    }
  }
  function addColliderTris(tris, id) {
    for (let i = 0; i < tris.length; i += 3) { colTris.pos.push(tris[i], tris[i + 1], tris[i + 2]); colTris.ids.push(id); }
  }

  function indexRoads() {
    const E = net.E;
    E.forEach((q, ei) => {
      const p = q.pts;
      for (let i = 0; i + 1 < p.length; i++) {
        const seg = { ei, ax: p[i][0], az: p[i][1], bx: p[i + 1][0], bz: p[i + 1][1], hw: q.hw };
        const x0 = Math.floor(Math.min(seg.ax, seg.bx) / CELL), x1 = Math.floor(Math.max(seg.ax, seg.bx) / CELL);
        const z0 = Math.floor(Math.min(seg.az, seg.bz) / CELL), z1 = Math.floor(Math.max(seg.az, seg.bz) / CELL);
        for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) {
          const k = a * 1000 + b;
          if (!segGrid.has(k)) segGrid.set(k, []);
          segGrid.get(k).push(seg);
        }
      }
      if (q.e.bridge && q.samples) {
        const S = q.samples;
        for (let i = 0; i + 1 < S.length; i++) {
          const seg = { ei, ax: S[i].x, az: S[i].z, bx: S[i + 1].x, bz: S[i + 1].z, ya: S[i].deck, yb: S[i + 1].deck, w: q.hw + q.sw + 0.6, ext: !!(S[i].ext || S[i + 1].ext) };
          const x0 = Math.floor((Math.min(seg.ax, seg.bx) - 20) / CELL), x1 = Math.floor((Math.max(seg.ax, seg.bx) + 20) / CELL);
          const z0 = Math.floor((Math.min(seg.az, seg.bz) - 20) / CELL), z1 = Math.floor((Math.max(seg.az, seg.bz) + 20) / CELL);
          for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) {
            const k = a * 1000 + b;
            if (!bridgeGrid.has(k)) bridgeGrid.set(k, []);
            bridgeGrid.get(k).push(seg);
          }
        }
      }
    });
    for (const j of net.J) {
      let r = 0;
      for (const it of j.list) r = Math.max(r, (it.trim || 0) - (it.margin || 0) * 0.3);
      if (j.type === 'round') r = j.R + 1;
      if (r > 0) {
        nodeR.set(j.ni, r);
        const k = Math.floor(j.n.x / CELL) * 1000 + Math.floor(j.n.z / CELL);
        if (!nodeGrid.has(k)) nodeGrid.set(k, []);
        nodeGrid.get(k).push(j.n);
      }
    }
  }
  function buildGraph() {
    ng = createGraph();
    edgeByPair = new Map();
    for (const n of graph.nodes) ng.addNode(n.id, { x: n.x, z: n.z });
    net.E.forEach((q, ei) => {
      const a = q.e.a, b = q.e.b;
      if (a === b) return;
      const key = a < b ? a + ':' + b : b + ':' + a;
      const prev = edgeByPair.get(key);
      if (prev == null || net.E[prev].L > q.L) edgeByPair.set(key, ei);
      if (!ng.hasLink(a, b) && !ng.hasLink(b, a)) ng.addLink(a, b, { ei });
    });
    finder = aStar(ng, {
      oriented: false,
      distance(from, to) {
        const k = from.id < to.id ? from.id + ':' + to.id : to.id + ':' + from.id;
        const ei = edgeByPair.get(k);
        return ei != null ? net.E[ei].L : Math.hypot(from.data.x - to.data.x, from.data.z - to.data.z);
      },
      heuristic(from, to) { return Math.hypot(from.data.x - to.data.x, from.data.z - to.data.z); },
    });
  }

  // ---------- api ----------
  function nearestSeg(x, z, maxDist) {
    let best = null;
    const r = Math.min(maxDist, 400);
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    // סריקה בטבעות מתרחבות — עוצרים כשהתא הבא רחוק מהטוב ביותר
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    const maxRing = Math.max(ci - x0, x1 - ci, cj - z0, z1 - cj);
    for (let ring = 0; ring <= maxRing; ring++) {
      if (best && best.d < (ring - 1) * CELL) break;
      for (let a = ci - ring; a <= ci + ring; a++) for (let b = cj - ring; b <= cj + ring; b++) {
        if (Math.max(Math.abs(a - ci), Math.abs(b - cj)) !== ring) continue;
        const l = segGrid.get(a * 1000 + b);
        if (!l) continue;
        for (const s of l) {
          const r2 = segDist(x, z, s.ax, s.az, s.bx, s.bz);
          if (r2.d <= maxDist && (!best || r2.d < best.d)) best = { ...r2, seg: s };
        }
      }
    }
    return best;
  }
  const api = {
    roadGraph: () => (fb ? fb.api.roadGraph() : graph),
    nearestRoad(x, z, maxDist = 200) {
      if (fb) return fb.api.nearestRoad(x, z, maxDist);
      const b = nearestSeg(x, z, maxDist);
      if (!b) return null;
      const e = net.E[b.seg.ei].e;
      return { edgeId: e.id, x: Math.round(b.x * 100) / 100, z: Math.round(b.z * 100) / 100, dist: Math.round(b.d * 100) / 100, heading: b.heading < 0 ? b.heading + Math.PI * 2 : b.heading };
    },
    onRoad(x, z) {
      if (fb) return fb.api.onRoad(x, z);
      const b = nearestSeg(x, z, 30);
      if (b && b.d <= b.seg.hw + 0.3) return true;
      // בתוך צומת
      const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
      for (let a = ci - 1; a <= ci + 1; a++) for (let c = cj - 1; c <= cj + 1; c++) {
        const l = nodeGrid.get(a * 1000 + c);
        if (l) for (const n of l) { const r = nodeR.get(n.id); if (r && Math.hypot(n.x - x, n.z - z) <= r) return true; }
      }
      return false;
    },
    route(from, to) {
      if (fb || !finder || !from || !to) return [[from.x, from.z], [to.x, to.z]];
      const nearNode = (p) => {
        const b = nearestSeg(p.x, p.z, 400);
        if (!b) return null;
        const e = net.E[b.seg.ei].e;
        const A = graph.nodes[e.a], B = graph.nodes[e.b];
        return Math.hypot(A.x - p.x, A.z - p.z) <= Math.hypot(B.x - p.x, B.z - p.z) ? A.id : B.id;
      };
      const a = nearNode(from), b = nearNode(to);
      if (a == null || b == null) return [[from.x, from.z], [to.x, to.z]];
      let path;
      try { path = finder.find(a, b); } catch (e) { path = []; }
      if (!path || !path.length) return [[from.x, from.z], [to.x, to.z]];
      const ids = path.map((n) => n.id).reverse(); // ngraph מחזיר מהסוף להתחלה
      if (ids[0] !== a) ids.reverse();
      const out = [[from.x, from.z]];
      const push = (p) => { const l = out[out.length - 1]; if (Math.abs(l[0] - p[0]) + Math.abs(l[1] - p[1]) > 0.05) out.push([p[0], p[1]]); };
      if (ids.length === 1) push([graph.nodes[ids[0]].x, graph.nodes[ids[0]].z]);
      for (let i = 0; i + 1 < ids.length; i++) {
        const u = ids[i], v = ids[i + 1];
        const ei = edgeByPair.get(u < v ? u + ':' + v : v + ':' + u);
        if (ei == null) { push([graph.nodes[v].x, graph.nodes[v].z]); continue; }
        const q = net.E[ei];
        const pts = q.e.a === u ? q.pts : q.pts.slice().reverse();
        for (const p of pts) push(p);
      }
      push([to.x, to.z]);
      return out;
    },
    routeLength(path) {
      let L = 0;
      for (let i = 1; i < (path || []).length; i++) L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      return L;
    },
    // only === 'rail' — רק מעקות הגשרים (רשת נפרדת וקטנה)
    collidersNear(x, z, r = 10, only) {
      if (fb) return only === 'rail' ? [] : fb.api.collidersNear(x, z, r);
      const grid = only === 'rail' ? railGrid : boxGrid;
      const out = [];
      const seen = new Set();
      const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
      const z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
        const l = grid.get(i * 1000 + j);
        if (!l) continue;
        for (const b of l) {
          if (seen.has(b)) continue;
          seen.add(b);
          if (b.maxX < x - r || b.minX > x + r || b.maxZ < z - r || b.minZ > z + r) continue;
          out.push(b);
        }
      }
      return out;
    },
    raycast(origin, dir, far = 1000) {
      if (fb || !bvh || !origin || !dir) return null;
      _ray.origin.set(origin.x, origin.y, origin.z);
      _ray.direction.set(dir.x, dir.y, dir.z);
      if (_ray.direction.lengthSq() < 1e-12) return null;
      _ray.direction.normalize();
      const hit = bvh.raycastFirst(_ray, THREE.DoubleSide, 0, far);
      if (!hit) return null;
      const n = hit.face ? hit.face.normal : { x: 0, y: 1, z: 0 };
      const vi = bvhIndex[hit.faceIndex * 3];
      return { point: { x: hit.point.x, y: hit.point.y, z: hit.point.z }, normal: { x: n.x, y: n.y, z: n.z }, id: bvhIds[vi], distance: hit.distance };
    },
    heightOnRoad(x, z) {
      if (fb) return null;
      const l = bridgeGrid.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL));
      if (!l) return null;
      let best = null;
      for (const s of l) {
        const r = segDist(x, z, s.ax, s.az, s.bx, s.bz);
        if (r.d <= s.w && (!best || r.d < best.d)) best = { d: r.d, y: s.ya + (s.yb - s.ya) * r.t, ext: s.ext };
      }
      // קטעי "המשך" אחרי קצה הגשר (מטר מתחת לקרקע) — רק כדי שקצה הסיפון לא יתפשט כמישור; לצרכנים: אין כביש מוגבה כאן
      return best && !best.ext ? Math.round(best.y * 1000) / 1000 : null;
    },
    signals: () => (fb ? fb.api.signals() : (graph.nodes || []).filter((n) => n.signal).map((n) => ({ nodeId: n.id, x: n.x, z: n.z }))),
    signalState(nodeId) {
      const s = ctx && ctx.api('traffic').signal(nodeId);
      return s === 'red' || s === 'yellow' || s === 'green' ? s : 'green';
    },
    buildingCount: () => (fb ? fb.api.buildingCount() : buildingIds.size),
    breakProp: (id, by) => (props ? props.breakProp(id, by) : false),
  };
  const _ray = new THREE.Ray();
  let bvhIndex = null;

  function buildBVH() {
    const P = colTris.pos;
    if (!P.length) return;
    const pos = new Float32Array(P);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const nV = P.length / 3;
    const idx = nV > 65535 ? new Uint32Array(nV) : new Uint16Array(nV);
    for (let i = 0; i < nV; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    bvhIds = colTris.ids.slice();
    bvh = new MeshBVH(g, { maxLeafSize: 8 });
    bvhIndex = g.index.array;
    colTris.pos = []; colTris.ids = [];
  }

  function finishTiles() {
    let tris = 0;
    for (const t of tiles.values()) {
      for (const layer of ['walls', 'ground', 'marks', 'base']) {
        const g = t[layer];
        if (!g || !g.count) continue;
        const bg = g.build();
        tris += g.count / 3;
        stats.layer[layer] = (stats.layer[layer] || 0) + Math.round(g.count / 3);
        const m = new THREE.Mesh(bg, layer === 'walls' ? mats.facade : layer === 'ground' ? mats.ground : layer === 'base' ? mats.base : mats.marks);
        m.name = `city-${layer}-${t.key}`;
        m.matrixAutoUpdate = false;
        m.castShadow = layer === 'walls';
        m.receiveShadow = true;
        // render מדליק צל לכל רשת — למשטחים שטוחים: רק קבלת צל (בלי הטלה)
        if (layer !== 'walls') m.userData.tcShadowSet = true;
        if (layer === 'marks') m.renderOrder = 1;
        root.add(m);
        t.meshes.push(m);
        t[layer] = null;
      }
    }
    stats.tris = Math.round(tris);
  }

  // שכבת הפרטים: נבנית לאריחים קרובים (בבדיקה — הכול בבת אחת), מוסתרת ברחוקים
  function updateDetail(cam, budgetMs) {
    const t0 = performance.now();
    for (const t of tiles.values()) {
      if (!t.jobs.length && !t.detail) continue;
      const d = Math.max(Math.abs(cam.x - t.cx), Math.abs(cam.z - t.cz)) - TILE / 2;
      const want = d < detailDist;
      if (want && !t.detail && t.jobs.length) {
        if (performance.now() - t0 > budgetMs) continue;
        const g = new Geo();
        for (const fn of t.jobs) { try { fn(g); } catch (e) { /* פרט פגום */ } }
        if (g.count) {
          const m = new THREE.Mesh(g.build(), mats.facade);
          m.name = 'city-detail-' + t.key;
          m.matrixAutoUpdate = false;
          m.castShadow = false; m.receiveShadow = true;
          m.userData.tcShadowSet = true; // פרטים קטנים: בלי הטלת צל (חיסכון)
          root.add(m);
          t.detail = m;
        } else t.detail = { visible: false, dummy: true };
        t.dState = 1;
      }
      if (t.detail && !t.detail.dummy) {
        t.detail.visible = d < detailDist * 1.15;
        // שחרור (סבב 3): אריח שהתרחקנו ממנו הרבה — הגיאומטריה יוצאת מזיכרון ה-GPU ותיבנה מחדש כשנחזור
        // (הפרטים דטרמיניסטיים — אותה תוצאה). בלי זה, בנסיעה ארוכה כל העיר נבנית בפירוט מלא ונשארת.
        if (d > detailDist * 1.6 + TILE) {
          root.remove(t.detail);
          t.detail.geometry.dispose();
          t.detail = null;
          stats.detailFreed = (stats.detailFreed || 0) + 1;
        }
      }
    }
  }

  // סבב 3: גם רדיוס התפאורה הקרובה (עמודי תאורה, רמזורים, ספסלים) — ב-low חצי
  const NEAR_K = { high: 1, medium: 0.8, low: 0.5 };
  // שלוליות האור של הפנסים (lamps.js): [פנסים לכל היותר בתא, מרחק דעיכה מהמצלמה (0 = בלי)]
  const LAMP_Q = { high: [6, 0], medium: [6, 700], low: [4, 300] };
  function setQuality(q) {
    detailDist = DETAIL[q] || DETAIL.high;
    U.uIntDist.value = INT_DIST[q] || INT_DIST.high;
    if (props && props.setNearK) props.setNearK(NEAR_K[q] || 1);
    const lq = LAMP_Q[q] || LAMP_Q.high;
    if (props && props.setLampQuality) props.setLampQuality(lq[0], lq[1]);
  }

  return {
    id: 'city',
    needs: ['world'],
    async init(c) {
      ctx = c;
      const t0 = performance.now();
      world = ctx.api('world').data();
      const ok = world && world.roads && Array.isArray(world.roads.edges) && world.roads.edges.length && Array.isArray(world.roads.nodes);
      if (!ok) {
        // בלי עולם — הגיבוי (רשת קבועה)
        fb = createFallback();
        await fb.init(c);
        return;
      }
      graph = world.roads;
      districts = (world.districts || []).map((d) => {
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const p of d.poly || []) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
        return { id: d.id, poly: d.poly || [], minX, maxX, minZ, maxZ };
      });
      mats = makeMaterials();
      const deckY = makeDeckFn(world, H);
      const T = [performance.now()];
      const mark = () => T.push(performance.now());
      net = prepareRoads(world, { H, district: districtAt, deckY });
      mark();
      indexRoads();
      const roadDist = (x, z) => { const b = nearestSeg(x, z, 60); return b ? { dist: Math.max(0, b.d - b.seg.hw), x: b.x, z: b.z } : null; };
      const env = {
        H, geo, district: districtAt, roadDist,
        detail: (x, z, fn) => tileOf(x, z).jobs.push(fn),
        addCollider, addColliderTris,
        addSign: (s) => { s.brand = brands.brandForBuilding({ ...s, id: s.bid, brand: s.brand }); signs.push(s); },
        emit: (type, p) => ctx.emit(type, p),
        signs,
        brandForBillboard: brands.brandForBillboard,
        makeBillboardAtlas: brands.makeBillboardAtlas,
        makeSignAtlas: brands.makeSignAtlas,
        textTexture: brands.textTexture,
        brands,
        vehiclePos: (vid) => { const v = ctx.api('vehicles').get(vid); return v ? { x: v.x, z: v.z } : null; },
        mats, net,
        poi: (id) => (world.poi || []).find((p) => p.id === id) || null,
        extra: [],
        spots: [],
      };
      const { signalHeads } = buildRoads(net, env);
      mark();
      buildBridges(net, env);
      env.rail = buildRail(world, env);
      mark();
      buildBuildings(world, env);
      mark();
      lm = buildLandmarks(world, env);
      lm = (await import('./airport/index.js')).withAirport(lm, { world, env, ctx }); // שדה התעופה החי (סבב 3)
      lm = (await import('./brands/index.js')).withBrands(lm, { world, env, ctx }); // המותגים: ספורט, שלטים, עטיפות (סבב 4)
      mark();
      buildAreas(world, env);
      buildBlocks(world, env);
      mark();
      props = buildProps(world, net, signalHeads, env, mats);
      mark();
      finishTiles();
      mark();
      buildBVH();
      mark();
      buildGraph();
      mark();
      stats.stages = T.slice(1).map((t, i) => Math.round(t - T[i]));
      root.add(props.group);
      for (const m of env.extra) root.add(m);
      if (lm && lm.group) root.add(lm.group);
      ctx.api('render').add(root);
      const R = ctx.api('render');
      R.registerMaterial(mats.ground, { wet: true, kind: 'road' });
      R.registerMaterial(mats.marks, { wet: true, kind: 'road' });
      R.registerMaterial(mats.base, { wet: true, kind: 'sidewalk' });
      R.registerMaterial(mats.facade, { kind: 'building' });
      ctx.on('core:system-fallback', reAdd);
      // הרמה בפועל — של render (ההגדרה יכולה להיות 'auto'); render:quality מגיע בכל שינוי
      const rq = () => { const q = ctx.api('render').quality(); return DETAIL[q] ? q : ctx.settings.get('quality'); };
      ctx.on('settings:changed', (e) => { if (e && e.key === 'quality') setQuality(rq()); });
      ctx.on('render:quality', (e) => { if (e && e.level) setQuality(e.level); });
      setQuality(rq());
      stats.initMs = Math.round(performance.now() - t0);
      ctx.log(`נבנו ${buildingIds.size} בניינים (${boxes.length} קופסאות), ${net.E.length} קשתות, ${tiles.size} אריחים, ${stats.tris} משולשים ב-${stats.initMs} מ"ש (שלבים: ${stats.stages.join('/')})`);
      ctx.emit('city:ready', { buildings: api.buildingCount(), edges: net.E.length });
      // המותגים: הלוגואים והפוסטרים נטענים ברקע ומעדכנים את האטלסים
      brands.loadFiles(['city_0.js', 'city_1.js', 'city_2.js', 'city_3.js', 'city_4.js', 'city_5.js']).then(() => {
        if (props.signAtlas) props.signAtlas.refresh();
        if (props.bbAtlas) props.bbAtlas.refresh();
        if (lm && lm.onBrands) lm.onBrands();
      }).catch((e) => ctx.warn('המותגים לא נטענו', e && e.message));
      brands.loadCrests(['TRB', 'NML']).then(() => { if (lm && lm.onCrests) lm.onCrests(); }).catch(() => {});
    },
    update(dt) {
      if (fb) return;
      tick++;
      props.step(dt);
      if (lm && lm.step) lm.step(dt);
      if (tick % 2 === 0) {
        const list = ctx.api('vehicles').list();
        if (Array.isArray(list) && list.length) props.hits(list);
      }
    },
    frame() {
      if (fb) return;
      const tod = ctx.clock.tod;
      // עוצמת הלילה: העקומה לפי השעה, מתואמת עם render.isNight() (השמש מתחת לאופק)
      let night = nightAt(tod);
      const isN = ctx.api('render').isNight();
      if (isN === true) night = Math.max(night, 0.6);
      else if (isN === false) night = Math.min(night, 0.4);
      U.uNight.value = night;
      U.uLit.value = litAt(tod);
      skyAt(tod, U.uSkyTop.value, U.uSkyHor.value);
      U.uTime.value = ctx.clock.t;
      const r = ctx.api('render');
      const sd = r.sunDirection();
      if (sd) U.uSun.value.set(sd.x, sd.y, sd.z);
      U.uSunCol.value.set(tod > 16.5 && tod < 19.5 ? 0xffb46b : 0xfff4e5);
      const w = r.wetness();
      U.uWet.value = Number.isFinite(w) ? w : 0;
      const env = r.envMap();
      if (env && mats.facade.envMap !== env) { mats.facade.envMap = env; mats.facade.envMapIntensity = 0.6; mats.facade.needsUpdate = true; U.uFakeEnv.value = 0.45; }
      const cam = r.camera();
      const cp = cam ? cam.position : { x: 2000, z: 2000 };
      updateDetail(cp, ctx.test ? 1e9 : 4);
      props.frame(night, cp, (id, heading) => {
        // traffic תומך במצב לכל זרוע (signal(nodeId, heading)); הגיבוי מחזיר מצב אחד לצומת
        const tr = ctx.api('traffic');
        const st = tr.signal(id, heading);
        const per = ctx.status('traffic') === 'ok';
        props.armMode(per);
        return st === 'red' || st === 'yellow' || st === 'green' ? st : 'green';
      });
      if (lm && lm.frame) lm.frame(night, ctx.clock.t, cp);
    },
    save: () => (props ? { broken: props.save() } : {}),
    load(slice) { if (props && slice && slice.broken) props.restore(slice.broken); },
    snapshot() {
      if (fb) return { ...fb.snapshot(), mode: 'fallback-grid' };
      const c = props.count();
      let det = 0;
      for (const t of tiles.values()) if (t.detail && !t.detail.dummy) det++;
      return { buildings: api.buildingCount(), edges: net.E.length, tiles: tiles.size, detailTiles: det, tris: stats.tris, layers: stats.layer, detailTris: (() => { let n = 0; for (const t of tiles.values()) if (t.detail && t.detail.geometry) n += t.detail.geometry.attributes.position.count / 3; return Math.round(n); })(), initMs: stats.initMs, lamps: c.lamps, signals: c.signals, billboards: c.billboards, signs: c.signs, broken: c.broken, landmarks: lm ? [...lm.done].join(',') : '', night: Math.round(U.uNight.value * 100) / 100 };
    },
    dispose() {
      if (fb) { fb.dispose(); return; }
      ctx && ctx.api('render').remove(root);
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    },
    api,
  };
}
