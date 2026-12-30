// בית הכנסת בשוק (r8-shuls): צפוף וישן — קורות עץ, קירות אבן, ארונות ספרים עד למעלה, ספסלים צמודים, פינת קפה בכניסה ויציע סגור לעזרת הנשים.
import { m } from './kit_mat.js';
import * as S from './shul_parts.js';
import { createDay, boardRows, nextPrayer } from './shul_day.js';

const T = { wood: '#7d4d2b', wood2: '#4f2f1a', cloth: '#7a1f2b', par: ['#84222f', '#5e1520'], step: '#d9c69e', col: '#e6d3a8', frame: '#dcc79a', wall: '#ead9b5', curtain: '#e2cfa4', chair: '#7a4a2a', tile: '#c9b98f' }, PI = Math.PI;
const stone = m('stone', '#e3cfa2'), plaster = m('plaster', '#f0e3c6');
export default (pl) => {
  const C = {}, P = {}, night = !!(pl.night && pl.night()), seat = (p, i) => ({ ...p.seats[i] }), st = (p, i) => ({ ...p.stand[i] });
  const folk = [
    { id: 'chazan', look: S.LOOKS.baal, role: 'other', name: 'ר׳ ברוך', tallit: true, pray: () => ({ ...P.amud.stand }), gather: () => seat(P.L[0], 5), learn: () => seat(P.L[0], 5), lines: ['אני מוכר תבלינים כאן ליד. באמצע היום סוגרים רגע את הדוכן ובאים למניין.', 'בשוק כולם מתווכחים על המחיר. כאן כולם מסכימים על השעה.'] },
    { id: 'rav', look: S.LOOKS.rav, role: 'elder', name: 'הרב', tallit: true, pray: () => ({ ...st(P.R[0], 0) }), learn: () => seat(P.R[0], 0), lines: ['שלום עליך. שב, יש מקום. בבית הכנסת הזה תמיד מוצאים עוד מקום אחד.', 'השולחן הזה ראה הרבה לומדים. אם תרצה ללמוד כמה דקות — הספרים כאן בשביל כולם.'] },
    { id: 'shamash', look: S.LOOKS.shamash, role: 'elder', name: 'ר׳ זלמן השמש', pray: () => st(P.L[3], 5), learn: () => ({ x: -1.95, z: -3.75, yaw: PI * 0.85 }), lines: ['ארבעים שנה אני פותח את הדלת הזאת בבוקר. המפתח כבר מכיר את היד.', 'אם תחזיר את הספרים מהשולחנות לארון, תעשה לי טובה גדולה.', 'הספסלים כאן זזים קצת מעצמם. טוב, לא מעצמם. בעזרת הילדים.'] },
    { id: 'saba', look: S.LOOKS.saba, role: 'elder', name: 'סבא אליהו', tallit: true, pray: () => st(P.R[1], 1), learn: () => seat(P.T1, 0), lines: ['אני גר מעל המאפייה. מתעורר לפני כולם, בגלל הריח.'] },
    { id: 'avrech', look: S.LOOKS.avrech, tallit: true, pray: () => st(P.L[1], 4), learn: () => ({ ...seat(P.T1, 2), do: 'talk' }) }, { id: 'avrech2', look: S.LOOKS.avrech2, tallit: true, pray: () => st(P.R[1], 3), learn: () => seat(P.L[1], 2) },
    { id: 'abba', look: S.LOOKS.abba, tallit: true, pray: () => st(P.R[2], 1), learn: null }, { id: 'yeled', look: S.LOOKS.yeled, role: 'boy', pray: () => st(P.R[2], 2), learn: null },
    { id: 'bochur', look: S.LOOKS.bochur, pray: () => st(P.L[2], 3), learn: () => seat(P.L[1], 3) }, { id: 'bochur3', look: S.LOOKS.bochur3, pray: () => st(P.L[2], 1), learn: null }, { id: 'bochur2', look: S.LOOKS.bochur2, pray: () => st(P.R[3], 2), learn: null },
    { id: 'baal2', look: S.LOOKS.baal, pray: () => st(P.L[0], 1), learn: null, extra: true }, { id: 'av3', look: S.LOOKS.avrech, pray: () => st(P.R[0], 4), learn: null, extra: true },
  ];
  const D = createDay('market', pl, C, folk);
  const bench = (i) => ({ id: 'bench' + i, room: 'hall', at: [[-6.9, -3.42], [6.9, -3.42]][i], r: 1.4, text: 'ליישר את הספסל', sub: 'השמש ישמח', when: (R) => D.free(R) && !D.doneToday(R, 'bench' + i), run: (R) => { const q = R.props['bench' + i]; R.work(1.4, 'מיישרים', () => { R.slide(q, { x: q.position.x, z: -3.28, yaw: 0 }, 0.8, () => { R.mem.did = { ...(R.mem.did || {}), ['bench' + i]: Math.floor(pl.ctx.clock.day) }; if (D.doneToday(R, 'bench0') && D.doneToday(R, 'bench1')) D.helped(R, 'benches'); }); R.sfx('place', { volume: 0.35 }); }); } });
  const loose = (g) => { const a = m('veneer', T.wood), b = m('veneer', T.wood2); g.box(0, 0.42, 0, 2, 0.06, 0.3, a, { bottom: true, bev: 0.015 }); for (const s of [-1, 1]) g.box(s * 0.82, 0, 0, 0.08, 0.42, 0.26, b); g.box(0, 0.14, 0, 1.6, 0.06, 0.05, b); };
  return {
    calm: true, style: 'wood', ambience: [{ id: 'crowd', volume: 0.025 }],
    storeys: [{ id: 'g', y: 0, h: 7, rooms: [
      { id: 'entry', name: 'הכניסה', r: [-2.6, -2.9, 2.6, 0], h: 2.95, floor: m('stone', '#c9b182', { gloss: 0.25 }), wall: stone, dado: null, base: m('stone', '#a98858'), ceil: m('wood', '#8a5a33'), lamps: [{ x: 0, z: -1.45, w: 0.26, d: 0.26, y: 2.6, round: true, power: 1.1, range: 3.4, color: '#ffdfa0' }] },
      { id: 'nook', name: 'פינת הלימוד', r: [-8.9, -2.9, -2.6, 0], h: 2.95, floor: m('wood', '#8f6038'), wall: plaster, dado: null, base: m('veneer', '#4f2f1a'), ceil: m('wood', '#8a5a33'), lamps: [{ x: -5.6, z: -1.5, w: 0.4, d: 0.4, y: 2.1, round: true, power: 1.2, range: 3.2, color: '#ffdfa0' }], windows: [{ side: 's', a: 0.85, b: 2.05, y0: 1.3, y1: 2.6 }, { side: 's', a: 3.95, b: 5.15, y0: 1.3, y1: 2.6 }] },
      { id: 'tea', name: 'פינת הקפה', r: [2.6, -2.9, 8.9, 0], h: 2.95, floor: m('checker', '#d9c7a0'), wall: plaster, dado: m('tile', '#c9b98f'), dadoH: 1.2, base: m('stone', '#a98858'), ceil: m('wood', '#8a5a33'), lamps: [{ x: 5.7, z: -1.5, w: 0.4, d: 0.4, y: 2.2, round: true, power: 1.2, range: 3.2, color: '#ffdfa0' }], windows: [{ side: 's', a: 1.15, b: 2.35, y0: 1.3, y1: 2.6 }, { side: 's', a: 4.25, b: 5.45, y0: 1.3, y1: 2.6 }] },
      { id: 'hall', name: 'היכל בית הכנסת', r: [-8.9, -12.6, 8.9, -2.9], h: 7, floor: m('stone', '#cdb486', { gloss: 0.3 }), wall: stone, walls: { n: m('plaster', '#f0dfb8') }, dado: null, base: m('stone', '#a98858'), ceil: m('wood', '#7a4f2c'), light: 1.3, lamps: [{ x: 0, z: -7.6, hide: true, w: 0.4, d: 0.4, power: 1.2, range: 5.2 }, { x: -5.2, z: -9.2, hide: true, w: 0.4, d: 0.4, power: 1, range: 4.4 }, { x: 5.2, z: -9.2, hide: true, w: 0.4, d: 0.4, power: 1, range: 4.4 }, { x: -5.2, z: -5.4, hide: true, w: 0.4, d: 0.4, power: 0.85, range: 3.8 }, { x: 5.2, z: -5.4, hide: true, w: 0.4, d: 0.4, power: 0.85, range: 3.8 }, { x: 0, z: -11.6, hide: true, w: 0.4, d: 0.4, power: 1.1, range: 3.6 }] },
    ], doors: [
      { at: [0, 0], w: 2.4, h: 2.62, kind: 'double', frameColor: '#4f2f1a' }, { at: [0, -2.9], w: 3.2, h: 2.75, kind: 'open', frame: true, frameColor: '#5d3720' }, { at: [-2.6, -1.45], w: 1.5, h: 2.35, kind: 'open', frame: true, frameColor: '#5d3720' }, { at: [2.6, -1.45], w: 1.5, h: 2.35, kind: 'open', frame: true, frameColor: '#5d3720' },
    ] }],
    furnish: {
      entry(K) {
        K.screen({ x: 2.6 - 0.1, z: -2.42, y: 1.02, w: 0.62, h: 1.24, yaw: -PI / 2, px: 256, fps: 0.5, draw: S.zmanim('לוח הזמנים', () => boardRows('market', pl.ctx.clock.day), (t) => nextPrayer('market', pl.ctx.clock.day, t)) }); C.board = { at: [1.9, -2.3], room: 'entry' };
        S.tzedaka(K, -2.2, -2.45, PI / 2, T); C.box = { at: [-1.5, -2.35], room: 'entry' }; K.prop('coin', [-2.2, -2.45, 0], (g) => g.cyl(0, 0, 0, 0.026, 0.026, 0.008, S.GOLD, 12), { y: 1.4 });
        S.runner(K, 0, -1.45, 1.7, 2.3, '#7a1f2b', '#c9a24a'); K.put([-2.45, -0.5, PI / 2], 0, 0, 0, (g) => { g.box(0, 1.7, 0, 0.6, 0.08, 0.05, m('veneer', T.wood2), { bottom: true }); for (const s of [-0.2, 0.05]) { g.rod([s, 1.7, -0.03], [s, 1.66, -0.12], 0.012, S.GOLD, 5); g.box(s, 1.0, -0.1, 0.2, 0.66, 0.09, m('fabric', s < 0 ? '#23252c' : '#3a4150'), { bev: 0.03 }); } });
      },
      nook(K) {
        P.T1 = S.studyTable(K, -5.7, -0.92, PI / 2, T, { w: 1.5, n: 2, d: 0.8 }); S.bookcase(K, K.wall('w', 1.45, 0.2), 2.4, 2.4, T); C.piles = [{ at: [-5.7, -2.15], room: 'nook' }]; K.prop('pile0', [-5.7, -1.52, 0.2], S.pile(4), { y: 0.76 });
        C.seats = [{ ...P.T1.seats[1], room: 'nook', learn: true }, { ...P.T1.seats[3], room: 'nook', learn: true }];
      },
      tea(K) {
        K.kitchen(K.wall('n', 3.6, 0.32), { w: 3, color: '#a8794a', top: '#d9c69e', up: false }); S.washing(K, K.wall('e', 1.5, 0.28), T, 1.1); C.wash = { at: [7.9, -1.5], room: 'tea' }; C.tea = { at: [6.4, -1.7], room: 'tea' };
        K.table([4.6, -0.6, 0], { w: 0.85, round: true, chairs: 0, color: T.wood, legs: T.wood2 }); K.put([4.6, -0.6, 0], 0, 0, 0, (g) => { for (const a of [0.5, 2.6, 4.4]) { g.cyl(Math.cos(a) * 0.28, 0.75, Math.sin(a) * 0.28, 0.035, 0.04, 0.08, m('flat', '#f7f3ea', { gloss: 0.4 }), 10); } g.cyl(0, 0.75, 0, 0.12, 0.14, 0.05, m('flat', '#c9853e'), 12); }); K.put([6.6, -2.55, PI], 0, 0, 0, (g) => { g.cyl(0, 0.92, 0, 0.13, 0.13, 0.34, m('metal', '#c98a4a', { gloss: 0.8 }), 14); g.ball(0, 1.28, 0, 0.12, 0.05, 0.12, m('metal', '#c98a4a'), 12, 6); g.rod([0, 1.0, -0.13], [0, 0.98, -0.2], 0.012, S.GOLD, 5); });
      },
      hall(K) {
        S.ark(K, 0, -12.6, T, { w: 3, h: 4.7 }); P.amud = S.amud(K, 2.35, -11.35, T); S.bimah(K, 0, -7.6, T, { w: 2.4, d: 2.3 }); S.runner(K, 0, -9.7, 2.0, 1.3, '#7a1f2b', '#c9a24a');
        P.L = []; P.R = []; for (let i = 0; i < 4; i++) { const z = -9.4 + i * 1.65; if (i < 3) { P.L.push(S.pew(K, -5, z, 0, 4.6, T, { desk: !i, n: 6 })); P.R.push(S.pew(K, 5, z, 0, 4.6, T, { desk: !i, n: 6 })); } else { P.L.push(S.pew(K, -5, z, 0, 4.6, T, { back: false, n: 6 })); P.R.push(S.pew(K, 5, z, 0, 4.6, T, { back: false, n: 6 })); } }
        for (const [s, us] of [['w', [1.9, 4.7, 7.5]], ['e', [2.2, 5.0, 7.8]]]) us.forEach((u, i) => S.bookcase(K, K.wall(s, u, 0.2), 2.6, 3.2 - (i % 2) * 0.35, T));
        for (const [x, k] of [[-6.6, 0], [-3.6, 1], [3.6, 2], [6.6, 3]]) S.window_(K, { x, z: -12.52, yaw: PI }, 1.35, 2.7, 2.9, 'warm', k, night, T);
        for (const s of [-1, 1]) for (const z of [-10.6, -6.2]) K.put([s * 8.82, z, s < 0 ? PI / 2 : -PI / 2], 0, 0, 0, (g) => { g.box(0, 4, 0, 0.1, 0.4, 0.06, S.GOLD); g.rod([0, 4.2, -0.02], [0, 4.1, -0.26], 0.014, S.GOLD, 5); g.cyl(0, 4.1, -0.28, 0.05, 0.08, 0.14, S.GOLD, 10); g.ball(0, 4.32, -0.28, 0.07, 0.11, 0.07, S.GLOW, 9, 7); });
        K.put([0, -7.75, 0], 0, 0, 0, (g) => { for (let i = 0; i < 5; i++) g.box(0, 6.62, -4.2 + i * 2.1, 17.8, 0.38, 0.3, m('wood', '#5d3a20'), { bottom: true, noTop: true }); for (const s of [-1, 1]) g.box(s * 5.2, 6.4, 0, 0.26, 0.22, 9.6, m('wood', '#6b4426'), { bottom: true, noTop: true }); });
        S.chandelier(K, 0, -7.6, 4.3, 0.95, 12); for (const s of [-1, 1]) S.chandelier(K, s * 5.2, -8.4, 4.1, 0.6, 8);
        S.gallery(K, -8.9, 8.9, -2.9, 1.5, 3.0, 6.2, T, { posts: [-2.3, 2.3] });
        for (const i of [0, 1]) K.prop('bench' + i, [i ? 6.9 : -6.9, -3.42, i ? 0.32 : -0.36], loose);
        C.shelf = [{ at: [-7.85, -6.2], room: 'hall' }, { at: [7.85, -6.2], room: 'hall' }, { at: [-7.85, -9.2], room: 'hall' }]; C.piles.push({ at: [-2.1, -8.6], room: 'hall' }, { at: [2.1, -5.1], room: 'hall' }); K.prop('pile1', [-2.95, -8.98, 0.3], S.pile(3, 2), { y: 0.985 }); K.prop('pile2', [2.95, -5.68, -0.2], S.pile(4, 4), { y: 0.985 });
        for (const [i, x, z, y, yaw] of [[0, -8.55, -6.2, 1.32, PI / 2], [1, 8.55, -6.2, 1.32, -PI / 2], [2, -8.55, -9.2, 1.32, PI / 2]]) K.prop('shelved' + i, [x + (x < 0 ? 0.1 : -0.1), z, yaw], S.row(9, i), { y });
        C.seats.push(...[[P.L, 2, 5], [P.L, 1, 5], [P.R, 2, 0], [P.R, 1, 0], [P.R, 0, 5], [P.L, 0, 0]].map(([a, r, i]) => ({ ...a[r].seats[i], room: 'hall', learn: true }))); C.pray = { x: 2.0, z: -4.0, yaw: 0, room: 'hall' };
      },
    },
    people: D.people, actions: D.acts([bench(0), bench(1)]), start(R) { D.start(R); for (const i of [0, 1]) if (D.doneToday(R, 'bench' + i) || D.shabbat()) { const q = R.props['bench' + i]; q.position.z = -3.28; q.rotation.y = 0; } }, step: D.step, frame: D.frame, stop: D.stop,
  };
};
