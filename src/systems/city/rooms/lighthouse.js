// המגדלור מבפנים (r4-inside-towers): חדר המכונה (המנגנון, התא הסודי, הידית האדומה), חדר השעון (5 גלגלי שיניים) וחדר הפנס. משם — lighthouse.deck.js.
// החדרים של הערכה מלבניים, ולכן כל חדר כאן הוא מתומן: 4 קירות של הערכה ו-4 קירות אבן אלכסוניים, עמודים בפינות וקורות שנפגשות באמצע.
// השיניים אמיתיות: כל זווית נגזרת מהגלגל הקודם לפי מספר השיניים (mesh). רכבת אחת: גדול 40 → ראשי 20 → קטן 10 → גל ההינע → חדר השעון → העדשה.
// עד ההדלקה (m30) הפנים חשוך: אין מנורות, רק אור יום מהחלונות ופנס יד. ב-m28 — הבהוב בדיקה קצר, ושוב חושך.
// המצב נקרא מהסיפור (missions): לפני m28 אין גלגל ראשי והכול עומד · אחרי m24 התא פתוח וריק · lighthouse_lit — מסתובב ומאיר.
// למשימות (m24.s2, m28.s2, m30.s3): R.mech = { gear(on), spin(מהירות), cell(k), lever(k), lamp(on), test(שניות), people(on), state(), at } — אחרי הכניסה (RM.onEnter).
import { m, KIND } from './kit_mat.js';
import { expMat } from './kit_signs.js';

const PI = Math.PI, CZ = -4.5, OCT = Math.tan(PI / 8) * 2;
const IRON = m('metal', '#77736a', { gloss: 0.5 }), DARKI = m('metal', '#3c4441', { gloss: 0.4 }), BRASS = m('metal', '#d39c3a', { gloss: 0.9 }), NEWB = m('metal', '#ffcf5e', { gloss: 1 }), COPPER = m('metal', '#c06a3e', { gloss: 0.8 }), GREEN = m('metal', '#3f7a66', { gloss: 0.5 }), RED = m('flat', '#d3261c', { gloss: 0.6 });
const WOOD = m('wood', '#8a5c34'), WOODD = m('veneer', '#5a3a22'), STONED = m('stone', '#7b705e'), BLACK = m('flat', '#0b0908'), ROPE = m('fabric', '#c9a56a'), WHITE = m('flat', '#efe8d8'), FIRE = m('flat', '#ff9a34', { glow: 1, kind: KIND.flicker }), WINDOW = m('flat', '#ffffff', { kind: KIND.window });

// ---------- גאומטריה: במישור xy, הפנים אל ‎+z ----------
const V = (r, a, z, x = 0, y = 0) => [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
const uv4 = (a, b, c, d) => [a, b, c, d].map((q) => [q[0] + q[2], q[1]]);
function facet(g, r0, r1, a0, a1, z0, z1, mt, x = 0, y = 0) { // רצועת טבעת קדמית; r1 יכול להיות [תחילה, סוף]
  const [ra, rb] = Array.isArray(r1) ? r1 : [r1, r1], q = [V(r0, a0, z0, x, y), V(ra, a0, z1, x, y), V(rb, a1, z1, x, y), V(r0, a1, z0, x, y)];
  const am = (a0 + a1) / 2, t = Math.atan2(z0 - z1, ra - r0); g.quad(...q, [Math.cos(am) * Math.sin(t), Math.sin(am) * Math.sin(t), Math.cos(t)], mt, uv4(...q));
}
function edge(g, ra, rb, a0, a1, z0, z1, mt, x = 0, y = 0, inn = false) { // דופן חיצונית (או פנימית)
  const da = a1 - a0, px = Math.cos(a1) * rb - Math.cos(a0) * ra, py = Math.sin(a1) * rb - Math.sin(a0) * ra, l = Math.hypot(px, py) || 1, n = inn ? [-py / l, px / l, 0] : [py / l, -px / l, 0]; void da;
  const p = V(ra, a0, z1, x, y), q = V(ra, a0, z0, x, y), r = V(rb, a1, z0, x, y), s = V(rb, a1, z1, x, y);
  if (inn) g.quad(q, p, s, r, n, mt, uv4(q, p, s, r), 0.7); else g.quad(p, q, r, s, n, mt, uv4(p, q, r, s), 0.85);
}
function ring(g, r0, r1, z0, z1, seg, mt, x = 0, y = 0) { for (let i = 0; i < seg; i++) { const a = (i / seg) * 2 * PI, b = ((i + 1) / seg) * 2 * PI; facet(g, r0, r1, a, b, z1, z1, mt, x, y); edge(g, r1, r1, a, b, z0, z1, mt, x, y); if (r0 > 0.02) edge(g, r0, r0, a, b, z0, z1, mt, x, y, true); } }
function bar(g, a, r0, r1, w0, w1, z0, z1, mt, x = 0, y = 0) { // חישור
  const c = Math.cos(a), s = Math.sin(a), P = (r, w, z) => [x + c * r - s * w, y + s * r + c * w, z], h0 = w0 / 2, h1 = w1 / 2;
  let q = [P(r0, -h0, z1), P(r1, -h1, z1), P(r1, h1, z1), P(r0, h0, z1)]; g.quad(...q, [0, 0, 1], mt, uv4(...q));
  q = [P(r0, -h0, z0), P(r1, -h1, z0), P(r1, -h1, z1), P(r0, -h0, z1)]; g.quad(...q, [s, -c, 0], mt, uv4(...q), 0.8);
  q = [P(r0, h0, z1), P(r1, h1, z1), P(r1, h1, z0), P(r0, h0, z0)]; g.quad(...q, [-s, c, 0], mt, uv4(...q), 0.8);
}
/** גלגל שיניים: n שיניים, r — רדיוס החלוקה; שן אחת יושבת בדיוק בזווית a */
function gear(g, o) {
  const { n, r, mt } = o, t = o.t || 0.12, z0 = (o.z || 0) - t / 2, z1 = z0 + t, x = o.x || 0, y = o.y || 0, a0 = o.a || 0, md = (2 * r) / n, rr = r - 1.12 * md, rt = r + 0.92 * md, ri = o.ri ?? rr - Math.max(0.05, r * 0.1), p = (2 * PI) / n;
  for (let k = 0; k < n; k++) {
    const c = a0 + k * p, pts = [[-0.27, rr], [-0.14, rt], [0.14, rt], [0.27, rr], [0.73, rr]];
    for (let i = 0; i < 4; i++) { const [f0, q0] = pts[i], [f1, q1] = pts[i + 1], A = c + f0 * p, B = c + f1 * p; facet(g, ri, [q0, q1], A, B, z1, z1, mt, x, y); edge(g, q0, q1, A, B, z0, z1, mt, x, y); if (ri > 0.03) edge(g, ri, ri, A, B, z0, z1, mt, x, y, true); }
  }
  const hr = o.hub ?? r * 0.2, hm = o.hubMt || mt, S = o.spokes ?? 5;
  if (ri > hr + 0.05) { for (let i = 0; i < S; i++) bar(g, a0 + ((i + 0.5) / S) * 2 * PI, hr * 0.7, ri + 0.01, r * 0.15 + 0.02, r * 0.085 + 0.02, z0 + t * 0.2, z1 - t * 0.2, mt, x, y); ring(g, ri - 0.012, ri + r * 0.035 + 0.01, z0, z1 + 0.012, Math.min(40, Math.max(16, n)), o.rimMt || mt, x, y); }
  ring(g, 0, hr, z0, z1 + 0.05, 14, hm, x, y); ring(g, 0, hr * 0.45, z1, z1 + 0.1, 8, DARKI, x, y);
}
const mesh = (ai, ni, th, nj) => th + PI - (PI - ni * (th - ai)) / nj; // הזווית של גלגל j שנושק לגלגל i בכיוון th
const rodz = (g, x, y, z0, z1, r, mt, seg = 8) => g.rod([x, y, z0], [x, y, z1], r, mt, seg);

// ---------- חדר מתומן ----------
const face = (hw, deg, out = 0, u = 0) => { const a = (deg * PI) / 180, d = hw - 0.08 - out; return { x: Math.sin(a) * d + Math.cos(a) * u, z: CZ - Math.cos(a) * d + Math.sin(a) * u, yaw: a + PI }; }; // נקודה על פאה; u ימינה במבט מהמרכז
function octagon(K, hw, h, o) {
  const G = K.G, L = (hw - 0.08) * OCT + 0.02;
  for (const d of o.faces || [45, 135, 225, 315]) {
    const p = face(hw, d); G.at(p.x, p.z, p.yaw, 0);
    if (o.wall) { G.plane(0, 0, 0, L, h - 0.35, o.wall); G.quad([L / 2, h - 0.35, 0], [-L / 2, h - 0.35, 0], [-L / 2, h, 0], [L / 2, h, 0], [0, 0, -1], o.wall, [[0, h - 0.35], [L, h - 0.35], [L, h], [0, h]], [1, 1, 0.8, 0.8]); G.box(0, 0, 0.02, L, 0.3, 0.12, o.base || STONED); }
    const q = face(hw, d, -0.9); K.solid(q.x, q.z, L, 1.8, p.yaw, 7, { noShadow: true });
  }
  const R = (hw - 0.08) / Math.cos(PI / 8); // עמודי הפינות והכרכוב
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) * PI) / 4; G.at(Math.sin(a) * (R - 0.05), CZ - Math.cos(a) * (R - 0.05), a + PI, 0); if (o.pier) { G.box(0, 0, 0, o.pw || 0.3, h, 0.22, o.pier); G.box(0, 0, -0.02, (o.pw || 0.3) + 0.12, 0.34, 0.3, o.base || STONED, { bev: 0.04 }); G.box(0, h - 0.42, -0.04, (o.pw || 0.3) + 0.14, 0.16, 0.36, o.base || STONED, { bottom: true }); } }
  if (o.cornice) for (let i = 0; i < 8; i++) { const p = face(hw, i * 45, 0.05); G.at(p.x, p.z, p.yaw, 0); G.box(0, h - 0.24, 0, L, 0.24, 0.16, o.cornice, { bottom: true, noTop: true }); }
  if (o.beam) { for (let i = 0; i < 8; i++) { const a = ((i + 0.5) * PI) / 4, r = R - 0.1; G.at(Math.sin(a) * (r / 2 + 0.2), CZ - Math.cos(a) * (r / 2 + 0.2), a, 0); G.box(0, h - 0.26, 0, 0.2, 0.26, r - 0.4, o.beam, { bottom: true, noTop: true, ao: 1 }); } G.at(0, CZ, 0, 0); for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI; G.at(Math.sin(a) * 0.5, CZ - Math.cos(a) * 0.5, a, 0); G.box(0, h - 0.34, 0, 0.22, 0.34, 0.13, DARKI, { bottom: true, noTop: true, ao: 1 }); } G.at(0, CZ, 0, 0); G.cyl(0, h - 0.03, 0, 0.46, 0.46, 0.03, BLACK, 16, { bottom: true, noTop: true }); }
  G.at(0, 0, 0, 0);
}
// מדרגות לולייניות מברזל: עולות אל פתח בתקרה
function spiral(K, c, h, o = {}) {
  const G = K.G, r = o.r || 0.88, n = Math.round(h / 0.215), st = m('perf', '#6f7a74', { gloss: 0.4 }), d = o.dir || 1, A = (i) => (o.a0 || 0) + d * i * 0.4; G.at(c.x, c.z, 0, 0); G.cyl(0, 0, 0, 0.055, 0.055, h, DARKI, 10); G.cyl(0, h - 0.02, 0, r + 0.08, r + 0.08, 0.02, BLACK, 24, { bottom: true, noTop: true }); G.cyl(0, 0, 0, 0.16, 0.12, 0.08, BRASS, 12);
  for (let i = 1; i < n; i++) { const y = (h * i) / n; G.at(c.x, c.z, A(i), 0); G.box(0, y - 0.03, -r * 0.55, 0.36, 0.035, r * 0.95, st, { bottom: true, ao: 1 }); G.box(0, y - 0.07, -r * 0.55, 0.03, 0.05, r * 0.95, DARKI, { bottom: true, ao: 1 }); G.rod([0, y, -r], [0, y + 0.92, -r], 0.011, DARKI, 4); }
  G.at(c.x, c.z, 0, 0); for (let i = 1; i < n - 1; i++) { const p = (k) => [Math.sin(A(k)) * r, (h * k) / n + 0.92, -Math.cos(A(k)) * r]; if ((h * i) / n + 0.92 < h) G.rod(p(i), p(i + 1), 0.024, BRASS, 6); }
  G.at(0, 0, 0, 0); K.solid(c.x, c.z, r * 1.5, r * 1.5, PI / 4, 1.4, { a: 0.7 });
}
// הפתח של המדרגות שיורדות: בור כהה, שלוש מדרגות ומעקה
function hatch(K, c, r, open) {
  const G = K.G; G.at(c.x, c.z, 0, 0); G.cyl(0, 0.0, 0, r, r, 0.014, BLACK, 24); G.cyl(0, 0, 0, 0.05, 0.05, 1.0, DARKI, 8); for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI, b = ((i + 1) / 24) * 2 * PI; G.rod([Math.sin(a) * r, 0.02, -Math.cos(a) * r], [Math.sin(b) * r, 0.02, -Math.cos(b) * r], 0.03, BRASS, 4); const w = Math.atan2(Math.sin(a - open), Math.cos(a - open)); if (Math.abs(w) > 0.62) { G.rod([Math.sin(a) * r, 0.95, -Math.cos(a) * r], [Math.sin(b) * r, 0.95, -Math.cos(b) * r], 0.022, BRASS, 5); if (i % 2 === 0) G.rod([Math.sin(a) * r, 0, -Math.cos(a) * r], [Math.sin(a) * r, 0.95, -Math.cos(a) * r], 0.013, DARKI, 4); } }
  for (let i = 0; i < 3; i++) { G.at(c.x, c.z, open + 0.35 - i * 0.42, 0); G.box(0, 0.015 - i * 0.002, -r * 0.55, 0.3, 0.012, r * 0.84, m('perf', ['#8b968f', '#59625d', '#30363a'][i])); } G.at(0, 0, 0, 0); K.solid(c.x, c.z, r * 1.45, r * 1.45, open, 1, { a: 0.4 });
}
let GLOW = []; // הזכוכיות הדולקות של הפנסים: נאספות כאן, ונבנות כחפץ אחד לקומה שמוצג רק אחרי ההדלקה
const lantern = (g, x, y, z, s = 1) => { const w = g.P(x, z); GLOW.push([w[0], g.oy + y + 0.036 * s, w[1], s]); g.cyl(x, y, z, 0.1 * s, 0.1 * s, 0.04 * s, BRASS, 10, { bottom: true }); g.cyl(x, y + 0.04 * s, z, 0.065 * s, 0.075 * s, 0.17 * s, m('flat', '#574b38', { gloss: 0.7 }), 10); g.cyl(x, y + 0.21 * s, z, 0.11 * s, 0.03 * s, 0.09 * s, BRASS, 10); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; g.rod([x + Math.cos(a) * 0.09 * s, y + 0.02, z + Math.sin(a) * 0.09 * s], [x + Math.cos(a) * 0.09 * s, y + 0.23 * s, z + Math.sin(a) * 0.09 * s], 0.006, DARKI, 3); } };
const glowProp = (K, id) => { const L = GLOW; GLOW = []; K.prop(id, [0, CZ, 0], (g) => { for (const [x, y, z, s] of L) g.cyl(x, y, z - CZ, 0.07 * s, 0.08 * s, 0.176 * s, m('flat', '#ffcf7a', { glow: 1, kind: KIND.flicker }), 10, { noTop: true }); }); };
// פנס יד: שוכב על משהו ומכוון אל נקודה (רק לפני ההדלקה). האלומה והכתם — torchLight
const TORCH = { torch0: { room: 'mech', at: [-3.88, 0.9, -5.35], to: [0.05, 1.62, -8.05], r: 1.35 }, torch1: { room: 'clock', at: [2.72, 0.93, -4.75], to: [0.35, 1.75, -7.12], r: 1.3 } };
const torchProp = (K, id) => { const t = TORCH[id], d = t.to.map((q, i) => q - t.at[i]), l = Math.hypot(...d), e = d.map((q) => q / l), P = (k) => e.map((q) => q * k); K.prop(id, [t.at[0], t.at[2], 0], (g) => { g.rod(P(-0.26), P(-0.04), 0.026, RED, 10); g.rod(P(-0.05), P(0.03), 0.045, DARKI, 12); g.ball(...P(0.03), 0.042, 0.042, 0.042, m('flat', '#fff6d8', { glow: 1 }), 10, 6); }, { y: t.at[1] }); };
const can = (g, x, y, z, mt, s = 1) => { g.cyl(x, y, z, 0.07 * s, 0.07 * s, 0.12 * s, mt, 10); g.cyl(x, y + 0.12 * s, z, 0.07 * s, 0.015 * s, 0.07 * s, mt, 10); g.rod([x, y + 0.18 * s, z], [x + 0.13 * s, y + 0.27 * s, z], 0.007, mt, 4); };
const hung = (list, range = 3) => list.map(([x, z, p]) => ({ x, z, w: 0.17, d: 0.17, power: p || 1, range, round: true, hide: true })); // רק האור; הפנסים עצמם — hangLamp / lantern
const hangLamp = (K, x, z, y, h) => { K.G.at(0, 0, 0, 0); K.G.rod([x, y + 0.38, z], [x, h, z], 0.009, DARKI, 4); lantern(K.G, x, y, z, 1.35); };

