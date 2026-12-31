// כפר הנשר והדרך אליו (פרק 8, מכונה 136): מה שעומד בצפון לתמיד — אבנים עם נשר, שלטים, שער, שמונה בתים, טחנה עם תעלות וסכרים, מזח.
// נבנה פעם אחת, במנות, כשהשחקן מתקרב (st8_far.js טוען את הקובץ). הבמות (st8_road, st8_mill…) משתמשות באותו סט: N8.get().
// מה פתוח ומה דולק — לפי דגלי הסיפור: north_open (השער), village_lit (הטחנה והחלונות). בלי אורות חיים ובלי צללים חדשים.
import * as THREE from 'three';
import { batch, board, words } from './ch6_deed.js';
import { drawEagleStamp } from './props.js';
import { groundY, sceneGroup, clamp } from '../jobs/fx.js';
import { glow, lerp } from './st7_kit.js';
import { makeGood } from './st8_goods.js';
import { STONES, GATE, HOUSES, FOUNDER, MILL, SPRING, FENCE, VILLAGE, PIER, WATER, BRIDGE, MAP8 } from '../../../shared/north8.js';
import { nroad } from '../../../shared/north.js';

const rgb = (g, c) => { g.fillStyle = c; }, SANS = 'Rubik,Assistant,Heebo,Arial,sans-serif';
export const headTo = (a, b) => Math.atan2(b[0] - a.x, -(b[1] - a.z));
// נקודה מקומית → עולם: r ימינה, f קדימה (לפי h), up
export const loc = (o, r, f) => { const h = o.h ?? o.a ?? 0; return { x: o.x + Math.cos(h) * r + Math.sin(h) * f, z: o.z + Math.sin(h) * r - Math.cos(h) * f }; };

// כרטיס ההוראות לא מסתיר את מה שעושים: נסגר ב-12 השניות הראשונות של הבמה. מי שלוחץ J אחר כך — רואה אותו
export const noCard = (k, dt) => { if ((k.cardT = (k.cardT || 0) + dt) > 12) return; if ((k.cardN = (k.cardN || 0) - dt) > 0) return; k.cardN = 0.4; try { k.E.api('ui').closeBrief(); } catch { /* */ } };
// רכבים שחונים בתוך התמונה (של השחקן, או אחרים) זזים הצידה, רגע לפני שהמצלמה עוברת
export function clearCars(k, at, r, spot, keep) { const V = k.V; let n = 0; try { for (const v of V.list().filter((o) => o.kind !== 'boat' && o.id !== k.E.pos().vid && o.id !== keep && Math.hypot(o.x - at.x, o.z - at.z) < r)) { V.teleport(v.id, { x: spot.x + Math.sin(spot.h || 0) * -7 * n, z: spot.z + Math.cos(spot.h || 0) * 7 * n, heading: spot.h || 0 }); n++; } } catch { /* */ } }

// ---------- אבן עם נשר: סלע, ועליו נשר מפוסל שמסתכל אל הדרך ----------
function stone(B, E, q, W) {
  const y = groundY(E, q.x, q.z), h = headTo(q, q.to), S = ['#a9a294', '#958e80', '#b8b1a2'], P = (r, f, up) => { const p = loc({ ...q, h }, r, f); return [p.x, y + up, p.z]; }, bx = (c, w, hh, d, r, f, up, e = 0, rx = 0) => B.box(c, w, hh, d, ...P(r, f, up), -h + e, rx), sp = (c, w, hh, d, r, f, up, e = 0) => B.sph(c, w, hh, d, ...P(r, f, up), -h + e);
  sp(S[1], 1.9, 0.9, 1.6, 0, 0, 0.12); sp(S[0], 1.3, 1.0, 1.15, 0.1, 0, 0.5, 0.4); bx(S[2], 0.86, 0.78, 0.7, 0, 0, 0.95, 0.06); bx(S[0], 0.98, 0.13, 0.82, 0, 0, 1.38);
  // הנשר: גוף, חזה, כנפיים מקופלות, זנב, ראש ומקור גדול — קורא מרחוק לאן
  const G = '#6f675a', L = '#8b8272', D = '#574f44';
  sp(L, 0.5, 0.78, 0.52, 0, 0.02, 1.78); for (const s of [-1, 1]) { sp(G, 0.2, 0.8, 0.5, s * 0.25, -0.06, 1.74); bx(D, 0.07, 0.62, 0.3, s * 0.31, -0.16, 1.66, 0, 0.22); } bx(D, 0.34, 0.07, 0.42, 0, -0.34, 1.5, 0, -0.5);
  sp('#d8d2c4', 0.36, 0.34, 0.4, 0, 0.12, 2.2); bx('#c99a34', 0.13, 0.13, 0.34, 0, 0.42, 2.19); bx('#c99a34', 0.1, 0.16, 0.1, 0, 0.58, 2.12); for (const s of [-1, 1]) { sp('#1d1a16', 0.07, 0.07, 0.07, s * 0.15, 0.24, 2.25); bx(G, 0.05, 0.04, 0.22, s * 0.14, 0.2, 2.33, 0, -0.2); sp('#c99a34', 0.13, 0.1, 0.2, s * 0.12, 0.16, 1.47); }
  // עוגן חקוק בחזית הסלע
  const a = board(0.62, 0.62, (g, w) => { rgb(g, '#b8b1a2'); g.fillRect(0, 0, w, w); drawEagleStamp(g, w / 2, w / 2, w * 0.4, '#5d5548'); }, 128), p = P(0, 0.36, 0.97); a.position.set(...p); a.rotation.y = Math.PI - h; W.G.add(a); W.own.push(...a.userData.own);
  return { y, h, head: P(0, 0.2, 2.2) };
}
function sign(E, q, W) { // שלט עץ בכתב יד, בסוף מבוי סתום
  const y = groundY(E, q.at[0], q.at[1]), from = STONE_DEAD[q.id], h = Math.atan2(from[0] - q.at[0], -(from[1] - q.at[1])), B = W.B, o = { ...loc({ x: q.at[0], z: q.at[1], h }, -2.3, 0), h }; // בצד הדרך, כדי שהרכב לא יסתיר
  for (const s of [-0.62, 0.62]) { const p = loc(o, s, -0.05); B.box('#6b4a2b', 0.11, 2.6, 0.1, p.x, y + 1.2, p.z, -h, 0, s * 0.04); }
  const b = board(1.7, 0.95, (g, w, hh) => { rgb(g, '#b48a58'); g.fillRect(0, 0, w, hh); g.strokeStyle = 'rgba(70,40,15,.45)'; g.lineWidth = 3; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, (hh * i) / 4 + 2); g.lineTo(w, (hh * i) / 4 - 3); g.stroke(); } const n = q.sign.length; q.sign.forEach((t, i) => { g.save(); g.translate(w / 2, (hh * (i + 0.5 + (n === 1 ? 0 : 0))) / n + 4); g.rotate(-0.03 + i * 0.04); words(g, t, 0, 0, n === 1 ? hh * 0.62 : hh * 0.4, '#2a1a0c', 900); g.restore(); }); }, 384);
  b.position.set(o.x, y + 2.05, o.z); b.rotation.y = Math.PI - h; W.sg = b; W.G.add(b); W.own.push(...b.userData.own); B.box('#8f6a3e', 1.74, 0.99, 0.05, o.x - Math.sin(h) * 0.035, y + 2.05, o.z + Math.cos(h) * 0.035, -h);
}
const STONE_DEAD = { s1: [1395, -762], s2: [1652, -925], s3: [1484, -925] };

