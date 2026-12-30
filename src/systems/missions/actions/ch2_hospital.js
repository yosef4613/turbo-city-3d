// בית החולים מבפנים, בתוך הסיפור (docs/v2/ch12.md §3): m05.s5 — העוגה על דלפק המודיעין · m07.s5 — מנשה מגיע בכיסא הגלגלים
// עד מיטה 6 · m10.s2–s4 — הסיפור על "הנשר" בחדר 102, ליד הדגם שלה. נכנסים בהליכה דרך הדלת (city/rooms), בלי כפתור.
// הכול תוספות (HOOKS) לשלבים הקיימים. הפנים לא נטענו, או בדיקה מהירה (?test=missions) — השלב קורה מבחוץ, כמו קודם.
// מידות: מטרים בתוך המבנה (docs/v2/rooms_kit.md): x ימינה, z שלילי פנימה, yaw 0 = פנימה. בזמן שיוסף בפנים E.pos() נשאר ליד הדלת.
import { npcOf, player, D, cine, wrap, clamp } from './ch1_kit.js';
import { addPerson, dropPerson } from './ch1_people.js';
import { HANDLERS as LEGEND } from './ch2_legend.js';
import * as K from './ch1_rooms.js';
import { wanted, dolly, onStep, hold, letGo, go, far, talkSync, ring, lead } from './ch1_rooms.js';

const ID = 'hospital', LAYER = 8, PI = Math.PI; // LAYER — ROOMS_LAYER של kit_run.js
const ui = (E) => E.api('ui');
const roomsOf = (E) => K.roomsOf(E, ID), inside = (E) => K.inside(E, ID), doorAt = (E, door) => K.doorAt(E, ID, door);
const gate = (M, st, E, door, dt) => K.gate(M, st, E, ID, door, dt), doorTarget = (E, door, label) => K.doorTarget(E, ID, door, label);

