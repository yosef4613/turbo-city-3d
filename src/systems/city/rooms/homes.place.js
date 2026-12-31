// הבתים שקונים כדי לגור בהם (r9-homes): הדלת, השלט והחצר של כל בית בקטלוג (shared/homes.js). הפנים: casa_<שם>.js, על casa_common.js.
// הכול נכנס לגאומטריה ולאטלס השלטים של העיר, בזמן הטעינה. מה שמתחלף בקנייה (השלט, הפנסים) — שלטים עם toggle; city/homes/index.js מדליק ומכבה.
import * as THREE from 'three';
import { HOMES, homeXZ, homeHeading, ils } from '../../../shared/homes.js';
import { col } from '../geo.js';
import { K } from '../materials.js';

const P = [K.PLAIN, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif';
export const DOOR = { w: 1.24, h: 2.24, o: 0.2 }; // o — המרחק של הכנף מהקיר
const text = (g, t, x, y, px, w, c, wt = 800) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.font = `${wt} ${px}px ${F}`; g.fillText(t, x, y, w); };
const saleSign = (h) => (g, w, H) => { // לוח כחול־לבן: למכירה, השם, המחיר
  g.fillStyle = '#f7f2e4'; g.fillRect(0, 0, w, H); g.fillStyle = '#1d4f73'; g.fillRect(0, 0, w, H * 0.36); g.fillRect(0, H * 0.94, w, H * 0.06); g.strokeStyle = '#c9a24a'; g.lineWidth = H * 0.03; g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, H - g.lineWidth);
  text(g, 'למכירה', w / 2, H * 0.19, H * 0.26, w * 0.9, '#ffffff', 900); text(g, h.name, w / 2, H * 0.5, H * 0.17, w * 0.9, '#22313c'); text(g, ils(h.price), w / 2, H * 0.69, H * 0.17, w * 0.9, '#a8441f', 900); text(g, 'בית פתוח · נכנסים ומסתכלים', w / 2, H * 0.85, H * 0.095, w * 0.9, '#4c5a63', 600);
};
const mineSign = (g, w, H) => { // לוח עץ עם שם המשפחה... בלי שם משפחה: "הבית של יוסף"
  g.fillStyle = '#6d4526'; g.fillRect(0, 0, w, H); g.strokeStyle = 'rgba(40,22,10,.35)'; g.lineWidth = 2; for (let i = 1; i < 7; i++) { g.beginPath(); g.moveTo(0, (H * i) / 7); g.bezierCurveTo(w * 0.3, (H * i) / 7 - 5, w * 0.7, (H * i) / 7 + 6, w, (H * i) / 7); g.stroke(); }
  g.strokeStyle = '#e2c27a'; g.lineWidth = H * 0.035; g.strokeRect(H * 0.06, H * 0.06, w - H * 0.12, H - H * 0.12); text(g, 'הבית של', w / 2, H * 0.32, H * 0.2, w * 0.8, '#f3dfb4', 600); text(g, 'יוסף', w / 2, H * 0.64, H * 0.4, w * 0.8, '#ffe9b8', 900);
};

