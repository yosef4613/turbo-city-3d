// הגוף של יוסף כשהוא דג: איפה הידיים, החכה והרשת. מרחב הדמות: Y למעלה, המבט אל ‎-Z, ימין ‎+X (כמו player/action_pose.js).
// R — מצב אחד קבוע ש-shore.js ממלא: elev (זווית החכה מעל האופק), yaw (לצדדים), grip (מקום יד ימין), crank (זווית ידית הסליל), show…
// אותו R מזיז את דגם החכה (rodTo), ולכן הידיים תמיד על הידית.
import { KL, KR, gripBar, putHand, aimHand, fingers } from '../player/animator.js';

export function createRig() {
  return { elev: 0.5, yaw: 0, gx: 0.12, gy: 1.02, gz: -0.34, reelK: 0, crank: 0, reelScale: 0, lean: 0, back: 0, show: 0, fishW: 0.2, fishH: 0.1, netK: 0, netP: 0, look: 0 };
}
// כיוון החכה במרחב הדמות
export function rodDir(R, o) {
  const c = Math.cos(R.elev);
  o.x = Math.sin(R.yaw) * c; o.y = Math.sin(R.elev); o.z = -Math.cos(R.yaw) * c;
  return o;
}
const d = { x: 0, y: 0, z: 0 };

export function fishingPose(R, p, e, t) {
  if (e <= 0.001) return;
  const br = Math.sin(t * 1.5) * 0.004, hold = e * (1 - R.show), net = R.netK * hold;
  // עמידה יציבה: רגל שמאל קדימה, משקל לפי המשיכה (back — נשענים אחורה מול הדג)
  p.lz -= 0.12 * e; p.rz += 0.13 * e; p.lx -= 0.03 * e; p.rx += 0.04 * e;
  p.hy -= (0.025 + 0.05 * R.back + 0.1 * net * R.netP) * e;
  p.hp += (0.02 - 0.12 * R.back + 0.3 * net * R.netP) * e; p.sp += (0.04 - 0.05 * R.back + 0.16 * net * R.netP) * e; p.hz += 0.06 * R.back * e;
  p.sy -= R.yaw * 0.18 * hold; p.cy -= R.yaw * 0.22 * hold; p.sr += R.lean * 0.06 * hold;
  p.hdp += (0.05 + R.look) * e; p.gzp -= 0.05 * e;
  if (hold > 0.01) {
    rodDir(R, d);
    const x = R.gx, y = R.gy + br, z = R.gz;
    // "למטה" ביחס לחכה — לשם עוטפות האצבעות, האגודל לאורך החכה
    const fx = Math.sin(R.yaw) * Math.sin(R.elev), fy = -Math.cos(R.elev), fz = -Math.cos(R.yaw) * Math.sin(R.elev);
    if (net < 0.5) gripBar(p, KR, hold, x, y, z, fx, fy, fz, d.x, d.y, d.z, 0.92, 0.35);
    if (net >= 0.5) { // הרשת ביד ימין, החכה עוברת לשמאל
      const q = R.netP, nx = 0.2, ny = 1.02 - 0.3 * q, nz = -0.42 - 0.08 * q, a = -0.12 - 0.95 * q, c = Math.cos(a), s = Math.sin(a);
      gripBar(p, KR, hold, nx, ny, nz, 0, -c, s, 0, s, -c, 0.92, 0.4);
      gripBar(p, KL, hold, x, y, z, fx, fy, fz, d.x, d.y, d.z, 0.92, -0.3);
    } else if (R.reelK > 0.02 && R.reelScale) { // יד שמאל על ידית הסליל
      const s = R.reelScale, r = 0.055 * s, cx = x - 0.07 * s - fx * 0, cy = y + fy * 0.075 * s + Math.cos(R.crank) * r * Math.abs(fz) - Math.sin(R.crank) * r * 0.5, cz = z + fz * 0.075 * s + Math.sin(R.crank) * r;
      putHand(p, KL, hold, cx - 0.03, cy, cz + 0.07, -0.35); aimHand(p, KL, hold, 0.35, -0.1, -0.93, 0.9, 0.05, 0.3); fingers(p, KL, hold, 0.8, 0.8, 0);
    } else { // יד שמאל על סוף הידית
      const h = -0.27; gripBar(p, KL, hold, x + d.x * h, y + d.y * h, z + d.z * h, fx, fy, fz, d.x, d.y, d.z, 0.92, -0.35);
    }
  }
  if (R.show > 0.01) { // הדג בשתי ידיים מול החזה, והחיוך למצלמה
    const s = e * R.show, w = R.fishW, y = 1.14 - R.fishH + br * 2, z = -0.4;
    for (let i = 0; i < 2; i++) { const K = i ? KR : KL, q = K.sx; putHand(p, K, s, q * (w + 0.02), y - 0.015, z + 0.09, q * 0.3); aimHand(p, K, s, -q * 0.5, 0.04, -0.86, -q * 0.12, 0.98, 0.1); fingers(p, K, s, 0.34, 0.45, 0); }
    p.cp -= 0.05 * s; p.hdp -= 0.06 * s; p.brw += 0.5 * s;
  }
}
