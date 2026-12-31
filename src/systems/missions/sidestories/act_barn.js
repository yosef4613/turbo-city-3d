// סיפור הצד "הרכב באסם": האסם בצפון הכפרי (תפאורה קבועה), מונית 1 (השלט, המונה, האבק, תא המטען), ושלבי העבודה בידיים.
//   type 'ss_barn' — פעולות בחוץ לפי הסדר, מהנתונים: כל אחת — מקום מסומן, F, תנועה שרואים, ואז השורות.
//     frame: 'barn' (מטרים מקומיים של האסם, barn_build.js) · 'world'.  act: { at: [x, z] | car: [ימינה, קדימה] (ביחס למונית), face, el: [x, z, h] (איפה אלעזר),
//       text, hint, sec, doing, pose, sfx, fx, taps (כמה לחיצות), shot: { from, look, fov, car? }, group, auto, lines, if }
//   HOOKS: הנסיעה במונית (משתעלת, נכבית פעם אחת — F על לוח השעונים), והחנייה שהיא ההחלטה (type 'choice').
//   סימנים (world.js): code 'barn_taxi' — המונית במקום שנבחר, לתמיד · 'barn_rope' — החבל סביבה בכיכר.
import * as THREE from 'three';
import { condOk } from './cond.js';
import { registerMark } from './world.js';
import { HANDLERS as CHOICE } from './act_choice.js';
import { registerProps, makeProp, canvasTex, text, plane } from '../actions/props.js';
import { REAL as K, KEY } from '../actions/real.js';
import { here } from '../actions/kit.js';
import { createSpot } from '../actions/world_spot.js';
import { addFx, removeFx, groundY, box, cyl, mat, padMesh, tiltModel, ease } from '../jobs/fx.js';
import { BARN, parts, pullTarp, maker, vmat, SOLIDS, DOOR_SHUT, DOOR_OPEN, beamMat } from './barn_build.js';

const S = 'ss_barn', EL = 'ss_elazar', AR = 'ss_arie', ROLE = 'taxi_one', TYPE = 'oldtaxi';
const DUSTY = '#a8925e', CLEAN = '#F0AE17';
const { D, clamp, fwdX, fwdZ, headingOf, wrap } = K;
const flag = (k) => condOk(`${S}.${k}`), done = () => condOk('@done:' + S);
const RUN = { step: -1, tarpK: null, doorK: null, pushed: false }; // השלב הפעיל (‎-1 — הסיפור לא רץ עכשיו)
const PARK = { x: BARN.x, z: BARN.z + 8.6, heading: 0 }, OUT = { x: BARN.x - 1.6, z: BARN.z - 8.6, heading: -0.4 };
const L2W = (x, z) => ({ x: BARN.x + x, z: BARN.z + z });
const inBarn = (p, m = 0) => Math.abs(p.x - BARN.x) < BARN.w / 2 - m && p.z > BARN.z + m && p.z < BARN.z + BARN.d - m;

// ---------- חפצים ----------
const own = (g) => () => g.traverse((x) => { for (const d of x.userData.own || []) d.dispose(); });
const mesh = (M) => { const m = new THREE.Mesh(M.build(), vmat()); m.castShadow = true; m.userData.own = [m.geometry]; return m; };
// מונית הפח: צעצוע קפיץ. spin(k) — המפתח מסתובב
function tinTaxi() {
  const g = new THREE.Group(), M = maker(() => 1), y = '#f2b41c';
  M.add(['b', 0.1, 0.045, 0.23], y, [0, 0.045, 0]).add(['b', 0.088, 0.045, 0.11], '#f4efe0', [0, 0.088, 0.012]).add(['b', 0.09, 0.03, 0.095], '#31424d', [0, 0.086, 0.012]).add(['b', 0.05, 0.016, 0.02], '#1d2023', [0, 0.118, 0.01]);
  M.add(['b', 0.104, 0.012, 0.2], '#c8362a', [0, 0.05, 0]).add(['b', 0.1, 0.012, 0.012], '#cfd4d6', [0, 0.03, -0.12]).add(['b', 0.1, 0.012, 0.012], '#cfd4d6', [0, 0.03, 0.12]);
  for (const s of [-1, 1]) { for (const z of [-0.07, 0.07]) { M.add(['c', 0.027, 0.018, 12], '#202326', [s * 0.05, 0.027, z], [0, 0, Math.PI / 2]); M.add(['c', 0.013, 0.02, 8], '#d8c58a', [s * 0.05, 0.027, z], [0, 0, Math.PI / 2]); } M.add(['s', 0.01, 0.01, 0.006], '#fff6d0', [s * 0.034, 0.052, -0.116]); }
  g.add(mesh(M));
  const key = new THREE.Group(), N = maker(() => 1); key.position.set(0, 0.06, 0.115);
  N.add(['c', 0.004, 0.04, 6], '#c9a24a', [0, 0, 0.02], [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) N.add(['s', 0.017, 0.012, 0.004], '#c9a24a', [s * 0.015, 0, 0.042]);
  key.add(mesh(N)); g.add(key);
  return { group: g, size: [0.12, 0.13, 0.27], height: 0.13, spin(k) { key.rotation.z = k; }, dispose: own(g) };
}
registerProps({
  tintaxi: tinTaxi,
  // החבילה ששכח הנוסע: נייר חום, חוט, והפתק של הנהג. open(k) — הנייר נפתח והצעצוע מתגלה, עם הכרטיס
  oldparcel: () => {
    const g = new THREE.Group(), T = tinTaxi(), paper = mat('#b58e5c', { r: 0.95 }), str = mat('#e9dcc0', { r: 0.9 }), W = 0.3, H = 0.2, Dd = 0.36, wrap2 = new THREE.Group(), flaps = [];
    T.group.position.y = 0.012; T.group.scale.setScalar(1.15); g.add(T.group);
    const base = box(W, 0.008, Dd, paper); base.position.y = 0.004; g.add(base);
    for (const [ax, s, w] of [['z', 1, W], ['z', -1, W], ['x', 1, Dd], ['x', -1, Dd]]) { const p = new THREE.Group(), m = box(ax === 'z' ? w : 0.006, H, ax === 'z' ? 0.006 : w, paper); p.position.set(ax === 'x' ? (s * W) / 2 : 0, 0.004, ax === 'z' ? (s * Dd) / 2 : 0); m.position.y = H / 2; p.add(m); g.add(p); flaps.push([p, ax, s]); }
    const lid = box(W, 0.006, Dd, paper); lid.position.y = H; wrap2.add(lid); for (const r of [0, 1]) { const b = box(r ? 0.012 : W + 0.012, H + 0.012, r ? Dd + 0.012 : 0.012, str); b.position.y = H / 2; wrap2.add(b); }
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 5, 12), str); b.position.set(s * 0.035, H + 0.025, 0); b.rotation.x = 1.1; b.userData.own = [b.geometry]; wrap2.add(b); }
    g.add(wrap2);
    const note = plane(0.17, 0.12, canvasTex(340, 240, (q, w, h) => { q.fillStyle = '#f3ead0'; q.fillRect(0, 0, w, h); q.strokeStyle = 'rgba(70,90,130,.35)'; for (let i = 1; i < 6; i++) { q.beginPath(); q.moveTo(8, i * 40); q.lineTo(w - 8, i * 40); q.stroke(); } text(q, 'לא פתחתי.', w / 2, 88, 52, '#26385c', 700); text(q, 'זה לא שלי.', w / 2, 158, 52, '#26385c', 700); }), { r: 0.9, ds: true });
    note.rotation.set(-Math.PI / 2, 0, Math.PI + 0.15); note.position.set(0.03, H + 0.012, 0.08); wrap2.add(note);
    const card = plane(0.13, 0.085, canvasTex(320, 210, (q, w, h) => { q.fillStyle = '#fbf6ea'; q.fillRect(0, 0, w, h); q.strokeStyle = '#c8362a'; q.lineWidth = 6; q.strokeRect(10, 10, w - 20, h - 20); text(q, 'לאריה, בן 8', w / 2, 82, 46, '#2a2a2a', 800); text(q, 'סמטת הצורפים 4', w / 2, 145, 36, '#2a2a2a', 600); }), { r: 0.8, ds: true });
    card.position.set(0.12, 0.07, -0.13); card.rotation.set(-0.35, Math.PI + 0.25, 0); card.visible = false; g.add(card);
    return { group: g, size: [W, H, Dd], height: H + 0.03, open(k) { wrap2.visible = k < 0.12; wrap2.position.y = k; for (const [p, ax, s] of flaps) p.rotation[ax === 'z' ? 'x' : 'z'] = (ax === 'z' ? s : -s) * 1.62 * k; card.visible = k > 0.7; }, dispose() { own(g)(); T.dispose(); } };
  },
  carbattery: () => { const g = new THREE.Group(), M = maker(() => 1); M.add(['b', 0.26, 0.18, 0.17], '#24282c', [0, 0.09, 0]).add(['b', 0.27, 0.03, 0.18], '#3b4046', [0, 0.17, 0]).add(['c', 0.018, 0.04, 8], '#c8362a', [-0.08, 0.2, 0]).add(['c', 0.018, 0.04, 8], '#9aa1a6', [0.08, 0.2, 0]).add(['b', 0.2, 0.07, 0.005], '#e2b52e', [0, 0.09, 0.087]).add(['b', 0.12, 0.012, 0.02], '#8a9096', [0, 0.215, 0]); g.add(mesh(M)); return { group: g, size: [0.27, 0.22, 0.18], height: 0.22, dispose: own(g) }; },
  // משאבת רגל עם שעון; open(k) — הידית יורדת
  footpump: () => {
    const g = new THREE.Group(), M = maker(() => 1), h = new THREE.Group(), N = maker(() => 1);
    M.add(['b', 0.22, 0.03, 0.12], '#3f4a52', [0, 0.015, 0]).add(['c', 0.035, 0.42, 12], '#b0392b', [0, 0.24, 0]).add(['c', 0.05, 0.03, 12], '#d8d2c0', [0.07, 0.07, 0.05], [Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) M.add(['c', 0.009, 0.14, 5], '#22262a', [0.1 + i * 0.1, 0.02, 0.02 * Math.sin(i * 2)], [0, 0, Math.PI / 2]);
    N.add(['c', 0.012, 0.42, 8], '#c5cacd', [0, 0.25, 0]).add(['c', 0.018, 0.36, 8], '#8a6640', [0, 0.46, 0], [0, 0, Math.PI / 2]); h.position.y = 0.4; h.add(mesh(N)); g.add(mesh(M), h);
    return { group: g, size: [0.36, 0.9, 0.14], height: 0.9, open(k) { h.position.y = 0.4 - 0.33 * k; }, dispose: own(g) };
  },
  // שלט רחוב קטן: אין חניה
  noparking: () => { const g = new THREE.Group(), p = cyl(0.03, 1.9, mat('#5a6268', { m: 0.6, r: 0.4 })); p.position.y = 0.95; g.add(p); const f = plane(0.62, 0.62, canvasTex(420, 420, (q, w, h) => { q.fillStyle = '#f6f3ea'; q.fillRect(0, 0, w, h); q.lineWidth = 26; q.strokeStyle = '#c62f26'; q.beginPath(); q.arc(w / 2, 150, 92, 0, 7); q.stroke(); q.fillStyle = '#2d62a8'; q.beginPath(); q.arc(w / 2, 150, 78, 0, 7); q.fill(); q.beginPath(); q.moveTo(w / 2 - 64, 86); q.lineTo(w / 2 + 64, 214); q.stroke(); text(q, 'אין חניה!', w / 2, 298, 62, '#22262a', 900); text(q, 'תודה. אריה', w / 2, 366, 48, '#22262a', 700); }), { ds: true, r: 0.7, e: 0.12 }); f.position.set(0, 1.72, 0.035); g.add(f); return { group: g, size: [0.62, 2.03, 0.08], height: 2.03, flat: true, dispose: own(g) }; },
});

