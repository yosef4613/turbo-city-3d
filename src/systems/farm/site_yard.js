// החווה — מה שבחוץ: חצר חצץ ודרכי עפר (צבעי קודקודים, שוליים לא ישרים), שער עם קשת, גדרות, סילו, מגדל מים, טחנת רוח, מיכל,
// עגלה, ספסלים, שלטי החלקות, אחו עם חבילות קש ושוקת, ועצי צל.
import { BUILD, TRACKS, YARD, GATE, BOUNDS, PADDOCK, PLOTS, farmL } from '../../shared/farm.js';
import { Geo, K, P0, SLAT, RIB, SHINGLE, LAMP, C, col, mixCol, hash1 } from './site_kit.js';
import { crop, PRODUCE } from './site_shop.js';
import { tree } from './site_life.js';

const DIRT = [K.DIRT, 0, 3, 0];
const nz = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, h = (p, q) => hash1(p * 7349 + q * 911), s = (t) => t * t * (3 - 2 * t); return (h(i, j) * (1 - s(a)) + h(i + 1, j) * s(a)) * (1 - s(b)) + (h(i, j + 1) * (1 - s(a)) + h(i + 1, j + 1) * s(a)) * s(b); };

// ---------- קרקע ----------
export function* buildGround(k) {
  const grass = col('#8b9159'), dirt = col('#aa9678'), rut = col('#8a7459'), mid = col('#99906a'), grav = col('#c2b8a4'), grav2 = col('#a69a84'), worn = col('#8f7c62');
  k.use('ground'); {
    // החצר: רשת של 3 מ' עם שפה גלית; הצבע — חצץ בהיר עם כתמים, כהה יותר היכן שנוסעים
    const Y = YARD, g = k.g, FT = ['barn', 'shop', 'pack'].map((n) => BUILD[n]).map((b) => [b.u - b.w / 2, b.v - b.d / 2, b.u + b.w / 2, b.v + b.d / 2]);
    // קווי הרשת עוברים בדיוק על קירות המבנים, ותאים שמתחת לרצפה לא מצוירים (חומר הקרקע "מנצח" בעומק ומבצבץ דרך הרצפה)
    const lines = (a, b, cut) => { const L = cut.filter((x) => x > a + 0.5 && x < b - 0.5); for (let i = 0, n = Math.round((b - a) / 3); i <= n; i++) { const x = a + ((b - a) * i) / n; if (i === 0 || i === n || L.every((c) => Math.abs(c - x) > 1)) L.push(x); } return [...new Set(L)].sort((p, q) => p - q); };
    const LU = lines(Y.u0, Y.u1, FT.flatMap((f) => [f[0], f[2]])), LV = lines(Y.v0, Y.v1, FT.flatMap((f) => [f[1], f[3]])), nu = LU.length - 1, nv = LV.length - 1;
    const yc = (u, v) => { const n = nz(u * 0.16, v * 0.16), m = nz(u * 0.5 + 40, v * 0.5); return mixCol(grav, grav2, Math.min(1, n * 0.9 + m * 0.35)); };
    const at = (i, j) => {
      let u = LU[i], v = LV[j]; const e = i === 0 || i === nu || j === 0 || j === nv;
      if (e) { const w = 1.6 * nz(u * 0.23 + 5, v * 0.23) - 0.4; if (i === 0) u += w; if (i === nu) u -= w; if (j === 0) v += w * 0.4; if (j === nv) v -= w; }
      let c = yc(u, v);
      if (e) c = mixCol(c, grass, 0.62); return [[u, k.HL(u, v) + (e ? 0.03 : 0.055), v], c];
    }; yield;
    const hidden = (i, j) => FT.some((f) => LU[i] >= f[0] - 0.01 && LV[j] >= f[1] - 0.01 && LU[i + 1] <= f[2] + 0.01 && LV[j + 1] <= f[3] + 0.01);
    const V = (q) => g.v(q[0][0], q[0][1], q[0][2], 0, 1, 0, q[1][0], q[1][1], q[1][2], q[0][0], q[0][2], ...DIRT); yield;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { if (hidden(i, j)) continue; const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); V(a); V(d); V(c); V(a); V(c); V(b); }
    // דרכים: פרופיל רוחב — שפת עשב, שול, חריץ גלגל, אמצע, חריץ, שול, שפה
    const FR = [[-0.62, grass, 0.02], [-0.44, dirt, 0.05], [-0.25, rut, 0.05], [0, mid, 0.07], [0.25, rut, 0.05], [0.44, dirt, 0.05], [0.62, grass, 0.02]];
    // נתיבי נסיעה בתוך החצר: אותם חריצים, והשפה נבלעת בחצץ
    const FY = [[-0.6, null, 0.012, 0], [-0.42, null, 0.02, 0.08], [-0.25, null, 0.02, 0.75], [0, null, 0.03, 0.3], [0.25, null, 0.02, 0.75], [0.42, null, 0.02, 0.08], [0.6, null, 0.012, 0]]; // [.., מהחצר, גובה, כמה חריץ]
    const road = (p, q, w, lift, seed, F = FR) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 4)), du = (q[0] - p[0]) / L, dv = (q[1] - p[1]) / L;
      const pt = (i, f) => { const s = (i / n) * L, e = Math.abs(f[0]) > 0.6 ? (nz(s * 0.3 + seed, f[0] * 9) - 0.5) * 1.1 : 0, o = f[0] * w + Math.sign(f[0]) * e, u = p[0] + du * s - dv * o, v = p[1] + dv * s + du * o, t = f[1] ? 0.88 + 0.26 * nz(s * 0.4 + seed, f[0] * 5 + 3) : 1, c = f[1] || mixCol(yc(u, v), worn, f[3] * (0.7 + 0.5 * nz(s * 0.35 + seed, f[0] * 7))); return [[u, k.HL(u, v) + f[2] + lift, v], [c[0] * t, c[1] * t, c[2] * t]]; };
      for (let i = 0; i < n; i++) for (let j = 0; j + 1 < F.length; j++) { const a = pt(i, F[j]), b = pt(i + 1, F[j]), c = pt(i + 1, F[j + 1]), d = pt(i, F[j + 1]); V(a); V(c); V(b); V(a); V(d); V(c); }
    }; yield;
    for (const t of TRACKS) { const [a, b] = t.pts; if (t.id === 'spine') { road([0, 1.5], [0, 15.5], t.w, 0.012, 3); road([0, YARD.v1 - 1], b, t.w, 0.012, 7); } else road(a, b, t.w, t.id === 'cross' ? 0 : 0.004, t.id === 'cross' ? 19 : 31); }
    road([42, 50], [BUILD.ghW.u - BUILD.ghW.w / 2, 50], 3.2, 0.006, 41); road([90.5, 50], [100.5, 50], 3.2, 0.006, 43); road([-128, 4], [-128, 12.4], 6, 0.006, 47);
    road([0, 15], [0, YARD.v1], 5.4, 0.045, 61, FY); road([-1.5, 54], [BUILD.barn.u + BUILD.barn.w / 2 + 0.2, 54], 4.6, 0.05, 67, FY); road([1.5, 58], [BUILD.pack.u - BUILD.pack.w / 2 - 0.2, 58], 4, 0.05, 71, FY); road([1.5, 34], [BUILD.shop.u, 30.6], 3, 0.05, 73, FY);
  }
  yield;
}

