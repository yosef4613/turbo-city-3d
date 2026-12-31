// סוגי שלבים וסימנים בעולם לסיפורי הצד של מכונה 80 (data/story/side: book, 118, bus5, station, gemach):
//   ss_room   — נכנסים בהליכה למבנה, ומחפשים בכמה מקומות בתוך החדרים (F בכל מקום). {room, spots:[{room, at:[x,z], text, r}], right, missLines, lines}
//   ss_bus    — אוטובוס קו 5 נוסע לבד, עוצר בתחנות ופותח דלתות; השחקן נוסע אחריו. {route, stops:[{x,z,sec}], sayAt}
//   ss_people — אוספים אנשים ברכב, אחד אחרי השני, ומביאים אותם לתחנה בזמן. {items:[{at, board:[…], say}], to, time}
//   ss_busride — יוסף נוהג באוטובוס, והאנשים יושבים בו. {at, riders, sayAt, onDamage}
//   ss_escort — השחקן נוסע לפני האוטובוס, והוא אחריו. {at, riders, maxGap, sayAt}
//   ss_train  — מחכים לרכבת אמיתית שנכנסת לתחנה. {station, at, lines, who}
//   ss_paint  — מחזיקים F ליד הרכב: מרכיבים, משייפים (ומתגלות אותיות) או צובעים. {role, mode: 'fix' | 'sand' | 'paint', colorFlag, crew, lines}
//   ss_fly    — טסים במסוק (מכונה 74, vehicles.air). {from: איפה הוא מחכה, to: {x,z,r}, land: false — רק עוברים מעל, time, meter, riders, sayAt}
//   ss_hold   — מחזיקים F מול תפאורה שכבר עומדת בעולם. {act: 'c118' (חיתוך המנעול ופתיחת המכולה), at, reach, seconds, lines}
//   ss_cut    — הלילה עובר: החשכה קצרה, מקום ושעה חדשים. {to, tod}
// הכול דטרמיניסטי; מה שנוצר בשלב נמחק ב-exit, חוץ מהאוטובוס והרכב של הגמ"ח (M.vehicles — המנוע מנקה בסוף הסיפור).
import * as THREE from 'three';
import { addFx, removeFx } from '../jobs/fx.js';
import { createDriver } from '../driver.js';
import { buildPath } from '../routes.js';
import { pointAlong, polyLength, progressOn } from '../roadnet.js';
import { registerMark } from './world.js';
import { condOk } from './cond.js';
import { weekday } from '../../../shared/shabbat.js';
import { REAL, D, clamp, lerp, headingOf, fwdX, fwdZ, createCam, sideShot, lockPlayer, sfx, npcPath, showMeter } from '../actions/ch34_kit.js';
import { makeProp, canvasTex, plane, text } from '../actions/props.js';
import './props_b.js';

const api = (E, id) => { try { return E.api(id); } catch { return null; } };
const V = (E) => E.api('vehicles');
const say = (M, E, lines, done, kind = 'scene') => (lines && lines.length ? E.say(M, { kind, lines }, done) : done && done());
const passes = (l) => condOk(l.if);
const talkOf = (E, q) => { const L = (q.lines || (q.say && q.say.lines) || []).filter(passes); return L.length ? { kind: q.kind || (q.say && q.say.kind) || 'scene', lines: L } : null; };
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
      const an = q.anchor && R.anchor ? R.anchor(q.anchor) : null; // עוגן של המבנה, או מקום מדויק בחדר
      R.addAction({ id, room: an ? an.room : q.room, at: an ? { x: an.x, z: an.z } : q.at, storey: an ? an.storey : undefined, r: q.r || 1.6, text: q.text, first: true, any: true, run: (r) => { r.work(1.7, 'מחפש…', () => ss_room.found(M, s, st, E, i), { sfx: 'click' }); } });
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
    if (hit) { st.busy = true; ss_room.exit(M, s, st); sfx(E, 'pickup'); if (s.found && st.R) st.R.toast(s.found, 'info', 4200); say(M, E, s.lines, () => { st.fin = true; }); return; }
    const ml = s.missLines && s.missLines[(st.done.length - 1) % s.missLines.length];
    if (ml) say(M, E, [ml]); else E.notify('לא כאן');
  },
  tick(M, s, st, E) {
    const K = rooms(E);
    if (st.fin) { // מצאנו — יוצאים בהליכה, ורק אז הסיפור ממשיך ברחוב
      const inn = !!(K && K.inside && K.inside()) && s.exit !== false;
      if (inn !== st.out) { st.out = inn; E.stepChanged(M); }
      return inn ? null : 'done';
    }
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
  // לבדיקה האוטומטית: כאילו נמצא כאן
  manual(M, s, st, E, name) { if (name !== 'ss-go' || st.busy) return false; ss_room.found(M, s, st, E, st.right); return true; },
  objective: (M, s, st) => (st.out ? 'צא החוצה, דרך הדלת' : st.busy ? s.objective : st.R ? `${s.objective} · ${st.done.length}/${s.spots.length}` : `היכנס ל${s.where || 'מבנה'}`),
};

