// בוקסליין מבפנים: אולם מטענים עם מטוס חתוך לאורכו שעומד על ציר ומתנדנד, מאזניים, מחסן חיות וצמחים עם תוכי, ומשרד לוחות.
// המטרה: חמישה ארגזים במשקלים שונים. לוקחים ארגז, מניחים בקדמת הבטן, באמצע או בזנב — והמטוס נוטה באמת. מאוזן? הדלת נסגרת ומקבלים שכר.
import { m } from './kit_mat.js';
import { PI, C, drum, disc, belt, txt, fill, hider, ease, clamp, lerp, line } from './make_parts.js';

const NAVY = m('flat', '#164f89', { gloss: 0.4 }), ORG = m('flat', '#f07a24', { gloss: 0.4 }), HULL = m('flat', '#f2f4f6', { gloss: 0.75 }), INN = m('panel', '#b9c4cc'), RIB = m('metal', '#8b98a3', { gloss: 0.4 }), WOOD = m('wood', '#cfa06a'), YEL = m('flat', '#f5c518', { gloss: 0.3 }), GLA = m('flat', '#24435e', { gloss: 0.95 });
const AX = -3.2, AZ = -16.4, AY = 1.75; // ציר המטוס; האף אל ‎+x
const BAY = [['האף', 2.9], ['האמצע', 0], ['הזנב', -2.9]], KG = [['פטיפונים', 40, '#c8372d'], ['עציצים', 20, '#4f8a45'], ['ספרים', 50, '#8a5fb0'], ['כדורי צמר', 10, '#f0a8c0'], ['ברגים', 60, '#6d7a86']], CX = (i) => 5.2 + (i % 3) * 1.55, CZ = (i) => -9.4 - Math.floor(i / 3) * 1.6;

