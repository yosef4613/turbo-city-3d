// נמל — סוגי המכולות (r7-port). כל סוג בשלוש רמות פירוט, צבעי קודקודים בלבד, לשכבה המשותפת (farcars): בלי חומר, טקסטורה או
// קריאת ציור. חלק body נצבע בצבע המכולה (tint 1), וחלק fix בצבעים קבועים: מוטות, יציקות פינה, יחידת קירור, ברזנט, חלודה ושריטות.
//   dry — רגילה · reefer — קירור (דפנות חלקות, יחידה בחזית) · open — גג פתוח עם ברזנט · tank — מכל בתוך מסגרת (20 רגל בלבד)
// הראשית: מרכז התחתית, האורך על Z, הדלתות ב-‎+Z, היחידה של מכולת הקירור ב-‎-Z. ראש המכולה תמיד ב-CONT_H (התופסן והערימה).
import * as THREE from 'three';
import { mk, box as midBox, CONT_W, CONT_H } from './mesh.js';

const W = CONT_W / 2, H = CONT_H, P = 0.17;
const g1 = (v) => new THREE.Color(v, v, v), hex = (h) => new THREE.Color(h);
const K = { steel: hex('#a9afb3'), dark: hex('#1c1f22'), cast: hex('#5a5f63'), rust: hex('#7a3f1f'), rustD: hex('#55290f'), scr: hex('#c9ccca'), rub: hex('#24272a'), unit: hex('#d5d9da'), grille: hex('#3a4046'), fan: hex('#14171a'), led: hex('#3dff7a'), tarp: hex('#2d5f8f'), tarpG: hex('#3d6b4a'), rope: hex('#d9d2bd'), tank: hex('#c4cacf'), tankB: hex('#8b9299'), warn: hex('#e0661a'), plate: hex('#eef0ee') };

// מלבן על דופן: s — ‎±1 ל-x, או 'f' / 'k' לחזית ולאחור. a — לאורך הדופן, y — גובה, d — כמה הוא בולט
function face(b, L, w, a0, a1, y0, y1, d, c, sm = null, nn = null) {
  if (w === 'k') b.quad([a0, y0, L + d], [a1, y0, L + d], [a1, y1, L + d], [a0, y1, L + d], c, sm, nn);
  else if (w === 'f') b.quad([a1, y0, -L - d], [a0, y0, -L - d], [a0, y1, -L - d], [a1, y1, -L - d], c, sm, nn);
  else if (w > 0) b.quad([W + d, y0, a1], [W + d, y0, a0], [W + d, y1, a0], [W + d, y1, a1], c, sm, nn);
  else b.quad([-W - d, y0, a0], [-W - d, y0, a1], [-W - d, y1, a1], [-W - d, y1, a0], c, sm, nn);
}
// אותן חלודה ושריטות בכל בנייה (הצורה אחת, הצבע והמספר מבדילים)
function rnd(seed) { let a = seed >>> 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; }

