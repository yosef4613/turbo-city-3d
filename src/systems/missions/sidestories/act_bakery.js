// "שתי מאפיות" (data/story/side/bakery.json): החפצים, הפעולות שרואים (נגיסה, לישה, גלגול, תנור, דף קרוע), והסימנים בשוק אחרי הסיום.
// שני חלקים שעובדים מאותה טבלה (FX):
//   · בתוך השוק — שלב room רגיל; HOOKS מוסיף לו: act.fx (מה רואים בזמן העבודה) ו-vis (חפצים שנגזרים ממה שכבר נעשה, גם אחרי טעינה)
//   · ברחוב — bk_street: פעולות לפי הסדר ליד מקום אחד. at: המקום והכיוון; acts[].at / vis[].at — [ימינה, קדימה] ביחס אליו
//   vis: [{ id, prop, at, y, from?: שם פעולה, upTo?: שם פעולה, if? }] · act: { n: שם, fx, sec, doing, text, hint, r?, group?, auto?, lines }
import * as THREE from 'three';
import { registerProps, canvasTex, text, plane, makeProp } from '../actions/props.js';
import { mat, box, cyl, sphere, groundY } from '../jobs/fx.js';
import { REAL as K, KEY } from '../actions/real.js';
import { giveHand, dropHand, here } from '../actions/kit.js';
import { cut } from '../actions/ch1_rooms.js';
import { condOk } from './cond.js';
import { registerMark } from './world.js';
import { roomLook } from './act_room.js';

const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const part = (k, a, b) => ease((k - a) / (b - a));
const own = (g) => () => g.traverse((x) => { for (const d of x.userData.own || []) d.dispose(); });
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const mine = (geo, m) => { const o = new THREE.Mesh(geo, m); o.userData.own = [geo]; return o; };

// ---------- ציור ----------
const CRUST = '#b8712c', GOLD = '#d9973f', CINN = '#5c2f14', RAW = '#f0dcb0', WOOD = '#8a5a2f', WOOD2 = '#6b4322', STEEL = '#aeb4b8';
// חתך של עוגת קינמון: ספירלה חומה בבצק
function swirl(q, W, H, dough, line, turns = 3.1) {
  q.fillStyle = dough; q.fillRect(0, 0, W, H);
  q.strokeStyle = line; q.lineWidth = W * 0.062; q.lineCap = 'round'; q.beginPath();
  for (let i = 0; i <= 130; i++) { const a = (i / 130) * turns * TAU, r = (i / 130) * 0.44, x = W / 2 + Math.cos(a) * r * W, y = H / 2 + Math.sin(a) * r * H; if (i) q.lineTo(x, y); else q.moveTo(x, y); }
  q.stroke();
}
let ROLL = null;
const rollTex = () => ROLL || (ROLL = { raw: canvasTex(128, 128, (q, W, H) => swirl(q, W, H, '#f3e2b8', '#8a5227')), done: canvasTex(128, 128, (q, W, H) => swirl(q, W, H, '#dc9c44', '#54290f')) });
// שבלול קינמון; bake(k) — מנא לזהוב
function roll(r = 0.075, h = 0.06) {
  const g = new THREE.Group(), T = rollTex();
  const side = new THREE.MeshStandardMaterial({ color: RAW, roughness: 0.7 }), top = new THREE.MeshStandardMaterial({ map: T.raw, roughness: 0.6 }), top2 = new THREE.MeshStandardMaterial({ map: T.done, roughness: 0.45, transparent: true, opacity: 0 });
  const geo = new THREE.CylinderGeometry(r, r * 1.04, h, 18), cap = new THREE.CircleGeometry(r * 0.98, 20).rotateX(-PI / 2), body = new THREE.Mesh(geo, side), a = new THREE.Mesh(cap, top), b = new THREE.Mesh(cap, top2);
  body.position.y = h / 2; a.position.y = h + 0.002; b.position.y = h + 0.004; b.visible = false; g.add(body, a, b);
  g.userData.own = [geo, cap, side, top, top2];
  const c0 = new THREE.Color(RAW), c1 = new THREE.Color('#c07c30');
  return { g, bake(k) { const u = 1 + 0.35 * k; side.color.copy(c0).lerp(c1, k); top2.opacity = k; b.visible = k > 0.02; body.scale.y = u; body.position.y = (h / 2) * u; a.position.y = h * u + 0.002; b.position.y = h * u + 0.004; } };
}
// עוגת קינמון שלמה (כיכר מתוקה), החתך פונה ימינה
function loaf(len = 0.34) {
  const g = new THREE.Group(), L = mat(CRUST, { r: 0.5, m: 0 }), D = mat(CINN, { r: 0.6, m: 0 }), Gd = mat(GOLD, { r: 0.5, m: 0 });
  g.add(at(box(len, 0.1, 0.15, L), 0, 0.05, 0));
  const n = Math.round(len / 0.06);
  for (let i = 0; i < n; i++) { const s = sphere(0.5, i % 2 ? Gd : L); s.scale.set(0.085, 0.09, 0.17); s.rotation.y = i % 2 ? 0.5 : -0.5; g.add(at(s, -len / 2 + 0.03 + i * 0.06, 0.105, 0)); const d = box(0.014, 0.012, 0.15, D); d.rotation.y = i % 2 ? 0.7 : -0.7; g.add(at(d, -len / 2 + 0.055 + i * 0.06, 0.145, 0)); }
  const f = plane(0.14, 0.12, canvasTex(128, 128, (q, W, H) => swirl(q, W, H, '#e8bb6c', '#5c2f14', 2.6)), { r: 0.8 }); f.rotation.y = PI / 2; g.add(at(f, len / 2 + 0.002, 0.065, 0));
  return g;
}

