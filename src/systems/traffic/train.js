// הרכבות על המסילה (world.rail גרסה 2) — נקרא מ-transit.js. r7-trains: כמה סוגי רכבות (train_fleet.js), ונוסעים בהן באמת (rail_walk.js).
// · הגובה מהפרופיל (rail.y): עולות על הגשרים ויורדות לשדה. המהירות — לפי העקומות (תאוצה צדית ≤ 1.1 מ'/ש²) ולפי סוג הרכבת.
// · כמה רכבות על אותה מסילה: כל אחת שומרת מרווח מזו שלפניה, ומחכה מחוץ לתחנה עד שהרציף מתפנה.
// · דלתות ההזזה בצד הרציף נפתחות אחרי העצירה ונסגרות לפני היציאה; השחקן בפתח — הדלת מחכה לו.
// · נוסעים (רק גברים, בחורים וילדים — player/npc) יורדים מהרכבת והולכים ליציאה, ואחרים שחיכו על הרציף עולים — רק כשהשחקן קרוב.
// · השחקן על הרציף והרכבת הבאה עוד רחוקה: היא מתקרבת (מחוץ לטווח הראייה), כדי שלא יחכו יותר מכחצי דקה.
import { flightView as FV } from '../../shared/flight_view.js';
import * as THREE from 'three';
import { citySight } from '../../shared/city_sight.js';
import { RAIL, railPath } from '../../shared/rail.js';
import { stationPlan, PLAT_UP, IN, OUT } from '../../shared/railstation.js';
import { createTrainAtlas, DOOR_W } from './train_mesh.js';
import { keepCached } from '../../core/boot_cache.js';
import { paint as paintIC } from './train_ic.js';
import { paint as paintSteam } from './train_steam.js';
import { XING, xingTrain } from '../../shared/crossing.js';
import { paint as paintFreight, buildFreightLoco, buildFlat, buildTank } from './train_freight.js';
import { KINDS, LINES, slotKind, buildConsist, setDoors, showSigns, spinWheels } from './train_fleet.js';
import { createRailWalk } from './rail_walk.js';
import { createRailBoard } from './rail_board.js';
import { createRailSound } from './rail_sound.js';

const STEP_S = 1 / 60;
const NEAR = 170;         // נוסעים — רק כשהשחקן קרוב לתחנה
const SWAP_R = 620;       // החלפת רכבת / קירוב רכבת רחוקה — רק מעבר למרחק הזה מהשחקן
const HEADWAY = 26;       // המרווח המזערי מהרכבת שלפניי
// רק גברים, בחורים וילדים (לעולם לא אישה או בת מעל גיל 6) — כמו LOOKS ב-missions/jobs/fx.js
const LOOKS = [
  { height: 1.76, age: 42, build: { width: 1.05, belly: 0.3 }, skin: '#c8956f', hair: { style: 'short', color: '#2b221b' }, beard: { style: 'short', color: '#2b221b' }, outfit: { top: 'shirt', shirt: '#9db7d6', main: '#3b4250', trousers: '#3b4250' }, accessories: ['kippah', 'watch'] },
  { height: 1.74, age: 18, build: { width: 0.92 }, skin: '#d9a982', hair: { style: 'short', color: '#3a2a1c' }, outfit: { top: 'shirt', shirt: '#f2f2ee', main: '#22252c', trousers: '#22252c' }, accessories: ['kippah'] },
  { height: 1.24, age: 9, build: { width: 0.9 }, skin: '#e2b391', hair: { style: 'short', color: '#4a3424' }, outfit: { top: 'shirt', shirt: '#e0e6ef', main: '#2c3446', trousers: '#2c3446' }, accessories: ['kippah'] },
  { height: 1.77, age: 50, build: { width: 1.06, belly: 0.5 }, skin: '#c48a64', hair: { style: 'receding', color: '#5b5048' }, beard: { style: 'short', color: '#6a5f57' }, outfit: { top: 'shirt', shirt: '#c9b48a', main: '#4a4038', trousers: '#4a4038' }, accessories: ['kippah', 'watch'] },
  { height: 1.7, age: 70, build: { width: 1.0, belly: 0.4 }, skin: '#c99673', hair: { style: 'receding', color: '#d4d1cb' }, beard: { style: 'full', color: '#e2e0dc' }, outfit: { top: 'suit', shirt: '#ffffff', main: '#26272b', trousers: '#26272b' }, accessories: ['kippah'] },
  { height: 1.3, age: 10, build: { width: 0.9 }, skin: '#d4a07a', hair: { style: 'short', color: '#2a1d14' }, outfit: { top: 'shirt', shirt: '#cfe3c4', main: '#3a3a44', trousers: '#3a3a44' }, accessories: ['kippah'] },
];

