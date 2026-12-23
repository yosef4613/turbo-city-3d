// פנים — "מפת החדר": מבט־על של כל המבנה בטקסטורה אחת, שממנה השיידר (material.js) לוקח את כל האור.
// 2×2 אריחים: ימין/שמאל — [אור המנורות RGB + צל מגע A] | [מנורות להשתקפות R, אור יום G, כתמי שמש B]; למעלה/למטה — שני מפלסים.
// הכול מחושב ב-JS (מערכים, בלי קנבס) ובמנות: compute() הוא generator — yield בין השלבים, כדי שהכניסה לא תתקע.
import * as THREE from 'three';

export function createRoomMap({ x0, x1, z0, z1, px = 0.145, levels = 1, y2 = 100 }) {
  const W = Math.max(8, Math.round((x1 - x0) / px)), H = Math.max(8, Math.round((z1 - z0) / px));
  const lamps = [], areas = [], suns = [], boxes = [];
  const sx = W / (x1 - x0), sz = H / (z1 - z0);
  return {
    size: [W * 2, H * levels],
    // מנורה: r — רדיוס הכתם, i — עוצמה, c — צבע [r,g,b] 0..1, w/d — הגוף הנראה (להשתקפות), clip — גבולות החדר (האור לא עובר קירות)
    lamp(o) { lamps.push(o); },
    // אזור מתחת לחלון גג: אור יום (i) עם שוליים רכים f
    day(ax, az, bx, bz, i = 1, f = 2, lv = 0) { areas.push({ ax, az, bx, bz, i, f, lv }); },
    // כתם שמש: מקבילית [[x,z]×4]
    sun(poly, i = 1, lv = 0) { suns.push({ poly, i, lv }); },
    // רהיט/קיר: צל מגע. h — גובה (נמוך = צל חלש)
    box(ax, az, bx, bz, h = 1, lv = 0) { boxes.push({ ax: Math.min(ax, bx), az: Math.min(az, bz), bx: Math.max(ax, bx), bz: Math.max(az, bz), h, lv }); },
    * compute() {
      const N = W * H * levels;
      const L = new Float32Array(N * 3), M = new Float32Array(N), D = new Float32Array(N), U = new Float32Array(N), F = new Float32Array(N);
      const cx = (x) => (x - x0) * sx - 0.5, cz = (z) => (z - z0) * sz - 0.5;
      const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
      let cnt = 0, work = 0;
      for (const l of lamps) {
        const lo = (l.lv || 0) * W * H, R = l.r * 2.3, r2 = 1 / (l.r * l.r), c = l.c || [1, 0.87, 0.7], i = (l.i == null ? 1 : l.i);
        const rw = R + (l.w || 0) / 2, rd = R + (l.d || 0) / 2; let ax = l.x - rw, bx = l.x + rw, az = l.z - rd, bz = l.z + rd;
        if (l.clip) { ax = Math.max(ax, l.clip[0]); az = Math.max(az, l.clip[1]); bx = Math.min(bx, l.clip[2]); bz = Math.min(bz, l.clip[3]); }
        const i0 = cl(Math.floor(cx(ax)), 0, W - 1), i1 = cl(Math.ceil(cx(bx)), 0, W - 1), j0 = cl(Math.floor(cz(az)), 0, H - 1), j1 = cl(Math.ceil(cz(bz)), 0, H - 1);
        const hw = (l.w || 0) / 2, hd = (l.d || 0) / 2;
        for (let j = j0; j <= j1; j++) {
          if ((work += i1 - i0) > 9000) { work = 0; yield; }
          const dz = (j + 0.5) / sz + z0 - l.z, ez = Math.max(0, Math.abs(dz) - hd);
          for (let k = i0; k <= i1; k++) {
            const dx = (k + 0.5) / sx + x0 - l.x, ex = Math.max(0, Math.abs(dx) - hw);
            const f = Math.exp(-(ex * ex + ez * ez) * r2) * i, q = lo + j * W + k;
            if (f < 0.002) continue;
            L[q * 3] += f * c[0]; L[q * 3 + 1] += f * c[1]; L[q * 3 + 2] += f * c[2];
          }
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
          for (let j = 0; j < H; j++) { const o = lo + j * W; let s = 0; for (let k = -r; k <= r; k++) s += src[o + cl(k, 0, W - 1)]; for (let k = 0; k < W; k++) { tmp[o + k] = s * w; s += src[o + (k + r + 1 < W ? k + r + 1 : W - 1)] - src[o + (k > r ? k - r : 0)]; } if (j % 48 === 47) yield; }
          // לאורך z: סכום רץ לכל העמודות יחד, שורה אחרי שורה (ידידותי למטמון — פי כמה מהיר ממעבר עמודה־עמודה)
          sum.fill(0); for (let j = -r; j <= r; j++) { const o = lo + cl(j, 0, H - 1) * W; for (let k = 0; k < W; k++) sum[k] += tmp[o + k]; }
          for (let j = 0; j < H; j++) { const o = lo + j * W, p = lo + (j + r + 1 < H ? j + r + 1 : H - 1) * W, m = lo + (j > r ? j - r : 0) * W; for (let k = 0; k < W; k++) { out[o + k] = sum[k] * w; sum[k] += tmp[p + k] - tmp[m + k]; } if (j % 48 === 47) yield; }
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
        for (let k = 0; k < W; k++) {
          const q = l * W * H + j * W + k, a = ((l * H + j) * W * 2 + k) * 4, b = a + W * 4;
          const sq = (v) => cl(v * 0.5, 0, 1) * 255;
          T[a] = sq(L[q * 3]); T[a + 1] = sq(L[q * 3 + 1]); T[a + 2] = sq(L[q * 3 + 2]);
          T[a + 3] = cl((1 - 0.62 * Math.min(1, n1[q] * 1.35)) * (1 - 0.38 * Math.min(1, n2[q] * 1.3)), 0, 1) * 255;
          T[b] = cl(M[q], 0, 1) * 255; T[b + 1] = cl(D[q], 0, 1) * 255; T[b + 2] = cl(su[q], 0, 1) * 255; T[b + 3] = 255;
        }
      }
      yield;
      const tex = new THREE.DataTexture(T, W * 2, H * levels, THREE.RGBAFormat);
      tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.NoColorSpace; tex.needsUpdate = true;
      return tex;
    },
    apply(U, tex) {
      U.uMap.value = tex; U.uMapT.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)); U.uMapS.value.set(0.5 / W, 0.5 / H, levels, y2);
    },
  };
}