// ---------- m07.s5: מהרכב, דרך דלת המיון, עד מיטה 6 ----------
const BED = { x: 29.85, z: -27.47, y: 0.56, yaw: PI, lie: true }, GOAL = [29.3, -24.9];
const WAY = [[25.7, -4.6], [25.6, -10.4], [24.8, -14], [24.6, -18], [27.6, -23.6], [31.1, -26.4, -2.1]];
const W7 = {
  walk: { a: [31.35, 1.75, -23.7], b: [31.3, 1.6, -24.3], la: [29.5, 0.95, -26.0], sec: 3, fov: 54 },
  bed: { a: [29.35, 1.7, -24.6], b: [29.4, 1.6, -25.0], la: [29.85, 0.8, -28.0], sec: 4, fov: 48 },
  'm07.13': { a: [29.1, 1.62, -24.7], b: [29.0, 1.6, -25.0], la: [28.75, 1.42, -27.0], sec: 7, fov: 40 },
  'm07.14': { a: [29.35, 1.62, -25.9], b: [29.45, 1.5, -26.3], la: [29.95, 0.68, -28.5], sec: 8, fov: 38 },
  'm07.15': { a: [31.0, 1.75, -24.6], b: [30.7, 1.7, -24.2], la: [29.0, 1.1, -27.0], sec: 7, fov: 50 },
};
const BEHIND = { x: 29.6, z: -25.0, yaw: 0.1 }, FROM_BED = { x: 28.0, z: -25.1, yaw: 0.75 }; // מאחורי הכיסא · לצד המיטה
function ward(M, s, st, E, R) {
  const w = (st.w = { R, t: 0, ph: 'push', ready: false, hy: R.st.yaw, shT: 0, lead: null });
  ui(E).fade(true, 0); // הדמויות נבנות מאחורי ההחשכה של הדלת
  const src = R.props.wheelchair;
  w.chair = src.clone(); w.chair.visible = true; R.add(w.chair, { x: R.st.x, y: 0, z: R.st.z - 0.74, storey: 0 });
  R.pulse('er6', 0);
  const x = R.st.x, z = R.st.z, mk = (d) => R.addPerson(d).catch(() => null);
  Promise.all([mk({ id: 'm07_menashe', char: 'menashe', room: 'bay', at: { x, z: z - 0.72, yaw: 0, sit: true } }), mk({ id: 'm07_shmuel', char: 'shmuel', room: 'bay', at: [x - 1.3, z + 0.1, 0] })])
    .then(([a, b]) => { w.men = a; w.shm = b; if (b) b.hold = true; w.ready = true; });
  // במיטה הוא בלי המגבעת (כיפה בלבד): דמות שנייה, מוסתרת עד שהוא שוכב
  R.ctx.data.json('story/npc_looks.json').then((d) => { const q = (d.characters || d).menashe; return mk({ id: 'm07_menashe_bed', look: { ...q, id: 'menashe_bed', accessories: ['kippah', 'peyot'] }, room: 'er', at: BED }); })
    .then((P) => { if (P) { R.people.hide(P); w.lying = P; } }).catch(() => { /* נשאר עם המגבעת */ });
  onStep(R, (dt) => chairStep(w, R, dt));
  R.goal = { x: GOAL[0], z: GOAL[1], label: 'מיטה 6' };
}
// הכיסא לפני יוסף: מסתובב קצת אחריו, ולא נכנס לקירות ולרהיטים
function chairStep(w, R, dt) {
  const q = R.st, W = R.walker;
  if (w.ph === 'push') {
    const free = (x, z, h) => !W.blocked(x + Math.sin(h) * 0.78, z - Math.cos(h) * 0.78, q.si, 0.3);
    let hy = w.hy + wrap(q.yaw - w.hy) * Math.min(1, dt * 9);
    if (!free(q.x, q.z, hy) && w.ok) {
      const o = w.ok, bx = q.x - Math.sin(hy) * 0.07, bz = q.z + Math.cos(hy) * 0.07;
      if (free(q.x, o.z, hy) && !W.blocked(q.x, o.z, q.si)) q.z = o.z;
      else if (free(o.x, q.z, hy) && !W.blocked(o.x, q.z, q.si)) q.x = o.x;
      else if (free(bx, bz, hy) && !W.blocked(bx, bz, q.si)) { q.x = bx; q.z = bz; }
      else { q.x = o.x; q.z = o.z; hy = o.hy; q.yaw = o.hy; }
    }
    if (free(q.x, q.z, hy)) w.ok = { x: q.x, z: q.z, hy };
    w.hy = hy; w.cx = q.x + Math.sin(hy) * 0.74; w.cz = q.z - Math.cos(hy) * 0.74;
  } else if (w.park) { const k = Math.min(1, dt * 3.5); w.cx += (w.park[0] - w.cx) * k; w.cz += (w.park[1] - w.cz) * k; w.hy += wrap(w.park[2] - w.hy) * k; }
  w.chair.position.set(w.cx, 0, w.cz); w.chair.rotation.set(0, -w.hy, 0); // set: העתק של רשת מסובבת מקבל x ו-z של 180°, ורק y לא מספיק
  const P = w.men;
  if (P && w.sit !== false) { P.x = w.cx + Math.sin(w.hy) * 0.02; P.z = w.cz - Math.cos(w.hy) * 0.02; P.yaw = w.hy; P.y = 0.04; P.roomNow = R.room(); }
}
function wardTick(M, s, st, E, dt) {
  const w = st.w, R = w.R, q = R.st;
  w.t += dt;
  if (!w.lit && (w.ready || w.t > 3)) { w.lit = true; ui(E).fade(false, 260); }
  if (w.ph === 'push') {
    ring(R, GOAL[0], GOAL[1], 0, q.si === 0);
    if (!w.staff && R.people.get('medic1')) { w.staff = true; w.lead = { P: R.people.get('medic1'), way: WAY, end: GOAL, i: -1, speed: 2.4 }; w.lead.P.d.first = false; if (w.lead.P.anim.gesture) w.lead.P.anim.gesture('open', 1.4); }
    if (w.lead) lead(R, w.lead, dt);
    // הרופא מחכה ליד המיטה; האח מפנה את הדרך; מי ששכב כאן (עבודת האמבולנס) — כבר לא
    if (R.room() === 'er' || R.room() === 'hall') {
      const d = R.people.get('doc1'), n = R.people.get('nurse2'), b = R.people.get('brought');
      if (d && !w.doc) { w.doc = d; go(R, d, [31.15, -27.7, -PI / 2], 1.5); }
      if (n && !w.nurse) { w.nurse = n; go(R, n, [21.6, -24.6, 0.6], 1.3); }
      if (b) R.people.hide(b);
    }
    // שמואל הולך לצד הכיסא
    if (w.shm && (w.shT -= dt) <= 0) { w.shT = 0.4; const x = q.x - Math.cos(q.yaw) * 1.05 - Math.sin(q.yaw) * 0.3, z = q.z - Math.sin(q.yaw) * 1.05 + Math.cos(q.yaw) * 0.3, d = Math.hypot(w.shm.x - x, w.shm.z - z); if (d > 0.9 && (!w.shm.path || Math.hypot(w.shm.goal.x - x, w.shm.goal.z - z) > 0.8)) go(R, w.shm, [x, z, q.yaw], d > 3 ? 3.4 : 2.3); }
    if (R.room() === 'er' && far(R, GOAL[0], GOAL[1]) < 1.9) { // הגענו
      w.ph = 'bed'; st.phase = 'bed'; w.t = 0; M.dirty = true; ring(R, 0, 0, 0, false);
      w.park = [29.75, -26.1, 0]; hold(E, R, BEHIND); player(E).setAction(null);
      go(R, w.lead && w.lead.P, [31.1, -26.4, -2.1], 2.4); go(R, w.shm, [28.7, -26.9, 0.9], 2.2);
      if (w.lead) w.lead.i = 99;
    }
    return 'wait';
  }
  if (w.ph === 'bed') { // קם מהכיסא, ומעבר שוט — כבר שוכב במיטה
    if (w.t < 2.7) dolly(E, R, W7.walk, w.t); else dolly(E, R, W7.bed, w.t - 2.7);
    if (!w.up && w.t > 1.4 && w.men) { w.up = true; w.sit = false; w.men.roomNow = 'er'; R.people.place(w.men, { x: 29.75, z: -26.75, yaw: PI * 0.85 }, 'stand'); E.play('pickup'); }
    if (!w.laid && w.t > 2.7) { w.laid = true; R.pulse('er6', 96); R.pin = FROM_BED; R.st.x = FROM_BED.x; R.st.z = FROM_BED.z; w.cx = 30.95; w.cz = -24.7; w.hy = 0.5; w.park = null; if (w.men) { w.sit = false; if (w.lying) { R.people.hide(w.men); w.men = w.lying; R.people.hide(w.men, false); } w.men.roomNow = 'er'; R.people.place(w.men, BED); } if (w.shm && !w.shm.path) w.shm.faceT = { x: BED.x, z: BED.z }; const m = w.lead && w.lead.P; if (m && m.anim.gesture) m.anim.gesture('nod', 1.6); }
    if (w.t > 4.3) { w.ph = 'talk'; w.t = 0; M.outro = true; E.say(M, { kind: 'scene', lines: (M.def.outro || {}).lines || [] }, () => { w.over = w.t; }); }
    return 'wait';
  }
  // השיחה של הסיום, כאן ליד המיטה
  const c = E.speaking(), id = c && W7[c.id] ? c.id : null;
  if (id && id !== w.shot) { w.shot = id; w.shT = w.t; }
  dolly(E, R, W7[w.shot] || W7.bed, w.shot ? w.t - w.shT : 4);
  talkSync(E, R, w, { shmuel: w.shm, menashe: w.men });
  if (w.over == null || w.t < w.over + 0.7) return 'wait';
  R.pulse('er6', 72); w.ph = 'done'; st.wardDone = true; letGo(E, R); R.goal = null;
  return 'done';
}
const m07s5 = {
  enter(M, s, st, E) { try { if (wanted(E)) E.api('police').clear('mission'); } catch { /* */ } }, // אלון פתח את הדרך — דלת המיון לא ננעלת
  tick(M, s, st, E, dt) {
    if (st.ph !== 'push' && !st.w) return null;
    const g = gate(M, st, E, 'er', dt), w = st.w;
    if (g === 'in') { const R = roomsOf(E).R(); if (!w || w.R !== R) { ward(M, s, st, E, R); st.phase = 'ward'; M.dirty = true; return 'wait'; } return wardTick(M, s, st, E, dt); }
    if (w && w.ph !== 'push') { // הבניין נסגר באמצע הסצנה — מסיימים את השיחה מבחוץ
      if (!w.left) { w.left = true; letGo(E, null); }
      if (!M.outro) { st.wardDone = true; return 'done'; }
      if (E.busy(M)) return 'wait';
      st.wardDone = true; return 'done';
    }
    if (w && g === 'out') { st.w = null; st.phase = 'push'; M.dirty = true; ui(E).fade(false, 200); player(E).setAction('carryHeavy', { prop: null }); } // יצא באמצע — הכיסא איתו
    if (g === 'off') return null; // מבחוץ, כמו קודם
    const d = doorAt(E, 'er');
    if (!st.called && D(E.pos(), d) < 22) { st.called = true; const N = npcOf(E); if (N && N.get('shmuel') && !N.riding('shmuel')) N.walkTo('shmuel', d.x - 2.6, d.z - 0.6); }
    if ((st.holdT = (st.holdT || 0) - dt) <= 0 && D(E.pos(), d) < 9) { st.holdT = 4; roomsOf(E).hold(ID, 'er', 5); } // הדלת נפתחת לפניהם
    st.near = false;
    return 'wait';
  },
  objective(M, s, st, E) {
    if (st.ph !== 'push' && !st.w) return null;
    if (st.w && st.w.ph !== 'push') return 'מנשה במיטה 6. הוא בידיים טובות';
    if (st.w) return st.w.R.st.si ? 'רד במעלית לקומת הכניסה' : 'דחוף אחרי החובש, עד מיטה 6';
    return st.gate && !st.gate.off ? 'דחוף אותו פנימה, דרך הדלת של המיון' : null;
  },
  target(M, s, st, E) { return st.w ? false : st.ph === 'push' && st.gate && !st.gate.off ? doorTarget(E, 'er', 'המיון') : null; },
  exit(M, s, st, E) {
    const w = st.w;
    if (st.ph !== 'inside') dropPerson(E, 'menashe'); // נכשל / נטען באמצע: לא נשאר יושב ליד הדלת ("נסה שוב" מציב אותו מחדש)
    if (!w) return;
    if (st.wardDone) { dropPerson(E, 'shmuel'); } else { letGo(E, inside(E) === w.R ? w.R : null); ui(E).fade(false, 200); if (w.ph === 'push') { w.ph = 'left'; ring(w.R, 0, 0, 0, false); } }
  },
};

