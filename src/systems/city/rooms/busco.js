// אוטובוסי טורבו מבפנים: אולם הנוסעים עם לוח היציאות, חדר הבקרה עם מפת שלושת הקווים, חדר הנהגים, והמוסך — עם אוטובוס אמיתי בגודל מלא.
// הקווים והתחנות — מ-world.bus (אותם קווים שנוסעים בעיר). רמות: 1 — מתחדשים: מסכים, רצפה, תאורה; 2 — יוקרה: שיש, פליז, טרקלין ואוטובוס זהוב.
import { m } from './kit_mat.js';
import { cityMap } from './kit_signs.js';
import { dealAction } from './biz_common.js';
import { levelOf } from './biz_props.js';

const PI = Math.PI, INK = '#17181c', YEL = '#f5b700', P = { id: 'co_bus', place: 'busco', storey: 0, name: 'אוטובוסי טורבו' };
const BLK = m('flat', INK, { gloss: 0.4 }), YB = m('flat', YEL, { gloss: 0.6 }), WH = m('flat', '#f3f1ea', { gloss: 0.5 }), GL = m('flat', '#27394a', { gloss: 0.95 }), STEEL = m('metal', '#c3c9ce', { gloss: 0.7 }), BRASS = m('metal', '#d0a24a', { gloss: 0.85 }), LAMP = m('flat', '#fff2c8', { glow: 1 }), REDL = m('flat', '#e03a2a', { glow: 0.7 });
const LINE = ['#f5b700', '#4fb0e8', '#e8603a'];

