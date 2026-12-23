// סירה שזזה בלי שחקן (סקיפר, איש המעגן): לאורך רשימת קטעים, בסיבוב מוגבל ובהאטה בסוף — vehicles.moor מציב אותה על הגל בכל צעד.
// קטע: {x, z, v (מ"ש), rev? (שטה אחורה), keep? (נמשכת בחבל: זזה ישר, והחרטום פונה לאט לכיוון הזה)} · {turn: heading} — סיבוב במקום.
import { berthPose, FAIRWAY } from './berths.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const LANE_Z = 1016; // הנתיב הצפוני, בין המעגנים לחוף

export function createGlide(legs, len) {
  const L = legs.slice(), s = L.shift();
  const pose = { x: s.x, z: s.z, heading: s.heading || 0 };
  const turnMax = Math.min(0.55, 4.5 / len);
  let speed = 0, i = 0;
  return {
    pose,
    get speed() { return speed; },
    step(dt) {
      const g = L[i];
      if (!g) return false;
      if (g.turn != null) {
        speed = 0;
        const d = wrap(g.turn - pose.heading), m = turnMax * dt;
        pose.heading = Math.abs(d) <= m ? g.turn : pose.heading + Math.sign(d) * m;
        if (Math.abs(d) <= m) i++;
        return i < L.length;
      }
      const dx = g.x - pose.x, dz = g.z - pose.z, d = Math.hypot(dx, dz), last = i === L.length - 1 || L[i + 1].turn != null;
      const tol = last ? 0.06 : Math.max(1.5, len * 0.35);
      if (d < tol) { if (last) { pose.x = g.x; pose.z = g.z; } i++; return i < L.length; }
      const want = last ? Math.min(g.v, 0.25 + d * 0.35) : g.v;
      speed += Math.max(-2 * dt, Math.min(1.4 * dt, want - speed));
      const m = Math.min(d, speed * dt);
      if (g.keep != null) { pose.x += (dx / d) * m; pose.z += (dz / d) * m; pose.heading += Math.max(-turnMax * dt, Math.min(turnMax * dt, wrap(g.keep - pose.heading))); return true; }
      // הסירה הולכת לאן שהיא פונה: מסתובבים אל היעד, ולאט יותר כשהזווית גדולה
      const a = Math.atan2(dx, -dz) + (g.rev ? Math.PI : 0), e = wrap(a - pose.heading), t = Math.max(-turnMax * dt, Math.min(turnMax * dt, e));
      pose.heading += t;
      const k = Math.max(0.15, Math.cos(e)), dir = g.rev ? -1 : 1;
      pose.x += Math.sin(pose.heading) * m * k * dir; pose.z -= Math.cos(pose.heading) * m * k * dir;
      return true;
    },
  };
}

// מהים אל המקום: הפתח ← הנתיב ← מול המקום ← סיבוב ← אחורה פנימה
export function routeIn(b, len) {
  const e = berthPose(b, len), F = FAIRWAY;
  return [{ x: F[2][0], z: F[2][1], heading: Math.PI / 2 }, { x: F[1][0], z: F[1][1], v: 6 }, ...(b.x > F[0][0] + 12 ? [{ x: F[0][0], z: LANE_Z, v: 4 }] : []), { x: b.x, z: LANE_Z, v: 3 }, { turn: b.heading }, { x: e.x, z: e.z, v: 1.6, rev: true }, { turn: e.heading }];
}
// מהמקום אל הים (סירה שנמכרה)
export function routeOut(b, len) {
  const e = berthPose(b, len), F = FAIRWAY;
  return [{ ...e }, { x: b.x, z: LANE_Z, v: 2 }, { turn: -Math.PI / 2 }, ...(b.x > F[0][0] + 12 ? [{ x: F[0][0], z: LANE_Z, v: 4 }] : []), { x: F[1][0], z: F[1][1], v: 5 }, { x: F[2][0], z: F[2][1], v: 7 }, { x: 640, z: 1010, v: 9 }];
}
// מהמקום שבו ירדו ממנה, ליד המזח: אם היא כבר בתוך המקום — החבל מושך ישר; אחרת — החוצה אל הנתיב ובחזרה
export function routeHome(p, b, len) {
  const e = berthPose(b, len), s = { x: p.x, z: p.z, heading: p.h };
  const inside = Math.abs(p.x - b.x) < b.w * 0.75 && p.z < b.edge && p.z > b.edge - b.d - len;
  if (inside) return [s, { x: e.x, z: e.z, v: 1.4, keep: b.heading }, { turn: e.heading }];
  return [s, ...(p.z > LANE_Z + 3 && p.z < b.edge ? [{ x: p.x, z: LANE_Z, v: 1.8, keep: p.h }] : []), ...(p.z > b.edge ? [{ x: 830, z: p.z, v: 3 }, { x: 830, z: LANE_Z, v: 3 }] : []), { x: b.x, z: LANE_Z, v: 3 }, { turn: b.heading }, { x: e.x, z: e.z, v: 1.6, rev: true }, { turn: e.heading }];
}
