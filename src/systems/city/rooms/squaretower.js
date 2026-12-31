// מגדל הכיכר מבפנים: לובי ירוק־זהב עם דגם של העיר שנדלק לפי רובע, שומר ותיבות דואר; ולמעלה — קומת מנקי החלונות: קיר זכוכית מלוכלך מול הנוף האמיתי.
// המטרה: שש שמשות מלוכלכות. יוסף מקציף, מגבנה יורדת, והעיר מתגלה. שכר על כל שמשה, ובכל יום לכלוך חדש (הציפורים לא נחות).
import { m } from './kit_mat.js';
import { liftDoor } from './kit_lift.js';
import * as A from './apt_parts_c.js';
import { greenWall } from './apt_parts_b.js';
import { createPanes } from './window_wash.js';
import { PI, C, txt, fill, hider, ease, clamp, lerp } from './make_parts.js';

const GRN = m('marble', '#0f4d45', { gloss: 0.8 }), GRND = m('marble', '#0a332e', { gloss: 0.7 }), GOLD = m('metal', '#cda26a', { gloss: 0.9 }), CREAM = m('marble', '#efe3cf', { gloss: 0.7 }), FOAM = m('flat', '#f7fbff', { gloss: 0.3 }), LIT = m('flat', '#ffe08a', { glow: 1 }), ORG = m('flat', '#f07a24', { gloss: 0.3 }), WATER = m('flat', '#5fb8dc', { gloss: 0.8 });
const UP = 8, N = 6, PW = 2.5, PX = (i) => -6.25 + i * PW, PZ = -9.86, PAY = 12;
const DIST = [['downtown', 'מרכז העסקים'], ['oldtown', 'העיר העתיקה'], ['marina', 'המרינה והטיילת'], ['port_airport', 'הנמל ושדה התעופה'], ['suburbs', 'הפרברים'], ['hills', 'הגבעות']];

