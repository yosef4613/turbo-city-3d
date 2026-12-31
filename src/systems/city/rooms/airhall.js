// "טורבו אוויר" — האולם מבפנים (מכונה 75): שישה כלים אמיתיים על במות מוארות, דלפק, כיתת בית הספר לטיסה, משרד הרישיונות ופינת הצוות.
// F ליד כלי: המצלמה מקיפה אותו, ובכרטיס מחליפים צבע וסמל (על הכלי עצמו), יוצאים לטיסת ניסיון או קונים. הכול דרך ctx.api('air').
// הכלים: airhall_craft.js — הגאומטריה של כלי הטיס של המשחק, בחומר של ערכת החדרים (בלי תוכנית שיידר חדשה).
import * as THREE from 'three';
import { m } from './kit_mat.js';
import { craftMesh } from './airhall_craft.js';

const PI = Math.PI, FONT = '"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif', NAVY = '#12293A', GOLD = '#F5B700', SKY = '#62C8F4';
const M = { white: m('flat', '#f3f4f2', { gloss: 0.55 }), navy: m('flat', NAVY, { gloss: 0.4 }), gold: m('flat', GOLD, { gloss: 0.5 }), steel: m('metal', '#c9d0d6', { gloss: 0.8 }), dark: m('flat', '#22292f', { gloss: 0.3 }), led: m('flat', '#fff3d0', { glow: 1 }), ledS: m('flat', '#8fdcff', { glow: 1 }), oak: m('veneer', '#a9794c', { gloss: 0.3 }), deck: m('flat', '#2a3844', { gloss: 0.9 }), rim: m('flat', '#46586a', { gloss: 0.8 }), red: m('flat', '#C8312B', { gloss: 0.4 }) };
/** הבמות: מקום, כיוון האף. המסוק הקטן והמטוס של בית הספר — ראשונים ליד הכניסה */
export const SLOTS = [
  { id: 'ruach', x: -10.8, z: -12, yaw: 2.45, r: 6 }, { id: 'shachaf', x: 11.4, z: -12.4, yaw: -2.5, r: 6.3 }, { id: 'dror', x: -25.6, z: -12, yaw: 2.3, r: 6.5 },
  { id: 'ayit', x: -10.8, z: -32, yaw: 0.75, r: 6.6 }, { id: 'barak', x: 11.4, z: -32.4, yaw: -0.65, r: 7.2 }, { id: 'keter', x: -25.4, z: -32, yaw: 0.8, r: 7.6 },
];
const T = (g, t, x, y, fs, c, w = 800, al = 'center', mw = 0) => { g.direction = 'rtl'; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.font = `${w} ${fs}px ${FONT}`; const q = g.measureText(t).width; if (mw && q > mw) g.font = `${w} ${(fs * mw) / q}px ${FONT}`; g.fillText(t, x, y); };
const ils = (n) => '₪' + new Intl.NumberFormat('he-IL').format(n);
function mark(g, cx, cy, r) { g.save(); g.translate(cx, cy); g.fillStyle = NAVY; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.lineWidth = r * 0.09; g.strokeStyle = GOLD; g.beginPath(); g.arc(0, 0, r * 0.9, 0, 7); g.stroke(); g.fillStyle = GOLD; for (let i = 0; i < 3; i++) { g.save(); g.rotate((i * PI * 2) / 3 + 0.35); g.beginPath(); g.moveTo(-r * 0.07, 0); g.quadraticCurveTo(-r * 0.24, -r * 0.42, -r * 0.02, -r * 0.74); g.quadraticCurveTo(r * 0.17, -r * 0.5, r * 0.09, 0); g.fill(); g.restore(); } g.fillStyle = SKY; g.beginPath(); g.arc(0, 0, r * 0.17, 0, 7); g.fill(); g.restore(); }
const banner = (t, sub) => (g, w, h) => { g.fillStyle = NAVY; g.fillRect(0, 0, w, h); g.fillStyle = GOLD; g.fillRect(0, h * 0.93, w, h * 0.07); T(g, t, w / 2, h * (sub ? 0.36 : 0.48), h * (sub ? 0.46 : 0.6), GOLD, 900, 'center', w * 0.92); if (sub) T(g, sub, w / 2, h * 0.74, h * 0.2, '#cfe6f2', 600, 'center', w * 0.92); };
const spec = (c) => (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = NAVY; g.fillRect(0, 0, w, h * 0.23); T(g, c.name, w / 2, h * 0.085, h * 0.105, GOLD, 900); T(g, c.class, w / 2, h * 0.18, h * 0.052, '#fff', 600, 'center', w * 0.9);
  [['מהירות', c.kmh + ' קמ"ש'], ['טווח', c.range + ' ק"מ'], ['מושבים', String(c.seats)], ['אורך', c.L.toFixed(1) + ' מ\'']].forEach(([a, b], i) => { const y = h * (0.31 + i * 0.105); g.fillStyle = i % 2 ? '#f3f5f6' : '#e8edf0'; g.fillRect(w * 0.05, y - h * 0.047, w * 0.9, h * 0.094); T(g, a, w * 0.91, y, h * 0.054, '#4c5a65', 600, 'right'); T(g, b, w * 0.09, y, h * 0.058, '#12293A', 800, 'left'); });
  T(g, ils(c.price), w / 2, h * 0.8, h * 0.125, '#C8312B', 900); T(g, 'F — לראות מקרוב', w / 2, h * 0.93, h * 0.05, '#6b7a86', 700);
};
const poster = (k) => (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h); const c = [['#1a4a70', '#f0b765'], ['#4aa3d4', '#e6f4fa'], ['#0c1b33', '#3b5f94']][k]; s.addColorStop(0, c[0]); s.addColorStop(1, c[1]); g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(10,25,40,.85)'; for (let i = 0; i < 14; i++) { const x = (w * i) / 14, b = h * (0.08 + ((i * 37) % 11) * 0.014); g.fillRect(x, h * 0.86 - b, w / 15, b + h * 0.14); }
  g.save(); g.translate(w * 0.5, h * 0.42); g.rotate(-0.18); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, 0, w * 0.27, h * 0.035, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-w * 0.03, 0); g.lineTo(w * 0.12, h * 0.15); g.lineTo(w * 0.17, h * 0.15); g.lineTo(w * 0.08, 0); g.lineTo(w * 0.17, -h * 0.13); g.lineTo(w * 0.12, -h * 0.13); g.closePath(); g.fill(); g.fillStyle = GOLD; g.fillRect(w * 0.18, -h * 0.06, w * 0.06, h * 0.05); g.restore();
  T(g, ['לראות את העיר מלמעלה', 'כל אחד יכול ללמוד', 'גם בלילה'][k], w / 2, h * 0.11, h * 0.065, '#fff', 900, 'center', w * 0.9); T(g, 'טורבו אוויר', w / 2, h * 0.95, h * 0.05, GOLD, 800);
};
const chalk = (g, w, h) => {
  g.fillStyle = '#f7f9fa'; g.fillRect(0, 0, w, h); T(g, 'איך טסים?', w * 0.5, h * 0.1, h * 0.11, NAVY, 900);
  const L = [['1', 'בודקים את הכלי מסביב'], ['2', 'ממריאים נגד הרוח'], ['3', 'מסתכלים רחוק, לא למטה'], ['4', 'מאטים לפני הקרקע'], ['5', 'נוחתים רך ועוצרים']]; L.forEach(([a, b], i) => { const y = h * (0.27 + i * 0.13); g.fillStyle = i % 2 ? '#2B5F86' : '#C8312B'; g.beginPath(); g.arc(w * 0.93, y, h * 0.043, 0, 7); g.fill(); T(g, a, w * 0.93, y + 1, h * 0.06, '#fff', 800); T(g, b, w * 0.88, y, h * 0.068, '#24343f', 700, 'right'); });
  g.strokeStyle = '#2B5F86'; g.lineWidth = h * 0.012; g.beginPath(); g.moveTo(w * 0.05, h * 0.82); g.quadraticCurveTo(w * 0.12, h * 0.4, w * 0.24, h * 0.36); g.quadraticCurveTo(w * 0.36, h * 0.36, w * 0.42, h * 0.82); g.stroke(); g.fillStyle = '#5a6670'; g.fillRect(w * 0.03, h * 0.83, w * 0.42, h * 0.025); g.strokeStyle = GOLD; g.lineWidth = h * 0.02; for (const x of [0.11, 0.24, 0.36]) { g.beginPath(); g.ellipse(w * x, h * (x === 0.24 ? 0.36 : 0.53), h * 0.03, h * 0.075, 0, 0, 7); g.stroke(); }
};
const licBoard = (g, w, h, t, R) => {
  const A = R && R.api('air'), L = A ? A.licenses() : {}, cfg = A && A.config(); g.fillStyle = '#0e2030'; g.fillRect(0, 0, w, h); T(g, 'הרישיונות של יוסף יהודה', w / 2, h * 0.12, h * 0.1, GOLD, 900, 'center', w * 0.92);
  ['LIC-14', 'LIC-16'].forEach((id, i) => { const y = h * (0.28 + i * 0.32), on = L[id], c = cfg ? cfg.licenses[id] : { name: '', fee: 0 }, inf = on && A.license(id); g.fillStyle = on ? '#1f5a3a' : '#1b3347'; g.fillRect(w * 0.05, y, w * 0.9, h * 0.27); T(g, 'רישיון ' + c.name, w * 0.91, y + h * 0.09, h * 0.095, '#fff', 800, 'right'); T(g, on ? 'בתוקף ' + '★'.repeat(inf ? inf.stars : 1) : (A && A.quizOk(id) ? 'עיוני ✓ · נשאר מעשי' : 'עיוני ואז מעשי') + ' · ' + ils(c.fee), w * 0.91, y + h * 0.195, h * 0.065, on ? '#9ff0c0' : '#cfe0ea', 600, 'right', w * 0.8); });
};

