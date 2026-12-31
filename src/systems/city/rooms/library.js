// הספרייה העירונית מבפנים: אולם גבוה עם שני קומות של ספרים, גלריית עץ, תקרת אור, גלובוס, סולם על מסילה, חדר קריאה ופינת סיפור לילדים.
// המטרה: הספרן נותן רמז, יוסף מזיז את הסולם אל המדף הנכון ומחזיר את הספר. חמישה ספרים, ובסוף כרטיס קורא מוזהב.
import { m } from './kit_mat.js';
import { PI, C, disc, txt, fill, hider, ease, clamp, lerp } from './make_parts.js';
import { sheet, sheetStep } from './civic_build.js';

const WOOD = m('veneer', '#6d4122', { gloss: 0.3 }), WOODL = m('veneer', '#9a6635', { gloss: 0.3 }), TEAL = m('flat', '#1d5a55', { gloss: 0.25 }), GOLD = m('metal', '#d8a74a', { gloss: 0.9 }), BOOKS = m('books', '#ffffff'), LEATH = m('leather', '#2f6b62'), GLOWS = m('flat', '#ffe9b8', { glow: 1 }), SEA = m('flat', '#2f7f9f', { gloss: 0.6 }), LAND = m('flat', '#8fae5a');
const Z0 = -23.4, BAY = 3.1, X0 = -7.75;
/** חמשת המדורים, מימין לשמאל כמו שקוראים: מספר, שם, צבע */
export const SECT = [['ים ואוניות', '#2f7f9f'], ['מכונות וגלגלים', '#c8502e'], ['צמחים וגינות', '#4f8a45'], ['ערים ומפות', '#8a5fb0'], ['בישול ואפייה', '#d79a2a']].map(([name, c], i) => ({ name, c, x: X0 + (4 - i) * BAY + 1.55 }));
const FIND = [
  { t: 'מאה קשרים וקשר אחד', s: 0, hint: 'מלח אחד החזיר, רטוב. הספר מדבר על חבלים שלא נפתחים.', page: ['קשר טוב עושים ביד אחת.', 'קשר גרוע פותחים', 'בשתי ידיים, שיניים,', 'והרבה אוויר.'] },
  { t: 'למה זה מתקתק', s: 1, hint: 'שכחו בו מפתח שוודי במקום סימנייה.', page: ['אם זה מתקתק והפסיק —', 'תקלה. אם זה לא מתקתק', 'והתחיל — גם תקלה.', 'אם זה שעון, הכול בסדר.'] },
  { t: 'שיחות עם עגבנייה', s: 2, hint: 'יוצא ממנו ריח של אדמה, ופעם אחת גם נמלה.', page: ['אל תצעקו על העגבנייה.', 'היא כבר אדומה.', 'השקו בבוקר, חכו,', 'ותגידו לה שהיא גדלה.'] },
  { t: 'רחובות שהלכו לאיבוד', s: 3, hint: 'הוא מתקפל, ואף אחד לא הצליח לקפל אותו חזרה.', page: ['הרחוב הקצר בעיר', 'ארוך תשעה צעדים.', 'מי שהולך בו לאט', 'מגיע לשנים־עשר.'] },
  { t: 'המלח נמצא למטה', s: 4, hint: 'יש עליו כתם. לדעתי זה שמן זית.', page: ['לוקחים קורט מלח.', 'אם לא יודעים מה זה קורט,', 'שואלים את סבא.', 'הוא יגיד: "ככה".'] },
];