/** דגם העיר: בניינים גדולים מ-world, בקנה מידה 1:1100 */
function cityModel(world, S) {
  const B = (world.buildings || []), pick = B.filter((b) => b.h > 17 || (b.poi && b.poly)), by = {}; const c = (b) => { let x = 0, z = 0; for (const p of b.poly) { x += p[0]; z += p[1]; } return [x / b.poly.length, z / b.poly.length]; };
  for (const b of pick) (by[b.district] = by[b.district] || []).push(b);
  return { by, at: (b) => { const [x, z] = c(b); return [(x - 1950) / S, (z - 1800) / S]; } };
}
function lobby(K, R, place) {
  const G = K.G;
  for (const x of [-4.9, 4.9]) for (const z of [-3.2, -8.6]) K.put([x, z, 0], 0.7, 0.7, 5, (g) => { g.box(0, 0, 0, 0.62, 5, 0.62, GRN, { bev: 0 }); g.box(0, 0, 0, 0.74, 0.22, 0.74, GOLD, { bev: 0.02 }); g.box(0, 4.3, 0, 0.74, 0.14, 0.74, GOLD, { bottom: true }); for (const s of [-1, 1]) g.box(s * 0.316, 0.22, 0, 0.012, 4.1, 0.1, GOLD); });
  // ===== דגם העיר על שולחן עגול =====
  K.put([0, -6.2, 0], 4.6, 4.6, 0.95, (g) => { g.cyl(0, 0, 0, 1.5, 1.2, 0.7, GRND, 30); g.cyl(0, 0.7, 0, 2.2, 2.3, 0.12, GOLD, 40, { bottom: true }); g.cyl(0, 0.82, 0, 2.2, 2.2, 0.02, m('flat', '#cfd8c4'), 40); });
  const S = 1000, M = cityModel(place.world, S), base = [m('flat', '#f3efe4', { gloss: 0.3 }), m('flat', '#dcd5c4', { gloss: 0.3 })];
  K.put([0, -6.2, 0], 0, 0, 0, (g) => { const w = place.world; for (const e of w.roads.edges) { if (e.cls !== 'avenue' && e.cls !== 'highway') continue; const P = e.pts; for (let i = 1; i < P.length; i += 1) { const a = [(P[i - 1][0] - 1950) / S, (P[i - 1][1] - 1800) / S], b = [(P[i][0] - 1950) / S, (P[i][1] - 1800) / S]; if (Math.hypot(...a) > 2.15 || Math.hypot(...b) > 2.15 || Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.012) continue; g.rod([a[0], 0.845, a[1]], [b[0], 0.845, b[1]], 0.006, m('flat', '#6d7378'), 3); } } for (const d in M.by) M.by[d].forEach((b, i) => { const [x, z] = M.at(b); if (Math.hypot(x, z) > 2.12) return; g.box(x, 0.84, z, 0.034, Math.max(0.03, b.h / 340), 0.034, base[i % 2]); }); });
  DIST.forEach(([d], i) => K.prop('lit' + i, [0, -6.2, 0], (g) => { for (const b of M.by[d] || []) { const [x, z] = M.at(b); if (Math.hypot(x, z) > 2.12) continue; g.box(x, 0.84, z, 0.041, Math.max(0.03, b.h / 340) + 0.008, 0.041, LIT); } }));
  K.prop('pin', [(2192 - 1950) / S, -6.2 + (1872 - 1800) / S, 0], (g) => { g.cyl(0, 0, 0, 0.004, 0.05, 0.14, m('flat', '#e5392c', { glow: 0.7 }), 8); g.ball(0, 0.16, 0, 0.055, 0.055, 0.055, m('flat', '#e5392c', { glow: 0.7 }), 10, 7); }, { y: 1.3 });
  // שומר, תיבות דואר, ספסלי עור
  K.counter([5.9, -1.9, -PI / 4], { w: 2.4, color: '#0f4d45', tex: 'marble', body: '#0a332e', top: '#cda26a', topTex: 'metal', n: 1 });
  K.put(K.wall('w', 5.4, 0.12), 3.6, 0.22, 2.3, (g) => { g.box(0, 0.6, 0, 3.6, 1.6, 0.2, GRND, { bottom: true }); for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { g.box(-1.56 + i * 0.39, 0.66 + j * 0.38, -0.11, 0.35, 0.34, 0.02, GOLD, { bottom: true, bev: 0.006 }); g.box(-1.56 + i * 0.39, 0.88 + j * 0.38, -0.123, 0.22, 0.03, 0.006, GRND); } });
  K.sofa([-6.6, -1.4, PI / 2 + 0.2], { w: 1.8, color: '#cda26a' }); K.plant([-6.9, -11.2, 0], { s: 1.7, n: 20, pot: '#0f4d45' }); K.plant([6.9, -5.0, 0], { s: 1.5, n: 18, pot: '#0f4d45' });
  G.at(0, 0, 0, 0); for (let i = 0; i < 3; i++) { const r = 0.7 + i * 0.6; for (let k = 0; k < 30; k++) { const a = (k / 30) * 2 * PI, b = ((k + 1) / 30) * 2 * PI; G.rod([Math.cos(a) * r, 3.7 + i * 0.28, -6.2 + Math.sin(a) * r], [Math.cos(b) * r, 3.7 + i * 0.28, -6.2 + Math.sin(b) * r], 0.035, i % 2 ? GOLD : LIT, 5); } }
  // רצפה משובצת סביב הדגם, קיר ירוק חי, פינות ישיבה, דלפק קפה קטן, נברשות ווילונות
  G.at(0, 0, 0, 0); for (const [r, c] of [[3.35, GRN], [3.2, CREAM], [2.95, GOLD], [2.86, GRND], [2.6, CREAM]]) G.cyl(0, 0.004 + (3.4 - r) * 0.004, -6.2, r, r, 0.004, c, 44); for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8, q = (t, r) => [Math.sin(a + t) * r, 0.0085, -6.2 + Math.cos(a + t) * r]; A.face(G, q(0, 4.3), q(0.09, 3.55), q(0, 3.3), q(-0.09, 3.55), [0, 1, 0], i % 2 ? GOLD : GRN); }
  A.rug(K, 0, -1.7, 2.6, 2.6, { color: '#0f4d45', border: '#cda26a', bw: 0.14 }); greenWall(K, K.wall('w', 9.6, 0.05), 3.0, 1.9, 2.5, { frame: '#cda26a' }); greenWall(K, K.wall('e', 8.6, 0.05), 3.4, 1.9, 2.5, { frame: '#cda26a' });
  A.sofa(K, [6.75, -8.6, -PI / 2], { w: 2.6, color: '#1f6b5c', pil: ['#cda26a', '#efe3cf'], legs: GOLD }); A.rugRound(K, 5.6, -8.6, 1.3, [[1, '#cda26a'], [0.94, '#efe3cf'], [0.5, '#0f4d45']]); A.coffee(K, [5.6, -8.6, 0], { round: true, w: 0.95, top: CREAM, leg: GOLD, set: (g, h) => { A.vase(g, 0, h, 0, 1.1, '#0f4d45', true); A.mug(g, 0.26, h, 0.1, '#ffffff'); } });
  A.sofa(K, [-6.75, -9.4, PI / 2], { w: 2.0, color: '#cda26a', pil: ['#0f4d45', '#efe3cf'], legs: GOLD }); A.lounge(K, [-5.3, -10.5, 0.5 + PI], { color: '#1f6b5c', wood: GOLD }); A.coffee(K, [-5.5, -9.2, 0], { round: true, w: 0.8, top: CREAM, leg: GOLD, set: (g, h) => A.pile(g, 0, h, 0, 3, 8) });
  for (const [a, b] of [[0.5, 5.3], [9.7, 14.5]]) A.drapes(K, 's', a, b, { color: '#1f6b5c', rod: GOLD, w: 0.8, h: 4.6 }); for (const x of [-4.9, 4.9]) for (const z of [-3.2, -8.6]) for (const s of [-1, 1]) K.put([x + s * 0.37, z, s * -PI / 2], 0, 0, 0, (g) => { g.box(0, 2.0, 0, 0.12, 0.3, 0.04, GOLD, { bottom: true }); g.cyl(0, 2.16, -0.1, 0.09, 0.07, 0.2, LIT, 12, { bottom: true }); });
  K.put([2.9, -11.55, PI], 2.4, 0.55, 1.05, (g) => { g.box(0, 0, 0, 2.3, 0.95, 0.5, GRN, { front: m('slats', '#cda26a') }); g.box(0, 0.95, 0, 2.4, 0.05, 0.6, CREAM, { bottom: true, bev: 0.012 }); g.box(-0.7, 1.0, 0.03, 0.6, 0.45, 0.4, GOLD, { bev: 0.05 }); for (let i = 0; i < 6; i++) A.mug(g, 0.05 + (i % 3) * 0.13, 1.0, i < 3 ? -0.08 : 0.08, '#ffffff'); g.cyl(0.85, 1.0, 0, 0.18, 0.2, 0.03, GOLD, 18); for (let i = 0; i < 6; i++) g.ball(0.85 + Math.cos(i * 1.05) * 0.1, 1.05, Math.sin(i * 1.05) * 0.1, 0.045, 0.03, 0.045, m('flat', '#c98a4a'), 9, 6); });
  liftDoor(K, 'n', 7.5, 'מעלית');
  K.sign({ x: -4.5, z: -11.88, y: 2.3, w: 4.4, h: 1.2, yaw: PI, key: 'sq-logo', px: 640, draw: (g, w, h) => { fill(g, w, h, '#042b27'); if (!place.logo(g, w - h * 1.3, h * 0.05, h * 1.2, h * 0.9)) txt(g, 'מ', w - h * 0.6, h / 2, h * 0.7, '#c19f77'); txt(g, 'מגדל הכיכר', (w - h * 1.3) / 2, h * 0.52, h * 0.42, '#f0dcc0', 'center', 900, (w - h * 1.4)); } });
}
function sky(K) {
  const G = K.G;
  // העגלה: רצפת מתכת, מעקה כתום, כבלים וגלגלות
  G.at(0, 0, 0, 0); G.box(0, 0.002, -8.7, 15.4, 0.03, 1.7, m('metal', '#8f979d', { gloss: 0.4 })); G.box(0, 0.03, -7.86, 15.4, 0.025, 0.08, m('hazard', '#ffffff'));
  for (let i = 0; i <= N; i++) G.box(-7.5 + i * PW, 0, PZ - 0.04, 0.12, 3.6, 0.12, GRND); G.box(0, 0, PZ - 0.04, 15, 0.5, 0.12, GRND); G.box(0, 3.3, PZ - 0.04, 15, 0.3, 0.14, GRND, { bottom: true });
  for (const x of [-7.2, 7.2]) { G.rod([x, 1.1, -8.2], [x, 4, -8.2], 0.018, C.dark, 5); G.cyl(x, 3.5, -8.2, 0.16, 0.16, 0.1, ORG, 14, { bottom: true }); G.box(x, 0, -8.2, 0.07, 1.1, 0.07, ORG); }
  // המגב (הלכלוך והקצף — window_wash.js)
  K.prop('wiper', [0, PZ + 0.12, PI], (g) => { g.box(0, 0, 0, 2.2, 0.06, 0.05, C.rubber, { bottom: true }); g.box(0, 0.06, 0, 2.2, 0.05, 0.03, C.brass, { bottom: true }); g.rod([0, 0.08, -0.02], [0, -0.55, -0.5], 0.02, ORG, 6); });
  // חדר הציוד מאחור: דליים, חבלים, אפודים, לוח שכר
  for (const [x, z, c] of [[-6.2, -6.4, '#f07a24'], [-5.6, -6.1, '#35a7e0'], [5.4, -6.6, '#f07a24']]) K.put([x, z, 0], 0.4, 0.4, 0.45, (g) => { g.cyl(0, 0, 0, 0.13, 0.18, 0.34, m('flat', c, { gloss: 0.4 }), 14, { top: WATER }); for (let k = 0; k < 5; k++) g.ball(Math.cos(k * 1.3) * 0.08, 0.35, Math.sin(k * 1.3) * 0.08, 0.06, 0.045, 0.06, FOAM, 7, 4); });
  K.put(K.wall('w', 3.0, 0.12), 3.4, 0.24, 2.2, (g) => { g.box(0, 1.75, 0.04, 3.4, 0.1, 0.06, C.walnut, { bottom: true }); for (let i = 0; i < 4; i++) { const x = -1.2 + i * 0.8; g.box(x, 0.95, -0.02, 0.42, 0.75, 0.14, i % 2 ? ORG : m('flat', '#e8e04a'), { bev: 0.05, bottom: true }); g.box(x, 1.2, -0.095, 0.44, 0.07, 0.01, m('flat', '#f2f4f5', { glow: 0.3 })); } });
  K.put(K.wall('e', 3.4, 0.3), 2.6, 0.55, 1.6, (g) => { g.box(0, 0, 0, 2.6, 0.9, 0.5, C.oak, { bev: 0.015 }); for (let i = 0; i < 4; i++) { const x = -0.95 + i * 0.62; for (let k = 0; k < 4; k++) g.cyl(x, 0.9 + k * 0.05, 0, 0.2 - k * 0.01, 0.2 - k * 0.01, 0.045, m('fabric', ['#f07a24', '#2f6fb3', '#e8b93a', '#c8372d'][i]), 14, { top: C.dark }); } });
  K.tv([4.9, -0.13, 0], { w: 3.4, h: 1.5, y: 1.5, id: 'sqTv', fps: 0.5, draw: (g, w, h, t, Q) => { fill(g, w, h, '#042b27'); const S = Q && Q.sq, d = S ? S.clean.length : 0; txt(g, 'השמשות של היום', w / 2, h * 0.16, h * 0.14, '#c19f77'); for (let i = 0; i < N; i++) { g.fillStyle = S && S.clean.includes(i) ? '#8fd8f2' : '#6a5638'; g.fillRect(w * (0.08 + i * 0.143), h * 0.32, w * 0.12, h * 0.36); if (S && S.clean.includes(i)) { g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(w * (0.1 + i * 0.143), h * 0.62); g.lineTo(w * (0.16 + i * 0.143), h * 0.36); g.lineTo(w * (0.18 + i * 0.143), h * 0.36); g.lineTo(w * (0.12 + i * 0.143), h * 0.62); g.fill(); } } txt(g, d >= N ? 'נקי! הציפורים כבר בדרך' : `₪${PAY} לשמשה · נשארו ${N - d}`, w / 2, h * 0.84, h * 0.13, '#f0dcc0'); } });
  K.rug(-1.0, -3.4, 3.4, 2.0, { color: '#c19f77' }); K.bench([-1.0, -2.6, 0], { n: 4, color: '#0f4d45' }); liftDoor(K, 's', 11.6, 'מעלית');
}

