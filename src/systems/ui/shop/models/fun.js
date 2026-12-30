// מודלים למסכי הבחירה של פארק הטיילת, גלידת הכפר, מפעל השוקולד והנגרייה (r8-play). קודם היו שם ציורים שטוחים.
import { dark } from './kit.js';
const F = {}, sin = Math.sin, cos = Math.cos, PI = Math.PI;
const RED = '#d9342b', YEL = '#f5b51e', TEA = '#129a94', NAV = '#1e3a70', CRM = '#f7eedb', WHT = '#f4f5f2';

// ---------- הפארק ----------
/** צמיד הנייר של הפארק */
F.wristband = (K, o) => K.at(0, 5, 0, 0.5, 0.35, 0.08, 1, () => {
  const c = o.c || TEA, n = 60, w = 2.6; K.sheet((u, v) => { const a = u * PI * 2 + 0.2; return [sin(a) * 7, (v - 0.5) * w, cos(a) * 5.2]; }, n, 2, c, 'satin');
  for (const q of [-1, 1]) K.sheet((u, v) => { const a = u * PI * 2 + 0.2; return [sin(a) * 7.03, q * w * 0.4 + (v - 0.5) * 0.22, cos(a) * 5.23]; }, n, 1, YEL, 'satin');
  K.at(0, 0, 5.28, 0, 0, 0, 1, () => K.label(5.4, 1.7, (g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = NAV; g.font = `900 ${H * 0.5}px Rubik, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('כל היום', W / 2, H * 0.55); }, { clear: false }));
  K.at(6.9, 0, 0.6, 0, PI / 2, 0, 1, () => K.cyl(0.75, 0.5, WHT, 'gloss'));
});
/** הגלגל הענק */
F.ferriswheel = (K) => {
  const Y = 38, R = 30; K.box(34, 1.6, 22, '#8d6a48', 'wood', { r: 0.4 }); for (const z of [-5, 5]) for (const q of [-1, 1]) K.tube([[q * 15, 1.5, z * 1.5], [0, Y, z]], 1, WHT, 'gloss', { n: 4 });
  K.at(0, Y, -6.5, PI / 2, 0, 0, 1, () => K.cyl(2.6, 13, NAV, 'gloss')); for (const z of [-3, 3]) { K.at(0, Y, z, 0, 0, 0, 1, () => { K.tor(R, 0.8, WHT, 'gloss', { up: true, seg: 72 }); K.tor(R - 4, 0.45, WHT, 'gloss', { up: true, seg: 64 }); for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; K.tube([[0, 0, 0], [cos(a) * R, sin(a) * R, 0]], 0.28, '#dfe6ec', 'metal', { n: 2, seg: 6 }); } }); }
  const C = [RED, YEL, TEA, '#7a4fb0', '#ef7a1c', NAV]; for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2 + 0.1; K.at(cos(a) * R, Y + sin(a) * R - 4.6, 0, 0, 0, 0, 1, () => { K.box(5, 1.4, 4.6, C[i % 6], 'gloss', { r: 0.5 }); K.at(0, 1.4, 0, 0, 0, 0, 1, () => K.box(4.5, 2.4, 4.1, '#bfe2f0', 'gloss', { glass: 0.35 })); K.at(0, 3.8, 0, 0, 0, 0, 1, () => K.box(5, 0.8, 4.6, C[i % 6], 'gloss', { r: 0.35 })); }); }
};
/** תא של הגלגל; gold — תא הזהב, רצפת זכוכית ושולחן */
F.gondola = (K, o) => {
  const g = !!o.gold, c = g ? '#d9a62f' : '#ef7a1c', m = g ? 'gold' : 'gloss', W = 15, D = 11;
  K.box(W, 1, D, g ? '#bfe2f0' : c, 'gloss', g ? { glass: 0.35, r: 0.4 } : { r: 0.5 }); K.box(W + 0.6, 0.7, D + 0.6, c, m, { r: 0.3 }); if (g) K.at(0, 0.72, 0, 0, 0, 0, 1, () => K.box(W - 2, 0.15, D - 2, '#9fd4e8', 'gloss'));
  for (const x of [-1, 1]) for (const z of [-1, 1]) K.at(x * (W / 2 - 0.4), 1, z * (D / 2 - 0.4), 0, 0, 0, 1, () => K.cyl(0.42, 12.5, g ? c : WHT, m, { seg: 12 }));
  K.at(0, 1, -(D / 2 - 0.3), 0, 0, 0, 1, () => K.box(W - 1, 3.6, 0.5, c, m, { r: 0.2 })); for (const x of [-1, 1]) K.at(x * (W / 2 - 0.3), 1, 0, 0, 0, 0, 1, () => K.box(0.5, 3.6, D - 1, c, m, { r: 0.2 }));
  for (const q of [-1, 1]) K.at(q * 4.7, 0.9, 0, 0, 0, 0, 1, () => { K.box(3, 2.8, 8, '#b98a52', 'wood', { r: 0.3 }); K.at(0, 2.8, 0, 0, 0, 0, 1, () => K.box(3.2, 0.7, 8.2, g ? '#8c1f2e' : NAV, 'leather', { r: 0.3 })); });
  if (g) K.at(0, 0.9, 0, 0, 0, 0, 1, () => { K.cyl(0.35, 3.6, c, m); K.at(0, 3.6, 0, 0, 0, 0, 1, () => { K.cyl(2.1, 0.35, WHT, 'gloss'); K.at(-0.7, 0.35, 0.4, 0, 0, 0, 1, () => { K.cyl(0.5, 1.5, '#f0a02a', 'gloss', { r2: 0.62 }); }); K.at(0.8, 0.35, 0, 0, 0, 0, 1, () => { K.cyl(0.9, 0.7, '#6b3a1c', 'bread'); K.at(0, 0.7, 0, 0, 0, 0, 1, () => K.cyl(0.92, 0.25, '#f7eedb', 'satin')); }); }); });
  K.at(0, 5.2, D / 2 - 0.35, 0, 0, 0, 1, () => K.box(W - 1.4, 8, 0.12, '#cfeaf4', 'gloss', { glass: 0.12 })); K.at(0, 13.4, 0, 0, 0, 0, 1, () => { K.box(W + 1.2, 1, D + 1.2, c, m, { r: 0.4 }); K.at(0, 1, 0, 0, 0, 0, [1, 0.42, 0.75], () => K.ball(W / 2, g ? c : WHT, m, { half: true })); });
  for (const q of [-1, 1]) K.tube([[q * 5, 15.4, 0], [q * 1.4, 21, 0]], 0.5, WHT, 'metal', { n: 4 }); K.at(-3, 21, 0, 0, 0, -PI / 2, 1, () => K.cyl(0.9, 6, '#8f9aa3', 'steel'));
};
/** מגדל הנפילה */
F.droptower = (K) => {
  K.cyl(11, 1.6, NAV, 'gloss', { seg: 48 }); K.at(0, 1.6, 0, 0, 0, 0, 1, () => K.cyl(8, 1, CRM, 'satin', { seg: 48 })); for (let i = 0; i < 12; i++) K.at(0, 2 + i * 4.4, 0, 0, PI / 4, 0, 1, () => K.box(3.6, 4.4, 3.6, i % 2 ? WHT : RED, 'gloss'));
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.at(x * 2.3, 2, z * 2.3, 0, 0, 0, 1, () => K.cyl(0.4, 53, YEL, 'gloss', { seg: 10 })); K.at(0, 54.6, 0, 0, 0, 0, 1, () => { K.cyl(4.4, 2, NAV, 'gloss'); K.at(0, 2, 0, 0, 0, 0, 1, () => K.cyl(4.6, 5, YEL, 'gloss', { r2: 0.2 })); });
  K.at(0, 30, 0, 0, 0, 0, 1, () => { K.tor(5.6, 1.1, TEA, 'gloss'); for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; K.at(sin(a) * 7, -2, cos(a) * 7, 0, a, 0, 1, () => { K.box(2.7, 0.9, 2.4, NAV, 'leather', { r: 0.3 }); K.at(0, 0.8, -1.1, 0, 0, 0, 1, () => K.box(2.7, 4.6, 0.8, RED, 'leather', { r: 0.35 })); K.tube([[-1, 4.6, -0.4], [-1, 3.6, 1], [0, 1.8, 1.4], [1, 3.6, 1], [1, 4.6, -0.4]], 0.26, YEL, 'gloss', { n: 16 }); }); } });
};
/** כיסאות מעופפים */
F.swingride = (K) => {
  K.cyl(12, 1.4, NAV, 'gloss', { seg: 48 }); K.at(0, 1.4, 0, 0, 0, 0, 1, () => K.lathe([[0, 0], [3.4, 0], [2.6, 8], [2.4, 22], [3.2, 29], [0, 29]], CRM, 'gloss', { n: 24 })); for (let i = 0; i < 3; i++) K.at(0, 6 + i * 7, 0, 0, 0, 0, 1, () => K.tor(2.85, 0.4, [RED, YEL, TEA][i], 'gloss'));
  K.at(0, 30, 0, 0.06, 0, 0.05, 1, () => { K.cyl(15, 2.6, YEL, 'gloss', { seg: 48 }); K.at(0, 2.6, 0, 0, 0, 0, 1, () => K.lathe([[15.4, 0], [9, 4], [0, 9]], WHT, 'gloss', { seg: 48, f: (p) => (Math.floor(((Math.atan2(p[2], p[0]) + PI) / (PI * 2)) * 16) % 2 ? RED : WHT) })); K.at(0, 11.6, 0, 0, 0, 0, 1, () => K.ball(1.4, YEL, 'gold'));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, x = sin(a), z = cos(a); K.tube([[x * 13.6, 0, z * 13.6], [x * 20, -15, z * 20]], 0.13, '#8f9aa3', 'steel', { n: 2, seg: 5 }); K.at(x * 20.2, -17.2, z * 20.2, 0, a + PI / 2, 0, 1, () => { K.box(2.8, 0.6, 2.6, [RED, TEA, YEL][i % 3], 'gloss', { r: 0.25 }); K.at(0, 0.5, -1.2, 0, 0, 0, 1, () => K.box(2.8, 2.8, 0.5, [RED, TEA, YEL][i % 3], 'gloss', { r: 0.22 })); }); } });
};
/** כדור הזכוכית של הגלגל */
F.snowglobe = (K) => { K.lathe([[0, 0], [6.6, 0], [6.8, 0.6], [6, 3.4], [5.6, 4.2], [0, 4.2]], '#5b3420', 'wood', { n: 20 }); K.at(0, 2, 0, 0, 0, 0, 1, () => K.tor(6.35, 0.25, YEL, 'gold')); K.at(0, 4.2, 0, 0, 0, 0, 1, () => { K.cyl(5.2, 0.5, WHT, 'cloth'); K.at(0, 0.3, 0, 0, 0, 0, 0.125, () => F.ferriswheel(K)); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 1 + ((i * 7) % 10) / 3; K.at(cos(a) * r, 1.6 + ((i * 13) % 17) / 2.2, sin(a) * r, 0, 0, 0, 1, () => K.ball(0.11, '#ffffff', 'glow', { seg: 6, rows: 4, e: 0.5 })); } }); K.at(0, 9.2, 0, 0, 0, 0, 1, () => K.ball(6.3, '#e6f5fb', 'gloss', { glass: 0.12, seg: 48, rows: 32 })); };
F.hummus = (K) => { K.bowl(12, 5); K.lathe([[0, 3.4], [2.6, 3.2], [5, 4.6], [7.4, 5.4], [9.6, 5], [10.6, 3.6]], '#e2c48c', 'food', { n: 30, seg: 60 }); K.at(0, 3.75, 0, 0, 0, 0, 1, () => { K.cyl(3.4, 0.15, '#c8a51e', 'wet', { glass: 0.75 }); for (let i = 0; i < 9; i++) K.at(cos(i * 2.4) * (0.6 + (i % 4) * 0.5), 0.2, sin(i * 2.4) * (0.6 + (i % 4) * 0.5), 0, 0, 0, [1, 0.9, 1], () => K.ball(0.62, '#e0bf80', 'food', { seg: 14, rows: 10 })); }); for (let i = 0; i < 30; i++) { const a = i * 2.4, r = 5.4 + (i % 7) * 0.45; K.at(cos(a) * r, 5.25 - Math.abs(r - 7.4) * 0.25, sin(a) * r, 0, a, 0, 1, () => K.box(0.5, 0.12, 0.3, i % 3 ? '#4f8f3a' : '#b8402a', 'food')); } K.at(15, 0.6, 7, 0.1, 0.5, 0, 1, () => { for (let i = 0; i < 2; i++) K.at(i, i * 1.1, 0, 0, i, 0, [1, 0.16, 1], () => K.ball(6, '#e3bf83', 'bread', { bump: 0.25 })); }); };
F.popcornbag = (K, o) => { const k = o.big ? 1.25 : 1; K.at(0, 0, 0, 0, 0.3, 0, k, () => { const n = 12; K.lathe([[0, 0], [4.2, 0], [6, 12]], WHT, 'paper', { seg: 48, f: (p) => (Math.floor(((Math.atan2(p[2], p[0]) + PI) / (PI * 2)) * n) % 2 ? RED : WHT) }); for (let i = 0; i < 95; i++) { const a = i * 2.39996, r = Math.sqrt(i / 95) * 5.7, h = 12.2 + (1 - (r / 5.9) ** 2) * 3; K.at(cos(a) * r, h, sin(a) * r, i, i * 2, 0, 1, () => { K.ball(0.95, i % 4 ? '#fff3cf' : '#f7dc92', 'bread', { seg: 10, rows: 7, bump: 0.35, seed: i }); }); } }); };
F.cottoncandy = (K) => { K.at(0, 0, 0, 0, 0, 0.05, 1, () => { K.cyl(0.4, 14, WHT, 'paper'); for (const [x, y, z, r] of [[0, 17, 0, 6.4], [-3.4, 18, 1, 4.6], [3.3, 17.5, 0.6, 4.7], [0.6, 22, 0, 4.6], [-1.6, 13.6, 0.8, 4], [2.4, 13.8, -0.6, 3.7], [0, 18, 3, 4.6]]) K.at(x, y, z, 0, 0, 0, 1, () => K.ball(r, x > 1 ? '#f3a3c3' : '#f8bcd4', 'wool', { bump: 0.5, bs: 0.7, seed: r * 7, grain: 0.32 })); }); };
F.slush = (K, o) => { const c = o.c || '#d8324a'; K.lathe([[0, 0.4], [3.2, 0.4], [4.4, 11]], c, 'wet', { grain: 0.2, gs: 5 }); K.at(0, 11, 0, 0, 0, 0, [1, 0.6, 1], () => K.ball(4.3, dark(c, 1.25), 'crumb', { half: true, bump: 0.3 })); K.lathe([[0, 0], [3.4, 0], [4.7, 12.4], [4.8, 12.6]], '#eef6fa', 'gloss', { glass: 0.18 }); K.at(0, 12.4, 0, 0, 0, 0, 1, () => K.lathe([[4.8, 0], [4.7, 1.4], [3.4, 3.8], [1, 4.6]], '#eef6fa', 'gloss', { glass: 0.16, n: 18 })); K.at(0.6, 4, 0, 0, 0, -0.14, 1, () => K.cyl(0.42, 18, YEL, 'gloss')); };
F.popsicle = (K, o) => { const c = o.c || '#f4d93c'; K.at(0, 0, 0, -0.08, 0.3, 0, 1, () => { K.box(1.7, 6.5, 0.45, '#d9b27a', 'wood', { r: 0.2 }); K.at(0, 5, 0, 0, 0, 0, 1, () => { K.box(6.6, 12, 2.6, c, 'wet', { r: 1.2, q: 5, grain: 0.1 }); for (const q of [-1.3, 1.3]) K.at(q, 2, 1.15, 0, 0, 0, 1, () => K.box(0.9, 8, 0.5, dark(c, 1.15), 'wet', { r: 0.24 })); }); K.at(1.6, 14, 1.35, PI / 2, 0, 0, 1, () => { K.cyl(1.5, 0.3, '#f8ea8a', 'wet'); K.tor(1.5, 0.18, '#e8b81a', 'food'); }); }); };

// ---------- גלידת הכפר ----------
/** גיגית גלידה עם תוספת: c — הבסיס, d — התוספת, k — סוג התוספת (-1 בלי, 0 עוגיות, 1 סוכריות, 2 רוטב קרמל, 3 אגוזים, 4 פלפל) */
F.flavortub = (K, o) => {
  const c = o.c || '#fbe9b8', k = o.k ?? -1; K.box(17, 7, 12, '#c9d0d4', 'steel', { r: 0.8 }); K.at(0, 6, 0, 0, 0, 0, 1, () => {
    K.sheet((u, v) => { const x = (u - 0.5) * 15.6, z = (v - 0.5) * 10.6, e = Math.min(1, (0.5 - Math.abs(u - 0.5)) * 7) * Math.min(1, (0.5 - Math.abs(v - 0.5)) * 6); return [x, 0.6 + e * (2.4 + sin(x * 0.75 + sin(z * 0.6) * 1.6) * 0.75 + sin(z * 1.1) * 0.35), z]; }, 60, 40, c, 'wet', { grain: 0.16, gs: 1.6, one: false });
    const top = (i) => [((i * 37) % 100 / 100 - 0.5) * 13, 3.6 + ((i * 7) % 5) * 0.08, ((i * 61) % 100 / 100 - 0.5) * 8.4], d = o.d || '#3b2a22';
    if (k === 0) for (let i = 0; i < 9; i++) { const [x, y, z] = top(i); K.at(x, y - 0.4, z, 0.5 + i, i, 0.4, 1, () => { K.cyl(1.7, 0.5, d, 'bread', { arc: PI }); K.at(0, 0.5, 0, 0, 0, 0, 1, () => K.cyl(1.5, 0.35, '#f7f3ea', 'satin')); K.at(0, 0.85, 0, 0, 0, 0, 1, () => K.cyl(1.7, 0.5, d, 'bread')); }); }
    if (k === 1) for (let i = 0; i < 80; i++) { const [x, y, z] = top(i * 1.37 + 1); K.at(x, y - 0.1, z, i, i * 2, PI / 2, 1, () => K.cyl(0.17, 1.1, ['#35a7e0', '#e5392c', '#f5b51e', '#2ecc71', '#e667a8'][i % 5], 'gloss', { seg: 8 })); }
    if (k === 2) for (let i = 0; i < 3; i++) K.tube(Array.from({ length: 13 }, (_, q) => [-6.6 + q * 1.1, 3.5 + sin(q * 1.9 + i) * 0.25, -3 + i * 3 + (q % 2 ? 1.1 : -1.1)]), 0.42, d, 'wet', { n: 90 });
    if (k === 3) for (let i = 0; i < 26; i++) { const [x, y, z] = top(i * 1.7); K.at(x, y, z, i, i, 0, [1, 0.7, 0.75], () => K.ball(0.85, i % 3 ? d : '#c79a5c', 'bread', { seg: 12, rows: 8, bump: 0.2, seed: i })); }
    if (k === 4) for (let i = 0; i < 7; i++) { const [x, y, z] = top(i + 1); K.at(x, y, z, 0, i, 0.2, 1, () => K.tube([[-1.8, 0, 0], [-0.4, 0.7, 0.2], [1.3, 0.4, 0], [2.3, -0.1, -0.2]], 0.6, d, 'gloss', { n: 24, taper: (t) => 1 - t * 0.85 })); }
  });
  K.at(5.4, 9, 2.4, 0.5, 0.4, -0.7, 1, () => { K.cyl(0.55, 9, '#c9d0d4', 'steel'); K.at(0, -0.6, 0, 0, 0, 0, 1, () => K.ball(2, '#d9dfe2', 'steel', { half: true })); });
};

// ---------- מפעל השוקולד ----------
const CHOC = '#4a2411';
/** צורת השוקולד: s — 0 מכונית, 1 קוביות, 2 מפתח, 3 פול קקאו · c — צבע המילוי (רואים חתך) */
F.chocshape = (K, o) => {
  const s = o.s || 0, fill = o.c, B = (w, h, d, r) => K.box(w, h, d, CHOC, 'gloss', { r, q: 4, grain: 0.03 }); K.at(0, 0, 0, 0, 0, 0, 1, () => K.plate(12, '#f1e8d8'));
  K.at(0, 1.2, 0, s === 1 ? 0 : 0.0, 0.35, 0, 1, () => {
    if (s === 0) { K.at(0, 1, 0, 0, 0, 0, 1, () => B(14, 2.8, 6.4, 1.2)); K.at(-0.6, 3.2, 0, 0, 0, 0, 1, () => B(7.6, 2.8, 5.4, 1.2)); for (const x of [-4.2, 4.2]) for (const z of [-3.1, 3.1]) K.at(x, 1.4, z - 0.6, PI / 2, 0, 0, 1, () => { K.cyl(1.7, 1.2, dark(CHOC, 0.75), 'gloss'); }); K.at(7, 2.2, 0, 0, 0, 0, 1, () => B(0.7, 0.9, 5, 0.3)); }
    if (s === 1) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) K.at(-6 + i * 4, 0.3, -4 + j * 4, 0, 0, 0, 1, () => { B(3.8, 1.6, 3.8, 0.4); K.at(0, 1.5, 0, 0, 0, 0, 1, () => B(2.7, 0.6, 2.7, 0.28)); });
    if (s === 2) K.at(0, 1.6, 0, -PI / 2, 0, 0.1, 1, () => { K.ext('M-7 -1.1L7 -1.1L7 1.1L-7 1.1Z', 1.8, CHOC, 'gloss', { bevel: 0.35 }); for (const q of [-1, 1]) K.at(q * 7.4, 0, 0, 0, 0, q > 0 ? 0 : PI, 1, () => K.ext('M-1.6 -2.6C0.4 -3.6 2.6 -2.8 3.2 -1.3L1.2 -1.1L1.2 1.1L3.2 1.3C2.6 2.8 0.4 3.6 -1.6 2.6Z', 1.8, CHOC, 'gloss', { bevel: 0.35 })); });
    if (s === 3) { K.at(0, 2.3, 0, 0, 0, 0, [1.55, 0.62, 0.95], () => K.ball(4.2, CHOC, 'gloss', { seg: 48, rows: 30 })); K.tube([[-5.4, 3.75, 0], [-2.2, 4.72, 0.3], [2.2, 4.72, -0.3], [5.4, 3.75, 0]], 0.2, dark(CHOC, 0.6), 'satin', { n: 24 }); }
  });
  if (fill && fill !== '#4e2611') K.at(8.2, 1.8, 6, 0, -0.5, 0, 1, () => { B(5, 3.4, 4.4, 0.6); K.at(0, 0.6, 2.05, 0, 0, 0, 1, () => K.box(3.9, 2.2, 0.35, fill, 'wet', { r: 0.4 })); K.at(0, 0.7, 2.3, PI / 2, 0, 0, [1, 1, 0.35], () => K.ball(1.6, fill, 'wet', { half: true })); });
};
/** חפיסה עטופה: c — הנייר, f — הכיתוב, t — שורה שנייה */
F.chocwrap = (K, o) => K.at(0, 6.6, 0, -0.32, 0.38, 0, 1, () => {
  const c = o.c || '#a62a22', f = o.f || '#f2c25a'; K.box(17, 11, 1.5, '#d6a043', 'gold', { r: 0.4, mid: true }); K.box(15.2, 11.15, 1.7, c, 'paper', { r: 0.35, mid: true });
  K.at(0, 0, 0.89, 0, 0, 0, 1, () => K.label(14.6, 10.4, (g, W, H) => { g.fillStyle = c; g.fillRect(0, 0, W, H); g.fillStyle = f; g.fillRect(W * 0.05, H * 0.07, W * 0.9, H * 0.025); g.fillRect(W * 0.05, H * 0.9, W * 0.9, H * 0.025); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.font = `900 ${H * 0.34}px Rubik, Arial, sans-serif`; g.fillText('קוביה', W / 2, H * 0.42); if (o.t) { g.font = `700 ${H * 0.13}px Rubik, Arial, sans-serif`; g.fillText(o.t, W / 2, H * 0.73, W * 0.86); } }, { px: 512 }));
});
/** קופסת מתנה פתוחה, 16 שוקולדים */
F.chocbox = (K) => { K.box(18, 2.6, 18, '#6b1f24', 'paper', { r: 0.3 }); K.at(0, 2.3, 0, 0, 0, 0, 1, () => K.box(16.8, 0.4, 16.8, '#e8c98a', 'gold')); for (let i = 0; i < 16; i++) K.at(-6 + (i % 4) * 4, 2.6, -6 + Math.floor(i / 4) * 4, 0, i, 0, 1, () => { const c = [CHOC, '#8a5228', '#efe0c0', '#2f170b'][(i * 7) % 4]; if (i % 3 === 0) K.ball(1.5, c, 'gloss', { half: true }); else if (i % 3 === 1) K.box(2.7, 1.5, 2.7, c, 'gloss', { r: 0.4 }); else K.cyl(1.4, 1.4, c, 'gloss'); K.at(0, 1.5, 0, 0, 0.6, 0, 1, () => K.box(1.7, 0.18, 0.35, '#f2c25a', 'gold')); }); K.at(0, 1.6, -9.2, 1.2, 0, 0, 1, () => { K.at(0, 0, -9.2, 0, 0, 0, 1, () => K.box(18.4, 1, 18.4, '#7d252b', 'paper', { r: 0.3 })); }); K.tube([[-9.2, 0.3, 9.3], [-3, 0.9, 10.4], [3, 0.3, 9.8], [9.2, 0.6, 10.6]], 0.45, '#e3b341', 'satin', { n: 40 }); };

// ---------- נגריית האלון ----------
const OAK = '#c08a4e', OAK2 = '#9c6a36', DRK = '#5d3a20';
F.woodbreadbox = (K) => { K.box(20, 1.2, 13, DRK, 'wood', { r: 0.3 }); K.at(0, 1.2, 0, 0, 0, 0, 1, () => { K.box(18.6, 9, 11.6, OAK, 'wood', { r: 0.3 }); for (let i = 0; i < 9; i++) { const a = (i / 8) * PI * 0.5; K.at(0, 0.8 + sin(a) * 8.4, 5.4 + cos(a) * 1.2 - (1 - cos(a)) * 0.6, -a * 0.8, 0, 0, 1, () => K.box(17.4, 1.05, 0.7, i % 2 ? OAK : OAK2, 'wood', { r: 0.25, mid: true })); } for (const q of [-1, 1]) K.at(q * 9.4, 0, 0, 0, 0, 0, 1, () => K.box(0.9, 9.6, 12.8, OAK2, 'wood', { r: 0.3 })); K.at(0, 9, 0, 0, 0, 0, 1, () => K.box(20, 0.9, 13, DRK, 'wood', { r: 0.3 })); K.at(0, 2.4, 7.2, PI / 2, 0, 0, 1, () => { K.cyl(0.7, 0.8, '#c99b3f', 'brass'); }); }); };
F.cuckoo = (K) => {
  K.at(0, 6, 0, 0, 0, 0, 1, () => { K.box(12, 12, 6, OAK, 'wood', { r: 0.2 }); K.ext('M-6 12L6 12L0 17.5Z', 5.6, OAK, 'wood'); for (const q of [-1, 1]) K.at(q * 4.1, 14.7, 0.4, 0, 0, -q * 0.742, 1, () => K.box(11, 0.9, 8.6, DRK, 'wood', { r: 0.2 }));
    K.at(0, 5.6, 3, PI / 2, 0, 0, 1, () => { K.cyl(4.1, 0.5, CRM, 'satin', { seg: 48 }); K.tor(4.1, 0.35, '#c99b3f', 'brass'); }); for (let i = 0; i < 12; i++) K.at(sin(i * PI / 6) * 3.3, 5.6 + cos(i * PI / 6) * 3.3, 3.6, 0, 0, -i * PI / 6, 1, () => K.box(0.22, i % 3 ? 0.5 : 0.9, 0.12, DRK, 'satin', { mid: true })); K.at(0, 5.6, 3.7, 0, 0, 0.9, 1, () => K.box(0.4, 2.3, 0.14, '#1d1d1f', 'satin')); K.at(0, 5.6, 3.8, 0, 0, -1.05, 1, () => K.box(0.3, 3, 0.14, '#1d1d1f', 'satin'));
    K.at(0, 12, 3, 0, 0, 0, 1, () => { K.box(2.6, 2.9, 0.4, DRK, 'wood', { r: 0.2 }); K.at(0, 1.2, 1, 0, 0, 0, 1, () => { K.ball(0.9, '#3f7fc0', 'satin'); K.at(0, 0.9, 0.3, 0, 0, 0, 1, () => K.ball(0.6, '#3f7fc0', 'satin')); K.at(0, 0.9, 0.8, PI / 2, 0, 0, 1, () => K.cyl(0.24, 0.8, YEL, 'gloss', { r2: 0.02 })); }); }); });
  K.tube([[0, 6.4, 1], [0.8, 0.6, 1]], 0.18, '#c99b3f', 'brass', { n: 4 }); K.at(0.8, 0.2, 0.9, PI / 2, 0, 0, 1, () => K.cyl(1.5, 0.4, '#c99b3f', 'brass')); for (const [x, y] of [[-3.4, 1.8], [3.6, -0.4]]) { K.tube([[x, 6.4, 0], [x, y + 3, 0]], 0.1, '#8f9aa3', 'steel', { n: 2 }); K.at(x, y, 0, 0, 0, 0, 1, () => K.lathe([[0, 0], [0.8, 0.8], [0.95, 2.2], [0.5, 3.4], [0, 3.5]], '#6b4526', 'wood', { n: 16 })); }
};
F.stool = (K) => { K.at(0, 22, 0, 0, 0, 0, 1, () => K.lathe([[0, 0], [7, 0], [7.6, 0.8], [7.4, 1.8], [6, 2], [0, 1.6]], OAK, 'wood', { n: 20, seg: 56 })); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, x = cos(a), z = sin(a); K.tube([[x * 8.4, 0, z * 8.4], [x * 6.8, 11, z * 6.8], [x * 5.2, 22.2, z * 5.2]], 0.95, OAK2, 'wood', { n: 14, taper: (t) => 0.7 + sin(t * PI) * 0.45 }); const b = a + PI / 2, y = 7 + (i % 2) * 2.2, r = 7.4; K.tube([[x * r, y, z * r], [cos(b) * r, y, sin(b) * r]], 0.5, OAK, 'wood', { n: 4 }); } };
export default F;
