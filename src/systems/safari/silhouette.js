// צללית של חיה — לשלטים של הספארי, לרשימה בטלפון ולכרטיסים בקיוסק. נגזרת מהדגם עצמו, בלי ציור נפרד לכל מין.
import { farShape } from '../animals/kit.js';
import { WILD } from '../animals/wild_table.js';

// ---------- צללית של חיה מהצד: המשולשים של הדגם הרחוק, מצוירים על הקנבס ----------
const SHAPE = new Map();
function shape(kind) {
  let q = SHAPE.get(kind); if (q) return q;
  const g = farShape(WILD[kind].make); q = measure(g.attributes.position.array, g.index.array); g.dispose(); SHAPE.set(kind, q); return q;
}
function measure(P, I) {
  let z0 = 9, z1 = -9, y1 = 0;
  for (let i = 0; i < P.length; i += 3) { z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); y1 = Math.max(y1, P[i + 1]); }
  return { P: P.slice(), I: I.slice(), z0, z1, y1 };
}
/** הדגם הדק כבר נבנה (herds.js, ב-Worker) — לא בונים אותו שוב בשביל הצללית */
export function prime(kind, g) { if (!SHAPE.has(kind)) SHAPE.set(kind, measure(g.attributes.position.array, g.index.array)); }
/** מצייר את הצללית בתוך התיבה, עומדת על התחתית; flip — מביטה שמאלה */
export function beast(g, kind, x, y, w, h, color, flip = false) {
  const { P, I, z0, z1, y1 } = shape(kind), s = Math.min(w / (z1 - z0), h / y1), ox = x + (w - (z1 - z0) * s) / 2, X = (i) => (flip ? ox + (z1 - P[i * 3 + 2]) * s : ox + (P[i * 3 + 2] - z0) * s), Y = (i) => y + h - P[i * 3 + 1] * s;
  g.fillStyle = color; g.strokeStyle = color; g.lineWidth = 0.7; g.beginPath();
  for (let i = 0; i < I.length; i += 3) { let [a, b, c] = [I[i], I[i + 1], I[i + 2]]; if ((X(b) - X(a)) * (Y(c) - Y(a)) - (Y(b) - Y(a)) * (X(c) - X(a)) < 0) [b, c] = [c, b]; g.moveTo(X(a), Y(a)); g.lineTo(X(b), Y(b)); g.lineTo(X(c), Y(c)); g.closePath(); } // כל המשולשים באותו כיוון — אחרת הקדמי והאחורי מבטלים זה את זה
  g.fill('nonzero'); g.stroke();
}
