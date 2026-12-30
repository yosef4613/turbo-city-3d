// התפאורה של כל חג: מה עומד בכיכר העיר, בשוק ובמקום המיוחד של החג, ומה מופיע בבתים (חלונות, דלתות, מרפסות).
// פונקציות טהורות: מקבלות עט (pen.js) ו-O — { flames, person(...), solid(...), flag(שם) }. בלי three ובלי ctx, ולכן נבדקות גם ב-Node.
// הנוסח: רק מה שרואים ברחוב. בלי כתובות על התפאורה.
import { shade } from './pen.js';

const PI = Math.PI, E = PI / 2, W = -PI / 2, S = PI, N = 0; // לאן הדבר פונה: צפון 0, מזרח π/2, דרום π, מערב ‎−π/2
export const SITES = {
  square: { x: 1961, z: 1720.6, r: 46 },
  market: { x: 1335, z: 1833, r: 40 },
  beach: { x: 884, z: 1596, r: 45 },    // ל"ג בעומר: החוף מול הטיילת
  park: { x: 2744, z: 1667, r: 40 },    // ט"ו בשבט: פארק העיר
  yard: { x: 2594, z: 2443, r: 24 },    // סוכות: החצר של השכן (רחוב בפרברים)
  shul: { x: 1783.5, z: 1131.3, r: 40 }, // שבועות: רחבת בית הכנסת הגדול
};
const PARTY = ['#E2504A', '#F2C14E', '#3F8FD0', '#5FA84B', '#B35CC0', '#F08A3C'];
const WARM = ['#FFD98A', '#FFE9B8', '#FFC45A'];

// ---------- אנשים: גברים, בחורים וילדים ----------
const MEN = [
  { shirt: '#f2f0ea', pants: '#20242c', acc: '#101216', f: 'HAT|JACKET|BEARD', coat: '#1a1d24' }, { shirt: '#f4f2ec', pants: '#23262d', acc: '#101216', f: 'KIPPAH|TUCK|GLASSES|TZITZIT' },
  { shirt: '#dfe8ef', pants: '#2c3340', acc: '#1b2438', f: 'KIPPAH|VEST|BEARD', coat: '#27303c' }, { shirt: '#f2f0ea', pants: '#1f2229', acc: '#141414', f: 'HAT|COAT|BEARD|LONG', coat: '#15171c', kind: 'old' },
];
const kid = (O, x, z, h, coat, pants = '#2b3140', tall = 1.18, f = 'KIPPAH|SWEATER|PEOT') => O.person(x, z, h, { kind: 'kid', h: tall, shirt: '#f4f2ec', pants, coat, acc: '#1c2333', f });
const man = (O, x, z, h, i = 0, tall = 1.74) => O.person(x, z, h, { h: tall, ...MEN[i % MEN.length] });
const seller = (O, x, z, h, coat = '#EFE9DA') => O.person(x, z, h, { h: 1.75, shirt: '#f4f2ec', pants: '#2a2d33', coat, acc: '#15181f', f: 'KIPPAH|VEST|BEARD' });
// ילד בתחפושת: גלימה וכובע מצוירים בתפאורה, על הדמות עצמה
function costume(p, O, x, z, h, kind) {
  const T = 1.2, c = { king: '#7A2FA0', fire: '#C8312B', pilot: '#2C5E9E', gift: '#2F9E6E', clown: '#F0A52E', sailor: '#EDEFF2' }[kind];
  kid(O, x, z, h, c, kind === 'clown' ? '#3F8FD0' : kind === 'sailor' ? '#22406E' : '#2b3140', T);
  p.at(x, O.y(x, z), z, h);
  if (kind === 'king') { p.ring(0, T - 0.02, 0, 0.115, 0.05, '#E9B93A', 8); for (let i = 0; i < 6; i++) p.box(Math.cos(i * 1.047) * 0.1, T + 0.02, Math.sin(i * 1.047) * 0.1, 0.035, 0.07, 0.03, '#F4CE5C'); p.sheet([-0.17, 0.92, -0.13], [0.17, 0.92, -0.13], [0.27, 0.2, -0.26], [-0.27, 0.2, -0.26], '#A32640', '#E9B93A'); }
  if (kind === 'fire') p.cyl(0, T - 0.03, 0, 0.17, 0.15, 0.03, '#D93A2C', 8).ball(0, T, 0, 0.115, '#D93A2C', 7, 4, 1).box(0, T + 0.01, 0.12, 0.06, 0.08, 0.02, '#F2C14E');
  if (kind === 'pilot') p.cyl(0, T - 0.02, 0, 0.12, 0.15, 0.09, '#1F3454', 8, { top: '#EDEFF2' }).box(0, T - 0.02, 0.12, 0.17, 0.02, 0.09, '#101418').box(0, T + 0.01, 0.145, 0.05, 0.04, 0.02, '#E9B93A');
  if (kind === 'gift') p.box(0, 0.42, 0, 0.44, 0.44, 0.36, '#E2504A', { top: '#F4857E' }).box(0, 0.42, 0, 0.08, 0.45, 0.37, '#FFF1C8').box(0, 0.6, 0, 0.45, 0.07, 0.37, '#FFF1C8').ball(-0.06, T + 0.02, 0, 0.06, '#FFF1C8', 5, 3).ball(0.06, T + 0.02, 0, 0.06, '#FFF1C8', 5, 3);
  if (kind === 'clown') p.cyl(0, T - 0.03, 0, 0.1, 0.01, 0.3, '#3F8FD0', 7, { noTop: true }).ball(0, T + 0.28, 0, 0.045, '#FFF1C8', 5, 3).ball(-0.13, T - 0.13, 0, 0.07, '#E8622E', 5, 3).ball(0.13, T - 0.13, 0, 0.07, '#E8622E', 5, 3);
  if (kind === 'sailor') p.cyl(0, T - 0.01, 0, 0.11, 0.13, 0.07, '#F7F7F4', 8).box(0, 0.78, 0.13, 0.12, 0.1, 0.03, '#22406E');
}
// עמודים ושרשראות סביב הכיכר: שני קווים מצפון לדרום ושניים לרוחב, מעל הראש
function garland(p, O, kind, colors) {
  const q = SITES.square, P = [[-23, -30], [4, -31.5], [31, -33], [-19, 26.5], [6, 25], [33, 23.5]].map(([dx, dz]) => [q.x + dx, q.z + dz]);
  for (const [x, z] of P) { p.at(x, O.y(x, z), z, 0).pole(0, 0, 6.6); O.solid(x, z, 0.35, 0.35, 6); }
  p.at(q.x, O.y(q.x, q.z), q.z, 0); // r = מזרח, f = צפון
  const at = (i) => [P[i][0] - q.x, 6.5, q.z - P[i][1]];
  for (const [a, b] of [[0, 1], [1, 2], [3, 4], [4, 5], [2, 5], [0, 3], [1, 4]]) p.chain(at(a), at(b), kind, colors, 1.1);
}
const goods = (p, n, w, fn) => { for (let i = 0; i < n; i++) fn(-w / 2 + (w * (i + 0.5)) / n, i); };
// דוכן במקום: x, z, לאן פונה, רוחב, צבע, ומה מונח עליו (מיקום לרוחב, מספר)
function stall(p, O, x, z, h, w, c, fn, n = 6) { p.at(x, O.y(x, z), z, h).stall(0, 0, w, c); goods(p, n, w - 0.4, fn); O.solid(x, z, Math.abs(Math.cos(h)) > 0.5 ? w : 1.1, Math.abs(Math.cos(h)) > 0.5 ? 1.1 : w, 1.1); const b = p.world(0, -0.85); return b; }
const donut = (p, r, y, f, k, i) => { p.ring(r, y, f, 0.1 * k, 0.07 * k, '#C98A45', 6); p.cyl(r, y, f, 0.095 * k, 0.07 * k, 0.085 * k, '#D79A52', 5, { top: ['#F7EFE4', '#6B3A22', '#C8312B'][i % 3] }); };
const matzaStack = (p, r, y, f, n, k = 1) => { for (let i = 0; i < n; i++) p.cyl(r + (i % 3) * 0.008, y + i * 0.035, f, 0.17 * k, 0.17 * k, 0.018, i % 2 ? '#E8CF9A' : '#DDBB7C', 9); };
const jar = (p, r, y, f, k = 1) => { p.cyl(r, y, f, 0.07 * k, 0.075 * k, 0.13 * k, '#E09A1C', 7).cyl(r, y + 0.13 * k, f, 0.06 * k, 0.06 * k, 0.03 * k, '#F4EBD6', 7); };
const bigBox = (p, r, y, f, w, hh, d, c = '#C89A62') => { p.box(r, y, f, w, hh, d, c, { top: shade(c, 0.2) }).box(r, y + 0.002, f, 0.07, hh + 0.004, d + 0.006, '#EADBB8'); };