// ---------- הדף של אבא ----------
const PW = 0.5, PH = 0.42, HW = 0.3, IN = 43; // HW — רוחב הלוח של חצי (עם שוליים שקופים); IN — הקרע, בפיקסלים מהשפה הפנימית
const JAG = [0, 18, -14, 22, -20, 8, -16, 20, -6, 14, -20, 4];
const HALF = { // צד ימין — הבצק (גצל), צד שמאל — המילוי (שמחה). השורה התחתונה ממשיכה מחצי לחצי
  dough: { t: 'הבצק', l: ['קילו קמח, חמאה', 'ללוש עד שהיד נרדמת', 'לחכות. ועוד לחכות'], end: 'את המגש' },
  fill: { t: 'המילוי', l: ['קינמון, סוכר חום', 'קליפה של תפוז אחד', 'לא להתקמצן'], end: 'מוציאים שניים' },
};
function halfTex(side, copy) {
  return canvasTex(512, 716, (q, W, H) => {
    const R = side === 'dough', n = JAG.length - 1, edge = (i) => (R ? IN : W - IN) + JAG[i];
    q.clearRect(0, 0, W, H); q.beginPath();
    if (copy) q.rect(30, 6, W - 60, H - 12);
    else { q.moveTo(R ? W - 6 : 6, 6); for (let i = 0; i <= n; i++) q.lineTo(edge(i), 6 + ((H - 12) * i) / n); q.lineTo(R ? W - 6 : 6, H - 6); q.closePath(); }
    q.save(); q.clip();
    q.fillStyle = copy ? '#fbfaf4' : '#ecd9a8'; q.fillRect(0, 0, W, H);
    if (!copy) { q.fillStyle = 'rgba(140,90,30,0.13)'; for (const [x, y, r] of [[90, 130, 60], [400, 540, 90], [260, 350, 45]]) { q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill(); } }
    q.strokeStyle = 'rgba(90,120,160,0.25)'; q.lineWidth = 2; for (let y = 160; y < H - 20; y += 80) { q.beginPath(); q.moveTo(0, y); q.lineTo(W, y); q.stroke(); }
    const d = HALF[side], ink = copy ? '#1f4f9a' : '#4a2a12', cx = W / 2 + (R ? 14 : -14);
    text(q, d.t, cx, 84, 84, ink, 900); d.l.forEach((s, i) => text(q, s, cx, 210 + i * 98, 43, ink, 700));
    q.strokeStyle = ink; q.lineWidth = 3; q.beginPath(); q.moveTo(0, 534); q.lineTo(W, 534); q.stroke();
    text(q, d.end, R ? W * 0.45 : W * 0.44, 618, R ? 60 : 54, ink, 900);
    q.restore();
    q.strokeStyle = copy ? 'rgba(0,0,0,0.25)' : 'rgba(120,80,30,0.8)'; q.lineWidth = 4; q.stroke();
  });
}
const halfMesh = (side, copy) => { const m = plane(HW, PH, halfTex(side, copy), { ds: true, transparent: true, r: 0.92, e: 0.1 }); m.rotation.x = -PI / 2; return m; };
// שני החצאים; open(k) — מתקרבים ונצמדים. stand — עומד זקוף על לוח
function page(o) {
  const g = new THREE.Group(), a = new THREE.Group(), b = new THREE.Group(); a.add(halfMesh('dough')); b.add(halfMesh('fill')); g.add(a, b);
  const set = (k) => { const e = ease(k), d = 0.2 * (1 - e); a.position.set(PW / 4 + d, 0.012, 0.03 * (1 - e)); b.position.set(-PW / 4 - d, 0.015, -0.03 * (1 - e)); a.rotation.y = -0.16 * (1 - e); b.rotation.y = 0.2 * (1 - e); };
  set(o.joined ? 1 : 0);
  if (o.stand) { const h = new THREE.Group(); g.remove(a, b); h.add(a, b, at(box(PW + 0.12, 0.012, PH + 0.07, mat(WOOD2, { r: 0.7, m: 0 })), 0, 0, 0)); h.rotation.x = PI / 2 - 0.12; h.position.y = PH / 2 + 0.03; g.add(h); }
  return { group: g, size: [PW, o.stand ? PH : 0.02, o.stand ? 0.1 : PH], height: o.stand ? PH + 0.06 : 0.02, flat: true, open: set, dispose: own(g) };
}

// ---------- דוכן "חצי חצי" ----------
const STANDS = new Set(); // הדוכן שעומד עכשיו בעולם — כדי שתליית השלט תזיז אותו עצמו
function stand() {
  const g = new THREE.Group(), W = 2.7, D = 0.95, wd = mat(WOOD, { r: 0.75, m: 0 }), dk = mat(WOOD2, { r: 0.75, m: 0 }), A = mat('#c0562a', { r: 0.8, m: 0 }), B = mat('#2f6f8a', { r: 0.8, m: 0 }), wh = mat('#fbf3dd', { r: 0.8, m: 0 });
  // חזית: חצי אחד כתום וחצי אחד כחול, ומשטח אחד
  for (const s of [-1, 1]) { g.add(at(box(W / 2, 0.86, 0.06, s > 0 ? A : B), (s * W) / 4, 0.43, D / 2)); g.add(at(box(0.06, 0.86, D, dk), (s * W) / 2, 0.43, 0)); }
  g.add(at(box(W + 0.12, 0.06, D + 0.12, wd), 0, 0.89, 0)); g.add(at(box(0.03, 0.8, 0.075, wh), 0, 0.43, D / 2 + 0.005));
  for (const x of [-W / 2 + 0.03, W / 2 - 0.03]) for (const z of [-D / 2 + 0.03, D / 2 - 0.03]) g.add(at(box(0.06, 2.35, 0.06, dk), x, 1.17, z));
  for (let i = 0; i < 12; i++) { const w = (W + 0.3) / 12, x = -(W + 0.3) / 2 + w * (i + 0.5), m = i % 2 ? wh : i < 6 ? B : A, p = box(w, 0.03, D + 0.55, m); p.rotation.x = 0.2; g.add(at(p, x, 2.42, 0.08)); g.add(at(box(w, 0.16, 0.02, m), x, 2.22, D / 2 + 0.34)); }
  for (const s of [-1, 1]) { g.add(at(box(0.78, 0.03, 0.42, mat(STEEL, { m: 0.6, r: 0.35 })), s * 0.82, 0.935, 0.1)); for (let i = 0; i < 8; i++) { const r = roll(0.08, 0.06); r.bake(1); g.add(at(r.g, s * 0.82 - 0.27 + (i % 4) * 0.18, 0.95, 0.01 + Math.floor(i / 4) * 0.19)); } }
  g.add(at(page({ stand: true, joined: true }).group, 0, 0.92, 0.12));
  // השלט: open(0) — נשען על הדוכן מלפנים; open(1) — תלוי מעל הסוכך
  const w = 2.1, h = 0.62, sign = new THREE.Group(), tex = canvasTex(1024, 300, (q, X, Y) => {
    q.fillStyle = '#2f6f8a'; q.fillRect(0, 0, X / 2, Y); q.fillStyle = '#c0562a'; q.fillRect(X / 2, 0, X / 2, Y);
    q.strokeStyle = '#ffe9b0'; q.lineWidth = 10; q.strokeRect(10, 10, X - 20, Y - 20);
    text(q, 'חצי', X * 0.75, Y * 0.4, 150, '#fff6dc', 900); text(q, 'חצי', X * 0.25, Y * 0.4, 150, '#fff6dc', 900);
    text(q, 'הקינמון', X * 0.75, Y * 0.8, 52, '#ffe9b0', 700); text(q, 'של אבא', X * 0.25, Y * 0.8, 52, '#ffe9b0', 700);
  });
  sign.add(at(box(w + 0.06, h + 0.06, 0.04, dk), 0, 0, -0.025), plane(w, h, tex, { r: 0.7, e: 0.18 })); g.add(sign);
  const set = (k) => { const e = ease(k); at(sign, 0, 0.42 + 2.42 * e, D / 2 + 0.09 + 0.3 * Math.sin(e * PI) + 0.24 * e); sign.rotation.x = -0.1 * (1 - e); };
  set(condOk('ss_bakery.hung') ? 1 : 0);
  const S = { group: g, size: [W, 2.4, D], height: 2.9, open: set, dispose() { STANDS.delete(S); own(g)(); } };
  STANDS.add(S);
  return S;
}