/** יחידת מדפים ענקית: ספרים בחזית, עמודים מגולפים */
function wallOfBooks(g, w, y0, h, d, n) { g.box(0, y0, d / 2 - 0.03, w, h, 0.05, WOOD); for (const s of [-1, 1]) g.box(s * (w / 2 - 0.05), y0, 0, 0.1, h, d, WOOD); const sh = h / n; for (let i = 0; i < n; i++) { const y = y0 + i * sh; g.box(0, y, 0, w - 0.1, 0.04, d, WOODL, { bottom: true }); const hh = Math.min(0.32, sh - 0.1), v = (i % 4) * (BOOKS.tile / 4), u = i * 0.41; g.quad([w / 2 - 0.1, y + 0.04, -d / 2 + 0.08], [-w / 2 + 0.1, y + 0.04, -d / 2 + 0.08], [-w / 2 + 0.1, y + 0.04 + hh, -d / 2 + 0.08], [w / 2 - 0.1, y + 0.04 + hh, -d / 2 + 0.08], [0, 0, -1], BOOKS, [[u, v], [u + w - 0.2, v], [u + w - 0.2, v + hh], [u, v + hh]]); g.flat(-w / 2 + 0.1, -d / 2 + 0.08, w / 2 - 0.1, d / 2 - 0.05, y + 0.04 + hh, m('paper', '#e8dcc0'), true); } g.box(0, y0 + h - 0.02, 0, w + 0.06, 0.12, d + 0.06, WOODL, { bev: 0.03, bottom: true }); }

