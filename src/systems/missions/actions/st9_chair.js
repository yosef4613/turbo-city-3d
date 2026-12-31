// m55 "עוד כיסא" (פרק 9, מכונה 135): בונים כיסא אצל אלון הנגר, ומכניסים אותו בשקט לבית הכנסת הגדול.
//   m55_chair — הנגרייה: מנסרים ישר, חורטים רגל כמו הראשונה, מרכיבים · הדרך, והכיסא בידיים · האולם · ר׳ שמעון
// בלי שעון ובלי משחק בתוך האולם, בלי כיתוב ובלי ציטוט. טעות בנסורת או במחרטה — לוקחים עץ חדש, ואחרי שתיים קל יותר.
import * as THREE from 'three';
import { mat, box, cyl } from '../jobs/fx.js';
import { showMeter } from './ch34_kit.js';
import { tools, seen, crew, pic, dist, clamp, lerp, smooth, headingOf, DAY } from './st9_kit.js';
import { inRoom } from './st9_room.js';

const SAW = { x: 0, z: -9.6 }, LATHE = { x: -8.6, z: -15.4 }, ASM = { x: 6.4, z: -14.2 }; // carpentry.js
const LEG = [0.34, 0.72, 0.28, 0.62, 0.45]; // כמה עמוק כל חריטה
const SPOT = { x: -15.2, z: 56.4, yaw: 1.05 }, SYN = 15; // באולם: ליד החלון הצבעוני, וה-layer של הפנים

