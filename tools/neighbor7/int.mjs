// בית השכן (גרסה 7) — מבפנים: לכל קומה רשת אחת (אטומה) ורשת זכוכית, עם דלתות וארונות כ"חלקים" שזזים בשיידר, ואור אפוי בקודקודים ובמפת רצפה.
import { chart, chartMap } from './charts.mjs';
import { weld, pick, shift, concat, components, simplify, compact, box, PIN, slab, punch, STAIR_HOLE } from './mesh.mjs';
import { INNER } from './ext.mjs';
import { bake } from './bake.mjs';

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export const FLOOR_Y = { basement: 0, ground: 2.9 };
const inHouse = (f) => (c) => PIN(c[0], c[2], INNER[f]) || (f === 'basement' && c[0] > 0 && c[0] < 0.3 && c[2] > 7 && c[2] < 11.4); // הקיר המזרחי של פינת האוכל ממשיך מעבר לה

// פיצול צלעות ארוכות (קירות, רצפה, תקרה) — שהאור האפוי בקודקודים יהיה רציף. לפי אורך הצלע בלבד, כך ששכנים מתפצלים באותה נקודה
export function tessellate(M, L) {
  let { pos, nor, col, uv, idx } = M; const P = [...pos], N = [...nor], C = [...col], U = [...uv], ex = Object.keys(M).filter((k) => k.startsWith('v_')), X = Object.fromEntries(ex.map((k) => [k, [...M[k]]])); let T = [...idx];
  for (let pass = 0; pass < 9; pass++) {
    const mid = new Map(), O = []; let cut = 0;
    const len = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
    const M2 = (a, b) => { const k = a < b ? a * 1e7 + b : b * 1e7 + a; let m = mid.get(k); if (m === undefined) { m = P.length / 3; mid.set(k, m); for (let q = 0; q < 3; q++) { P.push((P[a * 3 + q] + P[b * 3 + q]) / 2); N.push((N[a * 3 + q] + N[b * 3 + q]) / 2); C.push((C[a * 3 + q] + C[b * 3 + q]) / 2); } U.push((U[a * 2] + U[b * 2]) / 2, (U[a * 2 + 1] + U[b * 2 + 1]) / 2); for (const e of ex) X[e].push(X[e][a]); } return m; };
    for (let i = 0; i < T.length; i += 3) { const [a, b, c] = [T[i], T[i + 1], T[i + 2]], l = [len(a, b), len(b, c), len(c, a)], m = Math.max(...l); if (m <= L) { O.push(a, b, c); continue; } cut++; if (m === l[0]) { const q = M2(a, b); O.push(a, q, c, q, b, c); } else if (m === l[1]) { const q = M2(b, c); O.push(a, b, q, a, q, c); } else { const q = M2(c, a); O.push(a, b, q, q, b, c); } }
    T = O; if (!cut) break;
  }
  const o = { ...M, n: P.length / 3, pos: Float32Array.from(P), nor: Float32Array.from(N), col: Float32Array.from(C), uv: Float32Array.from(U), idx: Uint32Array.from(T) }; for (const e of ex) o[e] = Float32Array.from(X[e]); return o;
}
const mul4 = (m, v, w = 1) => [0, 1, 2].map((k) => m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k] * w);
const place = (M, par, p) => { const pos = M.pos.slice(), nor = M.nor.slice(); for (let i = 0; i < M.n; i++) { const q = mul4(par, [pos[i * 3] + p[0], pos[i * 3 + 1] + p[1], pos[i * 3 + 2] + p[2]]), r = mul4(par, [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], 0); for (let k = 0; k < 3; k++) { pos[i * 3 + k] = q[k]; nor[i * 3 + k] = r[k]; } } return { ...M, pos, nor }; };

