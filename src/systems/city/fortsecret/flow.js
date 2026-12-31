// "סוד המבצר" — המים של הארמון: יוצאים מהקיר של המרפסת האמצעית, עוברים בתעלה, יורדים אל החצר התחתונה ונופלים מהצוק.
// משמש את הסיום, ואחרי הניצחון זורם בכל ביקור (stub.js), רק כשהמבצר הקרוב טעון. בלי אורות חיים.
import { groundAt } from '../../../shared/fortress.js';
import { createKit, PAL } from './kit.js';
import { MID, LOW } from './layout.js';

const B0 = 7.5, HW = 0.62;
export function createFlow({ env, kit = null, k0 = 1 }) {
  const K = kit || createKit(env), g = kit ? K.group('flow') : K.root, o = K.out(0.3), W = PAL, parts = [], puffs = [], drops = []; let k = k0, want = 1, t = 0;
  const add = (s, m) => { m.userData.at = s; m.userData.op = m.material.opacity; parts.push(m); return m; }, at = (a, y, hw) => [[a, y, B0 - hw], [a, y, B0 + hw]], strip = (s, p, q, hw, opt, hw2 = hw) => { const [x, z] = at(...p, hw), [u, v] = at(...q, hw2); return add(s, K.sheet([x, z, v, u], opt, g)); };
  // אבן: פתח בקיר, תעלה, מרזב מעל המדרגות, אגן, תעלה ופתח בקצה
  o.at2(66.35, B0, MID, [1, 0]); o.box(0, 0, 0, 2.2, 1.7, 0.4, W.stoneL).box(0, 0.75, -0.22, 1.4, 0.7, 0.05, ['#0a0705', 0]); const run = (a0, a1, y, hh = 0.3) => { o.at2((a0 + a1) / 2, B0, y, [1, 0]); for (const s of [-1, 1]) o.box(s * (HW + 0.12), 0, 0, 0.2, hh, a1 - a0, W.stoneL); o.box(0, 0, 0, 2 * HW, 0.05, a1 - a0, '#5b5a48'); };
  run(66.6, 84, MID + 0.02); run(83.9, 88.2, MID + 1.0, 0.34); o.at2(83.6, B0, MID, [1, 0]); for (const s of [-1, 1]) o.box(s * 0.7, 0, 0, 0.24, 1.0, 0.5, W.stoneL); o.at2(88.9, B0, LOW, [1, 0]); o.cyl(0, 0, 0, 1.55, 1.55, 0.45, W.stoneL, 18).cyl(0, 0.36, 0, 1.35, 1.35, 0.12, '#4a6f72', 18); for (let i = 0; i < 7; i++) o.rock(Math.cos(i * 0.9) * 1.1, 0.35, Math.sin(i * 0.9) * 1.1, 0.34, 0.32, 0.3, W.stoneD, i + 2); run(90.4, 104.2, LOW + 0.02); o.at2(104.5, B0, LOW, [1, 0]); for (const s of [-1, 1]) o.box(s * 0.8, 0, 0, 0.3, 1.25, 1.3, W.stoneL); o.box(0, -0.05, -0.2, 1.5, 0.1, 1.5, W.stone);
  const yb = groundAt(110, B0) + 0.3; for (let i = 0; i < 9; i++) { const a = 108.6 + Math.sin(i * 2.1) * 2.2, b = B0 + Math.cos(i * 1.7) * 2.6; o.at2(a, b, groundAt(a, b) - 0.2, [1, 0]); o.rock(0, 0, 0, 0.8 + (i % 3) * 0.3, 0.7 + (i % 2) * 0.4, 0.9, i % 2 ? '#8a6a44' : '#a07c50', i + 3); }
  // לפידים ליד המפלים: מאירים את המים בלילה
  const T = [[67.1, MID, B0 - 1.6], [87.2, LOW, B0 + 2.0], [90.6, LOW, B0 - 2.3], [103.4, LOW, B0 - 1.7], [103.4, LOW, B0 + 1.7]], fl = T.map(([a, y, b]) => { o.at2(a, b, y); o.cyl(0, 0, 0, 0.09, 0.07, 1.5, W.iron, 8).cyl(0, 1.5, 0, 0.12, 0.26, 0.2, W.iron, 10); const f = K.flame(a, y + 1.66, b, g); f.set(0.42); f.snap(); return f; });
  o.done('stone', g);
  strip(0, [66.62, MID + 1.35], [67.0, MID + 0.26], 0.66, { op: 0.95, fall: true, n: 3 }, 0.6); strip(0.08, [66.9, MID + 0.2], [83.7, MID + 0.2], HW, { op: 0.88 }); strip(0.3, [83.7, MID + 0.2], [83.9, MID + 1.2], HW, { op: 0.9 }); strip(0.32, [83.9, MID + 1.2], [88.2, MID + 1.18], HW, { op: 0.88 }); // הלחץ מהקו העתיק מרים את המים אל המרזב
  strip(0.4, [88.2, MID + 1.2], [88.85, LOW + 0.45], 0.72, { op: 0.95, n: 9, fall: true }, 0.95); strip(0.42, [88.28, MID + 1.2], [89.25, LOW + 0.45], 0.6, { op: 0.6, n: 9, fall: true, ph: 2 }, 1.15); strip(0.44, [88.1, MID + 1.18], [88.5, LOW + 0.45], 0.5, { op: 0.5, n: 9, fall: true, ph: 4 }, 0.8);
  strip(0.55, [90.3, LOW + 0.2], [105.1, LOW + 0.16], HW, { op: 0.88 });
  for (const [a, w, op, ph] of [[107.9, 2.0, 1, 0], [108.9, 3.0, 0.85, 2], [109.9, 4.1, 0.6, 4.4], [107.2, 1.3, 0.7, 1]]) strip(0.8, [105.0, LOW + 0.2], [a, yb], HW + 0.3, { op, n: 14, fall: true, ph }, w);
  const puff = (s, n, a, y, b, sp, sz, op) => { for (let i = 0; i < n; i++) { const m = add(s, K.puff(a + Math.sin(i * 2.3) * sp, y + (i % 3) * sz * 0.13, b + Math.cos(i * 3.1) * sp, sz * (0.75 + (i % 4) * 0.18), op, g)); m.userData.ph = i * 1.7; puffs.push(m); } };
  puff(0.02, 3, 67.05, MID + 0.35, B0, 0.3, 0.8, 0.5); puff(0.4, 3, 88.25, MID + 1.22, B0, 0.3, 0.9, 0.55); puff(0.5, 8, 88.95, LOW + 0.75, B0, 0.75, 1.5, 0.5); puff(0.52, 3, 89, LOW + 2.4, B0, 0.6, 3.2, 0.16); puff(0.8, 3, 105.1, LOW + 0.3, B0, 0.35, 1.1, 0.6); puff(0.9, 12, 108.6, yb + 0.7, B0, 2.4, 3.2, 0.5); puff(0.92, 4, 108.4, yb + 4, B0, 1.6, 6.5, 0.17);
  drops.push(add(0.5, K.drops(88.95, LOW + 0.5, B0, 0.8, 3.0, 130, g)), add(0.9, K.drops(108.6, yb + 0.2, B0, 1.9, 5.0, 190, g)));
  const show = () => { for (const m of parts) { const v = Math.max(0, Math.min(1, (k - m.userData.at * 0.8) * 5)); m.visible = v > 0.01; m.userData.v = v; m.material.opacity = m.userData.op * v; } }; show();
  return { root: g, step(dt) {
    t += dt; if (!kit) K.waterStep(dt); for (const f of fl) f.step(dt, t); for (const d of drops) d.userData.time.value = t; for (const m of puffs) if (m.visible) { const q = Math.sin(t * 1.9 + m.userData.ph); m.scale.setScalar(m.userData.s * (1 + 0.13 * q)); m.material.opacity = m.userData.op * m.userData.v * (0.85 + 0.15 * Math.sin(t * 2.7 + m.userData.ph * 2)); }
    if (k !== want) { k = Math.abs(want - k) < 0.002 ? want : k + Math.sign(want - k) * dt * 0.16; k = Math.max(0, Math.min(1, k)); show(); }
  }, set(v, now) { want = v; if (now) { k = v; show(); } }, get k() { return k; }, dispose() { if (!kit) K.dispose(); } };
}
