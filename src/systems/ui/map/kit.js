// ערכת הציור התלת־ממדית של המפה (r8-map): פאות במטרים (x מזרחה, y למעלה, z דרומה) → קנבס דו־ממדי, במבט מלמעלה עם
// נטייה קלה מדרום. ממוין מהרחוק לקרוב. משמשת את הבניינים המיוחדים במשבצות ואת הדמויות של המקומות המפורסמים (minis.js).
export const TAU = Math.PI * 2;
const SUN = [-0.5, 0.72, -0.38]; // מצפון־מערב, כמו ההצללה של הגבעות
const cache = new Map();
export function rgbOf(c) {
  if (typeof c !== 'string') return c;
  let v = cache.get(c);
  if (!v) { const n = parseInt(c.slice(1), 16); v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; cache.set(c, v); }
  return v;
}
export const css = (c, f = 1) => { const v = rgbOf(c); return `rgb(${Math.min(255, v[0] * f) | 0},${Math.min(255, v[1] * f) | 0},${Math.min(255, v[2] * f) | 0})`; };
export const mixc = (a, b, t) => { const p = rgbOf(a), q = rgbOf(b); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; };

/** proj(x, y, z) → [X, Y] בקנבס; hair — עובי שערה ביחידות הקנבס */
export function createKit(g, proj, hair = 0.4) {
  const F = [];
  const K = {
    F, proj,
    // פאה: נקודות [x,y,z]; הבהירות לפי הנורמל. o: flat — בלי הצללה, line — צבע קו, bias — קרבה, glow — מאיר בלילה
    face(p, c, o = {}) {
      let f = 1;
      if (!o.flat) {
        const a = p[0], b = p[1], d = p[p.length - 1];
        let nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        if (ny < -0.01 || (Math.abs(ny) <= 0.01 && nz < 0)) { nx = -nx; ny = -ny; nz = -nz; } // הצד שרואים: למעלה או דרומה
        f = 0.82 + 0.34 * Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) + 0.04 * ny;
      }
      let d = 0; for (const q of p) d += q[2] + q[1] * 0.5;
      F.push({ d: d / p.length + (o.bias || 0), p, c: o.flat ? c : rgbOf(c).map((v) => v * f), o });
      return K;
    },
    ring: (cx, cz, r, n = 16, a0 = 0) => Array.from({ length: n }, (_, i) => [cx + Math.cos(a0 + (i / n) * TAU) * r, cz + Math.sin(a0 + (i / n) * TAU) * r]),
    rect(cx, cz, w, d, ang = 0) { const c = Math.cos(ang), s = Math.sin(ang); return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [cx + a * c - b * s, cz + a * s + b * c]); },
    // מנסרה (אפשר מתחדדת: ring2 — הטבעת העליונה)
    prism(ring, y0, y1, c, top = c, o = {}) {
      const up = o.top || ring, n = ring.length;
      let A = 0; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; }
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = ring[i], b = ring[j], nz = (a[0] - b[0]) * Math.sign(A);
        if (nz <= 0 && !o.all) continue; // רק קירות שפונים דרומה נראים
        K.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [up[j][0], y1, up[j][1]], [up[i][0], y1, up[i][1]]], c, o);
      }
      if (top) K.face(up.map((p) => [p[0], y1, p[1]]), top, { ...o, bias: (o.bias || 0) + 0.01 });
      return K;
    },
    box: (cx, cz, w, d, y0, y1, c, top, ang = 0, o) => K.prism(K.rect(cx, cz, w, d, ang), y0, y1, c, top === undefined ? c : top, o),
    cyl: (cx, cz, r0, r1, y0, y1, c, top, n = 14, o = {}) => K.prism(K.ring(cx, cz, r0, n), y0, y1, c, top === undefined ? c : top, { ...o, top: K.ring(cx, cz, Math.max(0.01, r1), n) }),
    dome(cx, cz, r, y0, h, c, n = 16, m = 5, o = {}) {
      for (let k = 0; k < m; k++) { const a = (k / m) * Math.PI / 2, b = ((k + 1) / m) * Math.PI / 2; K.cyl(cx, cz, r * Math.cos(a), r * Math.cos(b), y0 + h * Math.sin(a), y0 + h * Math.sin(b), c, null, n, { ...o, all: true, bias: (o.bias || 0) + k * 0.4 }); }
      return K;
    },
    // גג משופע על מלבן (gable — גמלון לאורך w)
    roof(cx, cz, w, d, y0, h, c, ang = 0, gable = false) {
      const co = Math.cos(ang), s = Math.sin(ang), P = (a, b, y) => [cx + a * co - b * s, y, cz + a * s + b * co], e = gable ? w / 2 : Math.max(0, w / 2 - d / 2);
      const A = P(-w / 2, -d / 2, y0), B = P(w / 2, -d / 2, y0), C = P(w / 2, d / 2, y0), D = P(-w / 2, d / 2, y0), L = P(-e, 0, y0 + h), R = P(e, 0, y0 + h);
      K.face([A, B, R, L], c); K.face([B, C, R], c); K.face([D, L, A], c); K.face([L, R, C, D], c, { bias: 0.1 });
      return K;
    },
    line(p, q, w, c, o = {}) { F.push({ d: (p[2] + q[2]) / 2 + (p[1] + q[1]) * 0.25 + (o.bias || 0), p: [p, q], c, w, o }); return K; },
    flush(night = false) {
      F.sort((a, b) => a.d - b.d);
      g.lineJoin = 'round';
      for (const f of F) {
        g.beginPath();
        f.p.forEach((q, i) => { const s = proj(q[0], q[1], q[2]); if (i) g.lineTo(s[0], s[1]); else g.moveTo(s[0], s[1]); });
        const c = night ? (f.o.glow && (f.w || f.o.flat) ? rgbOf(f.o.glow) : f.o.glow ? mixc(rgbOf(f.c).map((v, i) => v * [0.52, 0.56, 0.82][i]), f.o.glow, 0.62) : mixc(rgbOf(f.c).map((v, i) => v * [0.52, 0.56, 0.82][i]), '#2a3670', 0.1)) : f.c;
        if (f.w) { g.strokeStyle = css(c); g.lineCap = 'round'; g.lineWidth = Math.max(hair, f.w * (proj.s || 1)); g.stroke(); continue; }
        g.closePath();
        g.fillStyle = css(c); g.fill();
        g.strokeStyle = f.o.line && !night ? f.o.line : css(c); g.lineWidth = f.o.line ? hair : hair * 0.6; g.stroke(); // סוגר את התפרים בין הפאות
      }
      F.length = 0;
    },
  };
  return K;
}
