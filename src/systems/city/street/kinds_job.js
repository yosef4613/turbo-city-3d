// הדגמים של התפאורה (מכוניות חונות, רכבי התצוגה וריהוט הרחוב) — חישוב טהור, בלי קנבס ובלי DOM: רץ ב-Worker בתחילת הטעינה
// (core/prebuild.js, 'city.kinds'), ו-props.js מקבל אותם מוכנים. אין Worker / דגם חסר — אותה בנייה בדיוק בחוט הראשי, במקום.
// yard — אותן מכוניות כגאומטריה גולמית, לחצר של המוסך (growth/yard.js): הדגם שם נבנה תוך כדי משחק, ובלי זה היה נבנה מאפס בחוט הראשי.
// התוצאה: { המפתח של הסוג ב-PullSet: [part, ...] } — המפתחות כמו ב-parked.js וב-furniture.js.
import { Geo } from '../geo.js';
import { partOf } from '../pull.js';
import { KINDS, WHITE_UV, partsOf } from './furniture_kinds.js';
import { CAR_SIZE } from '../../../shared/villa_cars.js';
import { CAR_TYPES, SHOW, SHOW_DEALER, carPart, showPart } from './parked_kinds.js';

// בונה גאומטריה מקומית → מערך שטוח לשליפה (pull.js)
export const buildPart = (fn, uvFn) => { const g = new Geo(); fn(g); const geo = g.build(); const a = partOf(geo, uvFn, WHITE_UV); geo.dispose(); return a; };

// רכבי אי הדקל לא עומדים בחצר של המוסך — בלי עותק שני שלהם בזיכרון
const NO_YARD = new Set(Object.keys(CAR_SIZE).filter((t) => !['ev', 'sport', 'luxury'].includes(t)));

export function buildKinds() {
  const out = { yard: {} }, P = buildPart;
  for (const t of CAR_TYPES) { out['parked:' + t] = carPart(t, true, (fn, uvFn) => buildPart((g) => { fn(g); const n = g.count; if (!NO_YARD.has(t)) out.yard[t] = { count: n, p: g.p.slice(0, n * 3), n: g.n.slice(0, n * 3), c: g.c.slice(0, n * 3), q: g.q.slice(0, n * 4) }; }, uvFn)); out['parked-far:' + t] = carPart(t, false, P); }
  for (const [t, hex] of [...SHOW, ...SHOW_DEALER]) { out['show:' + t + hex] = showPart(t, hex, true, P); out['show-far:' + t + hex] = showPart(t, hex, false, P); }
  for (const k of Object.keys(KINDS)) out['st:' + k] = partsOf(KINDS[k], P);
  return out;
}
