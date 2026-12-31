// ספארי טורבו — המבנים: קרקע ודרכים, השער, הקופה, כפר המבקרים, הקיוסק, המרפאה (גם מבפנים), שביל התצפית והמגדל, הגדרות, אזור האריות,
// הסלעים, הבריכות והעצים. במסגרת המקומית (u מזרחה, v דרומה), בחומרים של העיר — ערכת הבנייה של החווה (farm/site_kit.js).
import { Geo, K, P0, C, LAMP, GLOW, SHINGLE, RIB, NIGHT, col, mixCol, hash1, roomLight } from '../farm/site_kit.js';
import { farShape } from '../animals/kit.js';
import { WILD } from '../animals/wild_table.js';
import { ACACIA, APES, BOOTH, BOUNDS, CLINIC, DECK, ENTRY, GATE, HERDS, HILL, JEEPS, KIOSK, LION_GATES, LIONS, LOOP, MOUNDS, NAMES, PARK, ROAD_W, ROCKS, SCATTER, WATERS, YARD, herdAt, hillH, loopAt, moundH } from '../../shared/safari.js';

const DIRT = [K.DIRT, 0, 3, 0], ROCKP = [K.ROCK, 0, 3, 0], STRAW = SHINGLE(2), TAU = Math.PI * 2, BARK = '#6b5236', LOG = '#8a6a45', DECKC = '#a07c52';
const nz = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, h = (p, q) => hash1(p * 7349 + q * 911), s = (t) => t * t * (3 - 2 * t); return (h(i, j) * (1 - s(a)) + h(i + 1, j) * s(a)) * (1 - s(b)) + (h(i, j + 1) * (1 - s(a)) + h(i + 1, j + 1) * s(a)) * s(b); };
const LAWNS = [[50, 37, 9, 7.5], [40, 58, 8, 6], [64, 60, 9, 7], [22, 31, 5, 7]];

// ---------- קרקע ----------
export function* buildGround(k) {
  const grass = col('#b39a5e'), dirt = col('#b89a72'), rut = col('#9a7c58'), mid = col('#ab9264'), grav = col('#c9b894'), grav2 = col('#ab9874'), pave = col('#cdb892'), pave2 = col('#b7a078');
  k.use('ground'); const g = k.g, V = (q) => g.v(q[0][0], q[0][1], q[0][2], 0, 1, 0, q[1][0], q[1][1], q[1][2], q[0][0], q[0][2], ...DIRT);
  const FR = [[-0.66, grass, 0.02], [-0.47, dirt, 0.05], [-0.26, rut, 0.05], [0, mid, 0.07], [0.26, rut, 0.05], [0.47, dirt, 0.05], [0.66, grass, 0.02]];
  // מסלול הנסיעה: רצועה לאורך הנתיב, שוליים לא ישרים וחריצי גלגלים
  const n = LOOP.length, N = LOOP.map((p, i) => { const a = LOOP[(i + n - 1) % n], b = LOOP[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  const pt = (i, f) => { i %= n; const e = Math.abs(f[0]) > 0.6 ? (nz(i * 1.3, f[0] * 9 + 20) - 0.5) * 1.6 : 0, o = f[0] * ROAD_W + Math.sign(f[0]) * e, u = LOOP[i][0] + N[i][0] * o, v = LOOP[i][1] + N[i][1] * o, t = 0.88 + 0.26 * nz(i * 1.7, f[0] * 5 + 30); return [[u, k.HL(u, v) + f[2], v], [f[1][0] * t, f[1][1] * t, f[1][2] * t]]; };
  for (let i = 0; i < n; i++) { if (i % 12 === 11) yield; for (let j = 0; j + 1 < FR.length; j++) { const a = pt(i, FR[j]), b = pt(i + 1, FR[j]), c = pt(i + 1, FR[j + 1]), d = pt(i, FR[j + 1]); V(a); V(c); V(b); V(a); V(d); V(c); } }
  yield;
  // רצועה ישרה: דרך הכניסה, החניון והשבילים
  const field = (u0, v0, u1, v1, st, A, B, lift, edge = 0.5) => {
    const nu = Math.max(1, Math.round((u1 - u0) / st)), nv = Math.max(1, Math.round((v1 - v0) / st));
    const at = (i, j) => { let u = u0 + ((u1 - u0) * i) / nu, v = v0 + ((v1 - v0) * j) / nv; const e = i === 0 || i === nu || j === 0 || j === nv; if (e && edge) { const w = edge * nz(u * 0.3 + 7, v * 0.3); if (i === 0) u += w; if (i === nu) u -= w; if (j === 0) v += w; if (j === nv) v -= w; } let c = mixCol(A, B, Math.min(1, nz(u * 0.22, v * 0.22) * 0.8 + nz(u * 0.7 + 9, v * 0.7) * 0.4)); if (e && edge) c = mixCol(c, grass, 0.4); return [[u, k.HL(u, v) + (e && edge ? lift * 0.5 : lift), v], c]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); V(a); V(d); V(c); V(a); V(c); V(b); }
  };
  field(-3.7, -1.5, 3.7, 10, 1.9, dirt, rut, 0.055, 0.3); yield; field(-7.2, 9, 7.2, 92, 2.4, dirt, grav2, 0.062, 0.4); yield;
  field(PARK.u0, PARK.v0, PARK.u1 + 4, PARK.v1, 3, grav, grav2, 0.052, 0.8); yield;
  field(YARD.u0, YARD.v0, YARD.u1, YARD.v1, 2.6, pave, pave2, 0.058, 0.5); yield;
  // מדשאות מעוגלות בכפר
  for (const [u, v, a, b] of LAWNS) { const m = 26, gA = col('#7f9a4c'), gB = col('#6a8740'), q = (i, r) => { const t = (i / m) * TAU, w = r * (1 + 0.07 * Math.sin(t * 3 + u)), x = u + Math.cos(t) * a * w, z = v + Math.sin(t) * b * w, n = nz(x * 0.5, z * 0.5); return [[x, k.HL(x, z) + (r > 1 ? 0.075 : 0.085), z], r > 1 ? mixCol(pave, pave2, n) : r > 0.9 ? mixCol(mixCol(gA, gB, n), pave, 0.25 + 0.3 * n) : mixCol(gA, gB, n)]; }; for (let i = 0; i < m; i++) for (const [r0, r1] of [[0, 0.5], [0.5, 0.8], [0.8, 0.97], [0.97, 1.2]]) { const A = q(i, r0), B = q(i + 1, r0), D = q(i + 1, r1), E = q(i, r1); if (r0) { V(A); V(B); V(D); } V(A); V(D); V(E); } } yield;
  field(DECK.pad.u0 - 1, 72, DECK.u + 6, 98, 3, grass, dirt, 0.03, 0.8);
  // גבעות נמוכות: הצבע של השטח בשוליים, אדמה וירוק למעלה
  for (const [cu, cv, r, h] of MOUNDS) {
    const m = 30, R = [0, 0.16, 0.32, 0.48, 0.62, 0.76, 0.9], top = col('#958a4b'), low = col('#a69556'), at = (i, q0) => { const a = (i / m) * TAU, q = q0 * (1 + (q0 / 0.9) * (0.1 * Math.sin(a * 3 + cu) + 0.07 * Math.sin(a * 5 + cv) + 0.05 * Math.sin(a * 11 + r))), u = cu + Math.cos(a) * r * q, v = cv + Math.sin(a) * r * q, e = 0.3, y = (x, z) => k.HL(x, z) + moundH(x, z), nx = y(u - e, v) - y(u + e, v), nz_ = y(u, v - e) - y(u, v + e), l = Math.hypot(nx, 2 * e, nz_), c = mixCol(mixCol(top, low, nz(u * 0.35, v * 0.35)), low, Math.min(1, q * 1.15)); return [u, k.HL(u, v) + moundH(u, v) + (q0 > 0.85 ? -0.07 : 0.03), v, nx / l, (2 * e) / l, nz_ / l, c[0], c[1], c[2], u, v, ...DIRT]; };
    for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < m; i++) { const a = at(i, R[j]), b = at(i + 1, R[j]), c = at(i + 1, R[j + 1]), d = at(i, R[j + 1]); if (j) { g.v(...a); g.v(...b); g.v(...c); } g.v(...a); g.v(...c); g.v(...d); }
    const oct = (q) => Array.from({ length: 8 }, (_, i) => [cu + Math.cos((i / 8) * TAU) * r * q, cv + Math.sin((i / 8) * TAU) * r * q]); for (let y = 0.25; y < h - 0.05; y += 0.25) k.walk.push(['floor', oct(Math.sqrt(1 - Math.sqrt(y / h))), k.HL(cu, cv) + y]); // להולך הרגל: מדרגות נמוכות
    yield;
  }
  // מסגרת אבנים סביב הבריכות: מדרון עפר מהשפה החוצה
  for (const P of WATERS) {
    const m = 40, yw = waterY(k, P), R = [[0.96, -0.35, rut], [1.03, 0.1, col('#8f7450')], [1.12, 0.16, mid], [1.34, 0.02, grass]], w = (i) => 1 + 0.05 * Math.sin((i / m) * TAU * 3 + P.u) + 0.04 * Math.sin((i / m) * TAU * 7);
    const deep = col('#2f7a80'), sh = col('#5aa79f'), wq = (i, r, c) => { const a = (i / m) * TAU; return [[P.u + Math.cos(a) * P.a * r * w(i), yw - 0.05, P.v + Math.sin(a) * P.b * r * w(i)], c]; }, O = [[P.u, yw - 0.05, P.v], deep]; for (let i = 0; i < m; i++) { const a = wq(i, 0.8, deep), b = wq(i + 1, 0.8, deep), c = wq(i + 1, 0.99, sh), d = wq(i, 0.99, sh); V(O); V(b); V(a); V(a); V(b); V(c); V(a); V(c); V(d); } // מרחוק: פני המים ברשת הקרקע, בלי קריאה
    const q = (i, r) => { const a = (i / m) * TAU, u = P.u + Math.cos(a) * P.a * r[0] * w(i), v = P.v + Math.sin(a) * P.b * r[0] * w(i), y = r[0] > 1.3 ? k.HL(u, v) + 0.02 : r[0] > 1.1 ? Math.max(yw + r[1], k.HL(u, v) + 0.05) : yw + r[1]; return [[u, y, v], r[2]]; };
    for (let i = 0; i < m; i++) for (let j = 0; j + 1 < R.length; j++) { const a = q(i, R[j]), b = q(i + 1, R[j]), c = q(i + 1, R[j + 1]), d = q(i, R[j + 1]); V(a); V(b); V(c); V(a); V(c); V(d); }
    yield;
  }
}
/** גובה המים: מעט מתחת לנקודה הגבוהה של השפה */
export function waterY(k, P) { let y = -1e9; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; y = Math.max(y, k.HL(P.u + Math.cos(a) * P.a, P.v + Math.sin(a) * P.b)); } return y + 0.1; }
/** רשת המים בפורמט של אגם הפארק (parks/water.js): aCol.r — קרבה לשפה */
export function poolGeo(k, W) {
  const P = [], CO = [], m = 40; for (const Q of WATERS) { const y = waterY(k, Q), w = (i) => 1 + 0.05 * Math.sin((i / m) * TAU * 3 + Q.u) + 0.04 * Math.sin((i / m) * TAU * 7), L = [[0, 0], [0.7, 0.08], [0.93, 0.45], [1.01, 1]], q = (i, r) => { const a = (i / m) * TAU, [x, z] = W(Q.u + Math.cos(a) * Q.a * r * w(i), Q.v + Math.sin(a) * Q.b * r * w(i)); return [x, y, z]; };
    for (let i = 0; i < m; i++) for (let j = 0; j + 1 < L.length; j++) { const a = q(i, L[j][0]), b = q(i + 1, L[j][0]), c = q(i + 1, L[j + 1][0]), d = q(i, L[j + 1][0]), s = [L[j][1], L[j + 1][1]]; const T = j ? [[a, s[0]], [b, s[0]], [c, s[1]], [a, s[0]], [c, s[1]], [d, s[1]]] : [[a, s[0]], [c, s[1]], [d, s[1]]]; for (const [p, e] of T) { P.push(...p); CO.push(e, 0, 0); } } }
  return { P, CO };
}

