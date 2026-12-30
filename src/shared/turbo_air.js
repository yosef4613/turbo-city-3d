// העטיפה של "טורבו אוויר" — ציור אחד לכל המטוסים של החברה: הצי בשדה (traffic/airport/turbo_livery.js), המטוס של סרט הפתיחה
// (ui/opening/props.js), והלוגו שלה על שלטים ודלפקים. להחליף עיצוב = לערוך רק את הקובץ הזה (הצבעים, airLogo, paintHull, paintFin).
// הכול בקנבס. כל מטוס נותן "מפה" משלו אל הטקסטורה שלו, והציור כאן במטרים ובחלקי הגוף — ולכן אין כאן פיקסלים.
//   u — לאורך הגוף, 0 באף ו-1 בזנב. v — סביב הגוף, 0 בשדרה, 0.25 צד שמאל, 0.5 בטן, 0.75 צד ימין.
//   s — לאורך מיתר הסנפיר, 0 מקדימה ו-1 מאחור. h — גובה הסנפיר, 0 בשורש ו-1 בקצה.
import { TURBO, turboMark, turboText } from './turbo_mark.js';

export const AIR_NAME = 'טורבו אוויר';
export const AIR = { body: TURBO.yellow, dark: TURBO.dark, red: TURBO.red, white: TURBO.white, bright: TURBO.bright, belly: '#1d2026' };

/** החברה שהמטוסים, השער והדלפק שלה הופכים לטורבו אוויר אחרי הקנייה. own — מתעדכן ב-traffic/airport/index.js */
export const AIRCO = { id: 'confetti', own: false, code: 'TB' };
export const isOurs = (id) => AIRCO.own && id === AIRCO.id;
/** הלוגו בתוך תיבה של שלט (שערים, דלפקים) — רקע כהה עם פס צהוב */
export function airLogoBox(g, x, y, w, h) {
  g.fillStyle = AIR.dark; g.fillRect(x, y, w, h);
  g.fillStyle = AIR.body; g.fillRect(x, y + h * 0.93, w, h * 0.07);
  airLogo(g, x, y, w, h * 0.95);
}

const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** הגובה (v, בצד שמאל) שבו נגמר הצהוב ומתחיל הכהה: קו בטן נמוך, שעולה בקשת רחבה אל השדרה לפני הזנב */
const edge = (u) => 0.352 - 0.43 * ss(0.56, 0.86, u) - 0.012 * Math.sin(Math.PI * Math.min(1, u / 0.56));

/**
 * הגוף. m: { X(u), Y(v) — לקנבס ; side(k, u, v, draw) — מצייר במטרים סביב נקודה בצד (k=0 שמאל, 1 ימין), כמו שרואים מבחוץ }
 */
export function paintHull(g, m) {
  const { X, Y, side } = m, N = 72;
  const poly = (top, bot) => { g.beginPath(); for (let i = 0; i <= N; i++) g.lineTo(X(i / N), Y(top(i / N))); for (let i = N; i >= 0; i--) g.lineTo(X(i / N), Y(bot(i / N))); g.closePath(); g.fill(); };
  const fill = (c, d, e = null) => { // מהקו (d מעליו) ולמטה; e — עד איפה (פס), אחרת עד הצד השני
    g.fillStyle = c;
    const A = (u) => Math.max(-0.06, edge(u) - d);
    if (e == null) poly(A, (u) => 1 - A(u));
    else { const B = (u) => Math.max(-0.06, edge(u) - e); poly(A, B); poly((u) => 1 - A(u), (u) => 1 - B(u)); }
  };
  g.fillStyle = AIR.body; g.fillRect(Math.min(X(0), X(1)), Math.min(Y(0), Y(1)), Math.abs(X(1) - X(0)), Math.abs(Y(1) - Y(0)));
  fill(AIR.white, 0.05, 0.036); // פסי המהירות מעל הבטן: לבן, אדום — ואז הכהה
  fill(AIR.red, 0.03, 0.012);
  fill(AIR.belly, 0);
  for (const k of [0, 1]) {
    // "טורבו" גדול מעל החלונות ומתחתם, ו"אוויר" קטן אחריו (הקריאה מימין לשמאל: בצד ימין האף מימין, בצד שמאל — הזנב)
    side(k, 0.335, k ? 0.752 : 0.248, () => { turboText(g, 'טורבו', 0, 0.1, 2.5, 8.4, AIR.dark, 1.5); });
    side(k, k ? 0.505 : 0.165, k ? 0.812 : 0.188, () => { turboText(g, 'אוויר', 0, 0, 1.15, 3.3, AIR.dark, 1.3); });
    side(k, k ? 0.135 : 0.522, k ? 0.752 : 0.248, () => { turboMark(g, 0, 0, 0.95, AIR.dark, AIR.dark); });
  }
}

/** הסנפיר. T(s, h) → [x, y] בקנבס ; at(s, h, draw) — מצייר במטרים סביב נקודה (y למטה). box — [x, y, w, h] של האזור */
export function paintFin(g, { T, at, box }) {
  const poly = (c, p) => { g.fillStyle = c; g.beginPath(); for (const [s, h] of p) g.lineTo(...T(s, h)); g.closePath(); g.fill(); };
  g.fillStyle = AIR.dark; g.fillRect(...box);
  // פסי המהירות ממשיכים מהגוף: עולים מהשורש הקדמי אל הקצה האחורי
  poly(AIR.red, [[-0.2, -0.1], [-0.2, 0.04], [1.2, 0.2], [1.2, 0.06]]);
  poly(AIR.white, [[-0.2, 0.07], [-0.2, 0.1], [1.2, 0.26], [1.2, 0.23]]);
  poly(AIR.body, [[-0.2, 0.93], [1.2, 0.79], [1.2, 1.2], [-0.2, 1.2]]);
  at(0.56, 0.52, () => turboMark(g, 0, 0, 1.42, AIR.bright, AIR.white));
}

/** הלוגו לשלט או לדלפק: הסמל, ולידו השם. בתוך (x, y, w, h), על הרקע שכבר צויר. dark — על רקע כהה */
export function airLogo(g, x, y, w, h, { dark = true, sub = '' } = {}) {
  const r = Math.min(h * 0.36, w * 0.13), cx = x + w - r * 1.45, cy = y + h / 2, ink = dark ? AIR.white : AIR.dark;
  turboMark(g, cx, cy, r, dark ? AIR.bright : AIR.dark, ink);
  const tw = w - r * 3.3;
  turboText(g, AIR_NAME, x + r * 0.35 + tw / 2, cy - (sub ? h * 0.1 : 0) + h * 0.02, Math.min(h * 0.5, r * 1.5), tw, ink, 1);
  if (sub) { g.save(); g.font = `500 ${h * 0.17}px Heebo, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = dark ? AIR.bright : AIR.dark; g.fillText(sub, x + r * 0.35 + tw / 2, cy + h * 0.27); g.restore(); }
}
