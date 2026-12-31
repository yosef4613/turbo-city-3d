// השלטים של בית החולים — תאים באטלס השלטים של העיר (SignBoard). הסמל: מגן דוד וקו דופק.
import * as THREE from 'three';
import { FONT } from '../brands.js';

const TEAL = '#1F6F82', NAVY = '#173F5F', RED = '#C8312B';
const star = (g, x, y, r, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = 'round'; for (const f of [0, Math.PI]) { g.beginPath(); for (let i = 0; i < 3; i++) { const a = f - Math.PI / 2 + (i * Math.PI * 2) / 3; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.stroke(); } };
const pulse = (g, x, y, w, h, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = g.lineCap = 'round'; g.beginPath(); [[0, 0], [0.3, 0], [0.42, -0.5], [0.56, 0.6], [0.68, -0.12], [0.76, 0], [1, 0]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * w, y + b * h)); g.stroke(); };
const text = (g, t, x, y, size, c, max, weight = 800, align = 'center') => { g.direction = 'rtl'; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = c; let s = size; g.font = `${weight} ${s}px ${FONT}`; const w = g.measureText(t).width; if (w > max) g.font = `${weight} ${(s *= max / w)}px ${FONT}`; g.fillText(t, x, y); };
const arrow = (g, x, y, r, a, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * 0.1, -r * 0.85); g.lineTo(-r * 0.1, -r * 0.32); g.lineTo(-r, -r * 0.32); g.lineTo(-r, r * 0.32); g.lineTo(-r * 0.1, r * 0.32); g.lineTo(-r * 0.1, r * 0.85); g.fill(); g.restore(); };
const R = 0, L = Math.PI, U = -Math.PI / 2;
const guide = (rows) => (g, w, h) => {
  g.fillStyle = NAVY; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h * 0.17); star(g, w * 0.88, h * 0.085, h * 0.055, TEAL, h * 0.012); text(g, 'בית החולים העירוני', w * 0.42, h * 0.09, h * 0.075, NAVY, w * 0.76);
  const rh = (h * 0.83) / rows.length; rows.forEach(([t, a, c], i) => { const y = h * 0.17 + rh * i; if (c) { g.fillStyle = c; g.fillRect(0, y, w, rh); } g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, y, w, 2); arrow(g, w * 0.14, y + rh / 2, rh * 0.26, a, '#fff'); text(g, t, w * 0.95, y + rh / 2, rh * 0.52, '#fff', w * 0.68, 700, 'right'); });
};
const DEF = {
  name: [1024, 160, (g, w, h) => { g.fillStyle = '#fbfcfb'; g.fillRect(0, 0, w, h); star(g, w - 90, h / 2, 48, TEAL, 11); text(g, 'בית החולים העירוני', w - 175, h / 2 + 4, 104, NAVY, w - 400, 800, 'right'); pulse(g, 30, h / 2, 170, 90, RED, 11); }],
  main: [512, 26, (g, w, h) => { g.fillStyle = TEAL; g.fillRect(0, 0, w, h); text(g, 'כניסה ראשית', w / 2, h / 2 + 1, 23, '#fff', w * 0.9); }],
  er: [512, 120, (g, w, h) => { g.fillStyle = RED; g.fillRect(0, 0, w, h); text(g, 'מיון', w * 0.5, h * 0.54, 104, '#fff', w * 0.6, 900); star(g, w * 0.88, h / 2, 36, '#fff', 8); star(g, w * 0.12, h / 2, 36, '#fff', 8); }],
  emblem: [512, 320, (g, w, h) => { g.fillStyle = '#fbfcfb'; g.fillRect(0, 0, w, h); star(g, w / 2, h * 0.32, h * 0.23, TEAL, 17); pulse(g, w * 0.22, h * 0.32, w * 0.56, h * 0.2, RED, 11); text(g, 'בית החולים', w / 2, h * 0.68, h * 0.19, NAVY, w * 0.9); text(g, 'העירוני', w / 2, h * 0.87, h * 0.15, TEAL, w * 0.9); }],
  star: [256, 256, (g, w, h) => { g.fillStyle = '#fbfcfb'; g.fillRect(0, 0, w, h); star(g, w / 2, h * 0.5, h * 0.37, TEAL, 20); pulse(g, w * 0.12, h * 0.5, w * 0.76, h * 0.26, RED, 13); }],
  parking: [256, 320, (g, w, h) => { g.fillStyle = '#1F5FB0'; g.fillRect(0, 0, w, h); text(g, 'P', w / 2, h * 0.4, h * 0.6, '#fff', w, 900); text(g, 'חניון מבקרים', w / 2, h * 0.85, h * 0.13, '#fff', w * 0.9); }],
  taxi: [320, 128, (g, w, h) => { g.fillStyle = '#F2C230'; g.fillRect(0, 0, w, h); text(g, 'תחנת מוניות', w / 2, h * 0.54, h * 0.5, '#1d1f22', w * 0.9); }],
  garden: [384, 192, (g, w, h) => { g.fillStyle = '#3F8A5A'; g.fillRect(0, 0, w, h); text(g, 'גינת הילדים', w / 2, h * 0.4, h * 0.34, '#fff', w * 0.9); text(g, 'נשב רגע, ננשום, נחזור', w / 2, h * 0.76, h * 0.15, '#e9f6dd', w * 0.9, 600); }],
  amb: [256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#3b3d40'; g.fillRect(0, 0, w, h); text(g, 'אמבולנס', w / 2, h * 0.54, h * 0.52, '#fff', w * 0.92); }],
  east: [320, 400, guide([['מיון', R, RED], ['כניסה ראשית', U], ['אשפוז וילדים', U], ['חניון מבקרים', R], ['גינת הילדים', L]])], // בסוף רחוב המנגו, פונה צפונה: ימינה = מערבה
  west: [320, 400, guide([['מיון', L, RED], ['כניסה ראשית', L], ['אשפוז וילדים', L], ['חניון מבקרים', R], ['גינת הילדים', L]])], // בסוף רחוב הלימון
};
const ids = new WeakMap();
const cell = (board, k) => { let m = ids.get(board); if (!m) ids.set(board, (m = {})); return m[k] ?? (m[k] = board.cell(DEF[k][0], DEF[k][1], DEF[k][2], DEF[k][0])); };
export const SIGN = {
  /** על קיר: F — מסגרת הקיר, s — לאורכו, d — החוצה, y — התחתית */
  wall(board, F, s, d, y, w, h, k, em = [0.1, 0.95]) { const p = F.P(s, d), a = F.P(0, 0), o = F.P(0, 1); return board.add(cell(board, k), new THREE.PlaneGeometry(w, h), p[0], y + h / 2, p[1], Math.atan2(o[0] - a[0], o[1] - a[1]), em); },
  at(board, x, y, z, yaw, w, h, k, em = [0.1, 0.8]) { return board.add(cell(board, k), new THREE.PlaneGeometry(w, h), x, y, z, yaw, em); },
  /** שטוח על הקרקע, הקריאה מכיוון yaw */
  floor(board, x, y, z, yaw, w, h, k) { return board.add(cell(board, k), new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), x, y, z, yaw, [0, 0.05]); },
};
