// בית השחקן — ההליכה בפנים במבט עיניים: בכל קומה — הרצפות של החדרים (ומרפסות), קירות (קטעים עם עובי), רהיטים (מלבנים),
// והמדרגות: המהלך והחור שמעליו חסומים להליכה; עולים ויורדים ב-E ליד המדרגות — אנימציה של טיפוס לאורך המהלך
// (כמו "F: עלייה/ירידה" במשחק הקודם, HIN.K.stairs), ואז ממשיכים ללכת בקומה השנייה.
import { pointIn } from '../geom.js';
import { EYE } from '../walker.js';

const R = 0.26, HOLE = -0.18;

export function createWalker8(I) {
  const st = { f: 0, x: 0, z: 0, h: I.hb, yaw: 0, pitch: -0.05, eyeY: I.hb + EYE, speed: 0, climb: null };
  const F = (f) => I.floors[f];
  const inRect = (x, z, r, m = 0) => x > Math.min(r[0][0], r[1][0]) - m && x < Math.max(r[0][0], r[1][0]) + m && z > Math.min(r[0][1], r[1][1]) - m && z < Math.max(r[0][1], r[1][1]) + m;
  const flightRect = (q) => [[q.x0, q.z0], [q.x1, q.z1]];

  function free(f, x, z) {
    const L = F(f);
    if (!L) return false;
    let inside = false;
    for (const r of L.rooms) if (pointIn(x, z, r.poly) && !(r.holes.length && pointIn(x, z, r.holes[0]))) { inside = true; break; }
    if (!inside) return false;
    // שוליים מקירות החדר (בלי לצאת מהמצולע ברדיוס הגוף)
    for (const [dx, dz] of [[R, 0], [-R, 0], [0, R], [0, -R]]) { let ok = false; for (const r of L.rooms) if (pointIn(x + dx, z + dz, r.poly)) { ok = true; break; } if (!ok) return false; }
    // חור המדרגות: עומדים גם צמוד לשפה (הכתף מעל המעקה). עם רדיוס הגוף המלא המעבר בין החור לקיר היה ברוחב אפס,
    // וחדרים שלמים והמרפסת לא היו נגישים (רמות 2–8)
    if (L.hole && inRect(x, z, L.hole, HOLE)) return false;
    for (const q of I.flights) if (q.f === f && inRect(x, z, flightRect(q), R * 0.6)) return false;
    for (const s of L.segs) {
      const [ax, az, bx, bz, t] = s;
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
      let u = ((x - ax) * dx + (z - az) * dz) / L2; u = Math.max(0, Math.min(1, u));
      if (Math.hypot(x - ax - dx * u, z - az - dz * u) < R + t) return false;
    }
    for (const b of L.boxes) {
      const qx = Math.max(Math.abs(x - b.x) - b.hw, 0), qz = Math.max(Math.abs(z - b.z) - b.hd, 0);
      if (Math.hypot(qx, qz) < R * 0.9) return false;
    }
    return true;
  }
  // הנקודה הפנויה הקרובה (ספירלה)
  function nearestFree(f, x, z) {
    if (free(f, x, z)) return [x, z];
    for (let k = 1; k < 20; k++) for (let a = 0; a < 16; a++) {
      const X = x + Math.cos((a / 16) * Math.PI * 2) * k * 0.12, Z = z + Math.sin((a / 16) * Math.PI * 2) * k * 0.12;
      if (free(f, X, Z)) return [X, Z];
    }
    return null;
  }
  // מהלך המדרגות הקרוב (למטה: מהקומה הזו למעלה; למעלה: מהקומה הזו למטה) ונקודות ההתחלה והסוף
  function stairsNear(maxD = 1.6) {
    let best = null;
    for (const q of I.flights) {
      for (const dir of ['up', 'down']) {
        if (dir === 'up' && q.f !== st.f) continue;
        if (dir === 'down' && q.f !== st.f - 1) continue;
        const cx = (q.x0 + q.x1) / 2;
        const zLo = q.up === 'N' ? Math.max(q.z0, q.z1) : Math.min(q.z0, q.z1); // תחתית המהלך
        const zHi = q.up === 'N' ? Math.min(q.z0, q.z1) : Math.max(q.z0, q.z1); // ראש המהלך
        const sg = q.up === 'N' ? 1 : -1; // כיוון ה-z מהמהלך החוצה בתחתית
        const pBot = nearestFree(q.f, cx, zLo + sg * 0.5), pTop = nearestFree(q.f + 1, cx, zHi - sg * 0.5);
        if (!pBot || !pTop) continue;
        const here = dir === 'up' ? pBot : pTop;
        const d = Math.hypot(st.x - here[0], st.z - here[1]);
        if (d < maxD && (!best || d < best.d)) best = { d, dir, q, pBot, pTop, zLo, zHi, cx };
      }
    }
    return best;
  }
  return {
    st,
    place(x, z, f, yaw) {
      st.f = f; const p = nearestFree(f, x, z) || [x, z];
      st.x = p[0]; st.z = p[1]; st.h = I.floors[f].y0; st.yaw = yaw ?? st.yaw; st.pitch = -0.05; st.eyeY = st.h + EYE; st.climb = null;
    },
    free, nearestFree, stairsNear,
    // עלייה / ירידה: אנימציה לאורך המהלך (sec שניות)
    climb(s, sec = 1.4) {
      if (!s) return false;
      st.climb = { s, t: 0, sec };
      return true;
    },
    step(fwd, side, run, turn, dt) {
      st.yaw += turn;
      if (st.climb) {
        const c = st.climb; c.t += dt;
        const k = Math.min(1, c.t / c.sec), e = k * k * (3 - 2 * k);
        const q = c.s.q;
        const a = c.s.dir === 'up' ? [c.s.pBot[0], c.s.pBot[1], q.y0] : [c.s.pTop[0], c.s.pTop[1], q.y0 + q.rise];
        const b = c.s.dir === 'up' ? [c.s.pTop[0], c.s.pTop[1], q.y0 + q.rise] : [c.s.pBot[0], c.s.pBot[1], q.y0];
        // דרך מרכז המהלך: תחתית → ראש
        const mid1 = [c.s.cx, c.s.dir === 'up' ? c.s.zLo : c.s.zHi], mid2 = [c.s.cx, c.s.dir === 'up' ? c.s.zHi : c.s.zLo];
        let x, z;
        if (e < 0.15) { const u = e / 0.15; x = a[0] + (mid1[0] - a[0]) * u; z = a[1] + (mid1[1] - a[1]) * u; }
        else if (e < 0.85) { const u = (e - 0.15) / 0.7; x = mid1[0] + (mid2[0] - mid1[0]) * u; z = mid1[1] + (mid2[1] - mid1[1]) * u; }
        else { const u = (e - 0.85) / 0.15; x = mid2[0] + (b[0] - mid2[0]) * u; z = mid2[1] + (b[1] - mid2[1]) * u; }
        const hu = Math.min(1, Math.max(0, (e - 0.12) / 0.76));
        st.x = x; st.z = z; st.h = a[2] + (b[2] - a[2]) * hu;
        st.yaw = Math.atan2(mid2[0] - mid1[0], -(mid2[1] - mid1[1]));
        st.eyeY = st.h + EYE;
        if (k >= 1) { st.f = c.s.dir === 'up' ? q.f + 1 : q.f; st.h = I.floors[st.f].y0; st.climb = null; }
        return;
      }
      const sp = (run ? 3.0 : 1.6) * dt;
      const len = Math.hypot(fwd, side);
      if (len > 0.01) {
        const f = fwd / Math.max(1, len), s = side / Math.max(1, len);
        const dx = (Math.sin(st.yaw) * f + Math.cos(st.yaw) * s) * sp;
        const dz = (-Math.cos(st.yaw) * f + Math.sin(st.yaw) * s) * sp;
        const tryMove = (nx, nz) => { if (!free(st.f, nx, nz)) return false; st.x = nx; st.z = nz; return true; };
        if (!tryMove(st.x + dx, st.z + dz)) { if (!tryMove(st.x + dx, st.z)) tryMove(st.x, st.z + dz); }
        st.speed = sp / dt;
      } else st.speed = 0;
      st.h = I.floors[st.f].y0;
      st.eyeY += (st.h + EYE - st.eyeY) * Math.min(1, dt * 12);
    },
    look(dyaw, dpitch) { st.yaw += dyaw; st.pitch = Math.max(-1.2, Math.min(1.0, st.pitch + dpitch)); },
  };
}
