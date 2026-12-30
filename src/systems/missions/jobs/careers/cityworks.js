// שירותי העירייה (r5-careers) — מהמשחק הקודם: המקצוע 'municipal' (074v_econ ECON_PRO, 120 ₪ לדקה; שם היו רק סבבי בדיקה ברגל).
// ארבע עבודות שרואים בעולם לפני ואחרי:
//   lamp    — פנס רחוב אמיתי של העיר כבוי (city.lampOn): קונוסים, עולים בסל ההרמה (W / S), F — הנורה מוחלפת והרחוב מואר;
//   bins    — משאית זבל: מביאים את הפח הירוק אל המתקן, הוא עולה, מתהפך ומתרוקן; פח כתום — לא שלנו; בסוף פורקים בתחנת המעבר;
//   pothole — קונוסים ושלט, שופכים אספלט לבור, מהדקים בשלוש נקודות — והטלאי נשאר בכביש;
//   wash    — סילון מים מוחק את הקשקוש בדיוק במקום שהוא פוגע בו.
import * as THREE from 'three';
import { handlerOf, jobDef, shape, board, txt, wallAt, chain, poiSpot, groundY, glide, leaveInWorld, D, ahead, hd, fx, fz, pick, shuffle, smooth, clamp } from './run.js';
import { beam, mat, cyl } from '../fx.js';

const COL = '#f08a1c', TRUCK = 'city_truck', GARB = 'city_garbage';
let DATA = null;

