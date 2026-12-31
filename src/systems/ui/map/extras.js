// אזורים שהפריסה שלהם לא בתוך world.json (r8-map). שתי דרכים להופיע במפה הצבעונית:
//   1. world.mapArt — רשימה שכל מערכת יכולה להוסיף לעולם בזמן הטעינה, בלי לגעת בקוד המפה:
//      { t:'poly', p:[[x,z]…], c }  { t:'line', p, w, c, closed }  { t:'dot', x, z, r, c }  { t:'tree', x, z, k:'oak', s }
//      { t:'box', x, z, w, d, h, a, c, top }  { t:'roof', x, z, w, d, y, h, a, c }  { t:'cyl', x, z, r, h, c }   (מטרים; a — רדיאנים; c — ‎#rrggbb)
//   2. מתאם כאן, לקובץ פריסה משותף (בלי three). import.meta.glob: אם הקובץ לא קיים במאגר — פשוט אין מתאם.
import { TAU } from './kit.js';

const SAFARI = Object.values(import.meta.glob('../../../shared/safari.js', { eager: true }))[0];
const FUN = Object.values(import.meta.glob('../../city/funpark/plan.js', { eager: true }))[0];

const PORT = Object.values(import.meta.glob('../../port/routes.js', { eager: true }))[0];
const LIC = Object.values(import.meta.glob('../../missions/licenses/center_plan.js', { eager: true }))[0];

const box4 = (a) => [Math.min(a[0], a[2]), Math.min(a[1], a[3]), Math.max(a[0], a[2]), Math.max(a[1], a[3])];