// הזזות קטנות של רהיטים, למעבר נוח ביניהם. [קומה, תיבה x0 z0 x1 z1, גובה מרבי, dx, dz] — מזיזות את הגופים שהמרכז שלהם בתיבה (לא שטיחים, קירות ורצפה)
const NUDGE = [
  ['basement', -2.35, 3.8, -1.2, 5.2, 0.9, -0.3, 0], // שולחן הסלון — רחוק יותר מהספה
  ['basement', -3.8, -2.9, -0.6, -0.6, 1.2, 0, -0.25], // שולחן הפינג־פונג — ממרכז החדר, מעבר מאחוריו
  ['basement', -3.75, 7.35, -1.2, 8.3, 1.0, 0, 0.3], ['basement', -3.75, 9.1, -1.2, 10.05, 1.0, 0, -0.3], // הכיסאות של פינת האוכל — מתחת לשולחן
  ['basement', -6.4, -9.4, -4.3, -6.95, 1.35, 0.3, 0], // המיטה בחדר האורחים — אל הקיר
  // הקומה העליונה: [..., הקטנה x, סביב x, הקטנה z, סביב z] — מיטות שהשאירו פחות מ-70 ס"מ מוזזות אל הקיר או מתקצרות מעט
  ['ground', -6.99, -2.97, -4.7, -0.87, 1.3, 0, 0.33, 0.89, -6.95, 1, 0], // המיטה הזוגית מול הארון
  ['ground', -2.92, 5.08, -0.45, 7.16, 1.3, 0, -0.2, 0.87, -2.88, 1, 0], // המיטה בחדר ההורים: מעבר גם לצד המרפסת
  ['ground', -6.8, -0.27, -4.6, 0.67, 1.3, 0, 0, 1, 0, 0.82, -0.25], // המיטה מול הארון בחדר עם שתי המיטות
  ['ground', -7.82, 5.57, -5.65, 6.51, 1.3, 0, 0.03, 1, 0, 0.98, 6.49], // בין שתי המיטות
  ['ground', -2.14, -7.36, -1.3, -5.35, 1.3, 0, 0, 0.86, -2.13, 1, 0], // החדר הקטן ליד הסלון העליון
];
function nudge(f, M) {
  const Z = NUDGE.filter((q) => q[0] === f); if (!M.idx.length || !Z.length) return M;
  return concat(components(M).map((C) => { const B = box(C); if (B.b[1] < 0.035 || B.s[0] > 3 || B.s[2] > 3) return C; const q = Z.find((q) => B.c[0] > q[1] && B.c[0] < q[3] && B.c[2] > q[2] && B.c[2] < q[4] && B.b[1] < q[5] && !(q[7] && Math.abs(q[7]) === 0.3 && B.s[0] > 1) && !(q[6] === 0.3 && (B.b[2] < -9.165 || B.s[0] > 2))); if (!q || (q.length > 8 && B.b[1] < 0.09 && Math.min(B.s[0], B.s[2]) < 0.03)) return C; if (q.length > 8) { const pos = C.pos.slice(); for (let i = 0; i < pos.length; i += 3) { pos[i] = q[9] + (pos[i] - q[9]) * q[8]; pos[i + 2] = q[11] + (pos[i + 2] - q[11]) * q[10]; } C = { ...C, pos }; } return shift(C, q[6], 0, q[7]); }));
}

