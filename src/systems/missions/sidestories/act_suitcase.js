// החפצים והצלילים של "המזוודה הלא נכונה" (data/story/side/suitcase.json). הכול מצויר בקוד; החזית ‎+Z, הבסיס ב-y=0.
//   ss_case      מזוודה ירוקה עם שריטה. open(k) — המכסה. inside: 'kit' (כלי המכונאי) / 'letters'. up — עומדת (ביד) · cart — על עגלת נוסעים
//   ss_drum      תיבת הנגינה · ss_carousel — הקרוסלה; open(1) או on — מסתובבת · ss_toys — מדף הצעצועים (fixed — אחרי התיקון)
//   ss_bench     שולחן העבודה · ss_desk — עמדת השומר · ss_chess — הלוח; open(k) — הצריח זז · ss_mailbox — תיבת דואר; open(k) — המכתב נופל פנימה
//   ss_tea       מגש עם שתי כוסות · ss_seat — ספסל
import * as THREE from 'three';
import { registerProps, canvasTex, text, plane } from '../actions/props.js';
import { mat, box, cyl, sphere } from '../jobs/fx.js';
import { giveHand } from '../actions/kit.js';
import { REAL as K } from '../actions/real.js';
import { ONE } from '../../audio/lib/sfxlib.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const own = (g) => () => g.traverse((x) => { for (const d of x.userData.own || []) d.dispose(); });
const mesh = (geo, m) => { const o = new THREE.Mesh(geo, m); o.userData.own = [geo]; return o; };
const ringOf = (R, r, m, arc = TAU) => mesh(new THREE.TorusGeometry(R, r, 5, 18, arc), m);
const lying = (o, a = 0) => { o.rotation.set(Math.PI / 2, 0, a); return o; }; // גליל שוכב
const seeded = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

// ---------- תיבת הנגינה: מנגינה קצרה, תווים של מסרק מתכת ----------
const TUNE = [[0, 79], [1, 84], [2, 83], [3, 84], [4, 86], [6, 79], [8, 77], [9, 81], [10, 84], [11, 81], [12, 79], [15, 76], [16, 77], [17, 81], [18, 79], [19, 76], [20, 74], [22, 79], [24, 76], [25, 79], [26, 83], [27, 86], [28, 84]];
const BASS = [[0, 60], [4, 67], [8, 65], [12, 60], [16, 65], [20, 67], [24, 67], [28, 60]];
function comb(c, o, t, n, v) {
  const f = 440 * Math.pow(2, (n - 69) / 12);
  for (const [k, a, d] of [[1, 1, 0.5], [3.01, 0.22, 0.16], [6.2, 0.07, 0.05]]) {
    const g = c.createGain(), s = c.createOscillator();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + 0.003); g.gain.setTargetAtTime(0, t + 0.01, d);
    s.frequency.value = f * k; s.connect(g); g.connect(o); s.start(t); s.stop(t + d * 6 + 0.05);
  }
}
const play = (from, to, step) => (c, o, t, p) => {
  const v = (p && p.v != null ? p.v : 1) * 0.11;
  for (const [L, a] of [[TUNE, 1], [BASS, 0.55]]) for (const [b, n] of L) if (b >= from && b < to) comb(c, o, t + (b - from) * step * (1 + 0.012 * Math.sin(b * 7)), n, v * a);
  return t + (to - from) * step + 3;
};
// ss_tune — כל המנגינה · ss_tune_bit — כמה תווים: מה שהמזוודה מנגנת כשמזיזים אותה. נרשם ב-init (בטעינה עצמה ONE עוד לא מוכן: קובצי הבנייה מייבאים זה את זה)
const registerTune = () => { ONE.ss_tune = play(0, 32, 0.27); ONE.ss_tune_bit = play(0, 8, 0.31); };

