// חברת החשמל מבפנים: אולם עם סליל טסלה שיורה ברקים, חדר פיקוד אפל עם מפת עיר ענקית ושישה מתגים, ואולם טורבינה.
// המטרה: הפסקת חשמל. מחזירים את הרובעים אחד־אחד, אבל העומס מוגבל: מעל 100 הכול קופץ ונהיה חושך. הטורבינה מוסיפה עוד 80.
import { m } from './kit_mat.js';
import { PI, C, drum, disc, txt, fill, hider, ease, clamp, line } from './make_parts.js';

const TEAL = m('flat', '#0f4552', { gloss: 0.35 }), AMB = m('flat', '#eea928', { gloss: 0.4 }), LITE = m('flat', '#ffd86b', { glow: 1 }), CER = m('flat', '#7a3b26', { gloss: 0.8 }), CU = C.copper, ZAP = m('flat', '#bfe4ff', { glow: 1 }), ZAP2 = m('flat', '#c9a6ff', { glow: 1 }), TURB = m('flat', '#2f7f8f', { gloss: 0.5 }), STEEL = C.steel;
const SEC = [['מרכז העסקים', 'downtown', 40, '#35a7e0'], ['העיר העתיקה', 'oldtown', 25, '#e8b93a'], ['המרינה', 'marina', 20, '#2ec4a6'], ['הנמל והשדה', 'port_airport', 35, '#f07a24'], ['הפרברים', 'suburbs', 30, '#a9c96b'], ['הגבעות', 'hills', 15, '#c78be0']];
const COIL = { x: -4.6, z: -5.2 }, SW = (i) => -4.75 + i * 1.9, SZ = -18.7, TB = { x: 14.2, z: -14.6 };

/** ברק: קו שבור בין שתי נקודות */
const bolt = (g, a, b, seed, r, mt) => { let p = a; const n = 7; for (let i = 1; i <= n; i++) { const k = i / n, j = i === n ? 0 : 0.22, s = (q) => (((Math.sin(seed * 12.9 + i * 78.2 + q * 37.7) * 43758.5) % 1) + 1) % 1 - 0.5, q = [a[0] + (b[0] - a[0]) * k + s(1) * j * 2, a[1] + (b[1] - a[1]) * k + s(2) * j * 1.4, a[2] + (b[2] - a[2]) * k + s(3) * j * 2]; g.rod(p, q, r, mt, 4); p = q; } };

