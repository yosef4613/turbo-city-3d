// ערכת הרכבות (r7-trains): הבונה של הגאומטריה, האטלס המשותף והצבעים — לכל סוגי הרכבות (train_mesh, train_ic, train_steam, train_freight).
// הכללים לכל קרון/קטר:
// · החזית ב-‎−Z, הרציף בצד ‎+X, y=0 — ראש הפס. רוחב עד ±1.5, גובה עד 4.4 (חוט המגע ב-5.6).
// · רשת אחת בחומר אחד (קריאת ציור אחת) + far: ‎[{g, glow?}]‎ — הגרסה למרחק (farcars.shape), עד ~350 משולשים, צבעי קודקודים בלבד.
//   glow: 1 פנס קדמי, 2 פנס אחורי, 3 חלון מואר, 4 מואר תמיד.
// · הטקסטורות מצוירות בקוד לאטלס אחד: 2048×1024 (וזוהר בחצי הרזולוציה). כל קובץ מצייר רק בתחום שלו (REGION).
import * as THREE from 'three';

export const FONT = "'Heebo','Arial Hebrew','Noto Sans Hebrew',Arial,sans-serif";
export const AW = 2048, AH = 1024; // האטלס
export const REGION = { urban: [0, 0, 1024, 1024], freight: [1024, 0, 512, 512], steam: [1536, 0, 512, 512], ic: [1024, 512, 1024, 512] };
/** מלבן בפיקסלים של האטלס → [u0, v0, u1, v1] · inset — עם שוליים (שלא ידמם מהשכן) */
export const R = (x, y, w, h) => [x / AW, 1 - (y + h) / AH, (x + w) / AW, 1 - y / AH];
export const inset = (x, y, w, h, p = 2) => R(x + p, y + p, w - 2 * p, h - 2 * p);
// תאים אחידים (מצוירים ב-train_mesh.js): לבן (הצבע מהקודקודים), פנס קדמי, פנס אחורי, אור חם — שלושת האחרונים זוהרים
// הזכוכית: שקופה כמעט כולה (alphaTest) עם כמה פסי השתקפות דקים — רואים דרכה את הפנים, בלי מעבר ציור של שקיפות.
export const GLASS = inset(1280, 512, 128, 128);
export const CELL = { white: R(748, 428, 8, 8), head: R(812, 428, 8, 8), tail: R(876, 428, 8, 8), warm: R(940, 428, 8, 8) };

