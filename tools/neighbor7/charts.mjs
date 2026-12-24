// בית השכן (גרסה 7) — מפת אור לקירות ולתקרות חלקים. בלי טקסטורה כל שינוי באור נראה, ואור לפי קודקודים משאיר עליהם כתמים משולשים.
// chart(M, S): כל משטח מישורי גדול מקבל מלבן במפה (תא = 10 ס"מ). הקודקודים שלו מועתקים, ומקבלים v_c (מספר המשטח) ומקום במפה (v_U, v_V — בתאים).
const CELL = 0.1, W = 512, MIN = 0.5, FILL = 0.3;

export function chart(M, S = { x: 0, y: 0, h: 0 }) {
  const nt = M.idx.length / 3, ax = new Int8Array(nt).fill(-1), sg = new Int8Array(nt), up = new Map(), par = [];
  const root = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  const key = new Array(nt);
  for (let t = 0; t < nt; t++) {
    const v = [M.idx[t * 3], M.idx[t * 3 + 1], M.idx[t * 3 + 2]], a = v[0]; if (!M.v_x[a] || M.v_l[a] || M.v_p[a] || M.v_m[a] > 1.5) continue;
    // הנורמל של המשולש עצמו: בפינות הנורמל של הקודקוד לפעמים מעוגל
    const p = v.map((q) => [0, 1, 2].map((j) => M.pos[q * 3 + j])), e = [0, 1, 2].map((j) => p[1][j] - p[0][j]), f = [0, 1, 2].map((j) => p[2][j] - p[0][j]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n); if (l < 1e-9) continue;
    const k = n.findIndex((x) => Math.abs(x) > 0.9995 * l); if (k < 0 || (k === 1 && n[1] > 0)) continue;
    const s = n[k] > 0 ? 1 : -1, d = p[0][k]; if (p.some((q) => Math.abs(q[k] - d) > 0.003) || v.some((q) => M.nor[q * 3 + k] * s < 0.3)) continue;
    const plane = `${k}${s}${Math.round(d * 500)}`; ax[t] = k; sg[t] = s; key[t] = v.map((q) => { const e = plane + '|' + [0, 1, 2].map((j) => Math.round(M.pos[q * 3 + j] * 1000)).join(); let i = up.get(e); if (i === undefined) { i = par.length; par.push(i); up.set(e, i); } return i; });
    const r = root(key[t][0]); par[root(key[t][1])] = r; par[root(key[t][2])] = root(r);
  }
  const G = new Map(); for (let t = 0; t < nt; t++) if (ax[t] >= 0) { const r = root(key[t][0]); if (!G.has(r)) G.set(r, []); G.get(r).push(t); }
  const L = [];
  for (const T of G.values()) {
    const k = ax[T[0]], [a, b] = k === 0 ? [2, 1] : k === 1 ? [0, 2] : [0, 1], B = [1e9, 1e9, -1e9, -1e9]; let area = 0;
    for (const t of T) { const p = [0, 1, 2].map((j) => { const v = M.idx[t * 3 + j]; return [M.pos[v * 3 + a], M.pos[v * 3 + b]]; }); for (const [x, y] of p) { B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.max(B[2], x); B[3] = Math.max(B[3], y); } area += Math.abs((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0])) / 2; }
    L.push({ T, k, a, b, d: M.pos[M.idx[T[0] * 3] * 3 + k], s: sg[T[0]], B, area });
  }
  // חיתוך המשולשים לא תמיד משאיר קודקודים משותפים, ומשטח אחד מתפרק לחתיכות: מאחדים את הנוגעות זו בזו באותו מישור, מהצמודות ביותר, כל עוד המלבן נשאר מלא
  const E = 0.012, box = (c, q) => [Math.min(c.B[0], q.B[0]), Math.min(c.B[1], q.B[1]), Math.max(c.B[2], q.B[2]), Math.max(c.B[3], q.B[3])], size = (B) => (B[2] - B[0]) * (B[3] - B[1]);
  const touch = (c, q) => q.B[0] < c.B[2] + E && q.B[2] > c.B[0] - E && q.B[1] < c.B[3] + E && q.B[3] > c.B[1] - E;
  const planes = new Map(); for (const c of L.sort((p, q) => q.area - p.area)) { const g = [-1, 0, 1].map((e) => planes.get(`${c.k},${c.s},${Math.round(c.d * 250) + e}`)).find((h) => h && Math.abs(h[0].d - c.d) < 0.005), at = `${c.k},${c.s},${Math.round(c.d * 250)}`; if (g) g.push(c); else planes.set(planes.has(at) ? at + '+' + planes.size : at, [c]); }
  const big = [];
  for (let g of planes.values()) {
    for (const min of [0.75, 0.5, FILL]) for (let n = 1; n;) { n = 0; const o = []; for (const q of g) { const c = o.find((c) => touch(c, q) && c.area + q.area >= size(box(c, q)) * min); if (c) { c.B = box(c, q); c.T = c.T.concat(q.T); c.area += q.area; n++; } else o.push(q); } g = o; }
    big.push(...g.filter((c) => c.area >= MIN));
  }
  const C = []; for (const c of big) { const lx = c.B[2] - c.B[0], ly = c.B[3] - c.B[1], w = Math.max(2, Math.ceil(lx / CELL) + 1), h = Math.max(2, Math.ceil(ly / CELL) + 1); if (Math.max(w, h) <= W) C.push({ ...c, w, h, sx: lx / (w - 1), sy: ly / (h - 1) }); }
  // אריזה בשורות לפי גובה
  C.sort((p, q) => q.h - p.h || q.w - p.w); for (const c of C) { if (S.x + c.w > W) { S.x = 0; S.y += S.h; S.h = 0; } c.x = S.x; c.y = S.y; S.x += c.w; S.h = Math.max(S.h, c.h); }
  const H = S.y + S.h, idx = M.idx.slice(), src = [], U = [], V = [], I = [], ax3 = [];
  C.forEach((c, ci) => { const mp = new Map(); for (const t of c.T) for (let j = 0; j < 3; j++) { const v = M.idx[t * 3 + j]; let q = mp.get(v); if (q === undefined) { q = M.n + src.length; mp.set(v, q); src.push(v); I.push(ci + 1); ax3.push([0, 1, 2].map((e) => (e === c.k ? c.s : 0))); U.push(c.x + 0.5 + (M.pos[v * 3 + c.a] - c.B[0]) / c.sx); V.push(c.y + 0.5 + (M.pos[v * 3 + c.b] - c.B[1]) / c.sy); } idx[t * 3 + j] = q; } });
  const n = M.n + src.length, ext = (A, k) => { const o = new Float32Array(n * k); o.set(A); src.forEach((v, i) => { for (let j = 0; j < k; j++) o[(M.n + i) * k + j] = A[v * k + j]; }); return o; };
  const o = { ...M, n, pos: ext(M.pos, 3), nor: ext(M.nor, 3), col: ext(M.col, 3), uv: ext(M.uv, 2), idx }; for (const k of Object.keys(M)) if (k.startsWith('v_')) o[k] = ext(M[k], 1);
  const add = (L) => { const A = new Float32Array(n); L.forEach((v, i) => { A[M.n + i] = v; }); return A; }; ax3.forEach((q, i) => o.nor.set(q, (M.n + i) * 3)); o.v_c = add(I); // המספר של המשטח, מ-1
  o.v_U = add(U); o.v_V = add(V);
  // הנקודות לאפייה: מרכזי התאים (3 ס"מ פנימה מהשפה). ok = התא באמת על המשטח, ולא בפתח של דלת או חלון
  const P = [], N = [], at = [], ok = [];
  for (const c of C) {
    const cov = new Uint8Array(c.w * c.h), I = 0.03, X = (i) => Math.min(c.B[2] - I, Math.max(c.B[0] + I, c.B[0] + i * c.sx)), Y = (j) => Math.min(c.B[3] - I, Math.max(c.B[1] + I, c.B[1] + j * c.sy));
    for (const t of c.T) { const [p, q, r] = [0, 1, 2].map((j) => { const v = M.idx[t * 3 + j]; return [M.pos[v * 3 + c.a], M.pos[v * 3 + c.b]]; }), D = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (Math.abs(D) < 1e-9) continue;
      const lo = [0, 1].map((e) => Math.floor((Math.min(p[e], q[e], r[e]) - c.B[e]) / (e ? c.sy : c.sx)) - 1), hi = [0, 1].map((e) => Math.ceil((Math.max(p[e], q[e], r[e]) - c.B[e]) / (e ? c.sy : c.sx)) + 1);
      for (let j = Math.max(0, lo[1]); j <= Math.min(c.h - 1, hi[1]); j++) for (let i = Math.max(0, lo[0]); i <= Math.min(c.w - 1, hi[0]); i++) { const x = X(i), y = Y(j), u = ((x - p[0]) * (r[1] - p[1]) - (y - p[1]) * (r[0] - p[0])) / D, v = ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / D; if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0001) cov[j * c.w + i] = 1; } }
    for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) { const p = [0, 0, 0], q = [0, 0, 0]; p[c.k] = c.d; p[c.a] = X(i); p[c.b] = Y(j); q[c.k] = c.s; P.push(...p); N.push(...q); at.push((c.y + j) * W + c.x + i); ok.push(cov[j * c.w + i]); }
  }
  return { M: o, S, H, P, N, at, ok, C: C.map(({ T, ...c }) => c) };
}

