// התחנה המרכזית מבפנים: אולם גבוה עם לוח יציאות חי, קופה, קיוסק ותא כריזה; רציפים מקורים עם שני אוטובוסים בגודל מלא; ומחלקת אבדות.
// המטרה: קונים כרטיס, עולים לאוטובוס — הדלתות נסגרות, הוא זז — ויורדים בתחנה אמיתית מ-world.bus.
import { m } from './kit_mat.js';
import { cityMap } from './kit_signs.js';
import { PI, C, disc, drum, txt, fill, hider, ease, clamp, line, wheel } from './make_parts.js';
import { arriveAt, freeSpot, clockNow, clockTo } from './trip.js';

const BLUE = m('flat', '#1d5fa8', { gloss: 0.7 }), NAVY = m('flat', '#123c6b', { gloss: 0.35 }), YEL = m('flat', '#f5b700', { gloss: 0.6 }), GLA = m('flat', '#2a4358', { gloss: 0.95 }), SEAT = m('fabric', '#2f6fb3'), REDL = m('flat', '#e03a2a', { glow: 0.6 }), ROOF = m('metal', '#8fa3b5', { gloss: 0.4 });
const LINE = ['#f5b700', '#35a7e0', '#e8603a'], BUS = [{ x: -6.6, z: -20.4 }, { x: 6.4, z: -20.8 }], FARE = 6;
const loops = (R) => ((R && R.world && R.world.bus && R.world.bus.loops) || []).slice(0, 3);
/** היעדים: תחנה אחת לכל סביבה, עם השם של המקום הקרוב אליה */
function stops(R) {
  if (R.bs && R.bs.list) return R.bs.list; const poi = R.world.poi || [], out = [], here = R.world3(0, 0, 0);
  loops(R).forEach((l, li) => (l.stops || []).forEach((s) => { if (!Number.isFinite(s.x)) return; const p = poi.map((q) => [Math.hypot(q.x - s.x, q.z - s.z), q]).sort((a, b) => a[0] - b[0])[0], d = Math.hypot(s.x - here.x, s.z - here.z); if (!p || p[0] > 330 || d < 350 || /ring_road|runway|containers/.test(p[1].id)) return; const o = out.find((q) => q.poi === p[1].id); if (o) { if (p[0] < o.near) Object.assign(o, { near: p[0], s, li, d }); return; } out.push({ poi: p[1].id, name: p[1].name, near: p[0], s, li, d }); }));
  out.sort((a, b) => a.d - b.d); if (R.bs) R.bs.list = out; return out;
}
/** אוטובוס עירוני לאורך z, החזית אל ‎-z. דלתות בצד ימין (‎+x) */
function coach(g, lit) {
  g.box(0, 0.34, 0, 2.5, 0.95, 10.8, BLUE, { bev: 0.05, bottom: true }); g.box(0, 1.29, 0, 2.42, 1.1, 10.7, GLA, { bev: 0.03 }); g.box(0, 2.36, 0, 2.5, 0.5, 10.8, BLUE, { bev: 0.14 }); g.box(0, 0.72, 0, 2.53, 0.12, 10.83, YEL); g.box(0, 2.86, 1.2, 1.5, 0.2, 3.6, C.white, { bev: 0.05 });
  for (const s of [-1, 1]) for (let i = 0; i <= 7; i++) g.box(s * 1.2, 1.29, -5.25 + i * 1.5, 0.05, 1.1, 0.1, BLUE); for (const z of [-3.5, 3.3]) for (const s of [-1, 1]) wheel(g, s * 1.13, 0.48, z, 0.48, 0.3);
  g.box(0, 1.2, -5.4, 2.2, 1.25, 0.06, GLA); g.box(0, 2.44, -5.43, 1.8, 0.3, 0.05, lit); for (const s of [-1, 1]) { g.box(s * 0.9, 0.62, -5.43, 0.42, 0.2, 0.05, C.lamp); g.box(s * 1.0, 0.8, 5.42, 0.22, 0.34, 0.04, REDL); g.box(s * 1.44, 1.75, -5.2, 0.2, 0.42, 0.12, C.black, { bottom: true }); }
}
const doorLeaf = (g) => { g.box(0, 0.36, 0, 0.04, 2.0, 0.62, GLA, { bottom: true }); for (const s of [-1, 1]) g.box(0.012, 0.36, s * 0.3, 0.05, 2.0, 0.05, YEL, { bottom: true }); };