// ---------- גדרות ----------
// קו גדר: עמודים כל 3.75 מ' ושלוש קורות. style: 'wood' / 'white'
function fenceRun(k, id, a, b, style) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3.75)), du = (b[0] - a[0]) / L, dv = (b[1] - a[1]) / L, c = style === 'white' ? '#efebe0' : '#a98c66', ang = Math.atan2(dv, du), pc = style === 'white' ? '#f6f3ea' : '#8f7350';
  const P = (i) => { const s = (i / n) * L; return [a[0] + du * s, a[1] + dv * s]; };
  for (let i = 0; i <= n; i++) { const [u, v] = P(i), y = k.HL(u, v), j = style === 'white' ? 0 : (hash1(i * 7 + Math.round(a[0] + a[1])) - 0.5) * 0.12; k.box(u, v, y - 0.3, 0.16, 0.16, 1.62 + j, pc, P0, {}, ang); }
  const nx = -dv, ny = du, tn = style === 'white' && !id.startsWith('pad') ? [0.4, 0.78, 1.14] : [0.48, 1.04];
  for (let i = 0; i < n; i++) {
    const [u0, v0] = P(i), [u1, v1] = P(i + 1), y0 = k.HL(u0, v0), y1 = k.HL(u1, v1);
    for (const h of tn) { const t = style === 'white' ? 1 : 0.86 + 0.26 * hash1(i * 13 + Math.round(h * 10) + Math.round(a[0])), cc = col(c, t), j = style === 'white' ? 0 : (hash1(i * 5 + h * 31) - 0.5) * 0.09, H = 0.15, o = 0.05;
      const p = (u, y, v, s) => [u + nx * o * s, y, v + ny * o * s];
      for (const s of [-1, 1]) k.face([p(u0, y0 + h + j, v0, s), p(u1, y1 + h - j, v1, s), p(u1, y1 + h - j + H, v1, s), p(u0, y0 + h + j + H, v0, s)], [nx * s, 0, ny * s], cc);
      if (h > 0.9) k.face([p(u0, y0 + h + j + H, v0, -1), p(u1, y1 + h - j + H, v1, -1), p(u1, y1 + h - j + H, v1, 1), p(u0, y0 + h + j + H, v0, 1)], [0, 1, 0], [cc[0] * 1.08, cc[1] * 1.08, cc[2] * 1.08]);
    }
  }
  const m = Math.max(1, Math.ceil(L / 32)), w = 0.1;
  for (let i = 0; i < m; i++) { const u0 = a[0] + (du * L * i) / m, v0 = a[1] + (dv * L * i) / m, u1 = a[0] + (du * L * (i + 1)) / m, v1 = a[1] + (dv * L * (i + 1)) / m; k.solid(`${id}-${i}`, Math.min(u0, u1) - w, Math.min(v0, v1) - w, Math.max(u0, u1) + w, Math.max(v0, v1) + w, 1.3); }
}
export function* buildFences(k) {
  const B = BOUNDS, V = BUILD.village, g0 = GATE.u - GATE.w / 2 - 0.5, g1 = GATE.u + GATE.w / 2 + 0.5, P = PADDOCK, pg = P.u1 - 26;
  k.use('detail'); {
    fenceRun(k, 'fence-n1', [B.u0, B.v0], [V.u - V.w / 2 - 0.3, B.v0], 'white'); fenceRun(k, 'fence-n2', [V.u + V.w / 2 + 0.3, B.v0], [g0, B.v0], 'white'); fenceRun(k, 'fence-n3', [g1, B.v0], [B.u1, B.v0], 'white');
    fenceRun(k, 'fence-e', [B.u1, B.v0], [B.u1, B.v1], 'wood'); fenceRun(k, 'fence-s', [B.u1, B.v1], [B.u0, B.v1], 'wood'); fenceRun(k, 'fence-w', [B.u0, B.v1], [B.u0, B.v0], 'wood');
    fenceRun(k, 'pad-n1', [P.u0, P.v0], [pg - 1.8, P.v0], 'white'); fenceRun(k, 'pad-n2', [pg + 1.8, P.v0], [P.u1, P.v0], 'white'); fenceRun(k, 'pad-e', [P.u1, P.v0], [P.u1, P.v1], 'white'); fenceRun(k, 'pad-s', [P.u1, P.v1], [P.u0, P.v1], 'white'); fenceRun(k, 'pad-w', [P.u0, P.v1], [P.u0, P.v0], 'white'); yield;
    // שער האחו — פתוח פנימה
    gateLeaf(k, pg - 1.8, P.v0, 1.2, 3.2, '#c9d0d4');
  }
  yield;
}
// כנף שער עץ: ציר ב-(u, v), פתוחה בזווית a
function gateLeaf(k, u, v, a, L, c) {
  const e = [u + Math.cos(a) * L, v + Math.sin(a) * L], y0 = k.HL(u, v), y1 = k.HL(e[0], e[1]);
  for (const h of [0.25, 0.55, 0.85, 1.2]) k.beam([u, y0 + h, v], [e[0], y1 + h, e[1]], 0.1, c); for (const f of [0.03, 0.5, 0.98]) { const p = u + (e[0] - u) * f, q = v + (e[1] - v) * f; k.box(p, q, y0 + (y1 - y0) * f + 0.15, 0.1, 0.1, 1.15, c, P0, {}, a); } k.beam([u, y0 + 0.25, v], [e[0], y1 + 1.2, e[1]], 0.08, c);
}