export function createTrains({ ctx, cfg, world, group, farReg }) {
  const R = world.rail, P = railPath(R), H = (x, z) => ctx.api('world').heightAt(x, z);
  const short = (n) => n.replace(/^תחנת /, '').replace(' — ', ' · ');
  const stations = (R.stations || []).map((st) => ({ id: st.id, name: st.name, short: short(st.name).replace(' · שדה התעופה', ''), s: st.s, x: st.x, z: st.z, y: st.y, exit: st.exit || null, plan: stationPlan(P, st, H, world) })).sort((a, b) => a.s - b.s);
  if (!stations.length) return null;
  const NSt = stations.length;

  // ---- מגבלת מהירות בעקומות (טבלה כל 4 מ'), עם בלימה מראש לכל כיוון, וזמן נסיעה מצטבר (ללוח הזמנים) ----
  const DS = 4, NS = Math.ceil(P.L / DS), vCurve = new Float32Array(NS), a0 = {}, a1 = {};
  for (let k = 0; k < NS; k++) {
    P.at(k * DS - 8, a0); P.at(k * DS + 8, a1);
    const d = Math.abs(Math.atan2(a0.tx * a1.tz - a0.tz * a1.tx, a0.tx * a1.tx + a0.tz * a1.tz));
    vCurve[k] = Math.sqrt(1.1 * (d > 1e-4 ? 16 / d : 1e9));
  }
  const lim = {};
  for (const kind of Object.keys(KINDS)) for (const dir of [1, -1]) {
    const v = new Float32Array(NS), t = new Float32Array(NS + 1); for (let k = 0; k < NS; k++) v[k] = Math.min(KINDS[kind].vmax, vCurve[k]);
    for (let rep = 0; rep < 2; rep++) for (let i = 0; i < NS; i++) { const k = dir > 0 ? NS - 1 - i : i, nx = dir > 0 ? (k + 1) % NS : (k - 1 + NS) % NS; v[k] = Math.min(v[k], Math.sqrt(v[nx] * v[nx] + 2 * 0.7 * DS)); }
    for (let k = 0; k < NS; k++) t[k + 1] = t[k] + DS / v[k];
    lim[kind + dir] = { v, t };
  }
  const limAt = (q, s) => q.v[((Math.round(P.wrap(s) / DS) % NS) + NS) % NS];
  // זמן נסיעה (שניות) מ-s0 אל s1 בכיוון dir, בלי עצירות
  const runTime = (q, s0, s1, dir) => { const i = Math.floor(P.wrap(s0) / DS), j = Math.floor(P.wrap(s1) / DS), T = q.t[NS], d = dir > 0 ? q.t[j] - q.t[i] : q.t[i] - q.t[j]; return d < 0 ? d + T : d; };

  // ---- האטלס, והרכבות עצמן ----
  const atlas = createTrainAtlas(stations.map((st) => short(st.name)), { paint: [paintIC, paintSteam, paintFreight], keep: (px) => keepCached('train.atlas', px) });
  let nightN = 0, nightV = -1, board = null;
  function night() { if (nightN++ % 30) return; const Rn = ctx.api('render'), n = Rn && Rn.isNight && Rn.isNight() ? 1 : 0; if (n !== nightV) { nightV = n; atlas.night(n); if (board) board.night(n); } }
  const stopsAt = (kind, i) => { const L = KINDS[kind].stops; return !L || L.includes(stations[i].id); };
  const nextIdx = (kind, s, dir) => { // התחנה הבאה שהרכבת עוצרת בה (‎−1 — לא עוצרת)
    if (KINDS[kind].stops && !KINDS[kind].stops.length) return -1;
    let best = -1, bd = 1e9; for (let i = 0; i < NSt; i++) { if (!stopsAt(kind, i)) continue; let d = dir > 0 ? P.wrap(stations[i].s - s) : P.wrap(s - stations[i].s); if (d < 1) d += P.L; if (d < bd) { bd = d; best = i; } }
    return best;
  };
  const tod = () => (ctx.clock ? ctx.clock.tod : 12);
  const trains = [], ta = {}, tb = {}, PO = { x: 0, y: 0, z: 0, h: 0, p: 0 };
  for (const q of LINES) {
    const sets = {}; for (const kind of q.kinds) { const C = buildConsist(kind, q.id + (q.kinds.length > 1 ? '-' + kind : ''), atlas.mat); for (const u of C.units) { group.add(u.grp); farReg(u.grp); u.grp.visible = false; } sets[kind] = C; }
    const T = { id: q.id, dir: q.dir, off: q.dir * RAIL.track, sets, kind: '', C: null, units: null, len: 0, K: null, q: null, s: P.wrap(P.L * q.at), v: 0, dwell: 0, next: 0, door: 0, at: null, stops: 0, near: 0, aboard: false, hold: 0, spin: 0, gap: 1e9 };
    setKind(T, q.kinds.length > 1 ? slotKind(tod()) : q.kinds[0]); trains.push(T);
  }
  atlas.finish();
  // לא מתחילים בתוך תחנה
  for (const T of trains) for (const st of stations) if (Math.abs(P.wrap(T.s - st.s + 100) - 100) < 90) T.s = P.wrap(st.s - T.dir * 95);
  for (const T of trains) { T.next = nextIdx(T.kind, T.s, T.dir); showNext(T); pose(T, T.s); }
  function setKind(T, kind) {
    if (T.C) for (const u of T.C.units) u.grp.visible = false;
    T.kind = kind; T.C = T.sets[kind]; T.units = T.C.units; T.len = T.C.len; T.K = KINDS[kind]; T.q = lim[kind + T.dir]; T.door = 0; T.at = null; T.dwell = 0;
  }
  function showNext(T) { if (T.next >= 0) showSigns(T.C, T.next); }

  // ---- איפה כל קרון (גם לסימולציה וגם לציור): המיתר בין שני הבוגים ----
  function unitPose(T, u, s, o) {
    const m = s + T.dir * (T.len / 2 - u.off), k = u.L * 0.35; P.at(m + T.dir * k, ta); P.at(m - T.dir * k, tb);
    const tx = (ta.tx + tb.tx) / 2, tz = (ta.tz + tb.tz) / 2;
    o.x = (ta.x + tb.x) / 2 - tz * T.off; o.y = (ta.y + tb.y) / 2; o.z = (ta.z + tb.z) / 2 + tx * T.off;
    o.h = Math.atan2(ta.x - tb.x, -(ta.z - tb.z)); o.p = Math.atan2(ta.y - tb.y, 2 * k); return o;
  }
  function pose(T, s) { for (const u of T.units) unitPose(T, u, s, u); }

  // ---- נוסעים ----
  const sight = citySight(() => { const q = ctx.api('render'); return q && q.scene ? q.scene() : null; });
  let focusRef = { x: 0, z: 0 };
  const walkers = [], pool = [];
  let npc = null, npcLoading = false;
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
      if (!npc || making || pool.length >= 16) return null;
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
    let st = '', moved = true; // התנועה מתקדמת בכל צעד, והעצמות נכתבות פעם אחת בפריים (draw)
    const p = { root, set(s) { if (s !== st) { st = s; anim.set(s); if (s === 'walk') anim.setWalk(1.15); } }, update(dt) { anim.update(dt); moved = true; }, draw() { if (moved) { moved = false; anim.apply(); } } };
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
    if (FV.on && (FV.fast || FV.alt > 60)) return; // r5-fly: מלמעלה לא רואים את הנוסעים
    if ((st.x - focusRef.x) ** 2 + (st.z - focusRef.z) ** 2 > NEAR * NEAR) return;
    const doorS = []; for (const u of T.units) if (u.plan) for (const d of u.plan.doors) doorS.push(st.s + T.dir * (T.len / 2 - u.off - d.z)); // מקומי −Z = קדימה
    if (!doorS.length) return;
    const sg = Math.sign(T.off), ex = st.plan.exits.find((e) => e.sg === sg), exitS = ex ? ex.s + 0.6 * ex.m : st.s + 33;
    const n = 3 + ((T.stops * 7 + st.id.length) % 3);
    for (let i = 0; i < n; i++) {
      const it = person(); if (!it) break;
      const ds = doorS[(i * 3 + T.stops) % doorS.length], side = IN + 1.7 + (i % 3) * 0.6;
      if (kind === 'off') { // יוצאים מהדלת, צעד אל הרציף, והולכים אל המדרגות
        const pts = [platPt(T, st, ds, Math.abs(T.off) + 0.3), platPt(T, st, ds, side), platPt(T, st, exitS, side + 0.4), platPt(T, st, exitS, OUT + 2)];
        walkers.push({ it, pts, i: 0, speed: 1.2 + (i % 2) * 0.15, wait: 0.3 + i * 0.7, life: 60, gate: () => T.at === st && T.door > 0.85 });
      } else { // מחכים ליד הדלת, ואחרי שהיורדים יצאו — עולים
        const pts = [platPt(T, st, ds + (i % 2 ? 1.6 : -1.6), side + 0.5), platPt(T, st, ds, Math.abs(T.off) + 2.5), platPt(T, st, ds, Math.abs(T.off) + 0.2)];
        walkers.push({ it, pts, i: 0, speed: 1.1, wait: 3.0 + i * 0.8, life: 90, gate: () => T.at === st && T.door > 0.85 });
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
  const hz = createHazard(ctx, P, () => !!walk.aboard()); // מי שבתוך רכבת לא עומד על הפסים
  const headway = (T) => { // המרחק הפנוי עד הזנב של הרכבת שלפניי באותה מסילה
    let g = 1e9; const f = T.s + T.dir * T.len / 2;
    for (const o of trains) if (o !== T && o.dir === T.dir) { const r = o.s - o.dir * o.len / 2, d = T.dir > 0 ? P.wrap(r - f) : P.wrap(f - r); if (d < g) g = d; }
    return g > P.L - 80 ? 0 : g;
  };
  const farFrom = (s, r) => { P.at(s, _q); return (_q.x - focusRef.x) ** 2 + (_q.z - focusRef.z) ** 2 > r * r; };
  let slotT = 0;
  function slots(dt) {
    if ((slotT -= dt) > 0) return; slotT = 1.5;
    for (const T of trains) { if (!T.sets.cargo) continue; const want = slotKind(tod()); if (want !== T.kind && !T.aboard && T.dwell <= 0 && farFrom(T.s, SWAP_R)) { setKind(T, want); T.next = nextIdx(want, T.s, T.dir); T.waitFor = null; showNext(T); } }
  }
  /** כמה שניות עד שהרכבת תעמוד בתחנה i (0 — עומדת עכשיו, null — לא עוצרת בה) */
  function etaAt(T, i) {
    if (!stopsAt(T.kind, i) || T.next < 0) return null; const S = stations[i]; if (T.at === S && T.door > 0) return 0; if (T.at === S) return 1;
    let t = T.at ? T.dwell : 0, n = 0; const from = T.at ? T.at.s : T.s, far = T.dir > 0 ? P.wrap(S.s - from) : P.wrap(from - S.s);
    for (let k = 0; k < NSt; k++) if (k !== i && stations[k] !== T.at && stopsAt(T.kind, k)) { const d = T.dir > 0 ? P.wrap(stations[k].s - from) : P.wrap(from - stations[k].s); if (d < far) n++; }
    return t + runTime(T.q, from, S.s, T.dir) + n * (T.K.dwell + T.K.vmax * 1.15) + T.K.vmax * 0.6;
  }
  let hurryN = 0;
  const etas = []; // ללוח: הרכבות הבאות בתחנה i, לפי הזמן (מאגר קבוע)
  function departures(i, out = etas) {
    out.length = 0;
    for (const T of trains) { if (!T.eta) T.eta = {}; const e = etaAt(T, i); if (e == null) continue; const q = T.eta; q.T = T; q.t = e; q.kind = T.kind; q.dir = T.dir; q.platform = T.dir > 0 ? 1 : 2; q.to = nextIdx(T.kind, stations[i].s + T.dir * 2, T.dir); out.push(q); }
    return out.sort((a, b) => a.t - b.t);
  }
  /** השחקן מחכה על הרציף (side — ‎1/‎−1): אם הרכבת הבאה עוד רחוקה — מקרבים אותה, כשלא רואים */
  function hurry(i, dir) {
    const S = stations[i]; let best = null, bt = 1e9;
    for (const T of trains) if (T.dir === dir) { const e = etaAt(T, i); if (e != null && e < bt) { bt = e; best = T; } }
    if (!best || bt < 48 || best.aboard) return false;
    const s = P.wrap(S.s - dir * 520); if (!farFrom(s, 330) || !farFrom(best.s, SWAP_R)) return false;
    for (const o of trains) if (o !== best && o.dir === dir) { const a = dir > 0 ? P.wrap(S.s - o.s) : P.wrap(o.s - S.s); if (a < 760) return false; } // מישהו כבר בדרך
    P.at(s, _q); const cam = ctx.api('render').camera(), e = cam && cam.matrixWorld.elements; // לא מול העיניים: מחכים שהמבט יפנה הצידה (עד 12 שנ')
    if (e && hurryN < 12) { const dx = _q.x - e[12], dz = _q.z - e[14], l = Math.hypot(dx, dz) || 1; if ((-e[8] * dx - e[10] * dz) / l > 0.45) { hurryN++; return false; } }
    hurryN = 0; best.s = s; best.v = Math.min(best.K.vmax, 12); best.dwell = 0; best.at = null; best.door = 0; best.next = nextIdx(best.kind, s, dir); best.waitFor = null; showNext(best); pose(best, s); return true;
  }

  // ---- עדכון ----
  function step(T, dt, focus) {
    if (T.dwell > 0) {
      T.dwell -= dt; T.v = 0;
      const since = T.K.dwell - T.dwell; let want = since > 1.2 && T.dwell > 3.5 ? 1 : 0;
      if (!want && since > 2 && T.hold < 14 && walk.inDoor(T)) { want = 1; T.hold += dt; T.dwell = Math.max(T.dwell, 3.4); }
      if (want > 0.5 && T.door < 0.05 && !T.dSnd) { T.dSnd = 1; sound.doors(T, true); } else if (!want && T.door > 0.95 && T.dSnd) { T.dSnd = 0; sound.doors(T, false); }
      T.door += Math.max(-dt / 1.4, Math.min(dt / 1.4, want - T.door));
      if (T.dwell <= 0) { T.door = 0; T.hold = 0; T.dSnd = 0; ctx.emit('transit:departed', { kind: 'train', line: 'rail', train: T.id, type: T.kind, stop: T.at ? T.at.id : null }); walk.departed(T, T.at); T.at = null; }
      return;
    }
    const st = T.next >= 0 ? stations[T.next] : null, K = T.K; let dist = 1e9;
    if (st) { dist = T.dir > 0 ? P.wrap(st.s - T.s) : P.wrap(T.s - st.s); if (dist > P.L - 2) dist = 0; }
    const vStop = Math.sqrt(Math.max(0, 2 * K.brk * Math.max(0, dist - 0.5))) + 0.4;
    const gap = hz.gap(T, P.wrap(T.s + T.dir * T.len / 2), T.dir, T.off, focus, dt), hd = headway(T);
    const vt = Math.min(K.vmax, vStop, limAt(T.q, T.s), limAt(T.q, T.s + T.dir * 24), gap, Math.sqrt(2 * 0.6 * Math.max(0, hd - HEADWAY)));
    T.v += Math.max(-(gap < K.vmax ? 2.8 : 1.25) * dt, Math.min(K.acc * dt, vt - T.v)); if (T.v < 0) T.v = 0;
    T.braking = vt < T.v - 0.3 || (dist < 90 && T.v > 1);
    T.s = P.wrap(T.s + T.dir * T.v * dt); T.spin += T.v * dt;
    if (!st) return;
    if (dist < 260 && T.waitFor !== st.id) { T.waitFor = st.id; spawnStop(T, st, 'on'); walk.approaching(T, st); }
    if (dist < 0.8 && T.v < 1) {
      T.dwell = K.dwell; T.v = 0; T.at = st; T.stops++; T.s = st.s; T.hold = 0;
      ctx.emit('transit:arrived', { kind: 'train', line: 'rail', train: T.id, type: T.kind, dir: T.dir, stop: st.id, name: st.name, x: Math.round(st.x * 10) / 10, z: Math.round(st.z * 10) / 10 });
      spawnStop(T, st, 'off'); T.next = nextIdx(T.kind, st.s + T.dir * 2, T.dir); showNext(T);
    }
  }
  function update(dt, focus) {
    if (focus) focusRef = focus;
    prepare(dt); slots(dt);
    for (const T of trains) {
      // רכבת רחוקה: כל צעד רביעי (מעל 1.2 ק"מ — שמיני), עם הזמן שהצטבר (place מוסיף אותו, והתנועה חלקה)
      T.lag = (T.lag || 0) + dt; if (T.near > 700 * 700 && !T.aboard && T.lag < (T.near > 1200 * 1200 ? Math.min(dt * 7.5, 0.13) : Math.min(dt * 3.5, 0.06))) continue;
      const dts = T.lag; T.lag = 0; step(T, dts, focus);
      const c = T.units[T.units.length >> 1]; T.near = (c.x - focusRef.x) ** 2 + (c.z - focusRef.z) ** 2;
      if (T.near < 460 * 460 || T.aboard) { walk.before(T); pose(T, T.s); walk.carry(T); } else unitPose(T, c, T.s, c);
    }
    if (walkers.length) updateWalkers(dt);
    if (freight) freight.update(dt, focus);
    walk.update(dt); board.update(dt); sound.update(dt);
  }
  function place(alpha, real) {
    night(); const cam = camera();
    for (const T of trains) {
      // הרכבת שהשחקן בתוכה: בדיוק לפי המיקום המצויר שלו (בין הצעד הקודם לנוכחי); האחרות ממשיכות קדימה לפי המהירות
      const s = P.wrap(T.s + (T.dwell > 0 ? 0 : T.dir * T.v * ((T.aboard ? alpha - 1 : alpha) * STEP_S + (T.lag || 0)))), openX = T.door * (DOOR_W / 2 - 0.05);
      for (const u of T.units) { unitPose(T, u, s, PO); const g = u.grp; g.position.set(PO.x, PO.y, PO.z); g.rotation.set(PO.p, -PO.h, 0, 'YXZ'); g.visible = true; if (T.near < 40000) setDoors(u, openX); }
      if (T.kind === 'steam' && cam && (T.units[0].x - cam.x) ** 2 + (T.units[0].z - cam.z) ** 2 < 420 * 420) steam(T, cam, real);
    }
    if (freight) freight.place(alpha);
    walk.frame(alpha, real); board.frame();
    // r8-fast: נוסע שכולו מאחורי בניין לא מצויר (קריאה ו-2,300 משולשים לכל אחד)
    for (const k of walkers) if (k.placed) { const o = k.it.p.root, q = o.position; o.visible = k.it.busy && !sight.hides(q.x - 2, q.x + 2, q.z - 2, q.z + 2, q.y + 2.6); if (o.visible) { try { k.it.p.draw(); } catch { /* */ } } } // העצמות — רק למי שמצויר
  }
  const camera = () => { try { const c = ctx.api('render').camera(); return c ? c.position : null; } catch { return null; } };
  // ---- הקיטור: גלגלים ומוטות מקרוב, ועשן מהארובה (החלקיקים של vehicles/fx) ----
  let puffT = 0; const PUFF = 0.13;
  function steam(T, cam, real) {
    const u = T.units[0]; if (cam && (u.x - cam.x) ** 2 + (u.z - cam.z) ** 2 < 70 * 70) spinWheels(u, T.spin);
    puffT -= real || 0; if (puffT > 0 || !u.chimney) return; puffT = T.v > 0.5 ? PUFF : 0.5;
    const V = ctx.api('vehicles'); if (!V.puff) return; const c = u.chimney, s = Math.sin(u.h), k = Math.cos(u.h), w = T.v < 1 || T.braking ? 0.95 : 0.52;
    V.puff(u.x + c[0] * k - c[2] * s, u.y + c[1], u.z + c[0] * s + c[2] * k, Math.sin(u.h) * T.v * 0.45, 2.2 + T.v * 0.12, -Math.cos(u.h) * T.v * 0.45, w);
  }

  // הקרונות ליד נקודה (לשחקן ברגל וברכב — לא עוברים דרכם). קרון שההליכה בתוכו ועל הרציף מנוהלת ב-rail_walk — מדלגים
  function near(x, z, r, out) {
    for (const T of trains) { if (T.near > 420 * 420 || walk.owns(T)) continue; for (const u of T.units) if ((u.x - x) ** 2 + (u.z - z) ** 2 < r * r) out.push({ x: u.x, y: u.y + 0.3, z: u.z, heading: u.h, len: u.L, w: 2.95, h: 3.8, side: T.v > 0.5, v: T.dwell > 0 ? 0 : T.v }); }
    if (freight) freight.near(x, z, r, out);
  }
  const freight = R.freight && Array.isArray(R.freight.pts) && (R.freight.terminals || []).length >= 2 ? createFreight({ ctx, R, group, farReg, skin: atlas.mat }) : null;
  const api = { ctx, trains, stations, path: P, KINDS, group, atlas, departures, etaAt, hurry, unitPose };
  const sound = createRailSound(api, freight), walk = createRailWalk(api); board = createRailBoard(api);
  api.walk = walk;
  atlas.finish();
  // ---- סיפורי הצד ----
  const beside = (s, dir, back, fwd, me) => trains.some((o) => { if (o === me || o.dir !== dir) return false; const d = P.wrap(dir * (o.s - s) + back); return d < back + fwd; }); // רכבת אחרת על אותה מסילה, בין back מאחורי s ל-fwd לפניה
  const spare = (i, s0, back, fwd) => trains.filter((T) => stopsAt(T.kind, i) && !T.aboard && !beside(P.wrap(stations[i].s - T.dir * s0), T.dir, back, fwd, T))
    .sort((a, b) => (b.kind === 'urban') - (a.kind === 'urban') || b.near - a.near)[0] || null;
  /** "התחנה האחרונה": רכבת רחוקה מקבלת מקום לפני התחנה, כדי שלא יחכו לה שש דקות. מחזיר תוך כמה שניות תגיע (בערך) */
  function call(id, dist = 420) {
    const i = stations.findIndex((q) => q.id === id), st = stations[i]; if (i < 0) return 0;
    const left = (T) => (T.dir > 0 ? P.wrap(st.s - T.s) : P.wrap(T.s - st.s));
    const near1 = trains.find((T) => T.next === i && left(T) < dist + 200); if (near1) return left(near1) / 12;
    const T = spare(i, dist, 150, dist + 60); if (!T) return 0;
    T.s = P.wrap(st.s - T.dir * dist); T.v = Math.min(10, T.K.vmax); T.dwell = 0; T.at = null; T.door = 0; T.next = i; T.waitFor = null; showNext(T); pose(T, T.s);
    return dist / 12;
  }
  /** רכבת עומדת בתחנה בדלתות פתוחות ויוצאת בעוד sec שניות — זו שכבר שם, ואם אין — רכבת רחוקה.
      מחזיר את הדלת הקדמית: נקודות על הרציף (out → mid → in) ומקום למצלמה, {x,y,z} */
  function leave(id, sec = 11) {
    const i = stations.findIndex((q) => q.id === id), st = stations[i]; if (i < 0) return null;
    const T = trains.find((q) => q.at === st && q.dwell > 0) || spare(i, 0, 150, 130); if (!T) return null;
    if (T.at !== st) { T.s = st.s; T.v = 0; T.at = st; T.next = nextIdx(T.kind, st.s + T.dir * 2, T.dir); T.waitFor = null; showNext(T); pose(T, T.s); }
    T.dwell = Math.min(sec, T.K.dwell - 1.3); T.door = 1; T.dSnd = 1; T.hold = 0;
    const u = T.units.find((q) => q.plan && q.plan.doors.length), z = Math.min(...u.plan.doors.map((d) => d.z)), ds = st.s + T.dir * (T.len / 2 - u.off - z), off = Math.abs(T.off);
    const at = (s, lat) => { const q = platPt(T, st, s, lat); return { x: q[0], y: q[1], z: q[2] }; };
    return { in: at(ds, off + 0.1), mid: at(ds, off + 1.7), out: at(ds - T.dir * 3.4, off + 3.0), cam: at(ds + T.dir * 4.6, off + 4.4), door: at(ds, off + 0.8), far: at(ds + T.dir * 40, off + 0.5) };
  }
  return {
    call, leave,
    trains, stations, path: P, freight, near, update, place, departures, walk,
    count: () => trains.length,
    dispose: () => { walk.dispose(); board.dispose(); sound.dispose(); atlas.dispose(); },
    passengers: () => walkers.length,
    snapshot: () => trains.map((T) => ({ id: T.id, kind: T.kind, dir: T.dir, s: Math.round(T.s), v: Math.round(T.v * 10) / 10, next: T.next >= 0 ? stations[T.next].id : null, at: T.at ? T.at.id : null, door: Math.round(T.door * 100) / 100, stops: T.stops, aboard: T.aboard })),
    freightSnapshot: () => (freight ? freight.snapshot() : null),
  };
}

// הרווח (מ') מחזית הרכבת אל מה שעומד על המסילה שלפניה → מהירות מרבית מותרת (1e9 — פנוי). בודק את השחקן (ברגל או ברכב)
// בכל צעד, ואת שאר הרכבים שליד המסילה — פעמיים בשנייה; רק כשהרכבת עד 260 מ' מהשחקן. מי שנתפס ממש לפני החזית — מוסט הצידה.
function createHazard(ctx, P, riding = () => false) {
  const pp = {}, q = {}, vl = [], objs = [];
  let scanT = 0, seenN = 0;
  // המרחק מהמסילה משתנה לכל היותר כמו התנועה של הנקודה: מי שנמדד רחוק נבדק שוב רק אחרי שזז מספיק כדי להגיע אליה.
  // (P.nearest עוברת על כל הקטעים — קודם בכל צעד, לכל רכבת, לשחקן ולכל רכב עומד ליד הפסים)
  const seen = [];
  const onTrack = (x, y, z, off, hw) => {
    const lim = Math.abs(off) + hw;
    for (let i = 0; i < seen.length; i++) { const c = seen[i], r = c.d - lim - 0.01; if (r > 0 && (x - c.x) * (x - c.x) + (z - c.z) * (z - c.z) < r * r) return null; }
    const n = P.nearest(x, z);
    if (n.d > lim) { let c; if (seen.length < 4) { c = { x: 0, z: 0, d: 0 }; seen.push(c); } else { c = seen[seenN]; seenN = (seenN + 1) & 3; } c.x = x; c.z = z; c.d = n.d; return null; }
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
    if (p && Number.isFinite(p.x) && !riding(T)) test(p.x, p.y, p.z, pv ? 2.6 : 0.4, pv ? 2.6 : 1.6, pv);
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
const FR = { vmax: 8, dwell: 36, wagons: 5, live: 4, wagonL: 13.6, tankL: 14, locoL: 17.5, gap: 0.9, deck: 1.33 };
function createFreight({ ctx, R, group, farReg, skin }) {
  const F = R.freight;
  const P = railPath(F);
  const terms = F.terminals.slice().sort((a, b) => a.s - b.s);
  const A = terms[0], B = terms[terms.length - 1];
  const len = FR.locoL + (FR.wagons - 1) * FR.wagonL + FR.tankL + FR.wagons * FR.gap;
  // הקטר בקצה שפונה לשדה התעופה (s גבוה); הקרונות אחריו. כל קרון: [מרכז יחסית לקצה ה-s הגבוה]
  const units = [{ k: 'loco', L: FR.locoL }];
  for (let i = 0; i < FR.wagons; i++) units.push({ k: 'wagon', L: i < FR.live ? FR.wagonL : FR.tankL, i });
  let acc = 0;
  for (const u of units) { u.off = acc + u.L / 2; acc += u.L + FR.gap; }
  const stopS = (t, i = 0) => t.s + units[i + 1].off; // הקצה הגבוה של הרכבת, כשקרון i מתחת לעגורן
  // הקטר והקרונות (train_mesh.js, החומר של רכבת הנוסעים): רשת אחת לכל יחידה
  function locoMesh(L) {
    void L; const q = buildFreightLoco(), m = new THREE.Mesh(q.geo, skin); m.castShadow = true;
    const grp = new THREE.Group(); grp.add(m); grp.userData.farParts = q.far; return grp;
  }
  function wagonMesh(L, i) { // ארבעת קרונות המכולות, ובסוף קרון מכל
    const live = i < FR.live, q = live ? buildFlat(i) : buildTank(2), m = new THREE.Mesh(live ? q.mk(false, false) : q.geo, skin); m.castShadow = true;
    const grp = new THREE.Group(); grp.add(m); grp.userData.farParts = live ? q.empty() : q.far; return grp;
  }
  const meshes = units.map((u) => { const m = u.k === 'loco' ? locoMesh(u.L) : wagonMesh(u.L, u.i); m.name = 'freight-' + u.k + (u.i ?? ''); m.userData.farAll = true; group.add(m); farReg(m); return m; });
  const hz = createHazard(ctx, P, () => man.on); // הנהג עצמו לא מכשול
  const T = { s: stopS(A, 2), v: 0, dir: 1, dwell: 0.01, wait: 0, at: A, trips: 0, moved: 0 }; // מתחילה בנמל, בטעינה
  let ctl = null;
  const aligned = (i) => !!T.at && T.v === 0 && Math.abs(T.s - stopS(T.at, i)) < 0.05;
  function depart() {
    ctx.emit('transit:departed', { kind: 'freight', line: 'freight', stop: T.at.id });
    T.dir = T.at === A ? 1 : -1; T.at = null; T.wait = 0;
  }
  // ---------- נהיגה (r9, m49 "נהג ליום אחד" ועבודת הקטר): השחקן קובע גז ובלם; הבלימה לפני רכב על המסילה נשארת אוטומטית ----------
  // v — מהירות עם סימן (‎+ אל שדה התעופה). עצירה כשהקרון שהעגורן מחכה לו מתחתיו (עד tol מ') — "ננעלים": T.at נקבע, והעגורן האמיתי עובד
  const DR = { vmax: 14, acc: 0.72, rev: 0.5, vrev: 3, brk: 1.25, roll: 0.03 };
  const man = { on: false, thr: 0, brk: 0, v: 0, gap: 1e9, assist: false, want: -1, tol: 1.1, bump: 0, geo: null, geo0: null, dock: null };
  const sLo = len + 2, sHi = P.L - 2;
  function manual(dt, focus) {
    const busy = !!(T.at && ctl && ctl.busy && ctl.busy(T.at === A));
    man.busy = busy; man.bump = 0;
    if (T.at) { T.wait += dt; man.want = ctl ? ctl.station(T.at === A, T.wait) : -1; if (busy || !man.thr) { man.v = T.v = 0; return; } man.last = T.at; T.at = null; T.wait = 0; }
    let v = man.v; const thr = busy ? 0 : man.thr;
    if (thr > 0) v += DR.acc * thr * (v < 0 ? 1.6 : Math.max(0, 1 - v / DR.vmax)) * dt;
    else if (thr < 0) v += DR.rev * thr * (v > 0 ? 0 : Math.max(0, 1 + v / DR.vrev)) * dt;
    const drag = (DR.roll + man.brk * DR.brk) * dt; v = Math.abs(v) <= drag ? 0 : v - Math.sign(v) * drag;
    const dir = v !== 0 ? Math.sign(v) : thr < 0 ? -1 : 1; T.v = Math.abs(v); T.dir = dir;
    man.gap = hz.gap(T, dir > 0 ? T.s : T.s - len, dir, 0, focus, dt);
    const safe = Math.sqrt(2 * 1.6 * Math.max(0, man.gap - 5)); man.assist = Math.abs(v) > safe; // משהו על המסילה: הקטר בולם לבד, גם אם הנהג לא
    if (man.assist) v = dir * Math.max(safe, Math.abs(v) - 3.4 * dt);
    let s = T.s + v * dt; if (s < sLo || s > sHi) { man.bump = Math.abs(v); s = Math.max(sLo, Math.min(sHi, s)); v = 0; }
    // כמעט עומדים, והקרון הנכון כמעט במקום: המצמדים מתיישרים לאט עד המקום המדויק של העגורן
    if (man.dock && Math.abs(v) < 0.16 && thr === 0) { const d = man.dock.s - s, ad = Math.abs(d); if (ad < man.tol) { v = 0; const q = Math.min(ad, 0.4 * dt); s += Math.sign(d) * q; if (ad <= q + 1e-4) { s = man.dock.s; T.at = man.dock.t; T.wait = 0; ctx.emit('loco:docked', { at: T.at.id, i: man.dock.i }); } } }
    T.moved += Math.abs(s - T.s); T.s = s; man.v = v; T.v = Math.abs(v);
  }
  const xn = P.nearest(XING.x, XING.z), sX = xn.d < 3 ? xn.s : null; // מחסום הרכבת של דרך המטענים (shared/crossing.js)
  const drive = {
    len, P, A, B, sLo, sHi, vmax: DR.vmax, terms: { port: A, air: B },
    on: () => man.on,
    /** לוקחים את הקטר. at: 'port' | 'air' | מספר (הקצה הקדמי, s) · i — הקרון שעומד מתחת לעגורן */
    take(at, i = 0) { if (!man.geo) { man.geo0 = meshes[0].children[0].geometry; man.geo = buildFreightLoco({ driver: false }).geo; } meshes[0].children[0].geometry = man.geo; man.on = true; man.thr = man.brk = man.v = 0; man.dock = null; if (at !== undefined) drive.put(at, i); return true; },
    /** מחזירים לאוטומט: עומדת במסוף — ממשיכה משם; באמצע הדרך — ממשיכה אל שדה התעופה */
    free() { if (!man.on) return; man.on = false; man.dock = null; meshes[0].children[0].geometry = man.geo0; T.v = 0; if (!T.at) T.dir = T.s > (stopS(A) + stopS(B)) / 2 && T.s > stopS(B) + 1 ? -1 : 1; },
    put(at, i = 0) { const t = at === 'port' ? A : at === 'air' ? B : null; T.at = t; T.wait = 0; T.v = man.v = 0; T.s = t ? stopS(t, i) : Math.max(sLo, Math.min(sHi, at)); },
    set(thr, brk) { man.thr = thr; man.brk = brk; },
    /** לאן לכוון: קרון i מתחת לעגורן של המסוף. tol — כמה מ' סולחים */
    dock(id, i, tol = 1.1) { const t = id === 'port' ? A : id === 'air' ? B : null; man.dock = t ? { t, i, s: stopS(t, i) } : null; man.tol = tol; return man.dock ? man.dock.s : 0; },
    fill(n = 4) { if (ctl && ctl.fill) ctl.fill(n); }, want: () => man.want,
    state: () => ({ s: T.s, v: man.v, kmh: Math.abs(man.v) * 3.6, at: T.at ? T.at.id : null, busy: !!man.busy, gap: man.gap, assist: man.assist, bump: man.bump, off: man.dock ? man.dock.s - T.s : null }),
    loco: () => meshes[0], point: (s, o = {}) => P.at(s, o),
  };
  function update(dt, focus) {
    if (man.on) manual(dt, focus); else auto(dt, focus);
    xingTrain(sX, T.s - len, T.s, T.dir, T.at && !man.on ? 0 : T.v);
  }
  function auto(dt, focus) {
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
      if (man.on && k === 0 && (p.x - x) ** 2 + (p.z - z) ** 2 < 49) continue; // מי שיושב בתא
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
    drive, update, place, near, T, path: P, aligned, wagonMatrix, head: () => meshes[0].position,
    wagonPos: (i) => { const q = P.at(T.s - units[i + 1].off, {}); return { x: q.x, y: q.y + FR.deck, z: q.z }; },
    terms: [A, B].map((t) => ({ id: t.id, x: P.at(t.s, {}).x, z: P.at(t.s, {}).z, y: t.y, side: side(t) })),
    at: () => (T.at ? T.at.id : null),
    setControl(c) { ctl = c; },
    snapshot: () => ({ s: Math.round(T.s), v: Math.round(T.v * 10) / 10, dir: T.dir, at: T.at ? T.at.id : null, trips: T.trips, moved: Math.round(T.moved), loaded: ctl ? ctl.loaded() : 0 }), // loaded — כמה מכולות מהפנקס על הקרונות
  };
}