// ---------- חנוכה ----------
const hanuka = {
  square(p, O) {
    const q = SITES.square;
    garland(p, O, O.flag('hanuka_lit') || O.flag('light') ? 'bulbs' : 'dark', O.flag('hanuka_white') ? ['#FFFFFF', '#F4F8FF'] : WARM);
    // החנוכייה הגדולה: צפונית למזרקה, פונה דרומה אל הכיכר, על במת אבן
    const x = q.x + 1, z = q.z - 19;
    p.at(x, O.y(x, z), z, S).box(0, 0, 0, 7, 0.35, 3.6, '#D9C7A3', { top: '#EBDDBE' }).box(0, 0.35, 0, 4.2, 0.35, 2.2, '#CDB88F', { top: '#E4D3AC' });
    p.menorah(0, 0.7, 0, 6, '#D9A62E', O.flames, { t: 0.16, seg: 10, arc: 8 }); O.solid(x, z, 7, 3.6, 5); // עם הבמה והלהבות: 5.9 מ'
    // דוכן הסופגניות
    const b = stall(p, O, q.x + 24, q.z - 12, W, 4.4, '#2F6FB4', (r, i) => { p.box(r, 0.92, 0, 0.6, 0.03, 0.62, '#E9E6DF'); for (let k = 0; k < 6; k++) donut(p, r - 0.18 + (k % 3) * 0.18, 0.95, -0.15 + (k > 2 ? 0.3 : 0), 0.8, i + k); }, 6);
    seller(O, b.x, b.z, W, '#F4F1E8'); p.at(q.x + 24, O.y(q.x + 24, q.z - 12) + 2.95, q.z - 12, W).ring(0, 0.1, 0.2, 0.62, 0.34, '#C98A45', 14).ring(0, 0.3, 0.2, 0.58, 0.18, '#F3E6D2', 14); // סופגנייה ענקית על הגג
    man(O, q.x + 21.4, q.z - 12.6, E, 1); kid(O, q.x + 21.2, q.z - 11.4, E, '#3F8FD0'); kid(O, q.x + 20.4, q.z - 10.8, E + 0.3, '#C8503A', '#2b3140', 1.08);
    // סביבונים גדולים, וילדים ששרים מול החנוכייה
    for (const [dx, dz, c, k] of [[-13, -13, '#2F8FD6', 1], [-15.6, -10.2, '#E2A32B', 0.7], [13.5, -15, '#C8413A', 0.8]]) { const X = q.x + dx, Z = q.z + dz; p.at(X, O.y(X, Z), Z, 0.5 + dx).cyl(0, 0, 0, 0.04, 0.62 * k, 0.6 * k, c, 4, { noTop: true }).box(0, 0.6 * k, 0, 0.88 * k, 0.8 * k, 0.88 * k, c, { rot: PI / 4, top: shade(c, 0.35) }).cyl(0, 1.4 * k, 0, 0.09 * k, 0.09 * k, 0.45 * k, shade(c, -0.3), 7); O.solid(X, Z, 0.9 * k, 0.9 * k, 1.4); }
    ['#3F8FD0', '#5FA84B', '#C8503A', '#E2A32B', '#6A55A8'].forEach((c, i) => kid(O, q.x - 4 + i * 1.3, q.z - 11.6 + (i % 2) * 0.9, N, c, '#2b3140', 1.05 + (i % 3) * 0.12)); man(O, q.x + 3.8, q.z - 11, N, 0);
  },
  market(p, O) {
    const q = SITES.market, X = q.x - 4, Z = q.z + 0.5;
    const b = stall(p, O, X, Z, N, 4.2, '#2F6FB4', (r, i) => { for (let k = 0; k < 6; k++) donut(p, r - 0.18 + (k % 3) * 0.18, 0.93, -0.15 + (k > 2 ? 0.3 : 0), 0.8, i + k); }, 6); seller(O, b.x, b.z, N); man(O, X + 0.6, Z - 2, S, 2); kid(O, X - 0.4, Z - 1.9, S, '#5FA84B');
    const c = stall(p, O, X + 8, Z, N, 3.6, '#C99A2E', (r, i) => p.menorah(r, 0.93, 0, 0.5, ['#D9A62E', '#B9C0C6', '#C17A3A'][i % 3], null, { arc: 3, seg: 4 }), 5); seller(O, c.x, c.z, N, '#2b3a55');
    p.at(X + 4, O.y(X + 4, Z - 5), Z - 5, N).box(0, 0, 0, 2.4, 0.35, 1.4, '#D9C7A3').menorah(0, 0.35, 0, 2.6, '#D9A62E', O.flames, { arc: 5 }); O.solid(X + 4, Z - 5, 2.4, 1.4, 2);
  },
  // חנוכייה בחלון או בתיבת זכוכית ליד הדלת
  house(p, F, O) {
    for (const w of F.windows(2)) p.at(w.x, w.y, w.z, F.h).menorahLite(0, 0.02, 0.07, 1.0, '#E0AE34', O.flames);
    const d = F.door; if (d) p.at(d.x, F.y, d.z, F.h).box(d.side, 0, 0.35, 0.7, 0.62, 0.34, '#C9B78F', { top: '#E6D8B4' }).menorahLite(d.side, 0.62, 0.42, 0.62, '#E0AE34', O.flames);
  },
};

