// הציור המקורי של הלוגו (המלא, המאורך והסמל), קובץ שנטען לבד במסך הטעינה (core/main.js) ונמסר ל-turbo_logo.js. בלי קובץ תמונה:
// שכבות של מסלולים (tools/turbo_logo_art.py). כל ציור נצבע פעם אחת לקנבס שקוף, ומשם מוקטן בחצאים — חד ובלי נצנוץ. אם הקובץ לא נטען נשאר הלוגו הווקטורי.
import DATA from '../../quarry/brands/data/turbo_art.js';
import { dec, smooth } from '../../quarry/brands/tcb.js';

const CACHE = new Map(), mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/** רמות של ציור: [מלא, חצי, רבע…] */
function levels(kind) {
  let L = CACHE.get(kind); if (L) return L;
  const P = DATA[kind], [bx, by, bw, bh] = P.box, c = mk(bw / 2, bh / 2), g = c.getContext('2d'); // הנתונים כפולים מהגודל שצריך
  g.scale(0.5, 0.5); g.translate(-bx, -by); for (const [q, d] of P.L) { g.fillStyle = q; g.fill(smooth(dec(d)), 'evenodd'); }
  L = [c]; while (L.length < 4) { const p = L[L.length - 1], n = mk(p.width / 2, p.height / 2), k = n.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(p, 0, 0, n.width, n.height); L.push(n); }
  CACHE.set(kind, L); return L;
}
export const aspect = (kind) => DATA[kind].box[2] / DATA[kind].box[3];
/** מצייר במלבן. px — כמה פיקסלים של קנבס ליחידה */
export function drawArt(g, kind, x, y, w, h, px) {
  const L = levels(kind); let i = 0; while (i + 1 < L.length && L[i + 1].width >= w * px) i++;
  g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(L[i], x, y, w, h); g.restore();
}