// ---------- האוטובוס ----------
const BUS = 'bus5';
let SIGN = null; // [יעד, מספר] על שלטי האוטובוס — סיפור אחר עם אותו אוטובוס (rehearsal)
const BOX = new THREE.BoxGeometry(1, 1, 1), DARK = new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: 0.9 }), GLASS = new THREE.MeshStandardMaterial({ color: 0x35506b, roughness: 0.25, metalness: 0.3 });
// הדלתות של האוטובוס (לרכב עצמו אין כנפיים נפרדות): פתח חשוך ושתי כנפיים שמחליקות החוצה, על דופן ימין
const DOORS = new Map(); // vid → { g, wings, k, want }
function doorsOf(E, vid, want) {
  let q = DOORS.get(vid);
  if (!q) {
    const o = V(E).object3d ? V(E).object3d(vid) : null; if (!o) return;
    q = { g: new THREE.Group(), wings: [], k: 0, want: 0 };
    for (const z of [-4.75, 0.6]) {
      const hole = new THREE.Mesh(BOX, DARK); hole.scale.set(0.02, 1.95, 1.25); hole.position.set(1.292, 1.42, z); q.g.add(hole);
      for (const sd of [-1, 1]) { const w = new THREE.Mesh(BOX, GLASS); w.scale.set(0.03, 1.95, 0.6); w.position.set(1.31, 1.42, z + sd * 0.31); w.userData = { z, sd }; q.wings.push(w); q.g.add(w); }
    }
    o.add(q.g); DOORS.set(vid, q);
    if (SIGN) { // האוטובוס של המקהלה: עטיפה משלו בשני הצדדים, ובלי הפרסומת המתחלפת של העיר (city/brands/wraps.js)
      o.userData.noWrap = true;
      const paint = (g, W, H) => { const s = g.createLinearGradient(0, 0, W, 0); s.addColorStop(0, '#0a1c56'); s.addColorStop(0.5, '#1f63d6'); s.addColorStop(1, '#0a1c56'); g.fillStyle = s; g.fillRect(0, 0, W, H); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect((i * 389) % W, (i * 83) % H, 3 + (i % 3), 3 + (i % 3)); } g.fillStyle = '#ffd35a'; g.fillRect(0, H - 16, W, 16); text(g, SIGN[0], W / 2, H * 0.44, H * 0.5, '#ffd35a', 900); text(g, 'בניצוח מרדכי', W / 2, H * 0.8, H * 0.19, '#ffffff', 800); };
      for (const [w, x, z, ry] of [[3.42, 1.31, -2.2, Math.PI / 2], [6, -1.31, 0.7, -Math.PI / 2]]) { const t = plane(w, 1.42, canvasTex(w > 4 ? 1024 : 512, Math.round(((w > 4 ? 1024 : 512) * 1.42) / w), paint), { r: 0.45, e: 0.12 }); t.position.set(x, 1.83, z); t.rotation.y = ry; o.add(t); }
    }
    for (const [w, h, x, y, z, ry, big] of [[1.9, 0.46, 0, 2.72, -6.03, Math.PI, 1], [2.6, 0.5, 1.3, 2.62, -2.2, Math.PI / 2, 0], [2.6, 0.5, -1.3, 2.62, -2.2, -Math.PI / 2, 0], [1.1, 0.5, 0, 2.6, 6.03, 0, 1]]) { const t = plane(w, h, canvasTex(512, Math.round((512 * h) / w), (g, W, H) => { g.fillStyle = '#14181d'; g.fillRect(0, 0, W, H); text(g, (SIGN || [])[1] || '5', W * 0.86, H * 0.54, H * 0.82, '#ffc928', 900, 'ltr'); text(g, (SIGN || [])[0] || 'מול הים', W * 0.4, H * 0.54, H * (big ? 0.5 : 0.56), '#ffc928', 800); }), { ds: true, e: 0.5 }); t.position.set(x, y, z); t.rotation.y = ry; o.add(t); }
    q.fx = { frame(dt) { if (!q.g.parent || !E.vehicle(vid)) { removeFx(q.fx); DOORS.delete(vid); return; } q.k += clamp(q.want - q.k, -dt * 1.3, dt * 1.3); q.g.visible = q.k > 0.01; for (const w of q.wings) { w.position.z = w.userData.z + w.userData.sd * (0.31 + 0.56 * q.k); w.position.x = 1.31 + 0.07 * Math.min(1, q.k * 4); } } };
    addFx(q.fx);
  }
  if (q.want !== want) { q.want = want; sfx(E, 'doorOpen', 0.7); }
}
function busAt(M, E, pose) {
  if (E.roleVehicle(M, BUS)) return M.vehicles[BUS];
  const vid = E.spawnNpc(M, BUS, { x: pose.x, z: pose.z, heading: pose.heading || 0 }, { driver: 'ai' }); // 'none' ישן ולא זז עם setControls
  if (vid) { M.vehicles[BUS] = vid; doorsOf(E, vid, 0); }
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
  ids.forEach((id, i) => id && put(id, SEATS[i % SEATS.length][0], SEATS[i % SEATS.length][1]));
  if (driver) put(driver, -0.7, -4.6);
}
const talksNow = (M, E) => { const N = npcs(E); return E.busy(M) || !!(N && N.conversing && N.conversing()); };
function standUp(E, ids) { const N = npcs(E); if (N) for (const id of ids) if (N.get(id)) { N.follow(id, null); N.despawn(id); } }
const sayAlong = (M, s, st, E, k) => { // sayAt: לפי חלק מהדרך (0–1), או לפי הדרך שנסעו — כשהכביש עוקף ומתרחק קודם מהיעד
  const L = s.sayAt || [];
  if (st.d0) { const p = E.pos(); if (st.lp) st.run = (st.run || 0) + Math.min(30, D(p, st.lp)); st.lp = { x: p.x, z: p.z }; k = Math.max(k, Math.min(0.95, st.run / (st.d0 * 1.7) || 0)); }
  for (let i = 0; i < L.length; i++) { if (st.said[i] || !(k >= L[i].at) || E.busy(M)) continue; st.said[i] = true; const g = talkOf(E, L[i]); if (g) E.say(M, g); return; }
};

const ss_bus = {
  enter(M, s, st, E) {
    st.req = { vehicle: true }; st.said = {}; st.at = -1; st.go = false; st.wait = 0; st.sd = [];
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
    if (o.teleport && (d > 25 || (st.jam = (st.jam || 0) + 1) > 1)) { st.jam = 0; V(E).teleport(st.vid, o.teleport); }
    sayAlong(M, s, st, E, S / st.total);
    if (st.drv.state.done) { doorsOf(E, st.vid, 1); return d < 60 ? 'done' : null; }
    return null;
  },
  exit(M, s, st, E) { if (s.driver) standUp(E, [s.driver]); V(E).setControls(st.vid, { brake: 1, handbrake: 1 }); },
  target(M, s, st, E) { const v = E.vehicle(st.vid); return v ? { x: v.x, z: v.z, radius: 14, label: 'קו 5' } : null; },
  objective(M, s, st, E) { const v = E.vehicle(st.vid); if (!v) return s.objective; const d = Math.round(D(E.pos(), v)); return st.go ? `${s.objective} · ${d} מ׳` : `סע אל האוטובוס · ${d} מ׳`; },
};

// ---------- אוספים אנשים ----------
const ss_people = {
  enter(M, s, st, E) {
    st.req = { vehicle: true }; st.k = st.k || 0; st.phase = 'go'; st.in = st.in || []; st.t = 0;
    st.L = s.items.map((q) => ({ ...q, tg: E.place(q.at, 'road') }));
    st.to = E.place(s.to, 'road');
    ss_people.show(M, s, st, E);
  },
  save: (st) => ({ k: st.k, t: Math.round(st.t) }),
  restore(M, s, st, E, q) { if (!q || !q.k) return; ss_people.clear(st, E, true); st.k = q.k; st.t = Math.min(q.t || 0, (s.time || 0) * 0.6); const p = E.pos(); st.in = []; for (let i = 0; i < st.k && i < st.L.length; i++) st.in.push(...st.L[i].board); const N = npcs(E); if (N && p.vid) for (const id of st.in) { N.spawn(id, { x: p.x, z: p.z }); N.board(id, { vid: p.vid, instant: true }); } ss_people.show(M, s, st, E); },
  show(M, s, st, E) { // האנשים של התחנה הנוכחית מחכים על המדרכה
    const q = st.L[st.k], N = npcs(E); if (!q || !N) return;
    const w = q.stand ? { ...q.stand } : REAL.sidewalkNear ? REAL.sidewalkNear(E, q.tg, 2.4) || q.tg : q.tg; st.spot = w;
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
      if (q.ride && !st['r' + st.k]) { const k = 'g' + st.k; if (!st[k]) st[k] = d; else if (d < st[k] * 0.62 && d > 25 && !E.busy(M)) { st['r' + st.k] = true; E.say(M, talkOf(E, q.ride)); } } // ride: שורות בדרך אל האיש הזה
      if (N && d < 60 && !st.wv) { st.wv = true; for (const id of q.board) N.wave(id, true); }
      if (d < 13 && p.vid && p.kmh < 6) { st.phase = 'talk'; st.b = 0; if (N) for (const id of q.board) { N.wave(id, false); N.lookAt(id, p.x, null, p.z); } E.say(M, talkOf(E, { ...q.say }), () => { st.phase = 'board'; st.b = 0; }); E.stepChanged(M); }
      return null;
    }
    // hatOff: מוריד את הכובע לכבוד מי שביקש (אותה דמות, בלי הכובע)
    if (st.phase === 'talk' && q.hatOff && !st.hat) { st.b += dt; if (st.b > 1.2 && !st.hc) { const g = N && N.get(q.board[0]); if (g) { const h = headingOf(p.x - g.x, p.z - g.z), y = REAL.groundY(E, g.x, g.z), o = (k, u) => ({ x: g.x + fwdX(h + 0.45) * k, y: y + u, z: g.z + fwdZ(h + 0.45) * k, lx: g.x, ly: y + 1.3, lz: g.z, fov: 38 }); st.hc = createCam(E); st.hc.go(o(2.7, 1.6), o(2.2, 1.55), 5); st.hct = 0; } }
      if (st.b > 2.6) { st.hat = true; const id = q.board[0], g = N && N.get(id), lk = N && N.lookOf(id); if (g && lk) { const c = { x: g.x, z: g.z, heading: g.heading, dress: { ...lk, accessories: [...(lk.accessories || []).filter((x) => x !== 'hat' && x !== 'cap'), 'kippah'] } }; N.despawn(id); N.spawn(id, c); N.lookAt(id, p.x, null, p.z); N.gesture(id, 'nod', 1.6); N.hold(id, makeProp('held_hat', {}).group); } } }
    if (st.hc) { st.hc.tick(dt); st.hct += dt; if (st.hct > 6 || (st.hct > 3.6 && st.phase !== 'talk')) { st.hc.end(); st.hc = null; if (N && q) N.hold(q.board[0], null); } }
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
  exit(M, s, st, E) { if (st.hc) { st.hc.end(); st.hc = null; } ss_people.clear(st, E, true); },
  target(M, s, st, E) { const q = st.L[st.k]; if (!q) return { ...st.to, radius: s.radius || 16, label: 'האוטובוס' }; const w = st.spot || q.tg; return { x: w.x, z: w.z, radius: 12, label: (q.at && q.at.label) || '' }; },
  extra: (M, s, st) => st.L.slice(st.k + 1).map((q) => ({ x: q.tg.x, z: q.tg.z, label: (q.at && q.at.label) || '' })),
  objective(M, s, st) {
    const q = st.L[st.k];
    return (st.phase === 'board' ? 'חכה שיעלו' : q ? q.hint || s.objective : s.back || 'חזור אל האוטובוס') + ` · ${st.k}/${st.L.length}`;
  },
  timeLeft: (M, s, st) => (s.time ? Math.max(0, s.time - st.t) : null),
};