// ---------- גדרות ----------
// style: 'log' — קורה נמוכה לצד המסלול · 'rail' — גדר עמודים היקפית · 'mesh' — גדר גבוהה (אריות)
export function fence(k, id, a, b, style, { solid = true } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.4) return;
  const st = { log: 4.2, rail: 4.6, mesh: 4.4 }[style], n = Math.max(1, Math.round(L / st)), du = (b[0] - a[0]) / L, dv = (b[1] - a[1]) / L, ang = Math.atan2(dv, du), H = { log: 0.62, rail: 1.7, mesh: 3.4 }[style], P = (i) => [a[0] + (du * L * i) / n, a[1] + (dv * L * i) / n], s0 = Math.round(a[0] * 3 + a[1]);
  for (let i = 0; i <= n; i++) { const [u, v] = P(i), y = k.HL(u, v); if (style === 'mesh') { k.box(u, v, y - 0.2, 0.14, 0.14, H + 0.2, '#5d6a5a', P0, {}, ang); k.beam([u, y + H, v], [u - dv * 0.5, y + H + 0.45, v + du * 0.5], 0.08, '#5d6a5a'); } else k.cyl(u, v, y - 0.2, style === 'log' ? 0.13 : 0.11, style === 'log' ? 0.12 : 0.09, H + 0.2 + hash1(i + s0) * 0.08, 5, col(LOG, 0.8 + 0.3 * hash1(i * 7 + s0)), P0, { smooth: true }); }
  const R = style === 'log' ? [[0.42, 0.17]] : style === 'rail' ? [[0.45, 0.1], [0.95, 0.1], [1.42, 0.1]] : [[0.08, 0.07], [1.1, 0.05], [2.2, 0.05], [3.3, 0.08]];
  for (let i = 0; i < n; i++) { const [u0, v0] = P(i), [u1, v1] = P(i + 1), y0 = k.HL(u0, v0), y1 = k.HL(u1, v1); for (const [h, t] of R) k.beam([u0, y0 + h, v0], [u1, y1 + h, v1], t, style === 'mesh' ? '#6b7868' : col(LOG, 0.86 + 0.28 * hash1(i * 13 + h * 10 + s0)));
    if (style === 'mesh') for (let q = 1; q < 9; q++) { const f = q / 9, u = u0 + (u1 - u0) * f, v = v0 + (v1 - v0) * f, y = y0 + (y1 - y0) * f; k.beam([u, y + 0.08, v], [u, y + 3.3, v], 0.022, '#7d8a7a'); } }
  if (solid) { const m = Math.max(1, Math.ceil(L / 18)), w = 0.12; for (let i = 0; i < m; i++) k.line(`${id}-${i}`, [a[0] + (du * L * i) / m, a[1] + (dv * L * i) / m], [a[0] + (du * L * (i + 1)) / m, a[1] + (dv * L * (i + 1)) / m], w, H); }
}
export function* buildFences(k) {
  const B = BOUNDS, E = ENTRY.w / 2, N0 = B.v0 + 2;
  k.use('detail');
  fence(k, 'n1', [B.u0 + 130, N0], [-22.6, N0], 'rail'); fence(k, 'n2', [22.6, N0], [B.u1, N0], 'rail'); fence(k, 'w0', [B.u0 + 130, N0], [B.u0 + 130, ENTRY.v], 'rail');
  fence(k, 'e', [B.u1, N0], [B.u1, B.v1], 'rail'); yield; fence(k, 's', [B.u1, B.v1], [B.u0, B.v1], 'rail'); yield; fence(k, 'w', [B.u0, B.v1], [B.u0, ENTRY.v], 'rail');
  fence(k, 'i1', [B.u0, ENTRY.v], [-E, ENTRY.v], 'rail'); fence(k, 'i2', [E, ENTRY.v], [B.u1, ENTRY.v], 'rail'); yield;
  // קורות לצד המסלול: מהצומת ועד הסוף, בלי מפתח הכניסה ובלי השערים של האריות
  const n = LOOP.length, st = 4;
  for (const s of [-1, 1]) for (let i = 0; i < n; i += st) {
    const off = (j) => { j %= n; const a = LOOP[(j + n - 1) % n], b = LOOP[(j + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), o = s * (ROAD_W * 0.5 + 1.1); return [LOOP[j][0] - ((b[1] - a[1]) / l) * o, LOOP[j][1] + ((b[0] - a[0]) / l) * o]; };
    const p = off(i), q = off(i + st), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (Math.abs(m[0]) < 11 && m[1] < 97.5) continue; if (LION_GATES.some((g) => m[0] > Math.min(...g.u) - 4 && m[0] < Math.max(...g.u) + 4 && Math.abs(m[1] - g.v[0]) < 16)) continue;
    fence(k, `log${s}-${i}`, p, q, 'log'); if (i % 48 === 0) yield;
  }
  // קצות הקורות ליד הכניסה: שני אגפים שמובילים אל המסלול
  yield* buildLions(k);
  yield;
}
// ---------- אזור האריות ----------
function* buildLions(k) {
  const Q = LIONS, gi = LION_GATES[0], go = LION_GATES[1], HW = 4.6;
  // הגדר במזרח נפתחת בשני מקומות: תא של שער כפול
  fence(k, 'lw', [Q.u0, Q.v1], [Q.u0, Q.v0], 'mesh'); fence(k, 'ln', [Q.u0, Q.v0], [Q.u1, Q.v0], 'mesh'); yield; fence(k, 'ls', [Q.u1, Q.v1], [Q.u0, Q.v1], 'mesh');
  const e = Q.u1, vi = 324, vo = 249.2; fence(k, 'le1', [e, Q.v0], [e, vo - HW], 'mesh'); fence(k, 'le2', [e, vo + HW], [e, vi - HW], 'mesh'); fence(k, 'le3', [e, vi + HW], [e, Q.v1], 'mesh'); yield;
  for (const g of [gi, go]) { const [u0, u1] = [Math.min(...g.u), Math.max(...g.u)], vv = (u) => { const t = (u - g.u[0]) / (g.u[1] - g.u[0]); return g.v[0] + (g.v[1] - g.v[0]) * t; };
    for (const s of [-1, 1]) fence(k, `lc${g.id}${s}`, [u0, vv(u0) + s * HW], [u1, vv(u1) + s * HW], 'mesh');
    for (const u of [u0, u1]) { const v = vv(u), y = k.HL(u, v); for (const s of [-1, 1]) k.box(u, v + s * HW, y - 0.3, 0.42, 0.42, 5.1, '#4f5c4c'); k.box(u, v, y + 4.6, 0.36, HW * 2 + 0.6, 0.4, '#4f5c4c', P0, { bottom: true }); for (const s of [-1, 1]) k.box(u, v + s * (HW - 0.5), y + 4.3, 0.3, 0.3, 0.26, '#ffd88a', LAMP, { bottom: true }); } yield; }
}
/** כנף שער נגררת, סביב (0,0): לאורך v, ברוחב w */
export function lionLeaf(k, w) { for (const y of [0.15, 1.5, 3.7]) k.box(0, 0, y, 0.12, w, 0.12, '#c8541e'); for (let i = 0; i <= 14; i++) k.box(0, -w / 2 + (w * i) / 14, 0.15, 0.05, 0.05, 3.6, '#a94820'); for (const s of [-1, 1]) k.beam([0.02, 0.2, -s * w * 0.5], [0.02, 3.7, s * w * 0.5], 0.07, '#a94820'); }
export function barrierArm(k, L) { for (let i = 0; i < 6; i++) k.box(0.3 + ((i + 0.5) * L) / 6, 0, -0.06, L / 6, 0.09, 0.12, i % 2 ? '#f4f0e6' : '#c8321e', P0, { bottom: true }); k.box(-0.35, 0, -0.14, 0.7, 0.2, 0.28, '#3b423d', P0, { bottom: true }); }

// ---------- סלעים ----------
export function rock(k, u, v, r, h, seed, c = '#a89070', par = ROCKP) {
  const y = k.HL(u, v), seg = 9, R = [[-0.4, 1.02], [0.12, 1.06], [0.5, 0.9], [0.82, 0.6], [1, 0.22]], cc = col(c), g = k.g;
  const at = (i, j) => { const a = ((j % seg) / seg) * TAU, w = 0.74 + 0.5 * hash1(seed * 31 + (j % seg) * 7 + i * 3), q = R[i]; return [u + Math.cos(a) * r * q[1] * w, y + q[0] * h * (0.88 + 0.24 * hash1(seed + i * 5 + (j % seg))), v + Math.sin(a) * r * q[1] * w]; };
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < seg; j++) { const t = 0.72 + 0.34 * hash1(seed * 3 + i * 17 + j * 5) + i * 0.05, q = [cc[0] * t, cc[1] * t, cc[2] * t], a = at(i, j), b = at(i, j + 1), d = at(i + 1, j), e = at(i + 1, j + 1); g.triAuto(a, d, e, q, par); g.triAuto(a, e, b, q, par); }
  const T = [u, y + h, v]; for (let j = 0; j < seg; j++) g.triAuto(at(4, j), T, at(4, j + 1), [cc[0] * 1.08, cc[1] * 1.08, cc[2] * 1.08], par);
}
export function* buildRocks(k) {
  k.use('walls');
  { // הר היעלים
    const g = k.g, S = 34, RN = 15, c0 = col('#a88f6c'), c1 = col('#c9b28a'), c2 = col('#7d6a4e'), at = (i, j) => { const a = ((j % S) / S) * TAU, r = HILL.r * 1.22 * (1 - i / RN), u = HILL.u + Math.cos(a) * r, v = HILL.v + Math.sin(a) * r, h = hillH(u, v); return [u, k.HL(u, v) + h - (h ? 0 : 0.3), v]; };
    for (let i = 0; i < RN; i++) { if (i % 4 === 3) yield; for (let j = 0; j < S; j++) { const a = at(i, j), b = at(i, j + 1), d = at(i + 1, j), e = at(i + 1, j + 1), st = Math.abs(d[1] - a[1]) > 0.7, t = 0.82 + 0.3 * hash1(i * 31 + j * 7), q = mixCol(st ? c2 : c1, c0, hash1(i * 5 + j * 3) * 0.7), cc = [q[0] * t, q[1] * t, q[2] * t]; g.triAuto(a, d, e, cc, P0); if (i < RN - 1) g.triAuto(a, e, b, cc, P0); } if (i % 5 === 4) yield; }
    for (let i = 0; i < 9; i++) { const a = i * 0.7, r = HILL.r * (0.95 + 0.3 * hash1(i * 3)); rock(k, HILL.u + Math.cos(a) * r, HILL.v + Math.sin(a) * r, 1 + hash1(i) * 1.3, 0.9 + hash1(i * 5), i + 60); }
  } yield;
  for (const [u, v, r, h, s] of ROCKS) rock(k, u, v, r, h, s); yield;
  { // סלעי הקופים ומתקן הטיפוס
    const { u, v } = APES; for (const [a, r, q, h] of [[0.2, 0, 3.6, 2.7], [1.4, 4.6, 2.2, 1.5], [3.3, 5.2, 2.4, 1.3], [5, 4.8, 1.9, 1.1], [2.4, 7.5, 1.3, 0.8]]) rock(k, u + Math.cos(a) * r, v + Math.sin(a) * r, q, h, Math.round(a * 9) + 30, '#94826a');
    k.use('detail'); const y = k.HL(u, v), T = [[7, -4], [10.5, 0], [6.5, 4]]; for (const [a, b] of T) k.cyl(u + a, v + b, y - 0.4, 0.17, 0.12, 5, 7, BARK, P0, { smooth: true }); for (let i = 0; i < 3; i++) { const p = T[i], q = T[(i + 1) % 3]; for (const h of [2.4, 4.2]) k.beam([u + p[0], y + h, v + p[1]], [u + q[0], y + h + 0.2, v + q[1]], 0.14, LOG); }
    k.beam([u + 7, y + 4.2, v - 4], [u + 7, y + 1.5, v - 4.6], 0.05, '#c9b48a'); k.cyl(u + 8.6, v - 1.9, y + 1.2, 0.42, 0.42, 0.18, 10, '#24211e'); for (const e of [-0.3, 0.3]) k.beam([u + 8.6 + e, y + 1.3, v - 1.9], [u + 8.6 + e * 0.4, y + 4.25, v - 2], 0.035, '#c9b48a'); // צמיג על חבלים
    k.box(u + 8, v, y + 3, 2.4, 2.2, 0.12, DECKC, P0, { bottom: true });
  } yield;
}

