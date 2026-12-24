// מפת הנורמלים של הגלים (water.js): חישוב טהור, ~200 מ"ש — רץ ב-Worker מתחילת הטעינה (core/prebuild.js · 'water.normal').
export function normalPixels(n) {
  let seed = 9173;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const TAU = Math.PI * 2, NN = n * n, H = new Float32Array(NN), DX = new Float32Array(NN), DY = new Float32Array(NN);
  // מספרי גל שלמים → הפאזה היא אינדקס שלם בטבלה (בלי sin לכל פיקסל)
  const T0 = new Float32Array(n), T1 = new Float32Array(n);
  for (let i = 0; i < n; i++) { const s = Math.sin((TAU * i) / n), e = Math.exp((s - 1) * 1.1); T0[i] = e; T1[i] = e * Math.cos((TAU * i) / n) * 1.1; }
  for (let w = 0; w < 64; w++) {
    const f = 2 + Math.pow(rnd(), 1.7) * 34, ang = (rnd() + rnd() - 1) * 1.45;
    const kx = Math.round(Math.cos(ang) * f), ky = Math.round(Math.sin(ang) * f), ph = Math.floor(rnd() * n);
    if (!kx && !ky) continue;
    const a = 1 / Math.pow(Math.hypot(kx, ky), 1.25);
    for (let y = 0, j = 0; y < n; y++) for (let x = 0; x < n; x++, j++) {
      const q = (((kx * x + ky * y + ph) % n) + n) % n, d = T1[q] * a;
      H[j] += T0[q] * a; DX[j] += d * kx; DY[j] += d * ky;
    }
  }
  let lo = 1e9, hi = -1e9, ss = 0;
  for (let j = 0; j < NN; j++) { if (H[j] < lo) lo = H[j]; if (H[j] > hi) hi = H[j]; ss += DX[j] * DX[j] + DY[j] * DY[j]; }
  const ks = 0.16 / Math.sqrt(ss / NN);
  const lace = new Float32Array(NN);
  for (const [c, amp, wide] of [[7, 0.62, 0.42], [17, 0.38, 0.5]]) {
    const gx = new Float32Array(c * c), gy = new Float32Array(c * c);
    for (let i = 0; i < c * c; i++) { gx[i] = rnd(); gy[i] = rnd(); }
    for (let y = 0, j = 0; y < n; y++) for (let x = 0; x < n; x++, j++) {
      const u = (x / n) * c, v = (y / n) * c, iu = Math.floor(u), iv = Math.floor(v);
      let f1 = 9, f2 = 9;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const q = ((iv + b + c) % c) * c + ((iu + a + c) % c), ex = iu + a + gx[q] - u, ey = iv + b + gy[q] - v, d = ex * ex + ey * ey;
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      lace[j] += amp * Math.max(0, 1 - (Math.sqrt(f2) - Math.sqrt(f1)) / wide);
    }
  }
  const data = new Uint8Array(NN * 4), b8 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let j = 0, q = 0; j < NN; j++, q += 4) {
    data[q] = b8(0.5 - DX[j] * ks); data[q + 1] = b8(0.5 - DY[j] * ks);
    data[q + 2] = b8((H[j] - lo) / (hi - lo)); data[q + 3] = b8(lace[j]);
  }
  return data;
}
