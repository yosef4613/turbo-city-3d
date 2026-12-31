// r9-planes: המסלול של המשאית שנכנסת אל המטען הכבד (קוד טהור, בלי three). הציור: bigload.js
import { filletPath, sampleAt } from './layout.js';

const V_ROAD = 7, V_RAMP = 2.4, RAMP0 = -1.96, RAMP1 = 7.1, DECK = 2.3; // הכבש: מהאף (z מקומי ביחס לקצה החרטום), וגובה הרצפה מעל הקרקע
export const LEN = 8.8; // אורך המשאית

/** player() → {x, y, z} או null */
export function createNoseSim(layout, player = null) {
  const gY = layout.ground + 0.07, lane = layout.apron.z0 - 14, x0 = layout.terminal.x0 - 285; // נקודת המוצא: מאחורי ההאנגר
  // st: idle → in → drop (המכולה נשארת בפנים) → out (ברוורס אל הדרך) → home
  const T = { st: 'idle', t: 0, s: 0, v: 0, path: null, x: x0, z: lane, h: Math.PI / 2, y: 0, pitch: 0, load: true, n: 0, stand: null };
  const q = {};
  const height = (z) => { const u = (z - T.nose - RAMP0) / (RAMP1 - RAMP0); return DECK * Math.max(0, Math.min(1, u)); };
  function place(rev) {
    sampleAt(T.path, T.s, q); T.x = q.x; T.z = q.z; T.h = rev ? q.h + Math.PI : q.h;
    const fz = -Math.cos(T.h) * 2.9, a = T.z + fz > lane + 8 ? height(T.z + fz) : 0, b = T.z - fz > lane + 8 ? height(T.z - fz) : 0;
    T.y = (a + b) / 2; T.pitch = Math.atan2(a - b, 5.8);
  }
  function drive(dt, rev) {
    const end = T.path[T.path.length - 1].s, near = Math.abs(T.x - T.stand) < 16; let v = near ? V_RAMP * (rev ? 0.85 : 1) : V_ROAD;
    const a = sampleAt(T.path, T.s, {}).h, b = sampleAt(T.path, T.s + 9, {}).h; if (Math.abs(Math.sin(b - a)) > 0.1) v = Math.min(v, 3.4);
    v = Math.min(v, Math.sqrt(Math.max(0.02, 1.8 * (end - T.s))));
    if (blocked(rev)) v = 0;   // השחקן עומד בדרך — מחכים לו
    T.v += Math.max(-3 * dt, Math.min(1.4 * dt, v - T.v)); T.s = Math.min(end, T.s + T.v * dt); place(rev);
    return end - T.s < 0.06;
  }
  function blocked(rev) {
    try { const me = player && player(); if (!me) return false; const s = rev ? -1 : 1, fx = Math.sin(T.h) * s, fz = -Math.cos(T.h) * s, dx = me.x - T.x, dz = me.z - T.z, a = dx * fx + dz * fz; return a > 0 && a < LEN / 2 + 5 && Math.abs(dx * fz - dz * fx) < 2.4 && Math.abs(me.y - gY - T.y) < 4; } catch { return false; }
  }
  function update(dt, p, on) {
    T.t += dt;
    if (p.stand) { T.stand = p.stand.x; T.nose = p.stand.zNose; }
    const X = T.stand;
    switch (T.st) {
      case 'idle': if (on && T.t > 6 && p.t > 24) { T.st = 'in'; T.s = 0; T.v = 0; T.load = true; T.path = filletPath([[x0, lane], [X, lane], [X, T.nose + 24]], 11, 1); place(false); } break;
      case 'in': if (!on && T.z < T.nose + RAMP0 - 6 && T.x < X - 20) { T.st = 'idle'; T.t = 0; break; } if (drive(dt, false)) { T.st = 'drop'; T.t = 0; } break;
      case 'drop': if (T.t > 5) T.load = false; if (T.t > 8) { T.st = 'out'; T.s = 0; T.v = 0; T.path = filletPath([[X, T.z], [X, lane], [X + 26, lane]], 11, 1); } break;
      case 'out': if (drive(dt, true)) { T.st = 'home'; T.s = 0; T.v = 0; T.path = [{ x: T.x, z: lane, h: 1.5 * Math.PI, s: 0 }, { x: x0, z: lane, h: 1.5 * Math.PI, s: T.x - x0 }]; } break;
      case 'home': if (drive(dt, false)) { T.st = 'idle'; T.t = 0; T.n++; } break;
      default: break;
    }
  }
  return { T, update, clear: () => T.st === 'idle' || T.st === 'home' || (T.stand != null && T.z < T.nose + RAMP0 - 7), state: () => ({ st: T.st, x: T.x, y: gY + T.y, z: T.z, n: T.n, load: T.load }) };
}
