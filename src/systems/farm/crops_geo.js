// הצורות של 11 גידולי החווה (מכונה 88, סוכן ב'). מודול טהור: בלי three, בלי מצב, דטרמיניסטי.
// הצבעים והשלבים — לפי f2Layers במשחק הקודם (074v_farm_plots.js); כאן בתלת־ממד.
//
// טלאי = קטע שורה של 2 מ' לאורך x, מרוכז ב-(0,0,0), ‏y=0 הוא פני האדמה.
// cropGeo(crop, stage 1..4, lod 0/1) → { p, n, c, s, count } — משולשים לא מאונדקסים; c — צבע לינארי; s — נדנוד ברוח 0..1.
// אפשר לסובב טלאי ב-180° סביב y כדי לשבור חזרה: התלוליות והחוטים סימטריים ונפגשים גם אז.
//
// הבנייה: גוף כהה ומלא ("ליבה") שמסתיר את האדמה, ומעליו עלים, פרחים ופירות בהירים — כך זה נראה מלא במעט משולשים.
// הנורמלים רכים (מהציר החוצה ולמעלה). בחומר דו־צדדי three הופך את הנורמל בצד האחורי, ולכן חובה לבטל את ההיפוך (אחרת חצי מהעלים שחורים)
// כמו ב-world/vegetation.js:  '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'

export const PATCH = { len: 2.0 };
export const CROP_ROWS = {
  wheat: 1.0, corn: 1.0, sunflower: 1.0, onion: 0.9, potato: 1.1, melon: 1.6,
  veg: 1.1, tomato: 1.4, cucumber: 1.4, pepper: 1.1, strawberry: 1.2,
};

// ---- עזרים ----
const TAU = Math.PI * 2, L2 = PATCH.len / 2;
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const hex = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const rng = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const UP = [0, 1, 0], ONE = [1, 1, 1];

