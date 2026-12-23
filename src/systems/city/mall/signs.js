// הקניון — השלטים (נכנסים לאטלס של inside/labels.js בזמן הבנייה). הלוגואים האמיתיים של המותגים מ-quarry/brands.
import { text, rr, plate, menuBoard, poster, shopSign, deep, accent, drawBrand, brandMeta } from '../inside/labels.js';
import { SHOPS, FOODS, SUPER_SHOP, DEPT, SUPER, ATRIUM, STREET, FOOD, SHOP_W, SHOP_Z } from './plan.js';

export function addSigns(K, P) {
  const L = K.label;
  L('welcome', 1300, 214, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#120620'); q.addColorStop(0.5, deep('mall', '#2a0f47')); q.addColorStop(1, '#120620'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.fillStyle = accent('mall'); g.fillRect(0, h - 10, w, 10); g.fillRect(0, 0, w, 6);
    g.save(); rr(g, w - 300, 24, 260, h - 54, 14); g.fillStyle = '#fff'; g.fill(); g.clip(); drawBrand(g, 'mall', 'logo', w - 292, 30, 244, h - 66, 'contain'); g.restore();
    text(g, 'קניון טורבו', w - 340, h * 0.36, w - 400, 104, '#fff', 'right', 900); text(g, 'כל העיר תחת גג אחד', w - 344, h * 0.74, w - 400, 50, accent('mall'), 'right', 600);
  });
  for (const [n, id, line, fb] of [['banner-w', 'dept', 'הכול לבית, הכול למשפחה', '#2c0a3c'], ['banner-e', 'shibolet', 'טרי מהשדה — כל יום', '#0f3a14']]) L(n, 340, 560, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, deep(id, fb)); q.addColorStop(1, '#0b0d12'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.save(); rr(g, 34, 60, w - 68, 210, 16); g.fillStyle = '#fff'; g.fill(); g.clip(); drawBrand(g, id, 'logo', 42, 68, w - 84, 194, 'contain'); g.restore();
    text(g, (brandMeta(id) || {}).name || '', w / 2, 340, w - 40, 54, '#fff', 'center', 900); text(g, line, w / 2, 400, w - 40, 32, accent(id), 'center', 600);
    g.strokeStyle = accent(id); g.lineWidth = 5; g.strokeRect(12, 12, w - 24, h - 24); text(g, id === 'dept' ? '→ באגף המערבי' : '← באגף המזרחי', w / 2, 490, w - 60, 30, '#fff', 'center', 700);
  });
  L('p-sale', 220, 320, (g, w, h) => poster(g, w, h, 'סוף עונה', 'עד 50% הנחה', '#d0302a', '#7a1020', (G, r) => { G.fillStyle = '#fff'; G.beginPath(); G.arc(0, 0, r, 0, 7); G.fill(); text(G, '50%', 0, 4, r * 1.8, r, '#d0302a', 'center', 900); }));
  L('p-coffee', 220, 320, (g, w, h) => poster(g, w, h, 'קפה ומאפה', 'רק ₪32 בקפה טורבו', '#5a3218', '#241006', (G, r) => { G.fillStyle = '#f7f1e4'; rr(G, -r * 0.7, -r * 0.5, r * 1.2, r * 1.1, 12); G.fill(); G.lineWidth = 9; G.strokeStyle = '#f7f1e4'; G.beginPath(); G.arc(r * 0.62, 0, r * 0.3, -1.4, 1.4); G.stroke(); G.fillStyle = '#4a2814'; G.beginPath(); G.ellipse(-r * 0.1, -r * 0.46, r * 0.52, r * 0.14, 0, 0, 7); G.fill(); G.strokeStyle = 'rgba(255,255,255,.55)'; G.lineWidth = 6; for (const x of [-0.4, 0, 0.3]) { G.beginPath(); G.moveTo(x * r, -r * 0.7); G.quadraticCurveTo((x + 0.2) * r, -r * 0.95, x * r, -r * 1.2); G.stroke(); } }));
  L('p-sefer', 220, 320, (g, w, h) => poster(g, w, h, 'שבוע הספר', 'דף ועט · קומה 1', '#1f5a6b', '#0c2630', (G, r) => { for (const [i, c] of ['#d9531e', '#f2c230', '#f7f1e4', '#3aa55d'].entries()) { G.fillStyle = c; G.fillRect(-r * 0.8, r * 0.4 - i * r * 0.32, r * 1.6 - i * 12, r * 0.28); } }));
  L('p-gift', 220, 320, (g, w, h) => poster(g, w, h, 'מתנה לחג', 'עטיפה חינם', '#7a2f63', '#2a0f2a', (G, r) => { G.fillStyle = '#f2c230'; G.fillRect(-r * 0.7, -r * 0.4, r * 1.4, r * 1.1); G.fillStyle = '#d0302a'; G.fillRect(-r * 0.12, -r * 0.4, r * 0.24, r * 1.1); G.fillRect(-r * 0.7, 0, r * 1.4, r * 0.2); G.beginPath(); G.ellipse(-r * 0.3, -r * 0.5, r * 0.3, r * 0.16, 0.5, 0, 7); G.ellipse(r * 0.3, -r * 0.5, r * 0.3, r * 0.16, -0.5, 0, 7); G.fill(); }));
  L('exit', 256, 72, (g, w, h) => { g.fillStyle = '#0f7a3b'; g.fillRect(0, 0, w, h); text(g, 'יציאה לחניה', w / 2, h / 2 + 2, w - 16, 42, '#fff', 'center', 800); });
  L('upstairs', 420, 80, (g, w, h) => plate(g, w, h, '↑ הגלריה · קומה 2', null, '#1b2530'));
  L('directory', 440, 500, (g, w, h) => directory(g, w, h));
  for (const s of SHOPS) L('shop-' + s.id, 680, 94, (g, w, h) => shopSign(g, s.brand, w, h, s.name));
  // עד כאן, ובשורות הבאות: מה שרואים מיד בכניסה (EARLY ב-index.js). הם ראשונים באטלס, ולכן לכרטיס עולה קודם רק החלק העליון
  for (const f of FOODS) L('food-' + f.id, 680, 94, (g, w, h) => shopSign(g, f.brand, w, h, f.name));
  L('foodcourt', 720, 104, (g, w, h) => plate(g, w, h, 'מתחם המזון', 'שולחן העיר · קפה טורבו · גלידת הכפר', '#3a1a0c', '#fff', '#ffb45a'));
  L('dept', 900, 190, (g, w, h) => shopSign(g, 'dept', w, h, 'כלבו השדרה')); L('super', 900, 190, (g, w, h) => shopSign(g, 'shibolet', w, h, 'שיבולת'));
  L('juice', 300, 80, (g, w, h) => plate(g, w, h, 'מיץ סחוט', null, '#d9731e')); L('pretzel', 300, 80, (g, w, h) => plate(g, w, h, 'בייגלה חם', null, '#7a4a1f'));
  for (const u of P.upper) L(u.id, 680, 94, (g, w, h) => { if (u.brand && !u.window) shopSign(g, u.brand, w, h, u.name); else { const [a, b] = u.colors || [deep(u.brand), accent(u.brand)]; g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, h - 7, w, 7); text(g, u.name, w / 2, h / 2, w - 60, 62, b, 'center', 900); } });
  L('closed', 200, 110, (g, w, h) => { g.fillStyle = '#f4efe2'; g.fillRect(0, 0, w, h); text(g, 'סגור', w / 2, 36, w - 20, 44, '#b0212e', 'center', 900); text(g, 'חוזרים אחרי הצהריים', w / 2, 82, w - 16, 22, '#2b2f36', 'center', 600); });
  for (const f of FOODS) { L('menu-' + f.id, 560, 260, (g, w, h) => menuBoard(g, w, h, f.items, { ac: accent(f.brand), frame: '#4a3020' })); }
  const D = deep('dept', '#2c0a3c');
  for (const [n, a, b] of [['dept-wear', 'גברים ונוער', 'חליפות · חולצות · כובעים'], ['dept-home', 'הבית', 'צלחות · סירים · ספלים'], ['dept-bags', 'תיקים ואביזרים', null], ['fitting', 'תאי מדידה', null], ['till-clothes', 'קופה', null], ['till-home', 'קופה — הבית', null]]) L(n, 420, 90, (g, w, h) => plate(g, w, h, a, b, D, '#fff', accent('dept')));
  const G = deep('shibolet', '#0f3a14'), Y = accent('shibolet', '#f2b705');
  SUPER_SHOP.aisles.forEach((n, i) => L('aisle-' + i, 330, 90, (g, w, h) => { g.fillStyle = G; g.fillRect(0, 0, w, h); rr(g, w - 78, 9, 68, h - 18, 9); g.fillStyle = Y; g.fill(); text(g, String(i + 1), w - 44, h / 2 + 3, 60, 52, G, 'center', 900); text(g, n, w - 92, h / 2 + 2, w - 110, 44, '#fff', 'right', 800); }));
  SUPER_SHOP.short.forEach((n, i) => L('short-' + i, 330, 80, (g, w, h) => plate(g, w, h, n, null, '#a8431c')));
  for (const n of ['חלב', 'גבינות', 'יוגורט', 'מיצים', 'ביצים']) L('fr-' + n, 300, 60, (g, w, h) => { g.fillStyle = '#1f5a8a'; g.fillRect(0, 0, w, h); text(g, n, w / 2, h / 2 + 2, w - 20, 44, '#fff', 'center', 800); });
  L('veg', 520, 96, (g, w, h) => plate(g, w, h, 'ירקות ופירות', 'טרי מהשדה, כל בוקר', '#2f7a3a'));
  for (let i = 1; i <= 4; i++) L('till-' + i, 96, 96, (g, w, h) => { g.fillStyle = Y; g.fillRect(0, 0, w, h); text(g, String(i), w / 2, h / 2 + 4, w, 80, G, 'center', 900); });
}
function directory(g, w, h) {
  g.fillStyle = '#10202c'; g.fillRect(0, 0, w, h); text(g, 'מפת הקניון', w / 2, 30, w - 40, 36, '#fff', 'center', 800);
  const mx = 16, my = 60, mw = w - 32, mh = 220, sx = mw / 148, sz = mh / 60;
  const R = (a, b, c, d, col, label, fs = 14) => { const px = mx + mw - (c + 74) * sx, pw = (c - a) * sx, pz = my + (60 - d) * sz, ph = (d - b) * sz; g.fillStyle = col; g.fillRect(px, pz, pw, ph); g.strokeStyle = '#0b141b'; g.lineWidth = 1.5; g.strokeRect(px, pz, pw, ph); if (label) text(g, label, px + pw / 2, pz + ph / 2, pw - 4, fs, '#fff', 'center', 700); };
  R(DEPT.x0, DEPT.z0, DEPT.x1, DEPT.z1, deep('dept'), 'כלבו השדרה', 16); R(SUPER.x0, SUPER.z0, SUPER.x1, SUPER.z1, deep('shibolet'), 'שיבולת', 17); R(STREET.x0, STREET.z0, STREET.x1, STREET.z1, '#5f6f7a', 'הרחוב הפנימי'); R(ATRIUM.x0, 0, ATRIUM.x1, ATRIUM.z1, '#3f7f95', 'מזרקה'); R(FOOD.x0, FOOD.z0, FOOD.x1, FOOD.z1, '#a35a2a', 'מזון');
  for (const s of SHOPS) { const sw = SHOP_W[s.side], [a, b] = SHOP_Z[s.side]; R(s.x - sw / 2, a, s.x + sw / 2, b, deep(s.brand), ''); }
  const hx = mx + mw / 2, hz = my + 57 * sz; g.fillStyle = '#e8473e'; g.beginPath(); g.arc(hx, hz, 8, 0, 7); g.fill(); text(g, 'אתה כאן', hx, hz - 18, 90, 15, '#ffd5d0', 'center', 700);
  SHOPS.map((s) => s.name.split(' — ')[0]).concat(FOODS.map((f) => f.name)).forEach((n, i) => text(g, '• ' + n, w - 20 - (i % 2) * (w / 2 - 8), 304 + Math.floor(i / 2) * 23, w / 2 - 26, 17, '#d9e6ef', 'right', 600));
}