// ---------- בצק על קרש הלישה ----------
function dough() {
  const g = new THREE.Group(), D = mat(RAW, { r: 0.75, m: 0 }), C = mat('#8a4a20', { r: 0.85, m: 0 });
  const ball = sphere(0.5, D), sheet = box(1, 1, 1, D), cinn = box(1, 1, 1, C), log = new THREE.Group(), rod = cyl(0.5, 1, D); rod.rotation.z = PI / 2; log.add(rod); g.add(ball, sheet, cinn, log);
  for (const s of [-1, 1]) { const c = mine(new THREE.CircleGeometry(0.49, 20), new THREE.MeshStandardMaterial({ map: rollTex().raw, roughness: 0.7 })); c.userData.own.push(c.material); c.rotation.y = (s * PI) / 2; log.add(at(c, s * 0.503, 0, 0)); }
  const pin = new THREE.Group(); pin.add(cyl(0.032, 0.4, mat('#d2a36a', { r: 0.6, m: 0 })), cyl(0.014, 0.56, mat(WOOD2, { r: 0.6, m: 0 }))); pin.rotation.z = PI / 2; g.add(pin);
  const only = (...a) => { for (const o of [ball, sheet, cinn, log, pin]) o.visible = a.includes(o); };
  const api = {
    group: g, size: [0.5, 0.16, 0.4], height: 0.16, flat: true, dispose: own(g),
    knead(t, k) { only(ball); const p = Math.sin(t * 5.2), r = Math.cos(t * 5.2), q = 0.26 + 0.05 * k; ball.scale.set(q * (1 + 0.16 * p), 0.17 * (1 - 0.3 * p) + 0.03 * k, q * (1 + 0.22 * p)); at(ball, 0.03 * r, ball.scale.y * 0.42, 0.035 * p); },
    roll(k) {
      const a = part(k, 0, 0.4), b = part(k, 0.4, 0.64), c = part(k, 0.64, 1), len = 0.62;
      if (c <= 0) {
        only(sheet, ...(b > 0 ? [cinn] : []), ...(a < 1 ? [pin] : []));
        const w = 0.28 + (len - 0.28) * a, d = 0.26 + 0.14 * a, h = 0.13 - 0.108 * a;
        sheet.scale.set(w, h, d); at(sheet, 0, h / 2, 0); cinn.scale.set(w * 0.95 * Math.max(0.02, b), 0.006, d * 0.92); at(cinn, (w * 0.95 * (1 - b)) / 2, h + 0.003, 0); at(pin, 0, h + 0.035, d * 0.42 * Math.sin(k * 42));
        return;
      }
      const r = 0.05 + 0.045 * c, d = 0.4 * (1 - c) + 0.001;
      only(log, ...(c < 0.97 ? [sheet, cinn] : []));
      sheet.scale.set(len, 0.022, d); at(sheet, 0, 0.011, -0.2 + d / 2); cinn.scale.set(len * 0.95, 0.006, d); at(cinn, 0, 0.025, -0.2 + d / 2);
      log.scale.set(len, r * 2, r * 2); at(log, 0, r, -0.2 + d); log.rotation.x = -c * 9;
    },
  };
  api.knead(0, 0);
  return api;
}