// ---------- m10: אל מנשה, בחדר 102 ----------
const MEN = [-10, -5.2], LIFT = [-24.8, -14], LOBBY = [-3.9, -6.6], UP = { x: -19.4, z: -13.8, yaw: PI / 2 };
const SEAT = { x: -11.75, z: -5.42, yaw: 2.35, seatH: 0.54, outX: -9.4, outZ: -7.2 }, BY = [-8.75, -6.9, -2.5];
const W10 = {
  hello: { a: [-9.3, 1.62, -8.7], b: [-9.4, 1.55, -8.2], la: [-9.5, 1.05, -5.8], sec: 2, fov: 50 },
  two: { a: [-8.9, 1.6, -4.55], b: [-9.1, 1.5, -4.5], la: [-11, 0.95, -5.6], sec: 3, fov: 52 },
  ship: { a: [-6.7, 1.42, -8.9], b: [-6.25, 1.25, -8.6], la: [-5.42, 1.08, -8.3], sec: 4, fov: 40 },
  'm10.06': { a: [-9.7, 1.45, -4.55], b: [-9.95, 1.4, -4.65], la: [-11.75, 1.15, -5.45], sec: 4, fov: 40 },
  'm10.07': { a: [-12.0, 1.35, -4.75], b: [-11.7, 1.3, -4.8], la: [-9.6, 1.02, -5.6], sec: 11, fov: 40 },
  'm10.08': { a: [-10.6, 1.5, -5.6], b: [-10.4, 1.5, -5.7], la: [-8.75, 1.45, -6.95], sec: 6, fov: 44 },
  'm10.09': { a: [-10.6, 1.25, -4.6], b: [-10.75, 1.25, -4.65], la: [-11.75, 1.12, -5.45], sec: 4, fov: 40 },
  'm10.10': { a: [-12.4, 1.6, -4.6], b: [-12.2, 1.55, -4.55], la: [-9.3, 1.0, -6.1], sec: 5, fov: 52 },
};
// שמואל ומנשה של הסצנה (המקוריים של הקומה — מוסתרים). פעם אחת לכל ביקור
function cast10(E, R) {
  if (R.m10) return R.m10;
  const w = (R.m10 = { t: 0, stage: 'lobby', shm: null, men: null });
  const mk = (d) => R.addPerson(d).then((P) => { P.hold = true; return P; }).catch(() => null);
  mk({ id: 'm10_shmuel', char: 'shmuel', room: R.st.si ? 'hall1' : 'lobby', at: R.st.si ? [R.st.x + 2, R.st.z, -PI / 2] : [LOBBY[0], LOBBY[1], 2.7] }).then((P) => { w.shm = P; if (P && !R.st.si) P.anim.wave(true); });
  mk({ id: 'm10_menashe', char: 'menashe', room: 'r102', at: { x: MEN[0], z: MEN[1], yaw: -1.3, sit: true } }).then((P) => { w.men = P; });
  return w;
}
const hide10 = (R) => { for (const id of ['shmuel', 'menashe']) { const P = R.people.get(id); if (P && !P.hidden) R.people.hide(P); } };
// true — יושבים מול מנשה (או שאין פנים, ועומדים מולו בחוץ)
function visit(M, s, st, E, dt) {
  const v = st.v || (st.v = { t: 0 }), g = gate(M, st, E, 'main', dt);
  st.req = { foot: true };
  if (g === 'off') return outside10(M, st, E);
  if (g !== 'in') { if (v.R) { v.R = null; v.stage = null; M.dirty = true; } return false; }
  const R = roomsOf(E).R(), w = cast10(E, R), q = R.st;
  if (v.R !== R) { v.R = R; M.dirty = true; }
  hide10(R); v.t += dt; w.t += dt;
  if (v.stage !== w.stage + q.si) { v.stage = w.stage + q.si; M.dirty = true; }
  if (w.stage === 'sit') { // נכנסים לסצנה
    if (w.t < 1) dolly(E, R, W10.hello, w.t); else dolly(E, R, W10.two, w.t - 1);
    if (!w.sat && w.t > 1) { w.sat = true; if (w.shm) { w.shm.path = null; R.people.place(w.shm, BY, 'stand'); } R.sit(SEAT); R.pin = { x: SEAT.x, z: SEAT.z, yaw: SEAT.yaw }; }
    return w.t > 2.6;
  }
  if (R.room() === 'r102' && far(R, MEN[0], MEN[1]) < 3.3 && (w.men || v.t > 12)) {
    w.stage = 'sit'; w.t = 0; ring(R, 0, 0, 0, false); hold(E, R, { x: q.x, z: q.z, yaw: Math.atan2(MEN[0] - q.x, -(MEN[1] - q.z)) });
    if (w.men && w.men.anim.gesture) w.men.anim.gesture('open', 1.6);
    if (w.shm && (w.shm.si !== 1 || Math.hypot(w.shm.x - BY[0], w.shm.z - BY[1]) > 5)) R.people.place(w.shm, { x: BY[0], z: BY[1], yaw: BY[2], storey: 1 }, 'stand'); else go(R, w.shm, BY, 1.9);
    return false;
  }
  if (q.si === 0) {
    if (w.stage === 'lobby') {
      ring(R, LOBBY[0] + 1.1, LOBBY[1] + 0.7, 0); R.goal = { x: LOBBY[0] + 1.1, z: LOBBY[1] + 0.7, label: 'שמואל' };
      if ((w.shm ? far(R, w.shm.x, w.shm.z) < 2.6 : far(R, LOBBY[0], LOBBY[1]) < 2) || q.z < -9.6) { w.stage = 'lift'; w.t = 0; if (w.shm) w.shm.anim.wave(false); go(R, w.shm, [-6.4, -13.6], 2); ring(R, 0, 0, 0, false); }
    } else if (w.stage === 'lift' && w.t > 1.5 && !w.up) { w.up = true; R.travel(UP, 1, 'במעלית · קומה 1'); } // הולכים יחד אל המעליות
    else if (w.up && w.stage === 'lift') { if (w.t > 6) { w.up = false; w.t = 0; } } // המעבר נקטע — שוב
    else if (w.stage !== 'lift') { ring(R, LIFT[0], LIFT[1], 0); R.goal = { x: LIFT[0], z: LIFT[1], act: 'lift0', label: 'המעלית' }; } // ירד לבד
  } else if (q.si === 1) {
    const P = w.shm;
    ring(R, -8.7, -7.4, 1); R.goal = { x: -8.7, z: -7.4, storey: 1, label: 'חדר 102' };
    if (P && (w.stage !== 'room' || P.si !== 1)) { w.stage = 'room'; const near = far(R, UP.x, UP.z) < 3; P.path = null; P.roomNow = null; R.people.place(P, { x: near ? -17.4 : clamp(q.x + 1.6, -20, 20), z: -13.3, yaw: PI / 2, storey: 1 }, 'stand'); P.anim.wave(false); w.lead = { P, way: [[-8.4, -13.7], [-7, -10.4], BY], end: BY, i: -1, speed: 2.3 }; }
    if (w.lead) lead(R, w.lead, dt);
  } else { ring(R, 0, 0, 0, false); R.goal = null; }
  return false;
}
// בלי פנים: מנשה ושמואל יוצאים אליך, ליד הכניסה
function outside10(M, st, E) {
  const A = E.api('world').poi(ID), at = { x: A.x - 27.5, z: A.z + 10.2 }, N = npcOf(E), p = E.pos();
  if (N && !st.v.out && D(p, at) < 90) { st.v.out = true; addPerson(E, { id: 'menashe', look: 'menashe', char: 'menashe' }, { x: at.x, z: at.z, heading: 0 }); addPerson(E, { id: 'shmuel', look: 'shmuel', char: 'shmuel', wave: true }, { x: at.x + 1.5, z: at.z + 0.3, heading: -0.3 }); }
  st.v.at = at;
  return D(p, at) < 6;
}
function goal10(st, E) {
  const v = st.v;
  if (!v) return null;
  if (v.at) return { ...v.at, radius: 2, label: 'מנשה' };
  return v.R ? false : doorTarget(E, 'main', 'הכניסה לבית החולים');
}
function say10(st, E) {
  const v = st.v;
  if (!v) return null;
  if (v.at) return 'גש אל מנשה, ליד הכניסה';
  if (!v.R) return wanted(E) ? 'קודם תיפטר מהמשטרה — הדלת סגורה' : 'היכנס לבית החולים, אל מנשה';
  const si = v.R.st.si, w = v.R.m10;
  if (si === 2) return 'רד במעלית לקומה 1';
  if (si === 1) return w && w.stage === 'sit' ? 'שב ליד מנשה' : 'לך אחרי שמואל, לחדר 102';
  return w && w.stage === 'lobby' ? 'שמואל מחכה לך ליד המודיעין' : w && w.stage === 'lift' ? 'עולים עם שמואל לקומה 1' : 'עלה במעלית לקומה 1';
}
const camNear = (E, v) => { const c = E.api('render').camera && E.api('render').camera(); if (c && c.near !== v) { c.near = v; c.updateProjectionMatrix(); } };
// הסצנה של "הנשר" (ch2_legend.js) מסיימת בחזרה לעיר — כאן חוזרים אל החדר
function backToRoom(E) { E.api('render').setInterior(LAYER); player(E).setControlEnabled(false); camNear(E, 0.06); cine(true); }
const release10 = (E) => { const R = inside(E); if (R && R.m10 && R.m10.stage === 'sit') { letGo(E, R); R.m10.stage = 'free'; } };

