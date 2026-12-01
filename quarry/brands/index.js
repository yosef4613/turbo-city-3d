/* המותגים של טורבו סיטי — 86 מותגים מאושרים מהמשחק הקודם, כמודול ES עצמאי.
   62 מותגי העיר (src 'tcb': נתיבים וקטוריים; 28 עם logo / poster / rear / side / wrap, 34 עם logo בלבד)
   ו-24 המותגים של המעצב באיכות מלאה (src 'hq': logo ו-sign — מלבנים ברזולוציה המקורית; חנויות הטרמינל, 8 חברות תעופה, 4 חברות מטען, 4 מקומיים).

   שימוש:
     import * as brands from './quarry/brands/index.js';
     await brands.load(['shibolet', 'zebrano']);          // טוען רק את קובצי הנתונים הדרושים (בלי ids — הכול)
     brands.draw(ctx, 'shibolet', 'logo', x, y, w, h);    // true אם צויר
     brands.meta('shibolet') → { id, name, kind, type, group, colors:{deep,accent,light}, parts:{logo:[w,h],...}, slogan, poi? ... }
     brands.list({ group: 'city' }) → [ids]
   הנתונים נטענים לפי דרישה (import דינמי של data/*.js); draw לפני load מחזיר false. */
import { BRANDS } from './meta.js';
import { drawFine } from './tcb.js';
import { drawBoxed, texture as rectTexture, compose, canvas } from './rects.js';

const DATA = new Map();      // id → { part: נתונים }
const FILES = new Map();     // שם קובץ → Promise

/** כל המזהים; filter: { group, type, src, part } (כל שדה — ערך או מערך) */
export function list(filter = {}) {
  const ok = (v, f) => f === undefined || (Array.isArray(f) ? f.includes(v) : f === v);
  return Object.keys(BRANDS).filter(id => {
    const b = BRANDS[id];
    return ok(b.group, filter.group) && ok(b.type, filter.type) && ok(b.src, filter.src) && (filter.part === undefined || b.parts[filter.part]);
  });
}

/** פרטי המותג: שם בעברית, סוג עסק (kind בעברית, type באנגלית), קבוצה, צבעים, החלקים ומידותיהם */
export function meta(id) { return BRANDS[id] || null; }

/** החלקים שיש למותג */
export function parts(id) { return BRANDS[id] ? Object.keys(BRANDS[id].parts) : []; }

function loadFile(name) {
  let p = FILES.get(name);
  if (!p) {
    p = import(`./data/${name}`).then(m => {
      const d = m.default;
      if (name.startsWith('city_')) {
        for (const key in d) { const [id, part] = key.split('/'); (DATA.get(id) || DATA.set(id, {}).get(id))[part] = d[key]; }
      } else {
        const id = Object.keys(BRANDS).find(k => Object.values(BRANDS[k].files).includes(name));
        const o = DATA.get(id) || DATA.set(id, {}).get(id);
        Object.assign(o, d);
      }
    });
    FILES.set(name, p);
  }
  return p;
}

/** טוען את הנתונים של המותגים (וחלקים מסוימים בלבד, אם ביקשו). בלי ids — את כולם. */
export async function load(ids, partNames) {
  ids = ids ? [].concat(ids) : Object.keys(BRANDS);
  const need = new Set();
  for (const id of ids) {
    const b = BRANDS[id]; if (!b) throw new Error('brands: אין מותג ' + id);
    for (const p in b.files) if (!partNames || [].concat(partNames).includes(p) || (p === 'logo' && b.src === 'hq')) need.add(b.files[p]);
  }
  await Promise.all([...need].map(loadFile));
}

export function isLoaded(id, part = 'logo') { return !!(DATA.get(id) && DATA.get(id)[part]); }

/** הנתונים הגולמיים של חלק (למשל ללוגו של חברת התעופה על המטוס) */
export function raw(id, part = 'logo') { const d = DATA.get(id); return (d && d[part]) || null; }

/**
 * ציור חלק של מותג במלבן.
 * part: 'logo' | 'poster' | 'rear' | 'side' | 'wrap' (מותגי העיר) | 'sign' (המותגים באיכות מלאה)
 * opts.fit: 'contain' (ברירת מחדל) | 'cover' | 'fill' — למותגי העיר; opts.night — למותגים באיכות מלאה (כמו אצל המעצב).
 */
export function draw(ctx, id, part = 'logo', x = 0, y = 0, w, h, opts = {}) {
  const b = BRANDS[id]; if (!b || !b.parts[part]) return false;
  const P = raw(id, part); if (!P) return false;
  const [pw, ph] = b.parts[part];
  if (w === undefined) w = pw; if (h === undefined) h = (w * ph) / pw;
  if (b.src === 'tcb') { drawFine(ctx, P, x, y, w, h, opts.fit || 'contain', canvas); return true; }
  const src = P.kind === 'composite' ? raw(id, 'logo') : null;
  if (P.kind === 'composite' && !src) return false;
  drawBoxed(ctx, P, x, y, w, h, opts, src);
  return true;
}

/** קנבס של חלק בגודל נתון (לטקסטורה בתלת־ממד). בלי w/h — הגודל המקורי. */
export function texture(id, part = 'logo', w, h, opts = {}) {
  const b = BRANDS[id]; if (!b || !b.parts[part] || !raw(id, part)) return null;
  const [pw, ph] = b.parts[part];
  if (!w) { w = pw; h = ph; } else if (!h) h = Math.round((w * ph) / pw);
  if (b.src === 'hq' && raw(id, part).kind !== 'composite' && w === pw && h === ph) return rectTexture(raw(id, part));
  const c = canvas(w, h); draw(c.getContext('2d'), id, part, 0, 0, w, h, opts); return c;
}

export { compose, rectTexture };
