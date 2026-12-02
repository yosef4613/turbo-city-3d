// ציור טקסט עברי (RTL) מותאם לרוחב — לתאי האטלס.
export const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';

// גודל הגופן המרבי (עד size) שבו הטקסט נכנס ב-maxW. סבב 4 (מהירות): הרוחב כמעט ליניארי בגודל — מדידה אחת וקפיצה
// ישר לגודל המתאים (ועוד 1–2 צעדים לתיקון), במקום לרדת פיקסל אחר פיקסל (עשרות החלפות גופן ומדידות לשם ארוך)
// רוחב טקסט לפי גופן+מחרוזת — שמור (אחרי כל קפיצת מצלמה אטלס המותגים מצייר שוב את אותם שלטים; measureText על
// עברית עם צורות — עד ~15 מ"ש בקפיצה, נמדד בנמל). מוגבל ל-4000 רשומות
const MW = new Map();
function width(g, str) {
  const k = g.font + '|' + str;
  let w = MW.get(k);
  if (w === undefined) { w = g.measureText(str).width; if (MW.size > 4000) MW.clear(); MW.set(k, w); }
  return w;
}
export function fitFont(g, str, maxW, size, weight = 700, min = 9) {
  let s = size;
  g.font = `${weight} ${s}px ${FONT}`;
  const w = width(g, str);
  if (w <= maxW || s <= min) return s;
  s = Math.max(min, Math.min(size - 1, Math.floor((size * maxW) / w)));
  for (;;) { g.font = `${weight} ${s}px ${FONT}`; if (s <= min || width(g, str) <= maxW) break; s -= 1; }
  return s;
}
export function say(g, str, x, y, maxW, size, color, align = 'center', weight = 700) {
  g.save(); g.direction = 'rtl'; g.textAlign = align; g.textBaseline = 'middle';
  fitFont(g, str, maxW, size, weight); g.fillStyle = color; g.fillText(str, x, y); g.restore();
}
export function rrect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
/** צבע כהה/בהיר לטקסט על רקע */
export function ink(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#15181c' : '#ffffff';
}