// ---------- מונית 1: מה שמולבש על הרכב האמיתי ----------
const TX = { vid: null, o: null, trunk: 0, hood: 0, flat: 0, battery: false, parcel: false, digits: null, polish: null, color: '' };
const FX = { frame(dt) { taxiFrame(dt); } };
let CTX = null, fxOn = false;
function dress(vid) {
  const V = CTX.api('vehicles'), grp = V.object3d(vid);
  if (!grp) return;
  if (TX.vid === vid && TX.o && TX.o.g.parent === grp) return;
  undress();
  const g = new THREE.Group(), M = maker(() => 1); g.name = 'taxi1';
  // חרטום ב-‎-L/2. השלט על הגג, והמונה על הכנף הימנית, ליד השמשה — כמו פעם
  const yR = 1.47, zR = -2.31 + 2.42;
  M.add(['b', 0.86, 0.04, 0.24], '#1b1d20', [0, yR + 0.012, zR]).add(['b', 0.8, 0.02, 0.2], '#c5cacd', [0, yR + 0.215, zR]);
  const mx = 0.6, my = 1.0, mz = -2.31 + 1.17;
  M.add(['c', 0.022, 0.16, 8], '#c5cacd', [mx, my + 0.05, mz]).add(['b', 0.24, 0.18, 0.13], '#23282c', [mx, my + 0.2, mz]).add(['b', 0.26, 0.02, 0.15], '#c9a24a', [mx, my + 0.295, mz]).add(['b', 0.26, 0.02, 0.15], '#c9a24a', [mx, my + 0.105, mz]);
  g.add(mesh(M));
  const signTex = canvasTex(512, 112, (q, w, h) => { q.fillStyle = '#f6c42c'; q.fillRect(0, 0, w, h); text(q, 'מונית', w * 0.63, h / 2 + 4, 92, '#17181a', 900); q.fillStyle = '#17181a'; q.fillRect(w * 0.12, 12, 96, h - 24); text(q, '1', w * 0.12 + 48, h / 2 + 5, 86, '#f6c42c', 900, 'ltr'); });
  const signM = new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.5 });
  const sg = new THREE.BoxGeometry(0.8, 0.175, 0.17), side = mat('#e8b428', { r: 0.5, m: 0 }), sign = new THREE.Mesh(sg, [side, side, side, side, signM, signM]); sign.position.set(0, yR + 0.12, zR); g.add(sign);
  const dt = canvasTex(256, 120, () => {}), dm = new THREE.MeshStandardMaterial({ map: dt, emissiveMap: dt, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.4 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.1), dm); face.position.set(mx, my + 0.2, mz - 0.067); face.rotation.y = Math.PI; g.add(face);
  const back = new THREE.Mesh(face.geometry, dm); back.position.set(mx, my + 0.2, mz + 0.067); g.add(back);
  // הדגל של המונה: למטה — תפוס, למעלה — פנוי
  const fl = new THREE.Group(), F = maker(() => 1); fl.position.set(mx + 0.13, my + 0.24, mz); F.add(['c', 0.01, 0.2, 6], '#c5cacd', [0, 0.1, 0]).add(['b', 0.014, 0.1, 0.17], '#c8362a', [0, 0.21, 0.05]); fl.add(mesh(F)); g.add(fl);
  // מכסים שנפתחים: תא המטען ומכסה המנוע. סגורים — לא מצויר כלום
  const lid = (z0, len, w, y, sgn) => { const G = new THREE.Group(), hole = box(w - 0.04, 0.012, len - 0.04, mat('#0d0f10', { r: 1, m: 0 })), p = new THREE.Group(), m = box(w, 0.035, len, new THREE.MeshStandardMaterial({ color: DUSTY, roughness: 0.5, metalness: 0.2 })); hole.position.set(0, y, z0 + (sgn * len) / 2); p.position.set(0, y + 0.012, z0); m.position.set(0, 0.018, (sgn * len) / 2); m.userData.own = [m.material]; p.add(m); G.add(hole, p); G.visible = false; g.add(G); return { G, p, sgn, m }; };
  const trunk = lid(1.4, 0.84, 1.3, 1.045, 1), hood = lid(-1.02, 1.05, 1.36, 1.02, -1);
  const par = makeProp('oldparcel'); par.group.position.set(-0.1, 1.055, 1.84); par.group.scale.setScalar(1.25); g.add(par.group); par.group.visible = false;
  const bat = makeProp('carbattery'); bat.group.position.set(0.38, 1.03, -1.55); g.add(bat.group); bat.group.visible = false;
  grp.add(g);
  TX.vid = vid; TX.o = { g, signM, signTex, sg, dm, dt, face, fl, trunk, hood, par, bat }; TX.digits = null; TX.color = '';
  g.traverse((x) => { if (x.isMesh) x.castShadow = true; });
  if (!fxOn) { addFx(FX); fxOn = true; }
  taxiLook();
}
function undress() {
  if (TX.lid) { try { CTX.api('vehicles').setDoor(TX.vid, 'trunk', 0); } catch { /* */ } }
  TX.lid = 0;
  const o = TX.o; TX.o = null; TX.vid = null;
  if (!o) return;
  o.g.removeFromParent(); own(o.g)(); o.signTex.dispose(); o.signM.dispose(); o.sg.dispose(); o.dm.dispose(); o.dt.dispose(); o.face.geometry.dispose(); o.par.dispose(); o.bat.dispose();
}
const free = () => done() || flag('free'), clean = () => done() || flag('clean');
function taxiLook() {
  const o = TX.o; if (!o) return;
  const d = free() ? 'פנוי' : '3.80';
  if (d !== TX.digits) { TX.digits = d; const q = o.dt.image.getContext('2d'), w = 256, h = 120; q.fillStyle = '#101315'; q.fillRect(0, 0, w, h); text(q, d, w / 2, h / 2 + 4, 84, free() ? '#7dff9a' : '#ffb23e', 800, free() ? 'rtl' : 'ltr'); o.dt.needsUpdate = true; o.signM.emissiveIntensity = free() ? 0.95 : 0.05; }
  const c = clean() ? CLEAN : DUSTY;
  if (c !== TX.color && TX.polish == null) { TX.color = c; CTX.api('vehicles').setColor(TX.vid, c); o.trunk.m.material.color.set(c); o.hood.m.material.color.set(c); }
}
const _ca = new THREE.Color(), _cb = new THREE.Color();
function taxiFrame(dt) {
  const o = TX.o, V = CTX.api('vehicles'), grp = TX.vid && V.object3d(TX.vid);
  if (!o || !grp || o.g.parent !== grp) { undress(); removeFx(FX); fxOn = false; return; }
  const a = free() ? 0 : 1.75; o.fl.rotation.x += (a - o.fl.rotation.x) * Math.min(1, dt * 6);
  const real = V.trunkOf && V.trunkOf(TX.vid); // תא המטען של הרכב עצמו נפתח, והחבילה על הרצפה שלו
  if (real) { if (TX.lid !== TX.trunk) { TX.lid = TX.trunk; V.setDoor(TX.vid, 'trunk', ease(TX.trunk)); } o.par.group.position.set(-0.1, real.floor + 0.005, real.z1 - 0.35); }
  for (const [l, k, m] of real ? [[o.hood, TX.hood, -1.0]] : [[o.trunk, TX.trunk, 1.15], [o.hood, TX.hood, -1.0]]) { l.G.visible = k > 0.01; l.p.rotation.x = -ease(k) * m; }
  o.par.group.visible = TX.parcel && TX.trunk > 0.25; o.bat.group.visible = TX.battery && TX.hood > 0.1;
  if (TX.flat > 0.01) tiltModel(grp, 0.03 * TX.flat, -0.012 * TX.flat);
  if (TX.polish != null) { _ca.set(DUSTY).lerp(_cb.set(CLEAN), ease(TX.polish)); V.setColor(TX.vid, '#' + _ca.getHexString()); TX.color = ''; }
}
const taxiVid = () => { const V = CTX.api('vehicles'), l = V.list ? V.list() : []; let f = null; const pv = CTX.api('player').vehicle(); for (const v of l) if (v.type === TYPE) { if (v.id === pv || v.id === RUN.vid) return v.id; f = f || v.id; } return f; };
// מונית אחת בלבד: מי שנטש אותה וקיבל אחת קרובה — הישנה נעלמת
function onlyOne(vid) { const V = CTX.api('vehicles'), pv = CTX.api('player').vehicle(); RUN.vid = vid; for (const v of V.list()) if (v.type === TYPE && v.id !== vid && v.id !== pv) V.despawn(v.id); }
const taxi = (M, E) => E.vehicle(M.vehicles[ROLE]);
const carPt = (v, s, f, y = 0) => ({ x: v.x + Math.cos(v.heading) * s + fwdX(v.heading) * f, z: v.z + Math.sin(v.heading) * s + fwdZ(v.heading) * f, y: (Number.isFinite(v.y) ? v.y : 0) + y });