// ---------- שער הכניסה ----------
export function* buildGate(k, S) {
  const G = GATE, a = G.w / 2 + 0.75, y0 = Math.max(k.HL(-a, G.v), k.HL(a, G.v)), top = y0 + 5.5, st = [K.MASON, 3, 3, 0];
  k.use('walls'); {
    for (const s of [-1, 1]) { const u = G.u + s * a, y = k.HL(u, G.v); k.box(u, G.v, y - 0.5, 1.15, 1.15, 2.7, '#b3a68c', st); k.box(u, G.v, y + 2.2, 1.4, 1.4, 0.16, '#d6ccb4'); k.box(u, G.v, y + 2.36, 0.34, 0.34, top - y - 2.2, C.woodD); k.beam([u, top - 1.3, G.v], [u - s * 1.5, top + 0.05, G.v], 0.2, C.woodD); k.box(u + s * 0.02, G.v - 0.62, y + 1.65, 0.24, 0.2, 0.34, '#ffe2a6', LAMP); k.box(u, G.v - 0.6, y + 2.0, 0.34, 0.3, 0.07, C.dark); }
    k.box(G.u, G.v, top, a * 2 + 1.6, 0.34, 0.36, '#7a5230', P0, { bottom: true }); yield;
    // גגון רעפים קטן מעל הקורה
    for (const s of [-1, 1]) { const q = [[G.u - a - 1, top + 0.42, G.v + s * 0.75], [G.u + a + 1, top + 0.42, G.v + s * 0.75], [G.u + a + 1, top + 0.95, G.v], [G.u - a - 1, top + 0.95, G.v]]; k.face(q, [0, 1, 0], '#7d2a1e', SHINGLE(4), [[0, 0], [12.5, 0], [12.5, 0.95], [0, 0.95]]); k.face(q, [0, -1, 0], '#5b3d22'); }
    k.box(G.u, G.v, top - 1.42, 6.3, 0.14, 1.3, '#4a2e16', P0, { bottom: true }); for (const e of [-2.7, 2.7]) k.box(G.u + e, G.v, top - 0.15, 0.06, 0.06, 0.18, C.dark); yield;
    for (const e of [-1.8, 1.8]) for (const s of [-1, 1]) { k.beam([G.u + e, top + 0.05, G.v], [G.u + e, top - 0.02, G.v + s * 0.85], 0.05, C.dark); k.box(G.u + e, G.v + s * 0.85, top - 0.12, 0.42, 0.16, 0.1, '#fff0c4', LAMP, { bottom: true }); }
  }
  yield;
  const c = S.cell(832, 160, S.art.gate, 832); for (const s of ['n', 's']) S.put(c, G.u, G.v + (s === 'n' ? -0.09 : 0.09), top - 1.37, 6.15, 1.2, s, [0.12, 0.85]);
  k.on('detail', () => { for (const s of [-1, 1]) { gateLeaf(k, G.u + s * (a - 0.6), G.v + 0.3, s > 0 ? 1.25 : Math.PI - 1.25, 4.2, '#f3efe4'); planter(k, G.u + s * (a + 1.6), G.v - 0.9, 1.7, 0.7, s); } });
  for (const s of [-1, 1]) k.solid('gate' + s, G.u + s * a - 0.58, G.v - 0.58, G.u + s * a + 0.58, G.v + 0.58, 5);
}
// אדנית פרחים
function planter(k, u, v, w, d, seed) {
  const y = k.HL(u, v); k.box(u, v, y - 0.15, w, d, 0.6, '#8d6138', P0, { topCol: col('#4a3622') });
  const n = Math.round(w * 6); for (let i = 0; i < n; i++) { const a = u + ((i + 0.5) / n - 0.5) * (w - 0.15), b = v + (hash1(i * 3 + seed) - 0.5) * (d - 0.2); k.ball(a, b, y + 0.52, 0.15, '#4f7a38', 4, 0.9); k.ball(a + 0.03, b, y + 0.68 + 0.08 * hash1(i), 0.095, ['#e24b3a', '#f4c430', '#f3efe4', '#d0508a'][(i + seed + 8) % 4], 5); }
}
const bench = (k, u, v, ang) => { const y = k.HL(u, v), c = Math.cos(ang), s = Math.sin(ang), P = (a, b) => [u + a * c - b * s, v + a * s + b * c]; for (const e of [-0.75, 0.75]) { const q = P(e, 0); k.box(q[0], q[1], y - 0.05, 0.09, 0.46, 0.46, C.dark, P0, {}, ang); } for (const e of [-0.15, 0.03, 0.2]) { const q = P(0, e); k.box(q[0], q[1], y + 0.42, 1.8, 0.14, 0.05, '#b98a56', P0, {}, ang); } for (const h of [0.62, 0.8]) { const q = P(0, -0.25); k.box(q[0], q[1], y + h, 1.8, 0.05, 0.13, '#b98a56', P0, {}, ang); } for (const e of [-0.75, 0.75]) { const q = P(e, -0.24); k.box(q[0], q[1], y + 0.4, 0.07, 0.05, 0.55, C.dark, P0, {}, ang); } };
// תרנגולת: גוף, צוואר, זנב, כרבולת ורגליים (‏~70 משולשים)
function hen(k, u, v, a, n) {
  const y = k.HL(u, v) + 0.05, c = ['#f1ece2', '#9a5a30', '#2d2624'][n], q = Math.cos(a), s = Math.sin(a), P = (x, h, z = 0) => [u + x * q - z * s, y + h, v + x * s + z * q];
  k.ball(u, v, y + 0.24, 0.16, c, 6, 0.9, true); k.beam(P(0.08, 0.3), P(0.17, 0.46), 0.1, c); k.beam(P(-0.1, 0.28), P(-0.24, 0.42), 0.12, col(c, 0.8)); k.beam(P(0.12, 0.47), P(0.23, 0.47), 0.09, c); k.beam(P(0.22, 0.46), P(0.29, 0.445), 0.035, '#e0a020'); k.beam(P(0.13, 0.54), P(0.21, 0.54), 0.04, '#c8231a'); for (const e of [-0.05, 0.05]) k.beam(P(0.01, 0.0, e), P(0, 0.14, e), 0.025, '#e0a020');
}
// ציצת עשב: שני כרטיסים מוצלבים באטלס השלטים (תא העשב)
export function tufts(k, list) {
  const B = BUILD, out = [], add = (u, v, s, i) => { const y = k.HL(u, v); for (const a of [hash1(i) * 3, hash1(i) * 3 + 1.4]) out.push({ c: [u, y + 0.26 * s, v], e1: { x: Math.cos(a) * 0.5 * s, y: 0, z: Math.sin(a) * 0.5 * s }, e2: { x: 0, y: 0.3 * s, z: 0 }, n: [Math.sin(a) * 0.3, 1, Math.cos(a) * 0.3] }); };
  let i = 1; for (const b of [B.barn, B.shop, B.pack]) { const w = b.w / 2 + 0.3, d = b.d / 2 + 0.3, P = 2 * (b.w + b.d); for (let s = 0; s < P; s += 1.7) { i++; if (hash1(i * 5) < 0.35) continue; let u, v; if (s < b.w) { u = b.u - w + s; v = b.v - d; } else if (s < b.w + b.d) { u = b.u + w; v = b.v - d + s - b.w; } else if (s < 2 * b.w + b.d) { u = b.u + w - (s - b.w - b.d); v = b.v + d; } else { u = b.u - w; v = b.v + d - (s - 2 * b.w - b.d); } const e = b.door === 'e' ? u > b.u + w - 0.1 && Math.abs(v - b.v) < 5.6 : b.door === 's' ? v > b.v + d - 0.1 : u < b.u - w + 0.1 && Math.abs(v - b.v) < 3; if (!e) add(u, v, 0.7 + hash1(i * 3) * 0.6, i); } }
  for (const [u, v, r] of list) for (let j = 0; j < 6; j++) { i++; const a = j * 1.05 + hash1(i); add(u + Math.cos(a) * r, v + Math.sin(a) * r, 0.7 + hash1(i * 3) * 0.6, i); }
  for (let j = 0; j < 46; j++) { i++; const e = j % 4, t = hash1(i * 7); add(e === 0 ? YARD.u0 + 1 + t * 1.6 : e === 1 ? YARD.u1 - 1 - t * 1.6 : YARD.u0 + 3 + t * 82, e < 2 ? YARD.v0 + 4 + hash1(i) * 62 : e === 2 ? YARD.v1 - 1.2 - hash1(i) * 1.5 : 15.6 + hash1(i), 0.8 + t * 0.7, i); }
  return out.filter((q) => Math.abs(q.c[0]) > 5.4);
}
// חבילת קש עגולה ששוכבת על הצד (ציר לאורך ang)
export function roundBale(k, u, v, ang, y = null, R = 0.78, D = 0.62) {
  const c = Math.cos(ang), s = Math.sin(ang), y0 = (y == null ? k.HL(u, v) - 0.05 : y) + R, n = 14, g = k.g, P = (a, z) => [u + Math.cos(a) * R * c - z * s, y0 + Math.sin(a) * R, v + Math.cos(a) * R * s + z * c];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, t = 0.86 + 0.22 * hash1(i * 3 + Math.round(u)), cc = col(i % 3 === 1 ? '#cda650' : '#dfba63', t);
    const m = (a + b) / 2, nr = [Math.cos(m) * c, Math.sin(m), Math.cos(m) * s]; k.face([P(a, -D), P(b, -D), P(b, D), P(a, D)], nr, cc);
    for (const e of [-1, 1]) { const N = [-s * e, 0, c * e], o = [u - e * (D + 0.02) * s, y0, v + e * (D + 0.02) * c], r = (q, f) => { const p = P(q, e * D); return [o[0] + (p[0] - o[0]) * f, o[1] + (p[1] - o[1]) * f, o[2] + (p[2] - o[2]) * f]; }; k.face([r(a, 0.55), r(b, 0.55), P(b, e * D), P(a, e * D)], N, col('#e6c777', t)); k.face([o, r(a, 0.55), r(b, 0.55), o], N, col('#b98f41', t)); }
  }
  void g;
}