// ---------- יוסף נוהג בקו 5 ----------
const ss_busride = {
  enter(M, s, st, E) {
    Object.defineProperty(st, 'req', { configurable: true, enumerable: false, get() { const b = st.in ? null : E.vehicle(st.vid), p = E.pos(); return b && p.vid !== st.vid ? { foot: true, target: { x: b.x, z: b.z, radius: 7, label: s.label || 'קו 5' } } : null; } });
    st.said = {}; st.to = E.place(s.at, 'road');
    const p = E.pos(), b = E.roleVehicle(M, BUS); SIGN = s.sign || null;
    if (!b) busAt(M, E, E.shoulder(E.place(s.from || s.at, 'road'), 0));
    st.vid = M.vehicles[BUS];
    const v = E.vehicle(st.vid) || p; st.d0 = Math.max(60, D(v, st.to));
    // מי שעומד עכשיו ומדבר עם יוסף בפתיח עולה לאוטובוס רק בסוף השיחה (קודם הוא קפץ לספסל, והמצלמה צילמה את דופן האוטובוס)
    const N = npcs(E); st.late = N && talksNow(M, E) ? (s.riders || []).filter((id) => N.get(id)) : [];
    seatIn(E, st.vid, (s.riders || []).map((id) => (st.late.includes(id) ? null : id)), null);
  },
  tick(M, s, st, E, dt) {
    const p = E.pos();
    if (st.late.length && (!talksNow(M, E) || p.vid === st.vid)) { const L = st.late; st.late = []; seatIn(E, st.vid, (s.riders || []).map((id) => (L.includes(id) ? id : null)), null); }
    if (!E.vehicle(st.vid)) { delete M.vehicles[BUS]; ss_busride.enter(M, s, st, E); return null; }
    if (p.vid !== st.vid) {
      const b = E.vehicle(st.vid);
      doorsOf(E, st.vid, 1);
      if (b) V(E).setControls(st.vid, { brake: 1, handbrake: 1 });
      // ירד מהאוטובוס באמצע: ליד התחנה האחרונה — הגענו; רחוק ממנה — חוזרים ועולים
      if (st.in && b) { if (D(b, st.to) < (s.radius || 16) + 22) return 'done'; st.in = false; E.stepChanged(M); }
      return null;
    }
    if (!st.in) { st.in = true; doorsOf(E, st.vid, 0); E.stepChanged(M); }
    const d = D(p, st.to);
    sayAlong(M, s, st, E, 1 - d / st.d0);
    if (d < (s.radius || 16) && p.kmh < 6) { doorsOf(E, st.vid, 1); return 'done'; }
    return null;
  },
  wantsInteract: () => true,
  interact(M, s, st, E) { const p = E.pos(), b = E.vehicle(st.vid); if (p.vid || !b || D(p, b) > 8.5) return false; api(E, 'player').enter(st.vid); doorsOf(E, st.vid, 0); E.stepChanged(M); return true; },
  event(M, s, st, E, type, e) { if (type === 'vehicle:collision' && e.vid === st.vid && (e.impulse || 4) > 3 && !st.hit) { st.hit = true; if (s.onDamage) E.say(M, talkOf(E, s.onDamage)); } },
  exit(M, s, st, E) { standUp(E, s.riders || []); },
  target(M, s, st, E) { const v = E.vehicle(st.vid); return st.in ? { ...st.to, radius: s.radius || 16 } : v ? { x: v.x, z: v.z, radius: 7, label: s.label || 'קו 5' } : null; },
  objective: (M, s, st) => (st.in ? s.objective : 'F — עלה לאוטובוס'),
};

