// סוכנות הרכב מבפנים (r7-dealer): אולם אחד גדול וחם — עץ, אבן בהירה, כחול הלוגו ומנורות ענבר. הרכבים הם הרכבים של הכביש (dealer_cars.js), והתצוגה
// מתחלפת כל יום (shared/dealer.js · lineup). חלון ראווה, במה מסתובבת, פינת יוקרה וספורט, פינת אופניים וקטנועים, דלפק של זלמן, פינת קפה, ומסירה בדלת הצדדית.
import { m } from './kit_mat.js';
import { realCars, carInfo } from './dealer_cars.js';
import { DEALER as D, lineup } from '../../../shared/dealer.js';

const PI = Math.PI, BAY_D = D.bayDoor, H = 5.6, X0 = D.hall.x0, X1 = D.hall.x1, Z0 = -D.hall.d;
const NAVY = m('flat', '#0c4272', { gloss: 0.35 }), OAK = m('veneer', '#b9814b', { gloss: 0.3 }), OAKD = m('veneer', '#7c4f2b', { gloss: 0.3 }), BRASS = m('metal', '#d9a441', { gloss: 0.75 }), CREAM = m('flat', '#efe6d6', { gloss: 0.4 }), AMBER = m('flat', '#ffc46b', { glow: 1 }), WARM = m('flat', '#ffe7bd', { glow: 1 }), DARK = m('flat', '#22282e', { gloss: 0.3 }), STONE = m('terrazzo', '#e2d8c6', { gloss: 0.7 });
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif';
const PAD = { window: 0.1, family: 0.1, lux: 0.16, bike: 0.12, hero: 0.32 };
const nis = (n) => '₪' + Math.round(n).toLocaleString('he-IL');

