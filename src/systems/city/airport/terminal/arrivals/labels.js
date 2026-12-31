// הטרמינל מבפנים — שלב 2: אטלס השלטים של צד הנחיתה (קנבס, בלי תמונות). התאים נבנים לפי רשימת השלטים שהגאומטריה ביקשה:
//   ops:<id>   — שלט מהקטלוג של המשחק הקודם (ops.js), בנוסח של הקטלוג; כשהנוסח מזכיר שערים של המשחק הישן (P1–P6) — מותאם
//                לשערים של העיר החדשה (1–8), ראו ADAPT
//   opsx:<…>   — אותו סגנון לשערים/סרטים שלא היו בקטלוג (שער 7–8, סרט 2–3)
//   arr-…, bc-…, greet-N — שלטים חדשים של צד הנחיתה (ברוכים הבאים, ביקורת גבולות, מכס, קפה, לוח התדריך, שלטי מקבלי הפנים)
// גודל כל תא — לפי היחס של השלט הראשון שמשתמש בו (בלי עיוות).
import * as THREE from 'three';
import { OPS_CATALOG, opsById, drawOpsSign } from './ops.js';
import { GREET_SIGNS } from './plan.js';
import { cityArt } from '../cityart.js';

const FONT = '"Heebo","Assistant","Rubik","Arial Hebrew","Noto Sans Hebrew",Arial,sans-serif';
// נוסחים מותאמים (המקור בקטלוג נשאר כמו שהוא; כאן רק מה שכתוב על השלט ב-3D)
export const ADAPT = {
  'S15J-WAY-02': 'צ׳ק-אין A · מקור השמש · אורליה', 'S15J-WAY-03': 'צ׳ק-אין B · קו הרקיע · חוף האלמוגים', 'S15J-WAY-04': 'צ׳ק-אין C · רוח הגאות · זברנו',
  'S15J-WAY-06': 'בידוק ביטחוני · שערים 1–8 ↑', 'S15J-WAY-19': 'צ׳ק-אין A–C · מסירת מזוודות ↑', 'S15J-WAY-20': 'שערים 1–4 ←  ·  5–8 →',
  'S15J-WAY-21': 'שערים 5–8 · מזנונים →', 'S15J-WAY-22': 'מזנונים · חנויות · שער 8 →', 'S15J-WAY-23': 'מסועי המזוודות 1 · 2 · 3',
  'S15-PLATE-GATE-WING': 'אגף השערים 1–8',
  'S15GR-BRIDGE-01': 'שער 1', 'S15GR-BRIDGE-02': 'שער 2', 'S15GR-BRIDGE-03': 'שער 3', 'S15GR-BRIDGE-04': 'שער 4', 'S15GR-BRIDGE-05': 'שער 5', 'S15GR-BRIDGE-06': 'שער 6',
  'S15J-FIDS-02': 'שער 1', 'S15J-FIDS-03': 'שער 2', 'S15J-FIDS-04': 'שער 3', 'S15J-FIDS-05': 'שער 4', 'S15J-FIDS-06': 'שער 5',
};

