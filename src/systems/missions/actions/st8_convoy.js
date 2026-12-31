// m41 "כל עסק נותן אחד", החצי השני (פרק 8, מכונה 136): שלוש משאיות צפונה, הגשר הצף, ושורה של אנשים שמעבירה מיד ליד.
//   m41_city   — מהשוק אל הדרך: אנשים מנופפים, ואז קיצור אל הצפון · m41_bridge — דרך העפר והגשר: לאט, אחרת גלים
//   m41_unload — כל הכפר בשורה: F מעביר הלאה, וכל דבר מגיע למקום שלו
// בלי כישלון: מהר מדי על הגשר — הגלים עולים, המשאית עוצרת רגע, ויוני צועק על העוגה.
import * as THREE from 'three';
import { clamp, dist, headingOf } from './ch56_kit.js';
import { groundY } from '../jobs/fx.js';
import { createDriver } from '../driver.js';
import { logAction } from './real.js';
import { tools, lerp, smooth, seen } from './st7_kit.js';
import { nroad } from '../../../shared/north.js';
import { VILLAGE, HOUSES, BRIDGE, WATER } from '../../../shared/north8.js';
import { N8, hold, sim, loc, bridge, noCard } from './st8_world.js';
import { YARD, TRUCK, truckAt, loaded, giftsOf } from './st8_load.js';
import { itemsFor, balance } from './st8_cargo.js';

const world = (k) => { let W = N8.get(); if (W && !W.held) W = hold(k); if (W && !N8.ready()) sim(0); return N8.ready() ? W : null; };
const day = (E, h) => { const t = E.tod(); if (t < h - 3 || t > h + 2.5) { try { E.api('core').setTime(h); } catch { /* */ } } };
export const ROAD = [...nroad('n8a').pts, ...nroad('n8t').pts.slice(1), [BRIDGE.x, BRIDGE.z0 - 4], [BRIDGE.x, BRIDGE.z1 + 4], ...nroad('n8k').pts.slice().reverse().slice(0, -5)];
const lenOf = (P) => { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return S; };
export const RS = lenOf(ROAD), RL = RS[RS.length - 1];
export const at = (s) => { s = clamp(s, 0, RL); let i = 1; while (i < ROAD.length - 1 && RS[i] < s) i++; const t = (s - RS[i - 1]) / (RS[i] - RS[i - 1] || 1); return { x: lerp(ROAD[i - 1][0], ROAD[i][0], t), z: lerp(ROAD[i - 1][1], ROAD[i][1], t), heading: headingOf(ROAD[i][0] - ROAD[i - 1][0], ROAD[i][1] - ROAD[i - 1][1]) }; };
export const where = (p) => { let b = 0, bd = 1e9; ROAD.forEach((q, i) => { const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d < bd) { bd = d; b = i; } }); return RS[b]; };
export const START = at(16), STOP = at(RL), S_BR = [where({ x: BRIDGE.x, z: BRIDGE.z0 }), where({ x: BRIDGE.x, z: BRIDGE.z1 })];

// המטען של שתי המשאיות האחרות, ונסיעה אחרי המשאית שלנו: על הקו, במרווח קבוע
function follow(k, S) {
  const { E, V } = k; S.cars = S.cars || []; if (S.cars.length) return; const P = E.pos();
  [['lighttruck', '#2f6fb0'], ['sport', '#e6402e']].forEach(([type, color], i) => { const role = i ? 'shuki_coupe' : 'works_truck', s = Math.max(0, where(P) - 15 - i * 13), q = at(s), vid = E.spawnNpc(k.M, role, { x: q.x, z: q.z, heading: q.heading }, { driver: 'ai' }); void type; void color; if (vid) S.cars.push({ vid, drv: createDriver(ROAD, { speed: 9, startS: s }), gap: 15 + i * 12 }); });
  k.onTick((dt) => { const me = where(E.pos()); for (const c of S.cars) { const v = V.get(c.vid); if (!v) continue; const s = c.drv.progress(), room = me - s - c.gap, out = c.drv.control(v, dt, clamp(room * 0.6, 0, 11)); if (room < 1) { out.controls.throttle = 0; out.controls.brake = 0.8; } V.setControls(c.vid, out.controls); if (out.teleport && room > 6) V.teleport(c.vid, out.teleport); } });
}
const inTruck = (k, vid) => k.E.pos().vid === vid && (!k.P.seated || k.P.seated()); // יושב, ולא בדרך אל הדלת
function yoni(k, vid) { if (!k.N) return; if (!k.get('yoni')) { const p = k.E.pos(); k.npc('yoni', { x: p.x + 2, z: p.z, h: 0 }, { keep: true }); } if (k.y8 !== vid) { if (k.N.board('yoni', { vid, seat: 'front', instant: true, priority: 1 })) k.y8 = vid; } }
// משאית של המשימה: st.req מפנה אליה, גם אחרי טעינה
function myTruck(k, pose) { const vid = truckAt(k, pose); if (vid) loaded(k, vid); k.st.req = { role: TRUCK }; return vid; }