// ---------- פורים ----------
const purim = {
  square(p, O) {
    const q = SITES.square; garland(p, O, 'flags', PARTY);
    // במה קטנה לתזמורת הרחוב: תוף, רמקולים ובלונים
    const x = q.x + 1, z = q.z - 18;
    p.at(x, O.y(x, z), z, S).box(0, 0, 0, 8.5, 0.55, 4.4, '#8C5A33', { top: '#B07A48' }).box(0, 0.02, 2.22, 8.4, 0.48, 0.03, '#D8413A'); O.solid(x, z, 8.5, 4.4, 1);
    for (const k of [-1, 1]) p.box(k * 3.4, 0.55, 0.6, 0.9, 1.9, 0.7, '#22262B').cyl(k * 3.4, 1.0, 0.97, 0, 0, 0, '#22262B', 3).ball(k * 3.4, 1.05, 0.93, 0.27, '#4A5058', 8, 4).ball(k * 3.4, 1.85, 0.93, 0.18, '#4A5058', 8, 4).balloons(k * 3.9, -1.4, PARTY, 3);
    p.cyl(0.9, 0.62, -0.5, 0.42, 0.42, 0.5, '#D8413A', 10, { top: '#F4F1EA' }).cyl(1.7, 0.9, -0.2, 0.24, 0.24, 0.26, '#3F8FD0', 9, { top: '#F4F1EA' });
    p.sheet([-4.2, 0.55, -2.1], [4.2, 0.55, -2.1], [4.2, 3.7, -2.1], [-4.2, 3.7, -2.1], '#6A3FA0', '#4F2F7A').chain([-4.2, 3.7, -2], [4.2, 3.7, -2], 'flags', PARTY, 0.5);
    O.person(x - 0.9, z - 0.5, S, { h: 1.76, ...MEN[1], up: 0.55 }); O.person(x + 1.3, z - 0.2, S, { h: 1.72, ...MEN[2], up: 0.55 });
    // רעשנים ענקיים, מסכות ודוכן משלוחי מנות
    for (const [dx, dz, c] of [[-14, -13, '#E2504A'], [14.5, -15, '#3F8FD0']]) { const X = q.x + dx, Z = q.z + dz; p.at(X, O.y(X, Z), Z, S + dx * 0.02).cyl(0, 0, 0, 0.5, 0.4, 0.3, '#6F4C2C', 10).cyl(0, 0.3, 0, 0.08, 0.08, 2.0, '#8C5A33', 8).box(0.45, 2.1, 0, 1.5, 0.9, 0.5, c, { top: shade(c, 0.35), bottom: true }).box(0.45, 2.44, 0.26, 1.2, 0.16, 0.03, '#FFF1C8').cyl(0, 2.05, 0, 0.17, 0.17, 1.1, '#F2C14E', 8); O.solid(X, Z, 0.9, 0.9, 2); }
    const b = stall(p, O, q.x + 24, q.z - 12, W, 4.6, '#B35CC0', (r, i) => p.basket(r, 0.92, 0, 0.85, PARTY[i % 6], i), 6); seller(O, b.x, b.z, W); man(O, q.x + 21.4, q.z - 12.8, E, 0);
    ['king', 'fire', 'pilot', 'gift', 'clown', 'sailor'].forEach((k, i) => costume(p, O, q.x - 5 + i * 1.9, q.z - 11 + (i % 2) * 1.3, N + (i - 2) * 0.08, k)); costume(p, O, q.x + 20.6, q.z - 10.4, E, 'king'); man(O, q.x - 7, q.z - 9.8, N, 3);
  },
  market(p, O) {
    const q = SITES.market, X = q.x - 5, Z = q.z + 0.5;
    const b = stall(p, O, X, Z, N, 4.6, '#B35CC0', (r, i) => p.basket(r, 0.92, 0, 0.85, PARTY[i % 6], i), 6); seller(O, b.x, b.z, N); costume(p, O, X - 0.8, Z - 2.1, S, 'pilot'); costume(p, O, X + 0.6, Z - 2.4, S, 'clown');
    const c = stall(p, O, X + 9, Z, N, 4.2, '#E8A02E', (r, i) => { p.cyl(r, 0.92, 0, 0.17, 0.17, 0.05, '#E9E6DF', 8); for (let k = 0; k < 4; k++) p.cyl(r + (k % 2 ? 0.08 : -0.08), 0.97 + (k > 1 ? 0.06 : 0), k > 1 ? 0.04 : -0.04, 0.09, 0.07, 0.05, k % 2 ? '#C98A45' : '#D9A25C', 3, { top: ['#3A2418', '#8E2A2A'][i % 2] }); }, 6); seller(O, c.x, c.z, N, '#F4F1E8'); costume(p, O, X + 8.4, Z - 2.2, S, 'fire'); man(O, X + 9.6, Z - 2.1, S, 1);
    p.at(X + 4.4, O.y(X + 4.4, Z - 4), Z - 4, N).box(0, 0, 0, 0.7, 0.9, 0.7, '#8C5A33').balloons(0, 0, PARTY, 2.2); O.solid(X + 4.4, Z - 4, 0.7, 0.7, 1);
  },
  // משלוח מנות ליד הדלת, ושרשרת דגלונים מעליה
  house(p, F, O, R) {
    const d = F.door; if (d) { p.at(d.x, F.y, d.z, F.h); for (let i = 0, n = 1 + Math.floor(R() * 3); i < n; i++) p.basketLite(d.side + i * 0.5, 0, 0.42 + (i % 2) * 0.2, 1.1, PARTY[Math.floor(R() * 6)], i); }
    const L = Math.min(F.L - 1, 7); if (L > 3 && !F.store) p.at(F.mx, F.y, F.mz, F.h).chain([-L / 2, 2.95, 0.12], [L / 2, 2.95, 0.12], 'flags', PARTY, 0.18);
  },
};

