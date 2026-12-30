// דיג — הדגים: בונה מהצורה שב-species.js גוף מתמשך, סנפירים, עיניים ושפמים; שחייה, פרפור והתנפחות.
// מרחב הדג: אורך 1, החרטום ב-‎z=-0.5 (קדימה), הזנב ב-‎z=+0.5, הגב ‎+y. הגאומטריה משותפת לכל הדגים מאותו מין ורמה.
import * as THREE from 'three';
import { MB, SF, WHITE_UV } from './mb.js';
import { SPECIES, IDS } from './species.js';
import { bodyUV, finUV, ensureCell } from './paint.js';
import { fishInst, setAnim } from './mat.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// עקומה חלקה ומונוטונית דרך הנקודות (Hermite) — בלי "גבנוניות" בין המידות
function curve(P) {
  const n = P.length, d = [], m = new Array(n);
  for (let i = 0; i + 1 < n; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  return (x) => {
    if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1];
    let i = 0; while (x > P[i + 1][0]) i++;
    const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return P[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + P[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2);
  };
}
const WHITE = [1, 1, 1];

// lod 0 — ביד ומקרוב; 1 — בצידנית, בשולחן, ובמים
export function fishGeometry(id, lod = 0) {
  const S = SPECIES[id], k = S.k, m = new MB(), top = curve(S.top), bot = curve(S.bot), wid = curve(S.wid), uT = S.uT;
  const zOf = (u) => -0.5 + u * uT, K = S.und[0], A = S.und[1], md = S.flat ? 2 : 1, cw = S.tuna || S.bill ? 0.5 : 1;
  const env = (s) => A * (S.eel ? 0.3 + 0.7 * s : 0.1 + 0.9 * Math.pow(clamp(s, 0, 1), 1.9));
  const mv = (z, flap = 0) => [env(z + 0.5), K * (z + 0.5), cw, md + clamp(flap, 0, 0.9)];
  const skin = S.skin || (S.scale ? 0.42 : 0.35);
  const bodySf = [skin, 0, S.scale || 0.6, 0], finSf = [0.5, 0, 0, 1];

  // ---------- הגוף ----------
  const R = lod ? (S.eel ? 15 : 10) : (S.eel ? 22 : S.scutes ? 17 : S.barbels && S.barbels.length > 2 ? 18 : 19), H = lod ? 4 : 7, N = H * 2, ex = S.flat ? 0.75 : 0.88;
  const pt = (u, v, sd) => { // נקודה על העור: v מהבטן (0) לגב (1), sd — הצד
    const g = (v - 0.5) * Math.PI, y = Math.sin(g), w = wid(u) * Math.pow(Math.max(0, Math.cos(g)), ex);
    return [sd * w, y > 0 ? top(u) * y : bot(u) * y, zOf(u)];
  };
  const rings = [];
  for (let i = 0; i <= R; i++) {
    const u = Math.pow(i / R, S.bill ? 1 : S.eel ? 1.15 : 1.3), z = zOf(u), ring = [];
    for (let j = 0; j < N; j++) { const sd = j <= H ? 1 : -1, v = j <= H ? j / H : (N - j) / H, p = pt(u, v, sd); ring.push(m.v(p[0], p[1], p[2], bodyUV(k, u, v), WHITE, bodySf, mv(z))); }
    rings.push(ring);
  }
  for (let i = 0; i < R; i++) for (let j = 0; j < N; j++) { const q = (j + 1) % N; m.q(rings[i][j], rings[i + 1][j], rings[i + 1][q], rings[i][q]); }
  { // החרטום
    const c = m.v(0, (top(0) - bot(0)) / 2, -0.5 - Math.min(0.006, wid(0) * 0.4), bodyUV(k, 0, 0.5), WHITE, bodySf, mv(-0.5));
    for (let j = 0; j < N; j++) m.t(c, rings[0][j], rings[0][(j + 1) % N]);
  }

  if (S.tail) { const e = rings[R]; for (let j = 0; j < H; j++) { const a = e[j], b = e[j + 1], c = e[(N - j - 1) % N], d = e[(N - j) % N]; if (a !== d) m.t(a, b, d); if (b !== c) m.t(b, c, d); } } // סוף הגוף סגור (רואים אותו מאחור)

  // ---------- סנפירי גב ובטן ----------
  for (const f of S.fins) {
    const sp = f.spiny || 0, long = f.b - f.a > 0.3, n = lod ? (long ? 8 : 4) : (long ? (S.eel ? 24 : S.barbels ? 13 : 20) : 9), h = curve(f.h.map((y, i) => [i / (f.h.length - 1), y]));
    let p0 = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = f.a + (f.b - f.a) * t, sg = f.top ? 1 : -1, by = (f.top ? top(u) : -bot(u)) * 0.93;
      let hh = Math.max(0.002, h(t)); if (sp && t < sp && !lod && i % 2) hh *= 0.8;
      const z = zOf(u), hz = z + hh * f.rake, uu = t;
      const a = m.v(0, by, z, finUV(k, f.top ? 0 : 2, uu, 0), WHITE, finSf, mv(z)), b = m.v(0, by + sg * hh, hz, finUV(k, f.top ? 0 : 2, uu, 1), WHITE, finSf, mv(hz));
      if (p0) m.q(p0[0], a, b, p0[1]);
      p0 = [a, b];
    }
  }
  if (S.flat) for (const sd of [-1, 1]) { // דג משה רבנו: סנפיר היקפי משני הצדדים, מהעין עד הזנב
    const n = lod ? 8 : 20; let p0 = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 0.04 + 0.94 * t, w = wid(u), hh = 0.05 * Math.pow(Math.sin(Math.PI * clamp(t * 0.96 + 0.03, 0, 1)), 0.45), z = zOf(u);
      const a = m.v(sd * w * 0.95, 0.002, z, finUV(k, 0, t, 0), WHITE, finSf, mv(z)), b = m.v(sd * (w + hh), -0.002, z + hh * 0.35, finUV(k, 0, t, 1), WHITE, finSf, mv(z + hh * 0.35));
      if (p0) m.q(p0[0], a, b, p0[1]); p0 = [a, b];
    }
  }
  if (S.finlets) { // סנפירונים (מקרל, טונה)
    const [n, a, b, h] = S.finlets, c = S.finletCol ? null : 1, uvF = finUV(k, 0, 0.2, 0.3);
    for (const sg of [1, -1]) for (let i = 0; i < n; i++) {
      const u = a + ((b - a) * i) / (n - 1), y = (sg > 0 ? top(u) : -bot(u)) * 0.95, z = zOf(u), L = ((b - a) / n) * uT * 0.95;
      const o = c ? { uv: uvF, col: WHITE } : { uv: WHITE_UV, col: new THREE.Color(S.finletCol).toArray() };
      m.t(m.v(0, y, z, o.uv, o.col, finSf, mv(z)), m.v(0, y, z + L * 0.5, o.uv, o.col, finSf, mv(z + L * 0.5)), m.v(0, y + sg * h, z + L, o.uv, o.col, finSf, mv(z + L)));
    }
  }

  // ---------- הזנב ----------
  if (S.tail) {
    const T = S.tail, n = lod ? 6 : 12, zb = zOf(0.985), hT = top(1) * 0.95, hB = bot(1) * 0.95, L = T.len + 0.012, rows = [];
    const flat = S.flat;
    for (let r = 0; r <= 2; r++) {
      const row = [], q = r / 2;
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * 2 - 1, at = Math.abs(t), sg = Math.sign(t) || 1;
        let zl = T.fork >= 0 ? 1 - T.fork * (1 - Math.pow(at, T.kind === 'lunate' ? 1.15 : 1.35)) : 1 + T.fork * Math.pow(at, 2.6);
        let ys = (T.span / 2) * Math.pow(at, T.kind === 'round' ? 0.8 : 0.95);
        if (T.kind === 'hetero') { if (t < 0) { zl *= 0.6; ys *= 0.75; } else ys *= 1.15; }
        if (T.fork > 0 && T.kind !== 'lunate' && at > 0.99) zl *= 0.985;
        const y0 = (t > 0 ? hT : hB) * at, y = sg * (y0 + (ys - y0) * (T.kind === 'lunate' ? Math.pow(q, 0.85) : Math.pow(q, T.fork < 0 ? 0.7 : 0.9))), z = zb + L * zl * q;
        const P = flat ? [y, 0, z] : [0, y, z];
        row.push(m.v(...P, finUV(k, 1, i / n, q), WHITE, finSf, mv(z)));
      }
      rows.push(row);
    }
    for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) m.q(rows[r][i], rows[r + 1][i], rows[r + 1][i + 1], rows[r][i + 1]);
  }
  // ---------- סנפירים זוגיים ----------
  const paired = (f, pel) => {
    const n = lod ? 3 : 6, u = f.u;
    for (const sd of S.flat ? [1] : [1, -1]) {
      const yk = pel ? -0.93 : f.y, g = Math.asin(clamp(yk, -0.98, 1)), w = S.flat ? 0.05 : wid(u) * Math.pow(Math.max(0, Math.cos(g)), ex) * 0.93, y = yk > 0 ? top(u) * yk : bot(u) * yk, z = zOf(u);
      // הכיוון: אחורה והחוצה; סנפיר הבטן — למטה, וסנפיר שטוח (חדקן) — כמעט אופקי
      const out = pel ? 0.32 : f.flat ? 0.85 : 0.55, down = S.flat ? -0.55 : pel ? 0.8 : f.flat ? 0.2 : yk > -0.3 ? 0.12 : 0.38, root = [];
      const ax = [sd * out, -down, 0], al = Math.hypot(out, down), sp = [ax[0] / al, ax[1] / al];
      const c = m.v(sd * w, y, z, finUV(k, 2, 0.5, 0), WHITE, finSf, mv(z));
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = 0.25 + t * (0.55 + f.w / f.len) , r = f.len * (0.62 + 0.38 * Math.sin(Math.PI * clamp(0.28 + t * 0.62, 0, 1))) * (t < 0.02 ? 0.95 : 1) * (1 - 0.35 * t * t);
        const back = Math.cos(a) * r, side = Math.sin(a) * r * (al > 0.6 ? 0.85 : 0.7) + 0.0, zz = z + back * 0.92, P = [sd * w + sp[0] * (r * 0.42 * al + side * 0.15), y + sp[1] * side * 0.9 + (pel ? 0 : (0.5 - t) * f.w * 0.5), zz];
        root.push(m.v(...P, finUV(k, 2, t, 1), WHITE, finSf, mv(zz, pel ? 0.12 : (r / f.len) * 0.75)));
      }
      for (let i = 0; i < n; i++) m.t(c, root[i], root[i + 1]);
    }
  };
  if (S.pec) paired(S.pec, false);
  if (S.pel) paired(S.pel, true);

  // ---------- עיניים ----------
  {
    const [u, yk, r0, iris] = S.eye, r = r0, n = lod ? 6 : 10, ic = new THREE.Color(iris).toArray().map((q) => q * 0.62);
    for (const sd of [1, -1]) {
      const w = wid(u), g = Math.asin(clamp(yk * 0.62 + 0.0, -0.95, 0.95)), y0 = top(u) * Math.sin(g), x0 = sd * w * Math.pow(Math.cos(g), ex), z0 = zOf(u);
      let o = [x0, y0, z0], N0 = [sd * Math.cos(g) , Math.sin(g) * 0.8, -0.12];
      if (S.flat) { const v = sd > 0 ? 0.72 : 0.9; const p = pt(u + (sd > 0 ? 0 : 0.03), v, 1); o = p; N0 = [0.12, 1, -0.05]; }
      const l = Math.hypot(...N0); N0 = N0.map((q) => q / l);
      const a = [0, 0, 1], b0 = [N0[1] * a[2] - N0[2] * a[1], N0[2] * a[0] - N0[0] * a[2], N0[0] * a[1] - N0[1] * a[0]], bl = Math.hypot(...b0), B = b0.map((q) => q / bl), C = [B[1] * N0[2] - B[2] * N0[1], B[2] * N0[0] - B[0] * N0[2], B[0] * N0[1] - B[1] * N0[0]];
      const ring = (q, h, col) => { const out = []; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, c = Math.cos(t) * r * q, s = Math.sin(t) * r * q; out.push(m.v(o[0] + B[0] * c + C[0] * s + N0[0] * h, o[1] + B[1] * c + C[1] * s + N0[1] * h, o[2] + B[2] * c + C[2] * s + N0[2] * h, WHITE_UV, col, SF.eye, mv(o[2]))); } return out; };
      const h = S.flat ? r * 0.9 : r * 0.3, dk = [0.012, 0.012, 0.016], rim = ic.map((q) => q * 0.22);
      const r1 = ring(1.06, -h * 0.5, rim), r2 = ring(0.9, h * 0.62, ic), r3 = ring(0.68, h * 0.92, ic), r4 = ring(0.64, h * 0.93, dk), c = m.v(o[0] + N0[0] * h * 1.1, o[1] + N0[1] * h * 1.1, o[2] + N0[2] * h * 1.1, WHITE_UV, dk, SF.eye, mv(o[2]));
      const J = (P, Q) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.q(P[i], P[j], Q[j], Q[i]); } };
      J(r1, r2); if (!lod) J(r2, r3); const F = lod ? r2 : r4; for (let i = 0; i < n; i++) m.t(F[i], F[(i + 1) % n], c);
      if (lod) { for (const q of r2) for (let e = 0; e < 3; e++) m.c[q * 3 + e] = dk[e] * 0.6 + ic[e] * 0.25; }
    }
  }
  // ---------- שפמים, עוקצי צד, לוחיות עצם, קוצים ----------
  if (S.barbels) {
    const c = new THREE.Color().setRGB(...S.pal[S.id === 'FS-SE-09' ? 0 : S.id === 'FS-LK-03' ? 2 : 3], THREE.SRGBColorSpace).toArray();
    m.set(c, SF.skin); m.move = (x, y, z) => mv(z);
    for (const [u, yk, L, out = 0.35] of S.barbels) for (const sd of [1, -1]) {
      const g = Math.asin(clamp(yk, -0.97, 0.97)), w = wid(u) * Math.pow(Math.cos(g), ex) * 0.95, y = (yk > 0 ? top(u) : bot(u)) * Math.sin(g), z = zOf(u), th = S.scale ? 0.0035 : 0.0042, P = [], n = lod ? 2 : 3;
      for (let i = 0; i <= n; i++) { const t = i / n; P.push([sd * (w + L * out * Math.sin(t * 1.4) * 0.8), y - L * (0.25 + 0.35 * (1 - out)) * t * (1.2 - 0.5 * t) - (yk < -0.6 ? L * 0.2 * t : 0), z + L * 0.85 * t * t + L * 0.1 * t]); }
      m.tube(P, P.map((_, i) => th * (1 - 0.8 * (i / n))), 3);
    }
    m.move = null;
  }
  if (S.keel) for (const sd of [1, -1]) { // עוקצי הצד של הזנב
    const uv = bodyUV(k, 0.95, 0.75), P = [[0.86, 0.6], [0.94, 1.5 + S.keel * 0.55], [1.02, 0.7]].map(([u, x]) => { const z = zOf(u); return m.v(sd * wid(Math.min(1, u)) * x, 0, z, uv, WHITE, bodySf, mv(z)); });
    m.t(P[0], P[1], P[2]);
  }
  if (S.scutes) { // חדקן: לוחיות העצם על הגב והצדדים — בליטות מחודדות
    m.set('#C9C2AC', [0.6, 0, 0, 0]);
    const put = (u, v, s, h) => { for (const sd of v > 0.97 ? [1] : [1, -1]) { const p = pt(u, v, sd), g = (v - 0.5) * Math.PI, nx = sd * Math.cos(g), ny = Math.sin(g), z = p[2], tx = -ny, ty = nx, a = m.v(p[0] * 0.98, p[1] * 0.98, z - s, WHITE_UV, m.col, m.surf, mv(z)), b = m.v(p[0] + tx * s * 0.55, p[1] + ty * s * 0.55, z, WHITE_UV, m.col, m.surf, mv(z)), c = m.v(p[0] - tx * s * 0.55, p[1] - ty * s * 0.55, z, WHITE_UV, m.col, m.surf, mv(z)), d = m.v(p[0] + nx * h, p[1] + ny * h, z + s * 0.5, WHITE_UV, m.col.map((q) => q * 0.8), m.surf, mv(z)); m.t(a, b, d); m.t(a, d, c); m.t(b, c, d); } };
    for (let i = 0; i < (lod ? 5 : 10); i++) put(S.head + 0.02 + (i / 10) * 0.52, 1, 0.016, 0.0095);
    if (!lod) for (let i = 0; i < 8; i++) put(S.head + 0.03 + (i / 8) * 0.64, 0.52, 0.013, 0.005);
  }
  if (S.spines && !lod) { // דג נפוח: קוצים קטנים שבולטים כשהוא מתנפח
    m.set('#EFE9D2', [0.6, 0, 0, 0]);
    for (let i = 0; i < S.spines; i++) for (const sd of [1, -1]) { const u = 0.27 + 0.36 * ((i * 0.618) % 1), v = 0.05 + 0.36 * ((i * 0.381) % 1), p = pt(u, v, sd), g = (v - 0.5) * Math.PI, z = p[2], q = mv(z), e = 0.0032; m.t(m.v(p[0], p[1], z - e, WHITE_UV, m.col, m.surf, q), m.v(p[0], p[1] + e, z + e, WHITE_UV, m.col, m.surf, q), m.v(p[0] + sd * Math.cos(g) * 0.011, p[1] + Math.sin(g) * 0.011, z + 0.004, WHITE_UV, m.col, m.surf, q)); }
  }
  const g = m.build('fish-' + id + '-' + lod);
  // הבטן לאורך הדג (13 נקודות, מהחרטום לזנב) — איפה כפות הידיים נוגעות בו
  const under = Array.from({ length: 13 }, (_, i) => bot(Math.min(1, i / 12 / uT))), over = Array.from({ length: 13 }, (_, i) => top(Math.min(1, i / 12 / uT)));
  g.userData = { under, over, bill: S.bill || 0, flat: !!S.flat, tris: m.tris, top: top(0.4), bot: bot(0.4), wid: wid(0.42), gill: zOf(S.head), mouth: [0, (top(0) - bot(0)) * 0.5, -0.5], tail: zOf(1) };
  return g;
}

