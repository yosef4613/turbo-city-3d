// בית המשפט מבפנים (r9-inside): אולם שיש עם מאזניים ענקיים, דלפק הדוחות, אולם הדיונים והארכיון.
// ערעור על קנס אמיתי של המשטרה: שלושה שלבים מול השופט. לכל יום מצב רוח אחר (קצר, מנומס, מצחיק), השמש מרמז, וראיה מהארכיון עוזרת. זוכים — הכסף חוזר.
// בלי קנס: "שופט ליום אחד" — שלושה סכסוכים קטנים, ופטיש.
import { m } from './kit_mat.js';
import { sheetStep } from './civic_build.js';
import { button } from './upstairs.js';
import { PI, C, txt, fill, hider, ease, clamp, disc, fl, vn, day } from './up_parts.js';

const NAVY = '#1c1e38', GOLD = m('metal', '#c99b52', { gloss: 0.85 }), WAL = vn('#5a3420', { gloss: 0.45 }), WALD = vn('#3a2014', { gloss: 0.45 }), CREAM = m('marble', '#ebe3d3', { gloss: 0.7 }), CARD = fl('#d8c08a');
const MOOD = [['קצר', 'השופט ממהר היום. מי שמקצר, מרוויח.'], ['מנומס', 'השופט במצב רוח חגיגי. נימוס, והרבה.'], ['מצחיק', 'השופט חייך הבוקר! חיוך אחד יכול להציל אותך.']];
// לכל שלב: שאלה, ותשובה בכל סגנון (קצר, מנומס, מצחיק)
const HEAR = [
  ['השופט: "מה יש לך לומר להגנתך?"', ['"טעיתי. זה לא יחזור."', '"כבוד השופט, אני מתנצל, ומודה על ההזדמנות להסביר."', '"הרכב אמר ימינה, ואני אמרתי שמאלה. ניצח הרמזור."']],
  ['השופט: "והשוטר אומר שמיהרת מאוד."', ['"נכון. מאתיים מטר."', '"השוטר עשה את עבודתו נאמנה, ואני מכבד אותו."', '"מיהרתי להגיע לכאן בזמן, כבוד השופט!"']],
  ['השופט: "ולמה שאאמין לך?"', ['"כי זה נכון."', '"כי אני עומד מולך ומבטיח, בכל הכבוד הראוי."', '"כי גם אימא שלי בדקה אותי, והיא יותר מחמירה."']],
];
const CASES = [
  ['היונים נגד המאפייה', 'המאפייה טוענת שהיונים אכלו שלוש לחמניות. היונים שותקות.', [['לפצות את המאפייה', 'המאפייה קיבלה ₪9. היונים שילמו בפירורים.'], ['לזכות את היונים', 'היונים עפו מהאולם במחיאות כנפיים.'], ['פשרה: לחמניה ישנה כל בוקר', 'שני הצדדים מרוצים. בעיקר היונים.']]],
  ['השכן עם הטרומבון', 'קומה 3 מנגנת. קומה 2 לא ישנה.', [['לנגן עד שמונה בערב', 'קומה 2 ישנה. קומה 3 מנגנת בלב.'], ['להחליף קומות', 'עכשיו קומה 2 מנגנת. אופס.'], ['לתת לשניהם טרומבון', 'הבניין הקים תזמורת. יש כבר הופעה.']]],
  ['מי מצא את הכובע?', 'שני אנשים, כובע אחד. שניהם אומרים "שלי".', [['למדוד לשניהם', 'לאחד הוא קטן, לשני גדול. הכובע של השמש!'], ['יום אחד לכל אחד', 'הכובע מרוצה: הוא מטייל יותר.'], ['לשמור אותו בארכיון', 'הכובע בארכיון, על יד שלושים כובעים אחרים.']]],
];
const JZ = -23.4;

