// ערכת הפעולות לשימוש חוזר (docs/v2/story_tools.md §5): give · take · put · cable · fit · open · search · peek · hide.
// כל פעולה היא תזוזה שרואים: יוסף ניגש למקום ופונה, תנוחה, החפץ זז / נפתח / מתחבר, צליל, ומצלמה קרובה קצרה.
// הקוד המשותף עם הסחיבה/הבדיקה/ההתקנה — מ-real.js (REAL): אותו מצב CUR, אותו סמן, אותה החזקת F.
//
// איך זה בנוי: make(name, d) עוטף תיאור קטן של פעולה (d) ומטפל לבד בכל מה שמשותף —
//   · רחוק (מעל 60 מ') — נוסעים, קרוב — ברגל: real.js trip (st.req הוא getter, המנוע קורא אותו דרך requirement).
//   · "רצף" (seq): יוסף הולך לנקודה, השליטה ננעלת, cues לפי זמן [מ-, עד, fn(k)], המצלמה קרובה וחוזרת לאט.
//   · עמידות: חפץ/דמות שנעלמו נבנים מחדש; אם מתקשים להגיע — טווח ההגעה גדל, ואחר כך repair (בפעם השנייה — המקום עובר אל יוסף).
//   · save(st) → JSON קטן · restore(M, s, st, E, data) אחרי enter · repair(M, s, st, E) → true.
// at: מזהה מקום (על המדרכה, הפנים לכביש) · {x,z,h} מדויק · {x,y,z,h} בתוך חדר/על גובה: בלי שום הצמדה.
//   h (רדיאנים, כמו heading): לאן הדבר פונה — הצד שיוסף עומד בו. בלי h — אל יוסף.
import { REAL as K, KEY } from './real.js';
import { PROP_KINDS, makeProp } from './props.js';
import { createCable } from './kit_props.js';
import { HOLD } from '../../player/action_pose.js';
import { groundY, wallSpot, carSlotFor } from '../jobs/delivery.js';
import { LOOKS, addFx, removeFx, ease } from '../jobs/fx.js';
import { ROLES } from '../story.js';
import { condOk } from '../sidestories/cond.js';
import { createDriver } from '../driver.js';

const { D, clamp, wrap, fwdX, fwdZ, headingOf } = K;
const NOT_DRAWN = new Set(['rivi', 'chani', 'esti', 'malki', 'yosef']); // נשים — לעולם לא מצוירות (קול בלבד); יוסף הוא השחקן
const num = (v, d) => (Number.isFinite(v) ? v : d);
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const propSpec = (p, d) => (typeof p === 'string' ? (PROP_KINDS.includes(p) ? { kind: p } : { kind: 'parcel', label: p }) : isObj(p) ? { kind: 'parcel', ...p } : { ...d });
const cut = (t) => (t.length > 55 ? t.slice(0, 54) + '…' : t);

// ---------- איפה יוסף ----------
// בתוך מבנה הגוף הרגיל נשאר ליד הדלת, והמקום האמיתי הוא של "הבובה" (player.puppetPos)
export function here(E) {
  const P = K.player(E), q = P && P.puppetPos ? P.puppetPos() : null;
  if (q) return { x: q.x, y: q.y, z: q.z, heading: q.heading, vid: null, kmh: 0, room: true, layer: q.layer };
  const p = E.pos();
  return { x: p.x, y: Number.isFinite(p.y) && !p.vid ? p.y : groundY(E, p.x, p.z), z: p.z, heading: p.heading || 0, vid: p.vid || null, kmh: p.kmh || 0, room: false, layer: 0 };
}

// ---------- מקומות ----------
const busyAt = (c, x, z, r) => {
  for (const p of c.props) if (p.scn && Math.hypot(p.group.position.x - x, p.group.position.z - z) < r) return true;
  const N = K.npcOf(c.E); // גם לא על דמות שעומדת שם
  if (N && N.list) for (const id of N.list()) { const g = N.get(id); if (g && Math.hypot(g.x - x, g.z - z) < Math.min(r, 1.2)) return true; }
  return false;
};
const offWall = (E, s, need) => K.offWall(E, s, need);
// מקום פנוי מול יוסף (כשאין at, או אחרי תיקון)
function besideMe(E, c, d = 2.2) {
  const p = here(E);
  if (p.room) return { x: p.x + fwdX(p.heading) * 1.4, y: p.y, z: p.z + fwdZ(p.heading) * 1.4, h: wrap(p.heading + Math.PI), room: true };
  for (const a of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) {
    const h = p.heading + a, x = p.x + fwdX(h) * d, z = p.z + fwdZ(h) * d;
    if (!K.spotBlocked(E, null, x, z, p.y) && !busyAt(c, x, z, 1)) return { x, z, y: groundY(E, x, z), h: wrap(h + Math.PI) };
  }
  return { x: p.x, z: p.z, y: p.y, h: p.heading };
}
// פענוח at → {x, y, z, h, room?, road?}
export function spotOf(E, spec, o = {}) {
  const c = K.rt(E);
  if (o.relocate || spec == null) return besideMe(E, c, o.gap);
  const p = here(E);
  if (isObj(spec) && Number.isFinite(spec.x) && Number.isFinite(spec.z)) {
    const h = num(spec.h, num(spec.heading, D(p, spec) < 40 && D(p, spec) > 0.2 ? headingOf(p.x - spec.x, p.z - spec.z) : 0));
    if (Number.isFinite(spec.y)) return { x: spec.x, y: spec.y, z: spec.z, h, room: true };
    // מדויק בחוץ. בתוך קיר / מים (העיר השתנתה) — נופלים למדרכה הקרובה
    const y = groundY(E, spec.x, spec.z);
    if (!spec.approx && !K.spotBlocked(E, null, spec.x, spec.z, y)) return { x: spec.x, y, z: spec.z, h };
  }
  const s = K.sidewalkNear(E, spec, o.far || 2.6);
  if (!s) return besideMe(E, c, o.gap);
  // לא על חפץ אחר של המשימה, לא על רכב חונה: זזים לאורך המדרכה
  const y0 = groundY(E, s.x, s.z), rx = Math.cos(s.h), rz = Math.sin(s.h);
  for (const k of [0, 1.7, -1.7, 3.4, -3.4, 5.1, -5.1, 7, -7]) {
    const w = offWall(E, { x: s.x + rx * k, z: s.z + rz * k, h: s.h }), x = w.x, z = w.z;
    if (!K.spotBlocked(E, null, x, z, y0) && !busyAt(c, x, z, 1.5)) return { x, y: groundY(E, x, z), z, h: s.h, road: s.road };
  }
  return { x: s.x, y: y0, z: s.z, h: s.h, road: s.road };
}
// הזזה מקומית [ימינה, קדימה] של נקודה (קדימה = הצד של יוסף)
const shift = (E, sp, r, f = 0) => {
  const x = sp.x + Math.cos(sp.h) * r + fwdX(sp.h) * f, z = sp.z + Math.sin(sp.h) * r + fwdZ(sp.h) * f;
  return { ...sp, x, z, y: sp.room ? sp.y : groundY(E, x, z) };
};
// איפה יוסף עומד מול החפץ: בצד h; חסום — מסביב
export function standOf(E, sp, d) {
  const at = (a) => ({ x: sp.x + fwdX(sp.h + a) * d, z: sp.z + fwdZ(sp.h + a) * d });
  if (sp.room) return at(0);
  for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) { const q = at(a); if (!K.spotBlocked(E, null, q.x, q.z, sp.y)) return q; }
  return at(0);
}

// ---------- מצב הערכה בתוך CUR: אורחים (דמויות שאנחנו הבאנו), כבלים, שכבת החדר ----------
const LEAVING = { list: [], fx: null, E: null };
function run(E) {
  const c = K.rt(E);
  if (!c.kit) {
    c.kit = { guests: new Set(), cables: new Set(), cars: [], layT: 0 };
    c.ticks.add((dt) => kitFrame(c, dt));
    c.ends.add(kitEnd);
  }
  return c;
}
function kitFrame(c, dt) {
  const E = c.E, k = c.kit;
  for (const w of k.cables) w.follow();
  for (const v of k.cars) driveCar(E, v, dt);
  // נכנסו לרכב עם החפץ ביד — רואים אותו ברכב; יצאו — חוזר ליד
  const h = c.hand;
  if (h && h.kit) {
    const P = K.player(E), vid = P.vehicle ? P.vehicle() : null, V = E.api('vehicles');
    if (vid && !h.inCar) {
      const obj = V.object3d ? V.object3d(vid) : null;
      if (obj) {
        const sl = carSlotFor(E, vid, 0, 1, { size: h.size });
        K.setPose(E, null, { prop: null });
        obj.add(h.group); h.group.position.set(sl.x, sl.y, sl.z); h.group.rotation.set(0, 0, 0);
        h.inCar = vid; h.state = 'car';
      }
    } else if (!vid && h.inCar && P.mode() === 'foot') { h.inCar = null; rest(E); }
  }
  // בתוך מבנה עם שכבת ציור משלו (המוסך, הקניון) — גם החפצים נראים בשכבה
  if ((k.layT += dt) > 0.4) {
    k.layT = 0;
    const L = here(E).layer;
    if (L && L !== k.layer0) { const on = (o) => o.layers.enable(L); c.root.traverse(on); if (h) h.group.traverse(on); }
  }
}
function kitEnd(c) {
  const k = c.kit;
  if (!k) return;
  k.cables.clear();
  const V = c.E.api('vehicles');
  for (const v of k.cars) { try { V.setControls(v.vid, { brake: 1 }); } catch { /* */ } }
  k.cars.length = 0;
  // הדמויות שהבאנו לא נעלמות מול העיניים: כשמתרחקים 25 מ' או אחרי 6 שנ'
  for (const id of k.guests) leave(c.E, id);
  k.guests.clear();
}
function leave(E, id, sec) {
  LEAVING.list.push({ id, t: 0, sec });
  if (!LEAVING.fx) { LEAVING.E = E; LEAVING.fx = addFx({ frame: leavingTick }); }
}
function leavingTick(dt) {
  const E = LEAVING.E, N = K.npcOf(E), cur = K.cur();
  LEAVING.list = LEAVING.list.filter((q) => {
    q.t += dt;
    const g = N && N.get(q.id);
    if (!g) return false;
    if (cur && cur.kit && cur.kit.guests.has(q.id)) return false; // המשימה הבאה כבר משתמשת בו
    if (N.conversing && N.conversing() === q.id) return true;
    const p = E.pos();
    if (q.t < (q.sec || 6) && Math.hypot(g.x - p.x, g.z - p.z) < 25) return true;
    N.despawn(q.id);
    return false;
  });
  if (!LEAVING.list.length) { removeFx(LEAVING.fx); LEAVING.fx = null; }
}
// דמות של הפעולה: קיימת קרוב — משתמשים בה; אחרת מביאים. מי שלא מציירים (נשים) — null
export function bring(E, id, sp, look) {
  const N = K.npcOf(E);
  if (!N || !id || NOT_DRAWN.has(id)) return null;
  const c = run(E), g = N.get(id);
  if (g && D(g, sp) < 30 && Math.abs(g.y - sp.y) < 3) return g;
  const L = isObj(look) ? look : LOOKS[look] || LOOKS.man; // רק גברים, בחורים וילדים
  if (!N.spawn(id, { x: sp.x, y: sp.room ? sp.y : undefined, z: sp.z, heading: sp.h, look: L })) return null;
  if (!g || LEAVING.list.some((q) => q.id === id)) c.kit.guests.add(id);
  return N.get(id);
}
function driveCar(E, v, dt) {
  const V = E.api('vehicles'), g = V.get(v.vid);
  if (!g) return;
  const o = v.drv.control(g, dt, v.speed);
  if (o.teleport) V.teleport(v.vid, o.teleport);
  V.setControls(v.vid, o.controls);
}

