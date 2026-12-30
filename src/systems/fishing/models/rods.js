// דיג — החכות והסלילים, לפי הטבלאות של המשחק הקודם (RODS ב-028, ‏RODS3 ב-074a): אורך, עובי, ידית, צבע, טבעות וסוג הסליל.
// מרחב החכה (group): הראשית במקום שהיד הימנית אוחזת, החכה לאורך ‎+Y, והצד של הטבעות והכיפוף — ‎-Z (כשהחכה מוטה קדימה — למטה).
// בפנים (inner) הגאומטריה בנויה לאורך ‎-z עם ‎+y למעלה. bend(k) ‏0–1 — החכה מתכופפת לפי המתח.
import * as THREE from 'three';
import { collector, GOLD } from './collector.js';
import { MB, SF, lin } from './mb.js';
import { fishInst, setAnim } from './mat.js';

// dia — מ"מ בבסיס ובקצה · act — איפה מתכופפת (גדול = רק הקצה) · soft — כמה רדיאנים בכיפוף מלא · top — הסליל מעל החכה
export const RODS = {
  'rod-l1': { name: 'חכה טלסקופית', len: 4.0, dia: [16, 1.6], handle: [0.34, '#2e2e2c', 'foam'], blank: '#3e5a37', tip: '#e9e3cf', reel: null, guides: 0, secs: 5, act: 1.5, soft: 1.9, wrap: '#d8c24a' },
  'rod-l2': { name: 'חכת מצוף', len: 3.6, dia: [13, 1.5], handle: [0.42, '#c9a06a', 'cork'], blank: '#8b97a2', tip: '#d23a3a', reel: 'open', guides: 9, secs: 3, act: 1.7, soft: 1.8, wrap: '#b3262a' },
  'rod-l3': { name: 'חכת זריקה מקרבון', len: 2.4, dia: [11, 1.4], handle: [0.4, '#c9a06a', 'split'], blank: '#22272e', tip: '#2f6fd0', reel: 'spin', guides: 7, secs: 2, act: 2.4, soft: 1.6, wrap: '#2f6fd0' },
  'rod-l4': { name: 'חכת תחתית עם פעמון', len: 3.3, dia: [15, 1.8], handle: [0.55, '#262626', 'foam'], blank: '#4d4030', tip: '#f2efe6', reel: 'free', guides: 9, secs: 3, act: 1.9, soft: 1.6, wrap: '#c98a2a', bell: true },
  'rod-l5': { name: 'חכת חוף ארוכה', len: 4.2, dia: [20, 2.4], handle: [0.75, '#1e1e1e', 'foam'], blank: '#d9822b', tip: '#f4ef4a', reel: 'surf', guides: 6, secs: 3, act: 2.2, soft: 1.45, wrap: '#1c1c1c' },
  'SR-JIG': { name: 'חכת ג׳יגינג', len: 1.9, dia: [15, 2.4], handle: [0.46, '#1b1d21', 'foam'], blank: '#16324a', tip: '#e8c33a', reel: 'surf', guides: 7, secs: 1, act: 2.0, soft: 1.75, wrap: '#e8c33a', gimbal: true },
  'SR-TROLL': { name: 'חכת טרולינג וסטנד־אפ', len: 2.1, dia: [19, 3.2], handle: [0.55, '#1b1d21', 'foam'], blank: '#262a2e', tip: '#d23a3a', reel: 'multi', guides: 6, secs: 1, act: 2.1, soft: 1.35, wrap: '#d23a3a', gimbal: true, top: true },
  'SR-DEEP': { name: 'חכת עומק', len: 2.4, dia: [21, 3.8], handle: [0.6, '#22252a', 'foam'], blank: '#b4521c', tip: '#f4ef4a', reel: 'electric', guides: 6, secs: 1, act: 1.9, soft: 1.3, wrap: '#f4ef4a', gimbal: true, top: true },
};
export const ROD_IDS = Object.keys(RODS);
const THICK = 1.35; // העובי מודגש מעט — חכה אמיתית כמעט נעלמת במסך