/** המפה: רובעים כמצולעים, קווי מתח, ותחנה */
function map(g, w, h, t, R) {
  fill(g, w, h, '#04161b'); if (!R || !R.world) return; const S = R.pw, D = R.world.districts || [], X = (x) => (x / 4000) * w, Y = (z) => ((z - 250) / 3500) * h; g.strokeStyle = 'rgba(60,140,155,.22)'; g.lineWidth = 1; for (let i = 0; i < 24; i++) { g.beginPath(); g.moveTo((i * w) / 24, 0); g.lineTo((i * w) / 24, h); g.stroke(); }
  const dark = S && S.dark > 0; SEC.forEach(([n, id, kw, c], i) => { const d = D.find((q) => q.id === id); if (!d) return; const P = d.poly, on = S && S.on[i] && !dark; g.beginPath(); P.forEach(([x, z], k) => (k ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); g.closePath(); g.fillStyle = on ? c : '#0c2d35'; g.globalAlpha = on ? 0.55 + 0.1 * Math.sin(t * 3 + i) : 1; g.fill(); g.globalAlpha = 1; g.strokeStyle = on ? '#fff' : '#1d5866'; g.lineWidth = h * 0.006; g.stroke(); });
  SEC.forEach(([n, id, kw, c], i) => { const d = D.find((q) => q.id === id); if (!d) return; let x = 0, z = 0; for (const p of d.poly) { x += p[0]; z += p[1]; } x /= d.poly.length; z /= d.poly.length; if (id === 'suburbs') { x = 2880; z = 2300; } const on = S && S.on[i] && !dark; g.fillStyle = 'rgba(4,22,27,.72)'; g.beginPath(); g.roundRect(X(x) - w * 0.075, Y(z) - h * 0.055, w * 0.15, h * 0.11, h * 0.02); g.fill(); txt(g, n, X(x), Y(z) - h * 0.016, h * 0.048, on ? '#fff' : '#5d8791', 'center', 800, w * 0.14); txt(g, on ? 'יש אור' : `צריך ${kw}`, X(x), Y(z) + h * 0.03, h * 0.032, on ? '#ffd86b' : '#5d8791'); });
  if (dark) txt(g, 'עומס יתר!', w / 2, h / 2, h * 0.2, '#ff5a45', 'center', 900);
}
function gauge(g, w, h, t, R) { fill(g, w, h, '#04161b'); const S = R && R.pw, cap = S ? S.cap : 100, l = S ? S.load() : 0; txt(g, `עומס ${l} מתוך ${cap}`, w / 2, h * 0.24, h * 0.24, '#f9e4a2'); g.fillStyle = '#0c2d35'; g.fillRect(w * 0.05, h * 0.46, w * 0.9, h * 0.32); g.fillStyle = l > cap * 0.85 ? '#f07a24' : '#2ecc71'; g.fillRect(w * 0.95 - (w * 0.9 * l) / 180, h * 0.46, (w * 0.9 * l) / 180, h * 0.32); g.fillStyle = '#ff5a45'; g.fillRect(w * 0.95 - (w * 0.9 * cap) / 180 - 2, h * 0.4, 5, h * 0.44); }

function lobby(K, R, place) {
  const G = K.G;
  // ===== סליל טסלה בכלוב נחושת =====
  K.put([COIL.x, COIL.z, 0], 2.9, 2.9, 1.1, (g) => { g.cyl(0, 0, 0, 1.0, 0.95, 0.35, TEAL, 28); g.cyl(0, 0.35, 0, 0.62, 0.62, 0.12, CU, 26); g.cyl(0, 0.47, 0, 0.24, 0.24, 1.75, CU, 20); for (let i = 0; i < 12; i++) g.cyl(0, 0.52 + i * 0.14, 0, 0.255, 0.255, 0.05, CER, 20, { noTop: true }); for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI, b = ((i + 1) / 20) * 2 * PI; g.rod([Math.cos(a) * 0.46, 2.36, Math.sin(a) * 0.46], [Math.cos(b) * 0.46, 2.36, Math.sin(b) * 0.46], 0.17, STEEL, 9); } g.cyl(0, 2.3, 0, 0.4, 0.4, 0.12, STEEL, 20); for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI, b = ((i + 1) / 14) * 2 * PI; g.cyl(Math.cos(a) * 1.42, 0, Math.sin(a) * 1.42, 0.028, 0.028, 1.02, C.brass, 7); g.rod([Math.cos(a) * 1.42, 1.02, Math.sin(a) * 1.42], [Math.cos(b) * 1.42, 1.02, Math.sin(b) * 1.42], 0.028, C.brass, 6); } });
  for (let i = 0; i < 4; i++) K.prop('zap' + i, [COIL.x, COIL.z, 0], (g) => { for (let k = 0; k < 3; k++) { const a = i * 1.571 + k * 2.1; bolt(g, [Math.cos(a) * 0.6, 2.4, Math.sin(a) * 0.6], [Math.cos(a) * 1.5, 1.4 + ((i + k) % 3) * 0.95, Math.sin(a) * 1.5], i * 7 + k, 0.018, k % 2 ? ZAP2 : ZAP); } });
  // כדור ואן־דה־גראף על כן, ומנורות במעגל שנדלקות
  K.put([4.6, -5.4, 0], 1.0, 1.0, 1.6, (g) => { g.box(0, 0, 0, 0.8, 0.5, 0.8, TEAL, { bev: 0.04 }); g.cyl(0, 0.5, 0, 0.1, 0.1, 0.75, CER, 14); g.ball(0, 1.5, 0, 0.36, 0.36, 0.36, STEEL, 20, 13); });
  K.put(K.wall('e', 2.4, 0.1), 3.0, 0.16, 2.4, (g) => { g.box(0, 0.9, 0.03, 3.0, 1.5, 0.06, C.walnut, { bottom: true }); for (let i = 0; i < 5; i++) { const x = -1.2 + i * 0.6; g.cyl(x, 1.3, -0.08, 0.05, 0.05, 0.08, C.brass, 10, { bottom: true }); g.box(x, 1.0, -0.04, 0.12, 0.18, 0.06, C.dark, { bottom: true }); if (i) g.rod([x - 0.6, 1.28, -0.02], [x, 1.28, -0.02], 0.012, CU, 5); } });
  for (let i = 0; i < 5; i++) { const p = K.wall('e', 2.4, 0.18), q = K.pt(p, -1.2 + i * 0.6, 0); K.prop('bulb' + i, [q.x, q.z, p.yaw], (g) => { g.ball(0, 0.1, 0, 0.09, 0.11, 0.09, LITE, 12, 8); }, { y: 1.38 }); K.prop('off' + i, [q.x, q.z, p.yaw], (g) => { g.ball(0, 0.1, 0, 0.088, 0.108, 0.088, m('flat', '#55636a', { gloss: 0.9 }), 12, 8); }, { y: 1.38 }); }
  K.counter([0.6, -9.0, PI], { w: 2.8, color: '#eea928', tex: 'flat', body: '#0f4552', top: '#f9e4a2', n: 1 }); K.sign({ x: 0.6, z: -9.9, y: 2.75, w: 4.6, h: 1.1, yaw: PI, key: 'pw-logo', px: 640, draw: (g, w, h) => { fill(g, w, h, '#072128'); if (!place.logo(g, w - h * 1.35, h * 0.04, h * 1.25, h * 0.92)) txt(g, '⚡', w - h * 0.6, h / 2, h * 0.7, '#eea928'); txt(g, 'אור זה עניין רציני', (w - h * 1.3) / 2, h * 0.53, h * 0.32, '#f9e4a2', 'center', 900, w - h * 1.6); } });
  // רצפה: פס זרם שמוביל אל חדר הפיקוד
  line(K, -0.12, -8.2, 0.12, -0.3, '#eea928'); G.at(0, 0, 0, 0); K.bench([5.4, -0.8, 0], { n: 3, color: '#0f4552' });
}
function control(K) {
  // קיר המפה, מסך העומס, קונסולה מעוגלת, וששת המתגים הגדולים
  K.tv([0, -19.86, PI], { w: 9.4, h: 3.5, y: 1.55, id: 'pwMap', fps: 4, px: 1024, draw: map }); K.tv([-6.86, -14.6, PI / 2], { w: 3.4, h: 1.2, y: 2.0, id: 'pwLoad', fps: 4, draw: gauge });
  K.put([0, SZ + 0.1, 0], 12.2, 0.7, 1.05, (g) => { g.box(0, 0, 0, 12.0, 0.9, 0.62, TEAL, { bev: 0.03 }); g.quad([6.0, 1.12, -0.3], [-6.0, 1.12, -0.3], [-6.0, 0.9, 0.33], [6.0, 0.9, 0.33].slice(), [0, 0.94, 0.33], m('flat', '#cfd8d6', { gloss: 0.4 }), [[0, 0], [12, 0], [12, 0.6], [0, 0.6]]); });
  SEC.forEach(([n, , kw, c], i) => { K.put([SW(i), SZ + 0.05, 0], 0, 0, 0, (g) => { g.box(0, 1.0, 0.02, 0.8, 0.1, 0.42, C.dark, { bev: 0.02, bottom: true }); for (const s of [-1, 1]) g.box(s * 0.16, 1.1, -0.08, 0.07, 0.16, 0.1, CU, { bottom: true }); }); K.sign({ x: SW(i), z: SZ + 0.435, y: 0.5, w: 1.6, h: 0.34, yaw: PI, text: `${n} · ${kw}`, bg: c, fg: '#04161b' }); K.prop('knife' + i, [SW(i), SZ + 0.06, 0], (g) => { for (const s of [-1, 1]) g.box(s * 0.16, 0, 0, 0.05, 0.52, 0.03, CU, { bottom: true }); g.box(0, 0.46, 0, 0.46, 0.09, 0.09, m('flat', '#e5392c', { gloss: 0.5 }), { bev: 0.03, bottom: true }); }, { y: 1.12 }); K.prop('pil' + i, [SW(i) + 0.32, SZ + 0.1, 0], (g) => g.ball(0, 0, 0, 0.055, 0.055, 0.055, m('flat', c, { glow: 1 }), 10, 7), { y: 1.15 }); });
  for (const x of [-2.6, 2.6]) K.desk([x, -13.6, PI], { w: 1.9, color: '#3f5f66', body: '#0f4552', chair: '#eea928' });
}
function turbine(K) {
  // ===== הטורבינה: מעטה פתוח, רוטור מסתובב, וגלגל שסתום גדול =====
  K.put([TB.x, TB.z, 0], 3.0, 7.6, 1.6, (g) => { g.box(0, 0, 0, 2.6, 0.5, 7.6, m('concrete', '#8d9599'), { bev: 0.04 }); for (const z of [-2.9, -0.2, 2.6]) g.box(0, 0.5, z, 1.5, 0.75, 0.4, TURB, { bev: 0.05 }); drum(g, 0, 1.45, 2.95, 1.05, 1.5, 'z', TURB, STEEL, 28); for (const z of [2.35, 3.0, 3.6]) drum(g, 0, 1.45, z, 1.1, 0.12, 'z', AMB, AMB, 28); for (let i = 0; i < 12; i++) { const a = PI + (i / 12) * PI, b = PI + ((i + 1) / 12) * PI; for (const [z0, z1] of [[-3.4, -2.2], [-1.0, 0.4]]) g.quad([Math.cos(a) * 1.3, 1.45 + Math.sin(a) * 0.9, z0], [Math.cos(a) * 1.3, 1.45 + Math.sin(a) * 0.9, z1], [Math.cos(b) * 1.3, 1.45 + Math.sin(b) * 0.9, z1], [Math.cos(b) * 1.3, 1.45 + Math.sin(b) * 0.9, z0], [-Math.cos((a + b) / 2), -Math.sin((a + b) / 2), 0], TURB, [[0, 0], [1.2, 0], [1.2, 0.4], [0, 0.4]]); } });
  K.prop('rotor', [TB.x, TB.z, 0], (g) => { drum(g, 0, 0, -0.7, 0.13, 6.2, 'z', STEEL, STEEL, 14); for (let q = 0; q < 6; q++) { const z = -3.3 + q * 0.62, r = 0.62 + q * 0.1; drum(g, 0, 0, z, r * 0.42, 0.14, 'z', C.brass, C.brass, 18); for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI; g.rod([Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4, z - 0.05], [Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35, z + 0.07], 0.035, i % 2 ? STEEL : m('metal', '#eef2f4', { gloss: 0.95 }), 4); } } }, { y: 1.45 });
  K.put([10.6, -12.4, PI / 2], 0.7, 0.6, 1.3, (g) => { g.cyl(0, 0, 0, 0.09, 0.09, 1.1, STEEL, 10); g.box(0, 0, 0, 0.5, 0.1, 0.5, C.dark, { bev: 0.02 }); g.rod([0, 1.1, 0.0], [0, 1.1, -0.2], 0.045, STEEL, 8); });
  K.prop('valve', [10.82, -12.4, PI / 2], (g) => { for (let i = 0; i < 18; i++) { const a = (i / 18) * 2 * PI, b = ((i + 1) / 18) * 2 * PI; g.rod([Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0], [Math.cos(b) * 0.34, Math.sin(b) * 0.34, 0], 0.035, m('flat', '#e5392c', { gloss: 0.5 }), 7); } for (let i = 0; i < 4; i++) { const a = i * PI / 2; g.rod([0, 0, 0], [Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0], 0.022, m('flat', '#e5392c'), 6); } }, { y: 1.1 });
  const G = K.G; G.at(0, 0, 0, 0); for (const [z, c] of [[-18.9, TURB], [-19.4, AMB]]) { G.rod([10.1, 3.6, z], [18.0, 3.6, z], 0.16, c, 12); G.rod([12.4 + (z < -19 ? 3 : 0), 3.6, z], [12.4 + (z < -19 ? 3 : 0), 0, z], 0.16, c, 12); } K.sign({ x: 14.2, z: -19.86, y: 1.9, w: 5.0, h: 0.6, yaw: PI, text: 'הטורבינה · 3,000 סיבובים בדקה', bg: '#0f4552', fg: '#f9e4a2' });
  K.put(K.wall('e', 4.2, 0.28), 3.8, 0.5, 2.2, (g) => { for (let i = 0; i < 4; i++) { const x = -1.42 + i * 0.95; g.box(x, 0, 0, 0.88, 2.15, 0.5, m('metal', '#7e9196'), { bev: 0.02 }); g.box(x, 1.35, -0.26, 0.6, 0.45, 0.012, C.dark); for (let k = 0; k < 6; k++) g.cyl(x - 0.22 + (k % 3) * 0.22, 0.9 + Math.floor(k / 3) * 0.16, -0.28, 0.035, 0.035, 0.03, k % 2 ? C.go : LITE, 8); } });
}

