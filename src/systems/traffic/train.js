// (r3-rail) הרכבות על המסילה החדשה (world.rail גרסה 2) — נקרא מ-transit.js.
// · שתי רכבות של 3 קרונות, אחת בכל מסילה ובכל כיוון (נסיעה בימין): הגובה מהפרופיל (rail.y) — עולות על הגשרים ויורדות לשדה.
// · מהירות לפי העקומות (תאוצה צדית ≤ 1.1 מ'/ש²) ובלימה רכה לכל תחנה; עוצרות בכל 8 התחנות (22 שנ').
// · דלתות הזזה בצד הרציף נפתחות אחרי העצירה ונסגרות לפני היציאה.
// · נוסעים (רק גברים, בחורים וילדים — מערכת הדמויות הקיימת, player/npc) יורדים מהרכבת והולכים ליציאה, ואחרים שחיכו
//   על הרציף עולים — רק כשהשחקן קרוב (≤ 170 מ'), מתוך מאגר קטן של דמויות.
import * as THREE from 'three';
import { createGB } from './geo.js';
import { RAIL, railPath } from '../../shared/rail.js';

const STEP_S = 1 / 60;
const PLAT_UP = 0.95;     // הרציף מעל ראש המסילה (כמו city/rail.js)
const DOOR_W = 1.3;       // רוחב פתח הדלת (שני כנפיים)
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