// הכיפוף: אותו אינטגרל כמו בשיידר (mat.js, מצב 3)
function bendAt(s, k, act, L, z0, out) {
  let a = 0, dy = 0, dz = 1;
  for (let i = 1; i <= 4; i++) { a = k * Math.pow(s * i * 0.25, act); const w = i === 4 ? 1 : i === 2 ? 2 : 4; dy += w * Math.sin(a); dz += w * Math.cos(a); }
  const h = (s * L) / 12; out.y = -dy * h; out.z = z0 - dz * h; out.a = a; return out;
}

export function rodGeometry(id) {
  const R = collector.on ? { ...RODS[id], ...GOLD } : RODS[id], m = new MB(), hl = R.handle[0], seat = Math.min(0.24, hl * 0.42), butt = hl - seat, zF = -seat + 0.012, L = R.len - butt + zF; // החלק הגמיש מתחיל מיד אחרי הידית
  const r0 = (R.dia[0] / 2000) * THICK, r1 = (R.dia[1] / 2000) * THICK, rad = (s) => r0 * 0.8 + (r1 - r0 * 0.8) * Math.pow(s, 0.85);
  const flex = (s) => [s, R.act, L, 3];
  const blank = lin(R.blank), tip = lin(R.tip), wrap = lin(R.wrap), dark = lin('#15171a');
  // ---------- הידית ----------
  const hc = R.handle[1], hs = R.handle[2] === 'foam' ? SF.foam : SF.cork, hr = r0 * 1.75;
  m.set(hc, hs);
  if (R.handle[2] === 'split') { // שעם מפוצל: קטע אחורי, קנה חשוף, וקטע מתחת ליד
    m.lathe([0, 0, butt], [0, 0, butt - 0.1], [[0, hr * 0.9], [0.1, hr * 1.15], [0.8, hr * 1.05], [1, hr * 0.8]], 8);
    m.set(blank, SF.paint).lathe([0, 0, butt - 0.1], [0, 0, 0.05], [[0, r0], [1, r0]], 6, { caps: false });
    m.set(hc, hs).lathe([0, 0, 0.05], [0, 0, -seat], [[0, hr * 0.7], [0.12, hr * 1.05], [0.7, hr], [1, hr * 0.6]], 8);
  } else {
    m.lathe([0, 0, butt], [0, 0, 0.055], [[0, hr * 0.95], [0.06, hr * 1.2], [0.2, hr], [0.9, hr * 1.0], [1, hr * 0.85]], 8);
    m.lathe([0, 0, -0.055], [0, 0, -seat], [[0, hr * 0.85], [0.1, hr * 1.02], [0.8, hr * 0.92], [1, hr * 0.6]], 8);
    m.set('#2a2d32', SF.paint).lathe([0, 0, 0.056], [0, 0, -0.056], [[0, r0 * 1.35], [1, r0 * 1.35]], 8, { caps: false });
  }
  m.set(R.gimbal ? '#c4c9ce' : '#101113', R.gimbal ? SF.metal : SF.rubber).lathe([0, 0, butt + 0.035], [0, 0, butt - 0.004], [[0, hr * 0.8], [0.2, hr * 1.12], [1, hr * 1.2]], 8);
  if (R.reel) for (const z of [0.05, -0.05]) m.set('#cfd4d8', SF.metal).lathe([0, 0, z + 0.008], [0, 0, z - 0.008], [[0, r0 * 1.75], [1, r0 * 1.75]], 8);
  // ---------- הקנה: מתחלק לקטעים, ליפוף צבעוני בכל חיבור, קצה בצבע ----------
  const N = 15, sides = 6; let prev = null;
  m.surf = SF.gloss;
  for (let i = 0; i <= N; i++) {
    const s = Math.pow(i / N, 0.9), r = rad(s), z = zF - s * L, col = s > 0.9 ? tip : blank, o = [];
    for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2; o.push(m.v(Math.cos(a) * r, Math.sin(a) * r, z, undefined, col, SF.gloss, flex(s))); }
    if (prev) for (let j = 0; j < sides; j++) { const q = (j + 1) % sides; m.q(prev[j], prev[q], o[q], o[j]); }
    prev = o;
  }
  const band = (s, w, col, k = 1.45) => { const r = rad(s) * k + 0.0004, A = [], B = []; for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r, s1 = Math.min(1, s + w / L); A.push(m.v(x, y, zF - s * L, undefined, col, SF.gloss, flex(s))); B.push(m.v(x, y, zF - s1 * L, undefined, col, SF.gloss, flex(s1))); } for (let j = 0; j < 6; j++) { const q = (j + 1) % 6; m.q(A[j], A[q], B[q], B[j]); } };
  for (let i = 1; i < R.secs; i++) band(i / R.secs, 0.035, wrap, R.reel ? 1.4 : 1.6);
  band(0.004, 0.03, wrap, 1.35);
  // ---------- הטבעות ----------
  const sg = R.top ? 1 : -1, gp = [];
  for (let i = 0; i < R.guides; i++) {
    const t = i / (R.guides - 1), s = 0.16 + 0.84 * Math.pow(t, 0.8) - (i === R.guides - 1 ? 0.0 : 0), big = { spin: 0.017, surf: 0.021, open: 0.012, free: 0.014 }[R.reel] || 0.012, gr = 0.0042 + (big - 0.0042) * Math.pow(1 - t, 1.6), r = rad(s), cy = sg * (r + gr * 1.55), z = zF - s * L, F = flex(s), n = 7;
    gp.push([s, cy]);
    let A = null; m.surf = SF.chrome;
    const first = [];
    for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), P = [m.v(c * gr, cy + q * gr, z, undefined, lin('#dfe3e6'), SF.chrome, F), m.v(c * (gr + 0.0022), cy + q * (gr + 0.0022), z - 0.0015, undefined, lin('#8a9096'), SF.chrome, F)]; if (A) m.q(A[0], P[0], P[1], A[1]); else first.push(...P); A = P; }
    m.q(A[0], first[0], first[1], A[1]);
    const f1 = flex(Math.max(0, s - 0.02 / L)), q0 = m.v(0, sg * r * 0.8, z + 0.02, undefined, lin('#7f868c'), SF.chrome, f1);
    m.t(q0, m.v(-gr * 0.75, cy - sg * gr * 0.4, z, undefined, lin('#aab0b5'), SF.chrome, F), m.v(gr * 0.75, cy - sg * gr * 0.4, z, undefined, lin('#aab0b5'), SF.chrome, F));
    band(Math.max(0.01, s - 0.022 / L), 0.026, wrap, 1.3);
  }
  if (R.bell) { const F = flex(0.93), z = zF - 0.93 * L; m.move = () => F; m.set('#e0b33a', SF.metal).lathe([0, rad(0.93) + 0.03, z], [0, rad(0.93), z], [[0, 0.003], [0.25, 0.008], [1, 0.0125]], 7); m.move = null; }
  // רגל הסליל והגוף הקבוע שלו
  if (R.reel) reelBody(m, R.reel, r0);
  const g = m.build('rod-' + id);
  g.userData = { tris: m.tris, L, zF, act: R.act, soft: R.soft, r1, side: R.reel ? sg : 0, guides: gp, butt, tipR: r1 };
  return g;
}

