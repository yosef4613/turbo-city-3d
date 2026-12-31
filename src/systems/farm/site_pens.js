// החווה — המכלאות של החיות (r8-herd): לול פתוח, מכלאת כבשים ועיזים, אורווה עם שמונה תאים, רפת באחו ובריכת ברווזים.
// הפריסה — PENS ב-shared/farm.js. מה שלא זז נבנה לתוך הרשתות הקיימות (walls, detail, ground) — בלי קריאת ציור נוספת.
// מה שזז (שערים, חציר, מים בשוקת, ביצים בקן) — buildStock, קטע בתוך רשת המבנים (site.js · segs); מתעדכן רק כשמשהו השתנה.
import { PENS, farmW, FARM as F } from '../../shared/farm.js';
import { Geo, K, P0, RIB, SHINGLE, LAMP, C, col, mixCol, hash1 } from './site_kit.js';
import { fenceRun } from './site_yard.js';

const DIRT = [K.DIRT, 0, 3, 0], WATER = [K.CARGLASS, 0, 3, 0], RED = C.red, WHITE = C.white;
export const NESTS = 8, STALLS = 8;
const N = PENS.hens.nests, nestAt = (i) => [N[0] + i * 0.62, N[1]];

// גובה פני המים בבריכה: מעל הקרקע הגבוהה ביותר שבתוכה (השטח משופע מעט), עם סוללה מסביב
export function pondLevel(HL) { const p = PENS.ducks; let y = -1e9; for (let i = 0; i < 24; i++) { const a = i * 0.2618; y = Math.max(y, HL(p.u + Math.cos(a) * p.ru, p.v + Math.sin(a) * p.rv)); } return y + 0.05; }

// ---------- קרקע: רצפות כבושות, שביל בין המכלאות, סוללת הבריכה והמים ----------
export function* buildPenGround(k) {
  k.use('ground'); const g = k.g, HL = k.HL, sand = col('#b7a27d'), mud = col('#8d7759'), grass = col('#8b9159'), lawn = col('#77914a'), lawn2 = col('#8d9c55'), hay = col('#cfae62'), path = col('#a08a66');
  const V = (u, y, v, c, par = DIRT, n = [0, 1, 0]) => g.v(u, y, v, n[0], n[1], n[2], c[0], c[1], c[2], u, v, ...par);
  const H = PENS.hens, S = PENS.sheep, O = PENS.horses, W = PENS.cows, D = PENS.ducks;
  const noise = (u, v, q) => { const x = u * q, y = v * q, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, h = (m, n) => hash1(m * 157 + n * 311 + 9), s = (t) => t * t * (3 - 2 * t); return (h(i, j) * (1 - s(a)) + h(i + 1, j) * s(a)) * (1 - s(b)) + (h(i, j + 1) * (1 - s(a)) + h(i + 1, j + 1) * s(a)) * s(b); };
  // מרחב מלבן עד הנקודה (שלילי — בפנים); כל כתם נבלע בדשא בשוליים לא ישרים
  const box = ([a, b, c, d], u, v) => { const x = Math.max(a - u, u - c), y = Math.max(b - v, v - d); return x > 0 && y > 0 ? Math.hypot(x, y) : Math.max(x, y); };
  const spots = [
    [[H.u0 + 1, H.v0 + 1, H.u1 - 1, H.v1 - 1], mud, 1.6], [[O.u0 + 2.4, O.v0 + 2, O.u1 - 2.4, O.shed[3]], sand, 3.4], [[O.gate[1] - 1.2, O.v0 - 1, O.gate[1] + 1.2, O.shed[1]], path, 1.9], [[O.trough[0] - 1.8, O.v0 + 1, O.trough[0] + 2.4, O.v0 + 4.6], mud, 2.2], [[O.rack[0] - 2, O.v0 + 1.2, O.rack[0] + 2, O.v0 + 4], hay, 2.4], [[O.shed[0], O.shed[1] - 1.6, O.shed[2], O.shed[1]], path, 2], [[S.rack[0] - 3.5, S.v0 + 1, S.trough[0] + 3, S.v0 + 5.5], sand, 2.4], [[S.shed[0] - 2.5, S.shed[1], S.shed[2], S.shed[3]], sand, 2.4],
    [[W.rack[0] - 3.4, 152, W.rack[0] + 3.4, 157], mud, 3], [[W.trough[0] - 3, 152, W.trough[0] + 3, 156], mud, 3], [[W.shed[0], W.shed[1] - 3.5, W.shed[2], W.shed[3]], mud, 3],
  ], floors = [O.shed, S.shed, W.shed];
  const at = (u, v) => { const n = noise(u, v, 0.21), m = noise(u + 50, v, 0.7); let c = mixCol(lawn, lawn2, Math.min(1, n * 0.8 + m * 0.35)); for (const [b, q, w] of spots) { const d = box(b, u, v) + (m - 0.5) * w; if (d < w) c = mixCol(c, q, Math.min(1, 1 - d / w)); } for (const b of floors) if (box(b, u, v) < 0.4) c = mixCol(hay, mud, 0.25 * m); const t = 0.9 + 0.2 * m; return [c[0] * t, c[1] * t, c[2] * t]; };
  // אחו ירוק: רשת אחת לכל אזור, הקווים עוברים בדיוק על שפת הסככות
  const field = function* (u0, v0, u1, v1, step, cut, lift = 0.012) {
    const lines = (a, b, C) => { const L = C.filter((x) => x > a && x < b); for (let i = 0, n = Math.round((b - a) / step); i <= n; i++) { const x = a + ((b - a) * i) / n; if (i === 0 || i === n || L.every((q) => Math.abs(q - x) > step * 0.35)) L.push(x); } return L.sort((p, q) => p - q); };
    const U = lines(u0, u1, cut.flatMap((b) => [b[0], b[2]])), Q = lines(v0, v1, cut.flatMap((b) => [b[1], b[3]])), P = U.map((u, i) => Q.map((v, j) => { const e = i === 0 || j === 0 || i === U.length - 1 || j === Q.length - 1, uu = e && (i === 0 || i === U.length - 1) ? u + (i ? 1 : -1) * 0.9 * noise(v, i, 0.5) : u, vv = e && (j === 0 || j === Q.length - 1) ? v + (j ? 1 : -1) * 0.9 * noise(u, j, 0.5) : v; return [uu, HL(uu, vv) + lift, vv, at(uu, vv)]; }));
    for (let i = 0; i + 1 < U.length; i++) { for (let j = 0; j + 1 < Q.length; j++) { const mu = (U[i] + U[i + 1]) / 2, mv = (Q[j] + Q[j + 1]) / 2; if ((Math.hypot((mu - D.u) / D.ru, (mv - D.v) / D.rv) - 1) * 7.4 < 2.3) continue; const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1]; V(...a); V(...d); V(...c); V(...a); V(...c); V(...b); } if (i % 6 === 5) yield; }
  };
  yield* field(4.4, 148.6, 58, 204.6, 2.5, [O.shed, S.shed]); yield;
  yield* field(W.u0, 148.6, -4.4, W.v1, 5.2, [W.shed]); yield;
  // הבריכה: סוללת עפר, בוץ בשפה, ומים (גוון עמוק באמצע)
  const p = D, L = pondLevel(HL), n = 40, wob = (i) => 1 + 0.07 * Math.sin((i % n) * 0.47) + 0.05 * Math.sin((i % n) * 1.257 + 1), P = (i, r, y) => { const a = (i / n) * 6.28319, q = wob(i), u = p.u + Math.cos(a) * (p.ru * q + r), v = p.v + Math.sin(a) * (p.rv * q + r); return [u, y == null ? HL(u, v) + 0.02 : L + y, v]; };
  const ring = [[-0.5, -0.12, mud], [0.05, 0.05, mud], [0.6, 0.14, mixCol(mud, grass, 0.5)], [1.3, 0.1, lawn2], [4.6, null, lawn]];
  for (let i = 0; i < n; i++) for (let j = 0; j + 1 < ring.length; j++) { const [r0, y0, c0] = ring[j], [r1, y1, c1] = ring[j + 1], t = 0.88 + 0.2 * hash1(i * 3 + j), sh = (c) => [c[0] * t, c[1] * t, c[2] * t], a = P(i, r0, y0), b = P(i + 1, r0, y0), c = P(i + 1, r1, y1), d = P(i, r1, y1); V(...a, sh(c0)); V(...b, sh(c0)); V(...c, sh(c1)); V(...a, sh(c0)); V(...c, sh(c1)); V(...d, sh(c1)); }
  yield;
}

