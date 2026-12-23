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
  // ביצועים (שער m01): 2 קריאות לקרון בנסיעה — הגוף (עם הכנפיים הסגורות) והחלונות. בתחנה, כשהדלתות נפתחות:
  // הגוף מתחלף לגרסה עם פתחי הדלתות הכהים בצד הרציף, והכנפיים של הצד הזה — InstancedMesh אחד (4 מופעים).
  const _lm = new THREE.Matrix4();
  function carMesh(L, head, tail) {
    const gc = createGB(), go = createGB(), w = createGB();
    const g = { box: (...a) => { gc.box(...a); go.box(...a); } };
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
    // הדלתות: שתיים בכל צד. כנף = לוח וחלון (החלון כלפי חוץ בשני הצדדים)
    const doorZ = [-L / 4, L / 4];
    const yD = y0 + 0.15 + 1.05;
    const leafInto = (b, sx, z) => {
      b.box(sx * (W2 + 0.06), yD, z, 0.06, 2.1, DOOR_W / 2, '#E9E9E5');
      b.box(sx * (W2 + 0.095), yD + 0.35, z, 0.02, 0.9, DOOR_W / 2 - 0.16, '#5E7480');
    };
    for (const sx of [-1, 1]) for (const dz of doorZ) for (const sgn of [-1, 1]) {
      const z0 = dz + sgn * DOOR_W / 4;
      leafInto(gc, sx, z0);                // סגור: כל הכנפיים בגוף
      if (sx < 0) leafInto(go, sx, z0);    // פתוח: הצד שמול הרציף נשאר סגור
    }
    // פתחי הדלתות (כהים — "פנים" הקרון כשהדלת פתוחה) — רק בגרסה הפתוחה, בצד הרציף
    for (const dz of doorZ) go.box(W2 + 0.025, yD, dz, 0.05, 2.1, DOOR_W + 0.1, '#20262C');
    const mat = stdMat({ roughness: 0.35, metalness: 0.25 });
    const geoClosed = gc.build(), geoOpen = go.build();
    const body = new THREE.Mesh(geoClosed, mat);
    const glass = new THREE.Mesh(w.build(), glowMat('#FFD9A0'));
    const grp = new THREE.Group();
    grp.add(body, glass);
    body.castShadow = true;
    // כנפי צד הרציף (גאומטריה אחת, מופע לכל כנף) — מוצגות רק כשהדלתות לא סגורות
    const lg = createGB();
    leafInto(lg, 1, 0);
    const lgeo = lg.build();
    lgeo.translate(-(W2 + 0.06), -yD, 0);
    const slots = [];
    for (const dz of doorZ) for (const sgn of [-1, 1]) slots.push({ z0: dz + sgn * DOOR_W / 4, sgn });
    const leaves = new THREE.InstancedMesh(lgeo, mat, slots.length);
    leaves.visible = false;
    grp.add(leaves);
    grp.userData.car = { body, leaves, slots, geoClosed, geoOpen, x: W2 + 0.06, y: yD, open: -1 };
    grp.userData.doorZ = doorZ;
    return grp;
  }
  // מצב הדלתות של קרון (openX — כמה כל כנף זזה, 0 = סגור)
  function setDoors(c, openX) {
    const u = c.userData.car;
    const o = Math.round(openX * 100) / 100;
    if (o === u.open) return;
    u.open = o;
    if (o <= 0) { u.body.geometry = u.geoClosed; u.leaves.visible = false; return; }
    u.body.geometry = u.geoOpen;
    u.leaves.visible = true;
    for (let i = 0; i < u.slots.length; i++) {
      const sl = u.slots[i];
      u.leaves.setMatrixAt(i, _lm.makeTranslation(u.x, u.y, sl.z0 + sl.sgn * o));
    }
    u.leaves.instanceMatrix.needsUpdate = true;
    u.leaves.boundingSphere = null;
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
  const freight = R.freight && Array.isArray(R.freight.pts) && (R.freight.terminals || []).length >= 2 ? createFreight({ ctx, R, group, farReg, stdMat, glowMat }) : null;
  const update0 = update, place0 = place;
  function updateAll(dt, focus) { update0(dt, focus); if (freight) freight.update(dt, focus); }
  function placeAll(alpha) { place0(alpha); if (freight) freight.place(alpha); }
  return {
    trains, stations, path: P, freight, near,
    update: updateAll, place: placeAll,
    count: () => trains.length,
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

// ---------- רכבת המשא: קטר דיזל ו-5 קרונות מכולות, הלוך וחזור בין המסופים; בכל עצירה העגורן מעביר מכולה ----------
// (העגורן עצמו מצויר ב-city/rail.js — FR_CRANE: קורה ב-15 מ' מעל ראש המסילה; כאן העגלה, הכבלים, התופסן והמכולה)
const FR = { h: 15, stackLat: 12.4, vmax: 8, dwell: 36, wagons: 5, wagonL: 13.6, locoL: 17.5, gap: 0.9, rigNear: 200 };
// rigNear — עגלת העגורן, התופסן והמכולות שלו מוצגים רק כשהשחקן במרחק ≤ 200 מ' (מעבר לזה — כמה פיקסלים; קריאת ציור לכל עגורן)
function createFreight({ ctx, R, group, farReg, stdMat, glowMat }) {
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
  // עצירה: מרכז הקרון השלישי מתחת לעגורן (s של המסוף)
  const craneUnit = units[3];
  const stopS = (t) => t.s + craneUnit.off; // הקצה הגבוה של הרכבת
  const conts = ['#C0392B', '#2471A3', '#1E8449', '#D68910', '#7D3C98'];
  const mat = stdMat({ roughness: 0.55, metalness: 0.2 });
  function locoMesh(L) {
    const g = createGB();
    g.box(0, 2.1, 0, 2.9, 2.6, L - 4.5, '#D9631E');
    g.box(0, 2.3, -L / 2 + 1.9, 2.9, 3.0, 3.6, '#E8E4DA'); // תא נהג (קדימה = −Z)
    g.box(0, 2.6, -L / 2 + 0.15, 2.4, 1.0, 0.1, '#20262C');
    g.box(0, 0.75, 0, 2.6, 0.5, L - 0.5, '#2B3036');
    for (const zz of [-L / 2 + 3.2, L / 2 - 3.2]) g.box(0, 0.4, zz, 2.4, 0.8, 3.0, '#1A1D21');
    g.box(0, 3.55, 1.5, 0.5, 0.4, 0.5, '#3A3F44'); // ארובה
    g.box(0, 0.9, L / 2 - 0.1, 1.2, 0.3, 0.2, '#F2D04A');
    const m = new THREE.Mesh(g.build(), mat); m.castShadow = true;
    const grp = new THREE.Group(); grp.add(m); return grp;
  }
  function wagonMesh(L, i) {
    const g = createGB();
    g.box(0, 1.15, 0, 2.6, 0.35, L, '#5B4A3A');
    g.box(0, 0.75, 0, 2.2, 0.45, L - 1.5, '#2B3036');
    for (const zz of [-L / 2 + 2.2, L / 2 - 2.2]) g.box(0, 0.4, zz, 2.2, 0.8, 2.4, '#1A1D21');
    const m = new THREE.Mesh(g.build(), mat); m.castShadow = true;
    const cg = createGB();
    cg.box(0, 1.33 + 1.3, 0, 2.44, 2.59, 12.19, conts[i % conts.length]);
    cg.box(0, 1.33 + 1.3, -6.1, 2.3, 2.4, 0.05, '#2A2F35');
    const c = new THREE.Mesh(cg.build(), mat); c.castShadow = true;
    const grp = new THREE.Group(); grp.add(m, c); grp.userData.cont = c; return grp;
  }
  const meshes = units.map((u) => { const m = u.k === 'loco' ? locoMesh(u.L) : wagonMesh(u.L, u.i); m.name = 'freight-' + u.k + (u.i ?? ''); group.add(m); farReg(m); return m; });
  // הקרון שמתחת לעגורן: ריק כשמגיעים לנמל (טוענים), מלא כשמגיעים לשדה התעופה (פורקים)
  const craneWagon = meshes[3];
  // העגלה של כל עגורן: עגלה, כבל, תופסן, מכולה מוחזקת ומכולה שהונחה (על הרציף בשדה התעופה / בערימה בנמל) —
  // רשת אחת לכל עגורן (קריאת ציור אחת במקום חמש; שער m01). הקודקודים (~200) נכתבים מחדש רק כשהמצב משתנה.
  const partGeo = (fn, rot) => { const gb = createGB(); fn(gb); const g = gb.build(); if (rot) g.rotateY(Math.PI / 2); return g; };
  const cranes = terms.map((t) => {
    const parts = [
      partGeo((b) => { b.box(0, 0, 0, 3.2, 1.4, 3.0, '#C79A16'); b.box(0, -0.9, 0, 2.6, 0.4, 2.6, '#3A3F44'); }), // עגלה
      partGeo((b) => b.box(0, -0.5, 0, 0.06, 1, 0.06, '#202428')),                                              // כבל
      partGeo((b) => b.box(0, 0, 0, 2.5, 0.35, 12.2, '#E3B11F'), true),                                         // תופסן
    ];
    const cont = partGeo((b) => b.box(0, -1.3, 0, 2.44, 2.59, 12.19, t.id === 'fr_port' ? '#1E8449' : '#C0392B'), true);
    parts.push(cont, cont); // מוחזקת, שהונחה
    const base = parts.map((g) => g.attributes.position.array);
    const cat = (k) => { const n = parts.reduce((m, g) => m + g.attributes[k].array.length, 0), out = new Float32Array(n); let o = 0; for (const g of parts) { out.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } return out; };
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(cat('position'), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(cat('normal'), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cat('color'), 3));
    const rig = new THREE.Mesh(geo, mat); rig.castShadow = true;
    rig.name = 'freight-crane-' + t.id;
    const a = P.at(t.s, {});
    const sgn = t.stack || 1;
    const ang = Math.atan2(a.tz, a.tx), ytop = t.y + FR.h - 0.6;
    rig.position.set(a.x, ytop, a.z); rig.rotation.y = -ang;
    group.add(rig);
    // לרוחב (לצד הערימה) במערכת של העגורן
    const lat = new THREE.Vector3(-a.tz * sgn, 0, a.tx * sgn).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
    return { t, rig, geo, base, a, nx: -a.tz * sgn, nz: a.tx * sgn, lx: lat.x, lz: lat.z, lat: 0, hang: 2, carry: false, placedVis: t.id === 'fr_port', pl: [0, 0, 0], phase: 0 };
  });
  function writeRig(c) {
    const pos = c.geo.attributes.position.array;
    let o = 0;
    const put = (src, ox, oy, oz, sy, show) => {
      for (let i = 0; i < src.length; i += 3) {
        if (show) { pos[o] = src[i] + ox; pos[o + 1] = src[i + 1] * sy + oy; pos[o + 2] = src[i + 2] + oz; } else { pos[o] = ox; pos[o + 1] = oy; pos[o + 2] = oz; }
        o += 3;
      }
    };
    const x = c.lx * c.lat, z = c.lz * c.lat;
    put(c.base[0], x, 0, z, 1, true);
    put(c.base[1], x, -1.1, z, c.hang + 0.1, true);
    put(c.base[2], x, -1.2 - c.hang, z, 1, true);
    put(c.base[3], x, -1.4 - c.hang, z, 1, c.carry);
    put(c.base[4], c.pl[0], c.pl[1], c.pl[2], 1, c.placedVis);
    c.geo.attributes.position.needsUpdate = true;
  }
  function setPlaced(c, v) { v = !!v; if (v !== c.placedVis) { c.placedVis = v; writeRig(c); } }
  const hz = createHazard(ctx, P);
  const T = { s: stopS(A), v: 0, dir: 1, dwell: FR.dwell, at: A, trips: 0, moved: 0 }; // מתחילה בנמל, בטעינה
  craneWagon.userData.cont.visible = false; // מתחיל בנמל, ריק
  function craneSet(c, lat, hang, carry) {
    c.lat = lat; c.hang = hang; c.carry = !!carry;
    writeRig(c);
  }
  // מצב מנוחה: העגלה מעל הערימה, התופסן למעלה; המכולה שהונחה — על הערימה/הרציף (בגובה המקורי: +1.3 למרכז הגאומטריה)
  for (const c of cranes) {
    const y0 = c.t.y, py = (c.t.id === 'fr_port' ? y0 - 0.3 : y0 + 1.0) + 1.3;
    c.pl = [c.lx * FR.stackLat, py - c.rig.position.y, c.lz * FR.stackLat];
    craneSet(c, FR.stackLat, 2, false);
    // גבול לחיתוך: כל טווח התנועה (מהמסילה עד הערימה, ומהעגלה עד הקרקע)
    c.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.lx * FR.stackLat / 2, -FR.h / 2, c.lz * FR.stackLat / 2), FR.stackLat / 2 + FR.h / 2 + 8);
  }
  // לוח זמנים של העגורן בעצירה (שנ' מתחילת העצירה): [t, lat, hang, carry]
  const deckH = (c) => c.t.y + FR.h - 0.6 - 1.2 - (c.t.y + 1.33 + 2.59 + 0.2); // מהעגלה עד ראש המכולה על הקרון
  function craneAnim(c, tt, load) {
    const hw = deckH(c), hs = hw + (c.t.id === 'fr_port' ? 1.0 : -0.2);
    const K = load // נמל: מהערימה לקרון; שדה התעופה: מהקרון לרציף
      ? [[0, FR.stackLat, 2, 0], [4, FR.stackLat, hs, 0], [6, FR.stackLat, hs, 1], [10, FR.stackLat, 2, 1], [16, 0, 2, 1], [20, 0, hw, 1], [22, 0, hw, 0], [26, 0, 2, 0], [32, FR.stackLat, 2, 0]]
      : [[0, FR.stackLat, 2, 0], [6, 0, 2, 0], [10, 0, hw, 0], [12, 0, hw, 1], [16, 0, 2, 1], [22, FR.stackLat, 2, 1], [26, FR.stackLat, hs, 1], [28, FR.stackLat, hs, 0], [32, FR.stackLat, 2, 0]];
    let i = 0; while (i < K.length - 1 && K[i + 1][0] <= tt) i++;
    const a = K[i], b = K[Math.min(K.length - 1, i + 1)], f = b[0] > a[0] ? Math.max(0, Math.min(1, (tt - a[0]) / (b[0] - a[0]))) : 0, e = f * f * (3 - 2 * f);
    const carry = a[3];
    craneSet(c, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e, carry);
    return i; // שלב
  }
  function update(dt, focus) {
    if (focus) for (const c of cranes) c.rig.visible = (c.a.x - focus.x) ** 2 + (c.a.z - focus.z) ** 2 < FR.rigNear * FR.rigNear;
    if (T.dwell > 0) {
      const c = cranes.find((q) => q.t === T.at);
      const tt = FR.dwell - T.dwell;
      T.dwell -= dt;
      if (c) {
        const load = c.t.id === 'fr_port';
        const ph = craneAnim(c, tt, load);
        // החלפות: בנמל — המכולה מהערימה עוברת לתופסן ואז לקרון; בשדה התעופה — מהקרון לתופסן ואז לרציף
        if (load) { if (ph >= 2) setPlaced(c, false); if (ph >= 6) craneWagon.userData.cont.visible = true; }
        else { if (ph >= 3) craneWagon.userData.cont.visible = false; if (ph >= 7) setPlaced(c, true); }
      }
      if (T.dwell <= 0) {
        if (c) craneSet(c, FR.stackLat, 2, false);
        // המכולה שהונחה בשדה התעופה "נאספת" (משאית) כשהרכבת יוצאת; בנמל — מכולה חדשה מחכה
        for (const q of cranes) setPlaced(q, q.t.id === 'fr_port' ? T.at === B || q.placedVis : q.placedVis && T.at !== q.t);
        ctx.emit('transit:departed', { kind: 'freight', line: 'freight', stop: T.at.id });
        T.dir = T.at === A ? 1 : -1; T.at = null;
      }
      return;
    }
    const target = T.dir > 0 ? stopS(B) : stopS(A);
    const dist = Math.abs(target - T.s);
    const gap = hz.gap(T, T.dir > 0 ? T.s : T.s - len, T.dir, 0, focus, dt);
    const vt = Math.min(FR.vmax, Math.sqrt(2 * 0.5 * Math.max(0, dist - 0.3)) + 0.25, gap);
    T.v += Math.max(-(gap < FR.vmax ? 2.8 : 0.7) * dt, Math.min(0.35 * dt, vt - T.v));
    const ds = T.dir * T.v * dt;
    T.s += ds; T.moved += Math.abs(ds);
    if (dist < 0.5 && T.v < 0.6) {
      T.s = target; T.v = 0; T.at = T.dir > 0 ? B : A; T.dwell = FR.dwell; T.trips++;
      ctx.emit('transit:arrived', { kind: 'freight', line: 'freight', stop: T.at.id, name: T.at.name, x: T.at.x, z: T.at.z });
    }
  }
  const ta = {}, tb = {};
  function place(alpha) {
    const sNow = T.s + (T.dwell > 0 ? 0 : T.dir * T.v * alpha * STEP_S);
    for (let k = 0; k < units.length; k++) {
      const u = units[k], m = meshes[k];
      const sm = sNow - u.off;
      P.at(sm - u.L * 0.35, ta); P.at(sm + u.L * 0.35, tb); // tb — לכיוון הקטר (s עולה)
      m.position.set((ta.x + tb.x) / 2, (ta.y + tb.y) / 2, (ta.z + tb.z) / 2);
      m.rotation.set(Math.atan2(tb.y - ta.y, u.L * 0.7), -Math.atan2(tb.x - ta.x, -(tb.z - ta.z)), 0, 'YXZ');
    }
  }
  function near(x, z, r, out) {
    for (let k = 0; k < meshes.length; k++) {
      const p = meshes[k].position;
      if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) out.push({ x: p.x, y: p.y + 0.2, z: p.z, heading: -meshes[k].rotation.y, len: units[k].L, w: 2.9, h: 3.9, side: T.v > 0.5, v: T.dwell > 0 ? 0 : T.v * T.dir });
    }
  }
  return {
    update, place, near, T, path: P,
    snapshot: () => ({ s: Math.round(T.s), v: Math.round(T.v * 10) / 10, dir: T.dir, at: T.at ? T.at.id : null, trips: T.trips, moved: Math.round(T.moved), loaded: !!craneWagon.userData.cont.visible }),
  };
}