// ---------- עצים ועשב ----------
export function acacia(k, cards, u, v, s, seed) {
  const y = k.HL(u, v), h = 4.6 * s, a0 = hash1(seed * 3) * TAU, R = 3.9 * s;
  k.on('walls', () => { k.loft([[u, y - 0.3, v, 0.3 * s, 0.3 * s], [u + 0.1 * s, y + h * 0.3, v, 0.21 * s, 0.21 * s], [u + 0.25 * s, y + h * 0.55, v + 0.1 * s, 0.18 * s, 0.18 * s]], 7, BARK, { up: true });
    for (let i = 0; i < 4; i++) { const b = a0 + (i / 4) * TAU + hash1(seed + i) * 0.5, r = R * (0.45 + 0.2 * hash1(seed * 5 + i)); k.beam([u + 0.24 * s, y + h * 0.5, v + 0.1 * s], [u + Math.cos(b) * r, y + h * (0.94 + 0.06 * hash1(i + seed)), v + Math.sin(b) * r], 0.13 * s, BARK); }
    const g = k.g, seg = 11, dk = col('#4a5526'), md = col('#58662e'), lt = col('#6f7f3a'), ring = (r, yy) => Array.from({ length: seg }, (_, i) => { const b = a0 + (i / seg) * TAU, w = 0.86 + 0.28 * hash1(seed * 7 + i); return [u + Math.cos(b) * R * r * w, y + h + yy * s, v + Math.sin(b) * R * r * w]; }), A = ring(0.5, 0.05), B = ring(0.82, 0.26), D = ring(0.5, 0.6), T = [u, y + h + 0.78 * s, v], O = [u, y + h - 0.02, v];
    const V = (p, c, ny) => { const l = Math.hypot(p[0] - u, p[2] - v) || 1; g.v(p[0], p[1], p[2], ((p[0] - u) / l) * (1 - Math.abs(ny)), ny, ((p[2] - v) / l) * (1 - Math.abs(ny)), c[0], c[1], c[2], 0, 0, 0, 0, 3, 0); };
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; for (const [p, q, x, a, b, c] of [[A[i], B[i], B[j], [dk, -0.7], [md, 0.2], [md, 0.2]], [A[i], B[j], A[j], [dk, -0.7], [md, 0.2], [dk, -0.7]], [B[i], D[i], D[j], [md, 0.2], [lt, 0.9], [lt, 0.9]], [B[i], D[j], B[j], [md, 0.2], [lt, 0.9], [md, 0.2]], [D[i], T, D[j], [lt, 0.9], [lt, 1], [lt, 0.9]], [O, A[i], A[j], [dk, -1], [dk, -0.7], [dk, -0.7]]]) { V(p, ...a); V(q, ...b); V(x, ...c); } } });
  const n = 22; for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.5) / n), b = i * 2.39996 + a0, r = R * q * 0.98, sz = (1.45 + 0.5 * hash1(seed * 13 + i)) * s, yy = y + h + (0.86 - 0.66 * q * q + 0.12 * hash1(seed + i * 3)) * s; cards[i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : q > 0.7 ? 0 : 1].push({ c: [u + Math.cos(b) * r, yy, v + Math.sin(b) * r], e1: { x: Math.cos(b * 1.7) * sz, y: 0.12 * sz, z: Math.sin(b * 1.7) * sz }, e2: { x: -Math.sin(b * 1.7) * sz, y: (0.05 - 0.3 * q) * sz, z: Math.cos(b * 1.7) * sz }, n: [Math.cos(b) * q * 0.5, 1, Math.sin(b) * q * 0.5] }); }
  k.solid('tree' + seed, u - 0.3 * s, v - 0.3 * s, u + 0.3 * s, v + 0.3 * s, 3.4);
}
export function* buildTrees(k, cards) { for (const [i, t] of ACACIA.entries()) { acacia(k, cards, t[0], t[1], t[2], i + 5); if (i % 6 === 5) yield; } }
/** גזע עגול בין שתי נקודות [u, y, v], עם קצוות חתוכים */
function trunk(k, a, b, r0, r1, c, seed) {
  const n = 8, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), t = d.map((x) => x / l), h = Math.hypot(t[0], t[2]) || 1, X = [-t[2] / h, 0, t[0] / h], Y = [X[1] * t[2] - X[2] * t[1], X[2] * t[0] - X[0] * t[2], X[0] * t[1] - X[1] * t[0]], cc = col(c), g = k.g;
  const at = (P, r, i) => { const w = (i / n) * TAU, x = Math.cos(w) * r, y = Math.sin(w) * r; return [P[0] + X[0] * x + Y[0] * y, P[1] + X[1] * x + Y[1] * y, P[2] + X[2] * x + Y[2] * y]; };
  for (let i = 0; i < n; i++) { const q = 0.82 + 0.3 * hash1(seed * 5 + i), e = [cc[0] * q, cc[1] * q, cc[2] * q], A = at(a, r0, i), B = at(a, r0, i + 1), C2 = at(b, r1, i + 1), D = at(b, r1, i); g.triAuto(A, C2, B, e, P0); g.triAuto(A, D, C2, e, P0); g.triAuto(a, A, B, col('#c9a878'), P0); g.triAuto(b, C2, D, col('#c9a878'), P0); }
}
/** שיחים, גזעים שנפלו, תלי טרמיטים וסלעים בין העדרים */
export function* buildScatter(k, cards) {
  for (const [q, [kind, u, v, z, seed]] of SCATTER.entries()) {
    const y = k.HL(u, v) + moundH(u, v), a0 = hash1(seed * 3) * TAU; k.use('detail');
    if (kind === 'bush') { const n = 7; k.ball(u, v, y + 0.42 * z, 0.62 * z, '#55602c', 6, 0.85); for (let i = 0; i < n; i++) { const b = a0 + i * 2.39996, r = 0.78 * z * Math.sqrt((i + 0.3) / n), sz = (0.72 + 0.3 * hash1(seed + i)) * z, t = b * 1.7; cards[i % 3].push({ c: [u + Math.cos(b) * r, y + (0.95 - 0.55 * (i / n) + 0.1 * hash1(i + seed)) * z, v + Math.sin(b) * r], e1: { x: Math.cos(t) * sz, y: 0.2 * sz, z: Math.sin(t) * sz }, e2: { x: -Math.sin(t) * sz * 0.7, y: (0.75 - 0.5 * hash1(i * 3 + seed)) * sz, z: Math.cos(t) * sz * 0.7 }, n: [Math.cos(b) * 0.5, 0.9, Math.sin(b) * 0.5] }); } }
    else if (kind === 'log') { const L = 2.1 * z, c = Math.cos(a0), q = Math.sin(a0), r = 0.3 * z, at = (t, h, o = 0) => [u + c * L * t - q * o * z, y + h, v + q * L * t + c * o * z];
      trunk(k, at(-1, r * 0.75), at(0.15, r * 0.9, 0.06), r, r * 0.88, '#94795a', seed); trunk(k, at(0.15, r * 0.9, 0.06), at(1, r * 0.8, -0.1), r * 0.88, r * 0.6, '#94795a', seed + 1); trunk(k, at(0.3, r), at(0.62, 1.05 * z, 0.75), r * 0.42, r * 0.2, '#8a7050', seed + 2); trunk(k, at(0.55, r * 1.1), at(0.9, 0.8 * z, -0.62), r * 0.34, r * 0.12, '#8a7050', seed + 3); }
    else if (kind === 'nest') { const h = (1.5 + 0.9 * hash1(seed)) * z; k.loft([[u, y - 0.2, v, 0.85 * z, 0.8 * z], [u + 0.05, y + h * 0.3, v, 0.56 * z, 0.6 * z], [u - 0.06, y + h * 0.65, v + 0.05, 0.36 * z, 0.33 * z], [u, y + h, v, 0.07, 0.07]], 8, '#a8683f', { up: true, color: (i, j) => col('#a8683f', 0.82 + 0.3 * hash1(j * 3 + i + seed)) }); k.loft([[u + 0.6 * z, y - 0.2, v + 0.2, 0.42 * z, 0.42 * z], [u + 0.52 * z, y + h * 0.3, v + 0.16, 0.26 * z, 0.26 * z], [u + 0.5 * z, y + h * 0.52, v + 0.15, 0.05, 0.05]], 7, '#b0724a', { up: true }); k.solid('nest' + seed, u - 0.5 * z, v - 0.5 * z, u + 0.5 * z, v + 0.5 * z, h); }
    else { k.use('walls'); rock(k, u, v, 1.05 * z, 0.75 * z, seed + 70); rock(k, u + 1.1 * z, v + 0.5, 0.6 * z, 0.4 * z, seed + 171, '#9c8465'); }
    if (q % 14 === 13) yield;
  }
}
/** כתמי עשב יבש לצד המסלול ובשטח, וקנים ליד המים */
export function* tufts(k) {
  const dry = [], reed = [], add = (L, u, v, w, h, i) => { const y = k.HL(u, v) + moundH(u, v); for (const a of [hash1(i) * 3, hash1(i) * 3 + 1.4]) L.push({ c: [u, y + h - 0.04, v], e1: { x: Math.cos(a) * w, y: 0, z: Math.sin(a) * w }, e2: { x: 0, y: h, z: 0 }, n: [Math.sin(a) * 0.25, 1, Math.cos(a) * 0.25] }); };
  const n = LOOP.length; for (let i = 0; i < 700; i++) { if (i % 60 === 59) yield; const q = Math.floor(hash1(i * 3) * n), s = hash1(i * 5) > 0.5 ? 1 : -1, o = ROAD_W * 0.5 + 1.9 + hash1(i * 7) ** 2 * 26, a = LOOP[(q + n - 1) % n], b = LOOP[(q + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = LOOP[q][0] - ((b[1] - a[1]) / l) * o * s, v = LOOP[q][1] + ((b[0] - a[0]) / l) * o * s;
    if (loopAt(u, v).d < 5.2 || u > BOUNDS.u1 - 1 || u < BOUNDS.u0 + 1 || v < 78 || (Math.abs(u) < 9 && v < 97) || hillH(u, v) > 0 || WATERS.some((P) => ((u - P.u) / (P.a * 1.3)) ** 2 + ((v - P.v) / (P.b * 1.3)) ** 2 < 1) || (u > DECK.pad.u0 - 2 && v < 110)) continue; const z = 0.7 + 0.7 * hash1(i * 11); add(dry, u, v, 0.62 * z, 0.4 * z, i); }
  for (const [cu, cv, r] of MOUNDS) for (let i = 0; i < 16; i++) { const a = i * 0.393 + hash1(i + cu) * 0.5, q = r * (0.78 + 0.22 * hash1(i * 3 + cv)), u = cu + Math.cos(a) * q, v = cv + Math.sin(a) * q; if (loopAt(u, v).d > 5.4) add(dry, u, v, 0.7, 0.34 + 0.3 * hash1(i * 7), i + 2000); } // עשב בשולי הגבעות
  for (const P of WATERS) for (let i = 0; i < 26; i++) { const a = i * 0.9 + hash1(i) * 0.4; if (hash1(i * 7) < 0.35) continue; add(reed, P.u + Math.cos(a) * P.a * 1.08, P.v + Math.sin(a) * P.b * 1.08, 0.7, 0.62 + 0.25 * hash1(i * 3), i + 900); }
  return { dry, reed };
}

// ---------- השער הגדול ----------
/** פסל אבן של חיה (מהדגם הרחוק שלה), על כן. yaw — לאן היא פונה; rest — תנוחה שנייה */
function statue(k, kind, u, v, y, s, yaw, { rest = false, c = '#cfb183' } = {}) {
  const g = farShape(WILD[kind].make), P = (rest ? g.attributes.aPosB : g.attributes.position).array, I = g.index.array, c1 = Math.cos(yaw) * s, w1 = Math.sin(yaw) * s, cc = col(c), at = (i) => [u + P[i * 3] * c1 + P[i * 3 + 2] * w1, y + P[i * 3 + 1] * s, v - P[i * 3] * w1 + P[i * 3 + 2] * c1];
  const G = k.g; for (let i = 0; i < I.length; i += 3) { const a = at(I[i]), b = at(I[i + 1]), d = at(I[i + 2]), t = 0.9 + 0.16 * hash1(i); if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-3) continue; G.triAuto(a, b, d, [cc[0] * t, cc[1] * t, cc[2] * t], P0); } g.dispose();
}
const thatch = (k, u, v, y, r, h, seg = 14) => { k.loft([[u, y, v, r, r], [u, y + h * 0.36, v, r * 0.68, r * 0.68], [u, y + h, v, 0.06, 0.06]], seg, '#d9b364', { up: true, color: (i, j) => col('#d9b364', 0.8 + 0.34 * hash1(j * 7 + i)) }); k.loft([[u, y - 0.34, v, r * 1.04, r * 1.04], [u, y + 0.1, v, r * 0.97, r * 0.97]], seg, '#c49a4c', { up: true, color: (i, j) => col('#c49a4c', 0.8 + 0.3 * hash1(j * 5 + 3)) }); k.cyl(u, v, y - 0.36, r * 0.98, r * 1.0, 0.1, seg, '#7d6030'); };
export function* buildGate(k, S) {
  const G = GATE, a = G.w / 2 + 3.7, y0 = Math.max(k.HL(-a, G.v), k.HL(a, G.v)), top = y0 + 7.6; k.use('walls');
  for (const s of [-1, 1]) { const u = s * a, y = k.HL(u, G.v); // שני צוקי אבן, ומעליהם מגדל עץ עם גג קש
    for (const [du, dv, r, h, q] of [[0.2, 0, 2.7, 6, 1], [2.6, 0.6, 2.1, 3.7, 2], [0.4, 2.2, 1.7, 2.7, 3], [1.6, -1.9, 1.7, 2.3, 4], [4.1, -0.3, 1.4, 2, 5]]) rock(k, u + s * du, G.v + dv, r, h, q + (s > 0 ? 40 : 50), q % 2 ? '#b0946c' : '#9c8465');
    for (const [p, q] of [[-1.35, -1.35], [1.35, -1.35], [1.35, 1.35], [-1.35, 1.35]]) k.cyl(u + p, G.v + q, y + 3.4, 0.24, 0.19, top + 3.9 - y - 3.4, 8, BARK, P0, { smooth: true });
    k.box(u, G.v, top - 0.3, 3.5, 3.5, 0.26, '#7a5a34', P0, { bottom: true }); for (const q of [-1.35, 1.35]) for (const h of [0.55, 1.1]) { k.beam([u - 1.35, top + h, G.v + q], [u + 1.35, top + h, G.v + q], 0.13, LOG); k.beam([u + q, top + h, G.v - 1.35], [u + q, top + h, G.v + 1.35], 0.13, LOG); }
    thatch(k, u, G.v, top + 3.8, 3.1, 3.3); k.box(u, G.v - 1.5, top + 2.7, 0.42, 0.36, 0.6, '#ffe2a6', LAMP);
    k.solid('gate' + s, u - 2.9, G.v - 2.4, u + 2.9, G.v + 2.6, 7);
    // קיר אבן נמוך לשני הצדדים, ועליו ולפניו פסלים
    yield; const u0 = a + 3.6, u1 = 22.4; for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const w = (u1 - u0) / 6, x = u0 + (i + 0.5) * w + (r % 2 ? w * 0.22 : 0), h = 0.62; k.box(s * x, G.v, k.HL(s * x, G.v) - 0.2 + r * h, w * 0.98, 0.86 - r * 0.07, h + 0.02, col(['#a98d66', '#bca07a', '#98805f'][(i * 2 + r) % 3], 0.9 + 0.2 * hash1(i * 7 + r + s))); }
    k.box(s * (u0 + u1) / 2, G.v, k.HL(s * 18, G.v) + 1.62, u1 - u0 + 0.5, 1.05, 0.2, '#cdb48a', P0, { bottom: true }); k.solid('gw' + s, Math.min(s * u0, s * u1), G.v - 0.45, Math.max(s * u0, s * u1), G.v + 0.45, 1.9);
    for (const [kind, pu, pv, w, d, ph, sc, yaw, rest] of [[s < 0 ? 'elephant' : 'giraffe', 17.6, G.v - 4.2, 3.3, 4.6, 1.15, s < 0 ? 1.15 : 1.05, Math.PI + s * 0.45, false], ['lion', 9.4, G.v - 4.4, 1.9, 3.1, 1.25, 1.35, Math.PI, true]]) {
      const q = s * pu, h = k.HL(q, pv); k.box(q, pv, h - 0.4, w, d, ph + 0.4, '#a78c67', P0, { topCol: col('#c2a67c') }); k.box(q, pv, h - 0.4, w + 0.4, d + 0.4, 0.62, '#8f785a', P0, { topCol: col('#a48b68') }); statue(k, kind, q, pv, h + ph, sc, yaw, { rest, c: kind === 'lion' ? '#d3a45c' : '#b98a50' }); k.solid(`st${kind}${s}`, q - w / 2 - 0.2, pv - d / 2 - 0.2, q + w / 2 + 0.2, pv + d / 2 + 0.2, ph + 2); yield; }
    // דגלים גבוהים
    for (let i = 0; i < 4; i++) { const x = s * (13.6 + i * 2.7), v = G.v + 1.5, h = k.HL(x, v), c = ['#d8481f', '#f2b51d', '#2f7a4a', '#c8321e'][i]; k.cyl(x, v, h - 0.2, 0.08, 0.055, 7.4, 6, '#efe6d0', P0, { smooth: true }); for (const e of [-1, 1]) { k.face([[x, h + 3.5, v], [x + 1.15, h + 3.75, v + 0.2], [x + 1.2, h + 6.75, v + 0.16], [x, h + 7, v]], [0, 0, e], c); k.face([[x + 0.12, h + 4.2, v + e * 0.05 + 0.02], [x + 1.1, h + 4.4, v + e * 0.05 + 0.2], [x + 1.1, h + 4.75, v + e * 0.05 + 0.2], [x + 0.12, h + 4.6, v + e * 0.05 + 0.02]], [0, 0, e], '#fff3d2'); } } yield; }
  for (const h of [-0.35, 3.75]) k.beam([-a, top + h, G.v], [a, top + h, G.v], h < 0 ? 0.56 : 0.46, BARK);
  k.box(0, G.v, top, 16.2, 0.3, 3.62, '#4a3116', P0, { bottom: true }); const c = S.cell(1024, 224, S.art.gate, 1024); for (const f of S.art.gateParts) S.board.paint(c, f); for (const s of ['n', 's']) S.put(c, 0, G.v + (s === 'n' ? -0.17 : 0.17), top + 0.08, 15.8, 3.46, s, [0.14, 0.9]);
  for (const x of [-7, 7]) for (const s of [-1, 1]) k.beam([x, top - 0.3, G.v + s * 0.3], [x, top + 3.8, G.v + s * 0.3], 0.2, BARK);
  for (const e of [-5.6, -1.9, 1.9, 5.6]) for (const s of [-1, 1]) { k.beam([e, top + 3.8, G.v], [e, top + 4.05, G.v + s * 1.2], 0.06, C.dark); k.box(e, G.v + s * 1.25, top + 3.9, 0.55, 0.22, 0.14, '#fff0c4', LAMP, { bottom: true }); }
  yield;
}
// ---------- הקופה ----------
export function* buildBooth(k, S) {
  const { u, v, w, d } = BOOTH, y = Math.max(k.HL(u, v - 3), k.HL(u, v + 3)); k.use('walls');
  k.box(u, v, y - 0.4, w + 0.9, d + 3.4, 0.56, '#b9a98a', P0, { topCol: col('#c9bb9c') });
  const wood = '#8f6a40', Y = y + 0.16; k.box(u, v, Y, w - 0.1, d - 1.6, 1.0, wood, RIB, { bays: 0.25 }); k.box(u, v, Y + 1.0, w + 0.12, d - 1.4, 0.08, '#c9a06a');
  for (const p of [-1, 1]) for (const q of [-1, 1]) k.box(u + p * (w / 2 - 0.14), v + q * ((d - 1.6) / 2 - 0.08), Y + 1.08, 0.16, 0.16, 1.5, wood);
  k.box(u, v, Y + 2.56, w + 0.3, d - 1.2, 0.12, '#6e5030', P0, { bottom: true }); k.loft([[u, Y + 2.66, v, 2.5, 3.1], [u, Y + 3.2, v, 1.6, 2], [u, Y + 4.1, v, 0.05, 0.05]], 12, '#d9b364', { up: true, color: (i, j) => col('#d9b364', 0.84 + 0.3 * hash1(j * 5 + i * 3)) });
  k.box(u, v, Y + 2.44, 0.5, 0.2, 0.1, '#fff0c4', LAMP, { bottom: true }); k.box(u - 0.5, v + 0.3, Y + 1.08, 0.42, 0.36, 0.26, '#2f363b'); k.box(u + 0.5, v - 0.5, Y + 1.08, 0.3, 0.4, 0.04, '#f3efe4');
  for (const s of [-1, 1]) { k.box(u + s * (w / 2 + 0.2), v + d / 2 + 0.7, y, 0.4, 0.4, 1.1, '#c8541e'); k.solid('arm' + s, u + s * (w / 2 + 0.2) - 0.2, v + d / 2 + 0.5, u + s * (w / 2 + 0.2) + 0.2, v + d / 2 + 0.9, 1.1); }
  k.solid('booth', u - w / 2 - 0.45, v - d / 2 - 1.7, u + w / 2 + 0.45, v + d / 2 + 1.7, 3.4); yield;
  S.put(S.cell(512, 150, S.art.board('קופה', 'כרטיס לסיבוב ברכב'), 512), u, v - (d - 1.6) / 2 - 0.42, Y + 2.62, 2.7, 0.8, 'n', [0.14, 0.9]);
  // מפת הפארק ושלט הכיוון
  { const p = [9.6, 72.4], h = k.HL(...p); k.box(p[0] - 1.3, p[1], h - 0.2, 0.14, 0.14, 2.9, BARK); k.box(p[0] + 1.3, p[1], h - 0.2, 0.14, 0.14, 2.9, BARK); k.box(p[0], p[1], h + 0.8, 2.9, 0.08, 2.1, '#5a3f20', P0, { bottom: true }); const mc = S.cell(512, 372, S.art.map(LOOP, HERDS, NAMES, BOUNDS), 512); for (const f of S.art.mapParts(LOOP, HERDS, NAMES, BOUNDS)) S.board.paint(mc, f); S.put(mc, p[0], p[1] - 0.06, h + 0.85, 2.76, 2.0, 'n', [0.12, 0.9]); }
  { const p = [0, 105.6], h = k.HL(...p); for (const e of [-1.3, 1.3]) k.box(e, p[1], h - 0.2, 0.14, 0.14, 2.6, BARK); S.put(S.cell(512, 150, S.art.arrow('לסיבוב', true), 512), p[0], p[1] - 0.09, h + 1.5, 3.2, 0.94, 'n', [0.12, 0.9]); k.box(0, p[1], h + 1.46, 3.3, 0.1, 1.02, '#5a3f20', P0, { bottom: true }); k.solid('arrow', -1.5, p[1] - 0.1, 1.5, p[1] + 0.1, 2.4); }
  yield;
}

