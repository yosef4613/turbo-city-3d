// שדה התעופה החי — השלטים והלוגואים (סבב 3, בקשת הבעלים): כל המותגים שעוצבו לשדה, באטלס קנבס אחד 2048×2048 ורשת אחת
// (קריאת ציור אחת; זוהר בלילה דרך emissiveMap).
//   · שם השדה והלוגו של טורבו סיטי — גדול: מתחת לגג בחזית הרחבה (דרום) ועל הגג בחזית הנוסעים (צפון)
//   · שלט לכל שער מעל הרוטונדה: מספר השער + הלוגו של חברת התעופה של השער (layout: stand.airline — אותה חברה כמו העטיפה)
//   · לוח היציאות בחזית הנוסעים: שעה, טיסה, יעד, חברה (לוגו), שער, סטטוס
//   · מסוף המטען (ההאנגר ליד חניות המטען): 4 חברות המטען · שלטי חנויות הטרמינל (7) · מלון השדה (עמוד) · תחנת המוניות (סככה)
// הלוגואים: מ-quarry/brands — המותגים המקוריים של המעצב (hq_*: אריחי מלבנים, מפוענחים ב-rects.js) נטענים בייבוא מפורש
// כשהמצלמה מתקרבת לשדה; הלוגו של השדה (tcb, ‏city_1) — דרך brands.js של city. עד הטעינה — שם החברה בטקסט; אחר כך — ציור מחדש.
import * as THREE from 'three';
import { BRANDS } from '../../../../quarry/brands/meta.js';
import { decodeLogo, queue } from './logo_decode.js';
import { drawBrand, hasPart, brandBitmap, drawBrandBitmap, FONT } from '../brands.js';
import { CARGO_AIRLINES } from './layout.js';
import { isOurs, airLogoBox } from '../../../shared/turbo_air.js';
import { createPatcher } from './tex_patch.js';
import { setFast, setBusy, drivingFast } from './logo_decode.js';

const HQ = {
  aurelia: () => import('../../../../quarry/brands/data/hq_aurelia.js'),
  sunbeak: () => import('../../../../quarry/brands/data/hq_sunbeak.js'),
  zebrano: () => import('../../../../quarry/brands/data/hq_zebrano.js'),
  coral: () => import('../../../../quarry/brands/data/hq_coral.js'),
  tidewind: () => import('../../../../quarry/brands/data/hq_tidewind.js'),
  mirage: () => import('../../../../quarry/brands/data/hq_mirage.js'),
  confetti: () => import('../../../../quarry/brands/data/hq_confetti.js'),
  skyline: () => import('../../../../quarry/brands/data/hq_skyline.js'),
  crateway: () => import('../../../../quarry/brands/data/hq_crateway.js'),
  boxline: () => import('../../../../quarry/brands/data/hq_boxline.js'),
  swiftpak: () => import('../../../../quarry/brands/data/hq_swiftpak.js'),
  pelicarga: () => import('../../../../quarry/brands/data/hq_pelicarga.js'),
  'apt-bakery': () => import('../../../../quarry/brands/data/hq_apt-bakery.js?logo'),
  'apt-books': () => import('../../../../quarry/brands/data/hq_apt-books.js?logo'),
  'apt-dutyfree': () => import('../../../../quarry/brands/data/hq_apt-dutyfree.js?logo'),
  'apt-electronics': () => import('../../../../quarry/brands/data/hq_apt-electronics.js?logo'),
  'apt-gifts': () => import('../../../../quarry/brands/data/hq_apt-gifts_logo.js?logo'),
  'apt-pharmacy': () => import('../../../../quarry/brands/data/hq_apt-pharmacy.js?logo'),
  'apt-toys': () => import('../../../../quarry/brands/data/hq_apt-toys.js?logo'),
  'apt-hotel': () => import('../../../../quarry/brands/data/hq_apt-hotel.js?logo'),
  'airport-taxi': () => import('../../../../quarry/brands/data/hq_airport-taxi.js?logo'),
};
// לוגו אחד: קובץ הנתונים, הפענוח ב-Worker (trim, עד 640), ואל LOGO
const fetchLogo = (id) => HQ[id]().then((m) => {
  const d = m.default || {};
  return d.logo ? decodeLogo(d.logo, 'trim', 640).then((r) => { LOGO.set(id, r.bmp); }) : null;
});
// (r4-load) משחק חדש מתחיל ליד הטרמינל (city/index.js, engine.fresh): כל הלוגואים יחד מתחילת בניית העיר — כשהשלטים מצוירים
// הם כבר כאן (ציור אחד), ו-prewarm לא מחכה לשרשרת של 21 קבצים אחד־אחד
const EARLY = new Map(); // id → Promise
export function earlyAirportLogos() { for (const id of Object.keys(HQ)) if (!EARLY.has(id)) EARLY.set(id, fetchLogo(id).catch(() => null)); }
const SHOPS = ['apt-dutyfree', 'apt-bakery', 'apt-books', 'apt-electronics', 'apt-gifts', 'apt-pharmacy', 'apt-toys'];
const LOGO = new Map(); // id → canvas של הלוגו
/** הטרמינל מבפנים (terminal/): הלוגו המפוענח של מותג (או null עד שנטען) */
export const logoOf = (id) => LOGO.get(id) || null;
const DEST = ['רומא', 'אתונה', 'לרנקה', 'פריז', 'מדריד', 'ברצלונה', 'וינה', 'אמסטרדם', 'פראג', 'בודפשט', 'ליסבון', 'מילאנו'];
const CODE = { aurelia: 'AU', sunbeak: 'SB', zebrano: 'ZB', coral: 'CC', tidewind: 'TW', mirage: 'MJ', confetti: 'CF', skyline: 'SR' };
const W = 2048, H = 2048;
// התאים באטלס (פיקסלים)
const CELL = {
  main: [0, 0, 2048, 256],
  gate: (i) => [(i % 4) * 512, 256 + Math.floor(i / 4) * 192, 512, 192],
  cargo: [0, 640, 2048, 256],
  board: [0, 896, 1024, 640],
  shop: (i) => [1024 + (i % 2) * 512, 896 + Math.floor(i / 2) * 128, 512, 128],
  hotel: [0, 1536, 384, 512],
  taxi: [384, 1536, 640, 256],
  board2: [1024, 1408, 1024, 600],   // לוח הנחיתות (במגדל הפיקוח)
  dark: [2032, 2032, 16, 16],
  metal: [2000, 2032, 16, 16],
};

