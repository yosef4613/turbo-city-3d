// שיבולת — סופר מודרני: שתי קופות עם מסוע ומספר דולק, שורת עגלות, שלטי מעברים תלויים, מקרר ארוך לאורך הקיר, אי ירקות משופע וקיר לחמים חם מאחור.
import { text } from '../labels.js';
import { strip, bottle3, carton3 } from './food_parts.js';
import { heap, tag, trolley, baguettes, boule, fill, plaque, CRUST } from './shapes_food.js';

const DEEP = '#0f3a14', YEL = '#f2b705', WHITE = '#f7f6f0';
export default {
  id: 'supermarket', W: 12, D: 13, H: 4,
  floor: ['#e4e2da', 9, 60], wall: '#f6f5ee', back: '#f6f5ee', ceil: '#f2f1ec', trim: DEEP, frame: DEEP, sill: 0.14,
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: 0.1, z: 6.6, yaw: Math.PI * 0.8, pitch: -0.06 }],
  build(K, o) {
    const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2;
    fill(K, 0.28, [1, 0.97, 0.9]);
    // פס ירוק־צהוב לאורך הקירות, ופס צהוב על הרצפה שמוביל פנימה
    for (const s of [-1, 1]) { geo.box(s * w - 0.03, 3.02, 0, s * w + 0.03, 3.42, D, DEEP, S.gloss); geo.box(s * w - 0.035, 2.95, 0, s * w + 0.035, 3.02, D, YEL, S.gloss); }
    geo.box(-w, 3.02, D - 0.03, w, 3.42, D, DEEP, S.gloss); geo.box(-w, 2.95, D - 0.035, w, 3.02, D, YEL, S.gloss);
    // ---- השלט: תלוי מהתקרה מעל הכניסה לאולם
    K.at(0, 5.0, 0, () => { const lh = 0.62, q = K.labels.ratio(o.logo), lw = lh * q; geo.box(-lw / 2 - 0.07, 2.86, 0, lw / 2 + 0.07, 3.0 + lh, 0.1, DEEP, S.gloss, { skip: '' }); K.sign(o.logo, 0, 2.93, -0.01, lw, lh, 0.9); for (const s of [-1.3, 1.3]) geo.rod([s, 3.55, 0.05], [s, H, 0.05], 0.018, COL.steel, S.metal, { seg: 4 }); });
    // ---- הקופות: מסוע לאורך z, הקופאי מהצד הרחוק
    plaque(K, 'sm_1', 96, 92, YEL, DEEP, '1', { k: 0.86 }); plaque(K, 'sm_2', 96, 92, YEL, DEEP, '2', { k: 0.86 });
    const lane = (x, z, name, main) => K.at(x, z, Math.PI / 2, () => {
      const L = 2.7, d = 0.68;
      if (main) K.counter(L, { d, h: 0.86, c: WHITE, k: S.gloss, top: '#c4cad0', topK: S.metal, till: -0.72, wx: -0.55, led: 0 });
      else { geo.box(-L / 2, 0.08, -d / 2, L / 2, 0.86, d / 2, WHITE, S.gloss); geo.box(-L / 2 - 0.05, 0.86, -d / 2 - 0.06, L / 2 + 0.05, 0.91, d / 2 + 0.03, '#c4cad0', S.metal); K.till(-0.72, 0.91, 0.02); K.solid(-L / 2, -d / 2 - 0.05, L / 2, d / 2, 0.9); K.person(-0.55, d / 2 + 0.42, { kind: 'worker', act: 'serve' }); }
      geo.box(-L / 2 - 0.01, 0.3, -d / 2 - 0.012, L / 2 + 0.01, 0.56, -d / 2, DEEP, S.gloss, { skip: 'k' }); geo.box(-L / 2 - 0.01, 0.24, -d / 2 - 0.014, L / 2 + 0.01, 0.3, -d / 2, YEL, S.gloss, { skip: 'k' });
      for (const s of [-1, 1]) geo.box(s * L / 2 - 0.012, 0.3, -d / 2 - 0.012, s * L / 2 + 0.012, 0.56, d / 2 + 0.01, DEEP, S.gloss);
      // המסוע ועליו קניות
      geo.box(-0.42, 0.91, -0.3, L / 2 - 0.05, 0.935, 0.18, '#1b1d20', S.gloss); for (let i = 0; i < 7; i++) geo.box(-0.3 + i * 0.23, 0.936, -0.29, -0.285 + i * 0.23, 0.938, 0.17, '#3a3e44', S.plain, { skip: 'klrfb' });
      const y = 0.938; bottle3(K, 0.0, y, -0.12, '#e98a1e', '#ffffff', 0.95); carton3(K, 0.24, y, -0.05, 0.16, 0.24, 0.1, '#2f80c8'); carton3(K, 0.46, y, -0.1, 0.2, 0.13, 0.14, '#c8281e'); geo.ball(0.72, y, -0.08, 0.1, CRUST[0], S.plain, { seg: 6, rings: 3, half: true, sx: 1.6 }); geo.cyl(0.95, y, -0.06, 0.05, 0.2, '#f7f9fa', S.gloss, { seg: 7 }); geo.ball(1.12, y + 0.07, -0.1, 0.075, '#3f8f3a', S.leaf, { seg: 6, rings: 3 });
      geo.box(-1.3, 0.91, -0.3, -1.0, 1.13, 0.0, '#e9e6dc', S.plain, { top: '#5a5f66' }); // תא אריזה
      // עמוד עם מספר הקופה
      geo.box(-0.44, 0.9, 0.24, -0.38, 2.1, 0.3, COL.steel, S.metal); K.at(-0.41, 0.27, -Math.PI / 2, () => { geo.box(-0.2, 2.1, -0.2, 0.2, 2.5, 0.2, DEEP, S.gloss, { skip: '' }); K.sign(name, 0, 2.12, -0.21, 0.37, 0.355, 1); }); K.at(-0.41, 0.27, 0, () => K.sign(name, 0, 2.12, -0.21, 0.37, 0.355, 1));
      K.light(0, -0.6, 1.5, 0.35, [1, 0.96, 0.84]);
    });
    lane(2.15, 3.35, 'sm_1', true); lane(4.55, 3.35, 'sm_2', false);
    // מתקן ממתקים בין הקופות
    K.at(3.42, 1.72, 0, () => K.shelf(0.8, ['snacks', 'candy', 'candy', 'press'], { h: 1.3, n: 4, d: 0.34, c: '#dfe3e6', k: S.metal, price: YEL }));
    // ---- העגלות (מימין במסך) בתוך מסילת צינורות
    for (let i = 0; i < 4; i++) trolley(K, -5.2 + i * 0.36, 3.45, -Math.PI / 2, YEL, 0, i < 3); trolley(K, -1.75, 4.5, Math.PI - 0.25, YEL, 1);
    K.solid(-5.75, 3.1, -3.6, 3.8, 0.9); K.solid(-2.05, 4.05, -1.45, 4.95, 0.9); for (const z of [3.02, 3.88]) { geo.rod([-5.9, 0.5, z], [-3.6, 0.5, z], 0.03, DEEP, S.gloss, { seg: 5 }); geo.rod([-3.6, 0, z], [-3.6, 0.5, z], 0.03, DEEP, S.gloss, { seg: 5 }); }
    // ---- שני מעברים, ומעליהם השלטים
    const G = [[-1.95, ['juice', 'snacks', 'cereal', 'pasta'], ['bottles', 'cans', 'jars', 'coffee'], 'sm_a', 'חטיפים ושתייה', '1'], [1.95, ['paper', 'cleaning', 'oil', 'jars'], ['cans', 'pasta', 'cereal', 'coffee'], 'sm_b', 'שימורים ואפייה', '2']];
    const gl = 3.7, gz = 7.75; for (const [x, a, b, id, t, n] of G) {
      K.at(x, gz, Math.PI / 2, () => K.gondola(gl, a, b, { c: '#e6e8e6', backC: '#c6ccc8', price: YEL, h: 1.72, n: 4, endGoods: ['bottles', 'snacks', 'candy', 'cereal'] }));
      K.label(id, 330, 92, (g, p, q) => { g.fillStyle = DEEP; g.fillRect(0, 0, p, q); g.fillStyle = YEL; g.fillRect(p - 82, 0, 82, q); text(g, n, p - 41, q / 2 + 3, 70, 76, DEEP, 'center', 900); text(g, t, p - 98, q / 2 + 3, p - 116, 42, '#ffffff', 'right', 800); });
      const y = 2.42; geo.box(x - 0.87, y - 0.04, gz - 2.24, x + 0.87, y + 0.5, gz - 2.18, DEEP, S.gloss, { skip: '' }); K.sign(id, x, y, gz - 2.25, 1.66, 0.463, 0.8); for (const s of [-0.7, 0.7]) geo.rod([x + s, y + 0.5, gz - 2.21], [x + s, H, gz - 2.21], 0.012, COL.steel, S.metal, { seg: 3 });
    }
    // ---- המקרר הארוך (מימין במסך)
    K.label('sm_cold', 500, 74, (g, a, b) => { g.fillStyle = '#1c5f9c'; g.fillRect(0, 0, a, b); text(g, 'חלב · גבינות · יוגורט', a / 2, b / 2 + 2, a - 30, 50, '#ffffff', 'center', 900); });
    K.left(7.65, () => K.fridge(6.6, ['dairy', 'yogurt', 'cheese', 'juice', 'dairy', 'bottles', 'yogurt'], { h: 2.2, n: 4, head: '#1c5f9c', sign: 'sm_cold' }));
    // ---- אי הירקות לאורך הקיר השני
    plaque(K, 'sm_green', 330, 92, '#2f8a3a', '#ffffff', 'ירקות ופירות', { rim: YEL });
    K.right(8.15, () => {
      const L = 5.4, n = 6, b = L / n, zf = -1.25; geo.box(-L / 2, 0, zf, L / 2, 0.6, 0, '#eceee9', S.gloss); geo.box(-L / 2, 0.52, zf - 0.02, L / 2, 0.6, zf, '#2f8a3a', S.gloss, { skip: 'k' }); [0, 1, 7, 2, 4, 5].forEach((i, k) => { const x0 = -L / 2 + b * k; heap(K, x0 + 0.03, x0 + b - 0.03, 0.6, zf + 0.03, 0.92, -0.62, i, 3); heap(K, x0 + 0.03, x0 + b - 0.03, 0.98, -0.6, 1.3, -0.1, (i + 3) % 8, 3); geo.box(x0 - 0.02, 0.56, zf, x0 + 0.02, 0.72, 0, '#c4cad0', S.metal); tag(K, x0 + b / 2, 0.88, zf + 0.12, '#ffffff', '#2f8a3a', 1.1); });
      geo.box(-L / 2, 0.6, -0.61, L / 2, 0.98, -0.57, '#d9dcd6', S.gloss); geo.box(-L / 2, 0.9, -0.06, L / 2, 2.05, 0, '#e2efe6', S.tile, { p: 20 }); geo.box(-L / 2 - 0.05, 2.05, -0.8, L / 2 + 0.05, 2.16, 0, '#2f8a3a', S.gloss, { skip: '' }); K.led(-L / 2, 2.03, -0.7, L / 2, '#fff6dc', 1);
      K.sign('sm_green', 0, 2.24, -0.08, 2.15, 0.6, 0.7); K.solid(-L / 2, zf, L / 2, 0, 1.2); strip(K, 0, zf - 0.2, 1.3, 0.5, [1, 0.97, 0.84], L * 0.8, 0);
    });
    // ---- קיר הלחמים: מדפי עץ חמים, סלים עם באגטים, וגגון עץ
    K.label('sm_bread', 660, 92, (g, a, b) => { g.fillStyle = '#7a4420'; g.fillRect(0, 0, a, b); text(g, 'לחם חם מהתנור', a / 2, b / 2 + 3, a - 40, 66, '#ffe7b0', 'center', 900); });
    K.back(0, () => {
      const L = 6.2; geo.box(-L / 2 - 0.1, 0, -0.06, L / 2 + 0.1, 2.95, 0, '#8a5a32', S.slats); K.shelf(L, ['bread', 'pastry', 'bread', 'bread'], { h: 2.15, n: 4, d: 0.5, c: '#b57f48', led: '#ffc878', price: '#fff1d0' });
      geo.box(-L / 2 - 0.15, 2.22, -0.75, L / 2 + 0.15, 2.32, 0, '#7a4420', S.wood, { skip: '' }); K.sign('sm_bread', 0, 2.38, -0.1, 3.7, 0.516, 0.8);
      for (let i = 0; i < 6; i++) boule(K, -L / 2 + 0.6 + i * 1.0, 1.68, -0.3, 0.16 + (i % 3) * 0.015, CRUST[i % 4]); strip(K, 0, -1.0, 1.7, 1.0, [1, 0.8, 0.5], L * 0.75, 0);
    });
    for (const [x, n] of [[-2.55, 6], [2.55, 6], [-1.85, 5], [1.85, 5]]) baguettes(K, x, 0, D - 1.0, 0.27, 0.55, n, { L: 0.66 }); K.solid(-2.85, D - 1.3, -1.55, D - 0.7, 0.9); K.solid(1.55, D - 1.3, 2.85, D - 0.7, 0.9);
    // ---- פסי אור ארוכים בתקרה
    for (const x of [-3.9, 0, 3.9]) for (const z of [2.2, 6.6, 10.4]) K.lampPanel(x, z, 0.26, 2.6, { r: 2.4, i: 0.34, c: [1, 0.97, 0.9], color: '#fffdf4' });
    K.person(1.15, 4.15, { yaw: Math.PI / 2, kind: 'queue', act: 'wait' }); K.person(-4.0, 7.2, { yaw: -Math.PI / 2, act: 'browse' }); K.person(4.1, 7.6, { yaw: Math.PI / 2, act: 'browse' }); K.person(0.7, D - 2.4, { yaw: Math.PI, kind: 'kid', role: 'kid', act: 'browse' });
  },
};
