// m34 "מה ששמר הים" (פרק 7, מכונה 125): מפליגים אל "הנשר" עם נחום וגדעון, ומעלים מהים את העדשה של האור השני.
//   m34_sail — ההפלגה ב"דולפין": שלוש נקודות בדרך, ושני הנוסעים מדברים.
//   (ביניהם m34_tie — הצלילה והקשירה: st7_dive.js)
//   m34_lift — הכננת: מחזיקים F כדי להרים, ומרפים כשהזרם מושך. באמצע הארגז נתפס בתורן, וגדעון קופץ בחליפה.
//   m34_open — פותחים את הארגז על הסירה: שמיכות, עדשה שלמה, ופתק.
// בלי כישלון: מי שמושך בזמן הזרם — החבל מחליק, והארגז יורד קצת. מתחת למים — אותה סצנה של m20 (createDive).
import * as THREE from 'three';
import { clamp, dist, headingOf, wrap, fx, fz } from './ch56_kit.js';
import { mat, box, cyl } from '../jobs/fx.js';
import { WRECK, START, DIVE_LAYER, DAVIT, SHIP_M, seaTick, createDive, createSpray, createRig, davitGeo, seaMaterial, scoped, marinaDock, pierWay, onBoat, noYoni, namePlate, heat } from './ch4_wreck.js';
import { interior } from './ch4_dive.js';
import { showMeter, sfx } from './ch34_kit.js';
import { makeLens } from './ch7_light2.js';
import { tools, glow, lerp, smooth, seen } from './st7_kit.js';

export const AT = { x: WRECK.x + START.x - 1.8, z: WRECK.z + START.z - 2.5 }, HEAD = 2.4; // איפה הסירה עוגנת
const WAY = [{ x: 740, z: 1330, label: 'מול הטיילת' }, { x: 690, z: 1720, label: 'מערבית למלון שבמים' }, { /* קודם הנקודה הראשונה הייתה בתוך האי של המלון, וטעינה שם קברה את הסירה בחול */ x: 748, z: 2230, label: 'מזרחית לאי' }, { x: AT.x, z: AT.z, label: 'מעל "הנשר"' }];
const STERN = { x: 0, y: 1.02, z: 1.75 }; // הסיפון האחורי

const boatOf = (k) => { const v = k.M.vehicles.boat_motor; return v && k.vehicle(v) ? v : null; };
export function getBoat(k, at) { // "הדולפין": של המשימה, ואם נעלמה — חדשה
  const { E, M, V } = k; let b = boatOf(k);
  if (!b) { delete M.vehicles.boat_motor; b = E.ensureRole(M, 'boat_motor', k.place('marina', 'road')); }
  if (b && at) V.teleport(b, { x: at.x, z: at.z, heading: at.heading ?? at.h ?? 0 });
  return b;
}
// נחום ליד יוסף, וגדעון עומד מאחור ומחזיק במעקה
export function crew(k, b, o = {}) {
  const N = k.N, p = k.pos(); if (!N || !b) return;
  const s = k.V.seat(b, 'passenger') || { x: 0.45, y: 1, z: -0.3 };
  for (const id of ['nahum', 'gideon']) if (!o.only || o.only === id) k.npc(id, { x: p.x, z: p.z, h: 0 }, { force: false });
  if (!o.only || o.only === 'nahum') N.follow('nahum', () => ({ vid: b, lx: s.x, ly: s.y, lz: s.z, lh: 0 }));
  if (!o.only || o.only === 'gideon') N.follow('gideon', o.gideon || (() => ({ vid: b, lx: -0.55, ly: STERN.y, lz: 1.35, lh: 0.25, stand: true })));
}
const sea = (k, c, dt) => { c.sea = (c.sea ?? 1) + dt; if (c.sea > 0.5) { c.sea = 0; seaTick(k.E.api); } };
export const diveOf = (k) => scoped(k.E, k.M, 'dive', () => createDive(k.E));

