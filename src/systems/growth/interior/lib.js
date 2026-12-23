// פנים מוסך טורבו — ספריית רהיטים וציוד משותפת לשלבים 3–5 (על כלי K של kit.js; הצורות המעוגלות — props45.js). כל הדמויות גברים. הציר: x לאורך החזית, z פנימה, y למעלה.
// מערכת צירים של פריט מסובב: P(lx, lz) → [x, z]. yaw=0: lz פנימה (+z); yaw=π/2: lz → +x.
import * as THREE from 'three';
import { FACE } from './kit.js';
import { ext, unit, part, greenery, stand, extinguisher, monitor, mug, frame, wheel, mir, man } from './props45.js';

export const C = { turbo: '#2f7fe0', yel: '#F5B700', navy: '#14284a', steel: '#aeb4ba', dark: '#30343a', red: '#c8312b', white: '#f1f1ee', wood: '#8a6a46', woodL: '#caa56b' };
export const at = (x, z, yaw) => { const cs = Math.cos(yaw), sn = Math.sin(yaw); return (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs]; };
const _m = {};
export function mat(color, glow = false, metal = false) {
  const k = color + (glow ? 'g' : metal ? 'm' : '');
  if (!_m[k]) _m[k] = glow ? new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false }) : new THREE.MeshStandardMaterial({ color, roughness: metal ? 0.35 : 0.75, metalness: metal ? 0.6 : 0.1 });
  return _m[k];
}
export const mbox = (w, h, d, color, o = {}) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, o.glow, o.metal));
export const mcyl = (r0, r1, h, color, seg = 12, o = {}) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat(color, o.glow, o.metal));
// ממזג את כל הילדים הסטטיים של קבוצה נעה לרשת אחת: fn(u) מצייר ביחידות מקומיות (props45: box, rbox, tube, lathe…) → Mesh אחד
export const solid = (fn) => part(fn);
// כל החלקים הקטנים שזזים בשלב הזה — קריאת ציור אחת (ראו props45.foldMoving). לקרוא פעם אחת בתחילת הבנייה
export function foldAll(K) { ext(K).fold = true; }
const ccw = (yaw) => (Math.abs(Math.cos(yaw)) > 0.5);

