// הטרמינל מבפנים — השלטים: אטלס קנבס קבוע (דלפקי הצ'ק-אין עם הלוגואים של 8 חברות התעופה, 7 החנויות ומלון השדה עם
// הלוגואים של המעצב, המזנונים, שלטי הכיוון, השערים) וקנבס חי (לוח הטיסות הגדול + מסך לכל שער) שמתעדכן לפי שעון המשחק.
// הלוגואים — אותם לוגואים מפוענחים של השלטים שבחוץ (../signs.js · logoOf); עד שנטענו — השם בטקסט, ואחר כך ציור מחדש.
import * as THREE from 'three';
import { createPatcher } from '../tex_patch.js';
import { FONT, drawBrand, loadArt, brandBitmap, drawBrandBitmap } from '../../brands.js';
import { logoOf } from '../signs.js';
import { BRANDS } from '../../../../../quarry/brands/meta.js';
import { AIR, AIR_NAME, AIRCO, isOurs, airLogoBox } from '../../../../shared/turbo_air.js';
import { AIRLINES, SHOPS, FOOD, CAFE, HOTEL, STATUS, boardRows, gateFlight, hhmm, statusOf } from './plan.js';
import { dish } from './foodart.js';
import { textureSteps } from '../../../../core/interior_loader.js';

export function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// הגודל שנמצא נשמר: הלוח החי מצייר שוב ושוב את אותן מחרוזות, ו-measureText עולה זמן. כשגופן מגיע — המדידות מתבטלות
const FITS = new Map();
if (typeof document !== 'undefined' && document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => FITS.clear());
export function fit(g, str, maxW, size, weight) {
  const key = `${weight}|${size}|${maxW}|${str}`;
  let f = FITS.get(key);
  if (f) { g.font = `${weight} ${f[0]}px ${FONT}`; return f[1]; }
  let s = size, used;
  do { used = s; g.font = `${weight} ${s}px ${FONT}`; if (g.measureText(str).width <= maxW) break; s -= 2; } while (s > 8);
  if (FITS.size > 4000) FITS.clear();
  FITS.set(key, [used, s]);
  return s;
}
export function text(g, str, x, y, maxW, size, color, align = 'right', weight = 700) {
  g.save(); g.direction = 'rtl'; g.textAlign = align; g.textBaseline = 'middle'; fit(g, str, maxW, size, weight); g.fillStyle = color; g.fillText(str, x, y); g.restore();
}
const bname = (id) => (BRANDS[id] && BRANDS[id].name) || id;
const bcol = (id) => (BRANDS[id] && BRANDS[id].colors) || {};
export function logoBox(g, id, x, y, w, h, pad = 6, bg = '#ffffff') {
  g.save(); rr(g, x, y, w, h, Math.min(12, h * 0.12)); g.fillStyle = bg; g.fill(); g.clip();
  if (isOurs(id)) { airLogoBox(g, x, y, w, h); g.restore(); return true; }
  const c = logoOf(id);
  let ok = false;
  if (c) {
    const s = Math.min((w - 2 * pad) / c.width, (h - 2 * pad) / c.height), dw = c.width * s, dh = c.height * s;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(c, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); ok = true;
  } else text(g, AIRLINES[id] ? AIRLINES[id].name : bname(id), x + w / 2, y + h / 2, w - 2 * pad, h * 0.42, bcol(id).deep || '#1f3b4d', 'center');
  g.restore();
  return ok;
}
// הלוגואים המצוירים של המזנונים, הקפה והשכרת הרכב (quarry/brands/data/art_*): נטענים ומצוירים ב-Worker פעם אחת
const ART = { pizza: 'pizza', shawarma: 'shawarma', salads: 'salatim', juice: 'mitzim', gatecafe: 'shaar', termcafe: 'terminalcafe', rental: 'rental' }, ART_W = 141, ART_H = 94, artOk = new Set();
let artJob = null;
const askArt = () => { artJob ||= Promise.all(Object.values(ART).map((a) => loadArt(a).then((ok) => ok && brandBitmap(a, 'logo', ART_W, ART_H)).then((b) => { if (b) artOk.add(a); }).catch(() => {}))); };
function artBox(g, id, x, y) { // true — צויר
  if (!artOk.has(ART[id])) return false;
  g.save(); rr(g, x, y, ART_W, ART_H, 10); g.clip(); const ok = drawBrandBitmap(g, ART[id], 'logo', x, y, ART_W, ART_H); g.restore(); return ok !== false;
}
// שלט כיוון בסגנון שדה תעופה: רקע כחול כהה, טקסט לבן, סמל צהוב
export function wayfind(g, x, y, w, h, main, sub, icon, iconSide = 'right', bg = '#14324a') {
  g.fillStyle = '#0b0d10'; g.fillRect(x, y, w, h);
  rr(g, x + 3, y + 3, w - 6, h - 6, 8); g.fillStyle = bg; g.fill();
  const iw = icon ? h * 0.8 : 0;
  if (icon) {
    const ix = iconSide === 'right' ? x + w - iw - h * 0.1 : x + h * 0.1;
    rr(g, ix, y + h * 0.1, iw, h * 0.8, 8); g.fillStyle = '#f2c230'; g.fill();
    text(g, icon, ix + iw / 2, y + h / 2 + 2, iw * 0.9, h * 0.6, '#111', 'center', 800);
  }
  const tx = iconSide === 'right' ? x + w - iw - h * 0.3 : x + w - h * 0.25;
  const avail = w - iw - h * 0.55;
  if (sub) { text(g, main, tx, y + h * 0.38, avail, h * 0.42, '#ffffff'); text(g, sub, tx, y + h * 0.76, avail, h * 0.22, '#9fc3dd', 'right', 600); }
  else text(g, main, tx, y + h / 2 + 2, avail, h * 0.52, '#ffffff');
}

