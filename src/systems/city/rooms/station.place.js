// תחנת הרכבת — שני אולמות כניסה, קובץ פנים אחד (station.js): הטרמינל (מחסן 781, מתחת לגשר של תחנת הטרמינל) והמרכז (מגדל 1265, ליד המעלית של התחנה).
// הרכבת עצמה והתחנות — world.rail. הנסיעה: קונים כרטיס בפנים, עולים לקרון ויוצאים ליד היציאה של תחנת היעד.
import { PlaneGeometry } from 'three';
import { col } from '../geo.js';
import { K } from '../materials.js';

const HALLS = [
  { id: 'station', st: 'st_airport', b: 781, near: { x: 1923, z: 3306 }, name: 'תחנת הרכבת — הטרמינל', label: 'תחנת הרכבת · הטרמינל', hello: 'רכבת טורבו סיטי. הקופה מימין, הרכבת ישר מאחורי השערים.' },
  { id: 'station_center', st: 'st_center', b: 1265, near: { x: 2054, z: 1262 }, name: 'תחנת הרכבת — המרכז', label: 'תחנת הרכבת · המרכז', hello: 'תחנת המרכז. שמונה תחנות, קו אחד, וכל העיר בחלון.' },
];
/** שביל מרוצף שנצמד לקרקע, מנקודה לנקודה */
function pave(env, H, a, b, w) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 1.6)), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, g = env.geo(a[0], a[1], 'ground'), c = col('#cfc6b4'), par = [K.PAVERS, 0, 3, 0], P = (d, o) => { const x = a[0] + ux * d - uz * o, z = a[1] + uz * d + ux * o; return [x, H(x, z) + 0.07, z]; };
  const up = (p, q, r, s) => { const vx = r[0] - p[0], vz = r[2] - p[2], wx = s[0] - q[0], wz = s[2] - q[2]; if (vz * wx - vx * wz >= 0) g.quadAuto(p, q, r, s, c, par); else g.quadAuto(p, s, r, q, c, par); };
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const d0 = (L * i) / n, d1 = (L * (i + 1)) / n, o0 = -w / 2 + (w * j) / 2, o1 = o0 + w / 2; up(P(d0, o0), P(d1, o0), P(d1, o1), P(d0, o1)); }
}
export default ({ world, H, edgeDoor, env }) => {
  if (!world.rail || !(world.rail.stations || []).length || !world.rail.loop) return null;
  return HALLS.map((q) => {
    const b = (world.buildings || []).find((x) => x.id === q.b); if (!b || !world.rail.stations.some((s) => s.id === q.st)) return null;
    const d = edgeDoor(b.poly, { near: q.near, out: 2 });
    // הסמל של הרכבת על הקיר, משמאל לדלת
    if (env.signBoard && Number.isFinite(d.wx)) { const cell = env.signBoard.cell(384, 302, (g, w, h) => { g.fillStyle = '#51050a'; g.fillRect(0, 0, w, h); if (env.brands && env.brands.drawBrand) env.brands.drawBrand(g, 'rail', 'logo', 0, 0, w, h, 'cover'); }), a = Math.atan2(-d.nx, d.nz), x = d.wx + Math.cos(a) * 5.2 + d.nx * 0.12, z = d.wz + Math.sin(a) * 5.2 + d.nz * 0.12; env.signBoard.add(cell, new PlaneGeometry(3.4, 2.67), x, H(d.wx + d.nx, d.wz + d.nz) + 2.5, z, Math.atan2(d.nx, d.nz), [0.5, 0.85]); }
    if (q.st === 'st_airport') { pave(env, H, [d.wx, d.wz - 0.2], [d.wx, d.wz - 6.6], 5.4); pave(env, H, [d.wx - 2.7, d.wz - 5.2], [d.wx - 13.5, d.wz - 5.2], 2.8); } // מהדלת אל המדרכה
    return {
      id: q.id, file: 'station', st: q.st, world, name: q.name, x: d.wx, z: d.wz, y: H(d.x, d.z), row: ['כרטיסים', 'שערים', 'רציף', 'כל העיר'], icon: '🚆', hello: q.hello,
      bg: 'radial-gradient(ellipse at 50% 40%,#7d1f2b 0%,#3c0b12 58%,#17060a 100%)',
      doors: [{ id: 'main', ...d, kind: 'glass', view: 'station', w: 4.6, color: '#5a1019', accent: '#ffd98a', label: q.label, labelBg: '#5a1019', labelFg: '#f8efda', to: { room: 'hall', at: [0, -1.8], yaw: 0 } }],
    };
  }).filter(Boolean);
};