// ---------- השחקן מפנה את הדרך, והאוטובוס אחריו ----------
// נקודה על המסלול, במרחק s מההתחלה
function onPath(path, s) {
  for (let i = 1; i < path.length; i++) { const [x0, z0] = path[i - 1], [x1, z1] = path[i], L = Math.hypot(x1 - x0, z1 - z0); if (s <= L || i === path.length - 1) { const k = L ? Math.min(1, s / L) : 0; return { x: x0 + (x1 - x0) * k, z: z0 + (z1 - z0) * k }; } s -= L; }
  return { x: path[0][0], z: path[0][1] };
}
const ss_escort = {
  enter(M, s, st, E) {
    st.req = { vehicle: true }; st.said = {}; st.to = E.place(s.at, 'road');
    if (!E.roleVehicle(M, BUS)) busAt(M, E, E.shoulder(E.place(s.from || s.at, 'road'), 0));
    st.vid = M.vehicles[BUS]; const v = E.vehicle(st.vid); st.d0 = Math.max(60, D(v || E.pos(), st.to));
    seatIn(E, st.vid, s.riders || [], s.driver); doorsOf(E, st.vid, 0);
    // האוטובוס נוסע בדרך של הכבישים אל היעד; המהירות שלו לפי המרחק מהשחקן
    st.path = E.routePath([{ x: v.x, z: v.z }, st.to]) || [[v.x, v.z], [st.to.x, st.to.z]];
    st.drv = createDriver(st.path, { speed: 12 }); st.jam = 0;
    if (v && E.pos().vid && D(E.pos(), v) < 45) ss_escort.line(st, E);
  },
  // מסדרים את השיירה על הכביש: האוטובוס בתחילת הדרך, והרכב של יוסף לפניו (לא זה לרוחב זה)
  line(st, E) {
    const p = E.pos(), v = E.vehicle(st.vid); if (!v || !p.vid || p.vid === st.vid) return;
    const s0 = clamp(progressOn(st.path, st.drv.lens, v.x, v.z, 1, st.path.length).s, 6, 1e9);
    const put = (id, at) => { const a = onPath(st.path, at), b = onPath(st.path, at + 5); V(E).teleport(id, { x: a.x, z: a.z, heading: Math.atan2(b.x - a.x, -(b.z - a.z)) }); };
    put(st.vid, s0); put(p.vid, s0 + 17); st.drv = createDriver(st.path, { speed: 12 }); st.jam = 0;
  },
  tick(M, s, st, E, dt) {
    const p = E.pos(), v = E.vehicle(st.vid);
    if (!v) { delete M.vehicles[BUS]; ss_escort.enter(M, s, st, E); return null; }
    const d = D(p, v), dp = D(p, st.to), dv = D(v, st.to);
    // השחקן על אותו מסלול ומאחור — האוטובוס מאט ומחכה; לפניו (או בדרך אחרת) — נוסע אחריו לפי המרחק, ואף פעם לא נתקע
    const pr = progressOn(st.path, st.drv.lens, p.x, p.z, 1, st.path.length), on = pr.dist < 22, behind = on && pr.s < st.drv.progress() - 4;
    st.ahead = behind || (d > 40 && dv < dp - 30); // האוטובוס כבר לפני השחקן (נסע בדרך אחרת): לא אומרים לו "חכה, הוא מאחוריך"
    st.jam = p.vid && d < 16 && dv > 60 && Math.abs(p.kmh) > 0.6 && Math.abs(p.kmh) < 9 ? st.jam + dt : Math.max(0, st.jam - dt * 0.3); if (st.jam > 7) { ss_escort.line(st, E); return null; }
    st.lag = d > (s.maxGap || 90) ? (st.lag || 0) + dt : 0;
    if (st.lag > 6 && !st.warned) { st.warned = true; E.notify(st.ahead ? 'האוטובוס כבר לפניך — סע אל הסימון' : 'חכה לאוטובוס — הוא מאחוריך'); }
    if (d < 70) st.warned = false;
    const want = !p.vid ? 0 : dp < 45 ? 7 : behind ? 2.5 : d > 200 ? 8 : clamp((d - 14) * 0.45, 0, 13.5);
    const near = dv < 14;
    const o = st.drv.control(v, dt, near ? 0 : want);
    V(E).setControls(st.vid, want < 0.5 || near ? { brake: 1, handbrake: 1 } : o.controls);
    if (o.teleport && want > 2 && d > 20) V(E).teleport(st.vid, o.teleport);
    sayAlong(M, s, st, E, 1 - dv / st.d0);
    if (dp < (s.radius || 22) && (near || st.drv.state.done || dv < 30) && p.kmh < 9) { doorsOf(E, st.vid, 1); return 'done'; }
    return null;
  },
  exit(M, s, st, E) { standUp(E, [...(s.riders || []), s.driver].filter(Boolean)); if (E.vehicle(st.vid)) { V(E).setControls(st.vid, { brake: 1, handbrake: 1 }); V(E).setDriver(st.vid, 'none'); } }, // האוטובוס חונה בתחנה ונשאר שם, לא נעלם כרכב תנועה
  target: (M, s, st) => ({ ...st.to, radius: s.radius || 22 }),
  objective(M, s, st, E) { const v = E.vehicle(st.vid), p = E.pos(); return `${s.objective} · האוטובוס ${v ? Math.round(D(p, v)) : 0} מ׳ ${st.ahead ? 'לפניך' : 'מאחוריך'}`; },
};

// ---------- הרכבת ----------
const ss_train = {
  events: () => ['transit:arrived'],
  enter(M, s, st, E) {
    st.at = E.place(s.at, 'foot'); st.t = 0; st.arr = -1; st.req = { foot: true };
    if (s.tod && E.tod() < s.tod) { const c = api(E, 'core'); if (c && c.setTime) c.setTime(s.tod); }
    const N = npcs(E); if (N && s.who && !s.leave) for (const [i, id] of s.who.entries()) { const q = E.pos(), h = q.heading || 0; if (N.get(id)) N.despawn(id); N.spawn(id, { x: q.x + Math.cos(h) * (0.95 + i), z: q.z + Math.sin(h) * (0.95 + i), heading: h }); }
    if (s.leave) { ss_train.bye(s, st, E); return; }
    try { const T = E.api('traffic'); if (T.callTrain) st.called = T.callTrain(s.station, s.dist || 420); } catch { /* */ }
  },
  tick(M, s, st, E, dt) {
    st.t += dt;
    if (st.bye) return ss_train.byeTick(M, s, st, E, dt);
    if (s.lines && !st.said && st.t > 2.5 && D(E.pos(), st.at) < 25) { st.said = true; say(M, E, s.lines); }
    if (st.cam) { st.cam.tick(dt); if (st.arr > (s.after || 6)) { st.cam.end(); st.cam = null; } }
    if (st.arr >= 0) { st.arr += dt; if (st.arr > 0.7 && st.hn === 1) { st.hn = 2; sfx(E, 'horn', 0.9); if (st.bye) st.hb = st.arr; } if (st.hb && st.arr > st.hb + 0.8) { st.hb = 0; sfx(E, 'horn', 0.9); } return st.arr > (s.after || 6) && !E.busy(M) ? 'done' : null; }
    if (st.arr < 0 && st.called > 0 && st.t > Math.max(4, st.called - 5) && !E.busy(M)) ss_train.look(s, st, E);
    if (st.t > (s.max || 75)) ss_train.arrive(st, E); // הרכבת התעכבה — הסיפור ממשיך
    return null;
  },
  // הרכבת עומדת בדלתות פתוחות: who עולים אליה מהרציף, הדלת נסגרת, שתי צפירות, והיא יוצאת
  bye(s, st, E) {
    st.bye = true; st.called = 0; st.arr = 0; st.hn = 0; const N = npcs(E); let W = null;
    try { W = E.api('traffic').trainLeaves(s.station, 10); } catch { /* */ }
    lockPlayer(E, true); if (!W || !N) return; st.W = W;
    const P = [W.out, W.mid, W.in], L = [0]; for (let i = 1; i < 3; i++) L.push(L[i - 1] + D(P[i], P[i - 1]));
    (s.who || []).forEach((id, i) => {
      const g = N.get(id); if (!g) N.spawn(id, { x: W.out.x, z: W.out.z, y: W.out.y }); let t0 = null, gone = false;
      N.follow(id, () => { if (t0 == null) t0 = st.t; const d = Math.max(0, (st.t - t0 - 0.6 - i * 1.1) * 1.15), k = d < L[1] ? 0 : 1, u = clamp((d - L[k]) / (L[k + 1] - L[k]), 0, 1), a = P[k], b = P[k + 1]; if (d > L[2] && !gone) { gone = true; st.up = (st.up || 0) + 1; } return { x: lerp(a.x, b.x, u), y: d > L[2] ? a.y - 60 : a.y, z: lerp(a.z, b.z, u), heading: headingOf(b.x - a.x, b.z - a.z), state: d > 0 && d <= L[2] ? 'walk' : 'stand', speed: 1.15 }; });
    });
    st.cam = createCam(E); const c = W.cam, l = W.door; st.cam.go({ x: c.x, y: c.y + 1.75, z: c.z, lx: l.x, ly: l.y + 1.1, lz: l.z, fov: 50 }, { x: lerp(c.x, l.x, 0.12), y: c.y + 1.7, z: lerp(c.z, l.z, 0.12), lx: l.x, ly: l.y + 1.15, lz: l.z, fov: 46 }, 8);
  },
  byeTick(M, s, st, E, dt) {
    if (st.cam) st.cam.tick(dt);
    if (!st.W) return st.t > 1 ? 'done' : null;
    if (st.hn === 0 && st.t > 8.2) { st.hn = 1; sfx(E, 'horn', 0.9); } else if (st.hn === 1 && st.t > 9.0) { st.hn = 2; sfx(E, 'horn', 0.9); }
    // הרכבת זזה: המצלמה מלווה אותה לאורך הרציף, והקול של הילד בקשר
    if (!st.off && st.t > 10.6) { st.off = true; const c = st.W.cam, l = st.W.door, f = st.W.far; if (st.cam) st.cam.go({ x: lerp(c.x, l.x, 0.12), y: c.y + 1.7, z: lerp(c.z, l.z, 0.12), lx: l.x, ly: l.y + 1.15, lz: l.z, fov: 46 }, { x: c.x, y: c.y + 2.1, z: c.z, lx: f.x, ly: f.y + 1.6, lz: f.z, fov: 50 }, 5); say(M, E, s.lines || [], () => { st.fin = st.t; }); }
    return st.off && st.fin && st.t > st.fin + 1.6 && st.t > 18 ? 'done' : null;
  },
  arrive(st, E) { if (st.arr >= 0) return; st.arr = 0; st.hn = 1; sfx(E, 'horn', 0.9); },
  event(M, s, st, E, type, e) { if (type === 'transit:arrived' && e && e.kind === 'train' && e.stop === s.station) { ss_train.arrive(st, E); M.dirty = true; } },
  // הרכבת מתקרבת: המצלמה עולה אל הרציף ורואים אותה נכנסת
  look(s, st, E) { if (st.cam || !s.cam) return; const [x, up, z, lx, lup, lz] = s.cam, y = REAL.groundY(E, st.at.x, st.at.z); st.cam = createCam(E); st.cam.go({ x, y: y + up, z, lx, ly: y + lup, lz, fov: 52 }, { x: x + 5, y: y + up + 1.5, z: z - 3, lx, ly: y + lup - 1, lz, fov: 48 }, 14); },
  exit(M, s, st, E) { if (st.cam) { st.cam.end(); st.cam = null; } if (st.bye) lockPlayer(E, false); const N = npcs(E); if (N && s.who && (st.arr < 0 || st.bye)) for (const id of s.who) N.despawn(id); },
  target: (M, s, st) => ({ x: st.at.x, z: st.at.z, radius: 5 }),
  objective: (M, s, st) => (st.bye ? s.objective : st.arr >= 0 ? 'הרכבת נכנסת לתחנה' : s.objective),
};

