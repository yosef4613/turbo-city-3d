// ההצעה של גדעון, בתוך מגה־מוטורס (m09.s2–s4): נכנסים בהליכה, גדעון קורא מלמעלה מהיציע, עוברים בין המכוניות ועולים אליו למשרד.
// הכיסא של המבקר נמוך מדי: המצלמה מלמטה על גדעון ומלמעלה על יוסף. המעטפה מחליקה על השולחן ונשארת שם. יוסף כבר ליד הדלת —
// "אה, ועוד דבר קטן" — והאור נדלק בדגם של המגדלור. הפנים — city/rooms/mega.js (R.anchor). בלי פנים (או ?test=missions) — ch2_m09.js, מבחוץ.
// וגם m08.s1: ערכת המנוע נאספת במחסן של תחנה 3 (fuel_3).
// המידות: מטרים בתוך המבנה (docs/v2/rooms_kit.md), y מהרצפה של הקומה שיוסף בה. המשרד בקומה 1.
import { gate, inside, roomsOf, doorAt, doorTarget, wanted, dolly, hold, letGo, go, far, talkSync, ring } from './ch1_rooms.js';
import { npcOf, player, clamp } from './ch1_kit.js';
import { box, cyl, mat } from '../jobs/fx.js';
import { registerProps, makeProp, canvasTex, plane, text } from './props.js';
import * as THREE from 'three';
import { office } from './ch2_m09.js';

const ID = 'mega', H2 = Math.PI / 2, DOOR = 'הכניסה למגה־מוטורס';
const RAIL = { x: 8.2, z: -12.5, yaw: -2.6, storey: 1 }, DESK = [24.3, -11.2, -H2], CASE = [20.35, -8.0, -0.6];
const FOOT = { x: 5.7, z: -15.8, label: 'המדרגות' }, TOP = { x: 16.5, z: -15.8, label: 'המשרד של גדעון' }, OUT = { x: 2.4, z: -1.3 };
const ENV = { x: 23.5, y: 0.785, z: -11.05, yaw: -H2 }, ENV_TO = { x: 22.82, z: -11.2 };

// שוטים: { a → b (המצלמה), la → lb (המבט), sec, fov, from — החלק של השורה שבו הוא מתחיל }
const SHOT = {
  rail: [{ sec: 2.3 }, { a: [4.9, 3.7, -8.0], b: [5.4, 4.0, -8.5], la: [8.15, 6.75, -12.45], sec: 3, fov: 36 }], // הראשון — מאחורי הכתף של יוסף, איפה שהוא עומד
  sit: [{ a: [22.6, 1.45, -15.6], b: [22.6, 1.35, -15.0], la: [22.6, 0.95, -11.2], sec: 3.6, fov: 54 }],
  'm09.03': [{ a: [21.4, 1.0, -10.2], b: [21.6, 0.95, -10.3], la: [24.3, 1.36, -11.15], sec: 7, fov: 42 }, { a: [23.6, 1.95, -9.9], b: [23.9, 2.05, -9.8], la: [21.0, 0.72, -11.35], sec: 6, fov: 44, from: 0.52 }],
  'm09.04': [{ a: [22.75, 1.35, -10.75], b: [22.6, 1.3, -10.8], la: [21.0, 0.92, -11.32], sec: 3, fov: 38 }],
  'm09.05': [{ a: [21.75, 1.02, -10.1], b: [21.95, 0.98, -10.2], la: [24.3, 1.42, -11.15], sec: 6, fov: 38 }, { a: [22.2, 1.4, -10.2], b: [22.05, 1.3, -10.35], la: [23.4, 0.85, -11.1], lb: [22.75, 0.8, -11.2], sec: 3.4, fov: 46, from: 0.55 }, { a: [24.0, 1.6, -10.65], b: [23.9, 1.5, -10.7], la: [21.3, 0.8, -11.3], sec: 3, fov: 40, from: 0.86 }],
  'm09.06': [{ a: [22.7, 1.3, -11.7], b: [22.6, 1.28, -11.66], la: [21.0, 0.93, -11.3], sec: 3, fov: 34 }],
  'm09.07': [{ a: [21.95, 1.0, -10.45], b: [22.1, 0.98, -10.5], la: [24.3, 1.5, -11.15], sec: 5, fov: 35 }],
  'm09.08': [{ a: [22.55, 1.28, -11.0], b: [22.4, 1.24, -11.05], la: [21.0, 0.95, -11.3], sec: 4, fov: 32 }],
  'm09.09': [{ a: [21.75, 1.12, -10.75], b: [21.95, 1.06, -10.8], la: [24.1, 1.24, -11.2], sec: 5, fov: 42 }],
  up: [{ a: [22.2, 1.5, -14.9], b: [22.1, 1.5, -15.2], la: [22.5, 1.15, -11.3], sec: 3, fov: 52 }],
  'm09.10': [{ a: [18.35, 1.75, -16.4], b: [18.4, 1.72, -16.2], la: [19.25, 1.2, -8], sec: 3, fov: 46 }, { a: [19.7, 1.45, -10.4], b: [19.75, 1.42, -10.2], la: [20.2, 1.45, -8], sec: 4, fov: 40, from: 0.24 }, { a: [18.1, 1.5, -9.0], b: [18.45, 1.72, -8.35], la: [19, 1.35, -6.9], lb: [19, 1.62, -6.9], sec: 4, fov: 42, from: 0.62 }],
  'm09.11': [{ a: [20.1, 1.6, -13.4], b: [20.0, 1.58, -13.6], la: [19.1, 1.42, -15.5], sec: 3, fov: 38 }],
  'm09.12': [{ a: [20.75, 1.42, -10.7], b: [20.5, 1.42, -9.95], la: [19.95, 1.45, -7.75], sec: 7.5, fov: 40 }],
};
const SEC = { 'm09.03': 12.4, 'm09.05': 12, 'm09.10': 8.8 }; // אורך השורה, עד שההקלטה אומרת אחרת