// ---------- הכיסא: אלון, משענת עם ארבעה לוחות, ידיות. ארבעה חלקים להרכבה ----------
export function makeChair() {
  const g = new THREE.Group(), o1 = mat('#a9713a', { r: 0.6, m: 0 }), o2 = mat('#8d5a2b', { r: 0.62, m: 0 }), P = [], at = (n, o, x, y, z, rx = 0) => { o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = false; P[n].add(o); return o; };
  for (let i = 0; i < 4; i++) { P.push(new THREE.Group()); g.add(P[i]); }
  for (const x of [-0.23, 0.23]) for (const z of [-0.21, 0.21]) { at(0, cyl(0.026, 0.42, o1), x, 0.21, z); at(0, cyl(0.036, 0.05, o2), x, 0.3, z); at(0, cyl(0.034, 0.04, o2), x, 0.12, z); }
  for (const x of [-0.23, 0.23]) at(0, box(0.024, 0.03, 0.42, o2), x, 0.16, 0);
  at(1, box(0.54, 0.045, 0.5, o1), 0, 0.445, 0); at(1, box(0.5, 0.05, 0.46, o1), 0, 0.4, 0);
  for (const x of [-0.24, 0.24]) at(2, box(0.045, 0.66, 0.04, o1), x, 0.78, 0.235, 0.07); at(2, box(0.56, 0.1, 0.045, o2), 0, 1.09, 0.258, 0.07); for (let i = 0; i < 4; i++) at(2, box(0.055, 0.5, 0.02, o1), -0.135 + i * 0.09, 0.78, 0.236, 0.07);
  for (const x of [-0.265, 0.265]) { at(3, box(0.05, 0.03, 0.42, o1), x, 0.7, 0.02); at(3, cyl(0.02, 0.24, o2), x, 0.58, -0.16); }
  // הנשר, חרוט מלמטה
  const c = document.createElement('canvas'); c.width = c.height = 256; const tx = new THREE.CanvasTexture(c), geo = new THREE.PlaneGeometry(0.4, 0.4).rotateX(Math.PI / 2), m = new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: 0.8 }), e = new THREE.Mesh(geo, m); tx.colorSpace = THREE.SRGBColorSpace; e.position.y = 0.374; P[1].add(e);
  // הציור מתגלה מהגוף אל קצות הכנפיים
  const ctx = c.getContext('2d'), poly = (L) => { ctx.beginPath(); L.forEach(([x, y], n) => ctx[n ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath(); ctx.fill(); };
  const WING = [[122, 104], [96, 78], [58, 62], [14, 66], [34, 82], [20, 92], [42, 100], [30, 114], [54, 118], [46, 134], [72, 132], [70, 150], [94, 142], [108, 156], [122, 150]];
  g.userData.eagle = (k) => { ctx.clearRect(0, 0, 256, 256); if (k <= 0) { tx.needsUpdate = true; return; } ctx.save(); ctx.beginPath(); ctx.arc(128, 128, 12 + k * 140, 0, 7); ctx.clip(); ctx.fillStyle = '#2c1608'; poly(WING); poly(WING.map(([x, y]) => [256 - x, y])); ctx.beginPath(); ctx.ellipse(128, 134, 17, 44, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(128, 80, 15, 0, 7); ctx.fill(); poly([[138, 72], [162, 82], [139, 90]]); poly([[116, 168], [100, 214], [118, 204], [128, 220], [138, 204], [156, 214], [140, 168]]); ctx.fillStyle = '#b98247'; ctx.beginPath(); ctx.arc(133, 77, 3, 0, 7); ctx.fill(); ctx.restore(); tx.needsUpdate = true; };
  g.userData.eagle(0); g.userData.parts = P; g.userData.free0 = () => { g.removeFromParent(); tx.dispose(); geo.dispose(); m.dispose(); };
  return g;
}

// שתי הרגליים על המסך: למעלה הראשונה, למטה שלנו
function legBoard() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 760; c.height = 270; c.style.cssText = 'position:fixed;left:50%;top:14%;transform:translateX(-50%);width:min(46vw,560px);z-index:30;border-radius:12px;background:#1b120bd9;border:1px solid #ffffff22;pointer-events:none'; (document.querySelector('.tcui') || document.body).appendChild(c);
  const W = 640, X = 60, R = 38, prof = (d, y, fill, dash) => { const seg = W / 5; g.beginPath(); const top = []; for (let i = 0; i <= 100; i++) { const u = i / 100, s = Math.min(4, Math.floor(u * 5)), f = u * 5 - s, k = Math.sin(clamp((f - 0.12) / 0.76) * Math.PI); top.push([X + u * W, R * (1 - 0.72 * (d[s] || 0) * k)]); } void seg; top.forEach(([x, r], i) => g[i ? 'lineTo' : 'moveTo'](x, y - r)); for (let i = top.length - 1; i >= 0; i--) g.lineTo(top[i][0], y + top[i][1]); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (dash) { g.setLineDash([9, 7]); g.strokeStyle = dash; g.lineWidth = 3; g.stroke(); g.setLineDash([]); } };
  return { draw(d, i, on) { g.clearRect(0, 0, 760, 270); g.fillStyle = '#f3e7c8'; g.font = '700 19px Rubik, Assistant, Arial'; g.textAlign = 'right'; g.direction = 'rtl'; g.fillText('הראשונה', 742, 26); g.fillText('השנייה', 742, 158); prof(LEG, 78, '#b98247'); prof(d, 206, '#d9a560'); prof(LEG, 206, null, '#ffffff99'); if (i < 5) { const x = X + (i + 0.5) * W / 5; g.fillStyle = on ? '#ffd35a' : '#ffffffb0'; g.beginPath(); g.moveTo(x - 11, 262); g.lineTo(x + 11, 262); g.lineTo(x, 246); g.fill(); } }, gone() { c.remove(); } };
}

function chairStage(k) {
  const { E, st } = k, T = tools(k), H = inRoom(k, 'carpentry'), Y = E.api('city').synagogue(); let mode = 'go', booted = false, C = null, P = null, t = 0, chair = null, held = false, board = null, line = null, auto = 0, load = 0, inR = null; // inR — החדר שכבר סודר (אחרי טעינה השלב ידוע לפני שהפנים מוכנים)
  const saw = { u: 0, a: 0, h: 0, off: 0, miss: 0, cut: false }, leg = { d: [0, 0, 0, 0, 0], i: 0, miss: 0, on: false }, fit = { n: 0, k: 1 };
  const SHOP = ['order', 'saw', 'lathe', 'build', 'mark'], ORDER = [...SHOP, 'load', 'hall', 'after'], WHO = { client: 'master' };
  const go = (m) => { mode = m; st.phase = m; t = 0; T.hint([], null); showMeter('chair', null); k.dirty(); }, G = (key) => (k.s.talk || {})[key], say = (key, o) => { const g = G(key); if (g) H.talk(g.lines, { who: WHO, ...o }); else if (o && o.then) o.then(); };
  const mk = () => { if (!chair) { chair = makeChair(); k.onDispose(() => chair.userData.free0()); } return chair; }, shopDoor = () => H.RM.door('carpentry');

  H.onEnter((R) => {
    R.cp.busy = true; held = false;
    for (const [id, x, z, yaw] of [['yoni', 2.6, -7.0, -0.6], ['elyakim', -2.4, -7.0, 0.6]]) H.person(id, { char: id, name: id === 'yoni' ? 'יוני' : 'אליקים', room: 'hall', at: [x, z, yaw] });
    for (const id of ['master', 'turner']) { const p = R.people.get(id); if (p) { H.P.set(id, p); p.hold = true; } }
    H.put('master', { x: SAW.x + 1.7, z: SAW.z + 1.2, yaw: Math.PI - 0.7 }); const n = SHOP.indexOf(mode === 'go' ? 'order' : mode); setup(SHOP[Math.max(0, n)]); inR = R;
  });
  function setup(m) {
    const R = H.R; if (!R) return; const S = R.cp;
    if (m === 'order') { mode = 'wait'; k.after(0.5, () => { H.move(SAW.x + 0.3, SAW.z + 4.2, 0.2); H.put('yoni', { x: SAW.x - 1.0, z: SAW.z + 4.0, yaw: 0.5 }); H.put('elyakim', { x: SAW.x - 1.9, z: SAW.z + 3.3, yaw: 0.8 }); H.put('master', { x: SAW.x + 1.5, z: SAW.z + 2.3, yaw: 3.7 }); wait3(() => say('order', { then: () => begin() })); }); return; }
    if (m === 'saw') begin(); if (m === 'lathe') lathe(); if (m === 'build') build(); if (m === 'mark') { mk(); placeChair(); mark(); } void S;
  }
  const wait3 = (f) => { if (H.get('yoni') && H.get('elyakim')) f(); else k.after(0.3, () => wait3(f)); };

  // ---------- המסור ----------
  function begin() {
    const R = H.R, S = R.cp; go('saw'); Object.assign(saw, { u: 0, a: 0.12, h: 0, off: 0, cut: false }); S.busy = true; S.hide('board', false); S.hide('half-1', true); S.hide('half1', true);
    if (!line) { line = box(0.022, 0.004, 1.96, mat('#2a1a0c', { r: 1, m: 0 })); line.position.set(-0.02, 0.073, 0); line.castShadow = false; line.layers.set(H.RM.layer); } R.props.board.add(line);
    H.move(SAW.x + 0.95, SAW.z + 2.9, -0.25); H.lock(true); H.put('master', { x: SAW.x - 1.9, z: SAW.z + 1.2, yaw: 1.2 }); H.put('yoni', { x: SAW.x + 2.4, z: SAW.z + 1.6, yaw: -0.9 }); H.put('elyakim', { x: SAW.x + 2.9, z: SAW.z + 2.6, yaw: -0.9 }); H.cam([SAW.x + 0.02, 2.75, SAW.z + 2.35], [SAW.x - 0.02, 0.85, SAW.z + 0.1], 52); if (!T.said('saw')) k.after(0.5, () => { T.mark('saw'); k.say(G('saw').lines, 'scene'); });
  }
  function sawing(dt) {
    const R = H.R, S = R.cp, B = R.props.board; H.lock(true); const push = E.axis('y') > 0, ax = E.axis('x'), calm = saw.miss > 1 ? 0.5 : 1;
    saw.h = clamp(saw.h + (push ? 0.42 : -0.85) * dt); S.sv = push ? 26 : 9; S.hide('spray', !push);
    if (push) { saw.u = Math.min(1, saw.u + dt / 8.5); saw.a += (Math.sin(t * 1.9) * 0.6 + Math.sin(t * 0.83 + 1)) * 0.17 * calm * (0.7 + 2.4 * saw.h * saw.h) * dt; if ((saw.sn = (saw.sn || 0) - dt) < 0) { saw.sn = 0.9; R.sfx('ratchet', { volume: 0.3 }); } }
    saw.a = clamp(saw.a + ax * 0.42 * dt, -0.36, 0.36); const bad = Math.abs(saw.a) > 0.17; saw.off = push && bad ? saw.off + dt : Math.max(0, saw.off - dt);
    B.position.z = lerp(SAW.z + 1.7, SAW.z - 0.1, saw.u); B.position.x = SAW.x - Math.sin(saw.a) * (B.position.z - SAW.z) * 0.9; B.rotation.y = -saw.a;
    showMeter('chair', { label: 'הקרש', k: saw.u, color: bad ? '#d9534a' : saw.h > 0.72 ? '#e0b23a' : '#5fbf7a', hint: bad ? 'הקו בורח מהלהב' : saw.h > 0.72 ? 'לא מהר. לשחרר רגע' : 'הקו צריך לעבור בלהב' }); T.hint(['W'], 'לדחוף לאט', 'A / D — ליישר את הקו');
    if (saw.off > 0.8) { saw.miss++; saw.off = 0; k.sound('clank'); S.sv = 5; S.hide('spray', true); mode = 'wait'; showMeter('chair', null); T.hint([], null); if (saw.miss === 1) say('miss', { then: begin }); else k.after(0.8, begin); return; }
    if (saw.u >= 1) { S.sv = 5; S.hide('spray', true); S.hide('board', true); for (const s of [-1, 1]) { S.hide('half' + s, false); R.props['half' + s].position.set(SAW.x + s * 0.06, 0.895, SAW.z - 1.2); } k.sound('ding'); mode = 'wait'; T.hint([], null); showMeter('chair', null); k.after(1.3, () => T.blink(() => { H.cam(null); lathe(); })); }
  }
  // ---------- המחרטה ----------
  function lathe() {
    const R = H.R, S = R.cp; go('lathe'); S.busy = true; leg.d = [0, 0, 0, 0, 0]; leg.i = 0; S.hide('raw', false); S.hide('leg', true); H.move(LATHE.x + 0.1, LATHE.z + 1.15, 0); H.put('turner', { x: LATHE.x + 1.9, z: LATHE.z + 0.6, yaw: -1.2 }); H.put('master', { x: SAW.x - 2.4, z: SAW.z - 1.2, yaw: -2.4 }); H.put('yoni', { x: LATHE.x - 1.6, z: LATHE.z + 1.7, yaw: 0.8 }); H.put('elyakim', { x: LATHE.x + 1.5, z: LATHE.z + 1.7, yaw: -0.8 }); H.lock(true); mode = 'wait';
    say('lathe', { who: { client: 'turner' }, then: () => { H.lock(true); H.cam([LATHE.x + 1.05, 2.0, LATHE.z + 2.1], [LATHE.x + 0.05, 1.72, LATHE.z], 52); board = legBoard(); k.onDispose(() => board && board.gone()); go('lathe'); } });
  }
  function turning(dt) {
    const R = H.R, S = R.cp, F = !!E.actionDown() && t > 0.4, i = leg.i, tol = leg.miss > 1 ? 0.17 : 0.11; H.lock(true); S.hide('curl', !F);
    if (F && i < 5) { leg.on = true; leg.d[i] = Math.min(1, leg.d[i] + dt * (0.24 + leg.d[i] * 0.22)); R.props.curl.position.x = LATHE.x - 0.6 + i * 0.3; R.props.curl.rotation.y += dt * 16; if ((leg.sn = (leg.sn || 0) - dt) < 0) { leg.sn = 1.1; R.sfx('reel', { volume: 0.3 }); } } else if (leg.on) {
      leg.on = false; const e = leg.d[i] - LEG[i];
      if (Math.abs(e) <= tol) { leg.d[i] = LEG[i]; leg.i++; k.sound('ding'); } else if (e > 0) { leg.miss++; leg.d[i] = 0; k.sound('clank'); if (leg.miss === 1 && !T.said('miss2')) { T.mark('miss2'); k.note('עמוק מדי. פייבל מחליף עץ, ומתחילים את החריטה הזאת מחדש'); } }
    }
    if (leg.d[i] > LEG[i] + 0.3 && leg.on) { leg.on = false; leg.miss++; leg.d[i] = 0; k.sound('clank'); }
    board && board.draw(leg.d, leg.i, leg.on); T.hint(['F'], leg.i < 5 ? 'להחזיק — לחרוט. לשחרר על הקו הלבן' : 'כמו הראשונה', `${Math.min(5, leg.i + 1)} מתוך 5`);
    if (leg.i >= 5) { S.hide('raw', true); S.hide('leg', false); S.hide('curl', true); mode = 'wait'; T.hint([], null); k.after(1.2, () => { board.gone(); board = null; T.blink(() => { H.cam(null); S.hide('leg', true); S.hide('raw', false); build(); }); }); }
  }
  // ---------- ההרכבה ----------
  function placeChair() { const R = H.R, c = mk(); c.traverse((o) => o.layers.set(H.RM.layer)); R.add(c, { x: ASM.x, y: 0.95, z: ASM.z, yaw: 0.5, storey: 0 }); c.rotation.set(0, -0.5 - Math.PI, 0); }
  function around() { H.move(ASM.x - 0.1, ASM.z + 1.25, 0); H.put('master', { x: ASM.x + 2.0, z: ASM.z + 0.5, yaw: -1.3 }); H.put('yoni', { x: ASM.x - 2.0, z: ASM.z + 0.7, yaw: 1.2 }); H.put('elyakim', { x: ASM.x - 1.2, z: ASM.z + 1.5, yaw: 0.6 }); }
  function build() { go('build'); fit.n = 0; fit.k = 1; placeChair(); chair.userData.parts.forEach((p) => { p.visible = false; }); H.R.cp.busy = true; around(); H.lock(true); H.cam([ASM.x + 1.5, 2.35, ASM.z + 2.5], [ASM.x, 1.4, ASM.z], 46); }
  function building(dt) {
    H.lock(true); const R = H.R, p = chair.userData.parts, w = fit.n - 1; fit.k = Math.min(1, fit.k + dt * 1.5);
    if (w >= 0) { const f = fit.k < 0.5 ? fit.k * 2 : 1; p[w].position.y = 0.6 * (1 - f * f); if (fit.k >= 0.5 && !fit.hit) { fit.hit = true; R.sfx('clank', { volume: 0.4, rate: 1.2 }); } const hm = R.props.hammer; hm.position.set(ASM.x + 0.45, 1.25 + 0.3 * Math.abs(Math.cos(fit.k * Math.PI)), ASM.z + 0.45); }
    T.hint(['F'], fit.n < 4 ? ['הרגליים', 'המושב', 'המשענת', 'הידיות'][fit.n] : '', `${Math.min(4, fit.n + 1)} מתוך 4`);
    if (fit.n >= 4 && fit.k >= 1) { mode = 'wait'; T.hint([], null); k.pose(null); H.cam(null); k.sound('creak'); { const w = [[ASM.x - 0.9, 2.05, ASM.z + 3.4], [ASM.x + 0.35, 1.4, ASM.z], 50]; say('fit', { shots: { 'm55.10': w, 'm55.11': 'hold' }, then: mark }); } }
  }
  function mark() { // הופכים את הכיסא, והנשר נחרט מלמטה
    go('mark'); around(); H.lock(true); chair.rotation.set(Math.PI, -0.4, 0); chair.position.y = 0.95 + 1.13; let u = 0; H.put('elyakim', { x: ASM.x - 0.9, z: ASM.z + 1.15, yaw: 0.5 });
    k.onTick((dt) => { if (mode === 'mark' && u < 1) { u = Math.min(1, u + dt / 7); chair.userData.eagle(u); } }); const eye = [[ASM.x + 0.05, 3.15, ASM.z + 0.55], [ASM.x, 1.66, ASM.z], 34];
    k.after(0.4, () => say('mark', { hold: true, shots: { 'm55.12': eye, 'm55.13': 'hold', 'm55.14': 'hold' }, then: () => k.after(1.6, () => T.blink(() => { chair.userData.eagle(1); H.cam(null); H.lock(false); k.cinema(false); R0(); go('load'); H.exit(); })) }));
  }
  function R0() { const R = H.R; if (R && chair) { R.remove(chair); chair.position.set(0, 0, 0); chair.rotation.set(0, 0, 0); chair.traverse((o) => o.layers.set(0)); chair.userData.parts.forEach((p) => { p.visible = true; p.position.y = 0; }); if (R.cp) R.cp.busy = false; } }

  // ---------- הדרך: ברגל — הכיסא בידיים ----------
  function carry() { const p = E.pos(), want = !p.vid && !H.R && Y.state() === 'out' && mode === 'load'; if (want === held) return; held = want; mk(); if (want) { chair.traverse((o) => o.layers.set(0)); chair.rotation.set(0, 0, 0); chair.userData.parts.forEach((q) => { q.visible = true; q.position.y = 0; }); k.pose('carryHeavy', { prop: chair, dy: -0.28, dz: -0.1, ry: Math.PI }); } else k.pose(null, { prop: null }); }
  // ---------- האולם: סצנה בלבד ----------
  const I = () => Y.interior(), hall = (x, z, yaw, y = 0) => { const a = I().toWorld(x, z), b = I().toWorld(x + Math.sin(yaw || 0), z - Math.cos(yaw || 0)); return { x: a[0], y: I().floor + y, z: a[1], h: headingOf(b[0] - a[0], b[1] - a[1]) }; };
  const layer = (id) => { const s = k.group().parent, g = s && s.getObjectByName('npc-' + id); if (g) g.traverse((o) => o.layers.enable(SYN)); };
  const hshot = (a, b, fov) => { const u = hall(a[0], a[1], 0, a[2]), v = hall(b[0], b[1], 0, b[2]); k.P.cameraCut({ x: u.x, y: u.y, z: u.z, lx: v.x, ly: v.y, lz: v.z, fov, duration: 1, then: 'hold', hard: true }); };
  const man = (id, x, z, yaw, o) => { const q = hall(x, z, yaw); k.npc(id, { x: q.x, y: q.y, z: q.z, h: q.h }, { force: true, ...o }); layer(id); };
  function inHall() {
    go('hall'); mode = 'scene'; held = false; k.pose(null, { prop: null }); if (C) C.hide(); k.cinema(true); T.fade(true, 1); const c = mk(), q = hall(SPOT.x, SPOT.z, SPOT.yaw); c.traverse((o) => o.layers.set(SYN)); c.userData.parts.forEach((p) => { p.visible = true; p.position.y = 0; }); k.add(c); c.position.set(q.x, q.y, q.z); c.rotation.set(0, -q.h, 0); // גב הכיסא ב-‎+z המקומי
    I().walkTo(SPOT.x + 1.7, SPOT.z - 0.9, -2.2); man('elyakim', SPOT.x + 0.9, SPOT.z - 1.2, -2.6); man('yoni', SPOT.x + 1.5, SPOT.z + 0.5, -1.7);
    const wide = [[SPOT.x + 5.6, SPOT.z - 4.6, 1.3], [SPOT.x + 0.4, SPOT.z + 4.5, 3.0], 64], lines = (G('place') || { lines: [] }).lines; hshot(...wide); k.after(0.5, () => T.fade(false, 700)); const g2 = (G('enter') || { lines: [] }).lines;
    k.onTick(() => { if (mode === 'scene') { layer('elyakim'); layer('yoni'); layer('shimon'); } });
    k.after(1.8, () => k.dialogue(lines, { cam: false, cine: false, lock: false, then: () => k.after(1.4, () => T.blink(() => { // מתרחקים, ור׳ שמעון נכנס
      const s0 = hall(SPOT.x + 7.5, SPOT.z - 5.5, 0), a = hall(SPOT.x + 0.95, SPOT.z - 0.75, 0); man('shimon', SPOT.x + 7.5, SPOT.z - 5.5, -2.2); man('elyakim', SPOT.x + 5.4, SPOT.z + 0.2, -1.5); man('yoni', SPOT.x + 5.9, SPOT.z - 0.8, -1.5); I().walkTo(SPOT.x + 4.8, SPOT.z - 0.6, -1.6); hshot([SPOT.x + 5.0, SPOT.z - 5.2, 1.6], [SPOT.x + 1.5, SPOT.z + 0.6, 1.3], 54);
      let u = 0; const L = Math.hypot(a.x - s0.x, a.z - s0.z), hh = headingOf(a.x - s0.x, a.z - s0.z); k.N.follow('shimon', () => { u = Math.min(1, u + 1.15 / 60 / L); return { x: lerp(s0.x, a.x, u), y: s0.y, z: lerp(s0.z, a.z, u), heading: hh, state: u < 1 ? 'walk' : 'stand', speed: 1.15 }; });
      const after = () => { if (u < 1) { k.after(0.2, after); return; } k.dialogue(g2, { cam: false, cine: false, lock: false, then: () => k.after(0.8, () => T.blink(() => { const w = hall(SPOT.x, SPOT.z, SPOT.yaw); const f = { x: w.x, y: w.y - 0.0, z: w.z, heading: w.h, state: 'sit' }; k.N.follow('shimon', () => f); hshot([SPOT.x + 2.9, SPOT.z - 3.0, 1.2], [SPOT.x + 0.3, SPOT.z + 0.4, 1.35], 50); k.after(5.2, () => T.blink(outside, 700)); })) }); }; after();
    })) }));
  }
  function outside() {
    k.N.follow('shimon', null); k.pose(null); chair.visible = false; Y.exit(); go('after'); street();
  }
  function street() { // על הרחבה, בערב
    mode = 'plaza'; const d = Y.curb(), h = d.heading || 0, b = (r, f) => ({ x: d.x + Math.cos(h) * r + Math.sin(h) * f, z: d.z + Math.sin(h) * r - Math.cos(h) * f }), at = (r, f, hh) => ({ ...b(r, f), h: hh }); if (C) C.hide();
    const me = b(0.4, 4.2); T.stand({ ...me, h }); k.npc('shimon', at(0.2, 6.2, h + Math.PI), { state: 'stand' }); k.npc('elyakim', at(-1.0, 5.2, h + 1.4)); k.npc('yoni', at(1.7, 5.1, h - 1.3)); const y = k.ground(me.x, me.z), w = b(-3.4, 1.2), l = b(0.3, 6); const wide = { x: w.x, y: y + 1.7, z: w.z, lx: l.x, ly: y + 1.45, lz: l.z, fov: 50 };
    k.P.cameraCut({ ...wide, duration: 1, then: 'hold', hard: true }); const run = () => k.dialogue([...G('reveal').lines, ...G('end').lines], { wide, onLine(id) { if (id === 'm55.22') P.color(); }, then: () => { mode = 'done'; } }); k.after(0.6, run);
  }

  return {
    reopen: true,
    tick(dt) {
      t += dt; const p = E.pos();
      if (!booted) { booted = true; P = pic(k, 'm55'); C = crew(k); const d = st.stgData, m = d && ORDER[d.n]; if (m) { saw.miss = d.m | 0; if (SHOP.includes(m)) { mode = m === 'order' ? 'go' : m; auto = m === 'order' ? 0 : 1; } else if (m === 'load') go('load'); else if (m === 'hall') { mode = 'load'; auto = 2; } else { mk(); k.after(0.3, street); mode = 'plaza'; } st.phase = m; } }
      if (mode === 'go') { st.req = p.vid && dist(p, shopDoor()) < 16 ? { foot: true } : null; }
      if (auto === 1) { H.enter(); if (H.RM.state() !== 'out') auto = 0; } else if (SHOP.includes(mode) && !H.R && H.RM.state() === 'out') { auto = 0; } // יצא באמצע: נכנסים שוב דרך הדלת
      if (H.R && inR === H.R) { st.req = null; if (mode === 'saw') sawing(dt); else if (mode === 'lathe' && board) turning(dt); else if (mode === 'build') building(dt); else k.busy(); if (mode !== 'mark' && mode !== 'load' && mode !== 'go') k.alive(); }
      if (mode === 'load') {
        carry(); const s = Y.sill(), d = dist(p, s); st.req = p.vid && dist(p, Y.curb()) < 22 && p.kmh < 30 ? { foot: true } : null;
        if (d < 120 && !k.pre) { k.pre = true; Y.preload(); } if (auto === 2) { auto = 0; Y.enter(); }
        if (Y.state() === 'in') { if (!load) { load = 1; inHall(); } }
        if (!T.said('trunk') && p.vid && dist(p, shopDoor()) < 80) { T.mark('trunk'); k.note('הכיסא בתא המטען'); }
      }
      if (mode === 'scene') k.alive();
      return mode === 'done' ? 'done' : 'hold';
    },
    interact() { if (mode === 'build' && H.R && inR === H.R && chair && fit.k >= 1 && fit.n < 4) { const q = chair.userData.parts[fit.n]; q.visible = true; q.position.y = 0.6; fit.n++; fit.k = 0; fit.hit = false; return true; } return false; },
    target() { const inShop = SHOP.includes(mode) || mode === 'go' || mode === 'wait'; if (H.R) return null; if (inShop) { const d = shopDoor(); return { x: d.x, z: d.z, radius: E.pos().vid ? 14 : 3, label: 'נגריית האלון' }; } if (mode === 'load' && Y.state() === 'out') { const p = E.pos(), c = Y.curb(), s = Y.sill(); return p.vid ? { x: c.x, z: c.z, radius: 14, label: 'בית הכנסת הגדול' } : dist(p, c) < 160 ? { x: s.x, z: s.z, radius: 3, label: 'הדלת' } : { x: c.x, z: c.z, radius: 14, label: 'בית הכנסת הגדול' }; } return null; },
    objective: () => (H.R ? ({ saw: 'לנסר ישר, ולא מהר', lathe: 'רגל שנייה, כמו הראשונה', build: 'F — להרכיב את הכיסא', mark: 'נשר, מלמטה' }[mode] || 'נגריית האלון') : mode === 'load' ? 'להביא את הכיסא לבית הכנסת הגדול, בשקט' : mode === 'scene' || mode === 'plaza' ? 'עוד כיסא' : 'סע לנגריית האלון, ליד הנמל'),
    help: () => (mode === 'saw' ? 'W דוחף, A ו-D מיישרים. הקו השחור צריך לעבור בלהב. כשהפס צהוב — לשחרר רגע.' : mode === 'lathe' ? 'מחזיקים F וחורטים, ומשחררים כשהעץ מגיע לקו הלבן.' : null),
    save: () => { const m = st.phase, n = ORDER.indexOf(m); return n > 0 ? { n, m: saw.miss } : null; },
    exit() { st.req = undefined; showMeter('chair', null); if (board) { board.gone(); board = null; } if (line) line.removeFromParent(); k.pose(null, { prop: null }); const R = H.R; if (R) { if (R.cp) R.cp.busy = false; for (const id of ['master', 'turner']) { const p = R.people.get(id); if (p) p.hold = false; } R0(); H.lock(false); H.exit(); } if (Y.state() === 'in') Y.exit(); if (k.N) k.N.follow('shimon', null); },
    debug: () => ({ mode, u: +saw.u.toFixed(2), a: +saw.a.toFixed(2), h: +saw.h.toFixed(2), miss: saw.miss, leg: { i: leg.i, d: leg.d[leg.i], want: LEG[leg.i], miss: leg.miss, on: !!board }, fit: fit.n, fk: fit.k, room: H.room, syn: Y.state() }),
  };
}
void smooth;
export const STAGES = { m55_chair: seen(chairStage) };