// ---------- הרכב של הגמ"ח: משייפים וצובעים ----------
// האותיות שהתגלו נשארות על הרכב עד סוף הסיפור (LET), ומוסרות כשהוא נגמר או כשהרכב איננו
let LET = null, STK = null;
const lettersPair = () => { const l = [makeProp('old_letters', {}), makeProp('old_letters', {})]; return { l, open: (k) => l.forEach((q) => q.open(k)), dispose: () => l.forEach((q) => { q.group.removeFromParent(); q.dispose(); }) }; };
const dropLetters = () => { if (LET) { LET.L.l.forEach((q) => q.group.removeFromParent()); LET.L.dispose(); LET = null; } };
const ss_paint = {
  enter(M, s, st, E) {
    st.k = 0; st.at = s.park ? { ...s.park } : E.place(s.at, 'road'); st.vid = E.ensureRole(M, s.role, s.park ? st.at : E.shoulder(st.at, 2)); st.phase = 'go'; st.req = null;
    // park: שבתאי הזיז את הרכב לרחבה פתוחה — שהגרר לא יסתיר את האותיות
    const vp = E.vehicle(st.vid); // נסעת בו למקום אחר? הוא נשאר אצלך עד שתחזור
    if (s.park && vp && D(vp, s.park) > 1.5 && (D(vp, s.park) < 60 || D(vp, E.pos()) > 60)) V(E).teleport(st.vid, { x: s.park.x, z: s.park.z, heading: s.park.h || 0 });
    if (s.mode !== 'fix') { dropLetters(); st.L = lettersPair(); if (s.mode === 'paint') st.L.open(1); }
    ss_paint.hang(s, st, E);
  },
  hang(s, st, E) { // האותיות על שתי הדפנות של הרכב
    if (!st.L) return; const o = V(E).object3d ? V(E).object3d(st.vid) : null; if (!o) return;
    const sp = V(E).spec((E.vehicle(st.vid) || {}).type) || {}; st.L.l.forEach((q, i) => { const k = i ? -1 : 1; o.add(q.group); q.group.position.set(k * ((sp.w || 1.85) / 2 + 0.03), 0.62, 0.35); q.group.rotation.y = k * Math.PI / 2; }); st.hung = o;
  },
  save: (st) => ({ k: Math.round(st.k * 100) / 100 }),
  restore(M, s, st, E, q) { st.k = Math.min(0.9, (q && q.k) || 0); },
  stand(st, E) { const v = E.vehicle(st.vid); if (!v) return null; const c = Math.cos(v.heading), q = Math.sin(v.heading), z = 0.35, p = E.pos();
    // הצד שיוסף קרוב אליו — צד אחד יכול להיות חסום בגרר או בקיר
    const at = (x) => ({ x: v.x + x * c - z * q, z: v.z + x * q + z * c, v }), a = at(1.75), b = at(-1.75); return D(p, a) <= D(p, b) ? a : b; },
  tick(M, s, st, E, dt) {
    if (st.phase === 'say') { if (st.cam) st.cam.tick(dt); if (st.fin) st.fz = (st.fz || 0) + dt; return st.fz > 0.9 ? 'done' : null; }
    const w = ss_paint.stand(st, E); if (!w) { st.vid = E.ensureRole(M, s.role, s.park ? st.at : E.shoulder(st.at, 2)); ss_paint.hang(s, st, E); return null; }
    if (!st.hung && st.L) ss_paint.hang(s, st, E);
    const p = E.pos(), near = !p.vid && D(p, w) < 2.6;
    if (near !== st.near) { st.near = near; M.dirty = true; }
    if (s.crew && !st.crew && D(p, w) < 30) { st.crew = true; const N = npcs(E), h = w.v.heading; s.crew.forEach((id, i) => { if (N && !N.get(id)) { const a = 2.9 + i * 0.5, b = -1.4 + i * 3.4; N.spawn(id, { x: w.v.x + Math.cos(h) * a - Math.sin(h) * b, z: w.v.z + Math.sin(h) * a + Math.cos(h) * b, heading: h - Math.PI / 2 }); st.mine = (st.mine || []).concat(id); } }); }
    const on = near && isKeyed(E);
    if (on && !st.on) { if (!st.clr) { st.clr = true; ss_paint.clear(s, st, E, w); } REAL.faceTo(E, w.v); lockPlayer(E, true); REAL.setPose(E, 'work'); st.cam = createCam(E, { hud: true }); const ox = (w.x - w.v.x) / 1.79, oz = (w.z - w.v.z) / 1.79, y = REAL.groundY(E, w.x, w.z); // מול הדופן, מעט מהצד — רואים את האותיות נחשפות
      st.cam.hold({ x: w.v.x + ox * 4.6 - oz * 2.3, y: y + 1.75, z: w.v.z + oz * 4.6 + ox * 2.3, lx: w.v.x + ox * 0.9 - oz * 0.5, ly: y + 0.95, lz: w.v.z + oz * 0.9 + ox * 0.5, fov: 46 }); }
    if (!on && st.on) ss_paint.off(st, E);
    st.on = on;
    if (!on) return null;
    st.k = Math.min(1, st.k + dt / (s.seconds || 6)); st.snd = (st.snd || 0) + dt; if (st.snd > 0.7) { st.snd = 0; sfx(E, s.mode === 'fix' ? 'clank' : 'step', 0.35); }
    const pc = Math.round(st.k * 20); if (pc !== st.pc) { st.pc = pc; M.dirty = true; }
    if (st.L && s.mode === 'sand') st.L.open(st.k);
    if (s.mode === 'paint' && st.k > 0.5 && !st.col) { st.col = true; const c = (s.colors || {})[E.flag(s.colorFlag)]; if (c) V(E).setColor(st.vid, c); }
    if (st.k >= 1) { ss_paint.off(st, E, true); st.phase = 'say'; E.play('clank'); say(M, E, (s.lines || []).filter(passes), () => { st.fin = true; }); }
    return null;
  },
  // הגרר (או הרכב שיוסף בא בו) חונה צמוד — שבתאי מזיז אותו לכביש, לפני שהמצלמה מסתכלת על הדופן
  clear(s, st, E, w) { const L = []; if (V(E).nearest) V(E).nearest(w.v.x, w.v.z, 9, (v) => { if (v.id !== st.vid && Math.hypot(v.x - w.v.x, v.z - w.v.z) < 9) L.push(v.id); return false; }); const q = E.shoulder(E.place(s.at, 'road'), 2); L.forEach((id, i) => { const h = q.heading || 0; V(E).teleport(id, { x: q.x - fwdX(h) * 9 * i, z: q.z - fwdZ(h) * 9 * i, heading: h }); }); },
  off(st, E, keep) { lockPlayer(E, false); REAL.setPose(E, null); if (st.cam && !keep) { st.cam.end(); st.cam = null; } st.on = false; },
  exit(M, s, st, E) { ss_paint.off(st, E); if (st.cam) st.cam.end(); if (st.L) { if (st.phase === 'say') { dropLetters(); LET = { L: st.L, vid: st.vid }; } else st.L.dispose(); } const N = npcs(E); if (N) for (const id of st.mine || []) N.despawn(id); },
  wantsInteract: () => true,
  manual(M, s, st, E, name) { if (name !== 'ss-go' || st.phase === 'say') return false; st.k = 0.999; if (st.L) st.L.open(1); const c = (s.colors || {})[E.flag(s.colorFlag)]; if (s.mode === 'paint' && c) V(E).setColor(st.vid, c); ss_paint.off(st, E, true); st.phase = 'say'; say(M, E, (s.lines || []).filter(passes), () => { st.fin = true; }); return true; },
  target(M, s, st, E) { const w = ss_paint.stand(st, E); return w ? { x: w.x, z: w.z, radius: 2.6, label: s.where || 'הרכב' } : null; },
  objective: (M, s, st) => (st.phase === 'say' ? s.objective : st.near ? `החזק F · ${s.label || s.objective} ${Math.round(st.k * 100)}%` : s.objective),
};