// ---------- ידיים ----------
// חוזרים למצב הרגיל: אם יש חפץ ביד — סוחבים אותו
export function rest(E) {
  const c = K.cur(), p = c && c.hand;
  if (p && !p.inCar) { p.state = 'carry'; K.setPose(E, K.carryPose(p.P || {}, p), { prop: p.group }); } else K.setPose(E, null, { prop: null });
}
function toHand(E, p) { const c = run(E); c.hand = p; p.kit = true; p.inCar = null; rest(E); }
// לשלבים מחוץ לערכה (sidestories/act_room.js): חפץ חדש ביד של יוסף, והורדת מה שביד
export function giveHand(E, P) { const c = run(E); if (c.hand) dropHand(E); const p = K.spawnProp(c, P.kind || 'parcel', { ...P, ...K.propOpts(P) }); p.P = P; p.label = P.label; toHand(E, p); return p; }
export function dropHand(E) { const c = K.cur(), p = c && c.hand; if (!p) return; c.hand = null; K.setPose(E, null, { prop: null }); K.dropProp(c, p); }
// המקום בעולם של חפץ בידיים, בתנוחה מסוימת
function handAt(E, kind) {
  const p = here(E), h = HOLD[kind] || HOLD.carry, H = p.heading;
  return { x: p.x + Math.cos(H) * h.x - fwdX(H) * h.z, y: p.y + h.y, z: p.z + Math.sin(H) * h.x - fwdZ(H) * h.z, ry: -H };
}
const npcHand = (g) => ({ x: g.x + fwdX(g.heading) * 0.4, y: (g.y || 0) + 1.02, z: g.z + fwdZ(g.heading) * 0.4, ry: -g.heading });
function posOf(p) { p.group.updateWorldMatrix(true, false); const e = p.group.matrixWorld.elements; return { x: e[12], y: e[13], z: e[14], ry: Math.atan2(e[8], e[10]) }; }
// תזוזה של חפץ בעולם (k: 0..1, arc — קשת למעלה)
function glide(p, a, b, k, arc = 0.12) {
  const c = K.cur(), g = p.group;
  if (c && g.parent !== c.root) { g.removeFromParent(); c.root.add(g); }
  const e = ease(k);
  g.position.set(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e + Math.sin(e * Math.PI) * arc, a.z + (b.z - a.z) * e);
  g.rotation.set(0, a.ry + wrap(b.ry - a.ry) * e, 0);
}
// נקודה מקומית של חפץ (inside / socket) בעולם
function localPt(p, l) {
  p.group.updateWorldMatrix(true, false);
  const m = p.group.matrixWorld.elements, x = l.x, y = l.y, z = l.z;
  return { x: m[0] * x + m[4] * y + m[8] * z + m[12], y: m[1] * x + m[5] * y + m[9] * z + m[13], z: m[2] * x + m[6] * y + m[10] * z + m[14], ry: Math.atan2(m[8], m[10]) };
}
// החפץ נשאר ביד אחרי הפעולה? לפי s.keep, ואחרת — אם שלב בהמשך צריך אותו
function keeps(M, s) {
  if (s.keep !== undefined) return !!s.keep;
  for (const n of M.def.steps.slice(M.index + 1, M.index + 7)) {
    if (n.if && !condOk(n.if)) continue; // שלב של דרך אחרת בסיפור
    if (n.type === 'take' || n.type === 'search') return false;
    if (n.type === 'put' || n.type === 'fit' || (n.type === 'give' && n.from !== n.to && (n.from === 'yosef' || !n.from))) return true;
    if (n.type === 'deliver' && n.prop && n.prop.from === 'hand') return true;
    if (n.handoff && n.handoff.from === 'yosef') return true;
  }
  return false;
}
// לקחנו: נשאר ביד, או נכנס לכיס/לתיק
function settle(M, s, E, p) { if (keeps(M, s)) return; const c = run(E); if (c.hand === p) c.hand = null; K.setPose(E, null, { prop: null }); K.dropProp(c, p); }
// מה יש ביד לשלב הזה (put / give / fit): מה שנשאר מהשלב הקודם, או חפץ חדש ביד (אחרי טעינה)
function handProp(E, P) {
  const c = run(E);
  if (c.hand) return c.hand;
  const p = K.spawnProp(c, P.kind || 'parcel', { ...P, ...K.propOpts(P) });
  p.P = P; p.label = P.label;
  toHand(E, p);
  return p;
}

// ---------- מצלמה קרובה ----------
// l — על מה מסתכלים; stand — איפה יוסף. בצד שלא מוסתר; בתוך חדר — מעל הכתף (משם באנו, אז פנוי)
function shot(E, l, stand, o = {}) {
  const P = K.player(E);
  if (!P || !P.cameraCut) return;
  let dx = stand.x - l.x, dz = stand.z - l.z;
  const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
  if (o.front !== undefined) { dx = fwdX(o.front); dz = fwdZ(o.front); }
  const d = o.dist || 2.3, up = o.up ?? 0.75, vx = -dz, vz = dx, side = o.side || 1;
  const at = (a, b, u) => ({ x: l.x + dx * a + vx * b, y: l.y + u, z: l.z + dz * a + vz * b });
  let q;
  if (here(E).room) { const f = here(E).y; q = { x: stand.x + dx * 0.95 + vx * 0.6, y: f + 1.8, z: stand.z + dz * 0.95 + vz * 0.6 }; }
  else q = K.clearCam(E, l, o.tight ? [at(d * 1.05, d * 0.42 * side, up), at(d * 1.1, d * 0.2 * side, up + 0.5), at(d * 0.9, -d * 0.4 * side, up + 0.4)] : [at(d * 0.5, d * 0.88 * side, up), at(d * 0.5, -d * 0.88 * side, up), at(d * 0.95, d * 0.5 * side, up + 0.3), at(d * 0.95, -d * 0.5 * side, up + 0.3), at(d * 1.2, 0.35, up + 0.9)]);
  P.cameraCut({ x: q.x, y: q.y, z: q.z, lx: l.x, ly: l.y, lz: l.z, duration: o.dur || 60, then: 'back', fov: o.fov || 46 });
}
const camBack = (E) => { const P = K.player(E); if (P && P.cameraCut) P.cameraCut(null); };

// ---------- רצף ----------
function play(M, s, st, E, q) {
  st.seq = { t: 0, dur: q.dur, cues: q.cues.map(([a, b, fn]) => ({ a, b, fn })), end: q.end, lines: q.lines || null, sayAt: q.sayAt ?? 0.4, talk: false, lt: 0, hold: q.free ? 0 : 1, keep: !!q.keep };
  K.setMark(st.c, null);
  if (!q.free) K.lock(E, true);
  if (q.face) K.faceTo(E, q.face, q.stand && D(here(E), q.stand) < 4.5 ? q.stand : undefined);
  if (q.cam) shot(E, q.cam, q.stand || here(E), q.shot);
  M.dirty = true;
}
function seqTick(M, s, st, E, dt) {
  const q = st.seq;
  q.t += dt;
  if (q.lines && !q.said && q.t >= q.sayAt) { q.said = true; if (q.lines.length) { q.talk = true; E.say(M, { kind: s.kind || 'scene', lines: q.lines }, () => { q.talk = false; }); } }
  for (const u of q.cues) { if (u.done || q.t < u.a) continue; const k = u.b > u.a ? clamp((q.t - u.a) / (u.b - u.a), 0, 1) : 1; u.fn(k, dt); if (k >= 1) u.done = true; if (st.seq !== q) return null; }
  if (q.t < q.dur) return null;
  if (q.talk) { q.lt += dt; if ((q.lt < 3 || E.busy(M)) && q.lt < 120) return null; } // השיחה נגמרה או שנבלעה — ממשיכים
  stopSeq(st, E);
  M.dirty = true;
  return q.end ? q.end() || null : null;
}
function stopSeq(st, E) {
  const q = st.seq;
  if (!q) return;
  st.seq = null;
  if (q.hold) K.lock(E, false);
  const P = K.player(E);
  if (P && P.guide) P.guide(null);
  camBack(E);
  if (!q.keep) rest(E); // keep — הרצף השאיר משהו ביד (קצה הכבל)
}
// החזקת F: המשותף של real.js, ובסיום — החפץ חוזר ליד
function hold(M, s, st, E, dt, near, o) {
  const was = st.posed;
  const r = K.holdTick(M, s, st, E, dt, near, o);
  if (was && !st.posed) { rest(E); camBack(E); }
  return r;
}

