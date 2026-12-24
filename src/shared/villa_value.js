// הערך של כל בית באי הדקל (מכונה 97, r6-luxury): דרגה 1–5 ומחיר, לפי מה שרואים — ארמון בקצה הענף, מזח, דגם הבית (גודל, מודרני)
// והמקום לאורך הסמטה (קרוב לקצה = נוף פתוח). בלי three ובלי DOM. הממשק היחיד בין הבתים, הרכבים (מכונה 97) והסירות (מכונה 96).
//
//   villaValue(lotId) → { id, tier, price, type, modern, tip, dock }
//     tier  — 1 רגיל, 2 נאה, 3 יקר, 4 יוקרתי, 5 ארמון (כל 12 הבתים שבקצות הענפים, ורק הם)
//     price — ₪ מיליונים, מעוגל לעשירית; עולה עם הדרגה (הזול בדרגה n+1 יקר מהיקר בדרגה n)
//     type  — דגם הבית שמצויר (0–6, כמו MODELS ב-city/island/villas.js); dock — יש לו מזח
//   villaValues() → מערך לפי מזהה המגרש (palmPlan().lots[i].id === i)
//
// לא תלוי בסירה (dock.boat) ולא ברכב: הם נבחרים לפי הדרגה, ולא להפך.
import { palmPlan } from './palm.js';

export const TIER_NAMES = [null, 'בית נאה', 'וילה', 'וילה יקרה', 'וילת יוקרה', 'ארמון'];
//            ים־תיכונית קנטילבר פרגולה מגדלון אבן  גג־דק ארמון
const BASE = [5.4, 7.6, 5.0, 5.6, 4.0, 6.8, 26];
const MODERN = new Set([1, 5]);
// גבולות הדרגות במיליונים: 32 בתים בדרגה 1, 67 ב-2, 58 ב-3, 21 ב-4 (כולם עם מזח), 12 ארמונות
const CUT = [0, 5.6, 7.2, 9.5];

/** דגם הבית בכל מגרש: שני שכנים, וגם זה שאחריהם, לא מאותו דגם (villaspec.js מצייר לפי זה) */
export function villaTypes(plan = palmPlan()) {
  let prev = -1, prev2 = -1;
  return plan.lots.map((v) => {
    let type = v.tip ? 6 : v.type;
    if (!v.tip) { for (let k = 0; k < 6 && (type === prev || type === prev2); k++) type = (type + 1) % 6; prev2 = prev; prev = type; }
    return type;
  });
}

let VAL = null;
export function villaValues() {
  if (VAL) return VAL;
  const plan = palmPlan(), types = villaTypes(plan), docks = new Set(plan.docks.map((d) => d.lot));
  // המקום לאורך הסמטה: 1 — ליד הקצה, 0 — ליד השדרה
  const along = (v) => { const r = plan.roads[v.fr], e = r[r.length - 1], a = r[0], L = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1; return Math.max(0, 1 - Math.hypot(v.s - e[0], v.l - e[1]) / L); };
  let tip = 0;
  VAL = plan.lots.map((v) => {
    const type = types[v.id], dock = docks.has(v.id), modern = v.tip ? tip++ % 2 === 1 : MODERN.has(type);
    const score = v.tip ? BASE[6] + (modern ? 4 : 0) + (v.fr % 5) * 0.8 : BASE[type] * (dock ? 1.42 : 1) * (1 + 0.24 * along(v));
    const price = Math.round(score * 10) / 10, tier = v.tip ? 5 : price >= CUT[3] ? 4 : price >= CUT[2] ? 3 : price >= CUT[1] ? 2 : 1;
    return { id: v.id, tier, price, type, modern, tip: !!v.tip, dock };
  });
  return VAL;
}
export const villaValue = (id) => villaValues()[id] || null;