class Geo {
  // h — גובה הצמח (לנדנוד), sway — עוצמת הנדנוד בקצה
  constructor(seed, h, sway) { this.p = []; this.n = []; this.c = []; this.s = []; this.r = rng(seed); this.h = h; this.sway = sway; this.fix = false; this.gain = null; }
  sw(y) { return this.fix ? 0 : this.sway * Math.min(1, Math.max(0, y / this.h)) ** 1.6; }
  // משולש; הסדר נקבע כך שהצד הקדמי פונה לכיוון הנורמל הרך
  tri(a, b, c, na, nb, nc, ca, cb, cc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const d = (uy * vz - uz * vy) * (na[0] + nb[0] + nc[0]) + (uz * vx - ux * vz) * (na[1] + nb[1] + nc[1]) + (ux * vy - uy * vx) * (na[2] + nb[2] + nc[2]);
    if (d < 0) { [b, c, nb, nc, cb, cc] = [c, b, nc, nb, cc, cb]; }
    for (const [q, m, k] of [[a, na, ca], [b, nb, cb], [c, nc, cc]]) {
      const y = Math.max(-0.05, q[1]);
      // האיזון של lod1 חל רק על העלווה: לא על תלוליות (fix) ולא על פרחים ופירות (אדום־צהוב־לבן בהיר)
      const t = this.gain && !this.fix && !(k[0] > 0.45 && k[0] > k[1]) ? this.gain : ONE;
      this.p.push(q[0], y, q[2]); this.n.push(m[0], m[1], m[2]); this.c.push(k[0] * t[0], k[1] * t[1], k[2] * t[2]); this.s.push(this.sw(y));
    }
  }
  quad(a, b, c, d, n, ca, cb, cc, cd) { this.tri(a, b, c, n, n, n, ca, cb, cc); this.tri(a, c, d, n, n, n, ca, cc, cd); }
  // עלה: מעוין מקופל, 2 משולשים. yaw — כיוון, el — זווית הבסיס מעל האופק, droop — כמה הקצה נופל
  leaf(P, yaw, el, len, w, droop, col, { lo = 0.68, up = 0.75, at = 0.5, roll = (this.r() - 0.5) * 0.7 } = {}) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), l1 = len * at, l2 = len - l1, e2 = el - droop;
    const m = [P[0] + cy * Math.cos(el) * l1, P[1] + Math.sin(el) * l1, P[2] + sy * Math.cos(el) * l1];
    const t = [m[0] + cy * Math.cos(e2) * l2, m[1] + Math.sin(e2) * l2, m[2] + sy * Math.cos(e2) * l2];
    const cr = Math.cos(roll) * w / 2, sr = Math.sin(roll) * w / 2;
    const l = [m[0] - sy * cr, m[1] + sr, m[2] + cy * cr], r = [m[0] + sy * cr, m[1] - sr, m[2] - cy * cr];
    const n = norm([cy * (1 - up) * 1.4, up, sy * (1 - up) * 1.4]);
    const a = mul(col, lo), b = mul(col, 0.92), e = mul(col, 1.18);
    this.tri(P, l, r, n, n, n, a, b, mul(b, 0.9)); this.tri(l, r, t, n, n, n, b, mul(b, 0.9), e);
  }
  // עלה מקושת ארוך (תירס, בצל): 3 משולשים + קצה = 1 + 2 + 1
  arch(P, yaw, el, len, w, droop, col, { lo = 0.55, up = 0.75 } = {}) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), n = norm([cy * (1 - up) * 1.4, up, sy * (1 - up) * 1.4]);
    const step = (q, e, l) => [q[0] + cy * Math.cos(e) * l, q[1] + Math.sin(e) * l, q[2] + sy * Math.cos(e) * l];
    const m = step(P, el, len * 0.36), k = step(m, el - droop * 0.55, len * 0.32), t = step(k, el - droop, len * 0.32);
    const sd = (q, h) => [[q[0] - sy * h, q[1], q[2] + cy * h], [q[0] + sy * h, q[1], q[2] - cy * h]];
    const [a, b] = sd(m, w / 2), [c, d] = sd(k, w * 0.42), c0 = mul(col, lo), c1 = mul(col, 0.9), c2 = mul(col, 1.12);
    this.tri(P, a, b, n, n, n, c0, c1, mul(c1, 0.85)); this.quad(a, b, d, c, n, c1, mul(c1, 0.85), mul(c2, 0.9), c2); this.tri(c, d, t, n, n, n, c2, c2, mul(col, 1.05));
  }
  // להב עומד: משולש אחד, בסיס רחב וקצה חד
  blade(P, yaw, w, T, c0, c1, up = 0.8) {
    const cx = Math.cos(yaw) * w / 2, cz = Math.sin(yaw) * w / 2, n = norm([(T[0] - P[0]) * 0.6 - cz * 1.5, up, (T[2] - P[2]) * 0.6 + cx * 1.5]);
    this.tri([P[0] - cx, P[1], P[2] - cz], [P[0] + cx, P[1], P[2] + cz], T, n, n, n, c0, mul(c0, 0.9), c1);
  }
  // גזע/מוט: פירמידה דקה, 3 משולשים (f=2 — שני צדדים בלבד)
  stem(P, T, w, c0, c1, f = 3) {
    for (let i = 0; i < f; i++) {
      const a = i / 3 * TAU + 0.5, b = a + TAU / 3, m = a + TAU / 6, n = norm([Math.cos(m), 0.6, Math.sin(m)]);
      this.tri([P[0] + Math.cos(a) * w, P[1], P[2] + Math.sin(a) * w], [P[0] + Math.cos(b) * w, P[1], P[2] + Math.sin(b) * w], T, n, n, n, c0, mul(c0, 0.85), c1);
    }
  }
  // ליבה: כיפה נמוכת־מצולעים. צלעות k: ‏2k (צד) + ‏k (גג). בסיס צר, מותן רחבה, ראש
  dome(C, rx, ry, rz, k, col, { lo = 0.32, base = 0.6, waist = 0.5, jag = 0.12, hi = 0.95, a0 = 0 } = {}) {
    const B = [], M = [], NB = [], NM = [], CM = [], CB = [];
    for (let i = 0; i < k; i++) {
      const a = a0 + i / k * TAU, x = Math.cos(a), z = Math.sin(a), j = 1 + (this.r() - 0.5) * jag * 2;
      B.push([C[0] + x * rx * base, C[1], C[2] + z * rz * base]); M.push([C[0] + x * rx * j, C[1] + ry * (waist + (this.r() - 0.5) * jag * 2), C[2] + z * rz * j]);
      NB.push(norm([x, 0.35, z])); NM.push(norm([x, 0.8, z])); CB.push(mul(col, lo)); CM.push(mul(col, (lo + hi) * 0.55 * (0.88 + this.r() * 0.24)));
    }
    const T = [C[0], C[1] + ry, C[2]], ct = mul(col, hi);
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k;
      this.tri(B[i], B[j], M[j], NB[i], NB[j], NM[j], CB[i], CB[j], CM[j]); this.tri(B[i], M[j], M[i], NB[i], NM[j], NM[i], CB[i], CM[j], CM[i]);
      this.tri(M[i], M[j], T, NM[i], NM[j], UP, CM[i], CM[j], ct);
    }
  }
  // פרי: שני חרוטים עם קו משווה, 2k משולשים. dn=false — רק החצי העליון. stripes — צבע שני לסירוגין (מלון)
  fruit(C, r, hu, hd, k, col, { dn = true, up = true, stripe = null, top = null, a0 = 0.4, eq = 1 } = {}) {
    const E = [], N = [], K = [];
    for (let i = 0; i < k; i++) {
      const a = a0 + i / k * TAU, x = Math.cos(a), z = Math.sin(a);
      E.push([C[0] + x * r, C[1], C[2] + z * r]); N.push(norm([x, 0.35, z])); K.push(mul(stripe && i % 2 ? stripe : col, eq * (0.92 + 0.16 * (z * 0.5 + 0.5))));
    }
    const T = [C[0], C[1] + hu, C[2]], D = [C[0], C[1] - hd, C[2]], ct = mul(top || col, 1.2), cd = mul(col, 0.62), nd = [0, -0.1, 0];
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k;
      if (up) this.tri(E[i], E[j], T, N[i], N[j], UP, K[i], K[j], ct);
      if (dn) this.tri(E[i], E[j], D, N[i], N[j], norm([(E[i][0] + E[j][0]) / 2 - C[0], 0.02, (E[i][2] + E[j][2]) / 2 - C[2] + nd[0]]), K[i], K[j], cd);
    }
  }
  // כדור רך (מלון): קו משווה נמוך, טבעת עליונה וראש; החצי התחתון בתוך העלים. 3k משולשים
  ball(C, r, ry, k, col, stripe, hi = 1.12) {
    const ring = (f, y) => Array.from({ length: k }, (_, i) => { const a = i / k * TAU + C[0]; return [C[0] + Math.cos(a) * r * f, C[1] + ry * y, C[2] + Math.sin(a) * r * f]; });
    const E = ring(1, -0.22), U = ring(0.74, 0.66), T = [C[0], C[1] + ry, C[2]];
    const nn = (q) => norm([(q[0] - C[0]) / r, (q[1] - C[1]) / ry + 0.45, (q[2] - C[2]) / r]), cc = (i, k0) => mul(i % 2 ? stripe : col, k0);
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k;
      this.tri(E[i], E[j], U[j], nn(E[i]), nn(E[j]), nn(U[j]), cc(i, 0.6), cc(j, 0.6), cc(j, hi)); this.tri(E[i], U[j], U[i], nn(E[i]), nn(U[j]), nn(U[i]), cc(i, 0.6), cc(j, hi), cc(i, hi));
      this.tri(U[i], U[j], T, nn(U[i]), nn(U[j]), UP, cc(i, hi), cc(j, hi), mul(col, hi));
    }
  }
  // פרח: כוכב של שני משולשים. side — לאיזה צד של השורה הוא נוטה (כדי שייראה גם מגובה העיניים)
  bloom(P, r, col, eye, a = 0.6, side = 0) {
    const n = norm([0, 0.75, side * 0.7]), v = (t) => { const x = Math.cos(a + t) * r, q = Math.sin(a + t) * r; return [P[0] + x, P[1] - q * n[2], P[2] + q * n[1]]; }, m = norm([0, 1, side * 0.4]), e = eye || col;
    this.tri(v(0), v(2.1), v(4.2), m, m, m, col, e, col); this.tri(v(1.05), v(3.15), v(5.25), m, m, m, col, col, e);
  }
  // פרי שתלוי בצד השורה: קו מתאר (x,y ביחידות r) סביב מרכז בולט — צללית עגולה/מחודדת אמיתית במשולש לכל נקודה.
  // s — הצד (‎±1). המישור נוטה למעלה כדי שייראה גם מהמצלמה הגבוהה. stripe — צבע שני לסירוגין
  hang(P, r, s, line, col, { stripe = null, bulge = 0.8, turn = 0 } = {}) {
    const N = norm([turn, 0.42, s * 0.9]), U = norm([N[2], 0, -N[0]]), V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]], sg = V[1] < 0 ? -1 : 1;
    const at = (x, y, d) => [0, 1, 2].map((i) => P[i] + (U[i] * x + V[i] * y * sg + N[i] * d) * r), m = at(0, 0.1, bulge), cm = mul(col, 1.25), nm = norm([N[0], 0.8, N[2]]);
    const Q = line.map(([x, y], i) => ({ p: at(x, y, 0), n: norm([U[0] * x * 0.6 + N[0], 0.5 + y * 0.4, U[2] * x * 0.6 + N[2]]), c: mul(stripe && i % 2 ? stripe : col, 0.84 + 0.22 * Math.max(-1, Math.min(1, y))) }));
    Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length]; this.tri(a.p, b.p, m, a.n, b.n, nm, a.c, b.c, cm); });
  }
  // תלולית: שני מדרונות ומשטח; קצוות סגורים. 6 + 4
  mound(h, wTop, wBot, col, top, caps = true) {
    this.fix = true;
    const y0 = -0.04, a = mul(col, 0.62), t = top || col;
    for (const s of [-1, 1]) this.quad([-L2, y0, s * wBot / 2], [L2, y0, s * wBot / 2], [L2, h, s * wTop / 2], [-L2, h, s * wTop / 2], norm([0, 0.8, s * 0.6]), a, a, t, t);
    this.quad([-L2, h, -wTop / 2], [L2, h, -wTop / 2], [L2, h, wTop / 2], [-L2, h, wTop / 2], UP, t, t, t, t);
    if (caps) for (const s of [-1, 1]) this.quad([s * L2, y0, -wBot / 2], [s * L2, y0, wBot / 2], [s * L2, h, wTop / 2], [s * L2, h, -wTop / 2], norm([s, 0.7, 0]), a, a, t, t);
    this.fix = false;
  }
  // גדר־עלים: פרופיל גג עם קו רכס משונן, 4 משולשים למקטע. prof(i) → גובה הרכס; c0 למטה, c1 ברכס.
  // facet — כל משולש בבהירות משלו (נראה עלווה ולא יריעה). הקצוות סימטריים — הטלאים נפגשים גם בסיבוב.
  hedge(seg, w, prof, c0, c1, { y0 = 0, base = 0.85, jag = 0.14, facet = 0.26 } = {}) {
    const R = [], S = [[], []], K = [];
    for (let i = 0; i <= seg; i++) {
      const e = i % seg, x = -L2 + i / seg * PATCH.len, h = prof(e);
      R.push([x, h, 0]); K.push(mul(c1, 0.9 + ((e * 7) % 5) * 0.05));
      for (const q of [0, 1]) { const j = e ? ((e + q) % 2 ? 1 : -1) : 0; S[q].push([x, y0 + (h - y0) * 0.06 * (j + 1), (q ? 1 : -1) * w / 2 * (base + jag * j)]); }
    }
    for (let i = 0; i < seg; i++) for (const q of [0, 1]) {
      const n = norm([0, 0.8, q ? 0.7 : -0.7]), m = norm([0, 1, q ? 0.3 : -0.3]), a = 1 + (this.r() - 0.5) * facet * 2, b = 1 + (this.r() - 0.5) * facet * 2;
      if ((i + q) % 2) { this.tri(S[q][i], S[q][i + 1], R[i + 1], n, n, m, mul(c0, a), mul(c0, a), mul(K[i + 1], a)); this.tri(S[q][i], R[i + 1], R[i], n, m, m, mul(c0, b), mul(K[i + 1], b), mul(K[i], b)); }
      else { this.tri(S[q][i], S[q][i + 1], R[i], n, n, m, mul(c0, a), mul(c0, a), mul(K[i], a)); this.tri(S[q][i + 1], R[i + 1], R[i], n, m, m, mul(c0, b), mul(K[i + 1], b), mul(K[i], b)); }
    }
  }
  out() { return { p: new Float32Array(this.p), n: new Float32Array(this.n), c: new Float32Array(this.c), s: new Float32Array(this.s), count: this.s.length }; }
}