// ---------- המעטפת המשותפת ----------
// d: { setup, point(M,s,st,E) → {x,y,z, stand, top, label, r} | null, verb, press, tick?, phase0?, save?, restore?, again?, extra? }
function make(name, d) {
  const clear = (M, s, st, E, end) => {
    const c = st.c && K.cur() === st.c ? st.c : null;
    stopSeq(st, E);
    if (st.posed || st.holding) { K.holdEnd(st, E, true); rest(E); camBack(E); }
    K.showBar(null);
    if (!c) return;
    K.setMark(c, null);
    if (d.stop) d.stop(M, s, st, E, c);
    for (const p of st.own) {
      if (!c.props.has(p) || c.hand === p) continue;
      if (end && p.scn && !p.temp) { p.leaveR = 60; if (!c.placed.includes(p)) c.placed.push(p); } else K.dropProp(c, p); // התפאורה (דלת, מגירות) נשארת עד שמתרחקים
    }
    st.own = [];
  };
  const build = (M, s, st, E) => {
    const c = run(E);
    st.c = c; st.own = []; st.seq = null; st.phase = d.phase0 || 'walk'; st.near = 0; st.prog = 0; st.holding = false; st.posed = false;
    // חפץ של הפעולה. scn — תפאורה (נשארת אחרי השלב), temp — נעלם בסוף השלב
    st.add = (kind, opts, at, f) => { const p = K.spawnProp(c, kind, opts || {}, at ? { ...at, h: num(at.h, 0) + Math.PI } : null); Object.assign(p, f || { scn: true }); st.own.push(p); return p; };
    d.setup(M, s, st, E, c);
  };
  const range = (st, r) => r + (st.near > 45 ? 9 : st.near > 25 ? 3 : 0) + (st.fixN > 2 ? 6 : 0);
  const close = (st, E, pt) => {
    const p = here(E);
    if (pt.room && Math.abs(p.y - pt.y) > 3 && st.near < 45) return false; // קומה אחרת
    const r = range(st, pt.r || 2.1);
    return Math.min(D(p, pt), pt.stand ? D(p, pt.stand) : 99) <= r;
  };
  const H = {
    kit: name,
    wantsInteract: () => true,
    enter(M, s, st, E) {
      st.fixN = 0;
      // הדרישה (gate) משתנה לפי המרחק: מרחוק — רכב, קרוב — ברגל
      Object.defineProperty(st, 'req', { configurable: true, enumerable: false, get() { if (st.seq || !st.c) return null; const pt = d.point(M, s, st, E); return pt ? K.trip(E, st, pt) : null; } });
      build(M, s, st, E);
      E.stepChanged(M);
    },
    tick(M, s, st, E, dt) {
      if (K.cur() !== st.c || run(E) !== st.c) { H.repair(M, s, st, E); return null; }
      if (st.seq) { const r = seqTick(M, s, st, E, dt); return r === 'done' ? 'done' : null; }
      // חפץ שנעלם (רכב שנמחק, ניקוי של מערכת אחרת) — בונים מחדש ומחזירים לאותו שלב
      if ((st.chk = (st.chk || 0) + 1) % 30 === 0 && st.own.some((p) => !p.temp && c0(st, p))) { H.repair(M, s, st, E, 'gone'); return null; }
      const pt = d.point(M, s, st, E);
      if (!pt) return d.tick ? d.tick(M, s, st, E, dt, false) || null : null;
      // הגענו וירדנו מהרכב: חנו על המקום עצמו? הוא זז למקום פנוי לידו (פעם אחת)
      if (!st.arrived && !st.trip && !here(E).vid) {
        st.arrived = true;
        const b = (q) => q && K.spotBlocked(E, null, q.x, q.z, pt.y);
        if (st.drove && !pt.room && name !== 'give' && !st.relocate && (b(pt) || b(pt.stand))) { const data = H.save(st); clear(M, s, st, E, false); build(M, s, st, E); H.restore(M, s, st, E, data); return null; }
      } else if (st.trip) st.drove = true;
      const near = close(st, E, pt);
      if (!near) {
        // מתקשים להגיע (מסתובבים קרוב ולא מצליחים): הטווח גדל, ואחרי 70 שנ' המקום נבנה מחדש ליד יוסף
        const p = here(E), mv = st.lp ? D(p, st.lp) : 0;
        st.lp = p;
        if (mv > 0.004 && D(p, pt) < 22) st.near += dt;
        if (st.near > 70) { st.fixN = Math.max(st.fixN, 1); H.repair(M, s, st, E, 'reach'); return null; }
      }
      if (near !== st.wasNear) { st.wasNear = near; M.dirty = true; }
      if (st.posed) K.setMark(st.c, null); else K.setMark(st.c, pt.x, pt.z, pt.top || 0.6, !!pt.ring, pt.y);
      return d.tick ? d.tick(M, s, st, E, dt, near) || null : null;
    },
    interact(M, s, st, E) {
      if (st.seq || !st.c || st.holding) return false;
      const pt = d.point(M, s, st, E);
      if (!pt || !close(st, E, pt)) return false;
      const r = d.press(M, s, st, E, pt);
      M.dirty = true;
      return r !== false;
    },
    target(M, s, st, E) {
      if (st.seq || !st.c) return null;
      const pt = d.point(M, s, st, E);
      if (!pt || close(st, E, pt)) return null;
      if (st.trip) return K.tripTarget(E, st, pt, pt.label);
      const q = pt.stand || pt;
      return { x: q.x, z: q.z, radius: 1.3, label: pt.label || '' };
    },
    objective(M, s, st, E) {
      if (st.seq) return cut(st.now || s.hint || s.objective || d.verb(M, s, st, E));
      const pt = st.c && d.point(M, s, st, E);
      if (!pt) return cut(s.hint || s.objective || '');
      if (st.trip) return cut(K.tripText(E, s, s.at ?? s.a, pt.label));
      if (!close(st, E, pt)) return cut(`${pt.go || 'לך אל'} ${pt.label}`);
      if (st.holding) return cut(`${pt.hold || d.verb(M, s, st, E)}… ${Math.round(clamp((st.prog || 0) / (st.holdSec || 1), 0, 1) * 100)}%`);
      return cut(`${KEY()} — ${pt.hold ? 'החזק: ' + pt.hold : d.verb(M, s, st, E)}`);
    },
    exit(M, s, st, E) { clear(M, s, st, E, true); st.c = null; },
    // ---- עמידות ----
    save(st) { return { v: 1, kit: name, phase: st.phase, ...(d.save ? d.save(st) : {}) }; },
    // קוראים אחרי enter. נתונים לא מתאימים — מתחילים את הפעולה מההתחלה (false)
    restore(M, s, st, E, data) {
      if (!isObj(data) || data.kit !== name) return false;
      try { if (d.restore) d.restore(M, s, st, E, data); } catch { return false; }
      E.stepChanged(M);
      return true;
    },
    // מחזיר למצב שאפשר להמשיך ממנו: אותו שלב פנימי, חפצים ודמויות חדשים. מהפעם השנייה — המקום עובר אל יוסף
    repair(M, s, st, E, why) {
      const data = H.save(st);
      st.fixN = (st.fixN || 0) + 1;
      if (st.c) clear(M, s, st, E, false);
      st.relocate = st.fixN >= 2;
      build(M, s, st, E);
      H.restore(M, s, st, E, data);
      if (why) E.emit('mission:repair', { id: M.id, step: s.id, type: name, why });
      return true;
    },
    // לבדיקות (missions.trigger): 'kit:save' → payload.out · 'kit:restore' (payload.data) · 'kit:repair'
    manual(M, s, st, E, cmd, q) {
      if (cmd === 'kit:save' && q) { q.out = H.save(st); return true; }
      if (cmd === 'kit:restore' && q) return H.restore(M, s, st, E, q.data);
      return cmd === 'kit:repair' ? H.repair(M, s, st, E, 'test') : false;
    },
    extra: (M, s, st, E) => (d.extra && st.c ? d.extra(M, s, st, E) : []),
    timeLeft: () => null,
  };
  return H;
}
const c0 = (st, p) => !st.c.props.has(p) || !p.group.parent;
const spot = (E, s, st, spec, o = {}) => spotOf(E, spec, { ...o, relocate: st.relocate });
// נקודת פעולה מול חפץ
const ptOf = (E, sp, p, o) => ({ x: sp.x, y: sp.y, z: sp.z, room: sp.room, stand: o.stand, top: (p ? p.height : 0.5) + 0.25, r: 2.1, ...o });
const isEl = (v) => ['table', 'shelf', 'ground', 'crate', 'floor'].includes(v);

// ---------- take: מתכופפים, מרימים ----------
// at, prop, spot ('table' | [ימינה,קדימה] | מקום), keep, lines
function restSpot(E, s, st) {
  // spot: משטח, הזזה, או מקום מדויק יותר מ-at
  let sp = Array.isArray(s.spot) ? shift(E, spot(E, s, st, s.at), num(s.spot[0], 0), num(s.spot[1], 0)) : spot(E, s, st, s.spot && !isEl(s.spot) ? s.spot : s.at);
  const on = isEl(s.spot) ? s.spot : (isObj(s.prop) && s.prop.table ? 'table' : null);
  let base = null, y = sp.y;
  if (on === 'table' || on === 'shelf') { base = st.add('table', { wood: true }, sp); y = sp.y + base.top; } else if (on === 'crate') { base = st.add('crate', {}, sp); y = sp.y + 0.59; }
  if (base && base.size[2] > 0.7) { const q = shift(E, sp, 0, 0.16); return { sp: { ...sp, x: q.x, z: q.z }, base, y, d: base.size[2] - 0.32 }; } // על שולחן — קרוב לקצה של יוסף
  return { sp, base, y, d: base ? base.size[2] : 0 };
}
// המצלמה על יוסף והחפץ יחד: באמצע ביניהם, גם כשהוא כפוף וגם כשהתרומם
const workCam = (E, st) => ({ x: (st.sp.x + st.stand.x) / 2, y: Math.max(here(E).y + 0.8, st.y + 0.1), z: (st.sp.z + st.stand.z) / 2 });
const take = make('take', {
  setup(M, s, st, E) {
    const P = st.P = propSpec(s.prop, { kind: 'parcel' }), r = restSpot(E, s, st);
    st.sp = r.sp; st.y = r.y;
    st.p = st.add(P.kind, { ...P, ...K.propOpts(P) }, { ...r.sp, y: r.y }, {});
    st.p.P = P;
    st.stand = standOf(E, r.sp, (r.d || st.p.size[2]) / 2 + 0.52);
  },
  point: (M, s, st, E) => ptOf(E, { ...st.sp, y: st.y }, st.p, { stand: st.stand, label: st.P.label || s.label || 'החפץ' }),
  verb: (M, s, st) => `הרם את ${st.P.label || s.label || 'החפץ'}`,
  press(M, s, st, E) {
    const p = st.p, low = st.y - here(E).y < 0.5, kind = K.carryPose(st.P, p);
    let a, b;
    st.now = `הרם את ${st.P.label || s.label || 'החפץ'}`;
    play(M, s, st, E, {
      face: st.sp, stand: st.stand, cam: workCam(E, st), shot: { dist: 3.1, up: 0.6 }, dur: 2.1, lines: s.lines, sayAt: 1.3,
      cues: [
        [0.25, 0.25, () => K.setPose(E, low ? 'lift' : 'reach', { prop: null })],
        [0.75, 0.75, () => { a = posOf(p); E.play('step'); }],
        [0.8, 0.8, () => K.setPose(E, kind)],
        [0.8, 1.3, (k) => { b = handAt(E, kind); glide(p, a, b, k, 0.05); }],
        [1.31, 1.31, () => { st.own = st.own.filter((q) => q !== p); toHand(E, p); E.play('pickup'); K.act(M, s, E, 'take', p); }],
      ],
      end: () => { settle(M, s, E, p); return 'done'; },
    });
  },
});

