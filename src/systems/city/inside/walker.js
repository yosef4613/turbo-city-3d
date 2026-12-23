// פנים — ההולך (מבט ומהירות כמו בבית ובטרמינל): קירות (קטעים עם עובי), רהיטים (מלבנים), מפלסים ומדרגות נעות לאורך z.
// בשונה מההולך של הטרמינל (מדרגות לאורך x, מפלס שני מתחת לרצפה) — כאן המפלס השני מעל, ומותר ללכת בו רק על ה-areas שלו.
import { EYE } from '../../home/walker.js';

const R = 0.28, CS = 8;
/** גובה הרצפה על מדרגות נעות: r {x0,x1,z0,z1,yA (ב-z0),yB (ב-z1),land,dir:±1 (כיוון הנסיעה ב-z)} */
export function rampY(r, z) { const a = r.z0 + r.land, b = r.z1 - r.land; return r.yA + (r.yB - r.yA) * Math.max(0, Math.min(1, (z - a) / Math.max(1e-6, b - a))); }

/** levels: [{ y, bounds:{x0,x1,z0,z1}, areas?:[{x0,x1,z0,z1}] }] */
export function createWalker({ segs, boxes }, { levels, ramps = [] }) {
  const st = { x: 0, z: 0, y: 0, lv: 0, yaw: 0, pitch: -0.04, eyeY: EYE, speed: 0, seated: false, ramp: null };
  const grid = new Map(), key = (i, j, lv) => (i * 4099 + j) * 4 + lv;
  const add = (x0, z0, x1, z1, item, lv) => { for (let i = Math.floor((x0 - 0.5) / CS); i <= Math.floor((x1 + 0.5) / CS); i++) for (let j = Math.floor((z0 - 0.5) / CS); j <= Math.floor((z1 + 0.5) / CS); j++) { const k = key(i, j, lv); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(item); } };
  for (const s of segs) add(Math.min(s[0], s[2]) - s[4], Math.min(s[1], s[3]) - s[4], Math.max(s[0], s[2]) + s[4], Math.max(s[1], s[3]) + s[4], { seg: s }, s[5] || 0);
  for (const b of boxes) add(b.x - b.hw, b.z - b.hd, b.x + b.hw, b.z + b.hd, { box: b }, b.lv || 0);
  const inR = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
  const rampAt = (x, z) => { for (const r of ramps) if (inR(r, x, z)) return r; return null; };
  const segHit = (s, x, z, rr) => { const dx = s[2] - s[0], dz = s[3] - s[1], L2 = dx * dx + dz * dz || 1e-9; let u = ((x - s[0]) * dx + (z - s[1]) * dz) / L2; u = u < 0 ? 0 : u > 1 ? 1 : u; return Math.hypot(x - s[0] - dx * u, z - s[1] - dz * u) < rr + s[4]; };
  function blockedLv(x, z, lv) {
    const L = levels[lv] || levels[0], b = L.bounds;
    if (x < b.x0 + R || x > b.x1 - R || z < b.z0 + 0.4 || z > b.z1 - 0.4) return true;
    if (L.areas && !L.areas.some((a) => inR(a, x, z))) return true;
    for (const it of grid.get(key(Math.floor(x / CS), Math.floor(z / CS), lv)) || []) {
      if (it.seg) { if (segHit(it.seg, x, z, R)) return true; } else { const q = it.box, qx = Math.max(Math.abs(x - q.x) - q.hw, 0), qz = Math.max(Math.abs(z - q.z) - q.hd, 0); if (qx * qx + qz * qz < R * R * 0.81) return true; }
    }
    return false;
  }
  // חסימה למצלמה: קירות, ורהיטים גבוהים מהמצלמה (מדפים) — כך המצלמה לא נכנסת לתוך מדף. y — גובה המצלמה מעל רצפת המפלס
  function camBlocked(x, z, r = 0.2, y = 9) {
    const L = levels[st.lv] || levels[0], b = L.bounds;
    if (x < b.x0 + r || x > b.x1 - r || z < b.z0 + r || z > b.z1 - r) return true;
    for (const it of grid.get(key(Math.floor(x / CS), Math.floor(z / CS), st.lv)) || []) {
      if (it.seg) { if (it.seg[4] >= 0.06 && segHit(it.seg, x, z, r)) return true; } else if (it.box.top > y - L.y && it.box.top > 1.5) { const q = it.box; if (Math.abs(x - q.x) < q.hw + 0.08 && Math.abs(z - q.z) < q.hd + 0.08) return true; }
    }
    return false;
  }
  const lvOfY = (y) => { let b = 0; for (let i = 1; i < levels.length; i++) if (Math.abs(y - levels[i].y) < Math.abs(y - levels[b].y)) b = i; return b; };
  function canGo(nx, nz) {
    const r = rampAt(nx, nz);
    if (r) {
      if (nx < r.x0 + R * 0.7 || nx > r.x1 - R * 0.7) return null;
      const y = rampY(r, nz);
      if (Math.abs(y - st.y) >= 0.5) return null;
      if (st.ramp !== r) { const atA = Math.abs(nz - r.z0) < Math.abs(nz - r.z1); if ((r.dir > 0) !== atA) return null; }  // עולים רק בקצה ההתחלה
      return { r, y };
    }
    const lv = lvOfY(st.y);
    if (st.ramp && Math.abs(st.y - levels[lv].y) > 0.3) return null;
    return blockedLv(nx, nz, lv) ? null : { r: null, y: levels[lv].y };
  }
  function tryMove(nx, nz) { const g = canGo(nx, nz); if (!g) return false; st.x = nx; st.z = nz; st.y = g.y; st.ramp = g.r; st.lv = lvOfY(g.y); return true; }
  return {
    st, ramps, rampAt, camBlocked,
    /** מכשול שנוסף אחרי הבנייה (owner.js); hw שלילי = כבוי */
    addBox(b) { const h = Math.max(0.5, b.hw), q = Math.max(0.5, b.hd); boxes.push(b); add(b.x - h, b.z - q, b.x + h, b.z + q, { box: b }, b.lv || 0); },
    place(x, z, yaw, lv = null) { st.x = x; st.z = z; st.yaw = yaw; st.pitch = -0.04; st.eyeY = EYE; st.seated = false; const l = lv != null ? lv : 0; st.ramp = null; const r = lv == null ? rampAt(x, z) : null; if (r) { st.ramp = r; st.y = rampY(r, z); } else st.y = levels[l].y; st.lv = lvOfY(st.y); },
    step(fwd, side, run, turn, dt) {
      st.yaw += turn;
      const len = Math.hypot(fwd, side);
      if (st.seated && len > 0.01) { st.seated = false; for (let d = 0.1; d <= 1.6 && blockedLv(st.x, st.z, st.lv); d += 0.1) { st.x += Math.sin(st.yaw) * 0.1; st.z -= Math.cos(st.yaw) * 0.1; } }
      const sp = (run ? 5.2 : 2.3) * dt;
      if (len > 0.01) {
        const f = fwd / Math.max(1, len), s = side / Math.max(1, len);
        const dx = (Math.sin(st.yaw) * f + Math.cos(st.yaw) * s) * sp, dz = (-Math.cos(st.yaw) * f + Math.sin(st.yaw) * s) * sp;
        if (!tryMove(st.x + dx, st.z + dz)) { if (!tryMove(st.x + dx, st.z)) tryMove(st.x, st.z + dz); }
        st.speed = sp / dt;
      } else st.speed = 0;
      if (st.ramp && st.ramp.dir) tryMove(st.x, st.z + st.ramp.dir * 0.5 * dt);
      const target = st.seated ? 1.18 : EYE;
      st.eyeY += (target - st.eyeY) * Math.min(1, dt * 8);
    },
    look(dy, dp) { st.yaw += dy; st.pitch = Math.max(-1.2, Math.min(1.0, st.pitch + dp)); },
    sit(on = true) { st.seated = !!on; },
    blocked: (x, z, lv = null) => { const r = lv == null ? rampAt(x, z) : null; return r ? !canGo(x, z) : blockedLv(x, z, lv != null ? lv : st.lv); },
  };
}
