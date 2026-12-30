// בית הכנסת החדש (r8-shuls): לבן ובהיר — עץ בהיר, קיר זכוכית, חלונות גבוהים וצרים, ארון קודש מואר מאחור, ומבואה עם כיור, קפה ולוח. עזרת הנשים: יציע סגור מעל המבואה.
import { m } from './kit_mat.js';
import * as S from './shul_parts.js';
import { createDay, boardRows, nextPrayer } from './shul_day.js';

const T = { wood: '#cfa06a', wood2: '#a97a48', cloth: '#2f6f86', par: ['#2f7389', '#235a6c'], step: '#f1ece0', col: '#f6f2e8', frame: '#f6f3ea', wall: '#f8f5ee', curtain: '#f3ead6', chair: '#2f6f86', tile: '#dfeaea', pad: '#3f8296', inner: '#8d6b45', floor: '#cfa06a' }, PI = Math.PI, X = 2;
const white = m('plaster', '#faf7f0');
export default (pl) => {
  const C = {}, P = {}, night = !!(pl.night && pl.night()), seat = (p, i) => ({ ...p.seats[i] }), st = (p, i) => ({ ...p.stand[i] });
  const folk = [
    { id: 'chazan', look: S.LOOKS.avrech2, name: 'שלמה', tallit: true, pray: () => ({ ...P.amud.stand }), gather: () => seat(P.R[0], 0), learn: () => ({ ...seat(P.T1, 0), do: 'talk' }), lines: ['עברנו לשכונה כשעוד היו כאן מנופים. היום יש מניין בכל שעה.', 'תסתכל על הקיר הצבעוני בשעת בוקר. כל הרצפה מתמלאת צבעים.'] },
    { id: 'rav', look: S.LOOKS.rav, role: 'elder', name: 'הרב', tallit: true, pray: () => ({ x: X - 2.1, z: -20.7, yaw: 0 }), learn: () => seat(P.L[0], 5), lines: ['ברוך הבא לשכונה. בניין חדש, קהילה חמה.'] },
    { id: 'shamash', look: S.LOOKS.shamash, role: 'elder', name: 'ר׳ יענקל השמש', pray: () => st(P.L[6], 5), learn: () => ({ x: -0.6, z: -6.6, yaw: PI * 0.8 }), lines: ['הסידורים הגיעו היום בתיבה. צריך לחלק אותם על הספסלים.', 'פה הכול חדש. אפילו המפתח שלי עוד מבריק.', 'אם נגמר החלב בפינת הקפה — זה לא אני. זה המניין של שמונה וחצי.'] },
    { id: 'avrech', look: S.LOOKS.avrech, tallit: true, pray: () => st(P.L[0], 2), learn: () => seat(P.T1, 2) }, { id: 'abba', look: S.LOOKS.abba, tallit: true, pray: () => st(P.R[1], 1), learn: () => ({ x: 7.6, z: -1.6, yaw: 0.6 }), name: 'אבי', lines: ['הבן שלי סופר את החלונות הצבעוניים בכל פעם שאנחנו באים. התשובה תמיד אותה תשובה.'] }, { id: 'yeled', look: S.LOOKS.yeled, role: 'boy', pray: () => st(P.R[1], 2), learn: () => ({ x: 8.5, z: -1.9, yaw: -1.2 }) },
    { id: 'baal', look: S.LOOKS.baal, tallit: true, pray: () => st(P.L[1], 4), learn: null }, { id: 'saba', look: S.LOOKS.saba, role: 'elder', tallit: true, pray: () => st(P.R[0], 3), learn: null }, { id: 'bochur', look: S.LOOKS.bochur, pray: () => st(P.L[2], 1), learn: () => seat(P.R[3], 1) }, { id: 'bochur2', look: S.LOOKS.bochur2, pray: () => st(P.R[2], 4), learn: () => seat(P.R[3], 2) }, { id: 'bochur3', look: S.LOOKS.bochur3, pray: () => st(P.L[3], 3), learn: null },
    { id: 'av2', look: S.LOOKS.avrech, tallit: true, pray: () => st(P.R[3], 0), learn: null, extra: true }, { id: 'av3', look: S.LOOKS.baal, pray: () => st(P.L[4], 5), learn: null, extra: true },
  ];
  const D = createDay('fresh', pl, C, folk); let left = 0; const SID = [[P, 'L', 5, 5], [P, 'R', 5, 0], [P, 'L', 2, 5], [P, 'R', 2, 0]], at = (i) => { const [p, k, r, s] = SID[i], q = p[k][r].seats[s]; return { x: q.x, z: q.z + 0.42 }; };
  const give = [{ id: 'sidbox', room: 'foyer', at: [-1.9, -3.6], r: 1.35, text: 'לקחת סידורים לחלוקה', sub: 'לעזור לשמש', when: (R) => D.free(R) && !D.doneToday(R, 'sidurim') && !left, run: (R) => { left = 4; R.props.stack.hidden = false; R.carry('stack'); R.sfx('place', { volume: 0.3 }); return 'מניחים ארבע חבילות על הספסלים, לאורך המעבר'; } },
    ...[0, 1, 2, 3].map((i) => ({ id: 'sid' + i, room: 'hall', get at() { return P.L ? [i % 2 ? X + 1.35 : X - 1.35, at(i).z - 0.5] : [900, 0]; }, r: 1.35, first: true, text: 'להניח סידורים', when: (R) => left > 0 && R.carrying() && R.props['sidur' + i].hidden, run: (R) => { R.props['sidur' + i].hidden = false; R.sfx('place', { volume: 0.3 }); if (--left === 0) { const o = R.carry(null); if (o) o.hidden = true; D.helped(R, 'sidurim'); return null; } return `נשארו ${left}`; } }))];
  const lampRow = (x, z0, z1, n, p) => Array.from({ length: n }, (_, i) => ({ x, z: z0 + ((z1 - z0) * i) / (n - 1), w: 0.12, d: 2.2, power: p, range: 4.2, color: '#fff6e2' }));
  return {
    calm: true, style: 'lobby', ambience: [{ id: 'crowd', volume: 0.02 }],
    storeys: [{ id: 'g', y: 0, h: 7.2, rooms: [
      { id: 'foyer', name: 'המבואה', r: [-6.6, -5, 10.6, 0], h: 3.1, floor: m('terrazzo', '#e9e3d6'), wall: white, dado: null, base: m('veneer', '#cfa06a'), ceil: m('slats', '#d9b483'), lamps: 'spot', lampStep: 2.6, windows: [{ side: 's', a: 0.5, b: 7.6, y0: 0.35, y1: 2.8 }], glass: [{ side: 'n', a: 0.5, b: 6.2, y0: 0.5, y1: 2.6 }, { side: 'n', a: 11.2, b: 16.7, y0: 0.5, y1: 2.6 }] },
      { id: 'hall', name: 'היכל בית הכנסת', r: [-6.6, -23.4, 10.6, -5], h: 7.2, floor: m('herring', '#dcb887', { gloss: 0.4 }), wall: white, walls: { n: m('stone', '#efe4cc') }, dado: null, base: m('veneer', '#cfa06a'), ceil: m('plaster', '#fcfaf5'), light: 1.1, lamps: [...lampRow(-2.8, -8, -20.5, 5, 0.9), ...lampRow(6.8, -8, -20.5, 5, 0.9), { x: X, z: -14, hide: true, w: 0.4, d: 0.4, power: 1.1, range: 5 }, { x: X, z: -21.8, hide: true, w: 0.4, d: 0.4, power: 1.5, range: 5 }] },
    ], doors: [{ at: [0, 0], w: 2.4, h: 2.62, kind: 'slide' }, { at: [X, -5], w: 3, h: 2.7, kind: 'open', frame: true, frameColor: '#a97a48' }] }],
    furnish: {
      foyer(K) {
        S.washing(K, K.wall('w', 1.3, 0.27), T, 1.5); C.wash = { at: [-5.4, -1.3], room: 'foyer' };
        K.screen({ x: -2.5, z: -0.1, y: 1.0, w: 0.66, h: 1.32, yaw: 0, px: 256, fps: 0.5, draw: S.zmanim('לוח הזמנים', () => boardRows('fresh', pl.ctx.clock.day), (t) => nextPrayer('fresh', pl.ctx.clock.day, t)) }); C.board = { at: [-2.5, -0.95], room: 'foyer' };
        S.tzedaka(K, 1.75, -0.4, 0, T); C.box = { at: [1.75, -1.15], room: 'foyer' }; K.prop('coin', [1.75, -0.4, 0], (g) => g.cyl(0, 0, 0, 0.026, 0.026, 0.008, S.GOLD, 12), { y: 1.4 });
        K.kitchen(K.wall('e', 2.6, 0.32), { w: 2.6, color: '#efe9dc', top: '#cfa06a', up: false }); C.tea = { at: [9.4, -2.6], room: 'foyer' }; P.T1 = S.studyTable(K, 6.3, -2.5, 0, T, { w: 2.4, n: 2 }); K.plant([9.9, -0.55, 0], { s: 1.2 }); K.plant([-6.05, -4.45, 0], { s: 1.3 }); K.plant([3.2, -0.5, 0], { s: 0.9 });
        // מתלה לכובעים ולמעילים, ותיבת הסידורים
        K.put(K.wall('w', 3.8, 0.04), 0, 0, 0, (g) => { g.box(0, 1.72, 0, 1.7, 0.12, 0.04, m('veneer', T.wood), { bottom: true }); for (let i = 0; i < 5; i++) { const u = -0.7 + i * 0.35; g.rod([u, 1.75, -0.02], [u, 1.73, -0.13], 0.012, S.GOLD, 5); if (i % 2 === 0) { g.box(u, 1.02, -0.1, 0.26, 0.7, 0.1, m('fabric', ['#1f2229', '#2b3140', '#33302c'][i >> 1]), { bev: 0.03 }); } else { g.cyl(u, 1.7, -0.16, 0.17, 0.17, 0.02, m('flat', '#16171b'), 16); g.cyl(u, 1.72, -0.16, 0.105, 0.095, 0.12, m('flat', '#16171b'), 14); } } });
        K.box([-2.6, -3.7, 0.12], 0.8, 0.42, 0.55, m('panel', '#c9a06a')); K.put([-2.6, -3.7, 0.12], 0, 0, 0, (g) => { for (let i = 0; i < 6; i++) S.book(g, -0.25 + (i % 3) * 0.25, 0.42 + (i > 2 ? 0.05 : 0), i > 2 ? 0.02 : 0, i % 2 ? '#23405f' : '#2f6f86'); });
        K.prop('stack', [-2.6, -3.7, 0], S.pile(8, 1), { y: 0.44 }); C.seats = [{ ...P.T1.seats[1], room: 'foyer', learn: true }, { ...P.T1.seats[3], room: 'foyer', learn: true }];
        C.piles = [{ at: [5.0, -3.3], room: 'foyer' }]; K.prop('pile0', [5.35, -2.5, 0.2], S.pile(4), { y: 0.76 });
      },
      hall(K) {
        // קיר המזרח: הילה מוארת מאחורי הארון
        K.put([X, -23.3, PI], 0, 0, 0, (g) => { S.half(g, 0, 3.1, 0, 3.05, m('flat', '#ffeec6', { glow: 0.95 }), 24); g.plane(0, 0, 0.0, 6.1, 3.1, m('flat', '#ffeec6', { glow: 0.95 })); S.half(g, 0, 3.1, -0.05, 2.9, m('slats', '#d3a873'), 24); g.plane(0, 0, -0.05, 5.8, 3.1, m('slats', '#d3a873')); });
        S.ark(K, X, -23.25, T, { w: 3.4, h: 4.6 }); P.amud = S.amud(K, X + 2.6, -21.4, T); S.bimah(K, X, -14.2, T, { w: 2.3, d: 2.3 }); S.runner(K, X, -20.1, 2.4, 1.9, '#2f7389', '#e6d7b4');
        P.L = []; P.R = []; for (let i = 0; i < 7; i++) { const z = -18.9 + i * 1.7, o = { desk: !i, back: i < 6, n: 6 }; P.L.push(S.pew(K, X - 5, z, 0, 4.8, T, o)); P.R.push(S.pew(K, X + 5, z, 0, 4.8, T, o)); }
        for (const x of [-6.52, 10.52]) for (const [i, z] of [-7.4, -10.6, -13.8, -17, -20.2].entries()) S.window_(K, { x, z, yaw: x < 0 ? PI / 2 : -PI / 2 }, 0.9, 1.35, 4.9, i % 2 ? 'blue' : 'green', i + (x < 0 ? 0 : 5), night, T);
        for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -5.8 - i * 3.2; K.put([s < 0 ? -6.5 : 10.5, z, s < 0 ? PI / 2 : -PI / 2], 0, 0, 0, (g) => { g.box(0, 0, -0.06, 0.16, 7.2, 0.22, m('veneer', T.wood)); }); }
        for (const x of [-3.9, 7.9]) S.bookcase(K, { x, z: -23.3 + 0.28, yaw: PI }, 3, 2.7, T);
        S.chandelier(K, X, -14.2, 4.6, 1.15, 14); S.chandelier(K, X, -9.4, 4.8, 0.7, 10); S.gallery(K, -6.6, 10.6, -5, 1.1, 3.15, 6.5, T, {});
        C.shelf = [{ at: [-3.9, -22.0], room: 'hall' }, { at: [7.9, -22.0], room: 'hall' }, { at: [-2.6, -22.0], room: 'hall' }]; for (const [i, x] of [[0, -4.5], [1, 7.5], [2, -3.2]]) K.prop('shelved' + i, [x, -22.93, PI], S.row(9, i), { y: 1.3 });
        C.piles.push({ at: [X - 1.9, -11.6], room: 'hall' }, { at: [X + 1.9, -16.7], room: 'hall' }); K.prop('pile1', [X - 2.95, -11.7, 0.3], S.pile(3, 2), { y: 0.985 }); K.prop('pile2', [X + 2.95, -16.8, -0.2], S.pile(4, 4), { y: 0.985 });
        for (let i = 0; i < 4; i++) { const p = at(i); K.prop('sidur' + i, [p.x, p.z, 0], (g) => { for (let k = 0; k < 4; k++) S.book(g, 0, k * 0.047, 0, k % 2 ? '#23405f' : '#2f6f86'); }, { y: 0.985 }); }
        C.seats.push(...[[P.L, 6, 5], [P.R, 6, 0], [P.L, 4, 5], [P.R, 4, 0], [P.L, 1, 5], [P.R, 1, 0]].map(([a, r, i]) => ({ ...a[r].seats[i], room: 'hall', learn: true }))); C.pray = { x: X, z: -7.4, yaw: 0, room: 'hall' };
      },
    },
    people: D.people, actions: D.acts(give), start(R) { D.start(R); left = 0; const did = D.doneToday(R, 'sidurim') || D.shabbat(); R.props.stack.hidden = true; for (let i = 0; i < 4; i++) R.props['sidur' + i].hidden = !did; }, step: D.step, frame: D.frame, stop: D.stop,
  };
};