/** לוח יציאות: קו, לאן, דקות */
function board(g, w, h, t, R) {
  fill(g, w, h, '#071320'); g.fillStyle = '#f5b700'; g.fillRect(0, 0, w, h * 0.16); txt(g, 'יציאות', w * 0.5, h * 0.085, h * 0.11, '#0b1b2e', 'center', 900); if (!R || !R.world) return;
  const L = stops(R).slice(0, 6), tod = R.tod() * 60; L.forEach((q, i) => { const ev = 7 + q.li * 3 + i, min = Math.ceil(ev - (tod % ev)), y = h * (0.245 + i * 0.13); g.fillStyle = i % 2 ? '#0d1f33' : '#10263e'; g.fillRect(0, y - h * 0.06, w, h * 0.12); g.fillStyle = LINE[q.li]; g.fillRect(w * 0.9, y - h * 0.045, w * 0.075, h * 0.09); txt(g, String(q.li + 1), w * 0.9375, y, h * 0.08, '#0b1b2e', 'center', 900); txt(g, q.name, w * 0.87, y, h * 0.078, '#fff', 'right', 700, w * 0.55); txt(g, min < 2 ? 'עכשיו' : `${min} דק׳`, w * 0.03, y, h * 0.078, min < 2 && Math.floor(t * 2) % 2 ? '#fff' : '#ffd34d', 'left'); });
}