function name(id) { const b = BRANDS[id]; return (b && b.name) || id; }
function colors(id) { const b = BRANDS[id]; return (b && b.colors) || {}; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// הגודל הגדול ביותר בסדרה size, size-2, … שבו הטקסט נכנס ל-maxW (או תחתית הסדרה). (r4-load) רוחב טקסט כמעט ליניארי בגודל:
// מדידה אחת נותנת ניחוש, ומשם בודקים כלפי מעלה/מטה — אותה תוצאה כמו לרדת צעד־צעד מ-size, ב-2–3 מדידות במקום עד 30
function fit(g, str, maxW, size, weight = 700) {
  const ok = (s) => { g.font = `${weight} ${s}px ${FONT}`; return g.measureText(str).width; };
  const w0 = ok(size);
  const n = Math.ceil((size - 10) / 2) - 1; // הצעד האחרון בסדרה (מעל 10) — נשאר גם אם הטקסט לא נכנס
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
const SMALL = new Map(); // לוגו מוקטן: "id/w×h" → { src, q }
const LATE = { on: false }; // במשחק (לא בבדיקה) — לוגו השדה מצויר ב-Worker
// לוגו מקורי על לוח לבן (רקע הלוגואים לבן); בלי לוגו (עוד לא נטען) — השם בטקסט
function logoBox(g, id, x, y, w, h, pad = 8, bg = '#ffffff') {
  g.save(); rr(g, x, y, w, h, Math.min(14, h * 0.12)); g.fillStyle = bg; g.fill(); g.clip();
  if (isOurs(id)) { airLogoBox(g, x, y, w, h); g.restore(); return; }
  const c = LOGO.get(id);
  if (c) {
    const s = Math.min((w - 2 * pad) / c.width, (h - 2 * pad) / c.height);
    const dw = c.width * s, dh = c.height * s;
    // r4-stall-drive: הלוגו המוקטן נשמר — הקטנה איכותית של 7 לוגואים בכל ציור של הלוח עלתה יותר מכל הטקסט שלו
    const k = id + '/' + Math.round(dw) + 'x' + Math.round(dh);
    let m = SMALL.get(k);
    if (!m || m.src !== c) {
      const q = document.createElement('canvas'); q.width = Math.max(1, Math.round(dw)); q.height = Math.max(1, Math.round(dh));
      const qg = q.getContext('2d', { willReadFrequently: true });
      qg.imageSmoothingEnabled = true; qg.imageSmoothingQuality = 'high';
      qg.drawImage(c, 0, 0, q.width, q.height);
      m = { src: c, q }; SMALL.set(k, m);
    }
    g.drawImage(m.q, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  } else text(g, name(id), x + w / 2, y + h / 2, w - 2 * pad, h * 0.4, colors(id).deep || '#1f3b4d', 'center');
  g.restore();
}

// הלוגו של השדה בתא הראשי: [x, y, w, h]
const MAIN_LOGO = () => { const [x, y, w, h] = CELL.main, ls = h - 50; return [x + w - 40 - ls * 1.27 + 6, y + 24, ls * 1.27 - 12, ls - 12]; };
function paintMain(g) {
  const [x, y, w, h] = CELL.main;
  const grd = g.createLinearGradient(0, y, 0, y + h); grd.addColorStop(0, '#0d2f37'); grd.addColorStop(1, '#03262d');
  g.fillStyle = '#1b1e21'; g.fillRect(x, y, w, h);
  rr(g, x + 6, y + 6, w - 12, h - 12, 18); g.fillStyle = grd; g.fill();
  g.fillStyle = '#d4b376'; g.fillRect(x + 30, y + h - 30, w - 60, 8);
  // הלוגו של השדה מימין (RTL), השם משמאלו
  const ls = h - 50;
  g.save(); rr(g, x + w - 40 - ls * 1.27, y + 18, ls * 1.27, ls, 16); g.fillStyle = '#e9dab9'; g.fill(); g.clip();
  const ok = drawBrandBitmap(g, 'airport', 'logo', ...MAIN_LOGO()) || (!LATE.on && drawBrand(g, 'airport', 'logo', ...MAIN_LOGO(), 'contain'));
  if (!ok) text(g, '✈', x + w - 40 - ls * 0.63, y + 18 + ls / 2, ls, ls * 0.7, '#03262d', 'center');
  g.restore();
  const tr = x + w - 80 - ls * 1.27;
  text(g, 'נמל התעופה טורבו סיטי', tr, y + h * 0.4, tr - x - 60, 132, '#f3f7fa');
  text(g, 'TURBO CITY AIRPORT', tr, y + h * 0.78, tr - x - 60, 46, '#d4b376', 'right', 600);
}
function paintGate(g, i, airline) {
  const [x, y, w, h] = CELL.gate(i);
  g.fillStyle = '#16191c'; g.fillRect(x, y, w, h);
  rr(g, x + 4, y + 4, w - 8, h - 8, 10); g.fillStyle = '#0f2233'; g.fill();
  // מספר השער (צהוב, מימין)
  rr(g, x + w - 4 - 168, y + 4, 168, h - 8, 10); g.fillStyle = '#F2C230'; g.fill();
  text(g, 'שער', x + w - 88, y + 42, 150, 34, '#111', 'center');
  text(g, String(i + 1), x + w - 88, y + 118, 150, 110, '#111', 'center', 800);
  logoBox(g, airline, x + 14, y + 14, w - 196, h - 28, 10);
}
function paintCargo(g) {
  const [x, y, w, h] = CELL.cargo;
  g.fillStyle = '#1b1e21'; g.fillRect(x, y, w, h);
  rr(g, x + 6, y + 6, w - 12, h - 12, 16); g.fillStyle = '#26323b'; g.fill();
  text(g, 'מסוף המטען', x + w - 40, y + h * 0.42, 520, 96, '#f3f7fa');
  text(g, 'טורבו סיטי · CARGO', x + w - 40, y + h * 0.78, 520, 38, '#F2C230', 'right', 600);
  const n = CARGO_AIRLINES.length, cw = (w - 640 - 30 * (n + 1)) / n;
  CARGO_AIRLINES.forEach((id, k) => logoBox(g, id, x + 30 + k * (cw + 30), y + 28, cw, h - 56, 12));
}
function paintBoard(g, gates, tod, live, arr = false) {
  const [x, y, w, h] = arr ? CELL.board2 : CELL.board;
  g.fillStyle = '#0b0d10'; g.fillRect(x, y, w, h);
  g.fillStyle = '#1c2a3a'; g.fillRect(x, y, w, 78);
  text(g, arr ? 'נחיתות' : 'המראות', x + w - 24, y + 40, 300, 52, '#ffffff');
  text(g, arr ? 'ARRIVALS' : 'DEPARTURES', x + 24, y + 40, 300, 34, '#9fb7cc', 'left', 600);
  // עמודות (RTL): שעה · טיסה · יעד · חברה · שער · מצב
  const cols = { time: x + w - 24, flight: x + w - 140, dest: x + w - 290, logo: x + 300, gate: x + 210, st: x + 24 };   // (יחסית לתא — לוח הנחיתות לא ב-x=0)
  const hh = 60;
  g.fillStyle = '#7d8a96';
  const head = [['שעה', cols.time, 'right'], ['טיסה', cols.flight, 'right'], [arr ? 'מוצא' : 'יעד', cols.dest, 'right'], ['חברה', cols.logo + 70, 'center'], ['שער', cols.gate, 'center'], ['מצב', cols.st, 'left']];
  for (const [s, cx, al] of head) text(g, s, cx, y + 102, 140, 24, '#7d8a96', al, 600);
  // הטיסות האמיתיות (traffic: 'airport:flights' — מהמטוסים שבאמת בשדה): שעה, טיסה, יעד, חברה, שער, מצב
  if (arr || (live && live.length)) {
    if (!live || !live.length) { text(g, 'אין נחיתות כרגע', x + w / 2, y + 300, 600, 40, '#7d8a96', 'center', 600); return; }
    live.slice(0, 7).forEach((r, k) => {
      const ry = y + 122 + k * hh;
      if (k % 2) { g.fillStyle = '#12161b'; g.fillRect(x, ry, w, hh); }
      const amber = '#ffc34d';
      text(g, r.time, cols.time, ry + hh / 2, 110, 34, amber, 'right', 700);
      text(g, r.flight, cols.flight, ry + hh / 2, 140, 32, amber, 'right', 600);
      text(g, r.city, cols.dest, ry + hh / 2, 230, 34, '#f3f7fa', 'right', 600);
      logoBox(g, r.airline, cols.logo, ry + 6, 140, hh - 12, 4);
      text(g, String(r.gate), cols.gate, ry + hh / 2, 70, 38, '#F2C230', 'center', 800);
      text(g, r.he, cols.st + 145, ry + hh / 2, 145, 25, r.c || '#cfd8e0', 'right', 600);
    });
    return;
  }
  const base = Math.ceil((tod * 60 + 15) / 5) * 5;
  gates.forEach((gt, k) => {
    const ry = y + 122 + k * hh;
    if (k % 2) { g.fillStyle = '#12161b'; g.fillRect(x, ry, w, hh); }
    const m = base + k * 15, hhmm = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const amber = '#ffc34d';
    text(g, hhmm, cols.time, ry + hh / 2, 110, 34, amber, 'right', 700);
    text(g, `${CODE[gt.airline] || 'TC'} ${210 + gt.gate * 37}`, cols.flight, ry + hh / 2, 140, 32, amber, 'right', 600);
    text(g, DEST[(gt.gate * 5 + Math.floor(base / 60)) % DEST.length], cols.dest, ry + hh / 2, 230, 34, '#f3f7fa', 'right', 600);
    logoBox(g, gt.airline, cols.logo, ry + 6, 140, hh - 12, 4);
    text(g, String(gt.gate), cols.gate, ry + hh / 2, 70, 38, '#F2C230', 'center', 800);
    const st = k === 0 ? 'עלייה למטוס' : k === 1 ? 'ממתינים' : 'בזמן';
    text(g, st, cols.st + 130, ry + hh / 2, 130, 26, k === 0 ? '#5fe08a' : '#cfd8e0', 'right', 600);
  });
}
function paintShop(g, i, id) {
  const [x, y, w, h] = CELL.shop(i);
  const c = colors(id), deep = c.deep || '#1f3b4d', acc = c.accent || '#FFE08A', light = c.light || '#F4F1EA';
  g.fillStyle = '#2a2d30'; g.fillRect(x, y, w, h);
  rr(g, x + 3, y + 3, w - 6, h - 6, 8); g.fillStyle = deep; g.fill();
  g.fillStyle = acc; g.fillRect(x + 3, y + h - 11, w - 6, 5);
  logoBox(g, id, x + w - 12 - 170, y + 10, 170, h - 26, 6);
  text(g, name(id), x + w - 200, y + h / 2 - 4, w - 220, 46, light);
}
function paintHotel(g) {
  const [x, y, w, h] = CELL.hotel, id = 'apt-hotel', c = colors(id);
  g.fillStyle = '#1b1e21'; g.fillRect(x, y, w, h);
  rr(g, x + 6, y + 6, w - 12, h - 12, 14); g.fillStyle = c.deep || '#2b2440'; g.fill();
  logoBox(g, id, x + 24, y + 24, w - 48, h * 0.52, 12);
  text(g, name(id), x + w / 2, y + h * 0.68, w - 40, 64, c.light || '#f4efe6', 'center');
  text(g, '★★★★', x + w / 2, y + h * 0.8, w - 40, 40, c.accent || '#e2c27a', 'center');
  text(g, '← 300 מ\'', x + w / 2, y + h * 0.91, w - 40, 34, '#ffffff', 'center', 600);
}
function paintTaxi(g) {
  const [x, y, w, h] = CELL.taxi, id = 'airport-taxi';
  g.fillStyle = '#1b1e21'; g.fillRect(x, y, w, h);
  rr(g, x + 5, y + 5, w - 10, h - 10, 12); g.fillStyle = '#F5B700'; g.fill();
  logoBox(g, id, x + w - 24 - 250, y + 24, 250, h - 48, 8);
  text(g, 'מוניות', x + w - 300, y + h * 0.42, w - 330, 92, '#151515');
  text(g, 'תחנת המוניות של הטרמינל', x + w - 300, y + h * 0.75, w - 330, 30, '#151515', 'right', 600);
}

/** buildSigns(L, env, ctx, world) → { object, frame(night, near), load(), preload(), count() }
 *  העדכונים לכרטיס: רק התאים שצוירו מחדש (texSubImage2D, tex_patch.js), והמיפמפים — פעם אחת בסוף טעינת הלוגואים
 *  (לא העלאה מלאה של 2048×2048 עם מיפמפים אחרי כל ציור). */
export function* buildSignsSteps(L, env, ctx, world) { // מחולל: yield אחרי כל תא (shared/slice.js)
  const bb = (poly) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return { x0, x1, z0, z1 }; };
  const tb = ((world && world.buildings) || []).find((b) => b.poi === 'airport_terminal');
  const hangars = ((world && world.buildings) || []).filter((b) => b.style === 'hangar').map((b) => { const q = bb(b.poly); return { x: (q.x0 + q.x1) / 2, w: q.x1 - q.x0, zS: q.z1 }; });
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  // r4-stall-drive: הקנבס בזיכרון הרגיל (willReadFrequently): כל תא שהשתנה נקרא ממנו ועולה לכרטיס באמצע נסיעה — מקנבס
  // מואץ זו קריאה חזרה שמחכה לכל תור הציור (‎0.4–1 שנ' ליד השדה במדידה בתוכנה)
  const g = cv.getContext('2d', { willReadFrequently: true });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  LATE.on = !!ctx && !(ctx.sync ?? ctx.test);
  const patcher = createPatcher(tex, () => { const R = ctx && ctx.api && ctx.api('render'); return R && R.renderer ? R.renderer() : null; });
  const gates = L.stands.filter((s) => s.gate && s.airline).map((s) => ({ gate: s.gate, airline: s.airline, s }));
  let tod = (ctx && ctx.clock && ctx.clock.tod) || 12;
  // התאים: [מלבן, ציור, המותגים שמופיעים בו] — כל תא מצייר את כל המלבן שלו (רקע קודם), ולכן אפשר לצייר ולהעלות אותו לבד
  const cells = new Map();
  cells.set('main', { rect: CELL.main, draw: () => paintMain(g), ids: [] });
  gates.forEach((gt, i) => cells.set('gate' + i, { rect: CELL.gate(i), draw: () => paintGate(g, i, gt.airline), ids: [gt.airline] }));
  cells.set('cargo', { rect: CELL.cargo, draw: () => paintCargo(g), ids: CARGO_AIRLINES.slice() });
  let live = null, liveKey = '', liveArr = null, liveArrKey = '';
  cells.set('board', { rect: CELL.board, draw: () => paintBoard(g, gates, tod, live), ids: gates.map((gt) => gt.airline) });
  cells.set('board2', { rect: CELL.board2, draw: () => paintBoard(g, gates, tod, liveArr, true), ids: gates.map((gt) => gt.airline) });
  SHOPS.forEach((id, i) => cells.set('shop' + i, { rect: CELL.shop(i), draw: () => paintShop(g, i, id), ids: [id] }));
  cells.set('hotel', { rect: CELL.hotel, draw: () => paintHotel(g), ids: ['apt-hotel'] });
  cells.set('taxi', { rect: CELL.taxi, draw: () => paintTaxi(g), ids: ['airport-taxi'] });
  const dirty = new Set();
  // miss — הלוגואים שחסרו בציור האחרון של התא: לוגו שהגיע — רק התאים שצוירו בלעדיו
  const drawCell = (c) => { c.miss = c.ids.filter((id) => !LOGO.has(id)); c.draw(); };
  const dirtyFor = (id) => { for (const [k, c] of cells) if (c.miss && c.miss.includes(id)) dirty.add(k); };
  function* paintAll() {
    g.fillStyle = '#26292c'; g.fillRect(0, 0, W, H);
    for (const c of cells.values()) { drawCell(c); yield; }
    g.fillStyle = '#121416'; g.fillRect(...CELL.dark);
    g.fillStyle = '#8c949b'; g.fillRect(...CELL.metal);
    dirty.clear();
  }
  // רק התאים שהשתנו: ציור בקנבס והעלאה של המלבן שלהם (לפני ההעלאה הראשונה — רק הקנבס)
  // r3-perf3: תא אחר תא עד ~1.5 מ"ש לפריים (לפחות תא אחד) — השאר בפריימים הבאים. קודם כל התאים המלוכלכים
  // (לוח היציאות, הנחיתות, הלוגואים שנטענו) צוירו והועלו בפריים אחד: 6–20 מ"ש ליד השדה. מחזיר true אם נשאר
  function paintDirty(budgetMs = Infinity) {
    const t0 = performance.now();
    for (const k of dirty) {
      const c = cells.get(k); drawCell(c); dirty.delete(k);
      // r4-stall-drive: במשחק — התא עולה ברצועות, רצועה לפריים (flush); בבדיקה / לפני הפריים הראשון — מיד
      if (Number.isFinite(budgetMs)) { patcher.queue(...c.rect); break; }
      patcher.patch(...c.rect);
      if (performance.now() - t0 > budgetMs) break;
    }
    return dirty.size > 0;
  }
  yield* paintAll();

  // ---------- הגאומטריה: מלבנים עם UV לתא, ומסגרות/עמודים בצבע כהה ----------
  const P = [], N = [], UV = [];
  const uvOf = (c) => [c[0] / W, 1 - (c[1] + c[3]) / H, (c[0] + c[2]) / W, 1 - c[1] / H];
  const pt = (c) => { const u = uvOf(c); return [(u[0] + u[2]) / 2, (u[1] + u[3]) / 2]; };
  function quad(a, b, c2, d, n, uv) {   // a,b,c2,d נגד כיוון השעון כשמביטים מהצד של n; uv = [u0,v0,u1,v1] (a=u0v0, b=u1v0, c=u1v1, d=u0v1)
    const U = Array.isArray(uv[0]) ? null : uv;
    const t = U ? [[U[0], U[1]], [U[2], U[1]], [U[2], U[3]], [U[0], U[3]]] : [uv, uv, uv, uv];
    for (const [p, q] of [[a, t[0]], [b, t[1]], [c2, t[2]], [a, t[0]], [c2, t[2]], [d, t[3]]]) { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); UV.push(q[0], q[1]); }
  }
  // שלט שטוח בכיוון face: +1 — פונה דרומה (‎+Z), ‎-1 — צפונה; עם מסגרת עמוקה (קופסה כהה) מאחוריו
  function panel(cx, cy, cz, w, h, face, cell, depth = 0.3) {
    const hw = w / 2, hh = h / 2, f = face;
    const z = cz + f * 0.05;
    const L0 = [cx - hw * f, cy - hh, z], R0 = [cx + hw * f, cy - hh, z], R1 = [cx + hw * f, cy + hh, z], L1 = [cx - hw * f, cy + hh, z];
    quad(L0, R0, R1, L1, [0, 0, f], uvOf(cell));
    box(cx, cy, cz - f * depth / 2, w + 0.3, h + 0.3, depth, pt(CELL.dark));
  }
  function box(cx, cy, cz, w, h, d, uv) {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], uv);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], uv);
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], uv);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], uv);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], uv);
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], uv);
  }
  const G = L.ground, T = L.terminal, zS = T.zFace, zN = tb ? bb(tb.poly).z0 : T.zFace - 52; // החזית הצפונית — צד הנוסעים
  const mid = (T.x0 + T.x1) / 2;
  // שם השדה: מתחת לגג בחזית הרחבה, ועל הגג בצד הנוסעים (על עמודים)
  panel(mid, G + 13.9, zS + 0.7, 44, 5.5, +1, CELL.main, 0.5);
  panel(mid, G + 21.2, zN + 2.5, 40, 5, -1, CELL.main, 0.5);
  for (const dx of [-14, 0, 14]) box(mid + dx, G + 18.2, zN + 2.9, 0.4, 1.6, 0.4, pt(CELL.metal));
  // שלטי השערים מעל הרוטונדה
  gates.forEach((gt, i) => { const r = gt.s.bridge.rot; panel(r.x, G + 9.75, zS + 0.55, 8.4, 3.15, +1, CELL.gate(i), 0.35); });
  // לוח היציאות בחזית הנוסעים (מימין לכניסה), חנויות בקומת הקרקע
  panel(mid + 90, G + 7.4, zN - 0.5, 9, 5.6, -1, CELL.board, 0.4);   // בין העמודים של החזית (כל 12 מ')
  const shopX = [T.x0 + 24, T.x0 + 60, T.x0 + 96, T.x0 + 132, T.x0 + 168, mid + 114, mid + 150];   // באמצע בין העמודים
  SHOPS.forEach((id, i) => panel(shopX[i], G + 4.1, zN - 0.45, 4.4, 1.1, -1, CELL.shop(i), 0.25));
  // מלון השדה (עמוד) ותחנת המוניות (סככה): כשיש landside (הצד של העיר, מכונה 35) — הם נבנים שם, בגרסה מלאה
  if (!L.landside) {
    const hx = T.x0 - 22, hz = zN - 14;
    box(hx, G + 4.5, hz, 0.6, 9, 0.6, pt(CELL.metal));
    panel(hx, G + 11.5, hz - 0.35, 3.6, 4.8, -1, CELL.hotel, 0.4);
    const tx = mid + 105, tz = zN - 20;
    for (const dx of [-4, 4]) box(tx + dx, G + 1.5, tz, 0.18, 3, 0.18, pt(CELL.metal));
    box(tx, G + 3.1, tz, 9.4, 0.25, 3.2, pt(CELL.metal));
    panel(tx, G + 3.95, tz - 1.0, 4.6, 1.8, -1, CELL.taxi, 0.2);
  }
  // מגדל הפיקוח: לוח הנחיתות על הקיר הדרומי (אל הרחבה) ולוח ההמראות על הצפוני (אל הכביש) — בגובה 5 מ'
  const twb = ((world && world.buildings) || []).find((b) => b.style === 'control_tower');
  if (twb) {
    const q = bb(twb.poly), cxT = (q.x0 + q.x1) / 2, wT = Math.min(6, (q.x1 - q.x0) - 1);
    if (wT > 3) { panel(cxT, G + 5.2, q.z1 + 0.05, wT, wT * 0.6, +1, CELL.board2, 0.25); panel(cxT, G + 5.2, q.z0 - 0.05, wT, wT * 0.625, -1, CELL.board, 0.25); }
  }
  // מסוף המטען: ההאנגר הקרוב לחניות המטען — שלט על החזית הדרומית
  const hang = hangars.slice().sort((a, b) => Math.abs(a.x - L.stands.find((s) => s.cargo).x) - Math.abs(b.x - L.stands.find((s) => s.cargo).x))[0];
  if (hang) panel(hang.x, G + 12.5, hang.zS + 0.4, Math.min(52, hang.w - 8), Math.min(52, hang.w - 8) / 8, +1, CELL.cargo, 0.4);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.55, metalness: 0.05 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'airport-signs';
  mesh.receiveShadow = true;
  mesh.castShadow = false; mesh.userData.tcShadowSet = true; // שלטים — בלי הטלת צל (סבב 4: קריאה במעבר הצל)

  // ---------- טעינת הלוגואים ----------
  const born = performance.now(); let since = 0; if (ctx && ctx.api) setBusy(drivingFast(ctx));
  // 5 שנ׳ אחרי שהמשחק התחיל (לא אחרי הבנייה: במחשב חלש הן עוברות עוד במסך הטעינה)
  const playing = () => { const E = ctx && ctx.engine, t = performance.now(); if (!E || E.ready === undefined) return t - born > 5000; if (!E.ready) return false; if (!since) since = t; return t - since > 5000; };
  let loading = false, loaded = false, pending = false, lastTod = tod, airportLogo = false, fn = 0, loadP = null;
  const fresh = [];   // לוגואים שנטענו ועוד לא צוירו
  function load() {
    if (loading) return loadP; loading = true;
    // אחד בכל פעם (תור), הפענוח ב-Worker — החוט הראשי לא נתקע; ציור מחדש של התאים שלהם כל 4 לוגואים ובסוף
    let n = 0;
    const ids = Object.keys(HQ);
    loadP = Promise.all(ids.map((id) => (EARLY.get(id) || queue(() => fetchLogo(id))).then(() => { if (LOGO.has(id)) fresh.push(id); n++; if (n % 4 === 0 || n === ids.length) pending = true; }))).then(() => { loaded = true; pending = true; });
    return loadP;
  }
  const MK = ctx && ctx.engine ? ctx.engine.marks : null; // ?test&budget — מקטעי זמן
  // r4-stall-drive: לוגו השדה הגיע? — רק שאלה (היה ציור של כל המסלולים לקנבס 4×4 כל שנייה), והלוגו עצמו מצויר ב-Worker
  function wantMain() {
    if (airportLogo || !hasPart('airport', 'logo')) return;
    airportLogo = true;
    const mark = () => { dirty.add('main'); pending = true; };
    if (LATE.on) { const r = MAIN_LOGO(); brandBitmap('airport', 'logo', r[2], r[3]).then(mark); } else mark();
  }
  function flush() {
    const t0 = MK ? performance.now() : 0;
    // קודם מסיימים להעלות את התא הקודם; ציור של תא חדש — בפריים אחר
    if (patcher.pending()) patcher.pump();
    else if (pending) {
      pending = false;
      for (const id of fresh.splice(0)) dirtyFor(id);
      if (paintDirty(started ? 1.5 : Infinity)) pending = true;
    }
    const t1 = MK ? performance.now() : 0;
    // המיפמפים: פעם אחת כשאין לוגואים בדרך (בסוף הטעינה; ואחר כך — אחרי עדכון של הלוח, פעם ב-¼ שעת משחק)
    if (patcher.stale() && !patcher.pending() && (!loading || loaded) && !dirty.size) patcher.mips(); // r3-perf3: אחרי שכל התאים צוירו
    if (MK) { const t2 = performance.now(); MK.add('city.airport.signs.paint', t1 - t0); MK.add('city.airport.signs.mips', t2 - t1); }
  }
  // השחקן מתחיל ליד הטרמינל (נקרא בזמן מסך הטעינה — index.js): הלוגואים נטענים מיד, בלי ההפסקות שבין לוגו ללוגו;
  // אם הם מוכנים לפני הפריים הראשון — התאים מצוירים ועולים לכרטיס (והמיפמפים) עוד מאחורי מסך הטעינה
  let started = false;
  function preload() {
    if (loading) return loadP;
    setFast(true);
    return load().then(() => { setFast(false); if (!started) flush(); });
  }
  // האטלס (בלי הלוגואים) עולה לכרטיס כבר בבנייה (init — מסך הטעינה מוצג), עם מיפמפים
  // (r4-load) env.primes — ההעלאה ברצועות, אחרי הבנייה (city/index.js); בלי הרשימה — עכשיו
  if (env && env.primes) env.primes.push(tex); else patcher.prime();
  // לוח היציאות בחזית — מהטיסות האמיתיות (traffic/airport/flights.js); מציירים מחדש רק כשמשהו בלוח השתנה
  try {
    // טורבו אוויר נקנתה (או נמכרה): הלוגו בשלט של השער ובלוח
    ctx.on('airport:brand', (e) => { for (const [k, c] of cells) if (c.ids.includes(e.airline)) dirty.add(k); pending = true; });
    ctx.on('airport:flights', (e) => {
      const rows = ((e && e.dep) || []).filter((r) => !r.cargo).slice(0, 8);
      const key = rows.map((r) => r.time + r.flight + r.st + r.gate).join('|');
      if (key !== liveKey) { liveKey = key; live = rows; dirty.add('board'); pending = true; }
      const ra = ((e && e.arr) || []).slice(0, 7);
      const ka = ra.map((r) => r.time + r.flight + r.st + r.gate).join('|');
      if (ka !== liveArrKey) { liveArrKey = ka; liveArr = ra; dirty.add('board2'); pending = true; }
    });
  } catch { /* מתעלמים */ }
  return {
    object: mesh,
    load,
    preload,
    count: () => ({ logos: LOGO.size, of: Object.keys(HQ).length }),
    onBrands: wantMain,
    // near — המצלמה ליד הטרמינל (index.js: D_LOAD); camD — המרחק מהשדה (בבדיקות ‎?test — הטעינה כמו קודם, עד 2.5 ק"מ)
    frame(night, near, camD, boot = near) { // boot — ממש ליד השדה (D_BOOT)
      mat.emissiveIntensity = 0.12 + 0.95 * Math.max(0, Math.min(1, night));
      if (!started) { started = true; setFast(false); if (boot && !loading) load(); }   // מתחילים ליד הטרמינל — מיד (בלי לחכות 5 שנ׳)
      if (!loading && ((ctx.sync ?? ctx.test) ? camD < 2500 : near && playing())) load();   // 5 שנ׳ אחרי העלייה, ורק ליד השדה
      if (ctx && ctx.clock && Math.abs(ctx.clock.tod - lastTod) > 0.25) { lastTod = tod = ctx.clock.tod; dirty.add('board'); pending = true; }
      if (!airportLogo && (fn++ % 60) === 0) wantMain();
      // r3-perf3: השלטים מוסתרים (רחוק מהשדה — index.js) — לא מציירים: אירועי airport:flights מגיעים כל הזמן, וכל
      // ציור של הלוח הוא 6–10 מ"ש. התאים נשארים מסומנים ומצוירים כשחוזרים לטווח (תא לפריים)
      if (started && !mesh.visible) return;
      flush();
    },
    dispose() { patcher.dispose(); },
  };
}

