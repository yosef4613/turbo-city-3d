// סוגי שלבים לסיפורי הצד של מכונה 80:
//   ss_room   — נכנסים בהליכה למבנה, ומחפשים בכמה מקומות בתוך החדרים (F בכל מקום). {room, spots:[{room, at:[x,z], text, r}], right, missLines, lines}
//   ss_bus    — אוטובוס קו 5 נוסע לבד, עוצר בתחנות ופותח דלתות; השחקן נוסע אחריו. {route, stops:[{x,z,sec}], sayAt}
//   ss_people — אוספים אנשים ברכב, אחד אחרי השני, ומביאים אותם לתחנה בזמן. {items:[{at, board:[…], say}], to, time}
//   ss_busride — יוסף נוהג באוטובוס, והאנשים יושבים בו. {at, riders, sayAt, onDamage}
//   ss_escort — השחקן נוסע לפני האוטובוס, והוא אחריו. {at, riders, maxGap, sayAt}
//   ss_train  — מחכים לרכבת אמיתית שנכנסת לתחנה. {station, at, lines, who}
//   ss_paint  — מחזיקים F ליד הרכב: משייפים ומתגלות אותיות, או צובעים. {role, mode: 'sand' | 'paint', colorFlag, lines}
// הכול דטרמיניסטי; מה שנוצר בשלב נמחק ב-exit, חוץ מהאוטובוס והרכב של הגמ"ח (M.vehicles — המנוע מנקה בסוף הסיפור).
import { createDriver } from '../driver.js';
import { buildPath } from '../routes.js';
import { pointAlong, polyLength } from '../roadnet.js';
import { REAL, D, clamp, lerp, headingOf, fwdX, fwdZ, createCam, sideShot, lockPlayer, sfx, npcPath } from '../actions/ch34_kit.js';
import { makeProp } from '../actions/props.js';
import './props_b.js';

const api = (E, id) => { try { return E.api(id); } catch { return null; } };
const V = (E) => E.api('vehicles');
const say = (M, E, lines, done, kind = 'scene') => (lines && lines.length ? E.say(M, { kind, lines }, done) : done && done());
// תנאי לפי דגל: {flag, is} — על שורה או על קבוצה
export const passes = (E, q) => !q || !q.if || (q.if.is === undefined ? !!E.flag(q.if.flag) : q.if.not !== undefined ? E.flag(q.if.flag) !== q.if.not : E.flag(q.if.flag) === q.if.is);
const talkOf = (E, q) => { const L = (q.lines || (q.say && q.say.lines) || []).filter((l) => passes(E, l)); return L.length ? { kind: q.kind || (q.say && q.say.kind) || 'scene', lines: L } : null; };
const isKeyed = (E) => E.actionDown && E.actionDown();
const npcs = (E) => REAL.npcOf(E);

