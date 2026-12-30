// בית השחקן — איפה מצלמת הפנים יכולה להיות (r7-home). הכול לפי הגובה של הנקודה עצמה, ולכן נכון גם על המדרגות ומעל הפתח שלהן:
//   · קירות: בכל גובה (המעקה של המדרגות — לא חוסם). · רהיטים ודברים תלויים: מהתחתית (bot) עד הראש (top) — ארון, מקרר, אהיל, ארון עליון, משקוף.
//   · הרצפה והתקרה של הקומה; במהלך המדרגות — גובה המדרגה, ומעליו אין תקרה עד הקומה הבאה.
// מה שהמצלמה לא נכנסת אליו גם לא מסתיר את יוסף, ולכן בבית לא חותכים קירות ורהיטים (בלי רשת הנקודות).
const RW = 0.24, RB = 0.2, OVER = 0.3; // המרחק מקיר, מרהיט, וכמה מעל רהיט

export function createCam8(I) {
  const levelOf = (y) => { let f = 0; for (let k = 1; k < I.nf; k++) if (y >= I.floors[k].y0 - 0.02) f = k; return f; };
  const inF = (q, x, z, m) => x > Math.min(q.x0, q.x1) + m && x < Math.max(q.x0, q.x1) - m && z > Math.min(q.z0, q.z1) + m && z < Math.max(q.z0, q.z1) - m;
  const stepH = (q, z) => { const a = Math.min(q.z0, q.z1), k = (z - a) / Math.abs(q.z1 - q.z0); return q.y0 + q.rise * (q.up === 'N' ? 1 - k : k); };
  function block(x, z, y) {
    const L = I.floors[levelOf(y)];
    for (const s of L.segs) {
      if (s[5] === 'rail') continue;
      const dx = s[2] - s[0], dz = s[3] - s[1], u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1e-9))), px = s[0] + dx * u - x, pz = s[1] + dz * u - z, r = RW + s[4];
      if (px * px + pz * pz < r * r) return true;
    }
    for (const b of L.cam) {
      if (y > b.top + OVER || y < b.bot - 0.12) continue;
      const qx = Math.max(Math.abs(x - b.x) - b.hw, 0), qz = Math.max(Math.abs(z - b.z) - b.hd, 0);
      if (qx * qx + qz * qz < RB * RB) return true;
    }
    return false;
  }
  function ceiling(x, z, y) {
    const f = levelOf(y);
    for (const q of I.flights) if (q.f === f && inF(q, x, z, 0.14)) return I.floors[f + 1].yc;
    return I.floors[f].yc;
  }
  function floor(x, z, y) {
    const f = levelOf(y);
    for (const q of I.flights) if ((q.f === f && inF(q, x, z, -0.12)) || (q.f === f - 1 && inF(q, x, z, 0.14))) return stepH(q, z);
    return I.floors[f].y0;
  }
  return { block, ceiling, floor };
}
