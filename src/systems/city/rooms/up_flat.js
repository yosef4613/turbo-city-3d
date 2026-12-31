// דירה של שכן (r9-inside): המעלית של בניין הדירות עולה אליה, ובעל הבית מזמין פנימה. סלון עם הנוף האמיתי, וחדר נוסף.
// חמישה סוגים, לכל אחד עבודה אחת: שען — מכוונים שעון ישן; משפחה גדולה — מחליפים נורה בחושך; ג׳ונגל — משקים, והצמחים גדלים; מטבח — הופכים פנקייקים באוויר; שיפוצים — צובעים קיר.
// מי שלקח חבילה מהלובי (lobby.js) מוסר אותה כאן.
import { m } from './kit_mat.js';
import * as A from './apt_parts_c.js';
import { PI, C, txt, fill, hider, ease, clamp, lerp, disc, setAt, fl, vn, game, gameSay, endGame, dropGame, coats, gameStep, once, did, lift, liftAct, parcelProp, parcelStart, giveAct, wall3, pend, ladder, mug } from './up_parts.js';

const LOOK = [
  { wall: '#f1e6d2', wood: '#9a6a3e', ac: '#c8602f', floor: ['herring', '#b98a5c'], soft: '#3f6b52', rug: '#c8602f' },
  { wall: '#dfe8e6', wood: '#c9a87c', ac: '#2f8fa8', floor: ['wood', '#c49a68'], soft: '#2f6f8a', rug: '#e8b93a' },
  { wall: '#f4ead8', wood: '#6a4226', ac: '#b8433a', floor: ['tile', '#d8c3a0'], soft: '#7a2f3a', rug: '#4f7f9a' },
  { wall: '#e8ecdf', wood: '#b0783f', ac: '#6f9a45', floor: ['wood', '#a87a4c'], soft: '#5a6f3a', rug: '#d8a24a' },
];
/** חלה, נרות ופרחים לא כאן: רק מה שיש בכל בית */
const books = (K, side, u, w = 1.6, h = 2.1, c = '#6a4226') => K.shelf(K.wall(side, u, 0.2), { w, h, kind: 'books', color: c });

// ================= השען =================
function clocks(place, L) {
  const face = (hh, mm, c, style) => (g, w, h) => { fill(g, w, h, L.wall); const r = w / 2 - 2; g.fillStyle = c; g.beginPath(); if (style % 3 === 1) g.roundRect(2, 2, w - 4, h - 4, 14); else if (style % 3 === 2) for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.393; g[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(a) * r * 1.03, h / 2 + Math.sin(a) * r * 1.03); } else g.arc(w / 2, h / 2, r, 0, 7); g.fill(); g.fillStyle = '#fbf7ea'; g.beginPath(); g.arc(w / 2, h / 2, r * 0.8, 0, 7); g.fill(); g.strokeStyle = '#2a2118'; for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.lineWidth = i % 3 ? 2 : 5; g.beginPath(); g.moveTo(w / 2 + Math.sin(a) * r * 0.64, h / 2 - Math.cos(a) * r * 0.64); g.lineTo(w / 2 + Math.sin(a) * r * 0.74, h / 2 - Math.cos(a) * r * 0.74); g.stroke(); } const hand = (a, l, lw) => { g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.sin(a) * r * l, h / 2 - Math.cos(a) * r * l); g.stroke(); }; hand(((hh % 12) + mm / 60) * 0.5236, 0.4, 8); hand((mm / 60) * 6.283, 0.62, 5); };
  const GX = 2.2, GZ = -8.72, FY = 1.86, tt = (v) => { const h = Math.floor(v) % 12 || 12, q = Math.floor((v % 1) * 60); return `${h}:${String(q).padStart(2, '0')}`; };
  return {
    side: 'הסדנה', sstyle: { floor: m('wood', '#8a5f3c') },
    main(K) {
      // קיר השעונים: עשרים וארבעה, ואף אחד לא מסכים עם השני
      const cs = ['#8a5a33', '#2f5f7a', '#b8433a', '#3f6b52', '#c9a24a', '#24292f']; for (let i = 0; i < 24; i++) { const s = 0.36 + ((i * 7) % 5) * 0.06, u = 0.85 + (i % 8) * 0.95 + ((i * 3) % 4) * 0.05, y = 0.95 + Math.floor(i / 8) * 0.72 + ((i * 5) % 3) * 0.05, p = K.wall('w', u, 0.0); K.sign({ x: p.x + 0.04, z: p.z, y, w: s, h: s, yaw: p.yaw, px: 128, key: 'up-ck' + i + place.look, draw: face((i * 5) % 12, (i * 17) % 60, cs[i % 6], i) }); K.put({ x: p.x, z: p.z, yaw: p.yaw }, 0, 0, 0, (g) => { if (i % 3 === 1) { g.box(0, y - 0.3, 0, s * 0.5, 0.31, 0.06, vn(cs[i % 6]), { bottom: true }); g.box(0, y - 0.25, -0.032, s * 0.3, 0.2, 0.004, C.black); g.rod([0, y - 0.06, -0.036], [0.03, y - 0.2, -0.036], 0.006, C.brass, 5); g.ball(0.03, y - 0.21, -0.036, 0.03, 0.03, 0.01, C.brass, 8, 5); } }); }
      // השעון הגדול: ארון עץ, מטוטלת, ולוח שעונים שיוסף מכוון
      K.put([GX, GZ + 0.05, PI], 0.8, 0.5, 2.4, (g) => { const w = vn('#6a3a20', { gloss: 0.5 }), d = vn('#4a2814', { gloss: 0.5 }); g.box(0, 0, 0, 0.82, 0.42, 0.46, w, { bev: 0.02 }); g.box(0, 0.42, 0, 0.6, 1.08, 0.38, d); for (const s of [-1, 1]) g.box(s * 0.27, 0.42, -0.2, 0.07, 1.08, 0.04, w); g.box(0, 1.46, 0, 0.84, 0.82, 0.46, w, { bev: 0.02 }); g.box(0, 2.28, 0, 0.94, 0.07, 0.54, d, { bev: 0.02 }); g.cyl(0, 2.35, 0, 0.1, 0.02, 0.18, C.brass, 12); disc(g, 0, FY, -0.236, 0.34, 'z', -1, C.brass, 30); disc(g, 0, FY, -0.24, 0.305, 'z', -1, fl('#fbf7ea', { glow: 0.18 }), 30); for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.rod([Math.sin(a) * 0.25, FY + Math.cos(a) * 0.25, -0.243], [Math.sin(a) * 0.285, FY + Math.cos(a) * 0.285, -0.243], i % 3 ? 0.005 : 0.011, C.black, 4); } });
      K.prop('hh', [GX, GZ + 0.3, PI], (g) => { g.box(0, -0.03, 0, 0.022, 0.19, 0.006, C.black, { bottom: true }); }, { y: FY }); K.prop('mh', [GX, GZ + 0.3, PI], (g) => { g.box(0, -0.04, -0.008, 0.014, 0.29, 0.006, C.black, { bottom: true }); g.ball(0, 0, -0.01, 0.02, 0.02, 0.01, C.brass, 8, 5); }, { y: FY }); K.prop('pend', [GX, GZ + 0.27, PI], (g) => { g.rod([0, 0, 0], [0, -0.72, 0], 0.008, C.brass, 5); disc(g, 0, -0.76, -0.01, 0.09, 'z', -1, C.brass, 20); }, { y: 1.42 });
      // הקוקיות: שלוש דלתות קטנות על הקיר
      for (let i = 0; i < 3; i++) { K.put(K.wall('e', 3.0 + i * 1.0, 0.08), 0, 0, 0, (g) => { const w = vn('#7a4a2a'); g.box(0, 1.55, 0, 0.5, 0.5, 0.2, w, { bottom: true }); g.quad([0.34, 2.02, -0.13], [0, 2.32, -0.13], [0, 2.32, 0.1], [0.34, 2.02, 0.1], [0.6, 0.8, 0], fl(L.ac), [[0, 0], [0.4, 0], [0.4, 0.2], [0, 0.2]]); g.quad([0, 2.32, -0.13], [-0.34, 2.02, -0.13], [-0.34, 2.02, 0.1], [0, 2.32, 0.1], [-0.6, 0.8, 0], fl(L.ac), [[0, 0], [0.4, 0], [0.4, 0.2], [0, 0.2]]); g.quad([0.25, 2.05, -0.101], [-0.25, 2.05, -0.101], [0, 2.28, -0.101], [0, 2.28, -0.101], [0, 0, -1], w, [[0, 0], [0.5, 0], [0.25, 0.3], [0.25, 0.3]]); disc(g, 0, 1.75, -0.104, 0.15, 'z', -1, fl('#fbf7ea'), 20); g.box(0, 1.97, -0.103, 0.13, 0.13, 0.004, C.black, { bottom: true }); g.rod([-0.08, 1.55, -0.05], [-0.08, 1.1, -0.05], 0.004, C.brass, 4); g.cyl(-0.08, 1.02, -0.05, 0.02, 0.028, 0.1, vn('#4a2814'), 8, { bottom: true }); }); K.prop('ck' + i, { ...K.wall('e', 3.0 + i * 1.0, 0.08) }, (g) => { g.ball(0, 0, 0.02, 0.035, 0.04, 0.06, fl(['#3f8fc8', '#e8b93a', '#c8442f'][i]), 9, 6); g.ball(0, 0.04, -0.04, 0.028, 0.028, 0.028, fl(['#3f8fc8', '#e8b93a', '#c8442f'][i]), 8, 6); g.cyl(0, 0.035, -0.085, 0.001, 0.01, 0.02, fl('#e8842c'), 5); }, { y: 2.03 }); }
      K.sofa([-1.6, -3.4, 0], { w: 2.1, color: L.soft }); K.table([-1.6, -5.0, 0], { w: 1.1, d: 0.6, h: 0.44, color: L.wood }); K.put([-1.6, -5.0, 0], 0, 0, 0, (g) => { mug(g, -0.3, 0.44, 0, '#ffffff'); mug(g, 0.3, 0.44, 0.1, '#e8d6b0'); g.cyl(0, 0.44, 0, 0.14, 0.17, 0.03, C.white, 16); for (let i = 0; i < 5; i++) g.ball(Math.cos(i * 1.26) * 0.08, 0.49, Math.sin(i * 1.26) * 0.08, 0.035, 0.02, 0.035, fl('#c9924e'), 8, 5); }); K.rug(-1.6, -4.4, 3.4, 2.6, { color: L.rug }); K.plant([4.9, -8.4, 0], { s: 1.1 });
    },
    room2(K) {
      const w = K.wall('e', 4.4, 0.42); K.put(w, 3.4, 0.8, 1.5, (g) => { g.box(0, 0.78, 0, 3.4, 0.06, 0.8, vn('#a8733f'), { bev: 0.01, bottom: true }); for (const s of [-1, 1]) g.box(s * 1.45, 0, 0, 0.4, 0.78, 0.7, vn('#7a4a2a'), { back: m('drawers', '#7a4a2a', { scale: 0.5 }), front: m('drawers', '#7a4a2a', { scale: 0.5 }) }); for (let i = 0; i < 9; i++) { const x = -1.3 + i * 0.32, z = (i % 3) * 0.16 - 0.2; g.cyl(x, 0.84, z, 0.07 - (i % 3) * 0.015, 0.07 - (i % 3) * 0.015, 0.014, i % 2 ? C.brass : C.steel, 14); for (let k = 0; k < 8; k++) g.box(x + Math.cos(k * 0.785) * 0.072, 0.84, z + Math.sin(k * 0.785) * 0.072, 0.016, 0.012, 0.016, i % 2 ? C.brass : C.steel); } g.cyl(-1.35, 0.84, 0.2, 0.09, 0.09, 0.02, C.dark, 12); g.rod([-1.35, 0.86, 0.2], [-1.2, 1.35, 0.1], 0.014, C.steel, 5); g.rod([-1.2, 1.35, 0.1], [-0.85, 1.3, -0.1], 0.014, C.steel, 5); g.cyl(-0.85, 1.18, -0.1, 0.12, 0.05, 0.13, fl(L.ac), 14); g.cyl(-0.85, 1.178, -0.1, 0.1, 0.1, 0.004, C.lamp, 12, { bottom: true }); });
      K.chair([7.75, -4.6, PI / 2], { kind: 'stool', color: L.soft }); K.put(K.wall('w', 6.4, 0.2), 2.4, 0.36, 2.0, (g) => { g.box(0, 0, 0, 2.4, 2.1, 0.34, vn('#7a4a2a'), { front: m('drawers', '#8a5a33', { scale: 0.55 }) }); for (let i = 0; i < 3; i++) { g.cyl(-0.8 + i * 0.8, 2.1, 0, 0.14, 0.14, 0.05, C.brass, 16); g.ball(-0.8 + i * 0.8, 2.3, 0, 0.13, 0.16, 0.13, fl('#dfeef2', { gloss: 0.9 }), 12, 8); } });
    },
    people: (N) => [
      { id: 'host', role: 'elder', v: 8, room: 'main', at: [0.7, -6.3, 0.9], do: 'talk', name: 'ר׳ שמעון ' + N + ', השען', title: 'אף פעם לא מאחר. תלוי לפי איזה שעון', lines: ['בוא, בוא, נכנסים! מה השעה? שאלה מצחיקה בבית הזה.', 'השעון הגדול עמד. סבא שלי כיוון אותו, ואבא שלי. עכשיו אתה.', 'עשרים וארבעה שעונים, עשרים וארבע דעות.'] },
      { id: 'gr', role: 'boy', v: 3, room: 'main', at: [-1.2, -3.45, 0, ], name: 'הנכד', lines: ['סבא אומר "עוד חמש דקות". לפי השעון הכי איטי.'], extra: true },
    ],
    at: [0.4, -4.7],
    actions: [
      { id: 'play', room: 'main', at: [GX, GZ + 1.35], r: 1.5, first: true, text: 'לכוון את השעון הגדול', sub: '← → להזיז את המחוגים', run: (R) => play(R) },
      { id: 'wind', room: 'room2', at: [7.7, -4.9], r: 1.5, text: 'למתוח קפיץ', run: (R) => { R.sfx('ratchet'); R.after(0.8, () => R.sfx('clockTick')); return ['תיק־תק. הוא חי!', 'סיבוב אחד יותר מדי. קפיץ אחד ברח מתחת לשולחן.', 'השעון הזה מנגן. מנגינה אחת, אבל בהתלהבות.'][(R.wn = (R.wn ?? -1) + 1) % 3]; } },
    ],
    start(R) { R.ct = did(R, 'clock' + place.bid) ? null : ((R.tod() + 3.3 + (place.bid % 5)) % 12); R.cuck = 0; },
    step(R, dt) {
      const v = R.ct ?? R.tod(), P = R.props; if (P.hh) { P.hh.rotation.z = ((v % 12) / 12) * 2 * PI * -1; P.mh.rotation.z = (v % 1) * 2 * PI * -1; } if (P.pend) P.pend.rotation.z = R.ct == null ? Math.sin(R.t() * 3.4) * 0.2 : 0;
      if (R.cuck > 0) R.cuck -= dt; for (let i = 0; i < 3; i++) { const o = P['ck' + i]; if (o) { const k = R.cuck > 0 ? Math.max(0, Math.sin((R.cuck + i * 0.3) * 5)) : 0; o.position.x = 5.42 - k * 0.2 - 0.0; if (R.cuck > 0 && k > 0.95 && !(o.said > R.t())) { o.said = R.t() + 0.6; R.sfx('chirp', { volume: 0.4 }); } } }
      if (R.ct == null && Math.floor(R.t()) !== R.tk) { R.tk = Math.floor(R.t()); R.sfx('clockTick', { volume: 0.25 }); }
    },
  };
  function play(R) {
    if (R.ct == null) { R.toast('הוא מכוון בול. ר׳ שמעון בודק אותו פעמיים בשעה.'); return; } const goal = R.tod() % 12; let sp = 0;
    game(R, {
      cam: { x: GX - 0.35, y: 1.85, z: GZ + 2.05, fov: 42 }, look: { x: GX, y: 1.6, z: GZ }, text: `השעה עכשיו ${tt(goal)}. לאשר`, sub: '← → המחוגים · E — לצאת',
      step(dt, G) { if (G.ok) return; const I = R.ctx.input, u = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0); sp = u ? clamp(sp + u * dt * 1.6, -2.4, 2.4) : 0; if (u && Math.sign(sp) !== u) sp = u * 0.25; R.ct = (R.ct + sp * dt + 12) % 12; if (u && Math.floor(R.ct * 12) !== R.cc) { R.cc = Math.floor(R.ct * 12); R.sfx('click', { volume: 0.3 }); } },
      f(G) { const off = (g) => Math.abs(((R.ct - g + 18) % 12) - 6), d = Math.min(off(goal), off(R.tod() % 12)); /* הזמן ממשיך לזוז תוך כדי */ if (d > 0.13) { R.sfx('clank', { volume: 0.4 }); gameSay(R, `לא בדיוק. צריך ${tt(goal)}`, `עכשיו הוא מראה ${tt(R.ct)}`); return; } G.ok = 1; R.ct = null; const p = once(R, 'clock' + place.bid, 20); R.sfx('towerChime', { volume: 0.6 }); R.cuck = 4; R.after(0.1, () => { endGame(R); R.say('host', `תיק־תק! שלושה דורות, וסוף סוף מדויק.${p ? ' ₪20 בשבילך, וגם עוגייה.' : ''}`, 5); }); },
    });
  }
}

