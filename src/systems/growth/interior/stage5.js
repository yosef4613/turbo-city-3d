// פנים שלב 5 — "מטה צוות טורבו". בקשת הבעלים: "למוסך שזה המרכז של המשחק חייב לכל רמה עיצוב פנים מדויק מאוד" ו"לא יכול לרדת בכמות התאים והגודל והעיצוב — רק להשתפר".
// שלושה מקומות (opt.place, ‏frames.js → interiorPlaces):
//   'compound' — המטה: האולם הראשי של שלב 4 ברמה גבוהה יותר (9 פתחים: 8 תאים + תא צבע) מחובר דרך מעבר זכוכית ללובי של המגדל (x 46..86, ‏z 4..28), 8 קומות של 4 מ' + גג עם מנחת.
//            קומות: 0 לובי · 1 חדר בקרה · 2 חדר ישיבות · 3 החדר של שבתאי · 4 משרד של יוסף · 5 גביעים וסיפור · 6 חדר צוות וספרייה · 7 טרקלין המנחת · 8 גג.
//   'showroom' — אולם תצוגה מזכוכית (x ‎-18..18, ‏z 0..24, גובה 7): במה מסתובבת + רכבי הדגל.
//   'fast' — אולם שירות מהיר (תאים 9–13, x ‎-21..21, ‏z 0..20.5): החלפת שמן, מצברים, בלמים, מזגן, ניקוי.
// קומות: כל קומה מצוירת דרך scope(K, n) — כל גובה (y) מוסט ב-n·4 והתנגשויות נרשמות רק לקומה (y0/y1); groundAt מחזיר את הרצפה והרמפות של 8 גרמי המדרגות (מדרגות הליכה אמיתיות), מעלית — moveTo. הפריסה: data/garage/interiors.json.
import * as THREE from 'three';
import { FACE } from './kit.js';
import { carGeo } from '../../city/growth/props3d.js';
import chapters from '../../../../data/story/chapters.json';
import { buildHall } from './stage4.js';
import {
  C, at, mbox, mcyl, sofa, chair, table, desk, counter, plant, clock, noticeBoard, lockerRow, showerStall, basin, pillar, gateFrame, bayLabel, drain,
  toolTrolley, jackStands, compressor, hoseReel, rimDraw, addSparks, wallBoard,
} from './lib.js';

const TX0 = 46, TX1 = 86, TZ0 = 4, TZ1 = 28, FL = 4;
const LVN = ['לובי ומטה צוות טורבו', 'חדר בקרה', 'חדר ישיבות', 'החדר של שבתאי', 'המשרד של יוסף', 'גביעים וסיפור הצוות', 'חדר צוות וספרייה', 'טרקלין המנחת', 'גג — מנחת'];
let CARMAT = null, DY = 0, CUR = 0;
const LANES = [[56.6, 58.0], [60.0, 61.4]], SZB = 22.8, SZT = 27.4, CABS = [49, 53.4];   // מדרגות: מסלול A/B לסירוגין (קומה זוגית — A), בסיס z=22.8, ראש z=27.4
const laneOf = (k) => LANES[k % 2];
const carMat = () => CARMAT || (CARMAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }));
// דגם קטן סטטי (קופסאות במיזוג הגאומטריה — בלי קריאת ציור): גוף, תא וגלגלים; הכיוון לאורך z
function boxCar(K, x, y, z, color, s = 1, yaw = 0) {
  const P = at(x, z, yaw), b = (lx, ly, lz, w, d, h, c) => { const [px, pz] = P(lx * s, lz * s); K.box(px, y + ly * s, pz, w * s, d * s, h * s, c, { yaw }); };
  b(0, 0.12, 0, 1.8, 4.3, 0.5, color); b(0, 0.62, 0.3, 1.5, 2.1, 0.45, '#24384a'); b(0, 1.05, 0.3, 1.4, 1.8, 0.1, color);
  for (const [a, c] of [[-0.95, -1.4], [0.95, -1.4], [-0.95, 1.4], [0.95, 1.4]]) b(a, 0, c, 0.22, 0.7, 0.5, '#16191d');
}
// מכונית ברשת עצמאית (דגם קטן / תצוגה): בלי התנגשות
function miniCar(K, x, y, z, yaw, color, s = 1, o = {}) { const m = new THREE.Mesh(carGeo(color, o), carMat()); m.position.set(x, y + DY, z); m.rotation.y = yaw; m.scale.setScalar(s); K.moving(m, () => {}); return m; }
const grp = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y + DY, z); return g; };


// כל קומה: scope(K, n) מזיז את כל הציור ב-n·4 מ' (y) ורושם התנגשויות רק לקומה הזו. מחזיר פונקציית שחזור.
function scope(K, n, colOnly = false) {
  CUR = n; DY = n * FL; const dy = DY;
  K.level(n);
  if (!dy && colOnly) {   // קומת הקרקע של המגדל (הלובי): רק התנגשויות עם טווח גובה, כדי שלא יחסמו את הקומות שמעליו
    const oc0 = { seg: K.col.seg, box: K.col.box };
    K.col.seg = (ax, az, bx, bz, t = 0.12, y0, y1) => oc0.seg(ax, az, bx, bz, t, Number.isFinite(y0) ? y0 : 0, Number.isFinite(y1) ? y1 : FL);
    K.col.box = (x, z, hw, hd, y0, y1) => oc0.box(x, z, hw, hd, Number.isFinite(y0) ? y0 : 0, Number.isFinite(y1) ? y1 : FL);
    return () => { K.col.seg = oc0.seg; K.col.box = oc0.box; CUR = 0; DY = 0; };
  }
  if (!dy) return () => { CUR = 0; DY = 0; };
  const o = { box: K.box, cyl: K.cyl, beam: K.beam, flat: K.flat, wall: K.wall, glassPane: K.glassPane, sign: K.sign, floorText: K.floorText, screen: K.screen, mechanic: K.mechanic, person: K.person, lamp: K.lamp };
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
  K.lamp = (x, y, z, w, d, c) => { K.box(x, y - 0.08, z, w, d, 0.08, c, { glow: true }); K.box(x, y, z, w + 0.1, d + 0.1, 0.06, '#3a3f44'); };   // בלי נורת PointLight (עד 8 בכל הפנים — בהם הקרקע)
  K.col.seg = (ax, az, bx, bz, t = 0.12, y0, y1) => oc.seg(ax, az, bx, bz, t, Number.isFinite(y0) ? y0 : dy, Number.isFinite(y1) ? y1 : dy + FL);
  K.col.box = (x, z, hw, hd, y0, y1) => oc.box(x, z, hw, hd, Number.isFinite(y0) ? y0 : dy, Number.isFinite(y1) ? y1 : dy + FL);
  return () => { Object.assign(K, o); K.col.seg = oc.seg; K.col.box = oc.box; CUR = 0; DY = 0; K.level(0); };
}
// משטח (רצפה/תקרה) מלבני עם חור מלבני (פתח גרם מדרגות): ארבע חתיכות
function slab(K, x0, z0, x1, z1, y, c, up, hole) {
  if (!hole) { K.flat(x0, z0, x1, z1, y, c, up); return; }
  const [hx0, hz0, hx1, hz1] = hole;
  K.flat(x0, z0, hx0, z1, y, c, up); K.flat(hx1, z0, x1, z1, y, c, up); K.flat(hx0, z0, hx1, hz0, y, c, up); K.flat(hx0, hz1, hx1, z1, y, c, up);
}
const holeFor = (k) => { const [a, b] = laneOf(k); return [a, SZB, b, SZT]; };   // פתח גרם k (עולה מקומה k אל k+1) — בתקרת k וברצפת k+1
// חדר עבודה (z 4..22.2) + חדר הליבה מאחוריו (z 22.2..28) עם חורי המדרגות ברצפה ובתקרה
function workRoom(K, o) {
  K.room(TX0, TZ0, TX1, 22.2, FL, { wall: o.wall, floor: o.floor, ceil: o.ceil, doors: [{ side: 'back', a: 47, b: 63, h: 3.2 }] });
  K.room(TX0, 22.2, TX1, TZ1, FL, { wall: '#dfe3e6', floor: false, ceil: false, doors: [{ side: 'front', a: 47, b: 63, h: 3.2 }] });
  slab(K, TX0, 22.2, TX1, TZ1, 0, '#bfc6cb', true, CUR > 0 ? holeFor(CUR - 1) : null);
  slab(K, TX0, 22.2, TX1, TZ1, FL, '#d9dde1', false, CUR < 7 ? holeFor(CUR) : null);
}

export function* build(K, opt = {}) {
  if (opt.place === 'showroom') return yield* buildShowroom(K);
  if (opt.place === 'fast') return yield* buildFast(K);
  return yield* buildMain(K);
}

