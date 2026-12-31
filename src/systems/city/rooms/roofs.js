// גג פתוח של בניין רגיל (r9-inside): עומדים על הגג שמצויר בעיר, בגובה האמיתי, והעיר עצמה מסביב. נוצר רק כשהמעלית עולה אליו (highdeck.js · open).
// בכל גג: משקפת, מטוס נייר שהמצלמה עפה אחריו, ודבר אחד משלו — שובך יונים, גינה, מרפסת של עובדים או צלחת קליטה.
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';
import { openSide, roll, liftStops, liftItems } from './upstairs.js';

const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const inside = (R, x, z) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > z) !== (R[j][1] > z) && x < ((R[j][0] - R[i][0]) * (z - R[i][1])) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c; };
/** הצורה של הגג: מה חסום בציוד שכבר עומד עליו (buildings.js · roofGear, roofRoom), ואיזו שפה פנויה עם הנוף הפתוח. null — אין מקום לעמוד */
export function roofPlan(q, world, H) {
  const T = q && q.top; if (!T || T.r.length < 4) return null; const R = T.r, n = R.length, c = [0, 0]; { let a = 0; for (let i = 0; i < n; i++) { const p = R[i], s = R[(i + 1) % n], k = p[0] * s[1] - s[0] * p[1]; a += k; c[0] += (p[0] + s[0]) * k; c[1] += (p[1] + s[1]) * k; } c[0] /= 3 * a; c[1] /= 3 * a; }
  const rad = Math.min(...R.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))), solid = [];
  const rect = (cx, cz, a, hw, hd) => solid.push({ cx, cz, c: Math.cos(a), s: Math.sin(a), hw, hd });
  if (T.gear && rad >= 4) { let k0 = 0, l0 = 0; R.forEach((p, i) => { const s = R[(i + 1) % n], L = Math.hypot(s[0] - p[0], s[1] - p[1]); if (L > l0) { l0 = L; k0 = i; } }); const a = R[k0], b = R[(k0 + 1) % n]; rect(c[0], c[1], Math.atan2(b[1] - a[1], b[0] - a[0]), rad * 0.5 + 0.4, rad * 0.36 + 0.4); }
  if (T.hut) rect(c[0] + (R[0][0] - c[0]) * 0.3, c[1] + (R[0][1] - c[1]) * 0.3, Math.atan2(R[1][1] - R[0][1], R[1][0] - R[0][0]), 2.1, 2.0);
  const hit = (x, z, m = 0) => solid.some((r) => { const dx = x - r.cx, dz = z - r.cz; return Math.abs(dx * r.c + dz * r.s) < r.hw + m && Math.abs(-dx * r.s + dz * r.c) < r.hd + m; });
  const at = (e, s, t) => [e.x + e.ux * s - e.nx * t, e.z + e.uz * s - e.nz * t];
  const e = openSide(world, H, R, T.y + 1.6, (E) => { if (E.L < 11.4) return false; for (let s = -5; s <= 5; s += 1) for (let t = 0.7; t <= 4.7; t += 1) { const p = at(E, s, t); if (!inside(R, p[0], p[1]) || hit(p[0], p[1])) return false; } return true; });
  return e ? { R, y: T.y, e, hit, solid, flush: n > 4, at: (s, t) => at(e, s, t) } : null;
}
// צלחת הקליטה: קערה עמוקה (פרבולה) שפונה ל-(-z), שפה, תושבת מאחור, ושלוש זרועות שמחזיקות ראש קליטה במוקד
function dishBowl(g) {
  const N = 20, RR = [0, 0.3, 0.58, 0.83, 1.05], q = 0.5, U = [[0, 0], [1, 0], [1, 1], [0, 1]], IN = [K.INDOOR, 0, 3, 0], gray = (v) => col('#' + [v, v + 4, v + 7].map((c) => Math.round(clamp255(c)).toString(16).padStart(2, '0')).join(''));
  for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) {
    const a = (i / N) * 6.2832, b = ((i + 1) / N) * 6.2832, am = (a + b) / 2, rm = (RR[j] + RR[j + 1]) / 2, p = (r, t, o = 0) => [Math.cos(t) * r, Math.sin(t) * r, -q * r * r + o], l = Math.hypot(1, 2 * q * rm), n = [(-Math.cos(am) * 2 * q * rm) / l, (-Math.sin(am) * 2 * q * rm) / l, -1 / l];
    g.quad(p(RR[j], a), p(RR[j], b), p(RR[j + 1], b), p(RR[j + 1], a), n, gray(196 + rm * 22 - Math.sin(am) * rm * 44), ...U, IN); // השפה העליונה מטילה צל פנימה, והתחתונה מוארת
    g.quad(p(RR[j + 1], a, 0.035), p(RR[j + 1], b, 0.035), p(RR[j], b, 0.035), p(RR[j], a, 0.035), n.map((c) => -c), gray(150 + Math.sin(am) * rm * 26), ...U, IN);
    if (j === 3) g.beam(...p(1.05, a, 0.017), ...p(1.05, b, 0.017), 0.055, col('#8d989f'), IN);
  }
  const arm = col('#5a646c'), F = -0.82; g.beam(0, -1.04, -0.53, 0, -0.06, F, 0.06, arm, IN); for (const s of [-1, 1]) g.beam(s * 0.9, 0.52, -0.53, s * 0.05, 0.05, F, 0.028, arm, IN);
  g.box(0, -0.12, F - 0.06, 0.2, 0.3, 0.24, 0, col('#39424a'), IN); g.box(0, -0.075, F + 0.12, 0.13, 0.1, 0.15, 0, col('#d8402c'), IN); g.box(0, -0.2, 0.14, 0.32, 0.26, 0.4, 0, arm, IN);
}
const clamp255 = (v) => Math.max(0, Math.min(255, v));
// מטוס נייר מקופל: כנפיים מורמות ל-V (כ-20°), חריץ פתוח באמצע, וגוף מקופל מתחת. כל צד בגוון אחר, כדי שהקפל ייראה מאחור
function paperPlane(g) {
  const IN = [K.INDOOR, 0, 3, 0], nose = [0, 0, -0.34], keel = [0, -0.1, 0.22], f = [[0, 0], [1, 0], [1, 1]], two = (a, b, c, n, top, under) => { g.tri(a, b, c, n, col(top), ...f, IN); g.tri(a, c, b, n.map((q) => -q), col(under), ...f, IN); };
  for (const k of [-1, 1]) {
    const root = [k * 0.03, 0.02, 0.24], mid = [k * 0.14, 0.061, 0.25], tip = [k * 0.26, 0.106, 0.25], up = [-k * 0.34, 0.94, 0], R = k > 0, wing = (a, b, c, t, u) => (R ? two(a, c, b, up, t, u) : two(a, b, c, up, t, u));
    wing(nose, mid, root, R ? '#ffffff' : '#dfe4e8', '#c3cacf'); wing(nose, tip, mid, R ? '#f1f2ee' : '#cfd6db', '#b7bfc5'); // קפל לאורך כל כנף
    g.beam(...root, ...tip, 0.007, col('#8f9aa2'), IN); g.beam(...root, ...keel, 0.007, col('#8f9aa2'), IN);
    if (R) two(nose, keel, root, [1, 0.2, 0], '#c9cfd3', '#98a2a9'); else two(nose, root, keel, [-1, 0.2, 0], '#aab3b9', '#98a2a9');
  }
}
const KINDS = ['pigeons', 'garden', 'lounge', 'dish'], NAME = { pigeons: 'גג היונים', garden: 'הגינה שעל הגג', lounge: 'גג ההפסקות', dish: 'גג הצלחת' };