// ================= המשפחה הגדולה =================
function family(place, L) {
  const BX = 0, BZ = -5.4;
  const toy = ['#e5392c', '#f5c518', '#2f8fe0', '#3fa860', '#e8842c'];
  return {
    side: 'חדר הילדים', sstyle: { floor: m('carpet', '#7fa8c4'), wall: m('plaster', '#cfe3ee') }, dark: true,
    main(K) {
      // שולחן ארוך, ספסלים, ספריית ספרים, ועגלות צעצוע בכל מקום
      K.table([-2.6, -5.4, PI / 2], { w: 3.4, d: 1.1, color: L.wood, cloth: '#f4f2ea' }); for (const s of [-1, 1]) K.put([-2.6 + s * 0.95, -5.4, PI / 2], 3.0, 0.35, 0.45, (g) => { g.box(0, 0.42, 0, 3.0, 0.05, 0.34, vn(L.wood), { bottom: true }); for (const q of [-1, 1]) g.box(q * 1.3, 0, 0, 0.06, 0.42, 0.3, vn(L.wood)); }); K.put([-2.6, -5.4, PI / 2], 0, 0, 0, (g) => { for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { g.cyl(-1.35 + i * 0.68, 0.76, s * 0.33, 0.12, 0.14, 0.015, C.white, 16); g.cyl(-1.35 + i * 0.68, 0.775, s * 0.33, 0.07, 0.05, 0.02 + ((i * 3) % 3) * 0.01, fl(i % 2 ? '#d8a24a' : '#7fae5a'), 10); g.cyl(-1.12 + i * 0.68, 0.76, s * 0.2, 0.028, 0.034, 0.09, fl(toy[i], { gloss: 0.4 }), 9, { top: C.white }); } g.cyl(0, 0.76, 0, 0.17, 0.2, 0.14, C.steel, 18, { top: fl('#d8702c') }); });
      books(K, 'w', 2.2, 2.6); books(K, 'w', 5.0, 2.4); K.sofa([3.6, -7.4, -PI / 2], { w: 2.2, color: L.soft, tex: 'fabric' }); K.rug(0.8, -6.4, 2.6, 3.4, { color: L.rug });
      K.put([0, 0, 0], 0, 0, 0, (g) => { const P = [[1.2, -7.6], [0.5, -7.2], [1.7, -6.9], [0.3, -4.0], [1.9, -5.4], [-0.6, -2.4], [2.4, -3.2], [0.9, -8.1]]; P.forEach(([x, z], i) => { if (i % 3 === 0) { g.box(x, 0, z, 0.22, 0.09, 0.12, fl(toy[i % 5])); g.box(x, 0.09, z, 0.12, 0.06, 0.1, fl(toy[(i + 2) % 5])); for (const s of [-1, 1]) for (const q of [-1, 1]) g.ball(x + s * 0.07, 0.03, z + q * 0.065, 0.03, 0.03, 0.012, C.black, 8, 5); } else if (i % 3 === 1) { for (let k = 0; k < 4; k++) g.box(x + ((k * 3) % 4) * 0.012, k * 0.09, z, 0.09, 0.088, 0.09, fl(toy[(k + i) % 5])); } else g.ball(x, 0.1, z, 0.1, 0.1, 0.1, fl(toy[i % 5], { gloss: 0.5 }), 14, 9); }); });
      // הסולם, האהיל, ושתי הנורות: השרופה בפנים, והחדשה ביד
      K.put([BX + 0.05, BZ + 0.62, 0], 0.7, 0.9, 1.6, (g) => ladder(g, 1.55)); K.put([BX, BZ, 0], 0, 0, 0, (g) => { g.rod([0, 2.52, 0], [0, 3, 0], 0.01, C.black, 5); g.cyl(0, 2.46, 0, 0.04, 0.04, 0.09, C.black, 12, { bottom: true }); g.cyl(0, 2.3, 0, 0.36, 0.09, 0.24, fl(L.ac), 22, { noTop: true }); g.cyl(0, 2.302, 0, 0.35, 0.085, 0.235, fl('#fff4dd'), 22, { noTop: true, bottom: false }); });
      const bulb = (g, on) => { g.cyl(0, 0.09, 0, 0.026, 0.026, 0.07, C.steel, 10); for (let i = 0; i < 3; i++) g.cyl(0, 0.1 + i * 0.02, 0, 0.029, 0.027, 0.008, C.raw, 10); g.ball(0, 0.03, 0, 0.065, 0.085, 0.065, on ? fl('#fff2b8', { glow: 1 }) : fl('#6a6258', { gloss: 0.8 }), 14, 10); }; K.prop('old', [BX, BZ, 0], (g) => bulb(g, 0), { y: 2.3 }); K.prop('neu', [BX, BZ, 0], (g) => { bulb(g, 0); g.ball(0, 0.03, 0, 0.066, 0.086, 0.066, fl('#f3f3ec', { gloss: 0.9 }), 14, 10); }, { y: 2.3 }); K.prop('lit', [BX, BZ, 0], (g) => { bulb(g, 1); disc(g, 0, 0.06, 0, 0.001, 'z', 1, C.lamp, 4); }, { y: 2.3 });
    },
    room2(K) {
      for (const [x, z, c] of [[8.7, -7.4, '#e8b93a'], [8.7, -3.3, '#e5392c']]) K.put([x, z, -PI / 2], 1.1, 2.0, 1.9, (g) => { const w = vn('#d9b07a'); for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(s * 0.5, 0, q * 0.95, 0.07, 1.9, 0.07, w); for (const y of [0.3, 1.25]) { g.box(0, y, 0, 1.0, 0.1, 1.9, w, { bottom: true }); g.box(0, y + 0.1, 0, 0.94, 0.13, 1.84, C.white, { bev: 0.03 }); g.box(0, y + 0.18, -0.2, 0.95, 0.08, 1.3, m('fabric', y > 1 ? c : '#2f8fe0'), { bev: 0.03 }); g.box(0, y + 0.22, 0.72, 0.6, 0.1, 0.3, C.white, { bev: 0.04 }); } g.box(0.5, 1.42, 0.1, 0.05, 0.2, 1.5, w); for (let i = 0; i < 5; i++) g.box(0.52, 0.3 + i * 0.25, -0.7, 0.05, 0.04, 0.42, w); });
      // מסלול רכבות עץ, ופרצופי בלונים
      K.rug(7.0, -5.4, 2.0, 3.6, { color: '#e8b93a' }); K.put([7.0, -5.4, 0], 0, 0, 0, (g) => { for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI, b = ((i + 1) / 20) * 2 * PI; for (const r of [0.93, 1.07]) g.rod([Math.cos(a) * 0.72 * r, 0.03, Math.sin(a) * 1.2 * r], [Math.cos(b) * 0.72 * r, 0.03, Math.sin(b) * 1.2 * r], 0.013, vn('#a8733f'), 4); g.box(Math.cos(a) * 0.72, 0.012, Math.sin(a) * 1.2, 0.2, 0.012, 0.05, vn('#7a4a2a')); } });
      for (let k = 0; k < 3; k++) K.prop('tr' + k, [7.0, -5.4, 0], (g) => { g.box(0, 0.05, 0, 0.11, 0.09, 0.22, fl(toy[k]), { bev: 0.01, bottom: true }); if (!k) { g.box(0, 0.14, 0.05, 0.1, 0.09, 0.1, fl('#2f8fe0')); g.cyl(0, 0.14, -0.06, 0.02, 0.028, 0.07, C.black, 8); } else g.box(0, 0.14, 0, 0.08, 0.05, 0.14, fl(toy[k + 2])); for (const s of [-1, 1]) for (const q of [-0.07, 0.07]) g.ball(s * 0.055, 0.045, q, 0.012, 0.033, 0.033, C.black, 8, 5); });
    },
    people: (N) => [
      { id: 'host', role: 'visitor', v: 5, room: 'main', at: [1.6, -4.0, -0.7], do: 'talk', name: 'משה ' + N, title: 'אבא של כולם', lines: ['ברוך הבא! אל תדרוך על… טוב, דרכת. זה לגו.', 'הנורה נשרפה באמצע הארוחה. הילדים חושבים שזה מחנה.', 'שמונה ילדים, אמבטיה אחת. אני כבר יודע לנהל נמל.'] },
      { id: 'k1', role: 'boy', v: 1, room: 'main', roam: [[0.6, -2.6, 0], [2.6, -5.6, 0], [-0.6, -8.2, 0]], wait: [1, 3], speed: 1.6, name: 'יענקי', lines: ['אני הרכבת! צ׳ו־צ׳ו!', 'חושך! חושך! עוד פעם חושך!'] },
      { id: 'k2', role: 'boy', v: 4, room: 'main', at: [-1.55, -5.0, -PI / 2], name: 'דוד', lines: ['אבא אמר שזה נס קטן שמצאנו את הפה.'] },
      { id: 'k3', role: 'boy', v: 2, room: 'room2', at: [6.3, -7.6, 2.4], name: 'שמוליק', lines: ['הרכבת שלי נוסעת מהמיטה עד המיטה.'], extra: true },
    ],
    at: [1.3, -2.8],
    actions: [
      { id: 'play', room: 'main', at: [BX + 0.1, BZ + 1.75], r: 1.6, first: true, when: (R) => !R.lamp, text: 'לטפס ולהחליף את הנורה', run: (R) => play(R) },
      { id: 'train', room: 'room2', at: [7.0, -3.0], r: 1.7, text: 'להפעיל את הרכבת', run: (R) => { R.trn = R.trn ? 0 : 1; R.sfx('trainHorn', { volume: 0.25 }); return R.trn ? 'צ׳ו־צ׳ו! הקו מיטה א׳–מיטה ב׳ יוצא לדרך.' : 'תחנה אחרונה. כולם לישון.'; } },
    ],
    start(R) { const h = hider(R); R.lamp = did(R, 'bulb' + place.bid); h('old', R.lamp); h('neu', true); h('lit', !R.lamp); R.power(R.lamp); R.trn = 0; R.tp = 0; },
    step(R, dt) { R.tp += (R.trn || 0) * dt * 0.9; for (let k = 0; k < 3; k++) { const a = R.tp - k * 0.27, o = R.props['tr' + k]; if (o) { setAt(o, 7 + Math.cos(a) * 0.72, 0, -5.4 + Math.sin(a) * 1.2, -Math.atan2(-Math.sin(a) * 0.72, -Math.cos(a) * 1.2)); } } },
  };
  function play(R) {
    const h = hider(R), S = { st: 0, a: 0, to: 0 }; const say = () => gameSay(R, S.st ? 'להבריג את החדשה' : 'לשחרר את השרופה', `סיבוב ${S.st ? S.n + 1 : S.n + 1} מתוך 4 · E — לרדת`); S.n = 0;
    game(R, {
      cam: { x: BX + 0.55, y: 1.95, z: BZ + 0.85, fov: 46 }, look: { x: BX, y: 2.32, z: BZ }, text: 'לשחרר את השרופה', sub: 'סיבוב 1 מתוך 4 · E — לרדת',
      step(dt, G) { S.a += (S.to - S.a) * Math.min(1, dt * 7); const o = R.props[S.st ? 'neu' : 'old'], k = S.st ? 1 - S.a / 4 : S.a / 4; if (o) { o.rotation.y = S.a * 2.6 * (S.st ? -1 : 1); o.position.y = 2.3 - k * 0.12; } if (S.drop) { S.drop += dt; const d = R.props.old; d.position.y = 2.18 - S.drop * S.drop * 5; if (S.drop > 0.5) { h('old', true); S.drop = 0; S.st = 1; S.a = S.to = 0; S.n = 0; h('neu', false); R.sfx('pop', { volume: 0.4 }); say(); } } if (S.done) { S.done += dt; const f = S.done < 0.7 && Math.floor(S.done * 14) % 2; R.power(!f); h('lit', !!f); h('neu', !f); if (S.done > 0.8) { R.power(true); h('lit', false); h('neu', true); G.won = 1; return false; } } },
      f() { if (S.drop || S.done) return; S.n++; S.to = S.n; R.sfx('ratchet', { volume: 0.35 }); if (S.n >= 4) { if (S.st) { S.done = 0.001; R.sfx('ding'); } else { S.drop = 0.001; } } else say(); },
      end(G) { if (!G.won) { R.power(false); h('old', false); h('neu', true); h('lit', true); const o = R.props.old; if (o) { o.position.y = 2.3; } return; } R.lamp = true; const p = once(R, 'bulb' + place.bid, 20); R.sfx('cheer', { volume: 0.5 }); R.say('host', `יש אור! הילדים קצת מאוכזבים, אני לא.${p ? ' ₪20, ותישאר לקינוח.' : ''}`, 5); },
    });
  }
}

