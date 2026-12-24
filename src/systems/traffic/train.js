// (r3-rail) הרכבות על המסילה החדשה (world.rail גרסה 2) — נקרא מ-transit.js.
// · שתי רכבות של 3 קרונות, אחת בכל מסילה ובכל כיוון (נסיעה בימין): הגובה מהפרופיל (rail.y) — עולות על הגשרים ויורדות לשדה.
// · מהירות לפי העקומות (תאוצה צדית ≤ 1.1 מ'/ש²) ובלימה רכה לכל תחנה; עוצרות בכל 8 התחנות (22 שנ').
// · דלתות הזזה בצד הרציף נפתחות אחרי העצירה ונסגרות לפני היציאה.
// · נוסעים (רק גברים, בחורים וילדים — מערכת הדמויות הקיימת, player/npc) יורדים מהרכבת והולכים ליציאה, ואחרים שחיכו
//   על הרציף עולים — רק כשהשחקן קרוב (≤ 170 מ'), מתוך מאגר קטן של דמויות.
import { flightView as FV } from '../../shared/flight_view.js';
import * as THREE from 'three';
import { createGB } from './geo.js';
import { RAIL, railPath } from '../../shared/rail.js';
import { DOOR_W, createTrainAtlas, buildTrainCar, prepSigns, setSigns, buildLoco, buildWagon } from './train_mesh.js';

const STEP_S = 1 / 60;
const PLAT_UP = 0.95;     // הרציף מעל ראש המסילה (כמו city/rail.js)
const NEAR = 170;         // נוסעים — רק כשהשחקן קרוב לתחנה
// רק גברים, בחורים וילדים (לעולם לא אישה או בת מעל גיל 6) — כמו LOOKS ב-missions/jobs/fx.js
const LOOKS = [
  { height: 1.76, age: 42, build: { width: 1.05, belly: 0.3 }, skin: '#c8956f', hair: { style: 'short', color: '#2b221b' }, beard: { style: 'short', color: '#2b221b' }, outfit: { top: 'shirt', shirt: '#9db7d6', main: '#3b4250', trousers: '#3b4250' }, accessories: ['kippah', 'watch'] },
  { height: 1.74, age: 18, build: { width: 0.92 }, skin: '#d9a982', hair: { style: 'short', color: '#3a2a1c' }, outfit: { top: 'shirt', shirt: '#f2f2ee', main: '#22252c', trousers: '#22252c' }, accessories: ['kippah'] },
  { height: 1.24, age: 9, build: { width: 0.9 }, skin: '#e2b391', hair: { style: 'short', color: '#4a3424' }, outfit: { top: 'shirt', shirt: '#e0e6ef', main: '#2c3446', trousers: '#2c3446' }, accessories: ['kippah'] },
  { height: 1.77, age: 50, build: { width: 1.06, belly: 0.5 }, skin: '#c48a64', hair: { style: 'receding', color: '#5b5048' }, beard: { style: 'short', color: '#6a5f57' }, outfit: { top: 'shirt', shirt: '#c9b48a', main: '#4a4038', trousers: '#4a4038' }, accessories: ['kippah', 'watch'] },
  { height: 1.7, age: 70, build: { width: 1.0, belly: 0.4 }, skin: '#c99673', hair: { style: 'receding', color: '#d4d1cb' }, beard: { style: 'full', color: '#e2e0dc' }, outfit: { top: 'suit', shirt: '#ffffff', main: '#26272b', trousers: '#26272b' }, accessories: ['kippah'] },
  { height: 1.3, age: 10, build: { width: 0.9 }, skin: '#d4a07a', hair: { style: 'short', color: '#2a1d14' }, outfit: { top: 'shirt', shirt: '#cfe3c4', main: '#3a3a44', trousers: '#3a3a44' }, accessories: ['kippah'] },
];