// ---------- put: מניחים במקום המסומן ----------
const put = make('put', {
  setup(M, s, st, E, c) {
    const P = st.P = propSpec(s.prop, { kind: 'parcel' });
    st.p = handProp(E, P);
    if (st.p.P && st.p.P.label && !P.label) P.label = st.p.P.label;
    const r = restSpot(E, s, st);
    st.sp = r.sp; st.y = r.y; st.base = r.base;
    const z = st.p.size || [0.5, 0.4, 0.4];
    st.mark = st.add('outline', { w: Math.max(0.5, z[0] + 0.24), d: Math.max(0.45, Math.min(1.2, z[2] + 0.24)) }, { ...r.sp, y: r.y }, { temp: true });
    st.stand = standOf(E, r.sp, (r.d || Math.min(1.2, z[2])) / 2 + 0.55);
    if (c.hand !== st.p) c.hand = st.p;
  },
  point: (M, s, st, E) => ptOf(E, { ...st.sp, y: st.y }, st.mark, { stand: st.stand, top: 0.7, go: 'סחוב אל', label: s.label || s.where || 'המקום המסומן' }),
  verb: (M, s, st) => `הנח את ${st.P.label || 'החפץ'}`,
  tick(M, s, st, E) { const c = st.c; if (c.hand !== st.p) { if (c.hand) st.p = c.hand; else { st.p = handProp(E, st.P); } } return null; },
  press(M, s, st, E) {
    const p = st.p, low = st.y - here(E).y < 0.5, kind = K.carryPose(p.P || st.P, p);
    let a;
    const b = { x: st.sp.x, y: st.y, z: st.sp.z, ry: -(st.sp.h + Math.PI) };
    st.now = `הנח את ${st.P.label || 'החפץ'}`;
    play(M, s, st, E, {
      face: st.sp, stand: st.stand, cam: workCam(E, st), shot: { dist: 3.1, up: 0.6 }, dur: 2.0, lines: s.lines, sayAt: 1.2,
      cues: [
        [0.45, 0.45, () => { a = handAt(E, kind); st.c.hand = null; K.setPose(E, low ? 'lift' : 'reach', { prop: null }); glide(p, a, b, 0); }],
        [0.45, 0.95, (k) => glide(p, a, b, k, 0.03)],
        [0.96, 0.96, () => { p.state = 'placed'; p.kit = false; if (!st.c.placed.includes(p)) st.c.placed.push(p); K.dropProp(st.c, st.mark); st.own = st.own.filter((q) => q !== st.mark); E.play('place'); K.act(M, s, E, 'place', p); }],
        [1.35, 1.35, () => K.setPose(E, null, { prop: null })],
      ],
      end: () => 'done',
    });
  },
});

// ---------- give: החפץ עובר מיד ליד ----------
// from, to, prop, lines · at, look ('worker'…) · דמות שלא מציירים (ריבי): החפץ מונח על שולחן, ולוקחים / מניחים שם
const give = make('give', {
  setup(M, s, st, E, c) {
    st.out = s.from ? s.from === 'yosef' : !!s.to && s.to !== 'yosef';
    st.who = st.out ? s.to : s.from;
    const P = st.P = propSpec(s.prop, { kind: 'parcel' }), N = K.npcOf(E), g0 = N && st.who && N.get(st.who);
    // הדמות כבר כאן (נשארה מהשיחה) — ניגשים אליה; אחרת היא מחכה ב-at, או ליד
    const near = g0 && (!s.at || D(g0, here(E)) < 25) && !st.relocate;
    const sp = near ? { x: g0.x, y: g0.y, z: g0.z, h: g0.heading, room: here(E).room } : spot(E, s, st, s.at, { gap: 3.2 });
    const g = near ? g0 : bring(E, st.who, sp, s.look);
    st.table = null;
    if (!g) {
      st.table = st.add('table', { wood: true }, sp);
      sp.y = num(sp.y, 0);
    }
    st.sp = sp;
    if (st.out) st.p = handProp(E, P);
    else if (g) { st.p = K.spawnProp(c, P.kind, { ...P, ...K.propOpts(P) }, npcHand(g)); st.p.P = P; st.own.push(st.p); c.held.set(st.p, st.who); } else { st.p = st.add(P.kind, { ...P, ...K.propOpts(P) }, { ...sp, y: sp.y + st.table.top }, {}); st.p.P = P; }
    st.stand = null;
  },
  point(M, s, st, E) {
    const nm = st.P.label || 'החפץ', N = K.npcOf(E), g = !st.table && N ? N.get(st.who) : null;
    if (st.table || !g) return ptOf(E, { ...st.sp, y: st.sp.y + (st.table ? 0.9 : 1) }, st.p, { stand: standOf(E, st.sp, 0.95), label: st.table ? nm : 'המקום' });
    return { x: g.x, y: g.y, z: g.z, top: 1.95, r: 2.3, stand: { x: g.x + fwdX(g.heading) * 1.0, z: g.z + fwdZ(g.heading) * 1.0 }, label: E.charName(st.who) !== st.who ? E.charName(st.who) : s.label || 'האיש' };
  },
  verb: (M, s, st, E) => giveText(M, s, st, E),
  tick(M, s, st, E) {
    // הדמות נעלמה — מביאים אותה שוב; לא הולך — שולחן
    const N = K.npcOf(E);
    if (!st.table && (!N || !N.get(st.who))) { if ((st.miss = (st.miss || 0) + 1) > 20) { st.miss = 0; if (!bring(E, st.who, st.sp, s.look)) KIT_HANDLERS.give.repair(M, s, st, E, 'npc'); } }
    if (!st.table && !st.out && !st.c.held.has(st.p)) st.c.held.set(st.p, st.who);
    if (st.out && st.c.hand !== st.p) st.p = handProp(E, st.P);
    return null;
  },
  press(M, s, st, E, pt) {
    const c = st.c, p = st.p, N = K.npcOf(E), g = !st.table && N ? N.get(st.who) : null, kind = K.carryPose(p.P || st.P, p), me = here(E);
    if (!st.table && !g) return false;
    st.now = giveText(M, s, st, E);
    let a;
    const on = st.table ? { x: st.sp.x, y: st.sp.y + st.table.top, z: st.sp.z, ry: -(st.sp.h + Math.PI) } : null;
    const theirs = () => on || npcHand(N.get(st.who) || g);
    // נקודת המפגש של הידיים
    const mid = () => { const t = theirs(), m = handAt(E, 'give'); return { x: (t.x + m.x) / 2, y: 1.12 + here(E).y, z: (t.z + m.z) / 2, ry: m.ry }; };
    if (g) N.lookAt(st.who, me.x, null, me.z);
    const tgt = pt, focus = { x: (tgt.x + pt.stand.x) / 2, y: (g ? g.y : st.sp.y) + 1.2, z: (tgt.z + pt.stand.z) / 2 };
    play(M, s, st, E, {
      face: { x: tgt.x, z: tgt.z }, stand: pt.stand, cam: focus, shot: { dist: 2.5, up: 0.4, fov: 44 }, dur: 2.7, lines: s.lines, sayAt: 0.3,
      cues: [
        [0.1, 0.1, () => { if (g) { N.talk(st.who, true); if (N.gesture) N.gesture(st.who, 'give', 1.6); } }],
        [0.7, 0.7, () => { a = st.out ? handAt(E, kind) : posOf(p); if (st.out) c.hand = null; c.held.delete(p); if (g && N.point) N.point(st.who, true); K.setPose(E, on ? 'reach' : 'give', { prop: null }); glide(p, a, a, 0, 0); }],
        [0.75, 1.25, (k) => glide(p, a, on || mid(), k, 0.04)],
        [1.4, 1.4, () => { a = posOf(p); if (!st.out) K.setPose(E, kind); E.play(on && st.out ? 'place' : 'pickup'); }],
        [1.4, 1.85, (k) => { if (st.out && on) return; glide(p, a, st.out ? theirs() : handAt(E, kind), k, 0.02); }],
        [1.86, 1.86, () => {
          st.own = st.own.filter((q) => q !== p);
          if (g && N.point) N.point(st.who, false);
          if (st.out) { p.kit = false; if (g) c.held.set(p, st.who); else c.placed.push(p); K.setPose(E, null, { prop: null }); } else toHand(E, p);
          K.act(M, s, E, st.out ? 'give' : 'receive', p);
        }],
        [2.4, 2.4, () => { if (g) N.talk(st.who, false); }],
      ],
      end: () => { if (!st.out) settle(M, s, E, p); return 'done'; },
    });
  },
  stop(M, s, st, E, c) { const N = K.npcOf(E); if (N && st.who && N.get(st.who)) { N.talk(st.who, false); if (N.point) N.point(st.who, false); } if (!st.out && c.held.has(st.p) && st.own.includes(st.p)) c.held.delete(st.p); },
});
const giveText = (M, s, st, E) => (st.out ? `תן את ${st.P.label || 'החפץ'}` : `קח את ${st.P.label || 'החפץ'}`) + (st.table || E.charName(st.who) === st.who ? '' : (st.out ? ' ל' : ' מ') + E.charName(st.who));