// ---------- מחזיקים F מול תפאורה של הסיפור ----------
const SCENERY = {}; // c118 → החפץ שעומד עכשיו בעולם (registerMark)
const ss_hold = {
  enter(M, s, st, E) { st.k = 0; st.req = null; st.pt = { x: s.at.x + fwdX(s.at.h) * (s.reach || 2), z: s.at.z + fwdZ(s.at.h) * (s.reach || 2) }; },
  tick(M, s, st, E, dt) {
    if (st.say) { if (st.cam) st.cam.tick(dt); return st.fin ? 'done' : null; }
    const p = E.pos(), near = !p.vid && D(p, st.pt) < 2.4;
    if (near !== st.near) { st.near = near; M.dirty = true; }
    const on = near && isKeyed(E);
    if (on && !st.on) { REAL.faceTo(E, s.at); lockPlayer(E, true); REAL.setPose(E, 'work'); const y = REAL.groundY(E, st.pt.x, st.pt.z); st.cam = createCam(E, { hud: true }); const h = s.at.h; st.cam.hold({ x: st.pt.x + fwdX(h) * 3.4 + Math.cos(h) * 1.9, y: y + 2.1, z: st.pt.z + fwdZ(h) * 3.4 + Math.sin(h) * 1.9, lx: s.at.x + fwdX(h) * 2, ly: y + 1.25, lz: s.at.z + fwdZ(h) * 2, fov: 54 }); }
    if (!on && st.on) ss_hold.off(st, E);
    st.on = on;
    if (!on) return null;
    const k0 = st.k; st.k = Math.min(1, st.k + dt / (s.seconds || 4));
    if (k0 < 0.3 && st.k >= 0.3) sfx(E, 'clank'); if (k0 < 0.4 && st.k >= 0.4) sfx(E, 'doorOpen');
    const S = SCENERY[s.act]; if (S && S.open) S.open(st.k);
    const pc = Math.round(st.k * 20); if (pc !== st.pc) { st.pc = pc; M.dirty = true; }
    if (st.k >= 1) { ss_hold.off(st, E, true); E.setFlag(M.id + '.' + s.act, true); st.say = true; say(M, E, (s.lines || []).filter(passes), () => { st.fin = true; }); }
    return null;
  },
  off(st, E, keep) { lockPlayer(E, false); REAL.setPose(E, null); if (st.cam && !keep) { st.cam.end(); st.cam = null; } st.on = false; },
  exit(M, s, st, E) { ss_hold.off(st, E); },
  manual(M, s, st, E, name) { if (name !== 'ss-go' || st.say) return false; st.k = 1; const S = SCENERY[s.act]; if (S && S.open) S.open(1); E.setFlag(M.id + '.' + s.act, true); st.say = true; say(M, E, (s.lines || []).filter(passes), () => { st.fin = true; }); return true; },
  wantsInteract: () => true,
  target: (M, s, st) => ({ x: st.pt.x, z: st.pt.z, radius: 2.4, label: s.where || '' }),
  objective: (M, s, st) => (st.say ? s.objective : st.near ? `החזק F · ${s.label} ${Math.round(st.k * 100)}%` : s.objective),
};
// בבוקר של שבת לא פותחים חנות — קופצים לראשון
const ss_cut = {
  enter(M, s, st) { st.t = 0; st.req = null; },
  tick(M, s, st, E, dt) {
    if (E.busy(M)) return null;
    const U = api(E, 'ui');
    if (!st.t) { U.fade(true, 450); lockPlayer(E, true); }
    const t0 = st.t; st.t += dt;
    if (t0 < 0.6 && st.t >= 0.6) { const c = api(E, 'core'), n = c.time ? c.time() : null; if (s.tod) { let d = n && s.tod <= n.tod ? n.day + 1 : undefined; if (d && (d - 1) % 7 === 6) d++; c.setTime(s.tod, d); } if (s.to) { const q = E.place(s.to, 'road'); E.travelTo({ x: q.x, z: q.z, heading: q.heading || 0 }); if (s.car && !E.pos().vid) { const vid = E.ensureRole(M, s.car, q); if (vid) { V(E).teleport(vid, { x: q.x, z: q.z, heading: s.to.h ?? (q.heading || 0) }); E.api('player').enter(vid, true); } } else if (s.to.h != null && E.pos().vid) V(E).teleport(E.pos().vid, { x: q.x, z: q.z, heading: s.to.h }); } }
    if (t0 < 1.3 && st.t >= 1.3) { U.fade(false, 700); lockPlayer(E, false); }
    return st.t > 1.9 ? 'done' : null;
  },
  exit(M, s, st, E) { api(E, 'ui').fade(false, 300); lockPlayer(E, false); },
  target: () => null,
};

