// בית הכנסת הישן (r8-shuls): כיפה מצוירת מעל הבימה, ארבעה עמודים וקשתות, ספסלים לאורך הקירות שפונים אל הבימה, חלונות קשת גבוהים, ויציע סגור מעל הכניסה.
import { m } from './kit_mat.js';
import * as S from './shul_parts.js';
import { createDay, boardRows, nextPrayer } from './shul_day.js';

const T = { wood: '#7a5236', wood2: '#46301f', cloth: '#1d4a6a', par: ['#1f5274', '#163a54'], motif: 'star', step: '#e3d8bf', col: '#efe7d4', frame: '#efe4cb', wall: '#f2ead6', curtain: '#e6dcc0', chair: '#6b4630', tile: '#a9cfcd', pad: '#2c6a78' }, PI = Math.PI;
const plaster = m('plaster', '#f6efdf'), teal = m('tile', '#6fa9ab'), CZ = -9.4;
export default (pl) => {
  const C = {}, P = {}, night = !!(pl.night && pl.night()), seat = (p, i) => ({ ...p.seats[i] }), st = (p, i) => ({ ...p.stand[i], yaw: 0 });
  const folk = [
    { id: 'chazan', look: S.LOOKS.bochur3, name: 'דוד', tallit: false, pray: () => ({ ...P.amud.stand }), gather: () => seat(P.W1, 4), learn: () => seat(P.T1, 1), lines: ['בערב יש כאן מניין של בחורים, ואני החזן. מאז הבוקר אני חוזר על הניגון בראש.', 'ההד מתחת לכיפה גדול. מספיק ללחוש, וכולם שומעים.'] },
    { id: 'rav', look: S.LOOKS.rav, role: 'elder', name: 'הרב', tallit: true, pray: () => ({ x: -1.9, z: -14.9, yaw: 0 }), learn: () => seat(P.W1, 5), lines: ['שלום וברכה. הבניין ישן, אבל הלימוד בו חדש בכל יום.'] },
    { id: 'shamash', look: S.LOOKS.shamash, role: 'elder', name: 'ר׳ נחמן השמש', pray: () => st(P.E2, 0), learn: () => ({ x: 1.95, z: -3.7, yaw: PI * 1.1 }), lines: ['את המנורות על העמודים מדליקים כאן ביד, אחת אחת. ככה זה תמיד היה.', 'שש בבוקר, חושך בסמטה, ורק החלונות שלנו מאירים. אין מראה יפה מזה.', 'מי שמחפש אותנו, אומרים לו: עד סוף סמטת הפנסים, ומשם רואים את הכיפה.'] },
    { id: 'saba', look: S.LOOKS.saba, role: 'elder', name: 'סבא משה', tallit: true, pray: () => st(P.W1, 2), learn: () => seat(P.W1, 2), lines: ['כשהייתי ילד ספרתי את הפסים בכיפה. עשרים וארבעה. תספור גם אתה.'] },
    { id: 'avrech', look: S.LOOKS.avrech, tallit: true, pray: () => st(P.W1, 4), learn: () => ({ ...seat(P.T2, 0), do: 'talk' }) }, { id: 'avrech2', look: S.LOOKS.avrech2, tallit: true, pray: () => st(P.E1, 4), learn: () => seat(P.T2, 2) },
    { id: 'abba', look: S.LOOKS.abba, tallit: true, pray: () => st(P.E1, 1), learn: null }, { id: 'yeled', look: S.LOOKS.yeled, role: 'boy', pray: () => st(P.E1, 2), learn: null },
    { id: 'baal', look: S.LOOKS.baal, tallit: true, pray: () => st(P.W2, 3), learn: null }, { id: 'bochur', look: S.LOOKS.bochur, pray: () => st(P.W2, 1), learn: () => seat(P.T1, 3) }, { id: 'bochur2', look: S.LOOKS.bochur2, pray: () => st(P.E2, 3), learn: null },
    { id: 'av2', look: S.LOOKS.avrech, tallit: true, pray: () => st(P.E2, 1), learn: null, extra: true }, { id: 'av3', look: S.LOOKS.baal, pray: () => st(P.W2, 0), learn: null, extra: true },
  ];
  const D = createDay('old', pl, C, folk), POST = [[-2.55, CZ + 2.35], [2.55, CZ + 2.35], [-2.55, CZ - 2.35], [2.55, CZ - 2.35]];
  const lamp = (i) => ({ id: 'lamp' + i, room: 'hall', at: [POST[i][0] * 1.32, POST[i][1]], r: 1.05, text: 'להדליק את המנורה', sub: 'לעזור לשמש', when: (R) => D.free(R) && R.props['flame' + i].hidden, run: (R) => { R.work(1.3, 'מדליקים', () => { R.props['flame' + i].hidden = false; R.sfx('pop', { volume: 0.25 }); if ([0, 1, 2, 3].every((k) => !R.props['flame' + k].hidden)) D.helped(R, 'lamps'); }); } });
  return {
    calm: true, style: 'lobby', ambience: [{ id: 'crowd', volume: 0.02 }],
    storeys: [{ id: 'g', y: 0, h: 7, rooms: [
      { id: 'hall', name: 'היכל בית הכנסת', r: [-8, -17.2, 8, 0], h: 7, floor: m('checker', '#d9e2da', { gloss: 0.5 }), wall: plaster, dado: teal, dadoH: 1.5, rail: m('marble', '#e9dcc0'), base: m('marble', '#46666a'), ceil: plaster, ceilHole: [-2.95, CZ - 2.95, 2.95, CZ + 2.95], light: 1.2,
        lamps: [{ x: 0, z: CZ, hide: true, w: 0.4, d: 0.4, power: 1.5, range: 6 }, ...[[-5.4, -5], [5.4, -5], [-5.4, -13.2], [5.4, -13.2]].map(([x, z]) => ({ x, z, hide: true, w: 0.4, d: 0.4, power: 1, range: 4.6 })), { x: 0, z: -16, hide: true, w: 0.4, d: 0.4, power: 1.2, range: 4 }, { x: -4.6, z: -1.9, w: 0.32, d: 0.32, y: 2.55, round: true, power: 0.9, range: 3, color: '#ffdfa0' }, { x: 4.6, z: -1.9, w: 0.32, d: 0.32, y: 2.55, round: true, power: 0.9, range: 3, color: '#ffdfa0' }] },
    ], doors: [{ at: [0, 0], w: 2.4, h: 2.62, kind: 'double', frameColor: '#46301f' }] }],
    furnish: {
      hall(K) {
        S.ark(K, 0, -17.2, T, { w: 3.3, h: 5.1 }); P.amud = S.amud(K, 2.5, -15.6, T); S.bimah(K, 0, CZ, T, { w: 2.7, d: 2.6 }); S.runner(K, 0, -13.7, 2.2, 2.4, '#1f5274', '#c9a24a');
        // ארבעה עמודים, קשתות ביניהם, והכיפה
        const mb = m('marble', '#ece3cf'), ar = m('plaster', '#e9dcbd'); for (const [x, z] of POST) { K.solid(x, z, 0.46, 0.46, 0, 6); K.put([x, z, 0], 0, 0, 0, (g) => { g.box(0, 0, 0, 0.56, 0.34, 0.56, m('marble', '#5b8a8c'), { bev: 0.03 }); g.cyl(0, 0.34, 0, 0.2, 0.17, 3.7, mb, 18); g.cyl(0, 0.34, 0, 0.25, 0.21, 0.14, S.GOLD, 18); g.cyl(0, 3.95, 0, 0.18, 0.3, 0.34, S.GOLD, 18); g.box(0, 4.29, 0, 0.66, 0.16, 0.66, mb, { bottom: true, bev: 0.02 }); }); }
        for (const [x, z, yaw] of [[0, CZ + 2.35, 0], [0, CZ - 2.35, PI], [-2.55, CZ, PI / 2], [2.55, CZ, -PI / 2]]) K.put([x, z, yaw], 0, 0, 0, (g) => { const R = Math.abs(yaw) === PI / 2 ? 2.05 : 2.25; for (const q of [0, 1]) { g.yaw = yaw + q * PI; g.c = Math.cos(g.yaw); g.s = Math.sin(g.yaw); S.arch(g, 0, 4.45, -0.16, R, R + 0.32, 0.32, ar, 18); S.arch(g, 0, 4.45, -0.18, R + 0.02, R + 0.09, 0.02, S.GOLD, 18); } });
        dome(K);
        // ספסלים לאורך הקירות, פונים אל הבימה
        const f = PI / 2; P.W1 = S.pew(K, -7.35, -6.6, f, 4.3, T, { n: 6 }); P.W2 = S.pew(K, -5.35, -6.6, f, 4.3, T, { desk: true, back: false, n: 6 }); P.E1 = S.pew(K, 7.35, -6.6, -f, 4.3, T, { n: 6 }); P.E2 = S.pew(K, 5.35, -6.6, -f, 4.3, T, { desk: true, back: false, n: 6 });
        P.W3 = S.pew(K, -7.35, -12.3, f, 4.3, T, { n: 6 }); P.W4 = S.pew(K, -5.35, -12.3, f, 4.3, T, { desk: true, back: false, n: 6 }); P.E3 = S.pew(K, 7.35, -12.3, -f, 4.3, T, { n: 6 }); P.E4 = S.pew(K, 5.35, -12.3, -f, 4.3, T, { desk: true, back: false, n: 6 });
        for (const x of [-7.92, 7.92]) for (const [i, z] of [-4.6, -9.45, -14.4].entries()) S.window_(K, { x, z, yaw: x < 0 ? PI / 2 : -PI / 2 }, 1.5, 1.95, 4.0, 'blue', i + (x < 0 ? 0 : 3), night, T); for (const x of [-4.9, 4.9]) S.window_(K, { x, z: -17.12, yaw: PI }, 1.5, 1.95, 4.0, 'blue', x < 0 ? 6 : 7, night, T);
        S.chandelier(K, 0, CZ, 5.0, 1.25, 16); for (const [x, z] of [[-5.4, -5], [5.4, -5], [-5.4, -13.2], [5.4, -13.2]]) S.chandelier(K, x, z, 4.4, 0.55, 8);
        S.gallery(K, -8, 8, 0, 2.7, 3.0, 6.3, T, { posts: [-2.2, 2.2, -7.6, 7.6] });
        // מתחת ליציע: שולחנות לימוד, ארונות ספרים, כיור, קופה ולוח
        P.T1 = S.studyTable(K, -5.2, -2.0, 0, T, { w: 2.5, n: 2 }); P.T2 = S.studyTable(K, 5.0, -2.0, 0, T, { w: 2.5, n: 2 }); for (const [a, b] of [[2.6, 0], [13.4, 1]]) { S.bookcase(K, K.wall('s', a, 0.2), 3.6, 2.7, T); void b; }
        S.washing(K, K.wall('w', -2.0, 0.27), T, 1.0); C.wash = { at: [-6.75, -2.0], room: 'hall' };
        K.screen({ x: 1.92, z: -0.1, y: 1.02, w: 0.62, h: 1.24, yaw: 0, px: 256, fps: 0.5, draw: S.zmanim('לוח הזמנים', () => boardRows('old', pl.ctx.clock.day), (t) => nextPrayer('old', pl.ctx.clock.day, t)) }); C.board = { at: [1.95, -0.9], room: 'hall' };
        S.tzedaka(K, -1.9, -0.36, 0, T); C.box = { at: [-1.9, -1.1], room: 'hall' }; K.prop('coin', [-1.9, -0.36, 0], (g) => g.cyl(0, 0, 0, 0.026, 0.026, 0.008, S.GOLD, 12), { y: 1.4 });
        POST.forEach(([x, z], i) => { const s = Math.sign(x); K.put([x, z, 0], 0, 0, 0, (g) => { g.rod([s * 0.18, 2.1, 0], [s * 0.42, 2.0, 0], 0.016, S.GOLD, 6); g.cyl(s * 0.44, 1.98, 0, 0.03, 0.1, 0.1, S.GOLD, 12); g.cyl(s * 0.44, 2.08, 0, 0.075, 0.06, 0.2, m('flat', '#cfe6e4', { gloss: 0.8 }), 10, { noTop: true }); }); K.prop('flame' + i, [x + s * 0.44, z, 0], (g) => { g.ball(0, 0.07, 0, 0.045, 0.085, 0.045, S.FLAME, 8, 6); g.ball(0, 0.08, 0, 0.09, 0.12, 0.09, m('flat', '#ffd38a', { glow: 0.9 }), 9, 7); }, { y: 2.08 }); });
        C.piles = [{ at: [-3.6, -2.0], room: 'hall' }, { at: [3.35, -2.0], room: 'hall' }, { at: [-3.85, -5.1], room: 'hall' }]; K.prop('pile0', [-4.35, -2.0, 0.2], S.pile(4), { y: 0.76 }); K.prop('pile1', [4.15, -2.0, -0.2], S.pile(3, 2), { y: 0.76 }); K.prop('pile2', [-4.53, -5.1, PI / 2], S.pile(4, 3), { y: 0.985 });
        C.shelf = [{ at: [-3.3, -0.95], room: 'hall' }, { at: [3.3, -0.95], room: 'hall' }, { at: [-7.0, -0.95], room: 'hall' }]; for (const [i, x] of [[0, -4.2], [1, 4.3], [2, -6.2]]) K.prop('shelved' + i, [x, -0.42, 0], S.row(9, i), { y: 1.3 });
        C.seats = [...[[P.W2, 3], [P.W2, 1], [P.E2, 3], [P.E4, 3], [P.W4, 2], [P.W1, 0], [P.E1, 5]].map(([p, i]) => ({ ...p.seats[i], room: 'hall', learn: true })), { ...P.T1.seats[0], room: 'hall', learn: true }, { ...P.T2.seats[1], room: 'hall', learn: true }]; C.pray = { x: 0, z: -4.6, yaw: 0, room: 'hall' };
      },
    },
    people: D.people, actions: D.acts([0, 1, 2, 3].map(lamp)), start(R) { D.start(R); const lit = D.doneToday(R, 'lamps') || D.shabbat(); for (let i = 0; i < 4; i++) R.props['flame' + i].hidden = !lit; }, step: D.step, frame: D.frame, stop: D.stop,
  };
};
/** הכיפה מבפנים: מעבר מריבוע לעיגול, תוף עם אור רך, ועשרים וארבעה פסים עד הטבעת שבראש */
function dome(K) {
  const R = 2.95, h = 7, N = 24, c = [m('flat', '#2f7f8c', { glow: 0.3 }), m('flat', '#3d97a0', { glow: 0.3 })], gold = m('flat', '#e2b04a', { glow: 0.35 }), lit = m('flat', '#ffe9b8', { glow: 1 });
  K.put([0, CZ, 0], 0, 0, 0, (g) => {
    for (let i = 0; i < 32; i++) { const a = (i / 32) * 2 * PI, b = ((i + 1) / 32) * 2 * PI, sq = (t) => { const k = R / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))); return [Math.cos(t) * k, h, Math.sin(t) * k]; }, ci = (t) => [Math.cos(t) * R, h, Math.sin(t) * R]; g.quad(sq(a), sq(b), ci(b), ci(a), [0, -1, 0], m('plaster', '#f0e4c8'), [[0, 0], [0.6, 0], [0.6, 0.6], [0, 0.6]], 0.9); }
    const ringQ = (r0, y0, r1, y1, mt, n = 48) => { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, b = ((i + 1) / n) * 2 * PI, k = (a + b) / 2, up = y1 - y0, dn = r0 - r1, l = Math.hypot(up, dn) || 1; g.quad([Math.cos(a) * r0, y0, Math.sin(a) * r0], [Math.cos(b) * r0, y0, Math.sin(b) * r0], [Math.cos(b) * r1, y1, Math.sin(b) * r1], [Math.cos(a) * r1, y1, Math.sin(a) * r1], [(-Math.cos(k) * up) / l, -dn / l, (-Math.sin(k) * up) / l], typeof mt === 'function' ? mt(i) : mt, [[0, 0], [0.4, 0], [0.4, 0.4], [0, 0.4]], 1); } };
    ringQ(R, h, R, h + 0.16, gold); ringQ(R, h + 0.16, R, h + 0.9, m('plaster', '#f4ead2', { glow: 0.25 })); ringQ(R, h + 0.9, R - 0.12, h + 0.98, gold); ringQ(R - 0.12, h + 0.98, R - 0.12, h + 1.06, lit);
    for (let j = 0; j < 8; j++) { const t0 = (j / 8) * PI * 0.47, t1 = ((j + 1) / 8) * PI * 0.47, r = R - 0.12; ringQ(Math.cos(t0) * r, h + 1.06 + Math.sin(t0) * 2.5, Math.cos(t1) * r, h + 1.06 + Math.sin(t1) * 2.5, (i) => c[(i >> 1) % 2]); }
    for (let i = 0; i < N; i++) { const a = (i / N) * 2 * PI; let p = null; for (let j = 0; j <= 8; j++) { const t = (j / 8) * PI * 0.47, r = (R - 0.15) * Math.cos(t), q = [Math.cos(a) * r, h + 1.05 + Math.sin(t) * 2.47, Math.sin(a) * r]; if (p) g.rod(p, q, 0.022, gold, 4); p = q; } }
    const yt = h + 1.06 + Math.sin(PI * 0.47) * 2.5; g.flat(-0.32, -0.32, 0.32, 0.32, yt - 0.02, gold, false);
  });
}