// ---------- מבנים ----------
const rooms = (E) => { try { const C = E.api('city'); return C && typeof C.rooms === 'function' ? C.rooms() || null : null; } catch { return null; } };
const ss_room = {
  enter(M, s, st, E) {
    st.done = []; st.right = Number.isInteger(s.right) ? s.right : Math.floor(E.rng().next() * s.spots.length) % s.spots.length;
    st.acts = []; st.R = null; st.req = null;
    const K = rooms(E); st.door = K && K.has && K.has(s.room) ? K.door(s.room) : null;
  },
  save: (st) => ({ done: st.done, right: st.right }),
  restore(M, s, st, E, q) { if (q && Array.isArray(q.done)) { st.done = q.done.slice(); if (Number.isInteger(q.right)) st.right = q.right; } },
  arm(M, s, st, E, R) {
    st.R = R; st.acts = [];
    s.spots.forEach((q, i) => {
      if (st.done.includes(i)) return;
      const id = `${s.id}.${i}`;
      R.addAction({ id, room: q.room, at: q.at, r: q.r || 1.6, text: q.text, first: true, any: true, run: (r) => { r.work(1.7, 'מחפש…', () => ss_room.found(M, s, st, E, i), { sfx: 'click' }); } });
      st.acts.push(id);
    });
    E.stepChanged(M);
  },
  found(M, s, st, E, i) {
    if (st.fin || st.done.includes(i)) return;
    if (st.R && st.R.removeAction) st.R.removeAction(`${s.id}.${i}`);
    const hit = i === st.right || st.done.length >= s.spots.length - 1;
    st.done.push(i);
    E.stepChanged(M);
    if (hit) { st.busy = true; sfx(E, 'pickup'); if (s.found && st.R) st.R.toast(s.found, 'info', 4200); say(M, E, s.lines, () => { st.fin = true; }); return; }
    const ml = s.missLines && s.missLines[(st.done.length - 1) % s.missLines.length];
    if (ml) say(M, E, [ml]); else E.notify('לא כאן');
  },
  tick(M, s, st, E) {
    if (st.fin) return 'done';
    const K = rooms(E);
    if (!st.door || !K) { if (!st.busy) { st.busy = true; say(M, E, s.lines, () => { st.fin = true; }); } return null; } // אין מבנה — הסיפור לא נתקע
    const R = K.building && K.building() === s.room && K.R ? K.R() : null;
    if (R !== st.R) { st.R = null; if (R && !st.busy) ss_room.arm(M, s, st, E, R); E.stepChanged(M); }
    return null;
  },
  exit(M, s, st) { if (st.R && st.R.removeAction) for (const id of st.acts) st.R.removeAction(id); },
  target(M, s, st, E) {
    if (!st.door) return null;
    if (!st.R) return { x: st.door.x, z: st.door.z, radius: 4, label: s.where || '' };
    return null;
  },
  objective: (M, s, st) => (st.busy ? s.objective : st.R ? `${s.objective} · ${st.done.length}/${s.spots.length}` : `היכנס ל${s.where || 'מבנה'}`),
};

// ---------- האוטובוס ----------
const BUS = 'bus5';
const doorsOf = (E, vid, k) => { try { const v = V(E); if (v.setDoor) for (const sd of ['right', 'front', 'rear']) v.setDoor(vid, sd, k); } catch { /* */ } };
function busAt(M, E, pose) {
  const old = E.roleVehicle(M, BUS);
  if (old) return M.vehicles[BUS];
  const vid = V(E).spawn('bus', { x: pose.x, z: pose.z, heading: pose.heading || 0, color: 0x2f6fb0, driver: 'none', lock: true });
  if (vid) M.vehicles[BUS] = vid;
  return vid;
}
// אנשים שיושבים באוטובוס: צמודים לרכב בקואורדינטות מקומיות (נראים דרך החלונות)
const SEATS = [[-0.8, -2.6], [0.8, -1.6], [0.8, -0.6], [-0.8, 0.4], [-0.8, 2.8], [0.8, 1.4]];
function seatIn(E, vid, ids, driver) {
  const N = npcs(E); if (!N) return;
  const put = (id, x, z) => {
    const v0 = V(E).get(vid); if (!v0) return;
    if (!N.get(id)) N.spawn(id, { x: v0.x, z: v0.z, heading: v0.heading });
    N.follow(id, () => { const v = V(E).get(vid); if (!v) return null; const c = Math.cos(v.heading), q = Math.sin(v.heading); return { x: v.x + x * c - z * q, y: v.y + 0.42, z: v.z + x * q + z * c, heading: v.heading, state: 'sit' }; });
  };
  ids.forEach((id, i) => put(id, SEATS[i % SEATS.length][0], SEATS[i % SEATS.length][1]));
  if (driver) put(driver, -0.7, -4.6);
}
function standUp(E, ids) { const N = npcs(E); if (N) for (const id of ids) if (N.get(id)) { N.follow(id, null); N.despawn(id); } }
const sayAlong = (M, s, st, E, k) => { // sayAt: לפי חלק מהדרך (0–1)
  const L = s.sayAt || [];
  for (let i = 0; i < L.length; i++) { if (st.said[i] || !(k >= L[i].at) || E.busy(M)) continue; st.said[i] = true; const g = talkOf(E, L[i]); if (g) E.say(M, g); return; }
};