registerProps({
  bk_page: page,
  // חצי דף: side — dough / fill · copy — העתק חדש (דף לבן, דיו כחול)
  bk_half: (o) => { const g = new THREE.Group(); g.add(at(halfMesh(o.side || 'dough', !!o.copy), 0, 0.012, 0)); return { group: g, size: [PW / 2, 0.02, PH], height: 0.02, flat: true, dispose: own(g) }; },
  // הפתק האנונימי; open(1) — הצד השני
  bk_note: () => {
    const g = new THREE.Group(), T = (bg, L, c) => canvasTex(512, 300, (q, W, H) => { q.fillStyle = bg; q.fillRect(0, 0, W, H); q.strokeStyle = 'rgba(80,60,40,0.35)'; q.lineWidth = 6; q.strokeRect(3, 3, W - 6, H - 6); L.forEach(([s, y, z, w]) => text(q, s, W / 2, y, z, c, w)); });
    const h = new THREE.Group(), a = plane(0.34, 0.2, T('#fff3b8', [['שלך יותר טוב', 150, 84, 800]], '#23407a')), b = plane(0.34, 0.2, T('#ffffff', [['מהמטבח של צפורה', 84, 54, 900], ['לא לזרוק! יש צד שני', 160, 36, 600], ['טלפון 4417', 234, 50, 800]], '#7a2c3a')); a.rotation.x = -PI / 2; b.rotation.x = PI / 2; b.position.y = -0.002; h.add(a, b); g.add(at(h, 0, 0.015, 0));
    return { group: g, size: [0.34, 0.02, 0.2], height: 0.02, flat: true, open(k) { h.rotation.x = -PI * ease(k); h.position.y = 0.015 + 0.13 * Math.sin(clamp(k) * PI); }, dispose: own(g) };
  },
  bk_cake: () => { const g = new THREE.Group(); g.add(at(box(0.46, 0.022, 0.22, mat(WOOD, { r: 0.8, m: 0 })), 0, 0.011, 0), at(loaf(), -0.02, 0.022, 0)); return { group: g, size: [0.46, 0.2, 0.22], height: 0.2, dispose: own(g) }; },
  // פרוסה; open(k) — כמה כבר נאכל
  bk_slice: () => {
    const g = new THREE.Group(), tex = canvasTex(128, 128, (q, W, H) => swirl(q, W, H, '#eec47a', '#5c2f14', 2.6)), h = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }), cr = mat(CRUST, { m: 0 }), geo = new THREE.BoxGeometry(0.12, 0.1, 0.028), b = new THREE.Mesh(geo, [cr, cr, cr, cr, m, m]); b.userData.own = [tex, m, geo]; h.add(b); g.add(at(h, 0, 0.05, 0));
    return { group: g, size: [0.12, 0.1, 0.03], height: 0.1, open(k) { const s = 1 - 0.3 * Math.min(3, Math.floor(clamp(k) * 3.4)); h.visible = s > 0.12; h.scale.set(s, 0.55 + 0.45 * s, 1); }, dispose: own(g) };
  },
  // שולחן הטעימות של גצל: מפה, עוגה, צלחת פרוסות, ושלט קטן
  bk_table: () => {
    const g = new THREE.Group(), wd = mat(WOOD2, { r: 0.8, m: 0 }), W = 1.4, D = 0.7;
    for (const x of [-W / 2 + 0.07, W / 2 - 0.07]) for (const z of [-D / 2 + 0.07, D / 2 - 0.07]) g.add(at(box(0.06, 0.84, 0.06, wd), x, 0.42, z));
    g.add(at(box(W, 0.04, D, wd), 0, 0.86, 0));
    const cl = () => canvasTex(256, 128, (q, w, h) => { q.fillStyle = '#fbf6ea'; q.fillRect(0, 0, w, h); q.fillStyle = 'rgba(184,74,40,0.55)'; for (let i = 0; i < 8; i++) q.fillRect(i * 32, 0, 16, h); for (let i = 0; i < 4; i++) q.fillRect(0, i * 32, w, 16); });
    const top = plane(W + 0.02, D + 0.02, cl(), { r: 0.95 }); top.rotation.x = -PI / 2; g.add(at(top, 0, 0.883, 0)); for (const [z, y] of [[D / 2 + 0.011, 0], [-D / 2 - 0.011, PI]]) { const f = plane(W + 0.02, 0.24, cl(), { r: 0.95 }); f.rotation.y = y; g.add(at(f, 0, 0.765, z)); }
    g.add(at(box(0.5, 0.022, 0.26, mat(WOOD, { r: 0.8, m: 0 })), 0.38, 0.895, -0.12), at(loaf(0.36), 0.36, 0.906, -0.12));
    g.add(at(cyl(0.15, 0.014, mat('#ffffff', { r: 0.3, m: 0 })), 0.0, 0.892, 0.12));
    for (let i = 0; i < 4; i++) { const s = plane(0.11, 0.1, canvasTex(96, 96, (q, w, h) => swirl(q, w, h, '#eec47a', '#5c2f14', 2.6)), { ds: true, r: 0.85 }); s.rotation.set(-PI / 2 + 0.45, 0, 0); g.add(at(s, -0.08 + i * 0.05, 0.925 + i * 0.008, 0.12 + (i % 2) * 0.02)); }
    const kn = box(0.24, 0.006, 0.026, mat(STEEL, { m: 0.8, r: 0.25 })); kn.rotation.y = 0.3; g.add(at(kn, 0.36, 0.892, 0.14));
    const sg = plane(0.38, 0.22, canvasTex(512, 300, (q, w, h) => { q.fillStyle = '#23312a'; q.fillRect(0, 0, w, h); q.strokeStyle = '#c89a5a'; q.lineWidth = 16; q.strokeRect(8, 8, w - 16, h - 16); text(q, 'טעימות חינם', w / 2, 112, 70, '#fff6dc', 900); text(q, 'האמת עליך', w / 2, 212, 54, '#ffd27a', 700); }), { ds: true, r: 0.9, e: 0.12 }); sg.rotation.x = -0.18; g.add(at(sg, -0.44, 0.995, -0.18));
    return { group: g, size: [W, 1.1, D], height: 1.1, dispose: own(g) };
  },
  // קרש לישה עבה, מקומח — מונח על שולחן הלישה של שמחה
  bk_block: () => {
    const g = new THREE.Group(); g.add(at(box(1.42, 0.14, 0.68, mat('#b98a55', { r: 0.8, m: 0 })), 0, 0.07, 0));
    const f = plane(1.36, 0.62, canvasTex(512, 256, (q, W, H) => { q.fillStyle = '#c99a62'; q.fillRect(0, 0, W, H); q.strokeStyle = 'rgba(90,55,20,0.25)'; for (let i = 1; i < 7; i++) { q.beginPath(); q.moveTo(0, (i * H) / 7); q.lineTo(W, (i * H) / 7 + 4); q.stroke(); } for (let i = 0; i < 260; i++) { const a = i * 2.4, r = Math.sqrt(i / 260); q.fillStyle = 'rgba(255,252,240,0.2)'; q.beginPath(); q.arc(W / 2 + Math.cos(a) * r * W * 0.46, H / 2 + Math.sin(a) * r * H * 0.44, 14 - r * 6, 0, TAU); q.fill(); } }), { r: 0.95 }); f.rotation.x = -PI / 2; g.add(at(f, 0, 0.142, 0));
    return { group: g, size: [1.42, 0.14, 0.68], height: 0.14, flat: true, dispose: own(g) };
  },
  bk_dough: dough,
  // קרש הגשה, מונח על החלות שעל הדלפק
  bk_board: () => { const g = new THREE.Group(); g.add(at(box(1.05, 0.022, 0.5, mat('#a87a48', { r: 0.8, m: 0 })), 0, 0.011, 0)); return { group: g, size: [1.05, 0.02, 0.5], height: 0.02, flat: true, dispose: own(g) }; },
  // מגש שבלולים; open(k) — נא → אפוי
  bk_tray: (o) => {
    const g = new THREE.Group(), st = mat('#4a4f54', { m: 0.6, r: 0.45 }), W = 0.66, D = 0.44, L = []; g.add(at(box(W, 0.012, D, st), 0, 0.006, 0)); for (const s of [-1, 1]) g.add(at(box(W, 0.035, 0.012, st), 0, 0.018, (s * D) / 2), at(box(0.012, 0.035, D, st), (s * W) / 2, 0.018, 0));
    for (let i = 0; i < 12; i++) { const r = roll(0.072, 0.05); L.push(r); g.add(at(r.g, -0.24 + (i % 4) * 0.16, 0.012, -0.14 + Math.floor(i / 4) * 0.14)); }
    const set = (k) => L.forEach((r) => r.bake(k)); if (o.baked) set(1);
    return { group: g, size: [W, 0.09, D], height: 0.09, open: set, dispose: own(g) };
  },
  // ארגז הפוך עם נייר ועט: שולחן העתקה; open(k) — הכתב מתמלא בשני הדפים
  bk_desk: () => {
    const g = new THREE.Group(), pl = mat('#a87a48', { r: 0.85, m: 0 }), dk = mat(WOOD2, { r: 0.85, m: 0 }); for (let i = 0; i < 5; i++) g.add(at(box(0.94, 0.13, 0.5, i % 2 ? pl : dk), 0, 0.07 + i * 0.165, 0)); g.add(at(box(1.0, 0.03, 0.56, pl), 0, 0.845, 0));
    const ink = []; for (const [x, s] of [[0.2, 'dough'], [-0.2, 'fill']]) { const p = plane(0.24, 0.36, canvasTex(32, 48, (q, W, H) => { q.fillStyle = '#fbfaf4'; q.fillRect(0, 0, W, H); }), { r: 0.95 }); p.rotation.x = -PI / 2; g.add(at(p, x, 0.864, 0)); const c = halfMesh(s, true); c.scale.setScalar(0.88); c.material.opacity = 0; g.add(at(c, x, 0.867, 0)); ink.push(c); }
    const pen = cyl(0.007, 0.16, mat('#1f4f9a', { r: 0.4 })); pen.rotation.set(1.2, 0, 0.5); g.add(at(pen, 0.4, 0.9, 0.05));
    return { group: g, size: [1, 0.9, 0.56], height: 0.9, open(k) { ink[0].material.opacity = part(k, 0, 0.5); ink[1].material.opacity = part(k, 0.45, 0.95); if (k > 0 && k < 1) at(pen, (k < 0.48 ? 0.2 : -0.2) + 0.08 * Math.sin(k * 60), 0.93, -0.12 + 0.26 * ((k * 2.05) % 1)); else at(pen, 0.4, 0.9, 0.05); }, dispose: own(g) };
  },
  bk_ring: () => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffb52e, transparent: true, opacity: 0.85, depthWrite: false }); m.fog = false; const r = mine(new THREE.RingGeometry(0.42, 0.62, 30).rotateX(-PI / 2), m); r.userData.own.push(m); g.add(at(r, 0, 0.03, 0)); return { group: g, size: [1.2, 0.02, 1.2], height: 0.02, flat: true, dispose: own(g) }; },
  bk_stand: stand,
  // השלט הגאה של כל אחד מהאחים: שלט עץ על רגליים, עם שבלול
  bk_sign: () => {
    const g = new THREE.Group(), dk = mat(WOOD2, { r: 0.75, m: 0 }), W = 0.92, H = 0.86, tex = canvasTex(512, 480, (q, w, h) => { q.fillStyle = '#7a2f1c'; q.fillRect(0, 0, w, h); q.strokeStyle = '#ffd98a'; q.lineWidth = 12; q.strokeRect(16, 16, w - 32, h - 32); q.save(); q.beginPath(); q.arc(w / 2, 138, 82, 0, TAU); q.clip(); q.translate(w / 2 - 84, 54); swirl(q, 168, 168, '#e3a64e', '#54290f', 2.8); q.restore(); text(q, 'הטעם', w / 2, 290, 104, '#fff3d0', 900); text(q, 'של אבא', w / 2, 398, 92, '#ffd98a', 900); });
    g.add(at(box(W + 0.07, H + 0.07, 0.04, dk), 0, 0.42 + H / 2, -0.025), at(plane(W, H, tex, { r: 0.7, e: 0.15 }), 0, 0.42 + H / 2, 0));
    for (const s of [-1, 1]) { g.add(at(box(0.05, 1.3, 0.05, dk), s * 0.42, 0.65, -0.05)); const b = box(0.04, 1.2, 0.04, dk); b.rotation.x = 0.3; g.add(at(b, s * 0.42, 0.56, -0.26)); }
    return { group: g, size: [W, 1.35, 0.5], height: 1.35, dispose: own(g) };
  },
});

