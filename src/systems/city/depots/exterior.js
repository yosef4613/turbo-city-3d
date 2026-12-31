// חניון המשאיות, חניון האוטובוסים והרציפים של התחנה המרכזית (r9-depots) — מה שלא זז: סימונים, גדרות, שערים, עמודי תאורה, מוסך פתוח,
// שטיפה, גגון הרציפים ושלטים. הכול בגאומטריה של אריחי העיר ובאטלס השלטים: אפס קריאות ציור נוספות. המקומות: shared/depots.js.
// הרכבים והנגררים — רשת התפאורה (street/parked.js); המחסומים שנפתחים, הנוסעים ומי שיוצא ונכנס — live.js.
import * as THREE from 'three';
import { col } from '../geo.js';
import { K } from '../materials.js';
import { FONT } from '../brands.js';
import { LAMP_LED } from '../lamps.js';
import { CURB_H } from '../roads.js';
import { addDry } from '../../../shared/dry.js';
import { BUSES, BUS_ROWS, STATION, TRUCKS, TRUCK_ROWS, bayU, depotTrailers, stW } from '../../../shared/depots.js';

const PL = [K.PLAIN, 0, 3, 0], MARK = [K.MARK, 0, 3, 0], CONC = [K.CONCRETE, 0, 3, 0], METAL = [K.METAL, 1, 3, 0], LAMP = [K.LAMP, 0, 3, 0], IN = [K.INDOOR, 0, 3, 0], PAV = [K.PAVERS, 0, 3, 0], GLOW = [K.GLOW, 0, 3, 0];
const C = { white: '#eef0ee', yellow: '#f0b818', navy: '#123c6b', amber: '#f5b700', steel: '#8c9298', dark: '#2c3136', conc: '#b4afa5', cream: '#e9e4d8', red: '#c8312b', blue: '#1f6fb0', green: '#3f7a46', teal: '#2a8a94', wall: '#d9dcd8', cool: '#f4f8ff', roof: '#6f8794' };

