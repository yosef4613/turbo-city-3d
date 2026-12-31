// m39 "דואר מהשמיים" (פרק 8, מכונה 136): תשעה ארגזים, מצנחים, ורוח שרואים בעשן של הארובות.
//   m39_load — שני ארגזים ביד, והשאר על המסוע · m39_up — ההמראה · m39_drop — מעל הכפר: F מטיל, והילדים רצים
//   m39_roof — הארגז שנחת אצל ר׳ שמעון על הגג, והאף
// בלי כישלון: ארגז שנפל קרוב נגרר אל העיגול; רחוק — אצל התרנגולות. אחרי כל מעבר רואים מהקרקע איפה נחתו, ובינתיים המטוס מסתובב חזרה.
import * as THREE from 'three';
import { clamp, dist, headingOf } from './ch56_kit.js';
import { groundY } from '../jobs/fx.js';
import { batch } from './ch6_deed.js';
import { logAction } from './real.js';
import { tools, glow, pool, lerp, smooth, seen } from './st7_kit.js';
import { VILLAGE, HOUSES } from '../../../shared/north8.js';
import { N8, hold, sim, loc, clearCars, noCard } from './st8_world.js';

const world = (k) => { let W = N8.get(); if (W && !W.held) W = hold(k); if (W && !N8.ready()) sim(0); return N8.ready() ? W : null; };
const day = (E, h) => { const t = E.tod(); if (t < h - 2.5 || t > h + 3) { try { E.api('core').setTime(h); } catch { /* */ } } };
// שלג על הרכס (r8-seasons): אם המערכת קיימת. נגמר עם המשימה
export function snow(k, v, sec = 1) { const R = k.E.api('render'); if (!R || !R.holdSnow) return; try { R.holdSnow(v, sec); if (v != null) R.setWeather('snow'); } catch { /* */ } }
function snowy(k) { snow(k, 0.85, 1); k.onDispose(() => { const a = k.E.api('missions').active(); if (!a || a.id !== 'm39') { snow(k, null); try { k.E.api('render').setWeather('clear'); } catch { /* */ } } }); }

const PAD = { x: 2598, z: 3466, h: Math.PI }, TYPE = 'plane_light', ROLE = 'north_plane'; // רחבת המטוסים הקלים
const at = (r, f) => loc(PAD, r, f), DOOR = at(1.9, -0.5), CART = at(8.2, -1.6), HOME = { ...at(6.2, 1.4), h: 0 };
const SILK = [['#e23b3b', '#fff3e0'], ['#2f7fd1', '#fff3e0'], ['#f5b700', '#b3261e'], ['#2fa866', '#fff3e0'], ['#8a4fb0', '#ffd98a'], ['#e07b1a', '#23456e'], ['#1fa7a0', '#fff3e0'], ['#d1477a', '#fff3e0'], ['#5a6b7a', '#f5b700']];
const own = (k, g, m) => { g.add(m); k.onDispose(() => { for (const o of m.userData.own) o.dispose(); }); return m; };
// ארגז של תנור: קרשים, חבל, ואף אדום. y=0 התחתית
function crate(k) { const B = batch(), g = new THREE.Group(); B.box('#6b4a2b', 0.68, 0.56, 0.68, 0, 0.3, 0); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { B.box(i % 2 ? '#b98a55' : '#a87a49', 0.76, 0.16, 0.05, 0, 0.11 + i * 0.19, s * 0.36); B.box(i % 2 ? '#a87a49' : '#b98a55', 0.05, 0.16, 0.76, s * 0.36, 0.11 + i * 0.19, 0); } B.box('#c49a63', 0.78, 0.05, 0.78, 0, 0.6, 0); B.box('#e8dcc0', 0.06, 0.62, 0.8, 0, 0.31, 0); B.box('#e8dcc0', 0.8, 0.62, 0.06, 0, 0.31, 0); B.sph('#e02a24', 0.15, 0.15, 0.15, 0, 0.36, 0.44); own(k, g, B.mesh({ r: 0.85 })); return g; }
// מצנח: כיפה בפלחים בשני צבעים, וחוטים
function chute(k, c) {
  const g = new THREE.Group(), n = 12, m = 4, P = [], C = [], a = new THREE.Color(c[0]), b = new THREE.Color(c[1]), pt = (i, j) => { const u = (i / n) * Math.PI * 2, v = (j / m) * 1.35, r = Math.sin(v) * 1.75 * (j === m && i % 1 === 0 ? 1 : 1); return [Math.cos(u) * r, Math.cos(v) * 1.35 + 2.4, Math.sin(u) * r]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = [pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j)], col = i % 2 ? a : b; for (const t of [0, 1, 2, 0, 2, 3]) { P.push(...q[t]); C.push(col.r, col.g, col.b); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.computeVertexNormals(); const M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x222222 }), o = new THREE.Mesh(G, M); g.add(o);
  const B = batch(); for (let i = 0; i < 6; i++) { const u = (i / 6) * Math.PI * 2; B.pipe('#e8e4d8', [Math.cos(u) * 0.3, 0.62, Math.sin(u) * 0.3], [Math.cos(u) * 1.7, 2.7, Math.sin(u) * 1.7], 0.012); } const w = B.mesh({ r: 1, shadow: false }); g.add(w); k.onDispose(() => { G.dispose(); M.dispose(); for (const q of w.userData.own) q.dispose(); }); return g;
}
function plane(k, pose) { // המטוס של המשימה. pose — מקום ציבורי, או באוויר ({alt})
  const { M, V } = k, air = V.air; let vid = M.vehicles[ROLE]; const v = vid && V.get(vid);
  if (v && !(air.state(vid) || {}).destroyed) { if (pose) V.teleport(vid, pose); return vid; }
  if (v) { if (k.E.pos().vid === vid) k.P.exit(true); V.despawn(vid); }
  if (!pose) return null; vid = air.spawn(TYPE, { ...pose }, { color: '#f5b700' }); if (vid) M.vehicles[ROLE] = vid; return vid;
}
// יורדים מהמטוס גם באמצע הטיסה (בין הצילומים): קודם הוא עומד על הקרקע, כי באוויר היציאה מסרבת
function land(k, vid) { if (vid && k.V.get(vid) && k.E.pos().vid === vid) { k.V.teleport(vid, { x: VILLAGE.x + 45, z: VILLAGE.z + 6, heading: 0 }); k.P.exit(true); } else if (k.E.pos().vid) k.P.exit(true); }
const aboard = (k, vid) => { if (k.E.pos().vid !== vid) k.V.air.enter(vid); };