// גבעול: שני משולשים (משני הצדדים) במקום קורה של שישה צדדים. a — הבסיס, b — הקצה, w — חצי רוחב
const blade = (k, a, b, w, c) => {
  const q = col(c), g = k.g, dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, sx = (-dz / l) * w, sz = (dx / l) * w, d = [q[0] * 0.75, q[1] * 0.75, q[2] * 0.75], V = (p, e) => g.v(p[0], p[1], p[2], 0, 1, 0, e[0], e[1], e[2], 0, 0, ...P0);
  const p0 = [a[0] - sx, a[1], a[2] - sz], p1 = [a[0] + sx, a[1], a[2] + sz]; V(p0, d); V(p1, d); V(b, q); V(p1, d); V(p0, d); V(b, q);
};

// ---------- חלקים משותפים ----------
/** סככה פתוחה: שלושה קירות לוחות, עמודים בחזית וגג משופע. face — הצד הפתוח ('n' או 'w'); bays — כמה מרווחים בחזית */
function shed(k, id, [u0, v0, u1, v1], face, bays, hf, hb, wall, roof) {
  const n = face === 'n', L = n ? u1 - u0 : v1 - v0, D = n ? v1 - v0 : u1 - u0, P = (s, t) => (n ? [u0 + s, v0 + t] : [u0 + t, v0 + s]), y = Math.max(k.HL(u0, v0), k.HL(u1, v0), k.HL(u0, v1), k.HL(u1, v1)), y0 = Math.min(k.HL(u0, v0), k.HL(u1, v1), k.HL(u1, v0), k.HL(u0, v1)) - 0.2;
  const slab = (s0, t0, s1, t1, y1, h, c, par, o) => { const [a, b] = P((s0 + s1) / 2, (t0 + t1) / 2), w = Math.abs(s1 - s0), d = Math.abs(t1 - t0); k.box(a, b, y1, n ? w : d, n ? d : w, h, c, par, o); };
  k.on('walls', () => {
    slab(0, D - 0.14, L, D, y0, y + hb - y0, wall, RIB, { bays: 0.26 });
    for (const s of [0, L - 0.14]) { slab(s, 0, s + 0.14, D, y0, y + hb - y0, wall, RIB, { bays: 0.26 }); for (const e of s ? [L] : [0]) { const q = (t, h) => { const [a, b] = P(e, t); return [a, h, b]; }; for (const m of [-1, 1]) k.face([q(0, y + hb), q(D, y + hb), q(D, y + hb), q(0, y + hf - 0.1)], n ? [m, 0, 0] : [0, 0, m], wall); } }
    for (let i = 0; i <= bays; i++) { const [a, b] = P(Math.min(L - 0.1, Math.max(0.1, (L * i) / bays)), 0.1); k.box(a, b, y0, 0.18, 0.18, y + hf - y0, WHITE); }
    slab(-0.05, -0.02, L + 0.05, 0.2, y + hf - 0.3, 0.3, WHITE);
    // הגג: מעל ומתחת, עם בליטה
    const o = 0.55, R = (s, t, d) => { const [a, b] = P(s, t); return [a, y + hf + ((hb - hf) * t) / D + 0.06 + d, b]; }, up = [R(-o, -o, 0.12), R(L + o, -o, 0.12), R(L + o, D + o, 0.12), R(-o, D + o, 0.12)], dn = [R(-o, -o, 0), R(L + o, -o, 0), R(L + o, D + o, 0), R(-o, D + o, 0)];
    k.face(up, [0, 1, 0], roof, SHINGLE(5), [[0, 0], [L + 1, 0], [L + 1, D + 1], [0, D + 1]]); k.face(dn, [0, -1, 0], C.wood);
    for (const [i, j, d] of [[0, 1, [0, -1]], [1, 2, [1, 0]], [2, 3, [0, 1]], [3, 0, [-1, 0]]]) k.face([dn[i], dn[j], up[j], up[i]], n ? [d[0], 0, d[1]] : [d[1], 0, d[0]], WHITE);
  });
  const solid = (nm, s0, t0, s1, t1, h) => { const a = P(s0, t0), b = P(s1, t1); k.solid(id + nm, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), h); };
  solid('-b', 0, D - 0.14, L, D, hb); solid('-l', 0, 0, 0.14, D, hb); solid('-r', L - 0.14, 0, L, D, hb); for (let i = 1; i < bays; i++) solid('-p' + i, (L * i) / bays - 0.09, 0.01, (L * i) / bays + 0.09, 0.19, 2.6);
  return y;
}
// שוקת פח עם ברז; פני המים — ב-buildStock
function trough(k, id, u, v, w = 3.2) {
  const y = k.HL(u, v);
  for (const e of [-1, 1]) { k.box(u, v + e * 0.38, y - 0.1, w, 0.09, 0.68, '#9aa4a8'); k.box(u + e * (w / 2 - 0.04), v, y - 0.1, 0.09, 0.8, 0.68, '#9aa4a8'); }
  k.box(u, v, y - 0.05, w - 0.1, 0.72, 0.16, '#5b6468'); k.box(u + w / 2 + 0.3, v, y - 0.1, 0.12, 0.12, 1.2, '#5d666c'); k.beam([u + w / 2 + 0.3, y + 1.05, v], [u + w / 2 - 0.25, y + 0.95, v], 0.08, '#5d666c');
  k.solid(id, u - w / 2 - 0.05, v - 0.45, u + w / 2 + 0.05, v + 0.45, 0.8);
}
// אבוס: מתלה עץ בצורת V; החציר — ב-buildStock
function rack(k, id, u, v) {
  const y = k.HL(u, v);
  for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) k.beam([u - 1.4 + i * 0.4, y + 0.45, v], [u - 1.4 + i * 0.4, y + 1.3, v + s * 0.5], 0.05, '#8d6138'); k.box(u, v + s * 0.5, y + 1.27, 3.1, 0.08, 0.1, '#8d6138'); for (const e of [-1.5, 1.5]) k.beam([u + e, y - 0.1, v - s * 0.45], [u + e, y + 1.35, v + s * 0.5], 0.1, '#6b4e33'); }
  k.solid(id, u - 1.6, v - 0.55, u + 1.6, v + 0.55, 1.4);
}
// לול אדום על רגליים, הפתח והרמפה למערב (היה ליד בית האריזה, r5-farm)
function coop(k, u, v) {
  const y = k.HL(u, v); k.box(u, v, y + 0.5, 3.2, 2.4, 1.5, RED, RIB, { bays: 0.24 });
  for (const a of [-1.45, 1.45]) for (const b of [-1.05, 1.05]) { k.box(u + a, v + b, y - 0.15, 0.14, 0.14, 0.7, WHITE); k.box(u + a * 1.1, v + b * 1.14, y + 0.5, 0.1, 0.1, 1.5, WHITE); }
  for (const s of [-1, 1]) { k.face([[u - 1.9, y + 1.92, v + s * 1.5], [u + 1.9, y + 1.92, v + s * 1.5], [u + 1.9, y + 2.85, v], [u - 1.9, y + 2.85, v]], [0, 1, 0], C.roof, SHINGLE(6), [[0, 0], [3.8, 0], [3.8, 1.7], [0, 1.7]]); k.face([[u - 1.9, y + 1.9, v + s * 1.5], [u + 1.9, y + 1.9, v + s * 1.5], [u + 1.9, y + 2.83, v], [u - 1.9, y + 2.83, v]], [0, -1, 0], C.wood); k.face([[u + s * 1.6, y + 2, v - 1.2], [u + s * 1.6, y + 2, v + 1.2], [u + s * 1.6, y + 2.75, v], [u + s * 1.6, y + 2.75, v]], [s, 0, 0], RED); }
  k.box(u - 1.62, v, y + 0.55, 0.06, 0.8, 0.85, '#1c1410'); for (const e of [-0.45, 0.45]) k.box(u - 1.64, v + e, y + 0.52, 0.07, 0.1, 0.95, WHITE); k.box(u - 1.64, v, y + 1.4, 0.07, 1, 0.1, WHITE);
  k.beam([u - 1.6, y + 0.5, v], [u - 3, y + 0.02, v], 0.07, '#98795a'); for (const e of [-0.28, 0.28]) k.beam([u - 1.6, y + 0.5, v + e], [u - 3, y + 0.02, v + e], 0.12, '#98795a'); for (const e of [-0.12, 0.12]) k.beam([u - 1.6, y + 0.5, v + e], [u - 3, y + 0.02, v + e], 0.1, '#98795a'); for (let i = 1; i < 6; i++) k.box(u - 1.6 - i * 0.24, v, y + 0.5 - i * 0.082 + 0.03, 0.05, 0.68, 0.05, '#6b4e33');
  k.box(u - 0.2, v - 1.23, y + 1.0, 0.8, 0.05, 0.55, '#2a2018'); k.box(u - 0.2, v - 1.25, y + 1.24, 0.86, 0.05, 0.07, WHITE);
  k.solid('coop', u - 1.65, v - 1.25, u + 1.65, v + 1.25, 2);
}
const post = (k, u, v, s) => { const y = k.HL(u, v); for (const e of [-1, 1]) if (s === 'n') k.box(u + e * 1.02, v, y - 0.2, 0.11, 0.11, 2.4, '#6b4e33'); else k.box(u, v + e * 1.02, y - 0.2, 0.11, 0.11, 2.4, '#6b4e33'); };