/** גוף המטוס: חצי גליל אחורי פתוח אל הצופה (‎+z), אף, זנב, כנף ומנוע */
function plane(g) {
  const R = 1.55, n = 14, seg = (x0, x1, r0, r1, a0 = -PI * 0.42, a1 = PI * 0.62) => { for (let i = 0; i < n; i++) { const a = lerp(a0, a1, i / n) + PI, b = lerp(a0, a1, (i + 1) / n) + PI, p = (x, r, q) => [x, Math.sin(q) * -r + 0.35, Math.cos(q) * r]; for (const [mt, s, k] of [[HULL, 1, 1], [INN, -1, 0.955]]) { const A = p(x0, r0 * k, a), B = p(x1, r1 * k, a), D = p(x1, r1 * k, b), E = p(x0, r0 * k, b), ny = -Math.sin((a + b) / 2) * s, nz = Math.cos((a + b) / 2) * s; if (s > 0) g.quad(A, B, D, E, [0, ny, nz], mt, [[0, 0], [1, 0], [1, 0.3], [0, 0.3]]); else g.quad(E, D, B, A, [0, ny, nz], mt, [[0, 0], [1, 0], [1, 0.3], [0, 0.3]]); } } };
  for (let i = 0; i < 5; i++) seg(-4.4 + i * 1.76, -2.64 + i * 1.76, R, R); for (let i = 0; i < 6; i++) { const x = -4.4 + i * 1.76; for (let k = 0; k < 10; k++) { const a = lerp(-PI * 0.42, PI * 0.62, k / 10) + PI, b = lerp(-PI * 0.42, PI * 0.62, (k + 1) / 10) + PI; g.rod([x, -Math.sin(a) * 1.46 + 0.35, Math.cos(a) * 1.46], [x, -Math.sin(b) * 1.46 + 0.35, Math.cos(b) * 1.46], 0.045, RIB, 5); } }
  // רצפת הבטן עם גלגיליות, ופס כתום
  g.box(0, -0.62, -0.1, 8.9, 0.12, 2.2, RIB, { bottom: true }); for (let i = 0; i < 26; i++) drum(g, -4.2 + i * 0.336, -0.49, -0.1, 0.035, 1.9, 'z', C.steel, C.steel, 6); g.box(0, -0.86, -0.4, 8.8, 0.25, 1.5, HULL, { bottom: true });
  // אף וזנב מלאים
  for (let i = 0; i < 5; i++) { const r0 = R * Math.cos(i * 0.3), r1 = R * Math.cos((i + 1) * 0.3), x0 = 4.4 + Math.sin(i * 0.3) * 2.0, x1 = 4.4 + Math.sin((i + 1) * 0.3) * 2.0; seg(x0, x1, r0, r1, -PI, PI); } g.box(5.55, 0.75, 0, 0.5, 0.34, 1.5, GLA, { bev: 0.1, bottom: true }); disc(g, 4.4, 0.35, 0, 1.5, 'x', -1, INN, 24);
  for (let i = 0; i < 4; i++) { const r0 = R * (1 - i * 0.2), r1 = R * (0.8 - i * 0.2); for (let k = 0; k < n; k++) { const a = (k / n) * 2 * PI, b = ((k + 1) / n) * 2 * PI, x0 = -4.4 - i * 0.8, x1 = x0 - 0.8, l0 = 0.35 + i * 0.16, l1 = l0 + 0.16; g.quad([x1, Math.sin(a) * r1 + l1, Math.cos(a) * r1], [x0, Math.sin(a) * r0 + l0, Math.cos(a) * r0], [x0, Math.sin(b) * r0 + l0, Math.cos(b) * r0], [x1, Math.sin(b) * r1 + l1, Math.cos(b) * r1], [0, Math.sin((a + b) / 2), Math.cos((a + b) / 2)], HULL, [[0, 0], [0.8, 0], [0.8, 0.5], [0, 0.5]]); } } disc(g, -4.4, 0.35, 0, 1.5, 'x', 1, INN, 24);
  g.box(-7.0, 1.0, 0, 1.3, 2.3, 0.14, NAVY, { bev: 0.05 }); g.box(-7.3, 1.1, 0, 1.0, 0.1, 4.2, HULL, { bottom: true, bev: 0.03 }); g.box(-7.0, 2.1, 0.08, 0.7, 0.7, 0.01, ORG);
  g.box(0.2, -0.3, -3.6, 2.0, 0.16, 4.6, HULL, { bottom: true, bev: 0.05 }); drum(g, 0.9, -0.8, -3.6, 0.5, 1.9, 'x', NAVY, C.dark, 20); disc(g, 1.86, -0.8, -3.6, 0.42, 'x', 1, C.steel, 18);
}
const crate = (g, i) => { const [, kg, c] = KG[i], s = 0.62 + kg / 170; g.box(0, 0, 0, s * 1.15, s, s, WOOD, { bev: 0.015, bottom: true }); for (const q of [-1, 1]) { g.box(q * s * 0.52, 0, s * 0.505, 0.09, s, 0.02, m('wood', '#a87643')); g.box(0, q > 0 ? s - 0.1 : 0, s * 0.507, s * 1.15, 0.1, 0.02, m('wood', '#a87643'), { bottom: true }); } g.box(0, s * 0.26, s * 0.515, s * 0.66, s * 0.48, 0.012, m('flat', c), { bottom: true }); };

