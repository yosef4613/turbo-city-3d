// בית השכן (גרסה 7) — פעולות על רשתות: ריתוך, רכיבים קשירים, פישוט, מוטות דקים, וקידוד לקובץ שלנו.
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

let Simp = null;
export async function initMesh(npmDir) { const req = createRequire(path.join(npmDir, 'x.js')); ({ MeshoptSimplifier: Simp } = await import(req.resolve('meshoptimizer'))); await Simp.ready; }

export const PIN = (x, z, P) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };

// רשת M: { n, pos, nor, col, uv, idx }. קודקודים זהים מתאחדים (מקום, נורמל, צבע, uv)
export function weld(M, { p = 1e4, n = 60, c = 60, u = 2000 } = {}) {
  const map = new Map(), P = [], N = [], C = [], U = [], idx = new Uint32Array(M.idx.length);
  const R = (v, k) => Math.round(v * k);
  for (let i = 0; i < M.idx.length; i++) {
    const v = M.idx[i], a = v * 3, b = v * 2;
    const key = `${R(M.pos[a], p)},${R(M.pos[a + 1], p)},${R(M.pos[a + 2], p)},${R(M.nor[a], n)},${R(M.nor[a + 1], n)},${R(M.nor[a + 2], n)},${R(M.col[a], c)},${R(M.col[a + 1], c)},${R(M.col[a + 2], c)},${R(M.uv[b], u)},${R(M.uv[b + 1], u)}`;
    let q = map.get(key);
    if (q === undefined) { q = P.length / 3; map.set(key, q); P.push(M.pos[a], M.pos[a + 1], M.pos[a + 2]); N.push(M.nor[a], M.nor[a + 1], M.nor[a + 2]); C.push(M.col[a], M.col[a + 1], M.col[a + 2]); U.push(M.uv[b], M.uv[b + 1]); }
    idx[i] = q;
  }
  const o = []; for (let i = 0; i < idx.length; i += 3) if (idx[i] !== idx[i + 1] && idx[i + 1] !== idx[i + 2] && idx[i] !== idx[i + 2]) o.push(idx[i], idx[i + 1], idx[i + 2]);
  return { ...M, n: P.length / 3, pos: Float32Array.from(P), nor: Float32Array.from(N), col: Float32Array.from(C), uv: Float32Array.from(U), idx: Uint32Array.from(o) };
}

// חלק מהמשולשים (keep(centroid, t)) כרשת חדשה
export function pick(M, keep) {
  const o = [], c = [0, 0, 0];
  for (let i = 0; i < M.idx.length; i += 3) {
    for (let k = 0; k < 3; k++) c[k] = (M.pos[M.idx[i] * 3 + k] + M.pos[M.idx[i + 1] * 3 + k] + M.pos[M.idx[i + 2] * 3 + k]) / 3;
    if (keep(c, i / 3)) o.push(M.idx[i], M.idx[i + 1], M.idx[i + 2]);
  }
  return compact({ ...M, idx: Uint32Array.from(o) });
}
export function compact(M) {
  const map = new Int32Array(M.n).fill(-1), idx = new Uint32Array(M.idx.length); let n = 0;
  for (let i = 0; i < idx.length; i++) { const v = M.idx[i]; if (map[v] < 0) map[v] = n++; idx[i] = map[v]; }
  const G = (a, k) => { const o = new Float32Array(n * k); for (let v = 0; v < M.n; v++) if (map[v] >= 0) for (let j = 0; j < k; j++) o[map[v] * k + j] = a[v * k + j]; return o; };
  const o = { ...M, n, pos: G(M.pos, 3), nor: G(M.nor, 3), col: G(M.col, 3), uv: G(M.uv, 2), idx }; for (const k of Object.keys(M)) if (k.startsWith('v_')) o[k] = G(M[k], 1); return o;
}
export function shift(M, dx, dy, dz) { const pos = M.pos.slice(); for (let i = 0; i < pos.length; i += 3) { pos[i] += dx; pos[i + 1] += dy; pos[i + 2] += dz; } return { ...M, pos }; }
export function concat(L) {
  const n = L.reduce((a, m) => a + m.n, 0), t = L.reduce((a, m) => a + m.idx.length, 0), o = { n, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), col: new Float32Array(n * 3), uv: new Float32Array(n * 2), idx: new Uint32Array(t) };
  const extra = Object.keys(L[0] || {}).filter((k) => k.startsWith('v_')); for (const k of extra) o[k] = new Float32Array(n);
  let v = 0, i = 0;
  for (const m of L) { o.pos.set(m.pos, v * 3); o.nor.set(m.nor, v * 3); o.col.set(m.col, v * 3); o.uv.set(m.uv, v * 2); for (const k of extra) o[k].set(m[k], v); for (let q = 0; q < m.idx.length; q++) o.idx[i + q] = m.idx[q] + v; v += m.n; i += m.idx.length; }
  return o;
}