// ---------- התאים (שם → [רוחב, גובה] בפיקסלים, וציור) ----------
function cellList(gates) {
  const L = [];
  const add = (name, w, h, draw) => L.push({ name, w, h, draw });
  add('welcome', 1600, 196, (g, x, y, w, h) => {
    g.fillStyle = '#0d2f37'; g.fillRect(x, y, w, h);
    g.fillStyle = '#d4b376'; g.fillRect(x + 24, y + h - 22, w - 48, 6);
    const ls = h - 40;
    g.save(); rr(g, x + w - 30 - ls * 1.3, y + 16, ls * 1.3, ls, 12); g.fillStyle = '#e9dab9'; g.fill(); g.clip();
    const ok = drawBrand(g, 'airport', 'logo', x + w - 30 - ls * 1.3 + 4, y + 20, ls * 1.3 - 8, ls - 8, 'contain');
    if (!ok) text(g, '✈', x + w - 30 - ls * 0.65, y + 16 + ls / 2, ls, ls * 0.7, '#03262d', 'center');
    g.restore();
    text(g, 'ברוכים הבאים לנמל התעופה טורבו סיטי', x + w - 60 - ls * 1.3, y + h * 0.42, w - 120 - ls * 1.3, 86, '#f3f7fa');
    text(g, 'WELCOME · TURBO CITY AIRPORT', x + w - 60 - ls * 1.3, y + h * 0.78, w - 120 - ls * 1.3, 34, '#d4b376', 'right', 600);
  });
  add('exit', 320, 100, (g, x, y, w, h) => { g.fillStyle = '#0f7a3b'; g.fillRect(x, y, w, h); text(g, 'יציאה ⟵', x + w / 2, y + h / 2 + 2, w - 20, 60, '#ffffff', 'center', 800); });
  add('staff-only', 300, 80, (g, x, y, w, h) => { g.fillStyle = '#a3161b'; g.fillRect(x, y, w, h); text(g, 'לצוות בלבד', x + w / 2, y + h / 2 + 2, w - 24, 46, '#ffffff', 'center', 800); });
  add('baghall', 420, 100, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'אולם מיון המזוודות', 'BAGGAGE HALL', '▤', 'right', '#3a4a22'));
  add('info', 380, 124, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'מודיעין', 'INFORMATION', 'i'));
  add('security', 1250, 100, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'בידוק ביטחוני · שערים 1–8', 'SECURITY CHECK · GATES 1–8', '↓'));
  add('dutyfree-in', 1250, 100, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'שערים 1–8 · דיוטי פרי · מזנונים', 'GATES · DUTY FREE · FOOD', '↓'));
  add('to-west', 770, 100, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'שערים 1–4 · חדר תפילה · שירותים', 'GATES 1–4', '←', 'left'));
  add('to-east', 770, 100, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'שערים 5–8 · מתחם המזון · טרקלין', 'GATES 5–8', '→'));
  add('foodcourt', 1000, 100, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'מתחם המזון', 'FOOD COURT', '🍴'));
  add('kids', 600, 100, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'פינת ילדים', 'KIDS CORNER', '☺', 'right', '#7d3c98'));
  add('wc', 380, 100, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'שירותים', 'TOILETS', 'WC'));
  add('prayer', 380, 100, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'חדר תפילה', 'PRAYER ROOM', '✡', 'right', '#1d2f5e'));
  add('lounge', 380, 100, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'טרקלין עסקים', 'BUSINESS LOUNGE', '★', 'right', '#3b2a1a'));
  add('rental', 670, 100, (g, x, y, w, h) => {
    wayfind(g, x + w * 0.28, y, w * 0.72, h, 'השכרת רכב · מוניות', 'CAR RENTAL · TAXI', '🚕', 'right', '#a0522d');
    if (!artBox(g, 'rental', x + 23, y + 3)) logoBox(g, 'airport-taxi', x + 4, y + 4, w * 0.28 - 8, h - 8, 4);
  });
  add('atm', 380, 80, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'כספומט', null, '₪', 'right', '#2e5c8a'));
  add('lost', 520, 100, (g, x, y, w, h) => wayfind(g, x, y, w, h, 'אבידות ומציאות', 'LOST & FOUND', '?', 'right', '#55606b'));
  add('cafe', 740, 100, (g, x, y, w, h) => { g.fillStyle = CAFE.color; g.fillRect(x, y, w, h); g.fillStyle = '#f5e6c8'; g.fillRect(x + 8, y + h - 14, w - 16, 5); const a = artBox(g, CAFE.id, x + w - ART_W - 5, y + 3) ? ART_W : 0; text(g, a ? CAFE.name : CAFE.name + ' ☕', x + (w - a) / 2, y + h / 2, w - a - 30, 62, '#fff7ea', 'center', 800); });
  add('hotel', 460, 160, (g, x, y, w, h) => {
    const c = bcol(HOTEL.id); g.fillStyle = c.deep || '#2b2440'; g.fillRect(x, y, w, h);
    logoBox(g, HOTEL.id, x + w - 12 - 150, y + 12, 150, h - 24, 6);
    text(g, bname(HOTEL.id), x + w - 180, y + h * 0.38, w - 200, 52, '#ffffff');
    text(g, `חדר ללילה · ₪${HOTEL.night}`, x + w - 180, y + h * 0.72, w - 200, 30, c.accent || '#e2c27a', 'right', 600);
  });
  add('ad-w', 690, 256, (g, x, y, w, h) => adPanel(g, x, y, w, h, 'aurelia', 'טסים רחוק — מרגישים בבית'));
  add('ad-e', 690, 256, (g, x, y, w, h) => adPanel(g, x, y, w, h, 'apt-dutyfree', 'הקניות הכי טובות מחכות אחרי הבידוק'));
  for (const id of Object.keys(AIRLINES)) add('ck-' + id, 820, 130, (g, x, y, w, h) => {
    const ours = isOurs(id), a = ours ? { name: AIR_NAME, code: AIRCO.code, color: AIR.dark } : AIRLINES[id], c = ours ? { deep: AIR.dark, accent: AIR.body } : bcol(id);
    g.fillStyle = c.deep || a.color; g.fillRect(x, y, w, h);
    g.fillStyle = c.accent || '#ffffff'; g.fillRect(x, y + h - 10, w, 6);
    logoBox(g, id, x + w - 14 - 250, y + 12, 250, h - 30, 6);
    text(g, a.name, x + w - 290, y + h * 0.36, w - 420, 50, '#ffffff');
    text(g, "צ'ק-אין · CHECK-IN", x + w - 290, y + h * 0.72, w - 420, 26, '#e8eef4', 'right', 600);
    rr(g, x + 14, y + 22, 110, h - 50, 10); g.fillStyle = 'rgba(255,255,255,0.92)'; g.fill();
    text(g, a.code, x + 69, y + h / 2 - 3, 96, 48, c.deep || a.color, 'center', 800);
  });
  for (const s of SHOPS) add('shop-' + s.id, 900, 100, (g, x, y, w, h) => {
    const c = bcol(s.id), deep = c.deep || '#1f3b4d';
    g.fillStyle = deep; g.fillRect(x, y, w, h);
    g.fillStyle = c.accent || '#FFE08A'; g.fillRect(x, y + h - 9, w, 5);
    logoBox(g, s.id, x + w - 10 - 200, y + 8, 200, h - 22, 5);
    text(g, s.name, x + w - 230, y + h / 2 - 3, w - 250, 56, '#ffffff');
  });
  for (const f of FOOD) {
    add('food-' + f.id, 1000, 100, (g, x, y, w, h) => { g.fillStyle = f.color; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(x + 10, y + h - 12, w - 20, 4); const a = artBox(g, f.id, x + w - ART_W - 5, y + 3) ? ART_W : 0; text(g, f.name, x + (w - a) / 2, y + h / 2 - 2, w - a - 40, 64, '#ffffff', 'center', 800); });
    add('menu-' + f.id, 1000, 172, (g, x, y, w, h) => { // שלוש מנות: תמונה, שם ומחיר
      g.fillStyle = '#17130f'; g.fillRect(x, y, w, h);
      f.items.forEach((it, i) => {
        const cw = w / 3, X = x + w - (i + 1) * cw; rr(g, X + 6, y + 6, cw - 12, h - 12, 12); const q = g.createLinearGradient(X, y, X, y + h); q.addColorStop(0, '#4a3524'); q.addColorStop(1, '#241a12'); g.fillStyle = q; g.fill();
        dish(g, it[0], X + cw - 86, y + h / 2, 66); text(g, it[0], X + cw - 164, y + 58, cw - 180, 32, '#fff4e0', 'right', 700); text(g, '₪' + it[1], X + cw - 164, y + 118, 130, 46, '#ffc94a', 'right', 800);
      });
    });
  }
  for (let n = 1; n <= 8; n++) add('gate-' + n, 512, 192, (g, x, y, w, h) => {
    g.fillStyle = '#0f2233'; g.fillRect(x, y, w, h);
    rr(g, x + w - 4 - 168, y + 4, 168, h - 8, 10); g.fillStyle = '#F2C230'; g.fill();
    text(g, 'שער', x + w - 88, y + 42, 150, 34, '#111', 'center');
    text(g, String(n), x + w - 88, y + 118, 150, 110, '#111', 'center', 800);
    // הטיסה של המטוס שבעמדה, או הנחיתה הבאה (gt.now — 'airport:gate'), כמו השלט שבחוץ (signs.js)
    const gt = gates.find((q) => q.gate === n), q = (gt && gt.now) || {}, lw = w - 196;
    if (!q.airline) { text(g, 'אין טיסה כרגע', x + 14 + lw / 2, y + h / 2, lw - 20, 40, '#9fb7cc', 'center', 600); return; }
    logoBox(g, q.airline, x + 14, y + 12, lw, 116, 8);
    text(g, (q.kind === 'arr' ? 'מ' : 'ל') + q.city, x + 14 + lw - 4, y + 157, 168, 42, '#ffffff', 'right', 700);
    text(g, q.flight, x + 18, y + 157, 132, 38, '#ffc34d', 'left', 700);
  });
  return L;
}
function adPanel(g, x, y, w, h, id, line) {
  const c = bcol(id);
  const grd = g.createLinearGradient(x, y, x + w, y + h); grd.addColorStop(0, c.deep || '#13294b'); grd.addColorStop(1, '#0b1520');
  g.fillStyle = grd; g.fillRect(x, y, w, h);
  logoBox(g, id, x + w * 0.5 - 150, y + 24, 300, h * 0.5, 10);
  text(g, line, x + w / 2, y + h * 0.8, w - 40, 36, '#ffffff', 'center', 700);
}

