// מטוס הקרב של בסיס הגבעה (r9-base) — הגאומטריה בלבד: גוף עם קו שבור לאורך הצד, כונסים אלכסוניים, כנף טרפז, זנבות נטויים ופייה אחת.
// ההשראה לצורה בלבד: בלי שמות וסמלים אמיתיים. ערכת הבנייה של air/models_shop_kit.js; החרטום ל-‎-Z, ‏y=0 בתחתית הגלגלים.
import { Part, SIDE, TOP, FRONT, skin, curve, body, wing, lathe, tube, box, wheel, round, screen } from '../air/models_shop_kit.js';
const { PI, sin, cos, abs, pow, sign, max, min } = Math;
const lerp = (a, b, t) => a + (b - a) * t;

// חתכי הגוף: z, גב, קו הצד, חצי רוחב, בטן, מעריך עליון, מעריך תחתון
const K = [
  [-7.62, 1.95, 1.9, 0.03, 1.85, 2, 2], [-7.54, 2.03, 1.9, 0.15, 1.76, 1.9, 2], [-7.25, 2.17, 1.9, 0.33, 1.61, 1.8, 2], [-6.7, 2.34, 1.91, 0.53, 1.47, 1.75, 2.1], [-5.9, 2.51, 1.94, 0.72, 1.36, 1.75, 2.3], [-5.1, 2.63, 1.97, 0.87, 1.28, 1.8, 2.6],
  [-4.2, 2.72, 2.0, 0.98, 1.215, 1.9, 3], [-3.2, 2.8, 2.04, 1.12, 1.16, 2, 3.6], [-2.2, 2.86, 2.08, 1.42, 1.12, 2.1, 4], [-1, 2.88, 2.12, 1.72, 1.1, 2.3, 4.4], [1, 2.85, 2.14, 1.8, 1.12, 2.4, 4.4], [2.6, 2.78, 2.14, 1.74, 1.2, 2.4, 4], [4.2, 2.68, 2.12, 1.5, 1.34, 2.3, 3.2], [5.3, 2.6, 2.06, 1.1, 1.46, 2.1, 2.4], [5.95, 2.56, 2.0, 0.76, 1.47, 2, 2],
];
const F = [1, 2, 3, 4, 5, 6].map((k) => curve(K.map((r) => r[0]), K.map((r) => r[k])));
const st = (z) => { const [T, C, W, B, nu, nl] = F.map((f) => f(z)); return { T, C, W, B, nu, nl }; };
const yUp = (s, x) => s.C + (s.T - s.C) * pow(max(0, 1 - pow(min(1, abs(x) / s.W), s.nu)), 1 / s.nu);
const yLo = (s, x) => s.C - (s.C - s.B) * pow(max(0, 1 - pow(min(1, abs(x) / s.W), s.nl)), 1 / s.nl);
function hullPart() {
  const zs = []; for (const [a, b, n] of [[-7.62, -7.2, 7], [-7.2, -5, 9], [-5, -2, 13], [-2, 3, 12], [3, 5.95, 9]]) for (let i = 0; i < n; i++) zs.push(lerp(a, b, i / n)); zs.push(5.95);
  const S = zs.map(st), N = 18, half = (fn, e) => zs.map((z, i) => Array.from({ length: N + 1 }, (_, j) => { const t = (j / N) * PI, x = -cos(t), u = sign(x) * pow(abs(x), e(S[i])) * S[i].W; return [u, fn(S[i], u), z]; }));
  const up = skin(half(yUp, () => 0.9), { wrap: false, ctr: (i) => [0, S[i].C - 0.4, zs[i]] }), lo = skin(half(yLo, () => 0.75), { wrap: false, ctr: (i) => [0, S[i].C + 0.4, zs[i]] });
  return { up, lo };
}
/** לוח שטוח: משולשים עם נורמל אחד, החוצה מ-c */
export function facet(P, pts, c, tag) {
  const a = pts[0], b = pts[1], d = pts[2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((q) => q / l);
  if (n[0] * (a[0] - c[0]) + n[1] * (a[1] - c[1]) + n[2] * (a[2] - c[2]) < 0) n = n.map((q) => -q);
  for (let i = 1; i + 1 < pts.length; i++) P.tri([...a, ...n], [...pts[i], ...n], [...pts[i + 1], ...n], tag); return P;
}
/** טבעת מצולעים לאורך (לופט עם פאות שטוחות) */
export function faceted(rings, tag = 'paint', { closed = true } = {}) {
  const P = new Part(), n = rings[0].length;
  for (let i = 0; i + 1 < rings.length; i++) { const A = rings[i], B = rings[i + 1], c = [0, 1, 2].map((k) => [...A, ...B].reduce((s, p) => s + p[k], 0) / (2 * n)); for (let j = 0; j < (closed ? n : n - 1); j++) { const q = (j + 1) % n; facet(P, [A[j], A[q], B[q], B[j]], c, tag); } }
  return P;
}

const CAN = { z0: -5.42, z1: -2.45, hinge: [0, 2.62, -5.42] }; // החופה: ציר מלפנים, נפתחת קדימה ולמעלה
const canW = curve([-5.42, -5.2, -4.7, -4, -3.2, -2.6, -2.45], [0.05, 0.26, 0.43, 0.505, 0.5, 0.4, 0.36]), canT = curve([-5.42, -5.0, -4.4, -3.7, -3.1, -2.45], [2.62, 2.87, 3.14, 3.3, 3.31, 3.2]);
const sill = (z) => yUp(st(z), canW(z)) + 0.012;
function canopy() {
  const n = 15, m = 14, zs = Array.from({ length: n + 1 }, (_, i) => lerp(CAN.z0, CAN.z1, pow(i / n, 0.9)));
  const g = zs.map((z) => { const w = canW(z), T = canT(z), s = sill(z); return Array.from({ length: m + 1 }, (_, j) => { const a = (j / m) * PI, c = cos(a), q = sin(a); return [-w * sign(c) * pow(abs(c), 0.92), s + (T - s) * pow(q, 0.86), z]; }); });
  const p = skin(g, { wrap: false, tag: 'glass', ctr: (i) => [0, sill(zs[i]) - 0.1, zs[i]] });
  // המסגרת: פס תחתון לכל האורך, קשת אחת מלפנים וקשת אחורית
  const frame = new Part(), rim = (s) => zs.map((z) => [s * (canW(z) + 0.006), sill(z) + 0.022, z]);
  for (const s of [-1, 1]) frame.add(tube(rim(s), 0.026, { seg: 5, tag: 'jetEdge', cap: false }));
  for (const [z, r] of [[-4.52, 0.011], [-2.47, 0.03]]) frame.add(tube(Array.from({ length: 13 }, (_, j) => { const a = (j / 12) * PI, w = canW(z) - 0.004, T = canT(z) - 0.004, s = sill(z); return [-w * sign(cos(a)) * pow(abs(cos(a)), 0.92), s + (T - s) * pow(sin(a), 0.86), z]; }), r, { seg: 5, tag: z > -3 ? 'jetEdge' : 'dark', cap: false }));
  return { glass: p, frame };
}

export function jetParts() {
  const H = new Part(), { up, lo } = hullPart();
  // פתח התא: מה שמתחת לחופה יוצא
  const hole = []; for (let i = 0; i <= 10; i++) { const z = lerp(-5.22, -2.56, i / 10); hole.push([canW(z) - 0.035, z]); } const ring = [...hole, ...hole.slice().reverse().map(([x, z]) => [-x, z])];
  // cut דורש מצולע קמור: פרוסות
  for (let i = 0; i < hole.length - 1; i++) { const a = hole[i], b = hole[i + 1]; up.cut([[a[0], a[1]], [b[0], b[1]], [-b[0], b[1]], [-a[0], a[1]]], TOP, 'hole', { from: ['paint'] }); } up.t = up.t.filter((t) => t.tag !== 'hole');
  { // דופן התא: מהשפה אל הרצפה
    const r2 = ring.map(([x, z]) => [x, yUp(st(z), x) + 0.004, z]), n = r2.length; for (let i = 0; i < n; i++) { const a = r2[i], b = r2[(i + 1) % n], nn = [-(a[0] + b[0]), 0, -(a[2] + b[2]) / 2 - 3.9], l = Math.hypot(...nn) || 1, q = nn.map((v) => v / l); H.quad([...a, ...q], [...b, ...q], [b[0] * 0.96, 1.72, b[2], ...q], [a[0] * 0.96, 1.72, a[2], ...q], 'lining'); } }
  const TL = (P, p, w = 0.017, o) => P.line(p, w * 1.25, TOP, 'jetLine', o), SL = (P, p, w = 0.017, o) => P.line(p, w * 1.25, SIDE, 'jetLine', o);
  // קווי הפאנלים: שיניים, כמו בגוף חמקן
  const saw = (z, x0, x1, n, d) => { const o = []; for (let i = 0; i <= n; i++) o.push([lerp(x0, x1, i / n), z + (i % 2 ? d : 0)]); return o; };
  TL(up, saw(-5.86, -0.72, 0.72, 6, -0.16), 0.02); TL(up, saw(-1.9, -1.5, 1.5, 6, 0.2)); TL(up, saw(1.5, -1.8, 1.8, 6, 0.22)); TL(up, saw(4.1, -1.5, 1.5, 6, 0.18)); TL(lo, saw(-5.86, -0.72, 0.72, 6, -0.16), 0.02);
  for (const s of [-1, 1]) { TL(up, [[s * 0.72, -1.7], [s * 0.8, 1.5], [s * 0.66, 4.1]]); TL(up, round([[s * 1.0, -0.7], [s * 1.36, -0.6], [s * 1.36, 0.35], [s * 1.0, 0.25]], 0.04), 0.012, { closed: true }); TL(lo, [[s * 0.12, -3.2], [s * 0.12, 0.9]], 0.014); TL(lo, saw(-3.3, s * 0.12, s * 0.98, 4, 0.14)); TL(lo, saw(0.9, s * 0.12, s * 1.1, 4, 0.16)); TL(lo, [[s * 1.02, -3.2], [s * 1.12, 0.9]], 0.014); }
  // קצה בהיר סביב החרטום
  up.cut([[-1, -7.9], [1, -7.9], [1, -6.62], [0, -6.78], [-1, -6.62]].slice(0, 4).concat([[-1, -6.62]]).filter((_, i) => i !== 3), TOP, 'jetNose', { from: ['paint'] }); lo.cut([[-1, -7.9], [1, -7.9], [1, -6.62], [-1, -6.62]], TOP, 'jetNose', { from: ['paint'] });
  SL(up, [[-7.1, 1.9], [-7.1, 2.6]]); H.add(up.simplify(0.006, 0.004)).add(lo.simplify(0.007, 0.004));
  // גב: מאחורי החופה ועד הזנב
  const spine = body([[-2.62, 0.4, 3.2, 2.5, 2.7, 2.1], [-2.2, 0.5, 3.22, 2.4, 2.72, 2.1], [-1, 0.6, 3.16, 2.4, 2.74, 2.1], [1, 0.62, 3.05, 2.4, 2.72, 2.1], [3, 0.56, 2.9, 2.3, 2.64, 2.1], [5.4, 0.42, 2.66, 2.2, 2.5, 2]], { rings: 18, N: 18, tail: { w: 0.4, t: 0.3, b: 0.3 } });
  spine.cut([[0.09, -1.75], [0.09, -0.75], [-0.09, -0.75], [-0.09, -1.75]], TOP, 'dark', { from: ['paint'] }); spine.line(round([[-0.2, -1.95], [0.2, -1.95], [0.2, -0.6], [-0.2, -0.6]], 0.05), 0.014, TOP, 'jetLine', { closed: true }); for (const z of [0.6, 2.3]) spine.line([[-0.7, z], [0, z + 0.2], [0.7, z]], 0.012, TOP, 'jetLine'); H.add(spine.simplify(0.006, 0.004));
  // כונסי האוויר: פאות שטוחות, שפה משוכה קדימה, ופתח כהה עמוק
  { const R = (q) => q.map(([x, y, z]) => [x, y, z]);
    const lip = R([[0.72, 2.7, -3.0], [1.5, 2.52, -3.32], [1.84, 2.1, -3.62], [1.6, 1.46, -3.3], [0.98, 1.24, -2.98]]), mid = R([[0.86, 2.74, -2.0], [1.52, 2.62, -2.0], [1.92, 2.14, -2.0], [1.68, 1.32, -2.0], [0.95, 1.14, -2.0]]), aft = R([[0.8, 2.78, 0.2], [1.5, 2.66, 0.2], [1.86, 2.16, 0.2], [1.62, 1.24, 0.2], [0.9, 1.1, 0.2]]), end = R([[0.6, 2.7, 2.6], [1.3, 2.62, 2.6], [1.72, 2.14, 2.6], [1.4, 1.3, 2.6], [0.8, 1.2, 2.6]]);
    const c = faceted([lip, mid, aft, end]), cx = 1.37, cy = 2.0, inn = (r, k, dz) => r.map(([x, y, z]) => [lerp(cx, x, k), lerp(cy, y, k), z + dz]);
    c.add(faceted([lip, inn(lip, 0.93, 0.02)], 'jetEdge')); const tun = faceted([inn(lip, 0.93, 0.02), inn(lip, 0.8, 1.3)], 'dark'); for (const t of tun.t) for (const v of [t.a, t.b, t.c]) { v[3] *= -1; v[4] *= -1; v[5] *= -1; } c.add(new Part().add(tun).map((v) => v)); facet(c, inn(lip, 0.8, 1.3), [cx, cy, 5], 'seal');
    // הבליטה שלפני הכונס
    c.add(body([[-4.5, 0.02, 2.1, 1.98, 2.04, 2], [-3.7, 0.12, 2.34, 1.66, 2.0, 2], [-2.9, 0.17, 2.5, 1.5, 2.0, 2]], { rings: 8, N: 12 }).move(0.98, 0, 0));
    c.line([[-1.4, 1.2], [-1.4, 2.7]], 0.012, SIDE, 'jetLine'); c.line([[-0.2, 1.2], [0.1, 1.9], [-0.2, 2.7]], 0.012, SIDE, 'jetLine'); c.line(round([[-2.6, 1.6], [-1.7, 1.6], [-1.7, 1.95], [-2.6, 1.95]], 0.04), 0.012, SIDE, 'jetLine', { closed: true }); H.add(c.both()); }
  // שורש הכנף: מדף דק מהכונס אל הכנף
  { const s = new Part(); const P = [[1.6, -3.0], [1.86, -2.6], [2.02, -1.25], [2.25, -0.42], [1.6, -0.2]]; facet(s, P.map(([x, z]) => [x, 2.235, z]), [1.8, 0, -1], 'paint'); facet(s, P.map(([x, z]) => [x, 2.16, z]), [1.8, 5, -1], 'paint'); for (let i = 0; i < 3; i++) facet(s, [[P[i][0], 2.235, P[i][1]], [P[i + 1][0], 2.235, P[i + 1][1]], [P[i + 1][0], 2.16, P[i + 1][1]], [P[i][0], 2.16, P[i][1]]], [1, 2.2, -1], 'jetEdge'); H.add(s.both()); }
  // כנף
  const w = wing([{ p: [1.4, 2.19, -1.28], c: 6.35, th: 0.05 }, { p: [2.2, 2.19, -0.7], c: 5.62, th: 0.047 }, { p: [3.9, 2.17, 0.5], c: 3.72, th: 0.042 }, { p: [5.3, 2.15, 1.5], c: 2.12, th: 0.04 }], { n: 9, cam: 0.008, tipK: 0.2 });
  const le = (x) => -1.28 + (x - 1.4) * 0.713, te = (x) => 5.07 - (x - 1.4) * 0.372;
  w.cut([[1.9, -3], [5.4, -3], [5.4, le(5.4) + 0.13], [1.9, le(1.9) + 0.2]], TOP, 'jetEdge', { from: ['paint'] }); w.cut([[1.4, te(1.4) - 0.09], [5.4, te(5.4) - 0.07], [5.4, 9], [1.4, 9]], TOP, 'jetEdge', { from: ['paint'] });
  TL(w, [[2.0, te(2) - 1.2], [4.0, te(4) - 0.92], [4.0, te(4)]], 0.02); TL(w, [[4.06, te(4) ], [4.06, te(4) - 0.9], [5.12, te(5.1) - 0.6], [5.12, 5]], 0.02); TL(w, [[2, le(2) + 0.62], [5.2, le(5.2) + 0.36]], 0.016); for (const x of [2.7, 3.7, 4.6]) TL(w, [[x, le(x) + 0.5], [x, te(x) - 0.8]], 0.01); H.add(w.simplify(0.006, 0.004).both());
  // מדף אחורי שנושא את הזנבות
  { const c = faceted([[[1.0, 2.62, 2.4], [1.52, 2.55, 2.4], [1.74, 2.18, 2.4], [1.45, 1.6, 2.4], [0.9, 1.5, 2.4]], [[0.95, 2.56, 5], [1.5, 2.44, 5], [1.7, 2.18, 5], [1.45, 1.86, 5], [0.9, 1.74, 5]], [[1.05, 2.36, 6.7], [1.42, 2.32, 6.75], [1.6, 2.18, 6.8], [1.42, 2.04, 6.75], [1.05, 2.02, 6.7]]]); facet(c, [[1.05, 2.36, 6.7], [1.42, 2.32, 6.75], [1.6, 2.18, 6.8], [1.42, 2.04, 6.75], [1.05, 2.02, 6.7]], [1.3, 2.2, 0], 'jetEdge'); c.line([[4.4, 1], [4.6, 2.1], [4.4, 3]], 0.014, SIDE, 'jetLine'); H.add(c.both()); }
  // הגה גובה: כולו זז
  const tail = wing([{ p: [1.5, 2.17, 4.45], c: 3.05, th: 0.045 }, { p: [3.55, 2.13, 6.05], c: 1.35, th: 0.042 }], { n: 7, cam: 0, tipK: 0.2 }); tail.cut([[1.7, 3], [3.7, 3], [3.7, 6.3], [1.7, 4.76]], TOP, 'jetEdge', { from: ['paint'] }); H.add(tail.simplify(0.005, 0.003).both());
  // זנבות נטויים 24°
  const cant = 0.42, upv = [cos(cant), -sin(cant), 0], fp = (h, z) => [1.3 + sin(cant) * h, 2.42 + cos(cant) * h, z];
  const fin = wing([{ p: fp(0, 1.95), c: 3.6, th: 0.05, up: upv }, { p: fp(0.5, 2.65), c: 3.0, th: 0.047, up: upv }, { p: fp(2.05, 4.35), c: 1.62, th: 0.042, up: upv }], { n: 8, cam: 0, tipK: 0.2 });
  fin.cut([[1, 2], [2.4, 2.0], [4.72, 4.6], [3.6, 4.6]], SIDE, 'jetEdge', { from: ['paint'] }); fin.line([[4.55, 2.6], [5.05, 4.5]], 0.02, SIDE, 'jetLine'); fin.line([[2.6, 2.98], [5.5, 2.98]], 0.012, SIDE, 'jetLine'); fin.simplify(0.005, 0.003); const finB = new Part().add(fin); H.add(fin.both());
  // הפייה: טבעת, עלים משוננים ופנים כהה
  const NZ = { y: 2.0, z: 5.7 }, noz = lathe([[0.72, 0], [0.735, 0.18], [0.715, 0.42]], { at: [0, NZ.y, NZ.z], seg: 30, tag: 'jetMetal' }); { const n = 15; for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI, am = (a0 + a1) / 2, P = (a, r, z) => [r * cos(a), NZ.y + r * sin(a), NZ.z + z], g = 0.012;
    facet(noz, [P(a0 + g, 0.72, 0.42), P(a1 - g, 0.72, 0.42), P(a1 - g, 0.585, 1.12), P(am, 0.55, 1.34), P(a0 + g, 0.585, 1.12)], [0, NZ.y, NZ.z + 0.8], i % 2 ? 'jetMetal' : 'jetPetal'); const inner = new Part(); facet(inner, [P(a0, 0.68, 0.42), P(a1, 0.68, 0.42), P(a1, 0.555, 1.1), P(am, 0.53, 1.3), P(a0, 0.555, 1.1)], [30 * cos(am), NZ.y + 30 * sin(am), NZ.z + 0.8], 'jetHot'); noz.add(inner); } }
  { const d = lathe([[0.68, 0.45], [0.6, -0.1], [0.001, -0.12]], { at: [0, NZ.y, NZ.z], seg: 20, tag: 'dark' }); for (const t of d.t) for (const v of [t.a, t.b, t.c]) { v[3] *= -1; v[4] *= -1; v[5] = abs(v[5]) || 0.3; } noz.add(new Part().add(d).map((v) => v)); for (const r of [0.2, 0.38, 0.54]) noz.add(lathe([[r, 0], [r + 0.03, 0.03], [r, 0.06]], { at: [0, NZ.y, NZ.z - 0.06], seg: 16, tag: 'jetPetal' })); } H.add(noz);
  // חיישן פאות זכוכית מתחת לחרטום, אורות, חלונות חיישנים, אנטנות
  { const q = [[-0.17, -6.35], [0.17, -6.35], [0.2, -5.95], [-0.2, -5.95]], s0 = st(-6.35), s1 = st(-5.95), top = [[-0.17, s0.B + 0.05, -6.38], [0.17, s0.B + 0.05, -6.38], [0.22, s1.B + 0.05, -5.8], [-0.22, s1.B + 0.05, -5.8]], bot = [[-0.1, s0.B - 0.1, -6.25], [0.1, s0.B - 0.1, -6.25], [0.13, s1.B - 0.1, -5.95], [-0.13, s1.B - 0.1, -5.95]]; void q; H.add(faceted([top, bot], 'glass')); facet(H, bot, [0, 3, -6], 'glass'); }
  for (const s of [-1, 1]) { H.add(box(0.012, 0.09, 0.16, s * (0.5), 2.17, -6.35, 'seal', { tw: 0.8 }).rot('z', 0)); H.add(tube([[s * 3.9, 2.16, te(3.9) - 0.02], [s * 3.9, 2.16, te(3.9) + 0.22]], 0.006, { seg: 3, cap: false })); H.add(tube([[s * 3.2, 2.13, 7.38], [s * 3.2, 2.13, 7.62]], 0.006, { seg: 3, cap: false })); }
  // תא הטייס: רצפה, מושב מפלט, לוח עם מסך רחב, ידיות
  H.add(box(0.8, 0.03, 2.5, 0, 1.73, -3.95, 'floor')); H.add(box(0.8, 0.42, 0.34, 0, 2.36, -4.86, 'panel', { tw: 0.86, tl: 0.6, dz: -0.05 })); for (const x of [-0.19, 0.19]) H.add(screen(x, 2.4, -4.66, 0.36, 0.23, 0.2, x > 0)); for (const s of [-1, 1]) { H.add(box(0.16, 0.42, 1.1, s * 0.36, 2.0, -4.1, 'panel', { tw: 0.9 })); H.add(tube([[s * 0.33, 2.2, -4.32], [s * 0.33, 2.36, -4.36]], [0.022, 0.028], { seg: 7, tag: 'dark' })); H.add(ballish(s * 0.33, 2.38, -4.37)); }
  H.add(box(0.5, 0.14, 0.52, 0, 2.02, -3.55, 'jetSeat', { tw: 0.94 })).add(box(0.46, 0.8, 0.14, 0, 2.4, -3.2, 'jetSeat', { tw: 0.86, dz: 0.12 })).add(box(0.36, 0.26, 0.16, 0, 2.9, -3.05, 'dark', { tw: 0.8 })).add(box(0.54, 1.2, 0.16, 0, 2.3, -3.02, 'metal', { tw: 0.8, dz: 0.16 })); for (const s of [-1, 1]) H.add(tube([[s * 0.1, 2.1, -3.75], [s * 0.05, 2.17, -3.78], [0, 2.18, -3.79]], 0.012, { seg: 5, tag: 'accentY' })).add(box(0.05, 0.6, 0.02, s * 0.12, 2.42, -3.29, 'strap', { dz: 0.09 })); H.add(box(0.8, 0.5, 0.05, 0, 2.6, -2.62, 'panel'));
  const can = canopy();
  // כן הנסע
  const leg = (x, z, r, wd, top, tz, dx, k) => { const o = new Part(), t = (p, a, tag = 'white', s = 7) => o.add(tube(p, a, { seg: s, tag })); for (const s of dx ? [-1, 1] : [1]) o.add(wheel(r, wd, x + s * (dx || 0), r, z, { seg: 16 })); t([[x - (dx || 0.12) - 0.02, r, z], [x + (dx || 0.12) + 0.02, r, z]], 0.04 * k, 'metal'); const y1 = r + (top - r) * 0.45; t([[x, r, z], [x, y1, z + tz * 0.45]], 0.045 * k, 'chrome'); t([[x, y1 - 0.02, z + tz * 0.45], [x, top, z + tz]], 0.075 * k); t([[x, r + 0.06, z + 0.08], [x, (r + y1) / 2 + 0.05, z + 0.22 * k], [x, y1 + 0.05, z + 0.1]], 0.024 * k, 'white', 5); return o; };
  const ng = leg(0, -4.45, 0.29, 0.13, 1.36, 0.1, 0.1, 0.9); ng.add(tube([[0, 0.98, -4.4], [0, 1.34, -3.6]], 0.03, { seg: 6, tag: 'white' })); for (const s of [-1, 1]) ng.add(box(0.025, 0.4, 1.5, s * 0.26, 1.13, -4.15, 'paint2', { tl: 1.05 })); ng.add(box(0.2, 0.12, 0.08, 0, 1.02, -4.5, 'chrome'));
  const mg = (s) => leg(s * 1.32, 1.05, 0.42, 0.26, 1.32, -0.05, 0, 1.25).add(tube([[s * 1.32, 0.95, 1.02], [s * 0.85, 1.3, 1.0]], 0.035, { seg: 6, tag: 'white' })).add(box(0.03, 0.62, 1.25, s * 1.62, 1.05, 1.05, 'paint2', { tl: 1.1 })).add(box(0.03, 0.34, 1.2, s * 0.78, 1.02, 1.05, 'paint2', { tl: 1.1 }));
  const none = new Part().add(box(0.01, 0.01, 0.01, 0, 2, 5.2, 'dark')); // הערכה המשותפת דורשת "מדחף": כאן הוא נקודה בתוך הפייה
  return {
    hull: H, blur: new Part().add(none), fin: finB, logo: { z: 4.35, y: 3.62, w: 0.92, h: 0.62 }, rotors: [{ part: none, at: [0, 0, 0], ax: 'z', rate: 0 }],
    gear: [{ part: ng, at: [0, 1.36, -4.35], ax: 'x', ang: -1.5 }, { part: mg(1), at: [1.32, 1.4, 1.02], ax: 'z', ang: 1.45 }, { part: mg(-1), at: [-1.32, 1.4, 1.02], ax: 'z', ang: -1.45 }],
    lamps: [[5.36, 2.15, 2.1, 0.045, 'R'], [-5.36, 2.15, 2.1, 0.045, 'L'], [2.13, 4.3, 5.95, 0.04, 'T'], [-2.13, 4.3, 5.95, 0.04, 'T'], [0, 3.085, 0.4, 0.045, 'B'], [0, 1.11, 0.1, 0.045, 'B'], [5.38, 2.15, 2.4, 0.036, 'S'], [-5.38, 2.15, 2.4, 0.036, 'S'], [2.0, 2.19, -0.84, 0.06, 'D'], [-2.0, 2.19, -0.84, 0.06, 'D']],
    canopy: can, hinge: CAN.hinge, nozzle: [0, NZ.y, NZ.z + 0.55],
  };
}
function ballish(x, y, z) { return lathe([[0.001, -0.045], [0.04, -0.02], [0.042, 0.02], [0.001, 0.05]], { ax: 'y', at: [x, y, z], seg: 8, tag: 'dark' }); }
export const jetHex = { jetEdge: '#7f868a', jetLine: '#33383c', jetNose: '#6d7478', jetMetal: '#57514a', jetPetal: '#6a635a', jetHot: '#3a2f28', jetSeat: '#4a4f3c', strap: '#8d8a72', accentY: '#e8b41c', white: '#d5d9da', paint2: '#8b9295' };
void FRONT;
