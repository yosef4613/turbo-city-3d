// שני מסופי המעבורת לאי (r5-port) — מה שמצויר על המזחים הקיימים: שער עם שלט, נתיבים וחצים, שפות, פנסים, ודרך הגישה מהכביש.
// באריחים הסטטיים של העיר (env.geo) — בלי קריאת ציור, חומר או טקסטורה. המזחים והמידות: shared/ferry.js; מה שזז: port/ferry.js.
import * as THREE from 'three';
import { col } from './geo.js';
import { K } from './materials.js';
import { FONT } from './brands.js';
import { LAMP_SODIUM } from './lamps.js';
import { DOCKS, FERRY } from '../../shared/ferry.js';

const PL = [K.PLAIN, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], ASPH = [K.ASPHALT, 0, 3, 0];

export function buildFerryPiers({ env }) {
  const board = env.signBoard, H = env.H;
  const C = { white: col('#f1efe4'), yellow: col('#f0b818'), navy: col('#1d4f86'), dark: col('#2a3036'), lamp: col('#fff3d0'), asph: col('#4a4e52'), curb: col('#c9c6bd'), light: col('#f7f7f2') };
  const flat = (g, p, c, par) => {
    const [a, b, d, e] = p, ux = d[0] - a[0], uz = d[2] - a[2], wx = e[0] - b[0], wz = e[2] - b[2];
    if (uz * wx - ux * wz >= 0) g.quadAuto(a, b, d, e, c, par); else g.quadAuto(a, e, d, b, c, par);
  };
  const rtl = (g, s, x, y, size, color, w, maxW) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; let q = size; do { g.font = `${w} ${q}px ${FONT}`; q -= 2; } while (q > 10 && g.measureText(s).width > maxW); g.fillText(s, x, y); };
  for (const D of Object.values(DOCKS)) {
    const [ux, uz] = D.u, nx = -uz, nz = ux, Y = D.deck; // u — אל הים, n — ימינה ממנו
    const P = (u, n) => [D.base[0] + ux * u + nx * n, D.base[1] + uz * u + nz * n], yaw = -Math.atan2(ux, uz); // הקופסאות של env.geo מסתובבות הפוך מהשלטים
    const mid = P(D.W / 2, 0), w = env.geo(mid[0], mid[1], 'walls'), m = env.geo(mid[0], mid[1], 'marks');
    const top = (u, n) => { const [x, z] = P(u, n); return [x, Math.max(Y, H(x, z)) + 0.022, z]; };
    const strip = (u0, u1, n0, n1, c) => { const k = Math.max(1, Math.ceil((u1 - u0) / 4)); for (let i = 0; i < k; i++) { const a = u0 + ((u1 - u0) * i) / k, b = u0 + ((u1 - u0) * (i + 1)) / k; flat(m, [top(a, n0), top(b, n0), top(b, n1), top(a, n1)], c, PL); } };
    // נתיבים: קו מקווקו באמצע, חצים (עולים מימין, יורדים משמאל), וקו עצירה לפני המחסום
    for (let u = 3; u < D.W - 6; u += 5) strip(u, u + 2.4, -0.07, 0.07, C.white);
    for (const [n, s] of [[1.45, 1], [-1.45, -1]]) for (const u of [D.W * 0.3, D.W * 0.7]) {
      strip(u - 1, u + 0.5, n - 0.09, n + 0.09, C.white);
      const q = u + (s > 0 ? 0.5 : -1), t = u + (s > 0 ? 1.7 : -2.2); flat(m, [top(q, n - 0.42), top(t, n - 0.02), top(t, n + 0.02), top(q, n + 0.42)], C.white, PL);
    }
    strip(D.W - 3.6, D.W - 3.25, 0.2, 2.6, C.white);
    // שפות נמוכות משני הצדדים (הרכבים נעצרים בהן — port/ferry.js)
    const beam = (u0, u1, n, h, c) => { const a = P((u0 + u1) / 2, n); w.box(a[0], Y, a[1], 0.16, u1 - u0, h, yaw, c, PL); };
    for (const n of [-2.93, 2.93]) for (let u = 6; u < D.W - 1; u += 6) beam(u, Math.min(D.W - 0.6, u + 5.6), n, 0.24, C.yellow);
    // עמוד המחסום
    { const a = P(D.W - 1.4, D.side > 0 ? -2.8 : 2.8); w.box(a[0], Y, a[1], 0.34, 0.34, 1.15, yaw, C.light, PL, { topCol: C.navy }); }
    // ---------- השער והשלט ----------
    const gu = 2.2, gy = Math.max(Y, H(...P(gu, 0)));
    for (const n of [-2.95, 2.95]) { const a = P(gu, n); w.box(a[0], gy - 0.4, a[1], 0.32, 0.32, 5.5, yaw, C.light, PL); w.box(a[0], gy - 0.1, a[1], 0.46, 0.46, 0.5, yaw, C.navy, PL); env.addCollider({ minX: a[0] - 0.2, maxX: a[0] + 0.2, minZ: a[1] - 0.2, maxZ: a[1] + 0.2, h: 5, id: 'ferry-gate', y0: gy, y1: gy + 5 }, null); }
    { const a = P(gu, 0); w.box(a[0], gy + 4.55, a[1], 6.6, 0.3, 1.3, yaw, C.navy, PL, { bottom: true }); w.box(a[0], gy + 5.85, a[1], 6.8, 0.42, 0.12, yaw, C.yellow, PL, { bottom: true }); }
    if (board) {
      const to = D.id === 'A' ? 'המעבורת לאי' : 'המעבורת לעיר';
      const f = board.cell(1024, 192, (g, W, h) => { g.fillStyle = '#1d4f86'; g.fillRect(0, 0, W, h); rtl(g, to, W / 2, 74, 108, '#ffe08a', 800, W - 60); rtl(g, `₪${FERRY.fareCar} עם הרכב · ₪${FERRY.fareFoot} ברגל`, W / 2, 156, 44, '#ffffff', 700, W - 60); }, 512, 8);
      const b = board.cell(1024, 192, (g, W, h) => { g.fillStyle = '#1d4f86'; g.fillRect(0, 0, W, h); rtl(g, D.id === 'A' ? 'ברוכים הבאים לעיר' : 'ברוכים הבאים לאי', W / 2, h / 2 + 6, 104, '#ffe08a', 800, W - 60); }, 512, 8);
      const a = P(gu - 0.17, 0), c = P(gu + 0.17, 0);
      board.add(f, new THREE.PlaneGeometry(6.2, 1.16), a[0], gy + 5.2, a[1], Math.atan2(-ux, -uz), [0.15, 1]);
      board.add(b, new THREE.PlaneGeometry(6.2, 1.16), c[0], gy + 5.2, c[1], Math.atan2(ux, uz), [0.15, 1]);
    }
    // ---------- פנסים ----------
    for (const u of [D.W * 0.36, D.W * 0.66, D.W - 5]) {
      const [x, z] = P(u, D.side > 0 ? 2.75 : -2.75); w.cyl(x, Y, z, 0.07, 0.05, 4.2, 6, C.dark, PL); w.box(x, Y + 4.2, z, 0.42, 0.42, 0.34, yaw, C.lamp, LAMP, { bottom: true }); w.box(x, Y + 4.54, z, 0.54, 0.54, 0.07, yaw, C.dark, PL, { bottom: true });
      if (env.spots) env.spots.push([x, z, 12, 0xffe2b0, 0.75, LAMP_SODIUM, Y + 4.3 - H(x, z)]);
    }
    // ---------- הגישה מהכביש: אספלט על המדרכה (במרינה) או על החול (באי) ----------
    const g = env.geo(D.base[0], D.base[1], 'ground');
    const way = D.id === 'A' ? [[941.2, 1237.7, 3.7, 0.125], [937.6, 1236.5, 3.3, 0.265], [933.5, 1235, 3.0, 0.262], [929, 1232.8, 2.95, 0.09], [921, 1232, 2.9, 0.04]] : [[516.2, 1834.9, 3.0, 0.15], [519, 1831, 3.05, 0.1], [523.5, 1825, 3.0, 0.07], [530, 1818, 2.9, 0.045], [533, 1815, 2.9, 0.04]];
    const L = way.map(([x, z, hw, lift], i) => { const a = way[Math.max(0, i - 1)], b = way[Math.min(way.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), px = -dz / l, pz = dx / l; const at = (k) => { const X = x + px * hw * k, Z = z + pz * hw * k; return [X, Math.max(H(X, Z), i > 2 ? Y : -9) + lift, Z]; }; return [at(-1), at(1), at(-1.09), at(1.09)]; });
    for (let i = 0; i + 1 < L.length; i++) { flat(g, [L[i][0], L[i + 1][0], L[i + 1][1], L[i][1]], C.asph, ASPH); if (i > 0 && i < L.length - 2) for (const [a, b] of [[0, 2], [1, 3]]) flat(g, [L[i][a], L[i + 1][a], L[i + 1][b], L[i][b]], C.curb, PL); }
  }
}