// ---------- cable: קצה הכבל נמשך אחרי היד ומתחבר ----------
// a, b, label, seconds (חיבור) · color, lines, boxes:false (כשהקופסאות כבר חלק מהמקום)
const cable = make('cable', {
  setup(M, s, st, E, c) {
    st.nm = s.label || 'הכבל';
    st.A = spot(E, s, st, s.a ?? s.at);
    let B = st.relocate ? shift(E, st.A, 4) : spotOf(E, s.b, {});
    if (D(st.A, B) < 1.2) B = shift(E, st.A, 5);
    // רחוק מדי לכבל אחד (מעל 70 מ') — נקודת החיבור מתקרבת לאורך הקו
    if (D(st.A, B) > 70) { const k = 40 / D(st.A, B); B = spotOf(E, { x: st.A.x + (B.x - st.A.x) * k, z: st.A.z + (B.z - st.A.z) * k, approx: true }); }
    st.B = B;
    st.jb = s.boxes !== false;
    st.ja = st.add('jbox', {}, st.A); st.jbx = st.add('jbox', {}, st.B);
    if (!st.jb) { st.ja.group.visible = false; st.jbx.group.visible = false; }
    st.plug = st.add('plug', { color: s.color }, null, { temp: true });
    st.w = createCable(s.cableColor || '#1f2327');
    c.props.add(st.w); c.root.add(st.w.group); st.w.scn = false; st.own.push(st.w);
    const room = st.A.room, gy = room ? (x, z) => { const t = D({ x, z }, st.A) / Math.max(0.1, D(st.A, st.B)); return st.A.y + (st.B.y - st.A.y) * clamp(t, 0, 1); } : (x, z) => groundY(E, x, z);
    st.sa = localPt(st.ja, st.ja.socket); st.sb = localPt(st.jbx, st.jbx.socket);
    st.fromA = { x: st.A.x + fwdX(st.A.h) * 0.12, y: st.A.y + 0.55, z: st.A.z + fwdZ(st.A.h) * 0.12 };
    // קצה חופשי תלוי ליד הקופסה; follow רץ בפריים — הכבל צמוד ליד בלי קפיצות
    st.end = { x: st.A.x + Math.cos(st.A.h) * 0.34 + fwdX(st.A.h) * 0.3, y: st.A.y + 0.62, z: st.A.z + Math.sin(st.A.h) * 0.34 + fwdZ(st.A.h) * 0.3, ry: -(st.A.h + Math.PI) };
    glide(st.plug, st.end, st.end, 1, 0);
    st.w.follow = () => { if (!st.plug.group.parent) return; const e = posOf(st.plug); st.w.set(st.fromA.x, st.fromA.y, st.fromA.z, e.x + Math.sin(e.ry) * 0.07, e.y, e.z + Math.cos(e.ry) * 0.07, gy); };
    c.kit.cables.add(st.w);
    st.w.follow();
    st.standA = standOf(E, st.A, 0.82); st.standB = standOf(E, st.B, 0.72);
    st.holdSec = num(s.seconds, 2.5);
    st.a1 = null; st.lit = false;
  },
  point(M, s, st, E) {
    if (st.phase === 'drag') return ptOf(E, st.B, st.jbx, { stand: st.standB, go: 'משוך את הכבל אל', label: s.where || 'נקודת החיבור', hold: 'חבר את ' + st.nm });
    return ptOf(E, st.A, st.ja, { stand: D(st.A, st.end) < 1 ? st.standA : st.end, x: st.end.x, z: st.end.z, y: st.end.y - 0.3, top: 0.7, label: 'קצה של ' + st.nm });
  },
  verb: (M, s, st) => (st.phase === 'drag' ? `חבר את ${st.nm}` : `קח את ${st.nm}`),
  press(M, s, st, E) {
    if (st.phase === 'drag') return K.holdStart(M, s, st, E);
    let a;
    st.now = `קח את ${st.nm}`;
    play(M, s, st, E, {
      face: st.end, stand: D(st.A, st.end) < 1 ? st.standA : undefined, cam: { x: st.end.x, y: st.end.y + 0.4, z: st.end.z }, shot: { dist: 2.8, up: 0.5 }, dur: 1.5, keep: true,
      cues: [
        [0.25, 0.25, () => { K.setPose(E, st.end.y - here(E).y < 0.4 ? 'lift' : 'reach', { prop: null }); a = posOf(st.plug); }],
        [0.7, 1.1, (k) => glide(st.plug, a, handAt(E, 'drag'), k, 0.02)],
        [0.7, 0.7, () => { E.play('pickup'); K.setPose(E, 'drag'); }],
        [1.11, 1.11, () => cable0(M, s, st, E)],
      ],
    });
  },
  tick(M, s, st, E, dt, near) {
    if (st.phase !== 'drag') return null;
    // מחזיקים: היד על התקע, הוא נכנס לשקע, הנורה נדלקת
    if (!st.posed && !st.holding && !(st.plug.group.parent && st.plug.group.parent.name === 'yosef-root')) cable0(M, s, st, E, true);
    // הלכו רחוק מדי: הכבל נמתח ונשמט, ומרימים אותו מהמקום שנפל
    const p = here(E), max = D(st.A, st.B) * 1.5 + 14;
    if (D(p, st.A) > max) { const y = groundY(E, p.x, p.z) + 0.06; st.end = { x: p.x, y, z: p.z, ry: -p.heading }; glide(st.plug, st.end, st.end, 1, 0); st.phase = 'walk'; rest(E); E.notify('הכבל נמתח ונשמט', { kind: 'warn' }); E.play('clank'); E.stepChanged(M); return null; }
    let done = hold(M, s, st, E, dt, near, {
      seconds: st.holdSec, label: 'מחבר את ' + st.nm, pose: 'plug', prop: st.plug, focus: { x: st.sb.x, y: st.sb.y + 0.1, z: st.sb.z }, stand: D(p, st.standB) < 4.5 ? st.standB : undefined, floor: here(E).room ? here(E).y : undefined, camDist: 2.2,
      onProgress: (k) => { if (k > 0.35) { if (!st.a1) { st.a1 = posOf(st.plug); K.setPose(E, 'plug', { prop: null }); E.play('click'); } glide(st.plug, st.a1, st.sb, clamp((k - 0.35) / 0.4, 0, 1), 0); } if (k > 0.8 && !st.lit) { st.lit = true; st.jbx.open(1); st.ja.open(1); E.play('clank'); } },
    });
    // עזבו את F אחרי שהנורה נדלקה, רגע לפני הסוף: הכבל כבר מחובר. קודם השלב חיכה להחזקה נוספת, כשעל המסך כתוב שהשלט דולק (m03)
    if (st.lit && !st.holding) done = true;
    if (!st.holding && !done && st.a1) { st.a1 = null; if (!st.lit) cable0(M, s, st, E, true); } // עזבו באמצע — הקצה חוזר ליד
    if (!done) return null;
    glide(st.plug, st.sb, st.sb, 1, 0);
    st.jbx.open(1); st.ja.open(1);
    st.c.kit.cables.delete(st.w); st.w.follow();
    for (const q of [st.plug, st.w]) { q.temp = false; q.scn = true; }
    E.play('ding');
    K.act(M, s, E, 'cable', st.w);
    if (s.lines) { play(M, s, st, E, { dur: 0.3, sayAt: 0, lines: s.lines, free: true, cues: [], end: () => 'done' }); return null; }
    return 'done';
  },
  save: (st) => (st.phase === 'walk' && D(st.A, st.end) > 1 ? { end: [st.end.x, st.end.y, st.end.z] } : {}),
  restore(M, s, st, E, q) { if (q.phase === 'drag') cable0(M, s, st, E, true); else if (q.end && !st.relocate) { st.end = { x: q.end[0], y: q.end[1], z: q.end[2], ry: 0 }; glide(st.plug, st.end, st.end, 1, 0); } },
  stop(M, s, st, E, c) { c.kit.cables.delete(st.w); if (st.plug.group.parent && st.plug.group.parent !== c.root) rest(E); },
});
// הקצה ביד: יוסף מושך את הכבל
function cable0(M, s, st, E, quiet) {
  st.phase = 'drag';
  const c = st.c;
  if (c.hand) { K.setPose(E, null, { prop: null }); c.root.add(c.hand.group); c.hand.group.position.set(st.A.x, st.A.y - 40, st.A.z); } // שתי ידיים: מה שהיה ביד — בצד, וחוזר אחר כך
  K.setPose(E, 'drag', { prop: st.plug.group });
  if (!quiet) K.act(M, s, E, 'grab', st.plug);
  E.stepChanged(M);
}

// ---------- fit: מרכיבים חלק ומהדקים ----------
// at, prop (החלק), into (סוג חפץ או שם), turns · seconds (להידוק כולו), lines
const fit = make('fit', {
  setup(M, s, st, E) {
    const P = st.P = propSpec(s.prop, { kind: 'gear', r: 0.2, label: 'החלק' });
    if (P.kind === 'gear' && !P.r) P.r = 0.2;
    const into = isObj(s.into) ? s.into : { label: typeof s.into === 'string' && !PROP_KINDS.includes(s.into) ? s.into : '', kind: PROP_KINDS.includes(s.into) ? s.into : 'mount' };
    st.nm = into.label || s.label || 'המתקן';
    st.sp = spot(E, s, st, s.at);
    st.m = st.add(into.kind || 'mount', into, st.sp);
    st.tool = null; st.tn = 0;
    st.turns = clamp(Math.round(num(s.turns, 3)), 1, 12);
    st.holdSec = num(s.seconds, clamp(st.turns * 0.9, 1.5, 9));
    st.p = handProp(E, P);
    // החלק במרכז השקע (הבסיס של החפץ הוא התחתית שלו — מורידים חצי גובה)
    const so = st.m.socket ? { x: st.m.socket.x, y: st.m.socket.y + 0.31 - (st.p.height || 0.3) / 2, z: st.m.socket.z } : st.m.focus ? { x: st.m.focus.x || 0, y: (st.m.focus.y || 0.5) - (st.p.height || 0.3) / 2, z: (st.m.focus.z || 0) + 0.08 } : { x: 0, y: st.m.height || 0.6, z: 0 };
    st.so = localPt(st.m, so);
    st.stand = standOf(E, st.sp, (st.m.size ? st.m.size[2] : 0.6) / 2 + 0.5);
  },
  point: (M, s, st, E) => ptOf(E, st.sp, st.m, { stand: st.stand, go: st.phase === 'walk' ? 'סחוב אל' : 'חזור אל', label: st.nm, hold: st.phase === 'tight' ? `הדק את ${st.P.label || 'החלק'}` : '' }),
  verb: (M, s, st) => `הרכב את ${st.P.label || 'החלק'}`,
  press(M, s, st, E) {
    if (st.phase === 'tight') return K.holdStart(M, s, st, E);
    const p = st.p, kind = K.carryPose(p.P || st.P, p);
    let a;
    st.now = `הרכב את ${st.P.label || 'החלק'}`;
    play(M, s, st, E, {
      face: st.sp, stand: st.stand, cam: { x: st.so.x, y: st.so.y + 0.15, z: st.so.z }, dur: 1.8,
      cues: [
        [0.5, 0.5, () => { a = handAt(E, kind); st.c.hand = null; K.setPose(E, 'plug', { prop: null }); glide(p, a, a, 0, 0); }],
        [0.5, 1.15, (k) => glide(p, a, st.so, k, 0.06)],
        [1.16, 1.16, () => { fit0(M, s, st, E); E.play('clank'); K.act(M, s, E, 'fit', p); }],
      ],
    });
  },
  tick(M, s, st, E, dt, near) {
    if (st.phase !== 'tight') { if (st.c.hand !== st.p) st.p = handProp(E, st.P); return null; }
    if (!st.tool) st.tool = st.add('wrench', {}, null, { temp: true });
    if (!st.holding) st.tool.group.visible = false;
    const done = hold(M, s, st, E, dt, near, {
      seconds: st.holdSec, label: `מהדק (${Math.min(st.turns, Math.floor(((st.prog || 0) / st.holdSec) * st.turns) + 1)}/${st.turns})`, pose: 'turn', prop: st.tool, focus: { x: st.so.x, y: st.so.y + 0.15, z: st.so.z }, stand: D(here(E), st.stand) < 4.5 ? st.stand : undefined, floor: here(E).room ? here(E).y : undefined, camDist: 2.2,
      onStart: () => { st.tool.group.visible = true; },
      onProgress: (k) => { const n = Math.floor(k * st.turns); if (n !== st.tn) { st.tn = n; if (n) E.play('click'); } if (st.m.open) st.m.open(k); if (st.p.spin) st.p.spin(k * st.turns * 0.7); },
    });
    if (st.tool.group.parent !== st.c.root && !st.posed) st.c.root.add(st.tool.group);
    if (!done) return null;
    K.dropProp(st.c, st.tool); st.own = st.own.filter((q) => q !== st.tool);
    E.play('ding');
    K.act(M, s, E, 'tighten', st.p);
    if (s.lines) { play(M, s, st, E, { dur: 0.3, sayAt: 0, lines: s.lines, free: true, cues: [], end: () => 'done' }); return null; }
    return 'done';
  },
  save: (st) => (st.phase === 'tight' ? { prog: Math.round((st.prog || 0) * 100) / 100 } : {}),
  restore(M, s, st, E, q) { if (q.phase !== 'tight') return; fit0(M, s, st, E); st.prog = clamp(num(q.prog, 0), 0, st.holdSec * 0.95); if (st.m.open) st.m.open(st.prog / st.holdSec); },
});
// החלק יושב במקום — עכשיו מהדקים
function fit0(M, s, st, E) {
  const c = st.c, p = st.p;
  if (c.hand === p) { c.hand = null; K.setPose(E, null, { prop: null }); }
  glide(p, st.so, st.so, 1, 0);
  p.state = 'placed'; p.kit = false; p.scn = false; p.leaveR = 60;
  if (!st.own.includes(p)) st.own.push(p);
  p.scn = true;
  st.phase = 'tight';
  E.stepChanged(M);
}