function hall(K, R, place) {
  for (const x of [-5.4, 5.4]) for (const z of [-2.6, -5.6, -8.6]) K.column([x, z, 0], { round: true, w: 0.75, h: 6, color: '#ebe3d3' });
  // המאזניים
  K.put([0, -6.0, 0], 2.0, 2.0, 1.2, (g) => { g.cyl(0, 0, 0, 1.0, 0.95, 0.25, CREAM, 28); g.cyl(0, 0.25, 0, 0.75, 0.6, 0.7, m('marble', '#2a2c48', { gloss: 0.8 }), 24); g.cyl(0, 0.95, 0, 0.62, 0.55, 0.12, GOLD, 24); g.cyl(0, 1.07, 0, 0.09, 0.06, 2.2, GOLD, 14); g.ball(0, 3.35, 0, 0.13, 0.13, 0.13, GOLD, 14, 10); });
  K.prop('beam', [0, -6.0, 0], (g) => { g.rod([-1.25, 0, 0], [1.25, 0, 0], 0.045, GOLD, 10); for (const s of [-1, 1]) g.ball(s * 1.25, 0, 0, 0.07, 0.07, 0.07, GOLD, 10, 7); }, { y: 3.2 });
  for (const s of [-1, 1]) K.prop('pan' + (s < 0 ? 0 : 1), [s * 1.25, -6.0, 0], (g) => { for (let i = 0; i < 3; i++) { const a = i * 2.094; g.rod([0, 0, 0], [Math.cos(a) * 0.4, -1.1, Math.sin(a) * 0.4], 0.008, GOLD, 4); } g.cyl(0, -1.2, 0, 0.18, 0.45, 0.1, GOLD, 22, { bottom: true, top: fl('#8a5a20') }); if (s < 0) for (let i = 0; i < 3; i++) g.box(-0.08 + i * 0.08, -1.1, 0, 0.07, 0.2 + i * 0.04, 0.24, fl(['#7a2a22', '#2f4f7a', '#2f5a3f'][i])); else { g.ball(0, -1.02, 0, 0.12, 0.1, 0.12, fl('#f4f2ea'), 10, 7); } }, { y: 3.2 });
  // דלפק הדוחות משמאל: חלונות עם סורג פליז
  K.counter([-6.2, -5.6, PI / 2], { w: 5.4, d: 0.8, color: '#5a3420', body: '#3a2014', top: '#ebe3d3', glow: '#ffd9a0', n: 2 }); K.put([-6.2, -5.6, PI / 2], 0, 0, 0, (g) => { for (let i = 0; i <= 3; i++) g.box(-2.6 + i * 1.733, 1.08, 0, 0.08, 1.2, 0.08, GOLD); g.box(0, 2.28, 0, 5.4, 0.1, 0.12, GOLD, { bottom: true }); });
  K.sign({ x: -7.86, z: -5.6, y: 2.7, w: 3.6, h: 0.7, yaw: PI / 2, text: 'דוחות וערעורים', bg: NAVY, fg: '#e9c79d' });
  K.tv(K.wall('n', 3.0, 0.04), { w: 2.8, h: 1.5, y: 1.7, id: 'fines', fps: 0.5, draw: (g, w, h, t, R2) => { fill(g, w, h, '#0c0e1d'); const L = (R2 && R2.mem.fines) || []; txt(g, 'הדוחות של יוסף', w / 2, h * 0.13, h * 0.12, '#e9c79d'); if (!L.length) { txt(g, 'נקי!', w / 2, h * 0.5, h * 0.26, '#8dffc0'); txt(g, 'ככה נוהגים', w / 2, h * 0.78, h * 0.1, '#cfd3e6', 'center', 500); } L.slice(-4).forEach((f, i) => { const y = h * (0.32 + i * 0.17); txt(g, f.kind, w * 0.93, y, h * 0.1, '#ffffff', 'right', 600, w * 0.55); txt(g, '₪' + f.sum, w * 0.3, y, h * 0.12, '#ffb27a', 'center'); txt(g, f.done || 'פתוח', w * 0.05, y, h * 0.075, f.done ? '#8dffc0' : '#cfd3e6', 'left', 500); }); } });
  K.sign({ x: 0, z: -10.87, y: 3.9, w: 5.2, h: 1.3, yaw: PI, key: 'crt-logo', px: 640, draw: (g, w, h) => { fill(g, w, h, '#0c0e1d'); if (!place.logo || !place.logo(g, w - h * 1.3, h * 0.05, h * 1.2, h * 0.9)) txt(g, '⚖', w - h * 0.65, h / 2, h * 0.7, '#e9c79d'); txt(g, 'בית המשפט העירוני', (w - h * 1.3) / 2, h * 0.38, h * 0.34, '#e9c79d', 'center', 900, w * 0.66); txt(g, 'משפט הוגן לכל נהג', (w - h * 1.3) / 2, h * 0.74, h * 0.2, '#cfd3e6', 'center', 600, w * 0.6); } });
  for (const z of [-2.0, -9.4]) K.bench([6.9, z, -PI / 2], { n: 3, color: '#5a3420' }); K.rug(0, -2.0, 3.0, 3.2, { color: '#2b3060' }); K.plant([-7.2, -0.9, 0], { s: 1.4, pot: NAVY }); K.plant([7.2, -5.7, 0], { s: 1.2, pot: NAVY });
}
function room(K) {
  // כס השופט: במה, חזית עץ גבוהה, כיסא עם גב, ומעליו מגן
  K.put([0, JZ + 0.6, PI], 6.6, 1.0, 1.6, (g) => { g.box(0, 0, 0, 6.4, 1.35, 0.8, WAL, { bev: 0.02 }); for (let i = 0; i < 6; i++) g.box(-2.6 + i * 1.04, 0.18, -0.415, 0.82, 0.96, 0.03, WALD, { bev: 0.015 }); g.box(0, 1.35, -0.05, 6.7, 0.09, 1.0, WAL, { bev: 0.02, bottom: true }); g.cyl(0.95, 1.44, -0.12, 0.13, 0.12, 0.05, WALD, 18); for (let i = 0; i < 3; i++) g.box(-1.6 + i * 0.03, 1.44 + i * 0.055, 0, 0.4, 0.05, 0.3, fl(['#7a2a22', '#2f4f7a', '#c9a24a'][i])); });
  K.put([0, JZ - 0.75, 0], 6.6, 1.9, 0.8, (g) => g.box(0, 0, 0, 6.6, 0.78, 1.9, WALD), { noCol: true }); K.put([0, JZ - 0.9, PI], 0.9, 0.7, 2, (g) => { g.box(0, 0.78, 0, 0.75, 0.42, 0.65, WALD); g.box(0, 1.2, 0, 0.72, 0.1, 0.62, m('leather', '#7a1c1c'), { bev: 0.03 }); g.box(0, 1.3, 0.3, 0.74, 1.3, 0.1, m('leather', '#7a1c1c'), { bev: 0.04 }); g.box(0, 2.58, 0.3, 0.84, 0.12, 0.14, GOLD, { bev: 0.02 }); });
  K.put(K.wall('n', 8, 0.06), 0, 0, 0, (g) => { g.box(0, 0, 0, 7.4, 4.8, 0.08, m('slats', '#6a4028'), { bottom: true }); disc(g, 0, 3.75, -0.06, 0.62, 'z', -1, GOLD, 30); disc(g, 0, 3.75, -0.07, 0.52, 'z', -1, fl('#1c1e38'), 30); g.rod([-0.3, 3.88, -0.09], [0.3, 3.88, -0.09], 0.018, GOLD, 6); g.rod([0, 3.4, -0.09], [0, 4.02, -0.09], 0.018, GOLD, 6); for (const s of [-1, 1]) disc(g, s * 0.3, 3.62, -0.09, 0.11, 'z', -1, GOLD, 14); });
  K.prop('gavel', [-0.95, JZ + 0.72, 0], (g) => { g.rod([0, 0, 0], [0, 0, 0.42], 0.016, WAL, 7); g.rod([-0.11, 0, 0], [0.11, 0, 0], 0.055, WALD, 14); for (const s of [-1, 1]) g.rod([s * 0.07, 0, 0], [s * 0.09, 0, 0], 0.059, GOLD, 14); }, { y: 1.54 });
  // דוכן הנאשם, שולחנות הצדדים, מעקה וספסלי קהל
  K.put([0, -18.6, 0], 1.7, 0.4, 1.0, (g) => { g.box(0, 0, -0.1, 1.6, 0.96, 0.1, WAL, { bev: 0.015 }); g.box(0, 0.96, -0.1, 1.8, 0.07, 0.28, WALD, { bev: 0.015, bottom: true }); for (const s of [-1, 1]) g.box(s * 0.78, 0, 0.32, 0.07, 0.98, 0.8, WAL); }, { cz: -0.1 });
  for (const s of [-1, 1]) { K.desk([s * 4.4, -19.4, PI], { w: 2.2, color: '#5a3420', pc: false, chair: '#2b3060' }); }
  K.put([0, -16.6, 0], 0, 0, 0, (g) => { for (const s of [-1, 1]) { g.box(s * 4.6, 0.86, 0, 6.2, 0.08, 0.16, WAL, { bev: 0.02, bottom: true }); g.box(s * 4.6, 0, 0, 6.2, 0.12, 0.14, WAL); for (let i = 0; i < 16; i++) g.cyl(s * 4.6 - 2.9 + i * 0.387, 0.12, 0, 0.035, 0.035, 0.74, WAL, 7); } }); for (const s of [-1, 1]) K.solid(s * 4.6, -16.6, 6.2, 0.16, 0, 0.9);
  for (let r = 0; r < 3; r++) for (const s of [-1, 1]) K.put([s * 4.4, -15.2 + r * 1.35, PI], 5.2, 0.5, 0.95, (g) => { g.box(0, 0.4, 0, 5.2, 0.07, 0.46, WAL, { bev: 0.015, bottom: true }); g.box(0, 0.45, -0.24, 5.2, 0.5, 0.05, WAL, { bev: 0.015 }); for (const q of [-1, 0, 1]) g.box(q * 2.5, 0, 0, 0.07, 0.95, 0.46, WALD); });
  K.rug(0, -15.0, 1.8, 7.4, { color: '#2b3060' }); K.clock(K.wall('w', 5, 0.03), { y: 3 }); K.sign({ x: -7.86, z: -20.6, y: 1.7, w: 2.6, h: 1.2, yaw: PI / 2, px: 384, key: 'crt-rule', draw: (g, w, h) => { fill(g, w, h, NAVY); txt(g, 'באולם הזה:', w / 2, h * 0.2, h * 0.16, '#e9c79d'); txt(g, 'אומרים אמת', w / 2, h * 0.48, h * 0.16, '#ffffff', 'center', 600); txt(g, 'ומכבים טלפון', w / 2, h * 0.76, h * 0.16, '#ffffff', 'center', 600); } });
}
function archive(K) {
  for (let i = 0; i < 4; i++) K.prop('st' + i, [9.0 + i * 1.25, -7.6, PI / 2], (g) => { const w = 5.6; for (const y of [0, 0.5, 1.0, 1.5, 2.0, 2.5]) g.box(0, y + 0.05, 0, w, 0.03, 0.62, C.steel, { bottom: true }); for (const s of [-1, 1]) g.box(s * w / 2, 0.05, 0, 0.05, 2.55, 0.64, fl('#3f4a78', { gloss: 0.3 })); for (let j = 0; j < 5; j++) for (let k = 0; k < 13; k++) { if ((k * 5 + j * 3 + i) % 9 === 0) continue; const c = ['#c9a24a', '#8a6a3a', '#a8b0c8', '#b8543a'][(k + j + i) % 4]; for (const z of [-0.16, 0.16]) g.box(-w / 2 + 0.25 + k * 0.425, 0.08 + j * 0.5, z, 0.36, 0.34 + ((k * 3) % 3) * 0.03, 0.26, fl(c), { bev: 0.006 }); } g.rod([-w / 2 - 0.05, 1.2, 0], [-w / 2 - 0.12, 1.2, 0], 0.05, C.dark, 8); for (let q = 0; q < 14; q++) { const a = (q / 14) * 2 * PI, b = ((q + 1) / 14) * 2 * PI; g.rod([-w / 2 - 0.13, 1.2 + Math.cos(a) * 0.19, Math.sin(a) * 0.19], [-w / 2 - 0.13, 1.2 + Math.cos(b) * 0.19, Math.sin(b) * 0.19], 0.016, GOLD, 5); } });
  K.solid(11.0, -7.6, 5.4, 5.6, 0, 2.5); K.put([11.5, -7.6, 0], 0, 0, 0, (g) => { for (const z of [-2.2, 0, 2.2]) g.box(0, 0.004, z, 6.4, 0.012, 0.06, C.steel); });
  K.desk([12.6, -1.9, 0], { w: 1.8, color: '#5a3420', chair: '#2b3060', lamp: true }); K.prop('file', [9.1, -2.6, 0.2], (g) => { g.box(0, 0, 0, 0.26, 0.035, 0.34, CARD, { bev: 0.005, bottom: true }); g.box(0.02, 0.036, 0, 0.21, 0.004, 0.28, C.white); g.box(-0.05, 0.036, -0.18, 0.1, 0.003, 0.05, fl('#c8442f')); }, { y: 0.77 }); K.table([9.1, -2.6, 0], { w: 1.2, d: 0.7, color: '#5a3420' });
}