// ---------- הציור ----------
const coneM = () => shape('cw-cone', (g) => { g.box(0, 0, 0, 0.42, 0.04, 0.42, { col: '#23282d', skip: '' }); g.cyl(0, 0.04, 0, 0.17, 0.115, 0.24, 10, { col: '#f0641e', cap: false }); g.cyl(0, 0.28, 0, 0.115, 0.075, 0.18, 10, { col: '#f7f7f2', cap: false }); g.cyl(0, 0.46, 0, 0.075, 0.025, 0.24, 10, { col: '#f0641e' }); });
function worksSign() {
  const o = shape('cw-sign', (g) => { for (const s of [-1, 1]) { g.strut([s * 0.32, 0, 0.28], [s * 0.05, 1.0, 0], 0.02, { col: '#8a9096' }); g.strut([s * 0.32, 0, -0.28], [s * 0.05, 1.0, 0], 0.02, { col: '#8a9096' }); } });
  for (const q of [0, 1]) { const b = board(0.86, 0.76, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w - 6, h - 8); g.lineTo(6, h - 8); g.closePath(); g.fillStyle = '#ffd23f'; g.fill(); g.lineWidth = 16; g.strokeStyle = '#c8202a'; g.lineJoin = 'round'; g.stroke(); txt(g, 'עבודות', w / 2, h * 0.66, 42, '#1a1a1a', 800); txt(g, 'בכביש', w / 2, h * 0.84, 32, '#1a1a1a', 800); }, { alpha: true }); b.position.set(0, 1.05, q ? -0.04 : 0.04); if (q) b.rotation.y = Math.PI; o.add(b); }
  return o;
}
const basketM = () => shape('cw-basket', (g) => {
  g.box(0, 0, 0, 1.0, 0.06, 0.8, { col: '#3a3f45', skip: '' });
  for (const [x, z] of [[-0.48, -0.38], [0.48, -0.38], [-0.48, 0.38], [0.48, 0.38]]) g.box(x, 0.06, z, 0.05, 1.0, 0.05, { col: COL });
  for (const y of [0.52, 1.02]) { for (const z of [-0.38, 0.38]) g.box(0, y, z, 1.0, 0.05, 0.05, { col: COL, skip: '' }); for (const x of [-0.48, 0.48]) g.box(x, y, 0, 0.05, 0.05, 0.8, { col: COL, skip: '' }); }
  for (const z of [-0.4, 0.4]) g.box(0, 0.08, z, 0.96, 0.42, 0.015, { col: '#f4f1e6', skip: '' }); for (const s of [-1, 1]) for (const z of [-0.41, 0.41]) g.box(s * 0.25, 0.1, z, 0.16, 0.38, 0.016, { col: '#d9531e', skip: '' });
});
const bulbM = (on) => shape('cw-bulb-' + (on ? 1 : 0), (g) => { g.box(0, 0, 0, 0.3, 0.07, 0.2, { col: on ? '#dfe4e8' : '#6a6f75', skip: '' }); g.box(0, -0.03, 0, 0.25, 0.03, 0.16, { col: on ? '#fff2c0' : '#2e3033', skip: '' }); }, on);
// פח: ירוק (אשפה) / כתום (אריזות) — 240 ליטר, גלגלים ומכסה על ציר
const BINC = { green: ['#2f7d4f', '#235c3a', '#1f4f33'], orange: ['#e8801f', '#b8611a', '#96500f'] };
function binM(kind) {
  const c = BINC[kind];
  const o = shape('cw-bin-' + kind, (g) => {
    const a = 0.25, b = 0.3, y0 = 0.12, y1 = 0.98, A = 0.29, B = 0.36;
    g.quad([-a, y0, b], [a, y0, b], [A, y1, B], [-A, y1, B], { col: c[0], f: [0.6, 0.6, 1, 1] }); g.quad([a, y0, -b], [-a, y0, -b], [-A, y1, -B], [A, y1, -B], { col: c[0], f: [0.6, 0.6, 1, 1] });
    g.quad([a, y0, b], [a, y0, -b], [A, y1, -B], [A, y1, B], { col: c[1], f: [0.6, 0.6, 1, 1] }); g.quad([-a, y0, -b], [-a, y0, b], [-A, y1, B], [-A, y1, -B], { col: c[1], f: [0.6, 0.6, 1, 1] });
    g.quad([-a, y0, -b], [a, y0, -b], [a, y0, b], [-a, y0, b], { col: c[2] }); g.quad([-A, 0.8, B * 0.95], [A, 0.8, B * 0.95], [A, 0.8, -B * 0.95], [-A, 0.8, -B * 0.95], { col: '#17191c' });
    for (const [x, z] of [[0, B], [0, -B]]) g.box(x, 0.93, z, 0.64, 0.07, 0.05, { col: c[1], skip: '' }); for (const s of [-1, 1]) { g.box(s * A, 0.93, 0, 0.05, 0.07, 0.74, { col: c[1], skip: '' }); g.box(s * 0.29, 0, 0.24, 0.07, 0.24, 0.24, { col: '#1b1d20', skip: '' }); }
    for (const x of [-0.12, 0, 0.12]) g.box(x, 0.25, -0.325, 0.03, 0.55, 0.03, { col: c[1], skip: '' });
  });
  const lid = shape('cw-lid-' + kind, (g) => { g.box(0, 0, -0.37, 0.64, 0.05, 0.78, { col: c[1], skip: '' }); g.box(0, 0.05, -0.37, 0.5, 0.03, 0.6, { col: c[0], skip: '' }); g.box(0, 0.02, -0.78, 0.3, 0.04, 0.06, { col: c[2], skip: '' }); });
  lid.position.set(0, 1.0, 0.37); o.add(lid);
  const lab = board(0.3, 0.16, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); txt(g, kind === 'green' ? 'אשפה' : 'אריזות', w / 2, h / 2 + 2, 38, c[2], 800); });
  lab.position.set(0, 0.64, -0.342); lab.rotation.y = Math.PI; o.add(lab);
  o.userData.lid = lid;
  return o;
}
const bagM = (i) => shape('cw-bag-' + (i % 3), (g) => { const c = ['#24272c', '#33506b', '#2c2f35'][i % 3]; g.ball(0, 0.18, 0, 0.24, 0.2, 0.22, { col: c, n: 8, m: 5, jag: (a, b) => 0.88 + ((a * 7 + b * 5 + i) % 5) * 0.05 }); g.cyl(0, 0.34, 0, 0.05, 0.09, 0.1, 6, { col: c }); });
// גוף משאית הזבל: מכסה את תא המטען של המשאית. המקור — מרכז הרכב, הקרקע; ‎+z אחורה
const Z0 = -1.95, Z1 = 4.06;
const garbM = () => shape('cw-garbage', (g) => {
  const G = '#2f8f5b', L = '#46ab74', K = '#1d5c3a';
  g.box(0, 1.0, (Z0 + 2.75) / 2, 2.66, 2.5, 2.75 - Z0, { col: G, ao: 0.35, skip: '', tile: 1.6 });
  for (let z = Z0 + 0.5; z < 2.6; z += 0.78) for (const s of [-1, 1]) g.box(s * 1.35, 1.1, z, 0.06, 2.3, 0.1, { col: L, skip: '' });
  g.box(0, 3.46, 0.4, 2.3, 0.08, 4.4, { col: L, skip: '' });
  for (const s of [-1, 1]) { g.box(s * 1.3, 0.86, 3.74, 0.09, 2.5, 2.04, { col: K, ao: 0.3, skip: '' }); g.box(s * 1.35, 1.0, 0.4, 0.02, 0.24, 4.6, { col: '#f5f1e4', skip: '' }); }
  g.box(0, 2.9, 3.74, 2.62, 0.5, 2.04, { col: K, skip: '' }); // המתקן בולט 0.7 מ' אחורה מהתיבה המקורית, ומכסה את דלתות התיבה
  g.quad([-1.26, 0.95, 4.72], [1.26, 0.95, 4.72], [1.26, 1.2, 4.07], [-1.26, 1.2, 4.07], { col: '#3a4046' }); g.quad([-1.26, 1.2, 4.07], [1.26, 1.2, 4.07], [1.26, 2.9, 4.07], [-1.26, 2.9, 4.07], { col: '#1c2024', f: [0.6, 0.6, 1, 1] });
  g.box(0, 2.1, 4.12, 2.4, 0.1, 0.08, { col: '#5b636b', skip: '' }); g.box(0, 0.95, 4.4, 2.6, 0.02, 0.66, { col: '#2b2f33', skip: '' });
  g.box(0, 0.72, 4.68, 2.66, 0.26, 0.14, { col: '#f0b41e', skip: '' }); for (let i = -2; i <= 2; i++) g.box(i * 0.52, 0.73, 4.755, 0.24, 0.24, 0.02, { col: '#1b1d20', skip: '' });
  for (const s of [-1, 1]) { g.box(s * 1.18, 2.98, 4.78, 0.16, 0.24, 0.06, { col: '#e02a20', skip: '' }); g.cyl(s * 0.95, 3.4, 3.7, 0.12, 0.12, 0.18, 8, { col: '#ffae1a' }); g.strut([s * 0.8, 1.05, 4.6], [s * 0.8, 1.5, 4.9], 0.05, { col: '#9aa1a6' }); }
});
function dressGarbage(R, vid) {
  const o = R.V.object3d(vid);
  if (!o || R.body && R.body.parent === o) return;
  if (!R.body) {
    const b = R.body = garbM();
    for (const s of [-1, 1]) { const p = board(3.2, 0.7, 512, (g, w, h) => { g.fillStyle = '#f5f1e4'; g.fillRect(0, 0, w, h); txt(g, 'עיריית טורבו סיטי', w / 2, h * 0.36, 54, '#1d5c3a', 800); txt(g, 'שומרים על עיר נקייה', w / 2, h * 0.76, 32, '#2f8f5b', 700); }); p.position.set(s * 1.385, 2.35, 0.35); p.rotation.y = s * Math.PI / 2; b.add(p); }
    R.keep(() => { R.drop(b); });
  }
  o.userData.noWrap = true; // בלי עטיפת פרסומת (city/brands/wraps.js)
  o.add(R.body);
}
const clearCars = (R, pts, r = 7) => { try { R.E.api('city').parkedClear(pts, r); } catch { /* */ } };
const holeM = () => { const b = board(2.0, 1.5, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const blob = (k, c, a) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 26; i++) { const t = (i / 26) * 6.283, q = k * (0.82 + 0.16 * Math.sin(t * 3 + 1) + 0.1 * Math.sin(t * 7)); g.lineTo(w / 2 + Math.cos(t) * w * 0.46 * q, h / 2 + Math.sin(t) * h * 0.46 * q); } g.fill(); g.globalAlpha = 1; };
  blob(1, '#8d8a83', 0.75); blob(0.86, '#4a4641', 1); blob(0.72, '#2a2724', 1); blob(0.5, '#171412', 1);
  g.strokeStyle = '#1c1a18'; g.lineWidth = 4; for (let i = 0; i < 7; i++) { const t = i * 0.9 + 0.3; g.beginPath(); g.moveTo(w / 2 + Math.cos(t) * w * 0.36, h / 2 + Math.sin(t) * h * 0.36); g.lineTo(w / 2 + Math.cos(t + 0.12) * w * 0.45, h / 2 + Math.sin(t + 0.12) * h * 0.45); g.lineTo(w / 2 + Math.cos(t) * w * 0.5, h / 2 + Math.sin(t) * h * 0.5); g.stroke(); }
  g.fillStyle = '#9b968c'; for (let i = 0; i < 40; i++) { const t = i * 2.4, q = 0.36 + ((i * 37) % 13) / 100; g.fillRect(w / 2 + Math.cos(t) * w * q, h / 2 + Math.sin(t) * h * q, 5 + (i % 4) * 2, 5 + (i % 3) * 2); }
}, { alpha: true, decal: true }); b.rotation.x = -Math.PI / 2; return b; };
const patchM = () => { const b = board(2.1, 1.6, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = '#3b3d41'; g.beginPath(); g.roundRect ? g.roundRect(14, 14, w - 28, h - 28, 26) : g.rect(14, 14, w - 28, h - 28); g.fill();
  for (let i = 0; i < 700; i++) { g.fillStyle = ['#4a4d52', '#2c2e32', '#54575c'][i % 3]; g.fillRect(20 + ((i * 73) % (w - 44)), 20 + ((i * 151) % (h - 44)), 4, 4); }
  g.strokeStyle = '#26282b'; g.lineWidth = 7; g.strokeRect(17, 17, w - 34, h - 34);
}, { alpha: true, decal: true }); b.rotation.x = -Math.PI / 2; return b; };
const heapM = () => shape('cw-heap', (g) => g.ball(0, 0, 0, 0.8, 0.26, 0.6, { col: '#26282b', n: 12, m: 6, jag: (a, b) => 0.86 + ((a * 5 + b * 3) % 7) * 0.035 }));
const sackM = () => shape('cw-asphalt', (g) => { g.box(0, 0, 0, 0.5, 0.2, 0.32, { col: '#e9e4d6', skip: '', ao: 0.3 }); g.box(0, 0.202, 0, 0.36, 0.004, 0.22, { col: '#22252a', skip: '' }); g.box(0, 0.205, 0, 0.3, 0.004, 0.05, { col: COL, skip: '' }); });
const plateM = () => shape('cw-plate', (g) => { g.box(0, 0.02, 0, 0.52, 0.07, 0.6, { col: '#4b5157', skip: '' }); g.box(0, 0.09, 0, 0.34, 0.3, 0.36, { col: '#f0b41e', skip: '', ao: 0.35 }); g.cyl(0, 0.39, 0, 0.1, 0.1, 0.1, 8, { col: '#2a2d31' }); for (const s of [-1, 1]) g.strut([s * 0.17, 0.3, 0.16], [s * 0.17, 0.98, 0.62], 0.018, { col: '#2a2d31' }); g.strut([-0.2, 0.98, 0.62], [0.2, 0.98, 0.62], 0.022, { col: '#111' }); });
const lanceM = () => shape('cw-lance', (g) => { g.strut([0, 0, 0.1], [0, 0.05, -0.85], 0.014, { col: '#aab1b7' }); g.box(0, -0.06, 0.1, 0.05, 0.14, 0.12, { col: '#f0641e', skip: '' }); g.strut([0, 0.05, -0.85], [0, 0.05, -0.95], 0.022, { col: '#23262a' }); });
const washerM = () => shape('cw-washer', (g) => { g.box(0, 0.14, 0, 0.62, 0.5, 0.42, { col: '#f0b41e', skip: '', ao: 0.4 }); g.box(0, 0.64, 0, 0.4, 0.12, 0.3, { col: '#23262a', skip: '' }); for (const s of [-1, 1]) g.cyl(s * 0.34, 0, 0.12, 0.14, 0.14, 0.02, 10, { col: '#1b1d20' }); g.strut([-0.26, 0.6, 0.22], [-0.26, 1.0, 0.4], 0.016, { col: '#23262a' }); g.strut([0.26, 0.6, 0.22], [0.26, 1.0, 0.4], 0.016, { col: '#23262a' }); g.strut([-0.26, 1.0, 0.4], [0.26, 1.0, 0.4], 0.02, { col: '#23262a' }); });
const skipM = () => shape('cw-skip', (g) => { const c = '#3f6fae', d = '#2b4d7c'; for (const s of [-1, 1]) { g.box(s * 1.25, 0.1, 0, 0.1, 1.5, 4.4, { col: c, skip: '', ao: 0.4 }); for (let i = -2; i <= 2; i++) g.box(s * 1.32, 0.15, i * 0.95, 0.07, 1.4, 0.12, { col: d, skip: '' }); } g.box(0, 0.1, -2.15, 2.5, 1.5, 0.1, { col: c, skip: '', ao: 0.4 }); g.box(0, 0.1, 2.15, 2.5, 1.1, 0.1, { col: c, skip: '', ao: 0.4 }); g.box(0, 0.1, 0, 2.5, 0.08, 4.3, { col: '#23262a', skip: '' }); });
const pileM = () => shape('cw-pile', (g) => { for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.25 + (i % 5) * 0.16; g.ball(Math.cos(a) * r, 0.1 + (12 - i) * 0.035, Math.sin(a) * r * 1.5, 0.34, 0.27, 0.32, { col: ['#24272c', '#33506b', '#2c2f35', '#5a4a34', '#6d7378'][i % 5], n: 7, m: 4 }); } });