// ---------- האסם בעולם ----------
let spot = null, frameMe = {};
const setup = (o) => { const ctx = CTX; o.base = groundY(ctx, BARN.x, BARN.z + 4); o.y0 = 0; o.fy = (x, z) => groundY(ctx, BARN.x + x, BARN.z + z) - o.base; o.root.position.set(BARN.x, o.base, BARN.z); o.dk = -1; o.tk = -1; for (const s of SOLIDS) o.solid(boxOf(s, o.base)); };
const boxOf = (s, y) => ({ minX: BARN.x + s[0], maxX: BARN.x + s[1], minZ: BARN.z + s[2], maxZ: BARN.z + s[3], y0: y - 0.5, y1: y + s[4] });
const YARD = [-6.5, 6.5, -7, -0.9], ALL = [-4, 4.2, -7, 12.5], THREE_HENS = [[2.4, -2.6], [3.3, -2.9], [2.9, -1.9], [-0.1, 8.4]];
function barnLive(o, dt) {
  const act = RUN.step >= 0, open = done() || (flag('opened') && (act || true));
  // הדלתות
  const dk = RUN.doorK != null ? RUN.doorK : open ? 1 : 0;
  if (dk !== o.dk) {
    o.dk = dk; for (const d of o.doors) d.g.rotation.y = -d.s * ease(dk) * 2.93;
    const C = CTX.api('city'), want = dk > 0.9 ? 'open' : dk > 0.05 ? 'none' : 'shut';
    if (want !== o.doorState) { for (const b of o.doorCols || []) { C.removeSolid(b); const i = o.cols.indexOf(b); if (i >= 0) o.cols.splice(i, 1); } o.doorCols = (want === 'shut' ? DOOR_SHUT : want === 'open' ? DOOR_OPEN : []).map((s) => C.addSolid(boxOf(s, o.base))).filter(Boolean); o.cols.push(...o.doorCols); o.doorState = want; }
  }
  // הברזנט: מכוסה עד שמושכים; הסיפור הופסק — חוזר למקום; בסוף — איננו
  const bare = flag('bare') && act, tk = RUN.tarpK != null ? RUN.tarpK : bare ? 1 : 0;
  o.tarp.visible = !done() && !flag('free') && RUN.step < 3; if (o.tarp.visible && tk !== o.tk) { o.tk = tk; pullTarp(o.tarp, tk); }
  // התרנגולות
  const H = o.hens;
  if (done()) H.set(24, ALL); else if (!H.zone) { H.set(4, YARD, THREE_HENS); const h = H.list[3]; h.y = 1.62; h.t = 1e9; h.roost = true; }
  const h3 = H.list[3]; if (h3.roost && (tk > 0.02 || done())) { h3.roost = false; h3.t = 1; if (tk < 1 && !done()) h3.fly = 1.3; h3.y = 0; }
  const p = here({ api: CTX.api, pos: () => playerPos(), vehicle: () => null }), T = [[p.x - BARN.x, p.z - BARN.z, p.vid ? 3.4 : 1.5]], tv = TX.vid && CTX.api('vehicles').get(TX.vid);
  if (tv && Math.abs(tv.speed || 0) + (RUN.pushed ? 1 : 0) > 0.4) T.push([tv.x - BARN.x, tv.z - BARN.z, 3.2]);
  H.step(dt, T, dk < 0.9);
  if (o.sign) o.sign.visible = !(p.vid && Math.abs(p.x - BARN.x) < 5 && p.z - BARN.z > -3 && p.z - BARN.z < 16); // נכנסים ברכב: המצלמה עוברת דרך הפתח
  // האור: קרניים ביום, המנורה תמיד מעט
  const t = CTX.clock ? CTX.clock.tod : 12, day = clamp(Math.min(t - 5.5, 19.2 - t) / 1.5, 0.22, 1); o.beams.material.opacity = day;
}
function playerPos() { const P = CTX.api('player'); P.positionInto ? P.positionInto(frameMe) : Object.assign(frameMe, P.position()); frameMe.vid = P.vehicle ? P.vehicle() : null; return frameMe; }
export const WORLD = {
  init(ctx) {
    CTX = ctx;
    { const g = new THREE.PlaneGeometry(0.01, 0.01), w = new THREE.Mesh(g, beamMat()), R = ctx.api('render'); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); g.deleteAttribute('normal'); g.deleteAttribute('uv'); /* כמו הקרניים עצמן: התכונות הן חלק מהתוכנית */ w.name = 'barn-beams-warm'; w.visible = false; w.castShadow = false; w.userData.tcShadowSet = true; if (R && R.add) R.add(w); } // השיידר מתקמפל במסך הטעינה
    spot = createSpot(ctx, { key: 'barn', x: BARN.x, z: BARN.z, near: 360, far: 480, liveR: 110, parts: [(o) => { setup(o); parts[0](o); }, ...parts.slice(1)], live: barnLive });
  },
  tick() { spot.tick(); const v = taxiVid(); if (v) { dress(v); taxiLook(); } else if (TX.o) undress(); tidy(); },
  dispose() { if (spot) spot.dispose(); undress(); removeFx(FX); fxOn = false; },
};

