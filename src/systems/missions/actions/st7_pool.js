// m33 "הקומקום והים" (פרק 7, מכונה 125): בחצר של הסדנה הישנה בונים את המפרץ בבריכת ילדים, ומשיטים סירת צעצוע שלוש פעמים.
//   m33_meet  — גדעון ליד הדלת, והצוות · m33_build — מניחים קומקום (המגדלור) ושלוש כוסות (הסלעים)
//   m33_one   — אור אחד: נוסעים אליו, ונתקעים · m33_page — האדים פותחים את הדף הדבוק
//   m33_dark  — מכבים באמצע: רואים את הכוסות, ובולמים · m33_two — שני אורות זה מעל זה: עוברים
// הסט אחד לכל השלבים (persist), והוא נמחק כשמתרחקים. שום ניסוי לא "נכשל": נגעו בכוס — הסירה חוזרת להתחלה, וכל פעם קצת יותר קל.
import * as THREE from 'three';
import { clamp, dist, headingOf, wrap, rel } from './ch56_kit.js';
import { persist, solid } from './ch56_lighthouse.js';
import { findYard, batch } from './ch6_deed.js';
import { mat, box, cyl, sceneGroup } from '../jobs/fx.js';
import { makeProp } from './props.js';
import { logAction } from './real.js';
import { tools, glow, lerp, smooth, seen } from './st7_kit.js';

const OLD = { x: 1414, z: 2185.4, heading: 0 }; // הסדנה של זאב: נשארת כאן גם אחרי שהצוות עבר למתחם
const PF = 1, PR = 2.3, WY = 0.36; // הבריכה: מרכז (0, PF) בחצר, רדיוס, גובה המים
const MUGS = [{ r: 0.6, f: 0.1, c: '#2f6fd0' }, { r: -0.56, f: 0.36, c: '#e2e2dc' }, { r: 0.46, f: 1.0, c: '#c8402e' }]; // הראשונה — הכחולה של זאב
const ISLE = { r: 0, f: 1.72 }, HILL = { r: 0, f: 3.35, up: 2.45 }; // האי, והגבעה: על אותו קו
const START = { r: 1.25, f: -1.5 };
const MUG_R = 0.135, BOAT_R = 0.1;
const SPOTS = { yosef: [2.95, 1.0, -Math.PI / 2], shabtai: [-3.0, 0.7, Math.PI / 2], zeev: [-2.75, 2.6, 2.1], gideon: [2.9, 2.9, -2.1], yoni: [-0.85, 4.35, Math.PI] };
const TABLE = { r: -2.9, f: -2.7 };

function dusk(E, h) { const t = E.tod(); if (t < h - 0.3 || t > 22.5) { try { E.api('core').setTime(h); } catch { /* */ } } }

