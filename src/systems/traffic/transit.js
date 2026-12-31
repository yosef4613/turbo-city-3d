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
import { createPort } from '../port/index.js';
import { isWater, heightAt } from '../../shared/terrain.js';
import { createFleet } from '../port/fleet.js';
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
  const mats = [];
  let night = -1;
  let frameN = 0, realDt = 0;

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
    if (trains2) { trains2.place(alpha, realDt); return; }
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

  // ---------- אוניות: הדגם של כל אונייה (ships_q.js). לוח התנועה, הנתיבים, העגינה והגוררות — systems/port/fleet.js ----------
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
    grp.userData.farR = Math.max(q.L * 2, { police: 330, fire: 260, sloop: 90, mega: 160 }[kind] || 0); // (הפנסים המהבהבים והסילונים — רק בקרובה)
    grp.userData.liveSlots = q.stows; // אוניות המכולות: המקומות של המכולות החיות (docs/v2/r5-port.md)
    if (q.flash) { grp.userData.flash = q.flash; body.geometry.setDrawRange(0, q.flash[1]); }
    if (q.L < 25) body.castShadow = false;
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
  const fleet = createFleet({ cfg, world, isWater, now: () => E.now(), yieldK, docked: (sh) => { if (sh.kind === 'container' || sh.kind === 'tanker') ctx.emit('port:ship', { name: sh.name, kind: sh.kind }); }, mesh(kind, name, liv) { const obj = shipMesh(kind, name, liv); group.add(obj); farReg(obj); return { obj, L: obj.userData.info.L, B: obj.userData.info.B }; } });
  const ships = fleet.ships;
  // הפנסים הכחולים: שתי קבוצות שמתחלפות (drawRange) — בלי חומר נוסף
  function flashLamps() { const f = Math.floor(E.now() * 4) & 1; for (let i = 0; i < ships.length; i++) { const u = ships[i].obj.userData; if (u.flash && u.flashOn !== f) { u.flashOn = f; const g = ships[i].obj.children[0].geometry; if (f) g.setDrawRange(u.flash[0], u.flash[2] - u.flash[0]); else g.setDrawRange(0, u.flash[1]); } } }
  // ---------- המרינה: סירות קשורות לרציפים (pier_*), מצופים בכניסה למרינה ובתעלת הנמל, ומתנדנדות בשיידר ----------
  const uTime = { value: 0 };
  let marina = null, marinaGlass = null, marinaFar = null, marinaInfo = null;
  let moored = [];
  // מקרוב (עד ~450 מ' מהמרכז) — הסירות המפורטות והחלונות; רחוק יותר — הגרסה הפשוטה (אותו נדנוד); מעבר ל-2.5 ק"מ — כלום
  function marinaLod(cp) {
    if (!marina || !cp) return;
    const d = Math.hypot(cp.x - marinaInfo.cx, cp.z - marinaInfo.cz);
    const near = d < (marinaGlass.visible ? 480 : 440);
    // r5-boats: מזח רחוק מ-100 מ' — הגרסה הפשוטה. הקרובים הם תמיד רצף: מהראשון (עם המצופים) או עד האחרון
    const Z = marinaInfo.piers, R = marinaInfo.ranges, n = Z.length;
    let a = 0, b = near ? n : 0; // המזחים המפורטים: [a, b)
    if (near) {
      const close = (z) => Math.hypot(Math.max(840 - cp.x, 0, cp.x - 936), z - cp.z) < 100;
      while (b > 0 && !close(Z[b - 1])) b--;
      if (b === n) while (a < n && !close(Z[a])) a++;
    }
    const pre = a === 0, s = R.body, f = R.far, n0 = pre ? 0 : s[a + 1], n1 = b ? s[b + 1] : 0;
    marina.geometry.setDrawRange(n0, Math.max(0, n1 - n0));
    if (pre) { const q = b ? f[b + 1] : 0; marinaFar.geometry.setDrawRange(q, f[n + 1] - q); } else marinaFar.geometry.setDrawRange(0, f[a + 1]);
    marina.visible = n1 > n0; marinaGlass.visible = near; marinaFar.visible = d < 1300 && marinaFar.geometry.drawRange.count > 0;
  }
  // r6-moored: כל סירה במרינה — רישום עם הסוג של הרכב שמתחלף בה ועם הקודקודים שלה בשלוש הרשתות; והרציפים ושובר הגלים כמכשולים לשיט
  const MOOR_V = { motor: 'boat_m600', console: 'boat_f600', sport: 'boat_f740', speed: 'boat_m650', rent: 'boat_m600', cruiser: 'boat_y46', sail: 'boat_s720', jetski: 'boat_j110', yacht: 'boat_y60' };
  function registerMoored(B, P) {
    B.stows.forEach((s, i) => {
      const id = 'mar' + i, m = B.moored[i];
      addMooring({ id, type: MOOR_V[s.t], color: s.liv.hull, stripe: s.liv.stripe, x: s.x, z: s.z, h: s.h, L: s.L, B: s.B, spot: m });
      for (const [k, it, g] of [['body', s.bodyI, B.body], ['glass', s.glassI, B.glass], ['far', s.farI, B.far]]) moorPart(id, k, g, it.from, it.from + it.g.attributes.position.count);
    });
    for (const [i, p] of P.entries()) addPier('mar-pier' + i, p.poly, 1.2);
    for (const a of world.areas) if (a.kind === 'breakwater' && a.poly && a.poly.length > 2) addPier('mar-' + a.id, a.poly, 1.2);
  }
  function buildMarina() {
    const piers = ((world && world.areas) || []).filter((a) => a.kind === 'pier' && /^pier_/.test(a.id) && a.poly && a.poly.length >= 4);
    if (!piers.length) return;
    const zs = piers.map((p) => (p.poly[0][1] + p.poly[2][1]) / 2), zMax = Math.max(...zs);
    // r5-boats: pier_0 — חנות הסירות והמעגן של השחקן (סירות אמיתיות, boats/berths.js); בצד הצפוני של pier_1 רק סירות קצרות, כדי שהיאכטות יצאו
    const P = piers.filter((p) => p.id !== 'pier_0').map((p) => {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [x, z] of p.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const along = x1 - x0 >= z1 - z0, cz = (z0 + z1) / 2, cx = (x0 + x1) / 2;
      const a = along ? [x0, cz] : [cx, z0], b = along ? [x1, cz] : [cx, z1];
      return { a, b, hw: (along ? z1 - z0 : x1 - x0) / 2, wide: cz === zMax ? 1 : 0, short: -1 }; // short (r6-moored) — מול צד עם סירות עד 15 מ' קשורות רק קצרות: בין שני מזחים נשאר מקום לצאת
    });
    let seed = 7310;
    const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const buoys = [];
    // תעלת הכניסה לנמל (נכנסים מזרחה: אדום משמאל — צפון, ירוק מימין — דרום)
    for (const x of [760, 860, 960, 1060]) { const zc = x < 1000 ? 2900 : 2880; buoys.push([x, zc - 48, 'red'], [x, zc + 48, 'green']); }
    // שני קצות שובר הגלים של המרינה, ומצוף צהוב בין הרציפים
    for (const [x, z, c] of [[786, 1012, 'red'], [812, 1012, 'green'], [803, 1206, 'red'], [803, 1220, 'green'], [930, 1118, 'yellow'], [930, 1162, 'yellow']]) buoys.push([x, z, c]);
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
    marinaInfo = { boats: B.boats, buoys: B.buoys, cx: B.cx, cz: B.cz, ranges: B.ranges, piers: P.map((p) => p.a[1]) };
    moored = B.moored;
    registerMoored(B, piers);
  }
  // סירת הכיבוי בהדגמה: שלושה סילונים (חרטום, גג, מגדל) — ברשת של השובל. [z מקומי, גובה, זווית מהחרטום, מהירות, זווית מעל האופק]
  const JET = [[-11, 5, -0.62, 23, 0.86], [-3.7, 8.1, 0.75, 19, 0.95], [6.6, 6.4, 2.45, 20, 0.9]];
  function feedJets(cp) {
    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i];
      if (!(sh.jet > 0.02) || (cp && Math.abs(sh.x - cp.x) + Math.abs(sh.z - cp.z) > 1800)) continue;
      const sx = Math.sin(sh.h), sz = -Math.cos(sh.h);
      for (let j = 0; j < JET.length; j++) { const q = JET[j]; wakes.jet(j, sh.x - sx * q[0], q[1], sh.z - sz * q[0], sh.h + q[2], q[3] * (0.35 + 0.65 * sh.jet), q[4], Math.min(1, sh.jet * 1.5)); }
    }
  }
  // ---------- השובל ----------
  let wakes = null, lastNow = 0; const wakeDir = new THREE.Vector3();
  function feedWakes() {
    if (!wakes) return;
    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i];
      if (sh.shut || sh.phases[sh.ph].kind === 'away') continue;
      if ((sh.vs || 0) > 0.6) wakes.feed(i, sh.x, sh.z, sh.h, sh.vs, sh.obj.userData.info.B / 2, sh.L);
    }
    try { const M = ctx.api('boats').moving() || []; for (let i = 0; i < M.length; i++) wakes.feed(M[i].id, M[i].x, M[i].z, M[i].h, M[i].v, M[i].B / 2, M[i].L); } catch { /* r5-boats: סירה עם סקיפר */ }
    // הסירה של השחקן
    try {
      const Pl = ctx.api('player');
      if (Pl && Pl.mode && Pl.mode() === 'drive') {
        const vid = Pl.vehicle ? Pl.vehicle() : null;
        if (vid !== wakeVid) { wakeVid = vid; wakeBoat = null; const g = vid ? ctx.api('vehicles').get(vid) : null; if (g && /boat|yacht/.test(g.type)) { const sp = ctx.api('vehicles').spec(g.type) || {}; wakeBoat = { L: sp.len || 6, B: sp.w || 2.5 }; } else if (g) { const sp = ctx.api('vehicles').air.spec(g.type); if (sp && sp.amph) wakeBoat = { L: 6.2, B: 1.5, amph: true }; } }
        if (wakeBoat && (!wakeBoat.amph || ctx.api('vehicles').air.afloat(vid))) { // r9-planes: מטוס ים — רק כשהוא על המים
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
    if (vid !== pb.vid) { pb.vid = vid; const V = ctx.api('vehicles'), g = vid ? V.get(vid) : null, sp = g && V.spec ? V.spec(g.type) : null; pb.boat = !!sp && sp.kind === 'boat'; pb.sea = g && sp && sp.kind === 'air' ? !!(V.air.spec(g.type) || {}).amph : false; pb.len = (sp && sp.len) || 6; }
    if (vid == null) { readDeck(dt); return; }
    pb.anch = false; pb.on = pb.boat || (pb.sea && ctx.api('vehicles').air.afloat(vid)); if (!pb.on) return;
    const p = Pl.positionInto ? Pl.positionInto(_pb) : Pl.position(); pb.x = p.x; pb.z = p.z;
  }
  function yieldK(sh, v, dt) {
    let want = 1;
    const dx = pb.x - sh.x, dz = pb.z - sh.z;
    if (pb.on && Math.abs(dx) < 260 && Math.abs(dz) < 260) {
      const c = Math.cos(sh.h), s = Math.sin(sh.h), side = Math.abs(dx * c + dz * s), al = (dx * s - dz * c) * (sh.phases[sh.ph].astern ? -1 : 1), hb = sh.obj.userData.info.B / 2, half = sh.L / 2;
      const free = al - half - pb.len * 0.6, look = 12 + v * 5;
      if (al > sh.L * 0.3 && free < look && side < hb + 3) want = Math.max(0, Math.min(1, (free - 3) / look));
      else if (side < hb + pb.len * 0.5 + 0.6 && Math.abs(al) < half + pb.len * 0.5 + 0.6) want = 0; // צמודה לדופן (אולי בין האונייה לרציף)
    }
    if (want < 1 && !(sh.honkT > 0)) { sh.honkT = 14; const A = ctx.api('audio'); if (A && A.play) A.play('horn', { x: sh.x, z: sh.z, y: 6, volume: 1, rate: 0.55 }); }
    if (sh.honkT > 0) sh.honkT -= dt;
    if (want < 0.12) sh.yT = (sh.yT || 0) + dt; /* סופרים מרגע שהיא כמעט עומדת, ולא מתחילת ההאטה */ else if (want === 1) sh.yT = Math.max(0, (sh.yT || 0) - dt * 2);
    if (sh.yT > (pb.anch ? 90 : 12)) want = Math.max(want, 0.2);
    const k = sh.yk ?? 1; sh.yk = want < k ? Math.max(want, k - 0.8 * dt) : Math.min(want, k + 0.25 * dt);
    return sh.yk;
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
    const on = !!cam && F.lowQ(), on2 = !!cam && !on; // r7-trains: ברמות הגבוהות — רק קרונות רכבת (farAll), מ-120 מ'
    // (group לא זז — matrixWorld שלו מהציור הקודם)
    for (let i = 0; i < farObjs.length; i++) {
      const o = farObjs[i], u = o.userData;
      let far = false;
      if ((on || (on2 && u.farAll)) && o.visible && !u.noFar) { // noFar — מוסתר לתמיד מבחוץ (מטוסי השדה הישנים — airport/index.js)
        const lim = (u.far ? FAR_T[1] : FAR_T[0]) + (u.farR || 0) + (on2 ? 62 : 0); // farR — אוניות גדולות: השם, הדגל והלוגואים נראים מרחוק יותר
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

  const camPos = () => { try { const c = ctx.api('render').camera(); return c ? c.position : null; } catch { return null; } };
  const cOut = { buses: 0, trains: 0, planes: null, ships: 0 };
  // ---------- הקמה ----------
  yield; buildLines();
  yield; try { buildTrain(); } catch (e) { ctx.warn('הרכבת לא נבנתה: ' + e.message); }
  yield; try { buildPlanes(); } catch (e) { ctx.warn('המטוסים לא נבנו: ' + e.message); }
  yield; try { yield* fleet.build(); } catch (e) { ctx.warn('האוניות לא נבנו: ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
  yield; try { buildMarina(); } catch (e) { ctx.warn('המרינה לא נבנתה: ' + e.message); }
  yield; try { wakes = createWakes(group); } catch (e) { ctx.warn('השובל לא נבנה: ' + e.message); }

  // ---------- הנמל (systems/port): פנקס המכולות, הגוררים, מנופי החצר, משאיות הכביש והרכבת ----------
  // אונייה עד 200 מ' מהשחקן — הצי כל צעד שני; אחרת כל חמישי (12 בשנייה), והציור ממשיך אותן לפי המהירות (r8-light)
  const shipNear = () => { for (const sh of PORT.fleet || []) if ((sh.x - focus.x) ** 2 + (sh.z - focus.z) ** 2 < 200 * 200) return true; return false; };
  let port = null, fleetN = 23, fleetT = 0; // fleetN 23 (הקצב הנמוך ביותר פחות 1) — הצעד הראשון מחשב מיד איזו אונייה ברציף
  const portFail = (e) => { ctx.warn('הנמל: ' + e.message + ' ' + (e.stack || '').split('\n')[1]); port = null; };
  yield; try { port = createPort(E, group, trains2 ? trains2.freight : null); } catch (e) { portFail(e); }

  return {
    railSkip(sec, focus) { if (trains2) for (let t = Math.min(sec, 240); t > 0; t -= 0.25) trains2.update(0.25, focus); },
    update(dt, focus) {
      updateBuses(dt, focus);
      updateTrain(dt, focus);
      updatePlanes(dt);
      brandCircuit(dt);
      readBoat(dt);
      // הצי: צעד אחד מכל 2 ליד הנמל, ומכל 24 מעל 750 מ'. הציור ממשיך את האוניות לפי המהירות (fleetN).
      // כל צעד — רק כשהשחקן על המעבורת או בסירה (האונייה היא קיר שזז)
      fleetN++; fleetT += dt;
      const f2 = (focus.x - 950) ** 2 + (focus.z - 2750) ** 2; if (fleetN >= (f2 > 750 * 750 ? 24 : fleetN >= 2 && shipNear() ? 2 : 5) || PORT.ferry || pb.on) { fleet.update(fleetT, f2 > 750 * 750); fleetN = 0; fleetT = 0; }
      if (port) { try { port.update(dt, focus); } catch (e) { portFail(e); } }
    },
    frame(alpha, real) {
      frameN++; realDt = Math.min(0.1, real || 0);
      if (frameN % 30 === 1) updateNight();
      const a = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 0;
      placeTrain(a);
      placePlanes(real, a);
      fleet.place(a + fleetN, camPos()); flashLamps();
      uTime.value = E.now();
      placeFar();
      if (port) { try { let c = null; try { c = ctx.api('render').camera(); } catch { /* */ } port.frame(c, a, real, night); } catch (e) { portFail(e); } }
      if (wakes) { const nw = E.now(); const dtw = Math.min(0.2, Math.max(0, nw - lastNow)); lastNow = nw; if (frameN % 2 === 0) { try { feedWakes(); } catch (e) { ctx.warn('שובל feed: ' + e.message); } } let cp = null; try { const c = ctx.api('render').camera(); if (c) { cp = c.position; c.getWorldDirection(wakeDir); } } catch { /* */ } marinaLod(cp); try { feedJets(cp); wakes.frame(dtw, cp, cp ? wakeDir : null); } catch (e) { ctx.warn('שובל: ' + e.message); wakes.mesh.visible = false; } }
      if (frameN % 60 === 7 && !logosState) { try { const c = ctx.api('render').camera(); if (c && Math.abs(c.position.x - 1200) + Math.abs(c.position.z - 2760) < 1600) loadLogos(); } catch { /* מתעלמים */ } }
      if (atlas) atlas.pump(); // לוגואי המטען — רצועה בפריים
    },
    busAcc: (a, v, v0, p) => (a.haul ? (port ? port.haulAcc(a, v, v0, p) : 1e9) : busAcc(a, v, v0, p)),
    get port() { return port; },
    onDrop(a) { if (a.haul && port) port.onDrop(a); const b = a.bus; if (b && b.agent === a) { b.agent = null; b.cool = 3; } },
    // planes: מיקומים (לקול: רעש סילון ודופלר) — [{id, x, y, z, vx, vy, vz, phase}], phase: taxi|takeoff|climb|approach|landing|parked
    makeShip: (kind, name, liv) => shipMesh(kind, name, liv), // אונייה לסצנה של סיפור: מי שביקש מזיז ומסיר אותה
    // סירה קשורה (תפאורת המרינה) בנקודה הזאת, עם שוליים
    mooredAt(x, z, pad = 0.4) { for (const b of moored) { if (!b[6]) continue; const dx = x - b[0], dz = z - b[1]; if (Math.abs(dx * b[2] + dz * b[3]) < b[4] + pad && Math.abs(dx * b[3] - dz * b[2]) < b[5] + pad) return true; } return false; },
    counts() { cOut.buses = vbus.length; cOut.trains = trains2 ? trains2.count() : train ? 1 : 0; cOut.planes = planeStates(); cOut.ships = ships.length; return cOut; },
    snapshot() {
      return {
        buses: vbus.map((b) => ({ line: b.line.id, s: Math.round(b.s), real: !!b.agent, type: b.agent ? b.agent.type : null, dwell: b.dwell > 0 })),
        train: trains2 ? trains2.snapshot()[0] : train ? { s: Math.round(train.s), v: Math.round(train.v * 10) / 10, next: train.stations[train.next] ? train.stations[train.next].id : null } : null,
        trains: trains2 ? trains2.snapshot() : null,
        freight: trains2 ? trains2.freightSnapshot() : null,
        planes: planes.map((p) => p.phases[p.ph].kind),
        ships: ships.map((s) => s.phases[s.ph].kind),
        fleet: ships.map((s) => ({ kind: s.kind, name: s.name, ph: s.phases[s.ph].kind, x: Math.round(s.x), z: Math.round(s.z), busy: !!s.busy, h: +s.h.toFixed(2), L: s.L })),
        marina: marinaInfo,
        wakes: wakes ? wakes.count() : 0,
        harbor: port ? port.snapshot() : null, // systems/port
        port: { docked: PORT.docked, dockT: Math.round(PORT.dockT), lifts: PORT.lifts, craneMoves: PORT.craneMoves, ship: PORT.ship ? { kind: PORT.ship.kind, dwell: PORT.ship.dwell, stows: PORT.ship.stows ? PORT.ship.stows.length : 0 } : null, ...fleet.info(), logos: logosState, logosN },
      };
    },
    dispose() {
      if (port) port.dispose();
      fleet.dispose();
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
    // אונייה מהצי יוצאת מהעולם לזמן מה (משימה m31 מציגה אותה בעצמה): עוברת לשלב 'away' שלה. מחזיר אותה ({obj, L…}) או null
    wakeFeed(...a) { if (wakes) wakes.feed(...a); }, // שובל לאונייה של משימה (m31)
    shipAway(kind) { const sh = ships.find((q) => q.kind === kind); if (!sh) return null; const i = sh.phases.findIndex((p) => p.kind === 'away'); if (i >= 0) { sh.ph = i; sh.t = 0; sh.s = 0; } return sh; },
    // סערה (m23): כלי השיט האלה לא יוצאים — לא מצוירים (גם לא בשכבה הרחוקה), לא חוסמים את הסירה ולא משאירים שובל
    shut(names, on) { for (const sh of ships) if (names.includes(sh.name)) { sh.shut = !!on; if (on) sh.obj.visible = false; } },
    // האוניות במרחק ≤ r (מהדופן) — נוספות ל-out: {x,z,heading,len,w,v} — לסירה של השחקן האונייה היא קיר שזז (vehicles hitShips)
    shipsNear(x, z, r, out) {
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i]; const ph = sh.phases[sh.ph]; if (ph.kind === 'away' || sh.hide || sh.shut) continue;
        const R = r + sh.L / 2; if (Math.abs(sh.x - x) > R || Math.abs(sh.z - z) > R) continue;
        const e = sh.near || (sh.near = { x: 0, z: 0, heading: 0, len: sh.L, w: sh.obj.userData.info.B, v: 0 });
        const v = (ph.astern ? -1 : 1) * (sh.vs || 0), go = v * fleetT; // הצי מתקדם פעם בכמה צעדים כשהוא רחוק
        e.kind = sh.kind; e.x = sh.x + Math.sin(sh.h) * go; e.z = sh.z - Math.cos(sh.h) * go; e.heading = sh.h; e.v = v; out.push(e);
      }
      return out;
    },
  };
}
