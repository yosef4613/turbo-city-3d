// מחוות בשם — אותם שמות לדמויות הסיפור (npc.gesture) וליוסף (player.gesture): תנועה קצרה וברורה מעל העמידה / הישיבה.
// המטרות של הידיים יחסית לגובה האגן, כך שזה עובד בעמידה ובישיבה. e — משקל 0..1 (מוחלק), u — זמן מתחילת המחווה.
import { KL, KR, putHand, aimHand, fingers, gripBar } from './animator.js';
import { fidgetPose } from './motion.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const GESTURES = ['brace', 'watch', 'thanks', 'nod', 'shake', 'shrug', 'think', 'count', 'open', 'beckon', 'give', 'clasp', 'take', 'hold', 'spy', 'lift', 'work', 'connect', 'conduct'];
// מנצח (מרדכי בהופעה): b — באיזו פעימה נמצאים, big — גודל התנועה 0..1, n — פעימות בתיבה. מתעדכן מבחוץ (npc.conduct)
export const CONDUCT = { b: 0, big: 0.5, n: 4 };
const BEATS = { 3: [[0.17, 0.2], [0.4, 0.34], [0.24, 0.62]], 4: [[0.17, 0.2], [0.06, 0.32], [0.42, 0.34], [0.24, 0.64]] };
export const isGesture = (k) => GESTURES.indexOf(k) >= 0;
// מחוות שזזות עם כל הגוף — הראש והידיים תפוסים (המבט חלש יותר)
export const LOOKS_DOWN = { watch: 1, lift: 1, work: 1, connect: 1, count: 1 };