// ---------- אלעזר (והאחרים): איפה עומדים ----------
// מי שהסיפור הביא נשאר עומד עד שמתרחקים; אחר כך הסימנים בעולם (world.js) מעמידים אותו במקום הקבוע שלו
const GUESTS = new Set();
function tidy() {
  if (RUN.step >= 0 || !GUESTS.size) return;
  const N = K.npcOf({ api: CTX.api }), p = playerPos(); if (!N) return;
  for (const id of GUESTS) { const g = N.get(id); if (!g) { GUESTS.delete(id); continue; } if ((g.rider && g.rider.vid === p.vid) || Math.hypot(g.x - p.x, g.z - p.z) < 45) continue; N.despawn(id); GUESTS.delete(id); }
}
function put(E, id, q) { // הולכים לשם; רחוק או תקוע — מופיעים שם
  const N = K.npcOf(E); if (!N || !q) return;
  const g = N.get(id); GUESTS.add(id);
  if (g && g.rider) { if (g.rider.phase === 'in') { N.unride(id); N.spawn(id, { x: q.x, z: q.z, heading: q.h }); } return; }
  if (!g) { const look = N.lookOf(id); if (look) N.spawn(id, { x: q.x, z: q.z, heading: q.h, look }); return; }
  const d = Math.hypot(g.x - q.x, g.z - q.z);
  if (d > 0.45 && d < 14) N.walkTo(id, q.x, q.z, 1.5); else if (d >= 14) N.spawn(id, { x: q.x, z: q.z, heading: q.h });
}

// ---------- השלב ----------
const W = (M, s, E, a, v = a && a.at, y) => { // נקודה של פעולה → עולם
  const t = a.car || (a.shot && a.shot.car && v !== a.at) ? taxi(M, E) : null;
  if (t) return carPt(t, v[0], v[1], y || 0);
  if (s.frame === 'barn') { const p = L2W(v[0], v[1]); return { ...p, y: groundY(E, p.x, p.z) + (y || 0) }; }
  return { x: v[0], z: v[1], y: groundY(E, v[0], v[1]) + (y || 0) };
};
function openActs(s, st) {
  const A = s.acts, out = [];
  for (let i = 0; i < A.length; i++) { if (st.done.has(i) || !condOk(A[i].if)) continue; if (!out.length) { out.push(i); if (!A[i].group) break; continue; } if (A[i].group !== A[out[0]].group) break; out.push(i); }
  return out;
}
const label = (s, a) => a.text || s.hint;
const cam = (E, f, l, fov) => { const P = K.player(E); if (P && P.cameraCut) P.cameraCut({ x: f.x, y: f.y, z: f.z, lx: l.x, ly: l.y, lz: l.z, duration: 90, then: 'back', fov: fov || 48 }); };
const camOff = (E) => { const P = K.player(E); if (P && P.cameraCut) P.cameraCut(null); };
const shotOf = (M, s, E, a, q) => { const at = (v) => (q.car ? carPt(taxi(M, E), v[0], v[2], v[1]) : W(M, s, E, { }, [v[0], v[2]], v[1])); return [at(q.from), at(q.look), q.fov]; };

function begin(M, s, st, E, i) {
  const a = s.acts[i];
  st.run = { i, a, t: 0, k: 0, tap: 0, talk: false, st: 'work' };
  K.lock(E, true); K.setMark(st.c, null);
  const f = a.face ? W(M, s, E, a, a.face) : a.car ? carPt(taxi(M, E), 0, a.car[1]) : null;
  if (f && !a.auto) K.faceTo(E, f);
  if (a.shot) cam(E, ...shotOf(M, s, E, a, a.shot));
  if (a.pose) K.setPose(E, a.pose, { prop: null });
  if (a.fx && FXS[a.fx] && FXS[a.fx].start) FXS[a.fx].start(M, s, st, E, a);
  if (!a.sec && !a.taps) st.run.st = 'after';
  if (a.taps) { st.run.tap = 1; E.play(a.sfx || 'clank'); } else if (a.sfx) E.play(a.sfx);
  M.dirty = true;
}
function after(M, s, st, E) {
  const r = st.run, a = r.a;
  K.showBar(null); r.st = 'talk'; K.setPose(E, null, { prop: null });
  if (a.fx && FXS[a.fx]) { FXS[a.fx].step && FXS[a.fx].step(M, s, st, E, a, 1); FXS[a.fx].end && FXS[a.fx].end(M, s, st, E, a); }
  if (a.flag) E.setFlag(`${S}.${a.flag}`, true);
  if (a.els) for (const q of a.els) put(E, q.char, { ...W(M, s, E, {}, q.at), h: q.at[2] || 0 });
  E.emit('mission:action', { id: M.id, step: s.id, action: a.fx || a.id });
  const L = (a.lines || []).filter((l) => condOk(l.if));
  if (!L.length) { end(M, s, st, E); return; }
  r.talk = true; r.who = null;
  if (a.talkShot) cam(E, ...shotOf(M, s, E, a, a.talkShot));
  E.say(M, { kind: 'scene', lines: L }, () => { r.talk = false; });
}
function end(M, s, st, E) {
  const r = st.run; if (!r) return;
  st.done.add(r.i); st.run = null; hush(E); E.lockMark(false);
  K.lock(E, false); camOff(E); const P = K.player(E); if (P.guide) P.guide(null);
  M.dirty = true; stage(M, s, st, E);
}
const hush = (E) => { const N = K.npcOf(E); if (N) for (const id of [EL, AR, 'ss_avram', 'ss_ovadia']) if (N.get(id)) N.talk(id, false); };
// מי שמדבר — המצלמה מעל הכתף של מי שמקשיב. בתוך האסם המצלמה לא יוצאת מהקיר
function talkCam(M, s, st, E) {
  const r = st.run, c = E.speaking(), who = c ? c.char : null, N = K.npcOf(E), p = here(E);
  if (!who || c.id === r.lid || !N) return;
  r.lid = c.id; r.side = -(r.side || -1);
  for (const id of [EL, AR, 'ss_avram', 'ss_ovadia']) { const g = N.get(id); if (!g) continue; N.talk(id, id === who); if (!g.rider) N.lookAt(id, p.x, p.y + 1.6, p.z); }
  let g = who === 'yosef' ? r.other && N.get(r.other) : N.get(who);
  if (who !== 'yosef') r.other = who;
  if (!g) { let bd = 9; for (const id of [EL, AR]) { const q = N.get(id), d = q ? Math.hypot(q.x - p.x, q.z - p.z) : 99; if (d < bd) { bd = d; g = q; } } }
  const line = r.a.lines.find((l) => l.id === c.id) || {};
  if (line.phone != null) phone(E, who, line.phone);
  if (line.gesture && g && who !== 'yosef') N.gesture(who, line.gesture, 3);
  if (line.shot) { cam(E, ...shotOf(M, s, E, r.a, line.shot)); return; }
  if (r.a.talkShot || !g || !Number.isFinite(g.x)) return;
  const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz);
  if (d < 0.6 || d > 14) return;
  const ux = dx / d, uz = dz / d, sx = -uz * r.side, sz = ux * r.side;
  if (d < 6 && !g.rider) K.faceTo(E, g);
  // המצלמה עד 2.3 מ' מהפנים של מי שמדבר, בצד — ככה אף אחד (ואף עמוד) לא נכנס באמצע
  let f, l;
  if (who === 'yosef') { f = { x: p.x + ux * Math.min(2.1, d + 0.4) + sx * 0.8, z: p.z + uz * Math.min(2.1, d + 0.4) + sz * 0.8, y: p.y + 1.62 }; l = { x: p.x, y: p.y + 1.45, z: p.z }; } else { const k = Math.min(2.3, d + 0.45); f = { x: g.x - ux * k + sx * 0.7, z: g.z - uz * k + sz * 0.7, y: g.y + 1.7 }; l = { x: g.x, y: g.y + 1.42, z: g.z }; }
  if (inBarn(p, 0.1)) { f.x = clamp(f.x, BARN.x - 4.9, BARN.x + 4.9); f.z = clamp(f.z, BARN.z + 0.5, BARN.z + BARN.d - 0.6); }
  cam(E, f, l, 44);
}
let PHONE = null;
function phone(E, id, on) { const N = K.npcOf(E); if (!N || !N.get(id)) return; if (on) { if (!PHONE) { const g = new THREE.Group(), M = maker(() => 1); M.add(['b', 0.022, 0.15, 0.075], '#15181b', [0, 0, 0]).add(['b', 0.003, 0.13, 0.065], '#4f7f9c', [-0.012, 0, 0]); g.add(mesh(M)); PHONE = g; } PHONE.position.set(-0.03, -0.03, 0); if (TOY.who === id) { N.hold(id, null); TOY.who = null; TOY.p.group.removeFromParent(); } N.hold(id, PHONE); } else { N.hold(id, null); } }
// מה עומד איפה לפני הפעולה הבאה
function stage(M, s, st, E) {
  const w = openActs(s, st); if (!w.length) return;
  const a = s.acts[w[0]];
  if (a.el) put(E, EL, { ...W(M, s, E, a.elCar ? { car: 1 } : {}, a.el), h: a.elCar ? wrap(taxi(M, E).heading + (a.el[2] || 0)) : a.el[2] || 0 });
  if (a.ar) put(E, AR, { ...W(M, s, E, {}, a.ar), h: a.ar[2] || 0 });
}
function needTaxi(M, s, E) {
  const had = taxi(M, E), vid = E.ensureRole(M, ROLE, PARK), V = E.api('vehicles');
  if (vid && (!had || s.taxi === 'in') && s.frame === 'barn') V.teleport(vid, PARK);
  if (vid) dress(vid);
}

