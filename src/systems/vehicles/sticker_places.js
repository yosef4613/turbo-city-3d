// איפה יש מקום למדבקות (r9-mygarage): נמדד על רשת הגוף עצמה, ולכן מתאים גם לדגמים חדשים. רץ ב-Worker יחד עם בניית הדגם (mesh_car.js) — בלי DOM.
//   measure(shell, glass, lk) → { hood, roof, trunk, doorL, doorR, fenderL, fenderR, rear } — רק מה שקיים
// ---------- המקומות על הפח ----------
// ציר x ימינה, y למעלה, z אחורה. לכל מקום: c — המרכז, u — ימין של מי שמסתכל, v — למעלה שלו, w ו-h — חצי רוחב וחצי גובה
export function measure(shell, glass, lk, lights = null) {
  if (!shell || !shell.attributes || !shell.attributes.position || !shell.attributes.aPaint) return null;
  const nrm = (a) => (a.normalized ? { Int8Array: 1 / 127, Int16Array: 1 / 32767, Uint8Array: 1 / 255, Uint16Array: 1 / 65535 }[a.array.constructor.name] || 1 : 1);
  const L = (lk && lk.L) || 4.5, Wd = (lk && lk.W) || 1.8, STEP = 0.05, nz = Math.ceil((L + 0.4) / STEP), nx = 25, dx = (Wd + 0.1) / (nx - 1), x0 = -(Wd + 0.1) / 2, z0 = -L / 2 - 0.2, ny = 40, dy = 0.05;
  const top = new Float32Array(nx * nz).fill(-9), topK = new Uint8Array(nx * nz), sideX = [new Float32Array(ny * nz).fill(-9), new Float32Array(ny * nz).fill(-9)], back = new Float32Array(nx * ny).fill(-9), backK = new Uint8Array(nx * ny); const G = { n: 0, y0: 9, y1: -9, z0: 9, z1: -9, x: 0, ny: 0, nz: 0 };
  // משולש על רשת: a, b — שני הצירים, d — העומק; put(i, j, עומק)
  const fill = (A, B, D, a0, da, na, b0, db, nb, put) => {
    const i0 = Math.max(0, Math.ceil((Math.min(...A) - a0) / da)), i1 = Math.min(na - 1, Math.floor((Math.max(...A) - a0) / da)), j0 = Math.max(0, Math.ceil((Math.min(...B) - b0) / db)), j1 = Math.min(nb - 1, Math.floor((Math.max(...B) - b0) / db)), q = (B[1] - B[2]) * (A[0] - A[2]) + (A[2] - A[1]) * (B[0] - B[2]); if (Math.abs(q) < 1e-9) return;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = a0 + i * da, b = b0 + j * db, s = ((B[1] - B[2]) * (a - A[2]) + (A[2] - A[1]) * (b - B[2])) / q, t = ((B[2] - B[0]) * (a - A[2]) + (A[0] - A[2]) * (b - B[2])) / q; if (s < -0.001 || t < -0.001 || s + t > 1.001) continue; put(i, j, D[0] * s + D[1] * t + D[2] * (1 - s - t)); }
  };
  const each = (g, fn) => { const P = g.attributes.position.array, N = g.attributes.normal, kn = nrm(N), ix = g.index ? g.index.array : null, n = ix ? ix.length : P.length / 3; for (let i = 0; i < n; i += 3) { const t = ix ? [ix[i], ix[i + 1], ix[i + 2]] : [i, i + 1, i + 2], c = (k) => t.map((v) => P[v * 3 + k]), m = (k) => ((N.array[t[0] * 3 + k] + N.array[t[1] * 3 + k] + N.array[t[2] * 3 + k]) / 3) * kn; fn(t, c(0), c(1), c(2), m(0), m(1), m(2)); } };
  const aP = shell.attributes.aPaint, kp = nrm(aP);
  each(shell, (t, X, Y, Z, mx, my, mz) => {
    const paint = aP.array[t[0] * 4 + 3] * kp > 0.5;
    if (my > 0.3) fill(X, Z, Y, x0, dx, nx, z0, STEP, nz, (i, j, y) => { const k = i * nz + j; if (y > top[k]) { top[k] = y; topK[k] = my > 0.6 ? 1 : 2; } });
    if (Math.abs(mx) > 0.6 && paint) { const s = mx > 0 ? 1 : 0; fill(Y, Z, X, 0, dy, ny, z0, STEP, nz, (i, j, x) => { const k = i * nz + j, q = s ? x : -x; if (q > sideX[s][k]) sideX[s][k] = q; }); }
    if (mz > 0.3) fill(X, Y, Z, x0, dx, nx, 0, dy, ny, (i, j, z) => { const k = i * ny + j; if (z > back[k]) { back[k] = z; backK[k] = mz > 0.62 ? 1 : 2; } });
  });
  if (glass && glass.attributes && glass.attributes.position) each(glass, (t, X, Y, Z, mx, my, mz) => {
    if (my > 0.1) fill(X, Z, Y, x0, dx, nx, z0, STEP, nz, (i, j, y) => { const k = i * nz + j; if (y > top[k]) { top[k] = y; topK[k] = 2; } });
    if (mz > 0.25 && Math.abs(mx) < 0.45 && Z[0] > 0 && Math.max(...X) - Math.min(...X) > 0.02) { G.n++; G.y0 = Math.min(G.y0, ...Y); G.y1 = Math.max(G.y1, ...Y); G.z0 = Math.min(G.z0, ...Z); G.z1 = Math.max(G.z1, ...Z); G.x = Math.max(G.x, ...X.map(Math.abs)); G.ny += my; G.nz += mz; }
  });
  const out = {}, mid = (nx - 1) >> 1, rnd = (o) => ({ c: o.c.map((v) => +v.toFixed(3)), u: o.u, v: o.v.map((q) => +q.toFixed(4)), w: +o.w.toFixed(3), h: +o.h.toFixed(3) });
  // מלמעלה: רצפים חלקים לאורך קו האמצע (יש תפר, קמט או פתח באמצע — הקו שלידו)
  const H = (lk && lk.H) || 1.4, put = (k, o) => { if (o && !out[k]) out[k] = o; };
  for (const m of [mid, mid + 2, mid + 4]) {
    const run = []; for (let j = 0, s = -1; j <= nz; j++) { const on = j < nz && topK[m * nz + j] === 1 && (s < 0 || Math.abs(top[m * nz + j] - top[m * nz + j - 1]) < 0.05); if (on && s < 0) s = j; if (!on && s >= 0) { if ((j - 1 - s) * STEP > 0.32) run.push([s, j - 1]); s = j < nz && topK[m * nz + j] === 1 ? j : -1; } }
    const yOf = ([a, b]) => top[m * nz + ((a + b) >> 1)], hi = run.reduce((a, r) => (!a || yOf(r) > yOf(a) ? r : a), null);
    const flatTop = ([a, b], front) => {
      const m0 = a + 1, m1 = b - 1, j = (m0 + m1) >> 1; let i = m; while (i < nx - 1 && [m0 + ((j - m0) >> 1), j, j + ((m1 - j) >> 1)].every((q) => topK[(i + 1) * nz + q] === 1 && Math.abs(top[(i + 1) * nz + q] - top[i * nz + q]) < 0.045)) i++;
      const ya = top[m * nz + m0], yb = top[m * nz + m1], dz = (m1 - m0) * STEP, l = Math.hypot(yb - ya, dz) || 1, w = Math.min((i - mid) * dx - 0.03, 0.85), h = l / 2 - 0.02; if (w < 0.2 || h < 0.12) return null;
      return rnd({ c: [0, (ya + yb) / 2, z0 + ((m0 + m1) / 2) * STEP], u: [front ? -1 : 1, 0, 0], v: front ? [0, (yb - ya) / l, dz / l] : [0, (ya - yb) / l, -dz / l], w, h });
    };
    const roof = hi && yOf(hi) > H * 0.72 ? hi : null, len = (p, q) => q[1] - q[0] - (p[1] - p[0]), mz = (r) => z0 + ((r[0] + r[1]) / 2) * STEP, pre = run.filter((r) => mz(r) < -L * 0.16 && yOf(r) < H * 0.86 && r !== roof).sort(len)[0], post = run.filter((r) => mz(r) > L * 0.2 && yOf(r) < H * 0.92 && r !== roof).sort(len)[0];
    if (pre) put('hood', flatTop(pre, true)); if (roof) put('roof', flatTop(roof, false)); if (post) put('trunk', flatTop(post, false));
  }
  // תא המטען של האצ'בק, ג'יפ ומסחרית: הדלת האחורית
  if (!out.trunk) { let best = null; for (let j = 0, s = -1; j <= ny; j++) { const on = j < ny && backK[mid * ny + j] === 1 && (s < 0 || Math.abs(back[mid * ny + j] - back[mid * ny + j - 1]) < 0.05); if (on && s < 0) s = j; if (!on && s >= 0) { if (!best || j - 1 - s > best[1] - best[0]) best = [s, j - 1]; s = -1; } }
    // לא מתחת ללוחית: הצד הגדול מבין מה שמעליה ומה שמתחתיה
    if (best && lights && lights.attributes.aGrp) { const Pp = lights.attributes.position.array, Gp = lights.attributes.aGrp.array; let p0 = 9, p1 = -9; for (let i = 0; i < Gp.length; i++) if (Math.abs(Gp[i] - 9) < 0.5) { p0 = Math.min(p0, Pp[i * 3 + 1]); p1 = Math.max(p1, Pp[i * 3 + 1]); } if (p1 > p0) { const lo = [best[0], Math.min(best[1], Math.floor(p0 / dy) - 1)], hi2 = [Math.max(best[0], Math.ceil(p1 / dy) + 1), best[1]]; best = hi2[1] - hi2[0] >= lo[1] - lo[0] ? hi2 : lo; } }
    if (best && best[1] - best[0] >= 3) { const [a, b] = best, j = (a + b) >> 1; let i = mid; while (i < nx - 1 && backK[(i + 1) * ny + j] === 1 && Math.abs(back[(i + 1) * ny + j] - back[i * ny + j]) < 0.05) i++; const za = back[mid * ny + a], zb = back[mid * ny + b], h = (b - a) * dy, l = Math.hypot(h, zb - za), w = Math.min(0.7, (i - mid) * dx - 0.05); if (w > 0.2) put('trunk', rnd({ c: [0, (j + ((a + b) % 2) / 2) * dy, (za + zb) / 2], u: [1, 0, 0], v: [0, h / l, (zb - za) / l], w, h: l / 2 - 0.02 })); } }
  // הצדדים: בין הגלגלים (הדלתות), ומעל הגלגל הקדמי (הכנף)
  const ar = (lk && lk.arches) || [];
  if (ar.length > 1) {
    const [A, B] = [ar[0], ar[1]].sort((p, q) => p[0] - q[0]), band = (s, za, zb, yMin) => {
      let lo = 0, hiY = ny; const js = [0.12, 0.35, 0.6, 0.88].map((k) => Math.round((za + (zb - za) * k - z0) / STEP)); let xs = 0;
      for (const j of js) { let r = null; for (let i = 0, a = -1; i <= ny; i++) { const on = i < ny && i * dy >= yMin && sideX[s][i * nz + j] > -8; if (on && a < 0) a = i; if (!on && a >= 0) { if (!r || i - 1 - a > r[1] - r[0]) r = [a, i - 1]; a = -1; } } if (!r) return null; lo = Math.max(lo, r[0]); hiY = Math.min(hiY, r[1]); xs += sideX[s][((r[0] + r[1]) >> 1) * nz + j] / js.length; }
      const h = ((hiY - lo) * dy) / 2 - 0.015, w = (zb - za) / 2 - 0.02; if (h < 0.05 || w < 0.12) return null; const sg = s ? 1 : -1; return rnd({ c: [sg * xs, ((lo + hiY) / 2) * dy, (za + zb) / 2], u: [0, 0, -sg], v: [0, 1, 0], w, h });
    };
    const gc = ((lk && lk.gc) || 0.2) + 0.1, topOf = (a) => (a[2] != null ? a[2] : a[1] * 0.86) + a[1] + 0.03;
    for (const [s, n] of [[1, 'R'], [0, 'L']]) { put('door' + n, band(s, A[0] + A[1] + 0.05, B[0] - B[1] - 0.05, gc)); const f = [band(s, A[0] - A[1] * 0.45, A[0] + A[1] + 0.03, topOf(A)), band(s, B[0] - A[1] * 0.8, B[0] + B[1] * 0.8, topOf(B))].filter((q) => q && q.h > 0.07).sort((p, q) => q.h * q.w - p.h * p.w)[0]; put('fender' + n, f || null); }
  }
  if (G.n && G.y1 - G.y0 > 0.18 && G.x > 0.3) { const l = Math.hypot(G.ny, G.nz) || 1, n = [G.ny / l, G.nz / l], h = Math.hypot(G.y1 - G.y0, G.z1 - G.z0) / 2; put('rear', rnd({ c: [0, (G.y0 + G.y1) / 2, (G.z0 + G.z1) / 2], u: [1, 0, 0], v: [0, n[1], -n[0]], w: G.x * 0.8, h: h * 0.8 })); }
  return Object.keys(out).length ? out : null;
}