export function roofDeck(bid, { world, env, ctx }) {
  const RM = () => ctx.api('city').rooms(), base = RM().lobby(bid), P = base && base.roof(); if (!P) return null;
  const { e, y: Y } = P, kind = KINDS[Math.floor(roll(bid, 21) * 4)], furn = [], out = Math.atan2(e.nx, -e.nz), side = roll(bid, 22) < 0.5 ? -1 : 1;
  const W = (s, t) => P.at(s, t), solid = (s, t, hs, ht) => furn.push([s, t, hs, ht]), loc = (x, z) => { const dx = x - e.x, dz = z - e.z; return [dx * e.ux + dz * e.uz, -(dx * e.nx + dz * e.nz)]; };
  const HUT = -4.1 * side, FX = 2.6 * side; solid(HUT, 3.9, 1.25, 0.95); solid(-0.4 * side, 0.75, 0.3, 0.3);
  if (kind === 'pigeons') solid(FX, 3.6, 1.5, 0.75); else if (kind === 'garden') { for (const t of [1.5, 3.0, 4.5]) solid(FX, t, 1.55, 0.38); } else if (kind === 'lounge') { solid(FX - 0.95, 2.6, 0.42, 0.95); solid(FX + 0.95, 2.6, 0.42, 0.95); solid(FX, 2.1, 0.3, 0.3); } else solid(FX, 3.0, 0.7, 0.7);
  const ground = (x, z) => { if (!inside(P.R, x, z) || P.hit(x, z, 0.25)) return null; for (let i = 0; i < P.R.length; i++) if (segD(x, z, P.R[i], P.R[(i + 1) % P.R.length]) < 0.62) return null; const [s, t] = loc(x, z); for (const f of furn) if (Math.abs(s - f[0]) < f[2] + 0.25 && Math.abs(t - f[1]) < f[3] + 0.25) return null; return Y; };
  const act = (id, s, t, o) => { const [x, z] = W(s, t); return { id, x, z, ...o }; };
  const own = [], mesh = (draw) => { const g = new Geo(256); draw(g); const me = new THREE.Mesh(g.build(), env.mats.facade); me.castShadow = me.receiveShadow = false; me.userData.tcShadowSet = true; me.userData.shadow = false; me.frustumCulled = false; own.push(me); ctx.api('render').add(me); return me; };
  const IN = [K.INDOOR, 0, 3, 0], st = { fly: 0, plane: null, wet: 0, dish: roll(bid, 23) * 4 - 2, best: 0, birds: [] };
  const sp = W(0.6 * side, 3.5), home = { x: sp[0], z: sp[1], heading: out };
  const planeStart = () => { const [x, z] = W(1.2 * side, 0.3); return { x, y: Y + 1.7, z, h: out, t: 0, d: 0 }; };
  const special = {
    pigeons: act('feed', FX, 2.3, { r: 1.7, text: 'לפזר גרעינים ליונים', when: () => st.fly <= 0, run: (D) => { st.fly = 9; D.call('audio', 'play', 'wings', { volume: 0.6 }); D.call('audio', 'play', 'coo', { volume: 0.5 }); return 'שמונה יונים, סיבוב כבוד אחד, ובחזרה לאוכל.'; } }),
    garden: act('water', FX - 2.0 * side, 2.4, { r: 1.6, text: 'להשקות את הגינה', when: () => st.wet <= 0, run: (D) => { st.wet = 30; D.call('audio', 'play', 'splashSmall', { volume: 0.5 }); return 'נענע, עגבניות ובזיליקום. השכנים אומרים תודה, והעגבניות מתיישרות.'; } }),
    lounge: act('rest', FX, 1.2, { r: 1.5, text: 'לנוח רגע מול הנוף', run: (D) => { D.scope({ x: W(FX, 1.4)[0], y: Y + 1.25, z: W(FX, 1.4)[1], yaw: out, pitch: 0, fov: 55 }); } }),
    dish: act('dish', FX, 1.9, { r: 1.5, text: 'לסובב את הצלחת', sub: () => '', run: (D) => { st.dish += 0.55; if (st.dish > 2.2) st.dish -= 4.4; const q = Math.abs(st.dish - 0.4); D.call('audio', 'play', q < 0.3 ? 'ding' : 'ratchet', { volume: 0.5 }); return q < 0.3 ? 'קליטה מלאה! כל הבניין שומע את מרדכי בלי רעשים.' : q < 0.9 ? 'כמעט. שומעים חצי שדרן.' : 'רעש. ועוד רעש.'; } }),
  }[kind];
  return {
    id: 'roof_' + bid, name: NAME[kind], once: true, busy: () => !!st.plane, ground, spots: { main: home }, kind,
    actions: [
      act('down', HUT + 0.2 * side, 2.45, { r: 1.3, text: 'מעלית', run: (D) => { D.menu('המעלית', liftItems(liftStops(base, 'roof_' + bid), (id, to) => RM().ride(id, to))); } }),
      act('scope', -0.4 * side, 1.5, { r: 1.1, text: 'משקפת', sub: 'אל כל העיר', run: (D) => { const [x, z] = W(-0.4 * side, -0.3); D.scope({ x, y: Y + 1.6, z, yaw: out, pitch: -0.12 }); } }),
      act('plane', 1.2 * side, 1.0, { r: 1.2, text: 'להעיף מטוס נייר', sub: '← → לכוון', when: () => !st.plane, run: (D) => { st.plane = planeStart(); D.call('player', 'setControlEnabled', false); D.call('audio', 'play', 'whoosh', { volume: 0.5 }); } }),
      special,
    ],
    build(g, { PL, LAMP }) {
      const wood = col('#a9744a'), dark = col('#39424a'), steel = col('#c9d1d6'), white = col('#efece2'), ang = Math.atan2(e.uz, e.ux), box = (s, t, y, w, d, h, c, p = PL) => { const [x, z] = W(s, t); g.box(x, Y + y, z, w, d, h, ang, c, p); }, bar = (a, b, th, c, p = PL) => { const A = W(a[0], a[2]), B = W(b[0], b[2]); g.beam(A[0], Y + a[1], A[1], B[0], Y + b[1], B[1], th, c, p); };
      // מעקה לכל היקף הגג: בגג שהמעקה שלו רק מצויר — מהרצפה; אחרת מאחז מעל הקיר
      const R = P.R, n = R.length, cx = R.reduce((a, p) => a + p[0] / n, 0), cz = R.reduce((a, p) => a + p[1] / n, 0), pull = (p) => { const L = Math.hypot(p[0] - cx, p[1] - cz) || 1; return [p[0] - ((p[0] - cx) / L) * 0.24, p[1] - ((p[1] - cz) / L) * 0.24]; };
      for (let i = 0; i < n; i++) { const a = pull(R[i]), b = pull(R[(i + 1) % n]), L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(L / 2.4)); for (const h of P.flush ? [0.4, 0.75, 1.12] : [1.12]) g.beam(a[0], Y + h, a[1], b[0], Y + h, b[1], h > 1 ? 0.07 : 0.035, steel, PL); for (let k = 0; k < m; k++) { const x = a[0] + ((b[0] - a[0]) * k) / m, z = a[1] + ((b[1] - a[1]) * k) / m; g.beam(x, Y, z, x, Y + 1.12, z, 0.05, steel, PL); } }
      // הביתן של המעלית
      box(HUT, 3.9, 0, 2.5, 1.9, 2.7, white); box(HUT, 3.9, 2.7, 2.8, 2.2, 0.14, dark); box(HUT, 2.92, 0, 1.3, 0.06, 2.15, steel, IN); box(HUT, 2.88, 0, 0.03, 0.03, 2.15, dark); box(HUT, 2.9, 2.28, 0.5, 0.06, 0.16, col('#ffb35a'), LAMP); box(HUT + 0.95, 2.92, 1.05, 0.12, 0.06, 0.24, dark);
      // דק עץ לאורך השפה, משקפת על עמוד, ושרשרת נורות
      box(0, 2.4, 0.004, 10.6, 3.9, 0.035, wood); for (let i = 1; i < 13; i++) box(0, 0.45 + i * 0.3, 0.04, 10.6, 0.03, 0.004, col('#7d5231'));
      { const [x, z] = W(-0.4 * side, 0.75); g.cyl(x, Y, z, 0.2, 0.09, 1.2, 9, dark, PL); bar([-0.4 * side - 0.0, 1.36, 0.98], [-0.4 * side, 1.44, 0.42], 0.2, col('#2f6fae')); }
      // שני עמודים בפינות בלבד — באמצע העמוד עמד מול המצלמה
      for (const s of [-5, 5]) bar([s, 0, 4.2], [s, 3.35, 4.2], 0.06, dark); for (let i = 0; i < 20; i++) { const s = -5 + i * 0.5, u = i / 20, v = (i + 1) / 20, h = (q) => 3.3 - Math.sin(q * Math.PI) * 0.55; bar([s, h(u), 4.2], [s + 0.5, h(v), 4.2], 0.014, dark); if (i % 2) box(s, 4.2, h(u) - 0.08, 0.06, 0.06, 0.08, col('#ffd48a'), LAMP); }
      if (kind === 'pigeons') { box(FX, 3.6, 0.6, 3.0, 1.5, 0.08, wood); for (const s of [-1.4, 1.4]) for (const t of [3.0, 4.2]) bar([FX + s, 0, t], [FX + s, 2.2, t], 0.09, wood); for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) if (i % 2) box(FX - 1.31 + i * 0.375 - 0.18, 3.9, 0.7 + j * 0.62, 0.62, 0.6, 0.52, j % 2 ? col('#c9824a') : col('#5f8fa8')); for (let i = 0; i < 4; i++) box(FX - 1.12 + i * 0.75, 3.58, 0.8 + 0.1, 0.26, 0.04, 0.28, col('#20242a')), box(FX - 1.12 + i * 0.75, 3.58, 1.52, 0.26, 0.04, 0.28, col('#20242a')); box(FX, 3.6, 2.2, 3.3, 1.8, 0.08, col('#a8452f')); bar([FX - 1.5, 1.32, 3.1], [FX + 1.5, 1.32, 3.1], 0.05, wood); box(FX - 1.9 * side, 3.9, 0, 0.5, 0.4, 0.55, col('#d8b45a')); }
      else if (kind === 'garden') { [1.5, 3.0, 4.5].forEach((t, k) => { box(FX, t, 0, 3.1, 0.76, 0.5, wood); box(FX, t, 0.5, 2.96, 0.62, 0.03, col('#4a3323')); for (let i = 0; i < 11; i++) { const [x, z] = W(FX - 1.35 + i * 0.27, t + ((i % 3) - 1) * 0.14), h = 0.28 + ((i * 7 + k * 3) % 5) * 0.09; g.cyl(x, Y + 0.52, z, 0.13, 0.02, h + (k === 1 ? 0.35 : 0), 5, col(['#4f8f3e', '#6aa84a', '#3f7a44'][(i + k) % 3]), PL); if (k === 1 && i % 2) { const [a, b] = W(FX - 1.35 + i * 0.27 + 0.1, t - 0.16); g.cyl(a, Y + 0.7 + (i % 4) * 0.08, b, 0.05, 0.05, 0.09, 6, col('#d8402c'), PL); } } }); { const [x, z] = W(FX - 2.0 * side, 3.2); g.cyl(x, Y, z, 0.17, 0.15, 0.3, 10, col('#3f86b8'), PL); bar([FX - 2.0 * side, 0.18, 3.05], [FX - 2.0 * side, 0.36, 2.75], 0.04, col('#3f86b8')); } }
      else if (kind === 'lounge') { for (const k of [-1, 1]) { const s = FX + k * 0.95, cl = col(k < 0 ? '#e0762c' : '#2f86a8'); bar([s - 0.3, 0.34, 1.7], [s - 0.3, 0.34, 3.1], 0.05, wood); bar([s + 0.3, 0.34, 1.7], [s + 0.3, 0.34, 3.1], 0.05, wood); box(s, 2.35, 0.36, 0.6, 1.3, 0.05, cl); bar([s, 0.38, 3.0], [s, 1.02, 3.55], 0.06, wood); for (let i = 0; i < 6; i++) box(s, 3.02 + i * 0.09, 0.4 + i * 0.105, 0.6, 0.12, 0.05, cl); for (const t of [1.75, 3.0]) for (const q of [-0.28, 0.28]) box(s + q, t, 0, 0.05, 0.05, 0.36, wood); } const [x, z] = W(FX, 2.1); g.cyl(x, Y, z, 0.05, 0.04, 2.5, 7, white, PL); g.cyl(x, Y + 2.2, z, 1.55, 0.05, 0.55, 12, col('#f0c23c'), PL); g.cyl(x, Y + 0.42, z, 0.36, 0.36, 0.04, 14, white, PL); }
      else { const [x, z] = W(FX, 3.0); g.cyl(x, Y, z, 0.6, 0.45, 0.35, 10, dark, PL); g.cyl(x, Y + 0.35, z, 0.11, 0.09, 1.1, 8, steel, PL); }
    },
    open(D) {
      st.D = D;
      if (kind === 'pigeons') for (let i = 0; i < 8; i++) { const c = col(['#8d97a3', '#e9e6de', '#6d7681', '#b9a48c'][i % 4]), me = mesh((g) => { g.box(0, -0.05, 0, 0.09, 0.2, 0.09, 0, c, IN); g.box(0, 0.0, -0.13, 0.06, 0.07, 0.07, 0, col('#4a6a72'), IN); g.box(0, 0.02, -0.18, 0.02, 0.04, 0.02, 0, col('#e0a03c'), IN); g.box(0, -0.03, 0.16, 0.07, 0.14, 0.02, 0, c, IN); }), wing = [-1, 1].map((k) => { const w = mesh((g) => g.box(k * 0.11, 0, 0, 0.2, 0.13, 0.015, 0, c, IN)); w.removeFromParent(); me.add(w); return w; }); st.birds.push({ me, wing, s: FX - 1.3 + (i % 5) * 0.62, t: i < 4 ? 3.1 : 1.3 + (i % 3) * 0.35, y: i < 4 ? 1.42 : 0.12, k: i }); }
      if (kind === 'dish') { st.me = mesh(dishBowl); const [x, z] = W(FX, 3.0); st.me.position.set(x, Y + 1.75, z); }
      st.pl = mesh(paperPlane); st.pl.visible = false; st.pl.scale.setScalar(1.6);
    },
    step(D, dt) {
      if (st.wet > 0) st.wet -= dt; if (st.fly > 0) st.fly -= dt;
      const p = st.plane; if (!p) return; p.t += dt; const I = ctx.input, turn = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0); p.h += turn * 0.75 * dt + Math.sin(p.t * 1.3) * 0.05 * dt; p.b = (p.b || 0) + (turn * 0.6 - (p.b || 0)) * Math.min(1, dt * 3); const v = 8.5; p.x += Math.sin(p.h) * v * dt; p.z -= Math.cos(p.h) * v * dt; p.y -= (0.45 + Math.max(0, p.t - 7) * 0.22) * dt; p.d += v * dt;
      let hitB = false; for (const c of ctx.api('city').collidersNear(p.x, p.z, 1) || []) if (c.y1 > p.y && c.minX < p.x && c.maxX > p.x && c.minZ < p.z && c.maxZ > p.z && c.id !== bid) hitB = true;
      if (hitB || p.t > 16 || p.y < env.H(p.x, p.z) + 0.6) { const m = Math.round(p.d); st.plane = null; D.call('render', 'setCameraOverride', null); D.call('player', 'setControlEnabled', true); const mem = RM().mem('upstairs') || {}; const rec = m > (mem.plane || 0); if (rec) mem.plane = m; D.toast(`${m} מטר${hitB ? ', היישר לחלון של מישהו' : ''}. ${rec ? 'שיא חדש!' : `השיא שלך: ${mem.plane}`}`, 'info', 4600); D.call('audio', 'play', rec ? 'cheer' : 'pop', { volume: 0.4 }); }
    },
    frame(D) {
      const t = D.t; if (st.me) st.me.rotation.set(0.5, -(out + st.dish), 0, 'YXZ');
      for (const b of st.birds) { const on = st.fly > 0, q = on ? Math.min(1, (9 - st.fly) / 1.4, st.fly / 1.4) : 0, a = t * 1.1 + b.k * 0.42, [hx, hz] = W(b.s, b.t), [ox, oz] = W(0, -6), r = 9 + (b.k % 3) * 1.4, k = q * q * (3 - 2 * q), fx = ox + Math.cos(a) * r, fz = oz + Math.sin(a) * r, fy = Y + 4 + Math.sin(t * 0.9 + b.k) * 1.2; b.me.position.set(hx + (fx - hx) * k, Y + b.y + (fy - Y - b.y) * k + (on ? 0 : Math.max(0, Math.sin(t * 5 + b.k * 2)) * 0.012), hz + (fz - hz) * k); b.me.rotation.set(0, on ? -(a + Math.PI) : b.k * 1.7 + Math.sin(t * 0.4 + b.k) * 0.5, 0); b.wing.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (k > 0.02 ? Math.sin(t * 22 + b.k) * 0.9 : -1.35); }); }
      const p = st.plane, me = st.pl; if (!me) return; me.visible = !!p; if (!p) return; me.position.set(p.x, p.y, p.z); me.rotation.set(-0.05, -p.h, -(p.b || 0), 'YXZ'); const s = Math.sin(p.h), c = -Math.cos(p.h); D.call('render', 'setCameraOverride', { x: p.x - s * 2.7, y: p.y + 0.42, z: p.z - c * 2.7, lx: p.x + s * 6, ly: p.y - 0.5, lz: p.z + c * 6, fov: 62 });
    },
    close(D) { if (st.plane) { D.call('render', 'setCameraOverride', null); D.call('player', 'setControlEnabled', true); } st.plane = null; for (const me of own) { me.removeFromParent(); ctx.api('render').remove(me); me.geometry.dispose(); } own.length = 0; st.birds = []; st.me = st.pl = null; },
  };
}