// ---------- הסט ----------
function build(k) {
  const { E } = k, Y = findYard(E, OLD), G = sceneGroup(E, 'm33-pool'), y = Y.y;
  const at = (r, f, up = 0) => { const p = rel(Y, r, f); return new THREE.Vector3(p.x, y + up, p.z); }, inP = (r, f, up = 0) => at(r, f + PF, up);
  const put = (o, r, f, up, ry = 0) => { o.position.copy(at(r, f, up)); o.rotation.y = -Y.h + ry; G.add(o); return o; };
  const wet = new THREE.Group(); G.add(wet); // הבריכה והדלי: מופיעים כשיוני מביא אותה
  // הבריכה: שלוש טבעות מנופחות, תחתית עם ברווזים, ומים
  const own = [];
  [['#36a7dc', 0.1], ['#f6f3e8', 0.25], ['#36a7dc', 0.4]].forEach(([c, up]) => { const g = new THREE.TorusGeometry(PR, 0.1, 10, 48); g.rotateX(Math.PI / 2); own.push(g); const m = new THREE.Mesh(g, mat(c, { r: 0.35, m: 0 })); m.castShadow = true; m.receiveShadow = true; put(m, 0, PF, up); wet.add(m); });
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  { const g = cv.getContext('2d'); g.fillStyle = '#2b86b8'; g.fillRect(0, 0, 512, 512); const q = g.createRadialGradient(256, 256, 40, 256, 256, 256); q.addColorStop(0, 'rgba(140,220,240,.35)'); q.addColorStop(1, 'rgba(0,40,80,.35)'); g.fillStyle = q; g.fillRect(0, 0, 512, 512);
    const duck = (x, z, s, a) => { g.save(); g.translate(x, z); g.rotate(a); g.scale(s, s); g.fillStyle = '#f7cf3c'; g.beginPath(); g.ellipse(0, 0, 26, 17, 0, 0, 7); g.fill(); g.beginPath(); g.arc(22, -17, 11, 0, 7); g.fill(); g.fillStyle = '#ef8a28'; g.beginPath(); g.moveTo(31, -20); g.lineTo(44, -15); g.lineTo(31, -11); g.fill(); g.fillStyle = '#23282d'; g.beginPath(); g.arc(25, -20, 2, 0, 7); g.fill(); g.fillStyle = '#e8b92a'; g.beginPath(); g.ellipse(-4, -2, 13, 8, -0.3, 0, 7); g.fill(); g.restore(); };
    for (const [x, z, s, a] of [[110, 170, 0.9, 0.3], [390, 130, 1, -0.4], [150, 380, 1.05, -0.2], [400, 350, 0.85, 0.5], [262, 70, 0.7, 0.1], [260, 440, 0.8, 0.2]]) duck(x, z, s, a);
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 3; for (let i = 0; i < 26; i++) { const x = (i * 97) % 500, z = (i * 151) % 500; g.beginPath(); g.arc(x, z, 14 + (i % 5) * 5, 0.4, 1.9); g.stroke(); } }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const wm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.12, metalness: 0.05, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.1 }), wg = new THREE.CircleGeometry(PR, 48); wg.rotateX(-Math.PI / 2); own.push(tex, wm, wg);
  const water = put(new THREE.Mesh(wg, wm), 0, PF, WY); water.receiveShadow = true; wet.add(water);
  // דלי הפוך — האי
  const pail = new THREE.Group(); { const b = cyl(0.17, 0.3, mat('#c9ced3', { r: 0.3, m: 0.6 })); b.position.y = 0.15; const r2 = cyl(0.19, 0.03, mat('#8f979e', { r: 0.3, m: 0.6 })); r2.position.y = 0.02; pail.add(b, r2); }
  pail.position.copy(inP(ISLE.r, ISLE.f, WY - 0.05)); wet.add(pail);
  // שולחן עבודה מתקפל, מפה, גזייה, וצינור מים
  const B = batch(), bx = (c, w, h, d, r, f, up, e = 0) => { const p = at(r, f, up); B.box(c, w, h, d, p.x, p.y, p.z, -Y.h + e); }, T = TABLE;
  bx('#9a6a3c', 1.8, 0.05, 0.75, T.r, T.f, 0.86); for (const a of [-0.8, 0.8]) for (const b of [-0.3, 0.3]) bx('#5b6067', 0.05, 0.84, 0.05, T.r + a, T.f + b, 0.42);
  bx('#efe3c2', 0.5, 0.006, 0.36, T.r - 0.45, T.f + 0.05, 0.889, 0.15); bx('#3a3f45', 0.26, 0.08, 0.26, T.r + 0.62, T.f, 0.925); bx('#d9dde1', 0.18, 0.02, 0.18, T.r + 0.62, T.f, 0.975);
  { let p = at(4.3, 4.0, 0.03).toArray(); for (let i = 1; i <= 10; i++) { const q = at(4.3 - i * 0.22 + Math.sin(i * 0.9) * 0.18, 4.0 - i * 0.19, i === 10 ? 0.55 : 0.03).toArray(); B.pipe('#3f8f4a', p, q, 0.022); p = q; } }
  // סולם, מאחורי הבריכה: הגבעה
  for (const s of [-0.24, 0.24]) { B.pipe('#d98a2b', at(s, HILL.f + PF - 0.05, 0).toArray(), at(s * 0.8, HILL.f + PF + 0.35, 1.75).toArray(), 0.03); B.pipe('#b8741f', at(s, HILL.f + PF + 0.95, 0).toArray(), at(s * 0.8, HILL.f + PF + 0.4, 1.72).toArray(), 0.025); }
  for (let i = 1; i < 6; i++) { const u = i / 6; B.pipe('#f0c070', at(-0.24, HILL.f + PF - 0.05 + 0.4 * u, 1.75 * u).toArray(), at(0.24, HILL.f + PF - 0.05 + 0.4 * u, 1.75 * u).toArray(), 0.02); }
  const bm = B.mesh(); G.add(bm);
  // קומקום, כובע, כוסות
  const kettle = makeProp('kettle', {}); kettle.group.scale.setScalar(1.35); G.add(kettle.group);
  const hat = new THREE.Group(); { const c1 = cyl(0.15, 0.13, mat('#2b2f35', { r: 0.9 })); c1.position.y = 0.09; const c2 = cyl(0.24, 0.015, mat('#23262b', { r: 0.9 })); c2.position.y = 0.02; hat.add(c1, c2); } hat.visible = false; G.add(hat);
  const mugs = MUGS.map((m) => { const g = new THREE.Group(), w = mat(m.c, { r: 0.3, m: 0 }), i = mat('#3a2a20', { r: 0.8, m: 0 }), c = cyl(0.115, 0.24, w), t = cyl(0.095, 0.01, i), h = new THREE.Mesh(TOR, w); c.position.y = 0.12; t.position.y = 0.24; h.position.set(0.13, 0.12, 0); g.add(c, t, h); g.userData.m = m; G.add(g); return g; });
  // אורות: על הקומקום ובסולם
  const l1 = G.add(glow(0xffe2a0, 0.9, 0)) && G.children[G.children.length - 1], l2 = glow(0xffe2a0, 0.8, 0), d1 = glow(0xffffff, 0.3, 0), d2 = glow(0xffffff, 0.26, 0), veil = glow(0xffe0a0, 5.2, 0); G.add(l2, d1, d2, veil);
  const kTop = inP(ISLE.r, ISLE.f, WY + 0.72); for (const q of [l1, d1, veil]) q.position.copy(kTop); for (const q of [l2, d2]) q.position.copy(inP(HILL.r, HILL.f, HILL.up));
  // "הנשר" הקטנה
  const boat = new THREE.Group(); { const hl = mat('#8a4f2a', { r: 0.6 }), dk = mat('#c79a5e', { r: 0.7 }), a = (o, x, yy, z, rx = 0, ry = 0) => { o.position.set(x, yy, z); o.rotation.set(rx, ry, 0); boat.add(o); return o; };
    a(box(0.13, 0.07, 0.24, hl), 0, 0.035, 0.02); a(box(0.092, 0.07, 0.092, hl), 0, 0.035, -0.1, 0, Math.PI / 4); a(box(0.11, 0.012, 0.22, dk), 0, 0.072, 0.02); a(box(0.11, 0.05, 0.06, hl), 0, 0.1, 0.11); a(cyl(0.007, 0.34, dk), 0, 0.23, -0.01);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.1, 0.1, 0.015, 0.1, 0.1, 0.015, 0.075, 0.33, 0.0, -0.1, 0.1, 0.015, 0.075, 0.33, 0.0, -0.075, 0.33, 0.0]), 3)); sg.computeVertexNormals(); sg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0.88, 1, 0, 0, 0.88, 1, 0.12, 1]), 2));
    const sc = document.createElement('canvas'); sc.width = sc.height = 128; { const g = sc.getContext('2d'); g.fillStyle = '#f4efdf'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#2f6fb0'; g.fillRect(0, 92, 128, 12); g.fillStyle = '#23405f'; g.font = '900 38px Rubik,Heebo,Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('הנשר', 64, 52); } const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace; own.push(st);
    const sm = new THREE.MeshStandardMaterial({ map: st, side: THREE.DoubleSide, roughness: 0.9, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: 0.12 }); own.push(sg, sm); boat.add(new THREE.Mesh(sg, sm)); a(box(0.05, 0.03, 0.002, mat('#c8402e')), 0.03, 0.41, -0.01); }
  boat.visible = false; G.add(boat);
  // אדים
  const steam = [0, 1, 2, 3, 4].map((i) => { const q = glow(0xe8f0f4, 0.3, 0); q.material.blending = THREE.NormalBlending; q.userData.o = i / 5; G.add(q); return q; });
  const book = makeProp('barak_book', {}); G.add(book.group); book.group.position.copy(at(T.r - 0.42, T.f, 0.89)); book.group.rotation.y = -Y.h;
  const off = solid(E, { x: at(0, PF).x, z: at(0, PF).z, r: 6, boxes: [...Array(9)].map((_, i) => { const a = (i / 8) * Math.PI * 2, p = i < 8 ? at(Math.cos(a) * 1.6, PF + Math.sin(a) * 1.6) : at(0, PF), s = i < 8 ? 0.72 : 1.4; return { minX: p.x - s, maxX: p.x + s, minZ: p.z - s, maxZ: p.z + s, h: 0.6, id: 'm33-pool' + i }; }).concat([(() => { const p = at(T.r, T.f); return { minX: p.x - 0.7, maxX: p.x + 0.7, minZ: p.z - 0.7, maxZ: p.z + 0.7, h: 0.9, id: 'm33-table' }; })()]) });
  // רכב שעומד בחצר חוזר אל הכביש
  try { const V = k.V; for (const v of (V.list ? V.list() : []).filter((o) => dist(o, at(0, PF)) < 7)) V.respawnNear(v.id, rel(Y, 0, 14)); } catch { /* */ }
  const S = {
    at: { x: Y.x, z: Y.z }, far: 170, Y, y, G, wet, L: at, inP, rel: (r, f) => rel(Y, r, f), boat, kettle: kettle.group, hat, mugs, book, lit: [0, 0], want: [0, 0], veil: 0, deep: MUGS.map(() => 1), show: MUGS.map(() => 1), hatK: 0, hatOn: false, steam: 0, where: 'none', t: 0,
    // איפה הדברים: table — על השולחן · sea — במקום
    set(w) { S.where = w; const T1 = TABLE; if (w === 'table') { kettle.group.position.copy(at(T1.r + 0.62, T1.f, 0.985)); mugs.forEach((m, i) => m.position.copy(at(T1.r + 0.02 + i * 0.2 - 0.1, T1.f - 0.16 + (i % 2) * 0.22, 0.885))); } else { S.kettleSea(); mugs.forEach((m, i) => S.mugSea(i)); } },
    kettleSea() { kettle.group.position.copy(inP(ISLE.r, ISLE.f, WY + 0.25)); }, kettleTable() { kettle.group.position.copy(at(TABLE.r + 0.62, TABLE.f, 0.985)); },
    mugSea(i) { const m = MUGS[i]; mugs[i].position.copy(inP(m.r, m.f, WY - 0.12)); },
    pop: 1,
    tick(dt) {
      S.t += dt;
      if (S.pop < 1 && wet.visible) { S.pop = Math.min(1, S.pop + dt / 0.7); const e = smooth(S.pop); wet.scale.set(1, 1, 1); wet.position.y = (1 - e) * -0.6; }
      for (const i of [0, 1]) S.lit[i] = lerp(S.lit[i], S.want[i], Math.min(1, dt * (S.want[i] ? 5 : 12)));
      const fl = 0.93 + 0.07 * Math.sin(S.t * 13); l1.material.opacity = S.lit[0] * fl; d1.material.opacity = S.lit[0]; veil.material.opacity = S.lit[0] * S.veil * 0.6; l2.material.opacity = S.lit[1] * fl; d2.material.opacity = S.lit[1];
      if (S.where === 'sea') mugs.forEach((m, i) => { S.show[i] = lerp(S.show[i], S.deep[i], Math.min(1, dt * 7)); const q = MUGS[i]; m.position.copy(inP(q.r, q.f, WY - 0.12 - 0.26 * (1 - S.show[i]))); m.visible = S.show[i] > 0.12; });
      S.hatK = lerp(S.hatK, S.hatOn ? 1 : 0, Math.min(1, dt * 6)); hat.visible = S.hatK > 0.03; if (hat.visible) hat.position.copy(inP(ISLE.r, ISLE.f, WY + 0.56 + (1 - S.hatK) * 0.9));
      water.position.y = y + WY + Math.sin(S.t * 1.4) * 0.004;
      const kt = kettle.group.position; steam.forEach((q) => { const u = (S.t * 0.45 + q.userData.o) % 1; q.position.set(kt.x + Math.sin(S.t + q.userData.o * 9) * 0.05, kt.y + 0.36 + u * 0.75, kt.z); q.scale.setScalar(0.16 + u * 0.34); q.material.opacity = S.steam * 0.3 * Math.sin(u * Math.PI); });
    },
    destroy() { off(); kettle.dispose(); book.dispose(); for (const q of own) q.dispose(); const N = E.api('npc'); if (N && N.despawn) for (const id of ['shabtai', 'yoni', 'zeev', 'gideon']) { const g = N.get(id); if (g && dist(g, S.at) < 30) N.despawn(id); } G.userData.dispose(); },
  };
  S.set('table');
  return S;
}
const TOR = new THREE.TorusGeometry(0.07, 0.018, 6, 12);

