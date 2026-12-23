// הקניון מבפנים — השלטים: אטלס קנבס אחד (2048×4096). שלטי החנויות — אותו ציור של שלטי החנויות שבעיר (brands.js ·
// drawShopSign: הלוגו האמיתי של המותג מ-quarry/brands + השם), תפריטי המחירים של מתחם המזון (מהמלאי של המשחק הקודם),
// שלטי המעברים והמקררים בסופר (060 · p606Ground), מפת הקניון בכניסה, ושלטי המחלקות בכלבו.
import * as THREE from 'three';
import { rr, text, wayfind } from '../airport/terminal/labels.js';
import { SHOPS, FOODS, SUPER_SHOP, DEPT, SUPER, ATRIUM, STREET, FOOD, SHOP_W, SHOP_Z } from './plan.js';

// city/brands.js מגיע דרך env.brands (בלי ייבוא ישיר — כדי לא לשנות את חלוקת הקבצים של city בבנייה)
let BR = null;
export const setBrands = (b) => { BR = b; };
export const loadLogos = () => (BR && BR.loadFiles ? BR.loadFiles(['city_0.js', 'city_1.js', 'city_2.js']).catch(() => null) : Promise.resolve(null));
const brandMeta = (id) => (BR && BR.brandMeta ? BR.brandMeta(id) : null);
const drawBrand = (...a) => (BR && BR.drawBrand ? BR.drawBrand(...a) : false);
const drawShopSign = (g, id, x, y, w, h) => { if (BR && BR.drawShopSign) BR.drawShopSign(g, id, x, y, w, h); else { g.fillStyle = '#1f3b4d'; g.fillRect(x, y, w, h); text(g, id, x + w / 2, y + h / 2, w - 20, h * 0.5, '#fff', 'center'); } };
const deep = (id, d = '#1f3b4d') => { const m = brandMeta(id); return (m && m.colors && m.colors.deep) || d; };
const accent = (id, d = '#FFE08A') => { const m = brandMeta(id); return (m && m.colors && m.colors.accent) || d; };

