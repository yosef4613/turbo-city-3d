// השכרת הרכב מבפנים (r9-inside): אולם עם שלושה רכבים אמיתיים, קיר מפתחות, מפת העיר ומכונת שטיפה של רכב אחד עקשן.
// ליד כל רכב או בדלפק: בוחרים רכב ושעות, משלמים פיקדון, והרכב מחכה בחוץ. ההחזרה והאיחור: rental_shop.js.
import { m } from './kit_mat.js';
import { sheetStep } from './civic_build.js';
import { cityMap } from './kit_signs.js';
import { realCars, carInfo } from './dealer_cars.js';
import { button } from './upstairs.js';
import { PI, C, txt, fill, drum, fl, vn, hider, mug, coats } from './up_parts.js';

const NV = fl('#12324a', { gloss: 0.35 }), OR = fl('#f2a33a', { gloss: 0.4 }), CR = m('terrazzo', '#e2dccd', { gloss: 0.7 });
const SHOW = [{ type: 'hatch', color: '#2f86b8', at: [-6.4, -4.6, 0.45] }, { type: 'jeep', color: '#3f6b52', at: [6.4, -4.6, -0.45] }, { type: 'sport', color: '#d8402c', at: [-6.4, -11.4, 1.25] }];
export default (place) => {
  const rent = place.rent, L = SHOW.map((s) => ({ ...s, y: 0.12, info: carInfo(s.type) }));
  const hours = (R, f) => { const no = rent.why(f, 3); if (no) { R.sfx('clank', { volume: 0.4 }); R.say('boss', no + '.', 4.5); return; } R.menu(`${f.name}: לכמה זמן?`, [3, 6, 12].map((n) => ({ label: `${n} שעות — ₪${f.rate * n}`, item: { name: `${n} שעות`, note: `₪${f.rate * n} שכירות, ועוד ₪${f.dep} פיקדון שחוזר`, price: f.rate * n + f.dep, verb: 'לשכור', art: button(String(n), '#f2a33a') }, run: () => { const r = rent.take(f, n); R.sfx(r.ok ? 'ding' : 'clank'); if (!r.ok) { R.say('boss', r.text + '.', 4); return; } R.rt.key = 1; hider(R)('key', false); R.say('boss', `${r.text}. שעה בשעון היא דקה אצלך. סע בזהירות!`, 6); R.redraw('board'); } }))); };
  const fleet = (R) => { if (rent.info()) { const q = rent.info(); return `${q.name} בחוץ. נשארו ${Math.max(0, Math.round(q.left * 60))} דקות בשעון`; } const F = rent.fleet(); R.menu('איזה רכב לוקחים?', F.map((f) => ({ label: f.name, item: { name: f.name, note: `₪${f.rate} לשעה · פיקדון ₪${f.dep}`, verb: 'לבחור', art: { car: { type: f.type, color: f.color } } }, run: () => { R.after(0.15, () => hours(R, f)); } }))); };
  function hall(K) {
    // במות לרכבים, פסי חנייה, ותקרת קורות עם שלטי כיוון
    for (const s of L) K.put([s.at[0], s.at[1], s.at[2]], s.info.w + 0.5, s.info.len + 0.4, 1.4, (g) => { g.box(0, 0, 0, s.info.w + 1.2, 0.1, s.info.len + 1.1, NV, { bev: 0.02 }); g.box(0, 0.1, 0, s.info.w + 1.0, 0.015, s.info.len + 0.9, CR); for (const q of [-1, 1]) g.box(q * (s.info.w / 2 + 0.56), 0.03, 0, 0.03, 0.05, s.info.len + 1.0, fl('#ffd08a', { glow: 1 })); });
    L.forEach((s) => { const c = Math.cos(s.at[2]), n = Math.sin(s.at[2]), side = s.at[0] < 0 ? 1 : -1, lx = side * (s.info.w / 2 + 1.0), lz = -s.info.len / 2 + 0.2, x = s.at[0] + lx * c - lz * n, z = s.at[1] + lx * n + lz * c, f = rent.fleet().find((q) => q.type === s.type) || { name: '', rate: 0 }; K.put([x, z, PI], 0.4, 0.3, 1.2, (g) => { g.box(0, 0, 0, 0.4, 0.04, 0.3, C.dark); g.box(0, 0.04, 0.03, 0.06, 0.9, 0.05, C.dark); g.box(0, 0.88, 0, 0.78, 0.54, 0.05, NV, { bottom: true, bev: 0.015 }); }); K.sign({ x, z: z + 0.035, y: 0.91, w: 0.72, h: 0.48, yaw: PI, key: 'rent-' + s.type, draw: (g, w, h) => { fill(g, w, h, '#fdf6e6'); g.fillStyle = '#12324a'; g.fillRect(0, 0, w, h * 0.36); txt(g, f.name, w / 2, h * 0.19, h * 0.19, '#fdf1d6', 'center', 800, w * 0.92); txt(g, `₪${f.rate}`, w / 2, h * 0.6, h * 0.34, '#d8702c', 'center', 900); txt(g, 'לשעה', w / 2, h * 0.87, h * 0.13, '#44525e', 'center', 600); } }); });
    // דלפק, לוגו וקיר מפתחות
    K.counter([3.2, -12.0, PI], { w: 5.4, color: '#12324a', body: '#e9e2d0', top: '#f3ece0', glow: '#ffc46b', n: 2, pcs: 2 }); K.sign({ x: 3.2, z: -14.86, y: 2.5, w: 6.2, h: 1.6, yaw: PI, px: 768, key: 'rent-logo', draw: (g, w, h) => { fill(g, w, h, '#12324a'); if (!place.logo || !place.logo(g, w - h * 1.3, h * 0.05, h * 1.2, h * 0.9)) txt(g, 'ר', w - h * 0.65, h / 2, h * 0.7, '#f2a33a'); txt(g, 'השכרת הרכב', (w - h * 1.3) / 2, h * 0.4, h * 0.34, '#fdf1d6', 'center', 900, w * 0.64); txt(g, 'קח מפתח, תחזיר סיפור', (w - h * 1.3) / 2, h * 0.76, h * 0.15, '#f2a33a', 'center', 600); } });
    K.put([3.2, -14.8, PI], 0, 0, 0, (g) => { g.box(0, 1.15, 0, 5.6, 1.15, 0.06, vn('#b9814b'), { bottom: true, bev: 0.02 }); for (let i = 0; i < 18; i++) for (let j = 0; j < 3; j++) { const x = -2.5 + i * 0.294, y = 2.18 - j * 0.35; g.cyl(x, y, -0.05, 0.014, 0.014, 0.03, C.brass, 6); if ((i * 5 + j * 3) % 7 === 0) continue; g.box(x, y - 0.12, -0.05, 0.02, 0.1, 0.008, C.steel); g.box(x, y - 0.24, -0.055, 0.07, 0.12, 0.02, fl(['#f2a33a', '#2f86b8', '#d8402c', '#3f8a5a'][(i + j) % 4], { gloss: 0.4 }), { bev: 0.006 }); } });
    K.prop('key', [2.2, -12.2, 0.4], (g) => { g.box(0, 0, 0, 0.11, 0.025, 0.19, OR, { bev: 0.006 }); g.box(0, 0, -0.17, 0.03, 0.015, 0.16, C.steel); g.rod([-0.03, 0.01, 0.1], [0.03, 0.01, 0.15], 0.01, C.brass, 5); }, { y: 1.09 });
    // מפת העיר החיה עם מקום ההחזרה, ולוח המצב
    K.tv(K.wall('e', 10.6, 0.04), { w: 3.6, h: 2.6, y: 0.95, fps: 0.5, px: 640, id: 'map', draw: cityMap({ title: 'לאן נוסעים?', marks: () => [{ x: place.x, z: place.z, color: '#f2a33a', label: 'מחזירים כאן', blink: true }] }) });
    K.tv(K.wall('w', 7.0, 0.04), { w: 2.8, h: 1.7, y: 1.4, id: 'board', fps: 1, draw: (g, w, h) => { const q = rent.info(); fill(g, w, h, '#0b2233'); txt(g, q ? 'הרכב שלך' : 'איך זה עובד', w / 2, h * 0.14, h * 0.13, '#f2a33a'); if (q) { txt(g, q.name, w / 2, h * 0.42, h * 0.17, '#ffffff', 'center', 800, w * 0.9); const mm = Math.max(0, Math.round(q.left * 60)); txt(g, `נשאר: ${Math.floor(mm / 60)}:${String(mm % 60).padStart(2, '0')}`, w / 2, h * 0.7, h * 0.18, q.left < 1 ? '#ff9a8a' : '#8dffc0'); } else ['1. בוחרים רכב ושעות', '2. נוסעים לאן שרוצים', '3. מחזירים לרחבה, והפיקדון חוזר'].forEach((s, i) => txt(g, s, w * 0.94, h * (0.38 + i * 0.21), h * 0.105, '#e6eef4', 'right', 600, w * 0.88)); } });
    // פינת המתנה: צמיג־שולחן, ספות ומכונת קפה; ועמדת שטיפה עם מברשות
    K.put([0.2, -4.4, 0], 1.0, 1.0, 0.5, (g) => { for (let i = 0; i < 2; i++) { g.cyl(0, i * 0.2, 0, 0.44, 0.48, 0.1, C.rubber, 24); g.cyl(0, 0.1 + i * 0.2, 0, 0.48, 0.44, 0.1, C.rubber, 24); } g.cyl(0, 0.4, 0, 0.5, 0.5, 0.03, fl('#dfeef0', { gloss: 0.9 }), 26); mug(g, 0.18, 0.43, 0.08, '#f2a33a'); }); K.sofa([0.2, -6.0, PI], { w: 2.1, color: '#12324a' }); K.rug(0.2, -4.6, 3.6, 3.4, { color: '#f2a33a' });
    K.vending(K.wall('e', 6.2, 0.45), { color: '#d8702c' }); K.plant([-9.3, -0.8, 0], { s: 1.6, pot: '#12324a' }); K.plant([9.3, -0.8, 0], { s: 1.6, pot: '#12324a' }); coats(K, 'w', 1.6, '#b9814b');
    K.put([-8.8, -13.2, 0], 1.2, 1.2, 2.9, (g) => { g.box(0, 0, 0, 1.2, 0.2, 1.2, C.dark); g.box(-0.5, 0.2, 0, 0.16, 2.9, 0.5, NV); g.box(0, 2.9, 0, 1.2, 0.2, 0.6, NV, { bottom: true }); }); K.prop('brush', [-8.7, -13.2, 0], (g) => { drum(g, 0, 0, 0, 0.01, 0.01, 'x', C.steel); g.cyl(0, 0, 0, 0.05, 0.05, 2.6, C.steel, 8); for (let i = 0; i < 9; i++) for (let k = 0; k < 9; k++) { const a = (k / 9) * 2 * PI + i * 0.35; g.rod([0, 0.15 + i * 0.29, 0], [Math.cos(a) * 0.42, 0.12 + i * 0.29, Math.sin(a) * 0.42], 0.035, fl(i % 2 ? '#2f86b8' : '#f2a33a'), 4); } }, { y: 0.25 });
  }
  return {
    id: place.id, style: 'lobby', storeys: [{ id: 'g', y: 0, h: 5, rooms: [{ id: 'hall', name: 'אולם ההשכרה', r: [-10, -15, 10, 0], h: 5, floor: m('terrazzo', '#d9d3c4', { gloss: 0.75 }), wall: m('plaster', '#eef0ea'), dado: NV, dadoH: 0.9, rail: OR, base: C.dark, ceil: m('wood', '#c99a66'), windows: [{ side: 's', a: 0.5, b: 7.6, y0: 0.3, y1: 4.2 }, { side: 's', a: 12.4, b: 19.5, y0: 0.3, y1: 4.2 }], lamps: [-6.4, 0, 6.4].flatMap((x) => [-3.4, -8, -12.4].map((z) => ({ x, z, w: 0.7, d: 0.7, y: 3.9, round: true, power: 1.5, range: 7, color: '#fff0d6' }))) }], doors: [{ at: [0, 0], w: 3.0, h: 2.7, kind: 'slide' }] }],
    furnish: { hall },
    async models({ ctx: c, pause }) { const r = await realCars(L, { env: c.api('render').envMap(), pause, sync: !!(c.sync ?? c.test) }); return [{ obj: r.group, dispose: r.dispose }]; },
    people: [
      { id: 'boss', role: 'seller', v: 6, room: 'hall', at: [2.2, -12.9, PI], do: 'talk', name: 'ישראל מההשכרה', title: 'מכיר כל שריטה בשם', lines: ['לשכור זה כמו לקנות, רק שאתה לא צריך למכור אחר כך.', 'הפיקדון חוזר. תמיד! …אם הרכב חוזר. תמיד.', 'בין שלוש לשתים־עשרה שעות. שעה בשעון, דקה אצלך.'] },
      { id: 'cl2', role: 'clerk', v: 5, room: 'hall', at: [4.4, -12.9, PI], do: 'type', extra: true },
      { id: 'w', role: 'worker', v: 8, room: 'hall', at: [-7.6, -13.6, -PI / 2], name: 'דודי מהשטיפה', lines: ['המברשת מסתובבת, אני שר, והרכב יוצא מתבייש מרוב נקי.', 'מצאתי במושב האחורי: שבע שקיות, כובע אחד, ואת המפתח של עצמי.'] },
      { id: 'tour', role: 'visitor', v: 10, room: 'hall', at: [7.8, -10.2, PI / 2], name: 'תייר עם מפה', lines: ['המפה אומרת ימינה. הבן אומר שמאלה. אני שוכר עם נהיגה ישר.'], extra: true },
    ],
    actions: [
      { id: 'desk', room: 'hall', at: [3.2, -10.7], r: 2.0, first: true, text: () => (rent.info() ? 'לבדוק את ההשכרה' : 'לשכור רכב'), sub: () => (rent.info() ? rent.info().name : 'לפי שעות, והפיקדון חוזר'), run: fleet },
      ...L.map((s, i) => ({ id: 'car' + i, room: 'hall', at: [s.at[0], s.at[1]], r: s.info.len / 2 + 1.6, text: 'לשכור את הרכב הזה', sub: () => { const f = rent.fleet().find((q) => q.type === s.type); return f ? `${f.name} · ₪${f.rate} לשעה` : ''; }, run: (R) => { if (rent.info()) return fleet(R); const f = rent.fleet().find((q) => q.type === s.type); if (f) hours(R, { ...f, color: s.color }); } })),
      { id: 'keys', room: 'hall', at: [0.2, -4.5], r: 1.8, text: 'לנוח ולשתות קפה', run: (R) => { R.sit({ x: 0.2, z: -5.95, yaw: PI, sit: true }); return 'קפה על חשבון הבית, על שולחן מצמיג אמיתי.'; } },
    ],
    start(R) { R.rt = {}; hider(R)('key', true); },
    step(R, dt) { sheetStep(R, false); const b = R.props.brush; if (b) b.rotation.y += dt * 2.6; },
  };
};