// ---------- מתקני החצר ----------
export const SHADE = [[-22, 25, 1.75, 1], [-29.5, 35, 1.35, 2], [40.5, 40, 1.5, 3], [7.5, 27.5, 1.2, 4], [-40, 84, 1.3, 5], [47, 22, 1.5, 6]]; // [u, v, גודל, זרע]
export function* buildYard(k, S, cards, H) {
  const B = BUILD, HL = k.HL, conc = '#c9c6bb';
  k.use('walls'); {
    // סילו גדול וסילו קטן: טבעות מתכת, כיפה, ארובת מילוי וסולם
    const silo = (u, v, r, h, c) => { const y = HL(u, v), n = 16; k.cyl(u, v, y - 0.5, r + 0.25, r + 0.25, 0.85, n, '#a8a498'); k.cyl(u, v, y + 0.35, r, r, h - 0.35, n, c, SLAT, { noTop: true }); k.cyl(u, v, y + h, r * 1.03, r * 0.8, r * 0.42, n, '#a3282a', P0, { noTop: true }); k.cyl(u, v, y + h + r * 0.42, r * 0.8, r * 0.12, r * 0.32, n, '#a3282a'); k.cyl(u, v, y + h + r * 0.74, 0.22, 0.22, 0.35, 8, '#d9dde0'); for (const q of [0.35, 0.68]) k.cyl(u, v, y + h * q, r + 0.03, r + 0.03, 0.16, n, '#a3282a', P0); }; yield;
    const s = B.silo; silo(s.u, s.v, s.r, s.h, '#dfe3e2'); silo(s.u + 0.4, s.v + 5.6, 1.9, 7.6, '#cfd6d6');
    { const y = HL(s.u, s.v), u = s.u + s.r + 0.12; for (const e of [-0.24, 0.24]) k.box(u, s.v + e, y, 0.06, 0.06, s.h + 0.6, '#8b949a'); k.beam([s.u + 0.4, y + 8.2, s.v + 5.6], [s.u, y + s.h + 1.6, s.v + 0.6], 0.24, '#aeb4ba'); }
    // מגדל המים: רגליים, מיכל עץ עם חישוקים, גג חרוטי, והשם
    const w = B.water, y = HL(w.u, w.v), h0 = y + 7.2; for (const a of [-1, 1]) for (const b of [-1, 1]) { k.beam([w.u + a * 1.75, y - 0.3, w.v + b * 1.75], [w.u + a * 1.25, h0, w.v + b * 1.25], 0.24, '#7a5230'); k.box(w.u + a * 1.75, w.v + b * 1.75, y - 0.3, 0.6, 0.6, 0.45, conc); } yield;
    for (const [y0, y1, p, q] of [[y + 0.6, y + 3.5, 1.72, 1.5], [y + 3.8, y + 6.9, 1.5, 1.3]]) for (const a of [-1, 1]) { k.beam([w.u - p, y0, w.v + a * p], [w.u + q, y1, w.v + a * q], 0.1, '#8d6138'); k.beam([w.u + a * p, y0, w.v - p], [w.u + a * q, y1, w.v + q], 0.1, '#8d6138'); }
    k.box(w.u, w.v, h0, 4.7, 4.7, 0.18, '#8d6138', P0, { bottom: true }); k.cyl(w.u, w.v, h0 + 0.18, w.r, w.r * 0.97, 3.1, 14, '#a8733f', RIB, { bays: 0.32, noTop: true }); for (const q of [0.45, 1.55, 2.65]) k.cyl(w.u, w.v, h0 + q, w.r + 0.03, w.r + 0.03, 0.09, 14, '#4a4f52'); k.cyl(w.u, w.v, h0 + 3.2, w.r + 0.35, 0.06, 1.35, 14, '#7d2a1e'); k.box(w.u + 0.6, w.v + 0.6, y, 0.12, 0.12, 7.3, '#5d666c'); yield;
    // מיכל שוכב על כבש
    const t = B.tank, ty = HL(t.u, t.v); for (const e of [-1, 1]) k.box(t.u, t.v + e * 1.1, ty - 0.3, 2.2, 0.3, 1.1, conc); { const n = 14, R = 1.15, L = 2.1, P = (a, z, r = R) => [t.u + Math.cos(a) * r, ty + 1.75 + Math.sin(a) * r, t.v + z]; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, m = (a + b) / 2, N = [Math.cos(m), Math.sin(m), 0]; k.face([P(a, -L), P(b, -L), P(b, L), P(a, L)], N, '#e9ece8'); for (const z of [-1.1, 1.1]) k.face([P(a, z - 0.08, R + 0.02), P(b, z - 0.08, R + 0.02), P(b, z + 0.08, R + 0.02), P(a, z + 0.08, R + 0.02)], N, C.green); for (const e of [-1, 1]) k.face([[t.u, ty + 1.75, t.v + e * (L + 0.25)], P(a, e * L), P(b, e * L), [t.u, ty + 1.75, t.v + e * (L + 0.25)]], [0, 0, e], '#d5dad6'); } k.box(t.u, t.v, ty + 2.85, 0.5, 0.5, 0.2, '#8b949a'); } yield;
    // מגדל טחנת הרוח (הרוטור — רשת נעה)
    const m = B.windmill, my = HL(m.u, m.v); for (const a of [-1, 1]) for (const b of [-1, 1]) k.beam([m.u + a * 1.25, my - 0.2, m.v + b * 1.25], [m.u + a * 0.16, my + m.h, m.v + b * 0.16], 0.13, '#9aa4a8');
    for (let i = 0; i < 4; i++) { const y0 = my + 0.3 + i * 2.6, y1 = y0 + 2.4, p = 1.25 - (1.09 * (y0 - my)) / m.h, q = 1.25 - (1.09 * (y1 - my)) / m.h; for (const a of [-1, 1]) { k.beam([m.u - p, y0, m.v + a * p], [m.u + q, y1, m.v + a * q], 0.055, '#9aa4a8'); k.beam([m.u + a * p, y0, m.v - p], [m.u + a * q, y1, m.v + q], 0.055, '#9aa4a8'); k.box(m.u, m.v + a * q, y1, q * 2, 0.05, 0.05, '#9aa4a8'); k.box(m.u + a * q, m.v, y1, 0.05, q * 2, 0.05, '#9aa4a8'); } } yield;
    k.box(m.u, m.v, my + m.h, 0.4, 0.9, 0.42, '#6b7479');
    // עמודי תאורה של החצר
    for (const [u, v] of [[-13, 28], [12, 44], [-13, 78], [10, 78]]) { const yy = HL(u, v); k.box(u, v, yy - 0.3, 0.16, 0.16, 5.3, '#6b4e33'); k.beam([u, yy + 4.8, v], [u + (u < 0 ? 1 : -1), yy + 5.0, v], 0.08, C.dark); const e = u + (u < 0 ? 1.05 : -1.05); k.cyl(e, v, yy + 4.68, 0.36, 0.1, 0.3, 9, C.green); k.box(e, v, yy + 4.62, 0.28, 0.28, 0.08, '#ffe2a6', LAMP, { bottom: true }); }
  }
  yield;
  { const w = B.water, y = HL(w.u, w.v) + 7.2 + 0.75; const c = S.cell(400, 150, S.art.wood('חוות טורבו', '', { bg: '#efe3c6', fg: '#7d1d17', frame: '#7d1d17', n: 3 }), 400); S.put(c, w.u, w.v - w.r - 0.07, y, 3.1, 1.2, 'n', [0.1, 0.8]); S.put(c, w.u + w.r + 0.07, w.v, y, 3.1, 1.2, 'e', [0.1, 0.8]); }
  // עצי צל בחצר ובפינות
  for (const [u, v, s, n] of SHADE) { tree(k, cards, u, v, s, n * 1.3, 200 + n, { n: 18 }); k.solid('shade' + n, u - 0.35, v - 0.35, u + 0.35, v + 0.35, 4); }
  k.use('detail'); {
    // עגלת עץ עם יבול
    const cu = -15, cv = 33.5, y = HL(cu, cv); k.box(cu, cv, y + 0.72, 3.0, 1.5, 0.12, '#9c6b3c', P0, { bottom: true }); for (const e of [-0.72, 0.72]) for (const h of [0.86, 1.12]) k.box(cu, cv + e, y + h, 3.0, 0.06, 0.2, '#b5321f'); for (const e of [-1.47, 1.47]) for (const h of [0.86, 1.12]) k.box(cu + e, cv, y + h, 0.06, 1.5, 0.2, '#b5321f');
    for (const e of [-0.95, 0.95]) for (const s of [-0.86, 0.86]) { for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, b = ((i + 1) / 12) * 6.283; k.beam([cu + e + Math.cos(a) * 0.48, y + 0.52 + Math.sin(a) * 0.48, cv + s], [cu + e + Math.cos(b) * 0.48, y + 0.52 + Math.sin(b) * 0.48, cv + s], 0.09, '#5b3d22'); } for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.2; k.beam([cu + e, y + 0.52, cv + s], [cu + e + Math.cos(a) * 0.46, y + 0.52 + Math.sin(a) * 0.46, cv + s], 0.05, '#8d6138'); } } k.beam([cu + 1.5, y + 0.7, cv], [cu + 3.2, y + 0.12, cv], 0.1, '#6b4e33'); yield;
    for (let i = 0; i < 20; i++) k.ball(cu + (hash1(i * 3) - 0.5) * 2.5, cv + (hash1(i * 5 + 1) - 0.5) * 1.05, y + 1.05 + hash1(i * 7) * 0.28, 0.24, i % 4 ? '#e07a1e' : '#d9b65a', 7, 0.78); k.solid('cart', cu - 1.6, cv - 0.95, cu + 1.6, cv + 0.95, 1.4);
    bench(k, 11.5, 31.2, 0); bench(k, -9, 40, Math.PI / 2); bench(k, 33.5, 32, 0); for (const [u, v, w, n] of [[11.5, 28.7, 2.2, 1], [33, 28.7, 2.2, 2], [-14.6, 48.6, 0.8, 3], [-14.6, 59.4, 0.8, 4], [15.6, 52.4, 0.9, 5]]) planter(k, u, v, w, w > 1 ? 0.6 : 1.6, n); yield;
    // חבילות עגולות: פירמידה ליד המתבן ופזורות באחו
    for (const [u, v, h] of [[-37.6, 62, 0], [-37.6, 63.7, 0], [-37.6, 65.4, 0], [-37.6, 62.85, 1], [-37.6, 64.55, 1], [-37.6, 63.7, 2]]) roundBale(k, u, v, Math.PI / 2, HL(-37.6, 63.7) - 0.06 + h * 1.34); k.solid('bales', -38.4, 61, -36.8, 66.3, 2.6);
    [[-132, 158, 0.3], [-125, 184, 1.4], [-101, 190, 2.2], [-72, 184, 0.7], [-30, 188, 1.9], [-22, 164, 0.2], [-64, 157, 1.1], [-138, 172, 2.6]].forEach(([u, v, a], i) => { roundBale(k, u, v, a); k.solid('pbale' + i, u - 0.7, v - 0.7, u + 0.7, v + 0.7, 1.5); }); yield;
    // שוקת ומתלה חציר
    { const u = -70, v = 153, yy = HL(u, v); for (const e of [-1, 1]) { k.box(u, v + e * 0.38, yy - 0.1, 3.2, 0.09, 0.68, '#9aa4a8'); k.box(u + e * 1.56, v, yy - 0.1, 0.09, 0.8, 0.68, '#9aa4a8'); } k.box(u, v, yy - 0.05, 3.1, 0.72, 0.5, '#4f8fa8'); k.box(u + 1.9, v, yy - 0.1, 0.12, 0.12, 1.2, '#5d666c'); k.beam([u + 1.9, yy + 1.05, v], [u + 1.35, yy + 0.95, v], 0.08, '#5d666c'); k.solid('trough', u - 1.65, v - 0.45, u + 1.65, v + 0.45, 0.8); }
    { const u = -46, v = 154, yy = HL(u, v); for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) k.beam([u - 1.4 + i * 0.4, yy + 0.45, v], [u - 1.4 + i * 0.4, yy + 1.45, v + s * 0.55], 0.05, '#8d6138'); k.box(u, v + s * 0.55, yy + 1.42, 3.1, 0.08, 0.1, '#8d6138'); for (const e of [-1.5, 1.5]) k.beam([u + e, yy - 0.1, v - s * 0.5], [u + e, yy + 1.5, v + s * 0.55], 0.1, '#6b4e33'); } k.loft([[u, yy + 0.6, v, 1.35, 0.14], [u, yy + 1.2, v, 1.45, 0.42], [u, yy + 1.55, v, 1.1, 0.34], [u, yy + 1.7, v, 0.1, 0.05]], 10, '#dcb75f', { up: true }); k.solid('rack', u - 1.6, v - 0.6, u + 1.6, v + 0.6, 1.6); } yield;
    // ארגזים ומשטחים ליד בית האריזה, חביות, גלגלת צינור
    for (let i = 0; i < 6; i++) crop(k, PRODUCE[[4, 1, 6, 8, 9, 5][i]][0], 14.6 + (i % 2) * 0.75, 62.4 + Math.floor(i / 2) * 0.6, HL(15, 63) + (i > 3 ? 0 : 0), 0.7, 0.54, 0.3, 300 + i); k.solid('crates', 14.2, 62, 15.8, 64, 0.6);
    for (const [u, v, c] of [[-35.2, 45, '#2f6fb0'], [-35.2, 45.8, '#c8312b'], [36.4, 53, '#2f6fb0']]) { const yy = HL(u, v); k.cyl(u, v, yy - 0.05, 0.3, 0.3, 0.92, 11, c, P0, { topCol: col(c, 0.7) }); for (const h of [0.25, 0.56]) k.cyl(u, v, yy + h, 0.315, 0.315, 0.04, 11, col(c, 0.78)); } yield;
    // לול אדום קטן עם רמפה ותרנגולות, ושני שולחנות עץ ליד החנות
    { const u = 37.5, v = 47, yy = HL(u, v), r = '#93322a'; k.box(u, v, yy + 0.5, 2.4, 1.6, 1.3, r, RIB, { bays: 0.22 }); for (const a of [-1.05, 1.05]) for (const b of [-0.65, 0.65]) k.box(u + a, v + b, yy - 0.1, 0.12, 0.12, 0.65, C.white); for (const s of [-1, 1]) { k.face([[u - 1.45, yy + 1.72, v + s * 1.05], [u + 1.45, yy + 1.72, v + s * 1.05], [u + 1.45, yy + 2.45, v], [u - 1.45, yy + 2.45, v]], [0, 1, 0], C.roof, SHINGLE(6), [[0, 0], [2.9, 0], [2.9, 1.3], [0, 1.3]]); k.face([[u + s * 1.2, yy + 1.8, v - 0.8], [u + s * 1.2, yy + 1.8, v + 0.8], [u + s * 1.2, yy + 2.4, v], [u + s * 1.2, yy + 2.4, v]], [s, 0, 0], r); } k.box(u - 1.22, v - 0.3, yy + 0.62, 0.06, 0.6, 0.8, '#241a14'); k.box(u - 1.24, v + 0.45, yy + 1.0, 0.06, 0.5, 0.45, C.white); k.beam([u - 1.25, yy + 0.58, v - 0.3], [u - 2.4, yy + 0.03, v - 0.3], 0.3, '#98795a'); k.solid('coop', u - 1.25, v - 0.85, u + 1.25, v + 0.85, 2); }
    [[34.2, 45.6, 0.4, 0], [33.4, 47.2, 2.2, 1], [35.0, 48.8, 4.0, 2], [32.0, 46.2, 5.2, 0], [33.0, 49.4, 1.2, 1], [30.8, 47.6, 3.1, 2], [-13.6, 44.6, 1.0, 0], [-12.6, 45.6, 3.4, 1]].forEach(([u, v, a, c]) => hen(k, u, v, a, c));
    for (const [u, v] of [[35.5, 26.5], [39.5, 30.5]]) { const yy = HL(u, v); k.box(u, v, yy + 0.72, 1.9, 0.8, 0.06, '#a99072'); for (const e of [-0.72, 0.72]) k.box(u, v + e, yy + 0.42, 1.9, 0.28, 0.05, '#a99072'); for (const e of [-0.65, 0.65]) { k.box(u + e, v, yy + 0.36, 0.09, 1.7, 0.08, '#6b4e33'); for (const s of [-1, 1]) k.beam([u + e, yy - 0.05, v + s * 0.62], [u + e, yy + 0.72, v + s * 0.25], 0.09, '#6b4e33'); } k.solid('picnic' + u, u - 0.95, v - 0.85, u + 0.95, v + 0.85, 0.75); }
    // שלטי החלקות: עמוד, לוח ומסגרת
    for (const p of PLOTS) { const [u, v] = post(p), yy = HL(u, v); k.box(u, v, yy - 0.2, 0.09, 0.09, 1.28, '#6b4e33'); k.box(u, v, yy + 0.98, 1.36, 0.06, 0.54, '#5b3d22'); }
  }
  yield;
  const color = Object.fromEntries(PRODUCE.map((q) => [q[0], q[2]]));
  for (const p of PLOTS) { const [u, v] = post(p), yy = HL(u, v), c = S.cell(300, 112, S.art.plot(p.name, color[p.def] || C.green), 300); for (const s of ['n', 's']) S.put(c, u, v + (s === 'n' ? -0.035 : 0.035), yy + 1.0, 1.3, 0.5, s, [0.06, 0.35]); }
  const s = B.silo, so = (id, u, v, r, h) => k.solid(id, u - r, v - r, u + r, v + r, h); so('silo', s.u, s.v, s.r * 0.88, s.h); so('silo2', s.u + 0.4, s.v + 5.6, 1.7, 7.6); so('tank', B.tank.u, B.tank.v, 1.4, 3); so('windmill', B.windmill.u, B.windmill.v, 1.2, 9);
  for (const a of [-1, 1]) for (const b of [-1, 1]) so(`water${a}${b}`, B.water.u + a * 1.7, B.water.v + b * 1.7, 0.3, 7);
  void farmL; void H;
}
// העמוד עומד חצי מטר מנקודת ה-st, לצד החלקה — שהשחקן יוכל לעמוד על הנקודה עצמה
const post = (p) => [p.st[0], p.st[1] + Math.sign(p.v - p.st[1]) * 0.55];

