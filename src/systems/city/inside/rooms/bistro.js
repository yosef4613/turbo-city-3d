// הביסטרו: מסעדה עירונית מהודרת — קירות כחול־לילה עם מסגרות זהב, קו רקיע מואר לכל רוחב הקיר האחורי, מפות לבנות, כוסות ונרות,
// נברשות קו מעל השולחנות, ספסל קטיפה ארוך, בר שיש שחור, ודלת מתנדנדת עם אשנב מואר אל מטבח שלא רואים.
import { disc, ring } from './shapes_r1.js';
import { bottle3, candle, strip } from './food_parts.js';
import { molding, plate, wineGlass } from './shapes_sit.js';
import { soup, schnitzel, salad } from './shapes_stock.js';

const GOLD = '#c99f4e', NIGHT = '#39445c', PLUM = '#6e2440', EM = '#1f5a4c';

/** ציור קו הרקיע: שלוש שכבות מגדלים עם חלונות דולקים, ירח והשתקפות במים */
function skyline(g, w, h) {
  const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0d1630'); q.addColorStop(0.5, '#2c3566'); q.addColorStop(0.8, '#a2566a'); q.addColorStop(1, '#f0a45a'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = '#ffffff'; for (let i = 0; i < 70; i++) { const z = r() < 0.2 ? 2.6 : 1.5; g.fillRect(r() * w, r() * h * 0.42, z, z); }
  g.fillStyle = 'rgba(255,240,200,.22)'; g.beginPath(); g.arc(w * 0.17, 52, 40, 0, 7); g.fill(); g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(w * 0.17, 52, 25, 0, 7); g.fill();
  const base = h - 34;
  for (const [c, lo, hi, win, p] of [['#3f3f6c', 0.3, 0.58, '#c98f7c', 0.16], ['#232a50', 0.32, 0.76, '#ffc766', 0.36], ['#10162e', 0.16, 0.5, '#ffe09a', 0.46]]) {
    for (let x = -10; x < w;) {
      const bw = 24 + r() * 42, bh = h * (lo + r() * (hi - lo)), y = base - bh, t = Math.floor(r() * 4); g.fillStyle = c; g.fillRect(x, y, bw, bh);
      if (t === 0) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + bw / 2, y - 24); g.lineTo(x + bw, y); g.fill(); g.fillRect(x + bw / 2 - 1.5, y - 44, 3, 24); } else if (t === 1) { g.fillRect(x + bw * 0.2, y - 12, bw * 0.6, 12); g.fillRect(x + bw * 0.46, y - 34, 3, 24); } else if (t === 2) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + bw, y - 20); g.lineTo(x + bw, y); g.fill(); }
      g.fillStyle = win; for (let a = x + 5; a < x + bw - 6; a += 9) for (let b = y + 7; b < base - 8; b += 11) if (r() < p) g.fillRect(a, b, 5, 7); x += bw + 1 + r() * 7;
    }
  }
  // המגדל הגבוה באמצע־שמאל
  g.fillStyle = '#0c1128'; g.beginPath(); g.moveTo(690, base); g.lineTo(700, 58); g.lineTo(714, 26); g.lineTo(728, 58); g.lineTo(738, base); g.fill(); g.fillRect(712.5, 4, 3, 26); g.fillStyle = '#ffd98a'; for (let b = 64; b < base - 6; b += 8) g.fillRect(703, b, 22, 3); g.fillStyle = '#ff5a48'; g.beginPath(); g.arc(714, 6, 4, 0, 7); g.fill();
  const m = g.createLinearGradient(0, base, 0, h); m.addColorStop(0, '#b86a5c'); m.addColorStop(1, '#1a2244'); g.fillStyle = m; g.fillRect(0, base, w, h - base); g.fillStyle = 'rgba(255,214,140,.75)'; for (let i = 0; i < 120; i++) g.fillRect(r() * w, base + 3 + r() * 28, 6 + r() * 16, 2);
}
/** נברשת קו: מוט זהב ארוך ותחתיו שפופרות אור באורכים שונים (כ-230). לאורך x */
function lineLamp(K, L, y, n = 9) {
  const { S, geo } = K; geo.box(-L / 2, y + 0.42, -0.035, L / 2, y + 0.48, 0.035, GOLD, S.metal); for (const s of [-1, 1]) geo.rod([s * L * 0.36, y + 0.48, 0], [s * L * 0.36, K.H, 0], 0.012, GOLD, S.metal, { seg: 3 });
  for (let i = 0; i < n; i++) { const x = -L / 2 + L * (i + 0.5) / n, d = [0.06, 0.2, 0.0, 0.26, 0.1][i % 5]; geo.rod([x, y + 0.42, 0], [x, y + d + 0.2, 0], 0.007, GOLD, S.metal, { seg: 3 }); geo.cyl(x, y + d + 0.17, 0, 0.042, 0.05, GOLD, S.metal, { seg: 6 }); geo.cyl(x, y + d, 0, 0.034, 0.17, '#ffdf9e', S.lamp, { seg: 6, caps: 'b' }); }
  const m = Math.max(2, Math.round(L / 1.3)); for (let i = 0; i < m; i++) K.light(-L / 2 + L * (i + 0.5) / m, 0, 1.75, 0.9, [1, 0.82, 0.56], 0.5, 0.1, true);
}
/** שולחן עם מפה לבנה נופלת, שתי צלחות, כוסות ונר */
function linen(K, r, o = {}) {
  const { S, geo } = K, y = 0.78; geo.cyl(0, 0.2, 0, r * 1.06, y - 0.2, '#efeae0', S.fabric, { seg: 13, r2: r, caps: 't', top: '#fbf8f1', aoB: 0.62 }); geo.cyl(0, 0, 0, 0.27, 0.04, '#1c1e24', S.metal, { seg: 10 }); geo.cyl(0, 0.03, 0, 0.06, 0.2, '#1c1e24', S.metal, { seg: 6, caps: '' });
  const F = ['#b5562c', '#6f8f3a', '#d9a13c']; (o.at || [0, Math.PI]).forEach((a, i) => { const x = Math.sin(a) * r * 0.56, z = Math.cos(a) * r * 0.56; plate(K, x, y, z, F[(i + (o.k || 0)) % 3], 0.125); wineGlass(K, x + Math.cos(a) * 0.19, y, z - Math.sin(a) * 0.19, i % 2 ? '#d9b04a' : '#7a1f2e'); });
  candle(K, 0, y, 0, 0.12, 0.8); geo.cyl(0, y, 0, 0.05, 0.015, GOLD, S.metal, { seg: 7 }); K.solid(-r * 0.8, -r * 0.8, r * 0.8, r * 0.8, 0.75);
}
/** כיסא קטיפה עם גב עגול ורגלי זהב (כ-70) */
function velvet(K, c, sit = true) {
  const { S, geo } = K; geo.box(-0.23, 0.38, -0.23, 0.23, 0.49, 0.2, c, S.fabric); for (let i = 0; i < 3; i++) geo.box(-0.24 + i * 0.16, 0.49, 0.15 + (i === 1 ? 0.045 : 0), -0.08 + i * 0.16, 0.98 + (i === 1 ? 0.05 : 0), 0.225 + (i === 1 ? 0.045 : 0), c, S.fabric); for (const x of [-0.19, 0.19]) for (const z of [-0.18, 0.17]) geo.box(x - 0.014, 0, z - 0.014, x + 0.014, 0.38, z + 0.014, GOLD, S.metal, { skip: 'tb' });
  K.shadow(-0.22, -0.22, 0.22, 0.24, 0.3); if (sit) K.person(0, 0, { kind: 'sit', act: 'eat' });
}
export default {
  id: 'bistro', W: 10, D: 10.8, H: 3.9,
  floor: ['#59555c', 9, 9], wall: NIGHT, back: NIGHT, wains: { h: 1.05, c: '#5a3527', k: 2 }, ceil: '#4a4c58', trim: '#c99f4e', frame: '#8a6a34',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: -0.8, z: 6.4, yaw: Math.PI * 0.66, pitch: -0.03 }, { name: 'c', x: 0.5, z: 5.0, yaw: Math.PI * 1.35, pitch: -0.03 }],
  build(K, o) {
    const { S, geo, labels } = K, W = K.W, D = K.D, H = K.H, w = W / 2, cz = D - 2.3, WL = [1, 0.85, 0.62];
    // שטיח מהדלת לבר, כרכוב זהב
    K.floor(-0.95, 1.35, 0.95, cz - 1.0, GOLD, S.carpet, 0, H, 0.01); K.floor(-0.86, 1.44, 0.86, cz - 1.09, '#2a3350', S.carpet, 0, H, 0.014);
    for (const [a, b, c, d] of [[-w, 0, -w + 0.12, D], [w - 0.12, 0, w, D], [-w, D - 0.12, w, D]]) { geo.box(a, H - 0.26, b, c, H, d, '#5b5d6a', S.plaster); geo.box(a, H - 0.3, b, c, H - 0.26, d, GOLD, S.metal); }
    // ---- הקיר האחורי: קו הרקיע במסגרת זהב, מעליו השם
    K.label('bistro_sky', 1020, 236, skyline);
    K.back(0, () => {
      const sw = 7.0, sh = sw / labels.ratio('bistro_sky'), y = 1.3; K.sign('bistro_sky', 0, y, -0.05, sw, sh, 0.85); for (const s of [-1, 1]) { geo.box(s * (sw / 2 + 0.05) - 0.07, y - 0.12, -0.1, s * (sw / 2 + 0.05) + 0.07, y + sh + 0.12, 0, GOLD, S.metal); geo.box(-sw / 2 - 0.12, s > 0 ? y + sh : y - 0.1, -0.1, sw / 2 + 0.12, s > 0 ? y + sh + 0.1 : y, 0, GOLD, S.metal); }
      for (const x of [-sw / 6, sw / 6]) geo.box(x - 0.025, y, -0.08, x + 0.025, y + sh, -0.04, GOLD, S.metal, { skip: 'tbk' }); // כמו חלונות
      const lw = 3.1, lh = lw / labels.ratio(o.logo), ly = y + sh + 0.17; geo.box(-lw / 2 - 0.08, ly - 0.05, -0.14, lw / 2 + 0.08, ly + lh + 0.06, 0, GOLD, S.metal); K.sign(o.logo, 0, ly, -0.15, lw, lh, 0.75); strip(K, 0, -0.7, 1.4, 0.5, WL, 5.2, 0);
      // מזנון נמוך עם בקבוקים וכוסות
      geo.box(-3.5, 0, -0.45, 3.5, 0.98, 0, '#3a2219', S.wood); geo.box(-3.55, 0.98, -0.5, 3.55, 1.03, 0, '#23252c', S.marble); K.led(-3.45, 0.93, -0.47, 3.45, '#ffcf8a', 0.9); K.solid(-3.5, -0.48, 3.5, 0, 1);
      for (let i = 0; i < 7; i++) { const x = i < 5 ? 1.35 + i * 0.17 : -1.25 - (i - 5) * 0.17; bottle3(K, x, 1.03, -0.2, ['#1f2a20', '#7a2430', '#c9a23a', '#2a1a20'][i % 4], '#f1e4c4', 0.95); }
    });
    // ---- הבר: שיש שחור עם צלעות זהב
    K.at(0, cz, 0, () => { K.counter(4.6, { d: 0.78, h: 1.06, c: '#2b2e38', k: S.marble, top: '#eae4d8', till: 1.7, wx: 0.75, led: '#ffcf8a', r: 3 }); for (let i = 0; i <= 16; i++) { const x = -2.24 + i * 0.28; geo.box(x - 0.014, 0.1, -0.405, x + 0.014, 1.0, -0.388, GOLD, S.metal, { skip: 'ktb' }); }
      for (const x of [-1.95, 1.1]) { geo.cyl(x, 1.11, 0, 0.09, 0.025, GOLD, S.metal, { seg: 9 }); geo.cyl(x, 1.13, 0, 0.018, 0.24, GOLD, S.metal, { seg: 5, caps: '' }); geo.cyl(x, 1.35, 0, 0.15, 0.17, '#ffe2ae', S.lamp, { seg: 11, r2: 0.09, caps: '' }); K.light(x, -0.4, 1.0, 0.5, WL); }
      for (let i = 0; i < 3; i++) { geo.cyl(-1.35 + i * 0.36, 1.11, -0.05, 0.13, 0.015, '#fbf8f1', S.gloss, { seg: 10 }); geo.ball(-1.35 + i * 0.36, 1.125, -0.05, 0.1, ['#5d2f17', '#b3262e', '#f0d9a0'][i], S.gloss, { seg: 8, rings: 3, half: true, sy: 0.8 }); } });
    K.at(0, cz, 0, () => { soup(K, -0.2, 1.11, -0.08, '#d9782a', 0.13); schnitzel(K, 0.2, 1.11, -0.08, 0.18); salad(K, 0.64, 1.11, -0.05, 0.18); }); // מהתפריט: מרק, שניצל, סלט גדול (הקינוחים משמאלם)
    // ---- דלת המטבח: מתנדנדת, אשנב עגול מואר
    K.back(-4.28, () => { geo.box(-0.58, 0, -0.08, 0.58, 2.4, 0, GOLD, S.metal, { skip: 'k' }); for (const s of [-1, 1]) { geo.box(s * 0.255 - 0.245, 0.03, -0.11, s * 0.255 + 0.245, 2.32, -0.08, '#7a2f22', S.wood, { skip: 'k' }); disc(K, s * 0.255, 1.62, -0.118, 0.15, '#ffdf9e', S.glow, { seg: 12, e: 110 }); ring(K, s * 0.255, 1.62, -0.12, 0.16, 0.022, GOLD, S.metal, { seg: 12, tube: 4 }); geo.box(s * 0.255 - 0.2, 0.1, -0.118, s * 0.255 + 0.2, 0.42, -0.108, GOLD, S.metal, { skip: 'k' }); } K.light(0, -0.6, 1.1, 0.6, WL); });
    // ---- ארון יין מואר (משמאל המסך)
    K.back(4.28, () => { geo.box(-0.6, 0, -0.42, 0.6, 2.4, 0, '#2a1a14', S.wood); for (const s of [-1, 1]) geo.box(s * 0.6 - 0.03, 0, -0.46, s * 0.6 + 0.03, 2.45, 0, GOLD, S.metal); geo.box(-0.63, 2.4, -0.46, 0.63, 2.47, 0, GOLD, S.metal); for (let i = 0; i < 5; i++) { const y = 0.12 + i * 0.455; geo.box(-0.56, y - 0.03, -0.45, 0.56, y, -0.42, GOLD, S.metal, { skip: 'k' }); K.row(i % 2 ? 'wine1' : 'wine0', -0.55, 0.55, y, -0.44, { sc: 1.05, deep: 0, jit: 0, glow: 0.35 }); } K.solid(-0.62, -0.45, 0.62, 0, 2.4); K.light(0, -0.8, 1.1, 0.6, WL); });
    // ---- ספסל הקטיפה (שמאל המסך) ושולחנות לפניו
    const B0 = 1.7, B1 = 7.3; K.right((B0 + B1) / 2, () => {
      const L = B1 - B0; geo.box(-L / 2, 0, -0.5, L / 2, 0.34, 0, '#3a2219', S.wood); geo.box(-L / 2, 0.34, -0.54, L / 2, 0.48, -0.1, PLUM, S.fabric); const n = 11; for (let i = 0; i < n; i++) geo.box(-L / 2 + L * i / n + 0.012, 0.48, -0.14, -L / 2 + L * (i + 1) / n - 0.012, 1.18, 0, i % 2 ? PLUM : '#7d2c4b', S.fabric, { skip: 'kb' }); geo.box(-L / 2, 1.18, -0.16, L / 2, 1.24, 0, GOLD, S.metal); K.solid(-L / 2, -0.52, L / 2, 0, 1);
      for (const i of [-1, 0, 1]) { const x = i * 1.9; K.person(x, -0.3, { kind: 'sit', act: 'eat' }); K.at(x, -1.02, 0, () => linen(K, 0.41, { at: [0, Math.PI], k: i + 1 })); K.at(x, -1.78, Math.PI, () => velvet(K, EM)); molding(K, x, 2.25, 1.35, 1.35, GOLD, 0.03); }
      K.picture('pic0', 2.25, 1.0, 0.7, -0.03); for (const x of [-1.9, 1.9]) { geo.cyl(x, 2.05, -0.1, 0.03, 0.12, GOLD, S.metal, { seg: 6 }); for (const s of [-1, 1]) geo.cyl(x, s > 0 ? 2.17 : 1.82, -0.1, s > 0 ? 0.055 : 0.1, 0.24, '#ffe2ae', S.lamp, { seg: 8, r2: s > 0 ? 0.1 : 0.055, caps: '' }); } strip(K, 0, -0.5, 1.2, 0.55, WL, 3.8, 0);
    }, 0.02);
    K.at(w - 1.15, 4.5, Math.PI / 2, () => lineLamp(K, 4.6, 2.4, 11));
    // ---- ימין המסך: שלושה שולחנות עגולים לזוג ולארבעה
    [[-3.05, 2.8, 4, 0.78], [-3.15, 5.65, 4, 0.0]].forEach(([x, z, n, r], j) => K.at(x, z, 0, () => { const A = Array.from({ length: n }, (_, i) => i / n * Math.PI * 2 + r); linen(K, 0.55, { at: A, k: j }); A.forEach((a) => K.at(Math.sin(a) * 0.92, Math.cos(a) * 0.92, a, () => velvet(K, j ? EM : PLUM))); }));
    K.at(-3.1, 4.2, Math.PI / 2, () => lineLamp(K, 3.6, 2.4, 9));
    K.left(4.25, () => { for (const x of [-1.9, 0, 1.9]) molding(K, x, 2.25, 1.45, 1.45, GOLD, 0.03); K.sign(o.menu, 0, 1.72, -0.03, 1.22, 1.05, 0.4); for (const x of [-1.9, 1.9]) { geo.cyl(x, 2.05, -0.1, 0.03, 0.12, GOLD, S.metal, { seg: 6 }); for (const s of [-1, 1]) geo.cyl(x, s > 0 ? 2.17 : 1.82, -0.1, s > 0 ? 0.055 : 0.1, 0.24, '#ffe2ae', S.lamp, { seg: 8, r2: s > 0 ? 0.1 : 0.055, caps: '' }); } strip(K, 0, -0.5, 1.2, 0.55, WL, 3.8, 0); });
    // ---- צמחים, מילוי ואנשים
    for (const [x, z] of [[-w + 0.6, 0.95], [w - 0.6, 0.95], [-w + 0.55, 7.7]]) K.at(x, z, 0, () => K.plant({ kind: 'bush', s: 1.15, pot: '#c99f4e' }));
    for (const z of [1.6, 3.6, 5.6]) for (const x of [-1.3, 1.3]) K.light(x, z, 2.1, 0.72, WL); strip(K, 0, cz - 0.7, 1.7, 0.7, WL, 5.4, 0); for (const x of [-3.6, 3.6]) K.light(x, D - 1.9, 1.6, 0.5, WL); for (const x of [-1.6, 0, 1.6]) K.lampPanel(x, cz + 0.1, 0.24, 0.24, { r: 1.8, i: 0.7, c: WL, frame: GOLD });
    K.person(-1.15, cz + 0.82, { kind: 'worker', act: 'serve' });
  },
};
