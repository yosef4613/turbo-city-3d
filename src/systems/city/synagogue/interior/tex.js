// בית הכנסת מבפנים — שכבות העיטור (מערך טקסטורות אחד, הכול מצויר בקוד בקנבס). עיטורי צמחים וגאומטריה בלבד.
// שני סוגי שכבות:
//   תבליט: RG — נורמל, B — הצללת עומק, A — מסכת זהב (מה שבולט מוזהב) — גילוף בעץ, רקמה בקטיפה, סורג.
//   צבע:   RGB — הצבע, A — זהב (בציור התקרה) / כמה אור עובר (בוויטראז').
//   שיש ועץ: R — גוון, G — ורידים / סיבים, B — כתמים רחבים.
import * as THREE from 'three';

export const N = 512;
export const L = { vine: 0, panel: 1, rosette: 2, lattice: 3, wood: 4, marble: 5, parochet: 6, glass: 7, medal: 8, cove: 9, rug: 10, rose: 11, floor: 12, border: 13 };
const COUNT = 14, TAU = Math.PI * 2;
let TEX = null, DATA = null;
const wait = () => new Promise((r) => setTimeout(r, 0));

function canvas() { const c = document.createElement('canvas'); c.width = c.height = N; return c.getContext('2d', { willReadFrequently: true }); }
const g8 = (v) => { const k = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${k},${k},${k})`; };

// ---------- רעש שחוזר על עצמו בקצוות ----------
function noise(px, seed = 1) {
  const R = new Float32Array(px * px); let s = seed * 7919 + 13;
  for (let i = 0; i < R.length; i++) { s = (s * 16807) % 2147483647; R[i] = s / 2147483647; }
  return (x, y) => { // x, y ב-0..1
    const X = x * px, Y = y * px, i = Math.floor(X), j = Math.floor(Y); let f = X - i, h = Y - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h);
    const a = ((i % px) + px) % px, b = (a + 1) % px, c = ((j % px) + px) % px, d = (c + 1) % px;
    return (R[c * px + a] * (1 - f) + R[c * px + b] * f) * (1 - h) + (R[d * px + a] * (1 - f) + R[d * px + b] * f) * h;
  };
}

// ---------- כלי התבליט: ציור גובה באפור, 'lighten' — הגבוה מנצח ----------
class Relief {
  constructor(bg = 0.18) { this.c = canvas(); this.bg = bg; this.c.fillStyle = g8(bg); this.c.fillRect(0, 0, N, N); this.c.globalCompositeOperation = 'lighten'; this.c.lineCap = this.c.lineJoin = 'round'; }
  // קו מעוגל (חצי עיגול) ברוחב w ובגובה h
  line(pts, w, h, close = false, taper = 0) {
    const c = this.c, S = 5;
    for (let k = 0; k < S; k++) {
      const t = k / S; c.strokeStyle = g8(this.bg + (h - this.bg) * Math.sqrt(1 - (1 - t) * (1 - t) * 0.92)); c.lineWidth = w * (1 - t * 0.94);
      if (!taper) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); if (close) c.closePath(); c.stroke(); } else for (let i = 0; i + 1 < pts.length; i++) { c.lineWidth = w * (1 - t * 0.94) * (1 - taper * i / pts.length); c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[i + 1][0], pts[i + 1][1]); c.stroke(); }
    }
  }
  ball(x, y, r, h) { const c = this.c; for (let k = 0; k < 6; k++) { const t = k / 6; c.fillStyle = g8(this.bg + (h - this.bg) * Math.sqrt(1 - (1 - t) * (1 - t))); c.beginPath(); c.arc(x, y, r * (1 - t * 0.9), 0, TAU); c.fill(); } }
  // עלה: טיפה עם עורק באמצע
  drop(x, y, a, len, w, h) {
    const c = this.c; c.save(); c.translate(x, y); c.rotate(a);
    for (let k = 0; k < 5; k++) {
      const t = k / 5, q = 1 - t * 0.85; c.fillStyle = g8(this.bg + (h - this.bg) * Math.sqrt(1 - (1 - t) * (1 - t) * 0.9));
      c.beginPath(); c.moveTo(len * 0.03 * k, 0); c.bezierCurveTo(len * 0.25, -w * q, len * 0.7, -w * 0.8 * q, len * (1 - t * 0.12), 0); c.bezierCurveTo(len * 0.7, w * 0.8 * q, len * 0.25, w * q, len * 0.03 * k, 0); c.fill();
    }
    c.globalCompositeOperation = 'source-over'; c.strokeStyle = g8(this.bg + (h - this.bg) * 0.45); c.lineWidth = Math.max(1, w * 0.12); c.beginPath(); c.moveTo(len * 0.08, 0); c.lineTo(len * 0.85, 0); c.stroke(); c.globalCompositeOperation = 'lighten';
    c.restore();
  }
  // עלה אקנתוס: אונות לאורך עורק מתעקל
  acanthus(x, y, a, len, h, bend = 0.6, lobes = 4) {
    let px = x, py = y, b = a; const st = len / (lobes + 1);
    for (let i = 0; i <= lobes; i++) {
      const k = 1 - i / (lobes + 1.6);
      if (i < lobes) { this.drop(px, py, b - 0.85, len * 0.46 * k, len * 0.13 * k, h * 0.88); this.drop(px, py, b + 0.85, len * 0.46 * k, len * 0.13 * k, h * 0.88); }
      this.drop(px, py, b, len * 0.5 * k + st * 0.4, len * 0.13 * k, h);
      px += Math.cos(b) * st; py += Math.sin(b) * st; b += bend / lobes;
    }
  }
  spiral(x, y, r0, r1, a0, turns, w, h, dir = 1) {
    const p = []; const n = Math.ceil(26 * Math.abs(turns));
    for (let i = 0; i <= n; i++) { const t = i / n, r = r0 + (r1 - r0) * Math.pow(t, 0.8), a = a0 + dir * turns * TAU * t; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
    this.line(p, w, h, false, 0.45); this.ball(p[n][0], p[n][1], w * 0.95, h); return p;
  }
  flower(x, y, r, n, h, a0 = 0) { for (let i = 0; i < n; i++) this.drop(x + Math.cos(a0 + i / n * TAU) * r * 0.18, y + Math.sin(a0 + i / n * TAU) * r * 0.18, a0 + i / n * TAU, r * 0.82, r * 1.5 / n, h * 0.92); this.ball(x, y, r * 0.24, h); }
  ring(x, y, r, w, h) { const p = []; for (let i = 0; i <= 72; i++) p.push([x + Math.cos(i / 72 * TAU) * r, y + Math.sin(i / 72 * TAU) * r]); this.line(p, w, h); }
  beads(x0, y0, x1, y1, n, r, h) { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; this.ball(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, h); } }
  get(ch = 0) { const d = this.c.getImageData(0, 0, N, N).data, o = new Float32Array(N * N); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + ch] / 255; return o; }
}
function blur(src, r, passes = 2) { // טשטוש מחזורי
  let a = src, b = new Float32Array(src.length); const w = 2 * r + 1, M = N - 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < N; y++) { let s = 0; const o = y * N; for (let k = -r; k <= r; k++) s += a[o + (k & M)]; for (let x = 0; x < N; x++) { b[o + x] = s / w; s += a[o + ((x + r + 1) & M)] - a[o + ((x - r) & M)]; } }
    const c = new Float32Array(src.length);
    for (let x = 0; x < N; x++) { let s = 0; for (let k = -r; k <= r; k++) s += b[(k & M) * N + x]; for (let y = 0; y < N; y++) { c[y * N + x] = s / w; s += b[((y + r + 1) & M) * N + x] - b[((y - r) & M) * N + x]; } }
    a = c;
  }
  return a;
}
// גובה → נורמל, עומק, מסכה
function relief(layer, h, { str = 5, cav = 2.6, lo = 0.42, hi = 0.62, mask = null } = {}) {
  const B = blur(h, 7), o = layer * N * N * 4, M = N - 1, D = DATA;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    let nx = (h[y * N + ((x - 1) & M)] - h[y * N + ((x + 1) & M)]) * str, ny = (h[((y - 1) & M) * N + x] - h[((y + 1) & M) * N + x]) * str;
    const l = Math.sqrt(nx * nx + ny * ny + 1); nx /= l; ny /= l;
    const c = Math.max(0.12, Math.min(1, 0.86 + (h[i] - B[i]) * cav));
    const m = mask ? mask[i] : Math.max(0, Math.min(1, (h[i] - lo) / (hi - lo)));
    const k = o + ((N - 1 - y) * N + x) * 4; // v למעלה
    D[k] = nx * 127 + 128; D[k + 1] = -ny * 127 + 128; D[k + 2] = c * 255; D[k + 3] = m * 255;
  }
}
function put(layer, ctx, aCtx = null) {
  const d = ctx.getImageData(0, 0, N, N).data, a = aCtx ? aCtx.getImageData(0, 0, N, N).data : null, o = layer * N * N * 4;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, k = o + ((N - 1 - y) * N + x) * 4; DATA[k] = d[i]; DATA[k + 1] = d[i + 1]; DATA[k + 2] = d[i + 2]; DATA[k + 3] = a ? a[i] : 255; }
}
const mirror4 = (R, fn) => { const c = R.c; for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { c.save(); c.translate(N / 2, N / 2); c.scale(sx, sy); fn(R); c.restore(); } };

// ---------- תבליטים ----------
function vine() { // פס של ענפים מסולסלים; אריח — אורך כפול מהגובה
  const R = new Relief(0.2), c = R.c;
  c.save(); c.scale(0.5, 1);                         // מציירים ב-1024×512
  for (const ox of [-1024, 0, 1024]) {
    const st = []; for (let i = 0; i <= 80; i++) { const x = i / 80 * 1024; st.push([ox + x, 256 + Math.sin(x / 1024 * TAU) * 96]); }
    R.line(st, 24, 0.72);
    for (const [cx, cy, s] of [[256, 238, 1], [768, 274, -1]]) {
      R.spiral(ox + cx, cy, 150, 30, s > 0 ? Math.PI * 0.95 : Math.PI * 1.05 - Math.PI * 0.1, 1.35, 20, 0.8, s);
      R.flower(ox + cx, cy, 78, 8, 1);
      for (let k = 0; k < 6; k++) { const a = s * (k * 1.02 + 0.4); R.acanthus(ox + cx + Math.cos(a) * 140, cy + Math.sin(a) * 140, a + s * 0.9, 92, 0.86, s * 0.9, 3); }
      R.acanthus(ox + cx + s * 0 + 240, 256 + s * 120, -s * 0.9, 120, 0.85, s * 1.2, 4); R.acanthus(ox + cx - 236, 256 - s * 130, Math.PI + s * 0.7, 105, 0.82, -s, 3);
    }
  }
  c.restore();
  return R;
}
function panel() { // לוח גילוף סימטרי: ורדה, סלסולים ועלים, מסגרת
  const R = new Relief(0.16);
  mirror4(R, () => {
    R.spiral(96, 74, 66, 12, Math.PI * 1.1, 1.3, 13, 0.82, 1); R.spiral(88, 168, 56, 10, -Math.PI * 0.5, 1.25, 12, 0.8, -1); R.spiral(178, 118, 44, 8, Math.PI * 0.9, 1.2, 10, 0.78, 1);
    R.acanthus(34, 34, 0.75, 96, 0.92, 0.5, 4); R.acanthus(120, 128, 0.1, 84, 0.86, 0.9, 3); R.acanthus(26, 118, 1.35, 92, 0.86, -0.5, 4); R.acanthus(160, 40, -0.1, 62, 0.8, 0.8, 3); R.acanthus(196, 196, 0.785, 40, 0.8, 0, 2); R.acanthus(150, 190, 0.3, 60, 0.78, 0.6, 3);
    R.line([[0, 236], [236, 236], [236, 0]], 12, 0.9); R.line([[0, 214], [214, 214], [214, 0]], 5, 0.6);
    R.drop(0, 70, Math.PI / 2, 130, 17, 0.9); R.drop(70, 0, 0, 120, 15, 0.86);
  });
  R.flower(256, 256, 66, 12, 1); R.flower(256, 256, 36, 8, 1, 0.2);
  return R;
}
function rosette() {
  const R = new Relief(0.14), m = 256;
  R.ring(m, m, 226, 26, 0.86); R.ring(m, m, 196, 8, 0.6);
  for (let i = 0; i < 12; i++) R.acanthus(m + Math.cos(i / 12 * TAU) * 78, m + Math.sin(i / 12 * TAU) * 78, i / 12 * TAU, 112, 0.78, 0, 4);
  R.flower(m, m, 104, 8, 0.95, 0.39); R.flower(m, m, 56, 8, 1); R.ball(m, m, 17, 1);
  for (let i = 0; i < 48; i++) R.ball(m + Math.cos(i / 48 * TAU) * 211, m + Math.sin(i / 48 * TAU) * 211, 6.5, 0.95);
  mirror4(R, () => { R.acanthus(236, 236, -Math.PI * 0.75, 92, 0.85, 0, 3); R.line([[0, 249], [249, 249], [249, 0]], 12, 0.8); });
  return R;
}
function lattice() { // סורג עץ צפוף: רצועות אלכסוניות וחישוקים, ורדות קטנות במפגשים; אריח 4×4 תאים
  const R = new Relief(0.0), s = N / 4;
  for (let i = -5; i <= 9; i++) { R.line([[i * s, 0], [i * s + N, N]], 30, 0.7); R.line([[i * s, 0], [i * s - N, N]], 30, 0.78); }
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { R.ball(i * s, j * s, 25, 0.95); R.ball((i + 0.5) * s, (j + 0.5) * s, 25, 0.95); R.ring((i + 0.5) * s, j * s, 30, 13, 0.62); R.ring(i * s, (j + 0.5) * s, 30, 13, 0.62); }
  return R;
}
function parochet() { // הפרוכת: קטיפה עם רקמת זהב — מסגרת ענפים, עץ פרחים סימטרי באמצע, ורדות גאומטריות; בלי שום כתב
  const R = new Relief(0.3), c = R.c;
  c.save(); c.scale(1, 0.58); const H = N / 0.58; // פרופורציה 1:1.72
  for (const s of [-1, 1]) {
    c.save(); c.translate(256, 0); c.scale(s, 1);
    // מסגרת כפולה
    R.line([[0, 18], [238, 18], [238, H - 18], [0, H - 18]], 9, 0.9); R.line([[0, 92], [168, 92], [168, H - 92], [0, H - 92]], 7, 0.85);
    for (let y = 60; y < H - 40; y += 74) { R.flower(203, y, 20, 8, 1); R.acanthus(203, y + 20, 1.2, 36, 0.8, 0.8, 2); R.acanthus(203, y + 20, 1.9, 36, 0.8, -0.8, 2); }
    for (let x = 30; x < 180; x += 62) { R.flower(x, 55, 19, 8, 1); R.flower(x, H - 55, 19, 8, 1); R.drop(x + 21, 55, 0, 22, 6, 0.8); R.drop(x + 21, H - 55, 0, 22, 6, 0.8); }
    // הגזע והענפים
    R.line([[0, H - 130], [0, 210]], 10, 0.85);
    for (let k = 0; k < 6; k++) {
      const y = H - 190 - k * 88, r = 50 - k * 3;
      R.spiral(66 - k * 3, y - 26, r, 8, Math.PI * 0.62, 1.25, 7, 0.86, -1); R.flower(66 - k * 3, y - 26, 21, 8, 1);
      R.acanthus(8, y + 12, -0.35, 74 - k * 5, 0.85, 0.7, 4); R.acanthus(110 - k * 7, y - 58, -1.0, 44, 0.8, 1.0, 3);
    }
    R.acanthus(4, H - 128, 0.1, 110, 0.9, -0.8, 4); R.acanthus(4, H - 122, 0.7, 70, 0.88, -0.5, 3);
    c.restore();
  }
  // ורדה גדולה למעלה, מעגל וקרניים
  R.ring(256, 200, 66, 8, 0.9); R.flower(256, 200, 58, 12, 1); for (let i = 0; i < 24; i++) R.drop(256 + Math.cos(i / 24 * TAU) * 72, 200 + Math.sin(i / 24 * TAU) * 72, i / 24 * TAU, i % 2 ? 18 : 28, 5, 0.9);
  c.restore();
  return R;
}
function border() { // פס צר: מיאנדר וחרוזים (שפת בד, אדנים, מסגרות)
  const R = new Relief(0.2); R.line([[0, 40], [N, 40]], 40, 0.9); R.line([[0, N - 40], [N, N - 40]], 40, 0.9);
  for (let i = -1; i < 5; i++) { const x = i * 128; R.spiral(x + 64, 256, 104, 22, Math.PI, 1.1, 24, 0.85, 1); R.flower(x + 64, 256, 46, 8, 1); R.line([[x + 128 - 36, 256], [x + 128 + 36, 256]], 22, 0.8); }
  R.beads(0, 112, N, 112, 16, 12, 0.95); R.beads(0, N - 112, N, N - 112, 16, 12, 0.95);
  return R;
}

// ---------- צבע ----------
const star = (c, x, y, r0, r1, n, a0 = -Math.PI / 2) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i & 1 ? r1 : r0, a = a0 + i / (n * 2) * TAU; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); };
const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
function medal() { // ציור התקרה: עיגול כחול עמוק עם כוכבי זהב, טבעת עלים על שמנת, ורדה במרכז
  const c = canvas(), a = canvas(), m = 256;
  const both = (col, al, f) => { c.fillStyle = c.strokeStyle = col; a.fillStyle = a.strokeStyle = g8(al); f(c); f(a); };
  both('#efe3c8', 0, (x) => x.fillRect(0, 0, N, N));
  // הפינות: משולשי תכלת עם עלים
  both('#d9c79c', 0, (x) => { for (const [q, w] of [[0, 0], [N, 0], [0, N], [N, N]]) { circ(x, q, w, 110); x.fill(); } });
  both('#2c4a78', 0, (x) => { for (const [q, w] of [[0, 0], [N, 0], [0, N], [N, N]]) { circ(x, q, w, 98); x.fill(); } });
  both('#d9ab4c', 1, (x) => { for (const [q, w, r] of [[0, 0, 0.785], [N, 0, 2.356], [0, N, -0.785], [N, N, -2.356]]) for (let i = -2; i <= 2; i++) { x.save(); x.translate(q, w); x.rotate(r + i * 0.3); x.beginPath(); x.ellipse(54, 0, 30, 6, 0, 0, TAU); x.fill(); x.restore(); } });
  both('#d9ab4c', 1, (x) => { circ(x, m, m, 250); x.fill(); });
  both('#8b2f2b', 0, (x) => { circ(x, m, m, 243); x.fill(); });
  both('#d9ab4c', 1, (x) => { for (let i = 0; i < 48; i++) { circ(x, m + Math.cos(i / 48 * TAU) * 233, m + Math.sin(i / 48 * TAU) * 233, 5.5); x.fill(); } circ(x, m, m, 223); x.fill(); });
  both('#f2e8cf', 0, (x) => { circ(x, m, m, 218); x.fill(); });
  // טבעת העלים
  both('#4c6b4a', 0, (x) => { for (let i = 0; i < 24; i++) { const w = i / 24 * TAU; for (const s of [-1, 1]) { x.save(); x.translate(m + Math.cos(w) * 196, m + Math.sin(w) * 196); x.rotate(w + Math.PI / 2 + s * 0.75); x.beginPath(); x.ellipse(13, 0, 14, 4.6, 0, 0, TAU); x.fill(); x.restore(); } } });
  both('#d9ab4c', 1, (x) => { x.lineWidth = 3; circ(x, m, m, 196); x.stroke(); for (let i = 0; i < 24; i++) { circ(x, m + Math.cos((i + 0.5) / 24 * TAU) * 196, m + Math.sin((i + 0.5) / 24 * TAU) * 196, 6); x.fill(); } });
  both('#d9ab4c', 1, (x) => { circ(x, m, m, 173); x.fill(); });
  const gr = c.createRadialGradient(m, m, 20, m, m, 168); gr.addColorStop(0, '#2f5b9c'); gr.addColorStop(0.55, '#1d3f78'); gr.addColorStop(1, '#122a55');
  a.fillStyle = '#000'; circ(a, m, m, 167); a.fill(); c.fillStyle = gr; circ(c, m, m, 167); c.fill();
  both('#f0cd76', 1, (x) => { for (let r = 0; r < 4; r++) { const n = 10 + r * 5, R = 72 + r * 25; for (let i = 0; i < n; i++) { const w = (i + (r & 1) * 0.5) / n * TAU; star(x, m + Math.cos(w) * R, m + Math.sin(w) * R, 7, 2.8, 8, w); x.fill(); } } });
  // ורדה במרכז
  both('#d9ab4c', 1, (x) => { circ(x, m, m, 54); x.fill(); });
  both('#8b2f2b', 0, (x) => { circ(x, m, m, 49); x.fill(); });
  both('#f2dca0', 1, (x) => { for (let i = 0; i < 12; i++) { x.save(); x.translate(m, m); x.rotate(i / 12 * TAU); x.beginPath(); x.ellipse(29, 0, 17, 5.2, 0, 0, TAU); x.fill(); x.restore(); } circ(x, m, m, 11); x.fill(); });
  put(L.medal, c, a);
}
function cove() { // פס מצויר לקימור התקרה: קשתות דקות ועלי זהב על שמנת־תכלת; אריח
  const c = canvas(), a = canvas();
  const both = (col, al, f) => { c.fillStyle = c.strokeStyle = col; a.fillStyle = a.strokeStyle = g8(al); f(c); f(a); };
  both('#eadfc6', 0, (x) => x.fillRect(0, 0, N, N));
  both('#35557f', 0, (x) => { x.fillRect(0, N * 0.86, N, N * 0.1); x.fillRect(0, N * 0.05, N, N * 0.09); });
  both('#d9ab4c', 1, (x) => { for (const y of [0.04, 0.14, 0.85, 0.96]) x.fillRect(0, N * y, N, 7); for (let i = 0; i < 16; i++) { star(x, 16 + i * 32, N * 0.91, 12, 5, 8); x.fill(); star(x, 16 + i * 32, N * 0.096, 11, 4.5, 8); x.fill(); } });
  for (let i = 0; i < 2; i++) for (const s of [-1, 1]) for (const ox of [-N, 0, N]) {
    const x0 = 128 + i * 256 + ox;
    both('#d9ab4c', 1, (x) => { x.lineWidth = 7; x.beginPath(); x.moveTo(x0, N * 0.82); x.bezierCurveTo(x0 + s * 170, N * 0.8, x0 + s * 150, N * 0.3, x0 + s * 60, N * 0.34); x.bezierCurveTo(x0 + s * 10, N * 0.38, x0 + s * 30, N * 0.52, x0 + s * 74, N * 0.47); x.stroke(); circ(x, x0 + s * 74, N * 0.47, 9); x.fill(); });
    both('#5b7a5c', 0, (x) => { for (let k = 0; k < 5; k++) { const y = N * (0.76 - k * 0.09); x.save(); x.translate(x0 + s * (62 + 34 * Math.sin(k * 0.8 + 0.6)), y); x.rotate(s > 0 ? -0.5 : Math.PI + 0.5); x.beginPath(); x.ellipse(15, 0, 20, 7, 0, 0, TAU); x.fill(); x.restore(); } });
  }
  for (let i = 0; i < 2; i++) { const x0 = 128 + i * 256; both('#a33b34', 0, (x) => { circ(x, x0, N * 0.55, 38); x.fill(); }); both('#e3bd63', 1, (x) => { for (let k = 0; k < 8; k++) { x.save(); x.translate(x0, N * 0.55); x.rotate(k / 8 * TAU); x.beginPath(); x.ellipse(20, 0, 14, 5, 0, 0, TAU); x.fill(); x.restore(); } x.lineWidth = 5; circ(x, x0, N * 0.55, 42); x.stroke(); x.fillRect(x0 - 3, N * 0.16, 6, N * 0.3); x.fillRect(x0 - 3, N * 0.64, 6, N * 0.2); }); }
  put(L.cove, c, a);
}
function glass() { // ויטראז' מאופק: משושים בהירים, מסגרת כחול־בורדו, ומדליונים של שני משולשים שלובים
  const c = canvas(), a = canvas(); let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  c.fillStyle = '#1a1510'; c.fillRect(0, 0, N, N); a.fillStyle = '#000'; a.fillRect(0, 0, N, N); a.fillStyle = '#fff';
  const ky = 0.305; // 3.9 מ' על 12.8 מ' — הציור דחוס לגובה
  c.save(); a.save(); c.scale(1, ky); a.scale(1, ky); const H = N / ky;
  const cell = (col, f) => { c.fillStyle = col; f(c); c.fill(); f(a); a.fill(); };
  const pale = ['#f4e6bd', '#efe0b4', '#f7edd0', '#eed9a2', '#e9dcc0', '#f3e2b0'];
  const r = 30, dx = r * Math.sqrt(3);
  for (let j = 0; j < H / (r * 1.5) + 1; j++) for (let i = 0; i < N / dx + 1; i++) { const x = i * dx + (j & 1 ? dx / 2 : 0), y = j * r * 1.5; const col = rnd() < 0.07 ? '#c9934a' : rnd() < 0.06 ? '#8fb3cf' : pale[Math.floor(rnd() * 6)]; cell(col, (q) => { q.beginPath(); for (let k = 0; k < 6; k++) q.lineTo(x + Math.cos((k + 0.5) / 6 * TAU) * (r - 2), y + Math.sin((k + 0.5) / 6 * TAU) * (r - 2)); q.closePath(); }); }
  const lead = (f) => { c.fillStyle = '#1a1510'; f(c); c.fill(); a.fillStyle = '#000'; f(a); a.fill(); a.fillStyle = '#fff'; };
  // המסגרת
  for (const x0 of [0, N - 58]) { lead((q) => { q.beginPath(); q.rect(x0, 0, 58, H); }); for (let y = 0; y < H; y += 56) { const k = Math.round(y / 56) % 3; cell(k === 0 ? '#2b56a8' : k === 1 ? '#8e2436' : '#d8a640', (q) => { q.beginPath(); q.rect(x0 + 5, y + 3, 48, 50); }); lead((q) => { q.beginPath(); q.arc(x0 + 29, y + 28, 17, 0, TAU); }); cell(k === 2 ? '#8e2436' : '#edc765', (q) => { q.beginPath(); q.arc(x0 + 29, y + 28, 13, 0, TAU); }); } }
  // מדליונים
  for (let k = 0; k < 4; k++) {
    const y = H * (0.14 + k * 0.24), R = 150;
    lead((q) => circ(q, 256, y, R + 8)); cell('#d8a640', (q) => circ(q, 256, y, R)); lead((q) => circ(q, 256, y, R - 16)); cell('#28509c', (q) => circ(q, 256, y, R - 21));
    for (const w of [0, Math.PI]) lead((q) => star(q, 256, y, R - 22, (R - 22) / 2, 3, w - Math.PI / 2));
    for (const w of [0, Math.PI]) cell('#f0d58a', (q) => star(q, 256, y, R - 32, (R - 32) / 2, 3, w - Math.PI / 2));
    lead((q) => { q.beginPath(); for (let i = 0; i < 6; i++) q.lineTo(256 + Math.cos(i / 6 * TAU) * 66, y + Math.sin(i / 6 * TAU) * 66); q.closePath(); });
    cell('#9c2a3c', (q) => { q.beginPath(); for (let i = 0; i < 6; i++) q.lineTo(256 + Math.cos(i / 6 * TAU) * 60, y + Math.sin(i / 6 * TAU) * 60); q.closePath(); });
    for (let i = 0; i < 6; i++) cell('#f4e3ac', (q) => { q.beginPath(); q.ellipse(256 + Math.cos(i / 6 * TAU) * 28, y + Math.sin(i / 6 * TAU) * 28, 20, 9, i / 6 * TAU, 0, TAU); });
  }
  c.restore(); a.restore(); put(L.glass, c, a);
}
function rose() { // החלון העגול: ורדה של 12 עלים
  const c = canvas(), a = canvas(), m = 256;
  c.fillStyle = '#1a1510'; c.fillRect(0, 0, N, N); a.fillStyle = '#000'; a.fillRect(0, 0, N, N);
  const cell = (col, f) => { c.fillStyle = col; f(c); c.fill(); a.fillStyle = '#fff'; f(a); a.fill(); };
  const lead = (f) => { c.fillStyle = '#1a1510'; f(c); c.fill(); a.fillStyle = '#000'; f(a); a.fill(); };
  cell('#d8a640', (q) => circ(q, m, m, 250)); lead((q) => circ(q, m, m, 236)); cell('#24499a', (q) => circ(q, m, m, 231));
  for (let i = 0; i < 12; i++) { const w = i / 12 * TAU; lead((q) => { q.beginPath(); q.ellipse(m + Math.cos(w) * 150, m + Math.sin(w) * 150, 80, 34, w, 0, TAU); }); cell(i & 1 ? '#f2dc9a' : '#9c2a3c', (q) => { q.beginPath(); q.ellipse(m + Math.cos(w) * 150, m + Math.sin(w) * 150, 74, 28, w, 0, TAU); }); const v = w + TAU / 24; lead((q) => circ(q, m + Math.cos(v) * 206, m + Math.sin(v) * 206, 22)); cell('#efd488', (q) => circ(q, m + Math.cos(v) * 206, m + Math.sin(v) * 206, 17)); }
  lead((q) => circ(q, m, m, 88)); cell('#e6b850', (q) => circ(q, m, m, 82)); lead((q) => star(q, m, m, 80, 46, 6)); cell('#f7ebc4', (q) => star(q, m, m, 72, 41, 6)); lead((q) => circ(q, m, m, 30)); cell('#28509c', (q) => circ(q, m, m, 25));
  put(L.rose, c, a);
}
function rug() { // שטיח: בורדו עם מסגרת ועיטור ורדות
  const c = canvas(); c.fillStyle = '#6d1826'; c.fillRect(0, 0, N, N);
  c.strokeStyle = '#c79a4a'; c.lineWidth = 8; c.strokeRect(22, 22, N - 44, N - 44); c.strokeStyle = '#1d2c55'; c.lineWidth = 34; c.strokeRect(52, 52, N - 104, N - 104); c.strokeStyle = '#c79a4a'; c.lineWidth = 5; c.strokeRect(80, 80, N - 160, N - 160);
  for (let i = 0; i < 12; i++) { const t = 52 + i * (N - 104) / 11; c.fillStyle = '#d9b365'; for (const [x, y] of [[t, 52], [t, N - 52], [52, t], [N - 52, t]]) { star(c, x, y, 12, 5, 8); c.fill(); } }
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const x = 116 + i * 70, y = 116 + j * 70; c.fillStyle = (i + j) & 1 ? '#a8763a' : '#8d2c39'; star(c, x, y, 30, 17, 8); c.fill(); c.fillStyle = '#1d2c55'; circ(c, x, y, 11); c.fill(); c.fillStyle = '#e0c27e'; circ(c, x, y, 5); c.fill(); }
  put(L.rug, c);
}
function stone() {
  const a = noise(8, 1), b = noise(16, 2), d = noise(32, 3), e = noise(64, 4), g = noise(4, 5), k = noise(256, 6);
  const o = L.marble * N * N * 4, w = L.wood * N * N * 4;
  const gx = noise(64, 9), gy = noise(128, 10), gz = noise(8, 11);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4;
    const q = b(u, v) * 0.5 + d(u, v) * 0.25, f1 = a(u + q * 0.16, v + q * 0.1) * 0.55 + b(u, v) * 0.27 + d(u, v) * 0.18, f2 = b(u - q * 0.1, v + q * 0.16) * 0.6 + d(u, v) * 0.4;
    // ורידים אלכסוניים שבורים (לא קווי גובה סגורים): רכס של גל אלכסוני עם עיוות רעש, בעוצמה משתנה
    const wr = f1 * 1.5 + q * 0.5, rd = (k, p) => { const t = (((k % 1) + 1) % 1 - 0.5) * 2; return Math.pow(1 - Math.abs(t), p); };
    const v1 = rd(2 * u + v + wr, 26) * Math.max(0, g(u, v) * 1.7 - 0.35), v2 = rd(3 * u - 2 * v + f2 * 2.2 + 0.3, 34) * 0.45 * Math.max(0, a(v, u) * 1.8 - 0.5);
    DATA[o + i] = (0.5 + (f1 - 0.5) * 0.9 + (e(u, v) - 0.5) * 0.12) * 255; DATA[o + i + 1] = Math.min(1, v1 + v2) * 255; DATA[o + i + 2] = g(u, v) * 255; DATA[o + i + 3] = k(u, v) * 255;
    // עץ: סיבים לאורך v
    const warp = gz(u, v) * 0.03, s = gx(u + warp, v * 0.06) * 0.5 + gy(u + warp, v * 0.1) * 0.5, ring = Math.abs(((u + warp * 3) * 9 + gz(u, v * 0.5) * 1.6) % 1 - 0.5) * 2;
    DATA[w + i] = (0.35 + s * 0.42 + ring * 0.2) * 255; DATA[w + i + 1] = (s > 0.62 ? 1 - (s - 0.62) * 4 : 1) * 255; DATA[w + i + 2] = gz(u, v) * 255; DATA[w + i + 3] = 255;
  }
}
// הצללת הרצפה: כתמי מגע כהים מתחת לריהוט ולעמודים (rects: [x0, z0, x1, z1, כוח]), על מלבן האולם
export const FLOOR_RECT = { x0: -24, x1: 24, z0: 0, z1: 66 };
function floorAO(rects) {
  const h = new Float32Array(N * N).fill(1), F = FLOOR_RECT, sx = N / (F.x1 - F.x0), sz = N / (F.z1 - F.z0);
  for (const r of rects) { const a = Math.max(0, Math.floor((r[0] - F.x0) * sx)), b = Math.min(N - 1, Math.ceil((r[2] - F.x0) * sx)), c = Math.max(0, Math.floor((r[1] - F.z0) * sz)), d = Math.min(N - 1, Math.ceil((r[3] - F.z0) * sz)); for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) h[y * N + x] = Math.min(h[y * N + x], 1 - r[4]); }
  const s = blur(h, 1, 2), w = blur(h, 6, 2), o = L.floor * N * N * 4;
  for (let i = 0; i < N * N; i++) { const v = Math.max(0, Math.min(1, s[i] * (0.45 + 0.55 * w[i]))); DATA[o + i * 4] = DATA[o + i * 4 + 1] = DATA[o + i * 4 + 2] = v * 255; DATA[o + i * 4 + 3] = 255; }
}

export async function createTextures(rects) {
  if (!DATA) {
    DATA = new Uint8Array(N * N * 4 * COUNT);
    stone(); await wait();
    relief(L.vine, vine().get(), { str: 6, lo: 0.5, hi: 0.7 }); await wait();
    relief(L.panel, panel().get(), { str: 6 }); await wait();
    relief(L.rosette, rosette().get(), { str: 6 }); await wait();
    { const R = lattice(), h = R.get(); relief(L.lattice, h, { str: 5, mask: h.map((v) => (v > 0.12 ? 1 : v / 0.12)) }); } await wait();
    relief(L.parochet, parochet().get(), { str: 5, lo: 0.42, hi: 0.52 }); await wait();
    relief(L.border, border().get(), { str: 5 }); await wait();
    medal(); await wait(); cove(); glass(); await wait(); rose(); rug(); await wait();
  }
  floorAO(rects);
  if (!TEX) {
    TEX = new THREE.DataArrayTexture(DATA, N, N, COUNT);
    TEX.format = THREE.RGBAFormat; TEX.type = THREE.UnsignedByteType; TEX.colorSpace = THREE.NoColorSpace;
    TEX.wrapS = TEX.wrapT = THREE.RepeatWrapping; TEX.minFilter = THREE.LinearMipmapLinearFilter; TEX.magFilter = THREE.LinearFilter;
    TEX.generateMipmaps = true; TEX.anisotropy = 4; TEX.name = 'synagogue-ornaments';
  }
  TEX.needsUpdate = true;
  return TEX;
}
export function disposeTextures() { if (TEX) { TEX.dispose(); TEX = null; } }