// ספארי טורבו: סוואנה, מסלול הנסיעה, בריכות, סלעים, גדר, כפר המבקרים, והחיות עצמן
function safari(path) {
  const M = SAFARI, W = M.safW, b = M.BOUNDS, box = box4([...W(b.u0, b.v0), ...W(b.u1, b.v1)]), R = (o) => [W(o.u0, o.v0), W(o.u1, o.v0), W(o.u1, o.v1), W(o.u0, o.v1)];
  const HUE = { giraffe: '#e8a53a', zebra: '#f4f4f4', ostrich: '#4a4048', gazelle: '#c98a4e', elephant: '#8e959c', hippo: '#8a6f78', rhino: '#9aa0a4', camel: '#d3a869', lion: '#e09a2c', monkey: '#7a5236', ibex: '#b08f68', peacock: '#2f8fd1' };
  const SIZE = { giraffe: 2.4, elephant: 3, hippo: 2.2, rhino: 2.2, camel: 2, lion: 1.7, zebra: 1.6 };
  return {
    box: [box[0] - 10, box[1] - 10, box[2] + 10, box[3] + 10], clear: box,
    trees: (M.ACACIA || []).map((t) => [...W(t[0], t[1]), 'olive', 1.35 * (t[2] || 1)]),
    flat(g, S) {
      const poly = (p, c) => { g.fillStyle = c; g.beginPath(); path(g, p); g.fill(); }, line = (p, w, c, cl) => { g.strokeStyle = c; g.lineWidth = Math.max(w, 1 / S.s); g.beginPath(); path(g, p, cl); g.stroke(); };
      const oval = (o, k, c) => { const p = W(o.u, o.v); g.fillStyle = c; g.beginPath(); g.ellipse(p[0], p[1], o.a + k, o.b + k, 0, 0, TAU); g.fill(); };
      g.lineJoin = g.lineCap = 'round';
      poly(R(b), '#e2c77a'); poly(R(M.YARD), '#a5cf62'); poly(R(M.PARK), '#8b8f97'); if (M.LIONS) poly(R(M.LIONS), '#d9b766');
      for (let i = 0; i < 26; i++) { const p = W(b.u0 + 10 + ((i * 73) % 283), 86 + ((i * 131) % 296)); g.fillStyle = i % 2 ? 'rgba(176,186,92,.5)' : 'rgba(203,166,92,.45)'; g.beginPath(); g.ellipse(p[0], p[1], 15 + (i % 5) * 3, 9 + (i % 4) * 2, i, 0, TAU); g.fill(); }
      const loop = M.LOOP.map((p) => W(p[0], p[1])); line([W(0, 0), W(0, 96)], 9, '#c9a877'); line(loop, (M.ROAD_W || 7) + 1.6, '#f1dfb0', true); line(loop, M.ROAD_W || 7, '#c79a63', true);
      for (const o of [M.POOL, M.HOLE]) if (o) { oval(o, 2.2, '#cbb07a'); oval(o, 0, '#3aa9bf'); oval(o, -Math.min(o.b * 0.45, 6), '#2b8fb0'); }
      line(R(b), 1, '#7a5f3e', true); if (M.LIONS) line(R(M.LIONS), 1.2, '#5d6a72', true);
    },
    solid(K) {
      if (M.HILL) { const [x, z] = W(M.HILL.u, M.HILL.v); for (let k = 0; k < 3; k++) K.cyl(x, z, M.HILL.r * (1 - k * 0.28), M.HILL.r * (0.86 - k * 0.28), (k * M.HILL.h) / 3, ((k + 1) * M.HILL.h) / 3, '#b99a70', '#d9c19a', 9, { bias: k }); }
      if (M.APES) { const [x, z] = W(M.APES.u, M.APES.v); K.cyl(x, z, M.APES.r * 0.6, M.APES.r * 0.4, 0, 4, '#a08a6a', '#c8b18b', 8); }
      for (const r of M.ROCKS || []) { const [x, z] = W(r[0], r[1]); K.cyl(x, z, r[2], r[2] * 0.6, 0, r[3], '#a4937a', '#c9baa0', 7); }
      { const [x, z] = W(M.GATE.u, M.GATE.v); for (const s of [-1, 1]) K.box(x + s * (M.GATE.w / 2 + 1), z, 3, 3, 0, 9, '#8a5a33', '#a87443'); K.box(x, z, M.GATE.w + 5, 2.4, 8, 11, '#c98a3e', '#e3b05c', 0, { bias: 3 }); }
      for (const o of [M.KIOSK, M.CLINIC]) if (o) { const [x, z] = W(o.u, o.v); K.box(x, z, o.w, o.d, 0, 3.4, '#f0e2c4'); K.roof(x, z, o.w + 1.4, o.d + 1.4, 3.4, 2.2, '#b9793c'); }
      // החיות: גוף וראש, מוגדלות מעט — כדי לזהות מה גר איפה
      for (const [k, l] of Object.entries(M.HERDS || {})) for (const a of l) { const [x, z] = W(a.u, a.v), s = (SIZE[k] || 1.3) * (a.k || 1), y = a.up || 0; K.box(x, z, s * 1.9, s, y + s * 0.5, y + s * 1.4, HUE[k] || '#a07850'); K.box(x + s * 1.2, z, s * 0.6, s * 0.6, y + s, y + s * (k === 'giraffe' ? 3.6 : 1.8), HUE[k] || '#a07850', undefined, 0, { bias: 1 }); }
    },
  };
}

