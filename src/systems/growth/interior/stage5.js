// פנים שלב 5 — "מטה צוות טורבו". בקשת הבעלים: "למוסך שזה המרכז של המשחק חייב לכל רמה עיצוב פנים מדויק מאוד" ו"לא יכול לרדת בכמות התאים והגודל והעיצוב — רק להשתפר".
// שלושה מקומות (opt.place, ‏frames.js → interiorPlaces):
//   'compound' — המטה: האולם הראשי של שלב 4 ברמה גבוהה יותר (9 פתחים: 8 תאים + תא צבע) מחובר דרך מעבר זכוכית ללובי של המגדל (x 46..86, ‏z 4..28), 8 קומות של 4 מ' + גג עם מנחת.
//            קומות: 0 לובי · 1 חדר בקרה · 2 חדר ישיבות · 3 החדר של שבתאי · 4 משרד של יוסף · 5 גביעים וסיפור · 6 חדר צוות וספרייה · 7 טרקלין המנחת · 8 גג.
//   'showroom' — אולם תצוגה מזכוכית (x ‎-18..18, ‏z 0..24, גובה 7): במה מסתובבת + רכבי הדגל.
//   'fast' — אולם שירות מהיר (תאים 9–13, x ‎-21..21, ‏z 0..20.5): החלפת שמן, מצברים, בלמים, מזגן, ניקוי.
// קומות: כל קומה מצוירת דרך scope(K, n) — כל גובה (y) מוסט ב-n·4 והתנגשויות נרשמות רק לקומה (y0/y1); groundAt מחזיר את הרצפה והרמפות של 8 גרמי המדרגות (מדרגות הליכה אמיתיות), מעלית — moveTo. הפריסה: data/garage/interiors.json.
// r4-gfx-inside2: חומרים אמיתיים (שיש, פליז, עץ, עור), חלונות לרחוב בכל קומה עם אור יום וקו רקיע, אנשים וחפצים מ-props45.js, הכול מתמזג לרשתות בודדות לקומה.
import { FACE } from './kit.js';
import { ext } from './props45.js';
import chapters from '../../../../data/story/chapters.json';
import { buildHall, liftLow, sitOn, dado, rug, waterCooler, carPicture, hallBackdrop } from './stage4.js';
import {
  C, at, THREE, solid, foldAll, sofa, chair, officeChair, table, desk, counter, plant, clock, noticeBoard, lockerRow, pillar, gateFrame, bayLabel, drain, toolTrolley, compressor,
} from './lib.js';
import { unit, man, engine, extinguisher, pipe, wheel, monitor, mug, coffeeMachine, fridge, frame, pendant, downlight, bookcase, vitrine, trophy, windowWall, skyline, helicopter, tireStack, toolBoard, loft, rollingChassis } from './props45.js';

const TX0 = 46, TX1 = 86, TZ0 = 4, TZ1 = 28, FL = 4;
const LVN = ['לובי ומטה צוות טורבו', 'חדר בקרה', 'חדר ישיבות', 'החדר של שבתאי', 'המשרד של יוסף', 'גביעים וסיפור הצוות', 'חדר צוות וספרייה', 'טרקלין המנחת', 'גג — מנחת'];
let DY = 0, CUR = 0;
const LANES = [[56.6, 58.0], [60.0, 61.4]], SZB = 22.8, SZT = 27.4, CABS = [49, 53.4];   // מדרגות: מסלול A/B לסירוגין (קומה זוגית — A), בסיס z=22.8, ראש z=27.4
const laneOf = (k) => LANES[k % 2];
const grp = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y + DY, z); return g; };
const GOLD = '#d9b04a', WALN = '#5a3a22', OAK = '#8a5a34';

// כל קומה: scope(K, n) מזיז את כל הציור ב-n·4 מ' (y) ורושם התנגשויות רק לקומה הזו. מחזיר פונקציית שחזור.
function scope(K, n, colOnly = false) {
  CUR = n; DY = n * FL; const dy = DY;
  K.level(n); K.y0(dy); ext(K).dy = dy;
  if (!dy && colOnly) {   // קומת הקרקע של המגדל (הלובי): רק התנגשויות עם טווח גובה, כדי שלא יחסמו את הקומות שמעליו
    const oc0 = { seg: K.col.seg, box: K.col.box };
    K.col.seg = (ax, az, bx, bz, t = 0.12, y0, y1) => oc0.seg(ax, az, bx, bz, t, Number.isFinite(y0) ? y0 : 0, Number.isFinite(y1) ? y1 : FL);
    K.col.box = (x, z, hw, hd, y0, y1) => oc0.box(x, z, hw, hd, Number.isFinite(y0) ? y0 : 0, Number.isFinite(y1) ? y1 : FL);
    return () => { K.col.seg = oc0.seg; K.col.box = oc0.box; CUR = 0; DY = 0; };
  }
  if (!dy) return () => { CUR = 0; DY = 0; };
  const o = { box: K.box, cyl: K.cyl, beam: K.beam, flat: K.flat, wall: K.wall, glassPane: K.glassPane, sign: K.sign, floorText: K.floorText, screen: K.screen, mechanic: K.mechanic, person: K.person, lamp: K.lamp, lathe: K.lathe, light: K.light };
  const oc = { seg: K.col.seg, box: K.col.box };
  K.box = (x, y, ...r) => o.box(x, y + dy, ...r);
  K.cyl = (x, y, ...r) => o.cyl(x, y + dy, ...r);
  K.beam = (ax, ay, az, bx, by, bz, ...r) => o.beam(ax, ay + dy, az, bx, by + dy, bz, ...r);
  K.flat = (x0, z0, x1, z1, y, ...r) => o.flat(x0, z0, x1, z1, y + dy, ...r);
  K.wall = (ax, az, bx, bz, y0, y1, c, op = {}) => { o.wall(ax, az, bx, bz, y0 + dy, y1 + dy, c, { ...op, solid: false }); if (op.solid !== false && y0 < 1.5) K.col.seg(ax, az, bx, bz, op.t || 0.12); };
  K.glassPane = (x, y, ...r) => o.glassPane(x, y + dy, ...r);
  K.sign = (x, y, ...r) => o.sign(x, y + dy, ...r);
  K.floorText = (x, z, w, h, d, rot = 0, y = 0.012) => o.floorText(x, z, w, h, d, rot, y + dy);
  K.screen = (x, y, ...r) => o.screen(x, y + dy, ...r);
  K.mechanic = (...a) => { const m = o.mechanic(...a); m.group.position.y += dy; return m; };
  K.person = (...a) => { const m = o.person(...a); m.group.position.y += dy; return m; };
  K.lathe = (x, y, ...r) => o.lathe(x, y + dy, ...r);
  K.light = (x, y, ...r) => o.light(x, y + dy, ...r);
  K.lamp = (x, y, z, w = 1.2, d = 0.25, c = '#fff6df', I = 6) => { K.box(x, y - 0.08, z, w, d, 0.08, c, { glow: true }); K.box(x, y, z, w + 0.1, d + 0.1, 0.05, '#3a3f44', { mat: 'metal' }); K.light(x, y, z, { w, d, I: 0.35 + I * 0.045, r: 6.5 }); };
  K.col.seg = (ax, az, bx, bz, t = 0.12, y0, y1) => oc.seg(ax, az, bx, bz, t, Number.isFinite(y0) ? y0 : dy, Number.isFinite(y1) ? y1 : dy + FL);
  K.col.box = (x, z, hw, hd, y0, y1) => oc.box(x, z, hw, hd, Number.isFinite(y0) ? y0 : dy, Number.isFinite(y1) ? y1 : dy + FL);
  return () => { Object.assign(K, o); K.col.seg = oc.seg; K.col.box = oc.box; CUR = 0; DY = 0; ext(K).dy = 0; K.level(0); };
}
// משטח (רצפה/תקרה) מלבני עם חור מלבני (פתח גרם מדרגות): ארבע חתיכות
function slab(K, x0, z0, x1, z1, y, c, up, hole, o = {}) {
  if (!hole) { K.flat(x0, z0, x1, z1, y, c, up, o); return; }
  const [hx0, hz0, hx1, hz1] = hole;
  K.flat(x0, z0, hx0, z1, y, c, up, o); K.flat(hx1, z0, x1, z1, y, c, up, o); K.flat(hx0, z0, hx1, hz0, y, c, up, o); K.flat(hx0, hz1, hx1, z1, y, c, up, o);
}
const holeFor = (k) => { const [a, b] = laneOf(k); return [a, SZB, b, SZT]; };   // פתח גרם k (עולה מקומה k אל k+1) — בתקרת k וברצפת k+1
// חדר עבודה (z 4..22.2) עם קיר חלונות לרחוב + חדר הליבה מאחוריו (z 22.2..28) עם חורי המדרגות ברצפה ובתקרה
function workRoom(K, o) {
  const m = { floorMat: o.floorMat, wallMat: o.wallMat, ceilMat: o.ceilMat };
  K.room(TX0, TZ0, TX1, 22.2, FL, { wall: o.wall, floor: o.floor, ceil: o.ceil, ...m, doors: [{ side: 'back', a: 47, b: 63, h: 3.2 }, { side: 'front', a: TX0 + 0.5, b: TX1 - 0.5, h: 3.55 }] });
  K.room(TX0, 22.2, TX1, TZ1, FL, { wall: o.core || '#e6e3dc', floor: false, ceil: false, doors: [{ side: 'front', a: 47, b: 63, h: 3.2 }] });
  slab(K, TX0, 22.2, TX1, TZ1, 0, o.coreFloor || '#cfc9bd', true, CUR > 0 ? holeFor(CUR - 1) : null, { mat: 'terrazzo' });
  slab(K, TX0, 22.2, TX1, TZ1, FL, '#e6e6e2', false, CUR < 7 ? holeFor(CUR) : null);
  windowWall(K, TX0 + 0.5, TX1 - 0.5, TZ0, { sill: o.sill || 0, h: 3.55, every: 3, frame: o.frame, wood: o.sillWood }); skyline(K, TX0 - 60, TX1 + 60, TZ0);
  strip(K, 63, 85, 24.8, FL - 0.06, 0.55, 4);
}
// תקרה מעוצבת: קורות עץ/לבן ברשת, ספוטים שקועים ופסי אור נסתרים
function ceiling(K, c, m, { nx = 6, nz = 3, x0 = TX0, x1 = TX1, z0 = TZ0, z1 = 22.2, I = 0.46, warm = '#fff1d6', beam = 0.22, h = 0.16, spots = true, y = FL } = {}) {
  const u = unit(K, 0, 0), sx = (x1 - x0) / nx, sz = (z1 - z0) / nz;
  for (let i = 0; i <= nx; i++) u.box(x0 + i * sx, y - h, (z0 + z1) / 2, beam, z1 - z0, h, c, m); for (let j = 0; j <= nz; j++) u.box((x0 + x1) / 2, y - h, z0 + j * sz, x1 - x0, beam, h - 0.01, c, m);
  // ספוטים: גוף זוהר והשתקפות לכל אחד; האור עצמו נאפה כפס אחד לכל שורה (הרבה פחות חישוב בכניסה)
  if (spots) for (let j = 0; j < nz; j++) { const z = z0 + (j + 0.5) * sz; strip(K, x0 + sx * 0.5, x1 - sx * 0.5, z, y, I); for (let i = 0; i < nx; i++) { downlight(K, x0 + (i + 0.5) * sx, y, z, 0, warm, 0.34); K.light(x0 + (i + 0.5) * sx, y, z, { w: 0.34, d: 0.34, I: 0.2, r: 0.9 }); } }
}
const strip = (K, x0, x1, z, y, I, r = 4.4) => K.light((x0 + x1) / 2, y, z, { w: x1 - x0, d: 0.3, I, r, shape: false });
// קיר עץ/לוחות: פסים אנכיים לאורך x (הפנים ל-face), עם פס אור עליון
function slats(K, x, z, w, h, face, c1 = '#6b4326', c2 = OAK, step = 0.4, led = '#ffe9bd') { const u = unit(K, x, z, face), n = Math.round(w / step); u.box(0, 0, 0.03, w, 0.05, h, c1, 'wood'); for (let k = 0; k < n; k++) u.box(-w / 2 + (k + 0.5) * w / n, 0.08, 0.075, w / n * 0.5, 0.045, h - 0.12, k % 6 === 2 ? c1 : c2, 'wood'); if (led) u.box(0, h, 0.09, w, 0.14, 0.05, led, 'glow'); return u; }
// רצפה עם שיבוצים (שיש כהה / זהב): מסגרת מלבנית
function inlay(K, x0, z0, x1, z1, t, c, m = 'marble', y = 0.006) { const u = unit(K, 0, 0), q = (a, b, c1, d) => u.quad([a, y, d], [c1, y, d], [c1, y, b], [a, y, b], c, m); q(x0, z0, x1, z0 + t); q(x0, z1 - t, x1, z1); q(x0, z0 + t, x0 + t, z1 - t); q(x1 - t, z0 + t, x1, z1 - t); }
const disc = (K, x, z, r, c, m, y = 0.007, seg = 40) => unit(K, x, z).lathe(0, y, 0, [[r, 0], [0, 0.0]], c, m, seg);
function column(K, x, z, h, c = '#efe9dd') { const u = unit(K, x, z); u.lathe(0, 0, 0, [[0.36, 0], [0.36, 0.14], [0.27, 0.2], [0.25, h - 0.3], [0.36, h - 0.08], [0.36, h]], c, 'marble', 16); for (const y of [0.2, h - 0.36]) u.lathe(0, y, 0, [[0.28, 0], [0.28, 0.05]], GOLD, 'gold', 16); K.col.box(x, z, 0.32, 0.32); }
function rope(K, pts, loop = false) { const u = unit(K, 0, 0); pts.forEach(([x, z], i) => { u.rod(x, 0, z, 0.14, 0.13, 0.03, GOLD, 'gold', 8); u.rod(x, 0.03, z, 0.024, 0.024, 0.86, GOLD, 'gold', 6); u.ell(x, 0.92, z, 0.042, 0.042, 0.042, GOLD, 'gold', 6, 3); const q = pts[i + 1] || (loop ? pts[0] : null); if (q) u.tube([[x, 0.84, z], [(x + q[0]) / 2, 0.6, (z + q[1]) / 2], [q[0], 0.84, q[1]]], 0.02, '#8a1f24', 'fabric', 5); }); }

export function* build(K, opt = {}) {
  if (opt.place === 'showroom') return yield* buildShowroom(K);
  if (opt.place === 'fast') return yield* buildFast(K);
  return yield* buildMain(K);
}

