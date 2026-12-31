// המתאם של הסצנות במגדלור (m24.s2, m28.s2, m30.s3) אל החדר עצמו — city/rooms/lighthouse.js (מכונה 64). אין כאן קירות או מנגנון.
// שימוש בבמה:   const L = lighthouseRoom(k);           // k — הערכה (ch56_kit.js). נכנסים ויוצאים בהליכה דרך הדלת, בלי מקש
//   L.A.<עוגן>      {x, y, z, h} — h הכיוון שאליו פונים בעמידה שם (mech / cell / lever / window / lamp — החפץ עצמו, h אל תוך החדר)
//   L.inside(p?)    השחקן (או נקודה) בפנים · L.way() — המטרה הבאה בדרך פנימה: הדלת מבחוץ, ואז null כשבפנים · L.wayOut() — אותו דבר החוצה
//   L.gear(on)      הגלגל הראשי במקום / חסר · L.spin(speed) — רדיאן לשנייה (0 — עוצר) · L.angle(a) — זווית ישירה (סיבוב ביד)
//   L.cell(k)       דלתית התא הסודי 0..1 · L.lever(k) — הידית האדומה 0..1 · L.lamp(on) — מנורת עבודה חלשה (לא האור של המגדלור)
//   L.headlights(k) אור פנסי מכונית שנכנס מהחלון 0..1 · L.prints(on) — עקבות רטובות מהדלת למנגנון
//   L.gearAt({x,y,z,yaw}) הגלגל הראשי מחוץ לציר (רצפה A.gearFloor, כננת A.hoist, הציר A.gearSlot) · null — חוזר לציר
//   L.rel(r, f)     נקודה על הרצפה יחסית לגלגל הראשי (r ימינה, f אל תוך החדר) · L.show(o) — חפץ שלא בקבוצת הבמה, שייראה גם בחדר האמיתי
//   L.shot(name)    צילומים מוכנים ל-k.cam: 'wide' | 'mech' | 'lift' | 'cell' | 'lever' | 'window' | 'door' (בתוך החדר, מתחת לתקרה)
// המתאם נשאר בין שלבים (הבמה הבאה קוראת שוב ל-lighthouseRoom), ונמחק כשאין במה שמשתמשת בו והשחקן בחוץ.
// דמויות בפנים: רק מעמידים (k.npc עם A.standShabtai), בלי הליכה. השומר והילד של החדר מוסתרים כל עוד יש במה.
// האור של המגדל לא כאן: lighthouse_test — הבהוב של 5 שנ', lighthouse_lit — דולק (החדר קורא את הדגלים לבד).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addFx, removeFx, groundY, headingOf } from '../jobs/fx.js';

export const TOWER = { x: 196, z: 2050, r: 5.6, out: 7.25, poi: 'lighthouse' };