export function createTrains({ ctx, cfg, world, group, farReg, stdMat, glowMat }) {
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

  // ---- הקרון: גוף, חלונות, פתחי דלתות וכנפי הזזה (בצד +X — ימין הנסיעה, צד הרציף) ----
  function carMesh(L, head, tail) {
    const g = createGB(), w = createGB(), dk = createGB();
    const W2 = 1.45, Hc = 3.3, y0 = 0.55;
    const white = '#F1F1EE', teal = '#2AA6B8', dark = '#2B3036', grey = '#9AA1A8';
    const noseL = 3.2;
    const zf = -L / 2 + (head ? noseL : 0), zb = L / 2 - (tail ? noseL : 0);
    g.box(0, y0 + Hc / 2, (zf + zb) / 2, W2 * 2, Hc, zb - zf, white, { taperX: 0.06 });
    g.box(0, y0 + 0.55, (zf + zb) / 2, W2 * 2 + 0.04, 0.5, zb - zf + 0.02, teal);
    g.box(0, y0 + Hc + 0.12, (zf + zb) / 2, W2 * 1.6, 0.25, zb - zf - 1, grey);
    // פנטוגרף על הקרון הראשון
    if (head) { g.box(0, y0 + Hc + 0.5, -L / 4, 0.12, 0.7, 1.6, '#3A3F44'); g.box(0, y0 + Hc + 0.9, -L / 4, 1.4, 0.06, 0.25, '#3A3F44'); }
    for (const [on, sgn] of [[head, -1], [tail, 1]]) {
      if (!on) continue;
      const zc = sgn < 0 ? -L / 2 + noseL / 2 : L / 2 - noseL / 2;
      g.box(0, y0 + Hc * 0.42, zc, W2 * 2, Hc * 0.84, noseL, white, { taperX: 0.12, taperZ: 0.55 });
      g.box(0, y0 + 0.55, zc + sgn * 0.2, W2 * 2 + 0.04, 0.5, noseL - 0.4, teal);
      w.box(0, y0 + Hc * 0.72, zc + sgn * 0.9, W2 * 1.5, Hc * 0.32, 1.2, '#FFFFFF', { taperZ: 0.4 });
      // פנסים
      g.box(-0.9, y0 + 0.9, zc + sgn * (noseL / 2 - 0.05), 0.35, 0.18, 0.06, '#FFF6D8');
      g.box(0.9, y0 + 0.9, zc + sgn * (noseL / 2 - 0.05), 0.35, 0.18, 0.06, '#FFF6D8');
    }
    g.box(0, y0 - 0.15, 0, W2 * 1.7, 0.5, L - 1.5, dark);
    for (const zz of [-L / 2 + 3.2, L / 2 - 3.2]) g.box(0, 0.35, zz, W2 * 1.6, 0.7, 2.6, '#1A1D21');
    for (const sx of [-1, 1]) w.box(sx * (W2 + 0.02), y0 + Hc * 0.6, (zf + zb) / 2, 0.06, 1.15, zb - zf - 1.2, '#FFFFFF');
    // פתחי הדלתות (כהים — "פנים" הקרון כשהדלת פתוחה), שתי דלתות בכל צד
    const doorZ = [-L / 4, L / 4];
    for (const sx of [-1, 1]) for (const dz of doorZ) dk.box(sx * (W2 + 0.025), y0 + 0.15 + 1.05, dz, 0.05, 2.1, DOOR_W + 0.1, '#20262C');
    const body = new THREE.Mesh(g.build(), stdMat({ roughness: 0.35, metalness: 0.25 }));
    const glass = new THREE.Mesh(w.build(), glowMat('#FFD9A0'));
    const doorway = new THREE.Mesh(dk.build(), stdMat({ roughness: 0.6 }));
    const grp = new THREE.Group();
    grp.add(body, glass, doorway);
    body.castShadow = true;
    // כנפי הדלתות (גאומטריה אחת לכל הכנפיים)
    const lg = createGB();
    lg.box(0, 0, 0, 0.06, 2.1, DOOR_W / 2, '#E9E9E5');
    lg.box(0.035, 0.35, 0, 0.02, 0.9, DOOR_W / 2 - 0.16, '#5E7480');
    const leafGeo = lg.build(), leafMat = stdMat({ roughness: 0.4, metalness: 0.3 });
    const leaves = [];
    for (const sx of [-1, 1]) for (const dz of doorZ) for (const sgn of [-1, 1]) {
      const m = new THREE.Mesh(leafGeo, leafMat);
      const z0 = dz + sgn * DOOR_W / 4;
      m.position.set(sx * (W2 + 0.06), y0 + 0.15 + 1.05, z0);
      m.userData = { z0, sgn, side: sx };
      grp.add(m);
      leaves.push(m);
    }
    grp.userData.leaves = leaves;
    grp.userData.doorZ = doorZ;
    return grp;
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
    Promise.all([import('../player/npc/build.js'), import('../player/npc/anim.js')])
      .then(([b, a]) => { npc = { buildNpc: b.buildNpc, createNpcAnim: a.createNpcAnim }; })
      .catch(() => { npc = null; });
  }
  let seedN = 1;
  function person() {
    let it = pool.find((q) => !q.busy);
    if (!it) {
      if (!npc || pool.length >= 14) return null;
      try {
        const look = LOOKS[pool.length % LOOKS.length];
        const b = npc.buildNpc(look, { lods: [1] });
        const anim = npc.createNpcAnim(b, { seed: seedN++, posture: look.age > 65 ? 0.5 : 0.2, energy: 0.5, gesture: 'calm' });
        const root = new THREE.Group(); root.add(b.root); root.name = 'rail-passenger';
        let st = '';
        const p = { root, set(s) { if (s !== st) { st = s; anim.set(s); if (s === 'walk') anim.setWalk(1.15); } }, update(dt) { anim.update(dt); anim.apply(); } };
        it = { p, busy: false };
        pool.push(it);
      } catch { return null; }
    }
    it.busy = true;
    it.p.root.visible = true;
    group.add(it.p.root);
    return it;
  }
  function release(it) { it.busy = false; it.p.root.visible = false; group.remove(it.p.root); }
  const _q = {};
  // נקודה על הרציף: s לאורך המסילה, lat — מרחק מהציר לצד של הרכבת (חיובי = הצד שלה)
  const platPt = (T, st, s, lat) => { P.at(s, _q); const sg = Math.sign(T.off); return [_q.x - _q.tz * lat * sg, st.y + PLAT_UP, _q.z + _q.tx * lat * sg]; };
  function spawnStop(T, st, kind) {
    if (!npc) { loadNpc(); return; }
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

  // ---- עדכון ----
  function update(dt, focus) {
    if (focus) focusRef = focus;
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
      const vt = Math.min(vmax, vAllow, limAt(T.s, T.dir), limAt(T.s + T.dir * 24, T.dir));
      T.v += Math.max(-1.2 * dt, Math.min(0.7 * dt, vt - T.v));
      T.s = P.wrap(T.s + T.dir * T.v * dt);
      // נוסעים מחכים: כשהרכבת מתקרבת (~250 מ')
      if (dist < 250 && T.waitFor !== st.id) { T.waitFor = st.id; spawnStop(T, st, 'on'); }
      if (dist < 0.8 && T.v < 1) {
        T.dwell = dwellT; T.v = 0; T.at = st; T.stops++;
        ctx.emit('transit:arrived', { kind: 'train', line: 'rail', train: T.id, dir: T.dir, stop: st.id, name: st.name, x: Math.round(st.x * 10) / 10, z: Math.round(st.z * 10) / 10 });
        spawnStop(T, st, 'off');
        T.next = T.dir > 0 ? (T.next + 1) % stations.length : (T.next - 1 + stations.length) % stations.length;
      }
    }
    if (walkers.length) updateWalkers(dt);
  }
  const ta = {}, tb = {};
  function place(alpha) {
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
        const lv = c.userData.leaves;
        for (let i = 0; i < lv.length; i++) { const m = lv[i], u = m.userData; m.position.z = u.side > 0 ? u.z0 + u.sgn * openX : u.z0; }
      }
    }
  }
  return {
    trains, stations, path: P,
    update, place,
    count: () => trains.length,
    passengers: () => walkers.length,
    snapshot: () => trains.map((T) => ({ id: T.id, dir: T.dir, s: Math.round(T.s), v: Math.round(T.v * 10) / 10, next: stations[T.next] ? stations[T.next].id : null, at: T.at ? T.at.id : null, door: Math.round(T.door * 100) / 100, stops: T.stops })),
  };
}
