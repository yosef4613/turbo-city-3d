// כלי רכב — לוחיות רישוי ישראליות: אטלס אחד (CanvasTexture אחת) של 64 לוחיות בגריד 4×16, כל לוחית עם מספר אחר.
// צהוב, מספר שחור בפורמט ישראלי (123-45-678 או 12-345-67), פס כחול משמאל עם דגל קטן ו-IL.
// כל רכב מקבל תא אחר דרך uniform בחומר הפנסים שלו (הלוחית היא חלק מרשת הפנסים — בלי קריאת ציור נוספת).
import * as THREE from 'three';

export const PLATE_COLS = 4, PLATE_ROWS = 16, PLATE_N = PLATE_COLS * PLATE_ROWS;
const CW = 256, CH = 64; // תא אחד בפיקסלים (יחס ~4:1; הלוחית האמיתית 52×11 ס"מ — מתוח מעט לגובה כדי שיהיה קריא)

let atlas = null;

// מספר דטרמיניסטי לכל תא (אותו אטלס בכל ריצה)
function plateText(i) {
  let s = (i + 1) * 2654435761 >>> 0;
  const rnd = () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
  const d = (n) => { let t = ''; for (let k = 0; k < n; k++) t += Math.floor(rnd() * 10); return t; };
  // רוב הרכבים — 8 ספרות (מ-2017), חלק — 7 ספרות (ישנים)
  if (i % 4 === 3) return `${1 + Math.floor(rnd() * 9)}${d(1)}-${d(3)}-${d(2)}`;
  return `${1 + Math.floor(rnd() * 9)}${d(2)}-${d(2)}-${d(3)}`;
}

function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

// דגל ישראל קטן: לבן, שני פסים כחולים ומגן דוד
function flag(g, x, y, w, h) {
  g.fillStyle = '#ffffff';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#0038b8';
  const sh = Math.max(1.5, h * 0.14);
  g.fillRect(x, y + h * 0.1, w, sh);
  g.fillRect(x, y + h * 0.9 - sh, w, sh);
  const cx = x + w / 2, cy = y + h / 2, r = h * 0.2;
  g.strokeStyle = '#0038b8';
  g.lineWidth = Math.max(1, h * 0.06);
  for (const a0 of [-Math.PI / 2, Math.PI / 2]) {
    g.beginPath();
    for (let k = 0; k < 3; k++) { const a = a0 + (k * Math.PI * 2) / 3; const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
    g.closePath();
    g.stroke();
  }
}

function drawPlate(g, ox, oy, text) {
  const m = 4; // שוליים בתוך התא — בלי זליגה בין לוחיות במיפמאפים
  const x = ox + m, y = oy + m, w = CW - m * 2, h = CH - m * 2;
  // הרקע מחוץ ללוחית — צהוב כהה (אם המיפמאפ "גונב" פיקסלים מהשוליים)
  g.fillStyle = '#c9a020';
  g.fillRect(ox, oy, CW, CH);
  // מסגרת שחורה דקה ורקע צהוב
  g.fillStyle = '#151515';
  rrect(g, x, y, w, h, 6); g.fill();
  g.fillStyle = '#f7c81e';
  rrect(g, x + 2.5, y + 2.5, w - 5, h - 5, 4.5); g.fill();
  // הפס הכחול משמאל
  const bw = Math.round(w * 0.135);
  g.fillStyle = '#1446a8';
  g.save();
  rrect(g, x + 2.5, y + 2.5, w - 5, h - 5, 4.5); g.clip();
  g.fillRect(x + 2.5, y + 2.5, bw, h - 5);
  g.restore();
  const fw = bw - 9, fh = Math.round(fw * 0.72);
  flag(g, x + 2.5 + (bw - fw) / 2, y + 7, fw, fh);
  g.fillStyle = '#ffffff';
  g.font = 'bold 17px Arial, Helvetica, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText('IL', x + 2.5 + bw / 2, y + h - 6);
  // המספר: שחור, צר וגבוה (כמו הגופן של הלוחיות) — מכווצים לרוחב
  const tx0 = x + bw + 6, tw = w - bw - 12;
  g.fillStyle = '#111111';
  g.font = 'bold 44px "Arial Narrow", Arial, Helvetica, sans-serif';
  const mw = g.measureText(text).width;
  const sx = Math.min(1, tw / mw);
  g.save();
  g.translate(tx0 + tw / 2, y + h / 2 + 15);
  g.scale(sx, 1.05);
  g.textAlign = 'center';
  g.fillText(text, 0, 0);
  g.restore();
}

export function plateAtlas() {
  if (atlas) return atlas;
  const cv = document.createElement('canvas');
  cv.width = CW * PLATE_COLS;
  cv.height = CH * PLATE_ROWS;
  const g = cv.getContext('2d');
  for (let i = 0; i < PLATE_N; i++) drawPlate(g, (i % PLATE_COLS) * CW, Math.floor(i / PLATE_COLS) * CH, plateText(i));
  atlas = new THREE.CanvasTexture(cv);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  atlas.generateMipmaps = true;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  // CanvasTexture: flipY = true → v=0 בתחתית הקנבס. התא i: שורה מלמעלה → v מלמטה
  return atlas;
}

// התא של רכב (מזהה/מחרוזת לוחית → 0..63), כאופסט UV של הפינה השמאלית התחתונה
export function plateCell(seed, out = new THREE.Vector2()) {
  const s = String(seed == null ? '' : seed);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  const i = (h >>> 0) % PLATE_N;
  const col = i % PLATE_COLS, row = Math.floor(i / PLATE_COLS);
  return out.set(col / PLATE_COLS, 1 - (row + 1) / PLATE_ROWS);
}
export const PLATE_CELL = new THREE.Vector2(1 / PLATE_COLS, 1 / PLATE_ROWS);
