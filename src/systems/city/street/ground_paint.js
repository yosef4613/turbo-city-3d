// (r4-gfx-streets) מרקמי הקרקע: טקסטורת מערך אחת (sampler2DArray, ‏512²) שהשיידר של הקרקע דוגם פעם–פעמיים לפיקסל — במקום
// הרעש המחושב (vnoise/fbm2) שב-low היה כבוי, ולכן האספלט והמדרכות נראו שם צבע אחיד. ה-mipmaps גם מחליקים את התפרים
// (הדגימה המחושבת ריצדה). הכול מצויר בקוד, דטרמיניסטי, ומתחבר בקצוות (tile).
// RGB = מכפיל צבע סביב 0.5 (לינארי; השיידר מכפיל ב-2), עם "תאורה" אפויה בשפות האריחים. A — לפי השכבה.
export const SIZE = 512;
// שכבה: [שם, כמה מטרים בעולם לאריח]
export const L = { ASPHALT: 0, WEAR: 1, GRANITE: 2, PAVER: 3, STONE: 4, WAVE: 5, CONCRETE: 6, GRASS: 7, DIRT: 8, PLAZA: 9 };
export const METERS = [3.2, 19, 2.4, 1.6, 3.2, 3.2, 3, 4.2, 4, 4.8];

const N = SIZE, M = N - 1;
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h2 = (x, y, s) => { let h = Math.imul(x + 374761, 668265263) ^ Math.imul(y + 1274126, 374761393) ^ Math.imul(s + 11, 1103515245); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// רעש ערכים מחזורי: שריג של f תאים, לכל הטקסטורה → Float32Array(N*N) 0..1
function noise(f, seed) {
  const out = new Float32Array(N * N), G = new Float32Array(f * f);
  for (let i = 0; i < f * f; i++) G[i] = h2(i % f, (i / f) | 0, seed);
  const xi = new Int32Array(N), xj = new Int32Array(N), xt = new Float32Array(N);
  for (let x = 0; x < N; x++) { const u = (x / N) * f, i = Math.floor(u), t = u - i; xi[x] = i % f; xj[x] = (i + 1) % f; xt[x] = t * t * (3 - 2 * t); }
  for (let y = 0; y < N; y++) {
    const a = xi[y] * f, b = xj[y] * f, ty = xt[y];
    for (let x = 0; x < N; x++) {
      const i = xi[x], j = xj[x], t = xt[x];
      const p = G[a + i] + (G[a + j] - G[a + i]) * t, q = G[b + i] + (G[b + j] - G[b + i]) * t;
      out[y * N + x] = p + (q - p) * ty;
    }
  }
  return out;
}
function fbm(f, oct, seed) {
  const out = new Float32Array(N * N);
  let amp = 0.5, sum = 0;
  for (let o = 0; o < oct; o++) { const n = noise(f << o, seed + o * 17); for (let i = 0; i < out.length; i++) out[i] += n[i] * amp; sum += amp; amp *= 0.5; }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}
// כל השכבות חולקות את אותן מפות רעש (מחושבות פעם אחת; הזרע רק בוחר ביניהן) — הבנייה מהירה פי שניים
let memo = new Map();
const share = (kind, f, oct) => { const k = kind + f + '_' + oct; let v = memo.get(k); if (!v) memo.set(k, (v = kind === 'n' ? noise(f, 3) : fbm(f, oct, 9))); return v; };
const grainMap = () => share('n', 256, 1), stainMap = () => share('f', 5, 3);
// קו מתפתל (סדק / איטום זפת) — על מפה מחזורית, max
function crawl(map, x, y, ang, len, w, r, bend, val = 1) {
  for (let i = 0; i < len; i++) {
    x += Math.cos(ang); y += Math.sin(ang); ang += (r() - 0.5) * bend;
    const R = Math.ceil(w + 1);
    for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) {
      const d = Math.hypot(j, k), v = val * cl(w + 0.5 - d);
      if (v <= 0) continue;
      const p = ((Math.round(y) + j) & M) * N + ((Math.round(x) + k) & M);
      if (v > map[p]) map[p] = v;
    }
  }
  return [x, y, ang];
}
function put(D, i, r, g, b, a) { D[i] = cl(r) * 255; D[i + 1] = cl(g) * 255; D[i + 2] = cl(b) * 255; D[i + 3] = cl(a) * 255; }

