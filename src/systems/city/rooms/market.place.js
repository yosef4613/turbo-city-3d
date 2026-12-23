// השוק המקורה בעיר העתיקה — שער אבן בקיר המערבי של בניין האבן שצמוד לרחבת השוק (מזרח לרחבה; לא חוסם את הנקודה old_town_market ואת הכביש).
// השער מצויר כאן לתוך הגאומטריה של העיר (אפס קריאות ציור נוספות): אבנים, קשת, דלתות עץ פתוחות, אור חם מבפנים, סוככים, ארגזים ושלטים.
import * as THREE from 'three';
import { col } from '../geo.js';
import { K } from '../materials.js';

const P = [K.PLAIN, 0, 3, 0], GL = [K.GLOW, 0, 3, 0];
const STONES = ['#f0cf8e', '#e2b974', '#f7dca2', '#d8ac68', '#ebc582'].map((c) => col(c));

function gate(env, d) {
  const g = env.geo(d.wx, d.wz, 'walls'), ang = Math.atan2(-d.nx, d.nz), ux = Math.cos(ang), uz = Math.sin(ang), y0 = env.H(d.x, d.z);
  // u — ימינה (במבט מהרחוב), y — גובה, o — החוצה מהקיר
  const V = (u, y, o) => [d.wx + ux * u + d.nx * o, y0 + y, d.wz + uz * u + d.nz * o];
  const C = new Map(), c = (h) => { let v = C.get(h); if (!v) C.set(h, v = col(h)); return v; };
  const face = (a, b, e, f, color, par = P) => { // מרובע שפונה החוצה
    const A = V(...a), B = V(...b), E = V(...e), F = V(...f);
    const nx = (B[1] - A[1]) * (E[2] - A[2]) - (B[2] - A[2]) * (E[1] - A[1]), nz = (B[0] - A[0]) * (E[1] - A[1]) - (B[1] - A[1]) * (E[0] - A[0]);
    if (nx * d.nx + nz * d.nz >= 0) g.quadAuto(A, B, E, F, color, par); else g.quadAuto(F, E, B, A, color, par);
  };
  const two = (a, b, e, f, color, par = P) => { const A = V(...a), B = V(...b), E = V(...e), F = V(...f); g.quadAuto(A, B, E, F, color, par); g.quadAuto(F, E, B, A, color, par); };
  const box = (u, o, y, w, dp, h, color, par = P, opt) => { const [x, , z] = V(u, 0, o); g.box(x, y0 + y, z, w, dp, h, ang, color, par, opt); };
  const R = 1.75, SP = 2.55, RO = 2.4;
  // לוח הקיר: שורות אבנים (מדלגים על הפתח)
  const inOpen = (u, y) => (y < SP ? Math.abs(u) < R + 0.5 : Math.hypot(u, y - SP) < RO - 0.05);
  for (let row = 0, y = -0.35; y < 5.35; row++, y += 0.42) {
    for (let u = -3.5 - (row % 2) * 0.4; u < 3.5; u += 0.82) {
      const a = Math.max(-3.5, u), b = Math.min(3.5, u + 0.8); if (b - a < 0.15) continue;
      // חותכים לחתיכות קטנות ליד הקשת
      const n = Math.max(1, Math.ceil((b - a) / 0.27));
      let s = null;
      for (let i = 0; i <= n; i++) {
        const q = a + ((b - a) * i) / n, mid = q + (b - a) / n / 2, ok = i < n && !inOpen(mid, y + 0.2);
        if (ok && s == null) s = q;
        if (!ok && s != null) { box((s + q) / 2, 0.08, y, q - s - 0.025, 0.16, 0.395, STONES[(row * 3 + Math.round(u * 5) + 20) % 5]); s = null; }
      }
    }
  }
  // אומנות (עמודי הצד) — אבנים בולטות
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) box(s * (R + 0.34 + (i % 2) * 0.04), 0.3, i * 0.425 - 0.05, 0.66 + (i % 2) * 0.1, 0.6, 0.4, c(i % 2 ? '#cf9c58' : '#ecc784'));
    box(s * (R + 0.33), 0.36, 2.48, 0.92, 0.74, 0.18, c('#ffe9bc'));
    box(s * (R + 0.34), 0.38, -0.3, 0.9, 0.76, 0.52, c('#b98a4c'));
  }
  // אבני הקשת
  const N = 13;
  for (let i = 0; i < N; i++) {
    const a0 = (Math.PI * i) / N + 0.008, a1 = (Math.PI * (i + 1)) / N - 0.008, key = i === (N - 1) / 2, ro = key ? RO + 0.16 : RO, o = key ? 0.68 : 0.58;
    const p = (r, a, oo) => [-Math.cos(a) * r, SP + Math.sin(a) * r, oo], color = c(key ? '#fff0c4' : i % 2 ? '#c98e4a' : '#f4d596');
    face(p(R, a0, o), p(ro, a0, o), p(ro, a1, o), p(R, a1, o), color);
    two(p(R, a0, 0.1), p(R, a0, o), p(R, a1, o), p(R, a1, 0.1), c('#a88c60'));
    two(p(ro, a0, 0.1), p(ro, a0, o), p(ro, a1, o), p(ro, a1, 0.1), c('#d9c296'));
  }
  // כרכוב ושיניים
  box(0, 0.3, 5.3, 7.3, 0.62, 0.22, c('#ffe9bc'));
  for (let i = 0; i < 9; i++) box(-3.2 + i * 0.8, 0.24, 5.52, 0.46, 0.4, 0.34, STONES[i % 5]);
  // הפנים של השער: אור חם, שתי קשתות שהולכות ומתרחקות, רצפת אבן
  const fan = (r, sp, o, color, par) => { face([-r, 0, o], [r, 0, o], [r, sp, o], [-r, sp, o], color, par); for (let i = 0; i < 10; i++) { const a = (Math.PI * i) / 10, b = (Math.PI * (i + 1)) / 10; face([0, sp, o], [Math.cos(a) * r, sp + Math.sin(a) * r, o], [Math.cos(b) * r, sp + Math.sin(b) * r, o], [0, sp, o], color, par); } };
  fan(R + 0.02, SP, 0.185, c('#5a3d26'), P);
  fan(1.36, 2.3, 0.2, c('#d9a662'), GL);
  fan(1.2, 2.18, 0.21, c('#6d4a2c'), P);
  fan(0.82, 1.9, 0.22, c('#f2c274'), GL);
  fan(0.68, 1.78, 0.23, c('#8a6238'), P);
  fan(0.4, 1.45, 0.24, c('#ffe0a0'), GL);
  // דוכן בלב השער: ארגזים צבעוניים בתוך האור
  face([-0.4, 0.0, 0.245], [0.4, 0.0, 0.245], [0.4, 0.42, 0.245], [-0.4, 0.42, 0.245], c('#8a5a2e'));
  for (let i = 0; i < 9; i++) box(-0.32 + i * 0.08, 0.27, 0.42 + (i % 2) * 0.07, 0.085, 0.06, 0.085, c(['#d8332a', '#f08a1c', '#f2c527', '#5d9b34'][i % 4]));
  // סוככים קטנים ודוכנים בעומק
  const cl = ['#b8332a', '#2f6fa0', '#d8a12c', '#3f7d4a'];
  for (const [k, s, u, y, o] of [[0, -1, 1.32, 1.75, 0.26], [1, 1, 1.32, 1.95, 0.26], [2, -1, 0.82, 1.5, 0.27], [3, 1, 0.82, 1.4, 0.27]]) {
    two([s * u, y + 0.3, o], [s * (u - 0.55), y, o], [s * (u - 0.55), y - 0.12, o], [s * u, y + 0.1, o], c(cl[k]));
    face([s * u - 0.22, 0.02, o + 0.01], [s * u + 0.22, 0.02, o + 0.01], [s * u + 0.22, 0.55, o + 0.01], [s * u - 0.22, 0.55, o + 0.01], c('#7a5030'));
    for (let i = 0; i < 3; i++) box(s * u - 0.14 + i * 0.14, o + 0.03, 0.55, 0.12, 0.06, 0.11, c(cl[(k + i) % 4]));
  }
  for (const [u, y] of [[0, 3.55], [-0.75, 3.1], [0.75, 3.1]]) { box(u, 0.3, y + 0.3, 0.015, 0.015, 0.5, c('#3a2c1c')); box(u, 0.3, y, 0.2, 0.2, 0.28, c('#ffd27a'), GL); box(u, 0.3, y + 0.28, 0.26, 0.26, 0.06, c('#6b4a22')); }
  // דלתות העץ הכבדות — פתוחות החוצה
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const t0 = i / 4, t1 = (i + 1) / 4 - 0.015, q = (t) => [s * (R - 0.02 - t * 0.5), 0.2 + t * 0.95];
      const [u0, o0] = q(t0), [u1, o1] = q(t1);
      two([u0, 0.02, o0], [u1, 0.02, o1], [u1, 2.55 - t1 * 0.1, o1], [u0, 2.55 - t0 * 0.1, o0], c(i % 2 ? '#6e4526' : '#855530'));
      for (const y of [0.4, 2.05]) two([u0, y, o0 + 0.012], [u1, y, o1 + 0.012], [u1, y + 0.1, o1 + 0.012], [u0, y + 0.1, o0 + 0.012], c('#2e2620'));
    }
  }
  // מדרגת אבן וסף
  box(0, 0.45, -0.3, 3.5, 0.9, 0.36, c('#b89f76'));
  // סוככי בד משני הצדדים, ארגזי פירות וחבית
  for (const s of [-1, 1]) {
    const a = s * 2.2, b = s * 3.75, st = s < 0 ? ['#b8332a', '#f1e6cc'] : ['#1f6f8a', '#f1e6cc'];
    for (let i = 0; i < 6; i++) { const u0 = a + ((b - a) * i) / 6, u1 = a + ((b - a) * (i + 1)) / 6, co = c(st[i % 2]); two([u0, 3.25, 0.62], [u1, 3.25, 0.62], [u1, 2.55, 1.55], [u0, 2.55, 1.55], co); two([u0, 2.55, 1.55], [u1, 2.55, 1.55], [(u0 + u1) / 2, 2.32, 1.56], [(u0 + u1) / 2, 2.32, 1.56], co); }
    for (const u of [a, b]) box(u, 1.5, -0.1, 0.06, 0.06, 2.68, c('#5b3d24'));
    for (let k = 0; k < 2; k++) {
      const u = s * (2.6 + k * 0.72), y = k ? 0.42 : 0.55, fruit = c([['#e8801f', '#c8372d'], ['#6fa83a', '#7a3d8a']][s < 0 ? 0 : 1][k]);
      box(u, 0.95, -0.05, 0.62, 0.6, y, c('#8a5f36')); box(u, 0.95, y - 0.12, 0.66, 0.64, 0.08, c('#a9774a'));
      for (let i = 0; i < 9; i++) { const [x, , z] = V(u - 0.19 + (i % 3) * 0.19, 0, 0.77 + Math.floor(i / 3) * 0.18); g.cyl(x, y0 + y - 0.06 + (i === 4 ? 0.09 : 0), z, 0.095, 0.05, 0.14, 6, fruit, P); }
    }
    // פנס פליז
    box(s * 2.08, 0.72, 3.45, 0.05, 0.3, 0.05, c('#3a2c1c')); box(s * 2.08, 0.84, 3.05, 0.22, 0.22, 0.34, c('#ffd27a'), GL); box(s * 2.08, 0.84, 3.39, 0.3, 0.3, 0.08, c('#6b4a22'));
    const [x, , z] = V(s * 3.0, 0, 0.95);
    env.addCollider({ minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.55, maxZ: z + 0.55, h: 0.9, id: 'market_gate' + s, y0, y1: y0 + 0.9 }, null);
  }
  // השלטים: מעל הקשת, ושלט קטן של התבלינים
  if (env.signBoard) {
    const F = '"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif';
    const sign = (text, u, y, o, w, h, bg, fg) => {
      const cell = env.signBoard.cell(512, Math.round((512 * h) / w), (x, W, H) => { x.fillStyle = bg; x.fillRect(0, 0, W, H); x.strokeStyle = fg; x.lineWidth = H * 0.06; x.strokeRect(H * 0.09, H * 0.09, W - H * 0.18, H - H * 0.18); x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg; let fs = H * 0.62; x.font = `800 ${fs}px ${F}`; const t = x.measureText(text).width; if (t > W * 0.86) x.font = `800 ${(fs * W * 0.86) / t}px ${F}`; x.fillText(text, W / 2, H / 2 + 3); }, 512);
      const p = V(u, y, o); env.signBoard.add(cell, new THREE.PlaneGeometry(w, h), p[0], p[1], p[2], Math.atan2(d.nx, d.nz), [0.6, 0.9]);
    };
    sign('השוק המקורה', 0, 4.95, 0.72, 3.6, 0.66, '#1f4a63', '#f6e3a8');
    sign('תבליני השוק', 2.97, 3.55, 0.3, 1.3, 0.36, '#7a2e1f', '#ffe9b0');
    sign('העיר העתיקה', -2.97, 3.55, 0.3, 1.3, 0.36, '#3c5a30', '#ffe9b0');
  }
}

export default ({ world, env, edgeDoor }) => {
  const near = { x: 1365, z: 1818 };
  const b = world.buildings.find((q) => q.district === 'oldtown' && q.poly.some((p) => Math.hypot(p[0] - 1367.1, p[1] - 1822.4) < 3));
  if (!b) return null;
  const d = edgeDoor(b.poly, { near, out: 1.7 });
  try { gate(env, d); } catch (e) { console.warn('[rooms] שער השוק', e); }
  return {
    id: 'market', name: 'השוק המקורה', x: b.poly[0][0], z: b.poly[0][1], y: env.H(d.x, d.z), sub: 'נכנסים לשוק…', row: ['ירקות', 'תבלינים', 'מאפים', 'חצר הבאר'], icon: '✿',
    bg: 'radial-gradient(ellipse at 50% 40%,#a8743a 0%,#5a3a1c 55%,#2a180a 100%)', hello: 'השוק המקורה — ריח של קינמון, לחם חם ומישהו שצועק "עגבניות!"',
    doors: [{ id: 'main', ...d, draw: false, pass: 2.8, to: { room: 'main', at: [0, -1.4], yaw: 0 } }], // הפתח בין שתי דלתות העץ של השער
  };
};
