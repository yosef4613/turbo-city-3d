// רגעים של הסיפור בתוך מבנה מערכת החדרים (city/rooms) — כלים משותפים: ch1_studio.js (האולפן של מרדכי), ch2_hospital.js (בית החולים).
// נכנסים בהליכה דרך הדלת. הפנים לא נטענו (M.noRooms), או בדיקה מהירה (?test=missions) — gate מחזיר 'off', והשלב קורה מבחוץ.
// הנקודות במטרים בתוך המבנה (docs/v2/rooms_kit.md): x ימינה, z שלילי פנימה, yaw 0 = פנימה. בזמן שיוסף בפנים E.pos() נשאר ליד הדלת.
import * as THREE from 'three';
import { player, D, cine, wrap, smooth } from './ch1_kit.js';

const PI = Math.PI, ENTER_MAX = 10, IDLE_MAX = 12; // שניות: כניסה שלא נגמרת — ממשיכים מבחוץ · עומדים מול הדלת ולא נכנסים — מכניסים
const FAST = typeof location !== 'undefined' && /[?&]test=missions\b/.test(location.search); // צעדים בלי זמן אמת — אי אפשר לטעון פנים

// ---------- הדלת ----------
export function roomsOf(E, id) {
  if (FAST) return null;
  try { const C = E.api('city'), RM = C.rooms ? C.rooms() : null; return RM && RM.door && RM.places().some((p) => p.id === id) ? RM : null; } catch { return null; }
}
/** R של הביקור הנוכחי במבנה, או null */
export const inside = (E, id) => { const RM = roomsOf(E, id); return RM && RM.building() === id ? RM.R() : null; };
export const doorAt = (E, id, door) => { const RM = roomsOf(E, id); return RM ? RM.door(id, door) : null; };
/** איפה אנחנו ביחס לדלת. 'off' — אין פנים (ממשיכים מבחוץ) · 'out' — עוד בחוץ · 'in' — בפנים. מחזיק את עצמו ב-st.gate */
export function gate(M, st, E, id, door, dt) {
  const RM = roomsOf(E, id), g = st.gate || (st.gate = { was: 'out', ent: 0, idle: 0, off: !!M.noRooms });
  if (!RM) { g.off = true; return 'off'; }
  const s = RM.state();
  if (s === 'in') { g.was = s; g.ent = g.idle = 0; g.off = M.noRooms = false; return RM.building() === id ? 'in' : 'out'; }
  if (g.off) return 'off';
  if (s === 'entering') { g.was = s; if ((g.ent += dt) > ENTER_MAX) { g.off = M.noRooms = true; M.dirty = true; } return 'out'; }
  if (g.was === 'entering') { g.off = M.noRooms = true; M.dirty = true; return 'off'; } // הכניסה נכשלה — גם השלבים הבאים של המשימה מבחוץ
  g.was = s;
  const p = E.pos(), d = RM.door(id, door);
  g.idle = p.mode === 'foot' && D(p, d) < 2.6 && !wanted(E) ? g.idle + dt : 0;
  if (g.idle > IDLE_MAX) { g.idle = 0; RM.enter(id, { door }); }
  return 'out';
}
export const wanted = (E) => { try { return (E.api('police').wanted() || 0) > 0; } catch { return false; } };
export const doorTarget = (E, id, door, label) => { const d = doorAt(E, id, door); return d ? { x: d.x, z: d.z, radius: 1.5, label } : null; };

