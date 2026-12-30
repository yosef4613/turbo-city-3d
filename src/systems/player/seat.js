// הרכב מנקודת המבט של הנהג: מושב, עיניים, הדלת והידית — במרחב המקומי של הרכב (X ימינה, Y למעלה, ‎-Z קדימה).
// אם vehicles מספק seat(vid) / setDoor(vid, side, 0..1) — משתמשים בהם (בקשת שינוי חוזה); אחרת — חישוב מהמידות (spec).
// כאן גם הכוריאוגרפיה של כניסה ויציאה: לכל זמן t — מיקום השורש (מקומי לרכב), כיוון, ומשקלי התנוחה.
import { DRIVE_RIGS } from './drive_rigs.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

const CAB_FORWARD = new Set(['van', 'bus', 'truck', 'firetruck', 'ambulance', 'tow']);

export function seatGeometry(V, vid) {
  const v = V.get(vid);
  if (!v) return null;
  const spec = V.spec(v.type) || { len: 4.6, w: 1.85, h: 1.45, kind: 'car' };
  const ext = typeof V.seat === 'function' ? V.seat(vid, 'driver') : null;
  const big = CAB_FORWARD.has(v.type) || spec.kind === 'bus' || spec.kind === 'truck';
  const floor = big ? clamp(spec.h * 0.22, 0.3, 0.9) : clamp(spec.h * 0.1, 0.1, 0.22);
  const seat = {
    x: -spec.w * 0.22,
    y: floor, // רצפת הרכב מתחת לנהג — השורש של הדמות בישיבה
    z: big ? -spec.len / 2 + Math.min(1.25, spec.len * 0.25) : spec.len * 0.02,
  };
  if (ext && Number.isFinite(ext.x)) { seat.x = ext.x; seat.y = ext.y; seat.z = ext.z; }
  const eye = { x: seat.x, y: Math.min(seat.y + 0.4 + 0.72, spec.h - 0.1), z: seat.z + 0.1 };
  if (ext && ext.eye) Object.assign(eye, ext.eye);
  // העין של מצלמת הנהג (מעט אחורה — ההגה והשעונים בתמונה)
  const ce = typeof V.cabinEye === 'function' ? V.cabinEye(vid) : null;
  if (ce) Object.assign(eye, ce);
  const halfW = spec.w / 2;
  // טרקטור: עולים מהמדרגה שלפני הגלגל האחורי, אוחזים בעמוד הגג (בלי דלת), ורק אחרי העלייה זזים אחורה אל המושב
  if (spec.form === 'tractor') {
    return { spec, big, seat, eye, climb: true, door: { x: -(halfW + 0.46), z: seat.z - 0.82 }, hinge: { x: -0.52, z: seat.z - 0.96 }, handle: { x: -0.56, y: 1.62, z: seat.z - 0.96 }, doorLen: 0, doorMax: 0, halfW, len: spec.len, h: spec.h, w: spec.w };
  }
  // הדלת האמיתית של הדגם (vehicles.doorAt): הציר, הקצה והידית. עומדים מאחורי הקצה — שם היא לא עוברת כשהיא נפתחת
  const D = typeof V.doorAt === 'function' ? V.doorAt(vid, 'left') : null;
  if (D) return { spec, big, seat, eye, real: true, door: { x: -(halfW + 0.42), z: D.z1 + 0.16 }, hinge: { x: -D.x, z: D.z }, handle: { x: -D.hx, y: D.hy, z: D.hz }, doorLen: D.z1 - D.z, doorMax: D.max, halfW, len: spec.len, h: spec.h, w: spec.w };
  return {
    spec, big,
    seat, eye,
    door: { x: -(halfW + 0.48), z: seat.z + 0.12 }, // נקודת העמידה ליד הדלת
    hinge: { x: -halfW, z: seat.z - 0.62 },
    handle: { x: -halfW - 0.03, y: clamp(spec.h * 0.55 + 0.12, 0.85, 1.25), z: seat.z + 0.42 },
    doorLen: 1.04,
    doorMax: 1.1, // רדיאנים
    halfW, len: spec.len, h: spec.h, w: spec.w,
  };
}