// ---- הפלטה (מהמשחק הקודם, מכוונת לאור של התלת־ממד) ----
const C = Object.fromEntries(Object.entries({
  sprout: '#86C656', sprout2: '#6DB04A',
  soil: '#6E5033', soilTop: '#8A6845', straw: '#B8934C', straw2: '#D9BA70', wood: '#9A784C',
  wheatG: '#79AC48', wheatG2: '#A2C25C', wheatY: '#D8B24E', ear: '#E6BC55', awn: '#F3D585', wheatD: '#B08A38',
  corn: '#5C963A', corn2: '#7DB248', cob: '#F5CB3A', husk: '#A9C566', silk: '#D9B26A', cornDry: '#A8A24C',
  sun: '#5E9A3C', sunBud: '#86AE45', petal: '#FFC824', petal2: '#FFAE17', disc: '#5A3616', disc2: '#8A5A22',
  tom: '#3C8240', tom2: '#5AA24C', red: '#E23422', red2: '#F0692E', yellow: '#F8D83C',
  cuc: '#4F9440', cuc2: '#7DBC52', cucF: '#2F8430', cucT: '#CFE98C', net: '#C9CCC2',
  pep: '#347A36', pep2: '#4F9A44', pRed: '#DD2A20', pYel: '#F7C41C', pOrg: '#F07A1A',
  str: '#37803A', str2: '#5CA94C', berry: '#E01F30', cap: '#7CC04E', white: '#FFFDF4',
  mel: '#5C9A46', mel2: '#86B95A', melon: '#EACB72', melon2: '#9A9A50',
  pot: '#4A8A3E', pot2: '#6BA84E', potY: '#C9AE4A', potT: '#D9B478', lilac: '#C9A6EA',
  oni: '#5EAA56', oni2: '#82C268', oniY: '#C9BE62', bulb: '#C9853E', bulb2: '#E0A860',
  let: '#74BC48', let2: '#B2E070', car: '#4C9C3C', car2: '#74BC4C', carrot: '#F0801E',
}).map(([k, v]) => [k, hex(v)]));

const ROUND = Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * TAU + 0.52), Math.sin(i / 6 * TAU + 0.52)]);
const BELL = [[-0.95, 0.35], [-0.5, 0.8], [0.5, 0.8], [0.95, 0.35], [0.5, -1.25], [-0.5, -1.25]];
const BERRY = [[-1, 0.35], [0, 0.75], [1, 0.35], [0.66, -0.6], [0, -1.4], [-0.66, -0.6]];
const CUKE = [[-0.6, 2.4], [0, 3], [0.6, 2.4], [0.8, -2.3], [0, -3], [-0.8, -2.3]];

const each = (n, f) => { for (let i = 0; i < n; i++) f(i, (i + 0.5) / n * PATCH.len - L2); };
const GA = 2.399963; // זווית הזהב
const jit = (g, a) => (g.r() - 0.5) * 2 * a;

// נבט: זוג עלים (רחבי־עלים) או להבים (דגניים)
function sprout(g, x, z, y, h, col, grass) {
  h *= 1.2;
  const a = g.r() * TAU;
  if (grass) for (let i = 0; i < 3; i++) { const b = a + i * 2.1; g.blade([x, y, z], b, 0.035, [x + Math.cos(b) * h * 0.4, y + h * (0.8 + g.r() * 0.3), z + Math.sin(b) * h * 0.4], mul(col, 0.6), mul(col, 1.15)); }
  else for (let i = 0; i < 2; i++) g.leaf([x, y, z], a + i * Math.PI + jit(g, 0.3), 0.75, h * 1.35, h * 0.72, 0.6, mul(col, i ? 0.92 : 1.08), { lo: 0.6 });
}