// ---------- בונה: קודקודים עם נורמל, צבע ו-uv ----------
const _col = new THREE.Color(), linC = new Map();
const WHITE = [1, 1, 1];
export const lin = (h) => { let v = linC.get(h); if (!v) { _col.set(h); linC.set(h, v = [_col.r, _col.g, _col.b]); } return v; };
// פלטת הפנים: משטחים שמוארים בלילה (B.lit). לכל צבע תא של 16 פיקסלים במפה, ובמפת הזוהר — אותו צבע מוחלש: הצבע נשמר גם באור.
const PAL = { x: 1024, y: 512, n: 16, q: 16, m: new Map() };
const palUV = (h) => { let i = PAL.m.get(h); if (i == null) PAL.m.set(h, i = Math.min(127, PAL.m.size)); return CELL_AT(i); };
const CELL_AT = (i) => R(PAL.x + (i % PAL.n) * PAL.q + 5, PAL.y + Math.floor(i / PAL.n) * PAL.q + 5, 6, 6);
/** אחרי שכל הקרונות נבנו: צובע את התאים שהשתמשו בהם. g, e — הקנבסים של האטלס */
export function paintPalette(g, e) {
  for (const [h, i] of PAL.m) { const x = PAL.x + (i % PAL.n) * PAL.q, y = PAL.y + Math.floor(i / PAL.n) * PAL.q; g.fillStyle = h; g.fillRect(x, y, PAL.q, PAL.q); e.fillStyle = '#000'; e.fillRect(x, y, PAL.q, PAL.q); e.globalAlpha = 0.5; e.fillStyle = h; e.fillRect(x, y, PAL.q, PAL.q); e.globalAlpha = 1; }
}
export function builder() {
  const P = [], Nn = [], C = [], U = [];
  let lit = false;
  const cu = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
  const api = {
    n: () => P.length / 3,
    /** lit(true) — מכאן והלאה (עד lit(false)) משטחים בצבע אחיד מוארים בלילה: פנים הקרון */
    lit(v) { lit = !!v; return api; },
    // a,b,c,d סביב; hint — הכיוון החוצה; col — צבע; ao — מספר או 4; uv — מלבן האטלס (a=פינה שמאלית־תחתונה, b — ימין); nn — 4 נורמלים
    quad(a, b, c, d, hint, col = '#ffffff', ao = 1, uv = null, nn = null) {
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return api;
      nx /= l; ny /= l; nz /= l;
      const flip = nx * hint[0] + ny * hint[1] + nz * hint[2] < 0;
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      const V = [a, b, c, d], k = lit && !uv ? WHITE : lin(col), w = uv ? null : cu(lit ? palUV(col) : CELL.white);
      const T = uv ? [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] : [w, w, w, w];
      for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
        const p = V[i], q = nn ? nn[i] : null, s = typeof ao === 'number' ? ao : ao[i];
        P.push(p[0], p[1], p[2]); C.push(k[0] * s, k[1] * s, k[2] * s); U.push(T[i][0], T[i][1]);
        if (q) Nn.push(q[0], q[1], q[2]); else Nn.push(nx, ny, nz);
      }
      return api;
    },
    // קופסה: o = { uv: [פאות הצד], top: uv, noB, ao (תחתון), tx/tz (כיווץ למעלה) }
    box(cx, cy, cz, sx, sy, sz, col, o = {}) {
      const x = sx / 2, y = sy / 2, z = sz / 2, tx = x - (o.tx || 0), tz = z - (o.tz || 0), lo = o.ao ?? 0.7, A = [lo, lo, 1, 1];
      const v = (i, j, k) => [cx + i * (j > 0 ? tx : x), cy + j * y, cz + k * (j > 0 ? tz : z)];
      for (const s of [1, -1]) {
        if (!o.noX) api.quad(v(s, -1, -1), v(s, -1, 1), v(s, 1, 1), v(s, 1, -1), [s, 0, 0], col, A, o.uv || null);
        api.quad(v(-1, -1, s), v(1, -1, s), v(1, 1, s), v(-1, 1, s), [0, 0, s], col, A, o.uvZ || null);
      }
      api.quad(v(-1, 1, -1), v(1, 1, -1), v(1, 1, 1), v(-1, 1, 1), [0, 1, 0], col, 1, o.top || null);
      if (o.bottom) api.quad(v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1), [0, -1, 0], col, lo * 0.8);
      return api;
    },
    // קורה דקה בין שתי נקודות (חתך w×w, 4 פאות)
    beam(a, b, w, col, ao = 1) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, f = d.map((v) => v / l);
      let r = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [f[2], 0, -f[0]]; const rl = Math.hypot(...r) || 1; r = r.map((v) => (v / rl) * w / 2);
      const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
      const c = (p, i, j) => [p[0] + r[0] * i + u[0] * j, p[1] + r[1] * i + u[1] * j, p[2] + r[2] * i + u[2] * j];
      for (const [i, j, k, m] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
        const h = [r[0] * (i + k) + u[0] * (j + m), r[1] * (i + k) + u[1] * (j + m), r[2] * (i + k) + u[2] * (j + m)];
        api.quad(c(a, i, j), c(b, i, j), c(b, k, m), c(a, k, m), h, col, ao);
      }
      return api;
    },
    // גלגל: דסקית לצד s ושפת הגלגל (n צלעות)
    wheel(s, x, y, z, r, n, col) {
      const p = (k, q, X) => [s * X, y - Math.cos((k / n) * 6.28319) * q, z + Math.sin((k / n) * 6.28319) * q];
      for (let k = 0; k < n; k++) {
        const m = ((k + 0.5) / n) * 6.28319;
        api.quad(p(k, r, x), p(k + 1, r, x), p(k + 1, r * 0.72, x), p(k, r * 0.72, x), [s, 0, 0], '#9aa4ab');
        api.quad(p(k, r * 0.72, x), p(k + 1, r * 0.72, x), p(k + 1, 0.001, x - 0.03), p(k, 0.001, x - 0.03), [s, 0, 0], col, [1, 1, 0.6, 0.6]);
        if (Math.cos(m) > -0.3) api.quad(p(k, r, x - 0.13), p(k + 1, r, x - 0.13), p(k + 1, r, x), p(k, r, x), [0, -Math.cos(m), Math.sin(m)], '#6d767d');
      }
      return api;
    },
    // גליל לאורך z (דוד, מכל, צינור) — נורמלים חלקים. o: { r1 (רדיוס בסוף), a0, a1 (קשת, רדיאנים; 0 — למעלה), uv, cap0, cap1 (צבע המכסים), ao }
    tubeZ(x, y, z0, z1, r, n, col, o = {}) {
      const r1 = o.r1 ?? r, a0 = o.a0 ?? 0, a1 = o.a1 ?? 6.28319, sl = (r - r1) / ((z1 - z0) || 1), p = (a, q, z) => [x + Math.sin(a) * q, y + Math.cos(a) * q, z];
      const nr = (a) => { const l = Math.hypot(1, sl); return [Math.sin(a) / l, Math.cos(a) / l, sl / l]; }, ao = o.ao ?? 0.62, sh = (a) => ao + (1 - ao) * (0.5 + 0.5 * Math.cos(a));
      for (let k = 0; k < n; k++) {
        const a = a0 + ((a1 - a0) * k) / n, b = a0 + ((a1 - a0) * (k + 1)) / n, m = (a + b) / 2;
        const u = o.uv ? [o.uv[0] + ((o.uv[2] - o.uv[0]) * k) / n, o.uv[1], o.uv[0] + ((o.uv[2] - o.uv[0]) * (k + 1)) / n, o.uv[3]] : null;
        api.quad(p(a, r, z0), p(b, r, z0), p(b, r1, z1), p(a, r1, z1), [Math.sin(m), Math.cos(m), 0], col, [sh(a), sh(b), sh(b), sh(a)], u, [nr(a), nr(b), nr(b), nr(a)]);
        if (o.cap0) api.quad([x, y, z0], p(a, r, z0), p(b, r, z0), [x, y, z0], [0, 0, -1], o.cap0, [0.95, sh(a), sh(b), 0.95]);
        if (o.cap1) api.quad([x, y, z1], p(a, r1, z1), p(b, r1, z1), [x, y, z1], [0, 0, 1], o.cap1, [0.95, sh(a), sh(b), 0.95]);
      }
      return api;
    },
    // גליל עומד (ארובה, כיפה, מוט)
    tubeY(x, z, y0, y1, r, n, col, o = {}) {
      const r1 = o.r1 ?? r, sl = (r - r1) / ((y1 - y0) || 1), p = (a, q, y) => [x + Math.sin(a) * q, y, z + Math.cos(a) * q], nr = (a) => { const l = Math.hypot(1, sl); return [Math.sin(a) / l, sl / l, Math.cos(a) / l]; };
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 6.28319, b = ((k + 1) / n) * 6.28319, m = (a + b) / 2;
        api.quad(p(a, r, y0), p(b, r, y0), p(b, r1, y1), p(a, r1, y1), [Math.sin(m), 0, Math.cos(m)], col, [o.ao ?? 0.75, o.ao ?? 0.75, 1, 1], null, [nr(a), nr(b), nr(b), nr(a)]);
        if (o.cap !== false) api.quad([x, y1, z], p(a, r1, y1), p(b, r1, y1), [x, y1, z], [0, 1, 0], o.cap || col);
      }
      return api;
    },
    // כדור/אליפסה (ראש, כיפת קיטור): nu מסביב, nv לגובה; v0 — מאיפה מתחילים (0 — תחתית, 0.5 — חצי עליון)
    ball(x, y, z, rx, ry, rz, col, nu = 7, nv = 4, v0 = 0) {
      const p = (i, j) => { const a = (i / nu) * 6.28319, b = (v0 + ((1 - v0) * j) / nv - 0.5) * 3.14159, c = Math.cos(b); return [[x + Math.sin(a) * c * rx, y + Math.sin(b) * ry, z + Math.cos(a) * c * rz], [Math.sin(a) * c, Math.sin(b), Math.cos(a) * c]]; };
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), d = p(i, j + 1), h = [a[1][0] + c[1][0], a[1][1] + c[1][1], a[1][2] + c[1][2]], s = (q) => 0.72 + 0.28 * (0.5 + 0.5 * q[1][1]); api.quad(a[0], b[0], c[0], d[0], h, col, [s(a), s(b), s(c), s(d)], null, [a[1], b[1], c[1], d[1]]); }
      return api;
    },
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      const n8 = new Int8Array(Nn.length); for (let i = 0; i < Nn.length; i++) n8[i] = Math.round(Nn[i] * 127);
      const c = new Float32Array(C);
      g.setAttribute('normal', new THREE.BufferAttribute(n8, 3, true));
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      g.computeBoundingSphere();
      return g;
    },
  };
  return api;
}