// ---------- חלקים ----------
const GREEN = '#2f7a4d', LEATHER = '#6b4226', BRASS = () => mat('#d0a94e', { m: 0.55, r: 0.35 }), DARK = () => mat('#2a2d31', { r: 0.6, m: 0.3 }), WOOD = () => mat('#a9784a', { r: 0.75, m: 0 });
const PAPER = '#f1e6cb';
function planTex() { // תרשים קומה עם איקס אדום
  return canvasTex(512, 340, (q, W, H) => {
    q.fillStyle = '#eef3f6'; q.fillRect(0, 0, W, H);
    q.strokeStyle = '#3c6ea3'; q.lineWidth = 5; q.strokeRect(26, 62, W - 52, H - 92);
    q.lineWidth = 3; q.beginPath();
    for (const x of [120, 214, 330, 420]) { q.moveTo(x, 62); q.lineTo(x, 150); q.moveTo(x + 14, 206); q.lineTo(x + 14, H - 30); }
    q.moveTo(26, 150); q.lineTo(W - 26, 150); q.moveTo(26, 206); q.lineTo(W - 26, 206); q.stroke();
    text(q, 'בית החולים · קומה 1', W / 2, 33, 32, '#27496b', 800);
    q.strokeStyle = '#d3231c'; q.lineWidth = 15; q.lineCap = 'round'; q.beginPath(); q.moveTo(244, 76); q.lineTo(304, 138); q.moveTo(304, 76); q.lineTo(244, 138); q.stroke();
    q.lineWidth = 6; q.setLineDash([16, 12]); q.beginPath(); q.moveTo(60, 178); q.lineTo(272, 178); q.lineTo(272, 150); q.stroke();
  });
}
function letterTex() {
  return canvasTex(384, 236, (q, W, H) => {
    q.fillStyle = PAPER; q.fillRect(0, 0, W, H); q.strokeStyle = 'rgba(110,80,40,.45)'; q.lineWidth = 4; q.strokeRect(5, 5, W - 10, H - 10);
    text(q, 'לכבוד', W * 0.6, H * 0.3, 34, '#3b2a18', 600); text(q, 'קלמן פוגל', W * 0.56, H * 0.53, 58, '#2b1d10', 900); text(q, 'בית החולים העירוני', W * 0.56, H * 0.77, 32, '#3b2a18', 600);
    q.fillStyle = '#3f86a8'; q.fillRect(24, 22, 62, 74); q.strokeStyle = '#fff'; q.lineWidth = 4; q.strokeRect(30, 28, 50, 62); q.fillStyle = '#f2c14e'; q.beginPath(); q.arc(55, 58, 15, 0, TAU); q.fill();
  });
}
function drum(s = 1) { // גליל פליז עם פינים ומסרק
  const g = new THREE.Group();
  g.add(at(box(0.17 * s, 0.016 * s, 0.1 * s, WOOD()), 0, 0.008 * s, 0));
  const c = cyl(0.03 * s, 0.13 * s, BRASS()); c.rotation.z = Math.PI / 2; g.add(at(c, 0, 0.05 * s, -0.012 * s));
  for (let i = 0; i < 22; i++) { const a = i * 2.4, p = box(0.004 * s, 0.006 * s, 0.004 * s, DARK()); g.add(at(p, (-0.055 + (i % 11) * 0.011) * s, 0.05 * s + Math.cos(a) * 0.032 * s, (-0.012 + Math.sin(a) * 0.032) * s)); }
  for (let i = 0; i < 9; i++) g.add(at(box(0.009 * s, 0.003 * s, 0.045 * s, mat('#c9ced3', { m: 0.7, r: 0.3 })), (-0.05 + i * 0.0125) * s, 0.055 * s, 0.032 * s));
  const k = ringOf(0.018 * s, 0.005 * s, BRASS()); k.rotation.y = Math.PI / 2; g.add(at(k, 0.098 * s, 0.05 * s, -0.012 * s));
  return g;
}
function kitInside(o) { // המזוודה של נתנאל: נראה חשוד, ותמים לגמרי
  const g = new THREE.Group(), cu = mat('#b8733a', { m: 0.5, r: 0.4 }), st = mat('#c5cbd0', { m: 0.6, r: 0.35 });
  g.add(at(box(0.57, 0.02, 0.38, mat('#7a5a3c', { r: 0.9, m: 0 })), 0, 0.045, 0));
  for (const [x, z, h] of [[-0.12, 0.02, 0.05], [0.02, 0.02, 0.05], [0.12, 0.02, 0.05]]) g.add(at(box(0.008, h, 0.36, WOOD()), x, 0.07, z)); // מחיצות
  for (let i = 0; i < 4; i++) { const x = -0.235 + (i % 2) * 0.08, z = -0.11 + Math.floor(i / 2) * 0.11; g.add(at(lying(cyl(0.028, 0.06, cu)), x, 0.085, z)); g.add(at(lying(cyl(0.031, 0.02, st)), x, 0.085, z + 0.03)); g.add(at(lying(cyl(0.005, 0.03, st)), x, 0.085, z + 0.052)); } // מנועים
  for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) { const r = ringOf(0.016 + i * 0.003, 0.0032, st); g.add(at(r, -0.05 + (i - 1) * 0.044, 0.078, -0.13 + j * 0.012 + i * 0.03)); } // קפיצים
  for (const [c, x, z, r] of [['#c8322b', -0.06, 0.09, 0.036], ['#2f6fb0', -0.04, 0.12, 0.03], ['#e2b32c', -0.075, 0.13, 0.026]]) for (let j = 0; j < 3; j++) { const w = ringOf(r + j * 0.003, 0.0035, mat(c, { r: 0.6, m: 0 })); w.rotation.x = Math.PI / 2; g.add(at(w, x, 0.066 + j * 0.006, z)); } // חוטים
  ['#c8322b', '#e2b32c', '#2f6fb0', '#2f8f5a', '#7a4fa0'].forEach((c, i) => { const z = -0.14 + i * 0.05; const h = lying(cyl(0.009, 0.05, mat(c, { r: 0.4, m: 0 }))); h.rotation.set(0, 0, Math.PI / 2); g.add(at(h, 0.165, 0.08, z)); const b = cyl(0.0035, 0.075, st); b.rotation.z = Math.PI / 2; g.add(at(b, 0.225, 0.08, z)); }); // מברגים
  { const skin = mat('#e8b795', { r: 0.6, m: 0 }), L = new THREE.Group(); const a = cyl(0.022, 0.11, skin), b = cyl(0.018, 0.1, skin); a.rotation.z = 0.35; b.rotation.z = -0.2; L.add(at(a, 0, 0.05, 0)); L.add(at(b, 0.002, -0.045, 0)); L.add(at(sphere(0.022, skin), -0.012, 0.004, 0)); L.add(at(box(0.05, 0.03, 0.036, mat('#c8322b', { r: 0.4, m: 0 })), 0.022, -0.1, 0)); L.rotation.set(-Math.PI / 2, 0, -1.2); g.add(at(L, 0.2, 0.09, 0.135)); } // רגל של בובה
  if (o.drum !== false) { const d = drum(0.72); g.add(at(d, 0.07, 0.058, -0.02)); d.rotation.y = Math.PI / 2; }
  return g;
}
function lettersInside() { // ארבעים מכתבים בשתי שורות, קשורים בחוט, וזוג גרביים אחד
  const g = new THREE.Group(), r = seeded(77), pap = [PAPER, '#e9dcba', '#f5eedb', '#e3d3ab'].map((c) => mat(c, { r: 0.95, m: 0 }));
  for (let row = 0; row < 2; row++) for (let i = 0; i < 20; i++) { const b = box(0.21, 0.125 + r() * 0.012, 0.007, pap[(i + row) % 4]); b.rotation.x = -0.32 + (r() - 0.5) * 0.06; g.add(at(b, -0.165 + row * 0.225, 0.105, -0.165 + i * 0.0158)); }
  for (let row = 0; row < 2; row++) { const s = box(0.006, 0.004, 0.33, mat('#a8322a', { r: 0.8, m: 0 })); g.add(at(s, -0.165 + row * 0.225, 0.172, -0.02)); }
  const tex = letterTex(), f = plane(0.2, 0.123, tex, { r: 0.9, ds: true, e: 0.12 }); f.rotation.set(-0.95, 0, 0.05); g.add(at(f, -0.06, 0.195, 0.1)); // המכתב העליון: הכתובת
  const sock = mat('#80868c', { r: 0.95, m: 0 });
  for (const s of [0, 1]) { g.add(at(box(0.055, 0.03, 0.15, sock), 0.225 - s * 0.012, 0.075 + s * 0.032, -0.05 + s * 0.02)); g.add(at(box(0.055, 0.03, 0.05, mat('#5f656b', { r: 0.95, m: 0 })), 0.225 - s * 0.012, 0.076 + s * 0.032, 0.035 + s * 0.02)); }
  return g;
}
function suitcase(o) {
  const W = 0.62, D = 0.43, H = 0.19, g = new THREE.Group(), body = new THREE.Group(), c = mat(o.color || GREEN, { r: 0.55, m: 0.05 }), lin = mat('#cdb58a', { r: 0.95, m: 0 }), br = BRASS(), le = mat(LEATHER, { r: 0.7, m: 0 });
  // המגש: דפנות ותחתית (רואים פנימה), המכסה על ציר מאחור
  const B = H * 0.62; body.add(at(box(W, 0.02, D, c), 0, 0.01, 0)); body.add(at(box(W - 0.03, 0.006, D - 0.03, lin), 0, 0.024, 0));
  for (const s of [-1, 1]) { body.add(at(box(0.016, B, D, c), (s * (W - 0.016)) / 2, B / 2, 0)); body.add(at(box(W, B, 0.016, c), 0, B / 2, (s * (D - 0.016)) / 2)); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) body.add(at(box(0.05, 0.05, 0.05, br), x * (W / 2 - 0.022), 0.024, z * (D / 2 - 0.022)));
  const lid = new THREE.Group(); lid.position.set(0, B, -D / 2); body.add(lid); const T = H - B;
  lid.add(at(box(W, 0.016, D, c), 0, T - 0.008, D / 2)); for (const s of [-1, 1]) { lid.add(at(box(0.016, T, D, c), (s * (W - 0.016)) / 2, T / 2, D / 2)); lid.add(at(box(W, T, 0.016, c), 0, T / 2, D / 2 + (s * (D - 0.016)) / 2)); }
  lid.add(at(box(W - 0.035, 0.006, D - 0.035, lin), 0, T - 0.02, D / 2));
  for (const x of [-1, 1]) for (const z of [0.022, D - 0.022]) lid.add(at(box(0.05, 0.05, 0.05, br), x * (W / 2 - 0.022), T - 0.021, z));
  for (const x of [-0.17, 0.17]) { lid.add(at(box(0.036, 0.006, D + 0.008, le), x, T + 0.002, D / 2)); lid.add(at(box(0.036, T + 0.05, 0.006, le), x, T / 2 - 0.022, D + 0.004)); lid.add(at(box(0.05, 0.032, 0.012, br), x, -0.012, D + 0.008)); }
  { const s = box(0.2, 0.002, 0.007, mat('#d9ead9', { r: 0.8, m: 0 })); s.rotation.y = 0.5; lid.add(at(s, 0.02, T + 0.0015, D * 0.55)); const s2 = box(0.09, 0.002, 0.005, mat('#d9ead9', { r: 0.8, m: 0 })); s2.rotation.y = 0.62; lid.add(at(s2, 0.06, T + 0.0015, D * 0.68)); } // השריטה
  const h = ringOf(0.055, 0.011, le, Math.PI); h.rotation.x = Math.PI / 2; body.add(at(h, 0, B * 0.55, D / 2 + 0.004));
  let part = null;
  if (o.inside === 'kit') { part = kitInside(o); body.add(part); const p = plane(0.42, 0.28, planTex(), { r: 0.9, e: 0.14 }); p.rotation.set(Math.PI / 2, 0, 0); lid.add(at(p, 0, T - 0.026, D / 2)); }
  if (o.inside === 'letters') { part = lettersInside(); body.add(part); }
  if (part) part.visible = false;
  let y0 = 0;
  const cart = new THREE.Group();
  if (o.cart) { // עגלת נוסעים
    y0 = 0.42; const st = mat('#b9bfc5', { m: 0.6, r: 0.35 }), dk = DARK();
    cart.add(at(box(0.66, 0.03, 0.6, st), 0, y0 - 0.03, 0.02)); for (const x of [-0.29, 0.29]) { cart.add(at(box(0.03, 0.62, 0.03, st), x, 0.7, -0.29)); cart.add(at(box(0.03, 0.03, 0.62, st), x, 0.14, 0)); for (const z of [-0.26, 0.28]) { const w = cyl(0.07, 0.035, dk); w.rotation.z = Math.PI / 2; cart.add(at(w, x, 0.07, z)); cart.add(at(box(0.025, 0.28, 0.025, st), x, 0.26, z)); } }
    const bar = cyl(0.018, 0.62, mat('#c8322b', { r: 0.5, m: 0 })); bar.rotation.z = Math.PI / 2; cart.add(at(bar, 0, 1.0, -0.29)); g.add(cart);
  }
  g.add(body);
  if (o.up) { body.rotation.x = Math.PI / 2; at(body, 0, D / 2, -H / 2); body.rotation.x = -Math.PI / 2; at(body, 0, D / 2, H / 2 - 0.02); } else body.position.y = y0;
  if (o.empty) body.visible = false; // העגלה נשארה בלי המזוודה
  const size = o.up ? [W, D, H] : o.cart ? [0.66, y0 + H, 0.6] : [W, H, D];
  return { group: g, size, height: o.cart ? y0 + H : size[1], part: body, focus: { y: y0 + 0.14, z: 0 }, label: o.label, open(k) { lid.rotation.x = -k * 1.78; if (part) part.visible = k > 0.04; }, dispose: own(g) };
}
function carousel(o) {
  const g = new THREE.Group(), red = mat('#c8372d', { r: 0.4, m: 0.05 }), cr = mat('#f5ead0', { r: 0.6, m: 0 }), br = BRASS();
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; g.add(at(cyl(0.014, 0.09, br), Math.cos(a) * 0.17, 0.045, Math.sin(a) * 0.17)); }
  g.add(at(mesh(new THREE.CylinderGeometry(0.23, 0.24, 0.035, 28), red), 0, 0.108, 0)); g.add(at(mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.012, 28), cr), 0, 0.13, 0));
  const key = new THREE.Group(); key.add(lying(cyl(0.006, 0.05, br))); key.add(at(ringOf(0.017, 0.005, br), -0.013, 0, 0.04)); key.add(at(ringOf(0.017, 0.005, br), 0.013, 0, 0.04)); g.add(at(key, 0, 0.1, 0.25));
  const rot = new THREE.Group(); at(rot, 0, 0.137, 0); g.add(rot);
  rot.add(at(cyl(0.014, 0.3, br), 0, 0.15, 0));
  const roof = canvasTex(256, 32, (q, W, H) => { for (let i = 0; i < 16; i++) { q.fillStyle = i % 2 ? '#f7ecd2' : '#c8372d'; q.fillRect((i * W) / 16, 0, W / 16 + 1, H); } });
  const rm = new THREE.MeshStandardMaterial({ map: roof, roughness: 0.6 }), rf = mesh(new THREE.CylinderGeometry(0.012, 0.235, 0.11, 32, 1, true), rm); rm.side = THREE.DoubleSide; rf.userData.own.push(rm, roof); rot.add(at(rf, 0, 0.345, 0)); rot.add(at(sphere(0.018, br), 0, 0.41, 0));
  const cars = [], cs = ['#2f6fb0', '#e2b32c', '#f2f2ee', '#2f8f5a', '#e07a3a', '#7a4fa0'];
  cs.forEach((c, i) => {
    const a = (i / cs.length) * TAU, q = new THREE.Group(), b = mat(c, { r: 0.35, m: 0.1 });
    q.add(at(box(0.045, 0.026, 0.09, b), 0, 0.022, 0)); q.add(at(box(0.038, 0.022, 0.045, i === 2 ? mat('#c8372d', { r: 0.4 }) : mat('#cfe3ee', { r: 0.2, m: 0.1 })), 0, 0.044, 0.004));
    for (const x of [-0.022, 0.022]) for (const z of [-0.027, 0.027]) { const w = cyl(0.011, 0.008, DARK()); w.rotation.z = Math.PI / 2; q.add(at(w, x, 0.011, z)); }
    q.add(at(cyl(0.003, 0.24, br), 0, 0.17, 0)); at(q, Math.cos(a) * 0.165, 0, Math.sin(a) * 0.165); q.rotation.y = -a; rot.add(q); cars.push([q, a]);
  });
  const S = { on: !!o.on, a: 0.5, v: o.on ? 1 : 0, t: 0 };
  if (!o.on) { cars[0][0].rotation.z = 0.5; cars[0][0].position.y = 0.01; }
  rf.onBeforeRender = () => { // מסתובבת רק כשרואים אותה
    const n = performance.now(), dt = S.t ? Math.min(0.1, (n - S.t) / 1000) : 0; S.t = n;
    if (!S.on) return;
    S.v = Math.min(1, S.v + dt * 0.7); S.a += dt * 0.95 * S.v; rot.rotation.y = S.a; key.rotation.z = -S.a * 1.6;
    cars.forEach(([q], i) => { q.position.y = 0.018 + 0.016 * S.v * Math.sin(S.a * 3 + i * 2.1); q.rotation.z = 0; });
  };
  return { group: g, size: [0.48, 0.55, 0.48], height: 0.55, open(k) { if (k > 0.5) S.on = true; }, dispose: own(g) };
}
function toys(o) { // מדף הצעצועים. לפני: שבורים, עם פתק. אחרי: עומדים, והקרוסלה למעלה
  const g = new THREE.Group(), w = 1.7, d = 0.36, wd = mat('#e6cf9f', { r: 0.7, m: 0 }), ok = !!o.fixed;
  for (const s of [-1, 1]) g.add(at(box(0.04, 1.06, d, wd), (s * w) / 2, 0.53, 0)); for (const y of [0.08, 0.56, 1.05]) g.add(at(box(w + (y > 1 ? 0.08 : 0), 0.035, d + (y > 1 ? 0.04 : 0), wd), 0, y, 0)); g.add(at(box(w, 1.02, 0.015, mat('#8ec6a0', { r: 0.8, m: 0 })), 0, 0.55, -d / 2 + 0.01));
  const put = (q, x, y, tilt = 0, roll = 0) => { q.rotation.set(0, ok ? 0 : tilt * 0.6, ok ? 0 : roll); g.add(at(q, x, y, 0.02)); return q; };
  // בובת עץ (לפני: רגל אחת)
  { const q = new THREE.Group(), skin = mat('#e8b795', { r: 0.6, m: 0 }), bl = mat('#3f6fb5', { r: 0.7, m: 0 }); q.add(at(box(0.11, 0.13, 0.07, bl), 0, 0.2, 0)); q.add(at(sphere(0.055, skin), 0, 0.32, 0)); q.add(at(cyl(0.045, 0.04, mat('#c8322b', { r: 0.6, m: 0 })), 0, 0.375, 0)); for (const s of [-1, 1]) { const a = cyl(0.016, 0.13, skin); a.rotation.z = s * 0.5; q.add(at(a, s * 0.085, 0.2, 0)); if (s > 0 || ok) { q.add(at(cyl(0.02, 0.13, skin), s * 0.03, 0.075, 0)); q.add(at(box(0.04, 0.025, 0.06, mat('#c8322b', { r: 0.4, m: 0 })), s * 0.03, 0.012, 0.012)); } } for (const s of [-1, 1]) q.add(at(sphere(0.006, DARK()), s * 0.018, 0.325, 0.052)); put(q, -0.55, 0.58, 0.3, -0.16); }
  // רובוט פח
  { const q = new THREE.Group(), t = mat('#9fb4c2', { r: 0.35, m: 0.35 }), r = mat('#c8322b', { r: 0.4, m: 0 }); q.add(at(box(0.15, 0.16, 0.1, t), 0, 0.17, 0)); q.add(at(box(0.1, 0.085, 0.085, t), 0, 0.3, 0)); q.add(at(cyl(0.004, 0.06, r), 0, 0.37, 0)); q.add(at(sphere(0.012, r), 0, 0.4, 0)); for (const s of [-1, 1]) { q.add(at(box(0.045, 0.09, 0.06, t), s * 0.042, 0.045, 0)); const a = box(0.03, 0.12, 0.04, r); a.rotation.z = !ok && s > 0 ? 2.2 : s * 0.12; q.add(at(a, s * 0.095, !ok && s > 0 ? 0.24 : 0.17, 0)); q.add(at(sphere(0.012, mat('#ffd35c', { e: 0xffb52e, ei: ok ? 0.9 : 0 })), s * 0.022, 0.305, 0.043)); } q.add(at(box(0.07, 0.03, 0.006, mat('#ffd35c', { r: 0.4 })), 0, 0.19, 0.052)); put(q, -0.08, 0.58, -0.3, 0.1); }
  // ספינה
  { const q = new THREE.Group(), b = mat('#2f6fb0', { r: 0.45, m: 0 }); q.add(at(box(0.3, 0.07, 0.1, b), 0, 0.045, 0)); q.add(at(box(0.13, 0.07, 0.075, mat('#f5ead0', { r: 0.6, m: 0 })), 0, 0.115, 0)); const f = cyl(0.022, 0.09, mat('#c8322b', { r: 0.4, m: 0 })); if (!ok) { f.rotation.z = 1.3; q.add(at(f, 0.17, 0.02, 0.09)); } else q.add(at(f, 0.02, 0.19, 0)); put(q, 0.46, 0.58, 0.25, 0.12); }
  // קטר גדול ודובון
  { const q = new THREE.Group(), r = mat('#2f8f5a', { r: 0.4, m: 0 }), dk = DARK(); q.add(at(box(0.3, 0.05, 0.12, dk), 0, 0.065, 0)); const c = cyl(0.055, 0.19, r); c.rotation.z = Math.PI / 2; q.add(at(c, 0.05, 0.14, 0)); q.add(at(box(0.09, 0.15, 0.12, r), -0.1, 0.165, 0)); q.add(at(cyl(0.017, 0.07, dk), 0.11, 0.215, 0)); [[-0.1, 1], [0.0, 1], [0.1, ok ? 1 : 0]].forEach(([x, on], i) => { const wv = cyl(0.045, 0.02, mat('#c8322b', { r: 0.4, m: 0 })); if (on) { wv.rotation.x = Math.PI / 2; q.add(at(wv, x, 0.045, 0.07)); } else q.add(at(wv, x + 0.12 + i * 0.01, 0.01, 0.1)); }); put(q, -0.42, 0.1, 0.15, -0.09); }
  { const q = new THREE.Group(), f = mat('#a87546', { r: 0.95, m: 0 }), l = mat('#ead7b8', { r: 0.95, m: 0 }); const b = sphere(0.09, f); b.scale.y = 0.2; q.add(at(b, 0, 0.1, 0)); q.add(at(sphere(0.07, f), 0, 0.25, 0)); for (const s of [-1, 1]) { q.add(at(sphere(0.026, f), s * 0.055, 0.31, 0)); q.add(at(sphere(0.034, f), s * 0.06, 0.03, 0.06)); q.add(at(sphere(0.007, DARK()), s * 0.025, 0.265, 0.066)); q.add(at(sphere(0.03, f), s * 0.09, 0.13, 0.03)); } q.add(at(sphere(0.026, l), 0, 0.235, 0.055)); put(q, 0.32, 0.1, -0.2, ok ? 0 : 0.35); }
  if (!ok) { const tex = canvasTex(256, 96, (q, W, H) => { q.fillStyle = '#fff3a8'; q.fillRect(0, 0, W, H); text(q, 'לתיקון', W / 2, H / 2, 56, '#6a3b1a', 900); }); const p = plane(0.3, 0.112, tex, { r: 0.9, e: 0.1 }); p.rotation.z = -0.04; g.add(at(p, 0, 1.0, d / 2 + 0.035)); }
  const C = ok ? carousel({ on: true }) : null; if (C) g.add(at(C.group, 0.1, 1.068, 0));
  return { group: g, size: [w, 1.07, d], height: 1.07, dispose: own(g) };
}
function board(o) { // לוח שח. open(k) — הצריח הלבן זז שתי משבצות. lay — אחרי כמה מהלכים (החיילים במקום אחר)
  const g = new THREE.Group(), S = 0.4, c = S / 8, H = 0.03, tex = canvasTex(256, 256, (q, W) => { for (let i = 0; i < 64; i++) { q.fillStyle = (i + (i >> 3)) % 2 ? '#7a4f2e' : '#ecd9b0'; q.fillRect(((i % 8) * W) / 8, ((i >> 3) * W) / 8, W / 8, W / 8); } });
  g.add(at(box(S + 0.04, H, S + 0.04, mat('#4d2f1a', { r: 0.6, m: 0 })), 0, H / 2, 0)); const f = plane(S, S, tex, { r: 0.55, e: 0.08 }); f.rotation.x = -Math.PI / 2; g.add(at(f, 0, H + 0.001, 0));
  const M = [mat('#f4ead2', { r: 0.4, m: 0 }), mat('#33231a', { r: 0.4, m: 0.05 })], px = (i) => (i - 3.5) * c;
  const pc = (kind, w, i, j) => {
    const q = new THREE.Group(), m = M[w], h = { p: 0.04, r: 0.05, n: 0.055, b: 0.062, q: 0.072, k: 0.08 }[kind];
    q.add(at(mesh(new THREE.CylinderGeometry(0.012, 0.019, 0.012, 10), m), 0, 0.006, 0)); q.add(at(mesh(new THREE.CylinderGeometry(kind === 'r' ? 0.013 : 0.007, 0.014, h - 0.012, 8), m), 0, h / 2, 0));
    if (kind === 'r') for (let a = 0; a < 4; a++) q.add(at(box(0.008, 0.01, 0.008, m), Math.cos(a * 1.571) * 0.011, h + 0.005, Math.sin(a * 1.571) * 0.011)); else if (kind === 'n') { const b = box(0.014, 0.024, 0.032, m); b.rotation.x = -0.4; q.add(at(b, 0, h, 0.006)); } else q.add(at(sphere(kind === 'p' ? 0.011 : 0.012, m), 0, h, 0));
    if (kind === 'k') { q.add(at(box(0.004, 0.02, 0.004, m), 0, h + 0.016, 0)); }
    g.add(at(q, px(i), H, px(j))); return q;
  };
  const L = o.lay ? [['k', 0, 6, 7], ['r', 0, 3, 3], ['n', 0, 5, 4], ['p', 0, 5, 6], ['p', 0, 6, 6], ['p', 0, 0, 5], ['k', 1, 6, 0], ['q', 1, 3, 1], ['r', 1, 4, 0], ['p', 1, 5, 1], ['p', 1, 6, 1], ['p', 1, 1, 2]]
    : [['k', 0, 6, 7], ['q', 0, 3, 6], ['b', 0, 2, 4], ['n', 0, 5, 5], ['p', 0, 0, 6], ['p', 0, 1, 6], ['p', 0, 4, 4], ['p', 0, 5, 6], ['p', 0, 6, 6], ['k', 1, 6, 0], ['q', 1, 3, 1], ['r', 1, 0, 0], ['b', 1, 4, 2], ['n', 1, 2, 2], ['p', 1, 0, 1], ['p', 1, 4, 3], ['p', 1, 5, 1], ['p', 1, 6, 1]];
  for (const a of L) pc(...a);
  const rook = o.lay ? null : pc('r', 0, 7, 4);
  if (o.sign) { const t = canvasTex(320, 128, (q, W, h) => { q.fillStyle = '#fbf6e6'; q.fillRect(0, 0, W, h); q.strokeStyle = '#8d2f27'; q.lineWidth = 8; q.strokeRect(6, 6, W - 12, h - 12); text(q, o.sign, W / 2, h / 2 + 3, 58, '#8d2f27', 900); }), p = plane(0.21, 0.084, t, { r: 0.9, e: 0.12 }); p.rotation.x = -0.35; g.add(at(p, 0, 0.045, S / 2 + 0.075)); g.add(at(box(0.21, 0.01, 0.05, mat('#4d2f1a', { r: 0.7, m: 0 })), 0, 0.005, S / 2 + 0.065)); }
  return { group: g, size: [S + 0.04, 0.12, S + 0.04], height: 0.12, open(k) { if (!rook) return; const e = ease(clamp(k, 0, 1)); rook.position.x = px(7 - 2 * e); rook.position.y = H + Math.sin(e * Math.PI) * 0.06; }, dispose: own(g) };
}