// ---------- ריהוט ----------
// ספה: רגלי עץ, בסיס, משענת, זרועות מעוגלות, כריות מושב וגב נפרדות, שתי כריות נוי. o.mat: fabric | leather
export function sofa(K, x, z, len, yaw, c = '#2f5a8a', o = {}) {
  const u = unit(K, x, z, yaw), m = o.mat || 'fabric', n = Math.max(1, Math.round((len - 0.4) / 0.85)), w = (len - 0.42) / n;
  for (const a of [-1, 1]) for (const b of [-0.34, 0.36]) u.rod(a * (len / 2 - 0.1), 0, b, 0.02, 0.03, 0.11, '#3a2618', 'wood', 6);
  u.box(0, 0.1, 0.02, len - 0.06, 0.82, 0.2, c, m); u.rbox(0, 0.12, -0.36, len - 0.04, 0.18, 0.7, c, m, 0.06);
  for (const s of [-1, 1]) u.rbox(s * (len / 2 - 0.1), 0.1, 0.0, 0.2, 0.9, 0.52, c, m, 0.07);
  for (let i = 0; i < n; i++) { const lx = -len / 2 + 0.21 + w * (i + 0.5); u.rbox(lx, 0.29, 0.08, w - 0.015, 0.7, 0.17, c, m, 0.055); u.rbox(lx, 0.45, -0.24, w - 0.03, 0.17, 0.4, c, m, 0.07, -0.16); }
  for (const s of [-1, 1]) u.rbox(s * (len / 2 - 0.42), 0.46, -0.06, 0.4, 0.13, 0.36, s > 0 ? '#e8dfcd' : (o.pillow || C.yel), 'fabric', 0.09, -0.42, s * 0.12);
  K.col.box(x, z, (ccw(yaw) ? len : 0.9) / 2, (ccw(yaw) ? 0.9 : len) / 2);
}
// כיסא: מושב ומשענת מרופדים, ארבע רגליים מתכת נטויות
export function chair(K, x, z, yaw = 0, c = '#2f5a8a', solid = false) {
  const u = unit(K, x, z, yaw);
  u.rbox(0, 0.43, 0, 0.44, 0.43, 0.06, c, 'fabric', 0.03); u.rbox(0, 0.56, -0.19, 0.41, 0.05, 0.36, c, 'fabric', 0.03, -0.16);
  for (const s of [-1, 1]) { u.beam([s * 0.16, 0.43, 0.15], [s * 0.2, 0, 0.2], 0.026, '#30353a'); u.beam([s * 0.17, 0.72, -0.235], [s * 0.19, 0, -0.18], 0.026, '#30353a'); }
  u.shade(0, 0, 0.42, 0.55);
  if (solid) K.col.box(x, z, 0.25, 0.25);
}
// כיסא משרדי: כוכב חמש זרועות על גלגלים, בוכנת גז, מושב ומשענת עור, משענות יד. הגב ב-‎-lz (כמו chair)
export function officeChair(K, x, z, yaw = 0, c = '#1d2126', o = {}) {
  const u = unit(K, x, z, yaw), hb = o.high ? 0.72 : 0.5;
  for (let i = 0; i < 5; i++) { const a = i * 1.25664 + 0.3, cx = Math.cos(a) * 0.29, cz = Math.sin(a) * 0.29; u.tube([[0, 0.12, 0], [cx, 0.075, cz]], [0.03, 0.02], '#b3bac0', 'chrome', 4); u.box(cx, 0, cz, 0.05, 0.05, 0.06, '#15171a', 'rubber', a); }
  u.rod(0, 0.1, 0, 0.028, 0.028, 0.32, '#2a2e33', 'metal', 6); u.rbox(0, 0.42, 0.02, 0.5, 0.48, 0.09, c, 'leather', 0.05); u.rbox(0, 0.54, -0.22, 0.46, 0.08, hb, c, 'leather', 0.05, -0.14);
  if (o.high) u.rbox(0, 1.2, -0.34, 0.3, 0.08, 0.16, c, 'leather', 0.05, -0.1);
  for (const s of [-1, 1]) { u.tube([[s * 0.24, 0.45, -0.05], [s * 0.29, 0.5, -0.05], [s * 0.29, 0.66, -0.04]], 0.016, '#2a2e33', 'metal', 4); u.rbox(s * 0.29, 0.66, 0.0, 0.06, 0.28, 0.035, '#15171a', 'rubber', 0.02); }
  u.shade(0, 0, 0.5, 0.6);
}
// שולחן: משטח עץ עם שוליים, סינר ורגליים מתחדדות
export function table(K, x, z, w, d, h = 0.74, c = '#d9c59a', yaw = 0) {
  const u = unit(K, x, z, yaw), leg = h > 0.6 ? '#2f353a' : c, lm = h > 0.6 ? 'metal' : 'wood';
  u.box(0, h - 0.045, 0, w, d, 0.045, c, 'wood');
  for (const s of [-1, 1]) { u.box(0, h - 0.125, s * (d / 2 - 0.09), w - 0.2, 0.025, 0.08, leg, lm); u.box(s * (w / 2 - 0.09), h - 0.125, 0, 0.025, d - 0.2, 0.08, leg, lm); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) u.rod(sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.018, 0.032, h - 0.045, leg, lm, 6);
  K.col.box(x, z, (ccw(yaw) ? w : d) / 2, (ccw(yaw) ? d : w) / 2);
}
// שולחן עבודה משרדי: משטח, ארון מגירות, רגל, לוח סינר, מסכים (הפנים ליושב), מקלדת, עכבר, ספל וניירות. o.sit: ‏1 — היושב ב-‎+lz, ‏‎-1 — ב-‎-lz
export function desk(K, x, z, w, d, yaw = 0, c = C.wood, o = {}) {
  const u = unit(K, x, z, yaw), s = o.sit || 1, n = o.screens || 0, tm = o.topMat || 'wood', m = o.mat || 'wood';
  u.box(0, 0.71, 0, w, d, 0.045, o.top || C.woodL, tm); u.box(0, 0.66, 0, w - 0.08, d - 0.08, 0.05, c, m);
  u.box(0, 0.24, -s * (d / 2 - 0.05), w - 0.12, 0.03, 0.42, c, m);                                                                // סינר בצד הרחוק
  u.box(-(w / 2 - 0.05), 0, 0, 0.06, d - 0.08, 0.66, c, m); u.box(w / 2 - 0.26, 0.05, 0, 0.44, d - 0.1, 0.61, c, m);
  for (let k = 0; k < 3; k++) { u.box(w / 2 - 0.26, 0.08 + k * 0.2, s * (d / 2 - 0.045), 0.4, 0.016, 0.18, o.top || C.woodL, tm); u.box(w / 2 - 0.26, 0.17 + k * 0.2, s * (d / 2 - 0.03), 0.14, 0.02, 0.018, '#c9ced2', 'chrome'); }
  const mw = Math.min(0.62, (w - 0.3) / Math.max(1, n));
  for (let i = 0; i < n; i++) monitor(u, (i - (n - 1) / 2) * (mw + 0.03), 0.755, -s * d * 0.2, mw, s, i + Math.round(Math.abs(x) * 3));
  if (n) { u.box(0, 0.757, s * d * 0.2, 0.42, 0.15, 0.018, '#202428', 'rubber'); u.box(0, 0.775, s * d * 0.2, 0.39, 0.12, 0.006, '#4a5157', 'paint'); u.rbox(s * 0.32, 0.757, s * d * 0.2, 0.06, 0.1, 0.03, '#202428', 'rubber', 0.02); }
  if (o.bare !== true) { mug(u, -w * 0.4, 0.755, s * d * 0.12, C.turbo); u.box(w * 0.36, 0.757, s * d * 0.1, 0.21, 0.3, 0.012, '#f4f3ee', 'paint', 0.12); u.box(w * 0.36, 0.769, s * d * 0.1, 0.15, 0.012, 0.01, C.turbo, 'paint', 0.7); }
  u.shade(0, 0, Math.max(w, d) * 0.7, 0.35);
  K.col.box(x, z, (ccw(yaw) ? w : d) / 2, (ccw(yaw) ? d : w) / 2);
}
// דלפק: רגלית שקועה, גוף עם לוחות, משטח עם שוליים. o.led — פס אור מתחת למשטח; o.mat/topMat
export function counter(K, x, z, w, d, yaw = 0, c = '#e8e4dc', top = '#4a4f55', h = 0.9, o = {}) {
  const u = unit(K, x, z, yaw), n = Math.max(1, Math.round(w / 0.62)), m = o.mat || (c === C.navy ? 'carpaint' : 'paint');
  u.box(0, 0, 0, w - 0.06, d - 0.12, 0.1, '#1d2023', 'rubber'); u.box(0, 0.1, 0, w, d, h - 0.1, c, m);
  for (const s of [-1, 1]) { for (let i = 0; i < n; i++) u.box(-w / 2 + (i + 0.5) * w / n, 0.15, s * (d / 2 + 0.006), w / n - 0.05, 0.014, h - 0.26, o.panel || c, o.panelMat || m); if (o.led !== false && (o.led || c === C.navy)) u.box(0, h - 0.055, s * (d / 2 + 0.012), w - 0.02, 0.012, 0.022, o.led || '#62C8F4', 'glow'); if (o.trim) u.box(0, 0.1, s * (d / 2 + 0.01), w, 0.016, 0.03, o.trim, 'gold'); }
  if (!(o.led || c === C.navy)) for (let i = 0; i < n; i++) for (const s of [-1, 1]) u.box(-w / 2 + (i + 0.5) * w / n + (w / n) * 0.34, h * 0.55, s * (d / 2 + 0.022), 0.014, 0.02, 0.13, '#8b939a', 'chrome');
  u.box(0, h, 0, w + 0.08, d + 0.1, 0.045, top, o.topMat || 'marble');
  K.col.box(x, z, (ccw(yaw) ? w : d) / 2, (ccw(yaw) ? d : w) / 2);
}
// עציץ: דקל קטן / פיקוס / לשון חמות (לפי המקום)
export function plant(K, x, z, s = 1, type = null) { greenery(K, x, z, s, type); K.col.box(x, z, 0.26 * s, 0.26 * s); }
// שעון קיר עגול: מסגרת, לוח לבן, 12 שנתות, מחוגים
export function clock(K, x, y, z, face = 'x+') {
  const yaw = { 'x+': Math.PI / 2, 'x-': -Math.PI / 2, 'z+': 0, 'z-': Math.PI }[face] || 0, u = unit(K, x, z, yaw, y);
  u.lathe(0, 0, 0, [[0.29, -0.01], [0.3, 0.03], [0.28, 0.05], [0.265, 0.035]], '#22272c', 'metal', 20, 'z'); u.lathe(0, 0, 0, [[0.27, 0.034], [0, 0.034]], '#f6f5ef', 'paint', 20, 'z');
  const q = (a, r0, r1, w, c, e) => { const s = Math.sin(a), k = Math.cos(a), P = (r, o) => [s * r + k * o, k * r - s * o, e]; u.quad(P(r0, -w), P(r0, w), P(r1, w), P(r1, -w), c, 'paint', true); };
  for (let i = 0; i < 12; i++) q(i * 0.5236, i % 3 ? 0.215 : 0.195, 0.24, i % 3 ? 0.005 : 0.009, '#2a2e33', 0.037);
  q(5.24, -0.03, 0.13, 0.011, '#15181b', 0.04); q(1.05, -0.04, 0.2, 0.008, '#15181b', 0.043); q(3.4, -0.05, 0.21, 0.003, '#c8312b', 0.046);
}
export function noticeBoard(K, x, y, z, w, h, text, face = FACE.door) {
  frame(K, x, y, z, w, h, face, '#6b4a2e', 'wood', 0.05);
  K.sign(x, y, z, w, h, K.text(text, { bg: '#caa56b', fg: '#2a1a0a', fg2: '#4a2f12', frame: '#6b4a2e' }), face, [0.4, 0.5], 256);
}
export function lockerRow(K, x0, z0, x1, z1, n, c = '#4a5058', side = 'x-') {
  // שורת לוקרים לאורך קטע (x0,z0)→(x1,z1); הדלתות פונות ל-side. כל דלת: פאה נפרדת, חריצי אוורור למעלה ולמטה, ידית, מספר
  const horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0), len = Math.hypot(x1 - x0, z1 - z0), wd = len / n, yaw = horiz ? (side === 'z+' ? 0 : Math.PI) : side === 'x+' ? Math.PI / 2 : -Math.PI / 2;
  const u = unit(K, (x0 + x1) / 2, (z0 + z1) / 2, yaw), door = o2(c);
  u.box(0, 0, -0.02, len, 0.5, 0.09, '#1d2023', 'rubber'); u.box(0, 0.09, 0, len, 0.52, 1.95, c, 'metal'); u.box(0, 2.04, 0, len + 0.04, 0.56, 0.04, c, 'metal');
  for (let k = 0; k < n; k++) {
    const lx = -len / 2 + (k + 0.5) * wd, dw = wd - 0.03, f = 0.284;
    u.box(lx, 0.12, 0.27, dw, 0.022, 1.88, door[k % door.length], 'carpaint');
    for (const y of [1.72, 1.78, 1.84, 0.24, 0.3]) u.quad([lx - dw * 0.28, y, f], [lx + dw * 0.28, y, f], [lx + dw * 0.28, y + 0.022, f], [lx - dw * 0.28, y + 0.022, f], '#0f1113', 'rubber');
    u.box(lx + dw * 0.36, 1.02, 0.292, 0.025, 0.03, 0.16, '#c9ced2', 'chrome'); u.quad([lx - 0.06, 1.56, f], [lx + 0.06, 1.56, f], [lx + 0.06, 1.63, f], [lx - 0.06, 1.63, f], '#f4f4f1', 'paint');
  }
  K.col.box((x0 + x1) / 2, (z0 + z1) / 2, horiz ? len / 2 : 0.3, horiz ? 0.3 : len / 2);
}
const o2 = (c) => (c === '#4a5058' ? ['#2f6fb0', '#2b66a3'] : [c]);
export function showerStall(K, x, z, yaw = 0, curtain = C.turbo) {
  const u = unit(K, x, z, yaw);
  u.box(0, 0, 0, 1.0, 1.7, 0.08, '#e9eef0', 'marble'); u.box(0, 0.08, 0.86, 1.0, 0.06, 2.1, '#d6e4ea', 'tile'); for (const s of [-1, 1]) u.box(s * 0.5, 0, 0.05, 0.05, 1.7, 2.18, '#e4eaed', 'tile');
  u.tube([[-0.5, 2.05, -0.8], [0.5, 2.05, -0.8]], 0.014, '#c9ced2', 'chrome', 5); for (let i = 0; i < 9; i++) u.tube([[-0.46 + i * 0.062, 2.04, -0.8], [-0.46 + i * 0.062, 0.2, -0.8 + (i % 2 ? 0.02 : -0.02)]], [0.028, 0.038], curtain, 'fabric', 5, { caps: false });
  u.tube([[0, 1.0, 0.82], [0, 2.1, 0.82], [0, 2.14, 0.6]], 0.016, '#c9ced2', 'chrome', 5); u.lathe(0, 2.1, 0.56, [[0, 0], [0.12, 0.005], [0.1, 0.03], [0.02, 0.06]], '#c9ced2', 'chrome', 12); u.lathe(0, 1.05, 0.8, [[0, 0], [0.04, 0.0], [0.04, 0.05], [0, 0.05]], '#c9ced2', 'chrome', 8);
  K.col.box(x, z, ccw(yaw) ? 0.5 : 0.9, ccw(yaw) ? 0.9 : 0.5);
}
export function basin(K, x, z, yaw = 0) {
  const u = unit(K, x, z, yaw);
  u.box(0, 0, 0.04, 0.56, 0.38, 0.72, '#7d5a3c', 'wood'); u.box(0.0, 0.1, -0.155, 0.012, 0.01, 0.58, '#3a2618', 'wood'); u.rbox(0, 0.72, 0, 0.62, 0.5, 0.13, '#f6f6f3', 'marble', 0.05); u.lathe(0, 0.852, -0.03, [[0.17, 0.004], [0, -0.0]], '#cfd6da', 'marble', 14);
  u.tube([[0, 0.85, 0.16], [0, 1.03, 0.16], [0, 1.05, 0.04], [0, 1.01, 0.02]], 0.014, '#d5dade', 'chrome', 6); u.box(0, 1.2, 0.24, 0.6, 0.02, 0.75, '#c9d9e0', 'mirror'); u.box(0, 1.98, 0.23, 0.5, 0.04, 0.04, '#fff4dc', 'glow'); K.col.box(x, z, 0.3, 0.3);
}