// ---------- בסיס משותף: מגיעים, הצוות במקומו ----------
function base(k, o) {
  const { E, st } = k, T = tools(k), Y = findYard(E, OLD);
  const X = { T, S: null, on: false, far: () => dist(E.pos(), Y) > 13 || !!E.pos().vid };
  X.cast = (over = {}) => { for (const id of ['shabtai', 'zeev', 'gideon', 'yoni']) { const [r, f, h] = over[id] || SPOTS[id], p = rel(Y, r, f), g = k.get(id); k.npc(id, { x: p.x, z: p.z, y: over[id] && over[id][3] ? X.S.y + over[id][3] : undefined, h: Y.h + h }, { keep: true, force: !g || dist(g, p) > 0.6 || !!(over[id] && over[id][3]) }); } };
  X.yosef = () => { const [r, f, h] = SPOTS.yosef, p = rel(Y, r, f); T.stand({ x: p.x, z: p.z, h: Y.h + h }); };
  X.cam = (r, f, up, lr, lf, lu, fov) => { const a = X.S.L(r, f, up), b = X.S.L(lr, lf, lu); return { x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov }; };
  X.arrive = () => { // true — אפשר להתחיל
    if (X.on) return true;
    if (dist(E.pos(), Y) < 60 && !X.S) { dusk(E, o.tod || 18.3); X.S = persist('m33-pool', k, build); X.S.steam = 0; if (o.setup) o.setup(); }
    const p = E.pos(); st.req = p.vid && dist(p, Y) < 22 ? { foot: true } : null;
    if (!X.S || X.far()) return false;
    X.on = true; st.req = undefined; o.begin(); k.dirty(); return true;
  };
  X.target = () => (X.on ? null : { x: rel(Y, 3.4, -2.6).x, z: rel(Y, 3.4, -2.6).z, radius: E.pos().vid ? 14 : 5, label: 'הסדנה של זאב' });
  X.tail = () => { X.linger = true; }; // הדמויות נשארות: keep
  return X;
}
const wideOf = (X) => X.cam(4.6, -3.0, 2.3, -0.6, 1.4, 0.8, 52);