// הרוטור של טחנת הרוח: 14 כנפיים סביב הציר (פונה צפונה), וזנב. סביב הראשית
export function rotorGeo() {
  const g = new Geo(1024), n = 14, c0 = col('#dfe5e6'), c1 = col('#c8312b');
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283, d = 0.13, q = (r, e, z) => [Math.cos(a + e) * r, Math.sin(a + e) * r, z], P = [q(0.55, -d * 0.9, -0.05), q(1.95, -d, -0.09), q(1.95, d, 0.09), q(0.55, d * 0.9, 0.05)], c = i % 7 === 0 ? c1 : c0;
    g.quadAuto(P[0], P[1], P[2], P[3], c, P0); g.quadAuto(P[3], P[2], P[1], P[0], c, P0);
    const b = ((i + 1) / n) * 6.283; for (const r of [0.6, 1.62]) g.beam(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * r, Math.sin(b) * r, 0, 0.05, col('#9aa4a8'), P0);
    if (i % 2 === 0) g.beam(0, 0, 0, Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0, 0.06, col('#9aa4a8'), P0);
  }
  g.box(0, -0.16, 0, 0.32, 0.36, 0.32, 0, col('#6b7479'), P0);
  return g;
}
export function rotorTail(k) {
  const m = BUILD.windmill, y = k.HL(m.u, m.v) + m.h + 0.2; k.on('walls', () => { k.beam([m.u, y, m.v + 0.3], [m.u, y, m.v + 2.4], 0.08, '#9aa4a8'); for (const s of [-1, 1]) k.face([[m.u + 0.01 * s, y - 0.45, m.v + 1.9], [m.u + 0.01 * s, y - 0.6, m.v + 3.1], [m.u + 0.01 * s, y + 0.6, m.v + 3.1], [m.u + 0.01 * s, y + 0.45, m.v + 1.9]], [s, 0, 0], '#c8312b'); });
  return [m.u, y, m.v - 0.75];
}
// כתמי האור של הפנסים על הקרקע (בלילה): [u, v, רדיוס] — רשת אחת, חומר בסיסי מוסיף אור
export function poolGeo(k) {
  const L = [[-12, 28, 7], [11, 44, 7], [-12, 78, 7], [9, 78, 7], [-14.6, 54, 7.5], [22, 31.6, 7.5], [14.6, 58, 6], [0, 13.6, 7], [22, 17.4, 6.5], [-128, 10.6, 5.5]], P = [], T = [], n = 6;
  for (const [u, v, r] of L) { const p = (i, j) => { const a = u + ((i / n) * 2 - 1) * r, b = v + ((j / n) * 2 - 1) * r; return [a, k.HL(a, b) + 0.13, b, i / n, j / n]; }; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), d = p(i, j + 1); for (const q of [a, d, c, a, c, b]) { P.push(q[0], q[1], q[2]); T.push(q[3], q[4]); } } }
  return { P, T };
}