// אלעזר במושב הנהג בזמן שדוחפים (כמו שוקי בקופה שלו, ch2_m06.js)
function atWheel(E, N, vid) {
  const V = E.api('vehicles'); let last = { x: PARK.x, z: PARK.z, heading: 0, state: 'sit' };
  N.follow(EL, () => { const v = V.get(vid), q = v && V.seat(vid, 'driver'); if (!q) return last; const s = Math.sin(v.heading), c = Math.cos(v.heading), eye = q.eye ? q.eye.y : q.y + 1.05; last = { x: v.x + q.x * c - q.z * s, z: v.z + q.x * s + q.z * c, y: (Number.isFinite(v.y) ? v.y : 0) + Math.max(0.02, eye - 0.04 - 1.231), heading: v.heading, state: 'sit' }; return last; });
}
// התנועה עצמה של כל פעולה: start · step(k: 0..1) · tap · end
const FXS = {
  doors: { step(M, s, st, E, a, k) { RUN.doorK = k; }, end() { RUN.doorK = null; }, start(M, s, st, E) { E.play('clank'); } },
  tarp: { start(M, s, st, E) { RUN.tarpK = 0; needTaxi(M, s, E); E.play('whoosh'); }, step(M, s, st, E, a, k) { RUN.tarpK = k; }, end() { RUN.tarpK = null; } },
  trunk: { start() { TX.parcel = true; }, step(M, s, st, E, a, k) { TX.trunk = k; } },
  take: { start(M, s, st, E) { K.setPose(E, 'reach', { prop: null }); }, end(M, s, st, E) { TX.parcel = false; TX.trunk = 0; giveParcel(st, E); } },
  unwrap: {
    start(M, s, st, E) { dropParcel(st, E); const p = L2W(-4.55, 4.95); st.par = K.spawnProp(st.c, 'oldparcel', {}, { ...p, y: groundY(E, p.x, p.z) + 0.97, h: Math.PI / 2 }); st.par.group.scale.setScalar(1.25); },
    step(M, s, st, E, a, k) { if (st.par) st.par.open(ease(k)); }, end(M, s, st, E) { E.play('pickup'); },
  },
  battake: { end(M, s, st, E) { const p = K.spawnProp(st.c, 'carbattery', {}); p.P = { kind: 'carbattery' }; st.hand = p; K.setPose(E, 'carry', { prop: p.group }); E.play('pickup'); } },
  battery: { start(M, s, st, E) { dropParcel(st, E); K.setPose(E, 'work', { prop: null }); TX.battery = false; }, step(M, s, st, E, a, k) { TX.hood = clamp(k * 3, 0, 1); TX.battery = k > 0.5; }, end() { TX.hood = 0; } },
  pump: {
    start(M, s, st, E) { const v = taxi(M, E), p = carPt(v, 1.45, 1.75); TX.flat = 1; st.pump = K.spawnProp(st.c, 'footpump', {}, { ...p, h: v.heading + Math.PI / 2 }); K.setPose(E, 'plug', { prop: null }); },
    step(M, s, st, E, a, k) { TX.flat = 1 - k; if (st.pump) st.pump.open(Math.abs(Math.sin(k * Math.PI * a.taps))); }, tap(M, s, st, E) { E.play('blowoff'); }, end(M, s, st) { TX.flat = 0; if (st.pump) { K.dropProp(st.c, st.pump); st.pump = null; } },
  },
  push: {
    start(M, s, st, E) {
      const V = E.api('vehicles'), N = K.npcOf(E);
      for (const v of V.list()) if (v.id !== M.vehicles[ROLE] && Math.abs(v.x - BARN.x) < 4 && v.z < BARN.z + 2 && v.z > BARN.z - 13) V.teleport(v.id, { x: BARN.x + 8.5, z: BARN.z - 5, heading: 0 });
if (N && N.get(EL)) atWheel(E, N, M.vehicles[ROLE]);
      RUN.pushed = true;
    },
    step(M, s, st, E, a, k) {
      const e = k, turn = clamp((e - 0.62) / 0.38, 0, 1), z = PARK.z + (OUT.z - PARK.z) * e, x = PARK.x + (OUT.x - PARK.x) * turn * turn, h = OUT.heading * ease(turn), V = E.api('vehicles'), vid = M.vehicles[ROLE];
      V.teleport(vid, { x, z, heading: h });
      const b = carPt({ x, z, heading: h }, 0, -2.78), P = K.player(E), p = E.pos();
      if (P.walkTo) P.walkTo(b.x, b.z, D(p, b) > 0.9); else P.teleport(b.x, b.z, h);
      const side = k < 0.5 ? { x: BARN.x + 3.3, z: BARN.z + 4.2 } : { x: BARN.x + 6.4, z: BARN.z - 11.5 };
      if (st.pushSide !== (k < 0.5)) { st.pushSide = k < 0.5; } cam(E, { ...side, y: groundY(E, side.x, side.z) + (k < 0.5 ? 1.9 : 2.0) }, { x: x, y: groundY(E, x, z) + 0.9, z: z + 0.6 }, 56);
      K.setPose(E, 'connect', { prop: null });
      if (k > 0.72 && !st.fire) { st.fire = true; E.play('pop'); V.setSteam(vid, true); }
      if (k > 0.86 && st.fire === true) { st.fire = 2; E.play('pop'); E.play('blowoff'); }
    },
    tap(M, s, st, E) { E.play('step'); },
    end(M, s, st, E) { RUN.pushed = false; const V = E.api('vehicles'), vid = M.vehicles[ROLE], N = K.npcOf(E), q = carPt(E.vehicle(vid), 1.75, 0.2); V.teleport(vid, OUT); V.setSteam(vid, false); E.play('nitroOn'); if (N && N.get(EL)) { N.follow(EL, null); N.spawn(EL, { x: q.x, z: q.z, heading: OUT.heading + Math.PI / 2 }); } if (M.touched) M.touched.add(vid); },
  },
  // החבילה עוברת מאלעזר לאריה
  hand: {
    start(M, s, st, E) { const N = K.npcOf(E); toyTo(E, EL); if (N) N.gesture(EL, 'give', 1.8); }, step(M, s, st, E, a, k) { if (k > 0.5 && TOY.who !== AR) { toyTo(E, AR); const N = K.npcOf(E); if (N) N.gesture(AR, 'take', 1.6); E.play('pickup'); } }, end(M, s, st, E) { toyTo(E, AR); },
  },
  // אריה מותח את הקפיץ, מניח על האבנים — והיא נוסעת
  toy: {
    start(M, s, st, E) { const N = K.npcOf(E); if (N) N.gesture(AR, 'work', 2.2); st.clk = 0; },
    step(M, s, st, E, a, k, dt) {
      const N = K.npcOf(E), g = N && N.get(AR); if (!g) return;
      if (k < 0.3) { if ((st.clk -= dt || 0) <= 0) { st.clk = 0.28; E.play('clockTick'); } if (TOY.p) TOY.p.spin(k * 40); return; }
      if (k < 0.4) { if (!st.low) { st.low = true; N.gesture(AR, 'lift', 1.3); } return; }
      const u = (k - 0.4) / 0.6, C = { x: g.x + fwdX(g.heading) * 1.9, z: g.z + fwdZ(g.heading) * 1.9 }, r = 1.15, an = -g.heading + Math.PI / 2 + Math.PI + u * Math.PI * 2.05;
      const x = C.x + Math.cos(an) * r, z = C.z + Math.sin(an) * r; toyAt(E, x, z, an + Math.PI); if (TOY.p) TOY.p.spin(-u * 30);
      N.lookAt(AR, x, groundY(E, x, z), z); if (N.get(EL)) N.lookAt(EL, x, groundY(E, x, z), z);
      const f = { x: C.x + Math.cos(an + 0.9) * 2.5, z: C.z + Math.sin(an + 0.9) * 2.5 }; cam(E, { ...f, y: groundY(E, f.x, f.z) + 0.42 }, { x, y: groundY(E, x, z) + 0.35, z }, 52);
      if ((st.clk -= dt || 0) <= 0) { st.clk = 0.16; E.play('clockTick'); }
    },
  },
  meter: { start(M, s, st, E) { E.play('clank'); }, end(M, s, st, E) { E.setFlag(S + '.free', true); taxiLook(); E.play('ding'); } },
  polish: { step(M, s, st, E, a, k) { TX.polish = k; }, end(M, s, st, E) { TX.polish = null; E.setFlag(S + '.clean', true); taxiLook(); E.play('notify'); } },
};
// הצעצוע: ביד של מישהו או על האבנים (אובייקט אחד לכל הסיפור)
const TOY = { p: null, who: null };
function toyMake(E) { if (!TOY.p) TOY.p = makeProp('tintaxi'); return TOY.p; }
function toyTo(E, id) { const N = K.npcOf(E), p = toyMake(E); if (TOY.who && TOY.who !== id && N && N.get(TOY.who)) N.hold(TOY.who, null); p.group.removeFromParent(); TOY.who = null; if (N && N.get(id)) { p.group.position.set(-0.05, -0.02, 0); p.group.rotation.set(0, 0, Math.PI / 2); p.group.scale.setScalar(1); if (N.hold(id, p.group)) TOY.who = id; } }
function toyAt(E, x, z, h) { const N = K.npcOf(E), p = toyMake(E); if (TOY.who) { if (N && N.get(TOY.who)) N.hold(TOY.who, null); TOY.who = null; } if (!p.group.parent) E.api('render').add(p.group); p.group.scale.setScalar(1.3); p.group.position.set(x, groundY(E, x, z) + 0.01, z); p.group.rotation.set(0, -h, 0); }
function toyEnd(E) { const N = K.npcOf(E); if (!TOY.p) return; if (TOY.who && N && N.get(TOY.who)) N.hold(TOY.who, null); TOY.p.group.removeFromParent(); TOY.p.dispose(); TOY.p = null; TOY.who = null; }
// החבילה ביד של יוסף
function giveParcel(st, E) { const p = K.spawnProp(st.c, 'oldparcel', {}); p.P = { kind: 'oldparcel' }; st.hand = p; K.setPose(E, 'carry', { prop: p.group }); }
function dropParcel(st, E) { if (!st.hand) return; K.setPose(E, null, { prop: null }); K.dropProp(st.c, st.hand); st.hand = null; }