const HAS_LOGO = /^(welcome|rental|hotel|ad-|ck-|shop-|gate-|food-|cafe$)/; // התאים שמשתנים כשלוגו נטען
/** labelSteps(P) → { tex, uvOf(name), refreshSteps(renderer), gateSteps(getRenderer), logos() } — אטלס ברוחב 2048 עם אריזה במדפים. בצעדים: כל שלט — צעד (core/interior_loader.js) */
export function* labelSteps(P) {
  askArt();
  const W = 2048;
  const cells = cellList(P.gates);
  const rect = new Map();
  let x = 0, y = 0, rowH = 0;
  for (const c of cells.slice().sort((a, b) => b.h - a.h)) {
    if (x + c.w > W) { x = 0; y += rowH + 4; rowH = 0; }
    rect.set(c.name, [x, y, c.w, c.h]); c.rect = rect.get(c.name);
    x += c.w + 4; rowH = Math.max(rowH, c.h);
  }
  const H = Math.min(4096, Math.ceil((y + rowH + 4) / 256) * 256); // הגובה — לפי מה שבשימוש
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true }); // בזיכרון הרגיל: ההעלאה ברצועות לא מחכה לכרטיס
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  function countLogos() { let n = 0; for (const id of Object.keys(AIRLINES).concat(SHOPS.map((s) => s.id), [HOTEL.id, 'airport-taxi'])) if (logoOf(id)) n++; return n + artOk.size + (AIRCO.own ? 1000 : 0); }
  const drawOne = (c) => { g.save(); g.beginPath(); g.rect(...c.rect); g.clip(); c.draw(g, ...c.rect); g.restore(); };
  const gateKey = (gt) => { const q = gt.now; return q ? `${q.airline}|${q.flight}|${q.city}|${q.kind}` : ''; }, gateSeen = new Map();
  for (const gt of P.gates) gateSeen.set(gt.gate, gateKey(gt));
  let patcher = null, rend = null;
  let seen = countLogos(); // לפני הציור: לוגו שנטען באמצע — ייצבע ב-refreshSteps
  g.fillStyle = '#1b1e21'; g.fillRect(0, 0, W, H);
  yield;
  for (const c of cells) { drawOne(c); yield; }
  return {
    tex,
    uvOf(name) { const r = rect.get(name); if (!r) return null; return [r[0] / W, 1 - (r[1] + r[3]) / H, (r[0] + r[2]) / W, 1 - r[1] / H]; },
    // לוגואים שנטענו בינתיים — התאים שלהם מצוירים מחדש ועולים לכרטיס, בצעדים (null — אין מה)
    refreshSteps(renderer) {
      const n = countLogos();
      if (n === seen) return null;
      seen = n;
      return (function* () { for (const c of cells) if (HAS_LOGO.test(c.name)) { drawOne(c); yield; } yield* textureSteps(renderer, tex); })();
    },
    // שלט של שער שהטיסה שלו התחלפה: מצוירים ועולים לכרטיס רק התאים האלה (tex_patch.js), ברצועות. null — אין מה
    gateSteps(getRenderer) {
      const ch = P.gates.filter((gt) => gateSeen.get(gt.gate) !== gateKey(gt));
      if (!ch.length) return null;
      rend = getRenderer; patcher ||= createPatcher(tex, () => rend());
      return (function* () {
        for (const gt of ch) {
          const c = cells.find((q) => q.name === 'gate-' + gt.gate); if (!c) continue;
          gateSeen.set(gt.gate, gateKey(gt)); drawOne(c);
          if (patcher.queue(...c.rect)) { yield; while (patcher.pump()) yield; } else tex.needsUpdate = true;   // עוד לא בכרטיס — יעלה עם כל האטלס
          yield;
        }
        patcher.mips();
      })();
    },
    logos: () => countLogos(),
    dispose() { if (patcher) patcher.dispose(); tex.dispose(); },
  };
}