// פארק הטיילת: המזח, רכבת ההרים, הקרוסלות, המגדל והרכבת הקטנה (הגלגל עצמו — minis.js)
function funpark(path) {
  // המסלולים: מערכים של x, y, z בכל חצי מטר (track.js) — נקודה כל 3 מ'
  const { PARK: P } = FUN, on = (f) => { try { const t = FUN[f](), o = []; for (let i = 0; i < t.x.length; i += 6) o.push([t.x[i], t.y[i], t.z[i]]); return o.length ? o : null; } catch (e) { return null; } };
  const CO = on('coasterTrack'), TR = on('trainTrack'), FL = on('flumeTrack');
  const deck = [[P.x0, P.z0], [P.x1, P.z0], [P.x1, P.z1], [P.x0, P.z1]], st = '#ef5b6e';
  let z0 = P.z0; for (const p of CO || []) z0 = Math.min(z0, p[2]);
  return {
    box: [P.x0 - 40, z0 - 50, P.x1 + 40, P.z1 + 20], clear: [P.x0, P.z0, P.x1, P.z1],
    flat(g, S) {
      g.fillStyle = 'rgba(8,40,70,.35)'; g.beginPath(); path(g, deck.map((p) => [p[0] + 3, p[1] + 3])); g.fill(); g.fillStyle = '#d3a873'; g.beginPath(); path(g, deck); g.fill();
      if (S.s >= 1) { g.strokeStyle = 'rgba(125,82,42,.4)'; g.lineWidth = 0.3; g.beginPath(); for (let x = P.x0 + 2; x < P.x1; x += 2.4) { g.moveTo(x, P.z0); g.lineTo(x, P.z1); } g.stroke(); }
      g.lineJoin = g.lineCap = 'round'; if (TR) { g.strokeStyle = '#6d5a48'; g.lineWidth = 1.6; g.beginPath(); path(g, TR.map((p) => [p[0], p[2]])); g.stroke(); }
    },
    solid(K) {
      const tent = (o, r, a, b, h = 6) => { for (let i = 0; i < 12; i++) { const t0 = (i / 12) * TAU, t1 = ((i + 1) / 12) * TAU; K.face([[o.x, h + 3, o.z], [o.x + Math.cos(t0) * r, h - 1.5, o.z + Math.sin(t0) * r], [o.x + Math.cos(t1) * r, h - 1.5, o.z + Math.sin(t1) * r]], i % 2 ? a : b, { bias: 3 }); } };
      if (P.carousel) tent(P.carousel, P.carousel.r, '#fff6e0', st); if (P.chairs) tent(P.chairs, P.chairs.r, '#ffffff', '#2f9fd8', 9);
      if (P.bumper) K.box(P.bumper.x, P.bumper.z, P.bumper.hx * 2, P.bumper.hz * 2, 0, 5, '#7a4fb0', '#f2b92c');
      if (P.tower) { K.box(P.tower.x, P.tower.z, 3, 3, 0, P.tower.h, '#e5483d', '#ffffff'); K.box(P.tower.x, P.tower.z, 7, 7, P.tower.h * 0.6, P.tower.h * 0.6 + 2, '#f2b92c', undefined, 0, { bias: 8, glow: '#ffd98a' }); }
      if (P.ship) { K.box(P.ship.x, P.ship.z, P.ship.L, 3.4, 3, 5.4, '#8a5a33', '#b9793c'); K.line([P.ship.x, 5, P.ship.z], [P.ship.x, 13, P.ship.z], 0.8, '#e5483d', { bias: 3 }); }
      if (P.station) K.box((P.station.x0 + P.station.x1) / 2, P.station.z, P.station.x1 - P.station.x0, 7, 0, 5, '#e9eef1', '#2f7fd1');
      for (const [T, c, w, pole] of [[CO, '#e5332b', 1.5, 3], [FL, '#38b6dc', 1.8, 0]]) if (T) T.forEach((p, i) => { const q = T[(i + 1) % T.length]; if (Math.hypot(q[0] - p[0], q[2] - p[2]) < 12) K.line(p, q, w, c, { bias: p[1] * 0.3, glow: '#ff8a6a' }); if (pole && i % pole === 0 && p[1] > 5) K.line([p[0], 0, p[2]], p, 0.5, '#f4f6f8'); });
    },
  };
}