// ====================== המטה: האולם + המגדל ======================
// yield (נשימה) — רק בין קומות, אחרי done(): ‏DY ו-CUR משותפים לכל הקובץ, ובזמן הנשימה יכול להיבנות מקום אחר
function* buildMain(K) {
  K.outside(25, -14, 170);
  K.level(100); yield* buildHall(K, true); K.level(0); yield;   // האולם ברמת ציור משלו — מצויר רק כשההולך בקומה 0 ליד האולם
  const acts = [];
  linkCorridor(K);
  { const done = scope(K, 0, true); lobby(K, acts); done(); }
  yield;
  for (let n = 1; n <= 7; n++) { let done = scope(K, n); coreFloor(K, n, acts); done(); yield; done = scope(K, n); floors[n](K, acts); done(); yield; }
  { const done = scope(K, 8); roof(K, acts); done(); }
  yield;
  K.level(0);
  // מצויר רק הקומה הנוכחית (ובזמן מדרגות — גם הסמוכה); הקרקע (האולם והלובי) — רק כשההולך בקומה 0
  K.onWalk = (st) => { const lo = Math.floor((st.y + 0.02) / FL), mid = ((st.y + 0.02) % FL) > 0.1; K.showLevels((n) => (n === 100 ? lo === 0 && st.x < 52 : n === 0 ? lo === 0 && st.x > 30 : n === lo || (mid && n === lo + 1))); };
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
  K.room(38, TZ0, TX0, TZ1, FL, { wall: '#e9eef2', floor: '#c7ccd0', ceil: '#d9dde1', doors: [{ side: 'left', a: 7, b: 21, h: 3.2 }, { side: 'right', a: 7, b: 21, h: 3.2 }] });
  K.sign(42, 2.9, 4.1, 5, 0.7, K.text('מעבר — אל המגדל', { bg: '#0a141d', frame: C.turbo, fg: C.yel }), FACE.back, [0.6, 0.7], 512); plant(K, 40, 26.6, 1.2); plant(K, 44, 26.6, 1.2);
  K.glassPane(42, 0.0, 28 - 0.05, 8, 3.8, 0); clock(K, 42, 3.0, 27.9, 'z-'); K.part('link');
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
  K.room(TX0, TZ0, TX1, TZ1, FL, { wall: '#e9eef2', floor: '#c7ccd0', ceil: false, doors: [
    { side: 'front', a: 63, b: 69, h: 2.8 }, { side: 'front', a: 49, b: 60, h: 3.6 }, { side: 'front', a: 72, b: 84, h: 3.6 },
    { side: 'left', a: 7, b: 21, h: 3.2 }, { side: 'right', a: 8, b: 20, h: 3.2 }] });
  for (const [a, b] of [[49, 60], [72, 84]]) { K.wall(a, TZ0 + 0.03, b, TZ0 + 0.03, 0, 0.8, '#9aa4ab', { both: true }); K.glassPane((a + b) / 2, 0.8, TZ0 + 0.05, b - a, 2.8, 0); for (let x = a; x <= b + 0.1; x += 3.7) K.box(x, 0.8, TZ0 + 0.06, 0.1, 0.06, 2.8, C.steel, { metal: true }); }
  K.glassPane(66, 0, TZ0 + 0.05, 5.6, 2.8, 0); K.box(66, 2.8, TZ0 + 0.07, 5.8, 0.12, 0.1, C.steel, { metal: true });
  slab(K, TX0, TZ0, TX1, TZ1, FL, '#d9dde1', false, holeFor(0));
  // רצפת טרצו עם פס כחול־צהוב, לוגו על הרצפה
  K.floorText(66, 14, 8, 8, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = C.turbo; g.lineWidth = 12; g.beginPath(); g.arc(w / 2, h / 2, w * 0.45, 0, 7); g.stroke(); g.strokeStyle = C.yel; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, w * 0.38, 0, 7); g.stroke(); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.navy; g.font = `900 ${h * 0.2}px Arial`; g.fillText('טורבו', w / 2, h / 2); }, Math.PI);
  // לוגו ענק על הקיר האחורי (אותיות מוארות) + פס זוהר
  K.sign(75, 0.9, TZ1 - 0.06, 18, 3.0, (g, w, h) => { g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, h * 0.84, w, h * 0.16); g.fillStyle = C.yel; g.fillRect(0, h * 0.8, w, h * 0.04); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.yel; g.font = `900 ${h * 0.55}px Arial`; g.fillText('טורבו', w / 2, h * 0.42); g.fillStyle = '#eaf2f8'; g.font = `700 ${h * 0.1}px Arial`; g.fillText('מטה צוות טורבו · מוסך · חילוץ · משלוחים · מוניות', w / 2, h * 0.7); }, FACE.door, [0.9, 1.0], 1024);
  K.box(75, 3.95, TZ1 - 0.1, 18, 0.1, 0.1, C.yel, { glow: true }); K.box(75, 0.85, TZ1 - 0.1, 18, 0.1, 0.1, C.turbo, { glow: true });
  // דלפק קבלה: שלושה קטעים, מסכים, שני פקידים, שלט
  { const dz = 17; counter(K, 72, dz, 5.4, 1.3, 0, C.navy, '#e9e3d6', 1.05); counter(K, 76.3, dz - 1.0, 3.4, 1.3, 0.55, C.navy, '#e9e3d6', 1.05); counter(K, 67.7, dz - 1.0, 3.4, 1.3, -0.55, C.navy, '#e9e3d6', 1.05);
    K.box(72, 1.12, dz + 0.5, 0.5, 0.4, 0.2, '#30343a'); K.box(72, 1.32, dz + 0.4, 0.44, 0.02, 0.2, '#62C8F4', { glow: true }); K.box(70.5, 1.12, dz + 0.4, 0.5, 0.08, 0.36, '#1d1f22'); K.box(70.5, 1.15, dz + 0.4, 0.46, 0.01, 0.3, '#9fd3ea', { glow: true });
    K.sign(72, 1.15, dz - 0.68, 3.4, 0.5, K.text('קבלה — מטה טורבו', { bg: '#0a141d', frame: C.yel }), FACE.door, [0.6, 0.7], 512); K.person(72, dz + 1.3, Math.PI, '#14284a'); }
  // מפה ענקית על הקיר המזרחי + שלט קומות
  K.sign(TX1 - 0.05, 0.7, 16, 14, 2.9, mapDraw(2), FACE.left, [0.6, 0.7], 1024); K.box(TX1 - 0.04, 0.65, 16, 0.08, 14.2, 0.06, '#222'); K.box(TX1 - 0.04, 3.55, 16, 0.08, 14.2, 0.06, '#222');
  K.sign(TX0 + 10.2, 1.0, TZ1 - 0.06, 3.4, 2.2, (g, w, h) => { g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, 0, w, h * 0.14); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `800 ${h * 0.1}px Arial`; g.fillText('מדריך קומות', w / 2, h * 0.07); g.textAlign = 'right'; g.font = `700 ${h * 0.082}px Arial`; LVN.forEach((n, i) => { g.fillStyle = i % 2 ? '#9fd3ea' : C.yel; g.fillText(`${i === 0 ? 'קרקע' : i === 8 ? 'גג' : i} · ${n}`, w * 0.94, h * (0.22 + i * 0.085)); }); }, FACE.door, [0.5, 0.6], 512);
  // פינת המתנה, בר קפה, צמחים
  sofa(K, 52, 8.6, 3, 0, '#2f5a8a'); sofa(K, 56, 8.6, 3, 0, '#5a6c80'); table(K, 54, 10.6, 1.8, 0.9, 0.42, '#6b4a2e'); K.box(54, 0.004, 10, 6.6, 3.2, 0.008, '#243a58');
  counter(K, 84.2, 10.0, 0.8, 4.0, 0, '#14284a', '#e9e3d6', 0.95); K.box(84.2, 0.98, 9.0, 0.5, 0.6, 0.7, '#30343a', { solid: true }); K.box(84.2, 0.98, 11.0, 0.5, 0.5, 0.4, '#e8ebee');
  plant(K, 48, 6, 1.4); plant(K, 85, 6, 1.4); plant(K, 85, 26.6, 1.3); plant(K, 61, 26.6, 1.2);
  // מעלית ומדרגות: בלובי רק הכניסות (ליבה באותו מקום בכל הקומות)
  coreFloor(K, 0, acts);
  K.lamp(60, FL - 0.06, 14, 3.2, 0.3, '#fff6df', 12, 18); K.lamp(76, FL - 0.06, 14, 3.2, 0.3, '#fff6df', 12, 18); K.lamp(56, FL - 0.06, 22, 2, 0.3, '#fff2d8', 0, 12);
  acts.push({ id: 'reception5', y: 0, x: 72, z: 18.6, r: 2.4, text: 'דלפק הקבלה — אפליקציית המוסך', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } });
  acts.push({ id: 'map5', y: 0, x: 83.6, z: 16, r: 3.4, text: 'מפת העיר הענקית', run: () => 'מפת העיר: הצי של טורבו מסומן בנקודות צהובות — המוסך, תחנת החילוץ והמטה.' });
  acts.push({ id: 'exit5', y: 0, x: 66, z: 6.6, r: 2.4, text: 'לצאת מהמטה', run: ({ call }) => { const I = call('growth', 'interior'); if (I && I.exit) I.exit(); return null; } });
  K.part('lobby');
}

