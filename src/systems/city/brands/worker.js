// מפענח המותגים של העיר — Web Worker (סבב 4). כל הציור הכבד (מלבני Q89 של המעצב והסמלים, נתיבי TCB של העטיפות)
// רץ כאן על OffscreenCanvas; חוזר ImageBitmap בדיוק בגודל התא באטלס (מועבר בלי העתקה) — בחוט הראשי רק העלאה חלקית.
//   קלט: { key, kind: 'rects' | 'tcb', part, w, h, bg, pad, fit: 'contain' | 'cover', trim }
//   פלט: { key, bmp } או { key, error }
import { texture } from '../../../../quarry/brands/rects.js';
import { drawFine } from '../../../../quarry/brands/tcb.js';
import { render, renderCell } from './paint.js';

// קנבסים קבועים לפי גודל (בזיכרון הרגיל), ולא חדש לכל ציור: יצירת קנבס דו־ממדי ב-Worker (וגם transferToImageBitmap, שמרוקן אותו)
// ממתינה לתשובה מהחוט הראשי — ובעלייה הוא עסוק בבניית העיר. נמדד (96 לוגואים, חוט ראשי בחתיכות של 70 מ"ש): 15.2 שנ' ← 3.6
const POOL = new Map(), POOL_MAX = 48;
function pooled(w, h, tag) {
  w = Math.max(1, w); h = Math.max(1, h);
  const k = tag + w + 'x' + h;
  let c = POOL.get(k);
  if (c) {
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'low';
    return c;
  }
  if (POOL.size >= POOL_MAX) POOL.clear();
  c = new OffscreenCanvas(w, h);
  c.getContext('2d', { willReadFrequently: true });
  POOL.set(k, c);
  return c;
}
const mk = (w, h) => pooled(w, h, 's');

// אחת אחרי השנייה — הקנבסים משותפים, ו-createImageBitmap (העתקה) אסינכרוני
const Q = [];
let on = false;
async function run() {
  on = true;
  while (Q.length) {
    const job = Q.shift();
    try {
      if (job.kind === 'cell') { const r = renderCell(job, { drawFine, mk: (w, h, t) => pooled(w, h, t || 'o') }); self.postMessage({ key: job.key, bmp: r }, r.levels.map((l) => l.data.buffer)); continue; }
      const out = pooled(job.w, job.h, 'o');
      render(out.getContext('2d'), job, { texture, drawFine, mk });
      const bmp = await createImageBitmap(out);
      self.postMessage({ key: job.key, bmp }, [bmp]);
    } catch (err) {
      self.postMessage({ key: job.key, error: String((err && err.message) || err) });
    }
  }
  on = false;
}
self.onmessage = (e) => { Q.push(e.data || {}); if (!on) run(); };
