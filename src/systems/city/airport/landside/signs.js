// הצד של העיר — כל השלטים באטלס קנבס אחד (2048×1536) ורשת אחת (קריאת ציור אחת; זוהר בלילה דרך emissiveMap):
// שלטי כיוון (יציאות, נחיתות, חניון, מוניות, רכבת, השכרת רכב, אוטובוסים, מלון), שער החניון + לוח "פנוי/מלא" חי + תעריפים,
// לוח קווים לתחנות האוטובוס, שלט המוניות, שלטי ההשכרה (המותג המקורי rental + שתי חברות מצוירות בקוד), שלט המלון, ברוכים הבאים.
// הלוגואים: logoOf של airport/signs.js (מפוענחים שם), ו-drawBrand של city/brands.js (airport, rental). עד הטעינה — שם בטקסט; אחר כך ציור מחדש.
// בלי נשים ובנות מעל גיל 6 בשלטי פרסומת: הפרסומות הן לוגואים ומסרים בלבד.
import * as THREE from 'three';
import { BRANDS } from '../../../../../quarry/brands/meta.js';
import { FONT, drawBrand, hasPart, brandBitmap, drawBrandBitmap } from '../../brands.js';
import { logoOf } from '../signs.js';
import { createPatcher } from '../tex_patch.js';

const W = 2048, H = 2048;
// שלטי כיוון: [שם, עברית, אנגלית, סמל, חץ בשלט הפונה צפונה (למי שמגיע מהכביש — "ימינה" = מערב), חץ בשלט הפונה דרומה (ליוצאים מהטרמינל — "ימינה" = מזרח), רקע]
export const WAYS = [
  ['dep', 'יציאות · הצ׳ק־אין', 'DEPARTURES · CHECK-IN', '✈', '↑', null, '#14324a'],
  ['arr', 'נחיתות · איסוף', 'ARRIVALS · MEET & GREET', '⬇', '↑', null, '#1d4a3a'],
  ['hotel', 'מלון השדה', 'AIRPORT HOTEL', '🛏', '→', '←', '#2b2440'],
  ['rent', 'השכרת רכב', 'CAR RENTAL', '🔑', '→', '←', '#7a3b24'],
  ['taxi', 'מוניות', 'TAXI', '🚕', '←', '→', '#a0722a'],
  ['park', 'חניון', 'PARKING · P1', 'P', '←', '→', '#14324a'],
  ['bus', 'אוטובוסים', 'BUS STOPS · קו 2', '🚌', null, '↑', '#0d5f6b'],
  ['rail', 'תחנת הרכבת · מעבר מקורה', 'TRAIN STATION · COVERED BRIDGE', '🚆', null, '←', '#2f4560'],
  ['ped', 'גשר הולכי רגל · AIR-1', 'PEDESTRIAN BRIDGE · AIR-1', '🚶', '↑', null, '#34506e'],
];
const CELLS = {};
{
  let i = 0;
  const put = (name) => { CELLS[name] = [(i % 3) * 640, Math.floor(i / 3) * 160, 640, 160]; i++; };
  for (const w of WAYS) { if (w[4]) put('way-' + w[0]); }
  for (const w of WAYS) { if (w[5]) put('way-' + w[0] + '-b'); }
}
Object.assign(CELLS, {
  'lot-gate': [0, 800, 768, 256], 'lot-led': [768, 800, 512, 192], 'lot-rates': [1280, 800, 512, 256],
  'bus-line': [0, 1056, 512, 384], 'bus-pole': [512, 1056, 256, 192], 'bus-ad1': [768, 1056, 384, 384], 'bus-ad2': [1152, 1056, 384, 384],
  'taxi-big': [1536, 1056, 512, 192], 'taxi-pole': [1536, 1248, 512, 192],
  'rent-main': [0, 1440, 768, 224], 'rent-a': [768, 1440, 640, 160], 'rent-b': [768, 1600, 640, 160],
  'hotel-name': [1408, 1440, 640, 160], 'hotel-pylon': [1408, 1600, 320, 256],
  'welcome': [0, 1664, 768, 192], 'bay-drop': [1728, 1600, 320, 128], 'bay-pick': [1728, 1728, 320, 128],
  'park-short': [768, 1760, 640, 96],
  'led-P2': [0, 1862, 320, 128], 'led-P3': [320, 1862, 320, 128], 'led-P4': [640, 1862, 320, 128], 'led-P5': [960, 1862, 320, 128], 'led-E1': [1280, 1862, 320, 128], 'led-P1': [1600, 1862, 320, 128], // פנוי / מלא לכל חניון (r10-landside)
  dark: [2032, 2032, 16, 16], metal: [2008, 2032, 16, 16], white: [1984, 2032, 16, 16],
});

