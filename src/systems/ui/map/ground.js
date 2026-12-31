// הקרקע והמים של המפה הצבעונית (r8-map) — פיקסל אחר פיקסל, מאותם נתונים שמהם השיידר של הקרקע (world/ground_material.js)
// צובע את העולם: הגובה והמרחק מהחוף (shared/terrain.js), הרובעים והשטחים של world.json, וחלוקת השדות (fieldAt).
// בלי three ובלי DOM (חוץ מקנבס עזר למילוי מצולעים) — רץ ב-Worker (worker.js).
import { palmDist, PALM } from '../../../shared/palm.js';
import { heightAt, coastSigned, riverInfo } from '../../../shared/terrain.js';
import { shoreDist } from './outskirts.js';

const CG = 8, HG = 16; // רשת החוף, הנהר והמסכות: 8 מ' · רשת הגובה: 16 מ'

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
// הצבעים: GROUND_COLORS של העולם, כפי שהם נראים בשמש של הצהריים (נמדדו מצילום של המשחק מלמעלה)
const C = Object.fromEntries(Object.entries({
  grass: '#a2c95c', grassDeep: '#7fae49', grassCool: '#8fbd57', dry: '#e3cd85', dryDeep: '#cfb56c', olive: '#a9ad5c', maquis: '#6d8c48',
  lawn: '#8cc452', lawn2: '#a6d468', soil: '#c39a70', rock: '#d9cdb2', rockDark: '#a5987f', sand: '#f3e0ae', sandWet: '#d8bd85',
  wheat: '#ecca62', wheat2: '#e2ba50', crop: '#84b34a', crop2: '#a0c65c', plough: '#b07c50', plough2: '#96653f', stubble: '#ead394', stubble2: '#dcc27c', orchard: '#92b654', path: '#e4cf9f',
  wood: '#6b9a45', far: '#d3cf82', pave: '#e6dcc4', pave2: '#d9cdb1',
  foam: '#ffffff', w0: '#8fe3d6', w1: '#4ccbcb', w2: '#22a5c4', w3: '#1f78b8', w4: '#1c56a0', w5: '#174586', river: '#3fa79c', river2: '#2c8a8c', out: '#174586',
}).map(([k, v]) => [k, hex(v)]));

// יובש, שדות, ריצוף — לפי הרובע (כמו STYLE ב-world/masks.js)
const STYLE = {
  downtown: [0.2, 0, 1], oldtown: [0.45, 0, 0.95], marina: [0.3, 0, 0.9], port_airport: [0.66, 0, 0.12], sports: [0.16, 0, 0.05],
  hills: [0.8, 0, 0], suburbs: [0.06, 0, 0], island: [0.55, 0, 0], rural: [0.5, 1, 0],
};

// ---- רעש מחזורי (256²) עם רמות מוקטנות ----
function noiseTile(seed, cells, oct) {
  const N = 256, f = new Float32Array(N * N);
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let amp = 1;
  for (let o = 0; o < oct && cells <= N; o++, cells *= 2, amp *= 0.55) {
    const g = new Float32Array(cells * cells), st = N / cells;
    for (let i = 0; i < g.length; i++) g[i] = (rnd() - 0.5) * amp;
    for (let j = 0; j < N; j++) {
      const y = j / st, y0 = y | 0, fy = y - y0, sy = fy * fy * (3 - 2 * fy), r0 = y0 * cells, r1 = ((y0 + 1) % cells) * cells;
      for (let i = 0; i < N; i++) {
        const x = i / st, x0 = x | 0, fx = x - x0, sx = fx * fx * (3 - 2 * fx), x1 = (x0 + 1) % cells;
        const u = g[r0 + x0] + (g[r0 + x1] - g[r0 + x0]) * sx, v = g[r1 + x0] + (g[r1 + x1] - g[r1 + x0]) * sx;
        f[j * N + i] += u + (v - u) * sy;
      }
    }
  }
  let v = 0;
  for (let i = 0; i < f.length; i++) v += f[i] * f[i];
  const k = 0.2 / Math.sqrt(v / f.length);
  for (let i = 0; i < f.length; i++) f[i] = Math.max(0, Math.min(1, 0.5 + f[i] * k));
  const mips = [f];
  for (let n = 128; n >= 8; n /= 2) {
    const p = mips[mips.length - 1], q = new Float32Array(n * n), m = n * 2;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) q[j * n + i] = (p[2 * j * m + 2 * i] + p[2 * j * m + 2 * i + 1] + p[(2 * j + 1) * m + 2 * i] + p[(2 * j + 1) * m + 2 * i + 1]) / 4;
    mips.push(q);
  }
  return mips;
}

