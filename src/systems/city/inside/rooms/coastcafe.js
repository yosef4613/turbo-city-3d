// בית קפה על החוף: קירות קרשים לבנים ותכלת, חלון ענק אל הים (ים, חוף, מפרשיות ומגדלור בגאומטריה — מחשיך בלילה),
// דלפק שהוא סירה חתוכה, סככת קש, כיסאות נוח על חול, שמשיית קש, דקלים ופנסי חבל.
import { text } from '../labels.js';
import { Q, tube, ring, disc } from './shapes_r1.js';
import { shade } from '../geom.js';
import { planks, serve, thatch, parasol, palmTree, ropeLamp, oar } from './shapes_sit.js';

const AQUA = '#4fa9b8', NAVY = '#1f4f7c', WOOD = '#c8a270', ROPE = '#cdb07c', WHITE = '#f3f5f2';

/** הנוף שמאחורי החלון: x0..x1, מהאדן (zb) עד הקיר האחורי (D). הכול S.out — יום ולילה לפי השעה */
function seaView(K, x0, x1, zb, D) {
  const { S, geo } = K, O = S.out, hy = 1.74, zf = D - 0.06, sk = ['#d9eef2', '#b9e0ee', '#93cde8', '#74bbe0', '#5aa8d6'];
  sk.forEach((c, i) => K.panel((x0 + x1) / 2, hy + i * 0.3, zf, x1 - x0, 0.301, c, O));
  for (const s of [0, 1]) { const x = s ? x1 : x0; for (const [y0, y1, c] of [[0.8, hy, '#2f8fb0'], [hy, 3.3, '#93cde8']]) Q(K, [x, y0, zb], [x, y0, zf], [x, y1, zf], [x, y1, zb], [s ? -1 : 1, 0, 0], c, O); }
  // חול, קצף ורצועות ים — מישור שעולה אל האופק
  const Z = [zb, zb + 0.16, zb + 0.22, zb + 0.34, zb + 0.5, zb + 0.72, zf], zy = (z) => 0.82 + (hy - 0.82) * (z - zb) / (zf - zb), C = ['#ecd8a4', '#dcc48c', '#a9dcd4', '#5cc0c4', '#2f9dbb', '#1f7ea8'];
  for (let i = 0; i < 6; i++) geo.quad([x0, zy(Z[i]), Z[i]], [x0, zy(Z[i + 1]), Z[i + 1]], [x1, zy(Z[i + 1]), Z[i + 1]], [x1, zy(Z[i]), Z[i]], [0, 0.72, -0.69], C[i], O);
  for (let i = 0; i < 9; i++) { const x = x0 + 0.4 + (i * 1.37) % (x1 - x0 - 1.2), z = zb + 0.24 + (i % 4) * 0.13, w = 0.35 + (i % 3) * 0.2; K.panel(x + w / 2, zy(z) + 0.012, z - 0.02, w, 0.014, '#f7fcfb', O); }
  for (const [x, y, r] of [[x0 + 1.2, 2.5, 0.2], [x0 + 1.5, 2.56, 0.26], [x0 + 1.85, 2.5, 0.18], [x1 - 2.0, 2.3, 0.16], [x1 - 1.75, 2.34, 0.2]]) disc(K, x, y, zf - 0.02, r, '#ffffff', O, { seg: 10, sx: 1.5 });
  // מפרשיות (אור קטן בלילה)
  for (const [x, z, s, c] of [[x0 + 2.0, D - 0.3, 0.34, '#d8402f'], [x1 - 2.55, D - 0.42, 0.46, '#1f5f9a'], [x1 - 1.2, D - 0.2, 0.2, '#e8a52e']]) {
    const y = zy(z); geo.box(x - s * 0.45, y - 0.01, z - 0.03, x + s * 0.4, y + s * 0.16, z + 0.03, c, O); Q(K, [x, y + s * 0.2, z], [x + s * 0.46, y + s * 0.2, z], [x, y + s * 1.3, z], [x, y + s * 1.3, z], [0, 0, -1], '#ffffff', O); Q(K, [x - s * 0.05, y + s * 0.2, z], [x - s * 0.36, y + s * 0.2, z], [x - s * 0.05, y + s * 1.05, z], [x - s * 0.05, y + s * 1.05, z], [0, 0, -1], '#dfe9ee', O); geo.ball(x, y + s * 1.34, z, 0.018, '#fff0c0', O, { seg: 4, rings: 2, e: 255 });
  }
  // מגדלור על סלע
  const lx = x1 - 0.72, lz = D - 0.28, ly = zy(lz) - 0.05; geo.ball(lx, ly, lz, 0.26, '#7c7468', O, { seg: 7, rings: 3, half: true, sy: 0.6, sx: 1.5 });
  for (let i = 0; i < 4; i++) geo.cyl(lx, ly + 0.1 + i * 0.17, lz, 0.085 - i * 0.011, 0.17, i % 2 ? '#ffffff' : '#d8402f', O, { seg: 8, r2: 0.074 - i * 0.011, caps: '' }); geo.cyl(lx, ly + 0.78, lz, 0.05, 0.08, '#ffe9a8', O, { seg: 7, e: 255 }); geo.cyl(lx, ly + 0.86, lz, 0.07, 0.07, '#d8402f', O, { seg: 7, r2: 0.01, caps: '' });
}
/** דלפק: סירה חתוכה לאורך — הדופן אל הלקוח, החרטום ב-‎+x */
function boatCounter(K, L) {
  const { S, geo } = K, N = 11, sec = (i) => { const t = i / N, b = 0.56 * (t < 0.5 ? 0.9 + 0.2 * t : Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.5) ** 2.2))), up = Math.max(0, (t - 0.45) / 0.55) ** 2; return { x: -L / 2 + t * L, b, y: 1.02 + 0.52 * up, m2: 0.8 + 0.5 * up, m1: 0.36 + 0.42 * up, k: 0.1 + 0.62 * Math.max(0, (t - 0.7) / 0.3) ** 2 }; };
  for (let i = 0; i < N; i++) {
    const a = sec(i), c = sec(i + 1); for (const s of i < 6 ? [-1] : [-1, 1]) {
      const p = (q, y, m) => [q.x, y, s * q.b * m];
      Q(K, p(a, a.k, 0.45), p(c, c.k, 0.45), p(c, c.m1, 0.84), p(a, a.m1, 0.84), [0, -0.4, s], NAVY, S.gloss, [0.55, 0.55, 0.8, 0.8]); Q(K, p(a, a.m1, 0.84), p(c, c.m1, 0.84), p(c, c.m2, 0.97), p(a, a.m2, 0.97), [0, 0, s], WHITE, S.gloss, [0.84, 0.84, 1, 1]);
      Q(K, p(a, a.m2, 0.97), p(c, c.m2, 0.97), p(c, c.y, 1), p(a, a.y, 1), [0, 0, s], AQUA, S.gloss); geo.rod([a.x, a.y, s * a.b], [c.x, c.y, s * c.b], 0.04, WOOD, S.wood, { seg: 4 }); geo.rod([a.x, a.m1, s * a.b * 0.86], [c.x, c.m1, s * c.b * 0.86], 0.02, '#d8402f', S.gloss, { seg: 3 });
      if (i > 6) Q(K, p(a, a.m1, 0.8), p(c, c.m1, 0.8), p(c, c.y, 0.95), p(a, a.y, 0.95), [0, 0.3, -s], WOOD, S.wood, [0.6, 0.6, 1, 1]);
    }
    if (i > 6) Q(K, [a.x, a.m1, -a.b * 0.8], [c.x, c.m1, -c.b * 0.8], [c.x, c.m1, c.b * 0.8], [a.x, a.m1, a.b * 0.8], [0, 1, 0], shade(WOOD, 0.7), S.wood, 0.7);
  }
  const x1 = -L / 2 + L * 0.66; geo.box(-L / 2, 0.1, -0.22, x1 - 0.3, 1.0, 0.4, WHITE, S.wood, { skip: 'fb' }); Q(K, [-L / 2, 0.12, -0.23], [-L / 2, 0.12, -0.2], [-L / 2, 1.0, -0.2], [-L / 2, 1.0, -0.5], [-1, 0, 0], WHITE, S.wood, 0.9); Q(K, [-L / 2, 0.12, -0.23], [-L / 2, 0.4, -0.42], [-L / 2, 1.0, -0.5], [-L / 2, 1.0, -0.2], [-1, 0, 0], WHITE, S.wood, 0.9); geo.box(-L / 2 - 0.05, 1.0, -0.56, x1, 1.05, 0.44, WOOD, S.wood); for (const x of [-L / 2 + 0.5, 0.3, L / 2 - 0.7]) geo.box(x - 0.09, 0, -0.34, x + 0.09, 0.3, 0.34, '#8a623a', S.wood);
  // עוגן מצויר על הדופן וחבל בחרטום
  const ax = -L * 0.27; tube(K, [[ax, 0.74, -0.57], [ax, 0.44, -0.545]], 0.018, NAVY, S.gloss, 3); tube(K, [[ax - 0.13, 0.54, -0.55], [ax - 0.08, 0.45, -0.545], [ax, 0.42, -0.545], [ax + 0.08, 0.45, -0.545], [ax + 0.13, 0.54, -0.55]], 0.016, NAVY, S.gloss, 3); geo.box(ax - 0.08, 0.66, -0.58, ax + 0.08, 0.69, -0.55, NAVY, S.gloss);
}
/** כיסא נוח: בד פסים על מסגרת עץ (כ-100) */
function deckChair(K, c) {
  const { S, geo } = K, n = 5, w = 0.56; const P = [[-0.34, 0.47], [0.14, 0.4], [0.3, 0.62], [0.5, 1.08]];
  for (let i = 0; i < n; i++) { const a = -w / 2 + w * i / n, b = a + w / n, cc = i % 2 ? WHITE : c; for (let j = 0; j < 3; j++) Q(K, [a, P[j][1], P[j][0]], [b, P[j][1], P[j][0]], [b, P[j + 1][1], P[j + 1][0]], [a, P[j + 1][1], P[j + 1][0]], [0, 0.6, -0.8], cc, S.fabric, j ? 1 : 0.92); }
  Q(K, [-w / 2, 0.4, 0.15], [w / 2, 0.4, 0.15], [w / 2, 1.08, 0.51], [-w / 2, 1.08, 0.51], [0, 0, 1], c, S.fabric, 0.8);
  for (const s of [-1, 1]) { const x = s * 0.31; geo.rod([x, 0.02, -0.38], [x, 1.14, 0.52], 0.022, WOOD, S.wood, { seg: 4 }); geo.rod([x, 0.02, 0.46], [x, 0.52, -0.4], 0.022, WOOD, S.wood, { seg: 4 }); geo.box(x - 0.035, 0.58, -0.36, x + 0.035, 0.61, 0.16, WOOD, S.wood); } for (const [y, z] of [[1.1, 0.5], [0.47, -0.36], [0.05, 0.44]]) geo.rod([-0.31, y, z], [0.31, y, z], 0.02, WOOD, S.wood, { seg: 4 });
  geo.box(-0.2, 0.86, 0.32, 0.2, 1.04, 0.42, shade(c, 1.25), S.fabric); K.solid(-0.32, -0.36, 0.32, 0.5, 0.9); K.person(0, -0.06, { kind: 'sit', act: 'chat' });
}