function cellList() {
  const L = [];
  const add = (name, w, h, draw) => L.push({ name, w, h, draw });
  add('exit', 320, 84, (g, x, y, w, h) => { g.fillStyle = '#0f7a3b'; g.fillRect(x, y, w, h); text(g, 'יציאה לחניה ⟵', x + w / 2, y + h / 2 + 2, w - 20, 50, '#ffffff', 'center', 800); });
  add('welcome', 1600, 260, (g, x, y, w, h) => {
    g.fillStyle = deep('mall'); g.fillRect(x, y, w, h);
    g.fillStyle = accent('mall'); g.fillRect(x + 24, y + h - 26, w - 48, 7);
    const ls = h - 50;
    g.save(); rr(g, x + w - 30 - ls * 1.4, y + 18, ls * 1.4, ls, 14); g.fillStyle = '#ffffff'; g.fill(); g.clip();
    drawBrand(g, 'mall', 'logo', x + w - 30 - ls * 1.4 + 6, y + 24, ls * 1.4 - 12, ls - 12, 'contain');
    g.restore();
    text(g, 'ברוכים הבאים לקניון טורבו', x + w - 70 - ls * 1.4, y + h * 0.4, w - 140 - ls * 1.4, 100, '#ffffff');
    text(g, 'כל העיר תחת גג אחד · כלבו השדרה · שיבולת · 12 חנויות · מתחם המזון', x + w - 70 - ls * 1.4, y + h * 0.76, w - 140 - ls * 1.4, 40, accent('mall'), 'right', 600);
  });
  for (const [name, id, line] of [['banner-w', 'dept', 'הכול לבית, הכול למשפחה'], ['banner-e', 'shibolet', 'טרי מהשדה — כל יום']]) add(name, 512, 410, (g, x, y, w, h) => {
    const grd = g.createLinearGradient(x, y, x, y + h); grd.addColorStop(0, deep(id)); grd.addColorStop(1, '#0b0f14');
    g.fillStyle = grd; g.fillRect(x, y, w, h);
    g.save(); rr(g, x + 46, y + 30, w - 92, h * 0.52, 18); g.fillStyle = '#ffffff'; g.fill(); g.clip();
    drawBrand(g, id, 'logo', x + 56, y + 40, w - 112, h * 0.52 - 20, 'contain'); g.restore();
    text(g, brandMeta(id) ? brandMeta(id).name : id, x + w / 2, y + h * 0.71, w - 40, 56, '#ffffff', 'center', 800);
    text(g, line, x + w / 2, y + h * 0.86, w - 40, 32, accent(id), 'center', 600);
  });
  // מפת הקניון (נקודה "אתה כאן")
  add('directory', 512, 576, (g, x, y, w, h) => {
    g.fillStyle = '#10202c'; g.fillRect(x, y, w, h);
    text(g, 'מפת הקניון', x + w / 2, y + 34, w - 40, 38, '#ffffff', 'center', 800);
    const mx = x + 20, my = y + 70, mw = w - 40, mh = 260, sx = mw / 148, sz = mh / 60;
    const R = (x0, z0, x1, z1, c, label, fs = 15) => {
      // צפון (z=0) למטה במפה — כמו שעומדים מול המפה כשנכנסים
      const px = mx + (x0 + 74) * sx, pw = (x1 - x0) * sx, pz = my + mh - (z1) * sz, ph = (z1 - z0) * sz;
      g.fillStyle = c; g.fillRect(px, pz, pw, ph);
      g.strokeStyle = '#0b141b'; g.lineWidth = 1.5; g.strokeRect(px, pz, pw, ph);
      if (label) text(g, label, px + pw / 2, pz + ph / 2, pw - 4, fs, '#ffffff', 'center', 700);
    };
    R(DEPT.x0, DEPT.z0, DEPT.x1, DEPT.z1, deep('dept'), 'כלבו השדרה', 17);
    R(SUPER.x0, SUPER.z0, SUPER.x1, SUPER.z1, deep('shibolet'), 'שיבולת', 18);
    R(STREET.x0, STREET.z0, STREET.x1, STREET.z1, '#5f6f7a', 'הרחוב הפנימי', 14);
    R(ATRIUM.x0, 0, ATRIUM.x1, ATRIUM.z1, '#3f7f95', 'מזרקה', 15);
    R(FOOD.x0, FOOD.z0, FOOD.x1, FOOD.z1, '#a35a2a', 'מתחם המזון', 13);
    for (const s of SHOPS) { const sw = SHOP_W[s.side], [z0, z1] = SHOP_Z[s.side]; R(s.x - sw / 2, z0, s.x + sw / 2, z1, deep(s.brand), '', 10); }
    // אתה כאן
    const hx = mx + 74 * sx, hz = my + mh - 2 * sz;
    g.fillStyle = '#e8473e'; g.beginPath(); g.arc(hx, hz, 9, 0, Math.PI * 2); g.fill();
    text(g, 'אתה כאן', hx, hz + 22, 120, 16, '#ffd5d0', 'center', 700);
    // רשימה
    const list = SHOPS.map((s) => s.name.split(' — ')[0]).concat(FOODS.map((f) => f.name));
    list.forEach((n, i) => { const col = i % 2, row = Math.floor(i / 2); text(g, '• ' + n, x + w - 24 - col * (w / 2 - 10), y + 372 + row * 25, w / 2 - 30, 18, '#d9e6ef', 'right', 600); });
  });
  for (const s of SHOPS) add('shop-' + s.id, 900, 120, (g, x, y, w, h) => drawShopSign(g, s.brand, x, y, w, h));
  for (const f of FOODS) {
    add('food-' + f.id, 760, 100, (g, x, y, w, h) => drawShopSign(g, f.brand, x, y, w, h));
    add('menu-' + f.id, 800, 200, (g, x, y, w, h) => {
      g.fillStyle = '#121418'; g.fillRect(x, y, w, h);
      g.fillStyle = accent(f.brand); g.fillRect(x, y, w, 6);
      f.items.forEach((it, i) => {
        const yy = y + 32 + i * 44;
        text(g, it[0], x + w - 26, yy, w * 0.66, 30, '#f3f3f0', 'right', 600);
        text(g, '₪' + it[1], x + 26, yy, 150, 32, '#f2c230', 'left', 800);
      });
    });
  }
  add('sale', 320, 140, (g, x, y, w, h) => { g.fillStyle = '#e8473e'; g.fillRect(x, y, w, h); text(g, 'מבצע!', x + w / 2, y + h * 0.4, w - 20, 64, '#ffffff', 'center', 900); text(g, 'השני ב-50%', x + w / 2, y + h * 0.8, w - 20, 30, '#fff2c4', 'center', 700); });
  add('foodcourt', 1000, 110, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'מתחם המזון', 'שולחן העיר · קפה טורבו · גלידת הכפר', '🍴', 'right', '#5a2a14'));
  add('dept', 1000, 220, (g, x, y, w, h) => drawShopSign(g, 'dept', x, y, w, h));
  add('super', 1000, 220, (g, x, y, w, h) => drawShopSign(g, 'shibolet', x, y, w, h));
  add('dept-wear', 600, 90, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'מחלקת הביגוד', 'בגדי גברים ונוער', '👔', 'right', deep('dept')));
  add('dept-home', 500, 90, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'כלי בית', 'צלחות · סירים · ספלים · כוסות', '🍽', 'right', deep('dept')));
  add('dept-bags', 520, 90, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'תיקים ואביזרים', 'תרמילים · תיקי צד · כובעים', '👜', 'right', deep('dept')));
  add('fitting', 440, 80, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'תאי מדידה', null, '◧', 'right', '#3b2a1a'));
  add('till-clothes', 520, 110, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'קופה — ביגוד', null, '₪', 'right', deep('dept')));
  add('till-home', 520, 110, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'קופה — בית וציוד', null, '₪', 'right', deep('dept')));
  SUPER_SHOP.aisles.forEach((n, i) => add('aisle-' + i, 440, 120, (g, x, y, w, h) => {
    g.fillStyle = deep('shibolet'); g.fillRect(x, y, w, h);
    rr(g, x + w - 100, y + 12, 88, h - 24, 10); g.fillStyle = accent('shibolet'); g.fill();
    text(g, String(i + 1), x + w - 56, y + h / 2 + 3, 80, 64, '#0f3a14', 'center', 900);
    text(g, n, x + w - 120, y + h / 2 + 2, w - 140, 54, '#ffffff', 'right', 800);
  }));
  SUPER_SHOP.short.forEach((n, i) => add('short-' + i, 440, 110, (g, x, y, w, h) => { g.fillStyle = '#b5441f'; g.fillRect(x, y, w, h); text(g, n, x + w / 2, y + h / 2 + 2, w - 30, 52, '#ffffff', 'center', 800); }));
  for (const n of ['חלב', 'גבינות', 'יוגורט', 'מיצים', 'ביצים']) add('fr-' + n, 600, 72, (g, x, y, w, h) => { g.fillStyle = '#2f80c8'; g.fillRect(x, y, w, h); text(g, n, x + w / 2, y + h / 2 + 2, w - 30, 50, '#ffffff', 'center', 800); });
  add('veg', 600, 100, (g, x, y, w, h) => { g.fillStyle = '#3aa55d'; g.fillRect(x, y, w, h); text(g, 'ירקות ופירות טריים', x + w / 2, y + h / 2 + 2, w - 30, 56, '#ffffff', 'center', 800); });
  for (let i = 1; i <= 4; i++) add('till-' + i, 120, 92, (g, x, y, w, h) => { g.fillStyle = '#f4f1e8'; g.fillRect(x, y, w, h); text(g, String(i), x + w / 2, y + h / 2 + 3, w - 10, 78, '#b5441f', 'center', 900); });
  return L;
}