// ---------- הרחבה: מעמיסים ----------
function loadStage(k) {
  const { E, s, st } = k, T = tools(k); let on = false, mode = 'go', vid = null, n = st.stgData ? st.stgData.n | 0 : 0, boxes = [], held = null, bt = 0;
  const slot = (i) => { const p = at(8.2 + ((i % 3) - 1) * 0.86, -1.6 + (Math.floor(i / 3) % 3 - 1) * 0.86); return p; };
  function set() {
    on = true; try { k.V.air.prepare([TYPE]); } catch { /* */ } const oc = k.V.air.occupant('airport_ga'); if (oc && oc !== k.M.vehicles[ROLE]) k.V.despawn(oc); vid = plane(k, { x: PAD.x, z: PAD.z, heading: PAD.h });
    const B = batch(), y = groundY(E, CART.x, CART.z), bx = (c, w, h, d, r, f, u, rz = 0) => { const p = at(r, f); B.box(c, w, h, d, p.x, y + u, p.z, -PAD.h, 0, rz); };
    // עגלה, ומסוע אלכסוני אל הדלת
    bx('#3d6b8f', 2.9, 0.12, 2.9, 8.2, -1.6, 0.42); bx('#2b2f34', 0.08, 0.9, 2.8, 9.7, -1.6, 0.8); for (const r of [7.2, 9.2]) for (const f of [-2.8, -0.4]) { const p = at(r, f); B.cyl('#1c1f22', 0.36, 0.16, 0.36, p.x, y + 0.2, p.z, 0, 0, Math.PI / 2); }
    for (let i = 0; i < 9; i++) { const u = i / 8; bx(i % 2 ? '#2b2f34' : '#3a3f45', 0.6, 0.07, 0.86, lerp(6.3, 1.75, u), -1.0, lerp(0.42, 1.12, u), -0.15); } for (const f of [-1.5, -0.5]) bx('#e0a81e', 4.8, 0.16, 0.07, 4.05, f, 0.74, -0.15); bx('#e0a81e', 0.5, 0.5, 1.1, 5.7, -1.0, 0.25); bx('#2b2f34', 0.12, 0.8, 0.9, 2.6, -1.0, 0.42);
    own(k, k.group(), B.mesh({ r: 0.7 }));
    for (let i = 0; i < 9; i++) { const g = crate(k), p = slot(i), B2 = batch(), c = SILK[i]; B2.box(c[0], 0.5, 0.14, 0.5, 0, 0.7, 0); B2.box(c[1], 0.52, 0.05, 0.16, 0, 0.7, 0); own(k, g, B2.mesh({ r: 0.95 })); g.position.set(p.x, y + 0.48, p.z); g.rotation.y = (i * 37 % 7) * 0.03; k.add(g); boxes.push(g); g.visible = i >= n; }
    k.npc('shmuel', { ...at(6.6, 0.6), h: headingOf(HOME.x - at(6.6, 0.6).x, HOME.z - at(6.6, 0.6).z) }, { keep: true });
  }
  const near = () => (held ? DOOR : { x: CART.x - 0, z: CART.z });
  return {
    reopen: true, tick(dt) {
      const p = E.pos(), d = dist(p, PAD); if (d < 160 && !on) { day(E, 9.5); set(); } if (!on) return 'hold';
      if (mode === 'go') {
        const mine = p.vid && p.vid !== vid; st.req = mine && d < 30 ? { foot: true } : null; if (p.vid || d > 14 || k.busy()) return 'hold'; st.req = undefined; clearCars(k, at(5, -1), 9, { ...at(16, 9), h: 0 }, vid);
        if (n) { mode = 'take'; k.dirty(); return 'hold'; } mode = 'talk'; T.stand(HOME); const y = groundY(E, HOME.x, HOME.z), a = at(11.5, 6.5), b = at(6.2, -0.4); k.dialogue(s.lines, { wide: { x: a.x, y: y + 2.4, z: a.z, lx: b.x, ly: y + 1.15, lz: b.z, fov: 48 }, then: () => { mode = 'take'; k.dirty(); } }); return 'hold';
      }
      noCard(k, dt);
      if (mode === 'take' && n >= 2) { mode = 'belt'; bt = 0; T.hint([], null); T.say('belt'); k.sound('engine'); k.dirty(); const y = groundY(E, HOME.x, HOME.z), a = at(9.5, 8.5), b = at(4.2, -1); T.hold({ x: a.x, y: y + 3.2, z: a.z, lx: b.x, ly: y + 0.9, lz: b.z, fov: 50 }); k.lock(true); }
      if (mode === 'belt') { bt += dt; const y = groundY(E, CART.x, CART.z); for (let i = 2; i < 9; i++) { const u = (bt - (i - 2) * 0.62) / 2.1, g = boxes[i]; if (u < 0) continue; if (u >= 1) { if (g.visible) { g.visible = false; k.sound('place'); } continue; } const q = slot(i), e = clamp(u / 0.3), w = at(6.2, -1), z = at(lerp(6.2, 1.6, clamp((u - 0.3) / 0.7)), -1); if (u < 0.3) g.position.set(lerp(q.x, w.x, e), y + lerp(0.48, 0.52, e) + Math.sin(e * Math.PI) * 0.35, lerp(q.z, w.z, e)); else g.position.set(z.x, y + lerp(0.52, 1.2, (u - 0.3) / 0.7), z.z); } if (bt > 6.3 && !k.busy()) { k.lock(false); k.cam(null); mode = 'board'; T.say('nose'); st.phase = 'board'; k.dirty(); } }
      if (mode === 'board') { st.req = null; if (p.vid === vid) return 'done'; T.hint(dist(p, PAD) < 6 ? ['E'] : [], dist(p, PAD) < 6 ? 'עלה למטוס' : null, ''); }
      if (mode === 'take') T.hint(dist(p, near()) < 3 ? ['F'] : [], dist(p, near()) < 3 ? (held ? 'הכנס למטוס' : 'הרם ארגז') : null, `${n} מתוך 2`);
      return 'hold';
    },
    interact() {
      const p = E.pos(); if (mode !== 'take' || p.vid || dist(p, near()) > 3) return false;
      if (!held) { held = boxes[n]; held.removeFromParent(); held.position.set(0, 0, 0); held.rotation.set(0, 0, 0); k.pose('carry', { prop: held }); k.sound('place'); } else { k.pose(null); held.removeFromParent(); held.visible = false; held = null; n++; st.phase = 'n' + n; k.sound('place'); logAction(k.M, k.s, E, 'load', 'stove'); if (n === 1) T.say('one'); }
      k.dirty(); return true;
    },
    target: () => (mode === 'go' ? { x: HOME.x, z: HOME.z, radius: E.pos().vid ? 18 : 6, label: 'שמואל והמטוס' } : mode === 'take' ? { ...near(), radius: 1.6, label: held ? 'דלת המטוס' : 'הארגזים' } : mode === 'board' ? { x: PAD.x, z: PAD.z, radius: 3, label: 'המטוס' } : null),
    objective: () => (mode === 'go' ? 'סע אל שמואל, ברחבת המטוסים הקלים' : mode === 'take' ? (held ? 'הכנס את הארגז למטוס' : `הרם ארגז מהעגלה · ${n} מתוך 2`) : mode === 'belt' ? 'המסוע מעמיס את השאר' : mode === 'board' ? 'עלה למטוס (E)' : 'תשעה ארגזים, תשעה מצנחים'),
    save: () => ({ n: mode === 'board' || mode === 'belt' ? 2 : n }), exit() { T.hint([], null); st.req = undefined; k.pose(null); }, debug: () => ({ mode, n, held: !!held, near: near(), vid, pad: PAD }),
  };
}