export default {
  id: 'coastcafe', W: 10, D: 10.2, H: 3.7,
  floor: ['#cdbfa6', 10], wall: '#dfe8e8', wallK: 6, wains: { h: 1.0, c: '#7fc0c8', k: 2 }, back: '#dfe8e8', ceil: '#e9e6dc', ceilK: 2, trim: '#f3f5f2', frame: '#e8f0f0',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: -0.6, z: 6.0, yaw: Math.PI * 0.72, pitch: -0.03 }, { name: 'c', x: -0.3, z: 5.4, yaw: Math.PI * 1.3, pitch: -0.03 }],
  build(K, o) {
    const { S, geo, labels } = K, W = K.W, D = K.D, H = K.H, w = W / 2, zb = D - 1.15, LC = [1, 0.93, 0.8];
    planks(K, 1.3, H - 0.1, 0.3, '#a9bcc0', { d: zb, back: 0 });
    for (let z = 1.7; z < zb; z += 1.75) geo.box(-w, H - 0.2, z - 0.07, w, H, z + 0.07, '#f0efe8', S.wood, { skip: 'tlr' });
    // ---- הקיר שלפני הים: חלון רחב, ומימינו לוח התפריט
    const wx0 = -1.95, wx1 = w - 0.3, y0 = 0.92, y1 = 2.72; seaView(K, wx0 - 0.4, w - 0.02, zb + 0.06, D);
    const wall = (a, b, c, d, col = '#dfe8e8', k = S.plaster) => geo.box(a, b, zb, c, d, zb + 0.08, col, k, { skip: 'k', aoB: 0.92 });
    wall(-w, 0, w, y0, '#7fc0c8', S.wood); wall(-w, y0, wx0, H); wall(wx1, y0, w, H); wall(wx0, y1, wx1, H); K.seg(-w, zb + 0.04, w, zb + 0.04, 0.12); K.shadow(-w, zb - 0.05, w, zb + 0.1, 0.5);
    geo.box(wx0 - 0.12, y0 - 0.05, zb - 0.16, wx1 + 0.12, y0 + 0.02, zb + 0.1, WHITE, S.wood); for (let i = 0; i <= 3; i++) { const x = wx0 + (wx1 - wx0) * i / 3; geo.box(x - 0.045, y0, zb - 0.05, x + 0.045, y1, zb + 0.08, WHITE, S.wood); } geo.box(wx0 - 0.1, y1 - 0.02, zb - 0.06, wx1 + 0.1, y1 + 0.07, zb + 0.08, WHITE, S.wood);
    K.map.day(...((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])])(geo.pt(wx0, zb - 1.6), geo.pt(wx1, zb)), 0.55, 2.4);
    // ---- סככת הקש והשלט
    thatch(K, -w + 0.02, w - 0.02, 3.35, zb, 2.86, zb - 0.78, 34, 0.2); for (const x of [-w + 0.12, w - 0.12]) geo.cyl(x, 0, zb - 0.7, 0.06, 2.9, WOOD, S.wood, { seg: 6, caps: '' });
    { const q = labels.ratio(o.logo), lw = 3.7, lh = lw / q, z = zb - 0.86, y = 2.72; geo.box(-lw / 2 - 0.1, y - 0.09, z, lw / 2 + 0.1, y + lh + 0.09, z + 0.05, WHITE, S.wood); K.sign(o.logo, 0, y, z - 0.01, lw, lh, 0.65); for (const s of [-1, 1]) tube(K, [[s * 1.5, y + lh + 0.08, z + 0.02], [s * 1.2, H, z + 0.02]], 0.018, ROPE, S.fabric, 3); }
    // ---- הדלפק: הסירה, ועליה לימונדה, מכונת קפה וקופה
    const cz = zb - 2.2;
    K.at(0.75, cz, 0, () => {
      boatCounter(K, 5.0); serve(K, 4.7, 1.1, 1.05, { till: -0.15, wx: -0.6, sx: -0.75, r: 3.2 });
      const y = 1.05; // מכל לימונדה: גוף צהוב, קרח, לימונים, ברז
      for (const [x, c, c2] of [[-2.1, '#f2d24a', '#e8b81e'], [-1.72, '#ef8f6a', '#d8532f']]) { geo.cyl(x, y, -0.05, 0.12, 0.12, WOOD, S.wood, { seg: 8, caps: '' }); geo.cyl(x, y + 0.12, -0.05, 0.145, 0.34, c, S.gloss, { seg: 10, aoB: 0.9 }); geo.cyl(x, y + 0.46, -0.05, 0.155, 0.045, '#e8eef0', S.chrome, { seg: 10 }); for (let i = 0; i < 4; i++) geo.ball(x + Math.sin(i * 1.7) * 0.07, y + 0.2 + i * 0.065, -0.155, 0.035, c2, S.gloss, { seg: 6, rings: 3 }); geo.box(x - 0.02, y + 0.15, -0.26, x + 0.02, y + 0.19, -0.18, '#e8eef0', S.chrome); }
      // מכונת קפה בצבע ים
      geo.box(0.32, y, -0.24, 0.98, y + 0.08, 0.26, '#3a3f44', S.metal); geo.box(0.32, y + 0.08, 0.02, 0.98, y + 0.4, 0.26, '#dfe5e7', S.chrome); geo.box(0.32, y + 0.36, -0.24, 0.98, y + 0.56, 0.26, AQUA, S.gloss); for (const x of [0.5, 0.8]) { geo.cyl(x, y + 0.27, -0.12, 0.05, 0.08, '#dfe5e7', S.chrome, { seg: 6 }); geo.rod([x, y + 0.31, -0.14], [x, y + 0.28, -0.34], 0.018, '#17191c', S.gloss, { seg: 4 }); } for (let i = 0; i < 4; i++) geo.cyl(0.42 + i * 0.15, y + 0.56, 0, 0.045, 0.09, i % 2 ? '#ffffff' : '#f2d24a', S.gloss, { seg: 6, r2: 0.055 });
    });
    K.at(-3.2, cz + 0.15, 0, () => K.display(1.9, ['cakes', 'pastry'], { c: '#7fc0c8', k: S.wood, h: 1.3, d: 0.8, top: WOOD, sc: 1 })); K.at(-3.2, cz + 0.15, 0, () => K.row('@sandwich|basket|thermos|mat', -0.93, 0.93, 1.34, -0.1, { sc: 0.95 })); // כריך, מארז פיקניק, תרמוס ומחצלת
    // ---- לוח התפריט, ומתחתיו מדף
    K.label('coast_menu', 508, 330, (g, a, b) => {
      g.fillStyle = '#1f5a72'; g.fillRect(0, 0, a, b); g.strokeStyle = '#e9d9b4'; g.lineWidth = 16; g.strokeRect(8, 8, a - 16, b - 16); text(g, 'טעם של ים', a / 2, 54, a - 80, 56, '#ffe08a', 'center', 900);
      o.items.slice(0, 4).forEach((q, i) => { text(g, q[0], a - 40, 116 + i * 50, 290, 42, '#ffffff', 'right', 700); text(g, '₪' + q[1], 40, 116 + i * 50, 110, 44, '#ffd27a', 'left', 800); });
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 5; g.beginPath(); for (let x = 30; x <= a - 30; x += 4) g.lineTo(x, 88 + Math.sin(x / 11) * 4); g.stroke();
    });
    K.at(-3.42, zb, 0, () => { geo.box(-1.28, 1.66, -0.07, 1.28, 3.34 - 0.02, 0, WOOD, S.wood); K.sign('coast_menu', 0, 1.72, -0.08, 2.3, 1.02, 0.5); geo.box(-1.3, 1.24, -0.32, 1.3, 1.29, 0, WOOD, S.wood); K.row('mugs', -1.25, 1.25, 1.29, -0.24, { sc: 0.9 }); });
    // ---- שמאל המסך: פינת חול עם כיסאות נוח ושולחן נמוך
    K.floor(1.75, 2.0, w - 0.12, 6.0, '#e3cd99', S.carpet, 0, H, 0.012); K.floor(2.05, 1.72, w - 0.4, 6.3, '#e3cd99', S.carpet, 0, H, 0.01); // שני מלבנים — שפה לא ישרה
    K.at(3.75, 3.0, Math.PI * 0.72, () => deckChair(K, '#2f86c0')); K.at(3.75, 5.2, Math.PI * 0.3, () => deckChair(K, '#e8944a'));
    K.at(2.95, 4.1, 0, () => { geo.cyl(0, 0.36, 0, 0.36, 0.05, WOOD, S.wood, { seg: 12 }); geo.cyl(0, 0, 0, 0.26, 0.36, '#e9e2d2', S.wood, { seg: 8, r2: 0.2, caps: '' }); for (const [x, z, c] of [[-0.12, 0.06, '#f2d24a'], [0.14, -0.05, '#ef8f6a']]) { geo.cyl(x, 0.41, z, 0.042, 0.13, c, S.gloss, { seg: 7, r2: 0.052 }); geo.rod([x, 0.5, z], [x + 0.05, 0.62, z - 0.02], 0.008, '#ffffff', S.plain, { seg: 3 }); } K.solid(-0.3, -0.3, 0.3, 0.3, 0.4); });
    palmTree(K, w - 0.55, 6.75, 2.6, -0.2, 0.85); parasol(K, 2.95, 4.1, 1.25, 2.2, 0.7); K.at(w - 0.55, 1.0, 0, () => K.plant({ kind: 'palm', s: 1.15, pot: '#5fb0bd' }));
    // ---- ימין המסך: שני שולחנות, מעל הראשון שמשיית קש
    const T = { c: WHITE, k: S.wood, r: 0.5, chair: '#6db5c0', foodC: '#e0a94e' };
    K.at(-3.15, 3.0, 0, () => K.cafeTable({ ...T, n: 4, rot: 0.75 })); K.at(-3.3, 5.55, 0, () => K.cafeTable({ ...T, n: 3, rot: 0.4 }));
    K.at(-w + 0.55, 1.0, 0, () => K.plant({ kind: 'palm', s: 1.1, pot: '#e8e1d0' }));
    // ---- הקירות: גלגל הצלה, משוטים, רשת וכוכבי ים, תמונת מפרשית
    K.right(4.1, () => { const y = 2.25; ring(K, 0, y, -0.12, 0.42, 0.1, WHITE, S.gloss, { seg: 16, tube: 6, c2: '#d8402f', every: 2 }); oar(K, [1.15, 1.35, -0.08], [-1.0, 3.05, -0.08], AQUA); oar(K, [-1.15, 1.35, -0.06], [1.0, 3.05, -0.06], '#e8944a'); K.light(0, -0.6, 1.3, 0.45, LC); });
    K.left(5.5, () => { K.picture('pic1', 2.15, 1.7, 1.2); K.light(0, -0.6, 1.3, 0.45, LC); });
    K.left(2.9, () => { const star = (x, y, r, c) => { for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3, P = (b, q) => [x + Math.cos(b) * q, y + Math.sin(b) * q, -0.05]; Q(K, [x, y, -0.07], P(a - 0.6, r * 0.42), P(a, r), P(a + 0.6, r * 0.42), [0, 0, -1], c, S.plain); } }; star(-0.75, 1.75, 0.2, '#ef8f6a'); star(-0.3, 2.35, 0.26, '#f2c25a'); star(0.55, 1.95, 0.22, '#5fb0bd'); star(0.95, 2.5, 0.16, '#ef8f6a'); tube(K, [[-1.4, 2.85, -0.05], [-0.7, 2.62, -0.07], [0, 2.86, -0.05], [0.7, 2.62, -0.07], [1.4, 2.85, -0.05]], 0.025, ROPE, S.fabric, 4); });
    // ---- פנסי חבל ומילוי
    for (const [x, z, y] of [[-1.55, 3.0, 2.75], [1.55, 3.0, 2.75], [-1.55, 5.6, 2.75], [1.55, 5.6, 2.75]]) ropeLamp(K, x, z, y, { lr: 2.1, i: 0.8, lc: LC });
    for (const x of [-3.4, -1.2, 1.0, 3.2]) K.light(x, cz - 0.2, 1.8, 0.62, LC); for (const x of [-3.4, 0, 3.4]) for (const z of [1.6, 4.2]) K.light(x, z, 2.1, 0.4, LC); K.light(-3.4, zb - 0.6, 1.4, 0.6, LC); K.light(1.6, zb - 0.6, 1.8, 0.4, LC); K.light(3.6, 4.2, 2.1, 0.5, LC);
    K.person(-0.35, cz - 1.45, { yaw: Math.PI, kind: 'queue', act: 'wait' });
  },
};