// ---------- טיסה ----------
const airOf = (E) => { try { return V(E).air || null; } catch { return null; } };
const HELI = 'ss_heli';
const ss_fly = {
  events: () => ['air:land', 'air:recovered'],
  enter(M, s, st, E) {
    st.said = {}; st.t = st.t || s.used || 0; st.req = null; // used: כמה מהקור כבר נגמר בנחיתה הקודמת
   
    const A = airOf(E), v = E.vehicle(M.vehicles[HELI]), p = E.pos();
    if (!v && A) { const f = s.from || { x: p.x + 9, z: p.z, h: 0 }, vid = A.spawn('heli_light', { x: f.x, z: f.z, heading: f.h || 0 }, { color: 0xd2342a }); if (vid) M.vehicles[HELI] = vid; }
    const q = E.vehicle(M.vehicles[HELI]) || p; st.d0 = Math.max(80, D(q, s.to));
    if (s.riders && s.riders.length && M.vehicles[HELI]) seatHeli(E, M.vehicles[HELI], s.riders);
  },
  save: (st) => ({ t: Math.round(st.t) }),
  restore(M, s, st, E, q) { st.t = Math.max(s.used || 0, Math.min((q && q.t) || 0, (s.time || 0) * 0.5)); },
  tick(M, s, st, E, dt) {
    const A = airOf(E), vid = M.vehicles[HELI];
    if (!A || !vid) return 'done'; // אין טיסה בגרסה הזאת — הסיפור ממשיך (לא נפתח בכלל בלי הדגל air_ready)
    if (!E.vehicle(vid)) { delete M.vehicles[HELI]; ss_fly.enter(M, s, st, E); return null; }
    const p = E.pos(), q = A.state(vid), d = D(q, s.to);
    if (p.vid !== vid) { if (st.up) { st.up = false; M.dirty = true; } return null; }
    if (!st.up) { st.up = true; M.dirty = true; }
    if (s.time) { if (!q.ground || st.off) st.t += dt; if (!q.ground) st.off = true; if (s.meter) showMeter('ss-cool', { top: 'max(126px, 14.5vh)', label: s.meter, k: 1 - st.t / s.time, hint: '', color: st.t / s.time > 0.7 ? '#e5533d' : '#4aa8e8' }); if (st.t > s.time) return { fail: 'time' }; }
    if (st.off || !q.ground) { st.off = true; sayAlong(M, s, st, E, 1 - d / st.d0); }
    const g = q.ground ? 1 : 0; if (g !== st.g) { st.g = g; M.dirty = true; }
    if (st.over) return 'done';
    if (s.land === false) return d < (s.to.r || 300) && !q.ground ? 'done' : null;
    return q.ground && !q.water && d < (s.to.r || 14) && q.kmh < 6 ? 'done' : null;
  },
  wantsInteract: () => true,
  // המסוק של בית החולים: בלי רישיון של מכונה 75 — שמואל נתן את המפתח
  interact(M, s, st, E) { const vid = M.vehicles[HELI], v = E.vehicle(vid), p = E.pos(); if (p.vid || !v || D(p, v) > 6) return false; return !!api(E, 'player').enter(vid, true); },
  manual(M, s, st, E, name) { if (name !== 'ss-go') return false; const vid = M.vehicles[HELI], P = api(E, 'player'); if (vid && P.vehicle() !== vid) { if (P.vehicle()) P.exit(true); P.enter(vid, true); return true; } if (vid) { const y = E.api('world').heightAt(s.to.x, s.to.z) || 0; V(E).teleport(vid, { x: s.to.x, z: s.to.z, y: s.land === false ? y + 60 : y, heading: 0 }); if (s.land === false) st.over = true; } return true; },
  exit(M, s, st, E) { showMeter('ss-cool', null); if (s.riders) standUp(E, s.riders); },
  target(M, s, st, E) { const v = E.vehicle(M.vehicles[HELI]); return st.up || !v ? { x: s.to.x, z: s.to.z, radius: s.to.r || 14, label: s.to.label || '' } : { x: v.x, z: v.z, radius: 5, label: 'המסוק' }; },
  objective(M, s, st, E) { const v = E.vehicle(M.vehicles[HELI]), p = E.pos(); if (!st.up) return v && D(p, v) < 6 ? 'F — עלה למסוק' : 'לך אל המסוק'; const d = D(p, s.to); return s.land !== false && d < 60 && !st.g ? `${s.hintLand || 'נחת כאן'} · רווח מוריד` : st.g ? `${s.objective} · Shift ממריא` : s.objective; },
  timeLeft: (M, s, st) => (s.time ? Math.max(0, s.time - st.t) : null),
};
function seatHeli(E, vid, ids) {
  const N = npcs(E); if (!N) return;
  ids.forEach((id, i) => { const v0 = V(E).get(vid); if (!v0) return; if (!N.get(id)) N.spawn(id, { x: v0.x, z: v0.z, heading: v0.heading }); const x = i ? 0.45 : -0.45, z = 0.75; N.follow(id, () => { const v = V(E).get(vid); if (!v) return null; const c = Math.cos(v.heading), q = Math.sin(v.heading); return { x: v.x + x * c - z * q, y: v.y + 0.35, z: v.z + x * q + z * c, heading: v.heading, state: 'sit' }; }); });
}

export const HANDLERS = { ss_fly, ss_room, ss_bus, ss_people, ss_busride, ss_escort, ss_train, ss_paint, ss_hold, ss_cut };
// השעה מתקדמת עם הסיפור: מוקדם מהשעה הזאת — קופצים אליה, מאוחר — לא נוגעים
const dusk = (h) => ({ enter(M, s, st, E) { const c = api(E, 'core'); if (c && c.setTime && E.tod() < h) c.setTime(h); } });

// הסיפור קורה ביום חמישי: בתחילתו הלוח מתקדם אל יום חמישי הקרוב (shared/shabbat.js), באותה שעה
const thursday = { enter(M, s, st, E) { const c = api(E, 'core'), n = c && c.time ? c.time() : null; if (!n || !c.setTime) return; const k = 4 - weekday(n.day); if (k) c.setTime(n.tod, n.day + k); } };

export const HOOKS = {
  'ss_gemach.tow': thursday,
  'ss_gemach.keys': { enter(M, s, st, E) { const vid = M.vehicles.gemach_van; if (vid && E.vehicle(vid) && s.van) V(E).teleport(vid, { x: s.van.x, z: s.van.z, heading: s.van.h }); } },
  'ss_station.sit': dusk(17.7),
  // המדבקה הגדולה של גדעון על הרכב האדום
  'ss_gemach.redgo': { enter(M, s, st, E) { const vid = M.vehicles.gideon_red, o = vid && V(E).object3d ? V(E).object3d(vid) : null; if (!o || STK) return; const sp = V(E).spec((E.vehicle(vid) || {}).type) || {}; STK = [1, -1].map((k) => { const q = makeProp('mega_sticker', {}); o.add(q.group); q.group.position.set(k * ((sp.w || 1.85) / 2 + 0.03), 0.6, 0.15); q.group.rotation.y = k * Math.PI / 2; return q; }); } },
  'ss_book.tell': dusk(18.5), 'ss_book.put': dusk(18.5),
  // יוני הביא את הרכב של הגמ"ח לבית החולים
  'ss_gemach.last': { enter(M, s, st, E) { dusk(16.7).enter(M, s, st, E); const p = E.pos(), q = E.shoulder(E.place(s.near, 'road'), 2), vid = M.vehicles.gemach_van; if (vid && E.vehicle(vid) && D(E.vehicle(vid), p) > 90) V(E).teleport(vid, { x: q.x, z: q.z, heading: q.heading || 0 }); else E.ensureRole(M, 'gemach_van', q); } },
};