// ---------- משותף ----------
function start(R, role, near, title) {
  const { E } = R, base = poiSpot(E, 'city_hall');
  R.run = false; R.base = base;
  const far = D(E.pos(), base) > 260;

  R.car(role, { ...ahead(base.road, base.road.heading, 4), heading: base.road.heading, cls: base.road.cls });
  R.title = title;
  R.onEvent = (type, e) => { // מכות בדרך — פחות "עבודה נקייה"
    if (type !== 'vehicle:collision' || !e || e.vid !== R.vid(role) || e.vid !== E.pos().vid) return;
    const k = Number(e.impulse) || 4; if (k < 3.5 || (e.other === 'terrain' && k < 7) || R.M.t - (R.hitT || -9) < 1.5) return;
    R.hitT = R.M.t; R.slip('מכה ברכב של העירייה — לאט', clamp(3 + (k - 3) * 1.5, 3, 14), false);
  };
  R.add({ id: 'truck', req: { role }, at: null, go: 'עלה על הרכב של העירייה', tick: () => true, done() { R.run = true; if (role === GARB) dressGarbage(R, R.vid(role)); } });
  return { base, far };
}
const guardRoad = (R, at, r = 26) => { let t = 0; const f = (dt) => { if ((t -= dt) <= 0) { t = 14; try { R.E.api('traffic').clearArea(at.x, at.z, r); } catch { /* */ } } }; R.frames.add(f); return () => R.frames.delete(f); };
// "הנח קונוס" — נקודה אחרי נקודה; list נשמר כדי לאסוף בסוף
function conePts(R, pts, list, signLast) {
  return pts.map((p, i) => {
    const sign = signLast && i === pts.length - 1;
    return { id: 'cone', at: () => p, r: 1.7, label: sign ? 'השלט' : 'קונוס', req: { foot: true }, go: `צא ושים ${sign ? 'שלט ״עבודות בכביש״' : 'קונוס'} בסימון (${i + 1} מתוך ${pts.length})`, f: sign ? 'הצב את השלט' : 'הנח קונוס',
      enter(t) { t.o = sign ? worksSign() : coneM(); if (R.E.pos().mode === 'foot') R.hand('carry', t.o); else t.wait2 = true; },
      tick() { const t = R.cur; if (t.wait2 && R.E.pos().mode === 'foot') { t.wait2 = false; R.hand('carry', t.o); } return false; },
      act() { const t = R.cur; R.hand(null, null); t.o.position.set(0, 0, 0); t.o.rotation.set(0, 0, 0); R.put(t.o, p.x, p.z, p.h || 0); list.push(t.o); R.E.play('click'); } };
  });
}
const collect = (R, at, list, more) => ({ id: 'collect', now: 'אוספים את הקונוסים…', at, r: 2.4, label: 'קונוסים', req: { foot: true }, go: 'אסוף את הקונוסים', f: 'אסוף את הקונוסים והשלט', wait: true, enter(t) { t.k = -1; },
  act() { const t = R.cur; if (t.k >= 0) return false; t.k = 0; const v = R.E.vehicle(R.vid(TRUCK)); R.P.gesture && R.P.gesture('lift', 1.2); list.forEach((o, i) => R.after(i * 0.18, () => { const to = v ? ahead(v, v.heading, -1.7) : R.E.pos(); glide(R, o, o.position, { x: to.x, y: (v ? v.y || 0 : o.position.y) + 1.2, z: to.z }, 0.6, () => R.drop(o)); })); return true; },
  tick(dt) { const t = R.cur; if (t.k >= 0) t.k += dt; return t.k > 0.9 + list.length * 0.18; }, done() { list.length = 0; if (more) more(); } });