// ====================== המטה: האולם + המגדל ======================
// yield (נשימה) — רק בין קומות, אחרי done(): ‏DY ו-CUR משותפים לכל הקובץ, ובזמן הנשימה יכול להיבנות מקום אחר
function* buildMain(K) {
  foldAll(K); K.outside(25, -14, 170);
  K.level(100); yield* buildHall(K, true); K.level(0); yield;   // האולם ברמת ציור משלו — מצויר רק כשההולך בקומה 0 ליד האולם
  const acts = [];
  K.level(101); hallBackdrop(K, 7, 21); K.level(0);
  linkCorridor(K); yield;
  { const done = scope(K, 0, true); lobby(K, acts); done(); yield; }
  for (let n = 1; n <= 7; n++) { let done = scope(K, n); coreFloor(K, n, acts); done(); yield; done = scope(K, n); floors[n](K, acts); done(); yield; }
  { const done = scope(K, 8); roof(K, acts); done(); yield; }
  K.level(0);
  // מצויר רק הקומה הנוכחית (ובזמן מדרגות — גם הסמוכה); הקרקע (האולם והלובי) — רק כשההולך בקומה 0
  K.onWalk = (st) => { const lo = Math.floor((st.y + 0.02) / FL), mid = ((st.y + 0.02) % FL) > 0.1; K.showLevels((n) => (n === 100 ? lo === 0 && st.x < 50 : n === 101 ? lo === 0 && st.x >= 50 : n === 0 ? lo === 0 && st.x > 20 : n === lo || (mid && n === lo + 1))); };
  const bounds = [-38, 0, TX1, TZ1];
  return { title: 'מטה צוות טורבו', bounds, groundAt, spawn: { x: 0, z: 2.6, yaw: Math.PI, y: 0 }, actions: acts.concat(hallActions()) };
}
// גובה הרצפה: האולם והמעבר — 0; במגדל: רמפות גרמי המדרגות (יש לפי הגובה הנוכחי), פתחי הרצפה (null) ורצפת הקומה
function groundAt(x, z, y) {
  if (x < TX0) return 0;
  for (let k = 0; k <= 7; k++) { const [a, b] = laneOf(k); if (x >= a && x <= b && z >= SZB && z <= SZT && y >= k * FL - 0.5 && y <= (k + 1) * FL + 0.5) return k * FL + FL * (z - SZB) / (SZT - SZB); }
  const n = Math.max(0, Math.min(8, Math.floor((y + 0.46) / FL)));
  for (const cx of CABS) if (Math.abs(x - cx) < 1.15 && z > 25.4) return null;                 // פיר מעלית
  if (n >= 1) { const [a, b] = laneOf(n - 1); if (x >= a && x <= b && z >= SZB && z <= SZT) return null; }   // פתח המדרגות ברצפה
  return n * FL;
}
function linkCorridor(K) {
  K.room(38, TZ0, TX0, TZ1, FL, { wall: '#eceae3', floor: '#d8d2c6', floorMat: 'marble', ceil: '#eceae5', doors: [{ side: 'left', a: 22.3, b: 25.3, h: 3.0 }, { side: 'left', a: 7, b: 21, h: 3.2 }, { side: 'right', a: 7, b: 21, h: 3.2 }] });
  K.sign(42, 2.9, 4.1, 5, 0.7, K.text('מעבר — אל המגדל', { bg: '#0a141d', frame: C.turbo, fg: C.yel }), FACE.back, [0.6, 0.7], 512); plant(K, 40, 26.4, 1.4, 0); plant(K, 44, 26.4, 1.4, 1); plant(K, 39.2, 5.4, 1.4, 1); plant(K, 44.8, 5.4, 1.4, 0);
  const u = unit(K, 0, 0); for (const x of [38.9, 45.1]) u.quad([x - 0.12, 0.006, 27.4], [x + 0.12, 0.006, 27.4], [x + 0.12, 0.006, 4.6], [x - 0.12, 0.006, 4.6], C.turbo, 'marble'); for (let k = 0; k < 5; k++) { u.box(42, FL - 0.1, 6.5 + k * 4.7, 7.8, 0.26, 0.1, WALN, 'wood'); K.lamp(42, FL - 0.02, 8.8 + k * 4.2, 3.4, 0.16, '#fff1d6', 5); }
  for (const [x, f] of [[45.97, FACE.left]]) { slats(K, x, 24.6, 6.6, 2.9, f, '#6b4326', OAK, 0.44); }
  sofa(K, 42, 26.9, 2.6, Math.PI, '#2a4f7c'); clock(K, 42, 3.0, 27.94, 'z-'); extinguisher(K, 38.5, 0.9, 21.6); K.part('link');
}
function hallActions() {
  const bx = (i) => -33.78 + 8.44 * i;
  return [
    { id: 'paint', x: 33.8, z: 8.0, r: 2.6, text: 'תא הצבע — לבחור צבע', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
    { id: 'dyno', x: bx(7), z: 6.0, r: 2.6, text: 'מבחן כוח (דינמומטר)', run: () => 'הדינמומטר: הרכב על גלילים, המאוורר מקרר, והמסך מציג את עקומת ההספק.' },
    { id: 'pit', x: bx(1), z: 6.2, r: 2.4, text: 'בור שירות', run: () => 'בור השירות: מכונאי מתחת לרכב, מדרגות ברזל ומעקה.' },
    { id: 'lift', x: bx(0), z: 6.2, r: 2.6, text: 'תא 1 — תיקון ושדרוגים', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
    { id: 'parts', x: -16.4, z: 20.4, r: 2.4, text: 'מסירת חלקים', run: () => 'מחסן החלקים: שישה מדפים גבוהים, ברקוד לכל חלק, ומלגזה.' },
  ];
}

// ---------- לובי ומטה (קומה 0, x 46..86, z 4..28) ----------
function lobby(K, acts) {
  K.room(TX0, TZ0, TX1, TZ1, FL, { wall: '#ece7dc', floor: '#cbc4b6', floorMat: 'marble', ceil: false, doors: [
    { side: 'front', a: 63, b: 69, h: 2.8 }, { side: 'front', a: 49, b: 60, h: 3.6 }, { side: 'front', a: 72, b: 84, h: 3.6 },
    { side: 'left', a: 7, b: 21, h: 3.2 }, { side: 'right', a: 8, b: 20, h: 3.2 }] });
  const u = unit(K, 0, 0);
  for (const [a, b] of [[49, 60], [72, 84]]) windowWall(K, a, b, TZ0, { sill: 0.5, h: 3.6, every: 2.75, wood: WALN, sun: 0.7, depth: 5 });
  // דלתות כניסה כפולות מזכוכית עם מסגרת פליז וידיות
  K.glassPane(66, 0, TZ0 + 0.05, 5.6, 2.8, 0); K.day(63, TZ0, 69, TZ0, 0, 1, { depth: 5, sun: 0.7, len: 2.6 }); u.box(66, 2.8, TZ0 + 0.05, 6.1, 0.16, 0.14, GOLD, 'gold'); for (const x of [63, 64.9, 67.1, 69]) u.box(x, 0, TZ0 + 0.05, 0.09, 0.1, 2.8, GOLD, 'gold'); for (const s of [-1, 1]) for (const q of [0.8, 1.2]) u.tube([[66 + s * q, 0.8, TZ0 + 0.1], [66 + s * q, 0.82, TZ0 + 0.18], [66 + s * q, 1.7, TZ0 + 0.18], [66 + s * q, 1.72, TZ0 + 0.1]], 0.02, GOLD, 'gold', 6);
  u.box(66, 0, TZ0 + 1.1, 4.4, 1.7, 0.012, '#23272b', 'carpet');
  slab(K, TX0, TZ0, TX1, TZ1, FL, '#efede8', false, holeFor(0));
  ceiling(K, '#7a4e2e', 'wood', { nx: 5, nz: 2, z1: 22.2, beam: 0.3, h: 0.2, I: 0.5 });
  // רצפת שיש: מסגרת כהה וזהב, עיגול עם הלוגו במרכז
  inlay(K, 47, 5.2, 85, 21.6, 0.36, '#3a332c'); inlay(K, 47.6, 5.8, 84.4, 21.0, 0.09, '#b08a3c'); disc(K, 66, 13, 4.3, '#3a332c', 'marble', 0.007); disc(K, 66, 13, 4.1, '#b08a3c', 'marble', 0.009); disc(K, 66, 13, 4.0, '#dcd6c9', 'marble', 0.011);
  K.floorText(66, 13, 7.2, 7.2, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = C.turbo; g.lineWidth = 12; g.beginPath(); g.arc(w / 2, h / 2, w * 0.45, 0, 7); g.stroke(); g.strokeStyle = C.yel; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, w * 0.38, 0, 7); g.stroke(); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.navy; g.font = `900 ${h * 0.2}px Arial`; g.fillText('טורבו', w / 2, h / 2); }, Math.PI, 0.016);
  for (const [x, z] of [[58.5, 9.5], [73.5, 9.5], [58.5, 18.5], [80.5, 18.5]]) column(K, x, z, FL);
  // נברשת טבעות מעל העיגול
  for (const [r, y] of [[2.6, 3.25], [1.8, 3.05], [1.0, 2.85]]) { const n = 28, pts = Array.from({ length: n + 1 }, (_, k) => [66 + Math.cos(k / n * 6.28319) * r, y, 13 + Math.sin(k / n * 6.28319) * r]); u.tube(pts, 0.05, GOLD, 'gold', 5); u.tube(pts.map(([a, b, c]) => [a, b - 0.05, c]), 0.035, '#fff3d8', 'glow', 4); for (let k = 0; k < 3; k++) { const a = k * 2.094; u.box(66 + Math.cos(a) * r, y, 13 + Math.sin(a) * r, 0.012, 0.012, FL - y, GOLD, 'gold'); } } K.light(66, 3.2, 13, { w: 4.6, d: 4.6, I: 0.55, r: 6 });
  // קיר הלוגו: עץ אגוז, לוח כהה, פסי זהב מוארים
  slats(K, 75, TZ1, 20.4, 3.86, FACE.door, '#4a2f1c', '#6b4326', 0.42); u.box(75, 0.82, TZ1 - 0.16, 15.4, 0.08, 2.72, '#0a141d', 'paint'); for (const y of [0.76, 3.54]) u.box(75, y, TZ1 - 0.17, 15.6, 0.12, 0.05, GOLD, 'gold');
  K.sign(75, 0.88, TZ1 - 0.21, 15.2, 2.58, (g, w, h) => { g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, h * 0.84, w, h * 0.16); g.fillStyle = C.yel; g.fillRect(0, h * 0.8, w, h * 0.04); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.yel; g.font = `900 ${h * 0.55}px Arial`; g.fillText('טורבו', w / 2, h * 0.42); g.fillStyle = '#eaf2f8'; g.font = `700 ${h * 0.1}px Arial`; g.fillText('מטה צוות טורבו · מוסך · חילוץ · משלוחים · מוניות', w / 2, h * 0.7); }, FACE.door, [0.9, 1.0], 1024);
  // דלפק קבלה משיש ועץ עם פס פליז, מסכים, פרחים, שני פקידים
  { const dz = 18.6, o = { panel: OAK, panelMat: 'wood', trim: GOLD, led: '#ffe2a0', mat: 'marble' }; counter(K, 72, dz, 5.4, 1.2, 0, '#3a332c', '#f4efe6', 1.05, o); counter(K, 76.4, dz + 1.1, 3.8, 1.2, 0.55, '#3a332c', '#f4efe6', 1.05, o); counter(K, 67.6, dz + 1.1, 3.8, 1.2, -0.55, '#3a332c', '#f4efe6', 1.05, o);
    const q = unit(K, 72, dz, 0, 1.095); for (const x of [-1.5, 1.5]) monitor(q, x, 0, 0.1, 0.55, 1, x > 0 ? 1 : 2); q.lathe(0.3, 0, -0.3, [[0.05, 0], [0.05, 0.02], [0.02, 0.03], [0.045, 0.05], [0.02, 0.08], [0, 0.085]], GOLD, 'gold', 10); mug(q, 0.7, 0, 0.3, C.turbo); q.box(-0.5, 0, 0.1, 0.3, 0.21, 0.02, '#f4f3ee', 'paint', 0.2);
    q.lathe(2.35, 0, 0, [[0.1, 0], [0.14, 0.2], [0.11, 0.2], [0, 0.16]], GOLD, 'gold', 12); for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.06 + (k % 3) * 0.05, h = 0.42 + (k % 4) * 0.05; q.tube([[2.35, 0.15, 0], [2.35 + Math.cos(a) * r, h, Math.sin(a) * r]], 0.007, '#3f8a3a', 'leaf', 4); q.ell(2.35 + Math.cos(a) * r, h, Math.sin(a) * r, 0.045, 0.04, 0.045, ['#f4f3ee', '#f5b700', '#e8651c'][k % 3], 'leaf', 6, 2); }
    K.sign(72, 0.4, dz - 0.635, 3.4, 0.46, K.text('קבלה — מטה טורבו', { bg: '#0a141d', frame: C.yel }), FACE.door, [0.6, 0.7], 512);
    man(K, 70.5, dz + 1.1, 0, { shirt: '#f1f1ee', tie: C.turbo, pose: 'work', hat: 'kippa' }); man(K, 73.4, dz + 1.1, 0, { shirt: '#14284a', tie: C.yel, pose: 'work', hat: 'kippa', beard: true }); }
  // מפה ענקית על הקיר המזרחי במסגרת פליז + שלט קומות
  K.sign(TX1 - 0.07, 0.72, 14.5, 13, 2.75, mapDraw(2), FACE.left, [0.6, 0.7], 1024); frame(K, TX1 - 0.05, 0.72, 14.5, 13, 2.75, FACE.left, GOLD, 'gold', 0.09); for (const z of [10, 14.5, 19]) { u.tube([[TX1 - 0.04, 3.66, z], [TX1 - 0.5, 3.72, z]], 0.02, GOLD, 'gold', 5); u.box(TX1 - 0.5, 3.66, z, 0.1, 1.2, 0.06, '#fff1d6', 'glow'); K.light(TX1 - 0.6, 3.6, z, { w: 0.2, d: 1.2, I: 0.55, r: 3.5 }); }
  { const s = unit(K, 63.6, 24.6, Math.PI); s.box(0, 0, 0, 1.7, 0.5, 0.08, '#3a332c', 'marble'); s.box(0, 0.08, 0, 1.5, 0.16, 2.3, '#0a141d', 'carpaint'); for (const e of [-0.78, 0.78]) s.box(e, 0.08, 0, 0.06, 0.2, 2.36, GOLD, 'gold'); K.col.box(63.6, 24.6, 0.85, 0.25); K.sign(63.6, 0.5, 24.6 - 0.09, 1.42, 1.75, (g, w, h) => { g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, 0, w, h * 0.14); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `800 ${h * 0.1}px Arial`; g.fillText('מדריך קומות', w / 2, h * 0.07); g.textAlign = 'right'; g.font = `700 ${h * 0.082}px Arial`; LVN.forEach((n, i) => { g.fillStyle = i % 2 ? '#9fd3ea' : C.yel; g.fillText(`${i === 0 ? 'קרקע' : i === 8 ? 'גג' : i} · ${n}`, w * 0.94, h * (0.22 + i * 0.085)); }); }, FACE.door, [0.5, 0.6], 512); }
  // פינות המתנה: ספות עור סביב שטיח, בר קפה, צמחים, אורחים
  rug(K, 53, 11.2, 7.4, 5.4, '#24406a', '#c9a24a'); sofa(K, 53, 8.6, 3.4, 0, '#7a4a2c', { mat: 'leather' }); sofa(K, 53, 14.0, 3.4, Math.PI, '#7a4a2c', { mat: 'leather' }); sofa(K, 49.6, 11.3, 2.4, Math.PI / 2, '#ddd2bd'); table(K, 53, 11.3, 1.9, 1.0, 0.42, WALN); { const q = unit(K, 53, 11.3, 0, 0.42); q.box(-0.5, 0, 0.1, 0.24, 0.32, 0.02, C.turbo, 'paint', 0.4); q.box(-0.46, 0.02, 0.05, 0.24, 0.32, 0.015, '#f2f2ee', 'paint', -0.1); q.lathe(0.15, 0, 0, [[0.07, 0], [0.16, 0.08], [0.15, 0.09], [0, 0.03]], GOLD, 'gold', 12); mug(q, 0.7, 0, -0.2); }
  sitOn(K, 53, 8.6, 0, -0.9, { shirt: '#5d7486', hat: 'kippa' }); sitOn(K, 53, 14.0, Math.PI, 0.9, { shirt: '#f1f1ee', pants: '#1a1d22', hat: 'kippa', beard: true }); man(K, 57.6, 10.9, 1.9, { shirt: '#3a5f8f', hat: 'kippa' });
  counter(K, 84.4, 21.3, 2.4, 0.8, Math.PI / 2, WALN, '#f4efe6', 0.95, { mat: 'wood', panel: OAK, panelMat: 'wood', led: '#ffe2a0' }); { const q = unit(K, 84.45, 21.3, -Math.PI / 2, 0.995); coffeeMachine(q, 0.6, 0, 0.0, Math.PI); for (let k = 0; k < 6; k++) mug(q, -0.7 + (k % 3) * 0.14, 0, (k > 2 ? 0.14 : 0), ['#f2f2ee', C.turbo, C.yel][k % 3]); }
  rug(K, 79, 9.4, 5.6, 4.2, '#24406a', '#c9a24a'); sofa(K, 79, 7.3, 3.0, 0, '#ddd2bd'); for (const s of [-1, 1]) sofa(K, 79 + s * 2.5, 10.2, 1.25, -s * Math.PI / 2, '#2a4f7c'); table(K, 79, 9.9, 1.3, 0.8, 0.42, WALN);
  plant(K, 48, 6, 1.6, 0); plant(K, 61.3, 6.0, 1.6, 1); plant(K, 71, 6, 1.6, 0); plant(K, 85, 5.6, 1.6, 1); plant(K, 85.1, 26.6, 1.4, 2); plant(K, 65.4, 26.9, 1.4, 0);
  // מעלית ומדרגות: בלובי רק הכניסות (ליבה באותו מקום בכל הקומות)
  coreFloor(K, 0, acts);
  for (const x of [68, 75, 82]) downlight(K, x, FL, 24.6, 0.5);
  acts.push({ id: 'reception5', y: 0, x: 72, z: 18.6, r: 2.4, text: 'דלפק הקבלה — אפליקציית המוסך', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } });
  acts.push({ id: 'map5', y: 0, x: 83.6, z: 16, r: 3.4, text: 'מפת העיר הענקית', run: () => 'מפת העיר: הצי של טורבו מסומן בנקודות צהובות — המוסך, תחנת החילוץ והמטה.' });
  K.exits = [{ x: 66, z: 4.7, halfW: 2.4 }]; // מהלובי החוצה, בהליכה
  K.part('lobby');
}

// ---------- ליבה: שתי מעליות וחדר מדרגות בכל קומה (z 22.2..28) ----------
function coreFloor(K, n, acts) {
  const y = n * FL, u = unit(K, 0, 0);
  // חזית המעליות: קיר שיש, משקופי פליז, דלתות נירוסטה כפולות, מחוון קומה, לוח לחצנים
  u.box(51, 0, 25.45, 10, 0.16, FL, '#ddd6c8', 'marble'); u.box(51, 0, 25.36, 10, 0.03, 0.16, '#3a332c', 'marble'); K.col.seg(TX0, 25.4, 56, 25.4, 0.14);
  for (const cx of CABS) {
    for (const s of [-1, 1]) { u.box(cx + s * 0.95, 0, 25.33, 0.12, 0.1, 2.5, GOLD, 'gold'); u.box(cx + s * 0.445, 0.02, 25.35, 0.875, 0.04, 2.34, '#b9c0c5', 'metal'); u.box(cx + s * 0.445, 0.3, 25.325, 0.5, 0.012, 1.8, '#cdd3d7', 'chrome'); }
    u.box(cx, 2.38, 25.33, 2.02, 0.1, 0.12, GOLD, 'gold'); u.box(cx, 0.02, 25.345, 0.015, 0.05, 2.34, '#23282d', 'rubber');
    K.sign(cx, 2.62, 25.34, 0.9, 0.3, K.text(n === 0 ? 'קרקע' : String(n), { bg: '#0a141d', fg: '#ff5a3a', size: 24 }), FACE.door, [1.0, 1.0], 128);
  }
  u.box(51.2, 1.0, 25.35, 0.2, 0.04, 0.42, GOLD, 'gold'); for (const [yy, c] of [[1.28, '#38e06a'], [1.1, '#ff5a3a']]) u.box(51.2, yy, 25.325, 0.07, 0.02, 0.07, c, 'glow');
  for (const x of [46.6, 55.5]) if (n !== 8) plant(K, x, 24.7, 1.25, n % 3);
  // חדר המדרגות (x 56..62): קירות, דלת בקיר הקדמי (x 58..60), גרם n עולה אל n+1 במסלול לפי הקומה, מעקות
  const W = { both: true };
  K.wall(56, 22.4, 58, 22.4, 0, FL, '#ddd6c8', W); K.wall(60, 22.4, 62, 22.4, 0, FL, '#ddd6c8', W); K.wall(56, 22.4, 56, TZ1, 0, FL, '#ddd6c8', W); K.wall(62, 22.4, 62, TZ1, 0, FL, '#ddd6c8', W);
  K.wall(58, 22.4, 60, 22.4, 2.3, FL, '#ddd6c8', { both: true, solid: false }); for (const s of [58, 60]) u.box(s, 0, 22.4, 0.1, 0.2, 2.3, WALN, 'wood'); u.box(59, 2.3, 22.4, 2.1, 0.2, 0.1, WALN, 'wood');
  K.sign(59, 2.48, 22.28, 1.6, 0.4, K.text('מדרגות', { bg: '#0a141d', fg: '#9fd3ea', frame: '#38e06a' }), FACE.door, [0.8, 0.9], 256);
  if (n <= 7) { const [a, b] = laneOf(n), xm = (a + b) / 2, steps = 23, dz = (SZT - SZB) / steps;
    for (let i = 0; i < steps; i++) { const z0 = SZB + i * dz, h = FL * (i + 1) / steps; u.box(xm, Math.max(0, h - 0.5), z0 + dz / 2, b - a, dz + 0.01, Math.min(h, 0.5), '#d9d4c9', 'terrazzo'); u.box(xm, h, z0 + 0.03, b - a - 0.04, 0.05, 0.012, C.yel, 'rubber'); }
    for (const x of [a - 0.05, b + 0.05]) { u.beam([x, 0.1, SZB + 0.1], [x, FL - 0.1, SZT], 0.09, WALN, 'wood'); u.tube([[x, 0.9, SZB - 0.1], [x, 0.94, SZB], [x, FL + 0.9, SZT]], 0.028, GOLD, 'gold', 6); for (let k = 0; k < 6; k++) u.beam([x, FL * k / 5, SZB + (SZT - SZB) * k / 5], [x, FL * k / 5 + 0.92, SZB + (SZT - SZB) * k / 5], 0.03, '#c9ced2', 'chrome'); } }
  if (n >= 1) { const [a, b] = laneOf(n - 1); const ZE = SZT - 0.6; rail(u, [[b + 0.06, SZB - 0.02], [b + 0.06, ZE]]); rail(u, [[a - 0.06, ZE], [a - 0.06, SZB - 0.02], [b + 0.06, SZB - 0.02]]); K.col.seg(a - 0.05, SZB, a - 0.05, ZE, 0.05); K.col.seg(b + 0.05, SZB, b + 0.05, ZE, 0.05); K.col.seg(a, SZB, b, SZB, 0.05); }   // מעקה סביב הפתח; בראש הגרם פתוח לצדדים (קודם הוא נסגר עד הקיר, ומי שעלה ברגל נתקע)
  K.light(59, FL - 0.06, 24.6, { w: 1, d: 0.3, I: 0.6, r: 5 }); u.box(59, FL - 0.05, 23.2, 1.4, 0.24, 0.05, '#fff1d6', 'glow'); u.box(51, FL - 0.05, 23.9, 6, 0.16, 0.05, '#fff1d6', 'glow'); K.light(51, FL - 0.05, 23.9, { w: 6, d: 0.2, I: 0.6, r: 5 });
  K.col.seg(58, 22.4, 58, 22.4, 0.05);
  // מעבר קומה במעלית: פעולה ליד הדלתות (גובה הקומה y — מופיעה רק בקומה)
  if (n < 7) acts.push({ id: `lift_up_${n}`, y, x: CABS[0], z: 23.4, r: 1.6, text: `מעלית — לקומה ${n + 1}: ${LVN[n + 1]}`, run: ({ moveTo }) => { moveTo(CABS[0], 23.4, (n + 1) * FL, Math.PI); return `קומה ${n + 1} · ${LVN[n + 1]}`; } });
  if (n > 0) acts.push({ id: `lift_down_${n}`, y, x: CABS[1], z: 23.4, r: 1.6, text: `מעלית — ${n - 1 ? 'לקומה ' + (n - 1) : 'לקומת הקרקע'}: ${LVN[n - 1]}`, run: ({ moveTo }) => { moveTo(CABS[1], 23.4, (n - 1) * FL, Math.PI); return `${n - 1 ? 'קומה ' + (n - 1) : 'קומת הקרקע'} · ${LVN[n - 1]}`; } });
  if (n > 0) acts.push({ id: `lift_dir_${n}`, y, x: 51.2, z: 23.6, r: 1.4, text: 'מדריך קומות', run: () => LVN.slice(0, 8).map((t, i) => `${i ? i : 'קרקע'}: ${t}`).join(' · ') });
}
// מעקה: ידית פליז על עמודונים
function rail(u, pts, y = 0.92, c = GOLD) { u.tube(pts.map(([x, z]) => [x, y, z]), 0.028, c, 'gold', 6); for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.1)); for (let k = 0; k <= n; k++) u.box(ax + (bx - ax) * k / n, 0, az + (bz - az) * k / n, 0.03, 0.03, y, '#c9ced2', 'chrome'); } }

function mapDraw(scale = 1) {
  return (g, w, h) => {
    g.fillStyle = '#18324a'; g.fillRect(0, 0, w, h); g.fillStyle = '#254a68'; g.fillRect(w * 0.02, h * 0.06, w * 0.96, h * 0.88);
    g.fillStyle = '#2d6a49'; g.fillRect(w * 0.58, h * 0.12, w * 0.18, h * 0.28); g.fillRect(w * 0.1, h * 0.62, w * 0.13, h * 0.22);
    g.strokeStyle = '#4aa8d8'; g.lineWidth = h * 0.07; g.beginPath(); g.moveTo(0, h * 0.82); g.bezierCurveTo(w * 0.3, h * 0.45, w * 0.62, h * 0.97, w, h * 0.5); g.stroke();
    g.strokeStyle = '#d8d8d0'; g.lineWidth = Math.max(1, h * 0.012);
    for (let i = 1; i < 16 * scale; i++) { g.beginPath(); g.moveTo(w * i / (16 * scale), h * 0.06); g.lineTo(w * (i / (16 * scale) + ((i % 3) - 1) * 0.015), h * 0.94); g.stroke(); }
    for (let j = 1; j < 8; j++) { g.beginPath(); g.moveTo(w * 0.02, h * j / 8); g.lineTo(w * 0.98, h * (j / 8 + (j % 2 ? 0.02 : -0.02))); g.stroke(); }
    g.strokeStyle = '#f2c230'; g.lineWidth = h * 0.03; g.beginPath(); g.moveTo(w * 0.1, h * 0.2); g.lineTo(w * 0.9, h * 0.78); g.stroke();
    for (const [x, y, c] of [[0.32, 0.55, C.yel], [0.66, 0.4, C.yel], [0.5, 0.7, C.yel], [0.78, 0.62, '#ff5a3a']]) { g.fillStyle = c; g.beginPath(); g.arc(w * x, h * y, h * 0.035, 0, 7); g.fill(); }
    g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `800 ${h * 0.08}px Arial`; g.fillText('מפת העיר — צוות טורבו', w * 0.5, h * 0.05);
  };
}


