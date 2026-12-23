// העטיפה של "טורבו אוויר" (r5-econ, הנכס co_air) — שורה אחת באטלס של הצי (fleet.js), באותה פריסה כמו livery_q.paintRow:
// הגליל של הפיוזלאז׳ (‏u אף→זנב, ‏v מהשדרה דרך שמאל 0.25, הבטן 0.5 וימין 0.75), ארבעה ריבועי צבע (מנוע, זנב, גוף, בטן), וזנב שמאל וימין.
// גוף צהוב, בטן כהה שעולה אל הזנב, פס לבן דק ביניהן, "טורבו" גדול על הצד, וזנב כהה עם הסמל. הכול בקנבס (בלי חישוב לכל פיקסל).
import { rowV } from './livery_field.js';
import { TURBO, turboMark, turboText } from '../../../shared/turbo_mark.js';

const FUS_L = 37.6, FUS_C = 12.4; // המידות של העטיפה (מ׳), כמו ב-livery_q.js

export function paintTurboRow(g, x, y, W, H, fusW, tailW) {
  const X = (u) => x + u * fusW, Yv = (v) => y + rowV(v) * H;
  g.save();
  g.beginPath(); g.rect(x, y, W, H); g.clip();
  g.fillStyle = TURBO.yellow; g.fillRect(x, y, fusW, H);
  // הבטן: v0(u) — הגובה שבו היא מתחילה בצד שמאל (ימין — מראה). ישרה עד מאחורי הכנף, ואז עולה עד השדרה לפני הזנב
  const v0 = (u) => { const t = Math.max(0, Math.min(1, (u - 0.64) / 0.22)); return 0.335 - (0.335 + 0.06) * t * t * (3 - 2 * t); };
  const belly = (d, c) => {
    g.fillStyle = c;
    g.beginPath();
    for (let i = 0; i <= 60; i++) g.lineTo(X(i / 60), Yv(Math.max(-0.05, v0(i / 60) - d)));
    for (let i = 60; i >= 0; i--) g.lineTo(X(i / 60), Yv(Math.min(1.05, 1 - v0(i / 60) + d)));
    g.fill();
  };
  belly(0.03, TURBO.white); belly(0.014, TURBO.dark);
  // השם והסמל: צד שמאל ישר, צד ימין מסובב ב-180° (הכיוון של הפיקסלים בצי). px/m לגובה — לפי המתיחה של ההיקף בצדדים
  const sx = fusW / FUS_L, sy = (Yv(0.3) - Yv(0.2)) / (0.1 * FUS_C);
  for (const s of [0, 1]) {
    g.save();
    g.translate(X(0.305), Yv(s ? 0.752 : 0.248)); if (s) g.rotate(Math.PI);
    g.scale(sx, sy); // מכאן במטרים
    turboText(g, 'טורבו', s ? -1.3 : 1.3, 0.12, 2.5, 8.2, TURBO.dark, 1.5);
    g.restore();
    g.save();
    g.translate(X(0.135), Yv(s ? 0.752 : 0.248)); if (s) g.rotate(Math.PI);
    g.scale(sx, sy); turboMark(g, 0, 0, 0.92, TURBO.dark, TURBO.dark); g.restore();
  }
  // הריבועים: מנוע, זנב (כנפונים ומייצב), גוף, בטן
  const sw = W - fusW - 2 * tailW;
  [TURBO.dark, TURBO.yellow, TURBO.yellow, TURBO.dark].forEach((c, i) => { g.fillStyle = c; g.fillRect(x + fusW, y + (i * H) / 4, sw, H / 4); });
  // הזנב: כהה, פס צהוב בשורש ובקצה, והסמל. s — לאורך הסנפיר מקדימה (0) לאחור (1); המשטח של צד שמאל ממופה מאחור לקדימה
  for (const left of [true, false]) {
    const tx = x + W - (left ? 2 : 1) * tailW, S = (s) => tx + (left ? 1 - s : s) * tailW, poly = (c, p) => { g.fillStyle = c; g.beginPath(); for (const [s, h] of p) g.lineTo(S(s), y + h * H); g.fill(); };
    g.save();
    g.beginPath(); g.rect(tx, y, tailW, H); g.clip();
    g.fillStyle = TURBO.dark; g.fillRect(tx, y, tailW, H);
    poly(TURBO.yellow, [[0, 0], [1, 0], [1, 0.1], [0, 0.1]]);
    poly(TURBO.yellow, [[0, 0.94], [1, 0.8], [1, 0.9], [0, 1.04]]);
    g.save(); g.translate(S(0.62), y + 0.46 * H); g.scale(-tailW / 7.6, H / 6.6); turboMark(g, 0, 0, 1.45); g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(S(0.875), y); g.lineTo(S(0.655), y + H); g.stroke(); // ציר ההגה
    g.restore();
  }
  g.restore();
}