export function collect(src, layers) {
  const { man, geos } = src, F = { basement: { solid: [], glass: [] }, ground: { solid: [], glass: [] } }, parts = [];
  function add(f, b, M, part = 0) {
    if (!M.idx.length) return; const m = man.mats[b.m], ref = m.maps && m.maps.map, y = FLOOR_Y[f];
    // חומר דו־צדדי: בתקרות — רק הפאה שפונה למטה; בשאר — גם העתק הפוך (החומר במשחק חד־צדדי)
    if (m.sd === 2 && !m.t && b.m !== '1mnx5zqtk6jju' && b.m !== 'pc1ts8187vps0') { const R = { ...M, nor: M.nor.map((v) => -v), idx: M.idx.slice() }; for (let i = 0; i < R.idx.length; i += 3) { const q = R.idx[i]; R.idx[i] = R.idx[i + 1]; R.idx[i + 1] = q; } M = b.v === 'ceil' ? (M.nor[M.idx[0] * 3 + 1] > 0 ? R : M) : concat([M, R]); }
    M = weld(M); const big = Math.max(...box(M).s);
    M = simplify(M, part ? 0.002 : 0.0035, { nw: 0.01 }); if (!M.idx.length) return;
    // uv אחרי החזרה וסיבוב, כמו three (setUvTransform)
    if (ref) { const [sx, sy] = ref.r, a = ref.a || 0, c = Math.cos(a), s = Math.sin(a), [cx, cy] = ref.c || [0, 0], [tx, ty] = ref.o || [0, 0]; for (let i = 0; i < M.n; i++) { const u = M.uv[i * 2], v = M.uv[i * 2 + 1]; M.uv[i * 2] = sx * c * u + sx * s * v - sx * (c * cx + s * cy) + cx + tx; M.uv[i * 2 + 1] = -sy * s * u + sy * c * v - sy * (-s * cx + c * cy) + cy + ty; } }
    const L = ref ? layers.use(ref.t, !!m.at) : 0, em = m.em && Math.max(...m.em) > 0.3, gl = m.k === 'b' ? 0 : Math.max(0, Math.min(1, (0.8 - m.r) * 1.25)), fill = (v) => new Float32Array(M.n).fill(v);
    if (em && !ref) for (let i = 0; i < M.n * 3; i++) M.col[i] = Math.min(1, m.em[i % 3] / Math.max(...m.em));
    const o = { ...M, v_l: fill(L), v_g: fill(gl), v_m: fill(em || m.k === 'b' ? 2 : m.m), v_p: fill(part), v_a: fill(m.t ? m.o : 1), v_x: fill(big > 2.2 && !part && !ref?.none ? 1 : 0) };
    (m.t ? F[f].glass : F[f].solid).push(shift(o, 0, y, 0));
  }
  // דלתות הזזה מזכוכית: הכנפיים שזזות הופכות לחלקים שנפתחים כשמתקרבים. at — קווי החיתוך בין הכנפיים, move — [כנף, כמה לזוז]
  const SLIDES = [
    { f: 'basement', ax: 0, lo: [-3.3, 0.02, 6.9], hi: [-0.74, 2.475, 7.12], at: [-3.35, -2.68, -2.01, -1.37, -0.7], move: [[1, -0.63], [2, 0.63]], c: [-2.01, 1.2, 7.01], w: 1.3 }, // בין הסלון לפינת האוכל
    { f: 'basement', ax: 2, lo: [-5.13, 0.02, 7.12], hi: [-5.03, 2.475, 9.9], at: [7.1, 7.815, 8.515, 9.205, 9.95], move: [[1, -0.67], [2, 0.67]], c: [-5.08, 1.2, 8.51], w: 1.35 }, // מפינת האוכל לחצר
    { f: 'ground', ax: 0, lo: [-2.665, 0.02, 7.7], hi: [-0.885, 2.475, 7.83], at: [-2.7, -1.775, -0.85], move: [[1, -0.86]], c: [-1.33, 1.2, 7.77], w: 0.86 }, // מחדר ההורים למרפסת
  ].map((q) => ({ ...q, L: [], in: (c) => c.every((v, k) => v > q.lo[k] && v < q.hi[k]) }));
  for (const f of ['basement', 'ground']) for (const b of man.floors[f].batches) {
    if (b.mv || b.l === 'fence') continue;
    let M = pick(geos.get(b.g), (c) => inHouse(f)(c) && !(f === 'ground' && c[1] < -0.4));
    if (['1vgiah91a2rb9h', '7qgns3rhs289'].includes(b.m)) for (const q of SLIDES) if (q.f === f) { q.L.push([b, pick(M, q.in)]); M = pick(M, (c) => !q.in(c)); }
    if (f === 'basement') { if (b.v === 'ceil' || (geos.get(b.g).names || []).includes('ceilings')) M = concat([slab(M, 1, -9, 2.7), punch(slab(M, 1, 2.7, 9), STAIR_HOLE)].filter((q) => q.idx.length).concat(M.idx.length ? [] : [M])); }
    add(f, b, nudge(f, M));
  }
  { // שולי פתח המדרגות: בין התקרה של המרתף לרצפה שמעליה
    const [x0, z0, x1, z1] = STAIR_HOLE, P = [], N = [], idx = [], q = (a, b, n) => { const o = P.length / 3; P.push(a[0], 2.78, a[1], b[0], 2.78, b[1], b[0], 2.905, b[1], a[0], 2.905, a[1]); for (let k = 0; k < 4; k++) N.push(...n); idx.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 2, o + 1, o, o + 3, o + 2); };
    q([x0, z0], [x0, z1], [1, 0, 0]); q([x1, z1], [x1, z0], [-1, 0, 0]); q([x0, z1], [x1, z1], [0, 0, -1]); q([x1, z0], [x0, z0], [0, 0, 1]);
    const n = P.length / 3; add('basement', { m: '1arot5r1jmfa4d' }, { n, pos: Float32Array.from(P), nor: Float32Array.from(N), col: new Float32Array(n * 3).fill(0.82), uv: new Float32Array(n * 2), idx: Uint32Array.from(idx) });
  }
  const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const q of SLIDES) {
    const mv = new Map(q.move);
    for (let i = 0; i + 1 < q.at.length; i++) { const on = mv.has(i); if (on) parts.push({ k: q.ax ? 'slide-z' : 'slide-x', f: q.f, par: ID, pos: [0, 0, 0], a: mv.get(i), c: q.c, w: q.w }); for (const [b, M] of q.L) add(q.f, b, slab(M, q.ax, q.at[i], q.at[i + 1]), on ? parts.length : 0); }
  }
  man.doors.forEach((d, i) => { parts.push({ k: 'door', f: d.floor, par: d.par, pos: d.pos, a: Math.sign(d.ry) * 1.5, c: d.c, w: d.w }); for (const b of d.batches) add(d.floor, b, place(geos.get(b.g), d.par, d.pos), parts.length); });
  man.movers.forEach((d) => { parts.push({ k: d.kind, f: d.floor, par: d.par, pos: d.pos, a: d.max, u: d.unit }); const B = []; for (const b of d.batches) { const M = place(geos.get(b.g), d.par, d.pos); B.push(M); add(d.floor, b, M, parts.length); } const q = box(concat(B)); parts[parts.length - 1].c = q.c.map((v) => +v.toFixed(3)); parts[parts.length - 1].s = q.s.map((v) => +v.toFixed(3)); });
  return { F, parts };
}