export function createTrains({ ctx, cfg, world, group, farReg, stdMat }) {
  const R = world.rail;
  const P = railPath(R);
  const TC = cfg.train || {};
  const nCars = TC.cars || 3, cl = TC.carLen || 19.5, vmax = TC.speed || 17, dwellT = TC.dwell || 22;
  const len = cl * nCars + (nCars - 1) * 0.8;
  const stations = (R.stations || []).map((st) => ({ id: st.id, name: st.name, s: st.s, x: st.x, z: st.z, y: st.y, exit: st.exit || null })).sort((a, b) => a.s - b.s);
  if (!stations.length) return null;

  // ---- מגבלת מהירות בעקומות (טבלה כל 4 מ'), עם בלימה מראש לכל כיוון ----
  const DS = 4, NS = Math.ceil(P.L / DS);
  const vCurve = new Float32Array(NS);
  const a0 = {}, a1 = {};
  for (let k = 0; k < NS; k++) {
    P.at(k * DS - 8, a0); P.at(k * DS + 8, a1);
    const d = Math.abs(Math.atan2(a0.tx * a1.tz - a0.tz * a1.tx, a0.tx * a1.tx + a0.tz * a1.tz));
    const rad = d > 1e-4 ? 16 / d : 1e9;
    vCurve[k] = Math.min(vmax, Math.sqrt(1.1 * rad));
  }
  const brake = (dirSign) => {
    const v = Float32Array.from(vCurve);
    for (let rep = 0; rep < 2; rep++) for (let i = 0; i < NS; i++) {
      // לכיוון +: הנקודה שלפני (k) מוגבלת לפי הבאה (k+1)
      const k = dirSign > 0 ? (NS - 1 - i) : i, nx = dirSign > 0 ? (k + 1) % NS : (k - 1 + NS) % NS;
      v[k] = Math.min(v[k], Math.sqrt(v[nx] * v[nx] + 2 * 0.8 * DS));
    }
    return v;
  };
  const vLim = { 1: brake(1), [-1]: brake(-1) };
  const limAt = (s, dir) => vLim[dir][((Math.round(P.wrap(s) / DS) % NS) + NS) % NS];

  // ---- הקרון (train_mesh.js): רשת אחת בחומר אחד — קריאת ציור אחת לקרון, גם כשהדלתות פתוחות ----
  // שלושה סוגים (ראשון עם חרטום ופנסים, אמצעי, אחרון עם פנסי זנב) נבנים פעם אחת; לכל קרון — מיקומים משלו (הכנפיים זזות)
  // ו-uv משלו (שלט היעד), והנורמלים והצבעים משותפים.
  const atlas = createTrainAtlas(stations.map((st) => st.name.replace(/^תחנת /, '').replace(' — ', ' · ')));
  const carTypes = new Map();
  function carMesh(L, head, tail) {
    const key = (head ? 'h' : '') + (tail ? 't' : ''), doorZ = [-L / 4, L / 4]; // שתי דלתות בכל צד
    let T = carTypes.get(key);
    if (!T) { T = buildTrainCar(L, head, tail, doorZ); prepSigns(T.geo, T.signs); carTypes.set(key, T); }
    const geo = new THREE.BufferGeometry(), A = T.geo.attributes;
    geo.setAttribute('position', A.position.clone());
    geo.setAttribute('normal', A.normal);
    geo.setAttribute('color', A.color);
    geo.setAttribute('uv', A.uv.clone());
    geo.boundingSphere = T.geo.boundingSphere.clone();
    geo.userData.signFlip = T.geo.userData.signFlip;
    const body = new THREE.Mesh(geo, atlas.mat);
    body.castShadow = true;
    const grp = new THREE.Group();
    grp.add(body);
    grp.userData.car = { geo, base: A.position.array, leaves: T.leaves, signs: T.signs, open: 0 };
    grp.userData.doorZ = doorZ;
    grp.userData.farParts = T.far; // הגרסה למרחק (transit.farReg — צורה אחת לכל סוג)
    return grp;
  }
  // מצב הדלתות של קרון (openX — כמה כל כנף זזה, 0 = סגור): רק הקודקודים של כנפי צד הרציף, ורק כשזזות
  function setDoors(c, openX) {
    const u = c.userData.car;
    const o = Math.round(openX * 100) / 100;
    if (o === u.open) return;
    u.open = o;
    const at = u.geo.attributes.position, a = at.array;
    at.clearUpdateRanges();
    for (const l of u.leaves) {
      for (let i = l.i0 * 3 + 2, e = (l.i0 + l.n) * 3; i < e; i += 3) a[i] = u.base[i] + l.sgn * o;
      at.addUpdateRange(l.i0 * 3, l.n * 3);
    }
    at.needsUpdate = true;
  }
  // שלט היעד: התחנה הבאה — מעל הדלתות ובראש השמשה
  function showNext(T) { for (const c of T.cars) setSigns(c.userData.car.geo, c.userData.car.signs, T.next); }
  let nightN = 0, nightV = -1;
  function night() {
    if (nightN++ % 30) return;
    const Rn = ctx.api('render'), n = Rn && Rn.isNight && Rn.isNight() ? 1 : 0;
    if (n !== nightV) { nightV = n; atlas.night(n); }
  }

  // ---- הרכבות ----
  const nextIdx = (s, dir) => {
    if (dir > 0) { const i = stations.findIndex((st) => st.s > s + 1); return i < 0 ? 0 : i; }
    for (let i = stations.length - 1; i >= 0; i--) if (stations[i].s < s - 1) return i;
    return stations.length - 1;
  };
  function mk(id, dir, off, s0) {
    const cars = [];
    for (let k = 0; k < nCars; k++) {
      const m = carMesh(cl, k === 0, k === nCars - 1);
      m.name = `train-${id}-${k}`;
      group.add(m);
      cars.push(m);
      farReg(m);
    }
    const T = { id, dir, off, cars, s: P.wrap(s0), v: 0, dwell: 0, next: 0, door: 0, at: null, stops: 0 };
    T.next = nextIdx(T.s, dir);
    showNext(T);
    return T;
  }
  const half = Math.floor(stations.length / 2);
  const trains = [mk('A', 1, RAIL.track, stations[0].s + 60), mk('B', -1, -RAIL.track, stations[half].s - 60)];

  // ---- נוסעים ----
  let npc = null, npcLoading = false;
  const pool = [];       // { p:{root,set,update}, busy }
  const walkers = [];    // { obj, pts:[[x,y,z]…], i, speed, wait, done, kind }
  let focusRef = { x: 0, z: 0 };
  function loadNpc() {
    if (npc || npcLoading) return;
    npcLoading = true;
    Promise.all([import('../player/npc/build.js'), import('../player/npc/anim.js'), import('../player/npc/pool.js')])
      .then(([b, a, q]) => { npc = { buildNpc: b.buildNpc, createNpcAnim: a.createNpcAnim, npcSoon: q.npcSoon, sync: q.npcSync }; })
      .catch(() => { npc = null; });
  }
  let seedN = 1;
  let making = false;
  function person() {
    let it = pool.find((q) => !q.busy);
    if (!it) {
      if (!npc || making || pool.length >= 14) return null;
      const look = LOOKS[pool.length % LOOKS.length];
      if (!npc.sync) { make(); return null; } // עוד לא מוכן — יעלה בתחנה הבאה
      try { it = add(look, npc.buildNpc(look, { lods: [1] })); } catch { return null; }
    }
    it.busy = true;
    it.p.root.visible = true;
    group.add(it.p.root);
    return it;
  }
  // נוסע אחד ברקע (npc/pool.js): קודם כולם נבנו בתוך הפריים שבו הרכבת עצרה — צעד של ~115 מ"ש לארבעה
  function make() {
    if (making) return;
    const look = LOOKS[pool.length % LOOKS.length];
    making = true;
    npc.npcSoon(look, [1]).then((b) => add(look, b), () => {}).finally(() => { making = false; });
  }
  // ליד תחנה: מכינים נוסעים מראש, אחד בכל פעם, כדי שהרציף לא יהיה ריק כשהרכבת מגיעה
  const READY = 8;
  let prepT = 0;
  function prepare(dt) {
    if (pool.length >= READY || making || (prepT -= dt) > 0) return;
    prepT = 0.5;
    if (npc && npc.sync) return;
    for (const st of stations) if ((st.x - focusRef.x) ** 2 + (st.z - focusRef.z) ** 2 < NEAR * NEAR) { if (npc) make(); else loadNpc(); return; }
  }
  function add(look, b) {
    const anim = npc.createNpcAnim(b, { seed: seedN++, posture: look.age > 65 ? 0.5 : 0.2, energy: 0.5, gesture: 'calm' });
    const root = new THREE.Group(); root.add(b.root); root.name = 'rail-passenger'; root.visible = false;
    let st = '';
    const p = { root, set(s) { if (s !== st) { st = s; anim.set(s); if (s === 'walk') anim.setWalk(1.15); } }, update(dt) { anim.update(dt); anim.apply(); } };
    const it = { p, busy: false };
    pool.push(it);
    return it;
  }
  function release(it) { it.busy = false; it.p.root.visible = false; group.remove(it.p.root); }
  const _q = {};
  // נקודה על הרציף: s לאורך המסילה, lat — מרחק מהציר לצד של הרכבת (חיובי = הצד שלה)
  const platPt = (T, st, s, lat) => { P.at(s, _q); const sg = Math.sign(T.off); return [_q.x - _q.tz * lat * sg, st.y + PLAT_UP, _q.z + _q.tx * lat * sg]; };
  function spawnStop(T, st, kind) {
    if (!npc) { loadNpc(); return; }
    if (FV.on && (FV.fast || FV.alt > 60)) return; // r5-fly: מלמעלה לא רואים את הנוסעים, ובניית 2–4 דמויות בצעד אחד עלתה ~50 מ"ש
    if ((st.x - focusRef.x) ** 2 + (st.z - focusRef.z) ** 2 > NEAR * NEAR) return;
    const doorS = [];
    for (let k = 0; k < nCars; k++) {
      const mid = st.s + T.dir * (len / 2 - cl / 2 - k * (cl + 0.8));
      for (const dz of T.cars[0].userData.doorZ) doorS.push(mid - T.dir * dz); // מקומי −Z = קדימה
    }
    const exitS = st.exit ? st.s + (st.exit.ds || 0) : st.s + RAIL.platformLen / 2 - 4;
    const n = 2 + ((T.stops * 7 + st.id.length) % 3);
    for (let i = 0; i < n; i++) {
      const it = person(); if (!it) break;
      const ds = doorS[(i * 3 + T.stops) % doorS.length];
      const sideLat = RAIL.hw + 1.6 + (i % 3) * 0.7;
      if (kind === 'off') {
        // יוצאים מהדלת, צעד אל הרציף, והולכים ליציאה
        const pts = [platPt(T, st, ds, Math.abs(T.off) + 0.6), platPt(T, st, ds, sideLat), platPt(T, st, exitS + (i - 1) * 1.2, RAIL.hw + RAIL.platformW - 1.6)];
        walkers.push({ it, pts, i: 0, speed: 1.15 + (i % 2) * 0.15, wait: 0.3 + i * 0.7, kind, life: 45, gate: () => T.at === st && T.door > 0.85 });
      } else {
        // מחכים על הרציף ליד הדלת, ואחרי שהדלת נפתחת — עולים
        const pts = [platPt(T, st, ds + (i % 2 ? 1.5 : -1.5), sideLat + 0.8), platPt(T, st, ds, Math.abs(T.off) + 1.7), platPt(T, st, ds, Math.abs(T.off) + 0.3)];
        // אחרי שהיורדים יצאו (3 שנ' מפתיחת הדלת) — ועד שהדלת נסגרת
        walkers.push({ it, pts, i: 0, speed: 1.1, wait: 3.0 + i * 0.8, kind, life: 70, gate: () => T.at === st && T.door > 0.85 });
      }
    }
  }
  function updateWalkers(dt) {
    for (let w = walkers.length - 1; w >= 0; w--) {
      const k = walkers[w], o = k.it.p.root;
      k.life -= dt;
      if (k.i === 0 && !k.placed) { o.position.set(k.pts[0][0], k.pts[0][1], k.pts[0][2]); k.placed = true; const b = k.pts[1]; o.rotation.y = -Math.atan2(b[0] - k.pts[0][0], -(b[2] - k.pts[0][2])); }
      if (k.gate && !k.gate()) { k.it.p.set('stand'); if (k.i > 0) k.life = Math.min(k.life, 0.01); }
      else if (k.wait > 0) { k.wait -= dt; k.it.p.set('stand'); }
      else if (k.i < k.pts.length - 1) {
        if (k.gate && k.wait <= 0) k.gate = null;
        const b = k.pts[k.i + 1], dx = b[0] - o.position.x, dz = b[2] - o.position.z, d = Math.hypot(dx, dz);
        if (d < 0.15) k.i++;
        else { const st = Math.min(d, k.speed * dt); o.position.x += (dx / d) * st; o.position.z += (dz / d) * st; o.position.y = b[1]; o.rotation.y = -Math.atan2(dx, -dz); k.it.p.set('walk'); }
      } else k.life = Math.min(k.life, 0.01);
      try { k.it.p.update(dt); } catch { /* */ }
      if (k.life <= 0) { release(k.it); walkers.splice(w, 1); }
    }
  }

  // ---- מישהו על המסילה (השחקן, או רכב שהושאר עליה): הנהג צופר, בולם ומחכה שיתפנה ----
  const hz = createHazard(ctx, P);
  // ---- עדכון ----
  function update(dt, focus) {
    if (focus) focusRef = focus;
    prepare(dt);
    for (const T of trains) {
      if (T.dwell > 0) {
        T.dwell -= dt; T.v = 0;
        const since = dwellT - T.dwell;
        const want = since > 1.2 && T.dwell > 3.5 ? 1 : 0;
        T.door += Math.max(-dt / 1.4, Math.min(dt / 1.4, want - T.door));
        if (T.dwell <= 0) { T.door = 0; ctx.emit('transit:departed', { kind: 'train', line: 'rail', train: T.id, stop: T.at ? T.at.id : null }); T.at = null; }
        continue;
      }
      const st = stations[T.next];
      let dist = T.dir > 0 ? P.wrap(st.s - T.s) : P.wrap(T.s - st.s);
      if (dist > P.L - 2) dist = 0;
      const vAllow = Math.sqrt(Math.max(0, 2 * 0.9 * Math.max(0, dist - 0.5))) + 0.4;
      const gap = hz.gap(T, P.wrap(T.s + T.dir * len / 2), T.dir, T.off, focus, dt);
      const vt = Math.min(vmax, vAllow, limAt(T.s, T.dir), limAt(T.s + T.dir * 24, T.dir), gap);
      T.v += Math.max(-(gap < vmax ? 2.8 : 1.2) * dt, Math.min(0.7 * dt, vt - T.v));
      T.s = P.wrap(T.s + T.dir * T.v * dt);
      // נוסעים מחכים: כשהרכבת מתקרבת (~250 מ')
      if (dist < 250 && T.waitFor !== st.id) { T.waitFor = st.id; spawnStop(T, st, 'on'); }
      if (dist < 0.8 && T.v < 1) {
        T.dwell = dwellT; T.v = 0; T.at = st; T.stops++;
        ctx.emit('transit:arrived', { kind: 'train', line: 'rail', train: T.id, dir: T.dir, stop: st.id, name: st.name, x: Math.round(st.x * 10) / 10, z: Math.round(st.z * 10) / 10 });
        spawnStop(T, st, 'off');
        T.next = T.dir > 0 ? (T.next + 1) % stations.length : (T.next - 1 + stations.length) % stations.length;
        showNext(T);
      }
    }
    if (walkers.length) updateWalkers(dt);
  }
  const ta = {}, tb = {};
  function place(alpha) {
    night();
    for (const T of trains) {
      const sNow = P.wrap(T.s + (T.dwell > 0 ? 0 : T.dir * T.v * alpha * STEP_S));
      const front = sNow + T.dir * len / 2;
      const openX = T.door * (DOOR_W / 2 - 0.05);
      for (let k = 0; k < T.cars.length; k++) {
        const c = T.cars[k];
        const sMid = front - T.dir * (cl / 2 + k * (cl + 0.8));
        P.at(sMid + T.dir * cl * 0.35, ta); P.at(sMid - T.dir * cl * 0.35, tb);
        const mx = (ta.x + tb.x) / 2, mz = (ta.z + tb.z) / 2;
        // הצד של המסילה (ימין לכיוון s עולה = (−tz, tx))
        const tx = (ta.tx + tb.tx) / 2, tz = (ta.tz + tb.tz) / 2;
        c.position.set(mx - tz * T.off, (ta.y + tb.y) / 2, mz + tx * T.off);
        c.rotation.set(Math.atan2(ta.y - tb.y, cl * 0.7), -Math.atan2(ta.x - tb.x, -(ta.z - tb.z)), 0, 'YXZ');
        c.visible = true;
        setDoors(c, openX);
      }
    }
  }
  // ---- רכבת המשא (נמל ↔ שדה התעופה) ----
  // הקרונות ליד נקודה (לשחקן ברגל וברכב — לא עוברים דרכם). v — מהירות לאורך heading
  function near(x, z, r, out) {
    for (const T of trains) for (const c of T.cars) {
      const p = c.position;
      if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) out.push({ x: p.x, y: p.y + 0.3, z: p.z, heading: -c.rotation.y, len: cl, w: 2.95, h: 3.8, side: T.v > 0.5, v: T.dwell > 0 ? 0 : T.v });
    }
    if (freight) freight.near(x, z, r, out);
  }
  const freight = R.freight && Array.isArray(R.freight.pts) && (R.freight.terminals || []).length >= 2 ? createFreight({ ctx, R, group, farReg, skin: atlas.mat }) : null;
  const update0 = update, place0 = place;
  function updateAll(dt, focus) { update0(dt, focus); if (freight) freight.update(dt, focus); }
  function placeAll(alpha) { place0(alpha); if (freight) freight.place(alpha); }
  return {
    trains, stations, path: P, freight, near,
    update: updateAll, place: placeAll,
    count: () => trains.length,
    dispose: () => atlas.dispose(),
    passengers: () => walkers.length,
    snapshot: () => trains.map((T) => ({ id: T.id, dir: T.dir, s: Math.round(T.s), v: Math.round(T.v * 10) / 10, next: stations[T.next] ? stations[T.next].id : null, at: T.at ? T.at.id : null, door: Math.round(T.door * 100) / 100, stops: T.stops })),
    freightSnapshot: () => (freight ? freight.snapshot() : null),
  };
}

