// פנים שלב 4 — "המתחם של טורבו" (המוסך הגדול). בקשת הבעלים: "למוסך שזה המרכז של המשחק חייב לכל רמה עיצוב פנים מדויק מאוד" ו"לא יכול לרדת בכמות התאים והגודל והעיצוב".
// מידות מהחוץ (city/growth/world3d.js, frames.js): האולם x ‎-38..38, ‏z 0..28, גובה 9.5, ‏9 פתחים של 8.44 מ' בחזית (תאים 1–8 + תא צבע בתא 9, x 29.6..38);
// בניין הקבלה x 44..88, ‏z 6..28; מעבר הקישור x 38..44 (משרד מנהל העבודה). הכול על קומת קרקע אחת (המנוע שטוח): הקומה העליונה שבחוץ — אטריום גבוה לקבלה.
// התאים: 1 תיקון ושדרוגים (מתקן הרמה, רכב מורם 1.6 מ') · 2 שירות (בור) · 3 קבלת רכב גרור · 4 מנוע וגיר (מנוף מנועים, ריתוך) · 5 אבחון ממוחשב · 6 ליטוש וניקיון
// · 7 צמיגים וחישוקים · 8 מבחן כוח (דינמומטר) · 9 תא צבע (סגור, זכוכית). מאחור: מחסן חלקים עם מדפים ומלגזה, קיר כלים, חדר צמיגים. קבלה, לקוחות, קפה, קיר "לוח עבודות".
// הפריסה המלאה: data/garage/interiors.json, docs/v2/garage_interiors/LAYOUTS.md. כל הדמויות גברים/ילד אחד.
import { FACE } from './kit.js';
import {
  C, at, THREE, mbox, mcyl, sofa, chair, table, desk, counter, plant, clock, noticeBoard, lockerRow, showerStall, basin, pillar, gateFrame, bayLabel, drain,
  toolTrolley, jackStands, compressor, hoseReel, rimDraw, forklift, addSparks, wallBoard,
} from './lib.js';

const BAYS = ['תיקון ושדרוגים', 'שירות', 'קבלת רכב גרור', 'מנוע וגיר', 'אבחון ממוחשב', 'ליטוש וניקיון', 'צמיגים וחישוקים', 'מבחן כוח', 'תא צבע'];
const bx = (i) => -33.78 + 8.44 * i;                    // מרכז תא i (0..8)

