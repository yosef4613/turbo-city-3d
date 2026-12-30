// הגוף של יוסף כשהוא דג: איפה הידיים, החכה והרשת. מרחב הדמות: Y למעלה, המבט אל ‎-Z, ימין ‎+X (כמו player/action_pose.js).
// R — מצב אחד קבוע ש-shore.js ממלא: elev (זווית החכה מעל האופק), yaw (לצדדים), grip (מקום יד ימין), crank (זווית ידית הסליל), show…
// אותו R מזיז את דגם החכה (rodTo), ולכן הידיים תמיד על הידית.
import { KL, KR, gripBar, putHand, aimHand, fingers } from '../player/animator.js';

export function createRig() {
  return { elev: 0.5, yaw: 0, gx: 0.12, gy: 1.02, gz: -0.34, reelK: 0, crank: 0, reelScale: 0, lean: 0, back: 0, show: 0, fishK: 1, fx: 0, fy: 1.14, fz: -0.4, h0x: 0, h0y: 1, h1x: 0, h1y: 1, fishW: 0.2, fishH: 0.1, netK: 0, netP: 0, look: 0 };
}
// כיוון החכה במרחב הדמות
export function rodDir(R, o) {
  const c = Math.cos(R.elev);
  o.x = Math.sin(R.yaw) * c; o.y = Math.sin(R.elev); o.z = -Math.cos(R.yaw) * c;
  return o;
}
const d = { x: 0, y: 0, z: 0 };
// איפה הדג המוצג ואיפה כפות הידיים (מרחב הדמות), לפי הגודל והצורה שלו (מכונה 86). נקרא בכל פריים של ההצגה; משותף ליבשה ולסירה.
//   עד 45 ס"מ — על כף יד אחת (ימין) · עד 1.2 מ' — שתי ידיים מתחת לבטן · יותר — נמוך וקרוב לגוף, נשענים אחורה.
//   מ-1.6 מ' ודג עבה (טונה, דג חרב) — כבד מדי להרים: הוא מונח על משענת בגובה rest (הסיפון, או שפת הסירה), ויוסף כורע מאחוריו עם הידיים על הגב.
// המרחק מהגוף לפי עובי הדג, כך שהוא לא נכנס לחולצה; כל כף נוגעת בבטן בדיוק במקום שלה (fish.under).
// out: ‏{ x, y, z, yaw, pitch, roll } — מקום ה-group של הדג; ‏yaw=π/2: הראש לשמאל של יוסף, הצד לצופה
export function fishPlace(R, fish, out, rest = 0) {
  const L = fish.len, tall = fish.girth.up + fish.girth.down, k = L < 0.45 ? 0 : L < 1.2 ? 1 : L >= 1.6 && (tall > 0.38 || fish.balance > 0) ? 3 : 2, side = fish.girth.side * (1 + 0.62 * (fish.puff || 0)), tilt = fish.flat ? -1.05 : 0;
  const deep = fish.flat ? fish.girth.side * 0.72 : 0; // דג שטוח מוטה: הצד הרחב שלו יורד אל הידיים
  R.fishK = k; R.fz = -(0.215 + (k === 2 ? -0.02 : 0.07) + side * Math.cos(tilt)) - (k === 0 ? 0.08 : 0);
  if (k === 3) {
    const b = fish.balance || 0, w = 0.33, v = 0.2; R.fx = -b; R.fz = -(0.38 + side); R.fy = rest + fish.girth.down + 0.015;
    R.h0x = -w; R.h1x = v; R.h0y = R.fy + fish.over(-w + b) * 0.93; R.h1y = R.fy + fish.over(v + b) * 0.93;
  } else if (k === 0) {
    const x = 0.12, u = Math.max(fish.under(0), deep); R.fx = x; R.fy = 1.13 + u; R.h1x = x; R.h1y = R.fy - u;
  } else {
    const w = k === 2 ? Math.min(0.34, 0.2 + L * 0.06) : Math.min(0.27, 0.05 + L * 0.21), b = fish.balance || 0; // ראש לשמאל: ‎z של הדג = x של יוסף
    // דג גבוה — נמוך יותר, שלא יסתיר את הפנים
    const a = Math.max(fish.under(-w + b), deep), c = Math.max(fish.under(w + b), deep), m = Math.max(a, c, 0.02);
    R.fx = -b; R.fy = Math.max(1.0, Math.min(k === 2 ? 1.04 : 1.09, 1.42 - 1.2 * (fish.girth.up + m))) + m; R.h0x = -w; R.h0y = R.fy - a; R.h1x = w; R.h1y = R.fy - c;
  }
  out.x = R.fx; out.y = R.fy; out.z = R.fz; out.yaw = Math.PI / 2; out.pitch = 0; out.roll = tilt;
  return out;
}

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
  if (R.show > 0.01) { // מציג את הדג (fishPlace), והחיוך למצלמה
    const s = e * R.show, one = R.fishK === 0, big = R.fishK === 2, down = R.fishK === 3;
    if (down) { // כורע על ברך ימין מאחורי הדג, שתי הידיים מונחות על הגב, הפנים מעליו
      const low = Math.max(0, Math.min(0.4, 0.8 - (R.h0y + R.h1y) / 2)); // דג על הסיפון — נרכנים אליו; על שפת הסירה — כמעט זקופים
      p.hy -= 0.4 * s; p.hp += (0.12 + 0.75 * low) * s; p.sp += (0.05 + 0.5 * low) * s; p.cp += 0.35 * low * s; p.hdp -= 0.9 * low * s; p.hz += 0.1 * s; p.lz += 0.03 * s; p.lx -= 0.05 * s; p.rz += 0.3 * s; p.ry += 0.07 * s; p.rp -= 0.95 * s;
      for (let i = 0; i < 2; i++) { const K = i ? KR : KL, q = K.sx, fx = -q * 0.3, fz = -0.95; putHand(p, K, s, (i ? R.h1x : R.h0x) - fx * 0.07, (i ? R.h1y : R.h0y) + 0.035, R.fz + 0.05 - fz * 0.07, q * 0.35); aimHand(p, K, s, fx, -0.12, fz, 0, -0.98, -0.12); fingers(p, K, s, 0.22, 0.3, 0); }
    }
    for (let i = down ? 2 : one ? 1 : 0; i < 2; i++) {
      const K = i ? KR : KL, q = K.sx, cx = i ? R.h1x : R.h0x, cy = (i ? R.h1y : R.h0y) + br * 2, fx = -q * (one ? 0.3 : 0.42), fz = -Math.sqrt(1 - fx * fx); // הכף למעלה, האצבעות קדימה ופנימה
      putHand(p, K, s, cx - fx * 0.078, cy - 0.03, R.fz - fz * 0.078, q * (big ? 0.15 : 0.3)); aimHand(p, K, s, fx, 0.06, fz, -q * 0.1, 0.99, 0.08); fingers(p, K, s, 0.3, one ? 0.6 : 0.45, 0);
    }
    if (one) { putHand(p, KL, s, -0.27, 0.93, -0.02, -0.9); aimHand(p, KL, s, 0.75, -0.2, -0.6, 0.7, 0.1, 0.65); fingers(p, KL, s, 0.45, 0.4, 0); } // שמאל על המותן
    if (big) { p.hy -= 0.045 * s; p.hp -= 0.05 * s; p.sp -= 0.06 * s; p.hz += 0.03 * s; p.lx -= 0.05 * s; p.rx += 0.05 * s; }
    p.cp -= 0.05 * s; p.hdp -= 0.06 * s; p.brw += 0.5 * s;
  }
}
