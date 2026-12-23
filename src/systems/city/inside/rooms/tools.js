// ארגז הכלים: מחסן כלים — רצפת בטון, לוח כלים ענק מאחורי הדלפק, מדפי מתכת צהובים, מגדל דליי צבע, קיר גוונים, סולמות, ארגזי ברגים ושולחן עבודה עם מלחציים.
export default {
  id: 'tools', W: 9.6, D: 9.4, H: 3.9,
  floor: ['#9a9a96', 13], wall: '#a3b0b9', back: '#94a2ac', wains: { h: 0.9, c: '#4a555d', k: 3 }, ceil: '#b4babd', ceilK: 13, trim: '#f2b01e', frame: '#f2b01e',
  build(K, o) {
    const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, Y = '#f2b01e', BK = '#1d2024', OR = '#e2601c', st = '#8d979f';
    // קורות פלדה בתקרה
    for (let i = 1; i < 4; i++) geo.box(-w, H - 0.26, D * i / 4 - 0.07, w, H, D * i / 4 + 0.07, '#4a5259', S.metal);
    // פסי סימון על הרצפה
    for (const x of [-0.98, 0.9]) K.floor(x, 1.5, x + 0.08, D - 3.2, Y, S.concrete, 0, H, 0.01);
    // לוח הכלים מאחורי הדלפק
    const cx = 0.2, pw = Math.min(6.4, W - 3.2), ph = pw / 2 > 2.0 ? 1.55 : 1.5, np = Math.max(1, Math.round(pw / 3.1)), y0 = 1.1;
    K.back(cx, () => {
      for (let i = 0; i < np; i++) K.card('toolwall', -pw / 2 + pw * (i + 0.5) / np, y0, -0.05, pw / np, ph, { ao: 1, aoB: 0.9 });
      for (const [xa, ya, xb, yb] of [[-pw / 2 - 0.08, y0 - 0.08, pw / 2 + 0.08, y0], [-pw / 2 - 0.08, y0 + ph, pw / 2 + 0.08, y0 + ph + 0.08], [-pw / 2 - 0.08, y0, -pw / 2, y0 + ph], [pw / 2, y0, pw / 2 + 0.08, y0 + ph]]) geo.box(xa, ya, -0.09, xb, yb, 0, Y, S.gloss);
      const sh = Math.min(0.72, H - y0 - ph - 0.42), sw = sh * K.labels.ratio(o.logo); K.sign(o.logo, 0, y0 + ph + 0.16, -0.1, sw, sh, 0.9); geo.box(-sw / 2 - 0.05, y0 + ph + 0.12, -0.09, sw / 2 + 0.05, y0 + ph + 0.2 + sh, 0, BK, S.metal);
      geo.box(-pw / 2, 0, -0.45, pw / 2, 0.86, 0, '#3c454c', S.metal); geo.box(-pw / 2 - 0.03, 0.86, -0.5, pw / 2 + 0.03, 0.92, 0, '#b98350', S.wood); K.row('parts', -pw / 2 + 0.1, pw / 2 - 0.1, 0.92, -0.34, { sc: 0.55, deep: 0 }); K.solid(-pw / 2, -0.5, pw / 2, 0, 1); K.light(0, -0.8, 1.5, 0.95, [1, 0.9, 0.7], pw * 0.8, 0);
    });
    // הדלפק: פלדה עם פסי אזהרה
    K.at(cx, D - 2.25, 0, () => {
      const cw = 3.2; K.counter(cw, { c: '#2b3036', k: S.metal, top: '#c08a55', topK: S.wood, led: Y, logo: null, till: 1.1 });
      const m = 12, q = cw / m; for (let i = 0; i < m; i++) { const x = -cw / 2 + q * i; geo.quad([x + q, 0.62, -0.362], [x, 0.62, -0.362], [x + q * 0.0 + (i === m - 1 ? 0 : q * 0.5), 0.9, -0.362], [Math.min(cw / 2, x + q * 1.5), 0.9, -0.362], [0, 0, -1], i % 2 ? BK : Y, S.gloss); } geo.quad([-cw / 2, 0.62, -0.361], [-cw / 2 - 0.001, 0.62, -0.361], [-cw / 2 - 0.001, 0.9, -0.361], [-cw / 2 + q * 0.5, 0.9, -0.361], [0, 0, -1], BK, S.gloss);
      geo.box(-1.35, 1.07, -0.2, -0.75, 1.32, 0.12, '#d0322a', S.gloss); geo.box(-1.35, 1.32, -0.2, -0.75, 1.36, 0.12, '#9a1f1a', S.gloss); geo.box(-1.2, 1.36, -0.06, -0.9, 1.44, -0.02, BK, S.metal);
    });
    K.at(cx, D - 2.25, 0, () => K.row('@sockets|drills|gloves|straps', -0.68, 0.22, 1.07, -0.14, { sc: 0.85 })); // מהתפריט, על הדלפק
    // מדפי מתכת פתוחים: עמודים צהובים, מדפים אפורים, ארגזים למעלה
    const rack = (L, goods, h = 2.5) => {
      const n = goods.length, d = 0.55, s = (h - 0.15) / n; for (const x of [-L / 2, L / 2 - 0.07]) for (const z of [-d, -0.07]) geo.box(x, 0, z, x + 0.07, h, z + 0.07, Y, S.metal); geo.box(-L / 2, 0.1, -0.03, L / 2, h, 0, '#3c454c', S.metal, { skip: 'k' });
      goods.forEach((g, i) => { const y = 0.16 + i * s; geo.box(-L / 2, y - 0.07, -d - 0.01, L / 2, y, 0, i % 2 ? OR : OR, S.metal); if (g === 'box') { let x = -L / 2 + 0.12, j = 0; while (x < L / 2 - 0.4) { const bw = 0.36 + ((j * 7) % 3) * 0.08; geo.box(x, y, -d + 0.08, x + bw, y + 0.26 + (j % 2) * 0.1, -0.08, j % 3 === 1 ? '#c79a64' : '#b5854e', S.plain); x += bw + 0.05; j++; } } else K.row(g, -L / 2 + 0.1, L / 2 - 0.1, y, -d + 0.1, { sc: Math.min(1, (s - 0.12) / 0.375) }); });
      K.solid(-L / 2, -d - 0.02, L / 2, 0.05, h); K.light(0, -d - 0.5, 1.0, 0.45, [1, 0.92, 0.75], L * 0.8, 0);
    };
    const a = 1.8, b = D - 2.0, nr = Math.max(2, Math.round((b - a) / 2.6)), L = Math.min(2.6, (b - a) / nr - 0.06);
    K.left(b - L / 2, () => rack(L, ['motoroil', '@gloves|straps', '@sockets|drills', '@repairkit', 'box'])); for (let i = 1; i < nr; i++) K.left(b - L * (i + 0.5) - 0.06 * i, () => rack(L, i % 2 ? ['paint', 'paint', 'tools', 'parts', 'box'] : ['motoroil', 'parts', 'tools', 'cleaning', 'box']));
    if (D > 11) K.at(W * 0.2, D * 0.45, 0, () => K.gondola(2.2, ['parts', 'tools', 'motoroil', 'tools'], ['paint', 'paint', 'tools', 'parts'], { h: 1.6, c: '#7d878f', backC: '#4a555d', topC: Y, price: Y, ends: 0 }));
    // הצד השני: קיר גוונים ומגדל דליי צבע, ואחריו ארגזי הברגים
    const pz = b - 1.15;
    K.right(pz, () => {
      const nx = 9, ny = 6, sw = 2.1, y1 = 1.32; geo.box(-sw / 2 - 0.06, y1 - 0.06, -0.05, sw / 2 + 0.06, y1 + 1.22, 0, '#f4f1e8', S.plain); const H0 = [0, 28, 48, 120, 180, 210, 250, 300, 340];
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const l = 0.32 + j * 0.095, sa = 0.75 - j * 0.03, h0 = H0[i] / 360, f = (n) => { const k = (n + h0 * 12) % 12, q = sa * Math.min(l, 1 - l); return Math.round(255 * (l - q * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; K.panel(-sw / 2 + sw * (i + 0.5) / nx, y1 + j * 0.193, -0.056, sw / nx - 0.03, 0.17, [f(0), f(8), f(4)], S.plain); }
      const pail = (x, y, z, c) => { geo.cyl(x, y, z, 0.15, 0.3, '#f1efe8', S.gloss, { seg: 9, top: '#d8dde0' }); geo.cyl(x, y + 0.07, z, 0.154, 0.15, c, S.gloss, { seg: 9, caps: '' }); };
      const P = ['#2f80c8', '#d0322a', '#f2b01e', '#2f9a55', '#7a4fc0', '#e2601c']; let k = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - j; i++) pail(-0.82 + j * 0.165 + i * 0.33, j * 0.3, -0.42, P[(k++) % 6]); for (let i = 0; i < 3; i++) pail(-0.6 + i * 0.6, 0, -0.8, P[(k++ + 2) % 6]); K.solid(-1.0, -0.62, 1.0, 0, 1.2); K.solid(-0.76, -0.95, 0.76, -0.6, 0.35); K.light(0, -0.9, 1.2, 0.7, [1, 0.94, 0.82], 1.2, 0);
    });
    const bl = Math.min(5.2, pz - 1.3 - a);
    K.right(a + bl / 2, () => { // תאי ברגים: תיבות פלסטיק נטויות
      geo.box(-bl / 2, 0, -0.42, bl / 2, 0.8, 0, '#3c454c', S.metal); geo.box(-bl / 2, 0.8, -0.05, bl / 2, 2.4, 0, '#c9ced2', S.metal, { skip: 'k' }); const nx = Math.round(bl / (bl > 3 ? 0.42 : 0.27)), cw = bl / nx, cs = ['#d0322a', '#2f6fc0', Y, '#2f9a55'];
      for (let j = 0; j < 6; j++) for (let i = 0; i < nx; i++) { const x = -bl / 2 + cw * i + 0.015, y = 0.84 + j * 0.26; geo.box(x, y, -0.3, x + cw - 0.03, y + 0.15, -0.05, cs[j % 4], S.gloss, { skip: 'kb', top: (i + j) % 2 ? '#aab2b9' : '#c79a45', aoB: 0.8 }); } K.solid(-bl / 2, -0.42, bl / 2, 0.05, 2.4); K.light(0, -0.8, 1, 0.5, null, bl * 0.7, 0);
    });
    // שולחן עבודה עם מלחציים, מסור ולוח עץ
    K.at(-Math.max(1.85, W * 0.21), D * 0.43, 0, () => {
      const bw = 1.9, d = 0.85; geo.box(-bw / 2, 0.8, -d / 2, bw / 2, 0.92, d / 2, '#c08a55', S.wood); for (const x of [-1, 1]) for (const z of [-1, 1]) geo.box(x * (bw / 2 - 0.1) - 0.06, 0, z * (d / 2 - 0.1) - 0.06, x * (bw / 2 - 0.1) + 0.06, 0.8, z * (d / 2 - 0.1) + 0.06, '#8a5a34', S.wood); geo.box(-bw / 2 + 0.06, 0.2, -d / 2 + 0.06, bw / 2 - 0.06, 0.25, d / 2 - 0.06, '#a87444', S.wood); K.row('tools', -bw / 2 + 0.15, bw / 2 - 0.15, 0.25, -0.2, { sc: 0.95 });
      const v = '#d0322a'; K.at(0.52, -0.12, Math.PI / 2, () => { geo.cyl(0, 0.92, 0, 0.14, 0.07, v, S.gloss, { seg: 10 }); geo.box(-0.1, 0.99, -0.1, 0.1, 1.16, 0.2, v, S.gloss); geo.box(-0.16, 1.08, -0.06, 0.16, 1.26, 0.02, v, S.gloss); geo.box(-0.16, 1.08, -0.3, 0.16, 1.26, -0.2, v, S.gloss); geo.rod([0, 1.1, 0], [0, 1.1, -0.5], 0.03, COL.chrome, S.chrome); geo.rod([0, 0.94, -0.49], [0, 1.28, -0.49], 0.016, COL.chrome, S.chrome); });
      geo.box(-0.85, 0.92, -0.05, 0.1, 0.96, 0.18, '#e0bd86', S.wood); geo.box(-0.5, 0.96, -0.3, -0.26, 1.14, 0.0, OR, S.gloss); geo.cyl(-0.38, 0.96, -0.36, 0.1, 0.03, COL.chrome, S.chrome, { seg: 10 }); K.solid(-bw / 2, -d / 2, bw / 2, d / 2, 0.95); K.light(0, -0.4, 1.6, 0.6);
    });
    // סולם עומד (A) וסולם שעון על הקיר
    const ladder = (hh, c) => { const n = Math.round(hh / 0.3); for (const s of [-1, 1]) { const x0 = s * 0.33, x1 = s * 0.2; geo.rod([x0, 0, -0.45], [x1, hh, 0], 0.035, c, S.gloss, { seg: 4 }); geo.rod([x0, 0, 0.45], [x1, hh, 0.04], 0.028, st, S.metal, { seg: 4 }); } for (let i = 1; i < n; i++) { const t = i / n, x = 0.33 - 0.13 * t, z = -0.45 * (1 - t); geo.box(-x, hh * t - 0.02, z - 0.05, x, hh * t + 0.02, z + 0.05, COL.chrome, S.metal); } geo.box(-0.24, hh, -0.12, 0.24, hh + 0.05, 0.12, BK, S.gloss); };
    K.at(W * 0.31, D - 1.45, 0.25, () => { ladder(2.15, Y); K.solid(-0.35, -0.45, 0.35, 0.45, 1.9); });
    // קרשים וצינורות שעונים בפינה
    K.back(w - 0.62, () => { for (let i = 0; i < 6; i++) { const x = -0.42 + i * 0.15; geo.rod([x, 0, -0.42 - (i % 2) * 0.06], [x + 0.03, 2.35 + (i % 3) * 0.25, -0.05], i % 2 ? 0.05 : 0.035, ['#d9b07a', st, '#c79a64', '#b5622e', '#e0bd86', st][i], i % 2 ? S.metal : S.wood, { seg: 5 }); } K.solid(-0.5, -0.5, 0.5, 0, 2.2); });
    if (o.city) K.at(-w + 0.75, 0.9, 0, () => { for (const [x, z, y] of [[-0.2, 0, 0], [0.25, 0.05, 0], [0, 0, 0.36]]) K.at(x, z, 0, () => { geo.box(-0.2, 0, -0.2, 0.2, 0.34, 0.2, y ? OR : '#c79a64', y ? S.gloss : S.wood); }, y); K.solid(-0.45, -0.25, 0.5, 0.28, 0.8); });
    [[-W * 0.21, 0.4], [W * 0.21, 0.34], [-W * 0.27, 0.72], [W * 0.27, 0.7]].forEach(([x, z]) => K.pendant(x, D * z, H - 1.05, { style: 'dome', color: Y, r: 0.36, lr: 2.5, i: 0.95 })); K.light(0, D / 2, W * 0.62, 0.4, [1, 0.95, 0.85], 0, D); for (const s of [-1, 1]) K.light(s * (w - 0.8), D * 0.5, 1.2, 0.5, [1, 0.94, 0.82], 0, D * 0.6);
    K.person(-W * 0.21 + 0.2, D * 0.43 + 0.95, { kind: 'worker', act: 'stock' }); K.person(cx - 0.8, D - 3.3, { kind: 'queue', act: 'wait', yaw: Math.PI }); K.person(-w + 1.3, b - L * 0.9, { yaw: -Math.PI / 2, act: 'browse' }); K.person(w - 1.25, a + bl / 2 + 0.5, { yaw: Math.PI / 2, act: 'browse' });
  },
};