// ---------- החניון וכפר המבקרים ----------
const bench = (k, u, v, a) => { const y = k.HL(u, v), c = Math.cos(a), s = Math.sin(a), P = (p, q) => [u + p * c - q * s, v + p * s + q * c]; for (const e of [-0.7, 0.7]) { const q = P(e, 0); k.cyl(q[0], q[1], y - 0.1, 0.17, 0.17, 0.5, 7, BARK, P0, { smooth: true }); } k.box(u, v, y + 0.4, 1.9, 0.42, 0.1, DECKC, P0, { bottom: true }, a); };
function table(k, u, v, a) { const y = k.HL(u, v), c = Math.cos(a), s = Math.sin(a), P = (p, q) => [u + p * c - q * s, v + p * s + q * c]; k.cyl(u, v, y - 0.1, 0.2, 0.16, 0.8, 8, BARK, P0, { smooth: true }); k.box(u, v, y + 0.68, 1.9, 0.9, 0.08, DECKC, P0, { bottom: true }, a); for (const e of [-0.85, 0.85]) { const q = P(0, e); bench(k, q[0], q[1], a); }
  k.cyl(u, v, y + 0.7, 0.035, 0.035, 1.7, 5, C.dark); k.loft([[u, y + 2.2, v, 1.7, 1.7], [u, y + 2.75, v, 0.05, 0.05]], 10, '#d9b364', { up: true, color: (i, j) => col(j % 2 ? '#d9b364' : '#b08c46', 1) }); k.solid(`tb${Math.round(u)}`, u - 0.9, v - 0.6, u + 0.9, v + 0.6, 0.8); }