export default (place) => {
  const shop = place.shop, ctx = place.ctx, day = ctx.clock ? ctx.clock.day : 1;
  const L = lineup(day).map((s) => { const info = carInfo(s.type), c = shop.car(s.type) || { name: s.type, price: 0 }; return { ...s, info, name: c.name, price: c.price, y: PAD[s.zone] }; });
  const hero = L.find((s) => s.zone === 'hero'), S = { turn: 0, group: null, gift: 0 };
  const side = (s, x, z) => { const c = Math.cos(s.at[2]), n = Math.sin(s.at[2]); return [s.at[0] + x * c - z * n, s.at[1] + x * n + z * c]; }; // נקודה ליד הרכב, בצירים שלו (קדימה = ‎-z)

  // שלט המחיר ליד הרכב: עמוד עץ נמוך עם לוח
  function stand(K, s) {
    const bike = s.zone === 'bike', P = s.zone === 'hero' ? [-2.5, -7.9, 0.32] : bike ? [s.at[0] + 1.75, s.at[1] + 0.1, PI / 2] : (() => { const f = side(s, s.at[0] < 0 ? -(s.info.w / 2 + 0.75) : s.info.w / 2 + 0.75, -s.info.len / 2 + 0.5); return [f[0], f[1], s.at[2]]; })();
    const q = [P[0], P[1], s.zone === 'hero' ? PI - 0.3 : bike ? PI / 2 : s.zone === 'window' ? 0 : s.at[0] < 0 ? PI - 0.5 : PI + 0.5];
    K.put(q, 0.42, 0.3, 1.2, (g) => { g.box(0, 0, 0.05, 0.4, 0.04, 0.3, OAKD); g.box(0, 0.04, 0.08, 0.07, 0.86, 0.05, OAKD); g.box(0, 0.86, 0.05, 0.74, 0.5, 0.045, NAVY, { bev: 0.015, bottom: true }); }, { a: 0.4 });
    const f = K.pt(q, 0, 0.02), st = shop.stats(s.type);
    const face = (g, w, h) => {
      g.fillStyle = '#f8f2e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#07355f'; g.fillRect(0, 0, w, h * 0.34); g.fillStyle = '#f2a33a'; g.fillRect(0, h * 0.34, w, h * 0.025); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const fit = (t, y, px, c, wt = 800) => { g.font = `${wt} ${px}px ${FONT}`; const k = g.measureText(t).width; if (k > w * 0.92) g.font = `${wt} ${(px * w * 0.92) / k}px ${FONT}`; g.fillStyle = c; g.fillText(t, w / 2, y); };
      fit(s.name, h * 0.18, h * 0.2, '#fff7e6'); fit(nis(s.price), h * 0.56, h * 0.28, '#b8541c', 900); fit(st ? `עד ${st.kmh} קמ"ש` : '', h * 0.84, h * 0.13, '#44525e', 700);
    };
    const b = K.pt(q, 0, 0.08); K.sign({ x: f.x, z: f.z, y: 0.88, w: 0.7, h: 0.46, yaw: q[2], key: 'stand:' + s.id, draw: face }); K.sign({ x: b.x, z: b.z, y: 0.88, w: 0.7, h: 0.46, yaw: q[2] + PI, key: 'stand:' + s.id, draw: face });
    s.stand = K.pt(q, 0, -0.75);
  }

  function hall(K) {
    // הרצפה: אבן בהירה, שביל עץ מהדלת, פרקט כהה בפינת היוקרה ושטיח בפינת הקפה
    K.rug(0, -4.2, 4.4, 8, { tex: 'wood', color: '#c08a50' }); K.rug(11.4, -14.6, 12.6, 14, { tex: 'wood', color: '#5b3a22' }); K.rug(-11, -18.1, 5.2, 6.2, { tex: 'carpet', color: '#1d4f7c' }); for (const e of [-1, 1]) { K.rug(-11 + e * 2.7, -18.1, 0.2, 6.6, { tex: 'carpet', color: '#d08a3c' }); K.rug(-11, -18.1 + e * 3.2, 5.2, 0.2, { tex: 'carpet', color: '#d08a3c' }); }
    // תקרת קורות עץ, ומנורות תלויות
    K.put([0, 0, 0], 0, 0, 0, (g) => { for (let x = X0 + 1.5; x <= X1 - 1.4; x += 3) g.box(x, H - 0.34, Z0 / 2, 0.2, 0.34, -Z0 - 0.1, OAK, { bottom: true, noTop: true }); for (const x of [-13.5, -8, 8, 13.5]) for (const z of [-3.6, -9.2, -15.4]) { g.rod([x, H - 0.3, z], [x, 4.36, z], 0.014, DARK, 4); g.cyl(x, 4.0, z, 0.46, 0.13, 0.36, NAVY, 18); g.cyl(x, 4.0, z, 0.4, 0.4, 0.015, WARM, 16, { bottom: true }); } });
    // הבמה המסתובבת: עיגול עץ ופליז, וטבעת אור מעליה
    K.put([hero.at[0], hero.at[1], 0], 0, 0, 0, (g) => { g.cyl(0, 0, 0, 3.3, 3.2, 0.14, NAVY, 40, { top: OAKD }); g.cyl(0, 0.14, 0, 3.05, 3.0, 0.18, OAK, 40, { top: STONE }); g.cyl(0, 0.1, 0, 3.32, 3.32, 0.03, AMBER, 40); for (let i = 0; i < 28; i++) { const a = (i / 28) * PI * 2, b = ((i + 1) / 28) * PI * 2; g.rod([Math.cos(a) * 2.7, 4.5, Math.sin(a) * 2.7], [Math.cos(b) * 2.7, 4.5, Math.sin(b) * 2.7], 0.06, i % 7 ? WARM : BRASS, 6); if (i % 7 === 0) g.rod([Math.cos(a) * 2.7, 4.5, Math.sin(a) * 2.7], [Math.cos(a) * 2.7, H, Math.sin(a) * 2.7], 0.012, DARK, 4); } });
    for (let i = 0; i < 6; i++) K.solid(hero.at[0], hero.at[1], 6.1, 1.7, (i * PI) / 6, 0.4, { noShadow: i > 0 });
    // הבמות הנמוכות, ההתנגשות והצל של כל רכב
    for (const s of L) {
      if (s.zone === 'hero') continue; const w = s.info.w, l = s.info.len;
      if (s.zone !== 'bike') K.put([s.at[0], s.at[1], s.at[2]], 0, 0, 0, (g) => { const a = w + 0.9, b = l + 0.6, y = s.y; g.box(0, 0, 0, a, y, b, s.zone === 'lux' ? OAKD : OAK, { top: s.zone === 'lux' ? m('flat', '#1d2a36', { gloss: 0.7 }) : STONE, bev: 0.02 }); for (const e of [-1, 1]) g.box(e * (a / 2 + 0.01), y - 0.05, 0, 0.03, 0.03, b, s.zone === 'lux' ? BRASS : AMBER); });
      K.solid(s.at[0], s.at[1], w * 0.96, l * 0.97, s.at[2], s.zone === 'bike' ? 1 : 1.4, { a: 0.75 });
    }
    { const b = L.filter((s) => s.zone === 'bike'), z = b.reduce((a, s) => a + s.at[1], 0) / b.length; K.put([X0 + 1.7, z, 0], 0, 0, 0, (g) => { g.box(0, 0, 0, 3.2, PAD.bike, 6, OAK, { top: m('wood', '#cfa06a'), bev: 0.02 }); }); K.sign({ text: 'דו־גלגליים', x: X0 + 0.07, z, y: 2.7, w: 3.2, h: 0.62, yaw: PI / 2, bg: '#07355f', fg: '#ffe2a6' }); }
    for (const s of L) stand(K, s);
    // פינת היוקרה: קיר עץ כהה, כתובת פליז וחבל
    K.put([X1 - 0.1, -14.6, -PI / 2], 0, 0, 0, (g) => { g.box(0, 0, 0, 12.4, 4.4, 0.08, OAKD, { bottom: true, front: m('slats', '#6e4527') }); g.box(0, 4.4, -0.02, 12.6, 0.08, 0.14, BRASS); g.box(0, 0.5, -0.06, 12.3, 0.03, 0.03, AMBER); });
    K.sign({ text: 'יוקרה וספורט', x: X1 - 0.2, z: -14.6, y: 2.95, w: 5.4, h: 0.86, yaw: -PI / 2, bg: '#4a2d18', fg: '#ffd98a' });
    K.rope([[5.6, -8.4], [8.2, -8.4]]); K.rope([[11, -8.2], [13.4, -8.2]]);
    // הקיר האחורי: הלוגו והשם מעל הדלפק
    K.put([-1.8, Z0 + 0.06, PI], 0, 0, 0, (g) => { g.box(0, 0, 0, 9.6, 4.9, 0.1, NAVY, { bottom: true, ao: 1 }); for (let i = 0; i < 33; i++) g.box(-4.7 + i * 0.294, 0, -0.07, 0.06, 1.3, 0.05, OAK); g.box(0, 1.3, -0.08, 9.6, 0.06, 0.1, AMBER); });
    K.sign({ x: -1.8, z: Z0 + 0.14, y: 1.75, w: 8.6, h: 2.6, yaw: PI, draw: (g, w, h) => { g.fillStyle = '#07355f'; g.fillRect(0, 0, w, h); g.fillStyle = '#f6f1e7'; g.beginPath(); g.roundRect(w * 0.665, h * 0.06, w * 0.32, h * 0.88, h * 0.07); g.fill(); if (place.logo) place.logo(g, w * 0.675, h * 0.09, w * 0.3, h * 0.82); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff7e6'; g.font = `900 ${h * 0.34}px ${FONT}`; g.fillText('סוכנות הרכב', w * 0.33, h * 0.4); g.fillStyle = '#ffcf87'; g.font = `600 ${h * 0.125}px ${FONT}`; g.fillText('לכל משפחה יש רכב שמתאים לה', w * 0.33, h * 0.72); } });
    S.desk = K.counter([-3.4, -18.9, PI], { w: 4.2, color: '#b9814b', body: '#efe6d6', top: '#f3ece0', n: 2, pcs: 1, glow: '#ffc46b' });
    // לוח המפתחות מאחורי הדלפק
    K.put([4.1, Z0 + 0.12, PI], 0, 0, 0, (g) => { g.box(0, 1.4, -0.05, 1.5, 1.1, 0.06, OAK, { bottom: true, bev: 0.02 }); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const x = -0.58 + i * 0.23, y = 2.22 - j * 0.32; g.cyl(x, y, -0.1, 0.012, 0.012, 0.03, BRASS, 5); g.box(x, y - 0.16, -0.1, 0.05, 0.13, 0.02, (i * 5 + j * 3) % 4 ? DARK : m('flat', '#c8312b')); } });
    // שולחן מכירה עם שני כיסאות אורח
    S.sale = K.desk([3.6, -18.6, PI], { w: 1.7, color: '#b9814b', chair: '#0c4272' }); K.chair([3.1, -17.2, 0.1], { color: '#d08a3c' }); K.chair([4.2, -17.2, -0.1], { color: '#d08a3c' });
    // פינת הקפה
    S.sofa = K.sofa([-8.95, -18, -PI / 2], { w: 2.4, color: '#b86a32' }); K.sofa([-11.6, -15.5, 0], { w: 1.9, color: '#0c4272' }); K.table([-11.3, -17.7, 0], { w: 1, round: true, h: 0.48, color: '#b9814b' });
    K.kitchen([-11.2, Z0 + 0.42, PI], { w: 3.8, color: '#8a5a33', top: '#efe6d6' });
    K.put([-11.2, Z0 + 0.42, PI], 0, 0, 0, (g) => { g.box(-0.9, 0.92, 0.02, 0.52, 0.42, 0.4, m('metal', '#c9ced2', { gloss: 0.8 }), { bev: 0.04 }); g.box(-0.9, 1.0, -0.2, 0.36, 0.12, 0.03, DARK); g.cyl(-1.12, 1.34, 0.04, 0.05, 0.05, 0.12, CREAM, 10); for (let i = 0; i < 6; i++) g.cyl(0.0 + (i % 3) * 0.13, 0.92, -0.05 + Math.floor(i / 3) * 0.14, 0.035, 0.045, 0.09, i % 2 ? NAVY : CREAM, 10); g.cyl(0.95, 0.92, 0, 0.2, 0.2, 0.02, CREAM, 16); for (let i = 0; i < 7; i++) g.cyl(0.95 + Math.cos(i) * 0.11, 0.94, Math.sin(i) * 0.11, 0.045, 0.045, 0.025, m('flat', '#c58a4a'), 8); });
    K.sign({ text: 'הקפה עלינו', x: -11.2, z: Z0 + 0.08, y: 2.2, w: 3, h: 0.62, yaw: PI, bg: '#7c4f2b', fg: '#ffe9c4' });
    // תמונות של העיר, שעון ולוח "היום בתצוגה" ליד הכניסה
    K.board([X0 + 0.08, -13.6, PI / 2], { w: 1.5, h: 0.9 }); K.clock([-7.9, Z0 + 0.06, PI], { y: 3 });
    // מסירה: שער עם סרט מול הדלת הצדדית
    K.put([X0 + 0.35, -BAY_D, PI / 2], 0, 0, 0, (g) => { for (const x of [-1.7, 1.7]) { g.box(x, 0, 0, 0.16, 3.1, 0.16, NAVY); } g.box(0, 3.1, 0, 3.6, 0.42, 0.18, NAVY, { bottom: true }); for (let i = 0; i < 9; i++) g.ball(-1.6 + i * 0.4, 3.66 + Math.sin(i * 1.1) * 0.05, 0, 0.17, 0.2, 0.17, m('flat', ['#f2a33a', '#f6f1e7', '#2f7fd1', '#c8312b'][i % 4], { gloss: 0.6 }), 10, 7); });
    K.sign({ text: 'מסירת רכב חדש', x: X0 + 0.46, z: -BAY_D, y: 3.13, w: 3.2, h: 0.36, yaw: PI / 2, bg: '#07355f', fg: '#ffe2a6' });
    for (const [x, z, s] of [[-3.3, -0.8, 1.7], [3.3, -0.8, 1.7], [X1 - 0.8, -7.4, 1.8], [X0 + 0.8, -6.4, 1.6], [-7.4, Z0 + 0.7, 1.5], [6.2, Z0 + 0.7, 1.7]]) K.plant([x, z, 0], { s, pot: '#0c4272' });
  }

  const near = (s) => { // איפה עומדים כדי לראות את הרכב: לידו, בצד הפתוח של האולם
    if (s.zone === 'hero') return { at: [0, -7.2], r: 2.7 }; if (s.zone === 'bike') return { at: [s.at[0] + 1.75, s.at[1] - 0.3], r: 1.15 };
    return { at: [s.at[0], s.at[1]], r: s.info.len / 2 + 1.5 };
  };
  const after = (R) => (r) => { if (!r || !r.ok) return; R.say('zalman', 'תתחדש! המפתחות בידך, והרכב מחכה מהדלת הצדדית.', 5); const P = R.people.get('zalman'); if (P && P.gesture) try { P.gesture('thanks', 3); } catch { /* */ } R.sfx('ding'); };
  const leave = (R) => () => { R.say('zalman', 'סע בנחת, תחזור עם חיוך.', 3); R.after(0.5, () => R.exit('bay')); };

  return {
    style: 'lobby',
    storeys: [{ id: 'g', y: 0, h: H, rooms: [{ id: 'hall', name: 'אולם התצוגה', r: [X0, Z0, X1, 0], h: H, light: 1.02,
      floor: m('terrazzo', '#e0d5c1', { gloss: 0.75 }), wall: m('plaster', '#eee4d2'), dado: m('veneer', '#b9814b'), dadoH: 0.95, ceil: m('wood', '#d3a46c'),
      lamps: [-13.5, -8, 8, 13.5].flatMap((x) => [-3.6, -9.2, -15.4].map((z) => ({ x, z, w: 0.7, d: 0.7, y: 3.98, round: true, power: 1.25, range: 6.4, color: '#ffe6bf' }))).concat([{ x: 0, z: hero.at[1], w: 2.4, d: 2.4, y: 4.45, round: true, power: 1.7, range: 6.5, color: '#fff0d6' }, { x: -1.5, z: -18.6, w: 4, d: 0.4, y: 4.6, power: 1.3, range: 6, color: '#ffe9c8' }, { x: 0, z: -3, w: 1.2, d: 1.2, y: 4.8, power: 1.1, range: 6, color: '#fff0d6' }]),
      windows: [[0.25, 5.0], [5.14, 9.9], [10.04, 15.3], [20.7, 25.96], [26.1, 30.86], [31, 35.75]].map(([a, b]) => ({ side: 's', a, b, y0: 0.18, y1: 5.1 })) }],
    doors: [{ at: [0, 0], w: 3, h: 2.62, kind: 'slide' }, { at: [X0, -BAY_D], w: 2, h: 2.5, kind: 'slide' }] }],
    furnish: { hall },
    async models({ ctx: c, pause }) {
      const env = c.api('render').envMap(), fixed = await realCars(L.filter((s) => s !== hero), { env, pause, sync: !!(c.sync ?? c.test) }), h = await realCars([{ ...hero, at: [0, 0, 0] }], { env, pause, sync: !!(c.sync ?? c.test) });
      h.group.position.set(hero.at[0], hero.y, hero.at[1]); h.group.rotation.y = -hero.at[2]; S.group = h.group; S.tris = fixed.tris + h.tris; S.calls = fixed.calls + h.calls;
      return [{ obj: fixed.group, dispose: fixed.dispose }, { obj: h.group, dispose: h.dispose }];
    },
    people: () => [
      { id: 'zalman', role: 'seller', v: 2, room: 'hall', at: [S.desk.workers[0].x, S.desk.workers[0].z, PI], name: 'זלמן', title: 'מנהל הסוכנות', do: 'talk', lines: ['שלום וברוך הבא! תסתובב, תיגע, תשב. רכב קונים בנחת.'] },
      { id: 'naftali', role: 'clerk', v: 4, room: 'hall', at: [5.4, -5.6, PI + 0.3], roam: [[5.4, -5.6, PI + 0.3], [-4.8, -8.6, -1.2], [-10.9, -7.8, PI], [9.8, -9.2, 0.3]], wait: [7, 14], name: 'נפתלי', title: 'יועץ מכירות', lines: ['אנחנו מחליפים את התצוגה כל בוקר. מה שראית אתמול, מחר כבר אצל מישהו.', 'משפחה גדולה? סטיישן או מיניוואן. לבד בכביש? תסתכל על הבמה.', 'רוצה להרגיש את הרכב? תיקח נסיעת מבחן, זה חינם.'] },
      { id: 'dad', role: 'visitor', v: 2, room: 'hall', at: [-10.6, -8.3, 0.4], name: 'אבא של משפחה', lines: ['שמונה ילדים, שתי עגלות וכלב אחד בחלום. מיניוואן, אמרתי.', 'זלמן מסביר לי בפעם השלישית. סבלנות של ברזל.'] },
      { id: 'kid', role: 'boy', v: 3, room: 'hall', at: [-9.7, -8.1, -0.2], name: 'הבן שלו', lines: ['אבא, הרכב הזה מסתובב לבד!', 'אני כבר בחרתי. את האדום.'] },
      { id: 'zeide', role: 'elder', v: 1, room: 'hall', at: S.sofa.seats[1], extra: true, name: 'לקוח ותיק', lines: ['קניתי פה טנדר לפני ארבעים שנה. עדיין נוסע. אני, לא הטנדר.'] },
      { id: 'polish', role: 'worker', v: 6, room: 'hall', at: [16.4, -15.4, -1.9], extra: true, name: 'שמעון המבריק', lines: ['ככה. עוד מגבת אחת, ורואים בו את השמיים.'] },
    ],
    actions: (R) => [
      ...L.map((s) => ({ id: 'car:' + s.id, room: 'hall', ...near(s), text: `${s.name} · ${nis(s.price)}`, sub: () => { const c = shop.car(s.type); return c && c.owned ? 'כבר שלך' : 'מחיר, נתונים, קנייה ונסיעת מבחן'; }, run: () => shop.card(s.type, { color: s.color, done: after(R), leave: leave(R) }) })),
      { id: 'seller', room: 'hall', at: { x: S.desk.fronts[0].x, z: S.desk.fronts[0].z }, r: 1.9, first: true, text: 'לדבר עם זלמן', sub: 'כל הרכבים שבקטלוג', run: () => { R.say('zalman', 'ברוך הבא! הנה כל הקטלוג, תגיד לי מה מתאים לך.', 3.4); shop.openCatalog({ done: after(R) }); } },
      { id: 'coffee', room: 'hall', at: [-11.2, -19.9], r: 1.5, text: 'קפה ועוגייה', sub: 'על חשבון הבית', run: () => { R.work(1.6, 'מוזג קפה', () => { R.sfx('ding'); R.toast('קפה חם ועוגיית שוקולד. עכשיו אפשר לבחור רכב בנחת', 'info'); }, { sfx: 'click' }); } },
      { id: 'sofa', room: 'hall', at: [S.sofa.seats[0].x - 0.9, S.sofa.seats[0].z], r: 1.1, text: 'לשבת רגע', when: () => !R.st.seated, run: () => R.sit(S.sofa.seats[0]) },
      { id: 'board', room: 'hall', at: [X0 + 1, -13.6], r: 1.1, text: 'מה בתצוגה היום', sub: 'מתחלף כל יום', run: () => 'היום באולם: ' + L.map((s) => s.name).join(', ') },
    ],
    anchors: { seller: { room: 'hall', x: -3.4, z: -17.6, yaw: 0 }, stage: { room: 'hall', x: 0, z: -7.2, yaw: 0 }, delivery: { room: 'hall', x: X0 + 1.9, z: -BAY_D, yaw: -PI / 2 } },
    start(R) { R.call('ui', 'carHallWarm'); R.dealer = { shop, lineup: L, models: S }; },
    step(R, dt) { if (S.group) { S.turn += dt * 0.16; S.group.rotation.y = -hero.at[2] - S.turn; } },
    stop() { if (shop.wants()) setTimeout(() => shop.startTest(), 80); },
  };
};