// ---------- בתוך המבנה ----------
// מצלמת סצנה: from/look — [x, y, z] בחדר (y מהרצפה של הקומה). מצלמת הפנים מכבדת את player.cameraCut (shared/interior_cam.js)
export function cut(E, R, from, look, fov = 46) {
  const a = R.world3(...from, R.st.si), b = R.world3(...look, R.st.si);
  player(E).cameraCut({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov, duration: 999, then: 'hold' });
}
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// shot — { a, b, la, lb, sec, fov }: תזוזה איטית מ-a ל-b (המבט מ-la ל-lb). t — שניות מתחילת השוט
export function dolly(E, R, s, t) { const k = smooth(t / (s.sec || 6)); cut(E, R, mix(s.a, s.b || s.a, k), mix(s.la, s.lb || s.la, k), s.fov); }
// רץ בכל צעד של המבנה, לפני שהדמויות והמצלמה מתעדכנות. R — של הביקור הזה; R.B נשאר בזיכרון בין הביקורים, ולכן נעטף פעם אחת
export function onStep(R, fn) {
  const B = R.B, prev = B.step;
  if (!B.storyStep) { B.storyStep = true; B.step = (r, dt) => { if (prev) prev.call(B, r, dt); if (r.story) for (const f of r.story) f(dt); }; }
  (R.story = R.story || []).push(fn);
}
// יוסף עומד / יושב במקום קבוע בזמן סצנה (גם כשמזיזים את העכבר)
function pinTick(R) { const p = R.pin; if (!p) return; R.st.yaw += wrap(p.yaw - R.st.yaw) * 0.12; R.st.pitch = -0.05; if (!R.st.seated) { R.st.x += (p.x - R.st.x) * 0.08; R.st.z += (p.z - R.st.z) * 0.08; } }
export function hold(E, R, pin) { R.locked = true; R.pin = pin || null; if (!R.pinOn) { R.pinOn = true; onStep(R, () => pinTick(R)); } cine(true); }
export function letGo(E, R) { if (R) { R.locked = false; R.pin = null; if (R.st.seated) R.stand(); } cine(false); player(E).cameraCut(null); }
export const go = (R, P, at, speed, done) => { if (P) { P.hold = true; R.people.go(P, at, done || null, speed); } };
export const far = (R, x, z) => Math.hypot(R.st.x - x, R.st.z - z);
// שוכב במיטה: רק הפה זז, ויד אחת על הלב בתחילת המשפט (תנועות הידיים של הדיבור נראות בשכיבה כמו ידיים באוויר)
function lieTalk(R, P, on) {
  if (!P.lips && P.b.setMouth) { P.lips = P.b.setMouth; P.b.setMouth = (v) => P.lips(P.says ? 0.3 + 0.3 * Math.sin(R.t() * 11) * Math.sin(R.t() * 3.7) : v); }
  P.says = on; if (on) P.anim.gesture('thanks', 2.2);
}
// מי שמדבר עכשיו — הידיים והפה שלו זזים, והוא פונה אל יוסף
export function talkSync(E, R, w, map) {
  const c = E.speaking(), who = c ? c.char : null;
  if (who === w.spk) return;
  w.spk = who;
  for (const [ch, P] of Object.entries(map)) if (P && P.lie) lieTalk(R, P, ch === who); else if (P) R.people.talk(P, ch === who, ch === who ? { x: R.st.x, z: R.st.z } : null);
}
// טבעת על הרצפה: לאן הולכים (חומר פשוט של three, בלי שיידר משלנו)
export function ring(R, x, z, si = 0, on = true) {
  if (!on) { if (R.ringMe) R.ringMe.visible = false; return; }
  if (!R.ringMe) {
    const m = new THREE.MeshBasicMaterial({ color: 0xffb52e, transparent: true, opacity: 0.85, depthWrite: false }); m.fog = false;
    const me = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.62, 30).rotateX(-PI / 2), m); me.renderOrder = 1; me.name = 'story-ring'; me.userData.shadow = false; me.userData.tcShadowSet = true;
    R.ringMe = me;
    onStep(R, () => { const k = 1 + 0.09 * Math.sin(R.t() * 4); me.scale.set(k, 1, k); });
  }
  if (R.ringSi !== si) { R.remove(R.ringMe); R.ringSi = si; R.add(R.ringMe, { x, y: 0.03, z, storey: si }); }
  R.ringMe.visible = true; R.ringMe.position.set(x, 0.03, z);
}
// מישהו מוביל: הולך מנקודה לנקודה, ומחכה כשיוסף נשאר מאחור
export function lead(R, L, dt) {
  const P = L.P;
  if (!P || P.path || L.i >= L.way.length) return;
  if (L.i >= 0) { const d = far(R, P.x, P.z), q = L.way[L.i]; if (d > 5 && Math.hypot(R.st.x - L.end[0], R.st.z - L.end[1]) > Math.hypot(P.x - L.end[0], P.z - L.end[1])) { P.faceT = { x: R.st.x, z: R.st.z }; return; } void q; }
  L.i++; P.faceT = null;
  if (L.i < L.way.length) go(R, P, L.way[L.i], L.speed || 2.1);
}

// שמירה שנטענת בזמן שיוסף בתוך מבנה: סוגרים את הפנים, ויוסף נשאר במקום שנשמר
export const WORLD = {
  init(ctx) {
    ctx.on('core:loaded', () => {
      try { const RM = ctx.api('city').rooms(); if (!RM || !RM.inside()) return; const P = ctx.api('player'), p = { ...P.position() }; cine(false); P.cameraCut(null); RM.exit(); P.teleport(p.x, p.z, p.heading || 0); } catch { /* */ }
    });
  },
};
