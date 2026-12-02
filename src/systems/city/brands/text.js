// ציור טקסט עברי (RTL) מותאם לרוחב — לתאי האטלס.
export const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';

export function fitFont(g, str, maxW, size, weight = 700, min = 9) {
  let s = size;
  for (;;) { g.font = `${weight} ${s}px ${FONT}`; if (s <= min || g.measureText(str).width <= maxW) break; s -= 1; }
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
