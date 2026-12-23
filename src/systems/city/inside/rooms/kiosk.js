// קיוסק: חדר אחד, שני מראות לגמרי שונים לפי המותג (o.brand).
//   lakek  — "קיוסק האגם": סככת קרשים בטורקיז ליד המים: מקרר שתייה, מכונת גלידה, כובעי שמש, מחצלות, מצופים וגלגלי ים.
//   stationk — "קיוסק התחנה": שיש שחמט ואריחים כחולים, לוח רכבות, שעון תחנה גדול, קיר עיתונים, אשנב כרטיסים, תאי מזוודות וקפה לדרך.
// o.level (0/1/2): כאן רק מה שמיוחד לקיוסק (רצפה, שלט וגל ניאון, עוד גלגלי ים, מכונות כרטיסים, ברד, רכבת על המדף); ההגדלה, פס האור והוויטרינה — upgrade.js. הכול לפי K.D.
import { single, singles } from '../goods.js';
import { bait, paperBag } from './shapes_stock.js';
import { text } from '../labels.js';
import { shade } from '../geom.js';
import { awning, face, strip } from './food_parts.js';

// ---------- עזרים (משותפים גם ל-supermarket.js ול-lakecafe.js) ----------
/** רמת השדרוג 0..2 */
export const levelOf = (o) => Math.max(0, Math.min(2, Math.floor(o.level || 0)));
/** חלק מתא באטלס השלטים: f = [שמאל, למעלה, ימין, למטה] ב-0..1 */
export function part(K, name, f, x, y, z, w, h, e = 0.5) {
  const uv = K.labels.uv(name); if (!uv) return; const [a, b, c, d] = uv;
  K.panel(x, y, z, w, h, '#ffffff', K.S.sign, { uv: [a + (c - a) * f[0], d - (d - b) * f[3], a + (c - a) * f[2], d - (d - b) * f[1]], e: e * 255 });
}
/** טבעת עומדת (גלגל ים, מסגרת שעון) שפונה ל-‎-z */
export function ringV(K, x, y, z, R, r, c1, c2 = c1, o = {}) {
  const n = o.n || 12; let p = [x + R, y, z];
  for (let i = 1; i <= n; i++) { const a = i / n * Math.PI * 2, q = [x + Math.cos(a) * R, y + Math.sin(a) * R, z]; K.geo.rod(p, q, r, Math.floor((i - 1) / (o.step || 2)) % 2 ? c2 : c1, o.k == null ? K.S.gloss : o.k, { seg: o.tube || 5, e: o.e }); p = q; }
}
/** שרשרת נורות בין שתי נקודות, עם שקיעה באמצע. every — כל כמה נורות יש גם כתם אור */
export function bulbs(K, a, b, n = 8, sag = 0.25, o = {}) {
  const { geo, S } = K, P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], C = o.colors || ['#ffe2a6'];
  for (let i = 0; i < n; i++) geo.rod(P(i / n), P((i + 1) / n), 0.009, '#2a2e33', S.plain, { seg: 3 });
  for (let i = 0; i < n; i++) { const p = P((i + 0.5) / n); geo.ball(p[0], p[1] - 0.07, p[2], o.r || 0.055, C[i % C.length], S.lamp, { seg: 5, rings: 3 }); if (o.every && i % o.every === 0) K.light(p[0], p[2], o.lr || 1.3, o.i || 0.4, [1, 0.82, 0.55]); }
}
/** כוסות לדרך: ערימה */
export function cups(K, x, y, z, n = 4, c = '#f7f1e2', band = '#8a5a30') { const { geo, S } = K; geo.cyl(x, y, z, 0.034, 0.09 + n * 0.022, c, S.plain, { seg: 7, r2: 0.045 }); geo.cyl(x, y + 0.035, z, 0.04, 0.035, band, S.plain, { seg: 7, r2: 0.043, caps: '' }); }
/** מעטפת לפי המותג, סנטימטר לפני המעטפת המשותפת (shell.js): רצפה, קירות, תקרה והקיר שמעל החזית */
export function dress(K, o) {
  const w = K.W / 2, D = K.D, H = K.H, e = 0.014, lh = o.low ? o.low.h : 0;
  if (o.floor) K.floor(-w, 0, w, D, o.floor[0], o.floor[1], o.floor[2] || 0, H, 0.002);
  if (o.ceil) K.ceil(-w, 0, w, D, H - 0.012, o.ceil, o.ceilK == null ? K.S.plaster : o.ceilK);
  for (const [ax, az, bx, bz, back] of [[-w + e, D, -w + e, 0], [w, D - e, -w, D - e, 1], [w - e, 0, w - e, D]]) {
    if (o.low) K.wall(ax, az, bx, bz, 0, lh, o.low.c, o.low.k);
    if (o.wall) K.wall(ax, az, bx, bz, lh, H, (back && o.back) || o.wall, (back && o.backK) || (o.wallK == null ? K.S.plaster : o.wallK));
  }
  if (o.low && o.cap) { const t = 0.05; K.geo.box(-w, lh, 0, -w + t, lh + 0.07, D, o.cap, K.S.gloss); K.geo.box(w - t, lh, 0, w, lh + 0.07, D, o.cap, K.S.gloss); K.geo.box(-w, lh, D - t, w, lh + 0.07, D, o.cap, K.S.gloss); }
  if (o.wall) { const y = Math.min(2.9, H - 0.5) + 0.12; K.geo.quad([-w, y, 0.025], [w, y, 0.025], [w, H, 0.025], [-w, H, 0.025], [0, 0, 1], o.wall, K.S.plaster, 0.9); }
}