// ---------- הציורים והשלטים ----------
const carve = (text, k) => ({ text, bg: null, fg: '#2f271c', k });
const compass = (g, w, h) => { const c = w / 2; g.translate(c, h / 2); g.fillStyle = '#4a4338'; g.beginPath(); g.arc(0, 0, c * 0.99, 0, 7); g.fill(); g.strokeStyle = '#d0a052'; g.lineWidth = w * 0.018; for (const r of [0.94, 0.62]) { g.beginPath(); g.arc(0, 0, c * r, 0, 7); g.stroke(); } for (let i = 0; i < 16; i++) { g.save(); g.rotate((i * PI) / 8); const L = c * (i % 2 === 0 ? 0.9 : 0.42), b = c * 0.13; /* שמונה קרניים שוות: ארבע ארוכות נראו מרחוק כמו צלב */ g.fillStyle = i % 2 === 0 ? '#e0b25e' : '#9b8a6a'; g.beginPath(); g.moveTo(0, -L); g.lineTo(b, -b); g.lineTo(0, 0); g.fill(); g.fillStyle = i % 2 === 0 ? '#8f6a2a' : '#5f543f'; g.beginPath(); g.moveTo(0, -L); g.lineTo(-b, -b); g.lineTo(0, 0); g.fill(); g.restore(); } };
const paper = (g, w, h, c = '#f1e6cb') => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,80,30,.14)'; g.fillRect(0, h * 0.9, w, h * 0.1); g.lineCap = 'round'; };
const kidGear = (g, w, h) => { paper(g, w, h, '#fbf6e6'); g.strokeStyle = '#3a4a78'; g.lineWidth = w * 0.02; g.translate(w * 0.42, h * 0.5); const r = h * 0.28; g.beginPath(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * 2 * PI, q = r * (i % 4 < 2 ? 1.22 : 1); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.stroke(); g.beginPath(); g.arc(0, 0, r * 0.3, 0, 7); g.stroke(); g.fillStyle = '#e0483a'; g.beginPath(); g.arc(r * 1.9, -r * 0.7, r * 0.5, 0, 7); g.fill(); };
const kidTower = (g, w, h) => { paper(g, w, h, '#fbf6e6'); g.fillStyle = '#5fa8d8'; g.fillRect(0, h * 0.8, w, h * 0.2); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#e0483a' : '#ffffff'; g.fillRect(w * (0.36 + i * 0.012), h * (0.72 - i * 0.11), w * (0.28 - i * 0.024), h * 0.11); } g.strokeStyle = '#444'; g.lineWidth = 2; g.strokeRect(w * 0.4, h * 0.28, w * 0.2, h * 0.52); g.fillStyle = '#ffd23a'; g.beginPath(); g.moveTo(w * 0.5, h * 0.2); g.lineTo(w, h * 0.02); g.lineTo(w, h * 0.34); g.fill(); g.beginPath(); g.arc(w * 0.5, h * 0.2, h * 0.07, 0, 7); g.fill(); };
const kidShip = (g, w, h) => { paper(g, w, h, '#fbf6e6'); g.fillStyle = '#3a7fb8'; g.fillRect(0, h * 0.68, w, h * 0.32); g.fillStyle = '#8a4a2a'; g.beginPath(); g.moveTo(w * 0.2, h * 0.55); g.lineTo(w * 0.8, h * 0.55); g.lineTo(w * 0.68, h * 0.76); g.lineTo(w * 0.32, h * 0.76); g.fill(); g.fillStyle = '#e0a02a'; g.beginPath(); g.moveTo(w * 0.5, h * 0.1); g.lineTo(w * 0.76, h * 0.5); g.lineTo(w * 0.5, h * 0.5); g.fill(); g.fillStyle = '#444'; g.fillRect(w * 0.485, h * 0.08, w * 0.02, h * 0.48); };
const logPage = (g, w, h) => { paper(g, w, h); g.strokeStyle = '#8a7a5a'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke(); g.strokeStyle = '#3a3a4a'; for (let s = 0; s < 2; s++) for (let i = 0; i < 9; i++) { g.lineWidth = 2; g.beginPath(); const x = s * w * 0.5 + w * 0.05, L = w * (0.24 + ((i * 7 + s * 3) % 5) * 0.035); for (let q = 0; q <= 12; q++) g.lineTo(x + (L * q) / 12, h * (0.13 + i * 0.09) + Math.sin(q * 2.1 + i) * 2); g.stroke(); } };
// שומרי המגדלור לדורותיהם: תצלומים חומים ישנים
const keeper = (k, name) => (g, w, h) => { g.fillStyle = '#4a3622'; g.fillRect(0, 0, w, h); const q = g.createRadialGradient(w / 2, h * 0.4, 4, w / 2, h * 0.4, h * 0.6); q.addColorStop(0, '#d9c09a'); q.addColorStop(1, '#8f7450'); g.fillStyle = q; g.fillRect(w * 0.07, h * 0.05, w * 0.86, h * 0.74); g.fillStyle = '#3b2c1c'; g.beginPath(); g.ellipse(w / 2, h * 0.79, w * 0.36, h * 0.24, 0, PI, 0); g.fill(); g.fillStyle = '#c9a47a'; g.beginPath(); g.ellipse(w / 2, h * 0.38, w * 0.15, h * 0.15, 0, 0, 7); g.fill(); g.fillStyle = ['#efe6d4', '#5a4632', '#a89478', '#2f251a'][k]; g.beginPath(); g.ellipse(w / 2, h * (0.49 + (k % 2) * 0.02), w * 0.15, h * (0.1 + (k % 3) * 0.025), 0, 0, 7); g.fill(); g.fillStyle = '#c9a47a'; g.fillRect(w * 0.41, h * 0.33, w * 0.18, h * 0.08); g.fillStyle = '#241a10'; for (const s of [-1, 1]) { g.beginPath(); g.arc(w / 2 + s * w * 0.06, h * 0.37, w * 0.016, 0, 7); g.fill(); } g.fillRect(w * 0.32, h * 0.25, w * 0.36, h * 0.035); g.fillRect(w * 0.37, h * (0.17 + (k % 2) * 0.02), w * 0.26, h * 0.09); g.fillStyle = '#f3dfb4'; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${h * 0.095}px Rubik,"Arial Hebrew",Arial,sans-serif`; g.fillText(name, w / 2, h * 0.89, w * 0.86); };
const dial = (g, w, h, t, R) => { const c = w / 2, on = R && (R.mem.clock || (R.lh && R.lh.lit)), T = on ? R.tod() : 2.283; g.clearRect(0, 0, w, h); g.fillStyle = '#b98a34'; g.beginPath(); g.arc(c, c, c * 0.99, 0, 7); g.fill(); g.fillStyle = on ? '#fff3d2' : '#cfc3a4'; g.beginPath(); g.arc(c, c, c * 0.88, 0, 7); g.fill(); g.fillStyle = '#2b2118'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${w * 0.1}px Rubik,Arial,sans-serif`; for (let i = 1; i <= 12; i++) { const a = (i * PI) / 6; g.fillText(i, c + Math.sin(a) * c * 0.7, c - Math.cos(a) * c * 0.7); } for (let i = 0; i < 60; i++) { g.save(); g.translate(c, c); g.rotate((i * PI) / 30); g.fillRect(-1, -c * 0.86, i % 5 ? 1.5 : 4, c * 0.05); g.restore(); } for (const [a, L, W] of [[(T / 12) * 2 * PI, 0.45, 0.07], [(T % 1) * 2 * PI, 0.72, 0.045]]) { g.save(); g.translate(c, c); g.rotate(a); g.beginPath(); g.moveTo(-c * W, c * 0.12); g.lineTo(0, -c * L); g.lineTo(c * W, c * 0.12); g.fill(); g.restore(); } g.fillStyle = '#b98a34'; g.beginPath(); g.arc(c, c, c * 0.07, 0, 7); g.fill(); dim(g, w, h, R); };
const dim = (g, w, h, R) => { if (!R || !R.lh || R.lh.k > 0.5) return; g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(6,8,12,${R.U.uDay.value > 0.5 ? 0.45 : 0.68})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; }; // מסכים מצוירים — מעומעמים בחושך
const slotTag = (g, w, h, t, R) => { const on = R && R.lh && R.lh.gear; g.fillStyle = '#e2d3ac'; g.fillRect(0, 0, w, h); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = on ? '#1f5a3a' : '#8a2018'; g.font = `800 ${h * 0.36}px Rubik,"Arial Hebrew",Arial,sans-serif`; g.fillText(on ? 'הגלגל הראשי' : 'חסר: הגלגל הראשי', w / 2, h * 0.34, w * 0.92); g.fillStyle = '#3a2a1a'; g.font = `600 ${h * 0.24}px Rubik,"Arial Hebrew",Arial,sans-serif`; g.fillText(on ? 'חדש, 20 שיניים. לא לגעת!' : '20 שיניים, בקוטר 1.1 מטר', w / 2, h * 0.72, w * 0.92); dim(g, w, h, R); };
const nights = (g, w, h, t, R) => { const on = R && R.lh && R.lh.lit; g.fillStyle = '#22332f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c99a4a'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f0e6cc'; g.font = `700 ${h * 0.2}px Rubik,"Arial Hebrew",Arial,sans-serif`; g.fillText(on ? 'לילות עם אור' : 'לילות בלי אור', w / 2, h * 0.27); g.fillStyle = on ? '#ffd45a' : '#ffffff'; g.font = `800 ${h * 0.4}px Rubik,Arial,sans-serif`; g.fillText(on ? String(R.mem.nights || 1) : '36,524', w / 2, h * 0.63); dim(g, w, h, R); };

// ---------- המנגנון: מקומות (קומת הכניסה) ----------
const WX = -1.25; // המשקולת תלויה בצד, כדי לא להסתיר את השלט של המייסד
const M = { z: -8.28, big: { x: -0.5, y: 1.5, n: 40, r: 1.1 }, main: { x: 1.15, y: 1.5, n: 20, r: 0.55 }, pin: { x: 1.15, y: 2.325, n: 10, r: 0.275 }, crank: { n: 12, r: 0.33, th: PI + 0.2 }, cell: { x: -1.02, y: 1.72 } };
M.crank.x = M.big.x + Math.cos(M.crank.th) * 1.43; M.crank.y = M.big.y + Math.sin(M.crank.th) * 1.43;
// חדר השעון: הרכבת — כל גלגל נושק לקודם בכיוון th
const C = { z: -7.35, g: [{ n: 40, x: 1.15, y: 1.35, mt: IRON }, { n: 14, th: PI - 0.436, mt: BRASS }, { n: 32, th: PI + 0.611, mt: GREEN }, { n: 12, th: PI - 1.047, mt: COPPER }, { n: 24, th: 1.396, mt: BRASS }] };
C.g.forEach((q, i) => { q.r = q.n * 0.025; if (i) { const p = C.g[i - 1], d = p.r + q.r; q.x = p.x + Math.cos(q.th) * d; q.y = p.y + Math.sin(q.th) * d; } });
const LEV = { x: 2.55, z: -7.0 }, HW = 4.5, HC = 3.8, HL = 3.9;

const lensGlass = (g, on) => {
  const G1 = on ? m('flat', '#fff0b0', { glow: 1 }) : m('flat', '#bfe6dc', { gloss: 1, glow: 0.04 }), G2 = on ? m('flat', '#ffd873', { glow: 1 }) : m('flat', '#79b3ab', { gloss: 1 }), G3 = on ? m('flat', '#fffbe6', { glow: 1 }) : m('flat', '#f2fffa', { gloss: 1, glow: 0.08 }), ap = 0.95, w = ap * OCT;
  for (let k = 0; k < 8; k++) { const a = (k * PI) / 4; g.at(0, 0, a + PI, 0); g.quad([-w / 2, -0.55, ap - 0.05], [w / 2, -0.55, ap - 0.05], [w / 2, 0.55, ap - 0.05], [-w / 2, 0.55, ap - 0.05], [0, 0, 1], G2, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 16; j++) facet(g, 0.12 + i * 0.066, 0.18 + i * 0.066, (j / 16) * 2 * PI, ((j + 1) / 16) * 2 * PI, ap + 0.05 - i * 0.012, ap - 0.03, i % 2 ? G2 : G1); for (let j = 0; j < 16; j++) facet(g, 0, 0.115, (j / 16) * 2 * PI, ((j + 1) / 16) * 2 * PI, ap + 0.09, ap + 0.03, G3);
    for (const s of [-1, 1]) g.box(0, s * 0.475 - 0.04, ap - 0.02, w - 0.06, 0.08, 0.07, G1, { bottom: true, ao: 1 }); }
  g.at(0, 0, 0, 0); for (let i = 0; i < 6; i++) { const r = 1.0 - i * i * 0.013 - i * 0.035; g.cyl(0, 0.62 + i * 0.105, 0, r, r - 0.09, 0.08, i % 2 ? G2 : G1, 24, { noTop: true }); if (i < 3) g.cyl(0, -0.7 - i * 0.105, 0, r - 0.07, r, 0.08, i % 2 ? G2 : G1, 24, { noTop: true }); }
};
const lensFrame = (g) => { const r = 0.95 / Math.cos(PI / 8) + 0.01; for (let k = 0; k < 8; k++) { const a = ((k + 0.5) * PI) / 4, P = (q, y) => [Math.sin(a) * q, y, -Math.cos(a) * q]; g.rod(P(r, -0.62), P(r, 0.6), 0.028, BRASS, 6); g.rod(P(r, 0.6), P(0.82, 0.98), 0.022, BRASS, 5); g.rod(P(0.82, 0.98), P(0.4, 1.28), 0.022, BRASS, 5); g.rod(P(r, -0.62), P(0.86, -0.95), 0.022, BRASS, 5); }
  for (const [y, q, h] of [[0.565, r + 0.02, 0.05], [-0.615, r + 0.02, 0.05]]) { g.cyl(0, y, 0, q, q, h, BRASS, 8, { bottom: true }); } g.cyl(0, 1.24, 0, 0.5, 0.18, 0.16, BRASS, 16); g.ball(0, 1.48, 0, 0.09, 0.09, 0.09, BRASS, 10, 6); g.cyl(0, -1.03, 0, 1.0, 0.94, 0.09, BRASS, 24, { bottom: true }); for (let k = 0; k < 8; k++) { const a = k * PI / 4; g.box(Math.sin(a) * 0.98, -1.02, -Math.cos(a) * 0.98, 0.05, 0.06, 0.05, RED); } };

const PEOPLE = {
  keeper: { id: 'lh-keeper', height: 1.71, age: 74, build: { width: 1.05, belly: 0.4, shoulders: 1.0 }, skin: '#c08a66', hair: { style: 'short', color: '#e6e2d8' }, beard: { style: 'full', color: '#efece4' }, glasses: null, face: { jaw: 1.0, nose: 'big', cheeks: 0.6, wrinkles: 0.85 }, outfit: { top: 'shirt_sweater', shirt: '#e8dfc8', main: '#27496b', trousers: '#3b3a36', trim: '#c9a24a', shoes: '#2a1d14' }, accessories: ['kippah', 'scarf'], anim: { posture: 0.4, energy: 0.35, gesture: 'storyteller' } },
  boy: { id: 'lh-boy', height: 1.32, age: 10, build: { width: 0.92, belly: 0.05, shoulders: 0.9 }, skin: '#dcae8c', hair: { style: 'curly', color: '#5a3a24' }, beard: { style: 'none', color: '#5a3a24' }, glasses: { style: 'round', color: '#2a2a2a' }, face: { jaw: 0.9, nose: 'round', cheeks: 0.6, wrinkles: 0 }, outfit: { top: 'shirt_sweater', shirt: '#f1f0eb', main: '#c8792c', trousers: '#2f3540', trim: '#2e86c1', shoes: '#1c1512' }, accessories: ['kippah'], anim: { posture: 0.1, energy: 0.8, gesture: 'lively' } },
};

// הכלים של המגדלור — גם לקומות של "שומר האור" (rooms/keepernight.js)
const goldSwitch = (R) => { const k = R.api('city').keeper; return !!R.lh.lit && !!k && !!k() && k().canGold(); };
export const LH = { octagon, face, spiral, hatch, gear, ring, bar, rodz, lantern, hangLamp, hung, can, torchProp, glowProp, glows: () => GLOW.length, mesh, C, M, CZ, OCT, IRON, DARKI, BRASS, NEWB, COPPER, GREEN, RED, WOOD, WOODD, STONED, BLACK, ROPE, WHITE, FIRE, WINDOW };
export default {
  id: 'lighthouse', style: 'wood',
  storeys: [
    { id: 'mech', name: 'חדר המכונה', y: 0, h: 4.3, horizon: 10, rooms: [{ id: 'mech', name: 'חדר המכונה', r: [-HW, -9, HW, 0], light: 0.66, floor: m('stone', '#7d776a', { gloss: 0.25, scale: 1.3 }), wall: m('stone', '#a89a80'), dado: null, base: STONED, ceil: m('wood', '#6b4a2e'), lamps: hung([[-0.2, -7.9, 1.9], [0.6, -7.2, 1.1], [2.4, -6.6, 1.2], [-2.5, -6.2, 1.1], [-3.5, -4.6, 1.1], [2.4, -2.2, 1.3], [0, -2.4, 0.7]], 3.1), frameDark: true, windows: [{ side: 'w', a: 3.7, b: 4.3, y0: 1.5, y1: 2.9 }, { side: 'e', a: 3.85, b: 5.15, y0: 1.35, y1: 3.0 }] }], doors: [{ at: [0, 0], w: 1.25, h: 2.2, kind: 'open', frame: true /* הדלת הכבדה עומדת פתוחה, צמודה לקיר */, frameColor: '#4a3220' }] },
    { id: 'clock', name: 'חדר השעון', y: 22, h: 4, horizon: 10, rooms: [{ id: 'clock', name: 'חדר השעון', r: [-HC, CZ - HC, HC, CZ + HC], light: 0.62, floor: m('wood', '#7d5a38'), wall: m('brick', '#d8c9ac'), dado: null, base: m('veneer', '#33524a'), ceil: m('slats', '#6a4a30'), lamps: hung([[0, -6.9, 1.7], [1.6, -5.9, 1.1], [-1.9, -5.9, 1.1], [-2.2, -4.2, 1], [0.6, -2.4, 1]], 2.9), frameDark: true, windows: [{ side: 'e', a: 3.45, b: 4.15, y0: 1.2, y1: 2.8 }] }], doors: [] },
    { id: 'lamp', name: 'חדר הפנס', y: 28.4, h: 4.5, horizon: 10, rooms: [{ id: 'lamp', name: 'חדר הפנס', r: [-HL, CZ - HL, HL, CZ + HL], light: 0.66, sky: true, floor: m('perf', '#a08a5e', { gloss: 0.5 }), ceil: null, base: null, noWall: ['n', 's', 'w', 'e'], lamps: [[0, -7.2, 0.9], [2.7, -4.5, 0.9], [-2.7, -4.5, 0.9], [0, -1.8, 0.9]].map(([x, z, power]) => ({ x, z, w: 0.3, d: 0.3, power, range: 2.6, round: true, hide: true })) }], doors: [] },
  ],
  furnish: {
    mech(K) {
      const G = K.G, S = (o) => K.sign(o);
      GLOW = []; octagon(K, HW, 4.3, { wall: m('stone', '#a89a80'), pier: m('stone', '#8b7e68'), cornice: STONED, beam: WOODD });
      S({ flat: true, x: 0, z: CZ, y: 0, w: 2.7, h: 2.7, yaw: 0, px: 384, draw: (g, w, h) => { g.beginPath(); g.arc(w / 2, h / 2, w * 0.497, 0, 7); g.clip(); compass(g, w, h); } });
      // הלוח שעליו יושב המנגנון, המסגרת, הסרנים והתא
      K.put([-0.15, -8.86, 0], 0, 0, 0, (g) => { const pl = m('metal', '#3f7468', { gloss: 0.35 }); g.box(0, 0.2, 0, 3.4, 2.75, 0.1, pl, { ao: 0.95 }); for (const s of [-1, 1]) g.box(s * 1.72, 0, 0.03, 0.12, 3.1, 0.2, IRON); g.box(0, 2.95, 0.03, 3.56, 0.14, 0.22, IRON, { bottom: true }); g.box(0, 0, 0.08, 3.56, 0.22, 0.34, IRON); for (let i = 0; i < 9; i++) for (const y of [0.32, 2.82]) g.ball(-1.56 + i * 0.39, y, 0.06, 0.028, 0.028, 0.02, BRASS, 6, 4); });
      G.at(0, 0, 0, 0); rodz(G, M.big.x, M.big.y, -8.85, M.z + 0.22, 0.07, IRON); rodz(G, M.main.x, M.main.y, -8.85, M.z + 0.2, 0.05, BRASS); rodz(G, M.crank.x, M.crank.y, -8.85, M.z + 0.3, 0.04, IRON);
      ring(G, 0.05, 0.15, -8.82, -8.7, 16, BRASS, M.main.x, M.main.y); ring(G, M.main.r * 0.9, M.main.r * 0.93, -8.82, -8.795, 40, m('metal', '#8d7a4a', { gloss: 0.4 }), M.main.x, M.main.y); // המקום הריק: סימון עגול על הלוח
      { const { x, y } = M.cell, z = -8.8; G.box(x, y - 0.17, z + 0.01, 0.36, 0.34, 0.02, BLACK, { ao: 1 }); for (const s of [-1, 1]) { G.box(x + s * 0.195, y - 0.21, z + 0.07, 0.04, 0.42, 0.16, BRASS, { bottom: true, ao: 1 }); G.box(x, s > 0 ? y + 0.17 : y - 0.21, z + 0.07, 0.36, 0.04, 0.16, BRASS, { bottom: true, ao: 1 }); } G.rod([x - 0.17, y + 0.16, z + 0.06], [x - 0.03, y + 0.02, z + 0.03], 0.002, WHITE, 3); G.rod([x - 0.17, y + 0.03, z + 0.06], [x - 0.04, y + 0.14, z + 0.03], 0.002, WHITE, 3); }
      K.solid(-0.2, -8.55, 3.7, 0.85, 0, 1.3, { a: 0.55 });
      K.screen({ id: 'gearTag', x: M.main.x - 0.06, z: -8.75, y: 0.5, w: 0.86, h: 0.32, yaw: PI, px: 256, fps: 0.4, draw: slotTag });
      S({ text: 'בנה אליקים בן־ארי, מייסד העיר\nהאור הזה — לכולם', x: -0.15, z: -8.87, y: 3.2, w: 2.5, h: 0.52, yaw: PI, bg: '#5a4326', fg: '#f0d190', frame: '#c99a4a' });
      K.prop('gearBig', [M.big.x, M.z, 0], (g) => gear(g, { n: 40, r: 1.1, t: 0.13, mt: IRON, rimMt: BRASS, hubMt: BRASS, spokes: 5, ri: 0.9 }), { y: M.big.y });
      K.prop('gearMain', [M.main.x, M.z, 0], (g) => gear(g, { n: 20, r: 0.55, t: 0.15, mt: NEWB, rimMt: BRASS, spokes: 4 }), { y: M.main.y });
      K.prop('gearPin', [M.pin.x, M.z, 0], (g) => { gear(g, { n: 10, r: 0.275, t: 0.16, mt: COPPER, ri: 0.14, hub: 0.13 }); rodz(g, 0, 0, -0.42, 0.1, 0.04, IRON); for (let i = 0; i < 10; i++) bar(g, (i * PI) / 5, 0.05, 0.13, 0.03, 0.05, -0.3, -0.24, BRASS); }, { y: M.pin.y });
      K.prop('crank', [M.crank.x, M.z, 0], (g) => { gear(g, { n: 12, r: 0.33, t: 0.14, mt: IRON, spokes: 4 }); ring(g, 0.27, 0.32, 0.2, 0.25, 24, RED); for (let i = 0; i < 4; i++) bar(g, (i * PI) / 2 + 0.4, 0, 0.29, 0.05, 0.035, 0.21, 0.24, DARKI); ring(g, 0, 0.07, 0.05, 0.27, 10, BRASS); rodz(g, 0.29, 0, 0.24, 0.42, 0.024, WOOD); g.ball(0.29, 0, 0.42, 0.03, 0.03, 0.02, WOOD, 8, 5); }, { y: M.crank.y });
      K.prop('cellLid', [M.cell.x - 0.175, -8.64, 0], (g) => { g.box(0.175, -0.17, 0, 0.35, 0.34, 0.022, m('metal', '#a87a34', { gloss: 0.7 }), { bottom: true, ao: 1 }); ring(g, 0.05, 0.075, 0.011, 0.018, 14, NEWB, 0.175, 0.02); g.ball(0.3, 0, 0.022, 0.02, 0.02, 0.016, RED, 8, 5); for (const y of [-0.12, 0.12]) g.rod([0, y - 0.03, 0.012], [0, y + 0.03, 0.012], 0.013, IRON, 5); }, { y: M.cell.y });
      K.prop('shaft', [M.pin.x, M.z - 0.27, 0], (g) => { g.box(0, 0.2, 0, 0.075, 1.8, 0.075, m('metal', '#a9aca6', { gloss: 0.8 }), { ao: 1 }); g.cyl(0, 0.1, 0, 0.15, 0.06, 0.12, BRASS, 10); for (const y of [0.55, 1.15]) g.cyl(0, y, 0, 0.08, 0.08, 0.05, BRASS, 6); g.box(0.05, 0.3, 0, 0.03, 0.2, 0.03, RED, { ao: 1 }); }, { y: M.pin.y });
      // המשקולת: תוף על הסרן, שרשרת לתקרה ולמרכז המגדל
      G.at(0, 0, 0, 0); ring(G, 0.05, 0.17, M.z + 0.1, M.z + 0.24, 16, WOOD, M.big.x, M.big.y); const ch = m('metal', '#8f8a7c', { gloss: 0.5 }); G.rod([M.big.x + 0.17, M.big.y, M.z + 0.17], [M.big.x + 0.17, 4.0, M.z + 0.17], 0.014, ch, 4); G.rod([M.big.x + 0.17, 4.0, M.z + 0.17], [WX, 3.98, CZ - 0.12], 0.014, ch, 4); for (const [x, z] of [[M.big.x + 0.17, M.z + 0.17], [WX, CZ - 0.06]]) { G.box(x, 3.94, z, 0.07, 0.36, 0.2, IRON, { bottom: true }); }
      K.prop('weight', [WX, CZ, 0], (g) => { g.rod([0, 0.42, 0], [0, 2.6, 0], 0.014, ch, 4); for (let i = 0; i < 9; i++) g.ball(0, 0.5 + i * 0.1, 0, 0.028, 0.04, 0.018, ch, 6, 4); g.cyl(0, 0, 0, 0.17, 0.17, 0.36, IRON, 16, { bottom: true }); g.cyl(0, 0.36, 0, 0.17, 0.05, 0.08, IRON, 16); for (const y of [0.05, 0.27]) g.cyl(0, y, 0, 0.178, 0.178, 0.035, BRASS, 16); }, { y: 2.85 });
      for (const x of [-1.72, 1.42]) { G.at(0, 0, 0, 0); G.box(x, 3.18, -8.8, 0.05, 0.05, 0.26, BRASS, { bottom: true }); lantern(G, x, 3.22, -8.7, 1.5); }
      for (const [x, z] of [[1.75, -5.2], [-2.35, -5.7], [1.45, -1.7]]) hangLamp(K, x, z, 2.75, 4.1);
      // הידית האדומה
      K.put([LEV.x, LEV.z, 0], 0.6, 0.55, 1.2, (g) => { g.box(0, 0, 0, 0.66, 0.1, 0.62, IRON, { bev: 0.03 }); for (const s of [-1, 1]) { g.box(s * 0.15, 0.1, 0, 0.06, 0.55, 0.34, DARKI, { bev: 0.02 }); for (let i = 0; i < 9; i++) { const a = -0.62 + i * 0.22, b = a + 0.22; g.rod([s * 0.15, 0.55 + Math.cos(a) * 0.36, Math.sin(a) * 0.36], [s * 0.15, 0.55 + Math.cos(b) * 0.36, Math.sin(b) * 0.36], 0.02, BRASS, 5); } } g.rod([-0.2, 0.55, 0], [0.2, 0.55, 0], 0.035, BRASS, 8); g.rod([0.24, 0.05, -0.1], [0.24, 0.05, -1.2], 0.03, COPPER, 6); });
      K.prop('lever', [LEV.x, LEV.z, 0], (g) => { g.box(0, -0.06, 0, 0.09, 0.95, 0.055, IRON, { ao: 1 }); g.cyl(0, 0.78, 0, 0.045, 0.045, 0.42, RED, 12); g.ball(0, 1.24, 0, 0.085, 0.085, 0.085, RED, 14, 9); g.cyl(0, 0.75, 0, 0.06, 0.06, 0.04, BRASS, 12, { bottom: true }); g.cyl(0, -0.06, 0, 0.08, 0.08, 0.12, IRON, 10); }, { y: 0.55 });
      { const p = face(HW, 45, 0.02), a = K.pt(p, 0, -0.02); S({ text: 'הידית הראשית\nלא מושכים סתם בשביל הכיף', x: a.x, z: a.z, y: 2.45, w: 1.7, h: 0.5, yaw: p.yaw, bg: '#8a1f18', fg: '#fff0d0', frame: '#f0c878' }); }
      K.put(face(HW, 45, 0.1), 0, 0, 0, (g) => { const b = (x, y, r) => { for (let i = 0; i < 20; i++) { const a0 = (i / 20) * 2 * PI, a1 = ((i + 1) / 20) * 2 * PI; g.rod([x + Math.cos(a0) * r, y + Math.sin(a0) * r, 0], [x + Math.cos(a1) * r, y + Math.sin(a1) * r, 0], 0.065, Math.floor(i / 2.5) % 2 ? RED : WHITE, 8); } }; b(-0.95, 1.65, 0.3); for (let k = 0; k < 5; k++) for (let i = 0; i < 14; i++) { const a0 = (i / 14) * 2 * PI, a1 = ((i + 1) / 14) * 2 * PI, r = 0.2 + k * 0.014; g.rod([1.0 + Math.cos(a0) * r, 1.6 + Math.sin(a0) * r * 1.3, -k * 0.022], [1.0 + Math.cos(a1) * r, 1.6 + Math.sin(a1) * r * 1.3, -k * 0.022], 0.018, ROPE, 4); } g.rod([1.0, 1.9, 0.08], [1.0, 1.9, -0.14], 0.02, IRON, 5); });
      // המנוע הישן
      K.put(face(HW, 315, 0.5), 1.7, 0.8, 1.15, (g) => { const gr = m('metal', '#4d6b4f', { gloss: 0.4 }); g.box(0, 0, 0, 1.7, 0.22, 0.74, m('concrete', '#8b867a')); g.box(-0.25, 0.22, 0.05, 0.95, 0.34, 0.5, gr, { bev: 0.04 }); g.cyl(-0.45, 0.56, 0.05, 0.19, 0.17, 0.46, gr, 14); for (let i = 0; i < 6; i++) g.cyl(-0.45, 0.6 + i * 0.065, 0.05, 0.235, 0.235, 0.022, IRON, 14, { bottom: true }); g.cyl(-0.45, 1.02, 0.05, 0.12, 0.05, 0.12, BRASS, 12); g.rod([-0.45, 1.05, 0.05], [-0.45, 1.6, 0.25], 0.045, COPPER, 8); g.rod([-0.45, 1.6, 0.25], [-0.45, 3.4, 0.3], 0.05, COPPER, 8); g.rod([-0.45, 3.37, 0.28], [-0.45, 3.37, 0.6], 0.06, BRASS, 8); g.cyl(0.02, 0.56, 0.1, 0.13, 0.13, 0.36, RED, 12); g.rod([0.02, 0.9, 0.1], [-0.4, 0.95, 0.05], 0.015, BRASS, 5); g.box(0.58, 0.22, 0.12, 0.42, 0.42, 0.42, DARKI, { bev: 0.04 }); ring(g, 0, 0.1, -0.1, -0.09, 14, WHITE, 0, 0); rodz(g, 0.55, 0.62, -0.32, 0.3, 0.04, IRON); can(g, 0.78, 0.0, -0.55, COPPER, 1.2); });
      { const p = K.pt(face(HW, 315, 0.5), 0.55, -0.36); K.prop('fly', [p.x, p.z, p.yaw + PI], (g) => { ring(g, 0.36, 0.46, -0.05, 0.05, 28, RED); for (let i = 0; i < 6; i++) bar(g, (i * PI) / 3, 0.04, 0.37, 0.07, 0.05, -0.025, 0.025, IRON); ring(g, 0, 0.09, -0.06, 0.09, 12, BRASS); g.box(0.41, -0.03, 0.055, 0.06, 0.06, 0.02, NEWB, { ao: 1 }); }, { y: 0.62 }); }
      // פינת השומר: שולחן, יומן, מיטה, תנור, מעילים
      const dk = K.desk({ x: -4.05, z: -4.85, yaw: -PI / 2 }, { w: 1.5, d: 0.72, pc: false, papers: false, color: '#7a5230', chair: null });
      K.chair(K.pt(dk, 0, 0.62), { kind: 'wood', color: '#6a4426' });
      K.put(dk, 0, 0, 0, (g) => { g.box(0, 0.76, 0.06, 0.62, 0.045, 0.42, m('leather', '#6b2a1e')); lantern(g, 0.6, 0.76, 0.2, 1.05); g.box(0.5, 0.76, -0.17, 0.26, 0.09, 0.2, m('books', '#ffffff')); g.cyl(-0.52, 0.76, -0.1, 0.045, 0.05, 0.1, m('flat', '#e8e0cc'), 10); g.rod([-0.42, 0.77, 0.12], [-0.36, 0.77, 0.26], 0.008, WHITE, 4); g.box(-0.6, 0.76, 0.18, 0.2, 0.08, 0.26, m('books', '#ffffff')); });
      { const p = K.pt(dk, 0, 0.06); S({ flat: true, x: p.x, z: p.z, y: 0.798, w: 0.58, h: 0.38, yaw: dk.yaw, px: 256, draw: logPage }); K.prop('page', [p.x, p.z, dk.yaw], (g) => { g.quad([0, 0, 0.18], [0.27, 0, 0.18], [0.27, 0, -0.18], [0, 0, -0.18], [0, 1, 0], m('flat', '#f4ead2'), [[0, 0], [1, 0], [1, 1], [0, 1]]); g.quad([0, -0.001, -0.18], [0.27, -0.001, -0.18], [0.27, -0.001, 0.18], [0, -0.001, 0.18], [0, -1, 0], m('flat', '#e6d9b8'), [[0, 0], [1, 0], [1, 1], [0, 1]]); }, { y: 0.822 }); }
      S({ x: -4.4, z: -6.05, y: 1.5, w: 0.62, h: 0.8, yaw: PI / 2, px: 200, draw: keeper(0, 'השומר הראשון') });
      K.put([3.93, -4.55, 0], 0.95, 2.05, 0.6, (g) => { const w = WOODD; for (const x of [-0.42, 0.42]) for (const z of [-0.96, 0.96]) g.box(x, 0, z, 0.08, z > 0 ? 0.95 : 0.68, 0.08, w); for (const s of [-1, 1]) g.box(s * 0.42, 0.24, 0, 0.05, 0.16, 1.9, w, { bottom: true }); g.box(0, 0.5, 0.96, 0.8, 0.38, 0.045, w, { bottom: true }); g.box(0, 0.34, -0.96, 0.8, 0.26, 0.045, w, { bottom: true }); g.box(0, 0.36, 0, 0.82, 0.14, 1.86, m('fabric', '#e6dcc4'), { bev: 0.04 }); g.box(0, 0.42, -0.28, 0.88, 0.11, 1.26, m('fabric', '#8a3326'), { bev: 0.04 }); for (const z of [-0.7, -0.35, 0]) g.box(0, 0.525, z, 0.885, 0.01, 0.07, m('fabric', '#d9a640')); g.box(0, 0.5, 0.66, 0.6, 0.13, 0.36, m('fabric', '#f0ead8'), { bev: 0.06 }); g.box(-0.06, 0, -1.28, 0.7, 0.4, 0.42, WOOD, { bev: 0.02 }); g.box(-0.06, 0.29, -1.28, 0.72, 0.03, 0.44, BRASS); });
      for (const [k, z, t] of [[1, -3.2, 'רב גלגל'], [2, -5.85, 'שומר הסערות']]) S({ x: 4.4, z, y: 1.55, w: 0.56, h: 0.72, yaw: -PI / 2, px: 190, draw: keeper(k, t) });
      K.put(face(HW, 135, 0.55, 0.35), 0.72, 0.62, 0.9, (g) => { const b = m('metal', '#33302d', { gloss: 0.3 }); for (const x of [-0.24, 0.24]) for (const z of [-0.2, 0.2]) g.cyl(x, 0, z, 0.03, 0.03, 0.16, b, 6); g.box(0, 0.16, 0, 0.62, 0.56, 0.52, b, { bev: 0.04, bottom: true }); g.box(0, 0.72, 0, 0.72, 0.045, 0.6, IRON, { bev: 0.015, bottom: true }); g.box(0, 0.26, -0.265, 0.34, 0.28, 0.02, IRON, { ao: 1 }); g.box(0, 0.3, -0.278, 0.25, 0.18, 0.01, BLACK, { ao: 1 }); for (let i = 0; i < 4; i++) g.box(-0.09 + i * 0.06, 0.29, -0.288, 0.012, 0.2, 0.01, b, { ao: 1 }); g.rod([0, 0.75, 0.16], [0, 3.6, 0.16], 0.075, b, 10); g.rod([0, 3.6, 0.16], [0, 3.6, 0.6], 0.075, b, 10); g.cyl(-0.15, 0.765, -0.08, 0.12, 0.1, 0.15, m('flat', '#2f6f8a', { gloss: 0.8 }), 14); g.cyl(-0.15, 0.915, -0.08, 0.06, 0.02, 0.03, BRASS, 8); g.rod([-0.05, 0.83, -0.12], [0.05, 0.9, -0.16], 0.016, m('flat', '#2f6f8a'), 5); g.cyl(0.26, 0.765, 0.12, 0.05, 0.05, 0.26, m('metal', '#4f8a5a', { gloss: 0.6 }), 12); g.cyl(0.26, 1.025, 0.12, 0.045, 0.045, 0.07, m('flat', '#e8e0cc'), 12); });
      K.put(face(HW, 135, 0.3, -0.85), 0.7, 0.42, 0.5, (g) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) g.rod([-0.24 + i * 0.16 + j * 0.08, 0.08 + j * 0.14, -0.2], [-0.24 + i * 0.16 + j * 0.08, 0.08 + j * 0.14, 0.2], 0.075, m('wood', ['#8a5c34', '#6b4526', '#a3713f'][(i + j) % 3]), 7); });
      { const p = K.pt(face(HW, 135, 0.55, 0.35), 0, -0.285); K.prop('fire', [p.x, p.z, p.yaw], (g) => g.box(0, 0.3, 0, 0.25, 0.18, 0.004, FIRE, { ao: 1 })); }
      { const p = K.pt(face(HW, 135, 0.55, 0.35), 0.17, -0.02); K.prop('cup', [p.x, p.z, 0], (g) => { g.cyl(0, 0, 0, 0.045, 0.05, 0.09, WHITE, 12, { top: m('flat', '#8a4a1a', { gloss: 0.8 }) }); g.rod([0.05, 0.02, 0], [0.08, 0.05, 0], 0.008, WHITE, 4); }, { y: 0.765 }); }
      K.put({ x: 1.28, z: -0.14, yaw: 0 }, 0, 0, 0, (g) => { g.box(0, 1.82, 0, 1.0, 0.09, 0.05, WOODD, { bottom: true }); const cs = ['#e2b01f', '#2d6b78', '#e2b01f']; for (let i = 0; i < 3; i++) { const x = -0.33 + i * 0.33, c = m('leather', cs[i], { gloss: 0.5 }); g.rod([x, 1.86, 0], [x, 1.88, -0.1], 0.014, BRASS, 5); g.cyl(x, 0.78 + (i === 1 ? 0.18 : 0), -0.12, 0.17, 0.09, 0.92 - (i === 1 ? 0.18 : 0), c, 10); g.ball(x, 1.72, -0.12, 0.1, 0.12, 0.09, c, 10, 6); for (const s of [-1, 1]) g.rod([x + s * 0.08, 1.58, -0.14], [x + s * 0.15, 1.05, -0.18], 0.045, c, 7); } for (const x of [-0.3, 0.02, 0.34]) for (const s of [-0.065, 0.065]) { g.box(x + s, 0, -0.13, 0.1, 0.32, 0.12, m('leather', '#1f2a26', { gloss: 0.5 }), { bev: 0.02 }); g.box(x + s, 0, -0.2, 0.1, 0.09, 0.2, m('leather', '#1f2a26', { gloss: 0.5 }), { bev: 0.03 }); } });
      // המדרגות, הציורים של נתי והפינה שלו
      spiral(K, face(HW, 225, 1.02), 4.3, { a0: 1.0 });
      K.put([-1.3, -0.16, 0], 0, 0, 0, (g) => { g.box(0, 0.02, 0, 1.2, 2.14, 0.07, m('slats', '#7a5230', { scale: 1.4 }), { ao: 0.95 }); for (const y of [0.35, 1.02, 1.9]) g.box(0, y, -0.04, 1.2, 0.08, 0.02, IRON, { bottom: true, ao: 1 }); ring(g, 0.05, 0.07, -0.06, -0.04, 12, BRASS, -0.48, 1.0); });
      [[kidTower, -1.56, 1.45], [kidShip, -1.06, 1.5], [kidGear, -1.3, 1.08]].forEach(([draw, x, y], i) => S({ x, z: -0.215, y, w: 0.42, h: 0.34, yaw: 0, px: 170, key: 'kid' + i, draw }));
      K.chair([1.55, -3.55, -0.5], { kind: 'stool', tex: 'veneer', color: '#8a5c34' }); K.put([1.22, -4.18, -0.5], 0.5, 0.42, 0.5, (g) => { g.box(0, 0, 0, 0.5, 0.5, 0.42, WOOD, { bev: 0.015 }); for (const y of [0.08, 0.36]) g.box(0, y, 0, 0.52, 0.05, 0.44, WOODD); ['#d3261c', '#2e86c1', '#e2b01f'].forEach((c, i) => g.rod([0.12 + i * 0.035, 0.51, -0.05], [0.16 + i * 0.03, 0.51, 0.12], 0.007, m('flat', c), 4)); });
      torchProp(K, 'torch0'); glowProp(K, 'glow0');
      { const p = K.pt([1.22, -4.18, -0.5], -0.08, 0); S({ flat: true, x: p.x, z: p.z, y: 0.49, w: 0.3, h: 0.24, yaw: -0.5, px: 170, key: 'kid2', draw: kidGear }); }
    },
    clock(K) {
      const G = K.G, S = (o) => K.sign(o), w = m('brick', '#d8c9ac'); octagon(K, HC, 4, { wall: w, base: m('veneer', '#33524a'), pier: m('veneer', '#33524a'), pw: 0.22, cornice: m('veneer', '#33524a'), beam: WOODD });
      // המסגרת של המנגנון: שני עמודי ברזל, קורות, וסרן לכל גלגל
      K.put([-0.1, -7.72, 0], 0, 0, 0, (g) => { for (const x of [-1.95, 1.95]) { g.box(x, 0, 0, 0.14, 3.75, 0.18, DARKI); g.box(x, 0, 0.1, 0.36, 0.1, 0.6, IRON, { bev: 0.03 }); } for (const y of [0.35, 1.3, 2.2, 3.06]) g.box(0, y, 0, 3.9, 0.09, 0.1, m('metal', '#23403b', { gloss: 0.4 }), { bottom: true, ao: 1 }); g.box(0, 3.66, 0, 4.04, 0.12, 0.2, IRON, { bottom: true }); });
      for (const q of C.g) { G.at(0, 0, 0, 0); rodz(G, q.x, q.y, -7.8, C.z + 0.14, 0.035 + q.r * 0.02, BRASS); G.box(q.x, q.y - 0.09, -7.68, 0.24, 0.18, 0.12, IRON, { bottom: true, ao: 1 }); }
      K.solid(0, -7.65, 4.6, 0.95, 0, 1.3, { a: 0.5 });
      C.g.forEach((q, i) => K.prop('c' + i, [q.x, C.z, 0], (g) => gear(g, { n: q.n, r: q.r, t: 0.1, mt: q.mt, rimMt: i % 2 ? undefined : BRASS, spokes: q.n > 30 ? 6 : q.n > 20 ? 5 : 4, hubMt: BRASS }), { y: q.y }));
      K.prop('shaftC', [C.g[0].x, C.z - 0.24, 0], (g) => { g.box(0, 0, 0, 0.075, 1.25, 0.075, m('metal', '#a9aca6', { gloss: 0.8 }), { ao: 1 }); g.cyl(0, 1.2, 0, 0.05, 0.13, 0.1, BRASS, 10, { bottom: true }); g.cyl(0, 0.3, 0, 0.08, 0.08, 0.05, BRASS, 6); }, { y: 0 });
      K.prop('shaftL', [C.g[4].x, C.z - 0.24, 0], (g) => { g.box(0, 0.06, 0, 0.075, 1, 0.075, m('metal', '#a9aca6', { gloss: 0.8 }), { ao: 1 }); g.cyl(0, 0.05, 0, 0.13, 0.05, 0.1, BRASS, 10, { bottom: true }); g.cyl(0, 0.45, 0, 0.08, 0.08, 0.05, BRASS, 6); }, { y: C.g[4].y });
      K.put([-0.05, -6.75, 0], 0.4, 0.3, 1.0, (g) => { g.box(0, 0, 0, 0.36, 0.06, 0.32, IRON, { bev: 0.02 }); g.box(0, 0.06, 0, 0.1, 0.8, 0.12, DARKI); g.rod([0, 0.86, 0.14], [0, 0.86, -0.42], 0.028, BRASS, 6); });
      K.prop('crankC', [-0.05, -6.58, 0], (g) => { ring(g, 0.2, 0.25, 0, 0.045, 24, RED); for (let i = 0; i < 4; i++) bar(g, (i * PI) / 2 + 0.4, 0, 0.21, 0.045, 0.03, 0.01, 0.035, DARKI); ring(g, 0, 0.055, -0.03, 0.07, 10, BRASS); rodz(g, 0.22, 0, 0.04, 0.2, 0.021, WOOD); }, { y: 0.86 });
      S({ text: 'כמה שיניים? 40 · 14 · 32 · 12 · 24\nקטן מסתובב מהר, גדול מסתובב לאט', x: 0.2, z: -7.6, y: 3.24, w: 2.1, h: 0.36, yaw: PI, bg: '#efe3c2', fg: '#3a2a1a', frame: '#8a5c34' });
      for (const [x, z] of [[1.5, -5.6], [-1.6, -5.2], [-0.35, -2.5]]) hangLamp(K, x, z, 2.6, 3.85);
      // השעון הגדול
      { const p = K.wall('w', HC, 0.06), c = p; K.put(p, 0, 0, 0, (g) => { g.box(0, 1.15, 0.02, 1.9, 1.9, 0.08, m('veneer', '#33524a'), { bottom: true, bev: 0.03 }); for (const s of [-1, 1]) for (const y of [1.28, 2.92]) g.ball(s * 0.82, y, -0.03, 0.035, 0.035, 0.02, BRASS, 8, 5); }); K.screen({ id: 'dial', x: c.x + 0.05, z: c.z, y: 1.25, w: 1.7, h: 1.7, yaw: p.yaw, px: 320, fps: 0.5, round: true, draw: dial }); }
      { const p = face(HC, 45, 0.42); const b = K.put(p, 2.2, 0.7, 0.9, (g) => { g.box(0, 0.84, 0, 2.2, 0.07, 0.7, WOOD, { bev: 0.015, bottom: true }); for (const s of [-1, 1]) for (const z of [-0.28, 0.28]) g.box(s * 1.0, 0, z, 0.1, 0.84, 0.1, WOODD); g.box(0, 0.2, 0, 2.0, 0.05, 0.6, WOODD, { bottom: true }); g.box(-0.55, 0.25, 0.05, 0.6, 0.3, 0.4, RED, { bev: 0.03 }); g.box(0.45, 0.25, 0.05, 0.5, 0.36, 0.4, m('drawers', '#8a6a44', { scale: 0.4 })); can(g, 0.35, 0.91, 0.12, BRASS, 1.1); g.box(-0.1, 0.91, -0.05, 0.05, 0.03, 0.34, IRON); g.box(-0.1, 0.91, -0.24, 0.13, 0.035, 0.08, IRON); g.box(0.85, 0.91, 0, 0.16, 0.18, 0.22, m('metal', '#3f6a8a', { gloss: 0.4 }), { bev: 0.02 }); lantern(g, -0.9, 0.91, 0.12, 1.1); g.box(-0.5, 0.91, 0.05, 0.3, 0.02, 0.24, WHITE);
        g.box(0, 1.3, 0.34, 1.9, 0.75, 0.04, m('perf', '#8a6a44'), { bottom: true, ao: 1 }); for (let i = 0; i < 6; i++) { const x = -0.75 + i * 0.3, h = 0.28 + (i % 3) * 0.08; g.box(x, 1.95 - h, 0.29, 0.04, h, 0.02, i % 2 ? IRON : WOODD, { ao: 1, bottom: true }); g.box(x, 1.95 - h - 0.05, 0.29, 0.1, 0.07, 0.03, i % 2 ? BRASS : IRON, { ao: 1, bottom: true }); } }); K.prop('oil', [b.at(0.62, -0.08).x, b.at(0.62, -0.08).z, 0.6], (g) => can(g, 0, 0, 0, NEWB, 1.3), { y: 0.91 }); }
      // פעמון הערפל
      K.put([-1.0, -1.12, 0], 0.5, 0.5, 1.2, (g) => { g.box(0, 1.9, 0.12, 0.1, 0.12, 0.6, WOODD, { bottom: true }); g.box(0, 1.35, 0.38, 0.14, 0.7, 0.06, WOODD, { bottom: true }); g.rod([0, 1.45, 0.36], [0, 1.9, -0.05], 0.03, IRON, 6); });
      K.prop('bell', [-1.0, -1.12, 0], (g) => { g.cyl(0, -0.1, 0, 0.1, 0.05, 0.1, IRON, 8); g.cyl(0, -0.24, 0, 0.16, 0.08, 0.14, BRASS, 18); g.cyl(0, -0.5, 0, 0.21, 0.16, 0.26, BRASS, 18, { noTop: true }); g.cyl(0, -0.62, 0, 0.29, 0.21, 0.12, BRASS, 18, { noTop: true }); g.cyl(0, -0.635, 0, 0.3, 0.3, 0.02, NEWB, 18, { bottom: true }); g.rod([0, -0.4, 0], [0, -0.74, 0], 0.014, IRON, 5); g.ball(0, -0.76, 0, 0.05, 0.05, 0.05, IRON, 8, 6); }, { y: 1.9 });
      S({ text: 'פעמון הערפל', x: -1.0, z: -0.8, y: 2.15, w: 0.8, h: 0.16, yaw: 0, bg: '#5a3a22', fg: '#f0d190' });
      [['השומר השני', 1, 1.35], ['שלושים חורפים', 3, 2.05], ['לא ישן אף לילה', 2, 5.4]].forEach(([t, k, u]) => { const p = K.wall('e', u, 0.02); S({ x: p.x, z: p.z, y: 1.45, w: 0.56, h: 0.72, yaw: p.yaw, px: 190, draw: keeper(k, t) }); });
      { const p = K.wall('s', 3.1, 0.01); S({ ...carve('כאן ספרנו שנים\nI I I I   I I I I   I I I I   I I I', 0.6), x: p.x, z: p.z, y: 1.5, w: 1.3, h: 0.5, yaw: p.yaw }); }
      { const p = face(HC, 315, 0.24); K.put(p, 1.9, 0.4, 1.9, (g) => { for (const s of [-1, 1]) g.box(s * 0.92, 0, 0, 0.06, 1.8, 0.36, WOODD); for (const y of [0.1, 0.72, 1.3, 1.78]) g.box(0, y, 0, 1.86, 0.045, 0.36, WOOD, { bottom: true }); for (let i = 0; i < 4; i++) { const mt = [BRASS, IRON, COPPER, GREEN][i]; G.at(p.x, p.z, p.yaw + PI, 0); gear(g, { n: 12 + i * 2, r: 0.17 + (i % 2) * 0.05, t: 0.05, mt, x: -0.66 + i * 0.44, y: 0.99 - (i % 2 ? 0 : 0.03), z: 0.1 }); G.at(p.x, p.z, p.yaw, 0); g.box(-0.62 + i * 0.42, 0.145, 0, 0.32, 0.28 + (i % 2) * 0.12, 0.28, m('wood', ['#a3713f', '#7a5230'][i % 2])); if (i !== 2) lantern(g, -0.6 + i * 0.4, 1.345, 0, 1.05); else can(g, 0.2, 1.345, 0, COPPER, 1.5); } }); }
      K.put([2.78, -4.7, 0], 0.5, 0.5, 0.85, (g) => { const b = m('slats', '#8a5c34'); g.cyl(0, 0, 0, 0.21, 0.26, 0.42, b, 14, { noTop: true }); g.cyl(0, 0.42, 0, 0.26, 0.21, 0.42, b, 14, { top: WOOD }); for (const y of [0.1, 0.4, 0.7]) g.cyl(0, y, 0, y === 0.4 ? 0.266 : 0.244, y === 0.4 ? 0.266 : 0.244, 0.04, IRON, 14); });
      torchProp(K, 'torch1'); glowProp(K, 'glow1');
      hatch(K, face(HC, 225, 0.92), 0.74, PI / 4); spiral(K, face(HC, 135, 0.98), 4, { a0: -0.8, dir: -1, r: 0.82 });
    },
    lamp(K) {
      const G = K.G, L = (HL - 0.08) * OCT, fr = m('metal', '#2f5a50', { gloss: 0.5 }), RR = (HL - 0.08) / Math.cos(PI / 8);
      octagon(K, HL, 3.35, { faces: [0, 45, 90, 135, 180, 225, 270, 315], pier: fr, base: fr, pw: 0.12, cornice: BRASS });
      for (let i = 0; i < 8; i++) { // מעטפת: לוחות ירוקים, מעקה פליז, זגוגיות במסגרת אלכסונית, וכיפה
        const p = face(HL, i * 45); G.at(p.x, p.z, p.yaw, 0); G.plane(0, 0, 0, L, 0.86, fr); G.box(0, 0.08, -0.02, L - 0.4, 0.66, 0.03, m('metal', '#3f7565', { gloss: 0.5 }), { ao: 1, bev: 0.02 }); G.box(0, 0.86, -0.03, L, 0.07, 0.16, BRASS, { bottom: true, ao: 1 }); G.plane(0, 0.9, 0.02, L, 2.3, WINDOW);
        const n = 3, hh = 2.24 / 2; for (let c = 0; c < n; c++) for (let r = 0; r < 2; r++) { const x0 = -L / 2 + (L * c) / n, x1 = x0 + L / n, y0 = 0.92 + r * hh, up = (c + r) % 2; G.rod([x0, up ? y0 : y0 + hh, 0], [x1, up ? y0 + hh : y0, 0], 0.014, fr, 4); } G.box(0, 2.02, 0, L, 0.035, 0.05, BRASS, { bottom: true, ao: 1 });
        const a0 = ((i - 0.5) * PI) / 4, a1 = ((i + 0.5) * PI) / 4, am = (i * PI) / 4, P = (r, a, y) => [Math.sin(a) * r, y, CZ - Math.cos(a) * r]; G.at(0, 0, 0, 0); G.quad(P(RR, a0, 3.33), P(RR, a1, 3.33), P(0.32, a1, 4.45), P(0.32, a0, 4.45), [-Math.sin(am) * 0.35, -0.93, Math.cos(am) * 0.35], m('metal', '#8f3a2c', { gloss: 0.4 }), [[0, 0], [2.6, 0], [1.5, 3], [1.1, 3]], [0.7, 0.7, 1, 1]); G.rod(P(RR, a0, 3.3), P(0.3, a0, 4.42), 0.04, BRASS, 6);
      }
      G.at(0, CZ, 0, 0); G.cyl(0, 4.4, 0, 0.36, 0.36, 0.08, BRASS, 16, { bottom: true, noTop: true });
      // העמוד של העדשה
      G.cyl(0, 0, 0, 0.98, 0.9, 0.16, IRON, 24); G.cyl(0, 0.16, 0, 0.42, 0.3, 0.5, fr, 16); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4; G.rod([Math.sin(a) * 0.78, 0.14, -Math.cos(a) * 0.78], [Math.sin(a) * 0.7, 0.72, -Math.cos(a) * 0.7], 0.035, BRASS, 6); } G.cyl(0, 0.68, 0, 0.98, 1.02, 0.12, IRON, 24, { bottom: true }); G.at(0, 0, 0, 0);
      K.solid(0, CZ, 1.75, 1.75, 0, 1.4, { a: 0.7 }); K.solid(0, CZ, 1.75, 1.75, PI / 4, 1.4, { noShadow: true });
      K.prop('lens', [0, CZ, 0], lensFrame, { y: 1.85 }); K.prop('glassOff', [0, CZ, 0], (g) => lensGlass(g, false), { y: 1.85 }); K.prop('glassOn', [0, CZ, 0], (g) => lensGlass(g, true), { y: 1.85 });
      K.prop('goldPost', [-1.95, -1.75, -0.7], (g) => { const y = m('flat', '#ffc23a', { glow: 0.55 }); g.cyl(0, 0, 0, 0.17, 0.13, 0.07, IRON, 14); g.cyl(0, 0.07, 0, 0.045, 0.045, 0.86, BRASS, 10); g.cyl(0, 0.93, 0, 0.13, 0.17, 0.05, NEWB, 14); for (let i = -3; i <= 3; i++) g.rod([0, 0.99, 0], [Math.sin(i * 0.36) * 0.2, 0.99 + Math.cos(i * 0.36) * 0.22, 0], 0.034, y, 7); g.ball(0, 1.0, 0, 0.06, 0.045, 0.05, NEWB, 10, 6); }); // "שומר האור": מתג האור הזהוב, עומד כאן רק אחרי כל הצדפים
      { K.prop('cloth', [face(HL, 45, 0.24, 0.1).x, face(HL, 45, 0.24, 0.1).z, 0.6], (g) => { g.box(0, 0, 0, 0.24, 0.03, 0.2, m('fabric', '#e8d8a8'), { bev: 0.01, bottom: true }); g.box(0.03, 0.03, 0.02, 0.16, 0.03, 0.13, m('fabric', '#d9c48a'), { bev: 0.01 }); }, { y: 0.62 }); }
      K.put(face(HL, 45, 0.24, 0.1), 1.0, 0.4, 0.62, (g) => { g.box(0, 0, 0, 1.0, 0.6, 0.38, WOOD, { bev: 0.02, front: m('drawers', '#8a5c34', { scale: 0.45 }) }); can(g, 0.32, 0.6, 0.02, BRASS, 1.1); g.cyl(-0.34, 0.6, 0, 0.1, 0.08, 0.02, WHITE, 12); });
      { const p = face(HL, 270, 0.1); K.put(p, 0, 0, 0, (g) => g.box(0, 0.98, 0.01, 1.12, 0.62, 0.05, WOODD, { bottom: true, ao: 1 })); const q = K.pt(p, 0, -0.03); K.screen({ id: 'nights', x: q.x, z: q.z, y: 1.02, w: 1.04, h: 0.54, yaw: p.yaw, px: 256, fps: 0.4, draw: nights }); }
      K.sign({ text: 'אל המרפסת', ...(({ x, z, yaw }) => ({ x, z, yaw }))(face(HL, 0, 0.1)), y: 2.3, w: 0.95, h: 0.22, bg: '#23302e', fg: '#f3d79a', frame: '#c99a4a' });
      K.put(face(HL, 0, 0.05), 0, 0, 0, (g) => { for (const s of [-1, 1]) g.box(s * 0.5, 0, 0, 0.08, 2.26, 0.12, BRASS); g.box(0, 2.22, 0, 1.08, 0.08, 0.12, BRASS, { bottom: true }); g.box(0, 0, 0.0, 0.92, 0.95, 0.06, RED, { bev: 0.01 }); g.box(0, 0.95, 0.0, 0.92, 0.05, 0.07, BRASS); g.ball(-0.36, 1.08, -0.06, 0.04, 0.04, 0.04, BRASS, 8, 6); });
      hatch(K, face(HL, 135, 0.78), 0.66, -PI / 4);
    },
  },
  people: (R) => {
    const s = story(R), lit = s.lit, P = [
      { id: 'keeper', look: PEOPLE.keeper, room: 'mech', name: 'זלמן השומר', title: 'מתנדב מנמל הדייגים', roam: [[-2.75, -4.95, -PI / 2, 'talk'], [0.35, -6.9, 0.2], [2.0, -3.0, 2.3], [-1.9, -6.6, -0.8]], wait: [8, 16], lines: (R2) => (R2.lh.lit ? ['אתה רואה את זה? כל לילה אני עולה לבדוק שהוא באמת דולק. והוא דולק!', 'הדייגים אומרים שהאור נכנס להם למטבח. אמרתי להם: תקנו וילון.', 'תעלה לפנס. ותנגב רגליים, עכשיו זה מקום מכובד.'] : R2.lh.gear ? ['הגלגל החדש מסתובב כמו חמאה. נשאר רק למשוך בידית, וזה כבר לא התפקיד שלי.', 'שבתאי אמר לא לגעת. אז אני לא נוגע. אני רק עומד קרוב מאוד.'] : ['סליחה על החושך. במגדלור הזה גם המנורות מחכות לגלגל.', 'אני מתנדב כאן כל שבוע. מישהו צריך להזכיר לגלגלים שלא שכחו אותם.', 'בנמל שואלים אותי: מה יש לשמור במגדלור כבוי? אמרתי: את התקווה. וגם את הקומקום.', 'רואה את הסרן הריק, מתחת לפנס? שם ישב הגלגל הראשי. בלעדיו כל השאר רק קישוט.']) },
      { id: 'boy', look: PEOPLE.boy, name: 'נתי', title: 'מצייר גלגלים', ...(lit ? { room: 'lamp', roam: [[-1.9, -6.5, 2.4], [-2.4, -3.0, 0.8]], wait: [10, 18] } : { room: 'mech', at: { x: 1.55, z: -3.55, yaw: -0.5, sit: true } }), lines: (R2) => (R2.lh.lit ? ['ציירתי את האור, אבל נגמר לי הצהוב.', 'אני אהיה שומר מגדלור. או מהנדס. או שניהם, אם יהיה זמן.'] : ['ספרתי: בגלגל הגדול יש ארבעים שיניים. לי יש עשרים ושש.', 'סבא זלמן מרשה לי לצייר הכול, רק לא על הקירות.', 'במחברת שלי הוא כבר מסתובב. תראה, עשיתי לו חצים.']) },
    ];
    if (lit) P.push({ id: 'guest1', role: 'visitor', v: 1, room: 'lamp', at: [2.45, -5.3, -1.3], do: 'point', name: 'מבקר', lines: ['נסענו שעתיים בשביל לראות נורה. שווה כל רגע.'] }, { id: 'guest2', role: 'elder', v: 1, room: 'clock', at: [-1.2, -5.4, 0.2], name: 'דייג ותיק', lines: ['ארבעים שנה דגתי לפי הכוכבים. עכשיו יש לי אחד קרוב.'] });
    return P;
  },
  actions: [
    { id: 'crank', room: 'mech', at: [M.crank.x + 0.35, -7.45], r: 0.95, text: 'לסובב את הגלגל הידני', run: (R) => { const s = R.lh; R.sfx('clank', { volume: 0.4 }); s.hand = 3.2; R.work(3, 'מסובבים…', () => (R.toast(s.gear ? 'כל הרכבת זזה, עד חדר השעון. עלה לראות' : 'הגלגל הגדול זז לבד. בסרן הריק אין מי שיעביר את התנועה הלאה'))); } },
    { id: 'cell', room: 'mech', at: [-0.55, -7.35], r: 0.8, text: (R) => (R.lh.found ? 'התא הסודי' : 'משהו מבריק מאחורי הגלגל'), run: (R) => { const s = R.lh; if (!s.found) { R.sfx('click'); s.wob = 1; return 'דלתית פליז קטנה, בגובה העיניים. היא זזה קצת — ולא נפתחת'; } const to = s.cell > 0.5 ? 0 : 1, a = s.cell; R.sfx('doorOpen', { volume: 0.4 }); tween(s, 0.9, (k) => R.mech.cell(a + (to - a) * k)); return to ? 'ריק. רק קורי עכביש, וחריץ ברוחב של מפה מקופלת' : 'הדלתית נסגרת בנקישה'; } },
    { id: 'lever', room: 'mech', at: [LEV.x - 0.1, LEV.z + 0.8], r: 0.9, text: (R) => (R.lh.lit ? 'למשוך בידית האדומה' : 'הידית האדומה'), run: (R) => {
      const s = R.lh; R.sfx('clank'); if (s.busy) return null;
      if (!s.lit) { s.busy = true; tween(s, 0.5, (k) => R.mech.lever(Math.sin(k * PI) * 0.18), () => { s.busy = false; }); return s.gear ? 'הידית מוכנה, אבל קשור עליה פתק: "עד הטקס — לא! שבתאי"' : 'הידית זזה קצת וחוזרת. בלי הגלגל הראשי אין לה את מי להזיז'; }
      s.busy = true; R.mech.lamp(false, true); tween(s, 0.8, (k) => R.mech.lever(1 - k), () => { R.say('keeper', 'היי! מאה שנה חיכינו, ואתה מכבה?', 3); R.after(2.6, () => { R.sfx('clank'); tween(s, 0.7, (k) => R.mech.lever(k), () => { R.mech.lamp(true); s.busy = false; }); }); }); return null; } },
    { id: 'log', room: 'mech', at: [-3.15, -4.95], r: 1.05, text: 'לקרוא ביומן המגדלור', run: (R) => { const s = R.lh, flip = () => { R.sfx('click', { volume: 0.3 }); tween(s, 0.7, (k) => { R.props.page.rotation.z = Math.sin((k * PI) / 2) * 3.0; }, () => R.after(1.5, () => tween(s, 0.5, (k) => { R.props.page.rotation.z = 3.0 * (1 - k); }))); }; R.menu('יומן המגדלור', [{ label: 'הלילה האחרון', run: () => { flip(); return '"סערה. האור כבה באמצע הלילה. ניסיתי הכול — הגלגל הראשי לא זז"'; } }, { label: 'מה כתב זלמן השבוע', run: () => { flip(); return s.lit ? '"הלילה עברו שלוש ספינות. אף אחת לא טעתה בדרך"' : '"יום ראשון: ניקיתי אבק. יום שני: האבק חזר"'; } }, { label: 'הוראות הפעלה', run: () => { flip(); return '"גלגל גדול, גלגל ראשי, גל, שעון, עדשה. ובסוף — הידית האדומה"'; } }]); } },
    { id: 'tea', room: 'mech', at: [2.05, -1.95], r: 0.95, text: (R) => (R.lh.lit ? 'תה מהתנור' : 'תה מהתרמוס של זלמן'), sub: 'על חשבון המגדלור', run: (R) => { const c = R.props.cup, s = R.lh; if (s.tea) return 'רגע, הכוס עוד אצלך'; s.tea = true; R.work(1.6, 'מוזגים…', () => { R.sfx('place', { volume: 0.5 }); R.carry('cup'); R.toast(s.lit ? 'חם, מתוק, ועם טעם קל של עשן. כוס של ימאים' : 'פושר, אבל בחושך כל תה הוא תה טוב'); R.after(7, () => { if (R.carrying() === c) R.carry(null, { at: s.cup0 }); s.tea = false; }); }); } },
    { id: 'engine', room: 'mech', at: [-2.05, -6.45], r: 0.8, text: 'להתניע את המנוע הישן', run: (R) => { const s = R.lh; R.sfx('gearShift', { volume: 0.6 }); s.fly = s.gear ? 5 : 1.8; return s.gear ? 'טוק… טוק… טוק־טוק־טוק. הוא עובד, והוא גאה בזה' : 'הוא משתעל, מסתובב פעמיים — ונרדם'; } },
    { id: 'up', room: 'mech', at: [-1.75, -2.75], r: 1.05, text: 'לעלות במדרגות', sub: 'אל חדר השעון', run: (R) => R.travel({ x: -1.35, z: -3.5, yaw: 0.25 }, 1, '102 מדרגות…') },
    { id: 'crankC', room: 'clock', at: [-0.05, -5.95], r: 1.05, text: 'לסובב את מנגנון השעון', run: (R) => { R.sfx('clank', { volume: 0.4 }); R.lh.handC = 3.4; R.work(3, 'מסובבים…', () => R.toast('חמישה גלגלים, וכל אחד מסובב את הבא: הקטנים ממהרים, הגדולים לא')); } },
    { id: 'dial', room: 'clock', at: [-2.75, -4.5], r: 1.1, text: (R) => (R.mem.clock || R.lh.lit ? 'השעון הגדול' : 'לכוון את השעון'), run: (R) => { const was = R.mem.clock || R.lh.lit; R.mem.clock = 1; R.redraw('dial'); R.sfx('ding', { volume: 0.5 }); return was ? 'השעון מדויק. בערך' : 'מאה שנה הוא עמד על שתיים ורבע. עכשיו הוא מראה את השעה הנכונה'; } },
    { id: 'bell', room: 'clock', at: [-0.45, -1.75], r: 0.75, text: 'לצלצל בפעמון הערפל', run: (R) => { R.lh.bell = 4; R.sfx('ding'); R.after(0.9, () => R.sfx('ding', { volume: 0.45 })); return null; } },
    { id: 'oil', room: 'clock', at: [1.75, -6.2], r: 0.85, text: 'לשמן את הגלגלים', run: (R) => { const s = R.lh, o = R.props.oil; if (s.busyOil) return null; s.busyOil = true; const h = { x: o.position.x, y: o.position.y, z: o.position.z }; R.slide(o, { x: 0.9, y: 2.15, z: C.z + 0.35 }, 0.8, () => { tween(s, 0.5, (k) => { o.rotation.z = -k * 0.7; }, () => { R.lh.handC = 1.6; R.after(0.8, () => { o.rotation.z = 0; R.slide(o, h, 0.8, () => { s.busyOil = false; }); }); }); }); return 'טיפה לכל שן. החריקה עוברת לרחוב הבא'; } },
    { id: 'down1', room: 'clock', at: [-1.55, -2.95], r: 0.95, text: 'לרדת לחדר המכונה', run: (R) => R.travel({ x: -1.15, z: -3.3, yaw: 0.2 }, 0, 'יורדים…') },
    { id: 'up2', room: 'clock', at: [1.55, -3.05], r: 0.95, text: 'לעלות אל הפנס', run: (R) => R.travel({ x: 0.85, z: -1.95, yaw: -0.3 }, 2, 'עוד קצת…') },
    { id: 'polish', room: 'lamp', at: [1.6, -6.1], r: 0.95, text: 'להבריק את העדשה', run: (R) => { const s = R.lh, c = R.props.cloth; if (s.busyC) return null; s.busyC = true; const h = { x: c.position.x, y: c.position.y, z: c.position.z }; R.slide(c, { x: 0.85, y: 1.6, z: -5.35 }, 0.5, () => tween(s, 2.2, (k) => { const a = 0.785 + Math.sin(k * 12) * 0.35; c.position.set(Math.sin(a) * 1.13, 1.75 + Math.sin(k * 7) * 0.35, CZ - Math.cos(a) * 1.13); }, () => R.slide(c, h, 0.6, () => { s.busyC = false; }))); return 'הטבעות מבריקות. רואים בהן שמונה יוספים קטנים'; } },
    { id: 'deck', room: 'lamp', at: [0, -7.65], r: 0.95, text: 'הדלת אל המרפסת', run: (R) => R.menu('הדלת אל המרפסת', [{ label: 'לצאת אל המרפסת', run: () => { const c = R.ctx; R.exit('main'); c.api('city').decks().open('lighthouse_deck'); } }, { label: 'לבדוק קודם את הרוח', run: () => { R.sfx('whoosh'); return 'רוח מהים. כדאי להחזיק את הכיפה'; } }]) },
    { id: 'spinLens', room: 'lamp', at: [-1.7, -5.3], r: 0.9, text: 'לדחוף את העדשה', when: (R) => !R.lh.busyC, run: (R) => { R.lh.push = 2.6; R.sfx('clank', { volume: 0.25 }); return R.lh.lit ? 'היא מסתובבת לבד. אבל נעים לעזור' : 'חצי טון של זכוכית, וזזה באצבע אחת'; } },
    { id: 'gold', room: 'lamp', at: [-1.6, -2.35], r: 0.85, text: (R) => (R.api('city').keeper().gold() ? 'מתג הצדף: אור רגיל' : 'מתג הצדף: אור זהוב'), when: goldSwitch, run: (R) => { const k = R.api('city').keeper(), on = k.gold(!k.gold()); R.sfx('clank', { volume: 0.4 }); return on ? 'האור נצבע בזהב. רואים אותו עד הנמל' : 'האור חזר לצבע הרגיל'; } }, // אחרי "שומר האור" עם כל הצדפים
    { id: 'down2', room: 'lamp', at: [1.35, -2.65], r: 0.85, text: 'לרדת לחדר השעון', run: (R) => R.travel({ x: 1.1, z: -3.6, yaw: -0.2 }, 1, 'יורדים…') },
  ],
  anchors: {
    door: { room: 'mech', at: [0, -1.5], yaw: 0 }, mech: { room: 'mech', at: [1.1, -7.35], yaw: 0, pos: [M.main.x, M.main.y, M.z] }, cell: { room: 'mech', at: [-0.85, -7.35], yaw: 0, pos: [M.cell.x, M.cell.y, -8.7] }, lever: { room: 'mech', at: [LEV.x - 0.1, LEV.z + 0.75], yaw: 0, pos: [LEV.x, 1.6, LEV.z] },
    lamp: { room: 'lamp', storey: 2, at: [0, -2.2], yaw: 0, pos: [0, 1.85, CZ] }, standYosef: { room: 'mech', at: [0.45, -7.1], yaw: 0.45 }, standShabtai: { room: 'mech', at: [1.75, -7.2], yaw: -0.6 }, clock: { room: 'clock', storey: 1, at: [-0.05, -5.8], yaw: 0 }, deckDoor: { room: 'lamp', storey: 2, at: [0, -7.1], yaw: 0 }, log: { room: 'mech', at: [-2.75, -4.95], yaw: -PI / 2 },
    // למשימה 28: הגלגל על הרצפה מול המנגנון, המקום שלו (r — הרדיוס), וו הכננת בתקרה, והעמדה מול החלון אל המפרץ
    gearFloor: { room: 'mech', at: [0.55, -5.7], yaw: 0.6, pos: [M.main.x, 0.6, -6.6] }, gearSlot: { room: 'mech', at: [0.55, -7.2], yaw: 0.45, pos: [M.main.x, M.main.y, M.z], r: M.main.r }, hoist: { room: 'mech', at: [0.55, -6.6], yaw: 0.45, pos: [M.main.x, 4.05, -7.9] }, bay: { room: 'mech', at: [3.0, -4.5], yaw: PI / 2, pos: [HW, 2.15, -4.5] },
  },
  ambience: [{ id: 'waves', volume: 0.12 }, { id: 'wind', volume: 0.08 }],
  start(R) {
    const q = story(R), T = R.THREE, s = (R.lh = { test: q.test, watch: 0, flick: 0, vis: null, gear: q.gear, found: q.cell, lit: q.lit, cell: 0, lev: 0, w: 0, v: 0, A: 0.62, T: 0.62, C: 0, L: 0, hand: 0, handC: 0, push: 0, fly: 0, fa: 0, bell: 0, wob: 0, k: q.lit ? 1 : 0, tw: [] });
    const show = (id, on) => { const o = R.props[id]; if (!o) return; if (o.userData.y0 === undefined) o.userData.y0 = o.position.y; o.position.y = on ? o.userData.y0 : -400; };
    const c = R.props.cup; s.cup0 = { x: c.position.x, y: c.position.y, z: c.position.z, yaw: 0 };
    // האלומות בתוך חדר הפנס: רשת אחת שקופה על העדשה
    { const P = [], Q = [], I = [], N = 10; for (const b of [0, PI]) for (let i = 0; i < N; i++) { const a = (i / N) * 2 * PI, n = P.length / 3, e = ((i + 1) / N) * 2 * PI; for (const [an, r, d, k] of [[a, 0.3, 0.95, 0.024], [e, 0.3, 0.95, 0.024], [e, 0.66, 3.75, 0.002], [a, 0.66, 3.75, 0.002]]) { const x = Math.cos(an) * r, y = Math.sin(an) * r; P.push(x * Math.cos(b) + d * Math.sin(b), y, -d * Math.cos(b) + x * Math.sin(b)); Q.push(k, k * 0.82, k * 0.45); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(P, 3)); ge.setAttribute('color', new T.Float32BufferAttribute(Q, 3)); ge.setIndex(I); const mt = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }); mt.fog = false; mt.name = 'lighthouse-beam-in'; expMat(mt, R.U); const me = new T.Mesh(ge, mt), L = R.props.lens; me.layers.mask = L.layers.mask; me.userData.shadow = false; me.userData.tcShadowSet = true; me.renderOrder = 6; L.add(me); s.beam = me; }
    s.torch = ['torch0', 'torch1'].map((id) => torchLight(R, id));
    // המצלמה לא יוצאת דרך הפתח כשנכנסים (משם רואים את הקירות מאחור); כשפונים החוצה או עומדים על הסף — הפתח פנוי
    s.camBox = { x: 0, z: 0.42, hw: 0.7, hd: 0.3, c: 1, s: 0, top: 7, off: true }; R.walker.addBox(0, s.camBox);
    let top = R.props.lens; while (top.parent && top.name !== 'rooms-' + R.B.id) top = top.parent; s.hemi = top.children.find((o) => o.isHemisphereLight) || null; s.dirl = top.children.find((o) => o.isDirectionalLight) || null; top.traverse((o) => { if (/^rooms-signs/.test(o.name)) s.signs = o.material; });
    // מה רואים: דולק — פנסים, תנור ועדשה זוהרת; כבוי — רק פנסי היד
    s.visual = (on) => { if (s.vis === on) return; s.vis = on; for (const id of ['glassOn', 'glow0', 'glow1', 'fire']) show(id, on); for (const id of ['glassOff', 'torch0', 'torch1']) show(id, !on); s.beam.scale.setScalar(on ? 1 : 0.0001); };
    R.mech = {
      /** הגלגל הראשי במקום / חסר */
      gear(on) { s.gear = !!on; show('gearMain', s.gear); R.redraw('gearTag'); },
      /** הגלגל הראשי בכל מקום בחדר (מרימים, מיישרים): {x, y, z, yaw, roll} — המרכז שלו; null — בחזרה במקום. gearAt() מראה אותו */
      gearAt(p) { const o = R.props.gearMain; if (!p) { s.free = null; o.rotation.y = 0; o.position.set(M.main.x, s.gear ? o.userData.y0 : -400, M.z); return; } s.free = p; if (o.userData.y0 === undefined) o.userData.y0 = o.position.y; o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.yaw || 0, p.roll || 0); },
      /** לסובב ביד: מוסיף זווית (רדיאנים) לגלגל הגדול, והגלגל הראשי והגל מסתובבים איתו */
      turn(a) { s.A += a; if (s.gear) s.T = s.A; },
      /** מהירות הגלגל הגדול, רדיאנים לשנייה (0.35 — עבודה רגילה, 0 — עצירה). בלי הגלגל הראשי רק הגדול זז */
      spin(w) { s.w = Number(w) || 0; },
      /** דלתית התא הסודי: 0 סגורה … 1 פתוחה (התא ריק) */
      cell(k) { s.cell = Math.max(0, Math.min(1, k)); if (k > 0) s.found = true; R.props.cellLid.rotation.y = -s.cell * 1.95; },
      /** הידית האדומה: 0 למעלה … 1 משוכה למטה */
      lever(k) { s.lev = Math.max(0, Math.min(1, k)); R.props.lever.rotation.x = -0.42 + s.lev * 1.5; },
      /** האור: העדשה זוהרת, אלומות בחדר הפנס וזהב חם בכל המגדל. מדליקים בלי spin — מתחיל להסתובב לבד */
      lamp(on, soft) { s.on = !!on; if (!soft) s.lit = s.on; s.flick = 0; s.visual(s.on); if (s.on && !s.w) s.w = 0.35; R.redraw('dial'); R.redraw('nights'); },
      /** הבהוב בדיקה קצר (m28): sec שניות, ואז שוב חושך. קורה גם לבד כשהדגל lighthouse_test נדלק ואנחנו בפנים */
      test(sec = 5) { if (!s.on) s.flick = sec; },
      /** להסתיר את השומר ואת הילד בזמן סצנה */
      people(on) { for (const id of ['keeper', 'boy']) R.people.hide(id, !on); },
      state: () => ({ gear: s.gear, cell: s.cell, lever: s.lev, lamp: !!s.on, spin: s.w, speed: s.v, free: !!s.free }), at: R.B.anchors,
    };
    if (q.lit) { if (R.mem.day !== R.ctx.clock.day) { R.mem.day = R.ctx.clock.day; R.mem.nights = (R.mem.nights || 0) + 1; } }
    s.camBox.off = Math.cos(R.st.yaw) < 0.2 || R.st.z > -0.8; R.mech.gear(q.gear); R.mech.cell(q.cell ? 1 : 0); R.mech.lever(q.lit ? 1 : 0); R.mech.lamp(q.lit); if (q.lit) s.v = s.w = 0.35; if (q.empty) R.mech.people(false);
  },
  step(R, dt) {
    const s = R.lh; if (!s) return; const P = R.props; if (P.goldPost) P.goldPost.visible = goldSwitch(R);
    for (let i = s.tw.length - 1; i >= 0; i--) { const q = s.tw[i]; q.t += dt; const k = Math.min(1, q.t / q.sec); q.fn(k * k * (3 - 2 * k)); if (k >= 1) { s.tw.splice(i, 1); if (q.done) q.done(); } }
    s.v += (s.w - s.v) * Math.min(1, dt * 1.6); let v = s.v; if (s.hand > 0) { s.hand -= dt; v += 0.75 * Math.min(1, s.hand * 1.5); }
    s.A += v * dt; if (s.gear) s.T = s.A; let c = s.gear ? v : 0; if (s.handC > 0) { s.handC -= dt; c += 0.7 * Math.min(1, s.handC * 1.5); } s.C += c * dt;
    if (s.push > 0) { s.push -= dt; s.L += dt * 0.8 * Math.min(1, s.push); }
    if (s.fly > 0) { s.fly -= dt; s.fa += dt * 9 * Math.min(1, s.fly); } if (s.bell > 0) s.bell -= dt; if (s.wob > 0) s.wob -= dt * 1.6;
    // הדגלים של הסיפור נדלקו כשאנחנו בפנים: בדיקה קצרה (m28) או ההדלקה עצמה (m30)
    if ((s.watch -= dt) <= 0) { s.watch = 0.4; const q = story(R); if (q.test && !s.test) { s.test = true; if (!q.lit) { if (!s.gear) R.mech.gear(true); R.mech.test(5); } } if (q.lit && !s.lit && !s.busy) { if (!s.gear) R.mech.gear(true); R.mech.lever(1); R.mech.lamp(true); } }
    if (s.flick > 0) { s.flick -= dt; s.visual(s.flick > 0 && Math.sin(R.t() * 23) + Math.sin(R.t() * 7.3) > 0.3); if (s.flick <= 0) s.visual(!!s.on); }
    s.k += ((s.vis ? 1 : 0) - s.k) * Math.min(1, dt * (s.flick > 0 ? 14 : 2.2));
    s.camBox.off = Math.cos(R.st.yaw) < 0.2 || R.st.z > -0.8 || R.st.si !== 0;
    const room = R.room();
    if (room === 'mech') {
      const mn = (A) => mesh(A, 40, 0, 20); P.gearBig.rotation.z = s.A; if (!s.free) P.gearMain.rotation.z = mn(s.A); P.crank.rotation.z = mesh(s.A, 40, M.crank.th, 12); const p = mesh(mn(s.T), 20, PI / 2, 10); P.gearPin.rotation.z = p; P.shaft.rotation.y = -p; P.fly.rotation.z = s.fa;
      P.weight.position.y = 2.85 - ((s.A * 0.05) % 0.5); if (s.cell < 0.02) P.cellLid.rotation.y = -Math.max(0, Math.sin(s.wob * 18)) * 0.09 * Math.max(0, s.wob);
    } else if (room === 'clock') {
      let a = -s.C, q = 0; C.g.forEach((g, i) => { if (i) a = mesh(a, C.g[i - 1].n, g.th, g.n); P['c' + i].rotation.z = a; q = a; }); P.shaftC.rotation.y = s.C * 4; P.shaftL.rotation.y = -q; P.crankC.rotation.z = -s.C * 3; P.bell.rotation.x = s.bell > 0 ? Math.sin(s.bell * 5.5) * 0.4 * Math.min(1, s.bell * 0.5) : 0;
    } else if (room === 'lamp') { const y = s.C * (40 / 24) + s.L; P.lens.rotation.y = P.glassOff.rotation.y = P.glassOn.rotation.y = y; }
  },
  frame(R) { // האור: לפני ההדלקה — רק אור היום מהחלונות, שארית קרירה ופנס היד; אחריה — זהב חם
    const s = R.lh; if (!s) return; const k = s.k, up = R.room() === 'lamp' ? 1 : 0, L = (a, b) => a + (b - a) * k; R.U.uLamp.value.setRGB(L(0.2, 1.5 + up * 0.5), L(0.215, 1.14 + up * 0.36), L(0.28, 0.6 + up * 0.14));
    const day = R.U.uDay.value, dk = 0.3 + 0.3 * day; R.U.uExp.value *= L(0.62 + 0.3 * day, 1); if (s.hemi) { s.hemi.intensity *= L(dk, 0.95); s.hemi.color.setRGB(1, L(0.95, 0.9), L(0.98, 0.7)); } if (s.dirl) s.dirl.intensity *= L(dk, 0.9);
    if (s.signs) s.signs.color.setScalar(L(0.55, 0.95)); for (const t of s.torch) { t.m1.opacity = (0.9 + Math.sin(R.t() * 9) * 0.03) * (1 - 0.35 * day); t.b.material.color.setScalar(1 - 0.6 * day); }
  },
  stop(R) { const s = R.lh; if (!s) return; for (const q of [s.beam, ...(s.torch || []).flatMap((t) => [t.a, t.b])]) if (q) { q.geometry.dispose(); q.material.dispose(); } },
};