// החלק של הרשת שבין lo ל-hi לאורך ציר (חיתוך משולשים; קודקודים חדשים — אינטרפולציה)
export function slab(M, ax, lo, hi) {
  const ex = Object.keys(M).filter((k) => k.startsWith('v_')), P = [], N = [], C = [], U = [], X = ex.map(() => []), idx = [];
  const V = (i) => ({ p: [...M.pos.subarray(i * 3, i * 3 + 3)], n: [...M.nor.subarray(i * 3, i * 3 + 3)], c: [...M.col.subarray(i * 3, i * 3 + 3)], u: [...M.uv.subarray(i * 2, i * 2 + 2)], x: ex.map((k) => M[k][i]) }), L = (a, b, t) => ({ p: a.p.map((v, k) => v + (b.p[k] - v) * t), n: a.n.map((v, k) => v + (b.n[k] - v) * t), c: a.c.map((v, k) => v + (b.c[k] - v) * t), u: a.u.map((v, k) => v + (b.u[k] - v) * t), x: a.x });
  const cut = (Q, s, at) => { const o = []; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], da = s * (a.p[ax] - at), db = s * (b.p[ax] - at); if (da >= 0) o.push(a); if ((da > 0 && db < 0) || (da < 0 && db > 0)) o.push(L(a, b, da / (da - db))); } return o; };
  for (let i = 0; i < M.idx.length; i += 3) { let Q = [V(M.idx[i]), V(M.idx[i + 1]), V(M.idx[i + 2])]; Q = cut(cut(Q, 1, lo), -1, hi); if (Q.length < 3) continue; const o = P.length / 3; for (const v of Q) { P.push(...v.p); N.push(...v.n); C.push(...v.c); U.push(...v.u); v.x.forEach((q, k) => X[k].push(q)); } for (let k = 1; k + 1 < Q.length; k++) idx.push(o, o + k, o + k + 1); }
  const r = { ...M, n: P.length / 3, pos: Float32Array.from(P), nor: Float32Array.from(N), col: Float32Array.from(C), uv: Float32Array.from(U), idx: Uint32Array.from(idx) }; ex.forEach((k, j) => { r[k] = Float32Array.from(X[j]); }); return r;
}
// פתח מלבני [x0, z0, x1, z1] במשטח (חור המדרגות)
export const punch = (M, [x0, z0, x1, z1]) => concat([slab(M, 0, -1e3, x0), slab(M, 0, x1, 1e3), slab(slab(M, 0, x0, x1), 2, -1e3, z0), slab(slab(M, 0, x0, x1), 2, z1, 1e3)].filter((q) => q.idx.length));
export const STAIR_HOLE = [-2.655, -0.03, 0.07, 1.61];