const smooth = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
const F_SIN = Math.sin(0.31), F_COS = Math.cos(0.31), F_SX = 150, F_SZ = 95; // כמו world/ground_material.js · fieldAt
const fr = Math.fround, fract32 = (v) => fr(v - Math.floor(v));
function hash32(px, py) {
  const m = (v) => fr(v - 509 * Math.floor(v / 509)), x = m(px), y = m(py), K = fr(0.1031), A = fr(33.33);
  let q0 = fract32(fr(x * K)), q1 = fract32(fr(y * K)), q2 = q0;
  const d = fr(fr(fr(q0 * fr(q1 + A)) + fr(q1 * fr(q2 + A))) + fr(q2 * fr(q0 + A)));
  q0 = fr(q0 + d); q1 = fr(q1 + d); q2 = fr(q2 + d);
  return fract32(fr(fr(q0 + q1) * q2));
}

/** ההכנה (פעם אחת): מחולל — yield בין שורות, כדי שה-Worker ימשיך לענות. מחזיר { fill, water } */
export function* createGround(world, makeCanvas, region, area, trees) {
  // השטח שהמפה מכסה: [x0, z0, x1, z1] — מגבולות העולם (mapdata.js · bounds) ועוד שוליים
  const [OX, OZ, EX, EZ] = region, NX = (EX - OX) / CG + 1, NZ = (EZ - OZ) / CG + 1, NHX = (EX - OX) / HG + 1, NHZ = (EZ - OZ) / HG + 1;
  const hasPalm = !!(world.water && world.water.palm);
  const coast = new Float32Array(NX * NZ), river = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) {
    for (let i = 0; i < NX; i++) {
      const x = OX + i * CG, z = OZ + j * CG, k = j * NX + i;
      let c = shoreDist(x, z, coastSigned(x, z));
      if (hasPalm && x > -300 && x < 960 && z > 640 && z < 1900) { let p = palmDist(x, z); if (p <= -59) p = Math.min(-59, PALM.R + PALM.RW - Math.hypot(x - PALM.C[0], z - PALM.C[1])); if (p > 0) c = p; else if (c <= 0) c = Math.max(c, p); } // המרחק מאי הדקל — רציף, גם מהמים וגם מהיבשה
      coast[k] = Math.max(-420, Math.min(200, c));
      river[k] = Math.max(-60, Math.min(80, riverInfo(x, z).edge));
    }
    if ((j & 15) === 15) yield;
  }
  // גובה → הצללה (האור מצפון־מערב) ושיפוע
  const H = new Float32Array(NHX * NHZ), shade = new Float32Array(NHX * NHZ), slope = new Float32Array(NHX * NHZ);
  for (let j = 0; j < NHZ; j++) { for (let i = 0; i < NHX; i++) H[j * NHX + i] = heightAt(OX + i * HG, OZ + j * HG); if ((j & 7) === 7) yield; }
  for (let j = 0; j < NHZ; j++) for (let i = 0; i < NHX; i++) {
    const a = j * NHX, x0 = Math.max(0, i - 1), x1 = Math.min(NHX - 1, i + 1), z0 = Math.max(0, j - 1), z1 = Math.min(NHZ - 1, j + 1);
    const gx = (H[a + x1] - H[a + x0]) / ((x1 - x0) * HG), gz = (H[z1 * NHX + i] - H[z0 * NHX + i]) / ((z1 - z0) * HG);
    shade[a + i] = (gx * 0.75 + gz * 0.66) / Math.sqrt(1 + gx * gx + gz * gz);
    slope[a + i] = Math.hypot(gx, gz);
  }
  yield;
  // המסכות: מצולעים בקנבס קטן (8 מ' לפיקסל), עם טשטוש לגבולות רכים
  const mask = (draw) => {
    const cv = makeCanvas(NX, NZ), g = cv.getContext('2d', { willReadFrequently: true });
    g.setTransform(1 / CG, 0, 0, 1 / CG, -OX / CG + 0.5, -OZ / CG + 0.5);
    draw(g);
    return g.getImageData(0, 0, NX, NZ).data;
  };
  const poly = (g, p) => { g.beginPath(); for (const r of Array.isArray(p[0][0]) ? p : [p]) { r.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); } g.fill(); };
  const blur = (d, c, r) => {
    const a = new Float32Array(NX * NZ), b = new Float32Array(NX * NZ);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + c] / 255;
    for (let p = 0; p < 4; p++) { // שורות ואז עמודות (עם היפוך), פעמיים
      const w = p & 1 ? NZ : NX, h = p & 1 ? NX : NZ;
      for (let j = 0; j < h; j++) {
        let s = 0;
        for (let i = -r; i <= r; i++) s += a[j * w + Math.max(0, Math.min(w - 1, i))];
        for (let i = 0; i < w; i++) { b[i * h + j] = s / (2 * r + 1); s += a[j * w + Math.min(w - 1, i + r + 1)] - a[j * w + Math.max(0, i - r)]; }
      }
      a.set(b);
    }
    return Uint8Array.from(a, (v) => Math.round(v * 255)); // בית לכל תא — חיסכון בזיכרון של ה-Worker
  };
  const d1 = mask((g) => {
    g.fillStyle = 'rgb(128,255,0)'; g.fillRect(OX, OZ, EX - OX, EZ - OZ);
    for (const d of (world.districts || []).slice().reverse()) {
      if (!Array.isArray(d.poly) || d.poly.length < 3) continue;
      const s = STYLE[d.style] || STYLE.rural;
      g.fillStyle = `rgb(${s[0] * 255 | 0},${s[1] * 255 | 0},${s[2] * 255 | 0})`; poly(g, d.poly);
    }
  });
  const dry = blur(d1, 0, 4), field = blur(d1, 1, 2), pave = blur(d1, 2, 1);
  yield;
  const d2 = mask((g) => {
    g.fillStyle = '#000'; g.fillRect(OX, OZ, EX - OX, EZ - OZ);
    g.globalCompositeOperation = 'lighter';
    if (hasPalm) { g.fillStyle = '#c00'; for (const p of world.water.palm) poly(g, p); }
    for (const a of world.areas || []) {
      if (!Array.isArray(a.poly) || a.poly.length < 3) continue;
      if (a.kind === 'park' || a.kind === 'infield' || a.kind === 'airfield') { g.fillStyle = '#f00'; poly(g, a.poly); }
      if (a.kind === 'airfield') { g.fillStyle = '#0f0'; poly(g, a.poly); }
      if (a.kind === 'sand') { g.fillStyle = '#00f'; poly(g, a.poly); }
    }
  });
  const lawn = blur(d2, 0, 1), air = blur(d2, 1, 1), sand = blur(d2, 2, 1);
  yield;
  // צפיפות העצים: ביער אין שדות, והקרקע ירוקה וכהה יותר (כל יער שנוסף לעולם — לבד)
  const wood = blur(mask((g) => {
    g.fillStyle = '#000'; g.fillRect(OX, OZ, EX - OX, EZ - OZ); g.fillStyle = 'rgba(255,0,0,.5)';
    for (const t of trees) g.fillRect(t[0] - 7, t[1] - 7, 14, 14);
  }), 0, 3);
  yield;
  const N1 = noiseTile(907, 4, 6), N2 = noiseTile(331, 6, 5);
  yield;

  const mix = (o, c, t) => { o[0] += (c[0] - o[0]) * t; o[1] += (c[1] - o[1]) * t; o[2] += (c[2] - o[2]) * t; };
  const o = [0, 0, 0], q = [0, 0, 0], set = (a, c) => { a[0] = c[0]; a[1] = c[1]; a[2] = c[2]; };
  const lvl = (mpp, tex, mips) => Math.max(0, Math.min(mips.length - 1, Math.ceil(Math.log2(mpp / tex))));

  /** ממלא data (RGBA, W×W) בקרקע: הפינה (x0, z0) במטרים, mpp — מטרים לפיקסל */
  function fill(data, W, x0, z0, mpp) {
    const la = lvl(mpp, 420 / 256, N1), lb = lvl(mpp, 61 / 256, N2), A = N1[la], B = N2[lb], na = 256 >> la, nb = 256 >> lb, ka = na / 420, kb = nb / 61, kc = na / 1700;
    let ccx = 1e9, ccz = 0, hs = 0, tone = 0;
    for (let j = 0; j < W; j++) {
      const z = z0 + (j + 0.5) * mpp, gz = Math.max(0, Math.min(NZ - 1.001, (z - OZ) / CG)), jz = gz | 0, fz = gz - jz, hz = Math.max(0, Math.min(NHZ - 1.001, (z - OZ) / HG)), hj = hz | 0, hfz = hz - hj;
      for (let i = 0; i < W; i++) {
        const x = x0 + (i + 0.5) * mpp, gx = Math.max(0, Math.min(NX - 1.001, (x - OX) / CG)), ix = gx | 0, fx = gx - ix;
        const k = jz * NX + ix, w00 = (1 - fx) * (1 - fz), w10 = fx * (1 - fz), w01 = (1 - fx) * fz, w11 = fx * fz;
        const cd = coast[k] * w00 + coast[k + 1] * w10 + coast[k + NX] * w01 + coast[k + NX + 1] * w11;
        const rv = river[k] * w00 + river[k + 1] * w10 + river[k + NX] * w01 + river[k + NX + 1] * w11;
        // רעשים: S — כתמים של עשרות מטרים, T — גושים, U — אזור
        let u = (x * 0.96 + z * 0.28) * ka, v = (z * 0.96 - x * 0.28) * ka, ui = Math.floor(u), vi = Math.floor(v), uf = u - ui, vf = v - vi;
        const u0 = ui & (na - 1), u1 = (ui + 1) & (na - 1), v0 = (vi & (na - 1)) * na, v1 = ((vi + 1) & (na - 1)) * na;
        const S = (A[v0 + u0] * (1 - uf) + A[v0 + u1] * uf) * (1 - vf) + (A[v1 + u0] * (1 - uf) + A[v1 + u1] * uf) * vf;
        const T = B[(Math.floor((z * 0.87 + x * 0.5) * kb) & (nb - 1)) * nb + (Math.floor((x * 0.87 - z * 0.5) * kb) & (nb - 1))];
        const p = (j * W + i) * 4;
        const wr = rv < 0 && cd > -6; // נהר
        if (cd < 0 || wr) {
          let dp;
          if (wr) { dp = -rv; set(o, C.river); mix(o, C.river2, smooth(6, 34, dp + (S - 0.5) * 24)); if (cd < 40) mix(o, C.w1, 0.5 * (1 - smooth(-6, 40, cd))); }
          else {
            // כל 120 מ' העומק — עוד מדרגת כחול; הגבולות מתערבבים ברעש, כמו קרקעית אמיתית
            dp = -cd; const e = dp + (S - 0.5) * 46 * smooth(4, 40, dp);
            set(o, C.w0); mix(o, C.w1, smooth(3, 16, e)); mix(o, C.w2, smooth(16, 46, e)); mix(o, C.w3, smooth(46, 105, e)); mix(o, C.w4, smooth(105, 190, e)); mix(o, C.w5, smooth(210, 400, e));
          }
          const f = 1 + (T - 0.5) * 0.1 + (S - 0.5) * 0.08;
          o[0] *= f; o[1] *= f; o[2] *= f;
          // קצף: פס לבן בקו המים, ושני קווי גל מקוטעים אחריו
          const wob = dp + (S - 0.5) * 5 + (T - 0.5) * 2.5, w = Math.max(1.5, mpp * 1.1);
          if (dp < 26) {
            const l0 = 1 - smooth(0.4, w + 1.4, wob), l1 = (1 - smooth(0, w, Math.abs(wob - 8.5))) * smooth(0.42, 0.6, S * 0.6 + T * 0.4), l2 = wr ? 0 : (1 - smooth(0, w, Math.abs(wob - 17))) * smooth(0.5, 0.68, S * 0.5 + (1 - T) * 0.5);
            mix(o, C.foam, wr ? l0 * 0.45 : Math.max(l0 * 0.9, l1 * 0.62, l2 * 0.42));
          }
        } else {
          const hx = Math.max(0, Math.min(NHX - 1.001, (x - OX) / HG)), hi = hx | 0, hfx = hx - hi, h = hj * NHX + hi;
          const bil = (m) => (m[h] * (1 - hfx) + m[h + 1] * hfx) * (1 - hfz) + (m[h + NHX] * (1 - hfx) + m[h + NHX + 1] * hfx) * hfz;
          const m = (a) => (a[k] * w00 + a[k + 1] * w10 + a[k + NX] * w01 + a[k + NX + 1] * w11) / 255;
          const sl = bil(slope), R = A[(Math.floor(z * kc) & (na - 1)) * na + (Math.floor(x * kc) & (na - 1))];
          const wd = m(wood), D = m(dry) * (1 - 0.6 * smooth(0.12, 0.4, wd)) + (R - 0.5) * 0.3 + (S - 0.5) * 0.45;
          // דשא, עשב יבש, שיחים
          set(o, C.grassDeep); mix(o, C.grass, smooth(0.25, 0.7, T * 0.5 + S * 0.5)); mix(o, C.grassCool, 0.5 * smooth(0.5, 0.7, R));
          if (D > 0.24) { set(q, C.dryDeep); mix(q, C.dry, smooth(0.2, 0.7, T * 0.6 + R * 0.4)); mix(q, C.olive, 0.7 * smooth(0.5, 0.68, S * 0.5 + T * 0.5)); mix(o, q, smooth(0.24, 0.62, D)); }
          if (wd > 0.06) mix(o, C.wood, 0.62 * smooth(0.06, 0.34, wd + (T - 0.5) * 0.12));
          if (D > 0.45) mix(o, C.maquis, 0.55 * smooth(0.58, 0.66, T * 0.6 + S * 0.4) * (1 - m(field)));
          // השדות: אותן חלקות כמו בעולם
          const fw = m(field) * (1 - smooth(0.12, 0.24, sl)) * (1 - smooth(0.1, 0.24, wd));
          if (fw > 0.02) {
            const px = F_COS * x - F_SIN * z, pz = F_SIN * x + F_COS * z, cx = Math.floor(px / F_SX), cz = Math.floor(pz / F_SZ);
            if (cx !== ccx || cz !== ccz) { ccx = cx; ccz = cz; hs = hash32(cx + 7, cz + 7); tone = hash32(cx + 1.3, cz + 1.3); }
            const ax = px - cx * F_SX, az = pz - cz * F_SZ, edge = Math.min(ax, F_SX - ax, az, F_SZ - az), rc = hs > 0.5 ? ax : az;
            let a, b, P;
            if (hs < 0.28) { a = C.wheat; b = C.wheat2; P = 6; } else if (hs < 0.52) { a = tone > 0.5 ? C.crop2 : C.crop; b = C.soil; P = 5; } else if (hs < 0.72) { a = C.plough; b = C.plough2; P = 5; } else if (hs < 0.9) { a = C.stubble; b = C.stubble2; P = 9; } else { a = C.orchard; b = C.soil; P = 8; }
            set(q, a); mix(q, b, 0.12 + 0.2 * tone);
            const vis = 1 - smooth(P * 0.28, P * 0.6, mpp); // השורות — רק כשהן גדולות מפיקסל
            if (vis > 0) mix(q, b, vis * 0.6 * smooth(0.42, 0.62, Math.abs((rc / P + (T - 0.5) * 0.12) % 1 - 0.5) * 2) * smooth(3, 5, edge));
            const f = 0.93 + 0.1 * S + 0.06 * T; q[0] *= f; q[1] *= f; q[2] *= f;
            mix(q, C.path, 1 - smooth(1.6, 2.4 + mpp, edge));
            if (mpp > 1.5) mix(q, C.far, 0.3); // מרחוק — החלקות רגועות יותר, שהשמות והכבישים יבלטו
            mix(o, q, fw);
          }
          const lw = m(lawn);
          if (lw > 0.02) {
            const aw = m(air), st = Math.abs(((aw > 0.4 ? z / 22 : (x * 0.8 + z * 0.6) / 14) % 1) - 0.5) * 4 - 1;
            set(q, C.lawn); mix(q, C.lawn2, smooth(0.3, 0.7, T * 0.4 + S * 0.6 + Math.max(-1, Math.min(1, st * 5)) * (aw > 0.4 ? 0.2 : 0.06)));
            mix(o, q, lw);
          }
          const pv = m(pave);
          if (pv > 0.02) { set(q, C.pave2); mix(q, C.pave, smooth(0.3, 0.6, T * 0.5 + S * 0.5)); mix(o, q, smooth(0.3, 0.7, pv + (T - 0.5) * 0.2) * (1 - lw)); }
          if (sl > 0.2) { set(q, C.rockDark); mix(q, C.rock, smooth(0.3, 0.6, T)); mix(o, q, smooth(0.3, 0.55, sl + (T - 0.5) * 0.4) * 0.8); }
          // חוף: חול יבש, ורטוב בקו המים
          const sd = Math.max(smooth(0.3, 0.7, m(sand)), 1 - smooth(5, 13, cd + (S - 0.5) * 8));
          if (sd > 0) { set(q, C.sandWet); mix(q, C.sand, smooth(1, 5, cd + (T - 0.5) * 2)); const f = 0.96 + 0.08 * T; q[0] *= f; q[1] *= f; q[2] *= f; mix(o, q, sd); }
          if (rv < 12) mix(o, C.maquis, 0.45 * (1 - smooth(1, 10, rv + (T - 0.5) * 6)) * (1 - sd));
          // הצללה של הגבעות, וטקסטורה עדינה
          const f = Math.max(0.55, Math.min(1.24, 1 + bil(shade) * 1.15)) * (0.94 + 0.12 * T);
          o[0] *= f; o[1] *= f * 0.995; o[2] *= f * (f < 1 ? 1.03 : 0.97);
        }
        // מחוץ למפה: דועך לצבע המסגרת
        const e = Math.max(area[0] - x, area[1] - z, x - area[2], z - area[3]);
        if (e > 20) mix(o, C.out, smooth(20, 430, e));
        data[p] = o[0]; data[p + 1] = o[1]; data[p + 2] = o[2]; data[p + 3] = 255;
      }
    }
  }
  /** מים בנקודה (לסירות ולעגורנים) */
  const water = (x, z) => { const i = Math.round((x - OX) / CG), j = Math.round((z - OZ) / CG); return i >= 0 && j >= 0 && i < NX && j < NZ && (coast[j * NX + i] < 0 || river[j * NX + i] < 0); };
  return { fill, water };
}