const floors = {};
// ---------- קומה 1: חדר בקרה ----------
floors[1] = (K, acts) => {
  workRoom(K, { wall: '#62768f', floor: '#4f6077', floorMat: 'carpet', ceil: '#3d495a', wallMat: 'paint', sill: 0.9, frame: '#1d242d', core: '#4a586a', coreFloor: '#6b747e' });
  const u = unit(K, 0, 0);
  // תקרה טכנית כהה עם מסילות אור כחולות־לבנות
  for (let i = 0; i <= 8; i++) u.box(48 + i * 4.6, FL - 0.18, 13, 0.1, 18, 0.12, '#161c24', 'metal'); for (const z of [6.5, 11, 15.5, 20]) { u.box(66, FL - 0.24, z, 34, 0.1, 0.05, '#cfe6ff', 'glow'); K.light(66, FL - 0.2, z, { w: 34, d: 0.2, I: 0.62, r: 6 }); }
  // קירות: לוחות אקוסטיים עם פסי לד
  for (const [x, f] of [[TX0, FACE.right]]) { const q = unit(K, x, 13, f); for (let k = 0; k < 9; k++) { q.box(-7.6 + k * 1.9, 0.3, 0.05, 1.75, 0.06, 3.2, k % 2 ? '#4b5f7b' : '#5a7090', 'fabric'); if (k % 2) q.box(-7.6 + k * 1.9 + 0.95, 0.3, 0.06, 0.04, 0.03, 3.2, '#3aa0ff', 'glow'); } }
  { const q = unit(K, 74.6, 22.2, Math.PI); for (let k = 0; k < 11; k++) { q.box(-10.4 + k * 2.08, 0.3, 0.05, 1.95, 0.06, 3.2, k % 2 ? '#4b5f7b' : '#5a7090', 'fabric'); } q.box(0, 0.22, 0.06, 22.8, 0.03, 0.05, '#3aa0ff', 'glow'); }
  // קיר מסכים חי (K.screen — קנבס שמצויר מחדש פעמיים בשנייה): מפת העיר עם הצי הנע, רשימת הצי, יומן משימות
  const FLEET = [['גרר 1', 0.0], ['אמבולנס 1', 1.3], ['מונית 1', 2.1], ['משלוח 1', 3.2], ['גרר 2', 4.0], ['אמבולנס 2', 5.1]];
  const MS = ['חילוץ — כביש הטבעת', 'משלוח — נמל', 'מונית — נתב״ג', 'גרירה — הגדה', 'אמבולנס — קניון'];
  K.screen(TX1 - 0.06, 0.45, 15, 20, 3.0, FACE.left, (g, W, H, t) => {
    const u = W / 1536; g.save(); g.scale(u, u); g.fillStyle = '#05101a'; g.fillRect(0, 0, 1536, 230);
    mapDraw(1.4)(g, 760, 230);
    FLEET.forEach(([n, ph], i) => { const x = 760 * (0.15 + 0.7 * ((Math.sin(t * 0.12 + ph) + 1) / 2)), y = 230 * (0.25 + 0.5 * ((Math.cos(t * 0.1 + ph * 1.3) + 1) / 2)); g.fillStyle = i % 2 ? '#38e0a0' : C.yel; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 13px Arial'; g.direction = 'rtl'; g.textAlign = 'center'; g.fillText(n, x, y - 10); });
    g.fillStyle = '#0a1b29'; g.fillRect(770, 0, 380, 230); g.fillStyle = C.turbo; g.fillRect(770, 0, 380, 30); g.fillStyle = '#fff'; g.font = '800 20px Arial'; g.textAlign = 'center'; g.fillText('הצי בזמן אמת', 960, 22);
    FLEET.forEach(([n, ph], i) => { const y = 54 + i * 28, v = Math.round(30 + 25 * (Math.sin(t * 0.3 + ph) + 1)); g.textAlign = 'right'; g.fillStyle = '#eaf2f8'; g.font = '700 17px Arial'; g.fillText(n, 1136, y); g.textAlign = 'left'; g.fillStyle = v > 55 ? C.yel : '#38e0a0'; g.fillText(`${v} קמ״ש`, 790, y); });
    g.fillStyle = '#0a1b29'; g.fillRect(1160, 0, 376, 230); g.fillStyle = '#c8312b'; g.fillRect(1160, 0, 376, 30); g.fillStyle = '#fff'; g.font = '800 20px Arial'; g.textAlign = 'center'; g.fillText('יומן משימות', 1348, 22);
    MS.forEach((m, i) => { const y = 54 + i * 34; g.textAlign = 'right'; g.fillStyle = (Math.floor(t / 3) + i) % 5 === 0 ? C.yel : '#9fd3ea'; g.font = '700 17px Arial'; g.fillText(m, 1520, y); g.fillStyle = '#38e0a0'; g.fillRect(1180, y - 12, 90 * (0.2 + ((i * 0.37 + t * 0.05) % 1) * 0.8), 8); });
    g.fillStyle = '#2f7fe0'; g.fillRect(767, 0, 3, 230); g.fillRect(1148, 0, 3, 230); g.restore();
  }, 2, 1536);
  { const q = unit(K, TX1, 15, -Math.PI / 2); q.box(0, 0.3, 0.01, 14.4, 0.06, 3.3, '#10151b', 'metal'); for (const e of [-7.15, 7.15]) q.box(e, 0.3, 0.06, 0.12, 0.12, 3.3, '#2a333e', 'metal'); for (const y of [0.3, 3.54]) q.box(0, y, 0.06, 14.4, 0.14, 0.1, '#2a333e', 'metal'); q.box(0, 0.24, 0.1, 14.4, 0.05, 0.04, '#3aa0ff', 'glow'); }
  // 6 עמדות מוקדנים (שתי שורות מדורגות, פונות אל קיר המסכים) — קונסולה מעוגלת, שלושה מסכים; ארבעה מוקדנים
  for (const [row, xr] of [[0, 71], [1, 77]]) for (let k = 0; k < 3; k++) {
    const zz = 9 + k * 5; u.box(xr - 0.2, 0, zz, 3.0, 4.2, 0.1 + 0.0, '#27313d', 'carpet'); const q = unit(K, xr, zz, -Math.PI / 2, 0.1); q.box(0, 0, -0.3, 3.3, 0.5, 0.66, '#232c36', 'carpaint'); for (const s of [-1, 1]) q.box(s * 1.58, 0, -0.1, 0.1, 1.0, 0.7, '#1a2129', 'carpaint'); q.box(0, 0.66, -0.12, 3.4, 1.0, 0.05, '#4a5a6c', 'wood'); q.box(0, 0.6, -0.57, 3.3, 0.02, 0.04, '#3aa0ff', 'glow'); q.box(0, 0.62, 0.385, 3.3, 0.02, 0.03, '#3aa0ff', 'glow');
    for (let m = 0; m < 3; m++) monitor(q, (m - 1) * 0.86, 0.71, -0.3, 0.78, 1, m + k + row); for (let m = -1; m < 2; m += 2) { q.box(m * 0.5, 0.71, 0.18, 0.42, 0.15, 0.02, '#15191e', 'rubber'); } mug(q, 1.3, 0.71, 0.2, C.yel); q.box(-1.3, 0.71, 0.2, 0.14, 0.16, 0.05, '#15191e', 'rubber');
    K.col.box(xr, zz, 0.55, 1.7); officeChair(K, xr - 1.1, zz, Math.PI / 2, '#1d2833'); if ((row + k) % 2 === 0 || k === 1) sitOn(K, xr - 1.1, zz, Math.PI / 2, 0, { shirt: k % 2 ? '#14284a' : '#2f5a8a', hat: 'kippa', pose: 'desk', y: 0.1 }, 0.02);
  }
  // עמדת אחראי מורמת
  u.box(62.6, 0, 14, 4.6, 6.4, 0.3, '#27313d', 'carpet'); for (const x of [60.32, 64.88]) u.box(x, 0.12, 14, 0.02, 6.4, 0.05, '#3aa0ff', 'glow'); K.col.box(62.6, 14, 2.3, 3.2);
  { const q = unit(K, 63.6, 14, -Math.PI / 2, 0.3); q.box(0, 0, 0.1, 2.8, 0.7, 0.68, '#232c36', 'carpaint'); q.box(0, 0.68, 0, 3.0, 1.0, 0.05, '#4a5a6c', 'wood'); monitor(q, -0.6, 0.73, -0.2, 0.9, 1, 1); monitor(q, 0.6, 0.73, -0.2, 0.9, 1, 2); } man(K, 62.0, 14, Math.PI / 2, { y: 0.3, shirt: '#f1f1ee', tie: C.turbo, pose: 'hold', hat: 'kippa', beard: true, col: false }); rail(unit(K, 0, 0), [[60.4, 10.9], [60.4, 17.1]], 1.2, '#c9ced2');
  K.sign(TX0 + 0.12, 2.6, 18, 5, 0.6, K.text('חדר בקרה — צוות טורבו', { bg: '#0a141d', frame: C.turbo, fg: C.yel }), FACE.right, [0.6, 0.7], 512);
  // ארונות שרתים עם נוריות
  { const q = unit(K, 82, 21.75, Math.PI); for (let k = 0; k < 6; k++) { const x = -3.2 + k * 0.72; q.box(x, 0, 0, 0.68, 0.8, 2.1, '#15191e', 'metal'); q.box(x, 0.1, 0.405, 0.6, 0.012, 1.9, '#232b34', 'peg'); for (let r = 0; r < 7; r++) for (let e = 0; e < 3; e++) if ((r * 3 + e * 5 + k) % 4) q.quad([x - 0.2 + e * 0.12, 0.3 + r * 0.24, 0.415], [x - 0.15 + e * 0.12, 0.3 + r * 0.24, 0.415], [x - 0.15 + e * 0.12, 0.33 + r * 0.24, 0.415], [x - 0.2 + e * 0.12, 0.33 + r * 0.24, 0.415], ['#38e06a', '#3aa0ff', '#f5b700'][(r + e + k) % 3], 'glow'); } K.col.box(80.6, 21.75, 2.3, 0.45); }
  clock(K, 65.4, 2.9, 22.14, 'z-');
  // חדר תדריכים (זכוכית) בפינה הקדמית־מערבית
  K.wall(46, 14, 58, 14, 0, 1.0, '#5a7090', { both: true }); K.wall(58, 4.2, 58, 14, 0, 1.0, '#5a7090', { both: true }); K.glassPane(52, 1.0, 14, 12, 2.6, 0); K.glassPane(58, 1.0, 9.1, 9.8, 2.6, Math.PI / 2); u.box(52, 3.56, 14, 12.1, 0.1, 0.08, '#8b98a6', 'metal'); u.box(58, 3.56, 9.1, 0.1, 9.9, 0.08, '#8b98a6', 'metal'); u.box(58, 0, 14, 0.12, 0.12, 3.6, '#8b98a6', 'metal'); u.box(52, 0.98, 14, 12, 0.2, 0.04, '#8b98a6', 'metal'); u.box(58, 0.98, 9.1, 0.2, 9.8, 0.04, '#8b98a6', 'metal');
  table(K, 52, 9, 5, 1.4, 0.75, '#caa56b'); for (let k = 0; k < 4; k++) { officeChair(K, 50 + k * 1.3, 7.8, 0, '#2f5a8a'); officeChair(K, 50 + k * 1.3, 10.2, Math.PI, '#2f5a8a'); }
  frame(K, 46.1, 1.2, 9, 4, 1.7, FACE.right, '#8b98a6', 'metal', 0.06); K.sign(46.12, 1.2, 9, 4, 1.7, (gc, w, h) => { gc.fillStyle = '#f4f3ee'; gc.fillRect(0, 0, w, h); gc.fillStyle = C.turbo; gc.fillRect(0, 0, w, h * 0.16); gc.direction = 'rtl'; gc.textAlign = 'center'; gc.fillStyle = '#fff'; gc.font = `800 ${h * 0.12}px Arial`; gc.fillText('תדריך משמרת', w / 2, h * 0.12); gc.fillStyle = '#222'; gc.textAlign = 'right'; gc.font = `600 ${h * 0.1}px Arial`; ['1. מסלולי גרירה פתוחים', '2. אמבולנסים — מוכנים', '3. משלוחים — נמל וקניון', '4. חדשות המירוץ הגדול'].forEach((t, i) => gc.fillText(t, w * 0.92, h * (0.34 + i * 0.16))); }, FACE.right, [0.5, 0.6], 512);
  acts.push({ id: 'wall1', y: 4, x: 83.4, z: 15, r: 3.2, text: 'קיר המסכים — הצי בזמן אמת', run: () => 'קיר המסכים: מפת העיר, הצי בזמן אמת (מיקום ומהירות), ויומן המשימות.' });
  acts.push({ id: 'sup1', y: 4, x: 60.6, z: 14, r: 1.8, text: 'אחראי המשמרת', run: () => 'האחראי: "כל הצי בכוננות. אם יש קריאה — היא עולה על קיר המסכים."' });
  K.part('control');
};
// ---------- קומה 2: חדר ישיבות ----------
floors[2] = (K, acts) => {
  workRoom(K, { wall: '#efe7d8', floor: '#8a5a36', floorMat: 'planks', ceil: '#f0ede6', frame: '#3a4046' });
  const u = unit(K, 0, 0); ceiling(K, '#f6f3ec', 'plaster', { nx: 5, nz: 3, beam: 0.34, h: 0.22, I: 0.44 });
  // שולחן ישיבות: משטח בצורת סירה, פס פליז, רגלי לוח; 16 כיסאות עור, שטיח, מנורות תליה, מים וניירות
  rug(K, 66, 12.6, 17.6, 7.6, '#2a3f5e', '#c9a24a');
  { const top = (y, g) => Array.from({ length: 24 }, (_, k) => { const a = k / 24 * 6.28319, X = Math.cos(a), Z = Math.sin(a); return u.p(66 + Math.sign(X) * Math.abs(X) ** 0.35 * (7 + g), y, 12.6 + Math.sign(Z) * Math.abs(Z) ** 0.5 * ((1.2 + g) - 0.22 * Math.abs(Math.sign(X) * Math.abs(X) ** 0.35))); }); const G = u.G; band3(G, [top(0.68, -0.06), top(0.7, 0), top(0.75, 0)], '#5a3a22', 'wood'); band3(G, [top(0.751, -0.18), top(0.752, -0.22)], GOLD, 'gold', true);
    for (const x of [61, 66, 71]) { u.box(x, 0, 12.6, 0.16, 1.5, 0.68, '#3a2415', 'wood'); u.box(x, 0, 12.6, 0.5, 1.7, 0.06, GOLD, 'gold'); } u.box(66, 0.752, 12.6, 9, 0.3, 0.006, '#23272b', 'leather'); K.col.box(66, 12.6, 7, 1.2); }
  for (let k = 0; k < 7; k++) { const x = 60.6 + k * 1.8; officeChair(K, x, 10.9, 0, '#23272b', { high: true }); officeChair(K, x, 14.3, Math.PI, '#23272b', { high: true }); u.box(x, 0.755, 11.8, 0.21, 0.3, 0.012, '#f4f3ee', 'paint', 0.05 * (k % 3)); u.box(x, 0.755, 13.4, 0.21, 0.3, 0.012, '#f4f3ee', 'paint', -0.06 * (k % 2)); u.rod(x + 0.3, 0.755, 12.0, 0.03, 0.035, 0.12, '#cfe6ee', 'glass', 7); u.rod(x - 0.3, 0.755, 13.2, 0.03, 0.035, 0.12, '#cfe6ee', 'glass', 7); }
  officeChair(K, 58.0, 12.6, Math.PI / 2, '#23272b', { high: true }); officeChair(K, 74.0, 12.6, -Math.PI / 2, '#23272b', { high: true });
  sitOn(K, 62.4, 10.9, 0, 0, { shirt: '#f1f1ee', tie: '#8a1f24', hat: 'kippa', pose: 'desk' }, 0.02); sitOn(K, 66, 14.3, Math.PI, 0, { shirt: '#9fc3e6', hat: 'kippa', pose: 'desk', beard: true }, 0.02); sitOn(K, 69.6, 10.9, 0, 0, { shirt: '#14284a', hat: 'kippa', pose: 'desk' }, 0.02);
  for (let k = 0; k < 5; k++) pendant(K, 60 + k * 3, 2.35, 12.6, { r: 0.34, c: '#1d2126', drop: 1.5, I: 0.5 });
  // קיר הצגה: לוחות עץ, מסך גדול עם מדד "טורבו מול מגה"
  slats(K, 74.6, 22.2, 22.4, 3.9, FACE.door, '#6b4326', OAK, 0.44); u.box(74.4, 0.72, 22.06, 10.4, 0.08, 2.7, '#15191e', 'rubber'); K.sign(74.4, 0.8, 22.0, 10.2, 2.54, (g, w, h) => { g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, 0, w, h * 0.16); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `900 ${h * 0.12}px Arial`; g.fillText('טורבו מול מגה־מוטורס', w / 2, h * 0.09);
    for (const [i, nm, v, c] of [[0, 'טורבו', 123, C.yel], [1, 'מגה', 90, '#c8312b']]) { const y = h * (0.3 + i * 0.3); g.fillStyle = '#0f2230'; g.fillRect(w * 0.18, y, w * 0.72, h * 0.18); g.fillStyle = c; g.fillRect(w * 0.18, y, w * 0.72 * Math.min(1, v / 130), h * 0.18); g.fillStyle = '#fff'; g.textAlign = 'right'; g.font = `800 ${h * 0.12}px Arial`; g.fillText(nm, w * 0.97, y + h * 0.09); g.textAlign = 'left'; g.fillText(String(v), w * 0.2, y + h * 0.09); } }, FACE.door, [0.6, 0.7], 1024);
  // מזנון: ארון אגוז, קפה, ספלים, קנקנים
  counter(K, 84.9, 14, 5.0, 0.7, Math.PI / 2, WALN, '#f4efe6', 0.9, { mat: 'wood', panel: OAK, panelMat: 'wood', trim: GOLD }); { const q = unit(K, 84.95, 14, -Math.PI / 2, 0.945); coffeeMachine(q, 1.7, 0, 0, Math.PI); for (let k = 0; k < 8; k++) mug(q, 0.3 + (k % 4) * 0.14, 0, (k > 3 ? 0.14 : 0), ['#f2f2ee', C.turbo, C.yel][k % 3]); for (const e of [-0.6, -0.9]) q.lathe(e, 0, 0, [[0.07, 0], [0.09, 0.12], [0.05, 0.22], [0.055, 0.27], [0, 0.27]], '#cfe6ee', 'glass', 10); q.lathe(-1.6, 0, 0, [[0.09, 0], [0.24, 0.1], [0.23, 0.11], [0, 0.05]], GOLD, 'gold', 14); for (let k = 0; k < 6; k++) q.ell(-1.6 + Math.cos(k) * 0.1, 0.11, Math.sin(k) * 0.1, 0.05, 0.05, 0.05, ['#c8312b', '#e0a020', '#5f9a3c'][k % 3], 'carpaint', 6, 3); }
  frame(K, TX1 - 0.04, 1.6, 14, 3.4, 1.6, FACE.left, GOLD, 'gold', 0.07); K.sign(TX1 - 0.06, 1.6, 14, 3.4, 1.6, mapDraw(1), FACE.left, [0.6, 0.6], 512);
  // דגם המתחם בקנה מידה על שולחן צד: אולם, מגדל, אולם תצוגה, כבישים ועצים
  { const q = unit(K, 50.5, 13.5, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) q.box(a * 1.5, 0, b * 0.95, 0.1, 0.1, 0.78, WALN, 'wood'); q.box(0, 0.78, 0, 3.3, 2.2, 0.08, WALN, 'wood'); q.box(0, 0.86, 0, 3.1, 2.0, 0.02, '#7a9a5a', 'leaf'); q.box(0, 0.88, 0.72, 3.1, 0.3, 0.006, '#4a4c50', 'rubber'); q.box(-0.5, 0.88, -0.15, 1.7, 0.75, 0.24, '#e9eef1', 'paint'); q.box(-0.5, 1.12, -0.15, 1.72, 0.77, 0.03, C.turbo, 'carpaint'); for (let k = 0; k < 8; k++) q.box(-1.23 + k * 0.21, 0.88, 0.232, 0.15, 0.012, 0.15, '#23344a', 'glass'); q.box(0.8, 0.88, -0.2, 0.55, 0.42, 0.95, '#bcd3dc', 'glass'); for (let k = 0; k < 8; k++) q.box(0.8, 0.96 + k * 0.115, -0.2, 0.57, 0.44, 0.015, '#f1f1ee', 'paint'); q.lathe(0.8, 1.83, -0.2, [[0.16, 0], [0.16, 0.01], [0, 0.01]], C.yel, 'carpaint', 12); q.box(1.25, 0.88, 0.35, 0.36, 0.3, 0.13, '#bcd3dc', 'glass'); for (let k = 0; k < 7; k++) q.lathe(-1.35 + k * 0.45, 0.88, 0.5, [[0.07, 0.04], [0.05, 0.12], [0, 0.17]], '#3f7f3c', 'leaf', 6); K.glassPane(50.5, 0.88, 12.5, 3.1, 0.35, 0); K.glassPane(50.5, 0.88, 14.5, 3.1, 0.35, 0); K.col.box(50.5, 13.5, 1.65, 1.1); K.light(50.5, 3.9, 13.5, { I: 0.5, r: 3 }); }
  plant(K, 47.2, 6, 1.6, 0); plant(K, 84.8, 6, 1.6, 1); plant(K, 84.8, 20.6, 1.5, 0); noticeBoard(K, TX0 + 0.08, 1.3, 19.4, 1.8, 1.2, 'סדר היום\nמרוץ גדול · צי · משלוחים', FACE.right); clock(K, 64.8, 2.9, 22.14, 'z-');
  frame(K, TX0 + 0.05, 1.3, 9, 2.4, 1.5, FACE.right, GOLD, 'gold', 0.06); K.sign(TX0 + 0.07, 1.3, 9, 2.4, 1.5, carPicture('#2f7fe0', 'השביט של טורבו'), FACE.right, [0.6, 0.6], 256);
  K.part('meeting');
};
// ---------- קומה 3: החדר של שבתאי ----------
floors[3] = (K, acts) => {
  workRoom(K, { wall: '#eeeae0', floor: '#9aa4ac', floorMat: 'epoxy', ceil: '#d6dadd', sill: 0.9, frame: '#4a5158' });
  const u = unit(K, 0, 0); for (const z of [6.5, 11.5, 16.5, 21]) { u.box(66, FL - 0.32, z, 39.5, 0.12, 0.22, '#8b98a4', 'metal'); } for (const z of [9, 17.5]) { strip(K, 50, 84, z, FL - 0.36, 0.62, 6); for (const x of [51, 59, 67, 75, 83]) { u.box(x, FL - 0.36, z, 0.32, 3.7, 0.07, '#5a6268', 'metal'); u.box(x, FL - 0.4, z, 0.22, 3.6, 0.04, '#f2f8ff', 'glow'); K.light(x, FL - 0.4, z, { w: 0.22, d: 3.6, I: 0.15, r: 1 }); } } pipe(K, [[46.3, 3.6, 19.2], [85.7, 3.6, 19.2]], 0.16, '#b9c1c7', 'metal', 8, 7);
  // שולחנות שרטוט משופעים ושרטוטי קיר
  const bp = (kind) => (g, w, h) => { g.fillStyle = '#1b4a7a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#cfe8ff'; g.lineWidth = 2; g.strokeRect(8, 8, w - 16, h - 16); g.beginPath();
    if (kind === 'engine') { for (let i = 0; i < 4; i++) { g.rect(w * (0.15 + i * 0.19), h * 0.3, w * 0.14, h * 0.4); g.moveTo(w * (0.22 + i * 0.19), h * 0.3); g.lineTo(w * (0.22 + i * 0.19), h * 0.1); } g.rect(w * 0.1, h * 0.7, w * 0.8, h * 0.12); }
    else if (kind === 'chassis') { g.rect(w * 0.1, h * 0.4, w * 0.8, h * 0.22); g.moveTo(w * 0.1, h * 0.5); g.lineTo(w * 0.9, h * 0.5); g.arc(w * 0.25, h * 0.7, h * 0.12, 0, 6.3); g.moveTo(w * 0.85, h * 0.7); g.arc(w * 0.75, h * 0.7, h * 0.12, 0, 6.3); }
    else if (kind === 'plane') { g.moveTo(w * 0.1, h * 0.5); g.lineTo(w * 0.9, h * 0.5); g.moveTo(w * 0.5, h * 0.2); g.lineTo(w * 0.5, h * 0.8); g.moveTo(w * 0.35, h * 0.5); g.lineTo(w * 0.45, h * 0.25); g.lineTo(w * 0.55, h * 0.25); g.lineTo(w * 0.65, h * 0.5); }
    else { g.arc(w * 0.5, h * 0.5, h * 0.3, 0, 6.3); g.moveTo(w * 0.5, h * 0.2); g.lineTo(w * 0.5, h * 0.8); g.moveTo(w * 0.2, h * 0.5); g.lineTo(w * 0.8, h * 0.5); g.arc(w * 0.5, h * 0.5, h * 0.12, 0, 6.3); }
    g.stroke(); g.fillStyle = '#cfe8ff'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `700 ${h * 0.09}px Arial`; g.fillText({ engine: 'מנוע V8 — חתך', chassis: 'שלדת על', plane: 'כנף ומנוע סילון', gear: 'תיבת הילוכים' }[kind], w / 2, h * 0.94); };
  K.sign(TX0 + 0.06, 0.95, 13.6, 14.4, 2.5, (g, w, h) => { g.fillStyle = '#e9e3d6'; g.fillRect(0, 0, w, h); ['engine', 'chassis', 'plane', 'gear', 'engine', 'chassis'].forEach((k, i) => { g.save(); g.translate(w * (i / 6) + 8, 8); bp(k)(g, w / 6 - 16, h - 16); g.restore(); }); }, FACE.right, [0.5, 0.6], 1536); frame(K, TX0 + 0.05, 0.95, 13.6, 14.4, 2.5, FACE.right, '#30353a', 'metal', 0.07); { const q = unit(K, TX0, 13.6, FACE.right); q.box(0, 3.55, 0.35, 14, 0.12, 0.06, '#fff6e2', 'glow'); }
  for (let k = 0; k < 3; k++) { const z = 9 + k * 4.4, q = unit(K, 55.6, z, Math.PI / 2); for (const s of [-1, 1]) { q.beam([s * 0.7, 0, 0.3], [s * 0.7, 0.95, -0.1], 0.06, '#30353a'); q.beam([s * 0.7, 0, -0.35], [s * 0.7, 0.8, 0.1], 0.06, '#30353a'); q.box(s * 0.7, 0, 0, 0.07, 0.9, 0.05, '#30353a', 'metal'); } q.beam([-0.7, 0.3, 0.1], [0.7, 0.3, 0.1], 0.04, '#30353a');
    const T = (a, b, o) => [a, 1.0 + b * 0.38 + o, b * 0.92], pn = (a0, b0, a1, b1, o, c, m) => q.quad(T(a0, b1, o), T(a1, b1, o), T(a1, b0, o), T(a0, b0, o), c, m); pn(-1.0, -0.62, 1.0, 0.62, 0, '#c9a06a', 'wood'); q.quad(T(-1, -0.62, -0.05), T(1, -0.62, -0.05), T(1, 0.62, -0.05), T(-1, 0.62, -0.05), '#a5794a', 'wood'); q.box(0, 0.76, -0.6, 2.0, 0.05, 0.06, '#a5794a', 'wood'); pn(-0.85, -0.5, 0.75, 0.5, 0.008, k % 2 ? '#f4f3ee' : '#1f4f82', 'paint'); for (let e = 0; e < 5; e++) pn(-0.65, -0.36 + e * 0.16, 0.2 + (e % 3) * 0.16, -0.345 + e * 0.16, 0.012, k % 2 ? '#2a5a94' : '#d5e8f8', 'paint'); pn(0.35, -0.4, 0.62, -0.1, 0.012, k % 2 ? '#c8312b' : '#d5e8f8', 'paint'); q.tube([T(-0.9, 0.55, 0.02), T(-0.75, 0.3, 0.45), T(-0.3, 0.2, 0.5)], 0.014, '#30353a', 'metal', 5); q.lathe(-0.3, 1.52, 0.18, [[0.1, 0], [0.04, 0.1], [0, 0.11]], '#c8312b', 'carpaint', 10); q.lathe(-0.3, 1.52, 0.18, [[0, 0.01], [0.09, 0.002]], '#fff3d8', 'glow', 10); K.col.box(55.6, z, 0.65, 1.0);
    { const s = unit(K, 54.1, z); for (let e = 0; e < 4; e++) s.beam([Math.cos(e * 1.57 + 0.78) * 0.2, 0, Math.sin(e * 1.57 + 0.78) * 0.2], [Math.cos(e * 1.57 + 0.78) * 0.09, 0.66, Math.sin(e * 1.57 + 0.78) * 0.09], 0.03, '#c9ced2', 'chrome'); s.lathe(0, 0.66, 0, [[0.17, 0], [0.18, 0.05], [0, 0.06]], '#c8312b', 'leather', 12); } }
  // מדף דגמים: מכוניות קטנות אמיתיות, מטוס, אונייה
  { const q = unit(K, 85.2, 13, -Math.PI / 2); q.box(0, 0, -0.28, 10, 0.03, 3.0, WALN, 'wood'); for (const y of [0.1, 0.8, 1.5, 2.2]) q.box(0, y, 0, 10, 0.6, 0.05, OAK, 'wood'); for (const e of [-5, -2.5, 0, 2.5, 5]) q.box(e, 0, 0, 0.06, 0.6, 3.0, WALN, 'wood'); q.box(0, 2.98, 0, 10.1, 0.66, 0.06, WALN, 'wood'); K.col.box(85.2, 13, 0.32, 5);
    const CR = [['sport', '#2f7fe0'], ['oldpickup', '#2f6fb0'], ['jeep', '#c8312b'], ['wedge', '#f5b700']]; CR.forEach(([t, c], i) => K.car(85.15, 13 - 4.1 + (i % 4) * 2.5 + (i > 3 ? 1.2 : 0), Math.PI / 2 + 0.25, c, { type: t, lod: 2, s: 0.2, y: i > 3 ? 1.55 : 0.86, solid: false }));
    q.tube([[-3.6, 2.42, 0], [-3.4, 2.42, 0], [-2.4, 2.44, 0], [-2.2, 2.5, 0]], [0.02, 0.07, 0.06, 0.01], '#e9eef1', 'carpaint', 8, { caps: true }); q.quad([-3.1, 2.42, -0.28], [-2.75, 2.42, -0.28], [-2.75, 2.42, 0.28], [-3.1, 2.42, 0.28], C.turbo, 'carpaint', true); q.box(-2.27, 2.45, 0, 0.12, 0.01, 0.17, C.turbo, 'carpaint'); q.rbox(3.2, 1.55, 0, 1.3, 0.28, 0.14, '#1f4f7a', 'carpaint', 0.06); q.box(3.0, 1.69, 0, 0.6, 0.2, 0.1, '#f1f1ee', 'paint'); q.box(3.1, 1.79, 0, 0.12, 0.12, 0.12, '#c8312b', 'carpaint'); for (let k = 0; k < 5; k++) q.box(-4.4 + k * 0.32, 0.15, 0, 0.26, 0.4, 0.34, ['#7a2a22', '#23466e', '#2c5a3a', '#5a4020', '#30353c'][k], 'books'); engine(q, 1.2, 0.15, 0, 0.62, '#e0a020'); }
  // אב־טיפוס: שלדת צינורות עם מנוע ומתלים על משטח עבודה
  { u.box(76.6, 0, 14.4, 5.4, 3.2, 0.1, '#30383f', 'metal'); for (const s of [-1, 1]) u.box(76.6, 0.1, 14.4 + s * 1.55, 5.4, 0.08, 0.02, C.yel, 'carpaint'); rollingChassis(K, 76.6, 14.4, Math.PI / 2, { c: '#2f7fe0', y: 0.55 }); K.light(76.6, 3.6, 14.4, { I: 0.5, r: 4 }); }
  // מנוע על מעמד: גוש V8 אמיתי על עגלת תצוגה; ארבע בוכנות זזות וגל ארכובה מסתובב (חתך)
  { disc(K, 66, 15, 2.1, '#2a3036', 'rubber', 0.008); disc(K, 66, 15, 1.95, C.yel, 'carpaint', 0.01); disc(K, 66, 15, 1.85, '#5a646c', 'rubber', 0.012); const q = unit(K, 66, 15, Math.PI / 2); for (const s of [-1, 1]) { q.box(s * 0.45, 0.06, 0, 0.1, 1.9, 0.1, '#c8312b', 'carpaint'); for (const e of [-0.8, 0.8]) q.lathe(s * 0.45, 0.05, e, [[0, -0.03], [0.055, -0.03], [0.055, 0.03], [0, 0.03]], '#17191c', 'rubber', 8, 'x'); q.box(s * 0.45, 0.16, 0, 0.08, 0.08, 0.5, '#c8312b', 'carpaint'); } q.box(0, 0.62, 0, 1.0, 1.4, 0.06, '#4a5158', 'metal'); engine(q, 0, 0.66, -0.35, 1.25, '#2f7fe0');
    q.box(0, 0.68, 0.72, 0.5, 0.05, 0.6, '#4a5158', 'metal'); for (let i = 0; i < 4; i++) { const g = grp(66 + 0.72, 0, 15 - 0.36 + i * 0.24); g.add(solid((v) => { v.lathe(0, 1.3, 0, [[0, 0], [0.09, 0], [0.09, 0.14], [0, 0.14]], '#d5dade', 'chrome', 10); v.box(0, 0.98, 0, 0.035, 0.05, 0.32, '#8b939a', 'metal'); for (const e of [0.05, 0.09]) v.lathe(0, 1.3 + e, 0, [[0.092, 0], [0.092, 0.012]], '#30353a', 'metal', 10); })); const y0 = g.position.y; K.moving(g, (t) => { g.position.y = y0 + Math.sin(t * 4 + i * 1.571) * 0.09; }); }
    { const g = grp(66 + 0.72, 0.92, 15); g.add(solid((v) => { v.tube([[0, 0, -0.62], [0, 0, 0.62]], 0.04, '#aab1b7', 'chrome', 7); for (let i = 0; i < 4; i++) v.rbox(0, -0.09 + (i % 2) * 0.02, -0.36 + i * 0.24, 0.12, 0.05, 0.18, '#8b939a', 'metal', 0.03); v.lathe(0, 0, 0.66, [[0, -0.03], [0.2, -0.03], [0.2, 0.03], [0, 0.03]], '#5a6268', 'metal', 14, 'z'); })); K.moving(g, (t) => { g.rotation.z = t * 4; }); } K.col.box(66, 15, 1.1, 0.75); K.light(66, 3.4, 15, { I: 0.6, r: 3.5 }); rope(K, [[64.2, 13.4], [67.8, 13.4]]); }
  // שולחן עבודה עם כלים וקיר כלים, מעבדה קטנה, מדפסת תלת־ממד
  K.bench(78, 27.3, 5, 0); toolBoard(K, 78, 1.2, 27.94, 5.4, 1.8, FACE.door); K.bench(71.6, 27.3, 4, 0);
  { const q = unit(K, 71.0, 27.3, Math.PI, 0.92); q.box(0, 0, 0, 0.6, 0.55, 0.05, '#23272b', 'metal'); for (const a of [-1, 1]) q.box(a * 0.27, 0.05, 0, 0.05, 0.05, 0.6, '#c8312b', 'carpaint'); q.box(0, 0.62, 0, 0.6, 0.06, 0.06, '#c8312b', 'carpaint'); q.box(0, 0.1, 0, 0.4, 0.4, 0.015, '#8b939a', 'metal'); q.lathe(0, 0.115, 0, [[0.1, 0], [0.12, 0.05], [0.06, 0.1], [0.09, 0.16], [0, 0.16]], '#f5b700', 'carpaint', 10); q.box(0, 0.34, 0, 0.09, 0.09, 0.12, '#23272b', 'metal'); }
  { const q = unit(K, 72.6, 27.4, Math.PI, 0.92); q.rbox(0, 0, 0, 0.8, 0.4, 0.5, '#d5d2c8', 'paint', 0.03); for (let k = 0; k < 4; k++) q.lathe(0.28, 0.08 + k * 0.1, 0.2, [[0, 0], [0.028, 0], [0.028, 0.025], [0, 0.025]], '#30353a', 'rubber', 8, 'z'); K.sign(72.7, 1.02, 27.18, 0.5, 0.36, (g, w, h) => { g.fillStyle = '#04141c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#38e0a0'; g.lineWidth = 3; g.beginPath(); for (let k = 0; k < 40; k++) { const px = k / 39 * w, py = h * (0.5 + Math.sin(k * 0.9) * 0.3); k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }, FACE.door, [0.8, 0.9], 256); }
  desk(K, 71.6, 8.4, 2.8, 1.1, 0, WALN, { screens: 2, sit: 1 }); officeChair(K, 71.6, 9.6, Math.PI, '#1d2126', { high: true });
  desk(K, 49.6, 20.6, 2.2, 0.9, 0, C.wood, { screens: 2, sit: 1 }); man(K, 52, 21.9, 0, { shirt: '#2bb3a3', hat: 'kippa', beard: true, pose: 'hold', pants: '#3a3f46' });
  frame(K, 74, 0.95, 22.14, 5, 1.7, FACE.door, '#8b939a', 'metal', 0.05); K.sign(74, 0.95, 22.1, 5, 1.7, (g, w, h) => { g.fillStyle = '#f4f3ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `700 ${h * 0.12}px Arial`; g.fillText('F = m · a', w / 2, h * 0.2); g.fillText('P = T · ω', w / 2, h * 0.42); g.fillText('η = 1 − 1/r^(γ−1)', w / 2, h * 0.64); g.fillStyle = '#c8312b'; g.fillRect(w * 0.1, h * 0.76, w * 0.8, 4); }, FACE.door, [0.6, 0.6], 512); bookcase(K, 81.6, 21.95, 4.6, 2.9, Math.PI, { d: 0.34 });
  plant(K, 47.2, 5.4, 1.5, 1); plant(K, 84.6, 5.4, 1.5, 0); rug(K, 71.6, 9.2, 4.6, 3.8, '#3a5f8f', '#2a3a50');
  acts.push({ id: 'shabtai', y: 12, x: 52, z: 21.2, r: 2.0, text: 'שבתאי — המהנדס', run: () => 'שבתאי: "המנוע על המעמד הוא ה-V8 של הצי. כל חתך כאן מגיע מהשרטוטים שעל הקיר."' });
  acts.push({ id: 'engine3', y: 12, x: 66, z: 17.2, r: 2.2, text: 'המנוע על המעמד', run: () => 'חתך V8: שמונה בוכנות שזזות, גל ארכובה, ראשי צילינדרים.' });
  K.part('shabtai');
};
// ---------- קומה 4: המשרד של יוסף ----------
floors[4] = (K, acts) => {
  workRoom(K, { wall: '#e9dfcd', floor: '#7a4a2a', floorMat: 'planks', ceil: '#f3eee4', frame: '#3a2a1c' });
  const u = unit(K, 0, 0); ceiling(K, '#5a3a22', 'wood', { nx: 6, nz: 3, beam: 0.24, h: 0.2, I: 0.46, warm: '#ffe9bd' });
  // הספרייה הגדולה לאורך הקיר המערבי ומאחורי השולחן
  bookcase(K, TX0 + 0.24, 13, 16.2, 3.3, Math.PI / 2, { d: 0.42, wood: '#4a2c18' }); bookcase(K, 74.5, 21.98, 5.2, 3.3, Math.PI, { d: 0.4, wood: '#4a2c18' }); slats(K, 66.6, 22.2, 7.0, 3.5, FACE.door, '#4a2c18', '#6b4326', 0.44); slats(K, 81.8, 22.2, 8.0, 3.5, FACE.door, '#4a2c18', '#6b4326', 0.44);
  // שולחן המנהל: עץ כבד, משטח עור, מנורת שולחן, מסך, גלובוס קטן; כיסא גבוה; שני כיסאות אורחים
  rug(K, 74, 16.4, 11, 8.4, '#14284a', '#c9a24a'); inlay(K, 69.2, 12.9, 78.8, 19.9, 0.08, '#c9a24a', 'carpet', 0.021); K.floorText(74, 14.4, 3.6, 3.6, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = C.yel; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${h * 0.3}px Arial`; g.fillText('טורבו', w / 2, h / 2); }, Math.PI, 0.024);
  { const q = unit(K, 74, 18.0, 0), W1 = '#4a2c18', W2 = '#6b4326'; for (const s of [-1, 1]) { q.box(s * 1.35, 0, 0, 0.75, 1.3, 0.7, W1, 'wood'); for (let k = 0; k < 3; k++) { q.box(s * 1.35, 0.06 + k * 0.215, 0.66, 0.65, 0.016, 0.19, W2, 'wood'); q.box(s * 1.35, 0.15 + k * 0.215, 0.68, 0.14, 0.02, 0.02, GOLD, 'gold'); } q.box(s * 1.35, 0.08, -0.66, 0.6, 0.016, 0.54, W2, 'wood'); } q.box(0, 0.1, -0.55, 2.0, 0.05, 0.6, W1, 'wood'); q.box(0, 0.16, -0.585, 1.7, 0.016, 0.48, W2, 'wood'); q.box(0, 0.7, 0, 3.7, 1.55, 0.03, GOLD, 'gold'); q.box(0, 0.73, 0, 3.8, 1.65, 0.07, W1, 'wood'); q.box(0, 0.8, 0.3, 1.3, 0.7, 0.006, '#1f3a2c', 'leather');
    monitor(q, 0.95, 0.8, 0.1, 0.7, 1, 1); q.box(0, 0.806, 0.3, 0.3, 0.42, 0.012, '#f4f3ee', 'paint', 0.1); q.tube([[0.08, 0.83, 0.2], [0.18, 0.83, 0.4]], 0.008, GOLD, 'gold', 5); mug(q, 0.45, 0.8, 0.5, C.turbo); q.lathe(-1.3, 0.8, 0.0, [[0.1, 0], [0.1, 0.02], [0.02, 0.04], [0.02, 0.34], [0, 0.34]], GOLD, 'gold', 12); q.tube([[-1.52, 1.16, 0], [-1.08, 1.16, 0]], [0.075, 0.075], '#1f7a4a', 'glass', 8, { caps: true }); q.box(-1.3, 1.08, 0, 0.36, 0.1, 0.02, '#fff0cc', 'glow'); q.box(-0.55, 0.8, -0.45, 0.5, 0.1, 0.12, GOLD, 'gold'); for (const [k, c] of [[0, '#7a2a22'], [1, '#23466e'], [2, '#2c5a3a']]) q.box(1.55, 0.8 + k * 0.045, -0.4, 0.3, 0.22, 0.045, c, 'books', 0.1 * k);
    K.sign(73.45, 0.815, 17.49, 0.46, 0.09, K.text('יוסף — מנהל', { bg: '#d9b04a', fg: '#2a1a0a' }), FACE.door, [0.6, 0.6], 128); K.col.box(74, 18, 1.9, 0.82); }
  officeChair(K, 74, 19.7, Math.PI, '#4a2a1a', { high: true }); for (const s of [-1, 1]) sofa(K, 74 + s * 1.3, 15.3, 1.15, 0, '#7a4a2c', { mat: 'leather' });
  man(K, 71.2, 13.2, 0.4, { shirt: '#f1f1ee', tie: C.turbo, pants: '#14284a', hat: 'kippa', pose: 'cross' });
  // פינת ישיבה: ספות עור, שולחן קפה, מנורת רצפה
  rug(K, 53.6, 11.4, 7, 6, '#6b2a22', '#c9a24a'); sofa(K, 53.6, 8.7, 3.4, 0, '#5a3220', { mat: 'leather' }); sofa(K, 50.2, 11.6, 2.6, Math.PI / 2, '#5a3220', { mat: 'leather' }); sofa(K, 53.6, 14.3, 3.0, Math.PI, '#5a3220', { mat: 'leather' }); table(K, 53.6, 11.4, 1.8, 1.0, 0.42, '#4a2c18'); { const q = unit(K, 53.6, 11.4, 0, 0.42); mug(q, -0.5, 0, 0.1); mug(q, 0.55, 0, -0.2, C.turbo); q.box(0.1, 0, 0.1, 0.34, 0.24, 0.05, '#23466e', 'books', 0.2); q.box(0.1, 0.05, 0.1, 0.3, 0.22, 0.04, '#7a2a22', 'books', -0.1); } floorLamp(K, 50.4, 9.0); floorLamp(K, 57.2, 14.8);
  // שולחן עגול לפגישות
  { const q = unit(K, 81, 9.4); q.lathe(0, 0, 0, [[0.42, 0], [0.4, 0.05], [0.08, 0.1], [0.07, 0.72], [0.95, 0.72], [0.95, 0.77], [0, 0.77]], '#6b4326', 'wood', 24); K.col.box(81, 9.4, 0.9, 0.9); q.lathe(0, 0.77, 0, [[0.08, 0], [0.2, 0.08], [0.19, 0.09], [0, 0.03]], GOLD, 'gold', 12); for (let k = 0; k < 5; k++) q.ell(Math.cos(k * 1.25) * 0.09, 0.87, Math.sin(k * 1.25) * 0.09, 0.05, 0.05, 0.05, ['#c8312b', '#e0a020', '#5f9a3c'][k % 3], 'carpaint', 6, 3); } for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.785; chair(K, 81 + Math.sin(a) * 1.35, 9.4 + Math.cos(a) * 1.35, a + Math.PI, '#4a3022'); } pendant(K, 81, 2.4, 9.4, { r: 0.42, c: GOLD, m: 'gold', drop: 1.45, I: 0.6 });
  // כספת, דגם המגדל בפעמון זכוכית, דגל, גלובוס גדול, קולב, הדגם של הטנדר של סבא
  { const q = unit(K, 84.9, 20.9, -Math.PI / 2); q.rbox(0, 0, 0, 0.9, 0.8, 1.2, '#2a3138', 'metal', 0.04); q.box(0, 0.08, 0.41, 0.78, 0.03, 1.04, '#39424b', 'metal'); q.lathe(-0.14, 0.66, 0.43, [[0, 0], [0.09, 0], [0.09, 0.04], [0, 0.05]], GOLD, 'gold', 12, 'z'); for (let k = 0; k < 3; k++) q.beam([0.18, 0.66, 0.47], [0.18 + Math.cos(k * 2.09) * 0.12, 0.66 + Math.sin(k * 2.09) * 0.12, 0.47], 0.02, '#d5dade', 'chrome'); K.col.box(84.9, 20.9, 0.42, 0.47); }
  { const q = unit(K, 84.8, 16.6); q.box(0, 0, 0, 0.7, 0.7, 0.9, '#4a2c18', 'wood'); q.box(0, 0.9, 0, 0.78, 0.78, 0.05, GOLD, 'gold'); q.box(0, 0.95, 0, 0.32, 0.26, 1.0, '#bcd3dc', 'glass'); for (let k = 0; k < 9; k++) q.box(0, 0.97 + k * 0.115, 0, 0.34, 0.28, 0.02, '#f1f1ee', 'paint'); q.box(0, 1.97, 0, 0.36, 0.3, 0.03, C.yel, 'carpaint'); K.col.box(84.8, 16.6, 0.38, 0.38); }
  { const q = unit(K, 60.6, 18.9); q.box(0, 0, 0, 2.4, 1.3, 0.55, '#4a2c18', 'wood'); q.box(0, 0.55, 0, 2.5, 1.4, 0.05, GOLD, 'gold'); q.box(0, 0.6, 0, 2.3, 1.2, 0.02, '#7a8a5a', 'leaf'); K.car(60.6, 18.9, Math.PI / 2 - 0.2, '#2f6fb0', { type: 'oldpickup', lod: 1, s: 0.4, y: 0.62, solid: false }); K.col.box(60.6, 18.9, 1.25, 0.7); K.light(60.6, 3.8, 18.9, { I: 0.6, r: 3 }); K.sign(60.6, 0.16, 18.19, 1.4, 0.26, K.text('הטנדר של סבא זאב', { bg: '#d9b04a', fg: '#2a1a0a' }), FACE.door, [0.6, 0.6], 256); }
  { const q = unit(K, 57.6, 7.2); q.lathe(0, 0, 0, [[0.3, 0], [0.28, 0.05], [0.05, 0.1], [0.05, 0.5], [0, 0.5]], '#4a2c18', 'wood', 14); q.ell(0, 0.98, 0, 0.42, 0.42, 0.42, '#2f6f9a', 'carpaint', 16, 10); for (const [a, b, c, r] of [[0.5, 0.25, 0.1, 0.17], [2.2, 0.1, 0.16, 0.2], [3.9, 0.3, 0.12, 0.15], [5.0, -0.25, 0.14, 0.16]]) q.ell(Math.cos(a) * 0.3, 0.98 + b, Math.sin(a) * 0.3, r, r * 0.8, r, '#6f9a52', 'leaf', 8, 5); { const p = Array.from({ length: 17 }, (_, k) => { const a = -1.4 + k / 16 * 5.9; return [Math.cos(a) * 0.48, 0.98 + Math.sin(a) * 0.48, 0]; }); q.tube(p, 0.018, GOLD, 'gold', 5); } K.col.box(57.6, 7.2, 0.4, 0.4); }
  { const q = unit(K, 47.2, 21.6); q.rod(0, 0, 0, 0.18, 0.16, 0.05, GOLD, 'gold', 10); q.rod(0, 0.05, 0, 0.022, 0.018, 2.5, GOLD, 'gold', 6); q.ell(0, 2.6, 0, 0.05, 0.06, 0.05, GOLD, 'gold', 6, 3); const F = (y0, y1, c) => { for (let k = 0; k < 4; k++) q.quad([0.02 + k * 0.24, y0 - k * 0.06, k % 2 ? 0.06 : -0.02], [0.26 + k * 0.24, y0 - 0.06 - k * 0.06, k % 2 ? -0.02 : 0.06], [0.26 + k * 0.24, y1 - 0.06 - k * 0.06, k % 2 ? -0.02 : 0.06], [0.02 + k * 0.24, y1 - k * 0.06, k % 2 ? 0.06 : -0.02], c, 'fabric', true); }; F(1.7, 2.12, C.turbo); F(2.12, 2.4, C.yel); }
  // תצלום ציור של הטנדר של סבא ותצלום העיר מלמעלה
  frame(K, 64.9, 1.25, 22.06, 2.4, 1.6, FACE.door, GOLD, 'gold', 0.09); K.sign(64.9, 1.25, 22.02, 2.4, 1.6, (g, w, h) => { g.fillStyle = '#e8d9b8'; g.fillRect(0, 0, w, h); g.fillStyle = '#9fd3ea'; g.fillRect(w * 0.05, h * 0.05, w * 0.9, h * 0.5); g.fillStyle = '#6b8a5a'; g.fillRect(w * 0.05, h * 0.55, w * 0.9, h * 0.4); g.fillStyle = '#2f6fb0'; g.fillRect(w * 0.2, h * 0.45, w * 0.55, h * 0.22); g.fillRect(w * 0.55, h * 0.32, w * 0.22, h * 0.15); g.fillStyle = '#1b1d20'; g.beginPath(); g.arc(w * 0.32, h * 0.7, h * 0.07, 0, 7); g.arc(w * 0.64, h * 0.7, h * 0.07, 0, 7); g.fill(); g.fillStyle = '#5a3a22'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `700 ${h * 0.08}px Arial`; g.fillText('הטנדר של סבא', w / 2, h * 0.93); }, FACE.door, [0.7, 0.6], 512);
  frame(K, 68.4, 1.25, 22.06, 2.9, 1.6, FACE.door, GOLD, 'gold', 0.09); K.sign(68.4, 1.25, 22.02, 2.9, 1.6, mapDraw(1), FACE.door, [0.6, 0.6], 512); frame(K, 81.8, 1.3, 22.06, 3.0, 1.6, FACE.door, GOLD, 'gold', 0.09); K.sign(81.8, 1.3, 22.02, 3.0, 1.6, carPicture('#f5b700', 'הגרר הראשון של הצוות'), FACE.door, [0.6, 0.6], 256);
  noticeBoard(K, TX1 - 0.08, 1.3, 13, 1.8, 1.2, 'לוח זמנים\nפגישות היום', FACE.left); clock(K, TX1 - 0.04, 2.9, 10, 'x-');
  plant(K, 47.2, 4.9, 1.6, 0); plant(K, 85, 5.2, 1.6, 1); plant(K, 78.6, 20.9, 1.5, 0); plant(K, 63.6, 6, 1.6, 1);
  acts.push({ id: 'yosef', y: 16, x: 70.5, z: 15.0, r: 2.2, text: 'יוסף — המנהל', run: () => 'יוסף: "מכאן רואים את כל העיר. הכול התחיל בטנדר הכחול של זאב."' });
  acts.push({ id: 'van4', y: 16, x: 60, z: 21.2, r: 1.6, text: 'התמונה של הטנדר', run: () => 'הטנדר הכחול של סבא — המקום שבו התחיל צוות טורבו.' });
  K.part('yosef');
};
// ---------- קומה 5: גביעים וסיפור ----------
floors[5] = (K, acts) => {
  workRoom(K, { wall: '#2a3a52', wallMat: 'plaster', floor: '#c6bfb1', floorMat: 'marble', ceil: '#1f2836', sill: 0.9, frame: '#23272b', sillWood: WALN, core: '#e2dccf' });
  const u = unit(K, 0, 0); let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  ceiling(K, '#d9b04a', 'gold', { nx: 5, nz: 2, beam: 0.08, h: 0.06, I: 0.55, warm: '#fff0d0' }); inlay(K, 47, 5, 85, 21.4, 0.3, '#3a332c'); inlay(K, 47.5, 5.5, 84.5, 20.9, 0.08, '#b08a3c');
  for (const [ax, az, bx, bz] of [[TX1, 4, TX1, 22.2], [TX1, 22.2, 63, 22.2], [TX0, 22.2, TX0, 4]]) dado(K, ax, az, bx, bz, 0.72, '#4a2c18', { mat: 'wood', line: GOLD, lineMat: 'gold', lineH: 0.05, foot: '#2a1a0f', footMat: 'wood' });
  // ויטרינות: לאורך הקיר האחורי ושתיים באמצע
  vitrine(K, 51.4, 18.6, 7.2, 0, 6); vitrine(K, 80, 18.9, 7.2, 0, 6); vitrine(K, 47.2, 11.5, 6.4, -Math.PI / 2, 5);
  // הגביע הגדול: במה עגולה משיש, עמוד, חבל ופנס
  { const q = unit(K, 66, 13); q.lathe(0, 0, 0, [[2.0, 0], [2.0, 0.14], [1.65, 0.16], [1.65, 0.3], [0, 0.3]], '#3a332c', 'marble', 32); q.lathe(0, 0.13, 0, [[2.01, 0], [2.01, 0.03]], GOLD, 'gold', 32); q.lathe(0, 0.3, 0, [[0.62, 0], [0.62, 0.1], [0.5, 0.14], [0.5, 0.62], [0.6, 0.68], [0.6, 0.74], [0, 0.74]], '#f1ece2', 'marble', 24); q.lathe(0, 0.86, 0, [[0.505, 0], [0.505, 0.05]], GOLD, 'gold', 24); trophy(K, 66, 1.04, 13, 3.6, { base: '#1d1915' }); q.lathe(0, FL - 0.35, 0, [[1.5, 0], [1.5, 0.22], [1.42, 0.22]], GOLD, 'gold', 28); q.lathe(0, FL - 0.34, 0, [[0, 0.0], [1.46, 0]], '#fff3d8', 'glow', 28); K.light(66, 3.6, 13, { w: 2, d: 2, I: 0.95, r: 5 }); K.col.box(66, 13, 1.5, 1.5); K.col.box(66, 13, 1.95, 0.9); K.col.box(66, 13, 0.9, 1.95); }
  rope(K, Array.from({ length: 7 }, (_, k) => { const a = -1.0 + k * 0.86 - Math.PI / 2 + 0.95; return [66 + Math.cos(a + 0.5) * 2.7, 13 + Math.sin(a + 0.5) * 2.7]; }));
  K.sign(66, 0.4, 11.94 - 1.0, 1.8, 0.4, K.text('המירוץ הגדול', { bg: '#0a141d', fg: C.yel, frame: '#e0b020' }), FACE.door, [0.6, 0.7], 256); u.box(66, 0, 11.0, 1.9, 0.08, 0.84, '#1d1915', 'marble');
  // המפה של המייסד: מפה ישנה ממוסגרת (נייר ישן, כבישים בדיו, כיתוב)
  frame(K, 70, 0.95, 22.12, 6.6, 2.7, FACE.door, GOLD, 'gold', 0.12); K.sign(70, 0.95, 22.08, 6.6, 2.7, (g, w, h) => { g.fillStyle = '#d8c28c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(120,80,30,${rnd() * 0.06})`; g.fillRect(rnd() * w, rnd() * h, rnd() * 60, rnd() * 40); }
    g.strokeStyle = '#5a3a1c'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 2; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(w * (0.08 + i * 0.075), h * 0.12); g.bezierCurveTo(w * (0.1 + i * 0.07), h * 0.4, w * (0.05 + i * 0.08), h * 0.6, w * (0.09 + i * 0.075), h * 0.9); g.stroke(); } for (let j = 0; j < 6; j++) { g.beginPath(); g.moveTo(w * 0.06, h * (0.18 + j * 0.13)); g.lineTo(w * 0.94, h * (0.22 + j * 0.12)); g.stroke(); }
    g.strokeStyle = '#3a6a8a'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, h * 0.7); g.bezierCurveTo(w * 0.3, h * 0.4, w * 0.6, h * 0.9, w, h * 0.45); g.stroke(); g.fillStyle = '#7a1a1a'; g.beginPath(); g.arc(w * 0.62, h * 0.42, 14, 0, 7); g.fill(); g.fillStyle = '#3a220e'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `800 ${h * 0.09}px Arial`; g.fillText('המפה של המייסד', w / 2, h * 0.09); g.font = `600 ${h * 0.05}px Arial`; g.fillText('כאן התחיל הכול', w * 0.62, h * 0.52); }, FACE.door, [0.65, 0.6], 1024); u.box(70, 3.76, 21.8, 5, 0.1, 0.06, '#fff0cc', 'glow'); K.light(70, 3.7, 21.4, { w: 5, d: 0.2, I: 0.6, r: 3.5 });
  // תמונת המוסך של זאב: חזית המוסך הקטן (פס כחול, שלט, שתי דלתות)
  frame(K, 79, 1.25, 22.12, 3.2, 2.0, FACE.door, GOLD, 'gold', 0.1); K.sign(79, 1.25, 22.08, 3.2, 2.0, (g, w, h) => { g.fillStyle = '#9fd3ea'; g.fillRect(0, 0, w, h * 0.55); g.fillStyle = '#7a8a6a'; g.fillRect(0, h * 0.55, w, h * 0.45); g.fillStyle = '#d8d4cc'; g.fillRect(w * 0.1, h * 0.2, w * 0.8, h * 0.55); g.fillStyle = '#2f7fe0'; g.fillRect(w * 0.1, h * 0.2, w * 0.8, h * 0.07); g.fillStyle = '#5d6a75'; g.fillRect(w * 0.18, h * 0.38, w * 0.26, h * 0.37); g.fillRect(w * 0.56, h * 0.38, w * 0.26, h * 0.37); g.fillStyle = '#0a141d'; g.fillRect(w * 0.32, h * 0.29, w * 0.36, h * 0.09); g.fillStyle = '#F5B700'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `800 ${h * 0.07}px Arial`; g.fillText('טורבו', w / 2, h * 0.355); g.fillStyle = '#5a3a22'; g.font = `700 ${h * 0.08}px Arial`; g.fillText('המוסך של זאב', w / 2, h * 0.93); }, FACE.door, [0.7, 0.6], 512); K.light(79, 3.7, 21.4, { w: 2, d: 0.2, I: 0.5, r: 3 });
  // ציר זמן — 6 הפרקים מהסיפור (שמות מ-chapters.json), קו כחול־צהוב
  { const ch = (chapters.chapters || []).slice(0, 6); frame(K, TX1 - 0.04, 0.95, 11.8, 14, 2.5, FACE.left, GOLD, 'gold', 0.08);
    K.sign(TX1 - 0.07, 0.95, 11.8, 14, 2.5, (g, w, h) => { g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.strokeStyle = C.yel; g.lineWidth = 6; g.beginPath(); g.moveTo(w * 0.04, h * 0.5); g.lineTo(w * 0.96, h * 0.5); g.stroke(); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
      ch.forEach((c, i) => { const x = w * (0.92 - i * 0.16), up = i % 2 === 0; g.fillStyle = c.color || C.turbo; g.beginPath(); g.arc(x, h * 0.5, 18, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `900 ${h * 0.1}px Arial`; g.fillText(String(c.num || i + 1), x, h * 0.5 + 2); g.fillStyle = C.yel; g.font = `800 ${h * 0.085}px Arial`; g.fillText(c.name, x, h * (up ? 0.28 : 0.74)); }); g.fillStyle = '#9fd3ea'; g.font = `800 ${h * 0.09}px Arial`; g.fillText('סיפור צוות טורבו', w / 2, h * 0.08); }, FACE.left, [0.6, 0.65], 1536); for (const z of [7, 11.8, 16.6]) K.light(TX1 - 0.7, 3.6, z, { w: 0.2, d: 3, I: 0.55, r: 3.5 }); }
  // תצוגות: דגמי רכב על במות עגולות, ספסל
  for (const [x, z, t, c, a] of [[56.5, 9.2, 'sport', '#2f7fe0', 0.6], [76.5, 8.8, 'wedge', '#f5b700', 2.4], [76.2, 14.6, 'tow', '#f5b700', 0.9]]) { const q = unit(K, x, z); q.lathe(0, 0, 0, [[0.85, 0], [0.85, 0.06], [0.7, 0.1], [0.7, 0.72], [0.85, 0.78], [0.85, 0.84], [0, 0.84]], '#2a2f36', 'marble', 24); q.lathe(0, 0.6, 0, [[0.705, 0], [0.705, 0.04]], GOLD, 'gold', 24); K.car(x, z, a, c, { type: t, lod: 2, s: 0.34, y: 0.845, solid: false }); K.col.box(x, z, 0.7, 0.7); K.light(x, 3.8, z, { I: 0.6, r: 3 }); }
  for (const [x, z] of [[58.6, 13.6], [66, 6.6]]) { const q = unit(K, x, z, x < 60 ? Math.PI / 2 : 0); q.rbox(0, 0.34, 0, 2.2, 0.56, 0.12, '#8a1f24', 'leather', 0.05); for (const s of [-0.9, 0.9]) q.box(s, 0, 0, 0.06, 0.46, 0.34, GOLD, 'gold'); K.col.box(x, z, x < 60 ? 0.28 : 1.1, x < 60 ? 1.1 : 0.28); }
  man(K, 68.6, 9.2, 0.6, { shirt: '#5d7486', hat: 'kippa', beard: true }); man(K, 69.3, 9.6, 0.6, { shirt: '#e6a23c', s: 0.7, hat: 'kippa', beard: false, kippa: '#2f7fe0' });
  acts.push({ id: 'cup5', y: 20, x: 66, z: 12.2, r: 2.4, text: 'הגביע של המירוץ הגדול', run: () => 'הגביע של המירוץ הגדול — ההוכחה שצוות טורבו הגיע לפסגה.' });
  acts.push({ id: 'map5f', y: 20, x: 70, z: 20.6, r: 2.8, text: 'המפה של המייסד', run: () => 'המפה של המייסד: כל הדרכים שבהן התחיל הצוות, בדיו על נייר ישן.' });
  acts.push({ id: 'zeev5', y: 20, x: 79, z: 20.6, r: 2.2, text: 'תמונת המוסך של זאב', run: () => 'המוסך הקטן של זאב בעיר העתיקה — ממנו גדל הכול.' });
  acts.push({ id: 'time5', y: 20, x: 84, z: 12.5, r: 3.2, text: 'ציר הזמן של הסיפור', run: () => 'ששת הפרקים של צוות טורבו, מההתחלה ועד המירוץ הגדול.' });
  K.part('trophies');
};
// ---------- קומה 6: חדר צוות וספרייה ----------
floors[6] = (K, acts) => {
  workRoom(K, { wall: '#efe6d3', floor: '#b0804e', floorMat: 'planks', ceil: '#f4efe5', frame: '#5a3a22' });
  const u = unit(K, 0, 0); ceiling(K, '#8a5a34', 'wood', { nx: 6, nz: 3, beam: 0.18, h: 0.18, I: 0.46, warm: '#ffe9bd' });
  // הספרייה: ארונות לאורך הקיר המערבי ואי ארונות נמוך, סולם על מסילה
  bookcase(K, TX0 + 0.24, 13, 17, 3.4, Math.PI / 2, { d: 0.42, wood: '#6b4326' }); for (const z of [9.6, 16.2]) { bookcase(K, 58.6, z, 4.6, 1.35, Math.PI / 2, { d: 0.36, n: 3, wood: '#6b4326', deco: false }); bookcase(K, 58.24, z, 4.6, 1.35, -Math.PI / 2, { d: 0.36, n: 3, wood: '#6b4326', deco: false }); }
  { u.tube([[TX0 + 0.55, 2.9, 5], [TX0 + 0.55, 2.9, 21]], 0.02, GOLD, 'gold', 5); for (const z of [7.6, 8.1]) u.beam([TX0 + 1.1, 0, z], [TX0 + 0.56, 2.95, z], 0.05, '#5a3a22', 'wood'); for (let k = 0; k < 8; k++) u.box(TX0 + 1.05 - k * 0.063, 0.3 + k * 0.34, 7.85, 0.06, 0.5, 0.04, '#8a5a34', 'wood'); }
  // שולחנות קריאה עם מנורות ירוקות וספרים פתוחים
  for (let k = 0; k < 3; k++) { const z = 8.2 + k * 4.6; rug(K, 52.4, z, 4.4, 3.6, '#7a2a22', '#c9a24a'); table(K, 52.4, z, 2.6, 1.2, 0.76, '#7a4a28'); chair(K, 52.0, z - 1.05, 0, '#7a4a2c'); chair(K, 52.8, z + 1.05, Math.PI, '#7a4a2c'); const q = unit(K, 52.4, z, 0, 0.76); q.lathe(0, 0, 0, [[0.1, 0], [0.09, 0.02], [0.016, 0.04], [0.016, 0.34], [0, 0.34]], GOLD, 'gold', 10); q.tube([[-0.2, 0.38, 0], [0.2, 0.38, 0]], 0.07, '#1f7a4a', 'glass', 8, { caps: true }); q.box(0, 0.3, 0, 0.32, 0.08, 0.02, '#fff0cc', 'glow'); K.light(52.4, 1.6, z, { I: 0.4, r: 2.6, shape: false }); for (const s of [-1, 1]) { q.box(-0.55 * s + 0.1, 0, -0.3 * s, 0.17, 0.25, 0.025, '#f6f1e2', 'paint', 0.06); q.box(-0.55 * s - 0.08, 0, -0.3 * s, 0.17, 0.25, 0.025, '#f1ebd9', 'paint', 0.06); q.box(0.8 * s, 0, 0.2 * s, 0.3, 0.22, 0.13, ['#23466e', '#7a2a22', '#2c5a3a'][k], 'books'); } }
  sitOn(K, 52.8, 13.85, Math.PI, 0, { shirt: '#f1f1ee', pants: '#1a1d22', hat: 'kippa', beard: true, pose: 'desk' }, 0.02); sitOn(K, 52.0, 7.15, 0, 0, { shirt: '#5d7486', hat: 'kippa', pose: 'desk' }, 0.02);
  // טרקלין הצוות: ספות, שטיח, שולחן, תנור־גחלים מודרני בקיר
  rug(K, 71, 11.4, 8, 6.4, '#24406a', '#c9a24a'); sofa(K, 71, 8.2, 3.6, 0, '#2a4f7c'); sofa(K, 75.2, 11.4, 3, -Math.PI / 2, '#b8a88a'); sofa(K, 66.8, 11.4, 3, Math.PI / 2, '#b8a88a'); table(K, 71, 11.2, 1.8, 1.1, 0.42, '#6b4326'); { const q = unit(K, 71, 11.2, 0, 0.42); mug(q, -0.5, 0, 0.2, C.turbo); mug(q, 0.4, 0, -0.3); q.box(0, 0, 0.1, 0.44, 0.44, 0.02, '#caa56b', 'wood', 0.3); for (let k = 0; k < 8; k++) q.box(-0.12 + (k % 4) * 0.08, 0.02, (k >> 2) * 0.16, 0.04, 0.04, 0.05, k % 2 ? '#1b1d20' : '#f1f1ee', 'paint'); } floorLamp(K, 74.8, 8.2); floorLamp(K, 67.2, 8.2);
  sitOn(K, 71, 8.2, 0, -0.9, { shirt: '#2d5f8a', overall: true, hat: 'cap' }); sitOn(K, 75.2, 11.4, -Math.PI / 2, 0.6, { shirt: '#14284a', hat: 'kippa', beard: true }); man(K, 77.4, 17.8, 2.6, { shirt: '#3f5a78', overall: true, hat: 'cap', pose: 'hold' });
  // מטבחון: אי עם כיסאות בר, ארונות, מקרר, מכונת קפה
  { const q = unit(K, 80.6, 21.85, Math.PI); q.box(0, 0, 0, 7.6, 0.6, 0.1, '#23282d', 'rubber'); q.box(0, 0.1, 0, 7.6, 0.66, 0.78, '#2f5a63', 'wood'); q.box(0, 0.88, 0.02, 7.7, 0.72, 0.05, '#f4efe6', 'marble'); q.box(0, 0.93, -0.32, 7.6, 0.02, 0.6, '#d8cdb6', 'tile'); q.box(0, 1.55, -0.14, 7.6, 0.4, 0.8, '#2f5a63', 'wood'); q.box(0, 1.53, -0.02, 7.4, 0.05, 0.02, '#fff1d6', 'glow'); for (let k = 0; k < 9; k++) { const X = -3.38 + k * 0.845; q.box(X, 0.14, 0.338, 0.8, 0.016, 0.7, '#376873', 'wood'); q.box(X + 0.28, 0.72, 0.355, 0.13, 0.02, 0.02, GOLD, 'gold'); q.box(X, 1.58, 0.068, 0.8, 0.016, 0.74, '#376873', 'wood'); q.box(X + 0.28, 1.63, 0.085, 0.13, 0.02, 0.02, GOLD, 'gold'); } coffeeMachine(q, -2.2, 0.93, -0.04, Math.PI); q.rbox(1.6, 0.93, -0.05, 0.52, 0.4, 0.3, '#23282d', 'metal', 0.02); q.box(0.2, 0.915, 0.02, 0.8, 0.44, 0.02, '#aeb6bc', 'chrome'); q.box(0.2, 0.936, 0.02, 0.7, 0.36, 0.004, '#5a6268', 'metal'); q.tube([[0.2, 0.93, -0.24], [0.2, 1.2, -0.24], [0.2, 1.24, -0.06], [0.2, 1.16, -0.02]], 0.014, GOLD, 'gold', 6); for (let k = 0; k < 4; k++) mug(q, -1.4 + k * 0.14, 0.93, 0, ['#f2f2ee', C.turbo, C.yel, '#c8312b'][k]); K.col.box(80.6, 21.85, 3.8, 0.36); } fridge(unit(K, 85.5, 19.9, Math.PI / 2), 0, 0, 1.95);
  counter(K, 81, 19.0, 4.2, 0.9, 0, '#6b4326', '#f4efe6', 0.95, { mat: 'wood', panel: OAK, panelMat: 'wood', trim: GOLD }); for (let k = 0; k < 4; k++) { const q = unit(K, 79.5 + k * 1.0, 18.05); q.rod(0, 0, 0, 0.2, 0.2, 0.02, '#23282d', 'metal', 10); q.rod(0, 0.02, 0, 0.025, 0.025, 0.62, '#c9ced2', 'chrome', 6); q.lathe(0, 0.64, 0, [[0.18, 0], [0.2, 0.05], [0, 0.07]], '#7a4a2c', 'leather', 12); } { const q = unit(K, 81, 19, 0, 0.995); q.lathe(-1.2, 0, 0, [[0.09, 0], [0.24, 0.1], [0.23, 0.11], [0, 0.05]], '#f4f3ee', 'carpaint', 14); for (let k = 0; k < 6; k++) q.ell(-1.2 + Math.cos(k) * 0.1, 0.11, Math.sin(k) * 0.1, 0.05, 0.05, 0.05, ['#c8312b', '#e0a020', '#5f9a3c'][k % 3], 'carpaint', 6, 3); q.box(0.9, 0, 0, 0.5, 0.3, 0.03, '#a5794a', 'wood'); q.rbox(0.9, 0.03, 0, 0.32, 0.14, 0.12, '#c98a3c', 'leaf', 0.05); } for (const x of [79.8, 82.2]) pendant(K, x, 2.2, 19, { r: 0.24, c: GOLD, m: 'gold', drop: 1.7, I: 0.55 });
  frame(K, 69.5, 2.2, 22.14, 5.4, 0.9, FACE.door, WALN, 'wood', 0.08); K.sign(69.5, 2.2, 22.1, 5.4, 0.9, K.text('הספרייה של הצוות', { bg: '#caa56b', fg: '#2a1a0a', frame: '#6b4a2e' }), FACE.door, [0.6, 0.6], 512); bookcase(K, 69.5, 21.98, 7.4, 1.6, Math.PI, { d: 0.36, n: 4, wood: '#6b4326' });
  frame(K, TX1 - 0.05, 1.3, 12, 3, 1.7, FACE.left, WALN, 'wood', 0.08); K.sign(TX1 - 0.07, 1.3, 12, 3, 1.7, carPicture('#c8312b', 'הטיול השנתי של הצוות'), FACE.left, [0.6, 0.6], 256); clock(K, TX1 - 0.04, 2.7, 16, 'x-'); plant(K, 62, 5.6, 1.6, 0); plant(K, 84.8, 5.6, 1.6, 1); plant(K, 62.4, 20.6, 1.5, 1);
  acts.push({ id: 'lib6', y: 24, x: 50, z: 12, r: 2.4, text: 'הספרייה', run: () => 'ספרייה: ספרי מכניקה, מפות, ספרי לימוד וגם כמה ספרים ישנים של זאב.' });
  K.part('library');
};
// ---------- קומה 7: טרקלין המנחת ----------
floors[7] = (K, acts) => {
  workRoom(K, { wall: '#dfe6ec', floor: '#24395c', floorMat: 'carpet', ceil: '#eef1f3', frame: '#3a4046' });
  const u = unit(K, 0, 0); ceiling(K, '#f4f6f7', 'plaster', { nx: 5, nz: 2, beam: 0.5, h: 0.14, I: 0.5, warm: '#f2f8ff' }); for (const s of [6.5, 19.6]) u.box(66, FL - 0.17, s, 39, 0.06, 0.03, '#8fd0ff', 'glow');
  // עמדת טיסה: שולחן מעוגל עם מסכים, לוח מזג אוויר, טייס
  desk(K, 72, 8.2, 3.0, 1.0, 0, '#2a3138', { top: '#e9eef1', topMat: 'marble', mat: 'carpaint', screens: 3, sit: 1 }); officeChair(K, 72, 9.4, Math.PI, '#14284a', { high: true }); man(K, 73.9, 9.8, 0.5, { shirt: '#f1f1ee', tie: '#14284a', pants: '#14284a', hat: 'cap', cap: '#14284a', pose: 'stand' });
  { const q = unit(K, 75.4, 6.1, 0); for (const s of [-1.6, 1.6]) q.box(s, 0, 0, 0.08, 0.4, 2.9, '#4a5158', 'metal'); q.box(0, 1.22, 0, 3.4, 0.1, 1.6, '#15191e', 'rubber'); } K.sign(75.4, 1.3, 6.16, 3.2, 1.44, (g, w, h) => { g.fillStyle = '#04141c'; g.fillRect(0, 0, w, h); g.fillStyle = '#9fd3ea'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `800 ${h * 0.14}px Arial`; g.fillText('תחזית מנחת', w / 2, h * 0.16); g.fillStyle = '#38e0a0'; g.font = `700 ${h * 0.12}px Arial`; ['רוח: 12 קשר, מערב', 'ראות: טובה', 'תקרת עננים: 3,000 רגל', 'מנחת: פנוי'].forEach((t, i) => g.fillText(t, w / 2, h * (0.38 + i * 0.18))); }, FACE.back, [0.8, 0.9], 512);
  // לוקרים של הטייסים וקסדות על מדף
  lockerRow(K, 66, 21.86, 77, 21.86, 14, '#2f5a8a', 'z-'); { const q = unit(K, 71.5, 21.9, Math.PI); for (let k = 0; k < 9; k++) { const x = -4.8 + k * 1.2, c = k % 3 === 0 ? C.yel : k % 3 === 1 ? '#f2f2ee' : C.turbo; q.ell(x, 2.2, 0, 0.15, 0.17, 0.18, c, 'carpaint', 10, 5, -0.55, 1); q.ell(x, 2.2, 0.03, 0.152, 0.1, 0.175, '#1b2a34', 'glass', 10, 3, -0.4, 0.35); } q.box(0, 0, 1.3, 7, 0.42, 0.06, '#c9ced2', 'metal'); for (const s of [-3, 0, 3]) q.box(s, 0, 1.3, 0.08, 0.36, 0.42, '#4a5158', 'metal'); q.box(0, 0.42, 1.3, 7, 0.46, 0.06, OAK, 'wood'); K.col.box(71.5, 20.6, 3.5, 0.24); }
  // טרקלין: ספות עור לבנות מול החלון, שולחנות זכוכית, בר
  rug(K, 56, 11.4, 11, 8, '#8fa3b8', '#f1f1ee'); for (const [x, z, w, a] of [[52.6, 8.8, 3.2, 0], [59.4, 8.8, 3.2, 0], [52.6, 14.2, 3.2, Math.PI], [59.4, 14.2, 3.2, Math.PI]]) sofa(K, x, z, w, a, '#e9e4da', { mat: 'leather', pillow: C.turbo }); for (const x of [52.6, 59.4]) { const q = unit(K, x, 11.5); q.lathe(0, 0, 0, [[0.3, 0], [0.3, 0.02], [0.05, 0.04], [0.05, 0.4], [0.62, 0.4], [0.62, 0.43], [0, 0.43]], GOLD, 'gold', 18); q.lathe(0, 0.432, 0, [[0.6, 0], [0, 0]], '#a9c9d4', 'glass', 18); mug(q, 0.2, 0.435, 0.1); K.col.box(x, 11.5, 0.5, 0.5); }
  sitOn(K, 52.6, 8.8, 0, 0.8, { shirt: '#4a5058', overall: true, hat: 'hair' }); sitOn(K, 59.4, 14.2, Math.PI, -0.7, { shirt: '#f1f1ee', tie: '#8a1f24', hat: 'kippa', beard: true });
  counter(K, 84.4, 13.4, 5.4, 0.9, Math.PI / 2, WALN, '#f4efe6', 1.05, { mat: 'wood', panel: OAK, panelMat: 'wood', led: '#ffe2a0', trim: GOLD }); { const q = unit(K, 84.5, 13.4, -Math.PI / 2, 1.095); coffeeMachine(q, 1.7, 0, 0, Math.PI); for (let k = 0; k < 6; k++) mug(q, 0.4 + (k % 3) * 0.14, 0, k > 2 ? 0.14 : 0); for (let k = 0; k < 5; k++) q.lathe(-0.8 - k * 0.2, 0, 0, [[0.045, 0], [0.045, 0.2], [0.018, 0.26], [0.018, 0.32], [0, 0.32]], ['#8a5a20', '#c8312b', '#e0a020', '#3f8f5a', '#2f6fb0'][k], 'glass', 8); } for (let k = 0; k < 4; k++) { const q = unit(K, 83.2, 11.6 + k * 1.2); q.rod(0, 0, 0, 0.2, 0.2, 0.02, '#23282d', 'metal', 10); q.rod(0, 0.02, 0, 0.025, 0.025, 0.7, '#c9ced2', 'chrome', 6); q.lathe(0, 0.72, 0, [[0.18, 0], [0.2, 0.05], [0, 0.07]], '#e9e4da', 'leather', 12); }
  // דגם מסוק תלוי במרכז
  { const done = ext(K).dy; void done; helicopter(K, 66.6, 14.2, 0.9, '#2f7fe0', 0.42); const q = unit(K, 66.6, 14.2); q.lathe(0, 0, 0, [[1.25, 0], [1.25, 0.02], [0, 0.021]], '#e9eef1', 'marble', 28); q.lathe(0, 0.0, 0, [[1.26, 0], [1.26, 0.035]], '#8fd0ff', 'glow', 28); const p = (a) => [Math.cos(a) * 1.6, 1.24, Math.sin(a) * 1.6]; for (const a of [0.4, 1.97, 3.54, 5.11]) q.beam([0, 1.24, 0], p(a), 0.03, '#30353a', 'metal'); K.col.box(66.6, 14.2, 1.1, 1.1); K.light(66.6, 3.8, 14.2, { I: 0.6, r: 3.5 }); }
  frame(K, 71.5, 2.95, 22.12, 6, 0.6, FACE.door, '#8b939a', 'metal', 0.05); K.sign(71.5, 2.95, 22.08, 6, 0.6, K.text('טרקלין המנחת — צוות טורבו', { bg: '#0a141d', frame: C.turbo }), FACE.door, [0.6, 0.7], 512);
  frame(K, TX0 + 0.05, 1.2, 13, 5, 2, FACE.right, '#8b939a', 'metal', 0.07); K.sign(TX0 + 0.07, 1.2, 13, 5, 2, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#3f7fb0'); s.addColorStop(1, '#cfe6f0'); g.fillStyle = s; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const x = (i * 0.618 % 1) * w, hh = h * (0.12 + ((i * 7) % 9) * 0.035); g.fillStyle = ['#8fa6b5', '#7a94a5', '#a3b5c0'][i % 3]; g.fillRect(x, h - hh, w * 0.05, hh); } g.fillStyle = C.turbo; g.beginPath(); g.ellipse(w * 0.6, h * 0.36, w * 0.075, h * 0.085, 0, 0, 7); g.fill(); g.fillRect(w * 0.64, h * 0.325, w * 0.14, h * 0.03); g.fillRect(w * 0.77, h * 0.26, w * 0.014, h * 0.12); g.fillStyle = '#1b2a34'; g.fillRect(w * 0.48, h * 0.25, w * 0.24, h * 0.012); g.beginPath(); g.ellipse(w * 0.555, h * 0.35, w * 0.03, h * 0.055, 0, 0, 7); g.fill(); g.fillRect(w * 0.55, h * 0.47, w * 0.1, h * 0.012); }, FACE.right, [0.7, 0.6], 512);
  plant(K, 47.2, 5.6, 1.6, 0); plant(K, 85, 5.6, 1.6, 1); plant(K, 64.2, 21, 1.5, 2); plant(K, 80, 21, 1.5, 0); clock(K, 80, 2.8, 22.14, 'z-');
  acts.push({ id: 'pilot7', y: 28, x: 72, z: 10.8, r: 2.0, text: 'הטייס', run: () => 'הטייס: "המסוק כחול, מתודלק ומוכן. תגיד לאן — ואנחנו באוויר."' });
  K.part('heli');
};
// מנורת רצפה: רגל פליז, אהיל בד מואר
function floorLamp(K, x, z) { const u = unit(K, x, z); u.rod(0, 0, 0, 0.17, 0.15, 0.03, GOLD, 'gold', 12); u.rod(0, 0.03, 0, 0.014, 0.014, 1.45, GOLD, 'gold', 6); u.lathe(0, 1.4, 0, [[0.24, 0], [0.16, 0.32]], '#ffe6b8', 'glow', 12); u.lathe(0, 1.4, 0, [[0, 0.03], [0.23, 0]], '#fff3d8', 'glow', 12); K.light(x, 1.7, z, { I: 0.45, r: 3, shape: false }); }
// רצועות לגוף עם טבעות (משטח שולחן ישיבות): R — טבעות מלמטה למעלה; flat — טבעת שטוחה בלבד
function band3(G, R, c, m, flat = false) { loft(G, R, c, m, { b: !flat }); }

// ---------- גג: מנחת מסוקים ----------
function roof(K, acts) {
  slab(K, TX0, TZ0, TX1, TZ1, 0, '#8b9094', true, holeFor(7), { mat: 'asphalt' }); skyline(K, TX0 - 60, TX1 + 60, TZ0, -1, 22); skyline(K, TX0 - 60, TX1 + 60, TZ1, 1, 22); skyline(K, TZ0 - 40, TZ1 + 40, TX1, 1, 14, 'z');
  const u = unit(K, 0, 0); for (let i = 1; i < 10; i++) u.quad([TX0 + i * 4 - 0.03, 0.004, 22], [TX0 + i * 4 + 0.03, 0.004, 22], [TX0 + i * 4 + 0.03, 0.004, 4.2], [TX0 + i * 4 - 0.03, 0.004, 4.2], '#6d7276', 'asphalt');
  K.day(TX0, TZ0, TX1, TZ0, 0, 1, { depth: 22, sun: 0, I: 1.0 });
  // בית המדרגות על הגג (x 56..62): קירות, גג, דלת קדמית (x 58..60) ופתח הגרם שעולה מקומה 7
  const W = { both: true, mat: 'stone' }; K.wall(56, 22.4, 58, 22.4, 0, 2.8, '#d9cfb8', W); K.wall(60, 22.4, 62, 22.4, 0, 2.8, '#d9cfb8', W); K.wall(56, 22.4, 56, TZ1, 0, 2.8, '#d9cfb8', W); K.wall(62, 22.4, 62, TZ1, 0, 2.8, '#d9cfb8', W);
  K.flat(55.8, 22.2, 62.2, TZ1, 2.86, '#9aa0a6', true); K.flat(55.8, 22.2, 62.2, TZ1, 2.8, '#e6e6e2', false); u.box(59, 2.72, 22.3, 6.4, 0.3, 0.2, C.navy, 'carpaint'); u.box(59, 2.68, 22.2, 2.2, 0.1, 0.05, '#fff1d6', 'glow'); for (const s of [57.95, 60.05]) u.box(s, 0, 22.4, 0.12, 0.2, 2.5, '#4a5158', 'metal'); u.box(59, 2.45, 22.4, 2.2, 0.2, 0.3, '#4a5158', 'metal'); K.light(59, 2.6, 24.5, { I: 0.7, r: 4 });
  { const [a, b] = laneOf(7); const ZE = SZT - 0.6; K.col.seg(a - 0.05, SZB, a - 0.05, ZE, 0.05); K.col.seg(b + 0.05, SZB, b + 0.05, ZE, 0.05); K.col.seg(a, SZB, b, SZB, 0.05); rail(u, [[a - 0.06, ZE], [a - 0.06, SZB - 0.02], [b + 0.06, SZB - 0.02], [b + 0.06, ZE]], 0.92, '#c9ced2'); }
  K.sign(59, 2.1, 22.28, 1.6, 0.4, K.text('ירידה — קומה 7', { bg: '#0a141d', fg: '#9fd3ea', frame: '#38e06a' }), FACE.door, [0.8, 0.9], 256);
  // מנחת: משטח כהה מוגבה, טבעות צהובה ולבנה, H, נוריות היקף, המסוק
  { const cx = 66, cz = 13.4, YW = 0.6; disc(K, cx, cz, 8.4, '#d9d6cc', 'epoxy', 0.012, 48); disc(K, cx, cz, 8.15, '#3f474e', 'epoxy', 0.016, 48); disc(K, cx, cz, 6.9, '#f2c230', 'epoxy', 0.02, 48); disc(K, cx, cz, 6.35, '#4a535b', 'epoxy', 0.024, 48);
    K.floorText(cx, cz, 5, 6, (gc, w, h) => { gc.clearRect(0, 0, w, h); gc.fillStyle = '#f2f2ee'; gc.font = `900 ${h * 0.95}px Arial`; gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.fillText('H', w / 2, h / 2); }, Math.PI, 0.034);
    for (let k = 0; k < 20; k++) { const a = k * 0.31416; u.lathe(cx + Math.cos(a) * 7.55, 0.016, cz + Math.sin(a) * 7.55, [[0.16, 0], [0.14, 0.05], [0, 0.06]], '#5a6268', 'metal', 8); u.lathe(cx + Math.cos(a) * 7.55, 0.07, cz + Math.sin(a) * 7.55, [[0.09, 0], [0.06, 0.06], [0, 0.08]], k % 2 ? '#38e06a' : '#ffb03a', 'glow', 8); }
    const P = at(cx, cz, YW); helicopter(K, cx, cz, YW, C.turbo, 1); K.col.box(cx, cz, 1.5, 1.9); { const [tx, tz] = P(0, 3.6); K.col.box(tx, tz, 0.9, 0.9); }
    const rot = grp(cx, 3.0, cz); rot.add(solid((v) => { v.lathe(0, -0.06, 0, [[0.2, 0], [0.2, 0.1], [0, 0.14]], '#30353a', 'metal', 10); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c1 = Math.cos(a), s1 = Math.sin(a), Q = (r, w, y) => [c1 * r - s1 * w, y, s1 * r + c1 * w]; v.quad(Q(0.15, 0.1, 0.02), Q(4.9, 0.17, -0.06), Q(4.9, -0.17, -0.08), Q(0.15, -0.1, 0), '#23272b', 'metal', true); v.quad(Q(4.5, 0.172, -0.045), Q(4.9, 0.172, -0.05), Q(4.9, -0.172, -0.07), Q(4.5, -0.172, -0.065), C.yel, 'carpaint', true); } })); K.moving(rot, (t) => { rot.rotation.y = t * 1.4; }); }
  // מעקה זכוכית עם ידית, שרוול רוח מפוספס, תורן אנטנה עם צלחת, יחידות מיזוג, שלט טורבו
  for (const [x0, z0, x1, z1] of [[TX0, TZ0, TX1, TZ0], [TX1, TZ1, TX0, TZ1], [TX0, TZ1, TX0, TZ0], [TX1, TZ0, TX1, TZ1]]) { K.wall(x0, z0, x1, z1, 0, 0.45, '#d9cfb8', { both: true, mat: 'stone' }); u.box((x0 + x1) / 2, 0.45, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.3, Math.abs(z1 - z0) + 0.3, 0.06, '#efe9dd', 'marble'); K.glassPane((x0 + x1) / 2, 0.5, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0), 0.62, x0 === x1 ? Math.PI / 2 : 0); u.tube([[x0, 1.14, z0], [x1, 1.14, z1]], 0.03, '#c9ced2', 'chrome', 6); const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.6); for (let k = 0; k <= n; k++) u.box(x0 + (x1 - x0) * k / n, 0.5, z0 + (z1 - z0) * k / n, 0.05, 0.05, 0.64, '#c9ced2', 'metal'); }
  { u.rod(TX1 - 3, 0, TZ0 + 3, 0.2, 0.16, 0.1, '#5a6268', 'metal', 10); u.rod(TX1 - 3, 0.1, TZ0 + 3, 0.05, 0.035, 3.2, '#e9ecee', 'metal', 7); const sg = grp(TX1 - 3, 3.15, TZ0 + 3); sg.add(solid((v) => { v.tube([[0.08, 0, 0], [0.45, 0, 0], [0.8, -0.03, 0], [1.15, -0.09, 0], [1.5, -0.18, 0]], [0.24, 0.21, 0.18, 0.15, 0.12], '#ff6a2a', 'fabric', 10, { cols: ['#ff6a2a', '#f4f3ee', '#ff6a2a', '#f4f3ee'] }); })); K.moving(sg, (t) => { sg.rotation.y = 0.5 + Math.sin(t * 0.7) * 0.25; sg.rotation.z = Math.sin(t * 1.3) * 0.05; }); }
  { const X = TX0 + 4, Z = TZ1 - 3; for (let e = 0; e < 3; e++) { const a = e * 2.094; u.beam([X + Math.cos(a) * 0.4, 0, Z + Math.sin(a) * 0.4], [X + Math.cos(a) * 0.12, 8.6, Z + Math.sin(a) * 0.12], 0.07, e % 2 ? '#c8312b' : '#e9ecee', 'carpaint'); } for (let k = 0; k < 8; k++) { const r = 0.4 - k * 0.035, y = 0.4 + k * 1.05; for (let e = 0; e < 3; e++) u.beam([X + Math.cos(e * 2.094) * r, y, Z + Math.sin(e * 2.094) * r], [X + Math.cos((e + 1) * 2.094) * r * 0.92, y + 1.0, Z + Math.sin((e + 1) * 2.094) * r * 0.92], 0.035, '#c8312b', 'carpaint'); } u.rod(X, 8.6, Z, 0.03, 0.02, 1.4, '#e9ecee', 'metal', 5); u.ell(X, 10.05, Z, 0.12, 0.12, 0.12, '#ff3a2a', 'glow', 8, 4); u.lathe(X + 0.3, 4.2, Z - 0.5, [[0, 0.2], [0.35, 0.12], [0.6, -0.12]], '#e9ecee', 'carpaint', 14, 'z'); u.lathe(X + 0.3, 4.2, Z - 0.5, [[0.6, -0.12], [0.35, 0.1], [0, 0.18]], '#cfd6da', 'carpaint', 14, 'z'); K.col.box(X, Z, 0.45, 0.45); }
  for (let k = 0; k < 3; k++) { const q = unit(K, TX1 - 7 + k * 2.4, TZ1 - 2.6); q.box(0, 0, 0, 2.0, 1.4, 0.12, '#5a6268', 'metal'); q.rbox(0, 0.12, 0, 1.9, 1.3, 1.1, '#dfe3e5', 'metal', 0.05); for (let e = 0; e < 7; e++) q.box(0, 0.26 + e * 0.12, -0.655, 1.7, 0.02, 0.05, '#7b848b', 'metal'); q.lathe(0, 1.22, 0, [[0.55, 0], [0.55, 0.12], [0.5, 0.12]], '#3a4046', 'metal', 16); q.lathe(0, 1.26, 0, [[0.5, 0], [0, 0.01]], '#1d2023', 'metal', 16); for (let e = 0; e < 4; e++) q.beam([Math.cos(e * 0.785) * 0.5, 1.34, Math.sin(e * 0.785) * 0.5], [-Math.cos(e * 0.785) * 0.5, 1.34, -Math.sin(e * 0.785) * 0.5], 0.02, '#8b939a'); K.col.box(TX1 - 7 + k * 2.4, TZ1 - 2.6, 1.0, 0.7); }
  u.box(70, 0, TZ1 - 0.45, 12.2, 0.12, 2.9, '#14284a', 'carpaint'); for (const s of [64.4, 70, 75.6]) u.beam([s, 2.6, TZ1 - 0.4], [s, 0, TZ1 - 0.1], 0.08, '#5a6268'); K.sign(70, 1.0, TZ1 - 0.54, 11.4, 1.6, K.text('טורבו', { bg: '#0a141d', fg: C.yel, frame: C.turbo }), FACE.door, [0.9, 1.0], 1024); u.box(70, 2.9, TZ1 - 0.5, 12.2, 0.2, 0.06, '#8fd0ff', 'glow');
  for (const [x, z] of [[49, 6.4], [83, 20.5], [49, 20.5]]) { u.rod(x, 0, z, 0.1, 0.08, 3.4, '#4a5158', 'metal', 8); u.box(x, 3.4, z, 0.5, 0.5, 0.1, '#30353a', 'metal'); u.box(x, 3.36, z, 0.4, 0.4, 0.04, '#fff3d8', 'glow'); K.light(x, 3.4, z, { w: 0.4, d: 0.4, I: 0.9, r: 8 }); K.col.box(x, z, 0.12, 0.12); } K.light(66, 3.4, 14, { w: 0.4, d: 0.4, I: 0.7, r: 9, shape: false });
  { const q = unit(K, 53, 24.6); for (const e of [0, 1]) { q.rbox(e * 0.0, 0.0, 0, 1.6, 0.7, 0.9, '#c8312b', 'carpaint', 0.04); } q.box(0, 0.35, -0.36, 1.2, 0.012, 0.3, '#f4f4f1', 'paint'); K.col.box(53, 24.6, 0.8, 0.36); K.sign(53, 0.38, 24.6 - 0.37, 1.1, 0.24, K.text('ציוד כיבוי', { bg: '#f4f4f1', fg: '#c4161c' }), FACE.door, [0.6, 0.6], 128); extinguisher(K, 54.2, 0, 24.6); extinguisher(K, 54.5, 0, 24.6); }
  acts.push({ id: 'heli8', y: 32, x: 66, z: 8.2, r: 2.6, text: 'מסוק צוות טורבו', run: () => 'מסוק צוות טורבו: כחול, מוכן להמראה. מהגג רואים את כל העיר.' });
  K.part('roof');
}