const ss_bus = {
  enter(M, s, st, E) {
    st.said = {}; st.at = -1; st.go = false; st.wait = 0; st.sd = [];
    const b = buildPath(s.route, E.env()); st.path = b.path; st.total = polyLength(st.path);
    const s0 = clamp(st.s0 || 0, 0, st.total - 10), p = pointAlong(st.path, s0 + 1);
    st.vid = busAt(M, E, p); st.drv = createDriver(st.path, { speed: 11, startS: s0 });
    st.stops = (s.stops || []).map((q) => { let bs = 0, bd = 1e9; for (let k = 0; k < st.total; k += 6) { const w = pointAlong(st.path, k), d = D(w, q); if (d < bd) { bd = d; bs = k; } } return { s: bs, sec: q.sec || 8, done: bs < s0 }; });
    seatIn(E, st.vid, [], s.driver);
  },
  save: (st) => ({ s: st.drv ? Math.round(st.drv.progress()) : 0, sd: st.said }),
  restore(M, s, st, E, q) { if (q && q.s > 20) { st.s0 = q.s; ss_bus.enter(M, s, st, E); st.said = q.sd || {}; const p = pointAlong(st.path, q.s); V(E).teleport(st.vid, { x: p.x, z: p.z, heading: p.heading }); } },
  tick(M, s, st, E, dt) {
    const p = E.pos(), v = E.vehicle(st.vid);
    if (!v) { delete M.vehicles[BUS]; st.vid = busAt(M, E, st.drv.poseAt(st.drv.progress() + 2)); seatIn(E, st.vid, [], s.driver); return null; }
    const d = D(p, v);
    if (!st.go) { V(E).setControls(st.vid, { brake: 1, handbrake: 1 }); if (d < 70 && p.vid) { st.go = true; E.stepChanged(M); } return null; }
    const S = st.drv.progress();
    if (st.wait > 0) {
      st.wait -= dt; V(E).setControls(st.vid, { brake: 1, handbrake: 1 });
      doorsOf(E, st.vid, st.wait > 1 ? 1 : 0);
      return null;
    }
    const q = st.stops.find((x) => !x.done);
    const left = q ? q.s - S : 1e9;
    if (q && left < 5) { q.done = true; st.wait = q.sec; if (s.atStop && !st.saidStop) { st.saidStop = true; E.say(M, talkOf(E, s.atStop)); } return null; }
    const want = Math.min(d > 170 ? 4 : d > 110 ? 8 : 11.5, q ? Math.max(3, left * 0.35) : 99);
    const o = st.drv.control(v, dt, want);
    V(E).setControls(st.vid, o.controls);
    if (o.teleport && d > 25) V(E).teleport(st.vid, o.teleport);
    sayAlong(M, s, st, E, S / st.total);
    if (st.drv.state.done) { doorsOf(E, st.vid, 1); return d < 60 ? 'done' : null; }
    return null;
  },
  target(M, s, st, E) { const v = E.vehicle(st.vid); return v ? { x: v.x, z: v.z, radius: 14, label: 'קו 5' } : null; },
  objective(M, s, st, E) { const v = E.vehicle(st.vid); if (!v) return s.objective; const d = Math.round(D(E.pos(), v)); return st.go ? `${s.objective} · ${d} מ׳` : `סע אל האוטובוס · ${d} מ׳`; },
};

