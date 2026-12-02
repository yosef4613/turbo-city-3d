// מפענח הלוגואים של שדה התעופה — Web Worker (סבב 3). עותק זהה: src/systems/traffic/airport/logo_worker.js.
// הלוגואים המקוריים (quarry/brands, hq_*) הם מאות אלפי מלבנים; פענוח שלהם בחוט הראשי תוקע את המשחק לחצי שנייה ללוגו.
// כאן הפענוח רץ ברקע על OffscreenCanvas, וחוזר ImageBitmap (מועבר בלי העתקה).
//   קלט: { key, logo (החלק 'logo' מהנתונים), mode: 'ink' | 'trim', max }
//     ink  — הלבן נמחק לשקיפות (כמו ב-master של העטיפות), בגודל המקורי
//     trim — חיתוך השוליים הלבנים + מרווח 4%, מוקטן כך שהצלע הארוכה ≤ max
//   פלט: { key, bmp, w, h } או { key, error }
import { texture } from '../../../../quarry/brands/rects.js';

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
self.onmessage = (e) => {
  const { key, logo, mode, max } = e.data || {};
  try {
    const src = texture(logo);
    const w = src.width, h = src.height;
    let out;
    if (mode === 'ink') {
      out = new OffscreenCanvas(w, h);
      const g = out.getContext('2d', { willReadFrequently: true });
      g.drawImage(src, 0, 0);
      const img = g.getImageData(0, 0, w, h), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const dist = 255 - Math.min(d[i], d[i + 1], d[i + 2]); d[i + 3] = Math.round(d[i + 3] * clamp((dist - 7) / 48, 0, 1)); }
      g.putImageData(img, 0, 0);
    } else {
      const d = src.getContext('2d').getImageData(0, 0, w, h).data;
      let x0 = w, x1 = -1, y0 = h, y1 = -1;
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
        const i = (y * w + x) * 4;
        if (d[i + 3] > 20 && (d[i] < 232 || d[i + 1] < 232 || d[i + 2] < 232)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 < x0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
      const m = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04);
      x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
      const cw = x1 - x0 + 1, ch = y1 - y0 + 1, s = Math.min(1, (max || 1024) / Math.max(cw, ch));
      out = new OffscreenCanvas(Math.max(1, Math.round(cw * s)), Math.max(1, Math.round(ch * s)));
      // בתוכנה (לא בכרטיס המסך): קנבס מואץ ב-Worker מצייר בתהליך ה-GPU — אותו תהליך שמצייר את המשחק (HD 620)
      const g = out.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(src, x0, y0, cw, ch, 0, 0, out.width, out.height);
    }
    const bmp = out.transferToImageBitmap();
    self.postMessage({ key, bmp, w: bmp.width, h: bmp.height }, [bmp]);
  } catch (err) {
    self.postMessage({ key, error: String((err && err.message) || err) });
  }
};