function fit(g, s, maxW, size, weight = 700) { let z = size; do { g.font = `${weight} ${z}px ${FONT}`; if (g.measureText(s).width <= maxW) break; z -= 2; } while (z > 8); return z; }
function text(g, s, x, y, maxW, size, color, align = 'center', weight = 700, dir = 'rtl') {
  g.save(); g.direction = dir; g.textAlign = align; g.textBaseline = 'middle'; fit(g, s, maxW, size, weight); g.fillStyle = color; g.fillText(s, x, y); g.restore();
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function way(g, x, y, w, h, main, sub, bg = '#13294b', ink = '#ffffff', subInk = '#f2c230') {
  g.fillStyle = '#0b0d10'; g.fillRect(x, y, w, h);
  rr(g, x + 3, y + 3, w - 6, h - 6, Math.min(10, h * 0.1)); g.fillStyle = bg; g.fill();
  if (sub) { text(g, main, x + w / 2, y + h * 0.4, w - h * 0.4, h * 0.42, ink); text(g, sub, x + w / 2, y + h * 0.78, w - h * 0.4, h * 0.2, subInk, 'center', 600, 'ltr'); }
  else text(g, main, x + w / 2, y + h / 2 + 2, w - h * 0.3, h * 0.56, ink);
}

// ציור תא לפי שמו
function drawCell(name, g, x, y, w, h) {
  if (name.startsWith('ops:')) { const id = name.slice(4), r = opsById(id); if (r) drawOpsSign(g, r, x, y, w, h, ADAPT[id] || null); return; }
  if (name.startsWith('opsx:bridge-')) { drawOpsSign(g, opsById('S15GR-BRIDGE-01'), x, y, w, h, 'שער ' + name.slice(12)); return; }
  if (name.startsWith('opsx:belt-')) { drawOpsSign(g, opsById('S15J-FIDS-07'), x, y, w, h, 'סרט ' + name.slice(10)); return; }
  if (name.startsWith('greet-')) {
    const s = GREET_SIGNS[Number(name.slice(6)) % GREET_SIGNS.length];
    g.fillStyle = '#fbf6ea'; g.fillRect(x, y, w, h);
    g.fillStyle = '#1f5aa6'; g.fillRect(x, y + 6, w, 8); g.fillRect(x, y + h - 14, w, 8);       // הפסים הכחולים של הקוד הישן
    text(g, s, x + w / 2, y + h / 2 + 2, w - 24, h * 0.36, '#1d2733', 'center', 800);
    return;
  }
  const n = name;
  if (n.startsWith('pic-')) { cityArt(n.split('-')[1], g, x, y, w, h); return; }
  if (n.startsWith('arr-num-')) { g.fillStyle = '#f2c230'; g.fillRect(x, y, w, h); text(g, n.slice(8), x + w / 2, y + h * 0.5, w, h * 0.92, '#14202c', 'center', 800); return; }
  if (n === 'bc-main') { way(g, x, y, w, h, 'ביקורת גבולות · דרכונים     PASSPORT CONTROL', null, '#14324a', '#ffffff'); return; }
  if (n === 'arr-flowers') { way(g, x, y, w, h, 'פרחים לקבלת הפנים', null, '#2a5a3a'); return; }
  if (n === 'arr-clocks') { // שעוני עולם: העיר ועוד שלושה יעדים
    g.fillStyle = '#10161e'; g.fillRect(x, y, w, h);
    [['טורבו סיטי', 10, 10], ['לונדון', 8, 10], ['אתונה', 10, 10], ['וינה', 9, 10]].forEach(([c, hh, mm], i) => { const cx = x + w * (0.93 - i * 0.25), cy = y + h / 2, q = h * 0.4; g.fillStyle = '#f6f1e4'; g.beginPath(); g.arc(cx, cy, q, 0, 7); g.fill(); g.strokeStyle = '#c9a24a'; g.lineWidth = h * 0.05; g.stroke(); g.strokeStyle = '#1b2430'; for (let k = 0; k < 12; k++) { const a = k * 0.5236; g.lineWidth = h * 0.018; g.beginPath(); g.moveTo(cx + Math.cos(a) * q * 0.78, cy + Math.sin(a) * q * 0.78); g.lineTo(cx + Math.cos(a) * q * 0.9, cy + Math.sin(a) * q * 0.9); g.stroke(); } for (const [a, l, t] of [[(hh + mm / 60) * 0.5236, 0.5, 0.05], [mm * 0.10472, 0.75, 0.03]]) { g.lineWidth = h * t; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a) * q * l, cy - Math.cos(a) * q * l); g.stroke(); } text(g, c, cx - q - h * 0.12, cy, w * 0.25 - q * 2 - h * 0.2, h * 0.24, '#f3f7fa', 'right', 700); });
    return;
  }
  if (n === 'arr-notice') { // לוח מודעות משעם: פתקים, לוח משמרות, תמונה
    g.fillStyle = '#b98d5c'; g.fillRect(x, y, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? 'rgba(90,60,30,.25)' : 'rgba(240,210,160,.3)'; g.fillRect(x + (i * 97.3) % w, y + (i * 53.7) % h, 3, 2); }
    const note = (a, b, c, d, bg, t, rows) => { g.save(); g.translate(x + w * a, y + h * b); g.rotate(((a * 37) % 1 - 0.5) * 0.09); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(3, 4, w * c, h * d); g.fillStyle = bg; g.fillRect(0, 0, w * c, h * d); g.fillStyle = '#c2333a'; g.beginPath(); g.arc(w * c / 2, 6, 4, 0, 7); g.fill(); text(g, t, w * c - 8, h * 0.09, w * c - 16, h * 0.09, '#1d2733', 'right', 800); g.fillStyle = 'rgba(40,50,60,.55)'; for (let i = 0; i < rows; i++) g.fillRect(8, h * (0.17 + i * 0.055), (w * c - 16) * (0.6 + ((i * 37) % 10) / 25), 2.5); g.restore(); };
    note(0.62, 0.07, 0.34, 0.84, '#fdfbf2', 'לוח משמרות', 11); note(0.37, 0.08, 0.22, 0.4, '#fff1a8', 'בדיקת בטיחות', 3); note(0.37, 0.54, 0.22, 0.38, '#cfe6f2', 'מנחה 13:30', 3); note(0.04, 0.55, 0.3, 0.37, '#f6d6c4', 'מזל טוב לצוות!', 3); g.save(); g.beginPath(); g.rect(x + w * 0.04, y + h * 0.08, w * 0.3, h * 0.4); g.clip(); cityArt('sunset', g, x + w * 0.04, y + h * 0.08, w * 0.3, h * 0.4, false); g.restore();
    return;
  }
  if (n === 'arr-welcome') {
    g.fillStyle = '#0d2f37'; g.fillRect(x, y, w, h); g.fillStyle = '#d4b376'; g.fillRect(x + 24, y + h - 20, w - 48, 6);
    text(g, 'ברוכים הבאים לטורבו סיטי', x + w / 2, y + h * 0.4, w - 80, h * 0.42, '#f3f7fa', 'center', 800);
    text(g, 'WELCOME TO TURBO CITY · נחיתות ← ביקורת גבולות ← כבודה ← מכס', x + w / 2, y + h * 0.76, w - 80, h * 0.16, '#d4b376', 'center', 600);
    return;
  }
  if (/^bc-\d$/.test(n)) { way(g, x, y, w, h, 'דרכונים · ' + n.slice(3), null, '#24384f'); return; }
  if (n === 'bc-crew') { way(g, x, y, w, h, 'צוות אוויר · 1', null, '#7a4f9e'); return; }
  if (n === 'bc-egates') { way(g, x, y, w, h, 'שערים אוטומטיים · דרכון ביומטרי', 'E-GATES', '#1e7a34'); return; }
  if (n === 'arr-trolley') { way(g, x, y, w, h, 'עגלות · חינם', null, '#c8282c'); return; }
  if (n.startsWith('arr-beltno-')) { way(g, x, y, w, h, 'סרט ' + n.slice(11), null, '#14324a', '#f2c230'); return; }
  if (n === 'arr-customs') { way(g, x, y, w, h, 'מכס', 'CUSTOMS · ירוק — אין מה להצהיר · אדום — יש מה להצהיר', '#0e2a1c', '#ffffff', '#b8e0c4'); return; }
  if (n === 'arr-exitdoor') { way(g, x, y, w, h, 'יציאה · מקבלי פנים', null, '#13294b', '#f2c230'); return; }
  if (n === 'arr-atm') { way(g, x, y, w, h, '₪ כספומט', null, '#2e5c8a'); return; }
  if (n === 'arr-cafe') {
    g.fillStyle = '#2a1a10'; g.fillRect(x, y, w, h); g.fillStyle = '#c49a6c'; g.fillRect(x + 10, y + h - 14, w - 20, 4);
    text(g, 'קפה הנחיתות', x + w / 2, y + h * 0.42, w - 40, h * 0.46, '#f5e6c8', 'center', 800);
    text(g, 'קפה הפוך ₪12 · מאפין ₪13 · כריך ₪26', x + w / 2, y + h * 0.78, w - 40, h * 0.17, '#e0c9a0', 'center', 600);
    return;
  }
  if (n === 'arr-door-crew') { way(g, x, y, w, h, 'חדר צוות · תדריך', null, '#c8282c'); return; }
  if (n === 'arr-door-staff') { way(g, x, y, w, h, 'חדר עובדים', null, '#c8282c'); return; }
  if (n === 'wc') { way(g, x, y, w, h, 'שירותים', 'TOILETS'); return; }
  if (n === 'arr-crewmap') {
    // לוח התדריך: מפת נתיבים מצוירת (12 הערים של הלוח) ותחזית
    g.fillStyle = '#0a1622'; g.fillRect(x, y, w, h);
    g.fillStyle = '#12304a'; for (let i = 0; i < 6; i++) { rr(g, x + 40 + i * 70, y + 40 + (i % 3) * 30, 160, 90, 40); g.fill(); }
    const pts = [['טורבו סיטי', 0.82, 0.62], ['אתונה', 0.55, 0.55], ['רומא', 0.42, 0.42], ['פריז', 0.28, 0.25], ['לונדון', 0.2, 0.15], ['לרנקה', 0.68, 0.5], ['אילת', 0.85, 0.85], ['וינה', 0.45, 0.25], ['מדריד', 0.12, 0.45]];
    const cx = x + w * pts[0][1] * 0.62, cy = y + h * pts[0][2];
    g.strokeStyle = '#ffd25a'; g.lineWidth = 2; g.setLineDash([6, 5]);
    for (const p of pts.slice(1)) { g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo((cx + x + w * p[1] * 0.62) / 2, y + h * 0.1, x + w * p[1] * 0.62, y + h * p[2]); g.stroke(); }
    g.setLineDash([]);
    for (const p of pts) { const px = x + w * p[1] * 0.62, py = y + h * p[2]; g.fillStyle = p === pts[0] ? '#ff7a5c' : '#8fd0ff'; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill(); text(g, p[0], px, py - 16, 120, 16, '#dfe8f1', 'center', 600); }
    g.fillStyle = '#10202e'; g.fillRect(x + w * 0.66, y + 12, w * 0.32, h - 24);
    const lines = ['מזג אוויר: נאה · רוח 8 קשר', 'ראות: 10 ק"מ ומעלה', 'מסלול פעיל: 09', 'NOTAM: עבודות בשולי מסלול ההסעה', 'תדריך לפני כל טיסה — 45 דקות'];
    lines.forEach((s, i) => text(g, s, x + w * 0.97, y + 40 + i * (h - 60) / 5, w * 0.3, 18, i ? '#cfd8e0' : '#ffd25a', 'right', 600));
    return;
  }
  way(g, x, y, w, h, n, null);
}