// ================= הג׳ונגל =================
function plants(place, L) {
  const FZ = -5.6; // אמצע האקווריום (קיר w, 5.6 מ' מהפינה)
  const P5 = [[-4.3, -7.9], [-2.3, -8.1], [0.1, -8.1], [2.3, -8.0], [4.4, -7.6]], gr = ['#3f7a3c', '#5fa04a', '#2f6635', '#7ab352'], fc = ['#e8574a', '#f5c518', '#b05fc8', '#f08a3a', '#f4f2ea'];
  const big = (g, i) => { const n = 18; for (let k = 0; k < n; k++) { const a = k * 2.4 + i, u = k / n, r = 0.12 + (1 - u) * 0.42, y = 0.2 + u * 1.25, c = fl(gr[(k + i) % 4]); const x = Math.cos(a) * r, z = Math.sin(a) * r; g.rod([0, y * 0.75, 0], [x * 0.6, y, z * 0.6], 0.012, c, 4); g.ball(x, y + 0.02, z, 0.15 - u * 0.05, 0.03, 0.15 - u * 0.05, c, 8, 5); } g.rod([0, 0, 0], [0, 1.3, 0], 0.03, fl('#5f7a3a'), 6); };
  const bloom = (g, i) => { for (let k = 0; k < 5; k++) { const a = k * 1.256 + i * 0.7, x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3, y = 1.05 + (k % 3) * 0.22; for (let q = 0; q < 6; q++) { const b = q * 1.047; g.ball(x + Math.cos(b) * 0.055, y, z + Math.sin(b) * 0.055, 0.042, 0.022, 0.042, fl(fc[i], { gloss: 0.3 }), 7, 4); } g.ball(x, y + 0.02, z, 0.032, 0.025, 0.032, fl('#f5c518'), 7, 5); } };
  return {
    side: 'המקלחת של הצמחים', sstyle: { floor: m('tile', '#a9c4b4'), wall: m('tile', '#e6f0e8') },
    main(K) {
      P5.forEach(([x, z], i) => { K.put([x, z, 0], 0.7, 0.7, 0.5, (g) => { g.cyl(0, 0, 0, 0.24, 0.33, 0.46, fl([L.ac, '#e9e2d4', '#c9703c'][i % 3], { gloss: 0.3 }), 18, { top: fl('#4a3323') }); }); K.prop('pl' + i, [x, z, 0], (g) => big(g, i), { y: 0.44 }); K.prop('bl' + i, [x, z, 0], (g) => bloom(g, i), { y: 0.44 }); });
      // תלויים מהתקרה, מדף עציצים, ערסל
      K.put([0, 0, 0], 0, 0, 0, (g) => { for (let i = 0; i < 7; i++) { const x = -4.6 + i * 1.5, z = -6.6 - (i % 2) * 0.7, y = 2.25 + (i % 3) * 0.12; g.rod([x, y, z], [x, 3, z], 0.006, C.dark, 4); g.cyl(x, y - 0.14, z, 0.1, 0.16, 0.18, fl('#e9e2d4'), 12, { bottom: true, top: fl('#4a3323') }); for (let k = 0; k < 7; k++) { const a = k * 0.9, l = 0.35 + ((k * 5) % 4) * 0.13; g.rod([x + Math.cos(a) * 0.14, y + 0.02, z + Math.sin(a) * 0.14], [x + Math.cos(a) * 0.24, y - l, z + Math.sin(a) * 0.24], 0.009, fl(gr[k % 4]), 4); for (let q = 0; q < 4; q++) g.ball(x + Math.cos(a) * (0.16 + q * 0.024), y - (l * (q + 0.5)) / 4, z + Math.sin(a) * (0.16 + q * 0.024), 0.045, 0.03, 0.045, fl(gr[(k + q) % 4]), 6, 4); } } });
      K.put(K.wall('w', 5.2, 0.22), 3.0, 0.4, 1.9, (g) => { for (let j = 0; j < 4; j++) { g.box(0, 0.3 + j * 0.52, 0, 3.0, 0.04, 0.38, vn(L.wood), { bottom: true }); for (let i = 0; i < 6; i++) { const x = -1.25 + i * 0.5, y = 0.34 + j * 0.52; g.cyl(x, y, 0, 0.07, 0.09, 0.13, fl(['#c9703c', '#e9e2d4', L.ac][(i + j) % 3]), 10, { top: fl('#4a3323') }); if ((i + j) % 3 === 0) { g.ball(x, y + 0.2, 0, 0.08, 0.1, 0.08, fl('#4f8f3e'), 10, 7); g.ball(x, y + 0.31, 0, 0.02, 0.02, 0.02, fl('#e8574a'), 6, 4); } else for (let k = 0; k < 6; k++) g.rod([x, y + 0.12, 0], [x + Math.cos(k) * 0.1, y + 0.26 + (k % 2) * 0.06, Math.sin(k) * 0.1], 0.012, fl(gr[k % 4]), 4); } } for (const s of [-1, 1]) g.box(s * 1.48, 0, 0, 0.05, 2.1, 0.38, vn(L.wood)); });
      K.put([-1.2, -3.6, 0], 2.6, 0.8, 0.6, (g) => { for (const s of [-1, 1]) { g.rod([s * 1.55, 0, 0], [s * 1.35, 1.3, 0], 0.035, vn(L.wood), 6); g.box(s * 1.55, 0, 0, 0.08, 0.06, 0.9, vn(L.wood)); } for (let i = 0; i < 12; i++) { const a = i / 12, b = (i + 1) / 12, y = (u) => 1.25 - Math.sin(u * PI) * 0.72, w = (u) => 0.12 + Math.sin(u * PI) * 0.36, c = m('fabric', i % 2 ? L.rug : '#f4ead8'); g.quad([-1.35 + a * 2.7, y(a), w(a)], [-1.35 + b * 2.7, y(b), w(b)], [-1.35 + b * 2.7, y(b), -w(b)], [-1.35 + a * 2.7, y(a), -w(a)], [0, 1, 0], c, [[0, 0], [0.25, 0], [0.25, 0.5], [0, 0.5]]); g.quad([-1.35 + a * 2.7, y(a) - 0.01, -w(a)], [-1.35 + b * 2.7, y(b) - 0.01, -w(b)], [-1.35 + b * 2.7, y(b) - 0.01, w(b)], [-1.35 + a * 2.7, y(a) - 0.01, w(a)], [0, -1, 0], c, [[0, 0], [0.25, 0], [0.25, 0.5], [0, 0.5]], 0.8); } });
      // התוכי על המוט
      K.put([4.4, -4.6, 0], 0.5, 0.5, 1.5, (g) => { g.cyl(0, 0, 0, 0.24, 0.2, 0.05, vn(L.wood), 14); g.rod([0, 0.05, 0], [0, 1.4, 0], 0.025, vn(L.wood), 7); g.rod([-0.32, 1.4, 0], [0.32, 1.4, 0], 0.02, vn('#a8733f'), 7); g.cyl(0.3, 1.41, 0, 0.05, 0.06, 0.06, C.steel, 10); });
      K.prop('parrot', [4.36, -4.6, -0.8], (g) => { const b = fl('#d9342b', { gloss: 0.2 }), w = fl('#2f6fd0'), y = fl('#f5c518'); g.ball(0, 0.13, 0.01, 0.075, 0.13, 0.085, b, 12, 9); g.ball(0, 0.29, -0.03, 0.06, 0.065, 0.065, b, 12, 9); g.ball(0, 0.285, -0.095, 0.02, 0.035, 0.035, fl('#f2e6cf'), 8, 6); g.ball(0, 0.268, -0.12, 0.014, 0.026, 0.02, C.black, 7, 5); for (const s of [-1, 1]) { g.ball(s * 0.05, 0.3, -0.06, 0.014, 0.016, 0.016, C.white, 7, 5); g.ball(s * 0.057, 0.3, -0.067, 0.008, 0.009, 0.009, C.black, 6, 4); g.ball(s * 0.07, 0.12, 0.03, 0.022, 0.11, 0.075, w, 9, 7); g.ball(s * 0.075, 0.17, 0.0, 0.02, 0.04, 0.06, y, 8, 6); } g.rod([0, 0.05, 0.05], [0, -0.24, 0.16], 0.022, b, 5); g.rod([0.02, 0.05, 0.05], [0.025, -0.18, 0.15], 0.014, w, 5); }, { y: 1.41 });
      K.prop('can', [-3.4, -6.9, 0], (g) => { const c = fl('#2f86b8', { gloss: 0.5 }); g.cyl(0, 0, 0, 0.12, 0.11, 0.2, c, 14, { bottom: true }); g.rod([0.1, 0.05, 0], [0.32, 0.22, 0], 0.018, c, 7); g.cyl(0.33, 0.2, 0, 0.02, 0.05, 0.04, C.steel, 10); g.rod([-0.1, 0.17, 0], [-0.2, 0.1, 0], 0.012, c, 6); g.rod([-0.2, 0.1, 0], [-0.1, 0.03, 0], 0.012, c, 6); }, { y: 0.01 }); K.prop('drops', [0, 0, 0], (g) => { for (let i = 0; i < 9; i++) g.ball(((i * 7) % 5) * 0.02 - 0.04, -i * 0.06, ((i * 3) % 4) * 0.02 - 0.03, 0.01, 0.02, 0.01, fl('#8fd3f2', { glow: 0.5 }), 5, 4); });
      K.rug(-1.0, -4.4, 5.0, 2.4, { color: L.rug });
    },
    room2(K) {
      K.put([8.6, -7.6, 0], 1.7, 0.8, 0.6, (g) => { g.box(0, 0, 0, 1.7, 0.58, 0.8, C.white, { bev: 0.08 }); g.box(0, 0.575, 0, 1.45, 0.01, 0.56, fl('#8fd0ea', { gloss: 0.9 })); for (let i = 0; i < 6; i++) { g.cyl(-0.55 + i * 0.22, 0.56, (i % 2) * 0.2 - 0.1, 0.06, 0.07, 0.1, fl('#c9703c'), 10); for (let k = 0; k < 5; k++) g.rod([-0.55 + i * 0.22, 0.66, (i % 2) * 0.2 - 0.1], [-0.55 + i * 0.22 + Math.cos(k * 1.3) * 0.14, 0.85 + (k % 2) * 0.1, (i % 2) * 0.2 - 0.1 + Math.sin(k * 1.3) * 0.14], 0.012, fl(gr[k % 4]), 4); } }); K.sink(K.wall('e', 6.2, 0.25), { w: 0.9 });
      // אקווריום קטן
      K.put(K.wall('w', 5.6, 0.3), 1.6, 0.5, 1.4, (g) => { g.box(0, 0, 0, 1.6, 0.7, 0.5, vn(L.wood), { bev: 0.01 }); g.box(0, 0.7, 0, 1.5, 0.05, 0.46, fl('#d8c08a')); g.plane(0, 0.75, 0.18, 1.46, 0.6, fl('#2f8fb8', { glow: 0.5 })); for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) g.ball(-0.6 + i * 0.3, 0.78 + k * 0.08, 0.08, 0.025, 0.05, 0.02, fl(gr[(i + k) % 4]), 6, 4); g.box(0, 1.34, 0, 1.56, 0.06, 0.5, C.dark, { bottom: true }); }); const f = K.wall('w', 5.6, 0.55); K.glass(f.x, 0.75, f.z, 1.5, 0.6, f.yaw); for (let i = 0; i < 3; i++) K.prop('fi' + i, { ...K.wall('w', 5.6, 0.32) }, (g) => { const c = fl(['#f08a3a', '#f5c518', '#e8574a'][i], { glow: 0.25 }); g.ball(0, 0, 0, 0.06, 0.035, 0.018, c, 9, 6); g.quad([0.055, 0, 0], [0.11, -0.035, 0], [0.11, 0.035, 0], [0.055, 0, 0], [0, 0, -1], c, [[0, 0], [1, 0], [1, 1], [0, 1]]); g.quad([0.055, 0, 0], [0.11, 0.035, 0], [0.11, -0.035, 0], [0.055, 0, 0], [0, 0, 1], c, [[0, 0], [1, 0], [1, 1], [0, 1]]); }, { y: 0.92 + i * 0.13 });
    },
    people: (N) => [
      { id: 'host', role: 'elder', v: 2, room: 'main', at: [2.9, -5.6, -0.3], do: 'talk', name: 'ברוך ' + N, title: 'מדבר עם צמחים. הם שותקים בנימוס', lines: ['היזהר מהמדף השמאלי, הוא נוגע באנשים. בחיבה!', 'חמישה גדולים צמאים. תשקה, ותראה מה הם עושים.', 'התוכי? הוא יודע שלוש מילים. שתיים מהן "אוכל".'] },
    ],
    at: [2.4, -3.4],
    actions: [
      ...P5.map(([x, z], i) => ({ id: 'w' + i, room: 'main', at: [x, z + 1.0], r: 0.95, first: true, when: (R) => R.gw && !R.gw.job && !R.gw.done.includes(i), text: 'להשקות', sub: (R) => `${R.gw.done.length} מתוך 5`, run: (R) => { R.gw.job = { i, t: 0 }; R.sfx('splashSmall', { volume: 0.5 }); } })),
      { id: 'parrot', room: 'main', at: [3.6, -4.0], r: 1.2, text: 'לדבר עם התוכי', run: (R) => { R.prt = 1.4; R.sfx('squawk', { volume: 0.5 }); return 'התוכי: ' + ['"אוכל! אוכל!"', '"מי שם? תוכי!"', '"המעלית תקועה!" (היא לא.)', '"קומה שלישית: אוכל!"'][(R.pn = (R.pn ?? -1) + 1) % 4]; } },
      { id: 'fish', room: 'room2', at: [6.9, -5.4], r: 1.4, text: 'להאכיל את הדגים', run: (R) => { R.fd = 3; R.sfx('plop', { volume: 0.4 }); return 'שלושה דגים, פירור אחד. ויכוח קצר.'; } },
    ],
    start(R) { const h = hider(R), d = did(R, 'plants' + place.bid); R.gw = { done: d ? [0, 1, 2, 3, 4] : [], job: null, k: P5.map(() => (d ? 1 : 0)) }; P5.forEach((_, i) => h('bl' + i, !d)); h('drops', true); R.prt = 0; R.fd = 0; },
    step(R, dt) {
      const G = R.gw, P = R.props, h = hider(R), t = R.t(); if (!G) return; const J = G.job; if (J) { J.t += dt; const [x, z] = P5[J.i], k = ease(clamp(J.t / 0.5)) * (J.t > 2.2 ? 1 - ease(clamp((J.t - 2.2) / 0.5)) : 1); setAt(P.can, x - 0.5, 0.01 + k * 1.75, z + 0.25); P.can.rotation.z = -k * 0.75; const on = J.t > 0.5 && J.t < 2.2; h('drops', !on); if (on) { P.drops.position.set(x - 0.2, 1.72 - ((t * 2.4) % 0.25), z + 0.25); } G.k[J.i] = clamp((J.t - 0.9) / 1.6); if (J.t > 2.7) { G.done.push(J.i); G.job = null; h('bl' + J.i, false); R.sfx('pop'); if (G.done.length === 5) { const p = once(R, 'plants' + place.bid, 20); R.sfx('cheer', { volume: 0.4 }); R.say('host', `תראה אותם! עוד רגע הם דופקים על התקרה.${p ? ' ₪20, וייחור במתנה.' : ''}`, 5); } } }
      P5.forEach((_, i) => { const o = P['pl' + i], b = P['bl' + i], k = ease(G.k[i]), s = 0.62 + k * 0.42 + (J && J.i === i ? Math.sin(t * 14) * 0.012 : 0); if (o) { o.scale.set(s, 0.55 + k * 0.5, s); o.rotation.z = (1 - k) * 0.12; } if (b) { b.scale.setScalar(0.55 + k * 0.5); } });
      if (P.parrot) { R.prt = Math.max(0, (R.prt || 0) - dt); P.parrot.rotation.y = 0.8 + Math.sin(t * 0.7) * 0.4; P.parrot.position.y = 1.41 + (R.prt ? Math.abs(Math.sin(t * 13)) * 0.07 : 0); } R.fd = Math.max(0, (R.fd || 0) - dt); for (let i = 0; i < 3; i++) { const o = P['fi' + i]; if (o) { const a = t * (0.5 + i * 0.17) + i * 2, up = Math.min(1, R.fd); o.position.z = FZ + Math.sin(a) * 0.55 * (1 - up * 0.7); o.position.y = 0.92 + i * 0.13 + up * (0.28 - i * 0.12); o.rotation.y = -PI / 2 + (Math.cos(a) > 0 ? PI : 0); } }
    },
  };
}