// האור של פנס היד: אלומה שקופה, וכתם שמכפיל את מה שמאחוריו (רואים את הגלגלים עצמם מוארים, בלי אור חי)
function torchLight(R, id) {
  const T = R.THREE, t = TORCH[id], O = R.props[id], d = t.to.map((q, i) => q - t.at[i]), len = Math.hypot(...d), N = 20, mk = (P, C, I, mt) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); mt.fog = false; const o = new T.Mesh(g, mt); o.layers.mask = O.layers.mask; o.userData.shadow = false; o.userData.tcShadowSet = true; O.add(o); return o; };
  const P = [], C = [], I = [], D = new T.Vector3(...d).normalize(), U = new T.Vector3(0, 1, 0).cross(D).normalize(), W = D.clone().cross(U);
  for (let i = 0; i <= N; i++) { const a = (i / N) * 2 * PI; for (const [r, l, c] of [[0.045, 0.04, 0.05], [t.r * 0.45, len * 0.5, 0.013], [t.r * 0.9, len * 0.97, 0]]) { const x = Math.cos(a) * r, y = Math.sin(a) * r; P.push(D.x * l + U.x * x + W.x * y, D.y * l + U.y * x + W.y * y, D.z * l + U.z * x + W.z * y); C.push(c, c * 0.9, c * 0.68); } if (i) for (const q of [0, 1]) { const b = i * 3 + q, e = b - 3; I.push(e, b, e + 1, b, b + 1, e + 1); } }
  const m1 = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }); m1.name = 'lighthouse-torch'; expMat(m1, R.U); const a = mk(P, C, I, m1); a.renderOrder = 7;
  const Q = [d[0], d[1], d[2]], K2 = [0.8, 0.74, 0.58], J = [], F = [[0.35, 0.72], [0.65, 0.42], [0.85, 0.12], [1, 0]];
  for (const [f, c] of F) for (let i = 0; i <= 32; i++) { const an = (i / 32) * 2 * PI; Q.push(d[0] + Math.cos(an) * t.r * f, d[1] + Math.sin(an) * t.r * f, d[2]); K2.push(c, c * 0.93, c * 0.76); }
  for (let L = 0; L < 2; L++) for (let i = 0; i < 32; i++) { J.push(0, 1 + i, 2 + i); for (let f = 0; f < 3; f++) { const p = 1 + f * 33 + i, q = p + 33; J.push(p, q, q + 1, p, q + 1, p + 1); } }
  const m2 = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.DstColorFactor, blendDst: T.OneFactor, side: T.DoubleSide }); m2.name = 'lighthouse-torch-spot'; const b = mk(Q, K2, J, m2); b.renderOrder = 5;
  return { a, b, m1 };
}
function tween(s, sec, fn, done) { s.tw.push({ t: 0, sec, fn, done }); }
// המצב מהסיפור
function story(R) {
  const M2 = R.api('missions'), f = (n) => { try { return !!(M2 && M2.flag && M2.flag(n)); } catch { return false; } }, d = (id) => { try { return !!(M2 && M2.isDone && M2.isDone(id)); } catch { return false; } };
  let act = null; try { act = M2 && M2.active ? M2.active() : null; } catch { /* */ }
  const lit = f('lighthouse_lit'); return { lit, test: f('lighthouse_test'), gear: lit || d('m28') || f('lighthouse_ready') || f('lighthouse_test'), cell: lit || d('m24') || f('half_map_2'), empty: !!act && act.id === 'm24' };
}
