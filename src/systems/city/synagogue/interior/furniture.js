// בית הכנסת מבפנים — הבימה המרכזית, ספסלי העץ, שולחנות הלימוד, הסטנדרים ועמוד התפילה. מחזיר מושבים ונקודות עמידה למתפללים.
import { K } from './material.js';
import { L } from './tex.js';
import { BIMA, AMUD } from './plan.js';
import { C, plan, rect, framed } from './hall.js';

const PI = Math.PI, TAU = PI * 2;
export function buildFurniture(G, E) {
  const { segs, boxes, rects, lamps, glows, seats, stands } = E;
  const block = (x0, z0, x1, z1) => boxes.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: Math.abs(x1 - x0) / 2, hd: Math.abs(z1 - z0) / 2 });
  const BK = ['#5a1d14', '#3c1016', '#16233f', '#1a3a2a', '#4a2a10', '#241815'];
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function book(x, y, z, ry, open = false) { // ספר על שולחן — כריכה חלקה, פס זהב; פתוח — דפים בהירים ריקים
    G.push(x, y, z, ry);
    if (open) { G.mat('#3a1712', K.matte); G.box(-0.2, 0, -0.14, 0.2, 0.012, 0.14, 'b'); G.mat('#efe6d0', K.matte); for (const s of [-1, 1]) G.quad([Math.min(s * 0.19, 0), s < 0 ? 0.03 : 0.045, 0.13], [Math.max(s * 0.19, 0), s < 0 ? 0.045 : 0.03, 0.13], [Math.max(s * 0.19, 0), s < 0 ? 0.045 : 0.03, -0.13], [Math.min(s * 0.19, 0), s < 0 ? 0.03 : 0.045, -0.13], [s * 0.1, 1, 0]); } else { const h = 0.03 + rnd() * 0.03; G.mat(BK[Math.floor(rnd() * 6)], K.wood, 0, 1); G.box(-0.1, 0, -0.14, 0.1, h, 0.14, 'b'); G.mat(C.goldD, K.gold); G.box(-0.101, 0.004, -0.09, -0.08, h + 0.002, -0.08, 'b'); }
    G.pop();
  }
  // ===== ספסל: מושב, גב עם לוחות, צדדים מעוגלים, ומדף לספרים בגב למי שמאחור. פונה ‎+z (אל הארון) =====
  function bench(x0, x1, z) {
    const zb = z - 0.42, w = x1 - x0;
    G.mat(C.wood, K.wood); G.box(x0, 0.4, zb, x1, 0.46, z + 0.06, 'lr'); G.quad([x0, 0.05, z - 0.0], [x1, 0.05, z - 0.0], [x1, 0.4, z - 0.0], [x0, 0.4, z - 0.0], [0, 0, 1], null, [0.4, 0.4, 0.7, 0.7]);
    // הגב (נוטה מעט): פנים, גב, ראש
    const y1 = 1.06, t = 0.09; G.quad([x1, 0.46, zb + 0.05], [x0, 0.46, zb + 0.05], [x0, y1, zb - t], [x1, y1, zb - t], [0, 0.15, 1], null, [0.5, 0.5, 1, 1]); G.quad([x0, 0.05, zb], [x1, 0.05, zb], [x1, y1, zb - t - 0.04], [x0, y1, zb - t - 0.04], [0, 0, -1], null, [0.4, 0.4, 0.95, 0.95]);
    G.mat(C.woodL, K.wood); G.box(x0, y1, zb - t - 0.07, x1, y1 + 0.06, zb - t + 0.035, 'lr');
    const n = Math.max(1, Math.round(w / 1.2)), pw = w / n;
    for (let i = 0; i < n; i++) { const a = x0 + i * pw + 0.07, b = x0 + (i + 1) * pw - 0.07; G.mat(C.wood, K.carve, L.vine); const q = (y) => zb - 0.012 - (y - 0.05) / 1.01 * (t + 0.04); G.quad([b, 0.22, q(0.22)], [a, 0.22, q(0.22)], [a, 0.72, q(0.72)], [b, 0.72, q(0.72)], [0, 0, -1], [0, 0, 1, 1], 0.9); }
    G.mat(C.woodL, K.wood); G.quad([x0, 0.92, zb - 0.36], [x1, 0.92, zb - 0.36], [x1, 0.99, zb - 0.1], [x0, 0.99, zb - 0.1], [0, 1, -0.2]); G.quad([x0, 0.87, zb - 0.36], [x1, 0.87, zb - 0.36], [x1, 0.92, zb - 0.36], [x0, 0.92, zb - 0.36], [0, 0, -1]); // המדף
    for (const x of [x0, x1]) { // צד מעוגל עם ורדה
      const s = x === x0 ? -1 : 1, X = x + s * 0.06; G.mat(C.wood, K.wood);
      const pts = [[0, zb - 0.2], [0, z + 0.12], [0.42, z + 0.12], [0.62, z + 0.16], [0.68, z + 0.08], [0.7, zb + 0.2], [0.86, zb + 0.06], [1.16, zb - 0.06], [1.24, zb - 0.14], [1.16, zb - 0.22], [0.9, zb - 0.38], [0.84, zb - 0.38], [0.8, zb - 0.2]];
      const c = G.v([X, 0.5, zb + 0.08], [s, 0, 0], 0, 0); const ids = pts.map(([y, q]) => G.v([X, y, q], [s, 0, 0], q, y, y < 0.05 ? 0.6 : 1)); ids.forEach((id, i) => G.f(c, id, ids[(i + 1) % ids.length]));
      G.mat(C.woodL, K.wood); pts.forEach((p, i) => { if (!i) return; const q = pts[(i + 1) % pts.length]; const dy = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dy, dz); G.quad([x, p[0], p[1]], [X, p[0], p[1]], [X, q[0], q[1]], [x, q[0], q[1]], [0, -dz / l, dy / l], null, 0.9); });
      G.mat(C.wood, K.gilt, L.rosette); G.quad([X + s * 0.006, 0.3, zb - 0.02], [X + s * 0.006, 0.3, zb + 0.32], [X + s * 0.006, 0.64, zb + 0.32], [X + s * 0.006, 0.64, zb - 0.02], [s, 0, 0], [0, 0, 1, 1]);
    }
    for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.66) seats.push({ x, z: z - 0.12, yaw: PI, y: 0.46 });
    for (let i = 0; i < w / 1.5; i++) if (rnd() < 0.55) book(x0 + 0.3 + rnd() * (w - 0.6), 0.965, zb - 0.22, rnd() * 0.5 - 0.25, rnd() < 0.35);
    rects.push([x0 - 0.08, zb - 0.2, x1 + 0.08, z + 0.1, 0.72]);
  }
  const rows = []; for (let i = 0; i < 25; i++) rows.push(15.2 + i * 1.42);
  for (const s of [-1, 1]) {
    const B = (a, b, z) => bench(Math.min(s * a, s * b), Math.max(s * a, s * b), z);
    for (const z of rows) {
      const nearB = z > 27.2 && z < 39.6, tables = z > 26.6 && z < 40.2;
      if (nearB) { B(7.7, 10.2, z); } else { B(3.1, 10.2, z); }
      if (!tables) B(12.1, 17.9, z);
    }
    const inA = rows.filter((z) => !(z > 27.2 && z < 39.6)), f = inA.filter((z) => z < 30), g = inA.filter((z) => z > 30), nb = rows.filter((z) => z > 27.2 && z < 39.6);
    const bl = (a, b, list) => { if (list.length) block(s * (a - 0.1), list[0] - 0.85, s * (b + 0.1), list[list.length - 1] + 0.18); };
    bl(3.1, 10.2, f); bl(3.1, 10.2, g); bl(7.7, 10.2, nb); const tb = rows.filter((z) => !(z > 26.6 && z < 40.2)); bl(12.1, 17.9, tb.filter((z) => z < 30)); bl(12.1, 17.9, tb.filter((z) => z > 30));
    // ===== שולחנות לימוד: זוגות משני הצדדים =====
    for (let k = 0; k < 4; k++) {
      const z = 28.4 + k * 3.25, x0 = 12.5, x1 = 17.5, X0 = Math.min(s * x0, s * x1), X1 = Math.max(s * x0, s * x1);
      G.mat(C.woodL, K.wood); G.box(X0, 0.72, z - 0.45, X1, 0.78, z + 0.45, ''); G.mat(C.wood, K.wood); G.box(X0 + 0.12, 0.6, z - 0.36, X1 - 0.12, 0.72, z + 0.36, 't');
      for (const x of [X0 + 0.35, (X0 + X1) / 2, X1 - 0.35]) { for (const q of [-0.28, 0.28]) G.lathe(x, z + q, [[0.06, 0, 0.6], [0.06, 0.08], [0.035, 0.12], [0.065, 0.3], [0.035, 0.48], [0.055, 0.6]], 7); G.box(x - 0.03, 0.12, z - 0.28, x + 0.03, 0.18, z + 0.28, ''); }
      for (const q of [-1, 1]) { const zs = z + q * 0.86; G.mat(C.wood, K.wood); G.box(X0, 0.42, zs - 0.17, X1, 0.47, zs + 0.17, ''); for (const x of [X0 + 0.3, X1 - 0.3]) G.box(x - 0.04, 0, zs - 0.14, x + 0.04, 0.42, zs + 0.14); rects.push([X0, zs - 0.18, X1, zs + 0.18, 0.55]); for (let i = 0; i < 6; i++) seats.push({ x: X0 + 0.5 + i * 0.8, z: zs, yaw: q > 0 ? 0 : PI, y: 0.47, study: 1 }); }
      for (let i = 0; i < 11; i++) { const q = i % 2 ? 1 : -1; book(X0 + 0.4 + i * 0.42, 0.78, z + q * (0.18 + rnd() * 0.08), (q > 0 ? PI : 0) + rnd() * 0.4 - 0.2, rnd() < 0.62); }
      block(X0 - 0.1, z - 1.08, X1 + 0.1, z + 1.08); rects.push([X0, z - 0.45, X1, z + 0.45, 0.6]);
    }
    // סטנדרים בודדים לאורך המעבר הצדדי ולפני הבמה
    for (const [x, z] of [[11.15, 27.6], [11.15, 41.2], [7.6, 54.3], [9.2, 54.3]]) { shtender(s * x, z); stands.push({ x: s * x, z: z - 0.55, yaw: PI }); }
  }
  function shtender(x, z, k = 1) { // סטנדר: רגל מחורטת, לוח משופע, מדף
    G.push(x, 0, z, PI, k); G.mat(C.wood, K.wood); G.box(-0.24, 0, -0.18, 0.24, 0.06, 0.22); G.lathe(0, 0, [[0.09, 0.06, 0.7], [0.05, 0.14], [0.075, 0.45], [0.045, 0.75], [0.08, 0.98]], 8); G.box(-0.27, 0.96, -0.2, 0.27, 1.02, 0.18, '');
    G.mat(C.woodL, K.wood); G.quad([-0.3, 1.04, 0.26], [0.3, 1.04, 0.26], [0.3, 1.24, -0.22], [-0.3, 1.24, -0.22], [0, 0.92, 0.38]); G.quad([0.3, 1.0, -0.22], [-0.3, 1.0, -0.22], [-0.3, 1.24, -0.22], [0.3, 1.24, -0.22], [0, 0, -1]); G.box(-0.3, 1.02, 0.25, 0.3, 1.08, 0.28, ''); for (const s of [-1, 1]) G.quad([s * 0.3, 1.0, 0.26], [s * 0.3, 1.0, -0.22], [s * 0.3, 1.24, -0.22], [s * 0.3, 1.04, 0.26], [s, 0, 0]);
    G.mat('#efe6d0', K.matte); G.quad([-0.19, 1.075, 0.2], [0.19, 1.075, 0.2], [0.19, 1.2, -0.1], [-0.19, 1.2, -0.1], [0, 0.92, 0.38]); G.mat('#3a1712', K.matte); G.quad([-0.21, 1.068, 0.21], [0.21, 1.068, 0.21], [0.21, 1.2, -0.11], [-0.21, 1.2, -0.11], [0, 0.92, 0.38]); G.pop();
    block(x - 0.3, z - 0.28, x + 0.3, z + 0.28); rects.push([x - 0.28, z - 0.24, x + 0.28, z + 0.24, 0.7]);
  }
  // ===== עמוד התפילה (מימין לארון): ארונית מגולפת, לוח משופע מכוסה קטיפה, שתי מנורות =====
  {
    const { x, z } = AMUD; G.push(x, 0, z, PI); const p = (d, n) => ({ O: [0, 0, d], A: [1, 0, 0], B: [0, 1, 0], N: [0, 0, n] });
    G.mat(C.woodD, K.wood); G.box(-0.66, 0, -0.48, 0.66, 0.12, 0.42); G.mat(C.wood, K.wood); G.box(-0.55, 0.12, -0.38, 0.55, 1.02, 0.3);
    framed(G, p(0.3, 1), -0.46, 0.2, 0.46, 0.94, { k: K.gilt, m: 0.07 }); framed(G, p(-0.38, -1), -0.46, 0.2, 0.46, 0.94, { k: K.gilt, m: 0.07 });
    for (const s of [-1, 1]) { framed(G, { O: [s * 0.55, 0, 0], A: [0, 0, 1], B: [0, 1, 0], N: [s, 0, 0] }, -0.32, 0.2, 0.24, 0.94, { k: K.gilt, m: 0.06 }); }
    G.mat(C.goldD, K.gold); for (const a of [-0.56, 0.56]) for (const b of [-0.39, 0.31]) G.lathe(a, b, [[0.05, 0.14], [0.05, 0.2], [0.03, 0.24], [0.055, 0.5], [0.03, 0.8], [0.05, 0.9], [0.05, 1.0]], 7);
    G.mat(C.woodL, K.wood); G.sweep(plan(0), rect(-0.58, -0.42, 0.58, 0.34), [[0, 1.0], [-0.1, 1.06], [-0.12, 1.12], [0.4, 1.12]], { closed: true });
    G.mat(C.wood, K.wood); for (const s of [-1, 1]) G.quad([s * 0.56, 1.12, 0.34], [s * 0.56, 1.12, -0.42], [s * 0.56, 1.42, -0.42], [s * 0.56, 1.17, 0.34], [s, 0, 0]); G.quad([0.56, 1.12, -0.42], [-0.56, 1.12, -0.42], [-0.56, 1.42, -0.42], [0.56, 1.42, -0.42], [0, 0, -1]);
    G.mat(C.velvetB, K.velvet, L.border); G.quad([-0.58, 1.18, 0.36], [0.58, 1.18, 0.36], [0.58, 1.44, -0.43], [-0.58, 1.44, -0.43], [0, 0.95, 0.32], [0, 0, 1.6, 1]); G.quad([-0.58, 0.86, 0.37], [0.58, 0.86, 0.37], [0.58, 1.18, 0.36], [-0.58, 1.18, 0.36], [0, 0, 1], [0, 0, 3, 0.9]); G.mat(C.gold, K.gold); for (let i = 0; i <= 20; i++) G.drop(-0.58 + i * 0.058, 0.84, 0.37, 0.012, 0.03, 0.06, 3);
    G.mat('#efe6d0', K.matte); G.quad([-0.24, 1.235, 0.22], [0.24, 1.235, 0.22], [0.24, 1.37, -0.2], [-0.24, 1.37, -0.2], [0, 0.95, 0.32]);
    for (const s of [-1, 1]) lampPost(s * 0.5, 1.42, -0.36, 0.42); G.pop();
    block(x - 0.66, z - 0.45, x + 0.66, z + 0.5); rects.push([x - 0.62, z - 0.42, x + 0.62, z + 0.46, 0.75]); glows.push([x + 0.5, 1.98, z + 0.36, 0.55, 0, 0.5], [x - 0.5, 1.98, z + 0.36, 0.55, 0, 0.5]); lamps.push([x, 2.1, z, 1.1]);
    stands.push({ x, z: z - 0.78, yaw: PI, lead: 1 });
  }
  function lampPost(x, y, z, h) { G.mat(C.brass, K.gold); G.lathe(x, z, [[0.06, 0], [0.065, 0.02], [0.02, 0.06], [0.016, h * 0.5], [0.032, h * 0.55], [0.015, h * 0.62], [0.016, h * 0.94], [0.045, h]], 7, { y }); G.mat('#ffe0ae', K.lamp); G.lathe(x, z, [[0.045, h], [0.085, h + 0.08], [0.08, h + 0.16], [0, h + 0.22]], 8, { y }); }

  // ===== הבימה =====
  {
    const B = BIMA, z = B.z, y = B.y, hx = B.hx, hz = B.hz, r = y / B.n, run = B.stair * (B.n - 1);
    // קו המתאר — מתומן מוארך (פינות קטומות); פתחים במזרח ובמערב למדרגות
    const c = 1.15, oct = [[-hx + c, z - hz], [hx - c, z - hz], [hx, z - hz + c], [hx, z + hz - c], [hx - c, z + hz], [-hx + c, z + hz], [-hx, z + hz - c], [-hx, z - hz + c]];
    G.mat(C.woodL, K.wood); { const m = G.v([0, y, z], [0, 1, 0], 0, 0); const id = oct.map((p) => G.v([p[0], y, p[1]], [0, 1, 0], p[1] * 0.8, p[0] * 0.8)); id.forEach((q, i) => G.f(m, id[(i + 1) % 8], q)); }
    G.mat('#ffffff', K.paint, L.rug); for (const q of [-1, 0]) G.quad([-2.2, y + 0.012, z + (q + 1) * 2.6], [2.2, y + 0.012, z + (q + 1) * 2.6], [2.2, y + 0.012, z + q * 2.6], [-2.2, y + 0.012, z + q * 2.6], [0, 1, 0], [0, 0, 2, 1]);
    G.mat(C.wood, K.wood); G.sweep(plan(0), oct, [[0.0, 0], [0.0, y]], { closed: true });
    G.mat(C.woodD, K.wood); G.sweep(plan(0), oct, [[-0.12, 0, 0.6], [-0.12, 0.12], [-0.05, 0.17], [0, 0.2, 0.7]], { closed: true }); G.mat(C.woodL, K.wood); G.sweep(plan(0), oct, [[0, y - 0.16, 0.7], [-0.05, y - 0.12], [-0.12, y - 0.05], [-0.13, y + 0.02], [0.15, y + 0.03]], { closed: true }); G.mat(C.gold, K.gold); G.sweep(plan(0), oct, [[0, y - 0.21], [-0.035, y - 0.2], [-0.035, y - 0.16], [0, y - 0.15]], { closed: true });
    oct.forEach((p, i) => { // לוחות, מעקה ועמודי פינה
      const q = oct[(i + 1) % 8], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, side = i === 2 || i === 6, pl = { O: [p[0], 0, p[1]], A: [ux, 0, uz], B: [0, 1, 0], N: [uz, 0, -ux] };
      const n = Math.max(1, Math.round(l / 1.3)); for (let k = 0; k < n; k++) { const a = l * k / n + 0.09, b = l * (k + 1) / n - 0.09; if (side && Math.abs((a + b) / 2 - l / 2) < B.stairHw + 0.1) continue; framed(G, pl, a, 0.26, b, y - 0.26, { k: K.gilt, m: 0.07, d: 0.045 }); }
      const spans = side ? [[0, l / 2 - B.stairHw], [l / 2 + B.stairHw, l]] : [[0, l]];
      for (const [a, b] of spans) {
        const at = (t) => [p[0] + ux * t - uz * 0.12, p[1] + uz * t + ux * 0.12]; const A = at(a), Bb = at(b), m = Math.max(1, Math.round((b - a) / 0.24));
        G.mat(C.woodL, K.wood); for (let k = 1; k < m; k++) { const s = at(a + (b - a) * k / m); G.lathe(s[0], s[1], [[0.045, 0.08], [0.024, 0.13], [0.05, 0.3, 0.9], [0.024, 0.52], [0.034, 0.62], [0.022, 0.76], [0.042, 0.84]], 6, { y }); }
        for (const [y0, w, h] of [[0.03, 0.055, 0.06], [0.84, 0.075, 0.09]]) { const N = [uz * w, -ux * w], Q = [[A, -1], [Bb, -1], [Bb, 1], [A, 1]].map(([e, g]) => [e[0] + N[0] * g, e[1] + N[1] * g]); for (let k = 0; k < 4; k++) { const e = Q[k], g = Q[(k + 1) % 4]; G.quad([e[0], y + y0, e[1]], [g[0], y + y0, g[1]], [g[0], y + y0 + h, g[1]], [e[0], y + y0 + h, e[1]]); } G.quad(...Q.map((e) => [e[0], y + y0 + h, e[1]]), [0, 1, 0]); }
        G.mat(C.goldD, K.gold); G.tube([[A[0], y + 0.945, A[1]], [Bb[0], y + 0.945, Bb[1]]], 0.028, 5);
        segs.push([A[0], A[1], Bb[0], Bb[1], 0.03]);
        for (const e of [A, Bb]) { G.mat(C.wood, K.wood); G.box(e[0] - 0.085, y, e[1] - 0.085, e[0] + 0.085, y + 1.02, e[1] + 0.085, 'b'); }
      }
      { const e = [p[0] - Math.sign(p[0]) * 0.1, p[1] - Math.sign(p[1] - z) * 0.1]; G.mat(C.wood, K.wood); G.box(e[0] - 0.11, y, e[1] - 0.11, e[0] + 0.11, y + 1.06, e[1] + 0.11, 'b'); G.mat(C.gold, K.gold); G.lathe(e[0], e[1], [[0.14, 1.06], [0.15, 1.1], [0.05, 1.16], [0.04, 1.5], [0.075, 1.58], [0.035, 1.66], [0.035, 2.15], [0.1, 2.26], [0.12, 2.3]], 9, { y }); G.mat('#ffe0ae', K.lamp); G.lathe(e[0], e[1], [[0.09, 2.3], [0.16, 2.42], [0.15, 2.56], [0.06, 2.68]], 9, { y }); G.mat(C.gold, K.gold); G.lathe(e[0], e[1], [[0.07, 2.67], [0.04, 2.74], [0, 2.84]], 7, { y }); glows.push([e[0], y + 2.5, e[1], 1.0, 0, 0.42]); }
    });
    lamps.push([-2.6, y + 2.6, z - 2.6, 4.5], [2.6, y + 2.6, z - 2.6, 4.5], [-2.6, y + 2.6, z + 2.6, 4.5], [2.6, y + 2.6, z + 2.6, 4.5]);
    // המדרגות משני הצדדים
    for (const s of [-1, 1]) {
      for (let i = 0; i < B.n - 1; i++) { const x0 = s * hx, x1 = s * (hx + run - i * B.stair), y1 = r * (i + 1); G.mat(C.wood, K.wood); G.box(Math.min(x0, x1), i * r, z - B.stairHw, Math.max(x0, x1), y1, z + B.stairHw, s > 0 ? 'bl' : 'br', 1, 0.7); G.mat('#7a1c2a', K.matte); const X = Math.min(x1 - s * B.stair, x1), X2 = Math.max(x1 - s * B.stair, x1); G.quad([X, y1 + 0.01, z + 0.8], [X2, y1 + 0.01, z + 0.8], [X2, y1 + 0.01, z - 0.8], [X, y1 + 0.01, z - 0.8], [0, 1, 0], null, 0.9); }
      for (const q of [-1, 1]) { const zz = z + q * (B.stairHw + 0.06), xa = s * (hx + 0.02), xb = s * (hx + run + 0.05); G.mat(C.wood, K.wood); G.quad([xa, 0, zz], [xb, 0, zz], [xb, 0.24, zz], [xa, y + 0.05, zz], [0, 0, q], null, [0.6, 0.6, 1, 1]); G.mat(C.goldD, K.gold); G.tube([[xa, y + 0.93, zz], [xb, 1.02, zz]], 0.032, 6); for (const t of [0.33, 0.66, 1]) { const x = xa + (xb - xa) * t, yb = y * (1 - t) + 0.12 * t; G.tube([[x, yb, zz], [x, y + 0.93 + (1.02 - y - 0.93) * t, zz]], t === 1 ? 0.045 : 0.018, 6); } segs.push([xa, zz, xb, zz, 0.03]); }
      rects.push([Math.min(s * hx, s * (hx + run)), z - B.stairHw - 0.1, Math.max(s * hx, s * (hx + run)), z + B.stairHw + 0.1, 0.4]);
    }
    rects.push([-hx - 0.12, z - hz - 0.12, hx + 0.12, z + hz + 0.12, 0.85]);
    // שולחן הקריאה: גוף מגולף, לוח משופע, מפת קטיפה עם גדילים
    G.push(0, y, z + 0.5, PI); const T = { w: 1.05, d: 0.72 }; G.mat(C.wood, K.wood); G.box(-T.w + 0.12, 0, -T.d + 0.12, T.w - 0.12, 0.86, T.d - 0.12);
    G.mat(C.velvet, K.velvet, L.border); const tp = [[-T.w, 1.0, T.d], [T.w, 1.0, T.d], [T.w, 1.12, -T.d], [-T.w, 1.12, -T.d]]; G.quad(...tp, [0, 1, 0.1], [0, 0, 2, 1]);
    for (let i = 0; i < 4; i++) { const a = tp[i], b = tp[(i + 1) % 4], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), nx = dz / l, nz = -dx / l, sg = (a[0] + b[0]) * nx + (a[2] + b[2]) * nz > 0 ? 1 : -1; G.mat(C.velvet, K.velvet, L.border); const n = Math.round(l * 7); G.surf(n, 2, (u, v) => { const f = 0.035 * Math.sin(u * l * 15) * v; return [a[0] + dx * u + nx * sg * (f + 0.03 * v), a[1] + (b[1] - a[1]) * u - 0.62 * v, a[2] + dz * u + nz * sg * (f + 0.03 * v)]; }, { uv: [0, 1, l * 1.6, 0], flip: true }); G.mat(C.gold, K.gold); for (let k = 0; k <= l / 0.09; k++) { const u = k * 0.09 / l; G.drop(a[0] + dx * u + nx * sg * 0.035, a[1] + (b[1] - a[1]) * u - 0.64, a[2] + dz * u + nz * sg * 0.035, 0.016, 0.03, 0.08, 3); } }
    G.pop(); block(-1.12, z + 0.5 - 0.8, 1.12, z + 0.5 + 0.8);
    stands.push({ x: 0, z: z - 0.75, yaw: PI, y, bima: 1 }, { x: 1.7, z: z + 0.6, yaw: PI / 2, y, bima: 1 }, { x: -1.7, z: z + 0.3, yaw: -PI / 2, y, bima: 1 });
  }
  // בזמן תפילה: עומדים סביב הבימה, ושורות עומדים מול הארון (המעבר האמצעי והמעברים מצדי הבימה נשארים פנויים)
  for (let i = 0; i < 9; i++) stands.push({ x: -3.9 + i * 0.97 + rnd() * 0.12, z: 27.7 + rnd() * 0.5, yaw: PI, ring: 1 });
  for (const s of [-1, 1]) for (const z of [29.7, 30.6, 31.4, 34.7, 35.6, 36.5, 37.6]) stands.push({ x: s * (5.55 + rnd() * 0.2), z, yaw: rnd() < 0.3 ? PI + s * 0.9 : PI, ring: 1 });
  for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const x = s * (1.25 + i * 0.94 + (j % 2) * 0.3 + rnd() * 0.15), z = 51.0 + j * 1.13 + rnd() * 0.2; if (Math.abs(x - AMUD.x) < 1.15 && z > 51.8) continue; if (Math.abs(x) > 6.6 && z > 53.2) continue; stands.push({ x, z, yaw: PI, front: 1 }); }
  // עומדים: במעברים ליד הספסלים, מתחת ליציעה וליד ארונות הספרים
  for (const s of [-1, 1]) { for (const z of [16.6, 20.8, 24.9, 43.4, 47.8, 51.6]) stands.push({ x: s * 2.45, z, yaw: PI }, { x: s * 11.15, z: z + 0.9, yaw: PI }); for (const [z, y] of [[18.3, 0], [30.6, 0], [46.9, 0]]) stands.push({ x: s * 22.75, z, yaw: s > 0 ? PI / 2 : -PI / 2, shelf: 1, y }); for (const z of [22, 36, 50]) stands.push({ x: s * 20.6, z, yaw: PI, y: 0 }); for (const x of [2.2, 4.0, 6.0]) stands.push({ x: s * x, z: 50.6, yaw: PI }); }
}

