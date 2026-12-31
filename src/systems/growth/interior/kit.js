// מוסך טורבו גדל — ערכת הכלים לבניית פנים (K). הכול בצבע לקודקוד (בלי טקסטורות חוץ מאטלס השלטים בקנבס), 4 רשתות:
// main (MeshStandard), glow (פסי אור, מסכים, ניאון — לא מושפע מאור), glass (שקוף), signs (אטלס אחד, SignBoard של העיר),
// ועוד חלקים נעים (מתקנים, מכונאים, במה מסתובבת) כקבוצות. הצירים המקומיים: x לאורך החזית — באותו כיוון כמו u של מסגרת החוץ (frames.js; כשהחזית צפונה: מזרחה). שימו לב: כשעומדים בפנים ומסתכלים פנימה, x חיובי בצד שמאל, z פנימה (מהדלת), y למעלה מהרצפה.
// כיוון שלטים ופנים: FACE.door — פונה אל הכניסה (‎-z), FACE.back — אל העומק (+z), FACE.left — פונה אל ‎-x, ‏FACE.right — אל +x.
import * as THREE from 'three';
import { Geo, col } from '../../city/geo.js';
import { K as KK } from '../../city/materials.js';
import { SignBoard } from '../../city/signs.js';
import { plateAtlas } from '../../vehicles/plates.js';
import { liftGeo, mechanic } from '../../city/growth/props3d.js';
import { SURF, createSurfMaterial, createSurfUniforms, createBake, applyBake, markBox, markKind, buildSortedSteps } from '../../../shared/interior_surf.js';
import { addCar, carMeshGeo, carType, carInfo } from './cars.js';

export { SURF };
export const FACE = { door: Math.PI, back: 0, left: -Math.PI / 2, right: Math.PI / 2 };
const P0 = [KK.PLAIN, 0, 3, 0];
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';
// חומר לכל רמת ציור (r4-gfx-inside2): אותה תוכנית שיידר, מפה אפויה משלה. נשמרים בין כניסות — כך התוכנית לא נזרקת ולא מתקמפלת שוב
const POOL = [];
function levelMat(i) {
  if (!POOL[i]) { const u = createSurfUniforms(); u.uGain.value = 0.84; POOL[i] = { u, mat: createSurfMaterial(u) }; }
  return POOL[i];
}
let GLASS = null;
function glassMat() { if (!GLASS) { GLASS = new THREE.MeshBasicMaterial({ color: 0xbfe0ee, transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide }); GLASS.fog = false; } return GLASS; }
// סוג החומר לפי הצבע (כשהבונה לא אמר mat): גווני העץ והקרטון של הערכה
const WOODS = new Set(['#7a5a3a', '#8a6a46', '#caa56b', '#6b4a2e', '#8a6a48', '#4a3220', '#8a5a32', '#a5794a', '#d9c59a', '#5a3a22', '#7a5230', '#b98a55', '#9c7347', '#3a2a1e', '#6b4a30', '#5a4632'].map((c) => c));
const CARDS = new Set(['#c9a24a', '#c9a26a', '#b98f55', '#c49a5a']);