// ---------- מה רואים בזמן הפעולה ----------
// c: { E, a, get(id) — חפץ של vis, show(id) — מציג אותו מיד, cam(from, look, fov), me() → {x, z, h}, who(id) — דמות בשוק }
const layer = (E, p) => { const L = here(E).layer; if (L) p.group.traverse((o) => o.layers.enable(L)); return p; };
const hand = (E, spec, pose) => { const p = layer(E, giveHand(E, spec)); if (pose) K.setPose(E, pose, { prop: p.group }); return p; };
const free = (E) => { if (K.cur() && K.cur().hand) dropHand(E); };
// מצלמה מול יוסף: f — קדימה ממנו, s — הצידה
const front = (c, f, s, y, look, fov) => { const m = c.me(), fx = Math.sin(m.h), fz = -Math.cos(m.h); c.cam([m.x + fx * f - fz * s, y, m.z + fz * f + fx * s], [m.x + fx * 0.15, look, m.z + fz * 0.15], fov); };
const move = (o, axis, v) => { if (o) o.group.position[axis] = v; };
const FX = {
  taste: { start(c) { c.p = hand(c.E, { kind: 'bk_slice', small: true }, 'eat'); front(c, 1.35, 0.75, 1.62, 1.4, 38); }, tick(c, k) { c.p.open(clamp((k - 0.22) / 0.7)); if (!c.off) K.setPose(c.E, 'eat', { prop: c.p.group }); if (k > 0.96 && !c.off) { c.off = true; free(c.E); } }, end(c) { if (!c.off) free(c.E); } },
  // הדף / הפתק מחליק על השולחן אל יוסף
  slide: { start(c) { c.o = c.show(c.a.on); c.p0 = c.o.group.position.clone(); if (c.a.look) c.cam(...c.a.look); }, tick(c, k) { const m = c.me(), d = 0.3 * (1 - part(k, 0, 0.55)), dx = c.p0.x - m.x, dz = c.p0.z - m.z, L = Math.hypot(dx, dz) || 1; c.o.group.position.set(c.p0.x + (dx / L) * d, c.p0.y, c.p0.z + (dz / L) * d); }, end(c) { c.o.group.position.copy(c.p0); } },
  flip: { start(c) { c.o = c.show(c.a.on); if (c.a.look) c.cam(...c.a.look); }, tick(c, k) { c.o.open(part(k, 0.2, 0.6)); }, end(c) { c.o.open(1); } },
  join: { start(c) { c.o = c.show('page'); c.cam([15.1, 2.15, -29.02], [15.1, 1.02, -28.76], 44); }, tick(c, k) { c.o.open(part(k, 0.15, 0.7)); }, end(c) { c.o.open(1); } },
  copy: { start(c) { c.o = c.get('desk'); c.cam([4.65, 1.95, -30.4], [5.2, 0.9, -31.15], 48); }, tick(c, k) { if (c.o) c.o.open(k); }, end(c) { if (c.o) c.o.open(1); } },
  slip: { start(c) { c.p = hand(c.E, { kind: 'bk_half', side: c.a.side, copy: true, small: true }, 'give'); if (c.a.look) c.cam(...c.a.look); }, tick(c, k) { if (k > 0.72 && !c.off) { c.off = true; free(c.E); } }, end(c) { if (!c.off) free(c.E); } },
  run: { start(c) { c.cam([18.3, 1.9, -30.6], [9, 1.2, -29.9], 50); const P = c.who('ss_getzel'); if (P) P.go([4.6, -30.2, -PI / 2], 3); } },
  knead: { start(c) { c.o = c.show('dough'); K.setPose(c.E, 'knead', { prop: null }); c.cam([16.5, 1.95, -30.3], [15.05, 1.15, -28.95], 46); }, tick(c, k, t) { c.o.knead(t, k); }, end(c) { c.o.knead(0, 1); } },
  roll: { start(c) { c.o = c.show('dough'); K.setPose(c.E, 'knead', { prop: null }); c.cam([14.2, 1.95, -29.35], [14.95, 1.02, -28.82], 46); }, tick(c, k) { c.o.roll(k); }, end(c) { c.o.roll(1); } },
  oven: { start(c) { free(c.E); c.o = c.show('tray_in'); move(c.o, 'x', 21.6); K.setPose(c.E, 'reach', { prop: null }); c.cam([19.9, 1.9, -28.9], [22.3, 1.1, -30], 48); }, tick(c, k) { move(c.o, 'x', 21.6 + part(k, 0.1, 0.9)); }, end(c) { move(c.o, 'x', 22.6); } },
  bake: { start(c) { c.o = c.show('tray_in'); c.cam([21.1, 1.6, -29.75], [22.6, 1.12, -30], 40); }, tick(c, k) { c.o.open(ease(k)); }, end(c) { c.o.open(1); } },
  pull: { start(c) { c.o = c.show('tray_hot'); K.setPose(c.E, 'reach', { prop: null }); c.cam([19.5, 2.0, -30.6], [21.9, 1.1, -29.95], 52); }, tick(c, k) { move(c.o, 'x', 22.6 - 1.05 * part(k, 0.2, 0.95) + 0.03 * Math.sin(k * 26) * (1 - k)); }, end(c) { move(c.o, 'x', 21.55); } },
  sign: { start(c) { c.o = c.show('sign'); K.setPose(c.E, 'work', { prop: null }); if (c.a.look) c.cam(...c.a.look); }, tick(c, k) { move(c.o, 'y', 0.35 * (1 - part(k, 0, 0.8))); c.o.group.rotation.z = 0.12 * Math.sin(k * 14) * (1 - k); }, end(c) { move(c.o, 'y', 0); c.o.group.rotation.z = 0; } },
  hang: { start(c) { K.setPose(c.E, 'pull', { prop: null }); }, tick(c, k) { for (const s of STANDS) s.open(k); }, end() { for (const s of STANDS) s.open(1); } },
};
const names = (s, done) => new Set([...done].map((i) => s.acts[i] && s.acts[i].n).filter(Boolean));
// vis — מה עומד עכשיו, לפי מה שנעשה. make(q) → חפץ, drop(p)
function visTick(V, list, did, make, drop) {
  for (const q of list || []) {
    const want = condOk(q.if) && (!q.from || did.has(q.from) || V.force.has(q.id)) && (!q.upTo || !did.has(q.upTo)), p = V.map.get(q.id);
    if (want && !p) { const n = make(q); if (q.open != null && n.open) n.open(q.open); V.map.set(q.id, n); } else if (!want && p) { drop(p); V.map.delete(q.id); }
  }
}
const newVis = () => ({ map: new Map(), force: new Set() });
function clearVis(V, drop) { for (const p of V.map.values()) drop(p); V.map.clear(); }