// ---------- החצר של הסוסים: מתלה אוכפים, חבילות חציר, דליים, מריצה, קורת קשירה, קש פזור ועשב לאורך הגדר ----------
function* yardLife(k) {
  const O = PENS.horses, HL = k.HL, w = '#8d6138', wd = '#6b4e33', HAY = ['#d9bd68', '#c9a94f', '#e2c878'];
  // מתלה אוכפים (מזרח): שני אוכפים על קורה, עם שמיכות
  { const u = 28.9, v = 185.6, y = HL(u, v); for (const e of [-1.1, 1.1]) for (const s of [-1, 1]) k.beam([u + s * 0.32, y - 0.05, v + e], [u, y + 1.02, v + e], 0.08, wd); k.box(u, v, y + 0.98, 0.14, 2.7, 0.12, w); k.box(u, v, y + 0.34, 0.07, 2.2, 0.07, wd);
    for (const [e, c, b] of [[-0.62, '#5a3520', '#7d1d17'], [0.62, '#6b4226', '#2f5d34']]) { for (const s of [-1, 1]) { k.beam([u + s * 0.05, y + 1.13, v + e], [u + s * 0.3, y + 0.72, v + e], 0.04, b); k.face([[u + s * 0.04, y + 1.125, v + e - 0.34], [u + s * 0.04, y + 1.125, v + e + 0.34], [u + s * 0.34, y + 0.66, v + e + 0.34], [u + s * 0.34, y + 0.66, v + e - 0.34]], [s, 0.6, 0], b); k.face([[u + s * 0.05, y + 1.17, v + e - 0.22], [u + s * 0.05, y + 1.17, v + e + 0.2], [u + s * 0.33, y + 0.8, v + e + 0.16], [u + s * 0.33, y + 0.8, v + e - 0.16]], [s, 0.6, 0], c); k.beam([u + s * 0.33, y + 0.82, v + e], [u + s * 0.34, y + 0.5, v + e], 0.025, '#3a2114'); k.box(u + s * 0.34, v + e, y + 0.42, 0.03, 0.12, 0.1, '#b9c2c8'); }
      k.ball(u, v + e, y + 1.16, 0.25, c, 8, 0.42); k.ball(u, v + e - 0.26, y + 1.22, 0.1, c, 6, 1.2); k.ball(u, v + e + 0.24, y + 1.2, 0.14, c, 6, 0.8); }
    k.solid('saddles', u - 0.4, v - 1.4, u + 0.4, v + 1.4, 1.2); }
  yield;
  // חבילות חציר (מזרח, ליד האורווה) וקילשון
  for (const [u, v, h, a] of [[28.7, 190.2, 0, 0], [28.7, 191.5, 0, 0], [28.7, 190.85, 0.46, 0.12]]) { const y = HL(28.7, 190.8) + h; k.box(u, v, y, 0.85, 1.18, 0.46, HAY[h ? 2 : 0], P0, { bays: 0.12 }, a); for (const e of [-0.3, 0.3]) k.box(u, v + e, y + 0.005, 0.87, 0.03, 0.47, '#8d6f36', P0, undefined, a); } k.solid('ybales', 28.2, 189.5, 29.2, 192.2, 1);
  { const u = 28.15, v = 192.9, y = HL(u, v); k.beam([u, y, v], [u + 0.75, y + 1.65, v + 0.1], 0.04, '#a9794a'); for (const e of [-0.09, 0, 0.09]) k.beam([u + 0.02, y + 0.05, v + e], [u - 0.14, y - 0.02, v + e], 0.022, '#4a4f55'); }
  // דליים: ליד השוקת, ליד המתלה, ומתחת לקורת הקשירה
  const bucket = (u, v, c, fill) => { const y = HL(u, v); k.cyl(u, v, y - 0.03, 0.15, 0.19, 0.34, 11, c, P0, { topCol: col(fill) }); k.beam([u - 0.19, y + 0.3, v], [u - 0.1, y + 0.46, v], 0.014, '#4a4f55'); k.beam([u - 0.1, y + 0.46, v], [u + 0.1, y + 0.46, v], 0.014, '#4a4f55'); k.beam([u + 0.1, y + 0.46, v], [u + 0.19, y + 0.3, v], 0.014, '#4a4f55'); };
  bucket(12.9, 172.4, '#3a6ea5', '#6fa6bd'); bucket(13.4, 172.2, '#b9c2c8', '#d9b95c'); bucket(28.6, 187.6, '#a4402f', '#d9b95c'); bucket(7.0, 180.4, '#b9c2c8', '#6fa6bd');
  // קורת קשירה (מערב) עם חבל, וארגז מברשות
  { const u = 7.0, v = 184, y = HL(u, v); for (const e of [-1.5, 1.5]) k.box(u, v + e, y - 0.3, 0.13, 0.13, 1.42, wd); k.beam([u, y + 1.02, v - 1.75], [u, y + 1.02, v + 1.75], 0.11, w); for (const e of [-0.6, 0.5]) { k.box(u, v + e, y + 0.93, 0.15, 0.1, 0.17, '#d8c8a4'); k.beam([u + 0.07, y + 0.94, v + e], [u + 0.1, y + 0.42, v + e + 0.08], 0.03, '#d8c8a4'); } k.solid('hitch', u - 0.12, v - 1.75, u + 0.12, v + 1.75, 1.1);
    const t = HL(u, 187); k.box(u, 187, t - 0.04, 0.42, 0.7, 0.3, '#98795a', P0, { bays: 0.12 }); k.box(u, 187, t + 0.26, 0.05, 0.7, 0.16, wd); k.box(u + 0.1, 186.85, t + 0.24, 0.1, 0.2, 0.07, '#a9794a'); k.box(u - 0.1, 187.12, t + 0.24, 0.1, 0.2, 0.07, '#5b3d22'); }
  yield;
  // מריצה עם חציר (מערב, ליד האורווה)
  { const u = 7.15, v = 190.6, y = HL(u, v); k.loft([[u, y + 0.34, v, 0.26, 0.4], [u, y + 0.68, v, 0.38, 0.62]], 4, '#2f6b38', { up: true }); k.ball(u, v, y + 0.68, 0.46, HAY[0], 9, 0.55); k.cyl(u - 0.04, v - 0.72, y + 0.05, 0.2, 0.2, 0.08, 10, '#2b2b2b'); for (const s of [-1, 1]) { k.beam([u + s * 0.12, y + 0.24, v - 0.8], [u + s * 0.32, y + 0.62, v + 1.15], 0.05, w); k.beam([u + s * 0.26, y + 0.5, v + 0.45], [u + s * 0.28, y - 0.02, v + 0.5], 0.05, '#4a4f55'); } k.solid('barrow', u - 0.45, v - 0.9, u + 0.45, v + 0.8, 0.8); }
  // קש פזור: ליד האבוס, לפני התאים ובשביל
  for (let i = 0; i < 64; i++) { const g = i % 3, h1 = hash1(i * 7 + 1), h2 = hash1(i * 11 + 5), u = g === 0 ? O.rack[0] - 2.6 + h1 * 5.2 : g === 1 ? O.shed[0] + 0.5 + h1 * 19 : 16.5 + h1 * 3, v = g === 0 ? O.v0 + 1.4 + h2 * 3.2 : g === 1 ? O.shed[1] - 1.7 + h2 * 2.6 : O.v0 + 1 + h2 * 22, y = HL(u, v) + 0.035, a = hash1(i * 13) * 3.14, l = 0.12 + 0.16 * hash1(i * 17); blade(k, [u - Math.cos(a) * l, y, v - Math.sin(a) * l], [u + Math.cos(a) * l * 1.5, y + 0.03 * h2, v + Math.sin(a) * l * 1.5], 0.025, HAY[i % 3]); }
  yield;
  // עשב לאורך הגדרות
  for (let i = 0; i < 54; i++) { const t = hash1(i * 5 + 2), s = i % 3, u = s === 0 ? O.u0 + 0.25 + 0.5 * hash1(i) : s === 1 ? O.u1 - 0.25 - 0.5 * hash1(i) : t < 0.42 ? O.u0 + 0.6 + t * 22 : 20.4 + (t - 0.42) * 15.5, v = s < 2 ? O.v0 + 0.4 + t * 23.5 : O.v0 + 0.25 + 0.35 * hash1(i * 3), y = HL(u, v), c = i % 4 ? '#6d8a3c' : '#8aa04c'; for (let j = 0; j < 4; j++) { const a = j * 1.57 + hash1(i + j) * 1.2, h = 0.2 + 0.22 * hash1(i * 3 + j); blade(k, [u + Math.cos(a) * 0.05, y - 0.02, v + Math.sin(a) * 0.05], [u + Math.cos(a) * 0.19, y + h * 1.15, v + Math.sin(a) * 0.19], 0.045, c); } }
  yield;
}

