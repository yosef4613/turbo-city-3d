// תנועה — תחבורה ותפאורה בתנועה:
// · 3 קווי האוטובוס (world.bus): כל אוטובוס "וירטואלי" לאורך הלולאה כל הזמן; ליד השחקן הוא הופך לרכב אמיתי (vehicles.spawn 'bus')
//   שנוהג בגרף הנתיבים לפי המסלול, עוצר בתחנות (transit:arrived), ואפשר לעלות עליו (traffic.boardBus).
// · הרכבת (world.rail): בגרסה 2 — train.js (פרופיל גובה, שתי רכבות בשני הכיוונים, דלתות ונוסעים); בגרסה 1 — כאן.
// · מטוסים (world.paths.planes): נחיתה ← הסעה לשער ← חנייה ← הסעה ← המראה, ומטוס קטן בסיבוב מעל העיר; העטיפות — מהקטלוג של quarry/liveries.
// · אוניות (world.paths.ships) והמעבורת (world.paths.ferry) — מסלולים קבועים, נדנוד קל.
import * as THREE from 'three';
import { createGB, chaikin, makePath, samplePath } from './geo.js';
import { project } from './lanes.js';
import { planeMesh } from './planes_q.js';
import { AIRLINES } from './liveries_q.js';
import { createTrains } from './train.js';

const RAIL_DECK = 9;
const STEP_S = 1 / 60; // צעד הסימולציה (לאינטרפולציה בציור)