// הרווח (מ') מחזית הרכבת אל מה שעומד על המסילה שלפניה → מהירות מרבית מותרת (1e9 — פנוי). בודק את השחקן (ברגל או ברכב)
// בכל צעד, ואת שאר הרכבים שליד המסילה — פעמיים בשנייה; רק כשהרכבת עד 260 מ' מהשחקן. מי שנתפס ממש לפני החזית — מוסט הצידה.
function createHazard(ctx, P) {
  const pp = {}, q = {}, vl = [], objs = [];
  let scanT = 0;
  const onTrack = (x, y, z, off, hw) => {
    const n = P.nearest(x, z);
    if (n.d > Math.abs(off) + hw) return null;
    P.at(n.s, q);
    const lat = (x - q.x) * -q.tz + (z - q.z) * q.tx;
    if (Math.abs(lat - off) > hw || (Number.isFinite(y) && Math.abs(y - q.y) > 2.4)) return null;
    return n.s;
  };
  const ahead = (sF, s, dir) => { let d = dir > 0 ? s - sF : sF - s; if (!P.open) { d = P.wrap(d); if (d > P.L / 2) d -= P.L; } return d; };
  function gap(T, sF, dir, off, focus, dt) {
    if (!focus) return 1e9;
    P.at(sF, q);
    if ((q.x - focus.x) ** 2 + (q.z - focus.z) ** 2 > 260 * 260) { T.held = 0; return 1e9; }
    const Pl = ctx.api('player');
    const p = Pl && Pl.positionInto ? Pl.positionInto(pp) : null;
    let best = 1e9;
    const test = (x, y, z, half, hw, vid) => {
      const s = onTrack(x, y, z, off, hw);
      if (s == null) return;
      const d = ahead(sF, s, dir) - half;
      if (d < -6 || d > 200) return;
      // כבר נוגעים והרכבת עוד נוסעת: מוסט אל מחוץ למסילה (בלי פגיעה גרפית)
      if (d < 0.4 && T.v > 1.2 && vid) {
        P.at(s, q);
        const lat = (x - q.x) * -q.tz + (z - q.z) * q.tx, sd = lat - off >= 0 ? 1 : -1, w = off + sd * 4.2;
        const V = ctx.api('vehicles'), g = V.get(vid);
        if (g) { V.teleport(vid, { x: q.x - q.tz * w, z: q.z + q.tx * w, heading: g.heading }); ctx.emit('vehicle:collision', { vid, other: 'train', impulse: Math.min(12, T.v), x, z }); }
        return;
      }
      if (d < best) best = d;
    };
    const pv = Pl && Pl.vehicle ? Pl.vehicle() : null;
    if (p && Number.isFinite(p.x)) test(p.x, p.y, p.z, pv ? 2.6 : 0.4, pv ? 2.6 : 1.75, pv);
    scanT -= dt;
    if (scanT <= 0) {
      scanT = 0.5; objs.length = 0;
      const V = ctx.api('vehicles'), l = V.listInto ? V.listInto(vl) : V.list();
      for (let i = 0; i < l.length; i++) { const v = l[i]; if (v.id !== pv && Math.abs(v.speed) < 1 && (v.x - focus.x) ** 2 + (v.z - focus.z) ** 2 < 300 * 300) { const n = P.nearest(v.x, v.z); if (n.d < 5) objs.push(v.id); } }
    }
    if (objs.length) { const V = ctx.api('vehicles'); for (let i = 0; i < objs.length; i++) { const g = V.get(objs[i]); if (g && g.id !== pv) test(g.x, g.y, g.z, 2.6, 2.5, g.id); } }
    if (best >= 1e8) { T.held = 0; return 1e9; }
    T.hornT = (T.hornT || 0) - dt;
    if (T.hornT <= 0 && best < 150) { T.hornT = T.v > 1 ? 1.6 : 5; P.at(sF, q); const A = ctx.api('audio'); if (A && A.play) A.play('horn', { x: q.x, z: q.z, volume: 1 }); }
    T.held = T.v < 0.3 ? (T.held || 0) + dt : 0;
    return Math.sqrt(2 * 2.2 * Math.max(0, best - 4));
  }
  return { gap };
}

