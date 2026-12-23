// תנוחות פעולה של יוסף במשימות (מעל העמידה/ההליכה): מרימים, סוחבים, מתכופפים לבדוק, עובדים בידיים, מושיטים, מושכים ידית,
// מתדלקים, מדברים בטלפון. הידיים על החפץ עצמו (לפי המידות שלו — box), האצבעות אוחזות, והגוף משתתף בכניסה וביציאה.
// k — משקל 0..1 (כניסה ויציאה רכות). מרחב הדמות: Y למעלה, מבט אל ‎-Z, ימין ‎+X, הקרקע ב-0 (כמו animator.js).
// HOLD — איפה החפץ נמצא ביחס לדמות (ההורה: הקבוצה של יוסף), לכל תנוחה שמחזיקים בה משהו.
import { KL, KR, putHand, aimHand, fingers, gripBar } from './animator.js';
import { gesturePose } from './gestures.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t) => t * t * (3 - 2 * t);

export const ACTION_KINDS = ['carry', 'carryHeavy', 'carrySmall', 'inspect', 'look', 'work', 'give', 'pull', 'fuel', 'phone', 'connect', 'take',
  // ערכת הפעולות (missions/actions/kit.js). 'talk' — body.js (ידיים מדברות)
  'lift', 'rummage', 'reach', 'drag', 'plug', 'turn', 'peek', 'crouch', 'swim', 'talk',
  'rod']; // חכת דיג (systems/fishing): שתי ידיים על הידית; arg — ראו case 'rod'
// מיקום החפץ בידיים (מרכז תחתית החפץ), לפי התנוחה
export const HOLD = {
  carry: { x: 0, y: 0.94, z: -0.34 },
  carryHeavy: { x: 0, y: 0.78, z: -0.36 },
  carrySmall: { x: 0.19, y: 0.98, z: -0.36 },
  give: { x: 0.14, y: 1.08, z: -0.6 },
  fuel: { x: 0.3, y: 0.95, z: -0.46 },
  work: { x: 0.13, y: 0.98, z: -0.5 },
  connect: { x: 0.04, y: 1.04, z: -0.5 },
  take: { x: 0, y: 1.07, z: -0.5 },
  drag: { x: 0.26, y: 0.84, z: -0.2 }, // קצה הכבל ביד ימין, לצד הגוף
  plug: { x: 0.1, y: 0.98, z: -0.56 },
  turn: { x: 0.1, y: 0.94, z: -0.56 }, // מפתח ברגים
  rod: { x: 0.1, y: 1.02, z: -0.34 }, // יד ימין על הידית — הראשית של models/rods.js
};
// קצב הכניסה של התנוחה (1/שנ'): הרמת חפץ — מתכופפים ומרימים, לא "קופצים" אליו
export const ACTION_RATE = { carry: 2.2, carryHeavy: 1.7, carrySmall: 2.8, give: 2.8, fuel: 2.4, work: 2.6, inspect: 2.2, look: 3, pull: 2.8, phone: 2.2, connect: 2.6, take: 2.8, lift: 2.2, crouch: 2.2, rod: 3.4 };
const LIFT = { carry: 0.62, carryHeavy: 0.55, carrySmall: 0.25 };
// ברירת מחדל למידות החפץ: חצי רוחב, גובה, חצי עומק (מ')
export const DEF_BOX = { hw: 0.2, h: 0.24, hd: 0.15 };

// איפה החפץ עכשיו: מסלול ההרמה (נמוך וקדימה → אל הגוף). out: {x, y, z}
export function holdAt(kind, k, box, out) {
  const h = HOLD[kind] || HOLD.carry, b = box || DEF_BOX, e = ease(clamp(k, 0, 1));
  const low = (LIFT[kind] || 0) * (1 - e);
  out.x = h.x; out.y = h.y - low; out.z = Math.min(h.z, -(0.17 + b.hd)) - low * 0.18;
  return out;
}

