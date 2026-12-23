// הלוגו החי ב-Worker (logo_view.js): הפענוח, הציור של השכבות וההנפשה — על OffscreenCanvas, מחוץ לחוט הראשי.
// כך הלוגו לא מתחרה על הטעינה, וממשיך לזוז חלק גם כשהחוט הראשי עסוק בבניית העיר. הציור עצמו — logo.js, כמו שהוא.
import { makeLogo, logoReady, LOGO_W as W, LOGO_H as H } from './logo.js';

const views = new Map(); // id → { c, g, R, k, fps, last, t0 }
let running = false;
const raf = typeof requestAnimationFrame === 'function' ? (f) => requestAnimationFrame(f) : (f) => setTimeout(() => f(performance.now()), 16);

// אותו חישוב כמו mount ב-logo.js: הגודל לפי רוחב האלמנט, מעוגל ל-0.05
function size(v, w, dpr) {
  const k = Math.round(((w * dpr) / W) * 20) / 20;
  if (v.R && Math.abs(k - v.k) <= 0.04) return;
  if (v.R) v.R.free();
  v.R = makeLogo(k); v.k = k;
  v.c.width = Math.ceil(W * k); v.c.height = Math.ceil(H * k);
}
function draw(v, now) {
  if (!v.R) return;
  const g = v.g || (v.g = v.c.getContext('2d'));
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, v.c.width, v.c.height); g.setTransform(v.k, 0, 0, v.k, 0, 0);
  v.R.draw(g, (now - v.t0) / 1000);
}
function tick() {
  const now = performance.now();
  let any = false;
  for (const v of views.values()) {
    if (!v.fps) continue;
    any = true;
    if (now - v.last < 1000 / v.fps - 3) continue;
    v.last = now;
    draw(v, now);
  }
  running = any;
  if (any) raf(tick);
}
const wake = () => { if (!running) { running = true; raf(tick); } };

self.onmessage = async (e) => {
  const m = e.data;
  if (m.t === 'mount') {
    const v = { c: m.canvas, g: null, R: null, k: 0, fps: 0, last: 0, t0: performance.now() };
    views.set(m.id, v);
    const d = await logoReady();
    if (!views.has(m.id)) return;
    try {
      if (!d) throw new Error('אין נתונים');
      size(v, v.w || m.w, m.dpr);
      if (!v.R || !v.R.ok) throw new Error((v.R && v.R.err) || 'הלוגו לא נבנה');
      draw(v, performance.now());
    } catch (err) { views.delete(m.id); self.postMessage({ id: m.id, ok: false, error: String((err && err.message) || err) }); return; }
    self.postMessage({ id: m.id, ok: true });
    v.fps = v.want === undefined ? m.fps : v.want;
    wake();
    return;
  }
  const v = views.get(m.id);
  if (!v) return;
  if (m.t === 'size') { if (v.R) { size(v, m.w, m.dpr); draw(v, performance.now()); } else v.w = m.w; }
  else if (m.t === 'fps') { v.want = m.fps; if (v.R) { v.fps = m.fps; wake(); } }
  else if (m.t === 'stop') { views.delete(m.id); if (v.R) v.R.free(); v.c.width = v.c.height = 0; }
};