/** אוטובוס: L — אורך (גוף לאורך x, החזית ב-‎+x), k — קנה מידה */
function bus(g, x0, y0, z0, k, body = YB, seats = false) {
  const b = (x, y, z, w, h, d, mt, o) => g.box(x0 + x * k, y0 + y * k, z0 + z * k, w * k, h * k, d * k, mt, o), L = 10.6, W = 2.5, wh = [-3.3, 3.4];
  b(0, 0.38, 0, L, 0.92, W, body, { bev: 0.05 * k, bottom: true }); b(0, 1.3, 0, L - 0.06, 1.05, W - 0.08, GL, { bev: 0.04 * k }); b(0, 2.35, 0, L, 0.55, W, body, { bev: 0.12 * k }); b(0, 0.62, 0, L + 0.02, 0.1, W + 0.02, BLK);
  for (let i = 0; i <= 7; i++) for (const s of [-1, 1]) b(-L / 2 + 0.1 + (i * (L - 0.2)) / 7, 1.3, s * (W / 2 - 0.02), 0.1, 1.05, 0.05, body);
  b(-0.6, 2.9, 0, 4.2, 0.2, 1.5, WH, { bev: 0.05 * k });
  for (const x of wh) for (const s of [-1, 1]) { const q = 16, r = 0.5 * k; for (const [rr, mt, dz] of [[r, BLK, 0], [r * 0.55, STEEL, 0.012 * k]]) { const zc = z0 + s * (W / 2 - 0.12) * k + s * dz; const n = 14; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, c = ((i + 1) / n) * 2 * PI, f = zc + s * 0.14 * k, X = x0 + x * k, Y = y0 + 0.5 * k, p = (t, z) => [X + Math.cos(t) * rr, Y + Math.sin(t) * rr, z]; g.quad(s > 0 ? [X, Y, f] : p(c, f), s > 0 ? p(a, f) : p(a, f), s > 0 ? p(c, f) : [X, Y, f], [X, Y, f], [0, 0, s], mt, [[0, 0], [1, 0], [1, 1], [0, 1]]); if (mt === BLK) g.quad(p(a, f - s * 0.3 * k), p(c, f - s * 0.3 * k), p(c, f), p(a, f), [Math.cos((a + c) / 2), Math.sin((a + c) / 2), 0], mt, [[0, 0], [1, 0], [1, 1], [0, 1]]); } void q; } }
  b(L / 2 + 0.01, 1.2, 0, 0.05, 1.25, W - 0.3, GL); b(L / 2 + 0.03, 2.48, 0, 0.05, 0.3, 1.7, LAMP); for (const s of [-1, 1]) { b(L / 2 + 0.03, 0.72, s * 0.85, 0.05, 0.2, 0.42, LAMP); b(-L / 2 - 0.02, 0.85, s * 1.0, 0.04, 0.34, 0.2, REDL); b(L / 2 + 0.12, 1.9, s * 1.42, 0.12, 0.42, 0.22, BLK, { bottom: true }); }
  for (const x of [4.35, 0.4]) { b(x, 0.42, -W / 2 - 0.012, 1.15, 1.9, 0.03, GL); b(x, 0.42, -W / 2 - 0.03, 0.05, 1.9, 0.03, BLK); } void seats;
}
const F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif';
const lines = (R) => ((R && R.world && R.world.bus && R.world.bus.loops) || []).slice(0, 3);
const lineName = (l) => String(l.name || '').split('—').pop().trim();
/** לוח היציאות: הקו, היעד, ובעוד כמה דקות */
function board(g, w, h, t, R) {
  g.fillStyle = '#0b0c0f'; g.fillRect(0, 0, w, h); g.fillStyle = YEL; g.fillRect(0, 0, w, h * 0.17); g.direction = 'rtl'; g.textBaseline = 'middle'; g.fillStyle = INK; g.textAlign = 'center'; g.font = `900 ${h * 0.11}px ${F}`; g.fillText('יציאות', w / 2, h * 0.09);
  const L = lines(R), tod = R && R.tod ? R.tod() : 12, rows = []; L.forEach((l, i) => { for (let k = 0; k < 2; k++) { const ev = 9 + i * 4; rows.push({ i, l, m: Math.ceil(ev * (k + 1) - ((tod * 60 + i * 3) % ev)) }); } }); rows.sort((a, b) => a.m - b.m);
  rows.slice(0, 5).forEach((r, k) => { const y = h * (0.27 + k * 0.155); g.fillStyle = k % 2 ? '#14161b' : '#1b1e25'; g.fillRect(0, y - h * 0.07, w, h * 0.14); g.fillStyle = LINE[r.i]; g.fillRect(w * 0.88, y - h * 0.052, w * 0.09, h * 0.104); g.fillStyle = INK; g.textAlign = 'center'; g.font = `900 ${h * 0.09}px ${F}`; g.fillText(String(r.i + 1), w * 0.925, y); g.fillStyle = '#f7ecc8'; g.textAlign = 'right'; g.font = `700 ${h * 0.072}px ${F}`; g.fillText(lineName(r.l), w * 0.86, y, w * 0.5); g.textAlign = 'left'; g.fillStyle = r.m <= 2 ? '#8be28b' : '#ffd27a'; g.fillText(r.m <= 1 ? 'עכשיו' : r.m + ' דק׳', w * 0.03, y); });
}
/** האוטובוסים על המפה: כל קו לפי התחנות שלו, נקודה שנעה בין תחנה לתחנה */
const stopsOf = (l) => (l.stops || []).filter((s) => Number.isFinite(s.x));
const marks = (R, t) => { const o = []; lines(R).forEach((l, i) => { const S = stopsOf(l); if (S.length < 2) return; for (const s of S) o.push({ x: s.x, z: s.z, r: 3, color: LINE[i] }); for (let k = 0; k < 2; k++) { const u = ((t * 0.05 + k * S.length / 2 + i) % S.length), a = S[Math.floor(u)], b = S[(Math.floor(u) + 1) % S.length], f = u % 1; o.push({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, r: 8, color: LINE[i], label: k ? '' : 'קו ' + (i + 1) }); } }); return o; };