// ---------- בית אבן קטן ----------
const WALL = ['#d9cdb4', '#cfc2a6', '#e0d6c0', '#c9bda4'], ROOF = ['#8c4a36', '#7a4232', '#94553d', '#6f4a3c'];
function cottage(E, h, i, W) {
  const B = W.B, y = (h.y = Math.min(groundY(E, h.x, h.z), groundY(E, loc(h, 0, h.d / 2 + 0.6).x, loc(h, 0, h.d / 2 + 0.6).z)) + 0.02), w = h.w, d = h.d, H = h === FOUNDER ? 2.5 : 2.9, rise = d * 0.36, c = WALL[i % 4], rc = ROOF[i % 4], ry = -h.a, P = (r, f, up) => { const p = loc(h, r, f); return [p.x, y + up, p.z]; }, bx = (col, ww, hh, dd, r, f, up, e = 0, rx = 0, rz = 0) => B.box(col, ww, hh, dd, ...P(r, f, up), ry + e, rx, rz);
  bx('#8f8775', w + 0.3, 2.2, d + 0.3, 0, 0, -0.65); bx(c, w, H, d, 0, 0, H / 2 + 0.3);
  // אבני פינה, ופסי אבן שמראים שזה לא קופסה
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (let k = 0; k < 5; k++) bx(k % 2 ? '#b9ad92' : '#c6bb9f', k % 2 ? 0.62 : 0.44, 0.5, k % 2 ? 0.44 : 0.62, s * (w / 2 - 0.18), t * (d / 2 - 0.18), 0.6 + k * 0.56);
  for (let k = 0; k < 16; k++) { const s = Math.sin(k * 12.9 + i * 7.7) * 43758.5, u = s - Math.floor(s); bx(k % 2 ? '#bfb297' : '#e6dcc6', 0.5 + u * 0.35, 0.2, 0.05, (u - 0.5) * (w - 1.4), d / 2 + 0.005, 0.6 + ((k * 0.37) % 1) * (H - 0.6)); }
  // גג שני שיפועים, עם גמלון
  const L = w + 0.9, sl = Math.hypot(d / 2 + 0.45, rise), an = Math.atan2(rise, d / 2 + 0.45);
  for (const s of [-1, 1]) { bx(rc, L, 0.14, sl, 0, (s * (d / 2 + 0.45)) / 2, H + 0.3 + rise / 2, 0, -s * an); for (let k = 0; k < 5; k++) bx(k % 2 ? '#5f3527' : '#a3644a', L, 0.05, 0.1, 0, s * (d / 2 + 0.45) * (0.1 + k * 0.2), H + 0.4 + rise * (0.9 - k * 0.2), 0, -s * an); }
  bx('#5f3527', L, 0.16, 0.26, 0, 0, H + 0.32 + rise);
  for (const s of [-1, 1]) W.caps.box('#eaf0f8', L + 0.12, 0.2, sl + 0.14, ...P(0, (s * (d / 2 + 0.5)) / 2, H + 0.44 + rise / 2), ry, -s * an); W.caps.box('#f2f6fb', L + 0.12, 0.2, 0.5, ...P(0, 0, H + 0.5 + rise), ry); W.caps.box('#f2f6fb', 0.86, 0.16, 0.86, ...P(w * 0.27, -d * 0.16, H + rise + 1.25), ry); // שלג על הגג: רשת אחת לכל הכפר, מוצגת רק כשיורד שלג
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) bx(c, 0.24, rise / 6 + 0.03, d * (1 - (k + 0.5) / 6), s * (w / 2 - 0.12), 0, H + 0.3 + (rise * (k + 0.5)) / 6);
  // ארובה, דלת, אדן, מדרגה
  bx('#a49b87', 0.66, 1.5, 0.66, w * 0.27, -d * 0.16, H + rise + 0.35); bx('#7f7665', 0.8, 0.14, 0.8, w * 0.27, -d * 0.16, H + rise + 1.12); W.chimneys.push(P(w * 0.27, -d * 0.16, H + rise + 1.25));
  const dr = h === FOUNDER ? 0 : -w * 0.1; bx('#6f6655', 1.36, 2.36, 0.1, dr, d / 2 + 0.02, 1.3); bx(h === FOUNDER ? '#2f6fb0' : ['#5a7a4a', '#7a4a2a', '#8a3a30', '#3f5f7a'][i % 4], 1.06, 2.14, 0.1, dr, d / 2 + 0.07, 1.2); bx('#d9b45a', 0.07, 0.07, 0.06, dr + 0.38, d / 2 + 0.14, 1.2); bx('#a49b87', 1.7, 0.2, 0.7, dr, d / 2 + 0.4, 0.12);
  // חלונות: מסגרת, תריסים, ולוח זכוכית (InstancedMesh אחד לכל הכפר)
  const win = (r, f, e, up = 1.7) => { const p = P(r, f, up), nx = Math.sin(h.a + e), nz = -Math.cos(h.a + e); B.box('#efe8d8', 1.16, 1.2, 0.09, p[0] + nx * 0.02, p[1], p[2] + nz * 0.02, ry - e); for (const s of [-1, 1]) { const q = [p[0] + Math.cos(h.a + e) * s * 0.78, p[2] + Math.sin(h.a + e) * s * 0.78]; B.box(['#5a7a4a', '#7a4a2a', '#8a3a30', '#3f5f7a'][i % 4], 0.38, 1.16, 0.07, q[0] + nx * 0.05, p[1], q[1] + nz * 0.05, ry - e); } B.box('#a49b87', 1.4, 0.1, 0.26, p[0] + nx * 0.1, p[1] - 0.66, p[2] + nz * 0.1, ry - e); W.panes.push({ i, x: p[0] + nx * 0.075, y: p[1], z: p[2] + nz * 0.075, h: h.a + e }); };
  if (h === FOUNDER) win(w * 0.32, d / 2, 0); else { win(w * 0.24, d / 2, 0); win(-w * 0.36, d / 2, 0); } win(w / 2, 0, Math.PI / 2); win(-w / 2, 0, -Math.PI / 2);
  // ערמת עצים, חבית, ספסל — כל בית מעט אחר
  if (i % 2) for (let k = 0; k < 9; k++) B.cyl(k % 2 ? '#8a6236' : '#a37a48', 0.24, 1.0, 0.24, ...P(-w / 2 - 0.62 - (k % 3) * 0.26, 0.4, 0.14 + Math.floor(k / 3) * 0.24), ry, Math.PI / 2); else { bx('#8a6236', 1.5, 0.08, 0.42, w * 0.26, d / 2 + 0.75, 0.48); for (const s of [-0.6, 0.6]) bx('#6b4a2b', 0.1, 0.45, 0.36, w * 0.26 + s, d / 2 + 0.75, 0.22); }
  const cx = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([r, f]) => { const p = loc(h, r, f); return [p.x, p.z]; });
  W.wall('h' + i, cx, 6);
}

// ---------- השער ----------
export const GAP = [7.4, 10.2]; // הפרצה בגדר, דרומית לשער: שם נכנסים בערב
function gate(E, W) {
  const B = W.B, y = groundY(E, GATE.x, GATE.z), P = (r, f, up) => { const p = loc(GATE, r, f); return [p.x, y + up, p.z]; }, ry = -GATE.h, bx = (c, w, h, d, r, f, up, e = 0) => B.box(c, w, h, d, ...P(r, f, up), ry + e);
  for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) bx(k % 2 ? '#a9a08c' : '#bdb49f', 1.34 - (k % 2) * 0.08, 0.62, 1.34 - (k % 2) * 0.08, s * 3.75, 0, 0.3 + k * 0.62); bx('#8f8775', 1.6, 0.22, 1.6, s * 3.75, 0, 3.9); B.sph('#8f8775', 0.62, 0.62, 0.62, ...P(s * 3.75, 0, 4.25)); }
  // גדר כלונסאות לשני הצדדים, עד היער
  for (const s of [-1, 1]) for (let k = 0; k < 34; k++) { const r = s * (4.6 + k * 0.46), f = -0.004 * k * k * 0.5, p = loc(GATE, r, f), g = groundY(E, p.x, p.z), gap = s > 0 && r > GAP[0] && r < GAP[1], hh = gap ? 0.5 + ((k * 3) % 4) * 0.14 : 2.5 + ((k * 7) % 5) * 0.09; B.cyl(k % 3 ? '#7a5735' : '#8a6540', 0.4, hh, 0.4, p.x, g + hh / 2 - 0.2, p.z); B.sph('#9a744a', 0.38, 0.4, 0.38, p.x, g + hh - 0.2, p.z); }
  // הכנפיים: כל אחת קבוצה על ציר. האשנב בכנף הימנית
  W.leaves = [-1, 1].map((s) => {
    const L = batch(), n = 6, wd = 3.02; for (let k = 0; k < n; k++) { const x = -s * (0.26 + k * (wd / n)), hole = s > 0 && (k === 3 || k === 4); const c = k % 2 ? '#6b4a2b' : '#7c5733'; if (!hole) L.box(c, 0.49, 3.3 - Math.abs(k - 2.5) * 0.02, 0.12, x, 1.75, 0); else { L.box(c, 0.49, 1.32, 0.12, x, 0.76, 0); L.box(c, 0.49, 1.42, 0.12, x, 2.69, 0); } }
    for (const u of [0.55, 2.95]) { L.box('#3a3d42', wd, 0.16, 0.18, -s * wd / 2, u, 0); } for (const u of [0.55, 2.95]) for (let k = 0; k < 4; k++) L.sph('#22252a', 0.11, 0.11, 0.24, -s * (0.35 + k * 0.76), u, 0);
    if (s > 0) for (const x of [-(0.26 + 2.5 * (wd / n)), -(0.26 + 4.5 * (wd / n))]) L.box('#4a3320', 0.07, 0.62, 0.2, x, 1.7, 0);
    const g = new THREE.Group(), m = L.mesh({ r: 0.85 }), p = P(s * 3.1, 0, 0); g.add(m); g.position.set(...p); g.rotation.y = ry; W.G.add(g); W.own.push(...m.userData.own); g.userData.s = s; return g;
  });
  const hx = -(0.26 + 3.5 * (3.02 / 6)); { const h = batch(); h.box('#8a6540', 0.98, 0.6, 0.06, -0.49, 0, 0); h.box('#3a3d42', 1.0, 0.07, 0.08, -0.49, 0.16, 0); h.box('#3a3d42', 1.0, 0.07, 0.08, -0.49, -0.16, 0); const m = h.mesh(); W.hatch = new THREE.Group(); W.hatch.add(m); W.hatch.position.set(hx + 0.5, 1.7, 0.09); W.leaves[1].add(W.hatch); W.own.push(...m.userData.own); }
  // הסמל על הכנף השמאלית, והשלט "סגור." עם ה"תודה" שהוסיף הנכד
  const em = board(1.7, 1.7, (g, w) => { rgb(g, '#6b4a2b'); g.fillRect(0, 0, w, w); g.beginPath(); g.arc(w / 2, w / 2, w * 0.48, 0, 7); rgb(g, '#e3d6b4'); g.fill(); drawEagleStamp(g, w / 2, w / 2, w * 0.43, '#23405f'); }, 512); em.position.set(1.52, 1.75, -0.075); em.rotation.y = Math.PI; W.leaves[0].add(em); W.own.push(...em.userData.own);
  const sg = (W.shut = board(1.55, 0.8, (g, w, h) => { rgb(g, '#d9c49a'); g.fillRect(0, 0, w, h); g.strokeStyle = '#4a3320'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12); words(g, 'סגור.', w * 0.5, h * 0.36, h * 0.5, '#2a1a0c', 900); g.save(); g.translate(w * 0.3, h * 0.79); g.rotate(-0.12); g.font = `900 ${h * 0.3}px ${SANS}`; g.fillStyle = '#1f5fa8'; g.fillText('תודה', 0, 0); g.restore(); }, 384)); sg.position.set(hx + 0.02, 2.6, -0.1); sg.rotation.y = Math.PI; W.leaves[1].add(sg); W.own.push(...sg.userData.own);
  for (const s of [-1, 1]) { const a = loc(GATE, s * 4.4, 0.7), b = loc(GATE, s * 4.4, -0.7), c = loc(GATE, s * 3.1, -0.7), d = loc(GATE, s * 3.1, 0.7); W.wall('g' + s, [[a.x, a.z], [b.x, b.z], [c.x, c.z], [d.x, d.z]], 4); for (const [n, r0, r1] of s > 0 ? [['a', 4.4, GAP[0]], ['b', GAP[1], 20]] : [['a', 4.4, 20]]) { const bend = (r) => -0.0094 * (r - 4.4) ** 2, e = loc(GATE, s * r0, bend(r0) + 0.25), f = loc(GATE, s * r1, bend(r1) + 0.25), q = loc(GATE, s * r1, bend(r1) - 0.3), t = loc(GATE, s * r0, bend(r0) - 0.3); W.wall('p' + s + n, [[e.x, e.z], [f.x, f.z], [q.x, q.z], [t.x, t.z]], 2.6); } }
}

