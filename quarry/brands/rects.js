/* מפענח המלבנים של המעצב (tile-skewflags44 / tile-rectflags44 / sports-regions44-rgba), כתוב מחדש כמודול עצמאי.
   חלק = {w, h, codec, tileBits, layers: [[צבע, נתונים], ...]} — לכל צבע רשימת מלבנים: מיקום בסדר של אריחים (עקומת Z בתוך אריח
   של 2^tileBits), ורוחב / גובה כשהם יותר מ-1. המספרים בבסיס 44 עם המשך (‎v ≥ 44‎). האלפבית — Q89 (בלי תנועות; ראו brands_extract.py).
   משמש את המותגים באיכות מלאה (brands), את הסמלים הגדולים של הקבוצות (teams) ואת הסמלים על המטוסים (liveries). */
import { Q89 } from './meta.js';

const LOOK = new Int16Array(65536).fill(-1);
for (let i = 0; i < Q89.length; i++) LOOK[Q89.charCodeAt(i)] = i;

const TILES = {};
function tileTable(bits) {
  if (TILES[bits]) return TILES[bits];
  const n = 1 << bits, x = new Int16Array(n * n), y = new Int16Array(n * n);
  for (let i = 0; i < n * n; i++) {
    let xx = 0, yy = 0;
    for (let b = 0; b < bits; b++) { xx |= ((i >> (2 * b)) & 1) << b; yy |= ((i >> (2 * b + 1)) & 1) << b; }
    x[i] = xx; y[i] = yy;
  }
  return (TILES[bits] = { n, area: n * n, x, y });
}

/** מפענח שכבה אחת → קורא ל-fn(x, y, w, h) לכל מלבן */
export function eachRect(part, s, fn) {
  const t = tileTable(part.tileBits), cols = Math.ceil(part.w / t.n), skew = part.codec.indexOf('rectflags') < 0;
  let i = 0, pos = 0;
  const read = () => {
    let n = 0, m = 1, v;
    do { v = LOOK[s.charCodeAt(i++)]; if (v < 0) throw new Error('rects: תו לא מוכר'); n += (v % 44) * m; m *= 44; } while (v >= 44);
    return n;
  };
  while (i < s.length) {
    const h = read(); let f, d;
    if (skew) {
      if (h % 2 === 0) { f = 0; d = h / 2; } else if (h % 4 === 1) { f = 1; d = (h - 1) / 4; } else if (h % 8 === 3) { f = 2; d = (h - 3) / 8; } else { f = 3; d = (h - 7) / 8; }
    } else { f = h % 4; d = Math.floor(h / 4); }
    pos += d;
    const rw = (f & 1) ? read() + 2 : 1, rh = (f & 2) ? read() + 2 : 1;
    const k = Math.floor(pos / t.area), v = pos % t.area;
    fn((k % cols) * t.n + t.x[v], Math.floor(k / cols) * t.n + t.y[v], rw, rh);
  }
}

/** ציור כל השכבות בקואורדינטות של החלק (0..w, 0..h) */
export function drawGeometry(ctx, part) {
  for (const [col, s] of part.layers) { ctx.fillStyle = col; eachRect(part, s, (x, y, w, h) => ctx.fillRect(x, y, w, h)); }
}

let makeCanvas = (w, h) => {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
};
/** אפשר להחליף את יצירת הקנבס (למשל בבדיקות) */
export function setCanvasFactory(fn) { makeCanvas = fn; }
export function canvas(w, h) { const c = makeCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h))); return c; }

/** כל השכבות → פיקסלים (RGBA לא מוכפל, רקע שקוף), בלי קנבס. אותה תוצאה בדיוק כמו drawGeometry (מלבנים שלמים, צבעים
 *  אטומים #rrggbb), אבל בלי מאות אלפי fillRect: על כרטיס מסך משולב (HD 620) הקנבס בדפדפן מואץ, והציור של לוגו אחד
 *  (~200 אלף מלבנים) רץ בתהליך ה-GPU — שמצייר גם את המשחק — ותקע פריימים לחצי שנייה ויותר (דוח GPU v1-r4c: 31/60 שנ'
 *  תקועות בעלייה, כולן מהלוגואים של שדה התעופה). כאן — מילוי מערך במעבד, ~פי 50 מהר מ-fillRect בתוכנה.
 *  מחזיר null כשיש צבע בפורמט אחר (אז — drawGeometry). */