function meetStage(k) {
  const { s } = k; let done = false;
  const X = base(k, { tod: 18.2, begin() { X.S.set('table'); X.S.wet.visible = false; X.cast({ gideon: [3.4, -0.6, -1.9], yoni: [-1.9, -2.7, 1.4], shabtai: [-0.4, -2.5, 1.2], zeev: [0.9, -2.9, 1.0] }); const p = rel(X.S.Y, 2.4, -2.4); X.T.stand({ x: p.x, z: p.z, h: X.S.Y.h - 1.9 }); k.dialogue(s.lines, { wide: X.cam(2.0, -6.4, 2.0, 0.7, -1.2, 1.2, 50), shots: { 'm33.03': 'wide', 'm33.05': 'wide', 'm33.09': X.cam(4.2, -5.6, 2.6, 0.2, 0.6, 0.5, 52) }, onLine(id) { if (id === 'm33.09') k.after(1.1, show); }, then: () => { show(); done = true; } }); } });
  function show() { if (X.S.wet.visible) return; X.S.wet.visible = true; X.S.pop = 0; k.sound('splashSmall'); }
  return { tick: () => { X.arrive(); return done ? 'done' : 'hold'; }, target: X.target, objective: () => (X.on ? 'אצל זאב' : 'סע אל זאב, לסדנה הישנה'), exit() { k.st.req = undefined; }, debug: () => ({ mode: X.on ? 'talk' : 'go' }) };
}

