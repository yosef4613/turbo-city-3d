// פנים מוסך טורבו — ספריית רהיטים וציוד משותפת לשלבים 3–5 (על כלי K של kit.js). כל הדמויות גברים. הציר: x לאורך החזית, z פנימה, y למעלה.
// מערכת צירים של פריט מסובב: P(lx, lz) → [x, z]. yaw=0: lz פנימה (+z); yaw=π/2: lz → +x.
import * as THREE from 'three';
import { FACE } from './kit.js';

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
const ccw = (yaw) => (Math.abs(Math.cos(yaw)) > 0.5);

// ---------- ריהוט ----------
export function sofa(K, x, z, len, yaw, c = '#2f5a8a') {
  const P = at(x, z, yaw); const [px, pz] = P(0, 0), [bx, bz] = P(0, -0.38);
  K.box(px, 0.2, pz, len, 0.85, 0.28, c, { yaw }); K.box(bx, 0.36, bz, len, 0.18, 0.55, c, { yaw });
  for (const s of [-1, 1]) { const [ax, az] = P(s * (len / 2 - 0.1), 0); K.box(ax, 0.2, az, 0.2, 0.85, 0.55, c, { yaw }); }
  for (const k of [-1, 1]) { const [cx, cz] = P(k * len * 0.22, 0.05); K.box(cx, 0.48, cz, len * 0.36, 0.72, 0.1, '#e9e3d6', { yaw }); }
  K.col.box(px, pz, (ccw(yaw) ? len : 0.9) / 2, (ccw(yaw) ? 0.9 : len) / 2);
}
export function chair(K, x, z, yaw = 0, c = '#2f5a8a', solid = false) {
  const P = at(x, z, yaw); const [bx, bz] = P(0, -0.2);
  K.box(x, 0.44, z, 0.44, 0.44, 0.06, c, { yaw }); K.box(bx, 0.5, bz, 0.44, 0.06, 0.46, c, { yaw });
  for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) { const [lx, lz] = P(a, b); K.box(lx, 0, lz, 0.04, 0.04, 0.44, '#2a2d30', { metal: true }); }
  if (solid) K.col.box(x, z, 0.25, 0.25);
}
export function table(K, x, z, w, d, h = 0.74, c = '#d9c59a', yaw = 0) {
  K.box(x, h - 0.05, z, w, d, 0.05, c, { yaw });
  const P = at(x, z, yaw);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const [lx, lz] = P(sx * (w / 2 - 0.08), sz * (d / 2 - 0.08)); K.box(lx, 0, lz, 0.06, 0.06, h - 0.05, '#2a2d30', { metal: true }); }
  K.col.box(x, z, (ccw(yaw) ? w : d) / 2, (ccw(yaw) ? d : w) / 2);
}
export function desk(K, x, z, w, d, yaw = 0, c = C.wood, o = {}) {
  const P = at(x, z, yaw);
  K.box(x, 0.72, z, w, d, 0.05, o.top || C.woodL, { yaw });
  for (const s of [-1, 1]) { const [lx, lz] = P(s * (w / 2 - 0.05), 0); K.box(lx, 0, lz, 0.08, d - 0.05, 0.72, c, { yaw }); }
  const [bx, bz] = P(0, 0.4 * (d / 2)); K.box(bx, 0.3, bz, w - 0.1, 0.04, 0.4, c, { yaw });
  for (let i = 0; i < (o.screens || 0); i++) { const [mx, mz] = P((i - ((o.screens - 1) / 2)) * 0.62, -d * 0.25); K.box(mx, 0.77, mz, 0.5, 0.05, 0.04, '#222'); K.box(mx, 0.86, mz, 0.5, 0.03, 0.3, '#9fd3ea', { glow: true, yaw }); K.box(mx, 0.77, mz, 0.5, 0.03, 0.12, '#222', { yaw }); }
  K.col.box(x, z, (ccw(yaw) ? w : d) / 2, (ccw(yaw) ? d : w) / 2);
}
export function counter(K, x, z, w, d, yaw = 0, c = '#e8e4dc', top = '#4a4f55', h = 0.9) {
  K.box(x, 0, z, w, d, h, c, { yaw }); K.box(x, h, z, w + 0.06, d + 0.06, 0.05, top, { yaw });
  K.col.box(x, z, (ccw(yaw) ? w : d) / 2, (ccw(yaw) ? d : w) / 2);
}
export function plant(K, x, z, s = 1) {
  K.cyl(x, 0, z, 0.3 * s, 0.24 * s, 0.5 * s, 10, '#7a5a3a', { solid: true });
  K.box(x, 0.5 * s, z, 0.7 * s, 0.7 * s, 1.0 * s, '#3f7f3c'); K.box(x, 1.2 * s, z, 0.5 * s, 0.5 * s, 0.6 * s, '#4f9a47');
}
export function clock(K, x, y, z, face = 'x+') {
  const sx = face === 'x+' ? 1 : face === 'x-' ? -1 : 0, sz = face === 'z+' ? 1 : face === 'z-' ? -1 : 0;
  K.cyl(x, y, z, 0.27, 0.27, 0.04, 20, '#f6f6f2'); K.box(x + sx * 0.03, y + 0.1, z + sz * 0.03, 0.03 + (sx ? 0 : 0.2), 0.03 + (sz ? 0 : 0.2), 0.02, '#222');
}
export function noticeBoard(K, x, y, z, w, h, text, face = FACE.door) {
  K.sign(x, y, z, w, h, K.text(text, { bg: '#caa56b', fg: '#2a1a0a', fg2: '#4a2f12', frame: '#6b4a2e' }), face, [0.4, 0.5], 256);
}
export function lockerRow(K, x0, z0, x1, z1, n, c = '#4a5058', side = 'x-') {
  // שורת לוקרים לאורך קטע (x0,z0)→(x1,z1); הדלתות פונות ל-side
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, wd = Math.hypot(x1 - x0, z1 - z0) / n - 0.04;
    const horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    if (horiz) { K.box(x, 0, z, wd, 0.55, 2.0, c); const dz = side === 'z+' ? 0.29 : -0.29; K.box(x + wd * 0.35, 1.1, z + dz, 0.05, 0.03, 0.2, '#c9ced2', { metal: true }); K.box(x, 1.7, z + dz, wd * 0.6, 0.02, 0.14, '#f4f4f1'); }
    else { K.box(x, 0, z, 0.55, wd, 2.0, c); const dx = side === 'x+' ? 0.29 : -0.29; K.box(x + dx, 1.1, z + wd * 0.35, 0.03, 0.05, 0.2, '#c9ced2', { metal: true }); K.box(x + dx, 1.7, z, 0.02, wd * 0.6, 0.14, '#f4f4f1'); }
  }
  const horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  K.col.box((x0 + x1) / 2, (z0 + z1) / 2, horiz ? Math.abs(x1 - x0) / 2 : 0.3, horiz ? 0.3 : Math.abs(z1 - z0) / 2);
}
export function showerStall(K, x, z, yaw = 0, curtain = C.turbo) {
  const P = at(x, z, yaw); const [bx, bz] = P(0, 0.9);
  K.box(bx, 0, bz, 1.0, 0.06, 2.0, '#d6e4ea', { yaw }); const [cx, cz] = P(0, -0.8); K.box(cx, 0.2, cz, 0.95, 0.04, 1.9, curtain, { yaw });
  K.cyl(x, 2.15, z, 0.12, 0.12, 0.04, 10, '#c9ced2', { metal: true }); K.col.box(x, z, ccw(yaw) ? 0.5 : 0.9, ccw(yaw) ? 0.9 : 0.5);
}
export function basin(K, x, z, yaw = 0) {
  K.box(x, 0, z, 0.55, 0.45, 0.82, '#f4f4f1', { yaw, solid: true }); K.box(x, 0.82, z, 0.4, 0.34, 0.04, '#aeb4ba', { metal: true, yaw });
  const P = at(x, z, yaw); const [mx, mz] = P(0, 0.26); K.box(mx, 1.25, mz, 0.7, 0.03, 0.75, '#c8d8e0', { yaw });
}

