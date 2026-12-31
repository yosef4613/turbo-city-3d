// "רוח טורבו" מבפנים (r9-sky): טרקלין עם חלונות גדולים, מזנון, רצפת זכוכית מעל העיר, חדר הגה ודלת קפיצה. החלונות והרצפה פתוחים אל העולם החי.
// הצירים של הספינה: ‎-z האף, ‎+x ימין. התוכנית והניווט: sky/ship/plan.js
import { m, C, WALLS, lamp, disc, hoop, armchair, lowTable, painting } from './cruise_parts.js';
import { FONT } from './kit_signs.js';
import { S, ROUTE, CAB, NAME, helm, canHelm, docked, progress, depart } from '../../sky/ship/plan.js';

const P = Math.PI, E = P / 2, X = CAB.x, H = CAB.h, WD = { ...WALLS.wood, wall: m('veneer', '#d7b98e', { gloss: 0.25 }), ceil: m('plaster', '#fbf5e8'), dado: m('veneer', '#8a5a36', { gloss: 0.35 }), dadoH: 0.55, rail: m('metal', '#d6b25a', { gloss: 0.8 }) }, NAVY = m('carpet', '#1d3a5f'), GOLD = m('metal', '#e2b84a', { gloss: 0.8 });
const win = (side, a, b) => ({ side, a, b, y0: 0.62, y1: 2.72 }), T = { helm: false, wheel: 0, said: '', k: {}, seats: [], ask: 0 };
const CAP = 'רב־החובל אביגדור', pa = (R, x, ms) => R.call('ui', 'subtitle', CAP, x, ms || 1900 + x.length * 55), prompt = (R, h) => { if (h) R.after(0.08, () => { if (T.helm) R.call('ui', 'prompt', h); }); else R.call('ui', 'prompt', null); };