// ====================== אולם תצוגה (x -18..18, z 0..24, גובה 7) ======================
function* buildShowroom(K) {
  foldAll(K); K.outside(0, -10, 150); K.y0(0);
  const X0 = -18, X1 = 18, Z1 = 24, H = 7, u = unit(K, 0, 0);
  yield;
  K.room(X0, 0, X1, Z1, H, { wall: '#f1eee7', floor: '#cdc7ba', floorMat: 'marble', ceil: '#2a323c', doors: [{ side: 'front', a: -2, b: 2, h: 3.0 }, { side: 'front', a: -17.6, b: -2.3, h: 6.2 }, { side: 'front', a: 2.3, b: 17.6, h: 6.2 }] });
  yield;
  // חזית זכוכית בגובה מלא עם עמודי פלדה כחולים; דלת כפולה בפליז
  for (const [a, b] of [[-17.6, -2.3], [2.3, 17.6]]) windowWall(K, a, b, 0.06, { h: 6.2, every: 3.8, frame: '#23303f', sun: 0.55, depth: 5.5 });
  yield;
  K.glassPane(0, 0, 0.06, 4.0, 3.0, 0); for (const x of [-2.15, 2.15]) u.box(x, 0, 0.06, 0.3, 0.3, 6.2, '#23303f', 'metal'); u.box(0, 3.0, 0.06, 4.2, 0.16, 0.16, GOLD, 'gold'); for (const s of [-1, 1]) u.tube([[s * 0.22, 0.7, 0.1], [s * 0.22, 0.72, 0.18], [s * 0.22, 1.9, 0.18], [s * 0.22, 1.92, 0.1]], 0.022, GOLD, 'gold', 6); u.box(0, 0, 1.2, 3.4, 1.8, 0.012, '#23272b', 'carpet');
  yield;
  // קירות צד: לוחות כהים עם פסי אור אנכיים ותמונות
  for (const s of [-1, 1]) { const q = unit(K, s * 18, 12.4, -s * Math.PI / 2); for (let k = 0; k < 8; k++) { q.box(-9.6 + k * 2.75, 0.1, 0.04, 2.6, 0.06, 5.9, k % 2 ? '#33404f' : '#3b495a', 'fabric'); q.box(-9.6 + k * 2.75 + 1.375, 0.1, 0.06, 0.05, 0.04, 5.9, '#ffe9bd', 'glow'); } q.box(0, 0, 0.06, 22.4, 0.08, 0.1, GOLD, 'gold');
    for (const [z, c, t] of s < 0 ? [[8, '#f5b700', 'הטריז'], [16.5, '#c8312b', 'הגרר של זאב']] : [[8, '#1a1d22', 'הספורט'], [16.5, '#2f7fe0', 'השביט']]) { frame(K, s * 17.9, 2.2, z, 4.2, 2.5, -s * Math.PI / 2, GOLD, 'gold', 0.08); K.sign(s * 17.86, 2.2, z, 4.2, 2.5, carPicture(c, t), -s * Math.PI / 2, [0.7, 0.7], 512); } }
  yield;
  // רצפה: שיבוץ כהה וזהב סביב האולם וסביב הבמה
  inlay(K, -17.2, 1.8, 17.2, 23.2, 0.36, '#2f2a25'); inlay(K, -16.6, 2.4, 16.6, 22.6, 0.09, '#b08a3c'); disc(K, 0, 11, 6.2, '#2f2a25', 'marble', 0.007, 56); disc(K, 0, 11, 5.9, '#b08a3c', 'marble', 0.01, 56); disc(K, 0, 11, 5.75, '#d9d3c6', 'marble', 0.013, 56);
  yield;
  // תקרה: טבעות אור מעל הבמה, מסילות ספוטים
  for (const r of [6.4, 4.2]) { const n = 44, p = Array.from({ length: n + 1 }, (_, k) => [Math.cos(k / n * 6.28319) * r, H - 0.75 - (6.4 - r) * 0.25, 11 + Math.sin(k / n * 6.28319) * r]); u.tube(p, 0.11, '#e9ecee', 'metal', 5); u.tube(p.map(([a, b, c]) => [a, b - 0.09, c]), 0.075, '#fff6e2', 'glow', 5); for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.4; u.box(Math.cos(a) * r, H - 0.7 - (6.4 - r) * 0.25, 11 + Math.sin(a) * r, 0.015, 0.015, 0.7 + (6.4 - r) * 0.25, '#8b939a', 'metal'); } } K.light(0, H - 1, 11, { w: 9, d: 9, I: 0.6, r: 7 });
  yield;
  for (const x of [-12, 12]) { for (const z of [6, 18]) { u.box(x, H - 0.4, z, 4.2, 0.08, 0.06, '#15191e', 'metal'); for (let k = 0; k < 4; k++) { u.tube([[x - 1.6 + k * 1.07, H - 0.42, z], [x - 1.6 + k * 1.07, H - 0.72, z + 0.05]], 0.08, '#15191e', 'metal', 7); u.box(x - 1.6 + k * 1.07, H - 0.74, z + 0.05, 0.1, 0.1, 0.015, '#fff6e2', 'glow'); } K.light(x, H - 0.8, z, { w: 3.4, d: 0.4, I: 0.75, r: 6 }); } }
  yield;
  for (const x of [-9, 0, 9]) K.light(x, H - 0.3, 22, { w: 5, d: 0.3, I: 0.6, r: 5 });
  yield;
  // במה מסתובבת עם הרכב הראשי + טבעת לד
  { const cx = 0, cz = 11; u.lathe(cx, 0, cz, [[4.5, 0], [4.5, 0.1], [4.35, 0.12], [4.35, 0.3], [4.1, 0.34], [0, 0.34]], '#1d2228', 'carpaint', 48); u.lathe(cx, 0.13, cz, [[4.37, 0], [4.37, 0.07]], '#8fd0ff', 'glow', 48); u.lathe(cx, 0.345, cz, [[4.12, 0], [4.0, 0.006]], GOLD, 'gold', 48); K.col.box(cx, cz, 4.4, 1.9); K.col.box(cx, cz, 1.9, 4.4); K.col.box(cx, cz, 3.2, 3.2); K.stain(cx, cz, 5.2, 0.6);
    const tg = grp(cx, 0.35, cz); tg.add(solid((v) => { v.lathe(0, 0, 0, [[4.0, 0], [4.0, 0.05], [0, 0.05]], '#d5d0c4', 'marble', 40); for (let k = 0; k < 12; k++) { const a = k * 0.5236, c1 = Math.cos(a), s1 = Math.sin(a), Q = (r, w) => [c1 * r - s1 * w, 0.054, s1 * r + c1 * w]; v.quad(Q(2.9, 0.03), Q(3.85, 0.03), Q(3.85, -0.03), Q(2.9, -0.03), GOLD, 'gold'); } })); const car = new THREE.Mesh(K.carGeo('#2f7fe0', { type: 'comet', lod: 0 })); car.position.y = 0.055; car.scale.setScalar(1.12); tg.add(car); K.moving(tg, (t) => { tg.rotation.y = t * 0.31; });
    yield;
    { const q = unit(K, 0, 5.6); q.box(0, 0, 0, 0.9, 0.36, 0.06, '#1d2228', 'metal'); q.box(0, 0.06, 0, 0.1, 0.08, 0.86, GOLD, 'gold'); q.box(0, 0.9, 0, 2.5, 0.07, 0.68, '#0a141d', 'carpaint'); K.sign(0, 0.94, 5.555, 2.4, 0.6, K.text('השביט · דגל הצי', { bg: '#0a141d', fg: C.yel, frame: C.turbo }), FACE.door, [0.6, 0.7], 256); K.col.box(0, 5.6, 1.2, 0.2); } rope(K, [[-4.0, 6.3], [-1.9, 5.6]]); rope(K, [[1.9, 5.6], [4.0, 6.3]]); }
  yield;
  // רכבי הדגל על במות נמוכות עם שלטי דגם: טריז, ספורט, גרר, אמבולנס
  const plinth = (x, z, yaw, type, color, nm, sp, lod) => { u.lathe(x, 0, z, [[3.15, 0], [3.15, 0.1], [3.0, 0.14], [0, 0.14]], '#1d2228', 'carpaint', 36); u.lathe(x, 0.02, z, [[3.17, 0], [3.17, 0.04]], '#ffe2a0', 'glow', 36); u.lathe(x, 0.142, z, [[2.85, 0], [0, 0.002]], '#e4e0d7', 'marble', 36); K.car(x, z, yaw, color, { type, y: 0.146, solid: false, lod }); K.col.box(x, z, 2.1, 2.5);
    const q = unit(K, x, z - 3.5); q.box(0, 0, 0, 0.5, 0.3, 0.05, '#1d2228', 'metal'); q.box(0, 0.05, 0.03, 0.07, 0.06, 0.7, GOLD, 'gold'); q.box(0, 0.7, 0.02, 1.9, 0.06, 0.56, '#0a141d', 'carpaint'); K.sign(x, 0.74, z - 3.52, 1.8, 0.48, K.text(nm + '\n' + sp, { bg: '#0a141d', fg: C.yel, fg2: '#eaf2f8', frame: C.turbo }), FACE.door, [0.5, 0.6], 256); };
  plinth(-12, 7, -0.75, 'wedge', '#f5b700', 'הטריז', 'מהיר ומרוץ', 1); plinth(12, 7, 0.75, 'sport', '#15181c', 'הספורט', '375 כוחות סוס', 1);
  plinth(-12, 17.4, -0.6, 'tow', '#f5b700', 'גרר טורבו', 'פלטה וכבל', 1); plinth(12, 16, 0.6, 'ambulance', '#f1f1ee', 'אמבולנס טורבו', 'חירום', 1);
  yield;
  // קיר לוגו: עץ ופליז, דלפק מכירות, פינת ישיבה, קיר דוגמיות צבע וחישוקים
  slats(K, 0, Z1, 35.4, 6.3, FACE.door, '#4a2f1c', '#6b4326', 0.62); u.box(0, 2.75, Z1 - 0.18, 14.4, 0.1, 3.2, '#0a141d', 'carpaint'); for (const y of [2.7, 5.95]) u.box(0, y, Z1 - 0.2, 14.6, 0.14, 0.06, GOLD, 'gold');
  yield;
  K.sign(0, 2.8, Z1 - 0.25, 14.2, 3.1, (g, w, h) => { g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, h * 0.86, w, h * 0.14); g.fillStyle = C.yel; g.fillRect(0, h * 0.82, w, h * 0.04); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.yel; g.font = `900 ${h * 0.55}px Arial`; g.fillText('טורבו', w / 2, h * 0.42); g.fillStyle = '#eaf2f8'; g.font = `700 ${h * 0.11}px Arial`; g.fillText('אולם התצוגה של צוות טורבו', w / 2, h * 0.7); }, FACE.door, [0.9, 1.0], 1024);
  counter(K, 12, 21.9, 4.2, 1.0, 0, '#3a332c', '#f4efe6', 1.05, { mat: 'marble', panel: OAK, panelMat: 'wood', trim: GOLD, led: '#ffe2a0' }); { const q = unit(K, 12, 21.9, 0, 1.095); monitor(q, -1.1, 0, 0.1, 0.55, 1, 1); q.lathe(0.9, 0, 0, [[0.07, 0], [0.11, 0.18], [0.09, 0.18], [0, 0.14]], GOLD, 'gold', 10); for (let k = 0; k < 7; k++) { const a = k * 2.4; q.ell(0.9 + Math.cos(a) * 0.08, 0.3 + (k % 3) * 0.05, Math.sin(a) * 0.08, 0.05, 0.05, 0.05, ['#f4f3ee', '#f5b700'][k % 2], 'leaf', 6, 3); } } man(K, 11.4, 23.0, 0, { shirt: '#f1f1ee', tie: C.turbo, pants: '#14284a', hat: 'kippa', pose: 'work' }); K.sign(12, 0.42, 21.37, 2.6, 0.45, K.text('מכירות — טורבו', { bg: '#0a141d', frame: C.yel }), FACE.door, [0.6, 0.7], 256);
  yield;
  { const q = unit(K, 0, Z1 - 0.3, Math.PI); for (let k = 0; k < 7; k++) wheel(q, -5.4 + k * 1.8, 1.55, 0.02, 0.48, 'z', ['#c9ced2', '#e0b040', '#3a4046', '#d8dde0', '#b87a4a', '#c9ced2', '#8fa0ad'][k], 5 + (k % 3) * 2, false); q.box(0, 0.8, 0, 12.6, 0.1, 0.05, GOLD, 'gold'); for (let k = 0; k < 16; k++) q.rbox(-5.6 + k * 0.75, 0.3, 0.04, 0.5, 0.05, 0.36, ['#2f7fe0', '#f5b700', '#c8312b', '#1a1d22', '#f1f1ee', '#2f8f4a', '#7d858b', '#7a3fa0'][k % 8], 'carpaint', 0.02); }
  rug(K, -14, 21.4, 6, 3.4, '#24406a', '#c9a24a'); sofa(K, -14, 22.9, 3.4, Math.PI, '#7a4a2c', { mat: 'leather' }); table(K, -14, 21.3, 1.3, 0.7, 0.42, WALN); sitOn(K, -14, 22.9, Math.PI, 0.9, { shirt: '#5d7486', hat: 'kippa' }); plant(K, -16.6, 2.2, 1.9, 0); plant(K, 16.6, 2.2, 1.9, 1); plant(K, 16.8, 22, 1.8, 0); plant(K, -6.6, 22.6, 1.7, 1); plant(K, 7.4, 22.6, 1.7, 0);
  man(K, 5.4, 13.6, 1.0, { shirt: '#14284a', tie: C.yel, hat: 'kippa', pose: 'point' }); man(K, -5.4, 14.0, -1.0, { shirt: '#5d7486', hat: 'kippa', beard: true }); man(K, -5.9, 13.1, -1.2, { shirt: '#e6a23c', s: 0.68, hat: 'kippa', beard: false, kippa: '#2f7fe0' });
  yield;
  K.part('showroom'); K.part('turntable');
  return { title: 'אולם התצוגה של טורבו', bounds: [X0, 0, X1, Z1], spawn: { x: 0, z: 2.4, yaw: Math.PI }, actions: [
    { id: 'stage', x: 0, z: 5.6, r: 3.0, text: 'במה מסתובבת — הרכב הראשי', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
    { id: 'sales', x: 12, z: 20.2, r: 2.2, text: 'מכירות — אפליקציית המוסך', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
    { id: 'wedge', x: -12, z: 3.6, r: 2.4, text: 'הטריז', run: () => 'הטריז — רכב מרוץ קל וחד, בצהוב טורבו.' },
    { id: 'tow5', x: -12, z: 15.4, r: 2.4, text: 'גרר טורבו', run: () => 'גרר הדגל של הצי: פלטה נטויה, כבל וביקון.' },
  ] };
}


// ====================== אולם שירות מהיר: תאים 9–13 (x -21..21, z 0..20.5) ======================
function* buildFast(K) {
  foldAll(K); K.outside(0, -10, 150);
  const X0 = -21, X1 = 21, Z1 = 20.5, H = 6.0, bw = 8.4, NM = ['החלפת שמן', 'מצברים ופנסים', 'בלמים', 'מזגן ושמשות', 'ניקוי ופינוק'], u = unit(K, 0, 0), SU = { overall: true, hat: 'cap', pose: 'work', moving: true };
  const gates = NM.map((_, i) => ({ side: 'front', a: X0 + bw * (i + 0.5) - 2.6, b: X0 + bw * (i + 0.5) + 2.6, h: 4.4 }));
  yield;
  K.room(X0, 0, X1, Z1, H, { wall: '#eef0ef', wallMat: 'block', floor: false, ceil: '#b4bdc4', ceilMat: 'rib', doors: gates });
  yield;
  // רצפה: תאים בכחול־טורבו, מסביב אפור בהיר; פסים, קו מעבר
  K.flat(X0, 0, X1, 4.9, 0, '#aeb6bb', true, { mat: 'epoxy' }); K.flat(X0, 4.9, X1, 15.6, 0, '#4a7ab0', true, { mat: 'epoxy' }); K.flat(X0, 15.6, X1, Z1, 0, '#aeb6bb', true, { mat: 'epoxy' });
  const Y = (x0, z0, x1, z1, c = C.yel) => u.quad([x0, 0.008, z1], [x1, 0.008, z1], [x1, 0.008, z0], [x0, 0.008, z0], c, 'epoxy'); Y(X0, 15.54, X1, 15.66); for (let i = 0; i <= 5; i++) Y(X0 + bw * i - 0.07, 1.0, X0 + bw * i + 0.07, 15.54); for (let k = 0; k < 11; k++) Y(X0 + 0.6 + k * 3.8, 17.1, X0 + 2.5 + k * 3.8, 17.22, '#f4f3ea');
  dado(K, X1, Z1, X0, Z1, 1.5, '#1f4c86'); dado(K, X0, Z1, X0, 0, 1.5, '#1f4c86'); dado(K, X1, 0, X1, Z1, 1.5, '#1f4c86'); for (let i = 0; i <= 5; i++) { const a = i ? X0 + bw * (i - 0.5) + 2.9 : X0, b = i < 5 ? X0 + bw * (i + 0.5) - 2.9 : X1; dado(K, a, 0, b, 0, 1.5, '#1f4c86'); }
  NM.forEach((nm, i) => {
    const x = X0 + bw * (i + 0.5), no = 9 + i;
    gateFrame(K, x, 0, 5.2, 4.4); K.sign(x, 5.12, 0.72, 3.2, 0.8, K.text(`תא ${no}\n${nm}`, { bg: '#0a141d', fg: C.yel, frame: C.turbo }), FACE.back, [0.6, 0.7], 512);
    bayLabel(K, x, 3.0, no, nm); drain(K, x, 5.6, 5);
    K.sign(x, 3.4, Z1 - 0.1, 3, 0.55, K.text(`${nm} · 15 דקות`, { bg: '#0a141d', fg: '#fff', frame: i % 2 ? '#2fe08a' : C.yel }), FACE.door, [0.5, 0.6], 384); frame(K, x, 3.4, Z1 - 0.07, 3, 0.55, FACE.door, '#8b939a', 'metal', 0.05);
    u.box(x, 4.82, 9.5, 0.34, 5.6, 0.09, '#5a6268', 'metal'); u.box(x, 4.78, 9.5, 0.24, 5.5, 0.04, '#fffaf0', 'glow'); for (const z of [7.4, 11.6]) u.box(x, 4.9, z, 0.015, 0.015, H - 4.9, '#3a4046', 'metal'); K.light(x, 4.8, 9.5, { w: 0.3, d: 5.4, I: 0.9, r: 7.5 });
    K.box(x, H - 0.06, 10, 2.8, 12, 0.05, '#ffffff', { mat: 'sky', bottom: true }); for (const s of [-1.45, 1.45]) K.box(x + s, H - 0.2, 10, 0.1, 12.2, 0.18, '#c4c9cd', { metal: true });
  });
  yield;
  for (const x of [-15, -5, 5, 15]) K.light(x, 5, 18, { w: 4, d: 0.3, I: 0.55, r: 6 }); u.box(0, 5.0, 18, 40, 0.16, 0.06, '#fffaf0', 'glow');
  yield;
  for (const z of [4.4, 15.6]) K.box(0, H - 0.42, z, 42, 0.24, 0.4, '#8a939a', { metal: true }); pipe(K, [[X0, 5.2, 19.9], [X1, 5.2, 19.9]], 0.28, '#b9c1c7', 'metal', 9, 6); pipe(K, [[X0, 5.35, 3.0], [X1, 5.35, 3.0]], 0.05, '#c4231d', 'carpaint', 6, 8);
  const cz = 9.5, bay = (i) => X0 + bw * (i + 0.5);
  yield;
  // תא 9 — שמן: מתקן הרמה, מתקן ניקוז שמן, חביות, עגלת מסננים
  { const x = bay(0); liftLow(K, x, cz, 0, '#f5b700', 1.7, 24, 'hatch'); man(K, x + 0.6, cz - 1.3, Math.PI, { ...SU, shirt: '#2d5f8a', aim: 1.9 }); { const q = unit(K, x - 0.5, cz + 0.3); q.lathe(0, 0, 0, [[0.24, 0], [0.24, 0.06], [0.04, 0.08], [0.04, 0.9], [0.05, 0.95], [0.32, 1.12], [0.3, 1.13], [0.05, 0.98], [0, 0.98]], '#c8312b', 'carpaint', 14); } for (let k = 0; k < 3; k++) oilDrum(u, x - 3.2, cz + 0.6 + k * 0.72, ['#2563a5', '#d9a21e', '#2563a5'][k]); K.col.box(x - 3.2, cz + 1.3, 0.32, 1.1); toolTrolley(K, x + 2.9, cz + 0.6, -Math.PI / 2); for (let k = 0; k < 8; k++) u.lathe(x + 2.55 + (k % 4) * 0.2, 0, cz + 2.4 + (k >> 2) * 0.24, [[0.07, 0], [0.085, 0.02], [0.085, 0.17], [0, 0.18]], ['#f1f1ee', '#c8312b', '#2f7fe0'][k % 3], 'carpaint', 8); }
  yield;
  // תא 10 — מצברים ופנסים: רכב עם מכסה פתוח, מטען, מתלה מצברים
  { const x = bay(1); K.car(x, cz, 0, '#2f7fd1', { hood: true, type: 'sedan', lod: 1 }); man(K, x + 0.9, cz - 3.1, Math.PI + 0.35, { ...SU, shirt: '#3f5a78' }); { const q = unit(K, x - 2.9, cz + 0.6, Math.PI / 2); for (const y of [0.15, 0.7, 1.25]) { q.box(0, y, 0, 1.8, 0.45, 0.04, '#8b939a', 'metal'); for (let k = 0; k < 6; k++) { q.box(-0.72 + k * 0.29, y + 0.04, 0, 0.24, 0.3, 0.22, ['#23272b', '#1f3f60', '#23272b'][k % 3], 'rubber'); q.box(-0.72 + k * 0.29, y + 0.26, 0, 0.24, 0.3, 0.02, ['#c8312b', C.yel][k % 2], 'carpaint'); for (const s of [-0.07, 0.07]) q.box(-0.72 + k * 0.29 + s, y + 0.28, 0.08, 0.03, 0.03, 0.03, '#c9ced2', 'metal'); } } for (const s of [-0.9, 0.9]) q.box(s, 0, 0, 0.05, 0.45, 1.7, '#3a4046', 'metal'); K.col.box(x - 2.9, cz + 0.6, 0.25, 0.95); } { const q = unit(K, x + 2.6, cz - 1.6, Math.PI); q.rbox(0, 0.12, 0, 0.5, 0.36, 0.7, '#d9421e', 'carpaint', 0.04); q.box(0, 0.5, 0.185, 0.34, 0.01, 0.2, '#15171a', 'rubber'); q.box(0, 0.56, 0.192, 0.2, 0.01, 0.08, '#38e06a', 'glow'); q.tube([[0.2, 0.4, 0.15], [0.9, 0.15, 0.6], [2.2, 0.85, 0.8]], 0.014, '#c8312b', 'rubber', 4); K.col.box(x + 2.6, cz - 1.6, 0.27, 0.2); } }
  yield;
  // תא 11 — בלמים: רכב מורם, קירות דיסקים, עגלת גלגלים
  { const x = bay(2); liftLow(K, x, cz, 0, '#20262e', 1.4, 30, 'suv', 1); man(K, x - 1.5, cz - 1.1, -Math.PI / 2 + 0.3, { ...SU, shirt: '#2d5f8a', aim: 1.3 }); { const q = unit(K, x + 2.9, cz + 1.4, -Math.PI / 2); q.box(0, 0, 0, 1.7, 0.6, 0.1, '#23272b', 'rubber'); q.box(0, 0.1, 0, 1.8, 0.7, 0.75, '#b3261e', 'carpaint'); q.box(0, 0.85, 0, 1.9, 0.8, 0.05, '#8a6238', 'wood'); for (let k = 0; k < 3; k++) q.box(-0.58 + k * 0.58, 0.16, 0.358, 0.54, 0.016, 0.62, '#c8312b', 'carpaint'); for (let k = 0; k < 3; k++) q.lathe(-0.55 + k * 0.5, 0.9, 0, [[0.17, 0], [0.17, 0.03], [0.09, 0.03], [0.09, 0.09], [0, 0.09]], '#b9c0c5', 'chrome', 14); K.col.box(x + 2.9, cz + 1.4, 0.4, 0.95); } { const q = unit(K, x - 2.9, cz + 2.2); wheel(q, 0, 0.12, 0, 0.33, 'y'); wheel(q, 0.04, 0.34, 0, 0.33, 'y'); K.col.box(x - 2.9, cz + 2.2, 0.34, 0.34); } }
  yield;
  // תא 12 — מזגן ושמשות: עמדת מילוי גז, מתלה שמשות
  { const x = bay(3); K.car(x, cz, 0, '#f1f1ee', { hood: true, type: 'crossover', lod: 2 }); man(K, x - 1.0, cz - 3.0, Math.PI - 0.35, { ...SU, shirt: '#2d5f8a' }); { const q = unit(K, x + 2.8, cz - 1.0, -0.5 + Math.PI); q.rbox(0, 0.1, 0, 0.62, 0.55, 1.1, '#2563a5', 'carpaint', 0.06); q.box(0, 0.86, 0.275, 0.5, 0.012, 0.26, '#15171a', 'rubber'); for (const [s, c] of [[-0.13, '#2f7fe0'], [0.13, '#c8312b']]) { q.lathe(s, 0.99, 0.285, [[0.09, 0], [0.09, 0.02], [0, 0.02]], '#f4f4f1', 'paint', 12, 'z'); q.beam([s, 0.99, 0.31], [s + 0.05, 1.03, 0.31], 0.01, c, 'paint'); q.tube([[s, 0.5, 0.28], [s * 3, 0.1, 0.9], [s + 1.6, 0.9, 1.9]], 0.014, c, 'rubber', 4); } K.col.box(x + 2.8, cz - 1.0, 0.36, 0.36); } { const q = unit(K, x - 3.0, cz + 1.6, Math.PI / 2); for (const s of [-1, 1]) { q.box(s * 0.85, 0, 0, 0.06, 0.7, 0.08, '#3a4046', 'metal'); q.beam([s * 0.85, 0.05, -0.1], [s * 0.85, 1.4, -0.3], 0.05, '#3a4046'); } for (let k = 0; k < 3; k++) q.quad([-0.75, 0.12, 0.2 - k * 0.12], [0.75, 0.12, 0.2 - k * 0.12], [0.6, 0.95, 0.02 - k * 0.12], [-0.6, 0.95, 0.02 - k * 0.12], '#8fb8c4', 'glass', true); K.col.box(x - 3.0, cz + 1.6, 0.36, 0.9); } }
  yield;
  // תא 13 — ניקוי: קצף על הרכב, מברשות, דליים, אקדח לחץ
  { const x = bay(4); K.car(x, cz, 0, '#1f8a70', { type: 'liftback', lod: 2 }); man(K, x + 1.7, cz - 0.6, Math.PI / 2, { ...SU, shirt: '#3f5a78', tool: 'gun' }); for (let k = 0; k < 14; k++) { const a = k * 2.4; u.ell(x + Math.cos(a) * 0.55, 1.0 + (k % 3) * 0.03, cz - 1.4 + Math.sin(a) * 0.4, 0.11 + (k % 3) * 0.04, 0.05, 0.11 + (k % 3) * 0.04, '#f6fbff', 'paint', 6, 2, 0, 1); } for (const [a, c] of [[0, '#1f6fb0'], [0.55, '#d9a21e']]) u.lathe(x - 2.9, 0, cz + 1.2 + a, [[0.17, 0], [0.21, 0.32], [0.225, 0.33], [0.2, 0.33], [0.18, 0.27, '#eaf7ff'], [0, 0.29]], c, 'carpaint', 12); { const q = unit(K, x - 2.9, cz - 1.0, Math.PI / 2); q.rbox(0, 0.12, 0, 0.5, 0.4, 0.62, C.yel, 'carpaint', 0.06); q.lathe(0.28, 0.12, 0, [[0, -0.03], [0.12, -0.03], [0.12, 0.03], [0, 0.03]], '#17191c', 'rubber', 10, 'x'); q.tube([[0, 0.7, 0.1], [0.5, 0.3, 0.8], [-0.2, 0.04, 1.6], [-0.9, 0.04, 3.0]], 0.016, '#17191c', 'rubber', 5); K.col.box(x - 2.9, cz - 1.0, 0.25, 0.3); K.col.box(x - 2.9, cz + 1.5, 0.25, 0.5); } disc(K, x, cz - 1.0, 2.6, '#86b2d8', 'glass', 0.006, 24); }
  yield;
  for (const x of [X0 + bw, X0 + bw * 2, X0 + bw * 3, X0 + bw * 4]) pillar(K, x, 3.4, H - 0.4);
  toolBoard(K, -9.4, 1.1, Z1 - 0.08, 6, 1.7, FACE.door); toolBoard(K, 9.4, 1.1, Z1 - 0.08, 6, 1.7, FACE.door); K.bench(0, Z1 - 0.6, 4.2, 0); K.bench(-9.4, Z1 - 0.6, 4.6, 0); K.bench(9.4, Z1 - 0.6, 4.6, 0); compressor(K, X0 + 0.8, Z1 - 1.6); K.shelf(X1 - 0.5, 15, 5, 0.6, 2.4, 4, Math.PI / 2, ['#c49a5a', '#b98f55', '#2f6fb0', '#c9a24a', '#8d969c', '#c8312b']); tireStack(K, X1 - 0.9, 11.4, 5); tireStack(K, X1 - 0.9, 10.6, 4); waterCooler(K, 4.6, Z1 - 0.5, Math.PI); clock(K, 0, 4.1, Z1 - 0.06, 'z-'); toolTrolley(K, 3.4, 17.6, 0);
  yield;
  // דלפק קטן בכניסה עם לוח שירות: 15 דקות
  counter(K, 20.0, 6.0, 3.6, 0.8, Math.PI / 2, C.navy, '#e9e3d6', 1.0, { panel: OAK, panelMat: 'wood', trim: GOLD }); { const q = unit(K, 20, 6, Math.PI / 2, 1.045); monitor(q, 0.9, 0, 0, 0.5, 1, 1); mug(q, 0, 0, 0.1, C.turbo); q.box(-0.9, 0, 0, 0.3, 0.21, 0.03, '#f4f3ee', 'paint', 0.1); } man(K, 20.68, 6.0, Math.PI / 2 + Math.PI, { shirt: '#14284a', hat: 'kippa', pose: 'work', col: false });
  frame(K, -17.3, 1.8, Z1 - 0.07, 4.6, 2.4, FACE.door, '#8b939a', 'metal', 0.07); K.sign(-17.3, 1.8, Z1 - 0.1, 4.6, 2.4, (g, w, h) => { g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, 0, w, h * 0.14); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `800 ${h * 0.1}px Arial`; g.fillText('שירות מהיר — 15 דקות', w / 2, h * 0.075); g.textAlign = 'right'; g.font = `700 ${h * 0.085}px Arial`; NM.forEach((n, i) => { g.fillStyle = i % 2 ? '#9fd3ea' : C.yel; g.fillText(`תא ${9 + i} · ${n}`, w * 0.94, h * (0.28 + i * 0.14)); }); }, FACE.door, [0.5, 0.6], 512);
  yield;
  K.part('fast'); K.part('hall'); K.part('lift'); K.part('crew');
  return { title: 'שירות מהיר — תאים 9–13', bounds: [X0, 0, X1, Z1], spawn: { x: 0, z: 2.0, yaw: Math.PI }, actions: [
    { id: 'quick', x: 18.4, z: 6.0, r: 2.2, text: 'שירות מהיר — אפליקציית המוסך', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
    { id: 'oil', x: X0 + bw * 0.5, z: 6.0, r: 2.4, text: 'תא 9 — החלפת שמן', run: () => 'החלפת שמן ומסנן — רבע שעה, בלי תור.' },
    { id: 'brakes', x: X0 + bw * 2.5, z: 6.0, r: 2.4, text: 'תא 11 — בלמים', run: () => 'בלמים: רפידות ודיסקים, מתקן הרמה ומאזן גלגלים.' },
    { id: 'wash', x: X0 + bw * 4.5, z: 6.0, r: 2.4, text: 'תא 13 — ניקוי ופינוק', run: () => 'ניקוי ופינוק: שטיפה, קצף וליטוש — הרכב יוצא נוצץ.' },
  ] };
}

// חבית שמן עם צלעות
function oilDrum(u, x, z, c) { u.lathe(x, 0, z, [[0.29, 0], [0.29, 0.28], [0.305, 0.3], [0.29, 0.32], [0.29, 0.58], [0.305, 0.6], [0.29, 0.62], [0.29, 0.88], [0.27, 0.88], [0.27, 0.86], [0, 0.86]], c, 'carpaint', 14); u.lathe(x + 0.12, 0.86, z, [[0.04, 0], [0.04, 0.03], [0, 0.03]], '#c9ced2', 'chrome', 8); u.shade(x, z, 0.6, 0.7); }