export default (place) => ({
  id: place.id, style: 'office',
  storeys: [{ id: 'g', y: 0, h: 4.4, rooms: [
    { id: 'hall', name: 'אולם הברקים', r: [-7, -10, 7, 0], h: 4.4, floor: m('terrazzo', '#c9d3d0'), wall: m('plaster', '#dbe6e2'), dado: m('flat', '#0f4552'), dadoH: 1.2, rail: AMB, base: null, ceil: m('panel', '#e8efec'), lamps: 'spot', windows: [{ side: 's', a: 0.7, b: 4.6, y0: 0.5, y1: 3.4 }, { side: 's', a: 9.4, b: 13.3, y0: 0.5, y1: 3.4 }] },
    { id: 'control', name: 'חדר הפיקוד', r: [-7, -20, 7, -10], h: 5.2, light: 0.75, floor: m('carpet', '#274047'), wall: m('acoustic', '#3c5a62'), dado: m('flat', '#0b3540'), dadoH: 1.0, base: null, ceil: m('acoustic', '#24393f'), lamps: [-4.6, 0, 4.6].map((x) => ({ x, z: -13.2, w: 2.2, d: 0.22, y: 4.4, power: 1.5, range: 7, color: '#ffe9bd' })).concat([-4.6, 0, 4.6].map((x) => ({ x, z: -18.0, w: 0.3, d: 0.3, y: 4.6, round: true, power: 1.1, range: 4.5, color: '#bfe4ff' }))) },
    { id: 'turbine', name: 'אולם הטורבינה', r: [7, -20, 18.4, -7], h: 5.2, floor: m('epoxy', '#a7b6b5'), wall: m('panel', '#d5dfdc'), dado: m('flat', '#eea928'), dadoH: 1.0, base: m('hazard', '#ffffff'), ceil: m('metal', '#60747a'), lamps: 'strip', lampStep: 3.6, windows: [{ side: 'e', a: 6.6, b: 12, y0: 2.8, y1: 4.4 }] },
  ], doors: [{ at: [0, 0], w: 2.8, h: 2.7, kind: 'slide' }, { at: [-3.4, -10], w: 2.2, h: 2.6, kind: 'open' }, { at: [7, -12.4], w: 2.0, h: 2.6, kind: 'open' }] }],
  furnish: { hall: (K, R) => lobby(K, R, place), control, turbine },
  people: [
    { id: 'desk', role: 'clerk', v: 4, room: 'hall', at: [0.6, -9.6 + 0.02, PI], name: 'אורן מהקבלה', lines: ['קוראים לי אורן. בחברת החשמל זה נשמע כמו בדיחה.', 'החשבון גבוה? תכבה את האור באמבטיה. אנחנו רואים.'] },
    { id: 'chief', role: 'officer', v: 5, room: 'control', at: [5.2, -16.4, 0.5], name: 'ברק, מנהל המשמרת', title: 'כן, זה השם', lines: ['העומס הוא כמו מגש בחתונה. עוד צלחת, עוד צלחת… ובום.', 'בלי הטורבינה יש לי מאה. עם הטורבינה — מאה ושמונים. תעשה חשבון.', 'פעם כל העיר הדליקה קומקום יחד. אני עוד רועד.'] },
    { id: 'op1', role: 'tech', v: 2, room: 'control', at: { x: -2.6, z: -14.35 + 0.0, yaw: PI, sit: true }, do: 'type', name: 'נריה', lines: ['אם האור מהבהב, זה אני. סליחה. נגעתי בזה עם המרפק.'] },
    { id: 'mech', role: 'worker', v: 5, room: 'turbine', at: [11.6, -16.2, PI / 2], name: 'סנדר מהטורבינה', lines: ['היא מסתובבת, אני מסתובב. בסוף היום רק היא לא מסוחררת.'] },
    { id: 'kid', role: 'boy', v: 3, room: 'hall', at: [-2.4, -4.2, -PI / 2], name: 'אלי', lines: ['השיער שלי עמד! תראה! …טוב, עכשיו הוא ירד.'] },
  ],
  actions: [
    { id: 'coil', room: 'hall', at: [-2.5, -5.4], r: 1.5, text: 'להפעיל את סליל הברקים', run: (R) => { R.pw.zap = 3.2; R.sfx('thunder', { volume: 0.4 }); if ((R.mem.zaps = (R.mem.zaps || 0) + 1) % 2) R.say('kid', 'וואו!!! עוד פעם!'); } },
    { id: 'ball', room: 'hall', at: [4.2, -3.9], r: 1.3, text: 'להניח יד על הכדור', run: (R) => { R.sfx('click'); R.pw.zap = Math.max(R.pw.zap, 0.4); return 'כל השערות בזרוע עומדות דום. גם הכיפה התרוממה קצת'; } },
    { id: 'bulbs', room: 'hall', at: [5.7, -2.5], r: 1.4, text: (R) => (R.pw.bulbs >= 5 ? 'לכבות את המנורות' : 'לחבר עוד מנורה'), run: (R) => { R.pw.bulbs = R.pw.bulbs >= 5 ? 0 : R.pw.bulbs + 1; R.pw.show(); R.sfx('click'); if (R.pw.bulbs === 5) { R.sfx('ding'); return 'חמש מנורות בטור, מעגל אחד. כולן ביחד'; } } },
    ...SEC.map(([n, , kw], i) => ({ id: 'sw' + i, room: 'control', at: [SW(i), SZ + 1.15], r: 0.98, first: true, when: (R) => R.pw && !(R.pw.dark > 0), text: (R) => (R.pw.on[i] ? `לכבות: ${n}` : `להדליק: ${n}`), sub: (R) => `${kw} · העומס עכשיו ${R.pw.load()} מתוך ${R.pw.cap}`, run: (R) => R.pw.flip(i) })),
    { id: 'brief', room: 'control', at: [4.6, -15.4], r: 1.3, text: 'לשאול מה המצב', run: (R) => { const n = R.pw.on.filter(Boolean).length; R.say('chief', n === 6 ? 'כל העיר מוארת. אפשר לנשום. בשקט, שלא יקפוץ משהו.' : R.pw.cap > 100 ? `הטורבינה עובדת. נשארו ${6 - n} רובעים בחושך.` : 'שישה רובעים בחושך, ויש לי כוח רק לחלק. קודם הטורבינה, דרך הדלת מימין.', 5.5); } },
    { id: 'valve', room: 'turbine', at: [9.4, -12.4], r: 1.6, first: true, text: (R) => (R.pw.cap > 100 ? 'לסגור את הטורבינה' : 'לפתוח את השסתום של הטורבינה'), run: (R) => R.pw.turn() },
    { id: 'listen', room: 'turbine', at: [12.0, -14.4], r: 1.5, text: 'להקשיב לטורבינה', run: (R) => { R.sfx('reel', { volume: 0.4 }); return R.pw.cap > 100 ? 'זמזום עמוק ונעים. כמו דבורה בגודל של משאית' : 'שקט. רק טיק קטן, כאילו היא חולמת'; } },
  ],
  start(R) {
    const hide = hider(R), P = R.props, day = (R.ctx.clock && R.ctx.clock.day) || 1, S = (R.pw = { on: [0, 0, 0, 0, 0, 0], cap: 100, dark: 0, zap: 0, bulbs: R.mem.bulbs || 0, v: 0.5, vt: 0.5, k: [0, 0, 0, 0, 0, 0], val: 0, hide }); void P;
    if (R.mem.day === day) { S.on = [1, 1, 1, 1, 1, 1]; S.cap = 180; S.vt = 9; S.k = [1, 1, 1, 1, 1, 1]; }
    S.load = () => S.on.reduce((a, q, i) => a + (q ? SEC[i][2] : 0), 0); S.show = () => { R.mem.bulbs = S.bulbs; for (let i = 0; i < 5; i++) { hide('bulb' + i, i >= S.bulbs); hide('off' + i, i < S.bulbs); } SEC.forEach((_, i) => hide('pil' + i, !S.on[i])); }; S.show();
    S.trip = () => { S.dark = 2.6; R.sfx('thunder', { volume: 0.5 }); R.power(false); R.say('chief', 'עומס יתר! הכול קפץ. נושמים, ומתחילים מחדש.', 4); R.after(2.6, () => { S.dark = 0; S.on = [0, 0, 0, 0, 0, 0]; S.show(); R.power(true); R.sfx('ding'); }); };
    S.flip = (i) => { S.on[i] = S.on[i] ? 0 : 1; R.sfx('clank', { volume: 0.5 }); S.show(); if (S.load() > S.cap) { S.trip(); return; } if (S.on.every(Boolean)) { const paid = R.mem.day !== day; R.mem.day = day; R.sfx('cheer', { volume: 0.5 }); if (paid) { R.earn(110, 'grid'); R.mem.saves = (R.mem.saves || 0) + 1; } R.emit('power:restored', {}); R.shot({ x: 0, y: 2.6, z: SZ + 5.6, fov: 60 }, { x: 0, y: 2.6, z: -19.8 }, 3.4, () => R.say('chief', paid ? 'כל העיר מוארת! 110 שקל, וכל המקררים מודים לך.' : 'שוב הכול דולק. יפה.', 5)); } };
    S.turn = () => { const up = S.cap <= 100; S.val = 1.6; R.sfx('ratchet', { volume: 0.5 }); R.shot({ x: 9.0, y: 2.3, z: -9.0, fov: 60 }, { x: TB.x - 0.6, y: 1.3, z: TB.z }, 3); if (up) { S.vt = 9; R.after(1.8, () => { S.cap = 180; R.sfx('engine', { volume: 0.3, rate: 0.7 }); R.say('mech', 'היא ערה! עכשיו יש 180. רוץ למתגים.'); }); } else { S.vt = 0.5; S.cap = 100; if (S.load() > 100) R.after(1.2, S.trip); } };
  },
  step(R, dt) {
    const S = R.pw, P = R.props, t = R.t(); if (!S || !P.rotor) return; S.zap = Math.max(0, S.zap - dt); const idle = (t * 0.23) % 1 < 0.05, q = Math.floor(t * 17) % 4; for (let i = 0; i < 4; i++) { S.hide('zap' + i, !((S.zap > 0 || idle) && (i === q || (S.zap > 0 && i === (q + 2) % 4)))); P['zap' + i].rotation.y = Math.floor(t * 8.5) * 0.7; }
    S.v += (S.vt - S.v) * Math.min(1, dt * 0.7); P.rotor.rotation.z += S.v * dt; S.val = Math.max(0, S.val - dt); if (S.val) P.valve.rotation.z += dt * 4.2;
    for (let i = 0; i < 6; i++) { const w = S.on[i] && !(S.dark > 0) ? 1 : 0; S.k[i] += Math.sign(w - S.k[i]) * Math.min(Math.abs(w - S.k[i]), dt * 5); P['knife' + i].rotation.x = 0.95 - ease(S.k[i]) * 1.25; }
  },
});
void disc; void clamp;