// ================= המטבח =================
function cook(place, L) {
  return {
    side: 'המזווה', sstyle: { floor: m('tile', '#c9b48c'), wall: m('plaster', '#efe2c8') },
    main(K) {
      // קיר מטבח שלם, ואי עם כיריים באמצע החדר
      K.kitchen(K.wall('w', 5.2, 0.33), { w: 5.4, color: L.wood, top: '#4a4f55', splash: L.ac }); K.fridge(K.wall('w', 1.4, 0.37)); const X = 0.2, Z = -5.3;
      K.put([X, Z, 0], 2.8, 1.0, 0.92, (g) => { g.box(0, 0, 0, 2.7, 0.86, 0.9, vn('#f0e8d8'), { bev: 0.01 }); g.box(0, 0.86, 0, 2.9, 0.06, 1.05, m('marble', '#e6e0d4'), { bev: 0.015, bottom: true }); g.box(0, 0.921, 0, 0.9, 0.012, 0.62, C.black); for (const s of [-0.22, 0.22]) g.cyl(s, 0.933, 0, 0.13, 0.13, 0.006, fl('#e8562a', { glow: 0.7 }), 18); g.cyl(0.95, 0.92, 0.1, 0.17, 0.2, 0.13, fl('#e9e2d4', { gloss: 0.5 }), 18, { top: fl('#f3dfae') }); g.rod([0.95, 1.0, 0.1], [1.1, 1.24, 0.2], 0.012, vn('#a8733f'), 5); g.cyl(-0.95, 0.92, 0.1, 0.16, 0.16, 0.012, C.white, 20); g.box(-1.0, 0.92, -0.3, 0.44, 0.025, 0.28, vn('#b0783f')); for (let i = 0; i < 4; i++) g.ball(-1.12 + i * 0.09, 0.975, -0.3, 0.045, 0.042, 0.045, fl(i % 2 ? '#d8402c' : '#e8842c', { gloss: 0.5 }), 9, 7); });
      K.prop('pan', [X, Z, 0], (g) => { g.cyl(0, 0, 0, 0.13, 0.17, 0.045, C.black, 22, { noTop: true, bottom: true }); g.cyl(0, 0.004, 0, 0.128, 0.128, 0.004, fl('#2a2e33', { gloss: 0.6 }), 22); g.rod([0.0, 0.035, 0.16], [0.0, 0.07, 0.46], 0.016, C.dark, 7); }, { y: 0.945 });
      ['#f1d9a0', '#d8a24a', '#6a3f1c'].forEach((c, i) => K.prop('pk' + i, [X, Z, 0], (g) => { g.cyl(0, -0.009, 0, 0.112, 0.112, 0.018, fl(c), 20, { bottom: true }); for (let k = 0; k < 7; k++) g.cyl(Math.cos(k * 0.9) * 0.065, 0.009, Math.sin(k * 0.9) * 0.065, 0.014, 0.014, 0.001, fl(['#e6c684', '#b87a30', '#4a2a10'][i]), 7); }, { y: 0.96 })); for (let i = 0; i < 4; i++) K.prop('st' + i, [X - 0.95, Z + 0.1, 0], (g) => { g.cyl(0, 0, 0, 0.112, 0.112, 0.02, fl('#d8a24a'), 18, { bottom: true }); if (i === 3) { g.box(0.02, 0.02, 0, 0.05, 0.02, 0.04, fl('#f5e27a')); g.cyl(0, 0.0205, 0, 0.09, 0.08, 0.004, fl('#a85a1c', { gloss: 0.9 }), 14); } }, { y: 0.934 + i * 0.022 });
      // שולחן אוכל ליד החלון, סירים תלויים
      K.table([3.3, -7.6, 0], { w: 1.7, d: 1.0, chairs: 2, color: L.wood, chairColor: L.ac }); K.put([3.3, -7.6, 0], 0, 0, 0, (g) => { for (const [x, z] of [[-0.45, -0.25], [0.4, -0.25], [-0.45, 0.25], [0.4, 0.25]]) g.cyl(x, 0.76, z, 0.12, 0.14, 0.014, C.white, 16); g.cyl(0, 0.76, 0, 0.06, 0.09, 0.17, fl(L.ac, { gloss: 0.5 }), 12); for (let i = 0; i < 5; i++) { g.rod([0, 0.9, 0], [Math.cos(i * 1.3) * 0.11, 1.1, Math.sin(i * 1.3) * 0.11], 0.005, fl('#4f8f3e'), 4); g.ball(Math.cos(i * 1.3) * 0.11, 1.12, Math.sin(i * 1.3) * 0.11, 0.035, 0.035, 0.035, fl(['#f5c518', '#e8574a', '#ffffff'][i % 3]), 8, 6); } });
      K.put([X, Z, 0], 0, 0, 0, (g) => { g.rod([-1.1, 2.3, 0], [1.1, 2.3, 0], 0.016, C.steel, 6); for (const s of [-1, 1]) g.rod([s * 1.0, 2.3, 0], [s * 1.0, 3, 0], 0.008, C.steel, 4); for (let i = 0; i < 6; i++) { const x = -0.95 + i * 0.38; g.rod([x, 2.3, 0], [x, 2.16, 0], 0.006, C.steel, 4); if (i % 2) g.cyl(x, 1.96, 0, 0.12, 0.13, 0.15, C.copper, 16, { bottom: true }); else { g.rod([x, 2.16, 0], [x, 2.02, 0], 0.01, C.dark, 5); disc(g, x, 1.92, 0, 0.13, 'z', 1, C.black, 18); disc(g, x, 1.92, -0.01, 0.13, 'z', -1, C.raw, 18); } } });
      K.rug(3.3, -7.6, 3.2, 2.4, { color: L.rug }); books(K, 'e', 2.6, 1.2, 1.9); K.plant([-4.9, -8.4, 0], { s: 1.0 });
    },
    room2(K) {
      for (const u of [2.4, 5.4]) K.put(K.wall('e', u, 0.24), 2.6, 0.44, 2.2, (g) => { for (let j = 0; j < 5; j++) { g.box(0, 0.1 + j * 0.46, 0, 2.6, 0.04, 0.42, vn('#c9a87c'), { bottom: true }); if (j < 4) for (let i = 0; i < 11; i++) { const x = -1.18 + i * 0.236, y = 0.14 + j * 0.46, c = ['#d8402c', '#e8b93a', '#6f9a45', '#b8784a', '#7a2f5a'][(i + j * 2) % 5]; if ((i + j) % 3 === 2) g.box(x, y, 0, 0.17, 0.26, 0.2, fl(c), { bev: 0.01 }); else { g.cyl(x, y, 0, 0.075, 0.075, 0.2, fl(c, { gloss: 0.7 }), 12); g.cyl(x, y + 0.2, 0, 0.07, 0.07, 0.03, C.brass, 12); } } } for (const s of [-1, 1]) g.box(s * 1.3, 0, 0, 0.04, 2.25, 0.42, vn('#c9a87c')); }); for (const [x, z] of [[6.3, -8.2], [6.9, -8.3]]) K.put([x, z, 0], 0.55, 0.45, 0.6, (g) => { g.ball(0, 0.3, 0, 0.26, 0.31, 0.21, m('fabric', '#e6d6b4'), 10, 6); g.cyl(0, 0.54, 0, 0.06, 0.12, 0.12, m('fabric', '#e6d6b4'), 8); });
      K.prop('jar', [8.9, -8.2, -0.6], (g) => { g.cyl(0, 0, 0, 0.13, 0.13, 0.3, fl('#dfeef0', { gloss: 0.9 }), 16); g.cyl(0, 0.3, 0, 0.1, 0.1, 0.05, vn('#a8733f'), 14); for (let i = 0; i < 8; i++) g.ball(Math.cos(i * 2.4) * 0.09, 0.05 + i * 0.03, Math.sin(i * 2.4) * 0.09, 0.05, 0.035, 0.05, fl('#c9924e'), 8, 5); }, { y: 0.8 }); K.put([8.9, -8.2, -0.6], 0.8, 0.5, 0.8, (g) => { g.box(0, 0, 0, 0.8, 0.8, 0.5, vn('#c9a87c'), { bev: 0.01 }); });
    },
    people: (N) => [
      { id: 'host', role: 'cook', v: 1, room: 'main', at: [-1.7, -5.0, PI / 2], do: 'talk', name: 'אשר ' + N, title: 'מבשל לשלושה, יוצא לשלושים', lines: ['נכנסים, יושבים, אוכלים. את השם תגיד לי אחר כך.', 'הפנקייקים מחכים להיפוך. לא מוקדם, לא מאוחר. בזהוב!', 'מי שיוצא מפה רעב, זה סימן שהמעלית הגיעה מהר מדי.'] },
      { id: 'gs', role: 'visitor', v: 9, room: 'main', at: [2.4, -6.7, 0.4], name: 'שכן מקומה 1', lines: ['באתי להחזיר כוס סוכר. זה היה בקיץ שעבר.'] },
    ],
    at: [-0.9, -3.9],
    actions: [
      { id: 'play', room: 'main', at: [0.2, -3.95], r: 1.4, first: true, text: 'להפוך פנקייקים', sub: 'F כשהוא זהוב', run: (R) => play(R) },
      { id: 'eat', room: 'main', at: [3.3, -8.6], r: 1.5, text: 'לשבת לאכול', run: (R) => { R.sfx('place'); R.work(1.4, 'טועמים…', () => R.toast((R.mem.pan || 0) > 2 ? 'הפנקייקים שלך. טעם של ניצחון, וסירופ.' : 'מרק ירקות, מנה שנייה, ועוד אחת "רק לטעום".', 'info', 4000)); } },
      { id: 'jar', room: 'room2', at: [8.3, -7.5], r: 1.4, text: 'להציץ בצנצנת העוגיות', run: (R) => { R.jr = 1; R.sfx('pop'); return ['עוגייה אחת. איש לא ראה.', 'אשר מהמטבח: "שמעתי את המכסה!"', 'יש פתק: "ידעתי. תיקח שתיים."'][(R.jn = (R.jn ?? -1) + 1) % 3]; } },
    ],
    start(R) { const h = hider(R); for (let i = 0; i < 3; i++) h('pk' + i, true); for (let i = 0; i < 4; i++) h('st' + i, !did(R, 'pan' + place.bid)); R.jr = 0; },
    step(R, dt) { R.jr = Math.max(0, (R.jr || 0) - dt * 1.4); const j = R.props.jar; if (j) { j.position.y = 0.8 + Math.sin(R.jr * PI) * 0.12; j.rotation.z = Math.sin(R.jr * 20) * 0.08 * R.jr; } },
  };
  function play(R) {
    const h = hider(R), X = 0.2, Z = -5.3, S = { n: 0, ok: 0, t: 0, st: 0, side: 0 }; for (let i = 0; i < 4; i++) h('st' + i, true);
    const show = (k) => { for (let i = 0; i < 3; i++) h('pk' + i, i !== k); }, tone = (t) => (t < 1.7 ? 0 : t < 2.75 ? 1 : 2);
    R.sfx('splashSmall', { volume: 0.2 });
    game(R, {
      cam: { x: 0.72, y: 1.62, z: -4.12, fov: 44 }, look: { x: X - 0.12, y: 1.12, z: Z }, text: 'לחכות… להפוך כשהוא זהוב', sub: 'פנקייק 1 מתוך 4 · E — לצאת',
      step(dt) {
        S.t += dt; const pan = R.props.pan;
        if (S.st === 0) { const k = tone(S.t); show(k); const o = R.props['pk' + k]; setAt(o, X, 0.962 + Math.sin(S.t * 24) * 0.0012, Z); o.rotation.x = 0; pan.rotation.x = 0; if (S.t > 4.2) { S.st = 2; S.t = 0; S.msg = 'נשרף. גם זה סוג של צבע'; R.sfx('clank'); } if (k === 1 && !S.g) { S.g = 1; R.sfx('ding', { volume: 0.2 }); } }
        else if (S.st === 1) { const k = S.t / 0.95, o = R.props['pk' + S.k]; o.position.y = 0.965 + Math.sin(Math.min(1, k) * PI) * 0.62; o.rotation.x = -Math.min(1, k) * 3 * PI; pan.rotation.x = S.t < 0.2 ? -S.t * 1.6 : Math.max(-0.32, -0.32 + (S.t - 0.2) * 1.2) * (S.t < 0.5 ? 1 : 0); if (k >= 1) { S.st = 2; S.t = 0; o.rotation.x = 0; R.sfx('place', { volume: 0.6 }); } }
        else if (S.t > 0.9) { if (S.good) { h('st' + S.ok, false); S.ok++; } S.good = 0; S.n++; S.g = 0; if (S.n >= 4) return false; S.st = 0; S.t = 0; gameSay(R, 'לחכות… להפוך כשהוא זהוב', `פנקייק ${S.n + 1} מתוך 4 · ${S.ok} בצלחת`); }
        else if (S.msg) { gameSay(R, S.msg, `${S.ok + (S.good || 0)} בצלחת`); S.msg = ''; }
      },
      f() { if (S.st) return; S.k = tone(S.t); S.good = S.k === 1 ? 1 : 0; S.msg = S.good ? 'מושלם! ישר לצלחת' : S.k ? 'מאוחר מדי. זה כבר פחם' : 'מוקדם מדי. הוא עוד דייסה'; S.st = 1; S.t = 0; R.sfx('whoosh', { volume: 0.5 }); },
      end() { for (let i = 0; i < 3; i++) h('pk' + i, true); if (S.n < 1) return; if (S.ok > (R.mem.pan || 0)) R.mem.pan = S.ok; const p = S.ok > 2 && once(R, 'pan' + place.bid, 18); R.say('host', S.ok === 4 ? `ארבעה מארבעה! בוא תעבוד אצלי.${p ? ' ₪18 מקדמה.' : ''}` : S.ok ? `${S.ok} מתוך 4.${p ? ' ₪18, ומגיע לך.' : ''} השאר הלכו לתוכי של השכן.` : 'לא נורא. גם אני התחלתי מהתקרה.', 5); },
    });
  }
}