const stepNo = (M) => M.index;
// המונית נולדת רק כשמושכים את הברזנט (קודם היא הייתה בולטת מתחתיו)
const due = (s) => !!s.taxi && (s.frame !== 'barn' || flag('bare') || RUN.tarpK != null);
const HB = {
    wantsInteract: () => true,
    enter(M, s, st, E) {
      st.done = new Set(); st.run = null; st.c = K.rt(E); RUN.step = stepNo(M);
      if (s.park) { // המונית זזה בדיוק למקום שנבחר, בהחשכה קצרה
        const o = parkOf(M), p = o && o.at, vid = E.ensureRole(M, ROLE, p), V = E.api('vehicles'), P = E.api('player');
        if (vid && p) { E.api('ui').fade(true, 250); if (E.pos().vid) P.exit(true); V.teleport(vid, { x: p.x, z: p.z, heading: p.h }); if (V.repair) V.repair(vid); dress(vid); const b = carPt({ x: p.x, z: p.z, heading: p.h }, -2.0, 0.6); P.teleport(b.x, b.z, p.h + Math.PI / 2); const N = K.npcOf(E), q = carPt({ x: p.x, z: p.z, heading: p.h }, -2.2, -1.1); if (N) { if (N.riding && N.riding(EL)) N.unride(EL); N.spawn(EL, { x: q.x, z: q.z, heading: p.h + Math.PI / 2, look: N.lookOf(EL) }); } E.api('ui').fade(false, 700); }
      } else {
        if (s.frame === 'barn' && M.index > 0) for (const f of ['opened', 'bare']) if (!flag(f)) E.setFlag(`${S}.${f}`, true);
        if (due(s)) needTaxi(M, s, E);
      }
      if (s.taxi === 'in') TX.flat = s.flat ? 1 : 0;
      Object.defineProperty(st, 'req', { configurable: true, enumerable: false, get: () => { if (st.run) return null; const q = HB.point(M, s, st, E); return q ? K.trip(E, st, q) : null; } });
      stage(M, s, st, E); M.dirty = true;
    },
    point(M, s, st, E) { const w = openActs(s, st); if (!w.length) return null; const p = here(E); let b = null, bd = 1e9; for (const i of w) { const a = s.acts[i]; if ((a.car || a.elCar) && !taxi(M, E)) continue; const q = W(M, s, E, a, a.at || a.car), d = D(p, q); if (d < bd) { bd = d; b = { ...q, i, a, d, label: s.name || 'האסם' }; } } return b; },
    tick(M, s, st, E, dt) {
      if (due(s) && !taxi(M, E)) { needTaxi(M, s, E); return null; }
      if (s.taxi === 'in' && E.pos().vid && E.pos().vid === M.vehicles[ROLE]) { E.api('player').exit(true); E.notify('היא עוד לא נוסעת'); }
      const r = st.run;
      if (!r) {
        const q = HB.point(M, s, st, E); if (!q) return st.done.size || !s.acts.length ? 'done' : null;
        if (q.a.auto) { if (!E.busy(M) && (st.wait = (st.wait || 0) + dt) > (q.a.wait || 0.4)) { st.wait = 0; begin(M, s, st, E, q.i); } return null; }
        const near = q.d < (q.a.r || 1.5); if (near !== st.near || q.i !== st.nearI) { st.near = near; st.nearI = q.i; M.dirty = true; }
        K.setMark(st.c, q.x, q.z, q.a.top || 1.2, true, q.y); return null;
      }
      E.lockMark();
      const a = r.a, X = FXS[a.fx];
      if (r.st === 'work') {
        r.t += dt;
        if (a.taps) { const goal = r.tap / a.taps; r.k = Math.min(goal, r.k + dt / (a.sec || 4)); K.showBar({ label: a.doing || a.text, k: r.k, hint: r.k >= goal - 1e-6 && r.tap < a.taps ? `${KEY()} — שוב!` : '' }); } else { r.k = Math.min(1, r.t / a.sec); K.showBar({ label: a.doing || a.text, k: r.k, hint: '' }); }
        if (X && X.step) X.step(M, s, st, E, a, r.k, dt);
        if (r.k >= 1) after(M, s, st, E);
      } else if (r.st === 'after') after(M, s, st, E);
      else if (r.talk) { talkCam(M, s, st, E); r.lt = E.busy(M) ? 0 : (r.lt || 0) + dt; if (r.lt > 3) r.talk = false; } else end(M, s, st, E);
      return null;
    },
    interact(M, s, st, E) {
      const r = st.run;
      if (r) { if (r.st === 'work' && r.a.taps && r.tap < r.a.taps && r.k >= r.tap / r.a.taps - 0.12) { r.tap++; const X = FXS[r.a.fx]; if (X.tap) X.tap(M, s, st, E); return true; } return false; }
      const q = HB.point(M, s, st, E); if (!q || q.a.auto || q.d >= (q.a.r || 1.5) + 0.4 || E.pos().vid) return false;
      begin(M, s, st, E, q.i); return true;
    },
    objective(M, s, st, E) { const r = st.run; if (r) return r.a.hint || r.a.text || s.hint; const q = HB.point(M, s, st, E); if (!q) return s.hint; if (st.trip) return s.go || s.hint; return q.d < (q.a.r || 1.5) && !q.a.auto ? `${KEY()} — ${q.a.text}` : q.a.hint || q.a.text || s.hint; },
    target(M, s, st, E) { if (st.run) return null; const q = HB.point(M, s, st, E); if (!q) return null; return st.trip ? K.tripTarget(E, st, q, q.label) : { x: q.x, z: q.z, radius: 1.4, label: q.a.text || '' }; },
    // דילוג על השורות (החזקת F, והבדיקות)
    skip(M, s, st, E) { const r = st.run; if (r && r.st === 'work' && r.a.taps) return HB.interact(M, s, st, E); if (!r || r.st !== 'talk' || !r.talk) return false; E.hush(M); r.talk = false; return true; },
    save: (st) => ({ done: [...st.done] }),
    restore(M, s, st, E, d) { const A = (d && d.done) || []; if (s.acts.some((a, i) => A.includes(i) && a.solo)) return; st.done = new Set(A); stage(M, s, st, E); },
    repair(M, s, st, E) { if (st.run && st.run.st === 'talk') st.run.talk = false; else if (st.run) end(M, s, st, E); return true; },
    exit(M, s, st, E) {
      if (RUN.pushed) { const N = K.npcOf(E); if (N) N.follow(EL, null); }
      if (st.run) { K.lock(E, false); camOff(E); K.setPose(E, null, { prop: null }); K.showBar(null); st.run = null; }
      dropParcel(st, E); for (const k of ['pump', 'par']) if (st[k]) { K.dropProp(st.c, st[k]); st[k] = null; }
      Object.assign(TX, { trunk: 0, hood: 0, flat: 0, battery: false, parcel: false, polish: null }); Object.assign(RUN, { step: -1, tarpK: null, doorK: null, pushed: false });
      hush(E); if (K.cur()) K.setMark(K.cur(), null); if (s.toyEnd !== false && s.frame !== 'barn') toyEnd(E);
    },
};
export const HANDLERS = { ss_barn: HB };
const parkOf = (M) => { const c = M.def.steps.find((x) => x.type === 'choice'), v = condOk(`${S}.home=road`) ? 'road' : condOk(`${S}.home=square`) ? 'square' : 'barn'; return c.options.find((o) => o.id === v); };

