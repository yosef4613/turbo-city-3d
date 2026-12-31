#!/usr/bin/env node
// מחליף בלוגואים הישנים (quarry/brands/data) צורת פלוס רפואי בצורה אחרת, במקום שלה (r9-shops, 31.12): בבתי המרקחת — מכתש ועלה, בבית החולים — מגן דוד ולב,
// ובמשטרה, במעבורת ובבסיס האמבולנסים — הסמל הקטן שבמרכז. שאר הלוגו לא משתנה: מוסיפים שכבות בסוף, ו-P אומר כמה. אפשר להריץ שוב ושוב.
//   node tools/logo_patch.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { ALPH2, Q89 } from '../quarry/brands/meta.js'; import { rasterize } from '../quarry/brands/rects.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'quarry/brands/data'), { PI, sin, cos, round } = Math;
// ---------- קידוד הנתיבים של TCB (ההפך מ-dec ב-tcb.js) ----------
const num = (v) => (v >= -43 && v <= 43 ? ALPH2[v + 43] : ALPH2[87] + ALPH2[Math.floor((v + 4000) / 91)] + ALPH2[(v + 4000) % 91]);
const enc = (polys) => { let x = 0, y = 0; return polys.map((p) => { let s = ''; for (const [a, b] of p) { const X = round(a), Y = round(b); s += num(X - x) + num(Y - y); x = X; y = Y; } return s; }).join(ALPH2[88]) + ALPH2[88]; };
// ---------- צורות: רשימת [צבע, מצולעים]. פינה חדה — אותה נקודה פעמיים (הציור מעגל דרך אמצעי הצלעות) ----------
const sharp = (p) => p.flatMap((q) => [q, q, q]), circle = (cx, cy, r, ry = r, n = 14) => Array.from({ length: n }, (_, i) => [cx + cos(i / n * 2 * PI) * r * 1.02, cy + sin(i / n * 2 * PI) * ry * 1.02]);
const tri = (cx, cy, r, up) => [0, 1, 2].map((i) => [cx + cos(-PI / 2 * up + i * 2 * PI / 3) * r, cy + sin(-PI / 2 * up + i * 2 * PI / 3) * r]);
const star6 = (cx, cy, r, q) => Array.from({ length: 12 }, (_, i) => [cx + sin(i * PI / 6) * (i % 2 ? r * q : r), cy - cos(i * PI / 6) * (i % 2 ? r * q : r)]);
const heart = (cx, cy, s) => [[0, -0.3], [0.18, -0.72], [0.62, -0.86], [1, -0.56], [1, -0.08], [0.6, 0.42], [0, 1], [0, 1], [-0.6, 0.42], [-1, -0.08], [-1, -0.56], [-0.62, -0.86], [-0.18, -0.72]].map(([x, y]) => [cx + x * s, cy + y * s]);
/** מכתש ועלה, בתוך עיגול ברדיוס s */
function mortar(cx, cy, s, C) {
  const p = (l) => l.map(([x, y]) => [cx + x * s, cy + y * s]);
  const leaf = (x, y, a, l, w) => p([[0, 0], [0, 0], [0.3, -w], [0.66, -w * 0.8], [1, 0], [1, 0], [0.66, w * 0.8], [0.3, w]].map(([u, v]) => [x + (u * cos(a) - v * sin(a)) * l, y + (u * sin(a) + v * cos(a)) * l])), vein = (x, y, a, l) => p([[0.06, -0.025], [0.86, 0], [0.86, 0], [0.06, 0.025]].map(([u, v]) => [x + (u * cos(a) - v * sin(a)) * l, y + (u * sin(a) + v * cos(a)) * l]));
  return [
    [C.dark, [p([[0.1, -0.02], [0.14, -0.16], [0.6, -0.86], [0.74, -0.96], [0.88, -0.86], [0.84, -0.7], [0.4, 0.02]])]], [C.light, [p([[0.24, -0.1], [0.65, -0.78], [0.72, -0.82], [0.7, -0.72], [0.3, -0.06]])]], // העלי
    [C.leaf2, [leaf(-0.12, 0.0, -2.0, 0.98, 0.3)]], [C.leaf, [leaf(-0.1, 0.0, -2.62, 0.96, 0.3)]], [C.leaf3, [vein(-0.12, 0, -2.0, 0.98), vein(-0.1, 0, -2.62, 0.96)]],
    [C.dark, [p(sharp([[-0.72, -0.08], [0.72, -0.08]]).concat([[0.72, 0.08], [0.6, 0.12], [0.56, 0.44], [0.24, 0.68], [0.24, 0.8], [0.46, 0.92], [0.46, 0.98], [0.46, 0.98], [-0.46, 0.98], [-0.46, 0.98], [-0.46, 0.92], [-0.24, 0.8], [-0.24, 0.68], [-0.56, 0.44], [-0.6, 0.12], [-0.72, 0.08]]))]],
    [C.mid, [p([[-0.5, 0.14], [-0.5, 0.14], [0.36, 0.14], [0.34, 0.4], [0.06, 0.62], [-0.2, 0.62], [-0.46, 0.4]])]], [C.light, [p([[-0.44, 0.17], [-0.26, 0.17], [-0.26, 0.4], [-0.12, 0.58], [-0.4, 0.38]]), p(sharp([[-0.66, -0.04], [0.5, -0.04], [0.5, 0.0], [-0.66, 0.0]]))]],
  ];
}
const GREEN = { dark: '#0b5a32', mid: '#1c7d47', light: '#5fb37e', leaf: '#6f8f1e', leaf2: '#8fac33', leaf3: '#dfe8a6' };
const blob = (cx, cy, rx, ry) => circle(cx, cy, rx, ry, 16);
// ---------- מה מחליפים, ביחידות של הלוגו ----------
/** הסרט של "הגפן": במקום "בית מרקחת" פעם שנייה — ענף גפן לאורכו */
function vineRibbon() {
  const yAt = (x) => 487 - ((x - 401) / 160) ** 2 * 12, top = [], bot = [], L = [[], [], []], stem = [], back = [];
  for (let x = 232; x <= 570; x += 26) { top.push([x, yAt(x) - 33]); bot.unshift([x, yAt(x) + 28]); }
  const wave = (x) => yAt(x) - 3 + sin((x - 401) / 21) * 5; for (let x = 262; x <= 540; x += 10) { stem.push([x, wave(x) - 1.6]); back.unshift([x, wave(x) + 1.6]); }
  for (let i = 0; i < 11; i++) { const x = 274 + i * 25.4, up = i % 2 ? 1 : -1, a = up * -1.05, y = wave(x), l = 24, w = 9.5, dir = x < 401 ? -1 : 1, P = (u, v) => { const ca = cos(a), sa = sin(a); return [x + dir * (u * ca - v * sa), y + u * sa + v * ca]; }; L[i % 2].push([P(0, 0), P(0, 0), P(l * 0.35, -w), P(l * 0.72, -w * 0.7), P(l, 0), P(l, 0), P(l * 0.72, w * 0.7), P(l * 0.35, w)]); L[2].push([P(2, -0.7), P(l * 0.85, 0), P(l * 0.85, 0), P(2, 0.7)]); }
  return [['#0b5a30', [top.concat(bot)]], ['#dfe8a6', [stem.concat(back)]], ['#8fac33', L[0]], ['#b4c95a', L[1]], ['#eef3c8', L[2]]];
}
/** ראש מפתח עגול עם חור אחד, במקום תלתן (שלושת העלים נראו כמו צלב): x, y — המרכז, r — חיצוני, q — החור */
const bow = (x, y, r, q, C) => [[C.dark, [circle(x, y, r * 1.07), circle(x, y, q * 0.9)]], [C.mid, [circle(x, y, r), circle(x, y, q)]], [C.lit, [circle(x - r * 0.03, y - r * 0.04, r * 0.9), circle(x + r * 0.05, y + r * 0.07, r * 0.8)]], [C.dark, [circle(x, y, q * 1.16), circle(x + r * 0.02, y + r * 0.03, q)]]];
/** בסיס האמבולנסים: מאחורי הרכב לילה כחול במקום הכוכב, ומעליו מגן דוד ברור */
function emsStar() {
  const L = [[330, 28], [285, 50], [250, 84], [228, 124], [217, 165], [216, 205], [224, 246], [250, 248], [254, 203], [287, 201], [289, 172], [318, 166], [318, 142]], sky = sharp([[380, 23], ...L, ...L.slice().reverse().map(([x, y]) => [760 - x, y])]);
  return [['#031a50', [sky]], ['#0a2f73', [blob(380, 82, 112, 50)]], ['#02123c', [sharp(tri(380, 89, 58, 1)), sharp(tri(380, 89, 30, 1))]], ['#02123c', [sharp(tri(380, 89, 58, -1)), sharp(tri(380, 89, 30, -1))]], ['#f8efdc', [sharp(tri(380, 85, 55, 1)), sharp(tri(380, 85, 35, 1))]], ['#f8efdc', [sharp(tri(380, 85, 55, -1)), sharp(tri(380, 85, 35, -1))]]];
}
const TCB = {
  'manul/logo': () => [['#131f33', [blob(184, 102, 101, 89), blob(234, 30, 36, 20)]], ['#5a2608', [sharp([[250, 80], [288, 84], [288, 126], [250, 124]])]], ['#c98527', [sharp([[250, 85], [284, 88], [284, 100], [250, 98]])]], ...bow(188, 101, 76, 41, { dark: '#4a2208', mid: '#c98527', lit: '#f0c84e' })],
  'hotel2/logo': () => [['#eec6a2', [blob(343, 211, 41, 38)]], ['#855034', [sharp([[368, 207], [386, 207], [386, 218], [368, 218]])]], ...bow(344, 211, 30, 15, { dark: '#5a2d1a', mid: '#855034', lit: '#a5694a' })],
  'vine/logo': () => [['#f6f1e8', [blob(382, 116, 172, 106)]], ['#f1ebe1', [blob(262, 176, 62, 50)]], ['#f6f1e8', [blob(382, 116, 168, 104)]], ...mortar(384, 124, 96, GREEN), ...vineRibbon()],
  'vine/poster': () => [['#d9d8cb', [blob(200, 156, 34, 30)]], ['#e6e4d9', [blob(286, 150, 34, 32)]], ['#e6e4d9', [blob(246, 100, 82, 84)]], ...mortar(246, 104, 68, GREEN)],
  'vine/rear': () => [['#ebe6e0', [blob(206, 104, 64, 68)]], ...mortar(206, 104, 56, GREEN)],
  'vine/side': () => [['#e9e6da', [blob(558, 92, 84, 84)]], ...mortar(560, 90, 68, GREEN)],
  'vine/wrap': () => [['#efebe0', [blob(560, 100, 88, 88)]], ...mortar(562, 98, 74, GREEN)],
  'hospital/logo': () => { const x = 384, y = 188; return [['#0a4742', [blob(x, y, 184, 184)]], ['#083f3b', [blob(216, 268, 52, 74)]], ['#083f3b', [blob(552, 268, 40, 60)]], ['#b08f5e', [circle(x, y, 180), circle(x, y, 160)]], ['#ecdcbb', [circle(x, y, 176), circle(x, y, 166)]], ['#0e5a52', [circle(x, y, 156)]],
    ['#8d7046', [sharp(tri(x, y + 5, 146, 1)), sharp(tri(x, y + 5, 102, 1))]], ['#8d7046', [sharp(tri(x, y + 5, 146, -1)), sharp(tri(x, y + 5, 102, -1))]], ['#ecdcbb', [sharp(tri(x, y, 144, 1)), sharp(tri(x, y, 106, 1))]], ['#ecdcbb', [sharp(tri(x, y, 144, -1)), sharp(tri(x, y, 106, -1))]],
    ['#0a4742', [heart(x, y + 3, 52)]], ['#f4e8cd', [heart(x, y, 46)]], ['#3f9c86', [heart(x, y - 1, 36)]], ['#8fd0b8', [heart(x - 10, y - 10, 15)]]]; },
  'ems/logo': () => [...emsStar(), ['#1f98a0', [blob(376, 352, 21, 17)]], ['#f8efdc', [blob(383, 239, 24, 14)]], ['#138a94', [sharp(star6(383, 239, 13.5, 0.58))]]],
  'police/logo': () => [['#080b26', [blob(380, 389, 52, 33)]], ['#7e4b1e', [sharp([[372, 408], [388, 408], [388, 432], [372, 432]])]], ...bow(380, 388, 27, 13, { dark: '#5a3512', mid: '#b97a2e', lit: '#efca76' }), ['#0a1c78', [blob(376, 212, 47, 46)]], ['#8a5f1c', [sharp(star6(376, 215, 32, 0.58))]], ['#f0c65a', [sharp(star6(376, 212, 30, 0.58))]]],
  'port/logo': () => [['#122f4a', [blob(243.5, 123.5, 9.5, 13), blob(263, 120, 8, 11), blob(248, 104.5, 3.6, 3.8), blob(259, 105, 4, 3.4)]]], // התורן של האונייה: בלי הזרועות הרוחביות
  'ferry/logo': () => [['#123f6b', [blob(380, 48, 34, 34)]], ['#8f4a26', [sharp(star6(380, 50, 25, 0.58))]], ['#f3cfa0', [sharp(star6(380, 48, 24, 0.58))]]],
};
const files = {};
for (const f of fs.readdirSync(DIR).filter((q) => /^(city_\d|art_manul)/.test(q))) { const m = (await import(path.join(DIR, f))).default; for (const k in m) if (TCB[k]) (files[f] = files[f] || { m }).hit = 1; }
for (const f in files) {
  const { m } = files[f], src = fs.readFileSync(path.join(DIR, f), 'utf8'), at = src.indexOf('export default '), head = src.slice(0, at), tail = src.slice(at + 15);
  for (const k in m) if (TCB[k]) { const q = m[k]; if (q.P) q.L.length -= q.P; const add = TCB[k]().map(([c, L]) => [c, enc(L)]); q.L.push(...add); q.P = add.length; console.log(f, k, '+' + add.reduce((n, a) => n + a[1].length, 0)); }
  fs.writeFileSync(path.join(DIR, f), head + 'export default ' + JSON.stringify(m) + (/;\s*$/.test(tail) ? ';' : '') + (tail.endsWith('\n') ? '\n' : ''));
}
// ---------- הלוגואים של הטרמינל: פיקסלים (מלבנים, rects.js) — מציירים על הלוגו בקנבס, ומוסיפים שכבות רק למה שהשתנה ----------
const { chromium } = await import('playwright'), br = await chromium.launch(), pg = await br.newPage();
/** צבעים: חציון (median cut) */
function quant(px, n) { let B = [px]; while (B.length < n) { let bi = -1, bv = 0, ch = 0; B.forEach((b, i) => { if (b.length < 2) return; for (let k = 0; k < 3; k++) { let lo = 255, hi = 0; for (const p of b) { if (p[k] < lo) lo = p[k]; if (p[k] > hi) hi = p[k]; } const v = (hi - lo) * Math.sqrt(b.length); if (v > bv) { bv = v; bi = i; ch = k; } } }); if (bi < 0) break; const b = B[bi].sort((a, c) => a[ch] - c[ch]), h = b.length >> 1; B.splice(bi, 1, b.slice(0, h), b.slice(h)); } return B.filter((b) => b.length).map((b) => [0, 1, 2].map((k) => round(b.reduce((s, p) => s + p[k], 0) / b.length))); }
const near = (P, r, g, b) => { let i = 0, d = 1e9; P.forEach((p, k) => { const q = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; if (q < d) { d = q; i = k; } }); return i; }, hex = (p) => '#' + p.map((v) => v.toString(16).padStart(2, '0')).join('');
/** name — הקובץ hq_*, key — logo או sign; L — צורות [צבע, מצולעים], bb — המלבן של השיפוע; edit(raw, W, H) — שינוי פיקסלים ישיר. מחזיר את הלוגו ב-120×96 */
async function repaint(name, key, { L = [], bb = [0, 0, 1, 1], edit }) {
  const HF = path.join(DIR, `hq_${name}.js`), hs = fs.readFileSync(HF, 'utf8'), hm = (await import(HF)).default, part = hm[key]; if (part.P) part.layers.length -= part.P;
  const R = rasterize(part), raw = new Uint8ClampedArray(R.data.buffer, R.data.byteOffset, R.w * R.h * 4), W = part.w, H = part.h, base = raw.slice(); if (edit) edit(base, W, H);
  const out = await pg.evaluate(async ([b64, W, H, L, bb]) => {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), src = Uint8ClampedArray.from(atob(b64), (z) => z.charCodeAt(0)); g.putImageData(new ImageData(src, W, H), 0, 0);
  const sm = (P) => { const p = new Path2D(); for (const a of P) { const m = a.length, z = a[m - 1]; p.moveTo((z[0] + a[0][0]) / 2, (z[1] + a[0][1]) / 2); for (let j = 0; j < m; j++) { const n = a[(j + 1) % m]; p.quadraticCurveTo(a[j][0], a[j][1], (a[j][0] + n[0]) / 2, (a[j][1] + n[1]) / 2); } p.closePath(); } return p; };
  L.forEach(([col, P], i) => { g.save(); if (i === 0) { const q = g.createLinearGradient(0, bb[1], 0, bb[3]); q.addColorStop(0, '#efe6d6'); q.addColorStop(1, '#ddd0ba'); g.fillStyle = q; } else g.fillStyle = col; g.fill(sm(P), 'evenodd'); g.restore(); });
  const d = g.getImageData(0, 0, W, H).data; const q = document.createElement('canvas'); q.width = 120; q.height = 96; const h = q.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(c, 0, 0, 120, 96); const s = h.getImageData(0, 0, 120, 96).data;
  const pack = (a) => { let t = ''; for (let i = 0; i < a.length; i += 8192) t += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(t); }; return [pack(d), pack(s)];
  }, [Buffer.from(base).toString('base64'), W, H, L, bb]);
  const now = Buffer.from(out[0], 'base64'), ch = []; for (let i = 0; i < W * H; i++) if (Math.abs(now[i * 4] - raw[i * 4]) + Math.abs(now[i * 4 + 1] - raw[i * 4 + 1]) + Math.abs(now[i * 4 + 2] - raw[i * 4 + 2]) > 6) ch.push(i);
  const pal = quant(ch.map((i) => [now[i * 4], now[i * 4 + 1], now[i * 4 + 2]]), 20), idx = new Int8Array(W * H).fill(-1); for (const i of ch) idx[i] = near(pal, now[i * 4], now[i * 4 + 1], now[i * 4 + 2]);
  const T = 1 << part.tileBits, cols = Math.ceil(W / T), skew = part.codec.indexOf('rectflags') < 0, vint = (n) => { let s = ''; do { const v = n % 44; n = Math.floor(n / 44); s += Q89[v + (n ? 44 : 0)]; } while (n); return s; };
  const posOf = (x, y) => { let z = 0; for (let b = 0; b < part.tileBits; b++) z |= (((x % T) >> b) & 1) << (2 * b) | (((y % T) >> b) & 1) << (2 * b + 1); return (Math.floor(y / T) * cols + Math.floor(x / T)) * T * T + z; };
  const add = pal.map((p, k) => { const rs = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (idx[y * W + x] === k) { let n = 1; while (x + n < W && idx[y * W + x + n] === k) n++; rs.push([posOf(x, y), n]); x += n - 1; } rs.sort((a, b) => a[0] - b[0]); let pos = 0, s = ''; for (const [q, n] of rs) { const d = q - pos, f = n > 1 ? 1 : 0; pos = q; s += vint(skew ? (f ? 4 * d + 1 : 2 * d) : 4 * d + f) + (f ? vint(n - 2) : ''); } return [hex(p), s]; }).filter((l) => l[1]);
  part.layers.push(...add); part.P = add.length; const a = hs.indexOf('export default '); fs.writeFileSync(HF, hs.slice(0, a) + 'export default ' + JSON.stringify(hm) + ';\n');
  const V = rasterize(part), v = new Uint8Array(V.data.buffer, V.data.byteOffset, W * H * 4); let off = 0; for (const i of ch) if (Math.abs(v[i * 4] - pal[idx[i]][0]) > 0) off++; // הפענוח של מה שכתבנו נותן את אותה תמונה
  console.log(`hq_${name}/${key}`, ch.length, 'פיקסלים, שגיאות', off, '+' + add.reduce((n, l) => n + l[1].length, 0)); if (off) process.exitCode = 1; return Buffer.from(out[1], 'base64');
}
/** אותו לוגו בגודל של שלט רחוב (street.js): 120×96, 44 צבעים */
async function small(id, px) {
  const SF = path.join(DIR, 'street.js'), ss = fs.readFileSync(SF, 'utf8'), sm = (await import(SF)).default, L = []; for (let i = 0; i < 120 * 96; i++) L.push([px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]); const P = quant(L.slice(), 44); let s = '', i = 0; const q = L.map((p) => near(P, ...p));
  while (i < q.length) { let n = 1; while (n < 90 && q[i + n] === q[i]) n++; if (n > 1) s += Q89[q[i] + 44] + Q89[n - 2]; else s += Q89[q[i]]; i += n; }
  sm[id] = [P.map((p) => hex(p).slice(1)).join(''), s]; const a = ss.indexOf('export default '); fs.writeFileSync(SF, ss.slice(0, a) + 'export default ' + JSON.stringify(sm) + ';\n'); console.log('street.js', id, s.length);
}
const herbs = { ...GREEN, leaf: '#3f8a4a', leaf2: '#5fa65a', leaf3: '#cfe6b8' }, pharm = (x, y, r) => ({ L: [['#e9dfcc', [blob(x, y, r * 1.2, r * 1.12)]], ...mortar(x, y, r * 0.92, herbs)], bb: [x - r, y - r, x + r, y + r] });
await small('beitmir', await repaint('apt-pharmacy', 'logo', pharm(360, 98.5, 47.5)));
await repaint('apt-pharmacy', 'sign', pharm(600.5, 57.5, 42));
// עיטור הזהב על כריכות הספרים: ארבע זרועות שוות, נראה כמו צלב — מכסים בבד של אותה כריכה (דוגמים מהרצועה הנקייה שלידו, לפי הנטייה של הספר)
const spine = (S) => ({ edit: (px, W, H) => { const src = px.slice(); for (const [cx, cy, rx, ry, l] of S) for (let y = Math.floor(cy - ry * 1.3); y < cy + ry * 1.3; y++) for (let x = Math.floor(cx - rx * 1.3); x < cx + rx * 1.3; x++) {
  const dx = Math.abs(x - cx) / rx, dy = Math.abs(y - cy) / ry; if (dx + dy > 1.3 && Math.max(dx, dy) > 0.72) continue; const sy = Math.min(H - 2, Math.max(1, Math.floor(y + (x - l) * 0.06))), sx = l - 9 + ((x * 7 + y * 3) % 9);
  for (let c = 0; c < 3; c++) px[(y * W + x) * 4 + c] = (src[((sy - 1) * W + sx) * 4 + c] + src[(sy * W + sx) * 4 + c] + src[((sy + 1) * W + sx) * 4 + c]) / 3; } } });
await small('seferdaf', await repaint('apt-books', 'logo', spine([[166, 404, 29, 24, 136], [155.5, 465, 28, 24, 126]])));
await repaint('apt-books', 'sign', spine([[174, 197, 22, 13, 150], [179, 225, 22, 13, 153]]));
await br.close();