// ---------- פסח ----------
const pesach = {
  square(p, O) { // חלוקת קמחא דפסחא: אוהל, שולחנות וערמות ארגזים
    const q = SITES.square, x = q.x + 4, z = q.z - 17, Y = O.y(x, z);
    p.at(x, Y, z, S); for (const a of [-6, 0, 6]) for (const b of [-2.6, 2.6]) p.pole(a, b, 3.1, '#C9CED2');
    for (let i = 0; i < 8; i++) { const a = -6.3 + i * 1.575, b = a + 1.575, c = i % 2 ? '#FFFFFF' : '#3E8E6A'; p.sheet([a, 3.1, -2.9], [b, 3.1, -2.9], [b, 4, 0], [a, 4, 0], c, shade(c, -0.25)).sheet([a, 3.1, 2.9], [b, 3.1, 2.9], [b, 4, 0], [a, 4, 0], c, shade(c, -0.25)).sheet([a, 3.1, 2.9], [b, 3.1, 2.9], [b, 2.8, 2.92], [a, 2.8, 2.92], c); }
    for (const a of [-4, 0, 4]) { p.table(a, 1.5, 3, 0.9); for (let i = 0; i < 5; i++) bigBox(p, a - 1.15 + i * 0.57, 0.86, 1.5, 0.46, 0.34, 0.5, i % 2 ? '#C89A62' : '#B9854E'); const w = p.world(a, 1.5); O.solid(w.x, w.z, 3, 0.9, 1); }
    for (let i = 0; i < 12; i++) bigBox(p, -5 + (i % 6) * 0.95 + (i > 5 ? 0.3 : 0), i > 5 ? 0.62 : 0, -1.4, 0.85, 0.6, 0.7, ['#C89A62', '#B9854E', '#D3A871'][i % 3]);
    if (!O.flag('chol')) for (let i = 0; i < 6; i++) p.box(1.6 + (i % 3) * 0.75, i > 2 ? 0.3 : 0, -1.4, 0.68, 0.3, 0.5, '#EFE7D2', { top: '#FFFFFF' }); // שקי קמח — רק לפני החג
    for (const [a, c] of [[4.1, '#C77B3A'], [4.9, '#D8A05A']]) p.crate(a, 0, -1.3, 0.7, 0.55, c).crate(a, 0.34, -1.3, 0.7, 0.55, ['#E07B2A', '#D8622A']);
    const b = stall(p, O, q.x + 26, q.z - 6, W, 4, '#C9973F', (r, i) => matzaStack(p, r, 0.92, 0, 6 + (i % 3) * 2), 7); seller(O, b.x, b.z, W, '#F6F3EA');
    seller(O, x + 4, z - 0.2, S); seller(O, x, z + 0.1, S, '#2F6E55'); man(O, x - 0.6, z + 3.1, N, 0); man(O, x + 3.4, z + 3.3, N, 2); kid(O, x - 1.6, z + 3.2, N, '#3F8FD0');
  },
  market(p, O) { // מאפיית המצות: תנור לבנים בוער, שולחן ארוך וערמות מצות
    const q = SITES.market, X = q.x + 4, Z = q.z + 1, Y = O.y(X, Z);
    const bake = !O.flag('chol'); p.at(X, Y, Z, N);
    if (bake) { p.box(-3.4, 0, -0.6, 3.2, 1.0, 2.6, '#A9603E', { top: '#8D4E32' }); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI, b = ((i + 1) / 6) * PI, P = (k, f) => [-3.4 - Math.cos(k) * 1.45, 1.0 + Math.sin(k) * 1.15, f]; p.face(P(a, 0.6), P(b, 0.6), P(b, -1.8), P(a, -1.8), [-Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0], i % 2 ? '#B96C48' : '#A9603E').tri(P(a, 0.6), P(b, 0.6), [-3.4, 1.0, 0.6], '#9A5638'); }
      p.mat('glow').box(-3.4, 1.05, 0.62, 1.1, 0.5, 0.03, '#FF8A2A').box(-3.4, 1.08, 0.64, 0.7, 0.28, 0.03, '#FFD36A').mat().box(-3.4, 1.0, 0.64, 1.4, 0.07, 0.3, '#6F4433').cyl(-3.4, 1.9, -1.2, 0.3, 0.24, 2.4, '#8D4E32', 8); O.solid(X - 3.4, Z + 0.6, 3.2, 2.6, 2.2); p.at(X, Y, Z, N); }
    p.table(1.4, 0.2, 5, 1.1, '#F8F5EC'); for (let i = 0; i < 5; i++) p.cyl(-0.4 + i * 0.75, 0.87, 0.15 + (i % 2) * 0.15, 0.24, 0.24, 0.012, '#EBD7A6', 10); matzaStack(p, 3.3, 0.86, 0, 12); matzaStack(p, 3.5, 0.86, 0.4, 7); O.solid(X + 1.4, Z - 0.2, 5, 1.1, 1);
    if (bake) p.beam([-2.2, 1.0, 1.2], [-0.9, 1.35, 1.9], 0.05, '#B98A52'); for (let i = 0; i < 6; i++) bigBox(p, 4.9 + (i % 2) * 0.62, Math.floor(i / 2) * 0.42, -0.4, 0.56, 0.4, 0.56, '#D9B779');
    seller(O, X + 0.2, Z + 0.9, N, '#F6F3EA'); seller(O, X + 2, Z + 0.9, N, '#F6F3EA'); if (bake) O.person(X - 1.6, Z - 1.4, W + 0.6, { h: 1.76, shirt: '#f4f2ec', pants: '#2a2d33', coat: '#F6F3EA', acc: '#fdfdfb', f: 'KIPPAH|VEST|BEARD' }); man(O, X + 1.6, Z - 2.2, S, 0); man(O, X + 3.4, Z - 2.3, S, 1); kid(O, X + 2.4, Z - 2.2, S, '#5FA84B');
  },
  // ניקיונות: אדם מנגב את החלון, או דלי ומטלית על האדן; ודלי עם מגב ליד הדלת. בחול המועד — עציץ ליד הדלת
  house(p, F, O, R) {
    const PAIL = ['#2F8FD6', '#E2504A', '#F2C14E'], d = F.door;
    if (O.flag('chol')) { if (d) p.at(d.x, F.y, d.z, F.h).pot(d.side, 0, 0.45, 1.3).flowers(d.side, 0.38, 0.45, 1.4, BLOOM, F.id % 7); return; }
    F.windows(4).filter((w) => !F.store || w.f > 0).slice(0, 2).forEach((w, i) => { p.at(w.x, w.y, w.z, F.h).box(0, -0.09, 0.17, 1.36, 0.09, 0.36, '#EFE8DA'); if (i === 0 && R() < 0.75) cleaner(p, Math.floor(R() * 4), R() < 0.5 ? -1 : 1); else { pail(p, -0.4, 0, 0.18, PAIL[Math.floor(R() * 3)]); rag(p, 0.22, 0.02, 0.35, ['#F2D34A', '#F4A7B4', '#8FD0E8'][Math.floor(R() * 3)]); } });
    if (d && R() < 0.7) { p.at(d.x, F.y, d.z, F.h); pail(p, d.side, 0, 0.5, PAIL[Math.floor(R() * 3)]); p.beam([d.side + 0.35, 0.05, 0.6], [d.side + 0.22, 1.35, 0.08], 0.035, '#B98A52').box(d.side + 0.35, 0, 0.6, 0.34, 0.08, 0.12, '#E9E6DF'); }
  },
};
const FOAM = [[-0.06, 0.03, 0.09], [0.07, -0.02, 0.08]];
// דלי עם ידית וקצף
function pail(p, r, y, f, c) { p.cyl(r, y, f, 0.13, 0.18, 0.31, c, 7, { top: '#CFE6EE' }); for (const [a, b, k] of FOAM) p.ball(r + a, y + 0.32, f + b, k, '#FFFFFF', 5, 2); let q = null; for (let i = 0; i <= 3; i++) { const a = PI * (i / 3), e = [r - Math.cos(a) * 0.18, y + 0.29 + Math.sin(a) * 0.23, f + 0.02]; if (q) p.sheet(q, e, [e[0], e[1] - 0.025, e[2]], [q[0], q[1] - 0.025, q[2]], '#6E757A'); q = e; } }
// מטלית שתלויה מהאדן, עם קפלים ופסים
function rag(p, r, y, f, c) { const n = 5, w = 0.62, z = (i) => f + 0.03 + (i % 2) * 0.05; for (let i = 0; i < n; i++) { const a = r - w / 2 + (w * i) / n, b = a + w / n; p.sheet([a, y, f - 0.22], [b, y, f - 0.22], [b, y, z(i + 1)], [a, y, z(i)], c); for (const [t, u, q] of [[0, -0.36, c], [-0.36, -0.44, '#FFFFFF'], [-0.44, -0.56 - (i % 2) * 0.03, c]]) p.sheet([a, y + t, z(i)], [b, y + t, z(i + 1)], [b, y + u, z(i + 1)], [a, y + u, z(i)], shade(q, i % 2 ? -0.12 : 0.05)); } }
// גבר בחלון, מהמותניים ומעלה, מנגב את הזגוגית ביד מורמת; הקצף — על הזגוגית
function cleaner(p, i, s) {
  const skin = ['#d9a583', '#c99673', '#e0b594', '#b98562'][i], vest = ['#27303c', '#2F6E55', '#3b332c', '#2b3a55'][i], hair = ['#2a1d14', '#4a3322', '#8b8680', '#1c1612'][i], x = -0.2 * s, W0 = '#F4F2EC';
  p.lathe(x, 0, 0.14, [[0.2, 0, vest], [0.22, 0.3, vest], [0.23, 0.46, vest], [0.15, 0.56, W0], [0.065, 0.6, skin], [0.06, 0.66, skin]], 8);
  p.ball(x, 0.77, 0.15, 0.125, skin, 7, 5, 1.12).ball(x, 0.8, 0.125, 0.13, hair, 6, 4, 1.05).cyl(x, 0.9, 0.12, 0.1, 0.055, 0.045, '#14161a', 7).ball(x, 0.7, 0.19, 0.095, hair, 5, 3, 1.1);
  p.beam([x + 0.2 * s, 0.48, 0.14], [x + 0.42 * s, 0.66, 0.26], 0.105, W0).beam([x + 0.42 * s, 0.66, 0.26], [x + 0.5 * s, 0.93, 0.17], 0.09, W0).ball(x + 0.51 * s, 0.98, 0.15, 0.06, skin, 6, 4).box(x + 0.52 * s, 0.94, 0.08, 0.26, 0.18, 0.05, '#F2D34A');
  p.beam([x - 0.2 * s, 0.48, 0.14], [x - 0.3 * s, 0.2, 0.3], 0.105, W0).beam([x - 0.3 * s, 0.2, 0.3], [x - 0.2 * s, 0.04, 0.32], 0.09, skin);
  for (let k = 0; k < 4; k++) p.ball(x + (0.3 + (k % 4) * 0.12) * s, 1.12 + Math.sin(k * 2.1) * 0.1, 0.05, 0.05 + (k % 3) * 0.02, '#FFFFFF', 4, 2);
  pail(p, 0.5 * s, 0, 0.2, '#2F8FD6');
}

