// m41 "כל עסק נותן אחד" (פרק 8, מכונה 136): השוק. בוחרים מה העסקים שלנו נותנים, ומעמיסים משאית כמו פאזל.
//   m41_market — מגיעים, יעקב ושבתאי, והבחירה · m41_load — המסוע מביא, המנוף של יעקב תולה, והשחקן מניח: כבד למטה, שביר למעלה, והבועה באמצע
// החוקים והפתרון: st8_cargo.js. הציור של הדברים: st8_goods.js. מה שהונח נשמר בדגל ch8_cargo, והמשאית נוסעת איתו (st8_convoy.js).
// בלי כישלון: מה שלא מתאים — חוזר למעלה, ומי שהביא אותו אומר למה. ↓ מחזיר את האחרון.
import * as THREE from 'three';
import { clamp, dist, rel } from './ch56_kit.js';
import { clearCars, noCard } from './st8_world.js';
import { persist, solid } from './ch56_lighthouse.js';
import { batch, board, words } from './ch6_deed.js';
import { sceneGroup, groundY, addFx, removeFx, LOOKS } from '../jobs/fx.js';
import { tools, lerp, seen } from './st7_kit.js';
import { itemsFor, offerOf, GARAGE, GIFTS, tryAt, balance, level, advise, heights, COLS, LIMIT } from './st8_cargo.js';
import { makeGood, CELL, TALL, DEEP } from './st8_goods.js';
import { bedOff } from './st8_fetch.js';

export const YARD = { x: 1333, z: 1849, h: Math.PI / 2 }; // המשאית: הפנים מזרחה, בין שתי שורות הדוכנים לדרום הכיכר
export const TRUCK = 'north_truck';
const DECK = 1.29, REAR = -4.4; // המשטח: גובה, והקצה האחורי (קדימה מהמרכז)
const ROLL = 0.68, slotF = (n) => -6.75 - n * 2.2; // המסוע: גובה הגלילים, והמקום של כל דבר בתור
const BEAM = 6.1, FLY = 4.3; // הקורה של המנוף, והגובה שבו נוסעים
const LOOK8 = { grocer: { ...LOOKS.worker, outfit: { ...LOOKS.worker.outfit, main: '#2f7a48', trousers: '#2f7a48' } }, baker: { ...LOOKS.youth, outfit: { top: 'shirt', shirt: '#ffffff', main: '#f3f1ea', trousers: '#22252c' } } };
const NID = { grocer: 'ch8_grocer', baker: 'ch8_baker' }, nid = (w) => NID[w] || w;

// ---------- המשאית והמטען שעליה: חיים כל זמן שהמשאית חיה, גם אחרי שהשלב נגמר ----------
const CARGO = new Map(); // vid → { group, goods, fx }
export function cargoOn(E, vid) {
  let C = CARGO.get(vid); if (C) return C;
  const V = E.api('vehicles'), group = new THREE.Group(); group.name = 'st8-cargo';
  C = { group, goods: [], tilt: 0, want: 0, q: null, still: false,
    add(kind, w, c, r) { const g = makeGood(kind, w); C.put(g, w, c, r); return g; },
    put(g, w, c, r) { g.removeFromParent(); g.position.set(0, DECK + r * TALL, -(REAR + (c + w / 2) * CELL)); g.rotation.set(0, Math.PI / 2, 0); group.add(g); C.goods.push(g); },
    drop() { removeFx(C.fx); for (const g of C.goods.splice(0)) g.userData.dispose(); group.removeFromParent(); CARGO.delete(vid); },
  };
  const qx = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
  C.fx = addFx({ frame(dt) {
    const o = V.object3d(vid); if (!o || !V.get(vid)) { C.gone = (C.gone || 0) + dt; if (C.gone > 2) C.drop(); return; } C.gone = 0;
    if (group.parent !== o) o.add(group);
    // המשאית נוטה באמת לפי המשקל, רק כשהיא עומדת בזמן ההעמסה
    if (!C.still) { C.q = null; return; }
    if (!C.q) { C.q = o.quaternion.clone(); C.py = o.position.y; }
    C.tilt = lerp(C.tilt, C.want, Math.min(1, dt * 2.6)); o.quaternion.copy(C.q).multiply(qx.setFromAxisAngle(X, C.tilt)); o.position.y = C.py - Math.abs(C.tilt) * 0.4;
  } });
  CARGO.set(vid, C); return C;
}
export const giftsOf = (E) => { const g = E.flag('ch8_gifts'); return Array.isArray(g) && g.length ? g : [{ kind: 'generator', from: GARAGE.name }]; };
export function truckAt(k, pose) { // המשאית של המשימה, במקום שלה
  const { M, E, V } = k; let vid = M.vehicles[TRUCK]; if (vid && V.get(vid)) return vid;
  vid = E.spawnNpc(M, TRUCK, { x: pose.x, z: pose.z, heading: pose.h ?? pose.heading ?? 0 }, { driver: 'none' }); if (vid) M.vehicles[TRUCK] = vid; return vid;
}
export function loaded(k, vid) { // מה שהועמס, מהדגל (גם אחרי טעינה)
  const C = cargoOn(k.E, vid); if (C.goods.length) return C;
  const I = itemsFor(giftsOf(k.E)); let P = k.E.flag('ch8_cargo');
  if (!Array.isArray(P) || P.length !== I.length) { P = []; for (let q; P.length < I.length && (q = advise(I, P));) P.push(q); } // בלי דגל שלם — סידור מוכן: המשאית לא נוסעת ריקה
  for (const p of P) { const it = I[p.i]; if (it) C.add(it.kind || it.id, it.w, p.c, p.r); } return C;
}