// ---------- בתוך השוק ----------
const NOW = { R: null, V: null }; // החפצים של הביקור הזה (עוברים משלב לשלב באותו מבנה)
const roomDrop = (R) => (p) => { R.remove(p.group); p.dispose(); };
const actorIn = (R, id) => R.people.get(id === 'ss_simcha' ? 's_bake' : 'side_' + id);
// המגש והעוגה הקבועים של הדוכן מפנים מקום לשלנו
function stock(R, on) { const P = R.props; if (P.tray) P.tray.position.y = on ? 0 : -60; if (P.cake) P.cake.position.y = on ? 0.86 : -60; }
function endFx(b) { const f = b && b.fx; if (!f) return; b.fx = null; if (f.d.end) f.d.end(f.c); if (f.c.a.n) b.worked.add(f.c.a.n); }
const ROOM = {
  tick(M, s, st, E, dt) {
    const R = st.R;
    if (!R) {
      // הדמויות של המבנה נבנות אחרי הכניסה, ו-use של act_room מחפש אותן פעם אחת — מחכים ששמחה יהיה שם
      NOW.R = NOW.V = null;
      const C = E.api('city'), RM = C.rooms && C.rooms();
      if (s.id === 'ss_bakery.meet' && !st.bkGo && RM) { const N = K.npcOf(E), d = RM.door('market'), g = N && N.get('ss_getzel'); if (g && d && !E.busy(M)) { st.bkGo = true; N.walkTo('ss_getzel', d.x + 0.8, d.z, 1.7); } }
      const Q = RM && RM.state() === 'in' && RM.building() === 'market' ? RM.R() : null;
      return Q && !Q.people.get('s_bake') && (st.bkWait = (st.bkWait || 0) + dt) < 6 ? 'wait' : undefined;
    }
    if (NOW.R !== R) { NOW.R = R; NOW.V = newVis(); const N = K.npcOf(E); if (N && N.get('ss_getzel') && !N.riding('ss_getzel')) N.despawn('ss_getzel'); } // גצל שירד מהרכב נכנס פנימה
    const V = NOW.V, b = st.bk || (st.bk = { fx: null, worked: new Set(), line: null });
    stock(R, false); R.anyCall = R.t() + 2; // המוכרים בסמטה לא צועקים באמצע השיחה
    const a = st.busy != null ? s.acts[st.busy] : null;
    if (b.fx && (!a || st.speaking || b.fx.c.a !== a)) endFx(b);
    if (a && st.speaking && a.n) b.worked.add(a.n);
    const did = names(s, st.done); for (const n of b.worked) did.add(n);
    const make = (q) => roomLook(R, q.prop, q), drop = roomDrop(R);
    for (const id of [...V.map.keys()]) if (!(s.vis || []).some((q) => q.id === id)) { drop(V.map.get(id)); V.map.delete(id); }
    visTick(V, s.vis, did, make, drop);
    if (a && a.fx && FX[a.fx] && !st.speaking && !b.fx && !b.worked.has(a.n)) {
      const c = { E, a, get: (id) => V.map.get(id) || null, who: (id) => actorIn(R, id), me: () => ({ x: R.st.x, z: R.st.z, h: R.st.yaw }), cam: (f, l, v) => cut(E, R, f, l, v || 46), show(id) { V.force.add(id); visTick(V, s.vis, did, make, drop); return V.map.get(id); } };
      if (a.pin) { R.pin = { x: a.pin[0], z: a.pin[1], yaw: a.pin[2] }; R.st.yaw = a.pin[2]; }
      b.fx = { d: FX[a.fx], c, t: 0 }; if (b.fx.d.start) b.fx.d.start(c);
    }
    if (b.fx) { b.fx.t += dt; if (b.fx.d.tick) b.fx.d.tick(b.fx.c, clamp(b.fx.t / (a.sec || 1)), b.fx.t); }
    // המגש ביד בין הקרש לתנור (גם אחרי טעינה)
    if (s.carry && !a && did.has(s.carry.from) && !did.has(s.carry.upTo) && !(K.cur() && K.cur().hand)) hand(E, s.carry.prop, 'carry');
    if (s.carry && !a && K.cur() && K.cur().hand) K.setPose(E, 'carry', { prop: K.cur().hand.group }); // בתוך מבנה החפץ לא עולה לבד עם הידיים
    // תנועות ידיים לפי השורה (act.gesture) — כמו בסצנות ברחוב
    const l = E.speaking();
    if (l && l.id !== b.line) { b.line = l.id; const q = a && (a.lines || []).find((x) => x.id === l.id), P = q && q.act && q.act.gesture && actorIn(R, q.char); if (P && P.gesture) P.gesture(q.act.gesture, 2.2); }
    // טבעות לשתי האפשרויות של ההחלטה
    for (const [id, p] of V.map) if (id.startsWith('ring')) { const k = 1 + 0.09 * Math.sin(R.t() * 4); p.group.scale.set(k, 1, k); }
    return undefined;
  },
  exit(M, s, st) {
    endFx(st.bk);
    const R = NOW.R; if (!R || !NOW.V) return;
    const n = M.def.steps.slice(M.index + 1).find((x) => condOk(x.if));
    if (n && n.type === 'room' && n.room === s.room) { NOW.V.force.clear(); return; }
    try { clearVis(NOW.V, roomDrop(R)); stock(R, true); } catch { /* המבנה כבר נסגר */ }
    NOW.R = NOW.V = null;
  },
};
export const HOOKS = Object.fromEntries(['taste2', 'meet', 'decide', 'bake'].map((k) => ['ss_bakery.' + k, ROOM]));