const r1 = (x) => Math.round(x * 10) / 10;
export function createTransit(E) {
  const { ctx, cfg, net, world, root, drv } = E;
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
      for (let k = 0; k < n; k++) vbus.push({ line, s: (line.L * (k + 0.37 * li)) / n % line.L, dwell: 0, agent: null, next: 0, cool: 0 });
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
  function updateBuses(dt, focus) {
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
      if (d > 380 || (E.visible(tmp.x, tmp.z) && d < 230 && E.now() > 1)) continue;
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
      const a = E.spawnAt(ln, ls, { type: cfg.bus.type || 'bus', owner: 'bus', route: b.line.route, bus: b, color: 0x2aa6b8 });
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
    if (rail.version === 2 && Array.isArray(rail.y)) { trains2 = createTrains({ ctx, cfg, world, group, farReg, stdMat, glowMat }); return; }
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
  function planeObj(id, liv) {
    let m;
    try { m = planeMesh(id, liv, { lod: true }); } catch { return null; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
    const col = new Float32Array(m.color.length);
    // הצבעים מהמחצבה ב-sRGB → ליניארי
    for (let i = 0; i < col.length; i++) { const c = m.color[i]; col[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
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
        const obj = planeObj(ids[k], liveryFor(k * 3 + 1));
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

  // ---------- אוניות ----------
  function shipMesh(kind) {
    const g = createGB(), w = createGB();
    const grp = new THREE.Group();
    if (kind === 'cargo') {
      const L = 132, B = 21;
      hull(g, L, B, 4.5, 9.5, '#23364A', '#B5523B');
      // מבנה הפיקוד מאחור
      g.box(0, 9.5 + 7, L * 0.36, B * 0.8, 14, 10, '#F4F1EA');
      g.box(0, 9.5 + 14.8, L * 0.36, B * 0.95, 1.6, 7, '#F4F1EA');
      g.box(0, 9.5 + 18, L * 0.42, 2.6, 6, 2.6, '#2F5873');
      for (let i = 0; i < 4; i++) w.box(0, 9.5 + 4 + i * 2.8, L * 0.36 - 5.05, B * 0.7, 1.0, 0.1, '#FFFFFF');
      // מכולות
      const cc = ['#C8312B', '#2F7FD1', '#1F8A70', '#E06A1A', '#F5B700', '#6E1F2B', '#AEB4BA', '#2AA6B8', '#4A4F55'];
      let k = 0;
      for (let z = -L * 0.4; z < L * 0.28; z += 6.4) {
        const rows = 3 + ((k * 7) % 3);
        for (let x = -B / 2 + 1.6; x < B / 2 - 1.4; x += 2.55) {
          const hh = rows - ((k + Math.round(x)) % 2);
          for (let y = 0; y < hh; y++) g.box(x, 9.5 + 1.3 + y * 2.6, z, 2.4, 2.5, 6.0, cc[(k * 3 + y * 5 + Math.round(x * 3)) % cc.length]);
          k++;
        }
      }
    } else if (kind === 'cruise') {
      const L = 165, B = 26;
      hull(g, L, B, 4, 10, '#F1F1EE', '#1E3A5F');
      for (let d = 0; d < 6; d++) {
        const len = L * (0.78 - d * 0.06), z0 = -L * 0.05 + d * 2;
        g.box(0, 10 + 1.5 + d * 3, z0, B * (0.96 - d * 0.05), 3, len, '#F4F1EA');
        for (const sx of [-1, 1]) w.box(sx * (B * (0.96 - d * 0.05)) / 2, 10 + 1.6 + d * 3, z0, 0.12, 1.2, len - 4, '#FFFFFF');
      }
      g.box(0, 10 + 21, L * 0.15, 8, 7, 12, '#1E3A5F');
      g.box(0, 10 + 25.2, L * 0.15, 8.4, 1.4, 12.4, '#C8312B');
    } else if (kind === 'ferry') {
      const L = 46, B = 12;
      hull(g, L, B, 2.2, 4.5, '#F1F1EE', '#2F7FD1');
      g.box(0, 4.5 + 2.2, 0, B * 0.9, 4.4, L * 0.62, '#F4F1EA');
      g.box(0, 4.5 + 5.6, -L * 0.08, B * 0.7, 2.4, L * 0.3, '#F4F1EA');
      g.box(0, 4.5 + 7.2, -L * 0.08, B * 0.75, 0.6, L * 0.32, '#2F7FD1');
      for (const sx of [-1, 1]) w.box(sx * B * 0.45, 4.5 + 2.6, 0, 0.1, 1.3, L * 0.55, '#FFFFFF');
      w.box(0, 4.5 + 5.7, -L * 0.08 - L * 0.15, B * 0.62, 1.1, 0.1, '#FFFFFF');
    } else {
      const L = 15, B = 4.4;
      hull(g, L, B, 1.0, 2.2, '#E9DFC8', '#1F8A70');
      g.box(0, 2.2 + 1.3, L * 0.1, B * 0.6, 2.6, L * 0.25, '#F4F1EA');
      g.box(0, 2.2 + 2.7, L * 0.1, B * 0.66, 0.2, L * 0.28, '#1F8A70');
      g.box(0, 2.2 + 5, -L * 0.18, 0.18, 8, 0.18, '#8E9499');
      g.box(0, 2.2 + 3.6, -L * 0.05, 0.12, 0.12, 6, '#8E9499');
      w.box(0, 2.2 + 1.6, L * 0.1 - L * 0.125, B * 0.5, 0.8, 0.1, '#FFFFFF');
    }
    const body = new THREE.Mesh(g.build(), stdMat({ roughness: 0.6, metalness: 0.1 }));
    body.castShadow = true;
    const glass = new THREE.Mesh(w.build(), glowMat('#FFD9A0'));
    grp.add(body, glass);
    return grp;
  }
  // גוף ספינה: חרטום מחודד ל-‎−Z, קו מים צבעוני
  function hull(g, L, B, draft, top, color, band) {
    const n = 12;
    const poly = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const z = -L / 2 + t * L * 0.28;
      const w = (B / 2) * Math.sqrt(Math.max(0.02, t));
      poly.push([w, z]);
    }
    poly.push([B / 2, L / 2 - 2]);
    poly.push([B / 2 - 1.2, L / 2]);
    poly.push([-B / 2 + 1.2, L / 2]);
    poly.push([-B / 2, L / 2 - 2]);
    for (let i = n; i >= 0; i--) { const [x, z] = poly[i]; if (i < n) poly.push([-x, z]); }
    g.prism(poly, -draft, 1.2, band, band);
    g.prism(poly, 1.2, top, color, '#9C978E');
  }
  function buildShips() {
    const S = (world && world.paths) || {};
    const ships0 = S.ships || [];
    const get = (id) => ships0.find((p) => p.id === id);
    const cin = get('cargo_in'), cout = get('cargo_out'), cr = get('cruise_pass'), fi = get('fishing');
    const mk = (kind, phases) => { const obj = shipMesh(kind); group.add(obj); farReg(obj); const sh = { kind, obj, phases, ph: 0, s: 0, t: 0, h: 0 }; ships.push(sh); return sh; };
    const sp = cfg.ships;
    if (cin && cout) mk('cargo', [
      { kind: 'move', path: makePath(chaikin(cin.pts, 3)), v: sp.cargo, slow: 1 },
      { kind: 'dock', t: 90 },
      { kind: 'move', path: makePath(chaikin(cout.pts, 3)), v: sp.cargo },
      { kind: 'away', t: 140 },
    ]).t = 0;
    if (cr) { const s = mk('cruise', [{ kind: 'move', path: makePath(chaikin(cr.pts, 3)), v: sp.cruise }, { kind: 'away', t: 240 }]); s.s = makePath(chaikin(cr.pts, 3)).L * 0.35; }
    if (fi) mk('fish', [
      { kind: 'move', path: makePath(chaikin(fi.pts, 3)), v: sp.fishing },
      { kind: 'away', t: 120 },
      { kind: 'move', path: makePath(chaikin(fi.pts.slice().reverse(), 3)), v: sp.fishing, slow: 1 },
      { kind: 'dock', t: 80 },
    ]);
    for (const f of S.ferry || []) {
      const P0 = makePath(chaikin(f.pts, 3)), P1 = makePath(chaikin(f.pts.slice().reverse(), 3));
      mk('ferry', [{ kind: 'move', path: P0, v: sp.ferry, slow: 1 }, { kind: 'dock', t: sp.ferryDwell }, { kind: 'move', path: P1, v: sp.ferry, slow: 1 }, { kind: 'dock', t: sp.ferryDwell }]);
    }
  }
  function updateShips(dt) {
    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i];
      const ph = sh.phases[sh.ph];
      if (ph.kind !== 'move') {
        sh.vs = 0;
        sh.t += dt;
        if (sh.t >= ph.t) { sh.ph = (sh.ph + 1) % sh.phases.length; sh.s = 0; sh.t = 0; }
        continue;
      }
      let v = ph.v;
      const rem = ph.path.L - sh.s;
      if (ph.slow) v = Math.min(v, 0.8 + rem * 0.04);
      if (sh.s < 60 && sh.ph > 0) v = Math.min(v, 1 + sh.s * 0.08);
      sh.vs = v;
      sh.s += v * dt;
      if (sh.s >= ph.path.L) { sh.ph = (sh.ph + 1) % sh.phases.length; sh.s = 0; sh.t = 0; sh.vs = 0; }
    }
  }
  function placeShips(alpha) {
    const t = E.now();
    for (let i = 0; i < ships.length; i++) {
      const sh = ships[i];
      const ph = sh.phases[sh.ph];
      const o = sh.obj;
      if (ph.kind === 'away') { o.visible = false; continue; }
      o.visible = true;
      let h;
      if (ph.kind === 'dock') {
        // ברציף: מסתובבים לאט לכיוון היציאה הבאה
        const prev = sh.phases[(sh.ph + sh.phases.length - 1) % sh.phases.length], next = sh.phases[(sh.ph + 1) % sh.phases.length];
        samplePath(prev.path, prev.path.L, _q);
        const h0 = _q.h;
        const nx = next.path ? samplePath(next.path, 1, _ah).h : h0;
        const f = Math.min(1, sh.t / Math.max(1, ph.t * 0.8));
        const d = Math.atan2(Math.sin(nx - h0), Math.cos(nx - h0));
        h = h0 + d * (f * f * (3 - 2 * f));
      } else {
        const sS = Math.min(ph.path.L, sh.s + (sh.vs || 0) * alpha * STEP_S);
        samplePath(ph.path, sS, _q); h = samplePath(ph.path, sS + 25, _ah).h; h = _q.h + Math.atan2(Math.sin(h - _q.h), Math.cos(h - _q.h)) * 0.5;
      }
      o.position.set(_q.x, Math.sin(t * 0.7 + i) * 0.15, _q.z);
      o.rotation.set(Math.sin(t * 0.5 + i * 2) * 0.008, -h, Math.sin(t * 0.6 + i) * (sh.kind === 'fish' ? 0.03 : 0.01), 'YXZ');
    }
  }

  // ---------- השכבה הרחוקה (low): קרונות ואוניות רחוקים — מופע ב-farcars (גוף + חלונות בקריאה אחת לכולם) ----------
  // הקרובים (עד FAR_T מ' מהמצלמה, היסטרזיס) — כמו קודם: גוף וזכוכית נפרדים. רק הציור משתנה, לא התנועה.
  const FAR_T = [60, 52];
  const farObjs = [];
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
    if (plane) {
      const gear = u.gear || null, nav = grp.children.find((c) => c.isMesh && c !== body && c !== gear && c !== u.strobe) || null;
      u.farId = F.shape([{ g: body.geometry }, gear ? { g: gear.geometry } : null, nav ? { g: nav.geometry, glow: 4 } : null]);
      u.farHide = [body, gear, nav].filter(Boolean);
      u.farShow = [body, nav].filter(Boolean);
    } else {
      const glass = grp.children[1];
      u.farId = F.shape([{ g: body.geometry }, glass && glass.isMesh ? { g: glass.geometry, glass: true, glow: 3 } : null]);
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
        const lim = u.far ? FAR_T[1] : FAR_T[0];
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
  }

  const cOut = { buses: 0, trains: 0, planes: null, ships: 0 };
  // ---------- הקמה ----------
  buildLines();
  try { buildTrain(); } catch (e) { ctx.warn('הרכבת לא נבנתה: ' + e.message); }
  try { buildPlanes(); } catch (e) { ctx.warn('המטוסים לא נבנו: ' + e.message); }
  try { buildShips(); } catch (e) { ctx.warn('האוניות לא נבנו: ' + e.message); }

  return {
    update(dt, focus) {
      updateBuses(dt, focus);
      updateTrain(dt, focus);
      updatePlanes(dt);
      updateShips(dt);
    },
    frame(alpha, real) {
      frameN++;
      if (frameN % 30 === 1) updateNight();
      const a = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 0;
      placeTrain(a);
      placePlanes(real, a);
      placeShips(a);
      placeFar();
    },
    busAcc,
    onDrop(a) { const b = a.bus; if (b && b.agent === a) { b.agent = null; b.cool = 3; } },
    // planes: מיקומים (לקול: רעש סילון ודופלר) — [{id, x, y, z, vx, vy, vz, phase}], phase: taxi|takeoff|climb|approach|landing|parked
    counts() { cOut.buses = vbus.length; cOut.trains = trains2 ? trains2.count() : train ? 1 : 0; cOut.planes = planeStates(); cOut.ships = ships.length; return cOut; },
    snapshot() {
      return {
        buses: vbus.map((b) => ({ line: b.line.id, s: Math.round(b.s), real: !!b.agent, dwell: b.dwell > 0 })),
        train: trains2 ? trains2.snapshot()[0] : train ? { s: Math.round(train.s), v: Math.round(train.v * 10) / 10, next: train.stations[train.next] ? train.stations[train.next].id : null } : null,
        trains: trains2 ? trains2.snapshot() : null,
        planes: planes.map((p) => p.phases[p.ph].kind),
        ships: ships.map((s) => s.phases[s.ph].kind),
      };
    },
    dispose() {
      root.remove(group);
      group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      for (const m of mats) m.dispose();
    },
    lines, vbus,
    rail: () => trains2,
  };
}
