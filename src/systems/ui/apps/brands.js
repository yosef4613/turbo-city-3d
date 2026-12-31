// הלוגואים של הנכסים לאפליקציית "נכסים" — מפענח הנתיבים של מותגי העיר (TCB), מועתק ומותאם מ-quarry/brands/tcb.js
// (חוק 12.0/1: מערכת לא מייבאת את quarry). הנתונים — brand_data.js (עותק של חלקי ה-logo בלבד), נטענים לפי דרישה.
// כל לוגו מצויר פעם אחת לקנבס במטמון (לפי מותג וגודל); ה-DOM רק מציב את אותו קנבס שוב — בלי ציור מחדש ב-render.

// 10 העסקים הוותיקים — brand_data.js. כל שאר המותגים — אותו צייר של שלטי העיר (city/brands.js), שכבר טעון במשחק.
// דירות, אוטובוסים ומטוסים — סמל קטן מצויר כאן (GLYPH).
let DATA = null; // {ALPH2, LOGOS}
let CITY = null; // city/brands.js: drawBrand, hasPart, hasExtra, drawExtraLogo
let loading = null;
const waiters = new Set();

/** טעינת הנתונים (פעם אחת). onReady — נקרא כשהנתונים מוכנים (לציור מחדש של המסך) */
export function loadLogos(onReady) {
  if (DATA) return Promise.resolve(true);
  if (onReady) waiters.add(onReady);
  if (!loading) {
    loading = Promise.all([import('./brand_data.js'), cityBrands()]).then(([m]) => {
      DATA = { ALPH2: m.ALPH2, LOGOS: m.LOGOS };
      buildIndex(m.ALPH2);
      const ws = [...waiters];
      waiters.clear();
      for (const w of ws) { try { w(); } catch { /* מסך שכבר נסגר */ } }
      return true;
    }).catch(() => { loading = null; return false; });
  }
  return loading;
}
async function cityBrands() {
  try { const m = await import('../../city/brands.js'); await m.loadFiles(['city_0.js', 'city_1.js', 'city_2.js', 'street.js']); CITY = m; } catch { CITY = null; }
}
export const logosReady = () => !!DATA;

// ---------- המפענח (TCB): הפרשים בין נקודות, תו לכל רכיב (‎−43…43‎), BIG + שני תווים לערך גדול, SEP — מצולע חדש ----------
const IX = new Int16Array(65536).fill(-1);
const SMALL = 43, BIG = 87, SEP = 88;
function buildIndex(alph) { for (let i = 0; i < alph.length; i++) IX[alph.charCodeAt(i)] = i; }

function dec(s) {
  const P = [];
  let cur = [], x = 0, y = 0, i = 0, half = 0, vx = 0;
  const n = s.length;
  while (i < n) {
    const k = IX[s.charCodeAt(i++)];
    let v;
    if (k < 0) throw new Error('brands: תו לא מוכר בנתיב');
    if (k === SEP) { if (cur.length) P.push(cur); cur = []; continue; }
    if (k === BIG) { v = IX[s.charCodeAt(i)] * 91 + IX[s.charCodeAt(i + 1)] - 4000; i += 2; } else v = k - SMALL;
    if (!half) { vx = v; half = 1; } else { x += vx; y += v; cur.push(x, y); half = 0; }
  }
  if (cur.length) P.push(cur);
  return P;
}

// מצולעים → Path2D חלק (אמצעי הצלעות, הקודקודים כנקודות בקרה)
function smooth(P) {
  const p = new Path2D();
  for (const a of P) {
    const m = a.length >> 1;
    if (m < 3) continue;
    p.moveTo((a[2 * m - 2] + a[0]) / 2, (a[2 * m - 1] + a[1]) / 2);
    for (let j = 0; j < m; j++) {
      const qx = a[2 * j], qy = a[2 * j + 1], j2 = (j + 1) % m;
      p.quadraticCurveTo(qx, qy, (qx + a[2 * j2]) / 2, (qy + a[2 * j2 + 1]) / 2);
    }
    p.closePath();
  }
  return p;
}

const PATHS = new Map(); // מותג → [[צבע, Path2D|null]]
function paths(id) {
  let L = PATHS.get(id);
  if (L) return L;
  const part = DATA.LOGOS[id];
  L = part.L.map(([c, d], i) => [c, i === 0 && !d ? null : smooth(dec(d))]);
  PATHS.set(id, L);
  return L;
}

// ציור הלוגו במלבן (contain, רקע בצבע השכבה הראשונה)
function drawPart(g, id, x, y, w, h) {
  const part = DATA.LOGOS[id];
  const L = paths(id);
  const s = Math.min(w / part.w, h / part.h);
  const ox = x + (w - part.w * s) / 2, oy = y + (h - part.h * s) / 2;
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = L[0][0]; g.fillRect(x, y, w, h);
  g.translate(ox, oy); g.scale(s, s);
  for (const [c, p] of L) { g.fillStyle = c; if (!p) g.fillRect(0, 0, part.w, part.h); else g.fill(p, 'evenodd'); }
  g.restore();
}