export function buildDepots(world, T) {
  const { env, board, upQ } = T, H = env.H, c3 = (c) => (typeof c === 'string' ? col(c) : c), Y = (x, z) => H(x, z) + 0.08;
  // ---------- כלים. A — מסגרת: P(u, v) → עולם, ang — סיבוב של u ----------
  const WORLD = { P: (u, v) => [u, v], ang: 0 };
  const box = (A, u, v, y, w, d, h, c, par = PL, o) => { const p = A.P(u, v); env.geo(p[0], p[1], 'walls').box(p[0], y, p[1], w, d, h, A.ang, c3(c), par, o); };
  const cyl = (A, u, v, y, r0, r1, h, c, par = PL, o, n = 8) => { const p = A.P(u, v); env.geo(p[0], p[1], 'walls').cyl(p[0], y, p[1], r0, r1, h, n, c3(c), par, o); };
  const rod = (A, a, b, t, c, par = PL) => { const p = A.P(a[0], a[1]), q = A.P(b[0], b[1]); env.geo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 'walls').beam(p[0], a[2], p[1], q[0], b[2], q[1], t, c3(c), par); };
  const line = (A, a, b, w, c = C.white, par = MARK, layer = 'marks', k = 0.025) => {
    const p = A.P(...a), q = A.P(...b), dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, nx = ((-dz / l) * w) / 2, nz = ((dx / l) * w) / 2, n = Math.max(1, Math.round(l / 5));
    for (let i = 0; i < n; i++) { const P = (t, e) => { const x = p[0] + dx * t + nx * e, z = p[1] + dz * t + nz * e; return [x, Y(x, z) + k, z]; }, t0 = i / n, t1 = (i + 1) / n, m = P((t0 + t1) / 2, 0); upQ(env.geo(m[0], m[2], layer), P(t0, 1), P(t1, 1), P(t1, -1), P(t0, -1), c3(c), par, 1); }
  };
  const area = (A, u0, v0, u1, v1, c, par, k = 0.02) => { const n = Math.max(1, Math.round((v1 - v0) / 5)); for (let i = 0; i < n; i++) { const a = v0 + ((v1 - v0) * i) / n, b = v0 + ((v1 - v0) * (i + 1)) / n; line(A, [u0, (a + b) / 2], [u1, (a + b) / 2], b - a, c, par, 'ground', k); } };
  const solid = (A, u0, v0, u1, v1, h, id) => { const R = [A.P(u0, v0), A.P(u1, v0), A.P(u1, v1), A.P(u0, v1)], xs = R.map((p) => p[0]), zs = R.map((p) => p[1]), y = Math.min(...R.map((p) => H(...p))); env.addCollider({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), h: h + 0.5, id: typeof id === 'number' ? id : 'depot:' + id, y0: y - 0.5, y1: y + h, exact: true }, R); };
  const txt = (g, s, x, y, size, c, w = 900, max = 1e9) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; let q = size; do { g.font = `${w} ${q}px ${FONT}`; q -= 2; } while (q > 10 && g.measureText(s).width > max); g.fillText(s, x, y); };
  const cell = (w, h, draw, max) => (board ? board.cell(w, h, draw, max) : null);
  // שלט במקום (u, v), פונה בכיוון המקומי dir [du, dv]
  const sign = (A, cl, w, h, u, v, y, dir, em = [0.1, 0.9]) => { if (!board || cl == null) return; const p = A.P(u, v), q = A.P(u + dir[0], v + dir[1]); board.add(cl, new THREE.PlaneGeometry(w, h), p[0], y, p[1], Math.atan2(q[0] - p[0], q[1] - p[1]), em); };
  const title = (main, sub, bg, fg, ac, w = 1024, h = 256) => cell(w, h, (g, W, Hh) => { g.fillStyle = bg; g.fillRect(0, 0, W, Hh); g.fillStyle = ac; g.fillRect(0, Hh * 0.9, W, Hh * 0.1); txt(g, main, W / 2, Hh * (sub ? 0.36 : 0.46), Hh * 0.5, fg, 900, W * 0.92); if (sub) txt(g, sub, W / 2, Hh * 0.72, Hh * 0.2, ac, 700, W * 0.92); }, 512);
  const numCell = new Map(), num = (n, bg = C.navy, fg = '#ffffff') => { const k = n + bg; if (!numCell.has(k)) numCell.set(k, cell(128, 128, (g, W, Hh) => { g.fillStyle = bg; g.fillRect(0, 0, W, Hh); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(6, 6, W - 12, Hh - 12); txt(g, String(n), W / 2, Hh / 2 + 5, 86, fg); }, 128)); return numCell.get(k); };

  // עמוד תאורה גבוה: ארבעה פנסים לבנים, ואור על האספלט
  const mast = (x, z, h = 14) => {
    const y = H(x, z); cyl(WORLD, x, z, y - 0.2, 0.42, 0.42, 0.9, C.yellow, CONC); cyl(WORLD, x, z, y + 0.7, 0.17, 0.1, h - 0.7, C.steel, PL, { noTop: true }); box(WORLD, x, z, y + h - 0.1, 2.6, 0.16, 0.14, C.steel); box(WORLD, x, z, y + h - 0.1, 0.16, 2.6, 0.14, C.steel);
    for (const [a, b] of [[-1.1, 0], [1.1, 0], [0, -1.1], [0, 1.1]]) box(WORLD, x + a, z + b, y + h - 0.32, 0.62, 0.62, 0.2, C.cool, LAMP, { bottom: true, topCol: col(C.dark) });
    env.addCollider({ minX: x - 0.42, maxX: x + 0.42, minZ: z - 0.42, maxZ: z + 0.42, h: 3, id: 'depot:mast', y0: y - 0.2, y1: y + 3 }); if (env.spots) env.spots.push([x, z, 30, 0xeef4ff, 0.85, LAMP_LED, h]);
  };
  // האור של עמודי התאורה על המעברים: אותה טקסטורת שלוליות של פנסי הרחוב (lamps.js) — בלי אורות חיים, ובלי הילה (אין שם פנס)
  const flood = (P) => { for (const [x, z] of P) (env.flood || (env.flood = [])).push({ x, z, y: H(x, z) + 10, h: 10, sel: LAMP_LED, r: 27, noHalo: true }); };
  // גדר רשת: מסד בטון, עמודים ושלושה מוטות
  const fence = (A, pts) => { for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 6)), al = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
    for (let k = 0; k < n; k++) { const F = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], p = F(k / n), q = F((k + 1) / n), m = F((k + 0.5) / n), y = H(...A.P(...m)), w = l / n; box(A, m[0], m[1], y - 0.4, al ? w : 0.24, al ? 0.24 : w, 0.85, C.conc, CONC); box(A, p[0], p[1], y + 0.4, 0.09, 0.09, 1.75, C.steel, PL, { noTop: true }); for (const h of [0.75, 1.4, 2.08]) rod(A, [p[0], p[1], y + h], [q[0], q[1], y + h], 0.045, C.steel); }
    const e = 0.14; solid(A, Math.min(a[0], b[0]) - e, Math.min(a[1], b[1]) - e, Math.max(a[0], b[0]) + e, Math.max(a[1], b[1]) + e, 2.1, 'fence'); } };
  // שער: ביתן באמצע, אי צהוב־שחור, ושלט רחב מעל שני הנתיבים. הכביש לאורך u; alongZ — צפון–דרום
  const gate = (x, z, half, alongZ, cl, h = 5.6) => {
    const y = Y(x, z), A = alongZ ? { P: (u, v) => [x + v, z + u], ang: Math.PI / 2 } : { P: (u, v) => [x + u, z + v], ang: 0 }; box(A, 0, 0, y - 0.2, 6.4, 1.5, 0.36, C.conc, CONC); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) box(A, -2.7 + i * 1.08, s * 0.76, y - 0.05, 1.08, 0.03, 0.2, i % 2 ? C.dark : C.yellow);
    box(A, 0, 0, y + 0.16, 2.3, 1.3, 0.95, C.white); box(A, 0, 0, y + 1.11, 2.2, 1.2, 1.15, '#e6d3a4', IN, { noTop: true }); for (const a of [-1.1, 1.1]) for (const b of [-0.6, 0.6]) box(A, a, b, y + 1.11, 0.1, 0.1, 1.2, C.navy); box(A, 0, 0, y + 2.28, 3, 2, 0.18, C.navy, PL, { bottom: true }); box(A, 0, 0, y + 2.2, 1.2, 0.5, 0.06, C.cool, LAMP, { bottom: true });
    for (const s of [-1, 1]) { const u = (alongZ ? s : -s) * 2.6; box(A, u, s * 0.52, y + 0.16, 0.44, 0.44, 0.98, C.amber); box(A, u, s * 0.52, y + 1.14, 0.5, 0.5, 0.08, C.dark); box(A, u, s * 0.52, y + 1.22, 0.16, 0.16, 0.14, C.red); } // ארונות המחסום; הזרוע שזזה — systems/depots/live.js
    solid(A, -3.2, -0.8, 3.2, 0.8, 2.4, 'booth');
    for (const s of [-1, 1]) { const v = s * (half + 0.5), yp = H(...A.P(0, v)); box(A, 0, v, yp - 0.4, 0.5, 0.5, h + 1.9, C.navy); solid(A, -0.28, v - 0.28, 0.28, v + 0.28, 3, 'post'); }
    box(A, 0, 0, y + h, 0.44, half * 2 + 1.5, 0.3, C.navy, PL, { bottom: true }); box(A, 0, 0, y + h + 0.3, 0.3, 9.6, 1.46, C.navy); for (const e of [-1, 1]) sign(A, cl, 9.4, 1.42, e * 0.17, 0, y + h + 1.03, [e, 0], [0.16, 1]); if (env.spots) env.spots.push([x, z, 12, 0xfff2d6, 0.8, LAMP_LED, h]);
  };
  // מנהרת שטיפה לאורך u: קירות מפוספסים, גג, מברשות מסתובבות בצבע, וידית מים
  const wash = (w, cl) => {
    const A = WORLD, x = (w.x0 + w.x1) / 2, L = w.x1 - w.x0, y = Y(x, w.z), h = w.h;
    for (const s of [-1, 1]) { const v = w.z + s * (w.half + 0.15); box(A, x, v, y - 0.3, L, 0.3, 1.3, C.blue); box(A, x, v, y + 1, L, 0.26, h - 1.6, '#cfe6ee', [K.GLASS, 7613, h - 1.6, 1]); box(A, x, v, y + h - 0.6, L, 0.3, 0.6, C.white); for (let i = 0; i <= 4; i++) box(A, w.x0 + (L * i) / 4, v, y, 0.34, 0.42, h, C.white); solid(A, w.x0 - 0.2, v - 0.25, w.x1 + 0.2, v + 0.25, h, 'wash');
      for (const f of [0.28, 0.6]) cyl(A, w.x0 + L * f + s * 0.8, w.z + s * (w.half - 0.42), y + 0.2, 0.42, 0.42, h - 1.4, s > 0 ? '#d8402f' : '#2f7fd1', PL, undefined, 9); }
    box(A, x, w.z, y + h, L + 0.8, w.half * 2 + 1.4, 0.28, C.white, PL, { bottom: true, topCol: col(C.roof) }); for (const f of [0.2, 0.5, 0.8]) box(A, w.x0 + L * f, w.z, y + h - 0.06, 0.5, 3, 0.06, C.cool, LAMP, { bottom: true });
    box(A, w.x0 + L * 0.45, w.z, y + h - 0.95, 0.7, w.half * 1.7, 0.5, '#2f7fd1'); addDry('wash-' + Math.round(x), [[w.x0, w.z - w.half], [w.x1, w.z - w.half], [w.x1, w.z + w.half], [w.x0, w.z + w.half]], y - 1, y + h);
    for (const e of [-1, 1]) { const u = e > 0 ? w.x1 : w.x0; box(A, u + e * 0.3, w.z, y + h + 0.28, 0.24, 5.6, 1.05, C.blue); sign(A, cl, 5.4, 0.95, u + e * 0.43, w.z, y + h + 0.8, [e, 0], [0.14, 1]); area(A, Math.min(u, u + e * 2.4), w.z - w.half, Math.max(u, u + e * 2.4), w.z + w.half, '#7fa9b8', CONC, 0.018); }
  };
  // הכניסה לרכב חוצה את המדרכה: אספלט מונמך בין הכביש למגרש, ושני פסים צהובים בצדדים
  const cross = (A, u0, u1, v0, v1) => { const al = u1 - u0 > v1 - v0, k = CURB_H + 0.045; if (al) { const m = (v0 + v1) / 2; line(A, [u0, m], [u1, m], v1 - v0, '#5b5e61', [K.ASPHALT, 0, 3, 0], 'marks', k); for (const v of [v0 + 0.2, v1 - 0.2]) line(A, [u0, v], [u1, v], 0.24, C.yellow, MARK, 'marks', k + 0.012); } else { const m = (u0 + u1) / 2; line(A, [m, v0], [m, v1], u1 - u0, '#5b5e61', [K.ASPHALT, 0, 3, 0], 'marks', k); for (const u of [u0 + 0.2, u1 - 0.2]) line(A, [u, v0], [u, v1], 0.24, C.yellow, MARK, 'marks', k + 0.012); } };
  const arrow = (A, u, v, du, dv) => { line(A, [u - du * 1.6, v - dv * 1.6], [u + du * 0.5, v + dv * 0.5], 0.22); for (const s of [-1, 1]) line(A, [u + du * 1.5, v + dv * 1.5], [u + du * 0.4 - dv * s * 0.7, v + dv * 0.4 + du * s * 0.7], 0.2); };
  const hedge = (x0, z0, x1, z1) => { const al = x1 - x0 > z1 - z0, l = al ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(l / 5)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = al ? x0 + l * t : (x0 + x1) / 2, z = al ? (z0 + z1) / 2 : z0 + l * t, y = H(x, z), w = al ? l / n - 0.5 : x1 - x0, d = al ? z1 - z0 : l / n - 0.5; box(WORLD, x, z, y - 0.2, w + 0.5, d + 0.5, 0.45, C.conc, CONC); box(WORLD, x, z, y + 0.25, w, d * 0.8, 0.55 + (i % 3) * 0.1, i % 2 ? C.green : '#4b8a4c'); } solid(WORLD, x0, z0, x1, z1, 0.8, 'hedge'); };

  // ================= חניון המשאיות =================
  { const D = TRUCKS, L = D.lot, R = D.road, A = WORLD, S2 = Math.SQRT1_2, [a1, a2] = D.aisles, G = D.gate, x0 = L.x0 + 0.4, x1 = L.x1 - 0.4, z0 = L.z0 + 0.4, z1 = L.z1 - 0.4;
    fence(A, [[R.x0 - 0.4, z1], [x0, z1], [x0, z0], [x1, z0], [x1, z1], [R.x1 + 0.4, z1]]);
    // המקומות: קווים ב-45°, במקביל למשאיות
    const rows = [[1010, 2406.2, 1, 18.6], [1000, 2420, -1, 12.6], [1000, 2446.6, 1, 12.6]]; rows.forEach(([rx, nz, dz, len], r) => { const n = TRUCK_ROWS[r].length; for (let i = 0; i <= n; i++) { const x = rx + i * 6.4 - 3.2; line(A, [x + 0.5, nz + dz * 0.5], [x + 0.5 - S2 * len, nz + dz * (0.5 - S2 * len)], 0.13); } });
    for (const z of [a1, a2]) for (let x = 986; x < 1092; x += 6) line(A, [x, z], [x + 3, z], 0.13); for (let x = 998; x < 1088; x += 28) { arrow(A, x, a1 + 2.6, 1, 0); arrow(A, x + 8, a1 - 2.6, -1, 0); arrow(A, x, a2 + 2.6, 1, 0); arrow(A, x + 8, a2 - 2.6, -1, 0); }
    line(A, [G.x, R.z0 + 1], [G.x, G.z - 4], 0.13); line(A, [G.x, G.z + 4], [G.x, R.z1 - 1], 0.13); line(A, [G.x + 0.9, G.z + 5], [G.x + 5.6, G.z + 5], 0.4); line(A, [G.x - 0.9, G.z - 5], [G.x - 5.6, G.z - 5], 0.4); arrow(A, G.x + 3, G.z + 9, 0, -1); arrow(A, G.x - 3, G.z + 9, 0, 1);
    hedge(998, 2430.6, 1040.5, 2434.4); hedge(1047.5, 2430.6, 1088.5, 2434.4);
    for (const m of D.masts) mast(m[0], m[1]); flood([a1, a2].flatMap((z) => [980, 1006, 1032, 1058, 1084].map((x) => [x, z])).concat([[1044, 2478], [1070, 2468], [966, 2456], [966, 2416]]));
    cross(A, 1038.4, 1049.6, 2494.6, 2499.6);
    gate(G.x, G.z, G.half, true, title(D.name, 'סמיטריילרים · מכליות · משאיות', C.navy, '#ffffff', C.amber));
    wash(D.wash, title('שטיפת משאיות', '', C.blue, '#ffffff', '#7fe6f0', 768, 136)); arrow(A, D.wash.x1 + 6, D.wash.z, -1, 0); arrow(A, D.wash.x0 - 6, D.wash.z, -1, 0);
    // הנגררים עוצרים (גם כשראש התורן נסע)
    for (const t of depotTrailers()) { const s = Math.sin(t.heading), c = -Math.cos(t.heading); solid({ P: (u, v) => [t.x - s * v - c * u, t.z - c * v + s * u] }, -1.26, 1.2, 1.26, 11.75, 3.9, 'trailer'); }
    // הרחבה של קפה הנהגים: שולחנות ושמשיות, ועמוד שלט ליד השער
    for (const [x, z] of [[982, 2463], [982, 2467], [982, 2471]]) { const y = Y(x, z); cyl(A, x, z, y, 0.06, 0.06, 2.3, C.steel); cyl(A, x, z, y + 0.72, 0.55, 0.55, 0.05, '#a9774a', PL, undefined, 10); cyl(A, x, z, y + 2.15, 1.35, 0.08, 0.5, '#e2661a', PL, undefined, 8); for (const s of [-0.85, 0.85]) box(A, x, z + s, y, 0.42, 0.42, 0.46, C.navy); solid(A, x - 0.5, z - 0.5, x + 0.5, z + 0.5, 1, 'table'); }
    { const x = 1033.6, z = 2487, y = H(x, z); box(A, x, z, y - 0.4, 2.6, 0.4, 6.8, C.navy); const c = cell(256, 512, (g, W, Hh) => { g.fillStyle = C.navy; g.fillRect(0, 0, W, Hh); txt(g, 'נהגים', W / 2, 60, 66, '#ffffff'); ['דלק', 'קפה', 'שטיפה', 'חניה'].forEach((s, i) => { g.fillStyle = i % 2 ? '#1b4f82' : '#0f3357'; g.fillRect(14, 118 + i * 94, W - 28, 84); txt(g, s, W / 2, 162 + i * 94, 54, i ? '#ffffff' : '#ffd34d'); }); }, 256); for (const e of [-1, 1]) sign(A, c, 2.4, 4.8, x, z + e * 0.22, y + 3.9, [0, e], [0.12, 0.95]); solid(A, x - 1.3, z - 0.2, x + 1.3, z + 0.2, 6, 'totem'); }
  }

  // ================= חניון האוטובוסים =================
  { const D = BUSES, L = D.lot, A = WORLD, G = D.gate, R = D.road;
    fence(A, [[L.x0 + 0.4, R.z0 - 0.4], [L.x0 + 0.4, L.z0 + 0.4], [L.x1 - 0.4, L.z0 + 0.4], [L.x1 - 0.4, L.z1 - 0.4], [L.x0 + 0.4, L.z1 - 0.4], [L.x0 + 0.4, R.z1 + 0.4]]);
    cross(A, 1982.2, 1986.6, R.z0 + 0.3, R.z1 - 0.3);
    [1047, 1076.5].forEach((z, r) => { const n = BUS_ROWS[r].length; for (let i = 0; i <= n; i++) line(A, [2024 + (i - 0.5) * 3.95, z - 6.6], [2024 + (i - 0.5) * 3.95, z + 6.8], 0.12); line(A, [2024 - 1.97, z + 6.8], [2024 + (n - 0.5) * 3.95, z + 6.8], 0.12, C.yellow); });
    for (let x = 2016; x < 2134; x += 6) line(A, [x, G.z], [x + 3, G.z], 0.13); for (const x of [2030, 2062, 2094]) { arrow(A, x, G.z + 2.8, 1, 0); arrow(A, x + 6, G.z - 2.8, -1, 0); arrow(A, x, 1061.6, 1, 0); } line(A, [1986, G.z], [1990.4, G.z], 0.13); line(A, [1998, G.z], [2010, G.z], 0.13);
    for (const m of D.masts) mast(m[0], m[1], 12); flood([2026, 2052, 2078, 2104, 2128].flatMap((x) => [[x, 1062], [x, 1094]]).concat([[1994, 1095]])); gate(G.x, G.z, G.half, false, title(D.name, 'אוטובוסי טורבו', '#17181c', C.amber, C.amber)); wash(D.wash, title('שטיפת אוטובוסים', '', '#17181c', '#ffffff', C.amber, 768, 136));
    // המשרד: סדרן העבודה
    { const o = D.office, [[x0, z0], , [x1, z1]] = o.poly, x = (x0 + x1) / 2, z = (z0 + z1) / 2, y = Y(x, z); box(A, x, z, y - 0.5, x1 - x0, z1 - z0, o.h + 0.5, C.cream); box(A, x, z, y + o.h, x1 - x0 + 0.7, z1 - z0 + 0.7, 0.3, '#17181c', PL, { bottom: true, topCol: col('#8f8b80') }); for (const u of [x0 + 2.4, x0 + 5.6, x1 - 1.9]) { box(A, u, z0 - 0.02, y + 1.05, 2.3, 0.06, 1.4, '#7f9fb0', [K.CURTAIN, 299, 1.4, 12]); box(A, u, z0 - 0.06, y + 0.95, 2.5, 0.12, 0.1, '#17181c'); } box(A, x0 + 8.4, z0 - 0.03, y, 1.1, 0.08, 2.2, '#17181c'); box(A, x0 + 8.4, z0 - 0.5, y + 2.4, 1.9, 1, 0.1, C.amber, PL, { bottom: true });
      // הקיר שפונה לרחוב והקיר האחורי: חלונות, פס ענבר ושלט — לא קיר חלק
      for (const v of [z - 1.5, z + 1.5]) { box(A, x0 - 0.02, v, y + 1.05, 0.06, 2.1, 1.4, '#7f9fb0', [K.CURTAIN, 299, 1.4, 12]); box(A, x0 - 0.06, v, y + 0.95, 0.12, 2.3, 0.1, '#17181c'); } for (const u of [x0 + 2.6, x, x1 - 2.6]) { box(A, u, z1 + 0.02, y + 1.05, 2.1, 0.06, 1.4, '#7f9fb0', [K.CURTAIN, 299, 1.4, 12]); box(A, u, z1 + 0.06, y + 0.95, 2.3, 0.12, 0.1, '#17181c'); }
      box(A, x, z, y - 0.4, x1 - x0 + 0.08, z1 - z0 + 0.08, 0.95, '#5f6468'); box(A, x0 - 0.03, z, y + 2.72, 0.06, z1 - z0, 0.12, C.amber); sign(A, title('אוטובוסי טורבו', '', '#17181c', C.amber, C.amber, 640, 128), 3.2, 0.62, x0 - 0.09, z, y + 3.2, [-1, 0]);
      sign(A, title('סדרן העבודה', '', '#17181c', C.amber, C.amber, 640, 128), 3.4, 0.68, x0 + 4, z0 - 0.09, y + 3.05, [0, -1]); solid(A, x0, z0, x1, z1, o.h, o.id); }
    // המוסך הפתוח: חמישה תאים פתוחים לדרום
    { const h = D.hall, W = h.x1 - h.x0, x = (h.x0 + h.x1) / 2, y = Y(x, h.z1), B = W / h.bays, d = h.z1 - h.z0;
      box(A, x, h.z0 + 0.2, y - 0.5, W, 0.4, h.h + 0.5, C.wall, METAL); for (const e of [h.x0 + 0.2, h.x1 - 0.2]) { box(A, e, (h.z0 + h.z1) / 2, y - 0.5, 0.4, d, h.h + 0.5, C.wall, METAL); solid(A, e - 0.2, h.z0, e + 0.2, h.z1, h.h, 'hall'); } solid(A, h.x0, h.z0, h.x1, h.z0 + 0.4, h.h, 'hall');
      box(A, x, h.z0 + 0.45, y, W - 0.8, 0.06, 2.4, '#8d949a', IN); box(A, x, h.z0 + 0.45, y + 2.4, W - 0.8, 0.06, 0.18, C.amber, IN); area(A, h.x0 + 0.4, h.z0 + 0.4, h.x1 - 0.4, h.z1, '#a7aaa8', CONC, 0.022);
      box(A, x, (h.z0 + h.z1) / 2, y + h.h, W + 1.2, d + 1.6, 0.5, '#17181c', PL, { bottom: true, topCol: col(C.roof) }); box(A, x, h.z1 + 0.84, y + h.h + 0.02, W + 1.24, 0.06, 0.2, C.amber, GLOW);
      for (let i = 0; i <= h.bays; i++) { const u = h.x0 + i * B; box(A, Math.max(h.x0 + 0.2, Math.min(h.x1 - 0.2, u)), h.z1 - 0.2, y - 0.3, 0.4, 0.4, h.h + 0.3, C.amber); if (i && i < h.bays) solid(A, u - 0.2, h.z1 - 0.4, u + 0.2, h.z1, h.h, 'col'); }
      for (let i = 0; i < h.bays; i++) { const u = h.x0 + (i + 0.5) * B; for (const v of [h.z0 + 5, h.z0 + 13]) box(A, u, v, y + h.h - 0.08, 0.5, 4.4, 0.08, C.cool, LAMP, { bottom: true }); if (env.spots) env.spots.push([u, h.z1 - 5, 9, 0xf2f6ff, 0.8, LAMP_LED, h.h]); sign(A, num(i + 1, '#17181c', C.amber), 1, 1, u, h.z1 + 0.88, y + h.h - 0.5, [0, 1]); line(A, [u - 1.7, h.z0 + 3], [u - 1.7, h.z1 - 0.6], 0.12, C.yellow); line(A, [u + 1.7, h.z0 + 3], [u + 1.7, h.z1 - 0.6], 0.12, C.yellow); }
      // כלים: ארונות אדומים, צמיגים, מגבה ומדפים; תא אחד פנוי לשחקן
      for (const u of [h.x0 + 6.4, h.x0 + 12.8, h.x0 + 25.6]) { box(A, u, h.z0 + 1, y, 1.4, 0.7, 1.15, C.red); for (let i = 1; i < 4; i++) box(A, u, h.z0 + 1.36, y + i * 0.27, 1.3, 0.03, 0.03, C.steel); }
      for (const [u, n] of [[h.x0 + 1.6, 4], [h.x0 + 2.9, 3], [h.x1 - 1.6, 4]]) for (let i = 0; i < n; i++) cyl(A, u, h.z0 + 1.4, y + i * 0.31, 0.5, 0.5, 0.29, '#1d1f22', PL, undefined, 12);
      box(A, x, h.z1 + 0.84, y + h.h + 0.5, 12.6, 0.2, 1.5, '#17181c'); sign(A, title('מוסך האוטובוסים', '', '#17181c', '#ffffff', C.amber, 1024, 128), 12.2, 1.4, x, h.z1 + 0.96, y + h.h + 1.25, [0, 1], [0.12, 1]);
      addDry('bus-hall', [[h.x0, h.z0], [h.x1, h.z0], [h.x1, h.z1 + 0.8], [h.x0, h.z1 + 0.8]], y - 1, y + h.h); }
  }

  // ================= הרציפים של התחנה המרכזית =================
  { const D = STATION, A = { P: stW, ang: Math.atan2(D.U[1], D.U[0]) }, k = D.curb, r = D.roof, y = Y(...stW(20, 20)), top = y + r.h, o = D.office;
    area(A, k.u0, k.v0, k.u1, k.v1 - 0.45, '#cfc6b4', PAV, 0.03); area(A, k.u0, k.v1 - 0.45, k.u1, k.v1, C.yellow, MARK, 0.035); area(A, -0.4, k.v0, k.u0, 14, '#cfc6b4', PAV, 0.03);
    for (let i = 0; i <= D.bays; i++) { const u = D.bay0 + (i - 0.5) * D.pitch; line(A, [u, k.v1], [u, D.nose + 12.6], 0.14, C.yellow); if (i < D.bays) { const c = bayU(i); box(A, c, D.nose - 0.3, y, 2.2, 0.26, 0.16, C.yellow); sign(A, num(i + 1), 1.15, 1.15, c, r.v1 + 0.16, top - 0.75, [0, 1], [0.2, 1]); sign(A, num(i + 1), 0.8, 0.8, c, k.v1 - 2.2 - 0.09, y + 2.75, [0, -1], [0.2, 1]); sign(A, num(i + 1), 0.8, 0.8, c, k.v1 - 2.2 + 0.09, y + 2.75, [0, 1], [0.2, 1]); box(A, c, k.v1 - 2.2, y + 2.33, 0.86, 0.14, 0.86, C.navy); box(A, c, k.v1 - 2.2, y + 3.19, 0.06, 0.06, top - y - 3.19, C.steel); } }
    // הגגון: לוח לבן דק עם מצח ענבר, עמודים, ותאורה קרירה מתחת
    const um = (k.u0 + k.u1) / 2, uw = k.u1 - k.u0 + 1, vm = (r.v0 + r.v1) / 2, vd = r.v1 - r.v0; box(A, um, vm, top, uw, vd, 0.34, C.white, PL, { bottom: true, topCol: col('#c9ccc9') }); box(A, um, r.v1 + 0.04, top + 0.02, uw + 0.04, 0.1, 0.24, C.amber, GLOW); box(A, um, vm, top + 0.34, uw * 0.96, 1.2, 0.5, C.navy);
    for (let i = 0; i < 5; i++) { const u = D.bay0 - D.pitch / 2 + i * D.pitch * 2; cyl(A, u, 5.2, y - 0.2, 0.2, 0.2, top - y + 0.2, C.navy, PL, { noTop: true }); solid(A, u - 0.22, 4.98, u + 0.22, 5.42, 3, 'col'); for (const s of [-1, 1]) rod(A, [u, 5.2, top - 1.3], [u, 5.2 + s * 2.4, top], 0.12, C.navy); }
    for (let i = 0; i < D.bays; i++) { for (const v of [4, 10.4]) box(A, bayU(i), v, top - 0.05, 2.8, 0.34, 0.05, C.cool, LAMP, { bottom: true }); if (env.spots && i % 4 === 1) { const p = stW(bayU(i) + 2, 8); env.spots.push([p[0], p[1], 15, 0xf2f6ff, 0.8, LAMP_LED, r.h]); } }
    addDry('bus-platforms', [stW(k.u0, r.v0), stW(k.u1, r.v0), stW(k.u1, r.v1), stW(k.u0, r.v1)], y - 1, top);
    // ספסלים ופחים
    for (const i of [0, 1, 2, 4, 5, 6]) { const u = bayU(i) + D.pitch / 2; if (i % 2 === 1) continue; box(A, u, 3.4, y + 0.42, 2.4, 0.5, 0.08, '#a9774a'); box(A, u, 3.12, y + 0.62, 2.4, 0.06, 0.42, '#a9774a'); for (const s of [-0.95, 0.95]) box(A, u + s, 3.4, y, 0.1, 0.44, 0.44, C.steel); solid(A, u - 1.2, 3.1, u + 1.2, 3.66, 0.9, 'bench'); } for (const u of [2.2, 22, 41.4]) cyl(A, u, 3.3, y, 0.28, 0.32, 0.85, C.teal, PL, undefined, 10);
    // לוח היציאות: הקווים האמיתיים של העיר
    const lines = ((world.bus && world.bus.loops) || []).slice(0, 3).map((l) => String(l.name).split('—').map((s) => s.trim())), rowsB = [...lines.map((l, i) => [l[0], l[1] || '', i + 1]), ['שאטל', 'הטרמינל', 4], ['מהיר', 'היכל התערוכות', 6]];
    const brd = cell(1024, 512, (g, W, Hh) => { g.fillStyle = '#0a1622'; g.fillRect(0, 0, W, Hh); g.fillStyle = C.navy; g.fillRect(0, 0, W, 84); txt(g, 'יציאות', W / 2, 46, 56, '#ffffff'); g.textBaseline = 'middle'; g.direction = 'rtl'; rowsB.forEach((q, i) => { const Yr = 128 + i * 78; if (i % 2) { g.fillStyle = '#10212f'; g.fillRect(0, Yr - 38, W, 76); } g.textAlign = 'right'; g.font = `800 40px ${FONT}`; g.fillStyle = '#ffd34d'; g.fillText(q[0], W - 28, Yr); g.fillStyle = '#ffffff'; let f = 38; do { g.font = `700 ${f}px ${FONT}`; f -= 2; } while (g.measureText(q[1]).width > 560); g.fillText(q[1], W - 190, Yr); g.textAlign = 'left'; g.font = `800 38px ${FONT}`; g.fillStyle = '#7fe0a0'; g.fillText('רציף ' + q[2], 28, Yr); }); }, 768);
    for (const u of [13.2, 32.8]) { const v = k.v1 - 5; box(A, u, v, y + 2.55, 4.1, 0.2, 2.1, '#0a1622'); for (const e of [-1, 1]) sign(A, brd, 3.9, 1.95, u, v + e * 0.12, y + 3.6, [0, e], [0.75, 1]); for (const s of [-1.8, 1.8]) box(A, u + s, v, y + 4.6, 0.07, 0.07, top - y - 4.6, C.steel); }
    box(A, 21.8, r.v1 - 0.1, top + 0.34, 17.4, 0.24, 1.7, C.navy); sign(A, title('התחנה המרכזית', 'רציפים 1–8', C.navy, '#ffffff', C.amber, 1024, 128), 17, 1.6, 21.8, r.v1 + 0.04, top + 1.2, [0, 1], [0.16, 1]);
    // הכניסה מהשדרה: קווים, חצים ושלט; גדר חיה בצדדים
    cross(A, -4.6, 0.2, D.gate.v - D.gate.half, D.gate.v + D.gate.half);
    line(A, [1, D.gate.v], [10, D.gate.v], 0.13); arrow(A, 4.5, D.gate.v + 3.2, 1, 0); arrow(A, 4.5, D.gate.v - 3.2, -1, 0);
    { const v = D.gate.v + D.gate.half + 2.7, p = stW(0.6, v), yp = H(...p); box(A, 0.6, v, yp - 0.4, 0.34, 0.34, 3.55, C.navy); box(A, 0.6, v, yp + 3.1, 0.24, 3.6, 1.5, C.navy); const c = title('תחנה מרכזית', 'כניסת אוטובוסים', C.navy, '#ffffff', C.amber, 512, 200); for (const e of [-1, 1]) sign(A, c, 3.5, 1.4, 0.6 + e * 0.13, v, yp + 3.85, [e, 0], [0.16, 1]); solid(A, 0.4, v - 0.2, 0.8, v + 0.2, 3, 'post'); }
    const W2 = (u0, v0, u1, v1) => { const al = u1 - u0 > v1 - v0, l = al ? u1 - u0 : v1 - v0, n = Math.max(1, Math.round(l / 5)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, u = al ? u0 + l * t : (u0 + u1) / 2, v = al ? (v0 + v1) / 2 : v0 + l * t, w = al ? l / n - 0.4 : u1 - u0, d = al ? v1 - v0 : l / n - 0.4; box(A, u, v, y - 0.4, al ? l / n : w + 0.3, al ? d + 0.3 : l / n, 0.75, C.conc, CONC); box(A, u, v, y + 0.35, w, d, 0.6, i % 2 ? C.green : '#4b8a4c'); } solid(A, u0, v0, u1, v1, 0.9, 'hedge'); };
    W2(42.9, 10, 43.5, 41.5); W2(0.2, 49, 32.4, 49.7); W2(-0.2, 15, 0.4, 28.2);
    // הביתן: סדרן ומודיעין
    { const u = (o.u0 + o.u1) / 2, v = (o.v0 + o.v1) / 2, w = o.u1 - o.u0, d = o.v1 - o.v0; box(A, u, v, y - 0.5, w, d, 1.5, C.navy); box(A, u, v, y + 1, w - 0.1, d - 0.1, 1.7, '#8fb4c8', [K.CURTAIN, 361, 1.7, 16], { noTop: true }); box(A, u, v, y + 2.7, w, d, o.h - 2.7, C.white); box(A, u, v, y + o.h, w + 1.4, d + 1.4, 0.26, C.navy, PL, { bottom: true, topCol: col('#c9ccc9') }); for (let i = 0; i <= 4; i++) for (const e of [o.v0, o.v1]) box(A, o.u0 + (w * i) / 4, e, y + 1, 0.12, 0.12, 1.7, C.white); sign(A, title('מודיעין וסדרן', '', C.navy, '#ffffff', C.amber, 640, 120), 5.4, 1, u, o.v0 - 0.03, y + 3.26, [0, -1], [0.16, 1]); solid(A, o.u0, o.v0, o.u1, o.v1, o.h, o.id); }
    { const p = stW(21, 47); mast(p[0], p[1], 11); flood([[10, 30], [31, 28]].map(([u, v]) => stW(u, v))); }
  }
}
