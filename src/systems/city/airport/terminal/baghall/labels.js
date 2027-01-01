// השלטים של אולם המיון: אטלס אחד, 1024×1024. החלק הקבוע מצויר פעם אחת; התאים החיים (שלט לכל מפרץ, ולוח המיון) מצוירים על קנבס
// עזר קטן ועולים לבד (S.patch), ולכן הקנבס הגדול משתחרר מיד אחרי ההעלאה לכרטיס: הוא לא נשאר בזיכרון של המחשב.
import * as THREE from 'three';
import { text, rr, wayfind } from '../labels.js';
import { HUES } from './build.js';
import { BAYS } from '../../../../../shared/bag_hall.js';

const W = 1024, H = 1024, BW = 252, BH = 90, LW = 640, LH = 194;
const dark = (g, x, y, w, h, c = '#0d1a24') => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const way = (main, sub, icon, bg) => (g, x, y, w, h) => wayfind(g, x, y, w, h, main, sub, icon, 'right', bg);
const CELLS = [
  ['bh-from', 380, 80, way('מדלפקי הצ׳ק-אין', null, '←', '#14324a')], ['bh-sort', 520, 80, way('מסוע המיון · שערים 1–8', null, '⇄', '#14324a')],
  ['bh-xray', 272, 80, way('שיקוף', 'X-RAY', null, '#1f5f96')], ['bh-title', 560, 80, way('לוח המיון · עכשיו', null, '▤', '#3a4a22')],
  ['bh-store', 640, 80, way('אחסון מוקדם · טיסות של אחר כך', null, '▦', '#5a3a1a')], ['bh-inb', 700, 60, way('מזוודות מהמטוסים · אל סרטים 1–3 בנחיתות', null, '↓', '#1f4f3a')],
  ['bh-ramp', 440, 70, way('לרחבה ולמטוסים', null, '↑', '#14324a')],
  ['bh-safe', 1000, 66, (g, x, y, w, h) => { dark(g, x, y, w, h, '#a9781a'); text(g, 'הולכים רק בשביל הירוק · לרכבות יש זכות קדימה', x + w / 2, y + h / 2 + 2, w - 40, 40, '#14181c', 'center', 800); }],
  ['bh-notice', 250, 112, (g, x, y, w, h) => {
    dark(g, x, y, w, h, '#b98d5c'); const note = (a, b, c, d, bg, t, n) => { const X = x + w * a, Y = y + h * b, Q = w * c, R = h * d; g.fillStyle = bg; g.fillRect(X, Y, Q, R); text(g, t, X + Q - 5, Y + 11, Q - 8, 13, '#22303c'); g.fillStyle = 'rgba(40,50,60,.45)'; for (let i = 0; i < n; i++) g.fillRect(X + 6, Y + 22 + i * 8, Q * (0.9 - ((i * 7) % 4) * 0.08) - 6, 2.5); };
    note(0.56, 0.07, 0.4, 0.86, '#fdfbf2', 'משמרת בוקר', 8); note(0.3, 0.08, 0.23, 0.42, '#fff1a8', 'גב ישר!', 3); note(0.04, 0.1, 0.22, 0.5, '#cfe6f2', 'מנחה 13:30', 3); note(0.1, 0.62, 0.4, 0.3, '#f6d6c4', 'אבד כובע', 2);
  }],
  ['bh-volt', 90, 90, (g, x, y, w, h) => { dark(g, x, y, w, h, '#a2abb1'); g.beginPath(); g.moveTo(x + w / 2, y + 6); g.lineTo(x + w - 6, y + h - 10); g.lineTo(x + 6, y + h - 10); g.closePath(); g.fillStyle = '#f2c230'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#15181b'; g.stroke(); text(g, '⚡', x + w / 2, y + h * 0.58, 50, 42, '#15181b', 'center', 800); }],
  ['bh-speed', 90, 90, (g, x, y, w, h) => { dark(g, x, y, w, h, '#c9cbc6'); g.beginPath(); g.arc(x + w / 2, y + h / 2, 41, 0, 7); g.fillStyle = '#c8282c'; g.fill(); g.beginPath(); g.arc(x + w / 2, y + h / 2, 32, 0, 7); g.fillStyle = '#ffffff'; g.fill(); text(g, '15', x + w / 2, y + h / 2 + 2, 60, 40, '#15181b', 'center', 800); }],
  ...[1, 2, 3].map((n) => ['bh-dip-' + n, 130, 78, (g, x, y, w, h) => { dark(g, x, y, w, h, '#f2c230'); text(g, 'סרט ' + n, x + w / 2, y + h / 2 + 2, w - 12, 48, '#14181c', 'center', 800); }]),
];
const bayCell = (k) => [(k % 4) * (BW + 4), H - 3 * (BH + 4) + Math.floor(k / 4) * (BH + 4), BW, BH];
const BOARD = [0, H - 3 * (BH + 4) - LH - 6, LW, LH];

/** hallLabels(S) — צעדים. → { tex, uvOf, paintBay(k, info), paintBoard(rows, sum), dispose } */
export function* hallLabelSteps(S) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#10161b'; g.fillRect(0, 0, W, H);
  const rect = new Map(); let x = 0, y = 0, rh = 0;
  for (const [name, w, h, draw] of CELLS) { if (x + w > W) { x = 0; y += rh + 4; rh = 0; } rect.set(name, [x, y, w, h]); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); draw(g, x, y, w, h); g.restore(); x += w + 4; rh = Math.max(rh, h); }
  yield;
  BAYS.forEach((b) => rect.set('bay-' + b.k, bayCell(b.k))); rect.set('bh-board', BOARD);
  // הציור של תא חי — לתוך g במקום (ox, oy)
  const drawBay = (q, ox, oy, b, i) => {
    dark(q, ox, oy, BW, BH, '#0b1219'); q.fillStyle = HUES[b.k]; q.fillRect(ox + BW - 66, oy, 66, BH); const at = (i && i.name) || b.name; text(q, at.replace(/\s*\d+/g, ''), ox + BW - 33, oy + 20, 60, 20, '#ffffff', 'center', 700); text(q, at.replace(/\D/g, ''), ox + BW - 33, oy + 58, 60, 50, '#ffffff', 'center', 800);
    if (!i) { text(q, 'אין טיסה כרגע', ox + BW - 78, oy + BH / 2, 160, 24, '#7f8b96'); return; }
    text(q, i.city || 'טיסה', ox + BW - 78, oy + 22, 110, 28, '#f3f7fa'); text(q, i.code || '', ox + 10, oy + 22, 70, 22, '#ffc34d', 'left');
    const u = i.n ? i.done / i.n : 0; q.fillStyle = '#26323c'; q.fillRect(ox + 10, oy + 70, BW - 88, 10); q.fillStyle = u >= 1 ? '#57d27a' : '#ffc34d'; q.fillRect(ox + 10 + (BW - 88) * (1 - u), oy + 70, (BW - 88) * u, 10);
    text(q, i.out ? 'יצאה למטוס' : u >= 1 ? 'מוכנה לצאת' : 'נטענת', ox + BW - 78, oy + 52, 100, 19, u >= 1 ? '#57d27a' : '#c8d0da', 'right', 600); text(q, `${i.done}/${i.n}`, ox + 10, oy + 52, 80, 24, '#ffffff', 'left', 800);
  };
  const drawBoard = (q, ox, oy, rows, sum) => {
    dark(q, ox, oy, LW, LH, '#0b1219'); [['נמסרו', sum.delivered, '#8fd0ff'], ['מוינו', sum.sorted, '#ffc34d'], ['יצאו למטוסים', sum.left, '#57d27a']].forEach(([n, v, c], k) => { const X = ox + LW - 12 - k * 210; text(q, n, X, oy + 20, 196, 20, '#9fb7cc', 'right', 600); text(q, String(v), X, oy + 54, 196, 42, c, 'right', 800); });
    q.fillStyle = '#22303c'; q.fillRect(ox + 8, oy + 80, LW - 16, 2);
    if (!rows.length) text(q, 'אין מזוודות בדרך', ox + LW / 2, oy + 138, 400, 26, '#7f8b96', 'center');
    rows.slice(0, 6).forEach((r, k) => { const X = ox + LW - 12 - (k % 2) * 314, Y = oy + 102 + Math.floor(k / 2) * 34; q.fillStyle = HUES[r.k]; q.fillRect(X - 8, Y - 13, 8, 26); text(q, `${r.name} · ${r.city || ''}`, X - 16, Y, 186, 21, '#f3f7fa', 'right', 600); text(q, `${r.done}/${r.n}`, X - 290, Y, 80, 22, r.done >= r.n ? '#57d27a' : '#ffc34d', 'left', 800); });
  };
  for (const b of BAYS) drawBay(g, ...bayCell(b.k).slice(0, 2), b, null); drawBoard(g, BOARD[0], BOARD[1], [], { delivered: 0, sorted: 0, left: 0 });
  yield;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const mini = document.createElement('canvas'); mini.width = BW; mini.height = BH; const mg = mini.getContext('2d', { willReadFrequently: true });
  let big = null, freed = false; const keyB = BAYS.map(() => '-'); let keyL = '-';
  return {
    tex,
    uvOf(name) { const r = rect.get(name); return r ? [r[0] / W, 1 - (r[1] + r[3]) / H, (r[0] + r[2]) / W, 1 - r[1] / H] : null; },
    /** אחרי שהאטלס בכרטיס: הקנבס הגדול משתחרר. מכאן כל עדכון עולה מהקנבס הקטן */
    free() { if (freed) return; freed = true; cv.width = cv.height = 1; tex.source.data = { width: W, height: H }; tex.source.dataReady = false; },
    /** שלט המפרץ; מחזיר true אם צויר */
    paintBay(k, i) { const key = i ? [i.name, i.code, i.city, i.done, i.n, i.out].join() : ''; if (key === keyB[k] || !freed) return false; keyB[k] = key; drawBay(mg, 0, 0, BAYS[k], i); S.patch(tex, mini, ...bayCell(k).slice(0, 2)); return true; },
    paintBoard(rows, sum) { const key = JSON.stringify([rows, sum]); if (key === keyL || !freed) return false; keyL = key; if (!big) { big = document.createElement('canvas'); big.width = LW; big.height = LH; } drawBoard(big.getContext('2d', { willReadFrequently: true }), 0, 0, rows, sum); S.patch(tex, big, BOARD[0], BOARD[1]); return true; },
    dispose() { tex.dispose(); },
  };
}