// ---- הגידולים: lod0 ----
const BUILD = {
  wheat(g, st) {
    if (st === 1) { each(16, (i, x) => { const z = ((i % 4) - 1.5) * 0.25 + jit(g, 0.04), y = -0.02; for (let k = 0; k < 3; k++) { const b = g.r() * TAU; g.blade([x + jit(g, 0.05), y, z], b, 0.05, [x + Math.cos(b) * 0.06, 0.11 + g.r() * 0.08, z + Math.sin(b) * 0.06], mul(C.sprout2, 0.7), mul(C.sprout, 1.1)); } }); return; }
    const H = [0, 0, 0.45, 0.8, 0.9][st], body = [0, 0, C.wheatG, C.wheatG2, C.wheatY][st], tip = [0, 0, C.wheatG2, mix(C.wheatG2, C.ear, 0.3), C.ear][st];
    canopy(g, 4, 2, H * 0.66, H * 0.07, 1.0, mul(body, 0.14), mul(body, [0, 0, 0.62, 0.56, 0.58][st]), 0.9);
    // הגבעולים בשולי השורה עומדים מהקרקע — כך הדופן של השדה נראית קנים ולא קיר
    each(st === 2 ? 24 : 28, (i, x) => { const s = i % 2 ? 1 : -1, z = s * (0.485 + g.r() * 0.04), f = 0.62 + g.r() * 0.5; g.blade([x + jit(g, 0.06), 0, z], 0, 0.095, [x + jit(g, 0.09), H * (0.68 + g.r() * 0.26), z + s * 0.03], mul(body, 0.45 * f), mul(mix(body, tip, 0.35), f)); });
    // (r7-farm) וגם בקצות השורה: בלעדיהם קצה השדה, מול מי שעומד בראש השורות, נראה כמו שורה של ארגזים
    for (const e of [-1, 1]) for (let k = 0; k < 5; k++) { const z = (k - 2) * 0.2 + jit(g, 0.04), x = e * (L2 - 0.005 - g.r() * 0.03), f = 0.7 + g.r() * 0.45; g.blade([x, 0, z], Math.PI / 2, 0.11, [x + e * g.r() * 0.05, H * (0.7 + g.r() * 0.3), z + jit(g, 0.08)], mul(body, 0.5 * f), mul(mix(body, tip, 0.45), f)); }
    if (st === 2) { each(90, (i, x) => { const z = (((i * 0.618) % 1) - 0.5) * 0.96, f = 0.84 + g.r() * 0.34, b = g.r() * TAU; g.blade([x, H * 0.4, z], b + 1.57, 0.075, [x + Math.cos(b) * 0.13, H * (0.8 + g.r() * 0.2), z + Math.sin(b) * 0.13], mul(body, 0.6 * f), mul(tip, 1.1 * f)); }); return; }
    each(44, (i, x) => { // שיבולת: מעוין מוארך שיוצא מהמשטח; כל רביעית בשוליים כדי למלא את הדופן
      const z = i % 5 === 0 ? (i % 2 ? 0.47 : -0.47) : (((i * 0.618) % 1) - 0.5) * 0.94, f = 0.84 + g.r() * 0.32, lx = 0.05 + jit(g, 0.08), lz = jit(g, 0.09), h = H * (0.86 + g.r() * 0.14), b = jit(g, 0.8), w = st === 4 ? 0.042 : 0.03, cx = Math.cos(b) * w, cz = Math.sin(b) * w;
      const q = [x, H * 0.58, z], m = [x + lx * 0.8, h * 0.84, z + lz * 0.8], t = [x + lx * 1.35, h, z + lz * 1.35], n = norm([lx * 2, 1, lz * 2 + 0.2]), l = [m[0] - cx, m[1], m[2] - cz], r = [m[0] + cx, m[1], m[2] + cz];
      g.tri(q, l, r, n, n, n, mul(body, 0.6 * f), mul(tip, f), mul(tip, 0.82 * f)); g.tri(l, r, t, n, n, n, mul(tip, f), mul(tip, 0.82 * f), mul(st === 4 ? C.awn : tip, 1.12 * f));
    });
  },
  corn(g, st) {
    if (st === 1) { each(6, (i, x) => { for (let k = 0; k < 2; k++) g.arch([x + jit(g, 0.03), 0, jit(g, 0.04)], g.r() * 0.8 + k * Math.PI + 0.8, 1.3, 0.29, 0.06, 0.9, k ? C.sprout : C.sprout2); }); return; }
    const H = [0, 0, 0.98, 1.85, 2.1][st], nl = [0, 0, 7, 6, 5][st];
    each(6, (i, x0) => {
      const x = x0 + jit(g, 0.04), z = jit(g, 0.06), a0 = 1.57 + jit(g, 0.7), top = H * (st === 2 ? 0.75 : 0.9) * (0.95 + g.r() * 0.05), lf = 0.85 + g.r() * 0.3;
      g.stem([x, 0, z], [x + jit(g, 0.03), top, z], 0.026, mul(C.corn, 0.5), C.corn2, 2);
      for (let k = 0; k < nl; k++) {
        const y = top * (st === 2 ? 0.08 + k * 0.125 : 0.13 + k * 0.145), dry = st === 4 && k < 2 ? 0.75 : 0;
        g.arch([x, y, z], a0 + k * Math.PI + jit(g, 0.55), 0.95 + k * 0.05, (st === 2 ? 0.62 : 0.86) * (1.05 - k * 0.05), st === 2 ? 0.11 : 0.145, (st === 2 ? 1.6 : 1.85) - k * 0.12, mul(mix(mix(C.corn, C.corn2, k / nl + g.r() * 0.2), C.cornDry, dry), lf * (0.66 + k * 0.075)));
      }
      if (st >= 3) { const c = st === 4 ? C.silk : C.straw2; for (let k = 0; k < 2; k++) g.blade([x, top * 0.93, z], k * 1.6 + 0.4, 0.07, [x + (k ? 0.09 : -0.07), H, z + (k ? 0.06 : -0.05)], mul(c, 0.75), mul(c, 1.1)); }
      if (st === 4) { const s = i % 2 ? 1 : -1, y = 0.82 + g.r() * 0.16; cob(g, [x + 0.05 * s, y, z + 0.07 * s], s); }
      else if (st === 3) { const s = i % 2 ? 1 : -1; g.blade([x + 0.03, 0.85, z + s * 0.05], 0.2, 0.08, [x + 0.08, 1.16, z + s * 0.13], C.husk, mul(C.silk, 1.05)); }
    });
  },
  sunflower(g, st) {
    if (st === 1) { each(6, (i, x) => { sprout(g, x, 0, 0, 0.15, C.sprout); if (i % 2) sprout(g, x, 0.02, 0.05, 0.12, C.sprout2); }); return; }
    const H = [0, 0, 0.75, 1.5, 1.8][st];
    each(6, (i, x0) => {
      const x = x0 + jit(g, 0.05), z = jit(g, 0.07), h = H * (st === 4 ? 0.86 : 0.93) * (0.94 + g.r() * 0.06), a = g.r() * TAU;
      g.stem([x, 0, z], [x, h, z], 0.032, mul(C.sun, 0.5), C.sunBud, 2);
      const nl = [0, 0, 9, 10, 6][st];
      for (let k = 0; k < nl; k++) { const t = k / nl, big = [0, 0, 0.36, 0.44, 0.54][st] * (1.05 - t * 0.45); g.leaf([x, h * (0.16 + t * 0.72), z], a + k * GA, 0.55, big, big * 0.8, 0.85, mul(mix(C.sun, C.corn2, t * 0.7), (0.62 + t * 0.42) * (0.9 + g.r() * 0.2)), { at: 0.42 }); }
      if (st === 2) return;
      if (st === 3) { // ניצן ירוק עם קצה צהוב
        g.fruit([x, h, z], 0.085, 0.07, 0.08, 4, C.sunBud, { top: mix(C.sunBud, C.petal, 0.8), a0: a }); return;
      }
      sunHead(g, [x, h, z], 0.2 + g.r() * 0.025, 9);
    });
  },
  tomato(g, st) {
    g.mound(0.09, 0.42, 0.72, C.soil, C.soilTop, false);
    if (st === 1) { each(4, (i, x) => { g.stem([x, 0.08, 0.05], [x, 0.62, 0.05], 0.014, C.wood, C.wood, 2); sprout(g, x, 0, 0.09, 0.14, C.sprout); sprout(g, x + 0.02, 0.01, 0.13, 0.1, C.sprout2); }); return; }
    const H = [0, 0, 0.6, 1.08, 1.34][st], w = [0, 0, 0.22, 0.31, 0.34][st];
    each(4, (i, x) => g.stem([x, 0.05, 0.02], [x, 1.42, 0.02], 0.022, mul(C.wood, 0.7), mul(C.wood, 1.15), 2));
    if (st === 2) each(4, (i, x) => g.dome([x, 0.08, 0], w * 0.8, H - 0.2, w * 0.8, 4, C.tom, { lo: 0.22, hi: 0.6, base: 0.7, a0: i }));
    else g.hedge(4, w * 1.6, (i) => H * (i % 2 ? 0.74 : 0.84), mul(C.tom, 0.2), mul(C.tom, 0.55), { y0: 0.08, base: 0.9 });
    const nl = [0, 0, 14, 18, 11][st];
    each(4, (i, x) => {
      const a = g.r() * TAU;
      for (let k = 0; k < nl; k++) { const t = (k + 0.5) / nl, b = st === 2 ? a + k * GA : (k % 2 ? 1.57 : -1.57) + jit(g, 1.1), q = w * 0.72 * (1 - t * t * 0.7), L = [0, 0, 1.05, 1.1, 1.3][st] * w; g.leaf([x + (st === 2 ? Math.cos(b) * q * 0.8 : ((k * 0.618) % 1 - 0.5) * 0.46), 0.18 + (H - 0.26) * t, Math.sin(b) * q], b, 0.25 + t * 0.5, L, L * 0.8, 0.9, mul(mix(C.tom, C.tom2, 0.2 + t * 0.6 + g.r() * 0.3), (0.66 + t * 0.44) * (0.88 + g.r() * 0.24)), { at: 0.55 }); }
      if (st === 3) for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; g.bloom([x + s * 0.12, 0.62 + k * 0.3 + (i % 2) * 0.12, s * (w + 0.06)], 0.075, C.yellow, null, i, s); }
      if (st === 4) for (let k = 0; k < 3; k++) { const s = (k + i) % 2 ? 1 : -1, t = (k * 2 + i) % 5 / 4; g.hang([x - 0.17 + k * 0.17, 0.42 + t * 0.6, s * (w * (1.36 - t * 0.35))], 0.088 + g.r() * 0.014, s, ROUND, (i + k) % 4 === 0 ? C.red2 : C.red); }
    });
  },
  cucumber(g, st) {
    g.mound(0.09, 0.42, 0.72, C.soil, C.soilTop, false);
    trellis(g);
    if (st === 1) { each(5, (i, x) => sprout(g, x, 0.02, 0.09, 0.15, C.sprout)); return; }
    const H = [0, 0, 0.55, 1.0, 1.28][st], N = [0, 0, 44, 52, 40][st];
    // קיר כהה באמצע, קצה עליון משונן
    const sg = 5, top = (i) => H * (0.76 + ((i % sg) * 3 % 4) * 0.055);
    for (let i = 0; i < sg; i++) { const xa = -L2 + i * 0.4, xb = xa + 0.4; g.quad([xa, 0.08, 0], [xb, 0.08, 0], [xb, top(i + 1), 0], [xa, top(i), 0], norm([0, 1, 0.25]), mul(C.cuc, 0.18), mul(C.cuc, 0.18), mul(C.cuc, 0.45), mul(C.cuc, 0.45)); }
    for (let k = 0; k < N; k++) {
      const s = k % 2 ? 1 : -1, x = -L2 + ((k * 0.618034) % 1) * PATCH.len, t = (k + 0.5) / N, y = 0.16 + (H - 0.14) * t, w = [0, 0, 0.27, 0.32, 0.38][st] * (0.85 + g.r() * 0.3);
      g.leaf([x, y, s * 0.04], s * 1.57 + jit(g, 0.7), 0.15, w * 1.15, w, 1.0, mul(mix(C.cuc, C.cuc2, 0.15 + t * 0.55 + g.r() * 0.3), 0.6 + t * 0.46 + jit(g, 0.1)), { at: 0.5, lo: 0.72 });
    }
    if (st === 3) for (let k = 0; k < 8; k++) g.bloom([-0.88 + k * 0.25, 0.38 + (k * 5 % 8) * 0.08, (k % 2 ? 1 : -1) * 0.31], 0.08, C.yellow, C.petal2, k, k % 2 ? 1 : -1);
    if (st === 4) for (let k = 0; k < 7; k++) { const s = k % 2 ? 1 : -1; g.hang([-0.86 + k * 0.287, 0.5 + (k * 3 % 7) * 0.075, s * 0.41], 0.066, s, CUKE, C.cucF, { stripe: C.cucT }); }
  },
  pepper(g, st) {
    g.mound(0.1, 0.5, 0.8, C.soil, C.soilTop, false);
    if (st === 1) { each(4, (i, x) => { sprout(g, x, 0, 0.1, 0.13, C.sprout); sprout(g, x, 0.02, 0.14, 0.09, C.sprout2); }); return; }
    const H = [0, 0, 0.4, 0.6, 0.65][st] - 0.1, w = [0, 0, 0.2, 0.31, 0.32][st], y = 0.1;
    if (st === 2) each(4, (i, x) => g.dome([x, y, 0], w * 0.75, H * 0.8, w * 0.75, 4, C.pep, { lo: 0.2, hi: 0.6, base: 0.5, waist: 0.6, a0: i }));
    else g.hedge(4, w * 1.6, (i) => y + H * (i % 2 ? 0.84 : 0.55), mul(C.pep, 0.22), mul(C.pep, 0.6), { y0: y - 0.02 });
    const nl = [0, 0, 11, 14, 8][st];
    each(4, (i, x) => {
      const a = g.r() * TAU;
      for (let k = 0; k < nl; k++) { const t = (k + 0.5) / nl, b = st < 4 ? a + k * GA : (k % 2 ? 1.57 : -1.57) + jit(g, 1.2), q = w * 0.62 * (1 - t * 0.75); g.leaf([x + (st < 4 ? Math.cos(b) * q : ((k * 0.618) % 1 - 0.5) * 0.46), y + H * (0.34 + t * 0.52), Math.sin(b) * q], b, 0.35 + t * 0.45, w * (st === 4 ? 1.2 : 1), w * (st === 4 ? 0.85 : 0.68), 0.85, mul(mix(C.pep, C.pep2, 0.2 + t * 0.6 + g.r() * 0.25), (0.7 + t * 0.44) * (0.88 + g.r() * 0.24)), { at: 0.55 }); }
      if (st === 3) for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; g.bloom([x + s * 0.1, y + H * 0.8, s * w * 0.75], 0.065, C.white, null, i, s); }
      if (st === 4) for (let k = 0; k < 2; k++) { const s = k ? 1 : -1, c = [C.pRed, C.pYel, C.pOrg][(i * 2 + k) % 3]; bell(g, [x + s * 0.1, y + H * 0.56, s * (w + 0.11)], 0.095, c); }
    });
  },
  strawberry(g, st) {
    g.mound(0.13, 0.6, 0.95, C.straw, C.straw2, false);
    if (st < 4) { // קש פזור על המדרון
      g.fix = true;
      const Y = (z) => 0.137 - Math.max(0, Math.abs(z) - 0.3) * 0.97;
      for (let k = 0; k < 6; k++) { const s = k % 2 ? 1 : -1, x = -0.92 + k * 0.32, z = s * (0.33 + (k % 3) * 0.045), u = z + s * 0.035; g.tri([x, Y(z), z], [x + 0.3, Y(u), u], [x + 0.02, Y(u + s * 0.02), u + s * 0.02], UP, UP, UP, mul(C.straw2, 1.4), mul(C.straw2, 1.3), mul(C.straw2, 1.3)); }
      g.fix = false;
    }
    const y = 0.115;
    if (st === 1) { each(7, (i, x) => sprout(g, x, i % 2 ? 0.12 : -0.12, y, 0.1, C.sprout)); return; }
    const n = [0, 0, 7, 7, 7][st], w = [0, 0, 0.2, 0.29, 0.32][st], nl = [0, 0, 8, 8, 5][st], el = [0, 0, 0.45, 0.55, 0.6][st];
    each(n, (i, x) => {
      const s = i % 2 ? 1 : -1, z = s * 0.1, a = g.r() * TAU;
      for (let k = 0; k < nl; k++) { const t = k / nl, b = a + k * GA; g.leaf([x, y, z], b, el + t * 0.65, w * (1.08 - t * 0.2), w * 0.72, 0.95, mul(mix(C.str, C.str2, 0.1 + t * 0.7 + g.r() * 0.25), (0.66 + t * 0.46) * (0.88 + g.r() * 0.24)), { lo: 0.35, at: 0.62 }); }
      if (st === 3) g.bloom([x + 0.06, y + 0.17, z + s * 0.17], 0.065, C.white, C.yellow, i, s);
    });
    if (st === 4) each(10, (i, x) => { const s = i % 2 ? 1 : -1; berry(g, [x + jit(g, 0.04), y + (i % 3 ? 0.085 : 0.05), s * (i % 3 ? 0.33 : 0.4)], 0.062 + g.r() * 0.008); });
  },
  melon(g, st) {
    if (st === 1) { each(5, (i, x) => { sprout(g, x, jit(g, 0.06), 0, 0.15, C.sprout); if (i % 2) sprout(g, x + 0.1, jit(g, 0.1), 0, 0.1, C.sprout2); }); return; }
    const w = [0, 0, 0.42, 0.74, 0.74][st], H = [0, 0, 0.16, 0.24, 0.22][st], N = [0, 0, 46, 60, 31][st];
    mat(g, 4, w * 0.8, H * 0.32, mul(C.mel, 0.2), mul(C.mel, 0.34));
    for (let k = 0; k < N; k++) {
      const x = -L2 + (k + 0.5) / N * PATCH.len, z = (((k * 0.618034) % 1) - 0.5) * 1.9 * w, e = 1 - Math.abs(z) / w, L = [0, 0, 0.22, 0.27, 0.31][st] * (0.85 + g.r() * 0.3);
      g.leaf([x, H * 0.12, z], g.r() * TAU, 0.6 + e * 0.25, L, L * 0.92, 0.85, mul(mix(C.mel, C.mel2, g.r()), 0.66 + e * 0.2 + g.r() * 0.3), { at: 0.58 });
    }
    if (st === 3) for (let k = 0; k < 7; k++) g.bloom([-0.85 + k * 0.28, H * 0.92, (((k * 0.7) % 1) - 0.5) * 1.1], 0.085, C.yellow, C.petal2, k, k % 2 ? 0.5 : -0.5);
    if (st === 4) for (const [x, z, r] of MELONS) g.ball([x, r * 0.5, z], r, r * 0.98, 8, C.melon, C.melon2);
  },
  potato(g, st) {
    g.mound(0.15, 0.28, 0.8, C.soil, C.soilTop, false);
    const y = 0.14;
    if (st === 1) { each(5, (i, x) => { sprout(g, x, 0, y, 0.1, C.sprout2); sprout(g, x + 0.03, 0.03, y, 0.08, C.sprout); }); return; }
    const H = [0, 0, 0.36, 0.5, 0.46][st] - 0.14, w = [0, 0, 0.21, 0.32, 0.31][st], yel = st === 4 ? 0.68 : 0;
    if (st === 4) g.hedge(4, w * 1.1, (i) => y + H * (i % 2 ? 0.7 : 0.4), mul(C.pot, 0.3), mul(mix(C.pot, C.potY, 0.5), 0.6), { y0: y });
    const c1 = mix(C.pot, C.potY, yel), c2 = mix(C.pot2, C.potY, yel);
    each(4, (i, x) => {
      const a = g.r() * TAU, nl = [0, 0, 10, 10, 11][st], f = 0.88 + g.r() * 0.24; if (st < 4) g.dome([x, y - 0.03, 0], w * 0.75, H * 0.9, w * 0.72, 4, c1, { lo: 0.24, base: 0.65, waist: 0.5, hi: 0.7, a0: a });
      for (let k = 0; k < nl; k++) { const t = (k + 0.5) / nl, b = a + k * GA, q = w * 0.55 * (1 - t * 0.7); g.leaf([x + Math.cos(b) * q, y + H * (0.25 + t * 0.6), Math.sin(b) * q], b, 0.5 - yel * 0.5, w * 0.95, w * 0.68, 0.85, mul(mix(c1, c2, 0.2 + t * 0.7), f * (0.74 + t * 0.42) * (0.88 + g.r() * 0.24))); }
      if (st === 3) for (let k = 0; k < 2; k++) g.bloom([x + (k ? 0.12 : -0.08), y + H * 1.0, k ? 0.13 : -0.13], 0.075, i % 2 ? C.lilac : C.white, C.yellow, k + i, k ? 1 : -1);
    });
    if (st === 4) for (let k = 0; k < 8; k++) { const s = k % 2 ? 1 : -1; g.fix = true; g.fruit([-0.86 + k * 0.245 + jit(g, 0.04), 0.045 + (k % 3) * 0.012, s * (0.35 - (k % 3) * 0.02)], 0.082 + g.r() * 0.02, 0.07, 0, 5, C.potT, { dn: false, eq: 0.88, a0: k }); g.fix = false; }
  },
  onion(g, st) {
    g.mound(0.05, 0.5, 0.68, C.soil, C.soilTop, false);
    const y = 0.045;
    if (st === 1) { each(14, (i, x) => { const z = i % 2 ? 0.13 : -0.13; for (let k = 0; k < 3; k++) { const b = g.r() * TAU; g.blade([x, y, z], b, 0.028, [x + Math.cos(b) * 0.05, y + 0.12 + g.r() * 0.06, z + Math.sin(b) * 0.05], mul(C.oni, 0.7), C.sprout); } }); return; }
    const H = [0, 0, 0.27, 0.45, 0.3][st], n = st === 4 ? 12 : 14;
    each(n, (i, x0) => {
      const s = i % 2 ? 1 : -1, x = x0 + jit(g, 0.02), z = s * 0.14, a = g.r() * TAU, f = 0.88 + g.r() * 0.24;
      if (st < 4) {
        const nb = st === 2 ? 8 : 7;
        if (st === 3) g.fruit([x, y + 0.005, z], 0.036, 0.05, 0, 3, C.bulb2, { dn: false });
        for (let k = 0; k < nb; k++) { const b = a + k * GA, o = 0.05 + (k / nb) * (st === 2 ? 0.07 : 0.13); g.blade([x, y, z], b + 1.57, st === 2 ? 0.04 : 0.05, [x + Math.cos(b) * o, y + (H - y) * (1 - (k / nb) * 0.4), z + Math.sin(b) * o], mul(C.oni, 0.6 * f), mul(mix(C.oni2, C.oni, k / nb), 1.1 * f)); }
        return;
      }
      g.fruit([x, y + 0.04, z], 0.085, 0.082, 0.045, 5, i % 3 ? C.bulb : C.bulb2, { dn: false, top: C.bulb2, eq: 0.85 });
      // עלים שנפלו הצידה
      for (let k = 0; k < 3; k++) { const b = s * 1.57 + jit(g, 1.1), l = 0.24 + g.r() * 0.1; g.leaf([x, y + 0.13, z], b, 0.5 - k * 0.1, l, 0.055, 1.25, mul(mix(C.oni2, C.oniY, 0.35 + g.r() * 0.6), f), { lo: 0.8 }); }
    });
  },
  veg(g, st) {
    g.mound(0.1, 0.62, 0.86, C.soil, C.soilTop, false);
    const y = 0.095;
    if (st === 1) { each(8, (i, x) => { const z = i % 2 ? 0.19 : -0.19; if (i % 4 < 2) sprout(g, x, z, y, 0.09, C.let); else sprout(g, x, z, y, 0.12, C.car2, true); }); return; }
    const k0 = [0, 0, 0.5, 0.74, 1][st];
    each(8, (i, x) => {
      const z = i % 2 ? 0.19 : -0.19, a = g.r() * TAU;
      if (i % 4 < 2) { // חסה: שושנת עלים
        const nl = 9, R = 0.27 * k0;
        for (let k = 0; k < nl; k++) { const t = k / nl; g.leaf([x, y, z], a + k * GA, 0.35 + t * 1.0, R * (1.1 - t * 0.2), R * (1.05 - t * 0.35), -0.35 + t * 0.5, mul(mix(C.let, C.let2, t), (0.8 + t * 0.3) * (0.92 + g.r() * 0.16)), { lo: 0.45, at: 0.6 }); }
      } else { // גזר: נוצות עלים, ובשלב 4 כתפיים כתומות
        const nb = st === 4 ? 7 : 9, H = 0.26 * k0;
        if (st === 4) g.fruit([x, y + 0.035, z], 0.062, 0.03, 0, 4, C.carrot, { dn: false, eq: 1.1, top: C.carrot });
        for (let k = 0; k < nb; k++) { const t = k / nb; g.leaf([x, y + 0.03, z], a + k * GA, 1.25 - t * 0.55, H * (1.1 - t * 0.1), 0.115, 0.7, mul(mix(C.car2, C.car, t), 0.85 + g.r() * 0.3), { lo: 0.55, at: 0.62 }); }
      }
    });
  },
};