/** createLabels() → { tex, uvOf(name), dispose() } — אטלס 2048×4096 עם אריזה במדפים (כמו בטרמינל) */
export function createLabels() { const it = labelSteps(); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
// בצעדים: כל שלט — צעד (core/interior_loader.js)
export function* labelSteps() {
  const W = 2048;
  const cells = cellList();
  const rect = new Map();
  let x = 0, y = 0, rowH = 0;
  for (const c of cells.slice().sort((a, b) => b.h - a.h)) {
    if (x + c.w > W) { x = 0; y += rowH + 4; rowH = 0; }
    rect.set(c.name, [x, y, c.w, c.h]); c.rect = rect.get(c.name);
    x += c.w + 4; rowH = Math.max(rowH, c.h);
  }
  // גובה האטלס — לפי מה שבאמת בשימוש (כפולה של 256): פחות זיכרון ופחות העלאה לכרטיס
  const H = Math.min(4096, Math.ceil((y + rowH + 4) / 256) * 256);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  // willReadFrequently — הקנבס בזיכרון הרגיל: ההעלאה לכרטיס ברצועות לא מחכה לקריאה חזרה מהכרטיס
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#1b1e21'; g.fillRect(0, 0, W, H);
  yield;
  for (const c of cells) { g.save(); g.beginPath(); g.rect(...c.rect); g.clip(); c.draw(g, ...c.rect); g.restore(); yield; }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return {
    tex,
    used: y + rowH,
    uvOf(name) { const r = rect.get(name); if (!r) return null; return [r[0] / W, 1 - (r[1] + r[3]) / H, (r[0] + r[2]) / W, 1 - r[1] / H]; },
    dispose() { tex.dispose(); },
  };
}
