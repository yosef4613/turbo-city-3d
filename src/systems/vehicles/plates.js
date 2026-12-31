// כלי רכב — לוחיות רישוי ישראליות: אטלס אחד (CanvasTexture אחת) של 64 לוחיות בגריד 4×16, כל לוחית עם מספר אחר.
// צהוב מחזיר־אור, מספר שחור צר ו"מוטבע" (קצה בהיר למעלה, צל למטה) בפורמט ישראלי (123-45-678 או 12-345-67),
// מסגרת שחורה בולטת, פס כחול משמאל עם דגל קטן ו-IL.
// כל רכב מקבל תא אחר דרך uniform בחומר הפנסים שלו (הלוחית היא חלק מרשת הפנסים — בלי קריאת ציור נוספת).
import * as THREE from 'three';
import { turboMark, turboText } from '../../shared/turbo_mark.js';

// 16 שורות של לוחיות וכיתובים, מתחתיהן 4 שורות לשני שלטים גדולים (512×256) של צי טורבו, עוד 4 לשלטי האוטובוס העירוני, ו-8 לעסקי העיר
const BRAND_ROWS = 8;
export const PLATE_COLS = 4, PLATE_ROWS = 24 + BRAND_ROWS, PLATE_N = PLATE_COLS * 16 - 12;
// 12 התאים האחרונים: כיתובים לרכבי השירות (r4-gfx) — [טקסט, רקע, צבע]
export const DECALS = {
  police: ['משטרה', '#1f4fa8', '#ffffff'], taxi: ['מונית', '#17181a', '#ffc81a'], ambulance: ['אמבולנס', '#d02a2a', '#ffffff'], fire: ['כבאות והצלה', '#C41E1E', '#ffffff'],
  deliv: ['משלוחים', '#E06A1A', '#ffffff'], svc: ['שירות דרך', '#f5c400', '#16181b'], maint: ['תחזוקה', '#f4f6f8', '#c65a10'], sign: ['מונית', '#ffcf2a', '#141414'],
  fuel: ['דלק טורבו', '#0b2f63', '#ffffff'], flam: ['חומר דליק', '#d5201f', '#ffffff'], haul: ['הובלת רכב', '#15171b', '#ffc21a'], long: ['רכב ארוך', '#f2c21b', '#c0151b'], // משאיות כבדות (trim_trucks.js)
};
const BIG = ['turbo', 'turboRear']; // שלטים גדולים (שתי עמודות בתחתית האטלס)
// שלטי האוטובוס העירוני של טורבו (r5-econ, חברת האוטובוסים) — [x0, רוחב] בפיקסלים ברצועה התחתונה (1024×256): לוגו צד 11:4 ואחורי 5:4
const BUS_SIGN = { turboBus: [0, 704], turboBusRear: [704, 320] };
const DECAL_KEYS = Object.keys(DECALS);
// UV בתוך האטלס של כיתוב: u משמאל לימין (כמו שקוראים), v מלמטה למעלה
export function decalUV(name, u, v) {
  const bs = BUS_SIGN[name];
  if (bs) return [(bs[0] + 3 + u * (bs[1] - 6)) / (CW * PLATE_COLS), (BRAND_ROWS + (0.012 + v * 0.976) * 4) / PLATE_ROWS];
  const b = BIG.indexOf(name);
  if (b >= 0) return [(b + 0.006 + u * 0.988) / 2, (BRAND_ROWS + 4 + (0.012 + v * 0.976) * 4) / PLATE_ROWS];
  const i = PLATE_N + DECAL_KEYS.indexOf(name), col = i % PLATE_COLS, row = Math.floor(i / PLATE_COLS), e = 0.03;
  return [(col + e * 0.4 + u * (1 - e * 0.8)) / PLATE_COLS, 1 - (row + 1 - (e + v * (1 - 2 * e))) / PLATE_ROWS];
}
// ---- עסקים של העיר על ארגזי המשאיות (truck) ----
// שישה שלטים (512×170) בתחתית האטלס. בגאומטריה — קבוצה 11 עם ה-UV של השלט הראשון (brandUV), והחומר של כל רכב מזיז אותו לשלט
// שלו (brandShift, לפי אותו מספר שקובע את הלוחית). השמות — עסקים שקיימים בעיר. [שם, שורה שנייה, רקע, הדגשה, בהיר, ציור]
export const BRANDS = [
  ['מאפיית הגחלת', 'לחם וחלות, כל בוקר', '#4a1f10', '#ffb868', '#ffe6b8', 'loaf'],
  ['נגריית האלון', 'רהיטים בעבודת יד', '#23402c', '#d9a35c', '#f6ead2', 'chair'],
  ['תוצרת החווה', 'ירקות ופירות מהשדה', '#2f6b1f', '#ff9a3d', '#fbf6df', 'carrot'],
  ['ארגז הכלים', 'כלי עבודה וחומרי בניין', '#1e2d37', '#f0a40a', '#ffffff', 'bricks'],
  ['שיבולת', 'סופרמרקט · טרי מהשדה', '#f2b705', '#0f3a14', '#0f3a14', 'wheat'],
  ['גלידת הכפר', 'גלידה מחלב טרי', '#8f1e30', '#f4c7a0', '#fbeccf', 'cone'],
];
const BW = 512, BH = 170;
export const brandUV = (u, v) => [(3 + u * (BW - 6)) / (CW * PLATE_COLS), 1 - (24 * CH + 3 + (1 - v) * (BH - 6)) / (CH * PLATE_ROWS)];
export function brandShift(seed, out = new THREE.Vector2()) {
  const s = 'b' + String(seed == null ? '' : seed); let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; const k = (h >>> 0) % BRANDS.length;
  return out.set((k % 2) / 2, -Math.floor(k / 2) * BH / (CH * PLATE_ROWS));
}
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
  const sh = Math.max(1.4, h * 0.15);
  g.fillRect(x, y + h * 0.1, w, sh);
  g.fillRect(x, y + h * 0.9 - sh, w, sh);
  const cx = x + w / 2, cy = y + h / 2, r = h * 0.19;
  g.strokeStyle = '#0038b8';
  g.lineWidth = Math.max(0.9, h * 0.06);
  for (const a0 of [-Math.PI / 2, Math.PI / 2]) {
    g.beginPath();
    for (let k = 0; k < 3; k++) { const a = a0 + (k * Math.PI * 2) / 3; const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
    g.closePath();
    g.stroke();
  }
}