function hall(K, R, place) {
  const G = K.G;
  // ===== הקיר הגדול: חמישה מדורים, שתי קומות, גלריה עם מעקה פליז =====
  SECT.forEach((s, i) => { K.put([s.x, Z0 + 0.3, PI], BAY, 0.5, 3.1, (g) => { wallOfBooks(g, BAY - 0.06, 0.1, 2.75, 0.44, 6); g.box(0, 0, 0, BAY, 0.1, 0.48, C.dark); wallOfBooks(g, BAY - 0.06, 3.35, 2.7, 0.44, 6); });
    K.sign({ x: s.x, z: Z0 + 0.62, y: 2.62, w: 2.3, h: 0.36, yaw: PI, key: 'lib-s' + i, px: 420, draw: (g, w, h) => { fill(g, w, h, s.c); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(w - h * 1.25, 0, h * 1.25, h); txt(g, String(i + 1), w - h * 0.62, h * 0.54, h * 0.84, '#fff6da', 'center', 900); txt(g, s.name, (w - h * 1.25) / 2, h * 0.54, h * 0.62, '#fff6da', 'center', 800, w * 0.68); } }); });
  G.at(0, 0, 0, 0); G.box(0, 3.05, Z0 + 1.0, 16.4, 0.16, 1.5, WOODL, { bottom: true }); for (let x = -8; x <= 8; x += 0.4) G.rod([x, 3.2, Z0 + 1.7], [x, 4.05, Z0 + 1.7], 0.014, GOLD, 5); G.rod([-8.1, 4.07, Z0 + 1.7], [8.1, 4.07, Z0 + 1.7], 0.035, WOOD, 8); for (const x of [-7.9, -4.65, -1.55, 1.55, 4.65, 7.9]) { G.cyl(x, 3.2, Z0 + 1.7, 0.05, 0.05, 0.95, WOOD, 10); G.ball(x, 4.2, Z0 + 1.7, 0.07, 0.07, 0.07, GOLD, 10, 6); }
  for (const x of [-7.9, 7.9]) { K.column([x, Z0 + 1.7, 0], { w: 0.34, h: 3.05, round: true, tex: 'veneer', color: '#6d4122' }); }
  G.at(0, 0, 0, 0); G.rod([-7.7, 2.92, Z0 + 0.74], [7.7, 2.92, Z0 + 0.74], 0.025, GOLD, 8); // המסילה של הסולם
  K.prop('ladder', [SECT[2].x + 0.9, Z0 + 0.8, 0], (g) => { for (const s of [-1, 1]) { g.rod([s * 0.27, 0.06, 0.75], [s * 0.27, 2.98, -0.02], 0.028, WOODL, 8); g.ball(s * 0.27, 0.06, 0.75, 0.06, 0.06, 0.06, C.dark, 8, 5); g.ball(s * 0.27, 2.94, -0.05, 0.05, 0.05, 0.05, GOLD, 8, 5); } for (let i = 1; i < 9; i++) { const k = i / 9; g.box(0, 0.06 + k * 2.9, 0.75 - k * 0.77, 0.54, 0.035, 0.13, WOOD, { bottom: true }); } });
  K.prop('book', [0, Z0 + 1, 0], (g) => { g.box(0, 0, 0, 0.2, 0.28, 0.05, m('flat', '#c8372d', { gloss: 0.3 }), { bottom: true, bev: 0.008 }); g.box(0.005, 0.01, 0, 0.185, 0.26, 0.036, C.white, { bottom: true }); g.box(0, 0.07, -0.027, 0.13, 0.02, 0.003, GOLD); }, { y: 1.4 });
  // ===== קירות הצד: ארונות ביניים בין החלונות, ומנורות קיר =====
  for (const z of [-5.2, -9.6, -18.6]) K.put([-8.75, z, PI / 2], 2.6, 0.5, 3.0, (g) => { g.box(0, 0, 0, 2.6, 0.1, 0.48, C.dark); wallOfBooks(g, 2.55, 0.1, 2.75, 0.44, 6); });
  // ===== גלובוס ענק באמצע =====
  K.put([0, -12.6, 0], 1.9, 1.9, 1.2, (g) => { g.cyl(0, 0, 0, 0.95, 0.85, 0.16, WOOD, 24); g.cyl(0, 0.16, 0, 0.12, 0.09, 0.5, WOOD, 12); for (let i = 0; i < 26; i++) { const a = -0.35 + (i / 25) * (PI + 0.7), b = a + (PI + 0.7) / 25; g.rod([Math.cos(a) * 1.02, 1.62 - Math.sin(a) * 1.02, 0], [Math.cos(b) * 1.02, 1.62 - Math.sin(b) * 1.02, 0], 0.03, GOLD, 6); } });
  K.prop('globe', [0, -12.6, 0], (g) => { g.ball(0, 0, 0, 0.9, 0.9, 0.9, SEA, 28, 16); const r = (la, lo, a, b) => { const c = Math.cos(la), x = c * Math.cos(lo) * 0.86, y = Math.sin(la) * 0.86, z = c * Math.sin(lo) * 0.86; g.ball(x, y, z, a, b, a, LAND, 9, 6); }; [[0.7, 0.3, 0.3, 0.2], [0.5, 0.75, 0.32, 0.24], [0.15, 0.5, 0.22, 0.26], [-0.25, 0.62, 0.18, 0.2], [0.75, 1.7, 0.36, 0.2], [0.5, 2.2, 0.34, 0.22], [-0.4, 2.7, 0.26, 0.16], [0.65, 4.1, 0.33, 0.24], [0.3, 4.4, 0.2, 0.2], [-0.2, 4.9, 0.24, 0.27], [-0.6, 4.8, 0.13, 0.22]].forEach((q) => r(...q)); g.cyl(0, 0.88, 0, 0.05, 0.03, 0.14, GOLD, 8); g.cyl(0, -1.02, 0, 0.03, 0.05, 0.14, GOLD, 8); }, { y: 1.62 });
  // ===== שולחנות קריאה ארוכים עם מנורות ירוקות =====
  for (const x of [-4.6, 4.6]) { const T = K.table([x, -11.6, PI / 2], { w: 5.4, d: 1.25, chairs: 4, color: '#8a5a33', legs: '#4d2d18', chairColor: '#2f6b62' }); void T; K.put([x, -11.6, PI / 2], 0, 0, 0, (g) => { for (const q of [-1.8, 0, 1.8]) { g.cyl(q, 0.75, 0, 0.1, 0.1, 0.02, GOLD, 12); g.cyl(q, 0.77, 0, 0.014, 0.014, 0.34, GOLD, 6); g.cyl(q, 1.08, 0, 0.19, 0.11, 0.1, m('flat', '#1f7a52', { gloss: 0.6, glow: 0.35 }), 14); g.cyl(q, 1.075, 0, 0.17, 0.17, 0.01, GLOWS, 14, { bottom: true }); } for (const [a, b, c] of [[-2.2, 0.3, '#c8372d'], [-0.8, -0.32, '#2f7f9f'], [0.9, 0.34, '#d79a2a'], [2.3, -0.3, '#4f8a45']]) { g.box(a, 0.755, b, 0.3, 0.035, 0.22, m('flat', c)); g.box(a, 0.79, b, 0.26, 0.004, 0.2, C.white); } }); }
  // ===== דלפק הספרן: חצי עיגול =====
  K.put([5.7, -4.7, -0.6], 3.4, 1.3, 1.1, (g) => { for (let i = 0; i < 9; i++) { const a = PI * (0.12 + (i / 8) * 0.76), x = -Math.cos(a) * 1.65, z = 0.55 - Math.sin(a) * 1.0; g.box(x, 0, z, 0.52, 0.98, 0.34, i % 2 ? WOOD : WOODL, { bev: 0.01 }); g.box(x, 0.98, z, 0.6, 0.06, 0.46, TEAL, { bev: 0.015, bottom: true }); } for (let i = 0; i < 5; i++) g.box(-0.9, 1.04 + i * 0.05, -0.3, 0.3 - (i % 2) * 0.03, 0.045, 0.22, m('flat', ['#c8372d', '#2f7f9f', '#d79a2a', '#4f8a45', '#8a5fb0'][i])); g.cyl(0.75, 1.04, -0.42, 0.06, 0.07, 0.05, GOLD, 12); g.ball(0.75, 1.1, -0.42, 0.05, 0.035, 0.05, GOLD, 10, 6); });
  K.sign({ x: 5.35, z: -5.98, y: 0.3, w: 0.9, h: 0.5, yaw: -0.6, text: 'בלחש', bg: '#021314', fg: '#f8dca1' });
  // לוח מעל הדלת: כמה ספרים חזרו הביתה
  K.tv([5.8, -0.12, 0], { w: 2.3, h: 1.15, y: 1.55, id: 'libTv', fps: 0.4, draw: (g, w, h, t, Q) => { fill(g, w, h, '#0c2422'); const n = (Q && Q.mem.found) || 0; txt(g, 'ספרים שחזרו למדף', w / 2, h * 0.2, h * 0.15, '#f8dca1'); for (let i = 0; i < 5; i++) { g.fillStyle = i < n ? SECT[FIND[i].s].c : '#1f3f3b'; g.fillRect(w * (0.77 - i * 0.145), h * 0.36, w * 0.1, h * 0.38); } txt(g, n >= 5 ? 'קורא מוזהב: יוסף' : `${n} מתוך 5`, w / 2, h * 0.88, h * 0.14, '#fff'); } });
  K.sign({ x: 0, z: Z0 + 0.12, y: 6.45, w: 5.6, h: 0.85, yaw: PI, key: 'lib-logo', px: 800, draw: (g, w, h) => { fill(g, w, h, '#021314'); place.logo(g, w - h * 1.3, h * 0.04, h * 1.25, h * 0.92); txt(g, 'לכל ספר יש כיסא', (w - h * 1.2) / 2, h * 0.54, h * 0.56, '#f8dca1', 'center', 800, w * 0.76); } });
  K.rug(0, -5.6, 3.2, 7.4, { color: '#b9d6cc' });
}