// ---------- open: תופסים, מושכים, ונפתח ----------
// at, what: door/hatch/chest/gate, reveal (סוג חפץ / {kind,label} / שם) · seconds, take (לקחת את מה שהתגלה), lines, color
const WHAT = { door: 'הדלת', hatch: 'הפתח', chest: 'התיבה', gate: 'השער' };
const open = make('open', {
  setup(M, s, st, E, c) {
    st.up = false; st.r = null;
    const w = st.w = WHAT[s.what] ? s.what : 'door';
    st.nm = s.label || WHAT[w];
    let sp = spot(E, s, st, s.at), depth;
    // דלת במקום של העיר: על הקיר של הבניין שמול המדרכה (כמו הדלת של המשלוחים)
    if (w === 'door' && sp.road && !st.relocate) { const q = wallSpot(E, sp, sp.road); if (q && D(q, sp) < 12 && !busyAt(c, q.x, q.z, 1.5)) { sp = { x: q.x + fwdX(q.h) * 0.3, z: q.z + fwdZ(q.h) * 0.3, h: q.h }; sp.y = groundY(E, sp.x + fwdX(q.h) * 0.6, sp.z + fwdZ(q.h) * 0.6); depth = 0.34; } }
    st.sp = sp;
    st.t = st.add(w === 'chest' ? 'trunk' : w, { color: s.color, depth }, sp);
    st.holdSec = num(s.seconds, w === 'gate' ? 2.4 : w === 'hatch' ? 2 : 1.6);
    st.stand = standOf(E, sp, st.t.reach + (w === 'door' ? 0.05 : 0.1));
    if (s.reveal) {
      const R = propSpec(s.reveal);
      st.r = st.add(R.kind, { ...R, ...K.propOpts(R) }, null, { scn: !s.take }); st.r.P = R; st.R = R;
      const q = localPt(st.t, st.t.inside);
      glide(st.r, q, q, 1, 0);
      st.r.group.visible = false;
    }
  },
  point: (M, s, st, E) => ptOf(E, st.sp, st.t, { stand: st.stand, label: st.nm, hold: 'פתח את ' + st.nm }),
  verb: (M, s, st) => 'פתח את ' + st.nm,
  press: (M, s, st, E) => K.holdStart(M, s, st, E),
  tick(M, s, st, E, dt, near) {
    const f = localPt(st.t, { x: 0, y: st.t.hand, z: 0 });
    const done = hold(M, s, st, E, dt, near, {
      seconds: st.holdSec, label: 'פותח את ' + st.nm, pose: st.t.low ? 'lift' : 'reach', prop: null, focus: f, stand: D(here(E), st.stand) < 4.5 ? st.stand : undefined, floor: here(E).room ? here(E).y : undefined, camDist: st.w === 'gate' ? 3.6 : 2.6,
      onStart: () => E.play(st.w === 'chest' ? 'click' : 'doorOpen'),
      onProgress: (k) => { const e = ease(clamp((k - 0.15) / 0.85, 0, 1)); st.t.open(e); if (st.r) st.r.group.visible = e > 0.12; if (st.t.low && k > 0.45 && !st.up) { st.up = true; K.setPose(E, 'reach'); } },
    });
    if (!done) return null;
    st.up = false;
    st.phase = 'open';
    K.act(M, s, E, 'open', st.t);
    E.play('clank');
    open0(M, s, st, E);
    return null;
  },
  save: (st) => ({ prog: Math.round((st.prog || 0) * 100) / 100 }),
  restore(M, s, st, E, q) { if (q.phase === 'open') { st.phase = 'open'; st.t.open(1); if (st.r) st.r.group.visible = true; open0(M, s, st, E); return; } st.prog = clamp(num(q.prog, 0), 0, st.holdSec * 0.9); st.t.open(ease(clamp((st.prog / st.holdSec - 0.15) / 0.85, 0, 1))); },
});
// נפתח: מראים מה בפנים (ולוקחים, אם צריך)
function open0(M, s, st, E) {
  const r = st.r, q = r ? posOf(r) : localPt(st.t, st.t.inside);
  let a;
  st.now = st.R && st.R.label ? 'הבט: ' + st.R.label : 'הבט פנימה';
  const kind = r ? K.carryPose(st.R, r) : '';
  play(M, s, st, E, {
    face: { x: st.sp.x, z: st.sp.z }, cam: { x: q.x, y: q.y + 0.15, z: q.z }, shot: { dist: st.w === 'gate' ? 4 : 2.1, up: st.t.low ? 1.0 : 0.4, fov: 44, front: st.sp.h, side: -1, tight: st.w === 'door' }, dur: s.take && r ? 2.6 : 1.8, lines: s.lines, sayAt: 0.5,
    cues: [
      [0.2, 0.2, () => K.setPose(E, 'look', { prop: null })],
      ...(s.take && r ? [
        [0.9, 0.9, () => { a = posOf(r); K.setPose(E, kind); }],
        [0.9, 1.5, (k) => glide(r, a, handAt(E, kind), k, 0.12)],
        [1.51, 1.51, () => { st.own = st.own.filter((x) => x !== r); toHand(E, r); E.play('pickup'); K.act(M, s, E, 'take', r); }],
      ] : []),
    ],
    end: () => { if (s.take && r) settle(M, s, E, r); return 'done'; },
  });
}

// ---------- search: מחפשים בכמה מקומות ----------
// spots: [מקום | סוג | {at, what, label}] (2–6) או מספר · found (חפץ), lines · right (רק אם חייבים מקום קבוע), missLines
const PLACES = { drawer: 'המגירות', crate: 'הארגז', bin: 'הפח', sacks: 'השקים', trunk: 'התיבה' };
// המקום הקרוב שעוד לא חיפשו בו (עם העדפה קטנה לקודם — הסמן לא מקפץ)
function nextSpot(st, E) {
  const p = here(E);
  let b = null, bd = 1e9;
  for (const q of st.L) { const d = D(p, q.sp) - (q === st.cur ? 0.4 : 0); if (!q.done && d < bd) { bd = d; b = q; } }
  st.cur = b;
  return b;
}
const search = make('search', {
  setup(M, s, st, E) {
    let L = Array.isArray(s.spots) ? s.spots.slice(0, 6) : new Array(clamp(Math.round(num(s.spots, 3)), 2, 6)).fill(null);
    while (L.length < 2) L.push(null);
    const base = spot(E, s, st, s.at ?? (isObj(L[0]) || typeof L[0] === 'string' ? undefined : null)), cyc = ['crate', 'drawer', 'bin', 'sacks'];
    if (st.relocate) L = L.map((q) => (isObj(q) ? { what: q.what, label: q.label } : PLACES[q] ? q : null));
    let auto = 0;
    const autoN = L.filter((q) => !(isObj(q) && (q.at || Number.isFinite(q.x))) && !(typeof q === 'string' && !PLACES[q])).length;
    st.L = L.map((q, i) => {
      const o = isObj(q) ? q : typeof q === 'string' ? (PLACES[q] ? { what: q } : { at: q }) : {};
      const what = PLACES[o.what] ? o.what : cyc[i % cyc.length];
      let sp;
      if (o.at || Number.isFinite(o.x)) sp = spotOf(E, o.at || o);
      else {
        const k = (auto++ - (autoN - 1) / 2) * 1.75; // בלי מקום משלהם: שורה סביב at
        sp = shift(E, base, k);
        if (!sp.room && K.spotBlocked(E, null, sp.x, sp.z, base.y)) for (const f of [1.2, -1.2, 2.4]) { const z = shift(E, base, k, f); if (!K.spotBlocked(E, null, z.x, z.z, base.y)) { sp = z; break; } }
      }
      const p = st.add(what, {}, sp);
      return { sp, p, label: o.label || PLACES[what], stand: standOf(E, sp, p.reach), done: false };
    });
    st.F = s.found ? propSpec(s.found) : null;
    // המקום הנכון: אקראי לפי ה-rng של המשחק (נשמר ב-save)
    st.right = Number.isInteger(s.right) ? clamp(s.right, 0, st.L.length - 1) : st.right0 ?? (st.right0 = Math.floor(E.rng().next() * st.L.length) % st.L.length);
  },
  point(M, s, st, E) { const q = nextSpot(st, E); return q && ptOf(E, q.sp, q.p, { stand: q.stand, label: q.label, r: 1.7 }); },
  verb: (M, s, st) => `חפש: ${st.cur ? st.cur.label : ''} (${st.L.filter((q) => q.done).length + 1}/${st.L.length})`,
  press(M, s, st, E) {
    const q = st.cur, hit = st.L.indexOf(q) === st.right || st.L.every((x) => x.done || x === q), low = q.p.hand < 0.55;
    st.now = `חפש: ${q.label}`;
    let r = null, a, kind = '';
    const f = localPt(q.p, { x: 0, y: q.p.hand, z: 0 });
    play(M, s, st, E, {
      face: q.sp, stand: q.stand, cam: f, shot: { dist: 2.0, up: 0.95, fov: 46 }, dur: hit ? 3.3 : 2.1, lines: hit ? s.lines : null, sayAt: 1.9,
      cues: [
        [0.3, 0.3, () => { K.setPose(E, low ? 'lift' : 'reach', { prop: null }); E.play(q.p.kind === 'sacks' ? 'step' : 'doorOpen'); }],
        [0.45, 1.0, (k) => q.p.react(ease(k))],
        [1.0, 1.0, () => K.setPose(E, low ? 'lift' : 'rummage')],
        [1.7, 1.7, () => {
          K.act(M, s, E, 'search', q.p);
          if (!hit || !st.F) return;
          r = st.add(st.F.kind, { ...st.F, ...K.propOpts(st.F) }, null, {}); r.P = st.F; kind = K.carryPose(st.F, r);
          a = localPt(q.p, q.p.inside); glide(r, a, a, 1, 0); K.setPose(E, kind); E.play('coin');
        }],
        [1.75, 2.4, (k) => { if (r) glide(r, a, handAt(E, kind), k, 0.22); }],
        [2.41, 2.41, () => { if (r) { st.own = st.own.filter((x) => x !== r); toHand(E, r); } if (hit) K.act(M, s, E, 'found', r); }],
      ],
      end: () => {
        q.done = true;
        if (hit) { if (r) settle(M, s, E, r); return 'done'; }
        const n = st.L.filter((x) => x.done).length, ml = Array.isArray(s.missLines) ? s.missLines[n - 1] : null;
        if (ml) E.say(M, { kind: 'scene', lines: Array.isArray(ml) ? ml : [ml] }); else E.notify('אין כאן כלום', { ms: 1500 });
        E.stepChanged(M);
        return null;
      },
    });
  },
  save: (st) => ({ right: st.right, done: st.L.map((q) => (q.done ? 1 : 0)) }),
  restore(M, s, st, E, q) { if (Number.isInteger(q.right) && q.right >= 0 && q.right < st.L.length) st.right = st.right0 = q.right; (q.done || []).forEach((v, i) => { if (v && st.L[i] && i !== st.right) { st.L[i].done = true; st.L[i].p.react(1); } }); },
});