// ---------- אפייה: כל התפאורה ברשת אחת, צבע לכל קודקוד כולל אור הפנסים ----------
// mesh(חומר) — נאפה מיד · mesh(חומר, later) — רשת ריקה, והאפייה נכנסת לתור later (פונקציות, אחת לצעד), ~150 גופים בצעד, בלי עצירה
const FLAT = new WeakMap(); // גאומטריה → בלי אינדקס (המערכים לקריאה בלבד)
const flatOf = (geo) => { let f = FLAT.get(geo); if (!f) { const g = geo.index ? geo.toNonIndexed() : geo; f = { p: g.attributes.position.array, n: g.attributes.normal.array }; FLAT.set(geo, f); } return f; };
export function baker(lights = [], amb = 0.1) {
  const jobs = [], c = new THREE.Color(), nm = new THREE.Matrix3(), ID = new THREE.Matrix4();
  let verts = 0;
  // לקודקודים של כל הגופים מ-i0 עד i1: מיקום, כיוון, וצבע כפול האור של המנורות
  function fill(P, N, C, i0, i1, at) {
    for (let j = i0; j < i1; j++) {
      const { f, r, g, b, m, flat, glow } = jobs[j], e = (m || ID).elements, q = nm.getNormalMatrix(m || ID).elements;
      for (let i = 0; i < f.p.length; i += 3, at += 3) {
        const a = f.p[i], d = f.p[i + 1], h = f.p[i + 2], u = f.n[i], v = f.n[i + 1], w = f.n[i + 2];
        const x = e[0] * a + e[4] * d + e[8] * h + e[12], y = e[1] * a + e[5] * d + e[9] * h + e[13], z = e[2] * a + e[6] * d + e[10] * h + e[14];
        let nx = q[0] * u + q[3] * v + q[6] * w, ny = q[1] * u + q[4] * v + q[7] * w, nz = q[2] * u + q[5] * v + q[8] * w;
        const L = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= L; ny /= L; nz /= L;
        P[at] = x; P[at + 1] = y; P[at + 2] = z; N[at] = nx; N[at + 1] = ny; N[at + 2] = nz;
        if (glow) { C[at] = r * glow; C[at + 1] = g * glow; C[at + 2] = b * glow; continue; }
        let l = 0.6;
        if (!flat) {
          l = amb + 0.04 * ny;
          for (const o of lights) { const dx = o.x - x, dy = o.y - y, dz = o.z - z, dd = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.01; l += (o.k * (0.25 + 0.75 * Math.max(0, (nx * dx + ny * dy + nz * dz) / dd))) / (0.62 + dd * dd * 0.27); }
          l = Math.min(1.25, l);
        }
        C[at] = r * l * 1.06; C[at + 1] = g * l * 0.92; C[at + 2] = b * l * 0.72;
      }
    }
    return at;
  }
  return {
    add(geo, color, m, o = {}) { const f = flatOf(geo); c.set(color); jobs.push({ f, r: c.r, g: c.g, b: c.b, m: m || null, flat: !!o.flat, glow: o.glow || 0 }); verts += f.p.length; },
    mesh(material, later) {
      const geo = new THREE.BufferGeometry(), P = new Float32Array(verts), N = new Float32Array(verts), C = new Float32Array(verts), m = new THREE.Mesh(geo, material);
      m.userData.free = true; m.castShadow = false; m.receiveShadow = false;
      const end = () => { geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); geo.computeBoundingSphere(); m.visible = true; jobs.length = 0; };
      if (!later) { fill(P, N, C, 0, jobs.length, 0); end(); return m; }
      let i = 0, at = 0; m.visible = false;
      later.push(() => { const j = Math.min(jobs.length, i + 150); at = fill(P, N, C, i, j, at); i = j; if (i < jobs.length) return true; end(); return false; });
      return m;
    },
  };
}
export const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
// פאה מ-4 נקודות (הסדר: נגד כיוון השעון כשמסתכלים עליה)
export function quad(a, b, c, d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3));
  g.computeVertexNormals();
  return g;
}

// ---------- התנגשות לרהיט של במה (שולחן ברחוב): מוסיף קופסאות ל-city.collidersNear. מחזיר ביטול ----------
// c: { x, z, r (רדיוס ההשפעה), boxes: [{minX,maxX,minZ,maxZ,h}] }
export function solid(E, c) {
  const C = E.api('city'); void C.collidersNear;
  const orig = C.collidersNear, out = [];
  const near = function (x, z, r = 10, only) {
    const l = orig.call(C, x, z, r, only);
    if (only === 'rail' || Math.abs(x - c.x) >= c.r + r || Math.abs(z - c.z) >= c.r + r) return l;
    out.length = 0; for (const b of l) out.push(b); for (const b of c.boxes) out.push(b);
    return out;
  };
  C.collidersNear = near;
  return () => { if (C.collidersNear === near) C.collidersNear = orig; };
}

// ---------- תפאורה שנשארת בין שלבים ----------
// later: [פונקציות] — בנייה בפריסה: אחת בכל צעד; פונקציה שמחזירה true נקראת שוב. ready(k, o, f) — f כשהכול בנוי
// persist(key, k, make): make(k) → { at:{x,z}, far, destroy(), tick?(dt), later? }. הבמה הבאה עם אותו key מקבלת את אותו עצם; כשאין במה — נמחק כשהשחקן מתרחק
const KEPT = new Map();
export function keptReset() { for (const o of [...KEPT.values()]) if (!o.owner) o.drop(); }
export function persist(key, k, make) {
  let o = KEPT.get(key);
  if (!o) {
    o = make(k);
    KEPT.set(key, o);
    o.drop = () => { removeFx(fxo); KEPT.delete(key); if (o.later) o.later.length = 0; o.destroy(); };
    const E = k.E;
    const fxo = addFx({ frame(dt) {
      if (o.tick) o.tick(dt);
      o.idle = o.owner ? 0 : (o.idle || 0) + dt;
      const p = E.pos();
      if (o.idle > 1.2 && Math.hypot(p.x - o.at.x, p.z - o.at.z) > o.far) o.drop();
    } });
  }
  o.owner = k;
  if (o.later && o.later.length) k.onTick(() => { const f = o.owner === k && o.later[0]; if (f && f() !== true) o.later.shift(); });
  k.onDispose(() => { if (o.owner === k) { o.owner = null; if (o.release) o.release(); } });
  return o;
}