// ---------- הטחנה, התעלות והסכרים ----------
// סכרים: a — עליון, b — הגינה, c — הטחנה. open 0..1. תעלות: כל אחת שני קצוות ומפלס; המים מתקדמים ומתרוקנים בצעד.
export const WORKS = {
  a: { x: 1262.5, z: -899.5 }, j: { x: 1269.5, z: -885.5 }, b: { x: 1265.6, z: -881.9 }, bEnd: { x: 1259.5, z: -876 }, c: { x: 1281.5, z: -875.2 }, k: { x: 1291.6, z: -867.2 }, out: { x: 1291.6, z: -852.5 },
  wheel: { x: 1291.6, z: -862.6, r: 1.95, up: 1.72 },
};
const TW = 1.15, DEEP = 0.5; // רוחב התעלה, וגובה הדפנות
function works(E, W) {
  const B = W.B, y = W.y, K = WORKS, S = ['#b3aa96', '#a29985', '#c2b9a5', '#968d7a'];
  const wall = (p, q, seed, gap = []) => { // תעלת אבן בין שתי נקודות
    const dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, ry = -Math.atan2(dz, dx); B.box('#5f594c', L, 0.06, TW, (p.x + q.x) / 2, y + 0.03, (p.z + q.z) / 2, ry);
    for (const s of [-1, 1]) for (let t = 0.3, k = 0; t < L - 0.1; t += 0.62, k++) { if (gap.some(([g0, g1, gs]) => gs === s && t > g0 && t < g1)) continue; B.box(S[(k * 3 + seed + (s > 0 ? 1 : 0)) % 4], 0.6, DEEP + ((k * 5 + seed) % 3) * 0.05, 0.3, p.x + ux * t - uz * s * (TW / 2 + 0.15), y + 0.24, p.z + uz * t + ux * s * (TW / 2 + 0.15), ry + (((k * 7) % 5) - 2) * 0.012); }
  };
  const lenAJ = Math.hypot(K.j.x - SPRING.x, K.j.z - SPRING.z);
  wall(SPRING, K.j, 1, [[lenAJ - 1.5, lenAJ + 1, 1]]); wall(K.j, K.bEnd, 2); wall(K.j, K.k, 0, [[-1, 0.7, 1]]); wall({ x: K.k.x, z: K.k.z }, K.out, 3);
  // הבריכה של המעיין: אבנים מסביב, וסלע שממנו זורם
  for (let i = 0; i < 15; i++) { const a = i * 0.42, r = 3.0 + (i % 3) * 0.2, x = SPRING.x - 1.6 + Math.cos(a) * r, z = SPRING.z - 2.4 + Math.sin(a) * r; if (Math.hypot(x - SPRING.x - 0.8, z - SPRING.z - 1.2) < 1.5) continue; B.sph(S[i % 4], 1.35, 0.95, 1.2, x, groundY(E, x, z) + 0.12, z, i); }
  B.sph(S[1], 3.2, 2.7, 2.6, SPRING.x - 3.4, y + 0.5, SPRING.z - 5.0, 0.5); B.sph(S[2], 2.2, 1.9, 2.0, SPRING.x - 1.3, y + 0.35, SPRING.z - 5.6, 1.1);
  // הגינה
  for (let i = 0; i < 5; i++) { B.box('#5a4128', 5.4, 0.16, 0.7, K.bEnd.x - 2.2, y + 0.06, K.bEnd.z + 1.6 + i * 1.15, 0.1); for (let q = 0; q < 8; q++) B.sph(['#5f9a3f', '#79ab4a', '#4a8535'][(i + q) % 3], 0.38, 0.34, 0.38, K.bEnd.x - 4.5 + q * 0.64, y + 0.24, K.bEnd.z + 1.6 + i * 1.15 - (q - 3.5) * 0.06); }
  // בית הטחנה: קיר אבן, קומה שנייה מעץ, וגג
  const M = MILL, w = 6.2, d = 6.6, P = (r, f, up) => { const p = loc(M, r, f); return [p.x, y + up, p.z]; }, ry = -M.h, bx = (c, ww, hh, dd, r, f, up, e = 0, rx = 0) => B.box(c, ww, hh, dd, ...P(r, f, up), ry + e, rx);
  bx('#a49b87', w, 3.2, d, 0, 0, 1.6); for (let k = 0; k < 30; k++) { const u = Math.sin(k * 91.7) * 43758.5, v = u - Math.floor(u); for (const s of [-1, 1]) bx(S[k % 4], 0.06, 0.26, 0.55 + v * 0.3, s * (w / 2 + 0.01), (v - 0.5) * (d - 0.9), 0.35 + ((k * 0.37) % 1) * 2.7); bx(S[(k + 1) % 4], 0.55 + v * 0.3, 0.26, 0.06, (v - 0.5) * (w - 0.9), -d / 2 - 0.01, 0.35 + ((k * 0.53) % 1) * 2.7); }
  bx('#7c5733', w + 0.3, 2.1, d + 0.3, 0, 0, 4.25); for (let k = 0; k < 14; k++) for (const s of [-1, 1]) { bx(k % 2 ? '#6b4a2b' : '#8a6540', 0.07, 2.1, 0.44, s * (w / 2 + 0.17), -d / 2 + (k + 0.4) * ((d + 0.2) / 14), 4.25); bx(k % 2 ? '#8a6540' : '#6b4a2b', 0.42, 2.1, 0.07, -w / 2 + (k + 0.4) * ((w + 0.2) / 14), s * (d / 2 + 0.17), 4.25); }
  for (const s of [-1, 1]) bx('#7a4232', w + 1.1, 0.16, 4.6, 0, s * 2.0, 6.25, 0, -s * 0.62); for (const s of [-1, 1]) W.caps.box('#eaf0f8', w + 1.2, 0.2, 4.7, ...P(0, s * 2.04, 6.4), ry, -s * 0.62); bx('#5f3527', w + 1.1, 0.2, 0.3, 0, 0, 7.55); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) bx('#8a6540', 0.2, 0.45, d * (1 - (k + 0.4) / 5), s * (w / 2), 0, 5.5 + k * 0.42);
  bx('#4a3320', 1.5, 2.4, 0.12, 0, -d / 2 - 0.06, 1.2); bx('#7c5733', 1.26, 2.2, 0.1, 0, -d / 2 - 0.12, 1.12);
  for (const [r, f, e] of [[-1.9, -d / 2 - 0.2, Math.PI], [1.9, -d / 2 - 0.2, Math.PI]]) { const p = P(r, f, 4.3); B.box('#efe8d8', 1.1, 1.1, 0.08, ...p, ry - e); W.panes.push({ i: 8, x: p[0] + Math.sin(M.h + e) * 0.06, y: p[1], z: p[2] - Math.cos(M.h + e) * 0.06, h: M.h + e }); }
  W.wall('mill', [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([r, f]) => { const p = loc(M, r, f); return [p.x, p.z]; }), 7);
  // הגלגל: שתי טבעות, שמונה חישורים וכפות. הציר לאורך x (מהטחנה החוצה)
  const Q = K.wheel, R = Q.r, G = batch(), wd = 1.0; for (const s of [-1, 1]) { for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, b = ((i + 1) / 20) * Math.PI * 2; G.pipe(i % 2 ? '#6b4a2b' : '#7c5733', [s * wd / 2, Math.sin(a) * R, Math.cos(a) * R], [s * wd / 2, Math.sin(b) * R, Math.cos(b) * R], 0.075); } for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; G.pipe('#8a6540', [s * wd / 2, 0, 0], [s * wd / 2, Math.sin(a) * R, Math.cos(a) * R], 0.06); } } for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; G.box(i % 2 ? '#9a744a' : '#8a6540', wd, 0.5, 0.07, 0, Math.sin(a) * (R - 0.1), Math.cos(a) * (R - 0.1), 0, Math.PI / 2 - a + Math.PI / 2); } G.cyl('#3a3d42', 0.3, 2.9, 0.3, -0.7, 0, 0, 0, 0, Math.PI / 2);
  const gm = G.mesh({ r: 0.9 }); W.wheel = gm; gm.position.set(Q.x, y + Q.up, Q.z); W.G.add(gm); W.own.push(...gm.userData.own); for (const s of [1]) { B.box('#7c5733', 0.26, 2.0, 0.34, Q.x + s * 0.85, y + 1.0, Q.z); B.box('#3a3d42', 0.3, 0.3, 0.44, Q.x + s * 0.85, y + Q.up, Q.z); }
  // בול העץ שתקוע מתחת לגלגל
  const LG = batch(); LG.cyl('#5a4028', 0.44, 2.5, 0.44, 0, 0, 0, 0, 0, Math.PI / 2); LG.cyl('#b08a58', 0.38, 2.54, 0.38, 0, 0, 0, 0, 0, Math.PI / 2); LG.pipe('#5a4028', [0.5, 0.1, 0], [0.85, 0.55, 0.2], 0.08); const lg = LG.mesh(); W.log = lg; W.G.add(lg); W.own.push(...lg.userData.own);
  // הסכרים: מסגרת, לוח שעולה, וגלגל יד
  W.gates = {}; for (const [id, p, dir] of [['a', K.a, [K.j.x - SPRING.x, K.j.z - SPRING.z]], ['b', K.b, [K.bEnd.x - K.j.x, K.bEnd.z - K.j.z]], ['c', K.c, [K.k.x - K.j.x, K.k.z - K.j.z]]]) {
    const ang = -Math.atan2(dir[1], dir[0]) + Math.PI / 2, g = new THREE.Group(), F = batch(), wv = TW / 2 + 0.24; for (const s of [-1, 1]) F.box('#6b4a2b', 0.18, 1.95, 0.24, s * wv, 0.95, 0); F.box('#7c5733', wv * 2 + 0.36, 0.2, 0.28, 0, 1.86, 0); F.box('#c9a44a', wv * 2, 0.05, 0.06, 0, 1.72, 0.12);
    const fm = F.mesh({ r: 0.85 }), D = batch(); for (let i = 0; i < 4; i++) D.box(i % 2 ? '#a37a48' : '#8a6540', TW - 0.02, 0.19, 0.09, 0, 0.1 + i * 0.2, 0); D.pipe('#3a3d42', [0, 0.7, 0], [0, 1.6, 0], 0.03); const dm = D.mesh(), H = batch(); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, b = ((i + 1) / 12) * 6.283; H.pipe('#c8402e', [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0], [Math.cos(b) * 0.3, Math.sin(b) * 0.3, 0], 0.03); } for (let i = 0; i < 4; i++) H.pipe('#8f2c20', [0, 0, 0], [Math.cos(i * 1.571) * 0.3, Math.sin(i * 1.571) * 0.3, 0], 0.022); const hm = H.mesh();
    hm.position.set(wv + 0.02, 1.32, 0.26); g.add(fm, dm, hm); g.position.set(p.x, y, p.z); g.rotation.y = ang; W.G.add(g); W.own.push(...fm.userData.own, ...dm.userData.own, ...hm.userData.own); W.gates[id] = { g, plate: dm, hand: hm, p };
  }
  // המים: רצועה לכל תעלה (אורך 1, נמתחת לפי ההתקדמות), עם קווי זרימה שזזים
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; { const g = cv.getContext('2d'); g.fillStyle = '#3f8fa8'; g.fillRect(0, 0, 64, 256); for (let i = 0; i < 46; i++) { const x = (i * 37) % 64, zz = (i * 71) % 256, l = 18 + (i % 5) * 12; g.strokeStyle = i % 3 ? 'rgba(190,232,240,.42)' : 'rgba(18,70,92,.4)'; g.lineWidth = 1 + (i % 3); g.beginPath(); g.moveTo(x, zz); g.lineTo(x + ((i % 3) - 1) * 2, zz + l); g.stroke(); if (zz + l > 256) { g.beginPath(); g.moveTo(x, zz - 256); g.lineTo(x, zz + l - 256); g.stroke(); } } }
  const mk = () => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.16, metalness: 0.1, emissive: 0x16414f, emissiveIntensity: 0.35 }); W.own.push(t, m); return m; };
  const strip = (id, p, q, wd2 = TW) => { const dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz), g = new THREE.PlaneGeometry(wd2, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, 0.5); const m = mk(), o = new THREE.Mesh(g, m); o.rotation.y = Math.atan2(dx, dz); W.G.add(o); W.own.push(g); W.flow[id] = { o, m, p, q, L, f: 0, v: 0, up: 0.36 }; };
  W.flow = {}; strip('s1', SPRING, K.j); strip('s2', K.j, K.bEnd); strip('s3', K.j, K.k); strip('s4', K.k, K.out);
  { const g = new THREE.CircleGeometry(3.05, 24); g.rotateX(-Math.PI / 2); const m = mk(), o = new THREE.Mesh(g, m); o.position.set(SPRING.x - 1.6, y + 0.44, SPRING.z - 2.4); W.G.add(o); W.own.push(g); W.poolM = m; }
  // קצף: בראש הזרם ובגלגל
  W.foam = [0, 1, 2, 3, 4, 5].map(() => { const q = glow(0xe8f6fa, 0.8, 0); q.material.blending = THREE.NormalBlending; W.G.add(q); return q; });
  for (const [id, p, q] of [['s1', SPRING, K.j], ['s3', K.j, K.k], ['s2', K.j, K.bEnd]]) { const dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz), nx = (-dz / L) * 0.8, nz = (dx / L) * 0.8; void id; W.wall('ch' + id, [[p.x + nx, p.z + nz], [q.x + nx, q.z + nz], [q.x - nx, q.z - nz], [p.x - nx, p.z - nz]], 0.55, true); }
}
// ---------- מים בכל צעד ----------
function waterTick(W, dt) {
  const G = W.gate, F = W.flow, to = (s, on, sp) => { if (on) { s.f = Math.min(1, s.f + (sp * dt) / s.L); s.v = lerp(s.v, 1, Math.min(1, dt * 2.5)); } else { s.v = Math.max(0, s.v - dt * 0.45); if (s.v <= 0.02) { s.v = 0; s.f = 0; } } };
  const a = G.a > 0.4; to(F.s1, a, 5.2); const j = a && F.s1.f >= 1; to(F.s2, j && G.b > 0.4, 3.6); const m = j && G.b <= 0.4;
  // בלי סכר טחנה פתוח המים עומדים לפניו: הרצועה מתקדמת רק עד הסכר
  const kc = Math.hypot(WORKS.c.x - WORKS.j.x, WORKS.c.z - WORKS.j.z) / F.s3.L; if (m) { F.s3.v = lerp(F.s3.v, 1, dt * 2.5); if (G.c > 0.4) F.s3.f = Math.min(1, F.s3.f + (4 * dt) / F.s3.L); else F.s3.f = F.s3.f > kc + 0.02 ? Math.max(kc, F.s3.f - (3 * dt) / F.s3.L) : Math.min(kc, F.s3.f + (4 * dt) / F.s3.L); } else to(F.s3, false, 0);
  to(F.s4, m && G.c > 0.4 && F.s3.f >= 1, 5); W.push = F.s4.f > 0.32 && F.s4.v > 0.4 ? 1 : 0; W.garden = F.s2.f >= 1 && F.s2.v > 0.5;
  for (const id in F) { const s = F[id]; s.o.visible = s.f > 0.01 && s.v > 0.03; if (!s.o.visible) continue; s.o.position.set(s.p.x, W.y + 0.05 + s.up * s.v, s.p.z); s.o.scale.set(1, 1, Math.max(0.05, s.f * s.L)); s.m.map.repeat.set(1, (s.f * s.L) / 4); const still = id === 's3' && G.c <= 0.4; s.m.map.offset.y += dt * (still ? 0.03 : 0.95) ; }
  W.poolM.map.offset.y += dt * 0.05;
  // הגלגל
  const jam = !W.logOut; W.spin = lerp(W.spin, W.push && !jam ? 1.26 : 0, Math.min(1, dt * (W.push ? 0.8 : 1.6))); if (W.push && jam) { W.stuck = Math.min(1, W.stuck + dt * 1.2); } else W.stuck = Math.max(0, W.stuck - dt); W.angle += W.spin * dt; W.wheel.rotation.x = W.angle + (jam ? -W.stuck * 0.42 - Math.sin(W.t * 9) * 0.02 * W.stuck : 0);
  // קצף
  const heads = [F.s1, F.s2, F.s3, F.s4]; W.foam.forEach((q, i) => { let o = 0; if (i < 4) { const s = heads[i]; if (s.f > 0.02 && s.f < 1 && s.v > 0.3) { o = 0.7; q.position.set(lerp(s.p.x, s.q.x, s.f), W.y + 0.45, lerp(s.p.z, s.q.z, s.f)); q.scale.setScalar(0.9 + 0.2 * Math.sin(W.t * 17 + i)); } } else if (W.push) { o = 0.55; const k = WORKS.wheel; q.position.set(k.x, W.y + 0.45 + (i - 4) * 0.2, k.z + (i === 4 ? -0.9 : 0.8)); q.scale.setScalar(1.3 + 0.25 * Math.sin(W.t * 13 + i * 2)); } q.material.opacity = lerp(q.material.opacity, o, Math.min(1, dt * 8)); });
  for (const id in W.gates) { const q = W.gates[id], k = G[id]; q.plate.position.y = 0.04 + k * 0.72; q.hand.rotation.z = -k * 7; }
}

