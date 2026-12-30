// r7-villas: ציור הסירות החונות באי הדקל מתוך הדגמים של הסירות האמיתיות (vehicles/boat_drawn.js). אותה צורה ואותם צבעים,
// ולכן כשעולים על סירה לא רואים חילוף. הגאומטריה נבנית ב-Worker של הדגמים (בבדיקות דטרמיניסטיות — בחוט הראשי).
// כל גוש מצייר [צלליות רחוקות][שאר הגוש][פרטים מקרוב], ו-drawRange בוחר את הטווח לפי המרחק — בלי עוד קריאות ציור.
import { col } from '../geo.js';
import { K } from '../materials.js';
import { drawnBoat, STRIDE } from '../../vehicles/boat_drawn.js';
import { mkInfo, sizedBoat } from '../../vehicles/specs.js';
import { moorPart } from '../../../shared/moorings.js';

const SEA = 0.25; // פני המים כפי שהם מצוירים

const keyOf = (s) => `${s.type}|${s.stripe}|${s.up.engine}${s.up.fishing}${s.up.elec}${s.up.design}`;

export function createBoatDraw(ctx) {
  const got = new Map(), asked = new Map();
  // ?boatworker — בדיקה של המסלול האמיתי (Worker) גם תחת ?test
  const sync = () => typeof Worker === 'undefined' || (!(ctx.params && ctx.params.has('boatworker')) && !!(ctx.sync ?? ctx.test));
  let w = null, dead = false, left = 0;
  const local = (key) => { const s = asked.get(key); try { got.set(key, drawnBoat(s.type, { stripe: s.stripe, up: s.up })); } catch (e) { got.set(key, null); ctx.warn('אי הדקל: סירה — ' + (e && e.message)); } };
  const fail = () => { if (w) { w.terminate(); w = null; } left = 0; for (const key of asked.keys()) if (!got.has(key)) local(key); };
  function request(specs) {
    const list = [];
    for (const s of specs) { const key = keyOf(s); if (!asked.has(key)) { asked.set(key, s); list.push({ key, type: s.type, custom: { stripe: s.stripe, up: s.up } }); } }
    if (!list.length || sync()) return;
    try {
      if (!w) {
        w = new Worker(new URL('../../vehicles/geo_worker.js', import.meta.url), { type: 'module' });
        w.onmessage = (e) => {
          const d = e.data || {};
          if (!d.drawn) return;
          if (d.G) got.set(d.drawn, d.G); else local(d.drawn);
          if (--left <= 0 && w) { w.terminate(); w = null; }
        };
        w.onerror = () => { if (!dead) fail(); };
      }
      left += list.length;
      w.postMessage({ drawn: list });
    } catch { fail(); }
  }
  const ready = (s) => { const key = keyOf(s); if (!got.has(key) && (sync() || !w)) local(key); return got.has(key); };

  /** סירה אחת אל Geo: מרכז x,z וכיוון h; level — 'near' | 'far'. מחזיר את טווח הקודקודים [from, to) */
  function emit(g, s, x, z, h, level) {
    const from = g.count, G = got.get(keyOf(s));
    if (!G) return [from, from];
    const A = G[level], sc = mkInfo(sizedBoat(s.type, s.L, s.B)).sc || [1, 1, 1], [kx, ky, kz] = sc;
    const c = Math.cos(h), n = Math.sin(h), hull = col(s.color);
    while (g.count + A.length / STRIDE > g.cap) g.grow();
    for (let i = 0; i < A.length; i += STRIDE) {
      const X = A[i] * kx, Z = A[i + 2] * kz;
      let nx = A[i + 3] / kx, ny = A[i + 4] / ky, nz = A[i + 5] / kz;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const p = A[i + 9] > 0.5;
      g.v(x + X * c - Z * n, SEA + A[i + 1] * ky, z + X * n + Z * c, nx * c - nz * n, ny, nx * n + nz * c,
        p ? hull[0] * A[i + 6] : A[i + 6], p ? hull[1] * A[i + 7] : A[i + 7], p ? hull[2] * A[i + 8] : A[i + 8], 0, 0, K.PLAIN, 0, 3, 0);
    }
    return [from, g.count];
  }
  return { request, ready, emit, dispose() { dead = true; if (w) w.terminate(); w = null; got.clear(); asked.clear(); } };
}

/** הטווחים של הסירות בגוש, אל רישום הסירות (הסתרה כשעולים) */
export function moorBoats(geo, parts) { for (const [id, a, b, key] of parts) moorPart(id, key || 'near', geo, a, b); }
