// שירותי הקרקע — האטלס: הכיתובים, הספרות, הפחים, התריסים, הפנסים ומה שרואים דרך החלונות. מצויר בקוד, קנבס אחד.
// אזור = [u0, v0, u1, v1] (v למטה). הרקע שקוף: במקום שאין ציור נשאר הצבע של הדגם.
import { turboLong } from '../../../../shared/turbo_logo.js';

export const ATLAS_W = 1024, ATLAS_H = 576;   // 512–576: השמות שעל האספלט במגרשי הכלים
const PX = {
  // שורות של כיתוב (גובה 48)
  brand: [0, 0, 300, 48], water: [300, 0, 250, 48], lav: [550, 0, 250, 48], clean: [800, 0, 224, 48],
  cater: [0, 48, 200, 48], jet: [200, 48, 230, 48], flam: [430, 48, 190, 48], crew: [620, 48, 180, 48], loader: [800, 48, 224, 48],
  dig: [0, 96, 32, 48],                  // 0–9 לאורך 320
  hazY: [320, 96, 256, 24], hazR: [320, 120, 256, 24], plate: [576, 96, 128, 32], tug: [704, 96, 160, 48], bag: [864, 96, 160, 48],
  // פנים דרך הזכוכית
  wind: [0, 144, 256, 128], sideD: [256, 144, 160, 128], sideE: [416, 144, 160, 128], busW: [576, 144, 448, 96],
  lamps: [576, 240, 64, 32], tailL: [640, 240, 96, 32], tailR: [736, 240, 96, 32], noStep: [832, 240, 128, 32], drop: [960, 240, 32, 32], flame: [992, 240, 32, 32],
  // משטחים
  grille: [0, 272, 192, 96], louver: [192, 272, 128, 96], shutter: [320, 272, 192, 192], tread: [512, 272, 192, 96], panel: [704, 272, 192, 96], rim: [896, 272, 128, 128],
  fl_fuel: [0, 512, 146, 32], fl_cater: [146, 512, 146, 32], fl_stairs: [292, 512, 146, 32], fl_belt: [438, 512, 146, 32], fl_gpu: [584, 512, 146, 32], fl_push: [730, 512, 146, 32], fl_water: [876, 512, 146, 32], fl_lav: [0, 544, 146, 32], fl_crew: [146, 544, 146, 32], fl_tug: [292, 544, 146, 32], fl_bus: [438, 544, 146, 32], fl_clean: [584, 544, 146, 32], fl_loader: [730, 544, 146, 32],
  belt: [0, 368, 64, 96], ribs: [64, 368, 256, 96], warn: [512, 368, 64, 64], arrows: [576, 368, 192, 48], ulda: [768, 368, 128, 128], grid: [576, 416, 192, 80], curtain: [0, 464, 320, 48], seats: [320, 464, 256, 48], galley: [900, 404, 60, 106], hold: [962, 404, 60, 106],
};
/** השמות על האספלט, לפי סוג הכלי */
export const FLOOR = { fuel: 'דלק', cater: 'קייטרינג', stairs: 'מדרגות', belt: 'מסועים', gpu: 'חשמל', push: 'גוררים', water: 'מים', lav: 'שפכים', crew: 'צוות', tug: 'כבודה', bus: 'אוטובוסים', clean: 'ניקיון', loader: 'מעמיסים' };
const IN = 0.7;
export const REG = Object.fromEntries(Object.entries(PX).map(([k, [x, y, w, h]]) => [k, [(x + IN) / ATLAS_W, (y + IN) / ATLAS_H, (x + w - IN) / ATLAS_W, (y + h - IN) / ATLAS_H]]));
REG.dig = [0, PX.dig[1] / ATLAS_H + 0.001, 32 / ATLAS_W, (PX.dig[1] + 48) / ATLAS_H - 0.001];
// החישוק: מרכז, ורדיוס (ב-uv) של הגלגל כולו — החישוק עצמו הוא עד 0.64 מהרדיוס
export const RIM_UV = [(PX.rim[0] + 64) / ATLAS_W, (PX.rim[1] + 64) / ATLAS_H, 95 / ATLAS_W, 95 / ATLAS_H];