// ---------- הגשר הצף (אחרי m40): ארבע דוברות, כל אחת שוקעת לפי מי שעליה ----------
const PN = 4, HALF = 2.9;
export function pontoon(i) { // דוברה אחת, במרכז שלה. אותו ציור גם כשדוחפים אותה בסירה (m40)
  const L = (BRIDGE.z0 - BRIDGE.z1) / PN, B = batch(), g = new THREE.Group(); for (const s of [-1, 1]) for (const z of [-L * 0.32, 0, L * 0.32]) { B.cyl(i % 2 ? '#d8632a' : '#e0762a', 1.0, L * 0.29, 1.0, s * 1.9, -0.42, z, 0, Math.PI / 2); B.cyl('#b34e1c', 1.02, 0.1, 1.02, s * 1.9, -0.42, z, 0, Math.PI / 2); }
  for (const s of [-1, 0, 1]) B.box('#5b6067', 0.2, 0.2, L - 0.1, s * 2.0, 0.02, 0); const n = Math.floor(L / 0.42); for (let k = 0; k < n; k++) B.box(['#a97d4c', '#b98a55', '#9a7043'][k % 3], HALF * 2, 0.09, 0.38, 0, 0.16, -L / 2 + 0.24 + k * (L / n), ((k * 7) % 5 - 2) * 0.003);
  for (const s of [-1, 1]) { B.box('#e0a81e', 0.16, 0.2, L - 0.2, s * (HALF - 0.08), 0.29, 0); for (const z of [-L * 0.42, -L * 0.14, L * 0.14, L * 0.42]) { B.box('#f3f1ea', 0.1, 0.95, 0.1, s * (HALF - 0.08), 0.75, z); B.box('#c8402e', 0.11, 0.14, 0.11, s * (HALF - 0.08), 1.15, z); } for (const u of [0.7, 1.08]) B.pipe('#e8dfc8', [s * (HALF - 0.08), u, -L / 2 + 0.1], [s * (HALF - 0.08), u, L / 2 - 0.1], 0.025); }
  const m = B.mesh({ r: 0.8 }); g.add(m); const own = [...m.userData.own]; for (const s of [-1, 1]) { const b = board(1.5, 0.42, (x, w, h) => { x.fillStyle = '#14344f'; x.fillRect(0, 0, w, h); words(x, 'רצפה ' + (i + 1), w / 2, h * 0.54, h * 0.62, '#ffd56a'); }, 256); b.position.set(s * (HALF + 0.02), 0.02, 0); b.rotation.y = s * Math.PI / 2; g.add(b); own.push(...b.userData.own); }
  g.userData.dispose = () => { for (const o of own) o.dispose(); g.removeFromParent(); }; return g;
}
function bridgeOn(W) {
  if (W.pont) return; const C = ctx.api('city'), V = ctx.api('vehicles'), L = (BRIDGE.z0 - BRIDGE.z1) / PN, y0 = WATER.y + 0.78; W.pont = [];
  for (let i = 0; i < PN; i++) { const z = BRIDGE.z0 - (i + 0.5) * L, g = pontoon(i); g.position.set(BRIDGE.x, y0, z); W.G.add(g); const d = { ei: -1, ax: BRIDGE.x, az: z + L / 2 + 0.02, bx: BRIDGE.x, bz: z - L / 2 - 0.02, ya: y0 + 0.2, yb: y0 + 0.2, w: HALF - 0.15, ext: false }; C.addDeck(d); W.pont.push({ g, d, z, dip: 0, v: 0, ph: i * 1.3 }); }
  W.ramp = []; for (const [a, b] of [[BRIDGE.z0 + 4.2, BRIDGE.z0 - 0.1], [BRIDGE.z1 - 4.2, BRIDGE.z1 + 0.1]]) { const ya = groundY(W.E, BRIDGE.x, a) + 0.03, m = new THREE.Mesh(BXG, RAMP), len = Math.hypot(b - a, y0 + 0.2 - ya); m.scale.set(HALF * 2 - 0.3, 0.12, len); m.position.set(BRIDGE.x, (ya + y0 + 0.2) / 2 - 0.05, (a + b) / 2); m.rotation.x = Math.atan2(ya - y0 - 0.2, (b - a)) * 1; m.receiveShadow = true; W.G.add(m); const d = { ei: -1, ax: BRIDGE.x, az: a, bx: BRIDGE.x, bz: b, ya, yb: y0 + 0.2, w: HALF - 0.15, ext: false }; C.addDeck(d); W.ramp.push({ d, m }); }
  for (const s of [-1, 1]) { const x = BRIDGE.x + s * HALF, id = 'n8:rail' + s; if (V.addStatic([[x - 0.1, BRIDGE.z0 - 5], [x + 0.1, BRIDGE.z0 - 5], [x + 0.1, BRIDGE.z1 + 5], [x - 0.1, BRIDGE.z1 + 5]], 1.3, id, y0 - 0.5) /* בקצוות הרכבים נכנסים בזווית: שם המעקה לא עוצר */) W.statics.push(id); const n = 16; for (let k = 0; k < n; k++) { const z = BRIDGE.z1 + ((k + 0.5) * (BRIDGE.z0 - BRIDGE.z1)) / n, q = C.addSolid({ minX: x - 0.1, maxX: x + 0.1, minZ: z - 1.9, maxZ: z + 1.9, y0: y0 - 1, y1: y0 + 1.2, h: 1.3 }); if (q) W.solids.push(q); } }
  if (W.oldBridge) W.oldBridge.visible = false; for (const q of W.sign1 || []) q.visible = false; W.wave = 0;
}
function bridgeOff(W) { if (!W.pont) return; if (W.oldBridge) W.oldBridge.visible = true; for (const q of W.sign1 || []) q.visible = true; const C = ctx.api('city'); for (const p of W.pont) { C.removeDeck(p.d); p.g.userData.dispose(); } for (const r of W.ramp) { C.removeDeck(r.d); r.m.removeFromParent(); } W.pont = null; }
const BXG = new THREE.BoxGeometry(1, 1, 1), RAMP = new THREE.MeshStandardMaterial({ color: 0x8a6540, roughness: 0.9 });
// wave 0..1 — כמה הגשר מתנדנד (הבמה של השיירה קובעת). הדוברה שמתחת לרכב שוקעת
// הכוונה עדינה: מי שעולה לגשר בזווית נמשך אל האמצע ומתיישר, כדי שמשאית לא תיתפס במעקה
function guide(dt) {
  const vid = ctx.api('player').vehicle(); if (!vid) return; const V = ctx.api('vehicles'), v = V.get(vid); if (!v || !V.nudge || v.kind === 'boat') return; const dx = BRIDGE.x - v.x; if (Math.abs(dx) > 4.6 || v.z > BRIDGE.z0 + 7 || v.z < BRIDGE.z1 - 7) return;
  const t = v.controls ? Math.abs(v.controls.throttle || 0) + Math.abs(v.controls.brake || 0) : 0, k = Math.min(1, Math.abs(v.speed || 0) / 2.5 + (t || Math.abs(v.speed || 0) < 0.4 ? 0.35 : 0)), e = Math.atan2(Math.sin(v.heading), Math.cos(v.heading)), want = Math.abs(e) < Math.PI / 2 ? -e : -Math.atan2(Math.sin(e - Math.PI), Math.cos(e - Math.PI)); if (Math.abs(want) > 1) return;
  V.nudge(vid, clamp(dx * 0.7, -0.9, 0.9) * k * dt, 0, clamp(want * 1.5, -0.55, 0.55) * k * dt);
}
function bridgeTick(W, dt) {
  if (!W.pont) return; const y0 = WATER.y + 0.78, L = (BRIDGE.z0 - BRIDGE.z1) / PN, near = W.load || []; W.waveK = lerp(W.waveK || 0, W.wave || 0, Math.min(1, dt * 2.5)); guide(dt);
  for (const p of W.pont) { let m = 0; for (const q of near) if (Math.abs(q.x - BRIDGE.x) < 4) m += q.m * clamp(1 - Math.abs(q.z - p.z) / (L * 0.85), 0, 1); p.dip = lerp(p.dip, Math.min(0.3, m), Math.min(1, dt * 3.2)); const a = 0.018 + W.waveK * 0.16, y = y0 - p.dip + Math.sin(W.t * 1.25 + p.ph) * a, r = Math.sin(W.t * 1.05 + p.ph * 1.7) * (0.004 + W.waveK * 0.035); p.g.position.y = y; p.g.rotation.set(-r, 0, Math.sin(W.t * 0.9 + p.ph) * (0.005 + W.waveK * 0.03)); p.d.ya = y + 0.2 - r * L / 2; p.d.yb = y + 0.2 + r * L / 2; }
}