// ---------- ל"ג בעומר ----------
const PLANK = ['#A9774A', '#BE8C58', '#8C6238', '#C79A66'];
function woodpile(p, r, f, k, n, seed = 0) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + seed, l = 2.3 * k * (0.85 + (i % 3) * 0.12); p.beam([r + Math.cos(a) * 1.15 * k, 0.02, f + Math.sin(a) * 1.15 * k], [r - Math.cos(a) * 0.12 * k, l, f - Math.sin(a) * 0.12 * k], 0.13 * k, PLANK[i % 4]); } }
const omer = {
  beach(p, O) {
    const q = SITES.beach, spots = [[0, 0, 1.9], [-3, 17, 1.1], [3, 31, 1.0], [-3, -18, 1.15]];
    spots.forEach(([dx, dz, k], i) => {
      const x = q.x + dx, z = q.z + dz; p.at(x, O.y(x, z), z, 0); woodpile(p, 0, 0, k, i ? 9 : O.flag('omer_wood') ? 18 : 7, i);
      for (let a = 0; a < 9; a++) p.ball(Math.cos(a * 0.7) * 1.5 * k, 0.06, Math.sin(a * 0.7) * 1.5 * k, 0.2 * k, a % 2 ? '#8F8A80' : '#A8A296', 5, 3, 0.7);
      O.fire(x, z, k, i); O.solid(x, z, 2 * k, 2 * k, 1.6);
      for (let b = 0; b < (i ? 2 : 4); b++) { const a = 0.6 + b * (i ? 2.6 : 1.45), R = 2.7 * k + 0.6; p.cyl(Math.cos(a) * R, 0, Math.sin(a) * R, 0.2, 0.2, 0.42, '#7A5533', 7, { top: '#C9A274' }); }
      const n = i ? 3 : 6; for (let b = 0; b < n; b++) { const a = 0.2 + b * (6.2832 / n), R = 2.6 * k + 1.3, X = x + Math.cos(a) * R, Z = z + Math.sin(a) * R, h = Math.atan2(x - X, -(z - Z)); if (b % 3 === 2) man(O, X, Z, h, b + i); else kid(O, X, Z, h, PARTY[(b + i) % 6], '#2b3140', 1.08 + (b % 3) * 0.12); }
    });
    // ערמת הקרשים של הילדים ועגלה
    const x = q.x + 5, z = q.z - 9; p.at(x, O.y(x, z), z, 0.4); for (let i = 0; i < (O.flag('omer_wood') ? 14 : 5); i++) p.box((i % 2) * 0.1, Math.floor(i / 5) * 0.09, -0.5 + (i % 5) * 0.24, 2.5, 0.08, 0.2, PLANK[i % 4], { rot: (i % 3) * 0.05 });
    p.box(-2.6, 0.32, 0, 1.1, 0.4, 0.7, '#C8413A', { top: '#7A2A24' }); for (const a of [-1, 1]) for (const b of [-1, 1]) p.cyl(-2.6 + a * 0.4, 0, b * 0.38, 0.16, 0.16, 0.3, '#23272B', 7);
  },
  market(p, O) { const q = SITES.market, X = q.x - 3, Z = q.z + 0.5; const b = stall(p, O, X, Z, N, 4.2, '#C8622E', (r, i) => (i % 2 ? p.crate(r, 0.92, 0, 0.55, 0.6, ['#C9A070', '#B98A5A']) : p.crate(r, 0.92, 0, 0.55, 0.6, ['#E07B2A']))); seller(O, b.x, b.z, N); kid(O, X - 0.5, Z - 2, S, '#3F8FD0'); kid(O, X + 0.5, Z - 2.1, S, '#E2A32B', '#2b3140', 1.3); p.at(X + 7, O.y(X + 7, Z), Z, 0.3); for (let i = 0; i < 9; i++) p.box((i % 2) * 0.08, Math.floor(i / 3) * 0.1, -0.35 + (i % 3) * 0.33, 2.4, 0.09, 0.26, PLANK[i % 4]); O.solid(X + 7, Z, 2.4, 1.2, 0.5); },
  // קרשים וענפים שאספו הילדים, ליד הדלת
  house(p, F, O, R) { const d = F.door; if (!d || R() < 0.3) return; p.at(d.x, F.y, d.z, F.h); for (let i = 0; i < 4; i++) p.beam([d.side + 0.1 + i * 0.16, 0, 0.5 + (i % 2) * 0.12], [d.side + 0.2 + i * 0.13, 1.25 + (i % 3) * 0.3, 0.06], 0.085, PLANK[i % 4]); for (let i = 0; i < 3; i++) p.box(d.side + 0.3, i * 0.09, 0.75, 1.15, 0.08, 0.16, PLANK[(i + 1) % 4], { rot: i * 0.12 }); },
};