// ---------- רכבת המשא: קטר דיזל ו-5 קרונות, הלוך וחזור בין מסוף הנמל למסוף המטען האווירי ----------
// (r5-port) ארבעת הקרונות הראשונים מחזיקים מכולות מהפנקס של הנמל (systems/port: אותה מכולה, צבע ומספר) — שם מציירים אותן,
// ושם מחליטים מתי הקרון הבא זז אל מתחת לעגורן ומתי יוצאים (setControl). הקרון האחרון נושא מכולה קבועה.
const FR = { vmax: 8, dwell: 36, wagons: 5, live: 4, wagonL: 13.6, locoL: 17.5, gap: 0.9, deck: 1.33 };
function createFreight({ ctx, R, group, farReg, skin }) {
  const F = R.freight;
  const P = railPath(F);
  const terms = F.terminals.slice().sort((a, b) => a.s - b.s);
  const A = terms[0], B = terms[terms.length - 1];
  const len = FR.locoL + FR.wagons * FR.wagonL + FR.wagons * FR.gap;
  // הקטר בקצה שפונה לשדה התעופה (s גבוה); הקרונות אחריו. כל קרון: [מרכז יחסית לקצה ה-s הגבוה]
  const units = [{ k: 'loco', L: FR.locoL }];
  for (let i = 0; i < FR.wagons; i++) units.push({ k: 'wagon', L: FR.wagonL, i });
  let acc = 0;
  for (const u of units) { u.off = acc + u.L / 2; acc += u.L + FR.gap; }
  const stopS = (t, i = 0) => t.s + units[i + 1].off; // הקצה הגבוה של הרכבת, כשקרון i מתחת לעגורן
  const conts = ['#C0392B', '#2471A3', '#1E8449', '#D68910', '#7D3C98'];
  // הקטר והקרונות (train_mesh.js, החומר של רכבת הנוסעים): רשת אחת לכל יחידה
  function locoMesh(L) {
    const q = buildLoco(L), m = new THREE.Mesh(q.geo, skin); m.castShadow = true;
    const grp = new THREE.Group(); grp.add(m); grp.userData.farParts = q.far; return grp;
  }
  function wagonMesh(L, i) {
    const q = buildWagon(L, conts[i % conts.length]), fixed = i >= FR.live;
    const m = new THREE.Mesh(q.mk(false, fixed), skin); m.castShadow = true;
    const grp = new THREE.Group(); grp.add(m); grp.userData.farParts = fixed ? q.full() : q.empty();
    return grp;
  }
  const meshes = units.map((u) => { const m = u.k === 'loco' ? locoMesh(u.L) : wagonMesh(u.L, u.i); m.name = 'freight-' + u.k + (u.i ?? ''); group.add(m); farReg(m); return m; });
  const hz = createHazard(ctx, P);
  const T = { s: stopS(A, 2), v: 0, dir: 1, dwell: 0.01, wait: 0, at: A, trips: 0, moved: 0 }; // מתחילה בנמל, בטעינה
  let ctl = null;
  const aligned = (i) => !!T.at && T.v === 0 && Math.abs(T.s - stopS(T.at, i)) < 0.05;
  function depart() {
    ctx.emit('transit:departed', { kind: 'freight', line: 'freight', stop: T.at.id });
    T.dir = T.at === A ? 1 : -1; T.at = null; T.wait = 0;
  }
  function update(dt, focus) {
    if (T.at) {
      T.wait += dt;
      const k = ctl ? ctl.station(T.at === A, T.wait) : T.wait < FR.dwell ? 0 : -1;
      if (k < 0) { if (T.wait > 6) depart(); return; }
      // קידום איטי: הקרון הבא אל מתחת לעגורן
      const d = stopS(T.at, k) - T.s, ad = Math.abs(d);
      if (ad < 0.03) { T.s += d; T.v = 0; return; }
      const gap = hz.gap(T, d > 0 ? T.s : T.s - len, Math.sign(d), 0, focus, dt);
      const vt = Math.min(1.5, Math.sqrt(2 * 0.3 * ad) + 0.03, gap);
      T.v += Math.max(-1.2 * dt, Math.min(0.4 * dt, vt - T.v));
      const st = Math.min(ad, Math.max(0, T.v) * dt);
      T.s += Math.sign(d) * st; T.moved += st;
      return;
    }
    const target = stopS(T.dir > 0 ? B : A);
    const dist = Math.abs(target - T.s);
    const gap = hz.gap(T, T.dir > 0 ? T.s : T.s - len, T.dir, 0, focus, dt);
    const vt = Math.min(FR.vmax, Math.sqrt(2 * 0.5 * Math.max(0, dist - 0.3)) + 0.25, gap);
    T.v += Math.max(-(gap < FR.vmax ? 2.8 : 0.7) * dt, Math.min(0.35 * dt, vt - T.v));
    const ds = T.dir * T.v * dt;
    T.s += ds; T.moved += Math.abs(ds);
    if (dist < 0.5 && T.v < 0.6) {
      T.s = target; T.v = 0; T.at = T.dir > 0 ? B : A; T.wait = 0; T.trips++;
      ctx.emit('transit:arrived', { kind: 'freight', line: 'freight', stop: T.at.id, name: T.at.name, x: T.at.x, z: T.at.z });
    }
  }
  const ta = {}, tb = {};
  function place(alpha) {
    const sNow = T.s + (T.at ? 0 : T.dir * T.v * alpha * STEP_S);
    for (let k = 0; k < units.length; k++) {
      const u = units[k], m = meshes[k];
      const sm = sNow - u.off;
      P.at(sm - u.L * 0.35, ta); P.at(sm + u.L * 0.35, tb); // tb — לכיוון הקטר (s עולה)
      m.position.set((ta.x + tb.x) / 2, (ta.y + tb.y) / 2, (ta.z + tb.z) / 2);
      m.rotation.set(Math.atan2(tb.y - ta.y, u.L * 0.7), -Math.atan2(tb.x - ta.x, -(tb.z - ta.z)), 0, 'YXZ');
      m.visible = true; // השכבה הרחוקה (transit.placeFar, low) מסתירה בכל פריים — בלי זה הרכבת נעלמה לתמיד
    }
  }
  function near(x, z, r, out) {
    for (let k = 0; k < meshes.length; k++) {
      const p = meshes[k].position;
      if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) out.push({ x: p.x, y: p.y + 0.2, z: p.z, heading: -meshes[k].rotation.y, len: units[k].L, w: 2.9, h: 3.9, side: T.v > 0.5, v: T.at ? 0 : T.v * T.dir });
    }
  }
  // המשטח של קרון i (תחתית המכולה) — לציור המכולות של הנמל
  function wagonMatrix(i, out) {
    const m = meshes[i + 1];
    if (!m) return false;
    m.updateMatrix(); out.makeTranslation(0, FR.deck, 0).premultiply(m.matrix);
    return true;
  }
  const side = (t) => { const q = P.at(t.s, {}); return Math.sign(q.tx * (t.stack || 1)) || 1; }; // הצד (z) של הערימה מהמסילה
  return {
    update, place, near, T, path: P, aligned, wagonMatrix,
    wagonPos: (i) => { const q = P.at(T.s - units[i + 1].off, {}); return { x: q.x, y: q.y + FR.deck, z: q.z }; },
    terms: [A, B].map((t) => ({ id: t.id, x: P.at(t.s, {}).x, z: P.at(t.s, {}).z, y: t.y, side: side(t) })),
    at: () => (T.at ? T.at.id : null),
    setControl(c) { ctl = c; },
    snapshot: () => ({ s: Math.round(T.s), v: Math.round(T.v * 10) / 10, dir: T.dir, at: T.at ? T.at.id : null, trips: T.trips, moved: Math.round(T.moved), loaded: ctl ? ctl.loaded() : 0 }), // loaded — כמה מכולות מהפנקס על הקרונות
  };
}