// הסירה מחכה בתחילת הרציף, במקום הפנוי הראשון: קודם הלכו 90 מ' לאורך הרציף בלי שקורה כלום
export function berth(E) {
  const D = marinaDock(E), W = E.api('world'), R = E.api('traffic'); if (!D.sz || !W.deckAt) return D;
  const zd = D.z + D.sz * (D.edge + 0.8); let end = D.x; for (let x = D.x; x < D.x + 90; x += 0.5) if (W.deckAt(x, zd) != null) end = x;
  for (let x = end - 9; x > D.x + 8; x -= 3) { let ok = true; for (const a of [-5, 0, 5]) for (const b of [-1.6, 1.6]) if (!W.isWater(x + a, D.z + b) || W.heightAt(x + a, D.z + b) > -1.1 || W.deckAt(x + a, D.z + b) != null) ok = false; if (ok && W.deckAt(x, zd) != null && !(R.boatAt && R.boatAt(x, D.z, 5)) && !E.api('vehicles').list().some((v) => v.kind === 'boat' && Math.hypot(v.x - x, v.z - D.z) < 10)) return { ...D, x }; }
  return D;
}

// ================= ההפלגה =================
function sailStage(k) {
  const { E, M, st } = k, T = tools(k), c = {};
  let mode = 'pier', n = 0, booted = false, dock = null, bt = 0, vid = null, t0 = 0;
  function boot() {
    booted = true; dock = berth(E); noYoni(E, M);
    const d = st.stgData; if (d) n = clamp(d.n | 0, 0, WAY.length - 1);
    vid = getBoat(k, d ? null : dock);
    if (d) { board(n ? WAY[n - 1] : dock); T.mark('aboard'); return; }
    if (E.pos().vid === vid) { board(null); return; }
    const y = dock.deck, z = dock.z + dock.sz * (dock.edge + 0.8), x = dock.x + dock.sx * (dock.edge + 0.8), a = dock.sz ? [1, 0] : [0, 1];
    k.npc('nahum', { x: x + a[0] * 1.2, z: z + a[1] * 1.2, y, h: dock.sz > 0 ? 0 : Math.PI }); k.npc('gideon', { x: x - a[0] * 1.3, z: z - a[1] * 1.3, y, h: dock.sz > 0 ? 0.4 : Math.PI - 0.4 });
    st.phase = 'pier';
  }
  function board(at) { // בסירה, בנקודה at (null — איפה שהיא)
    const go = () => {
      if (at) { const q = WAY[n]; k.V.teleport(vid, { x: at.x, z: at.z, heading: at.heading ?? headingOf(q.x - at.x, q.z - at.z) }); }
      if (E.pos().vid !== vid) { if (E.pos().vid) k.P.exit(true); k.P.enter(vid, true); }
      crew(k, vid); mode = 'sail'; st.phase = 'sail' + n; t0 = k.t; k.dirty();
      if (!T.said('aboard')) k.after(1.2, () => T.say('aboard'));
    };
    if (E.pos().vid === vid) go(); else T.blink(go);
  }
  return {
    tick(dt) {
      if (!booted) boot();
      sea(k, c, dt); namePlate(E, M);
      const p = E.pos();
      if (mode === 'pier') {
        if (!boatOf(k)) vid = getBoat(k, dock);
        if (p.vid && p.vid === vid) board(null);
        else if (p.vid && !E.isWater(p.x, p.z)) st.req = dist(p, dock) < 70 ? { foot: true } : null; else st.req = null;
      } else if (mode === 'sail') {
        if (p.vid !== vid && k.t - t0 > 2.5) { if (!boatOf(k)) vid = getBoat(k, n ? WAY[n - 1] : dock); if (!p.vid) board(null); }
        const q = WAY[n], last = n === WAY.length - 1;
        if (dist(p, WRECK) < 1000) { const D = diveOf(k); bt += dt; if (!D.ready && bt > 0.25) { bt = 0; D.buildStep(); } else if (D.ready && !D.hot) { D.hot = true; heat(E, D); } }
        if (n === 1 && dist(p, q) < 330 && !k.busy()) T.say('row'); if (n === 2 && dist(p, q) < 430 && !k.busy()) T.say('mid'); if (last && dist(p, q) < 420 && !k.busy()) T.say('mast');
        if (p.vid === vid && dist(p, q) < (last ? 24 : 60)) { if (last) { if (p.kmh < 30 || dist(p, q) < 12) return 'done'; } else { n++; st.phase = 'sail' + n; k.sound('ding'); k.dirty(); } }
      }
      return 'hold';
    },
    interact() { if (mode !== 'pier' || E.pos().vid || !dock || dist(E.pos(), dock) > 6) return false; mode = 'wait'; board(dock); return true; },
    target() { if (!dock) return undefined; if (mode === 'pier') { const p = E.pos(), g = p.vid ? k.place('marina', 'road') : null, w = g ? { x: g.x, z: g.z, radius: 14, label: 'המרינה' } : pierWay(E, p); if (w) return w; } if (mode === 'pier') return { x: dock.x + dock.sx * (dock.edge + 0.8), z: dock.z + dock.sz * (dock.edge + 0.8), radius: 2.5, label: '"הדולפין"' }; if (mode === 'sail') return { x: WAY[n].x, z: WAY[n].z, radius: n === WAY.length - 1 ? 18 : 50, label: WAY[n].label }; return null; },
    objective: () => (mode === 'pier' ? (dock && !E.pos().vid && dist(E.pos(), dock) <= 6 ? 'F — עלה ל"דולפין"' : (E.pos().vid ? 'עצור במרינה ורד מהרכב' : 'לך על המזח אל "הדולפין"')) : n === WAY.length - 1 ? 'הפלג אל התורן של "הנשר" ועצור לידו' : 'הפלג עם "הדולפין" דרומה, לאורך האי'),
    save: () => (mode === 'sail' ? { n } : null),
    load(d) { if (!booted) return; n = clamp(d.n | 0, 0, WAY.length - 1); T.mark('aboard'); if (mode !== 'sail') board(n ? WAY[n - 1] : dock); },
    exit() { st.req = undefined; if (k.N) for (const id of ['nahum', 'gideon']) k.N.follow(id, null); },
    debug: () => ({ mode, n, vid, way: WAY[n], dock }),
  };
}