function kids(K) {
  // פינת הסיפור: עץ, כריות במעגל, כורסת המספר, וחלון עגול לים של נייר
  K.put([15.4, -10.4, 0], 1.0, 1.0, 3, (g) => { g.cyl(0, 0, 0, 0.42, 0.24, 2.3, m('wood', '#7a5130'), 14); for (const [x, y, z, r] of [[0, 2.7, 0, 1.15], [-0.95, 2.45, 0.3, 0.75], [0.8, 2.5, 0.45, 0.72], [0.1, 2.5, 0.9, 0.7]]) g.ball(x, y, z, r, r * 0.6, r, m('grass', '#7fae52'), 12, 7); for (let i = 0; i < 9; i++) { const a = i * 2.4; g.box(Math.cos(a) * 0.9, 2.12 - (i % 3) * 0.1, Math.sin(a) * 0.8, 0.13, 0.18, 0.03, m('flat', SECT[i % 5].c), { bottom: true }); } });
  const CUSH = [[12.2, -5.0], [13.2, -4.0], [14.5, -3.6], [15.8, -4.0]]; CUSH.forEach(([x, z], i) => K.put([x, z, 0], 0.62, 0.62, 0.24, (g) => g.ball(0, 0.12, 0, 0.34, 0.13, 0.34, m('fabric', SECT[i].c), 14, 6), { a: 0.35 }));
  K.sofa([14.4, -7.4, PI], { w: 1.15, color: '#c8502e', tex: 'fabric' }); K.rug(14.2, -5.4, 5.2, 4.6, { color: '#f3d79a' });
  K.shelf(K.wall('e', 2.4, 0.2), { w: 2.8, h: 1.15, kind: 'books', color: '#d79a2a' }); K.shelf(K.wall('n', 2.0, 0.2), { w: 2.6, h: 1.15, kind: 'books', color: '#2f7f9f' });
  K.picture(K.wall('e', 6.5, 0.03), { w: 2.4, h: 1.5, kind: 'sea', frame: '#d79a2a' }); K.sign({ text: 'שעת סיפור — עכשיו', x: 14, z: -0.13, y: 2.35, w: 3.4, h: 0.5, yaw: 0, bg: '#c8502e', fg: '#fff3d6' });
  K.prop('kite', [12.3, -8.6, 0.5], (g) => { g.quad([0, 0.5, 0], [-0.36, 0, 0], [0, -0.55, 0], [0.36, 0, 0], [0, 0, -1], m('flat', '#e0357b'), [[0, 0], [0, 1], [1, 1], [1, 0]]); g.quad([0.36, 0, 0.01], [0, -0.55, 0.01], [-0.36, 0, 0.01], [0, 0.5, 0.01], [0, 0, 1], m('flat', '#f5c518'), [[0, 0], [0, 1], [1, 1], [1, 0]]); for (let i = 0; i < 4; i++) g.ball(Math.sin(i) * 0.06, -0.75 - i * 0.22, 0, 0.07, 0.03, 0.02, m('flat', '#2f7f9f'), 6, 4); }, { y: 2.7 });
}