// ---------- peek: נצמדים לפינה ומציצים ----------
// at, look (מקום / דמות / {x,z}), seconds, lines · show: [{char|car, at|d:[ימינה,קדימה], look, talk}] — מי שרואים שם
function cornerNear(E, sp, tgt) {
  const C = E.api('city'), list = (C && C.collidersNear && C.collidersNear(sp.x, sp.z, 14)) || [];
  let best = null, bs = 1e9;
  const tl = D(sp, tgt) || 1, tx = (tgt.x - sp.x) / tl, tz = (tgt.z - sp.z) / tl;
  for (const b of list) {
    if (b.type === 'rail' || !(b.top - sp.y > 1.7) || b.maxX - b.minX < 1 || b.maxZ - b.minZ < 1) continue;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = sx < 0 ? b.minX : b.maxX, cz = sz < 0 ? b.minZ : b.maxZ;
      // צמוד לקיר, חצי מטר לפני הפינה; מבט לאורך הקיר, מעבר לפינה
      for (const q of [{ x: cx + sx * 0.42, z: cz - sz * 0.35, dx: 0, dz: sz, wx: -sx, wz: 0 }, { x: cx - sx * 0.35, z: cz + sz * 0.42, dx: sx, dz: 0, wx: 0, wz: -sz }]) {
        const dot = q.dx * tx + q.dz * tz, sc = D(q, sp) + (1 - dot) * 5;
        if (dot < 0.1 || sc >= bs || D(q, sp) > 14 || K.spotBlocked(E, null, q.x + q.dx * 0.1 - q.wx * 0.2, q.z + q.dz * 0.1 - q.wz * 0.2, sp.y)) continue;
        const hit = C.raycast ? C.raycast({ x: q.x - q.wx * 0.1, y: sp.y + 1.3, z: q.z - q.wz * 0.1 }, { x: q.wx, y: 0, z: q.wz }, 1.2) : null;
        if (!hit) continue; // הקופסה גדולה מהבניין המצויר — אין שם קיר באמת
        bs = sc; best = { x: q.x, z: q.z, y: sp.y, h: headingOf(q.dx, q.dz) };
      }
    }
  }
  return best;
}
// מי שנמצא שם מגיע כשמתקרבים (לא מחכים שעה ברחוב)
function cast(M, s, st, E) {
  if (st.came || D(here(E), st.k) > 60) return;
  st.came = true;
  const n = st.show.length, h = headingOf(st.k.x - st.T.x, st.k.z - st.T.z), y = groundY(E, st.T.x, st.T.z);
  st.show.forEach((q, i) => {
    const sp = q.at ? spotOf(E, q.at) : { x: st.T.x + Math.cos(h) * (num(q.d && q.d[0], (i - (n - 1) / 2) * 1.3)) + fwdX(h) * num(q.d && q.d[1], 0), z: st.T.z + Math.sin(h) * num(q.d && q.d[0], (i - (n - 1) / 2) * 1.3) + fwdZ(h) * num(q.d && q.d[1], 0), y: st.sp.room ? st.T.y - 1.3 : y, h: wrap(h + (n > 1 ? (i % 2 ? -1 : 1) * 1.1 : 0.4)), room: st.sp.room };
    if (q.car) { E.spawnNpc(M, q.car, { x: sp.x, z: sp.z, heading: sp.h }, { driver: 'none' }); return; }
    if (bring(E, q.char || 'peek_' + i, sp, q.look) && q.talk !== false && n > 1) { const N = K.npcOf(E); N.talk(q.char || 'peek_' + i, i % 2 === 0); }
  });
}
const peek = make('peek', {
  setup(M, s, st, E) {
    st.came = false;
    st.sp = spot(E, s, st, s.at);
    // על מי / על מה מציצים
    const N = K.npcOf(E), L = s.look, isChar = typeof L === 'string' && ((N && N.lookOf && N.lookOf(L)) || (N && N.get(L)));
    let t = null;
    if (isObj(L) && Number.isFinite(L.x) && Number.isFinite(L.z)) t = { x: L.x, z: L.z, y: num(L.y, groundY(E, L.x, L.z) + 1.3) };
    else if (typeof L === 'string' && !isChar) { const q = E.place(L, 'foot'); if (q) t = { x: q.x, z: q.z, y: groundY(E, q.x, q.z) + 1.6, big: true }; } else if (isChar && N.get(L) && D(N.get(L), st.sp) < 120) { const g = N.get(L); t = { x: g.x, z: g.z, y: g.y + 1.3 }; }
    if (!t || (st.relocate && D(t, st.sp) > 200)) { const q = shift(E, st.sp, 12, 1); t = { x: q.x, z: q.z, y: q.y + 1.3 }; }
    st.show = (Array.isArray(s.show) ? s.show : []).slice(0, 4);
    if (isChar && !N.get(L)) st.show.unshift({ char: L, talk: true });
    st.T = t;
    st.k = st.sp.room ? null : cornerNear(E, st.sp, t);
    if (!st.k) {
      // אין פינה של בניין: ערימת ארגזים, ומציצים מהצד שלה
      const h = headingOf(t.x - st.sp.x, t.z - st.sp.z);
      st.k = { x: st.sp.x, y: st.sp.y, z: st.sp.z, h };
      if (s.cover !== false && !st.sp.room) st.add('cover', {}, { x: st.sp.x + fwdX(h) * 0.75 - Math.cos(h) * 0.75, y: st.sp.y, z: st.sp.z + fwdZ(h) * 0.75 - Math.sin(h) * 0.75, h: wrap(h + Math.PI) });
    }
    st.sec = num(s.seconds, 5);
  },
  point: (M, s, st, E) => ptOf(E, { ...st.k, room: st.sp.room }, null, { top: 1.95, label: s.label || 'הפינה', r: 1.6 }),
  verb: (M, s) => `הצץ${s.what ? ' אל ' + s.what : ' מהפינה'}`,
  tick(M, s, st, E) { cast(M, s, st, E); return null; },
  press(M, s, st, E) {
    cast(M, s, st, E);
    const k = st.k, T = st.T, P = K.player(E), d = D(k, T), ux = (T.x - k.x) / (d || 1), uz = (T.z - k.z) / (d || 1);
    st.now = 'הבט מה קורה שם';
    const eye = { x: k.x + ux * 0.9, y: k.y + 1.62, z: k.z + uz * 0.9 };
    const back = (r, u) => ({ x: T.x - ux * r, y: T.y + u, z: T.z - uz * r });
    // מראה 1: מאחורי הכתף של יוסף, הפינה והדבר מולו. מראה 2: מה שהוא רואה
    const C = E.api('city');
    let q = eye;
    if (!st.sp.room && C && C.raycast) {
      const free = (o) => { const L = Math.hypot(T.x - o.x, T.y - o.y, T.z - o.z) || 1; try { return !C.raycast(o, { x: (T.x - o.x) / L, y: (T.y - o.y) / L, z: (T.z - o.z) / L }, Math.max(0.1, L - 1.5)); } catch { return true; } };
      if (d > 45 || !free(eye)) q = [back(Math.min(d, T.big ? 22 : 9), 1.2), back(Math.min(d, T.big ? 26 : 8), T.big ? 9 : 3.5)].find(free) || back(T.big ? 24 : 6, T.big ? 14 : 5);
    }
    const dq = Math.hypot(q.x - T.x, q.y - T.y, q.z - T.z), fov = clamp((Math.atan2(T.big ? 9 : 1.7, dq) * 2 * 180) / Math.PI, 13, 58);
    const hx = -Math.cos(k.h), hz = -Math.sin(k.h);
    K.act(M, s, E, 'peek', null);
    play(M, s, st, E, {
      face: { x: k.x + fwdX(k.h) * 5, z: k.z + fwdZ(k.h) * 5 }, stand: k, dur: 1.9 + st.sec, lines: s.lines, sayAt: 1.9,
      cues: [
        [0.05, 0.05, () => { if (P.cameraCut) { const o = K.clearCam(E, { x: k.x, y: k.y + 1.4, z: k.z }, [{ x: k.x - fwdX(k.h) * 2.1 - hx * 1.1, y: k.y + 1.75, z: k.z - fwdZ(k.h) * 2.1 - hz * 1.1 }, { x: k.x - fwdX(k.h) * 2.1 + hx * 1.1, y: k.y + 1.75, z: k.z - fwdZ(k.h) * 2.1 + hz * 1.1 }, { x: k.x - fwdX(k.h) * 2.4, y: k.y + 2.1, z: k.z - fwdZ(k.h) * 2.4 }]); P.cameraCut({ ...o, lx: k.x + ux * 3, ly: k.y + 1.35, lz: k.z + uz * 3, duration: 90, then: 'back', fov: 52 }); } }],
        [0.35, 0.35, () => K.setPose(E, 'peek', { prop: null })],
        [1.8, 1.8, () => { if (P.cameraCut) P.cameraCut({ x: q.x, y: q.y, z: q.z, lx: T.x, ly: T.y - (T.big ? 0 : 0.25), lz: T.z, duration: 200, then: 'back', fov }); E.play('chirp'); }],
      ],
      end: () => { K.act(M, s, E, 'peeked', null); return 'done'; },
    });
  },
  stop(M, s, st, E) { const N = K.npcOf(E); if (N) st.show.forEach((q, i) => N.talk(q.char || 'peek_' + i, false)); },
});

