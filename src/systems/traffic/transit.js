// תנועה — תחבורה ותפאורה בתנועה:
// · 3 קווי האוטובוס (world.bus): כל אוטובוס "וירטואלי" לאורך הלולאה כל הזמן; ליד השחקן הוא הופך לרכב אמיתי (vehicles.spawn 'bus')
//   שנוהג בגרף הנתיבים לפי המסלול, עוצר בתחנות (transit:arrived), ואפשר לעלות עליו (traffic.boardBus).
// · הרכבת (world.rail): בגרסה 2 — train.js (פרופיל גובה, שתי רכבות בשני הכיוונים, דלתות ונוסעים); בגרסה 1 — כאן.
// · מטוסים (world.paths.planes): נחיתה ← הסעה לשער ← חנייה ← הסעה ← המראה, ומטוס קטן בסיבוב מעל העיר; העטיפות — מהקטלוג של quarry/liveries.
// · אוניות (world.paths.ships) והמעבורת (world.paths.ferry) — מסלולים קבועים, נדנוד קל.
import * as THREE from 'three';
import { createGB, chaikin, makePath, samplePath } from './geo.js';
import { project } from './lanes.js';
import { buildPlane, planeGeometry } from './planes_q.js';
import { AIRLINES } from './liveries_q.js';
import { createTrains } from './train.js';
import { buildShipQ, createShipAtlas, CARGO_BRANDS, buildMarinaQ, marinaMat } from './ships_q.js';
import { createWakes } from './wakes.js';
import { PORT } from '../../shared/portstate.js';
import { isWater, heightAt } from '../../shared/terrain.js';
import { HARBOR, TB, harborShipPaths, unberthTurn } from '../../shared/bigbridges.js';
import { addMooring, addPier, moorPart } from '../../shared/moorings.js'; // r6-moored

const RAIL_DECK = 9;
const PIER_FISH = [[854, 1093.9], [862, 1138.9], [876, 1183.9]]; // marina_2–4 ב-data/fishing/spots.json
const STEP_S = 1 / 60; // צעד הסימולציה (לאינטרפולציה בציור)