// ---------- מצב 1: פנסים ----------
function lamp(R) {
  const { E, r } = R, C = E.api('city');
  const { base } = start(R, TRUCK, null, 'החלפת נורות');
  // פנסים אמיתיים ליד כביש, 90–420 מ' מהעירייה
  const all = shuffle(r, C.lampsNear(base.x, base.z, 430)).filter((l) => D(l, base) > 90 && l.h > 3);
  const list = [];
  for (const l of all) {
    if (list.length >= 2) break;
    if (list.some((q) => D(q, l) < 70 || D(q, l) > 420)) continue;
    const q = E.env().net.nearest(l.hx, l.hz, { maxDist: 14, filter: (e) => !e.bridge && e.cls !== 'highway' });
    if (!q || D(q, l) > 13) continue;
    const rt = (l.x - q.x) * Math.cos(q.heading) + (l.z - q.z) * Math.sin(q.heading), side = rt >= 0 ? 1 : -1, h = side > 0 ? q.heading : q.heading + Math.PI;
    const sh = E.shoulder({ x: q.x, z: q.z, heading: h, cls: q.cls }, -0.3); if (!sh) continue;
    const pad = { ...ahead(sh, h, 1.6), h };
    if (E.isWater(pad.x, pad.z) || Math.abs(groundY(E, pad.x, pad.z) - l.y) > 0.9) continue;
    list.push({ ...l, pad });
  }
  if (!list.length) { R.failed = 'none'; return; }
  for (const l of list) { C.lampOn(l.id, false); R.keep(() => { if (!l.fixed) C.lampOn(l.id, true); }); } // בסוף (גם בביטול) כל הפנסים של העיר דולקים
  clearCars(R, list.flatMap((l) => [l.pad, ahead(l.pad, l.pad.h, -6)]), 6);
  let done = 0, k = 0;
  // סל ההרמה: על הארגז של הטנדר, שתי זרועות ובסיס. k — 0 למטה (ליד הדופן האחורית), 1 — מתחת לראש הפנס
  const bk = basketM(), arm1 = cyl(0.09, 1, mat(COL, { r: 0.5, m: 0.3 })), arm2 = cyl(0.07, 1, mat('#e8e4d8', { r: 0.5, m: 0.3 })), foot = shape('cw-turret', (g) => { g.cyl(0, 0, 0, 0.34, 0.3, 0.3, 10, { col: '#3a3f45' }); g.box(0, 0.3, 0, 0.34, 0.4, 0.34, { col: COL, skip: '' }); });
  for (const o of [bk, arm1, arm2, foot]) R.root.add(o);
  const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 }, K = { x: 0, y: 0, z: 0 };
  const L = () => list[Math.min(done, list.length - 1)];
  const pose = () => {
    const v = E.vehicle(R.vid(TRUCK)); if (!v) return null;
    const y = v.y || groundY(E, v.x, v.z), b = ahead(v, v.heading, -1.55), d = ahead(v, v.heading, -3.35), l = L(), e = smooth(k);
    foot.position.set(b.x, y + 0.92, b.z); foot.rotation.y = -v.heading;
    A.x = b.x; A.z = b.z; A.y = y + 1.55;
    const up = Math.min(1, k * 1.25), side = smooth(clamp((k - 0.25) / 0.75, 0, 1));
    B.x = d.x + (l.hx - d.x) * side; B.z = d.z + (l.hz - d.z) * side; B.y = y + 0.12 + (l.hy - 2.05 - y - 0.12) * smooth(up);
    K.x = (A.x + B.x) / 2 - fx(v.heading) * (1 - e) * 0.2 + fx(v.heading) * e * 1.0; K.z = (A.z + B.z) / 2 - fz(v.heading) * (1 - e) * 0.2 + fz(v.heading) * e * 1.0; K.y = Math.max(A.y, B.y + 0.1) + 0.55 * (1 - e) - e * 0.6;
    bk.position.set(B.x, B.y, B.z); bk.rotation.y = -v.heading;
    return v;
  };
  R.frames.add(() => { const v = pose(); if (!v) return; beam(arm1, A, K, 0.09); beam(arm2, K, { x: B.x, y: B.y + 0.1, z: B.z }, 0.07); if (R.up) { R.P.puppet({ x: B.x, y: B.y + 0.06, z: B.z, heading: R.upH, speed: 0, noShade: true }); } });
  const out = () => { if (!R.up) return; R.up = false; R.P.puppet(null); R.P.cameraCut(null); R.lock(false); };
  R.keep(out);
  R.hud(() => ({ title: R.title, left: R.run ? undefined : null, rows: [...list.map((l, i) => ({ name: `פנס ${i + 1}`, text: l.fixed ? 'דולק ✓' : 'כבוי', ok: l.fixed, on: i === done })), ...(R.up ? [{ name: 'גובה הסל', text: `${(0.1 + k * (L().h - 2)).toFixed(1)} מ'`, k, col: COL }] : [])], note: R.up ? 'W — למעלה · S — למטה' : '' }));
  const cam = () => { const l = L(), v = E.vehicle(R.vid(TRUCK)), h = v ? v.heading : 0, c = ahead({ x: B.x, z: B.z }, h, -5.6, -4.4), y = groundY(E, c.x, c.z); return { x: c.x, y: Math.max(y + 1.6, B.y + 1.4), z: c.z, l }; };
  const lift = (id, dir, go) => ({ id, req: undefined, at: null, go,
    enter(t) { t.spd = 0; },
    tick(dt) {
      const t = R.cur, I = E.input, w = I && I.down('up'), s = I && I.down('down'), on = (dir > 0 ? w : s) ? 1 : (dir > 0 ? s : w) ? -1 : 0;
      t.spd += ((on * 0.24) - t.spd) * Math.min(1, dt * 5);
      k = clamp(k + t.spd * dir * dt, 0, 1);
      if (R.up) { E.lockMark(true); pose(); const c = cam(); R.P.cameraMove(c.x, c.y, c.z, B.x, B.y + 1.3, B.z, 52); }
      return dir > 0 ? k > 0.985 : k < 0.015;
    } });
  list.forEach((l, i) => {
    const cones = [], pts = [ahead(l.pad, l.pad.h, -6.2, -1.1), ahead(l.pad, l.pad.h, -8, 0.3)].map((q) => ({ x: q.x, z: q.z, h: l.pad.h }));
    let free = null;
    R.add({ id: 'drive', req: { role: TRUCK }, at: () => l.pad, label: 'הפנס הכבוי', park: { r: 3, kmh: 4, h: () => l.pad.h, tol: 0.4 }, go: `סע לפנס הכבוי (${i + 1} מתוך ${list.length}) ועצור על הסימון שמתחתיו`, enter() { R.pad(l.pad); E.api('traffic').clearArea(l.pad.x, l.pad.z, 16); }, done() { R.pad(null); free = guardRoad(R, l.pad); } },
      ...conePts(R, pts, cones),
      { id: 'basket', at: () => { const v = E.vehicle(R.vid(TRUCK)); return v && ahead(v, v.heading, -4.1); }, r: 2.2, label: 'סל ההרמה', req: { foot: true }, go: 'גש לסל ההרמה שמאחורי הטנדר', f: 'היכנס לסל',
        act() { const v = pose(); R.lock(true); R.up = true; R.upH = v ? hd(B, { x: l.hx, z: l.hz }) : 0; if (!Number.isFinite(R.upH) || D(B, { x: l.hx, z: l.hz }) < 0.4) R.upH = v ? v.heading : 0; const c = cam(); R.cam(c, { x: B.x, y: B.y + 1.3, z: B.z }, { sec: 600, fov: 52, blend: 0.6 }); E.flash('W — להרים את הסל', 2200); } },
      lift('rise', 1, 'החזק W — הרם את הסל עד הפנס'),
      { id: 'swap', now: 'מחליפים נורה…', at: null, r: 9, go: 'החלף את הנורה', f: 'החלף את הנורה', wait: true, enter(t) { t.k = -1; },
        act() { const t = R.cur; if (t.k >= 0) return false; t.k = 0; R.P.setAction('reach'); t.old = bulbM(false); t.nw = bulbM(true); R.root.add(t.old, t.nw); t.nw.visible = false; E.play('click');
          const head = { x: l.hx, y: l.hy - 0.06, z: l.hz }, bs = { x: B.x + 0.25, y: B.y + 0.75, z: B.z + 0.1 };
          t.old.position.set(head.x, head.y, head.z);
          R.after(0.7, () => glide(R, t.old, head, bs, 0.7, () => { t.nw.visible = true; glide(R, t.nw, bs, head, 0.8, () => { C.lampOn(l.id, true); l.fixed = true; E.play('click'); R.drop(t.nw); E.notify('ויהי אור! הפנס דולק', { kind: 'ok' }); }); })); return true; },
        tick(dt) { const t = R.cur; if (t.k >= 0) t.k += dt; E.lockMark(true); return t.k > 3.4; }, done() { R.P.setAction(null, { prop: null }); R.drop(this.old); } },
      lift('lower', -1, 'החזק S — הורד את הסל'),
      { id: 'out', at: null, tick: () => { const v = E.vehicle(R.vid(TRUCK)), q = v ? ahead(v, v.heading, -4.7) : null; out(); if (q) { try { R.P.teleport(q.x, q.z, v.heading); } catch { /* */ } } k = 0; return true; } },
      collect(R, () => pts[0], cones, () => { done = i + 1; if (free) free(); }));
  });
}

