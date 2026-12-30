// התרגיל של תחנת הכיבוי: יורדים בעמוד מול שעון, או רצים במדרגות מול שעון. השחקן מזניק (F), ועוצר את השעון (F).
import { registerFilm } from './act_room.js';
import { cut, onStep } from '../actions/ch1_rooms.js';
import { POLE, polePose, landPose } from '../../city/rooms/fire_show.js';
import { createSolver, newPose } from '../../player/animator.js';
import { clockShow, overlayDrop } from './act_zone_film.js';

const pressed = (E) => !!(E.actionDown && E.actionDown());
// תנוחה מלאה (אחיזה בעמוד) על שלד של דמות בחדר: אחרי האנימציה הרגילה, רגע לפני הציור
function pup(P) { const h = P.holder, orig = h.updateMatrixWorld, sol = createSolver(P.b), pose = newPose(); const o = { fn: null, off() { h.updateMatrixWorld = orig; } }; h.updateMatrixWorld = function (f) { if (o.fn) { o.fn(pose); sol.solve(pose); } return orig.call(this, f); }; return o; }
const TOP = POLE.top - 0.35;
// גלישה של דמות אחת: tick(t) — שניות מההתחלה; מחזיר true כשנחת והתיישר
function slide(R, P) {
  const p = pup(P); let land = -1, t0 = 0; R.people.hide(P, false); P.path = null; R.people.place(P, { x: POLE.x, z: POLE.z - 0.3, y: TOP, yaw: Math.PI, storey: 0 }); R.sfx('whoosh', { volume: 0.5 });
  return (dt) => { t0 += dt; if (land < 0) { const y = TOP - Math.max(0, t0 - 0.35) * 3.3; P.y = Math.max(0, y); p.fn = (q) => polePose(q, 1, t0); if (y <= 0) { land = 0; R.sfx('land', { volume: 0.7 }); } return false; } land += dt; p.fn = (q) => landPose(q, Math.max(0, 1 - land / 0.45)); if (land > 0.45) { p.off(); P.y = 0; return true; } return false; };
}
function race({ E, R, people, live, done }, o) {
  const n = people.get('ss_znahman'), z = people.get('ss_ztzvi'); if (!n || (o.pole && !z)) { done(); return; }
  let t = 0, over = false, ready = -1, held = true, shot = -1; const S = { n, z, R, E, t: 0 }; for (const P of [n, z]) if (P) P.hold = true;
  R.sfx('ding', { volume: 0.8 }); o.start(S);
  const end = (v) => { over = true; clockShow(v, o.record); R.sfx('ding', { volume: 0.9 }); let w = 0; onStep(R, (dt) => { if (w < 0) return; w += dt; if (w > 1.7 || !live()) { w = -1; overlayDrop(); done(); } }); };
  onStep(R, (dt) => {
    if (over) return; if (!live()) { over = true; overlayDrop(); return; }
    t += dt; S.t = t; const k = o.shots.reduce((a, q, i) => (t >= q[0] ? i : a), 0); if (k !== shot) { shot = k; cut(E, R, ...o.shots[k].slice(1)); }
    const fin = o.tick(S, dt); const v = Math.min(o.max, t * o.rate); if (fin && ready < 0) { ready = t; held = pressed(E); }
    if (held && !pressed(E)) held = false;
    clockShow(ready >= 0 ? Math.max(o.min, v) : v, ready >= 0 ? 'F — עצור את השעון!' : o.hint(S));
    if (ready >= 0 && ((!held && pressed(E)) || t > ready + 4)) end(Math.max(o.min, v));
  });
}
const go = (S, P, at, v) => S.R.people.go(P, at, null, v);
registerFilm('z_pole', (c) => race(c, {
  pole: true, rate: 1.2, min: 13.6, max: 14.4, record: 'שיא חדש!', hint: (S) => (S.t < 1 ? 'צא!' : S.t > 4.4 && S.t < 6.6 ? 'צבי עוצם עיניים…' : ''),
  shots: [[0, [1.7, 1.35, -8.9], [0, 3.5, -12], 58], [2.6, [2.4, 1.6, -8.2], [-0.4, 1.0, -11.4], 52], [4.2, [-1.7, 1.3, -8.9], [0, 3.5, -12], 58], [7.4, [0.2, 1.7, -0.9], [0, 1.0, -8.5], 50]],
  start(S) { S.R.people.hide(S.n, true); S.R.people.hide(S.z, true); },
  tick(S, dt) {
    if (S.t > 1.1 && !S.a) S.a = slide(S.R, S.n); if (S.a && S.a !== 1 && S.a(dt)) { S.a = 1; go(S, S.n, [-2.1, -4.6, -1.57], 2.6); }
    if (S.t > 6.0 && !S.b) S.b = slide(S.R, S.z); if (S.b && S.b !== 1 && S.b(dt)) { S.b = 1; go(S, S.z, [2.1, -4.8, 1.57], 3.1); }
    return S.b === 1 && ((!S.z.path && !S.n.path) || S.t > 14);
  },
}));
registerFilm('z_stairs', (c) => race(c, {
  rate: 1.18, min: 10.7, max: 11.4, record: 'אחת־עשרה! השיא נשבר!', hint: (S) => (S.t < 1 ? 'רוץ!' : S.t < 3.2 ? 'הוא במדרגות…' : ''),
  shots: [[0, [-1.4, 1.7, -12.7], [-5.2, 1.35, -13.9], 60], [5.2, [0.4, 1.7, -0.9], [-3, 1.0, -9], 52]],
  start(S) { S.R.people.hide(S.n, true); if (S.z) go(S, S.z, [1.2, -5.2, -1.2], 1.6); },
  tick(S, dt) {
    if (S.t < 3.2) { S.st = (S.st || 0) - dt; if (S.st <= 0) { S.st = 0.26; S.R.sfx('step', { volume: 0.6 }); } return false; }
    if (!S.a) { S.a = 1; S.R.people.hide(S.n, false); S.R.people.place(S.n, { x: -3.2, z: -15.0, y: 0, yaw: -1.57, storey: 0 }); go(S, S.n, [-2.1, -4.6, -1.57], 3.3); } return !S.n.path || S.t > 12;
  },
}));
export const HANDLERS = {};