// ---------- שבועות ----------
const BLOOM = ['#E86A92', '#FFFFFF', '#F2C14E', '#B35CC0', '#E2504A'];
const shavuot = {
  square(p, O) {
    const q = SITES.square; garland(p, O, 'leaves', BLOOM);
    // שלושה שערי פרחים בשביל מהמזרקה צפונה
    for (let k = 0; k < 3; k++) { const x = q.x + 1, z = q.z - 12 - k * 4.4; p.at(x, O.y(x, z), z, S); for (let i = 0; i <= 14; i++) { const a = PI * (i / 14), X = -Math.cos(a) * 2.1, Y = i === 0 || i === 14 ? 0.3 : 1.3 + Math.sin(a) * 1.9; p.ball(X, Y, 0, 0.34, i % 2 ? '#4E8B3A' : '#6BA84A', 6, 4).ball(X, Y + 0.12, 0.28, 0.13, BLOOM[(i + k) % 5], 6, 3).ball(X + 0.14, Y - 0.1, 0.27, 0.1, BLOOM[(i + k + 2) % 5], 5, 3); } for (const s of [-1, 1]) { p.box(s * 2.1, 0, 0, 0.1, 1.5, 0.1, '#7A5533'); O.solid(x + s * 2.1, z, 0.6, 0.6, 1.8); } }
    for (let i = 0; i < 12; i++) { const a = i * 0.5236, x = q.x + Math.cos(a) * 9.4, z = q.z + Math.sin(a) * 9.4; p.at(x, O.y(x, z), z, a).pot(0, 0, 0, 1.7).flowers(0, 0.48, 0, 1.9, BLOOM, i); }
    const b = stall(p, O, q.x + 24, q.z - 12, W, 4.6, '#5FA84B', (r, i) => p.pot(r, 0.92, 0, 0.7).flowers(r, 1.12, 0, 1.0, [BLOOM[i % 5], BLOOM[(i + 1) % 5]], i), 6); seller(O, b.x, b.z, W, '#3E7A4A'); man(O, q.x + 21.4, q.z - 12.4, E, 0); kid(O, q.x + 21.2, q.z - 11, E, '#FFFFFF');
  },
  market(p, O) { const q = SITES.market, X = q.x - 5, Z = q.z + 0.5; const b = stall(p, O, X, Z, N, 4.6, '#5FA84B', (r, i) => p.pot(r, 0.92, 0, 0.7).flowers(r, 1.12, 0, 1, [BLOOM[i % 5], BLOOM[(i + 1) % 5]], i)); seller(O, b.x, b.z, N, '#3E7A4A'); man(O, X, Z - 2, S, 2);
    const c = stall(p, O, X + 9, Z, N, 4.2, '#F4EFE2', (r, i) => (i % 2 ? p.cyl(r, 0.92, 0, 0.2, 0.2, 0.14, '#F6EBCB', 10, { top: '#FFF7DF' }) : p.cyl(r, 0.92, 0, 0.17, 0.17, 0.2, '#EFC65A', 9, { top: '#F6DC8E' })), 6); seller(O, c.x, c.z, N, '#F6F3EA'); kid(O, X + 8.6, Z - 2, S, '#3F8FD0'); for (let i = 0; i < 6; i++) { const x = X + 2.6 + (i % 3) * 1.1, z = Z - 0.4 - Math.floor(i / 3); p.at(x, O.y(x, z), z, 0).pot(0, 0, 0, 1.4).flowers(0, 0.4, 0, 1.6, BLOOM, i); } },
  shul(p, O) { // הרחבה של בית הכנסת: שדרת עציצים, ושלושה סידורי פרחים שהשחקן מניח
    const q = SITES.shul, a = 0.0595, at = (v, s) => [q.x + v * Math.cos(a) + s * Math.sin(a), q.z - v * Math.sin(a) + s * Math.cos(a)];
    for (let i = 0; i < 10; i++) { const [x, z] = at(i % 2 ? 6 : -6, -12 + Math.floor(i / 2) * 5.6); p.at(x, O.y(x, z), z, i).pot(0, 0, 0, 1.8).flowers(0, 0.5, 0, 2, BLOOM, i); O.solid(x, z, 0.7, 0.7, 1); }
    [[-10, -9], [10, -9], [0, 14]].forEach(([v, s], i) => { const [x, z] = at(v, s); if (!O.flag('shavuot_' + (i + 1))) return; p.at(x, O.y(x, z), z, S); if (i < 2) { p.box(0, 0, 0, 2.6, 0.6, 1.1, '#A9653C', { top: '#4A3424' }); for (let k = 0; k < 4; k++) p.flowers(-0.95 + k * 0.63, 0.6, 0, 2.1, BLOOM, k + i); O.solid(x, z, 2.6, 1.1, 1.2); } else { for (let k = 0; k <= 14; k++) { const t = PI * (k / 14), X = -Math.cos(t) * 2.6, Y = 0.3 + Math.sin(t) * 3.2; p.ball(X, Y, 0, 0.36, k % 2 ? '#4E8B3A' : '#6BA84A', 6, 4).ball(X, Y + 0.12, 0.3, 0.14, BLOOM[k % 5], 6, 3).ball(X + 0.14, Y - 0.1, -0.3, 0.12, BLOOM[(k + 2) % 5], 5, 3); } } });
  },
  // ירק ופרחים: אדנית בחלון, ושני עציצים וקשת ירוקה סביב הדלת
  house(p, F, O, R) {
    for (const w of F.windows(2)) { p.at(w.x, w.y, w.z, F.h).box(0, -0.2, 0.2, 1.1, 0.2, 0.26, '#A9653C'); for (let i = 0; i < 4; i++) p.ball(-0.4 + i * 0.27, 0.06, 0.2, 0.16, i % 2 ? '#4E8B3A' : '#6BA84A', 4, 2).ball(-0.42 + i * 0.27, 0.17, 0.27, 0.075, BLOOM[Math.floor(R() * 5)], 4, 2); }
    const d = F.door; if (d) { p.at(d.x, F.y, d.z, F.h); const w = d.w / 2 + 0.3; if (!F.store) for (let i = 0; i < 9; i++) { const t = i / 8, X = -w + 2 * w * t; p.ball(X, 2.55 + Math.sin(t * PI) * 0.18, 0.16, 0.18, i % 2 ? '#4E8B3A' : '#6BA84A', 4, 2); if (i % 2) p.ball(X, 2.5 + Math.sin(t * PI) * 0.18, 0.3, 0.08, BLOOM[(i + F.id) % 5], 4, 2); } p.pot(d.side, 0, 0.45, 1.3).ball(d.side, 0.62, 0.45, 0.36, '#4E8B3A', 5, 3); for (let i = 0; i < 5; i++) p.ball(d.side + Math.cos(i * 1.26) * 0.27, 0.72 + (i % 2) * 0.14, 0.45 + Math.sin(i * 1.26) * 0.27, 0.11, BLOOM[(i + F.id) % 5], 4, 2); }
  },
};

