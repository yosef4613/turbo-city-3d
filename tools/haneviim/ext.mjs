// בית השכן (גרסה 7) — מבחוץ: שכבות המעטפת, הדירה שמעל, הגג, הבית הצמוד, החצר והריהוט שלה → רשת קרובה (חומר הבית, material.js) ורחוקה.
// נקרא מ-build.mjs. הצירים: x, z כמו במקור; y מוזז ב-2.9 (המרתף = 0).
import { weld, pick, shift, concat, components, simplify, box, axis, prismRod, compact, PIN, slab, punch, STAIR_HOLE } from './mesh.mjs';
import { bvhOf, openness, cullHidden } from './rays.mjs';

export const K = { plain: 0, stone: 1, plaster: 2, wood: 3, tile: 4, paving: 5, grass: 6, fabric: 7, metal: 8, glass: 9, roof: 10, soil: 11, lamp: 12, lacquer: 13, marble: 14, leaf: 15, asphalt: 16 };
export const INNER = { basement: [[.3, 10.45], [-5.12, 10.45], [-5.12, 7.05], [-7.9, 7.05], [-7.98, 0], [-7.3, 0], [-7.3, -3.44], [-9.2, -3.44], [-9.2, -4.55], [-8.34, -10.8], [.3, -10.8]], ground: [[.3, 7.8], [-5.1, 7.8], [-5.1, 6.66], [-7.95, 6.66], [-7.95, -.35], [-7.1, -.35], [-7.1, -3.46], [-6.77, -3.46], [-6.77, -9.65], [.3, -9.65]] };
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// השער אל השביל (מול הדלת), והשביל עצמו: [x0, z0, x1, z1]
export const GATE = { x: -11.86, z0: 0.12, z1: 1.72 };
export const DRIVE = [[-17.3, -0.6, -14.1, 21.4], [-17.3, -4.5, -13.2, -0.6], [-14.1, -0.6, -13.0, 2.05]];
// סוג החומר לפי הטקסטורה, ואם אין — לפי הצבע והמתכתיות
const TEX = { cjf5ejr1les15y: 'stone', c1lc5osamdgn69: 'stone2', c1buxtx1q2rvg2: 'plaster', c18jpkao5rf6yv: 'swatch', c1ceb6ehdc5qdw: 'paving', chcyoh61aavvan: 'grass', cqgugrwhbxh85: 'leaf', ctp720x18ekqt6: 'pave', c1vm19sy12bvu0l: 'lawn', c1lfmn3v1f3qb60: 'soil', c1ynxnpqtoo42b: 'bark', cowx39nbswqwe: 'olive', c1utim261qd5d0d: 'plain', c1llln7813n1ytr: 'soil', cusysudapr93y: 'wood', cqbkii5p228hy: 'rug', cpog5sm1276ikh: 'plain', c1wwc7x0107wudd: 'tuft', cjpvcfl286eq: 'leaf', c1eb4a3d172i1h0: 'leaf', c1nbcoig1cyv5xd: 'flower', c1nbqqiyi4nrgv: 'geran', c38vdsn3kugjg: 'rosem', cj0a9we117nzdt: 'vine', c13xq5sr1p62due: 'wood' };
// אבן ירושלמית חמה (כמו שאר הבתים בגבעה), מסגרות וספים, גג בטון, קירות תומכים
const hex = (h) => [h >> 16, (h >> 8) & 255, h & 255].map(lin), STONE = hex(0xf4dfb8), STONE2 = hex(0xe7d5b4), TRIM = hex(0xf4deb4), ROOF = hex(0xd9d3c6), WALL = hex(0xdfcda6), PAVE = hex(0xe2cfa8), METAL = hex(0x2b2e2f);
// מדף צר (סף, כרכוב): הפאה העליונה כהה מעט — בשמש הצהריים היא הייתה קו לבן מנוקד
function ledge(M) { for (let i = 0; i < M.idx.length; i += 3) { const V = [0, 1, 2].map((k) => M.idx[i + k] * 3); if (M.nor[V[0] + 1] < 0.9) continue; const e = [0, 1, 2].map((k) => Math.hypot(M.pos[V[k]] - M.pos[V[(k + 1) % 3]], M.pos[V[k] + 2] - M.pos[V[(k + 1) % 3] + 2])), a = Math.max(...e), p = (e[0] + e[1] + e[2]) / 2, h = (2 * Math.sqrt(Math.max(0, p * (p - e[0]) * (p - e[1]) * (p - e[2])))) / (a || 1); if (h < 0.17) for (const v of V) if (!M.dk || !M.dk.has(v)) { (M.dk ||= new Set()).add(v); for (let k = 0; k < 3; k++) M.col[v + k] *= [0.42, 0.45, 0.55][k]; } } delete M.dk; return M; }
export function buildExt(src, texel, report, ground) {
  const { man, geos } = src, near = [], glass = [];
  let win = 0;
  const avg = (t) => man.texs[t].a.slice(0, 3).map(lin);
  const put = (M, kind, { bake = 0, list = near } = {}) => { if (M.idx.length) list.push({ ...M, v_k: new Float32Array(M.n).fill(kind), v_b: new Float32Array(M.n).fill(bake) }); };
  const tint = (M, c) => { const col = M.col.slice(); for (let i = 0; i < col.length; i++) col[i] *= c[i % 3]; return { ...M, col }; };
  const flat = (M, c) => { const col = new Float32Array(M.n * 3); for (let i = 0; i < col.length; i++) col[i] = c[i % 3]; return { ...M, col }; };
  // מוטות דקים (מעקות, רגליים) → מנסרות; השאר — פישוט
  const rods = (M, { err = 0.012, thin = 0.03, seg = 3, keep = 1 } = {}) => concatOr(components(M).map((C, i) => { if (keep < 1 && hash(i) > keep) return null; const A = axis(C); if (A.r < thin && A.L > A.r * 6) return prismRod(C, A, seg); return simplify(C, err); }).filter(Boolean), M);
  const concatOr = (L, M) => (L.length ? concat(L) : { ...M, n: 0, pos: new Float32Array(0), nor: new Float32Array(0), col: new Float32Array(0), uv: new Float32Array(0), idx: new Uint32Array(0) });

  // הבית הצמוד (רקע): מוט מעקה אחד מכל שלושה, מעט עבה יותר; מסגרות החלונות — קופסה בלי הפאות הנסתרות
  // ---------- ההתאמה למגרש שלנו: שער ומדרגות אל השביל, קיר ומעקה לרחבה הצפונית (במקור — הרחוב), השביל והחניה על הקרקע ----------
  function boxes(kind, col, L) {
    const P = [], N = [], idx = [];
    for (const [x0, y0, z0, x1, y1, z1, skip = ''] of L) for (const [n, q] of [[[1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]], [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]], [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]], [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]], [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]]]) { if (skip === 'top' && !n[1]) continue; const o = P.length / 3; for (const v of q) { P.push(...v); N.push(...n); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const n = P.length / 3; put({ n, pos: Float32Array.from(P), nor: Float32Array.from(N), col: Float32Array.from({ length: n * 3 }, (_, i) => col[i % 3]), uv: new Float32Array(n * 2), idx: Uint32Array.from(idx) }, kind);
  }
  function pave(x0, z0, x1, z1, step = 1.6) { // ריצוף שיושב על הקרקע
    const a = Math.max(1, Math.round((x1 - x0) / step)), b = Math.max(1, Math.round((z1 - z0) / step)), P = [], N = [], idx = [], H = (x, z) => ground(x, z) + 0.05;
    for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const x = x0 + ((x1 - x0) * i) / a, z = z0 + ((z1 - z0) * j) / b, gx = (H(x + 0.5, z) - H(x - 0.5, z)), gz = (H(x, z + 0.5) - H(x, z - 0.5)), l = Math.hypot(gx, 1, gz); P.push(x, H(x, z), z); N.push(-gx / l, 1 / l, -gz / l); }
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const o = j * (a + 1) + i; idx.push(o, o + a + 1, o + a + 2, o, o + a + 2, o + 1); }
    const n = P.length / 3; put({ n, pos: Float32Array.from(P), nor: Float32Array.from(N), col: Float32Array.from({ length: n * 3 }, (_, i) => hex(0xcdbf9f)[i % 3]), uv: new Float32Array(n * 2), idx: Uint32Array.from(idx) }, K.paving);
  }
  // כורסת ביצה קלועה: קליפה של פסים (קווי אורך ורוחב) עם פתח מלפנים, כרית, ורגל עם צלב. (x, z) — המרכז, d — לאן פונים (1 = מזרחה), y0 — הרצפה
  function eggChair(x, z, y0, d) {
    const cy = y0 + 0.9, R = [0.36, 0.53, 0.4], P = [], N = [], idx = [], pt = (u, v, k = 1) => [x + d * Math.cos(u) * Math.cos(v) * R[0] * k, cy + Math.sin(v) * R[1] * k, z + Math.sin(u) * Math.cos(v) * R[2] * k];
    const open = (u, v) => Math.cos(u) * Math.cos(v) > 0.42 && v > -0.62; // הפתח
    const strip = (L, w, dir) => { for (let i = 0; i + 1 < L.length; i++) { const [u0, v0] = L[i], [u1, v1] = L[i + 1]; if (open(u0, v0) || open(u1, v1)) continue; const q = dir ? [pt(u0 - w, v0), pt(u0 + w, v0), pt(u1 + w, v1), pt(u1 - w, v1)] : [pt(u0, v0 - w), pt(u1, v1 - w), pt(u1, v1 + w), pt(u0, v0 + w)], n = [d * Math.cos((u0 + u1) / 2) * Math.cos(v0), Math.sin((v0 + v1) / 2), Math.sin((u0 + u1) / 2) * Math.cos(v0)], o = P.length / 3; for (const s of [1, -1]) for (const c of q) { P.push(...c); N.push(...n.map((e) => e * s)); } const f = d > 0 ? 1 : -1; const T = [[0, 1, 2], [0, 2, 3]]; for (const [a, b, c] of T) { idx.push(...(f > 0 ? [o + a, o + c, o + b] : [o + a, o + b, o + c])); idx.push(...(f > 0 ? [o + 4 + a, o + 4 + b, o + 4 + c] : [o + 4 + a, o + 4 + c, o + 4 + b])); } } };
    for (let i = 0; i < 15; i++) { const u = (i / 15) * 6.2832; strip(Array.from({ length: 7 }, (_, k) => [u, -1.35 + k * 0.45]), 0.062, true); }
    for (const v of [-1.0, -0.62, -0.25, 0.12, 0.5, 0.9]) strip(Array.from({ length: 13 }, (_, k) => [(k / 12) * 6.2832, v]), 0.055, false);
    const mk = (P, N, idx, c, k) => { const n = P.length / 3; put({ n, pos: Float32Array.from(P), nor: Float32Array.from(N), col: Float32Array.from({ length: n * 3 }, (_, i) => c[i % 3]), uv: new Float32Array(n * 2), idx: Uint32Array.from(idx) }, k); };
    mk(P, N, idx, [0.45, 0.31, 0.16], K.plain);
    { const P2 = [], N2 = [], I2 = [], A = 8, B = 4; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const u = (i / A) * 6.2832, v = -1.5708 + (j / B) * 3.1416, n = [Math.cos(u) * Math.cos(v), Math.sin(v), Math.sin(u) * Math.cos(v)]; P2.push(x + d * 0.05 + n[0] * 0.28, cy - 0.34 + n[1] * 0.1, z + n[2] * 0.31); N2.push(...n); } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const o = j * (A + 1) + i; I2.push(o, o + A + 1, o + A + 2, o, o + A + 2, o + 1); } mk(P2, N2, I2, [0.62, 0.52, 0.36], K.fabric); }
    boxes(K.metal, METAL, [[x - 0.03, y0 + 0.03, z - 0.03, x + 0.03, y0 + 0.4, z + 0.03], [x - 0.27, y0, z - 0.025, x + 0.27, y0 + 0.03, z + 0.025], [x - 0.025, y0, z - 0.27, x + 0.025, y0 + 0.03, z + 0.27]]);
  }
  function site() {
    eggChair(-3.2, 8.36, 2.9, 1); eggChair(-0.3, 8.36, 2.9, -1);
    const g = GATE, drop = -ground(g.x - 1.5, (g.z0 + g.z1) / 2), n = Math.ceil(drop / 0.17), rise = drop / n, L = [];
    for (let i = 0; i < n; i++) L.push([g.x - 0.32 * (i + 1), -drop - 0.4, g.z0, g.x - 0.32 * i, -rise * (i + 1) + 0.0, g.z1]);
    L.pop(); // המדרגה האחרונה היא הקרקע
    boxes(K.marble, TRIM, L);
    g.steps = { n, rise, drop };
    // קיר תומך מתחת לסף השער, ועמודים
    boxes(K.stone, WALL, [[g.x - 0.02, -drop - 0.5, g.z0 - 0.1, g.x + 0.24, 0, g.z1 + 0.1], [g.x - 0.12, -drop - 0.4, g.z0 - 0.34, g.x + 0.24, 1.25, g.z0], [g.x - 0.12, -drop - 0.4, g.z1, g.x + 0.24, 1.25, g.z1 + 0.34]]);
    boxes(K.plaster, TRIM, [[g.x - 0.17, 1.25, g.z0 - 0.39, g.x + 0.29, 1.32, g.z0 + 0.05], [g.x - 0.17, 1.25, g.z1 - 0.05, g.x + 0.29, 1.32, g.z1 + 0.39]]);
    boxes(K.lamp, hex(0xfff2d8), [[g.x - 0.02, 1.32, g.z0 - 0.25, g.x + 0.14, 1.52, g.z0 - 0.09], [g.x - 0.02, 1.32, g.z1 + 0.09, g.x + 0.14, 1.52, g.z1 + 0.25]]);
    // הרחבה הצפונית: מפלס 2.9, קיר עד הקרקע ומעקה אבן
    const zN = -15.95, lo = Math.min(ground(-9.9, zN), ground(9, zN)) - 0.5;
    boxes(K.paving, PAVE, [[-0.8, 2.6, zN, 8.95, 2.885, -10.3, 'top']]);
    boxes(K.stone, WALL, [[-10.0, lo, zN - 0.12, 8.95, 3.75, zN + 0.12]]);
    boxes(K.plaster, TRIM, [[-10.06, 3.75, zN - 0.17, 9.0, 3.82, zN + 0.17]]);
    boxes(K.plaster, ROOF, [[-7.96, 2.84, 6.6, -5.1, 2.915, 7.12, 'top']]); // הגג הצר מעל קיר המטבח (במקור הוא פתוח)
    for (const q of DRIVE) pave(...q);
  }
  const slim = (M) => { let i = 0; return concatOr(components(M).map((C) => { const A = axis(C), B = box(C); if (A.r < 0.02 && A.L < 1.3 && Math.abs(A.d[1]) > 0.9) return i++ % 3 ? null : prismRod(C, { ...A, r: A.r * 1.6 }); if (A.r < 0.05 && A.L > A.r * 6) return prismRod(C, A); if (Math.max(...B.s) < 0.2) return null; return simplify(C, 0.1, { nw: 0.002 }); }).filter(Boolean), M); };

  // הגדר מול השער: מוטות בתחום הפתח נמחקים, והקורות מתקצרות
  function gap(M) {
    const a = GATE.z0 - 0.2, b = GATE.z1 + 0.3;
    return concatOr(components(weld(M)).map((C) => { const B = box(C), z = B.c[2]; if (B.a[0] > -13 && B.b[2] < 6 && B.a[2] > -5.3 && B.s[2] < 0.6 && z > a && z < b) return null; if (B.s[2] > 3 && B.a[2] < a + 0.15 && B.b[2] > b && B.a[0] < -11) for (let i = 0; i < C.n; i++) if (C.pos[i * 3 + 2] < b) { const t = (b - C.pos[i * 3 + 2]) / B.s[2]; C.pos[i * 3 + 2] = b; C.pos[i * 3] += (B.a[0] - B.b[0]) * t; } return C; }).filter(Boolean), M);
  }
  // הכנפיים של ארבע הדלתות החיצוניות. הכניסה והדלת לרחבה — כנפיים שנפתחות במשחק (doorleaf.js), והשתיים האחרות — עם החלונות (מוסתרות כשנמצאים בפנים)
  const LEAF = [[-7.86, 0.89, 0, 1], [-6.65, -8.75, 2.9, 1], [-4.08, 7.71, 2.9, 0], [-1.23, -9.54, 2.9, 0]];
  // הכנפיים של דלתות ההזזה (לחצר, ומחדר ההורים למרפסת) — גם הן עם החלונות
  const leafOf = (C) => { const B = box(C), h = B.s[1]; if ((B.a[0] > -5.07 && B.b[0] < -4.94 && B.a[2] > 7.13 && B.b[2] < 9.89 && B.b[1] < 2.5) || (B.a[0] > -2.65 && B.b[0] < -0.9 && B.a[2] > 7.6 && B.b[2] < 7.76 && B.a[1] > 2.9 && B.b[1] < 5.4)) return 9; return LEAF.findIndex(([x, z, y]) => Math.abs(B.c[0] - x) < 0.1 && Math.abs(B.c[2] - z) < 0.1 && B.a[1] > y - 0.05 && B.b[1] < y + 2.3 && (C.idx.length / 3 < 20 || (x === -6.65 && C.idx.length / 3 === 30 && B.a[1] > y + 0.01)) && (h > 0.5 || B.s.every((v) => v < 1))); };
  // הבית הצמוד: מסגרות וספים — רק הפאה שפונה החוצה (והפאות הגדולות); הצדדים ברוחב סנטימטרים לא נראים
  const facade = (M) => concatOr(components(M).map((C) => {
    const S = {}, B = box(C); if (Math.max(...B.s) > 4) return C;
    const tri = (i) => { const p = [0, 1, 2].map((k) => C.idx[i + k] * 3), e = [0, 1, 2].map((k) => C.pos[p[1] + k] - C.pos[p[0] + k]), f = [0, 1, 2].map((k) => C.pos[p[2] + k] - C.pos[p[0] + k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], a = Math.hypot(...n) / 2; return { a, n: n.map((v) => v / (2 * a || 1)) }; };
    for (let i = 0; i < C.idx.length; i += 3) { const { a, n } = tri(i); if (Math.abs(n[1]) > 0.5) continue; const k = Math.abs(n[0]) > Math.abs(n[2]) ? (B.c[0] > 4.5 ? 'x1' : 'x-1') : (B.c[2] > -2 ? 'z1' : 'z-1'); S[k] = (S[k] || 0) + a; }
    const best = Object.entries(S).sort((a, b) => b[1] - a[1])[0]; if (!best) return C; const ax = best[0][0] === 'x' ? 0 : 2, sg = +best[0].slice(1), keep = [];
    for (let i = 0; i < C.idx.length; i += 3) { const { a, n } = tri(i); if (n[ax] * sg > 0.7 || a > 0.12) keep.push(C.idx[i], C.idx[i + 1], C.idx[i + 2]); }
    return compact({ ...C, idx: Uint32Array.from(keep) });
  }).filter((C) => C.idx.length), M);
  function one(layer, b, M) {
    const m = man.mats[b.m], t = m.maps && m.maps.map ? m.maps.map.t : null, T = t ? TEX[t] || 'plain' : null, nb = layer === 'neighbour', n0 = M.idx.length / 3;
    if (!n0) return;
    if (layer === 'yard' && b.m === '45hsihkp614n') M = gap(M);
    if (layer === 'shell' || layer === 'first') { M = { ...M, pos: M.pos.slice() }; for (let i = 0; i < M.n; i++) { const [x, y, z] = [0, 1, 2].map((k) => M.pos[i * 3 + k]); if (x > -5.12 && x < 0.3 && z > 7 && z < 9 && y > 2.6 && y < 2.8) M.pos[i * 3 + 1] = 2.83; } } // תחתית המרפסת ירדה אל תוך פינת האוכל
    if (layer === 'yard') M = concatOr(components(weld(M)).filter((C) => { const B = box(C); return !(B.a[2] > -0.2 && B.b[2] < 2.12 && B.a[0] > -12.4 && B.b[0] < -11.2 && B.a[1] > -1.6 && B.b[1] < 1.8); }), M); // קטע הקיר הנמוך שבמקום השער
    if (layer === 'yard') { M = { ...M, pos: M.pos.slice() }; for (let i = 0; i < M.n; i++) if (M.pos[i * 3] > 0 && M.pos[i * 3] < 0.16 && M.pos[i * 3 + 2] > 6.9) M.pos[i * 3] = 0.2; } // קיר הגבול חופף לקיר הפנימי של פינת האוכל
    M = weld(M);
    const before = near.length ? near.reduce((a, q) => a + q.idx.length / 3, 0) : 0, gb = glass.reduce((a, q) => a + q.idx.length / 3, 0);
    if (layer === 'shell' && !m.t && !m.em) { const keep = []; for (const C of components(M)) { const i = leafOf(C); if (i < 0) keep.push(C); else if (i >= 9 || !LEAF[i][3]) put(flat(C, METAL), K.lacquer, { list: glass }); } M = concatOr(keep, M); if (!M.idx.length) return; M = concatOr([slab(M, 1, -9, 2.6), punch(slab(M, 1, 2.6, 2.895), STAIR_HOLE), slab(M, 1, 2.895, 99)].filter((q) => q.idx.length), M); }
    const lum = M.n ? (M.col[0] + M.col[1] + M.col[2]) / 3 : 0;
    if (T === 'stone' || T === 'stone2') put(simplify(flat(M, nb ? STONE2 : STONE), nb ? 0.02 : 0.004), K.stone);
    else if (T === 'plaster') put(ledge((nb ? facade : (q) => q)(simplify(lum < 0.3 ? tint(M, avg(t)) : flat(M, layer === 'yard' ? WALL : M.col[2] / M.col[0] > 0.86 ? ROOF : nb ? STONE2 : TRIM), nb ? 0.03 : 0.006))), layer === 'yard' ? K.stone : lum < 0.3 ? K.wood : K.plaster);
    else if (T === 'swatch') { // לוח צבעים קטן: הצבע לפי ה-uv
      const col = new Float32Array(M.n * 3); for (let i = 0; i < M.n; i++) { const c = texel(t, M.uv[i * 2], M.uv[i * 2 + 1], m.maps.map); for (let k = 0; k < 3; k++) col[i * 3 + k] = c[k] * M.col[i * 3 + k]; }
      put(rods({ ...M, col }, { err: nb ? 0.03 : 0.012, thin: 0.02 }), K.lacquer);
    } else if (T === 'pave' || T === 'paving') put(simplify(tint(M, avg(t)), 0.003), K.paving);
    else if (T === 'lawn' || T === 'grass') put(simplify(tint(M, avg(t)), 0.01), K.grass);
    else if (T === 'soil') put(simplify(tint(M, avg(t)), 0.03), K.soil);
    else if (T === 'leaf') put(tint(simplify(M, 0.03, { nw: 0.004, ratio: nb ? 0.3 : 0.45 }), avg(t).map((v) => v * 1.1)), K.leaf);
    else if (T === 'bark') put(tint(simplify(M, 0.012, { nw: 0.004 }), avg(t)), K.wood);
    else if (T === 'wood') put(tint(rods(M, { err: 0.006 }), avg(t)), K.wood);
    else if (T === 'rug') put(tint(simplify(M, 0.01), avg(t)), K.fabric);
    else if (T === 'olive') leafCards(M, [[0.1, 0.13, 0.065], [0.17, 0.2, 0.13], [0.065, 0.09, 0.04]], { n: 3, len: 0.24, w: 0.09, keep: 0.76 });
    else if (T === 'tuft') tufts(M);
    else if (T === 'flower') leafCards(M, [[0.18, 0.26, 0.1], [0.2, 0.28, 0.12], [0.29, 0.17, 0.55], [0.36, 0.22, 0.62]], { n: 5, len: 0.26, w: 0.03, up: true });
    else if (T === 'geran') leafCards(M, [[0.1, 0.22, 0.05], [0.12, 0.26, 0.07], [0.6, 0.06, 0.04]], { n: 5, len: 0.1, w: 0.09 });
    else if (T === 'rosem' || T === 'vine') leafCards(M, [[0.12, 0.2, 0.09], [0.16, 0.24, 0.12]], { n: 4, len: 0.2, w: 0.03, up: T === 'rosem' });
    else if (T) put(tint(simplify(M, 0.012, { nw: 0.006 }), avg(t)), K.plain);
    else if (m.t) { if (!nb) return; put(flat(simplify(M, 0.05), [0.09, 0.11, 0.115]), K.glass, { bake: 0.1, list: glass }); } // שמשות שקופות: הלוח הכהה שמאחוריהן הופך לזכוכית
    else if (m.em && lum < 0.1) for (const C of components(M)) { const h = hash(win++ * 3.7 + 1), lit = h < 0.72 ? 0.42 + 0.4 * h : 0.12; put(flat(simplify(C, 0.01), [0.075, 0.1, 0.098]), K.glass, { bake: lit, list: glass }); }
    else if (m.em) put(simplify(M, 0.01), K.lamp);
    else if (lum > 0.55 && ['shell', 'first', 'roof', 'neighbour'].includes(layer)) { for (const C of components(M)) if (!nb) put(simplify(C, 0.02), K.fabric, { bake: 0, list: glass }); } // וילונות
    else if (nb) put(facade(slim(M)), m.m > 0.2 ? K.metal : K.plain);
    else if (m.m > 0.2) put(rods(M), K.metal);
    else if (m.maps && m.maps.normalMap && t == null) put(simplify(M, 0.02, { nw: 0.004 }), K.fabric);
    else put(rods(M, { err: 0.01 }), lum > 0.5 ? K.marble : K.plain);
    report.push([layer, T || (m.em ? 'em' : m.t ? 'glass' : 'color'), b.m, n0, near.reduce((a, q) => a + q.idx.length / 3, 0) - before, glass.reduce((a, q) => a + q.idx.length / 3, 0) - gb]);
  }
  // כרטיסי עלים (תמונה שקופה) → עלים ממש: מעוינים דקים בתוך מישור הכרטיס
  let seed = 1;
  const rnd = () => hash(seed++ * 1.37);
  function leafCards(M, cols, { n, len, w, up = false, keep = 1 }) {
    const P = [], N = [], C = [], idx = [];
    for (const Q of components(M, 2e3)) {
      if (rnd() > keep) continue;
      const B = box(Q), nx = Q.nor[0], ny = Q.nor[1], nz = Q.nor[2], cnt = Math.max(1, Math.round(n * Math.min(2.5, Math.max(1, Q.idx.length / 6 / 4))));
      for (let i = 0; i < cnt; i++) {
        const ti = Math.floor(rnd() * (Q.idx.length / 3)) * 3; let a = rnd(), b = rnd(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
        const V = [0, 1, 2].map((k) => Q.idx[ti + k]), p = [0, 1, 2].map((k) => Q.pos[V[0] * 3 + k] * (1 - a - b) + Q.pos[V[1] * 3 + k] * a + Q.pos[V[2] * 3 + k] * b);
        let d = up ? [rnd() * 0.5 - 0.25, 1, rnd() * 0.5 - 0.25] : [rnd() - 0.5, rnd() * 0.7 - 0.55, rnd() - 0.5]; let l = Math.hypot(...d); d = d.map((v) => v / l);
        let e = [rnd() - 0.5, rnd() * 0.4, rnd() - 0.5]; const q = d[0] * e[0] + d[1] * e[1] + d[2] * e[2]; e = e.map((v, k) => v - d[k] * q); l = Math.hypot(...e) || 1; e = e.map((v) => v / l);
        const L = len * (0.7 + 0.6 * rnd()), W2 = w * (0.7 + 0.6 * rnd()) / 2, c = cols[Math.floor(rnd() * cols.length)], o = P.length / 3, f = 0.8 + 0.4 * rnd();
        if (up) p[1] = B.a[1] + rnd() * 0.05;
        const pts = [p.map((v, k) => v + e[k] * W2), p.map((v, k) => v + d[k] * L), p.map((v, k) => v - e[k] * W2)];
        for (const s of pts) { P.push(...s); N.push(nx * 0.3, Math.max(0.55, ny), nz * 0.3); C.push(c[0] * f, c[1] * f, c[2] * f); }
        idx.push(o, o + 1, o + 2, o, o + 2, o + 1);
      }
    }
    put({ n: P.length / 3, pos: Float32Array.from(P), nor: Float32Array.from(N), col: Float32Array.from(C), uv: new Float32Array(P.length / 3 * 2), idx: Uint32Array.from(idx) }, K.leaf);
  }
  function tufts(M) { // ציציות דשא: אחת מכמה, להב־שניים
    const L = components(M, 2e3), P = [], N = [], C = [], idx = [], each = Math.max(1, Math.round(L.length / 200));
    L.forEach((Q, i) => { if (i % each) return; const B = box(Q); for (let j = 0; j < 2; j++) { const o = P.length / 3, x = B.c[0] + (rnd() - 0.5) * 0.06, z = B.c[2] + (rnd() - 0.5) * 0.06, h = Math.max(0.06, B.s[1]) * (0.8 + rnd() * 0.5), a = rnd() * 6.28, w = 0.014, f = 0.8 + 0.5 * rnd(); P.push(x - Math.cos(a) * w, B.a[1], z - Math.sin(a) * w, x + Math.cos(a) * w, B.a[1], z + Math.sin(a) * w, x + (rnd() - 0.5) * 0.07, B.a[1] + h, z + (rnd() - 0.5) * 0.07); for (let k = 0; k < 3; k++) { N.push(0, 1, 0); C.push(0.1 * f, 0.24 * f, 0.045 * f); } idx.push(o, o + 1, o + 2, o, o + 2, o + 1); } });
    put({ n: P.length / 3, pos: Float32Array.from(P), nor: Float32Array.from(N), col: Float32Array.from(C), uv: new Float32Array(P.length / 3 * 2), idx: Uint32Array.from(idx) }, K.leaf);
  }
  for (const layer of ['shell', 'first', 'roof', 'neighbour', 'yard']) for (const b of man.site.layers[layer]) one(layer, b, shift(geos.get(b.g), 0, 2.9, 0));
  for (const f of ['basement', 'ground']) for (const b of man.floors[f].batches) {
    if (b.mv || b.l === 'fence' || (f === 'ground' && (geos.get(b.g).names || []).includes('external-stair-reversed') && geos.get(b.g).names.length === 1)) continue; // המדרגות מופיעות בשתי הקומות
    const y = f === 'ground' ? 2.9 : 0, P = INNER[f];
    const M = pick(geos.get(b.g), (c) => !PIN(c[0], c[2], P) && !(egg(c, f) && (geos.get(b.g).names || []).some((q) => q.includes('egg-chairs'))) && !innerWall(b, c, f) && !(f === 'ground' && c[1] < -0.35));
    one(f + '-' + b.l, b, shift(M, 0, y, 0));
  }
  site();
  // פאות שנוגעות בקיר או סגורות בתוך גוף אחר — נמחקות; וצל מגע אפוי בצבע של חפצים קטנים (לא על קירות גדולים: אין שם מספיק קודקודים)
  const solid = concat([...near, ...glass].filter((M) => M.v_k[0] !== K.leaf)), cut = (L) => cullHidden(L, solid).map((M, i) => (L[i].v_k[0] === K.leaf ? L[i] : compact(M))).filter((M) => M.idx.length);
  { const a = cut(near), g = cut(glass); near.length = glass.length = 0; near.push(...a); glass.push(...g); }
  const BV = bvhOf(solid);
  for (let j = 0; j < near.length; j++) near[j] = concat(components(near[j]).map((C) => { const B = box(C); if (C.v_k[0] === K.leaf || Math.max(...B.s) > 3.2) return C; for (let i = 0; i < C.n; i++) { const N = [0, 1, 2].map((k) => C.nor[i * 3 + k]), o = openness(BV, [0, 1, 2].map((k) => C.pos[i * 3 + k]), N, 24, 1.6, 1), f = 0.5 + Math.round(5 * Math.min(1, o * 1.25)) * 0.1; for (let k = 0; k < 3; k++) C.col[i * 3 + k] *= f; } return C; }));
  // מרחוק: רק מה שנראה מ-150 מ' ומעלה — גופים גדולים, בפישוט גס
  const pickFar = (L, err) => L.flatMap((M) => components(M, 200).filter((C) => { const s = box(C).s.slice().sort((a, b) => b - a); return s[1] > 1.15 && s[0] > 1.8 && (M.v_k[0] !== K.leaf || s[0] > 1.5); }).map((C) => simplify(C, err, { nw: 0.002 })));
  const N = concat(near), leaves = concat(near.filter((M) => M.v_k[0] === K.leaf)), big = pickFar(near.filter((M) => M.v_k[0] !== K.leaf), 0.25), G = pickFar(glass.filter((M) => M.v_k[0] === K.glass), 0.05);
  const lv = []; for (let i = 0; i < leaves.idx.length; i += 6 * 36) lv.push(...leaves.idx.slice(i, i + 6)); // העץ: עלה אחד מ-36, מוגדל
  const O = compact({ ...leaves, idx: Uint32Array.from(lv) }); for (let i = 0; i < O.n; i += 3) { const c = [0, 1, 2].map((k) => (O.pos[i * 3 + k] + O.pos[i * 3 + 3 + k] + O.pos[i * 3 + 6 + k]) / 3); for (let v = i; v < i + 3; v++) for (let k = 0; k < 3; k++) O.pos[v * 3 + k] = c[k] + (O.pos[v * 3 + k] - c[k]) * 3; }
  return { near: N, glass: concat(glass), far: concat([...big, ...G, O]) };
}
// הצד החיצוני של הקירות הפנימיים — מאחורי האבן
function innerWall(b, c, f) { return b.l === 'in' && (b.v || /^(1arot5r1jmfa4d|1msjj811hcr0jv|o2xqf7eoxt8x)$/.test(b.m)); }
// כורסאות הביצה במרפסת — נבנות אצלנו, למטה ב-eggChair (הקליעה במקור: 66 אלף משולשים)
export function egg(c, f) { return f === 'ground' && c[2] > 7.75 && c[0] > -4.9; }