const MELONS = [[-0.66, 0.38, 0.165], [0.04, -0.4, 0.16], [0.66, 0.34, 0.17]];
// שדה צפוף (חיטה): משטח גלי בגובה h שיורד מעט אל שולי השורה, ודפנות כהות עד הקרקע; דופן הקצה מעט פנימה, שלא תבצבץ בתפר בין טלאים. ‏2·nx·nz + 8 משולשים
function canopy(g, nx, nz, h, amp, w, c0, c1, dip = 0.72) {
  const P = [], K = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    // הקצוות (גם בין שורות) באותו גובה — הטלאים נפגשים בלי חריצים, גם בסיבוב
    const edge = j === 0 || j === nz, q = i % nx === 0 ? 0.5 : ((i * 5 + j * 3) % 4) / 3;
    P.push([-L2 + i / nx * PATCH.len, edge ? h * dip : h + (q - 0.5) * 2 * amp, (j / nz - 0.5) * w]); K.push(mul(c1, (edge ? 0.5 : 0.84) + q * 0.32));
  }
  const at = (i, j) => j * (nx + 1) + i;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), n = norm([0, 1, ((j + 0.5) / nz - 0.5) * 0.8]);
    if ((i + j) % 2) { g.tri(P[a], P[b], P[c], n, n, n, K[a], K[b], K[c]); g.tri(P[a], P[c], P[d], n, n, n, K[a], K[c], K[d]); } else { g.tri(P[a], P[b], P[d], n, n, n, K[a], K[b], K[d]); g.tri(P[b], P[c], P[d], n, n, n, K[b], K[c], K[d]); }
  }
  for (const j of [0, nz]) { const a = P[at(0, j)], b = P[at(nx, j)], n = norm([0, 0.8, j ? 0.6 : -0.6]); g.quad([a[0], -0.05, a[2]], [b[0], -0.05, b[2]], b, a, n, c0, c0, mul(K[at(nx, j)], 0.8), mul(K[at(0, j)], 0.8)); }
  for (const i of [0, nx]) { const e = (q) => [q[0] * 0.985, q[1] - 0.012, q[2] * 0.8], a = e(P[at(i, 0)]), b = e(P[at(i, nz)]), n = norm([i ? 0.6 : -0.6, 0.8, 0]); g.quad([a[0], -0.05, a[2]], [b[0], -0.05, b[2]], b, a, n, c0, c0, mul(K[at(i, nz)], 0.8), mul(K[at(i, 0)], 0.8)); }
}
// משטח עלים נמוך (מלון): 4 משולשים למקטע, רכס נמוך
function mat(g, seg, w, h, c0, c1) { g.hedge(seg, w * 2, (i) => h * (0.8 + (i % 2) * 0.4), c0, c1, { y0: 0.01, base: 0.7 }); }

