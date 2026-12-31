// טורבו בקנבס: הצבעים, הטקסט הנטוי, ושלטים מוכנים. הלוגו עצמו מוגדר רק ב-turbo_logo.js — כאן רק מסדרים אותו.
import { LOGO, turboLogo, turboLong, turboEmblem, turboWord } from './turbo_logo.js';
export { LOGO, turboLogo, turboLong, turboEmblem, turboWord, turboPlate, BOLT_PTS } from './turbo_logo.js';

export const TURBO = { yellow: '#F5B700', bright: '#ffc21a', dark: '#14161a', red: '#e8402a', white: '#ffffff' };
export const TURBO_FONT = '"Arial Black", Heebo, Arial, "Liberation Sans", "DejaVu Sans", sans-serif';

/** השם הקודם של הסמל — לענפים שעוד קוראים לו. בקוד חדש: turboEmblem */
export const turboMark = (g, cx, cy, r) => turboEmblem(g, cx, cy, r * 1.12);

/** טקסט עברי נטוי ממורכז, מתוח לרוחב maxW (עד kMax פי הרוחב הטבעי) */
export function turboText(g, t, x, y, px, maxW, color, kMax = 1) {
  g.save();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.font = `900 ${px}px ${TURBO_FONT}`;
  const k = Math.min(kMax, maxW / g.measureText(t).width);
  g.translate(x, y); g.transform(1, 0, -0.16, 1, 0, 0); g.scale(k, 1);
  g.fillStyle = color; g.fillText(t, 0, 0);
  g.restore();
}

/** שלט שלם: רקע כהה, מסגרת זהב, הלוגו (המאורך בשלט רחב, המלא בשלט גבוה) ושורה קטנה מתחתיו. full — תמיד המלא */
export function turboSign(g, w, h, { sub = '', full = w / h < 2.6, bg = null } = {}) {
  const e = Math.max(2, Math.min(w, h) * 0.035);
  g.fillStyle = LOGO.gold; g.fillRect(0, 0, w, h);
  const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#23262c'); q.addColorStop(1, LOGO.dark);
  g.fillStyle = bg || q; g.fillRect(e, e, w - e * 2, h - e * 2);
  const p = e * 1.7, H = h * (sub ? 0.77 : 1) - p * (sub ? 1 : 2);
  (full ? turboLogo : turboLong)(g, p, p, w - p * 2, H);
  if (sub) turboText(g, sub, w / 2, h * 0.865, h * 0.135, w - p * 4, TURBO.white);
}

/** הלוגו כאלמנט לטלפון ולמסכים. kind: 'full' | 'long' | 'emblem'; הגודל בפיקסלים של CSS */
export function logoEl(kind, w, h = w) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w * 2; c.height = h * 2; c.style.cssText = `width:${w}px;height:${h}px;display:block;flex:none`;
  if (kind === 'emblem') turboEmblem(g, w, h, Math.min(w, h)); else (kind === 'full' ? turboLogo : turboLong)(g, 0, 0, w * 2, h * 2);
  c.setAttribute('aria-label', 'טורבו'); return c;
}