// ---------- ההמראה ----------
function upStage(k) {
  const { E, st, V } = k, T = tools(k); let vid = null, mode = 'go', t = 0, bad = 0;
  const start = () => { const r = V.air.pad('runway_09'); return { x: r.x, z: r.z, heading: r.heading }; };
  function set() { vid = plane(k, start()); if (vid) aboard(k, vid); mode = 'run'; k.after(0.3, () => T.fade(false, 500)); T.say('go'); k.dirty(); }
  return {
    reopen: true, tick(dt) {
      t += dt; if (mode === 'go') { T.fade(true, 1); if (t > 0.2) set(); return 'hold'; } const s = V.air.state(vid);
      if (mode === 'run') {
        if (!s || s.destroyed || E.pos().vid !== vid) { if ((bad += dt) > 1.5) { bad = 0; T.blink(set); } return 'hold'; } bad = 0;
        const fast = s.kmh > 96; T.hint(!s.ground ? ['Shift'] : fast ? ['Shift'] : ['W'], !s.ground ? 'למעלה' : fast ? 'עכשיו — ממריאים!' : 'גז, עד הסוף', s.ground ? `${Math.round(s.kmh)} קמ"ש` : `גובה ${Math.round(s.agl)} מ׳`);
        if (!s.ground && s.agl > 26) { mode = 'cut'; T.hint([], null); T.say('up'); k.after(1.6, () => T.fade(true, 500)); k.after(2.3, () => { mode = 'done'; }); }
        const L = V.air.pad('runway_09'); if (s.ground && s.x > L.x + (L.len || 1000) - 160) T.blink(set);
      }
      return mode === 'done' ? 'done' : 'hold';
    },
    target: () => null, objective: () => (mode === 'cut' ? 'צפונה' : 'המרא: W לגז, ואז Shift'), save: () => null, exit() { T.hint([], null); }, debug: () => ({ mode, vid, s: vid && V.air.state(vid) }),
  };
}

