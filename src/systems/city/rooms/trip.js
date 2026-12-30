// סוף נסיעה (רכבת; ומי שירצה): יוצאים מהפנים ועומדים ביעד, מאחורי מסך קצר עד שהעיר שסביבו נבנתה — כמו הקפיצה של ui/warp.js. גם: מקום פנוי בעולם, והשעון.
import { showOverlay } from '../../../core/interior_overlay.js';

const frame = () => new Promise((r) => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 150); });
/** מקום שאפשר לעמוד בו: יבשה, לא בתוך בניין, לא צמוד לקופסת התנגשות, לא על כביש */
export function freeSpot(ctx, x, z, r = 0.55) {
  const C = ctx.api('city'), W = ctx.api('world'), y = W.heightAt(x, z); if (!Number.isFinite(y) || (W.isWater && W.isWater(x, z))) return false;
  for (const b of C.collidersNear(x, z, r + 0.2) || []) { if (b.minX > x + r || b.maxX < x - r || b.minZ > z + r || b.maxZ < z - r) continue; if (b.y0 != null && b.y0 > y + 2.1) continue; if (b.y1 != null && b.y1 < y + 0.25) continue; return false; }
  for (const p of (C.polysNear && C.polysNear(x, z, r + 0.2)) || []) { if ((p.y0 != null && p.y0 > y + 2.1) || (p.y1 != null && p.y1 < y + 0.25)) continue; if (inRing(p.ring, x, z, r)) return false; }
  try { const q = ctx.api('traffic').rail(); if (q && q.walk && !q.walk.clearAt(x, z, y)) return false; } catch { /* בלי רכבות */ } // r7-trains: לא מתחת למדרגות התחנה
  return !(C.onRoad && C.onRoad(x, z));
}
function inRing(R, x, z, r) {
  let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [ax, az] = R[i], [bx, bz] = R[j]; if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) c = !c; const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)); if (Math.hypot(ax + dx * u - x, az + dz * u - z) < r) return true; }
  return c;
}
/** מקדם את שעון המשחק ל-(day, tod) שנקבעו ביציאה; אף פעם לא אחורה */
export const clockNow = (ctx) => ctx.clock.day * 1440 + ctx.clock.tod * 60;
export function clockTo(ctx, abs) { if (abs <= clockNow(ctx)) return; const day = Math.floor(abs / 1440); ctx.api('core').setTime((abs - day * 1440) / 60, day); }

/** סוגר את הפנים (R) ומעמיד את יוסף ב-spot {x, z, heading}. o: {title, sub, icon, row, bg, done} */
export async function arriveAt(R, spot, o = {}) {
  const ctx = R.ctx, P = ctx.api('player'), sync = ctx.sync ?? ctx.test, eng = ctx.engine || {};
  const land = () => { R.exit(R.doorId); P.teleport(spot.x, spot.z, spot.heading); if (o.done) o.done(); };
  if (sync) { land(); return; }
  const ov = showOverlay(o.title || 'הגענו', o.sub || 'יוצאים…', 0.2, { icon: o.icon || '●', row: o.row || [], bg: o.bg });
  try {
    await ov.shown; land(); ov.progress(0.4); eng.prep = true; await frame(); await frame();
    const t0 = performance.now(), n = () => { const q = (id) => { try { const s = ctx.api(id); return s.nearPending ? s.nearPending(spot.x, spot.z) || 0 : 0; } catch { return 0; } }; return q('city') + q('world'); }; let n0 = 1;
    while (performance.now() - t0 < 2600) { const k = n(); if (!k) break; n0 = Math.max(n0, k); ov.progress(0.4 + 0.5 * (1 - k / n0)); await frame(); }
    eng.prep = false; await frame(); await frame(); await frame();
  } finally { eng.prep = false; ov.close(0); }
}