// קלח: גרעינים צהובים (כישור של 3 פאות) שבולט ממעטפת ירוקה
function cob(g, P, s) {
  g.fruit([P[0] + 0.04 * s, P[1] + 0.09, P[2] + 0.05 * s], 0.056, 0.21, 0.12, 3, C.cob, { eq: 1.05, a0: s > 0 ? 0.5 : 3.6 });
  g.blade([P[0] + 0.05 * s, P[1] - 0.09, P[2] + 0.07 * s], 0.2, 0.15, [P[0] + 0.15 * s, P[1] + 0.13, P[2] + 0.1 * s], mul(C.husk, 0.75), C.husk);
}
// ראש חמנית: פונה למזרח ולמעלה. עלי כותרת (k), לב 5, גב ירוק 3
function sunHead(g, P, r, k) {
  const N = norm([0.18 + jit(g, 0.14), 0.62, 0.72 + jit(g, 0.1)]), U = norm([N[2], 0, -N[0]]), V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
  const O = [P[0] + N[0] * 0.06, P[1] + 0.02, P[2] + N[2] * 0.06], at = (a, q, d) => { const u = Math.cos(a) * q, v = Math.sin(a) * q; return [0, 1, 2].map((i) => O[i] + U[i] * u + V[i] * v + N[i] * d); };
  const n = norm([N[0], N[1] + 0.5, N[2]]), ri = r * 0.56;
  for (let i = 0; i < k; i++) { const a = i / k * TAU, d = TAU / k * 0.62, c = i % 2 ? C.petal : mix(C.petal, C.petal2, 0.45); g.tri(at(a - d, ri * 0.92, 0), at(a + d, ri * 0.92, 0), at(a, r * 1.12, i % 2 ? 0.02 : -0.015), n, n, n, mul(C.petal2, 0.8), mul(C.petal2, 0.8), mul(c, 1.12)); }
  const m = at(0, 0, 0.035);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, b = (i + 1) / 5 * TAU; g.tri(at(a, ri * 1.02, 0.015), at(b, ri * 1.02, 0.015), m, n, n, n, C.disc, C.disc, C.disc2); }
  const back = norm([-N[0], 0.5, -N[2]]), q = at(0, 0, -0.07);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, b = (i + 1) / 3 * TAU; g.tri(at(a, ri * 1.25, -0.012), at(b, ri * 1.25, -0.012), q, back, back, back, C.sunBud, C.sunBud, C.sun); }
}
// תות: לב אדום מחודד וכתר ירוק — 6 + 1
function berry(g, P, r) {
  const s = P[2] < 0 ? -1 : 1; g.hang(P, r, s, BERRY, C.berry, { bulge: 0.85 });
  const y = P[1] + r * 0.42, z = P[2] + s * r * 0.12; g.tri([P[0] - r * 1.05, y - r * 0.1, z], [P[0] + r * 1.05, y - r * 0.1, z], [P[0], y + r * 0.75, z - s * r * 0.5], UP, UP, UP, C.cap, C.cap, C.str2);
}
// פלפל: גוף מרובע שמצטמצם למטה, כובע ירוק
function bell(g, P, r, c) {
  const s = P[2] < 0 ? -1 : 1; g.hang(P, r, s, BELL, c, { bulge: 0.95 });
  const y = P[1] + r * 0.62; g.tri([P[0] - r * 0.45, y, P[2]], [P[0] + r * 0.45, y, P[2]], [P[0] + r * 0.1, y + r * 0.75, P[2] - s * r * 0.3], UP, UP, UP, C.pep2, C.pep2, C.cap);
}
// רשת המלפפונים: עמוד, חוט עליון ואמצעי, וחוטים אנכיים. 3 + 4 + 5
function trellis(g) {
  g.fix = true;
  g.stem([0, -0.02, 0], [0, 1.36, 0], 0.028, mul(C.wood, 0.65), C.wood);
  const n = norm([0, 1, 0.3]);
  for (const y of [1.27, 0.7]) g.quad([-L2, y, 0], [L2, y, 0], [L2, y + 0.022, 0], [-L2, y + 0.022, 0], n, C.net, C.net, C.net, C.net);
  for (let i = 0; i < 4; i++) { const x = -0.75 + i * 0.5; g.tri([x - 0.008, 0.06, 0], [x + 0.008, 0.06, 0], [x, 1.28, 0], n, n, n, C.net, C.net, C.net); }
  g.fix = false;
}