// ---------- הסט: מנוף שער של הנמל, מסוע גלילים, ופלס ----------
function build(k) {
  const { E } = k, Y = YARD, G = sceneGroup(E, 'm41-load'), y = groundY(E, Y.x, Y.z), at = (r, f, up = 0) => { const p = rel(Y, r, f); return new THREE.Vector3(p.x, y + up, p.z); };
  try { const V = k.V; for (const v of (V.list ? V.list() : []).filter((o) => o.id !== k.M.vehicles[TRUCK] && Math.abs(o.x - (Y.x - 5)) < 15 && Math.abs(o.z - Y.z) < 5)) V.respawnNear(v.id, rel(Y, 16, 0)); } catch { /* */ }
  const B = batch(), O = '#e07a1a', D = '#2f353b', bar = (c, a, b, r) => B.pipe(c, at(...a).toArray(), at(...b).toArray(), r), bx = (c, len, h, dp, r, f, up, e = 0) => { const p = at(r, f, up); B.box(c, len, h, dp, p.x, p.y, p.z, -Y.h + Math.PI / 2 + e); };
  for (const f of [-8.3, 2.75]) { for (const s of [-1, 1]) { bar(O, [s * 2.05, f, 0.12], [s * 1.5, f, BEAM], 0.09); bx(D, 0.9, 0.16, 0.42, s * 2.05, f, 0.08); bar(O, [s * 1.82, f, 2.4], [s * 1.5, f + (f < 0 ? 1.5 : -1.5), BEAM], 0.045); } bar(O, [-1.6, f, BEAM], [1.6, f, BEAM], 0.09); }
  bx(O, 11.3, 0.3, 0.12, 0, -2.78, BEAM); bx('#c9640f', 11.3, 0.06, 0.3, 0, -2.78, BEAM - 0.16); bx('#c9640f', 11.3, 0.06, 0.3, 0, -2.78, BEAM + 0.16);
  // המסוע
  for (const s of [-1, 1]) bx('#7f868d', 9.6, 0.1, 0.06, s * 1.12, -10.4, ROLL - 0.05); for (let i = 0; i < 34; i++) bar('#c8cdd2', [-1.08, -5.75 - i * 0.28, ROLL - 0.04], [1.08, -5.75 - i * 0.28, ROLL - 0.04], 0.045); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) bar('#5b6067', [s * 1.1, -6 - i * 2.2, 0], [s * 1.1, -6 - i * 2.2, ROLL - 0.08], 0.035);
  // ארגזים שכבר עמוסים לשתי המשאיות האחרות, ליד הכיכר
  G.add(B.mesh({ r: 0.7 }));
  const sg = board(3.4, 0.62, (g, W, H) => { g.fillStyle = '#14344f'; g.fillRect(0, 0, W, H); words(g, 'כל עסק נותן אחד · לכפר הנשר', W / 2, H * 0.54, H * 0.5, '#ffd56a'); }); sg.position.copy(at(0.2, -2.78, BEAM + 0.02)); sg.rotation.y = 0; G.add(sg);
  // העגלה של המנוף, הכבל והוו
  const T1 = batch(); T1.box('#2f353b', 0.62, 0.34, 0.5, 0, 0, 0); for (const x of [-0.22, 0.22]) T1.cyl('#c8cdd2', 0.16, 0.5, 0.16, x, 0.2, 0, 0, Math.PI / 2); const trolley = T1.mesh(); G.add(trolley);
  const cable = new THREE.Mesh(CYL, new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 0.6 })); G.add(cable);
  const H1 = batch(); H1.box('#ffd23a', 0.3, 0.2, 0.2, 0, 0.1, 0); H1.cyl('#23272b', 0.07, 0.2, 0.07, 0, -0.08, 0); H1.box('#23272b', 0.16, 0.05, 0.06, 0.05, -0.18, 0); const hook = H1.mesh(); G.add(hook);
  const sling = new THREE.Group(); { const m = new THREE.MeshStandardMaterial({ color: 0xe0762a, roughness: 0.8 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { const s = new THREE.Mesh(CYL, m); s.userData.ab = [a, b]; sling.add(s); } sling.userData.own = [m]; } G.add(sling);
  // הצל של המקום: ירוק — מתאים, אדום — לא
  const gm = new THREE.MeshBasicMaterial({ color: 0x4dff9a, transparent: true, opacity: 0.32, depthWrite: false, fog: false }), ghost = new THREE.Mesh(BX, gm); ghost.visible = false; ghost.renderOrder = 5; G.add(ghost);
  const am = new THREE.MeshBasicMaterial({ color: 0x4dff9a, fog: false }), arrow = new THREE.Mesh(CONE, am); arrow.visible = false; G.add(arrow);
  const off = solid(E, { x: at(0, -10.4).x, z: at(0, 0).z, r: 7, boxes: [{ minX: at(0, -15.4).x, maxX: at(0, -5.6).x, minZ: Y.z - 1.2, maxZ: Y.z + 1.2, h: 1.2, id: 'm41-belt' }] });
  const S = {
    at: { x: Y.x, z: Y.z }, far: 170, G, y, L: at, trolley, hook, ghost, gm, arrow, am, goods: new Map(), tf: slotF(0), hy: FLY + 0.9, load: null, loadTop: 0,
    good(it) { let g = S.goods.get(it.id); if (!g) { g = makeGood(it.kind || it.id, it.w); G.add(g); S.goods.set(it.id, g); } return g; },
    rig() { // העגלה, הכבל, הוו והרצועות לפי tf / hy
      const p = at(0, S.tf, 0); trolley.position.set(p.x, y + BEAM - 0.36, p.z); hook.position.set(p.x, y + S.hy, p.z); const top = BEAM - 0.5, len = Math.max(0.05, top - S.hy - 0.2); cable.position.set(p.x, y + top - len / 2, p.z); cable.scale.set(0.035, len, 0.035);
      sling.visible = !!S.load; if (S.load) { const w = S.load.w, hx = (w * CELL) / 2 - 0.14, b = S.hy - 0.18; for (const s of sling.children) { const [a, c] = s.userData.ab, A = _a.set(p.x, y + b, p.z), Q = _b.set(p.x + a * hx, y + S.hy - 0.95, p.z + c * (DEEP / 2 - 0.1)); const l = A.distanceTo(Q); s.position.copy(A).add(Q).multiplyScalar(0.5); s.scale.set(0.03, l, 0.03); s.quaternion.setFromUnitVectors(UP, Q.sub(A).normalize()); } S.load.g.position.set(p.x, y + S.hy - 0.95 - TALL + 0.04, p.z + Math.sin(S.t * 1.7) * 0.015); }
    },
    t: 0, tick(dt) { S.t += dt; S.rig(); },
    destroy() { off(); for (const g of S.goods.values()) if (![...CARGO.values()].some((C) => C.goods.includes(g))) g.userData.dispose(); /* מה שכבר על המשאית נוסע איתה צפונה: קודם הוא נמחק כאן, והמשאית הגיעה לכפר ריקה */ for (const m of [cable.material, gm, am]) m.dispose(); const N = E.api('npc'); if (N) for (const id of CAST) { const g = N.get(id); if (g && dist(g, S.at) < 40) N.despawn(id); } G.userData.dispose(); },
  };
  return S;
}
const CYL = new THREE.CylinderGeometry(1, 1, 1, 6), BX = new THREE.BoxGeometry(1, 1, 1), CONE = new THREE.ConeGeometry(0.22, 0.5, 4), UP = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _v = new THREE.Vector3();
CONE.rotateX(Math.PI);
const CAST = ['yaakov', 'shabtai', 'shmuel', 'zeev', 'yoni', 'gideon', 'ch8_grocer', 'ch8_baker'];
const noon = (E) => { const t = E.tod(); if (t < 9 || t > 16) { try { E.api('core').setTime(12.2); } catch { /* */ } } };
const sayer = (S, r, f) => { const p = rel(YARD, r, f); void S; return p; };

// ---------- בסיס משותף ----------
function base(k, begin) {
  const { E, st } = k, T = tools(k), near = rel(YARD, 5.4, -3.2), X = { T, S: null, on: false, near };
  X.npc = (id, r, f, h, o = {}) => { const p = sayer(X.S, r, f), g = k.get(nid(id)); if (g && dist(g, p) < 0.7) return; k.npc(nid(id), { x: p.x, z: p.z, h: YARD.h + h }, { keep: true, look: LOOK8[id], ...o }); };
  X.arrive = () => {
    if (X.on) return true; const p = E.pos(), d = dist(p, YARD);
    if (d < 90 && !X.S) { noon(E); X.S = persist('m41-load', k, build); X.vid = truckAt(k, { ...rel(YARD, 0, 0), h: YARD.h }); X.C = cargoOn(E, X.vid); X.npc('yaakov', 2.9, 3.3, -2.2); X.npc('shabtai', 2.7, 1.7, -1.9); }
    { const w = p.vid ? (d < 26 ? 'foot' : '') : d > 120 ? 'vehicle' : ''; if (w !== X.rq) { X.rq = w; st.req = w ? { [w]: true } : null; k.dirty(); } } if (!X.S || d > 14 || p.vid || k.busy()) return false; clearCars(k, rel(YARD, 5, -3), 8.5, { ...rel(YARD, 13, 9), h: YARD.h }, X.vid);
    X.on = true; st.req = undefined; begin(); k.dirty(); return true;
  };
  X.target = () => (X.on ? null : { x: near.x, z: near.z, radius: E.pos().vid ? 14 : 4, label: 'המשאית לצפון' });
  X.cam = (r, f, up, lr, lf, lu, fov) => { const a = X.S.L(r, f, up), b = X.S.L(lr, lf, lu); return { x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov }; };
  return X;
}

function marketStage(k) {
  const { E, s, st } = k; let mode = 'go', offers = [], picked = [], open = false, wait = 0;
  const X = base(k, () => {
    const mine = (() => { try { return E.api('economy').businesses('biz').filter((b) => b.owned); } catch { return []; } })().slice(-3);
    offers = (mine.length ? mine : [GARAGE]).map((b) => (b.two ? b : offerOf(b))); const d = st.stgData; if (d && d.picked) { picked = d.picked.slice(0, offers.length); mode = 'ask'; wait = 0.5; return; }
    mode = 'talk'; X.T.stand({ ...X.near, h: 0 });
    k.dialogue(s.lines, { wide: X.cam(9.5, -8, 3.2, 0, -1.5, 1.9, 50), then: () => { mode = 'ask'; st.phase = 'ask'; wait = 0.3; k.dirty(); } });
  });
  const ID = 'm41:gift';
  return {
    reopen: true, tick(dt) {
      if (!X.arrive()) return 'hold';
      if (mode === 'ask') {
        if (picked.length >= offers.length) { E.setFlag('ch8_gifts', picked); X.T.say('chosen'); mode = 'out'; wait = 0; k.dirty(); }
        else if (!open && (wait -= dt) <= 0 && !k.busy()) { const o = offers[picked.length]; open = true; k.lock(true); E.api('ui').choice(ID, `מה ${o.id === 'garage' ? 'המוסך' : '"' + o.name + '"'} נותן לכפר הנשר?`, o.two.map((id) => ({ id, label: GIFTS[id].name })), { keep: true }); }
      }
      if (mode === 'out' && (wait += dt) > 0.4 && !k.busy()) return 'done';
      return 'hold';
    },
    event(type, e) { if (type !== 'ui:choice' || !e || e.id !== ID) return; open = false; k.lock(false); if (e.expired || e.choice == null) { wait = 1.2; return; } const o = offers[picked.length]; picked.push({ kind: e.choice, from: o.name, id: o.id }); wait = 0.35; st.phase = 'ask' + picked.length; k.sound('ding'); k.dirty(); },
    target: X.target, objective: () => (!X.on ? 'סע אל השוק, אל המשאית' : mode === 'ask' ? `בחר מה נותנים · ${Math.min(picked.length + 1, offers.length)} מתוך ${offers.length}` : 'כל עסק נותן אחד'),
    save: () => (mode === 'ask' || mode === 'out' ? { picked } : null),
    exit() { if (open) { try { E.api('ui').closeChoice(ID); } catch { /* */ } } st.req = undefined; }, debug: () => ({ mode, picked: picked.length, offers: offers.length, open }),
  };
}

// ---------- הפלס: שפופרת עם בועה, בתחתית המסך ----------
function gauge() {
  const e = document.createElement('div'); e.style.cssText = 'position:fixed;left:50%;bottom:132px;transform:translateX(-50%);z-index:31;width:340px;direction:ltr;pointer-events:none;font:700 13px Rubik,Assistant,Heebo,Arial,sans-serif;color:#f6f1e2;text-align:center';
  e.innerHTML = '<div style="display:flex;justify-content:space-between;margin:0 6px 4px;text-shadow:0 1px 3px #000"><span>אחורה כבד</span><span data-n>האיזון</span><span>קדימה כבד</span></div><div style="position:relative;height:30px;border-radius:15px;background:linear-gradient(#cfe86a,#9fc22e 55%,#7f9f1e);border:3px solid #3a2f1c;box-shadow:0 3px 10px rgba(0,0,0,.45),inset 0 4px 6px rgba(255,255,255,.45)"><i style="position:absolute;left:38%;top:0;bottom:0;width:2px;background:#1d2a0a"></i><i style="position:absolute;right:38%;top:0;bottom:0;width:2px;background:#1d2a0a"></i><b data-b style="position:absolute;top:3px;width:46px;height:20px;margin-left:-23px;border-radius:12px;left:50%;background:radial-gradient(ellipse at 35% 25%,#fff,rgba(255,255,255,.55) 45%,rgba(255,255,255,.25));border:1px solid rgba(255,255,255,.8)"></b></div>';
  document.body.appendChild(e); const b = e.querySelector('[data-b]'), n = e.querySelector('[data-n]'); let x = 0;
  // הבועה עולה אל הצד הקל: כבד מאחור — הבועה קדימה (ימינה)
  return { set(v, dt) { x = lerp(x, clamp(-v / LIMIT * 0.12, -0.42, 0.42), Math.min(1, dt * 3)); b.style.left = 50 + x * 100 + '%'; const ok = Math.abs(v) <= LIMIT; n.textContent = ok ? 'מאוזן' : 'לא מאוזן'; n.style.color = ok ? '#b8ff9a' : '#ffb27a'; }, off() { e.remove(); } };
}

function loadStage(k) {
  const { E, st } = k; let mode = 'go', items = [], placed = [], i = 0, col = 3, t = 0, rep = 0, prevX = 0, prevD = 0, bad = 0, idle = 0, tip = null, tipAt = -1, res = null, H = null, goalY = 0, cheerT = 0, busyT = 0, cur = null;
  const X = base(k, begin), T = X.T, belt = new Map();
  const cellF = (c, w) => REAR + (c + w / 2) * CELL, keyOf = (it) => it.kind || it.id;
  const cellY = (c, w, r) => { const o = X.C.group; o.updateWorldMatrix(true, false); return o.localToWorld(_v.set(0, DECK + r * TALL, -cellF(c, w))).y - X.S.y; };
  function begin() {
    bedOff(); items = itemsFor(giftsOf(E)); const d = st.stgData; placed = (d && Array.isArray(d.placed) ? d.placed : []).filter((p) => items[p.i]); X.C.goods.splice(0).forEach((g) => g.userData.dispose()); // טעינה: בונים מחדש את מה שהונח
    for (const p of placed) { const it = items[p.i], g = X.S.good(it); X.C.put(g, it.w, p.c, p.r); p.g = g; }
    i = placed.length; H = gauge(); k.onDispose(() => H.off()); X.C.still = true; X.S.tf = slotF(0); T.stand({ ...rel(YARD, 3.4, 4.6), h: YARD.h - 1.9 }); k.lock(true);
    items.forEach((it, n) => { if (n >= i) belt.set(n, slotF(n - i) - 1.2); }); givers(true); crowdIn(); tiltNow(); st.phase = 'n' + i; mode = 'bring'; t = 0; T.say('start');
    T.hold(X.cam(14.6, -3.9, 4.3, 0, -3.9, 2.35, 47));
  }
  const tiltNow = () => { X.C.want = clamp(-balance(items, placed) * 0.055, -0.085, 0.085); };
  // מי שהביא: הולך ליד הדבר שלו, ואחרי שהמנוף לקח אותו — אל הקהל
  const at = new Map();
  function givers(first) {
    items.forEach((it, n) => {
      if (it.who === 'yosef') return; const q = n - i, done = q < 0 || (q === 0 && mode === 'place'), p = done ? rel(YARD, -4.2 - (n % 2) * 0.8, -4.8 + n * 1.15) : q < 5 ? rel(YARD, -1.75, slotF(q) + 0.2) : null, id = nid(it.who); if (!p) return;
      const g = k.get(id), key = Math.round(p.x * 4) + ',' + Math.round(p.z * 4); if (at.get(id) === key && g) return; at.set(id, key);
      if (first || !g) k.npc(id, { x: p.x, z: p.z, h: YARD.h + (done ? Math.PI / 2 : Math.PI / 2) }, { keep: true, look: LOOK8[it.who] }); else k.walk(id, done ? [rel(YARD, -3.0, slotF(0) + 1.5), rel(YARD, -3.0, -4.8 + n * 1.15), p] : [p] /* לאורך המשאית ואז הצידה, ולא דרך מי שכבר עומד */, { h: YARD.h + Math.PI / 2, again: true });
    });
  }
  function crowdIn() { const C = k.crowd(34); if (C.list.length) return; for (let n = 0; n < 26; n++) { const f = -14 + (n % 13) * 1.35 + Math.sin(n * 7.1) * 0.4, r = -5.8 - Math.floor(n / 13) * 1.5 - Math.abs(Math.sin(n * 3.3)) * 0.6, p = rel(YARD, r, f); C.add({ x: p.x, z: p.z, h: YARD.h + Math.PI / 2 }); } C.face = { x: YARD.x, z: YARD.z }; }
  const flagIt = () => { E.setFlag('ch8_cargo', placed.map((p) => ({ i: p.i, c: p.c, r: p.r }))); };
  function refuse(why, on) { bad++; const key = why === 'fragile' ? 'no_' + items[on].id : why === 'heavy' ? 'no_heavy' : why === 'high' ? 'no_high' : 'no_gap'; if (!T.say(key, null, 7)) k.note({ fragile: 'שביר למעלה! אין להניח עליו כלום', heavy: 'זה כבד יותר ממה שמתחתיו', high: 'גבוה מדי', gap: 'זה לא עומד ישר' }[why], { kind: 'warn' }); k.sound('clank'); }
  const axisX = () => T.axis('x'), axisY = () => T.axis('y');
  function moveHook(dt, f, y, v = 4.6) { const S = X.S, a = f - S.tf, b = y - S.hy; S.tf += clamp(a, -v * dt, v * dt); if (Math.abs(a) < 0.25 || mode === 'place') S.hy += clamp(b, -3.8 * dt, 3.8 * dt); return Math.abs(f - S.tf) < 0.03 && Math.abs(y - S.hy) < 0.03; }
  const hookFor = (y) => y + TALL + 0.91; // גובה הוו כשהתחתית של הדבר ב-y
  function hang(it, g) { X.S.load = { g, w: it.w }; X.S.G.attach(g); g.rotation.set(0, 0, 0); }
  function nextOne() { i = placed.length; mode = 'bring'; t = 0; bad = 0; idle = 0; tip = null; tipAt = -1; st.phase = 'n' + i; givers(); k.dirty(); }
  return {
    reopen: true, tick(dt) {
      if (!X.arrive()) return 'hold';
      const S = X.S, it = items[i]; t += dt; noCard(k, dt); if ((busyT += dt) > 5) { busyT = 0; k.alive(); }
      H.set(balance(items, placed), dt); if (k.crowd().cheer > 0 && (cheerT -= dt) < 0) k.crowd().cheer = 0;
      // המסוע
      for (const [n, f] of belt) { const w = slotF(n - i), q = n === i && mode !== 'bring' && mode !== 'give' ? f : f + clamp(w - f, -2 * dt, 2 * dt); belt.set(n, q); if (n - i < 5) { const g = S.good(items[n]); if (!S.load || S.load.g !== g) { const p = S.L(0, q, ROLL); g.position.copy(p); g.rotation.set(0, 0, 0); } } }
      if (mode === 'bring') {
        if (i >= items.length) { finish(); return 'hold'; }
        if (it.line && t > 0.3) T.say(it.line); moveHook(dt, slotF(0), FLY + 0.9);
        if (Math.abs(belt.get(i) - slotF(0)) < 0.02 && Math.abs(S.tf - slotF(0)) < 0.04) { mode = 'take'; }
      } else if (mode === 'take') { if (moveHook(dt, slotF(0), hookFor(ROLL) + 0.02)) { hang(it, S.good(it)); belt.delete(i); k.sound('click'); mode = 'lift'; cur = it; } }
      else if (mode === 'lift') { if (moveHook(dt, S.tf, hookFor(FLY - 0.9))) { mode = 'place'; col = clamp(col, 0, COLS - it.w); res = tryAt(items, placed, i, col); t = 0; idle = 0; givers(); k.dirty(); } }
      else if (mode === 'place') {
        const x = axisX(), d = axisY() < -0.5 ? 1 : 0; idle += dt;
        if (x && (!prevX || (rep -= dt) <= 0)) { rep = prevX ? 0.17 : 0.34; const c = clamp(col + Math.sign(x), 0, COLS - it.w); if (c !== col) { col = c; k.sound('tick'); } idle = 0; } prevX = x;
        if (d && !prevD && placed.length) { mode = 'giveback'; T.hint([], null); prevD = d; return 'hold'; } prevD = d;
        moveHook(dt, cellF(col, it.w), hookFor(FLY - 0.9), 5.5); res = tryAt(items, placed, i, col);
        if ((bad >= 2 || idle > 9) && tipAt !== i) { tip = advise(items, placed.map(({ i: a, c, r }) => ({ i: a, c, r }))); tipAt = i; }
        const stuck = tipAt === i && !tip;
        T.hint(stuck ? ['↓'] : ['←', '→', 'F'], stuck ? 'אין לזה מקום טוב. החזר את האחרון' : `הנח: ${it.name}${it.fragile ? ' · שביר' : it.m >= 5 ? ' · כבד' : ''}`, stuck ? '' : placed.length ? '↓ מחזיר את האחרון' : '');
      } else if (mode === 'lower') {
        const y = cellY(col, it.w, res.r) + (res.bad ? 0.28 : 0.01); if (moveHook(dt, cellF(col, it.w), hookFor(y))) {
          if (res.bad) { refuse(res.bad, res.on); mode = 'nope'; t = 0; } else { const g = S.load.g; S.load = null; X.C.put(g, it.w, col, res.r); placed.push({ i, c: col, r: res.r, g }); flagIt(); tiltNow(); k.sound(it.m >= 5 ? 'clank' : 'place'); k.crowd().cheer = 0.75; cheerT = 1.3; mode = 'away'; t = 0; }
        }
      } else if (mode === 'nope') { if (t > 0.35 && moveHook(dt, S.tf, hookFor(FLY - 0.9))) { mode = 'place'; k.dirty(); } }
      else if (mode === 'away') { if (moveHook(dt, S.tf, FLY + 0.9)) { if (Math.abs(balance(items, placed)) > LIMIT * 2.2) T.say('tilt', null, 25); nextOne(); } }
      else if (mode === 'giveback') { // הדבר שתלוי חוזר למסוע, ואז לוקחים את האחרון מהמשאית
        if (!S.load) { mode = 'fetch'; return 'hold'; } if (Math.abs(S.tf - slotF(0)) > 0.03) moveHook(dt, slotF(0), hookFor(FLY - 0.9), 6); else if (moveHook(dt, slotF(0), hookFor(ROLL) + 0.02)) { S.load = null; belt.set(i, slotF(0)); mode = 'fetch'; }
      } else if (mode === 'fetch') {
        const p = placed[placed.length - 1], q = items[p.i]; if (Math.abs(S.tf - cellF(p.c, q.w)) > 0.03) moveHook(dt, cellF(p.c, q.w), FLY + 0.9, 6); else if (moveHook(dt, cellF(p.c, q.w), hookFor(cellY(p.c, q.w, p.r)))) { placed.pop(); X.C.goods.splice(X.C.goods.indexOf(p.g), 1); hang(q, p.g); i = p.i; col = p.c; bad = 0; tipAt = -1; tiltNow(); flagIt(); st.phase = 'n' + i; mode = 'lift'; k.sound('click'); }
      } else if (mode === 'fix') { const d = axisY() < -0.5; idle += dt; T.hint(['↓'], 'הבועה לא באמצע. החזר את האחרון', 'ונסה מקום אחר'); if (d && !prevD) { T.hint([], null); mode = 'fetch'; } prevD = d ? 1 : 0; moveHook(dt, S.tf, FLY + 0.9); }
      else if (mode === 'end') { moveHook(dt, slotF(0), FLY + 0.9); if (t > 0.5 && !k.busy()) return 'done'; }
      // הצל והחץ
      const show = !!res && (mode === 'place' || mode === 'lower'); S.ghost.visible = show; S.arrow.visible = show && !!tip && tipAt === i;
      if (show) { const q = res, y = cellY(col, it.w, q.r), p = S.L(0, cellF(col, it.w), y + TALL / 2); S.ghost.position.copy(p); S.ghost.scale.set(it.w * CELL - 0.04, TALL - 0.03, DEEP + 0.06); S.gm.color.set(q.bad ? 0xff5a4a : 0x4dff9a); if (tip) { const a = S.L(DEEP / 2 + 0.1, cellF(tip.c, it.w), cellY(tip.c, it.w, tip.r) + TALL + 0.55 + Math.sin(t * 5) * 0.12); S.arrow.position.copy(a); } }
      return 'hold';
    },
    interact() { if (mode !== 'place' || Math.abs(X.S.tf - cellF(col, items[i].w)) > 0.5) return false; mode = 'lower'; T.hint([], null); idle = 0; k.dirty(); return true; },
    target: X.target,
    objective: () => (!X.on ? 'חזור אל המשאית בשוק' : mode === 'end' ? 'המשאית מוכנה' : mode === 'fix' ? 'הבועה צריכה להיות באמצע' : `העמס: כבד למטה, שביר למעלה · ${Math.min(placed.length, items.length)} מתוך ${items.length}`),
    save: () => (X.on ? { placed: placed.map((p) => ({ i: p.i, c: p.c, r: p.r })) } : null),
    exit() { T.hint([], null); st.req = undefined; if (X.C) X.C.still = false; if (X.S && X.S.load) { X.S.load.g.visible = false; X.S.load = null; } if (X.S) { X.S.ghost.visible = false; X.S.arrow.visible = false; } },
    debug: () => ({ mode, i, n: items.length, col, tf: X.S && X.S.tf, bal: items.length ? +balance(items, placed).toFixed(2) : 0, adv: mode === 'place' ? advise(items, placed.map(({ i: a, c, r }) => ({ i: a, c, r }))) : null, h: items.length ? heights(items, placed).join('') : '' }),
  };
  function finish() {
    T.hint([], null); if (!level(items, placed)) { T.say('tilt', null, 12); mode = 'fix'; k.dirty(); return; }
    mode = 'end'; t = 0; H.off(); st.phase = 'end'; flagIt(); k.sound('cheer'); k.crowd().cheer = 1; cheerT = 4; X.npc('yoni', 2.5, 0.3, 0.5); /* לידינו, ולא בתוך מי שבא עם הדבר שלו */ k.dirty(); k.after(1.2, () => k.dialogue(T.lines('end'), { wide: X.cam(9.5, 8.5, 3.4, 0, -0.5, 2.0, 48), then: () => { t = 1; } })); t = -1e9;
  }
}
export const STAGES = { m41_market: seen(marketStage), m41_load: seen(loadStage) };
