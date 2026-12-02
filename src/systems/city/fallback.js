// בניינים וכבישים — גרסת הגיבוי: קופסאות במקום בניינים ופסים כהים במקום כבישים.
// עם world.json: קופסה לפי המלבן החוסם של כל בניין, ופס לכל קטע כביש. בלעדיו: רשת קבועה סביב המרכז.
// החוזה המלא: PLAN.md, סעיף 12.4.
import * as THREE from 'three';

const CELL = 50; // גודל תא באינדקס המרחבי של ההתנגשויות
const MAX_BUILDINGS = 30000;
const MAX_SEGMENTS = 40000;

export default function createCityFallback() {
  let ctx = null;
  const root = new THREE.Group();
  root.name = 'city-fallback';
  const boxes = []; // {minX,maxX,minZ,maxZ,h,id}
  const grid = new Map();
  let graph = { nodes: [], edges: [] };
  const reAdd = (e) => { if (e.id === 'render') ctx.api('render').add(root); };

  function indexBox(b) {
    const x0 = Math.floor(b.minX / CELL), x1 = Math.floor(b.maxX / CELL);
    const z0 = Math.floor(b.minZ / CELL), z1 = Math.floor(b.maxZ / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = i * 100000 + j;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(b);
    }
  }

  // רשת גיבוי: כבישים כל 120 מ' סביב המרכז, ובלוקים עם קופסאות
  function makeDefaultCity(rng) {
    const lo = 1100, hi = 2900, step = 120, road = 14;
    const nodes = [];
    const edges = [];
    const nid = (i, j) => `g${i}_${j}`;
    const n = Math.round((hi - lo) / step);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      nodes.push({ id: nid(i, j), x: lo + i * step, z: lo + j * step, kind: 'junction', signal: false });
      if (i < n) edges.push({ id: `e${i}_${j}h`, a: nid(i, j), b: nid(i + 1, j), cls: 'street', pts: [[lo + i * step, lo + j * step], [lo + (i + 1) * step, lo + j * step]], lanesF: 1, lanesB: 1 });
      if (j < n) edges.push({ id: `e${i}_${j}v`, a: nid(i, j), b: nid(i, j + 1), cls: 'street', pts: [[lo + i * step, lo + j * step], [lo + i * step, lo + (j + 1) * step]], lanesF: 1, lanesB: 1 });
    }
    graph = { nodes, edges, classes: { street: { width: road, lanes: 2, speed: 50 } } };
    const out = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const bx = lo + i * step + road, bz = lo + j * step + road, bs = step - road * 2;
      const center = Math.hypot(bx - 2000, bz - 2000);
      const tall = center < 400 ? 60 : center < 800 ? 25 : 10;
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        if (rng.chance(0.15)) continue;
        const w = bs / 2 - 6;
        const x = bx + a * (bs / 2) + 3, z = bz + b * (bs / 2) + 3;
        out.push({ id: `fb${i}_${j}_${a}${b}`, minX: x, maxX: x + w, minZ: z, maxZ: z + w, h: rng.range(0.4, 1.2) * tall + 6 });
      }
    }
    return out;
  }

  function fromWorld(world) {
    const out = [];
    for (const b of world.buildings || []) {
      if (!b.poly || b.poly.length < 3) continue;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const [x, z] of b.poly) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      out.push({ id: b.id, minX, maxX, minZ, maxZ, h: b.h || 8 });
      if (out.length >= MAX_BUILDINGS) break;
    }
    return out;
  }

  function buildMeshes() {
    const m4 = new THREE.Matrix4();
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0xd8d2c4 });
    const inst = new THREE.InstancedMesh(geo, mat, Math.max(1, boxes.length));
    boxes.forEach((b, i) => {
      m4.makeScale(b.maxX - b.minX, b.h, b.maxZ - b.minZ).setPosition((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
      inst.setMatrixAt(i, m4);
    });
    inst.count = boxes.length;
    root.add(inst);

    const segs = [];
    const classes = graph.classes || {};
    for (const e of graph.edges) {
      const w = (classes[e.cls] && classes[e.cls].width) || 10;
      const p = e.pts || [];
      for (let i = 0; i + 1 < p.length && segs.length < MAX_SEGMENTS; i++) segs.push([p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], w]);
    }
    const rgeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const rmat = new THREE.MeshLambertMaterial({ color: 0x3a3d42 });
    const roads = new THREE.InstancedMesh(rgeo, rmat, Math.max(1, segs.length));
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const s = new THREE.Vector3();
    const pos = new THREE.Vector3();
    segs.forEach(([ax, az, bx, bz, w], i) => {
      const len = Math.hypot(bx - ax, bz - az);
      q.setFromAxisAngle(up, Math.atan2(bx - ax, bz - az));
      m4.compose(pos.set((ax + bx) / 2, 0.08, (az + bz) / 2), q, s.set(w, 1, len + w * 0.5));
      roads.setMatrixAt(i, m4);
    });
    roads.count = segs.length;
    root.add(roads);
  }

  function segDist(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const L = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L));
    const x = ax + dx * t, z = az + dz * t;
    return { d: Math.hypot(px - x, pz - z), x, z, heading: Math.atan2(dx, -dz) };
  }

  const api = {
    roadGraph: () => graph,
    nearestRoad(x, z, maxDist = 200) {
      let best = null;
      for (const e of graph.edges) {
        const p = e.pts || [];
        for (let i = 0; i + 1 < p.length; i++) {
          const r = segDist(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]);
          if (r.d <= maxDist && (!best || r.d < best.dist)) best = { edgeId: e.id, x: r.x, z: r.z, dist: r.d, heading: r.heading };
        }
      }
      return best;
    },
    route: (from, to) => [[from.x, from.z], [to.x, to.z]], // הגיבוי: קו ישר
    collidersNear(x, z, r = 10) {
      const out = [];
      const seen = new Set();
      const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
      const z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
        const l = grid.get(i * 100000 + j);
        if (l) for (const b of l) if (!seen.has(b)) { seen.add(b); out.push(b); }
      }
      return out;
    },
    buildingCount: () => boxes.length,
    onRoad(x, z) {
      const r = api.nearestRoad(x, z, 20);
      if (!r) return false;
      const e = graph.edges.find((g) => g.id === r.edgeId);
      const w = (graph.classes && e && graph.classes[e.cls] && graph.classes[e.cls].width) || 10;
      return r.dist <= w / 2;
    },
    routeLength(path) {
      let L = 0;
      for (let i = 1; i < (path || []).length; i++) L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      return L;
    },
    raycast: () => null, // הגיבוי: בלי BVH
    heightOnRoad: () => null,
    signals: () => (graph.nodes || []).filter((n) => n.signal).map((n) => ({ nodeId: n.id, x: n.x, z: n.z })),
    breakProp: () => false,
    signalState: () => 'green',
    // מתגי "זול" של השיידרים (index.js) — בגיבוי אין שיידרים כאלה
    setCheap: () => ({ noise: false, env: false, interior: false, lamps: false }),
    cheap: () => ({ noise: false, env: false, interior: false, lamps: false }),
    setPrepass: () => false,
    prepass: () => ({ mode: 'off', active: false }),
    rockslide: () => null,
  };

  return {
    id: 'city',
    needs: ['world'],
    async init(c) {
      ctx = c;
      const world = ctx.api('world').data();
      const hasRoads = !!(world && world.roads && Array.isArray(world.roads.edges) && world.roads.edges.length);
      const hasBuildings = !!(world && Array.isArray(world.buildings) && world.buildings.length);
      // עם world.json — רק מה שבו (גם אם עוד אין בו בניינים). בלעדיו — הרשת הקבועה (כבישים ובניינים)
      let list;
      if (hasRoads || hasBuildings) {
        if (hasRoads) graph = world.roads;
        list = hasBuildings ? fromWorld(world) : [];
      } else list = makeDefaultCity(ctx.rng('layout'));
      for (const b of list) {
        boxes.push(b);
        indexBox(b);
      }
      buildMeshes();
      ctx.api('render').add(root);
      ctx.on('core:system-fallback', reAdd);
    },
    update() {},
    save: () => ({}),
    load() {},
    snapshot: () => ({ buildings: boxes.length, edges: graph.edges.length }),
    dispose() {
      ctx && ctx.api('render').remove(root);
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    },
    api,
  };
}
