// דגמי המכוניות החונות (parked_kinds.js) כמערכים מוכנים ל-pull.js — רץ ב-Worker מתחילת הטעינה (core/prebuild.js, ‏'city.parked';
// r5-cpu: ‎~1.8 שנ' בחוט הראשי במעבד מואט פי 5.2). אותו קוד ואותה תוצאה כמו P של props.js. → { סוג: { near, far } }
import { Geo } from '../geo.js';
import { partOf } from '../pull.js';
import { WHITE_UV } from './furniture_kinds.js';
import { MIX } from './parked.js';
import { carPart } from './parked_kinds.js';

export function parkedParts() {
  const P = (fn, uvFn) => { const g = new Geo(); fn(g); const geo = g.build(); const a = partOf(geo, uvFn, WHITE_UV); geo.dispose(); return a; };
  const out = {};
  for (const [t] of MIX) out[t] = { near: carPart(t, true, P)[0], far: carPart(t, false, P)[0] };
  return out;
}