const NO_ROD = { raise: 0.5, lean: 0, fight: 0, reel: null };
const hold = { x: 0, y: 0, z: 0 };
// יד אחת על דופן החפץ: מתחת לפינה הקדמית התחתונה, האצבעות מתקפלות מתחתיו
function side(p, K, e, b, elb, low) {
  const hw = Math.min(b.hw, 0.29), sx = K.sx;
  const y = hold.y + Math.min(0.07, b.h * 0.3), z = hold.z + Math.min(0.05, b.hd * 0.3);
  // הכף אל הדופן ומעט כלפי מעלה; האצבעות קדימה־מטה־פנימה
  const fx = -0.18 * sx, fy = -0.3 - 0.2 * low, fz = -0.93, nx = -0.86 * sx, ny = 0.5, nz = 0;
  putHand(p, K, e, sx * (hw + 0.022) - fx * 0.075, y - fy * 0.075 - 0.012, z - fz * 0.075, elb * sx);
  aimHand(p, K, e, fx, fy, fz, nx, ny, nz);
  fingers(p, K, e, 0.42, 0.25, 0);
}

// יד אחת במקום פשוט (ערכת הפעולות): הכף קדימה ופנימה, והאצבעות מכופפות לפי הפעולה
const CURL = { lift: 0.35, rummage: 0.4, reach: 0.8, drag: 0.85, plug: 0.75, turn: 0.85, peek: 0.2, crouch: 0.35 };
let curl = 0.5, palmDown = 0;
function hand(p, K, w, x, y, z, k) {
  const e = w * k, sx = K.sx;
  putHand(p, K, e, x, y, z, 0.2 * sx);
  aimHand(p, K, e, -0.12 * sx, -0.25, -0.96, -sx * (1 - palmDown), -palmDown - 0.1, 0);
  fingers(p, K, e, curl, 0.4, 0);
}

