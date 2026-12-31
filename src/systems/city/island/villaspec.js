// הווילות של אי הדקל — מה שמשותף לגרסה הקרובה (villas.js) ולצללית הרחוקה (far.js): איזה דגם בכל מגרש, צבעים, שיקוף והמסות הגסות.
// המידות של המרפסות והמזחים, ומסגרת המגרש [u, v] — decks.js.
import { col, hash1 } from '../geo.js';
import { palmPlan } from '../../../shared/palm.js';
import { villaTypes } from '../../../shared/villa_value.js';
import { villaCars } from '../../../shared/villa_cars.js';

// המסות הגסות לצללית הרחוקה: [u0, u1, v0, v1, מ-y, עד-y, גג, צבע]. גג: 0 — שטוח, חיובי — גובה גג משופע. צבע: 0 קיר, 1 הדגשה
export const MASS = [
  [[-6, 1.6, -3, 3, 0, 6, 1.7, 0], [1.6, 6, -2.6, 2.6, 0, 3.2, 1.2, 0]],                                    // ים־תיכונית
  [[-6.1, 3, -3.4, 3.1, 3, 6.2, 0, 0], [-4.2, 6, -2.4, 2.4, 0, 2.9, 0, 1]],                                 // קנטילבר
  [[-6, 1, -3, 3.1, 0, 6.2, 0, 0], [1, 6, -2.8, 3, 0, 3.1, 0, 0]],                                          // פרגולה
  [[-6, 3.2, -2.2, 3.2, 0, 5.6, 1.7, 0], [2.3, 4.9, -2.3, 0.3, 0, 8, 0.9, 0]],                              // מגדלון
  [[-6, 6, -2.2, 2.6, 0, 4.5, 1.7, 0]],                                                                     // אבן
  [[-5.4, 5.2, -2.8, 2.6, 0, 3, 0, 0], [-5, 3.4, -2.6, 2.4, 2.8, 6, 0, 0]],                                     // גג דק
  [[-4.2, 4.2, -4, 3.6, 0, 7.1, 1.1, 0], [-8.2, 8.2, -3, 3, 0, 3.9, 0, 0]],                                    // קצה הענף
];

const W = ['#FBF3E2', '#F6DDB4', '#F3C99C', '#FBE9B9', '#F5D3BE', '#FAF6EC'].map((h) => col(h));
const WM = ['#FCFAF5', '#F4F0E8', '#FCFAF5', '#ECE6DA'].map((h) => col(h));
const TILE = ['#CF6A3E', '#BE5735', '#D98050', '#B04A30'].map((h) => col(h));
const FLAT = ['#E9E4DA', '#D8D1C4', '#CFC6B6'].map((h) => col(h));
const STONE = ['#EFE0BF', '#E9D6B0', '#F3E9D2'].map((h) => col(h));
const ACC = ['#A9774A', '#8F6240', '#6E6A66', '#C9B592'].map((h) => col(h));      // עץ / אבן כהה (דגמים מודרניים)
const SHUT = ['#3E6B57', '#2F6480', '#8A5A38', '#5C7F8C'].map((h) => col(h));     // תריסים

let LOOK = null;
/** לכל מגרש: { type, flip, wall, roof, acc, shut, cars, r } — cars: הרכבים שעומדים על השביל (shared/villa_cars.js) */
/** הכניסה מהרחוב: שער גינה סגור בין שני עמודים (r8-lobbies — לווילות אין פנים, והדלת שלהן נראתה כאילו נכנסים בה). במסגרת המגרש: u, חצי רוחב, v */
export const ENTR = [-2.2, -1.2, -2.5, -1.6, -2.7, -2.6, 0];
/** המזרקה בחזית הארמונות (סגנון 0): על ציר הכניסה, בין השער לרחבה */
export const FOUNT = { v: -9.85, r: 1.15 };
export const gateOf = (L, tip) => ({ u: tip ? (L.style ? 1 : 0) : ENTR[L.type], w: tip ? 1.6 : 0.95, v: (tip ? -6.9 : -5.35) + 0.25 });
export function villaLooks() {
  if (LOOK) return LOOK;
  const plan = palmPlan();
  LOOK = [];
  const types = villaTypes(plan); // הדגם נקבע במקום אחד — גם הערך של הבית (shared/villa_value.js) נגזר ממנו
  let tips = 0;
  const byLot = new Map();
  for (const c of villaCars()) { const l = byLot.get(c.lot); if (l) l.push(c); else byLot.set(c.lot, [c]); }
  for (const v of plan.lots) {
    const r = (k) => hash1(v.id * 31 + k * 7 + 5);
    const type = types[v.id];
    // האגף הנמוך והמוסך — בצד של השביל שבו עומד הרכב
    const cars = byLot.get(v.id) || [], flip = cars.length && !v.tip ? cars[0].side : r(1) < 0.5 ? 1 : -1;
    const pick = (a, k) => a[Math.floor(r(k) * a.length) % a.length];
    const modern = type === 1 || type === 5;
    const style = v.tip ? tips++ % 2 : 0; // קצה הענף: 0 — ארמון עם רעפים, 1 — מודרני
    LOOK.push({
      type, flip, cars, style, r,
      wall: modern || style ? pick(WM, 2) : type === 4 ? pick(STONE, 2) : pick(W, 2),
      roof: modern || type === 2 || style ? pick(FLAT, 3) : pick(TILE, 3),
      acc: pick(ACC, 4), shut: pick(SHUT, 5), modern: modern || !!style,
    });
  }
  return LOOK;
}
