// לובי משותף לבניינים (r8-lobbies): bank — סניף בנק בקומת הקרקע של המגדלים, office — לובי משרדים, stairs — חדר מדרגות של בניין דירות.
// ארבע גרסאות (place.look) של צבע, רצפה וריהוט. הדלתות: lobby.place.js. אנשים: גברים בלבד. בלי אורות אמיתיים — האור של הערכה אפוי.
import { m } from './kit_mat.js';
import { liftDoor } from './kit_lift.js';

const PI = Math.PI, F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif';
const LOOK = [
  { wall: '#ece6d8', wood: '#8a5a33', ac: '#c79a45', floor: ['marble', '#d9d0bf'], seat: '#3f6b52', dark: '#26323a' },
  { wall: '#e3e9ec', wood: '#4e5d66', ac: '#4fb0c8', floor: ['terrazzo', '#c5cbcd'], seat: '#2f6f8a', dark: '#1d2f3c' },
  { wall: '#f1e7d6', wood: '#b0783f', ac: '#c8602f', floor: ['tile', '#cbb797'], seat: '#a8452f', dark: '#3a2a20' },
  { wall: '#dfe4dc', wood: '#5b4632', ac: '#7fa860', floor: ['terrazzo', '#b9bfb2'], seat: '#586f3f', dark: '#28331f' },
];
const FIRMS = ['אור־לב עורכי דין', 'מגדל הנתונים', 'שקד אדריכלים', 'הגפן ייעוץ', 'ים ומטען', 'קו ישר הנדסה', 'דפוס הכיכר', 'ברוש ביטוח', 'ניר ובניו חשבונאות', 'מפרש תוכנה', 'אבן יסוד', 'תבל נסיעות'];
const NAMES = ['לוי', 'כהן', 'מזרחי', 'פרידמן', 'אוחיון', 'ביטון', 'שפירא', 'אזולאי', 'רוזן', 'דהן', 'קליין', 'חדד', 'וייס', 'גבאי', 'הלל'];
const plate = (g, w, h, c, bar) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = bar; g.fillRect(0, 0, w, h * 0.13); g.direction = 'rtl'; g.textBaseline = 'middle'; };
/** שלט הקומות: שמות החברות לפי הבניין */
const floors = (seed, L) => (g, w, h) => {
  plate(g, w, h, L.dark, L.ac); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 ${h * 0.075}px ${F}`; g.fillText('מי בבניין', w / 2, h * 0.068);
  for (let i = 0; i < 7; i++) { const y = h * (0.215 + i * 0.112); if (i % 2) { g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, y - h * 0.056, w, h * 0.112); } g.fillStyle = L.ac; g.textAlign = 'center'; g.font = `800 ${h * 0.07}px ${F}`; g.fillText(String(7 - i), w * 0.9, y); g.fillStyle = '#f3efe4'; g.textAlign = 'right'; g.font = `500 ${h * 0.058}px ${F}`; g.fillText(FIRMS[(seed * 5 + i * 7) % FIRMS.length], w * 0.8, y, w * 0.74); }
};
const rates = (g, w, h, t) => {
  plate(g, w, h, '#10243a', '#e5cc99'); g.fillStyle = '#10243a'; g.textAlign = 'center'; g.font = `800 ${h * 0.09}px ${F}`; g.fillText('בנק המפרץ', w / 2, h * 0.07);
  [['חיסכון לחתונה', '3.1%'], ['הלוואה לעסק', '4.5%'], ['קרן גמ"ח', '0%']].forEach(([a, b], i) => { const y = h * (0.3 + i * 0.2); g.fillStyle = '#eaf1f6'; g.textAlign = 'right'; g.font = `500 ${h * 0.1}px ${F}`; g.fillText(a, w * 0.93, y, w * 0.6); g.fillStyle = '#e5cc99'; g.textAlign = 'left'; g.font = `800 ${h * 0.12}px ${F}`; g.fillText(b, w * 0.07, y); });
  g.fillStyle = '#7fd0a0'; g.fillRect(0, h * 0.94, w * ((t * 0.1) % 1), h * 0.03);
};
const LIFT = 'המעלית עולה רק עם כרטיס של הבניין';

function office(place, L) {
  const s = place.bid % 97, W = 7, D = 11;
  return {
    style: 'lobby',
    rooms: [{ id: 'lobby', name: 'לובי המשרדים', r: [-W, -D, W, 0], h: 4.2, floor: m(...L.floor), wall: m('plaster', L.wall), dado: m('veneer', L.wood), dadoH: 1.15, windows: [{ side: 's', a: 0.8, b: 4.6, y0: 0.4, y1: 3 }, { side: 's', a: 9.4, b: 13.2, y0: 0.4, y1: 3 }], lamps: 'spot' }],
    furnish(K) {
      K.counter([2.6, -7.4, PI], { w: 3.6, n: 1, color: L.wood, top: '#efe9dc', glow: L.ac, tex: 'veneer' });
      liftDoor(K, 'n', 3.4, 'מעלית א'); liftDoor(K, 'n', 6.2, 'מעלית ב');
      K.sign({ x: -6.84, z: -6.6, y: 1.05, w: 1.7, h: 2.1, yaw: PI / 2, draw: floors(s, L), px: 512, key: 'lobby-floors-' + (s % 12) + '-' + place.look });
      for (const z of [-2.2, -4.0]) K.sofa([-4.9, z, z < -3 ? PI : 0], { w: 2.0, tex: place.look % 2 ? 'fabric' : 'leather', color: L.seat }); K.rug(-4.9, -3.1, 3.2, 3.0, { color: L.ac });
      K.plant([6.3, -0.8, 0], { s: 1.4 }); K.plant([-6.3, -0.8, 0], { s: 1.4 }); K.plant([6.3, -10.2, 0], { s: 1.1 }); K.cooler([6.5, -3.4, -PI / 2]); K.clock(K.wall('e', 5.2, 0.03));
      // שני שערי כניסה לעובדים לפני המעליות
      for (const x of [-4.4, -2.6, -0.8]) K.put([x, -8.4, 0], 0.22, 1.1, 1.0, (g) => { g.box(0, 0, 0, 0.2, 1.0, 1.1, m('metal', '#b9c0c5', { gloss: 0.7 }), { bev: 0.02 }); g.box(0, 1.0, 0, 0.21, 0.02, 1.0, m('flat', L.ac, { glow: 0.6 })); });
    },
    people: [
      { id: 'guard', role: 'guard', v: 1 + (place.look % 3), room: 'lobby', at: [2.6, -8.3, PI], do: 'talk', name: 'השומר', lines: ['ברוך הבא. למי באת? השלט עם הקומות משמאל.', 'בבניין הזה אני מכיר כל נעל לפי הקול.', 'מעליות? רק עם כרטיס. ספה? לכל מי שעייף.'] },
      { id: 'man', role: 'clerk', v: 2 + (place.look % 3), room: 'lobby', roam: [[-1.8, -5.6, 0], [4.6, -4.6, PI / 2], [-3.4, -7.3, -PI / 2]], wait: [4, 9], name: 'עובד בבניין', lines: ['יש לי פגישה בקומה שבע. או שש. השלט יודע.'], extra: true },
    ],
    actions: [
      { id: 'floors', room: 'lobby', at: [-5.7, -6.6], r: 1.5, text: 'לקרוא את שלט הקומות', run: (R) => { R.shot({ x: -4.4, y: 1.9, z: -6.6, fov: 50 }, { x: -6.9, y: 2.05, z: -6.6 }, 3.4); } },
      { id: 'lift', room: 'lobby', at: [-2.2, -9.7], r: 1.6, text: 'להזמין מעלית', run: (R) => { R.sfx('ding'); R.say('guard', 'רגע, רגע! ' + LIFT + '.'); } },
      { id: 'rest', room: 'lobby', at: [-4.9, -3.1], r: 1.3, text: 'לשבת לנוח', run: (R) => { R.sit({ x: -4.9, z: -2.2, yaw: 0, sit: true }); } },
    ],
  };
}

function bank(place, L) {
  const W = 8, D = 12;
  return {
    style: 'lobby',
    rooms: [{ id: 'lobby', name: 'בנק המפרץ', r: [-W, -D, W, 0], h: 4.4, floor: m(...L.floor), wall: m('plaster', L.wall), dado: m('veneer', L.wood), dadoH: 1.2, windows: [{ side: 's', a: 0.8, b: 5.4, y0: 0.4, y1: 3.2 }, { side: 's', a: 10.6, b: 15.2, y0: 0.4, y1: 3.2 }], lamps: 'spot' }],
    furnish(K) {
      K.counter([0, -9.2, PI], { w: 8.4, n: 3, color: L.wood, top: '#efe9dc', glow: '#e5cc99', tex: 'veneer' });
      K.sign({ text: 'בנק המפרץ', x: 0, z: -11.84, y: 2.7, w: 4.6, h: 0.9, yaw: PI, bg: '#10243a', fg: '#e5cc99' });
      K.tv(K.wall('e', 3.2, 0.04), { w: 2.6, h: 1.7, y: 1.5, id: 'rates', fps: 1, draw: rates });
      K.rope([[-2.6, -7.2], [-2.6, -5.4], [2.6, -5.4], [2.6, -7.2]]);
      // הכספומטים
      for (const z of [-3.0, -4.5]) K.put([-7.6, z, PI / 2], 0.9, 0.7, 2.0, (g) => { g.box(0, 0, 0, 0.9, 2.0, 0.7, m('metal', '#1f3f5c', { gloss: 0.5 }), { bev: 0.03 }); g.box(0, 1.15, -0.36, 0.5, 0.36, 0.02, m('screen', '#bfe6ff', { glow: 0.8 }), { bottom: true }); g.box(0, 0.95, -0.4, 0.5, 0.08, 0.12, m('metal', '#c3c9ce'), { bottom: true }); g.box(0, 1.72, -0.36, 0.8, 0.16, 0.02, m('flat', '#e5cc99', { glow: 0.5 }), { bottom: true }); });
      for (const x of [4.2, 6.4]) K.sofa([x, -1.5, 0], { w: 1.8, tex: 'leather', color: L.seat }); K.rug(5.3, -2.4, 4.2, 2.2, { color: L.ac });
      K.desk([6.0, -6.4, -PI / 2], { w: 1.7, color: L.wood, body: L.dark, chair: L.seat }); K.plant([-7.2, -0.8, 0], { s: 1.4 }); K.plant([7.2, -11.2, 0], { s: 1.3 }); K.plant([-7.2, -11.2, 0], { s: 1.3 }); K.clock(K.wall('w', 9.4, 0.03));
    },
    people: [
      { id: 'teller', role: 'clerk', v: 1 + place.look, room: 'lobby', at: [0, -10.1, PI], do: 'talk', name: 'הפקיד, גבריאל', lines: ['בנק המפרץ, איך אפשר לעזור?', 'התור קצר היום. תיהנה ממנו.'] },
      { id: 'teller2', role: 'clerk', v: 5, room: 'lobby', at: [2.8, -10.1, PI], do: 'type' },
      { id: 'guard', role: 'guard', v: 1 + (place.look % 3), room: 'lobby', at: [2.4, -1.2, PI - 0.5], name: 'השומר', lines: ['יום טוב. הכספומטים משמאל, הדלפק ישר.', 'אני שומר על הדלת. הדלת שומרת על הכסף.'] },
      { id: 'wait', role: 'elder', v: 2, room: 'lobby', at: [1.2, -6.3, 0], extra: true },
    ],
    actions: [
      { id: 'atm', room: 'lobby', at: [-6.6, -3.7], r: 1.6, text: 'כספומט — לבדוק את היתרה', run: (R) => { R.sfx('click'); return `היתרה שלך: ₪${R.call('economy', 'money') || 0}`; } },
      { id: 'desk', room: 'lobby', at: [0, -7.9], r: 1.8, text: 'לדבר עם הפקיד', run: (R) => { R.menu('בנק המפרץ', [{ label: 'לבדוק את היתרה', item: { name: 'לבדוק את היתרה', note: 'הפקיד אומר כמה כסף יש לך', verb: 'לבדוק', art: { kind: 'coins' } }, run: () => { R.say('teller', `יש לך ₪${R.call('economy', 'money') || 0}. ושיהיה בברכה.`); } }, { label: 'נכסים למכירה בעיר', item: { name: 'נכסים למכירה בעיר', note: 'עסקים, דירות ומשרדים — נפתח בטלפון', verb: 'להראות לי', art: { kind: 'deed' } }, run: () => { R.call('ui', 'openPhone', 'business'); } }]); } },
      { id: 'rest', room: 'lobby', at: [5.3, -2.6], r: 1.4, text: 'לשבת לחכות', run: (R) => { R.sit({ x: 4.2, z: -1.5, yaw: 0, sit: true }); } },
    ],
  };
}

function stairs(place, L) {
  const W = 3.4, D = 8, s = place.bid % 13;
  const note = (g, w, h) => { plate(g, w, h, '#f4eddc', L.ac); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 ${h * 0.09}px ${F}`; g.fillText('ועד הבית', w / 2, h * 0.07); g.fillStyle = '#33291f'; g.textAlign = 'right'; g.font = `500 ${h * 0.085}px ${F}`; ['ניקיון המדרגות: יום שלישי', 'נא לא להשאיר עגלות', 'נמצא כובע. אצל ' + NAMES[s], 'שיעור בקומה 2, בשמונה'].forEach((t, i) => g.fillText('• ' + t, w * 0.95, h * (0.27 + i * 0.18), w * 0.9)); };
  return {
    style: 'wood',
    rooms: [{ id: 'lobby', name: 'חדר המדרגות', r: [-W, -D, W, 0], h: 3.1, floor: m(...L.floor), wall: m('plaster', L.wall), dado: m('tile', L.ac), dadoH: 1.1, lamps: 'spot' }],
    furnish(K) {
      liftDoor(K, 'n', 1.7, 'מעלית');
      // תיבות הדואר, עם שמות
      const p = K.wall('w', 3.0, 0.1); K.put([p.x, p.z, p.yaw], 2.1, 0.22, 1.7, (g) => { g.box(0, 0.75, 0, 2.1, 0.95, 0.2, m('veneer', L.wood), { bottom: true, bev: 0.01 }); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { g.box(-0.8 + i * 0.4, 0.8 + j * 0.3, -0.11, 0.36, 0.26, 0.02, m('metal', L.ac, { gloss: 0.6 }), { bottom: true }); g.box(-0.8 + i * 0.4, 0.98 + j * 0.3, -0.123, 0.22, 0.02, 0.01, m('flat', '#2a2118')); } });
      K.sign({ x: -3.24, z: -3.0, y: 1.78, w: 2.0, h: 0.3, yaw: PI / 2, text: 'דואר', bg: L.dark, fg: '#ffffff' });
      K.sign({ x: 3.24, z: -2.6, y: 1.2, w: 1.3, h: 1.0, yaw: -PI / 2, draw: note, px: 384, key: 'lobby-note-' + s + '-' + place.look });
      // גרם המדרגות: עולה אל קיר הסוף
      K.put([2.2, -6.1, 0], 2.2, 3.4, 2.6, (g) => { for (let i = 0; i < 11; i++) g.box(0, 0, 1.55 - i * 0.31, 2.2, 0.17 * (i + 1), 0.31, m('terrazzo', '#cfc8ba'), { bev: 0.01 }); for (const x of [-1.05]) { g.rod([x, 1.05, 1.6], [x, 2.85, -1.6], 0.03, m('metal', '#3a4046'), 6); for (let i = 0; i < 6; i++) g.rod([x, 0.17 * (i * 2 + 1), 1.55 - i * 0.62], [x, 1.08 + i * 0.35, 1.55 - i * 0.62], 0.014, m('metal', '#3a4046'), 5); } });
      K.bench(K.wall('w', 5.4, 0.35), { n: 2, color: L.seat }); K.plant([-2.9, -0.7, 0], { s: 1.0 }); K.plant([2.9, -0.7, 0], { s: 0.9 });
    },
    people: [
      { id: 'neighbor', role: s % 3 ? 'elder' : 'worker', v: 1 + place.look, room: 'lobby', at: [-1.5, -4.6, PI - 0.4], do: 'talk', name: s % 3 ? 'השכן מקומה 1, מר ' + NAMES[(s + 4) % NAMES.length] : 'השרת, נפתלי', lines: s % 3 ? ['שלום עליכם! אתה חדש בבניין?', 'המעלית עולה לאט. אבל היא יורדת עוד יותר לאט.', 'מחפש מישהו? השמות על התיבות.'] : ['המדרגות עוד רטובות, לאט לאט.', 'שלושים שנה אני מבריק את המעקה הזה.'] },
      { id: 'boy', role: 'boy', v: 1 + (s % 2), room: 'lobby', roam: [[0.2, -2.4, 0], [-1.2, -6.6, 0], [0.6, -4.2, PI]], wait: [3, 7], extra: true },
    ],
    actions: [
      { id: 'mail', room: 'lobby', at: [-2.2, -3.0], r: 1.3, text: 'לקרוא את השמות על התיבות', run: () => 'משפחות ' + [0, 3, 6, 9].map((i) => NAMES[(s + i) % NAMES.length]).join(', ') + '… ועוד אחת בלי שם' },
      { id: 'note', room: 'lobby', at: [2.2, -2.4], r: 1.3, text: 'לקרוא את לוח הוועד', run: (R) => { R.shot({ x: 1.6, y: 1.7, z: -2.6, fov: 46 }, { x: 3.4, y: 1.7, z: -2.6 }, 3.6); } },
      { id: 'up', room: 'lobby', at: [-0.6, -7.0], r: 1.3, text: 'להזמין מעלית', run: (R) => { R.sfx('ding'); return 'הדירות למעלה פרטיות. דופקים רק אצל מי שמכירים.'; } },
    ],
  };
}

export default (place) => {
  const L = LOOK[place.look], T = (place.type === 'bank' ? bank : place.type === 'office' ? office : stairs)(place, L), wide = place.type === 'stairs' ? 1.8 : 2.6;
  return { id: place.id, style: T.style, storeys: [{ id: 'g', y: 0, h: T.rooms[0].h, rooms: T.rooms, doors: [{ at: [0, 0], w: wide, h: 2.5, kind: 'slide' }] }], furnish: { lobby: T.furnish }, people: T.people, actions: T.actions, keep: true };
};