let CTX = null, HOLD = 0, BIN = null;
// "התרופה מהאוויר" נפתחת רק כשיש טיסה במשחק (vehicles.air)
export const WORLD = {
  init(ctx) { CTX = ctx; },
  tick() {
    if (!CTX) return;
    if (!WORLD.ok) try { if (CTX.api('vehicles').air) { WORLD.ok = true; CTX.api('missions').setFlag('air_ready', true); } } catch { /* */ }
    if (STK) try { const a = CTX.api('missions').active(); if (!a || a.id !== 'ss_gemach') { STK.forEach((q) => { q.group.removeFromParent(); q.dispose(); }); STK = null; } } catch { /* */ }
    if (LET) try { const a = CTX.api('missions').active(); if (!a || a.id !== 'ss_gemach' || !CTX.api('vehicles').get(LET.vid)) dropLetters(); } catch { /* */ }
    try { const a = CTX.api('missions').active(); if (a && a.id === 'ss_gemach' && !condOk('@g:ss_gemach.on')) CTX.api('missions').setFlag('ss_gemach.on', true); } catch { /* */ }
    // "תחזיק לו את היד": היד של חזקי נשארת על היד של בנימין עד סוף הסצנה
    try { const a = CTX.api('missions').active(), q = a && a.id === 'ss_air' && /heal[AB]$/.test(String((a.step && a.step.id) || a.step || a.stepId || '')) ? CTX.api('npc') : null; HOLD = q ? HOLD + 0.5 : 0; if (HOLD > 4.5 && q.get('ss_chezki')) q.gesture('ss_chezki', 'clasp', 1.2); } catch { /* */ }
    // אילן מחזיק את המשקפת כל השיחה, עד שמחליטים איפה היא תהיה
    try { const a = CTX.api('missions').active(), on = !!a && a.id === 'ss_z_binoc' && /\.(ilan|choice)$/.test(String(a.stepId || '')), N = CTX.api('npc'), g = on && N.get('ss_zilan'); if (g && BIN !== g) { BIN = g; N.hold('ss_zilan', makeProp('binoculars').group); } else if (!on && BIN) { if (N.get('ss_zilan') === BIN) N.hold('ss_zilan', null); BIN = null; } } catch { /* */ }
    // הערב שאחרי הסיפור: דודי חוזר לתחנה רק מהיום הבא (הדגל ss_station.day2)
    try { const m = CTX.api('missions'), day = CTX.clock.day; if (m.isDone('ss_station') && !condOk('@g:ss_station.day2')) { if (!condOk('@g:ss_station.endday')) m.setFlag('ss_station.endday', day); else if (condOk('@g:ss_station.endday!=' + day)) m.setFlag('ss_station.day2', true); } } catch { /* */ }
    // נוסע שירד מהרכב (rider_X) ואותה דמות שעולה לסצנה (X) — שלא ייראו שניים
    // כל דמות של סיפור צד; לא בזמן שלב ההסעה עצמו (שם הנוסע עוד עולה ויורד)
    try { const N = CTX.api('npc'), a = CTX.api('missions').active(); if (!a || a.type !== 'deliver') for (const r of N.list()) if (r.startsWith('rider_ss_') && N.get(r.slice(6))) N.despawn(r); } catch { /* */ }
  },
};

// ---------- סימנים בעולם ----------
// המכולה: נעולה לפני הסיפור, ופתוחה מהרגע שחתכו את המנעול
registerMark('c118', {
  on(E, w, pt) {
    const p = makeProp('container_big', { color: '#b23b2e', number: '118' }), C = E.api('city');
    p.group.position.set(pt.x, pt.y, pt.z); p.group.rotation.y = -pt.h + Math.PI;
    E.api('render').add(p.group); p.open(E.flag('ss_118.c118') ? 1 : 0); SCENERY.c118 = p;
    const c = Math.abs(Math.cos(pt.h)), q = Math.abs(Math.sin(pt.h)), hx = 1.25 * c + 3.1 * q, hz = 1.25 * q + 3.1 * c;
    return { p, col: C.addSolid ? C.addSolid({ minX: pt.x - hx, maxX: pt.x + hx, minZ: pt.z - hz, maxZ: pt.z + hz, y0: pt.y, y1: pt.y + 2.6 }) : null };
  },
  off(E, w, h) { if (!h.p) return; const C = E.api('city'); if (h.col && C.removeSolid) C.removeSolid(h.col); E.api('render').remove(h.p.group); h.p.dispose(); if (SCENERY.c118 === h.p) delete SCENERY.c118; },
});
// שתי צפירות: הרכבת שנכנסת לתחנה האחרונה, כשהשחקן קרוב
registerMark('two_horns', {
  on() { const h = { n: 0, t: 0 }; if (CTX) h.un = CTX.on('transit:arrived', (e) => { if (e && e.kind === 'train' && e.stop === 'st_sports') { h.n = 2; h.t = 0; } }); return h; },
  off(E, w, h) { if (typeof h.un === 'function') h.un(); },
  tick(E, w, h, dt) { if (h.n > 0 && (h.t -= dt) <= 0) { h.n--; h.t = 0.8; try { E.api('audio').play('horn', { x: 2716.9, z: 3057.8, volume: 1 }); } catch { /* */ } } },
});
// המנחת שנשאר בראש הגבעה: אפשר לנחות בו גם אחרי הסיפור
registerMark('hill_pad', {
  on(E, w, pt) {
    const p = makeProp('hill_pad'), A = airOf(E), W = E.api('world'); p.group.position.set(pt.x, pt.y, pt.z); p.group.rotation.y = -pt.h; E.api('render').add(p.group);
    if (A && A.registerPad) A.registerPad({ id: 'ss_hill', name: 'מנחת ראש הגבעה', kind: 'heli', x: pt.x, z: pt.z, y: W.heightAt(pt.x, pt.z), r: 6, heading: 0 });
    return { p };
  },
  off(E, w, h) { if (h.p) { E.api('render').remove(h.p.group); h.p.dispose(); } },
});
// הרכב של הגמ"ח, בצבע שהשחקן בחר, עם האותיות
registerMark('gemach_car', {
  on(E, w, pt) {
    const c = { white: '#f4f2ea', green: '#3f7f5a', blue: '#2f5f93' }[E.flag(`${w.story}.${w.colorFlag}`)] || '#f4f2ea';
    const vid = V(E).spawn(w.model, { x: pt.x, z: pt.z, heading: pt.h }, { driver: 'none', color: parseInt(c.slice(1), 16) }), h = { vid };
    if (w.letters) { h.L = lettersPair(); h.L.open(1); ss_paint.hang({}, Object.assign(h, { L: h.L }), E); }
    return h;
  },
  tick(E, w, h) { if (h.L && !h.hung) ss_paint.hang({}, h, E); },
  off(E, w, h) { if (h.L) h.L.dispose(); if (h.vid && E.api('player').vehicle() !== h.vid) V(E).despawn(h.vid); },
});