// ================= הארגז =================
// ארגז עץ גדול עם רצועות ברזל, המכסה נפתח, ובפנים שמיכות והעדשה. הראשית בתחתית
export function makeCrate() {
  const g = new THREE.Group(), w = mat('#6f5334', { r: 0.9, m: 0 }), w2 = mat('#5b4229', { r: 0.92, m: 0 }), ir = mat('#3c4347', { r: 0.6, m: 0.4 }), bl = mat('#7f8a5a', { r: 1, m: 0 }), bl2 = mat('#a2552f', { r: 1, m: 0 });
  const at = (o, x, y, z, p = g) => { o.position.set(x, y, z); p.add(o); return o; }, W = 1.28, H = 0.8;
  at(box(W, 0.07, W, w2), 0, 0.04, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { at(box(W, H / 4 - 0.012, 0.06, i % 2 ? w : w2), 0, 0.1 + (i + 0.5) * H / 4, s * W / 2); at(box(0.06, H / 4 - 0.012, W, i % 2 ? w2 : w), s * W / 2, 0.1 + (i + 0.5) * H / 4, 0); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) at(box(0.12, H + 0.1, 0.12, ir), x * W / 2, H / 2 + 0.06, z * W / 2);
  const lid = new THREE.Group(); at(box(W + 0.1, 0.08, W + 0.1, w), 0, 0.04, W / 2, lid); for (const x of [-0.4, 0.4]) at(box(0.09, 0.1, W + 0.14, ir), x, 0.045, W / 2, lid); lid.position.set(0, H + 0.12, -W / 2); g.add(lid);
  const inn = new THREE.Group(); at(box(W - 0.12, 0.24, W - 0.12, bl), 0, 0.55, 0, inn); for (const [x, z, r] of [[-0.4, 0.1, 0.3], [0.38, -0.2, -0.4], [0.05, 0.42, 0.1], [-0.1, -0.44, 0.7]]) { const q = at(box(0.42, 0.16, 0.3, bl2), x, 0.72, z, inn); q.rotation.set(0.2, r, 0.15); } g.add(inn);
  const lens = makeLens(); lens.scale.setScalar(0.86); lens.position.y = 0.1; lens.visible = false; g.add(lens);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 12), ir); at(ring, 0, H + 0.3, 0);
  // רצועות ההרמה
  const own = [ring.geometry, ...lens.userData.own];
  return { g, lens, inn, open(q) { lid.rotation.x = -q * 1.95; ring.visible = q < 0.02; }, top: H + 0.34, dispose() { g.removeFromParent(); for (const x of own) x.dispose(); } };
}