/** מצייר את הכניסה והחצר, ומחזיר את השלטים שמתחלפים: {sale, mine, lamps} */
function dress(env, h, y) {
  const d = h.door, g = env.geo(d.wx, d.wz, 'walls'), ang = Math.atan2(-d.nx, d.nz), rot = Math.atan2(d.nx, d.nz), B = env.signBoard, gy = (x, z) => (h.lot != null ? y - 0.1 : env.H(...homeXZ(h, x, z)));
  const box = (x, z, y0, w, dp, hh, c, par = P, a = 0, opt) => { const q = homeXZ(h, x, z); g.box(q[0], y0, q[1], w, dp, hh, ang + a, col(c), par, opt); };
  const cyl = (x, z, y0, r0, r1, hh, c, n = 8, par = P) => { const q = homeXZ(h, x, z); g.cyl(q[0], y0, q[1], r0, r1, hh, n, col(c), par); };
  const block = (x, z, w, dp, hh) => { const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => homeXZ(h, x + (i * w) / 2, z + (j * dp) / 2)), X = pts.map((q) => q[0]), Z = pts.map((q) => q[1]), b = gy(x, z); env.addCollider({ minX: Math.min(...X), maxX: Math.max(...X), minZ: Math.min(...Z), maxZ: Math.max(...Z), h: hh, y0: b - 0.4, y1: b + hh, id: 'home:' + h.id, exact: true, whole: true }, pts); };
  const plate = (cell, x, z, y0, w, hh, turn, em) => { if (!B) return null; const q = homeXZ(h, x, z), it = B.add(cell, new THREE.PlaneGeometry(w, hh), q[0], y0, q[1], rot + turn, em); it.toggle = true; return it; };
  const out = { sale: [], mine: [], lamps: [] };
  // ---- הדלת: פתח מואר, משקוף, גגון קטן, מדרגה ומזוזה. הכנף עצמה נפתחת (city/homes) ----
  const W = DOOR.w, H = DOOR.h, t = h.trim;
  box(0, 0.09, y, W, 0.06, H, '#ead9b4', LAMP); for (const s of [-1, 1]) box(s * (W / 2 + 0.11), 0.14, y - 0.05, 0.22, 0.28, H + 0.05, t); box(0, 0.14, y + H, W + 0.62, 0.32, 0.2, t);
  box(0, 0.5, y + H + 0.24, W + 1.1, 1.0, 0.09, h.wood); for (const s of [-1, 1]) box(s * (W / 2 + 0.36), 0.42, y + H - 0.02, 0.07, 0.6, 0.26, h.wood);
  box(0, 0.62, y - 0.62, W + 0.7, 0.86, 0.64, '#cfc4ad'); box(W / 2 + 0.11, 0.29, y + 1.42, 0.035, 0.03, 0.13, '#e8c566');
  for (const s of [-1, 1]) { const x = s * (W / 2 + 0.5); box(x, 0.2, y + 1.78, 0.05, 0.3, 0.05, '#2b2f33'); box(x, 0.33, y + 1.5, 0.2, 0.2, 0.3, '#2b2f33', P, 0, {}); if (B) { const c = B.cell(32, 32, (q, w, k) => { const l = q.createLinearGradient(0, 0, 0, k); l.addColorStop(0, '#fff3cf'); l.addColorStop(1, '#ffc860'); q.fillStyle = l; q.fillRect(0, 0, w, k); }, 32); B.cells[c].keep = true; for (const [dx, dz, a] of [[0, 0.104, 0], [0.104, 0, Math.PI / 2], [-0.104, 0, -Math.PI / 2]]) out.lamps.push(plate(c, x + dx, 0.33 + dz, y + 1.65, 0.15, 0.22, a, [0.5, 2.2])); } }
  // ---- השלט ----
  { const [x, z] = h.post, b = gy(x, z), T = b + 1.75; for (const s of [-1, 1]) box(x + s * 0.82, z, b - 0.3, 0.1, 0.1, 2.75, '#f2ede0'); box(x, z, T - 0.56, 1.62, 0.07, 1.12, '#8a5a34'); box(x, z, b + 2.4, 1.9, 0.14, 0.08, h.wood); block(x, z, 1.8, 0.2, 2);
    if (B) { const a = B.cell(384, 256, saleSign(h), 384), c = B.cell(384, 256, mineSign, 384); for (const s of [0, 1]) { const o = s ? -0.045 : 0.045; out.sale.push(plate(a, x, z + o, T, 1.54, 1.03, s * Math.PI, [0.1, 0.8])); out.mine.push(plate(c, x, z + o, T, 1.54, 1.03, s * Math.PI, [0.12, 1.0])); } } }
  // ---- החצר ----
  const leaf = ['#47703a', '#557f45', '#3b6232'];
  const D = {
    path(x, z, w, l) { for (let i = 0, n = Math.round(l / 0.8); i < n; i++) { const q = z - l / 2 + (i + 0.5) * (l / n); box(x, q, gy(x, q) - 0.12, w, l / n - 0.07, 0.17, i % 2 ? '#d9ccb1' : '#cfc1a4'); } },
    flora(x, z, w, c) { const b = gy(x, z); box(x, z, b - 0.25, w, 0.7, 0.5, '#b9a684'); box(x, z, b + 0.2, w - 0.14, 0.56, 0.07, '#5b4029'); for (let i = 0, n = Math.round(w * 5); i < n; i++) { const u = x - w / 2 + 0.16 + (i * (w - 0.32)) / Math.max(1, n - 1), v = z + ((i * 7) % 3 - 1) * 0.15, k = 0.2 + ((i * 5) % 4) * 0.04; cyl(u, v, b + 0.24, 0.1, 0.05, k, leaf[i % 3], 5); cyl(u, v, b + 0.22 + k, 0.03, 0.1, 0.09, i % 4 === 3 ? '#fff6e0' : c, 6); } },
    hedge(x, z, w, hh) { const n = Math.max(1, Math.round(w / 1.2)); for (let i = 0; i < n; i++) { const u = x - w / 2 + ((i + 0.5) * w) / n, b = gy(u, z); box(u, z, b - 0.3, w / n + 0.02, 0.55, hh + 0.3, leaf[i % 2 ? 0 : 2]); box(u, z, b + hh, w / n - 0.12, 0.42, 0.07, leaf[1]); } block(x, z, w, 0.55, hh); },
    gate(x, z, w) { for (const s of [-1, 1]) { const u = x + s * (w / 2 + 0.16), b = gy(u, z); box(u, z, b - 0.4, 0.36, 0.36, 1.75, h.trim); box(u, z, b + 1.35, 0.48, 0.48, 0.1, '#b9ab8e'); cyl(u, z, b + 1.45, 0.14, 0.11, 0.24, '#ffe2a6', 8, LAMP); block(u, z, 0.36, 0.36, 1.4); /* הכנף פתוחה פנימה */ const v = z - 0.62; for (const k of [0.25, 0.95]) box(x + s * (w / 2 - 0.04), v, b + k, 0.06, 1.1, 0.09, h.wood); for (let i = 0; i < 6; i++) box(x + s * (w / 2 - 0.04), z - 0.14 - i * 0.19, b + 0.12, 0.05, 0.1, 1.05, h.wood); } },
    seat(x, z) { const b = gy(x, z); for (const s of [-0.6, 0.6]) box(x + s, z, b - 0.2, 0.08, 0.42, 0.62, '#3a3d40'); for (let i = 0; i < 3; i++) box(x, z - 0.14 + i * 0.15, b + 0.42, 1.5, 0.12, 0.05, h.wood); for (let i = 0; i < 2; i++) box(x, z - 0.24, b + 0.6 + i * 0.18, 1.5, 0.05, 0.13, h.wood); block(x, z, 1.5, 0.5, 0.5); },
    grill(x, z) { const b = gy(x, z); box(x, z, b - 0.3, 1.7, 0.75, 1.1, '#c9b796'); box(x, z, b + 0.8, 1.84, 0.86, 0.08, '#6f665a'); box(x - 0.35, z, b + 0.88, 0.8, 0.55, 0.05, '#25282b'); for (let i = 0; i < 6; i++) box(x - 0.68 + i * 0.13, z, b + 0.95, 0.02, 0.52, 0.02, '#b9c0c5'); box(x, z - 0.36, b + 0.85, 1.7, 0.08, 0.7, '#bba885'); box(x - 0.35, z - 0.36, b + 1.5, 0.6, 0.3, 0.7, '#c9b796'); block(x, z, 1.8, 0.85, 1.6); },
    cypress(x, z) { const b = gy(x, z); cyl(x, z, b - 0.2, 0.09, 0.09, 0.6, '#6b4a30', 6); cyl(x, z, b + 0.3, 0.46, 0.52, 1.2, '#35583a', 9); cyl(x, z, b + 1.5, 0.5, 0.04, 3.4, '#3b613f', 9); block(x, z, 0.5, 0.5, 3); },
    crates(x, z) { const b = gy(x, z); for (const [i, j, k, c] of [[0, 0, 0, '#c08a4e'], [0.68, 0.1, 0, '#3f7f9a'], [0.25, 0.02, 0.42, '#d9b277']]) { box(x + i, z + j, b + k, 0.62, 0.5, 0.4, c, P, 0.1 * i); box(x + i, z + j, b + k + 0.36, 0.54, 0.42, 0.045, '#4a3626', P, 0.1 * i); } cyl(x - 0.7, z, b, 0.3, 0.3, 0.75, '#8a5a34', 12); block(x + 0.2, z, 1.9, 0.7, 0.9); },
    net(x, z) { const b = gy(x, z); for (const s of [-1, 1]) cyl(x, z + s * 1.3, b - 0.3, 0.05, 0.05, 2.3, '#7a5a3a', 6); box(x, z, b + 1.92, 0.05, 2.7, 0.05, '#7a5a3a'); for (let i = 0; i < 12; i++) box(x, z - 1.2 + i * 0.218, b + 0.7, 0.012, 0.03, 1.22, '#4f8f8a'); for (let i = 0; i < 6; i++) box(x, z, b + 0.75 + i * 0.2, 0.012, 2.5, 0.025, '#4f8f8a'); for (let i = 0; i < 5; i++) cyl(x, z - 1 + i * 0.5, b + 1.84, 0.07, 0.07, 0.1, i % 2 ? '#e8694a' : '#f2f0e8', 7); block(x, z, 0.2, 2.8, 1.9); },
  };
  for (const [k, ...a] of h.yard || []) D[k](...a);
  return out;
}