// גנרטור: yield בין חלק לחלק (core/interior_loader.js) — קוראים לו ב-yield* .
// האולם הראשי (9 פתחים: 8 תאים + תא צבע). hq=true — המטה (שלב 5): אפוקסי כחול־טורבו, פס לד נוסף, מצלמות, דגלים, פתח זכוכית רחב אל המגדל
export function* buildHall(K, hq = false) {
  const HX0 = -38, HX1 = 38, HZ1 = 28, HH = 9.5, CZ = 11.5;

  // ===== האולם הראשי: 9 פתחים, רצפה מחולקת (בור שירות בתא 2) =====
  const gates = Array.from({ length: 9 }, (_, i) => ({ side: 'front', a: bx(i) - 2.7, b: bx(i) + 2.7, h: 4.8 }));
  K.room(HX0, 0, HX1, HZ1, HH, {
    wall: hq ? '#dce4ea' : '#e6eaec', ceil: '#cdd1d4', floor: false,
    doors: [...gates, ...(hq ? [{ side: 'right', a: 7, b: 21, h: 3.2 }] : [{ side: 'right', a: 22.5, b: 24.1, h: 2.3 }, { side: 'right', a: 6, b: 20, h: 3.2 }])],
  });
  // רצפת אפוקסי: חור לבור שירות בתא 2 (x = bx(1) ± 0.6, z 8.2..13.8)
  { const px = bx(1), a = px - 0.6, b = px + 0.6, z0 = 8.2, z1 = 13.8, F = hq ? '#4f78a8' : '#7d858b';
    K.flat(HX0, 0, HX1, z0, 0, F); K.flat(HX0, z1, HX1, HZ1, 0, F); K.flat(HX0, z0, a, z1, 0, F); K.flat(b, z0, HX1, z1, 0, F);
    // בור: קירות פנימיים, תחתית, מדרגות ברזל, מעקה צהוב וסורגים
    for (const [ax, az, cx, cz] of [[a, z0, b, z0], [b, z0, b, z1], [b, z1, a, z1], [a, z1, a, z0]]) K.wall(ax, az, cx, cz, -1.5, 0, '#6b747a', { solid: false });
    K.flat(a, z0, b, z1, -1.5, '#3b4146'); K.box(px, -1.45, (z0 + z1) / 2, 0.5, 5.4, 0.04, '#4a5058');
    for (let k = 0; k < 5; k++) K.box(px - 0.52, -1.3 + k * 0.3, z1 - 0.2 - 0.0, 0.1, 0.4, 0.05, C.steel, { metal: true });
    K.box(px - 0.7, 0, (z0 + z1) / 2, 0.06, 5.6, 0.04, C.yel); K.box(px + 0.7, 0, (z0 + z1) / 2, 0.06, 5.6, 0.04, C.yel);
    K.box(px, 0, z0 - 0.05, 1.5, 0.06, 0.04, C.yel); K.box(px, 0, z1 + 0.05, 1.5, 0.06, 0.04, C.yel);
    K.lamp(px, -0.3, (z0 + z1) / 2, 0.15, 3.5, '#ffeccc', 0, 5);
    K.col.box(px, (z0 + z1) / 2, 0.62, 2.8); K.part('pit'); }

  // קווי תאים, שמות, דלתות, שלטים תלויים, מספרים, תעלות; פסי תאורה ו"חלונות גג" זוהרים
  for (let i = 0; i <= 9; i++) K.box(-38 + 8.44 * i, 0.006, 10.5, 0.13, 20, 0.008, '#f2c230');
  for (let k = 0; k < 20; k++) K.box(-37 + k * 3.8, 0.006, 22, 1.9, 0.12, 0.008, '#f2c230');                 // נתיב נסיעה פנימי מקווקו
  for (let i = 0; i < 9; i++) {
    const x = bx(i);
    gateFrame(K, x, 0, 5.4, 4.8);
    K.sign(x, 5.6, 0.22, 3.4, 0.9, K.text(`תא ${i + 1}\n${BAYS[i]}`, { bg: '#0a141d', fg: C.yel, frame: i === 8 ? '#2fe08a' : C.turbo }), FACE.back, [0.6, 0.7], 512);
    bayLabel(K, x, 3.0, i + 1, BAYS[i]);
    if (i < 8) drain(K, x, 8.0, 5.4);
    // שלט התקדמות (GSVC: תיקון 4 שנ׳, צבע 5, חישוקים 4, שדרוג 3) מעל סוף התא
    K.sign(x, 3.0, HZ1 - 6.05, 3.0, 0.55, (g, w, h) => {
      g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = '#183a55'; g.fillRect(w * 0.06, h * 0.55, w * 0.88, h * 0.28);
      const pr = [0.7, 0.45, 0.25, 0.9, 0.55, 0.8, 0.35, 0.65, 0.5][i]; g.fillStyle = i === 8 ? '#2fe08a' : C.yel; g.fillRect(w * 0.06, h * 0.55, w * 0.88 * pr, h * 0.28);
      g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `800 ${h * 0.4}px Arial`; g.fillText(`${['תיקון', 'שירות', 'גרירה', 'שדרוג', 'אבחון', 'ליטוש', 'צמיגים', 'בדיקה', 'צבע'][i]} — ${Math.round(pr * 100)}%`, w / 2, h * 0.28);
    }, FACE.door, [0.5, 0.6], 384);
    for (const s of [-1.4, 1.4]) K.box(x + s, 3.55, HZ1 - 6.0, 0.03, 0.03, HH - 3.7, '#6d747a');
  }
  for (const x of [-38 + 8.44 * 3, -38 + 8.44 * 6]) for (const z of [3.6, 18]) pillar(K, x, z, 6.2);
  for (const z of [3.4, 10, 16.6, 23]) K.box(0, HH - 0.5, z, 76, 0.3, 0.5, '#b4babf', { metal: true });
  for (let i = 0; i < 9; i++) { K.box(bx(i), HH - 0.28, 14, 0.14, 28, 0.22, '#c4c9cd', { metal: true }); K.box(bx(i), HH - 0.26, 9, 3.2, 12, 0.03, '#d6efff', { glow: true }); } // חלונות גג משוננים (פס זוהר לכל תא)
  [[-26, CZ], [-8, CZ], [10, CZ], [26, CZ]].forEach(([x, z]) => K.lamp(x, HH - 0.22, z, 0.3, 8, '#f6fbff', 14, 24));
  K.lamp(-26, HH - 0.22, 22, 0.2, 10, '#f6fbff', 0, 10); K.lamp(8, HH - 0.22, 22, 0.2, 10, '#f6fbff', 0, 10);
  K.part('hall');

  yield;
  // ===== תא 1: תיקון ושדרוגים — מתקן הרמה, רכב מורם, שני מכונאים =====
  { const x = bx(0); K.lift(x, CZ, 0, '#c8312b', 1.6, 26); K.mechanic(x + 1.1, CZ - 1.0, -1.4, '#2d5f8a'); K.mechanic(x - 2.6, CZ + 2.4, 1.6, '#2d5f8a'); toolTrolley(K, x - 2.4, CZ + 0.5, 1.57); hoseReel(K, HX0 + 0.3, 3.4, 6); }
  yield;
  // ===== תא 2: שירות — רכב מעל הבור, מכונאי בבור =====
  { const x = bx(1); K.car(x, CZ + 0.2, 0, '#f5b700', { hood: true }); const m = K.mechanic(x, CZ - 0.1, 0, '#3f5a78'); m.group.position.y = -1.15; K.box(x + 1.9, 0, CZ - 1.0, 0.6, 0.45, 0.8, C.red, { solid: true }); K.box(x - 2.0, 0.003, CZ + 1.4, 0.9, 0.5, 0.01, '#4b5057'); }
  yield;
  // ===== תא 3: קבלת רכב גרור — ג'יפ עם נזק קל, דולי, קונוסים, מכונאי עם לוח רישום =====
  { const x = bx(2); K.car(x, CZ + 0.3, 0, '#2f7fd1', { kind: 'pickup' }); K.box(x - 0.9, 0.55, CZ - 2.0, 0.7, 0.4, 0.5, '#161a1e'); K.box(x - 0.9, 0.55, CZ - 2.04, 0.5, 0.05, 0.3, '#3a1010');
    K.box(x, 0.1, CZ + 4.0, 1.8, 0.2, 0.06, '#7d858d', { metal: true }); for (const sx of [-0.8, 0.8]) K.cyl(x + sx, 0, CZ + 4.0, 0.12, 0.12, 0.18, 10, '#2a2d30');
    for (let i = 0; i < 3; i++) K.cyl(x - 2.5 + i * 0.4, 0, CZ + 3.2, 0.16, 0.05, 0.6, 8, '#e06a1a');
    K.person(x + 2.1, CZ + 0.5, 1.6, '#2d5f8a', false); K.box(x + 2.6, 1.0, CZ + 0.5, 0.05, 0.3, 0.4, '#e9e3d6');
    K.floorText(x, 4.6, 1.6, 0.5, K.text('חיבור גרר', { bg: null, fg: '#151516', size: 38 }), Math.PI, 0.016); }
  yield;
  // ===== תא 4: מנוע וגיר — מנוף מנועים, מנוע תלוי, ריתוך =====
  { const x = bx(3); K.car(x, CZ + 0.3, 0, '#15181c', { hood: true, sport: true });
    // מנוף מנועים: רגליים, תורן, זרוע וקרס; מנוע (גוש + צילינדרים) תלוי וצף
    K.box(x - 1.5, 0, CZ - 2.6, 0.12, 3.4, 0.16, '#d9421e', { solid: false }); K.box(x + 1.5, 0, CZ - 2.6, 0.12, 3.4, 0.16, '#d9421e'); K.box(x, 0, CZ - 4.2, 3.2, 0.12, 0.16, '#d9421e'); K.box(x, 0.16, CZ - 4.2, 0.2, 0.2, 2.6, '#d9421e'); K.beam(x, 2.7, CZ - 4.2, x, 2.6, CZ - 1.4, 0.14, '#d9421e');
    const eng = new THREE.Group(); const blk = mbox(0.8, 0.55, 0.7, '#6d747a', { metal: true }); eng.add(blk); for (let k = 0; k < 4; k++) { const cyl = mcyl(0.09, 0.09, 0.3, '#2a2d30', 8); cyl.position.set(-0.28 + k * 0.19, 0.4, 0); eng.add(cyl); } const chain = mbox(0.04, 0.8, 0.04, '#4a5058'); chain.position.y = 0.7; eng.add(chain);
    eng.position.set(x, 1.45, CZ - 1.5); K.moving(eng, (t) => { eng.position.y = 1.45 + Math.sin(t * 0.3) * 0.05; eng.rotation.y = Math.sin(t * 0.2) * 0.1; });
    K.col.box(x, CZ - 4.2, 1.7, 0.4);
    K.box(x - 3.2, 0, CZ + 0.6, 1.6, 0.8, 0.85, '#4a5058', { solid: true }); K.box(x - 3.2, 0.85, CZ + 0.6, 1.7, 0.9, 0.05, '#7d858d', { metal: true }); addSparks(K, x - 3.2, 1.15, CZ + 0.6, 9);
    K.mechanic(x - 3.2, CZ - 0.5, 0, '#2d5f8a'); K.mechanic(x + 2.2, CZ + 0.4, -1.5, '#3f5a78');
    K.box(x + 3.2, 0, CZ + 3.0, 0.9, 0.6, 0.5, '#3a3f44', { solid: true }); K.box(x + 3.2, 0.5, CZ + 3.0, 0.7, 0.4, 0.4, '#8a9096', { metal: true }); }   // תיבת הילוכים על עגלה
  yield;
  // ===== תא 5: אבחון ממוחשב — עגלה עם מסך, מטען סוללות, מנורת בדיקה =====
  { const x = bx(4); K.car(x, CZ + 0.3, 0, '#aeb4ba', { hood: true });
    K.box(x + 2.8, 0, CZ + 1.4, 0.9, 0.6, 1.0, '#2a3138', { solid: true }); K.sign(x + 2.8, 1.0, CZ + 1.0, 0.8, 0.55, (g, w, h) => { g.fillStyle = '#04141c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#38e0a0'; g.lineWidth = 3; g.beginPath(); for (let k = 0; k < 40; k++) { const px = k / 39 * w, py = h * (0.5 + Math.sin(k * 0.7) * 0.25); k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.fillStyle = '#9fd3ea'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `700 ${h * 0.14}px Arial`; g.fillText('OBD · אבחון מנוע', w / 2, h * 0.12); }, FACE.door, [0.8, 0.9], 256);
    K.box(x - 3.0, 0, CZ + 2.0, 0.5, 0.35, 0.8, '#d9421e', { solid: true }); K.box(x - 3.0, 0.8, CZ + 2.0, 0.45, 0.3, 0.2, '#2a2d30'); K.box(x - 3.0, 0.85, CZ + 1.85, 0.2, 0.02, 0.1, '#38e06a', { glow: true });
    K.cyl(x - 2.2, 0, CZ - 2.0, 0.22, 0.22, 0.06, 10, '#2a2d30'); K.cyl(x - 2.2, 0.06, CZ - 2.0, 0.025, 0.025, 1.5, 6, '#2a2d30'); K.box(x - 2.2, 1.5, CZ - 2.0, 0.5, 0.1, 0.1, '#fff6df', { glow: true });
    K.mechanic(x + 2.0, CZ + 0.5, -1.5, '#2d5f8a'); }
  yield;
  // ===== תא 6: ליטוש וניקיון — רכב לבן, מלטש, מנורות ייבוש =====
  { const x = bx(5); K.car(x, CZ + 0.3, 0, '#f1f1ee'); for (const sx of [-2.0, 2.0]) K.box(x + sx, 3.2, CZ + 0.3, 0.1, 4.6, 0.12, '#fff6df', { glow: true });
    const m = K.mechanic(x - 1.5, CZ + 0.6, Math.PI / 2, '#3f5a78'); K.cyl(x + 2.6, 0, CZ + 2.2, 0.3, 0.3, 0.5, 12, '#1f6fb0', { solid: true }); K.cyl(x + 2.6, 0.5, CZ + 2.2, 0.28, 0.28, 0.02, 12, '#e8f6ff');
    for (let k = 0; k < 5; k++) K.box(x - 3.2, 0.9 + (k % 2) * 0.1, CZ + 1.5 + k * 0.18, 0.05, 0.28, 0.5, k % 2 ? C.yel : C.white);
    K.box(x - 3.2, 0, CZ + 2.0, 0.1, 1.2, 1.6, '#7d858d', { metal: true }); }
  yield;
  // ===== תא 7: צמיגים וחישוקים — רכב על כנים, מכונת פירוק צמיגים ומאזנת =====
  { const x = bx(6); K.car(x, CZ + 0.3, 0, '#9aa4ab', { y: 0.5 }); jackStands(K, x, CZ + 0.3, 4, 2.1, 3.2); for (const [dx, dz] of [[-2.4, -2], [-2.4, -1.4], [2.4, 2.2]]) K.tires(x + dx, CZ + dz, 3);
    K.box(x - 2.6, 0, CZ + 3.4, 0.9, 0.9, 1.0, C.red, { solid: true }); K.cyl(x - 2.6, 1.0, CZ + 3.4, 0.4, 0.4, 0.08, 16, '#9aa4ab', { metal: true }); K.box(x - 2.6, 1.0, CZ + 3.9, 0.1, 0.1, 0.9, '#30343a');
    K.box(x + 2.8, 0, CZ + 3.4, 0.8, 0.7, 1.1, '#2f6fb0', { solid: true }); K.cyl(x + 3.1, 0.9, CZ + 3.4, 0.34, 0.34, 0.06, 14, '#d0d4d8', { metal: true });
    K.mechanic(x - 1.0, CZ + 3.4, Math.PI, '#2d5f8a'); }
  yield;
  // ===== תא 8: מבחן כוח — דינמומטר עם גלילים מסתובבים, מאוורר, מסך =====
  { const x = bx(7), car = K.car(x, CZ + 0.3, 0, '#c8312b', { sport: true, y: 0.22 });
    K.box(x, 0, CZ + 1.6, 3.2, 3.6, 0.1, '#3a3f44'); K.box(x, 0, CZ - 0.9, 3.2, 3.6, 0.1, '#3a3f44');
    for (const dz of [-1.0, 1.9]) for (const sx of [-0.7, 0.7]) { const r = mcyl(0.22, 0.22, 0.9, '#8e969c', 14, { metal: true }); r.rotation.z = Math.PI / 2; const g = new THREE.Group(); g.add(r); const stripe = mbox(0.8, 0.02, 0.08, C.red); stripe.position.y = 0.22; r.add(stripe); g.position.set(x + sx * 1.0, 0.22, CZ + dz); K.moving(g, (t) => { r.rotation.x = t * 12; }); }
    for (const sx of [-1.7, 1.7]) K.box(x + sx, 0, CZ + 0.5, 0.2, 4.4, 0.5, C.yel);
    // מאוורר קירור גדול מול הרכב: חישוק + להבים מסתובבים
    { const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.07, 6, 20), new THREE.MeshStandardMaterial({ color: '#4a5058' })); g.add(ring); const rot = new THREE.Group(); for (let k = 0; k < 5; k++) { const bl = mbox(0.18, 0.7, 0.03, '#c9ced2'); bl.position.y = 0.4; const pv = new THREE.Group(); pv.rotation.z = k * 1.2566; pv.add(bl); rot.add(pv); } g.add(rot); g.position.set(x, 1.1, CZ - 3.6); K.moving(g, (t) => { rot.rotation.z = t * 9; }); K.col.box(x, CZ - 3.6, 0.9, 0.3); K.box(x, 0, CZ - 3.6, 0.1, 0.1, 0.4, C.dark); }
    K.sign(x + 2.9, 1.1, CZ + 1.5, 1.2, 0.8, (g, w, h) => { g.fillStyle = '#04141c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ff6a2a'; g.lineWidth = 4; g.beginPath(); for (let k = 0; k < 50; k++) { const t = k / 49, px = t * w * 0.9 + w * 0.05, py = h * (0.85 - Math.sin(t * 3.0) * 0.55 * (1 - t * 0.2)); k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.fillStyle = '#fff'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = `800 ${h * 0.13}px Arial`; g.fillText('מבחן כוח · 375 כ"ס', w / 2, h * 0.1); }, FACE.left, [0.9, 1.0], 384);
    K.box(x + 2.9, 0, CZ + 1.5, 0.5, 1.4, 1.1, '#2a3138', { solid: true }); K.mechanic(x + 2.6, CZ + 3.4, Math.PI, '#2d5f8a'); }

  yield;
  // ===== תא 9: תא צבע — תא סגור: קירות לבנים, חלונות זכוכית, תקרת מסננים, ארובה, חדר ערבוב =====
  { const x0 = 29.8, x1 = 37.8, z0 = 2.4, z1 = 21.6, xm = (x0 + x1) / 2;
    K.room(x0, z0, x1, z1, 5.6, { wall: '#f4f6f7', floor: '#c9cdd0', ceil: '#e6f7ee', both: true, outer: '#e6eaec', doors: [{ side: 'front', a: xm - 2.4, b: xm + 2.4, h: 4.2 }, { side: 'left', a: 6, b: 16, h: 3.4 }, { side: 'right', a: 6, b: 16, h: 3.4 }] });
    // חלונות הזכוכית: אדן נמוך + זכוכית + משקופים (הצד המערבי רואה את האולם, המזרחי את המשרד)
    for (const x of [x0, x1]) { K.wall(x, 6, x, 16, 0, 1.0, '#f4f6f7', { both: true }); K.glassPane(x, 1.0, 11, 10, 2.4, Math.PI / 2); for (const z of [6, 11, 16]) K.box(x, 1.0, z, 0.1, 0.1, 2.4, C.steel, { metal: true }); K.box(x, 3.4, 11, 0.1, 10, 0.06, C.steel, { metal: true }); }
    // דלתות זכוכית כפולות בפתח הקדמי (סגורות — אפשר להיכנס מהצדדים בפתח)
    K.glassPane(xm, 0, z0 + 0.05, 4.8, 4.2, 0);
    // מסנני תקרה (רשת) + פסי אור לבנים־ירוקים, ארובת פליטה אל הגג, מדי לחץ ליד הדלת
    for (let a = 0; a < 6; a++) for (let b = 0; b < 8; b++) K.box(x0 + 0.7 + a * 1.3, 5.52, z0 + 1 + b * 2.3, 1.1, 2.1, 0.06, (a + b) % 2 ? '#dfe8e4' : '#cfdcd6');
    for (let k = 0; k < 4; k++) K.box(xm, 5.46, z0 + 3 + k * 4.5, 6.8, 0.2, 0.05, '#e8fff0', { glow: true });
    K.cyl(xm, 5.6, z1 - 1.5, 0.45, 0.45, 3.6, 12, '#9aa2a8');
    K.sign(x0 + 0.1, 1.6, z0 + 1.0, 0.8, 0.6, K.text('לחץ\nתקין', { bg: '#0a141d', fg: '#38e06a' }), FACE.right, [0.8, 0.9], 128);
    K.lamp(xm, 5.4, 12, 3, 0.3, '#e8fff0', 12, 14);
    // הרכב: שכבת פריימר אפורה וחצי מהרכב כבר בצבע טורבו (פס כחול על הדלתות), מכוסה בנייר הסוואה
    K.car(xm, 12.6, 0, '#8e9498'); K.box(xm - 0.92, 0.6, 12.0, 0.04, 1.8, 0.45, '#2f7fe0'); K.box(xm + 0.92, 0.6, 12.0, 0.04, 1.8, 0.45, '#2f7fe0'); K.box(xm, 1.18, 12.8, 1.5, 1.6, 0.03, '#d8b873');
    // צבע מרסס בחליפה לבנה עם מסכה: מנפנף במרסס; ערפל לבן מהבהב
    { const m = K.person(xm - 1.7, 10.0, Math.PI / 2, '#f1f1ee', false); const fog = mbox(0.5, 0.4, 0.5, '#ffffff', { glow: true }); fog.position.set(xm - 1.3, 1.0, 10.0); K.moving(fog, (t) => { fog.visible = (t * 3) % 1 < 0.6; fog.scale.setScalar(0.6 + ((t * 3) % 1)); }); }
    // חדר ערבוב בקצה האחורי: מדפים עם פחיות צבע, מערבל, משקל, קיר דוגמיות
    K.wall(x0 + 0.2, z1 - 2.8, x1 - 0.2, z1 - 2.8, 0, 3.4, '#f4f6f7', { both: true }); K.shelf(xm, z1 - 0.5, 6.4, 0.45, 2.4, 4, 0, ['#c8312b', '#2f7fe0', '#f5b700', '#2fa84a', '#f1f1ee']);
    K.box(xm - 2.4, 0, z1 - 1.6, 0.9, 0.7, 0.9, '#7d858d', { solid: true }); K.box(xm + 0.5, 0, z1 - 1.5, 0.9, 0.5, 0.8, '#d9d9d6', { solid: true });
    K.part('paintbooth'); }

  yield;
  // ===== האזור האחורי של האולם (z 22..28): מחסן חלקים, קיר כלים וספסלים, חדר צמיגים =====
  yield;
  // — מחסן חלקים (x ‎-38..-12): מדפים גבוהים לאורך הקיר האחורי ושורה כפולה, דלפק חלקים עם חלון, מלגזה, משטחים
  {
    for (let i = 0; i < 4; i++) K.shelf(-35 + i * 6.2, HZ1 - 0.4, 6, 0.7, 5.8, 6, 0);
    for (let i = 0; i < 3; i++) K.shelf(-34 + i * 6.2, HZ1 - 3.6, 5.2, 0.7, 5.4, 6, 0);
    // גדר רשת וצהוב־שחור לאורך חזית המחסן, עם שער רחב
    for (let k = 0; k < 18; k++) if (k < 8 || k > 11) K.box(-37.5 + k * 1.4, 0, 21.4, 0.06, 0.06, 1.8, '#8e969c', { metal: true });
    K.box(-31, 0.9, 21.4, 14, 0.04, 0.04, C.yel); K.box(-31, 1.7, 21.4, 14, 0.04, 0.04, C.yel); K.box(-17, 0.9, 21.4, 8, 0.04, 0.04, C.yel); K.box(-17, 1.7, 21.4, 8, 0.04, 0.04, C.yel);
    K.col.seg(-38, 21.4, -26.6, 21.4, 0.1); K.col.seg(-21.4, 21.4, -12, 21.4, 0.1);
    counter(K, -16.4, 22.4, 3.6, 0.9, Math.PI / 2, '#7a5a3a', '#caa56b'); K.person(-14.6, 22.4, -1.57, '#2d5f8a'); K.sign(-15.2, 1.4, 22.4, 1.8, 0.6, K.text('מסירת חלקים', { bg: '#0a141d', frame: C.yel }), FACE.right, [0.6, 0.7], 256);
    const f = forklift(K, -26, 24, Math.PI, { load: true }); K.moving(f.group, (t) => { const c = Math.sin(t * 0.16); f.group.position.z = 25.6 + c * 2.0; f.group.rotation.y = Math.PI + (c > 0.95 ? 0.15 : 0); f.carriage.position.y = 0.4 + (Math.sin(t * 0.32) + 1) * 0.9; });
    K.person(-24.4, 22.8, Math.PI, '#d9b52c', false);                                                         // נהג המלגזה (גבר בווסט צהוב)
    for (let k = 0; k < 3; k++) { K.box(-34 + k * 1.3, 0, 23.0, 1.1, 1.1, 0.15, '#c9a24a', { solid: true }); K.box(-34 + k * 1.3, 0.15, 23.0, 1.0, 1.0, 0.5 + k * 0.2, ['#c9a24a', '#2f6fb0', '#c8312b'][k]); }
    K.sign(-26, 5.4, HZ1 - 0.06, 7, 0.9, K.text('מחסן חלקים — מדפים A–F', { bg: '#0a141d', frame: '#e0a020' }), FACE.door, [0.6, 0.7], 768); K.part('parts'); }
  yield;
  // — קיר כלים וספסלי עבודה (x ‎-10..8), מדחסים, מתקן מים
  { K.toolWall(-6, 1.2, HZ1 - 0.06, 6.4, 1.8, FACE.door); K.toolWall(2.4, 1.2, HZ1 - 0.06, 5.6, 1.8, FACE.door); K.bench(-6, HZ1 - 0.6, 4.4, 0); K.bench(2.4, HZ1 - 0.6, 4.0, 0);
    compressor(K, 7.4, 26.8); compressor(K, 9.0, 26.8); K.box(-10.5, 0, 26.6, 0.45, 0.45, 1.0, '#c9d7dc', { solid: true }); K.box(-10.5, 1.0, 26.6, 0.3, 0.3, 0.3, '#2f7fe0', { glow: true });  // מתקן מים
    K.sign(-2, 4.2, HZ1 - 0.06, 6, 0.8, K.text('סדנה — כל כלי במקומו', { bg: '#0a141d', frame: C.turbo }), FACE.door, [0.6, 0.7], 512); }
  yield;
  // — חדר צמיגים (x 12..28): מתלי צמיגים בקומות, קיר חישוקים מואר, מכונה ומאזנת, מכונת אוויר
  { K.shelf(18, HZ1 - 0.5, 9, 0.8, 4.2, 4, 0, ['#1b1d20']); for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) K.cyl(13.7 + k * 0.95, 0.19 + r * 1.3, HZ1 - 0.5, 0.34, 0.34, 0.5, 12, '#1b1d20');
    for (const sx of [-4.3, 4.3]) K.box(20 + sx, 0, HZ1 - 2.4, 0.1, 0.1, 5.3, '#6d747a', { metal: true });
    wallBoard(K, 20, 1.8, HZ1 - 2.4, 8.4, 3.4, (g, w, h) => rimDraw(g, w, h, 12), FACE.door, 1024); K.box(20, 1.78, HZ1 - 2.38, 8.6, 0.06, 3.5, '#222'); K.col.box(20, HZ1 - 2.4, 4.3, 0.1);
    K.box(14, 0, 24.4, 0.9, 0.9, 1.0, C.red, { solid: true }); K.cyl(14, 1.0, 24.4, 0.4, 0.4, 0.08, 16, '#9aa4ab', { metal: true }); K.box(24.5, 0, 24.5, 0.8, 0.7, 1.1, '#2f6fb0', { solid: true }); K.cyl(24.8, 0.9, 24.5, 0.34, 0.34, 0.06, 14, '#d0d4d8', { metal: true });
    K.sign(20, 5.4, HZ1 - 0.06, 7.4, 0.9, K.text('חישוקים וצמיגים', { bg: '#0a141d', frame: '#9aa4ad' }), FACE.door, [0.6, 0.7], 768);
    K.part('tires'); }
  // מחזיק ארגזי כלים לאורך מחיצת הקצה + חלון מערבי
  hoseReel(K, HX0 + 0.3, 3.4, 20); K.shelf(HX0 + 0.45, 14, 5, 0.6, 2.4, 4, Math.PI / 2); K.tires(HX0 + 1.2, 3.5, 5);

  if (hq) {
    // המטה: פסי אור כחולים על הרצפה לאורך קווי התאים, מצלמות בקרה, דגלי טורבו על העמודים, פס לד נוסף
    for (let i = 0; i <= 9; i++) K.box(-38 + 8.44 * i, 0.012, 10.5, 0.06, 20, 0.006, '#62C8F4', { glow: true });
    for (const [x, z] of [[-36, 2], [36, 2], [-36, 26], [36, 26], [0, 26]]) { K.box(x, 6.6, z, 0.3, 0.3, 0.25, '#2a2d30'); K.box(x, 6.56, z, 0.1, 0.1, 0.06, '#ff3a2a', { glow: true }); }
    for (const x of [-38 + 8.44 * 3, -38 + 8.44 * 6]) { K.box(x + 0.3, 3.6, 3.6, 0.04, 1.2, 1.6, C.turbo); K.box(x + 0.3, 3.6, 3.6, 0.045, 1.2, 0.4, C.yel); }
    for (const z of [8, 20]) K.lamp(-38 + 8.44 * 4.5, HH - 0.22, z, 0.2, 14, '#9fd3ff', 0, 10);
    K.sign(0, 7.4, HZ1 - 0.06, 14, 1.3, K.text('מטה צוות טורבו — האולם הראשי', { bg: '#0a141d', frame: C.turbo, fg: C.yel }), FACE.door, [0.8, 0.9], 1024);
  }
}

