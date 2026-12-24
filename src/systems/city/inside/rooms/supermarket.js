// "שיבולת" — סופרמרקט גדול: שלוש קופות עם סרט נע, שורות גונדולות עם שלטי מחלקות תלויים, קיר מקררים, מחלקת ירקות עם סוכך,
// מעדנייה ומאפייה בקיר האחורי, משטחי מבצע ועגלות. המלאי: C2-SUPER של המשחק הקודם; המחלקות — p606Ground (ראו mall/plan.js).
// o.level (0/1/2) — רמת השדרוג: רצפה ותאורה, מדפים מוארים, קיר ירוק, ובסוף קופות עצמיות ואי טבע.
// שימו לב: כשמביטים מהדלת פנימה, ימין של המסך הוא ‎-x — שם הקופות והמקררים; הירקות משמאל (‎+x).
import { single, singles } from '../goods.js';
import { text } from '../labels.js';
import { shade } from '../geom.js';
import { awning, carton3, strip } from './food_parts.js';
import { part, dress, levelOf } from './kiosk.js';
import { giftBasket } from './shapes_stock.js';

const G1 = '#12572a', G2 = '#1f7a3c', YEL = '#f2b705', CREAM = '#f7f3e4', RED = '#d2352b', WH = '#eeebe1';
// תא אחד באטלס השלטים עם כל שלטי המחלקות: [טקסט, רקע, צבע] → מיקום
const BIG = [['ירקות ופירות', '#1f7a3c'], ['מעדנייה וגבינות', '#7a2a1c'], ['מאפייה טרייה', '#8a5522']];
const DEPS = [['שימורים ופסטה', '#c8321c'], ['חטיפים ודגנים', '#d97a12'], ['שתייה וקפה', '#1c5f9c'], ['ניקיון ונייר', '#157a86'], ['מוצרי חלב', '#1c5f9c'], ['קופות', '#12572a'], ['מבצע השבוע', '#d2352b'], ['לבית ולרכב', '#33414d']];