// ---------- הנסיעה: אלעזר לידך, המונית משתעלת, ופעם אחת נכבית באמצע ----------
function ride(M, st, E, dt) {
  GUESTS.add(EL);
  const N = K.npcOf(E), vid = M.vehicles[ROLE]; if (!N || !vid) return;
  if (RUN.vid !== vid) onlyOne(vid);
  const far = () => { const g = N.get(EL), v = E.vehicle(vid); return !g || !v || D(g, v) > 22; };
  if (!N.get(EL)) { const p = E.pos(); N.spawn(EL, { x: p.x + 1.5, z: p.z, heading: 0, look: N.lookOf(EL) }); }
  const r = N.riding(EL);
  if (!r || r.vid !== vid) { N.board(EL, { vid, seat: ['front', 'rearR', 'rearL'], instant: (st.rideT || 0) > 1 || far() }); st.rideT = 2; } else if (r.phase !== 'in') { if (far()) st.rideT = 10; st.rideT = (st.rideT || 0) + dt; if (st.rideT > 9) { N.board(EL, { vid, seat: ['front', 'rearR'], instant: true }); st.rideT = 2; } }
}
function cough(M, s, st, E, dt, hard) {
  const V = E.api('vehicles'), vid = M.vehicles[ROLE], v = V.get(vid), p = E.pos(); if (!v || p.vid !== vid) return;
  st.cg = (st.cg ?? 9) - dt;
  if (st.puff > 0 && (st.puff -= dt) <= 0) V.setSteam(vid, false);
  if (st.cg <= 0 && p.kmh > 14) { st.cg = 13 + (st.cn = ((st.cn || 0) * 7 + 5) % 11); st.jerk = 0.5; st.puff = 1.6; V.setSteam(vid, true); E.play('pop'); if (hard && !st.quip) { st.quip = true; const q = s.coughs && s.coughs[0]; if (q) E.react(M, q); } }
  if (st.jerk > 0) { st.jerk -= dt; const a = Math.sin(st.jerk * 40) > 0 ? 0.09 : 0.02; V.push(vid, -fwdX(v.heading) * a, -fwdZ(v.heading) * a); if (st.jerk < 0.25 && !st.j2) { st.j2 = true; E.play('pop'); } } else st.j2 = false;
}
const drive1 = {
  enter(M, s, st, E) { RUN.step = stepNo(M); const vid = E.ensureRole(M, ROLE, OUT); if (vid) dress(vid); st.waiter = 0; if (E.vehicle(vid) && D(E.vehicle(vid), here(E)) < 30) ride(M, st, E, 0); toyTo(E, EL); },
  tick(M, s, st, E, dt) {
    ride(M, st, E, dt); if (!TOY.who) toyTo(E, EL);
    const p = E.pos(), vid = M.vehicles[ROLE], V = E.api('vehicles'), v = V.get(vid), d = st.tg ? D(p, st.tg) : 1e9; if (!v || p.vid !== vid) return null;
    if (st.d0 == null) st.d0 = d;
    // האיש שמחכה למונית
    if (s.waiter && !st.waiter && D(p, s.waiter) < 150) { st.waiter = 1; const N = K.npcOf(E), q = K.sidewalkNear(E, { ...s.waiter, approx: true }); if (N && q && !N.get('ss_ovadia')) { GUESTS.add('ss_ovadia'); N.spawn('ss_ovadia', { x: q.x, z: q.z, heading: q.h, look: N.lookOf('ss_ovadia') }); st.wq = q; } }
    if (st.waiter === 1 && st.wq && D(p, st.wq) < 60) { st.waiter = 2; const N = K.npcOf(E); N.wave('ss_ovadia', true); }
    if (st.waiter === 2 && st.wq) { const N = K.npcOf(E); if (N.get('ss_ovadia')) N.lookAt('ss_ovadia', p.x, null, p.z); }
    // נכבית
    if (!st.stall && d < st.d0 * 0.62 && p.kmh > 12) { st.stall = 1; st.sT = 0; E.play('blowoff'); V.setSteam(vid, true); if (s.stallSay) E.say(M, { kind: 'scene', lines: s.stallSay }); M.dirty = true; }
    if (st.stall === 1) {
      st.sT += dt; E.lockMark(); if (!st.locked) { st.locked = true; K.lock(E, true); }
      const sp = Number(v.speed) || 0, k = Math.min(0.16, Math.abs(sp) * 0.06) * Math.sign(sp); V.push(vid, -fwdX(v.heading) * k, -fwdZ(v.heading) * k);
      if (st.sT > 16) fixStall(M, s, st, E);
      return null;
    }
    cough(M, s, st, E, dt, true);
    return null;
  },
  interact(M, s, st, E) { if (st.stall !== 1 || st.sT < 0.8) return false; fixStall(M, s, st, E); return true; },
  objective(M, s, st) { return st.stall === 1 ? `${KEY()} — לדפוק על לוח השעונים` : null; },
  exit(M, s, st, E) { if (st.locked) K.lock(E, false); const V = E.api('vehicles'); if (M.vehicles[ROLE]) V.setSteam(M.vehicles[ROLE], false); const N = K.npcOf(E); if (N && N.get('ss_ovadia')) N.wave('ss_ovadia', false); RUN.step = -1; },
};
function fixStall(M, s, st, E) { E.lockMark(false); st.stall = 2; st.locked = false; K.lock(E, false); E.play('clank'); E.play('pop'); E.play('nitroOn'); E.api('vehicles').setSteam(M.vehicles[ROLE], false); if (s.fixSay) E.say(M, { kind: 'scene', lines: s.fixSay }); M.dirty = true; }