// ---------- ליבה: שתי מעליות וחדר מדרגות בכל קומה (z 22.2..28) ----------
function coreFloor(K, n, acts) {
  const y = n * FL;
  // מעליות: פיר פלדה, גב ותא מואר, דלתות פתוחות (הצדדים), משקוף, שלט קומה, לחצנים
  for (const cx of CABS) {
    K.box(cx - 1.15, 0, 26.7, 0.14, 2.6, FL, '#8e969c', { metal: true }); K.box(cx + 1.15, 0, 26.7, 0.14, 2.6, FL, '#8e969c', { metal: true });
    K.box(cx, 0, 27.95, 2.4, 0.1, FL, '#8e969c', { metal: true }); K.box(cx, 2.4, 25.4, 2.4, 0.16, FL - 2.4, '#8e969c', { metal: true });
    K.box(cx, 0.04, 27.85, 1.9, 0.06, 2.3, '#f1ecd0', { glow: true }); K.box(cx, 0.0, 26.7, 2.0, 2.2, 0.05, '#9a9a96');
    K.box(cx - 0.85, 0, 25.4, 0.45, 0.07, 2.4, '#aeb4ba', { metal: true }); K.box(cx + 0.85, 0, 25.4, 0.45, 0.07, 2.4, '#aeb4ba', { metal: true });
    K.sign(cx, 2.55, 25.3, 0.9, 0.3, K.text(n === 0 ? 'קרקע' : String(n), { bg: '#0a141d', fg: '#ff5a3a', size: 24 }), FACE.door, [1.0, 1.0], 128);
    K.col.seg(cx - 1.15, 25.4, cx - 1.15, 28, 0.1); K.col.seg(cx + 1.15, 25.4, cx + 1.15, 28, 0.1); K.col.seg(cx - 1.15, 25.4, cx + 1.15, 25.4, 0.12);
  }
  K.box(51.2, 1.05, 25.3, 0.12, 0.06, 0.34, '#c9ced2', { metal: true }); K.box(51.2, 1.3, 25.26, 0.06, 0.02, 0.06, '#38e06a', { glow: true }); K.box(51.2, 1.1, 25.26, 0.06, 0.02, 0.06, '#ff5a3a', { glow: true });
  // חדר המדרגות (x 56..62): קירות, דלת בקיר הקדמי (x 58..60), גרם n עולה אל n+1 במסלול לפי הקומה, מעקות
  K.wall(56, 22.4, 58, 22.4, 0, FL, '#cfd5d9', { both: true }); K.wall(60, 22.4, 62, 22.4, 0, FL, '#cfd5d9', { both: true }); K.wall(56, 22.4, 56, TZ1, 0, FL, '#cfd5d9', { both: true }); K.wall(62, 22.4, 62, TZ1, 0, FL, '#cfd5d9', { both: true });
  K.wall(58, 22.4, 60, 22.4, 2.3, FL, '#cfd5d9', { both: true, solid: false }); K.glassPane(59, 0, 22.42, 2.0, 2.3, 0);
  K.sign(59, 2.45, 22.3, 1.6, 0.4, K.text('מדרגות', { bg: '#0a141d', fg: '#9fd3ea', frame: '#38e06a' }), FACE.door, [0.8, 0.9], 256);
  if (n <= 7) { const [a, b] = laneOf(n), xm = (a + b) / 2, steps = 23;
    for (let i = 0; i < steps; i++) { const z0 = SZB + i * (SZT - SZB) / steps, dz = (SZT - SZB) / steps; K.box(xm, 0, z0 + dz / 2, b - a, dz + 0.01, FL * (i + 1) / steps, i % 2 ? '#c9ced2' : '#b5babf'); }
    K.beam(a - 0.04, 0.9, SZB, a - 0.04, FL + 0.9, SZT, 0.05, '#c9ced2', { metal: true }); K.beam(b + 0.04, 0.9, SZB, b + 0.04, FL + 0.9, SZT, 0.05, '#c9ced2', { metal: true }); }
  if (n >= 1) { const [a, b] = laneOf(n - 1); K.beam(a - 0.04, 0.9, SZB, a - 0.04, 0.9, SZT, 0.05, '#c9ced2', { metal: true }); K.beam(b + 0.04, 0.9, SZB, b + 0.04, 0.9, SZT, 0.05, '#c9ced2', { metal: true }); K.col.seg(a - 0.05, SZB, a - 0.05, SZT, 0.05); K.col.seg(b + 0.05, SZB, b + 0.05, SZT, 0.05); K.col.seg(a, SZB, b, SZB, 0.05); }   // מעקה סביב הפתח
  K.col.seg(58, 22.4, 58, 22.4, 0.05);
  // מעבר קומה במעלית: פעולה ליד הדלתות (גובה הקומה y — מופיעה רק בקומה)
  if (n < 7) acts.push({ id: `lift_up_${n}`, y, x: CABS[0], z: 23.4, r: 1.6, text: `מעלית — לקומה ${n + 1}: ${LVN[n + 1]}`, run: ({ moveTo }) => { moveTo(CABS[0], 23.4, (n + 1) * FL, Math.PI); return `קומה ${n + 1} · ${LVN[n + 1]}`; } });
  if (n > 0) acts.push({ id: `lift_down_${n}`, y, x: CABS[1], z: 23.4, r: 1.6, text: `מעלית — ${n - 1 ? 'לקומה ' + (n - 1) : 'לקומת הקרקע'}: ${LVN[n - 1]}`, run: ({ moveTo }) => { moveTo(CABS[1], 23.4, (n - 1) * FL, Math.PI); return `${n - 1 ? 'קומה ' + (n - 1) : 'קומת הקרקע'} · ${LVN[n - 1]}`; } });
  if (n > 0) acts.push({ id: `lift_dir_${n}`, y, x: 51.2, z: 23.6, r: 1.4, text: 'מדריך קומות', run: () => LVN.slice(0, 8).map((t, i) => `${i ? i : 'קרקע'}: ${t}`).join(' · ') });
}

