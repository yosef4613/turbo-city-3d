// בית השכן (גרסה 7) — מה עושים בפנים: E פותח וסוגר את הארון, המגירה או המקרר שמולכם (interior7.js · createParts).
const NAME = { slide: 'את המגירה', UPFRIDGE: 'את המקרר', R: 'את המקרר', 'lift-in': 'את דלת התריס', BENCH: 'את הספסל', COATS: 'את הארון' };

export function createActions7({ ctx, walker, parts }) {
  const M = parts.list.filter((p) => !p.w); let cur = null;
  // מה מולי: קרוב, בכיוון המבט, ובגובה שמסתכלים אליו
  function look() {
    const s = walker.st, y0 = s.h > 1.45 ? 2.9 : 0; let best = null, bs = 1.55;
    for (const p of M) {
      if ((p.f === 'ground' ? 2.9 : 0) !== y0) continue;
      const dx = p.c[0] - s.x, dz = p.c[2] - s.z, d = Math.hypot(dx, dz); if (d > 1.5) continue;
      const a = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, -dz) - s.yaw), Math.cos(Math.atan2(dx, -dz) - s.yaw))); if (a > 1.0 && d > 0.35) continue;
      const q = d * 0.8 + a * 0.45 + Math.abs(p.c[1] + y0 - (s.h + 1.15 + Math.tan(s.pitch) * d)) * 0.35; if (q < bs) { bs = q; best = p; }
    }
    return best;
  }
  return {
    step() { if (Math.abs(walker.st.h % 2.9) < 0.12 || walker.st.h > 2.8) cur = look(); else cur = null; if (cur && ctx.input.pressed('use')) cur.to = cur.to ? 0 : 1; return false; },
    hint: () => (cur ? { id: 'mv' + cur.i + cur.to, prompt: { keys: ['E'], text: (cur.to ? 'לסגור ' : 'לפתוח ') + (NAME[cur.u] || NAME[cur.k] || 'את הארון'), small: true } } : null),
    frame() {}, dispose() {}, debug: () => ({ cur: cur ? cur.i : null, n: M.length }),
  };
}