const TOP_Y = -1.5, BED = -15.9, SNAG = -8.3;
function liftStage(k) {
  const { E, M, st } = k, T = tools(k), c = {}, S = {};
  let mode = 'start', booted = false, vid = null, D = null, crate = null, line = null, mast = null, spray = null, under = false, y = BED, vy = 0, ten = 0, pt = 0, side = 0, sv = 0, slips = 0, freed = false, tm = 0, cam = null, auto = false, idle = 0, held = false, ww = 0, sw = 0, g0 = null, dirt = '';
  const home = { x: START.x - 1.8, z: START.z - 2.5 }; // במערכת הצלילה: מתחת לסירה
  function boot() {
    booted = true; noYoni(E, M); D = diveOf(k); D.buildAll();
    vid = getBoat(k); spray = scoped(E, M, 'spray', () => createSpray(E));
    const d = st.stgData; if (d) { y = Number.isFinite(d.y) ? clamp(d.y, BED, TOP_Y) : BED; freed = !!d.f; slips = d.s | 0; }
    k.lock(true); k.cinema(true); T.fade(true, 1);
    k.V.teleport(vid, { x: AT.x, z: AT.z, heading: HEAD }); k.V.setControls(vid, { brake: 1 });
    if (E.pos().vid !== vid) { if (E.pos().vid) k.P.exit(true); k.P.enter(vid, true); }
    crew(k, vid); scoped(E, M, 'davit', () => createRig(davitGeo(), 'davit')).ensure(E, vid);
    crate = makeCrate(); k.onDispose(() => crate.dispose()); crate.open(0); crate.g.scale.setScalar(1.05);
    line = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1, 6), new THREE.MeshStandardMaterial({ color: 0xd9c79a, roughness: 0.9 })); line.userData.free = true;
    // התורן השבור: מוט אלכסוני עם שאריות חבלים, מעל המקום שממנו עולה הארגז
    mast = new THREE.Group(); const wd = mat('#5a432c', { r: 0.95, m: 0 }), rp = mat('#a8946a', { r: 1, m: 0 });
    const m = cyl(0.27, 11, wd, 9); m.rotation.z = Math.PI / 2 - 0.2; mast.add(m); const y1 = cyl(0.14, 4.2, wd, 7); y1.position.set(1.4, 0.4, 0); y1.rotation.x = Math.PI / 2 - 0.3; mast.add(y1); const nest = cyl(0.62, 0.5, wd, 10); nest.position.set(-2.6, -0.5, 0); nest.rotation.z = -0.2; mast.add(nest);
    for (let i = 0; i < 5; i++) { const r = cyl(0.03, 2.4 + i * 0.4, rp, 5); r.position.set(-0.6 + i * 0.75, -1.1 - i * 0.1, 0.12 * (i % 2 ? 1 : -1)); r.rotation.z = 0.12 * (i - 2); mast.add(r); }
    mast.position.set(home.x + 0.5, SNAG + 2.15, home.z + 0.75); D.root.add(mast); k.onDispose(() => mast.removeFromParent());
    mode = 'talk'; st.phase = 'talk'; k.after(0.3, () => T.fade(false, 500));
    if (d) { T.mark('start'); k.after(0.2, dive); } else T.say('start', () => T.blink(dive));
  }
  const layer = (o, n) => o.traverse((q) => { q.layers.set(n); if (q.isMesh) q.castShadow = false; });
  function dive() {
    under = true; interior(E, D, true, S); cam = null; mode = 'lift'; st.phase = 'lift' + (freed ? 2 : 1);
    D.root.add(crate.g, line); layer(crate.g, DIVE_LAYER); layer(mast, DIVE_LAYER); line.layers.set(DIVE_LAYER); T.fade(false, 400); k.dirty();
  }
  function surface() {
    if (!under) return; under = false; interior(E, D, false, S); try { E.api('ui').cine(!k.dead); } catch { /* */ } showMeter('rope', null);
  }
  const people = (n) => { const r = k.group().parent && k.group().parent.getObjectByName('npc-gideon'); if (r) r.traverse((q) => q.layers.set(n)); };
  // --- הזרם: כל 5 שנ' מושך 1.9 שנ', ורואים אותו רגע לפני
  const wave = () => { const q = pt % 5.2; return { on: q > 3.3, soon: q > 2.5 && q <= 3.3, k: q > 3.3 ? Math.sin((q - 3.3) / 1.9 * Math.PI) : 0 }; };
  function lift(dt) {
    const w = wave(); pt += dt; idle += dt;
    const dn = !!E.actionDown(); if (dn) { auto = false; idle = 0; }
    held = dn || auto;
    if (idle > 45) auto = !w.on && !w.soon; // לא נוגעים במקשים: נחום מפעיל את הכננת בעצמו, לאט
    const want = (held ? 0.42 : 0.12) + w.k * (held ? 0.85 : 0.1);
    ten = lerp(ten, want, 1 - Math.exp(-dt * 3.4));
    vy = lerp(vy, held ? (auto ? 0.8 : 1.25) * (1 - w.k * 0.75) : -0.08, 1 - Math.exp(-dt * 3)); y = clamp(y + vy * dt, BED, TOP_Y);
    sv += ((w.k * 2.1 - side) * 2.2 - sv * 1.3) * dt; side += sv * dt;
    if (w.on && !w.was && held && !k.busy()) T.say('now', null, 9);
    if (ten > 0.97) { // החבל מחליק
      slips++; mode = 'slip'; tm = 0; auto = false; k.sound('clank'); sfx(E, 'reel', 0.7); T.say('slip', null, 14); k.dirty();
    }
    if ((k._r = (k._r || 0) + (held ? dt : 0)) > 0.5) { k._r = 0; sfx(E, 'reel', 0.3); }
    if (!freed && y >= SNAG) snag();
    if (freed && y >= TOP_Y - 0.01) up();
    const col = ten > 0.8 ? '#e5533d' : ten > 0.6 ? '#f2b33a' : '#5cc87a';
    showMeter('rope', { label: 'מתח החבל', k: clamp(ten), color: col, hint: w.on || w.soon ? 'הזרם מושך: תרפה!' : 'החזק F והרם' });
  }
  function snag() {
    mode = 'snag'; st.phase = 'snag'; y = SNAG; vy = 0; showMeter('rope', null); k.sound('bump'); T.hint([], null); k.dirty(); tm = 0;
    k.after(1.6, () => T.blink(() => { // למעלה, על הסירה
      surface(); mode = 'suit'; cam = null; g0 = null;
      T.say('snag', () => { mode = 'jump'; tm = 0; if (k.N) k.N.gesture('gideon', 'brace', 1); k.dirty(); });
    }));
  }
  function free() { // הארגז משתחרר, וגדעון עולה
    freed = true; k.sound('clank'); D.root.traverse(() => {}); T.say('free'); crew(k, vid, { only: 'gideon' }); people(0); mode = 'lift'; st.phase = 'lift2'; pt = 0; ten = 0.1; tm = 0; cam = null; y = SNAG + 0.15; mast.rotation.z = 0.5; k.dirty();
  }
  function up() {
    mode = 'up'; showMeter('rope', null); T.hint([], null); k.dirty();
    T.blink(() => { surface(); crate.g.removeFromParent(); line.removeFromParent(); layer(crate.g, 0); line.layers.set(0); k.add(crate.g); k.add(line); ww = 0; sw = 0; mode = 'davit'; cam = null; k.sound('splash'); T.say('up'); });
  }
  // הכננת על הסירה: הארגז עולה מהמים, מסתובב פנימה ונוחת מאחור
  function davit(dt) {
    ww = Math.min(1, ww + dt / 3.2); if (ww >= 1) sw = Math.min(1, sw + dt / 1.7);
    const q = smooth(sw), tip = onBoat(E, vid, lerp(DAVIT.tip[0], 0.1, q), DAVIT.tip[1] + 0.35 * q, lerp(DAVIT.tip[2], 2.1, q)), b = onBoat(E, vid, lerp(DAVIT.tip[0], 0, q), lerp(lerp(-1.4, 1.95, smooth(ww)), STERN.y, clamp((q - 0.5) / 0.5)), lerp(DAVIT.tip[2] + 0.35, STERN.z + 0.1, q)), sg = 0.1 * Math.sin(k.t * 2.1) * (1 - q);
    crate.g.position.set(b.x + sg, b.y, b.z); crate.g.rotation.set(0, -HEAD + 0.3 * (1 - q), sg * 0.6);
    rope(tip, { x: b.x + sg, y: b.y + crate.top, z: b.z }); line.visible = sw < 0.98;
    if (b.y > 0) { spray.drip(b.x, b.y, b.z); if (!c.out) { c.out = true; spray.burst(b.x, 0.1, b.z, 40, 1.2); k.sound('splash'); } }
    if (sw >= 1) { if (!c.land) { c.land = true; k.sound('bump'); spray.burst(b.x, b.y, b.z, 14, 0.5); } if ((tm += dt) > 1.6 && !k.busy()) return true; if (tm > 8) return true; } else tm = 0;
    return false;
  }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0);
  function rope(a, b) { A.set(a.x, a.y, a.z); B.set(b.x, b.y, b.z); const L = A.distanceTo(B) || 1; line.position.copy(A).add(B).multiplyScalar(0.5); line.scale.set(1, L, 1); line.quaternion.setFromUnitVectors(U, A.sub(B).multiplyScalar(1 / L)); }
  // מצלמות
  const W = (p) => ({ x: WRECK.x + p.x, y: p.y, z: WRECK.z + p.z });
  function shoot(a, l, fov, e = 0.06) { if (!cam) cam = { a: { ...a }, l: { ...l }, f: fov }; for (const q of ['x', 'y', 'z']) { cam.a[q] = lerp(cam.a[q], a[q], e); cam.l[q] = lerp(cam.l[q], l[q], e); } T.hold({ x: cam.a.x, y: cam.a.y, z: cam.a.z, lx: cam.l.x, ly: cam.l.y, lz: cam.l.z, fov }); }
  const onDeck = (a, l, fov, e) => shoot(onBoat(E, vid, ...a), onBoat(E, vid, ...l), fov, e);
  return {
    tick(dt) {
      if (!booted) boot();
      sea(k, c, dt); spray.tick(dt); scoped(E, M, 'davit', () => createRig(davitGeo(), 'davit')).ensure(E, vid);
      if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      if (mode === 'talk') onDeck([-2.9, 2.6, -3.4], [0.1, 1.75, 0.7], 46, 1); // מלפנים: רואים את הפנים של שניהם
      if (under) {
        const w = wave();
        if (mode === 'lift') lift(dt);
        else if (mode === 'slip') { tm += dt; ten = lerp(ten, 0.05, dt * 6); y = Math.max(freed ? SNAG + 0.1 : BED, y - dt * 2.4 * Math.max(0, 1 - tm / 1.2)); showMeter('rope', { label: 'מתח החבל', k: ten, color: '#5cc87a', hint: 'החבל החליק. עוד רגע ממשיכים' }); if (tm > 1.3) { mode = 'lift'; pt = 0; k.dirty(); } } else if (mode === 'free') {
          tm += dt; if (tm > 4.4) free();
        }
        if (!under) return 'hold';
        const sh = mode === 'snag' || mode === 'free' ? 0.05 * Math.sin(k.t * 17) : ten > 0.7 ? 0.03 * Math.sin(k.t * 40) : 0, p = { x: home.x + side + sh, y, z: home.z + side * 0.25 };
        crate.g.position.set(p.x, p.y, p.z); crate.g.rotation.set(0.05 * Math.sin(k.t), 0.5 + 0.3 * Math.sin(k.t * 0.4), clamp(sv * 0.12, -0.3, 0.3) + (mode === 'snag' ? 0.16 : 0));
        D.tick(dt, { x: p.x, y: p.y + 1, z: p.z }, { silt: y < BED + 1.4 ? 0.25 : 0, lift: 1, burst: true, mouth: mode === 'free' ? { x: p.x - 0.9, y: p.y + 2.4, z: p.z } : { x: p.x, y: p.y + 0.9, z: p.z } });
        D.hook.visible = D.rope.visible = false; D.boat.position.set(home.x + side * 0.12, 0.05 * Math.sin(k.t), home.z);
        rope({ x: D.boat.position.x + 0.3, y: 0, z: home.z + 1 }, { x: p.x, y: p.y + crate.top * 1.05, z: p.z }); line.scale.x = line.scale.z = 1 + ten * 0.8;
        // הזרם: העשב והדגים כבר זזים; חוטי קצף עוברים מול המצלמה
        streaks(dt, w, p);
        const hi = clamp((y - BED) / (TOP_Y - BED)); shoot(W({ x: p.x * 0.5 + home.x * 0.5 - 1.2, y: p.y + 1.9 - hi * 1.2, z: home.z - 8.4 }), W({ x: p.x * 0.6 + home.x * 0.4, y: p.y + 1.7 + (1 - hi) * 0.7, z: home.z }), 58, 0.09);
      }
      if (mode === 'suit') onDeck([-2.4, 2.75, -1.1], [0.1, 2.05, 1.5], 46);
      if (mode === 'jump') {
        tm += dt; const N = k.N, a = onBoat(E, vid, -0.55, STERN.y, 1.35), h = HEAD - Math.PI / 2; // קופץ לשמאל
        if (!g0) { g0 = a; if (N) N.follow('gideon', () => { const q = clamp((tm - 0.5) / 0.85), o = 3.2 * q; return { x: g0.x + fx(h) * o, z: g0.z + fz(h) * o, y: g0.y + 1.5 * Math.sin(Math.min(1, q * 1.1) * Math.PI) - q * q * (g0.y + 2.4), heading: h, state: 'stand' }; }); }
        const s = { x: g0.x + fx(h) * 3, z: g0.z + fz(h) * 3 };
        if (tm > 1.22 && !c.sp) { c.sp = true; spray.burst(s.x, 0.1, s.z, 46, 1.35); k.sound('splash'); }
        onDeck([2.6, 3.0, 4.6], [-2.0, 1.2, 1.2], 52, 0.2);
        if (tm > 2.3 && !c.dn) { c.dn = true; T.blink(() => { under = true; interior(E, D, true, S); cam = null; mode = 'free'; tm = 0; if (N) N.follow('gideon', () => ({ ...W({ x: home.x + side - 1.25, y: Math.max(SNAG + 0.2, SNAG + 3.6 - tm * 2.2) + 0.08 * Math.sin(k.t * 1.7), z: home.z - 0.35 }), heading: Math.PI / 2 + 0.25, state: tm < 1.6 ? 'walk' : 'stand', speed: 1.2 })); people(DIVE_LAYER); k.after(1.7, () => { if (N) N.gesture('gideon', 'work', 3); }); }); }
      }
      if (mode === 'davit') { onDeck([-4.4, 2.7, 5.6], [0.3, 1.5, 2.6], 46); if (davit(dt)) return 'done'; }
      if (mode === 'lift') { const w = wave(); const o = w.on || w.soon ? 'w' : 'g'; if (o !== dirt) { dirt = o; k.dirty(); } }
      return 'hold';
    },
    interact: () => mode === 'lift',
    target: () => null,
    objective() { if (mode !== 'lift' && mode !== 'slip') return mode === 'davit' || mode === 'up' ? 'הארגז עולה' : mode === 'talk' ? 'נחום מכין את הכננת' : 'הארגז נתפס בתורן'; const w = wave(); return w.on || w.soon ? 'הזרם מושך: שחרר את F' : `F — החזק: הרם את הארגז · ${Math.round(clamp((y - BED) / (TOP_Y - BED)) * 100)}%`; },
    save: () => (mode === 'talk' || mode === 'start' ? null : { y: Math.min(y, TOP_Y - 0.6), f: freed || mode === 'free' ? 1 : 0, s: slips }),
    load(d) { if (!booted || mode === 'lift') { if (booted) { y = d.y; freed = !!d.f; } return; } y = d.y; freed = !!d.f; T.mark('start'); if (mode === 'talk') T.blink(dive); },
    exit() { surface(); try { E.api('ui').cine(false); } catch { /* */ } people(0); showMeter('rope', null); if (st2) { st2.removeFromParent(); st2.geometry.dispose(); st2.material.dispose(); } if (k.N) for (const id of ['nahum', 'gideon']) k.N.follow(id, null); },
    debug: () => ({ mode, y, ten, wave: wave(), freed, slips }),
  };
  // פסים בהירים שזורמים לצד בזמן שהים מושך
  var st2; // eslint-disable-line no-var
  function streaks(dt, w, p) {
    if (!st2) { const g = new THREE.PlaneGeometry(1.7, 0.035), n = 34; st2 = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xbfeef0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), n); st2.frustumCulled = false; st2.renderOrder = 8; st2.layers.set(DIVE_LAYER); st2.userData.q = Array.from({ length: n }, (_, i) => ({ x: (i * 7.31) % 16 - 8, y: (i * 3.17) % 9 - 4, z: (i * 1.93) % 7 - 5, v: 5 + (i * 1.7) % 4 })); D.root.add(st2); }
    st2.material.opacity = lerp(st2.material.opacity, w.on ? 0.6 : w.soon ? 0.35 : 0, dt * 6); const m = new THREE.Matrix4();
    st2.userData.q.forEach((q, i) => { q.x += q.v * dt; if (q.x > 8) q.x -= 16; m.setPosition(p.x + q.x, p.y + 1 + q.y, home.z + q.z); st2.setMatrixAt(i, m); }); st2.instanceMatrix.needsUpdate = true;
  }
}