// תנוחת הנהיגה לפי הדגם (drive_rigs.js): גובה הירך, הטיית המשענת, וההגה / הכידון האמיתיים — ל-sitPose. null — ברירת המחדל
// אופנועי הים של חנות הסירות (r5-boats): כידון ושקעי רגליים, מהטבלאות של mesh_boats5_jet.js, יחסית לשורש (b.seatAt ב-specs.js). כמו bar ב-drive_rigs.js
const JET_RIGS = { boat_j110: { bar: [0.29, 0.71, -0.42, 0.35, -0.12, -0.16, 0.36] }, boat_j180: { bar: [0.31, 0.7, -0.46, 0.37, -0.07, -0.12, 0.42] } };
const TILLER_RIGS = { boat_r380: [-0.285, 0.625, 0.17] }; // סירת גומי: ידית המנוע (mesh_boats6.js), יחסית לשורש
const rigs = new Map();
export function driveRig(type, resolve) {
  if (rigs.has(type)) return rigs.get(type);
  const d = DRIVE_RIGS[type] || JET_RIGS[type] || (resolve && DRIVE_RIGS[resolve(type)]) || null;
  let r = null;
  if (d && d.car) {
    const c = d.car;
    r = { hipY: c[0] + 0.02, hipZ: clamp(c[1], -0.2, 0.12), rec: c[2], wx: c[3], wy: c[4], wz: c[5], R: c[6], tilt: c[7], bar: null };
  } else if (d && d.bar) {
    const c = d.bar;
    r = { hipY: 0.45, hipZ: 0, rec: 0, wx: 0, wy: 0, wz: 0, R: 0, tilt: 0, bar: { hw: c[0], y: c[1], z: c[2], footX: c[3], footY: c[4] + 0.085, footZ: c[5], lean: c[6] } };
  }
  if (!r && TILLER_RIGS[type]) r = { hipY: 0.45, hipZ: 0, rec: 0, wx: 0, wy: 0, wz: 0, R: 0, tilt: 0, bar: null, tiller: TILLER_RIGS[type] };
  rigs.set(type, r);
  return r;
}

export function setDoor(V, vid, amount) {
  if (typeof V.setDoor === 'function') V.setDoor(vid, 'left', clamp(amount, 0, 1));
}

// נקודה מקומית של ידית הדלת כשהדלת פתוחה בזווית a (0..1)
export function handleAt(g, a) {
  const ang = a * g.doorMax;
  const dz = g.handle.z - g.hinge.z, dx = g.handle.x - g.hinge.x;
  // סיבוב סביב הציר האנכי של הציר (הדלת נפתחת החוצה, ‎-X)
  const s = Math.sin(ang), c = Math.cos(ang);
  return { x: g.hinge.x + dx * c - dz * s, y: g.handle.y, z: g.hinge.z + dx * s + dz * c };
}

// כוריאוגרפיה. heading מקומי: 0 = קדימה (כמו הרכב), π/2 = פונה אל הרכב (‎+X), ‎-π/2 = החוצה.
export const ENTER = { reach: 0.3, open: 0.86, sit: 1.55, close: 2.12, unlock: 1.55 };
export const HURRY = 1.9; // פי כמה מהר כשיש כוכבים או שעון
export const EXIT = { open: 0.38, out: 0.98, done: 1.55, unlock: 0.13 };
export const exitDoor = (t, away = false) => smooth(0.02, EXIT.open, t) * (1 - (away ? smooth(0.5, 0.86, t) : smooth(EXIT.out + 0.12, EXIT.done - 0.04, t))); // away — יוסף כבר הלך: נטרקת מאחוריו