function buildStage(k) {
  const { E, st } = k; let step = 0, held = null, fly = null, wait = 0, blinkT = 0;
  // 0 לקחת קומקום · 1 להניח · 2 לקחת כוסות · 3–5 להניח · 6 סוף
  const table = () => X.S.rel(TABLE.r + 0.3, TABLE.f + 1.15);
  const EDGE = [[1.5, 3.75], [2.95, 1.1], [-2.95, 1.35], [2.75, 2.45]], goal = () => (step === 0 || step === 2 ? table() : X.S.rel(...EDGE[step === 1 ? 0 : step - 2]));
  // הדרך סביב הבריכה: אם הקו הישר עובר בה — הנקודה הבאה על ההיקף, בצד הקצר
  const via = (g) => {
    const Y = X.S.Y, lc = (q) => { const dx = q.x - Y.x, dz = q.z - Y.z; return { r: dx * Math.cos(Y.h) + dz * Math.sin(Y.h), f: dx * Math.sin(Y.h) - dz * Math.cos(Y.h) - PF }; }, a = lc(E.pos()), b = lc(g), dr = b.r - a.r, df = b.f - a.f, L2 = dr * dr + df * df || 1, u = clamp(-(a.r * dr + a.f * df) / L2, 0, 1);
    if (Math.hypot(a.r + dr * u, a.f + df * u) > 2.62) return g;
    const x = Math.atan2(a.f, a.r), y = Math.atan2(b.f, b.r), s = wrap(y - x), n = x + Math.sign(s || 1) * Math.min(0.8, Math.abs(s)); return X.S.rel(Math.cos(n) * 3.35, Math.sin(n) * 3.35 + PF);
  };
  const dest = () => (step === 1 ? X.S.inP(ISLE.r, ISLE.f, WY + 0.25) : X.S.inP(MUGS[step - 3].r, MUGS[step - 3].f, WY - 0.12));
  const ring = k.add(glow(0x7dffb0, 0.7, 0));
  const X = base(k, { tod: 18.4, begin() {
    X.S.wet.visible = true; try { for (const v of k.V.list().filter((o) => o.kind !== 'boat' && o.kind !== 'air' && o.id !== E.pos().vid && dist(o, X.S.Y) < 11)) k.V.respawnNear(v.id, { x: v.x, z: v.z }); } catch { /* */ } // רכב בחצר סגר את המעבר סביב הבריכה
    const d = st.stgData; step = d ? clamp(d.step | 0, 0, 6) : 0; if (step === 1) step = 0; if (step === 3) step = 2;
    X.S.set('table'); X.cast({ gideon: [3.6, 3.6, -2.2], yoni: [-1.2, 4.6, Math.PI], zeev: [-4.0, 0.4, 1.4], shabtai: [-4.2, -1.4, 1.2] });
    if (step > 1) X.S.kettleSea(); for (let i = 0; i < step - 3; i++) X.S.mugSea(i); st.phase = 'b' + step;
  } });
  const cup = () => (step <= 1 ? X.S.kettle : X.S.mugs[step - 3]);
  function grab(o, sc) { held = o; k.pose('carrySmall', { prop: o }); o.rotation.set(0, 0, 0); void sc; }
  return {
    tick(dt) {
      if (!X.arrive()) return 'hold';
      st.req = E.pos().vid && step < 6 ? { foot: true } : null;
      if (fly) { fly.u = Math.min(1, fly.u + dt / 0.7); const e = smooth(fly.u); fly.o.position.lerpVectors(fly.a, fly.b, e); fly.o.position.y += Math.sin(e * Math.PI) * 0.45; if (fly.u >= 1) { const f = fly; fly = null; f.then(); } }
      const pl = !fly && (step === 1 || (step > 2 && step < 6)); blinkT += dt; ring.material.opacity = pl ? 0.45 + 0.4 * Math.sin(blinkT * 5) : 0; if (pl) { ring.position.copy(dest()); ring.position.y += 0.2; }
      if (step >= 6 && !fly) { wait += dt; if (wait > 0.8 && !k.busy()) return 'done'; }
      return 'hold';
    },
    interact() {
      if (!X.on || fly || step > 5 || E.pos().vid || dist(E.pos(), goal()) > 1.9) return false;
      if (step === 0) { grab(X.S.kettle); step = 1; X.T.say('kettle'); k.sound('clank'); logAction(k.M, k.s, E, 'take', 'kettle'); }
      else if (step === 2) { step = 3; grab(X.S.mugs[0]); X.T.say('mug'); k.sound('click'); logAction(k.M, k.s, E, 'take', 'mugs'); }
      else {
        const o = held || cup(), a = new THREE.Vector3(), b = dest(), n = step; o.updateWorldMatrix(true, false); a.setFromMatrixPosition(o.matrixWorld); k.pose('give', { prop: null }); k.pose(null, { prop: null });
        o.removeFromParent(); X.S.G.add(o); o.scale.setScalar(n === 1 ? 1.35 : 1); o.rotation.set(0, -X.S.Y.h, 0); o.position.copy(a); held = null;
        fly = { o, a, b, u: 0, then() { k.sound(n === 1 ? 'clank' : 'plop'); step = n + 1; st.phase = 'b' + step; if (step > 3 && step < 6) grab(X.S.mugs[step - 3]); if (step === 6) X.S.where = 'sea'; k.dirty(); } };
        logAction(k.M, k.s, E, 'put', n === 1 ? 'kettle' : 'mug');
      }
      k.dirty(); return true;
    },
    target() { if (!X.on) return X.target(); if (fly || step > 5) return null; const p = goal(); const w = via(p); return dist(E.pos(), p) < 1.2 ? null : { x: w.x, z: w.z, radius: 1.1, label: step === 0 ? 'הקומקום' : step === 1 ? 'המגדלור' : step === 2 ? 'הכוסות' : 'סלע ' + (step - 2) }; },
    objective() {
      if (!X.on) return 'לך אל הבריכה בחצר של זאב';
      if (step > 5) return 'המפרץ מוכן'; const near = !fly && dist(E.pos(), goal()) <= 1.9;
      if (step === 0) return near ? 'F — קח את הקומקום' : 'לך אל השולחן, אל הקומקום'; if (step === 1) return near ? 'F — הנח את הקומקום על הדלי' : 'הנח את הקומקום על הדלי ההפוך';
      if (step === 2) return near ? 'F — קח את הכוסות' : 'חזור לשולחן, אל הכוסות'; return near ? 'F — הנח את הכוס' : `הנח כוס במקום שמהבהב · ${step - 2} מתוך 3`;
    },
    save: () => (X.on ? { step } : null),
    exit() { k.pose(null, { prop: null }); if (held && X.S) { held.removeFromParent(); X.S.G.add(held); held.scale.setScalar(held === X.S.kettle ? 1.35 : 1); } if (X.S) X.S.set('sea'); st.req = undefined; },
    debug: () => ({ mode: X.on ? 'build' : 'go', step, goal: X.on && step < 6 ? goal() : null }),
  };
}