// ציור טקסט לשלט: שורות (הראשונה מודגשת), רקע, מסגרת
export function textDraw(text, o = {}) {
  return (g, w, h) => {
    g.clearRect(0, 0, w, h);
    if (o.bg !== null) { g.fillStyle = o.bg || '#0a141d'; g.fillRect(0, 0, w, h); }
    if (o.frame) { g.strokeStyle = o.frame; g.lineWidth = Math.max(4, h * 0.05); g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = String(text).split('\n');
    const fs = o.size || Math.min(h * (lines.length > 1 ? 0.34 : 0.6), (w * 1.6) / Math.max(4, Math.max(...lines.map((l) => l.length))));
    lines.forEach((l, i) => {
      g.font = `${i === 0 ? 900 : 600} ${i === 0 ? fs : fs * 0.66}px ${FONT}`;
      g.fillStyle = i === 0 ? o.fg || '#F5B700' : o.fg2 || '#eaf2f8';
      g.fillText(l, w / 2, lines.length === 1 ? h / 2 : h * ((i + 0.75) / (lines.length + 0.5)));
    });
  };
}

// חלקים נעים וחפצים שנבנו עם חומר רגיל (lib.js: mbox, mcyl; טבעות ועוד) — עוברים לחומר של הפנים: הצבע לקודקודים, הסוג לפי החומר
function surfaceize(root, mat) {
  root.traverse((o) => {
    const m = o.material;
    if (!o.isMesh || !m || m === mat || m.map || m.transparent || Array.isArray(m) || o.isInstancedMesh || o.isSkinnedMesh) return;
    const g = o.geometry, n = g.attributes.position.count;
    if (!g.attributes.aPar) {
      const std = !!m.isMeshStandardMaterial, kd = std ? (m.metalness > 0.4 ? SURF.metal : SURF.paint) : SURF.glow, c = m.color, vc = m.vertexColors && g.attributes.color;
      const P = new Float32Array(n * 4); for (let i = 0; i < n; i++) P[i * 4] = kd;
      g.setAttribute('aPar', new THREE.BufferAttribute(P, 4)); g.setAttribute('aFac', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      if (!vc) { const A = new Float32Array(n * 3); for (let i = 0; i < n; i++) { A[i * 3] = c.r; A[i * 3 + 1] = c.g; A[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(A, 3)); }
    }
    o.material = mat;
  });
}
// השלטים: חומר בלי אורות, בהירות לפי הזוהר שביקשו (שלט רצפה כהה יותר) — קריא תמיד
function flatSigns(mesh) {
  const old = mesh.material, em = mesh.geometry.attributes.aEm.array, n = em.length / 2, A = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const v = Math.min(1, 0.35 + em[i * 2] * 0.95); A[i * 3] = v; A[i * 3 + 1] = v; A[i * 3 + 2] = v; }
  mesh.geometry.setAttribute('color', new THREE.BufferAttribute(A, 3));
  mesh.material = new THREE.MeshBasicMaterial({ map: old.map, vertexColors: true, alphaTest: 0.5 }); mesh.material.fog = false;
  old.dispose();
}
// הלוחיות והכיתובים של כל הרכבים ברמה — רשת אחת מאטלס הלוחיות של הרכבים (משותף — לא משחררים אותו)
let DECAL = null;
function carDecals(d) {
  if (!DECAL) { DECAL = new THREE.MeshBasicMaterial({ map: plateAtlas(), vertexColors: true, alphaTest: 0.5 }); DECAL.fog = false; }
  const g = new THREE.BufferGeometry(), n = d.P.length / 3;
  for (let i = 0; i < n * 3; i++) d.P[i] += d.N[i] * 0.006;
  g.setAttribute('position', new THREE.Float32BufferAttribute(d.P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(d.UV, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.8), 3));
  const m = new THREE.Mesh(g, DECAL); m.name = 'garage-car-decals'; m.userData.shared = true; return m;
}
// אפיית האור של רמה: תחום לפי החדרים (או הגאומטריה), מנורות, קירות, צללי מגע ואור יום
function* bakeLevel(L) { // בצעדים; מחזירה את זמן העבודה (מ"ש)
  let t0 = performance.now(), ms = 0; const rest = function* () { if (performance.now() - t0 > 5) { ms += performance.now() - t0; yield; t0 = performance.now(); } };
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, hMax = 0;
  for (const r of L.rooms) { x0 = Math.min(x0, r[0]); z0 = Math.min(z0, r[1]); x1 = Math.max(x1, r[2]); z1 = Math.max(z1, r[3]); hMax = Math.max(hMax, r[4]); }
  for (const w of L.walls) { x0 = Math.min(x0, w[0], w[2]); z0 = Math.min(z0, w[1], w[3]); x1 = Math.max(x1, w[0], w[2]); z1 = Math.max(z1, w[1], w[3]); }
  for (const l of L.lamps) { x0 = Math.min(x0, l.x); z0 = Math.min(z0, l.z); x1 = Math.max(x1, l.x); z1 = Math.max(z1, l.z); }
  if (!(x1 > x0) || !(z1 > z0)) return 0;
  const y0 = L.y0 || 0, B = createBake({ x0, z0, x1, z1, floors: [y0], cell: 0.13, max: 420 });
  const roomOf = (x, z) => { let b = null, s = 1e9; for (const r of L.rooms) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) { const a = (r[2] - r[0]) * (r[3] - r[1]); if (a < s) { s = a; b = r; } } return b; };
  for (const l of L.lamps) { B.lamp(l.x, l.z, { w: l.w, d: l.d, h: l.y - y0, I: l.I, r: Math.min(l.r, 9), room: roomOf(l.x, l.z), shape: l.shape !== false }); yield* rest(); }
  for (const w of L.walls) { B.wall(w[0], w[1], w[2], w[3], { k: w[4] }); yield* rest(); }
  for (const b of L.boxes) { B.box(b[0], b[1], b[2], b[3], { yaw: b[4], k: b[5], soft: b[6] || 0.3 }); yield* rest(); }
  for (const d of L.days) { B.day(d[0], d[1], d[2], d[3], d[4], d[5], d[6]); yield* rest(); }
  L.bake = B.build(); L.ext = [x0, z0, x1, z1];
  L.ceil = hMax || 3; applyBake(levelMat(L.i).u, L.bake, { ceil: L.ceil });
  return ms + performance.now() - t0;
}

export function createKit({ layer, stage, place }) {
  const M = { main: null, glow: null, metal: null, glass: glassMat() }; // main/glow/metal — החומר של הרמה הנוכחית (סוג החומר בקודקודים)
  // רמות ציור (אופציונלי, שלב 5 — מגדל): K.level(n) מעביר את כל הציור הבא (רשתות, שלטים, אור, חלקים נעים) לקבוצה נפרדת של רמה n; K.showLevels(n => bool) מציג רק רמות נבחרות
  // (כך בקומה אחת מצוירת רק הקומה הנוכחית). בלי K.level — רמה אחת כמו תמיד. אם השלב מגדיר K.onWalk(st) — הליבה קוראת לו בכל פריים עם מצב ההולך.
  let geo = new Geo(16384), board = new SignBoard();
  const group = new THREE.Group();
  const mkLevel = (n, g0) => ({ n, i: 0, geo: g0 || new Geo(8192), board: new SignBoard(), group: new THREE.Group(), lamps: [], boxes: [], walls: [], days: [], rooms: [] });
  const L0 = mkLevel(0, geo); L0.board = board; L0.group.name = 'level-0'; group.add(L0.group);
  let cur = L0;
  const LV = new Map([[0, L0]]);
  let gcur = L0.group;
  group.name = 'garage-interior-' + place + '-' + stage;
  const segs = [], boxes = [], anims = [], parts = new Set();
  const rooms = []; // r3-interior-cam: [x0,z0,x1,z1,h] — גובה התקרה למצלמת הפנים (ceilingAt)
  const todo = []; // עבודה שנדחתה ל-finishSteps (הציור הראשון של המסכים)
  let lightN = 0, bakeMs = 0;
  const C = (c) => (typeof c === 'string' || typeof c === 'number' ? col(c) : c);
  const useMat = () => { M.main = M.glow = M.metal = levelMat(cur.i).mat; };
  useMat();
  const kindOf = (c, o, def = SURF.paint) => (o && o.mat != null ? (typeof o.mat === 'string' ? SURF[o.mat] ?? def : o.mat) : o && o.glow ? SURF.glow : o && o.metal ? SURF.metal : typeof c === 'string' && WOODS.has(c) ? SURF.wood : typeof c === 'string' && CARDS.has(c) ? SURF.card : def);
  // צל מגע: כל חפץ שעומד על הרצפה (או נמוך מ-1.1 מ' מעליה) נרשם לאפייה
  const lvY = () => cur.y0 || 0;
  const contact = (x, y, z, hw, hd, h, yaw, o) => { if (o && (o.noAO || o.glow)) return; const ly = y - lvY(); if (ly < -0.3 || ly > 1.1 || h < 0.06 || Math.max(hw, hd) < 0.05 || (hw > 9 && hd > 9)) return; cur.boxes.push([x, z, hw, hd, yaw || 0, 0.82 * (1 - ly / 1.15) * Math.min(1, 0.35 + h * 1.2)]); };

  const K = {
    stage, place, FACE, text: textDraw,
    part(name) { parts.add(name); },
    // ---- צורות ----
    box(x, y, z, w, d, h, c, o = {}) {
      const n0 = geo.count;
      geo.box(x, y, z, w, d, h, o.yaw ? -o.yaw : 0, C(c), P0, o.noTop ? { noTop: true } : o.bottom || y - lvY() > 1.2 ? { bottom: true } : undefined);
      markBox(geo, n0, x, y, z, w, d, h, o.yaw || 0, kindOf(c, o));
      contact(x, y, z, w / 2, d / 2, h, o.yaw, o);
      if (o.solid) K.col.box(x, z, (o.yaw ? Math.max(w, d) : w) / 2, (o.yaw ? Math.max(w, d) : d) / 2);
    },
    cyl(x, y, z, r0, r1, h, seg, c, o = {}) { const n0 = geo.count; geo.cyl(x, y, z, r0, r1, h, seg || 12, C(c), P0); markKind(geo, n0, kindOf(c, o)); contact(x, y, z, r0 * 0.85, r0 * 0.85, h, 0, o); if (o.solid) K.col.box(x, z, r0, r0); },
    beam(ax, ay, az, bx, by, bz, t, c, o = {}) { const n0 = geo.count; geo.beam(ax, ay, az, bx, by, bz, t, C(c), P0); markKind(geo, n0, kindOf(c, o)); },
    // גוף סיבוב סביב ציר: פרופיל [[r, y]…] מלמטה למעלה (צמיג, דלי, עציץ, מנורה, בקבוק). axis 'x'|'z' — שוכב על הצד
    lathe(x, y, z, prof, seg, c, o = {}) {
      const n0 = geo.count, cc = C(c), T = (r, h, a) => { const p = Math.cos(a) * r, q = Math.sin(a) * r; return o.axis === 'x' ? [x + h, y + p, z + q] : o.axis === 'z' ? [x + q, y + p, z + h] : [x + p, y + h, z + q]; };
      for (let i = 0; i + 1 < prof.length; i++) {
        const [r0, h0, c0] = prof[i], [r1, h1] = prof[i + 1], cl = c0 ? C(c0) : cc, dr = r1 - r0, dh = h1 - h0, l = Math.hypot(dr, dh) || 1;
        for (let k = 0; k < seg; k++) {
          const a0 = (k / seg) * 6.28319, a1 = ((k + 1) / seg) * 6.28319, nn = (a) => { const p = T(dh / l, -dr / l, a); return [p[0] - x, p[1] - y, p[2] - z]; };
          const A0 = T(r0, h0, a0), A1 = T(r0, h0, a1), B0 = T(r1, h1, a0), B1 = T(r1, h1, a1), N0 = nn(a0), N1 = nn(a1);
          const V = (p, n) => geo.v(p[0], p[1], p[2], n[0], n[1], n[2], cl[0], cl[1], cl[2], 0, 0, 0, 0, 0, 0);
          if (o.axis === 'x') { V(A0, N0); V(A1, N1); V(B1, N1); V(A0, N0); V(B1, N1); V(B0, N0); } else { V(A0, N0); V(B1, N1); V(A1, N1); V(A0, N0); V(B0, N0); V(B1, N1); }
        }
      }
      markKind(geo, n0, kindOf(c, o));
      if (!o.axis) contact(x, y, z, prof[0][0] * 0.85, prof[0][0] * 0.85, 0.4, 0, o);
    },
    // משטח אופקי (רצפה/תקרה): up=true פונה למעלה. o.mat — סוג החומר (ברירת מחדל: בטון לרצפה, טיח לתקרה)
    flat(x0, z0, x1, z1, y, c, up = true, o = {}) {
      const g = geo, cc = C(c), n0 = g.count;
      const a = [x0, y, z0], b = [x1, y, z0], cq = [x1, y, z1], d = [x0, y, z1];
      if (up) g.quad(a, d, cq, b, [0, 1, 0], cc, [0, 0], [0, 0], [0, 0], [0, 0], P0); else g.quad(a, b, cq, d, [0, -1, 0], cc, [0, 0], [0, 0], [0, 0], [0, 0], P0);
      const kd = kindOf(typeof c === 'string' && up && WOODS.has(c) ? null : c, { mat: typeof c === 'string' && up && WOODS.has(c) ? SURF.planks : undefined, ...o }, up ? SURF.concrete : SURF.plaster);
      const X = Math.min(x0, x1), Z = Math.min(z0, z1);
      for (let i = n0; i < g.count; i++) { g.f[i * 2] = g.p[i * 3] - X; g.f[i * 2 + 1] = g.p[i * 3 + 2] - Z; g.q[i * 4] = kd; g.q[i * 4 + 1] = up ? 0 : -Math.abs(x1 - x0); g.q[i * 4 + 2] = up ? 0 : -Math.abs(z1 - z0); g.q[i * 4 + 3] = 0; }
    },
    // קיר אנכי בין שתי נקודות (y0..y1). הנורמל — שמאלה מכיוון a→b כשמסתכלים מלמעלה (x ימינה, z פנימה). both — שני הצדדים.
    // o.mat — סוג החומר (ברירת מחדל טיח); o.full = [מההתחלה, אורך, מלמטה, גובה] — החלק של קטע הקיר בתוך הקיר השלם (להצללה בפינות)
    wall(ax, az, bx, bz, y0, y1, c, o = {}) {
      const g = geo, cc = C(c);
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, kd = kindOf(c, o, SURF.plaster);
      const F = o.full || [0, L, 0, y1 - y0 > 2 ? y1 - y0 : 1000];
      const tag = (n0) => { for (let i = n0; i < g.count; i++) { const t = ((g.p[i * 3] - ax) * dx + (g.p[i * 3 + 2] - az) * dz) / L; g.f[i * 2] = F[0] + t; g.f[i * 2 + 1] = F[2] + g.p[i * 3 + 1] - y0; g.q[i * 4] = kd; g.q[i * 4 + 1] = -F[1]; g.q[i * 4 + 2] = -F[3]; g.q[i * 4 + 3] = 0; } };
      let n0 = g.count;
      g.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [nx, 0, nz], cc, [0, 0], [0, 0], [0, 0], [0, 0], P0); tag(n0);
      if (o.both) { n0 = g.count; g.quad([bx, y0, bz], [ax, y0, az], [ax, y1, az], [bx, y1, bz], [-nx, 0, -nz], C(o.back || c), [0, 0], [0, 0], [0, 0], [0, 0], P0); tag(n0); }
      if (y0 - lvY() < 0.3) cur.walls.push([ax, az, bx, bz, y1 - y0 > 1.5 ? 0.42 : 0.28]);
      if (o.solid !== false && y0 < 1.5) K.col.seg(ax, az, bx, bz, o.t || 0.12);
    },
    glassPane(x, y, z, w, h, yaw = 0) { const g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M.glass); g.position.set(x, y + h / 2, z); g.rotation.y = yaw; g.renderOrder = 3; gcur.add(g); },
    // חדר מלבני: קירות פנימיים (פונים פנימה) עם פתחים. doors: [{side:'front'|'back'|'left'|'right', a, b, h}] —
    // a..b בקואורדינטות מוחלטות: x בצלעות front (z0) / back (z1), ‏z בצלעות left (x0) / right (x1). both — גם הצד החיצוני (outer)
    room(x0, z0, x1, z1, h, o = {}) {
      { const rr = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), h]; rooms.push(rr); cur.rooms.push(rr); }
      const wc = o.wall || '#e8e4dc', dd = o.doors || [];
      // כל צלע: [ציר, קבוע, מ, עד, כיוון (+1/‎-1 — כך שהנורמל פונה פנימה)]
      const sides = { front: ['x', z0, x0, x1, 1], back: ['x', z1, x0, x1, -1], left: ['z', x0, z0, z1, -1], right: ['z', x1, z0, z1, 1] };
      for (const [name, [ax, k, lo, hi, dir]] of Object.entries(sides)) {
        const ds = dd.filter((d) => d.side === name).map((d) => [Math.max(lo, Math.min(d.a, d.b)), Math.min(hi, Math.max(d.a, d.b)), d.h || 2.2]).sort((p, q) => p[0] - q[0]);
        const piece = (s0, s1, y0, y1, solid) => {
          if (s1 - s0 < 0.01) return;
          const A = dir > 0 ? s0 : s1, B = dir > 0 ? s1 : s0;
          const w = { both: o.both, back: o.outer, solid, mat: o.wallMat, full: [Math.abs(A - (dir > 0 ? lo : hi)), hi - lo, y0, h] };
          if (ax === 'x') K.wall(A, k, B, k, y0, y1, wc, w); else K.wall(k, A, k, B, y0, y1, wc, w);
        };
        let cur = lo;
        // דלתות בחזית (לרחוב): אור יום נכנס לחדר
        if (name === 'front' && z0 < 1.2 && o.day !== false) for (const [s0, s1, dh] of ds) if (dh > 1) K.day(s0, k, s1, k, 0, 1, { depth: Math.min(6, dh * 1.5), sun: 0.75, len: dh * 0.62 });
        for (const [s0, s1, dh] of ds) { piece(cur, s0, 0, h, true); piece(s0, s1, dh, h, false); cur = s1; }
        piece(cur, hi, 0, h, true);
      }
      if (o.floor !== false) K.flat(x0, z0, x1, z1, o.floorY || 0, o.floor || '#8f979c', true, { mat: o.floorMat });
      if (o.ceil !== false) K.flat(x0, z0, x1, z1, h, o.ceil || '#d8d6d0', false, { mat: o.ceilMat });
    },
    // שלט אנכי (מרכז x,z; תחתית y) שפונה לכיוון face (FACE.*), em — [יום, לילה]
    sign(x, y, z, w, h, draw, face = FACE.door, em = [0.5, 0.6], px = 512) {
      const cell = board.cell(px, Math.max(16, Math.round((px * h) / w)), draw, 1024);
      board.add(cell, new THREE.PlaneGeometry(w, h), x, y + h / 2, z, face, em);
    },
    floorText(x, z, w, h, draw, rot = 0, y = 0.012) {
      const cell = board.cell(256, Math.max(16, Math.round((256 * h) / w)), draw, 512);
      const g = new THREE.PlaneGeometry(w, h); g.rotateX(-Math.PI / 2);
      board.add(cell, g, x, y, z, rot, [0.35, 0.35]);
    },
    // מנורה: גוף זוהר + אור אפוי במפה (r4-gfx-inside2 — במקום PointLight חי; intensity 14 ≈ אור מלא מתחת למנורה, 0 — גוף בלבד עם אור חלש)
    lamp(x, y, z, w = 1.2, d = 0.25, c = '#fff6df', intensity = 14, dist = 14) {
      K.box(x, y - 0.08, z, w, d, 0.08, c, { glow: true });
      K.box(x, y, z, w + 0.1, d + 0.1, 0.06, '#3a3f44');
      K.light(x, y, z, { w, d, I: intensity > 0 ? 0.35 + intensity * 0.045 : 0.45, r: Math.max(5, dist) });
    },
    light(x, y, z, o = {}) { cur.lamps.push({ x, y, z, w: 0.3, d: 0.3, I: 0.8, r: 7, ...o }); lightN++; },
    // אור יום מפתח/חלון אל תוך החדר: מ-(ax,az) ל-(bx,bz), כיוון פנימה (nx,nz)
    day(ax, az, bx, bz, nx, nz, o = {}) { cur.days.push([ax, az, bx, bz, nx, nz, o]); },
    // כתם רך על הרצפה (שמן, לכלוך): נכנס למפה, בלי גאומטריה
    stain(x, z, r, k = 0.55) { cur.boxes.push([x, z, r * 0.35, r * 0.25, x * 7.3, k, r]); },
    y0(y) { cur.y0 = y; },
    // ---- חפצים מוכנים ----
    // רכב אמיתי של המשחק, ממוזג לרשת החדר. o: type (שם דגם) או kind/sport/old/siren, hood, y, lod
    car(x, z, yaw, color, o = {}) {
      const type = carType(color, o), r = addCar(geo, type, color, { x, y: (o.y || 0) + lvY(), z, yaw, s: o.s || 1, lod: o.lod || 1, hood: o.hood, decals: cur.decals || (cur.decals = { P: [], N: [], UV: [] }) }), I = r.info, side = Math.abs(Math.sin(yaw)) > 0.7;
      cur.boxes.push([x, z, I.w * 0.42, I.len * 0.46, yaw, 0.88 / (1 + (o.y || 0) * 1.5), 0.45]);
      if (o.solid !== false) K.col.box(x, z, (side ? I.len : I.w) / 2 + 0.05, (side ? I.w : I.len) / 2);
      parts.add('car');
      return { type, info: I };
    },
    carGeo: (color, o = {}) => carMeshGeo(carType(color, o), color, o),
    lift(x, z, yaw, color, H = 1.6, period = 28, type = null) {
      for (const s of [-1, 1]) {
        const px = x + Math.cos(yaw) * s * 1.55, pz = z - Math.sin(yaw) * s * 1.55;
        K.box(px, 0, pz, 0.62, 0.8, 0.03, '#2b2f33', { yaw, metal: true }); K.box(px, 0.03, pz, 0.34, 0.46, 3.7, '#d9a91c', { yaw, solid: true }); K.box(px - Math.cos(yaw) * s * 0.172, 0.05, pz + Math.sin(yaw) * s * 0.172, 0.012, 0.2, 3.6, '#22262a', { yaw, metal: true });
        K.box(px, 3.73, pz, 0.42, 0.6, 0.12, '#30343a', { yaw }); for (let i = 0; i < 3; i++) K.box(px, 0.35 + i * 0.22, pz, 0.35, 0.47, 0.1, '#1b1d20', { yaw });
      }
      { const c = Math.cos(yaw) * 1.55, sn = Math.sin(yaw) * 1.55; K.beam(x - c, 3.8, z + sn, x + c, 3.8, z - sn, 0.1, '#30343a', { metal: true }); }
      const g = new THREE.Group();
      g.add(new THREE.Mesh(liftGeo(), M.metal));
      if (color) { const car = new THREE.Mesh(K.carGeo(color, type ? { type } : {}), M.main); car.position.y = 0.02; g.add(car); }
      g.position.set(x, 0, z); g.rotation.y = yaw; gcur.add(g);
      if (color) { K.col.box(x, z, 1.0, 2.3); cur.boxes.push([x, z, 0.8, 2.0, yaw, 0.6, 0.7]); }
      anims.push((t) => { const c = (t % period) / period; const up = c < 0.12 ? c / 0.12 : c < 0.8 ? 1 : c < 0.92 ? 1 - (c - 0.8) / 0.12 : 0; g.position.y = up * up * (3 - 2 * up) * H; });
      parts.add('lift');
      return g;
    },
    mechanic(x, z, yaw, suit = '#2d5f8a') { const m = mechanic(M.main, suit); m.group.position.set(x, 0, z); m.group.rotation.y = yaw; gcur.add(m.group); anims.push((t) => m.update(t)); K.col.box(x, z, 0.3, 0.3); cur.boxes.push([x, z, 0.12, 0.08, yaw, 0.7, 0.34]); parts.add('crew'); return m; },
    // חלק נע כלשהו (קבוצה של three + פונקציה)
    moving(obj, fn) { gcur.add(obj); anims.push(fn); return obj; },
    // מדף פלדה עם קופסאות: רוחב w לאורך x (או מסובב), עומק d, גובה h, n מדפים
    // מסודר כמו מחסן: כל קטע מדף — סוג אחר (קרטונים עם תווית, פחיות, מגשי פלסטיק, צינורות, מסננים); קורות כתומות, חיזוק באלכסון
    shelf(x, z, w, d, h, n = 4, yaw = 0, fill = ['#c49a5a', '#2f6fb0', '#b98f55', '#c8312b', '#c9a26a', '#e0a020']) {
      const cs = Math.cos(yaw), sn = Math.sin(yaw), al = Math.abs(cs) > 0.5;
      const P = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
      const b = (lx, y, lz, bw, bd, bh, c, mat) => { const [px, pz] = P(lx, lz); K.box(px, y, pz, al ? bw : bd, al ? bd : bw, bh, c, { mat }); };
      const m = Math.max(1, Math.round(w / 2.2));
      for (let q = 0; q <= m; q++) for (const sz of [-1, 1]) b(-w / 2 + (q * w) / m, 0, (sz * d) / 2, 0.06, 0.05, h, '#35587a', 'paint');
      for (let q = 0; q < m; q++) for (const sz of [-1, 1]) for (let i = 0; i < n; i++) b(-w / 2 + ((q + 0.5) * w) / m, 0.08 + (i * (h - 0.3)) / (n - 1), (sz * d) / 2, w / m, 0.03, 0.09, '#d9861a', 'paint');
      for (const e of [-w / 2, w / 2]) { const a = P(e, -d / 2), c = P(e, d / 2); K.beam(a[0], 0.2, a[1], c[0], h * 0.5, c[1], 0.025, '#35587a', { mat: 'paint' }); K.beam(c[0], h * 0.5, c[1], a[0], h - 0.1, a[1], 0.025, '#35587a', { mat: 'paint' }); }
      const gap = (h - 0.3) / (n - 1);
      for (let i = 0; i < n; i++) {
        const y = 0.17 + i * gap;
        b(0, y - 0.03, 0, w - 0.04, d - 0.03, 0.03, '#8d959b', 'metal');
        let t = -w / 2 + 0.08, run = 0;
        const room = i < n - 1 ? gap - 0.14 : 0.42;
        while (t < w / 2 - 0.25) {
          const kind = (run * 5 + i * 3 + Math.floor(x * 3)) % 6, c = fill[(run + i) % fill.length];
          if (kind === 0 || kind === 3) { const k = 1 + (run % 3), bw = 0.34 + ((run + i) % 2) * 0.12, bh = Math.min(room, 0.2 + ((run + i) % 3) * 0.07); for (let q = 0; q < k && t + bw < w / 2; q++) { b(t + bw / 2, y, 0, bw - 0.03, d * 0.8, bh, ['#c49a5a', '#b98f55', '#c9a26a'][(run + q) % 3], 'card'); b(t + bw / 2, y + bh * 0.3, 0, 0.12, d * 0.8 + 0.02, 0.07, '#f3efe4', 'paint'); if (bh * 2 < room && (q + run) % 3 === 0) b(t + bw / 2 + 0.02, y + bh, 0.02, bw - 0.08, d * 0.7, bh * 0.8, '#b98f55', 'card'); t += bw; } }
          else if (kind === 1 || kind === 4) { const k = 3 + (run % 3), r = 0.055 + (run % 2) * 0.03; for (let q = 0; q < k && t + r * 2 < w / 2; q++) { for (const e of [-1, 1]) { const [px, pz] = P(t + r, e * d * 0.24); K.cyl(px, y, pz, r, r, Math.min(room, 0.15 + (run % 3) * 0.05), 8, c === '#c49a5a' || c === '#b98f55' || c === '#c9a26a' ? '#d8dcdc' : c, { mat: 'carpaint' }); } t += r * 2 + 0.02; } }
          else if (kind === 2) { const k = 2 + (run % 2), hh = Math.min(room, 0.2); for (let q = 0; q < k && t + 0.28 < w / 2; q++) { const cc = ['#2f6fb0', '#c8312b', '#3f8f5a', '#e0a020'][(run + i) % 4]; b(t + 0.13, y, 0, 0.25, d * 0.85, hh * 0.55, cc, 'paint'); b(t + 0.13, y + hh * 0.55, 0, 0.25, d * 0.6, hh * 0.45, cc, 'paint'); b(t + 0.13, y + hh * 0.2, 0, 0.13, d * 0.85 + 0.02, 0.05, '#f3efe4', 'paint'); t += 0.28; } }
          else t += 0.22;
          t += 0.05; run++;
        }
      }
      K.col.box(x, z, (al ? w : d) / 2, (al ? d : w) / 2);
      parts.add('shelf');
    },
    // לוח כלים מחורר על קיר (פונה לכיוון face) עם מפתחות, פטישים ומברגים
    // כל כלי בצורה שלו: מפתח ברגים, פטיש, מברג, צבת, מסור, מפתח שוודי — תלויים על וו, ומתחתיהם מדף עם פחיות וקופסאות ברגים
    toolWall(x, y, z, w, h, face = FACE.door) {
      const fx = Math.sin(face), fz = Math.cos(face), rx = Math.cos(face), rz = -Math.sin(face), al = Math.abs(rx) > 0.5;
      K.box(x, y, z, al ? w : 0.05, al ? 0.05 : w, h, '#b79b6c', { mat: 'peg' });
      for (const e of [-1, 1]) K.box(x + rx * e * w / 2, y - 0.03, z + rz * e * w / 2, 0.07, 0.07, h + 0.06, '#5a4028', { mat: 'wood' });
      for (const e of [0, 1]) K.box(x, y + e * h - 0.03, z, al ? w : 0.07, al ? 0.07 : w, 0.06, '#5a4028', { mat: 'wood' });
      const A = (t, up, o = 0.05) => [x + rx * t + fx * o, y + up, z + rz * t + fz * o];
      const bar = (t0, u0, t1, u1, th, c, k) => { const a = A(t0, u0), b = A(t1, u1); K.beam(a[0], a[1], a[2], b[0], b[1], b[2], th, c, { mat: k }); };
      const ring = (t, u, r, c) => { const n = 7; for (let q = 0; q < n; q++) { const a = q / n * 6.283 + 0.6, b = (q + 1) / n * 6.283 + 0.6; bar(t + Math.cos(a) * r, u + Math.sin(a) * r, t + Math.cos(b) * r, u + Math.sin(b) * r, 0.018, c, 'chrome'); } };
      const TOOLS = [
        (t, u, s) => { bar(t, u - 0.26 * s, t, u, 0.026, '#c9ced2', 'chrome'); ring(t, u + 0.035, 0.035, '#c9ced2'); ring(t, u - 0.26 * s - 0.03, 0.03, '#c9ced2'); },              // מפתח טבעת
        (t, u) => { bar(t, u - 0.3, t, u, 0.03, '#a5794a', 'wood'); bar(t - 0.08, u + 0.015, t + 0.075, u + 0.015, 0.05, '#4a5056', 'metal'); },                                  // פטיש
        (t, u, s, i) => { bar(t, u - 0.12, t, u, 0.04, ['#c8312b', '#e0a020', '#1f5fd1'][i % 3], 'paint'); bar(t, u - 0.3, t, u - 0.12, 0.014, '#c9ced2', 'chrome'); },          // מברג
        (t, u) => { bar(t - 0.03, u - 0.24, t - 0.008, u - 0.05, 0.026, '#c8312b', 'paint'); bar(t + 0.03, u - 0.24, t + 0.008, u - 0.05, 0.026, '#c8312b', 'paint'); bar(t, u - 0.05, t, u + 0.03, 0.036, '#5c646b', 'metal'); }, // צבת
        (t, u) => { bar(t - 0.02, u - 0.32, t + 0.05, u - 0.04, 0.016, '#c9ced2', 'chrome'); bar(t + 0.01, u - 0.3, t + 0.07, u - 0.04, 0.016, '#c9ced2', 'chrome'); bar(t + 0.03, u, t + 0.09, u - 0.05, 0.045, '#8a5a32', 'wood'); }, // מסור
        (t, u) => { bar(t, u - 0.32, t, u - 0.02, 0.034, '#c8312b', 'paint'); bar(t - 0.03, u + 0.02, t + 0.05, u + 0.02, 0.045, '#70787f', 'metal'); },                          // מפתח צינורות
      ];
      const rows = Math.max(1, Math.floor((h - 0.25) / 0.44)), N = Math.floor((w - 0.3) / 0.19);
      for (let r = 0; r < rows; r++) for (let i = 0; i < N; i++) { if ((i * 5 + r * 3) % 11 === 0) continue; const run = Math.floor(i / 5) + r * 2; TOOLS[run % 6](-w / 2 + 0.24 + i * 0.19, y ? h - 0.16 - r * 0.44 : h - 0.16, 1 - (i % 5) * 0.12, i); }
      parts.add('toolwall');
    },
    // שולחן עבודה: משטח עץ עבה ושחוק, רגלי פלדה, מדף תחתון, ארון מגירות אדום, מלחציים, ועליו כלים ופחיות
    bench(x, z, w, yaw = 0) {
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      const P = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
      const b = (lx, y, lz, bw, bd, bh, c, m) => { const [px, pz] = P(lx, lz); K.box(px, y, pz, bw, bd, bh, c, { yaw, mat: m }); };
      b(0, 0.84, 0, w, 0.82, 0.08, '#8a6238', 'wood'); b(0, 0.8, -0.39, w, 0.03, 0.12, '#5a4028', 'wood');
      for (const s of [-1, 1]) for (const d of [-0.32, 0.32]) b(s * (w / 2 - 0.08), 0, d, 0.08, 0.08, 0.84, '#3b4248', 'metal');
      b(-0.45, 0.2, 0, w - 1.1, 0.66, 0.04, '#5a4028', 'wood');
      b(w / 2 - 0.55, 0.06, 0, 0.86, 0.72, 0.76, '#b3261e', 'carpaint');
      for (let i = 0; i < 4; i++) { b(w / 2 - 0.55, 0.1 + i * 0.18, -0.365, 0.8, 0.015, 0.16, '#c22c24', 'carpaint'); b(w / 2 - 0.55, 0.21 + i * 0.18, -0.385, 0.5, 0.025, 0.025, '#c9ced2', 'chrome'); }
      b(-w / 2 + 0.35, 0.92, -0.22, 0.2, 0.24, 0.1, '#28609a', 'carpaint'); b(-w / 2 + 0.35, 1.02, -0.3, 0.17, 0.05, 0.08, '#28609a', 'carpaint'); b(-w / 2 + 0.35, 1.02, -0.17, 0.17, 0.05, 0.08, '#28609a', 'carpaint'); b(-w / 2 + 0.35, 0.99, -0.42, 0.03, 0.2, 0.03, '#c9ced2', 'chrome');
      for (let i = 0; i < 5; i++) { const t = -w / 2 + 0.75 + i * Math.min(0.34, (w - 1.4) / 5), [px, pz] = P(t, 0.18 - (i % 2) * 0.12); if (i % 3 === 2) b(t, 0.92, 0.1, 0.24, 0.16, 0.1, '#c49a5a', 'card'); else K.cyl(px, 0.92, pz, 0.05, 0.05, 0.12 + (i % 2) * 0.05, 10, ['#c8312b', '#e0a020', '#2f6fb0', '#3f8f5a'][i % 4], { mat: 'carpaint' }); }
      b(0.05, 0.922, -0.18, 0.3, 0.03, 0.02, '#c9ced2', 'chrome'); b(0.2, 0.922, -0.08, 0.2, 0.025, 0.02, '#c9ced2', 'chrome');
      for (let i = 0; i < 3; i++) b(-w / 2 + 0.5 + i * 0.5, 0.24, 0.05, 0.36, 0.4, 0.2 + (i % 2) * 0.1, ['#c49a5a', '#4a5a66', '#c9a24a'][i], i === 1 ? 'paint' : 'card');
      K.col.box(x, z, (Math.abs(cs) > 0.5 ? w : 0.8) / 2, (Math.abs(cs) > 0.5 ? 0.8 : w) / 2);
      parts.add('bench');
    },
    // צמיג אמיתי: סוליה, כתף ודופן מעוגלות, חישוק פנימי. axis — שוכב (בלי) / עומד ('x'|'z')
    tire(x, y, z, r = 0.34, w = 0.22, axis = null, rim = false) {
      const q = w / 2, p = [[r * 0.6, 0], [r * 0.82, 0], [r * 0.95, w * 0.14], [r, w * 0.3], [r, w * 0.7], [r * 0.95, w * 0.86], [r * 0.82, w], [r * 0.6, w], [r * 0.6, 0]].map(([a, h]) => [a, axis ? h - q : h]);
      K.lathe(x, y, z, p, 16, '#26282b', { axis, mat: 'rubber' });
      if (rim) { const e = axis ? -q : 0; K.lathe(x, y, z, [[0.001, e + w * 0.62], [r * 0.16, e + w * 0.62], [r * 0.2, e + w * 0.5], [r * 0.56, e + w * 0.62], [r * 0.62, e + w * 0.92]], 10, '#b9c0c5', { axis, mat: 'chrome' }); }
    },
    tires(x, z, n = 4, r = 0.34) { for (let i = 0; i < n; i++) K.tire(x + ((i * 7) % 3 - 1) * 0.02, i * 0.225, z + ((i * 5) % 3 - 1) * 0.02, r, 0.22); K.col.box(x, z, r, r); parts.add('tires'); },
    // אדם יושב/עומד (לקוח, עובד קבלה) — מכונאי בבגדים אחרים, בלי תנועת כלים
    person(x, z, yaw, shirt = '#5d7486', still = true) { const m = mechanic(M.main, shirt); m.group.position.set(x, 0, z); m.group.rotation.y = yaw; gcur.add(m.group); if (!still) anims.push((t) => m.update(t * 0.4)); K.col.box(x, z, 0.3, 0.3); parts.add('person'); return m; },
    // ---- מבחוץ: הרחוב מבעד לדלתות — מדרכה, כביש, הבתים שממול (חלונות שנדלקים בלילה), עצים ושמיים. הכול ברשת אחת ----
    outside(cx, cz, r = 120) {
      const G = new Geo(4096), q = (a, b, c, d, cl, k) => { const n0 = G.count; G.quadAuto(a, b, c, d, C(cl), P0); markKind(G, n0, k); };
      const bx = (x, y, z, w, d, h, cl, k) => { const n0 = G.count; G.box(x, y, z, w, d, h, 0, C(cl), P0); markKind(G, n0, k); };
      const up = (x0, z0, x1, z1, y, cl, k) => q([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], cl, k);
      // כיפת שמיים (מבפנים)
      const N = 14, Rg = [[1, -0.05], [0.97, 0.22], [0.8, 0.6], [0.45, 0.89], [0.001, 1]];
      for (let i = 0; i + 1 < Rg.length; i++) for (let k = 0; k < N; k++) { const A = (j, t) => [cx + Math.cos(t / N * 6.28319) * r * Rg[j][0], Rg[j][1] * r * 0.6, cz + Math.sin(t / N * 6.28319) * r * Rg[j][0]]; q(A(i, k), A(i + 1, k), A(i + 1, k + 1), A(i, k + 1), '#ffffff', SURF.sky); q(A(i, k), A(i, k + 1), A(i + 1, k + 1), A(i + 1, k), '#ffffff', SURF.sky); }
      const x0 = cx - r * 0.75, x1 = cx + r * 0.75;
      up(cx - r, -4, cx + r, r, -0.03, '#5d6064', SURF.asphalt); up(x0, -4.2, x1, 0.24, -0.015, '#a9a69d', SURF.asphalt);
      up(cx - r, -12, cx + r, -4.2, -0.12, '#4a4c50', SURF.asphalt); bx(cx, -0.14, -4.25, x1 - x0, 0.24, 0.13, '#c9c5b8', SURF.asphalt);
      for (let x = x0; x < x1; x += 5) up(x, -8.2, x + 2.4, -8.05, -0.11, '#e8e4d8', SURF.asphalt);
      up(x0, -16, x1, -12, -0.01, '#a9a69d', SURF.asphalt); up(cx - r, -r, cx + r, -16, -0.05, '#7d8a5a', SURF.grass);
      const FC = ['#e6d8bd', '#d9c7a4', '#efe6d2', '#cdb890', '#e2cfae'];
      for (let x = x0, i = 0; x < x1; i++) { const w = 9 + ((i * 7) % 5) * 1.6, h = 6 + ((i * 5) % 4) * 3; bx(x + w / 2, 0, -21, w - (i % 3 === 0 ? 1.6 : 0.1), 9, h, FC[i % 5], SURF.facade); bx(x + w / 2, h, -21, w - 0.2, 8.6, 0.35, '#b9ab8f', SURF.asphalt); x += w; }
      for (let x = x0 + 4, i = 0; x < x1; x += 11, i++) { const n0 = G.count; G.cyl(x, 0, -13.6, 0.13, 0.1, 2.2, 6, C('#5a4632'), P0); markKind(G, n0, SURF.asphalt); for (const [dx, dy, rr] of [[0, 2, 1.25], [0.5, 2.9, 0.95], [-0.45, 3.1, 0.85]]) { const n1 = G.count; G.cyl(x + dx, dy, -13.6, rr * 0.7, rr, rr * 0.6, 7, C('#3f6b33'), P0); G.cyl(x + dx, dy + rr * 0.6, -13.6, rr, rr * 0.35, rr * 0.7, 7, C('#4a7a3b'), P0); markKind(G, n1, SURF.grass); } }
      const m = new THREE.Mesh(G.build(), levelMat(0).mat); m.renderOrder = 2; m.name = 'garage-outside'; group.add(m);
    },
    // התנגשות; y0/y1 — רק לקומה מסוימת (רב־קומתיות: חוסם רק כשההולך בטווח הגובה)
    col: {
      seg(ax, az, bx, bz, t = 0.12, y0, y1) { segs.push(Number.isFinite(y0) ? [ax, az, bx, bz, t, y0, y1] : [ax, az, bx, bz, t]); },
      box(x, z, hw, hd, y0, y1) { boxes.push(Number.isFinite(y0) ? { x, z, hw, hd, y0, y1 } : { x, z, hw, hd }); },
    },
    // מסך / לוח חי: קנבס משלו (CanvasTexture) שמצויר מחדש כל 1/fps שניות — draw(g, w, h, t, tod). מחזיר את המישור
    screen(x, y, z, w, h, face, draw, fps = 2, px = 512) {
      const cv = document.createElement('canvas'); cv.width = px; cv.height = Math.max(16, Math.round((px * h) / w));
      const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      m.position.set(x, y + h / 2, z); m.rotation.y = face; gcur.add(m);
      let next = 0;
      const paint = (t, tod) => { try { draw(g, cv.width, cv.height, t, tod); tex.needsUpdate = true; } catch (e) { /* */ } };
      todo.push((tod) => { paint(0, tod); next = 0.05 + (todo.length % 8) * 0.06; }); // הציור הראשון — ב-finishSteps, בצעד משלו; ואחר כך המסכים לא מצטיירים כולם באותו פריים
      anims.push((t, dt, tod) => { if (t >= next) { next = t + 1 / Math.max(0.1, fps); paint(t, tod); } });
      parts.add('screen');
      return m;
    },
    // ---- רמות ציור ----
    level(n) {
      let L = LV.get(n);
      if (!L) { L = mkLevel(n); L.i = LV.size; L.group.name = 'level-' + n; group.add(L.group); LV.set(n, L); }
      ({ geo, board } = L); gcur = L.group; cur = L; useMat();
      return K;
    },
    showLevels(pred) { for (const [n, L] of LV) L.group.visible = !!pred(n); },
    lightSets: () => [], // האור אפוי: אין נורות חיות, ולכן אין צירופי תוכניות
    colliders: () => ({ segs, boxes }),
    // r3-interior-cam: גובה התקרה מעל הרצפה בנקודה — החדר הנמוך שמכיל אותה (מחוץ לכל חדר — def). יחסי לקומה: גם בשלב רב־קומתי
    // (stage5 מזיז כל קומה ב-dy, ו-K.room נרשם בגובה של הקומה עצמה)
    ceilingAt(x, z, def = 6) { let c = null; for (const r of rooms) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3] && (c == null || r[4] < c)) c = r[4]; return c == null ? def : c; },
    parts: () => [...parts],
    stats: () => ({ tris: Math.round([...LV.values()].reduce((a, L) => a + L.n0, 0) / 3), signs: [...LV.values()].reduce((a, L) => a + L.board.items.length, 0), lights: 0, baked: lightN, bakeMs: Math.round(bakeMs), moving: anims.length, colliders: segs.length + boxes.length }),
    // ---- בסוף ----
    // בצעדים (core/interior_loader.js): כל מסך חי, אפייה של כל רמה, כל רשת וכל שלט — צעד
    *finishSteps(tod = 12) {
      while (todo.length) { todo.pop()(tod); yield; }
      // אור לדמות של יוסף בלבד (המבנה עצמו — אור אפוי); העוצמה לפי המקום — ב-lightAt
      const hemi = new THREE.HemisphereLight(0xf4f1ea, 0x8f8578, 1.5);
      const sun = new THREE.DirectionalLight(0xfff1dc, 0.9); sun.position.set(-20, 40, -30); sun.target.position.set(0, 0, 10);
      group.add(hemi, sun, sun.target); K._hemi = hemi; K._sun = sun;
      let sm = null;
      for (const [n, L] of LV) {
        L.n0 = L.geo.count;
        bakeMs += yield* bakeLevel(L); yield;
        const mat = levelMat(L.i).mat;
        surfaceize(L.group, mat);
        if (L.geo.count) { const m = new THREE.Mesh(yield* buildSortedSteps(L.geo), mat); m.renderOrder = 1; m.name = 'garage-surf-' + n; L.group.add(m); L.geo = { count: 0 }; }
        yield;
        const sg = L.board.items.length ? yield* L.board.finishSteps('garage-interior-signs' + (n ? '-' + n : ''), { cpu: true }) : null;
        if (L.decals && L.decals.P.length) L.group.add(carDecals(L.decals));
        if (sg) { flatSigns(sg); L.group.add(sg); if (n === 0) sm = sg; }
        yield;
      }
      K._signs = sm;
      return group;
    },
    // החומרים משותפים לכל מקומות המוסך (כמה מהם נשמרים בזיכרון): בכניסה — המפות של המקום הזה
    activate() { for (const L of LV.values()) if (L.bake) applyBake(levelMat(L.i).u, L.bake, { ceil: L.ceil }); },
    // לילה/יום לכל הרמות, ואור על יוסף לפי המפה (מנורה מעליו — בהיר, פינה — כהה)
    ambient(day, toLocal) { for (const L of LV.values()) { const u = levelMat(L.i).u; u.uDay.value = day; if (toLocal) u.uInv.value.copy(toLocal); } },
    lightAt(x, z, y) {
      let L = null; for (const q of LV.values()) if (q.bake && q.group.visible && Math.abs((q.y0 || 0) - y) < 2.2 && x > q.ext[0] && x < q.ext[2] && z > q.ext[1] && z < q.ext[3]) { L = q; break; }
      if (!L || !K._hemi) return;
      const s = L.bake.sample(x, z), day = levelMat(L.i).u.uDay.value, v = 0.62 + s.lamp * 0.62 + s.day * day * 0.5;
      K._hemi.intensity += (Math.min(2.1, 1.45 * v) - K._hemi.intensity) * 0.15; K._sun.intensity = 0.45 + 0.45 * day;
    },
    update(t, dt, tod) { for (const f of anims) f(t, dt, tod); },
    dispose() {
      for (const L of LV.values()) if (L.bake) { L.bake.dispose(); L.bake = null; }
      group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); if (o.isMesh && o.material && o.material !== M.glass && o.material !== DECAL && !POOL.some((q) => q && q.mat === o.material)) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    },
  };
  return K;
}