// ---------- מצב 2: פינוי פחים ----------
function bins(R) {
  const { E, r } = R;
  const { base } = start(R, GARB, null, 'פינוי פחים');
  const spots = chain(E, r, base, 4, 60, 150, { extra: 0.9, home: 520, end: 14, cls: ['street', 'lane', 'avenue'] });
  if (!spots.length) { R.failed = 'none'; return; }
  let n = 0, wrong = 0;
  spots.forEach((sp, i) => {
    sp.green = binM('green'); sp.green.rotation.order = 'YXZ'; const q = ahead(sp, sp.h, 0, 0.45); R.put(sp.green, q.x, q.z, sp.h); sp.gAt = { x: q.x, z: q.z, h: sp.h };
    for (let b = 0; b < 2; b++) { const g = bagM(i + b); g.position.set(b ? 0.13 : -0.12, 0.72, b ? 0.12 : -0.1); sp.green.add(g); (sp.bags || (sp.bags = [])).push(g); }
    sp.green.userData.lid.rotation.x = 0.55;
    if (i === 0 || r() < 0.55) { sp.orange = binM('orange'); const o = ahead(sp, sp.h, 0, -0.55); R.put(sp.orange, o.x, o.z, sp.h); sp.oAt = { x: o.x, z: o.z, h: sp.h }; }
  });
  const skipAt = (() => { const l = chain(E, r, spots[spots.length - 1], 1, 110, 260, { extra: 2.6, end: 16, cls: ['street', 'avenue'] })[0]; return l || null; })();
  const truck = () => E.vehicle(R.vid(GARB)), rear = (d = 4.75, s = 0) => { const v = truck(); return v ? ahead(v, v.heading, -d, s) : null; };
  R.hud(() => ({ title: R.title, left: R.run ? undefined : null, rows: [{ name: 'פחים שרוקנו', text: `${n}/${spots.length}` }, { name: 'המשאית', text: Math.round((n / spots.length) * 100) + '%', k: n / spots.length, col: '#46ab74' }], note: wrong ? 'פח כתום — אריזות: משאית אחרת לוקחת אותו' : 'ירוק — אשפה. כתום — לא לגעת!' }));
  R.frames.add(() => { const v = R.vid(GARB); if (!v || !E.vehicle(v)) return; if (!(R.body && R.body.parent)) dressGarbage(R, v); });
  clearCars(R, spots.map((q) => q.road), 9);
  let held = null; // הפח שדוחפים
  R.frames.add(() => { const p = E.pos(); for (const q of spots) { const on = D(p, q) < 110; if (q.green !== held) q.green.visible = on; if (q.orange) q.orange.visible = on; } }); // רחוקים — לא מצוירים
  R.frames.add(() => { if (!held) return; const p = E.pos(), q = ahead(p, p.heading, 0.72); held.position.set(q.x, groundY(E, q.x, q.z), q.z); held.rotation.set(0.24, -p.heading, 0); });
  R.keep(() => { held = null; });
  spots.forEach((sp, i) => {
    R.add({ id: 'drive', req: { role: GARB }, at: () => sp.road, label: 'פח לפינוי', r: 11, go: `סע לפח ${i + 1} מתוך ${spots.length} ועצור לידו`, tick: () => { const p = E.pos(); return D(p, sp.road) < 11 && p.kmh < 3; } },
      { id: 'take', at: () => sp, r: 2.3, label: 'הפח', req: { foot: true }, go: 'צא וקח את הפח הירוק', wait: true,
        f: () => { const c = R.cur.c; return c === 'orange' ? 'קח את הפח הכתום (אריזות)' : 'קח את הפח הירוק'; },
        enter(t) { t.c = 'green'; t.ok = false; },
        tick() { const t = R.cur, p = E.pos(), c = sp.oAt && D(p, sp.oAt) < D(p, sp.gAt) ? 'orange' : 'green'; if (c !== t.c) { t.c = c; E.stepChanged(R.M); } return t.ok; },
        act() { const t = R.cur; if (t.c === 'orange') { wrong++; R.slip('פח כתום הוא לאריזות — לא לזבל!', 8, wrong > 1); return false; } t.ok = true; held = sp.green; sp.green.userData.lid.rotation.x = 0; R.P.setAction('carryHeavy', { prop: null }); return true; } },
      { id: 'hook', now: 'הפח מתרוקן…', at: () => rear(5.8), r: 1.8, label: 'המתקן של המשאית', req: { foot: true }, go: 'דחוף את הפח אל המתקן שמאחורי המשאית', f: 'חבר את הפח והרם', wait: true, enter(t) { t.k = -1; },
        act() {
          const t = R.cur, v = truck(); if (t.k >= 0 || !v) return false;
          t.k = 0; held = null; R.P.setAction(null, { prop: null }); t.v = { x: v.x, z: v.z, h: v.heading, y: v.y || groundY(E, v.x, v.z) };
          const c = ahead(v, v.heading, -7.9, 4.4), y = t.v.y, l = rear(4.9); R.lock(true); R.cam({ x: c.x, y: y + 2.7, z: c.z }, { x: l.x, y: y + 1.7, z: l.z }, { sec: 5.6, fov: 52, blend: 0.6 }); E.play('click'); return true;
        },
        // הפח עולה לאורך המתקן, מתהפך אל תוך המשאית, מתנער, ויורד
        tick(dt) {
          const t = R.cur; if (t.k < 0) return false;
          t.k += dt; E.lockMark(true);
          const o = sp.green, up = smooth((t.k - 0.4) / 1.1), dn = smooth((t.k - 3.9) / 1.2), e = up * (1 - dn), tip = smooth((t.k - 1.1) / 0.9) * (1 - smooth((t.k - 3.6) / 0.9)), sh = t.k > 2.1 && t.k < 3.4 ? Math.sin(t.k * 34) * 0.05 : 0;
          // נשען עם השפה על המתקן ומסתובב סביבה: הבסיס עולה מעל, והפתח בתוך המשאית
          const a = tip * 2.15 + sh, ca = Math.cos(a), sa = Math.sin(a), q = ahead(t.v, t.v.h, -5.0 + e * 0.16 - (sa + 0.37 * ca)); o.position.set(q.x, t.v.y + 1.0 + e * 0.62 - ca + 0.37 * sa, q.z);
          o.rotation.set(0, 0, 0); o.rotation.y = -t.v.h + Math.PI; o.rotation.x = a; // ‎+z המקומי של הפח — אל המשאית
          o.userData.lid.rotation.x = tip * 1.9;
          if (t.k > 2.05 && !t.fell) { t.fell = true; sp.bags.forEach((b, j) => { const w = new THREE.Vector3(); b.getWorldPosition(w); R.root.add(b); b.position.copy(w); const to = ahead(t.v, t.v.h, -4.35, j ? 0.35 : -0.3); R.after(j * 0.25, () => glide(R, b, w, { x: to.x, y: t.v.y + 1.12, z: to.z }, 0.5, () => { E.play('click'); }, 2)); }); }
          if (t.k > 4.6 && !t.pack) { t.pack = true; for (const b of sp.bags) R.drop(b); n++; E.stepChanged(R.M); }
          return t.k > 5.3;
        },
        done() { R.lock(false); R.P.cameraCut(null); sp.green.userData.lid.rotation.x = 0; held = sp.green; R.P.setAction('carryHeavy', { prop: null }); } },
      { id: 'back', at: () => sp.gAt, r: 1.8, label: 'המקום של הפח', req: { foot: true }, go: 'החזר את הפח הריק למקום', f: 'השאר כאן את הפח', act() { held = null; R.P.setAction(null, { prop: null }); R.put(sp.green, sp.gAt.x, sp.gAt.z, sp.h); sp.green.rotation.x = 0; } });
  });
  if (!skipAt) return;
  const sk = skipM(), rd = skipAt.road, side = skipAt.side >= 0 ? 1 : -1, h = side > 0 ? rd.heading : rd.heading + Math.PI;
  R.put(sk, skipAt.x, skipAt.z, h);
  const dump = { ...ahead(skipAt, h, 0, -2.75), h };
  clearCars(R, [dump, skipAt, ahead(dump, h, 6)], 8);
  R.add({ id: 'dump', req: { role: GARB }, at: () => dump, label: 'תחנת המעבר', park: { r: 3.6, kmh: 3, h: () => dump.h, both: true, tol: 0.5 }, go: 'סע לתחנת המעבר ועצור ליד המכולה הכחולה', enter() { R.pad(dump); }, done() { R.pad(null); } },
    { id: 'empty', req: null, at: null, go: 'פורקים…', enter(t) { t.k = 0; const y = groundY(E, dump.x, dump.z), c = ahead(dump, dump.h, -6.5, 9.5); R.lock(true); R.cam({ x: c.x, y: y + 4.2, z: c.z }, { x: skipAt.x, y: y + 1.2, z: skipAt.z }, { sec: 6, fov: 50 }); const p = t.p = pileM(); R.put(p, skipAt.x, skipAt.z, h, 0.2); p.scale.set(1.2, 0.01, 1.1); for (let i = 0; i < 6; i++) R.after(1.2 + i * 0.35, () => { const b = bagM(i), v = truck(), a = v ? ahead(v, v.heading, -1 + i * 0.4, 1.2) : skipAt; R.root.add(b); glide(R, b, { x: a.x, y: y + 2.9, z: a.z }, { x: skipAt.x + (i % 3 - 1) * 0.5, y: y + 0.9, z: skipAt.z + (i % 2 - 0.5) }, 0.7, () => R.drop(b), 3); }); },
      tick(dt) { const t = R.cur; t.k += dt; E.lockMark(true); t.p.scale.y = 0.01 + 1.1 * smooth((t.k - 1.6) / 2.4); return t.k > 5.4; }, done() { R.lock(false); R.P.cameraCut(null); } });
}