// ---------- מאגר הגאומטריות (לפי מין ורמה), עם ספירת משתמשים ----------
const cache = new Map();
export function takeGeometry(id, lod = 0) {
  const key = id + ':' + lod; let e = cache.get(key);
  if (!e) cache.set(key, (e = { g: fishGeometry(id, lod), n: 0 }));
  e.n++; return e.g;
}
export function dropGeometry(id, lod = 0) { const key = id + ':' + lod, e = cache.get(key); if (e && --e.n <= 0) { e.g.dispose(); cache.delete(key); } }
export const cachedGeometries = () => cache.size;

// האורך במטרים; ערך מעל 5 — סנטימטרים (כמו בטבלאות של המשחק הישן: ‎base 60)
export const metres = (len) => (!(len > 0) ? 0.4 : len > 5 ? len / 100 : len);

// ---------- דג אחד ----------
// group — המרכז באמצע הגוף; ‎-z קדימה (כמו lookAt של מצלמה). swim(t, speed) — שחייה, speed ‏0–1.5 (0 — עומד במים);
// turn — כיפוף בפנייה (‎-1..1). flop(t, k) — פרפור מחוץ למים (k ‏0–1 כמה חזק, ברירת מחדל 1). hold(t) — תלוי מהפה: הראש למעלה.
export function fishMesh(id, len, { lod = 0 } = {}) {
  if (!SPECIES[id]) id = IDS[0];
  const S = SPECIES[id], L = metres(len);
  ensureCell(S.k);
  const geo = takeGeometry(id, lod), mesh = fishInst(geo), group = new THREE.Group(), body = new THREE.Group(), U = geo.userData;
  mesh.name = 'fish-' + id; mesh.scale.setScalar(L); body.add(mesh); group.add(body); group.name = 'fish';
  let ph = 0, last = null, puff = 0, gone = false;
  const step = (t, w) => { const dt = last == null ? 0 : clamp(t - last, 0, 0.1); last = t; ph += dt * w; if (ph > 6283) ph -= 6283.185; return dt; };
  const small = clamp(Math.pow(0.45 / Math.max(0.1, L), 0.45), 0.55, 1.7); // דג קטן מנפנף מהר יותר
  // עומק הבטן (מ') מתחת לציר בנקודה z ‏(מ', ‎- אל החרטום), כולל התנפחות
  const along = (A, z) => { const q = clamp(z / L + 0.5, 0, 1) * 12, i = Math.min(11, Math.floor(q)); return (A[i] + (A[i + 1] - A[i]) * (q - i)) * L * (1 + 0.55 * puff); }, under = (z) => along(U.under, z), over = (z) => along(U.over, z); // over — גובה הגב, בלי הסנפירים
  const inflate = (k) => { puff = k; mesh.scale.set(L * (1 + 0.62 * k), L * (1 + 0.55 * k), L * (1 - 0.06 * k)); };
  const M = {
    id, len: L, group, mesh, tris: U.tris,
    // נקודות אחיזה במטרים (במרחב ה-group): הפה, מכסה הזימים, בסיס הזנב, הבטן; ‏girth — חצי גובה הגוף
    mouth: new THREE.Vector3(0, U.mouth[1] * L, -0.5 * L), gill: new THREE.Vector3(0, 0, U.gill * L), tailRoot: new THREE.Vector3(0, 0, U.tail * L), belly: new THREE.Vector3(0, -U.bot * L, -0.08 * L),
    under, over, flat: U.flat, balance: U.bill ? 0.09 * L : 0, get puff() { return puff; }, // balance — מרכז הכובד ביחס לאמצע (דג חרב: אחורי, בגלל החרב)
    girth: { up: U.top * L, down: U.bot * L, side: U.wid * L },
    swim(t, speed = 0.6, turn = 0) {
      const s = clamp(speed, 0, 2); step(t, (2.2 + 9.5 * s) * small);
      if (puff) inflate(Math.max(0, puff - 0.02));
      setAnim(mesh, 0, ph, 0.32 + 0.78 * Math.min(1.3, s), turn * 1.1);
      body.position.set(0, 0.006 * L * Math.sin(ph * 0.5), 0); body.rotation.set(0, 0, turn * 0.25);
    },
    flop(t, k = 1) {
      // התפרצויות של פרפור: מתכופף חזק לצד ולצד, קופץ מעט ומתהפך; ביניהן — נושם ורועד
      const dt = step(t, 9), T = t * 1.0 + id.charCodeAt(7), cyc = (T * 0.62) % 1, on = Math.exp(-Math.pow((cyc - 0.32) / 0.2, 2)) * k, w = Math.sin(T * 15 * Math.min(1.25, small));
      const curl = on * w * 2.3 + 0.10 * k * Math.sin(T * 2.3), hop = on * Math.abs(w) * 0.16 * Math.min(1, 0.6 + L * 0.3);
      setAnim(mesh, 0, ph, 0.12 + 0.4 * on, curl);
      body.position.set(0, hop, 0);
      body.rotation.set(on * 0.18 * Math.sin(T * 11), on * 0.35 * Math.sin(T * 6.3), on * 0.55 * w);
      if (S.puffer) inflate(clamp(puff + dt * (k > 0.2 ? 0.9 : -0.4), 0, 1));
    },
    // תלוי מהקרס או מוחזק: הגוף כמעט ישר, רעד קל בזנב ומדי פעם טלטול
    hold(t, k = 0.5) {
      step(t, 6); const T = t + id.charCodeAt(7), b = Math.max(0, Math.sin(T * 0.9)) ** 6 * k;
      setAnim(mesh, 0, ph, 0.05 + 0.3 * b, 0.08 * Math.sin(T * 0.7) + b * 0.75 * Math.sin(T * 13)); body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
      if (S.puffer) inflate(clamp(puff + 0.01 * k, 0, 1));
    },
    inflate: S.puffer ? inflate : () => {},
    dispose() { if (gone) return; gone = true; group.removeFromParent(); mesh.dispose(); dropGeometry(id, lod); },
  };
  setAnim(mesh, 0, 0, 0.2, 0);
  return M;
}