// ================= הארגז נפתח =================
function openStage(k) {
  const { E, M, s, st } = k, T = tools(k), c = {};
  let booted = false, vid = null, crate = null, t = 0, op = 0, up = 0, done = false, li = 0, gl = null, last = null;
  function boot() {
    booted = true; noYoni(E, M); vid = getBoat(k); k.lock(true); k.cinema(true);
    k.V.teleport(vid, { x: AT.x, z: AT.z, heading: HEAD }); k.V.setControls(vid, { brake: 1 });
    if (E.pos().vid !== vid) { if (E.pos().vid) k.P.exit(true); k.P.teleport(AT.x, AT.z, HEAD); k.P.enter(vid, true); } // הוא נשאר בסירה כל הזמן; הבובה עומדת ליד הארגז
    crate = makeCrate(); k.add(crate.g); k.onDispose(() => crate.dispose()); crate.lens.visible = true; crate.lens.position.y = 0.0;
    gl = glow(0xffe9b0, 3, 0); k.add(gl);
    // יוסף מימין לארגז, גדעון משמאל, נחום ליד ההגה
    crew(k, vid, { only: 'nahum' }); k.npc('gideon', { x: AT.x, z: AT.z, h: 0 }, { force: false });
    if (k.N) { k.N.follow('gideon', () => ({ vid, lx: -1.02, ly: STERN.y, lz: 0.72, lh: Math.PI * 0.86, stand: true })); k.N.follow('nahum', () => ({ vid, lx: 0.05, ly: STERN.y, lz: 0.25, lh: Math.PI, stand: true })); }
    st.phase = 'open'; T.fade(true, 1); k.after(0.35, () => T.fade(false, 600)); k.sound('clank');
    k.after(1.1, () => { li = 1; k.sound('doorOpen'); });
    k.after(2.4, () => k.dialogue(s.lines, { cam: false, onLine(id) { last = id; if (id === 'm34.21') li = 2; }, then() { done = true; } }));
  }
  return {
    tick(dt) {
      if (!booted) boot();
      sea(k, c, dt); t += dt;
      const q = onBoat(E, vid, STERN.x, STERN.y, STERN.z + 0.1), me = onBoat(E, vid, 0.98, STERN.y, 0.9);
      k.P.puppet({ x: me.x, y: me.y, z: me.z, heading: HEAD + Math.PI * 1.18, speed: 0, visible: true });
      if (li >= 1) op = Math.min(1, op + dt / 1.1); if (li >= 1 && op > 0.7) up = Math.min(1, up + dt / 2.2);
      crate.g.position.set(q.x, q.y, q.z); crate.g.rotation.y = -HEAD - Math.PI / 2; crate.open(smooth(op)); const u = smooth(up); crate.lens.position.y = 0.0 + u * 0.46; crate.lens.rotation.y = t * 0.25; crate.inn.position.y = -u * 0.12; crate.lens.userData.glow(0.12 * u);
      gl.position.set(q.x, q.y + 1.1, q.z); gl.material.opacity = 0.28 * u;
      const z = last === 'm34.22' ? 0.9 : last === 'm34.23' || last === 'm34.24' || last === 'm34.25' ? 0 : smooth(clamp((t - 1.5) / 4)) * 0.75, a = onBoat(E, vid, lerp(-2.6, -1.35, z), lerp(3.0, 2.75, z), lerp(5.6, 4.0, z)), l = onBoat(E, vid, 0.1, lerp(1.85, 1.95, z), lerp(1.0, 1.5, z));
      const who = last === 'm34.22' || last === 'm34.24' ? [[3.4, 2.8, 2.5], [0.95, 2.4, 0.85]] : last === 'm34.23' || last === 'm34.25' ? [[-2.6, 3.35, 3.1], [0.02, 2.4, 0.3]] : null; // הפתק והשיחה: הפנים של מי שמדבר, ולא מאחורי העדשה
      if (who) { const c1 = onBoat(E, vid, ...who[0]), c2 = onBoat(E, vid, ...who[1]); T.hold({ ...c1, lx: c2.x, ly: c2.y, lz: c2.z, fov: 40 }); } else T.hold({ ...a, lx: l.x, ly: l.y, lz: l.z, fov: lerp(50, 42, z) });
      if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      return done ? 'done' : 'hold';
    },
    target: () => null, objective: () => 'פתח את הארגז',
    exit() { k.P.puppet(null); if (k.N) for (const id of ['nahum', 'gideon']) k.N.follow(id, null); if (vid && k.vehicle(vid) && !E.pos().vid) k.P.enter(vid, true); },
    debug: () => ({ mode: 'open', t }),
  };
}
export const STAGES = { m34_sail: seen(sailStage), m34_lift: seen(liftStage), m34_open: seen(openStage) };
void wrap; void SHIP_M; void seaMaterial;