// ================= שיפוצים =================
const PAINT = [['כחול ים', '#3f86b8'], ['צהוב שמש', '#eebb3a'], ['ירוק זית', '#8a9a4a'], ['כתום מנדרינה', '#e8843a'], ['ורוד אפרסק', '#eaa58c'], ['סגול חציל', '#7a5a94']];
function paint(place, L) {
  const N = 6, W0 = 5.4, Z = -0.1, X = (i) => -4.75 + (i + 0.5) * (W0 / N), H = 2.55, w = W0 / N, saved = () => { try { return (place.ctx.api('city').rooms().mem('upstairs') || {}).wall || {}; } catch { return {}; } };
  return {
    side: 'החדר שכבר גמור', sstyle: { floor: m('wood', '#b98a5c'), wall: m('plaster', '#d8e6ea') },
    main(K) {
      // הקיר הדרומי: שישה פסים בכל צבע. ניילון על הרצפה, סולם, דליים, ארגזים
      PAINT.forEach(([, c], k) => { for (let i = 0; i < N; i++) K.prop(`p${k}_${i}`, [X(i), Z, 0], (g) => { g.quad([w / 2 + 0.004, -H / 2, 0], [-w / 2 - 0.004, -H / 2, 0], [-w / 2 - 0.004, H / 2, 0], [w / 2 + 0.004, H / 2, 0], [0, 0, -1], m('plaster', c), [[i * w + w, 0], [i * w, 0], [i * w, H], [i * w + w, H]]); }, { y: 0.14 + H / 2 }); });
      K.put([0, 0, 0], 0, 0, 0, (g) => { g.box(-4.75 + W0 / 2, 2.72, Z + 0.0, W0 + 0.1, 0.05, 0.03, fl('#f5c518'), { bottom: true }); g.box(-4.75 - 0.03, 0.12, Z, 0.05, 2.62, 0.03, fl('#f5c518')); g.box(-4.75 + W0 + 0.03, 0.12, Z, 0.05, 2.62, 0.03, fl('#f5c518')); }); K.G.at(0, 0, 0, 0); K.G.flat(-5.2, -2.6, 1.1, -0.12, 0.01, fl('#e6ecec', { gloss: 0.5 }), true); for (let i = 0; i < 14; i++) K.G.ball(-4.6 + ((i * 37) % 53) / 10, 0.012, -0.5 - ((i * 23) % 19) / 10, 0.05 + (i % 3) * 0.03, 0.004, 0.05 + (i % 4) * 0.02, fl(PAINT[i % 6][1]), 9, 3);
      K.put([-4.4, -4.4, 0.4], 0.8, 0.9, 1.7, (g) => ladder(g, 1.75)); PAINT.forEach(([, c], k) => K.put([-2.9 + (k % 3) * 0.42, -3.6 - Math.floor(k / 3) * 0.42, 0], 0.34, 0.34, 0.32, (g) => { g.cyl(0, 0, 0, 0.15, 0.16, 0.3, C.white, 16, { top: fl(c, { gloss: 0.6 }) }); g.cyl(0, 0.26, 0, 0.163, 0.166, 0.03, C.steel, 16, { noTop: true }); g.box(0, 0.08, -0.158, 0.16, 0.12, 0.004, fl(c)); }));
      K.prop('roller', [X(0), Z - 0.1, 0], (g) => { g.rod([-w * 0.42, 0, 0], [w * 0.42, 0, 0], 0.05, m('fabric', '#f4f2ea'), 14); g.rod([w * 0.42, 0, 0], [w * 0.47, 0, -0.02], 0.012, C.steel, 5); g.rod([w * 0.47, 0, -0.02], [w * 0.47, -0.14, -0.1], 0.01, C.steel, 5); g.rod([w * 0.47, -0.14, -0.1], [0, -0.2, -0.12], 0.01, C.steel, 5); g.rod([0, -0.18, -0.12], [0, -0.62, -0.32], 0.02, fl('#e8562a'), 7); });
      // ספה מכוסה בסדין, ארגזים, ומנורה על הרצפה
      K.put([2.6, -6.4, -PI / 2], 2.2, 1.0, 0.7, (g) => { const c = m('fabric', '#f3f1ea'); g.box(0, 0, 0.05, 2.2, 0.42, 0.95, c, { bev: 0.1 }); g.box(0, 0.38, 0.36, 2.1, 0.42, 0.3, c, { bev: 0.12 }); for (const s of [-1, 1]) g.box(s * 1.0, 0.36, 0, 0.24, 0.24, 0.85, c, { bev: 0.1 }); }); for (const [x, z, n] of [[-4.6, -7.9, 3], [-3.7, -8.2, 2], [4.7, -8.2, 2]]) K.put([x, z, 0.1], 0.7, 0.6, n * 0.45, (g) => { for (let i = 0; i < n; i++) { g.box((i % 2) * 0.05, i * 0.45, 0, 0.62, 0.44, 0.5, fl('#c89a5e'), { bev: 0.01 }); g.box((i % 2) * 0.05, i * 0.45, 0, 0.08, 0.442, 0.505, fl('#e9dcc0')); } });
      K.table([-0.4, -6.2, 0], { w: 1.4, d: 0.7, color: '#d9c4a0', metal: true }); K.put([-0.4, -6.2, 0], 0, 0, 0, (g) => { for (let i = 0; i < 6; i++) g.box(-0.5 + i * 0.2, 0.756, -0.1 + (i % 2) * 0.12, 0.17, 0.006, 0.24, fl(PAINT[i][1])); mug(g, 0.55, 0.75, 0.2); g.box(0.2, 0.75, 0.22, 0.3, 0.05, 0.12, fl('#f5c518')); });
      // הצד שכבר גמור: קיר בצבע, ספרייה, שטיח, עץ ווילונות; ועוד סימנים של משפץ — דוגמאות צבע, פיגום, גלילים וארגז כלים
      A.rug(K, 2.4, -6.3, 3.4, 3.0, { color: '#e9dcc0', border: L.ac, bw: 0.16 }); A.bookcase(K, K.wall('e', 3.0, 0.2), { w: 2.0, h: 2.3, cols: 3, rows: 5, seed: 12, led: true }); A.tree(K, [4.9, -3.6, 0], { s: 1.35, kind: 'ficus', pot: L.ac }); A.floorLamp(K, [4.6, -5.2, 0], {}); for (const [a, b] of [[0.7, 5.0], [6.0, 10.3]]) A.drapes(K, 'n', a, b, { color: L.soft, w: 0.6 });
      A.lounge(K, [0.4, -8.0, 2.6], { color: L.ac }); A.coffee(K, [1.4, -7.5, 0], { round: true, w: 0.8, set: (g, h) => { A.vase(g, 0.05, h, 0, 1, L.ac, true); A.pile(g, -0.2, h, 0.1, 2, 6); } }); A.pendant(K, 1.4, -7.2, 2.1, 'basket', { s: 1.5 });
      PAINT.forEach(([, c], k) => K.put(K.wall('w', 1.0 + k * 0.62, 0.006), 0, 0, 0, (g) => { g.box(0, 1.15 + (k % 2) * 0.12, 0, 0.5, 0.72, 0.01, m('plaster', c), { bottom: true }); for (let i = 0; i < 3; i++) g.box(-0.16 + i * 0.14, 1.08 + (k % 2) * 0.12 - (i % 2) * 0.06, 0, 0.035, 0.12, 0.01, m('plaster', c), { bottom: true }); }));
      K.put([-4.5, -6.2, PI / 2], 1.9, 0.75, 1.5, (g) => { for (const x of [-0.85, 0.85]) for (const z of [-0.3, 0.3]) g.rod([x, 0, z], [x, 1.5, z], 0.025, fl('#f5c518'), 7); for (const y of [0.45, 1.0]) for (const z of [-0.3, 0.3]) g.rod([-0.85, y, z], [0.85, y, z], 0.018, fl('#f5c518'), 6); g.rod([-0.85, 0.1, -0.3], [0.85, 1.0, -0.3], 0.015, C.steel, 5); g.box(0, 1.42, 0, 1.85, 0.05, 0.7, vn('#c89a5e'), { bottom: true }); g.cyl(-0.5, 1.47, 0, 0.12, 0.13, 0.24, C.white, 14, { top: fl(PAINT[0][1], { gloss: 0.6 }) }); g.rod([0.2, 1.52, 0], [0.7, 1.52, 0.1], 0.045, m('fabric', PAINT[0][1]), 10); });
      for (let i = 0; i < 5; i++) K.put([-1.9 + i * 0.17, -8.55 + (i % 2) * 0.13, 0], 0.16, 0.16, 1.1, (g) => { g.cyl(0, 0, 0, 0.07, 0.07, 1.0 + (i % 3) * 0.12, m('paper', PAINT[(i + 1) % 6][1]), 12); g.cyl(0, 1.0 + (i % 3) * 0.12, 0, 0.03, 0.03, 0.004, C.dark, 8); }); K.put([-0.9, -4.3, 0.3], 0.55, 0.3, 0.35, (g) => { g.box(0, 0, 0, 0.52, 0.22, 0.26, fl('#d0322a', { gloss: 0.5 }), { bev: 0.03 }); for (const s of [-1, 1]) g.rod([s * 0.13, 0.22, 0], [s * 0.13, 0.31, 0], 0.012, C.steel, 5); g.rod([-0.13, 0.31, 0], [0.13, 0.31, 0], 0.018, C.dark, 6); });
    },
    room2(K) { K.bed(K.wall('e', 6.6, 1.1), { blanket: L.ac }); K.rug(7.0, -4.8, 2.4, 2.8, { color: L.rug }); books(K, 'w', 6.6, 1.6, 2.0, '#c9a87c'); K.picture(K.wall('e', 3.4, 0.03), { kind: 'hills', w: 1.2, h: 0.8 }); K.desk([7.4, -8.2, 0], { w: 1.3, color: '#c9a87c', pc: false, lamp: true, chair: null }); K.plant([9.0, -1.0, 0], { s: 1.0 }); },
    people: (N) => [
      { id: 'host', role: 'worker', v: 7, room: 'main', at: [1.9, -3.4, -2.3], do: 'talk', name: 'יואל ' + N, title: 'משפץ לבד. כבר ארבע שנים', lines: ['קיר אחד נשאר! אבל איזה צבע? אני עומד מולו מהחורף.', 'תבחר אתה. מה שתצבע, נשאר. הבטחתי לסולם.', 'הסלון יהיה מוכן עוד שבוע. השבוע הזה כבר בן שלוש.'] },
      { id: 'boy', role: 'boy', v: 5, room: 'room2', at: [7.6, -5.4, -1.2], name: 'אפרים', lines: ['לי צבעו בכחול. ביקשתי דינוזאור, אמרו "בהמשך".'], extra: true },
    ],
    at: [1.0, -2.9],
    actions: [
      { id: 'play', room: 'main', at: [-2.4, -2.1], r: 2.0, first: true, text: 'לצבוע את הקיר', sub: 'בוחרים צבע', run: (R) => { R.menu('איזה צבע?', PAINT.map(([n, c], k) => ({ label: n, item: { name: n, note: ['כמו חלון שני', 'בוקר כל היום', 'רגוע מאוד', 'מתעוררים מהר', 'חמים ונעים', 'אמיץ!'][k], verb: 'לטבול', art: { draw(cv) { const g = cv.getContext('2d'), W = cv.width, HH = cv.height; g.fillStyle = '#f1ece0'; g.fillRect(0, 0, W, HH); g.fillStyle = c; g.beginPath(); g.moveTo(W * 0.1, HH * 0.2); for (let i = 0; i <= 10; i++) g.lineTo(W * (0.1 + i * 0.08), HH * (0.2 + (i % 2) * 0.03)); g.lineTo(W * 0.9, HH * 0.75); for (let i = 10; i >= 0; i--) g.lineTo(W * (0.1 + i * 0.08), HH * (0.75 + ((i * 7) % 5) * 0.03)); g.fill(); } } }, run: () => { play(R, k); } }))); } },
      { id: 'sheet', room: 'main', at: [1.5, -6.4], r: 1.2, text: 'להציץ מתחת לסדין', run: (R) => { R.sfx('whoosh', { volume: 0.3 }); return ['ספה. בדיוק כמו שחשבת.', 'עוד סדין. יואל יסודי.', 'הנה השלט של המזגן! חיפשו אותו שנה.'][(R.sh = (R.sh ?? -1) + 1) % 3]; } },
    ],
    start(R) { const h = hider(R), W = saved()[place.bid]; for (let k = 0; k < 6; k++) for (let i = 0; i < N; i++) h(`p${k}_${i}`, W !== k); h('roller', true); },
    step() {},
  };
  function play(R, k) {
    const h = hider(R), M = (R.mem.wall = R.mem.wall || {}), was = M[place.bid], S = { i: 0, y: 0, lo: 0, hi: 0, v: 0 }, base = 0.14, band = (i, f) => { const o = R.props[`p${k}_${i}`]; if (!o) return; const on = f > 0.01; o.hidden = !on; o.visible = on; o.scale.y = f; o.position.y = base + (H * f) / 2; };
    if (was === k) for (let i = 0; i < N; i++) h(`p${k}_${i}`, true); for (let i = 0; i < N; i++) band(i, 0); h('roller', false); const place3 = () => setAt(R.props.roller, X(S.i), base + S.y * H, Z - 0.09); place3();
    game(R, {
      cam: { x: -1.6, y: 1.6, z: -3.9, fov: 60 }, look: { x: -2.1, y: 1.35, z: Z }, keys: ['↑'], text: 'להחזיק עד הסוף', sub: 'פס 1 מתוך 6 · E — לצאת',
      step(dt, G) {
        const I = R.ctx.input, u = I.down('up') ? 1 : I.down('down') ? -1 : 0; S.v += (u * 0.95 - S.v) * Math.min(1, dt * 6); S.y = clamp(S.y + S.v * dt); if (S.y > S.hi) S.hi = S.y; band(S.i, S.hi); place3(); R.props.roller.rotation.x = 0; if (Math.abs(S.v) > 0.3 && G.t - (S.s || 0) > 0.3) { S.s = G.t; R.sfx('reel', { volume: 0.12 }); }
        if (S.hi >= 0.995) { R.sfx('pop', { volume: 0.4 }); S.i++; if (S.i >= N) { G.won = 1; return false; } S.y = S.hi = S.v = 0; if (was != null && was !== k) h(`p${was}_${S.i - 1}`, true); gameSay(R, 'להחזיק עד הסוף', `פס ${S.i + 1} מתוך 6 · E — לצאת`); }
      },
      end(G) { h('roller', true); if (!G.won) { for (let i = 0; i < N; i++) { band(i, 0); if (was != null) { h(`p${was}_${i}`, false); const o = R.props[`p${was}_${i}`]; if (o) { o.scale.y = 1; o.position.y = base + H / 2; } } } return; } for (let j = 0; j < 6; j++) if (j !== k) for (let i = 0; i < N; i++) h(`p${j}_${i}`, true); M[place.bid] = k; const ks = Object.keys(M); if (ks.length > 40) delete M[ks[0]]; const p = once(R, 'wall' + place.bid, 24); R.sfx('cheer', { volume: 0.5 }); R.say('host', `${PAINT[k][0]}! זה בדיוק מה שהסלון חיכה לו.${p ? ' ₪24, והסולם מוחל לך.' : ''}`, 5); },
    });
  }
}