// ---------- הריהוט ----------
function podium(K, s, c) {
  K.put([s.x, s.z, 0], 0, 0, 0, (g) => { g.cyl(0, 0, 0, s.r, s.r, 0.1, M.deck, 48, { top: M.deck }); for (let i = 0; i < 48; i++) { const a = (i / 48) * PI * 2, b = ((i + 1) / 48) * PI * 2; g.rod([Math.cos(a) * (s.r + 0.03), 0.06, Math.sin(a) * (s.r + 0.03)], [Math.cos(b) * (s.r + 0.03), 0.06, Math.sin(b) * (s.r + 0.03)], 0.045, M.led, 4); g.rod([Math.cos(a) * (s.r - 0.6), 0.1, Math.sin(a) * (s.r - 0.6)], [Math.cos(b) * (s.r - 0.6), 0.1, Math.sin(b) * (s.r - 0.6)], 0.018, M.rim, 4); } });
  if (!c) return; const L = c.L * (c.kind === 'heli' ? 0.74 : 0.88), w = c.kind === 'heli' ? 2.2 : 1.7, off = 0; // ההתנגשות: הגוף, לא הכנפיים
  K.solid(s.x - Math.sin(s.yaw) * off, s.z + Math.cos(s.yaw) * off, w, L, s.yaw, 1.4, { a: 0.6 }); K.shadow(s.x, s.z, c.kind === 'heli' ? 2.6 : c.span * 0.8, c.L * 0.7, s.yaw, 0.35);
  // עמדת המפרט: על שפת הבמה, לכיוון המעבר
  const ax = s.x < 0 ? (s.x < -18 ? 0.2 : 0.75) : -0.75, az = s.z > -22 ? -1 : 1, l = Math.hypot(ax, az), px = s.x + (ax / l) * (s.r + 0.6), pz = s.z + (az / l) * (s.r + 0.6), yaw = Math.atan2(ax, -az); s.post = { x: px + (ax / l) * 0.8, z: pz + (az / l) * 0.8 };
  K.put([px, pz, yaw], 0.8, 0.3, 1.3, (g) => { g.box(0, 0, 0, 0.8, 0.05, 0.36, M.steel); g.box(0, 0.05, 0.04, 0.74, 1.6, 0.07, M.navy, { bev: 0.02 }); }, { a: 0.3 }); K.sign({ x: px + Math.sin(yaw) * 0.005, z: pz - Math.cos(yaw) * 0.005, y: 0.55, w: 0.7, h: 1.04, yaw, px: 320, draw: spec(c) });
}
const furnish = {
  hall(K, R) {
    const A = K.B && K.B.air; const cat = A ? A.catalog() : []; for (const s of SLOTS) podium(K, s, cat.find((c) => c.id === s.id));
    // שביל המעבר
    K.rug(0, -22, 3.2, 40, { tex: 'carpet', color: '#1d3f58' }); K.rug(-7, -22, 52, 2.6, { tex: 'carpet', color: '#1d3f58' });
    // דלפק הקבלה
    K.counter([5.4, -4.2, 0.0 + PI], { w: 3.6, color: '#1d3f58', top: '#f3f1ea', body: '#d9dfe3' }); K.pc([6, -4.1, PI], 0.8);
    K.sofa([-29.5, -3, PI], { color: '#1d3f58' }); K.sofa([-25.5, -3, PI], { color: '#1d3f58' }); K.plant([-32.6, -2.2, 0], { s: 1.7 }); K.plant([-22.6, -2, 0], { s: 1.7 }); K.plant([-3.3, -1.4, 0], { s: 1.5 }); K.plant([3.3, -1.4, 0], { s: 1.5 }); K.plant([-3.3, -42.6, 0], { s: 1.5 }); K.plant([3.3, -42.6, 0], { s: 1.5 }); K.cooler([-31.2, -2.2, PI]); K.vending(K.wall('w', -4, 0.45), { color: '#2B5F86' });
    // קורות הגג ופרופורציות: עמודים לבנים לאורך הקירות
    for (const z of [-7, -37]) { K.put([-33.6, z, 0], 0.7, 0.7, 8.6, (g) => { g.box(0, 0, 0, 0.6, 8.8, 0.6, M.white); g.box(0, 0, 0, 0.66, 1.1, 0.66, M.navy); }); }
    K.put([0, 0, 0], 0, 0, 0, (g) => { for (let z = -5; z > -43; z -= 7.6) { g.box(-7, 8.35, z, 53.6, 0.3, 0.3, M.steel, { bottom: true }); for (let i = 0; i < 13; i++) g.rod([-33 + i * 4.3, 8.4, z], [-31 + i * 4.3, 8.95, z], 0.04, M.steel, 4); } });
    // שלטי ענק על הקירות
    const big = (side, u, w, h, y, draw, px = 768) => { const p = K.wall(side, u, 0.06); K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => g.box(0, y - 0.1, 0.02, w + 0.2, h + 0.2, 0.06, M.navy, { bottom: true })); K.sign({ x: p.x + Math.sin(p.yaw) * 0.03, z: p.z - Math.cos(p.yaw) * 0.03, y, w, h, yaw: p.yaw, px, draw }); };
    big('w', 22, 15, 3, 4.6, (g, w, h) => { banner('טורבו אוויר', 'קונים, לומדים, ממריאים')(g, w, h); mark(g, w * 0.08, h * 0.46, h * 0.36); mark(g, w * 0.92, h * 0.46, h * 0.36); }, 1024);
    [0, 1, 2].forEach((k) => big('n', 6 + k * 6.2, 3.4, 4.6, 2.2, poster(k), 420)); big('n', 41, 3.4, 4.6, 2.2, poster(1), 420); big('n', 47.5, 3.4, 4.6, 2.2, poster(2), 420);
    big('e', 27, 9, 1.5, 4.6, banner('בית הספר לטיסה'), 640); big('e', 14.5, 5.2, 1.0, 4.6, banner('משרד הרישיונות'), 420); big('e', 6.5, 5.2, 1.0, 4.6, banner('פינת הצוות'), 420); void R;
  },
  school(K) {
    K.tv(K.wall('n', 5.2, 0.06), { id: 'chalk', w: 4.4, h: 2.3, y: 1.0, fps: 0.1, px: 900, draw: chalk });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { K.desk([23.4 + i * 3.1, -8.4 + j * 3.4, 0], { w: 1.5, d: 0.6, pc: false, papers: j === 0, chair: null }); K.chair([23.4 + i * 3.1, -7.4 + j * 3.4, 0], { kind: 'visitor', color: '#2B5F86' }); }
    K.desk([32.2, -14.6, PI / 2 + PI], { w: 1.7, d: 0.8, pcx: 0, chair: null }); K.chair([31.1, -14.6, PI / 2], { kind: 'office', color: '#22292f' }); // המחשב של המבחן העיוני
    K.put([30.4, -2.6, -0.5], 1.9, 2.2, 1.7, (g) => { // סימולטור: קבינה פתוחה עם כיסא, סטיק ומסך
      g.box(0, 0, 0.2, 1.7, 0.25, 2.1, M.navy, { bev: 0.04 }); g.box(0, 0.25, 0.5, 0.6, 0.35, 0.6, M.dark, { bev: 0.05 }); g.box(0, 0.6, 0.78, 0.6, 0.85, 0.14, M.dark, { bev: 0.05 }); g.box(0, 0.25, -0.62, 1.6, 0.75, 0.3, M.white, { bev: 0.04 }); g.box(0, 1.0, -0.62, 1.7, 0.95, 0.08, M.dark, { bev: 0.02 }); g.plane(0, 1.05, -0.57, 1.58, 0.84, m('flat', '#79bfe6', { glow: 0.9 })); g.rod([0, 0.3, 0.05], [0, 0.85, -0.05], 0.03, M.dark, 6); g.ball(0, 0.88, -0.06, 0.05, 0.05, 0.05, M.red, 8); });
    K.shelf(K.wall('w', 2.2, 0.2), { kind: 'books', w: 2.2 }); K.clock(K.wall('n', 11.8, 0.05), { y: 2.5 }); K.board(K.wall('e', 6, 0.05), { w: 2.4, h: 1.2 }); K.plant([21, -17.2, 0], { s: 1.2 });
    { const p = K.wall('s', 6, 0.05); K.sign({ x: p.x, z: p.z - 0.04, y: 1.5, w: 3.6, h: 1.2, yaw: p.yaw, px: 512, draw: banner('כאן נולדים טייסים', 'מבחן עיוני · שיעור · מבחן מעשי') }); }
  },
  office(K) {
    K.counter([27.2, -25.2, 0], { w: 4.4, color: '#a9794c', n: 2 }); K.shelf(K.wall('n', 3, 0.2), { kind: 'files', w: 3 }); K.shelf(K.wall('n', 10.4, 0.2), { kind: 'files', w: 3 }); K.tv(K.wall('e', 5.2, 0.06), { id: 'lic', w: 2.7, h: 1.6, y: 1.05, fps: 0.5, px: 640, draw: licBoard }); K.bench(K.wall('w', 9.4, 0.4), { n: 3, color: '#1d3f58' }); K.plant([33, -19, 0], { s: 1.2 }); K.picture(K.wall('n', 6.8, 0.05), { kind: 'sea' });
  },
  crew(K) {
    K.kitchen(K.wall('e', 4, 0.32), { w: 3 }); K.fridge(K.wall('e', 7.2, 0.4)); K.table([26, -37, 0], { w: 1.8, d: 0.9, n: 4 }); K.sofa(K.wall('n', 4, 0.5), { color: '#2B5F86' }); K.rackShelf([33.2, -32.4, -PI / 2], { w: 2.2 }); K.board(K.wall('w', 3.4, 0.05), { w: 1.8, h: 1.1 }); K.picture(K.wall('n', 9.5, 0.05), { kind: 'city' });
  },
};

