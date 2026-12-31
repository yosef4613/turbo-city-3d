// מנחת מגדל הרקיע (r5-fly): דיסק תלוי בצפון המגדל, בגובה ~150 מ'. הדיסק עצמו נבנה עם המגדל (skytower/index.js) — כאן ההליכה עליו והמעלית.
import { SKYPAD, skypadY, SKY, toWorld, headingOf } from '../skytower/layout.js';

export default ({ world, env }) => {
  const { x: X, z: Z, r: R, dir, wall } = SKYPAD, Y = skypadY((x, z) => env.H(x, z));
  const [vx, vz] = toWorld(SKY.view[0], SKY.view[1]);
  // לאורך המעבר: s — מרחק מהקיר אל מרכז הדיסק, t — לרוחב
  const st = (x, z) => { const dx = x - wall.x, dz = z - wall.z; return [dx * dir.x + dz * dir.z, -dx * dir.z + dz * dir.x]; };
  const at = (s, t) => ({ x: wall.x + dir.x * s - dir.z * t, z: wall.z + dir.z * s + dir.x * t });
  const D0 = Math.hypot(X - wall.x, Z - wall.z), door = at(1.4, 0), main = at(D0 - R + 1.5, 0);
  return {
    id: 'skytower_pad', name: 'מנחת מגדל הרקיע',
    ground(x, z) { if (Math.hypot(x - X, z - Z) < R - 0.4) return Y; const [s, t] = st(x, z); return s > 0.8 && s < D0 && Math.abs(t) < 1.5 ? Y : null; },
    spots: { main: { ...main, heading: SKYPAD.heading } },
    actions: [{ id: 'down', x: door.x, z: door.z, r: 2, text: 'מעלית — לרדת לרחבה', run: (D) => D.leave(vx, vz, headingOf(0, -1)) }],
  };
};
