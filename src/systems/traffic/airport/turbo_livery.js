// העטיפה של "טורבו אוויר" (r5-econ, הנכס co_air) — שורה אחת באטלס של הצי (fleet.js), באותה פריסה כמו livery_q.paintRow:
// הגליל של הפיוזלאז׳ (‏u אף→זנב, ‏v מהשדרה דרך שמאל 0.25, הבטן 0.5 וימין 0.75), ארבעה ריבועי צבע (מנוע, זנב, גוף, בטן), וזנב שמאל וימין.
// הציור עצמו ב-shared/turbo_air.js — משותף למטוס של סרט הפתיחה. כאן רק המיפוי לאטלס (בלי חישוב לכל פיקסל).
import { rowV } from './livery_field.js';
import { AIR, paintHull, paintFin } from '../../../shared/turbo_air.js';

const FUS_L = 37.6, FUS_C = 12.4; // המידות של העטיפה (מ׳), כמו ב-livery_q.js

export function paintTurboRow(g, x, y, W, H, fusW, tailW) {
  const X = (u) => x + u * fusW, Y = (v) => y + rowV(v) * H;
  g.save();
  g.beginPath(); g.rect(x, y, W, H); g.clip();
  // px/m: לאורך הגוף, ולגובה — לפי המתיחה של ההיקף בצדדים. צד ימין מסובב ב-180° (הכיוון של הפיקסלים בצי)
  const sx = fusW / FUS_L, sy = (Y(0.3) - Y(0.2)) / (0.1 * FUS_C);
  g.save(); g.beginPath(); g.rect(x, y, fusW, H); g.clip();
  paintHull(g, { X, Y, side(k, u, v, draw) { g.save(); g.translate(X(u), Y(v)); if (k) g.rotate(Math.PI); g.scale(sx, sy); draw(); g.restore(); } });
  g.restore();
  // הריבועים: מנוע, זנב (כנפונים ומייצב), גוף, בטן
  const sw = W - fusW - 2 * tailW;
  [AIR.dark, AIR.body, AIR.body, AIR.belly].forEach((c, i) => { g.fillStyle = c; g.fillRect(x + fusW, y + (i * H) / 4, sw, H / 4); });
  // הסנפיר: s — לאורך מקדימה (0) לאחור (1); המשטח של צד שמאל ממופה מאחור לקדימה, והקצה למעלה בשורה
  for (const left of [true, false]) {
    const tx = x + W - (left ? 2 : 1) * tailW, T = (s, h) => [tx + (left ? 1 - s : s) * tailW, y + (1 - h) * H], box = [tx, y, tailW, H];
    g.save();
    g.beginPath(); g.rect(...box); g.clip();
    paintFin(g, { T, box, at(s, h, draw) { const q = T(s, h); g.save(); g.translate(q[0], q[1]); g.scale(-tailW / 7.6, H / 6.6); draw(); g.restore(); } });
    g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(...T(0.875, 0)); g.lineTo(...T(0.655, 1)); g.stroke(); // ציר ההגה
    g.restore();
  }
  g.restore();
}