export const built = (o) => !o.later || !o.later.length;
export function ready(k, o, f) { if (built(o)) { f(); return; } let done = false; k.onTick(() => { if (!done && built(o)) { done = true; f(); } }); }

// נקודה יחסית לציר של הגלגל הראשי, על הרצפה: r ימינה כשעומדים מולו, f מהמנגנון אל תוך החדר. עובד בשני החדרים
function relOf(A) {
  return (r, f) => { const h = A.mech.h, x = A.mech.x - Math.cos(h) * r + Math.sin(h) * f, z = A.mech.z - Math.sin(h) * r - Math.cos(h) * f; return { x, y: A.door.y, z, h: headingOf(A.mech.x - x, A.mech.z - z) }; };
}

// ---------- המתאם ----------
// בחדר אמיתי הגוף של יוסף נשאר ליד הדלת, ומה שזז הוא "הבובה". לכן, רק בזמן שהוא בפנים: E.pos מחזיר את המקום שבחדר, player.teleport
// מזיז בתוך החדר, נעילת השליטה נועלת את ההליכה שם, ומצלמה שמביטה מבחוץ מחזירה לרגע את ציור העיר. הכול מוחזר כשהעצם נמחק.
// דמויות וחפצים של הבמה שעומדים בתחום החדר עוברים לשכבת הפנים (8) — מבחוץ לא רואים אותם. x,z של החדר הם קואורדינטות עולם רגילות.
const INNER = 8, ROOM_ID = 'lighthouse';
function build(k) {
  const E = k.E, RM = E.api('city').rooms(), P = E.api('player'), RD = E.api('render'), pl = RM.places().find((q) => q.id === ROOM_ID), door = RM.door(ROOM_ID);
  const X = pl.x, Z = pl.z, root = new THREE.Group(), ids = new Set(), shown = new Set(), own = [];
  const want = { gear: null, at: null, lamp: 0, cell: 0, lever: 0, spin: 0, ang: null, hl: 0, prints: false };
  let F = groundY(E, door.wx + 1.7, door.wz), R = null, beam = null, prints = null, ext = false, locked = false, wasIn = false, back = 0, doorT = 0, out = false;
  const W = (x, y, z, h) => ({ x: X + x, y: F + y, z: Z + z, h });
  const A = {
    outside: { x: door.x, y: F, z: door.z, h: door.heading }, door: W(0, 0, -1.5, 0), mech: W(1.15, 1.5, -8.28, Math.PI), cell: W(-1.02, 1.72, -8.7, Math.PI), lever: W(2.55, 1.6, -7, Math.PI),
    lamp: W(-0.2, 2.2, -7.9, Math.PI), window: W(4.35, 2.3, -4.5, -Math.PI / 2),
    standYosef: W(0.45, 0, -7.1, 0.45), standShabtai: W(1.75, 0, -7.2, -0.6), standLever: W(2.45, 0, -6.25, 0), standWindow: W(2.75, 0, -4.5, Math.PI / 2), standLift: W(0.55, 0, -5.7, 0.6), gearFloor: W(1.15, 0.6, -6.6, Math.PI), gearSlot: W(1.15, 1.5, -8.28, Math.PI), hoist: W(1.15, 4.05, -7.9, Math.PI), standCell: W(-0.4, 0, -7.4, -0.5), waitLever: W(0.5, 0, -5.9, headingOf(2, -1.1)),
  };
  const sh = (a, b, fov) => ({ x: X + a[0], y: F + a[1], z: Z + a[2], lx: X + b[0], ly: F + b[1], lz: Z + b[2], fov });
  const SHOTS = {
    wide: [[2.9, 2.1, -1.7], [-0.1, 1.25, -8.2], 62], mech: [[1.75, 1.85, -4.9], [0.55, 1.42, -8.3], 54], cell: [[-1.75, 1.98, -7.15], [-0.95, 1.66, -8.6], 50],
    lift: [[2.9, 1.9, -4.7], [0.75, 1.4, -7.6], 56], lever: [[0.9, 1.75, -4.9], [2.5, 1.2, -7.0], 48], window: [[0.6, 1.8, -5.6], [4.3, 1.7, -4.2], 54], door: [[1.2, 1.85, -6.4], [0, 1.0, 0], 58],
  };
  const inBox = (x, z) => x > X - 4.6 && x < X + 4.6 && z > Z - 9.1 && z < Z + 0.1;
  const inside = () => RM.building() === ROOM_ID;
  const apply = () => {
    if (!R || !R.mech) return;
    const M = R.mech; if (want.gear != null && M.state().gear !== want.gear) M.gear(want.gear); if (want.at) M.gearAt(want.at); M.cell(want.cell); M.lever(want.lever);
    if (want.ang != null) { M.spin(0); R.lh.v = 0; M.turn(want.ang - R.lh.A); } else M.spin(want.spin);
    if (beam) { beam.visible = want.hl > 0.01; beam.material.opacity = 0.3 * want.hl; } if (prints) prints.visible = want.prints;
  };
  // אור פנסים בחלון המזרחי ועל הרצפה, ועקבות רטובות מהדלת אל המנגנון
  function extras(r) {
    const bm = new THREE.MeshBasicMaterial({ color: 0xfff0cc, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); own.push(bm);
    // שני כתמי אור רכים (בהירים במרכז, נעלמים בשוליים): על החלון, ועל הרצפה מולו
    const P = [], C = [], tri = (...v) => { for (const [x, y, z, c] of v) { P.push(x, y, z); C.push(c, c, c); } };
    const spot = (at, m) => { for (let r = 0; r < 4; r++) for (let i = 0; i < 24; i++) { const v = (q, u) => { const an = (u / 24) * Math.PI * 2, w = (1 - q / 4) ** 2; return [...at((q / 4) * Math.cos(an), (q / 4) * Math.sin(an)), m * w]; }; tri(v(r, i), v(r + 1, i), v(r + 1, i + 1), v(r, i), v(r + 1, i + 1), v(r, i + 1)); } };
    spot((a, b) => [4.34, 2.18 + b * 1.15, -4.5 + a * 1.0], 2.4); spot((a, b) => [-0.6 + a * 2.6, 0.02, -5.1 + b * 1.3], 0.9);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); own.push(g);
    beam = r.add(new THREE.Mesh(g, bm), { x: 0, y: 0, z: 0, storey: 0 }); beam.renderOrder = 7;
    const pm = new THREE.MeshBasicMaterial({ color: 0x0b0d10, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); own.push(pm);
    const pg = [], c = new THREE.CircleGeometry(0.5, 12);
    for (let i = 0; i < 12; i++) { const z = -0.5 - i * 0.58, x = (i % 2 ? 0.13 : -0.13) - Math.max(0, i - 6) * 0.09; pg.push(c.clone().applyMatrix4(M4(x, 0.012, z, -Math.PI / 2, 0, 0, 0.11, 0.21, 1)), c.clone().applyMatrix4(M4(x, 0.012, z + 0.17, -Math.PI / 2, 0, 0, 0.09, 0.1, 1))); }
    const h = mergeGeometries(pg); for (const q of pg) q.dispose(); c.dispose(); own.push(h);
    prints = r.add(new THREE.Mesh(h, pm), { x: 0, y: 0, z: 0, storey: 0 });
  }
  // העוגנים של החדר עצמו קובעים (R.B.anchors, קואורדינטות החדר); הערכים למעלה — רק עד שנכנסים. מעדכנים במקום: הבמות מחזיקות את העצמים
  function anchors(r) {
    const B = (r.B && r.B.anchors) || {}, put = (n, x, y, z, h) => { if (Number.isFinite(x + z)) Object.assign(A[n] || (A[n] = {}), W(x, y || 0, z, h ?? (A[n] ? A[n].h : 0))); };
    for (const [n, to] of [['standYosef'], ['standShabtai'], ['lever', 'standLever'], ['bay', 'standWindow'], ['gearFloor', 'standLift']]) { const a = B[n]; if (a) put(to || n, a.at[0], 0, a.at[1], a.yaw); }
    for (const [n, to] of [['mech'], ['cell'], ['lever'], ['bay', 'window'], ['gearFloor'], ['gearSlot'], ['hoist']]) { const a = B[n]; if (a && a.pos) put(to || n, ...a.pos); }
  }
  function entered(r) {
    R = r; ext = false; locked = false; beam = prints = null;
    const y = r.world3(0, 0, 0).y, d = y - F; F = L.F = y; for (const n in A) if (n !== 'outside') A[n].y += d;
    anchors(r); out = false;
    if (L.owner) settle(r); // בלי משימה — החדר כמו שהוא, עם השומר והפעולות
  }
  function settle(r) {
    // F שייך עכשיו למשימה, והשומר והילד לא עומדים באמצע הסצנה
    for (const a of ['crank', 'cell', 'lever', 'log', 'tea', 'engine', 'up']) r.removeAction(a);
    if (r.mech) r.mech.people(false); out = false;
    extras(r); apply(); L.owner.dirty();
  }
  // ---- עטיפות: רק בזמן שהוא בפנים ----
  const pos0 = E.pos, q0 = {};
  E.pos = () => { const w = inside() && RM.where(); return w ? Object.assign(q0, pos0(), { x: w.x, y: w.y, z: w.z, heading: w.heading, vid: null, kmh: 0 }) : pos0(); };
  const wrap = {}, keep = {};
  for (const n of ['teleport', 'setControlEnabled', 'cameraCut']) { void P[n]; keep[n] = P[n]; }
  wrap.teleport = (x, z, h, ...o) => {
    if (inside() && inBox(x, z)) { R.move({ x: x - X, z: z - Z, yaw: h ?? R.st.yaw }, 0); return true; }
    if (inside()) { const lk = locked; RM.load(null); if (lk) keep.setControlEnabled(false); } // סוגר את החדר בלי להזיז (rooms/index.js: abandon); הבמה עוד נועלת
    return keep.teleport(x, z, h, ...o);
  };
  wrap.setControlEnabled = (on, ...o) => { if (R && inside()) { locked = !on; R.locked = locked; return true; } return keep.setControlEnabled(on, ...o); };
  const view = (out) => { if (ext === out) return; ext = out; if (inside()) RD.setInterior(out ? 0 : INNER); };
  wrap.cameraCut = (c, ...o) => {
    if (!inside()) { ext = false; return keep.cameraCut(c, ...o); }
    // חוזרים מצילום חוץ: קודם צילום בתוך החדר, ורק אז המצלמה הרגילה — אחרת היא עפה דרך הקיר
    if (!c) { if (ext) { view(false); keep.cameraCut({ ...L.shot('wide'), duration: 9, then: 'hold' }); back = 3; return true; } return keep.cameraCut(c, ...o); }
    back = 0; view(Math.hypot(c.x - X, c.z - (Z - 4.5)) > 9 || c.y > F + 5);
    return keep.cameraCut(c, ...o);
  };
  for (const n in wrap) P[n] = wrap[n];
  const layer = (o, on) => { if (!o || o.userData.lhIn === on) return; o.userData.lhIn = on; o.traverse((q) => { if (on) q.layers.set(INNER); else q.layers.set(0); }); };
  const wp = new THREE.Vector3(), inner = (o) => { o.layers.set(INNER); }; // דמות: בכל פריים, כי רמות הפירוט שלה נבנות בהמשך
  const figs = new Map(); // הרשת של דמות (player/npc: 'npc-<מזהה>')
  const figure = (id) => { let g = figs.get(id); if (!g || !g.parent) { const S = RD.scene && RD.scene(); g = (S && S.getObjectByName('npc-' + id)) || null; if (g) figs.set(id, g); else figs.delete(id); } return g; };
  function sweep() {
    const N = k.N, own2 = L.owner;
    if (N) for (const id of ids) { const n = N.get(id), g = n && figure(id); if (!g) continue; const on = inBox(n.x, n.z); if (on) { g.traverse(inner); if (inside() && Math.abs(n.y - F) > 0.02) N.spawn(id, { x: n.x, z: n.z, y: F, heading: n.heading ?? n.h ?? 0 }); } else if (g.userData.lhIn) layer(g, false); g.userData.lhIn = on; }
    const g = own2 && !own2.dead ? own2.group().children : [];
    for (const l of [g, shown]) for (const o of l) { o.getWorldPosition(wp); const on = inBox(wp.x, wp.z); if (on || o.userData.lhIn) layer(o, on); }
  }
  const L = {
    // הגלגל הראשי מחוץ לציר (על הרצפה, בכננת): {x, y, z} המרכז בקואורדינטות עולם, yaw; null — חוזר לציר
    gearAt(p) { want.at = p ? { x: p.x - X, y: p.y - F, z: p.z - Z, yaw: p.yaw || 0, roll: 0 } : null; if (R && R.mech) R.mech.gearAt(want.at); },
    A, F, root, rel: relOf(A), show(o) { if (o) shown.add(o); },
    inside, gear(on) { want.gear = on !== false; apply(); }, spin(s) { want.spin = s || 0; want.ang = null; apply(); }, angle(a) { want.ang = a; apply(); }, angleNow: () => (R && R.lh ? R.lh.A : want.ang || 0),
    cell(q) { want.cell = q; apply(); }, lever(q) { want.lever = q; apply(); }, lamp(on) { want.lamp = on === false ? 0 : 0.34; }, // מנורת עבודה: אור חם וחלש בחדר בזמן הסצנה
    // מסובב את הגלגל הגדול קדימה (sec שנ') ועוצר כשהתא הסודי ברווח שבין שני חישורים
    toCell(sec) { const g = (Math.PI * 2) / 5, a0 = L.angleNow(); let a1 = 1.48; while (a1 < a0 + 0.9) a1 += g; let u = 0; L.owner.onTick((dt) => { if (u >= 1) return; u = Math.min(1, u + dt / sec); L.angle(a0 + (a1 - a0) * u * u * (3 - 2 * u)); }); },
    // הפנס של המגדל נדלק לבד לפי הדגל lighthouse_lit
    headlights(q) { if (Math.abs(q - want.hl) > 0.004) { want.hl = q; apply(); } }, prints(on) { want.prints = on !== false; apply(); }, wind() {},
    shot: (n) => sh(...SHOTS[n]),
    way(label = 'הדלת') { return inside() || RM.state() !== 'out' ? null : { ...A.outside, radius: 1.3, label }; },
    wayOut(label = 'החוצה') { return inside() ? { ...W(0, 0, 0.9, Math.PI), radius: 0.9, label } : null; },
    at: { x: X, z: Z }, far: 14, later: [],
    bind(kk) { k = kk; const f = kk.npc; if (!kk._lh) { kk._lh = true; kk.npc = (id, ...a) => { ids.add(id); const g = f(id, ...a); sweep(); return g; }; kk.onTick(step); } if (R && inside()) { if (!beam) settle(R); else if (out) { R.mech.people(false); out = false; } } return L; },
    release() { want.spin = 0; }, tick() { sweep(); if (want.lamp && L.owner && R && R.lh && inside() && R.lh.k < want.lamp) R.lh.k = want.lamp; // החדר מחשב מ-k את כל התאורה שלו (0 חשוך, 1 המגדלור דולק)
      if (back > 0 && --back === 0 && !ext) keep.cameraCut(null); if (!L.owner && L.idle > 0.8 && !out && R && inside() && R.mech) { out = true; R.mech.people(true); } }, // הסצנה נגמרה — השומר והילד חוזרים
    destroy() {
      off(); E.pos = pos0; for (const n in wrap) if (P[n] === wrap[n]) P[n] = keep[n];
      if (inside()) { view(false); R.locked = false; if (R.mech) R.mech.people(true); }
      const N = k.N; if (N) for (const id of ids) { const g = N.get(id) && figure(id); if (g && g.userData.lhIn) N.despawn(id); }
      for (const o of [beam, prints]) if (o) o.removeFromParent(); for (const o of own) o.dispose();
    },
  };
  let wantT = 0;
  function step(dt) {
    const inn = inside();
    if (wasIn && !inn) { R = beam = prints = null; ext = false; back = 0; locked = false; if (L.owner) L.owner.dirty(); }
    wasIn = inn;
    // עומדים על הסף והדלת לא נפתחה (10 שנ') — מכניסים, ולא נתקעים. way() נקראת רק כל כמה צעדים: הבקשה תקפה חצי שנייה (אחרת המונה התאפס בכל צעד)
    if (L.wantIn) wantT = 0.6; else wantT -= dt;
    const p = pos0(), q = wantT > 0;
    if (!inn && q && !p.vid && RM.state() === 'out' && Math.hypot(p.x - A.outside.x, p.z - A.outside.z) < 2.2) { if ((doorT += dt) > 10) { doorT = 0; RM.enter(ROOM_ID, { force: true }); } } else doorT = 0;
    L.wantIn = false;
  }
  const way0 = L.way; L.way = (...a) => { const w = way0(...a); if (w) L.wantIn = true; return w; };
  const off = RM.onEnter(ROOM_ID, entered); // אם כבר בפנים — רץ מיד
  return L;
}
export const lighthouseRoom = (k) => persist(ROOM_ID, k, build).bind(k);