// התוצאה של האפייה → המפה: תא שבתוך רהיט או קיר חוצה (ao אפסי) או מחוץ למשטח מתמלא מהשכנים, ואחר כך טשטוש קל — בתוך המלבן של המשטח בלבד
export function chartMap(Q, R, o, W2 = W) {
  const out = Object.fromEntries(['lamp', 'day', 'ao'].map((k) => [k, new Float32Array(W2 * Q.H)])); let i0 = 0;
  for (const c of Q.C) {
    const n = c.w * c.h, good = new Uint8Array(n); let any = 0; for (let i = 0; i < n; i++) { good[i] = Q.ok[i0 + i] && R.ao[o + i0 + i] > 0.14 ? 1 : 0; any += good[i]; }
    for (const k of ['lamp', 'day', 'ao']) {
      let A = R[k].slice(o + i0, o + i0 + n);
      if (any) { let g = good.slice(), left = n - any; while (left > 0) { const B = A.slice(), h = g.slice(); for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) { const q = j * c.w + i; if (g[q]) continue; let s = 0, m = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const a = i + x, b = j + y; if (a >= 0 && b >= 0 && a < c.w && b < c.h && g[b * c.w + a]) { s += A[b * c.w + a]; m++; } } if (m) { B[q] = s / m; h[q] = 1; left--; } } A = B; g = h; } }
      for (let p = 0; p < 2; p++) { const B = A.slice(); for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) { let s = 0, m = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const a = i + x, b = j + y; if (a < 0 || b < 0 || a >= c.w || b >= c.h) continue; const w = (x ? 1 : 2) * (y ? 1 : 2); s += A[b * c.w + a] * w; m += w; } B[j * c.w + i] = s / m; } A = B; }
      for (let i = 0; i < n; i++) out[k][Q.at[i0 + i]] = A[i];
    }
    i0 += n;
  }
  return { ...out, W: W2, H: Q.H };
}