const m10s2 = {
  enter(M, s, st, E) {
    st.v = { t: 0 };
    if (!M.lastCar) { const p = E.pos(), V = E.api('vehicles'); M.lastCar = (V.nearest && V.nearest(p.x, p.z, 60, (v) => v.driver !== 'ai' && v.kind !== 'boat')) || null; } // אחרי טעינה: הרכב שחונה כאן יחכה בתצפית
  },
  tick(M, s, st, E, dt) {
    if (!st.here) { if (!visit(M, s, st, E, dt)) return 'wait'; st.here = true; st.req = undefined; st.tale = 0; M.stepT = 0; M.dirty = true; return null; }
    const R = inside(E);
    if (!R || !R.m10) return null;
    if (st.L && st.L.active()) { camNear(E, 0.35); return null; }
    // "שב, שב" — והמצלמה על הדגם של "הנשר"; משם המסך נפתח על הספינה האמיתית
    st.tale += dt; dolly(E, R, W10.ship, st.tale); talkSync(E, R, R.m10, { menashe: R.m10.men });
    return null;
  },
  objective: (M, s, st, E) => (st.here ? null : say10(st, E)),
  target: (M, s, st, E) => (st.here ? null : goal10(st, E)),
  exit(M, s, st, E) {
    const ended = !!st.closed;
    try { LEGEND.legend.exit(M, s, st, E); } catch { /* */ }
    if (!inside(E)) return;
    if (st.here) backToRoom(E);
    if (!ended) release10(E); // נעצר באמצע (כישלון, טעינה)
  },
};
const m10s3 = {
  enter(M, s, st, E) {
    const R = inside(E);
    if (R && R.m10 && R.m10.stage === 'sit') return;
    E.hush(M); st.pending = false; st.walk = true; st.v = { t: 0 }; // טעינה / "נסה שוב": קודם חוזרים אל מנשה
  },
  tick(M, s, st, E, dt) {
    if (st.walk) { if (!visit(M, s, st, E, dt)) return 'wait'; st.walk = false; st.req = undefined; M.dirty = true; E.say(M, { kind: s.kind, lines: s.lines }, () => { st.finished = true; }); }
    const R = inside(E), w = R && R.m10;
    if (!w || w.stage !== 'sit') return null;
    const c = E.speaking(), id = c && W10[c.id] ? c.id : null;
    st.ct = (st.ct || 0) + dt;
    if (id && id !== st.shot) { st.shot = id; st.ct = 0; }
    dolly(E, R, W10[st.shot] || W10.two, st.ct);
    talkSync(E, R, w, { menashe: w.men, shmuel: w.shm });
    return null;
  },
  objective: (M, s, st, E) => (st.walk ? say10(st, E) : null),
  target: (M, s, st, E) => (st.walk ? goal10(st, E) : null),
  exit(M, s, st, E) { if (!st.finished) release10(E); },
};
const m10s4 = {
  enter(M, s, st, E) { dropPerson(E, 'menashe'); dropPerson(E, 'shmuel'); st.dark = 0; },
  tick(M, s, st, E, dt) { // קודם המסך מחשיך, ואז יוצאים מהבניין אל השקיעה
    if (!inside(E)) return null;
    if ((st.dark += dt) < 0.36) return 'wait';
    roomsOf(E).exit('main'); player(E).setControlEnabled(false); cine(true);
    return 'wait';
  },
};