// ציור מפת עיר (שימוש: קירות ומסכים)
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
  workRoom(K, { wall: '#3b4a5c', floor: '#2f3b4a', ceil: '#2a3644' });
  // חלון מקיף (רצועה) לצד הרחוב
  K.glassPane(66, 0.9, TZ0 + 0.05, 36, 2.4, 0); K.wall(TX0 + 0.5, TZ0 + 0.03, TX1 - 0.5, TZ0 + 0.03, 0, 0.9, '#2a3440', { both: true });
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
  K.box(TX1 - 0.03, 0.4, 15, 0.1, 20.3, 0.06, '#8e969c', { metal: true }); K.box(TX1 - 0.03, 3.45, 15, 0.1, 20.3, 0.06, '#8e969c', { metal: true });
  // 6 עמדות מוקדנים (שתי שורות, פונות אל קיר המסכים), עמדת אחראי מורמת
  for (const [row, xr] of [[0, 70], [1, 75.5]]) for (let k = 0; k < 3; k++) {
    const zz = 9 + k * 5; desk(K, xr, zz, 3.2, 1.0, Math.PI / 2, '#2a3440', { top: '#3b4654', screens: 3 }); chair(K, xr - 1.0, zz, Math.PI / 2, '#14284a'); if (row === 0 && k === 1) K.person(xr - 1.2, zz, Math.PI / 2, '#14284a');   // מוקדן אחד עומד ליד העמדה (שאר העמדות — ללא דמות, כדי לחסוך קריאות ציור)
    K.lamp(xr, FL - 0.06, zz, 0.2, 2.0, '#cfe6ff', 0, 10);
  }
  K.box(62, 0, 14, 4.2, 6.4, 0.3, '#2a3440', { solid: true }); desk(K, 62.4, 14, 2.6, 1.0, Math.PI / 2, '#2a3440', { top: '#3b4654', screens: 2 }); K.person(61.4, 14, Math.PI / 2, '#2f5a8a');
  K.sign(TX0 + 0.1, 1.9, 14, 5, 0.6, K.text('חדר בקרה — צוות טורבו', { bg: '#0a141d', frame: C.turbo, fg: C.yel }), FACE.right, [0.6, 0.7], 512);
  clock(K, 49, 3.2, TZ0 + 0.1, 'z+');
  // חדר תדריכים (זכוכית) בפינה הקדמית־מערבית
  K.wall(46, 14, 58, 14, 0, 1.0, '#e9eef2', { both: true }); K.wall(58, 4.2, 58, 14, 0, 1.0, '#e9eef2', { both: true }); K.glassPane(52, 1.0, 14, 12, 2.6, 0); K.glassPane(58, 1.0, 9.1, 9.8, 2.6, Math.PI / 2);
  table(K, 52, 9, 5, 1.4, 0.75, '#caa56b'); for (let k = 0; k < 4; k++) { chair(K, 50 + k * 1.3, 7.9, 0, '#2f5a8a'); chair(K, 50 + k * 1.3, 10.1, Math.PI, '#2f5a8a'); }
  K.sign(52, 1.4, 4.35, 4, 1.4, (gc, w, h) => { gc.fillStyle = '#f4f3ee'; gc.fillRect(0, 0, w, h); gc.fillStyle = C.turbo; gc.fillRect(0, 0, w, h * 0.16); gc.direction = 'rtl'; gc.textAlign = 'center'; gc.fillStyle = '#fff'; gc.font = `800 ${h * 0.12}px Arial`; gc.fillText('תדריך משמרת', w / 2, h * 0.12); gc.fillStyle = '#222'; gc.textAlign = 'right'; gc.font = `600 ${h * 0.1}px Arial`; ['1. מסלולי גרירה פתוחים', '2. אמבולנסים — מוכנים', '3. משלוחים — נמל וקניון', '4. חדשות המירוץ הגדול'].forEach((t, i) => gc.fillText(t, w * 0.92, h * (0.34 + i * 0.16))); }, FACE.back, [0.4, 0.5], 512);
  K.lamp(54, FL - 0.06, 9, 2, 0.3, '#fff6df', 0, 9); K.lamp(64, FL - 0.06, 14, 3, 0.3, '#cfe6ff', 10, 20);
  acts.push({ id: 'wall1', y: 4, x: 83.4, z: 15, r: 3.2, text: 'קיר המסכים — הצי בזמן אמת', run: () => 'קיר המסכים: מפת העיר, הצי בזמן אמת (מיקום ומהירות), ויומן המשימות.' });
  acts.push({ id: 'sup1', y: 4, x: 60.6, z: 14, r: 1.8, text: 'אחראי המשמרת', run: () => 'האחראי: "כל הצי בכוננות. אם יש קריאה — היא עולה על קיר המסכים."' });
  K.part('control');
};
// ---------- קומה 2: חדר ישיבות ----------
floors[2] = (K, acts) => {
  workRoom(K, { wall: '#e6dccd', floor: '#6e4a2c', ceil: '#e9e5dd' });
  K.glassPane(66, 0.0, TZ0 + 0.05, 39, 3.6, 0); for (let x = TX0 + 2; x < TX1; x += 6.5) K.box(x, 0, TZ0 + 0.06, 0.1, 0.06, 3.7, C.steel, { metal: true }); K.glassPane(TX1 - 0.05, 0, 13, 17, 3.6, -Math.PI / 2);
  // שולחן ישיבות ארוך (14 מ') עם שיבוץ לוגו, 18 כיסאות
  table(K, 66, 13.5, 14, 2.2, 0.76, '#3a2a1c'); K.box(66, 0.77, 13.5, 13.6, 1.8, 0.02, '#4a3624'); K.box(66, 0.78, 13.5, 3, 0.2, 0.01, C.yel);
  for (let k = 0; k < 8; k++) { chair(K, 60.2 + k * 1.7, 11.9, 0, '#14284a'); chair(K, 60.2 + k * 1.7, 15.1, Math.PI, '#14284a'); } chair(K, 58.2, 13.5, Math.PI / 2, '#14284a'); chair(K, 73.8, 13.5, -Math.PI / 2, '#14284a');
  for (let k = 0; k < 5; k++) { K.cyl(60 + k * 3.2, 3.0, 13.5, 0.3, 0.3, 0.08, 14, '#fff6df', { glow: true }); K.box(60 + k * 3.2, 3.08, 13.5, 0.02, 0.02, 0.9, '#222'); }
  // קיר הצגה: מסך גדול עם מדד "טורבו מול מגה"
  K.sign(66, 0.6, 22.1, 12, 3.0, (g, w, h) => { g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, 0, w, h * 0.16); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `900 ${h * 0.12}px Arial`; g.fillText('טורבו מול מגה־מוטורס', w / 2, h * 0.09);
    for (const [i, nm, v, c] of [[0, 'טורבו', 123, C.yel], [1, 'מגה', 90, '#c8312b']]) { const y = h * (0.3 + i * 0.3); g.fillStyle = '#0f2230'; g.fillRect(w * 0.18, y, w * 0.72, h * 0.18); g.fillStyle = c; g.fillRect(w * 0.18, y, w * 0.72 * Math.min(1, v / 130), h * 0.18); g.fillStyle = '#fff'; g.textAlign = 'right'; g.font = `800 ${h * 0.12}px Arial`; g.fillText(nm, w * 0.97, y + h * 0.09); g.textAlign = 'left'; g.fillText(String(v), w * 0.2, y + h * 0.09); } }, FACE.door, [0.6, 0.7], 1024);
  // מזנון: קפה ומים וספלים
  counter(K, 84, 24, 0.8, 4.0, 0, '#14284a', '#e9e3d6', 0.95); K.box(84.0, 0.98, 23.0, 0.5, 0.6, 0.6, '#30343a', { solid: true }); for (let k = 0; k < 6; k++) K.cyl(84.0, 0.98, 24.5 + k * 0.0, 0.04, 0.035, 0.09, 8, ['#f2f2ee', C.turbo, C.yel][k % 3]);
  // דגם המתחם בקנה מידה על שולחן צד
  table(K, 50, 16.5, 3.0, 1.8, 0.8, '#caa56b'); K.box(50, 0.82, 16.5, 2.8, 1.6, 0.03, '#9aa0a6'); K.box(50.4, 0.84, 16.9, 1.2, 0.5, 0.18, '#cfe3ee'); K.box(49.2, 0.84, 16.3, 0.9, 0.9, 0.3, '#e9eef1'); for (let i = 0; i < 5; i++) K.box(50 - 0.9 + i * 0.35, 0.84, 15.9, 0.22, 0.4, 0.1 + (i % 2) * 0.05, '#aeb4ba');
  plant(K, 48, 6, 1.3); plant(K, 85, 6, 1.3); noticeBoard(K, TX0 + 0.1, 1.3, 20, 1.6, 1.0, 'סדר היום\nמרוץ גדול · צי · משלוחים', FACE.right); clock(K, 49, 3.2, 22.1, 'z-');
  K.lamp(60, FL - 0.06, 13.5, 2, 0.3, '#fff6df', 9, 16); K.lamp(74, FL - 0.06, 13.5, 2, 0.3, '#fff6df', 9, 16);
  K.part('meeting');
};
// ---------- קומה 3: החדר של שבתאי ----------
floors[3] = (K, acts) => {
  workRoom(K, { wall: '#eceae4', floor: '#3a5f8f', ceil: '#e2e4e6' });
  K.glassPane(66, 0.9, TZ0 + 0.05, 38, 2.6, 0); K.wall(TX0 + 0.5, TZ0 + 0.03, TX1 - 0.5, TZ0 + 0.03, 0, 0.9, '#cfd5d9', { both: true });
  // שולחנות שרטוט משופעים ושרטוטי קיר
  const bp = (kind) => (g, w, h) => { g.fillStyle = '#1b4a7a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#cfe8ff'; g.lineWidth = 2; g.strokeRect(8, 8, w - 16, h - 16); g.beginPath();
    if (kind === 'engine') { for (let i = 0; i < 4; i++) { g.rect(w * (0.15 + i * 0.19), h * 0.3, w * 0.14, h * 0.4); g.moveTo(w * (0.22 + i * 0.19), h * 0.3); g.lineTo(w * (0.22 + i * 0.19), h * 0.1); } g.rect(w * 0.1, h * 0.7, w * 0.8, h * 0.12); }
    else if (kind === 'chassis') { g.rect(w * 0.1, h * 0.4, w * 0.8, h * 0.22); g.moveTo(w * 0.1, h * 0.5); g.lineTo(w * 0.9, h * 0.5); g.arc(w * 0.25, h * 0.7, h * 0.12, 0, 6.3); g.moveTo(w * 0.85, h * 0.7); g.arc(w * 0.75, h * 0.7, h * 0.12, 0, 6.3); }
    else if (kind === 'plane') { g.moveTo(w * 0.1, h * 0.5); g.lineTo(w * 0.9, h * 0.5); g.moveTo(w * 0.5, h * 0.2); g.lineTo(w * 0.5, h * 0.8); g.moveTo(w * 0.35, h * 0.5); g.lineTo(w * 0.45, h * 0.25); g.lineTo(w * 0.55, h * 0.25); g.lineTo(w * 0.65, h * 0.5); }
    else { g.arc(w * 0.5, h * 0.5, h * 0.3, 0, 6.3); g.moveTo(w * 0.5, h * 0.2); g.lineTo(w * 0.5, h * 0.8); g.moveTo(w * 0.2, h * 0.5); g.lineTo(w * 0.8, h * 0.5); g.arc(w * 0.5, h * 0.5, h * 0.12, 0, 6.3); }
    g.stroke(); g.fillStyle = '#cfe8ff'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `700 ${h * 0.09}px Arial`; g.fillText({ engine: 'מנוע V8 — חתך', chassis: 'שלדת על', plane: 'כנף ומנוע סילון', gear: 'תיבת הילוכים' }[kind], w / 2, h * 0.94); };
  K.sign(TX0 + 0.06, 0.9, 14, 15, 2.6, (g, w, h) => { g.fillStyle = '#e9e3d6'; g.fillRect(0, 0, w, h); ['engine', 'chassis', 'plane', 'gear', 'engine', 'chassis'].forEach((k, i) => { g.save(); g.translate(w * (i / 6) + 8, 8); bp(k)(g, w / 6 - 16, h - 16); g.restore(); }); }, FACE.right, [0.4, 0.5], 1536);
  for (let k = 0; k < 3; k++) { const z = 9 + k * 4.2; table(K, 56, z, 2.6, 1.6, 0.9, '#caa56b', Math.PI / 2); K.box(56, 0.92, z, 2.4, 1.4, 0.03, '#f1f1ee'); chair(K, 54.6, z, Math.PI / 2, '#2f5a8a'); }
  // מדף דגמים: מכוניות קטנות, מטוס, אונייה, מסוק
  K.shelf(84, 12, 8, 0.6, 2.6, 3, -Math.PI / 2); for (const [i, c] of ['#2f7fe0', '#f5b700', '#c8312b', '#15181c', '#f1f1ee'].entries()) boxCar(K, 83.6, 0.45 + (i % 2) * 0.9, 8.5 + i * 1.4, c, 0.18, Math.PI / 2);
  K.box(83.9, 1.9, 13, 0.9, 0.2, 0.08, '#e9eef1'); K.box(83.9, 1.9, 13, 0.12, 0.9, 0.04, '#c9ced2'); K.box(83.9, 1.1, 15, 1.0, 0.26, 0.12, C.turbo); K.box(84.0, 1.22, 15, 0.4, 0.2, 0.14, '#f1f1ee');   // דגמי מטוס ואונייה
  // מנוע על מעמד: גוש וראשים סטטיים; ארבע בוכנות זזות (רשת אחת לכל בוכנה)
  { K.box(66, 0.5, 15, 1.8, 1.0, 0.1, '#4a5058', { metal: true }); for (const sx of [-0.7, 0.7]) K.box(66 + sx, 0, 15, 0.08, 0.08, 0.55, '#4a5058'); K.box(66, 0.6, 15, 1.6, 0.8, 0.5, '#8e969c', { metal: true });
    for (let i = 0; i < 4; i++) for (const sz of [-0.3, 0.3]) K.box(-0.6 + 66 + i * 0.4, 1.25, 15 + sz, 0.26, 0.26, 0.1, '#2a2d30');
    const pg = grp(66, 1.15, 15), bank = mbox(1.5, 0.3, 0.9, '#c9ced2', { metal: true }); pg.add(bank);
    K.moving(pg, (t) => { bank.position.y = Math.sin(t * 5) * 0.07; bank.rotation.z = Math.sin(t * 2.5) * 0.05; }); K.col.box(66, 15, 1.1, 0.7); }
  // שולחן עבודה עם כלים וקיר כלים, מעבדה קטנה
  K.bench(78, 24.6, 5, 0); K.toolWall(78, 1.2, 27.94, 5.4, 1.8, FACE.door); K.box(70, 0, 25, 1.0, 0.7, 1.0, '#2a3138', { solid: true }); K.box(70, 1.0, 25, 0.9, 0.5, 0.5, '#04141c', { glow: true });
  K.sign(70, 1.2, 24.65, 0.8, 0.5, (g, w, h) => { g.fillStyle = '#04141c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#38e0a0'; g.lineWidth = 3; g.beginPath(); for (let k = 0; k < 40; k++) { const px = k / 39 * w, py = h * (0.5 + Math.sin(k * 0.9) * 0.3); k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }, FACE.door, [0.8, 0.9], 256);
  desk(K, 52, 24, 2.4, 1.0, 0, C.wood, { screens: 2 }); chair(K, 52, 22.8, 0, '#2f5a8a'); K.person(52, 22.6, 0, '#2bb3a3');
  K.sign(60, 0.9, 22.1, 5, 1.6, (g, w, h) => { g.fillStyle = '#f4f3ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `700 ${h * 0.12}px Arial`; g.fillText('F = m · a', w / 2, h * 0.2); g.fillText('P = T · ω', w / 2, h * 0.42); g.fillText('η = 1 − 1/r^(γ−1)', w / 2, h * 0.64); g.fillStyle = '#c8312b'; g.fillRect(w * 0.1, h * 0.76, w * 0.8, 4); }, FACE.door, [0.5, 0.6], 512);
  plant(K, 48, 6, 1.2); K.lamp(60, FL - 0.06, 12, 2.2, 0.3, '#fff6df', 9, 16); K.lamp(76, FL - 0.06, 12, 2.2, 0.3, '#fff6df', 9, 16);
  acts.push({ id: 'shabtai', y: 12, x: 52, z: 21.2, r: 2.0, text: 'שבתאי — המהנדס', run: () => 'שבתאי: "המנוע על המעמד הוא ה-V8 של הצי. כל חתך כאן מגיע מהשרטוטים שעל הקיר."' });
  acts.push({ id: 'engine3', y: 12, x: 66, z: 17.2, r: 2.2, text: 'המנוע על המעמד', run: () => 'חתך V8: שמונה בוכנות שזזות, גל ארכובה, ראשי צילינדרים.' });
  K.part('shabtai');
};
// ---------- קומה 4: המשרד של יוסף ----------
floors[4] = (K, acts) => {
  workRoom(K, { wall: '#e6dccd', floor: '#5b3a22', ceil: '#ece7de' });
  K.glassPane(66, 0.0, TZ0 + 0.05, 39, 3.6, 0); for (let x = TX0 + 2; x < TX1; x += 6.5) K.box(x, 0, TZ0 + 0.06, 0.1, 0.06, 3.7, C.steel, { metal: true });
  K.box(70, 0.004, 14, 10, 7, 0.008, '#14284a'); K.floorText(70, 14, 6, 6, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = C.yel; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${h * 0.3}px Arial`; g.fillText('טורבו', w / 2, h / 2); }, Math.PI);
  desk(K, 72, 19, 3.4, 1.4, Math.PI, '#5b3a22', { top: '#8a5f36', screens: 1 }); chair(K, 72, 17.4, Math.PI, '#4a3022'); K.box(72, 0.77, 19.0, 0.6, 0.4, 0.04, '#e9e3d6'); K.box(72.6, 0.78, 19.0, 0.2, 0.2, 0.12, '#caa56b');
  K.person(70.5, 13.5, 0.4, '#14284a');
  // ספרייה, פינת ישיבה, שולחן עגול, כספת, דגם המגדל, דגל טורבו
  K.shelf(TX0 + 0.5, 12, 12, 0.5, 3.0, 5, Math.PI / 2); sofa(K, 56, 9, 3.2, 0, '#1f4f7a'); sofa(K, 52.5, 11.5, 2.4, Math.PI / 2, '#1f4f7a'); table(K, 56, 11, 1.4, 0.9, 0.42, '#3a2a1c');
  table(K, 80, 9, 1.8, 1.8, 0.76, '#caa56b'); for (let k = 0; k < 4; k++) chair(K, 80 + Math.cos(k * 1.57) * 1.2, 9 + Math.sin(k * 1.57) * 1.2, k * 1.57 + 1.57, '#4a3022');
  K.box(84.6, 0, 22.0, 0.8, 0.8, 1.2, '#2a2d30', { solid: true }); K.cyl(84.6, 0.6, 21.55, 0.12, 0.12, 0.05, 10, C.steel, { metal: true });
  table(K, 82, 21, 1.2, 0.8, 0.9, '#caa56b'); K.box(82, 0.96, 21, 0.4, 0.3, 1.3, '#cfe3ee'); K.box(82, 2.26, 21, 0.44, 0.34, 0.06, C.yel);
  K.cyl(TX0 + 1.0, 0, 21, 0.04, 0.04, 2.6, 6, '#c9ced2'); K.box(TX0 + 1.0, 2.0, 21.4, 0.05, 0.9, 0.6, C.turbo); K.box(TX0 + 1.0, 2.35, 21.45, 0.05, 0.9, 0.25, C.yel);
  // תצלום ציור של הטנדר של סבא ותצלום העיר מלמעלה
  K.sign(60, 1.2, 22.1, 2.4, 1.6, (g, w, h) => { g.fillStyle = '#e8d9b8'; g.fillRect(0, 0, w, h); g.fillStyle = '#9fd3ea'; g.fillRect(w * 0.05, h * 0.05, w * 0.9, h * 0.5); g.fillStyle = '#6b8a5a'; g.fillRect(w * 0.05, h * 0.55, w * 0.9, h * 0.4); g.fillStyle = '#2f6fb0'; g.fillRect(w * 0.2, h * 0.45, w * 0.55, h * 0.22); g.fillRect(w * 0.55, h * 0.32, w * 0.22, h * 0.15); g.fillStyle = '#1b1d20'; g.beginPath(); g.arc(w * 0.32, h * 0.7, h * 0.07, 0, 7); g.arc(w * 0.64, h * 0.7, h * 0.07, 0, 7); g.fill(); g.fillStyle = '#5a3a22'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `700 ${h * 0.08}px Arial`; g.fillText('הטנדר של סבא', w / 2, h * 0.93); }, FACE.door, [0.5, 0.6], 512);
  K.sign(65, 1.2, 22.1, 3, 1.6, mapDraw(1), FACE.door, [0.5, 0.6], 512);
  noticeBoard(K, 84, 1.2, TZ0 + 0.1, 1.6, 1.0, 'לוח זמנים\nפגישות היום', FACE.back);
  plant(K, 48, 6, 1.4); plant(K, 85, 21, 1.3); K.lamp(66, FL - 0.06, 12, 3, 0.3, '#fff6df', 10, 18); K.lamp(78, FL - 0.06, 18, 2.2, 0.3, '#fff6df', 8, 14);
  acts.push({ id: 'yosef', y: 16, x: 70.5, z: 15.0, r: 2.2, text: 'יוסף — המנהל', run: () => 'יוסף: "מכאן רואים את כל העיר. הכול התחיל בטנדר הכחול של זאב."' });
  acts.push({ id: 'van4', y: 16, x: 60, z: 21.2, r: 1.6, text: 'התמונה של הטנדר', run: () => 'הטנדר הכחול של סבא — המקום שבו התחיל צוות טורבו.' });
  K.part('yosef');
};
// ---------- קומה 5: גביעים וסיפור ----------
floors[5] = (K, acts) => {
  workRoom(K, { wall: '#d9dde1', floor: '#9a9e9f', ceil: '#e9e9e6' });
  K.glassPane(66, 0.9, TZ0 + 0.05, 38, 2.6, 0); K.wall(TX0 + 0.5, TZ0 + 0.03, TX1 - 0.5, TZ0 + 0.03, 0, 0.9, '#cfd5d9', { both: true });
  // גביע: בסיס, גוף קונוס, ידיות; ויטרינה: מסגרת + זכוכית
  const cup = (x, y, z, s = 1) => { K.box(x, y, z, 0.3 * s, 0.3 * s, 0.05 * s, '#6b4a2e'); K.cyl(x, y + 0.05 * s, z, 0.04 * s, 0.04 * s, 0.18 * s, 8, '#e0b020', { metal: true }); K.cyl(x, y + 0.23 * s, z, 0.1 * s, 0.17 * s, 0.22 * s, 12, '#f2c230', { metal: true }); for (const sx of [-1, 1]) K.box(x + sx * 0.17 * s, y + 0.3 * s, z, 0.04 * s, 0.04 * s, 0.1 * s, '#e0b020', { metal: true }); };
  const vit = (x, z, w, yaw, n) => { const P = at(x, z, yaw); K.box(x, 0, z, w, 0.6, 0.8, '#2a2d30', { yaw }); K.box(x, 0.8, z, w, 0.6, 1.5, '#cfe8f4', { yaw, glow: false }); K.box(x, 2.4, z, w + 0.05, 0.62, 0.06, '#e0b020', { yaw, glow: true }); K.col.box(x, z, (Math.abs(Math.cos(yaw)) > 0.5 ? w : 0.6) / 2, (Math.abs(Math.cos(yaw)) > 0.5 ? 0.6 : w) / 2); for (let k = 0; k < n; k++) { const [cx, cz] = P(-w / 2 + (k + 0.5) * (w / n), 0); cup(cx, 0.82 + (k % 2) * 0.55, cz, 1.0); } };
  vit(52, 24, 8, 0, 8); vit(64, 24, 6, 0, 6); vit(80, 24, 8, 0, 8); K.glassPane(66, 0.8, 23.68, 36, 1.6, 0);   // זכוכית אחת לכל הוויטרינות (חוסך קריאות ציור) K.sign(58, 3.0, 27.9, 6, 0.6, K.text('גביעי הצוות', { bg: '#0a141d', frame: C.yel }), FACE.door, [0.6, 0.7], 512);
  // הגביע הגדול על מעמד מואר
  K.cyl(66, 0, 14, 0.9, 0.9, 0.9, 16, '#2a2d30', { solid: true }); K.cyl(66, 0.9, 14, 0.8, 0.8, 0.05, 16, '#caa56b'); cup(66, 0.95, 14, 3.0); K.cyl(66, 3.9, 14, 0.9, 0.9, 0.04, 16, '#fff6df', { glow: true });
  K.sign(66, 0.95, 12.9, 1.8, 0.45, K.text('המירוץ הגדול', { bg: '#0a141d', fg: C.yel, frame: '#e0b020' }), FACE.door, [0.5, 0.6], 256);
  // המפה של המייסד: מפה ישנה ממוסגרת (נייר ישן, כבישים בדיו, כיתוב)
  K.sign(70, 0.8, 22.1, 7, 3.0, (g, w, h) => { g.fillStyle = '#d8c28c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(120,80,30,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 60, Math.random() * 40); }
    g.strokeStyle = '#5a3a1c'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 2; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(w * (0.08 + i * 0.075), h * 0.12); g.bezierCurveTo(w * (0.1 + i * 0.07), h * 0.4, w * (0.05 + i * 0.08), h * 0.6, w * (0.09 + i * 0.075), h * 0.9); g.stroke(); } for (let j = 0; j < 6; j++) { g.beginPath(); g.moveTo(w * 0.06, h * (0.18 + j * 0.13)); g.lineTo(w * 0.94, h * (0.22 + j * 0.12)); g.stroke(); }
    g.strokeStyle = '#3a6a8a'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, h * 0.7); g.bezierCurveTo(w * 0.3, h * 0.4, w * 0.6, h * 0.9, w, h * 0.45); g.stroke(); g.fillStyle = '#7a1a1a'; g.beginPath(); g.arc(w * 0.62, h * 0.42, 14, 0, 7); g.fill(); g.fillStyle = '#3a220e'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `800 ${h * 0.09}px Arial`; g.fillText('המפה של המייסד', w / 2, h * 0.09); g.font = `600 ${h * 0.05}px Arial`; g.fillText('כאן התחיל הכול', w * 0.62, h * 0.52); }, FACE.door, [0.5, 0.6], 1024);
  K.box(70, 0.75, 22.04, 7.2, 0.08, 0.06, '#5a3a22'); K.box(70, 3.75, 22.04, 7.2, 0.08, 0.06, '#5a3a22');
  // תמונת המוסך של זאב: חזית המוסך הקטן (פס כחול, שלט, שתי דלתות)
  K.sign(79, 1.2, 22.1, 3.2, 2.0, (g, w, h) => { g.fillStyle = '#9fd3ea'; g.fillRect(0, 0, w, h * 0.55); g.fillStyle = '#7a8a6a'; g.fillRect(0, h * 0.55, w, h * 0.45); g.fillStyle = '#d8d4cc'; g.fillRect(w * 0.1, h * 0.2, w * 0.8, h * 0.55); g.fillStyle = '#2f7fe0'; g.fillRect(w * 0.1, h * 0.2, w * 0.8, h * 0.07); g.fillStyle = '#5d6a75'; g.fillRect(w * 0.18, h * 0.38, w * 0.26, h * 0.37); g.fillRect(w * 0.56, h * 0.38, w * 0.26, h * 0.37); g.fillStyle = '#0a141d'; g.fillRect(w * 0.32, h * 0.29, w * 0.36, h * 0.09); g.fillStyle = '#F5B700'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `800 ${h * 0.07}px Arial`; g.fillText('טורבו', w / 2, h * 0.355); g.fillStyle = '#5a3a22'; g.font = `700 ${h * 0.08}px Arial`; g.fillText('המוסך של זאב', w / 2, h * 0.93); }, FACE.door, [0.5, 0.6], 512);
  // ציר זמן — 6 הפרקים מהסיפור (שמות מ-chapters.json), קו כחול־צהוב
  { const ch = (chapters.chapters || []).slice(0, 6);
    K.sign(TX1 - 0.05, 0.9, 12.5, 15, 2.6, (g, w, h) => { g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.strokeStyle = C.yel; g.lineWidth = 6; g.beginPath(); g.moveTo(w * 0.04, h * 0.5); g.lineTo(w * 0.96, h * 0.5); g.stroke(); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
      ch.forEach((c, i) => { const x = w * (0.92 - i * 0.16), up = i % 2 === 0; g.fillStyle = c.color || C.turbo; g.beginPath(); g.arc(x, h * 0.5, 18, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `900 ${h * 0.1}px Arial`; g.fillText(String(c.num || i + 1), x, h * 0.5 + 2); g.fillStyle = C.yel; g.font = `800 ${h * 0.085}px Arial`; g.fillText(c.name, x, h * (up ? 0.28 : 0.74)); }); g.fillStyle = '#9fd3ea'; g.font = `800 ${h * 0.09}px Arial`; g.fillText('סיפור צוות טורבו', w / 2, h * 0.08); }, FACE.left, [0.5, 0.6], 1536); }
  // תצוגות: דגמי רכב על במה קטנה
  K.cyl(54, 0, 12, 0.7, 0.7, 0.5, 16, '#2a2d30', { solid: true }); boxCar(K, 54, 0.5, 12, '#2f7fe0', 0.4, 0.6); K.cyl(78, 0, 8.5, 0.7, 0.7, 0.5, 16, '#2a2d30', { solid: true }); boxCar(K, 78, 0.5, 8.5, '#f5b700', 0.4, 2.4);
  K.box(60, 0, 8.5, 3.6, 0.5, 0.45, '#2a2d30', { solid: true }); K.box(60, 0.45, 8.5, 3.6, 0.5, 0.06, '#caa56b');
  K.lamp(60, FL - 0.06, 12, 2, 0.3, '#fff6df', 9, 16); K.lamp(76, FL - 0.06, 12, 2, 0.3, '#fff6df', 9, 16);
  acts.push({ id: 'cup5', y: 20, x: 66, z: 12.2, r: 2.4, text: 'הגביע של המירוץ הגדול', run: () => 'הגביע של המירוץ הגדול — ההוכחה שצוות טורבו הגיע לפסגה.' });
  acts.push({ id: 'map5f', y: 20, x: 70, z: 20.6, r: 2.8, text: 'המפה של המייסד', run: () => 'המפה של המייסד: כל הדרכים שבהן התחיל הצוות, בדיו על נייר ישן.' });
  acts.push({ id: 'zeev5', y: 20, x: 79, z: 20.6, r: 2.2, text: 'תמונת המוסך של זאב', run: () => 'המוסך הקטן של זאב בעיר העתיקה — ממנו גדל הכול.' });
  acts.push({ id: 'time5', y: 20, x: 84, z: 12.5, r: 3.2, text: 'ציר הזמן של הסיפור', run: () => 'ששת הפרקים של צוות טורבו, מההתחלה ועד המירוץ הגדול.' });
  K.part('trophies');
};
// ---------- קומה 6: חדר צוות וספרייה ----------
floors[6] = (K, acts) => {
  workRoom(K, { wall: '#eee6d6', floor: '#b08a5a', ceil: '#ece7de' });
  K.glassPane(66, 0.0, TZ0 + 0.05, 39, 3.6, 0); for (let x = TX0 + 2; x < TX1; x += 6.5) K.box(x, 0, TZ0 + 0.06, 0.1, 0.06, 3.7, C.steel, { metal: true });
  K.shelf(TX0 + 0.5, 11, 14, 0.5, 3.2, 6, Math.PI / 2); K.shelf(TX0 + 0.5, 17.8, 3.4, 0.5, 3.2, 6, Math.PI / 2);
  for (let k = 0; k < 3; k++) { table(K, 54, 10 + k * 3.2, 2.6, 1.2, 0.76, '#caa56b', Math.PI / 2); chair(K, 52.8, 10 + k * 3.2, Math.PI / 2, '#6b4a2e'); chair(K, 55.2, 10 + k * 3.2, -Math.PI / 2, '#6b4a2e'); K.box(54, 0.78, 10 + k * 3.2, 0.3, 0.2, 0.3, '#fff6df', { glow: true }); }
  sofa(K, 72, 10, 3.2, 0, '#2f5a8a'); sofa(K, 78, 14, 3, -Math.PI / 2, '#5a6c80'); table(K, 75, 12.5, 1.6, 1.0, 0.42, '#6b4a2e'); K.box(75, 0.004, 12.5, 6, 4.4, 0.008, '#243a58');
  counter(K, 74, 25.6, 8, 0.8, 0, '#e8e4dc', '#4a4f55'); K.box(70, 1.0, 25.6, 0.5, 0.6, 0.35, '#30343a'); K.box(78, 0.0, 26.4, 0.9, 0.8, 1.9, '#e8ebee', { solid: true });
  for (let k = 0; k < 4; k++) K.cyl(72 + k * 0.3, 0.95, 25.5, 0.04, 0.035, 0.09, 8, ['#f2f2ee', C.turbo, C.yel, '#c8312b'][k]);
  K.person(54, 12, Math.PI / 2, '#5d7486'); K.person(78, 11, 3.1416, '#14284a', false); table(K, 82, 20, 2.4, 1.0, 0.76, '#d9c59a'); for (let k = 0; k < 3; k++) chair(K, 81 + k, 19, 0, '#2f5a8a');
  K.sign(60, 0.9, 22.1, 5, 1.6, K.text('הספרייה של הצוות', { bg: '#caa56b', fg: '#2a1a0a', frame: '#6b4a2e' }), FACE.door, [0.5, 0.6], 512);
  plant(K, 48, 6, 1.4); plant(K, 85, 6, 1.4); K.lamp(60, FL - 0.06, 14, 2.4, 0.3, '#fff6df', 9, 16); K.lamp(76, FL - 0.06, 14, 2.4, 0.3, '#fff6df', 9, 16);
  acts.push({ id: 'lib6', y: 24, x: 50, z: 12, r: 2.4, text: 'הספרייה', run: () => 'ספרייה: ספרי מכניקה, מפות, ספרי לימוד וגם כמה ספרים ישנים של זאב.' });
  K.part('library');
};
// ---------- קומה 7: טרקלין המנחת ----------
floors[7] = (K, acts) => {
  workRoom(K, { wall: '#dfe4ea', floor: '#14284a', ceil: '#e9e9e6' });
  K.glassPane(66, 0.0, TZ0 + 0.05, 39, 3.6, 0); for (let x = TX0 + 2; x < TX1; x += 6.5) K.box(x, 0, TZ0 + 0.06, 0.1, 0.06, 3.7, C.steel, { metal: true });
  desk(K, 72, 8, 2.8, 1.0, 0, '#2a3138', { top: '#3b4654', screens: 2 }); chair(K, 72, 9.2, Math.PI, '#14284a'); K.person(72, 9.1, Math.PI, '#4a5058');
  K.sign(72, 1.4, 4.35, 3.4, 1.4, (g, w, h) => { g.fillStyle = '#04141c'; g.fillRect(0, 0, w, h); g.fillStyle = '#9fd3ea'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `800 ${h * 0.14}px Arial`; g.fillText('תחזית מנחת', w / 2, h * 0.16); g.fillStyle = '#38e0a0'; g.font = `700 ${h * 0.12}px Arial`; ['רוח: 12 קשר, מערב', 'ראות: טובה', 'תקרת עננים: 3,000 רגל', 'מנחת: פנוי'].forEach((t, i) => g.fillText(t, w / 2, h * (0.38 + i * 0.18))); }, FACE.back, [0.8, 0.9], 512);
  lockerRow(K, 48, 21.7, 58, 21.7, 6, '#4a5058', 'z-'); for (let k = 0; k < 6; k++) K.cyl(48.8 + k * 1.6, 1.9, 21.4, 0.17, 0.17, 0.18, 10, k % 2 ? '#f2f2ee' : C.yel);
  sofa(K, 78, 10, 3.2, 0, '#2f5a8a'); sofa(K, 82, 14, 2.6, -Math.PI / 2, '#5a6c80'); table(K, 79, 12.5, 1.4, 0.9, 0.42, '#6b4a2e'); plant(K, 85, 6, 1.4); plant(K, 48, 6, 1.3);
  K.sign(66, 3.0, 22.1, 6, 0.6, K.text('טרקלין המנחת — צוות טורבו', { bg: '#0a141d', frame: C.turbo }), FACE.door, [0.6, 0.7], 512);
  K.lamp(60, FL - 0.06, 12, 2.2, 0.3, '#fff6df', 9, 16);
  acts.push({ id: 'pilot7', y: 28, x: 72, z: 10.8, r: 2.0, text: 'הטייס', run: () => 'הטייס: "המסוק כחול, מתודלק ומוכן. תגיד לאן — ואנחנו באוויר."' });
  K.part('heli');
};
// ---------- גג: מנחת מסוקים ----------
function roof(K, acts) {
  slab(K, TX0, TZ0, TX1, TZ1, 0, '#8e9498', true, holeFor(7)); K.flat(TX0 + 8, TZ0 + 2, TX1 - 8, 20, 0.01, '#6b7378');
  // בית המדרגות על הגג (x 56..62): קירות, גג, דלת קדמית (x 58..60) ופתח הגרם שעולה מקומה 7
  K.wall(56, 22.4, 58, 22.4, 0, 2.8, '#cfd5d9', { both: true }); K.wall(60, 22.4, 62, 22.4, 0, 2.8, '#cfd5d9', { both: true }); K.wall(56, 22.4, 56, TZ1, 0, 2.8, '#cfd5d9', { both: true }); K.wall(62, 22.4, 62, TZ1, 0, 2.8, '#cfd5d9', { both: true });
  K.flat(56, 22.4, 62, TZ1, 2.8, '#9aa0a6', true); K.flat(56, 22.4, 62, TZ1, 2.8, '#cfd5d9', false); K.box(59, 2.8, 22.4, 6.2, 0.2, 0.12, C.navy);
  { const [a, b] = laneOf(7); K.col.seg(a - 0.05, SZB, a - 0.05, SZT, 0.05); K.col.seg(b + 0.05, SZB, b + 0.05, SZT, 0.05); K.col.seg(a, SZB, b, SZB, 0.05); K.beam(a - 0.04, 0.9, SZB, a - 0.04, 0.9, SZT, 0.05, '#c9ced2', { metal: true }); K.beam(b + 0.04, 0.9, SZB, b + 0.04, 0.9, SZT, 0.05, '#c9ced2', { metal: true }); }
  K.sign(59, 2.1, 22.3, 1.6, 0.4, K.text('ירידה — קומה 7', { bg: '#0a141d', fg: '#9fd3ea', frame: '#38e06a' }), FACE.door, [0.8, 0.9], 256);
  // עיגול מנחת צהוב, H, נוריות היקף
  { const cx = 66, cz = 14, YW = 0.6;
    // טבעת המנחת (קטעים צהובים), H על הרצפה, נוריות היקף — הכול בגאומטריה ממוזגת (בלי קריאות ציור נוספות)
    for (let k = 0; k < 44; k++) { const a = k * Math.PI * 2 / 44; K.box(cx + Math.cos(a) * 6.8, 0.012, cz + Math.sin(a) * 6.8, 0.75, 0.75, 0.02, '#f2c230'); }
    K.floorText(cx, cz, 5, 6, (gc, w, h) => { gc.clearRect(0, 0, w, h); gc.fillStyle = '#f2f2ee'; gc.font = `900 ${h * 0.95}px Arial`; gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.fillText('H', w / 2, h / 2); }, Math.PI, 0.03);
    for (let k = 0; k < 16; k++) K.box(cx + Math.cos(k * 0.3927) * 7.4, 0.03, cz + Math.sin(k * 0.3927) * 7.4, 0.2, 0.2, 0.12, k % 2 ? '#38e06a' : '#ff5a3a', { glow: true });
    // מסוק צוות טורבו: גוף, תא, זנב, סנפיר, מגלשיים ותומכים — סטטי; רק הרוטור הראשי מסתובב
    const P = at(cx, cz, YW), hb = (lx, ly, lz, w, d, h, c) => { const [px, pz] = P(lx, lz); K.box(px, ly, pz, w, d, h, c, { yaw: YW }); };
    hb(0, 0.5, 0, 2.0, 3.2, 1.5, C.turbo); hb(0, 0.9, -1.3, 1.8, 1.4, 0.9, '#24384a'); hb(0, 1.4, 3.0, 0.4, 3.4, 0.5, C.turbo); hb(0, 1.5, 4.5, 0.08, 0.6, 1.0, C.yel); hb(0, 2.0, 0, 0.2, 0.2, 0.3, '#30343a');
    for (const sx of [-0.9, 0.9]) { hb(sx, 0.2, 0, 0.08, 3.0, 0.08, '#30343a'); for (const sz of [-0.8, 0.8]) hb(sx, 0.2, sz, 0.06, 0.06, 0.4, '#30343a'); }
    const rot = grp(cx, 2.35, cz); for (let k = 0; k < 2; k++) { const bl = mbox(8.4, 0.05, 0.3, '#1d1f22'); bl.rotation.y = k * Math.PI / 2; rot.add(bl); } K.moving(rot, (t) => { rot.rotation.y = t * 1.4; });
    K.col.box(cx, cz, 2.2, 2.2); }
  // מעקה, שרוול רוח, תורן אנטנה, מזגנים, שלט טורבו, דלת היציאה
  for (const [x0, z0, x1, z1] of [[TX0, TZ0, TX1, TZ0], [TX0, TZ1, TX1, TZ1], [TX0, TZ0, TX0, TZ1], [TX1, TZ0, TX1, TZ1]]) { K.wall(x0, z0, x1, z1, 0, 1.1, '#cfd5d9', { both: true }); K.wall(x0, z0, x1, z1, 1.1, 1.18, C.yel, { both: true, solid: false }); }
  K.cyl(TX1 - 3, 0, TZ0 + 3, 0.05, 0.05, 3.2, 6, '#c9ced2'); { const sock = mbox(1.2, 0.4, 0.4, '#ff6a2a'); sock.position.set(0.7, 3.0, 0); const sg = grp(TX1 - 3, 0, TZ0 + 3); sg.add(sock); K.moving(sg, (t) => { sg.rotation.y = 0.5 + Math.sin(t * 0.7) * 0.25; }); }
  K.cyl(TX0 + 4, 0, TZ1 - 3, 0.1, 0.1, 9, 8, '#9aa2a8'); for (let k = 0; k < 4; k++) K.box(TX0 + 4, 3 + k * 1.6, TZ1 - 3, 1.6 - k * 0.3, 0.04, 0.06, '#9aa2a8');
  K.box(TX0 + 4, 8.8, TZ1 - 3, 0.2, 0.2, 0.2, '#ff3a2a', { glow: true });
  for (let k = 0; k < 3; k++) { K.box(TX1 - 6 + k * 1.8, 0, TZ1 - 3, 1.4, 1.2, 1.1, '#d9dde0', { solid: true }); K.cyl(TX1 - 6 + k * 1.8, 1.1, TZ1 - 3, 0.5, 0.5, 0.08, 12, '#30343a'); }
  K.sign(66, 1.2, TZ1 - 0.5, 14, 1.5, K.text('טורבו', { bg: '#0a141d', fg: C.yel, frame: C.turbo }), FACE.door, [0.9, 1.0], 1024); K.box(66, 0, TZ1 - 0.45, 14.2, 0.1, 2.9, '#14284a');
  K.lamp(66, 3.4, 14, 0.4, 0.4, '#fff6df', 12, 24);
  acts.push({ id: 'heli8', y: 32, x: 66, z: 8.2, r: 2.6, text: 'מסוק צוות טורבו', run: () => 'מסוק צוות טורבו: כחול, מוכן להמראה. מהגג רואים את כל העיר.' });
  K.part('roof'); void acts;
}

// ====================== אולם תצוגה (x -18..18, z 0..24, גובה 7) ======================
function* buildShowroom(K) {
  K.outside(0, -10, 150);
  const X0 = -18, X1 = 18, Z1 = 24, H = 7;
  K.room(X0, 0, X1, Z1, H, { wall: '#eef0f2', floor: '#dcdad2', ceil: '#e8e8e4', doors: [{ side: 'front', a: -2, b: 2, h: 3.0 }] });
  // קירות זכוכית: חזית וצדדים (חלונות ענקיים), עמודי פלדה
  K.glassPane(-10, 0.6, 0.06, 15, 5.8, 0); K.glassPane(10, 0.6, 0.06, 15, 5.8, 0); K.glassPane(X0 + 0.06, 0.6, 12, 22, 5.8, Math.PI / 2); K.glassPane(X1 - 0.06, 0.6, 12, 22, 5.8, -Math.PI / 2);
  for (let x = X0 + 0.2; x <= X1 + 0.1; x += 4.5) K.box(x, 0, 0.2, 0.22, 0.22, H, C.navy, { solid: false });
  K.box(0, H - 0.4, 0.2, 36, 0.3, 0.6, C.navy);
  // במה מסתובבת עם הרכב הראשי + טבעת לד
  { const cx = 0, cz = 11; K.cyl(cx, 0, cz, 4.4, 4.4, 0.35, 28, '#2a2d30', { solid: true }); const tg = grp(cx, 0.35, cz);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.0, 0.06, 28), new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.3, metalness: 0.4 })); tg.add(disc);
    const car = new THREE.Mesh(carGeo('#2f7fe0', { sport: true }), carMat()); car.position.y = 0.04; car.scale.setScalar(1.15); tg.add(car); K.moving(tg, (t) => { tg.rotation.y = t * 0.31; });
    for (let k = 0; k < 28; k++) K.box(cx + Math.cos(k * 0.2244) * 4.45, 0.36, cz + Math.sin(k * 0.2244) * 4.45, 0.18, 0.18, 0.05, k % 2 ? C.yel : C.turbo, { glow: true });
    for (let k = 0; k < 28; k++) K.box(cx + Math.cos(k * 0.2244) * 7.0, H - 0.5, cz + Math.sin(k * 0.2244) * 7.0, 0.3, 0.3, 0.06, '#fff6df', { glow: true });
    K.sign(0, 0.0, cz + 5.0, 2.4, 0.6, K.text('השביט · דגל הצי', { bg: '#0a141d', fg: C.yel, frame: C.turbo }), FACE.door, [0.6, 0.7], 256); }
  yield;
  // רכבי הדגל על במות נמוכות עם שלטי דגם: טריז, ספורט, גרר, אמבולנס
  const plinth = (x, z, yaw, car, color, nm, sp, o = {}) => { K.cyl(x, 0, z, 3.2, 3.2, 0.2, 20, '#2a2d30', { solid: false }); K.cyl(x, 0.2, z, 3.0, 3.0, 0.03, 20, '#e9e3d6'); const m = new THREE.Mesh(carGeo(color, o), carMat()); m.position.set(x, 0.23, z); m.rotation.y = yaw; K.moving(m, () => {}); K.col.box(x, z, 1.2, 2.5);
    K.sign(x, 0.2, z - 3.3, 1.9, 0.5, K.text(nm + '\n' + sp, { bg: '#0a141d', fg: C.yel, fg2: '#eaf2f8', frame: C.turbo }), FACE.door, [0.5, 0.6], 256); };
  plinth(-12, 6, 0.7, 'wedge', '#f5b700', 'הטריז', 'מהיר ומרוץ', { sport: true }); plinth(12, 6, -0.7, 'sport', '#15181c', 'הספורט', '375 כוחות סוס', { sport: true });
  plinth(-12, 18, 2.4, 'tow', '#f5b700', 'גרר טורבו', 'פלטה וכבל', { kind: 'tow' }); plinth(12, 18, 3.9, 'amb', '#f1f1ee', 'אמבולנס טורבו', 'חירום', { kind: 'van', siren: true, stripe: C.turbo });
  yield;
  // קיר לוגו, מסך מפרטים, דלפק מכירות, ספה, עצים
  K.sign(0, 2.6, Z1 - 0.06, 16, 3.4, (g, w, h) => { g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, h * 0.86, w, h * 0.14); g.fillStyle = C.yel; g.fillRect(0, h * 0.82, w, h * 0.04); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.yel; g.font = `900 ${h * 0.55}px Arial`; g.fillText('טורבו', w / 2, h * 0.42); g.fillStyle = '#eaf2f8'; g.font = `700 ${h * 0.11}px Arial`; g.fillText('אולם התצוגה של צוות טורבו', w / 2, h * 0.7); }, FACE.door, [0.9, 1.0], 1024);
  counter(K, 12, 22, 4.2, 1.0, 0, C.navy, '#e9e3d6', 1.05); K.person(12, 20.8, Math.PI, '#14284a'); K.sign(12, 1.15, 21.45, 2.6, 0.5, K.text('מכירות — טורבו', { bg: '#0a141d', frame: C.yel }), FACE.door, [0.6, 0.7], 256);
  sofa(K, -14, 22.4, 3, Math.PI, '#2f5a8a'); plant(K, -16.5, 2, 1.5); plant(K, 16.5, 2, 1.5); plant(K, 16.5, 22, 1.5);
  K.person(3, 13, 3.7, '#14284a'); K.person(-4.2, 13.4, 0.6, '#5d7486'); { const kid = K.person(-3.3, 14.6, 1.0, '#e6a23c'); kid.group.scale.setScalar(0.66); }
  for (const x of [-12, 0, 12]) K.lamp(x, H - 0.1, 12, 2.8, 0.3, '#fff6df', x === 0 ? 14 : 8, 18);
  K.lamp(0, H - 0.1, 3, 2.8, 0.3, '#fff6df', 8, 14); K.part('showroom'); K.part('turntable');
  return { title: 'אולם התצוגה של טורבו', bounds: [X0, 0, X1, Z1], spawn: { x: 0, z: 2.4, yaw: Math.PI }, actions: [
    { id: 'stage', x: 0, z: 5.6, r: 3.0, text: 'במה מסתובבת — הרכב הראשי', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
    { id: 'sales', x: 12, z: 20.2, r: 2.2, text: 'מכירות — אפליקציית המוסך', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
    { id: 'wedge', x: -12, z: 3.6, r: 2.4, text: 'הטריז', run: () => 'הטריז — רכב מרוץ קל וחד, בצהוב טורבו.' },
    { id: 'tow5', x: -12, z: 15.4, r: 2.4, text: 'גרר טורבו', run: () => 'גרר הדגל של הצי: פלטה נטויה, כבל וביקון.' },
  ] };
}

// ====================== אולם שירות מהיר: תאים 9–13 (x -21..21, z 0..20.5) ======================
function* buildFast(K) {
  K.outside(0, -10, 150);
  const X0 = -21, X1 = 21, Z1 = 20.5, H = 6.0, bw = 8.4, NM = ['החלפת שמן', 'מצברים ופנסים', 'בלמים', 'מזגן ושמשות', 'ניקוי ופינוק'];
  const gates = NM.map((_, i) => ({ side: 'front', a: X0 + bw * (i + 0.5) - 2.6, b: X0 + bw * (i + 0.5) + 2.6, h: 4.4 }));
  K.room(X0, 0, X1, Z1, H, { wall: '#e9edef', floor: '#86a0b8', ceil: '#cfd3d6', doors: gates });
  K.wall(X0 + 0.01, 0, X0 + 0.01, Z1, 0, 1.1, '#1f4f7a', { solid: false }); K.wall(X1 - 0.01, Z1, X1 - 0.01, 0, 0, 1.1, '#1f4f7a', { solid: false });
  NM.forEach((nm, i) => {
    const x = X0 + bw * (i + 0.5), no = 9 + i;
    gateFrame(K, x, 0, 5.2, 4.4); K.sign(x, 5.0, 0.22, 3.2, 0.8, K.text(`תא ${no}\n${nm}`, { bg: '#0a141d', fg: C.yel, frame: C.turbo }), FACE.back, [0.6, 0.7], 512);
    bayLabel(K, x, 3.0, no, nm); drain(K, x, 6.0, 5); if (i) K.box(X0 + bw * i, 0.006, 10.5, 0.13, 19, 0.008, '#f2c230');
    K.sign(x, 3.0, Z1 - 0.06, 3, 0.55, K.text(`${nm} · 15 דקות`, { bg: '#0a141d', fg: '#fff', frame: i % 2 ? '#2fe08a' : C.yel }), FACE.door, [0.5, 0.6], 384);
  });
  [0, 1, 2, 3, 4].forEach((i) => {
    const x = X0 + bw * (i + 0.5), cz = 9.5;
    if (i === 0) { K.lift(x, cz, 0, '#f5b700', 1.6, 24); K.mechanic(x + 1.2, cz - 1.0, -1.4, '#2d5f8a'); K.box(x + 2.8, 0, cz + 1.6, 0.7, 0.7, 1.0, C.red, { solid: true }); K.cyl(x - 2.8, 0, cz + 2.0, 0.3, 0.3, 0.9, 12, '#d9a21e', { solid: true }); }
    else if (i === 1) { K.car(x, cz, 0, '#2f7fd1', { hood: true }); K.mechanic(x + 1.6, cz - 1.2, -1.4, '#3f5a78'); K.box(x - 2.8, 0, cz + 1.0, 0.9, 0.5, 0.8, '#d9421e', { solid: true }); K.box(x - 2.8, 0.8, cz + 1.0, 0.6, 0.3, 0.1, '#38e06a', { glow: true }); }
    else if (i === 2) { K.lift(x, cz, 0, '#15181c', 1.4, 30); K.mechanic(x - 1.2, cz - 1.0, 1.4, '#2d5f8a'); K.box(x + 2.8, 0, cz + 1.4, 1.2, 0.9, 1.0, '#4a5058', { solid: true }); K.cyl(x + 2.8, 1.0, cz + 1.4, 0.4, 0.4, 0.06, 14, '#c9ced2', { metal: true }); }
    else if (i === 3) { K.car(x, cz, 0, '#f1f1ee', { hood: true }); K.box(x + 2.8, 0, cz + 1.4, 0.8, 0.8, 1.2, '#2f6fb0', { solid: true }); K.mechanic(x - 1.6, cz - 1.0, 1.4, '#2d5f8a'); }
    else { K.car(x, cz, 0, '#1f8a70', {}); K.mechanic(x + 1.6, cz - 0.4, -1.4, '#3f5a78'); K.cyl(x - 2.8, 0, cz + 1.6, 0.3, 0.3, 0.5, 12, '#1f6fb0', { solid: true }); for (let k = 0; k < 4; k++) K.box(x - 2.6, 0.9 + (k % 2) * 0.1, cz - 0.5 + k * 0.2, 0.04, 0.3, 0.5, k % 2 ? C.yel : C.white); }
  });
  for (const x of [X0 + bw, X0 + bw * 2, X0 + bw * 3, X0 + bw * 4]) pillar(K, x, 3.4, 5.4);
  K.toolWall(-9, 1.2, Z1 - 0.06, 6, 1.8, FACE.door); K.toolWall(9, 1.2, Z1 - 0.06, 6, 1.8, FACE.door); K.bench(0, Z1 - 0.6, 4.2, 0); compressor(K, X0 + 0.7, Z1 - 1.0); K.shelf(X1 - 0.5, 15, 5, 0.6, 2.4, 4, Math.PI / 2); K.tires(X1 - 1.4, 5, 5);
  yield;
  // דלפק קטן בכניסה עם לוח שירות: 15 דקות
  counter(K, 20.2, 6.0, 3.6, 0.8, Math.PI / 2, C.navy, '#e9e3d6', 1.0); K.person(19.0, 6.0, -Math.PI / 2, '#14284a'); K.sign(-17.5, 1.0, Z1 - 0.06, 4.8, 2.6, (g, w, h) => { g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, 0, w, h * 0.14); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `800 ${h * 0.1}px Arial`; g.fillText('שירות מהיר — 15 דקות', w / 2, h * 0.075); g.textAlign = 'right'; g.font = `700 ${h * 0.085}px Arial`; NM.forEach((n, i) => { g.fillStyle = i % 2 ? '#9fd3ea' : C.yel; g.fillText(`תא ${9 + i} · ${n}`, w * 0.94, h * (0.28 + i * 0.14)); }); }, FACE.door, [0.5, 0.6], 512);
  for (let i = 0; i < 5; i++) K.box(X0 + bw * (i + 0.5), H - 0.26, 9, 3.2, 9, 0.03, '#d6efff', { glow: true });
  [-12, 0, 12].forEach((x) => K.lamp(x, H - 0.22, 9.5, 0.3, 7, '#f6fbff', 12, 20)); K.part('fast'); K.part('hall'); K.part('lift');
  return { title: 'שירות מהיר — תאים 9–13', bounds: [X0, 0, X1, Z1], spawn: { x: 0, z: 2.0, yaw: Math.PI }, actions: [
    { id: 'quick', x: 18.4, z: 6.0, r: 2.2, text: 'שירות מהיר — אפליקציית המוסך', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
    { id: 'oil', x: X0 + bw * 0.5, z: 6.0, r: 2.4, text: 'תא 9 — החלפת שמן', run: () => 'החלפת שמן ומסנן — רבע שעה, בלי תור.' },
    { id: 'brakes', x: X0 + bw * 2.5, z: 6.0, r: 2.4, text: 'תא 11 — בלמים', run: () => 'בלמים: רפידות ודיסקים, מתקן הרמה ומאזן גלגלים.' },
    { id: 'wash', x: X0 + bw * 4.5, z: 6.0, r: 2.4, text: 'תא 13 — ניקוי ופינוק', run: () => 'ניקוי ופינוק: שטיפה, קצף וליטוש — הרכב יוצא נוצץ.' },
  ] };
}