// ---------- ציוד מוסך ----------
export function pillar(K, x, z, h = 5.6) {
  K.box(x, 0, z, 0.4, 0.4, h, '#c9ced2', { metal: true, solid: true });
  for (let k = 0; k < 7; k++) K.box(x, 0.2 + k * 0.28, z, 0.44, 0.44, 0.14, k % 2 ? C.dark : C.yel);
  K.box(x, h, z, 0.5, 0.5, 0.18, C.steel, { metal: true });
}
export function gateFrame(K, x, z, w, h) {
  K.box(x - w / 2 - 0.15, 0, z + 0.16, 0.16, 0.2, h + 0.05, C.yel, { solid: true }); K.box(x + w / 2 + 0.15, 0, z + 0.16, 0.16, 0.2, h + 0.05, C.yel, { solid: true });
  K.box(x, h, z + 0.16, w + 0.3, 0.3, 0.2, C.steel, { metal: true }); K.box(x, h + 0.22, z + 0.34, w + 0.2, 0.34, 0.34, '#8e969c', { metal: true });
  K.box(x, h + 0.24, z + 0.34, w + 0.3, 0.08, 0.06, C.red);
  for (const s of [-1, 1]) K.box(x + s * (w / 2 + 0.05), 0.2, z + 0.22, 0.08, 0.08, h - 0.2, '#6d747a', { metal: true });
}
export function bayLabel(K, x, z, n, name, rot = Math.PI) {
  K.floorText(x, z, 3.4, 1.7, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(242,194,48,.95)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(242,194,48,.95)';
    g.font = `900 ${h * 0.5}px Arial`; g.fillText(String(n), w / 2, h * 0.38); g.font = `700 ${h * 0.17}px Arial`; g.fillText(name, w / 2, h * 0.8);
  }, rot);
}
export function drain(K, x, z, w = 5) {
  K.box(x, 0.004, z, w, 0.28, 0.01, '#363b40'); for (let k = -10; k <= 10; k++) K.box(x + k * (w / 21), 0.011, z, 0.04, 0.26, 0.004, '#575d63');
}
export function toolTrolley(K, x, z, yaw = 0, c = C.red) {
  K.box(x, 0, z, 0.9, 0.5, 0.85, c, { yaw, solid: true }); K.box(x, 0.85, z, 0.95, 0.55, 0.05, C.dark, { yaw });
  const P = at(x, z, yaw); for (let k = 0; k < 4; k++) { const [dx, dz] = P(0, -0.26); K.box(dx, 0.1 + k * 0.2, dz, 0.7, 0.02, 0.1, '#e3e3e3', { yaw }); }
}
export function jackStands(K, x, z, n = 4, w = 1.8, d = 3) {
  const pts = n === 4 ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [[-1, -1], [1, 1]];
  for (const [a, b] of pts.slice(0, n)) { K.cyl(x + a * w / 2, 0, z + b * d / 2, 0.17, 0.05, 0.5, 6, C.yel); }
}
export function compressor(K, x, z) { K.cyl(x, 0, z, 0.5, 0.5, 1.5, 14, '#2a5d8a', { solid: true }); K.cyl(x, 1.5, z, 0.3, 0.2, 0.2, 12, '#9aa2a8'); K.box(x, 0.3, z + 0.8, 0.5, 0.5, 0.3, C.red, { solid: true }); }
export function hoseReel(K, x, y, z) { K.cyl(x, y, z, 0.34, 0.34, 0.24, 14, '#2a2d30'); K.cyl(x, y + 0.02, z, 0.2, 0.2, 0.2, 12, C.yel); }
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
// מלגזה: גוף צהוב, תורן, מזלגות, מגן עליון, גלגלים. מחזירה קבוצה (ממוקמת ב-(x,z)); הפנים — yaw
export function forklift(K, x, z, yaw, o = {}) {
  const g = new THREE.Group();
  const add = (m, px, py, pz) => { m.position.set(px, py, pz); g.add(m); return m; };
  add(mbox(1.1, 0.7, 1.9, '#f2b200'), 0, 0.65, 0.3); add(mbox(1.0, 0.3, 0.7, '#2a2d30'), 0, 0.95, 0.5); add(mbox(0.5, 0.06, 0.5, '#30343a'), 0, 1.05, 0.6);
  for (const sx of [-0.5, 0.5]) { add(mbox(0.06, 1.15, 0.06, '#30343a'), sx, 1.7, 1.0); add(mbox(0.06, 1.15, 0.06, '#30343a'), sx, 1.7, -0.1); }
  add(mbox(1.1, 0.05, 1.2, '#30343a'), 0, 2.28, 0.45);
  for (const sx of [-0.45, 0.45]) { add(mcyl(0.3, 0.3, 0.2, '#1b1d20', 12), sx, 0.3, -0.35).rotation.z = Math.PI / 2; add(mcyl(0.26, 0.26, 0.2, '#1b1d20', 12), sx, 0.26, 1.0).rotation.z = Math.PI / 2; }
  const mast = new THREE.Group(); add(mast, 0, 0, -0.85);
  for (const sx of [-0.35, 0.35]) { const p = mbox(0.08, 2.4, 0.1, '#4a5058'); p.position.set(sx, 1.2, 0); mast.add(p); }
  const carriage = new THREE.Group(); mast.add(carriage);
  for (const sx of [-0.35, 0.35]) { const f = mbox(0.12, 0.05, 1.1, '#30343a'); f.position.set(sx, 0.1, -0.5); carriage.add(f); }
  const back = mbox(1.0, 0.8, 0.05, '#30343a'); back.position.set(0, 0.5, -0.02); carriage.add(back);
  if (o.load) { const box = mbox(0.9, 0.5, 0.9, '#c9a24a'); box.position.set(0, 0.4, -0.55); carriage.add(box); }
  g.position.set(x, 0, z); g.rotation.y = yaw;
  return { group: g, carriage, mast };
}
export function addSparks(K, x, y, z, n = 8, color = '#ffb020') {
  const g = new THREE.Group(); const ms = [];
  for (let i = 0; i < n; i++) { const m = mbox(0.04, 0.04, 0.04, color, { glow: true }); g.add(m); ms.push(m); }
  g.position.set(x, y, z);
  K.moving(g, (t) => { ms.forEach((m, i) => { const ph = (t * 3 + i * 0.37) % 1; m.visible = ((t * 7 + i) % 3) < 2; m.position.set(Math.sin(i * 2.1 + t * 5) * 0.25 * ph, -ph * 0.8 + 0.1, Math.cos(i * 1.7 + t * 4) * 0.25 * ph); }); });
}
export function spin(K, group, axis = 'y', rate = 1) { K.moving(group, (t) => { group.rotation[axis] = t * rate; }); }
export function wallBoard(K, x, y, z, w, h, draw, face = FACE.door, px = 768) { K.sign(x, y, z, w, h, draw, face, [0.3, 0.4], px); }
export { THREE };