// רכיבים קשירים לפי מקום (קודקודים באותה נקודה = מחוברים) → רשימת רשתות
export function components(M, p = 5e3) {
  const id = new Map(), rep = new Uint32Array(M.n);
  for (let v = 0; v < M.n; v++) { const k = `${Math.round(M.pos[v * 3] * p)},${Math.round(M.pos[v * 3 + 1] * p)},${Math.round(M.pos[v * 3 + 2] * p)}`; let q = id.get(k); if (q === undefined) { q = id.size; id.set(k, q); } rep[v] = q; }
  const par = Uint32Array.from({ length: id.size }, (_, i) => i), f = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let i = 0; i < M.idx.length; i += 3) { const a = f(rep[M.idx[i]]), b = f(rep[M.idx[i + 1]]), c = f(rep[M.idx[i + 2]]); par[b] = a; par[f(c)] = f(a); }
  const g = new Map(); for (let i = 0; i < M.idx.length; i += 3) { const r = f(rep[M.idx[i]]); if (!g.has(r)) g.set(r, []); g.get(r).push(M.idx[i], M.idx[i + 1], M.idx[i + 2]); }
  return [...g.values()].map((idx) => compact({ ...M, idx: Uint32Array.from(idx) }));
}
export function box(M) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < M.pos.length; i++) { const k = i % 3, v = M.pos[i]; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; } return { a, b, s: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] }; }

// פישוט עם שגיאה מוחלטת (מ') ויעד משולשים; שומר על נורמלים וצבע
export function simplify(M, err, { ratio = 0, nw = 0.02, flags = ['ErrorAbsolute', 'Prune'] } = {}) {
  if (M.idx.length < 36) return M;
  const at = new Float32Array(M.n * 6); for (let i = 0; i < M.n; i++) for (let k = 0; k < 3; k++) { at[i * 6 + k] = M.nor[i * 3 + k]; at[i * 6 + 3 + k] = M.col[i * 3 + k]; }
  const [o] = Simp.simplifyWithAttributes(M.idx, M.pos, 3, at, 6, [nw, nw, nw, 0.02, 0.02, 0.02], null, Math.floor((M.idx.length / 3) * ratio) * 3, err, flags);
  return compact({ ...M, idx: o });
}

// פישוט אחרי האפייה: גם האור (נורות, יום, הצללה; 0..1) נחשב בשגיאה — קירות באור אחיד חוזרים לכמה משולשים
export function simplifyLit(M, light, err, { nw = 0.01, lw = 0.13 } = {}) {
  const K2 = 10, at = new Float32Array(M.n * K2); for (let i = 0; i < M.n; i++) { for (let k = 0; k < 3; k++) { at[i * K2 + k] = M.nor[i * 3 + k]; at[i * K2 + 3 + k] = M.col[i * 3 + k]; } at[i * K2 + 6] = light[0][i]; at[i * K2 + 7] = light[1][i]; at[i * K2 + 8] = light[2][i]; at[i * K2 + 9] = M.v_p[i]; }
  const [o] = Simp.simplifyWithAttributes(M.idx, M.pos, 3, at, K2, [nw, nw, nw, 0.02, 0.02, 0.02, lw, lw, lw * 0.5, 1], null, 0, err, ['ErrorAbsolute']);
  return compact({ ...M, idx: o, v_L: light[0], v_D: light[1], v_O: light[2] });
}