// ---------- אוספים אנשים ----------
const ss_people = {
  enter(M, s, st, E) {
    st.k = st.k || 0; st.phase = 'go'; st.in = st.in || []; st.t = 0;
    st.L = s.items.map((q) => ({ ...q, tg: E.place(q.at, 'road') }));
    st.to = E.place(s.to, 'road');
    ss_people.show(M, s, st, E);
  },
  save: (st) => ({ k: st.k, t: Math.round(st.t) }),
  restore(M, s, st, E, q) { if (!q || !q.k) return; ss_people.clear(st, E, true); st.k = q.k; st.t = Math.min(q.t || 0, (s.time || 0) * 0.6); const p = E.pos(); st.in = []; for (let i = 0; i < st.k && i < st.L.length; i++) st.in.push(...st.L[i].board); const N = npcs(E); if (N && p.vid) for (const id of st.in) { N.spawn(id, { x: p.x, z: p.z }); N.board(id, { vid: p.vid, instant: true }); } ss_people.show(M, s, st, E); },
  show(M, s, st, E) { // האנשים של התחנה הנוכחית מחכים על המדרכה
    const q = st.L[st.k], N = npcs(E); if (!q || !N) return;
    const w = REAL.sidewalkNear ? REAL.sidewalkNear(E, q.tg, 2.4) || q.tg : q.tg; st.spot = w;
    q.board.forEach((id, i) => { const a = (w.h || 0) + Math.PI / 2, o = (i - (q.board.length - 1) / 2) * 1.05; N.spawn(id, { x: w.x + fwdX(a) * o, z: w.z + fwdZ(a) * o, heading: w.h || 0 }); });
  },
  tick(M, s, st, E, dt) {
    const p = E.pos(), N = npcs(E);
    if (s.time) { st.t += dt; if (st.t > s.time) return { fail: 'time' }; }
    if (st.k >= st.L.length) { // כולם ברכב — אל התחנה
      if (s.riding && !st.rid && st.d0 && D(p, st.to) < st.d0 / 2) { st.rid = true; E.say(M, s.riding); }
      if (D(p, st.to) > (s.radius || 16) || p.kmh > 8) return null;
      return 'done';
    }
    const q = st.L[st.k];
    if (st.phase === 'go') {
      const d = D(p, st.spot || q.tg);
      if (N && d < 60 && !st.wv) { st.wv = true; for (const id of q.board) N.wave(id, true); }
      if (d < 13 && p.vid && p.kmh < 6) { st.phase = 'talk'; st.b = 0; if (N) for (const id of q.board) { N.wave(id, false); N.lookAt(id, p.x, null, p.z); } E.say(M, talkOf(E, { ...q.say }), () => { st.phase = 'board'; st.b = 0; }); E.stepChanged(M); }
      return null;
    }
    if (st.phase === 'board') {
      if (!st.b) for (const id of q.board) if (N) N.board(id, { vid: p.vid, seat: ['rearR', 'rearL', 'rearM', 'front'] });
      st.b += dt;
      const all = !N || q.board.every((id) => { const r = N.riding(id); return r && r.phase === 'in'; });
      if (all || st.b > 12) {
        if (!all && p.vid) for (const id of q.board) { const r = N.riding(id); if (!r || r.phase !== 'in') { N.unride(id); if (!N.board(id, { vid: p.vid, instant: true })) N.despawn(id); } } // אין מושב פנוי — הולך ברגל, יחכה בתחנה
        st.in.push(...q.board); st.k++; st.phase = 'go'; st.wv = false; st.b = 0; st.d0 = D(p, st.to);
        ss_people.show(M, s, st, E); E.stepChanged(M);
      }
    }
    return null;
  },
  clear(st, E, all) { const N = npcs(E); if (!N) return; const q = st.L && st.L[st.k]; for (const id of [...(all ? st.in : []), ...(q ? q.board : [])]) if (N.get(id)) { N.unride(id); N.despawn(id); } },
  exit(M, s, st, E) { ss_people.clear(st, E, true); },
  target(M, s, st, E) { const q = st.L[st.k]; if (!q) return { ...st.to, radius: s.radius || 16, label: 'האוטובוס' }; const w = st.spot || q.tg; return { x: w.x, z: w.z, radius: 12, label: (q.at && q.at.label) || '' }; },
  extra: (M, s, st) => st.L.slice(st.k + 1).map((q) => ({ x: q.tg.x, z: q.tg.z, label: (q.at && q.at.label) || '' })),
  objective(M, s, st) {
    const left = s.time ? Math.max(0, Math.ceil(s.time - st.t)) : 0, tx = s.time ? ` · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '', q = st.L[st.k];
    return (st.phase === 'board' ? 'חכה שיעלו' : q ? q.hint || s.objective : s.back || 'חזור אל האוטובוס') + ` · ${st.k}/${st.L.length}` + tx;
  },
  timeLeft: (M, s, st) => (s.time ? Math.max(0, s.time - st.t) : null),
};

// ---------- יוסף נוהג בקו 5 ----------
const ss_busride = {
  enter(M, s, st, E) {
    st.said = {}; st.to = E.place(s.at, 'road');
    const p = E.pos(), b = E.roleVehicle(M, BUS);
    if (!b) busAt(M, E, E.shoulder(E.place(s.from || s.at, 'road'), 0));
    st.vid = M.vehicles[BUS];
    const v = E.vehicle(st.vid) || p; st.d0 = Math.max(60, D(v, st.to));
    seatIn(E, st.vid, s.riders || [], null);
    try { V(E).setLock && V(E).setLock(st.vid, false); } catch { /* */ }
  },
  tick(M, s, st, E, dt) {
    const p = E.pos();
    if (!E.vehicle(st.vid)) { delete M.vehicles[BUS]; ss_busride.enter(M, s, st, E); return null; }
    if (p.vid !== st.vid) {
      const b = E.vehicle(st.vid);
      doorsOf(E, st.vid, 1);
      if (!p.vid && D(p, b) < 8.5) { const F = E.input && E.input.pressed && E.input.pressed('action'); if (F) { api(E, 'player').enter(st.vid); doorsOf(E, st.vid, 0); E.stepChanged(M); } }
      return null;
    }
    if (!st.in) { st.in = true; doorsOf(E, st.vid, 0); E.stepChanged(M); }
    const d = D(p, st.to);
    sayAlong(M, s, st, E, 1 - d / st.d0);
    if (d < (s.radius || 16) && p.kmh < 6) { doorsOf(E, st.vid, 1); return 'done'; }
    return null;
  },
  event(M, s, st, E, type, e) { if (type === 'vehicle:collision' && e.vid === st.vid && (e.impulse || 4) > 3 && !st.hit) { st.hit = true; if (s.onDamage) E.say(M, talkOf(E, s.onDamage)); } },
  exit(M, s, st, E) { standUp(E, s.riders || []); },
  target(M, s, st, E) { const v = E.vehicle(st.vid); return st.in ? { ...st.to, radius: s.radius || 16 } : v ? { x: v.x, z: v.z, radius: 7, label: 'קו 5' } : null; },
  objective: (M, s, st) => (st.in ? s.objective : 'F — עלה לאוטובוס'),
};

// ---------- השחקן מפנה את הדרך, והאוטובוס אחריו ----------
const ss_escort = {
  enter(M, s, st, E) {
    st.said = {}; st.to = E.place(s.at, 'road'); st.trail = null;
    if (!E.roleVehicle(M, BUS)) busAt(M, E, E.shoulder(E.place(s.from || s.at, 'road'), 0));
    st.vid = M.vehicles[BUS]; const v = E.vehicle(st.vid); st.d0 = Math.max(60, D(v || E.pos(), st.to));
    seatIn(E, st.vid, s.riders || [], s.driver); doorsOf(E, st.vid, 0);
    // האוטובוס נוסע בדרך של הכבישים אל היעד; המהירות שלו לפי המרחק מהשחקן
    st.path = E.routePath([{ x: v.x, z: v.z }, st.to]) || [[v.x, v.z], [st.to.x, st.to.z]];
    st.drv = createDriver(st.path, { speed: 12 });
  },
  tick(M, s, st, E, dt) {
    const p = E.pos(), v = E.vehicle(st.vid);
    if (!v) { delete M.vehicles[BUS]; ss_escort.enter(M, s, st, E); return null; }
    const d = D(p, v), dp = D(p, st.to), dv = D(v, st.to);
    // השחקן לפניו — נוסע; השחקן מאחור או רחוק מדי — מחכה לו
    const ahead = dp < dv + 6;
    const far = d > (s.maxGap || 90);
    st.lag = far ? (st.lag || 0) + dt : 0;
    if (st.lag > 6 && !st.warned) { st.warned = true; E.notify('חכה לאוטובוס — הוא מאחוריך'); }
    if (d < 70) st.warned = false;
    const want = !p.vid ? 0 : ahead ? clamp((d - 14) * 0.45, 0, 13.5) : dp < 40 ? 6 : 0;
    const near = dv < 14;
    const o = st.drv.control(v, dt, near ? 0 : want);
    V(E).setControls(st.vid, want < 0.5 || near ? { brake: 1, handbrake: 1 } : o.controls);
    if (o.teleport && want > 2 && d > 20) V(E).teleport(st.vid, o.teleport);
    sayAlong(M, s, st, E, 1 - dv / st.d0);
    if (dp < (s.radius || 22) && (near || st.drv.state.done) && p.kmh < 9) { doorsOf(E, st.vid, 1); return 'done'; }
    return null;
  },
  exit(M, s, st, E) { standUp(E, [...(s.riders || []), s.driver].filter(Boolean)); },
  target: (M, s, st) => ({ ...st.to, radius: s.radius || 22 }),
  objective(M, s, st, E) { const v = E.vehicle(st.vid), p = E.pos(); return `${s.objective} · האוטובוס ${v ? Math.round(D(p, v)) : 0} מ׳ מאחוריך`; },
};

// ---------- הרכבת ----------
const ss_train = {
  events: () => ['transit:arrived'],
  enter(M, s, st, E) {
    st.at = E.place(s.at, 'foot'); st.t = 0; st.arr = -1; st.req = { foot: true };
    const N = npcs(E); if (N && s.who) for (const [i, id] of s.who.entries()) if (!N.get(id)) N.spawn(id, { x: st.at.x + 0.9 + i, z: st.at.z + 0.6, heading: Math.PI });
    try { const T = E.api('traffic'); if (T.callTrain) st.called = T.callTrain(s.station, s.dist || 420); } catch { /* */ }
  },
  tick(M, s, st, E, dt) {
    st.t += dt;
    if (s.lines && !st.said && st.t > 2.5 && D(E.pos(), st.at) < 25) { st.said = true; say(M, E, s.lines); }
    if (st.arr >= 0) { st.arr += dt; if (st.arr > 0.7 && st.hn === 1) { st.hn = 2; sfx(E, 'horn', 0.9); } return st.arr > (s.after || 6) && !E.busy(M) ? 'done' : null; }
    if (st.t > (s.max || 75)) ss_train.arrive(st, E); // הרכבת התעכבה — הסיפור ממשיך
    return null;
  },
  arrive(st, E) { if (st.arr >= 0) return; st.arr = 0; st.hn = 1; sfx(E, 'horn', 0.9); },
  event(M, s, st, E, type, e) { if (type === 'transit:arrived' && e && e.kind === 'train' && e.stop === s.station) { ss_train.arrive(st, E); M.dirty = true; } },
  target: (M, s, st) => ({ x: st.at.x, z: st.at.z, radius: 5 }),
  objective: (M, s, st) => (st.arr >= 0 ? 'הרכבת נכנסת לתחנה' : s.objective),
};

// ---------- הרכב של הגמ"ח: משייפים וצובעים ----------
const ss_paint = {
  enter(M, s, st, E) {
    st.k = 0; st.at = E.place(s.at, 'road'); st.vid = E.ensureRole(M, s.role, E.shoulder(st.at, 2)); st.phase = 'go'; st.req = null;
    if (s.mode === 'sand') st.L = makeProp('old_letters', {});
    else st.from = null;
    ss_paint.hang(s, st, E);
  },
  hang(s, st, E) { // האותיות על דופן ימין של הרכב
    if (!st.L) return; const o = V(E).object3d ? V(E).object3d(st.vid) : null; if (!o) return;
    const sp = V(E).spec((E.vehicle(st.vid) || {}).type) || {}; o.add(st.L.group); st.L.group.position.set((sp.w || 1.85) / 2 + 0.03, 0.62, 0.35); st.L.group.rotation.y = Math.PI / 2; st.hung = o;
  },
  save: (st) => ({ k: Math.round(st.k * 100) / 100 }),
  restore(M, s, st, E, q) { st.k = Math.min(0.9, (q && q.k) || 0); },
  stand(st, E) { const v = E.vehicle(st.vid); if (!v) return null; const c = Math.cos(v.heading), q = Math.sin(v.heading), x = 1.75, z = 0.35; return { x: v.x + x * c - z * q, z: v.z + x * q + z * c, v }; },
  tick(M, s, st, E, dt) {
    if (st.phase === 'say') { if (st.cam) st.cam.tick(dt); return st.fin ? 'done' : null; }
    const w = ss_paint.stand(st, E); if (!w) { st.vid = E.ensureRole(M, s.role, E.shoulder(st.at, 2)); ss_paint.hang(s, st, E); return null; }
    if (!st.hung && st.L) ss_paint.hang(s, st, E);
    const p = E.pos(), near = !p.vid && D(p, w) < 2.6;
    if (near !== st.near) { st.near = near; M.dirty = true; }
    const on = near && isKeyed(E);
    if (on && !st.on) { REAL.faceTo && REAL.faceTo(E, w.v.x, w.v.z); lockPlayer(E, true); const P = api(E, 'player'); if (P.setAction) P.setAction('work'); st.cam = createCam(E, { hud: true }); st.cam.hold(sideShot({ x: w.v.x, y: (w.v.y || 0) + 0.9, z: w.v.z }, { x: w.x, z: w.z }, { dist: 3.4, up: 0.9, fov: 46 })); }
    if (!on && st.on) ss_paint.off(st, E);
    st.on = on;
    if (!on) return null;
    st.k = Math.min(1, st.k + dt / (s.seconds || 6)); st.snd = (st.snd || 0) + dt; if (st.snd > 0.7) { st.snd = 0; sfx(E, s.mode === 'sand' ? 'click' : 'splash', 0.35); }
    const pc = Math.round(st.k * 20); if (pc !== st.pc) { st.pc = pc; M.dirty = true; }
    if (st.L) st.L.open(st.k);
    if (s.mode === 'paint' && st.k > 0.5 && !st.col) { st.col = true; const c = (s.colors || {})[E.flag(s.colorFlag)]; if (c) V(E).setColor(st.vid, c); }
    if (st.k >= 1) { ss_paint.off(st, E, true); st.phase = 'say'; E.play('clank'); say(M, E, (s.lines || []).filter((l) => passes(E, l)), () => { st.fin = true; }); }
    return null;
  },
  off(st, E, keep) { lockPlayer(E, false); const P = api(E, 'player'); if (P.setAction) P.setAction(null); if (st.cam && !keep) { st.cam.end(); st.cam = null; } st.on = false; },
  exit(M, s, st, E) { ss_paint.off(st, E); if (st.cam) st.cam.end(); if (st.L) st.L.dispose(); },
  wantsInteract: () => true,
  target(M, s, st, E) { const w = ss_paint.stand(st, E); return w ? { x: w.x, z: w.z, radius: 2.6, label: s.where || 'הרכב' } : null; },
  objective: (M, s, st) => (st.phase === 'say' ? s.objective : st.near ? `החזק F · ${s.label || s.objective} ${Math.round(st.k * 100)}%` : s.objective),
};

export const HANDLERS = { ss_room, ss_bus, ss_people, ss_busride, ss_escort, ss_train, ss_paint };
void lerp; void headingOf; void npcPath;