/** arrivalsLabelSteps(signs) → { tex, uvOf(name), dispose() } — אטלס ברוחב 2048 לפי התאים שבשימוש (+ שלטי מקבלי הפנים). בצעדים: כל שלט — צעד */
export function* arrivalsLabelSteps(signs) {
  const want = new Map();
  for (const s of signs) if (!want.has(s.cell)) want.set(s.cell, s.w / s.h);
  want.forEach((v, k) => { if (k.startsWith('pic-')) want.set(k, 2.55); });
  for (let i = 0; i < GREET_SIGNS.length; i++) want.set('greet-' + i, 0.7 / 0.42);
  const cells = [...want.entries()].map(([name, asp]) => {
    const hPx = name.startsWith('greet-') ? 80 : name.startsWith('pic-') ? 250 : name.startsWith('arr-num-') ? 130 : name === 'arr-notice' ? 320 : name === 'arr-clocks' ? 150 : name === 'arr-crewmap' ? 300 : name === 'arr-welcome' ? 180 : asp > 6 ? 84 : 110;
    return { name, w: Math.min(2040, Math.max(48, Math.round(hPx * asp))), h: hPx };
  });
  const W = 2048;
  let x = 0, y = 0, rowH = 0;
  for (const c of cells.slice().sort((a, b) => b.h - a.h)) {
    if (x + c.w > W) { x = 0; y += rowH + 4; rowH = 0; }
    c.rect = [x, y, c.w, c.h]; x += c.w + 4; rowH = Math.max(rowH, c.h);
  }
  const H = Math.min(4096, Math.ceil((y + rowH + 4) / 256) * 256);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#1b1e21'; g.fillRect(0, 0, W, H);
  yield;
  const rect = new Map();
  for (const c of cells) { rect.set(c.name, c.rect); g.save(); g.beginPath(); g.rect(...c.rect); g.clip(); drawCell(c.name, g, ...c.rect); g.restore(); yield; }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return {
    tex,
    cells: cells.length,
    uvOf(name) { const r = rect.get(name); if (!r) return null; return [r[0] / W, 1 - (r[1] + r[3]) / H, (r[0] + r[2]) / W, 1 - r[1] / H]; },
    dispose() { tex.dispose(); },
  };
}

/** כמה שלטים מהקטלוג מוצבים בטרמינל (לבדיקות ולדוח) */
export function opsPlaced(signs) {
  const ids = new Set();
  for (const s of signs) if (s.cell.startsWith('ops:')) ids.add(s.cell.slice(4));
  return { placed: [...ids], total: OPS_CATALOG.length };
}
