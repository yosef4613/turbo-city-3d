// ערכת החדרים — דלת מעלית בקיר (מגדלי המשרדים, הדירות, מגדל המטה)
import { m } from './kit_mat.js';

/** דלת מעלית בקיר: פנל מתכת, משקוף, חץ ולוח קומות */
export function liftDoor(K, side, u, label = '') {
  const p = K.wall(side, u, 0), f = m('metal', '#c9ced3', { gloss: 0.7 }), d = m('metal', '#8f979e', { gloss: 0.8 });
  K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => {
    g.box(0, 0, -0.02, 1.5, 2.45, 0.1, m('metal', '#5a636b', { gloss: 0.4 }), { bottom: true }); for (const s of [-1, 1]) g.box(s * 0.3, 0.02, -0.07, 0.585, 2.18, 0.03, f, { bottom: true });
    g.box(0, 0.02, -0.088, 0.012, 2.18, 0.01, d); g.box(0, 2.26, -0.075, 0.46, 0.13, 0.03, m('flat', '#ff9a3a', { glow: 0.9 }), { bottom: true });
    g.box(0.95, 1.05, -0.02, 0.11, 0.24, 0.05, d); g.cyl(0.95, 1.15, -0.05, 0.022, 0.022, 0.012, m('flat', '#ffe2a6', { glow: 1 }), 10);
  });
  if (label) K.sign({ text: label, x: p.x + Math.sin(p.yaw) * 0.12, z: p.z - Math.cos(p.yaw) * 0.12, y: 2.52, w: 1.5, h: 0.24, yaw: p.yaw, bg: '#22303c' });
  return p;
}