// טקסט "מוטבע": קצה עליון בהיר (אור מלמעלה), צל מתחת, ואז הדיו — כמו ספרות בולטות בלוחית מתכת
function emboss(g, text, x, y, ink, hi, lo) {
  g.fillStyle = hi;
  g.fillText(text, x - 0.5, y - 1.1);
  g.fillStyle = lo;
  g.fillText(text, x + 0.7, y + 1.3);
  g.fillStyle = ink;
  g.fillText(text, x, y);
}

const NARROW = '"Arial Narrow", "Roboto Condensed", "Liberation Sans Narrow", "Helvetica Neue", Arial, "Liberation Sans", Helvetica, sans-serif';

function drawPlate(g, ox, oy, text) {
  const m = 4; // שוליים בתוך התא — בלי זליגה בין לוחיות במיפמאפים
  const x = ox + m, y = oy + m, w = CW - m * 2, h = CH - m * 2;
  // הרקע מחוץ ללוחית — צהוב כהה (אם המיפמאפ "גונב" פיקסלים מהשוליים)
  g.fillStyle = '#b8901a';
  g.fillRect(ox, oy, CW, CH);
  // הלוחית: מסגרת בולטת (שחורה, עם קצה מואר למעלה) ורקע צהוב מחזיר־אור עם מעבר עדין
  g.fillStyle = '#121212';
  rrect(g, x, y, w, h, 6); g.fill();
  const bg = g.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#ffd426');
  bg.addColorStop(0.55, '#f8c81a');
  bg.addColorStop(1, '#e9b612');
  g.fillStyle = bg;
  rrect(g, x + 2.5, y + 2.5, w - 5, h - 5, 4.5); g.fill();
  // הקצה הפנימי של המסגרת: פס בהיר דק למעלה ומשמאל, כהה למטה ומימין (הטבעה)
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(255,246,190,0.55)';
  g.beginPath(); g.moveTo(x + 4, y + h - 4); g.lineTo(x + 4, y + 4); g.lineTo(x + w - 4, y + 4); g.stroke();
  g.strokeStyle = 'rgba(80,52,0,0.4)';
  g.beginPath(); g.moveTo(x + w - 4, y + 4); g.lineTo(x + w - 4, y + h - 4); g.lineTo(x + 4, y + h - 4); g.stroke();
  // הפס הכחול משמאל (בתוך המסגרת)
  const bw = Math.round(w * 0.13);
  g.save();
  rrect(g, x + 2.5, y + 2.5, w - 5, h - 5, 4.5); g.clip();
  const bb = g.createLinearGradient(0, y, 0, y + h);
  bb.addColorStop(0, '#2a5cc4');
  bb.addColorStop(1, '#173f9e');
  g.fillStyle = bb;
  g.fillRect(x + 2.5, y + 2.5, bw, h - 5);
  g.restore();
  const fw = bw - 8, fh = Math.round(fw * 0.72);
  flag(g, x + 2.5 + (bw - fw) / 2, y + 7, fw, fh);
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = 'bold 16px ' + NARROW;
  g.fillStyle = '#ffffff';
  g.fillText('IL', x + 2.5 + bw / 2, y + h - 7.5);
  // המספר: שחור, צר וגבוה (כמו הגופן של הלוחיות), מוטבע — מכווצים לרוחב שנשאר
  const tx0 = x + bw + 7, tw = w - bw - 14;
  g.font = 'bold 47px ' + NARROW;
  const mw = g.measureText(text).width;
  const sx = Math.min(0.92, tw / mw);
  g.save();
  g.translate(tx0 + tw / 2, y + h / 2 + 16.5);
  g.scale(sx, 1.0);
  emboss(g, text, 0, 0, '#141414', 'rgba(255,248,205,0.75)', 'rgba(70,45,0,0.42)');
  g.restore();
}