// ---- lod1: גדר־עלים או משטח, ועוד כמה כתמי צבע. עד 26 ----
const dot = (g, P, r, col) => { const n = norm([0, 1, P[2] >= 0 ? 0.6 : -0.6]); g.tri([P[0] - r, P[1], P[2]], [P[0] + r, P[1], P[2]], [P[0], P[1] + r * 1.3, P[2]], n, n, n, col, mul(col, 0.9), mul(col, 1.15)); };
const FAR = {
  wheat(g, st) {
    if (st === 1) { each(12, (i, x) => far1(g, x, ((i % 4) - 1.5) * 0.25, 0, 0.17, 0.09, C.sprout)); return; }
    const H = [0, 0, 0.42, 0.82, 0.88][st], c = [0, 0, mix(C.wheatG, C.wheatG2, 0.5), C.wheatG2, mix(C.wheatY, C.ear, 0.45)][st];
    canopy(g, 4, 2, H * 0.9, H * 0.1, 1.0, mul(c, 0.3), mul(c, 0.92), 0.84);
  },
  corn(g, st) {
    if (st === 1) { each(6, (i, x) => { far1(g, x, 0, 0, 0.24, 0.22, C.sprout2); far1(g, x, 0, 0, 0.16, 0.1, C.sprout, 1.57); }); return; }
    const H = [0, 0, 0.9, 1.8, 2.05][st];
    // כל צמח: מניפות עלים גדולות (גזע צר, קצוות רחבים), ציצית וקלח — אותה צללית אוורירית כמו מקרוב
    const w = [0, 0, 0.4, 0.48, 0.48][st];
    each(st === 2 ? 6 : 5, (i, x) => {
      const a = jit(g, 0.5) + (i % 2) * 1.2, ca = Math.cos(a) * w, sa = Math.sin(a) * w, f = 0.85 + g.r() * 0.3, c = mix(C.corn, C.corn2, 0.55), n = norm([0, 1, 0.25]);
      const lo = st === 4 ? mix(c, C.cornDry, 0.6) : c;
      g.tri([x, 0, 0], [x - ca, H * 0.5, -sa], [x + ca * 0.7, H * 0.62, sa * 0.7], n, n, n, mul(lo, 0.35 * f), mul(lo, 0.85 * f), mul(c, f));
      g.tri([x, H * 0.2, 0], [x + sa, H * 0.62, -ca], [x - sa * 0.8, H * 0.76, ca * 0.8], n, n, n, mul(c, 0.4 * f), mul(c, 0.9 * f), mul(c, 1.05 * f));
      g.tri([x, H * 0.42, 0], [x + ca * 0.7, H * 0.84, -sa * 0.7], [x - ca * 0.7, H * (st === 2 ? 1 : 0.88), sa * 0.7], n, n, n, mul(c, 0.55 * f), mul(c, 1.05 * f), mul(c, 1.15 * f));
      if (st >= 3) g.blade([x, H * 0.84, 0], a, 0.11, [x + 0.04, H, 0.02], mul(C.silk, 0.8), mul(st === 4 ? C.silk : C.straw2, 1.1));
      if (st === 4) dot(g, [x, 0.92, (i % 2 ? 1 : -1) * 0.12], 0.1, C.cob);
    });
  },
  sunflower(g, st) {
    if (st === 1) { each(6, (i, x) => far1(g, x, 0, 0, 0.13, 0.26, C.sprout)); return; }
    const H = [0, 0, 0.72, 1.45, 1.42][st];
    if (st < 4) { g.hedge(st === 2 ? 6 : 5, [0, 0, 0.6, 0.74][st], (i) => H * (i % 2 ? 0.7 : 0.96), mul(C.sun, 0.22), mix(C.sun, C.corn2, 0.4), { base: 0.6 }); if (st === 3) each(6, (i, x) => dot(g, [x, 1.36, 0], 0.075, mix(C.sunBud, C.petal, 0.5))); return; }
    g.hedge(2, 0.72, (i) => H * (i % 2 ? 0.9 : 0.98), mul(C.sun, 0.2), mul(C.sun, 0.85), { base: 0.55 });
    each(6, (i, x) => {
      const y = 1.58 + (i % 3) * 0.03, z = 0.06, r = 0.2, n = norm([0.2, 0.9, 0.5]), a = [x - r, y, z], b = [x + r, y, z], t = [x, y + r * 0.8, z - r * 0.62], d = [x, y - r * 0.8, z + r * 0.62];
      g.tri(a, b, t, n, n, n, C.petal, C.petal, C.petal); g.tri(a, b, d, n, n, n, C.petal, C.petal, C.petal);
      g.tri([x - 0.1, y + 0.0, z + 0.05], [x + 0.1, y + 0.0, z + 0.05], [x, y + 0.1, z - 0.02], n, n, n, C.disc, C.disc, C.disc2);
    });
  },
  tomato(g, st) {
    if (st === 1) { each(4, (i, x) => { far1(g, x, 0, 0.09, 0.15, 0.24, C.sprout); far1(g, x, 0.05, 0.08, 0.54, 0.025, C.wood); }); farMound(g, 0.09, 0.62); return; }
    const H = [0, 0, 0.6, 1.08, 1.32][st];
    g.hedge(4, [0, 0, 0.36, 0.72, 0.74][st], (i) => H * (i % 2 ? 0.98 : 0.8), mul(C.tom, 0.24), mix(C.tom, C.tom2, 0.65), { base: 0.6 });
    each(4, (i, x) => far1(g, x, 0.02, H * 0.8, 1.42 - H * 0.8, 0.03, C.wood));
    if (st === 3) each(6, (i, x) => dot(g, [x, 0.5 + (i % 3) * 0.2, (i % 2 ? 1 : -1) * 0.28], 0.045, C.yellow));
    if (st === 4) each(6, (i, x) => dot(g, [x, 0.4 + (i * 2 % 3) * 0.22, (i % 2 ? 1 : -1) * 0.36], 0.11, C.red));
  },
  cucumber(g, st) {
    if (st === 1) { farMound(g, 0.09, 0.62); each(5, (i, x) => far1(g, x, 0, 0.09, 0.14, 0.22, C.sprout)); farWire(g); return; }
    const H = [0, 0, 0.55, 1.0, 1.26][st];
    g.hedge(4, [0, 0, 0.42, 0.5, 0.5][st], (i) => H * (i % 2 ? 0.86 : 0.98), mul(C.cuc, 0.24), mix(C.cuc, C.cuc2, 0.6), { base: 0.7 });
    farWire(g);
    if (st >= 3) each(6, (i, x) => { const z = (i % 2 ? 1 : -1) * 0.2, y = 0.42 + (i * 2 % 3) * 0.22; if (st === 3) dot(g, [x, y, z], 0.055, C.yellow); else g.blade([x, y + 0.24, z], 0, 0.08, [x, y, z], C.cucT, C.cucF); });
  },
  pepper(g, st) {
    if (st === 1) { farMound(g, 0.1, 0.7); each(4, (i, x) => { far1(g, x, 0, 0.1, 0.13, 0.22, C.sprout); far1(g, x, 0, 0.1, 0.13, 0.12, C.sprout2, 1.57); }); return; }
    const H = [0, 0, 0.4, 0.63, 0.67][st];
    g.hedge(4, [0, 0, 0.3, 0.7, 0.72][st], (i) => H * (i % 2 ? 0.98 : 0.8), mul(C.pep, 0.26), mix(C.pep, C.pep2, 0.6), { base: 0.6 });
    if (st === 3) each(6, (i, x) => dot(g, [x, 0.5, (i % 2 ? 1 : -1) * 0.14], 0.045, C.white));
    if (st === 4) each(8, (i, x) => { const z = (i % 2 ? 1 : -1) * 0.29; g.blade([x, 0.46, z], 0, 0.15, [x, 0.26, z * 1.05], [C.pRed, C.pYel, C.pOrg][i % 3], [C.pRed, C.pYel, C.pOrg][i % 3]); });
  },
  strawberry(g, st) {
    farMound(g, 0.13, 1.0, mul(C.straw, 0.8), C.straw2);
    if (st === 1) { each(6, (i, x) => far1(g, x, i % 2 ? 0.11 : -0.11, 0.12, 0.09, 0.18, C.sprout)); return; }
    const H = [0, 0, 0.26, 0.31, 0.32][st];
    g.hedge(3, [0, 0, 0.25, 0.42, 0.48][st], (i) => H * (i % 2 ? 1 : 0.88), mul(C.str, 0.36), mix(C.str, C.str2, 0.7), { y0: 0.11, base: 0.7 });
    if (st === 3) each(9, (i, x) => dot(g, [x, 0.23, (i % 2 ? 1 : -1) * 0.2], 0.05, C.white));
    if (st === 4) each(10, (i, x) => { const z = (i % 2 ? 1 : -1) * 0.36; g.blade([x, 0.2, z], 0, 0.1, [x, 0.09, z * 1.06], C.berry, mul(C.berry, 0.9)); });
  },
  melon(g, st) {
    if (st === 1) { each(5, (i, x) => { far1(g, x, 0, 0, 0.13, 0.24, C.sprout); far1(g, x + 0.05, 0, 0, 0.12, 0.14, C.sprout2, 1.57); }); return; }
    const H = [0, 0, 0.15, 0.22, 0.2][st];
    g.hedge(4, [0, 0, 0.8, 1.5, 1.5][st], (i) => H * (i % 2 ? 1 : 0.7), mul(C.mel, 0.4), mix(C.mel, C.mel2, 0.55), { y0: 0.03, base: 0.95, jag: 0.1 });
    if (st === 3) each(7, (i, x) => dot(g, [x, 0.17, (((i * 0.7) % 1) - 0.5) * 1.0], 0.055, C.yellow));
    if (st === 4) for (const [x, z, r] of MELONS.slice(0, 3)) g.fruit([x, r * 0.55, z], r * 1.15, r * 0.8, 0, 3, C.melon, { dn: false, a0: 0.52 });
  },
  potato(g, st) {
    farMound(g, 0.15, 0.62);
    if (st === 1) { each(5, (i, x) => { far1(g, x, 0, 0.14, 0.1, 0.2, C.sprout); far1(g, x, 0, 0.14, 0.09, 0.12, C.sprout2, 1.57); }); return; }
    const H = [0, 0, 0.35, 0.48, 0.44][st], y = st === 4 ? 0.62 : 0, c = mix(mix(C.pot, C.pot2, 0.6), C.potY, y);
    g.hedge(4, [0, 0, 0.4, 0.66, 0.66][st], (i) => H * (i % 2 ? 1 : 0.84), mul(c, 0.28), c, { y0: 0.1, base: 0.65 });
    if (st === 3) each(6, (i, x) => dot(g, [x, 0.43, (i % 2 ? 1 : -1) * 0.1], 0.055, i % 2 ? C.lilac : C.white));
    if (st === 4) each(5, (i, x) => dot(g, [x, 0.07, (i % 2 ? 1 : -1) * 0.33], 0.075, C.potT));
  },
  onion(g, st) {
    farMound(g, 0.05, 0.6);
    if (st === 1) { each(14, (i, x) => far1(g, x, i % 2 ? 0.13 : -0.13, 0.045, 0.14, 0.05, C.sprout)); return; }
    const H = [0, 0, 0.25, 0.42][st];
    if (st < 4) { each(11, (i, x) => { const z = i % 2 ? 0.14 : -0.14; far1(g, x, z, 0.045, H, st === 2 ? 0.13 : 0.17, C.oni2, jit(g, 0.5)); far1(g, x + 0.05, z, 0.045, H * 0.85, 0.12, C.oni, 1.2); }); return; }
    each(11, (i, x) => { const s = i % 2 ? 1 : -1, z = s * 0.14; dot(g, [x, 0.05, z], 0.1, i % 3 ? C.bulb : C.bulb2); g.leaf([x, 0.2, z], s * 1.4, 0.2, 0.34, 0.17, 0.9, mix(C.oni2, C.oniY, 0.6), { lo: 0.8 }); g.p.length -= 9; g.n.length -= 9; g.c.length -= 9; g.s.length -= 3; });
  },
  veg(g, st) {
    farMound(g, 0.1, 0.8);
    if (st === 1) { each(8, (i, x) => { far1(g, x, i % 2 ? 0.19 : -0.19, 0.095, 0.13, 0.13, i % 4 < 2 ? C.let : C.car2); far1(g, x, i % 2 ? 0.19 : -0.19, 0.095, 0.08, 0.08, i % 4 < 2 ? C.let : C.car2, 1.57); }); return; }
    const k = [0, 0, 0.5, 0.74, 1][st];
    each(8, (i, x) => {
      const z = i % 2 ? 0.19 : -0.19;
      if (i % 4 < 2) g.fruit([x, 0.14, z], 0.25 * k, 0.14 * k, 0, 4, C.let, { dn: false, top: C.let2, a0: 0.5 + i, eq: 0.9 });
      else far1(g, x, z, 0.09, 0.27 * k, 0.32 * k, i % 4 === 2 ? C.car2 : C.car, i);
    });
  },
};
// צמח קטן מרחוק: משולש אחד שנפתח למעלה, או עומד (w קטן)
function far1(g, x, z, y, h, w, col, yaw = 0) {
  const cx = Math.cos(yaw) * w / 2, cz = Math.sin(yaw) * w / 2, n = norm([0, 1, 0.25]);
  if (w > 0.1) g.tri([x, y, z], [x - cx, y + h, z - cz], [x + cx, y + h * 0.85, z + cz], n, n, n, mul(col, 0.6), mul(col, 1.05), col);
  else g.tri([x - cx, y, z - cz], [x + cx, y, z + cz], [x, y + h, z], n, n, n, mul(col, 0.7), mul(col, 0.7), col);
}
// תלולית מרחוק: שני מדרונות שנפגשים — 4
function farMound(g, h, w, c0 = C.soil, c1 = C.soilTop) { g.fix = true; for (const s of [-1, 1]) g.quad([-L2, -0.04, s * w / 2], [L2, -0.04, s * w / 2], [L2, h, 0], [-L2, h, 0], norm([0, 1, s * 0.4]), c0, c0, c1, c1); g.fix = false; }
function farWire(g) { g.fix = true; const n = norm([0, 1, 0.3]); g.tri([-L2, 1.26, 0], [L2, 1.26, 0], [0, 1.31, 0], n, n, n, C.net, C.net, C.net); g.tri([-0.03, 0, 0], [0.03, 0, 0], [0, 1.36, 0], n, n, n, C.wood, C.wood, C.wood); g.fix = false; }