// אריחים: cellOf(px, py) → [id, u, v, w, h] (u, v — הפיקסל בתוך האריח; w, h — גודלו). שפה מוארת למעלה/משמאל וכהה למטה/מימין.
function tiles(D, o, cellOf, opt) {
  const { joint = 1.2, bevel = 3, tone, grain, gAmp = 0.1, jointC = 0.24, bev = 0.12, stain = null, sAmp = 0.12 } = opt;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const [id, u, v, w, h] = cellOf(x, y);
    const p = y * N + x, i = o + p * 4;
    const e = Math.min(u, v, w - u, h - v);
    const T = tone(id, x, y);
    let k = 1 + (grain[p] - 0.5) * 2 * gAmp + (stain ? (stain[p] - 0.5) * 2 * sAmp : 0);
    if (e < bevel) { const lit = Math.min(u, v) <= Math.min(w - u, h - v) ? 1 : -1; k += lit * bev * (1 - e / bevel); }
    const j = 1 - ss(joint * 0.5, joint * 0.5 + 1, e);
    const f = (c) => c * k * (1 - j) + jointC * (0.9 + 0.3 * grain[p]) * j;
    put(D, i, f(T[0]), f(T[1]), f(T[2]), 0.55 + 0.4 * (1 - j) - (grain[p] - 0.5) * 0.3);
  }
}

