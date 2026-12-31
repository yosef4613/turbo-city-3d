// "שומר האור" · האי בסערה — מה שרואים: בית הסירות, הבאר, הגינה, סככת העצים, המצפה, פעמון הערפל, החוף, פתח המערה והשרשרת שעל הדלת.
// הכול נבנה על הצוק האמיתי שסביב המגדלור (AT ב-l1_island.js), חי רק בזמן הלילה הזה, ונמחק כולו ב-dispose.
import { AT, BUOYS, COLORS, DEPTH, MAXD, MOUNDS, SIGNS, BELL, glyph, mound, buoyOrder } from './l1_island.js';
import { Out, part, plate, halos, pools } from '../outbuild.js';

const WOOD = '#8a6440', WD = '#5b3f28', STONE = '#8d8778', STD = '#6b665b', IRON = '#4a4f52', ROPE = '#c9a56a', SAND = '#d9c08a', BR = '#c79a42';
const FN = 'Rubik,"Arial Hebrew",Arial,sans-serif';
const img = {}; // ציורי SVG קטנים → תמונה (פעם אחת)
const drawGlyph = (g, name, x, y, s, m) => { const k = name; if (!img[k]) { img[k] = new Image(); img[k].src = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" width="120" height="120">${glyph(name, '#2b1c10')}</svg>`); } const I = img[k], go = () => g.drawImage(I, x - s / 2, y - s / 2, s, s); if (I.complete && I.naturalWidth) go(); else I.addEventListener('load', () => m.redraw && m.redraw(), { once: true }); };

export function build({ THREE, H, mats, mode, own }) {
  const root = new THREE.Group(), solids = [], h = { pose: {}, ring: 0, hoist: null }, mat = mats.facade, o = new Out(H), hal = [], pool = [];
  const solid = (x, z, w, d, top = 2.4) => solids.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y0: H(x, z) - 1, y1: H(x, z) + top });
  const add = (m) => { root.add(m); return m; }, mv = (x, y, z, yaw, fn) => add(part(H, mat, x, y, z, yaw, fn));
  const post = (x, z, r = 5) => { o.at(x, z).box(0, -0.3, 0, 0.1, 2.35, 0.1, WD).box(0.16, 1.98, 0, 0.42, 0.06, 0.06, WD).lantern(0.32, 1.62, 0); hal.push([x + 0.32, H(x, z) + 1.78, z, 2.3]); pool.push([x + 0.3, z, r]); };

  // ---------- פנסים לאורך השביל: מהדלת אל הבאר, הגינה, המצפה, בית הסירות והפעמון ----------
  for (const [x, z] of [[205.4, 2046.6], [209.5, 2057.5], [202.6, 2036.4], [192, 2036.5], [181.6, 2024.8], [185.2, 2048.5], [180.8, 2059.6], [175.6, 2010.5], [175.4, 1990], [171.6, 2066]]) post(x, z);

  // ---------- בית הסירות: פתוח כולו אל המגדלור ----------
  { const [x, z, yaw] = AT.shed, W = 5.2, D = 4, y = Math.max(H(x - 2, z - 2.6), H(x + 2, z + 2.6), H(x + 2, z - 2.6), H(x - 2, z + 2.6)) + 0.05; h.shedY = y;
    o.at(x, z, yaw, y); o.box(0, -1.2, 0, W + 0.2, 1.2, D + 0.2, STONE);
    for (let i = 0; i < 9; i++) { o.box(-W / 2 + 0.03, 0.02 + i * 0.29, 0, 0.09, 0.27, D, i % 2 ? '#a5583f' : '#97503a'); o.box(W / 2 - 0.03, 0.02 + i * 0.29, 0, 0.09, 0.27, D, i % 2 ? '#97503a' : '#a5583f'); }
    for (const s of [-1, 1]) { o.box(s * (W / 2 - 0.05), 0, -D / 2 + 0.08, 0.2, 2.75, 0.2, '#efe7d4'); o.quad([s * (W / 2 + 0.35), 2.45, -D / 2 - 0.5], [s * (W / 2 + 0.35), 2.45, D / 2 + 0.3], [0, 3.75, D / 2 + 0.3], [0, 3.75, -D / 2 - 0.5], '#4b5a5e'); }
    o.box(0, 2.6, -D / 2 + 0.06, W, 0.2, 0.2, '#efe7d4'); for (const zz of [-D / 2 + 0.04, D / 2 - 0.02]) o.quad([-W / 2, 2.68, zz], [W / 2, 2.68, zz], [0, 3.68, zz], [0, 3.68, zz], '#8f4b36');
    const sg = add(plate(own, 1.9, 0.42, 512, (g, w, q) => { g.fillStyle = '#efe7d4'; g.fillRect(0, 0, w, q); g.strokeStyle = '#2c4f6e'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, q - 16); g.fillStyle = '#2c4f6e'; g.font = `900 ${q * 0.56}px ${FN}`; g.fillText('בית הסירות', w / 2, q * 0.54); })); { const p = o.P(0, -D / 2 - 0.06); sg.position.set(p[0], y + 2.95, p[1]); sg.rotation.y = -yaw; }
    // הפנים פעמיים: חשוך, ומואר מהפנס
    h.shedIn = [0.0, 0.62].map((k) => { const q = new Out(H); q.k = k; q.at(x, z, yaw, y); q.box(0, 0, 0, W - 0.1, 0.04, D, '#7b5a3c'); for (let i = 0; i < 12; i++) q.box(-W / 2 + 0.27 + i * 0.425, 0.04, D / 2 - 0.05, 0.41, 2.6, 0.08, i % 2 ? '#9a7049' : '#8c6541');
      q.box(0, 1.95, D / 2 - 0.13, 4.4, 0.09, 0.08, WD); const L = BUOYS[mode], gap = Math.min(0.95, 4 / L.length); L.forEach((b, i) => { const bx = 0.25 + (i - (L.length - 1) / 2) * -gap; q.rod([bx, 1.9, D / 2 - 0.2], [bx, 1.7, D / 2 - 0.3], 0.02, ROPE); q.ball(bx, 1.45, D / 2 - 0.36, 0.27, COLORS.find((c) => c.n === b.c).hex); q.cyl(bx, 1.41, D / 2 - 0.36, 0.285, 0.285, 0.07, '#f4efe0', 14); });
      for (const s of [-1, 1]) q.rod([s * 2.35, 0.1, D / 2 - 0.35], [s * 2.2, 2.2, D / 2 - 0.2], 0.035, '#c9a878'); for (let i = 0; i < 3; i++) q.cyl(-1.75, 0.04 + i * 0.1, 1.0, 0.36 - i * 0.03, 0.36 - i * 0.03, 0.1, ROPE, 14); q.cyl(-1.9, 0.04, -0.6, 0.32, 0.3, 0.75, '#6d4a2b', 12); return add(q.mesh(mat, 'keeper-shed')); });
    BUOYS[mode].forEach((b, i, L) => { const gap = Math.min(0.95, 4 / L.length), p = o.P(0.25 + (i - (L.length - 1) / 2) * -gap, D / 2 - 0.66), m = add(plate(own, 0.26, 0.26, 128, (g, w) => { g.fillStyle = '#faf4e2'; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill(); g.fillStyle = '#15110c'; g.font = `900 ${w * 0.74}px ${FN}`; g.fillText(String(b.n), w / 2, w * 0.55); }, { clear: true, tint: '#fff' })); m.position.set(p[0], y + 1.45, p[1]); m.rotation.y = -yaw; (h.nums ||= []).push(m); });
    // תיבת הציוד: גוף ומכסה
    { const p = o.P(1.15, 1.05); h.chest = mv(p[0], y + 0.04, p[1], yaw, (q) => { q.k = 0.4; q.box(0, 0, 0, 1.15, 0.5, 0.62, '#3f6b73'); for (const s of [-0.45, 0.45]) q.box(s, 0, 0, 0.08, 0.52, 0.65, BR); buoyOrder(mode).forEach((c, i, L) => q.cyl((i - (L.length - 1) / 2) * 0.2, 0.2, -0.34, 0.075, 0.075, 0.12, COLORS[0].hex, 10)); }); h.lid = mv(p[0] - 0, y + 0.56, p[1], yaw, (q) => { q.k = 0.4; q.box(0, 0, -0.31, 1.2, 0.14, 0.66, '#4a7d86'); q.box(0, 0.02, -0.66, 0.16, 0.16, 0.05, BR); }); const e = o.P(1.15, 1.36); h.lid.position.x = e[0]; h.lid.position.z = e[1]; }
    { const p = o.P(2.35, -2.35), X = p[0], Z = p[1]; o.box(2.35, 2.05, -2.2, 0.06, 0.06, 0.5, WD); h.lampOff = mv(X, y + 1.62, Z, 0, (q) => { q.k = 0.5; q.lantern(0, 0, 0, false); }); h.lampOn = mv(X, y + 1.62, Z, 0, (q) => q.lantern(0, 0, 0)); h.lampHalo = add(halos(own, [[X, y + 1.78, Z, 3], [o.P(0.4, 1)[0], y + 1.9, o.P(0.4, 1)[1], 4.6]])); }
    const [bx, bz] = o.P(0, D / 2), [lx, lz] = o.P(-W / 2, 0), [rx, rz] = o.P(W / 2, 0); solid(bx, bz, 0.3, W, 3); solid(lx, lz, D, 0.3, 3); solid(rx, rz, D, 0.3, 3); { const p = o.P(1.15, 1.05); solid(p[0], p[1], 0.7, 1.2, 0.6); }
  }

  // ---------- סירת המשוטים על החול ----------
  { const [x, z] = AT.boat; o.at(x, z, 0.35, H(x, z) - 0.02); const S = [[-1.9, 0.12, 0.75], [-1.2, 0.62, 0.62], [0, 0.78, 0.58], [1.2, 0.66, 0.62], [2.0, 0.42, 0.72]];
    for (let i = 0; i < 4; i++) { const [a, wa, ya] = S[i], [b, wb, yb] = S[i + 1]; for (const s of [-1, 1]) { o.quad([s * wa * 0.55, 0.02, a], [s * wb * 0.55, 0.02, b], [s * wb, yb, b], [s * wa, ya, a], ['#3f7fa0', 0.24]); o.rod([s * wa, ya, a], [s * wb, yb, b], 0.035, ['#efe7d4', 0.3]); } o.quad([-wa * 0.55, 0.05, a], [wa * 0.55, 0.05, a], [wb * 0.55, 0.05, b], [-wb * 0.55, 0.05, b], WOOD); }
    o.quad([-0.42, 0.02, 2], [0.42, 0.02, 2], [0.42, 0.72, 2], [-0.42, 0.72, 2], '#3f7fa0'); for (const q of [-0.7, 0.75]) o.box(0, 0.42, q, 1.25, 0.05, 0.3, ['#b98a58', 0.28]); for (const s of [-1, 1]) o.rod([s * 0.3, 0.5, -1.2], [s * 0.45, 0.56, 1.7], 0.03, '#d9b982'); solid(x, z, 1.8, 3.8, 0.8); }

  // ---------- הבאר, הכננת, הסרגל והאדן ----------
  { const [x, z] = AT.well, y = H(x, z); o.at(x, z, 0, y); const F = -1; // הפנים אל הדרום (‎+z): שם עומדים, ומשם מצלמים
    void F; for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) { const a = ((i + (r % 2) / 2) / 12) * Math.PI * 2; o.at(x + Math.cos(a) * 0.98, z + Math.sin(a) * 0.98, a + Math.PI / 2, y - 0.3).box(0, r * 0.3, 0, 0.5, 0.285, 0.34, (i + r) % 3 ? [STONE, 0.26] : [STD, 0.26]); }
    o.at(x, z, 0, y); o.cyl(0, 0.35, 0, 0.84, 0.84, 0.02, '#0a1218', 20); for (const s of [-1, 1]) o.box(s * 1.05, 0, 0, 0.14, 2.4, 0.14, WD); o.box(0, 2.0, 0, 2.3, 0.12, 0.12, WD); o.cyl(0, 1.98, 0, 0.09, 0.09, 0.16, IRON);
    for (const s of [-1, 1]) o.quad([-1.45, 2.3, s * 0.95], [1.45, 2.3, s * 0.95], [1.45, 3.05, 0], [-1.45, 3.05, 0], ['#8a4a38', 0.22]);
    // לוח הכננת עם הסרגל, מימין לבאר, פונה דרומה
    o.at(x + 2.2, z + 0.35, Math.PI, y); o.box(0, 0, 0, 0.12, 2.1, 0.12, WD).box(-0.95, 0, 0, 0.12, 2.1, 0.12, WD).box(-0.48, 0.7, 0.05, 1.1, 1.4, 0.06, WOOD).box(-0.48, 2.08, 0, 1.3, 0.08, 0.3, WD);
    const px = x + 2.2, pz = z + 0.35; const rul = add(plate(own, 0.34, 1.24, 128, (g, w, q) => { g.fillStyle = '#efe2be'; g.fillRect(0, 0, w, q); g.fillStyle = '#2a1c10'; g.font = `800 ${w * 0.3}px ${FN}`; for (let i = 0; i <= MAXD; i++) { const yy = 22 + (i * (q - 44)) / MAXD; g.fillText(String(i), w * 0.62, yy); g.fillRect(w * 0.1, yy - 1.5, w * 0.22, 3); } if (mode === 'easy') { g.fillStyle = '#c33a2a'; g.fillRect(w * 0.02, 22 + (DEPTH * (q - 44)) / MAXD - 9, w * 0.3, 18); } }, { tint: '#fff6e0' }));
    rul.position.set(px + 0.72, y + 1.4, pz + 0.03); rul.rotation.y = Math.PI; h.ry = (v) => y + 1.4 + 0.62 - ((22 + (v * (467 - 44)) / MAXD) / 467) * 1.24; h.ptr = mv(px + 0.94, h.ry(0), pz + 0.1, Math.PI, (q) => { q.k = 0.6; q.box(0, -0.02, 0, 0.16, 0.05, 0.06, '#e0392b'); });
    h.crank = mv(px + 0.28, y + 1.62, pz + 0.12, Math.PI, (q) => { q.k = 0.5; q.box(0, -0.03, 0, 0.36, 0.06, 0.05, IRON).box(0.16, -0.03, -0.1, 0.06, 0.06, 0.2, BR).box(0, -0.06, 0.02, 0.12, 0.12, 0.08, BR); }); h.brake = mv(px + 0.28, y + 1.0, pz + 0.12, Math.PI, (q) => { q.k = 0.5; q.box(0, 0, 0, 0.06, 0.34, 0.05, IRON).box(0, 0.3, 0, 0.1, 0.1, 0.1, '#c33a2a'); });
    h.rope = mv(x, y + 2, z, 0, (q) => { q.k = 0.6; q.box(0, -1, 0, 0.03, 1, 0.03, ROPE); }); h.mag = mv(x, y + 1.8, z, 0, (q) => { q.k = 0.6; q.box(0, -0.12, 0, 0.2, 0.16, 0.12, '#d0392c').box(-0.07, -0.2, 0, 0.06, 0.09, 0.12, '#d5d9dc').box(0.07, -0.2, 0, 0.06, 0.09, 0.12, '#d5d9dc'); }); h.box = mv(x, y, z, 0, (q) => { q.k = 0.6; q.box(0, 0, 0, 0.42, 0.24, 0.28, '#8a8f96').box(0, 0.24, 0, 0.44, 0.05, 0.3, '#b9bfc5'); }); h.shoe = mv(x, y, z, 0, (q) => { q.k = 0.6; q.box(-0.11, 0, 0, 0.05, 0.26, 0.05, IRON).box(0.11, 0, 0, 0.05, 0.26, 0.05, IRON).box(0, 0.24, 0, 0.27, 0.05, 0.05, IRON); }); h.wy = y;
    const nt = add(plate(own, 0.34, 0.42, 128, (g, w, q) => { g.fillStyle = '#f4e8c6'; g.fillRect(0, 0, w, q); g.strokeStyle = '#6b5a3a'; g.lineWidth = 4; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(w * 0.86, 30 + i * 24); g.lineTo(w * (0.16 + (i % 2) * 0.2), 30 + i * 24); g.stroke(); } }, { tint: '#fff3d8' })); nt.position.set(x - 1.05, y + 1.5, z + 0.09); nt.rotation.y = Math.PI;
    o.at(x - 2.6, z, 0, y); o.box(0, -0.2, 0, 1.1, 0.75, 0.62, [STONE, 0.26]).box(0, 0.55, 0, 1.24, 0.12, 0.74, ['#a39c8a', 0.28]); h.ledgeBox = mv(x - 2.6, y + 0.67, z, 0.2, (q) => { q.k = 0.5; q.box(0, 0, 0, 0.42, 0.24, 0.28, '#8a8f96').box(0, 0.24, 0, 0.44, 0.05, 0.3, '#b9bfc5'); });
    solid(x, z, 2.3, 2.2, 1.1); solid(x + 1.75, z + 0.35, 1.2, 0.4, 2); solid(x - 2.6, z, 1.2, 0.7, 0.8); h.pose.well = { cam: { x: x + 1.15, y: y + 2.1, z: z + 3.6, fov: 46 }, look: { x: x + 0.95, y: y + 1.3, z } }; }

  // ---------- הגינה: ערוגות ושלטים ----------
  { const [x, z] = AT.garden, L = SIGNS[mode], n = 4; for (let i = 0; i < n; i++) { const gx = x + (i - (n - 1) / 2) * 1.95, gy = H(gx, z); o.at(gx, z, 0, gy); o.box(0, -0.4, 0, 1.6, 0.62, 2, WOOD).box(0, 0.2, 0, 1.46, 0.06, 1.86, '#4b3526');
      for (let k = 0; k < 6; k++) { const vx = -0.45 + (k % 3) * 0.45, vz = -0.5 + Math.floor(k / 3) * 0.95; if (i % 2) { o.ball(vx, 0.36, vz, 0.19, ['#6aa046', 0.2], 0.8, 8); } else { o.cyl(vx, 0.24, vz, 0.16, 0.02, 0.4, ['#3f8a3a', 0.2], 6).ball(vx + 0.05, 0.38, vz + 0.08, 0.07, ['#d8452a', 0.3], 1, 6); } }
      if (i < L.length) { o.box(0, 0, 1.3, 0.08, 0.95, 0.08, WD).box(0, 0.72, 1.36, 0.62, 0.52, 0.05, ['#c8a878', 0.3]); const hold = {}, m = add(plate(own, 0.56, 0.46, 128, (g, w, q) => { g.fillStyle = '#d8bd8e'; g.fillRect(0, 0, w, q); drawGlyph(g, L[i], w / 2, q / 2, q * 0.86, hold); }, { tint: '#fff0d4' })); hold.redraw = m.redraw; m.position.set(gx, gy + 0.98, z + 1.4); m.rotation.y = Math.PI; }
      solid(gx, z, 1.6, 2, 0.5); }
    const sx = x + 4.2, sy = H(sx, z); h.shovel = mv(sx, sy, z + 0.2, 0, (q) => { q.k = 0.42; q.rod([0, 0.35, 0.25], [0.02, 1.4, -0.05], 0.03, '#c79a5e').box(0.02, 1.38, -0.05, 0.24, 0.06, 0.05, WD).box(0, 0.02, 0.3, 0.28, 0.38, 0.05, '#a5abb2'); }); }

  // ---------- סככת העצים ----------
  { const [x, z] = AT.wood, y = H(x, z); o.at(x, z, 0, y); for (const s of [-1, 1]) { o.box(s * 1.8, -0.4, -0.8, 0.14, 2.6, 0.14, WD).box(s * 1.8, -0.4, 0.8, 0.14, 2.9, 0.14, WD); } o.quad([-2.2, 2.2, -1.3], [2.2, 2.2, -1.3], [2.2, 2.62, 1.2], [-2.2, 2.62, 1.2], '#5a4a3a'); o.box(0, -0.2, 0.85, 3.6, 2.4, 0.07, WOOD);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9 - r; i++) { const lx = -1.5 + r * 0.17 + i * 0.36; o.box(lx, 0.02 + r * 0.3, 0.1, 0.3, 0.27, 1.1, (i + r) % 2 ? '#7a5434' : '#8a6340').box(lx, 0.06 + r * 0.3, -0.46, 0.22, 0.19, 0.03, ['#d8b27a', 0.26]); }
    h.map = mv(x + 0.5, y + 0.98, z - 0.5, 0.2, (q) => { q.k = 0.75; q.box(0, 0, 0, 0.42, 0.3, 0.02, '#f0e0b0').box(0.05, 0.1, -0.015, 0.16, 0.04, 0.01, '#b02a22'); }); solid(x, z + 0.2, 3.8, 1.6, 2.2); post(x - 2.7, z - 1.2, 4); }

  // ---------- המצפה: טלסקופ וספסל מול הים ----------
  { const [x, z] = AT.scope, y = H(x, z); o.at(x, z, -Math.PI / 2, y + 0.16); o.cyl(0, -0.8, 0, 2.2, 2.2, 0.88, STONE, 18); const Y = 0.08; for (const a of [0, 2.1, 4.2]) o.rod([Math.sin(a) * 0.5, Y, Math.cos(a) * 0.5], [0, 1.25, 0], 0.03, ['#7a5432', 0.3]); o.cyl(0, 1.2, 0, 0.07, 0.09, 0.14, BR); o.rod([0, 1.3, 0.55], [0, 1.52, -0.75], 0.07, [BR, 0.35]); o.rod([0, 1.45, -0.45], [0, 1.55, -0.85], 0.095, ['#8a6a30', 0.35]); o.rod([0, 1.29, 0.6], [0, 1.27, 0.72], 0.045, IRON);
    o.box(1.55, 0.08, 0.6, 0.45, 0.45, 1.5, WOOD); solid(x, z, 0.7, 0.7, 1.5); }

  // ---------- פעמון הערפל ----------
  { const [x, z] = AT.bell, y = H(x, z); o.at(x, z, Math.PI / 2, y); o.box(-0.9, -0.4, 0, 0.18, 3.5, 0.18, WD).box(0.9, -0.4, 0, 0.18, 3.5, 0.18, WD).box(0, 2.95, 0, 2.2, 0.18, 0.2, WD); for (const s of [-1, 1]) o.quad([-1.25, 3.05, s * 0.6], [1.25, 3.05, s * 0.6], [1.25, 3.5, 0], [-1.25, 3.5, 0], '#4b5a5e');
    h.bell = mv(x, y + 2.95, z, Math.PI / 2, (q) => { q.k = 0.42; q.cyl(0, -0.2, 0, 0.05, 0.05, 0.2, IRON); for (const [a, r0, r1, t] of [[-0.95, 0.5, 0.42, 0.12], [-0.83, 0.42, 0.33, 0.28], [-0.55, 0.33, 0.27, 0.22], [-0.33, 0.27, 0.1, 0.14]]) q.cyl(0, a, 0, r0, r1, t, BR, 16); q.ball(0, -1.0, 0, 0.09, IRON, 1, 8); });
    h.ropes = [[-0.42, 0.018, '#e6cf9a'], [0.42, 0.04, '#b98d4e']].map(([lx, t, c]) => { const p = o.P(lx, -0.12); return mv(p[0], y + 2.9, p[1], Math.PI / 2, (q) => { q.k = 0.5; q.box(0, -1.95, 0, t * 2, 1.95, t * 2, c).box(0, -2.1, 0, t * 4, 0.16, t * 4, c); }); });
    o.at(x + 0.2, z - 1.7, Math.PI / 2, H(x + 0.2, z - 1.7)); o.box(0, -0.3, 0, 0.1, 1.5, 0.1, WD); const m = add(plate(own, 1.25, 0.5, 512, (g, w, q) => { g.fillStyle = '#e8d6ac'; g.fillRect(0, 0, w, q); g.strokeStyle = '#5b3f28'; g.lineWidth = 10; g.strokeRect(6, 6, w - 12, q - 12); g.fillStyle = '#2a1c10'; g.font = `800 ${q * 0.24}px ${FN}`; g.fillText('שלום לספינה', w / 2, q * 0.27); let bx = w / 2 - BELL[mode].reduce((s, k) => s + (k === 's' ? 40 : 74), 0) / 2; for (const k of BELL[mode]) { if (k === 's') { g.beginPath(); g.arc(bx + 16, q * 0.66, 15, 0, 7); g.fill(); bx += 40; } else { g.fillRect(bx, q * 0.66 - 12, 62, 24); bx += 74; } } }, { tint: '#fff0d4' })); m.position.set(x + 0.28, H(x + 0.2, z - 1.7) + 1.35, z - 1.7); m.rotation.y = -Math.PI / 2;
    h.bellShell = mv(x, y, z, 0, (q) => { q.k = 0.9; shell(q, 0.2); }); h.by = y; solid(x, z - 0.9, 0.3, 0.3, 3); solid(x, z + 0.9, 0.3, 0.3, 3); solid(x + 0.2, z - 1.7, 0.2, 0.9, 1.6); h.pose.bell = { cam: { x: x + 4.6, y: y + 2.2, z: z + 0.5, fov: 44 }, look: { x, y: y + 1.6, z: z - 0.1 } }; }

  // ---------- החוף: הסלע שדומה לסירה, האורן והתלוליות ----------
  { const [rx, rz] = AT.rock, [px, pz] = AT.pine; o.at(rx, rz, 0, H(rx, rz) - 0.15); o.k = 0.12; o.rock(0, 0, 0, 1.3, 1.0, 2.9, '#8c8576', 3).rock(0.1, 0, -2.5, 0.7, 1.7, 0.9, '#7f796b', 5).rock(0.1, 0, 2.4, 0.8, 1.25, 0.8, '#8c8576', 8); o.rod([0, 0.7, 0.2], [0, 2.6, 0.2], 0.05, '#6b4a2c'); o.quad([0, 1.1, 0.3], [0, 2.5, 0.3], [0, 1.15, 1.35], [0, 1.1, 1.35], '#d8cdb0'); solid(rx, rz, 2.4, 6, 1.4);
    o.at(px, pz, 0, H(px, pz)); o.cyl(0, -0.3, 0, 0.3, 0.18, 3.2, '#6b4a30', 9); for (let i = 0; i < 4; i++) o.cyl(0, 1.7 + i * 1.05, 0, 1.9 - i * 0.42, 0.16, 1.7, i % 2 ? '#2f5f38' : '#38703f', 11); solid(px, pz, 0.7, 0.7, 4); o.k = 0.16;
    h.mounds = MOUNDS[mode].map((q, i) => { const [mx, mz] = mound(q), y = H(mx, mz); const full = mv(mx, y - 0.1, mz, i, (p) => { p.k = 0.2; p.rock(0, 0, 0, 0.95, 0.5, 0.95, SAND, i + 2); if (mode === 'easy' && q.ok) for (let a = 0; a < 5; a++) { const s = (a / 5) * 6.28; p.ball(Math.cos(s) * 1.1, 0.08, Math.sin(s) * 1.1, 0.09, ['#fff3dc', 0.5], 0.6, 6); } }), hole = mv(mx, y - 0.02, mz, i, (p) => { p.k = 0.14; p.cyl(0, 0.03, 0, 0.62, 0.62, 0.02, '#5e4c30', 14); for (let a = 0; a < 9; a++) { const s = (a / 9) * 6.28; p.rock(Math.cos(s) * 0.78, 0, Math.sin(s) * 0.78, 0.26, 0.2, 0.26, SAND, a); } }); return { full, hole, q, x: mx, y, z: mz }; });
    const ok = h.mounds.find((q) => q.q.ok); h.bottle = mv(ok.x, ok.y + 0.12, ok.z, 0.5, (p) => { p.k = 0.8; p.rod([0, 0.1, 0.24], [0, 0.14, -0.2], 0.1, '#7fc4a8').rod([0, 0.14, -0.2], [0, 0.17, -0.4], 0.04, '#7fc4a8').ball(0, 0.32, 0.02, 0.12, '#ffcf4a', 0.8, 8); }); }

  // ---------- פתח המערה: סלעים בשיפוע שמתחת למגדלור, הפתח אל הים ----------
  { const [x, z] = AT.cave, y = H(x - 2, z) - 0.1; h.caveY = y; o.at(x, z, -Math.PI / 2, y); o.k = 0.1; o.rock(2.3, 0, 0.4, 1.5, 2.9, 2.6, '#7d7769', 4).rock(-2.3, 0, 0.3, 1.5, 2.6, 2.5, '#867f70', 9).rock(0, 2.1, 1.0, 2.7, 1.5, 2.3, '#7d7769', 12).rock(0, 0, 3.0, 3.3, 2.9, 1.9, '#746e61', 6).rock(3.5, 0, -0.6, 0.9, 0.9, 0.9, '#8c8576', 7).rock(-3.4, 0, -0.9, 0.8, 0.7, 0.8, '#8c8576', 2); o.box(0, 0, 0.55, 2.7, 2.5, 0.1, ['#030507', 0]); o.box(0, 2.28, -0.75, 2.6, 0.5, 0.7, '#6f695c');
    for (let i = 0; i < 10; i++) o.ball(-1.13 + i * 0.25, 2.55, -1.12, 0.085, ['#d9cba4', 0.12], 1, 6); o.k = 0.16;
    h.niche = mv(...(() => { const p = o.P(0, 0); return [p[0], y, p[1]]; })(), -Math.PI / 2, (q) => { for (let i = 0; i < 10; i++) q.ball(-1.13 + i * 0.25, 2.55, -1.17, 0.1, ['#ffcf4a', 'lamp'], 1, 6); }); h.gate = mv(...(() => { const p = o.P(0, 0); return [p[0], y, p[1]]; })(), -Math.PI / 2, (q) => { q.k = 0.3; for (let i = 0; i < 8; i++) q.box(-1.02 + i * 0.29, 0, -0.55, 0.05, 2.25, 0.05, IRON); for (const t of [0.5, 1.6]) q.box(0, t, -0.55, 2.2, 0.07, 0.07, IRON); });
    const S = (lx, lz, w, d) => { const p = o.P(lx, lz); solid(p[0], p[1], d, w, 3); }; S(2.35, 0.5, 2.2, 4); S(-2.35, 0.5, 2.2, 4); S(0, 2.7, 6, 2.6); h.caveBox = (() => { const p = o.P(0, -0.55); return { minX: p[0] - 0.15, maxX: p[0] + 0.15, minZ: p[1] - 1.2, maxZ: p[1] + 1.2, y0: y - 1, y1: y + 3 }; })(); h.caveDoor = { at: o.P(0, -0.2), out: [-1, 0] }; }

  // ---------- השרשרת והמנעול שעל דלת המגדלור ----------
  { const x = 203.42, z = 2050, y = H(204.2, z); h.chain = mv(x, y, z, Math.PI / 2, (q) => { q.k = 0.45; for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const t = -0.8 + i * 0.145; q.box(t, 1.25 + s * t * 0.62, -0.02 - (i % 2) * 0.03, 0.17, 0.07, 0.05, i % 2 ? '#8f969b' : '#6c7378'); } q.box(0, 0.98, -0.12, 0.62, 0.44, 0.16, BR).box(-0.17, 1.42, -0.12, 0.07, 0.24, 0.07, '#b9bfc5').box(0.17, 1.42, -0.12, 0.07, 0.24, 0.07, '#b9bfc5').box(0, 1.62, -0.12, 0.41, 0.07, 0.07, '#b9bfc5'); });
    h.dialV = [0, 0, 0]; h.dial = plate(own, 0.52, 0.26, 256, (g, w, q) => { g.direction = 'ltr'; for (let i = 0; i < 3; i++) { g.fillStyle = '#f4ead2'; g.fillRect(6 + (i * w) / 3, 6, w / 3 - 12, q - 12); g.fillStyle = '#15110c'; g.font = `900 ${q * 0.8}px ${FN}`; g.fillText(String(h.dialV[i]), (w * (i + 0.5)) / 3, q * 0.55); } }, { tint: '#fff' }); h.dial.position.set(0, 1.2, -0.215); h.chain.add(h.dial);
    h.fallen = mv(x + 0.35, y + 0.03, z + 1.25, 0.4, (q) => { q.k = 0.4; for (let i = 0; i < 9; i++) q.box(-0.5 + i * 0.13, 0, Math.sin(i * 1.7) * 0.18, 0.17, 0.06, 0.06, i % 2 ? '#8f969b' : '#6c7378'); q.box(0.2, 0, 0.3, 0.5, 0.14, 0.4, BR); }); h.keyhole = mv(x, y + 1.1, z + 0.3, Math.PI / 2, (q) => { q.k = 0.8; q.box(0, -0.12, -0.03, 0.2, 0.3, 0.05, BR).box(0, -0.02, -0.06, 0.05, 0.1, 0.02, '#0a0806'); }); hal.push([x + 0.5, y + 2.9, z, 3.2]); o.at(x - 0.2, z, Math.PI / 2, y); o.box(0, 2.75, 0, 0.5, 0.06, 0.1, WD).lantern(0, 2.42, -0.2); pool.push([x + 2.5, z, 5]); h.pose.lock = { cam: { x: x + 2.0, y: y + 1.45, z: z + 0.1, fov: 40 }, look: { x, y: y + 1.22, z } }; }

  add(o.mesh(mat, 'keeper-isle')); add(halos(own, hal)); add(pools(own, H, pool)); h.pool2 = add(pools(own, H, [[AT.shed[0] + 1.2, AT.shed[1], 5.5]]));

  // ---------- מצב ----------
  const vis = (m, on) => { m.visible = !!on; }; let bellA = 0, bellV = 0, lid = 0, dv = 0, key = '';
  h.sync = (c) => {
    const s = c.st, lit = !!s.lamp; vis(h.shedIn[0], !lit); vis(h.shedIn[1], lit); for (const m of h.nums) vis(m, lit); vis(h.lampOff, !lit); vis(h.lampOn, lit); vis(h.lampHalo, lit); vis(h.pool2, lit); vis(h.shovel, !c.has('shovel') && !c.solved('dig')); vis(h.map, !c.has('mapPiece') && !c.solved('dig')); vis(h.ledgeBox, c.has('tinBox'));
    vis(h.chain, !s.chain); vis(h.fallen, s.chain); vis(h.keyhole, s.chain && !c.solved('door')); vis(h.bellShell, s.shell && !c.solved('bell')); for (const [i, q] of h.mounds.entries()) { const d = (s.dug || {})[i]; vis(q.full, !d); vis(q.hole, d); } vis(h.bottle, (s.dug || {})[h.mounds.findIndex((q) => q.q.ok)] && !c.solved('dig'));
    const open = c.gold() >= 10; vis(h.niche, open); vis(h.gate, !open); const D = s.dials || (c.easy ? [4, 1, 0] : [0, 0, 0]), k = D.join(); if (k !== key) { key = k; h.dialV = D.slice(); h.dial.redraw(); }
  };
  h.step = (c, dt, t) => {
    const s = c.st, d = h.hoist ? 0 : s.depth || 0, sp = h.hoist ? 9 : 3; const go = Math.sign(d - dv) * Math.min(Math.abs(d - dv), sp * dt); dv += go; h.crank.rotation.z += go * 6; h.brake.rotation.z += ((h.hoist ? 0.7 : 0) - h.brake.rotation.z) * Math.min(1, dt * 8);
    const L = 0.35 + dv * 0.24; h.rope.scale.y = L; h.mag.position.y = h.wy + 2 - L; h.ptr.position.y = h.ry(dv); vis(h.box, h.hoist === 'box'); vis(h.shoe, h.hoist === 'shoe'); h.box.position.y = h.mag.position.y - 0.45; h.shoe.position.y = h.mag.position.y - 0.46;
    if (h.ring) { bellV += h.ring * 3.4; h.ring = 0; } bellV += (-bellA * 22 - bellV * 0.9) * dt; bellA += bellV * dt; h.bell.rotation.x = bellA; h.ropes[0].rotation.x = bellA * 0.3; h.ropes[1].rotation.x = -bellA * 0.3; if (h.bellShell.visible) { h.fall = Math.max(0.35, (h.fall ?? 2.1) - dt * 2.2); h.bellShell.position.y = h.by + h.fall; h.bellShell.rotation.y = t * 2; }
    lid += ((c.solved('boathouse') ? 1 : 0) - lid) * Math.min(1, dt * 4); h.lid.rotation.z = 0; h.lid.rotation.order = 'YXZ'; h.lid.rotation.x = lid * 1.25;
  };
  return { root, solids, h };
}
export function shell(q, r) { q.ball(0, 0, 0, r, '#ffcf4a', 0.55, 10); for (let i = -2; i <= 2; i++) q.rod([0, r * 0.1, r * 0.8], [i * r * 0.42, r * 0.5, -r * 0.75], r * 0.07, '#d99a20'); }
