// הפיקסלים של טקסטורות הקרקע (הופרד מ-ground_material.js כמו שהוא): חישוב טהור, בלי three ובלי DOM — רץ ב-Worker מתחילת
// הטעינה (core/prebuild.js, 'world.ground'), ובלי Worker — בחוט הראשי. אותם פיקסלים בדיוק.
// ---------- הטקסטורות שנוצרות בקוד (512², מחזוריות, עם מיפמפים) ----------
// tNoise — "גוונים": 4 רעשים רב־אוקטביים (6 אוקטבות: מ-1/8 מהאריח עד טקסל). נדגמת בשלושה קני מידה: 2400 מ' (בשיידר
//   הקודקודים), 420 מ' ו-61 מ' (בפיקסל) — רצף שלם של פרטים מ-300 מ' ועד רבע מטר, ולא רק כתמים חלקים.
//   R, G — כתמים; B — כתמים עגולים (שיחים, טרשים, גושי עשב); A — רכסים דקים (סדקים, ערוצים, שבילי עפר).
// tDetail — הפרט הקרוב (אריח של 4.2 מ', 0.8 ס"מ לטקסל), בכל ערוץ גובה: R — גבעולי דשא, G — חול ואדמה מגורענים,
//   B — חצץ ואבנים, A — עלים רחבים (ירק, תלתן, חורש).
// tBumpN — הנגזרות של R (ב-RG) ושל B (ב-BA), לנורמלים של medium/high.
// כל הערוצים מנורמלים לממוצע 0.5: במיפמפים הרחוקים הפרט דועך לבד לגוון הממוצע, בלי שינוי צבע ובלי הבהוב.
export const NT = 512;
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// מוסיף ל-out אוקטבה אחת של value noise חלק ומחזורי
function addNoise(out, seed, cells, amp) {
  const rnd = rng(seed), g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = rnd() - 0.5;
  const st = NT / cells, X0 = new Int32Array(NT), X1 = new Int32Array(NT), F = new Float32Array(NT);
  for (let i = 0; i < NT; i++) { const x = i / st, x0 = Math.floor(x), f = x - x0; X0[i] = x0; X1[i] = (x0 + 1) % cells; F[i] = f * f * (3 - 2 * f); }
  for (let j = 0; j < NT; j++) {
    const r0 = X0[j] * cells, r1 = X1[j] * cells, fy = F[j], o = j * NT;
    for (let i = 0; i < NT; i++) {
      const a = X0[i], b = X1[i], fx = F[i];
      const u = g[r0 + a] + (g[r0 + b] - g[r0 + a]) * fx, v = g[r1 + a] + (g[r1 + b] - g[r1 + a]) * fx;
      out[o + i] += (u + (v - u) * fy) * amp;
    }
  }
  return out;
}
function fbmField(seed, cells, gain) {
  const out = new Float32Array(NT * NT);
  let amp = 1;
  for (let c = cells, k = 0; c <= NT / 2; c *= 2, k++) { addNoise(out, seed + k * 131, c, amp); amp *= gain; }
  return out;
}
// תאים (Worley): קורא fn(k, מרחק לקרוב 0.., מרחק לשני, מספר התא) לכל טקסל
function cells(seed, n, fn) {
  const rnd = rng(seed), px = new Float32Array(n * n), py = new Float32Array(n * n), st = n / NT;
  for (let i = 0; i < n * n; i++) { px[i] = 0.03 + rnd() * 0.94; py[i] = 0.03 + rnd() * 0.94; }
  for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) {
    const x = i * st, y = j * st, xi = Math.floor(x), yi = Math.floor(y);
    let d1 = 9, d2 = 9, id = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const q = ((yi + b + n) % n) * n + ((xi + a + n) % n);
      const dx = xi + a + px[q] - x, dy = yi + b + py[q] - y, d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; id = q; } else if (d < d2) d2 = d;
    }
    fn(j * NT + i, Math.sqrt(d1), Math.sqrt(d2), id);
  }
}
// ממוצע 0.5 וסטיית תקן sd
function norm(f, sd) {
  let m = 0, v = 0;
  for (let i = 0; i < f.length; i++) m += f[i];
  m /= f.length;
  for (let i = 0; i < f.length; i++) v += (f[i] - m) * (f[i] - m);
  const k = sd / Math.sqrt(v / f.length || 1);
  for (let i = 0; i < f.length; i++) f[i] = Math.min(1, Math.max(0, 0.5 + (f[i] - m) * k));
  return f;
}
const W = NT - 1;
function grassField() {
  const f = new Float32Array(NT * NT), dir = fbmField(31, 8, 0.5), rnd = rng(77);
  // גבעולים זה על זה: כהה בשורש, בהיר בקצה; הכיוון משתנה בגושים
  for (let n = 0; n < 15000; n++) {
    let x = rnd() * NT, y = rnd() * NT;
    let a = dir[(y | 0) * NT + (x | 0)] * 9 + (rnd() - 0.5) * 2.4;
    const L = 9 + rnd() * 15, top = 0.45 + rnd() * 0.55 * (0.4 + 0.6 * (n / 15000)), bend = (rnd() - 0.5) * 0.09;
    for (let s = 0; s < L; s++) {
      const t = s / L, v = top * (0.25 + 0.75 * t), i = x | 0, j = y | 0;
      f[(j & W) * NT + (i & W)] = v;
      if (t < 0.7) f[(j & W) * NT + ((i + 1) & W)] = v * 0.86;
      if (t < 0.45) f[((j + 1) & W) * NT + (i & W)] = v * 0.72;
      x += Math.cos(a); y += Math.sin(a); a += bend;
    }
  }
  return norm(f, 0.21);
}
function soilField() {
  const f = fbmField(501, 32, 0.8), rnd = rng(55);
  for (let i = 0; i < f.length; i++) f[i] += (rnd() - 0.5) * 0.55;
  // חלוקים וצדפים: גבשושית בהירה עם צל קטן לצידה
  for (let n = 0; n < 420; n++) {
    const cx = (rnd() * NT) | 0, cy = (rnd() * NT) | 0, r = 1.5 + rnd() * rnd() * 5, e = 0.7 + rnd() * 0.5, hi = 0.5 + rnd() * 0.7;
    const R = Math.ceil(r) + 2;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const d = Math.hypot(i * e, j) / r, k = ((cy + j) & W) * NT + ((cx + i) & W);
      if (d < 1) f[k] = hi * (1 - d * d * 0.6); else if (d < 1.5 && i + j > 0) f[k] -= 0.55 * (1.5 - d) * 2;
    }
  }
  return norm(f, 0.17);
}
function stoneField() {
  const f = new Float32Array(NT * NT), t1 = rng(9), tone = new Float32Array(64 * 64), t2 = new Float32Array(20 * 20);
  for (let i = 0; i < tone.length; i++) tone[i] = t1();
  for (let i = 0; i < t2.length; i++) t2[i] = t1();
  cells(811, 60, (k, a, b, id) => { f[k] = Math.min(1, (b - a) * 3) * (0.35 + 0.5 * tone[id]) * (1 - a * 0.45); });
  // אבנים גדולות יותר, רק בחלק מהתאים
  cells(823, 20, (k, a, b, id) => { const v = t2[id]; if (v > 0.55) { const e = Math.min(1, (b - a) * 3.4), d = 1 - a * 1.35; if (d > 0.35) f[k] = e * (0.55 + 0.6 * (v - 0.55)) * (0.55 + d * 0.65); else if (d > 0.2) f[k] *= 0.45; } });
  addNoise(f, 65, 128, 0.16); addNoise(f, 66, 256, 0.14);
  return norm(f, 0.21);
}
function leafField() {
  const f = new Float32Array(NT * NT), rnd = rng(1234);
  for (let n = 0; n < 5200; n++) {
    const cx = rnd() * NT, cy = rnd() * NT, a = rnd() * 6.283, ca = Math.cos(a), sa = Math.sin(a);
    const r = 4.5 + rnd() * 7, w = 0.42 + rnd() * 0.25, top = 0.35 + rnd() * 0.65;
    const R = Math.ceil(r);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const u = (i * ca + j * sa) / r, v = (j * ca - i * sa) / (r * w), d = u * u + v * v;
      if (d < 1) f[(((cy | 0) + j) & W) * NT + (((cx | 0) + i) & W)] = top * (0.45 + 0.4 * (u * 0.5 + 0.5) + 0.25 * Math.min(1, Math.abs(v) * 2)) * (d > 0.72 ? 0.7 : 1);
    }
  }
  return norm(f, 0.2);
}
export function groundPixels() {
  const n = NT * NT, d = new Uint8Array(n * 4), e = new Uint8Array(n * 4), b = new Uint8Array(n * 4);
  const blobs = fbmField(907, 16, 0.6);
  cells(919, 30, (k, a) => { blobs[k] = blobs[k] * 0.55 + Math.max(0, 0.75 - a); });
  const ridge = fbmField(1409, 6, 0.55);
  for (let i = 0; i < n; i++) ridge[i] = 0.5 - Math.sqrt(Math.abs(ridge[i])); // 1 על קו האפס — רכסים דקים
  const put = (arr, c, f) => { for (let i = 0; i < n; i++) arr[i * 4 + c] = Math.round(255 * f[i]); };
  put(d, 0, norm(fbmField(101, 8, 0.6), 0.19)); put(d, 1, norm(fbmField(211, 6, 0.62), 0.19));
  put(d, 2, norm(blobs, 0.19)); put(d, 3, norm(ridge, 0.19));
  const gr = grassField(), st = stoneField();
  put(e, 0, gr); put(e, 1, soilField()); put(e, 2, st); put(e, 3, leafField());
  const der = (f, c) => {
    for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) {
      const k = j * NT + i;
      b[k * 4 + c] = 127.5 + 255 * 0.5 * (f[j * NT + ((i + 1) & W)] - f[j * NT + ((i - 1) & W)]);
      b[k * 4 + c + 1] = 127.5 + 255 * 0.5 * (f[((j + 1) & W) * NT + i] - f[((j - 1) & W) * NT + i]);
    }
  };
  der(gr, 0); der(st, 2);
  return { noise: d, detail: e, bump: b };
}
