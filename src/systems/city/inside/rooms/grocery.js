// מכולת שכונתית: מדפים צפופים עד התקרה עם פס מחירים אדום, סוכך ירוק מעל ארגזי הירקות, מקרר חלב מואר, דלפק עמוס בממתקים וקרטונים בכל פינה.
import { row } from '../goods.js';
import { awning, carton3, strip } from './food_parts.js';
row('veg', (g, w, h, r) => {
  const B = [['#d8332a', '#f0705a', 0], ['#3f8f3a', '#7cc45a', 1], ['#4a2356', '#7a4a8c', 2], ['#ee7a1c', '#f7a84a', 1], ['#7fb84a', '#c4e88a', 3], ['#f0b81e', '#f7dc6a', 0]];
  for (let i = 0; i < 6; i++) {
    const x = i * 85.3 + 1, ww = 83, [c, l, t] = B[i], y = h - 30;
    g.fillStyle = '#2a1c10'; g.fillRect(x, y - 6, ww, 8);
    for (let q = 0; q < (t === 3 ? 7 : 22); q++) {
      const lay = t === 3 ? Math.floor(q / 4) : Math.floor(q / 7), px = x + 9 + (t === 3 ? (q % 4) * 21 + lay * 10 : (q % 7) * 11 + (lay % 2) * 5), py = y - 3 - lay * (t === 3 ? 17 : 10);
      if (px > x + ww - 7) continue;
      g.save(); g.translate(px, py); g.rotate(t === 1 ? 0.5 + r() * 0.5 : r() * 0.5);
      const rx = t === 1 ? 14 : t === 2 ? 11 : t === 3 ? 13 : 8, ry = t === 1 ? 4.6 : t === 2 ? 7 : t === 3 ? 11 : 7.5;
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(1, 2, rx, ry, 0, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill(); g.fillStyle = l; g.beginPath(); g.ellipse(-rx * 0.25, -ry * 0.3, rx * 0.45, ry * 0.4, 0, 0, 7); g.fill();
      if (t === 0 || t === 2) { g.fillStyle = '#2f7a34'; g.fillRect(-3, -ry - 1, 6, 4); }
      g.restore();
    }
    g.fillStyle = '#b98348'; g.fillRect(x, y, ww, 30); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + 13, ww, 3); g.fillRect(x + ww - 3, y, 3, 30); g.fillStyle = 'rgba(255,240,200,.35)'; g.fillRect(x, y, ww, 2);
    g.fillStyle = '#fbf7e2'; g.fillRect(x + 26, y + 5, 30, 18); g.fillStyle = '#c8281e'; g.fillRect(x + 31, y + 10, 20, 8);
  }
});
export default {
  id: 'grocery', W: 8.2, D: 9.6, H: 3.2,
  floor: ['#d6c7a6', 11, 30], wall: '#ffeebb', back: '#ffeebb', wains: { h: 1.0, c: '#5d9a6c', k: 11 }, ceil: '#f4efe2', trim: '#3f6f4c', frame: '#2f6a45',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: 0.3, z: 5.2, yaw: Math.PI * 0.86, pitch: -0.06 }],
  build(K, o) {
    const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, wh = '#ece7da', red = '#d2352b';
    const sh = { c: wh, k: S.metal, backC: '#c9c2b0', price: red, h: 2.42, n: 6, d: 0.44 };
    // הקיר הימני: מדפים עד התקרה, ועליהם קרטונים
    const G = [['paper', 'cans', '@water6', 'pasta', 'cereal', 'snacks'], ['cleaning', 'oil', 'cans', 'jars', 'pasta', 'cereal'], ['paper', 'cleaning', 'jars', 'coffee', 'snacks', 'cereal']];
    const z0 = 1.5, z1 = D - 1.0, n = Math.max(2, Math.round((z1 - z0) / 2.4)), L = (z1 - z0) / n;
    for (let i = 0; i < n; i++) K.left(z0 + L * (i + 0.5), () => { K.shelf(L - 0.04, G[i % 3], sh); K.row('parcels', -L / 2 + 0.1, L / 2 - 0.1, 2.45, -0.32, { sc: 1.1 }); });
    // גונדולה לאורך המעבר
    const gl = Math.min(3.4, D - 5.6);
    K.at(-1.72, 2.35 + gl / 2 + 0.4, Math.PI / 2, () => K.gondola(gl, ['juice', 'snacks', 'cereal', 'candy'], ['bottles', 'cans', 'jars', 'coffee'], { c: wh, backC: '#c9c2b0', price: red, h: 1.62, n: 4, endGoods: ['bottles', '@cleankit', 'candy', '@school'] }));
    for (const s of [-1, 1]) K.at(-1.72, 2.75 + gl / 2, s * Math.PI / 2, () => { K.row(s > 0 ? 'paper' : 'parcels', -gl / 2 + 0.1, -0.1, 1.66, -0.22, { sc: 0.92, deep: 0 }); K.row(s > 0 ? 'parcels' : 'paper', 0.1, gl / 2 - 0.1, 1.66, -0.22, { sc: 0.92, deep: 0 }); }); K.at(-1.72, 2.75, 0, () => K.row('paper', -0.36, 0.36, 1.66, 0.06, { sc: 0.92, deep: 0 }));
    // "שטיח" של אריחים מצוירים לאורך המעבר — כמו בחנויות הישנות
    for (let i = -3; i < 2; i++) for (let j = 5; j < Math.floor((D - 3.1) / 0.3); j++) { const b = i === -3 || i === 1; if (!b && (i + j) % 2) continue; K.floor(i * 0.3 + 0.15, j * 0.3, i * 0.3 + 0.45, (j + 1) * 0.3, b ? '#a8553a' : '#7fa58a', 11, 30, H, 0.006); }
    // דוכן הירקות: מדרגות של ארגזים מתחת לסוכך ירוק־לבן
    const vz = 4.35, vL = 3.5;
    K.right(vz, () => {
      const T = [['veg', 0.5, -1.22], ['fruit', 0.68, -0.94], ['veg', 0.86, -0.66], ['fruit', 1.04, -0.38]];
      T.forEach(([g2, y, z], i) => { geo.box(-vL / 2, 0, z, vL / 2, y, z + 0.3, i ? '#8a5f35' : '#7a5230', S.wood); K.row(g2, -vL / 2 + 0.03, vL / 2 - 0.03, y - 0.1, z - 0.012, { sc: 1.0, jit: 0, u: i * 0.17, deep: 0 }); });
      for (const s of [-1, 1]) geo.box(s * (vL / 2 + 0.03) - 0.03, 0, -1.24, s * (vL / 2 + 0.03) + 0.03, 1.2, 0, '#6b4626', S.wood);
      awning(K, -vL / 2 - 0.12, vL / 2 + 0.12, 2.78, -0.02, 2.2, -1.2, '#2f8a4c', '#f4f1e4', 12, 0.2);
      for (const s of [-1, 1]) geo.rod([s * vL / 2, 1.2, -1.15], [s * vL / 2, 2.15, -1.17], 0.022, '#2f6a45', S.gloss, { seg: 4 });
      K.solid(-vL / 2 - 0.06, -1.26, vL / 2 + 0.06, 0.05, 1.2); strip(K, 0, -1.5, 1.5, 0.85, [1, 0.95, 0.78], vL * 0.7, 0);
      K.label('grocery_fresh', 500, 104, (g, a, b) => { g.fillStyle = '#1f6a3a'; g.fillRect(0, 0, a, b); g.fillStyle = '#ffe48a'; g.font = '800 62px Rubik,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('ירקות ופירות', a / 2, b / 2 + 4); });
      K.sign('grocery_fresh', 0, 1.42, -0.06, 2.3, 0.48, 0.55);
    });
    // מקרר החלב והשתייה — קיר אחורי
    K.label('grocery_dairy', 500, 74, (g, a, b) => { g.fillStyle = '#1c5f9c'; g.fillRect(0, 0, a, b); g.fillStyle = '#fff'; g.font = '800 50px Rubik,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('חלב · גבינות · שתייה', a / 2, b / 2 + 3); });
    K.back(-w + 2.05, () => K.fridge(2.85, ['dairy', 'yogurt', 'juice', 'cheese', 'bottles'], { h: 2.05, n: 5, head: '#1c5f9c', sign: 'grocery_dairy' }));
    // הדלפק: קופה, מאזניים, צנצנות סוכריות, מדף ממתקים מלפנים, ומאחור מדף מלא והשלט
    const cx = 1.75, cz = D - 2.05;
    K.back(cx + 0.1, () => {
      K.shelf(3.2, ['cleaning', 'wine0', 'coffee', 'jars', 'candy'], { ...sh, h: 2.05, n: 5, d: 0.36, c: '#a86f3c', k: S.wood, backC: '#6b4626' });
      const q = K.labels.ratio(o.logo), lw = Math.min(3.0, 0.6 * q); K.sign(o.logo, 0, 2.2, -0.2, lw, lw / q, 0.75); geo.box(-lw / 2 - 0.04, 2.16, -0.19, lw / 2 + 0.04, 2.24 + lw / q, -0.02, '#3a2416', S.wood);
    });
    K.at(cx, cz, 0, () => {
      K.counter(2.7, { d: 0.7, c: '#2f7a4c', k: S.gloss, top: '#d9b98a', topK: S.wood, till: -0.25, wx: 0.1, led: 0 });
      geo.box(-1.3, 0, -0.68, 1.3, 0.3, -0.35, '#8a5f35', S.wood); geo.box(-1.3, 0.3, -0.56, 1.3, 0.62, -0.35, '#8a5f35', S.wood);
      K.row(['candy', 'snacks'], -1.26, 1.26, 0.3, -0.64, { sc: 0.82, deep: 0 }); K.row(['snacks', 'candy'], -1.26, 1.26, 0.62, -0.5, { sc: 0.98, deep: 0 }); K.solid(-1.32, -0.7, 1.32, -0.3, 0.9);
      const y = 1.07; for (const [x, c] of [[1.2, '#e74c3c'], [1.0, '#f1c40f'], [0.8, '#3aa85a'], [0.6, '#8e5bb5']]) { geo.cyl(x, y, -0.2, 0.085, 0.2, c, S.gloss, { seg: 8, caps: '' }); geo.cyl(x, y + 0.2, -0.2, 0.09, 0.045, '#c0392b', S.gloss, { seg: 8 }); }
      geo.box(-1.05, y, -0.2, -0.68, y + 0.09, 0.14, '#e9ecee', S.gloss); geo.cyl(-0.865, y + 0.09, -0.03, 0.17, 0.025, '#c4ccd2', S.chrome, { seg: 10, r2: 0.19 }); geo.box(-0.92, y + 0.09, 0.12, -0.8, y + 0.42, 0.16, '#e9ecee', S.gloss); geo.box(-1.0, y + 0.34, 0.09, -0.72, y + 0.5, 0.13, '#2a2e33', S.gloss);
      K.light(0, -0.9, 1.7, 0.8, [1, 0.9, 0.7]);
    });
    K.back(-0.28, () => { K.clock(2.62, 0.26); strip(K, 0, -0.5, 1.6, 0.6, [1, 0.94, 0.8], W * 0.7, 0); });
    strip(K, w - 0.35, D - 2.2, 1.5, 0.85, [1, 0.93, 0.78], 0, 2.6); strip(K, w - 0.35, 4.3, 1.4, 0.5, [1, 0.94, 0.8], 0, 4);
    // תבניות ביצים ועיתונים על הדלפק, וצרורות שום ובצל תלויים מעליו
    K.at(cx + 0.35, cz + 0.12, 0, () => { K.row('eggs', -0.2, 0.2, 1.07, 0, { sc: 0.85, u: 0 }); geo.box(-1.75, 1.07, -0.24, -1.42, 1.14, 0.1, '#e9e6dc', S.plain, { top: '#cfd2d2' }); });
    for (const [x, c] of [[cx + 1.55, '#f1e8d4'], [cx + 1.8, '#c98a3a'], [cx + 2.02, '#b03a4a']]) { geo.rod([x, H, cz - 0.3], [x, 2.02, cz - 0.3], 0.012, '#a88a4a', S.plain, { seg: 3 }); for (let k = 0; k < 5; k++) geo.ball(x + (k % 2 ? 0.045 : -0.045), 2.02 + k * 0.095, cz - 0.3, 0.07, c, S.gloss, { seg: 5, rings: 3 }); }
    // סולם עץ שעון על המדפים, ומטאטאים
    K.left(z1 - 1.5, () => { for (const s of [-1, 1]) geo.rod([s * 0.2, 0, -1.02], [s * 0.17, 2.55, -0.5], 0.026, '#c98f4e', S.wood, { seg: 4 }); for (let k = 1; k < 8; k++) geo.box(-0.2, k * 0.32 - 0.015, -1.02 + k * 0.065 - 0.02, 0.2, k * 0.32 + 0.015, -1.02 + k * 0.065 + 0.02, '#c98f4e', S.wood); });
    K.right(1.62 + 4.95, () => { for (const [x, c] of [[-0.12, '#d2352b'], [0.06, '#2a6fb5'], [0.22, '#e8a81e']]) { geo.rod([x, 0.2, -0.2], [x, 1.5, -0.06], 0.016, '#c98f4e', S.wood, { seg: 4 }); geo.box(x - 0.08, 0, -0.27, x + 0.08, 0.22, -0.15, c, S.fabric); } });
    // לחם ליד הדלפק, ארגזי שתייה צבעוניים וקרטונים ליד הדלת
    K.right(D - 3.0, () => K.shelf(1.15, ['bread', 'bread', 'eggs', 'pastry'], { ...sh, h: 1.75, n: 4, d: 0.4, c: '#a86f3c', k: S.wood }));
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4 - i; j++) { const c = ['#d2352b', '#2a6fb5', '#e8a81e', '#2f8a4c'][(i + j) % 4], x = w - 0.4 - i * 0.5, y = j * 0.29; geo.box(x - 0.23, y, 1.35, x + 0.23, y + 0.26, 1.95, c, S.gloss, { aoB: 0.75 }); geo.box(x - 0.13, y + 0.13, 1.345, x + 0.13, y + 0.2, 1.35, '#1a1a1a', S.plain, { skip: 'klrtb' }); if (j === 3 - i) K.at(x, 1.65, 0, () => K.row('bottles', -0.21, 0.21, y + 0.1, -0.2, { sc: 0.85 })); }
    K.solid(w - 1.15, 1.3, w - 0.12, 2.0, 1.1);
    carton3(K, -w + 0.98, 0, 1.0, 0.6, 0.4, 0.5); carton3(K, -w + 0.95, 0.4, 1.02, 0.5, 0.34, 0.42, '#b98a50'); K.solid(-w + 0.65, 0.7, -w + 1.3, 1.3, 0.8);
    carton3(K, 0.02, 0, D - 0.55, 0.5, 0.42, 0.5); carton3(K, 0.0, 0.42, D - 0.52, 0.46, 0.36, 0.44, '#b98a50'); carton3(K, -0.02, 0.78, D - 0.5, 0.4, 0.3, 0.4); K.solid(-0.28, D - 0.85, 0.28, D - 0.2, 1);
    // שלטי מבצע תלויים, ומנורות פס
    K.label('grocery_sale', 240, 148, (g, a, b) => { g.fillStyle = '#ffd91f'; g.fillRect(0, 0, a, b); g.strokeStyle = '#d2352b'; g.lineWidth = 12; g.strokeRect(6, 6, a - 12, b - 12); g.fillStyle = '#c8281e'; g.font = '900 74px Rubik,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('מבצע', a / 2, b / 2 + 4); });
    for (const [x, z] of [[-1.72, 3.3], [-1.72, 5.9]]) { K.sign('grocery_sale', x, 2.3, z, 0.74, 0.46, 0.7); K.at(x, z, Math.PI, () => K.sign('grocery_sale', 0, 2.3, -0.01, 0.74, 0.46, 0.7)); for (const s of [-0.3, 0.3]) geo.rod([x + s, 2.76, z], [x + s, K.H, z], 0.008, COL.black, S.plain, { seg: 3 }); }
    for (const x of [-2.7, 0]) for (let z = 1.9; z < D - 1; z += 2.4) K.lampPanel(x, z, 0.2, 1.5, { r: 1.9, i: 0.72, c: [1, 0.93, 0.78], color: '#fff6e4' });
    K.person(-2.75, 4.6, { yaw: -Math.PI / 2, act: 'browse' }); K.person(1.35, D - 3.55, { yaw: Math.PI, kind: 'queue', act: 'wait' }); K.person(2.1, 5.3, { yaw: Math.PI / 2, act: 'browse' }); K.person(2.35, D - 3.4, { yaw: Math.PI, kind: 'kid', role: 'kid', act: 'browse' });
  },
};