const HEIGHT = { wheat: [0.18, 0.45, 0.8, 0.9], corn: [0.28, 0.95, 1.85, 2.1], sunflower: [0.2, 0.75, 1.5, 1.8], tomato: [1.4, 1.4, 1.4, 1.4], cucumber: [1.3, 1.3, 1.3, 1.3], pepper: [0.25, 0.42, 0.66, 0.7], strawberry: [0.24, 0.27, 0.32, 0.33], melon: [0.16, 0.18, 0.26, 0.26], potato: [0.26, 0.36, 0.5, 0.46], onion: [0.2, 0.27, 0.45, 0.3], veg: [0.22, 0.26, 0.34, 0.36] };
const SWAY = { wheat: 1, corn: 0.8, sunflower: 0.55, tomato: 0.25, cucumber: 0.2, pepper: 0.25, strawberry: 0.2, melon: 0.12, potato: 0.3, onion: 0.45, veg: 0.2 };
// איזון צבע של lod1: מדוד מצילומי ‎--cam far מול lod0 (node tests/farm/crops_shots.mjs --gain), כדי שהמעבר לא יקפוץ. שורה לכל שלב: r,g,b
const GAIN = {
  wheat: [[0.72, 0.99, 0.87], [0.88, 0.87, 1.06], [1.02, 0.86, 1.02], [0.8, 0.95, 1.3]],
  corn: [[1.3, 0.69, 1.07], [1.14, 0.97, 1.18], [0.96, 0.86, 1.05], [1.3, 0.99, 1.25]],
  sunflower: [[0.74, 0.56, 0.77], [0.97, 0.72, 1.06], [0.92, 0.75, 1.11], [1.04, 0.87, 1.3]],
  onion: [[0.94, 0.79, 1.05], [1.07, 0.77, 0.8], [0.83, 0.79, 0.77], [1.3, 1.3, 1.3]],
  potato: [[0.74, 0.55, 0.62], [1.2, 0.68, 0.95], [1.3, 0.77, 1.3], [0.78, 0.79, 1.05]],
  melon: [[0.86, 0.6, 0.84], [0.99, 0.92, 0.99], [1.03, 0.83, 0.89], [0.92, 0.73, 0.74]],
  veg: [[1.26, 0.55, 0.97], [0.84, 1.26, 0.88], [0.92, 1.24, 0.89], [1.11, 1.11, 0.97]],
  tomato: [[0.78, 0.63, 0.8], [1.28, 0.72, 0.92], [1, 0.65, 0.78], [0.91, 0.59, 0.67]],
  cucumber: [[1.3, 1.09, 1.3], [1.13, 0.71, 1.3], [0.97, 0.68, 0.85], [0.81, 0.63, 0.76]],
  pepper: [[0.8, 0.6, 0.77], [1.3, 0.71, 1.08], [1.3, 0.78, 1.09], [1.3, 0.72, 0.81]],
  strawberry: [[1.3, 1.09, 1.3], [1.3, 1.3, 1.3], [1.3, 1.01, 1.3], [1.3, 0.77, 1.07]],
};
export const CROP_IDS = Object.keys(CROP_ROWS);

export function cropGeo(crop, stage, lod = 0) {
  const k = CROP_IDS.indexOf(crop);
  if (k < 0) throw new Error('גידול לא מוכר: ' + crop);
  const st = Math.min(4, Math.max(1, stage | 0));
  const g = new Geo(1000 + k * 97 + st * 13, HEIGHT[crop][st - 1], SWAY[crop]);
  if (lod && GAIN[crop]) g.gain = GAIN[crop][st - 1];
  (lod ? FAR : BUILD)[crop](g, st);
  return g.out();
}