// בגודל קטן: ציור כפול ואז הקטנה (פחות "נצנוץ" של קווים דקים)
function drawFine(g, id, x, y, w, h) {
  const part = DATA.LOGOS[id];
  if (w * 2.2 < part.w) {
    const c2 = document.createElement('canvas');
    c2.width = Math.ceil(w * 2); c2.height = Math.ceil(h * 2);
    drawPart(c2.getContext('2d'), id, 0, 0, c2.width, c2.height);
    g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c2, x, y, w, h); g.restore();
  } else drawPart(g, id, x, y, w, h);
}

/** הצבע של רקע הלוגו (השכבה הראשונה) — לשוליים סביב הקנבס */
export function logoBg(id) { return DATA && DATA.LOGOS[id] ? DATA.LOGOS[id].L[0][0] : null; }
/** יחס רוחב/גובה של הלוגו */
export function logoAspect(id) { const p = DATA && DATA.LOGOS[id]; return p ? p.w / p.h : 1.5; }

const CACHE = new Map(); // `${id}:${w}x${h}` → קנבס מוכן
const PLATES = new Map(); // לוחית זמנית (לפני שהנתונים נטענו)

/**
 * קנבס הלוגו בגודל CSS נתון (חד לפי devicePixelRatio). מצויר פעם אחת ונשמר במטמון — אותו אלמנט חוזר בכל render.
 * לפני שהנתונים נטענו — לוחית בצבעי המותג עם האות הראשונה (colors: {deep, accent, light}).
 */
// uid — כמה כרטיסים עם אותו לוגו באותו מסך (8 דירות): קנבס לכל אחד, כי אלמנט יכול לעמוד רק במקום אחד
export function logoEl(id, w, h, colors, name, cls = 'bz-logo', uid = '') {
  const key = id + ':' + w + 'x' + h + uid;
  const how = painter(id);
  if (how) {
    let c = CACHE.get(key);
    if (!c) {
      c = mk(w, h, cls + ' plate');
      plate(c, w, h, colors, name);
      CACHE.set(key, c);
      later(() => {
        const g = c.getContext('2d');
        g.setTransform(c._dpr, 0, 0, c._dpr, 0, 0);
        how(g, id, w, h, colors || {});
        c.classList.remove('plate'); rich(c, id, w, h, colors);
      });
    }
    return c;
  }
  let c = PLATES.get(key);
  if (!c) {
    c = mk(w, h, cls + ' plate');
    plate(c, w, h, colors, name);
    PLATES.set(key, c);
  }
  return c;
}

// לוגו עשיר (city/brands/art.js): נטען רק לכרטיס שרואים, ולא בזמן נהיגה; עד אז — הסימן הפשוט, והקנבס מצויר שוב במקום
let moving = () => false, eye = null; const EYE = new Map();
export const setMoving = (f) => { moving = f; };
function rich(c, id, w, h, colors) {
  if (!CITY || !CITY.hasArtFile(id) || CITY.hasPart(id, 'logo') || (DATA && DATA.LOGOS[id]) || typeof IntersectionObserver === 'undefined') return;
  if (!eye) eye = new IntersectionObserver((L) => { for (const e of L) if (e.isIntersecting && !moving()) { const go = EYE.get(e.target); eye.unobserve(e.target); EYE.delete(e.target); if (go) go(); } });
  EYE.set(c, () => CITY.loadArt(id).then((ok) => { if (ok) later(() => { const how = painter(id), g = c.getContext('2d'); g.setTransform(c._dpr, 0, 0, c._dpr, 0, 0); how(g, id, w, h, colors || {}); }); }).catch(() => {}));
  eye.observe(c);
}

