// ה-Worker של אריזת האריחים (tiles.js): "מוכן" בעלייה; { id, job } → { id, out } (מועבר בלי העתקה), או { id, error, job } — הקלט
// חוזר, והחוט הראשי אורז בעצמו.
// אחרי האריזה הוא נשאר ושומר את הרצפות (surface.js): { surf, x, z, r } → המשטחים שסביב הנקודה.
import { packPair, transfers } from './tiles.js';
import { createStore } from './surface.js';
import { free } from '../../shared/free.js';

const store = createStore();

self.onmessage = (e) => {
  const { id, job, surf } = e.data;
  if (surf === -1) { try { store.built(e.data); } catch { /* */ } return; } // פרטים שנבנו תוך כדי המשחק
  if (surf) {
    let r = null;
    try { r = store.query(e.data.x, e.data.z, e.data.r); } catch { /* בלי תשובה — הגובה לפי סוג השטח */ }
    self.postMessage({ surf, tris: store.size(), ...r }, r ? [r.start.buffer, r.idx.buffer, r.tri.buffer] : []);
    return;
  }
  try {
    const out = packPair(job);
    try {
      const all = [...job.A, ...job.B];
      for (const t of all) for (const g of [t.ground, t.base]) if (g) store.ground(g);
      for (const t of all) if (t.marks) store.ramps(t.marks);
      for (const t of all) for (const g of [t.walls, t.bld]) if (g) store.built(g);
    } catch { /* רק הנעליים — האריזה עצמה תקינה */ }
    self.postMessage({ id, out }, transfers(out));
    for (const t of [...job.A, ...job.B]) for (const k in t) if (t[k] && t[k].p) free(t[k].p, t[k].n, t[k].c, t[k].f, t[k].q); // הקלט — עד 130 מ"ב שאף אחד לא היה מפנה
  } catch (err) {
    self.postMessage({ id, error: String((err && err.message) || err), job });
  }
};
self.postMessage({ ready: true });