function hall(K, R, place) {
  const G = K.G;
  // תקרת קורות משולשות, עמודים כחולים ופסי קווים על הרצפה אל הרציפים
  G.at(0, 0, 0, 0); for (let x = -10; x <= 10; x += 5) { G.box(x, 5.72, -6.5, 0.18, 0.18, 12.6, ROOF, { bottom: true }); G.box(x, 4.95, -6.5, 0.12, 0.12, 12.6, ROOF, { bottom: true }); for (let i = 0; i < 9; i++) G.rod([x, 5.0, -0.6 - i * 1.4], [x, 5.75, -1.3 - i * 1.4], 0.035, ROOF, 5); }
  for (const x of [-9.8, 9.8]) for (const z of [-3.4, -9.6]) K.column([x, z, 0], { w: 0.42, h: 5, round: true, tex: 'flat', color: '#1d5fa8' });
  LINE.forEach((c, i) => { line(K, -0.55 + i * 0.4, -12.9, -0.25 + i * 0.4, -1.6, c); });
  K.tv([0, -12.86, PI], { w: 6.4, h: 2.0, y: 3.35, id: 'bsBoard', fps: 2, draw: board });
  // קופה: ביתן מעוגל עם חלונות
  K.put([-9.1, -6.4, PI / 2], 4.4, 1.3, 2.6, (g) => { g.box(0, 0, 0, 4.4, 1.05, 1.2, NAVY, { bev: 0.03 }); g.box(0, 1.05, -0.12, 4.5, 0.06, 1.15, C.white, { bottom: true, bev: 0.012 }); for (const x of [-2.15, 0, 2.15]) g.box(x, 1.1, -0.35, 0.08, 1.35, 0.08, YEL); g.box(0, 2.45, -0.1, 4.6, 0.45, 1.3, YEL, { bev: 0.05, bottom: true }); for (const x of [-1.1, 1.1]) { g.box(x, 1.1, 0.25, 0.5, 0.36, 0.05, C.dark); g.cyl(x + 0.55, 1.11, -0.2, 0.08, 0.09, 0.05, C.steel, 12); } });
  K.sign({ x: -8.42, z: -6.4, y: 2.52, w: 3.4, h: 0.36, yaw: PI / 2, text: 'כרטיסים · ₪6 לכל מקום', bg: '#f5b700', fg: '#0b1b2e' });
  // ספסלי המתנה גב אל גב, מזוודות נטושות־למחצה, ומפת הקווים
  for (const [x, z] of [[4.4, -3.7], [4.4, -8.2]]) { K.bench([x, z - 0.36, 0], { n: 6, color: '#f5b700' }); K.bench([x, z + 0.36, PI], { n: 6, color: '#1d5fa8' }); }
  for (const [x, z, c] of [[1.9, -4.2, '#c8372d'], [7.0, -9.2, '#4f8a45'], [2.2, -8.8, '#7a4fb0']]) K.put([x, z, 0.3], 0.46, 0.3, 0.7, (g) => { g.box(0, 0.06, 0, 0.44, 0.6, 0.26, m('flat', c, { gloss: 0.4 }), { bev: 0.04 }); for (const s of [-0.12, 0.12]) g.rod([s, 0.64, 0.08], [s, 0.98, 0.08], 0.012, C.steel, 5); g.rod([-0.12, 0.98, 0.08], [0.12, 0.98, 0.08], 0.018, C.dark, 6); for (const s of [-0.16, 0.16]) g.ball(s, 0.035, 0, 0.035, 0.035, 0.035, C.black, 6, 4); });
  K.tv(K.wall('e', 3.0, 0.05), { w: 3.6, h: 2.2, y: 1.3, id: 'bsMap', fps: 0.5, draw: cityMap({ title: 'שלושת הקווים', marks: (Q) => loops(Q).flatMap((l, i) => (l.stops || []).filter((s) => Number.isFinite(s.x)).map((s) => ({ x: s.x, z: s.z, r: 4, color: LINE[i] }))) }) });
  K.vending(K.wall('s', 3.2, 0.4), { color: '#e8603a' }); K.vending(K.wall('s', 4.3, 0.4), { color: '#1d5fa8' }); K.clock([0, -0.1, 0], { y: 3.5 });
  // תא הכריזה: מיקרופון על דלפק קטן
  K.put([9.6, -12.0, 0], 2.4, 1.0, 1.2, (g) => { g.box(0, 0, 0, 2.4, 0.98, 0.9, NAVY, { bev: 0.04 }); g.box(0, 0.98, 0, 2.5, 0.06, 1.0, C.white, { bottom: true }); g.cyl(0, 1.04, -0.1, 0.09, 0.09, 0.03, C.dark, 12); g.rod([0, 1.06, -0.1], [0, 1.36, -0.02], 0.014, C.steel, 6); g.ball(0, 1.42, 0.02, 0.06, 0.08, 0.06, C.dark, 10, 7); for (let i = 0; i < 5; i++) g.cyl(-0.9 + i * 0.14, 1.04, 0.1, 0.04, 0.04, 0.03, i === 1 ? C.stop : C.go, 8); });
  K.sign({ x: 9.6, z: -12.86, y: 2.1, w: 2.6, h: 0.42, yaw: PI, text: 'כריזה · לא לצחקק', bg: '#123c6b', fg: '#ffd34d' }); void place;
}
function bays(K) {
  const G = K.G; for (const b of BUS) { line(K, b.x - 1.9, -29.4, b.x - 1.78, -14.6, '#ffffff'); line(K, b.x + 1.78, -29.4, b.x + 1.9, -14.6, '#ffffff'); }
  // האי המרכזי: מדרכה, ספסל, גגון ותמרורי קו
  K.put([0, -21.4, 0], 0, 0, 0, (g) => { g.box(0, 0, 0, 5.4, 0.035, 14, m('stone', '#c9c2b2')); for (const s of [-1, 1]) g.box(s * 2.66, 0, 0, 0.1, 0.045, 14, YEL); });
  for (const [x, i] of [[-3.6, 0], [3.1, 1]]) K.put([x, -15.6, 0], 0.3, 0.3, 2.9, (g) => { g.cyl(0, 0, 0, 0.16, 0.14, 0.06, C.dark, 12); g.cyl(0, 0.06, 0, 0.045, 0.045, 2.8, C.steel, 8); g.box(0, 2.25, 0, 0.7, 0.62, 0.07, m('flat', LINE[i * 2]), { bev: 0.02, bottom: true }); });
  K.sign({ x: -3.6, z: -15.555, y: 2.3, w: 0.6, h: 0.5, yaw: PI, text: '1', bg: LINE[0], fg: '#0b1b2e' }); K.sign({ x: 3.1, z: -15.555, y: 2.3, w: 0.6, h: 0.5, yaw: PI, text: '3', bg: LINE[2], fg: '#fff' });
  K.bench([0, -20.6, 0], { n: 5, color: '#1d5fa8' }); K.plant([-1.9, -24.6, 0], { s: 1.3 }); K.plant([1.9, -24.6, 0], { s: 1.3 }); K.bin([2.1, -20.4, 0]);
  K.prop('bus0', [BUS[0].x, BUS[0].z, 0], (g) => coach(g, m('flat', LINE[0], { glow: 0.9 }))); K.solid(BUS[0].x, BUS[0].z, 2.6, 10.9, 0, 2.8);
  for (const s of [-1, 1]) K.prop('leaf' + s, [BUS[0].x + 1.28, BUS[0].z - 1.6 + s * 0.32, 0], doorLeaf);
  K.put([BUS[1].x, BUS[1].z, 0], 2.6, 10.9, 2.8, (g) => coach(g, m('flat', LINE[2], { glow: 0.9 }))); K.put([BUS[1].x - 1.28, BUS[1].z - 1.6, 0], 0, 0, 0, (g) => { for (const s of [-1, 1]) { g.box(0, 0.36, s * 0.32, 0.04, 2.0, 0.62, GLA, { bottom: true }); g.box(0, 0.36, s * 0.32, 0.05, 2.0, 0.04, YEL); } });
  // שערי היציאה המפוספסים בקיר הצפוני, וקורות הגג
  for (const b of BUS) K.put([b.x, -29.86, PI], 4.2, 0.2, 4.2, (g) => { g.box(0, 0, 0, 4.2, 4.2, 0.08, m('panel', '#c3ccd4'), { front: m('slats', '#dfe5ea') }); g.box(0, 0, -0.05, 4.2, 0.45, 0.03, m('hazard', '#ffffff')); for (const s of [-1, 1]) g.box(s * 2.15, 0, 0, 0.16, 4.3, 0.2, NAVY); });
  G.at(0, 0, 0, 0); for (let z = -15; z > -30; z -= 3) { G.box(0, 5.2, z, 23.6, 0.24, 0.2, ROOF, { bottom: true }); for (let i = 0; i < 12; i++) G.rod([-11.5 + i * 2, 5.2, z], [-10.5 + i * 2, 5.75, z], 0.03, ROOF, 4); }
  K.put([-10.9, -15.2, PI / 2], 1.6, 0.8, 1.2, (g) => { g.box(0, 0, 0, 1.5, 0.12, 0.8, C.dark); for (let i = 0; i < 4; i++) g.box(-0.5 + (i % 2) * 0.62, 0.12 + Math.floor(i / 2) * 0.42, 0, 0.56, 0.4, 0.5, m('flat', ['#c8372d', '#4f8a45', '#8a5a33', '#2f6b9c'][i]), { bev: 0.03 }); g.rod([0.72, 0.1, 0.3], [0.85, 1.05, 0.3], 0.02, C.steel, 6); });
}
const LOST = [['מטרייה עם ידית ברווז', '#f2b705'], ['כינור בלי נרתיק', '#8a4b26'], ['נעל שמאל, מידה 44', '#2f3540'], ['עציץ בשם מוטי', '#4f8a45'], ['מזוודה שמתקתקת. זה שעון', '#c8372d'], ['סיר מרק. עדיין חם', '#8fa3b5']];
function lost(K) {
  K.counter([15.4, -5.4, PI], { w: 4.2, color: '#c98a3c', tex: 'slats', top: '#efe3c8', n: 1, pcs: 0 });
  // מדפי האבדות: כל חפץ אחר
  for (const z of [-7.4, -10.0]) K.put([18.55, z, -PI / 2], 2.4, 0.6, 2.5, (g) => { for (const s of [-1, 1]) g.box(s * 1.17, 0, 0, 0.06, 2.5, 0.6, C.oak); for (let j = 0; j < 4; j++) { const y = 0.1 + j * 0.62; g.box(0, y, 0, 2.3, 0.04, 0.58, C.oak, { bottom: true }); for (let i = 0; i < 4; i++) { const x = -0.85 + i * 0.57, q = (i * 3 + j * 5) % 7, c = m('flat', LOST[(i + j * 2) % 6][1], { gloss: 0.3 }); if (q < 2) g.box(x, y + 0.04, 0, 0.42, 0.3, 0.2, c, { bev: 0.04 }); else if (q === 2) g.ball(x, y + 0.2, 0, 0.16, 0.16, 0.16, c, 10, 6); else if (q === 3) { g.cyl(x, y + 0.04, 0, 0.13, 0.16, 0.24, c, 12); g.box(x, y + 0.28, 0, 0.36, 0.03, 0.05, C.dark); } else if (q === 4) { g.rod([x - 0.18, y + 0.06, 0.1], [x + 0.18, y + 0.42, -0.05], 0.025, c, 6); g.cyl(x + 0.1, y + 0.3, -0.04, 0.14, 0.01, 0.2, c, 8); } else if (q === 5) { g.cyl(x, y + 0.04, 0, 0.17, 0.19, 0.05, c, 14); g.cyl(x, y + 0.09, 0, 0.11, 0.09, 0.14, c, 14); } else g.box(x, y + 0.04, 0, 0.3, 0.44, 0.14, c, { bev: 0.03 }); } } });
  K.put([13.4, -10.9, 0], 1.2, 1.0, 1.3, (g) => { for (let i = 0; i < 7; i++) g.rod([-0.3 + (i % 4) * 0.2, 0.1, -0.2 + (i % 3) * 0.2], [-0.42 + (i % 4) * 0.28, 1.15, -0.26 + (i % 3) * 0.26], 0.018, m('flat', LOST[i % 6][1]), 5); g.cyl(0, 0, 0, 0.4, 0.46, 0.6, m('slats', '#a8743a'), 14, { top: C.dark }); });
  K.sign({ x: 15.5, z: -12.86, y: 2.3, w: 4.2, h: 0.7, yaw: PI, text: 'אבדות ומציאות\nאיבדת? מצאנו. מצאת? איבדנו', bg: '#c98a3c', fg: '#fff6e0', fg2: '#3b2412' });
}

