// מחסום הרכבת של דרך המטענים: פרופיל המסילה סביבו (נקרא מ-applyAirfield). קוד טהור.
import { heightAt } from './terrain.js';

/** במחסום ראש הפסים שווה לפני הכביש (המסילה על סוללה של חצי מטר ויותר): עד 9 מ' מהמעבר — שטוח על הקרקע, ועד 70 מ' חזרה בהדרגה */
export function flattenCrossing(F, X) {
  if (!F || !Array.isArray(F.y) || !Array.isArray(F.pts)) return;
  F.pts.forEach(([x, z], i) => {
    const d = Math.hypot(x - X.x, z - X.z);
    if (d >= 70) return;
    const t = Math.max(0, (d - 11) / 59), k = t * t * (3 - 2 * t), g = heightAt(x, z);
    F.y[i] = Math.round((g + 0.14 + (F.y[i] - g - 0.14) * k) * 1000) / 1000;
  });
}