export async function buildInt(src, ext, layers, log) {
  const { man } = src, { F, parts } = collect(src, layers), out = {}, all = [], wall = {};
  for (const f of ['basement', 'ground']) {
    const S = F[f].solid.map((M) => (M.v_x[0] ? tessellate(M, 0.45) : M)), Q = chart(concat(S)), M = Q.M;
    log(f, 'אטום', M.idx.length / 3, 'קודקודים', M.n, 'זכוכית', F[f].glass.reduce((a, m) => a + m.idx.length / 3, 0));
    log('מפת הקירות', Q.C.length, 'משטחים', 512, 'x', Q.H); wall[f] = Q; out[f] = { M, G: concat(F[f].glass) }; all.push([f, M]);
  }
  // הרשת שחוסמת אור: שתי הקומות, הדלתות (סגורות), והבית מבחוץ
  const E = ext, nInt = all.reduce((a, [, m]) => a + m.n, 0), solid = concat([...all.map(([, m]) => ({ n: m.n, pos: m.pos, nor: m.nor, col: m.col, uv: m.uv, idx: m.idx })), { n: E.n, pos: E.pos, nor: E.nor, col: E.col, uv: E.uv, idx: E.idx }]);
  const nt = solid.idx.length / 3, tI = all.reduce((a, [, m]) => a + m.idx.length / 3, 0), avg = layers.avg();
  solid.tri = new Int32Array(nt * 3).fill(-1); solid.alb = new Float32Array(nt); solid.day0 = new Float32Array(nt).fill(0.35);
  { const vl = new Float32Array(nInt); let o = 0; for (const [, m] of all) { vl.set(m.v_l, o); o += m.n; } for (let t = 0; t < tI; t++) { const v = solid.idx[t * 3], a = avg[vl[v]]; for (let k = 0; k < 3; k++) solid.tri[t * 3 + k] = solid.idx[t * 3 + k]; solid.alb[t] = Math.min(0.88, (solid.col[v * 3] * a[0] + solid.col[v * 3 + 1] * a[1] + solid.col[v * 3 + 2] * a[2]) / 3 * 1.05); } }
  // הנקודות: כל קודקוד (מעט פנימה מהפינה), ואחריהן מפת הרצפה של כל קומה
  const cell = 0.07, X0 = -9.3, Z0 = -10.9, W = Math.ceil((0.4 - X0) / cell), H = Math.ceil((10.6 - Z0) / cell), nW = wall.basement.at.length + wall.ground.at.length, nP = nInt + W * H * 2 + nW, P = new Float32Array(nP * 3), N = new Float32Array(nP * 3), seen = new Uint8Array(nInt);
  for (let t = 0; t < tI; t++) for (let k = 0; k < 3; k++) { const v = solid.idx[t * 3 + k]; if (seen[v]) continue; seen[v] = 1; for (let q = 0; q < 3; q++) { const c = (solid.pos[solid.idx[t * 3] * 3 + q] + solid.pos[solid.idx[t * 3 + 1] * 3 + q] + solid.pos[solid.idx[t * 3 + 2] * 3 + q]) / 3, p = solid.pos[v * 3 + q], d = Math.hypot(...[0, 1, 2].map((e) => solid.pos[v * 3 + e] - solid.pos[solid.idx[t * 3 + ((k + 1) % 3)] * 3 + e])); P[v * 3 + q] = p + (c - p) * Math.min(0.2, 0.04 / Math.max(0.01, d)); } const nl = Math.hypot(solid.nor[v * 3], solid.nor[v * 3 + 1], solid.nor[v * 3 + 2]) || 1; for (let q = 0; q < 3; q++) N[v * 3 + q] = solid.nor[v * 3 + q] / nl; }
  { let i = nInt; for (const y of [0, 2.9]) for (let z = 0; z < H; z++) for (let x = 0; x < W; x++, i++) { P[i * 3] = X0 + (x + 0.5) * cell; P[i * 3 + 1] = y + 0.004; P[i * 3 + 2] = Z0 + (z + 0.5) * cell; N[i * 3 + 1] = 1; } let k = i * 3; for (const f of ['basement', 'ground']) { P.set(wall[f].P, k); N.set(wall[f].N, k); k += wall[f].P.length; } }
  const lamps = []; for (const f of ['basement', 'ground']) { const y = FLOOR_Y[f], L = man.floors[f].lights; for (const l of L) if (l.i > 3) lamps.push({ p: [l.p[0], Math.min(l.p[1], 2.62) + y, l.p[2]], I: l.i * (l.spot ? 0.034 : 0.03), r: Math.max(5, l.d * 1.35), spot: l.spot }); for (const r of man.floors[f].rooms) { const b = r.b; if (r.ext || r.name === 'מרפסת' || L.some((l) => l.i > 20 && l.p[0] > b.minX && l.p[0] < b.maxX && l.p[2] > b.minZ && l.p[2] < b.maxZ)) continue; lamps.push({ p: [r.c[0], 2.5 + y, r.c[2] ?? r.c[1]], I: 0.95, r: 5, spot: 1 }); } }
  if (process.argv.includes('--nobake')) return { out, parts, draft: true };
  log('נקודות לאפייה', nP, 'משולשים חוסמים', nt, 'נורות', lamps.length);
  const R = await bake(solid, { P, N }, lamps, { rays: +(process.env.N7_RAYS || 96) });
  // הרעש של הדגימה: ממוצע עם השכנים על אותו מישור (קירות ותקרות), ובמפת הרצפה — טשטוש קל
  const soft = (A, m, o) => { const nb = Array.from({ length: m.n }, () => []); for (let i = 0; i < m.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = m.idx[i + k], b = m.idx[i + ((k + 1) % 3)]; if (m.nor[a * 3] * m.nor[b * 3] + m.nor[a * 3 + 1] * m.nor[b * 3 + 1] + m.nor[a * 3 + 2] * m.nor[b * 3 + 2] > 0.97) { nb[a].push(b); nb[b].push(a); } } let V = A.slice(o, o + m.n); for (let p = 0; p < 2; p++) V = V.map((v, i) => { const L = nb[i]; if (!L.length) return v; let s = 0; for (const q of L) s += V[q]; return v * 0.5 + (s / L.length) * 0.5; }); return V; };
  const blur = (A) => { let V = A; for (let p = 0; p < 2; p++) { const O = V.slice(); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i; O[k] = V[k] * 0.28 + (V[k - 1] + V[k + 1] + V[k - W] + V[k + W]) * 0.12 + (V[k - W - 1] + V[k - W + 1] + V[k + W - 1] + V[k + W + 1]) * 0.06; } V = O; } return V; };
  let o = 0; for (const [f, m] of all) { for (const k of ['lamp', 'day', 'ao']) out[f][k] = soft(R[k], m, o); o += m.n; }
  [0, 1].forEach((i) => { out[i ? 'ground' : 'basement'].map = Object.fromEntries(['lamp', 'day', 'ao'].map((k) => [k, blur(R[k].slice(o + i * W * H, o + (i + 1) * W * H))])); });
  o += 2 * W * H; for (const f of ['basement', 'ground']) { out[f].wall = chartMap(wall[f], R, o); o += wall[f].at.length; }
  return { out, parts, grid: { x0: X0, z0: Z0, cell, W, H }, lamps };
}
