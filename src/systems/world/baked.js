// הרסטר של מסכות הקרקע (masks.js · rasterSteps) מוכן מראש: הוא תלוי רק בנתוני העולם, ולכן הבנייה (vite.config.js · bakePlugin)
// מחשבת אותו פעם אחת וכותבת data/baked/world_masks.json — כל מערך דחוס (deflate) ובקידוד של חבילות הקול. במשחק הפריסה רצה
// מחוץ לחוט הראשי (DecompressionStream). אין קובץ (שרת פיתוח), אין תמיכה, או שהנתונים שונים מאלה של הבנייה — מחשבים כרגיל.
import { decodeVoice } from '../../../data/voices/decode.js';

export const MASKS_FILE = 'baked/world_masks.json';
export const MASK_KEYS = ['road', 'blk', 'dIdx', 'texA', 'texB', 'texC'];

/** טביעת אצבע של מה שהרסטר קורא מהעולם (FNV-1a על המספרים) */
export function masksKey(world) {
  const f = new Float64Array(1), u = new Uint32Array(f.buffer);
  let h = 0x811c9dc5, n = 0;
  const num = (v) => { f[0] = +v || 0; h = Math.imul(h ^ u[0], 16777619); h = Math.imul(h ^ u[1], 16777619); n++; };
  const str = (s) => { s = String(s ?? ''); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); n++; };
  const poly = (p) => { if (!Array.isArray(p)) { num(-1); return; } num(p.length); for (const q of p) { num(q[0]); num(q[1]); } };
  for (const a of world.areas || []) { str(a.kind); poly(a.poly); }
  const R = world.roads || {};
  for (const k of Object.keys(R.classes || {}).sort()) { str(k); num(R.classes[k].width); }
  for (const e of R.edges || []) { str(e.cls); num(e.bridge ? 1 : 0); poly(e.pts); }
  for (const q of R.nodes || []) if (q.kind === 'roundabout') { num(q.x); num(q.z); num(q.r); }
  for (const b of world.buildings || []) poly(b.poly);
  for (const d of world.districts || []) { str(d.style); poly(d.poly); }
  return (h >>> 0).toString(16) + '-' + n;
}

const inflate = (s) => new Response(new Blob([decodeVoice(s)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();

/** הרסטר מהקובץ, או null */
export async function loadMasks(ctx, world) {
  try {
    if (typeof DecompressionStream === 'undefined') return null;
    const j = await ctx.data.json(MASKS_FILE);
    if (!j) return null;
    if (j.key !== masksKey(world)) { ctx.warn('world: המסכות המוכנות לא של הנתונים האלה — מחשבים'); return null; }
    const bufs = await Promise.all(MASK_KEYS.map((k) => inflate(j[k]))), out = {};
    MASK_KEYS.forEach((k, i) => { out[k] = new Uint8Array(bufs[i]); });
    return MASK_KEYS.every((k) => out[k].length === j.size[k]) ? out : null;
  } catch (e) { ctx.warn('world: המסכות המוכנות לא נפתחו — מחשבים. ' + (e && e.message)); return null; }
}