// ---------- ההשטה ----------
function sailing(k, X, o) {
  const B = { r: START.r, f: START.f, h: 0, v: 0, tilt: 0, on: false, t: 0, bump: 0 }, T = X.T;
  const toward = (r, f) => headingOf(r - B.r, -(f - B.f));
  let cr = 0, cf = 0, ch = 0;
  B.reset = () => { B.r = START.r; B.f = START.f; B.h = toward(ISLE.r, ISLE.f); B.v = 0; B.t = 0; B.bump = 0; B.tilt = 0; ch = B.h; cr = B.r; cf = B.f; draw(0); X.S.boat.visible = true; };
  function draw(dt) {
    const S = X.S, q = S.boat; q.position.copy(S.inP(B.r, B.f, WY - 0.012 + Math.sin(B.t * 3.1) * 0.006)); q.rotation.set(Math.sin(B.t * 2.3) * 0.04, -(S.Y.h + B.h), B.tilt + Math.sin(B.t * 2.9) * 0.05, 'YXZ');
    ch += wrap(B.h - ch) * Math.min(1, dt * 3); cr = lerp(cr, B.r, Math.min(1, dt * 7)); cf = lerp(cf, B.f, Math.min(1, dt * 7));
    // המצלמה נמוכה, מאחורי הירכתיים: מה שהקפטן רואה
    const D = 1.12, r = cr - Math.sin(ch) * D, f = cf - Math.cos(ch) * D, a = S.inP(r, f, WY + 0.66), l = S.inP(cr + Math.sin(ch) * 1.5, cf + Math.cos(ch) * 1.5, WY + (o.look ?? 0.3)); if (!B.free) T.hold({ x: a.x, y: a.y, z: a.z, lx: l.x, ly: l.y, lz: l.z, fov: o.fov || 50 });
  }
  // B.free — בשיחה המצלמה כבר לא שלנו
  // מחזיר: null · 'mug' (אינדקס ב-B.hit) · 'isle' · 'edge'
  B.step = (dt, c = {}) => {
    B.t += dt;
    if (B.on) {
      const ax = c.stop ? 0 : T.axis('x'), ay = c.stop ? 0 : T.axis('y'), max = (c.max ?? 0.5) * (ay > 0 ? 1.3 : 1);
      B.h = wrap(B.h + ax * 1.25 * dt * (0.45 + Math.min(1, B.v / 0.35))); if (c.pull) B.h += clamp(wrap(c.pull.h - B.h), -c.pull.k * dt, c.pull.k * dt);
      B.v = ay < 0 || c.brake ? Math.max(c.min ?? 0.12, B.v - 0.55 * dt) : c.coast ? Math.max(0, B.v - 0.09 * dt) : lerp(B.v, max, dt * 1.4);
      B.tilt = lerp(B.tilt, ax * 0.12, dt * 4); B.r += Math.sin(B.h) * B.v * dt; B.f += Math.cos(B.h) * B.v * dt;
    } else B.v = lerp(B.v, 0, dt * 5);
    draw(dt); if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
    if (!B.on) return null;
    for (let i = 0; i < MUGS.length; i++) if (Math.hypot(B.r - MUGS[i].r, B.f - MUGS[i].f) < MUG_R + BOAT_R - (c.easy || 0)) { B.hit = i; return 'mug'; }
    if (Math.hypot(B.r - ISLE.r, B.f - ISLE.f) < 0.42) return 'isle';
    const e = Math.hypot(B.r, B.f); if (e > PR - 0.24) { const h = headingOf(-B.r, B.f); B.h += clamp(wrap(h - B.h), -2.4 * dt, 2.4 * dt); if (e > PR - 0.16) { B.r *= (PR - 0.17) / e; B.f *= (PR - 0.17) / e; } }
    return null;
  };
  B.toward = toward;
  B.see = (d) => MUGS.forEach((m, i) => { X.S.deep[i] = Math.hypot(B.r - m.r, B.f - m.f) < d ? 1 : 0; });
  return B;
}
const crewAround = (k, X) => { X.cast(); X.yosef(); k.lock(true); };
const KEYS = ['←', '→', '↑'];

function oneStage(k) {
  const { st } = k; let mode = 'go', t = 0, B = null;
  const X = base(k, { tod: 19.6, setup() { X.S.set('sea'); }, begin() { X.S.set('sea'); crewAround(k, X); X.S.want = [1, 0]; X.S.veil = 1; X.S.hatOn = false; B = sailing(k, X, {}); B.reset(); if (st.stgData && st.stgData.ok) { B.r = 0.71; B.f = -0.1; crash(); return; } X.S.deep = [0, 0, 0]; mode = 'ready'; st.phase = 'sail'; X.T.say('go'); k.after(2.6, () => { B.on = true; mode = 'sail'; k.dirty(); }); } });
  return {
    tick(dt) {
      if (!X.arrive()) return 'hold';
      if (mode === 'ready' || mode === 'sail') { B.see(0.52); const q = B.step(dt, { max: 0.34 }); if (mode === 'sail') { X.T.hint(KEYS, 'השט אל האור', ''); t += dt; if (q === 'mug' || q === 'isle') crash(q); else if (t > 45) { B.h += clamp(wrap(B.toward(MUGS[0].r, MUGS[0].f) - B.h), -1.5 * dt, 1.5 * dt); } } }
      else if (mode === 'crash') B.step(dt);
      return mode === 'done' ? 'done' : 'hold';
    },
    target: X.target, objective: () => (!X.on ? 'חזור אל הבריכה' : mode === 'crash' || mode === 'done' ? 'התנגשות' : 'השט את "הנשר" אל האור'),
    save: () => (X.on ? { ok: mode === 'crash' ? 1 : 0 } : null), // נשמר אחרי ההתנגשות: ממשיכים מהשיחה, לא משיטים שוב
    exit() { X.T.hint([], null); k.st.req = undefined; if (X.S) { X.S.veil = 0; X.S.deep = [1, 1, 1]; } },
    debug: () => ({ mode, b: B && { r: B.r, f: B.f, h: B.h, v: B.v } }),
  };
  function crash() { mode = 'crash'; st.phase = 'talk'; B.on = false; B.v = 0; B.tilt = 0.45; X.S.deep = [1, 1, 1]; X.T.hint([], null); k.sound('clank'); k.sound('splashSmall'); if (k.N) k.N.wave('yoni', true); k.dirty(); k.after(1.5, () => { if (k.N) k.N.wave('yoni', false); B.free = true; k.dialogue(X.T.lines('hit'), { wide: wideOf(X), then: () => { mode = 'done'; } }); }); }
}