function art(list, path) {
  const F = list.filter((a) => a && ['poly', 'line', 'dot'].includes(a.t)), V = list.filter((a) => a && ['box', 'roof', 'cyl'].includes(a.t)), t = list.filter((a) => a && a.t === 'tree');
  const b = [1e9, 1e9, -1e9, -1e9], add = (x, z, r) => { b[0] = Math.min(b[0], x - r); b[1] = Math.min(b[1], z - r); b[2] = Math.max(b[2], x + r); b[3] = Math.max(b[3], z + r); };
  for (const a of list) if (a) { if (a.p) for (const p of a.p) add(p[0], p[1], a.w || 2); else add(a.x, a.z, Math.max(a.r || 0, a.w || 0, a.d || 0, (a.h || 0) + (a.y || 0)) + 4); }
  return {
    box: b, trees: t.map((a) => [a.x, a.z, a.k, a.s]),
    flat(g) { g.lineJoin = g.lineCap = 'round'; for (const a of F) { g.beginPath(); if (a.t === 'dot') { g.arc(a.x, a.z, a.r, 0, TAU); g.fillStyle = a.c; g.fill(); } else { path(g, a.p, a.t === 'poly' || !!a.closed); if (a.t === 'poly') { g.fillStyle = a.c; g.fill(); } else { g.strokeStyle = a.c; g.lineWidth = a.w; g.stroke(); } } } },
    solid(K) { for (const a of V) { if (a.t === 'box') K.box(a.x, a.z, a.w, a.d, a.y || 0, (a.y || 0) + a.h, a.c, a.top, a.a || 0); else if (a.t === 'cyl') K.cyl(a.x, a.z, a.r, a.r, a.y || 0, (a.y || 0) + a.h, a.c, a.top); else K.roof(a.x, a.z, a.w, a.d, a.y || 0, a.h, a.c, a.a || 0); } },
  };
}

/** [{ box, clear?, trees?, flat(g, S)?, solid(K, S)? }] — מה לצייר מעבר לנתונים הרגילים */
export function extras(world, poi, path) {
  const out = [], safe = (fn) => { try { const x = fn(); if (x) out.push(x); } catch (e) { /* פריסה שהשתנתה — בלי הציור הנוסף, המפה ממשיכה */ } };
  if (SAFARI && poi.has('turbo_safari')) safe(() => safari(path));
  if (FUN && poi.has('funpark')) safe(() => funpark(path));
  const rect = (x0, z0, x1, z1, c) => ({ t: 'poly', p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], c });
  // רציף הנוסעים (3.1): הרציף והרחבה שלפניו
  if (PORT && PORT.CRUISE_QUAY && poi.has('cruise_terminal')) safe(() => { const Q = PORT.CRUISE_QUAY, P = Q.plaza; return art([rect(Q.face, Q.z0, Q.x1, Q.z1, '#c9c5b9'), rect(P.x0, P.z0, P.x1, P.z1, '#ded6c2'), { t: 'line', p: [[Q.face + 1, Q.z0], [Q.face + 1, Q.z1]], w: 1, c: '#f2b92c' }], path); });
  // מרכז הרישוי (3.1): המגרש, רצועת הסלאלום והקונוסים
  if (LIC && LIC.LOT) safe(() => {
    const L = LIC.LOT, X = LIC.X, Z = LIC.Z, T = LIC.STRIP, L2 = [rect(L.x, L.z, L.x + L.w, L.z + L.d, '#8d929a')], ln = (a, w = 0.5, c = '#f6f6f0', closed) => L2.push({ t: 'line', p: a.map((q) => [X(q[0]), Z(q[1])]), w, c, closed });
    ln([[0.6, 0.6], [L.w - 0.6, 0.6], [L.w - 0.6, L.d - 0.6], [0.6, L.d - 0.6]], 0.6, '#d8dbe0', true); if (T) { ln([[4, T.v0], [L.w - 4, T.v0]]); ln([[4, T.v1], [L.w - 4, T.v1]]); for (let u = 12; u < L.w - 6; u += 9) L2.push({ t: 'dot', x: X(u), z: Z(T.v), r: 0.8, c: '#f0702a' }); }
    for (const u of LIC.STALLS || []) ln([[u - 2, 2.5], [u - 2, 9]], 0.35); return { ...art(L2, path), clear: [L.x, L.z, L.x + L.w, L.z + L.d] };
  });
  if (Array.isArray(world.mapArt) && world.mapArt.length) safe(() => art(world.mapArt, path));
  return out;
}
