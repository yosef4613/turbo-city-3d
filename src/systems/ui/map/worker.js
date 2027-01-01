// ה-Worker של המפה הצבעונית (r8-map): מקבל את נתוני העולם בחלקים, מכין את הצייר (painter.js), ומחזיר משבצות מוכנות.
// הכול מחוץ לחוט הראשי: המשחק לא מחכה לציור. בקשה אחת בכל פעם; tiles.js מחליט מה דחוף.
import { createPainter } from './painter.js';

let world = null, painter = null, making = null, looks = null, region = null, area = null;
// הציור במעבד, בחוט הזה: קנבס של הכרטיס היה תופס את הכרטיס באמצע פריים של המשחק, וכל convertToBlob היה מחכה לו (pc2, ‏3.6: פריימים של 100–133 מ"ש בעמידה)
const mk = (w, h) => { const c = new OffscreenCanvas(w, h); c.getContext('2d', { willReadFrequently: true }); return c; };
const cvs = {};
const pause = () => new Promise((r) => setTimeout(r, 0));

async function prepare() {
  const t0 = performance.now(), it = createPainter(world, looks, mk, region, area || undefined);
  let r = it.next(), t = t0;
  while (!r.done) { if (performance.now() - t > 40) { await pause(); t = performance.now(); } r = it.next(); }
  painter = r.value;
  world = looks = null; // הצייר מחזיק את מה שהוא צריך
  postMessage({ t: 'ready', ms: Math.round(performance.now() - t0), ids: painter.ids });
}
onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.t === 'part') { world = world || {}; for (const k of Object.keys(m.data)) world[k] = Array.isArray(world[k]) ? world[k].concat(m.data[k]) : m.data[k]; return; }
    if (m.t === 'looks') { looks = looks || new Map(); for (const [k, v] of m.data) looks.set(k, v); return; }
    if (m.t === 'go') { region = m.region; area = m.area; making = prepare(); await making; return; }
    if (making) await making;
    if (!painter) return;
    if (m.t === 'sprite') {
      const s = painter.sprite(m.id, m.H, m.night), b = s && s.cv.transferToImageBitmap();
      postMessage({ t: 'sprite', id: m.id, night: m.night, b, w: s && s.w, h: s && s.h, ax: s && s.ax, ay: s && s.ay, real: s && s.real, at: s && s.at }, b ? [b] : []);
      return;
    }
    if (m.t === 'tile') { // m: key, L (פיקסלים למטר), i, j, T (פיקסלים בתוך המשבצת), G (שוליים), night, bmp — רוצים תמונה עכשיו, blob — גם דחוס לשמירה
      const t0 = performance.now(), W = m.T + 2 * m.G, c = cvs[W] || (cvs[W] = mk(W, W)), g = c.getContext('2d');
      painter.paint(g, W, region[0] + (m.i * m.T - m.G) / m.L, region[1] + (m.j * m.T - m.G) / m.L, m.L, m.night);
      const blob = m.blob ? await c.convertToBlob({ type: 'image/webp', quality: 0.86 }) : null;
      const b = m.bmp ? c.transferToImageBitmap() : null;
      postMessage({ t: 'tile', key: m.key, b, blob, ms: performance.now() - t0 }, b ? [b] : []);
    }
  } catch (err) { postMessage({ t: 'error', key: m.key, id: m.id, msg: String((err && err.message) || err) }); }
};