const lamp = (k, u, v) => { const y = k.HL(u, v); k.cyl(u, v, y - 0.3, 0.1, 0.07, 3.5, 6, BARK, P0, { smooth: true }); k.box(u, v, y + 3.15, 0.34, 0.34, 0.4, '#ffe2a6', LAMP); k.cyl(u, v, y + 3.55, 0.34, 0.03, 0.24, 6, '#5a3f20'); };
export function* buildYard(k, S, cards) {
  k.use('detail');
  for (const v of PARK.rows) for (let i = 0; i <= 14; i++) { const u = PARK.u0 + 4 + i * 4; if (i < 14) { const y = k.HL(u + 2, v); k.beam([u + 1, y + 0.12, v < 40 ? 27 : 57.6], [u + 3, y + 0.12, v < 40 ? 27 : 57.6], 0.2, LOG); } k.box(u, v < 40 ? 29.6 : 55, k.HL(u, v) + 0.03, 0.12, 5, 0.04, '#efe6cc'); } yield;
  yield; fence(k, 'yd1', [YARD.u0 - 0.6, 20], [YARD.u0 - 0.6, 50], 'log'); fence(k, 'yd2', [YARD.u0 + 0.4, 70.5], [YARD.u0 + 5, 70.5], 'log'); fence(k, 'pk', [PARK.u0, PARK.v0 - 1], [PARK.u1, PARK.v0 - 1], 'log'); fence(k, 'pk2', [PARK.u0, PARK.v1 + 1], [PARK.u1, PARK.v1 + 1], 'log');
  for (const [u, v, a] of [[46, 35, 0.2], [53, 32, -0.3], [50, 41, 0.1]]) table(k, u, v, a); yield;
  for (const [u, v, a] of [[38, 66, 0], [60, 68, 0], [90, 52, 1.57], [26, 44, 0]]) { bench(k, u, v, a); k.solid(`bn${u}`, u - 0.6, v - 0.6, u + 0.6, v + 0.6, 0.5); }
  for (const [u, v] of [[12, 24], [12, 48], [38, 44], [62, 44], [90, 44], [78, 66], [44, 68], [-14, 24], [-40, 42], [-66, 42]]) lamp(k, u, v); yield;
  // ערוגות עם אבנים ופרחים, ועצים בכפר
  for (const [u, v, r] of [[36, 58, 2.4], [66, 60, 2.6], [22, 30, 2], [92, 66, 1.8], [67, 42, 1.5], [85, 42, 1.5]]) { const y = k.HL(u, v); for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; k.ball(u + Math.cos(a) * r, v + Math.sin(a) * r, y + 0.1, 0.28 + 0.1 * hash1(i + u), '#a8977a', 5, 0.8); } for (let i = 0; i < 26; i++) { const a = i * 2.4, q = Math.sqrt(i / 26) * (r - 0.4); k.ball(u + Math.cos(a) * q, v + Math.sin(a) * q, y + 0.16, 0.24, '#5a7a38', 4, 0.9); if (i % 2) k.ball(u + Math.cos(a) * q, v + Math.sin(a) * q, y + 0.42, 0.11, ['#e0481f', '#f2a81c', '#f6e9c8', '#c8321e'][i % 4], 4); } }
  for (const [u, v, s, n] of [[36, 58, 0.75, 81], [66, 60, 0.8, 82], [92, 26, 0.8, 83], [-40, 63.5, 0.7, 84], [-60, 20.6, 0.75, 85], [22, 30, 0.7, 86], [56, 26, 0.75, 87]]) acacia(k, cards, u, v, s, n); yield;
  // שיחים לאורך הגדר, דגלים בכניסה, ומשוכת עץ סביב המדשאות
  k.use('detail'); for (let i = 0; i < 34; i++) { const u = 40 + i * 1.75 + hash1(i) * 0.6, v = 18.2 + hash1(i * 3) * 0.8, y = k.HL(u, v), r = 0.55 + 0.35 * hash1(i * 5); k.ball(u, v, y + r * 0.7, r, ['#5f7a38', '#6d8a42', '#54702f'][i % 3], 6, 0.9); if (i % 4 === 1) for (let j = 0; j < 4; j++) k.ball(u + Math.cos(j * 1.6) * r * 0.6, v + Math.sin(j * 1.6) * r * 0.6, y + r * 1.3, 0.1, '#e8582a', 4); }
  for (let i = 0; i < 6; i++) { const u = 11 + i * 3.4, v = 21.5, y = k.HL(u, v), c = ['#d8481f', '#f2b51d', '#2f7a4a'][i % 3]; k.cyl(u, v, y - 0.2, 0.05, 0.04, 4.6, 5, '#e8e0cc', P0, { smooth: true }); for (const s of [-1, 1]) k.face([[u, y + 3.2, v], [u + 1.25, y + 3.5, v + 0.12], [u + 1.25, y + 4.1, v + 0.12], [u, y + 4.3, v]], [0, 0, s], c); } yield;
  { const u = 26.6, v = 73.2, y = k.HL(u, v); k.box(u, v, y - 0.2, 0.22, 0.22, 1.15, BARK); k.beam([u, y + 0.8, v], [u, y + 0.8, v - 0.28], 0.07, '#b9c0c4'); k.beam([u, y + 0.8, v - 0.26], [u, y + 0.62, v - 0.3], 0.06, '#b9c0c4'); k.cyl(u, v - 0.05, y + 0.9, 0.09, 0.09, 0.05, 8, '#c8321e'); k.cyl(u - 0.1, v - 0.75, y - 0.02, 0.42, 0.48, 0.3, 12, '#7d8a8f', P0, { topCol: col('#5f9fb8') }); for (let i = 0; i < 3; i++) k.cyl(u + 0.75, v - 0.1, y + 0.02 + i * 0.07, 0.34 - i * 0.02, 0.34 - i * 0.02, 0.06, 12, '#2f8a4a'); } // הברז, שוקת וצינור מגולגל
  // עמדת הג'יפים
  { const v = 61, u = 26.4, y = k.HL(u, v); k.use('walls'); for (const p of [-1.6, 1.6]) for (const q of [-1.2, 1.2]) k.cyl(u + p, v + q, y - 0.3, 0.1, 0.09, 3, 6, BARK, P0, { smooth: true }); k.loft([[u, y + 2.6, v, 2.7, 2.2], [u, y + 3.3, v, 1.5, 1.2], [u, y + 3.9, v, 0.05, 0.05]], 10, '#d9b364', { up: true, color: (i, j) => col('#d9b364', 0.84 + 0.3 * hash1(j * 5 + i)) }); k.box(u - 1.1, v, y - 0.1, 0.7, 2.2, 1.1, '#7a5530', RIB, { bays: 0.25, topCol: col('#c9a06a') }); S.put(S.cell(512, 150, S.art.board("השכרת ג'יפים", 'ג׳יפ ספארי פתוח'), 512), u - 2.35, v, y + 2.2, 2.9, 0.85, 'w', [0.14, 0.9]); k.solid('rent', u - 1.5, v - 1.1, u - 0.7, v + 1.1, 1.1); k.use('detail'); for (const j of JEEPS) { const yy = k.HL(j.u, j.v); for (const e of [-2.4, 2.4]) k.box(j.u, j.v + e, yy + 0.05, 4.6, 0.1, 0.04, '#efe6cc'); } }
  yield;
}
export function* buildKiosk(k, S) {
  const { u, v, w, d } = KIOSK, y = k.HL(u, v), U0 = u - w / 2, U1 = u + w / 2, V0 = v - d / 2, V1 = v + d / 2, Y = (h) => y + h, wood = '#a5794a', low = y - 0.4; k.use('walls');
  k.wall([U0, V0], [U1, V0], low, Y(2.9), wood, RIB, { bays: 0.3 }); k.wall([U1, V0], [U1, V1], low, Y(2.9), wood, RIB, { bays: 0.3 }); k.wall([U0, V1], [U0, V0], low, Y(2.9), wood, RIB, { bays: 0.3 });
  k.wall([U1, V1], [U0, V1], low, Y(2.9), wood, RIB, { bays: 0.3, holes: [[0.8, w - 0.8, Y(1.05), Y(2.45)]] });
  k.box(u, V1 + 0.18, Y(0.98), w - 1.2, 0.7, 0.09, '#d1a970', P0, { bottom: true }); yield;
  k.loft([[u, Y(2.8), v, w * 0.72, d * 0.82], [u, Y(3.5), v, w * 0.5, d * 0.55], [u, Y(4.7), v, w * 0.18, 0.12]], 16, '#d9b364', { up: true, color: (i, j) => col('#d9b364', 0.82 + 0.32 * hash1(j * 7 + i * 3)) }); k.box(u, v, Y(2.78), w * 1.2, d * 1.3, 0.08, '#8a6a40', P0, { bottom: true });
  for (const e of [-1, 1]) k.box(u + e * 2.2, V1 + 0.5, Y(2.6), 0.2, 0.2, 0.24, '#ffe2a6', LAMP, { bottom: true });
  k.use('detail'); const inn = '#6b4c2c'; k.box(u, V0 + 0.35, Y(0), w - 0.6, 0.5, 2.3, inn); for (const h of [0.9, 1.4, 1.9]) for (let i = 0; i < 12; i++) k.cyl(U0 + 0.8 + i * 0.58, V0 + 0.7, Y(h), 0.09, 0.07, 0.24, 6, ['#d8321f', '#f2a81c', '#3f8a5a', '#f3efe4', '#2f6fa8'][(i + h * 10) % 5 | 0]); for (const [p, c] of [[-2.6, '#e0481f'], [-1.9, '#f2c53d'], [1.4, '#f3efe4']]) k.cyl(u + p, V1 + 0.18, Y(1.07), 0.16, 0.19, 0.3, 9, c); k.box(u + 2.4, V1 + 0.2, Y(1.07), 0.5, 0.36, 0.3, '#3a4147');
  for (let i = 0; i < 7; i++) k.ball(u - 0.6 + (i % 4) * 0.24, V1 + 0.1 + (i > 3 ? 0.2 : 0), Y(1.16), 0.1, ['#e07a2a', '#d8321f', '#f2c53d'][i % 3], 5);
  yield; S.put(S.cell(512, 150, S.art.board('קיוסק הספארי', 'שתייה, חטיפים ומזון לג׳ירפה'), 512), u, V1 + 1.12, Y(2.86), 4.2, 1.2, 's', [0.14, 0.9]);
  for (const [n, a, b, c, e] of [['k1', U0, V0, U1, V0 + 0.2], ['k2', U0, V0, U0 + 0.2, V1], ['k3', U1 - 0.2, V0, U1, V1], ['k4', U0, V1 - 0.2, U1, V1 + 0.5]]) k.solid(n, a, b, c, e, 2.9);
  yield;
}