// p — התנוחה של הפריים (אחרי עמידה/הליכה) · kind — שם התנוחה · k — משקל · t — זמן (לתנועה מחזורית) · box — מידות החפץ
export function actionPose(p, kind, k, t, box, arg) {
  k = clamp(k, 0, 1);
  if (!kind || k <= 0.001) return p;
  curl = CURL[kind] ?? 0.5; palmDown = kind === 'crouch' || kind === 'peek' || kind === 'rummage' ? 0.9 : 0;
  const b = box || DEF_BOX, e = ease(k), mid = Math.sin(Math.PI * k); // mid — שיא תנועת הגוף באמצע הכניסה/היציאה
  switch (kind) {
    case 'carry': // ארגז מול הבטן, בשתי ידיים
    case 'carryHeavy': { // משא כבד: נמוך, נשענים אחורה, ברכיים רכות
      const heavy = kind === 'carryHeavy' ? 1 : 0;
      holdAt(kind, k, b, hold);
      const arms = smooth(0, 0.3, k), low = 1 - e;
      side(p, KL, arms, b, heavy ? 0.35 : 0.18, low); side(p, KR, arms, b, heavy ? 0.35 : 0.18, low);
      const dn = low * arms;
      p.hy -= 0.2 * dn + 0.02 * heavy * e; p.hp += 0.55 * dn; p.sp += 0.22 * dn; p.hz += 0.09 * dn; p.hdp += 0.05 * dn;
      p.cp -= (0.06 + 0.06 * heavy) * e; p.sp -= (0.03 + 0.05 * heavy) * e; p.hdp += (0.05 + 0.04 * heavy) * e;
      p.hyaw *= 1 - 0.4 * e; p.sy *= 1 - 0.8 * e; p.cy *= 1 - 0.8 * e; // הזרועות תפוסות: החזה כמעט לא מסתובב
      break;
    }
    case 'carrySmall': // חפץ קטן ביד ימין (תיק, מעטפה, מפתחות): מונח על הכף
      holdAt(kind, k, b, hold);
      putHand(p, KR, e, hold.x + 0.012, hold.y - 0.032, hold.z + 0.085, 0.1);
      aimHand(p, KR, e, -0.12, 0.05, -1, -0.15, 0.98, 0.05);
      fingers(p, KR, e, 0.45, 0.5, 0);
      p.hdp += 0.1 * mid;
      break;
    case 'inspect': { // כורעים מול משהו נמוך: יד ימין נוגעת, שמאל על הברך, מבט למטה
      const br = Math.sin(t * 1.3) * 0.01;
      p.hy -= 0.34 * e; p.hp += 0.42 * e; p.sp += 0.2 * e; p.cp += 0.12 * e; p.hz += 0.1 * e; p.hdp += 0.1 * e + br;
      p.lz -= 0.17 * e; p.rz += 0.2 * e; p.ry += 0.05 * e; p.rp -= 0.55 * e; p.gzp -= 0.12 * e;
      const s = Math.sin(t * 1.1) * 0.05;
      putHand(p, KR, e, 0.13 + s, 0.52 + Math.sin(t * 2.1) * 0.015, -0.52, 0.2);
      aimHand(p, KR, e, -0.1, -0.35, -0.93, -0.2, -0.93, 0.3); fingers(p, KR, e, 0.24, 0.2, 0.4);
      putHand(p, KL, e, -0.15, 0.56, -0.3, -0.5);
      aimHand(p, KL, e, 0.1, -0.5, -0.86, 0.1, -0.86, 0.5); fingers(p, KL, e, 0.38, 0.2, 0);
      break;
    }
    case 'look': { // עומדים קרוב, מסתכלים ומצביעים (על דופן, על משהו בגובה העיניים)
      p.sp += 0.05 * e; p.hdp -= 0.02 * e; p.hdy += 0.06 * Math.sin(t * 0.8) * e; p.hz -= 0.02 * e;
      const y = 1.3 + Math.sin(t * 1.7) * 0.03, x = 0.16 + Math.sin(t * 0.9) * 0.05;
      putHand(p, KR, e, x, y, -0.45, 0.15);
      aimHand(p, KR, e, -0.12, 0.12, -0.98, -0.5, -0.86, 0); fingers(p, KR, e, 0.95, 0.65, 1);
      break;
    }
    case 'work': { // עבודה בידיים מול גוף העבודה: יד אחת מחזיקה, השנייה מסובבת ומהדקת; הגוף רוכן ועובד עם הידיים
      const c = t * 3.4, a = Math.sin(c), g = Math.sin(t * 0.7);
      p.hp += 0.2 * e; p.sp += 0.14 * e; p.cp += 0.06 * e; p.hz += 0.05 * e; p.hdp += 0.16 * e; p.gzp -= 0.1 * e; p.hy -= 0.02 * e;
      p.lz -= 0.09 * e; p.rz += 0.09 * e; p.cr += 0.02 * a * e; p.sy += 0.03 * a * e;
      gripBar(p, KL, e, -0.13, 1.0 + 0.01 * g, -0.52, 0.12, -0.1, -0.985, 0.1, 0.99, 0, 0.8, -0.25);
      putHand(p, KR, e, 0.13 + 0.035 * Math.cos(c), 1.0 + 0.045 * a, -0.43 - 0.012 * a, 0.35);
      aimHand(p, KR, e, -0.2, -0.05 - 0.25 * a, -0.95, -0.8, -0.55 * (1 - 0.6 * a), 0.1); fingers(p, KR, e, 0.78, 0.85, 0);
      break;
    }
    case 'give': // מושיטים ביד ימין: צעד הגוף קדימה, הכף מתחת לחפץ
      holdAt(kind, k, b, hold);
      putHand(p, KR, e, hold.x + 0.01, hold.y - 0.034, hold.z + 0.09, 0.05);
      aimHand(p, KR, e, -0.1, 0.06, -1, -0.1, 0.99, 0.06); fingers(p, KR, e, 0.3, 0.35, 0);
      p.sp += 0.07 * e; p.hp += 0.05 * e; p.cy += 0.14 * e; p.hdy -= 0.1 * e; p.hz -= 0.025 * e;
      break;
    case 'pull': { // מושכים ידית: למעלה ואז למטה, בשתי ידיים, עם משקל הגוף
      const ph = (Math.sin(t * 1.6) + 1) / 2, y = 1.52 - ph * 0.45;
      gripBar(p, KL, e, -0.09, y, -0.46, 0, 0.1, -0.995, 1, 0, 0, 0.9, -0.25);
      gripBar(p, KR, e, 0.09, y, -0.46, 0, 0.1, -0.995, -1, 0, 0, 0.9, 0.25);
      p.hp += 0.14 * ph * e; p.hy -= 0.08 * ph * e; p.hz += 0.05 * ph * e; p.hdp -= 0.12 * (1 - ph) * e; p.rz += 0.1 * e; p.lz -= 0.08 * e;
      break;
    }
    case 'fuel': // פיית משאבת הדלק ביד ימין, אל פתח המיכל; יד שמאל נשענת על המותן
      holdAt(kind, k, b, hold);
      gripBar(p, KR, e, hold.x, hold.y + 0.04, hold.z + 0.05, -0.15, -0.25, -0.956, -0.1, 0.965, -0.24, 0.85, 0.25);
      putHand(p, KL, e, -0.205, p.hy + 0.055, 0.025, -1.4);
      aimHand(p, KL, e, 0.45, -0.42, -0.8, 0.85, 0.1, 0.2); fingers(p, KL, e, 0.3, 0.1, 0);
      p.sy -= 0.12 * e; p.hdy -= 0.12 * e; p.hdp += 0.18 * e; p.gzp -= 0.08 * e; p.hp += 0.05 * e;
      break;
    // ---- r4-ch34 (m20): שחייה מתחת למים — הגוף אופקי, חזה ורגליים בפעימה; k — משקל, t — זמן
    case 'swim': {
      const c = t * 3.1, g = (Math.sin(c) + 1) / 2, sweep = Math.max(0, Math.sin(c + 0.9)), kick = Math.sin(t * 7.5) * 0.13;
      p.hx = lerp(p.hx, 0, k); p.hy = lerp(p.hy, 0.95, k); p.hz = lerp(p.hz, 0, k); p.hr = lerp(p.hr, 0.05 * Math.sin(c), k); p.hyaw = lerp(p.hyaw, 0, k);
      p.hp = lerp(p.hp, 1.32 + 0.05 * Math.sin(c), k); p.sp = lerp(p.sp, 0.04, k); p.cp = lerp(p.cp, -0.06, k); p.np = lerp(p.np, -0.3, k); p.hdp = lerp(p.hdp, -0.62, k); p.hdy = lerp(p.hdy, 0, k); p.sy = lerp(p.sy, 0, k); p.cy = lerp(p.cy, 0, k);
      p.lx = lerp(p.lx, -0.1, k); p.rx = lerp(p.rx, 0.1, k); p.lz = lerp(p.lz, 0.8, k); p.rz = lerp(p.rz, 0.8, k); p.ly = lerp(p.ly, 0.78 + kick, k); p.ry = lerp(p.ry, 0.78 - kick, k);
      p.lp = lerp(p.lp, -1.25 - kick, k); p.rp = lerp(p.rp, -1.25 + kick, k); p.kneeL = lerp(p.kneeL, 0, k); p.kneeR = lerp(p.kneeR, 0, k); p.lyaw = lerp(p.lyaw, 0, k); p.ryaw = lerp(p.ryaw, 0, k);
      const x = 0.13 + 0.42 * sweep, y = 0.98 - 0.22 * sweep, z = -1.08 + 0.5 * (1 - g);
      hand(p, KL, 1, -x, y, z, k); hand(p, KR, 1, x, y, z, k); p.elbL = lerp(p.elbL, -0.5, k); p.elbR = lerp(p.elbR, 0.5, k);
      break;
    }
    case 'phone': phonePose(p, e, t); break;
    case 'connect': gesturePose(p, 'connect', e, t); break;
    case 'take': gesturePose(p, 'take', e, 0.4); break; // מושיט שתי ידיים לקבל — כל עוד הפעולה נמשכת
    case 'lift': // מתכופפים עמוק, שתי הידיים מתחת לחפץ שעל הרצפה
      p.hy -= 0.36 * k; p.hp += 0.5 * k; p.sp += 0.22 * k; p.cp += 0.14 * k; p.hdp += 0.12 * k;
      hand(p, KL, 1, -0.2, 0.26, -0.56, k); hand(p, KR, 1, 0.2, 0.26, -0.56, k);
      break;
    case 'rummage': { // מחטטים בשתי ידיים בתוך מגירה / ארגז, הראש עוקב
      const a = Math.sin(t * 5.2), b = Math.sin(t * 5.2 + 2.1);
      p.hy -= 0.14 * k; p.hp += 0.36 * k; p.sp += 0.16 * k; p.cp += 0.08 * k; p.hdp += 0.22 * k; p.hdy += 0.16 * Math.sin(t * 2.3) * k;
      hand(p, KL, 1, -0.16 + b * 0.05, 0.72 + a * 0.05, -0.56 - b * 0.05, k);
      hand(p, KR, 1, 0.16 + a * 0.05, 0.72 + b * 0.05, -0.56 - a * 0.05, k);
      break;
    }
    case 'reach': // תופסים ידית ומושכים: משקל הגוף אחורה
      hand(p, KR, 1, 0.16, 1.04, -0.52 + 0.05 * Math.sin(t * 3), k);
      hand(p, KL, 1, -0.1, 1.0, -0.44 + 0.05 * Math.sin(t * 3), k);
      p.hp -= 0.05 * k; p.sp += (0.05 + 0.05 * Math.sin(t * 3)) * k; p.hy -= 0.05 * k; p.hdp += 0.12 * k;
      break;
    case 'drag': // מושכים כבל: היד לצד הגוף, הגוף נוטה קצת קדימה
      hand(p, KR, 1, 0.26, 0.9, -0.18, k);
      p.elbR = lerp(p.elbR, 0.3, k); p.sp += 0.1 * k; p.hdp -= 0.04 * k;
      break;
    case 'plug': { // תוקעים תקע: דוחפים ומסובבים קצת
      const a = Math.sin(t * 6) * 0.025;
      hand(p, KR, 1, 0.1, 1.0, -0.58 + a, k); hand(p, KL, 1, -0.12, 0.98, -0.52 - a, k);
      p.hp += 0.14 * k; p.sp += 0.1 * k; p.hdp += 0.2 * k;
      break;
    }
    case 'turn': { // מהדקים: יד ימין מסובבת את המפתח במעגל, שמאל מחזיקה
      const a = t * 5;
      hand(p, KR, 1, 0.1 + Math.cos(a) * 0.08, 0.98 + Math.sin(a) * 0.08, -0.56, k);
      hand(p, KL, 1, -0.18, 0.92, -0.5, k);
      p.hp += 0.16 * k; p.sp += 0.12 * k; p.sr += 0.04 * Math.cos(a) * k; p.hdp += 0.24 * k;
      break;
    }
    case 'rod': { // arg: raise — זווית הקצה מעל האופק (רד'), lean ‎-1..1 — הטיה לצד, fight 0..1 — הדג מושך, reel — זווית ידית הסליל | null
      const a = arg || NO_ROD, r = a.raise || 0, F = clamp(a.fight || 0, 0, 1), ln = clamp(a.lean || 0, -1, 1), sway = Math.sin(t * 1.15) * 0.006 * (1 - F);
      const sr = Math.sin(r), cr = Math.cos(r), sl = Math.sin(ln * 0.6), dx = sl * cr, dy = sr, dz = -Math.cos(ln * 0.6) * cr; // כיוון החכה
      // במאבק: ברכיים רכות, רגל קדימה, הגוף נשען אחורה נגד המשיכה ומסתובב עם החכה
      p.hy -= (0.015 + 0.055 * F) * e; p.hz += 0.05 * F * e; p.hp -= 0.05 * F * e; p.cp -= 0.1 * F * e; p.sp -= 0.05 * F * e; p.hdp += (0.1 + 0.1 * F) * e;
      p.lz -= (0.06 + 0.12 * F) * e; p.rz += (0.05 + 0.12 * F) * e; p.lx -= 0.03 * e; p.rx += 0.03 * e; p.cy -= 0.22 * ln * e; p.sy -= 0.1 * ln * e; p.brw -= 0.35 * F * e;
      const hx = HOLD.rod.x + (a.dx || 0), hy = HOLD.rod.y + (a.dy || 0) + sway, hz = HOLD.rod.z + (a.dz || 0);
      // ימין על הידית: הכף מהצד, האגודל לאורך החכה. שמאל — על ידית הסליל כשמגלגלים, ואחרת על הידית שלפני הסליל
      gripBar(p, KR, e, hx, hy, hz, -0.92 * cr, -0.25, -0.38, dx, dy, dz, 0.86, 0.3);
      if (a.reel != null) { const c = a.reel, q = a.top ? 0.055 : -0.07; hand(p, KL, 1, hx - 0.115, hy + q * cr + 0.045 * Math.sin(c), hz + 0.02 + q * sr * 0.6 + 0.045 * Math.cos(c), k); p.elbL = lerp(p.elbL, -0.28, e); }
      else gripBar(p, KL, e, hx + dx * 0.2, hy + dy * 0.2 - 0.004, hz + dz * 0.2, 0.92 * cr, -0.25, -0.38, dx, dy, dz, 0.8, -0.3);
      break;
    }
    case 'peek': // צמודים לפינה: הברכיים כפופות, הגוף נשען הצידה והראש מציץ
      p.hy -= 0.12 * k; p.hp += 0.14 * k; p.sr -= 0.2 * k; p.cr -= 0.1 * k; p.hdr += 0.12 * k; p.hdy -= 0.1 * k + 0.05 * Math.sin(t * 0.9) * k;
      hand(p, KL, 1, -0.2, 1.22, -0.36, k); hand(p, KR, 1, 0.14, 1.1, -0.38, k);
      break;
    case 'crouch': // כפופים מאחורי מחסה, ידיים על הברכיים, הראש למעלה ומביט
      p.hy -= 0.42 * k; p.hp += 0.62 * k; p.sp += 0.14 * k; p.cp += 0.06 * k; p.hdp -= 0.6 * k; p.hdy += 0.28 * Math.sin(t * 0.9) * k;
      hand(p, KL, 1, -0.15, 0.5, -0.44, k); hand(p, KR, 1, 0.15, 0.5, -0.44, k);
      break;
    default:
      break;
  }
  return p;
}

// טלפון ליד האוזן: כף ימין ליד הראש, המרפק כפוף ומטה, הראש מוטה מעט אל הטלפון
export function phonePose(p, e, t) {
  if (e <= 0.001) return;
  // המקום יחסית לחזה (שהיד תישאר על האוזן גם בהליכה ובהטיה)
  const lean = p.hp + p.sp + p.cp, dy = p.hy - 0.935, roll = p.hr + p.sr + p.cr, yaw = p.hyaw + p.sy + p.cy;
  const x = 0.152 + p.hx - roll * 0.6, y = 1.525 + dy, z = -0.092 - lean * 0.58 - yaw * 0.13;
  putHand(p, KR, e, x, y + Math.sin(t * 0.9) * 0.004, z, 0.05);
  aimHand(p, KR, e, -0.22, 0.86, 0.46, -0.93, -0.25, 0.1); fingers(p, KR, e, 0.52, 0.55, 0);
  p.hdr += -0.09 * e; p.hdy *= 1 - 0.35 * e; p.hdp += 0.02 * e;
}