// ---------- m05.s5: העוגה על דלפק המודיעין ----------
const DESK = [0.55, 1.08, -8.08], CAKE = { a: [1.9, 1.75, -5.9], b: [1.55, 1.6, -6.4], la: [0.4, 1.12, -8.3], sec: 2.4, fov: 44 };
const cakeOf = (st) => (st.rp && st.rp.list ? st.rp.list.find((q) => q.state === 'carry') : null);
function lobby5(M, s, st, E, R) {
  const c = (st.c = { R, t: 0 }), h = cakeOf(st);
  if (h) h.group.traverse((o) => o.layers.enable(LAYER)); // העוגה שביד נראית גם בפנים
  c.off = () => { R.removeAction('m05_cake'); ring(R, 0, 0, 0, false); R.goal = null; };
  R.addAction({ id: 'm05_cake', room: 'lobby', at: [0.3, -7.1], r: 2.2, first: true, text: 'להניח את העוגה על הדלפק', run: () => { c.put = true; } });
  ring(R, 0.3, -7.1, 0); R.goal = { x: 0.3, z: -7.1, act: 'm05_cake', label: 'דלפק המודיעין' };
  M.dirty = true;
}
const m05s5 = {
  tick(M, s, st, E, dt) {
    const c = st.c;
    if (c && c.done) { // רגע קצר: העוגה על הדלפק, ונתן מהקבלה שמח
      if (inside(E) !== c.R) return null;
      c.t += dt; dolly(E, c.R, CAKE, c.t);
      if (c.t < 2.3) return 'wait';
      letGo(E, c.R); c.done = false; st.c = null;
      return null;
    }
    if (st.phase !== 'place' && !c) return null;
    const g = gate(M, st, E, 'main', dt);
    if (g === 'off') { st.spots = null; return null; }
    const d = doorAt(E, 'main'); st.spots = [{ x: d.x, z: d.z, h: 0 }]; // הסמן — על הדלת
    if (g !== 'in') { if (c) { st.c = null; M.dirty = true; } return null; }
    const R = roomsOf(E).R();
    if (!c || c.R !== R) { lobby5(M, s, st, E, R); return null; }
    const h = cakeOf(st);
    if (!c.put || !h) return null;
    const p = E.pos(); st.spots = [{ x: p.x, z: p.z, h: 0 }]; st.letPut = true;
    HOOK_PUT(E); st.letPut = false;
    if (h.state !== 'placed') { c.put = false; return null; }
    c.off(); c.done = true; c.t = 0;
    h.group.removeFromParent(); h.group.rotation.set(0, 0, 0); R.add(h.group, { x: DESK[0], y: DESK[1], z: DESK[2], yaw: 0.2, storey: 0 });
    hold(E, R, { x: 0.3, z: -7.0, yaw: 0 }); const P = R.people.get('reception'); if (P) { P.faceT = { x: 0.3, z: -7 }; if (P.anim.gesture) P.anim.gesture('thanks', 1.8); }
    return 'wait';
  },
  interact: (M, s, st) => st.phase === 'place' && !!st.gate && !st.gate.off && !st.letPut, // בחוץ F לא מניח אותה על המדרכה
  objective(M, s, st, E) {
    if (st.c) return st.c.done ? 'העוגה הגיעה, והקצפת בצד הנכון' : 'לך אל דלפק המודיעין והנח את העוגה (F)';
    return st.phase === 'place' && st.gate && !st.gate.off ? (wanted(E) ? 'קודם תיפטר מהמשטרה — הדלת סגורה' : 'היכנס עם העוגה לבית החולים') : null;
  },
  target: (M, s, st, E) => (st.c ? false : st.phase === 'place' && st.gate && !st.gate.off ? doorTarget(E, 'main', 'הכניסה לבית החולים') : null),
  exit(M, s, st, E) { const c = st.c; if (!c) return; st.c = null; if (inside(E) === c.R) { if (!c.done) c.off(); letGo(E, c.R); } },
};
const HOOK_PUT = (E) => { try { E.api('missions').trigger('interact'); } catch { /* */ } };

export const HOOKS = { 'm05.s5': m05s5, 'm07.s5': m07s5, 'm10.s2': m10s2, 'm10.s3': m10s3, 'm10.s4': m10s4 };