// המעטפה של ההצעה: נייר עבה בצבע שמנת, דש סגור וחותם אדום של מגה
registerProps({
  mega_offer: () => {
    const W = 0.32, D = 0.21, g = new THREE.Group(), body = box(W, 0.012, D, mat('#eee4cf', { r: 0.8 })); body.position.y = 0.006; g.add(body);
    const tex = canvasTex(320, 210, (c, w, h) => { c.fillStyle = '#f4ecd9'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b9a67f'; c.lineWidth = 3; c.beginPath(); c.moveTo(3, 3); c.lineTo(w / 2, h * 0.56); c.lineTo(w - 3, 3); c.stroke(); c.strokeRect(2, 2, w - 4, h - 4); text(c, 'הצעה · טורבו', w / 2, h * 0.84, 26, '#3a332a', 800); });
    const top = plane(W, D, tex, { r: 0.8 }); top.rotation.x = -H2; top.position.y = 0.0128; g.add(top);
    const seal = cyl(0.021, 0.006, mat('#b3221c', { r: 0.4 })); seal.position.set(0, 0.015, 0.008); g.add(seal);
    return { group: g, size: [W, 0.02, D], height: 0.02, dispose() {} };
  },
});

// ---------- כלים ----------
const live = (M, E) => !M.noRooms && !!roomsOf(E, ID);
const anchor = (R, n) => { const a = R.anchor(n) || {}; return { x: a.at ? a.at[0] : a.x, z: a.at ? a.at[1] : a.z, yaw: a.yaw || 0, seatH: a.seatH, out: a.out }; };
const start9 = (R, ph) => (R.m09 = { R, ph, t: 0, seat: anchor(R, 'gideon_visitor'), door: anchor(R, 'mega_door') });
// כמה שוטים בשורה אחת, לפי החלק שעבר ממנה
function play(E, R, w, list, t, dur) {
  let i = 0;
  for (let k = 1; k < list.length; k++) if (t >= (list[k].from == null ? list[0].sec : list[k].from * dur)) i = k;
  dolly(E, R, list[i], t - (i ? (list[i].from == null ? list[0].sec : list[i].from * dur) : 0));
  return i;
}
const lineId = (c) => { const id = c && c.id ? String(c.id).replace(/b$/, '') : null; return id && SHOT[id] ? id : null; }; // byStage: m09.03b
// גדעון נבנה בזמן שכבר בפנים. עבר זמן ואין (משחקים שוב אחרי משימה 25) — מביאים אותו
function gideon(R, w, dt) {
  if (w.G) return w.G;
  w.G = R.people.get('gideon') || R.people.get('m09_gideon');
  if (!w.G && !w.asked && (w.gt = (w.gt || 0) + dt) > 5) { w.asked = true; R.addPerson({ id: 'm09_gideon', char: 'gideon', name: 'גדעון', room: 'office', at: DESK }).catch(() => null); }
  if (w.G) w.G.hold = true;
  return w.G;
}
const watch = (E, R, x, y, z) => { if (x == null) { player(E).lookAt(null); return; } const q = R.world3(x, y, z, R.st.si); player(E).lookAt(q.x, q.y, q.z); };
const rest = (E) => { const P = player(E); if (P.gesture) P.gesture('hold', 0.6); }; // יושב ומקשיב: ידיים שלובות בחיק
const gest = (P, k, sec) => { if (P && P.anim.gesture) P.anim.gesture(k, sec); };
const lampOff = (R) => { const o = R.props.modellamp; if (o) o.scale.setScalar(0.0001); };
function release(E, st) {
  const R = inside(E, ID), w = R && R.m09, lit = st.ended;
  if (!w) { if (st.w) { player(E).lookAt(null); letGo(E, null); } return; } // הבניין כבר נסגר (טעינה): המצלמה והמחוונים חוזרים
  watch(E, R, null); if (R.locked) letGo(E, R);
  ring(R, 0, 0, 0, false); R.goal = null; if (!lit) lampOff(R); if (w.G) R.people.talk(w.G, false);
  R.m09 = null;
}

// יצא לרחוב: שני צעדים קדימה, אחרת המצלמה שמאחוריו נשארת בתוך השער האדום (הנקודה שלפני הדלת קרובה אליו מדי)
function stepOut(E) {
  const d = doorAt(E, ID, 'main'), p = E.pos();
  if (d && p.mode === 'foot' && Math.hypot(p.x - d.x, p.z - d.z) < 1.2) player(E).teleport(d.x + d.nx * 1.7, d.z + d.nz * 1.7, p.heading);
}

// ---------- מהדלת עד הכיסא ----------
// מחזיר 'off' (אין פנים) · 'in' (יוסף בקומה של ההנהלה, הולך חופשי) · null (עוד בדרך)
function upstairs(M, st, E, dt) {
  const g = gate(M, st, E, ID, 'main', dt);
  st.req = { foot: true };
  if (g === 'off') return 'off';
  if (g !== 'in') { if (st.w) { st.w = null; M.dirty = true; stepOut(E); } return null; }
  const R = inside(E, ID), w = R.m09 || start9(R, 'hall');
  if (st.w !== w) { st.w = w; M.dirty = true; }
  w.t += dt;
  const G = gideon(R, w, dt), to = (ph) => { w.ph = ph; w.t = 0; M.dirty = true; };
  if (w.ph === 'hall') {
    ring(R, FOOT.x, FOOT.z, 0); R.goal = FOOT;
    if (R.st.y > 0.4 || far(R, FOOT.x, FOOT.z) < 1) to('climb'); // ליד המדרגות: הטבעת עוברת למעלה
    else if (G && !w.met && st.meet && w.t > 0.8 && (R.st.z < -2.6 || w.t > 3)) { // הוא כבר מחכה, מלמעלה
      w.met = true; to('rail'); R.people.place(G, RAIL, 'stand'); G.roomNow = null; G.anim.wave(true);
      hold(E, R, { x: R.st.x, z: R.st.z, yaw: Math.atan2(RAIL.x - R.st.x, R.st.z - RAIL.z) });
      watch(E, R, RAIL.x, 7, RAIL.z);
      const x = clamp(R.st.x, -4, 8), z = Math.min(-2.2, R.st.z), dx = RAIL.x - x, dz = RAIL.z - z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, at = (k, q) => [x - ux * k - uz * q, 1.62, Math.min(-0.5, z - uz * k + ux * q)];
      w.over = { a: at(2.1, 0.75), b: at(1.8, 0.7), la: [x + ux * 9, 4.0, z + uz * 9], sec: 2.3, fov: 48 };
    }
  } else if (w.ph === 'rail') {
    if (w.t < SHOT.rail[0].sec) dolly(E, R, w.over, w.t); else dolly(E, R, SHOT.rail[1], w.t - SHOT.rail[0].sec);
    if (!w.beck && w.t > 2.5) { w.beck = true; G.anim.wave(false); gest(G, 'beckon', 1.9); }
    if (w.t > 5) { watch(E, R, null); letGo(E, R); go(R, G, DESK, 1.7); to('hall'); }
  } else if (w.ph === 'climb') {
    ring(R, TOP.x, TOP.z, 1); R.goal = { ...TOP, storey: 1 };
    if (R.st.si === 1 && !R.st.onStair) to('up');
    else if (R.st.si === 0 && R.st.y < 0.05 && far(R, FOOT.x, FOOT.z) > 3) to('hall');
  } else if (w.ph === 'up' && R.st.si === 0) to('hall');
  return w.ph === 'up' ? 'in' : null;
}
// true — יושב בכיסא הנמוך, והשיחה יכולה להתחיל
function toSeat(M, st, E, dt) {
  const r = upstairs(M, st, E, dt), w = st.w;
  if (r === 'off') return 'off';
  if (!w) return false;
  const R = w.R, G = w.G, s = w.seat, o = s.out || [s.x, s.z - 1];
  if (w.ph === 'sit') {
    play(E, R, w, SHOT.sit, w.t, 1);
    if (w.t > 0.5) rest(E);
    if (!w.sank && w.t > 1.5) { w.sank = true; gest(G, 'nod', 1.4); }
    return w.t > 3.4;
  }
  if (r !== 'in') return false;
  ring(R, o[0], o[1], 1); R.goal = { x: o[0], z: o[1], storey: 1, label: 'הכיסא' };
  if (R.room() !== 'office' || !G) return false;
  if (G.path == null && !w.offer) { w.offer = true; G.faceT = { x: s.x, z: s.z }; gest(G, 'open', 2.6); } // "שב, שב"
  if (far(R, o[0], o[1]) > 1.2) return false;
  w.ph = 'sit'; w.t = 0; M.dirty = true; ring(R, 0, 0, 0, false); R.goal = null;
  if (Math.hypot(G.x - DESK[0], G.z - DESK[1]) > 0.3) R.people.place(G, DESK, 'stand');
  G.faceT = { x: s.x, z: s.z }; gest(G, 'open', 1.6);
  hold(E, R, { x: s.x, z: s.z, yaw: s.yaw });
  R.sit({ x: s.x, z: s.z, yaw: s.yaw, seatH: s.seatH || 0.32, outX: o[0], outZ: o[1] });
  watch(E, R, G.x, 1.7, G.z);
  return false;
}
const outSay = (E) => (wanted(E) ? 'קודם תיפטר מהמשטרה — הדלת סגורה' : null);
const SAY = { hall: 'עבור באולם, אל המדרגות של ההנהלה', rail: 'גדעון קורא לך מלמעלה', climb: 'עלה למשרד של גדעון', up: 'גש לכיסא שמול גדעון', sit: 'שב מול גדעון' };

// ---------- m09.s2: ההצעה ----------
const s2 = {
  enter(M, s, st, E) {
    if (!live(M, E)) return;
    // בחוץ אין גדעון: הוא מחכה למעלה
    st.rooms = true; st.meet = !M.met9; st.phase = 'walk'; st.pending = false;
    const N = npcOf(E); if (N && N.get('gideon')) N.despawn('gideon');
  },
  tick(M, s, st, E, dt) {
    if (!st.rooms) return null;
    if (!st.talk) {
      const r = toSeat(M, st, E, dt);
      if (r === 'off') { // הפנים לא נטענו: השיחה בחוץ, כמו קודם
        st.rooms = false; st.who = E.stage(M, s); office(M, E); st.wt = 0; M.dirty = true;
        if (!st.who) { st.phase = 'talk'; st.req = undefined; st.pending = true; }
        return null;
      }
      if (st.w && st.w.met) M.met9 = true;
      if (!r) return 'wait';
      st.talk = true; st.ct = 0; st.req = undefined; M.dirty = true;
      E.say(M, { kind: s.kind || 'scene', lines: s.lines }, () => { st.over = 0; });
      return 'wait';
    }
    const R = inside(E, ID), w = st.w;
    if (!R || R.m09 !== w) { st.talk = false; st.w = null; st.over = null; E.hush(M); M.dirty = true; return 'wait'; } // הבניין נסגר באמצע — שוב מהדלת
    offer(E, st, R, w, dt);
    if (st.over == null) return 'wait';
    // קם: עכשיו הם באותו גובה. המעטפה נשארת על השולחן
    if (!w.up) { w.up = true; player(E).gesture(null); watch(E, R, w.G.x, 1.7, w.G.z); R.pin = { x: (w.seat.out || [w.seat.x])[0], z: (w.seat.out || [0, w.seat.z - 1])[1], yaw: 1.9 }; R.stand(); talkSync(E, R, w, { gideon: w.G }); }
    st.over += dt; play(E, R, w, SHOT.up, st.over, 1);
    if (st.over < 2.2) return 'wait';
    w.ph = 'leave'; w.t = 0; st.ended = true; watch(E, R, null); letGo(E, R); R.st.yaw = Math.atan2(w.door.x - R.st.x, R.st.z - w.door.z); // פונה אל הדלת
    return 'done';
  },
  event(M, s, st, E, type, e) { if (type === 'audio:voice-start' && Number(e.duration) > 0) { const id = lineId({ id: e.lineId }); if (id) (st.durs = st.durs || {})[id] = Number(e.duration); } },
  interact: (M, s, st) => !!st.rooms && !st.talk, // בחוץ F לא פותח שיחה
  objective: (M, s, st, E) => (!st.rooms ? null : st.talk ? 'שמע את ההצעה של גדעון' : st.w ? SAY[st.w.ph] || 'שב מול גדעון' : outSay(E) || 'היכנס למגה־מוטורס, אל גדעון'),
  target: (M, s, st, E) => (!st.rooms ? null : st.w ? false : doorTarget(E, ID, 'main', DOOR)),
  exit(M, s, st, E) { if (st.rooms && !st.ended) release(E, st); },
};
// השוטים, הידיים והמעטפה, לפי השורה שנשמעת
function offer(E, st, R, w, dt) {
  const G = w.G, id = lineId(E.speaking());
  st.ct += dt;
  if (id && id !== st.shot) {
    st.shot = id; st.ct = 0; st.g2 = false;
    if (id === 'm09.03') gest(G, 'open', 3.2);
    if (id === 'm09.07') gest(G, 'shrug', 2);
    if (id === 'm09.09') gest(G, 'nod', 2);
    if (id === 'm09.06') watch(E, R, G.x, 1.7, G.z);
  }
  if (st.over == null) rest(E);
  talkSync(E, R, w, { gideon: G });
  if (G) G.faceT = { x: w.seat.x, z: w.seat.z };
  const dur = (st.durs && st.durs[st.shot]) || SEC[st.shot] || 4, k = st.ct / dur;
  play(E, R, w, SHOT[st.shot] || SHOT.sit, st.shot ? st.ct : 4, dur);
  if (st.shot === 'm09.03' && k > 0.62 && !st.g2) { st.g2 = true; gest(G, 'give', 1.6); }
  if (st.shot === 'm09.05') {
    if (k > 0.44 && !w.env) { // מהכיס אל השולחן, ומחליקה עד יוסף
      const p = makeProp('mega_offer');
      w.env = p; R.add(p.group, { ...ENV, storey: 1 }); gest(G, 'give', 3.4); E.play('click');
    }
    if (k > 0.6 && !w.slid) { w.slid = true; R.slide(w.env.group, { ...ENV_TO, yaw: ENV.yaw + 0.1 }, 1.3); R.sfx('whoosh', { volume: 0.18 }); watch(E, R, ENV_TO.x, 0.8, ENV_TO.z); }
  }
}

// ---------- m09.s3: "אה, ועוד דבר קטן" ----------
const s3 = {
  enter(M, s, st, E) { if (live(M, E)) { st.rooms = true; const N = npcOf(E); if (N && N.get('gideon')) N.despawn('gideon'); } },
  tick(M, s, st, E, dt) {
    if (!st.rooms) return null;
    const R0 = inside(E, ID), w0 = R0 && R0.m09;
    if (st.call) {
      if (!w0 || w0 !== st.w) { st.call = false; st.w = null; st.over = null; E.hush(M); M.dirty = true; return 'wait'; }
      return callTick(M, s, st, E, R0, w0, dt);
    }
    const leaving = w0 && w0.ph === 'leave';
    if (!leaving) { // נטען / "נסה שוב" / יצא: עולים שוב, והוא כבר ליד הדגם
      const r = upstairs(M, st, E, dt);
      if (r === 'off') { st.rooms = false; st.ph = st.phase = 'go'; st.t = 0; E.stage(M, { kind: 'scene', lines: s.lines }); office(M, E); M.dirty = true; return null; }
      if (r !== 'in' || !st.w.G) return 'wait';
      const w = st.w; if (!w.set) { w.set = true; R0.people.place(w.G, { x: CASE[0], z: CASE[1], yaw: CASE[2], storey: 1 }, 'stand'); }
      ring(R0, w.door.x, w.door.z, 1); R0.goal = { x: w.door.x, z: w.door.z, storey: 1, label: 'דלת המשרד' };
      if (R0.room() === 'office' && far(R0, w.door.x, w.door.z) < 1.6) begin(M, s, st, E, R0, w);
      return 'wait';
    }
    st.w = w0; w0.t += dt; st.req = { foot: true };
    ring(R0, w0.door.x, w0.door.z, 1); R0.goal = { x: w0.door.x, z: w0.door.z, storey: 1, label: 'דלת המשרד' };
    if (w0.G && !w0.gone && w0.t > 0.5) { w0.gone = true; w0.G.faceT = null; go(R0, w0.G, CASE, 2); } // הולך אל ארון הזכוכית
    if (far(R0, w0.door.x, w0.door.z) < 1.5 || R0.room() !== 'office') begin(M, s, st, E, R0, w0);
    return 'wait';
  },
  event: s2.event,
  objective: (M, s, st, E) => (!st.rooms ? null : st.call ? 'גדעון קורא אחריך' : st.w ? (st.w.ph === 'leave' ? 'לך אל הדלת' : st.w.ph === 'up' ? 'לך לטבעת, ליד דלת המשרד' : SAY[st.w.ph]) : outSay(E) || 'גדעון קורא לך — היכנס אליו'),
  target: (M, s, st, E) => (!st.rooms ? null : st.w ? false : doorTarget(E, ID, 'main', DOOR)),
  exit(M, s, st, E) { if (st.rooms) release(E, st); }, // האור בדגם נשאר דולק
};
function begin(M, s, st, E, R, w) {
  st.call = true; st.ct = 0; st.shot = null; st.req = undefined; w.ph = 'call'; w.spk = null; M.dirty = true;
  ring(R, 0, 0, 0, false); R.goal = null;
  const G = w.G, x = 19.0, z = -15.45;
  if (G && (G.path || Math.hypot(G.x - CASE[0], G.z - CASE[1]) > 0.4)) R.people.place(G, { x: CASE[0], z: CASE[1], yaw: CASE[2] }, 'stand');
  hold(E, R, { x, z, yaw: Math.atan2(CASE[0] - x, z - CASE[1]) }); // עוצר, ומסתובב אליו
  if (R.room() !== 'office') { R.st.x = x; R.st.z = z; }
  watch(E, R, CASE[0], 1.65, CASE[1]);
  E.say(M, { kind: 'scene', lines: s.lines }, () => { st.over = 0; });
}
function callTick(M, s, st, E, R, w, dt) {
  const G = w.G, id = lineId(E.speaking());
  st.ct += dt;
  if (id && id !== st.shot) { st.shot = id; st.ct = 0; if (id === 'm09.10') gest(G, 'beckon', 1.7); if (id === 'm09.12') gest(G, 'shrug', 1.6); }
  talkSync(E, R, w, { gideon: G });
  const dur = (st.durs && st.durs[st.shot]) || SEC[st.shot] || 4, sh = st.shot || 'm09.10';
  const i = play(E, R, w, SHOT[sh], st.ct, dur);
  if (sh === 'm09.10' && i === 2 && !w.lit) { w.lit = true; R.props.modellamp.scale.setScalar(1); R.sfx('ding', { volume: 0.2 }); } // האור בדגם
  if (w.lit) R.props.modellamp.rotation.y += dt * 1.5;
  if (st.over == null) return 'wait';
  if ((st.over += dt) < 0.6) return 'wait';
  st.ended = true; R.st.yaw = -H2; // פונה אל הדלת, והמצלמה מאחוריו
  return 'done';
}

// ---------- m09.s4: החוצה, ולרכב ----------
const s4 = {
  tick(M, s, st, E) {
    const R = inside(E, ID);
    if (!R) { if (st.in) { st.in = false; M.dirty = true; stepOut(E); } return null; }
    if (!st.in) { st.in = true; M.dirty = true; }
    const up = R.st.si === 1; // הטבעת מובילה החוצה: המדרגות, ואז הדלת
    ring(R, up ? TOP.x - 0.4 : OUT.x, up ? TOP.z : OUT.z, up ? 1 : 0);
    return null;
  },
  objective: (M, s, st) => (st.in ? 'רד במדרגות, צא אל הרכב' : null),
  exit(M, s, st, E) { const R = inside(E, ID); if (R) ring(R, 0, 0, 0, false); },
};

// ---------- m08.s1: ערכת המנוע מחכה במחסן של תחנה 3 ----------
// האיסוף עצמו הוא של deliver (real.js): הארגז של המשימה מחכה מוסתר ליד הדלת, ונאסף כשמרימים את הארגז שבמחסן
const FUEL = 'fuel_3', SHOP = 'החנות של התחנה', LAYER = 8; // LAYER — ROOMS_LAYER של kit_run.js
const crateOf = (st) => (st.rp && st.rp.list ? st.rp.list[0] : null);
const inStore = (st) => !!st.fuel && !st.fuel.off && st.phase === 'pick';
const clear8 = (R) => { R.removeAction('m08_crate'); ring(R, 0, 0, 0, false); R.goal = null; };
const m08s1 = {
  tick(M, s, st, E, dt) {
    const q = crateOf(st);
    if (!q) return null;
    if (q.state !== 'shop') { // הארגז בידיים: הטבעת מובילה החוצה
      const R = st.fuel && !st.fuel.off && q.state === 'carry' ? inside(E, FUEL) : null;
      if (!!R !== !!st.fout) { st.fout = !!R; M.dirty = true; }
      if (R) ring(R, 0, -1.3, 0);
      return null;
    }
    if (!st.fuel) {
      const d = M.noRooms ? null : doorAt(E, FUEL, 'main');
      if (!d) return null;
      st.fuel = { was: q.group.position.clone() }; q.group.position.x = d.x; q.group.position.z = d.z; q.group.visible = false;
    }
    const f = st.fuel;
    if (f.off || st.phase !== 'pick') return null;
    const g = gate(M, st, E, FUEL, 'main', dt);
    if (g === 'off') { f.off = true; q.group.position.copy(f.was); q.group.visible = true; M.dirty = true; return null; } // על המדרכה, כמו קודם
    if (g !== 'in') { if (f.R) { f.R = null; M.dirty = true; } return null; }
    const R = inside(E, FUEL), a = anchor(R, 'engine_crate');
    if (f.R !== R) {
      f.R = R; f.take = false; M.dirty = true; ring(R, a.x, a.z, 0); R.goal = { x: a.x, z: a.z, act: 'm08_crate', label: 'ערכת המנוע' };
      R.addAction({ id: 'm08_crate', room: 'store', at: [a.x, a.z], r: 2.2, first: true, text: 'להרים את ערכת המנוע', sub: 'שמונים קילו', run: () => { f.take = true; } });
    }
    if (!f.take) return null;
    f.take = false;
    const p = E.pos(); q.group.position.x = p.x; q.group.position.z = p.z; f.pick = true;
    try { E.api('missions').trigger('interact'); } catch { /* */ }
    f.pick = false;
    if (q.state !== 'carry') return null;
    clear8(R); q.group.visible = true; q.group.traverse((o) => o.layers.enable(LAYER));
    if (R.props.crate) R.props.crate.scale.setScalar(0.0001);
    R.removeAction('engine'); // הארגז כבר בידיים שלו
    R.say('clerk', 'שמונים קילו. לאט בסיבובים!');
    return null;
  },
  interact: (M, s, st) => inStore(st) && !st.fuel.pick, // בחוץ אין מה להרים
  objective: (M, s, st, E) => (st.fout ? 'צא עם הארגז אל הרכב' : !inStore(st) ? null : st.fuel.R ? 'לך למחסן שמאחורי החנות והרם את הערכה (F)' : outSay(E) || 'היכנס לחנות של התחנה, אל המחסן'),
  target: (M, s, st, E) => (st.fout ? false : !inStore(st) ? null : st.fuel.R ? false : doorTarget(E, FUEL, 'main', SHOP)),
  exit(M, s, st, E) { const R = inside(E, FUEL); if (R) clear8(R); },
};

export const HOOKS = {
  'm08.s1': m08s1,
  'm09.s1': { enter(M, s, st, E) { if (live(M, E)) st.staged = true; } }, // גדעון לא יוצא אל המדרכה
  'm09.s2': s2, 'm09.s3': s3, 'm09.s4': s4,
};