// הציר הראשי של ענן נקודות (מוט דק): { c, d, L, r }
export function axis(M) {
  let bx = box(M), c = [0, 0, 0]; for (let i = 0; i < M.n; i++) for (let k = 0; k < 3; k++) c[k] += M.pos[i * 3 + k] / M.n;
  let d = bx.s.slice(); for (let it = 0; it < 24; it++) { const q = [0, 0, 0]; for (let i = 0; i < M.n; i++) { const x = [0, 1, 2].map((k) => M.pos[i * 3 + k] - c[k]), t = x[0] * d[0] + x[1] * d[1] + x[2] * d[2]; for (let k = 0; k < 3; k++) q[k] += x[k] * t; } const l = Math.hypot(...q) || 1; d = q.map((v) => v / l); }
  let a = 1e9, b = -1e9, r = 0; for (let i = 0; i < M.n; i++) { const x = [0, 1, 2].map((k) => M.pos[i * 3 + k] - c[k]), t = x[0] * d[0] + x[1] * d[1] + x[2] * d[2]; a = Math.min(a, t); b = Math.max(b, t); r = Math.max(r, Math.hypot(x[0] - d[0] * t, x[1] - d[1] * t, x[2] - d[2] * t)); }
  return { c, d, a, b, L: b - a, r };
}
// מוט דק → מנסרה משולשת בלי פקקים (6 משולשים)
export function prismRod(M, A, seg = 3) {
  const { c, d, a, b, r } = A, up = Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0];
  const x = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], nz = (u) => { const l = Math.hypot(...u) || 1; return u.map((q) => q / l); };
  const e = nz(x(up, d)), g = nz(x(d, e)), P = [], N = [], idx = [], col = [0, 1, 2].map((k) => { let s = 0; for (let i = 0; i < M.n; i++) s += M.col[i * 3 + k]; return s / M.n; });
  for (let i = 0; i < seg; i++) { const t = (i / seg) * 2 * Math.PI, n = [0, 1, 2].map((k) => Math.cos(t) * e[k] + Math.sin(t) * g[k]); for (const h of [a, b]) { P.push(...[0, 1, 2].map((k) => c[k] + d[k] * h + n[k] * r)); N.push(...n); } }
  for (let i = 0; i < seg; i++) { const p = i * 2, q = ((i + 1) % seg) * 2; idx.push(p, q, q + 1, p, q + 1, p + 1); }
  const n = seg * 2, C = []; for (let i = 0; i < n; i++) C.push(...col);
  return { ...M, n, pos: Float32Array.from(P), nor: Float32Array.from(N), col: Float32Array.from(C), uv: new Float32Array(n * 2), idx: Uint32Array.from(idx) };
}

// ---------- הקובץ שלנו: כותרת JSON + מערכים (כל ערוץ בנפרד, הפרשים, שני חצאי בתים) → deflate-raw → טקסט NV64 ----------
export const NV64 = 'bcdfghjklmnpqrstvwzBCDFGHJKLMNPQRSTVWZ26789-_.~!*()$@#%&;:,=|?]+';
export function nv(buf) { let s = '', acc = 0, bits = 0; const out = []; for (const b of buf) { acc = (acc << 8) | b; bits += 8; while (bits >= 6) { bits -= 6; s += NV64[(acc >> bits) & 63]; } acc &= (1 << bits) - 1; if (s.length > 65536) { out.push(s); s = ''; } } if (bits) s += NV64[(acc << (6 - bits)) & 63]; out.push(s); return '^' + out.join(''); }
// arrays: { name: { a: מערך שלמים, k: ערכים לאיבר, w: 1–3 בתים, d: הפרש בין איברים } }
export function pack(meta, arrays) {
  const H = { ...meta, A: [] }, bufs = []; let off = 0;
  for (const [name, { a, k = 1, w = 2, d = true }] of Object.entries(arrays)) {
    const n = a.length / k, M = 2 ** (8 * w), out = new Uint8Array(a.length * w); let o = 0;
    for (let c = 0; c < k; c++) { const v = new Uint32Array(n); let p = 0; for (let i = 0; i < n; i++) { const x = ((Math.round(a[i * k + c]) % M) + M) % M; let q = x; if (d) { q = (x - p + M) % M; p = x; q = q < M / 2 ? q * 2 : (M - q) * 2 - 1; } v[i] = q; } for (let y = 0; y < w; y++) for (let i = 0; i < n; i++) out[o++] = (v[i] >>> (8 * y)) & 255; }
    H.A.push([name, n, k, w, d ? 1 : 0, off]); off += out.length; bufs.push(out);
  }
  const j = Buffer.from(JSON.stringify(H)), l = Buffer.alloc(4); l.writeUInt32LE(j.length);
  return nv(zlib.deflateRawSync(Buffer.concat([l, j, ...bufs]), { level: 9, memLevel: 9 }));
}

// אינדקסים: קודקודים לפי סדר הופעה, וכל אינדקס נשמר כמרחק מהקודקוד החדש הבא (רוב הערכים קטנים מאוד)
export function pushIdx(M) { const o = new Uint32Array(M.idx.length); let h = 0; for (let i = 0; i < o.length; i++) { o[i] = h - M.idx[i]; if (M.idx[i] === h) h++; } return o; }

