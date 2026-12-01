/* מפענח הנתיבים של מותגי העיר (הקידוד של TCB מהמשחק הקודם, כתוב מחדש כמודול עצמאי).
   חלק = {w, h, L: [[צבע, נתיב], ...]} — השכבה הראשונה היא הרקע (מלבן מלא, נתיב ריק), השאר מצוירות לפי הסדר (evenodd).
   הקידוד: הפרשים בין נקודות, תו אחד לכל רכיב (‎−43…43‎), BIG + שני תווים לערך גדול, SEP — מצולע חדש; האלפבית ALPH2 בלי תנועות.
   הנקודות מחוברות בעקומות ריבועיות דרך אמצעי הצלעות (קו חלק). ציור וקטורי — חד בכל גודל. */
import { ALPH2 } from './meta.js';

const IX = new Int16Array(65536).fill(-1);
for (let i = 0; i < ALPH2.length; i++) IX[ALPH2.charCodeAt(i)] = i;
const SMALL = 43, BIG = 87, SEP = 88;

/** מחרוזת → מצולעים (מערכים שטוחים x, y) */
export function dec(s) {
  const P = []; let cur = [], x = 0, y = 0, i = 0, half = 0, vx = 0;
  const n = s.length;
  while (i < n) {
    const k = IX[s.charCodeAt(i++)]; let v;
    if (k < 0) throw new Error('tcb: תו לא מוכר בנתיב');
    if (k === SEP) { if (cur.length) P.push(cur); cur = []; continue; }
    if (k === BIG) { v = IX[s.charCodeAt(i)] * 91 + IX[s.charCodeAt(i + 1)] - 4000; i += 2; } else v = k - SMALL;
    if (!half) { vx = v; half = 1; } else { x += vx; y += v; cur.push(x, y); half = 0; }
  }
  if (cur.length) P.push(cur);
  return P;
}

/** מצולעים → Path2D חלק (אמצעי הצלעות, הקודקודים כנקודות בקרה) */
export function smooth(P) {
  const p = new Path2D();
  for (const a of P) {
    const m = a.length >> 1; if (m < 3) continue;
    p.moveTo((a[2 * m - 2] + a[0]) / 2, (a[2 * m - 1] + a[1]) / 2);
    for (let j = 0; j < m; j++) {
      const qx = a[2 * j], qy = a[2 * j + 1], j2 = (j + 1) % m;
      p.quadraticCurveTo(qx, qy, (qx + a[2 * j2]) / 2, (qy + a[2 * j2 + 1]) / 2);
    }
    p.closePath();
  }
  return p;
}

const PATHS = new WeakMap();
function paths(part) {
  let L = PATHS.get(part); if (L) return L;
  L = part.L.map(([c, d], i) => [c, i === 0 && !d ? null : smooth(dec(d))]);
  PATHS.set(part, L); return L;
}

/** ציור חלק במלבן: fit = 'contain' (ברירת מחדל, רקע בצבע השכבה הראשונה) | 'cover' | 'fill' (מתיחה) */
export function drawPart(g, part, x, y, w, h, fit = 'contain') {
  const L = paths(part);
  let sx = w / part.w, sy = h / part.h, ox = x, oy = y;
  const boxed = fit === 'contain' || fit === 'cover';
  if (boxed) {
    const s = fit === 'contain' ? Math.min(sx, sy) : Math.max(sx, sy);
    ox = x + (w - part.w * s) / 2; oy = y + (h - part.h * s) / 2; sx = sy = s;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = L[0][0]; g.fillRect(x, y, w, h);
  }
  g.save(); g.translate(ox, oy); g.scale(sx, sy);
  for (const [c, p] of L) { g.fillStyle = c; if (!p) g.fillRect(0, 0, part.w, part.h); else g.fill(p, 'evenodd'); }
  g.restore();
  if (boxed) g.restore();
}

/** בגודל קטן (פחות מ-1/2.2 מהנתונים): ציור כפול ואז הקטנה — פחות "נצנוץ" של קווים דקים (כמו drawFine הישן) */
export function drawFine(g, part, x, y, w, h, fit, mk) {
  if (w * 2.2 < part.w && w < 900 && mk) {
    const c2 = mk(Math.ceil(w * 2), Math.ceil(h * 2));
    drawPart(c2.getContext('2d'), part, 0, 0, c2.width, c2.height, fit);
    g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c2, x, y, w, h); g.restore();
  } else drawPart(g, part, x, y, w, h, fit);
}
