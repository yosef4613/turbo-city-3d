// שירותי הקרקע — ההרכבה: אילו חלקים נעים יש לכל כלי ואיפה הם יושבים (מטרים, במערכת של הכלי). קוד טהור.
//   rig(kind, a, put) — a: { ramp, lift, box, doors (0–1), up (מטרים: כמה התא עולה), sill, bz (מקום התא), ang (זווית המסוע), top (גובה הדלת) }
//   put(part, x, y, z, pitch, sx, sy, sz) — כל חלק; beam(part…) למספריים: put('scissor', …)
import { VEH } from './plan.js';
import { BUS_DOORS, DIM } from './models.js';

const X = 2.6;
/** זוג מספריים מגובה y0 לגובה y0+h: שתי קורות מוצלבות בכל צד */
function scissors(put, x, z, y0, h, span, wide = 1) { if (h < 0.06) return; const len = Math.hypot(span, h), th = Math.atan2(span, h); for (const sd of [-1, 1]) for (const d of [-1, 1]) put('scissor', sd * x, y0, z - d * span / 2, d * th, wide, len, wide); }

export function rig(kind, a, put) {
  if (kind === 'belt') put('ramp', 0, 0.95, VEH.belt.L / 2 - 0.2, (a.ang || 0) + 0.035);
  else if (kind === 'cater' || kind === 'clean') { put(kind === 'cater' ? 'box' : 'cbox', 0, 1.13 + (a.up || 0), a.bz != null ? a.bz : 0.95, 0); scissors(put, 0.92, 0.7, 1.1, a.up || 0, X); }
  else if (kind === 'stairs') {
    const top = a.top || 2.6, yTop = 0.6 + (Math.max(1.2, top - 0.05) - 0.6) * (0.35 + 0.65 * (a.lift || 0));
    put('flight', 0, 0.45, VEH.stairs.L / 2 - 0.4, 0, 1, (yTop - 0.45) / 0.94, (VEH.stairs.L - 0.1) / 5.85);
  } else if (kind === 'lav') put('lavlift', 0, 0.68 + (a.lift || 0) * 0.75, DIM.lav.L / 2 - 0.47, 0);
  else if (kind === 'loader') {
    const F = -DIM.loader.L / 2, lo = 0.78, s = Math.max(lo, (a.sill || 2.4) - 0.2), yb = lo + (s - lo) * (a.ramp || 0), yd = lo + (s - lo) * (a.lift || 0), u = a.box || 0;
    put('bridge', 0, yb, F + 1.3, 0); put('deck', 0, yd, F + 2.62 + 3.05, 0);
    scissors(put, 1.15, F + 1.45, 0.66, yb - 0.66, 1.9, 1.3); scissors(put, 1.25, F + 5.5, 0.66, yd - 0.66, 4.2, 1.5);
    if (u > 0 && u < 1) put('uld', 0.1, (u < 0.45 ? yd : yb) + 0.23, F + 7.6 - u * 9.2, 0);   // המכולה: מהמשטח, דרך הגשר, אל הבטן
  } else if (kind === 'crew') { const k = a.doors || 0; put('cdoor', DIM.crew.W / 2 + Math.min(1, k * 6) * 0.07, 0, DIM.crew.L * -0.5 + 2.68 + k * 1.24, 0); }
  else if (kind === 'bus') { const k = a.doors || 0; for (const z of BUS_DOORS) for (const e of [-1, 1]) put('leaf', -VEH.bus.W / 2 - 0.03 - Math.min(1, k * 5) * 0.04, 0, z + e * (0.35 + k * 0.62), 0); }
}
