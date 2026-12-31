// "סוד המבצר" — איפה כל דבר: החדרים הסמויים בין הבור לארמון, הדלתות, הרציף והרפסודה, ונפח ההליכה (volumes) של הלילה הזה.
// הנפח הרגיל של המבצר (fortVolume) נבנה מחדש ומקבל תוספות; ביציאה חוזר הרגיל. הקרקע והמבצר עצמו לא משתנים.
import { fortVolume, fortL, CISTERN, PALACE, GATE } from '../../../shared/fortress.js';
import { Y, F, W0, levelY, TARGET } from './data.js';

export const MID = PALACE.mid.y, LOW = PALACE.low.y;
export const ROOMS = { // a0, b0, a1, b1, גובה
  V: [6, -29, 12, -21, 4.2], H: [12.8, -33, 28, -17, 6.2], E: [13, -15.8, 23, -7.8, 4.6], G: [29.2, -33, 41, -19, 5.2], M: [42.2, -25, 53, -12, 5.2], S: [38, -10.8, 52.6, 3, 5.2], R: [53.8, -20, 56.8, -2.4, 3.4],
};
// ציר הפתח ('a' — הפתח עובר לאורך a), המישור, המרכז, חצי רוחב, עומק, גובה
export const DOORS = {
  arch: { ax: 'a', p: 12, c: -25, hw: 1.6, d: 0.8, h: 3.4, rooms: 'VH' }, echo: { ax: 'b', p: -17, c: 18, hw: 1, d: 1.2, h: 2.7, rooms: 'HE' }, tank: { ax: 'a', p: 28, c: -29, hw: 1, d: 1.2, h: 2.7, rooms: 'HG' },
  sluice: { ax: 'a', p: 41, c: -20.7, hw: 1, d: 1.2, h: 2.7, rooms: 'GM' }, map: { ax: 'b', p: -12, c: 46, hw: 1, d: 1.2, h: 2.7, rooms: 'MS' }, ramp: { ax: 'a', p: 53, c: -17.4, hw: 1, d: 0.8, h: 2.7, rooms: 'MR' },
};
export const RAMP = { b0: -14.6, b1: -5 }; // היורד מהמפעל אל גובה המרפסת האמצעית
export const PASS = { // מעברים קצרים בחושך: דרך קיר הבור ודרך קיר הארמון
  poolIn: { a: 7.2, b: -25, y: W0, d: [1, 0] }, poolOut: { a: 2.9, b: -25, y: W0, d: [-1, 0] }, palIn: { a: 55.3, b: -4.2, y: MID, d: [0, -1] }, palOut: { a: 67.9, b: -4, y: MID, d: [1, 0] },
};
const st = CISTERN.stair, drop = (Y - F) / (st.a1 - st.a0); export const stairY = (a) => Y - (a - st.a0) * drop, SB = st.b - st.w;
export const JETTY = { a0: -28, a1: -26.4, b0: -23.2, b1: SB - 1.5, y: levelY(TARGET) + 0.3 }, LEDGE = { a0: 2.3, a1: 4.4, b0: -26.7, b1: -23.3 }, RAFT = { a0: -25.9, a1: 0.5, b: -25, w: 1.7, d: 1.3 };
export const PANEL = { a: -32.6, b: -13.3, y: stairY(-32.6) };