function drawDecal(g, ox, oy, [text, bg, ink]) {
  g.fillStyle = bg;
  g.fillRect(ox, oy, CW, CH);
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.direction = 'rtl';
  g.font = '900 54px "Arial Black", Heebo, Arial, "Liberation Sans", "DejaVu Sans", sans-serif';
  const k = Math.min(1.25, (CW - 20) / g.measureText(text).width);
  g.save(); g.translate(ox + CW / 2, oy + CH / 2 + 3); g.scale(k, 1); g.fillText(text, 0, 0); g.restore();
  g.direction = 'ltr';
}

// הלוגו של צוות טורבו: ברק בתוך מד סיבובים, והשם באותיות נטויות עם פסי מהירות
// איפה המילה "טורבו" בתוך התא 'turbo' (חלקים מהתא: שמאל, תחתית, רוחב, גובה). מי שמחליף את הלוגו מעדכן גם כאן — הטרקטור לוקח רק את המילה
export const TURBO_WORD = [0.07, 0.36, 0.615, 0.46];
function drawTurbo(g, ox, oy, rear) {
  const w = 512, h = 256;
  g.save();
  g.beginPath(); g.rect(ox, oy, w, h); g.clip();
  g.fillStyle = '#14161a'; g.fillRect(ox, oy, w, h);
  // פס אלכסוני צהוב בפינה
  g.fillStyle = '#ffc21a';
  g.beginPath(); g.moveTo(ox, oy + h); g.lineTo(ox + 96, oy + h); g.lineTo(ox, oy + h - 96); g.fill();
  g.beginPath(); g.moveTo(ox + w, oy); g.lineTo(ox + w - 96, oy); g.lineTo(ox + w, oy + 96); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  const big = (t, x, y, px, maxW, c) => turboText(g, t, x, y, px, maxW, c);
  if (rear) {
    turboMark(g, ox + w / 2, oy + 74, 52);
    big('טורבו', ox + w / 2, oy + 164, 82, 400, '#ffc21a');
    big('תיקון · גרירה · משלוחים', ox + w / 2, oy + 224, 32, 400, '#ffffff');
  } else {
    turboMark(g, ox + w - 88, oy + 112, 60);
    big('טורבו', ox + 190, oy + 104, 128, 280, '#ffc21a');
    big('צוות טורבו · שירות', ox + 214, oy + 206, 46, 330, '#ffffff');
  }
  g.restore();
}

