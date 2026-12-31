// "סוד המבצר" — הקירות של המפעל הסמוי: חדרים, פתחים, תקרות, צלעות ותעלה. אור אפוי בקודקודים (כמו בור המים), רשת אחת.
import { C } from '../fortress/build.js';
import { K } from '../materials.js';
import { Y, W0 } from './data.js';
import { col, hash1 } from '../geo.js';
import { ROOMS, DOORS, RAMP, MID } from './layout.js';

export const LAMPS = [ // a, מעל הרצפה, b, עוצמה
  [9, 2.9, -28.7, 1.1], [9, 2.9, -21.3, 1.1], [16.6, 3.4, -32.7, 1.1], [24.4, 3.4, -32.7, 1.1], [14.4, 3.4, -17.3, 1.1], [24.4, 3.4, -17.3, 1.1], [20.4, 2.4, -25, 0.55], [14.2, 3, -8.1, 1], [22.6, 3, -11.6, 1], [31.6, 3.1, -19.3, 1], [38.6, 3.1, -19.3, 1], [35, 3.6, -32.7, 0.9], [42.5, 3.1, -14.4, 1], [52.7, 3.1, -22.6, 1], [47.6, 3.4, -12.3, 1], [38.3, 3.1, -4, 1], [45.3, 3.4, 2.7, 1.1], [52.3, 3.1, -6.6, 1], [45.3, 3.4, -10.5, 0.8], [54.1, 2.4, -14.4, 0.9], [56.5, -0.4, -4.2, 1],
];
const SAND = col('#dcb981'), FIRE = [col('#ff8a2a'), col('#ffe39a')];
export function buildShell(kit) {
  let box = null; const near = (d) => (d < 0.06 ? 1 : 0.42 + 0.58 * Math.min(1, d / 1.3)), light = (a, y, b, na, ny, nb) => { let s = 0.045; for (const [la, ly, lb, k] of LAMPS) { const x = la - a, v = W0 + ly - y, z = lb - b, d2 = x * x + v * v + z * z; if (d2 > 190) continue; const d = Math.sqrt(d2) || 1; s += (k * 1.05 * Math.max(0.16, (x * na + v * ny + z * nb) / d)) / (1 + d2 * 0.36); } if (box) s *= near(a - box[0]) * near(box[2] - a) * near(b - box[1]) * near(box[3] - b) * near(y - box[4]) * near(box[5] - y); /* צל בפינות ומתחת לתקרה */ return Math.min(1.3, s * 1.25); };
  const m = kit.mesher(light, () => [1, 0.86, 0.68]), M = { kind: K.MASON }, FI = { kind: K.FINE };
  const cutsOf = (id, ax, p) => Object.values(DOORS).filter((d) => d.ax === ax && d.rooms.includes(id) && (Math.abs(d.p - p) < 0.01 || Math.abs(d.p + d.d - p) < 0.01)).sort((x, z) => x.c - z.c);
  for (const [id, r] of Object.entries(ROOMS)) {
    const [a0, b0, a1, b1, h] = r, ramp = id === 'R', y1 = W0 + h, lo = ramp ? MID - 0.2 : W0; box = [a0, b0, a1, b1, lo, y1]; m.set({ tess: 1.05 });
    const side = (ax, p, s0, s1, dir) => { const wl = (x, z, y, yy, c, o) => { if (z - x < 0.01) return; if (ax === 'a') m.wall(p, x, p, z, y, yy, c, { out: [dir, 0, 0], ...o }); else m.wall(x, p, z, p, y, yy, c, { out: [0, 0, dir], ...o }); }; let s = s0; const cs = cutsOf(id, ax, p); for (const d of [...cs, null]) { const x = d ? d.c - d.hw : s1; wl(s, x, lo, W0 + 1.15, C.plasterD, FI); wl(s, x, W0 + 1.15, W0 + 1.28, C.red, { ...FI, tess: 0 }); wl(s, x, W0 + 1.28, W0 + 1.75, C.wallL, { ...M, pat: 1 }); wl(s, x, W0 + 1.75, y1, C.cave, { kind: K.ROCK, pat: 0 }); if (d) { wl(x, x + 2 * d.hw, W0 + d.h, y1, C.wall, M); s = x + 2 * d.hw; } } };
    side('a', a0, b0, b1, 1); side('a', a1, b0, b1, -1); side('b', b0, a0, a1, 1); side('b', b1, a0, a1, -1);
    if (ramp) { m.top(a0, b0, a1, RAMP.b0, W0, C.pave, { pat: 2 }); const n = 16, db = (RAMP.b1 - RAMP.b0) / n, dy = (W0 - MID) / n; for (let i = 0; i < n; i++) { const b = RAMP.b0 + i * db, y = W0 - (i + 1) * dy; m.top(a0, b, a1, b + db, y, C.wallL, { ...FI, tess: 0 }); m.wall(a0, b, a1, b, y, y + dy, C.wall, { ...FI, tess: 0, out: [0, 0, 1] }); } m.top(a0, RAMP.b1, a1, b1, MID, C.pave, { pat: 2 }); } else m.top(a0, b0, a1, b1, W0, C.pave, { pat: 2 });
    m.bottom(a0, b0, a1, b1, y1, C.cave, { kind: K.ROCK, pat: 1 });
    // חול שנערם בפינות, ואבנים קטנות שנשרו
    if (!ramp) for (let i = 0; i < 5; i++) { const q = hash1(i * 31 + a0 * 7), w = hash1(i * 57 + b0 * 3), e = i % 4, a = e === 0 ? a0 + 0.1 : e === 1 ? a1 - 0.1 : a0 + (a1 - a0) * q, b = e === 2 ? b0 + 0.1 : e === 3 ? b1 - 0.1 : b0 + (b1 - b0) * w, R = 0.7 + q * 1.3, P = Array.from({ length: 9 }, (_, k) => { const t = (k / 9) * 6.283, r = R * (0.65 + 0.35 * hash1(k * 13 + i * 5)); return [Math.max(a0, Math.min(a1, a + Math.cos(t) * r)), Math.max(b0, Math.min(b1, b + Math.sin(t) * r))]; }); m.fan(P, W0 + 0.022 + i * 0.001, SAND, { kind: K.ROCK, pat: 1, c: [Math.max(a0, Math.min(a1, a)), Math.max(b0, Math.min(b1, b))] }); }
    // צלעות אבן לרוחב התקרה
    if (!ramp && id !== 'S') { const long = b1 - b0 > a1 - a0, L = long ? b1 - b0 : a1 - a0, n = Math.max(1, Math.round(L / 3.6)); for (let i = 1; i < n; i++) { const p = (long ? b0 : a0) + (L * i) / n; if (long) m.box(a0, y1 - 0.42, p - 0.22, a1, y1, p + 0.22, C.wallL, { ...FI, skip: 'Y+y' }); else m.box(p - 0.22, y1 - 0.42, b0, p + 0.22, y1, b1, C.wallL, { ...FI, skip: 'Y+y' }); for (const s of [0, 1]) { const q = [[s ? a1 - 0.36 : a0, p], [p, s ? b1 - 0.36 : b0]][long ? 0 : 1]; if (cutsOf(id, long ? 'a' : 'b', long ? (s ? a1 : a0) : s ? b1 : b0).some((d) => Math.abs(d.c - p) < d.hw + 0.5)) continue; if (long) m.box(q[0], y1 - 1.5, p - 0.22, q[0] + 0.36, y1 - 0.42, p + 0.22, C.wallL, FI); else m.box(p - 0.22, y1 - 1.5, q[1], p + 0.22, y1 - 0.42, q[1] + 0.36, C.wallL, FI); } } }
  }
  box = null; m.set({ tess: 0.9 });
  for (const d of Object.values(DOORS)) { const x0 = d.p, x1 = d.p + d.d, s0 = d.c - d.hw, s1 = d.c + d.hw, y1 = W0 + d.h, o = { ...FI, tess: 0 }; if (d.ax === 'a') { m.top(x0 - 0.08, s0, x1 + 0.08, s1, W0 + 0.006, C.pave, o); m.bottom(x0, s0, x1, s1, y1, C.wallL, o); m.wall(x0, s0, x1, s0, W0, y1, C.wallL, { ...o, out: [0, 0, 1] }); m.wall(x0, s1, x1, s1, W0, y1, C.wallL, { ...o, out: [0, 0, -1] }); } else { m.top(s0, x0 - 0.08, s1, x1 + 0.08, W0 + 0.006, C.pave, o); m.bottom(s0, x0, s1, x1, y1, C.wallL, o); m.wall(s0, x0, s0, x1, W0, y1, C.wallL, { ...o, out: [1, 0, 0] }); m.wall(s1, x0, s1, x1, W0, y1, C.wallL, { ...o, out: [-1, 0, 0] }); } }
  // ארבעה עמודים באולם, ומנורות על הקירות
  for (const a of [16.2, 24.6]) for (const b of [-29.6, -20.6]) { m.box(a - 0.62, W0, b - 0.62, a + 0.62, W0 + 0.35, b + 0.62, C.wallL, FI); m.cyl(a, W0 + 0.35, b, 0.44, 0.38, 4.9, 12, C.plaster, FI); m.box(a - 0.58, W0 + 5.25, b - 0.58, a + 0.58, W0 + 6.2, b + 0.58, C.wallL, FI); }
  for (const [a, y, b] of LAMPS) if (a !== 20.4) { const Y0 = W0 + y - 0.45, F2 = { ...FI, tess: 0, shade: 0 }; m.cyl(a, Y0 - 0.35, b, 0.03, 0.05, 0.4, 6, C.woodD, FI); m.cyl(a, Y0, b, 0.06, 0.13, 0.12, 8, C.iron, FI); m.cyl(a, Y0 + 0.1, b, 0.1, 0.02, 0.44, 7, FIRE[0], { ...F2, light: 2.2 }); m.cyl(a, Y0 + 0.1, b, 0.055, 0.01, 0.28, 6, FIRE[1], { ...F2, light: 3 }); }
  // התעלה היבשה שברצפה: מהבור אל האולם ואל הגלגלים (רק ציור; עוברים מעליה)
  const ch = (a0, b0, a1, b1) => { m.top(a0, b0, a1, b1, W0 + 0.012, C.dark, { ...FI, tess: 0 }); const along = a1 - a0 > b1 - b0; for (const s of [0, 1]) if (along) m.top(a0, (s ? b1 : b0) - 0.09, a1, (s ? b1 : b0) + 0.09, W0 + 0.02, C.wallD, { ...FI, tess: 0 }); else m.top((s ? a1 : a0) - 0.09, b0, (s ? a1 : a0) + 0.09, b1, W0 + 0.02, C.wallD, { ...FI, tess: 0 }); };
  ch(6, -23.3, 27.9, -22.7); ch(42.3, -20.9, 52.9, -20.3); ch(54.9, -20, 55.5, -14.7);
  const mesh = m.done('shell'); kit.torch = kit.halo(LAMPS.filter((l) => l[0] !== 20.4).map(([a, y, b]) => [a, W0 + y - 0.2, b, 2.6])); void Y; return mesh;
}