// ---------- המרפאה: בחוץ ובפנים באותו חלל, נכנסים בהליכה ----------
export function* buildClinic(k, S) {
  const b = CLINIC, U0 = b.u - b.w / 2, U1 = b.u + b.w / 2, V0 = b.v - b.d / 2, V1 = b.v + b.d / 2, y = k.HL(b.u, b.v), Y = (h) => y + h, low = y - 0.7, uc = b.u, D = [uc - b.dw / 2, uc + b.dw / 2], DH = 2.5, cr = '#efe6d2', gr = '#3b7a52';
  const sw = [[U0 + 1.4, U0 + 5], [U1 - 5, U1 - 1.4]], nw = [[U0 + 2, U0 + 6], [U1 - 6, U1 - 2]], gab = [[0, Y(b.h), b.d / 2, Y(b.top)], [b.d / 2, Y(b.top), b.d, Y(b.h)]], o = { bays: 0.3, yg: y + 0.1 };
  k.use('walls');
  k.wall([U0, V0], [U1, V0], low, Y(b.h), cr, P0, { ...o, holes: nw.map(([p, q]) => [p - U0, q - U0, Y(1.1), Y(2.5)]) });
  k.wall([U1, V1], [U0, V1], low, Y(b.h), cr, P0, { ...o, holes: [[U1 - D[1], U1 - D[0], low, Y(DH)], ...sw.map(([p, q]) => [U1 - q, U1 - p, Y(0.9), Y(2.5)])] });
  k.wall([U1, V0], [U1, V1], low, gab, cr, P0, o); k.wall([U0, V1], [U0, V0], low, gab, cr, P0, o); yield;
  for (const s of [-1, 1]) { const vv = b.v + s * (b.d / 2 + 0.7), sl = (b.top - b.h) / (b.d / 2), y0 = Y(b.h - sl * 0.7), q = [[U0 - 0.7, y0, vv], [U1 + 0.7, y0, vv], [U1 + 0.7, Y(b.top), b.v], [U0 - 0.7, Y(b.top), b.v]]; k.face(q.map((p) => [p[0], p[1] + 0.14, p[2]]), [0, 1, 0], gr, SHINGLE(9), [[0, 0], [b.w + 1.4, 0], [b.w + 1.4, 5.6], [0, 5.6]]); k.face(q, [0, -1, 0], '#cbb890'); k.box(uc, vv, y0 - 0.02, b.w + 1.4, 0.08, 0.2, '#f6f1e4'); }
  for (const [p, q] of sw) { for (const u of [p, q]) k.box(u, V1, Y(0.9), 0.14, 0.18, 1.6, gr); for (const h of [0.82, 2.46]) k.box((p + q) / 2, V1, Y(h), q - p + 0.24, 0.24, 0.12, gr); } for (const [p, q] of nw) { for (const u of [p, q]) k.box(u, V0, Y(1.1), 0.14, 0.18, 1.4, gr); for (const h of [1.02, 2.46]) k.box((p + q) / 2, V0, Y(h), q - p + 0.24, 0.24, 0.12, gr); }
  for (const u of D) k.box(u, V1, low, 0.18, 0.28, Y(DH) - low, gr); k.box(uc, V1, Y(DH), b.dw + 0.4, 0.3, 0.18, gr); k.box(uc, V1 + 1.1, Y(2.72), b.dw + 2.2, 2.2, 0.12, gr, P0, { bottom: true }); for (const e of [-1, 1]) k.box(uc + e * (b.dw / 2 + 0.9), V1 + 2, k.HL(uc, V1 + 2) - 0.3, 0.14, 0.14, 3.05, '#f6f1e4');
  yield; k.box(uc, V1 + 2.25, Y(2.9), 5, 0.12, 1.2, '#264d35', P0, { bottom: true }); S.put(S.cell(640, 150, S.art.board('מרפאת החיות', 'כאן מטפלים בכולן', '#2c6a48'), 640), uc, V1 + 2.32, Y(2.95), 4.8, 1.1, 's', [0.14, 0.9]); S.put(S.cell(128, 128, S.art.paw, 128), U1 - 0.9 - 0.2, V1 + 0.04, Y(2.62), 0.7, 0.7, 's', [0.12, 0.9]);
  k.use('inner'); const from = k.g.count, i0 = U0 + 0.1, i1 = U1 - 0.1, j0 = V0 + 0.1, j1 = V1 - 0.1, FL = (u, v) => k.HL(u, v) + 0.08, wc = '#eef0e6';
  const t0 = col('#d9dccf'), t1 = col('#c3cbbd'); k.pad(i0, j0, i1, j1, [0.9, 0.9], () => t0, P0, 0.08, (i, j) => ((i + j) % 2 ? 0.86 : 1)); void t1;
  const io = { flip: true, step: 1.3 }; k.wall([U0, j0], [U1, j0], low, Y(b.h), wc, P0, { ...io, holes: nw.map(([p, q]) => [p - U0, q - U0, Y(1.1), Y(2.5)]) }); k.wall([U1, j1], [U0, j1], low, Y(b.h), wc, P0, { ...io, holes: [[U1 - D[1], U1 - D[0], low, Y(DH)], ...sw.map(([p, q]) => [U1 - q, U1 - p, Y(0.9), Y(2.5)])] }); k.wall([i1, V0], [i1, V1], low, gab, wc, P0, io); k.wall([i0, V1], [i0, V0], low, gab, wc, P0, io); yield;
  for (const s of [-1, 1]) { const sl = (b.top - b.h) / (b.d / 2); k.face([[U0 - 0.5, Y(b.h - sl * 0.4), b.v + s * (b.d / 2 + 0.4)], [U1 + 0.5, Y(b.h - sl * 0.4), b.v + s * (b.d / 2 + 0.4)], [U1 + 0.5, Y(b.top - 0.02), b.v], [U0 - 0.5, Y(b.top - 0.02), b.v]], [0, -1, 0], '#e6dcc2'); } for (const e of [-5, 0, 5]) k.box(uc + e, b.v, Y(b.h - 0.12), 0.16, b.d - 0.2, 0.2, '#a5794a', P0, { bottom: true });
  // שולחן הטיפולים עם מנורה, משקל רצפה, ארונות תרופות, כיור, שולחן כתיבה, ותא החלמה עם קש
  { const [u, v] = b.bed, f = FL(u, v); k.box(u, v, f - 0.05, 1.1, 0.5, 0.75, '#9aa5a8'); k.box(u, v, f + 0.7, 2.3, 1.1, 0.1, '#cfd8da', P0, { bottom: true }); k.box(u, v, f + 0.8, 2.1, 0.95, 0.06, '#4f9a86'); k.beam([u, Y(3.2), v], [u, Y(2.45), v], 0.05, '#8b979b'); k.cyl(u, v, Y(2.25), 0.48, 0.3, 0.2, 12, '#e6ecee'); k.cyl(u, v, Y(2.23), 0.4, 0.4, 0.03, 12, '#fff6dc', GLOW); }
  { const f = FL(U0 + 1, V0 + 1); k.box(U0 + 4, j0 + 0.32, f - 0.05, 6.4, 0.62, 0.92, '#dfe6e0'); k.box(U0 + 4, j0 + 0.32, f + 0.87, 6.5, 0.68, 0.06, '#5a6b66'); for (let i = 0; i < 7; i++) k.box(U0 + 1.25 + i * 0.92, j0 + 0.64, f + 0.1, 0.82, 0.03, 0.68, i % 2 ? '#4f9a86' : '#62ab96'); for (let i = 0; i < 14; i++) k.cyl(U0 + 1.2 + i * 0.42, j0 + 0.26, f + 0.93, 0.06, 0.055, 0.16 + 0.08 * hash1(i), 7, ['#f3efe4', '#b5653c', '#5a8fc0', '#e0b02a'][i % 4]); k.box(U0 + 6.4, j0 + 0.32, f + 0.93, 0.5, 0.36, 0.34, '#2f363b'); k.box(U0 + 6.4, j0 + 0.51, f + 0.98, 0.42, 0.02, 0.24, '#7fd0c0', GLOW); }
  { const [u, v] = b.desk, f = FL(u, v); k.box(u, v, f + 0.7, 1.9, 0.9, 0.06, '#c9a06a', P0, { bottom: true }); for (const e of [-0.85, 0.85]) k.box(u + e, v, f - 0.05, 0.08, 0.8, 0.76, '#8f6a40'); k.box(u + 0.3, v + 0.1, f + 0.76, 0.6, 0.06, 0.42, '#23292d'); k.box(u + 0.3, v + 0.06, f + 0.8, 0.52, 0.02, 0.34, '#9fd8e8', GLOW); k.box(u - 0.5, v, f + 0.76, 0.34, 0.46, 0.05, '#f7f4ec'); }
  { const u = U1 - 3, v = V0 + 1.9, f = FL(u, v); k.box(u, v, f - 0.04, 4.6, 2.8, 0.18, '#dcbf72'); for (let i = 0; i < 26; i++) k.box(u + (hash1(i) - 0.5) * 4.2, v + (hash1(i * 3) - 0.5) * 2.4, f + 0.12, 0.5, 0.05, 0.05, i % 2 ? '#e8cf88' : '#c9a552', P0, {}, hash1(i * 7) * 3); for (const h of [0.4, 0.8, 1.15]) k.beam([u - 2.35, f + h, v + 1.45], [u + 2.4, f + h, v + 1.45], 0.06, '#3b7a52'); for (const h of [0.4, 0.8, 1.15]) k.beam([u - 2.35, f + h, v - 1.4], [u - 2.35, f + h, v + 1.45], 0.06, '#3b7a52'); for (const [p, q] of [[-2.35, 1.45], [0, 1.45], [2.35, 1.45]]) k.box(u + p, v + q, f, 0.09, 0.09, 1.25, '#3b7a52'); k.cyl(u + 1.7, v + 0.9, f + 0.1, 0.3, 0.34, 0.2, 10, '#5a8fc0', P0, { topCol: col('#a8d8ea') }); }
  { const f = FL(uc - 4.6, V1 - 1.4); k.box(uc - 5.4, V1 - 1.3, f - 0.02, 1.8, 1.4, 0.09, '#8b979b'); k.box(uc - 5.4, V1 - 0.5, f, 0.1, 0.1, 1.2, '#8b979b'); k.box(uc - 5.4, V1 - 0.52, f + 1.15, 0.5, 0.12, 0.3, '#23292d'); } yield;
  const L = [[uc - 5, Y(3), b.v], [uc, Y(3), b.v], [uc + 5, Y(3), b.v]]; for (const [u, h, v] of L) k.box(u, v, h, 1.3, 0.24, 0.07, '#fdf8ea', GLOW, { bottom: true });
  yield* k.bake(from, roomLight({ amb: 0.62, reach: 3.4, floor: FL, lamps: L.map(([u, h, v]) => [u, h - 0.2, v, 0.5]), days: [[uc, Y(1.6), V1 + 0.3, 0, -1, 0.7, 3.4], ...sw.map(([p, q]) => [(p + q) / 2, Y(1.8), V1 + 0.2, 0, -1, 0.5, 3]), ...nw.map(([p, q]) => [(p + q) / 2, Y(1.8), V0 - 0.2, 0, 1, 0.4, 3])] })); yield;
  const IN = [0.6, 0.12]; S.put(S.cell(400, 480, S.art.chart, 400), U0 + 0.14, b.v + 0.6, Y(1.1), 1.5, 1.8, 'e', IN); S.put(S.cell(320, 320, S.art.zone('gazelle', 'בהחלמה'), 320), U1 - 3, V0 + 0.14, Y(2.0), 1.1, 1.1, 's', IN);
  // קירות להתנגשות (עם הפתח), וגוף השולחנות
  const w = 0.12; for (const [n, a, c, d, e] of [['cn', U0, V0, U1, V0 + w * 2], ['ce', U1 - w * 2, V0, U1, V1], ['cw', U0, V0, U0 + w * 2, V1], ['cs1', U0, V1 - w * 2, D[0], V1], ['cs2', D[1], V1 - w * 2, U1, V1]]) k.solid(n, a, c, d, e, b.h);
  k.solid('cbed', b.bed[0] - 1.1, b.bed[1] - 0.5, b.bed[0] + 1.1, b.bed[1] + 0.5, 0.9); k.solid('cdesk', b.desk[0] - 0.95, b.desk[1] - 0.45, b.desk[0] + 0.95, b.desk[1] + 0.45, 0.8); k.solid('ccab', U0 + 0.8, V0, U0 + 7.2, V0 + 0.75, 1); k.solid('cpen', U1 - 5.4, V0, U1, V0 + 3.4, 1.2);
  k.roof(U0 - 0.5, V0 - 0.5, U1 + 0.5, b.v, Y(b.h - 0.2), Y(b.top - 0.1)); k.roof(U0 - 0.5, b.v, U1 + 0.5, V1 + 0.5, Y(b.top - 0.1), Y(b.h - 0.2));
  yield;
}

