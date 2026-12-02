// מפענח המותגים של העיר — Web Worker (סבב 4). כל הציור הכבד (מלבני Q89 של המעצב והסמלים, נתיבי TCB של העטיפות)
// רץ כאן על OffscreenCanvas; חוזר ImageBitmap בדיוק בגודל התא באטלס (מועבר בלי העתקה) — בחוט הראשי רק העלאה חלקית.
//   קלט: { key, kind: 'rects' | 'tcb', part, w, h, bg, pad, fit: 'contain' | 'cover', trim }
//   פלט: { key, bmp } או { key, error }
import { texture } from '../../../../quarry/brands/rects.js';
import { drawFine } from '../../../../quarry/brands/tcb.js';
import { render } from './paint.js';

const mk = (w, h) => new OffscreenCanvas(Math.max(1, w), Math.max(1, h));
self.onmessage = (e) => {
  const job = e.data || {};
  try {
    const out = mk(job.w, job.h);
    render(out.getContext('2d'), job, { texture, drawFine, mk });
    const bmp = out.transferToImageBitmap();
    self.postMessage({ key: job.key, bmp }, [bmp]);
  } catch (err) {
    self.postMessage({ key: job.key, error: String((err && err.message) || err) });
  }
};
