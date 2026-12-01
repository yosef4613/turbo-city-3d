// הלוגואים של 10 העסקים לאפליקציית "נכסים" — מפענח הנתיבים של מותגי העיר (TCB), מועתק ומותאם מ-quarry/brands/tcb.js
// (חוק 12.0/1: מערכת לא מייבאת את quarry). הנתונים — brand_data.js (עותק של חלקי ה-logo בלבד), נטענים לפי דרישה.
// כל לוגו מצויר פעם אחת לקנבס במטמון (לפי מותג וגודל); ה-DOM רק מציב את אותו קנבס שוב — בלי ציור מחדש ב-render.

let DATA = null; // {ALPH2, LOGOS}
let loading = null;
const waiters = new Set();

/** טעינת הנתונים (פעם אחת). onReady — נקרא כשהנתונים מוכנים (לציור מחדש של המסך) */
export function loadLogos(onReady) {
  if (DATA) return Promise.resolve(true);
  if (onReady) waiters.add(onReady);
  if (!loading) {
    loading = import('./brand_data.js').then((m) => {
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
export function logoEl(id, w, h, colors, name, cls = 'bz-logo') {
  const key = id + ':' + w + 'x' + h;
  if (DATA && DATA.LOGOS[id]) {
    let c = CACHE.get(key);
    if (!c) {
      c = mk(w, h, cls);
      const g = c.getContext('2d');
      g.setTransform(c._dpr, 0, 0, c._dpr, 0, 0);
      drawFine(g, id, 0, 0, w, h);
      CACHE.set(key, c);
    }
    return c;
  }
  let c = PLATES.get(key);
  if (!c) {
    c = mk(w, h, cls + ' plate');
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
    PLATES.set(key, c);
  }
  return c;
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
