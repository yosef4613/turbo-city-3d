// "סוד המבצר" — המים של הארמון: יוצאים מהקיר של המרפסת האמצעית, עוברים בתעלה, יורדים אל החצר התחתונה ונופלים מהצוק.
// משמש את הסיום, ואחרי הניצחון זורם בכל ביקור (stub.js). רשתות קטנות וחומר אחד, בלי אורות.
import { groundAt } from '../../../shared/fortress.js';
import { createKit, PAL, ease } from './kit.js';
import { MID, LOW } from './layout.js';

const B0 = 7.5, HW = 0.62;
export function createFlow({ env, kit = null, k0 = 1 }) {
  const K = kit || createKit(env), g = kit ? K.group('flow') : K.root, o = K.out(0.3), W = PAL, parts = []; let k = k0, want = 1;
  const add = (s, ...a) => { const m = K.sheet(...a, g); m.userData.s = s; parts.push(m); return m; }, at = (a, y, hw) => [[a, y, B0 - hw], [a, y, B0 + hw]], strip = (s, p, q, hw, opt) => { const [x, z] = at(...p, hw), [u, v] = at(...q, hw); return add(s, [x, z, v, u], opt); };
  // אבן: פתח בקיר, תעלה, מרזב מעל המדרגות, אגן, תעלה ופתח בקצה
  o.at2(66.35, B0, MID, [1, 0]); o.box(0, 0, 0, 2.2, 1.7, 0.4, W.stoneL).box(0, 0.75, -0.22, 1.4, 0.7, 0.05, ['#0a0705', 0]); const run = (a0, a1, y, hh = 0.3) => { o.at2((a0 + a1) / 2, B0, y, [1, 0]); for (const s of [-1, 1]) o.box(s * (HW + 0.12), 0, 0, 0.2, hh, a1 - a0, W.stoneL); o.box(0, 0, 0, 2 * HW, 0.05, a1 - a0, '#3f6a6c'); };
  run(66.6, 84, MID + 0.02); run(83.9, 88.2, MID + 1.0, 0.34); o.at2(83.6, B0, MID, [1, 0]); for (const s of [-1, 1]) o.box(s * 0.7, 0, 0, 0.24, 1.0, 0.5, W.stoneL); o.at2(88.9, B0, LOW, [1, 0]); o.cyl(0, 0, 0, 1.45, 1.45, 0.45, W.stoneL, 18).cyl(0, 0.36, 0, 1.25, 1.25, 0.12, '#2f7a80', 18); run(90.3, 104.2, LOW + 0.02); o.at2(104.5, B0, LOW, [1, 0]); for (const s of [-1, 1]) o.box(s * 0.8, 0, 0, 0.3, 1.25, 1.3, W.stoneL); o.box(0, -0.05, -0.2, 1.5, 0.1, 1.5, W.stone);
  o.done('stone', g);
  strip(0, [66.62, MID + 1.35], [66.95, MID + 0.3], 0.6, { op: 0.9 }); strip(0.08, [66.9, MID + 0.2], [83.7, MID + 0.2], HW, { op: 0.9 }); strip(0.3, [83.7, MID + 0.2], [83.9, MID + 1.2], HW, { op: 0.9 }); strip(0.32, [83.9, MID + 1.2], [88.2, MID + 1.18], HW, { op: 0.9 }); // הלחץ מהקו העתיק מרים את המים אל המרזב
  strip(0.4, [88.2, MID + 1.18], [88.85, LOW + 0.5], 0.66, { op: 0.8, n: 4 }); strip(0.42, [88.35, MID + 1.18], [89.2, LOW + 0.5], 0.5, { op: 0.45, n: 4 }); strip(0.55, [90.2, LOW + 0.2], [105.1, LOW + 0.16], HW, { op: 0.9 });
  const yb = groundAt(110, B0) + 0.3; for (const [a, w, op] of [[108.2, 1.2, 0.85], [109.4, 1.9, 0.5], [110.4, 2.5, 0.28]]) add(0.8, [[105.1, LOW + 0.18, B0 - HW], [105.1, LOW + 0.18, B0 + HW], [a, yb, B0 + w], [a, yb, B0 - w]], { op, n: 6 });
  K.halo([[88.8, LOW + 1.1, B0, 5], [109, yb + 1.4, B0, 9], [66.9, MID + 1, B0, 3.4]], g).children.forEach((q) => { q.material.color.set('#8fe6e6'); q.material.opacity = 0.5; }); const op = parts.map((m) => m.material.opacity);
  const show = () => { parts.forEach((m, i) => { const v = Math.max(0, Math.min(1, (k - m.userData.s * 0.8) * 5)); m.visible = v > 0.01; m.material.opacity = op[i] * v; }); }; show();
  return { root: g, step(dt) { if (!kit) K.waterStep(dt); if (k !== want) { k = Math.abs(want - k) < 0.002 ? want : k + Math.sign(want - k) * dt * 0.16; k = Math.max(0, Math.min(1, k)); show(); } }, set(v, now) { want = v; if (now) { k = v; show(); } }, get k() { return k; }, dispose() { if (!kit) K.dispose(); } };
}
void ease;