// ================= קיוסק האגם =================
function lake(K, o, lv) {
  const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, teal = '#2aa198', deep = '#17706f', cream = '#fbf3dc', red = '#e2482d', sun = '#f6b92c', wood = '#c08a4e';
  dress(K, { floor: [['#c49a63', '#d9c7a4', '#e6dcc6'][lv], S.parquet], low: { h: 1.15, c: ['#3fb0a4', '#35b3ab', '#2fb4b4'][lv], k: S.slats }, cap: cream, wall: '#fdf3d6' });
  // תקרת בד פסים, כמו סככת חוף
  const N = 13; for (let i = 0; i < N; i++) { const a = -w + W * i / N, b = -w + W * (i + 1) / N; geo.quad([a, H - 0.02, 0], [b, H - 0.02, 0], [b, H - 0.02, D], [a, H - 0.02, D], [0, -1, 0], i % 2 ? '#7fd0c6' : '#fffaf0', S.fabric, 1); }
  for (let z = 1.9; z < D - 1; z += 2.1) geo.box(-w, H - 0.17, z - 0.06, w, H - 0.03, z + 0.06, wood, S.wood, { skip: 'tlr' });
  K.label('lk_cold', 500, 78, (g, a, b) => { g.fillStyle = '#0f7f9c'; g.fillRect(0, 0, a, b); text(g, 'שתייה קרה מהמקרר', a / 2, b / 2 + 2, a - 40, 54, '#ffffff', 'center', 800); });
  K.label('lk_gear', 500, 100, (g, a, b) => { g.fillStyle = red; g.fillRect(0, 0, a, b); g.fillStyle = cream; g.fillRect(6, 6, a - 12, b - 12); text(g, 'הכול ליום באגם', a / 2, b / 2 + 3, a - 40, 66, '#c8321c', 'center', 900); });
  K.label('lk_ice', 250, 140, (g, a, b) => { g.fillStyle = '#ff7fa0'; g.fillRect(0, 0, a, b); text(g, 'גלידה', a / 2, 50, a - 20, 70, '#ffffff', 'center', 900); text(g, '₪16 לגביע', a / 2, 108, a - 20, 40, '#fff3c0', 'center', 800); });

  // נוף האגם מצויר על הקירות, כמו תפאורת קרשים צבועה
  K.label('lk_view', 510, 438, (g, a, b) => {
    const q = g.createLinearGradient(0, 0, 0, 200); q.addColorStop(0, '#8fd0ea'); q.addColorStop(1, '#fdf0cf'); g.fillStyle = q; g.fillRect(0, 0, a, b); g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(390, 92, 34, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; for (const [x, y, k] of [[90, 70, 1], [250, 48, 0.7], [470, 130, 0.6]]) for (const [dx, dy, r2] of [[-26, 6, 15], [0, 0, 21], [26, 6, 15]]) { g.beginPath(); g.arc(x + dx * k, y + dy * k, r2 * k, 0, 7); g.fill(); }
    const hill = (y, h, c, ph) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 260); for (let x = 0; x <= a; x += 10) g.lineTo(x, y - h * (0.5 + 0.5 * Math.sin(x / a * 6.283 + ph)) - h * 0.3 * Math.sin(x / a * 18.85 + ph)); g.lineTo(a, 260); g.fill(); }; hill(214, 62, '#8fb7a4', 0.6); hill(232, 40, '#5f9a70', 2.6); hill(246, 20, '#3f7f52', 4.4);
    const l = g.createLinearGradient(0, 240, 0, b); l.addColorStop(0, '#7fd0d8'); l.addColorStop(1, '#1f8fa6'); g.fillStyle = l; g.fillRect(0, 244, a, b); g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 46; i++) { const y = 252 + (i * 37) % 180; g.fillRect((i * 83) % a, y, 14 + (y - 244) * 0.14, 2 + (y - 244) * 0.012); }
    for (const [x, y, k, c] of [[120, 300, 1, '#e2482d'], [330, 276, 0.6, '#f6b92c']]) { g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(x, y - 70 * k); g.lineTo(x, y - 6 * k); g.lineTo(x + 44 * k, y - 6 * k); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(x - 5 * k, y - 58 * k); g.lineTo(x - 5 * k, y - 6 * k); g.lineTo(x - 30 * k, y - 6 * k); g.fill(); g.fillStyle = '#6b3a1c'; g.beginPath(); g.moveTo(x - 38 * k, y - 2 * k); g.lineTo(x + 48 * k, y - 2 * k); g.lineTo(x + 34 * k, y + 13 * k); g.lineTo(x - 26 * k, y + 13 * k); g.fill(); }
    for (let i = 0; i < 34; i++) { const x = (i * 61) % a, h2 = 40 + (i * 29) % 46; g.strokeStyle = i % 2 ? '#3f7a3a' : '#5f9a44'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, b); g.quadraticCurveTo(x + 5, b - h2 / 2, x + ((i % 3) - 1) * 9, b - h2); g.stroke(); }
  });
  { const y0 = 1.2, vh = 1.72; for (const q of ['left', 'right']) K[q](D / 2, () => { for (let i = 0; i < 2; i++) K.sign('lk_view', -D / 4 + i * D / 2, y0, 0.035, D / 2, vh, 0.3); geo.box(-D / 2, y0 + vh, -0.02, D / 2, y0 + vh + 0.07, 0.05, cream, S.gloss); }); }
  // ---- הביתן: דלפק קרשים, סוכך פסים ושלט
  const cz = D - 2.45, k = cz - 5.55; // k — בכמה החדר גדל
  K.at(0.3, cz, 0, () => {
    K.counter(2.9, { d: 0.75, c: teal, k: S.slats, top: '#e3bd84', topK: S.wood, till: 0.35, wx: 0.15, led: lv ? '#8ffff0' : '#ffd98a' });
    geo.box(-1.45, 0.86, -0.4, 1.45, 0.98, -0.375, cream, S.gloss, { skip: 'k' }); geo.box(-1.45, 0.1, -0.4, 1.45, 0.2, -0.375, cream, S.gloss, { skip: 'k' });
    ringV(K, 0, 0.54, -0.43, 0.24, 0.065, red, cream, { step: 3 }); // גלגל הצלה על הדלפק
    const y = 1.07;
    // מכונת גלידה אמריקאית: גוף כרום, פנל ורוד מואר, שלוש ידיות ופיות, מגש טפטוף
    geo.box(-1.35, y, -0.24, -0.62, y + 0.12, 0.3, '#dfe4e8', S.metal); geo.box(-1.35, y + 0.12, 0.0, -0.62, y + 0.82, 0.32, '#e9eef0', S.chrome); geo.box(-1.35, y + 0.46, -0.2, -0.62, y + 0.86, 0.32, '#ff8fae', S.gloss);
    geo.box(-1.29, y + 0.62, -0.206, -0.68, y + 0.8, -0.2, '#fff0c8', S.glow, { e: 120, skip: 'k' }); geo.box(-1.39, y + 0.86, -0.24, -0.58, y + 0.92, 0.34, '#ffffff', S.gloss);
    for (let i = 0; i < 3; i++) { const x = -1.17 + i * 0.185; geo.cyl(x, y + 0.36, -0.12, 0.034, 0.1, '#c9ced3', S.chrome, { seg: 6, r2: 0.045 }); geo.rod([x, y + 0.54, -0.2], [x, y + 0.42, -0.36], 0.017, '#23262b', S.gloss, { seg: 4 }); geo.ball(x, y + 0.41, -0.36, 0.032, [red, sun, teal][i], S.gloss, { seg: 5, rings: 3 }); }
    geo.cyl(-1.17, y + 0.12, -0.12, 0.018, 0.14, '#d99a50', S.fabric, { seg: 7, r2: 0.05 }); for (let k = 0; k < 3; k++) geo.ball(-1.17, y + 0.28 + k * 0.045, -0.12, 0.055 - k * 0.015, '#fff6e6', S.gloss, { seg: 6, rings: 3 });
    for (let i = 0; i < 2; i++) { geo.cyl(-0.47, y, -0.12 + i * 0.2, 0.05, 0.34, '#d99a50', S.fabric, { seg: 7, r2: 0.03 }); } // גביעים בערימה
    // קפה: מכונה קטנה וכוסות
    geo.box(0.78, y, -0.08, 1.2, y + 0.5, 0.3, '#33393f', S.gloss); geo.box(0.8, y + 0.3, -0.16, 1.18, y + 0.5, -0.08, red, S.gloss); geo.box(0.84, y, -0.2, 1.14, y + 0.03, -0.08, COL.chrome, S.chrome); geo.cyl(0.99, y + 0.2, -0.13, 0.03, 0.1, COL.chrome, S.chrome, { seg: 6 }); cups(K, 0.99, y + 0.03, -0.14, 0, cream, teal); for (let i = 0; i < 3; i++) cups(K, 1.3, y, -0.16 + i * 0.14, 6 - i * 2, cream, teal);
  });
  // ויטרינת הגלידה (שמאל המוכר) ועליה השלט הוורוד, ויטרינת המאפים והכריכים בצד השני
  K.at(-2.05, cz, 0, () => { K.display(1.75, ['icecream'], { c: '#ff9db6', n: 1, sc: 1.15, h: 1.14, top: '#fff6ec' }); part(K, 'lk_ice', [0, 0, 1, 1], -0.25, 1.2, -0.05, 0.84, 0.47, 0.75); geo.box(-0.69, 1.18, -0.045, 0.19, 1.69, 0, '#ffffff', S.gloss); });
  K.at(2.5, cz, 0, () => { K.display(1.4, ['pastry', 'pastry'], { c: cream, sc: 1, h: 1.2 }); geo.box(-0.62, 1.24, -0.22, 0.62, 1.27, 0.2, wood, S.wood); singles(K, 'sandwich', -0.6, 0.6, 1.27, -0.1, 1.05, { ao: 1 }); });
  for (const x of [-3.0, 3.28]) { geo.box(x - 0.06, 0, cz - 0.46, x + 0.06, H - 0.15, cz - 0.34, cream, S.wood); K.solid(x - 0.06, cz - 0.46, x + 0.06, cz - 0.34, 1); }
  awning(K, -3.1, 3.38, 2.78, cz - 0.1, 2.42, cz - 1.0, red, '#fffaf0', 14, 0.16);
  geo.box(-1.75, 2.66, cz - 0.42, 1.95, 3.24, cz - 0.36, deep, S.wood); { const q = K.labels.ratio(o.logo), lw = Math.min(3.5, 0.5 * q); K.sign(o.logo, 0.1, 2.71, cz - 0.43, lw, lw / q, [0.55, 0.85, 1][lv]); }
  if (lv) { for (const y of [2.665, 3.235]) geo.rod([-1.78, y, cz - 0.44], [1.98, y, cz - 0.44], 0.018, lv > 1 ? '#ffd45e' : '#8ffff0', S.glow, { seg: 4, e: 230 }); for (const x of [-1.78, 1.98]) geo.rod([x, 2.665, cz - 0.44], [x, 3.235, cz - 0.44], 0.018, lv > 1 ? '#ffd45e' : '#8ffff0', S.glow, { seg: 4, e: 230 }); }
  // מאחורי הדלפק: מדף מלא ומחירון
  K.back(-1.55, () => K.shelf(3.6, ['snacks', 'cans', 'bottles', 'candy', 'snacks'], { h: 2.3, n: 5, d: 0.38, c: cream, backC: '#8fd0c8', price: red, led: lv ? '#c8fff4' : undefined }));
  K.back(1.85, () => { geo.box(-1.12, 1.0, -0.05, 1.12, 2.62, 0, wood, S.wood); K.sign(o.menu, 0, 1.05, -0.06, 2.1, 1.52, 0.55); geo.box(-1.3, 0, -0.42, 1.3, 0.92, 0, deep, S.slats); geo.box(-1.34, 0.92, -0.45, 1.34, 0.97, 0, '#e3bd84', S.wood); });
  strip(K, 0, D - 0.75, 1.5, 0.85, [1, 0.94, 0.8], 5.4, 0); strip(K, 0, cz - 0.75, 1.5, 0.75, [1, 0.92, 0.74], 5.2, 0);

  // ---- מקררי השתייה (מימין לנכנס)
  { const L = 2.75 + k * 0.3; K.left(1.57 + L / 2, () => K.fridge(L, ['bottles', 'juice', 'cans'], { h: 2.02, n: 5, head: '#0f7f9c', sign: 'lk_cold' })); }
  // ---- קיר הציוד לאגם (משמאל): כובעים, פנסי ראש ופיתיונות, מחצלות, גלגלי ים
  K.right(3.2 + k * 0.35, () => {
    const L = 3.3; geo.box(-L / 2, 0.2, -0.05, L / 2, 2.62, 0, '#f2d9a6', S.slats, { aoB: 0.85 }); K.sign('lk_gear', 0, 2.68, -0.06, 2.4, 0.46, [0.5, 0.75, 1][lv]);
    for (const [y, x0, x1] of [[2.02, -L / 2, 0.42], [1.5, -L / 2, 0.42], [1.02, -L / 2, 0.42]]) { geo.box(x0, y - 0.035, -0.34, x1, y, 0, wood, S.wood); geo.box(x0, y - 0.06, -0.35, x1, y - 0.01, -0.34, red, S.gloss, { skip: 'k' }); if (lv) K.led(x0 + 0.05, y - 0.075, -0.3, x1 - 0.05, '#fff0c0', 0.9); }
    singles(K, 'hat', -L / 2 + 0.05, 0.38, 2.02, -0.2, 1.3); singles(K, 'hat', -L / 2 + 0.05, 0.38, 1.5, -0.2, 1.3, { gap: 0.05 }); singles(K, 'headlamp', -L / 2 + 0.05, -0.36, 1.02, -0.22, 1.05); [['#e6c88f', '#b5762f'], ['#ffd21f', '#2f8f57'], ['#c86a5a', '#8a2f2a'], ['#6f9a2a', '#3f5f1a'], ['#aebfc8', '#1f5aa6']].forEach((q, i) => bait(K, -0.28 + i * 0.12, 1.02, -0.22, q[0], q[1], 1.2)); paperBag(K, 0.33, 1.02, -0.2, 0.13, 0.19, '#f2d24a', '#2f80c8'); /* פיתיונות: לחם, תירס, תולעת, חגב, דגיג; ואוכל לברווזים */
    // ארגז מחצלות מגולגלות
    geo.box(-L / 2, 0, -0.62, 0.42, 0.5, -0.02, '#a8713a', S.slats, { top: '#5a3a1e' }); geo.box(-L / 2 - 0.03, 0.46, -0.66, 0.45, 0.53, 0, wood, S.wood);
    const M = ['#e8a23a', '#2f9aa8', '#d8553a', '#7bb04a', '#f0d27a', '#3f7fc0']; for (let i = 0; i < 9; i++) { const x = -L / 2 + 0.16 + i * 0.215, z = -0.22 - (i % 2) * 0.22, h = 0.86 + (i % 3) * 0.06; geo.cyl(x, 0.2, z, 0.085, h - 0.2, M[i % 6], S.fabric, { seg: 7, aoB: 0.85, top: '#f6e6bd' }); geo.cyl(x, h * 0.72, z, 0.09, 0.05, '#5a3a20', S.plain, { seg: 7, caps: '' }); }
    K.solid(-L / 2 - 0.02, -0.66, 0.45, 0.02, 1.2);
    // גלגלי ים על ווים, וכדורי ים בסל רשת
    const R = [['#ffffff', '#2f80c8'], [sun, '#ffffff'], [red, '#ffffff'], ['#7bc04a', '#fff6c0']];
    for (const [i, x, y] of [[0, 1.08, 2.16], [1, 1.08, 1.4]]) ringV(K, x, y, -0.14, 0.27, 0.085, ...R[i], { step: 1 });
    if (lv) for (const [i, x, y] of [[2, 1.95, 2.16], [3, 1.95, 1.4]]) { geo.box(x - 0.36, y - 0.4, -0.045, x + 0.36, y + 0.38, 0, '#f2d9a6', S.slats); ringV(K, x, y, -0.14, 0.25, 0.08, ...R[i], { step: 1 }); }
    geo.cyl(1.1, 0, -0.38, 0.27, 0.62, teal, S.gloss, { seg: 10, r2: 0.32, caps: '' }); geo.cyl(1.1, 0.28, -0.38, 0.302, 0.1, cream, S.gloss, { seg: 10, r2: 0.31, caps: '' }); for (const [dx, dz, y, c] of [[-0.12, 0.05, 0.6, red], [0.13, 0.0, 0.62, '#2f80c8'], [0, -0.13, 0.7, sun], [0.02, 0.12, 0.72, '#7bc04a']]) geo.ball(1.1 + dx, y, -0.38 + dz, 0.15, c, S.gloss, { seg: 8, rings: 5 });
    K.solid(0.8, -0.68, 1.42, 0, 0.9); strip(K, 0, -0.75, 1.3, 0.8, [1, 0.93, 0.76], L, 0);
  });
  // ---- שמשייה עם שולחן ליד החלון: אבא וילד עם גלידה
  K.at(2.3, 1.38, 0, () => {
    geo.cyl(0, 0.7, 0, 0.46, 0.04, cream, S.gloss, { seg: 14, aoB: 0.7 }); geo.cyl(0, 0, 0, 0.26, 0.06, deep, S.gloss, { seg: 10 }); geo.rod([0, 0, 0], [0, 2.55, 0], 0.025, cream, S.wood, { seg: 6 });
    const R = 0.92, n = 10; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, p = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r], c = i % 2 ? '#fffaf0' : sun, m = (a + b) / 2; face(geo, p(a, R, 2.12), p(b, R, 2.12), [0, 2.52, 0], [0, 2.52, 0], [Math.cos(m), 1.6, Math.sin(m)], c, S.fabric, [0.9, 0.9, 1, 1]); face(geo, p(a, R, 2.115), p(b, R, 2.115), [0, 2.51, 0], [0, 2.51, 0], [-Math.cos(m), -1.6, -Math.sin(m)], shade(c, 0.86), S.fabric, [1, 1, 0.75, 0.75]); face(geo, p(a, R, 2.0), p(b, R, 2.0), p(b, R, 2.12), p(a, R, 2.12), [Math.cos(m), 0, Math.sin(m)], c, S.fabric, 1); }
    for (const [x, c] of [[-0.16, '#ff9db6'], [0.18, '#8a5636']]) { geo.cyl(x, 0.74, -0.1, 0.045, 0.07, cream, S.gloss, { seg: 7, r2: 0.065 }); geo.ball(x, 0.84, -0.1, 0.06, c, S.gloss, { seg: 6, rings: 4 }); }
    K.solid(-0.36, -0.36, 0.36, 0.36, 0.7); K.at(-0.72, 0.18, -Math.PI / 2 - 0.2 + Math.PI, () => K.chair({ c: teal, act: 'eat' })); K.at(0.74, 0.1, Math.PI / 2, () => K.chair({ c: red, act: 'eat', kid: true }));
    K.light(0, 0, 1.5, 0.5);
  });
  // ---- מצופים על חבל לאורך הקיר, משוטים מוצלבים, וגביע ענק ליד הדלפק
  { const B = (t) => [-w + 0.2, 2.86 - 0.34 * 4 * t * (1 - t), 0.4 + 4.9 * t]; for (let i = 0; i < 10; i++) { geo.rod(B(i / 10), B((i + 1) / 10), 0.014, '#e8d6a8', S.fabric, { seg: 3 }); const p = B((i + 0.5) / 10); geo.ball(p[0], p[1], p[2], 0.105, i % 2 ? '#ffffff' : '#ef5a2e', S.gloss, { seg: 7, rings: 4 }); } }
  K.left(cz - 0.55, () => { for (const s of [-1, 1]) { geo.rod([s * 0.42, 0.75, -0.08], [-s * 0.3, 2.35, -0.08], 0.024, wood, S.wood, { seg: 5 }); geo.box(s * 0.42 - 0.09, 0.42, -0.11, s * 0.42 + 0.09, 0.9, -0.06, s > 0 ? red : teal, S.gloss); } ringV(K, 0.06, 1.62, -0.13, 0.27, 0.075, red, cream, { step: 3 }); });
  K.at(-2.85, cz - 0.95, 0, () => { geo.cyl(0, 0, 0, 0.27, 0.09, deep, S.gloss, { seg: 10 }); geo.cyl(0, 0.09, 0, 0.05, 0.85, '#dfa256', S.fabric, { seg: 11, r2: 0.29, aoB: 0.8 }); geo.cyl(0, 0.92, 0, 0.31, 0.07, '#c98540', S.fabric, { seg: 11 }); geo.ball(-0.12, 1.1, 0, 0.21, '#ff9db6', S.gloss, { seg: 9, rings: 6 }); geo.ball(0.13, 1.1, 0.02, 0.21, '#8a5636', S.gloss, { seg: 9, rings: 6 }); geo.ball(0, 1.32, 0, 0.21, '#fff6e2', S.gloss, { seg: 9, rings: 6 }); geo.ball(0.02, 1.55, 0, 0.06, red, S.gloss, { seg: 6, rings: 4 }); K.solid(-0.26, -0.26, 0.26, 0.26, 1.4); });
  K.at(-1.55, 1.15, -0.25, () => { for (const s of [0, Math.PI]) K.at(0, 0, s, () => { geo.quad([0.3, 0.05, -0.24], [-0.3, 0.05, -0.24], [-0.3, 0.95, -0.03], [0.3, 0.95, -0.03], [0, 0.22, -0.97], teal, S.wood, 0.95); }); part(K, 'lk_ice', [0, 0, 1, 1], 0, 0.34, -0.245, 0.5, 0.3, 0.7); K.solid(-0.3, -0.24, 0.3, 0.24, 0.9); });
  K.at(-w + 0.55, 0.85, 0, () => K.plant({ kind: 'palm', s: 1.15, pot: sun })); K.at(1.3, 0.5, 0, () => K.plant({ kind: 'bush', s: 0.85, pot: red }));
  if (lv) K.at(w - 0.55, cz - 0.6, 0, () => K.plant({ kind: 'palm', s: 1.3, pot: teal }));
  // ---- תאורה: שרשראות נורות צבעוניות, ומנורות מעל הדלפק
  const BC = lv ? ['#ffd86a', '#ff9a7a', '#8ff0e0', '#fff2c8'] : ['#ffe2a6'];
  bulbs(K, [-w + 0.1, 3.02, 0.9], [w - 0.1, 3.02, 1.7], 10, 0.2, { every: 3, i: 0.45, colors: BC }); bulbs(K, [-w + 0.1, 3.02, cz - 2.5], [w - 0.1, 3.02, cz - 1.6], 10, 0.2, { every: 3, i: 0.45, colors: BC });
  for (const x of [-2.05, 0.3, 2.5]) K.pendant(x, cz + 0.35, 2.36, { style: 'dome', color: lv > 1 ? COL.brass : teal, r: 0.2, lr: 1.5, i: 0.75 });
  K.light(0, 2.6 + k * 0.5, 2.2, 0.55, [1, 0.94, 0.8]); K.light(0, 1.0, 1.8, 0.3 + lv * 0.1, [1, 0.94, 0.8]);
  // ---- רמה 2: עמדת ברד מוארת, גל ניאון על הקיר ושטיח דשא
  if (lv > 1) {
    K.at(0.05, 2.75, 0, () => K.rug(-0.95, -0.9, 0.95, 0.9, '#2f9a96', '#f7eccb'));
    K.left(cz - 1.85, () => { geo.box(-0.62, 0, -0.62, 0.62, 0.95, 0, '#ffffff', S.gloss); geo.box(-0.66, 0.95, -0.66, 0.66, 1.0, 0, COL.brass, S.gloss); for (const [x, c] of [[-0.38, '#ff4f6a'], [0, '#39c0ff'], [0.38, '#ffb52e']]) { geo.box(x - 0.16, 1.0, -0.5, x + 0.16, 1.16, -0.1, '#e9eef0', S.chrome); geo.box(x - 0.15, 1.16, -0.48, x + 0.15, 1.62, -0.12, c, S.glow, { e: 110 }); geo.box(x - 0.17, 1.62, -0.5, x + 0.17, 1.72, -0.1, '#ffffff', S.gloss); geo.box(x - 0.03, 1.02, -0.58, x + 0.03, 1.1, -0.5, '#23262b', S.gloss); } K.solid(-0.64, -0.64, 0.64, 0, 1.7); K.light(0, -0.9, 1.2, 0.6, [0.9, 0.85, 1]); });
  }
  if (lv) K.right(cz + 0.1, () => { for (const [y, c] of [[2.42, '#39d8ff'], [2.2, '#8ffff0']]) { let p = null; for (let i = 0; i <= 14; i++) { const q = [-0.75 + i * 0.107, y + Math.sin(i * 0.9) * 0.075, -0.06]; if (p) geo.rod(p, q, 0.02, c, S.glow, { seg: 4, e: 255 }); p = q; } } K.light(0, -0.4, 1.1, 0.4, [0.5, 0.95, 1]); });
  // ---- אנשים
  K.person(w - 1.35, 3.4 + k * 0.35, { yaw: Math.PI / 2, kind: 'worker', act: 'stock' }); // מסדר כובעים על הקיר
  K.person(0.3, cz - 1.15, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(-w + 1.55, 3.35, { yaw: -Math.PI / 2, act: 'browse' }); K.person(-1.75, cz - 0.95, { yaw: Math.PI, kind: 'kid', role: 'kid', act: 'browse' });
}