// ---------- פעולות ----------
const air = (R) => R.api('air');
function inspect(R, slot) {
  const s = SLOTS[slot], A = air(R), c = A.model(s.id); if (!c || R.ins) return; R.locked = true; R.call('player', 'setHidden', true);
  const base = { color: c.color, accent: c.accent, logo: 'turbo' };
  R.ins = { slot, a: Math.atan2(R.st.x - s.x, -(R.st.z - s.z)) + 0.75, t: 0, d: Math.max(c.L, c.span) * 0.62 + 3.4 };
  R.ins.P = A.modelPanel(s.id, { look: { ...base }, onLook: (v) => { R.crafts[slot].set(v); }, onClose: () => { const i = R.ins; R.ins = null; if (!i) return; R.crafts[slot].set(base); R.locked = false; R.call('player', 'setHidden', false); R.call('render', 'setCameraOverride', null); } });
}
const PICKS = [['heli', 'מסוק'], ['plane', 'מטוס']];
function school(R) {
  const A = air(R), L = A.licenses(), cfg = A.config(), go = (mode, k) => () => { const r = A.start(mode, k); if (!r.ok) R.say('uri', r.reason, 5); };
  const opts = PICKS.map(([k, n]) => ({ label: `שיעור ${n} · חינם${A.lessonDone(k) ? ' · עשית ✓' : ''}`, item: { name: `שיעור ${n}`, note: A.lessonDone(k) ? 'עשית ✓ · אפשר שוב, חינם' : 'חינם, בלי רישיון. ממריאים, עוברים בטבעת ונוחתים', verb: 'להתחיל', tag: 'חינם', art: { kind: k === 'heli' ? 'heli' : 'plane' } }, run: go('lesson', k) }));
  for (const [id, l] of Object.entries(cfg.licenses)) if (!L[id]) { const w = A.examBlock(id), paid = A.paid(id); opts.push({ label: `מבחן מעשי, ${l.name} · ${paid ? 'האגרה שולמה' : ils(l.fee)}`, item: { name: `מבחן מעשי: ${l.name}`, price: paid ? null : l.fee, state: w ? 'עוד לא' : null, note: w || (paid ? 'האגרה כבר שולמה' : 'אחרי שעוברים מקבלים רישיון'), verb: w ? 'מה חסר לי?' : 'להתחיל את המבחן', art: { kind: 'certificate' } }, run: go('exam', l.kind) }); }
  R.menu('אורי: מה עושים היום?', opts);
}
function quiz(R) {
  const A = air(R), cfg = A.config(), L = A.licenses(), left = Object.entries(cfg.licenses).filter(([id]) => !L[id] && !A.quizOk(id)); if (!left.length) return 'עברת את המבחן העיוני. עכשיו המעשי, אצל אורי';
  const ask = (id) => { const all = cfg.quiz.all.map((q, i) => ({ q, k: Math.sin((i + 1) * 91.7 + (R.mem.quizN || 0) * 13.3) })).sort((a, b) => a.k - b.k).slice(0, cfg.quiz.ask).map((x) => x.q); R.mem.quizN = (R.mem.quizN || 0) + 1; let good = 0, i = 0;
    const next = () => { if (i >= all.length) { if (good >= cfg.quiz.pass) { A.quizPassed(id); R.sfx('cheer', { volume: 0.4 }); R.say('uri', `${good} מתוך ${all.length}. עברת! עכשיו מבחן מעשי, אליי.`, 6); R.redraw('lic'); } else R.say('uri', `${good} מתוך ${all.length}. צריך ${cfg.quiz.pass}. אפשר לנסות שוב, בלי תשלום.`, 6); return; } const q = all[i++]; R.after(0.15, () => R.menu(`שאלה ${i} מתוך ${all.length}: ${q.q}`, q.a.map((t, k) => ({ label: t, run: () => { const ok = k === q.ok; if (ok) good++; R.sfx(ok ? 'ding' : 'clank', { volume: 0.5 }); R.toast(ok ? 'נכון!' : 'לא נכון. התשובה: ' + q.a[q.ok], ok ? 'trophy' : 'info', ok ? 1400 : 3600); next(); } })))); }; next(); };
  if (left.length === 1) { ask(left[0][0]); return; } R.menu('מבחן עיוני: איזה רישיון?', left.map(([id, l]) => ({ label: 'רישיון ' + l.name, run: () => ask(id) })));
}