export default (place) => ({
  id: place.id, style: 'wood',
  storeys: [{ id: 'g', y: 0, h: 7.6, rooms: [
    { id: 'hall', name: 'אולם הקריאה', r: [-9, -23.4, 9, 0], h: 7.6, floor: m('herring', '#b98652'), wall: m('plaster', '#dfe6d8'), dado: m('veneer', '#6d4122'), dadoH: 1.15, rail: m('veneer', '#9a6635'), base: m('veneer', '#4d2d18'), ceil: m('panel', '#efe9d6'), lamps: [[0, -5.5, 4.6, 2.2], [0, -12.6, 5.4, 3.6], [0, -19.4, 4.6, 2.2]].map(([x, z, w, d]) => ({ x, z, w, d, power: 2.4, range: 10, color: '#fff3d8' })).concat([-6, 0, 6].map((x) => ({ x, z: -21.4, w: 0.3, d: 0.3, y: 2.95, round: true, power: 0.9, range: 3.6, color: '#ffdf9f' }))), windows: [{ side: 's', a: 0.7, b: 4.6, y0: 0.7, y1: 5.8 }, { side: 's', a: 13.4, b: 17.3, y0: 3.0, y1: 5.8 }, { side: 'w', a: 6.9, b: 8.7, y0: 1.3, y1: 5.6 }, { side: 'w', a: 10.9, b: 12.3, y0: 1.3, y1: 5.6 }] },
    { id: 'kids', name: 'פינת הסיפור', r: [9, -12, 18, 0], h: 3.8, floor: m('wood', '#d9b27c'), wall: m('plaster', '#bfe0dc'), dado: m('panel', '#f3d79a'), dadoH: 0.9, base: null, ceil: m('flat', '#fdf8e9'), lamps: [[12, -3], [15.6, -3], [12, -8.4], [15.8, -7.4]].map(([x, z], i) => ({ x, z, w: 0.7, d: 0.7, y: 3.0 + (i % 2) * 0.25, round: true, color: '#fff0c4', power: 1.2, range: 5 })), windows: [{ side: 's', n: 2, w: 2.4, y0: 0.6, y1: 2.8 }] },
  ], doors: [{ at: [0, 0], w: 2.8, h: 2.7, kind: 'slide' }, { at: [9, -8.6], w: 2.4, h: 2.6, kind: 'open' }] }],
  furnish: { hall: (K, R) => hall(K, R, place), kids },
  people: [
    { id: 'lib', role: 'clerk', v: 7, room: 'hall', at: [5.9, -3.9, -0.6], name: 'נתן הספרן', title: 'מדבר רק בלחש', lines: ['ששש. הספרים מקשיבים.', 'איחור בהחזרה? הקנס הוא לספר לי איך זה נגמר.', 'מספר המדף כתוב למעלה, מ־1 עד 5. מימין לשמאל, כמו שקוראים.'] },
    { id: 'r1', role: 'elder', v: 2, room: 'hall', at: { x: -3.7, z: -10.3, yaw: -PI / 2, sit: true }, name: 'ר׳ אברהם', lines: ['אני קורא את הסוף קודם. בגילי לא לוקחים סיכון.'] }, { id: 'r2', role: 'visitor', v: 3, room: 'hall', at: { x: 5.5, z: -12.9, yaw: -PI / 2, sit: true }, extra: true },
    { id: 'r3', role: 'visitor', v: 6, room: 'hall', roam: [[-6.6, -16.4, -PI / 2], [-2.6, -20.4, 0], [6.4, -17.4, 0]], wait: [6, 12], name: 'סטודנט', lines: ['באתי ללמוד למבחן. מצאתי ספר על ממתקים. המבחן אתמול.'] },
    { id: 'story', role: 'elder', v: 4, room: 'kids', at: { x: 14.4, z: -7.35, yaw: PI, sit: true }, do: 'talk', name: 'סבא דב, מספר הסיפורים', lines: ['…ואז המשאית אמרה לאופניים: "אתם קטנים". והאופניים אמרו: "אבל אנחנו לא בפקק".', '…והארכיבר לחש: "הספר לא אבד. הוא יצא לטייל".', '…ובסוף כולם חזרו הביתה לאכול מרק. כל סיפור טוב נגמר במרק.'] },
    { id: 'k1', role: 'boy', v: 1, room: 'kids', at: { x: 12.2, z: -5.0, yaw: 2.2, sit: true, y: -0.2 }, name: 'יוסי', lines: ['ששש! המשאית עכשיו מדברת!'] }, { id: 'k2', role: 'boy', v: 2, room: 'kids', at: { x: 14.5, z: -3.6, yaw: 0, sit: true, y: -0.2 }, name: 'מוישי', lines: ['שמעתי את הסיפור הזה כבר ארבע פעמים. המרק תמיד מפתיע.'] }, { id: 'k3', role: 'boy', v: 4, room: 'kids', at: { x: 15.8, z: -4.0, yaw: -0.4, sit: true, y: -0.2 }, extra: true },
  ],
  actions: [
    { id: 'quest', room: 'hall', at: [4.5, -5.9], r: 1.6, first: true, when: (R) => R.lb && !R.lb.busy, text: (R) => (R.lb.held ? 'לשמוע את הרמז שוב' : (R.mem.found || 0) >= 5 ? 'כרטיס הקורא המוזהב' : 'לקחת ספר שצריך להחזיר'), sub: (R) => (R.lb.held ? FIND[R.lb.n].t : ''), run: (R) => R.lb.quest() },
    ...SECT.map((s, i) => ({ id: 'shelf' + i, room: 'hall', at: [s.x, Z0 + 2.45], r: 1.5, when: (R) => R.lb && !R.lb.busy, text: (R) => (R.lb.held ? `להחזיר את הספר למדף ${i + 1}` : `לשלוף ספר ממדף ${i + 1}`), sub: s.name, run: (R) => R.lb.shelf(i) })),
    { id: 'globe', room: 'hall', at: [0, -10.7], r: 1.4, text: 'לסובב את הגלובוס', run: (R) => { R.lb.gv = 9; R.sfx('whoosh', { volume: 0.3 }); R.after(2.4, () => R.toast(['עצר על הים. שוב.', 'עצר על הר. מישהו שם בטח קורא ספר.', 'עצר על אי קטן. אולי צריכים שם ספרן.'][(R.mem.spin = (R.mem.spin || 0) + 1) % 3], 'info')); } },
    { id: 'tale', room: 'kids', at: [13.4, -5.6], r: 1.7, text: 'לשבת ולשמוע את הסיפור', run: (R) => { R.sit({ x: 13.2, z: -4.0, yaw: 0.35, y: -0.2 }); R.shot({ x: 10.6, y: 1.8, z: -2.0, fov: 50 }, { x: 14.0, y: 0.9, z: -6.0 }, 6.5, () => R.stand()); R.say('story', ['המשאית הלכה לאיבוד, ושאלה את הפנס. הפנס אמר: "אני רק עומד כאן".', 'הארכיבר חיפש דג, ומצא ספר. הוא קרא אותו בין שני גלים.'][(R.mem.tale = (R.mem.tale || 0) + 1) % 2], 6); R.after(6.6, () => R.say('k2', 'ומה היה עם המרק?')); } },
    { id: 'kite', room: 'kids', at: [12.4, -8.0], r: 1.2, text: 'לנשוף על העפיפון', run: (R) => { R.lb.kite = 3; R.sfx('wind', { volume: 0.2 }); } },
  ],
  start(R) {
    const P = R.props, hide = hider(R), S = (R.lb = { held: false, n: 0, busy: false, gv: 0.25, kite: 0, lad: P.ladder.position.x, anim: null }); hide('book', true);
    const N = () => R.mem.found || 0;
    S.quest = () => {
      if (S.held) { R.say('lib', FIND[S.n].hint, 6); return; }
      if (N() >= 5) { sheet(R, { w: 760, h: 440, draw: (g, w, h) => { fill(g, w, h, '#d8a74a'); fill(g, w, h, '#d8a74a'); g.fillStyle = '#0c2422'; g.fillRect(16, 16, w - 32, h - 32); place.logo(g, 40, 40, 150, 110); txt(g, 'כרטיס קורא מוזהב', w / 2, h * 0.36, 58, '#f8dca1'); txt(g, 'יוסף', w / 2, h * 0.6, 84, '#fff'); txt(g, 'מותר לדבר בקול. פעם בשנה.', w / 2, h * 0.84, 32, '#d8a74a'); } }); return; }
      S.n = N(); S.held = true; hide('book', false); R.carry('book'); R.sfx('place', { volume: 0.4 }); R.say('lib', `"${FIND[S.n].t}". ${FIND[S.n].hint} לאיזה מדף?`, 7);
    };
    S.shelf = (i) => {
      const s = SECT[i]; S.busy = true; const from = S.lad, to = s.x + (s.x > 4 ? -0.75 : 0.75); R.sfx('reel', { volume: 0.35 });
      S.anim = { t: 0, sec: 0.5 + Math.abs(to - from) * 0.16, f: (k) => { S.lad = lerp(from, to, ease(k)); }, done: () => {
        if (!S.held) { S.busy = false; const q = FIND.find((x) => x.s === i); sheet(R, { w: 900, h: 560, draw: (g, w, h) => page(g, w, h, q, s) }); return; }
        const q = FIND[S.n]; if (q.s !== i) { S.busy = false; R.sfx('pop', { volume: 0.4 }); R.say('lib', `ששש… "${q.t}" במדור ${s.name}? ${q.hint}`, 6); return; }
        const o = P.book, c = R.carry(null); void c; R.shot({ x: s.x + 1.7, y: 2.1, z: Z0 + 4.2, fov: 46 }, { x: s.x, y: 1.6, z: Z0 + 0.4 }, 2.2);
        const a = { x: s.x, y: 1.3, z: Z0 + 2.0 }; S.anim = { t: 0, sec: 1.4, f: (k) => { const e = ease(k); o.position.set(a.x, lerp(a.y, 2.02, e), lerp(a.z, Z0 + 0.32, e)); o.rotation.y = e * PI / 2; }, done: () => { hide('book', true); o.rotation.y = 0; S.held = false; S.busy = false; R.mem.found = S.n + 1; R.redraw('libTv'); R.sfx('ding'); R.earn(25, 'library'); R.emit('library:book', { n: R.mem.found }); R.after(1, () => (R.mem.found >= 5 ? R.say('lib', 'חמישה מתוך חמישה! בדלפק מחכה לך כרטיס מוזהב.', 6) : R.say('lib', `בדיוק שם. קח 25 שקל, ותחזור לספר הבא. נשארו ${5 - R.mem.found}.`, 5))); } };
      } };
    };
  },
  step(R, dt) {
    const S = R.lb, P = R.props, t = R.t(); if (!S || !P.globe) return; sheetStep(R, false);
    if (S.anim) { const a = S.anim; a.t += dt; const k = clamp(a.t / a.sec); a.f(k); if (k >= 1) { if (S.anim === a) S.anim = null; a.done(); } }
    P.ladder.position.x = S.lad; S.gv += (0.12 - S.gv) * Math.min(1, dt * 1.1); P.globe.rotation.y += S.gv * dt; P.globe.rotation.z = 0.3;
    S.kite = Math.max(0, S.kite - dt); P.kite.position.y = 2.7 + Math.sin(t * 1.3) * 0.06; P.kite.rotation.y = -0.5 + Math.sin(t * (S.kite ? 9 : 0.8)) * (S.kite ? 0.7 : 0.25);
  },
  stop(R) { if (R._sheet) R._sheet.close(true); },
});
function page(g, w, h, q, s) { fill(g, w, h, '#5a3a22'); g.fillStyle = '#f7efdb'; g.fillRect(24, 20, w - 48, h - 40); g.fillStyle = 'rgba(90,58,34,.22)'; g.fillRect(w / 2 - 14, 20, 28, h - 40); g.fillStyle = s.c; g.fillRect(w * 0.56, 60, w * 0.38, 12); txt(g, q.t, w * 0.75, h * 0.42, 46, '#3a2415', 'center', 900, w * 0.38); txt(g, s.name, w * 0.75, h * 0.6, 28, s.c); q.page.forEach((l, i) => txt(g, l, w * 0.25, h * (0.28 + i * 0.13), 32, '#3a2415', 'center', 600, w * 0.4)); txt(g, '· 12 ·', w * 0.25, h * 0.88, 22, '#8a6a4a'); }
void disc;