// ---------- ההגה ----------
function take(R) {
  if (!canHelm()) { pa(R, S.mode === 'dock' ? 'אנחנו קשורים למגדל. עוד רגע ממריאים, ואז ההגה שלך' : S.i < 4 ? 'רק נצבור גובה, וההגה שלך' : 'כאן מתחילה הגישה למגדל. את זה אני עושה לבד'); return; }
  helm(true); T.helm = true; R.locked = true; R.move({ x: 0, z: -12.7, yaw: 0 }); pa(R, 'ההגה שלך! לאט ובעדינות, היא ארוכה כמו מגרש'); R.emit('sky:helm', { on: true });
  prompt(R, { keys: ['A', 'D'], text: 'ההגה בידיים שלך', sub: 'W S — גובה · Shift — מהר · F — להחזיר' });
}
function give(R, say) { if (!T.helm) return; T.helm = false; R.locked = false; if (S.mode === 'helm') helm(false); prompt(R, null); if (say) pa(R, say); R.emit('sky:helm', { on: false }); }
function steer(R, dt) {
  const I = R.ctx.input; let r = 0;
  if (T.helm) { if (I.pressed('action') || I.pressed('use')) { I.consume('action'); I.consume('use'); give(R, 'יפה מאוד! מכאן אני לוקח אותנו הביתה'); return; } r = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0); S.rud = r; S.elev = (I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0); S.thr = I.down('boost') ? 1.5 : 0.85; if (S.warn !== T.w) { T.w = S.warn; if (S.warn === 'up') pa(R, 'בניין לפנינו! אני מעלה אותה'); else if (S.warn === 'edge') pa(R, 'זה קצה המפה שלי. מסתובבים חזרה'); } }
  else r = Math.max(-1, Math.min(1, S.w * 9)); T.wheel += (r * 1.7 - T.wheel) * Math.min(1, dt * 1.8); const w = R.props.air_wheel; if (w) w.rotation.z = -T.wheel;
}
// ---------- מה שרב־החובל אומר ----------
const LINES = [[0.05, 'משתחררים מהמגדל. כל מי שמחזיק תה, שיחזיק חזק'], [0.16, 'מימין הים והאי. משמאל, כל העיר'], [0.36, 'מתחתינו מרכז העסקים. מי שאמיץ, שיעמוד על רצפת הזכוכית'], [0.47, 'והנה מגדל הרקיע. הוא עדיין גבוה מאיתנו, אבל אנחנו זזים'], [0.62, 'הנהר והפארק. מי רוצה לנסות את ההגה?'], [0.86, 'מתחילים לרדת לאורך החוף. תודה שטסתם איתנו']];
function voyage(R) {
  if (S.mode !== T.said) { const was = T.said; T.said = S.mode; if (S.mode === 'tour' && was === 'dock') { T.k = {}; R.sfx('shipHorn', { volume: 0.4 }); } if (S.mode === 'dock' && was && was !== 'dock') { give(R); pa(R, 'קשורים למגדל. הדלת פתוחה, ואפשר גם להישאר לעוד סיבוב'); R.mem.trips = (R.mem.trips || 0) + 1; R.emit('sky:tour', { trips: R.mem.trips }); } return; }
  if (S.mode === 'tour') { const k = progress(); for (const [a, x] of LINES) if (k > a && k < a + 0.07 && !T.k[a]) { T.k[a] = 1; pa(R, x); } }
}
// ---------- מסכים ----------
const gfx = (g, w, h) => { g.fillStyle = '#07131d'; g.fillRect(0, 0, w, h); }, txt = (g, s, x, y, px, c) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${px}px ${FONT}`; g.fillStyle = c; g.fillText(s, x, y); };
function dials(g, w, h) { gfx(g, w, h); [[0.18, Math.round(S.y), 'גובה, מטר', S.y / 470], [0.5, Math.round(S.v * 3.6), 'קמ"ש', S.v / 27], [0.82, ((Math.round(S.h * 57.3) % 360) + 360) % 360, 'כיוון', (((S.h / 6.283) % 1) + 1) % 1]].forEach(([x, v, l, k]) => { const X0 = w * x, y = h * 0.46, r = h * 0.32; g.lineWidth = 7; g.strokeStyle = '#24475e'; g.beginPath(); g.arc(X0, y, r, P * 0.75, P * 2.25); g.stroke(); g.strokeStyle = '#ffd05a'; g.beginPath(); g.arc(X0, y, r, P * 0.75, P * (0.75 + 1.5 * Math.min(1, Math.max(0.01, k)))); g.stroke(); txt(g, String(v), X0, y, h * 0.2, '#fff'); txt(g, l, X0, h * 0.9, h * 0.1, '#9fc3d6'); }); }
function route(g, w, h, t) { gfx(g, w, h); g.fillStyle = '#123a55'; g.fillRect(0, 0, w * 0.2, h); const X0 = (x) => ((x - 700) / 2000) * w, Y = (z) => ((z - 1000) / 1500) * h; g.strokeStyle = '#ffd05a'; g.lineWidth = 4; g.setLineDash([10, 7]); g.beginPath(); ROUTE.forEach((q, i) => (i ? g.lineTo(X0(q[0]), Y(q[1])) : g.moveTo(X0(q[0]), Y(q[1])))); g.closePath(); g.stroke(); g.setLineDash([]); txt(g, 'מגדל הרקיע', X0(2158), Y(1841), h * 0.07, '#a9d4ee'); txt(g, 'הטיילת', X0(1040), Y(1860), h * 0.07, '#a9d4ee'); g.save(); g.translate(X0(S.x), Y(S.z)); g.rotate(S.h); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 8, 20, 0, 0, 7); g.fill(); g.restore(); g.strokeStyle = '#fff'; g.beginPath(); g.arc(X0(S.x), Y(S.z), 24 + 4 * Math.sin(t * 3), 0, 7); g.stroke(); }

// ---------- החדרים ----------
const rooms = [
  { id: 'helm', name: 'חדר ההגה', r: [-X, CAB.z0, X, -10.4], h: H, ...WD, floor: NAVY, light: 1.2, frameDark: true, lamps: [lamp(-2.6, -11.6), lamp(2.6, -11.6)], windows: [win('n', 0.25, 2 * X - 0.25), win('e', 0.3, 4.3), win('w', 0.3, 4.3)] },
  { id: 'lounge', name: 'הטרקלין', r: [-X, -10.4, X, -3], h: H, ...WD, floor: m('carpet', '#27507e'), light: 1.25, lamps: [lamp(-2.2, -8.6), lamp(2.2, -8.6), lamp(-2.2, -5), lamp(2.2, -5)], windows: [win('e', 0.3, 7.1), win('w', 2.7, 7.1)] },
  { id: 'glass', name: 'רצפת הזכוכית', r: [-X, -3, X, 3], h: H, ...WD, floor: null, sky: true, noWall: 'ns', light: 0.95, lamps: [lamp(-3.4, 0), lamp(3.4, 0)], windows: [win('e', 0.3, 5.7), win('w', 0.3, 5.7)] },
  { id: 'bar', name: 'המזנון', r: [-X, 3, X, 10.6], h: H, ...WD, floor: m('wood', '#c1905c', { gloss: 0.3 }), light: 1.25, lamps: [lamp(-2.2, 5), lamp(2.2, 5), lamp(-2.2, 8.6), lamp(2.2, 8.6)], windows: [win('e', 0.3, 7.3), win('w', 0.3, 3.2)] },
  { id: 'jump', name: 'דלת הקפיצה', r: [-X, 10.6, X, CAB.z1], h: H, ...WD, floor: m('hazard', '#f0b429'), light: 1.1, lamps: [lamp(0, 12.8)], windows: [win('s', 0.4, 2.9), win('s', 5.9, 8.4), win('e', 0.4, 4), win('w', 0.4, 4)] },
];
const furnish = {
  helm(K) {
    const g = K.G, PAN = m('metal', '#24384c', { gloss: 0.4 }); for (const s of [-1, 1]) { K.put([s * 2.5, -14.2, P], 2.6, 0.8, 1.0, (q) => { q.box(0, 0, 0.05, 2.6, 0.78, 0.6, m('veneer', '#7a4a2a', { gloss: 0.4 }), { bev: 0.02 }); q.box(0, 0.78, 0, 2.66, 0.05, 0.78, GOLD, { bev: 0.01 }); q.quad([1.3, 0.83, -0.3], [-1.3, 0.83, -0.3], [-1.3, 1.02, 0.3], [1.3, 1.02, 0.3], [0, 0.94, -0.34], PAN, [[0, 0], [2.6, 0], [2.6, 0.6], [0, 0.6]]); for (let i = 0; i < 18; i++) q.box(-1.15 + i * 0.135, 0.86 + (i % 2) * 0.05, -0.2 + (i % 2) * 0.16, 0.05, 0.025, 0.05, m('flat', ['#5fe08a', '#ffb347', '#6fc7ff', '#ff6a5a'][i % 4], { glow: 0.9 }), { ao: 1 }); }); K.put([s * 2.5, -14.5, P], 0, 0, 0, (q) => { q.box(0, 1.0, 0, 1.62, 0.7, 0.06, C.dark, { ao: 1, bottom: true }); }); K.screen({ x: s * 2.5, z: -14.45, y: 1.04, w: 1.5, h: 0.62, yaw: P, px: 384, fps: s < 0 ? 5 : 2, draw: s < 0 ? dials : route }); }
    K.put([0, -13.75, P], 0.8, 0.5, 1.0, (q) => { q.box(0, 0, 0, 0.5, 0.82, 0.36, m('veneer', '#5e3620', { gloss: 0.4 }), { bev: 0.03 }); q.box(0, 0.82, 0, 0.58, 0.05, 0.44, GOLD); });
    K.prop('air_wheel', [0, -13.42, 0], (q) => { for (let i = 0; i < 28; i++) { const a = i / 28 * 2 * P, b = (i + 1) / 28 * 2 * P; q.rod([Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0], [Math.cos(b) * 0.4, Math.sin(b) * 0.4, 0], 0.03, C.wood, 6); } for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * P; q.rod([Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0], [Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0], 0.018, C.woodD, 6); } q.ball(0, 0, 0, 0.08, 0.08, 0.05, C.brass, 12, 8); }, { y: 1.02 }); disc(g, 0, 0.014, -12.7, 0, 0.7, C.teak, true, 24); disc(g, 0, 0.02, -12.7, 0.7, 0.76, C.brass, true, 24);
    K.sign({ text: NAME, x: 0, z: -10.42, y: 2.66, w: 2.2, h: 0.36, yaw: P, bg: '#12293A', fg: '#ffd98a' });
  },
  lounge(K) { T.seats.length = 0; for (const [x, z] of [[3.1, -8.8], [3.1, -5]]) { const a = armchair(K, [x, z - 1, P * 0.72]), b = armchair(K, [x, z + 1, E * 0.6]); lowTable(K, x + 0.55, z, 0.4); T.seats.push(a, b); } for (const z of [-5.9]) { T.seats.push(armchair(K, [-3.1, z - 0.9, -P * 0.72]), armchair(K, [-3.1, z + 0.9, -E * 0.6])); lowTable(K, -3.6, z, 0.4); } K.G.flat(-1.1, -10.2, 1.1, -3.1, 0.014, m('carpet', '#c5a262'), true); K.G.flat(-1, -10.1, 1, -3.2, 0.018, m('carpet', '#16355f'), true); painting(K, K.wall('n', 1.5, 0.02), 1.3, 0.8, 1.6, 'sail'); K.plant([4, -10, 0], { s: 0.9, pot: '#e8dcc2' }); },
  glass(K) { // מסגרת פלדה מוזהבת, ומעקות משני הצדדים; בין הקורות רואים ישר למטה
    const g = K.G, L = m('metal', '#c9d3d8', { gloss: 0.7 }); g.at(0, 0, 0, 0); for (let i = 0; i <= 5; i++) { const x = -X + i * (2 * X / 5); g.box(x, -0.12, 0, i % 5 ? 0.07 : 0.2, 0.13, 6, i % 5 ? L : GOLD, { ao: 1 }); } for (let i = 0; i <= 4; i++) g.box(0, -0.12, -3 + i * 1.5, 2 * X, 0.13, i % 4 ? 0.07 : 0.22, i % 4 ? L : GOLD, { ao: 1 });
    for (const [x, z] of [[-3, -1.4], [2.2, 1.2], [0.7, -2.2]]) for (let k = 0; k < 3; k++) g.box(x + k * 0.16, 0.002, z + k * 0.1, 0.05, 0.004, 1.1, m('flat', '#ffffff', { glow: 0.5 }), { ao: 1 }); // ברק על הזכוכית
    for (const s of [-1, 1]) { g.rod([s * (X - 0.12), 1.02, -2.9], [s * (X - 0.12), 1.02, 2.9], 0.03, GOLD, 7); }
  },
  bar(K) {
    K.put([-3.55, 7.6, E], 4.2, 0.75, 1.1, (q) => { q.box(0, 0, 0, 4.2, 1.02, 0.6, m('veneer', '#8a5a36', { gloss: 0.4 }), { bev: 0.02 }); q.box(0, 1.02, -0.03, 4.3, 0.06, 0.76, C.marble, { bev: 0.015 }); for (let i = 0; i < 7; i++) q.box(-1.8 + i * 0.6, 0.12, -0.31, 0.5, 0.78, 0.015, C.navyD); q.box(1.5, 1.08, 0.05, 0.5, 0.5, 0.4, C.steel, { bev: 0.04 }); q.box(1.5, 1.2, -0.17, 0.34, 0.2, 0.02, C.dark); for (let i = 0; i < 8; i++) q.cyl(0.3 + (i % 4) * 0.16, 1.08, (i > 3 ? 0.15 : 0), 0.045, 0.05, 0.1, i % 2 ? C.white : C.navy, 10); for (const [x, c] of [[-0.5, '#c98a4a'], [-1.05, '#8a4a2a'], [-1.6, '#e8c98a']]) { q.cyl(x, 1.08, 0, 0.21, 0.24, 0.03, C.brass, 18); for (let i = 0; i < 7; i++) q.ball(x + Math.cos(i * 0.9) * 0.12, 1.15, Math.sin(i * 0.9) * 0.1, 0.055, 0.04, 0.055, m('flat', c), 8, 5); } });
    K.shelf(K.wall('w', 6.1, 0.2), { w: 2.2, h: 1.9, kind: 'glass', color: '#7a4a2a' }); for (const z of [5.2, 8.6]) { const t = K.table([2.5, z, 0], { w: 1.2, d: 0.8, chairs: 2 }); if (t && t.seats) T.seats.push(...t.seats.map((s) => (s.x ? s : s.seat)).filter(Boolean)); }
    K.sign({ text: 'מזנון השמיים · כשר למהדרין', x: -X + 0.06, z: 8.7, y: 2.3, w: 2.4, h: 0.34, yaw: E, bg: '#12293A', fg: '#ffd98a' });
  },
  jump(K) { const g = K.G; g.at(0, 0, 0, 0); for (const s of [-1, 1]) { g.rod([s * 1.35, 0, CAB.z1 - 0.15], [s * 1.35, 2.5, CAB.z1 - 0.15], 0.05, GOLD, 8); K.put([s * 3.5, 11.4, -s * E], 1.4, 0.5, 1.9, (q) => { q.box(0, 0, 0, 1.4, 1.9, 0.44, C.navyD, { bev: 0.02 }); for (let i = 0; i < 3; i++) { q.box(-0.45 + i * 0.45, 0.3, -0.2, 0.38, 1.3, 0.05, C.dark, { ao: 1 }); q.ball(-0.45 + i * 0.45, 0.95, -0.25, 0.15, 0.26, 0.1, m('fabric', ['#f5b700', '#2e9bd6', '#d9362b'][i]), 10, 8); } }); } K.sign({ text: 'קפיצה במצנח', x: 0, z: CAB.z1 - 0.12, y: 2.55, w: 2.2, h: 0.36, yaw: 0, bg: '#b4481a', fg: '#fff4d6' }); void hoop; },
};
const sit = (i) => ({ id: 'sit' + i, get room() { const s = T.seats[i]; return s && s.z > 3 ? 'bar' : 'lounge'; }, get at() { const s = T.seats[i]; return s ? [s.x, s.z] : [90, 90]; }, r: 1, text: 'לשבת מול החלון', when: (R) => !R.st.seated, run: (R) => { R.sit(T.seats[i]); } });
const FOOD = [['תה עם נענע', 8, 'חם, בכוס זכוכית'], ['לימונדה קרה', 10, 'עם קוביות קרח'], ['עוגיות של המזנון', 12, 'פרווה, מהבוקר'], ['כריך גבינה', 22, 'חלבי, חלב ישראל']];
export default {
  style: 'lobby', keep: true, ambience: [{ id: 'wind', volume: 0.05 }],
  storeys: [{ id: 'g', y: 0, h: H, rooms, doors: [
    { at: [CAB.door.x, CAB.door.z], w: 1.5, h: 2.25, kind: 'slide', porch: false }, { at: [0, -10.4], w: 8.6, h: 3, kind: 'open' },
    { at: [0, -3], w: 8.6, h: 3, kind: 'open' }, { at: [0, 3], w: 8.6, h: 3, kind: 'open' }, { at: [0, 10.6], w: 1.6, h: 2.3, kind: 'open', frame: true, frameColor: '#7a4a2a' }] }],
  furnish,
  people: () => [
    { id: 'as_cap', role: 'pilot', v: 1, room: 'helm', at: [1.7, -12.4, -0.5], name: CAP, lines: ['פעם הטסתי מטוסים. כולם מיהרו. כאן אף אחד לא ממהר', 'הבלון מלא גז שלא נדלק. בטוח כמו כיסא בסלון, רק גבוה יותר', 'כשהרוח מהים, היא שרה במיתרים. תקשיב'] },
    { id: 'as_cook', role: 'cook', v: 1, room: 'bar', at: [-4.0 + 0.05, 5.0, E], name: 'המזנונאי', lines: ['כאן שמים את התה חצי כוס. בפניות הוא מתמלא לבד', 'הכול כשר למהדרין, גם בגובה מאתיים מטר'] },
    { id: 'as_1', role: 'elder', v: 0, room: 'lounge', at: [3.2, -7, E], name: 'סבא', lines: ['כשהייתי ילד אמרו לי: אל תהיה עם הראש בעננים. תראה אותי'] },
    { id: 'as_2', role: 'boy', v: 0, room: 'glass', at: [-1.6, 0.8, 2.2], name: 'ילד', lines: ['אני עומד על הזכוכית כבר דקה שלמה! ולא הסתכלתי למטה. כמעט'] },
    { id: 'as_3', role: 'visitor', v: 2, room: 'glass', at: [2.6, -1.5, E], name: 'נוסע', lines: ['מחפש את הבית שלי. מלמעלה כל הגגות אותו דבר'], extra: true },
    { id: 'as_4', role: 'visitor', v: 0, room: 'bar', roam: [[1, 6.6, E], [3.4, 6.9, E], [0.4, 9.6, 0]], wait: [6, 12], name: 'נוסע', lines: ['שלוש פעמים כבר טסתי. עדיין לא ראיתי את כל החלונות'], extra: true },
  ],
  actions: [
    { id: 'wheel', room: 'helm', at: [0, -12.7], r: 1.1, first: true, text: 'לאחוז בהגה', sub: () => (canHelm() ? 'לנווט את הספינה לבד' : 'רב־החובל מוסר אותו באוויר'), run: (R) => take(R) },
    { id: 'go', room: 'helm', at: [1.7, -12], r: 1.5, text: 'לבקש להמריא עכשיו', when: () => S.mode === 'dock' && S.t > 9, run: (R) => { depart(8); pa(R, 'בשמחה. סוגרים דלת, ומשתחררים'); } },
    { id: 'bar', room: 'bar', at: [-2.6, 7.4], r: 1.6, text: 'לקנות במזנון', sub: 'שתייה חמה, עוגיות וכריכים', run: (R) => R.menu('מזנון השמיים', FOOD.map(([n, p, note]) => ({ label: `${n} · ₪${p}`, item: { name: n, price: p, note }, run: () => { if (!R.pay(p, 'airship')) return; R.sfx('ding', { volume: 0.4 }); R.work(1.6, 'מכינים…', () => R.toast(`${n}. לברך וליהנות מהנוף!`)); } }))) },
    { id: 'jump', room: 'jump', at: [0, CAB.z1 - 1.1], r: 1.7, first: true, text: () => (docked() || S.y < 60 ? 'דלת הקפיצה' : 'לקפוץ במצנח'), sub: () => (docked() || S.y < 60 ? 'נפתחת רק בגובה' : `${Math.round(S.y)} מטר מעל הים`), run: (R) => { if (docked() || S.y < 60) return 'הדלת הזאת נפתחת רק בגובה. עוד רגע'; R.emit('sky:shipjump', {}); return undefined; } },
    { id: 'look', room: 'glass', at: [0, 0], r: 1.6, text: 'לעמוד על הזכוכית ולהסתכל למטה', when: (R) => !R.mem.brave, run: (R) => { R.mem.brave = true; R.emit('sky:glass', {}); R.shot({ x: 0, y: 1.75, z: 0.3, fov: 70 }, { x: 0, y: -40, z: -14 }, 4.5); return 'לנשום עמוק. הזכוכית עבה כמו קיר'; } },
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(sit),
  ],
  start(R) { Object.assign(T, { helm: false, wheel: 0, said: '', k: {}, w: '' }); R.locked = false; S.aboard = true; R.emit('sky:aboard', { on: true }); },
  step(R, dt) { const D = R.plan.storeys[0].doors.find((q) => q.rooms.length === 1); if (D) D.lock = !docked(); voyage(R); steer(R, dt); },
  stop(R) { give(R); S.aboard = false; S.ticket = false; R.emit('sky:aboard', { on: false }); },
};