// ===== נברשת קריסטל אחת (5.5×3.4 מ') — x, y (התחתית), z =====
export function buildChandelier(G, glows, x, y, z, top, k = 0, hi = false) {
  const Q = hi ? 1.3 : 0.45;
  G.push(x, y, z, k * 0.21);
  const gold = () => G.mat(C.gold, K.gold), cry = (c = '#ffffff') => G.mat(c, K.crystal);
  gold(); G.lathe(0, 0, [[0, 0.02], [0.07, 0.1], [0.05, 0.2], [0.2, 0.34], [0.24, 0.42], [0.08, 0.55], [0.07, 1.2], [0.22, 1.42], [0.26, 1.6], [0.1, 1.8], [0.07, 2.5], [0.18, 2.68], [0.2, 2.82], [0.08, 3.0], [0.06, 3.6], [0.15, 3.78], [0.06, 3.96], [0.05, 4.7], [0.32, 4.86], [0.4, 4.98], [0.12, 5.1], [0.05, 5.4]], hi ? 10 : 6);
  G.tube([[0, 5.3, 0], [0, top - y, 0]], 0.035, 5); G.lathe(0, 0, [[0.05, top - y - 0.5], [0.45, top - y - 0.2], [0.6, top - y]], 12);
  const tiers = [[1.66, 1.72, 16], [1.22, 2.86, 12], [0.76, 3.9, 8]];
  tiers.forEach(([r, h, n], t) => {
    gold(); { const p = []; const m = hi ? 28 : 14; for (let i = 0; i <= m; i++) { const a = i / m * TAU; p.push([Math.cos(a) * r * 0.9, h - 0.12, Math.sin(a) * r * 0.9]); } G.tube(p, 0.032, hi ? 4 : 3); }
    for (let i = 0; i < n; i++) {
      const a = (i + t * 0.5) / n * TAU, c = Math.cos(a), s = Math.sin(a);
      gold(); G.tube([[c * 0.14, h - 0.28, s * 0.14], [c * r * 0.45, h - 0.4, s * r * 0.45], [c * r * 0.86, h - 0.22, s * r * 0.86], [c * r, h, s * r]], 0.024, 3); G.lathe(c * r, s * r, [[0.02, -0.02], [0.085, 0.05]], hi ? 7 : 5, { y: h });
      G.mat('#fff0d6', K.lamp); G.lathe(c * r, s * r, [[0.026, 0.05], [0.026, 0.2]], 4, { y: h }); G.mat('#ffe7bd', K.lamp); G.drop(c * r, h + 0.24, s * r, 0.038, 0.13, 0.05, 4);
      cry(); G.drop(c * r, h - 0.2, s * r, 0.045, 0.14, 0.16, 4, a); // פריזמה תלויה מתחת לכל נר
    }
  });
  // מחרוזות בדולח: מכתר עליון אל הטבעות (קשת תלויה), וקערה תחתונה
  const strand = (r0, h0, r1, h1, n, m, sag, off, size = 0.034) => { n = Math.round(n * Q); for (let i = 0; i < n; i++) { const a = (i + off) / n * TAU, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j < m; j++) { const t = (j + 0.5) / m, q = Math.sin(t * PI) * sag, r = r0 + (r1 - r0) * t - q * 0.5, h = h0 + (h1 - h0) * t - q; G.drop(c * r, h, s * r, size * big, size * 2.1 * big, size * 2.6 * big, 3, i + j); } } };
  const big = hi ? 1 : 1.32; cry(); strand(0.38, 4.96, 0.72, 3.8, 14, 7, 0.16, 0); strand(0.7, 3.78, 1.12, 2.76, 18, 6, 0.14, 0.5); strand(1.12, 2.74, 1.5, 1.62, 22, 6, 0.16, 0); strand(1.5, 1.6, 0.24, 0.42, 22, 8, 0.2, 0.5, 0.042); strand(0.95, 1.5, 0.95, 1.05, 14, 2, 0, 0, 0.05); G.drop(0, -0.12, 0, 0.1, 0.16, 0.2, 5);
  G.pop();
  glows.push([x, y + 2.6, z, 3.6, 0, 0.34]);
  tiers.forEach(([r, h, n]) => { for (let i = 0; i < n; i += 2) { const a = i / n * TAU + k; glows.push([x + Math.cos(a) * r, y + h + 0.3, z + Math.sin(a) * r, 0.34, 0, 0.5]); } });
  for (let i = 0; i < 16; i++) { const a = i * 2.4 + k, h = 0.6 + (i * 0.61803 % 1) * 3.9, r = h < 1.7 ? 0.35 + (h - 0.4) * 0.9 : 1.6 - (h - 1.7) * 0.38; glows.push([x + Math.cos(a) * r, y + h, z + Math.sin(a) * r, 0.42, 1, 0.9]); }
}