export function rasterize(part) {
  const w = Math.max(1, Math.ceil(part.w)), h = Math.max(1, Math.ceil(part.h)), px = new Uint32Array(w * h);
  const le = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  for (const [col] of part.layers) if (!/^#[0-9a-fA-F]{6}$/.test(col)) return null;
  for (const [col, s] of part.layers) {
    const n = parseInt(col.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const v = le ? ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0 : ((r << 24) | (g << 16) | (b << 8) | 255) >>> 0;
    eachRect(part, s, (x, y, rw, rh) => {
      const x0 = x < 0 ? 0 : x, x1 = x + rw > w ? w : x + rw, y1 = y + rh > h ? h : y + rh;
      if (x1 <= x0) return;
      for (let yy = y < 0 ? 0 : y; yy < y1; yy++) { const o = yy * w; if (x1 - x0 === 1) px[o + x0] = v; else px.fill(v, o + x0, o + x1); }
    });
  }
  return { data: new Uint8ClampedArray(px.buffer), w, h };
}

const TEX = new WeakMap();
/** הטקסטורה של חלק בגודל המקורי — מצוירת פעם אחת ונשמרת. קנבס בתוכנה (willReadFrequently — לא בכרטיס המסך),
 *  והפיקסלים מ-rasterize (putImageData); בלי ImageData או בצבע בפורמט אחר — fillRect כמו קודם. */
export function texture(part) {
  let c = TEX.get(part); if (c) return c;
  c = canvas(part.w, part.h);
  let ok = false;
  if (typeof ImageData === 'function') {
    try {
      const r = rasterize(part);
      if (r) { c.getContext('2d', { willReadFrequently: true }).putImageData(new ImageData(r.data, r.w, r.h), 0, 0); ok = true; }
    } catch { ok = false; }
  }
  if (!ok) drawGeometry(c.getContext('2d'), part);
  TEX.set(part, c); return c;
}

/** חלק מורכב (שלט של חברת תעופה): חיתוכים מהלוגו + מלבנים, על רקע */
export function compose(ctx, part, source, x, y, w, h) {
  ctx.save(); ctx.translate(x, y); ctx.scale(w / part.w, h / part.h);
  ctx.fillStyle = part.background || '#ffffff'; ctx.fillRect(0, 0, part.w, part.h);
  const src = texture(source);
  for (const pc of part.pieces) {
    const crop = pc.crop || [0, 0, source.w, source.h], box = pc.box || [0, 0, part.w, part.h];
    let [sx, sy, sw, sh] = crop, [dx, dy, dw, dh] = box;
    if (pc.fit !== 'stretch') { const k = Math.min(dw / sw, dh / sh), nw = sw * k, nh = sh * k; dx += (dw - nw) / 2; dy += (dh - nh) / 2; dw = nw; dh = nh; }
    ctx.save(); ctx.beginPath(); ctx.rect(box[0], box[1], box[2], box[3]); ctx.clip();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh);
    ctx.restore();
  }
  for (const r of part.rects || []) { ctx.fillStyle = r.fill; ctx.fillRect(r.x, r.y, r.w, r.h); }
  ctx.restore();
}

/** כמו draw של המעצב: contain בתוך המלבן, רקע, מסגרת כשיש שוליים (חוץ מ-borderStyle 'none'), ואור של לילה */
export function drawBoxed(ctx, part, x, y, w, h, opts = {}, source = null) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const s = Math.min(w / part.w, h / part.h), dw = part.w * s, dh = part.h * s, ox = x + (w - dw) / 2, oy = y + (h - dh) / 2;
  const padded = w - dw > 1 || h - dh > 1;
  ctx.fillStyle = part.background || '#082f30'; ctx.fillRect(x, y, w, h);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  if (part.kind === 'composite') compose(ctx, part, source, ox, oy, dw, dh);
  else ctx.drawImage(texture(part), ox, oy, dw, dh);
  const lw = Math.max(1, Math.min(w, h) * 0.012);
  if (padded && part.borderStyle !== 'none') {
    ctx.strokeStyle = part.trim || '#c08a52'; ctx.lineWidth = Math.max(0.6, Math.min(w, h) * 0.004);
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); ctx.globalAlpha = 0.28; ctx.strokeRect(x + 4, y + 4, w - 8, h - 8); ctx.globalAlpha = 1;
  }
  if (opts.night && part.borderStyle === 'none') {
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.strokeStyle = '#b7c7d0'; ctx.globalAlpha = 0.2; ctx.lineWidth = lw;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); ctx.restore();
  }
  if (opts.night) {
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.strokeStyle = part.trim || '#d6c49b'; ctx.globalAlpha = 0.24; ctx.lineWidth = lw;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); ctx.restore();
  }
  ctx.restore();
}