// ---------- ציוד מוסך ----------
// עמוד פלדה (פרופיל H): בסיס עם ברגים, מגן פינה צהוב־שחור, מטף ותיבת חשמל
export function pillar(K, x, z, h = 5.6) {
  const u = unit(K, x, z);
  for (const s of [-1, 1]) u.box(0, 0, s * 0.16, 0.36, 0.05, h, '#8f989f', 'metal'); u.box(0, 0, 0, 0.05, 0.3, h, '#7b848b', 'metal'); u.box(0, 0, 0, 0.62, 0.62, 0.04, '#5a6269', 'metal'); u.box(0, h, 0, 0.6, 0.6, 0.1, C.steel, 'metal');
  for (let k = 0; k < 6; k++) u.box(0, 0.05 + k * 0.2, 0, 0.42, 0.42, 0.2, k % 2 ? '#1b1d20' : C.yel, 'carpaint');
  extinguisher(K, x, 1.36, z - 0.3); K.sign(x, 2.0, z - 0.2, 0.26, 0.26, (g, w, q) => { g.fillStyle = '#c4161c'; g.fillRect(0, 0, w, q); g.strokeStyle = '#fff'; g.lineWidth = w * 0.06; g.strokeRect(w * 0.06, q * 0.06, w * 0.88, q * 0.88); g.fillStyle = '#fff'; g.fillRect(w * 0.4, q * 0.34, w * 0.2, q * 0.46); g.fillRect(w * 0.44, q * 0.2, w * 0.3, q * 0.08); }, FACE.door, [0.6, 0.7], 64);
  u.box(0, 1.35, 0.25, 0.3, 0.12, 0.42, '#c9ced2', 'metal'); u.box(0.06, 1.5, 0.315, 0.03, 0.01, 0.03, '#38e06a', 'glow'); K.col.box(x, z, 0.24, 0.24);
}
// מסגרת שער: עמודים עם פסי אזהרה, מסילות, ארגז גלילה עגול עם הדלת המגולגלת, מנוע ולוח לחצנים
export function gateFrame(K, x, z, w, h) {
  const u = unit(K, x, z);
  for (const s of [-1, 1]) { const px = s * (w / 2 + 0.15); u.box(px, 1.4, 0.16, 0.16, 0.2, h - 1.35, '#c9ced2', 'metal'); for (let k = 0; k < 4; k++) u.box(px, k * 0.35, 0.16, 0.18, 0.22, 0.35, k % 2 ? '#1b1d20' : C.yel, 'carpaint'); u.box(s * (w / 2 + 0.04), 0.1, 0.24, 0.05, 0.1, h - 0.1, '#6d747a', 'metal'); K.col.box(x + px, z + 0.16, 0.1, 0.12); }
  u.box(0, h, 0.16, w + 0.3, 0.3, 0.2, C.steel, 'metal'); u.tube([[-w / 2 - 0.05, h + 0.42, 0.4], [w / 2 + 0.05, h + 0.42, 0.4]], 0.24, '#aeb6bc', 'rib', 8); for (const s of [-1, 1]) u.box(s * (w / 2 + 0.1), h + 0.16, 0.38, 0.05, 0.52, 0.52, '#7b848b', 'metal');
  u.rbox(w / 2 - 0.3, h + 0.3, 0.72, 0.42, 0.24, 0.22, '#3a4046', 'metal', 0.04); u.box(0, h - 0.08, 0.2, w - 0.02, 0.05, 0.1, '#1b1d20', 'rubber'); u.box(0, h + 0.02, 0.32, w, 0.02, 0.06, C.red, 'carpaint');
  u.box(w / 2 + 0.15, 1.42, 0.3, 0.12, 0.08, 0.22, '#e9ecee', 'metal'); u.box(w / 2 + 0.15, 1.55, 0.345, 0.04, 0.01, 0.04, '#38e06a', 'glow'); u.box(w / 2 + 0.15, 1.47, 0.345, 0.04, 0.01, 0.04, '#ff5a3a', 'glow');
}
export function bayLabel(K, x, z, n, name, rot = Math.PI) {
  K.floorText(x, z, 3.4, 1.7, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(242,194,48,.95)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(242,194,48,.95)';
    g.font = `900 ${h * 0.5}px Arial`; g.fillText(String(n), w / 2, h * 0.38); g.font = `700 ${h * 0.17}px Arial`; g.fillText(name, w / 2, h * 0.8);
  }, rot);
}
// תעלת ניקוז: מסגרת נירוסטה וסורגים
export function drain(K, x, z, w = 5) {
  const u = unit(K, x, z); u.quad([-w / 2, 0.006, 0.14], [w / 2, 0.006, 0.14], [w / 2, 0.006, -0.14], [-w / 2, 0.006, -0.14], '#17191c', 'rubber');
  for (const s of [-1, 1]) u.quad([-w / 2, 0.012, s * 0.15 + 0.02], [w / 2, 0.012, s * 0.15 + 0.02], [w / 2, 0.012, s * 0.15 - 0.02], [-w / 2, 0.012, s * 0.15 - 0.02], '#9aa2a8', 'metal');
  const n = Math.round(w / 0.16); for (let k = 0; k <= n; k++) { const lx = -w / 2 + k * w / n; u.quad([lx - 0.022, 0.012, 0.13], [lx + 0.022, 0.012, 0.13], [lx + 0.022, 0.012, -0.13], [lx - 0.022, 0.012, -0.13], '#6f787f', 'metal'); }
}
// עגלת כלים: חמש מגירות עם ידיות, גלגלים, ידית דחיפה, משטח גומי עם כלים. החזית ל-‎-lz
export function toolTrolley(K, x, z, yaw = 0, c = C.red) {
  const u = unit(K, x, z, yaw);
  u.box(0, 0.14, 0, 0.86, 0.48, 0.74, c, 'carpaint'); u.box(0, 0.88, 0, 0.92, 0.54, 0.03, '#1b1d20', 'rubber'); for (const s of [-1, 1]) u.box(0, 0.9, s * 0.265, 0.94, 0.02, 0.05, c, 'carpaint');
  const H = [0.2, 0.16, 0.12, 0.1, 0.09]; let y = 0.16; for (const h of H) { u.box(0, y, -0.245, 0.8, 0.02, h - 0.012, c === C.red ? '#d63a33' : c, 'carpaint'); u.box(0, y + h - 0.04, -0.265, 0.7, 0.03, 0.02, '#d5dade', 'chrome'); y += h + 0.003; }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { u.lathe(a * 0.36, 0.06, b * 0.18, [[0, -0.02], [0.06, -0.02], [0.06, 0.02], [0, 0.02]], '#17191c', 'rubber', 6, 'x'); u.box(a * 0.36, 0.08, b * 0.18, 0.06, 0.06, 0.06, '#6d747a', 'metal'); }
  u.tube([[0.43, 0.72, -0.16], [0.53, 0.76, -0.16], [0.53, 0.76, 0.16], [0.43, 0.72, 0.16]], 0.014, '#d5dade', 'chrome', 5);
  u.tube([[-0.3, 0.925, -0.1], [-0.02, 0.925, -0.02]], 0.012, '#d5dade', 'chrome', 4); u.tube([[-0.25, 0.925, 0.05], [0.02, 0.925, 0.12]], 0.01, '#d5dade', 'chrome', 4); u.rbox(0.22, 0.91, 0.06, 0.2, 0.12, 0.09, '#28609a', 'carpaint', 0.02); u.tube([[0.1, 0.925, -0.16], [0.3, 0.925, -0.12]], 0.02, '#e0a020', 'carpaint', 5);
  u.shade(0, 0, 0.8, 0.6); K.col.box(x, z, ccw(yaw) ? 0.46 : 0.28, ccw(yaw) ? 0.28 : 0.46);
}
export function jackStands(K, x, z, n = 4, w = 1.8, d = 3) {
  const u = unit(K, x, z), pts = n === 4 ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [[-1, -1], [1, 1]];
  for (const [a, b] of pts.slice(0, n)) stand(u, a * w / 2, b * d / 2, 0.52);
}
// מדחס אוויר: מיכל עומד עם כיפה, רגליים, מד לחץ, ראש מנוע עם מגן רצועה וצינור; לידו יחידת ייבוש
export function compressor(K, x, z) {
  const u = unit(K, x, z);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; u.box(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36, 0.1, 0.1, 0.2, '#1f3f60', 'metal'); }
  u.lathe(0, 0.14, 0, [[0, 0], [0.24, 0.02], [0.4, 0.12], [0.42, 0.24], [0.42, 1.1], [0.4, 1.2], [0.24, 1.32], [0, 1.35]], '#2a66a0', 'carpaint', 12); u.lathe(0, 0.8, 0, [[0.424, 0], [0.424, 0.1]], C.yel, 'carpaint', 16);
  u.rbox(0.02, 1.47, 0, 0.5, 0.3, 0.26, '#3a4046', 'metal', 0.05); for (let i = 0; i < 4; i++) u.box(0.02, 1.52 + i * 0.045, 0, 0.54, 0.34, 0.014, '#8b939a', 'metal'); u.lathe(-0.3, 1.6, 0, [[0, -0.05], [0.2, -0.05], [0.2, 0.05], [0, 0.05]], '#c8312b', 'carpaint', 12, 'x');
  u.lathe(0, 1.05, -0.43, [[0, -0.04], [0.07, -0.04], [0.07, 0], [0, 0]], '#f4f4f1', 'paint', 10, 'z'); u.tube([[0.15, 1.4, -0.3], [0.45, 1.2, -0.35], [0.46, 0.4, -0.2], [0.3, 0.25, 0.55]], 0.018, '#17191c', 'rubber', 5);
  u.rbox(0, 0.05, 0.8, 0.5, 0.5, 0.34, C.red, 'carpaint', 0.05); u.box(0, 0.12, 0.545, 0.3, 0.01, 0.16, '#17191c', 'rubber'); u.shade(0, 0, 0.9, 0.7);
  K.col.box(x, z, 0.5, 0.5); K.col.box(x, z + 0.8, 0.25, 0.25);
}
// גלגלת צינור אוויר על קיר (הציר לאורך x כברירת מחדל — לקיר צד; axis 'z' — לקיר אחורי), צינור תלוי ואקדח
export function hoseReel(K, x, y, z, axis = 'x') {
  const u = unit(K, x, z, 0, y), P = [[0, -0.12], [0.34, -0.12], [0.34, -0.09], [0.2, -0.085], [0.2, 0.085], [0.34, 0.09], [0.34, 0.12], [0, 0.12]];
  u.lathe(0, 0, 0, P, '#2a5d8a', 'carpaint', 10, axis); u.lathe(0, 0, 0, [[0.2, -0.08], [0.3, -0.08], [0.3, 0.08], [0.2, 0.08]], '#d9a21e', 'rubber', 10, axis); u.box(0, 0.05, 0, 0.1, 0.1, 0.42, '#6d747a', 'metal');
  u.tube([[0, -0.28, 0.1], [0.02, -1.0, 0.14], [0.03, -1.7, 0.1]], 0.018, '#d9a21e', 'rubber', 5); u.box(0.03, -1.88, 0.1, 0.05, 0.12, 0.2, '#30353a', 'metal');
}
export function rimDraw(g, w, h, n = 12) {
  g.fillStyle = '#1b2430'; g.fillRect(0, 0, w, h);
  const cols = 6, rows = Math.ceil(n / cols), cw = w / cols, rh = h / rows;
  for (let i = 0; i < n; i++) {
    const cx = (i % cols + 0.5) * cw, cy = (Math.floor(i / cols) + 0.5) * rh, r = Math.min(cw, rh) * 0.42, sp = 4 + (i % 5) * 2;
    g.fillStyle = '#0c1118'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    g.fillStyle = i % 3 ? '#c9ced2' : '#e0b020'; g.beginPath(); g.arc(cx, cy, r * 0.82, 0, 7); g.fill();
    g.fillStyle = '#1b2430'; for (let k = 0; k < sp; k++) { const a = k * 6.283 / sp; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2); g.arc(cx, cy, r * 0.74, a + 0.12, a + 6.283 / sp - 0.12); g.closePath(); g.fill(); }
    g.fillStyle = '#6d747a'; g.beginPath(); g.arc(cx, cy, r * 0.17, 0, 7); g.fill();
  }
}
// מלגזה: משקולת מעוגלת, תא עם כלוב והגה, תורן כפול, שרשראות, מזלגות. שתי רשתות בלבד (גוף+תורן, עגלת המזלגות).
// מחזירה קבוצה (ממוקמת ב-(x,z)); הפנים — yaw. o.load — משטח עם ארגזים
export function forklift(K, x, z, yaw, o = {}) {
  const g = new THREE.Group(), Y = '#f2b200', D = '#2a2e33';
  g.add(part((u) => {
    u.rbox(0, 0.32, 0.98, 1.08, 0.72, 0.78, Y, 'carpaint', 0.12); u.rbox(0, 0.28, 0.2, 1.02, 1.3, 0.4, Y, 'carpaint', 0.06); u.box(0, 0.5, 0.86, 1.09, 0.5, 0.1, '#1b1d20', 'carpaint'); u.rbox(0, 0.68, -0.34, 0.9, 0.18, 0.5, Y, 'carpaint', 0.05);
    u.rbox(0, 0.72, 0.4, 0.52, 0.5, 0.14, '#1b1d20', 'leather', 0.05); u.rbox(0, 0.84, 0.64, 0.5, 0.12, 0.5, '#1b1d20', 'leather', 0.05, 0.15);
    for (const s of [-1, 1]) { u.tube([[s * 0.48, 0.7, -0.32], [s * 0.44, 2.1, -0.02], [s * 0.44, 2.12, 0.86], [s * 0.48, 1.0, 1.14]], 0.03, D, 'metal', 5); u.lathe(s * 0.46, 0.3, -0.34, [[0, -0.1], [0.24, -0.1], [0.3, -0.07], [0.3, 0.07], [0.24, 0.1], [0, 0.1]], '#1b1d20', 'rubber', 14, 'x'); u.lathe(s * 0.46, 0.25, 0.98, [[0, -0.09], [0.2, -0.09], [0.25, -0.06], [0.25, 0.06], [0.2, 0.09], [0, 0.09]], '#1b1d20', 'rubber', 14, 'x'); u.lathe(s * 0.565, 0.3, -0.34, mir([[0, -0.01], [0.14, -0.01], [0.14, 0.01], [0, 0.015]], s), '#e9ecee', 'metal', 10, 'x');
      u.box(s * 0.35, 0.1, -0.86, 0.09, 0.12, 2.0, '#4a5158', 'metal'); u.box(s * 0.25, 0.12, -0.88, 0.05, 0.08, 1.95, '#6d757c', 'metal'); u.tube([[s * 0.12, 0.2, -0.82], [s * 0.12, 1.9, -0.82]], 0.03, '#c9ced2', 'chrome', 6); u.box(s * 0.4, 1.96, -0.05, 0.12, 0.06, 0.09, '#fff6df', 'glow'); }
    for (let i = 0; i < 5; i++) u.box(0, 2.1, 0.02 + i * 0.2, 0.86, 0.04, 0.03, D, 'metal'); u.box(0, 2.02, -0.86, 0.8, 0.1, 0.08, '#4a5158', 'metal'); u.lathe(0, 2.13, 0.8, [[0.07, 0], [0.07, 0.1], [0, 0.13]], '#ff8a1a', 'glow', 8);
    const pts = []; for (let k = 0; k <= 10; k++) { const a = k / 10 * 6.28319; pts.push([Math.cos(a) * 0.15, 1.24 + Math.sin(a) * 0.05, 0.0 + Math.sin(a) * 0.14]); } u.tube(pts, 0.014, '#15181b', 'leather', 4, { caps: false }); u.tube([[0, 1.24, 0], [0, 0.98, -0.26]], 0.02, D, 'metal', 5);
    if (o.driver) { u.body([[0.86, 0.17, 0.15, 0.42], [1.05, 0.18, 0.12, 0.44], [1.3, 0.21, 0.13, 0.46], [1.42, 0.11, 0.08, 0.46]], '#d9b52c', 'fabric', { a: true }); u.ell(0, 1.6, 0.45, 0.077, 0.115, 0.095, '#c99673', 'skin', 8, 5); u.ell(0, 1.64, 0.46, 0.09, 0.11, 0.11, '#1f4f7a', 'fabric', 8, 3, 0.1, 1); for (const s of [-1, 1]) { u.tube([[s * 0.2, 1.36, 0.44], [s * 0.24, 1.14, 0.28], [s * 0.12, 1.24, 0.06]], [0.055, 0.045, 0.035], '#2d5f8a', 'fabric', 6); u.tube([[s * 0.1, 0.9, 0.36], [s * 0.12, 0.9, 0.0], [s * 0.12, 0.55, -0.1]], [0.08, 0.065, 0.05], '#22282f', 'fabric', 6); } }
  }));
  const mast = new THREE.Group(); mast.position.set(0, 0, -0.85); g.add(mast); const carriage = new THREE.Group(); mast.add(carriage);
  carriage.add(part((u) => {
    for (const s of [-1, 1]) { u.box(s * 0.32, 0.06, -0.56, 0.12, 1.08, 0.045, '#3a4046', 'metal'); u.box(s * 0.32, 0.06, -0.06, 0.12, 0.05, 0.56, '#3a4046', 'metal'); }
    for (const y of [0.2, 0.52]) u.box(0, y, -0.02, 0.98, 0.05, 0.09, '#2a2e33', 'metal'); for (let i = 0; i < 6; i++) u.box(-0.4 + i * 0.16, 0.6, -0.02, 0.025, 0.03, 0.55, '#2a2e33', 'metal'); u.box(0, 1.15, -0.02, 0.9, 0.04, 0.04, '#2a2e33', 'metal');
    if (o.load) { for (let i = 0; i < 5; i++) u.box(-0.44 + i * 0.22, 0.2, -0.62, 0.16, 1.0, 0.025, '#a5794a', 'wood'); for (const s of [-1, 0, 1]) u.box(s * 0.45, 0.11, -0.62, 0.09, 1.0, 0.09, '#8a6238', 'wood'); for (const [a, b, h, c] of [[-0.24, -0.4, 0.42, '#c49a5a'], [0.24, -0.4, 0.34, '#c9a24a'], [-0.24, -0.86, 0.34, '#b98f55'], [0.24, -0.86, 0.42, '#c49a5a'], [0, -0.62, 0.3, '#c9a24a']]) u.box(a, h === 0.3 ? 0.65 : 0.225, b, 0.44, 0.42, h, c, 'card'); }
  }));
  g.position.set(x, 0, z); g.rotation.y = yaw;
  return { group: g, carriage, mast };
}
export function addSparks(K, x, y, z, n = 8, color = '#ffb020') {
  const g = new THREE.Group(); const ms = [];
  for (let i = 0; i < n; i++) { const m = mbox(0.03, 0.03, 0.03, i % 3 ? color : '#fff2c0', { glow: true }); g.add(m); ms.push(m); }
  g.position.set(x, y, z);
  K.moving(g, (t) => { ms.forEach((m, i) => { const ph = (t * 3 + i * 0.37) % 1; m.visible = ((t * 7 + i) % 3) < 2; m.position.set(Math.sin(i * 2.1 + t * 5) * 0.25 * ph, -ph * 0.8 + 0.1, Math.cos(i * 1.7 + t * 4) * 0.25 * ph); }); });
}
export function spin(K, group, axis = 'y', rate = 1) { K.moving(group, (t) => { group.rotation[axis] = t * rate; }); }
export function wallBoard(K, x, y, z, w, h, draw, face = FACE.door, px = 768) { K.sign(x, y, z, w, h, draw, face, [0.3, 0.4], px); }
export { THREE, man, wheel };
