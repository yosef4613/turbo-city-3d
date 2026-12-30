// תנועות הידיים של יוסף בבית (r8-homelife): חותכים, בוחשים ואוכלים ליד השולחן. נקראות מ-player.setAction('custom', { pose }).
// המרחב של הדמות: ימין +X, למעלה +Y, קדימה ‎-Z, הרצפה ב-0. כמו ב-player/action_pose.js; כל מטרה כאן נמדדה מול המשטח (0.92) והשולחן (0.76).
import { KL, KR, putHand, aimHand, fingers } from '../../player/animator.js';

// איפה הסכין / הכף עכשיו (לחפץ שביד) — מתעדכן בתנוחה עצמה, ולכן תמיד צמוד ליד
export const TOOL = { x: 0, y: 1, z: -0.5, tilt: 0 };
export const live = { chop: 0, stir: 1, bite: 0 }; // chop — כמה הסכין למטה (0..1) · stir — קצב הבחישה · bite — 0 בצלחת, 1 בפה

export function chop(p, k, t) {
  const dn = live.chop, y = 1.075 - 0.085 * dn, x = 0.045 + 0.012 * Math.sin(t * 1.3);
  p.hp += 0.16 * k; p.sp += 0.12 * k; p.cp += 0.05 * k; p.hdp += 0.24 * k; p.gzp -= 0.12 * k; p.rz += 0.06 * k; p.lz -= 0.05 * k;
  putHand(p, KR, k, x + 0.05, y + 0.035, -0.37, 0.3); aimHand(p, KR, k, -0.25, -0.35, -0.9, -0.92, -0.3, 0.1); fingers(p, KR, k, 0.92, 0.8, 0);
  putHand(p, KL, k, -0.12, 1.005 + 0.004 * Math.sin(t * 2), -0.44, -0.28); aimHand(p, KL, k, 0.42, -0.5, -0.76, 0.5, -0.8, 0.2); fingers(p, KL, k, 0.62, 0.3, 0);
  TOOL.x = x; TOOL.y = y - 0.045; TOOL.z = -0.5; TOOL.tilt = -0.16 * (1 - dn);
}
export function stir(p, k, t) {
  const a = t * 3.1 * live.stir, r = 0.05, x = 0.05 + Math.cos(a) * r, z = -0.46 + Math.sin(a) * r * 0.8;
  p.hp += 0.09 * k; p.sp += 0.08 * k; p.hdp += 0.2 * k; p.gzp -= 0.1 * k; p.cr += 0.015 * Math.cos(a) * k; p.rz += 0.05 * k;
  putHand(p, KR, k, x + 0.045, 1.265, z + 0.075, 0.35); aimHand(p, KR, k, -0.3, -0.45, -0.84, -0.9, -0.2, 0.3); fingers(p, KR, k, 0.9, 0.75, 0);
  putHand(p, KL, k, -0.2, 1.0, -0.3, -0.45); aimHand(p, KL, k, 0.15, -0.2, -0.95, 0.2, -0.95, 0.1); fingers(p, KL, k, 0.35, 0.2, 0);
  TOOL.x = x; TOOL.y = 1.03; TOOL.z = z; TOOL.tilt = 0;
}
// יושבים: המזלג יורד לצלחת ועולה לפה, הראש יורד אליו ולועס
export function dine(p, k, t) {
  const up = live.bite, hy = p.hy, ym = hy + 0.545, yp = 0.86;
  const x = 0.13 - 0.095 * up, y = yp + (ym - yp) * up, z = -0.4 + 0.15 * up;
  putHand(p, KR, k, x + 0.03, y - 0.02, z + 0.07, 0.5); aimHand(p, KR, k, -0.45, 0.1 + 0.25 * up, -0.85, -0.5, -0.8 + 1.1 * up, 0.2); fingers(p, KR, k, 0.7, 0.75, 0);
  putHand(p, KL, k, -0.19, yp - 0.03, -0.33, -0.55); aimHand(p, KL, k, 0.3, -0.05, -0.95, 0.1, -0.99, 0); fingers(p, KL, k, 0.3, 0.2, 0);
  p.sp += (0.1 + 0.07 * (1 - up)) * k; p.hdp += (0.14 + 0.1 * up + 0.02 * Math.sin(t * 9) * (up < 0.4 ? 1 : 0)) * k; p.gzp -= 0.08 * k;
  TOOL.x = x; TOOL.y = y; TOOL.z = z; TOOL.tilt = up;
}