// הציורים של העסקים: סביב (0, 0), בתוך עיגול ברדיוס ~60. c — הדגשה, l — בהיר, b — הרקע
const ICONS = {
  loaf(g, c, l, b) { // כיכר לחם עם שלושה חריצים, ואדים מעליה
    g.fillStyle = c; g.beginPath(); g.ellipse(0, 18, 58, 34, 0, 0, 7); g.fill();
    g.strokeStyle = b; g.lineWidth = 8; for (const x of [-26, 0, 26]) { g.beginPath(); g.moveTo(x - 8, 36); g.lineTo(x + 8, 0); g.stroke(); }
    g.strokeStyle = l; g.lineWidth = 6; for (const x of [-22, 4, 30]) { g.beginPath(); g.moveTo(x, -24); g.bezierCurveTo(x - 14, -36, x + 12, -44, x - 2, -58); g.stroke(); }
  },
  chair(g, c, l) { // כיסא עץ
    g.fillStyle = c; g.fillRect(-34, -58, 11, 116); g.fillRect(-34, 6, 68, 13); g.fillRect(24, 12, 11, 46);
    g.fillStyle = l; for (const y of [-52, -32, -12]) g.fillRect(-23, y, 30, 9);
  },
  carrot(g, c, l) { // גזר עם עלים
    g.save(); g.rotate(0.6); g.fillStyle = l; for (const a of [-0.5, 0, 0.5]) { g.save(); g.translate(0, -22); g.rotate(a); g.beginPath(); g.ellipse(0, -20, 8, 22, 0, 0, 7); g.fill(); g.restore(); }
    g.fillStyle = c; g.beginPath(); g.moveTo(-22, -20); g.quadraticCurveTo(0, -32, 22, -20); g.quadraticCurveTo(16, 24, 0, 62); g.quadraticCurveTo(-16, 24, -22, -20); g.fill();
    g.strokeStyle = 'rgba(80,40,0,0.45)'; g.lineWidth = 4; for (const [x, y, w] of [[-18, -4, 16], [2, 12, 12], [-10, 28, 10]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + 3); g.stroke(); } g.restore();
  },
  bricks(g, c, l) { // קיר לבנים בשורות מוסטות, וגג מעליו
    g.fillStyle = c; for (let r = 0; r < 3; r++) for (let k = -2; k < 3; k++) { const x0 = Math.max(-50, k * 36 + (r % 2 ? 0 : -18)), x1 = Math.min(50, k * 36 + (r % 2 ? 0 : -18) + 31); if (x1 - x0 > 6) g.fillRect(x0, -2 + r * 20, x1 - x0, 16); }
    g.strokeStyle = l; g.lineWidth = 10; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-58, -12); g.lineTo(0, -52); g.lineTo(58, -12); g.stroke();
  },
  wheat(g, c) { // שיבולת
    g.save(); g.rotate(0.25); g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 60); g.lineTo(0, -34); g.stroke(); g.fillStyle = c;
    for (let r = 0; r < 4; r++) for (const s of [-1, 1]) { g.save(); g.translate(s * 13, 14 - r * 20); g.rotate(s * 0.55); g.beginPath(); g.ellipse(0, 0, 8, 17, 0, 0, 7); g.fill(); g.restore(); }
    g.beginPath(); g.ellipse(0, -56, 8, 17, 0, 0, 7); g.fill(); g.restore();
  },
  cone(g, c, l, b) { // גביע ושני כדורים
    g.fillStyle = c; g.beginPath(); g.moveTo(-26, 4); g.lineTo(26, 4); g.lineTo(0, 62); g.fill();
    g.strokeStyle = b; g.lineWidth = 3; for (const x of [-12, 4]) { g.beginPath(); g.moveTo(x, 6); g.lineTo(x + 14, 30); g.stroke(); }
    g.fillStyle = l; g.beginPath(); g.arc(-13, -14, 23, 0, 7); g.arc(15, -14, 21, 0, 7); g.fill(); g.fillStyle = '#ff9fb0'; g.beginPath(); g.arc(1, -38, 21, 0, 7); g.fill();
  },
};
function drawBrand(g, ox, oy, [name, sub, bg, accent, light, icon]) {
  g.save(); g.beginPath(); g.rect(ox, oy, BW, BH); g.clip();
  g.fillStyle = bg; g.fillRect(ox, oy, BW, BH); // הרקע אחיד עד הקצה: הלוח על הארגז אלכסוני
  g.translate(ox, oy); g.scale(1, BH / 196); // הלוח על הארגז ביחס 2.6:1 — מכווצים מראש לגובה
  g.fillStyle = accent; g.fillRect(0, 184, BW, 12);
  g.save(); g.translate(414, 90); ICONS[icon](g, accent, light, bg); g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  const put = (t, y, px, w, c, f) => { g.font = f + ' ' + px + 'px "Arial Black", Heebo, Arial, "Liberation Sans", "DejaVu Sans", sans-serif'; const k = Math.min(1.1, w / g.measureText(t).width); g.save(); g.translate(203, y); g.scale(k, 1); g.fillStyle = c; g.fillText(t, 0, 0); g.restore(); };
  put(name, 74, 78, 276, light, '900'); put(sub, 142, 36, 268, accent === light ? light : accent, '700');
  g.restore();
}