// הקירות שבמפת האור (v_c): האור לא בקודקודים, ולכן כל משטח חוזר למינימום משולשים. מפושטים לבד — מחוברים לשאר הרשת, השפות שלהם ננעלות
export function splitCharts(M) {
  const a = [], b = []; for (let i = 0; i < M.idx.length; i += 3) (M.v_c[M.idx[i]] ? b : a).push(M.idx[i], M.idx[i + 1], M.idx[i + 2]);
  const sub = (L) => compact({ ...M, idx: Uint32Array.from(L) }), rest = sub(a); let C = sub(b);
  const map = new Map(), rep = new Uint32Array(C.n); for (let v = 0; v < C.n; v++) { const k = [C.v_U[v] * 8, C.v_V[v] * 8, C.pos[v * 3] * 2e3, C.pos[v * 3 + 1] * 2e3, C.pos[v * 3 + 2] * 2e3, C.col[v * 3] * 255, C.col[v * 3 + 1] * 255, C.col[v * 3 + 2] * 255, C.v_g[v] * 255].map(Math.round).join(); let q = map.get(k); if (q === undefined) map.set(k, q = v); rep[v] = q; }
  C = compact({ ...C, idx: C.idx.map((v) => rep[v]) });
  // משטח שממלא את כל המלבן שלו, בצבע אחד — שני משולשים (וגם בלי סדקים של פיקסל באמצע הקיר)
  const by = new Map(); for (let i = 0; i < C.idx.length; i += 3) { const k = C.v_c[C.idx[i]]; if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
  const keep = []; for (const T of by.values()) {
    const v0 = C.idx[T[0]], B = [1e9, 1e9, -1e9, -1e9]; let area = 0, flat = true;
    for (const i of T) { const p = [0, 1, 2].map((j) => { const v = C.idx[i + j]; if (Math.abs(C.col[v * 3] - C.col[v0 * 3]) + Math.abs(C.col[v * 3 + 2] - C.col[v0 * 3 + 2]) > 0.02) flat = false; return [C.v_U[v], C.v_V[v]]; }); for (const [x, y] of p) { B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.max(B[2], x); B[3] = Math.max(B[3], y); } area += Math.abs((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0])) / 2; }
    const at = (x, y) => { let b = -1, d = 0.02; for (const i of T) for (let j = 0; j < 3; j++) { const v = C.idx[i + j], q = Math.hypot(C.v_U[v] - x, C.v_V[v] - y); if (q < d) { d = q; b = v; } } return b; }, Q = [at(B[0], B[1]), at(B[2], B[1]), at(B[2], B[3]), at(B[0], B[3])], full = (B[2] - B[0]) * (B[3] - B[1]);
    if (!flat || Math.abs(area - full) > full * 0.002 || Q.includes(-1)) { for (const i of T) keep.push(C.idx[i], C.idx[i + 1], C.idx[i + 2]); continue; }
    const P = (v, k) => C.pos[v * 3 + k], n = [0, 1, 2].map((k) => { const a = (k + 1) % 3, b = (k + 2) % 3; return (P(Q[1], a) - P(Q[0], a)) * (P(Q[2], b) - P(Q[0], b)) - (P(Q[1], b) - P(Q[0], b)) * (P(Q[2], a) - P(Q[0], a)); }), ok = n[0] * C.nor[v0 * 3] + n[1] * C.nor[v0 * 3 + 1] + n[2] * C.nor[v0 * 3 + 2] > 0;
    keep.push(...(ok ? [Q[0], Q[1], Q[2], Q[0], Q[2], Q[3]] : [Q[0], Q[2], Q[1], Q[0], Q[3], Q[2]]));
  }
  C = compact({ ...C, idx: Uint32Array.from(keep) });
  const [o] = Simp.simplify(C.idx, C.pos, 3, 0, 0.003, ['ErrorAbsolute']);
  return [rest, compact({ ...C, idx: o })];
}