// ---------- הכול ----------
export function* buildPens(k, S) {
  const HL = k.HL;
  // גדרות: הצד של השער נחלק לשניים
  const pen = (id, Q, o = {}) => { const [side, m, w] = Q.gate, h = w / 2, run = (n, a, b) => fenceRun(k, `${id}-${n}`, a, b, 'wood');
    if (side === 'n') { run('n1', [Q.u0, Q.v0], [m - h, Q.v0]); run('n2', [m + h, Q.v0], [Q.u1, Q.v0]); run('w', [Q.u0, Q.v1], [Q.u0, Q.v0]); } else { run('n', [Q.u0, Q.v0], [Q.u1, Q.v0]); run('w1', [Q.u0, Q.v0], [Q.u0, m - h]); run('w2', [Q.u0, m + h], [Q.u0, Q.v1]); }
    run('e', [Q.u1, Q.v0], [Q.u1, Q.v1]); if (!o.back) run('s', [Q.u1, Q.v1], [Q.u0, Q.v1]); };
  k.use('detail'); pen('hens', PENS.hens); yield; pen('sheep', PENS.sheep); yield; pen('horses', PENS.horses); yield;
  // הלול: רשת דקה (קרשים צפופים למטה), אבוס גרגירים, מתקן מים ומדף קנים
  k.use('small'); { const Q = PENS.hens, y = (u, v) => HL(u, v), rail = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 0.75); for (let i = 0; i <= n; i++) { const u = a[0] + ((b[0] - a[0]) * i) / n, v = a[1] + ((b[1] - a[1]) * i) / n; k.box(u, v, y(u, v) - 0.05, 0.05, 0.05, 1.15, '#b59a74'); } }, [, m, w] = Q.gate;
    rail([Q.u0, Q.v0], [m - w / 2, Q.v0]); rail([m + w / 2, Q.v0], [Q.u1, Q.v0]); rail([Q.u1, Q.v0], [Q.u1, Q.v1]); rail([Q.u0, Q.v1], [Q.u1, Q.v1]); rail([Q.u0, Q.v0], [Q.u0, Q.v1]); yield;
    k.use('detail'); coop(k, ...Q.coop); yield; k.use('small');
    const [fu, fv] = Q.feeder, fy = y(fu, fv); k.cyl(fu, fv, fy, 0.42, 0.46, 0.12, 14, '#b5321f', P0, { topCol: col('#e2bd5e') }); k.cyl(fu, fv, fy + 0.12, 0.2, 0.2, 0.42, 12, '#d9dde0'); k.cyl(fu, fv, fy + 0.54, 0.26, 0.04, 0.16, 12, '#b5321f');
    const [tu, tv] = Q.trough, ty = y(tu, tv); k.cyl(tu, tv, ty, 0.36, 0.38, 0.1, 14, '#9aa4a8', P0, { topCol: col('#6fa6bd') }); k.cyl(tu, tv, ty + 0.1, 0.2, 0.18, 0.4, 12, '#3a86c8'); k.solid('hfeed', fu - 0.3, fv - 0.3, fu + 0.3, fv + 0.3, 0.6);
    const W = NESTS * 0.62, c = Q.nests[0] + W / 2 - 0.31, cv = Q.nests[1], cy = y(c, cv); k.box(c, cv, cy + 0.32, W, 0.62, 0.06, '#8d6138', P0, { bottom: true }); k.box(c, cv + 0.3, cy + 0.32, W, 0.05, 0.75, '#98795a'); for (let i = 0; i <= NESTS; i++) k.box(c - W / 2 + i * 0.62, cv, cy + 0.32, 0.05, 0.62, i % NESTS ? 0.4 : 0.75, '#98795a'); k.box(c, cv - 0.3, cy + 0.36, W, 0.04, 0.12, '#98795a');
    for (const e of [-1, 1]) for (const q of [-0.26, 0.26]) k.box(c + e * (W / 2 - 0.05), cv + q, cy - 0.1, 0.08, 0.08, 0.45, '#6b4e33');
    k.face([[c - W / 2 - 0.1, cy + 1.02, cv - 0.5], [c + W / 2 + 0.1, cy + 1.02, cv - 0.5], [c + W / 2 + 0.1, cy + 1.2, cv + 0.36], [c - W / 2 - 0.1, cy + 1.2, cv + 0.36]], [0, 1, 0], '#7d2a1e'); k.face([[c - W / 2 - 0.1, cy + 1.0, cv - 0.5], [c + W / 2 + 0.1, cy + 1.0, cv - 0.5], [c + W / 2 + 0.1, cy + 1.18, cv + 0.36], [c - W / 2 - 0.1, cy + 1.18, cv + 0.36]], [0, -1, 0], C.wood);
    for (let i = 0; i < NESTS; i++) { const [u, v] = nestAt(i); k.ball(u, v, cy + 0.36, 0.27, '#d8b662', 8, 0.3); } k.solid('nests', c - W / 2, cv - 0.32, c + W / 2, cv + 0.32, 1.1); } yield;
  // כבשים ועיזים: סככה פתוחה למערב, אבוס, שוקת, ובול עץ לטיפוס
  k.use('detail'); { const Q = PENS.sheep; shed(k, 'sheepshed', Q.shed, 'w', 4, 2.9, 2.2, '#98795a', '#7d5a3a'); yield; k.use('small'); rack(k, 'srack', ...Q.rack); trough(k, 'strough', ...Q.trough);
    const u = 37.5, v = 171.5, y = HL(u, v); k.cyl(u, v, y - 0.1, 0.75, 0.72, 0.55, 12, '#8d6138', P0, { topCol: col('#d2ab74') }); k.cyl(u + 1.35, v + 0.5, y - 0.1, 0.5, 0.48, 0.35, 11, '#7c5530', P0, { topCol: col('#caa06a') }); k.solid('stump', u - 0.6, v - 0.6, u + 0.6, v + 0.6, 0.5); } yield;
  // האורווה: אדומה כמו המתבן, שמונה תאים, דלתיות לבנות ולוח שם
  k.use('detail'); { const Q = PENS.horses, [u0, v0, u1, v1] = Q.shed, y = shed(k, 'stable', Q.shed, 'n', 4, 3.7, 2.8, RED, C.roof), w = (u1 - u0) / STALLS; yield;
    k.on('small', () => { for (let i = 0; i < STALLS; i++) { const u = u0 + i * w; if (i) { k.box(u, (v0 + 3 + v1) / 2, y - 0.2, 0.1, v1 - v0 - 3, 1.55, '#a8845a', P0, { bays: 0.3 }); k.box(u, v0 + 3, y - 0.2, 0.18, 0.18, 2.6, C.woodD); k.solid('stall' + i, u - 0.06, v0 + 3, u + 0.06, v1, 1.4); } k.box(u + w / 2, v1 - 0.4, y - 0.1, w * 0.62, 0.5, 0.85, '#8d6138', P0, { topCol: col('#d8b662') }); }
      for (const e of [0.25, 0.75]) { const u = u0 + (u1 - u0) * e; k.cyl(u, v0 - 0.3, y + 3.0, 0.3, 0.1, 0.26, 9, C.green); k.box(u, v0 - 0.3, y + 2.95, 0.24, 0.24, 0.07, '#ffe2a6', LAMP, { bottom: true }); k.beam([u, y + 3.24, v0 - 0.3], [u, y + 3.4, v0 + 0.1], 0.05, C.dark); } });
    k.use('small'); rack(k, 'hrack', ...Q.rack); trough(k, 'htrough', ...Q.trough); const c = S.cell(480, 128, S.art.wood('האורווה', '', { bg: '#efe3c6', fg: '#7d1d17', frame: '#7d1d17', n: 2 }), 480); k.use('detail'); k.box((u0 + u1) / 2, v0 - 0.05, y + 2.3, 4.0, 0.06, 1.1, '#5b3d22'); S.put(c, (u0 + u1) / 2, v0 - 0.09, y + 2.34, 3.86, 1.03, 'n', [0.1, 0.8]); } yield;
  // החצר של הסוסים: הכול לאורך הגדרות, מחוץ לשטח שבו הם מסתובבים (herd_sim.js · AREA.horses)
  k.use('small'); yield* yardLife(k); k.use('detail');
  // הרפת באחו, האבוס והשוקת (היו כאן, r5-farm)
  { const Q = PENS.cows; k.use('detail'); shed(k, 'cowshed', Q.shed, 'n', 5, 3.5, 2.6, '#93826a', '#7d2a1e'); yield; k.use('small'); rack(k, 'rack', ...Q.rack); trough(k, 'trough', ...Q.trough); } yield;
  k.use('detail');
  // הבריכה: המים, אבנים, קני סוף ובית ברווזים. הולך הרגל נעצר בסוללה
  { const p = PENS.ducks, L = pondLevel(HL), n = 28, c0 = col('#2f5f63'), c1 = col('#58838a');
    k.on('walls', () => { const g = k.g, P = (i, r) => { const a = (i / n) * 6.28319; return [p.u + Math.cos(a) * p.ru * r, L, p.v + Math.sin(a) * p.rv * r]; }, V = (q, c) => g.v(q[0], q[1], q[2], 0, 1, 0, c[0], c[1], c[2], q[0], q[2], ...WATER); for (let i = 0; i < n; i++) { const a = P(i, 0.6), b = P(i + 1, 0.6), c = P(i + 1, 1.08), d = P(i, 1.08), o = [p.u, L, p.v]; V(o, c0); V(b, c0); V(a, c0); V(a, c0); V(b, c0); V(c, c1); V(a, c0); V(c, c1); V(d, c1); } });
    k.on('small', () => { for (let i = 0; i < 26; i++) { const a = i * 0.2417 + hash1(i) * 0.12, r = 0.35 + hash1(i * 3) * 0.5, u = p.u + Math.cos(a) * (p.ru + r), v = p.v + Math.sin(a) * (p.rv + r); if (i % 5 === 3) continue; k.ball(u, v, L + 0.08, 0.17 + 0.2 * hash1(i * 7), col('#9a958a', 0.8 + 0.35 * hash1(i * 11)), 7, 0.62); }
      for (const [a0, m] of [[0.5, 16], [2.5, 12], [4.3, 14]]) for (let i = 0; i < m; i++) { const a = a0 + (hash1(i * 5 + m) - 0.5) * 0.6, r = 0.86 + 0.14 * hash1(i * 9 + m), u = p.u + Math.cos(a) * p.ru * r, v = p.v + Math.sin(a) * p.rv * r, h = 0.8 + 0.7 * hash1(i * 13), lu = (hash1(i) - 0.5) * 0.3, lv = (hash1(i * 2) - 0.5) * 0.3; blade(k, [u, L - 0.1, v], [u + lu + 0.01, L + h * 1.1, v + lv], 0.05, i % 3 ? '#6d8a3c' : '#88994a'); if (i % 2) k.beam([u + lu * 0.94, L + h * 0.92, v + lv * 0.94], [u + lu * 1.1, L + h * 1.14, v + lv * 1.1], 0.08, '#6b4422'); } }); yield;
    const [u, v] = p.hut, y = HL(u, v); k.use('detail'); k.box(u, v, y, 1.7, 1.5, 0.85, '#c0996a', RIB, { bays: 0.2 }); for (const s of [-1, 1]) { k.face([[u - 1.1, y + 0.8, v + s * 0.95], [u + 1.1, y + 0.8, v + s * 0.95], [u + 1.1, y + 1.45, v], [u - 1.1, y + 1.45, v]], [0, 1, 0], '#2f5d34'); k.face([[u + s * 0.85, y + 0.85, v - 0.75], [u + s * 0.85, y + 0.85, v + 0.75], [u + s * 0.85, y + 1.36, v], [u + s * 0.85, y + 1.36, v]], [s, 0, 0], '#c0996a'); } k.box(u - 0.87, v, y, 0.05, 0.6, 0.6, '#1c1410'); k.solid('hut', u - 0.9, v - 0.8, u + 0.9, v + 0.8, 1.4);
    // סביב המים: קיר נמוך להולך הרגל, ומלבנים לרכב
    for (let i = 0; i < 20; i++) { const q = (j) => { const a = (j / 20) * 6.28319; return [p.u + Math.cos(a) * (p.ru + 2), p.v + Math.sin(a) * (p.rv + 2)]; }, a = q(i), b = q(i + 1); k.walk.push(['wall', a[0], a[1], b[0], b[1], L - 1, 2.4, 0.1, L - 1, false]); }
    k.solid('pond', p.u - p.ru * 0.74, p.v - p.rv * 0.72, p.u + p.ru * 0.74, p.v + p.rv * 0.72, 0.6); k.solid('pond2', p.u - p.ru, p.v - p.rv * 0.3, p.u + p.ru, p.v + p.rv * 0.3, 0.6); } yield;
  // שלטים ליד כל שער
  for (const [id, u, v, s] of [['hens', 15.4, 150.6, 'n'], ['sheep', 32.6, 167.4, 'w'], ['ducks', 33.6, 183.2, 'w'], ['cows', -29.6, 150.6, 'n']]) { k.use('detail'); post(k, u, v, s); const y = HL(u, v), c = S.cell(360, 120, S.art.wood(PENS[id].name, '', { n: 3 }), 360); if (s === 'n') { k.box(u, v, y + 1.4, 1.96, 0.06, 0.66, '#5b3d22'); for (const f of ['n', 's']) S.put(c, u, v + (f === 'n' ? -0.04 : 0.04), y + 1.42, 1.84, 0.61, f, [0.06, 0.4]); } else { k.box(u, v, y + 1.4, 0.06, 1.96, 0.66, '#5b3d22'); for (const f of ['w', 'e']) S.put(c, u + (f === 'w' ? -0.04 : 0.04), v, y + 1.42, 1.84, 0.61, f, [0.06, 0.4]); } }
  yield;
}