export function drawAtlas(g) {
  const at = (k, fn) => { const [x, y, w, h] = PX[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(w, h); g.restore(); };
  const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const RR = (c, x, y, w, h, r) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const T = (s, x, y, px, c, al = 'center', maxW) => { g.font = `bold ${px}px Arial, "Noto Sans Hebrew", sans-serif`; g.textAlign = al; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = c; g.fillText(s, x, y, maxW); };
  g.clearRect(0, 0, ATLAS_W, ATLAS_H);
  // הלוגו של טורבו (shared/turbo_logo.js) על לוח כהה, ולידו "שירותי קרקע" — נקרא על לבן ועל צהוב
  at('brand', (w, h) => { RR('#ffb400', 0, 0, w, h, 9); RR('#15181d', 2, 2, w - 4, h - 4, 8); turboLong(g, w - 138, 3, 132, h - 6); T('שירותי קרקע', w - 145, h / 2 + 2, 30, '#ffffff', 'right', 146); });
  const title = (k, s, c, px = 32) => at(k, (w, h) => T(s, w / 2, h / 2 + 2, px, c, 'center', w - 10));
  title('water', 'מי שתייה למטוסים', '#0e5fa8', 30); title('lav', 'פינוי שפכים', '#ffffff', 34); title('clean', 'ניקיון מטוסים', '#ffffff', 34);
  title('cater', 'קייטרינג', '#ffffff', 40); title('jet', 'דלק סילוני A-1', '#173a63', 32); title('flam', 'סכנה! דליק', '#c02a24', 33); title('crew', 'צוות קרקע', '#173a63', 33); title('loader', 'מעמיס מטען', '#173a63', 33);
  title('tug', 'כבודה', '#272c32', 38); title('bag', 'דחיפה', '#272c32', 38);
  for (let d = 0; d < 10; d++) { g.save(); g.direction = 'ltr'; g.font = 'bold 46px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1b2026'; g.fillText(String(d), d * 32 + 16, 96 + 26); g.restore(); }
  const haz = (k, a, b) => at(k, (w, h) => { R(a, 0, 0, w, h); g.fillStyle = b; for (let x = -h; x < w + h; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h * 0.8, 0); g.lineTo(x + h * 0.8, 0); g.fill(); } });
  haz('hazY', '#f0b41c', '#16181b'); haz('hazR', '#eef0f1', '#c02a24');
  at('plate', (w, h) => { RR('#15171a', 0, 0, w, h, 4); RR('#f4c31a', 2, 2, w - 4, h - 4, 3); R('#1d4fa0', 2, 2, 12, h - 4); g.direction = 'ltr'; T('73·418·26', w / 2 + 6, h / 2 + 1, 22, '#15171a', 'center', w - 24); });
  // פנים התא: מושבים, הגה, לוח מחוונים ונהג עם כובע
  // הנהג: כתפיים, זרועות אל ההגה, אפוד עם פסים, זקן וכובע. f — פונה הצידה
  const man = (x, y, s, wx, wy) => {
    const L = (c, w, ...q) => { g.strokeStyle = c; g.lineWidth = w * s; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.stroke(); }, E = (c, ex, ey, rx, ry, a0 = 0, a1 = 7) => { g.fillStyle = c; g.beginPath(); g.ellipse(ex, ey, rx * s, ry * s, 0, a0, a1); g.fill(); };
    g.fillStyle = '#2b4366'; g.beginPath(); g.moveTo(x - 38 * s, y + 90 * s); g.lineTo(x - 35 * s, y + 34 * s); g.quadraticCurveTo(x - 30 * s, y + 21 * s, x, y + 18 * s); g.quadraticCurveTo(x + 30 * s, y + 21 * s, x + 35 * s, y + 34 * s); g.lineTo(x + 38 * s, y + 90 * s); g.fill();
    g.fillStyle = '#c25a1c'; g.beginPath(); g.moveTo(x - 24 * s, y + 90 * s); g.lineTo(x - 24 * s, y + 24 * s); g.lineTo(x - 7 * s, y + 19 * s); g.lineTo(x, y + 32 * s); g.lineTo(x + 7 * s, y + 19 * s); g.lineTo(x + 24 * s, y + 24 * s); g.lineTo(x + 24 * s, y + 90 * s); g.fill();
    L('#c9d0b8', 4, x - 15 * s, y + 24 * s, x - 15 * s, y + 88 * s); L('#c9d0b8', 4, x + 15 * s, y + 24 * s, x + 15 * s, y + 88 * s);
    for (const sd of [-1, 1]) { L('#2b4366', 13, x + sd * 33 * s, y + 36 * s, x + sd * 36 * s, y + 60 * s, wx + sd * 16 * s, wy); E('#a87a5a', wx + sd * 15 * s, wy, 6, 6); }
    E('#8f674a', x, y + 15 * s, 7, 8); E('#b08262', x, y, 12, 15); g.fillStyle = '#3a2b20'; g.beginPath(); g.ellipse(x, y + 7 * s, 12 * s, 11 * s, 0, 0, 3.15); g.fill(); E('#1d1611', x - 5 * s, y - 1 * s, 1.6, 1.6); E('#1d1611', x + 5 * s, y - 1 * s, 1.6, 1.6);
    g.fillStyle = '#1d4677'; g.beginPath(); g.ellipse(x, y - 6 * s, 13 * s, 11 * s, 0, 3.14, 6.29); g.fill(); g.fillRect(x - 15 * s, y - 7 * s, 30 * s, 3.5 * s);
  };
  const cabBg = (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#34444f'); q.addColorStop(0.5, '#1b262e'); q.addColorStop(1, '#0b0f12'); g.fillStyle = q; g.fillRect(0, 0, w, h); };
  // ברק של שמיים על הזכוכית: שני פסים אלכסוניים עדינים, ומסגרת
  const shine = (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(170,205,232,.30)'); q.addColorStop(0.75, 'rgba(170,205,232,0)'); g.fillStyle = q; for (const [a, b] of [[0.08, 0.3], [0.36, 0.43]]) { g.beginPath(); g.moveTo(w * a + h * 0.45, 0); g.lineTo(w * b + h * 0.45, 0); g.lineTo(w * b, h); g.lineTo(w * a, h); g.fill(); } g.strokeStyle = '#0a0c0e'; g.lineWidth = 7; g.strokeRect(0, 0, w, h); };
  const wheel = (x, y, rx, ry) => { g.strokeStyle = '#050607'; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.stroke(); };
  at('wind', (w, h) => { cabBg(w, h); RR('#26313a', 30, 40, 62, 90, 14); RR('#26313a', 163, 30, 64, 100, 14); R('#0c0f12', 0, h - 20, w, 20); man(195, 42, 1.12, 195, h - 27); wheel(195, h - 20, 30, 15); shine(w, h); });
  at('sideD', (w, h) => { cabBg(w, h); RR('#26313a', 74, 34, 52, 100, 12); man(88, 42, 1.12, 52, 104); wheel(44, 110, 8, 22); shine(w, h); });
  at('sideE', (w, h) => { cabBg(w, h); RR('#26313a', 70, 40, 50, 100, 12); shine(w, h); });
  at('busW', (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2a3943'); q.addColorStop(1, '#10171c'); g.fillStyle = q; g.fillRect(0, 0, w, h); R('#8f9aa2', 0, 12, w, 3); for (let i = 0; i < 9; i++) { RR(i % 3 === 1 ? '#173a63' : '#1d4677', 8 + i * 50, 48, 30, 60, 8); R('#d9a51c', 44 + i * 50, 12, 3, 90); } for (let i = 0; i < 4; i++) { g.strokeStyle = '#c9cfd4'; g.lineWidth = 2; g.beginPath(); g.arc(28 + i * 112, 26, 7, 0, 7); g.stroke(); } });
  at('lamps', (w, h) => { RR('#20262c', 0, 0, w, h, 6); for (const x of [14, 40]) { const q = g.createRadialGradient(x + 3, 16, 1, x + 3, 16, 12); q.addColorStop(0, '#ffffff'); q.addColorStop(0.7, '#dfe7ec'); q.addColorStop(1, '#7d878e'); g.fillStyle = q; g.beginPath(); g.arc(x + 3, 16, 11, 0, 7); g.fill(); } R('#ff9d12', 56, 4, 6, 24); });
  const tl = (flip) => (w, h) => { RR('#15181b', 0, 0, w, h, 4); const c = ['#c81812', '#c81812', '#ff8d10', '#e9edef']; if (flip) c.reverse(); c.forEach((q, i) => { RR(q, 3 + i * 23, 4, 20, h - 8, 3); R('rgba(255,255,255,.25)', 5 + i * 23, 7, 16, 4); }); };
  at('tailL', tl(false)); at('tailR', tl(true));
  at('noStep', (w, h) => { g.strokeStyle = '#c02a24'; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6); T('לא לדרוך', w / 2, h / 2 + 1, 21, '#c02a24'); });
  at('drop', (w, h) => { g.fillStyle = '#1b7fd0'; g.beginPath(); g.moveTo(w / 2, 2); g.quadraticCurveTo(w - 4, 18, w / 2, h - 3); g.quadraticCurveTo(4, 18, w / 2, 2); g.fill(); });
  at('flame', (w, h) => { g.save(); g.translate(w / 2, h / 2); g.rotate(0.785); R('#c02a24', -11, -11, 22, 22); g.restore(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(16, 5); g.quadraticCurveTo(25, 17, 16, 24); g.quadraticCurveTo(7, 17, 16, 5); g.fill(); });
  at('grille', (w, h) => { R('#15181b', 0, 0, w, h); for (let y = 6; y < h; y += 15) { R('#3c444c', 6, y, w - 12, 7); R('#5d676f', 6, y, w - 12, 2); } });
  at('louver', (w, h) => { R('#1a1d21', 0, 0, w, h); for (let y = 4; y < h; y += 11) { R('#565f67', 4, y, w - 8, 5); R('#87919a', 4, y, w - 8, 1.5); } });
  at('shutter', (w, h) => { R('#b9c1c7', 0, 0, w, h); for (let y = 0; y < h; y += 16) { R('#dfe4e8', 0, y, w, 5); R('#8d979f', 0, y + 13, w, 3); } R('#5b646c', 0, 0, 5, h); R('#5b646c', w - 5, 0, 5, h); R('#2b3138', 0, h - 12, w, 12); R('#20252a', w / 2 - 12, h - 34, 24, 10); });
  at('tread', (w, h) => { R('#8b949b', 0, 0, w, h); g.fillStyle = '#b4bcc2'; for (let y = 6; y < h; y += 12) for (let x = 6 + (y / 12 | 0) % 2 * 8; x < w; x += 16) { g.save(); g.translate(x, y); g.rotate((x / 8 + y / 12 | 0) % 2 ? 0.8 : -0.8); g.fillRect(-4.5, -1.3, 9, 2.6); g.restore(); } });
  at('panel', (w, h) => { RR('#3a424a', 0, 0, w, h, 6); RR('#1c2126', 5, 5, w - 10, h - 10, 4); for (let i = 0; i < 4; i++) { g.fillStyle = '#eef1f2'; g.beginPath(); g.arc(26 + i * 46, 30, 16, 0, 7); g.fill(); g.strokeStyle = '#c02a24'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(26 + i * 46, 30); g.lineTo(26 + i * 46 + Math.cos(i * 1.7 + 3.6) * 12, 30 + Math.sin(i * 1.7 + 3.6) * 12); g.stroke(); } for (let i = 0; i < 9; i++) { g.fillStyle = ['#3fdc6a', '#c81812', '#f0b41c'][i % 3]; g.beginPath(); g.arc(18 + i * 19, 62, 5.5, 0, 7); g.fill(); } R('#87919a', 14, 76, w - 28, 5); });
  at('rim', (w) => { const c = w / 2; const D = (r, q) => { g.fillStyle = q; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill(); }; D(64, '#8f989f'); D(58, '#c3cacf'); D(50, '#9aa3aa'); g.fillStyle = '#23282d'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.ellipse(c + Math.cos(a) * 38, c + Math.sin(a) * 38, 8, 5.5, a + 1.57, 0, 7); g.fill(); } D(24, '#b8c0c6'); D(20, '#8d969d'); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; g.fillStyle = '#e6eaec'; g.beginPath(); g.arc(c + Math.cos(a) * 19, c + Math.sin(a) * 19, 2.6, 0, 7); g.fill(); } D(10, '#3a4149'); D(7, '#6d777f'); });
  at('belt', (w, h) => { R('#191c1f', 0, 0, w, h); for (let y = 0; y < h; y += 16) { R('#2f353a', 0, y, w, 4); R('#101214', 0, y + 4, w, 2); } });
  at('ribs', (w, h) => { R('#dfe4e8', 0, 0, w, h); for (let x = 0; x < w; x += 32) { R('#f4f6f7', x + 4, 0, 10, h); R('#aab3ba', x + 14, 0, 3, h); } });
  at('warn', (w, h) => { g.fillStyle = '#15171a'; g.beginPath(); g.moveTo(w / 2, 3); g.lineTo(w - 3, h - 6); g.lineTo(3, h - 6); g.fill(); g.fillStyle = '#f0b41c'; g.beginPath(); g.moveTo(w / 2, 12); g.lineTo(w - 11, h - 11); g.lineTo(11, h - 11); g.fill(); T('!', w / 2, h / 2 + 9, 32, '#15171a'); });
  at('arrows', (w, h) => { R('#16181b', 0, 0, w, h); g.fillStyle = '#ffb020'; T('טיסה 21', w / 2, h / 2 + 2, 34, '#ffb020'); });
  at('ulda', (w, h) => { R('#b7bfc5', 0, 0, w, h); R('#8b959d', 0, 0, w, 5); R('#8b959d', 0, h - 7, w, 7); for (const x of [0, 40, 84, 123]) R('#8b959d', x, 0, 5, h); g.strokeStyle = '#98a2a9'; g.lineWidth = 1.5; for (let i = -h; i < w; i += 12) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); } T('מטען', 64, 36, 28, '#173a63'); R('#e8701a', 50, 84, 34, 22); });
  at('grid', (w, h) => { R('#20262c', 0, 0, w, h); g.strokeStyle = '#98a2a9'; g.lineWidth = 3; for (let x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } });
  at('curtain', (w, h) => { for (let x = 0; x < w; x += 16) { R('#1f5a98', x, 0, 9, h); R('#2e74bd', x + 9, 0, 4, h); R('#184a80', x + 13, 0, 3, h); } });
  at('galley', (w, h) => { R('#d9d4c6', 0, 0, w, h); R('#8d8a80', 0, h - 10, w, 10); R('#f6e9c4', 0, 0, w, 9); R('#a9a595', 6, 14, 22, h - 30); for (let y = 18; y < h - 24; y += 20) R('#c9ced2', 9, y, 16, 15); R('#1f5a98', 36, 12, 20, h - 24); R('#2e74bd', 40, 12, 3, h - 24); R('#2e74bd', 49, 12, 3, h - 24); R('rgba(0,0,0,.35)', 0, 0, 4, h); R('rgba(0,0,0,.35)', w - 4, 0, 4, h); });
  at('hold', (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#54595c'); q.addColorStop(1, '#24282b'); g.fillStyle = q; g.fillRect(0, 0, w, h); R('#e6e2cf', 18, 6, 24, 5); for (const x of [8, 29, 50]) R('#1d2022', x, 12, 2, h); R('#8b959d', 0, h - 12, w, 12); R('#b3322b', 8, h - 42, 20, 30); R('#2f7fbf', 31, h - 34, 22, 22); R('#3b3f46', 14, h - 58, 24, 16); });
  for (const [k, t] of Object.entries(FLOOR)) at('fl_' + k, (w, h) => { R('#f0b41c', 0, 0, w, h); R('#1c2026', 2, 2, w - 4, h - 4); T(t, w / 2, h / 2 + 1, 25, '#ffffff', 'center', w - 12); });
  at('seats', (w, h) => { R('#12181d', 0, 0, w, h); for (let i = 0; i < 5; i++) RR('#1d4677', 10 + i * 50, 10, 32, 50, 7); });
}