const LAYERS = [
  // 0 אספלט: אגרגט (אבנים בהירות וכהות בגודל 1–2 פיקסלים), כתמי שחיקה וסדקים דקים. A = גובה (שקעים מתמלאים בגשם)
  (D, o) => {
    const f1 = grainMap(), f2 = share('n', 128, 1), m = stainMap(), cr = new Float32Array(N * N), r = rng(41);
    for (let k = 0; k < 5; k++) { let s = [r() * N, r() * N, r() * 6.28]; s = crawl(cr, ...s, 60 + r() * 90, 0.35, r, 0.9, 0.8); if (r() < 0.6) crawl(cr, s[0], s[1], s[2] + 1, 40, 0.2, r, 1.1, 0.6); }
    for (let p = 0; p < N * N; p++) {
      const x = p & M, y = p >> 9, s = h2(x, y, 7), s2 = h2(x >> 1, y >> 1, 19);
      let k = 0.5 * (0.80 + 0.40 * m[p]) * (1 + (f1[p] - 0.5) * 0.45 + (f2[p] - 0.5) * 0.25);
      if (s2 > 0.93) k *= 1.42 + 0.3 * s; else if (s2 < 0.08) k *= 0.66; // אבן בהירה / שקע
      k *= 1 - 0.55 * cr[p];
      const w = (m[p] - 0.5) * 0.05;
      put(D, o + p * 4, k * (1 + w), k, k * (1 - w), 0.5 + (f1[p] - 0.5) * 0.6 + (f2[p] - 0.5) * 0.5 - cr[p] * 0.5);
    }
  },
  // 1 בלאי (19 מ'): R — טלאים וגוונים (0.5 = רגיל), G — סדקים אטומים בזפת, B — כתמי שמן, A — שלוליות
  (D, o) => {
    const m = fbm(4, 4, 23), m2 = share('f', 9, 3), pd = fbm(5, 3, 57), r = rng(77);
    const P = new Float32Array(N * N).fill(0), G = new Float32Array(N * N), O = new Float32Array(N * N);
    // טלאי אספלט: מלבנים כהים/בהירים עם שפה חתוכה
    // (מעט ובגוון קרוב: שבעה כהים חזרו כל 19 מ' ונראו כמו ריבועים שחורים לאורך כל כביש)
    for (let k = 0; k < 4; k++) {
      const w = 34 + r() * 74, h = 24 + r() * 46, x0 = r() * N, y0 = r() * N, t = r() < 0.65 ? -0.06 - r() * 0.05 : 0.06, sw = r() < 0.5;
      const W = sw ? h : w, H = sw ? w : h;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const p = ((y0 + y) & M) * N + ((x0 + x) & M), e = Math.min(x, y, W - x, H - y);
        P[p] = t; if (e < 1.6) G[p] = Math.max(G[p], 0.4);
      }
    }
    for (let k = 0; k < 7; k++) { let s = [r() * N, r() * N, r() * 6.28]; for (let q = 0; q < 2; q++) { s = crawl(G, ...s, 80 + r() * 110, 0.5, r, 0.55, 0.95); s[2] += (r() - 0.5) * 2; } }
    for (let k = 0; k < 34; k++) {
      const x0 = r() * N, y0 = r() * N, R = 3 + r() * r() * 15, a = 0.35 + r() * 0.6;
      for (let y = -R * 1.5; y <= R * 1.5; y++) for (let x = -R * 1.5; x <= R * 1.5; x++) {
        const p = ((y0 + y) & M) * N + ((x0 + x) & M), d = Math.hypot(x, y) / R + (m2[p] - 0.5) * 1.1;
        const v = a * (1 - ss(0.45, 1, d)); if (v > O[p]) O[p] = v;
      }
    }
    for (let p = 0; p < N * N; p++) put(D, o + p * 4, 0.5 + (m[p] - 0.5) * 0.55 + (m2[p] - 0.5) * 0.16 + P[p], G[p], O[p], ss(0.28, 0.76, pd[p]));
  },
  // 2 גרניט (המרכז): לוחות 60×40 בהיסט, אפור בהיר/כהה ומעט חם
  (D, o) => {
    const gr = grainMap(), st = stainMap();
    tiles(D, o, (x, y) => { const h = N / 6, w = N / 4, r = Math.floor(y / h), xx = (x + (r % 2) * w * 0.5) % N, c = Math.floor(xx / w); return [r * 16 + c, xx - c * w, y - r * h, w, h]; },
      { joint: 2, bevel: 4, bev: 0.09, jointC: 0.27, grain: gr, gAmp: 0.13, stain: st, sAmp: 0.1, tone: (id) => { const a = h2(id, 1, 5), b = h2(id, 2, 5); const t = a < 0.22 ? 0.40 : 0.48 + 0.08 * b; return [t * 1.02, t, t * (0.95 + 0.06 * a)]; } });
  },
  // 3 אבן משתלבת (הפרברים): 20×10 ס"מ בדוגמת "אדרה" — זוגות אנכיים/אופקיים, אפור–חול–אדמדם
  (D, o) => {
    const gr = grainMap(), st = stainMap(), u = N / 16;
    tiles(D, o, (x, y) => {
      // אדרה 2×1: התא (i, j) → אופקי או אנכי לפי (i − j) mod 4
      const i = Math.floor(x / u), j = Math.floor(y / u), k = ((i - j) % 4 + 4) % 4, fx = x - i * u, fy = y - j * u;
      if (k === 0) return [((i & 15) << 5) | (j & 15), fx, fy, u * 2, u];
      if (k === 1) return [(((i - 1) & 15) << 5) | (j & 15), fx + u, fy, u * 2, u];
      if (k === 2) return [((i & 15) << 5) | ((j - 1) & 15) | 1024, fx, fy + u, u, u * 2];
      return [((i & 15) << 5) | (j & 15) | 1024, fx, fy, u, u * 2];
    }, { joint: 1.8, bevel: 5, bev: 0.15, jointC: 0.26, grain: gr, gAmp: 0.14, stain: st, sAmp: 0.12, tone: (id) => { const a = h2(id, 3, 7), b = h2(id, 4, 7); const t = 0.44 + 0.14 * b; return a < 0.26 ? [t * 1.18, t * 0.88, t * 0.76] : a < 0.55 ? [t * 1.05, t, t * 0.9] : [t, t, t * 0.99]; } });
  },
  // 4 אבן ירושלמית (העיר העתיקה): נדבכים ברוחב משתנה, סיתות, אזוב במישקים
  (D, o) => {
    const gr = share('f', 48, 2), st = stainMap(), rows = [], r = rng(9);
    const hs = [84, 62, 96, 70, 88, 112];
    let y0 = 0;
    for (const h of hs) { const c = [0]; let x = 0; while (x < N - 150) { x += 74 + r() * 84; c.push(Math.round(x)); } c.push(N); rows.push([y0, h, c, Math.floor(r() * N)]); y0 += h; }
    tiles(D, o, (x, y) => { let k = 0; while (k < rows.length - 1 && y >= rows[k + 1][0]) k++; const [ry, h, c, off] = rows[k], xx = (x + off) & M; let i = 0; while (i < c.length - 2 && xx >= c[i + 1]) i++; return [k * 32 + i, xx - c[i], y - ry, c[i + 1] - c[i], h]; },
      { joint: 5, bevel: 10, bev: 0.13, jointC: 0.25, grain: gr, gAmp: 0.22, stain: st, sAmp: 0.13, tone: (id) => { const a = h2(id, 5, 3), b = h2(id, 6, 3); const t = 0.44 + 0.14 * a; return [t * 1.03, t * (0.97 + 0.03 * b), t * (0.84 + 0.14 * b)]; } });
  },
  // 5 הטיילת: אבן ים בהירה עם גלים של חלוקי אבן כחולים-אפורים
  (D, o) => {
    const gr = grainMap(), st = stainMap(), u = N / 32;
    tiles(D, o, (x, y) => { const j = Math.floor(y / u), xx = (x + (j % 2) * u * 0.5) % N, i = Math.floor(xx / u); return [j * 64 + i, xx - i * u, y - j * u, u, u]; },
      { joint: 1.4, bevel: 3, bev: 0.10, jointC: 0.33, grain: gr, gAmp: 0.10, stain: st, sAmp: 0.08, tone: (id) => {
        const i = id % 64, j = (id / 64) | 0, w = Math.sin((i / 32) * Math.PI * 2) * 3.2, b = h2(id, 7, 1);
        const d = Math.abs((((j - w) % 16) + 16) % 16 - 8);
        return d < 2.4 ? [0.27 + 0.06 * b, 0.36 + 0.06 * b, 0.45 + 0.07 * b] : [0.55 + 0.07 * b, 0.54 + 0.07 * b, 0.50 + 0.07 * b];
      } });
  },
  // 6 בטון: יציקה עם מישקים כל 1.5 מ', נקבוביות וכתמי מים
  (D, o) => {
    const gr = grainMap(), st = stainMap(), g2 = share('f', 48, 2);
    for (let p = 0; p < N * N; p++) {
      const x = p & M, y = p >> 9, e = Math.min(x % 256, 256 - (x % 256), y % 256, 256 - (y % 256));
      let k = 0.5 * (0.80 + 0.40 * st[p]) * (0.93 + 0.14 * gr[p]) * (0.94 + 0.12 * g2[p]);
      if (h2(x, y, 3) > 0.988) k *= 0.72;
      if (e < 1.5) k *= 0.62; else if (e < 4) k *= 1.07;
      put(D, o + p * 4, k * 1.01, k, k * 0.98, 0.5 + (gr[p] - 0.5) * 0.4);
    }
  },
  // 7 דשא גזום: גבעולים, כתמים בהירים ויבשים
  (D, o) => {
    const b1 = grainMap(), b2 = share('n', 128, 1), m = share('f', 9, 3), dry = stainMap();
    for (let p = 0; p < N * N; p++) {
      const k = 0.5 * (0.62 + 0.42 * b1[p] + 0.24 * b2[p]) * (0.86 + 0.28 * m[p]), d = ss(0.56, 0.78, dry[p]);
      put(D, o + p * 4, k * (1 + 0.42 * d), k * (1 + 0.08 * d), k * (1 - 0.1 * d), b1[p]);
    }
  },
  // 8 אדמה: רגבים וחצץ
  (D, o) => {
    const b1 = grainMap(), m = share('f', 9, 3);
    for (let p = 0; p < N * N; p++) { const s = h2((p & M) >> 1, p >> 10, 5); let k = 0.5 * (0.66 + 0.6 * m[p]) * (0.88 + 0.24 * b1[p]); if (s > 0.95) k *= 1.35; put(D, o + p * 4, k * 1.02, k, k * 0.96, m[p]); }
  },
  // 9 רחבה: לוחות אבן 1.2 מ' במסגרות כהות, ובמרכז כל 4.8 מ' — מעוין
  (D, o) => {
    const gr = share('f', 48, 2), st = stainMap(), u = N / 8;
    tiles(D, o, (x, y) => {
      const i = Math.floor(x / u), j = Math.floor(y / u);
      return [j * 8 + i, x - i * u, y - j * u, u, u];
    }, { joint: 2, bevel: 4, bev: 0.08, jointC: 0.30, grain: gr, gAmp: 0.12, stain: st, sAmp: 0.10, tone: (id, x, y) => {
      const b = h2(id, 8, 2), fr = Math.min(x, y, N - x, N - y), d = Math.abs(x - N / 2) + Math.abs(y - N / 2);
      if (fr < 20) return [0.29, 0.285, 0.28];                       // מסגרת בזלת
      if (d > 92 && d < 112) return [0.33, 0.30, 0.27];              // קו המעוין
      if (d <= 92) return [0.60 + 0.03 * b, 0.50 + 0.03 * b, 0.38];  // מילוי חם
      return [0.52 + 0.08 * b, 0.505 + 0.08 * b, 0.46 + 0.08 * b];
    } });
  },
];

export const LAYER_COUNT = LAYERS.length;
export function paintGround() {
  const D = new Uint8Array(N * N * 4 * LAYERS.length);
  LAYERS.forEach((f, i) => f(D, i * N * N * 4));
  memo = new Map();
  return D;
}