// ---------- מה שבתוך הקרון (משותף לכל סוגי הרכבות): מושבים ונוסעים יושבים ----------
// הכיוון f: ‎−1 — פונה קדימה (אל ‎−Z), ‎+1 — אחורה, 'r' / 'l' — הגב אל הדופן שב-‎+X / ‎−X (פונה פנימה)
const turn = (x, y, z, f) => { const c = f === 1 ? [1, 0, 0, 1] : f === -1 ? [-1, 0, 0, -1] : f === 'r' ? [0, -1, 1, 0] : [0, 1, -1, 0]; return (a, h, b) => [x + a * c[0] + b * c[1], y + h, z + a * c[2] + b * c[3]]; };
/** קופסה במערכת המקומית של המושב (a לרוחב, h גובה, b קדימה) */
function lbox(B, T, a, h, b, sa, sh, sb, col, ao = 0.75) {
  const v = (i, j, k) => T(a + (i * sa) / 2, h + (j * sh) / 2, b + (k * sb) / 2), n = (i, j, k) => { const o = T(0, 0, 0), q = T(i, j, k); return [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; }, A = [ao, ao, 1, 1];
  for (const s of [1, -1]) { B.quad(v(s, -1, -1), v(s, -1, 1), v(s, 1, 1), v(s, 1, -1), n(s, 0, 0), col, A); B.quad(v(-1, -1, s), v(1, -1, s), v(1, 1, s), v(-1, 1, s), n(0, 0, s), col, A); }
  B.quad(v(-1, 1, -1), v(1, 1, -1), v(1, 1, 1), v(-1, 1, 1), n(0, 1, 0), col);
}
/** מושב: מרכז, רצפה, כיוון. w — רוחב (0.48 ליחיד, 0.98 לזוגי) */
export function seat(B, x, y, z, f, col, w = 0.48, o = {}) {
  const T = turn(x, y, z, f), back = o.back ?? 0.72;
  lbox(B, T, 0, 0.2, 0.0, w * 0.5, 0.4, 0.3, o.leg || '#3a4249', 0.5); lbox(B, T, 0, 0.44, 0.02, w, 0.1, 0.46, col); lbox(B, T, 0, 0.48 + back / 2, -0.22, w, back, 0.09, col); if (o.trim) lbox(B, T, 0, 0.49 + back, -0.22, w * 0.98, 0.03, 0.075, o.trim);
}
const COATS = ['#23262c', '#2b3444', '#3d3730', '#26282e', '#4a4f55', '#1d2230'], SHIRTS = ['#eef0ee', '#a9c0d8', '#d8c9a4', '#b9cfae', '#c9d5e4'], SKINS = ['#d9a982', '#c8956f', '#e2b391', '#c48a64'];
/** נוסע יושב (גברים, בחורים וילדים בלבד): k — מספר שקובע מראה; boy — ילד. ~110 משולשים */
export function sitter(B, x, y, z, f, k = 0, boy = false) {
  const q = boy ? 0.74 : 1, T = turn(x, y, z, f), coat = COATS[k % COATS.length], shirt = SHIRTS[(k * 3 + 1) % SHIRTS.length], skin = SKINS[(k * 5 + 2) % SKINS.length], jacket = !boy && k % 3 !== 1, top = jacket ? coat : shirt, sy = 0.5;
  for (const s of [-1, 1]) { lbox(B, T, s * 0.1 * q, sy + 0.07 * q, 0.16 * q, 0.15 * q, 0.14 * q, 0.46 * q, coat); lbox(B, T, s * 0.1 * q, (sy + 0.04) / 2, 0.36 * q, 0.13 * q, sy, 0.14 * q, coat, 0.6); lbox(B, T, s * 0.1 * q, 0.04, 0.43 * q, 0.11 * q, 0.08, 0.26 * q, '#17191c');
    lbox(B, T, s * 0.24 * q, sy + 0.4 * q, 0.02, 0.09 * q, 0.34 * q, 0.13 * q, top); lbox(B, T, s * 0.2 * q, sy + 0.23 * q, 0.16 * q, 0.08 * q, 0.09 * q, 0.3 * q, top); }
  lbox(B, T, 0, sy + 0.33 * q, -0.04, 0.38 * q, 0.5 * q, 0.22 * q, top); if (jacket) lbox(B, T, 0, sy + 0.42 * q, 0.075 * q, 0.12 * q, 0.3 * q, 0.02, shirt);
  const h = T(0, sy + 0.74 * q, 0.0); B.ball(h[0], h[1], h[2], 0.1 * q + 0.008, 0.13 * q + 0.008, 0.11 * q + 0.008, skin, 6, 4);
  if (boy || k % 3) { const c = T(0, sy + 0.79 * q, -0.025); B.ball(c[0], c[1], c[2], 0.108 * q + 0.006, 0.1 * q, 0.108 * q + 0.006, k % 4 ? '#2a211a' : '#6a5f57', 6, 2, 0.5); const e = T(0, sy + 0.855 * q, -0.04); B.ball(e[0], e[1], e[2], 0.07, 0.04, 0.07, '#16181c', 6, 1, 0.5); }
  else { const c = T(0, sy + 0.86 * q, 0), a = [c[0], c[2]]; B.tubeY(a[0], a[1], c[1] - 0.012, c[1] + 0.005, 0.165, 9, '#15161a', { ao: 0.9 }); B.tubeY(a[0], a[1], c[1], c[1] + 0.12, 0.108, 8, '#15161a', { r1: 0.1, ao: 0.9 }); }
  if (!boy && k % 2) { const c = T(0, sy + 0.665 * q, 0.055); B.ball(c[0], c[1], c[2], 0.07, 0.075, 0.06, k % 4 === 3 ? '#cfccc6' : '#2b221b', 5, 2); }
}
/** בוגי מפורט: z — מרכז, r — רדיוס גלגל, wb — מרחק הסרנים, o: { n (צלעות), frame, wheel, box } */
export function bogieQ(B, z, r, wb, o = {}) {
  const fr = o.frame || '#3e474e', n = o.n || 12;
  for (const s of [1, -1]) {
    for (const w of [-wb / 2, wb / 2]) { B.wheel(s, 0.82, r, z + w, r, n, o.wheel || '#59636A'); B.box(s * 0.95, r, z + w, 0.2, 0.22, 0.26, '#2b3136', { ao: 0.6 }); B.box(s * 1.055, r, z + w, 0.02, 0.13, 0.13, '#8b959c', { ao: 0.8 }); }
    B.box(s * 0.97, r + 0.2, z, 0.12, 0.14, wb + 0.5, fr, { ao: 0.6 }); B.box(s * 0.97, r + 0.08, z, 0.13, 0.2, wb * 0.42, fr, { ao: 0.6 });
    for (const w of [-0.2, 0, 0.2]) B.box(s * 1.0, r + 0.02, z + w, 0.11, 0.3, 0.11, o.spring || '#c79a2a', { ao: 0.55 });
    for (const w of [-wb / 2, wb / 2]) { const e = Math.sign(w); B.box(s * 0.78, r * 0.95, z + w + e * (r + 0.05), 0.12, r * 0.7, 0.07, '#51403a', { ao: 0.6 }); } // סנדלי הבלם
  }
}