function hall(K, R, place) {
  const G = K.G;
  // עמוד הציר, משענות, וסרגל האיזון
  K.put([AX, AZ, 0], 1.6, 1.8, 1.0, (g) => { g.box(0, 0, 0, 2.0, 0.24, 2.2, YEL, { bev: 0.04 }); for (const s of [-1, 1]) g.quad([-0.7, 0.24, s * 0.5], [0.7, 0.24, s * 0.5], [0.14, 0.92, s * 0.5], [-0.14, 0.92, s * 0.5], [0, 0, s], NAVY, [[0, 0], [1.4, 0], [0.8, 0.7], [0.5, 0.7]]); drum(g, 0, 0.86, 0, 0.14, 1.3, 'z', C.steel, ORG, 16); });
  K.solid(AX, AZ - 0.2, 12.4, 2.6, 0, 2.2, { noShadow: true }); G.at(0, 0, 0, 0); G.flat(AX - 6.6, AZ - 2.0, AX + 6.6, AZ + 2.0, 0.004, m('concrete', '#5b6067'), true);
  K.prop('plane', [AX, AZ, 0], plane, { y: AY }); K.prop('hatch', [AX, AZ, 0], (g) => { g.box(0, -0.5, 1.02, 8.7, 2.1, 0.05, HULL, { bottom: true }); g.box(0, 0.35, 1.05, 8.7, 0.28, 0.012, ORG); for (let i = 0; i < 6; i++) g.box(-3.7 + i * 1.48, 0.8, 1.05, 0.34, 0.42, 0.012, GLA); }, { y: AY });
  K.sign({ x: AX, z: AZ + 2.25, y: 0.012, w: 11.6, h: 0.5, yaw: 0, flat: true, key: 'ac-axis', px: 900, draw: (g, w, h) => { fill(g, w, h, '#f5c518'); txt(g, 'הזנב', w * 0.25, h / 2, h * 0.7, '#17181c'); txt(g, 'האמצע', w * 0.5, h / 2, h * 0.7, '#17181c'); txt(g, 'האף', w * 0.75, h / 2, h * 0.7, '#17181c'); } });
  KG.forEach((_, i) => K.prop('crate' + i, [CX(i), CZ(i), 0], (g) => crate(g, i)));
  KG.forEach(([n, kg], i) => K.sign({ x: CX(i), z: CZ(i) + 0.75, y: 0.006, w: 1.1, h: 0.36, yaw: 0, flat: true, text: `${n} · ${kg}`, bg: '#164f89' }));
  line(K, 4.3, -12.0, 9.4, -11.9); line(K, 4.3, -8.4, 9.4, -8.3);
  // מד האיזון הגדול: פלס עם בועה
  K.tv([AX, -21.86, PI], { w: 7.4, h: 1.5, y: 4.15, id: 'balTv', fps: 8, draw: (g, w, h, t, Q) => { fill(g, w, h, '#0b2440'); const S = Q && Q.ac, b = S ? S.tilt / 0.16 : 0, k = S ? S.load() : 0; g.fillStyle = '#143a63'; g.beginPath(); g.roundRect(w * 0.06, h * 0.3, w * 0.88, h * 0.32, h * 0.16); g.fill(); g.fillStyle = 'rgba(46,204,113,.45)'; g.fillRect(w * 0.44, h * 0.3, w * 0.12, h * 0.32); g.fillStyle = Math.abs(b) < 0.13 ? '#2ecc71' : '#f07a24'; g.beginPath(); g.arc(w * (0.5 - clamp(b, -1, 1) * 0.4), h * 0.46, h * 0.13, 0, 7); g.fill(); txt(g, 'האף', w * 0.9, h * 0.13, h * 0.13, '#fff'); txt(g, 'הזנב', w * 0.1, h * 0.13, h * 0.13, '#fff'); txt(g, S && S.done ? 'מאוזן! מוכן להמראה' : `עלו ${k} מתוך 5`, w / 2, h * 0.83, h * 0.17, '#ffd34d'); } });
  // מאזניים, מלגזה, מדפים, רשתות ומסוע
  K.put([2.2, -4.4, 0], 1.7, 1.4, 0.05, (g) => { g.box(0, 0, 0, 1.6, 0.03, 1.3, C.steel, { bev: 0.01 }); g.box(0, 0.03, 0, 1.4, 0.008, 1.1, C.rubber); }, { noCol: true }); K.put([3.25, -4.4, -PI / 2], 0.4, 0.3, 1.5, (g) => { g.box(0, 0, 0, 0.12, 1.1, 0.12, C.steel); g.box(0, 1.05, 0, 0.6, 0.4, 0.12, C.dark, { bev: 0.02 }); });
  K.tv([3.17, -4.4, -PI / 2], { w: 0.5, h: 0.28, y: 1.08, id: 'scale', fps: 2, draw: (g, w, h, t, Q) => { fill(g, w, h, '#06130b'); const S = Q && Q.ac; txt(g, S && S.held >= 0 ? `${KG[S.held][1]}.0` : S && S.me ? '72.4' : '0.0', w / 2, h * 0.55, h * 0.72, '#6dff9a', 'center', 900); } });
  K.put([-9.8, -5.2, 0.5], 1.4, 3.2, 2.1, (g) => { g.box(0, 0.25, 0.3, 1.15, 0.7, 1.7, ORG, { bev: 0.08 }); g.box(0, 0.95, 0.85, 1.05, 0.35, 0.55, C.dark, { bev: 0.06 }); for (const x of [-0.5, 0.5]) for (const z of [-0.35, 0.95]) g.box(x, 0.95, z, 0.06, 1.15, 0.06, C.dark); g.box(0, 2.08, 0.3, 1.15, 0.06, 1.5, ORG, { bottom: true }); for (const x of [-0.3, 0.3]) { g.box(x, 0.05, -0.7, 0.08, 2.2, 0.1, C.steel); g.box(x, 0.08, -1.35, 0.13, 0.05, 1.2, C.steel, { bottom: true }); } g.box(0, 0.7, 0.35, 0.5, 0.12, 0.5, C.black, { bev: 0.04 }); for (const x of [-0.52, 0.52]) for (const z of [-0.3, 0.85]) drum(g, x, 0.26, z, 0.26, 0.2, 'x', C.rubber, YEL, 16); });
  for (const x of [-9.2, -6.0]) K.rackShelf([x, -21.3, PI], { w: 3.0, d: 0.9, h: 2.9, n: 4, color: '#f07a24' });
  K.put([4.2, -20.6, 0], 9.6, 1.0, 1.0, (g) => belt(g, 9.6, 0.75, 0.75, NAVY)); for (let i = 0; i < 5; i++) K.prop('par' + i, [4.2, -20.6, 0], (g) => { const c = ['#d8b48a', '#c7986a', '#e4d6b8'][i % 3], w = 0.4 + (i % 3) * 0.12; g.box(0, 0, 0, w, 0.24 + (i % 2) * 0.14, 0.42, m('paper', c), { bev: 0.012 }); g.box(0, 0, 0, 0.07, 0.245 + (i % 2) * 0.14, 0.425, i % 2 ? ORG : NAVY); }, { y: 0.75 });
  G.at(0, 0, 0, 0); for (let x = -9; x <= 9; x += 4.5) { G.box(x, 6.3, -11, 0.2, 0.3, 21.6, NAVY, { bottom: true }); }
  K.sign({ x: 5.6, z: -21.86, y: 2.4, w: 6.2, h: 1.3, yaw: PI, key: 'ac-logo', px: 760, draw: (g, w, h) => { fill(g, w, h, '#164f89'); g.fillStyle = '#fff'; g.beginPath(); g.arc(w - h * 0.62, h / 2, h * 0.46, 0, 7); g.fill(); place.logo(g, w - h * 1.05, h * 0.08, h * 0.86, h * 0.84); txt(g, 'קופסה קטנה, שמיים גדולים', (w - h) / 2, h * 0.53, h * 0.38, '#fff', 'center', 900, (w - h * 1.2) * 0.95); } });
}
function live(K) {
  // מחלקת "עם הרגליים למעלה": תוכי, עציצים, צב, ומזרן לכלב
  K.put([15.0, -7.6, 0], 1.0, 1.0, 1.9, (g) => { g.cyl(0, 0, 0, 0.34, 0.3, 0.05, C.brass, 18); g.cyl(0, 0.05, 0, 0.03, 0.03, 0.85, C.brass, 8); g.cyl(0, 0.9, 0, 0.42, 0.42, 0.05, C.brass, 20, { bottom: true }); for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI; g.rod([Math.cos(a) * 0.4, 0.94, Math.sin(a) * 0.4], [Math.cos(a) * 0.4, 1.6, Math.sin(a) * 0.4], 0.009, C.brass, 4); g.rod([Math.cos(a) * 0.4, 1.6, Math.sin(a) * 0.4], [0, 1.92, 0], 0.009, C.brass, 4); } g.rod([-0.3, 1.2, 0], [0.3, 1.2, 0], 0.016, C.oak, 6); });
  K.prop('parrot', [15.0, -7.6, 0], (g) => { const r = m('flat', '#e2392c', { gloss: 0.3 }), b = m('flat', '#2f6fd0', { gloss: 0.3 }), y = m('flat', '#f5c518', { gloss: 0.3 }); g.ball(0, 0.16, 0, 0.085, 0.13, 0.085, r, 12, 8); g.ball(0, 0.32, 0.015, 0.068, 0.068, 0.068, r, 12, 8); g.ball(0, 0.31, 0.085, 0.024, 0.036, 0.034, C.black, 8, 6); for (const s of [-1, 1]) { g.ball(s * 0.078, 0.16, -0.015, 0.024, 0.11, 0.06, b, 8, 6); g.ball(s * 0.045, 0.34, 0.052, 0.012, 0.014, 0.01, C.white, 6, 4); } g.rod([0, 0.08, -0.05], [0, -0.17, -0.12], 0.024, y, 6); }, { y: 1.215 });
  for (const [x, z, s] of [[12.1, -2.0, 1.4], [12.0, -3.3, 1.1], [12.1, -4.5, 1.6], [17.2, -1.6, 1.3]]) K.plant([x, z, 0], { s, n: 16, pot: ['#c8372d', '#f07a24', '#164f89', '#e7e2d8'][Math.round(s * 10) % 4] });
  K.put([17.0, -5.0, -PI / 2], 1.8, 1.0, 0.75, (g) => { g.box(0, 0, 0, 1.8, 0.35, 1.0, C.oak, { bev: 0.02 }); g.box(0, 0.35, 0, 1.7, 0.02, 0.9, m('grass', '#7fae52')); g.box(0.5, 0.37, 0.1, 0.4, 0.05, 0.3, m('flat', '#5fb8dc', { gloss: 0.8 })); for (const s of [-1, 1]) { g.box(s * 0.88, 0.35, 0, 0.03, 0.35, 0.98, C.oak); g.box(0, 0.35, s * 0.48, 1.76, 0.35, 0.03, C.oak); } });
  K.prop('turtle', [17.0, -5.3, 0], (g) => { g.ball(0, 0.09, 0, 0.17, 0.12, 0.2, m('flat', '#6a7f3a', { gloss: 0.3 }), 12, 7); g.ball(0, 0.1, -0.23, 0.05, 0.05, 0.07, m('flat', '#9fb465'), 8, 5); for (const a of [-1, 1]) for (const b of [-1, 1]) g.ball(a * 0.14, 0.03, b * 0.12, 0.05, 0.035, 0.05, m('flat', '#9fb465'), 7, 4); }, { y: 0.37 });
  K.sign({ x: 14.6, z: -9.86, y: 2.1, w: 4.2, h: 0.62, yaw: PI, text: 'מטענים שמסתכלים עליך חזרה', bg: '#4f8a45' }); K.bench([14.4, -0.7, 0], { n: 3, color: '#f07a24' });
}