// ---------- הלוח החי ----------
// board: 1024×512 (המראות מימין, נחיתות משמאל; 5 עמודות מימין לשמאל: שעה, טיסה, יעד, שער, מצב — כמו הלוח הישן)
// gscreen-N: 8 מסכים של 256×128 (הטיסה של המטוס שבעמדה, או המטוס הבא)
// r4-stall-drive: הלוח צויר כולו ועלה כולו לכרטיס (1024×1024) בכל דקת משחק — פעם בשנייה כל עוד קרובים לשדה, 10 מ"ש ויותר
// בכל פעם. עכשיו כל תא (המראות, נחיתות, השעון, מסך של שער) מצויר רק כשהתוכן שלו השתנה, תא אחד לפריים (בלוח — כל שורה תא), ועולה לבד
// ברצועות (tex_patch.js). getRenderer — בלעדיו העלאה מלאה כמו קודם · screens: false — בלי מסכי השערים (הלוח שבחוץ) ·
// sync — הכול באותה קריאה (בדיקות). update נקרא בכל פריים.
export function createBoard(P, flights, { getRenderer = null, screens = true, sync = false } = {}) {
  const W = 1024, H = 800;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.anisotropy = 4;
  const RECT = { board: [0, 0, 1024, 512] };
  P.gates.forEach((gt, i) => { RECT['gscreen-' + gt.gate] = [(i % 4) * 256, 528 + Math.floor(i / 4) * 136, 256, 128]; });
  let lastMin = -1;
  // עמודות (מימין לשמאל): שעה, טיסה, יעד, שער, מצב
  const colsOf = (x0, w) => ({ time: x0 + w - 14, flight: x0 + w - 104, city: x0 + w - 214, gate: x0 + 128, st: x0 + 12 });
  function head(x0, w, title, en) {
    g.fillStyle = '#1c2a3a'; g.fillRect(x0, 0, w, 64);
    text(g, title, x0 + w - 18, 33, 220, 40, '#ffffff');
    text(g, en, x0 + 18, 33, 200, 24, '#9fb7cc', 'left', 600);
    const cols = colsOf(x0, w);
    for (const [s, cx, al] of [['שעה', cols.time, 'right'], ['טיסה', cols.flight, 'right'], [title === 'המראות' ? 'יעד' : 'מוצא', cols.city, 'right'], ['שער', cols.gate, 'center'], ['מצב', cols.st, 'left']]) text(g, s, cx, 84, 100, 18, '#7d8a96', al, 600);
  }
  const RH = 50, ROWS = 8, rowY = (k) => 100 + k * RH;
  function row(r, k, x0, w) {
    const cols = colsOf(x0, w), ry = rowY(k);
    if (k % 2) { g.fillStyle = '#12161b'; g.fillRect(x0, ry, w, RH); }
    const f = r.f, st = STATUS[r.st];
    const amber = '#ffc34d';
    text(g, hhmm(f.t), cols.time, ry + RH / 2, 80, 26, f.late ? '#8a96a3' : amber, 'right', 700);
    if (f.late) text(g, hhmm(f.t + f.late), cols.time - 2, ry + RH - 8, 80, 14, '#ff7a5c', 'right', 700);
    text(g, `${f.code} ${f.num}`, cols.flight, ry + RH / 2, 100, 24, amber, 'right', 600);
    text(g, f.city, cols.city, ry + RH / 2, cols.city - cols.gate - 40, 26, '#f3f7fa', 'right', 600);
    text(g, String(f.gate), cols.gate, ry + RH / 2, 40, 28, '#F2C230', 'center', 800);
    text(g, st.he, cols.st, ry + RH / 2, 94, 20, st.c, 'left', 700);
  }
  const patcher = getRenderer ? createPatcher(tex, getRenderer) : null;
  const rowsKey = (L) => L.map((r) => `${r.f.code}${r.f.num},${r.f.t},${r.f.late},${r.f.gate},${r.st}`).join('|');
  // השעון באמצע למטה — מעל שני הצדדים
  function paintClock(now) {
    g.fillStyle = '#0f151c'; g.fillRect(412, 486, 200, 26);
    text(g, hhmm(now), 512, 499, 180, 22, '#ffffff', 'center', 700);
  }
  const divider = () => { g.fillStyle = '#2a3440'; g.fillRect(508, 0, 4, 512); };
  // שורה אחת של צד (שורה ריקה — רק רקע); השעון יושב על השורה האחרונה ומצויר שוב מעליה
  function paintRow(r, k, x0, w, now) {
    g.fillStyle = '#0b0d10'; g.fillRect(x0, rowY(k), w, RH);
    if (r) row(r, k, x0, w);
    if (k === ROWS - 1) { divider(); paintClock(now); }
  }
  function paintScreen(gt, r) {
      const [x, y, w, h] = RECT['gscreen-' + gt.gate];
      g.fillStyle = '#0d1823'; g.fillRect(x, y, w, h);
      g.fillStyle = '#F2C230'; g.fillRect(x + w - 50, y, 50, h);
      text(g, String(gt.gate), x + w - 25, y + h / 2, 44, 44, '#111', 'center', 800);
      if (r) {
        const st = STATUS[r.st];
        text(g, (r.f.kind !== 'arr' ? 'ל' : r.st === 'atgate' ? 'הגיע מ' : 'הבא: מ') + r.f.city, x + w - 60, y + 30, w - 70, 30, '#ffffff');
        text(g, `${r.f.code} ${r.f.num}${r.f.t == null ? '' : ' · ' + hhmm(r.f.t + r.f.late)}`, x + w - 60, y + 68, w - 70, 22, '#ffc34d', 'right', 600);
        text(g, st.he, x + w - 60, y + 102, w - 70, 22, st.c, 'right', 700);
      } else text(g, 'אין טיסה כרגע', x + w - 60, y + h / 2, w - 70, 22, '#9aa3ad');
  }
  // התאים: key(now) — מה שמוצג; משתנה → paint(now) והעלאה של rect. כל שורה בלוח — תא לעצמה (צד שלם עלה 35 מ"ש בפריים)
  let memoMin = -1; const memo = {};
  const list = (now, kind) => { if (memoMin !== now) { memoMin = now; memo.dep = memo.arr = null; } return memo[kind] || (memo[kind] = boardRows(flights, now, kind, ROWS)); };
  const nextAt = (gt, now) => { const f = gateFlight(flights, gt); return f ? { f, st: statusOf(f, now) } : null; };
  const cells = [];
  const SIDES = [['dep', 512, 512, 'המראות', 'DEPARTURES'], ['arr', 0, 508, 'נחיתות', 'ARRIVALS']]; // הצד השמאלי צר ב-4 (הקו המפריד)
  for (const [, x0, w, title, en] of SIDES) cells.push({ rect: [x0, 0, 512, 512], key: () => 'h', paint: (now) => { g.fillStyle = '#0b0d10'; g.fillRect(x0, 0, w, 512); head(x0, w, title, en); divider(); paintClock(now); } });
  for (const [kind, x0, w] of SIDES) for (let k = 0; k < ROWS; k++) cells.push({ rect: [x0, rowY(k), 512, RH], key: (now) => { const r = list(now, kind)[k]; return r ? rowsKey([r]) : ''; }, paint: (now) => paintRow(list(now, kind)[k], k, x0, w, now) });
  cells.push({ rect: [412, 486, 200, 26], key: (now) => hhmm(now), paint: paintClock });
  if (screens) for (const gt of P.gates) cells.push({ rect: RECT['gscreen-' + gt.gate], key: (now) => { const r = nextAt(gt, now); return r ? r.f.kind + rowsKey([r]) : ''; }, paint: (now) => paintScreen(gt, nextAt(gt, now)) });
  g.fillStyle = '#0b0d10'; g.fillRect(0, 0, W, H);
  // בצעדים: כל yield — תא שצויר או רצועה שעלתה. אם הטקסטורה עוד לא בכרטיס — העלאה מלאה (הראשונה)
  function* paint(now) {
    for (const c of cells) {
      const k = c.key(now);
      if (k === c.last) continue;
      c.last = k; c.paint(now);
      if (patcher && patcher.queue(...c.rect)) { yield; while (patcher.pump()) yield; } else tex.needsUpdate = true;
      yield;
    }
  }
  let run = null; // העדכון שבאמצע (update)
  return {
    tex,
    uvOf(name) { const r = RECT[name]; if (!r) return null; return [r[0] / W, 1 - (r[1] + r[3]) / H, (r[0] + r[2]) / W, 1 - r[1] / H]; },
    // now — דקות מחצות. נקרא בכל פריים: צעד אחד בכל קריאה; הפעם הראשונה, בלי כרטיס ובבדיקות — הכול מיד
    update(now) {
      if (run) { if (run.next().done) run = null; return false; }
      const first = lastMin < 0, it = this.updateSteps(now);
      if (!it) return false;
      if (first || sync || !patcher) while (!it.next().done); else { run = it; if (run.next().done) run = null; }
      return true;
    },
    // אותו דבר בצעדים, למי שמריץ אותם בתקציב שלו (null — אותה דקה, אין מה לצייר)
    updateSteps(now) { const m = Math.floor(now); if (m === lastMin) return null; lastMin = m; return paint(m); },
    nextFor(gate, now) { return nextAt(P.gates.find((q) => q.gate === gate), now); },
    rows: (now, kind = 'dep', n = 8) => boardRows(flights, now, kind, n).map((r) => ({ code: r.f.code, num: r.f.num, city: r.f.city, gate: r.f.gate, time: hhmm(r.f.t + r.f.late), status: STATUS[r.st].he, st: r.st })),
    statusOf,
    dispose() { tex.dispose(); },
  };
}

/** geometry of sign quads: signs [{cell,x,y,z,w,h,face}] → BufferGeometry עם UV מהאטלס (uvOf) */
export function signGeometry(list, uvOf) {
  const P = [], N = [], UV = [];
  const D = { n: [0, 0, -1], s: [0, 0, 1], e: [1, 0, 0], w: [-1, 0, 0] };
  for (const s of list) {
    const uv = uvOf(s.cell); if (!uv) continue;
    const n = D[s.face] || D.s;
    // ימין של השלט כשמביטים בו (מול הנורמל): n=(0,0,1) → ימין = ‎+x
    const rx = n[2], rz = -n[0];
    const hw = s.w / 2, hh = s.h / 2;
    const a = [s.x - rx * hw, s.y - hh, s.z - rz * hw], b = [s.x + rx * hw, s.y - hh, s.z + rz * hw];
    const c = [b[0], s.y + hh, b[2]], d = [a[0], s.y + hh, a[2]];
    const t = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
    for (const [p, q] of [[a, t[0]], [b, t[1]], [c, t[2]], [a, t[0]], [c, t[2]], [d, t[3]]]) { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); UV.push(q[0], q[1]); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  geo.computeBoundingSphere();
  return geo;
}