function chair() {
    const c = new THREE.Group(), dk = DARK(), bl = mat('#2f5f8a', { r: 0.9, m: 0 }); c.add(at(cyl(0.025, 0.42, dk), 0, 0.22, 0)); for (let i = 0; i < 5; i++) { const b = box(0.26, 0.025, 0.035, dk); b.rotation.y = i * 1.257; c.add(at(b, Math.cos(i * 1.257) * 0.13, 0.04, -Math.sin(i * 1.257) * 0.13)); } c.add(at(box(0.44, 0.06, 0.42, bl), 0, 0.43, 0)); c.add(at(box(0.42, 0.44, 0.05, bl), 0, 0.76, -0.22));
    return c;
}
registerProps({
  ss_case: suitcase, ss_carousel: carousel, ss_toys: toys, ss_chess: board,
  ss_drum: (o) => { const g = drum(1.15); void o; return { group: g, size: [0.2, 0.1, 0.12], height: 0.1, dispose: own(g) }; },
  // שולחן העבודה בחדר המשחקים: מגירה, מנורה דולקת ושקע
  ss_bench: () => {
    const g = new THREE.Group(), w = 2.3, d = 0.64, h = 0.72, wd = mat('#c99a62', { r: 0.7, m: 0 }), dk = mat('#8a5f38', { r: 0.8, m: 0 });
    g.add(at(box(w, 0.045, d, wd), 0, h - 0.022, 0)); for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(at(box(0.06, h - 0.045, 0.06, dk), x * (w / 2 - 0.07), (h - 0.045) / 2, z * (d / 2 - 0.06))); g.add(at(box(w - 0.14, 0.1, 0.02, dk), 0, h - 0.1, d / 2 - 0.05));
    const st = mat('#c8322b', { r: 0.4, m: 0.1 }), L = new THREE.Group(); L.add(at(cyl(0.06, 0.02, st), 0, 0.01, 0)); const a = cyl(0.009, 0.34, st); a.rotation.x = 0.25; L.add(at(a, 0, 0.18, 0.04)); const s = mesh(new THREE.CylinderGeometry(0.025, 0.075, 0.09, 16, 1, true), mat('#c8322b', { r: 0.4, ds: true })); s.rotation.x = -0.5; L.add(at(s, 0, 0.35, 0.11)); L.add(at(sphere(0.028, mat('#fff1c4', { e: 0xffdf9a, ei: 1.6 })), 0, 0.335, 0.115)); g.add(at(L, -0.36, h, -0.22));
    return { group: g, size: [w, h, d], height: h, dispose: own(g) };
  },
  ss_chair: () => { const g = chair(); return { group: g, size: [0.44, 0.98, 0.44], height: 0.98, dispose: own(g) }; }, // הכיסא שחיכה עשרים שנה
  // עמדת השומר: שולחן נמוך, לוחית "אבטחה", וכיסא. note — פתק כשהעמדה ריקה
  ss_desk: (o) => {
    const g = new THREE.Group(), w = 1.7, d = 0.62, h = 0.76, wd = mat('#8a5a33', { r: 0.6, m: 0 }), tp = mat('#2f6f74', { r: 0.4, m: 0.05 });
    g.add(at(box(w, 0.045, d, tp), 0, h - 0.022, 0)); g.add(at(box(w - 0.06, h - 0.06, 0.03, wd), 0, (h - 0.045) / 2, d / 2 - 0.05)); for (const s of [-1, 1]) g.add(at(box(0.035, h - 0.045, d - 0.06, wd), s * (w / 2 - 0.05), (h - 0.045) / 2, 0));
    const t = canvasTex(512, 128, (q, W, H) => { q.fillStyle = '#17474f'; q.fillRect(0, 0, W, H); text(q, 'אבטחה · כניסה', W / 2, H / 2 + 4, 66, '#ffffff', 800); }), p = plane(0.9, 0.225, t, { r: 0.7, e: 0.12 }); g.add(at(p, 0, 0.44, d / 2 - 0.03));
    g.add(at(chair(), -0.32, 0, -0.72));
    if (o.note) { const n = canvasTex(384, 224, (q, W, H) => { q.fillStyle = '#fff3a8'; q.fillRect(0, 0, W, H); text(q, 'אני בחוץ.', W / 2, H * 0.32, 66, '#3b2a18', 900); text(q, 'זה התור שלי.', W / 2, H * 0.7, 60, '#3b2a18', 800); }), q = plane(0.36, 0.21, n, { r: 0.9, e: 0.15, ds: true }); q.rotation.x = -0.4; g.add(at(q, 0, h + 0.1, 0.12)); }
    return { group: g, size: [w, h, d], height: h, dispose: own(g) };
  },
  // תיבת דואר אדומה; open — המכתב מחליק לפתח והכנף נסגרת אחריו
  ss_mailbox: () => {
    const g = new THREE.Group(), r = mat('#c4281f', { r: 0.4, m: 0.1 }), dk = mat('#5f1410', { r: 0.7, m: 0 }), y = 1.12;
    g.add(at(mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.09, 24), dk), 0, 0.045, 0)); g.add(at(mesh(new THREE.CylinderGeometry(0.235, 0.235, 1.2, 24), r), 0, 0.68, 0)); g.add(at(mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.05, 24), r), 0, 1.3, 0)); const dome = sphere(0.255, r); dome.scale.y = 0.22; g.add(at(dome, 0, 1.325, 0));
    g.add(at(box(0.3, 0.13, 0.06, r), 0, y, 0.225)); g.add(at(box(0.24, 0.032, 0.012, mat('#1b0a08', { r: 0.9, m: 0 })), 0, y, 0.252));
    const flap = new THREE.Group(); flap.add(at(box(0.26, 0.05, 0.008, mat('#d9b04f', { m: 0.4, r: 0.4 })), 0, -0.02, 0)); g.add(at(flap, 0, y + 0.03, 0.262));
    const t = canvasTex(256, 128, (q, W, H) => { q.fillStyle = '#c4281f'; q.fillRect(0, 0, W, H); text(q, 'דואר', W / 2, H / 2 + 4, 84, '#fff3d6', 900); }), p = plane(0.26, 0.13, t, { r: 0.5, e: 0.2 }); g.add(at(p, 0, 0.86, 0.241));
    const lt = letterTex(), l = plane(0.2, 0.12, lt, { ds: true, r: 0.9, e: 0.12 }), L = new THREE.Group(); l.rotation.x = -Math.PI / 2 + 0.12; L.add(l); L.visible = false; g.add(L);
    return { group: g, size: [0.54, 1.38, 0.54], height: 1.38, focus: { y, z: 0.27 }, open(k) { L.visible = k > 0.02 && k < 0.97; at(L, 0, y + 0.004 - 0.09 * (1 - ease(clamp(k * 1.6, 0, 1))), 0.68 - 0.61 * ease(k)); flap.rotation.x = -1.15 * Math.sin(Math.min(1, k * 1.02) * Math.PI * 0.94); }, dispose: own(g) };
  },
  // מגש עם שתי כוסות תה
  ss_tea: () => {
    const g = new THREE.Group(), gl = mat('#c77b34', { r: 0.15, m: 0.05 }), wt = mat('#f6f4ee', { r: 0.3, m: 0 });
    g.add(at(box(0.34, 0.014, 0.2, mat('#b9bfc5', { m: 0.5, r: 0.35 })), 0, 0.007, 0));
    for (const s of [-1, 1]) { g.add(at(mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.085, 16), wt), s * 0.075, 0.057, 0)); g.add(at(mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.004, 16), gl), s * 0.075, 0.099, 0)); const h = ringOf(0.02, 0.005, wt); g.add(at(h, s * 0.118, 0.056, 0)); }
    const st = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, depthWrite: false });
    const puffs = []; for (let i = 0; i < 6; i++) { const p = mesh(new THREE.SphereGeometry(0.013, 6, 5), st); puffs.push(p); g.add(at(p, 0, 0.1, 0)); } puffs[0].userData.own.push(st);
    puffs[0].onBeforeRender = () => { const t = performance.now() / 1000; puffs.forEach((p, i) => { const k = (t * 0.35 + i / 3) % 1, s = i % 2 ? 1 : -1; p.position.set(s * 0.075 + Math.sin(t * 1.3 + i) * 0.008, 0.11 + k * 0.13, 0); p.scale.setScalar(0.6 + k * 1.1); if (k > 0.85) p.scale.setScalar(0.01); }); };
    return { group: g, size: [0.34, 0.12, 0.2], height: 0.12, dispose: own(g) };
  },
  // ספסל עץ עם מקום ללוח באמצע
  ss_seat: () => {
    const g = new THREE.Group(), w = 2.1, wd = mat('#9a6336', { r: 0.75, m: 0 }), ir = mat('#33383d', { r: 0.5, m: 0.4 });
    for (let i = 0; i < 4; i++) g.add(at(box(w, 0.035, 0.095, wd), 0, 0.445, -0.17 + i * 0.112)); for (let i = 0; i < 3; i++) { const b = box(w, 0.09, 0.03, wd); b.rotation.x = -0.14; g.add(at(b, 0, 0.6 + i * 0.125, -0.25 - i * 0.018)); }
    for (const x of [-0.85, 0.85]) { g.add(at(box(0.06, 0.43, 0.06, ir), x, 0.215, 0.13)); g.add(at(box(0.06, 0.92, 0.06, ir), x, 0.46, -0.235)); g.add(at(box(0.06, 0.05, 0.44, ir), x, 0.41, -0.04)); }
    return { group: g, size: [w, 0.9, 0.55], height: 0.9, dispose: own(g) };
  },
});