export default (place) => ({
  id: place.id, style: 'garage',
  storeys: [{ id: 'g', y: 0, h: 6.8, rooms: [
    { id: 'hall', name: 'אולם המטענים', r: [-11.4, -22, 11, 0], h: 6.8, floor: m('epoxy', '#aab4bb'), wall: m('panel', '#dfe7ec'), dado: m('panel', '#164f89'), dadoH: 1.6, rail: ORG, base: null, ceil: m('metal', '#7d8b96'), lamps: [-7.5, -1, 6].flatMap((x) => [-4, -10.5, -17].map((z) => ({ x, z, w: 1.0, d: 1.0, y: 6.0, round: true, power: 2.4, range: 8.5 }))), windows: [{ side: 's', n: 4, w: 3.2, y0: 3.6, y1: 5.6 }, { side: 'w', a: 3, b: 9, y0: 3.2, y1: 5.2 }] },
    { id: 'live', name: 'צמחים וחיות', r: [11, -10, 18, 0], h: 3.4, floor: m('vinyl', '#cfdcc4'), wall: m('plaster', '#e8f1dc'), dado: m('flat', '#4f8a45'), dadoH: 1.0, ceil: m('panel', '#f6f8f0'), lamps: 'strip', windows: [{ side: 's', n: 2, w: 2.2 }] },
  ], doors: [{ at: [0, 0], w: 3.4, h: 3.2, kind: 'slide' }, { at: [11, -6.2], w: 1.9, h: 2.6, kind: 'open' }] }],
  furnish: { hall: (K, R) => hall(K, R, place), live },
  people: [
    { id: 'chief', role: 'officer', v: 4, room: 'hall', at: [AX + 4.6, AZ + 3.6, PI], name: 'אלחנן, אחראי העמסה', title: 'מאזן מטוסים וגם ויכוחים', lines: ['מטוס זה כמו נדנדה. רק שבנדנדה הזאת יש ברגים.', 'כבד באמצע, קל בקצוות. ככה אני אורז גם מזוודה.', 'פעם שמנו הכול בזנב. המטוס המריא לפני הטייס.'] },
    { id: 'fork', role: 'worker', v: 9, room: 'hall', roam: [[-6.6, -8.6, 0], [1.0, -7.4, PI / 2], [-8.4, -11.6, 0]], wait: [5, 10], name: 'שלוימי מהמלגזה', lines: ['המלגזה בהפסקה. היא הרימה הרבה הבוקר.'] },
    { id: 'desk', role: 'clerk', v: 9, room: 'hall', at: [4.4, -4.4, -PI / 2], name: 'נתי מהמשקל', lines: ['כל דבר שוקל משהו. חוץ מהבטחות.'] },
    { id: 'vet', role: 'doctor', v: 3, room: 'live', at: [13.6, -5.4, PI / 2], name: 'ד״ר חייקין', lines: ['התוכי טס במחלקה ראשונה. הוא התעקש.', 'הצב ביקש משלוח מהיר. הסברתי לו שזה המהיר.'] },
  ],
  actions: [
    ...KG.map(([n, kg], i) => ({ id: 'take' + i, room: 'hall', at: [CX(i), CZ(i) + 1.05], r: 1.15, when: (R) => R.ac && R.ac.at[i] === null && R.ac.held < 0 && !R.ac.busy, text: `להרים את ארגז ה${n}`, sub: `${kg} ק״ג`, run: (R) => R.ac.take(i) })),
    ...BAY.map(([n, x], b) => ({ id: 'bay' + b, room: 'hall', at: [AX + x, AZ + 2.7], r: 1.45, first: true, when: (R) => R.ac && !R.ac.busy && !R.ac.done && (R.ac.held >= 0 || R.ac.top(b) >= 0), text: (R) => (R.ac.held >= 0 ? `להעמיס — ${n}` : `להוריד ארגז מ${n}`), sub: (R) => (R.ac.held >= 0 ? `${KG[R.ac.held][0]}, ${KG[R.ac.held][1]} ק״ג` : (KG[R.ac.top(b)] || [''])[0]), run: (R) => (R.ac.held >= 0 ? R.ac.put(b) : R.ac.back(b)) })),
    { id: 'weigh', room: 'hall', at: [2.2, -4.4], r: 1.0, text: 'להישקל', run: (R) => { R.ac.me = true; R.redraw('scale'); R.sfx('ding'); R.after(6, () => { R.ac.me = false; }); R.say('desk', '72.4. בלי המפתחות — 72. בלי הדאגות — 60.'); } },
    { id: 'polly', room: 'live', at: [15.0, -6.1], r: 1.4, text: 'לדבר עם התוכי', run: (R) => { R.ac.hop = 1.6; R.sfx('chirp', { volume: 0.7 }); R.mem.polly = (R.mem.polly || 0) + 1; R.toast('התוכי: ' + ['"שלום! שלום! איפה הטייס?"', '"לא זזים בפקק! לא זזים בפקק!"', '"זאב! הקומקום רותח!" — מאיפה הוא מכיר את זאב?'][R.mem.polly % 3], 'talk', 4200); } },
    { id: 'turtle', room: 'live', at: [15.9, -4.9], r: 1.3, text: 'לתת לצב חסה', run: (R) => { R.sfx('pop', { volume: 0.3 }); R.ac.tur = 6; return 'הצב רץ אל החסה. עוד עשר דקות הוא מגיע'; } },
  ],
  start(R) {
    const hide = hider(R), P = R.props, S = (R.ac = { at: [null, null, null, null, null], held: -1, tilt: 0, v: 0, busy: false, done: false, hatch: 1, hop: 0, tur: 0, me: false, an: null, hide }); hide('hatch', true);
    S.home = (i) => { P['crate' + i].position.set(CX(i), 0, CZ(i)); P['crate' + i].rotation.set(0, 0, 0); }; KG.forEach((_, i) => S.home(i));
    S.load = () => S.at.filter((q) => q !== null).length; S.sum = () => S.at.reduce((a, b, i) => a + (b === null ? 0 : KG[i][1] * (1 - b)), 0); S.top = (b) => { for (let i = 4; i >= 0; i--) if (S.at[i] === b) return i; return -1; };
    S.spot = (i) => { const b = S.at[i], L = S.at.map((q, k) => (q === b ? k : -1)).filter((k) => k >= 0), n = L.indexOf(i); return [BAY[b][1] + (n % 2 ? 0.56 : -0.5), -0.45 + (n > 1 ? 0.92 : 0), -0.1]; };
    S.take = (i) => { S.held = i; R.carry('crate' + i); R.sfx('place', { volume: 0.4 }); R.redraw('scale'); };
    S.put = (b) => { const i = S.held; S.held = -1; R.carry(null); S.at[i] = b; R.sfx('clank', { volume: 0.5 }); R.redraw('scale'); const n = S.load(), t = S.sum(); if (n === 5) { S.busy = true; R.after(1.7, () => { S.busy = false; if (Math.abs(t) <= 10) S.win(); else R.say('chief', t > 0 ? 'חמישה בפנים, אבל האף שוקע. תעביר משהו אחורה.' : 'חמישה בפנים, אבל הזנב כבד. תעביר משהו קדימה.', 5); }); } };
    S.back = (b) => { const i = S.top(b); S.at[i] = null; S.take(i); };
    S.win = () => { S.done = true; const day = (R.ctx.clock && R.ctx.clock.day) || 1, paid = R.mem.day !== day; R.mem.day = day; R.mem.flights = (R.mem.flights || 0) + 1; hide('hatch', false); S.hatch = 0; R.sfx('reel', { volume: 0.4 }); R.after(1.3, () => R.sfx('takeoff', { volume: 0.35 })); if (paid) R.earn(120, 'cargo'); R.emit('cargo:balanced', { flights: R.mem.flights }); R.shot({ x: AX + 5.8, y: 3.4, z: AZ + 7.4, fov: 58 }, { x: AX, y: 1.9, z: AZ }, 4, () => { R.say('chief', paid ? 'מאוזן כמו סבא על כיסא נדנדה! 120 שקל.' : 'שוב מאוזן! השכר — פעם ביום. הכבוד — בלי הגבלה.', 5.5); R.after(5, () => { S.done = false; hide('hatch', true); S.at = [null, null, null, null, null]; KG.forEach((_, i) => S.home(i)); }); }); };
  },
  step(R, dt) {
    const S = R.ac, P = R.props, t = R.t(); if (!S || !P.plane) return;
    const want = S.done ? 0 : clamp(S.sum() / 60, -1, 1) * 0.16; S.v += ((want - S.tilt) * 9 - S.v * 2.6) * dt; S.tilt += S.v * dt; const a = -S.tilt, ca = Math.cos(a), sa = Math.sin(a); P.plane.rotation.z = a; P.hatch.rotation.z = a;
    if (!P.hatch.hidden) { S.hatch = Math.min(1, S.hatch + dt * 0.8); P.hatch.position.y = AY + (1 - ease(S.hatch)) * 2.6; }
    for (let i = 0; i < 5; i++) if (S.at[i] !== null) { const [x, y, z] = S.spot(i), o = P['crate' + i]; o.position.set(AX + x * ca - y * sa, AY + x * sa + y * ca, AZ + z); o.rotation.set(0, 0, a); }
    for (let i = 0; i < 5; i++) { const k = (t * 0.05 + i / 5) % 1; P['par' + i].position.x = lerp(-0.4, 8.8, k); }
    S.hop = Math.max(0, S.hop - dt); P.parrot.position.y = 1.215 + (S.hop ? Math.abs(Math.sin(t * 11)) * 0.07 : 0); P.parrot.rotation.y = PI + Math.sin(t * 0.7) * 0.5 + (S.hop ? Math.sin(t * 9) * 0.5 : 0); S.tur = Math.max(0, S.tur - dt); P.turtle.position.z = -5.3 + (S.tur ? Math.sin((6 - S.tur) / 6 * PI) * 0.3 : 0) + Math.sin(t * 0.2) * 0.08;
  },
});