export function secretVolume() {
  const v = fortVolume(), R = v.rect, D = {}, near = (w, x, z, a, b) => { const p = fortL(x, z); return Math.hypot(p[0] - a, p[1] - b) < 0.05; };
  const gate = (k, ...a) => { const w = v.wall(...a); w.h0 = w.h; D[k] = { set(on) { w.h = on ? w.h0 : -500; }, get on() { return w.h > 0; } }; return D[k]; };
  // ---- השער ----
  gate('gate', GATE.a - GATE.w / 2, GATE.b + 1, GATE.a + GATE.w / 2, GATE.b + 1, Y, 4, 0.12, Y, false);
  // ---- הבור: פתח במעקה, מדרגת עץ מעליו, הרציף, המדף והרפסודה ----
  const rail = v.walls.find((w) => near(w, w.ax, w.az, CISTERN.a0, SB) && near(w, w.bx, w.bz, st.a1, SB) && !w.cam); if (rail) rail.h = -500;
  const J = JETTY, h = stairY(-27.2); v.wall(CISTERN.a0, SB, J.a0 - 0.1, SB, stairY(CISTERN.a0), 1.05, 0.06, stairY(J.a0 - 0.1), false); v.wall(J.a1 + 0.1, SB, st.a1, SB, stairY(J.a1 + 0.1), 1.05, 0.06, F, false);
  const base = v.walls.find((w) => near(w, w.ax, w.az, CISTERN.a0 + 0.02, SB) && near(w, w.bx, w.bz, -20, SB) && w.cam), hb = stairY(CISTERN.a0) - F - 0.3; if (base) { base.h = -500; v.wall(CISTERN.a0 + 0.02, SB, J.a0 - 0.1, SB, F, hb, 0.1); v.wall(J.a0 - 0.1, SB, J.a1 + 0.1, SB, F, J.y - F - 0.4, 0.1); v.wall(J.a1 + 0.1, SB, -20, SB, F, hb, 0.1); } // המסד שמתחת לגרם: נמוך יותר מתחת למדרגת העץ
  const step = (b0, b1, y) => v.floor(R(J.a0, b0, J.a1, b1), y); step(SB + 0.25, SB + 0.75, h + 0.52); step(SB - 0.3, SB + 0.25, h + 1.05); step(SB - 0.9, SB - 0.3, h + 0.6); step(J.b1 - 0.05, SB - 0.9, J.y + 0.1); v.floor(R(J.a0, J.b0, J.a1, J.b1), J.y);
  for (const a of [J.a0, J.a1]) v.wall(a, J.b0, a, SB, J.y, 2.4, 0.08, J.y, false); v.wall(J.a0, J.b0, J.a1, J.b0, J.y, 1.2, 0.08, J.y, false);
  const L = LEDGE; v.floor(R(L.a0, L.b0, L.a1, L.b1), W0); v.wall(L.a0, L.b0, L.a0, L.b1, W0, 1.2, 0.08, W0, false); v.wall(L.a0, L.b0, L.a1, L.b0, W0, 1.2, 0.08, W0, false); v.wall(L.a0, L.b1, L.a1, L.b1, W0, 1.2, 0.08, W0, false); v.wall(CISTERN.a1 - 0.4, L.b0, CISTERN.a1 - 0.4, L.b1, W0, 3, 0.1);
  const lane = v.floor(R(J.a0, RAFT.b - RAFT.d, L.a0 + 0.4, RAFT.b + RAFT.d), J.y), c0 = lane.c; D.lane = { set(on) { lane.c = on ? c0 : -1e4; } }; D.lane.set(false);
  D.flood = []; for (let k = 1; k <= 18; k++) { const y = levelY(k / 2), a = st.a0 + (Y - y) / drop - 0.35; if (a > CISTERN.a0 + 0.6) D.flood.push({ l: k / 2, g: gate('f' + k, a, st.b - st.w, a, st.b + st.w, y - 0.4, 2.6, 0.1, y - 0.4, false) }); }
  D.flood.set = (l) => { let best = null; for (const q of D.flood) if (q.l <= l + 1e-6 && l > 0.4) best = q; for (const q of D.flood) q.g.set(q === best); };
  // ---- המפעל: חללים, רצפות, קירות עם פתחים, תקרות ----
  for (const [id, r] of Object.entries(ROOMS)) {
    const [a0, b0, a1, b1, hh] = r, ramp = id === 'R', y = W0; v.hollow(R(a0, b0, a1, b1), (ramp ? MID : W0) - 1, W0 + hh + 0.4); v.ceil(R(a0, b0, a1, b1), W0 + hh);
    if (ramp) { v.floor(R(a0, b0, a1, RAMP.b0), W0); v.ramp((a0 + a1) / 2, RAMP.b0, W0, (a0 + a1) / 2, RAMP.b1, MID, (a1 - a0) / 2); v.floor(R(a0, RAMP.b1, a1, b1), MID); } else v.floor(R(a0, b0, a1, b1), W0);
    const side = (ax, p, s0, s1) => { const cuts = Object.values(DOORS).filter((d) => d.ax === ax && d.rooms.includes(id) && (Math.abs(d.p - p) < 0.01 || Math.abs(d.p + d.d - p) < 0.01)).map((d) => [d.c - d.hw, d.c + d.hw]).sort((q, w) => q[0] - w[0]); let s = s0; for (const [x, z] of [...cuts, [s1, s1]]) { if (x > s) { if (ax === 'a') v.wall(p, s, p, x, y - (ramp ? 3 : 0), hh + 3, 0.12); else v.wall(s, p, x, p, y - (ramp ? 3 : 0), hh + 3, 0.12); } s = z; } };
    side('a', a0, b0, b1); side('a', a1, b0, b1); side('b', b0, a0, a1); side('b', b1, a0, a1);
  }
  for (const [id, d] of Object.entries(DOORS)) {
    const q = d.ax === 'a' ? R(d.p - 0.3, d.c - d.hw, d.p + d.d + 0.3, d.c + d.hw) : R(d.c - d.hw, d.p - 0.3, d.c + d.hw, d.p + d.d + 0.3); v.hollow(q, W0 - 1, W0 + d.h); v.floor(q, W0); v.ceil(q, W0 + d.h);
    for (const s of [-1, 1]) { const c = d.c + s * d.hw; if (d.ax === 'a') v.wall(d.p, c, d.p + d.d, c, W0, 3.4, 0.05); else v.wall(c, d.p, c, d.p + d.d, W0, 3.4, 0.05); }
    const m = d.p + d.d / 2; if (d.ax === 'a') gate(id, m, d.c - d.hw, m, d.c + d.hw, W0, 3.4, 0.2); else gate(id, d.c - d.hw, m, d.c + d.hw, m, W0, 3.4, 0.2);
  }
  // ---- מה שעומד על הרצפה ----
  const box = (a0, b0, a1, b1, y, hh) => v.ring(R(a0, b0, a1, b1), y, hh, 0.04); v.box = box;
  for (const q of [[16.6 - 0.8, 23.7 - 0.8, 16.6 + 0.8, 23.7 + 0.8, Y, 0.8], [3.7, 16.3, 4.2, 19.7, Y, 2.4], [19.0, -26.4, 21.8, -23.6, W0, 1], [26.9, -31.9, 27.95, -30.5, W0, 2.4], [26.9, -27.2, 27.5, -25.2, W0, 0.9], [13.5, -14, 14.1, -13.2, W0, 0.9], [73.7, -0.95, 77.3, 0.95, MID, 0.95], [79.7, -9.4, 81.5, -8, MID, 1.6], [94.7, -9.4, 96.5, -8, LOW, 1.6], [102.1, 2.5, 103.5, 4.3, LOW, 1.6], [36.4, -24.2, 40.4, -22.4, W0, 3], [29.4, -21.2, 31.4, -19.2, W0, 1.2], [51.1, -23.6, 52.8, -21.4, W0, 1.2], [42.3, -14.2, 44, -12.1, W0, 1.3], [26.2, -19.2, 27.9, -17.1, W0, 1.3], [12.9, -32.9, 15, -31.4, W0, 1.3], [13.1, -9, 14, -7.9, W0, 1], [6.1, -28.9, 7.9, -27.7, W0, 1.2], [6.1, -22.2, 7.5, -21.1, W0, 1.1], [39.1, -32.9, 40.9, -31.7, W0, 1], [21.6, -15.5, 22.9, -14.5, W0, 0.8], [33.5, -20.7, 36.1, -19.5, W0, 2.6], [33.4, -27, 36.2, -25.6, W0, 0.9]]) box(...q);
  for (const a of [16.2, 24.6]) for (const b of [-29.6, -20.6]) box(a - 0.6, b - 0.6, a + 0.6, b + 0.6, W0, 5); for (const s of [-1, 1]) box(12.05, -25 + s * 1.5 - 0.2, 12.75, -25 + s * 1.5 + 0.2, W0, 3);
  return { v, D };
}
/** באיזה אזור: 0 מעל האדמה · 1 הבור · 2 המפעל · 3 הארמון */
export function zoneAt(a, b, y) { if (y > Y - 5 || b < -40.2) return a > 33 && b > -40.2 ? 3 : 0; if (a > 57.5) return 3; if (a < 4.5) return 1; return 2; }