// ---------- סוכות ----------
const CLOTH = ['#EDE3CC', '#C9DCE8', '#E8CFC0', '#D8E2C4', '#E9D79A'];
const sukkot = {
  square(p, O) {
    const q = SITES.square; garland(p, O, 'leaves', ['#D8342C', '#F2A93B', '#7A3FA0']);
    const x = q.x + 2, z = q.z - 17; p.at(x, O.y(x, z), z, S).sukkah(0, 0, 0, 11, 6, 3.2, '#EDE3CC'); for (const s of [-1, 1]) O.solid(x + s * 5.5, z, 0.2, 6, 3); O.solid(x, z - 3, 11, 0.2, 3); O.solid(x, z - 1.2, 6, 2, 1);
    p.at(x, O.y(x, z), z, S); for (let i = 0; i < 6; i++) p.cyl(-2.5 + i, 0.74, -1.2, 0.09, 0.05, 0.14, '#C9D2D8', 7).cyl(-2 + i, 0.74, -1.0, 0.14, 0.14, 0.02, '#FFFFFF', 8);
    man(O, x - 3.8, z + 0.6, 0.4, 0); man(O, x + 3.6, z + 0.8, -0.5, 2); kid(O, x + 1.6, z + 2, N, '#3F8FD0'); kid(O, x - 1.4, z + 2.4, N, '#E2A32B');
    // הכנות: ערמת סכך וקרשים
    const X = q.x + 25, Z = q.z - 10; p.at(X, O.y(X, Z), Z, 0.2); for (let i = 0; i < 12; i++) p.box((i % 3) * 0.12, Math.floor(i / 4) * 0.16, -0.8 + (i % 4) * 0.5, 3.4, 0.14, 0.46, ['#4E8B3A', '#6B9E44', '#3F7A33'][i % 3], { rot: (i % 5) * 0.03 }); O.solid(X, Z, 3.4, 2.2, 0.6); seller(O, X - 2.6, Z + 0.4, W);
  },
  market(p, O) { // שוק ארבעת המינים
    const q = SITES.market, Z = q.z + 0.5;
    const etrog = (r, i) => { p.box(r, 0.92, 0, 0.3, 0.14, 0.24, '#F4F1EA', { top: '#E4DFD0' }).ball(r, 1.1, 0, 0.08, i % 3 ? '#F2D23A' : '#E4DA4A', 6, 4, 1.35).box(r, 0.92, 0.32, 0.3, 0.14, 0.24, '#F4F1EA', { top: '#E4DFD0' }).ball(r, 1.1, 0.32, 0.08, '#EFCB2E', 6, 4, 1.35); };
    const lulav = (r) => { for (let k = 0; k < 3; k++) p.beam([r + k * 0.07, 0.92, 0.25], [r + k * 0.09 - 0.05, 2.1, -0.35], 0.035, k % 2 ? '#7FA04A' : '#8FB25A'); };
    const greens = (r, i) => { p.cyl(r, 0.92, 0, 0.13, 0.15, 0.24, '#3F6E9A', 7, { top: '#2E4A2A' }); for (let k = 0; k < 4; k++) p.beam([r, 1.1, 0], [r + Math.cos(k * 1.6) * 0.18, 1.62, Math.sin(k * 1.6) * 0.18], 0.06, i % 2 ? '#3F7A33' : '#7DAA52'); };
    [[-13, '#E2B12E', etrog, 7], [-5.5, '#5FA84B', lulav, 8], [2, '#3E8E6A', greens, 6], [9.5, '#E2B12E', etrog, 7]].forEach(([dx, c, fn, n], i) => { const X = q.x + dx, b = stall(p, O, X, Z, N, 5, c, fn, n); seller(O, b.x, b.z, N, i % 2 ? '#2F6E55' : '#EFE9DA'); man(O, X - 0.8, Z - 2, S, i); if (i % 2) kid(O, X + 0.5, Z - 2.1, S, PARTY[i]); else man(O, X + 1, Z - 2.2, S + 0.2, i + 1); });
    p.at(q.x + 3, O.y(q.x + 3, q.z - 3), q.z - 3, 0); for (let i = 0; i < 14; i++) p.beam([-1.2 + i * 0.18, 0.05, -0.4], [-1.3 + i * 0.19, 0.25 + (i % 3) * 0.12, 1.4], 0.05, i % 2 ? '#7FA04A' : '#8FB25A');
  },
  yard(p, O) { // הסוכה שבונים לשכן: מסגרת, דפנות, סכך וקישוטים — לפי מה שכבר נעשה
    const q = SITES.yard, k = [1, 2, 3, 4].filter((i) => O.flag('sukkot_' + i)).length, Y = O.y(q.x, q.z); p.at(q.x, Y, q.z, S);
    if (k) { p.sukkah(0, 0, 0, 4.4, 3.4, 2.5, '#C9DCE8', { part: [0, 0.5, 2, 3, 4][k] }); for (const s of [-1, 1]) O.solid(q.x + s * 2.2, q.z, 0.2, 3.4, 2.4); if (k > 1) O.solid(q.x, q.z - 1.7, 4.4, 0.2, 2.4); }
    if (k < 3) { p.at(q.x - 4.2, O.y(q.x - 4.2, q.z + 1), q.z + 1, 0.2); for (let i = 0; i < 6 - k * 2; i++) p.box(0, i * 0.08, -0.2 + (i % 3) * 0.2, 2.2, 0.07, 0.12, PLANK[i % 4]); }
  },
  // סוכה בראש עמודת המרפסות, או ליד הכניסה לבית
  house(p, F, O, R) {
    let done = false;
    for (const t of F.tops) { if (done && R() < 0.5) continue; done = true; p.at(t.x, t.y, t.z, F.hOf(t)).sukkah(0, 0, t.dep / 2 + 0.05, Math.min(4.4, t.w * 0.94), t.dep, 2.1, CLOTH[Math.floor(R() * 5)], { simple: true }); }
    if (!done && !F.store && F.road > 8 && F.L > 7 && F.floors < 4) { const s = R() < 0.5 ? -1 : 1, r = s * (F.L / 2 - 1.7); p.at(F.mx, F.y, F.mz, F.h); const o = p.world(r, 1.5); if (Math.abs(r - F.doorR) > 2.4 && O.free(o.x, o.z, 1.7)) { p.sukkah(r, 0, 1.5, 2.9, 2.5, 2.25, CLOTH[Math.floor(R() * 5)], { simple: R() < 0.4 }); const w = p.world(r, 1.5); O.solid(w.x, w.z, 2.6, 2.6, 2.2); } }
  },
};