export default (place) => {
  const lv = place.ctx ? levelOf(place.ctx, 'co_bus') : 0, wall = m('plaster', ['#f0cf7a', '#f3d68a', '#f0dcae'][lv]), wood = m('veneer', lv > 1 ? '#5b3a22' : '#a9743f');
  const floor = [m('terrazzo', '#c2bfb6'), m('terrazzo', '#e2dccb'), m('marble', '#d8cdb8')][lv]; let doorOpen = false, lift = 0;
  return {
    id: place.id, style: 'lobby',
    storeys: [{ id: 'g', y: 0, h: 4.4, rooms: [
      { id: 'hall', name: 'אולם הנוסעים', r: [-9, -11, 9, 0], h: 4.4, floor, wall, walls: { n: m('plaster', '#3a4350') }, ceil: m('panel', '#d9dde0'), dado: wood, dadoH: 1.1, windows: [{ side: 's', a: 1.2, b: 6.4, y0: 0.6, y1: 3.2 }, { side: 's', a: 11.6, b: 16.8, y0: 0.6, y1: 3.2 }], glass: [{ side: 'n', a: 1.2, b: 7.6, y0: 1.0, y1: 3.0 }], lamps: 'strip', lampStep: 3 },
      { id: 'control', name: 'חדר הבקרה', r: [-9, -17, 1, -11], h: 3.6, floor: m('carpet', '#39404c'), wall: m('plaster', '#7f8da0'), dado: null, light: 0.75, lamps: 'spot' },
      { id: 'crew', name: 'חדר הנהגים', r: [1, -17, 9, -11], h: 3.4, floor: m('vinyl', '#b8ad97'), wall: m('plaster', '#efe3c4'), dado: null, windows: [{ side: 'n', n: 2 }] },
      { id: 'bay', name: 'המוסך', r: [9, -17, 24, 0], h: 5.4, style: 'garage', lamps: 'strip', lampStep: 3.6, windows: [{ side: 'e', n: 3, w: 2.6, y0: 2.6, y1: 4.4 }] },
    ], doors: [{ at: [0, 0], w: 2.6, h: 2.6, kind: 'slide' }, { at: [-0.6, -11], w: 1.2, sign: 'בקרה', color: '#3a3f48' }, { at: [5, -11], w: 1.2, sign: 'נהגים', color: '#8a5a33' }, { at: [9, -4], w: 2.2, h: 2.6, kind: 'double', sign: 'המוסך', color: '#e0a800' }] }],
    furnish: {
      hall(K) {
        // דלפק הכרטיסים מול הכניסה, ומעליו השלט ולוח היציאות
        const c = K.counter([4.6, -8.8, PI], { w: 5.2, n: 3, color: lv > 1 ? '#2a2f36' : '#c79a10', top: '#efe9dc', glow: '#ffd35a', tex: 'veneer' }); void c;
        K.sign({ x: 3.0, z: -10.9, y: 3.35, w: 4.6, h: 0.78, yaw: PI, draw: (g, w, h) => { g.fillStyle = INK; g.fillRect(0, 0, w, h); g.fillStyle = YEL; g.fillRect(0, h * 0.86, w, h * 0.14); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${h * 0.56}px ${F}`; g.fillText('אוטובוסי טורבו', w / 2, h * 0.45); }, glow: 1, px: 640, key: 'busco-logo' });
        K.tv(K.wall('w', 5.6, 0.04), { w: 3.6, h: 2.0, y: 1.45, id: 'board', fps: 0.5, draw: board });
        if (lv) K.tv(K.wall('e', 2.6, 0.04), { w: 2.8, h: 2.0, y: 1.45, id: 'mapH', fps: 2, draw: cityMap({ title: 'איפה האוטובוס שלי?', marks }) });
        else K.picture(K.wall('e', 2.6, 0.03), { w: 2.0, h: 1.4, y: 1.4, draw: poster });
        // ספסלים, עמודי תור, עציצים
        // שלושת הקווים צבועים על הרצפה, תחנה אמיתית עם גגון, מכונת כרטיסים, שעון עמוד ותמרורים תלויים (r9-inside)
        K.put([0, 0, 0], 0, 0, 0, (g) => { LINE.forEach((c, i) => { const mt = m('flat', c, { gloss: 0.4 }), x = -1.9 - i * 0.2, z = -7.9 - i * 0.2, w = 0.08; g.flat(-0.6 - i * 0.2 - w, -1.6 - i * 0.2, -0.6 - i * 0.2 + w, -0.3, 0.012, mt, true); g.flat(x - w, -1.6 - i * 0.2 - w, -0.6 - i * 0.2 + w, -1.6 - i * 0.2 + w, 0.012, mt, true); g.flat(x - w, z, x + w, -1.6 - i * 0.2, 0.012, mt, true); g.flat(x - w, z - w, 4.6 + i * 0.3, z + w, 0.012, mt, true); for (const [a, b] of [[x, -3.2], [x, -5.6], [1.2 + i, z]]) { g.cyl(a, 0.013, b, 0.17, 0.17, 0.004, BLK, 18); g.cyl(a, 0.017, b, 0.11, 0.11, 0.004, WH, 18); } }); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const x = -5 + i * 5, z = -2.5; g.rod([x + s * 0.5, 3.9, z], [x + s * 0.5, 4.38, z], 0.012, BLK, 4); } for (let i = 0; i < 3; i++) { const x = -5 + i * 5; g.box(x, 3.3, -2.5, 1.5, 0.6, 0.06, m('flat', LINE[i], { gloss: 0.4 }), { bottom: true, bev: 0.02 }); } });
        for (let i = 0; i < 3; i++) for (const s of [-1, 1]) K.sign({ x: -5 + i * 5, z: -2.5 + s * 0.034, y: 3.34, w: 1.4, h: 0.5, yaw: s < 0 ? PI : 0, text: ['קו 1', 'קו 2', 'קו 3'][i], bg: LINE[i], fg: INK });
        K.put([-7.4, -9.7, PI], 3.0, 1.3, 2.6, (g) => { for (const x of [-1.4, 1.4]) { g.box(x, 0, 0.5, 0.09, 2.4, 0.09, BLK); g.box(x, 0, -0.35, 0.09, 2.3, 0.09, BLK); } g.box(0, 2.35, 0, 3.1, 0.12, 1.35, YB, { bottom: true, bev: 0.04 }); g.box(0, 0.45, 0.3, 2.3, 0.07, 0.42, m('wood', '#a9743f'), { bottom: true }); for (const x of [-0.95, 0.95]) g.box(x, 0, 0.3, 0.08, 0.45, 0.34, STEEL); g.box(0, 1.95, -0.62, 1.7, 0.36, 0.05, BLK, { bottom: true }); }); K.sign({ x: -7.4, z: -9.05, y: 1.98, w: 1.6, h: 0.3, yaw: 0, text: 'תחנה לדוגמה', bg: INK, fg: YEL });
        K.put(K.wall('e', 1.3, 0.36), 0.95, 0.6, 2.0, (g) => { g.box(0, 0, 0, 0.9, 1.95, 0.6, YB, { bev: 0.05 }); g.box(0, 1.15, -0.305, 0.66, 0.5, 0.02, m('flat', '#4fb0e8', { glow: 0.6 }), { bottom: true }); g.box(0, 0.75, -0.31, 0.5, 0.1, 0.03, BLK, { bottom: true }); for (let i = 0; i < 6; i++) g.box(-0.18 + (i % 3) * 0.18, 0.93 + (i > 2 ? 0.09 : 0), -0.31, 0.12, 0.06, 0.02, WH, { bottom: true }); g.box(0, 1.72, -0.305, 0.8, 0.16, 0.01, BLK, { bottom: true }); }); void 0;
        K.put([-1.0, -9.9, 0], 0.5, 0.5, 3.1, (g) => { g.cyl(0, 0, 0, 0.2, 0.16, 0.18, BLK, 16); g.cyl(0, 0.18, 0, 0.055, 0.055, 2.3, BLK, 12); g.cyl(0, 2.45, 0, 0.09, 0.05, 0.12, BRASS, 12); for (const s of [-1, 1]) for (let k = 0; k < 20; k++) { const a = (k / 20) * 2 * PI, b = ((k + 1) / 20) * 2 * PI; g.rod([Math.cos(a) * 0.33, 2.88 + Math.sin(a) * 0.33, s * 0.07], [Math.cos(b) * 0.33, 2.88 + Math.sin(b) * 0.33, s * 0.07], 0.035, BRASS, 6); const v = [[0, 2.88, s * 0.075], [Math.cos(a) * 0.32, 2.88 + Math.sin(a) * 0.32, s * 0.075], [Math.cos(b) * 0.32, 2.88 + Math.sin(b) * 0.32, s * 0.075], [0, 2.88, s * 0.075]]; g.quad(...(s > 0 ? v : [v[0], v[2], v[1], v[3]]), [0, 0, s], WH, [[0, 0], [0.3, 0], [0.3, 0.3], [0, 0.3]]); } for (const s of [-1, 1]) { g.box(0, 2.88, s * 0.085, 0.025, 0.24, 0.01, BLK, { bottom: true }); g.box(0.08, 2.87, s * 0.085, 0.18, 0.03, 0.01, BLK, { bottom: true }); } });
        for (const x of [-6.6, -3.4]) for (const z of [-6.6, -3.6]) K.bench([x, z, PI / 2], { n: 3, color: '#c79a10' });
        K.rope([[2.2, -6.9], [2.2, -5.2], [7.0, -5.2], [7.0, -6.9]]); K.plant([-8.3, -0.9, 0], { s: 1.3 }); K.plant([8.3, -0.9, 0], { s: 1.3 }); K.plant([-8.3, -10.2, 0], { s: 1.1 }); K.vending([8.45, -8.3, -PI / 2], { color: '#c79a10' });
        // דגם האוטובוס על במה באמצע האולם
        K.put([0, -4.6, 0], 2.9, 1.1, 1.0, (g) => { g.box(0, 0, 0, 2.9, 0.72, 1.1, lv > 1 ? m('marble', '#2b2f36', { gloss: 0.8 }) : wood, { bev: 0.02 }); g.box(0, 0.72, 0, 2.96, 0.05, 1.16, lv > 1 ? BRASS : STEEL); bus(g, 0, 0.77, 0, 0.24, lv > 1 ? BRASS : YB); g.box(0, 0.3, -0.56, 1.3, 0.24, 0.01, BRASS); });
        K.sign({ text: 'האוטובוס הראשון של העיר', x: 0, z: -5.17, y: 0.31, w: 1.24, h: 0.21, yaw: PI, bg: '#c79a45', fg: '#2a2008' }); K.sign({ text: 'האוטובוס הראשון של העיר', x: 0, z: -4.03, y: 0.31, w: 1.24, h: 0.21, yaw: 0, bg: '#c79a45', fg: '#2a2008' });
        const G = K.G; G.at(0, 0, 0, 0); for (const [z, i] of [[-10.9, 0]]) { void i; G.box(-4.6, 3.3, z, 8.4, 0.1, 0.04, YB, { bottom: true }); }
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) G.box(s * 8.9, 1.28 + i * 0.1, -5.5, 0.03, 0.06, 10.8, m('flat', LINE[i]), { bottom: true }); // שלושת הקווים מקיפים את האולם
        if (lv > 1) { // טבעת אור זהובה מעל הדגם, פס פליז ברצפה וטרקלין
          K.put([0, -4.6, 0], 0, 0, 0, (g) => { for (const [r, y] of [[1.7, 3.2], [1.1, 3.6]]) for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI, b = ((i + 1) / 20) * 2 * PI; g.rod([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y, Math.sin(b) * r], 0.035, LAMP, 5); } for (const a of [0.5, 2.6, 4.7]) g.rod([Math.cos(a) * 1.7, 3.2, Math.sin(a) * 1.7], [0, 4.4, 0], 0.008, BRASS, 3); });
          for (const x of [-1.6, 1.6]) G.flat(x - 0.04, -10.6, x + 0.04, -0.4, 0.012, BRASS, true); K.rug(-5, -1.7, 3.4, 1.9, { color: '#d8b45a' }); K.sofa([-5, -1.0, 0], { w: 2.2, tex: 'leather', color: '#5b3a22' });
        }
      },
      control(K) {
        K.tv(K.wall('n', 5, 0.04), { w: 4.6, h: 2.3, y: 0.95, id: 'map', fps: 4, draw: cityMap({ title: 'שלושת הקווים — עכשיו', marks }) });
        for (const s of [-1, 1]) K.tv(K.wall('n', 5 + s * 3.4, 0.04), { w: 1.6, h: 1.9, y: 1.15, id: 'st' + s, fps: 0.5, draw: board });
        for (const x of [-7, -4, -1.2]) K.desk([x, -13.4, 0], { w: 1.9, color: '#3d4654', body: '#2b323d', chair: '#c79a10' });
        K.shelf(K.wall('w', 1.2, 0.22), { kind: 'files', w: 1.6, h: 1.3 }); K.shelf(K.wall('w', 5.2, 0.22), { kind: 'rack', w: 0.8, h: 2.0 }); K.clock(K.wall('w', 3.2, 0.03));
        if (lv) for (const x of [-7, -4, -1.2]) K.put([x, -13.55, 0], 0, 0, 0, (g) => g.box(0.55, 0.76, 0.05, 0.5, 0.32, 0.03, m('screen', '#ffffff', { glow: 0.8 }), { bottom: true }));
      },
      crew(K) {
        K.shelf(K.wall('e', 3, 0.25), { kind: 'lockers', w: 4.4, h: 1.95, d: 0.45, color: '#c79a10' }); K.kitchen(K.wall('w', 2.2, 0.32), { w: 2.6, color: lv ? '#e7e2d4' : '#c9bfa6' }); K.fridge(K.wall('w', 4.2, 0.36));
        K.table([4.8, -14.2, 0], { w: 2.2, d: 1.0, chairs: 3, color: '#a9743f', cloth: lv ? '#e8d9ac' : undefined }); K.board(K.wall('n', 4, 0.03), { w: 1.6, h: 0.95 }); K.cooler([8.4, -11.6, -PI / 2]);
        K.put(K.wall('s', 6.4, 0.1), 1.6, 0.2, 1.9, (g) => { g.box(0, 1.7, 0, 1.6, 0.08, 0.05, wood, { bottom: true }); for (let i = 0; i < 5; i++) { const x = -0.64 + i * 0.32; g.box(x, 0.95, -0.06, 0.24, 0.72, 0.1, m('fabric', i % 2 ? '#22303f' : '#2b3a4a'), { bev: 0.04, bottom: true }); g.cyl(x, 1.78, -0.03, 0.1, 0.11, 0.06, BLK, 10); } });
      },
      bay(K) {
        const G = K.G; K.put([16.8, -6.4, 0], 10.6, 2.6, 3.1, (g) => bus(g, 0, 0.0, 0, 1, lv > 1 ? m('metal', '#e8b93c', { gloss: 0.9 }) : YB));
        K.sign({ text: 'אוטובוסי טורבו', x: 16.4, z: -7.68, y: 0.55, w: 3.6, h: 0.6, yaw: 0, bg: YEL, fg: INK }); K.sign({ text: 'קו 1 · המרכז', x: 16.4, z: -5.1, y: 0.55, w: 3.6, h: 0.6, yaw: PI, bg: YEL, fg: INK });
        G.at(0, 0, 0, 0); for (const z of [-9.2, -3.6]) G.flat(10.4, z - 0.07, 23.2, z + 0.07, 0.012, m('hazard', '#ffffff'), true);
        // קיר הכלים, צמיגים, חביות ועגלת עבודה
        K.put(K.wall('n', 4.4, 0.08), 4.6, 0.14, 2.6, (g) => { g.box(0, 1.0, 0, 4.6, 1.6, 0.06, m('perf', '#d9d2be'), { bottom: true }); for (let i = 0; i < 16; i++) { const x = -2.1 + i * 0.28, l = 0.3 + ((i * 5) % 4) * 0.13; g.box(x, 2.35 - l, -0.05, 0.045, l, 0.03, i % 3 ? STEEL : m('flat', '#c8372d'), { bottom: true }); g.box(x, 2.35, -0.05, 0.1, 0.09, 0.03, STEEL, { bottom: true }); } });
        K.put(K.wall('n', 4.4, 0.42), 4.4, 0.7, 0.92, (g) => { g.box(0, 0.84, 0, 4.4, 0.08, 0.7, m('veneer', '#a9743f'), { bottom: true, bev: 0.01 }); for (const x of [-2.1, -0.7, 0.7, 2.1]) g.box(x, 0, 0, 0.1, 0.84, 0.6, m('metal', '#5a646c')); g.box(-1.2, 0.92, 0, 0.6, 0.3, 0.3, m('flat', '#c8372d'), { bev: 0.02 }); g.cyl(1.2, 0.92, 0, 0.16, 0.16, 0.24, STEEL, 12); g.box(0.2, 0.92, 0.05, 0.5, 0.12, 0.3, m('flat', '#2f5d8a'), { bev: 0.02 }); });
        for (let j = 0; j < 3; j++) K.put([22.9, -15.6 + j * 1.25, 0], 1.1, 1.1, 1.3, (g) => { for (let i = 0; i < 4 - j; i++) { g.cyl(0, i * 0.31, 0, 0.52, 0.52, 0.29, BLK, 16); g.cyl(0, i * 0.31 + 0.291, 0, 0.26, 0.26, 0.006, STEEL, 12); } });
        for (let i = 0; i < 3; i++) K.put([18.6 + i * 0.75, -16.4, 0], 0.62, 0.62, 0.92, (g) => { g.cyl(0, 0, 0, 0.29, 0.29, 0.9, m('metal', ['#2f5f8a', '#c79a10', '#c8372d'][i], { gloss: 0.4 }), 14); for (const y of [0.25, 0.6]) g.cyl(0, y, 0, 0.302, 0.302, 0.04, STEEL, 14); });
        K.put([13.2, -11.2, 0.2], 0.9, 0.55, 0.95, (g) => { g.box(0, 0.1, 0, 0.9, 0.8, 0.5, m('metal', '#c8372d', { gloss: 0.5 }), { bev: 0.02, front: m('drawers', '#d8554a') }); for (const x of [-0.36, 0.36]) for (const z of [-0.18, 0.18]) g.cyl(x, 0, z, 0.05, 0.05, 0.1, BLK, 8); });
        K.prop('wash', [11.1, -2.1, 0], (g) => { for (const s of [-1, 1]) g.box(s * 0.45, 0, 0, 0.08, 2.6, 0.08, STEEL); g.cyl(0, 0.2, 0, 0.3, 0.3, 2.2, m('fabric', '#2f7fb8'), 14); });
        if (lv) { for (const z of [-12.6, -0.9]) G.box(16.6, 5.2, z, 12, 0.08, 0.14, LAMP, { bottom: true }); K.sign({ text: 'האוטובוס יוצא נקי או לא יוצא', x: 23.85, z: -6.4, y: 1.4, w: 4.4, h: 0.6, yaw: -PI / 2, bg: INK, fg: YEL }); }
      },
    },
    people: [
      { id: 'sell1', role: 'clerk', v: 1, room: 'hall', at: [4.6, -9.7, PI], do: 'talk', name: 'שמעון מהכרטיסים', lines: ['לאן? השוק, הטיילת או השדה? אצלי הכול במחיר אחד.', 'קו 1 יוצא עוד רגע. הנהג כבר גמר את התה.'] },
      ...(lv ? [{ id: 'sell2', role: 'clerk', v: 3, room: 'hall', at: [6.3, -9.7, PI], do: 'type' }] : []),
      { id: 'disp1', role: 'worker', v: 2, room: 'control', at: [-7, -12.65, 0], do: 'type', name: 'הסדרן, יהודה', lines: ['קו 2 מאחר בדקה. אצלי דקה זה פרצוף.', 'כל נקודה על המפה היא אוטובוס. אני מכיר את כולן בשם.'] },
      { id: 'disp2', role: 'clerk', v: 4, room: 'control', at: [-1.2, -12.65, 0], do: 'talk' },
      { id: 'driver', role: 'guard', v: 1, room: 'crew', at: [4.8, -15.2, PI], do: 'talk', name: 'הנהג, אבנר', lines: ['עשרים שנה על קו 1, ואף פעם לא שכחתי תחנה. נוסע — פעם אחת.', 'הפסקה של שבע דקות. נשארו שלוש.'] },
      { id: 'mech', role: 'worker', v: 5, room: 'bay', name: 'המכונאי, פינחס', lines: ['אוטובוס זה כמו סיר חמין. צריך סבלנות ולא לפתוח באמצע.', 'הבלמים חדשים. תגיד לנהג שילטף ולא ידרוך.'], roam: [[13.4, -10.2, PI / 2], [19, -10.0, PI], [12.4, -3.0, PI / 2]], wait: [5, 10] },
      { id: 'p1', role: 'elder', v: 2, room: 'hall', at: [2.8, -6.2, 0], extra: true }, { id: 'p2', role: 'boy', v: 1, room: 'hall', roam: [[-1.6, -7.2, 0], [1.9, -3.0, 0], [-4.9, -8.6, -PI / 2]], wait: [3, 8] },
    ],
    actions: [
      dealAction(P, { id: 'deal', room: 'hall', at: [7.3, -7.6], r: 1.1 }),
      { id: 'ticket', room: 'hall', at: [4.6, -7.7], r: 1.4, text: 'לקנות כרטיסייה — ₪40', run: (R) => { if (!R.pay(40, 'ticket')) return; R.mem.tickets = (R.mem.tickets || 0) + 10; R.sfx('ding'); R.say('sell1', `עשר נסיעות. ביחד יש לך ${R.mem.tickets}. נסיעה טובה!`); } },
      { id: 'boardlook', room: 'hall', at: [-7.4, -5.6], r: 1.4, text: 'לקרוא בלוח היציאות', run: (R) => { R.shot({ x: -5.6, y: 2.2, z: -5.6, fov: 50 }, { x: -8.9, y: 2.4, z: -5.6 }, 3.4); } },
      { id: 'maplook', room: 'control', at: [-4, -14.9], r: 1.6, text: 'לעקוב אחרי האוטובוסים', run: (R) => { R.shot({ x: -4, y: 2.0, z: -13.9, fov: 52 }, { x: -4, y: 2.0, z: -16.9 }, 4); return 'כל נקודה גדולה היא אוטובוס. הקטנות הן התחנות.'; } },
      { id: 'radio', room: 'control', at: [-2.7, -12.6], r: 1.0, text: 'לכרוז לנהגים', run: (R) => { R.sfx('click'); R.say('disp2', 'כאן בקרה! בעל הבית אומר: לאט, בחיוך, ובזמן.'); } },
      { id: 'tea', room: 'crew', at: [2.5, -14.5], r: 1.2, text: 'להכין תה לנהגים', run: (R) => R.work(2.2, 'המים רותחים…', () => R.say('driver', 'עם נענע? עכשיו אני מוכן לעוד סיבוב.'), { sfx: 'click' }) },
      { id: 'washb', room: 'bay', at: [11.1, -3.2], r: 1.5, text: 'להפעיל את מברשת השטיפה', run: (R) => { const o = R.props.wash; if (doorOpen) return 'היא כבר בדרך.'; doorOpen = true; R.sfx('door'); R.slide(o, { x: 22.6, y: 0, z: -4.3, yaw: 18 }, 5, () => R.slide(o, { x: 11.1, y: 0, z: -2.1, yaw: 0 }, 4, () => { doorOpen = false; R.toast('האוטובוס מבריק. אפשר להתגלח מולו.'); })); } },
      { id: 'horn', room: 'bay', at: [21.6, -9.0], r: 1.5, text: 'לצפור באוטובוס', run: (R) => { R.sfx('horn'); lift++; R.say('mech', lift > 2 ? 'עוד אחת כזאת ואני גובה שכר טרחה.' : 'שמענו! כל הרחוב שמע!'); } },
    ],
  };
};
function poster(g, w, h) { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#8fc7e6'); l.addColorStop(1, '#f7e6b8'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.fillStyle = '#6f7c86'; g.fillRect(0, h * 0.76, w, h * 0.24); g.fillStyle = YEL; g.fillRect(w * 0.14, h * 0.36, w * 0.72, h * 0.38); g.fillStyle = '#27394a'; g.fillRect(w * 0.18, h * 0.42, w * 0.64, h * 0.14); g.fillStyle = INK; for (const x of [0.3, 0.7]) { g.beginPath(); g.arc(w * x, h * 0.75, h * 0.075, 0, 7); g.fill(); } g.direction = 'rtl'; g.textAlign = 'center'; g.font = `900 ${h * 0.13}px ${F}`; g.fillText('כל העיר בקו אחד', w / 2, h * 0.23); }