// ---------- תוספות קטנות לשלבים ----------
const CASE = { kind: 'ss_case', up: true, label: 'המזוודה' };
export const HOOKS = {
  // פתיחת המזוודה: העגלה שעמדה שם (סימן בעולם) מפנה את מקומה לזו של השלב; וכשיוסף מרים — היא מנגנת
  'ss_suitcase.s2': {
    enter(M, s, st, E) { E.setFlag('ss_suitcase.opened', true); if (st.prop) st.prop.group.traverse((x) => { x.userData.tcShadowSet = true; }); },
    exit(M, s, st, E) { if (st.took) { E.play('ss_tune_bit'); giveHand(E, CASE); } },
  },
  // השיחה עם פוגל מהאולם: הטלפון ליד האוזן כל זמן השורות שלה
  'ss_suitcase.kalman': {
    tick(M, s, st, E) {
      const a = st.busy != null ? s.acts[st.busy] : null, on = !!(st.speaking && a && a.phone);
      if (on !== !!st.phoning) { st.phoning = on; K.setPose(E, on ? 'phone' : null, { prop: null }); }
      return undefined;
    },
  },
};

// ---------- בתוך בית החולים: הדברים של הסיפור הם מוצקים, והקרוסלה שעל המדף מנגנת ----------
let ctx = null, sub = null, tuneT = 0;
const SEAT = { x: 2643.6, z: 1272.9 }; // הספסל שבחוץ (world בקובץ הסיפור)
const DESK = { x: 4.0, z: -2.65, hw: 0.36, hd: 0.9, top: 0.8 }, BENCH = { x: -6.55, z: -18.75, hw: 0.36, hd: 1.18, top: 0.8 }, SHELF = { x: -4.1, z: -15.85, hw: 0.88, hd: 0.22, top: 1.1 };
export const WORLD = {
  init(c) { ctx = c; registerTune(); },
  tick(dt) {
    if (!ctx) return;
    const C = ctx.api('city'), RM = C && C.rooms ? C.rooms() : null, M = ctx.api('missions');
    if (!RM || !M || !M.isDone) return;
    const act = () => { const a = M.active && M.active(); return !!a && a.id === 'ss_suitcase'; }, done = () => M.isDone('ss_suitcase');
    if (!sub && RM.onEnter) sub = RM.onEnter('hospital', (R) => { if (!act() && !done()) return; for (const [si, b] of [[0, DESK], [1, BENCH], [1, SHELF]]) R.walker.addBox(si, { ...b, c: 1, s: 0 }); });
    // פוגל שנשאר בטרמינל אחרי שהסיפור נגמר בבית החולים: דמות אחת בעולם, ולכן מפנים אותו כשאין מי שרואה — והסימן בונה אותו על הספסל
    if (done() && M.flag('ss_suitcase.way') === 'desk') {
      const N = K.npcOf({ api: ctx.api }), g = N && N.get('ss_fogel'), p = ctx.api('player').position();
      if (g && Math.hypot(g.x - SEAT.x, g.z - SEAT.z) > 15 && p && Math.hypot(g.x - p.x, g.z - p.z) > 70) N.despawn('ss_fogel');
    }
    if (RM.building() !== 'hospital' || !done() || RM.room() !== 'play') { tuneT = Math.min(tuneT, 1.5); return; }
    if ((tuneT -= dt) <= 0) { tuneT = 21; ctx.api('audio').play('ss_tune', { volume: 0.4 }); }
  },
  dispose() { if (sub) sub(); sub = null; ctx = null; },
};
