// הראש של יוסף ב-Worker (core/prebuild.js): head.js כמו שהוא, והקנבסים עוברים כפיקסלים (קנבס לא עובר בין חוטים).
// packHead — ב-Worker · unpackHead — בחוט הראשי: אותו מבנה בדיוק ש-buildHead מחזיר.
import { buildHead } from './head.js';

const CANVASES = ['canvas', 'eyeCanvas', 'roughCanvas'];
export function packHead({ C, o }) {
  const h = buildHead(C, o), px = {};
  if (!h.canvas) throw new Error('אין OffscreenCanvas'); // נופלים לבנייה בחוט הראשי
  for (const k of CANVASES) {
    const c = h[k];
    px[k] = c ? { w: c.width, h: c.height, data: c.getContext('2d').getImageData(0, 0, c.width, c.height).data } : null;
  }
  return { parts: h.parts, px };
}
export function unpackHead(r) {
  if (!r || !r.px) return null;
  const out = { parts: r.parts };
  for (const k of CANVASES) {
    const p = r.px[k];
    if (!p) { out[k] = null; continue; }
    const c = out[k] = document.createElement('canvas');
    c.width = p.w; c.height = p.h;
    c.getContext('2d').putImageData(new ImageData(p.data, p.w, p.h), 0, 0);
  }
  return out;
}