const fresh = (M) => (M.fines || []).filter((f) => !f.done);
export default (place) => ({
  id: place.id, style: 'lobby',
  storeys: [{ id: 'g', y: 0, h: 6, rooms: [
    { id: 'hall', name: 'אולם הכניסה', r: [-8, -11, 8, 0], h: 6, floor: m('checker', '#d8d2c4'), wall: m('plaster', '#e9e2d2'), dado: m('marble', '#2a2c48', { gloss: 0.7 }), dadoH: 1.3, rail: GOLD, base: m('marble', '#1c1e38'), windows: [{ side: 's', a: 0.8, b: 5.2, y0: 0.6, y1: 4.8 }, { side: 's', a: 10.8, b: 15.2, y0: 0.6, y1: 4.8 }], lampStep: 3.8 },
    { id: 'room', name: 'אולם הדיונים', r: [-8, -25, 8, -11], h: 5.6, floor: m('herring', '#8a5a33'), wall: m('plaster', '#efe6d2'), dado: m('slats', '#6a4028'), dadoH: 1.7, base: WALD, windows: [{ side: 'w', a: 1.0, b: 4.0, y0: 2.0, y1: 4.6 }, { side: 'e', a: 1.0, b: 4.0, y0: 2.0, y1: 4.6 }, { side: 'e', a: 5.4, b: 8.4, y0: 2.0, y1: 4.6 }], lampStep: 3.6 },
    { id: 'archive', name: 'הארכיון', r: [8, -11, 15, 0], h: 3.4, floor: m('concrete', '#a9aba6'), wall: m('plaster', '#d9dcd6'), base: C.dark, lamps: 'strip' },
  ], doors: [{ at: [0, 0], w: 3.0, h: 2.7, kind: 'slide' }, { at: [0, -11], w: 2.2, h: 2.7, kind: 'double', sign: 'אולם הדיונים', color: '#5a3420', signBg: NAVY }, { at: [8, -3.6], w: 1.2, h: 2.2, kind: 'swing', sign: 'ארכיון', color: '#5a3420', signBg: NAVY }] }],
  furnish: { hall: (K, R) => hall(K, R, place), room, archive },
  people: [
    { id: 'clerk', role: 'clerk', v: 4, room: 'hall', at: [-7.2, -4.4, PI / 2], do: 'type', name: 'פנחס מהדוחות', lines: ['קנס? לא נורא. מערערים, מתלבשים יפה, ומנסים.', 'אצלי הכול בשלושה עותקים. גם אני.'] },
    { id: 'clerk2', role: 'clerk', v: 7, room: 'hall', at: [-7.2, -6.9, PI / 2], do: 'type', extra: true },
    { id: 'shamash', role: 'guard', v: 3, room: 'hall', at: [2.2, -9.9, PI], name: 'יקי השמש', title: 'יודע מה השופט אכל בבוקר', lines: (R) => [MOOD[day(R) % 3][1], 'ראיה טובה מהארכיון שווה הרבה. שלישית מימין, מתחת לאבק.', 'לוחשים בכניסה, מדברים בפנים.'] },
    { id: 'judge', role: 'elder', v: 7, room: 'room', at: { x: 0, z: JZ - 0.55, yaw: PI, y: 0.78, sit: true }, do: 'talk', name: 'השופט אברמסון', title: 'שומע הכול, גם מה שלא אומרים', lines: ['סדר באולם! …אה, אין אף אחד. סדר בכל זאת.', 'מי שיש לו קנס, שיירשם אצל פנחס. מי שאין לו, שישמור על זה.', 'אתה רוצה לשבת כאן? יום אחד. עם פטיש אחד.'] },
    { id: 'law1', role: 'detective', v: 3, room: 'room', at: [-4.4, -18.4, 0.4], name: 'עורך דין שניאור', lines: ['אני מדבר רק בראשי פרקים. ראש פרק ראשון: שלום.'] },
    { id: 'pub', role: 'visitor', v: 6, room: 'room', at: { x: 3.6, z: -14.95, yaw: 0, sit: true }, extra: true, name: 'סקרן', lines: ['אני בא לכל משפט. האוויר ממוזג.'] },
    { id: 'arch', role: 'elder', v: 4, room: 'archive', at: [12.6, -1.15, 0], do: 'type', name: 'ר׳ חיים מהארכיון', lines: ['המדפים זזים. האבק נשאר.', 'כל תיק בעיר עבר אצלי. חלקם פעמיים, מרוב אהבה.'] },
  ],
  actions: [
    { id: 'desk', room: 'hall', at: [-5.0, -5.6], r: 1.8, first: true, when: (R) => !R.ct.on, text: (R) => (fresh(R.mem).length ? 'לערער על קנס' : 'לבדוק את הדוחות שלי'), sub: (R) => { const n = fresh(R.mem).length; return n ? (n === 1 ? 'קנס אחד פתוח' : `${n} קנסות פתוחים`) : 'או: שופט ליום אחד'; }, run: (R) => {
      const F = fresh(R.mem); R.menu(F.length ? 'על איזה קנס מערערים?' : 'אין קנסות. מה עושים?', F.map((f) => ({ label: `${f.kind} — ₪${f.sum}`, item: { name: f.kind, note: `יום ${f.day} · שילמת ₪${f.sum}. זכית? הכסף חוזר`, verb: 'לערער', art: button('₪' + f.sum, '#c8442f') }, run: () => begin(R, { f, n: 0, s: 0 }) })).concat([{ label: 'שופט ליום אחד', item: { name: 'שופט ליום אחד', note: 'שלושה סכסוכים, פטיש אחד', verb: 'לעלות לכס', art: button('⚖', '#c99b52') }, run: () => begin(R, { j: 1, n: 0 }) }])); } },
    { id: 'scale', room: 'hall', at: [0, -4.2], r: 1.5, text: 'להוסיף אגורה למאזניים', run: (R) => { R.ct.tilt = R.ct.tilt > 0 ? -0.16 : 0.16; R.sfx('coin', { volume: 0.4 }); return ['הכף ירדה. אגורה אחת, והכול משתנה.', 'עכשיו הצד השני. גם הוא צודק.'][R.ct.tilt > 0 ? 0 : 1]; } },
    { id: 'gavel', room: 'room', at: [0.9, -21.7], r: 1.5, when: (R) => !R.ct.on, text: 'להקיש בפטיש', run: (R) => { bang(R); R.after(0.5, () => R.say('judge', ['היי! זה שלי.', 'פעם אחת. נהנית? יופי.', 'עכשיו כולם שקטים. גם אני.'][(R.ct.bn = (R.ct.bn ?? -1) + 1) % 3])); } },
    { id: 'evid', room: 'archive', at: [9.3, -3.6], r: 1.5, when: (R) => !R.ct.file, text: 'לחפש ראיה בתיקים', sub: 'עוזר בערעור', run: (R) => { R.ct.roll = 0.01; R.sfx('ratchet', { volume: 0.4 }); R.work(2.2, 'מזיזים מדפים…', () => { R.ct.file = 1; hider(R)('file', true); R.sfx('ding'); R.toast(fresh(R.mem).length ? 'מצאת צילום מהמקום: הרמזור היה מאחורי עץ! קח אותו לדיון.' : 'מצאת תיק ישן: "גזר דין לחתול". החתול זוכה.', 'info', 5200); }); } },
  ],
  start(R) { R.ct = { on: null, tilt: 0.05, cur: 0, file: 0, roll: 0, g: 0 }; hider(R)('file', false); },
  step(R, dt) {
    sheetStep(R, false); const S = R.ct, P = R.props; if (!P.beam) return; S.cur += (S.tilt + Math.sin(R.t() * 1.1) * 0.012 - S.cur) * Math.min(1, dt * 2.2); P.beam.rotation.z = -S.cur; const c = Math.cos(S.cur) * 1.25, s = Math.sin(S.cur) * 1.25; P.pan0.position.set(-c, 3.2 + s, -6); P.pan1.position.set(c, 3.2 - s, -6);
    S.g = Math.max(0, S.g - dt); P.gavel.rotation.x = -Math.sin(clamp(S.g / 0.45) * PI) * 1.0; if (S.roll) { S.roll = Math.min(1, S.roll + dt * 0.5); } for (let i = 0; i < 4; i++) P['st' + i].position.x = 9.0 + i * 1.25 + (i > 0 ? ease(S.roll) * 0.62 : 0);
  },
});
function bang(R) { R.ct.g = 0.45; R.sfx('place', { volume: 0.9 }); R.after(0.16, () => R.sfx('clank', { volume: 0.25 })); }
function begin(R, S) { R.ct.on = S; R.travel(S.j ? { x: 1.9, z: -21.6, yaw: 0.6 } : { x: 0, z: -18.0, yaw: 0 }, 0, S.j ? 'לכס השופט…' : 'לאולם הדיונים…'); R.after(1.3, () => { bang(R); R.say('judge', S.j ? 'היום אתה השופט. אני אשב בצד, ואשתוק. כמעט.' : `תיק מספר ${100 + S.f.sum % 90}: ${S.f.kind}. נשמע!`, 3); }); R.after(3.6, () => (S.j ? rule(R, S) : hear(R, S))); }
/** שלב בערעור */
function hear(R, S) {
  if (R.ct.on !== S) return; const [q, A] = HEAR[S.n], mood = day(R) % 3, L = A.map((t, i) => ({ label: t, item: { name: t, note: ['קצר ולעניין', 'בנימוס', 'עם חיוך'][i], verb: 'לומר', art: button(['קצר', 'נימוס', 'חיוך'][i], '#c99b52') }, run: () => { S.said = 1; const k = i === mood ? 2 : i === 1 ? 1 : 0; S.s += k; R.sfx(k === 2 ? 'ding' : k ? 'place' : 'clank', { volume: 0.4 }); R.say('judge', k === 2 ? ['הא. יפה אמרת.', 'את זה אהבתי. ממשיכים.', 'רשמתי. בעט הטוב.'][S.n] : k ? ['נו, שמענו.', 'בסדר. לא מבריק, בסדר.', 'נגיד.'][S.n] : ['הממ. לא היום.', 'את הסבתא שלי זה לא היה משכנע.', 'השעון מתקתק, אדוני.'][S.n], 2.6); next(R, S); } }));
  if (S.n === 1 && R.ct.file && !S.used) L.push({ label: 'להציג את הראיה', item: { name: 'להציג את הראיה', note: 'הצילום מהארכיון', verb: 'להציג', art: button('תיק', '#8a6a3a') }, run: () => { S.used = 1; S.s += 2; R.sfx('ding'); R.say('judge', 'עץ? לפני רמזור? …זה באמת עץ יפה.', 3); next(R, S); } });
  R.menu(q, L, 'side'); watch(R, S, () => { R.toast('השופט: "שתיקה כהודאה." הערעור נסגר, אפשר לנסות שוב.'); });
}
/** הלוח נסגר בלי בחירה: הדיון נגמר, ולא נשארים תקועים */
function watch(R, S, end) { S.said = 0; const n = S.n; const off = R.every(0.3, () => { if (R.ct.on !== S || S.said || S.n !== n) { off(); return; } if (!R.api('city').rooms().menu()) { off(); R.ct.on = null; end(); } }); }
function next(R, S) {
  S.n++; if (S.n < 3) { R.after(2.6, () => hear(R, S)); return; }
  R.after(2.4, () => { bang(R); const win = S.s >= 5 ? 1 : S.s >= 3 ? 0.5 : 0, back = Math.round(S.f.sum * win); S.f.done = win === 1 ? 'זכית' : win ? 'חצי חזר' : 'נדחה'; R.ct.on = null; if (back) { R.earn(back, 'appeal'); R.sfx('cheer', { volume: 0.4 }); R.emit('court:won', { sum: back, full: win === 1 }); } R.redraw('fines'); R.say('judge', win === 1 ? `הערעור התקבל! ₪${back} חוזרים אליך. וסע לאט.` : win ? `חצי צודק, חצי קנס: ₪${back} חוזרים. ולרמזור מגיעה התנצלות.` : 'הערעור נדחה. הקנס נשאר, והשיעור בחינם.', 5.5); });
}
/** שופט ליום אחד */
function rule(R, S) {
  if (R.ct.on !== S) return; const [t, q, A] = CASES[(S.n + day(R)) % 3]; R.toast(q, 'talk', 6500);
  R.menu(t, A.map(([a, b], i) => ({ label: a, item: { name: a, note: q, verb: 'לפסוק', art: button('אבג'[i], '#c99b52') }, run: () => { S.said = 1; bang(R); R.after(0.5, () => R.toast(b, 'info', 4200)); S.n++; if (S.n < 3) R.after(3.0, () => rule(R, S)); else R.after(3.0, () => { R.ct.on = null; const p = R.mem.judged !== day(R); if (p) { R.mem.judged = day(R); R.earn(24, 'judge'); } R.say('judge', `שלושה תיקים, ואיש לא צעק. ${p ? 'קח ₪24, ואת הפטיש תשאיר.' : 'הכיסא יזכור אותך.'}`, 5); }); } })), 'side'); watch(R, S, () => {});
}
