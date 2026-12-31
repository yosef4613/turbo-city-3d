// מוסך טורבו גדל — הציורים של השלטים, שלטי החוצות והסימונים (קנבס לתוך אטלס השלטים). הכול (g, w, h) על תא ריק.
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';
import { LOGO, longAspect, turboLogo, turboLong, turboEmblem, turboWord, turboPlate } from '../../../shared/turbo_logo.js';

export const INK = '#14161a', GOLD = '#FFC21A', NAVY = '#16283a', RED = '#e8402a', SKY = '#62C8F4';

const yellow = (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#FFD54A'); q.addColorStop(1, '#F7B500'); return q; };
// טקסט שמתכווץ לרוחב; sk — נטייה (הלוגו)
export function txt(g, t, x, y, px, maxW, c, o = {}) {
  g.font = `${o.b || 900} ${px}px ${FONT}`; g.direction = 'rtl'; g.textAlign = o.al || 'center'; g.textBaseline = 'middle';
  const k = Math.min(1, maxW / (g.measureText(t).width || 1));
  g.save(); g.translate(x, y); if (o.sk) g.transform(1, 0, -o.sk, 1, 0, 0); g.scale(k, k);
  if (o.st) { g.strokeStyle = o.st; g.lineWidth = px * 0.12; g.lineJoin = 'round'; g.strokeText(t, 0, 0); }
  g.fillStyle = c; g.fillText(t, 0, 0); g.restore();
}
// שלט מותג: לוח כהה במסגרת זהב, והלוגו (shared/turbo_logo.js) במקום המילה "טורבו" שבתוך הטקסט — "צוות טורבו · שירות" הוא "צוות", הלוגו, "שירות".
// טקסט בלי "טורבו" — הסמל מימין והטקסט לידו. full — הלוגו המלא גם בשלט רחב
const memo = (f) => { const M = new Map(); return (...a) => { const q = JSON.stringify(a); if (!M.has(q)) M.set(q, f(...a)); return M.get(q); }; }; // אותו שלט — אותה פונקציה (תא אחד)
export const brand = memo((text, sub = '', o = {}) => (g, w, h) => {
  const e = Math.max(2, h * 0.04), hit = /^(.*?)\s*טורבו(?:\s*·\s*(.*))?$/.exec(text), H = (sub ? h * 0.72 : h - e * 2.6), y = e * 1.3, gap = h * 0.2;
  g.fillStyle = yellow(g, w, h); g.fillRect(0, 0, w, h);
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#24272d'); bg.addColorStop(1, LOGO.dark); g.fillStyle = bg; g.fillRect(e, e, w - e * 2, h - e * 2);
  // החלקים מימין לשמאל: [רוחב, ציור(x, k)]
  const parts = [], full = o.full || w / h < 2.9, room = w - e * 2 - h * 0.24;
  const word = (t, px, c) => { g.font = `900 ${px}px ${FONT}`; g.direction = 'rtl'; const tw = g.measureText(t).width; parts.push([tw, (x, k) => txt(g, t, x + (tw * k) / 2, y + H * 0.53, px * k, tw * k * 1.02, c, { sk: 0.14 })]); };
  if (hit) {
    if (hit[1]) word(hit[1], H * 0.56, '#ffffff');
    const lw = H * (full ? 1.56 : longAspect(H * 0.8)); parts.push([lw, (x, k) => (full ? turboLogo : turboLong)(g, x, y + (H * (1 - k)) / 2, lw * k, H * k)]);
    if (hit[2]) word(hit[2], H * 0.4, '#ffffff');
  } else { if (o.mark !== false) parts.push([H, (x, k) => turboEmblem(g, x + (H * k) / 2, y + H / 2, (H * k) / 2)]); word(text, H * 0.62, GOLD); }
  const sum = parts.reduce((q, r) => q + r[0], 0) + gap * (parts.length - 1), k = Math.min(1, room / sum);
  let x = w / 2 + (sum * k) / 2;
  for (const [pw, draw] of parts) { x -= pw * k; draw(x, k); x -= gap * k; }
  if (sub) txt(g, sub, w / 2, h * 0.845, h * 0.17, w - h * 0.3, '#ffffff', { b: 700 });
});
// שלט קטן: מספר תא / שם חדר
export const plate = memo((text, o = {}) => (g, w, h) => {
  g.fillStyle = o.bg || INK; g.fillRect(0, 0, w, h); g.strokeStyle = o.fr || GOLD; g.lineWidth = h * 0.08; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
  txt(g, text, w / 2, h * 0.54, h * 0.6, w - h * 0.5, o.fg || GOLD);
});
// משאית טורבו מהצד (לשלטי החוצות), רוחב s, הגלגלים על y
function truck(g, x, y, s) {
  const u = s / 100; g.save(); g.translate(x, y); g.scale(u, u);
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(50, 1, 54, 3.4, 0, 0, 7); g.fill();
  g.fillStyle = '#23272c'; g.fillRect(2, -11, 94, 5);
  const q = g.createLinearGradient(0, -46, 0, -10); q.addColorStop(0, '#FFD34A'); q.addColorStop(1, '#E9A400');
  g.fillStyle = q; g.fillRect(28, -46, 70, 36);                                             // הארגז
  g.beginPath(); g.moveTo(26, -10); g.lineTo(0, -10); g.lineTo(0, -21); g.lineTo(6, -36); g.lineTo(10, -38); g.lineTo(26, -38); g.closePath(); g.fill();
  g.fillStyle = '#1c2a38'; g.beginPath(); g.moveTo(3.5, -22); g.lineTo(8.5, -34.5); g.lineTo(20, -34.5); g.lineTo(20, -22); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(6, -24); g.lineTo(10, -34); g.lineTo(13, -34); g.lineTo(9, -24); g.closePath(); g.fill();
  g.fillStyle = INK; g.fillRect(32, -42, 62, 27); turboLong(g, 34, -41, 58, 25);
  g.fillStyle = '#fff6d8'; g.fillRect(0, -18, 2.6, 4); g.fillStyle = '#c4161c'; g.fillRect(96.6, -16, 1.6, 4);
  for (const wx of [14, 72, 86]) { g.fillStyle = '#121417'; g.beginPath(); g.arc(wx, -6, 6.4, 0, 7); g.fill(); g.fillStyle = '#c9ced2'; g.beginPath(); g.arc(wx, -6, 3.1, 0, 7); g.fill(); g.fillStyle = '#7d858c'; g.beginPath(); g.arc(wx, -6, 1.1, 0, 7); g.fill(); }
  g.restore();
}
function skyline(g, w, h, y, c) { g.fillStyle = c; for (let i = 0, x = 0; x < w; i++) { const bw = w * (0.03 + 0.03 * ((i * 7) % 5) / 5), bh = h * (0.1 + 0.26 * ((i * 11) % 7) / 7); g.fillRect(x, y - bh, bw - 2, bh); x += bw; } }
const rays = (g, w, h, cx, cy, c) => { g.fillStyle = c; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, b = a + 0.19; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * w * 2, cy + Math.sin(a) * w * 2); g.lineTo(cx + Math.cos(b) * w * 2, cy + Math.sin(b) * w * 2); g.fill(); } };
// שלט חוצות: 0 — המוסך הכי גדול בעיר, 1 — גרירה 24 שעות
export const billboard = memo((n = 0) => (g, w, h) => {
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  const q = g.createLinearGradient(0, 0, 0, h);
  if (n === 0) { q.addColorStop(0, '#2f8fd8'); q.addColorStop(0.72, '#bfe6fb'); } else { q.addColorStop(0, '#FFD23F'); q.addColorStop(1, '#FFB000'); }
  g.fillStyle = q; g.fillRect(0, 0, w, h);
  rays(g, w, h, w * 0.27, h * 0.86, n === 0 ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.22)');
  if (n === 0) skyline(g, w, h, h * 0.82, 'rgba(46,92,140,.45)');
  g.fillStyle = n === 0 ? '#33404b' : '#22282e'; g.fillRect(0, h * 0.82, w, h * 0.18); g.fillStyle = GOLD; for (let i = 0; i < 12; i++) g.fillRect(i * w / 12 + 8, h * 0.905, w / 20, h * 0.022);
  truck(g, w * 0.03, h * 0.9, w * 0.45);
  const x = w * 0.735, mw = w * 0.47;
  if (n === 0) { turboPlate(g, x - mw / 2, h * 0.04, mw, h * 0.32); turboLong(g, x - mw / 2, h * 0.06, mw, h * 0.28); g.fillStyle = GOLD; g.fillRect(x - mw / 2, h * 0.38, mw, h * 0.2); txt(g, 'המוסך הגדול בעיר', x, h * 0.485, h * 0.15, mw * 0.94, INK); txt(g, 'תיקון · גרירה · משלוחים', x, h * 0.69, h * 0.11, mw, '#10293d', { b: 800 }); }
  else { txt(g, 'נתקעתם?', x, h * 0.2, h * 0.24, mw, INK, { sk: 0.14 }); turboWord(g, x + mw * 0.02, h * 0.32, mw * 0.46, h * 0.23, '#c41f12'); txt(g, 'בדרך!', x - mw * 0.24, h * 0.44, h * 0.21, mw * 0.46, '#c41f12', { sk: 0.14 }); g.fillStyle = INK; g.fillRect(x - mw / 2, h * 0.58, mw, h * 0.17); txt(g, 'גרירה 24 שעות', x, h * 0.67, h * 0.12, mw * 0.9, GOLD); }
  g.restore();
});
// ציור הקיר הגדול של אולם השירות המהיר (הקיר לרחוב): משאית, הלוגו, השירותים
export const mural = (g, w, h) => {
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  g.fillStyle = yellow(g, w, h); g.fillRect(0, 0, w, h);
  g.fillStyle = INK; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.4, 0); g.lineTo(w * 0.31, h); g.lineTo(0, h); g.fill();
  g.fillStyle = RED; g.beginPath(); g.moveTo(w * 0.41, 0); g.lineTo(w * 0.425, 0); g.lineTo(w * 0.335, h); g.lineTo(w * 0.32, h); g.fill();
  g.fillStyle = '#2b3138'; g.fillRect(0, h * 0.86, w * 0.33, h * 0.14);
  truck(g, w * 0.02, h * 0.94, w * 0.3);
  turboPlate(g, w * 0.585, h * 0.05, w * 0.4, h * 0.6); turboLong(g, w * 0.6, h * 0.08, w * 0.37, h * 0.54);
  txt(g, 'שירות מהיר', w * 0.485, h * 0.34, h * 0.26, w * 0.17, '#b3200f', { sk: 0.14 });
  const L = ['צמיגים', 'שמן', 'בלמים', 'מזגן', 'שמשות', 'שטיפה'];
  L.forEach((t, i) => { const x = w * (0.945 - i * 0.1); g.fillStyle = INK; g.fillRect(x - w * 0.046, h * 0.72, w * 0.092, h * 0.19); txt(g, t, x, h * 0.82, h * 0.13, w * 0.08, GOLD, { b: 800 }); });
  g.restore();
};
// דגל: 0 טורבו, 1 ישראל
export const flag = (n) => (g, w, h) => {
  if (n) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0038b8'; g.fillRect(0, h * 0.1, w, h * 0.15); g.fillRect(0, h * 0.75, w, h * 0.15); g.strokeStyle = '#0038b8'; g.lineWidth = h * 0.045; for (const a0 of [-Math.PI / 2, Math.PI / 2]) { g.beginPath(); for (let k = 0; k < 3; k++) { const a = a0 + k * 2.0944; g.lineTo(w / 2 + Math.cos(a) * h * 0.18, h / 2 + Math.sin(a) * h * 0.18); } g.closePath(); g.stroke(); } return; }
  g.fillStyle = yellow(g, w, h); g.fillRect(0, 0, w, h); g.fillStyle = INK; g.fillRect(0, h * 0.86, w, h * 0.14); turboPlate(g, w * 0.05, h * 0.05, w * 0.9, h * 0.9); turboLogo(g, w * 0.08, h * 0.08, w * 0.84, h * 0.84);
};
// השם באותיות זו מתחת לזו (פס האור של המגדל)
export const vertical = (word) => (g, w, h) => {
  g.fillStyle = '#132231'; g.fillRect(0, 0, w, h); g.fillStyle = GOLD; g.fillRect(0, 0, w * 0.045, h); g.fillRect(w * 0.955, 0, w * 0.045, h);
  turboEmblem(g, w / 2, w * 0.52, w * 0.42); const n = word.length, y0 = w * 1.0, st = (h - y0 - w * 0.1) / n;
  for (let i = 0; i < n; i++) txt(g, word[i], w / 2, y0 + st * (i + 0.5), Math.min(st * 1.12, w * 1.02), w * 0.8, GOLD);
};
// הלוגו הצבוע על האספלט / על הגג (רקע שקוף: רק הצבע)
export const paintLogo = (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = GOLD; g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.495, h * 0.49, 0, 0, 7); g.fill();
  g.fillStyle = '#1a2129'; g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.465, h * 0.44, 0, 0, 7); g.fill();
  turboLogo(g, w * 0.16, h * 0.11, w * 0.68, h * 0.78);
};
export const roofLogo = (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = yellow(g, w, h); g.fillRect(0, 0, w, h); turboPlate(g, h * 0.04, h * 0.04, w - h * 0.08, h * 0.92); turboLong(g, h * 0.1, h * 0.09, w - h * 0.2, h * 0.82); };
export const word = (t, c = '#ffffff') => (g, w, h) => { g.clearRect(0, 0, w, h); txt(g, t, w / 2, h * 0.55, h * 0.86, w * 0.96, c); };
export const arrow = (c = '#ffffff') => (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = c; g.beginPath(); for (const [x, y] of [[0.5, 0.02], [0.95, 0.4], [0.62, 0.4], [0.62, 0.98], [0.38, 0.98], [0.38, 0.4], [0.05, 0.4]]) g.lineTo(x * w, y * h); g.fill(); };
// פתח פתוח של מוסך (ציור עומק): לדלתות של המוסך הישן, שהקיר שלהן אטום — רצפה עם קווים, מתקן הרמה עם רכב, ארון כלים, אור מהתקרה
export const doorway = (n = 0) => (g, w, h) => {
  const L = w * 0.2, R = w * 0.8, T = h * 0.2, B = h * 0.66, poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
  poly('#6d7a83', 0, 0, w, 0, R, T, L, T); poly('#d9d3c4', 0, 0, L, T, L, B, 0, h); poly('#cfc9ba', w, 0, R, T, R, B, w, h); poly('#e9e3d4', L, T, R, T, R, B, L, B); poly('#8b949a', 0, h, L, B, R, B, w, h);
  for (const x of [0.36, 0.64]) poly('#fff6dc', w * x - w * 0.05, h * 0.03, w * x + w * 0.05, h * 0.03, w * (0.5 + (x - 0.5) * 0.7) + w * 0.018, T * 0.9, w * (0.5 + (x - 0.5) * 0.7) - w * 0.018, T * 0.9);
  poly('#2f4a63', 0, h * 0.62, L, h * 0.5, L, B, 0, h); poly('#2f4a63', w, h * 0.62, R, h * 0.5, R, B, w, h);
  for (const s of [0.08, 0.92]) poly('#f2c230', w * s - w * 0.02, h, w * s + w * 0.02, h, w * (0.5 + (s - 0.5) * 0.62) + w * 0.006, B, w * (0.5 + (s - 0.5) * 0.62) - w * 0.006, B);
  g.fillStyle = '#6b4a2c'; for (let i = 0; i < 3; i++) g.fillRect(L + w * 0.02, T + h * (0.08 + i * 0.1), w * 0.18, h * 0.014); for (let i = 0; i < 9; i++) { g.fillStyle = ['#c8312b', '#1f5fa8', '#e0a020'][i % 3]; g.fillRect(L + w * (0.03 + (i % 3) * 0.055), T + h * (0.035 + Math.floor(i / 3) * 0.1), w * 0.035, h * 0.045); }
  g.fillStyle = '#c8312b'; g.fillRect(R - w * 0.13, B - h * 0.17, w * 0.11, h * 0.17); g.fillStyle = '#f1f1ee'; for (let i = 1; i < 4; i++) g.fillRect(R - w * 0.12, B - h * 0.17 + i * h * 0.042, w * 0.09, h * 0.006);
  // מתקן הרמה עם רכב מהחזית
  const c = n ? '#2f7fd1' : '#d9dde0', y = n ? h * 0.74 : h * 0.5; g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(w * 0.5, h * 0.78, w * 0.17, h * 0.03, 0, 0, 7); g.fill();
  if (!n) { g.fillStyle = '#e0a71a'; g.fillRect(w * 0.31, h * 0.3, w * 0.035, h * 0.48); g.fillRect(w * 0.655, h * 0.3, w * 0.035, h * 0.48); g.fillStyle = '#3a3f44'; g.fillRect(w * 0.34, y + h * 0.035, w * 0.32, h * 0.02); }
  g.fillStyle = '#15171a'; g.fillRect(w * 0.385, y - h * 0.03, w * 0.05, h * 0.075); g.fillRect(w * 0.565, y - h * 0.03, w * 0.05, h * 0.075);
  poly(c, w * 0.375, y + h * 0.015, w * 0.375, y - h * 0.075, w * 0.4, y - h * 0.1, w * 0.6, y - h * 0.1, w * 0.625, y - h * 0.075, w * 0.625, y + h * 0.015); poly('#27394a', w * 0.405, y - h * 0.1, w * 0.425, y - h * 0.17, w * 0.575, y - h * 0.17, w * 0.595, y - h * 0.1);
  g.fillStyle = '#fff3c8'; g.fillRect(w * 0.385, y - h * 0.065, w * 0.045, h * 0.025); g.fillRect(w * 0.57, y - h * 0.065, w * 0.045, h * 0.025); g.fillStyle = '#20252a'; g.fillRect(w * 0.44, y - h * 0.06, w * 0.12, h * 0.03);
};
// דלתות זכוכית הזזה עם לובי חם מאחוריהן (כמו src/shared/slide_doors.js): לכניסות שהקיר שלהן אטום — הקבלה, חדר הכוננות
export const lobbyDoor = (g, w, h) => {
  const L = w * 0.17, R = w * 0.83, T = h * 0.17, B = h * 0.69, poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
  poly('#f3e8cf', 0, 0, w, 0, R, T, L, T); poly('#d9c49c', 0, 0, L, T, L, B, 0, h); poly('#cdb78e', w, 0, R, T, R, B, w, h); poly('#e6d3ab', L, T, R, T, R, B, L, B);
  { const q = g.createLinearGradient(0, B, 0, h); q.addColorStop(0, '#b89a6e'); q.addColorStop(1, '#8d7652'); poly(q, 0, h, L, B, R, B, w, h); }
  g.strokeStyle = 'rgba(255,240,210,.28)'; g.lineWidth = h * 0.006; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(w * i / 6, h); g.lineTo(L + (R - L) * i / 6, B); g.stroke(); }
  for (const x of [0.22, 0.5, 0.78]) { const m = w * (0.5 + (x - 0.5) * 0.68); poly('#fffdf2', w * x - w * 0.045, h * 0.015, w * x + w * 0.045, h * 0.015, m + w * 0.02, T * 0.9, m - w * 0.02, T * 0.9); }
  // קיר עץ עם הלוגו, דלפק מואר ומנורות תלויות
  g.fillStyle = '#9a6b40'; g.fillRect(w * 0.27, T, w * 0.46, B - T); g.fillStyle = '#82572f'; for (let i = 0; i < 12; i++) g.fillRect(w * (0.27 + i * 0.0383), T, w * 0.006, B - T);
  g.fillStyle = '#1b2a38'; g.fillRect(w * 0.31, h * 0.235, w * 0.38, h * 0.155); turboLong(g, w * 0.32, h * 0.242, w * 0.36, h * 0.141);
  g.fillStyle = '#f4ecdc'; g.fillRect(w * 0.31, h * 0.53, w * 0.38, h * 0.18); g.fillStyle = '#5b3d24'; g.fillRect(w * 0.295, h * 0.512, w * 0.41, h * 0.025); g.fillStyle = '#ffd66b'; g.fillRect(w * 0.32, h * 0.675, w * 0.36, h * 0.012); g.fillStyle = '#20303d'; g.fillRect(w * 0.43, h * 0.455, w * 0.075, h * 0.055);
  // ספה ועציצים בצדדים
  poly('#2c5f80', w * 0.03, h * 0.9, w * 0.03, h * 0.7, L, h * 0.6, L, h * 0.73); poly('#356f94', w * 0.03, h * 0.78, L, h * 0.65, L + w * 0.04, h * 0.67, w * 0.09, h * 0.84);
  for (const [x, y, s] of [[0.235, 0.7, 1], [0.765, 0.7, 1], [0.9, 0.86, 1.5]]) { g.fillStyle = '#e9e2d2'; g.fillRect(w * x - w * 0.02 * s, h * y - h * 0.07 * s, w * 0.04 * s, h * 0.07 * s); for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#4f8a3c' : '#3b7030'; g.beginPath(); g.ellipse(w * x + (i - 3) * w * 0.009 * s, h * y - h * (0.13 + (i % 3) * 0.02) * s, w * 0.011 * s, h * 0.07 * s, (i - 3) * 0.22, 0, 7); g.fill(); } }
  // הזכוכית: ברק אלכסוני, זקיפים אנכיים וידיות (בלי קורות רוחב)
  poly('rgba(255,255,255,.13)', w * 0.06, h, w * 0.3, 0, w * 0.4, 0, w * 0.16, h); poly('rgba(255,255,255,.10)', w * 0.6, h, w * 0.84, 0, w * 0.89, 0, w * 0.65, h);
  g.fillStyle = '#1d2a35'; for (const x of [0, 0.486, 0.972]) g.fillRect(w * x, 0, w * 0.028, h); g.fillStyle = GOLD; for (const x of [0.455, 0.53]) g.fillRect(w * x, h * 0.42, w * 0.014, h * 0.26);
};