export default (pl) => {
  const B = {
    style: 'lobby', keep: false, air: pl.air ? pl.air() : null,
    storeys: [{ id: 'g', y: 0, h: 9, rooms: [
      { id: 'hall', name: 'אולם המכירה', r: [-34, -44, 20, 0], h: 9, floor: m('epoxy', '#6f7c86', { gloss: 0.95 }), wall: m('plaster', '#e9edef'), walls: { n: m('slats', '#1d3f58'), w: m('slats', '#1d3f58') }, dado: m('flat', NAVY, { gloss: 0.3 }), dadoH: 1.1, ceil: m('flat', '#2b3a47'), light: 1.12, lamps: SLOTS.flatMap((s) => [{ x: s.x, z: s.z, w: 5.4, d: 0.7, power: 2.1, range: 13 }, { x: s.x, z: s.z + 3.6, w: 5.4, d: 0.5, power: 1.3, range: 11 }]).concat([{ x: 0, z: -4, w: 3, d: 1, power: 1.6, range: 10 }, { x: 0, z: -22, w: 3, d: 1, power: 1.4, range: 11 }, { x: 0, z: -40, w: 3, d: 1, power: 1.4, range: 10 }, { x: -29, z: -22, w: 3, d: 1, power: 1.2, range: 11 }]), windows: [{ side: 's', a: 4, b: 15.4, y0: 1, y1: 7 }, { side: 's', a: 38.6, b: 50, y0: 1, y1: 7 }] },
      { id: 'school', name: 'הכיתה', r: [20, -18, 34, 0], h: 3.8, style: 'office', floor: m('carpet', '#4a6b84'), wall: m('plaster', '#f1ede2'), windows: [{ side: 's', a: 8.6, b: 12.6 }], glass: [{ side: 'w', a: 10, b: 17, y0: 0.9, y1: 2.9 }] },
      { id: 'office', name: 'משרד הרישיונות', r: [20, -30, 34, -18], h: 3.8, style: 'office', wall: m('plaster', '#ece7da'), glass: [{ side: 'w', a: 5.8, b: 10.6, y0: 0.9, y1: 2.9 }] }, // מצפון לדלת: חלון שחופף לה בולע אותה (הקיר היה אטום)
      { id: 'crew', name: 'פינת הצוות', r: [20, -44, 34, -30], h: 3.8, style: 'office', floor: m('wood', '#a87a4c'), windows: [{ side: 'n', n: 2 }] },
    ], doors: [{ at: [0, 0], w: 3.4, h: 2.7, kind: 'slide' }, { at: [0, -44], w: 3.2, h: 2.7, kind: 'slide' }, { at: [20, -5.2], w: 1.5, h: 2.4, sign: 'בית הספר לטיסה', color: '#2B5F86' }, { at: [20, -22], w: 1.3, h: 2.3, sign: 'רישיונות', color: '#a9794c' }, { at: [20, -34], w: 1.2, h: 2.3, sign: 'צוות', color: '#4c5a65' }] }],
    furnish,
    people: [
      { id: 'uri', role: 'pilot', v: 0, room: 'school', at: [27.6, -15.2, PI], do: 'point', name: 'אורי, המדריך' },
      { id: 'seller', role: 'clerk', v: 3, room: 'hall', at: [5.4, -5.3, PI], do: 'talk', name: 'נתן, המוכר', lines: ['כל כלי כאן אמיתי ומתודלק. תיגש, תסתובב סביבו, תבחר צבע.', 'טיסת ניסיון? בחינם, עם אורי. שלוש דקות, ואז קשה לחזור לקרקע.', 'ההאנגר שלך ממש פה ליד. ארבעה מקומות. בינתיים.', 'מסוק קטן נכנס גם למנחת בבית, אם הבית ברמה שבע.'] },
      { id: 'clerk', role: 'clerk', v: 5, room: 'office', at: [27.2, -26.3, PI], do: 'type', name: 'הפקיד', lines: ['קודם מבחן עיוני, במחשב שבכיתה. אחר כך מעשי, עם אורי.', 'רישיון מסוק? רק אחרי רישיון טייס קל. ככה זה מאז ומעולם.'] },
      { id: 'mech', role: 'worker', v: 2, room: 'hall', at: [-18, -20.5, 2.2], do: 'talk', name: 'שימי, המכונאי', roam: [[-18, -20.5, 2.2], [-17.6, -26, 0.4], [-5, -20.6, 1.5]], lines: ['המנוע של "ברק" עולה יותר מהמוסך של זאב. אל תגיד לו שאמרתי.', 'לפני כל טיסה: סיבוב סביב הכלי. תמיד.'] },
      { id: 'v1', role: 'visitor', v: 1, room: 'hall', at: [-20.4, -3.8, 1.2], roam: [[-19, -20.6, 0.2], [-3.4, -21, 1.6], [3.6, -21.4, 1.4]] }, { id: 'v2', role: 'boy', v: 1, room: 'hall', at: [4.4, -17.6, 0.9], lines: ['כשאהיה גדול אני אקנה את הסילון. אבא אמר שנראה.'], name: 'דודי' },
      { id: 'crew1', role: 'worker', v: 4, room: 'crew', at: [24, -40.4, 1.2], extra: true, lines: ['הפסקת קפה. המטוסים לא בורחים.'], name: 'איש הצוות' },
    ],
    actions: (R) => [
      ...SLOTS.map((s, i) => ({ id: 'see_' + s.id, room: 'hall', at: s.post ? [s.post.x, s.post.z] : [s.x, s.z], r: 2.3, text: () => { const c = air(R).model(s.id); return c ? `לראות מקרוב: ${c.title}` : 'לראות מקרוב'; }, sub: () => { const c = air(R).model(s.id); return c ? `${ils(c.price)} · צבעים, טיסת ניסיון וקנייה` : ''; }, run: (q) => { inspect(q, i); } })),
      ...SLOTS.map((s, i) => ({ id: 'near_' + s.id, room: 'hall', at: [s.x, s.z], r: s.r + 0.2, text: () => { const c = air(R).model(s.id); return c ? `לראות מקרוב: ${c.title}` : 'לראות מקרוב'; }, sub: () => 'צבעים, טיסת ניסיון וקנייה', run: (q) => { inspect(q, i); } })),
      { id: 'catalog', room: 'hall', at: [5.4, -2.9], r: 2.2, first: true, text: 'לראות את כל המסוקים והמטוסים', sub: 'נתן המוכר · תמונות, צבעים, טיסת ניסיון וקנייה', run: (q) => { air(q).openCatalog(); } },
      { id: 'uri', room: 'school', at: [27.6, -13.6], r: 2.2, first: true, text: 'לדבר עם אורי, המדריך', sub: 'שיעור חינם ומבחן מעשי', run: (q) => { school(q); } },
      { id: 'quiz', room: 'school', at: [31, -14.6], r: 1.9, first: true, text: 'המבחן העיוני', sub: 'ארבע שאלות. צריך שלוש נכונות', run: (q) => quiz(q) },
      { id: 'sim', room: 'school', at: [29.4, -4], r: 1.6, text: 'הסימולטור', sub: 'לשבת ולהרגיש', run: (q) => { q.work(3.2, 'ממריאים… פונים… נוחתים', () => q.toast('נחיתה רכה. בסימולטור זה תמיד נראה קל', 'info')); } },
      { id: 'lic', room: 'office', at: [27.2, -24.2], r: 1.7, first: true, text: 'הרישיונות שלי', sub: 'מה יש, ומה חסר', run: (q) => { const A = air(q), L = A.licenses(), c = A.config().licenses; return Object.keys(c).map((k) => `${c[k].name}: ${L[k] ? 'בתוקף ✓' : A.examBlock(k) || 'מוכן למבחן מעשי'}`).join(' · '); } },
      { id: 'coffee', room: 'crew', at: [32.2, -40], r: 1.5, text: 'קפה של צוות', sub: 'חינם', run: (q) => { q.work(1.8, 'מוזגים…', () => q.toast('קפה חזק. ככה טסים', 'info')); } },
    ],
    async start(R) {
      const main = R.people && R.st, A = air(R); void main; const parent = new THREE.Group(); parent.name = 'air-hall-crafts'; R.add(parent, { x: 0, y: 0, z: 0, storey: 0 }); R.crafts = [];
      let mat = null; const root = parent.parent; root.traverse((o) => { if (!mat && o.isMesh && /^rooms-main/.test(o.name)) mat = o.material; });
      await A.prepare(); for (const s of SLOTS) { const c = A.model(s.id), q = craftMesh(c, { color: c.color, accent: c.accent, logo: 'turbo' }, mat, parent, R.U); const f = c.kind === 'heli' ? c.L * 0.14 : 0; q.group.position.set(s.x + Math.sin(s.yaw) * f, 0.1, s.z - Math.cos(s.yaw) * f); /* הראשית של מסוק מתחת לרוטור: ממרכזים את הגוף על הבמה */ q.group.rotation.y = -s.yaw; R.crafts.push(q); await new Promise((r) => setTimeout(r, 0)); }
      R.ins = null; R.locked = false; const own = A.owned().length; if (own && R.mem.visits > 1) R.after(1.2, () => R.toast(`בהאנגר שלך ${own === 1 ? 'כלי אחד' : own + ' כלים'}`, 'info'));
    },
    step(R, dt) { if (R.crafts) for (const c of R.crafts) c.spin(dt); if (R.ins) { R.ins.t += dt; R.ins.P.step(R.ctx.input); } },
    frame(R, dt) {
      const I = R.ins; if (!I) return; const s = SLOTS[I.slot], c = air(R).model(s.id); I.a += dt * 0.22; const k = Math.min(1, I.t / 0.8), e = k * k * (3 - 2 * k), d = I.d * (1.25 - 0.25 * e);
      let x = s.x + Math.sin(I.a) * d, z = s.z - Math.cos(I.a) * d; x = Math.max(-33.2, Math.min(19.2, x)); z = Math.max(-43.2, Math.min(-0.8, z)); const y = 1.5 + c.H * 0.36, l = Math.hypot(x - s.x, z - s.z) || 1, off = d * 0.24, rx = -(z - s.z) / l, rz = (x - s.x) / l; // הכלי מוזז ימינה: הכרטיס משמאל
      const w = R.world3(x, y, z), t = R.world3(s.x + rx * off, 0.35 + c.H * 0.42, s.z + rz * off); R.call('render', 'setCameraOverride', { x: w.x, y: w.y, z: w.z, lx: t.x, ly: t.y, lz: t.z, fov: 52 }); R.U.uCamL.value.set(x, y, z);
    },
    stop(R) { if (R.ins) { const p = R.ins.P; R.ins = null; p.close(); R.call('player', 'setHidden', false); } R.locked = false; if (R.crafts) { for (const c of R.crafts) c.dispose(); R.crafts = null; } },
  };
  return B;
};