// מרכז הסליל ביחס לאחיזה: מתחת לחכה (ספינינג) או מעליה (מולטיפלייר, חשמלי)
const REEL = { open: { k: 1, y: -0.078 }, spin: { k: 1.15, y: -0.086 }, free: { k: 1.3, y: -0.094 }, surf: { k: 1.62, y: -0.112 }, multi: { k: 1.35, y: 0.062 }, electric: { k: 1.75, y: 0.08 } };
const LOOK = { open: ['#3b4148', '#c9a24a'], spin: ['#20242a', '#2f6fd0'], free: ['#33362d', '#c98a2a'], surf: ['#2a2f35', '#c7cdd2'], multi: ['#c79a35', '#c79a35'], electric: ['#22262b', '#d23a3a'] };
function reelBody(m, kind, r0) {
  const { k, y } = REEL[kind], [body, acc] = LOOK[kind];
  if (kind === 'multi' || kind === 'electric') { // תוף רוחבי בין שתי צלחות, מעל החכה
    const w = 0.032 * k, R = 0.027 * k;
    m.set('#3a3f45', SF.metal).box(0, (y - R * 0.8 + r0) / 2 + 0.004, 0, 0.007 * k, Math.abs(y - R) / 2 + 0.006, 0.02 * k);
    for (const s of [-1, 1]) {
      m.set(kind === 'multi' ? body : '#30353b', kind === 'multi' ? SF.metal : SF.paint).lathe([s * w * 0.9, y, 0], [s * (w + 0.011 * k), y, 0], [[0, R * 1.12], [0.4, R * 1.2], [0.8, R * 1.12], [1, R * 0.85]], 12);
    }
    for (const a of [0.6, 2.2, 3.9, 5.4]) m.set('#c4c9ce', SF.metal).tube([[-w, y + Math.sin(a) * R * 1.05, Math.cos(a) * R * 1.05], [w, y + Math.sin(a) * R * 1.05, Math.cos(a) * R * 1.05]], 0.0032 * k, 4);
    if (kind === 'electric') { // תיבת המנוע והצג
      m.set(body, SF.paint).box(0, y + R * 0.75, -R * 0.75, w * 1.0, R * 0.42, R * 0.5);
      m.set('#0c1013', SF.gloss).box(0, y + R * 1.2, -R * 0.7, w * 0.8, 0.0015, R * 0.36); m.set('#63e08a', SF.gloss).box(-w * 0.15, y + R * 1.22, -R * 0.7, w * 0.42, 0.0012, R * 0.14);
      m.set(acc, SF.paint).lathe([-w - 0.012 * k, y, 0], [-w - 0.04 * k, y, 0], [[0, R * 0.72], [0.8, R * 0.7], [1, R * 0.5]], 10);
    }
    return;
  }
  // ספינינג: רגל, גוף, תיבת ההילוכים
  m.set('#3a3f45', SF.paint).box(0, -r0 * 1.5, 0, 0.0085, 0.003, 0.05);
  m.tube([[0, -r0 * 1.4, 0.0], [0, y * 0.55, 0.004], [0, y * 0.86, 0.008]], [0.0085 * k, 0.006 * k, 0.0095 * k], 5);
  m.set(body, SF.paint).lathe([0, y, 0.034 * k], [0, y, -0.014 * k], [[0, 0.006 * k], [0.12, 0.014 * k], [0.45, 0.0205 * k], [0.8, 0.02 * k], [1, 0.0175 * k]], 9);
  m.set(acc, SF.metal).lathe([-0.019 * k, y, 0.006 * k], [-0.0225 * k, y, 0.006 * k], [[0, 0.0135 * k], [1, 0.0105 * k]], 8);
}
// החלק שמסתובב: הידית (סביב הציר הרוחבי), והרוטור עם הקשת והתוף (סביב ציר החכה) — הראשית במרכז הסליל
export function crankGeometry(kind) {
  const { k } = REEL[kind], [body, acc] = LOOK[kind], m = new MB(), side = -1; // הידית משמאל: יד ימין על החכה
  const multi = kind === 'multi' || kind === 'electric', X = (multi ? -(0.032 + 0.013) : -0.022) * k * -side;
  m.move = () => [1, 0, 0, 5];
  const hl = (multi ? 0.05 : 0.046) * k, x1 = X + side * (multi ? 0.012 : 0.03) * k;
  m.set('#aeb5bb', SF.metal).tube([[X * 0.4, 0, 0], [x1, 0, 0]], 0.0036 * k, 5);
  m.tube([[x1, hl * -0.25, 0], [x1, 0, 0], [x1 + side * 0.004, hl, 0]], [0.0042 * k, 0.0046 * k, 0.0032 * k], 4);
  m.set(multi ? '#1b1d20' : '#2a2d31', SF.rubber).lathe([x1 + side * 0.002, hl, 0], [x1 + side * 0.028 * k, hl, 0], [[0, 0.0045 * k], [0.35, 0.0105 * k], [0.8, 0.0115 * k], [1, 0.007 * k]], 7);
  if (multi) { // התוף והחוט שעליו
    const w = 0.032 * k, R = 0.027 * k; m.set(kind === 'multi' ? '#e8d9a0' : '#f0e25a', SF.net).lathe([-w * 0.9, 0, 0], [w * 0.9, 0, 0], [[0, R * 0.98, '#8a6a22'], [0.05, R * 0.98, '#8a6a22'], [0.06, R * 0.86], [0.5, R * 0.9], [0.94, R * 0.86], [0.95, R * 0.98, '#8a6a22'], [1, R * 0.98, '#8a6a22']], 10, { caps: false });
  } else {
    m.move = () => [2.6, 0, 0, 4];
    const z0 = -0.015 * k; m.set(body, SF.paint).lathe([0, 0, z0], [0, 0, z0 - 0.022 * k], [[0, 0.0215 * k], [0.5, 0.0235 * k], [1, 0.0205 * k]], 9);
    for (const s of [1, -1]) m.set(body, SF.paint).box(s * 0.0235 * k, 0, z0 - 0.03 * k, 0.0024 * k, 0.007 * k, 0.017 * k);
    // קשת החוט
    const P = []; for (let i = 0; i <= 6; i++) { const a = Math.PI * (i / 6); P.push([Math.cos(a) * 0.0245 * k, Math.sin(a) * 0.026 * k, z0 - 0.045 * k - Math.sin(a) * 0.006 * k]); }
    m.set('#e3e7ea', SF.chrome).tube(P, 0.0015 * k, 4);
    m.move = null; // התוף עצמו לא מסתובב: רק עולה ויורד
    m.set(acc, SF.metal).lathe([0, 0, z0 - 0.02 * k], [0, 0, z0 - 0.062 * k], [[0, 0.017 * k, '#8d949a'], [0.1, 0.0175 * k, '#eef0ea'], [0.62, 0.0168 * k, '#eef0ea'], [0.66, 0.0205 * k], [0.8, 0.0205 * k], [0.86, 0.012 * k], [1, 0.009 * k]], 10);
  }
  const g = m.build('reel-' + kind); g.userData = { tris: m.tris }; return g;
}