// ---------- ההחלטה: איפה מחנים אותה ----------
const PAD_R = 4.6;
const park = {
  enter(M, s, st, E) {
    RUN.step = stepNo(M); st.pads = [];
    for (const o of st.opts) { const g = padMesh(E, 'barn-pad', 2.6, 5.4); g.position.set(o.at.x, groundY(E, o.at.x, o.at.z) + 0.05, o.at.z); g.rotation.y = -o.at.h; g.visible = true; st.pads.push(g); }
    const p = E.pos(); for (const o of st.opts) o.d0 = Math.max(60, D(p, o.pt)); if (RUN) ride(M, st, E, 0);
  },
  tick(M, s, st, E, dt) {
    if (st.picked) return null;
    ride(M, st, E, dt); cough(M, s, st, E, dt, false);
    const p = E.pos(), on = p.vid && p.vid === M.vehicles[ROLE] ? st.opts.find((o) => D(p, o.pt) < PAD_R && p.kmh < 7) : null;
    if ((on || null) !== (st.on || null)) { st.on = on || null; M.dirty = true; }
    return null;
  },
  interact(M, s, st, E) { return st.on && !st.picked ? CHOICE.choice.manual(M, s, st, E, 'choose', st.on.id) : false; },
  objective(M, s, st, E) { if (st.picked) return null; if (st.on) return `${KEY()} — ${st.on.label}`; const p = E.pos(), n = st.opts.find((o) => D(p, o.pt) < 40); return n ? `חנה על הסימון הצהוב: ${n.short}` : null; },
  // המסלול במפה: אל המקום שהשחקן באמת מתקרב אליו
  target(M, s, st, E) { if (st.picked) return false; const p = E.pos(); let b = null, bk = 9; for (const o of st.opts) { const k = D(p, o.pt) / o.d0 - (o === st.aim ? 0.06 : 0); if (k < bk) { bk = k; b = o; } } st.aim = b; return { x: b.pt.x, z: b.pt.z, radius: 4, label: b.short }; },
  exit(M, s, st, E) { for (const g of st.pads || []) g.userData.dispose(); if (M.vehicles[ROLE]) E.api('vehicles').setSteam(M.vehicles[ROLE], false); RUN.step = -1; },
};
export const HOOKS = { [S + '.s4']: drive1, [S + '.s6']: park };

// ---------- הסימנים שנשארים ----------
registerMark('barn_taxi', {
  on(E, w, pt) {
    const V = E.api('vehicles'), pv = E.api('player').vehicle();
    let vid = taxiVid();
    if (vid && vid === pv) return { vid, mine: false }; // השחקן יושב בה — לא נוגעים
    if (vid) { const v = V.get(vid); if (Math.hypot(v.x - pt.x, v.z - pt.z) > 0.4) V.teleport(vid, { x: pt.x, z: pt.z, heading: pt.h }); if (V.repair) V.repair(vid); } else vid = V.spawn(TYPE, { x: pt.x, z: pt.z, heading: pt.h }, { driver: 'none', color: CLEAN });
    if (vid) dress(vid);
    return { vid, mine: true };
  },
  // לקחו אותה לסיבוב — כשהשחקן יורד ממנה רחוק מכאן, היא חוזרת הביתה
  tick(E, w, h) { const V = E.api('vehicles'); if (h.vid && !V.get(h.vid)) h.vid = null; if (!h.vid) { const o = V.spawn(TYPE, { x: w.at.x, z: w.at.z, heading: w.at.h }, { driver: 'none', color: CLEAN }); if (o) { h.vid = o; h.mine = true; dress(o); } } },
  off(E, w, h) { if (h.vid && E.api('player').vehicle() !== h.vid && E.api('vehicles').get(h.vid)) E.api('vehicles').despawn(h.vid); },
});
registerMark('barn_rope', {
  on(E, w, pt) {
    const M = maker(() => 1), hx = 1.75, hz = 3.0, g = new THREE.Group(), P = [];
    for (const [x, z] of [[-hx, -hz], [0, -hz], [hx, -hz], [hx, 0], [hx, hz], [0, hz], [-hx, hz], [-hx, 0]]) { P.push([x, z]); M.add(['c', 0.17, 0.03, 14], '#b98f3c', [x, 0.015, z]).add(['c', 0.03, 0.9, 10], '#d9b865', [x, 0.46, z]).add(['s', 0.055, 0.055, 0.055], '#e6c878', [x, 0.94, z]); }
    for (let i = 0; i < 8; i++) { const a = P[i], b = P[(i + 1) % 8]; for (let k = 0; k < 7; k++) { const u = (k + 0.5) / 7, L = Math.hypot(b[0] - a[0], b[1] - a[1]) / 7; M.add(['b', L * 1.06, 0.035, 0.035], '#a3261d', [a[0] + (b[0] - a[0]) * u, 0.84 - 0.2 * 4 * u * (1 - u), a[1] + (b[1] - a[1]) * u], [0, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0]); } }
    M.add(['b', 3.3, 0.05, 5.8], '#7d2f28', [0, 0.012, 0]);
    const m = mesh(M); m.receiveShadow = true; g.add(m); g.position.set(pt.x, groundY(E, pt.x, pt.z) + 0.01, pt.z); E.api('render').add(g);
    const C = E.api('city'), y = g.position.y, cols = [[-hx, hx, -hz - 0.05, -hz + 0.05], [-hx, hx, hz - 0.05, hz + 0.05], [-hx - 0.05, -hx + 0.05, -hz, hz], [hx - 0.05, hx + 0.05, -hz, hz]].map((q) => C.addSolid({ minX: pt.x + q[0], maxX: pt.x + q[1], minZ: pt.z + q[2], maxZ: pt.z + q[3], y0: y - 0.3, y1: y + 0.95 }));
    return { g, cols };
  },
  off(E, w, h) { if (!h.g) return; const C = E.api('city'); for (const c of h.cols) if (c) C.removeSolid(c); E.api('render').remove(h.g); own(h.g)(); },
});