const stops = [{ storey: 0, label: 'הלובי', at: { x: 0, z: -10.6, yaw: PI } }, { storey: 1, label: 'קומה 9 — מנקי החלונות', at: { x: -4.1, z: -1.5, yaw: 0 } }];
export default (place) => ({
  id: place.id, style: 'lobby',
  storeys: [{ id: 'g', y: 0, h: 5, rooms: [
    { id: 'hall', name: 'הלובי', r: [-7.5, -12, 7.5, 0], h: 5, floor: m('marble', '#e3d6bd'), wall: m('marble', '#dfe6da', { gloss: 0.5 }), dado: GRN, dadoH: 2.2, rail: GOLD, base: GRND, ceil: m('panel', '#f0e8d6'), lamps: [[-5, -1.8], [5, -1.8], [-5, -10], [5, -10], [0, -1.8]].map(([x, z]) => ({ x, z, w: 0.5, d: 0.5, round: true, power: 1.8, range: 7, color: '#fff0d2' })).concat([{ x: 0, z: -6.2, w: 2.6, d: 2.6, y: 3.6, round: true, power: 2.6, range: 8, hide: true, color: '#ffe9bd' }]), windows: [{ side: 's', a: 0.8, b: 5.0, y0: 0.4, y1: 4.2 }, { side: 's', a: 10.0, b: 14.2, y0: 0.4, y1: 4.2 }] },
  ], doors: [{ at: [0, 0], w: 2.8, h: 2.7, kind: 'slide' }] },
  { id: 'up', y: UP, h: 3.8, rooms: [
    { id: 'sky', name: 'קומת מנקי החלונות', r: [-7.5, -10, 7.5, 0], h: 3.8, floor: m('concrete', '#b9bab4'), wall: m('plaster', '#d8e2dc'), dado: m('flat', '#0f4d45'), dadoH: 1.0, base: null, ceil: m('acoustic', '#eef0ea'), lamps: 'strip', windows: Array.from({ length: N }, (_, i) => ({ side: 'n', a: i * PW + 0.1, b: (i + 1) * PW - 0.1, y0: 0.5, y1: 3.3 })) },
  ], doors: [] }],
  furnish: { hall: (K, R) => lobby(K, R, place), sky },
  people: [
    { id: 'guard', role: 'guard', v: 4, room: 'hall', at: [6.4, -1.3, -PI / 4], name: 'יחזקאל מהקבלה', lines: ['שלום, לאן? …לא משנה, המעלית יודעת.', 'שאלו אותי איפה הכיכר של מגדל הכיכר. שאלה טובה.', 'בדגם יש גם אותי. אני הנקודה.'] },
    { id: 'mail', role: 'clerk', v: 8, room: 'hall', at: [-6.2, -6.6, -PI / 2], name: 'מיילך מהדואר', lines: ['קומה שלוש קיבלה חבילה שמצייצת. זה שעון. אני מקווה.'], extra: true },
    { id: 'boss', role: 'firegear', v: 4, room: 'sky', at: [2.4, -5.6, 0.4], name: 'גדליה, ראש מנקי החלונות', title: 'לא מפחד מגבהים, רק מיונים', lines: ['קודם קצף, אחר כך מגב. מי שמתחיל במגב — מורח.', 'היונים ואני? יש לנו הסכם. רק הן לא חתמו.', 'מפה רואים את כל העיר. בתנאי שמנגבים.'] },
    { id: 'pal', role: 'worker', v: 8, room: 'sky', at: [5.6, -4.2, -0.4], name: 'לייזר', lines: ['אל תסתכל למטה. תסתכל לצדדים. גם זה למטה, בעצם.'] },
  ],
  actions: [
    { id: 'lift', room: 'hall', at: [0, -10.7], r: 1.4, text: 'מעלית', run: (R) => R.lift(stops) }, { id: 'lift2', room: 'sky', at: [-4.1, -1.4], r: 1.3, text: 'מעלית', run: (R) => R.lift(stops) },
    { id: 'model', room: 'hall', at: [0, -3.2], r: 1.7, text: 'להדליק רובע בדגם העיר', sub: (R) => (R.sq.sel >= 0 ? DIST[R.sq.sel][1] : ''), run: (R) => { R.sq.sel = (R.sq.sel + 1) % DIST.length; R.sq.show(); R.sfx('click'); const [d, n] = DIST[R.sq.sel], q = (R.world.buildings || []).filter((b) => b.district === d).length; return `${n}: ${q} בניינים. הסיכה האדומה — אתה כאן`; } },
    ...Array.from({ length: N }, (_, i) => ({ id: 'pane' + i, room: 'sky', at: [PX(i), PZ + 1.25], r: 1.2, first: true, when: (R) => R.sq && !R.sq.job && !R.sq.clean.includes(i), text: 'לנקות את השמשה', sub: `₪${PAY}`, run: (R) => R.sq.wash(i) })),
    { id: 'look', room: 'sky', at: [0, PZ + 1.6], r: 7.4, when: (R) => R.sq && !R.sq.job && R.sq.clean.length === N, text: 'להסתכל על העיר', run: (R) => { const x = PX(clamp(Math.round((R.pos().x + 6.25) / PW), 0, N - 1)); R.shot({ x, y: UP + 1.75, z: PZ + 1.1, fov: 58 }, { x, y: UP + 1.6, z: PZ - 5 }, 4); R.say('boss', 'יפה, אה? עד מחר בבוקר. אז היונים חוזרות.'); } },
  ],
  start(R) {
    const hide = hider(R), P = R.props, day = (R.ctx.clock && R.ctx.clock.day) || 1; if (R.mem.day !== day) { R.mem.day = day; R.mem.clean = []; }
    const S = (R.sq = { sel: -1, clean: R.mem.clean || (R.mem.clean = []), job: null, hide, show: () => DIST.forEach((_, i) => hide('lit' + i, i !== S.sel)) }); S.show(); hide('wiper', true);
    void P; S.panes = createPanes(R, N, (i) => ({ x: PX(i), y: 1.9, z: PZ + 0.06, storey: 1 }), PW - 0.14, 2.8); for (const i of S.clean) S.panes.dirt(i, 0, 0);
    S.wash = (i) => { S.job = { i, t: 0, st: 0 }; const side = i > 2 ? -1.6 : 1.6; /* הצד שבתוך החדר: בשמשה האחרונה המצלמה יצאה דרך הקיר */ R.sfx('splash', { volume: 0.4 }); R.shot({ x: PX(i) + side, y: UP + 1.9, z: PZ + 3.6, fov: 54 }, { x: PX(i), y: UP + 1.7, z: PZ }, 3.8, () => { S.job = null; hide('wiper', true); S.panes.foam(i, 0, 0); S.panes.dirt(i, 0, 0); S.clean.push(i); R.earn(PAY, 'window'); R.redraw('sqTv'); R.sfx('ding'); if (S.clean.length === N) { R.sfx('cheer', { volume: 0.4 }); R.earn(30, 'window'); R.say('boss', 'שש משש! עוד 30 שקל, ותסתכל על הנוף. הוא שלך היום.', 5.5); R.emit('tower:clean', {}); } }); };
  },
  step(R, dt) {
    const S = R.sq, P = R.props, t = R.t(); if (!S || !P.wiper) return; P.pin.position.y = 1.3 + Math.abs(Math.sin(t * 2.4)) * 0.07;
    const J = S.job; if (!J || !S.panes) return; J.t += dt;
    if (J.t < 1.2) S.panes.foam(J.i, 1 - ease(clamp(J.t / 1.1)), 1); // מקציפים מלמעלה למטה
    else { // המגב יורד: מעליו נקי, מתחתיו עוד קצף ולכלוך
      if (!J.st) { J.st = 1; S.hide('wiper', false); R.sfx('reel', { volume: 0.3 }); }
      const k = ease(clamp((J.t - 1.3) / 2.1)), y = lerp(3.25, 0.52, k), v = clamp((y - 0.5) / 2.8); P.wiper.position.set(PX(J.i) + Math.sin(k * 14) * 0.05, y, PZ + 0.12); S.panes.foam(J.i, 0, v); S.panes.dirt(J.i, 0, v);
    }
  },
  stop(R) { const S = R.sq; if (S && S.panes) { S.panes.dispose(); S.panes = null; } },
});
