// מה שכפר הנשר משאיר בעיר אחרי m41 (פרק 8, מכונה 136): דוכן "הצפון" בשוק, ושלט "כפר הנשר" ליד הפנייה צפונה.
// נבנה רק כשהדגל north_stall דולק, ורק כשהשחקן קרוב (ch8_north.js קורא). כל אחד: רשת אחת ולוח אחד, בלי צל ובלי אורות.
import { batch, board, words } from './ch6_deed.js';
import { drawEagleStamp } from './props.js';
import { groundY, sceneGroup } from '../jobs/fx.js';
import { NORTH_HUB } from '../../../shared/north.js';

export const SPOTS = [
  { id: 'stall', x: 1355.5, z: 1840.8, h: 0.06, r: 110 },                                    // המקום השביעי בשורת הדוכנים
  { id: 'sign', x: NORTH_HUB[0] + 14, z: NORTH_HUB[1] - 14.2, h: -Math.PI / 2 - 0.1, r: 190 }, // ליד השלט של הצפון
  { id: 'bell', x: 3389, z: 598, h: 0, r: 240, flag: 'north_bell' },                             // הפעמון של "הנשר", אחרי m42, ליד האור השני
];
const loc = (o, r, f) => [o.x + Math.cos(o.h) * r + Math.sin(o.h) * f, o.z + Math.sin(o.h) * r - Math.cos(o.h) * f];
const wood = (g, w, h, n = 3) => { g.fillStyle = '#8f6236'; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#9a6b3d' : '#875b31'; g.fillRect(0, (h * i) / n, w, h / n - 3); g.strokeStyle = 'rgba(50,28,10,.35)'; g.lineWidth = 2; for (let k = 0; k < 3; k++) { const y = (h * (i + 0.25 + k * 0.25)) / n; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 5, w * 0.6, y - 5, w, y + 2); g.stroke(); } } };

function stall(E, o) {
  const G = sceneGroup(E, 'st8-stall'), B = batch(), y = groundY(E, o.x, o.z), ry = -o.h, P = (r, f, u) => { const p = loc(o, r, f); return [p[0], y + u, p[1]]; }, bx = (c, w, h, d, r, f, u, e = 0, rx = 0, rz = 0) => B.box(c, w, h, d, ...P(r, f, u), ry + e, rx, rz), cy = (c, d, h, r, f, u) => B.cyl(c, d, h, d, ...P(r, f, u)), sp = (c, w, h, d, r, f, u) => B.sph(c, w, h, d, ...P(r, f, u), ry);
  // שולחן מקרשים, ארבעה עמודים, וגג בד בכחול ולבן
  bx('#8a5f36', 3.1, 0.07, 1.15, 0, 0.35, 0.94); for (let i = 0; i < 9; i++) bx(i % 2 ? '#a87a49' : '#b98a55', 0.33, 0.82, 0.05, -1.36 + i * 0.34, 0.9, 0.5);
  for (const r of [-1.5, 1.5]) { bx('#6b4a2b', 0.1, 2.75, 0.1, r, 0.86, 1.37); bx('#6b4a2b', 0.1, 3.05, 0.1, r, -0.95, 1.52); bx('#6b4a2b', 0.07, 0.07, 1.9, r, -0.05, 2.86, 0, 0.16); }
  for (let i = 0; i < 8; i++) { const c = i % 2 ? '#f2efe6' : '#2f6fa8', r = -1.54 + i * 0.44; bx(c, 0.44, 0.045, 2.35, r, 0.05, 2.93, 0, 0.16); bx(c, 0.44, 0.26, 0.03, r, 1.2, 2.63); }
  // מדף מאחור: כובעי צמר, צנצנות דבש, נשרים קטנים מעץ
  bx('#8a5f36', 2.9, 0.05, 0.42, 0, -0.75, 1.55); bx('#8a5f36', 2.9, 0.05, 0.42, 0, -0.75, 0.95);
  for (let i = 0; i < 9; i++) { const r = -1.3 + i * 0.32; cy('#d8932a', 0.17, 0.2, r, -0.75, 1.68); cy('#f2efe6', 0.18, 0.05, r, -0.75, 1.8); }
  const W = ['#b3423a', '#2f6fa8', '#d9b45a', '#5b8a5a', '#8a5a86']; for (let i = 0; i < 6; i++) { sp(W[i % 5], 0.36, 0.3, 0.36, -1.2 + i * 0.47, -0.75, 1.05); sp('#f2efe6', 0.1, 0.1, 0.1, -1.2 + i * 0.47, -0.75, 1.23); }
  for (let i = 0; i < 4; i++) { const r = -1.2 + i * 0.36; bx('#6f4a28', 0.16, 0.05, 0.16, r, 0.55, 1.0); sp('#9a6a3a', 0.13, 0.22, 0.15, r, 0.55, 1.13); sp('#e2d3b4', 0.1, 0.1, 0.12, r, 0.58, 1.27); bx('#d9a13c', 0.03, 0.03, 0.08, r, 0.66, 1.26); }
  // ארגז תפוחים, לחמים, וקופסת "כמה שרוצים"
  bx('#7a5330', 0.7, 0.2, 0.5, 0.45, 0.45, 1.06); for (let i = 0; i < 12; i++) sp(i % 3 ? '#c8372d' : '#7fae3f', 0.15, 0.15, 0.15, 0.2 + (i % 4) * 0.165, 0.3 + Math.floor(i / 4) * 0.15, 1.19); bx('#3f6d8f', 0.3, 0.26, 0.24, 1.2, 0.5, 1.1); bx('#15202a', 0.16, 0.02, 0.03, 1.2, 0.5, 1.235);
  const m = B.mesh({ r: 0.85, shadow: false }); G.add(m); const own = [...m.userData.own];
  const b = board(2.6, 0.62, (g, w, h) => { wood(g, w, h, 2); words(g, 'הצפון', w * 0.5, h * 0.4, h * 0.56, '#fff3d6', 900); words(g, 'מכפר הנשר. משלמים כמה שרוצים', w * 0.5, h * 0.82, h * 0.2, '#ffe2a6', 700); drawEagleStamp(g, w * 0.11, h * 0.5, h * 0.3, '#ffe2a6'); drawEagleStamp(g, w * 0.89, h * 0.5, h * 0.3, '#ffe2a6'); }, 768), q = P(0, 1.26, 3.12); b.position.set(...q); b.rotation.y = Math.PI - o.h; G.add(b); own.push(...b.userData.own);
  let solid = null; try { solid = E.api('city').addSolid({ minX: o.x - 1.6, maxX: o.x + 1.6, minZ: o.z - 1.05, maxZ: o.z + 1.0, y0: y - 0.2, y1: y + 1.1 }); } catch { /* */ }
  return { G, own, solid };
}
function guide(E, o) {
  const G = sceneGroup(E, 'st8-sign'), B = batch(), y = groundY(E, o.x, o.z), bx = (c, w, h, d, r, f, u) => { const p = loc(o, r, f); B.box(c, w, h, d, p[0], y + u, p[1], -o.h); };
  for (const r of [-1.25, 1.25]) { bx('#6b4a2b', 0.14, 3.3, 0.14, r, -0.1, 1.5); bx('#8f8775', 0.5, 0.3, 0.5, r, -0.1, 0.08); } bx('#6b4a2b', 2.86, 1.2, 0.07, 0, -0.045, 2.4); bx('#5a3d22', 3.1, 0.12, 0.34, 0, -0.08, 3.08);
  const m = B.mesh({ r: 0.9, shadow: false }); G.add(m); const own = [...m.userData.own];
  const b = board(2.7, 1.05, (g, w, h) => { wood(g, w, h, 3); drawEagleStamp(g, w * 0.84, h * 0.5, h * 0.36, '#ffe2a6'); words(g, 'כפר הנשר', w * 0.43, h * 0.4, h * 0.42, '#fff3d6', 900); words(g, '↑ יש אור. בואו.', w * 0.43, h * 0.77, h * 0.2, '#ffe2a6', 700); }, 768), p = loc(o, 0, 0.0); b.position.set(p[0], y + 2.4, p[1]); b.rotation.y = Math.PI - o.h; G.add(b); own.push(...b.userData.own);
  return { G, own };
}
function bell(E, o) { // קשת עץ, גג קטן, והפעמון
  const G = sceneGroup(E, 'st8-bell'), B = batch(), y = groundY(E, o.x, o.z), bx = (c, w, h, d, r, f, u, rz = 0) => { const p = loc(o, r, f); B.box(c, w, h, d, p[0], y + u, p[1], -o.h, 0, rz); };
  for (const s of [-1, 1]) { bx('#6b4a2b', 0.18, 2.6, 0.18, s * 0.85, 0, 1.3); bx('#8f8775', 0.5, 0.36, 0.5, s * 0.85, 0, 0.1); bx('#2f6fa8', 1.35, 0.07, 1.0, s * 0.55, 0, 2.92, -s * 0.5); bx('#6b4a2b', 0.1, 0.7, 0.1, s * 0.6, 0, 2.3, s * 0.78); } bx('#6b4a2b', 2.1, 0.18, 0.18, 0, 0, 2.55);
  for (const [w, h, u] of [[0.62, 0.1, 1.66], [0.54, 0.2, 1.8], [0.44, 0.22, 2.0], [0.3, 0.16, 2.17]]) B.cyl('#d1a548', w, h, w, o.x, y + u, o.z); B.sph('#5a4320', 0.14, 0.14, 0.14, o.x, y + 1.6, o.z); B.cyl('#5a4320', 0.07, 0.3, 0.07, o.x, y + 2.36, o.z);
  bx('#8f6236', 1.54, 0.38, 0.05, 0, 0.08, 1.05); const m = B.mesh({ r: 0.55, m: 0.25, shadow: false }); G.add(m); const own = [...m.userData.own], b = board(1.5, 0.34, (g, w, h) => { wood(g, w, h, 1); words(g, 'הנשר. מצלצל כשמישהו מגיע', w / 2, h * 0.54, h * 0.46, '#ffe2a6', 800); }, 512), p = loc(o, 0, 0.12); b.position.set(p[0], y + 1.05, p[1]); b.rotation.y = Math.PI - o.h; G.add(b); own.push(...b.userData.own);
  return { G, own };
}
const live = new Map();
const drop = (s, E) => { const q = live.get(s.id); if (!q) return; live.delete(s.id); if (q.solid) { try { E.api('city').removeSolid(q.solid); } catch { /* */ } } for (const o of q.own) o.dispose(); q.G.removeFromParent(); };
// בכל רגע קורא לכאן הטוען: מי קרוב נבנה, מי רחוק יורד
export function townTick(E, p, flag) { for (const s of SPOTS) { const on = !!flag && !!flag(s.flag || 'north_stall'), d = Math.hypot(p.x - s.x, p.z - s.z); if (on && d < s.r) { if (!live.has(s.id)) { live.set(s.id, (s.id === 'stall' ? stall : s.id === 'bell' ? bell : guide)(E, s)); return; } } else if (!on || d > s.r + 40) drop(s, E); } }