const r1 = (x) => Math.round(x * 10) / 10;
export function* createTransitSteps(E) { // מחולל: yield בין השלבים הכבדים של ההקמה (shared/slice.js)
  const { ctx, cfg, net, world, root, drv, field, co } = E; // field — שדה התעופה החי יחליף את המטוסים של השדה
  const W = () => ctx.api('world');
  const group = new THREE.Group();
  group.name = 'transit';
  root.add(group);
  const tmp = { x: 0, y: 0, z: 0, h: 0, pitch: 0, i: 0, t: 0 };
  const pr = { s: 0, d: 0, i: 0, dist: 0 };
  const lines = [];
  const vbus = [];
  let train = null;
  let trains2 = null; // (r3-rail) גרסה 2 של המסילה — train.js
  const planes = [];
  const ships = [];
  const mats = [];
  let night = -1;
  let frameN = 0;

  // ---------- אוטובוסים ----------
  function buildLines() {
    const loops = (world && world.bus && world.bus.loops) || [];
    const edges = (world && world.roads && world.roads.edges) || [];
    loops.forEach((lp, li) => {
      const groups = [], segs = [];
      let acc = 0;
      const pts = [];
      for (let i = 0; i < lp.edges.length; i++) {
        const e = edges[lp.edges[i]];
        if (!e) continue;
        const d = (lp.dirs && lp.dirs[i]) || 1;
        const g = lp.edges[i] * 2 + (d < 0 ? 1 : 0);
        groups.push(g);
        const q = net.E[lp.edges[i]];
        const p = d > 0 ? e.pts : e.pts.slice().reverse();
        const startTrim = d > 0 ? q.trimA : q.trimB;
        segs.push({ g, s0: acc, L: q.L, trim0: startTrim, trim1: d > 0 ? q.trimB : q.trimA });
        for (let k = pts.length ? 1 : 0; k < p.length; k++) pts.push([p[k][0], 0, p[k][1]]);
        acc += q.L;
      }
      const path = makePath(pts, false);
      // התחנות: על הנתיב הימני של הקשת שבה הן נמצאות
      const stops = [];
      for (const st of lp.stops || []) {
        let best = null;
        for (let k = 0; k < segs.length; k++) {
          const ids = net.groups.get(segs[k].g);
          if (!ids || !ids.length) continue;
          const ln = net.lanes[ids[0]];
          project(ln, st.x, st.z, null, pr);
          if (pr.s < 2 || pr.s > ln.L - 2) continue;
          if (!best || pr.dist < best.dist) best = { k, g: segs[k].g, s: pr.s, dist: pr.dist, loopS: segs[k].s0 + segs[k].trim0 + pr.s };
        }
        if (best && best.dist < 25) stops.push({ id: st.id, name: st.name, x: st.x, z: st.z, g: best.g, s: best.s, loopS: best.loopS, k: best.k });
      }
      stops.sort((a, b) => a.loopS - b.loopS);
      const line = { id: lp.id, name: lp.name, idx: li, groups, segs, path, stops, L: path.L, route: { groups } };
      lines.push(line);
      const n = (cfg.bus.perLine && cfg.bus.perLine[li]) || 2;
      for (let k = 0; k < n; k++) vbus.push({ line, s: (line.L * (k + 0.37 * li)) / n % line.L, dwell: 0, agent: null, next: 0, cool: 0, now: false });
    });
    for (const b of vbus) b.next = nextStopIdx(b.line, b.s);
  }
  function nextStopIdx(line, s) {
    for (let i = 0; i < line.stops.length; i++) if (line.stops[i].loopS > s + 1) return i;
    return 0;
  }
  function segAt(line, s) {
    for (let k = line.segs.length - 1; k >= 0; k--) if (s >= line.segs[k].s0) return k;
    return 0;
  }
  function busArrive(b, st, x, z) {
    ctx.emit('transit:arrived', { kind: 'bus', line: b.line.id, stop: st.id, name: st.name, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, vid: b.agent ? b.agent.vid : null });
  }
  // חברת האוטובוסים של טורבו (co_bus): כל שבעת האוטובוסים נוסעים ב-turbo_citybus. אוטובוס שכבר ברחוב חוזר להיות
  // וירטואלי כשלא רואים אותו (אחד בכל פעם), ומופיע שוב בדגם הנכון; מי שעדיין וירטואלי — פשוט יופיע ככה
  const busType = () => (co && co.has.co_bus ? 'turbo_citybus' : cfg.bus.type || 'bus');
  let busSwapT = 0;
  function swapBuses(dt, focus) {
    const all = !!(co && co.fresh());
    if (!all && (busSwapT += dt) < 1) return;
    busSwapT = 0;
    const want = busType();
    for (let i = 0; i < vbus.length; i++) {
      const b = vbus[i], a = b.agent;
      if (!a || a.dead || a.type === want) continue;
      const dx = a.x - focus.x, dz = a.z - focus.z;
      if (!all && (E.visible(a.x, a.z) || dx * dx + dz * dz < 14400)) continue;
      E.dropAgent(a, true); b.agent = null; b.cool = 0; b.now = all;
      if (!all) return;
    }
  }
  function updateBuses(dt, focus) {
    swapBuses(dt, focus);
    for (let bi = 0; bi < vbus.length; bi++) {
      const b = vbus[bi];
      if (b.cool > 0) b.cool -= dt;
      if (b.agent) {
        const a = b.agent;
        if (a.dead || !a.bus) { b.agent = null; continue; }
        if (b.dwell > 0) {
          b.dwell -= dt;
          if (b.dwell <= 0) b.next = (b.next + 1) % Math.max(1, b.line.stops.length);
        }
        // מסונכרן: המקום בלולאה מהרכב
        const k = a.routeK >= 0 ? a.routeK : 0;
        const sg = b.line.segs[k];
        if (sg && a.lane.kind === 'road' && a.lane.group === sg.g) b.s = sg.s0 + sg.trim0 + a.s;
        const adx = a.x - focus.x, adz = a.z - focus.z, d = Math.sqrt(adx * adx + adz * adz);
        if (d > cfg.spawn.despawn - 10 || a.offRoute) { E.dropAgent(a, true); b.agent = null; b.cool = 2; }
        continue;
      }
      // וירטואלי
      if (b.dwell > 0) { b.dwell -= dt; if (b.dwell <= 0) b.next = (b.next + 1) % Math.max(1, b.line.stops.length); }
      else {
        const st = b.line.stops[b.next];
        let ns = b.s + cfg.bus.speed * dt;
        if (st && b.s < st.loopS && ns >= st.loopS) {
          ns = st.loopS;
          b.dwell = cfg.bus.dwell;
          samplePath(b.line.path, ns, tmp);
          busArrive(b, st, tmp.x, tmp.z);
        }
        if (ns >= b.line.L) { ns -= b.line.L; b.next = nextStopIdx(b.line, ns); }
        b.s = ns;
      }
      // הופך לרכב אמיתי כשקרוב ולא רואים
      if (b.cool > 0) continue;
      samplePath(b.line.path, b.s, tmp);
      const tdx = tmp.x - focus.x, tdz = tmp.z - focus.z, d = Math.sqrt(tdx * tdx + tdz * tdz);
      if (d > 380 || (E.visible(tmp.x, tmp.z) && d < 230 && E.now() > 1 && !b.now)) continue;
      b.now = false;
      const k = segAt(b.line, b.s);
      const sg = b.line.segs[k];
      const ids = net.groups.get(sg.g);
      if (!ids) { b.cool = 3; continue; }
      const ln = net.lanes[ids[0]];
      const ls = b.s - sg.s0 - sg.trim0;
      if (ls < 8 || ls > ln.L - 14 || !ln.main) { b.cool = 0.5; continue; }
      // מקום פנוי
      let free = true;
      const lc = ln.cars;
      if (lc) for (let i = 0; i < lc.length; i++) if (Math.abs(lc[i].s - ls) < lc[i].len / 2 + 9) free = false;
      if (!free) { b.cool = 0.5; continue; }
      const a = E.spawnAt(ln, ls, co && co.has.co_bus ? { type: 'turbo_citybus', owner: 'bus', route: b.line.route, bus: b, own: true } : { type: cfg.bus.type || 'bus', owner: 'bus', route: b.line.route, bus: b, color: 0x2aa6b8 });
      if (!a) { b.cool = 5; continue; }
      a.routeK = k;
      a.bus = b;
      b.agent = a;
      drv.rebuildPath(a);
    }
  }
  // האוטובוס האמיתי: עצירה בתחנה הבאה (התאוצה של IDM מול "קיר" בתחנה)
  function busAcc(a, v, v0, p) {
    const b = a.bus;
    if (!b) return 1e9;
    if (b.dwell > 0) return -5;
    const st = b.line.stops[b.next];
    if (!st) return 1e9;
    let base = -a.s, ln = a.lane;
    for (let depth = 0; depth <= Math.min(3, a.path.length); depth++) {
      if (depth > 0) { base += ln.L; ln = a.path[depth - 1]; }
      if (ln.kind === 'road' && ln.group === st.g) {
        const d = base + st.s + 4 - a.len / 2;
        if (d < -6) { b.next = (b.next + 1) % b.line.stops.length; return 1e9; }
        if (d < 1.2 && Math.abs(v) < 0.6) {
          b.dwell = cfg.bus.dwell;
          busArrive(b, st, a.x, a.z);
          return -5;
        }
        if (d > 90) return 1e9;
        // היעד הוא d≈0: ל-IDM יש מרווח מינימלי (s0≈2.8 לאוטובוס), אז מוסיפים אותו — אחרת האוטובוס עומד 2.8 מ' לפני
        // התחנה, לא מגיע ל-d<1.2 ולא מתחיל עצירה, ו"dwell" נחשב לגיטימי לעד (B16 — אוטובוסים תקועים ליד תחנות)
        return E.idm(v, v0, Math.max(0.05, d + p.s0), v, p);
      }
    }
    return 1e9;
  }

  // ---------- הרכבת ----------
  function buildTrain() {
    const rail = world && world.rail;
    if (!rail || !Array.isArray(rail.loop) || rail.loop.length < 3) return;
    // (r3-rail) פרופיל גובה, שתי רכבות, דלתות ונוסעים — train.js
    if (rail.version === 2 && Array.isArray(rail.y)) { trains2 = createTrains({ ctx, cfg, world, group, farReg, stdMat }); return; }
    const H = (x, z) => Math.max(W().heightAt(x, z) || 0, 0.3) + (rail.deckHeight || RAIL_DECK);
    const pts = rail.loop.map(([x, z]) => [x, 0, z]);
    const path = makePath(pts, true);
    const stations = (rail.stations || []).map((st) => {
      let s = 0;
      const i = Math.max(0, Math.min(path.cs.length - 1, st.index ?? 0));
      s = path.cs[i];
      // מדויק יותר: הטלה על הלולאה
      let best = 1e18;
      for (let k = 0; k < path.pts.length - 1; k++) {
        const a = path.pts[k], b = path.pts[k + 1];
        const dx = b[0] - a[0], dz = b[2] - a[2];
        const L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((st.x - a[0]) * dx + (st.z - a[2]) * dz) / L2));
        const d = (st.x - a[0] - dx * t) ** 2 + (st.z - a[2] - dz * t) ** 2;
        if (d < best) { best = d; s = path.cs[k] + t * Math.sqrt(L2); }
      }
      return { id: st.id, name: st.name, x: st.x, z: st.z, s };
    }).sort((a, b) => a.s - b.s);
    const cars = [];
    const n = cfg.train.cars || 3, cl = cfg.train.carLen || 19.5;
    for (let k = 0; k < n; k++) {
      const m = trainCarMesh(cl, k === 0, k === n - 1);
      group.add(m);
      cars.push(m);
      farReg(m);
    }
    train = { path, stations, cars, s: stations.length ? stations[0].s + 40 : 0, v: 0, dwell: 0, next: 0, H, len: cl * n + (n - 1) * 0.8, cl };
    train.next = stations.findIndex((st) => st.s > train.s + 1);
    if (train.next < 0) train.next = 0;
  }
  function updateTrain(dt, focus) {
    if (trains2) { trains2.update(dt, focus); return; }
    const T = train;
    if (!T) return;
    if (T.dwell > 0) { T.dwell -= dt; T.v = 0; return; }
    const st = T.stations[T.next];
    const vmax = cfg.train.speed || 17;
    let dist = 1e9;
    if (st) { dist = st.s - T.s; if (dist < -T.path.L / 2) dist += T.path.L; if (dist < 0) dist += T.path.L; }
    // בלימה רכה לתחנה (חזית הרכבת — האמצע של הרכבת ברציף)
    const vAllow = Math.sqrt(Math.max(0, 2 * 0.9 * Math.max(0, dist - 0.5))) + 0.4;
    const vt = Math.min(vmax, vAllow);
    T.v += Math.max(-1.2 * dt, Math.min(0.7 * dt, vt - T.v));
    T.s += T.v * dt;
    if (T.s >= T.path.L) T.s -= T.path.L;
    if (st && dist < 0.8 && T.v < 1) {
      T.dwell = cfg.train.dwell || 22;
      T.v = 0;
      ctx.emit('transit:arrived', { kind: 'train', line: 'rail', stop: st.id, name: st.name, x: Math.round(st.x * 10) / 10, z: Math.round(st.z * 10) / 10 });
      T.next = (T.next + 1) % T.stations.length;
    }
  }
  const _ta = { x: 0, y: 0, z: 0, h: 0, pitch: 0, i: 0, t: 0 }, _tb = { x: 0, y: 0, z: 0, h: 0, pitch: 0, i: 0, t: 0 };
  // r6-cpu (ממצא של r6-flow): הציור לפי המצב + המהירות × alpha (החלק של הצעד הבא שכבר עבר) — ב-45 fps יש בפריים
  // לסירוגין צעד אחד או שניים, ובלי זה הרכבת, האוניות והמטוסים "קופצים"
  function placeTrain(alpha) {
    if (trains2) { trains2.place(alpha); return; }
    const T = train;
    if (!T) return;
    let sNow = T.s + (T.dwell > 0 ? 0 : T.v * alpha * STEP_S);
    if (sNow >= T.path.L) sNow -= T.path.L;
    const front = sNow + T.len / 2;
    for (let k = 0; k < T.cars.length; k++) {
      const c = T.cars[k];
      const sMid = front - T.cl / 2 - k * (T.cl + 0.8);
      const a = samplePath(T.path, sMid + T.cl * 0.35, _ta);
      const b = samplePath(T.path, sMid - T.cl * 0.35, _tb);
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
      const ya = T.H(a.x, a.z), yb = T.H(b.x, b.z);
      c.position.set(x, (ya + yb) / 2, z);
      c.rotation.set(Math.atan2(ya - yb, T.cl * 0.7), -Math.atan2(a.x - b.x, -(a.z - b.z)), 0, 'YXZ');
      c.visible = true;
    }
  }

  // ---------- מודלים בקוד ----------
  function stdMat(opt) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.55, metalness: 0.15 }, opt || {}));
    mats.push(m);
    return m;
  }
  function glowMat(color) {
    const m = new THREE.MeshStandardMaterial({ color: 0x0f161d, emissive: new THREE.Color(color), emissiveIntensity: 0.05, roughness: 0.2, metalness: 0.3 });
    m.userData.glow = true;
    mats.push(m);
    return m;
  }
  function trainCarMesh(L, head, tail) {
    const g = createGB(), w = createGB();
    const W2 = 1.45, H = 3.3, y0 = 0.55;
    const white = '#F1F1EE', teal = '#2AA6B8', dark = '#2B3036', grey = '#9AA1A8';
    // גוף עם קצה מחודד בקרון הראשון/האחרון
    const noseL = 3.2;
    const zf = -L / 2 + (head ? noseL : 0), zb = L / 2 - (tail ? noseL : 0);
    g.box(0, y0 + H / 2, (zf + zb) / 2, W2 * 2, H, zb - zf, white, { taperX: 0.06 });
    g.box(0, y0 + 0.55, (zf + zb) / 2, W2 * 2 + 0.04, 0.5, zb - zf + 0.02, teal);
    g.box(0, y0 + H + 0.12, (zf + zb) / 2, W2 * 1.6, 0.25, zb - zf - 1, grey);
    for (const [on, sgn] of [[head, -1], [tail, 1]]) {
      if (!on) continue;
      const zc = sgn < 0 ? -L / 2 + noseL / 2 : L / 2 - noseL / 2;
      g.box(0, y0 + H * 0.42, zc, W2 * 2, H * 0.84, noseL, white, { taperX: 0.12, taperZ: 0.55 });
      g.box(0, y0 + 0.55, zc + sgn * 0.2, W2 * 2 + 0.04, 0.5, noseL - 0.4, teal);
      // שמשה קדמית
      w.box(0, y0 + H * 0.72, zc + sgn * 0.9, W2 * 1.5, H * 0.32, 1.2, '#FFFFFF', { taperZ: 0.4 });
    }
    // שלדה וגלגלים
    g.box(0, y0 - 0.15, 0, W2 * 1.7, 0.5, L - 1.5, dark);
    for (const zz of [-L / 2 + 3.2, L / 2 - 3.2]) g.box(0, 0.35, zz, W2 * 1.6, 0.7, 2.6, '#1A1D21');
    // חלונות: רצועה כהה לכל האורך (נדלקת בלילה)
    for (const sx of [-1, 1]) w.box(sx * (W2 + 0.02), y0 + H * 0.6, (zf + zb) / 2, 0.06, 1.15, zb - zf - 1.2, '#FFFFFF');
    const body = new THREE.Mesh(g.build(), stdMat({ roughness: 0.35, metalness: 0.25 }));
    const glass = new THREE.Mesh(w.build(), glowMat('#FFD9A0'));
    const grp = new THREE.Group();
    grp.add(body, glass);
    body.castShadow = true;
    return grp;
  }

  // ---------- מטוסים ----------
  function liveryFor(i) {
    const keys = AIRLINES.filter((a) => a.group === 'passenger');
    const a = keys[i % keys.length];
    const v = a.variants[(i >> 1) % a.variants.length];
    const hx = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
    const styleMap = { coral: 'nose', mirage: 'nose', tidewind: 'swoosh', skyline: 'spine', boxline: 'split', swiftpak: 'split' };
    const w = v.coverage === 'full' ? 'allover' : v.coverage === 'pattern' ? 'dots' : v.coverage === 'classic' ? 'classic' : styleMap[a.id] || 'nose';
    return { n: a.nameHe, w, k: ['arc', 'bird', 'chev', 'diamond'][i % 4], b: hx(v.b), u: hx(v.u), s: hx(v.s), t: hx(v.t), m: hx(v.m), eng: hx(v.eng) };
  }
  function planeShape(id, liv) {
    // המטוס בצבעי העטיפה (בלי אטלס): גג בצבע הזנב, פס, בסיס, ובטן — והחלונות כמשטחים כהים
    const rgb = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
    const P = { b: rgb(liv.b), u: rgb(liv.u), s: rgb(liv.s), t: rgb(liv.t), m: rgb(liv.m), eng: rgb(liv.eng), r: rgb(liv.r || liv.t) }, sw = [P.eng, P.t, P.b, P.u];
    const roof = 0.135, line = 0.158, belly = 0.37;
    const map = {
      fus: (u, v) => { const d = Math.min(v, 1 - v); return [0, 0, ...(d < roof ? P.r : d < line ? P.m : d < belly ? P.b : P.u)]; },
      fin: () => [0, 0, ...P.t], sw: (k) => [0, 0, ...sw[k]], none: () => [0, 0, 1, 1, 1],
    };
    try { return buildPlane(id, { lod: true, map, breaks: [roof, line, belly, 1 - belly, 1 - line, 1 - roof], winGeo: true }); } catch { return null; }
  }
  // r5-econ (co_air): המטוס שמעל העיר בצבעי טורבו — רק תכונת הצבע של אותה רשת מתחלפת (והצורה בשכבה הרחוקה), כשלא רואים אותו
  const TURBO_PLANE = { b: '#F5B700', u: '#14161a', s: '#14161a', t: '#14161a', m: '#F5B700', r: '#F5B700', eng: '#14161a' };
  let circ0 = null, circT = 0;
  function brandCircuit(dt) {
    const on = !!(co && co.has.co_air);
    if (on === !!(circ0 && circ0.on) || (circT += dt) < 0.4) return;
    circT = 0;
    const o = (planes.find((p) => p.circuit) || {}).obj;
    if (!o) return;
    const g = o.children[0].geometry, u = o.userData;
    // ההכנה בשלושה צעדים נפרדים (הצבעים, הצורה לשכבה הרחוקה, ההחלפה) — לא הכול בפריים אחד
    if (!circ0) {
      const m = planeShape('AC-TP-01', TURBO_PLANE), old = g.attributes.color, c = m ? new THREE.BufferAttribute(m.color, 3) : old;
      circ0 = { on: false, a: old, b: c.count === old.count ? c : old, f0: u.farId, f1: -2 };
      return;
    }
    if (circ0.f1 === -2) {
      const q = g.clone(); // רק בשביל הצורה הרחוקה: אותה רשת בצבעים החדשים
      q.setAttribute('color', circ0.b);
      circ0.f1 = E.far && circ0.f0 >= 0 ? E.far.shape([{ g: q }, ...(u.farHide || []).slice(1).map((h, k, l) => ({ g: h.geometry, glow: k === l.length - 1 ? 4 : 0 }))]) : -1;
      return;
    }
    if (!co.fresh() && E.visible(o.position.x, o.position.z)) return;
    circ0.on = on;
    g.setAttribute('color', on ? circ0.b : circ0.a);
    if (circ0.f0 >= 0) u.farId = on && circ0.f1 >= 0 ? circ0.f1 : circ0.f0;
  }
  function planeObj(id, liv) {
    const m = planeShape(id, liv);
    if (!m) return null;
    const geo = planeGeometry(m, false);
    const mat = stdMat({ roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide });
    const body = new THREE.Mesh(geo, mat);
    body.castShadow = true;
    const grp = new THREE.Group();
    grp.add(body);
    // גלגלים ורגליים
    const gb = createGB();
    for (const t of m.tyres || []) gb.cyl(t.x, t.y, t.z, t.r, t.w, 'x', '#15181C', 10);
    for (const l of m.legs || []) gb.cyl(l.x, (l.y0 + l.y1) / 2, l.z, l.r, Math.max(0.1, l.y1 - l.y0), 'y', '#8E9499', 6);
    if (gb.count()) { const gear = new THREE.Mesh(gb.build(), stdMat()); grp.add(gear); grp.userData.gear = gear; }
    // אורות ניווט: אדום שמאל, ירוק ימין, הבזק לבן
    const span = m.info.span || 30;
    let wy = typeof m.info.wingY === 'function' ? m.info.wingY(span / 2) : m.info.wingY;
    if (!Number.isFinite(wy)) wy = (m.info.height || 10) * 0.3;
    // קצות הכנפיים: הנקודות הקיצוניות של הרשת
    let tipZ = 0, maxX = 0;
    for (let i = 0; i < m.position.length; i += 3) if (Math.abs(m.position[i]) > maxX) { maxX = Math.abs(m.position[i]); tipZ = m.position[i + 2]; wy = m.position[i + 1]; }
    const lg = createGB();
    lg.box(-maxX + 0.2, wy + 0.1, tipZ, 0.35, 0.35, 0.35, '#FF3B30');
    lg.box(maxX - 0.2, wy + 0.1, tipZ, 0.35, 0.35, 0.35, '#34C759');
    const nav = new THREE.Mesh(lg.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    mats.push(nav.material);
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    mats.push(strobe.material);
    strobe.position.set(0, m.info.height * 0.98, m.info.tailZ * 0.95);
    grp.add(nav, strobe);
    grp.userData.strobe = strobe;
    grp.userData.info = m.info;
    return grp;
  }
  // המטוסים הישנים של השדה מוסתרים תמיד כששדה התעופה החי עובד (airport/index.js): בעלייה — קבוצה ריקה עם אותם סימנים,
  // והרשת נבנית (fillPlanes) רק אם השדה החי נכשל
  const lazy = [];
  function lazyPlane(id, make) {
    const grp = new THREE.Group();
    grp.userData.strobe = new THREE.Object3D(); grp.userData.info = { id };
    lazy.push(() => { const o = make(); if (!o) return; grp.add(...o.children); Object.assign(grp.userData, o.userData); });
    return grp;
  }
  function buildPlanes() {
    const P = (world && world.paths && world.paths.planes) || [];
    const get = (id) => P.find((p) => p.id === id);
    const land = get('landing_east'), take = get('takeoff_east'), taxi = get('taxi_gate'), circ = get('city_circuit');
    if (land && take && taxi) {
      const gate = taxi.pts[taxi.pts.length - 1];
      const r0 = take.pts[0];
      const taxiOut = [[gate[0], gate[1], gate[2]], [gate[0], gate[1], gate[2] + 45], [r0[0] - 40, r0[1], gate[2] + 45], [r0[0] - 40, r0[1], r0[2]], [r0[0], r0[1], r0[2]]];
      const phases = [
        { kind: 'land', path: makePath(chaikin(land.pts, 2)), v: [80, 76, 72, 69, 67, 30, 10], ground: 0.62 },
        { kind: 'taxi', path: makePath(chaikin(taxi.pts, 3)), v: [10, 9, 7, 5, 1.5] },
        { kind: 'park', t: cfg.planes.turnaround || 55 },
        { kind: 'taxi', path: makePath(chaikin(taxiOut, 3)), v: [1.5, 7, 9, 6, 3] },
        { kind: 'takeoff', path: makePath(chaikin(take.pts, 2)), v: [3, 70, 82, 88, 95, 100], ground: 0.25 },
        { kind: 'away', t: cfg.planes.gap || 70 },
      ];
      const ids = ['AC-NB-01', 'AC-MW-01', 'AC-NB-01'];
      for (let k = 0; k < ids.length; k++) {
        const make = () => planeObj(ids[k], liveryFor(k * 3 + 1));
        const obj = field ? lazyPlane(ids[k], make) : make();
        if (!obj) continue;
        group.add(obj);
        const pl = { obj, phases, ph: 0, s: 0, t: 0, id: ids[k], sid: '' };
        // מפוזרים בזמן
        startPhase(pl, (k * 2) % phases.length);
        pl.t = k * 37;
        planes.push(pl);
      }
    }
    if (circ) {
      const obj = planeObj('AC-TP-01', liveryFor(7));
      if (obj) {
        group.add(obj);
        farReg(obj, true);
        const path = makePath(chaikin(circ.pts, 4, true), true);
        planes.push({ obj, phases: [{ kind: 'circuit', path, v: null }], ph: 0, s: 0, t: 0, id: '', sid: '', circuit: true });
      }
    }
  }
  function startPhase(pl, i) { pl.ph = i; pl.s = 0; pl.t = 0; }
  function phaseSpeed(ph, s) {
    const v = ph.v;
    if (!v) return 58;
    const f = Math.max(0, Math.min(1, s / ph.path.L)) * (v.length - 1);
    const i = Math.min(v.length - 2, Math.floor(f));
    return v[i] + (v[i + 1] - v[i]) * (f - i);
  }
  function updatePlanes(dt) {
    for (let i = 0; i < planes.length; i++) {
      const pl = planes[i];
      const ph = pl.phases[pl.ph];
      if (ph.kind === 'park' || ph.kind === 'away') {
        pl.vs = 0;
        pl.t += dt;
        if (pl.t >= ph.t) startPhase(pl, (pl.ph + 1) % pl.phases.length);
        continue;
      }
      pl.vs = phaseSpeed(ph, pl.s);
      pl.s += pl.vs * dt;
      if (ph.kind === 'circuit') { if (pl.s > ph.path.L) pl.s -= ph.path.L; continue; }
      if (pl.s >= ph.path.L) startPhase(pl, (pl.ph + 1) % pl.phases.length);
    }
  }
  // מצב המטוסים מהסימולציה (לא מהציור): מיקום, מהירות ושלב. נקרא 10 פעמים בשנייה (audio) — המערך והרשומות
  // נשמרים ומתעדכנים (הקורא מעתיק מיד; בלי אובייקטים חדשים בכל קריאה)
  const _p0 = { x: 0, y: 0, z: 0, h: 0, pitch: 0, i: 0, t: 0 }, _p1 = { x: 0, y: 0, z: 0, h: 0, pitch: 0, i: 0, t: 0 };
  const psOut = [], psPool = [];
  function psRec(id, x, y, z, vx, vy, vz, phase) {
    const o = psPool[psOut.length] || (psPool[psOut.length] = { id: '', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, phase: '' });
    o.id = id; o.x = x; o.y = y; o.z = z; o.vx = vx; o.vy = vy; o.vz = vz; o.phase = phase;
    psOut.push(o);
  }
  function planeStates() {
    const out = psOut;
    out.length = 0;
    for (let k = 0; k < planes.length; k++) {
      const pl = planes[k], ph = pl.phases[pl.ph];
      if (ph.kind === 'away') continue;
      const id = pl.sid || (pl.sid = 'pl' + k + (pl.id ? ':' + pl.id : ''));
      if (ph.kind === 'park') {
        const prev = pl.phases[pl.ph - 1];
        samplePath(prev.path, prev.path.L, _p0);
        psRec(id, r1(_p0.x), r1(W().heightAt(_p0.x, _p0.z) || 0), r1(_p0.z), 0, 0, 0, 'parked');
        continue;
      }
      const v = phaseSpeed(ph, pl.s);
      samplePath(ph.path, pl.s, _p0);
      samplePath(ph.path, pl.s + 2, _p1);
      const air = ph.kind === 'circuit' || (ph.kind === 'land' && pl.s <= ph.path.L * ph.ground) || (ph.kind === 'takeoff' && pl.s >= ph.path.L * ph.ground * 0.55);
      const gy = W().heightAt(_p0.x, _p0.z) || 0, gy1 = W().heightAt(_p1.x, _p1.z) || 0;
      const y0 = air ? Math.max(_p0.y, gy + 1) : gy, y1 = air ? Math.max(_p1.y, gy1 + 1) : gy1;
      const dx = _p1.x - _p0.x, dy = y1 - y0, dz = _p1.z - _p0.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const phase = ph.kind === 'taxi' ? 'taxi' : ph.kind === 'land' ? (air ? 'approach' : 'landing') : ph.kind === 'takeoff' ? (air ? 'climb' : 'takeoff') : 'climb';
      psRec(id, r1(_p0.x), r1(y0), r1(_p0.z), r1((dx / L) * v), r1((dy / L) * v), r1((dz / L) * v), phase);
    }
    return out;
  }
  const _q = { x: 0, y: 0, z: 0, h: 0, pitch: 0, i: 0, t: 0 }, _ah = { x: 0, y: 0, z: 0, h: 0, pitch: 0, i: 0, t: 0 };
  function placePlanes(real, alpha) {
    for (let i = 0; i < planes.length; i++) {
      const pl = planes[i];
      const ph = pl.phases[pl.ph];
      const o = pl.obj;
      if (ph.kind === 'away') { o.visible = false; continue; }
      o.visible = true;
      if (ph.kind === 'park') {
        // חונה בשער, האף לצפון (לטרמינל)
        const prev = pl.phases[pl.ph - 1];
        samplePath(prev.path, prev.path.L, _q);
        const gy = W().heightAt(_q.x, _q.z) || 0;
        o.position.set(_q.x, Math.max(gy, _q.y - 3 + gy), _q.z);
        o.rotation.set(0, -_q.h, 0, 'YXZ');
        if (o.userData.gear) o.userData.gear.visible = true;
        continue;
      }
      // (בגבולות השלב: המעבר לשלב הבא — בצעד)
      let sP = pl.s + (pl.vs || 0) * alpha * STEP_S;
      if (ph.kind === 'circuit') { if (sP > ph.path.L) sP -= ph.path.L; } else if (sP > ph.path.L) sP = ph.path.L;
      samplePath(ph.path, sP, _q);
      const ahead = samplePath(ph.path, sP + 30, _ah);
      let y = _q.y;
      const gy = W().heightAt(_q.x, _q.z) || 0;
      const onGround = ph.kind === 'taxi' || (ph.kind === 'land' && pl.s > ph.path.L * ph.ground) || (ph.kind === 'takeoff' && pl.s < ph.path.L * ph.ground * 0.55);
      if (onGround) y = gy;
      else y = Math.max(y, gy + 1);
      o.position.set(_q.x, y, _q.z);
      // נטייה בפנייה (רק באוויר)
      const dh = Math.atan2(Math.sin(ahead.h - _q.h), Math.cos(ahead.h - _q.h));
      const bank = onGround ? 0 : Math.max(-0.5, Math.min(0.5, dh * 2.2));
      let pitch = onGround ? 0 : Math.atan2(ahead.y - _q.y, 30) + (ph.kind === 'land' ? 0.05 : 0.04);
      if (ph.kind === 'takeoff' && !onGround) pitch = Math.max(pitch, 0.14);
      o.rotation.set(pitch, -_q.h, -bank, 'YXZ');
      if (o.userData.gear) o.userData.gear.visible = onGround || y - gy < 150;
    }
    // הבזק
    const t = E.now();
    for (let i = 0; i < planes.length; i++) { const o = planes[i].obj, s = o.userData.strobe; if (s) s.visible = (t * 1.1 + o.id * 0.13) % 1 < 0.08; }
    void real;
  }

  // ---------- אוניות (סבב 2 של גרסה 2: הצי של הנמל מהמשחק הקודם — ships_q.js) ----------
  // אוניית המכולות "נשר הים" (עוגנת ברציף, העגורנים פורקים ממנה — PORT), המכלית "אורה" (רציף הדלק בדרום האגן),
  // אוניית הנוסעים "כוכב הים" וספינת הרכבים "גלי הכרמל" (חולפות בים), המכמורות "הדולפין" ו"הכריש" וסירת הדייגים,
  // המעבורת לאי, הגוררות "עוז", "איתן" ו"גבור" שמלוות את האוניות הגדולות פנימה והחוצה, וסירת הנתב.
  let atlas = null;
  const shipAtlas = () => createShipAtlas({ getRenderer: (ctx.sync ?? ctx.test) && !ctx.params.has('run') ? null : () => ctx.api('render').renderer() });
  function shipMesh(kind, name, liv) {
    if (!atlas) atlas = shipAtlas();
    const q = buildShipQ(kind, name, atlas, liv || 0);
    const grp = new THREE.Group();
    // רשת אחת לאונייה (הגוף + השם, הדגל, האורות, הלוגואים והחלונות — חומר האטלס): קריאת ציור אחת;
    // לשכבה הרחוקה — הגוף והזכוכית המקוריים (farBody / farGlass)
    const body = new THREE.Mesh(q.merged, atlas.mat);
    body.castShadow = true;
    grp.add(body);
    grp.userData.farBody = q.body;
    grp.userData.farGlass = q.glass;
    grp.userData.info = { kind, name, L: q.L, B: q.B };
    grp.userData.farR = q.L * 2;
    grp.name = 'ship:' + name;
    return grp;
  }
  // הלוגואים האמיתיים של חברות המטען (quarry/brands, החלק sign) — נטענים רק כשהמצלמה מתקרבת לנמל, אחד אחרי השני
  // (כמו שלטי שדה התעופה: ייבוא מפורש של קובץ המותג, ופענוח הלוגו ב-Worker דרך התור של airport/logo_decode.js)
  const HQ_CARGO = {
    boxline: () => import('../../../quarry/brands/data/hq_boxline.js'),
    crateway: () => import('../../../quarry/brands/data/hq_crateway.js'),
    pelicarga: () => import('../../../quarry/brands/data/hq_pelicarga.js'),
    swiftpak: () => import('../../../quarry/brands/data/hq_swiftpak.js'),
  };
  let logosState = 0, logosN = 0;
  function loadLogos() {
    if (logosState || !atlas) return;
    logosState = 1;
    import('./airport/logo_decode.js').then(({ decodeLogo, queue }) => Promise.all(CARGO_BRANDS.map((b, i) => queue(() => HQ_CARGO[b.id]().then((m) => {
      const d = m.default || {};
      if (!d.logo) return;
      return decodeLogo(d.logo, 'trim', 400).then((r) => {
        const im = r.bmp;
        atlas.drawLogo(i, (c, x, y, w, h) => { const k = Math.min(w / r.w, h / r.h); c.drawImage(im, x + (w - r.w * k) / 2, y + (h - r.h * k) / 2, r.w * k, r.h * k); });
        logosN++;
      });
    }), 600)))).then(() => { logosState = 2; }).catch(() => { logosState = 3; }).then(() => atlas.flush());
  }
  const PORTX = 1182; // קו העגינה מול רציף המכולות (שפת היבשה ב-x≈1196)
  function buildShips() {
    const S = (world && world.paths) || {};
    const ships0 = S.ships || [];
    const get = (id) => ships0.find((p) => p.id === id);
    const cin = get('cargo_in'), cout = get('cargo_out'), cr = get('cruise_pass'), fi = get('fishing');
    const mk = (kind, name, phases, liv) => { const obj = shipMesh(kind, name, liv); group.add(obj); farReg(obj); const sh = { kind, name, obj, phases, ph: 0, s: 0, t: 0, h: 0, x: 0, z: 0, L: obj.userData.info.L }; ships.push(sh); return sh; };
    const P = (pts) => makePath(chaikin(pts, 3));
    const sp = cfg.ships;
    let cargo = null, tanker = null;
    if (cin && cout) {
      const B = cin.pts[cin.pts.length - 1];
      const dz = B[1] - 2700; // (אם המחולל הזיז את הרציף)
      // (r4-bridges) עם גשר המגדלים: כל האוניות עוברות ישר דרך הפתח (shared/bigbridges.js harborShipPaths)
      const HP = world.bigbridges ? harborShipPaths(cin.pts, cout.pts) : null;
      const inP = HP ? HP.cargoIn : cin.pts.slice(0, 4).concat([[1140, 2860 + dz], [PORTX - 2, 2790 + dz], [PORTX, 2700 + dz]]);
      const outP = HP ? HP.cargoOut : [[PORTX, 2700 + dz], [1162, 2630 + dz], [1100, 2606 + dz], [1032, 2660 + dz], [1020, 2780 + dz], [1000, 2930 + dz]].concat(cout.pts.slice(3));
      cargo = mk('container', 'נשר הים', [
        { kind: 'move', path: P(inP), v: sp.cargo, slow: 1, berth: 1 },
        { kind: 'dock', t: 300, cranes: 1 },
        { kind: 'move', path: P(outP), v: sp.cargo * 0.8, unberth: 1 },
        { kind: 'away', t: 120 },
      ], 0);
      cargo.ph = 1; cargo.t = 20; // בתחילת המשחק האונייה כבר ברציף והעגורנים עובדים
      const tin = HP ? HP.tankerIn : [[-3000, 3010], [-600, 2990], [700, 2960], [1000, 2950], [1060, 2830 + dz], [1130, 2808 + dz], [PORTX - 4, 2850 + dz], [PORTX + 1, 2935 + dz]];
      const tout = HP ? HP.tankerOut : [[PORTX + 1, 2935 + dz], [1172, 2990 + dz], [1100, 3004 + dz], [1000, 2985], [700, 2990], [-600, 3030], [-3000, 3080]];
      tanker = mk('tanker', 'אורה', [
        { kind: 'move', path: P(tin), v: sp.cargo * 0.9, slow: 1, berth: 1 },
        { kind: 'dock', t: 240 },
        { kind: 'move', path: P(tout), v: sp.cargo * 0.8, unberth: 1 },
        { kind: 'away', t: 200 },
      ], 0);
      tanker.s = tanker.phases[0].path.L * 0.55; // בדרך פנימה
    }
    if (cr) {
      const pc = P(cr.pts), pr = P(cr.pts.slice().reverse());
      const s = mk('cruise', 'כוכב הים', [{ kind: 'move', path: pc, v: sp.cruise }, { kind: 'away', t: 240 }], 0); s.s = pc.L * 0.35;
      const r = mk('roro', 'גלי הכרמל', [{ kind: 'move', path: pr, v: sp.cargo }, { kind: 'away', t: 300 }], 0); r.s = pr.L * 0.1;
    }
    if (fi) {
      // כל סירת דיג עוצרת במקום משלה מול המזח (off — מ' לפניו): המזח עצמו של המעבורת. קודם שלושתן והמעבורת עגנו באותה נקודה, זו בתוך זו
      const fishPh = (vk, off) => { const [a, b] = fi.pts, k = off / Math.hypot(b[0] - a[0], b[1] - a[1]), pts = [[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], ...fi.pts.slice(1)], out = P(pts), back = P(pts.slice().reverse()); return [
        { kind: 'move', path: out, v: sp.fishing * vk },
        { kind: 'away', t: 120 },
        { kind: 'move', path: back, v: sp.fishing * vk, slow: 1 },
        { kind: 'dock', t: 80 },
      ]; };
      mk('trawl', 'שחף הים', fishPh(1, 45), 0);
      const k2 = mk('trawl', 'הכריש', fishPh(0.95, 80), 1); k2.ph = 2; k2.s = k2.phases[2].path.L * 0.3;
      const k3 = mk('fish', 'שושנת הים', fishPh(1.1, 112), 0); k3.ph = 0; k3.s = k3.phases[0].path.L * 0.5;
    }
    for (const f of S.ferry || []) {
      const P0 = P(f.pts), P1 = P(f.pts.slice().reverse());
      mk('ferry', 'מעבורת האי', [{ kind: 'move', path: P0, v: sp.ferry, slow: 1 }, { kind: 'dock', t: sp.ferryDwell }, { kind: 'move', path: P1, v: sp.ferry, slow: 1 }, { kind: 'dock', t: sp.ferryDwell }], 0);
    }
    // מתחת לגשר האדום (shared/palm.js → paths.ships 'palm_bay'): שלושה כלי שיט נמוכים מהסיפון (עד 14.5 מ' כולל התורן —
    // tests/roads/clearance.mjs), הלוך אל המפרץ, עוגנים, וחוזרים. מדורגים בשליש מחזור: בממוצע אחד מתחת לגשר כל ~2 דקות
    const bay = get('palm_bay');
    if (bay) {
      const out = P(bay.pts), back = P(bay.pts.slice().reverse()), v = 7, dock = 45, away = 20, T = out.L / v + dock + back.L / v + away;
      [['ferry', 'אוניית המפרץ', 0], ['trawl', 'דג הזהב', 1], ['yachtL', 'הדקל', 0]].forEach(([kind, name, liv], i) => {
        const sh = mk(kind, name, [{ kind: 'move', path: out, v }, { kind: 'dock', t: dock }, { kind: 'move', path: back, v }, { kind: 'away', t: away }], liv);
        let tau = (230 + (i * T) / 3) % T; // הראשון כבר בדרך אל הגשר בתחילת המשחק
        while (true) { const ph = sh.phases[sh.ph], d = ph.path ? ph.path.L / ph.v : ph.t; if (tau < d) { if (ph.path) sh.s = tau * ph.v; else sh.t = tau; break; } tau -= d; sh.ph = (sh.ph + 1) % sh.phases.length; }
      });
    }
    // הגוררות וסירת הנתב: עוקבות אחרי האונייה שהן מלוות (ליד הרציף), ובשאר הזמן קשורות במעגן הגוררות בצפון האגן
    if (cargo) {
      const dz = 0;
      const fol = (kind, name, liv, home, lead, off, when) => { const sh = mk(kind, name, [{ kind: 'follow' }], liv); Object.assign(sh, { home, lead, off, when, x: home[0], z: home[1], h: home[2] }); return sh; };
      // (r4-bridges) הגוררות נשארות בתוך האגן: פוגשות את האונייה רק אחרי שעברה את גשר המגדלים, ונפרדות לפניו
      const brg = !!world.bigbridges;
      const near = (L) => (sh) => { const ph = sh.phases[sh.ph]; if (ph.kind === 'dock') return sh.t > ph.t - 45; if (ph.kind !== 'move') return false; if (brg && ph.gateS > 0) return ph.berth ? sh.s > ph.gateS + sh.L / 2 + 70 : ph.unberth ? sh.s < ph.gateS - sh.L / 2 - 95 : false; return (ph.berth && ph.path.L - sh.s < L) || (ph.unberth && sh.s < 420); };
      fol('tug', 'עוז', 0, [1186, 2606 + dz, 0], cargo, [0, -cargo.L / 2 - 26], near(520));
      fol('tug', 'איתן', 1, [1186, 2580 + dz, 0], cargo, [0, cargo.L / 2 + 22], near(520));
      if (tanker) fol('tug', 'גבור', 2, [1160, 2584 + dz, 0], tanker, [-14, 0], near(480));
      fol('pilot', 'נתב 1', 0, [1150, 2600 + dz, 0], cargo, [22, -10], (sh) => { const ph = sh.phases[sh.ph]; if (ph.gateS > 0) return ph.kind === 'move' && !!ph.berth && sh.s > ph.gateS - 900 && sh.s < ph.gateS - sh.L / 2 - 120; return ph.kind === 'move' && ph.berth && ph.path.L - sh.s < 1400 && ph.path.L - sh.s > 250; });
    }
  }
  // ---------- גשר המגדלים (r4-bridges): אונייה שנתיבה עובר בפתח מבקשת פתיחה, ומחכה במרחק בטוח עד שהכנפיים למעלה ----------
  const GATE_ASK = 330, GATE_HOLD = 62; // מ' (מהחרטום): מתי מבקשים, ואיפה עוצרים אם עוד סגור
  const gateReq = { name: '', dist: 0, wait: 0, out: false };
  function markGates() {
    if (!world || !world.bigbridges) return;
    for (const sh of ships) for (const ph of sh.phases) {
      if (ph.kind !== 'move') continue;
      const p = ph.path; let best = -1, bd = 14;
      for (let s = 0; s < p.L; s += 2) { samplePath(p, s, _q); const d = Math.hypot(_q.x - TB.x, _q.z - TB.zc); if (d < bd) { bd = d; best = s; } }
      if (best >= 0) ph.gateS = best;
    }
  }
  // מחזיר את המהירות המותרת לאונייה (v) לפי מצב הגשר
  function gateSpeed(sh, ph, v) {
    const bow = ph.gateS - sh.s - sh.L / 2; // מהחרטום לציר הכביש
    if (bow > GATE_ASK || bow < -(sh.L + 24)) return v;
    if (bow < GATE_HOLD - 3) { HARBOR.passing = true; return v; } // בתוך הפתח / כבר עברה את קו ההמתנה — ממשיכה עד הסוף
    if (!HARBOR.req || bow < HARBOR.req.dist) { gateReq.name = sh.name; gateReq.dist = bow; gateReq.out = !!ph.unberth; HARBOR.req = gateReq; }
    if (HARBOR.open) return v;
    return Math.min(v, Math.max(0, (bow - GATE_HOLD) * 0.055)); // האטה הדרגתית עד עצירה בקו ההמתנה
  }
  // עוקבת: נוסעת אל המטרה (מהירות מוגבלת, פנייה הדרגתית); קרוב — מקבלת את הכיוון של המטרה
  function updateFollower(sh, dt) {
    const L = sh.lead;
    let tx, tz, th;
    if (L && sh.when(L) && L.phases[L.ph].kind !== 'away') {
      const c = Math.cos(L.h), s = Math.sin(L.h); // הכיוון של המובילה: קדימה (sin h, ‎−cos h)
      const fx = s, fz = -c, rx = c, rz = s;
      tx = L.x + rx * sh.off[0] - fx * sh.off[1];
      tz = L.z + rz * sh.off[0] - fz * sh.off[1];
      th = L.h;
      sh.busy = true;
    } else { tx = sh.home[0]; tz = sh.home[1]; th = sh.home[2]; sh.busy = false; }
    // (r4-bridges) המטרה בצד השני של גשר המגדלים — קודם דרך אמצע הפתח (לא דרך הקשתות והמגדלים); הנתב נמוך ועובר גם כשהגשר סגור
    if (HARBOR.built) {
      const sd = sh.x < TB.x ? -1 : 1;
      if ((tx - TB.x) * sd < 14 && Math.abs(sh.z - TB.zc) > 7 && Math.abs(sh.x - TB.x) < 400) { tx = TB.x + sd * 34; tz = TB.zc; }
      else if ((tx - TB.x) * sd < 0) { tx = TB.x - sd * 34; tz = TB.zc; }
      else if (Math.abs(sh.x - TB.x) < 30 && (tx - TB.x) * sd >= 0) { tx = TB.x + sd * 34; tz = TB.zc; }
    }
    const dx = tx - sh.x, dz = tz - sh.z, dist = Math.hypot(dx, dz);
    const vmax = sh.kind === 'pilot' ? 11 : 8;
    const v0 = Math.min(vmax, dist * 0.6), v = v0 > 0.05 ? v0 * yieldK(sh, v0, dt) : v0;
    let want = dist > 6 ? Math.atan2(dx, -dz) : th;
    const dh = Math.atan2(Math.sin(want - sh.h), Math.cos(want - sh.h));
    sh.h += Math.max(-0.5 * dt, Math.min(0.5 * dt, dh));
    const step = Math.min(dist, v * dt);
    if (dist > 0.01) {
      // לא עולים על היבשה: אם הצעד נוחת על החוף — מחליקים לאורכו (רק x או רק z), ואם גם זה לא — עוצרים
      const nx = sh.x + (dx / dist) * step, nz = sh.z + (dz / dist) * step;
      if (isWater(nx, nz)) { sh.x = nx; sh.z = nz; } else if (isWater(nx, sh.z)) sh.x = nx; else if (isWater(sh.x, nz)) sh.z = nz;
    }
    sh.vs = step / Math.max(1e-4, dt);
  }
  // ---------- המרינה: סירות קשורות לרציפים (pier_*), מצופים בכניסה למרינה ובתעלת הנמל, ומתנדנדות בשיידר ----------
  const uTime = { value: 0 };
  let marina = null, marinaGlass = null, marinaFar = null, marinaInfo = null;
  let moored = [];
  // מקרוב (עד ~450 מ' מהמרכז) — הסירות המפורטות והחלונות; רחוק יותר — הגרסה הפשוטה (אותו נדנוד); מעבר ל-2.5 ק"מ — כלום
  function marinaLod(cp) {
    if (!marina || !cp) return;
    const d = Math.hypot(cp.x - marinaInfo.cx, cp.z - marinaInfo.cz);
    const near = d < (marina.visible ? 480 : 440);
    marina.visible = near; marinaGlass.visible = near; marinaFar.visible = !near && d < 1300;
  }
  // r6-moored: כל סירה במרינה — רישום עם הסוג של הרכב שמתחלף בה ועם הקודקודים שלה בשלוש הרשתות; והרציפים ושובר הגלים כמכשולים לשיט
  const MOOR_V = { motor: 'boat_m600', console: 'boat_f600', sport: 'boat_f740', speed: 'boat_m650', rent: 'boat_m600', cruiser: 'boat_y46', sail: 'boat_s720', jetski: 'boat_j110', yacht: 'boat_y60' };
  function registerMoored(B, P) {
    B.slots.forEach((s, i) => {
      const id = 'mar' + i, m = B.moored[i];
      addMooring({ id, type: MOOR_V[s.t], color: s.liv.hull, stripe: s.liv.stripe, x: s.x, z: s.z, h: s.h, L: s.L, B: s.B, spot: m });
      for (const [k, it, g] of [['body', s.bodyI, B.body], ['glass', s.glassI, B.glass], ['far', s.farI, B.far]]) moorPart(id, k, g, it.from, it.from + it.g.attributes.position.count);
    });
    for (const [i, p] of P.entries()) addPier('mar-pier' + i, [[p.x0, p.z0], [p.x1, p.z0], [p.x1, p.z1], [p.x0, p.z1]], 1.2);
    for (const a of world.areas) if (a.kind === 'breakwater' && a.poly && a.poly.length > 2) addPier('mar-' + a.id, a.poly, 1.2);
  }
  function buildMarina() {
    const piers = ((world && world.areas) || []).filter((a) => a.kind === 'pier' && /^pier_/.test(a.id) && a.poly && a.poly.length >= 4);
    if (!piers.length) return;
    const zs = piers.map((p) => (p.poly[0][1] + p.poly[2][1]) / 2), zMin = Math.min(...zs), zMax = Math.max(...zs);
    const P = piers.map((p) => {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [x, z] of p.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const along = x1 - x0 >= z1 - z0, cz = (z0 + z1) / 2, cx = (x0 + x1) / 2;
      const a = along ? [x0, cz] : [cx, z0], b = along ? [x1, cz] : [cx, z1];
      return { a, b, hw: (along ? z1 - z0 : x1 - x0) / 2, wide: cz === zMin ? -1 : cz === zMax ? 1 : 0, short: cz === zMin ? 0 : -1, x0, x1, z0, z1 }; // short (r6-moored) — מול צד עם סירות עד 15 מ' קשורות רק קצרות: בין שני מזחים נשאר מקום לצאת
    });
    let seed = 7310;
    const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const buoys = [];
    // תעלת הכניסה לנמל (נכנסים מזרחה: אדום משמאל — צפון, ירוק מימין — דרום)
    for (const x of [760, 860, 960, 1060]) { const zc = x < 1000 ? 2900 : 2880; buoys.push([x, zc - 48, 'red'], [x, zc + 48, 'green']); }
    // שני קצות שובר הגלים של המרינה, ומצוף צהוב בין הרציפים
    for (const [x, z, c] of [[786, 1012, 'red'], [812, 1012, 'green'], [812, 1226, 'red'], [838, 1222, 'green'], [930, 1118, 'yellow'], [930, 1162, 'yellow']]) buoys.push([x, z, c]);
    const B = buildMarinaQ(P, buoys.filter((b) => isWater(b[0], b[1])), rng, atlas || (atlas = shipAtlas()), (x, z, nx, nz, L, B) => { const d = L > 9 ? -1.7 : -1; for (const v of [-0.5, 0, 0.5]) for (const u of [-0.5, 0.5]) if (heightAt(x + nx * v * L - nz * u * B, z + nz * v * L + nx * u * B) > d) return false; return true; }, PIER_FISH);
    marina = new THREE.Mesh(B.body, marinaMat(uTime, false));
    marina.name = 'marina-boats';
    marinaGlass = new THREE.Mesh(B.glass, marinaMat(uTime, true));
    marinaGlass.userData.shadow = false;
    marinaGlass.material.userData.marinaGlow = true;
    mats.push(marina.material, marinaGlass.material);
    marinaFar = new THREE.Mesh(B.far, marina.material);
    marinaFar.name = 'marina-far';
    marinaFar.userData.shadow = false;
    marinaFar.visible = false;
    group.add(marina, marinaGlass, marinaFar);
    marinaInfo = { boats: B.boats, buoys: B.buoys, cx: B.cx, cz: B.cz };
    moored = B.moored;
    registerMoored(B, P);
  }
  // ---------- משאיות המכולות: נכנסות בשער, עוברות בנתיב שבין רגלי העגורנים, עוצרות מתחת לעגורן שמוריד מכולה,
  // מקבלות אותה (PORT.cranes — landmarks.js) ויוצאות בשער. שתי קריאות ציור (InstancedMesh: משאיות, מכולות) ----------
  const trkRng = ctx.rng('port-trucks'); // סימולציה — זרם עם זרע, לא Math.random (שתי ריצות זהות)
  const NTRUCK = 7, BOXC = ['#C8312B', '#2F7FD1', '#1F8A70', '#E06A1A'];
  let trk = null, trkTry = 0;
  // r4-stall-drive: בנייה במנות — מנה לכל צעד (מסלול ועצירות, רשתות, צורות לשכבה הרחוקה): קודם 16–20 מ"ש בצעד אחד
  let trkGen = null;
  function buildTrucksLazy() {
    if (!trkGen) trkGen = buildTrucksGen();
    if (trkGen.next().done) trkGen = null;
  }
  function* buildTrucksGen() {
    const cr = PORT.cranes.filter(Boolean);
    if (trk || cr.length < 1) return;
    let lx = 0; for (const c of cr) lx += c.x; lx /= cr.length;
    const gate = (world.poi || []).find((p) => p.id === 'port_gate');
    const gx = gate ? gate.x - 2 : 1398, gz = gate ? gate.z : 2801;
    const zs = world.bigbridges ? 3030 : 3048; // (r4-bridges) הפנייה הדרומית — לפני שדרת המגדלים, לא עליה
    const path = makePath(chaikin([[gx, gz - 4], [1300, gz - 4], [1300, 2548], [lx, 2548], [lx, zs], [1296, zs], [1296, gz + 4], [gx, gz + 4]], 2));
    // נקודת העצירה של כל עגורן על המסלול
    // (r4-stall-drive: המרחק משתנה לכל היותר מטר לכל מטר נסיעה — מדלגים על מה שבטוח רחוק יותר; אותה תוצאה בדיוק, ‎1/20 מהדגימות)
    const stops = cr.map((c, k) => { let best = 0, bd = 1e9; for (let ss = 0; ss < path.L; ) { samplePath(path, ss, _q); const d = Math.hypot(_q.x - c.x, _q.z - c.z); if (d < bd) { bd = d; best = ss; } ss += Math.max(1, Math.floor(d - bd)); } return { k: PORT.cranes.indexOf(c), s: best, d: bd, truck: null }; }).filter((x) => x.d < 6).sort((a, b) => a.s - b.s);
    yield;
    const g = createGB();
    // משאית סמי־טריילר (16.5 מ'): קבינה מקדימה (‎-Z), שלדה, גלגלים, עמודי הנעילה של המכולה
    g.box(0, 1.9, -6.9, 2.5, 2.6, 2.3, '#e8e8e2'); g.box(0, 2.2, -8.06, 2.3, 1.0, 0.05, '#24394c'); g.box(0, 3.35, -6.6, 2.4, 0.3, 1.6, '#d8d8d2');
    g.box(0, 0.9, 0, 2.4, 0.35, 15.5, '#3a3f44');
    for (const z of [-7, -4.6, -3.4, 4.6, 5.8, 7.0]) for (const sd of [1, -1]) g.box(sd * 1.05, 0.5, z, 0.5, 1.0, 1.0, '#1d1f22');
    g.box(0, 0.95, -8.0, 2.4, 0.5, 0.3, '#2a2f35');
    const gb = createGB();
    gb.box(0, 0, 0, 2.44, 2.59, 12.2, '#ffffff', { noBottom: true });
    const tm = new THREE.InstancedMesh(g.build(), stdMat({ roughness: 0.6 }), NTRUCK);
    const bm = new THREE.InstancedMesh(gb.build(), stdMat({ roughness: 0.6 }), NTRUCK);
    tm.name = 'port-trucks'; bm.name = 'port-boxes';
    tm.castShadow = true; bm.castShadow = true;
    const cc = new THREE.Color();
    for (let i = 0; i < NTRUCK; i++) bm.setColorAt(i, cc.set(BOXC[i % 4]));
    yield;
    // בשכבה המשותפת של התנועה (farcars — BatchedMesh אחד, בלי קריאות ציור משלהן): משאית ריקה + משאית עם מכולה בכל צבע.
    // אם אין שכבה / אין מקום — ה-InstancedMesh למעלה (גיבוי)
    let fs = null;
    try {
      const F = E.far;
      if (F) {
        const truckG = g.build();
        const empty = F.shape([{ g: truckG }]);
        const full = [];
        for (const c of BOXC) { yield; const b = createGB(); b.box(0, 2.38, 0, 2.44, 2.59, 12.2, c, { noBottom: true }); full.push(F.shape([{ g: truckG }, { g: b.build() }])); }
        if (empty >= 0 && full.every((x) => x >= 0)) fs = { empty, full };
      }
    } catch { fs = null; }
    const T = [];
    for (let i = 0; i < NTRUCK; i++) T.push({ s: path.L - i * 70 - 30, v: 0, box: -1, st: 'drive', t: 0, stop: null });
    for (const t of T) if (t.s < 0) { t.st = 'gone'; t.t = 5 + trkRng.next() * 20; }
    yield;
    // גובה הקרקע לאורך המסלול — פעם אחת (heightAt יקר לכל משאית בכל פריים)
    const ys = new Float32Array(Math.ceil(path.L / 2) + 2);
    for (let i = 0; i < ys.length; i++) { samplePath(path, i * 2, _q); ys[i] = heightAt(_q.x, _q.z) + 0.05; }
    group.add(tm, bm); // רק עכשיו — לפני שיש מיקומים המשאיות היו מופיעות בראשית
    trk = { path, stops, T, tm, bm, picked: 0, fs, ys };
    PORT.trucks = true;
  }
  function updateTrucks(dt) {
    if (!trk) { if ((trkTry = (trkTry + 1) % 120) === 1 || trkGen) buildTrucksLazy(); return; }
    const { path, stops, T } = trk;
    const Pl = ctx.api('player'), me = Pl && Pl.position ? Pl.position() : null, near = me && Math.abs(me.x - 1330) < 200 && Math.abs(me.z - 2800) < 340;
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (t.st === 'gone') { t.t -= dt; if (t.t <= 0 && !T.some((o) => o !== t && o.st !== 'gone' && o.s < 25)) { t.st = 'drive'; t.s = 0; t.box = -1; t.v = 0; } continue; }
      // המשאית שלפניה
      let gap = 1e9;
      for (const o of T) if (o !== t && o.st !== 'gone' && o.s > t.s) gap = Math.min(gap, o.s - t.s);
      let vmax = 8.5;
      if (gap < 22) vmax = Math.max(0, (gap - 19) * 1.5);
      // השחקן (ברכב או ברגל) עומד בנתיב — עוצרים לפניו. החזית 8.3 מ' לפני האמצע
      if (near) for (let a = 9; a <= 27; a += 3) {
        if (t.s + a > path.L) break;
        samplePath(path, t.s + a, _q);
        if ((_q.x - me.x) ** 2 + (_q.z - me.z) ** 2 < 3.4 * 3.4) { vmax = Math.min(vmax, Math.max(0, (a - 13) * 0.9)); break; }
      }
      // עגורן שמכין מכולה — עוצרים מתחתיו (רק משאית ריקה, אחת לכל עגורן)
      if (t.box < 0 && !t.stop) for (const st of stops) {
        const c = PORT.cranes[st.k];
        const ahead = st.s - t.s;
        if (ahead > 0 && ahead < 45 && !st.truck && c && (c.pending || (c.work && c.u > 0.45))) { st.truck = t; t.stop = st; break; }
      }
      if (t.stop) {
        const ahead = t.stop.s - t.s, c = PORT.cranes[t.stop.k];
        vmax = Math.min(vmax, Math.max(0, ahead * 0.6));
        if (ahead < 0.6) {
          if (c && c.pending) { c.pending = false; t.box = c.ci; PORT.picked++; trk.picked++; t.stop.truck = null; t.stop = null; }
          else if (!c || (!c.work && !c.pending)) { t.stop.truck = null; t.stop = null; }
        }
      }
      t.v += Math.max(-4 * dt, Math.min(1.5 * dt, vmax - t.v));
      t.s += Math.max(0, t.v) * dt;
      if (t.s >= path.L) { t.st = 'gone'; t.t = 8 + trkRng.next() * 18; if (t.stop) { t.stop.truck = null; t.stop = null; } }
    }
  }
  const _tm4 = new THREE.Matrix4(), _tq = new THREE.Quaternion(), _tv = new THREE.Vector3(), _ts = new THREE.Vector3(), _tup = new THREE.Vector3(0, 1, 0), _tz = new THREE.Vector3(0, 0, 0);
  function placeTrucks(cp) {
    if (!trk) return;
    const { path, T, tm, bm, fs } = trk;
    // רחוק מהנמל (מעל 1.4 ק"מ) — לא מציירים את המשאיות
    const vis = !cp || Math.abs(cp.x - path.pts[3][0]) + Math.abs(cp.z - 2800) < 1400;
    tm.visible = false; bm.visible = false;
    if (!vis) return;
    if (fs) {
      let okAll = true;
      for (let i = 0; i < T.length && okAll; i++) {
        const t = T[i];
        if (t.st === 'gone') continue;
        samplePath(path, t.s, _q);
        _tq.setFromAxisAngle(_tup, -_q.h);
        _tm4.compose(_tv.set(_q.x, trk.ys[Math.min(trk.ys.length - 1, Math.round(t.s / 2))], _q.z), _tq, _ts.set(1, 1, 1));
        okAll = E.far.put(t.box >= 0 ? fs.full[t.box] : fs.empty, _tm4);
      }
      if (okAll) return;
    }
    tm.visible = true; bm.visible = true;
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (t.st === 'gone') { _tm4.makeScale(0, 0, 0); tm.setMatrixAt(i, _tm4); bm.setMatrixAt(i, _tm4); continue; }
      samplePath(path, t.s, _q);
      const y = trk.ys[Math.min(trk.ys.length - 1, Math.round(t.s / 2))];
      _tq.setFromAxisAngle(_tup, -_q.h);
      _tm4.compose(_tv.set(_q.x, y, _q.z), _tq, _ts.set(1, 1, 1)); tm.setMatrixAt(i, _tm4);
      if (t.box >= 0) { _tm4.compose(_tv.set(_q.x, y + 1.08 + 1.3, _q.z), _tq, _ts.set(1, 1, 1)); bm.setColorAt(i, _cc.set(BOXC[t.box])); }
      else _tm4.compose(_tz, _tq, _ts.set(0, 0, 0));
      bm.setMatrixAt(i, _tm4);
    }
    tm.instanceMatrix.needsUpdate = true; bm.instanceMatrix.needsUpdate = true; if (bm.instanceColor) bm.instanceColor.needsUpdate = true;
    tm.computeBoundingSphere(); bm.computeBoundingSphere();
  }
  const _cc = new THREE.Color();
  // ---------- השובל ----------
  let wakes = null, lastNow = 0; const wakeDir = new THREE.Vector3();
  function feedWakes() {
    if (!wakes) return;
    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i];
      if (sh.shut || (!sh.obj.visible && sh.phases[sh.ph].kind === 'away')) continue;
      if ((sh.vs || 0) > 0.6) wakes.feed(i, sh.x, sh.z, sh.h, sh.vs, sh.obj.userData.info.B / 2, sh.L);
    }
    // הסירה של השחקן
    try {
      const Pl = ctx.api('player');
      if (Pl && Pl.mode && Pl.mode() === 'drive') {
        const vid = Pl.vehicle ? Pl.vehicle() : null;
        if (vid !== wakeVid) { wakeVid = vid; wakeBoat = null; const g = vid ? ctx.api('vehicles').get(vid) : null; if (g && /boat|yacht/.test(g.type)) { const sp = ctx.api('vehicles').spec(g.type) || {}; wakeBoat = { L: sp.len || 6, B: sp.w || 2.5 }; } }
        if (wakeBoat) {
          const p = Pl.position();
          if (p && Number.isFinite(p.x) && isWater(p.x, p.z)) {
            const dx = p.x - (wakeP.x ?? p.x), dz = p.z - (wakeP.z ?? p.z), d = Math.hypot(dx, dz);
            if (d > 0.05) wakeP.h = Math.atan2(dx, -dz);
            const dtw = Math.max(1e-3, E.now() - (wakeP.t || 0));
            const v = Math.min(40, d / dtw);
            wakeP.x = p.x; wakeP.z = p.z; wakeP.t = E.now();
            if (d < 30) wakes.feed('player', p.x, p.z, wakeP.h || 0, v, wakeBoat.B / 2, wakeBoat.L);
          }
        }
      }
    } catch { /* מתעלמים */ }
  }
  let wakeVid = null, wakeBoat = null;
  const wakeP = { x: null, z: null, h: 0, t: 0 };
  // ---------- הסירה של השחקן לפני אונייה: צפירה, האטה ועצירה ----------
  // שומרים מרחק לפי המהירות; נוגעים — עומדים. אחרי 12 שנ' (מי שחונה בדרך) ממשיכים לאט, והחרטום מזיז אותו הצידה (vehicles hitShips)
  const pb = { on: false, anch: false, vid: null, boat: false, x: 0, z: 0, len: 6 }, _pb = {};
  // דיג מהסירה: השחקן על הסיפון ולא נוהג — הסירה שמתחתיו (נקודות הדיג רחוקות מהנתיבים, אבל עם ההגה עוגנים בכל מקום)
  let deckT = 0;
  function readDeck(dt) {
    if ((deckT -= dt) > 0) return; deckT = 0.5; pb.on = false; pb.anch = false;
    const Pl = ctx.api('player'), V = ctx.api('vehicles'), p = Pl && Pl.position ? Pl.position() : null;
    if (!p || !V.nearest || !Number.isFinite(p.x) || !isWater(p.x, p.z)) return;
    const id = V.nearest(p.x, p.z, 9, (o) => { const s = V.spec(o.type); return !!s && s.kind === 'boat'; }), g = id && V.get(id);
    if (g) { pb.on = pb.anch = true; pb.x = g.x; pb.z = g.z; pb.len = V.spec(g.type).len || 6; }
  }
  function readBoat(dt) {
    const Pl = ctx.api('player'), vid = Pl && Pl.mode && Pl.mode() === 'drive' && Pl.vehicle ? Pl.vehicle() : null;
    if (vid !== pb.vid) { pb.vid = vid; const V = ctx.api('vehicles'), g = vid ? V.get(vid) : null, sp = g && V.spec ? V.spec(g.type) : null; pb.boat = !!sp && sp.kind === 'boat'; pb.len = (sp && sp.len) || 6; }
    if (vid == null) { readDeck(dt); return; }
    pb.anch = false; pb.on = pb.boat; if (!pb.on) return;
    const p = Pl.positionInto ? Pl.positionInto(_pb) : Pl.position(); pb.x = p.x; pb.z = p.z;
  }
  function yieldK(sh, v, dt) {
    let want = 1;
    const dx = pb.x - sh.x, dz = pb.z - sh.z;
    if (pb.on && Math.abs(dx) < 260 && Math.abs(dz) < 260) {
      const c = Math.cos(sh.h), s = Math.sin(sh.h), side = Math.abs(dx * c + dz * s), al = dx * s - dz * c, hb = sh.obj.userData.info.B / 2, half = sh.L / 2;
      const free = al - half - pb.len * 0.6, look = 12 + v * 5;
      if (al > sh.L * 0.3 && free < look && side < hb + 3) want = Math.max(0, Math.min(1, (free - 3) / look));
      else if (side < hb + pb.len * 0.5 + 0.6 && Math.abs(al) < half + pb.len * 0.5 + 0.6) want = 0; // צמודה לדופן (אולי בין האונייה לרציף)
    }
    if (want < 1 && !(sh.honkT > 0)) { sh.honkT = 14; const A = ctx.api('audio'); if (A && A.play) A.play('horn', { x: sh.x, z: sh.z, y: 6, volume: 1, rate: 0.55 }); }
    if (sh.honkT > 0) sh.honkT -= dt;
    if (want < 0.3) sh.yT = (sh.yT || 0) + dt; else if (want === 1) sh.yT = Math.max(0, (sh.yT || 0) - dt * 2);
    if (sh.yT > (pb.anch ? 90 : 12)) want = Math.max(want, 0.2);
    const k = sh.yk ?? 1; sh.yk = want < k ? Math.max(want, k - 0.8 * dt) : Math.min(want, k + 0.25 * dt);
    return sh.yk;
  }
  function updateShips(dt) {
    readBoat(dt);
    let docked = false, dockT = 0;
    HARBOR.req = null; HARBOR.passing = false;
    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i];
      const ph = sh.phases[sh.ph];
      if (ph.kind === 'follow') { updateFollower(sh, dt); continue; }
      if (ph.kind !== 'move') {
        sh.vs = 0;
        sh.t += dt;
        if (ph.cranes && sh.t < ph.t - 50) { docked = true; dockT = sh.t; }
        if (sh.t >= ph.t) { sh.ph = (sh.ph + 1) % sh.phases.length; sh.s = 0; sh.t = 0; }
        continue;
      }
      let v = ph.v;
      const rem = ph.path.L - sh.s;
      if (ph.slow) v = Math.min(v, 0.8 + rem * 0.04);
      if (sh.s < 60 && sh.ph > 0) v = Math.min(v, 1 + sh.s * 0.08);
      if (ph.unberth && ph.gateS > 0 && sh.s < ph.gateS - sh.L / 2 - 40) v = Math.min(v, 3.2); // הגוררות מסובבות אותה לאט באגן
      if (ph.gateS > 0 && HARBOR.built) v = gateSpeed(sh, ph, v);
      v *= yieldK(sh, v, dt);
      sh.vs = v;
      sh.s += v * dt;
      if (sh.s >= ph.path.L) { sh.ph = (sh.ph + 1) % sh.phases.length; sh.s = 0; sh.t = 0; sh.vs = 0; if (sh.phases[sh.ph].kind === 'dock' && (sh.kind === 'container' || sh.kind === 'tanker')) ctx.emit('port:ship', { name: sh.name, kind: sh.kind }); }
    }
    PORT.docked = docked; PORT.dockT = dockT;
  }
  function placeShips(alpha) {
    const t = E.now();
    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i];
      const ph = sh.phases[sh.ph];
      const o = sh.obj;
      if (ph.kind === 'away' || sh.shut) { o.visible = false; continue; }
      o.visible = true;
      let h;
      if (ph.kind === 'follow') {
        _q.x = sh.x; _q.z = sh.z; h = sh.h;
      } else if (ph.kind === 'dock') {
        // ברציף: מסתובבים לאט לכיוון היציאה הבאה (רק אחרי שהעגורנים סיימו — ברבע האחרון, עם הגוררות)
        const prev = sh.phases[(sh.ph + sh.phases.length - 1) % sh.phases.length], next = sh.phases[(sh.ph + 1) % sh.phases.length];
        samplePath(prev.path, prev.path.L, _q);
        const h0 = _q.h;
        const nx = next.path && !(next.gateS > 0) ? samplePath(next.path, 1, _ah).h : h0;
        const f = Math.max(0, Math.min(1, (sh.t - ph.t * 0.75) / Math.max(1, ph.t * 0.25)));
        const d = Math.atan2(Math.sin(nx - h0), Math.cos(nx - h0));
        h = h0 + d * (f * f * (3 - 2 * f));
        samplePath(prev.path, prev.path.L, _q);
      } else {
        const sS = Math.min(ph.path.L, sh.s + (sh.vs || 0) * alpha * STEP_S);
        samplePath(ph.path, sS, _q); h = samplePath(ph.path, sS + Math.max(25, sh.L * 0.3), _ah).h; h = _q.h + Math.atan2(Math.sin(h - _q.h), Math.cos(h - _q.h)) * 0.5;
        // (r4-bridges) יציאה מהרציף: נמשכת הצידה ומסתובבת בהדרגה באמצע האגן
        if (ph.unberth && ph.gateS > 0 && sS < ph.gateS - sh.L / 2 - 30) { const prev = sh.phases[(sh.ph + sh.phases.length - 2) % sh.phases.length], h0 = samplePath(prev.path, prev.path.L, _ah).h; h = h0 + Math.atan2(Math.sin(h - h0), Math.cos(h - h0)) * unberthTurn(sS, ph.gateS - sh.L / 2 - 30); }
      }
      sh.x = _q.x; sh.z = _q.z; sh.h = h;
      const big = Math.min(1, 30 / Math.max(6, sh.L)); // אוניות גדולות מתנדנדות פחות
      o.position.set(_q.x, Math.sin(t * 0.7 + i) * 0.25 * big + 0.05, _q.z);
      o.rotation.set(Math.sin(t * 0.5 + i * 2) * 0.02 * big, -h, Math.sin(t * 0.6 + i) * 0.05 * big, 'YXZ');
    }
  }

  // ---------- השכבה הרחוקה (low): קרונות ואוניות רחוקים — מופע ב-farcars (גוף + חלונות בקריאה אחת לכולם) ----------
  // הקרובים (עד FAR_T מ' מהמצלמה, היסטרזיס) — כמו קודם: גוף וזכוכית נפרדים. רק הציור משתנה, לא התנועה.
  const FAR_T = [60, 52];
  const farObjs = [];
  const farShapes = new Map(); // farParts → מזהה הצורה
  const _mw = new THREE.Matrix4();
  // grp: [גוף, זכוכית] (קרון, אונייה) — מוסתר כולו כשרחוק. מטוס: גוף, כן נסע ואורות ניווט (מוארים) — מוסתרים בנפרד;
  // ההבזק (strobe) נשאר
  function farReg(grp, plane = false) {
    const F = E.far;
    const u = grp.userData;
    u.farId = -1; u.far = false; u.farHide = null; u.farShow = null;
    if (!F) return;
    const body = grp.children[0];
    if (!body || !body.isMesh) return;
    if (u.farParts) {
      // גרסה מיוחדת למרחק (train_mesh.js / רכבת המשא): צורה אחת לכל סוג, גם כשיש כמה קרונות ממנו
      // (farParts2 — מצב שני, למשל קרון משא בלי המכולה: train.js בוחר farId1 / farId2)
      if (!farShapes.has(u.farParts)) farShapes.set(u.farParts, F.shape(u.farParts));
      u.farId = u.farId1 = farShapes.get(u.farParts);
      if (u.farParts2) u.farId2 = F.shape(u.farParts2);
    } else if (plane) {
      const gear = u.gear || null, nav = grp.children.find((c) => c.isMesh && c !== body && c !== gear && c !== u.strobe) || null;
      u.farId = F.shape([{ g: body.geometry }, gear ? { g: gear.geometry } : null, nav ? { g: nav.geometry, glow: 4 } : null]);
      u.farHide = [body, gear, nav].filter(Boolean);
      u.farShow = [body, nav].filter(Boolean);
    } else {
      const glass = u.farGlass ? { geometry: u.farGlass, isMesh: true } : grp.children[1];
      u.farId = F.shape([{ g: u.farBody || body.geometry }, glass && glass.isMesh ? { g: glass.geometry, glass: true, glow: 3 } : null]);
    }
    if (u.farId >= 0) farObjs.push(grp);
  }
  function placeFar() {
    const F = E.far;
    const cam = F ? F.camera() : null;
    const on = !!cam && F.lowQ();
    // (group לא זז — matrixWorld שלו מהציור הקודם)
    for (let i = 0; i < farObjs.length; i++) {
      const o = farObjs[i], u = o.userData;
      let far = false;
      if (on && o.visible && !u.noFar) { // noFar — מוסתר לתמיד מבחוץ (מטוסי השדה הישנים — airport/index.js)
        const lim = (u.far ? FAR_T[1] : FAR_T[0]) + (u.farR || 0); // farR — אוניות גדולות: השם, הדגל והלוגואים נראים מרחוק יותר
        far = o.position.distanceToSquared(cam.position) > lim * lim;
        if (far) {
          o.updateMatrix();
          _mw.multiplyMatrices(group.matrixWorld, o.matrix);
          far = F.put(u.farId, _mw);
          if (far) { if (u.farHide) for (let k = 0; k < u.farHide.length; k++) u.farHide[k].visible = false; else o.visible = false; }
        }
      }
      // חזרה מהשכבה: מטוס — הגוף והאורות (הכן — לפי placePlanes בכל פריים)
      if (!far && u.far && u.farShow) for (let k = 0; k < u.farShow.length; k++) u.farShow[k].visible = true;
      u.far = far;
    }
  }

  // ---------- לילה: חלונות ואורות ----------
  function updateNight() {
    const R = ctx.api('render');
    const n = R && R.isNight && R.isNight() ? 1 : 0;
    if (n === night) return;
    night = n;
    for (let i = 0; i < mats.length; i++) { const m = mats[i]; if (m.userData.glow) { m.emissiveIntensity = n ? 1.6 : 0.04; m.color.setHex(n ? 0x2a2418 : 0x0f161d); } }
    if (atlas) atlas.night(n);
    if (wakes) wakes.night(n);
    if (marinaGlass) marinaGlass.material.emissiveIntensity = n ? 1.8 : 0.05;
  }

  const cOut = { buses: 0, trains: 0, planes: null, ships: 0 };
  // ---------- הקמה ----------
  yield; buildLines();
  yield; try { buildTrain(); } catch (e) { ctx.warn('הרכבת לא נבנתה: ' + e.message); }
  yield; try { buildPlanes(); } catch (e) { ctx.warn('המטוסים לא נבנו: ' + e.message); }
  yield; try { buildShips(); markGates(); } catch (e) { ctx.warn('האוניות לא נבנו: ' + e.message); }
  yield; try { buildMarina(); } catch (e) { ctx.warn('המרינה לא נבנתה: ' + e.message); }
  yield; try { wakes = createWakes(group); } catch (e) { ctx.warn('השובל לא נבנה: ' + e.message); }

  return {
    railSkip(sec, focus) { if (trains2) for (let t = Math.min(sec, 240); t > 0; t -= 0.25) trains2.update(0.25, focus); },
    update(dt, focus) {
      updateBuses(dt, focus);
      updateTrain(dt, focus);
      updatePlanes(dt);
      brandCircuit(dt);
      updateShips(dt);
      updateTrucks(dt);
    },
    frame(alpha, real) {
      frameN++;
      if (frameN % 30 === 1) updateNight();
      const a = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 0;
      placeTrain(a);
      placePlanes(real, a);
      placeShips(a);
      uTime.value = E.now();
      try { let cp0 = null; try { const c = ctx.api('render').camera(); cp0 = c ? c.position : null; } catch { /* */ } placeTrucks(cp0); } catch (e) { ctx.warn('משאיות הנמל: ' + e.message + ' ' + (e.stack || '').split('\n')[1]); trk = null; }
      if (wakes) { const nw = E.now(); const dtw = Math.min(0.2, Math.max(0, nw - lastNow)); lastNow = nw; if (frameN % 2 === 0) { try { feedWakes(); } catch (e) { ctx.warn('שובל feed: ' + e.message); } } let cp = null; try { const c = ctx.api('render').camera(); if (c) { cp = c.position; c.getWorldDirection(wakeDir); } } catch { /* */ } marinaLod(cp); try { wakes.frame(dtw, cp, cp ? wakeDir : null); } catch (e) { ctx.warn('שובל: ' + e.message); wakes.mesh.visible = false; } }
      if (frameN % 60 === 7 && !logosState) { try { const c = ctx.api('render').camera(); if (c && Math.abs(c.position.x - 1200) + Math.abs(c.position.z - 2760) < 1600) loadLogos(); } catch { /* מתעלמים */ } }
      placeFar();
      if (atlas) atlas.pump(); // לוגואי המטען — רצועה בפריים
    },
    busAcc,
    onDrop(a) { const b = a.bus; if (b && b.agent === a) { b.agent = null; b.cool = 3; } },
    // planes: מיקומים (לקול: רעש סילון ודופלר) — [{id, x, y, z, vx, vy, vz, phase}], phase: taxi|takeoff|climb|approach|landing|parked
    // סירה קשורה (תפאורת המרינה) בנקודה הזאת, עם שוליים
    mooredAt(x, z, pad = 0.4) { for (const b of moored) { if (!b[6]) continue; const dx = x - b[0], dz = z - b[1]; if (Math.abs(dx * b[2] + dz * b[3]) < b[4] + pad && Math.abs(dx * b[3] - dz * b[2]) < b[5] + pad) return true; } return false; },
    counts() { cOut.buses = vbus.length; cOut.trains = trains2 ? trains2.count() : train ? 1 : 0; cOut.planes = planeStates(); cOut.ships = ships.length; return cOut; },
    snapshot() {
      return {
        buses: vbus.map((b) => ({ line: b.line.id, s: Math.round(b.s), real: !!b.agent, dwell: b.dwell > 0 })),
        train: trains2 ? trains2.snapshot()[0] : train ? { s: Math.round(train.s), v: Math.round(train.v * 10) / 10, next: train.stations[train.next] ? train.stations[train.next].id : null } : null,
        trains: trains2 ? trains2.snapshot() : null,
        freight: trains2 ? trains2.freightSnapshot() : null,
        planes: planes.map((p) => p.phases[p.ph].kind),
        ships: ships.map((s) => s.phases[s.ph].kind),
        fleet: ships.map((s) => ({ kind: s.kind, name: s.name, ph: s.phases[s.ph].kind, x: Math.round(s.x), z: Math.round(s.z), busy: !!s.busy })),
        marina: marinaInfo,
        wakes: wakes ? wakes.count() : 0,
        trucks: trk ? { n: trk.T.filter((t) => t.st !== 'gone').length, loaded: trk.T.filter((t) => t.box >= 0).length, picked: trk.picked, stops: trk.stops.length, at: ctx.test ? trk.T.filter((t) => t.st !== 'gone').map((t) => { samplePath(trk.path, t.s, _q); return { x: _q.x, z: _q.z, h: _q.h }; }) : undefined } : null,
        port: { docked: PORT.docked, dockT: Math.round(PORT.dockT), lifts: PORT.lifts, craneMoves: PORT.craneMoves, logos: logosState, logosN },
      };
    },
    dispose() {
      if (wakes) wakes.dispose();
      if (trains2) trains2.dispose();
      root.remove(group);
      group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      for (const m of mats) m.dispose();
    },
    lines, vbus,
    fillPlanes() { for (const f of lazy) f(); lazy.length = 0; },
    rail: () => trains2,
    fleet: () => ships,
    // סערה (m23): כלי השיט האלה לא יוצאים — לא מצוירים (גם לא בשכבה הרחוקה), לא חוסמים את הסירה ולא משאירים שובל
    shut(names, on) { for (const sh of ships) if (names.includes(sh.name)) { sh.shut = !!on; if (on) sh.obj.visible = false; } },
    // האוניות במרחק ≤ r (מהדופן) — נוספות ל-out: {x,z,heading,len,w,v} — לסירה של השחקן האונייה היא קיר שזז (vehicles hitShips)
    shipsNear(x, z, r, out) {
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i]; if (sh.shut || sh.phases[sh.ph].kind === 'away') continue;
        const R = r + sh.L / 2; if (Math.abs(sh.x - x) > R || Math.abs(sh.z - z) > R) continue;
        const e = sh.near || (sh.near = { x: 0, z: 0, heading: 0, len: sh.L, w: sh.obj.userData.info.B, v: 0 });
        e.kind = sh.kind; e.x = sh.x; e.z = sh.z; e.heading = sh.h; e.v = sh.vs || 0; out.push(e);
      }
      return out;
    },
  };
}