// ---------- הסט ----------
let W = null, ctx = null;
export const N8 = { get: () => W, ready: () => !!W && !W.queue.length, flush() { while (W && W.queue.length) W.queue.shift()(); } };
const flag = (n) => { try { const M = ctx.api('missions'); return !!(M && M.flag && M.flag(n)); } catch { return false; } };
export function build(c) {
  if (W) return W; ctx = c; const E = { api: (n) => c.api(n) }, C = c.api('city'), V = c.api('vehicles');
  W = { E, G: sceneGroup(E, 'north8'), own: [], panes: [], chimneys: [], caps: batch(), solids: [], statics: [], flow: {}, gate: { a: 0, b: 1, c: 1 }, want: { a: 0, b: 1, c: 1 }, open: 0, wantOpen: 0, hatchK: 0, hatchWant: 0, lit: new Array(9).fill(0), angle: 0, spin: 0, stuck: 0, logOut: false, t: 0, y: groundY(E, VILLAGE.x, VILLAGE.z), lake: WATER.y, held: null, queue: [] };
  W.wall = (id, pts, h, low) => { const sid = 'n8:' + id, xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]), y = groundY(E, xs[0], zs[0]); if (V.addStatic && V.addStatic(pts, h, sid, y - 0.5)) W.statics.push(sid); if (C.addSolid && !low) W.boxes(pts, y, h); };
  // להולך הרגל: קופסאות ישרות לאורך המצולע (הקירות מסובבים, והקופסאות של העיר לא)
  W.boxes = (pts, y, h) => { for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.9)); for (let k = 0; k < n; k++) { const x0 = a[0] + ((b[0] - a[0]) * k) / n, x1 = a[0] + ((b[0] - a[0]) * (k + 1)) / n, z0 = a[1] + ((b[1] - a[1]) * k) / n, z1 = a[1] + ((b[1] - a[1]) * (k + 1)) / n; const s = C.addSolid({ minX: Math.min(x0, x1) - 0.12, maxX: Math.max(x0, x1) + 0.12, minZ: Math.min(z0, z1) - 0.12, maxZ: Math.max(z0, z1) + 0.12, y0: y - 1, y1: y + h, h }); if (s) W.solids.push(s); } } };
  const part = (f) => W.queue.push(() => { W.B = batch(); f(); const m = W.B.mesh({ r: 0.88, m: 0.02 }); W.G.add(m); W.own.push(...m.userData.own); W.B = null; });
  part(() => { W.stones = {}; for (const q of STONES) { W.stones[q.id] = stone(W.B, E, q, W); if (q.sign) { const keep = W.B; if (q.id === 's1') W.B = batch(); W.sg = null; sign(E, q, W); if (q.id === 's1') { const m = W.B.mesh({ r: 0.88 }); W.G.add(m); W.own.push(...m.userData.own); W.sign1 = [m, W.sg]; W.B = keep; } } } }); // השלט שלפני המים נעלם כשהגשר עומד
  part(() => gate(E, W)); HOUSES.forEach((h, i) => { if (i % 2 === 0) part(() => { cottage(E, h, i, W); if (HOUSES[i + 1]) cottage(E, HOUSES[i + 1], i + 1, W); }); }); part(() => cottage(E, FOUNDER, 9, W)); part(() => works(E, W)); part(() => square(E, W)); W.queue.push(() => { const m = W.caps.mesh({ r: 0.95, m: 0, shadow: false }); m.visible = false; W.G.add(m); W.own.push(...m.userData.own); W.capM = m; });
  W.queue.push(() => panes(W), () => state(true));
  return W;
}
// הרחבה: עץ גדול עם ספסל עגול, באר, גדר שבורה, מזח, וחוט הנורות מהטחנה
function square(E, w) {
  const B = w.B, y = w.y, V = VILLAGE; B.cyl('#5a4028', 1.0, 3.6, 1.0, V.x, y + 1.7, V.z); for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 1.4 + (i % 3) * 0.5; B.sph(['#4f7a3a', '#5f8d45', '#3f6a30'][i % 3], 3.0, 2.3, 3.0, V.x + Math.cos(a) * r, y + 4.2 + (i % 4) * 0.55, V.z + Math.sin(a) * r, a); } for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; B.box('#8a6540', 1.05, 0.08, 0.5, V.x + Math.cos(a) * 1.35, y + 0.48, V.z + Math.sin(a) * 1.35, -a + Math.PI / 2); B.box('#6b4a2b', 0.12, 0.45, 0.4, V.x + Math.cos(a) * 1.35, y + 0.22, V.z + Math.sin(a) * 1.35, -a + Math.PI / 2); }
  const wx = V.x + 11, wz = V.z + 8; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; for (let k = 0; k < 2; k++) B.box(k ? '#b3aa96' : '#a29985', 0.56, 0.44, 0.34, wx + Math.cos(a + k * 0.26) * 0.95, y + 0.2 + k * 0.42, wz + Math.sin(a + k * 0.26) * 0.95, -(a + k * 0.26) + Math.PI / 2); } for (const s of [-1, 1]) B.box('#6b4a2b', 0.14, 2.3, 0.14, wx + s * 1.05, y + 1.15, wz); B.cyl('#7c5733', 0.2, 2.2, 0.2, wx, y + 2.0, wz, 0, 0, Math.PI / 2); for (const s of [-1, 1]) B.box('#7a4232', 2.7, 0.08, 1.0, wx, y + 2.62, wz + s * 0.4, 0, s * 0.5);
  // חיים ברחבה: ריצוף סביב העץ, שבילי אבן אל הדלתות, גדרות נמוכות, עגלה, חציר וחביות
  const ST = ['#b3aa96', '#a29985', '#c2b9a5', '#968d7a'], flat = (c, x, z, r, e = 0) => B.cyl(c, r * 2, 0.07, r * 1.7, x, groundY(E, x, z) + 0.02, z, e);
  for (let ring = 0; ring < 4; ring++) for (let i = 0, n = 9 + ring * 6; i < n; i++) { const a = (i / n) * 6.283 + ring * 0.3, r = 2.3 + ring * 0.95; flat(ST[(i * 3 + ring) % 4], V.x + Math.cos(a) * r, V.z + Math.sin(a) * r, 0.44, a); }
  for (const h of HOUSES) { const d = loc(h, -h.w * 0.1, h.d / 2 + 1), L = Math.hypot(d.x - V.x, d.z - V.z), n = Math.floor((L - 6.4) / 0.95); for (let k = 0; k < n; k++) { const t = (k * 0.95) / L, wob = Math.sin(k * 1.9 + h.x) * 0.22; flat(ST[(k * 3) % 4], lerp(d.x, V.x, t) + wob, lerp(d.z, V.z, t) + wob * 0.6, 0.36 + (k % 3) * 0.04, k); }
    // גדר נמוכה וגינה קטנה ליד כל בית
    for (let k = 0; k < 7; k++) { const p = loc(h, h.w / 2 + 0.9 + k * 0.62, h.d / 2 - 0.2), yy = groundY(E, p.x, p.z); B.box(k % 2 ? '#efe8d8' : '#e2dac6', 0.12, 0.85, 0.05, p.x, yy + 0.4, p.z, -h.a); if (k < 6) { const q = loc(h, h.w / 2 + 1.21 + k * 0.62, h.d / 2 - 0.23), y2 = groundY(E, q.x, q.z); for (const u of [0.28, 0.62]) B.box('#d8cfb8', 0.66, 0.07, 0.04, q.x, y2 + u, q.z, -h.a); } }
    for (let k = 0; k < 6; k++) { const p = loc(h, -h.w * 0.36 + (k - 2.5) * 0.3, h.d / 2 + 0.45), yy = groundY(E, p.x, p.z); B.sph(['#4f8a3c', '#63a04a'][k % 2], 0.42, 0.4, 0.42, p.x, yy + 0.2, p.z); B.sph(['#f5b700', '#e2557a', '#ffffff', '#ef8a28'][(k + (h.x | 0)) % 4], 0.13, 0.13, 0.13, p.x, yy + 0.44, p.z); } }
  { const cx = V.x - 12, cz = V.z + 15, a = 0.6, Pc = (r, f, u) => { const p = loc({ x: cx, z: cz, h: a }, r, f); return [p.x, groundY(E, cx, cz) + u, p.z]; }, bx = (c, w1, h1, d1, r, f, u, e = 0) => B.box(c, w1, h1, d1, ...Pc(r, f, u), -a, e); bx('#8a6540', 1.7, 0.1, 2.9, 0, 0, 0.92); for (const s of [-1, 1]) { bx('#7c5733', 0.08, 0.5, 2.9, s * 0.85, 0, 1.2); for (let k = 0; k < 12; k++) { const t = (k / 12) * 6.283, t2 = ((k + 1) / 12) * 6.283; B.pipe('#6b4a2b', Pc(s * 1.0, Math.cos(t) * 0.62, 0.62 + Math.sin(t) * 0.62), Pc(s * 1.0, Math.cos(t2) * 0.62, 0.62 + Math.sin(t2) * 0.62), 0.05); if (k % 2) B.pipe('#8a6540', Pc(s * 1.0, 0, 0.62), Pc(s * 1.0, Math.cos(t) * 0.6, 0.62 + Math.sin(t) * 0.6), 0.03); } B.pipe('#8a6540', Pc(s * 0.5, 1.4, 0.95), Pc(s * 0.42, 3.4, 0.35), 0.05); } for (let k = 0; k < 6; k++) B.sph(['#d9b45a', '#cfa94e', '#e3c26c'][k % 3], 1.1, 0.8, 1.1, ...Pc((k % 2 - 0.5) * 0.7, -1 + Math.floor(k / 2) * 0.9, 1.42), k); }
  for (const [x, z, s] of [[V.x + 20, V.z + 22, 1], [V.x + 23.5, V.z + 20.6, 0.8], [V.x - 24, V.z - 8.5, 0.9]]) { const yy = groundY(E, x, z); B.cyl('#d9b45a', 2.6 * s, 1.5 * s, 2.6 * s, x, yy + 0.7 * s, z); B.sph('#cfa94e', 2.7 * s, 1.7 * s, 2.7 * s, x, yy + 1.45 * s, z); B.cyl('#8a6540', 0.09, 3 * s, 0.09, x, yy + 1.6 * s, z); }
  for (const [x, z] of [[MILL.x + 4.4, MILL.z - 2.2], [MILL.x + 4.1, MILL.z - 3.2], [V.x + 13.2, V.z + 9.2]]) { const yy = groundY(E, x, z); B.cyl('#8a6236', 0.72, 0.95, 0.72, x, yy + 0.47, z); for (const u of [0.2, 0.75]) B.cyl('#3a3d42', 0.75, 0.06, 0.75, x, yy + u, z); }
  // הגדר השבורה ליד הטחנה
  for (let i = 0; i < 12; i++) { if (i === 5 || i === 6) continue; const x = FENCE.x + 2 + i * 1.5 - 9, z = FENCE.z - 9.5 + i * 1.7; B.box('#7a5735', 0.13, 1.2, 0.13, x, y + 0.5, z); if (i < 11 && i !== 4) for (const u of [0.45, 0.9]) B.pipe('#8a6540', [x, y + u, z], [x + 1.5, y + u - (i === 7 ? 0.35 : 0), z + 1.7], 0.045); }
  // המזח
  const wy = w.lake ?? groundY(E, PIER.x, PIER.z) - 0.35; for (let i = 0; i < PIER.len / 0.42; i++) B.box(i % 2 ? '#9a744a' : '#8a6540', 2.3, 0.07, 0.38, PIER.x, wy + 0.72, PIER.z + i * 0.42, ((i * 7) % 5) * 0.004); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) B.cyl('#5a4028', 0.24, 3.2, 0.24, PIER.x + s * 1.05, wy - 0.3, PIER.z + 0.4 + i * 3);
  // עמודים וחוט נורות: מהטחנה סביב הרחבה
  const L = [[MILL.x + 1, MILL.z - 5.5], ...HOUSES.map((h) => { const p = loc(h, h.w * 0.5 + 1.1, h.d / 2 + 1.6); return [p.x, p.z]; })]; w.bulbs = []; let pv = null; for (const [i, p] of L.entries()) { const yy = groundY(E, p[0], p[1]); B.cyl('#6b4a2b', 0.2, 4.4, 0.2, p[0], yy + 2.1, p[1]); B.box('#6b4a2b', 0.7, 0.1, 0.1, p[0], yy + 4.1, p[1]); const top = [p[0], yy + 4.2, p[1]]; if (pv) { const n = Math.max(4, Math.round(Math.hypot(top[0] - pv[0], top[2] - pv[2]) / 2)); let a = pv; for (let k = 1; k <= n; k++) { const t = k / n, q = [lerp(pv[0], top[0], t), lerp(pv[1], top[1], t) - Math.sin(t * Math.PI) * 0.75, lerp(pv[2], top[2], t)]; B.pipe('#1d1f22', a, q, 0.014); if (k < n) w.bulbs.push({ i: i - 1, p: [q[0], q[1] - 0.12, q[2]] }); a = q; } } pv = top; }
  // עמודי הגשר שנפל: על שתי הגדות (רשת נפרדת, נעלמת כשהגשר הצף עומד)
  { const O = batch(); for (const z of [BRIDGE.z0 + 2.2, BRIDGE.z1 - 2.2]) { const yy = groundY(E, BRIDGE.x, z), s = z > WATER.z ? 1 : -1; for (const q of [-1, 1]) { O.box('#8f8775', 0.9, 2.6, 0.9, BRIDGE.x + q * 3.2, yy + 0.9, z); O.box('#6b4a2b', 0.3, 0.3, 3.4, BRIDGE.x + q * 1.8, yy + 0.35 - 0.5, z - s * 2.4, 0, s * 0.42); } for (let k = 0; k < 4; k++) O.box(k % 2 ? '#7c5733' : '#8a6540', 4.6 - k * 0.8, 0.1, 0.42, BRIDGE.x + (k - 1.5) * 0.35, yy + 0.38 - k * 0.2, z - s * (0.8 + k * 0.62), k * 0.09, s * 0.3, k * 0.05); } const m = O.mesh({ r: 0.9 }); w.oldBridge = m; w.G.add(m); w.own.push(...m.userData.own); }
}
// יתדות עם פנס קטן משני צדי הדרך, מקצה הכביש הסלול עד הדלת הכחולה: בשלג לא רואים את הדרך. רק אחרי שהיא במפה (m37 מחפש אותה לפי האבנים).
// שני גופים ממוחזרים לכל הדרך, בלי אורות ובלי צל
function stakesIn(w) {
  const P = ['n8a', 'n8b', 'n8c', 'n8d'].flatMap((id, i) => { const q = nroad(id).pts; return i ? q.slice(1) : q; }), L = [], put = (x, z, h) => { const y = groundY(w.E, x, z); if (y > w.lake + 0.3) L.push([x, y, z, h]); };
  let run = 12; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], l = Math.hypot(bx - ax, bz - az) || 1; run += l; if (run < 20) continue; run = 0; for (const side of [-1, 1]) { const x = bx - ((bz - az) / l) * side * 4.7, z = bz + ((bx - ax) / l) * side * 4.7;
    if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 24 || Math.hypot(x - GATE.x, z - GATE.z) < 9 || STONES.some((s) => Math.hypot(x - s.x, z - s.z) < 4)) continue; put(x, z, Math.atan2(bx - ax, -(bz - az))); } }
  const D = loc(FOUNDER, 0, FOUNDER.d / 2 + 3), dl = Math.hypot(D.x - VILLAGE.x, D.z - VILLAGE.z), ux = (D.x - VILLAGE.x) / dl, uz = (D.z - VILLAGE.z) / dl; for (let d = 12; d < dl - 2; d += 7) for (const s of [-1, 1]) put(VILLAGE.x + ux * d - uz * s * 1.9, VILLAGE.z + uz * d + ux * s * 1.9, Math.atan2(ux, -uz)); // מהרחבה אל הדלת
  const B = batch(); B.box('#6b4a2b', 0.11, 1.7, 0.11, 0, 0.7, 0); B.box('#c8402e', 0.125, 0.2, 0.125, 0, 1.2, 0); B.box('#2c2f33', 0.24, 0.05, 0.24, 0, 1.58, 0); B.box('#2c2f33', 0.28, 0.06, 0.28, 0, 1.9, 0); const src = B.mesh({ r: 0.9 }), a = new THREE.InstancedMesh(src.geometry, src.material, L.length), g = new THREE.BoxGeometry(0.18, 0.28, 0.18), m = new THREE.MeshBasicMaterial({ color: DARK }), b = new THREE.InstancedMesh(g, m, L.length);
  L.forEach((q, i) => { _o.position.set(q[0], q[1], q[2]); _o.rotation.set(0, Math.PI - q[3], 0); _o.scale.set(1, 1, 1); _o.updateMatrix(); a.setMatrixAt(i, _o.matrix); _o.position.y += 1.735; _o.updateMatrix(); b.setMatrixAt(i, _o.matrix); });
  a.castShadow = b.castShadow = false; w.G.add(a, b); w.own.push(...src.userData.own, a, b, g, m); w.stakes = { n: L.length, m, at: L };
}
const DARK = new THREE.Color('#1b2430'), WARM = new THREE.Color('#ffc468'), DAYW = new THREE.Color('#e9d9b0'), _c = new THREE.Color(), _o = new THREE.Object3D();
function panes(w) {
  const g = new THREE.PlaneGeometry(0.98, 1.02), cv = document.createElement('canvas'); cv.width = cv.height = 64; { const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); const l = x.createRadialGradient(32, 26, 6, 32, 32, 44); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(120,60,10,.35)'); x.fillStyle = l; x.fillRect(0, 0, 64, 64); x.fillStyle = '#3a2f22'; x.fillRect(30, 0, 4, 64); x.fillRect(0, 30, 64, 4); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t }), im = new THREE.InstancedMesh(g, m, w.panes.length); w.panes.forEach((p, i) => { _o.position.set(p.x, p.y, p.z); _o.rotation.set(0, Math.PI - p.h, 0); _o.scale.set(1, 1, 1); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix); im.setColorAt(i, DARK); }); im.frustumCulled = false; w.paneMesh = im; w.G.add(im); w.own.push(g, t, m, im);
  const bg = new THREE.SphereGeometry(0.1, 6, 5), bm = new THREE.MeshBasicMaterial(), bi = new THREE.InstancedMesh(bg, bm, w.bulbs.length); w.bulbs.forEach((q, i) => { _o.position.set(...q.p); _o.rotation.set(0, 0, 0); _o.updateMatrix(); bi.setMatrixAt(i, _o.matrix); bi.setColorAt(i, DARK); }); bi.frustumCulled = false; w.bulbMesh = bi; w.G.add(bi); w.own.push(bg, bm, bi);
  // הילה חמה לפני כל בית: כתם אור על הקרקע, כשהחלונות דולקים בלילה
  w.halo = HOUSES.map((h) => { const p = loc(h, 0, h.d / 2 + 1.2), q = glow(0xffb050, 5.4, 0); q.position.set(p.x, h.y + 1.4, p.z); w.G.add(q); return q; });
}
const tod = () => { try { return ctx.clock ? ctx.clock.tod : 12; } catch { return 12; } };
function paint(w, dt) {
  const n = tod(), night = clamp(n < 12 ? (6.6 - n) / 1.2 : (n - 17.4) / 1.2, 0, 1); let ch = Math.abs((w.nightK ?? -1) - night) > 0.02; if (ch) w.nightK = night;
  for (let i = 0; i < 9; i++) { const want = w.litWant ? w.litWant[i] : 0, v = lerp(w.lit[i], want, Math.min(1, dt * 4)); if (Math.abs(v - w.lit[i]) > 0.004) { w.lit[i] = v; ch = true; } }
  if (w.stakes && w.stakes.k !== w.nightK) { w.stakes.k = w.nightK; w.stakes.m.color.copy(DARK).lerp(WARM, 0.25 + 0.75 * (w.nightK || 0)); }
  if (!ch) return; w.panes.forEach((p, i) => { const l = w.lit[Math.min(8, p.i)] ?? 0; _c.copy(DARK).lerp(p.i === 9 ? DARK : night > 0.3 ? WARM : DAYW, p.i === 9 ? 0 : l * (0.35 + 0.65 * night)); w.paneMesh.setColorAt(i, _c); }); w.paneMesh.instanceColor.needsUpdate = true;
  w.bulbs.forEach((q, i) => { _c.copy(DARK).lerp(WARM, w.lit[Math.min(8, q.i)] * (0.3 + 0.7 * night)); w.bulbMesh.setColorAt(i, _c); }); w.bulbMesh.instanceColor.needsUpdate = true; w.halo.forEach((q, i) => { q.material.opacity = w.lit[i] * night * 0.3; q.visible = q.material.opacity > 0.01; });
}
// המצב לפי הסיפור, כשאין במה שמחזיקה את הסט (held)
function state(now) {
  if (!W || W.held) return; W.wave = 0; if (flag('north_bridge')) bridgeOn(W); if (flag('north_gifts')) giftsIn(W); if (flag('north_stoves')) stovesIn(W); if (flag('north_bell')) yesIn(W); const lit = flag('village_lit'), open = flag('north_open') || lit; W.wantOpen = open ? 1 : 0; W.hatchWant = 0; W.litWant = new Array(9).fill(lit ? 1 : 0); W.want = lit ? { a: 1, b: 0, c: 1 } : { a: 0, b: 1, c: 1 }; W.logOut = lit;
  if (now) { W.open = W.wantOpen; Object.assign(W.gate, W.want); W.lit = W.litWant.slice(); if (lit) { for (const id of ['s1', 's3', 's4']) { W.flow[id].f = 1; W.flow[id].v = 1; } W.spin = 1.26; } W.nightK = null; }
}
// מה שהעסקים של השחקן נתנו (m41) עומד ברחבה לתמיד
// אחרי m42: במקום "לא." בפיצול הראשון, שלט חדש בכתב של ילד
function yesIn(W) {
  if (W.yes) return; const E = W.E, q = STONES[1], h = Math.atan2(1445 - 1427, -(-741 + 757)), o = { x: 1427.5, z: -757, h }, y = groundY(E, o.x, o.z), B = batch(); void q;
  for (const s of [-0.62, 0.62]) { const p = loc(o, s, -0.05); B.box('#8a5f36', 0.11, 2.3, 0.1, p.x, y + 1.05, p.z, -h); } B.box('#9a6b3d', 1.74, 0.99, 0.05, o.x - Math.sin(h) * 0.035, y + 1.9, o.z + Math.cos(h) * 0.035, -h); const m = B.mesh({ r: 0.9, shadow: false }); W.G.add(m); W.own.push(...m.userData.own); W.yes = m;
  const b = board(1.7, 0.95, (g, w, hh) => { rgb(g, '#e3c58f'); g.fillRect(0, 0, w, hh); g.save(); g.translate(w * 0.46, hh * 0.45); g.rotate(-0.06); words(g, 'כן.', 0, 0, hh * 0.68, '#1f5fa8', 900); g.restore(); words(g, '← בואו', w * 0.76, hh * 0.84, hh * 0.2, '#c8402e', 800); g.strokeStyle = '#e8a02a'; g.lineWidth = 6; g.beginPath(); g.arc(w * 0.14, hh * 0.24, hh * 0.12, 0, 7); g.stroke(); for (let i = 0; i < 8; i++) { const a = i * 0.785; g.beginPath(); g.moveTo(w * 0.14 + Math.cos(a) * hh * 0.16, hh * 0.24 + Math.sin(a) * hh * 0.16); g.lineTo(w * 0.14 + Math.cos(a) * hh * 0.21, hh * 0.24 + Math.sin(a) * hh * 0.21); g.stroke(); } }, 384); b.position.set(o.x, y + 1.9, o.z); b.rotation.y = Math.PI - h; W.G.add(b); W.own.push(...b.userData.own);
}
// האוהל של שמואל ליד הטחנה (אחרי m39): סככת בד בכחול ולבן, שלושה תנורים עם ארובות, עצים וספסל
function stovesIn(W) {
  if (W.tent) return; const E = W.E, o = { x: 1308, z: -871, h: 0.5 }, y = groundY(E, o.x, o.z), B = batch(), bx = (c, w, h, d, r, f, u, e = 0, rx = 0, rz = 0) => { const p = loc(o, r, f); B.box(c, w, h, d, p.x, y + u, p.z, -o.h + e, rx, rz); }, cy = (c, d, h, r, f, u) => { const p = loc(o, r, f); B.cyl(c, d, h, d, p.x, y + u, p.z); };
  for (const r of [-2.7, 2.7]) for (const f of [-1.8, 1.8]) bx('#6b4a2b', 0.12, 2.6, 0.12, r, f, 1.3); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) bx(i % 2 ? '#f2efe6' : '#2f6fa8', 0.74, 0.04, 2.25, -2.59 + i * 0.74, s * 1.05, 2.82, 0, s * 0.27);
  for (let i = 0; i < 3; i++) { const r = -1.7 + i * 1.7; bx('#2c2f33', 0.8, 0.72, 0.66, r, -0.7, 0.52); bx('#43484e', 0.88, 0.07, 0.74, r, -0.7, 0.92); bx('#ff9a3c', 0.42, 0.24, 0.03, r, -0.36, 0.5); for (const q of [-0.3, 0.3]) bx('#1c1f22', 0.07, 0.18, 0.07, r + q, -0.7, 0.09); cy('#3a3f45', 0.17, 2.9, r, -0.9, 2.3); cy('#23272b', 0.26, 0.07, r, -0.9, 3.76); }
  for (let i = 0; i < 9; i++) { const p = loc(o, -2.2 + (i % 3) * 0.24, 1.25); B.cyl(i % 2 ? '#8f6537' : '#a87a49', 0.22, 0.8, 0.22, p.x, y + 0.14 + Math.floor(i / 3) * 0.2, p.z, -o.h, Math.PI / 2); } bx('#a87a49', 2.2, 0.07, 0.42, 0.9, 1.1, 0.48); for (const r of [0, 1.8]) bx('#6b4a2b', 0.08, 0.46, 0.38, r, 1.1, 0.23);
  const m = B.mesh({ r: 0.85, shadow: false }); W.G.add(m); W.own.push(...m.userData.own); W.tent = m; const c = (r, f) => { const p = loc(o, r, f); return [p.x, p.z]; }; W.boxes([c(-2.3, -1.2), c(2.3, -1.2), c(2.3, -0.3), c(-2.3, -0.3)], y, 1.1);
}
function giftsIn(W) {
  if (W.gifts) return; const L = ctx.api('missions').flag('ch8_gifts'); W.gifts = []; (Array.isArray(L) ? L : []).filter((q) => !q.fetch).slice(0, 3).forEach((q, i) => { const a = 2.35 + i * 0.62, x = VILLAGE.x + Math.sin(a) * 8.6, z = VILLAGE.z - Math.cos(a) * 8.6, g = makeGood(q.kind, 2); g.position.set(x, groundY(W.E, x, z), z); g.rotation.y = Math.PI - a; W.G.add(g); W.gifts.push(g); W.own.push({ dispose: () => g.userData.dispose() }); W.boxes([[x - 0.8, z - 0.8], [x + 0.8, z - 0.8], [x + 0.8, z + 0.8], [x - 0.8, z + 0.8]], groundY(W.E, x, z), 0.8); });
}
export const bridge = (on) => { if (W) { if (on) bridgeOn(W); else bridgeOff(W); } };
export function hold(k) { if (!W) return null; W.held = k; k.onDispose(() => { if (W && W.held === k) { W.held = null; state(false); } }); return W; }
let slow = 0;
// הצעד: סכרים, מים, גלגל ושער. במה שמחזיקה את הסט קוראת לו מ-tick (זמן משחק); אחרת — מהפריים
export function sim(dt) {
  if (!W) return false; if (W.queue.length) { const t0 = performance.now(); while (W.queue.length && performance.now() - t0 < 5) W.queue.shift()(); return false; }
  W.t += dt; W.open = lerp(W.open, W.wantOpen, Math.min(1, dt * 1.4)); W.hatchK = lerp(W.hatchK, W.hatchWant, Math.min(1, dt * 7));
  for (const id of ['a', 'b', 'c']) W.gate[id] = lerp(W.gate[id], W.want[id], Math.min(1, dt * 5));
  waterTick(W, dt); leafSolid(); { const p = ctx.api('player').position(), v = p && ctx.api('player').vehicle(); if (!W.loadBy) W.load = v ? [{ x: p.x, z: p.z, m: 0.13 }] : p ? [{ x: p.x, z: p.z, m: 0.02 }] : []; } bridgeTick(W, dt); return true;
}
function leafSolid() { // כנף סגורה עוצרת, פתוחה לא
  const shut = W.open < 0.6; if (shut === W.isShut) return; W.isShut = shut; const V = ctx.api('vehicles'), C = ctx.api('city');
  if (shut) { const n = W.solids.length; W.wall('leaf', [[-3.1, 0.15], [3.1, 0.15], [3.1, -0.15], [-3.1, -0.15]].map(([r, f]) => { const p = loc(GATE, r, f); return [p.x, p.z]; }), 3.4); W.leafSolids = W.solids.splice(n); }
  else { try { V.removeStatic('n8:leaf'); } catch { /* */ } W.statics = W.statics.filter((q) => q !== 'n8:leaf'); for (const s of W.leafSolids || []) C.removeSolid(s); W.leafSolids = []; }
}
// פרטים קטנים (לוחות, שלטי הדוברות, גלגלי הסכרים): בלי צל, ורחוק מהמצלמה לא מצוירים. קודם עלו 60 קריאות ציור שאף אחד לא ראה.
// דרך layers ולא visible: את visible מנהל המצב של הכפר
let cullT = 0;
function cull(dt) {
  if ((cullT += dt) < 0.3) return; cullT = 0; const c = ctx.api('render').camera(); if (!c) return; const e = c.matrixWorld.elements;
  W.G.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh) return; /* החלונות והנורות: מופעים בכל הכפר, והמרכז של הצורה בראשית הצירים. בלי זה הם נעלמו תמיד */ const u = m.userData; if (u.r8 === undefined) { const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); u.r8 = g.boundingSphere ? g.boundingSphere.radius : 99; if (u.r8 < 1.6) m.castShadow = false; }
    if (u.r8 > 3.2) return; const w = m.matrixWorld.elements, b = m.geometry.boundingSphere.center, x = w[0] * b.x + w[4] * b.y + w[8] * b.z + w[12] - e[12], y = w[1] * b.x + w[5] * b.y + w[9] * b.z + w[13] - e[13], z = w[2] * b.x + w[6] * b.y + w[10] * b.z + w[14] - e[14];
    m.layers.mask = x * x + y * y + z * z < (30 + u.r8 * 45) ** 2 ? 1 : 0;
  });
}
export function frame(dt) {
  if (!W) return; cull(dt); if (W.capM && (W.capT = (W.capT || 0) + dt) > 0.6) { W.capT = 0; const R = ctx.api('render'); W.capM.visible = !!(R && R.snowAt && R.snowAt(VILLAGE.x, WATER.y + 6, VILLAGE.z) > 0.35); }
  if (!W.held || W.queue.length) { if (!sim(dt)) return; } if ((slow += dt) > 0.5) { slow = 0; if (!W.held) state(false); }
  for (const g of W.leaves) g.rotation.y = -GATE.h + g.userData.s * W.open * 1.75; W.shut.visible = W.wantOpen < 0.5; W.hatch.rotation.y = -W.hatchK * 2.2;
  const K = WORKS.wheel; W.log.visible = !W.logOut; if (!W.logAt) { W.log.position.set(K.x, W.y + 0.3, K.z - 1.15); W.log.rotation.set(0, 0.32, 0.12); } else { W.log.position.copy(W.logAt); W.log.rotation.set(0, W.logTurn || 0.32, 0.12); W.log.visible = true; }
  if (!W.stakes && MAP8.open && !W.queue.length) stakesIn(W);
  paint(W, dt);
}
export function drop() {
  if (!W) return; bridgeOff(W); const V = ctx.api('vehicles'), C = ctx.api('city'); for (const s of W.statics) { try { V.removeStatic(s); } catch { /* */ } } for (const s of [...W.solids, ...(W.leafSolids || [])]) C.removeSolid(s); W.G.userData.dispose(); for (const o of W.own) if (o.dispose) o.dispose(); W = null;
}