// ================= קיוסק התחנה =================
const TRAINS = [['08:15', 'המרכז', '1', 'בזמן'], ['08:32', 'שדה התעופה', '3', 'בזמן'], ['08:47', 'הנמל', '2', 'עוד 4 דק׳'], ['09:05', 'ההרים', '4', 'בזמן'], ['09:20', 'המרינה', '1', 'בזמן']];
function station(K, o, lv) {
  const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, navy = '#1f4fa0', dark = '#17305e', yel = '#ffc928', cream = '#f4e9cd', iron = '#223a4d', wood = '#8a5a34';
  dress(K, { floor: lv ? [['#cfd3d2', '#e8e2d2'][lv - 1], S.stone, 8] : ['#e6dcc4', S.checker, 4], low: { h: 1.35, c: navy, k: S.tile }, cap: yel, wall: cream, ceil: '#e8dfc6' });
  // קורות ברזל עם סמוכות, כמו גג של רציף
  for (let z = 1.55; z < D - 0.6; z += 2.05) { geo.box(-w, H - 0.2, z - 0.05, w, H, z + 0.05, iron, S.metal, { skip: 'tlr' }); for (const s of [-1, 1]) { geo.rod([s * (w - 0.03), H - 0.75, z], [s * (w - 0.6), H - 0.18, z], 0.032, iron, S.metal, { seg: 4 }); geo.box(s * w, 1.42, z - 0.05, s * (w - 0.08), H - 0.1, z + 0.05, iron, S.metal); } }
  K.label('st_board', 510, 438, (g, a, b0) => { const b = 300; // למטה באותו תא: שני שלטים (חסכון באטלס)
    g.fillStyle = yel; g.fillRect(0, 302, a, 67); text(g, 'כרטיסים ומידע', a / 2, 338, a - 30, 54, dark, 'center', 900); g.fillStyle = '#c8321c'; g.fillRect(0, 371, a, b0 - 371); text(g, 'עיתוני הבוקר', a / 2, 407, a - 30, 54, '#fff6dc', 'center', 900);
    g.fillStyle = '#0c1016'; g.fillRect(0, 0, a, b); g.fillStyle = '#1f4fa0'; g.fillRect(0, 0, a, 58); text(g, 'רכבות יוצאות', a - 22, 30, 300, 40, '#ffffff', 'right', 800); text(g, '08:09', 22, 31, 120, 40, yel, 'left', 800);
    for (const [t, x, al] of [['שעה', a - 22, 'right'], ['לאן', a - 128, 'right'], ['רציף', 180, 'center'], ['מצב', 22, 'left']]) text(g, t, x, 76, 100, 20, '#8fb0dc', al, 600);
    TRAINS.forEach((r, i) => { const y = 110 + i * 40; g.fillStyle = i % 2 ? '#0c1016' : '#161d28'; g.fillRect(8, y - 19, a - 16, 38); text(g, r[0], a - 22, y, 95, 31, '#ffd45e', 'right', 700); text(g, r[1], a - 128, y, 180, 31, '#fff3d0', 'right', 700); text(g, r[2], 180, y, 50, 31, '#ffffff', 'center', 800); text(g, r[3], 22, y, 125, 25, /עוד/.test(r[3]) ? '#ff9a5a' : '#6fe08a', 'left', 700); });
  });
  K.label('st_clock', 236, 236, (g, a) => { const c = a / 2; g.fillStyle = lv > 1 ? '#c79a45' : dark; g.beginPath(); g.arc(c, c, c - 1, 0, 7); g.fill(); g.fillStyle = '#fffdf2'; g.beginPath(); g.arc(c, c, c - 15, 0, 7); g.fill(); g.save(); g.translate(c, c); g.fillStyle = '#17202b'; for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * Math.PI / 30); if (i % 5) g.fillRect(-1.5, -c + 20, 3, 8); else g.fillRect(-4.5, -c + 20, 9, 25); g.restore(); } const hand = (t, l, ww, col) => { g.save(); g.rotate(t); g.fillStyle = col; g.fillRect(-ww / 2, -l, ww, l + 15); g.restore(); }; hand(Math.PI * 2 * (8.15 / 12), 54, 12, '#17202b'); hand(Math.PI * 2 * 9 / 60, 82, 8, '#17202b'); hand(Math.PI * 2 * 0.62, 78, 3, '#d8332a'); g.fillStyle = '#d8332a'; g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); g.restore(); });
  K.label('st_plat', 252, 140, (g, a, b) => { g.fillStyle = navy; g.fillRect(0, 0, a, b); g.fillStyle = '#fff'; g.beginPath(); g.arc(58, b / 2, 44, 0, 7); g.fill(); text(g, '1', 58, b / 2 + 4, 70, 76, navy, 'center', 900); text(g, 'רציף', a - 18, 54, 130, 56, '#fff', 'right', 800); text(g, 'לרכבות', a - 18, 104, 130, 32, yel, 'right', 700); });
  K.label('st_cof', 252, 74, (g, a, b) => { g.fillStyle = '#5a3218'; g.fillRect(0, 0, a, b); text(g, 'קפה לדרך', a / 2, b / 2 + 2, a - 20, 48, '#ffe2a6', 'center', 800); });

  // ---- הדלפק: אשנב כרטיסים מימין, קופה באמצע, עמדת קפה משמאל
  const cz = D - 2.3, k = cz - 5.7;
  K.at(-0.2, cz, 0, () => {
    K.counter(5.2, { d: 0.78, c: dark, k: S.gloss, top: '#d9c49a', topK: S.wood, accent: yel, till: 0.55, wx: 0.35, led: lv ? '#8fc4ff' : '#ffd98a' });
    { const q = K.labels.ratio(o.logo), lw = 2.6; K.sign(o.logo, 0.2, 0.36, -0.41, lw, lw / q, [0.45, 0.8, 1][lv]); }
    const y = 1.07;
    // אשנב: מסגרת עץ, זכוכית עם פתח, ושלט צהוב
    geo.box(-2.52, y, -0.12, -2.44, 2.12, 0.0, wood, S.wood); geo.box(-1.0, y, -0.12, -0.92, 2.12, 0.0, wood, S.wood); geo.box(-2.56, 2.08, -0.14, -0.88, 2.18, 0.02, wood, S.wood); K.glass.box(-2.44, y + 0.2, -0.065, -1.0, 2.08, -0.055, '#ffffff');
    geo.box(-2.44, y, -0.1, -1.98, y + 0.2, -0.02, wood, S.wood); geo.box(-1.46, y, -0.1, -1.0, y + 0.2, -0.02, wood, S.wood); geo.box(-2.0, y, -0.32, -1.44, y + 0.02, -0.02, COL.brass, S.chrome); geo.box(-1.86, y + 0.02, -0.26, -1.7, y + 0.028, -0.12, '#ffe08a', S.plain); geo.box(-1.72, y + 0.02, -0.2, -1.56, y + 0.03, -0.08, '#8fc4ff', S.plain);
    part(K, 'st_board', [0, 0.692, 1, 0.84], -1.72, 2.25, -0.15, 1.5, 0.3, [0.6, 0.85, 1][lv]); geo.box(-2.5, 2.18, -0.14, -0.94, 2.6, -0.08, dark, S.gloss);
    // קפה: מכונה כפולה, קנקנים, כוסות
    geo.box(1.45, y, -0.06, 2.35, y + 0.62, 0.32, '#2b3036', S.gloss); geo.box(1.45, y + 0.36, -0.18, 2.35, y + 0.62, -0.06, '#8c2f1c', S.gloss); geo.box(1.5, y, -0.24, 2.3, y + 0.035, -0.06, COL.chrome, S.chrome); for (const x of [1.68, 1.9, 2.12]) { geo.cyl(x, y + 0.26, -0.13, 0.028, 0.1, COL.chrome, S.chrome, { seg: 6 }); cups(K, x, y + 0.035, -0.14, 0, '#f7f1e2', navy); } part(K, 'st_cof', [0, 0, 1, 1], 1.9, y + 0.4, -0.185, 0.66, 0.19, 0.8);
    for (let i = 0; i < 5; i++) cups(K, 1.52 + i * 0.18, y + 0.62, 0.05 + (i % 2) * 0.13, 3 + (i * 3) % 5, '#f7f1e2', i % 2 ? navy : '#8c2f1c');
    geo.box(-0.72, y, -0.3, 0.12, y + 0.05, -0.02, wood, S.wood); K.row(['candy', 'snacks'], -0.7, 0.1, y + 0.05, -0.2, { sc: 0.62 }); // ממתקים ליד הקופה
    for (const x of [1.05, 1.24]) { singles(K, 'paper', x - 0.12, x + 0.12, y, -0.22 + (x - 1.05) * 0.4, 0.95); }
  });
  K.at(2.95, cz + 0.05, 0, () => { K.display(1.05, ['pastry', 'pastry'], { c: navy, sc: 0.95, h: 1.2, d: 0.7 }); });
  // לוח הרכבות מעל הדלפק, ותחתיו אור
  { const bz = cz - 0.15; geo.box(-1.02, 2.2, bz - 0.04, 2.52, 3.16, bz + 0.1, '#1b222b', S.metal); part(K, 'st_board', [0, 0, 1, 0.684], 0.75, 2.2, bz - 0.05, 3.46, 0.94, [0.75, 0.95, 1][lv]); for (const x of [-0.7, 2.2]) geo.box(x - 0.03, 3.14, bz, x + 0.03, H, bz + 0.05, iron, S.metal); if (lv) for (const y of [2.19, 3.17]) geo.rod([-1.03, y, bz - 0.05], [2.53, y, bz - 0.05], 0.018, yel, S.glow, { seg: 4, e: 230 }); }
  // מאחור: מדף מלא
  K.back(0.1, () => K.shelf(5.4, ['parcels', 'snacks', 'coffee', 'candy', 'books1'], { h: 2.4, n: 5, d: 0.38, c: wood, price: yel, led: lv ? '#ffe6b0' : undefined }));
  strip(K, 0, D - 0.75, 1.5, 0.85, [1, 0.92, 0.75], 5.4, 0); strip(K, 0, cz - 0.75, 1.5, 0.8, [1, 0.93, 0.76], 5.4, 0);

  // ---- קיר העיתונים (משמאל לנכנס): מתקן משופע בחמש קומות
  const nL = 3.5 + k * 0.7; K.right(1.1 + nL / 2, () => {
    const L = nL, T = 4, N = Math.floor((L - 0.05) / 0.265); geo.box(-L / 2, 0, -0.06, L / 2, 2.32, 0, wood, S.wood, { aoB: 0.8 }); for (const s of [-1, 1]) geo.box(s * L / 2 - 0.03, 0, -0.62, s * L / 2 + 0.03, 1.0, 0, shade(wood, 0.8), S.wood), geo.box(s * L / 2 - 0.03, 1.0, -0.36, s * L / 2 + 0.03, 2.32, 0, shade(wood, 0.8), S.wood);
    const TI = ['#ffffff', '#ffe6bf', '#dcebfa', '#ffd9d0', '#e6f2d6'];
    for (let i = 0; i < T; i++) { const y = 0.42 + i * 0.47, z = -0.56 + i * 0.13; geo.box(-L / 2, y - 0.05, z, L / 2, y, z + 0.18, shade(wood, 1.2), S.wood); geo.box(-L / 2, y - 0.05, z - 0.02, L / 2, y + 0.05, z, yel, S.gloss, { skip: 'k' }); for (let k = 0; k < N; k++) { const x = (k - (N - 1) / 2) * 0.265; single(K, 'paper', x, y, z + 0.05 + (k % 2) * 0.01, 1.0, { tint: TI[(Math.floor(k / 3) + i * 2) % 5], ao: 1 }); if (k % 2) single(K, 'paper', x + 0.02, y + 0.03, z + 0.1, 1.0, { tint: '#b9b2a4' }); } if (lv) K.led(-L / 2 + 0.05, y + 0.41, z + 0.12, L / 2 - 0.05, '#ffe6b0', 0.9); }
    geo.box(-L / 2, 0, -0.6, L / 2, 0.37, -0.02, dark, S.gloss); part(K, 'st_board', [0, 0.85, 1, 1], 0, 2.38, -0.08, 2.5, 0.42, [0.5, 0.8, 1][lv]); K.solid(-L / 2, -0.62, L / 2, 0.02, 1.6); strip(K, 0, -0.95, 1.35, 0.85, [1, 0.94, 0.78], L, 0);
  });
  // ---- משמאל: מקרר קטן, מתלה כבלים ונרתיקי כרטיס, ותאי מזוודות
  K.left(1.95, () => K.fridge(1.55, ['bottles', 'cans', 'juice'], { h: 2.0, n: 5, head: '#c8321c' }));
  K.left(3.62 + k * 0.5, () => {
    geo.box(-0.8, 0.5, -0.06, 0.8, 2.3, 0, '#e9dfc4', S.slats, { aoB: 0.9 }); geo.box(-0.84, 2.3, -0.1, 0.84, 2.38, 0, yel, S.gloss); geo.box(-0.8, 0, -0.34, 0.8, 0.5, 0, dark, S.gloss);
    singles(K, 'cable', -0.76, 0.76, 1.78, -0.12, 1.15); singles(K, 'sleeve', -0.76, 0.76, 1.24, -0.12, 1.2); singles(K, 'cable', -0.76, 0.0, 0.72, -0.12, 1.15); singles(K, 'sleeve', 0.02, 0.76, 0.72, -0.12, 1.15); for (const y of [2.2, 1.68, 1.14]) geo.rod([-0.76, y, -0.1], [0.76, y, -0.1], 0.012, COL.chrome, S.chrome, { seg: 4 });
    K.solid(-0.82, -0.36, 0.82, 0.02, 1.2); strip(K, 0, -0.6, 1.2, 0.75, [1, 0.94, 0.8], 1.6, 0);
  });
  K.left(5.55 + k, () => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = -0.78 + i * 0.52, y = 0.12 + j * 0.62; geo.box(x + 0.02, y, -0.56, x + 0.5, y + 0.58, 0, (i + j) % 2 ? yel : navy, S.gloss, { skip: 'k' }); geo.box(x + 0.4, y + 0.24, -0.585, x + 0.44, y + 0.36, -0.56, COL.chrome, S.chrome); geo.box(x + 0.1, y + 0.42, -0.566, x + 0.22, y + 0.5, -0.56, '#ffffff', S.plain, { skip: 'k' }); } geo.box(-0.8, 0, -0.52, 0.82, 0.12, 0, iron, S.metal); geo.box(-0.82, 1.98, -0.6, 0.84, 2.04, 0, iron, S.metal); K.solid(-0.8, -0.58, 0.82, 0.02, 2); });
  // ---- שעון התחנה הגדול, תלוי מהתקרה (שני צדדים), ושלט הרציף
  { const x = -2.5, y = 2.45, z = 3.95 + k * 0.6, R = 0.52; geo.rod([x, y, z - 0.09], [x, y, z + 0.09], R, lv > 1 ? COL.brass : dark, S.gloss, { seg: 22 }); K.sign('st_clock', x, y - R, z - 0.095, R * 2, R * 2, 0.6); K.at(x, z + 0.095, Math.PI, () => K.sign('st_clock', 0, y - R, 0, R * 2, R * 2, 0.6)); geo.rod([x, y + R, z], [x, H, z], 0.045, lv > 1 ? COL.brass : iron, S.metal, { seg: 6 }); K.light(x, z - 0.3, 1.2, 0.3); }
  { const x = 2.5, z = 4.25 + k; geo.box(x - 0.55, 2.34, z - 0.04, x + 0.55, 2.94, z + 0.04, dark, S.gloss); K.sign('st_plat', x, 2.36, z - 0.045, 1.04, 0.56, 0.7); K.at(x, z + 0.045, Math.PI, () => K.sign('st_plat', 0, 2.36, 0, 1.04, 0.56, 0.7)); for (const s of [-0.4, 0.4]) geo.rod([x + s, 2.94, z], [x + s, H, z], 0.014, iron, S.metal, { seg: 4 }); }
  // ---- ספסל רציף עם נוסע וילד, מזוודות, ופס בטיחות צהוב
  K.floor(-w + 0.75, cz - 1.42, w - 0.72, cz - 1.24, yel, S.tile, 6, H, 0.008);
  K.at(2.05, 1.75, 0, () => { K.bench(1.6, { c: '#a8703c', n: 2, act: 'chat' }); });
  const bag = (x, z, h, c, r = 0) => K.at(x, z, r, () => { geo.box(-0.22, 0.06, -0.13, 0.22, h, 0.13, c, S.gloss); for (const q of [0.3, 0.62]) geo.box(-0.225, h * q, -0.135, 0.225, h * q + 0.03, 0.135, shade(c, 0.6), S.gloss); for (const s of [-0.12, 0.12]) geo.rod([s, h, 0.08], [s, h + 0.32, 0.08], 0.01, COL.chrome, S.chrome, { seg: 3 }); geo.box(-0.13, h + 0.3, 0.06, 0.13, h + 0.34, 0.1, '#23262b', S.gloss); K.solid(-0.22, -0.14, 0.22, 0.14, h); });
  bag(0.95, 1.7, 0.66, '#b5321f', 0.2); /* הסף (0, 1.75) חייב להישאר פנוי */ bag(3.12, 1.55, 0.56, '#2f7a5a', -0.25); bag(3.12, 1.05, 0.72, '#33475f', 0.1);
  K.at(-w + 0.5, 0.75, 0, () => K.plant({ kind: 'bush', s: 1.05, pot: navy }));
  // ---- תאורה: מנורות רציף
  for (const [x, z] of [[-0.75, 1.5], [1.6, 1.9], [-2.6, 1.9]]) K.pendant(x, z, 2.76, { style: 'dome', color: lv > 1 ? COL.brass : navy, r: 0.27, lr: 2.0, i: 0.85, c: [1, 0.9, 0.7] });
  for (const x of [-1.9, 2.6]) K.pendant(x, cz + 0.4, 2.62, { style: 'cone', color: yel, r: 0.18, lr: 1.4, i: 0.7 }); K.light(0, 1.0, 1.8, 0.35, [1, 0.93, 0.8]); K.light(0.2, cz - 1.7, 2.0, 0.75, [1, 0.9, 0.7]); K.light(-1.6, 3.2, 1.8, 0.5, [1, 0.9, 0.7]);
  K.left(3.62 + k * 0.5, () => K.picture('pic0', 2.78, 1.0, 0.62)); K.left(5.55 + k, () => K.picture('pic2', 2.6, 1.3, 0.8)); K.left(1.95, () => K.picture('pic1', 2.78, 0.9, 0.56));
  // ---- רמה 1: מכונת כרטיסים; רמה 2: עוד אחת, ורכבת צעצוע על מדף מסביב לקיר
  const auto = () => { geo.box(-0.4, 0, -0.42, 0.4, 1.85, 0, navy, S.gloss); geo.box(-0.42, 1.85, -0.46, 0.42, 1.98, 0, yel, S.glow, { e: 60 }); geo.box(-0.32, 1.05, -0.45, 0.32, 1.62, -0.42, '#10151c', S.gloss); K.card('screen', 0, 1.09, -0.455, 0.56, 0.48, { glow: 0.9 }); geo.box(-0.22, 0.66, -0.44, 0.22, 0.8, -0.42, '#10151c', S.plain); geo.box(0.05, 0.86, -0.45, 0.28, 0.96, -0.42, '#6fe08a', S.glow, { e: 160 }); K.solid(-0.4, -0.46, 0.4, 0, 1.9); K.light(0, -0.8, 1.0, 0.45, [0.8, 0.9, 1]); };
  if (lv) K.right(cz - 0.95, auto);
  if (lv > 1) {
    K.left(3.27, auto);
    const y = 2.62; geo.box(-w, y - 0.06, 0.4, -w + 0.26, y, D, wood, S.wood); geo.box(-w, y - 0.06, D - 0.5, w, y, D - 0.0, wood, S.wood); for (const x of [0.07, 0.19]) geo.box(-w + x, y, 0.4, -w + x + 0.015, y + 0.02, D, COL.steel, S.chrome);
    K.left(3.1, () => { const car = (x, c, L, loco) => { geo.box(x - L / 2, y + 0.06, -0.19, x + L / 2, y + (loco ? 0.2 : 0.29), -0.05, c, S.gloss); if (loco) { geo.box(x + L * 0.12, y + 0.2, -0.19, x + L / 2, y + 0.33, -0.05, c, S.gloss); geo.cyl(x - L * 0.3, y + 0.2, -0.12, 0.025, 0.1, '#23262b', S.gloss, { seg: 6, r2: 0.035 }); geo.ball(x - L / 2 - 0.01, y + 0.13, -0.12, 0.03, '#fff0b0', S.lamp, { seg: 5, rings: 3 }); } else for (let k = 0; k < 4; k++) geo.box(x - L / 2 + 0.05 + k * L * 0.23, y + 0.16, -0.194, x - L / 2 + 0.05 + k * L * 0.23 + 0.07, y + 0.24, -0.19, '#fff2c0', S.glow, { e: 90, skip: 'k' }); for (const q of [-0.3, 0.3]) geo.box(x + q * L - 0.04, y + 0.015, -0.17, x + q * L + 0.04, y + 0.08, -0.07, '#17191c', S.gloss); }; car(-1.35, '#c8321c', 0.42, true); car(-0.86, navy, 0.48); car(-0.34, yel, 0.48); car(0.18, '#2f7a5a', 0.48); car(0.7, '#c8321c', 0.48); });
    K.at(0.25, 2.9 + k * 0.4, 0, () => K.rug(-1.0, -0.62, 1.0, 0.62, dark, '#2b5fb4'));
  }
  // ---- אנשים
  K.person(w - 1.25, 3.3, { yaw: Math.PI / 2, kind: 'worker', act: 'stock' }); // מסדר עיתונים
  K.person(0.15, cz - 1.12, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(-w + 1.35, 3.7 + k * 0.5, { yaw: -Math.PI / 2, act: 'browse' }); K.person(-1.95, cz - 1.05, { yaw: Math.PI, act: 'phone' }); K.person(0.75, cz - 1.2, { yaw: Math.PI + 0.3, kind: 'kid', role: 'kid', act: 'browse' });
}

export default {
  id: 'kiosk', W: 7.8, D: 8.0, H: 3.3, runner: 0, chandelier: false,
  floor: ['#cdb48c', 11, 30], wall: '#f6ecd2', ceil: '#f4ecd8', trim: '#26444c', frame: '#1f3f4a',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: 0.4, z: 4.0, yaw: Math.PI * 0.62, pitch: -0.04 }, { name: 'c', x: 0.2, z: 3.6, yaw: Math.PI * 1.4, pitch: -0.04 }],
  build(K, o) {
    const lv = levelOf(o);
    (o.brand === 'stationk' ? station : lake)(K, o, lv);
  },
};