// כניסה: t מאז שהדמות הגיעה לדלת
export function enterFrame(g, t) {
  const fr = { door: 0, rootX: g.door.x, rootY: 0, rootZ: g.door.z, head: Math.PI / 2, sit: 0, duck: 0, ikR: 0, ikL: 0, handR: null, handL: null, ground: 1 };
  // פתיחת הדלת ביד ימין
  const open = smooth(ENTER.reach, ENTER.open, t);
  fr.door = open * (1 - smooth(ENTER.sit + 0.08, ENTER.close - 0.04, t));
  fr.ikR = smooth(0.02, ENTER.reach, t) * (1 - smooth(ENTER.open + 0.05, ENTER.open + 0.3, t));
  fr.handR = handleAt(g, open);
  if (g.real) fr.ikR = smooth(0.02, ENTER.reach, t) * (1 - smooth(ENTER.reach + 0.24, ENTER.open - 0.06, t)); // הידית מתרחקת עם הדלת — משחררים באמצע
  fr.rootX = g.door.x - 0.12 * open * (1 - smooth(ENTER.open, ENTER.sit, t));
  // ישיבה: מסתובבים, מתכופפים ונכנסים
  const s = smooth(ENTER.open + 0.05, ENTER.sit, t);
  const sIn = smooth(ENTER.open - 0.02, ENTER.sit, t);
  fr.sit = s;
  fr.duck = Math.sin(Math.PI * clamp((t - ENTER.open + 0.05) / (ENTER.sit - ENTER.open + 0.05), 0, 1)) * 0.9;
  fr.head = lerp(Math.PI / 2, 0, smooth(ENTER.open - 0.05, ENTER.sit - 0.25, t));
  fr.rootX = lerp(fr.rootX, g.seat.x, sIn);
  fr.rootZ = lerp(g.door.z, g.seat.z, sIn);
  fr.ground = 1 - sIn;
  fr.rootY = g.seat.y * sIn;
  if (g.climb) { fr.duck *= 0.35; fr.rootY = g.seat.y * smooth(0, 0.62, sIn); fr.rootZ = lerp(g.door.z, g.seat.z, smooth(0.4, 1, sIn)); }
  // סגירת הדלת ביד שמאל
  const reachL = smooth(ENTER.sit - 0.05, ENTER.sit + 0.12, t) * (1 - smooth(ENTER.close - 0.2, ENTER.close, t));
  fr.ikL = reachL;
  const closeA = 1 - smooth(ENTER.sit + 0.08, ENTER.close - 0.05, t);
  const hl = handleAt(g, g.real ? fr.door : closeA * 0.75);
  if (g.real) fr.ikL *= 1 - smooth(0.45, 0.8, fr.door) * 0.6; // רחוק מדי ליד — היא מגיעה כשהדלת חוזרת
  fr.handL = { x: hl.x + 0.06, y: g.seat.y + 0.78, z: hl.z - 0.35 };
  return fr;
}

// יציאה: t מאז הלחיצה
export function exitFrame(g, t) {
  const fr = { door: 0, rootX: g.seat.x, rootY: g.seat.y, rootZ: g.seat.z, head: 0, sit: 1, duck: 0, ikR: 0, ikL: 0, handR: null, handL: null, ground: 0 };
  const open = smooth(0.0, EXIT.open, t);
  fr.door = exitDoor(t);
  // יד שמאל דוחפת את הדלת
  fr.ikL = smooth(0.0, 0.1, t) * (1 - smooth(EXIT.open, EXIT.open + 0.2, t));
  const h = handleAt(g, open * 0.9);
  if (g.real) fr.ikL *= 1 - smooth(0.5, 0.85, open);
  fr.handL = { x: h.x + 0.05, y: g.seat.y + 0.8, z: h.z - 0.3 };
  const out = smooth(0.24, EXIT.out, t);
  fr.sit = 1 - smooth(0.26, EXIT.out, t);
  fr.duck = Math.sin(Math.PI * clamp((t - 0.22) / (EXIT.out - 0.22), 0, 1)) * 0.85;
  fr.head = lerp(0, -Math.PI / 2, smooth(0.18, EXIT.out - 0.1, t));
  fr.rootX = lerp(g.seat.x, g.door.x, out);
  fr.rootZ = lerp(g.seat.z, g.door.z, out);
  fr.rootY = g.seat.y * (1 - out);
  if (g.climb) { fr.duck *= 0.35; fr.rootY = g.seat.y * (1 - smooth(0.4, 1, out)); fr.rootZ = lerp(g.seat.z, g.door.z, smooth(0, 0.6, out)); }
  fr.ground = out;
  // סוגרים את הדלת ביד ימין (תנועה לאחור)
  fr.ikR = smooth(EXIT.out + (g.real ? 0.2 : -0.05), EXIT.out + (g.real ? 0.36 : 0.1), t) * (1 - smooth(EXIT.done - 0.12, EXIT.done, t));
  fr.handR = handleAt(g, fr.door);
  return fr;
}