// ערימת דגים ברשת אחת (הצידנית, שולחן המיון, הדלפק): list = [{id, len}], נערמים בתיבה w×d, גובה השכבה עולה.
export function fishPile(list, { w = 0.6, d = 0.35, y = 0, max = 14, seed = 1 } = {}) {
  const m = new MB(), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const L = list.slice(-max), rnd = (i, k) => { const x = Math.sin((i + seed) * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  L.forEach((f, i) => {
    const id = SPECIES[f.id] ? f.id : IDS[0], S = SPECIES[id]; ensureCell(S.k);
    const g = takeGeometry(id, 1), A = g.attributes, t = new MB(), len = Math.min(metres(f.len), Math.hypot(w, d) * 0.98), nrow = Math.max(2, Math.floor(d / 0.09)), side = S.flat ? 0 : Math.PI / 2 * (rnd(i, 1) > 0.5 ? 1 : -1);
    t.p = Array.from(A.position.array); t.uv = Array.from(A.uv.array); t.c = Array.from(A.color.array); t.sf = Array.from(A.aSf.array); t.mv = new Array(A.aMv.array.length).fill(0); t.i = Array.from(g.index.array);
    // כיפוף קל של כל דג, שלא ישכבו כמו קרשים
    const b = (rnd(i, 2) - 0.5) * 0.5; for (let v = 0; v < t.p.length; v += 3) t.p[v] += b * t.p[v + 2] * t.p[v + 2];
    e.set(0, (rnd(i, 3) > 0.5 ? 0 : Math.PI) + Math.PI / 2 + (rnd(i, 4) - 0.5) * 0.5, 0, 'YXZ'); q.setFromEuler(e).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, side + (rnd(i, 5) - 0.5) * 0.3)));
    const layer = Math.floor(i / nrow), z = ((i % nrow) + 0.5) / nrow - 0.5, room = Math.max(0, w - len * 0.9);
    p.set((rnd(i, 6) - 0.5) * room, y + 0.025 + layer * 0.05 + len * g.userData.wid * 0.8, z * d * 0.85); s.setScalar(len);
    m.add(t, M4.compose(p, q, s)); dropGeometry(id, 1);
  });
  const geo = m.p.length ? m.build('fish-pile') : null, mesh = geo ? fishInst(geo) : null, group = new THREE.Group();
  if (mesh) group.add(mesh);
  return { group, tris: m.tris, count: L.length, dispose() { group.removeFromParent(); if (mesh) { mesh.dispose(); geo.dispose(); } } };
}