// ---------- שביל התצפית: כבש, גשר עץ, רחבת האכלה ומגדל ----------
export function deckY(k) { return k.HL(DECK.u, 86) + DECK.y; }
export function* buildDeck(k, S) {
  const Q = DECK, y1 = deckY(k), hw = Q.w / 2, U = Q.u, [r0, r1] = Q.ramp, [a0, a1] = Q.run, T = Q.tower, P = Q.pad, y0 = k.HL(U, r0) + 0.06, yt = k.HL(T.su, 82) + T.y; k.use('walls');
  const planks = (u0, v0, u1, v1, y, alongV = true) => { const L = alongV ? v1 - v0 : u1 - u0, n = Math.round(L / 0.62); for (let i = 0; i < n; i++) { const c = col(DECKC, 0.84 + 0.3 * hash1(i * 7 + Math.round(u0))); if (alongV) k.box((u0 + u1) / 2, v0 + ((i + 0.5) * L) / n, y - 0.09, u1 - u0, L / n - 0.05, 0.09, c); else k.box(u0 + ((i + 0.5) * L) / n, (v0 + v1) / 2, y - 0.09, L / n - 0.05, v1 - v0, 0.09, c); } k.box((u0 + u1) / 2, (v0 + v1) / 2, y - 0.26, u1 - u0, v1 - v0, 0.15, '#6b4c2c', P0, { bottom: true, noTop: true }); };
  const post = (u, v, y) => { const h = k.HL(u, v); k.cyl(u, v, h - 0.4, 0.15, 0.13, y - h + 0.36, 7, BARK, P0, { smooth: true }); };
  // מעקה בין שתי נקודות [u, y, v]: עמודים, מאחז וחבלים
  const rail = (a, b, id, sol = true) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / 1.9)); for (let i = 0; i <= n; i++) { const t = i / n, u = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, v = a[2] + (b[2] - a[2]) * t; k.cyl(u, v, y - 0.1, 0.055, 0.05, 1.22, 5, BARK, P0, { smooth: true }); } k.beam([a[0], a[1] + 1.1, a[2]], [b[0], b[1] + 1.1, b[2]], 0.1, LOG); for (const h of [0.35, 0.72]) k.beam([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.045, '#d2b98a'); if (sol) k.walk.push(['wall', a[0], a[2], b[0], b[2], a[1] - 0.2, 1.3, 0.08, b[1] - 0.2, false]); void id; };
  // הכבש
  { const n = 26; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 0.93) / n, c = col(DECKC, 0.84 + 0.3 * hash1(i * 5)), Y0 = y0 + (y1 - y0) * t0, Y1 = y0 + (y1 - y0) * t1, v0 = r0 + (r1 - r0) * t0, v1 = r0 + (r1 - r0) * t1; k.face([[U - hw, Y0, v0], [U + hw, Y0, v0], [U + hw, Y1, v1], [U - hw, Y1, v1]], [0, 1, 0], c); } for (const s of [-1, 1]) { k.beam([U + s * (hw - 0.1), y0 - 0.16, r0], [U + s * (hw - 0.1), y1 - 0.16, r1], 0.24, '#6b4c2c'); rail([U + s * hw, y0, r0], [U + s * hw, y1, r1], 'r' + s); for (const t of [0.35, 0.7, 1]) post(U + s * (hw - 0.1), r0 + (r1 - r0) * t, y0 + (y1 - y0) * t - 0.1); } k.walk.push(['ramp', U, r0 - 0.3, y0 - 0.05, U, r1, y1, hw]); } yield;
  planks(U - hw, a0, U + hw, a1, y1); k.walk.push(['floor', [[U - hw, a0 - 0.1], [U + hw, a0 - 0.1], [U + hw, a1 + 0.1], [U - hw, a1 + 0.1]], y1]);
  rail([U - hw, y1, a0], [U - hw, y1, a1], 'd1'); rail([U + hw, y1, a0], [U + hw, y1, a1], 'd2'); for (let v = a0 + 4; v < a1; v += 6) for (const s of [-1, 1]) post(U + s * (hw - 0.15), v, y1 - 0.1); yield;
  planks(P.u0, P.v0, P.u1, P.v1, y1, false); k.walk.push(['floor', [[P.u0, P.v0], [P.u1 + 5.4, P.v0], [P.u1 + 5.4, P.v1], [P.u0, P.v1]], y1]);
  rail([P.u0, y1, P.v0], [U - hw, y1, P.v0], 'p1'); rail([U + hw, y1, P.v0], [T.su - 1, y1, P.v0], 'p2'); rail([P.u0, y1, P.v0], [P.u0, y1, P.v1], 'p3'); rail([P.u0, y1, P.v1], [P.u1, y1, P.v1], 'p4'); rail([P.u1, y1, P.v0], [P.u1, y1, P.v1], 'p5'); rail([T.su + 1, y1, P.v0], [P.u1, y1, P.v0], 'p6'); for (const u of [P.u0 + 0.3, 80, 87, P.u1 - 0.3]) for (const v of [P.v0 + 0.3, P.v1 - 0.3]) post(u, v, y1 - 0.1); yield;
  // סוכך קש מעל רחבת ההאכלה, דלי עלים ושלט
  { const u = 80, v = 102; for (const p of [-3.6, 3.6]) for (const q of [-2.6, 2.6]) k.cyl(u + p, v + q, y1, 0.1, 0.09, 2.6, 6, BARK, P0, { smooth: true }); k.loft([[u, y1 + 2.5, v, 5.4, 4.2], [u, y1 + 3.3, v, 3.4, 2.6], [u, y1 + 4.4, v, 0.4, 0.1]], 16, '#d9b364', { up: true, color: (i, j) => col('#d9b364', 0.82 + 0.32 * hash1(j * 7 + i * 3)) }); k.box(u, v, y1 + 2.46, 7.6, 5.6, 0.1, '#8a6a40', P0, { bottom: true }); k.walk.push(['ceil', [[u - 5, v - 4], [u + 5, v - 4], [u + 5, v + 4], [u - 5, v + 4]], y1 + 2.45]); }
  k.on('detail', () => { const u = 78.2, v = P.v1 - 0.7; k.cyl(u, v, y1, 0.3, 0.36, 0.5, 10, '#8b979b', P0, { topCol: col('#5a7a38') }); for (let i = 0; i < 14; i++) k.ball(u + Math.cos(i * 2.4) * 0.22, v + Math.sin(i * 2.4) * 0.22, y1 + 0.55 + 0.05 * (i % 3), 0.13, i % 2 ? '#5a7a38' : '#74903e', 4); });
  S.put(S.cell(512, 150, S.art.board("להאכיל את הג'ירפה", 'עלי שיטה טריים'), 512), 80, P.v1 + 0.12, y1 + 0.2, 2.6, 0.76, 's', [0.12, 0.9]); S.put(S.cell(512, 150, S.art.board("להאכיל את הג'ירפה", 'עלי שיטה טריים'), 512), 80, 99.25, y1 + 2.0, 2.6, 0.62, 's', [0.14, 0.9]); yield;
  // המגדל: מדרגות מהרחבה צפונה, ורחבה עליונה מקורה
  { const [s0, s1] = T.stair, n = 18, w = 0.95, uS = T.su; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, v = s0 + (s1 - s0) * t, y = y1 + (yt - y1) * ((i + 1) / n); k.box(uS, v, y - 0.09, w * 2, Math.abs(s1 - s0) / n + 0.06, 0.09, col(DECKC, 0.84 + 0.3 * hash1(i * 5)), P0, { bottom: true }); } for (const s of [-1, 1]) { k.beam([uS + s * w, y1 - 0.1, s0], [uS + s * w, yt - 0.1, s1], 0.2, '#6b4c2c'); rail([uS + s * w, y1, s0], [uS + s * w, yt, s1], 't' + s); } k.walk.push(['ramp', uS, s0 + 0.2, y1, uS, s1, yt, w]);
    planks(T.u0, T.v0, T.u1, T.v1, yt); k.walk.push(['floor', [[T.u0, T.v0], [T.u1, T.v0], [T.u1, T.v1 + 0.15], [T.u0, T.v1 + 0.15]], yt]);
    rail([T.u0, yt, T.v0], [T.u1, yt, T.v0], 'u1'); rail([T.u0, yt, T.v0], [T.u0, yt, T.v1], 'u2'); rail([T.u1, yt, T.v0], [T.u1, yt, T.v1], 'u3'); rail([T.u0, yt, T.v1], [uS - w, yt, T.v1], 'u4'); rail([uS + w, yt, T.v1], [T.u1, yt, T.v1], 'u5');
    for (const u of [T.u0 + 0.3, T.u1 - 0.3]) for (const v of [T.v0 + 0.3, T.v1 - 0.3]) { const h = k.HL(u, v); k.cyl(u, v, h - 0.4, 0.2, 0.15, yt - h + 3.1, 8, BARK, P0, { smooth: true }); } for (const [p, q] of [[[T.u0 + 0.3, T.v0 + 0.3], [T.u1 - 0.3, T.v0 + 0.3]], [[T.u0 + 0.3, T.v1 - 0.3], [T.u1 - 0.3, T.v1 - 0.3]], [[T.u0 + 0.3, T.v0 + 0.3], [T.u0 + 0.3, T.v1 - 0.3]], [[T.u1 - 0.3, T.v0 + 0.3], [T.u1 - 0.3, T.v1 - 0.3]]]) k.beam([p[0], k.HL(...p) + 0.4, p[1]], [q[0], yt - 0.6, q[1]], 0.12, BARK);
    const cu = (T.u0 + T.u1) / 2, cv = (T.v0 + T.v1) / 2; k.loft([[cu, yt + 2.5, cv, 6, 6.2], [cu, yt + 3.5, cv, 3.6, 3.8], [cu, yt + 5, cv, 0.1, 0.1]], 16, '#d9b364', { up: true, color: (i, j) => col('#d9b364', 0.82 + 0.32 * hash1(j * 7 + i * 5)) }); k.box(cu, cv, yt + 2.48, 8, 8.8, 0.1, '#8a6a40', P0, { bottom: true }); k.walk.push(['ceil', [[T.u0 - 1, T.v0 - 1], [T.u1 + 1, T.v0 - 1], [T.u1 + 1, T.v1 + 1], [T.u0 - 1, T.v1 + 1]], yt + 2.45]);
    for (const s of [-1, 1]) k.box(cu + s * 1.5, cv, yt + 2.3, 0.3, 0.3, 0.18, '#ffe2a6', LAMP, { bottom: true });
    for (const u of [T.u0 + 1.6, T.u1 - 1.6]) { k.cyl(u, T.v0 + 0.7, yt, 0.06, 0.05, 1.15, 6, '#5a6b66'); k.box(u, T.v0 + 0.62, yt + 1.12, 0.3, 0.5, 0.2, '#2f5a6b'); } } // משקפות
  yield;
}

