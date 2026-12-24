// צורות עזר לחמשת החדרים של סבב 5 (coastcafe · diner · bistro · boats · hostel). לא חדר — אין export default, ולכן לא נרשם.
// הכול במערכת המקומית של K: פונה ל-‎-z, ‏y למעלה. מספר המשולשים ליד כל צורה (חדר שלם — עד 7,000).
import { S } from '../material.js';
import { shade } from '../geom.js';
import { Q, tube } from './shapes_r1.js';
const TAU = Math.PI * 2;

/** חריצי קרשים אופקיים על קירות המעטפת (y0..y1, כל st מ'); d — עומק הקיר שמכוסה. 2 משולשים לחריץ */
export function planks(K, y0, y1, st, c, o = {}) {
  const w = K.W / 2, d = o.d || K.D, g = K.geo;
  for (let y = y0; y < y1; y += st) {
    g.quad([-w + 0.006, y, d], [-w + 0.006, y, 0], [-w + 0.006, y + 0.022, 0], [-w + 0.006, y + 0.022, d], [1, 0, 0], c, S.plain, 0.9);
    g.quad([w - 0.006, y, 0], [w - 0.006, y, d], [w - 0.006, y + 0.022, d], [w - 0.006, y + 0.022, 0], [-1, 0, 0], c, S.plain, 0.9);
    if (o.back !== 0) K.panel(0, y, d - 0.006, K.W, 0.022, c, S.plain, { ao: 0.9 });
  }
}
/** נקודת שירות של דלפק שנבנה ביד: קופה, מוכר, התנגשות ו-F (כמו K.counter, בלי הגוף) */
export function serve(K, w, d, h, o = {}) {
  if (o.till !== 0) K.till(o.till == null ? w * 0.28 : o.till, h, 0.02);
  K.solid(-w / 2, -d / 2, w / 2, d / 2, h); K.person(o.wx || 0, d / 2 + 0.42, { kind: 'worker', act: 'serve' }); K.service(o.sx || 0, -d / 2 - 0.75, o.r || Math.max(2.2, w * 0.6 + 0.6));
}
/** סירה/קיאק לאורך x (החרטום ב-‎+x), תחתית ב-y: כ-14 משולשים לחתך. o: {n, deck — סיפון סגור (קיאק), rise, c2 — פס עליון, bot, inner, rim, stern — ירכתיים ישרים} */
export function hull(K, L, b, h, c, o = {}) {
  const N = o.n || 10, k = S.gloss, bot = o.bot || shade(c, 0.6), c2 = o.c2 || c, rise = o.rise == null ? 0.4 : o.rise;
  const sec = (i) => {
    const t = i / N * 2 - 1, u = o.stern && t < 0 ? 0.25 * t * t : Math.pow(Math.abs(t), 2.4), w = b * Math.max(0.02, 1 - u), up = rise * h * (o.stern && t < 0 ? 0.25 : 1) * Math.pow(Math.abs(t), 3);
    return { x: t * L / 2, w, y: h + up, m: h * 0.45 + up * 0.9, kl: up * 1.5 };
  };
  for (let i = 0; i < N; i++) {
    const A = sec(i), B = sec(i + 1);
    for (const s of [-1, 1]) {
      Q(K, [A.x, A.kl, 0], [B.x, B.kl, 0], [B.x, B.m, s * B.w * 0.86], [A.x, A.m, s * A.w * 0.86], [0, -0.6, s], bot, k, [0.62, 0.62, 0.85, 0.85]);
      Q(K, [A.x, A.m, s * A.w * 0.86], [B.x, B.m, s * B.w * 0.86], [B.x, B.y, s * B.w], [A.x, A.y, s * A.w], [0, 0, s], c2, k, [0.88, 0.88, 1, 1]);
      if (!o.deck) Q(K, [A.x, A.m, s * A.w * 0.8], [B.x, B.m, s * B.w * 0.8], [B.x, B.y, s * B.w * 0.96], [A.x, A.y, s * A.w * 0.96], [0, 0.2, -s], o.inner || '#a57a4c', S.wood, [0.6, 0.6, 1, 1]);
      if (o.rim) K.geo.rod([A.x, A.y, s * A.w], [B.x, B.y, s * B.w], o.rimR || 0.03, o.rim, S.wood, { seg: 3 });
      if (o.deck) Q(K, [A.x, A.y, s * A.w], [B.x, B.y, s * B.w], [B.x, B.y + h * 0.28, 0], [A.x, A.y + h * 0.28, 0], [0, 1, 0.2 * s], c, k, [0.86, 0.86, 1, 1]);
    }
    if (!o.deck) Q(K, [A.x, A.m, -A.w * 0.8], [B.x, B.m, -B.w * 0.8], [B.x, B.m, B.w * 0.8], [A.x, A.m, A.w * 0.8], [0, 1, 0], shade(o.inner || '#a57a4c', 0.8), S.wood, 0.75);
  }
  if (o.stern) { const A = sec(0); for (const s of [-1, 1]) Q(K, [A.x + (s > 0 ? 0.01 : 0), A.y, -A.w], [A.x + (s > 0 ? 0.01 : 0), A.y, A.w], [A.x, A.kl, 0.05], [A.x, A.kl, -0.05], [s, 0, 0], s < 0 ? c2 : '#a57a4c', k, 0.9); }
}
/** קיאק עם פתח ישיבה (כ-190) */
export function kayak(K, L, c, c2 = '#f4f1e8') {
  hull(K, L, 0.32, 0.26, c, { n: 10, deck: 1, rise: 0.55, bot: c2, c2: c }); const g = K.geo; g.cyl(0, 0.325, 0, 0.3, 0.03, '#16181b', S.gloss, { seg: 10 }); g.torus(0, 0.35, 0, 0.29, 0.03, shade(c, 0.62), S.gloss, { seg: 10, tube: 3 });
  for (const s of [-1, 1]) { g.box(s * L * 0.3 - 0.14, 0.335, -0.1, s * L * 0.3 + 0.14, 0.352, 0.1, '#23262b', S.gloss); }
}
/** משוט: מ-a אל b, להב בקצה b (ובשניהם כש-two) (כ-30) */
export function oar(K, a, b, c, o = {}) {
  const g = K.geo; g.rod(a, b, 0.022, o.wood || '#d9b27c', S.wood, { seg: 4 });
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), u = [0, 1, 2].map((i) => (b[i] - a[i]) / L), n = [-u[1], u[0], 0], bl = 0.5, wd = 0.1;
  const blade = (p, s) => { const e = [0, 1, 2].map((i) => p[i] + s * u[i] * bl), z = -0.02, m = (q, k) => [q[0] + n[0] * k, q[1] + n[1] * k, q[2] + z]; Q(K, m(p, 0.02), m(p, -0.02), m(e, -wd), m(e, wd), [0, 0, -1], c, S.gloss); };
  const p1 = [0, 1, 2].map((i) => b[i] - u[i] * bl); blade(p1, 1); if (o.two) { const p0 = [0, 1, 2].map((i) => a[i] + u[i] * bl); blade(p0, -1); }
}
/** גג קש משופע (כמו סוכך): מהקיר (y1, z1) אל הקצה (y0, z0), עם שוליים פרומים. 6 משולשים לרצועה */
export function thatch(K, x0, x1, y1, z1, y0, z0, n = 26, drop = 0.24) {
  const C = ['#cbb68a', '#c0aa7c', '#d2bf96', '#b8a274'], w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w, c = C[(i * 7 + (i >> 2)) % 4], dr = drop * (0.75 + 0.25 * ((i * 5) % 4) / 3); Q(K, [a, y0, z0], [b, y0, z0], [b, y1, z1], [a, y1, z1], [0, 1, -1], c, S.wood, [1, 1, 0.7, 0.7]); Q(K, [a, y0, z0 - 0.004], [b, y0, z0 - 0.004], [b - w * 0.22, y0 - dr, z0 - 0.02], [a + w * 0.22, y0 - dr, z0 - 0.02], [0, 0, -1], shade(c, 1.06), S.wood, [1, 1, 0.8, 0.8]); }
}
/** שמשיית קש עם עמוד (כ-190): רדיוס r, השוליים בגובה y */
export function parasol(K, x, z, r, y, H = 0.75) {
  const g = K.geo, n = 14, C = ['#cbb68a', '#bda778', '#d2bf96'], P = (i, m, yy) => { const a = i / n * TAU; return [x + Math.cos(a) * r * m, yy, z + Math.sin(a) * r * m]; };
  g.cyl(x, 0, z, 0.045, y + H * 0.8, '#8a623a', S.wood, { seg: 6, caps: '' }); g.cyl(x, 0, z, 0.24, 0.08, '#e9e2d2', S.marble, { seg: 10 });
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * TAU, o = [Math.cos(a), 0.9, Math.sin(a)], c = C[(i * 5) % 3];
    Q(K, P(i, 1, y), P(i + 1, 1, y), P(i + 1, 0.5, y + H * 0.5), P(i, 0.5, y + H * 0.5), o, c, S.wood, [1, 1, 0.75, 0.75]); Q(K, P(i, 0.6, y + H * 0.42), P(i + 1, 0.6, y + H * 0.42), P(i + 1, 0.02, y + H), P(i, 0.02, y + H), o, shade(c, 1.08), S.wood, [1, 1, 0.8, 0.8]);
    Q(K, P(i, 1, y), P(i + 1, 1, y), P(i + 0.8, 1.02, y - 0.17), P(i + 0.2, 1.02, y - 0.17), [o[0], 0, o[2]], shade(c, 1.1), S.wood, [1, 1, 0.8, 0.8]);
    Q(K, P(i, 1, y), P(i + 1, 1, y), P(i + 1, 0.02, y + H * 0.8), P(i, 0.02, y + H * 0.8), [0, -1, 0], shade(c, 0.62), S.wood, 0.8);
  }
}
/** דקל אמיתי: גזע מתעקל וכפות (כ-90) */
export function palmTree(K, x, z, h, lean = 0.3, s = 1) {
  const g = K.geo, p = (t) => [x + lean * t * t, 0.35 + (h - 0.35) * t, z]; for (let i = 0; i < 5; i++) g.rod(p(i / 5), p((i + 1) / 5), 0.095 - i * 0.008, i % 2 ? '#9a7648' : '#86653c', S.wood, { seg: 6 });
  g.cyl(x, 0, z, 0.32, 0.42, '#e8e1d0', S.gloss, { seg: 10, r2: 0.38, top: '#cdb27c' }); K.solid(x - 0.34, z - 0.34, x + 0.34, z + 0.34, 0.8);
  for (let i = 0; i < 4; i++) K.leafCard('palm', x + lean, h - 0.42 * s, z, 2.1 * s, 1.5 * s, i * Math.PI / 4 + 0.15, '#dcecc6');
}
/** פנס בסלסלת חבל (כ-110) */
export function ropeLamp(K, x, z, y, o = {}) {
  const g = K.geo, r = o.r || 0.17, c = o.c || '#c9a76a'; g.ball(x, y, z, r * 0.78, '#ffe3ae', S.lamp, { seg: 7, rings: 4 }); g.rod([x, y + r, z], [x, K.H, z], 0.014, c, S.fabric, { seg: 3 }); g.cyl(x, y + r * 0.85, z, r * 0.45, 0.05, c, S.fabric, { seg: 7, r2: r * 0.25, caps: '' });
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, q = (t) => [x + Math.cos(a) * Math.sin(t) * r, y + Math.cos(t) * r, z + Math.sin(a) * Math.sin(t) * r]; tube(K, [q(0.35), q(1.2), q(2.0), q(2.8)], 0.012, c, S.fabric, 3); }
  K.light(x, z, o.lr || 2.0, o.i || 0.85, o.lc || [1, 0.86, 0.64], 0.2, 0.2, true);
}
/** תא ישיבה: ספסל מרופד לאורך x (גב ב-‎+z), שני מקומות ישיבה (כ-100) */
export function booth(K, L, c, c2, o = {}) {
  const g = K.geo, fr = o.frame || '#cfd4d8', fk = o.fk == null ? S.chrome : o.fk, h = o.h || 1.12, n = o.n || 4;
  g.box(-L / 2, 0.08, -0.27, L / 2, 0.34, 0.26, o.base || '#2a2d31', S.gloss); g.box(-L / 2, 0.34, -0.32, L / 2, 0.47, 0.14, c, S.gloss); g.box(-L / 2, 0.36, -0.326, L / 2, 0.385, -0.318, c2, S.gloss, { skip: 'k' });
  for (let i = 0; i < n; i++) g.box(-L / 2 + L * i / n + 0.01, 0.47, 0.06, -L / 2 + L * (i + 1) / n - 0.01, h - 0.04, 0.2, i % 2 ? c : c2, S.gloss, { skip: 'kb' });
  g.box(-L / 2 - 0.02, 0.08, 0.2, L / 2 + 0.02, h, 0.27, o.backC || c, S.gloss); g.box(-L / 2 - 0.03, h - 0.04, 0.05, L / 2 + 0.03, h, 0.285, fr, fk); K.solid(-L / 2, -0.3, L / 2, 0.27, h); for (const s of [-0.25, 0.25]) K.person(s * L, -0.06, { kind: 'sit', act: 'eat' });
}
/** כוס יין (כ-32) */
export function wineGlass(K, x, y, z, c = '#7a1f2e') { const g = K.geo; g.cyl(x, y, z, 0.034, 0.006, '#e8eef0', S.chrome, { seg: 5 }); g.cyl(x, y, z, 0.006, 0.09, '#e8eef0', S.chrome, { seg: 3, caps: '' }); g.cyl(x, y + 0.085, z, 0.018, 0.045, c, S.gloss, { seg: 6, r2: 0.036, caps: '' }); g.cyl(x, y + 0.13, z, 0.036, 0.035, '#e6eef2', S.chrome, { seg: 6, r2: 0.03, caps: '' }); }
/** צלחת עם אוכל (כ-34) */
export function plate(K, x, y, z, c, r = 0.13) { const g = K.geo; g.cyl(x, y, z, r * 0.7, 0.016, '#fbf8f0', S.gloss, { seg: 9, r2: r }); g.cyl(x, y + 0.016, z, r * 0.6, 0.035, c, S.plain, { seg: 7, r2: r * 0.35 }); }
/** להבות (5 משולשים כפולים ×2) וגזרי עץ — פונה ל-‎-z, בסיס (x, y, z), רוחב w */
export function fire(K, x, y, z, w, h) {
  const g = K.geo; for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) { const q = x - w / 2 + w * (i + 0.5) / 5 + (j ? 0.04 : -0.03), hh = h * (j ? 0.62 : 1) * (0.55 + 0.45 * Math.sin((i + 0.7) * 0.95 + j)), r = w * (j ? 0.09 : 0.13); Q(K, [q - r, y, z - j * 0.05], [q + r, y, z - j * 0.05], [q + r * 0.25, y + hh, z - j * 0.05], [q - r * 0.1, y + hh, z - j * 0.05], [0, 0, -1], j ? '#ffd45a' : '#ff7a1e', S.glow, 1, { e: j ? 200 : 150 }); }
  for (const [a, b, d] of [[-0.45, 0.4, -0.1], [-0.38, 0.46, 0.05]]) g.rod([x + a * w, y + 0.03, z - 0.12], [x + b * w, y + 0.09 + d * 0.3, z - 0.02], 0.055, '#4a2c1a', S.wood, { seg: 5 });
}
/** מסגרת זהב על קיר (4 קופסאות) סביב מרכז (x, y) */
export function molding(K, x, y, w, h, c = '#c79a45', t = 0.035) { const g = K.geo; for (const s of [-1, 1]) { g.box(x + s * w / 2 - t / 2, y - h / 2, -0.035, x + s * w / 2 + t / 2, y + h / 2, 0, c, S.metal, { skip: 'k' }); g.box(x - w / 2, y + s * h / 2 - t / 2, -0.035, x + w / 2, y + s * h / 2 + t / 2, 0, c, S.metal, { skip: 'k' }); } }
