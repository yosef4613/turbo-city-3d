// תנוחות פעולה של יוסף במשימות (מעל העמידה/ההליכה): מרימים, סוחבים, מתכופפים לבדוק, עובדים בידיים, מושיטים, מושכים ידית.
// k — משקל 0..1 (כניסה ויציאה רכות). מרחב הדמות: Y למעלה, מבט אל ‎-Z, ימין ‎+X, הקרקע ב-0 (כמו animator.js).
// HOLD — איפה החפץ נמצא ביחס לדמות (ההורה: הקבוצה של יוסף), לכל תנוחה שמחזיקים בה משהו.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

export const ACTION_KINDS = ['carry', 'carryHeavy', 'carrySmall', 'inspect', 'look', 'work', 'give', 'pull', 'fuel', 'talk'];
// מיקום החפץ בידיים (מרכז תחתית החפץ), לפי התנוחה
export const HOLD = {
  carry: { x: 0, y: 0.9, z: -0.34 },
  carryHeavy: { x: 0, y: 0.74, z: -0.36 },
  carrySmall: { x: 0.2, y: 0.98, z: -0.3 },
  give: { x: 0.14, y: 1.06, z: -0.58 },
  fuel: { x: 0.32, y: 0.92, z: -0.38 },
};

function ik(p, side, w, x, y, z, k) {
  const K = 'ik' + side;
  const base = p[K + 'w'] || 0;
  if (base <= 0.001) { p[K + 'x'] = x; p[K + 'y'] = y; p[K + 'z'] = z; }
  else { p[K + 'x'] = lerp(p[K + 'x'], x, k); p[K + 'y'] = lerp(p[K + 'y'], y, k); p[K + 'z'] = lerp(p[K + 'z'], z, k); }
  p[K + 'w'] = Math.max(base, w * k);
}

// p — התנוחה של הפריים (אחרי עמידה/הליכה) · kind — שם התנוחה · k — משקל · t — זמן (לתנועה מחזורית)
export function actionPose(p, kind, k, t) {
  k = clamp(k, 0, 1);
  if (!kind || k <= 0.001) return p;
  switch (kind) {
    case 'carry': // ארגז מול החזה, בשתי ידיים
      ik(p, 'L', 1, -0.2, 1.0, -0.33, k); ik(p, 'R', 1, 0.2, 1.0, -0.33, k);
      p.elbL = lerp(p.elbL, -0.3, k); p.elbR = lerp(p.elbR, 0.3, k);
      p.cp -= 0.05 * k; p.hdp += 0.06 * k;
      break;
    case 'carryHeavy': // משא כבד, נמוך, נשענים אחורה
      ik(p, 'L', 1, -0.24, 0.86, -0.34, k); ik(p, 'R', 1, 0.24, 0.86, -0.34, k);
      p.elbL = lerp(p.elbL, -0.5, k); p.elbR = lerp(p.elbR, 0.5, k);
      p.cp -= 0.12 * k; p.sp -= 0.04 * k; p.hy -= 0.03 * k; p.hdp += 0.1 * k;
      break;
    case 'carrySmall': // חפץ קטן ביד ימין (תיק, מעטפה, מפתחות)
      ik(p, 'R', 1, 0.2, 1.0, -0.3, k);
      p.elbR = lerp(p.elbR, 0.2, k);
      break;
    case 'inspect': { // מתכופפים מול משהו נמוך, יד ימין נוגעת, מבט למטה
      const br = Math.sin(t * 1.3) * 0.01;
      p.hy -= 0.3 * k; p.hp += 0.42 * k; p.sp += 0.16 * k; p.cp += 0.1 * k; p.hdp += 0.32 * k + br;
      ik(p, 'R', 1, 0.16, 0.42 + Math.sin(t * 2.1) * 0.02, -0.58, k);
      ik(p, 'L', 1, -0.17, 0.5, -0.26, k);
      break;
    }
    case 'look': { // עומדים קרוב, מסתכלים ומצביעים (על דופן, על משהו בגובה העיניים)
      p.sp += 0.05 * k; p.hdp -= 0.02 * k; p.hdy += 0.06 * Math.sin(t * 0.8) * k;
      ik(p, 'R', 1, 0.18, 1.28 + Math.sin(t * 1.7) * 0.03, -0.55, k);
      break;
    }
    case 'work': { // עבודה בידיים מול גוף העבודה (התקנה, תיקון) — הידיים זזות לסירוגין
      const a = Math.sin(t * 7), b = Math.sin(t * 7 + Math.PI);
      p.hp += 0.22 * k; p.sp += 0.12 * k; p.hdp += 0.3 * k;
      ik(p, 'L', 1, -0.17, 0.98 + a * 0.05, -0.46 + b * 0.03, k);
      ik(p, 'R', 1, 0.17, 0.98 + b * 0.05, -0.46 + a * 0.03, k);
      break;
    }
    case 'give': // מושיטים ביד ימין
      ik(p, 'R', 1, 0.14, 1.12, -0.6, k);
      p.elbR = lerp(p.elbR, 0.1, k); p.sp += 0.04 * k;
      break;
    case 'pull': { // מושכים ידית: למעלה ואז למטה, בשתי ידיים
      const ph = (Math.sin(t * 1.6) + 1) / 2;
      const y = 1.5 - ph * 0.45;
      ik(p, 'L', 1, -0.1, y, -0.42, k); ik(p, 'R', 1, 0.1, y + 0.02, -0.42, k);
      p.hp += 0.12 * ph * k; p.hy -= 0.06 * ph * k; p.hdp -= 0.12 * (1 - ph) * k;
      break;
    }
    case 'fuel': // הפיה של משאבת הדלק ביד ימין, אל פתח המיכל
      ik(p, 'R', 1, 0.3, 0.98, -0.42, k);
      ik(p, 'L', 1, -0.05, 1.02, -0.2, k * 0.6);
      p.sy += 0.18 * k; p.hdy += 0.25 * k;
      break;
    case 'talk': { // w68-scene: יוסף מדבר — יד ימין מסבירה בעדינות מול המותן, הנהונים קטנים
      const a = Math.sin(t * 2.1), b = Math.sin(t * 5.3) * (0.5 + 0.5 * Math.sin(t * 0.9));
      ik(p, 'R', 0.95, 0.27 + 0.05 * a, 1.05 + 0.035 * b, -0.29 - 0.03 * a, k);
      p.elbR = lerp(p.elbR, 0.12, k);
      p.hdp += (0.03 + 0.035 * Math.max(0, b)) * k; p.cy += 0.04 * a * k;
      break;
    }
    default:
      break;
  }
  return p;
}