function cityStage(k) {
  const { E, st, V } = k, T = tools(k), out = { x: 1366, z: 1856 }; let vid = null, mode = 'go', t = 0; const END = (() => { const n = E.env().net, r = n.nearest(1391, 1872, { maxDist: 160 }) || { x: 1391, z: 1872 }; return { x: r.x, z: r.z }; })(); void out;
  function folk() { const C = k.crowd(60); if (C.list.length) return; const A = { x: YARD.x + 6, z: YARD.z }, dx = END.x - A.x, dz = END.z - A.z, L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L; for (let i = 0; i < 40; i++) { const u = 6 + (i % 20) * ((L - 4) / 20), s = i < 20 ? 1 : -1, o = s * (5.2 + Math.abs(Math.sin(i * 7)) * 1.8); const x = A.x + (dx / L) * u + nx * o, z = A.z + (dz / L) * u + nz * o; if (E.env().net.nearest(x, z, { maxDist: 5 })) continue; C.add({ x, z, h: headingOf(-nx * s, -nz * s) }); } C.cheer = 0.8; }
  return {
    reopen: true, tick(dt) {
      t += dt; if (!vid || !V.get(vid)) vid = myTruck(k, { ...YARD }); const p = E.pos(); day(E, 13); folk(); k.crowd(60).face = p;
      if (inTruck(k, vid)) { yoni(k, vid); if (mode === 'go') { mode = 'drive'; st.phase = 'drive'; T.say('go'); k.dirty(); } }
      if (mode === 'drive' && (dist(p, END) < 16 || dist(p, YARD) > 75)) { mode = 'cut'; k.lock(true); T.fade(true, 500); k.after(0.75, () => { V.teleport(vid, START); k.after(0.35, () => { T.fade(false, 600); k.lock(false); mode = 'done'; }); }); }
      return mode === 'done' ? 'done' : 'hold';
    },
    target: () => ({ x: END.x, z: END.z, radius: 14, label: 'צפונה' }), objective: () => 'הובל את השיירה צפונה', save: () => null, exit() { st.req = undefined; }, debug: () => ({ mode, end: END, vid }),
  };
}

function bridgeStage(k) {
  const { E, st, V } = k, T = tools(k), F = {}; let vid = null, W = null, wave = 0, t = 0, stopT = 0, told = 0, bal = 0, calm = 0, best = 0;
  const items = itemsFor(giftsOf(E)), P8 = E.flag('ch8_cargo'); bal = Array.isArray(P8) ? Math.abs(balance(items, P8)) : 0;
  return {
    reopen: true, tick(dt) {
      t += dt; W = world(k); day(E, 15.6); if (!vid || !V.get(vid)) { const d = st.stgData; vid = myTruck(k, at(d && d.s ? d.s : 16)); } if (!W) return 'hold'; if (!W.pont) bridge(true); W.wantOpen = 1; const p = E.pos(), v = V.get(vid);
      if (inTruck(k, vid)) { yoni(k, vid); follow(k, F); T.say('radio'); }
      const s = where(p), on = v && Math.abs(v.x - BRIDGE.x) < 5 && v.z < BRIDGE.z0 + 1 && v.z > BRIDGE.z1 - 1; W.loadBy = true; W.load = [v ? { x: v.x, z: v.z, m: 0.24 } : null, ...(F.cars || []).map((c) => { const q = V.get(c.vid); return q ? { x: q.x, z: q.z, m: 0.12 } : null; })].filter(Boolean); best = Math.max(best, s);
      if (s > S_BR[0] - 42) T.say('see');
      // הגלים: מהירות על הגשר. מטען לא מאוזן — קצת יותר מהר
      if (on) { const over = Math.max(0, p.kmh - 17) / 14; wave = clamp(wave + (over > 0 ? over * (0.75 + bal * 0.7) : -0.55) * dt, 0, 1.15); if (wave > 1.05 && stopT <= 0) { stopT = 1.7; told++; k.sound('splashSmall'); T.say(told > 1 ? 'cake2' : 'cake', null, 5); k.lock(true); k.dirty(); } } else wave = Math.max(0, wave - 0.8 * dt);
      if (stopT > 0) { stopT -= dt; try { V.setControls(vid, { throttle: 0, brake: 1, steer: 0, handbrake: 1 }); } catch { /* */ } wave = Math.max(0.2, wave - 0.5 * dt); if (stopT <= 0) { k.lock(false); k.dirty(); } }
      W.wave = clamp(wave, 0, 1); sim(dt); if (on !== k.on) { k.on = on; k.dirty(); if (on) { st.phase = 'bridge'; T.say('on'); } } T.hint(on ? ['↑'] : [], on ? (p.kmh > 17 ? 'לאט! הגלים עולים' : 'לאט, ככה. עד 17 קמ"ש') : null, ''); void calm;
      if (s > S_BR[1] + 6 && !on) { T.say('off'); if (dist(p, STOP) < 13 && p.kmh < 9) return 'done'; }
      return 'hold';
    },
    target: () => (k.on ? { x: BRIDGE.x, z: BRIDGE.z1 - 3, radius: 5, label: 'הגדה' } : where(E.pos()) < S_BR[0] - 4 ? { x: BRIDGE.x, z: BRIDGE.z0 + 5, radius: 8, label: 'הגשר הצף' } : { x: STOP.x, z: STOP.z, radius: 11, label: 'הרחבה' }),
    objective: () => (stopT > 0 ? 'רגע. מחכים שהגלים יירגעו' : k.on ? 'עבור את הגשר לאט' : where(E.pos()) < S_BR[0] ? 'סע אל הגשר הצף' : 'סע אל הרחבה, ועצור'),
    save: () => ({ s: Math.min(best, S_BR[0] - 12) }), exit() { T.hint([], null); st.req = undefined; if (W) { W.loadBy = false; W.wave = 0; } }, debug: () => ({ mode: 'road', s: where(E.pos()) | 0, on: !!k.on, wave: +wave.toFixed(2), stop: stopT > 0, vid }),
  };
}