// ---------- חלקים משותפים ----------
// דופן מגולוונת: כל צלע — שיפוע, פני הצלע ושיפוע (ולא רק הצללה), כך שהצללית של הקפל נראית גם באלכסון
function ribs(b, L, s, y0, y1, n, panel, deep = 0.036) {
  const st = (2 * L - P * 2) / n;
  for (let i = 0; i < n; i++) {
    const a = -L + P + i * st, m = st * 0.2, X = (d) => s * (W - d), v = (z, d, y) => [X(d), y, z];
    const strip = (z0, d0, z1, d1, k0, k1) => { const p = s > 0 ? [v(z1, d1, y0), v(z0, d0, y0), v(z0, d0, y1), v(z1, d1, y1)] : [v(z0, d0, y0), v(z1, d1, y0), v(z1, d1, y1), v(z0, d0, y1)]; b.quad(p[0], p[1], p[2], p[3], panel, s > 0 ? [k1 * 0.86, k0 * 0.86, k0, k1] : [k0 * 0.86, k1 * 0.86, k1, k0]); };
    strip(a, deep, a + m, 0, 0.62, 0.95); strip(a + m, 0, a + st * 0.62, 0, 1, 1); strip(a + st * 0.62, 0, a + st * 0.62 + m, deep, 0.95, 0.62); strip(a + st * 0.62 + m, deep, a + st, deep, 0.7, 0.7);
  }
}
function frame(b, L, roof = true) { // קורות, עמודי פינה, גג, רצפה
  const rail = g1(0.55), post = g1(0.82);
  for (const s of [1, -1]) {
    face(b, L, s, -L + P, L - P, 0, 0.17, 0, rail, [0.7, 0.7, 1, 1]); face(b, L, s, -L + P, L - P, H - 0.12, H, 0, post);
    for (const e of [-1, 1]) face(b, L, s, e < 0 ? -L : L - P, e < 0 ? -L + P : L, 0, H, 0, post, [0.62, 0.62, 1, 1]);
  }
  for (const w of ['f', 'k']) { for (const e of [-1, 1]) face(b, L, w, e < 0 ? -W : W - P, e < 0 ? -W + P : W, 0, H, 0, post, [0.62, 0.62, 1, 1]); face(b, L, w, -W + P, W - P, H - 0.12, H, 0, post); face(b, L, w, -W + P, W - P, 0, 0.17, 0, rail); }
  b.quad([-W, 0, -L], [W, 0, -L], [W, 0, L], [-W, 0, L], g1(0.2));
  if (!roof) return;
  const n = L > 4 ? 14 : 7, st = (2 * L) / n, nb = [0, 1, 0.25], na = [0, 1, -0.25];
  for (let i = 0; i < n; i++) { const a = -L + i * st, e = a + st; b.quad([-W, H, e], [W, H, e], [W, H, a], [-W, H, a], g1(0.88), [0.74, 0.74, 1, 1], [nb, nb, na, na]); }
}
function castings(f, L) { // שמונה יציקות פינה עם חור, ובמכולת 20 — כיסי מלגזה
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, H - 0.12]) {
    const z = sz * (L - 0.089), x = sx * (W - 0.081);
    f.box(x - 0.086, x + 0.086, y - 0.002, y + 0.124, z - 0.094, z + 0.094, K.cast, { skip: y ? 'b' : 't', ao: 1 });
    face(f, L, sx, z - 0.045, z + 0.045, y + 0.03, y + 0.09, 0.008, K.dark);
    face(f, L, sz > 0 ? 'k' : 'f', x - 0.04, x + 0.04, y + 0.03, y + 0.09, 0.008, K.dark);
  }
  if (L < 4) for (const s of [1, -1]) for (const z of [-1.03, 1.03]) face(f, L, s, z - 0.18, z + 0.18, 0.03, 0.14, 0.004, K.dark);
}
function doors(b, f, L) { // שני אגפים, אטמים, צירים, ארבעה מוטות עם ידיות, לוחית אישור
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -W + P : 0.012, x1 = s < 0 ? -0.012 : W - P, n = 3, st = (H - 0.33) / n;
    for (let i = 0; i < n; i++) face(b, L, 'k', x0, x1, 0.19 + i * st, 0.19 + (i + 1) * st - 0.02, -0.004, g1(0.95), [0.66, 0.66, 1, 1]);
    face(f, L, 'k', s < 0 ? -0.03 : 0, s < 0 ? 0 : 0.03, 0.18, H - 0.13, 0.002, K.rub);
    for (const y of [0.4, 1.05, 1.7, 2.25]) face(f, L, 'k', s < 0 ? -W + 0.04 : W - 0.2, s < 0 ? -W + 0.2 : W - 0.04, y - 0.05, y + 0.05, 0.012, K.cast);
    for (const x of [0.27, 0.82]) {
      const X = s * x;
      f.box(X - 0.022, X + 0.022, 0.05, H - 0.04, L + 0.02, L + 0.062, K.steel, { skip: 'tbf', ao: 0.8 });
      for (const y of [0.09, H - 0.1]) f.box(X - 0.06, X + 0.06, y - 0.045, y + 0.045, L, L + 0.07, K.cast, { skip: 'f' });
      const hx = X + (x > 0.5 ? -s : s) * 0.17; f.box(Math.min(X, hx), Math.max(X, hx), 1.05, 1.09, L + 0.05, L + 0.085, K.steel, { skip: 'f' });
      for (const y of [0.8, 1.6]) face(f, L, 'k', X - 0.05, X + 0.05, y - 0.03, y + 0.03, 0.066, K.cast);
    }
  }
  face(f, L, 'k', -1.0, -0.72, 0.6, 0.78, 0.01, K.plate); face(f, L, 'k', 0.44, 0.68, 0.3, 0.42, 0.01, K.warn);
}
function wear(f, L, seed, n) { // חלודה בקורה התחתונה ובפינות, נזילות מהיציקות, ושריטות של התופסן
  const r = rnd(seed);
  for (const s of [1, -1]) {
    for (let i = 0; i < n; i++) { const z = (r() * 2 - 1) * (L - 0.5), w = 0.08 + r() * 0.3, h = 0.06 + r() * 0.12; face(f, L, s, z - w, z + w, 0.005, 0.005 + h, 0.005, r() < 0.5 ? K.rust : K.rustD); }
    for (let i = 0; i < n; i++) { const z = (r() * 2 - 1) * (L - 0.4), h = 0.12 + r() * 0.35, y = H - 0.13 - r() * 0.1; face(f, L, s, z - 0.012, z + 0.02, y - h, y, 0.006, K.rust); }
    for (let i = 0; i < n >> 1; i++) { const z = (r() * 2 - 1) * (L - 1), y = 0.5 + r() * 1.4, w = 0.15 + r() * 0.5; face(f, L, s, z - w, z + w, y, y + 0.014, 0.006, K.scr); }
  }
  for (const x of [-1.12, 1.12]) face(f, L, 'k', x - 0.03, x + 0.03, 0.14, 0.42 + r() * 0.3, 0.005, K.rust);
}
function headwall(b, L) { const n = 5, fs = (2 * W - 2 * P) / n; for (let i = 0; i < n; i++) { const a = -W + P + i * fs; face(b, L, 'f', a, a + fs, 0.17, H - 0.12, -0.004, g1(0.95), [0.75, 0.5, 0.6, 1]); } }
function reeferUnit(f, L) { // יחידת הקירור: מסגרת כהה, מאוורר עגול עם סבכה, רפפות, לוח בקרה עם נורה ירוקה, וכבל
  const x0 = -W + 0.16, x1 = W - 0.16;
  face(f, L, 'f', x0, x1, 0.16, H - 0.14, 0.004, K.unit, [0.7, 0.7, 1, 1]);
  face(f, L, 'f', x0 + 0.06, x1 - 0.06, 0.22, 0.98, 0.012, K.grille); // תא המדחס
  f.cyl(-0.42, 0.56, -L - 0.012, 0.2, 0.5, 'x', K.tankB, 7);
  f.box(0.3, 0.86, 0.3, 0.8, -L - 0.09, -L - 0.01, K.unit, { skip: 'k', ao: 0.7 });
  const cy = 1.5, R = 0.42, N = 12, pt = (k, q) => [-0.42 + Math.cos((k / N) * Math.PI * 2) * q, cy + Math.sin((k / N) * Math.PI * 2) * q, -L - 0.02];
  for (let k = 0; k < N; k++) { f.tri([-0.42, cy, -L - 0.02], pt(k + 1, R), pt(k, R), k % 3 ? K.fan : K.grille); const a = pt(k, R), c = pt(k + 1, R), d = pt(k + 1, R + 0.05), e = pt(k, R + 0.05); f.quad(a, c, d, e, K.cast); }
  for (let i = 0; i < 7; i++) face(f, L, 'f', 0.1, 0.98, 1.06 + i * 0.115, 1.13 + i * 0.115, 0.014, K.grille, [0.6, 0.6, 1.5, 1.5]);
  face(f, L, 'f', 0.42, 0.86, 2.02, 2.3, 0.016, K.dark); face(f, L, 'f', -0.98, 0.3, 2.02, 2.3, 0.01, K.unit);
  for (let i = 0; i < 4; i++) face(f, L, 'f', -0.9 + i * 0.24, -0.74 + i * 0.24, 1.0, 1.03, 0.02, K.steel);
}
function tarp(f, L, big) { // ברזנט מתוח על קשתות: רכס נמוך לאורך, שפה בצדדים וחבל זיגזג
  const n = big ? 8 : 4, st = (2 * L - 0.2) / n, c = big ? K.tarp : K.tarpG, y = H - 0.012, X = W + 0.012;
  for (let i = 0; i < n; i++) {
    const a = -L + 0.1 + i * st, e = a + st, na = [0, 1, -0.3], nb = [0, 1, 0.3];
    f.quad([-X, y, e], [X, y, e], [X, y, a], [-X, y, a], c, [0.8, 0.8, 1, 1], [nb, nb, na, na]);
    for (const s of [1, -1]) { face(f, L, s, a, e, H - 0.36, y, 0.014, c, s > 0 ? [0.6, 0.6, 0.95, 0.95] : [0.6, 0.6, 0.95, 0.95]); face(f, L, s, a + st / 2 - 0.015, a + st / 2 + 0.015, H - 0.62, H - 0.34, 0.018, K.rope); }
  }
}
function tankBody(b, f, L, seg, rich) {
  const post = g1(0.9), r = 1.12, cy = 0.17 + r, lz = L - 0.24;
  // המסגרת: ארבעה עמודים בכל קצה, קורות אורך ורוחב, ואלכסונים
  for (const e of [-1, 1]) { const z = e * (L - 0.075); for (const s of [-1, 1]) b.box(s * (W - 0.075) - 0.075, s * (W - 0.075) + 0.075, 0, H, z - 0.075, z + 0.075, post, { ao: 0.7 }); for (const y of [0.075, H - 0.075]) b.box(-W + 0.15, W - 0.15, y - 0.07, y + 0.07, z - 0.06, z + 0.06, post, { skip: 'lr' }); if (rich) for (const s of [-1, 1]) b.beam([s * (W - 0.15), 0.15, z], [s * 0.35, H - 0.15, z], 0.07, 0.07, post); }
  for (const s of [-1, 1]) { b.box(s * (W - 0.06) - 0.06, s * (W - 0.06) + 0.06, 0.02, 0.15, -L + 0.15, L - 0.15, post, { skip: 'fk' }); b.box(s * (W - 0.05) - 0.05, s * (W - 0.05) + 0.05, H - 0.12, H - 0.01, -L + 0.15, L - 0.15, post, { skip: 'fk' }); }
  // לוח המספר (הכיתוב יושב עליו — mesh.js numbersGeo)
  for (const s of [1, -1]) { const m = s * -1 * (L - 1.6); b.box(s > 0 ? W - 0.03 : -W, s > 0 ? W : -W + 0.03, 1.94, 2.38, m - 1.42, m + 1.42, g1(0.95), { ao: 1 }); }
  for (const w of ['f', 'k']) face(b, L, w, -1.06, 1.18, 1.94, 2.44, w === 'k' ? 0.012 : 0.002, g1(0.95)); b.quad([-1.15, H, L - 0.26], [1.15, H, L - 0.26], [1.15, H, L - 0.66], [-1.15, H, L - 0.66], g1(0.95));
  const was = f.flat; f.flat = true;
  const lit = (k) => 0.55 + 0.5 * Math.max(0, Math.sin(((k + 0.5) / seg) * Math.PI * 2)), p = (k, q, z) => { const a = (k / seg) * Math.PI * 2; return [Math.cos(a) * q, cy + Math.sin(a) * q, z]; }, nr = (k) => { const a = (k / seg) * Math.PI * 2; return [Math.cos(a), Math.sin(a), 0]; };
  for (let k = 0; k < seg; k++) {
    const l0 = lit(k - 0.5), l1 = lit(k + 0.5); f.quad(p(k, r, lz - 0.3), p(k, r, -lz + 0.3), p(k + 1, r, -lz + 0.3), p(k + 1, r, lz - 0.3), K.tank, [l0, l0, l1, l1], [nr(k), nr(k), nr(k + 1), nr(k + 1)]);
    for (const e of [-1, 1]) { const A = p(k, r, e * (lz - 0.3)), B = p(k + 1, r, e * (lz - 0.3)), D = p(k, r * 0.72, e * (lz - 0.06)), E = p(k + 1, r * 0.72, e * (lz - 0.06)), c0 = [0, cy, e * lz]; if (e > 0) { f.quad(A, B, E, D, K.tank, [l0, l1, 0.8, 0.8]); f.tri(D, E, c0, K.tank, [0.8, 0.8, 0.9]); } else { f.quad(B, A, D, E, K.tank, [l1, l0, 0.8, 0.8]); f.tri(E, D, c0, K.tank, [0.8, 0.8, 0.9]); } }
    if (rich) for (const z of [-1.5, 0, 1.5]) f.quad(p(k, r + 0.015, z + 0.05), p(k, r + 0.015, z - 0.05), p(k + 1, r + 0.015, z - 0.05), p(k + 1, r + 0.015, z + 0.05), K.tankB, [l0, l0, l1, l1]);
  }
  if (rich) {
    f.box(0.35, 0.95, H - 0.1, H - 0.05, -L + 0.2, L - 0.2, K.cast, { ao: 1 }); f.cyl(0, H - 0.2, 0, 0.26, 0.16, 'y', K.steel, 8); f.cyl(0, H - 0.2, -1.4, 0.12, 0.14, 'y', K.cast, 6);
    f.ladder(-W + 0.22, L - 0.5, L - 0.18, 0.15, H - 0.12, 0.34, K.steel, -1);
    f.cyl(-0.12, 0.36, L - 0.2, 0.1, 0.24, 'x', K.warn, 6);
  }
  for (const s of [1, -1]) { const z = s * (L - 0.95), y = 1.05, d = 0.3, x = s * (W - 0.01); const v = [[x, y - d, z], [x, y, z + d], [x, y + d, z], [x, y, z - d]]; if (s > 0) f.quad(v[0], v[3], v[2], v[1], K.warn); else f.quad(v[0], v[1], v[2], v[3], K.warn); }
  f.flat = was;
}