const _o = { y: 0, z: 0, a: 0 };
export function rodMesh(id) {
  if (!RODS[id]) id = 'rod-l1';
  const R = RODS[id], geo = rodGeometry(id), U = geo.userData, group = new THREE.Group(), inner = new THREE.Group(), rod = fishInst(geo), tip = new THREE.Object3D(), O = (x, y, z) => new THREE.Vector3(x, -z, y);
  group.name = 'rod-' + id; group.add(inner); inner.rotation.x = Math.PI / 2; inner.add(rod); inner.add(tip);
  let crank = null, cg = null, K = 0, S = 0, gone = false, ang = 0;
  if (R.reel) { cg = crankGeometry(R.reel); crank = fishInst(cg); crank.position.set(0, REEL[R.reel].y, 0); inner.add(crank); }
  const at = (s, off, v) => { bendAt(s, K, U.act, U.L, U.zF, _o); const c = Math.cos(_o.a), q = Math.sin(_o.a); v.set(0 - S * _o.y, (_o.y + off * c) * (1 - 0.3 * Math.abs(S)), _o.z - off * q); return v; };
  const M = {
    id, name: R.name, len: R.len, handle: U.butt, group, inner, tip, tris: U.tris + (cg ? cg.userData.tris : 0),
    // אחיזה (במרחב ה-group): יד ימין בראשית, יד שמאל על קצה הידית או על ידית הסליל, והקצה האחורי
    grip: { right: O(0, 0, 0), left: O(0, 0, Math.max(0.1, U.butt * 0.75)), butt: O(0, 0, U.butt + 0.03), reel: R.reel ? O(0, REEL[R.reel].y, 0) : null },
    // k: ‏0 ישרה … 1 מתח מלא (מותר מעט יותר); side ‏‎-1..1 — הטיית הכיפוף לצד
    bend(k = 0, side = 0) { K = Math.max(0, Math.min(1.25, k)) * U.soft + 0.02; S = side * 0.5; setAnim(rod, 0, 0, S, K); at(1, U.side * (U.tipR + 0.006), tip.position); tip.rotation.x = -_o.a; return tip; },
    // הטבעות (במרחב ה-inner) — מהסליל אל הקצה, בשביל החוט: points(out[]) → מספר הנקודות
    points(out) { let n = 0; const p = (v) => { if (!out[n]) out[n] = new THREE.Vector3(); out[n++].copy(v); }; if (R.reel) p(_v.set(0, REEL[R.reel].y + (U.side > 0 ? 0.03 : 0.012), -0.05)); for (const [s, off] of U.guides) p(at(s, off, _v)); if (!U.guides.length) p(tip.position); return n; },
    reel(angle) { ang = angle; if (crank) setAnim(crank, 0, angle, 0, 0); },
    get reelAngle() { return ang; },
    dispose() { if (gone) return; gone = true; group.removeFromParent(); rod.dispose(); geo.dispose(); if (crank) { crank.dispose(); cg.dispose(); } },
  };
  M.bend(0); return M;
}
const _v = new THREE.Vector3();