// ---------- שלטי האזורים ----------
const LOGO_AT = [-10, 72.4];
export function* buildSigns(k, S) {
  const n = LOOP.length, at = Object.fromEntries(['giraffe', 'zebra', 'ostrich', 'elephant', 'hippo', 'rhino', 'camel', 'ibex', 'monkey', 'gazelle'].map((q) => [q, (loopAt(...herdAt(q)).i + n - (q === 'gazelle' ? 11 : 7)) % n])); at.lion = 94; k.use('detail'); // קצת לפני שמגיעים לעדר
  for (const [kind, i0] of Object.entries(at)) { // בצד של החיה, מול הנוסע
    const i = i0, a = LOOP[(i + n - 1) % n], b = LOOP[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), du = (b[0] - a[0]) / l, dv = (b[1] - a[1]) / l, H = HERDS[kind][0], s = (H.u - LOOP[i][0]) * -dv + (H.v - LOOP[i][1]) * du > 0 ? 1 : -1, o = ROAD_W * 0.5 + 2.3, u = LOOP[i][0] - dv * o * s, v = LOOP[i][1] + du * o * s, y = k.HL(u, v), face = Math.atan2(-du, -dv) + s * 0.35;
    for (const e of [-0.72, 0.72]) k.cyl(u + Math.cos(face) * e, v - Math.sin(face) * e, y - 0.3, 0.07, 0.06, 2.5, 5, BARK, P0, { smooth: true });
    S.put(S.cell(300, 250, S.art.zone(kind, NAMES[kind]), 300), u + Math.sin(face) * 0.08, v + Math.cos(face) * 0.08, y + 0.95, 1.7, 1.42, face, [0.12, 0.9]); k.box(u, v, y + 0.92, 1.78, 0.07, 1.48, '#5a3f20', P0, { bottom: true }, -face); }
  // לוח הלוגו לפני הקופה, מצד שמאל של הנכנסים (r9-shops)
  { const p = LOGO_AT, h = k.HL(...p); for (const e of [-1.75, 1.75]) k.box(p[0] + e, p[1], h - 0.2, 0.18, 0.18, 4.1, BARK); k.box(p[0], p[1], h + 1.24, 3.5, 0.1, 2.44, '#5a3f20', P0, { bottom: true }); S.logo = S.cell(384, 256, S.art.logo(() => S.logoImg), 384); S.put(S.logo, p[0], p[1] - 0.07, h + 1.3, 3.36, 2.24, 'n', [0.3, 0.8]); k.solid('logo', p[0] - 1.9, p[1] - 0.15, p[0] + 1.9, p[1] + 0.15, 3.9); }
  yield; const w = S.cell(640, 200, S.art.warn, 640), g = LION_GATES[0]; { const u = g.u[0] + 0.24, v = g.v[0], y = k.HL(u, v); S.put(w, u, v, y + 4.85, 4.8, 1.5, 'e', [0.14, 0.9]); k.on('detail', () => k.box(u - 0.14, v, y + 4.8, 0.12, 5, 1.6, '#4f5c4c', P0, { bottom: true })); }
  yield;
}
export { Geo };
