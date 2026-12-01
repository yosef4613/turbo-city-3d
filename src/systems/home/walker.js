// הבית של יוסף — הליכה בפנים במבט עיניים: משטחים (רצפות הקומות, המדרגות, המרפסת), התנגשות עם קירות
// (קטעים עם עובי) ועם רהיטים (מלבנים מסובבים), עלייה/ירידה במדרגות עד 0.45 מ' בצעד.
// הכול במרחב המקומי של הבית (three: x, z; y למעלה).
import { pointIn } from './geom.js';
import { LEVEL } from './plan.js';

export const EYE = 1.62;
const R = 0.26;       // רדיוס הגוף
const STEP = 0.45;    // הפרש גובה מרבי בצעד

export function createWalker(plan, data) {
  const S = plan.stair;
  const Bf = plan.floors.basement, Gf = plan.floors.ground;
  const st = { x: 0, z: 0, h: 0, yaw: 0, pitch: -0.05, eyeY: EYE, speed: 0 };

  function surfaces(x, z) {
    const out = [];
    const sh = S.heightAt(x, z);
    if (sh != null) out.push(sh);
    else if (Bf.indoor.some((r) => pointIn(x, z, r.poly))) out.push(LEVEL.basement);
    const inHole = x > S.arrivalX - 0.001 && x < S.xRight && z > S.zN && z < S.zS;
    if (!inHole && Gf.rooms.some((r) => (r.indoor || r.balcony) && pointIn(x, z, r.poly))) out.push(LEVEL.ground);
    return out;
  }
  function pick(x, z, h) {
    let best = null, bd = 1e9;
    for (const s of surfaces(x, z)) { const d = Math.abs(s - h); if (d < bd) { bd = d; best = s; } }
    return bd <= STEP ? best : null;
  }
  // כל הקטעים הרלוונטיים לגובה הנוכחי
  function segs(h) {
    const out = h < 2.0 ? data.colliders.basement : data.colliders.ground;
    return out;
  }
  function blockedBy(x, z, h) {
    for (const s of segs(h)) {
      const [ax, az, bx, bz, t] = s;
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
      let u = ((x - ax) * dx + (z - az) * dz) / L2; u = Math.max(0, Math.min(1, u));
      const px = ax + dx * u, pz = az + dz * u;
      if (Math.hypot(x - px, z - pz) < R + t) return true;
    }
    const bl = h < 2.0 ? data.boxes.basement : data.boxes.ground;
    for (const b of bl) {
      const dx = x - b.x, dz = z - b.z;
      // למרחב המקומי של הרהיט (סיבוב ry: x' = dx·c − dz·s, z' = dx·s + dz·c)
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
      const qx = Math.max(Math.abs(lx) - b.hw, 0), qz = Math.max(Math.abs(lz) - b.hd, 0);
      if (Math.hypot(qx, qz) < R * 0.9) return true;
    }
    return false;
  }
  function tryMove(nx, nz) {
    const h = pick(nx, nz, st.h);
    if (h == null) return false;
    if (blockedBy(nx, nz, Math.max(h, st.h))) return false;
    st.x = nx; st.z = nz; st.h = h;
    return true;
  }

  return {
    st,
    place(x, z, h, yaw) { st.x = x; st.z = z; st.h = h; st.yaw = yaw; st.pitch = -0.05; st.eyeY = h + EYE; },
    // fwd/side −1..1, run 0|1, turn — רדיאנים, dt
    step(fwd, side, run, turn, dt) {
      st.yaw += turn;
      const sp = (run ? 3.2 : 1.7) * dt;
      const len = Math.hypot(fwd, side);
      if (len > 0.01) {
        const f = fwd / Math.max(1, len), s = side / Math.max(1, len);
        // קדימה = (sin yaw, ‎-cos yaw) — כמו heading במשחק; ימינה = (cos yaw, sin yaw)
        const dx = (Math.sin(st.yaw) * f + Math.cos(st.yaw) * s) * sp;
        const dz = (-Math.cos(st.yaw) * f + Math.sin(st.yaw) * s) * sp;
        // החלקה לאורך קירות: קודם שני הצירים, אחר כך כל ציר לבד
        if (!tryMove(st.x + dx, st.z + dz)) { if (!tryMove(st.x + dx, st.z)) tryMove(st.x, st.z + dz); }
        st.speed = sp / dt;
      } else st.speed = 0;
      // גובה העיניים נע בעדינות (מדרגות)
      const target = st.h + EYE;
      st.eyeY += (target - st.eyeY) * Math.min(1, dt * 12);
    },
    look(dyaw, dpitch) {
      st.yaw += dyaw;
      st.pitch = Math.max(-1.2, Math.min(1.0, st.pitch + dpitch));
    },
    surfaces, pick, blockedBy,
  };
}
