// ה-Worker של אריזת האריחים (tiles.js): "מוכן" בעלייה; { id, job } → { id, out } (מועבר בלי העתקה), או { id, error, job } — הקלט
// חוזר, והחוט הראשי אורז בעצמו.
import { packPair, transfers } from './tiles.js';

self.onmessage = (e) => {
  const { id, job } = e.data;
  try {
    const out = packPair(job);
    self.postMessage({ id, out }, transfers(out));
  } catch (err) {
    self.postMessage({ id, error: String((err && err.message) || err), job });
  }
};
self.postMessage({ ready: true });
