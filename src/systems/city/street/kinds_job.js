// הדגמים של התפאורה (מכוניות חונות, רכבי התצוגה וריהוט הרחוב) — חישוב טהור, בלי קנבס ובלי DOM: רץ ב-Worker בתחילת הטעינה
// (core/prebuild.js, 'city.kinds'), ו-props.js מקבל אותם מוכנים. אין Worker / דגם חסר — אותה בנייה בדיוק בחוט הראשי, במקום.
// yard — אותן מכוניות כגאומטריה גולמית, לחצר של המוסך (growth/yard.js): הדגם שם נבנה תוך כדי משחק, ובלי זה היה נבנה מאפס בחוט הראשי.
// התוצאה: { המפתח של הסוג ב-PullSet: [part, ...] } — המפתחות כמו ב-parked.js וב-furniture.js.
import { Geo } from '../geo.js';
import { partOf } from '../pull.js';
import { KINDS, WHITE_UV, partsOf } from './furniture_kinds.js';
import { CAR_SIZE } from '../../../shared/villa_cars.js';
import { TRAILERS, trailerPart } from '../depots/trailers.js';
import { SLOTS } from '../../../shared/importlot.js';
import { HSLOTS } from '../../../shared/importheavy.js';
import { CAR_TYPES, HEAVY, HI, LOT_HI, PLF, SHOW, SHOW_DEALER, bikePart, carPart, showPart } from './parked_kinds.js';

// בונה גאומטריה מקומית → מערך שטוח לשליפה (pull.js)
export const buildPart = (fn, uvFn) => { const g = new Geo(); fn(g); const geo = g.build(); const a = partOf(geo, uvFn, WHITE_UV); geo.dispose(); return a; };

// (r9-realcars) הרכבים בחצר הם פריטים של התפאורה (street/yard_cars.js). עותק גולמי צריך רק למכוניות שעל המובילית (growth/yard.js transporter)
const YARD = new Set(['suv', 'sedan', 'hatch', 'crossover']);

// בחצר אין אטלס: הלוחית — צהובה חלקה
const yellow = (g, n) => { const c = g.c.slice(0, n * 3); for (let i = 0; i < n; i++) if (g.f[i * 2] === PLF) { c[i * 3] = 0.887; c[i * 3 + 1] = 0.539; c[i * 3 + 2] = 0.015; } return c; };

export function buildKinds() {
  const out = { yard: {} }, P = buildPart;
  for (const t of CAR_TYPES) { out['parked:' + t] = carPart(t, true, (fn, uvFn) => buildPart((g) => { fn(g); const n = g.count; if (YARD.has(t)) out.yard[t] = { count: n, p: g.p.slice(0, n * 3), n: g.n.slice(0, n * 3), c: yellow(g, n), q: g.q.slice(0, n * 4) }; }, uvFn)); if (!HI.has(t) && (!HEAVY.has(t) || LOT_HI.has(t))) out['parked-hi:' + t] = carPart(t, 'hi', P); out['parked-far:' + t] = carPart(t, false, P); }
  for (const t of new Set([...HSLOTS, ...SLOTS.filter((q) => q.block)].map((q) => q.type))) if (out['parked-hi:' + t]) out['parked-full:' + t] = carPart(t, 'full', P); // מגרש היבוא: הדגם של מי שעומדים מולו
  for (const [t, hex] of [...SHOW, ...SHOW_DEALER]) { out['show:' + t + hex] = showPart(t, hex, true, P); out['show-far:' + t + hex] = showPart(t, hex, false, P); }
  for (const t of TRAILERS) { out['trailer:' + t] = trailerPart(t, true, P); out['trailer-far:' + t] = trailerPart(t, false, P); }
  out['st:bikeHi'] = bikePart(0, P); out['st:bikeMid'] = bikePart(1, P);
  for (const k of Object.keys(KINDS)) out['st:' + k] = partsOf(KINDS[k], P);
  return out;
}