/** עגלת קניות: סל רשת, ידית ירוקה, גלגלים. full — מה יש בפנים */
function cart(K, full = null, solid = true) {
  const { geo, S } = K, uv = K.labels.uv('sp_mesh'), ch = '#cfd6da';
  const A = [[-0.27, 0.46, 0.42], [0.27, 0.46, 0.42], [0.21, 0.5, -0.42], [-0.21, 0.5, -0.42]], B = [[-0.3, 0.94, 0.46], [0.3, 0.94, 0.46], [0.25, 0.86, -0.52], [-0.25, 0.86, -0.52]];
  const q = (a, b, c, d, n) => { const o = { uv, e: 26 }; geo.quad(a, b, c, d, n, '#ffffff', S.sign, 1, o); geo.quad(b, a, d, c, n.map((v) => -v), '#e6eaec', S.sign, 1, o); };
  if (uv) { q(A[1], A[2], B[2], B[1], [1, 0, 0]); q(A[3], A[0], B[0], B[3], [-1, 0, 0]); q(A[2], A[3], B[3], B[2], [0, 0, -1]); q(A[0], A[1], B[1], B[0], [0, 0, 1]); q(A[0], A[3], A[2], A[1], [0, 1, 0]); }
  for (let i = 0; i < 4; i++) geo.rod(B[i], B[(i + 1) % 4], 0.012, ch, S.chrome, { seg: 4 });
  for (const s of [-1, 1]) { geo.rod([s * 0.27, 0.46, 0.42], [s * 0.24, 0.12, 0.3], 0.013, ch, S.chrome, { seg: 4 }); geo.rod([s * 0.24, 0.12, 0.3], [s * 0.19, 0.12, -0.42], 0.013, ch, S.chrome, { seg: 4 }); geo.rod([s * 0.21, 0.5, -0.42], [s * 0.19, 0.12, -0.42], 0.011, ch, S.chrome, { seg: 3 }); geo.rod([s * 0.3, 0.94, 0.46], [s * 0.27, 1.03, 0.58], 0.013, ch, S.chrome, { seg: 4 }); for (const z of [0.3, -0.42]) geo.box(s * 0.22 - 0.02, 0, z - 0.05, s * 0.22 + 0.02, 0.1, z + 0.05, '#23262b', S.gloss); }
  geo.rod([-0.28, 1.03, 0.58], [0.28, 1.03, 0.58], 0.021, G2, S.gloss, { seg: 6 });
  if (full) { K.row(full[0], -0.21, 0.21, 0.52, -0.28, { sc: 0.95, deep: 0 }); K.row(full[1], -0.22, 0.22, 0.52, -0.02, { sc: 1.05, deep: 0 }); K.at(0, 0, Math.PI, () => { K.row(full[1], -0.22, 0.22, 0.52, -0.3, { sc: 1.05, deep: 0 }); K.row(full[0], -0.2, 0.2, 0.52, -0.05, { sc: 1, deep: 0 }); }); }
  if (solid) K.solid(-0.3, -0.5, 0.3, 0.55, 0.9);
}
export default {
  id: 'supermarket', W: 17, D: 20, H: 4.2, grow: 0, extras: false, pool: { high: { seller: 5, pax: 6, kid: 2 }, low: { seller: 4, pax: 5, kid: 2 } }, maxTris: 13500 /* אולם של 340 מ״ר, פי 4 מחנות רגילה */, // הרמות — כאן בלבד (לא upgrade.js)
  floor: ['#ddd6c6', 11, 40], wall: '#f3eedd', ceil: '#f2efe6', trim: '#2f5a3c', frame: '#17502a',
  views: [{ name: '', x: 0, z: 2.6, yaw: Math.PI, pitch: -0.03 }, { name: 'veg', x: 3.3, z: 5.4, yaw: Math.PI * 0.74, pitch: -0.05 }, { name: 'till', x: 0.4, z: 6.6, yaw: Math.PI * 1.72, pitch: -0.05 }, { name: 'back', x: -0.5, z: 13.6, yaw: Math.PI, pitch: -0.03 }, { name: 'cold', x: -6.6, z: 6.2, yaw: Math.PI * 1.03, pitch: -0.03 }],
  build(K, o) {
    const lv = levelOf(o);
    const { S, COL, geo } = K, W = K.W, D = K.D, H = K.H, w = W / 2, wood = '#a8713d', LED = lv ? '#fff2cc' : undefined;
    K.label('sp_signs', 510, 438, (g, a, b) => {
      BIG.forEach(([t, c], i) => { const y = i * 80; g.fillStyle = c; g.fillRect(0, y, a, 78); g.fillStyle = YEL; g.fillRect(0, y + 71, a, 7); text(g, t, a / 2, y + 37, a - 40, 56, '#fffbe8', 'center', 900); });
      DEPS.forEach(([t, c], i) => { const x = (i % 2) * 256, y = 242 + Math.floor(i / 2) * 49; g.fillStyle = c; g.fillRect(x, y, 254, 47); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x, y + 43, 254, 4); text(g, t, x + 127, y + 22, 236, 34, i === 6 ? '#ffe04a' : '#ffffff', 'center', 800); });
    });
    K.label('sp_mesh', 128, 80, (g, a, b) => { g.strokeStyle = '#d3dade'; g.lineWidth = 4; for (let x = 2; x <= a; x += 15.5) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, b); g.stroke(); } for (const y of [3, 28, 53, 77]) { g.beginPath(); g.moveTo(0, y); g.lineTo(a, y); g.stroke(); } });
    K.label('sp_nums', 300, 74, (g) => { for (let i = 0; i < 4; i++) { g.fillStyle = i === 3 ? '#1c5f9c' : G2; g.beginPath(); g.arc(37 + i * 75, 37, 35, 0, 7); g.fill(); text(g, i === 3 ? '✓' : String(i + 1), 37 + i * 75, 40, 60, 56, '#ffffff', 'center', 900); } });
    const big = (i, x, y, z, ww, e) => part(K, 'sp_signs', [0, i * 80 / 438, 1, (i * 80 + 78) / 438], x, y, z, ww, ww * 78 / 510, e);
    const dep = (i, x, y, z, ww, e) => part(K, 'sp_signs', [(i % 2) * 256 / 510, (242 + Math.floor(i / 2) * 49) / 438, ((i % 2) * 256 + 254) / 510, (289 + Math.floor(i / 2) * 49) / 438], x, y, z, ww, ww * 47 / 254, e);
    const glowE = [0.45, 0.75, 1][lv];
    /** שלט מחלקה תלוי, שני צדדים */
    const hang = (i, x, z, ww = 1.9, y = 2.72) => { const h = ww * 47 / 254; geo.box(x - ww / 2 - 0.04, y - 0.04, z - 0.03, x + ww / 2 + 0.04, y + h + 0.04, z + 0.03, '#ffffff', S.gloss); dep(i, x, y, z - 0.035, ww, glowE); K.at(x, z + 0.035, Math.PI, () => dep(i, 0, y, 0, ww, glowE)); for (const s of [-1, 1]) geo.rod([x + s * ww * 0.4, y + h, z], [x + s * ww * 0.4, H, z], 0.01, '#5b646b', S.plain, { seg: 3 }); if (lv) K.led(x - ww / 2, y - 0.07, z, x + ww / 2, lv > 1 ? '#ffd45e' : '#fff2cc', 1); };

    dress(K, { floor: [['#e2dccb', S.tile, 60], ['#e9e6dc', S.stone, 9], ['#d8d3c6', S.stone, 12]][lv], low: { h: 1.2, c: lv ? '#2a8a4a' : '#4f9a63', k: lv ? S.slats : S.gloss }, cap: CREAM, wall: lv > 1 ? '#fbf6e6' : '#f6f0dc' });
    // פס ירוק־צהוב מסביב למעלה, ושבילים צבועים על הרצפה
    for (const [c, y0, y1] of [[G2, 3.52, 3.82], [YEL, 3.44, 3.52]]) { geo.box(-w, y0, 0, -w + 0.05, y1, D, c, S.gloss); geo.box(w - 0.05, y0, 0, w, y1, D, c, S.gloss); geo.box(-w, y0, D - 0.05, w, y1, D, c, S.gloss); }
    K.floor(4.05, 4.4, w, 14.4, '#a9c99a', S.tile, 30, H, 0.007); K.floor(-w, 15.4, w, D, ['#d9b48c', '#caa27a', '#b98f66'][lv], lv ? S.parquet : S.tile, 30, H, 0.007);
    for (const x of [-2.42, 1.4]) K.floor(x, 4.9, x + 0.14, 15.4, lv ? YEL : '#6fae7c', S.tile, 14, H, 0.008);

    // ---- שלוש קופות: סרט נע עם מצרכים, קופאי, עמוד עם מספר מואר, מתלה ממתקים
    const lane = (x, i) => {
      K.at(x, 3.05, Math.PI / 2, () => { // המוכר ב-‎+x, הלקוח ב-‎-x; לאורך z
        K.counter(2.7, { d: 0.72, h: 0.86, c: lv ? '#b98348' : G2, k: lv ? S.wood : S.gloss, top: '#d9dcd8', topK: S.metal, accent: YEL, till: 0, worker: 0, led: LED || 0, r: 1.7 });
        geo.box(-1.2, 0.91, -0.3, 0.35, 0.93, 0.16, '#1d2024', S.plain); geo.box(0.42, 0.91, -0.3, 0.75, 0.94, 0.16, '#30363c', S.gloss); geo.box(0.47, 0.94, -0.2, 0.7, 0.945, 0.05, '#ff5a4a', S.glow, { e: 120 });
        const GD = [['dairy', 'pasta', 'cereal'], ['bottles', 'cans', 'snacks'], ['cereal', 'jars', 'bread']][i]; K.row(GD[0], -1.15, -0.7, 0.93, -0.12, { sc: 0.8 }); K.row(GD[1], -0.6, -0.15, 0.93, -0.2, { sc: 0.8 }); K.row(GD[2], -0.1, 0.3, 0.93, -0.1, { sc: 0.8 });
        K.at(-0.4, -0.05, Math.PI, () => { K.row(GD[1], -0.55, 0.55, 0.93, -0.12, { sc: 0.8 }); });
        geo.box(-0.3 + 1.16, 0.91, 0.02, -0.3 + 1.2, 1.5, 0.06, '#5b646b', S.metal); K.at(0.88, 0.02, Math.PI, () => { geo.box(-0.2, 1.36, -0.04, 0.2, 1.64, 0, '#16181b', S.gloss); K.card('screen', 0, 1.38, -0.045, 0.36, 0.24, { glow: 0.8 }); });
        geo.box(-1.55, 0, -0.34, -1.4, 1.42, 0.3, WH, S.metal); // מתלה ממתקים בקצה — פונה אל הנכנסים
      });
      K.at(x, 1.58, 0, () => { K.row('candy', -0.32, 0.32, 0.98, -0.06, { sc: 0.8, deep: 0 }); K.row('snacks', -0.32, 0.32, 0.56, -0.06, { sc: 0.9, deep: 0 }); K.row('candy', -0.32, 0.32, 0.18, -0.06, { sc: 0.8, deep: 0 }); for (const y of [0.98, 0.56, 0.18]) geo.box(-0.34, y - 0.03, -0.1, 0.34, y, 0.04, RED, S.gloss); });
      geo.rod([x + 0.3, 0.9, 4.25], [x + 0.3, 2.45, 4.25], 0.03, COL.steel, S.metal, { seg: 6 }); geo.box(x + 0.02, 2.2, 4.22, x + 0.58, 2.76, 4.28, '#ffffff', S.gloss); for (const r of [0, Math.PI]) K.at(x + 0.3, 4.25, r, () => part(K, 'sp_nums', [i * 0.25, 0, i * 0.25 + 0.25, 1], 0, 2.23, -0.035, 0.5, 0.5, 1));
      K.person(x + 0.82, 3.45, { yaw: -Math.PI / 2, kind: 'worker', act: 'serve', ...(i === 2 ? { role: 'pax' } : {}) }); K.light(x, 3.0, 1.5, 0.6);
    };
    [-2.35, -4.55, -6.75].forEach(lane);
    hang(5, -4.55, 1.9, 2.4, 2.95);
    // לקוח בקופה עם עגלה מלאה
    K.person(-3.12, 3.15, { yaw: Math.PI / 2, kind: 'queue', act: 'wait' }); K.at(-3.3, 4.75, 0, () => cart(K, ['cereal', 'bottles']));

    // ---- הגונדולות: שלוש שורות, כל אחת שני גושים עם מעבר ביניהם, וראשי מדפים עם מבצעים
    const gh = [1.72, 1.95, 1.95][lv], sh = { c: WH, k: S.metal, backC: '#cfc9b9', price: RED, h: gh, n: 5, led: LED, topC: ['#cfc8b6', wood, wood][lv] };
    const GN = [[-5.35, [['oil', 'cans', 'pasta', 'jars', 'pasta'], ['cans', 'jars', 'cans', 'pasta', 'cans']], [['paper', 'cleaning', 'cleaning', 'paper', 'cleaning'], ['paper', 'paper', 'cleaning', 'cleaning', 'paper']], 0, 3], [-2.95 + 0.05, [['bottles', 'juice', 'bottles', 'cans', 'coffee'], ['coffee', 'coffee', 'jars', 'mugs', 'coffee']], [['cereal', 'snacks', 'cereal', 'snacks', 'snacks'], ['snacks', 'cereal', 'candy', 'cereal', 'candy']], 1, 2], [2.0, [['snacks', 'candy', 'snacks', 'candy', 'cereal'], ['jars', 'oil', 'jars', 'candy', 'jars']], [['cereal', 'pasta', 'jars', 'cans', 'oil'], ['plates', 'pots', 'mugs', 'motoroil', 'tools']], 1, 7]];
    for (const [gx, A, B] of GN) [[7.95, 0], [12.55, 1]].forEach(([z, k]) => K.at(gx, z, Math.PI / 2, () => K.gondola(3.7, A[k], B[k], { ...sh, endGoods: k ? ['bottles', 'juice', 'bottles', 'cans', 'snacks'] : ['paper', 'cans', 'snacks', 'cereal', 'snacks'] })));
    if (!lv) for (const [gx] of GN) for (const z of [7.95, 12.55]) for (const r of [0, Math.PI]) K.at(gx, z, Math.PI / 2 + r, () => K.row(['parcels', 'paper'], -1.75, 1.7 - (z > 9 ? 1.2 : 0.4), gh + 0.03, -0.3, { sc: 0.85, deep: 0 })); // קרטונים על המדפים
    for (const [i, x, z] of [[0, -4.1, 6.3], [3, -6.6, 6.3], [2, -4.1, 11.2], [1, 3.2, 6.3], [7, 3.2, 11.0]]) hang(i, x, z);
    // ---- משטחי מבצע באמצע השדרה: מארזי מים, קופסאות חטיפים, צידניות וסלי פיקניק
    K.at(-0.5, 7.4, 0, () => {
      geo.box(-0.62, 0, -0.62, 0.62, 0.13, 0.62, '#b98a50', S.slats); K.solid(-0.62, -0.62, 0.62, 0.62, 1.1);
      for (let j = 0; j < 3; j++) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const x = -0.3 + a * 0.6, z = -0.3 + b * 0.6, y = 0.13 + j * 0.31; geo.box(x - 0.28, y, z - 0.28, x + 0.28, y + 0.24, z + 0.28, '#c4e4f4', S.gloss, { aoB: 0.85 }); geo.box(x - 0.283, y + 0.07, z - 0.283, x + 0.283, y + 0.17, z + 0.283, '#2f80c8', S.plain, { aoB: 1 }); if (j === 2) for (let q = 0; q < 6; q++) geo.cyl(x - 0.18 + (q % 3) * 0.18, y + 0.24, z - 0.1 + Math.floor(q / 3) * 0.2, 0.035, 0.05, '#2f80c8', S.gloss, { seg: 5 }); }
      hang(6, 0, 0, 1.7, 2.05);
    });
    K.at(-0.5, 9.7, 0, () => { K.table(1.5, 1.1, null, { c: wood, h: 0.62 }); for (const r of [0, Math.PI]) K.at(0, 0, r, () => { singles(K, 'cooler', -0.68, 0.02, 0.62, -0.42, 1.35); singles(K, 'basket', 0.04, 0.72, 0.62, -0.42, 1.3); }); geo.box(-0.6, 0.62, -0.25, 0.6, 0.95, 0.25, shade(wood, 0.85), S.wood); for (const r of [0, Math.PI]) K.at(0, 0, r, () => { singles(K, ['basket', 'cooler'], -0.6, 0.6, 0.95, -0.12, 1.35); }); });
    K.at(-0.5, 12.3, 0, () => { for (const [x, y, z, c] of [[-0.3, 0, 0, '#d97a12'], [0.3, 0, 0, '#c8321c'], [-0.3, 0.42, 0, '#1c5f9c'], [0.3, 0.42, 0, '#d97a12'], [0, 0.84, 0, '#c8321c']]) { geo.box(x - 0.29, y, z - 0.35, x + 0.29, y + 0.4, z + 0.35, c, S.plain, { aoB: 0.85 }); for (const r of [0, Math.PI]) K.at(0, 0, r, () => K.row('snacks', (r ? -x : x) - 0.27, (r ? -x : x) + 0.27, y + 0.02, -0.36, { sc: 0.95, deep: 0 })); } K.solid(-0.6, -0.36, 0.6, 0.36, 1.2); });

    // ---- קיר המקררים לאורך כל הצד הימני, ומקפיא עמוק נמוך לפניו
    K.left(9.75, () => { K.fridge(9.9, ['dairy', 'yogurt', 'cheese', 'dairy', 'juice', 'eggs', 'cheese', 'bottles', 'juice', 'yogurt'], { h: 2.2, n: 5, d: 0.72, head: '#1c5f9c' }); for (const x of [-3.4, 0, 3.4]) dep(4, x, 2.235, -0.75, 1.35, 0.9); });
    strip(K, -w + 1.4, 9.75, 1.4, 0.7, [0.9, 0.96, 1], 0, 9);

    // ---- ירקות ופירות: מדרגות ארגזים מתחת לסוכך, ושני איים
    const vz = 9.3, vL = 9.4;
    K.right(vz, () => {
      [['veg', 0.5, -1.3], ['fruit', 0.7, -1.0], ['veg', 0.9, -0.7], ['fruit', 1.1, -0.4]].forEach(([g2, y, z], i) => { geo.box(-vL / 2, 0, z, vL / 2, y, z + 0.32, i ? '#8a5f35' : '#7a5230', S.wood); K.row(i % 2 ? ['fruit', 'veg'] : ['veg', 'fruit'], -vL / 2 + 0.04, vL / 2 - 0.04, y - 0.1, z - 0.012, { sc: 1.1, jit: 0, deep: 0 }); void g2; });
      for (const x of [-vL / 2 - 0.04, 0, vL / 2 + 0.04]) geo.box(x - 0.04, 0, -1.34, x + 0.04, 1.25, 0, '#6b4626', S.wood);
      awning(K, -vL / 2 - 0.15, vL / 2 + 0.15, 3.05, -0.05, 2.45, -1.3, G2, '#fbf8ea', 24, 0.2); for (const x of [-vL / 2, 0, vL / 2]) geo.rod([x, 1.2, -1.24], [x, 2.4, -1.26], 0.026, G1, S.gloss, { seg: 5 });
      big(0, 0, 1.62, -0.07, 4.4, glowE); geo.box(-2.26, 1.56, -0.06, 2.26, 2.35, 0, G1, S.wood); for (const x of [-3.4, 3.4]) K.card('ivy', x, 1.5, -0.05, 1.6, 0.9, { ao: 1 });
      K.solid(-vL / 2 - 0.08, -1.34, vL / 2 + 0.08, 0.05, 1.2); strip(K, 0, -1.7, 1.5, 0.85, [1, 0.95, 0.78], vL * 0.9, 0);
    });
    for (const [z, a, b] of [[7.0, 'fruit', 'veg'], [10.6, 'veg', 'fruit']]) K.at(5.0, z, Math.PI / 2, () => {
      geo.box(-1.1, 0, -0.55, 1.1, 0.5, 0.55, '#8a5f35', S.wood); geo.box(-1.1, 0.5, -0.28, 1.1, 0.72, 0.28, '#7a5230', S.wood); for (const r of [0, Math.PI]) K.at(0, 0, r, () => { K.row(a, -1.07, 1.07, 0.4, -0.57, { sc: 1.05, deep: 0, jit: 0 }); K.row(b, -1.07, 1.07, 0.62, -0.3, { sc: 1.05, deep: 0, jit: 0 }); }); K.solid(-1.1, -0.57, 1.1, 0.57, 0.9);
      geo.box(-0.24, 0.72, -0.2, 0.24, 0.92, 0.2, '#8a5f35', S.wood); giftBasket(K, 0, 0.92, 0, 1.45, null); // סל פירות
      K.pendant(0, 0, 2.6, { style: 'dome', color: lv > 1 ? COL.brass : G2, r: 0.34, lr: 1.9, i: 0.95 });
    });
    K.at(5.0, 8.8, Math.PI / 2, () => { geo.cyl(0, 0, 0, 0.17, 0.95, COL.steel, S.metal, { seg: 8, r2: 0.06 }); geo.box(-0.2, 0.95, -0.17, 0.2, 1.02, 0.17, '#e9ecee', S.gloss); geo.box(-0.05, 1.02, 0.1, 0.05, 1.4, 0.15, '#e9ecee', S.gloss); geo.box(-0.18, 1.3, 0.04, 0.18, 1.52, 0.1, '#23262b', S.gloss); geo.box(-0.14, 1.36, 0.03, 0.14, 1.47, 0.04, '#6fe08a', S.glow, { e: 160 }); for (const [x, c] of [[-0.08, '#d8332a'], [0.06, '#f0b81e'], [0.0, '#3f8f3a']]) geo.ball(x, 1.08, x, 0.055, c, S.gloss, { seg: 6, rings: 4 }); K.solid(-0.2, -0.2, 0.2, 0.2, 1); });

    // ---- הקיר האחורי: מעדנייה (מימין) ומאפייה (משמאל)
    const bz = D - 2.3;
    K.back(-4.3, () => { geo.box(-3.9, 1.2, -0.03, 3.9, 3.42, 0, '#fbf7ea', S.tile, { p: 20 }); K.shelf(3.4, ['jars', 'oil', 'wine1', 'jars'], { h: 2.2, n: 4, d: 0.36, c: '#6b2a1c', led: LED }); big(1, 0, 2.52, -0.08, 4.6, glowE); geo.box(-2.36, 2.46, -0.07, 2.36, 3.28, 0, '#5a1f14', S.wood); for (const s of [-1, 1]) { const x0 = s * 2.75; geo.rod([x0 - 0.75, 2.3, -0.3], [x0 + 0.75, 2.3, -0.3], 0.018, COL.chrome, S.chrome, { seg: 5 }); for (let i = 0; i < 6; i++) { const x = x0 - 0.62 + i * 0.25, L = 0.42 + (i % 3) * 0.1; geo.cyl(x, 2.27 - L, -0.3, 0.05, L, ['#8c2f22', '#b5482c', '#7a2418'][i % 3], S.gloss, { seg: 6, r2: 0.04, caps: 'b', aoB: 0.85 }); } geo.box(x0 - 0.8, 0, -0.5, x0 + 0.8, 0.95, 0, '#e9e4d6', S.metal); geo.box(x0 - 0.82, 0.95, -0.53, x0 + 0.82, 1.0, 0, '#c9ced3', S.chrome); } });
    K.at(-4.3, bz, 0, () => { K.at(-1.75, 0, 0, () => K.display(3.4, ['cheese', 'dishes'], { c: '#7a2a1c', sc: 1, h: 1.32, d: 0.85 })); K.at(1.75, 0, 0, () => K.display(3.4, ['dishes', 'cheese'], { c: '#7a2a1c', sc: 1, h: 1.32, d: 0.85 })); geo.box(-3.3, 1.36, -0.18, -0.2, 1.38, 0.3, '#23262b', S.gloss); singles(K, 'chicken', -3.25, -0.25, 1.36, -0.12, 1.05, { ao: 1 }); for (const [x, c] of [[0.8, '#f2c84b'], [1.35, '#e8a83a'], [1.9, '#f7ecc8']]) { geo.cyl(x, 1.36, 0.08, 0.2, 0.13, c, S.gloss, { seg: 12 }); geo.cyl(x, 1.49, 0.08, 0.14, 0.1, shade(c, 0.92), S.gloss, { seg: 10 }); } geo.box(2.5, 1.36, -0.1, 2.9, 1.58, 0.2, '#dfe4e8', S.chrome); geo.cyl(2.7, 1.58, 0.05, 0.19, 0.03, '#c9ced3', S.chrome, { seg: 10 }); });
    K.back(4.3, () => { geo.box(-3.9, 1.2, -0.03, 3.9, 3.42, 0, '#c98a5a', S.brick); K.at(-1.9, 0, 0, () => K.shelf(3.6, ['bread', 'pastry', 'bread', 'bread'], { h: 2.35, n: 4, d: 0.48, c: wood, led: '#ffcf8a' })); big(2, -1.0, 2.55, -0.08, 4.4, glowE); geo.box(-3.26, 2.49, -0.07, 1.26, 3.3, 0, '#5a3416', S.wood);
      K.at(2.0, 0, 0, () => { geo.box(-1.15, 0, -0.95, 1.15, 2.1, 0, '#b8623f', S.brick); geo.box(-1.22, 2.1, -1.0, 1.22, 2.2, 0, '#e6dcc8', S.marble); geo.box(-0.55, 2.2, -0.65, 0.55, H, 0, '#a85a3a', S.brick); geo.box(-0.6, 0.9, -0.98, 0.6, 1.56, -0.9, '#2a1a12'); geo.box(-0.52, 0.95, -0.986, 0.52, 1.44, -0.97, '#ff8a2a', S.glow, { e: 200 }); geo.box(-0.72, 0.82, -1.1, 0.72, 0.9, -0.9, '#d9cbb0', S.marble); K.row('bread', -0.48, 0.48, 0.92, -1.0, { sc: 0.5, deep: 0, tint: '#ffd9a8' }); K.solid(-1.2, -1.02, 1.2, 0, 2.2); K.light(0, -1.6, 1.4, 0.9, [1, 0.6, 0.28]); }); });
    K.at(4.0, bz, 0, () => { K.at(-1.35, 0, 0, () => K.display(3.2, ['pastry', 'cakes'], { c: wood, k: S.wood, sc: 1, h: 1.28, d: 0.85, top: '#e3bd84' })); K.at(1.5, 0, 0, () => { K.counter(2.3, { d: 0.8, h: 1.0, c: wood, top: '#e3bd84', topK: S.wood, accent: YEL, till: 0.7, worker: 0, led: '#ffcf8a', r: 1.6 }); K.crate(0.01, 0.01, 0.01, null); for (const x of [-0.75, -0.1]) { geo.box(x - 0.28, 1.05, -0.25, x + 0.28, 1.17, 0.2, '#c99a5a', S.slats); K.row('bread', x - 0.26, x + 0.26, 1.1, -0.18, { sc: 0.85 }); } }); });
    K.person(3.2, bz + 0.95, { kind: 'worker', act: 'serve', role: 'pax' }); // האופה
    strip(K, 0, D - 0.9, 1.8, 0.8, [1, 0.93, 0.78], 15, 0); strip(K, 0, bz - 0.9, 1.8, 0.85, [1, 0.93, 0.78], 15, 0);
    for (let i = 0; i < 8; i++) { const x = -7.1 + i * 2.03; if (Math.abs(x) > 0.6) K.pendant(x, bz, 2.45, { style: 'cone', color: x < 0 ? '#7a2a1c' : wood, r: 0.2, lr: 1.4, i: 0.6 }); }

    // ---- ליד הכניסה: שורת עגלות, שקי אורז, תבניות ביצים וציוד לרכב
    K.at(5.05, 1.5, 0, () => { for (let i = 0; i < 6; i++) K.at(0, 0.3 + i * 0.32, 0, () => cart(K, null, false)); K.solid(-0.42, -0.25, 0.42, 2.5, 0.9); for (const s of [-1, 1]) { geo.rod([s * 0.4, 0.5, -0.3], [s * 0.4, 0.5, 2.4], 0.022, YEL, S.gloss, { seg: 4 }); for (const z of [-0.3, 2.4]) geo.rod([s * 0.4, 0, z], [s * 0.4, 0.5, z], 0.022, YEL, S.gloss, { seg: 4 }); } });
    // שטיח "ברוכים הבאים" על הרצפה, ודוכן פרחים ליד השדרה
    { const uv = K.labels.uv('welcome'); if (uv) geo.quad([1.35, 0.012, 3.25], [-1.35, 0.012, 3.25], [-1.35, 0.012, 3.83], [1.35, 0.012, 3.83], [0, 1, 0], '#ffffff', S.sign, 1, { uv, e: 60 }); }
    K.at(2.3, 4.75, 0, () => { for (const [y, z, n] of [[0.32, -0.42, 'blooms'], [0.62, -0.08, 'flowers'], [0.92, 0.26, 'blooms']]) { geo.box(-0.95, 0, z, 0.95, y, z + 0.34, '#4f7a44', S.wood); K.row(n, -0.92, 0.92, y, z + 0.08, { sc: 1.15, jit: 0 }); } K.at(0, 0.6, Math.PI, () => { geo.box(-0.95, 0, -0.02, 0.95, 1.2, 0, '#3f6a38', S.wood); K.row('flowers', -0.92, 0.92, 0.95, -0.14, { sc: 1.1, jit: 0 }); }); K.solid(-0.97, -0.44, 0.97, 0.62, 1.2); K.light(0, -0.5, 1.4, 0.6); });
    K.right(2.2, () => { K.shelf(3.2, ['motoroil', 'parts', '@repairkit', 'tools'], { ...sh, h: 1.95, n: 4, d: 0.42 }); dep(7, 0, 2.12, -0.1, 2.2, glowE); geo.box(-1.14, 2.08, -0.09, 1.14, 2.56, 0, '#33414d', S.gloss); }); // ערכות תיקון ושמנים
    for (let i = 0; i < 3; i++) { const z = 4.15; const x = 5.9 + i * 0.52; geo.box(x - 0.2, 0, z - 0.13, x + 0.2, 0.5, z + 0.13, '#d2352b', S.gloss); geo.box(x - 0.12, 0.5, z - 0.03, x + 0.08, 0.56, z + 0.03, '#8c1f18', S.gloss); geo.cyl(x + 0.13, 0.5, z, 0.035, 0.09, '#23262b', S.gloss, { seg: 6 }); } K.solid(5.65, 4.0, 7.2, 4.3, 0.6); // מיכלי דלק 10 ליטר
    K.at(-0.5, 5.35, 0, () => { K.table(1.7, 0.95, null, { c: '#8a5f35', h: 0.5 }); for (const r of [0, Math.PI]) K.at(0, 0, r, () => { singles(K, 'rice', -0.8, 0.02, 0.5, -0.36, 1.4); K.row('eggs', 0.08, 0.82, 0.5, -0.36, { sc: 1 }); }); geo.box(-0.8, 0.5, -0.12, 0.8, 0.78, 0.12, '#7a5230', S.wood); for (const r of [0, Math.PI]) K.at(0, 0, r, () => K.row(['pasta', 'cereal'], -0.78, 0.78, 0.78, -0.08, { sc: 0.9, deep: 0 })); });
    { const q = K.labels.ratio(o.logo); K.back(0, () => { const lw = 3.0; void lw; }); K.at(0, 5.35, 0, () => { const lw = 3.4, h = lw / q; geo.box(-lw / 2 - 0.08, 3.22, -0.05, lw / 2 + 0.08, 3.38 + h, 0.05, G1, S.gloss); K.sign(o.logo, 0, 3.3, -0.06, lw, h, [0.6, 0.9, 1][lv]); K.at(0, 0.06, Math.PI, () => K.sign(o.logo, 0, 3.3, 0, lw, h, [0.6, 0.9, 1][lv])); for (const s of [-1.3, 1.3]) geo.rod([s, 3.36 + h, 0], [s, H, 0], 0.014, '#5b646b', S.plain, { seg: 3 }); if (lv) for (const y of [3.2, 3.4 + h]) geo.rod([-lw / 2 - 0.1, y, -0.06], [lw / 2 + 0.1, y, -0.06], 0.02, YEL, S.glow, { seg: 4, e: 230 }); }); }

    // ---- תאורה: פסי אור ארוכים מעל כל מעבר
    for (const x of [-6.75, -4.1, -0.5, 3.35, 6.3]) for (let z = 1.9; z < D - 3; z += 3.1) K.lampPanel(x, z, 0.24, lv ? 2.7 : 1.9, { r: 2.1, i: 0.66 + lv * 0.08, c: [1, 0.95, 0.84], color: '#fff8ea' });
    // ---- רמה 1: עציצים וצמחייה על הגונדולות, רמה 2: קופות עצמיות ואי טבע מואר
    if (lv) { for (const [x, z] of [[1.45, 0.7], [-1.45, 0.7], [7.9, 14.6], [-7.9, 15.4]]) K.at(x, z, 0, () => K.plant({ kind: 'bush', s: 1.15, pot: G2 })); for (const [gx] of GN) for (const z of [7.95, 12.55]) for (const dz of [-1.1, 0, 1.1]) K.leafCard('leaf', gx, gh + 0.02, z + dz, 0.62, 0.42, Math.PI / 2); K.back(0, () => K.card('ivy', 0, 1.2, -0.06, 0.9, 2.1)); }
    if (lv > 1) {
      for (const x of [2.15, 2.95, 3.75]) K.at(x, 2.55, 0, () => { geo.box(-0.27, 0, -0.2, 0.27, 0.9, 0.22, G1, S.gloss); geo.box(-0.275, 0.62, -0.205, 0.275, 0.72, 0.225, YEL, S.gloss); geo.box(-0.27, 0.9, -0.24, 0.27, 0.95, 0.24, '#23262b', S.gloss); geo.box(-0.03, 0.95, 0.1, 0.03, 1.3, 0.15, '#5b646b', S.metal); geo.box(-0.24, 1.22, 0.06, 0.24, 1.62, 0.1, '#16181b', S.gloss); K.card('screen', 0, 1.25, 0.05, 0.42, 0.33, { glow: 1 }); geo.box(-0.2, 0.95, -0.14, 0.12, 0.96, 0.04, '#7fe0ff', S.glow, { e: 160 }); geo.rod([0.24, 0.9, 0.18], [0.24, 1.95, 0.18], 0.018, COL.steel, S.metal, { seg: 4 }); geo.ball(0.24, 1.99, 0.18, 0.07, '#5fe08a', S.lamp, { seg: 6, rings: 4 }); K.solid(-0.28, -0.24, 0.28, 0.24, 1.5); K.light(0, -0.4, 0.9, 0.5, [0.8, 0.95, 1]); });
      part(K, 'sp_nums', [0.75, 0, 1, 1], 2.95, 2.2, 2.7, 0.6, 0.6, 1); geo.rod([2.95, 2.8, 2.72], [2.95, H, 2.72], 0.012, '#5b646b', S.plain, { seg: 3 });
      K.at(-0.5, 14.35, 0, () => { geo.cyl(0, 0, 0, 0.85, 0.55, wood, S.slats, { seg: 16 }); geo.cyl(0, 0.55, 0, 0.9, 0.06, '#e3bd84', S.wood, { seg: 16 }); for (let i = 0; i < 4; i++) K.at(0, 0, i * Math.PI / 2, () => K.row(['jars', 'wine1', 'jars', 'oil'][i], -0.5, 0.5, 0.61, -0.62, { sc: 0.95 })); K.plant({ kind: 'tree', s: 1.05, pot: G2, solid: 0 }); K.solid(-0.75, -0.75, 0.75, 0.75, 1); });
      { const y = 3.72; geo.torus(-0.5, y, 14.35, 1.25, 0.05, '#ffe6a8', S.glow, { seg: 20, tube: 4, e: 255 }); for (let i = 0; i < 3; i++) geo.rod([-0.5 + Math.cos(i * 2.1) * 1.25, y, 14.35 + Math.sin(i * 2.1) * 1.25], [-0.5, H, 14.35], 0.01, '#5b646b', S.plain, { seg: 3 }); K.light(-0.5, 14.35, 2.4, 0.9, [1, 0.88, 0.62]); }
    }
    // ---- אנשים: סדרן שממלא מדף, לקוחות בין המחלקות
    K.person(-1.82, 8.4, { yaw: -Math.PI / 2, act: 'stock', kind: 'worker', role: 'pax' }); K.at(-1.75, 9.35, 0.2, () => { carton3(K, 0, 0, 0, 0.5, 0.36, 0.42); carton3(K, 0.02, 0.36, 0, 0.42, 0.3, 0.36, '#b98a50'); K.solid(-0.25, -0.21, 0.25, 0.21, 0.6); });
    K.person(5.75, 9.3, { yaw: Math.PI / 2, act: 'browse' }); K.at(5.95, 8.15, -0.4, () => cart(K, ['bread', 'dairy']));
    K.person(1.05, 7.7, { yaw: Math.PI / 2, act: 'browse', kind: 'kid', role: 'kid' }); K.person(-3.6, bz - 1.0, { yaw: Math.PI, kind: 'kid', role: 'kid', act: 'browse' });
  },
};