// ---------- מעל הכפר ----------
const ALT = 62, R = 9.5, NEED = 6;
export const RINGS = [{ x: 1384, z: -896, n: 'הדרך' }, { x: 1356, z: -871, n: 'הגדה' }, { x: 1331, z: -888, n: 'הרחבה' }, { x: 1318, z: -868, n: 'המזח הישן' }, { x: 1301, z: -888, n: 'הטחנה' }, { x: 1318, z: -929, n: 'הבתים' }];
const WINDS = [{ x: 11, z: 5 }, { x: -10, z: 7 }]; // כמה מטרים הרוח מזיזה ארגז עד הקרקע
const PASS = [{ x: 1665, z: -884, h: -Math.PI / 2 }, { x: 1015, z: -884, h: Math.PI / 2 }];
function smokeOf(k, W, wind) { // עשן מהארובות: נמשך לאן שהרוח הולכת. מופע אחד לכולן
  const C = W.chimneys.slice(0, 9), N = 12, q0 = glow(0xffffff, 1), G = new THREE.PlaneGeometry(2.6, 2.6), M = new THREE.MeshBasicMaterial({ map: q0.material.map, color: 0xf1f0ec, transparent: true, opacity: 0.62, depthWrite: false }), I = new THREE.InstancedMesh(G, M, C.length * N), o = new THREE.Object3D(), R = k.E.api('render'); q0.material.dispose(); I.frustumCulled = false; I.castShadow = false; I.name = 'm39-smoke'; k.add(I); k.onDispose(() => { G.dispose(); M.dispose(); I.dispose(); }); let t = 0; const w = { ...wind() };
  k.onFrame((dt) => { t += dt; const q = wind(); w.x = lerp(w.x, q.x, Math.min(1, dt * 0.6)); w.z = lerp(w.z, q.z, Math.min(1, dt * 0.6)); let i = 0; const cam = R.camera && R.camera(); if (cam) o.quaternion.copy(cam.quaternion); C.forEach((c, n) => { for (let j = 0; j < N; j++) { const u = ((t * 0.09 + j / N + n * 0.13) % 1), r = 0.35 + u * 2.3; o.position.set(c[0] + w.x * u * 2.6 + Math.sin(j * 5 + t) * u * 0.6, c[1] + 0.4 + u * 8 - u * u * 3, c[2] + w.z * u * 2.6); o.scale.setScalar(r * (u > 0.8 ? (1 - u) * 5 : 1)); o.updateMatrix(); I.setMatrixAt(i++, o.matrix); } }); I.instanceMatrix.needsUpdate = true; });
}
function dropStage(k) {
  const { E, st, V } = k, T = tools(k), D = st.stgData; let W = null, vid = null, mode = 'go', side = 0, left = D ? D.left : 9, full = RINGS.map((_, i) => !!(D && D.full && D.full[i])), bull = D ? D.bull | 0 : 0, far = 0, fl = [], cm = null, wt = 0, cd = 0, t = 0, ringM = [], aim = null, aimR = null, C = null, bad = 0, passN = 0, miss = 0, thrown = 0;
  const count = () => full.filter(Boolean).length, wind = () => WINDS[count() >= 3 ? 1 : 0], open = () => RINGS.map((q, i) => ({ ...q, i })).filter((q) => !full[q.i]);
  const near = (x, z) => { let b = null; for (const q of open()) { if (fl.some((f) => f.to === q.i)) continue; const d = Math.hypot(q.x - x, q.z - z); if (!b || d < b.d) b = { ...q, d }; } return b; };
  function build() {
    const B = batch(), L = batch(); RINGS.forEach((q, i) => { const y = (q.y = groundY(E, q.x, q.z)), m = new THREE.Mesh(new THREE.RingGeometry(R - 0.9, R, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb545, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })); m.position.set(q.x, y + 0.35, q.z); m.userData.free = true; k.add(m); ringM.push(m); paint(i); for (let j = 0; j < 12; j++) { const a = (j / 12) * Math.PI * 2, x = q.x + Math.cos(a) * R, z = q.z + Math.sin(a) * R, g = groundY(E, x, z); B.box('#5a4326', 0.22, 0.06, 0.22, x, g + 0.05, z); B.box('#5a4326', 0.2, 0.05, 0.2, x, g + 0.52, z); L.box('#ffd27a', 0.16, 0.36, 0.16, x, g + 0.28, z); } });
    own(k, k.group(), B.mesh({ r: 0.8, shadow: false })); own(k, k.group(), L.mesh({ r: 0.6, e: 0xcc8a30, shadow: false }));
    aim = k.add(pool(0xff8a2a, 8, 0)); aimR = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.3, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, depthTest: false })); aimR.renderOrder = 8; aimR.userData.free = true; k.add(aimR);
    C = k.crowd(40); RINGS.forEach((q, i) => { for (let j = 0; j < 4; j++) { const a = i * 1.3 + j * 1.57, x = q.x + Math.cos(a) * (R + 1.6), z = q.z + Math.sin(a) * (R + 1.6); C.add({ x, z, h: headingOf(q.x - x, q.z - z), kind: j === 3 ? 'man' : 'kid', speed: 4.2 }); } }); C.cheer = 0.6; for (const a of C.list) a.home = { x: a.x, z: a.z };
    smokeOf(k, W, wind);
  }
  function paint(i) { ringM[i].material.color.set(full[i] ? 0x59d98a : 0xffb545); ringM[i].material.opacity = full[i] ? 0.4 : 0.9; }
  function pass(first) { // עוד מעבר: המטוס מופיע מהצד השני, כבר בכיוון הכפר
    const p = PASS[side], o = open().sort((a, b) => Math.abs(a.z + 884) - Math.abs(b.z + 884))[0]; vid = plane(k, { x: p.x, z: o && passN % 3 === 2 ? o.z : p.z, heading: p.h, alt: ALT - groundY(E, p.x, p.z) }); if (vid) aboard(k, vid); mode = 'fly'; k.cinema(false); cm = null; bad = 0; passN++; thrown = 0; k.lock(false); C.cheer = 0.6; for (const a of C.list) if (a.home && Math.hypot(a.x - a.home.x, a.z - a.home.z) > 1) C.walk(a, [a.home], { speed: 5 }); side = 1 - side; st.phase = 'p' + passN + 'c' + count(); if (left <= 0 && count() < NEED) { left = 3; T.say('spare', null, 40); } k.dirty(); if (first) T.say('start'); else if (passN === 2) T.say('smoke'); else if (count() >= 3) T.say('turn'); else if (miss >= 2) T.say('help');
  }
  function release(s) {
    const i = 9 - Math.min(9, left), g = new THREE.Group(), b = crate(k), c = chute(k, SILK[(i + 9) % 9]); g.add(b); g.add(c); c.scale.setScalar(0.05); k.add(g); const h = s.heading, w = wind(), H = s.y - 1.4 - VILLAGE_Y(), x = s.x + Math.sin(h) * 14 + w.x, z = s.z - Math.cos(h) * 14 + w.z, a = near(x, z), y = groundY(E, x, z);
    g.position.set(s.x, s.y - 1.4, s.z); fl.push({ g, b, c, x0: s.x, y0: s.y - 1.4, z0: s.z, ix: Math.sin(h) * 14, iz: -Math.cos(h) * 14, w, x, z, y, t: 0, T: 6.4 * H / 49 + 1.2, to: a && a.d < 32 ? a.i : -1, bull: !!a && a.d < R + 0.6, st: 'fall' }); left--; thrown++; cd = 0.55; k.sound('whoosh'); logAction(k.M, k.s, E, 'drop', 'stove'); k.dirty();
  }
  const VILLAGE_Y = () => RINGS[2].y || 13;
  function flyBoxes(dt) {
    const v = mode === 'watch' ? 1.35 : 1;
    for (const f of fl) {
      f.t += dt * v; const u = clamp(f.t / f.T);
      if (f.st === 'fall') {
        const i = 1 - Math.exp(-f.t * 1.5), o = smooth((f.t - 0.35) / 0.7); f.c.scale.set(0.1 + 0.9 * o, 0.15 + 0.85 * o, 0.1 + 0.9 * o); const y = f.t < 0.7 ? f.y0 - 9 * f.t * f.t * 0.75 : lerp(f.y0 - 3.3, f.y, (f.t - 0.7) / (f.T - 0.7));
        f.g.position.set(f.x0 + f.ix * i + f.w.x * u, y, f.z0 + f.iz * i + f.w.z * u); const s = Math.sin(f.t * 2.1) * 0.13 * o; f.g.rotation.set(s, f.t * 0.25, s * 0.7);
        if (u >= 1) { f.st = f.bull ? 'in' : f.to >= 0 ? 'wait' : 'far'; f.t2 = 0; f.g.position.set(f.x, f.y, f.z); f.g.rotation.set(0, f.g.rotation.y, 0); k.sound('place'); runTo(f); if (f.st === 'in') fill(f, true); else if (f.st === 'far') { far++; miss++; T.say(far > 1 ? 'hens2' : 'hens', null, 6); feathers(f); } else { miss++; T.say('drag', null, 14); } }
      } else {
        f.t2 += dt; f.c.scale.set(1.25, Math.max(0.12, 1 - f.t2 * 1.4), 1.25); f.c.position.set(f.w.x * 0.05 * Math.min(1, f.t2), -Math.min(1, f.t2) * 0.2, f.w.z * 0.05 * Math.min(1, f.t2));
        if (f.st === 'wait' && f.t2 > 1.0) { f.st = 'drag'; f.t2 = 1; const q = RINGS[f.to]; f.sec = Math.max(1, Math.hypot(q.x - f.x, q.z - f.z) / 6.5); } if (f.st === 'drag') { const q = RINGS[f.to], e = smooth((f.t2 - 1) / f.sec), x = lerp(f.x, q.x, e), z = lerp(f.z, q.z, e); f.g.position.set(x, groundY(E, x, z), z); if (f.kids) f.kids.forEach((a, n) => { a.x = x + Math.sin(n * 2.1) * 1.0; a.z = z + Math.cos(n * 2.1) * 1.0; a.h = headingOf(q.x - f.x, q.z - f.z); a.y = groundY(E, a.x, a.z); a.ph += dt * 12; a.amp = 1; }); if (e >= 1) { f.st = 'in'; f.t2 = 0; fill(f, false); } }
      }
    }
  }
  function fill(f, b) { if (full[f.to]) return; full[f.to] = true; paint(f.to); k.sound('ding'); C.cheer = 1; if (b) { bull++; T.say('bull' + Math.min(4, bull)); } k.dirty(); }
  function runTo(f) { const L = C.list.filter((a) => a.kind === 'kid' && !a.busy).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z)).slice(0, 3); f.kids = L; L.forEach((a, n) => C.walk(a, [{ x: f.x + Math.sin(n * 2.1) * 1.1, z: f.z + Math.cos(n * 2.1) * 1.1 }], { speed: Math.max(4.5, Math.hypot(a.x - f.x, a.z - f.z) / 1.1) })); }
  function feathers(f) { for (let i = 0; i < 6; i++) { const B = batch(); B.sph('#f7f5ef', 0.34, 0.3, 0.44, 0, 0.26, 0); B.sph('#f7f5ef', 0.18, 0.22, 0.18, 0, 0.5, 0.2); B.box('#e07b1a', 0.05, 0.05, 0.1, 0, 0.5, 0.33); B.box('#d1342a', 0.04, 0.09, 0.1, 0, 0.64, 0.2); const m = B.mesh({ r: 0.9, shadow: false }), a = i * 1.05; own(k, k.group(), m); let q = 0; k.onFrame((dt) => { q += dt; const r = 0.8 + Math.min(4.5, q * 2.6), x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; m.position.set(x, groundY(E, x, z) + (q < 1.8 ? Math.abs(Math.sin(q * 11 + i)) * 0.5 : 0), z); m.rotation.y = Math.PI / 2 - a; }); } }
  // אחרי המעבר: מהקרקע, רואים אותם נוחתים. בינתיים המטוס רחוק, ומסתובב
  function watch() { mode = 'watch'; wt = 0; k.lock(true); T.hint([], null); aim.material.opacity = 0; aimR.material.opacity = 0; const L = fl.filter((f) => !f.seen); let x = 0, z = 0; for (const f of L) { x += f.x / L.length; z += f.z / L.length; } const y = groundY(E, x, z), sp = Math.max(...L.map((f) => Math.hypot(f.x - x, f.z - z)), 6); const cz = z + 15 + sp * 1.2, cx = x + 5; for (const f of L) if (f.st === 'fall') f.t = Math.max(f.t, f.T * 0.62); k.wc = { x: cx, y: Math.max(groundY(E, cx, cz), 12.4) + 4 + sp * 0.1, z: cz, lx: x, y1: y, lz: z, L }; k.cinema(true); k.dirty(); }
  function chase(s, dt) { if (!cm) cm = { h: s.heading, y: s.y }; cm.h += Math.atan2(Math.sin(s.heading - cm.h), Math.cos(s.heading - cm.h)) * Math.min(1, dt * 3); cm.y = lerp(cm.y, s.y, Math.min(1, dt * 4)); const f = (d) => ({ x: s.x + Math.sin(cm.h) * d, z: s.z - Math.cos(cm.h) * d }), a = f(-30), b = f(10); T.hold({ x: a.x, y: cm.y + 13, z: a.z, lx: b.x, ly: cm.y - 17, lz: b.z, fov: 68 }); }
  return {
    reopen: true, tick(dt) {
      W = world(k); t += dt; if (mode === 'go') { if (!k.up) { k.up = true; T.fade(true, 1); snowy(k); day(E, 10.5); k.lock(true); land(k, k.M.vehicles[ROLE]); k.P.teleport(VILLAGE.x + 45, VILLAGE.z + 6, 0); } if (!W || t < 0.6) return 'hold'; build(); if (count() >= NEED) { mode = 'end'; wt = 0; T.hold({ x: 1352, y: 19, z: -858, lx: 1326, ly: 15, lz: -900, fov: 52 }); k.after(0.4, () => T.fade(false, 600)); return 'hold'; } pass(!D); k.after(0.4, () => T.fade(false, 600)); return 'hold'; }
      if (!W) return 'hold'; sim(dt); cd -= dt; flyBoxes(dt); noCard(k, dt); if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      const s = V.air.state(vid);
      if (mode === 'fly') {
        if (!s || s.destroyed || s.ground || E.pos().vid !== vid) { if ((bad += dt) > 0.8) { bad = -5; T.blink(() => pass()); } return 'hold'; } bad = Math.max(0, bad);
        chase(s, dt); const h = s.heading, w = wind(), help = miss >= 2, x = s.x + Math.sin(h) * 14 + (help ? w.x : 0), z = s.z - Math.cos(h) * 14 + (help ? w.z : 0), y = groundY(E, x, z), a = near(x, z), dV = Math.hypot(s.x - 1340, s.z + 890), in_ = dV < 120, hot = !!a && a.d < R;
        aim.position.set(x, y + 0.5, z); aimR.position.set(x, y + 0.6, z); const on = dV < 230 ? 1 : 0; aim.material.opacity = on * 0.3; aimR.material.opacity = on * 0.95; aimR.material.color.set(hot && help ? 0x2fd36a : 0xff6a1a); // כתום: לבן נבלע בשלג
        T.hint(in_ ? ['F'] : ['A', 'D'], in_ ? (help ? 'הטל כשהטבעת ירוקה' : 'הטל! הרוח לוקחת את הארגז לאן שהעשן הולך') : 'כוון את המטוס אל העיגולים', `בעיגולים ${count()} מתוך ${NEED} · ארגזים ${left}`);
        const past = (s.x - 1340) * Math.sin(h) - (s.z + 890) * Math.cos(h); if (past > (thrown ? 88 : 120) || dV > 420) { if (thrown) watch(); else { miss++; T.blink(() => pass(), 250); mode = 'turn'; } } else if (!left && thrown && past > 30) watch();
      } else if (mode === 'watch') {
        wt += dt; const c = k.wc, top = Math.max(...c.L.map((f) => (f.st === 'fall' ? f.g.position.y - c.y1 : 0)), 0); c.top = lerp(c.top ?? top, top, Math.min(1, dt * 4)); const l = c.L.reduce((m, f) => (f.T - f.t > m.T - m.t || (m.st !== 'fall' && f.st === 'fall') ? f : m), c.L[c.L.length - 1]); if (!c.f && wt > 1.5) c.f = l; c.k = lerp(c.k || 0, c.f ? 1 : 0, Math.min(1, dt * 1.9)); // קודם כולם, ואז קרוב אל האחרון
        const q = c.f || l, gy = groundY(E, q.g.position.x, q.g.position.z), by = q.g.position.y - gy, nx = q.x + 6, nz = q.z + 13, e = c.k; T.hold({ x: lerp(c.x, nx, e), y: lerp(c.y, Math.max(groundY(E, nx, nz), 12.4) + 3.2 + by * 0.25, e), z: lerp(c.z, nz, e), lx: lerp(c.lx, q.g.position.x, e), ly: lerp(c.y1 + 1.4 + c.top * 0.4, gy + 1.3 + by * 0.75, e), lz: lerp(c.lz, q.g.position.z, e), fov: 56 });
        if ((wt > 2 && c.L.every((f) => (f.st === 'in' || f.st === 'far') && f.t2 > 1.1)) || wt > 15) { for (const f of c.L) f.seen = true; if (count() >= NEED) { mode = 'end'; wt = 0;  T.say('full'); } else { mode = 'turn'; T.blink(() => pass(), 250); } }
      } else if (mode === 'end') { wt += dt; if (wt > 1.5 && !k.busy()) { E.setFlag('north_bull', bull); return 'done'; } }
      return 'hold';
    },
    interact() { const s = V.air.state(vid); if (mode !== 'fly' || cd > 0 || left <= 0 || !s || Math.hypot(s.x - 1340, s.z + 890) > 135) return false; release(s); return true; },
    target() { if (mode !== 'fly') return null; const s = V.air.state(vid); if (!s) return null; const o = open().filter((q) => !fl.some((f) => f.to === q.i) && (q.x - s.x) * Math.sin(s.heading) > -10).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; return o ? { x: o.x, z: o.z, y: o.y, radius: R, label: o.n } : null; },
    objective: () => (mode === 'watch' || mode === 'end' ? 'הארגזים נוחתים' : `הטל את הארגזים אל העיגולים · ${count()} מתוך ${NEED}`),
    save: () => { const f2 = full.slice(); for (const f of fl) if (f.to >= 0) f2[f.to] = true; return { full: f2, left, bull }; }, exit() { T.hint([], null); k.lock(false); }, debug: () => { const s = vid && V.air.state(vid), h = s ? s.heading : 0, w = wind(), x = s && s.x + Math.sin(h) * 14 + w.x, z = s && s.z - Math.cos(h) * 14 + w.z, a = s && near(x, z); return { mode, left, count: count(), bull, miss, passN, s, hit: a ? +a.d.toFixed(1) : null, aim: a ? { x: a.x - w.x, z: a.z - w.z } : null }; },
  };
}

