// חישוב "מפת החדר" (roommap.js) — JS טהור, בלי three ובלי DOM: רץ ב-Worker של הפנים (core/interior_jobs.js · 'inside.map'),
// ובלי Worker — בחוט הראשי, בצעדים (yield). d: { W, H, levels, x0, z0, sx, sz, lamps, areas, suns, boxes } → Uint8Array ‏(2W × H·levels, ‏RGBA)
// הלולאות החמות — פונקציות רגילות לשורה אחת: מנוע ה-JS כמעט לא מאיץ לולאות שיושבות בתוך generator (פי 3 לערך בריצה הראשונה)
function lampRow(L, q, gx, i0, i1, g, c0, c1, c2) { for (let k = i0; k <= i1; k++, q += 3) { const f = gx[k] * g; if (f < 0.002) continue; L[q] += f * c0; L[q + 1] += f * c1; L[q + 2] += f * c2; } }
function blurRow(src, tmp, o, W, r, w) { let s = 0; for (let k = -r; k <= r; k++) s += src[o + (k < 0 ? 0 : k > W - 1 ? W - 1 : k)]; for (let k = 0; k < W; k++) { tmp[o + k] = s * w; s += src[o + (k + r + 1 < W ? k + r + 1 : W - 1)] - src[o + (k > r ? k - r : 0)]; } }
function sumRow(sum, tmp, o, W) { for (let k = 0; k < W; k++) sum[k] += tmp[o + k]; }
function blurCol(out, sum, tmp, o, p, m, W, w) { for (let k = 0; k < W; k++) { out[o + k] = sum[k] * w; sum[k] += tmp[p + k] - tmp[m + k]; } }
const u8 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v) * 255;
function packRow(T, q, a, b, W, L, M, D, su, n1, n2) {
  for (let k = 0; k < W; k++, q++, a += 4, b += 4) {
    T[a] = u8(L[q * 3] * 0.5); T[a + 1] = u8(L[q * 3 + 1] * 0.5); T[a + 2] = u8(L[q * 3 + 2] * 0.5);
    T[a + 3] = u8((1 - 0.62 * Math.min(1, n1[q] * 1.35)) * (1 - 0.38 * Math.min(1, n2[q] * 1.3)));
    T[b] = u8(M[q]); T[b + 1] = u8(D[q]); T[b + 2] = u8(su[q]); T[b + 3] = 255;
  }
}
export function* roomMapSteps(d) {
  const { W, H, levels, x0, z0, sx, sz, lamps, areas, suns, boxes } = d;
  const N = W * H * levels;
  const L = new Float32Array(N * 3), M = new Float32Array(N), D = new Float32Array(N), U = new Float32Array(N), F = new Float32Array(N);
  const cx = (x) => (x - x0) * sx - 0.5, cz = (z) => (z - z0) * sz - 0.5;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const gx = new Float64Array(W);
  let cnt = 0, work = 0;
  for (const l of lamps) {
    const lo = (l.lv || 0) * W * H, R = l.r * 2.3, r2 = 1 / (l.r * l.r), c = l.c || [1, 0.87, 0.7], i = (l.i == null ? 1 : l.i);
    const rw = R + (l.w || 0) / 2, rd = R + (l.d || 0) / 2; let ax = l.x - rw, bx = l.x + rw, az = l.z - rd, bz = l.z + rd;
    if (l.clip) { ax = Math.max(ax, l.clip[0]); az = Math.max(az, l.clip[1]); bx = Math.min(bx, l.clip[2]); bz = Math.min(bz, l.clip[3]); }
    const i0 = cl(Math.floor(cx(ax)), 0, W - 1), i1 = cl(Math.ceil(cx(bx)), 0, W - 1), j0 = cl(Math.floor(cz(az)), 0, H - 1), j1 = cl(Math.ceil(cz(bz)), 0, H - 1);
    const hw = (l.w || 0) / 2, hd = (l.d || 0) / 2;
    // הכתם פריק: exp(-(ex²+ez²)) = exp(-ex²)·exp(-ez²) — מחשבים שורה ועמודה אחת, ומכפילים (בלי exp לכל נקודה)
    for (let k = i0; k <= i1; k++) { const ex = Math.max(0, Math.abs((k + 0.5) / sx + x0 - l.x) - hw); gx[k] = Math.exp(-ex * ex * r2) * i; }
    const c0 = c[0], c1 = c[1], c2 = c[2];
    for (let j = j0; j <= j1; j++) {
      if ((work += i1 - i0) > 24000) { work = 0; yield; }
      const ez = Math.max(0, Math.abs((j + 0.5) / sz + z0 - l.z) - hd), g = Math.exp(-ez * ez * r2);
      lampRow(L, (lo + j * W + i0) * 3, gx, i0, i1, g, c0, c1, c2);
    }
    if (l.w && l.vis !== false) {
      const m = 0.16, a0 = cl(Math.floor(cx(l.x - hw - m * 3)), 0, W - 1), a1 = cl(Math.ceil(cx(l.x + hw + m * 3)), 0, W - 1), b0 = cl(Math.floor(cz(l.z - hd - m * 3)), 0, H - 1), b1 = cl(Math.ceil(cz(l.z + hd + m * 3)), 0, H - 1);
      for (let j = b0; j <= b1; j++) for (let k = a0; k <= a1; k++) {
        const ex = Math.max(0, Math.abs((k + 0.5) / sx + x0 - l.x) - hw), ez = Math.max(0, Math.abs((j + 0.5) / sz + z0 - l.z) - hd);
        const f = Math.exp(-(ex * ex + ez * ez) / (m * m * 2)); const q = lo + j * W + k; if (f > M[q]) M[q] = f;
      }
    }
  }
  cnt = 0;
  for (const a of areas) {
    if (++cnt % 4 === 0) yield;
    const lo = a.lv * W * H;
    const i0 = cl(Math.floor(cx(a.ax - a.f)), 0, W - 1), i1 = cl(Math.ceil(cx(a.bx + a.f)), 0, W - 1), j0 = cl(Math.floor(cz(a.az - a.f)), 0, H - 1), j1 = cl(Math.ceil(cz(a.bz + a.f)), 0, H - 1);
    for (let j = j0; j <= j1; j++) { if ((work += i1 - i0) > 9000) { work = 0; yield; } const z = (j + 0.5) / sz + z0, ez = Math.max(a.az - z, z - a.bz, 0) / a.f; for (let k = i0; k <= i1; k++) { const x = (k + 0.5) / sx + x0, ex = Math.max(a.ax - x, x - a.bx, 0) / a.f; const t = Math.max(0, 1 - Math.hypot(ex, ez)), f = t * t * (3 - 2 * t) * a.i, q = lo + j * W + k; if (f > D[q]) D[q] = f; } }
  }
  yield;
  for (const s of suns) {
    if (++cnt % 10 === 0) yield;
    const lo = s.lv * W * H, xs = s.poly.map((p) => p[0]), zs = s.poly.map((p) => p[1]);
    const i0 = cl(Math.floor(cx(Math.min(...xs))), 0, W - 1), i1 = cl(Math.ceil(cx(Math.max(...xs))), 0, W - 1), j0 = cl(Math.floor(cz(Math.min(...zs))), 0, H - 1), j1 = cl(Math.ceil(cz(Math.max(...zs))), 0, H - 1);
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
      const x = (k + 0.5) / sx + x0, z = (j + 0.5) / sz + z0; let ins = false;
      for (let a = 0, b = s.poly.length - 1; a < s.poly.length; b = a++) { const p = s.poly[a], q = s.poly[b]; if ((p[1] > z) !== (q[1] > z) && x < (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]) + p[0]) ins = !ins; }
      if (ins) U[lo + j * W + k] = Math.max(U[lo + j * W + k], s.i);
    }
  }
  yield;
  for (const b of boxes) {
    if (++cnt % 60 === 0) yield;
    const lo = b.lv * W * H, s = cl(0.35 + b.h * 0.6, 0.35, 1);
    const i0 = cl(Math.round(cx(b.ax)), 0, W - 1), i1 = cl(Math.round(cx(b.bx)), 0, W - 1), j0 = cl(Math.round(cz(b.az)), 0, H - 1), j1 = cl(Math.round(cz(b.bz)), 0, H - 1);
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) { const q = lo + j * W + k; if (s > F[q]) F[q] = s; }
  }
  yield;
  // טשטוש תיבה מופרד (סכום רץ): צל מגע צר (0.35 מ') וצל רחב (1.1 מ'); השמש — טשטוש קטן לשוליים רכים
  const tmp = new Float32Array(N), sum = new Float64Array(W);
  const blur = function* (src, r) {
    const out = new Float32Array(N), w = 1 / (2 * r + 1);
    for (let l = 0; l < levels; l++) {
      const lo = l * W * H;
      for (let j = 0; j < H; j++) { blurRow(src, tmp, lo + j * W, W, r, w); if (j % 96 === 95) yield; }
      // לאורך z: סכום רץ לכל העמודות יחד, שורה אחרי שורה (ידידותי למטמון — פי כמה מהיר ממעבר עמודה־עמודה)
      sum.fill(0); for (let j = -r; j <= r; j++) sumRow(sum, tmp, lo + cl(j, 0, H - 1) * W, W);
      for (let j = 0; j < H; j++) { blurCol(out, sum, tmp, lo + j * W, lo + (j + r + 1 < H ? j + r + 1 : H - 1) * W, lo + (j > r ? j - r : 0) * W, W, w); if (j % 96 === 95) yield; }
    }
    return out;
  };
  const rr = (m) => Math.max(1, Math.round(m * sx));
  let n1 = yield* blur(F, rr(0.2)); yield; n1 = yield* blur(n1, rr(0.16)); yield;
  let n2 = yield* blur(F, rr(0.7)); yield; n2 = yield* blur(n2, rr(0.6)); yield;
  const su = yield* blur(U, rr(0.12)); yield;
  const T = new Uint8Array(N * 2 * 4);
  for (let l = 0; l < levels; l++) for (let j = 0; j < H; j++) {
    if (j % 48 === 47) yield;
    const a = (l * H + j) * W * 2 * 4; packRow(T, (l * H + j) * W, a, a + W * 4, W, L, M, D, su, n1, n2);
  }
  yield;
  return T;
}
export function roomMapNow(d) { const it = roomMapSteps(d); let r; do r = it.next(); while (!r.done); return r.value; }