// ---------- ברחוב ----------
const local = (o, r, f) => ({ x: o.x + Math.cos(o.h) * r + Math.sin(o.h) * f, z: o.z + Math.sin(o.h) * r - Math.cos(o.h) * f });
function openActs(s, st) { const out = []; for (let i = 0; i < s.acts.length; i++) { const a = s.acts[i]; if (st.done.has(i) || !condOk(a.if)) continue; if (!out.length) { out.push(i); if (!a.group) break; } else if (a.group === s.acts[out[0]].group) out.push(i); else break; } return out; }
const camOff = (E) => { const P = K.player(E); if (P && P.cameraCut) P.cameraCut(null); };
const streetDrop = (E) => (p) => { const R = E.api('render'); if (R && R.remove) R.remove(p.group); p.dispose(); };
function streetVis(s, st, E) {
  const did = names(s, st.done); for (const n of st.worked) did.add(n);
  visTick(st.V, s.vis, did, (q) => {
    const p = makeProp(q.prop.kind, q.prop), w = local(s.at, q.at[0], q.at[1]), R = E.api('render');
    p.group.position.set(w.x, groundY(E, w.x, w.z) + (q.y || 0), w.z); p.group.rotation.y = -(s.at.h + (q.at[2] || 0)) + PI;
    if (R && R.add) R.add(p.group);
    return p;
  }, streetDrop(E));
}
function unfix(st, E) { if (!st.fix) return; st.fix = null; K.lock(E, false); camOff(E); }
function speak(M, s, st, E, a) {
  st.fx = null; st.talk = true; K.showBar(null);
  if (a.sec) { K.setPose(E, null, { prop: null }); K.lock(E, false); camOff(E); }
  if (a.n) st.worked.add(a.n);
  if (a.flag) E.setFlag('ss_bakery.' + a.flag, true);
  const L = (a.lines || []).filter((l) => condOk(l.if));
  const over = () => { if (st.gone || !st.talk) return; st.talk = false; if (st.busy != null) st.done.add(st.busy); st.busy = st.near = null; E.stepChanged(M); };
  if (!L.length) { over(); return; }
  const g = { kind: 'scene', lines: L, scene: a.scene };
  if (a.fix) { // צילום קבוע אחד לכל השיחה (שני האחים והשלט)
    const f = local(s.at, a.fix[0][0], a.fix[0][2]), l = local(s.at, a.fix[1][0], a.fix[1][2]), gy = groundY(E, s.at.x, s.at.z), P = K.player(E);
    st.fix = a; K.lock(E, true); if (P && P.cameraCut) P.cameraCut({ x: f.x, y: gy + a.fix[0][1], z: f.z, lx: l.x, ly: gy + a.fix[1][1], lz: l.z, fov: a.fix[2] || 46, duration: 99, then: 'back' });
    E.say(M, g, () => { unfix(st, E); over(); }); return;
  }
  if (!E.converse(M, g, over)) E.say(M, g, over);
}
function begin(M, s, st, E, i) {
  const a = s.acts[i], c = K.rt(E);
  st.busy = i; st.near = null; K.setMark(c, null); E.stepChanged(M);
  if (!a.sec) { speak(M, s, st, E, a); return true; }
  K.lock(E, true);
  const f = a.face || [0, 0], q = local(s.at, f[0], f[1]), me = here(E), h = Math.atan2(q.x - me.x, -(q.z - me.z)), gy = groundY(E, me.x, me.z);
  K.faceTo(E, q);
  const x = {
    E, a, get: (id) => st.V.map.get(id) || null, me: () => ({ x: me.x, z: me.z, h }), who: () => null,
    cam(from, look, fov) { const P = K.player(E); if (P && P.cameraCut) P.cameraCut({ x: from[0], y: gy + from[1], z: from[2], lx: look[0], ly: gy + look[1], lz: look[2], fov: fov || 46, duration: 99, then: 'back' }); },
    show(id) { st.V.force.add(id); streetVis(s, st, E); return st.V.map.get(id); },
  };
  if (a.cam) { const u = local(s.at, a.cam[0][0], a.cam[0][2]), l = local(s.at, a.cam[1][0], a.cam[1][2]); x.cam([u.x, a.cam[0][1], u.z], [l.x, a.cam[1][1], l.z], a.cam[2]); }
  st.fx = { d: FX[a.fx] || null, c: x, t: 0 };
  if (a.pose) K.setPose(E, a.pose, { prop: null });
  if (a.sfx) E.play(a.sfx);
  if (st.fx.d && st.fx.d.start) st.fx.d.start(x);
  return true;
}
export const HANDLERS = {
  bk_street: {
    wantsInteract: () => true,
    enter(M, s, st, E) {
      Object.assign(st, { done: new Set(), worked: new Set(), busy: null, near: null, talk: false, fx: null, V: newVis(), auto: 0 });
      Object.defineProperty(st, 'req', { configurable: true, enumerable: false, get: () => K.trip(E, st, { x: s.at.x, z: s.at.z, label: s.label || '' }) });
      E.stepChanged(M);
    },
    tick(M, s, st, E, dt) {
      streetVis(s, st, E);
      if (st.fix) { const l = E.speaking(), N = K.npcOf(E); if (l && l.id !== st.fl) { st.fl = l.id; const q = st.fix.lines.find((x) => x.id === l.id); if (N && q && N.get(q.char)) { N.talk(q.char, true, q.text); if (q.act && q.act.gesture) N.gesture(q.char, q.act.gesture, 2.2); } } }
      if (st.talk) return null;
      if (st.fx) {
        const f = st.fx, a = f.c.a; f.t += dt; const k = clamp(f.t / a.sec);
        if (f.d && f.d.tick) f.d.tick(f.c, k, f.t);
        K.showBar({ label: a.doing || a.text, k, hint: '' });
        if (k >= 1) { if (f.d && f.d.end) f.d.end(f.c); speak(M, s, st, E, a); }
        return null;
      }
      const w = openActs(s, st);
      if (!w.length) return 'done';
      const c = K.rt(E), p = here(E);
      let near = null, bd = 1e9, mark = null, md = 1e9;
      for (const i of w) { const a = s.acts[i], q = local(s.at, a.at[0], a.at[1]), d = Math.hypot(p.x - q.x, p.z - q.z); if (d < md) { md = d; mark = q; } if (d < (a.r || 1.5) && d < bd) { bd = d; near = i; } }
      // צפורה עוד בטלפון — קודם גומרים את השיחה
      const q = E.speaking(); st.call = q ? (q.kind === 'call' ? 1.6 : st.call) : Math.max(0, (st.call || 0) - dt);
      if (p.vid || E.busy(M) || st.call > 0) near = null;
      const first = s.acts[w[0]];
      if (!!st.call !== st.wasCall) { st.wasCall = !!st.call; E.stepChanged(M); }
      if (first.auto) { K.setMark(c, null); if (!p.vid && md < 9 && !E.busy(M) && !(st.call > 0) && (st.auto += dt) > (first.wait || 0.4)) { st.auto = 0; begin(M, s, st, E, w[0]); } return null; }
      if (near !== st.near) { st.near = near; E.stepChanged(M); }
      K.setMark(c, mark.x, mark.z, 1.9);
      return null;
    },
    interact(M, s, st, E) { return st.near != null && st.busy == null && !here(E).vid ? begin(M, s, st, E, st.near) : false; },
    objective(M, s, st) {
      if (st.trip) return s.go || s.hint;
      if (st.busy != null) return s.acts[st.busy].hint || s.hint;
      if (st.call > 0) return 'סיים את השיחה עם צפורה';
      if (st.near != null) return `${KEY()} — ${s.acts[st.near].text}`;
      const w = openActs(s, st), a = w.length ? s.acts[w[0]] : null;
      return (a && a.hint) || s.hint;
    },
    target(M, s, st, E) {
      if (st.trip) return K.tripTarget(E, st, s.at, s.label || '');
      const p = here(E), w = openActs(s, st).map((i) => local(s.at, s.acts[i].at[0], s.acts[i].at[1])).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      return w && st.busy == null ? { x: w.x, z: w.z, radius: 1.4, label: '' } : null;
    },
    save: (st) => ({ done: [...st.done] }),
    restore(M, s, st, E, d) { st.done = new Set((d && d.done) || []); },
    repair: () => true,
    exit(M, s, st, E) {
      st.gone = true;
      if (st.fx) { try { if (st.fx.d && st.fx.d.end) st.fx.d.end(st.fx.c); } catch { /* */ } st.fx = null; K.setPose(E, null, { prop: null }); K.lock(E, false); camOff(E); }
      unfix(st, E); K.showBar(null); if (K.cur()) K.setMark(K.cur(), null);
      clearVis(st.V, streetDrop(E));
    },
  },
};

