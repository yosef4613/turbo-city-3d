// הטרמינל מבפנים — הליכה במבט עיניים על רצפה אחת (כמו ההולך של הבית, src/systems/home/walker.js — אותם קדימה/ימינה,
// אותה החלקה לאורך קירות, אותו גובה עיניים), עם התנגשות בקירות (קטעים עם עובי) ובדלפקים/מושבים/מדפים (מלבנים),
// רשת חיפוש לפי תאים של 8 מ' (מאות מלבנים), ומסועי הליכה שמזיזים את מי שעומד עליהם.
// משותף גם לקניון (city/mall): bounds — גבולות האולם (ברירת מחדל: אולם הטרמינל).
import { EYE } from '../../../home/walker.js';
import { HALL } from './plan.js';

const R = 0.28;
const CS = 8;

export function createWalker(colliders, walkways = [], extraBlock = null, bounds = HALL) {
  const st = { x: 0, z: 0, yaw: 0, pitch: -0.04, eyeY: EYE, speed: 0, belt: 0, seated: false };
  const grid = new Map();
  const key = (i, j) => i * 4099 + j;
  const addTo = (x0, z0, x1, z1, item) => {
    for (let i = Math.floor((x0 - R) / CS); i <= Math.floor((x1 + R) / CS); i++)
      for (let j = Math.floor((z0 - R) / CS); j <= Math.floor((z1 + R) / CS); j++) { const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(item); }
  };
  for (const s of colliders.segs) addTo(Math.min(s[0], s[2]) - s[4], Math.min(s[1], s[3]) - s[4], Math.max(s[0], s[2]) + s[4], Math.max(s[1], s[3]) + s[4], { seg: s });
  for (const b of colliders.boxes) addTo(b.x - b.hw, b.z - b.hd, b.x + b.hw, b.z + b.hd, { box: b });

  function blocked(x, z) {
    if (x < bounds.x0 + R || x > bounds.x1 - R || z < bounds.z0 + 0.5 || z > bounds.z1 - 0.5) return true;
    if (extraBlock && extraBlock(x, z)) return true;
    const list = grid.get(key(Math.floor(x / CS), Math.floor(z / CS)));
    if (!list) return false;
    for (const it of list) {
      if (it.seg) {
        const [ax, az, bx, bz, t] = it.seg;
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
        let u = ((x - ax) * dx + (z - az) * dz) / L2; u = Math.max(0, Math.min(1, u));
        if (Math.hypot(x - ax - dx * u, z - az - dz * u) < R + t) return true;
      } else {
        const b = it.box;
        const qx = Math.max(Math.abs(x - b.x) - b.hw, 0), qz = Math.max(Math.abs(z - b.z) - b.hd, 0);
        if (qx * qx + qz * qz < R * R * 0.81) return true;
      }
    }
    return false;
  }
  // r3-interior-cam: חסימה למצלמה — רק קירות (רדיוס r), בלי דלפקים/מושבים (המצלמה עוברת מעליהם) ובלי גבולות לוגיים
  function camBlocked(x, z, r = 0.2) {
    if (x < bounds.x0 + r || x > bounds.x1 - r || z < bounds.z0 + r || z > bounds.z1 - r) return true;
    const list = grid.get(key(Math.floor(x / CS), Math.floor(z / CS)));
    if (!list) return false;
    for (const it of list) {
      if (!it.seg) continue;
      const [ax, az, bx, bz, t] = it.seg;
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
      let u = ((x - ax) * dx + (z - az) * dz) / L2; u = Math.max(0, Math.min(1, u));
      if (Math.hypot(x - ax - dx * u, z - az - dz * u) < r + t) return true;
    }
    return false;
  }
  function tryMove(nx, nz) {
    if (blocked(nx, nz)) return false;
    st.x = nx; st.z = nz;
    return true;
  }
  function beltAt(x, z) {
    for (const w of walkways) if (x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1) return w;
    return null;
  }

  return {
    st,
    place(x, z, yaw) { st.x = x; st.z = z; st.yaw = yaw; st.pitch = -0.04; st.eyeY = EYE; st.seated = false; },
    // fwd/side ‎-1..1, run 0|1, turn — רדיאנים, dt
    step(fwd, side, run, turn, dt) {
      st.yaw += turn;
      const len = Math.hypot(fwd, side);
      if (st.seated && len > 0.01) {
        st.seated = false;
        // r3-interior-cam: קמים מהמושב — צעד קדימה מחוץ למלבן של הספסל (אחרת כל צעד חסום)
        for (let d = 0.1; d <= 1.3 && blocked(st.x, st.z); d += 0.1) {
          const nx = st.x + Math.sin(st.yaw) * 0.1, nz = st.z - Math.cos(st.yaw) * 0.1;
          st.x = nx; st.z = nz;
        }
      }
      const sp = (run ? 5.2 : 2.3) * dt;
      if (len > 0.01) {
        const f = fwd / Math.max(1, len), s = side / Math.max(1, len);
        const dx = (Math.sin(st.yaw) * f + Math.cos(st.yaw) * s) * sp;
        const dz = (-Math.cos(st.yaw) * f + Math.sin(st.yaw) * s) * sp;
        if (!tryMove(st.x + dx, st.z + dz)) { if (!tryMove(st.x + dx, st.z)) tryMove(st.x, st.z + dz); }
        st.speed = sp / dt;
      } else st.speed = 0;
      // מסוע הליכה: 1.6 מ'/ש' בכיוון שלו
      const w = beltAt(st.x, st.z);
      st.belt = w ? w.dir : 0;
      if (w) tryMove(st.x + w.dir * 1.6 * dt, st.z);
      const target = (st.seated ? 1.18 : EYE) + (w ? 0.07 : 0);
      st.eyeY += (target - st.eyeY) * Math.min(1, dt * 8);
    },
    look(dyaw, dpitch) { st.yaw += dyaw; st.pitch = Math.max(-1.2, Math.min(1.0, st.pitch + dpitch)); },
    sit(on = true) { st.seated = !!on; },
    blocked, camBlocked,
  };
}
