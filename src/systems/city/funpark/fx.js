// זיקוקים מעל הים, ותקלת רכבת ההרים (r8-park) — למשימות של הפארק ולמופע הערב הקבוע שנשאר אחריהן.
// הניצוצות הם "עצמות" של רשת החלקים הנעים (movers.js): בלי קריאת ציור נוספת ובלי אורות חיים.
import { F, PARK } from './plan.js';
import { firework } from './parts.js';

const N = 10, SHOTS = [];
export function createFx({ M, call }) {
  const k = M.add('fw', N, firework), L = Array.from({ length: N }, () => ({ t: -1 })), m = { e: null }; let show = 0, next = 0, cx = 0, count = 0; void SHOTS; void m;
  const put = (i, x, y, z, s, a) => { M.stand(k + i, x, y, z, a, s); };
  const A = {
    /** רקטה אחת; x0,z0 — מאיפה היא יוצאת */
    fire(x0 = PARK.x0 - 2, z0 = 1450) { const i = L.findIndex((q) => q.t < 0); if (i < 0) return false; const h = 48 + Math.random() * 30; L[i] = { t: 0, x0, z0, x: x0 - 26 - Math.random() * 34, z: z0 + (Math.random() - 0.5) * 60, h, r: 13 + Math.random() * 10, a: Math.random() * 6, up: 1.15 + Math.random() * 0.3, boom: false }; count++; call('audio', 'play', 'whoosh', { volume: 0.5, pos: { x: x0, y: F, z: z0 } }); return true; },
    show(sec = 36) { show = sec; next = 0; }, on: () => show > 0 || L.some((q) => q.t >= 0), left: () => Math.max(0, show), count: () => count,
    step(dt) {
      if (show > 0) { show -= dt; next -= dt; if (next <= 0) { const end = show < 6; next = end ? 0.28 : 0.55 + Math.random() * 0.6; cx = (cx + 1) % 3; A.fire(PARK.x0 - 2, [1425, 1450, 1478][cx]); if (end) A.fire(PARK.x0 - 2, [1478, 1425, 1450][cx]); } }
      for (const q of L) { if (q.t < 0) continue; q.t += dt; if (!q.boom && q.t > q.up) { q.boom = true; call('audio', 'play', 'boom', { volume: 0.45, pos: { x: q.x, y: q.h, z: q.z } }); } if (q.t > q.up + 2.1) q.t = -1; }
    },
    draw() {
      for (let i = 0; i < N; i++) {
        const q = L[i]; if (q.t < 0) { M.hide(k + i); continue; }
        if (q.t < q.up) { const u = q.t / q.up, e = 1 - (1 - u) ** 2; put(i, q.x0 + (q.x - q.x0) * u, F + (q.h - F) * e, q.z0 + (q.z - q.z0) * u, 0.55, q.t * 9); continue; }
        const u = q.t - q.up; if (u > 1.35 && Math.floor(u * 22) % 2) { M.hide(k + i); continue; } // נצנוץ בסוף
        put(i, q.x, q.h - u * u * 2.6, q.z, q.r * (1 - Math.exp(-3.4 * u)), q.a + u * 0.15);
      }
    },
    clear() { show = 0; for (const q of L) q.t = -1; },
  };
  return A;
}