// ---------- השורה: מהמשאית אל הבתים ----------
const DROP = (n) => { const h = HOUSES[n % HOUSES.length]; return { ...loc(h, h.w * 0.24 - (n > 7 ? 2.4 : 0), h.d / 2 + 2.0), h: h.a }; };
function unloadStage(k) {
  const { E, st, V, N } = k, T = tools(k), D = st.stgData; let vid = null, W = null, n = D ? D.n | 0 : 0, mode = 'go', fly = [], t = 0, C = null, line = [], busy = 0, end = false; const total = itemsFor(giftsOf(E)).length;
  const MEN = [{ id: 'baruch' }, { id: 'yoni' }, { id: 'shabtai' }, { id: 'elyakim' }]; let TP = null, YP = null;
  function begin() {
    vid = myTruck(k, STOP); st.req = undefined; C = loaded(k, vid); const v = V.get(vid), h = v.heading; for (const g of C.goods.splice(Math.max(0, total - n))) g.userData.dispose(); TP = { x: v.x, z: v.z, h }; const back = loc(TP, 0, -6.4); YP = { ...loc(TP, -1.1, -6.2), h: h + Math.PI };
    // השורה יוצאת מאחורי המשאית ומתעקלת אל הרחבה
    const to = { x: VILLAGE.x - 3, z: VILLAGE.z - 7 }, side = loc(TP, -8, -5); line = []; for (let i = 0; i < 9; i++) { const u = (i + 1) / 9, a = 1 - u, x = a * a * back.x + 2 * a * u * side.x + u * u * to.x, z = a * a * back.z + 2 * a * u * side.z + u * u * to.z; line.push({ x, z }); }
    const cr = k.crowd(46); if (!cr.list.length) { line.forEach((q, i) => { const r = line[Math.min(8, i + 1)], b = line[Math.max(0, i - 1)], ph = headingOf(r.x - b.x, r.z - b.z) + Math.PI / 2; if (i < 4) k.npc(MEN[i].id, { ...q, h: ph }, { keep: true }); else cr.add({ x: q.x, z: q.z, h: ph, kind: i % 2 ? 'man' : 'bochur' }); }); for (let i = 0; i < 16; i++) { const a = i * 0.39, q = { x: VILLAGE.x + Math.cos(a) * (6 + (i % 3)), z: VILLAGE.z - 3 + Math.sin(a) * (6 + (i % 3)) }; if (dist(q, TP) < 6 || line.some((o) => dist(o, q) < 1.6)) continue; cr.add({ x: q.x, z: q.z, h: headingOf(TP.x - q.x, TP.z - q.z), kind: i % 3 ? 'kid' : 'man' }); } cr.face = TP; cr.cheer = 0.35; }
    k.P.exit(true); T.stand(YP); k.lock(true); mode = 'pass'; day(E, 16.4); const cm = loc(TP, -11.5, -11.5), lk = loc(TP, -2.6, -3.2), y = groundY(E, TP.x, TP.z); T.hold({ x: cm.x, y: y + 3.6, z: cm.z, lx: lk.x, ly: y + 1.3, lz: lk.z, fov: 54 }); T.say('start'); st.phase = 'p' + n; k.dirty(); for (let i = 0; i < n; i++) rest(i); k._l = { TP, line };
  }
  const items = () => itemsFor(giftsOf(E));
  function rest(i) { const it = items()[total - 1 - i], q = DROP(i), g = k.group(); if (!it) return; import('./st8_goods.js').then((m) => { if (k.dead) return; const o = m.makeGood(it.kind || it.id, it.w); o.position.set(q.x, groundY(E, q.x, q.z), q.z); o.rotation.y = -q.h; g.add(o); k.onDispose(() => o.userData.dispose()); }); }
  function pass() { // הדבר העליון יורד מהמשאית, עובר מיד ליד לאורך השורה, ומונח ליד בית
    const g = C.goods.pop(); if (!g) return; k.group().attach(g); const from = g.position.clone(), it = items()[total - 1 - n] || items()[0], P = [from, ...line.map((q) => new THREE.Vector3(q.x, groundY(E, q.x, q.z) + 1.05, q.z))], d = DROP(n); P.push(new THREE.Vector3(d.x, groundY(E, d.x, d.z) + 0.02, d.z)); fly.push({ g, P, u: 0, h: d.h, it }); n++; st.phase = 'p' + n; k.sound('place'); k.pose('give', {}); k.after(0.45, () => k.pose(null)); logAction(k.M, k.s, E, 'unload', it.id); const key = it.id === 'cake' ? 'cake' : it.id === 'glass' ? 'glass' : it.gift ? 'gift' : null; if (key) T.say(key); k.dirty();
  }
  return {
    reopen: true, tick(dt) {
      t += dt; W = world(k); if (!W) return 'hold'; if (!W.pont) bridge(true); W.wantOpen = 1; sim(dt); if (mode === 'go') begin(); busy = Math.max(0, busy - dt); if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      for (const f of fly.slice()) { f.u += dt / 0.42; const i = Math.floor(f.u), a = f.P[Math.min(i, f.P.length - 1)], b = f.P[Math.min(i + 1, f.P.length - 1)], e = smooth(f.u - i); f.g.position.lerpVectors(a, b, i >= f.P.length - 1 ? 1 : e); if (i < f.P.length - 1) f.g.position.y += Math.sin(e * Math.PI) * 0.22; f.g.rotation.set(0, lerp(f.g.rotation.y, -f.h, dt * 2), 0); if (i < 4 && N && f.last !== i) { f.last = i; N.gesture && N.gesture(MEN[i].id, 'open', 0.8); } if (f.u >= f.P.length - 1) { f.g.rotation.y = -f.h; fly.splice(fly.indexOf(f), 1); k.crowd(46).cheer = 0.7; k.after(1, () => { k.crowd(46).cheer = 0.35; }); } }
      if (mode === 'pass') { noCard(k, dt); day(E, 16.4); T.hint(n < total ? ['F'] : [], n < total ? 'העבר הלאה' : null, `${n} מתוך ${total}`); if (n >= total && !fly.length && !k.busy()) { mode = 'talk'; T.hint([], null); const sh = loc(TP, -3.6, -8.4), y = groundY(E, sh.x, sh.z), a = loc(TP, -5.4, -4.4); k.npc('shimon', { ...sh, h: headingOf(YP.x - sh.x, YP.z - sh.z) }, { keep: true }); k.dialogue(T.lines('end'), { wide: { x: a.x, y: y + 1.9, z: a.z, lx: (sh.x + YP.x) / 2, ly: y + 1.35, lz: (sh.z + YP.z) / 2, fov: 46 }, then: () => { mode = 'end'; } }); } }
      if (mode === 'end') { E.setFlag('north_gifts', true); return 'done'; } void end; void WATER; return 'hold';
    },
    interact() { if (mode !== 'pass' || busy > 0 || n >= total || !C.goods.length) return false; busy = 0.55; pass(); return true; },
    target: () => null, objective: () => (mode === 'pass' ? `F — העבר הלאה · ${n} מתוך ${total}` : 'כל הכפר בא'), save: () => (mode === 'pass' || mode === 'talk' ? { n } : null), exit() { T.hint([], null); k.lock(false); st.req = undefined; for (const f of fly.splice(0)) f.g.userData.dispose(); if (C) C.drop(); }, debug: () => ({ mode, n, total }),
  };
}
export const STAGES = { m41_city: seen(cityStage), m41_bridge: seen(bridgeStage), m41_unload: seen(unloadStage) };