// ---------- מצב 3: בור בכביש ----------
function pothole(R) {
  const { E, r } = R;
  const { base } = start(R, TRUCK, null, 'תיקון בור');
  const sp = chain(E, r, base, 1, 170, 480, { end: 30, cls: ['street', 'avenue'] })[0] || chain(E, r, base, 1, 90, 480, { end: 14 })[0];
  if (!sp) { R.failed = 'none'; return; }
  const h = sp.side >= 0 ? sp.road.heading : sp.road.heading + Math.PI, sh = E.shoulder({ ...sp.road, heading: h }, -2.4) || sp.road;
  const P0 = { x: sh.x, z: sh.z, h }, pad = { ...ahead(P0, h, 6.4), h }, list = [];
  clearCars(R, [P0, pad, ahead(P0, h, -5)], 7);
  const hole = holeM(), y0 = 0.035; R.put(hole, P0.x, P0.z, 0, y0); hole.rotation.set(-Math.PI / 2, 0, -h); hole.renderOrder = 2;
  const heap = heapM(); R.put(heap, P0.x, P0.z, h, 0.0); heap.visible = false;
  const patch = patchM(); R.put(patch, P0.x, P0.z, 0, y0 + 0.01); patch.rotation.set(-Math.PI / 2, 0, -h); patch.visible = false; patch.renderOrder = 3;
  let k = 0, pk = 0; const pts = [ahead(P0, h, -0.45, -0.3), ahead(P0, h, 0.0, 0.35), ahead(P0, h, 0.45, -0.2)];
  const plate = plateM(); plate.visible = false; R.root.add(plate);
  const rear = () => { const v = E.vehicle(R.vid(TRUCK)); return v && ahead(v, v.heading, -3.4); };
  R.hud(() => ({ title: R.title, left: R.run ? undefined : null, rows: [{ name: 'סימון', text: `${list.length}/4`, ok: list.length > 3 }, { name: 'מילוי', text: Math.round(k * 100) + '%', k, col: '#8d8a83' }, { name: 'הידוק', text: `${pk}/3`, k: pk / 3, col: COL }] }));
  const cones = [[-2.6, 1.0], [-3.4, -0.3], [-2.8, -1.7], [-6.2, -0.3]].map(([f, s]) => ({ ...ahead(P0, h, f, s), h }));
  R.add({ id: 'drive', req: { role: TRUCK }, at: () => pad, label: 'הבור בכביש', park: { r: 3.4, kmh: 4, h: () => h, tol: 0.5 }, go: 'סע לבור ועצור על הסימון, לפני הבור', enter() { R.pad(pad); E.api('traffic').clearArea(P0.x, P0.z, 20); }, done() { R.pad(null); guardRoad(R, P0); } },
    ...conePts(R, cones, list, true),
    { id: 'sack', at: rear, r: 2, label: 'הטנדר', req: { foot: true }, go: 'קח שק אספלט מהטנדר', f: 'קח שק אספלט', act() { R.sack = sackM(); R.hand('carryHeavy', R.sack); } },
    { id: 'pour', at: () => ahead(P0, h, 1.25), r: 1.7, label: 'הבור', req: { foot: true }, go: 'חזור לבור עם האספלט', hold: { label: 'שופכים אספלט לבור', seconds: 3.2, pose: 'work', focus: () => ({ x: P0.x, y: groundY(E, P0.x, P0.z) + 0.2, z: P0.z }), camDist: 3.6, onStart() { R.hand('work', R.sack); heap.visible = true; }, onProgress(q) { k = Math.max(k, q); heap.scale.set(0.35 + 0.65 * k, 0.25 + 0.75 * k, 0.35 + 0.65 * k); } }, done() { R.hand(null, null); R.drop(R.sack); R.sack = null; k = 1; hole.visible = false; } },
    { id: 'plate', at: rear, r: 2, label: 'הטנדר', req: { foot: true }, go: 'קח את המהדקת מהטנדר', f: 'קח את המהדקת', act() { plate.visible = true; R.P.setAction('carryHeavy', { prop: null }); R.plate = true; } },
    ...pts.map((q, i) => ({ id: 'pack', at: () => q, r: 1.6, label: 'להדק כאן', req: { foot: true }, go: `דחוף את המהדקת על האספלט (${i + 1} מתוך 3)`, hold: { label: 'מהדקים', seconds: 1.5, pose: 'carryHeavy', prop: undefined, focus: () => ({ x: q.x, y: groundY(E, q.x, q.z) + 0.3, z: q.z }), stand: () => ahead(q, h, 0.95), camDist: 3.2, onProgress(z) { R.shake = z < 1; } }, enter() { R.P.setAction('carryHeavy', { prop: null }); }, done() { pk = i + 1; R.shake = false; heap.scale.y = [0.6, 0.3, 0.1][i]; patch.visible = true; if (i === 2) { heap.visible = false; } } })),
    { id: 'plateback', at: rear, r: 2.2, label: 'הטנדר', req: { foot: true }, go: 'החזר את המהדקת לטנדר', f: 'שים את המהדקת בטנדר', enter() { R.P.setAction('carryHeavy', { prop: null }); }, act() { R.plate = false; plate.visible = false; R.P.setAction(null, { prop: null }); } },
    collect(R, () => ahead(P0, h, -3), list));
  R.frames.add(() => { if (!R.plate) return; const p = E.pos(), q = ahead(p, p.heading, 0.95), s = R.shake ? Math.sin(E.time() * 70) * 0.025 : 0; plate.position.set(q.x, groundY(E, q.x, q.z) + 0.02 + Math.abs(s), q.z); plate.rotation.set(0, -p.heading, s); });
  R.onDone = () => { if (patch.visible) leaveInWorld(R, patch); };
}