// ---------- ט"ו בשבט ----------
const FRUIT = [['#8A4A2A', '#6E3A20'], ['#6A2F55', '#7A3F6E'], ['#E07B2A', '#F0A03A'], ['#C8413A', '#D8622A'], ['#7A9A3A', '#94B04A']];
// שנת שמיטה: שולחנות ארוכים עם פירות, ילדים סביבם — בלי שתילים, בורות או כלי גינון
function fruitTable(p, O, q) {
  for (const s of [-1, 1]) { const x = q.x + s * 3.2; p.at(x, O.y(x, q.z), q.z, S).table(0, 0, 5.4, 1.2, s > 0 ? '#F8F5EC' : '#E4EFD8'); for (let i = 0; i < 8; i++) p.crate(-2.1 + (i % 4) * 1.4, 0.86, i > 3 ? 0.3 : -0.3, 0.6, 0.5, FRUIT[(i + (s > 0 ? 2 : 0)) % 5], i); O.solid(x, q.z, 5.4, 1.2, 1); }
  for (let i = 0; i < 5; i++) kid(O, q.x - 5 + i * 2.4, q.z + 1.7, N, PARTY[i], '#2b3140', 1.05 + (i % 3) * 0.12); man(O, q.x + 6.6, q.z + 1.2, W, 1); man(O, q.x - 6.6, q.z + 0.6, E, 3);
}
const shvat = {
  park(p, O) { // חורשה חדשה: בורות, שתילים, עגלה ומשפכים. השתילים שהשחקן נטע נשארים
    if (O.flag('shmita')) { fruitTable(p, O, SITES.park); return; }
    const q = SITES.park, on = (i) => i < 12 || O.flag('shvat_' + (i - 11));
    for (let i = 0; i < 15; i++) { const x = q.x - 8 + (i % 5) * 4, z = q.z - 5 + Math.floor(i / 5) * 4.4; p.at(x, O.y(x, z), z, i).cyl(0, -0.05, 0, 0.75, 0.55, 0.14, '#5E4430', 9, { top: '#4A3424' }); if (on(i)) { p.tree(0, 0.05, 0, 1 + (i % 3) * 0.14, ['#5E9A3E', '#7FAE4A', '#4E8B3A'][i % 3]).beam([0.22, 0, 0], [0.16, 1.15, 0], 0.04, '#B98A52'); O.solid(x, z, 0.3, 0.3, 1.6); } }
    const X = q.x + 13, Z = q.z; p.at(X, O.y(X, Z), Z, W).box(0, 0.35, 0, 2.6, 0.5, 1.3, '#3E8E6A', { top: '#4A3424' }); for (const a of [-0.8, 0.8]) for (const b of [-0.7, 0.7]) p.cyl(a, 0, b, 0.26, 0.26, 0.5, '#23272B', 8); for (let i = 0; i < 8; i++) p.pot(-0.95 + (i % 4) * 0.62, 0.85, i > 3 ? 0.3 : -0.3, 0.8).tree(-0.95 + (i % 4) * 0.62, 1.05, i > 3 ? 0.3 : -0.3, 0.5); O.solid(X, Z, 1.4, 2.7, 1.4);
    [[-6.6, -3.2, 0], [-2.4, 1.2, 1], [5.6, 1.4, 2], [9.6, -2.4, 3]].forEach(([dx, dz, i]) => { const x = q.x + dx, z = q.z + dz; if (i % 2) man(O, x, z, dx > 0 ? W : E, i); else kid(O, x, z, dx > 0 ? W : E, PARTY[i]); p.at(x, O.y(x, z), z, 0).cyl(0.6, 0, 0.2, 0.14, 0.16, 0.26, '#3F8FD0', 7, { top: '#9CCBE0' }).beam([-0.55, 0, 0.1], [-0.45, 1.25, 0.1], 0.04, '#B98A52').box(-0.55, 0, 0.1, 0.2, 0.28, 0.04, '#6E757A'); });
  },
  market(p, O) { const q = SITES.market, Z = q.z + 0.5; [[-7, '#C8622E', 0], [2, '#5FA84B', 2]].forEach(([dx, c, o], i) => { const X = q.x + dx, b = stall(p, O, X, Z, N, 5.4, c, (r, k) => p.crate(r, 0.92, 0, 0.62, 0.7, FRUIT[(k + o) % 5], k), 7); seller(O, b.x, b.z, N, i ? '#2F6E55' : '#EFE9DA'); man(O, X + 0.8, Z - 2, S, i); kid(O, X - 0.5, Z - 2.1, S, PARTY[i + 2]); }); if (!O.flag('shmita')) for (let i = 0; i < 8; i++) { const x = q.x + 8 + (i % 4) * 0.9, z = Z - 0.6 + Math.floor(i / 4); p.at(x, O.y(x, z), z, i).pot(0, 0, 0, 1.3).tree(0, 0.35, 0, 0.9); } },
  square(p, O) { const q = SITES.square; const b = stall(p, O, q.x + 24, q.z - 12, W, 5, '#C8622E', (r, k) => p.crate(r, 0.92, 0, 0.62, 0.7, FRUIT[k % 5], k), 6); seller(O, b.x, b.z, W); man(O, q.x + 21.4, q.z - 12, E, 1); if (O.flag('shmita')) fruitTable(p, O, { x: q.x + 1, z: q.z - 18 }); else for (let i = 0; i < 10; i++) { const x = q.x - 8 + i * 2, z = q.z - 18; p.at(x, O.y(x, z), z, i).box(0, 0, 0, 0.9, 0.5, 0.9, '#8C6238', { top: '#4A3424' }).tree(0, 0.45, 0, 1.3, ['#5E9A3E', '#7FAE4A'][i % 2]).ball(0.25, 1.9, 0.3, 0.09, '#F0A03A', 5, 3).ball(-0.2, 2.2, 0.35, 0.09, '#F0A03A', 5, 3); O.solid(x, z, 0.9, 0.9, 1); } kid(O, q.x - 1, q.z - 15.6, N, '#3F8FD0'); kid(O, q.x + 0.4, q.z - 15.8, N, '#E2504A', '#2b3140', 1.08); },
  house(p, F, O, R) { const d = F.door; if (!d) return; p.at(d.x, F.y, d.z, F.h); const rest = O.flag('shmita'); if (!rest) p.pot(d.side, 0, 0.45, 1.3).tree(d.side, 0.34, 0.45, 0.85, R() < 0.5 ? '#5E9A3E' : '#7FAE4A'); if (rest || R() < 0.6) p.crate(d.side + 0.65, 0, 0.45, 0.5, 0.45, FRUIT[Math.floor(R() * 5)], F.id % 5); },
};

// ---------- ראש השנה ----------
const APPLE = ['#C8312B', '#D8453A', '#8FB23A'];
const rosh = {
  square(p, O) {
    const q = SITES.square; garland(p, O, 'bulbs', ['#FFFFFF', '#FFE9B8', '#FFF6DE']);
    const x = q.x + 1, z = q.z - 17; p.at(x, O.y(x, z), z, S).box(0, 0, 0, 7, 0.35, 3.4, '#D9C7A3', { top: '#EBDDBE' }); O.solid(x, z, 7, 3.4, 3);
    // תפוח ענק וכד דבש
    p.apple(-1.5, 1.5, 0, 1.3).cyl(1.7, 0.35, 0, 0.85, 1.05, 1.5, '#E09A1C', 24, { top: '#F2BE4A' }).ring(1.7, 1.85, 0, 1.0, 0.16, '#F6EBD0', 24).cyl(1.7, 0.75, 0, 0.98, 1.03, 0.55, '#F8F2DE', 24, { noTop: true }).beam([1.9, 1.7, 0], [2.7, 3.3, 0.3], 0.1, '#A9774A').ball(2.75, 3.4, 0.32, 0.24, '#C08A50', 14, 8);
    const b = stall(p, O, q.x + 24, q.z - 12, W, 5, '#E2A32B', (r, i) => { if (i % 2) p.crate(r, 0.92, 0, 0.62, 0.7, APPLE, i); else for (let k = 0; k < 6; k++) jar(p, r - 0.2 + (k % 3) * 0.2, 0.93, k > 2 ? 0.18 : -0.12, 1.1); }, 6); seller(O, b.x, b.z, W); man(O, q.x + 21.4, q.z - 12.6, E, 0); kid(O, q.x + 21.2, q.z - 11.4, E, '#3F8FD0'); man(O, x - 2.4, z + 4, N, 3); kid(O, x - 1.2, z + 4.2, N, '#5FA84B');
  },
  market(p, O) { const q = SITES.market, Z = q.z + 0.5; [[-7, '#E2A32B', 0], [2, '#C8312B', 1]].forEach(([dx, c, k0], i) => { const X = q.x + dx, b = stall(p, O, X, Z, N, 5.2, c, (r, k) => { if ((k + k0) % 2) p.crate(r, 0.92, 0, 0.62, 0.7, k % 3 ? APPLE : ['#A32640', '#B8324A'], k); else for (let j = 0; j < 6; j++) jar(p, r - 0.2 + (j % 3) * 0.2, 0.93, j > 2 ? 0.18 : -0.12, 1.1); }, 6); seller(O, b.x, b.z, N); man(O, X + 0.7, Z - 2, S, i + 1); kid(O, X - 0.5, Z - 2.1, S, PARTY[i + 1]); }); },
  // שולחן קטן עם דבש, תפוחים ורימון ליד הדלת
  house(p, F, O, R) { const d = F.door; if (!d || R() < 0.15) return; p.at(d.x, F.y, d.z, F.h).box(d.side + 0.1, 0, 0.45, 0.95, 0.62, 0.5, '#F8F5EC', { top: '#FFFFFF' }); jar(p, d.side - 0.2, 0.62, 0.45, 1.3); p.cyl(d.side + 0.25, 0.62, 0.45, 0.13, 0.19, 0.08, '#DDE4E8', 8); for (let i = 0; i < 4; i++) p.ball(d.side + 0.25 + Math.cos(i * 1.57) * 0.09, 0.76, 0.45 + Math.sin(i * 1.57) * 0.09, 0.075, APPLE[(i + F.id) % 3], 6, 4); if (R() < 0.5) p.pot(d.side + 0.95, 0, 0.45, 1.1).flowers(d.side + 0.95, 0.32, 0.45, 1.2, ['#FFFFFF', '#F6EBD0'], 2); },
};
export const DECOR = { hanuka, purim, pesach, omer, shavuot, sukkot, shvat, rosh };