// ---------- הגג, והאף ----------
function roofStage(k) {
  const { E, st } = k, T = tools(k), H = HOUSES[3]; let W = null, mode = 'go', t = 0, g = null, c = null, nose = null, top = null;
  const L = (r, f) => loc(H, r, f);
  function drop() {
    snowy(k); day(E, 10.5); k.lock(true); k.cinema(true); T.fade(true, 1); const vid = k.M.vehicles[ROLE]; land(k, vid); if (vid && k.V.get(vid)) { k.V.despawn(vid); delete k.M.vehicles[ROLE]; } k.P.teleport(VILLAGE.x + 45, VILLAGE.z + 6, 0);
    const y = H.y ?? groundY(E, H.x, H.z), rise = H.d * 0.36; top = { ...L(-1.6, 0.1), y: y + 2.9 + rise + 0.32 }; g = new THREE.Group(); g.add(crate(k)); c = chute(k, SILK[0]); g.add(c); k.add(g); const a = L(-7, 20); k.rc = { x: a.x, y: y + 6.2, z: a.z, lx: top.x, lz: top.z }; mode = 'fall'; t = -0.7; smokeOf(k, W, () => WINDS[1]); k.after(0.5, () => T.fade(false, 500)); k.dirty();
    const p = L(-0.4, H.d / 2 + 1.5); k.npc('shimon', { ...p, h: H.a + 0.1 }, { keep: true }); k.gone('shimon');
  }
  function yard() { // בחצר, אחרי שהוריד אותו: ר׳ שמעון לבד. כמעט
    T.blink(() => {
      const y = groundY(E, L(0, H.d / 2 + 2).x, L(0, H.d / 2 + 2).z), b = L(0.9, H.d / 2 + 2.4), p = { ...L(-0.1, H.d / 2 + 1.7), h: H.a + 0.35 }; c.visible = false; g.position.set(b.x, groundY(E, b.x, b.z), b.z); g.rotation.set(0, -H.a + 0.2, 0); k.npc('shimon', p, { keep: true }); const q = L(H.w / 2 + 0.45, H.d / 2 + 0.35); k.npc('elyakim', { ...q, h: headingOf(p.x - q.x, p.z - q.z) }, { keep: true });
      const a = L(-2.7, H.d / 2 + 6.4), e = L(1.5, H.d / 2 + 0.6); T.hold({ x: a.x, y: y + 1.7, z: a.z, lx: e.x, ly: y + 1.05, lz: e.z, fov: 46 }); mode = 'yard'; t = 0; nose = own(k, k.group(), (() => { const B = batch(); B.sph('#e3241c', 0.085, 0.085, 0.085, 0, 0, 0); return B.mesh({ r: 0.45, e: 0x400504 }); })()); nose.visible = false; k.sound('clank');
    });
  }
  const head = () => { const n = k.get('shimon'); if (!n) return null; const h = n.heading, u = n.y + 1.56; return { x: n.x + Math.sin(h) * 0.135, y: u, z: n.z - Math.cos(h) * 0.135, h }; };
  return {
    reopen: true, tick(dt) {
      W = world(k); if (!W) { if ((k.farT = (k.farT || 0) + dt) > 1 && dist(E.pos(), VILLAGE) > 300) { k.farT = 0; land(k, k.M.vehicles[ROLE]); k.P.teleport(VILLAGE.x + 45, VILLAGE.z + 6, 0); } return 'hold'; } if (mode === 'go') { drop(); return 'hold'; } sim(dt); t += dt; if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      if (mode === 'fall') { const u = clamp(t / 3.6), q = k.rc; g.position.set(top.x + (1 - u) * 7, top.y + (1 - u) * 10.5, top.z + (1 - u) * 2); g.rotation.set(Math.sin(t * 2.2) * 0.14 * (1 - u), t * 0.3, 0); T.hold({ x: q.x, y: q.y, z: q.z, lx: q.lx + (1 - u) * 3, ly: top.y - 0.6 + (1 - u) * 5, lz: q.lz + (1 - u), fov: 50 }); if (u >= 1) { mode = 'roof'; t = 0; k.sound('clank'); T.say('roof'); } }
      else if (mode === 'roof') { c.scale.set(1.2, Math.max(0.14, 1 - t * 1.6), 1.2); if (t > 1.5 && !k.busy()) { mode = 'x'; yard(); } }
      else if (mode === 'yard') { const n = k.get('shimon'); if (!n) return 'hold'; const s = (d) => ({ x: n.x + Math.sin(n.heading + d) * 5, z: n.z - Math.cos(n.heading + d) * 5 });
        if (t > 1.2 && !k.a) { k.a = 1; k.look('shimon', s(-1.1)); } if (t > 2.4 && k.a === 1) { k.a = 2; k.look('shimon', s(1.0)); } if (t > 3.7 && k.a === 2) { k.a = 3; k.look('shimon', s(0)); k.N && k.N.gesture && k.N.gesture('shimon', 'open', 1); } if (t > 4.4 && k.a === 3) { k.a = 4; k.sound('pop'); nose.visible = true; const n2 = k.get('shimon'), h = n2.heading - 0.42; T.hold({ x: n2.x + Math.sin(h) * 2.5, y: n2.y + 1.6, z: n2.z - Math.cos(h) * 2.5, lx: n2.x, ly: n2.y + 1.42, lz: n2.z, fov: 44 }); } if (nose.visible) { const q = head(); if (q) nose.position.set(q.x, q.y, q.z); }
        if (t > 6.6 && k.a === 4) { k.a = 5; T.say('got', () => { mode = 'out'; t = 0; }); } }
      else if (mode === 'out' && t > 1 && !k.outed) { k.outed = true; T.fade(true, 500); k.after(0.7, () => { k.cinema(false); k.cam(null); k.gone('shimon'); k.gone('elyakim'); T.stand({ ...HOME, h: Math.PI }); k.npc('shmuel', { ...at(7.6, 3.4), h: 0 }); mode = 'done'; k.after(0.2, () => T.fade(false, 700)); }); }
      return mode === 'done' ? 'done' : 'hold';
    },
    target: () => null, objective: () => 'ארגז אחד על הגג', save: () => null, exit() { k.lock(false); }, debug: () => ({ mode, t: +t.toFixed(1) }),
  };
}
export const STAGES = { m39_load: seen(loadStage), m39_up: seen(upStage), m39_drop: seen(dropStage), m39_roof: seen(roofStage) };