export function* build(K, opt = {}) {
  const HX0 = -38, HX1 = 38, HZ1 = 28, HH = 9.5;
  K.outside(25, -14, 160);
  yield* buildHall(K, false);

  // ===== מעבר הקישור = משרד מנהל העבודה (x 38..44, z 6..28): חלון זכוכית אל תא הצבע והאולם =====
  K.room(38, 6, 44, HZ1, 4.4, { wall: '#eceae4', floor: '#2b3a52', ceil: '#dcdcd8', doors: [{ side: 'left', a: 22.5, b: 24.1, h: 2.3 }, { side: 'left', a: 6.5, b: 20, h: 3.2 }, { side: 'right', a: 12.5, b: 14.5, h: 2.6 }] });
  K.wall(38.02, 6.5, 38.02, 20, 0, 1.0, '#e6e8ea', { both: true }); K.glassPane(38.04, 1.0, 13.25, 13.5, 2.2, Math.PI / 2); for (let z = 6.5; z <= 20; z += 3.4) K.box(38, 1.0, z, 0.1, 0.1, 2.2, C.steel, { metal: true });
  for (let k = 0; k < 9; k++) K.box(38.1, 1.4 + k * 0.2, 13.25, 0.02, 13.4, 0.1, '#e9e3d6');            // תריסי חלון
  desk(K, 41.2, 22.4, 2.2, 1.0, Math.PI / 2, C.wood, { screens: 2 }); chair(K, 42.4, 22.4, Math.PI / 2, '#2f5a8a'); K.person(42.5, 23.5, -1.57, '#e9e3d6');
  table(K, 41, 9.5, 1.2, 2.2, 0.95, '#caa56b', 0);                                                                  // שולחן שרטוט משופע
  K.box(41, 0.96, 9.5, 1.1, 2.1, 0.03, '#f1f1ee'); K.box(41, 0.98, 9.2, 0.6, 0.7, 0.01, '#9fd3ea');
  K.shelf(43.6, 26.2, 3.2, 0.5, 2.2, 5, -Math.PI / 2); for (let k = 0; k < 2; k++) K.box(43.7, 0, 16.6 + k * 0.7, 0.5, 0.6, 1.3, '#6b7a86', { solid: true });
  for (let k = 0; k < 6; k++) K.box(38.2, 1.3, 25.0 + k * 0.4, 0.05, 0.14, 0.3, k % 2 ? C.yel : C.white);          // מתלה לוחות שיבוץ
  K.sign(43.9, 1.2, 8.8, 0.9, 1.4, K.text('תורים\nתא 1–9', { bg: '#caa56b', fg: '#2a1a0a', fg2: '#4a2f12' }), FACE.left, [0.3, 0.4], 256);
  K.lamp(41, 4.3, 17, 1.6, 0.3, '#fff2d8', 8, 11); K.part('foreman');

  yield;
  // ===== בניין הקבלה (x 44..88, z 6..28): אטריום, קבלה ולקוחות, קפה, לוח עבודות, חדר אוכל, מלתחה =====
  K.room(44, 6, 76, HZ1, 5.8, { wall: '#eef0f1', floor: '#c7cbce', ceil: '#dcdcd8', doors: [
    { side: 'front', a: 58, b: 61.5, h: 2.7 }, { side: 'front', a: 46, b: 55, h: 3.9 }, { side: 'front', a: 64, b: 74, h: 3.9 },
    { side: 'left', a: 12.5, b: 14.5, h: 2.6 }, { side: 'right', a: 11, b: 13, h: 2.4 }, { side: 'right', a: 22, b: 24, h: 2.4 }] });
  // חזית זכוכית: אדני חלון + זכוכית + עמודי חלון, ודלת זכוכית כפולה
  for (const [a, b] of [[46, 55], [64, 74]]) { K.wall(a, 6.03, b, 6.03, 0, 0.9, '#9aa4ab', { both: true }); K.glassPane((a + b) / 2, 0.9, 6.05, b - a, 3.0, 0); for (let x = a; x <= b + 0.1; x += 3) K.box(x, 0.9, 6.06, 0.08, 0.06, 3.0, C.steel, { metal: true }); K.box((a + b) / 2, 3.9, 6.06, b - a, 0.06, 0.1, C.steel, { metal: true }); }
  K.glassPane(59.75, 0, 6.05, 3.5, 2.7, 0); K.box(59.75, 2.7, 6.07, 3.7, 0.1, 0.1, C.steel, { metal: true });
  K.sign(59.75, 4.1, 6.15, 8.0, 1.0, K.text('מוסך טורבו — המתחם', { bg: '#0a141d', frame: C.turbo, fg: C.yel }), FACE.back, [0.7, 0.8], 768);
  K.lamp(58, 5.55, 17, 3.2, 0.3, '#fff6df', 12, 18);
  // לוגו גדול ומקשים מאחורי הקבלה (קיר אחורי z=28)
  K.sign(55.5, 1.3, HZ1 - 0.06, 9, 3.2, (g, w, h) => {
    g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, h * 0.82, w, h * 0.18); g.fillStyle = C.yel; g.fillRect(0, h * 0.78, w, h * 0.04);
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.yel; g.font = `900 ${h * 0.46}px Arial`; g.fillText('טורבו', w / 2, h * 0.38); g.fillStyle = '#eaf2f8'; g.font = `700 ${h * 0.12}px Arial`; g.fillText('מוסך · שירות · חילוץ · צוות', w / 2, h * 0.66);
  }, FACE.door, [0.7, 0.8], 1024);
  // לוח מפתחות
  K.box(46.5, 0.8, HZ1 - 0.2, 3.2, 0.1, 1.5, '#5a3a22'); for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) K.box(45.1 + c * 0.3, 1.0 + r * 0.32, HZ1 - 0.3, 0.12, 0.04, 0.2, (r + c) % 3 ? '#c9ced2' : C.yel, { metal: true });
  // דלפק קבלה מעוגל: שלושה קטעים, קופה, שני מסכים, שלט
  { const dz = 17.8; counter(K, 54.8, dz, 4.6, 1.2, 0, '#14284a', '#e9e3d6', 1.05); counter(K, 58.6, dz - 0.9, 3.2, 1.2, 0.5, '#14284a', '#e9e3d6', 1.05); counter(K, 51.2, dz - 0.9, 3.2, 1.2, -0.5, '#14284a', '#e9e3d6', 1.05);
    K.box(54.8, 1.12, dz + 0.5, 0.5, 0.4, 0.2, '#30343a'); K.box(54.8, 1.32, dz + 0.4, 0.44, 0.02, 0.2, '#62C8F4', { glow: true }); K.box(53.6, 1.12, dz + 0.4, 0.5, 0.08, 0.36, '#1d1f22'); K.box(53.6, 1.15, dz + 0.4, 0.46, 0.01, 0.3, '#9fd3ea', { glow: true });
    K.sign(54.8, 1.15, dz - 0.62, 3.2, 0.5, K.text('קבלה — מוסך טורבו', { bg: '#0a141d', frame: C.yel }), FACE.door, [0.6, 0.7], 512);
    K.person(53.4, dz + 1.2, Math.PI, C.yel); K.person(56.2, dz + 1.2, Math.PI, C.turbo); K.part('reception'); }
  // קיר לוח עבודות גדול (פונה אל הלקוחות): כרטיסי הרכבים בתור — דגם, מס' רכב, עבודה, תא
  K.sign(70.6, 1.0, HZ1 - 0.06, 7.6, 3.4, (g, w, h) => {
    g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.fillStyle = C.turbo; g.fillRect(0, 0, w, h * 0.13); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `900 ${h * 0.09}px Arial`; g.fillText('לוח עבודות — הרכבים בתור', w / 2, h * 0.065);
    const jobs = [['מיני ירוק', '48-221-07', 'תיקון', 1, 70], ['סדאן כחול', '12-908-55', 'שירות', 2, 45], ['ג׳יפ כחול', '73-114-90', 'קבלת גרור', 3, 20], ['ספורט שחור', '90-007-12', 'מנוע וגיר', 4, 60], ['סדאן כסוף', '35-662-18', 'אבחון', 5, 55], ['יוקרה לבן', '21-410-03', 'ליטוש', 6, 80], ['ג׳יפ כסוף', '64-531-72', 'צמיגים', 7, 35], ['שביט אדום', '08-880-44', 'מבחן כוח', 8, 65], ['סדאן אפור', '57-309-61', 'צבע', 9, 50], ['טנדר צהוב', '29-743-30', 'בתור', 0, 0]];
    jobs.forEach(([car, pl, job, bay, pr], i) => { const y = h * (0.17 + i * 0.083); g.fillStyle = i % 2 ? '#0f2230' : '#122a3b'; g.fillRect(w * 0.02, y, w * 0.96, h * 0.075); g.fillStyle = '#eaf2f8'; g.font = `700 ${h * 0.045}px Arial`; g.fillText(car, w * 0.84, y + h * 0.04); g.fillStyle = '#9fd3ea'; g.fillText(pl, w * 0.66, y + h * 0.04); g.fillStyle = C.yel; g.fillText(job, w * 0.48, y + h * 0.04); g.fillStyle = '#fff'; g.fillText(bay ? `תא ${bay}` : '—', w * 0.31, y + h * 0.04); if (pr) { g.fillStyle = '#183a55'; g.fillRect(w * 0.06, y + h * 0.02, w * 0.2, h * 0.035); g.fillStyle = bay === 9 ? '#2fe08a' : C.yel; g.fillRect(w * 0.06, y + h * 0.02, w * 0.2 * pr / 100, h * 0.035); } });
  }, FACE.door, [0.6, 0.7], 1024);
  K.box(70.6, 0.95, HZ1 - 0.04, 7.8, 0.06, 0.08, '#222'); K.box(70.6, 4.35, HZ1 - 0.04, 7.8, 0.06, 0.08, '#222'); K.part('jobsboard');
  // פינת המתנה: שתי ספות, שולחן, שטיח, ספסל, מגזינים, ארבעה לקוחות (אחד ילד)
  sofa(K, 49.5, 24.4, 3.0, Math.PI, '#2f5a8a'); sofa(K, 46.2, 20.4, 2.8, Math.PI / 2, '#5a6c80'); sofa(K, 49.4, 17.2, 2.4, 0, '#5a6c80');
  K.box(49.2, 0.004, 21.2, 4.4, 4.2, 0.008, '#243a58'); table(K, 49.2, 21.2, 1.5, 0.9, 0.42, '#6b4a2e'); K.box(49.1, 0.43, 21.1, 0.3, 0.2, 0.03, '#f2f2ee'); K.box(49.5, 0.43, 21.3, 0.25, 0.18, 0.03, '#c8312b');
  K.person(48.6, 23.7, Math.PI, '#5d7486'); K.person(50.4, 23.7, Math.PI, '#7a5a3a'); K.person(47.5, 20.4, -1.57, '#3a5f8f'); K.person(47.7, 21.4, -1.57, '#c9a24a');
  { const kid = K.person(47.6, 19.8, -1.57, '#e6a23c'); kid.group.scale.setScalar(0.68); }
  K.sign(44.1, 2.4, 20.4, 3.6, 0.7, K.text('לקוחות ממתינים — קפה בשמחה', { bg: '#0a141d', frame: C.yel }), FACE.right, [0.6, 0.7], 512);
  // מכונת קפה על דלפק, מתקן מים, מכונת חטיפים, שני עציצים, רכב תצוגה כחול על במה, שעון
  counter(K, 72.0, 9.0, 1.6, 0.8, 1.5708, '#14284a', '#e9e3d6', 0.9); K.box(72.2, 0.95, 9.0, 0.5, 0.6, 0.7, '#30343a', { solid: true }); K.box(72.0, 1.4, 8.8, 0.04, 0.06, 0.08, '#c8312b', { glow: true }); K.cyl(72.2, 0.96, 9.4, 0.05, 0.05, 0.1, 8, '#f2f2ee');
  for (let k = 0; k < 4; k++) K.cyl(72.2 + (k % 2) * 0.12, 0.96, 8.5 + (k >> 1) * 0.12, 0.04, 0.035, 0.09, 8, ['#f2f2ee', C.turbo, C.yel, '#c8312b'][k]);
  K.box(72.2, 0, 11.0, 0.45, 0.45, 1.0, '#c9d7dc', { solid: true }); K.box(72.2, 1.0, 11.0, 0.3, 0.3, 0.3, '#2f7fe0', { glow: true }); K.box(72.0, 0, 7.2, 0.8, 0.9, 1.7, '#c8312b', { solid: true }); K.box(71.6, 0.8, 7.2, 0.02, 0.6, 0.8, '#ffe8c0', { glow: true });
  plant(K, 45.6, 7.6, 1.2); plant(K, 73.4, 7.6, 1.3); plant(K, 61, 26.8, 1.1); clock(K, 66, 3.6, HZ1 - 0.1, 'z-');
  K.box(65.5, 0, 14.0, 4.6, 3.0, 0.14, '#2b3036'); K.car(65.5, 14.0, 3.5, '#2f7fe0', { sport: true, y: 0.14 }); K.col.box(65.5, 14, 2.4, 1.1);
  K.sign(65.5, 0.2, 11.7, 1.8, 0.5, K.text('השביט — הצי של טורבו', { bg: '#0a141d', frame: C.turbo }), FACE.door, [0.6, 0.7], 256);
  K.part('waiting');

  yield;
  // — חדר אוכל לצוות (x 76..88, z 6..20; דלת בקיר המערבי של האגף)
  K.room(76, 6, 88, 20, 3.8, { wall: '#eceae4', floor: '#d8d2c4', ceil: '#dcdcd8', doors: [{ side: 'left', a: 11, b: 13, h: 2.4 }, { side: 'back', a: 80, b: 82, h: 2.3 }] });
  K.wall(76, 6.0, 76, 20.0, 0, 0.01, '#eceae4', { solid: false });
  for (let t = 0; t < 2; t++) { const z = 10.5 + t * 3.6; table(K, 82, z, 4.6, 1.0, 0.76, '#d9c59a'); for (let k = 0; k < 4; k++) { chair(K, 80.4 + k * 1.1, z - 0.8, 0, '#2f5a8a'); chair(K, 80.4 + k * 1.1, z + 0.8, Math.PI, '#2f5a8a'); } K.box(82, 0.76, z, 0.4, 0.3, 0.2, '#f2f2ee'); }
  K.person(80.4, 9.7, 0, '#2d5f8a'); K.person(81.5, 11.3, Math.PI, '#3f5a78'); K.person(83.7, 13.1, 0, '#2d5f8a');
  counter(K, 87.2, 10, 0.7, 6.4, 0, '#e8e4dc', '#4a4f55'); counter(K, 87.2, 16.6, 0.7, 6.4, 0, '#e8e4dc', '#4a4f55');
  K.box(87.5, 0.95, 9.0, 0.5, 0.6, 0.12, '#d0d4d8', { metal: true }); K.box(87.5, 0.95, 12.4, 0.5, 0.45, 0.28, '#30343a'); K.box(87.5, 1.25, 12.4, 0.4, 0.3, 0.2, '#9fd3ea', { glow: true }); K.box(87.3, 0, 19.0, 0.8, 0.8, 1.9, '#e8ebee', { solid: true }); K.box(87.3, 0, 6.6, 0.8, 0.8, 1.9, '#e8ebee', { solid: true });
  K.box(87.9, 1.4, 12.0, 0.05, 11, 1.1, '#d8d4cc'); clock(K, 83, 3.2, 6.1, 'z+'); noticeBoard(K, 76.1, 1.3, 16, 2.4, 1.2, 'תפריט היום\nשניצל · אורז · סלט · תה', FACE.right);
  K.lamp(82, 3.74, 13, 1.8, 0.3, '#fff2d8', 8, 12); K.part('canteen');
  yield;
  // — מלתחה ושירותים (x 76..88, z 20..28)
  K.room(76, 20, 88, HZ1, 3.6, { wall: '#e9eef0', floor: '#bfc8cc', ceil: '#dcdcd8', doors: [{ side: 'front', a: 80, b: 82, h: 2.3 }, { side: 'left', a: 22, b: 24, h: 2.3 }] });
  lockerRow(K, 77.2, 27.55, 87.4, 27.55, 14, '#4a5058', 'z-'); K.box(81.2, 0, 25.2, 5.5, 0.45, 0.45, '#8a6a46', { solid: true }); K.box(81.2, 0.45, 25.2, 5.6, 0.5, 0.05, '#caa56b');
  showerStall(K, 86.6, 21.6, 0); showerStall(K, 84.6, 21.6, 0); basin(K, 77.5, 21.0, 0); basin(K, 78.8, 21.0, 0); K.part('lockers');

  return {
    title: 'המתחם של טורבו',
    bounds: [HX0, 0, 88, HZ1],
    spawn: { x: 0, z: 2.6, yaw: Math.PI },
    actions: [
      { id: 'reception', x: 54.8, z: 19.4, r: 2.4, text: 'דלפק הקבלה — אפליקציית המוסך', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
      { id: 'paint', x: 33.8, z: 8.0, r: 2.6, text: 'תא הצבע — לבחור צבע', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
      { id: 'dyno', x: bx(7), z: 6.0, r: 2.6, text: 'מבחן כוח (דינמומטר)', run: () => 'הדינמומטר: הרכב על גלילים, המאוורר מקרר, והמסך מציג את עקומת ההספק. 375 כוחות סוס.' },
      { id: 'pit', x: bx(1), z: 6.2, r: 2.4, text: 'בור שירות', run: () => 'בור השירות: מכונאי מתחת לרכב, מדרגות ברזל ומעקה. עומק 1.5 מטר.' },
      { id: 'lift', x: bx(0), z: 6.2, r: 2.6, text: 'תא 1 — תיקון ושדרוגים', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
      { id: 'engine', x: bx(3), z: 6.2, r: 2.6, text: 'מנוף המנועים', run: () => 'מנוע V8 תלוי על המנוף. תיבת ההילוכים על העגלה. הריתוך בשולחן הצדדי.' },
      { id: 'parts', x: -16.4, z: 20.4, r: 2.4, text: 'מסירת חלקים', run: () => 'מחסן החלקים: שישה מדפים גבוהים A–F, ברקוד לכל חלק, ומלגזה שמביאה משטחים.' },
      { id: 'jobs', x: 70.6, z: 25.6, r: 3.2, text: 'לוח העבודות', run: () => 'לוח העבודות: כל הרכבים בתור, התא של כל אחד והתקדמות העבודה.' },
      { id: 'coffee', x: 70.9, z: 9.0, r: 1.6, text: 'מכונת קפה', run: () => 'קפה שחור חם. הלקוחות ממתינים בספות מול לוח העבודות.' },
      { id: 'foreman', x: 41.0, z: 21.0, r: 2.0, text: 'מנהל העבודה', run: () => 'מנהל העבודה: "כל תא עם עבודה פתוחה. אם חסר חלק — המחסן מאחור."' },
      { id: 'canteen', x: 82, z: 15.4, r: 2.2, text: 'חדר אוכל לצוות', run: () => 'חדר האוכל: ארוחת צוות בצהריים, תה חם וקפה בכל שעה.' },
      { id: 'exit2', x: 59.75, z: 7.4, r: 2.2, text: 'לצאת מהמתחם', run: ({ call }) => { const I = call('growth', 'interior'); if (I && I.exit) I.exit({ smooth: true }); return null; } },
    ],
  };
}