const KIND = { clocks, family, plants, cook, paint };
export default (place) => {
  const f = place.floor, L = LOOK[place.look], T = KIND[f.kind](place, L), give = giveAct(place, 'main', T.at, 'host', 'חבילה! מהדוד! …זה עוד שעון. לא משנה, תודה!', [T.at[0] + 0.7, 0.02, T.at[1] - 0.5]);
  const thanks = { clocks: 'חבילה מהדוד! …זה עוד שעון. תודה, צדיק!', family: 'סוף סוף! זה של יענקי. או של דוד. נריב על זה בערב.', plants: 'אדמה! ידעתי שיבוא יום טוב. תודה!', cook: 'התבלינים הגיעו! תישאר, חייבים לטעום.', paint: 'הברגים! חיכיתי להם מהקיץ. תודה!' }[f.kind];
  give.run = ((r) => (R, a) => r(R, a))(giveAct(place, 'main', T.at, 'host', thanks, [T.at[0] + 0.7, 0.02, T.at[1] - 0.5]).run);
  return {
    id: place.id, style: 'wood', storeys: [{ id: 'up', y: 0, h: 3.0, horizon: 0.12, rooms: [
      { id: 'main', name: f.name, r: [-5.5, -9, 5.5, 0], floor: m(...L.floor), wall: m('plaster', L.wall), dado: null, base: vn(L.wood), windows: [{ side: 'n', a: 0.6, b: 5.2, y0: 0.7, y1: 2.6 }, { side: 'n', a: 5.8, b: 10.4, y0: 0.7, y1: 2.6 }], lamps: [[-3, -2.6], [2.8, -2.6], [-3, -6.4], [2.8, -6.4]].map(([x, z]) => pend(x, z, 2.5, '#ffe9c4', 0.42)) },
      { id: 'room2', name: T.side, r: [5.5, -9, 9.7, 0], wall: m('plaster', L.wall), floor: m(...L.floor), dado: null, base: vn(L.wood), ...(T.sstyle || {}), windows: [{ side: 'n', a: 0.9, b: 3.3, y0: 0.9, y1: 2.4 }], lamps: [[7.6, -2.6], [7.6, -6.4]].map(([x, z]) => pend(x, z, 2.5, '#ffe9c4', 0.36)) },
    ], doors: [{ at: [5.5, -1.7], w: 1.0, h: 2.1, kind: 'swing', color: L.wood }] }],
    furnish: { main(K) { lift(K, 's', 1.5); T.main(K); if (f.kind !== 'paint') { coats(K, 's', 4.3, L.wood); for (let i = 0; i < 3; i++) K.picture(K.wall('s', 6.6 + i * 1.35, 0.03), { kind: ['sea', 'hills', 'tree'][(i + place.look) % 3], w: 0.95, h: 0.68, y: 1.4 + (i % 2) * 0.14, frame: L.wood }); K.rug(3.9, -1.9, 2.0, 1.4, { color: L.rug }); K.plant([-4.9, -0.7, 0], { s: 1.2, pot: L.ac }); } if (f.kind !== 'clocks') K.picture(K.wall('e', 5.2, 0.03), { kind: 'city', w: 1.3, h: 0.8, frame: L.wood }); parcelProp(K, [4.0, -1.4, 0]); }, room2: T.room2 },
    people: T.people(f.family), actions: [liftAct(place, 'main', [4.0, -0.95]), give, ...T.actions],
    start(R) { R._game = null; if (T.start) T.start(R); parcelStart(R, place); }, step(R, dt) { if (T.step) T.step(R, dt); gameStep(R, dt); },
    stop(R) { dropGame(R); }, ambience: null,
  };
};
