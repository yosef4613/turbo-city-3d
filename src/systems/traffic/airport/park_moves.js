// חניון המטוסים — הגוררים (189): נסיעה על נתיב, חיבור לגלגל האף, דחיפה לאחור וגרירה קדימה. קוד טהור, בלי three.
// הגורר מוותר תמיד: מטוס בתנועה ליד הדרך שלו — הוא עומד.
import { filletPath, sampleAt } from './layout.js';
import { VEH } from './ground/plan.js';

const TAU = Math.PI * 2, wrapA = (a) => ((a % TAU) + TAU) % TAU, dAng = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const V = 8.5;
/** מרכז הגורר לפני גלגל האף (כמו ground/plan.js: 45 ס"מ לפני קצה החרטום) */
export const hitch = (I) => -I.noseZ + 0.45 + VEH.push.L / 2;

/** הנקודה במרחק s על המסלול, גם מעבר לסוף שלו (בקו ישר) */
export function beyond(path, s, out) {
  const e = path[path.length - 1]; sampleAt(path, s, out);
  if (s > e.s) { out.x = e.x + Math.sin(e.h) * (s - e.s); out.z = e.z - Math.cos(e.h) * (s - e.s); }
  return out;
}

// others() — המטוסים שבתנועה על הקרקע ; lane — ה-z של ציר החניון ; busy(x) — מישהו עומד לעבור בציר ב-x (לפני שחוצים אותו)
export function createTug(home, others, lane = 0, busy = null) {
  const q = {}, q2 = {};
  const g = { x: home[0], z: home[1], h: home[2] || 0, v: 0, legs: [], i: 0, s: 0, then: null, p: null, to: null, mode: 'idle', t: 0, moved: false };
  const near = (x, z, m) => { // בתוך מטוס שזז, או ממש לפניו
    for (const p of others()) {
      if (p === g.p || p === g.to) continue;
      const I = p.info, c = Math.cos(p.heading), s = Math.sin(p.heading), dx = x - p.nx, dz = z - p.nz, lx = dx * c + dz * s, lz = -dx * s + dz * c, back = p.phase === 'pushback' || p.phase === 'p_push' ? 30 : 0;
      const still = p.v < 0.15 && !back && p.phase !== 'p_taxi'; // ליד מי שעומד עוברים, מתחת לכנף
      if (Math.abs(lx) < (still ? I.fw / 2 + 2.5 : I.span / 2 + m) && lz > I.noseZ - 8 - (back ? 0 : Math.min(Math.abs(lx) < 16 ? 170 : 60, (p.phase === 'p_taxi' ? 50 : 0) + p.v * (Math.abs(lx) < 16 ? 15 : 6))) && lz < I.noseZ + I.L + m + back) return true;
    }
    return false;
  };
  return Object.assign(g, {
    free: () => g.mode === 'idle',
    at(x, z, h) { g.x = x; g.z = z; g.h = h; g.v = 0; g.mode = 'idle'; g.legs = []; g.p = null; g.moved = true; },
    /** legs: [{ pts, r?, rev? }] — ברוורס החזית הפוכה לכיוון הנסיעה. בין קטעים — סיבוב במקום. to — המטוס שאליו מתחברים */
    drive(legs, then = null, to = null) { g.to = to; g.legs = legs.map((l) => ({ rev: !!l.rev, path: filletPath(l.pts, l.r || 4, 1) })); g.i = 0; g.s = 0; g.v = 0; g.then = then; g.p = null; g.mode = 'drive'; },
    /** מחובר: 'push' — פונה אל המטוס; 'pull' — לפניו, עם הגב אליו */
    hook(p, mode) { g.p = p; g.mode = mode; g.v = 0; },
    step(dt) {
      if (g.mode === 'idle') return false;
      g.t += dt; g.moved = true;
      if (g.mode === 'push') { const p = g.p, o = hitch(p.info); g.x = p.nx + Math.sin(p.heading) * o; g.z = p.nz - Math.cos(p.heading) * o; g.h = wrapA(p.heading + Math.PI); return true; }
      if (g.mode === 'pull') { const p = g.p; beyond(p.path, p.s + hitch(p.info), q); g.x = q.x; g.z = q.z; g.h = q.h; return true; }
      const L = g.legs[g.i], P = L.path, end = P[P.length - 1].s, want = L.rev ? wrapA(sampleAt(P, g.s, q).h + Math.PI) : sampleAt(P, g.s, q).h, turn = dAng(g.h, want);
      if (g.s < 0.01 && Math.abs(turn) > 0.03) { g.h = wrapA(g.h + Math.sign(turn) * Math.min(Math.abs(turn), 0.9 * dt)); return true; }
      let vt = L.rev ? 2.2 : V; const cur = Math.abs(dAng(sampleAt(P, g.s, q).h, sampleAt(P, g.s + 8, q2).h)); if (cur > 0.25) vt = Math.min(vt, 3); else if (cur > 0.08) vt = Math.min(vt, 4.5);
      vt = Math.min(vt, Math.sqrt(Math.max(0, 2 * 1.3 * (end - g.s - 0.03))) + 0.02);
      const fx = Math.sin(q.h), fz = -Math.cos(q.h); if (!near(g.x, g.z, 1) && (near(g.x + fx * 9, g.z + fz * 9, 4) || near(g.x + fx * 18, g.z + fz * 18, 4))) vt = 0;
      { const o = lane - q.z, a = Math.abs(o); if (busy && a > 15 && a < 32 && o * fz > 0 && Math.abs(fz) > 0.8 && busy(q.x)) vt = 0; }
      g.v = vt > g.v ? Math.min(vt, g.v + 1.3 * dt) : Math.max(vt, g.v - 2.4 * dt); g.s = Math.min(end, g.s + g.v * dt);
      sampleAt(P, g.s, q); g.x = q.x; g.z = q.z; g.h = L.rev ? wrapA(q.h + Math.PI) : q.h;
      if (g.s >= end - 0.06) { g.v = 0; if (++g.i < g.legs.length) g.s = 0; else { g.mode = 'idle'; const f = g.then; g.then = null; if (f) f(); } }
      return true;
    },
  });
}