function plateBox(g, w, h, col) { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, col.deep || '#222'); gr.addColorStop(1, col.accent || col.deep || '#444'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
function plate(c, w, h, colors, name) {
  const g = c.getContext('2d');
  g.setTransform(c._dpr, 0, 0, c._dpr, 0, 0);
  const col = colors || {};
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, col.deep || '#222');
  gr.addColorStop(1, col.accent || col.deep || '#444');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = col.light || '#fff';
  g.font = `800 ${Math.round(h * 0.5)}px Rubik, Assistant, Heebo, Arial, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(name || '?').trim().charAt(0), w / 2, h / 2 + 1);
}

// מי מצייר את הלוגו: הנתונים של הטלפון / הלוגו הווקטורי של שלטי העיר / הסימן של המשחק הקודם / סמל קטן. null — עוד לא נטען, או אין
function painter(id) {
  if (DATA && DATA.LOGOS[id]) return (g, b, w, h) => drawFine(g, b, 0, 0, w, h);
  if (GLYPH[id] && !(CITY && CITY.hasPart(id, 'logo'))) return drawGlyph; // הסמל הקטן — עד שהלוגו העשיר (art_<מזהה>.js) נטען
  if (CITY && !CITY.hasPart(id, 'logo') && CITY.hasMore(id)) return (g, b, w, h, c) => { g.fillStyle = c.deep || '#222'; g.fillRect(0, 0, w, h); const m = CITY.hasFull(id) ? 0 : 0.07; CITY.drawLogo(g, b, w * m, h * m, w * (1 - 2 * m), h * (1 - 2 * m)); }; // r9-shops
  if (CITY && CITY.hasPart(id, 'logo')) return (g, b, w, h, c) => { g.fillStyle = c.deep || '#222'; g.fillRect(0, 0, w, h); CITY.drawBrand(g, b, 'logo', 0, 0, w, h); };
  if (CITY && CITY.hasExtra(id)) return (g, b, w, h, c) => { const s = Math.min(w, h) * 0.86; g.fillStyle = c.deep || '#222'; g.fillRect(0, 0, w, h); CITY.drawExtraLogo(g, b, (w - s) / 2, (h - s) / 2, s); };
  if (CITY && CITY.hasArtFile(id)) return (g, b, w, h, c) => plateBox(g, w, h, c); // רק לוגו עשיר (כדור פורח): לוחית בצבעי העסק עד שהוא נטען
  return null;
}
// 49 לוגואים וקטוריים בבת אחת = עצירה: מציירים עד 6 מ"ש בכל פריים, ועד אז רואים לוחית בצבעי המותג
const Q = [];
let ticking = false;
function later(fn) { Q.push(fn); if (!ticking) { ticking = true; requestAnimationFrame(drain); } }
function drain() {
  const t0 = performance.now();
  while (Q.length && performance.now() - t0 < 6) { try { Q.shift()(); } catch { /* לוגו פגום — נשארת הלוחית */ } }
  if (Q.length) requestAnimationFrame(drain); else ticking = false;
}
// הסמלים שאין להם מותג: בית דירות, אוטובוס, מטוס — ביחידות של 24×24, ופס זהב של טורבו בחברות
const GLYPH = {
  apt: ['M4 21V6l8-4 8 4v15h-5v-5H9v5z', 'M7.5 8h2.2v2.2H7.5zM10.9 8h2.2v2.2h-2.2zM14.3 8h2.2v2.2h-2.2zM7.5 12h2.2v2.2H7.5zM10.9 12h2.2v2.2h-2.2zM14.3 12h2.2v2.2h-2.2z'],
  co_bus: ['M3 6.5C3 5 4 4 5.5 4h13C20 4 21 5 21 6.5V18h-1.6a2.2 2.2 0 0 1-4.3 0H8.9a2.2 2.2 0 0 1-4.3 0H3z', 'M4.8 6.4h4.2v4.4H4.8zM9.9 6.4h4.2v4.4H9.9zM15 6.4h4.2v4.4H15z'],
  co_air: ['M21.5 3.2c-1-1-2.700-.6-3.700.4L14 7.400 4.600 5 3 6.600l7.600 4.200-3.600 3.600-2.700-.4L3 15.300l3.700 2 2 3.700 1.300-1.300-.4-2.700 3.600-3.600 4.200 7.600 1.600-1.600L16.600 10l3.900-3.900c1-1 1.900-2 1-2.900z', ''],
};
function drawGlyph(g, id, w, h, c) {
  const co = id !== 'apt', s = (Math.min(w, h) * (co ? 0.6 : 0.74)) / 24;
  g.fillStyle = c.deep || '#222'; g.fillRect(0, 0, w, h);
  if (co) { g.fillStyle = c.accent; g.fillRect(0, h * 0.86, w, h * 0.06); }
  g.save();
  g.translate(w / 2 - 12 * s, h * (co ? 0.44 : 0.5) - 12 * s); g.scale(s, s);
  g.fillStyle = c.accent || '#fff'; g.fill(new Path2D(GLYPH[id][0]));
  if (GLYPH[id][1]) { g.fillStyle = c.deep || '#222'; g.fill(new Path2D(GLYPH[id][1])); }
  g.restore();
}

function mk(w, h, cls) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const c = document.createElement('canvas');
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  c.style.width = w + 'px'; c.style.height = h + 'px';
  c.className = cls;
  c._dpr = dpr;
  return c;
}

/** כמה קנבסים במטמון (לבדיקה) */
export const logoCacheSize = () => CACHE.size;