export function gesturePose(p, kind, e, u, belly = 0) {
  if (e <= 0.001) return;
  const hy = p.hy, sit = hy < 0.7 ? 1 : 0, st = 1 - sit, bz = -0.06 * belly, lean = p.hp + p.sp + p.cp;
  switch (kind) {
    case 'brace': { // נאחז: שתי הידיים קדימה וקצת למעלה (ידית / לוח המחוונים), הגב נצמד לאחור
      const j = Math.sin(u * 23) * 0.006;
      for (let i = 0; i < 2; i++) { const K = i ? KR : KL; putHand(p, K, e, K.sx * 0.2, hy + 0.36 + (i ? -j : j), -0.4, K.sx * 0.25); aimHand(p, K, e, -K.sx * 0.1, 0.25, -1, 0, -1, -0.25); fingers(p, K, e, 0.75, 0.6, 0); }
      p.cp -= 0.08 * e; p.hdp += 0.06 * e; p.brw += 0.7 * e;
      break;
    }
    case 'watch': fidgetPose(p, 'watch', e, u, belly); break;
    case 'thanks': // יד ימין על הלב, הנהון קטן
      putHand(p, KR, e, -0.055, hy + 0.335, -0.165 + bz - lean * 0.33, 0.4);
      aimHand(p, KR, e, -0.86, 0.42, 0.05, -0.1, 0.05, 1); fingers(p, KR, e, 0.12, 0.2, 0);
      p.hdp += (0.1 + 0.08 * Math.max(0, Math.sin(u * 5))) * e; p.cp += 0.06 * e;
      break;
    case 'nod': { // כן: שני הנהונים ברורים ואז רגוע
      const a = Math.max(0, Math.sin(u * 7.5 - 0.4)) * (1 - 0.6 * smooth(1.4, 2.4, u));
      p.hdp += 0.2 * a * e; p.np += 0.07 * a * e; p.cp += 0.015 * a * e; p.brw += 0.25 * e;
      break;
    }
    case 'shake': { // לא: הראש מצד לצד
      const a = Math.sin(u * 8.5) * (1 - 0.5 * smooth(1.4, 2.6, u));
      p.hdy += 0.25 * a * e; p.ny += 0.09 * a * e; p.hdp += 0.05 * e; p.brw -= 0.45 * e; p.gzy -= 0.2 * a * e;
      break;
    }
    case 'shrug': { // מושך בכתפיים: כפות נפתחות לצדדים, המרפקים צמודים, הראש נוטה
      const a = 0.75 + 0.25 * Math.cos(u * 2.2);
      for (let i = 0; i < 2; i++) { const K = i ? KR : KL, s = K.sx; putHand(p, K, e, s * 0.33, hy + 0.2 + 0.05 * a, -0.2 + bz, -s * 0.2); aimHand(p, K, e, s * 0.75, 0.15, -0.62, -s * 0.15, 0.97, -0.15); fingers(p, K, e, 0.1, 0.02, 0); }
      p.hdr += 0.12 * e; p.np += 0.05 * a * e; p.hdp -= 0.02 * e; p.cp -= 0.02 * e; p.brw += 0.8 * e;
      break;
    }
    case 'think': { // יד ימין לסנטר, שמאל תומכת במרפק
      const m = Math.sin(u * 0.9) * 0.006;
      putHand(p, KL, e, 0.045, hy + 0.19, -0.23 + bz, -0.1); aimHand(p, KL, e, 0.95, 0.05, -0.05, 0, 0.6, 0.8); fingers(p, KL, e, 0.45, 0.3, 0);
      putHand(p, KR, e, 0.05, hy + 0.5 + m, -0.205 - lean * 0.45, -0.1); aimHand(p, KR, e, -0.35, 0.88, 0.32, -0.35, -0.3, 0.88); fingers(p, KR, e, 0.7, 0.35, 0.6);
      p.hdp += 0.1 * e; p.hdr -= 0.06 * e; p.gzp += 0.1 * Math.sin(u * 0.7) * e; p.gzy += 0.18 * Math.sin(u * 0.45) * e; p.brw -= 0.3 * e;
      break;
    }
    case 'count': { // האצבע של ימין עוברת על אצבעות שמאל, אחת אחת
      const n = Math.min(4, Math.floor(u / 0.55)), f = clamp((u / 0.55) % 1, 0, 1), up = Math.sin(Math.PI * f) * 0.045;
      putHand(p, KL, e, -0.07, hy + 0.17, -0.31 + bz, -0.1); aimHand(p, KL, e, 0.42, 0.12, -0.9, 0.1, 0.95, 0.2); fingers(p, KL, e, 0.12, 0.1, 0);
      putHand(p, KR, e, 0.085 - 0.012 * n, hy + 0.27 + up, -0.33 - 0.012 * n + bz, 0.1); aimHand(p, KR, e, -0.62, -0.62, -0.48, -0.4, -0.35, 0.85); fingers(p, KR, e, 0.88, 0.6, 1);
      p.hdp += 0.12 * e; p.gzp -= 0.12 * e;
      break;
    }
    case 'open': { // פורש ידיים, כפות למעלה
      const g = smooth(0, 0.7, u);
      for (let i = 0; i < 2; i++) { const K = i ? KR : KL, s = K.sx; putHand(p, K, e, s * (0.2 + 0.17 * g), hy + 0.14 + 0.06 * g, -0.33 + 0.04 * g + bz, s * 0.1); aimHand(p, K, e, s * (0.3 + 0.4 * g), 0.18, -0.8, -s * 0.25, 0.93, -0.2); fingers(p, K, e, 0.1, 0.02, 0); }
      p.cp -= 0.03 * e; p.brw += 0.4 * e;
      break;
    }
    case 'beckon': { // בוא הנה: יד ימין מושטת, כף אל הגוף, האצבעות נאספות
      const a = 0.5 - 0.5 * Math.cos(u * 6.2);
      putHand(p, KR, e, 0.2 - 0.02 * a, hy + 0.36 + 0.03 * a, -0.42 + 0.09 * a, 0.2);
      aimHand(p, KR, e, -0.12, 0.35 + 0.75 * a, -0.95 + 0.7 * a, -0.15, 0.85 - 0.5 * a, 0.45 + 0.4 * a); fingers(p, KR, e, 0.08 + 0.6 * a, 0.2, 0);
      p.hdp += 0.05 * a * e; p.brw += 0.35 * e; p.cy += 0.05 * e;
      break;
    }
    case 'give': // מושיט ביד ימין, הגוף מעט קדימה
      putHand(p, KR, e, 0.13, hy + 0.13, -0.49, 0.05); aimHand(p, KR, e, -0.1, 0.06, -1, -0.1, 0.99, 0.06); fingers(p, KR, e, 0.34, 0.4, 0);
      p.sp += 0.07 * e; p.hp += 0.04 * e * st; p.cy += 0.14 * e; p.hdy -= 0.1 * e; p.hdp += 0.03 * e;
      break;
    case 'clasp': // מניח שתי ידיים על הידיים של מי שיושב מולו ("תחזיק לו את היד")
      for (let i = 0; i < 2; i++) { const K = i ? KR : KL, s = K.sx; putHand(p, K, e, s * 0.12, hy + 0.02, -0.52, s * 0.1); aimHand(p, K, e, -s * 0.12, -0.12, -1, 0, -0.99, 0.12); fingers(p, K, e, 0.42, 0.4, 0); }
      p.sp += 0.12 * e; p.hp += 0.06 * e * st; p.hdp += 0.1 * e;
      break;
    case 'take': { // מקבל: שתי הידיים קדימה עם כפות למעלה, ואז מביאות אל הגוף
      const g = smooth(0.7, 1.4, u);
      for (let i = 0; i < 2; i++) { const K = i ? KR : KL, s = K.sx; putHand(p, K, e, s * (0.11 + 0.03 * g), hy + 0.12 + 0.03 * g, -0.45 + 0.15 * g + bz * g, s * 0.1); aimHand(p, K, e, -s * 0.12, 0.05, -1, -s * 0.3, 0.95, 0); fingers(p, K, e, 0.18 + 0.34 * g, 0.1 + 0.4 * g, 0); }
      p.sp += 0.1 * (1 - g) * e; p.hdp += 0.1 * e; p.gzp -= 0.08 * e;
      break;
    }
    case 'spy': // שתי הידיים מחזיקות משקפת מול העיניים
      for (let i = 0; i < 2; i++) { const K = i ? KR : KL, s = K.sx; putHand(p, K, e, s * 0.085, hy + 0.6, -0.235 - lean * 0.45, s * 0.42); aimHand(p, K, e, -s * 0.55, 0.62, -0.5, -s * 0.8, -0.2, 0.3); fingers(p, K, e, 0.7, 0.6, 0); }
      p.hdp -= 0.02 * e; p.brw -= 0.25 * e;
      break;
    case 'hold': // מחזיק ארגז מול הבטן, כפות למעלה (missions/actions/real.js שם אותו שם)
      for (let i = 0; i < 2; i++) { const K = i ? KR : KL, s = K.sx; putHand(p, K, e, s * 0.13, hy + 0.0, -0.34 + bz, s * 0.12); aimHand(p, K, e, -s * 0.12, 0.05, -1, -s * 0.1, 0.99, 0.05); fingers(p, K, e, 0.3, 0.35, 0); }
      break;
    case 'lift': { // מתכופף, אוחז בשתי ידיים, ומרים אל הבטן
      const dn = smooth(0, 0.55, u) * (1 - smooth(0.85, 1.75, u)) * st, y = hy + 0.05 - 0.02 * dn;
      p.hy -= 0.3 * dn * e; p.hp += 0.62 * dn * e; p.sp += 0.24 * dn * e; p.cp += (0.08 * dn - 0.05 * (1 - dn)) * e; p.hz += 0.12 * dn * e; p.hdp -= 0.18 * dn * e;
      for (let i = 0; i < 2; i++) { const K = i ? KR : KL, s = K.sx; putHand(p, K, e, s * 0.2, y - 0.62 * dn, -0.32 - 0.1 * dn + bz * (1 - dn), s * 0.2); aimHand(p, K, e, -s * 0.18, -0.3 - 0.35 * dn, -0.9, -s * 0.86, 0.5, 0); fingers(p, K, e, 0.5, 0.35, 0); }
      break;
    }
    case 'work': { // ידיים עובדות מולו: שמאל מחזיקה, ימין מהדקת
      const c = u * 3.4, a = Math.sin(c);
      p.hp += 0.13 * e * st; p.sp += 0.12 * e; p.cp += 0.05 * e; p.hdp += 0.14 * e; p.gzp -= 0.1 * e; p.sy += 0.03 * a * e;
      gripBar(p, KL, e, -0.12, hy + 0.09, -0.47, 0.12, -0.1, -0.985, 0.1, 0.99, 0, 0.8, -0.25);
      putHand(p, KR, e, 0.12 + 0.035 * Math.cos(c), hy + 0.09 + 0.045 * a, -0.39 - 0.012 * a, 0.35);
      aimHand(p, KR, e, -0.2, -0.05 - 0.25 * a, -0.95, -0.8, -0.55 * (1 - 0.6 * a), 0.1); fingers(p, KR, e, 0.78, 0.85, 0);
      break;
    }
    case 'connect': { // מחבר כבל / צינור: שתי הידיים על אותו קו, ימין דוחפת פנימה ומסובבת חצי סיבוב
      const q = (u % 2.4) / 2.4, push = smooth(0.12, 0.4, q) * (1 - smooth(0.82, 1, q)), tw = smooth(0.42, 0.72, q) * (1 - smooth(0.85, 1, q));
      p.hp += 0.12 * e * st; p.sp += (0.12 + 0.04 * push) * e; p.cp += 0.05 * e; p.hdp += 0.13 * e; p.gzp -= 0.08 * e; p.cy += 0.06 * push * e;
      gripBar(p, KL, e, -0.045, hy + 0.13, -0.5, 0.62, -0.1, -0.78, 0.1, 0.99, 0, 0.8, -0.3);
      const z = -0.36 - 0.08 * push, ca = Math.cos(1.1 * tw), sa = Math.sin(1.1 * tw);
      putHand(p, KR, e, 0.075, hy + 0.13, z, 0.3); aimHand(p, KR, e, -0.25, 0.02, -0.97, -ca, -sa, 0.2); fingers(p, KR, e, 0.7, 0.85, 0);
      break;
    }
    case 'conduct': { // תבנית הניצוח: למטה, פנימה, החוצה, למעלה; יד שמאל במראה, ובמשפטים גדולים נפתחת אל המקהלה
      const P = BEATS[CONDUCT.n] || BEATS[4], n = P.length, b = ((CONDUCT.b % n) + n) % n, i = Math.floor(b), f = b - i, A = P[i], B = P[(i + 1) % n];
      const g = smooth(0.25, 0.95, f), big = 0.55 + 0.6 * CONDUCT.big, hop = Math.sin(Math.PI * clamp(f / 0.6, 0, 1)) * 0.07;
      const x = (A[0] + (B[0] - A[0]) * g) * (0.75 + 0.35 * big), y = 0.34 + (A[1] + (B[1] - A[1]) * g + hop - 0.34) * big, dip = Math.max(0, 1 - f * 3) * (i === 0 ? 1 : 0.35);
      putHand(p, KR, e, 0.08 + x, hy + 0.06 + y, -0.43 + bz, 0.3); aimHand(p, KR, e, -0.15, 0.4, -0.9, -0.35, -0.9, -0.2); fingers(p, KR, e, 0.55, 0.45, 0.9);
      const lift = CONDUCT.big > 0.7 ? 0.1 + 0.08 * Math.sin(CONDUCT.b * 0.8) : 0;
      putHand(p, KL, e, -0.1 - x * 0.95, hy + 0.05 + y * 0.92 + lift, -0.42 + bz, -0.3); aimHand(p, KL, e, 0.15, 0.55, -0.8, 0.2, lift ? 0.8 : -0.8, -0.3); fingers(p, KL, e, 0.12, 0.1, 0);
      p.cp += (0.05 * dip + 0.02) * e; p.hdp += 0.09 * dip * e; p.hy -= 0.012 * dip * big * e * st; p.cy += 0.09 * Math.sin(CONDUCT.b * 0.39) * big * e; p.brw += 0.4 * CONDUCT.big * e;
      break;
    }
    default: break;
  }
}