function pageStage(k) {
  const { E, s } = k; let mode = 'go', hold = null;
  const P = () => X.S.rel(TABLE.r + 0.55, TABLE.f + 1.1);
  const X = base(k, { tod: 19.8, setup() { X.S.set('sea'); }, begin() {
    X.S.set('sea'); X.S.where = 'page'; X.S.boat.visible = false; X.S.want = [0, 0]; X.S.kettleTable(); X.S.steam = 1;
    X.cast({ gideon: [TABLE.r + 1.75, TABLE.f + 0.75, -1.9], shabtai: [TABLE.r - 1.5, TABLE.f + 0.5, 1.3], yoni: [TABLE.r - 0.55, TABLE.f + 1.35, 2.6], zeev: [TABLE.r + 2.6, TABLE.f + 2.0, -2.2] });
    const p = P(); X.T.stand({ x: p.x, z: p.z, h: X.S.Y.h + Math.PI }); mode = 'say';
    k.dialogue(X.T.lines('stuck'), { shots: { 'm33.16': 'close' }, wide: X.cam(TABLE.r + 3.2, TABLE.f + 3.3, 1.9, TABLE.r + 0.2, TABLE.f, 1.0, 46), then() {
      mode = 'hold'; const b = X.S.book, kp = X.S.kettle.position; b.group.position.set(kp.x, kp.y + 0.62, kp.z); b.group.rotation.set(0.35, -X.S.Y.h + Math.PI, 0); k.lock(false);
      hold = k.holdF({ at: P(), r: 2.6, sec: 4.2, label: 'פתח את הדף מעל האדים', pose: 'work', onProgress: (u) => { b.open(smooth(u)); T0(); }, onDone: read }); k.dirty();
    } });
  } });
  const T0 = () => { const c = X.cam(TABLE.r + 0.2, TABLE.f + 1.15, 2.05, TABLE.r + 0.62, TABLE.f, 1.5, 44); X.T.hold(c); };
  function read() { mode = 'read'; k.sound('place'); logAction(k.M, s, E, 'open', 'barak_book'); k.after(0.5, () => k.dialogue(X.T.lines('read'), { shots: { 'm33.18': 'close' }, wide: X.cam(TABLE.r + 3.4, TABLE.f + 2.6, 1.8, TABLE.r + 1.0, TABLE.f + 0.4, 1.2, 40), then: () => { mode = 'done'; } })); }
  return {
    tick: () => { if (!X.arrive()) return 'hold'; return mode === 'done' ? 'done' : 'hold'; },
    interact: () => !!hold && !hold.done && hold.press(),
    target: () => (!X.on ? X.target() : mode === 'hold' && !hold.near() ? { ...P(), radius: 1.3, label: 'הקומקום' } : null),
    objective: () => (!X.on ? 'חזור אל השולחן בחצר' : (mode === 'hold' && hold.objective()) || (mode === 'hold' ? 'חזור אל השולחן' : 'הדף האחרון')),
    exit() { k.st.req = undefined; if (X.S) { X.S.steam = 0; const b = X.S.book; b.group.position.copy(X.S.L(TABLE.r - 0.42, TABLE.f, 0.89)); b.group.rotation.set(0, -X.S.Y.h, 0); X.S.set('sea'); } },
    debug: () => ({ mode }),
  };
}

function darkStage(k) {
  const { st } = k; let mode = 'go', B = null, tries = 0, t = 0, off = false, after = 0;
  const X = base(k, { tod: 20, setup() { X.S.set('sea'); }, begin() { tries = st.stgData ? st.stgData.tries | 0 : 0; X.S.set('sea'); crewAround(k, X); B = sailing(k, X, {}); if (st.stgData && st.stgData.ok) { B.reset(); B.r = 0.9; B.f = -0.6; off = true; X.S.deep = [1, 1, 1]; X.S.want = [0, 0]; X.S.veil = 0; safe(); return; } start(2.6); X.T.say('go'); } });
  function start(w) { off = false; after = 0; t = 0; X.S.want = [1, 0]; X.S.veil = 1; X.S.hatOn = false; X.S.deep = [0, 0, 0]; B.reset(); B.on = false; mode = 'ready'; st.phase = 'sail'; k.after(w, () => { B.on = true; mode = 'sail'; k.dirty(); }); }
  function safe() { mode = 'safe'; st.phase = 'talk'; B.on = false; X.T.hint([], null); k.sound('cheer'); if (k.N) k.N.wave('yoni', true); k.dirty(); k.after(1.6, () => { if (k.N) k.N.wave('yoni', false); X.S.hatOn = false; B.free = true; k.ashore(X.T.lines('safe')); k.dialogue(X.T.lines('safe'), { wide: wideOf(X), shots: { 'm33.21': 'wide', 'm33.22': 'wide', 'm33.23': face('gideon', 1.7, 0.55, 40), 'm33.24': face('gideon', 1.6, -0.4, 37), 'm33.25': face('zeev', 1.9, 0.5, 42), 'm33.26': face('yoni', 1.9, 0.5, 42), 'm33.27': face('gideon', 2.3, 0.7, 44, 0.42) }, onLine(id) { front(); if (id === 'm33.27') tea(); }, then: () => { mode = 'done'; } }); }); }
  // כולם נשארים עם הפנים אל הבריכה: מי שפונה אל הדובר מסתובב, והמצלמה רואה את הגב שלו
  function front() { const c = X.S.inP(0, 0, 0); for (const id of ['gideon', 'zeev', 'yoni']) { const g = k.get(id); if (g) k.N.lookAt(id, c.x, (g.y ?? k.ground(g.x, g.z)) + 1.5, c.z); } }
  // הרגע של גדעון: הפנים שלו, ולא גב של סירת צעצוע. ואז הכוס שהגישו לו
  function face(id, d, side, fov, low = 0) { const g = k.get(id); if (!g) return 'wide'; const o = X.S.inP(0, 0, 0), h = headingOf(o.x - g.x, o.z - g.z), y = g.y ?? k.ground(g.x, g.z), u = id === 'yoni' ? 1.5 : 1.62; return { x: g.x + Math.sin(h) * d + Math.cos(h) * side, y: y + u + 0.03 - low * 0.6, z: g.z - Math.cos(h) * d + Math.sin(h) * side, lx: g.x, ly: y + u - 0.1 - low, lz: g.z, fov }; }
  function tea() { try { const c = X.S.mugs[0].clone(); c.scale.setScalar(0.45); c.position.set(0, -0.09, 0.02); c.rotation.set(0, 0, 0); c.visible = true; k.N.hold('gideon', c); k.onDispose(() => { try { k.N.hold('gideon', null); } catch { /* */ } }); } catch { /* */ } }
  return {
    tick(dt) {
      if (!X.arrive()) return 'hold';
      if (mode === 'ready' || mode === 'sail') {
        const near = Math.min(...MUGS.map((m) => Math.hypot(B.r - m.r, B.f - m.f)));
        if (!off && B.on && ((t += dt) > 9 || near < 1.12 + tries * 0.16)) { off = true; X.S.hatOn = true; X.S.want = [0, 0]; X.S.veil = 0; X.S.deep = [1, 1, 1]; k.sound('click'); if (k.N) k.N.point('yoni', true); k.after(1.2, () => k.N && k.N.point('yoni', false)); k.dirty(); }
        if (off) after += dt;
        const q = B.step(dt, { max: 0.42, coast: off, min: off ? 0 : 0.2, brake: off && tries > 2 });
        if (B.on) X.T.hint(off ? ['↓'] : KEYS, off ? 'בלום! החזק חץ למטה' : 'השט אל האור', '');
        if (q === 'mug' || q === 'isle') { if (off && B.v < 0.24) safe(); else { tries++; mode = 'bad'; B.on = false; B.v = 0; B.tilt = 0.4; X.T.hint([], null); k.sound('clank'); k.note('מהר מדי. ברגע שהאור כבה, החזק חץ למטה'); k.after(1.5, () => X.T.blink(() => start(0.9))); } }
        else if (off && B.on && (B.v < 0.05 || after > 8)) safe();
      } else if (mode === 'bad' || mode === 'safe') B.step(dt);
      return mode === 'done' ? 'done' : 'hold';
    },
    target: X.target, objective: () => (!X.on ? 'חזור אל הבריכה' : mode === 'safe' || mode === 'done' ? 'כולם בחיים' : off ? 'האור כבה! בלום לפני הכוסות' : 'השט אל האור. באמצע הוא ייכבה'),
    save: () => (X.on ? { tries, ok: mode === 'safe' ? 1 : 0 } : null),
    exit() { X.T.hint([], null); k.st.req = undefined; if (X.S) { X.S.hatOn = false; X.S.veil = 0; X.S.deep = [1, 1, 1]; } },
    debug: () => ({ mode, off, tries, b: B && { r: B.r, f: B.f, h: B.h, v: B.v } }),
  };
}