export default (place) => ({
  id: place.id, style: 'lobby',
  storeys: [{ id: 'g', y: 0, h: 6, rooms: [
    { id: 'hall', name: 'אולם הנוסעים', r: [-12, -13, 12, 0], h: 6, floor: m('terrazzo', '#cfd6da'), wall: m('panel', '#e9eef2'), dado: m('tile', '#1d5fa8'), dadoH: 1.3, base: null, ceil: m('panel', '#dfe7ee'), lamps: [-7.5, -2.5, 2.5, 7.5].flatMap((x) => [-3.4, -9.4].map((z) => ({ x, z, w: 2.6, d: 0.32, y: 5.0, power: 2.2, range: 8 }))), windows: [{ side: 's', a: 1.0, b: 8.6, y0: 0.5, y1: 5.0 }, { side: 's', a: 15.4, b: 19, y0: 0.5, y1: 5.0 }], glass: [{ side: 'n', a: 1.0, b: 7.6, y0: 0.6, y1: 3.0 }, { side: 'n', a: 14.0, b: 20.0, y0: 1.3, y1: 3.0 }] },
    { id: 'bays', name: 'הרציפים', r: [-12, -30, 12, -13], h: 6, floor: m('concrete', '#7d8287'), wall: m('concrete', '#c5c9c9'), dado: m('flat', '#123c6b'), dadoH: 0.9, base: null, ceil: m('metal', '#6c7a87'), lamps: 'strip', lampStep: 4.4, windows: [{ side: 'w', n: 4, y0: 3.4, y1: 5.0 }, { side: 'e', n: 4, y0: 3.4, y1: 5.0 }] },
    { id: 'lost', name: 'אבדות ומציאות', r: [12, -13, 19, 0], h: 3.4, floor: m('wood', '#b78a56'), wall: m('plaster', '#f2dfb6'), dado: m('veneer', '#a8743a'), dadoH: 1.0, ceil: m('plaster', '#fbf3df'), lamps: 'spot', windows: [{ side: 's', n: 1, w: 2.6 }] },
  ], doors: [{ at: [0, 0], w: 3.2, h: 2.8, kind: 'slide' }, { at: [0, -13], w: 3.4, h: 3.0, kind: 'open' }, { at: [12, -4.0], w: 1.8, h: 2.5, kind: 'open' }] }],
  furnish: { hall: (K, R) => hall(K, R, place), bays, lost },
  people: [
    { id: 'cashier', role: 'clerk', v: 3, room: 'hall', at: [-10.2, -6.4, PI / 2], name: 'אורי מהקופה', lines: ['כרטיס אחד, שישה שקלים, וכל העיר בחלון.', 'האוטובוס יוצא בזמן. הזמן שלו, לא שלך.'] },
    { id: 'announcer', role: 'guard', v: 1, room: 'hall', at: [9.6, -12.45, PI], name: 'גבי מהכריזה', lines: ['פעם אמרתי "רציף שתיים" במקום "שלוש". חמישים איש פגשו את הדודים שלהם במקרה.'] },
    { id: 'driver', role: 'officer', v: 2, room: 'bays', at: [BUS[0].x + 2.35, BUS[0].z - 3.4, PI / 2], name: 'שמוליק הנהג', lines: ['עולים מקדימה, מחזיקים חזק, ואומרים שלום לנהג. השלום הכי חשוב.', 'אני מכיר כל בור בכביש. נתתי להם שמות.'] },
    { id: 'w1', role: 'visitor', v: 2, room: 'hall', at: { x: 3.3, z: -4.06, yaw: 0, sit: true }, name: 'נוסע', lines: ['אני מחכה לקו 2. או שקו 2 מחכה לי. כבר לא ברור.'] }, { id: 'w2', role: 'elder', v: 5, room: 'hall', at: { x: 5.0, z: -7.84, yaw: PI, sit: true }, name: 'ר׳ מאיר', lines: ['אני לא נוסע. פשוט נחמד פה.'] },
    { id: 'w3', role: 'boy', v: 5, room: 'hall', roam: [[0.8, -10.6, 0], [-3.6, -3.2, PI], [7.8, -5.8, PI / 2]], wait: [4, 8], name: 'דודי', lines: ['ספרתי שבעה עשר אוטובוסים! אחד היה משאית.'] }, { id: 'w4', role: 'visitor', v: 8, room: 'bays', at: { x: 0, z: -20.6, yaw: 0, sit: true }, extra: true },
    { id: 'finder', role: 'seller', v: 6, room: 'lost', at: [15.4, -6.6, PI], name: 'זונדל מהאבדות', lines: ['לפני שנה מצאנו פיל. בובה. הבעלים עוד לא צלצל.', 'הדבר הכי נפוץ? מטריות. הדבר הכי נדיר? שתיים של אותו אדם.'] },
  ],
  actions: [
    { id: 'ticket', room: 'hall', at: [-7.5, -6.4], r: 1.7, text: (R) => (R.mem.to ? 'להחליף כרטיס' : 'לקנות כרטיס — ₪6'), sub: (R) => { const q = R.mem.to && stops(R).find((x) => x.poi === R.mem.to); return q ? `עכשיו: ${q.name}, קו ${q.li + 1}` : 'לאן נוסעים?'; }, run: (R) => { R.menu('לאן?', stops(R).slice(0, 9).map((q) => ({ label: `${q.name} · ₪${FARE}`, item: { name: q.name, price: R.mem.to ? 0 : FARE, note: `קו ${q.li + 1}, כ-${Math.round(q.d / 420) + 3} דקות`, verb: 'לקנות', art: { draw: (c) => ticketArt(c, q) } }, run: () => { if (!R.mem.to && !R.pay(FARE, 'bus')) return; R.mem.to = q.poi; R.sfx('coin'); R.say('cashier', `${q.name}, קו ${q.li + 1}. האוטובוס הכחול, ברציף משמאל.`, 5); } }))); } },
    { id: 'board', room: 'bays', at: [BUS[0].x + 2.3, BUS[0].z - 1.6], r: 1.7, first: true, when: (R) => R.bs && !R.bs.go, text: (R) => (R.mem.to ? 'לעלות לאוטובוס' : 'האוטובוס — צריך כרטיס'), sub: (R) => { const q = R.mem.to && stops(R).find((x) => x.poi === R.mem.to); return q ? `אל ${q.name}` : 'הקופה באולם, מצד שמאל של הכניסה'; }, run: (R) => (R.mem.to ? R.bs.ride() : R.say('driver', 'בלי כרטיס אני לא מסיע. גם את אחי לא הסעתי.')) },
    { id: 'honk', room: 'bays', at: [BUS[1].x - 2.3, BUS[1].z - 4.6], r: 1.5, text: 'לצפור בצופר', run: (R) => { R.sfx('horn', { volume: 0.5 }); R.say('driver', 'מי צפר?! …נו, צליל יפה, אה?'); } },
    { id: 'mic', room: 'hall', at: [9.6, -10.7], r: 1.4, text: 'לדבר במיקרופון', run: (R) => { R.menu('מה לכרוז?', ['האוטובוס לשוק מחכה. גם העגבניות', 'מי שאיבד מטרייה — יש לנו שלושים ואחת', 'נא לא לרוץ. חוץ ממי שמאחר'].map((s) => ({ label: s, run: () => { R.sfx('ding', { volume: 0.8 }); R.after(0.7, () => { R.toast('📢 ' + s, 'talk', 5000); for (const id of ['w1', 'w2', 'cashier']) { const P = R.people.get(id); if (P) { P.anim.talk(true); P.talkT = 2; P.faceT = { x: 9.6, z: -12 }; } } }); } })), 'side'); } },
    { id: 'find', room: 'lost', at: [15.4, -4.0], r: 1.6, text: 'לשאול מה נמצא היום', run: (R) => { const d = (R.ctx.clock && R.ctx.clock.day) || 1, q = LOST[d % LOST.length][0]; if (R.mem.lostDay !== d) { R.mem.lostDay = d; R.earn(15, 'lost'); R.sfx('coin'); R.say('finder', `${q}! זה שלך? לא? אז קח 15 שקל, על היושר.`, 5.5); } else R.say('finder', `היום רק זה: ${q}. מחר יהיה משהו אחר, תמיד יש.`, 5); } },
    { id: 'dig', room: 'lost', at: [17.4, -8.7], r: 1.5, text: 'לחטט במדף', run: (R) => { R.sfx('place', { volume: 0.4 }); R.mem.dig = ((R.mem.dig || 0) + 1) % LOST.length; return `מצאת: ${LOST[R.mem.dig][0]}`; } },
  ],
  start(R) {
    const S = (R.bs = { go: null, list: null }); void hider; stops(R);
    S.ride = () => {
      const q = stops(R).find((x) => x.poi === R.mem.to); if (!q) { delete R.mem.to; return; }
      const ctx = R.ctx; let spot = null; for (let r = 2; r < 26 && !spot; r += 1.5) for (let a = 0; a < 16 && !spot; a++) { const x = q.s.x + Math.cos(a * PI / 8) * r, z = q.s.z + Math.sin(a * PI / 8) * r; if (freeSpot(ctx, x, z)) spot = { x, z, heading: q.s.heading || 0 }; }
      if (!spot) { R.say('driver', 'התחנה הזאת סגורה כרגע. תחליף כרטיס בקופה, בלי תשלום.'); return; }
      R.sfx('door', { volume: 0.5 }); S.go = { t: 0 }; R.shot({ x: BUS[0].x + 5.4, y: 2.2, z: BUS[0].z + 6.2, fov: 56 }, { x: BUS[0].x, y: 1.4, z: BUS[0].z - 2 }, 3.4, () => { const at = clockNow(ctx) + q.d / 420 + 3; arriveAt(R, spot, { title: q.name, sub: 'יורדים מהאוטובוס…', icon: '🚌', row: ['קו ' + (q.li + 1), q.name], bg: place.bg, done: () => { clockTo(ctx, at); delete R.mem.to; R.mem.rides = (R.mem.rides || 0) + 1; R.emit('bus:arrived', { to: q.poi }); } }); });
    };
  },
  step(R, dt) {
    const S = R.bs, P = R.props; if (!S || !P.bus0) return; let k = 1, dz = 0;
    if (S.go) { S.go.t += dt; k = 1 - ease(clamp((S.go.t - 0.2) / 0.8)); const q = Math.max(0, S.go.t - 1.3); dz = -q * q * 0.9; if (q > 0 && !S.go.snd) { S.go.snd = 1; R.sfx('engine', { volume: 0.4 }); } }
    P.bus0.position.z = BUS[0].z + dz; for (const s of [-1, 1]) P['leaf' + s].position.z = BUS[0].z - 1.6 + s * (0.32 + k * 0.6) + dz;
  },
});
function ticketArt(c, q) { const g = c.getContext('2d'), w = c.width, h = c.height; g.fillStyle = '#fbf6e6'; g.fillRect(w * 0.1, h * 0.2, w * 0.8, h * 0.6); g.fillStyle = LINE[q.li]; g.fillRect(w * 0.72, h * 0.2, w * 0.18, h * 0.6); txt(g, String(q.li + 1), w * 0.81, h * 0.5, h * 0.32, '#0b1b2e', 'center', 900); txt(g, q.name, w * 0.41, h * 0.45, h * 0.15, '#123c6b', 'center', 900, w * 0.56); txt(g, 'לכיוון אחד', w * 0.41, h * 0.65, h * 0.09, '#5a6b7a'); }
void disc; void drum;