// ---------- גצל ליד המאפייה שלו, בזמן הסיפור ----------
// לא רשומת npc רגילה: בשלב meet הוא הולך לפנינו אל שער השוק
registerMark('bk_getzel', {
  on(E, w, pt) { const N = K.npcOf(E); if (N && !N.get('ss_getzel')) N.spawn('ss_getzel', { x: pt.x, z: pt.z, heading: pt.h, look: N.lookOf('ss_getzel') }); return {}; },
  tick(E, w, h, dt, me) { const N = K.npcOf(E), g = N && N.get('ss_getzel'); if (g && !(N.conversing && N.conversing()) && Math.hypot(g.x - me.x, g.z - me.z) < 25) N.lookAt('ss_getzel', me.x, me.y + 1.6, me.z); },
  off(E) { const N = K.npcOf(E); if (N && N.get('ss_getzel') && !N.riding('ss_getzel')) N.despawn('ss_getzel'); },
});

// ---------- אחרי הסיום, בתוך השוק ----------
// away — שמחה בדוכן המשותף שבחוץ, והדוכן שבשוק ריק (הפתק על הדלפק — רשומת prop בקובץ הסיפור) · say — שמחה בדוכן שלו, ומספר איך ניצח
registerMark('bk_market', {
  on(E, w) {
    const C = E.api('city'), RM = C.rooms && C.rooms();
    if (!RM || !RM.onEnter) return {};
    let k = 0;
    return { off: RM.onEnter('market', (R) => {
      if (!condOk(w.if)) return;
      if (w.away) { for (const id of ['bread', 'cake']) R.removeAction(id); R.people.hide('s_bake', true); const stop = R.every(0.3, () => { if (R.people.get('s_bake')) { R.people.hide('s_bake', true); stop(); } }); return; } // הדמויות נבנות אחרי הכניסה
      if (!w.say) return;
      const stop = R.every(0.3, () => { const P = R.people.get('s_bake'); if (P) { P.stand({ x: 8.2, z: -30.35, yaw: 2.5 }); stop(); } }); // ליד הדוכן, לא מאחורי המדפים
      R.addAction({ id: 'mark_bk_simcha', room: 'bake', at: [8.9, -29.5], r: 1.3, first: true, text: 'לדבר עם שמחה', run: () => {
        const L = w.say.filter((l) => condOk(l.if)), P = R.people.get('s_bake');
        if (P) { P.talk(true); P.look({ x: R.st.x, z: R.st.z }); R.after(5, () => P.talk(false)); }
        E.sayRaw('ss-mark', { kind: 'scene', lines: [L[k++ % L.length]] });
      } });
    }) };
  },
  off(E, w, h) { if (h && h.off) h.off(); },
});