// האוטובוס העירוני: שחור עם פסי מהירות צהובים, הסמל ו"טורבו" ענק — נקרא גם מהצד השני של השדרה
function drawBusSign(g, ox, oy, w, rear) {
  const h = 256;
  g.save();
  g.beginPath(); g.rect(ox, oy, w, h); g.clip();
  g.fillStyle = '#14161a'; g.fillRect(ox, oy, w, h);
  const big = (t, x, y, px, maxW, c) => turboText(g, t, x, y, px, maxW, c, 1.25);
  if (rear) {
    turboMark(g, ox + w / 2, oy + 78, 56);
    big('טורבו', ox + w / 2, oy + 194, 96, 290, '#ffc21a');
  } else {
    g.fillStyle = '#ffc21a';
    for (const [x, d] of [[0, 34], [48, 16], [78, 8]]) { g.beginPath(); g.moveTo(ox + x, oy + h); g.lineTo(ox + x + d, oy + h); g.lineTo(ox + x + d + 70, oy); g.lineTo(ox + x + 70, oy); g.fill(); }
    turboMark(g, ox + w - 112, oy + 128, 84);
    big('טורבו', ox + 330, oy + 104, 168, 340, '#ffc21a');
    big('אוטובוסי העיר', ox + 312, oy + 214, 50, 330, '#ffffff');
  }
  g.restore();
}

export function plateAtlas() {
  if (atlas) return atlas;
  const cv = document.createElement('canvas');
  cv.width = CW * PLATE_COLS;
  cv.height = CH * PLATE_ROWS;
  const g = cv.getContext('2d');
  for (let i = 0; i < PLATE_N; i++) drawPlate(g, (i % PLATE_COLS) * CW, Math.floor(i / PLATE_COLS) * CH, plateText(i));
  DECAL_KEYS.forEach((k, j) => { const i = PLATE_N + j; drawDecal(g, (i % PLATE_COLS) * CW, Math.floor(i / PLATE_COLS) * CH, DECALS[k]); });
  drawTurbo(g, 0, CH * 16, false);
  drawTurbo(g, 512, CH * 16, true);
  for (const k in BUS_SIGN) drawBusSign(g, BUS_SIGN[k][0], CH * 20, BUS_SIGN[k][1], k === 'turboBusRear');
  BRANDS.forEach((b, k) => drawBrand(g, (k % 2) * BW, CH * 24 + Math.floor(k / 2) * BH, b));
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
// לוחית אישית (המוסך): טקסטורה קטנה משלה (256×64) — האטלס המשותף לא מצויר ולא נטען מחדש. עד 8 בזיכרון
const mine = new Map();
export function personalPlate(text) {
  let t = mine.get(text); if (t) { mine.delete(text); mine.set(text, t); return t; }
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; drawPlate(cv.getContext('2d'), 0, 0, text);
  t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (mine.size >= 8) { const [k, o] = mine.entries().next().value; mine.delete(k); o.dispose(); } // הישנה עולה שוב לכרטיס אם עוד משתמשים בה
  mine.set(text, t); return t;
}
// (r8-bikes) כלי חונה: הלוחית שמצוירת על התפאורה היא זו שנשארת אחרי שלוקחים אותו. PARK_PLATES התאים הראשונים מועתקים לאטלס של
// התפאורה (city/props.js), ו-parkPlate(i) — "מספר" (opts.plate) שנותן בדיוק את התא ה-i
export const PARK_PLATES = 32;
// הפיקסל העליון של שורות הכיתובים והשלטים (עד שורה 20), והגובה של כל האטלס — לפיהם מעתיקים לאטלס של התפאורה (props.js, parked_kinds.js)
export const DECAL_Y = Math.floor(PLATE_N / PLATE_COLS) * 64, DECAL_H = 20 * 64 - DECAL_Y, PLATE_PX = PLATE_ROWS * 64;
const PARK_SEED = [];
export function parkPlate(i) {
  for (let n = 0; PARK_SEED.length < PARK_PLATES || PARK_SEED.includes(undefined); n++) {
    const s = 'pk' + n; plateCell(s, _pc);
    const k = Math.round(_pc.x * PLATE_COLS) + Math.round((1 - _pc.y) * PLATE_ROWS - 1) * PLATE_COLS;
    if (k < PARK_PLATES && PARK_SEED[k] === undefined) PARK_SEED[k] = s;
    if (n > 5000) break;
  }
  return PARK_SEED[i % PARK_PLATES];
}
const _pc = new THREE.Vector2();
export const PLATE_CELL = new THREE.Vector2(1 / PLATE_COLS, 1 / PLATE_ROWS);