const bname = (id) => (BRANDS[id] && BRANDS[id].name) || id;
const bcol = (id) => (BRANDS[id] && BRANDS[id].colors) || {};
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// הגודל הגדול ביותר בסדרה size, size-2, … שבו הטקסט נכנס ל-maxW (או תחתית הסדרה). (r4-load) רוחב טקסט כמעט ליניארי בגודל:
// מדידה אחת נותנת ניחוש, ומשם בודקים כלפי מעלה/מטה — אותה תוצאה כמו לרדת צעד־צעד מ-size, ב-2–3 מדידות במקום עד 30
function fit(g, str, maxW, size, weight = 700) {
  const ok = (s) => { g.font = `${weight} ${s}px ${FONT}`; return g.measureText(str).width; };
  const w0 = ok(size);
  const n = Math.ceil((size - 8) / 2) - 1; // הצעד האחרון בסדרה (מעל 8) — נשאר גם אם הטקסט לא נכנס
  if (w0 <= maxW || n < 1) return size;
  let k = Math.max(1, Math.min(n, Math.ceil((size - (size * maxW) / w0) / 2))), good = k === n || ok(size - 2 * k) <= maxW;
  if (good) while (k > 1 && ok(size - 2 * (k - 1)) <= maxW) k--;
  else do { k++; } while (k < n && ok(size - 2 * k) > maxW);
  const s = size - 2 * k;
  g.font = `${weight} ${s}px ${FONT}`;
  return s;
}
function text(g, str, x, y, maxW, size, color, align = 'right', weight = 700) {
  g.save(); g.direction = 'rtl'; g.textAlign = align; g.textBaseline = 'middle'; fit(g, str, maxW, size, weight); g.fillStyle = color; g.fillText(str, x, y); g.restore();
}
function logoBox(g, id, x, y, w, h, pad = 6, bg = '#ffffff') {
  g.save(); rr(g, x, y, w, h, Math.min(12, h * 0.12)); g.fillStyle = bg; g.fill(); g.clip();
  const c = logoOf(id);
  if (c) {
    const s = Math.min((w - 2 * pad) / c.width, (h - 2 * pad) / c.height), dw = c.width * s, dh = c.height * s;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(c, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  } else text(g, bname(id), x + w / 2, y + h / 2, w - 2 * pad, h * 0.4, bcol(id).deep || '#1f3b4d', 'center');
  g.restore();
}
// שלט כיוון בסגנון נמל תעופה: רקע כחול, טקסט לבן, אייקון צהוב (בצד ימין), חץ בצד שמאל
function wayfind(g, rect, main, sub, icon, arrow = '↑', bg = '#14324a') {
  const [x, y, w, h] = rect;
  g.fillStyle = '#0b0d10'; g.fillRect(x, y, w, h);
  rr(g, x + 4, y + 4, w - 8, h - 8, 12); g.fillStyle = bg; g.fill();
  const iw = h * 0.74;
  rr(g, x + w - iw - h * 0.12, y + h * 0.13, iw, h * 0.74, 10); g.fillStyle = '#f2c230'; g.fill();
  text(g, icon, x + w - iw / 2 - h * 0.12, y + h / 2 + 3, iw * 0.9, h * 0.56, '#111', 'center', 800);
  const tx = x + w - iw - h * 0.32, avail = w - iw - h * 1.1;
  text(g, main, tx, y + h * 0.4, avail, h * 0.44, '#ffffff');
  text(g, sub, tx, y + h * 0.77, avail, h * 0.2, '#9fc3dd', 'right', 600);
  text(g, arrow, x + h * 0.5, y + h / 2 + 3, h * 0.8, h * 0.74, '#f2c230', 'center', 800);
}

/** createLandsideSigns(ctx) → { tex, uvOf(name), cellRect(name), paint(name, tod, extra), refresh(tod, extra), patcher } */
export function* createLandsideSignsSteps(ctx, S, primes = null) { // מחולל: yield אחרי כל תא (shared/slice.js)
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true }); // r4-stall-drive: ראו ../signs.js
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const patcher = createPatcher(tex, () => { const R = ctx && ctx.api && ctx.api('render'); return R && R.renderer ? R.renderer() : null; });
  let state = { tod: 12, free: 0, total: 0 };
  // r4-stall-drive: במשחק הלוגו הווקטורי מצויר ב-Worker, והתא נצבע מחדש כשהוא מוכן; בבדיקה — מיד
  const late = !!ctx && !(ctx.sync ?? ctx.test);
  const want = {};   // id → [רוחב, גובה] של הלוגו בתא שלו
  const brand = (id, x, y, w, h) => { want[id] = [w, h]; return drawBrandBitmap(g, id, 'logo', x, y, w, h) || (!late && drawBrand(g, id, 'logo', x, y, w, h, 'contain')); };
  const P = {
    'lot-gate': (r) => {
      const [x, y, w, h] = r;
      g.fillStyle = '#0b0d10'; g.fillRect(x, y, w, h);
      rr(g, x + 6, y + 6, w - 12, h - 12, 18); g.fillStyle = '#0d2f37'; g.fill();
      rr(g, x + w - 12 - 190, y + 18, 190, h - 36, 14); g.fillStyle = '#2f6df0'; g.fill();
      text(g, 'P', x + w - 12 - 95, y + h / 2 + 4, 170, 168, '#ffffff', 'center', 800);
      text(g, 'חניון הטרמינל', x + w - 230, y + h * 0.36, w - 270, 78, '#f3f7fa');
      text(g, 'TERMINAL PARKING · קחו כרטיס', x + w - 230, y + h * 0.7, w - 270, 34, '#d4b376', 'right', 600);
      text(g, 'פתוח 24 שעות', x + w - 230, y + h * 0.88, w - 270, 28, '#9fc3dd', 'right', 600);
    },
    'lot-led': (r) => {
      const [x, y, w, h] = r, full = state.free <= 0;
      g.fillStyle = '#050607'; g.fillRect(x, y, w, h);
      rr(g, x + 6, y + 6, w - 12, h - 12, 14); g.fillStyle = '#0a0f12'; g.fill();
      const c = full ? '#ff3b30' : '#4cff7a';
      text(g, full ? 'מלא' : 'פנוי', x + w - 24, y + h * 0.34, w * 0.5, 92, c, 'right', 800);
      text(g, full ? 'FULL' : 'FREE', x + 24, y + h * 0.3, w * 0.4, 44, c, 'left', 700);
      text(g, full ? '0' : String(state.free), x + 24, y + h * 0.7, w * 0.8, 84, c, 'left', 800);
      text(g, `מתוך ${state.total}`, x + w - 24, y + h * 0.78, w * 0.5, 34, '#9fb7a8', 'right', 600);
    },
    ...Object.fromEntries(['P1', 'P2', 'P3', 'P4', 'P5', 'E1'].map((k) => ['led-' + k, (r) => {
      const [x, y, w, h] = r, n = state.lots && state.lots[k] != null ? state.lots[k] : 0, full = n <= 0, c = full ? '#ff4a3d' : '#58ff84';
      g.fillStyle = '#050607'; g.fillRect(x, y, w, h); rr(g, x + 4, y + 4, w - 8, h - 8, 10); g.fillStyle = '#0a0f12'; g.fill();
      if (full) text(g, 'מלא', x + w / 2, y + h / 2 + 4, w - 24, 92, c, 'center', 800);
      else { text(g, 'פנוי', x + w - 16, y + h / 2 + 4, w * 0.44, 58, c, 'right', 800); text(g, String(n), x + 16, y + h / 2 + 5, w * 0.5, 92, c, 'left', 800); }
    }])),
    'lot-rates': (r) => {
      const [x, y, w, h] = r;
      g.fillStyle = '#0b0d10'; g.fillRect(x, y, w, h);
      rr(g, x + 5, y + 5, w - 10, h - 10, 14); g.fillStyle = '#14324a'; g.fill();
      text(g, 'תעריפי חניה', x + w - 22, y + 38, w - 40, 40, '#f2c230');
      const rows = [['שעה ראשונה', '₪12'], ['כל שעה נוספת', '₪8'], ['יום שלם (עד 24 ש׳)', '₪70'], ['שבוע', '₪320']];
      rows.forEach((rw, i) => { text(g, rw[0], x + w - 22, y + 88 + i * 40, 300, 28, '#ffffff', 'right', 600); text(g, rw[1], x + 30, y + 88 + i * 40, 120, 30, '#4cff7a', 'left', 800); });
      text(g, 'תשלום ביציאה · מחסום אוטומטי', x + w / 2, y + h - 22, w - 30, 22, '#9fc3dd', 'center', 600);
    },
    'bus-line': (r) => {
      const [x, y, w, h] = r;
      g.fillStyle = '#0b0d10'; g.fillRect(x, y, w, h);
      rr(g, x + 5, y + 5, w - 10, h - 10, 14); g.fillStyle = '#f4f1ea'; g.fill();
      g.fillStyle = '#0d5f6b'; g.fillRect(x + 5, y + 5, w - 10, 78);
      rr(g, x + w - 100, y + 14, 80, 60, 10); g.fillStyle = '#ffffff'; g.fill();
      text(g, '2', x + w - 60, y + 46, 70, 52, '#0d5f6b', 'center', 800);
      text(g, 'קו 2', x + w - 112, y + 36, 200, 36, '#ffffff', 'right', 800);
      text(g, 'הגשר התלוי והטרמינל', x + w - 112, y + 66, w - 150, 24, '#cfe9ee', 'right', 600);
      const stops = ['הטרמינל ◄', 'כביש הטבעת', 'שדרות העצמאות', 'שדרות הנהר', 'כביש הטבעת (מערב)'];
      stops.forEach((s, i) => {
        const yy = y + 118 + i * 46;
        g.fillStyle = '#0d5f6b'; g.beginPath(); g.arc(x + w - 36, yy, 8, 0, 7); g.fill();
        if (i < stops.length - 1) { g.fillRect(x + w - 39, yy, 6, 46); }
        text(g, s, x + w - 62, yy, w - 120, 28, i === 0 ? '#0d5f6b' : '#2a3540', 'right', i === 0 ? 800 : 600);
        text(g, i === 0 ? 'עכשיו' : (i * 9) + ' דק׳', x + 18, yy, 100, 24, '#6b7681', 'left', 600);
      });
      text(g, 'כל ~9 דקות · עד חצות', x + w / 2, y + h - 28, w - 30, 22, '#4a5560', 'center', 600);
    },
    'bus-pole': (r) => {
      const [x, y, w, h] = r;
      g.fillStyle = '#0b0d10'; g.fillRect(x, y, w, h);
      rr(g, x + 4, y + 4, w - 8, h - 8, 12); g.fillStyle = '#0d5f6b'; g.fill();
      text(g, 'אוטובוס', x + w - 16, y + 56, w - 30, 56, '#ffffff', 'right', 800);
      text(g, 'BUS · קו 2', x + w - 16, y + 108, w - 30, 30, '#cfe9ee', 'right', 600);
      text(g, 'הטרמינל', x + w - 16, y + 152, w - 30, 30, '#ffd25a', 'right', 800);
    },
    'bus-ad1': (r) => { const [x, y, w, h] = r; ad(g, x, y, w, h, 'aurelia', 'טסים רחוק —', 'מרגישים בבית'); },
    'bus-ad2': (r) => { const [x, y, w, h] = r; ad(g, x, y, w, h, 'apt-dutyfree', 'קניות בנמל', 'בלי תור, בלי מס'); },
    'taxi-big': (r) => taxiSign(g, r),
    'taxi-pole': (r) => taxiSign(g, r, true),
    'rent-main': (r) => {
      const [x, y, w, h] = r;
      g.fillStyle = '#1b1e21'; g.fillRect(x, y, w, h);
      rr(g, x + 6, y + 6, w - 12, h - 12, 16); g.fillStyle = '#7a1f12'; g.fill();
      g.fillStyle = '#ffd25a'; g.fillRect(x + 22, y + h - 24, w - 44, 6);
      g.save(); rr(g, x + w - 22 - 250, y + 20, 250, h - 52, 12); g.fillStyle = '#f4efe6'; g.fill(); g.clip();
      const ok = brand('rental', x + w - 22 - 250 + 6, y + 26, 238, h - 64);
      if (!ok) text(g, 'RENT', x + w - 22 - 125, y + h / 2 - 6, 220, 70, '#7a1f12', 'center', 800);
      g.restore();
      text(g, 'השכרת רכב', x + w - 300, y + h * 0.38, w - 330, 92, '#ffffff');
      text(g, 'CAR RENTAL · מתחם ההשכרה של הטרמינל', x + w - 300, y + h * 0.74, w - 330, 28, '#ffd25a', 'right', 600);
    },
    'rent-a': (r) => rentBrand(g, r, 'טורבו רנט', 'TURBO RENT', '#c8312b', '#fff3df', 'T'),
    'rent-b': (r) => rentBrand(g, r, 'דרך חופשית', 'FREE ROAD', '#1f4f8a', '#e8f1ff', 'F'),
    'hotel-name': (r) => {
      const [x, y, w, h] = r, id = 'apt-hotel', c = bcol(id);
      g.fillStyle = '#16121f'; g.fillRect(x, y, w, h);
      rr(g, x + 5, y + 5, w - 10, h - 10, 14); g.fillStyle = c.deep || '#2b2440'; g.fill();
      logoBox(g, id, x + w - 14 - 150, y + 14, 150, h - 28, 6);
      text(g, bname(id), x + w - 190, y + h * 0.4, w - 220, 60, c.light || '#f4efe6');
      text(g, '★★★★ · קבלה 24 שעות', x + w - 190, y + h * 0.76, w - 220, 30, c.accent || '#e2c27a', 'right', 600);
    },
    'hotel-pylon': (r) => {
      const [x, y, w, h] = r, id = 'apt-hotel', c = bcol(id);
      g.fillStyle = '#16121f'; g.fillRect(x, y, w, h);
      rr(g, x + 5, y + 5, w - 10, h - 10, 14); g.fillStyle = c.deep || '#2b2440'; g.fill();
      logoBox(g, id, x + 20, y + 20, w - 40, h * 0.5, 10);
      text(g, bname(id), x + w / 2, y + h * 0.68, w - 30, 40, c.light || '#f4efe6', 'center');
      text(g, '★★★★', x + w / 2, y + h * 0.82, w - 30, 30, c.accent || '#e2c27a', 'center');
      text(g, 'חדר ללילה · ₪150', x + w / 2, y + h * 0.93, w - 30, 22, '#ffffff', 'center', 600);
    },
    welcome: (r) => {
      const [x, y, w, h] = r;
      g.fillStyle = '#0d2f37'; g.fillRect(x, y, w, h);
      g.fillStyle = '#d4b376'; g.fillRect(x + 20, y + h - 20, w - 40, 5);
      const ls = h - 44;
      g.save(); rr(g, x + w - 24 - ls * 1.3, y + 14, ls * 1.3, ls, 12); g.fillStyle = '#e9dab9'; g.fill(); g.clip();
      if (!brand('airport', x + w - 24 - ls * 1.3 + 4, y + 18, ls * 1.3 - 8, ls - 8)) text(g, '✈', x + w - 24 - ls * 0.65, y + 14 + ls / 2, ls, ls * 0.7, '#03262d', 'center');
      g.restore();
      text(g, 'ברוכים הבאים לטורבו סיטי', x + w - 50 - ls * 1.3, y + h * 0.42, w - 90 - ls * 1.3, 56, '#f3f7fa');
      text(g, 'WELCOME · TURBO CITY AIRPORT', x + w - 50 - ls * 1.3, y + h * 0.76, w - 90 - ls * 1.3, 26, '#d4b376', 'right', 600);
    },
    'bay-drop': (r) => bayBoard(g, r, 'הורדה', 'DROP-OFF', '#14324a', '#f2c230'),
    'bay-pick': (r) => bayBoard(g, r, 'איסוף', 'PICK-UP', '#1d4a3a', '#8fe0a8'),
    'park-short': (r) => {
      const [x, y, w, h] = r;
      g.fillStyle = '#0b0d10'; g.fillRect(x, y, w, h);
      rr(g, x + 4, y + 4, w - 8, h - 8, 10); g.fillStyle = '#2f6df0'; g.fill();
      text(g, 'חניה קצרה · עד 15 דק׳ · בלי תשלום', x + w - 18, y + h / 2 + 2, w - 40, 40, '#ffffff', 'right', 700);
    },
  };
  for (const w of WAYS) {
    if (w[4]) P['way-' + w[0]] = (r) => wayfind(g, r, w[1], w[2], w[3], w[4], w[6]);
    if (w[5]) P['way-' + w[0] + '-b'] = (r) => wayfind(g, r, w[1], w[2], w[3], w[5], w[6]);
  }
  function ad(g, x, y, w, h, id, l1, l2) {
    const c = bcol(id);
    const grd = g.createLinearGradient(x, y, x + w, y + h); grd.addColorStop(0, c.deep || '#13294b'); grd.addColorStop(1, '#0b1520');
    g.fillStyle = grd; g.fillRect(x, y, w, h);
    logoBox(g, id, x + w * 0.5 - 130, y + 30, 260, h * 0.4, 10);
    text(g, l1, x + w / 2, y + h * 0.66, w - 40, 44, '#ffffff', 'center', 700);
    text(g, l2, x + w / 2, y + h * 0.82, w - 40, 44, c.accent || '#ffd25a', 'center', 800);
  }
  function taxiSign(g, r, pole = false) {
    const [x, y, w, h] = r;
    g.fillStyle = '#1b1e21'; g.fillRect(x, y, w, h);
    rr(g, x + 5, y + 5, w - 10, h - 10, 14); g.fillStyle = '#F5B700'; g.fill();
    logoBox(g, 'airport-taxi', x + w - 18 - h * 0.9, y + 14, h * 0.9, h - 28, 6);
    text(g, 'מוניות', x + w - h * 0.9 - 36, y + h * (pole ? 0.5 : 0.42), w - h * 0.9 - 60, pole ? 66 : 74, '#151515');
    if (!pole) text(g, 'תחנת המוניות של הטרמינל · 24 שעות', x + w - h * 0.9 - 36, y + h * 0.8, w - h * 0.9 - 60, 24, '#151515', 'right', 600);
  }
  function rentBrand(g, r, name, en, bg, fg, letter) {
    const [x, y, w, h] = r;
    g.fillStyle = '#16181a'; g.fillRect(x, y, w, h);
    rr(g, x + 5, y + 5, w - 10, h - 10, 14); g.fillStyle = bg; g.fill();
    // סמל מצויר בקוד: עיגול עם אות וקו דרך
    const cx = x + w - 20 - (h - 28) / 2, cy = y + h / 2, rr0 = (h - 28) / 2;
    g.fillStyle = fg; g.beginPath(); g.arc(cx, cy, rr0, 0, 7); g.fill();
    g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, rr0 * 0.8, 0, 7); g.fill();
    g.fillStyle = fg; g.font = `800 ${rr0 * 1.2}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, cx, cy + 3);
    text(g, name, x + w - 50 - rr0 * 2, y + h * 0.4, w - rr0 * 2 - 90, 64, fg);
    text(g, en + ' · CAR RENTAL', x + w - 50 - rr0 * 2, y + h * 0.78, w - rr0 * 2 - 90, 26, fg, 'right', 600);
  }
  function bayBoard(g, r, he, en, bg, accent) {
    const [x, y, w, h] = r;
    g.fillStyle = '#0b0d10'; g.fillRect(x, y, w, h);
    rr(g, x + 4, y + 4, w - 8, h - 8, 10); g.fillStyle = bg; g.fill();
    text(g, he, x + w - 18, y + h * 0.42, w * 0.6, 62, '#ffffff', 'right', 800);
    text(g, en, x + w - 18, y + h * 0.8, w * 0.6, 26, accent, 'right', 700);
    text(g, '↓', x + 52, y + h / 2 + 2, 80, 76, accent, 'center', 800);
  }

  const WITH_LOGO = { 'taxi-big': ['airport-taxi'], 'taxi-pole': ['airport-taxi'], 'hotel-name': ['apt-hotel'], 'hotel-pylon': ['apt-hotel'], 'bus-ad1': ['aurelia'], 'bus-ad2': ['apt-dutyfree'] };
  const seen = {}; // כמה לוגואים היו בציור האחרון של התא
  function paint(name) {
    const r = CELLS[name], fn = P[name];
    if (!r || !fn) return;
    if (WITH_LOGO[name]) seen[name] = WITH_LOGO[name].filter((id) => logoOf(id)).length;
    g.save(); g.beginPath(); g.rect(...r); g.clip(); fn(r); g.restore();
  }
  function* paintAll() {
    g.fillStyle = '#26292c'; g.fillRect(0, 0, W, H);
    for (const k of Object.keys(P)) { paint(k); yield; }
    g.fillStyle = '#121416'; g.fillRect(...CELLS.dark);
    g.fillStyle = '#8c949b'; g.fillRect(...CELLS.metal);
    g.fillStyle = '#f2f2ee'; g.fillRect(...CELLS.white);
  }
  yield* paintAll();
  // (r4-load) primes — ההעלאה ברצועות, אחרי הבנייה (city/index.js); בלי הרשימה — עכשיו
  if (primes) primes.push(tex); else patcher.prime();
  // תאים שתלויים בלוגואים (נצבעים מחדש כשנטענו)
  const WITH_BRAND = { airport: 'welcome', rental: 'rent-main' };
  const brandSeen = new Set(); let fn = 0;
  const dirty = new Set();

  return {
    tex,
    uvOf(name) { const r = CELLS[name]; if (!r) return null; return [r[0] / W, 1 - (r[1] + r[3]) / H, (r[0] + r[2]) / W, 1 - r[1] / H]; },
    names: () => Object.keys(P),
    setLot(free, total) { if (free === state.free && total === state.total) return; state.free = free; state.total = total; dirty.add('lot-led'); },
    setLots(o) { const L = state.lots || (state.lots = {}); for (const k in o) if (L[k] !== o[k]) { L[k] = o[k]; dirty.add('led-' + k); } },
    // לוגואים שנטענו מאז הפעם הקודמת / לוח "פנוי" שהשתנה → ציור מחדש של התאים (העלאה חלקית)
    frame() {
      fn++;
      if (fn % 45 === 0) {
        for (const [cell, ids] of Object.entries(WITH_LOGO)) { const n = ids.filter((id) => logoOf(id)).length; if (n !== (seen[cell] || 0)) dirty.add(cell); }
        for (const id in WITH_BRAND) {
          if (brandSeen.has(id) || !hasPart(id, 'logo')) continue;
          brandSeen.add(id);
          if (late) brandBitmap(id, 'logo', ...want[id]).then(() => dirty.add(WITH_BRAND[id])); else dirty.add(WITH_BRAND[id]);
        }
      }
      // r3-perf3: תא אחר תא עד ~1.5 מ"ש לפריים (לפחות אחד); קודם — כל התאים בפריים אחד (עד ~40 מ"ש כשהלוגואים נטענו),
      // והמיפמפים — רק אחרי שכולם צוירו
      // r4-stall-drive: תא אחד בפריים, וההעלאה שלו ברצועות בפריימים הבאים
      if (patcher.pending()) patcher.pump();
      else if (dirty.size) {
        for (const k of dirty) { paint(k); dirty.delete(k); if (late) { patcher.queue(...CELLS[k]); break; } patcher.patch(...CELLS[k]); }
      }
      if (!dirty.size && !patcher.pending() && patcher.stale()) patcher.mips();
    },
    dispose() { patcher.dispose(); tex.dispose(); },
  };
}