// ---------- מצב 4: שטיפת קשקוש ----------
const WW = 4.4, WH = 2.0, GX = 22, GY = 8;
function wash(R) {
  const { E, r } = R;
  const { base } = start(R, TRUCK, null, 'ניקוי קיר');
  const flat = (sp) => { const w = wallAt(E, sp); const C = E.api('city'); if (!w || D(w, sp) > 6 || (C.shopAt && C.shopAt(w.x, w.z, 17))) return null; const y = groundY(E, sp.x, sp.z) + 1.4;
    for (const s of [-2.2, 2.2]) { const o = ahead(w, w.h, 1.6, s), t = C.raycast({ x: o.x, y, z: o.z }, { x: -fx(w.h), y: 0, z: -fz(w.h) }, 2.4); if (!t || Math.abs(t.distance - 1.6) > 0.3) return null; } return w; };
  const old = E.api('world').poi('old_town_market'); // העיר העתיקה: קירות אבן בלי חלונות ראווה
  const sp = chain(E, r, old, 1, 60, 330, { end: 12, ok: flat })[0] || chain(E, r, base, 1, 60, 700, { end: 8, ok: flat })[0];
  if (!sp) { R.s.mode = 'pothole'; R.tasks.length = 0; return pothole(R); }
  const w = sp.ok, words = pick(r, DATA.graffiti), cols = shuffle(r, ['#e0352b', '#2f7fe0', '#1f9a58', '#8e44ad', '#f08a1c', '#1b1d22']);
  const art = board(WW, WH, 1024, (g, W, H) => {
    g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round';
    words.forEach((s, i) => { g.save(); g.translate(W * [0.62, 0.27, 0.72][i], H * [0.33, 0.56, 0.78][i]); g.rotate([-0.05, 0.09, -0.08][i]); g.font = `900 ${[104, 92, 76][i]}px ${'"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.lineWidth = 22; g.strokeStyle = cols[i + 3]; g.strokeText(s, 0, 0); g.lineWidth = 7; g.strokeStyle = '#ffffff'; g.strokeText(s, 0, 0); g.fillStyle = cols[i]; g.fillText(s, 0, 0); g.restore(); });
    g.lineWidth = 11; for (let i = 0; i < 6; i++) { g.strokeStyle = cols[i]; g.beginPath(); for (let q = 0; q < 30; q++) g.lineTo(W * (0.08 + i * 0.165) + Math.cos(q * 0.5 + i) * (8 + q * 1.4), H * (i % 2 ? 0.16 : 0.86) + Math.sin(q * 0.5 + i) * (6 + q)); g.stroke(); g.fillStyle = cols[i]; for (let q = 0; q < 3; q++) g.fillRect(W * (0.1 + i * 0.16) + q * 13, H * 0.5, 6, 40 + ((i * 31 + q * 47) % 90)); }
  }, { alpha: true, decal: true });
  const wy = groundY(E, w.x, w.z) + 0.35 + WH / 2, at = ahead(w, w.h, 0.03);
  art.position.set(at.x, wy, at.z); art.rotation.y = -w.h + Math.PI; R.root.add(art); art.castShadow = false;
  const g2 = art.userData.g, W = art.userData.cv.width, HH = art.userData.cv.height, cell = new Uint8Array(GX * GY);
  let clean = 0, jetOn = false, ux = 0, vy = 0;
  const jet = cyl(0.03, 1, mat('#dff2ff', { r: 0.2, m: 0, e: 0x9fd4f5, ei: 0.55 })), spray = shape('cw-spray', (g) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.05 + (i % 4) * 0.05; g.ball(Math.cos(a) * q, Math.sin(a) * q, (i % 3) * 0.05, 0.05, 0.05, 0.05, { col: '#eaf7ff', n: 5, m: 3 }); } }, true);
  jet.visible = spray.visible = false; jet.castShadow = false; R.root.add(jet, spray);
  const sh = sp.side >= 0 ? sp.road.heading : sp.road.heading + Math.PI, s0 = E.shoulder({ ...sp.road, heading: sh }, -0.4) || sp.road, pad = { ...ahead(s0, sh, 4.2), h: sh };
  clearCars(R, [pad, s0], 7);
  const rear = () => { const v = E.vehicle(R.vid(TRUCK)); return v && ahead(v, v.heading, -3.4); };
  R.hud(() => ({ title: R.title, left: R.run ? undefined : null, rows: [{ name: 'הקיר נקי', text: Math.round(clean * 100) + '%', k: clean, col: '#4fb3e8' }], note: R.lance ? 'החזק F ולך לאורך הקיר: הסילון מנקה את מה שמולך' : '' }));
  const front = (d) => ahead(w, w.h, d);
  R.add({ id: 'drive', req: { role: TRUCK }, at: () => pad, label: 'הקיר המקושקש', park: { r: 4, kmh: 4, h: () => sh, both: true, tol: 0.6 }, go: 'סע אל הקיר המקושקש ועצור על הסימון', enter() { R.pad(pad); E.api('traffic').clearArea(pad.x, pad.z, 14); }, done() { R.pad(null); const q = front(2.2); const m = washerM(), z = ahead(q, w.h + Math.PI / 2, 2.6); R.put(m, z.x, z.z, w.h); R.washer = m; } },
    { id: 'lance', at: rear, r: 2.1, label: 'הטנדר', req: { foot: true }, go: 'קח את צינור השטיפה מהטנדר', f: 'קח את צינור השטיפה', act() { R.lance = lanceM(); R.hand('fuel', R.lance); } },
    { id: 'spray', at: () => { // הצד שעוד מלוכלך הכי הרבה
        let b = 0, bd = -1; for (let i = 0; i < GX; i++) { let q = 0; for (let j = 0; j < GY; j++) q += cell[i * GY + j] ? 0 : 1; const z = q * 10 - Math.abs(i - (ux * GX)); if (q && z > bd) { bd = z; b = i; } }
        return ahead(w, w.h, 1.7, ((b + 0.5) / GX - 0.5) * WW); }, r: 3.4, label: 'לשטוף כאן', req: { foot: true }, go: 'גש לקיר עם הצינור', f: 'החזק — שטוף את הקיר', wait: true,
      enter(t) { t.t2 = 0; t.up = 0; ux = 0.5; }, act() { const t = R.cur; t.on = true; t.auto = !E.actionDown(); if (t.auto) t.autoT = 0.5; return true; },
      tick(dt) {
        const t = R.cur, p = E.pos(), dx = p.x - w.x, dz = p.z - w.z, away = dx * fx(w.h) + dz * fz(w.h), lat = dx * Math.cos(w.h) + dz * Math.sin(w.h);
        if (t.on && (t.auto ? (t.autoT -= dt) <= 0 : !E.actionDown())) t.on = false;
        jetOn = !!t.on && away > 0.5 && away < 4.6 && Math.abs(lat) < WW / 2 + 0.5;
        if (t.on && !jetOn && (t.msg = (t.msg || 0) - dt) <= 0) { t.msg = 2; E.flash('עמוד מול הקשקוש, קרוב לקיר', 1200, 'warn'); }
        if (!jetOn) return clean >= 0.93;
        t.t2 += dt; vy = 0.5 + 0.46 * Math.sin(t.t2 * 3.1); const wob = Math.sin(t.t2 * 7.3) * 0.16, la = clamp(lat + wob, -WW / 2, WW / 2); ux = la / WW + 0.5;
        // המישור מוצג הפוך (פונה אל הרחוב): ‎x בקנבס = 1 − u
        const X = (1 - ux) * W, Y = (1 - vy) * HH, rad = 62; g2.globalCompositeOperation = 'destination-out'; g2.beginPath(); g2.arc(X, Y, rad, 0, 7); g2.fill(); g2.globalCompositeOperation = 'source-over';
        if ((t.up += dt) > 0.06) { t.up = 0; art.material.map.needsUpdate = true; }
        const ci = ux * GX, cj = vy * GY, rr = rad / W * GX; let nn = 0;
        for (let i = 0; i < GX; i++) for (let j = 0; j < GY; j++) { const q = i * GY + j; if (!cell[q] && Math.hypot(i + 0.5 - ci, (j + 0.5 - cj) * (WH / GY) / (WW / GX)) < rr * 1.12) cell[q] = 1; nn += cell[q]; }
        clean = nn / cell.length;
        return clean >= 0.93;
      }, done() { jetOn = false; clean = 1; R.drop(art); R.hand(null, null); R.drop(R.lance); R.lance = null; E.notify('הקיר נקי!', { kind: 'ok' }); } },
    { id: 'pack', at: () => { const q = R.washer ? R.washer.position : front(2); return { x: q.x, z: q.z }; }, r: 2.2, label: 'מכונת השטיפה', req: { foot: true }, go: 'החזר את מכונת השטיפה לטנדר', f: 'קפל את הציוד', act() { const v = E.vehicle(R.vid(TRUCK)), o = R.washer; if (v && o) { const q = ahead(v, v.heading, -1.7); glide(R, o, o.position, { x: q.x, y: (v.y || 0) + 1.0, z: q.z }, 0.8); } R.P.gesture && R.P.gesture('lift', 1); } },
    { id: 'end', at: null, tick: () => R.cur.t > 1.1 });
  R.frames.add(() => {
    jet.visible = spray.visible = jetOn; if (!jetOn) return;
    const p = E.pos(), a = ahead(p, p.heading, 0.95, 0.25), q = ahead(w, w.h, 0.06, (ux - 0.5) * WW), y = wy - WH / 2 + vy * WH;
    beam(jet, { x: a.x, y: (p.y || 0) + 1.15, z: a.z }, { x: q.x, y, z: q.z }, 0.022); spray.position.set(q.x, y, q.z); spray.rotation.set(0, -w.h, E.time() * 23); spray.scale.setScalar(0.9 + 0.3 * Math.sin(E.time() * 40));
  });
}

const MODES = { lamp, bins, pothole, wash };
const H = handlerOf((R) => (MODES[R.s.mode] || bins)(R), COL);

export default {
  id: 'cityworks', name: 'שירותי העירייה', after: 'm07', lic: null, color: COL, icon: 'wrench', data: 'jobs/cityworks.json', giver: 'rivi',
  desc: 'פנסים כבויים, פחים מלאים, בורות וקשקושים — מתקנים את העיר ורואים את ההבדל',
  depot: (ctx) => { const p = ctx.api('world').poi('city_hall'); return { x: p.x, z: p.z, r: 32, name: 'מוקד העירייה', sub: 'לקחת קריאה' }; },
  quote: [{ distance: 500, timeLimit: 270 }, { distance: 900, timeLimit: 400 }],
  roles: { [TRUCK]: { types: ['maint', 'servicevan', 'pickup'], name: 'טנדר התחזוקה', color: 0xf08a1c }, [GARB]: { types: ['truck'], name: 'משאית הזבל', color: 0x2f8f5b } },
  variants: [{ id: 'lamp', name: 'פנסים כבויים' }, { id: 'bins', name: 'פינוי פחים' }, { id: 'pothole', name: 'בור בכביש' }, { id: 'wash', name: 'ניקוי קיר' }],
  makeJob(J) {
    DATA = J.data || DATA;
    if (!DATA) return null;
    const m = J.v.id, t = DATA.modes[m] || {}, time = { lamp: 320, bins: 400, pothole: 270, wash: 285 }[m] || 300;
    return jobDef(J, 'city_work', {
      time, distance: { lamp: 700, bins: 800, pothole: 450, wash: 800 }[m] || 500, objective: 'קריאה ממוקד העירייה', summary: t.sum, start: m === 'lamp' ? { time: 'night' } : {},
      intro: [{ id: 'cw.i.' + m, char: 'rivi', text: t.intro }], done: [{ id: 'cw.d.' + m, char: 'rivi', text: t.done }], fail: [{ id: 'cw.f', char: 'rivi', text: 'הקריאה עברה לצוות אחר. ננסה שוב בפעם הבאה.' }],
      step: { padW: m === 'bins' ? 3.2 : 2.6, padL: m === 'bins' ? 8.6 : 6 },
    });
  },
  handlers: { city_work: H },
};