/** lod 0 — עד ~45 מ' · 1 — עד ~105 · 2 — רחוק. מחזיר { body, fix, led } (גאומטריות; fix / led — רשות) */
export function boxGeo(ty, len, lod) {
  const L = len / 2, big = len > 9, b = mk(), f = mk(); b.flat = f.flat = true;
  if (ty === 'tank') { tankBody(b, f, L, lod === 0 ? 16 : lod === 1 ? 10 : 6, lod === 0); if (lod === 0) castings(f, L); return { body: b.build('tank' + lod), fix: f.build('tank-fix' + lod) }; }
  if (lod === 0) {
    frame(b, L, ty !== 'open');
    if (ty === 'reefer') for (const s of [1, -1]) { const n = big ? 6 : 3, st = (2 * L - 2 * P) / n; for (let i = 0; i < n; i++) face(b, L, s, -L + P + i * st + 0.008, -L + P + (i + 1) * st - 0.008, 0.17, H - 0.12, -0.002, g1(0.97), [0.86, 0.86, 1, 1]); } else for (const s of [1, -1]) ribs(b, L, s, 0.17, H - 0.12, big ? 20 : 10, g1(0.96));
    doors(b, f, L); castings(f, L); wear(f, L, 77 + (big ? 5 : 0) + ty.length, ty === 'reefer' ? 4 : big ? 9 : 5);
    let led = null;
    if (ty === 'reefer') { reeferUnit(f, L); const l = mk(); l.flat = true; face(l, L, 'f', 0.48, 0.56, 2.12, 2.2, 0.022, K.led); led = l.build('reefer-led'); } else headwall(b, L);
    if (ty === 'open') tarp(f, L, big);
    return { body: b.build(ty + '0'), fix: f.build(ty + '-fix0'), led };
  }
  if (lod === 1 && ty !== 'reefer') { if (ty === 'open') tarp(f, L, false); return { body: midBox(len), fix: ty === 'open' ? f.build('open-fix1') : null }; }
  // קופסה פשוטה: 5 פאות (ובקירור גם ברמה 1 — הדפנות שלה חלקות)
  const v = [0.8, 0.8, 0.86, 0.86];
  for (const s of [1, -1]) face(b, L, s, -L, L, 0, H, 0, g1(0.92), v);
  face(b, L, 'f', -W, W, 0, H, 0, g1(0.84), v); face(b, L, 'k', -W, W, 0, H, 0, g1(0.84), v);
  if (ty === 'open') b.quad([-W, H, L], [W, H, L], [W, H, -L], [-W, H, -L], g1(0.5)); else b.quad([-W, H, L], [W, H, L], [W, H, -L], [-W, H, -L], g1(0.92));
  if (ty === 'reefer') {
    face(f, L, 'f', -W + 0.16, W - 0.16, 0.16, H - 0.14, 0.012, K.unit); face(f, L, 'f', -W + 0.22, W - 0.22, 0.22, 0.98, 0.024, K.grille); face(f, L, 'f', -0.8, -0.05, 1.12, 1.88, 0.024, K.fan); face(f, L, 'f', 0.1, 0.98, 1.06, 1.85, 0.024, K.grille);
    if (lod === 1) { for (const s of [1, -1]) { face(b, L, s, -L, L, 0, 0.17, 0.008, g1(0.55)); for (const e of [-1, 1]) face(b, L, s, e < 0 ? -L : L - P, e < 0 ? -L + P : L, 0, H, 0.006, g1(0.8)); } for (const x of [-0.82, -0.27, 0.27, 0.82]) face(f, L, 'k', x - 0.03, x + 0.03, 0.06, H - 0.05, 0.02, K.steel); face(f, L, 'k', -0.012, 0.012, 0.1, H - 0.1, 0.015, K.rub); }
    return { body: b.build('reefer' + lod), fix: f.build('reefer-fix' + lod) };
  }
  return { body: b.build(ty + lod), fix: null };
}