// ---------- hide: מחסה, ומישהו עובר ----------
// at, r, from (דמות / סוג רכב), seconds · look, cover:false (המחסה כבר חלק מהמקום), lines (בסוף)
const hide = make('hide', {
  setup(M, s, st, E) {
    st.r = clamp(num(s.r, 1.8), 1.2, 12);
    st.sp = spot(E, s, st, s.at, { far: 4.2 });
    st.sec = Math.max(2, num(s.seconds, 10));
    if (s.cover !== false && !st.sp.room) st.cover = st.add('cover', {}, shift(E, st.sp, 0, 0.95));
    st.ring = st.add('ringmark', { r: st.r }, st.sp, { temp: true });
    st.h = 0;
    st.pass = null;
  },
  point: (M, s, st, E) => (st.phase === 'hide' ? null : ptOf(E, st.sp, null, { top: 1.6, label: s.label || 'המחסה', r: st.r })),
  verb: () => 'התחבא',
  press(M, s, st, E) {
    st.phase = 'hide';
    st.h = 0;
    st.ring.group.visible = false;
    K.faceTo(E, { x: st.sp.x + fwdX(st.sp.h) * 4, z: st.sp.z + fwdZ(st.sp.h) * 4 }, D(here(E), st.sp) < 4 ? st.sp : undefined);
    K.setPose(E, 'crouch', { prop: null });
    K.act(M, s, E, 'hide', st.cover || null);
    E.play('step');
    hide0(M, s, st, E);
    // מצלמה קצרה: יוסף מאחורי המחסה, ומי שמתקרב
    const a = st.pass ? { x: st.pass.x, z: st.pass.z } : { x: st.sp.x + fwdX(st.sp.h) * 6, z: st.sp.z + fwdZ(st.sp.h) * 6 }, L = D(a, st.sp) || 1, ux = (a.x - st.sp.x) / L, uz = (a.z - st.sp.z) / L, P = K.player(E);
    const o = K.clearCam(E, { x: st.sp.x, y: st.sp.y + 1.3, z: st.sp.z }, [[2.4, 0.9], [2.4, -0.9], [1.6, 0.2]].map(([b, v]) => ({ x: st.sp.x - ux * b - uz * v - fwdX(st.sp.h) * 0.8, y: st.sp.y + 1.9, z: st.sp.z - uz * b + ux * v - fwdZ(st.sp.h) * 0.8 })));
    if (P.cameraCut && !here(E).room) P.cameraCut({ ...o, lx: st.sp.x + ux * 2.2, ly: st.sp.y + 0.85, lz: st.sp.z + uz * 2.2, duration: Math.min(4, st.sec * 0.45), then: 'back', fov: 58 });
    E.stepChanged(M);
  },
  tick(M, s, st, E, dt) {
    if (st.phase !== 'hide') return null;
    const c = st.c, p = here(E);
    if (st.out > 0) st.out -= dt;
    // יצאו מהמחסה — רק ההסתתרות מתחילה מחדש
    if (D(p, st.sp) > st.r + 0.9 || p.vid) {
      st.phase = 'walk'; st.h = 0;
      st.ring.group.visible = true;
      hide1(st, E);
      K.showBar(null); camBack(E); rest(E);
      E.notify('יצאת מהמחסה מוקדם', { kind: 'warn' });
      E.stepChanged(M);
      return null;
    }
    st.h += dt;
    K.setMark(c, null);
    K.showBar({ label: 'מסתתר…', k: st.h / st.sec, hint: 'הישאר במחסה' });
    passTick(st, E, dt);
    if (st.h < st.sec) return null;
    K.showBar(null);
    K.act(M, s, E, 'hidden', null);
    rest(E);
    st.phase = 'end';
    if (s.lines) { play(M, s, st, E, { dur: 0.3, sayAt: 0, lines: s.lines, free: true, cues: [], end: () => 'done' }); return null; }
    return 'done';
  },
  stop(M, s, st, E) { hide1(st, E); rest(E); camBack(E); },
});
hide.objective = ((base) => (M, s, st, E) => (st.phase === 'hide' ? 'הישאר במחסה' : base(M, s, st, E)))(hide.objective);
hide.save = () => ({ v: 1, kit: 'hide', phase: 'walk' }); // ההסתתרות עצמה תמיד מהתחלה

// מי שעובר: דמות שהולכת על המדרכה מול המחסה, או רכב בכביש
function hide0(M, s, st, E) {
  const f = s.from, sp = st.sp, V = E.api('vehicles'), T = Math.max(2, st.sec - 0.6);
  const isCar = typeof f === 'string' && !NOT_DRAWN.has(f) && (!!ROLES[f] || (V.types() || []).includes(f));
  if (isCar && sp.road && !sp.room) {
    const r = sp.road, h = r.heading || 0, sgn = 1, A = [r.x - fwdX(h) * 46 * sgn, r.z - fwdZ(h) * 46 * sgn], B = [r.x + fwdX(h) * 90, r.z + fwdZ(h) * 90];
    let path = E.routePath([{ x: A[0], z: A[1] }, { x: r.x, z: r.z }, { x: B[0], z: B[1] }]);
    if (!path || path.length < 2) path = [A, [r.x, r.z], B];
    const q0 = path[0], q1 = path[1], c = st.c;
    let car = c.kit.cars.find((v) => v.step === s.id && V.get(v.vid));
    const pose = { x: q0[0], z: q0[1], heading: headingOf(q1[0] - q0[0], q1[1] - q0[1]) }, speed = clamp(100 / T, 5, 13);
    if (car) V.teleport(car.vid, pose); else { const vid = E.spawnNpc(M, f, pose, { driver: 'ai' }); if (vid) { car = { vid, step: s.id }; c.kit.cars.push(car); } }
    if (car) { car.drv = createDriver(path, { speed }); car.speed = speed; st.pass = { x: pose.x, z: pose.z, car: car.vid }; return; }
  }
  // הולך לאורך המדרכה, מעבר למחסה (בצד הכביש); מתחיל מהצד הפנוי
  const id = typeof f === 'string' && !isCar && !NOT_DRAWN.has(f) && f ? f : 'passer', L = sp.room ? 5 : clamp(T * 1.45, 9, 26), off = sp.room ? 2.2 : 2.5;
  let side = -1;
  const pos = (u) => ({ x: sp.x + Math.cos(sp.h) * u + fwdX(sp.h) * off, z: sp.z + Math.sin(sp.h) * u + fwdZ(sp.h) * off });
  if (!sp.room) { const bad = (k) => { let n = 0; for (let u = 1; u <= L / 2; u += 1.5) { const q = pos(k * u); if (K.spotBlocked(E, null, q.x, q.z, sp.y)) n++; } return n; }; if (bad(1) < bad(-1)) side = 1; }
  const a = pos(side * L / 2);
  const g = bring(E, id, { x: a.x, y: sp.room ? sp.y : groundY(E, a.x, a.z), z: a.z, h: wrap(sp.h + (side > 0 ? -1 : 1) * Math.PI / 2), room: sp.room }, s.look || 'worker');
  if (!g) return; // אין דמות — מחכים רק לזמן; תמיד אפשר לסיים
  const pass = st.pass = { id, x: a.x, z: a.z, t: 0, T, y: sp.room ? sp.y : undefined };
  const N = K.npcOf(E), dirH = wrap(sp.h + (side > 0 ? -1 : 1) * Math.PI / 2), v = L / T;
  if (D(g, a) > 1) N.spawn(id, { x: a.x, y: pass.y, z: a.z, heading: dirH });
  N.follow(id, () => {
    // עוצר באמצע, מסתכל סביב, וממשיך
    const k = clamp(pass.t / T, 0, 1), m = k < 0.45 ? k / 0.45 * 0.5 : k < 0.6 ? 0.5 : 0.5 + (k - 0.6) / 0.4 * 0.5, stopd = k >= 0.45 && k < 0.6;
    const q = pos(side * (L / 2 - L * m));
    pass.x = q.x; pass.z = q.z;
    return { x: q.x, y: pass.y, z: q.z, heading: stopd ? wrap(dirH + Math.sin((k - 0.45) / 0.15 * Math.PI) * 1.0) : dirH, state: stopd || k >= 1 ? 'stand' : 'walk', speed: v * 1.15 };
  });
}
function passTick(st, E, dt) { const p = st.pass; if (!p) return; if (p.id) p.t += dt; }
// סוף (או יציאה מוקדמת): מי שעבר ממשיך ללכת והולך לו
function hide1(st, E) {
  const p = st.pass, N = K.npcOf(E), c = st.c;
  st.pass = null;
  if (!p || !p.id || !N || !N.get(p.id)) return;
  const g = N.get(p.id);
  N.follow(p.id, null);
  N.walkTo(p.id, g.x + fwdX(g.heading) * 18, g.z + fwdZ(g.heading) * 18);
  if (c && c.kit && c.kit.guests.delete(p.id)) leave(E, p.id, 11);
}

export const KIT_HANDLERS = { give, take, put, cable, fit, open, search, peek, hide };
export const KIT_TYPES = Object.keys(KIT_HANDLERS);
// E.kit — לקובצי הפרקים (actions/ch*.js): אותם עזרים, בלי לשכפל
export const KIT = { handlers: KIT_HANDLERS, here, spotOf, standOf, bring, rest, shot, camBack, run, shared: K };
export { makeProp };