function twoStage(k) {
  const { st } = k; let mode = 'go', B = null, tries = 0, e = 1, t = 0;
  const X = base(k, { tod: 20.2, setup() { X.S.set('sea'); }, begin() {
    tries = st.stgData ? st.stgData.tries | 0 : 0; X.S.set('sea'); X.S.veil = 0.25; X.S.want = [1, 1]; X.S.deep = [1, 1, 1];
    X.cast({ yoni: [HILL.r - 0.02, HILL.f + PF + 0.42, Math.PI, 0.98] }); X.yosef(); k.lock(true); B = sailing(k, X, { look: 0.55, fov: 58 }); B.reset(); B.on = false; if (st.stgData && st.stgData.ok) { B.r = 0; B.f = 1.1; B.h = 0; win(); return; } mode = 'talk';
    k.dialogue(X.T.lines('go'), { wide: X.cam(3.6, -3.4, 2.5, -0.3, 2.6, 1.1, 54), then: () => { k.lock(true); start(0.6); } });
  } });
  function start(w) { B.reset(); B.on = false; t = 0; mode = 'ready'; st.phase = 'sail'; k.dirty(); k.after(w, () => { B.on = true; mode = 'sail'; k.dirty(); }); }
  function win() { mode = 'win'; st.phase = 'talk'; X.T.hint([], null); k.sound('cheer'); B.brake = true; if (k.N) k.N.wave('yoni', true); k.dirty(); k.after(1.7, () => { B.on = false; if (k.N) k.N.wave('yoni', false); k.dialogue(X.T.lines('end'), { wide: wideOf(X), then: () => { mode = 'done'; } }); }); }
  return {
    tick(dt) {
      if (!X.arrive()) return 'hold';
      if (mode === 'ready' || mode === 'sail') {
        // e — איפה האור הנמוך ביחס לגבוה: שלילי משמאל, חיובי מימין
        e = wrap(headingOf(ISLE.r - B.r, -(ISLE.f - B.f)) - headingOf(HILL.r - B.r, -(HILL.f - B.f)));
        t += dt; const help = Math.max(tries > 0 ? 0.25 * tries : 0, t > 40 ? 1 : 0), wantH = headingOf(-B.r * 1.7, -Math.max(0.5, 0.9 - Math.abs(B.r) * 0.2));
        const q = B.step(dt, { max: 0.34 - Math.min(0.1, tries * 0.035), easy: Math.min(0.07, tries * 0.02), pull: help ? { h: wantH, k: help } : null });
        if (B.on) X.T.hint(KEYS, Math.abs(e) < 0.045 ? 'זה מעל זה. סע ישר!' : e < 0 ? 'האור הנמוך משמאל: פנה שמאלה' : 'האור הנמוך מימין: פנה ימינה', '');
        if (B.on && B.f > 1.16 && Math.abs(B.r) < 0.34) win();
        else if (q) { tries++; mode = 'bad'; B.on = false; B.v = 0; B.tilt = 0.35; X.T.hint([], null); k.sound('clank'); k.after(1.2, () => X.T.blink(() => start(0.8))); k.dirty(); }
      } else if (mode === 'bad') B.step(dt);
      else if (mode === 'win' && B.on) { B.h += clamp(wrap(1.3 - B.h), -1.6 * dt, 1.6 * dt); B.step(dt, { stop: true, brake: true, min: 0.1 }); }
      return mode === 'done' ? 'done' : 'hold';
    },
    target: X.target, objective: () => (!X.on ? 'חזור אל הבריכה' : mode === 'win' || mode === 'done' ? 'כאן הדרך' : mode === 'talk' ? 'הקו שבפנקס' : 'שמור שני אורות זה מעל זה, ועבור בין הכוסות'),
    save: () => (X.on ? { tries, ok: mode === 'win' ? 1 : 0 } : null),
    exit() { X.T.hint([], null); k.st.req = undefined; if (X.S) { X.S.want = [1, 1]; X.S.veil = 0; } },
    debug: () => ({ mode, e, tries, b: B && { r: B.r, f: B.f, h: B.h, v: B.v } }),
  };
}
// (הצוות נשאר בחצר אחרי הסוף, עד שהשחקן מתרחק: persist)
export const STAGES = { m33_meet: seen(meetStage), m33_build: seen(buildStage), m33_one: seen(oneStage), m33_page: seen(pageStage), m33_dark: seen(darkStage), m33_two: seen(twoStage) };
