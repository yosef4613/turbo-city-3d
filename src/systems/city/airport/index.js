// שדה התעופה החי — המבנים (סבב 3). STUB זמני; המימוש המלא מחליף את הקובץ (אותו withAirport).
// החיבור — שורה אחת ב-city/index.js, אחרי buildLandmarks:
//   lm = (await import('./airport/index.js')).withAirport(lm, { world, env, ctx });
// מאזין ל-'airport:bridge' {stand, dock, instant, door:{x,y,z}} מ-traffic ומניע את השרוולים.
import { airportLayout } from './layout.js';

export function withAirport(lm, { world, env, ctx }) {
  if (!lm) return lm;
  try {
    const layout = airportLayout(world);
    if (!layout) return lm;
    void env; void ctx;
    if (lm.done) lm.done.add('airport');
  } catch (e) { ctx.warn('שדה התעופה (מבנים) לא נבנה: ' + (e && e.message)); }
  return lm;
}