export default ({ H, env, ctx }) => {
  const reg = (env.homes = new Map()); // id → { y, sale, mine, lamps, door } — לעדכון אחרי קנייה (city/homes)
  return HOMES.map((h) => {
    const d = h.door, f = homeXZ(h, 0, 1.4), y = d.y != null ? d.y + 0.1 : H(...f) + (h.rise ?? 0.16), s = h.size, name = h.id.slice(5);
    let R = null; try { R = dress(env, h, y); } catch (e) { ctx.warn('בתים — החצר של ' + h.id + ': ' + (e && e.message)); }
    const pose = (x, z, sill, sg) => { const q = homeXZ(h, x, z); return { wx: q[0], wz: q[1], nx: d.nx * sg, nz: d.nz * sg, sill }; }, hd = homeHeading(h);
    const at = homeXZ(h, 0, 0), main = { id: 'main', ...pose(0, 0, h.sill ?? (h.lot != null ? 2.3 : 0.95), 1), heading: hd, y, draw: false, w: DOOR.w, halfW: 0.72, see: { w: DOOR.w, h: DOOR.h, o: 0.13, y }, to: { room: h.hall || 'hall', at: [0, -1.5], yaw: 0 } };
    main.x = at[0] + d.nx * 2; main.z = at[1] + d.nz * 2;
    const doors = [main];
    if (h.sea) { const q = pose(h.sea.x, h.sea.z, h.sea.sill, -1); doors.push({ id: 'sea', ...q, x: q.wx + q.nx * 2, z: q.wz + q.nz * 2, heading: (hd + Math.PI) % (Math.PI * 2), y: y + 0.05, draw: false, w: 2.2, halfW: 1, see: { w: 2.2, h: 2.5, o: 0.1, y }, to: h.sea.to || { room: 'living', at: [h.sea.x, s[1] + 1.2], yaw: Math.PI } }); }
    if (R) reg.set(h.id, { ...R, y, door: main });
    const VY = { n: hd, e: hd + Math.PI / 2, s: hd + Math.PI, w: hd - Math.PI / 2 };
    return {
      id: h.id, name: h.name, icon: h.icon, row: h.rooms, x: d.wx, z: d.wz, y, home: true, hello: h.text, sub: 'נכנסים הביתה…', bg: `radial-gradient(ellipse at 50% 40%,${h.color} 0%,#141a20 72%)`,
      views: (h.view || []).map((v) => { const q = homeXZ(h, v.x, v.z); return { storey: v.storey, side: v.side, x: q[0], z: q[1], y: v.abs ? v.y : y + v.y, yaw: VY[v.side] + (v.turn || 0), pitch: v.pitch }; }),
      variant: () => { const E = ctx.api('economy'), Q = E && E.homes && E.homes(); return Q && Q.own(h.id) ? 'own' : 'open'; }, doors, casa: name,
    };
  });
};