// ---------- מה שזז: שערים, חציר, מים וביצים. set(state) משנה קודקודים רק כשהערך השתנה ----------
export function buildStock(k) {
  const g = new Geo(8192), HL = k.HL, parts = []; k.g = g;
  const part = (id, kind, o, fn) => { const a = g.count; fn(); parts.push({ id, kind, a, b: g.count, v: 1, ...o }); };
  for (const id of ['hens', 'sheep', 'horses', 'cows']) { // כנף שער: ציר בקצה אחד, סגורה = לאורך הגדר
    const Q = PENS[id], [side, m, w] = Q.gate, n = side === 'n', u = n ? m - w / 2 : Q.u0, v = n ? Q.v0 : m - w / 2, eu = n ? m + w / 2 - 0.1 : u, ev = n ? v : m + w / 2 - 0.1, y0 = HL(u, v), y1 = HL(eu, ev), c = '#d8ccb0', [x, z] = farmW(u, v);
    part('gate:' + id, 'gate', { x, z, n, s: n ? 2.88 : -2.88, u: (u + eu) / 2, w: (v + ev) / 2, v: -1, r: w / 2 + 3 }, () => { for (const h of [0.22, 0.5, 0.78, 1.12]) k.beam([u, y0 + h, v], [eu, y1 + h, ev], 0.09, c); for (const f of [0.03, 0.5, 0.98]) k.box(u + (eu - u) * f, v + (ev - v) * f, y0 + (y1 - y0) * f + 0.12, 0.1, 0.1, 1.1, c); k.beam([u, y0 + 0.22, v], [eu, y1 + 1.12, ev], 0.08, c); });
  }
  for (const id of ['sheep', 'horses', 'cows']) {
    const [u, v] = PENS[id].rack, y = HL(u, v), [tu, tv] = PENS[id].trough, ty = HL(tu, tv);
    part('hay:' + id, 'fill', { y: y + 0.5, lo: 0.08 }, () => { k.loft([[u, y + 0.5, v, 1.35, 0.1], [u, y + 1.1, v, 1.45, 0.36], [u, y + 1.45, v, 1.2, 0.34], [u, y + 1.62, v, 0.1, 0.05]], 10, '#d3b457', { up: true }); for (let i = 0; i < 14; i++) { const a = u + (hash1(i) - 0.5) * 2.6, b = v + (hash1(i * 3) - 0.5) * 0.6; k.beam([a, y + 1.3, b], [a + (hash1(i * 5) - 0.5) * 0.5, y + 1.62 + hash1(i * 7) * 0.12, b + (hash1(i * 9) - 0.5) * 0.4], 0.03, i % 2 ? '#e2c878' : '#b9973f'); } });
    part('water:' + id, 'fill', { y: ty + 0.1, lo: 0.06 }, () => { k.box(tu, tv, ty + 0.1, 3.08, 0.7, 0.42, '#5d93a6', WATER); });
  }
  const cy = HL(PENS.hens.nests[0] + NESTS * 0.31 - 0.31, N[1]) + 0.42;
  for (let i = 0; i < NESTS; i++) { const [u, v] = nestAt(i); part('egg:' + i, 'show', {}, () => { for (const [a, b] of [[-0.07, 0.02], [0.07, -0.02], [0, 0.09]]) k.ball(u + a, v + b, cy, 0.055, i % 3 === 1 ? '#c98f5e' : '#f3e4cd', 7, 1.25); }); }
  const byId = Object.fromEntries(parts.map((q) => [q.id, q])), n = g.count * 3; let P = null, base = null, O = 0, lo = 1e9, hi = 0;
  function set(id, v) {
    const q = byId[id]; if (!P || !q || Math.abs(q.v - v) < 0.004) return; q.v = v; lo = Math.min(lo, q.a * 3); hi = Math.max(hi, q.b * 3); const A = P.array;
    if (q.kind === 'gate') { const c = Math.cos(q.s * v), s = Math.sin(q.s * v); for (let i = q.a * 3; i < q.b * 3; i += 3) { const x = base[i] - q.x, z = base[i + 2] - q.z; A[O + i] = q.x + x * c - z * s; A[O + i + 2] = q.z + x * s + z * c; } }
    else if (q.kind === 'fill') { const e = v <= 0.01 ? 0 : q.lo + (1 - q.lo) * v; for (let i = q.a * 3 + 1; i < q.b * 3; i += 3) A[O + i] = q.y + (base[i] - q.y) * e; }
    else for (let i = q.a * 3; i < q.b * 3; i++) A[O + i] = v > 0.5 ? base[i] : base[q.a * 3 + (i % 3)];
  }
  return { g, parts, set,
    /** אחרי האיחוד: המאגר המשותף, והקודקוד הראשון שלנו בו */
    attach(attr, first) { P = attr; O = first * 3; base = attr.array.slice(O, O + n); },
    value: (id) => (byId[id] ? byId[id].v : 0), gates: parts.filter((q) => q.kind === 'gate'), flush() { if (hi > lo) { P.addUpdateRange(O + lo, hi - lo); P.needsUpdate = true; lo = 1e9; hi = 0; } } };
}
export { F as PENS_FRAME, nestAt };
