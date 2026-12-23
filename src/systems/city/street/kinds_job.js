// הדגמים של התפאורה (מכוניות חונות, רכבי התצוגה וריהוט הרחוב) — חישוב טהור, בלי קנבס ובלי DOM: רץ ב-Worker בתחילת הטעינה
// (core/prebuild.js, 'city.kinds'), ו-props.js מקבל אותם מוכנים. אין Worker / דגם חסר — אותה בנייה בדיוק בחוט הראשי, במקום.
// התוצאה: { המפתח של הסוג ב-PullSet: [part, ...] } — המפתחות כמו ב-parked.js וב-furniture.js.
import { Geo } from '../geo.js';
import { partOf } from '../pull.js';
import { KINDS, WHITE_UV, partsOf } from './furniture_kinds.js';
import { CAR_TYPES, SHOW, carPart, showPart } from './parked_kinds.js';

// בונה גאומטריה מקומית → מערך שטוח לשליפה (pull.js)
export const buildPart = (fn, uvFn) => { const g = new Geo(); fn(g); const geo = g.build(); const a = partOf(geo, uvFn, WHITE_UV); geo.dispose(); return a; };

export function buildKinds() {
  const out = {}, P = buildPart;
  for (const t of CAR_TYPES) { out['parked:' + t] = carPart(t, true, P); out['parked-far:' + t] = carPart(t, false, P); }
  for (const [t, hex] of SHOW) { out['show:' + t + hex] = showPart(t, hex, true, P); out['show-far:' + t + hex] = showPart(t, hex, false, P); }
  for (const k of Object.keys(KINDS)) out['st:' + k] = partsOf(KINDS[k], P);
  return out;
}
