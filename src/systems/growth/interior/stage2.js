// פנים שלב 2 — המוסך המורחב (שיפוץ והרחבה), לפי GHALL ו-GSVC של המשחק הקודם (074zz3_garage_hall.js, 074zz4_garage_service.js):
// · המוסך הישן משופץ: קירות לבנים, רצפת אפוקסי עם קווים צהובים, פסי לד; תא 1 עם מתקן הרמה (רכב עולה ויורד), תא 2 עם רכב בשירות,
//   וביתן "קבלה וקופה" בפינה הימנית הקדמית: דלפק, קופה, מסך, כיסאות המתנה, מכונת קפה ולוח מחירים.
// · מעבר מקורה (4 מ') אל האולם החדש ממזרח: 3 תאים תחת גג שקוף — 1 תיקון ושדרוגים (מתקן + רכב מורם), 2 שירות (רכב עם מכסה פתוח,
//   מכונאי), 3 קבלת רכב גרור (סימון חיבור, שרשרת וקונוסים); המספרים והשמות צבועים על הרצפה; עמודים בפינות הקדמיות; תעלת ניקוז.
// · שלושה חדרים מאחור עם דלתות גלילה פתוחות: מחסן חלקים (מדפים צפופים, דלפק חלקים), תא צבע (קירות לבנים, רכב צהוב, אור ירוק,
//   צבע מרסס בחליפה לבנה, ארובות), חישוקים וצמיגים (מתלי צמיגים, מכונת פירוק צמיגים, מאזנת).
// · יוני ושני מכונאים עובדים. המוזיאון (שלב 4+): בתא 1 הטנדר הכחול של סבא בתצוגה עם חבל, ולוחית "כאן נולד צוות טורבו".
// הצירים: x לאורך החזית — באותו כיוון כמו u של מסגרת החוץ (frames.js; כשהחזית צפונה: מזרחה). שימו לב: כשעומדים בפנים ומסתכלים פנימה, x חיובי בצד שמאל; מרכז הקיר לרחוב של המוסך הישן = 0, z פנימה. המוסך הישן: x ‎-10.8..10.8, z 0.25..17.6. האולם: x 13.6..28.6, z 0.6..18.4.
import { FACE } from './kit.js';
import * as Q from './props23.js';

const HP = Math.PI / 2;

export function* build(K, opt = {}) {
  const museum = !!opt.museum;
  yield;
  K.outside(9, -10, 140);
  yield;
  // ===== המוסך הישן, משופץ: אפוקסי, חיפוי אריחים כחול, תקרת פח גלי עם קורות פלדה, תעלת אוויר וצנרת =====
  const X0 = -10.8, X1 = 10.8, Z0 = 0.25, Z1 = 17.6, H = 6.2, RX0 = 7.4, RZ1 = 4.6;
  yield;
  K.room(X0, Z0, X1, Z1, H, {
    wall: '#eceff0', floor: false, ceil: '#c3cacd', ceilMat: 'rib',
    doors: [{ side: 'front', a: -7.4, b: -2.2, h: 4.4 }, { side: 'front', a: 2.2, b: 7.4, h: 4.4 }, { side: 'front', a: 7.7, b: 9.3, h: 2.3 }, { side: 'right', a: 5, b: 9, h: 3.2 }],
  });
  const GR = '#a3acb1', BY = '#4d6579', fl = (a, b, c, d, col, mat) => K.flat(a, b, c, d, 0, col, true, { mat });
  fl(X0, Z0, -7.3, Z1, GR, 'epoxy'); fl(-7.3, Z0, -2.3, Z1, BY, 'epoxy'); fl(-2.3, Z0, 2.3, Z1, GR, 'epoxy'); fl(2.3, Z0, 7.3, Z1, BY, 'epoxy'); fl(7.3, RZ1, X1, Z1, GR, 'epoxy'); fl(7.3, Z0, X1, RZ1, '#d9d3c6', 'tile');
  yield;
  { const c = '#2b6391', cap = '#F5B700';
    Q.dado(K, 'left', X0, Z0, Z1, 1.2, c, 'tile', cap); Q.dado(K, 'back', Z1, X0, X1, 1.2, c, 'tile', cap); Q.dado(K, 'right', X1, Z0, Z1, 1.2, c, 'tile', cap, [[5, 9]]); Q.dado(K, 'front', Z0, X0, X1, 1.2, c, 'tile', cap, [[-7.4, -2.2], [2.2, 7.4], [7.7, 9.3]]); }
  yield;
  for (const xc of [-4.8, 4.8]) { // מסגרות השערים ותוף הדלת הנגללת
    K.box(xc, 4.42, Z0 + 0.24, 5.3, 0.4, 0.42, '#9aa3a9', { mat: 'rib', bottom: true }); K.box(xc, 4.36, Z0 + 0.12, 5.2, 0.05, 0.1, '#23262a', { mat: 'rubber' });
    yield;
    for (const s of [-1, 1]) { K.box(xc + s * 2.65, 0, Z0 + 0.12, 0.12, 0.2, 4.45, '#F5B700', { mat: 'carpaint' }); for (let k = 0; k < 4; k++) K.box(xc + s * 2.65, 0.15 + k * 0.32, Z0 + 0.12, 0.125, 0.205, 0.15, '#1d1f22', { mat: 'paint', noAO: true }); }
  }
  yield;
  K.glassPane(8.5, 0, Z0 + 0.05, 1.6, 2.3, 0);
  yield;
  for (const z of [4.75, 8.25, 11.75, 15.25]) Q.ibeam(K, X0, z, X1, z, H - 0.4);
  yield;
  for (const x of [-4.8, 4.8]) for (const z of [3, 6.5, 10, 13.5, 16.4]) { const l = z > 16 ? 1.5 : 2.4; K.lamp(x, H - 0.75, z, 0.3, l, '#f6fbff', z < 16 ? 9 : 0, 12); for (const s of [-1, 1]) K.beam(x, H - 0.7, z + s * l * 0.4, x, H, z + s * l * 0.4, 0.02, '#5f676d', { mat: 'metal' }); }
  Q.duct(K, 0, Z0 + 0.3, 0, Z1 - 0.2, H - 0.75, 0.27); for (const x of [-8.4, 8.4]) Q.pipe(K, [[x, H - 0.5, Z0], [x, H - 0.5, Z1]], 0.07, '#b3261e', 'carpaint');
  Q.pipe(K, [[X0 + 0.08, 3.4, Z0], [X0 + 0.08, 3.4, Z1]], 0.06, '#2f6fb0', 'carpaint'); Q.pipe(K, [[X0 + 0.08, H, 7], [X0 + 0.08, 1.3, 7]], 0.05, '#b5793a', 'chrome');
  yield;
  for (const xc of [-4.8, 4.8]) { K.box(xc - 2.5, 0.004, 8.6, 0.1, 16, 0.006, '#e8c020', { mat: 'paint', noAO: true }); K.box(xc + 2.5, 0.004, 8.6, 0.1, 16, 0.006, '#e8c020', { mat: 'paint', noAO: true }); K.stain(xc + 0.4, 6.2, 1.0, 0.35); K.stain(xc - 0.9, 3.4, 0.6, 0.3); }
  yield;
  K.sign(0, 3.3, Z1 - 0.05, 6.4, 1.2, K.text('צוות טורבו · מוסך ושירות', { bg: '#0a141d', frame: '#62C8F4' }), FACE.door, [0.7, 0.8], 1024);
  yield;
  K.box(0, 3.15, Z1 - 0.04, 6.6, 0.04, 0.08, '#62C8F4', { glow: true }); K.box(0, 4.55, Z1 - 0.04, 6.6, 0.04, 0.08, '#62C8F4', { glow: true });
  yield;
  // תא 1 (המוסך הישן): מתקן הרמה עם רכב, או במוזיאון — הטנדר הכחול בתצוגה
  if (museum) {
    K.car(-4.8, 8, 0, '#2f6fb0', { kind: 'pickup', old: true });
    yield;
    for (const [dx, dz] of [[-1.7, -3.2], [1.7, -3.2], [-1.7, 3.2], [1.7, 3.2]]) { K.cyl(-4.8 + dx, 0, 8 + dz, 0.05, 0.05, 0.95, 8, '#d9a55a', { mat: 'gold' }); K.cyl(-4.8 + dx, 0, 8 + dz, 0.17, 0.15, 0.04, 12, '#d9a55a', { mat: 'gold' }); }
    K.box(-4.8, 0.82, 4.8, 3.4, 0.04, 0.04, '#8a1c1c', { mat: 'fabric' }); K.box(-4.8, 0.82, 11.2, 3.4, 0.04, 0.04, '#8a1c1c', { mat: 'fabric' });
    K.box(-3.1, 0.82, 8, 0.04, 6.4, 0.04, '#8a1c1c', { mat: 'fabric' }); K.box(-6.5, 0.82, 8, 0.04, 6.4, 0.04, '#8a1c1c', { mat: 'fabric' });
    K.sign(-4.8, 0.9, 4.6, 1.6, 0.8, K.text('הטנדר של סבא\nכאן נולד צוות טורבו', { bg: '#5a3a22', fg: '#f3d48a', frame: '#d9a55a' }), FACE.door, [0.5, 0.6], 512);
    K.part('museum');
  } else { K.lift(-4.8, 8, 0, '#c8312b', 1.6, 26); Q.trolley(K, -7.8, 9.4, -HP); }
  yield;
  // תא 2: רכב מפורק על מגבהים — בלי גלגלים, מכסה פתוח, הדלת והכנף על הקיר; המנוע יוצא במנוף, ומנוע שני על סטנד
  Q.strippedCar(K, 4.8, 13.6, 0, '#2f7fd1', { type: 'sedan', door: -1 });
  Q.hoist(K, 1.0, 11.9, -HP); Q.engineStand(K, 0.4, 14.6, 0, '#e0a020');
  Q.bodyPanels(K, 0.9, 1.35, Z1, 0, '#2f7fd1'); Q.exhausts(K, 4.6, 1.3, Z1, 0);
  yield;
  K.mechanic(3.2, 11.2, -0.7, '#2d5f8a'); Q.trolley(K, 6.75, 11.6, HP, '#28609a');
  yield;
  { const f = Q.frame(K, 6.6, 16.6, 0); Q.tireLP(f, 0, 0, 0, 0.33, 0.22, null, 1); Q.tireLP(f, 0.03, 0.22, 0.02, 0.33, 0.22, null, 1); Q.tireLP(f, -0.02, 0.44, 0, 0.33, 0.22, null, 1); f.col(0.66, 0.66); }
  yield;
  K.toolWall(-4.8, 1.25, Z1 - 0.06, 6, 1.6, FACE.door); K.bench(-4.8, Z1 - 0.5, 4.2, 0);
  Q.fileCabinet(K, -7.6, Z1 - 0.35, 0, 3, '#b3261e');
  yield;
  // הקיר השמאלי (x נמוך): מדף חלקים, חביות עם ברזים, מדחס, גליל צינור, מתלה צמיגים
  Q.partsShelf(K, X0 + 0.38, 12.4, 5.4, 0.6, 2.4, 4, -HP, 1);
  Q.drumRack(K, X0 + 0.62, 8.2, -HP); Q.compressor(K, X0 + 0.5, 5.9, -HP); Q.hoseReel(K, X0, 2.7, 5.6, -HP); Q.tireRack(K, X0 + 0.42, 3.1, 2.7, -HP, 2);
  yield;
  K.sign(X0 + 0.05, 3.7, 8.2, 2.4, 0.5, K.text('שמנים ואוויר', { bg: '#0a141d', frame: '#F5B700' }), FACE.right, [0.5, 0.6], 256);
  yield;
  // הקיר הקדמי בין השערים: ארון חשמל ומטף
  Q.elecPanel(K, -0.8, Z0, Math.PI, 1.25, H); Q.extinguisher(K, 0.7, Z0, Math.PI, 1.3); Q.extinguisher(K, X1, 9.35, HP, 1.3);

  // ביתן הקבלה והקופה (פינה ימנית קדמית): דלפק עץ עם פס אור, קופה, מסך, מסוף אשראי, פעמון, לוח מחירים
  K.wall(RX0, Z0 + 2.6, RX0, RZ1, 0, 1.1, '#6b4a2e', { both: true, mat: 'planks' });
  yield;
  K.wall(RX0, RZ1, X1, RZ1, 0, 1.1, '#6b4a2e', { both: true, mat: 'planks' });
  yield;
  K.box(9.1, 1.1, RZ1, 3.5, 0.66, 0.06, '#eae6dc', { mat: 'marble', bottom: true, noAO: true }); K.box(RX0, 1.1, 3.65, 0.4, 1.9, 0.06, '#eae6dc', { mat: 'marble', bottom: true, noAO: true });
  yield;
  { const f = Q.frame(K, 9.1, RZ1, Math.PI);
    f.b(0, 0, -0.05, 3.4, 0.08, 0.12, '#23262a', 'metal', { ao: 1 }); f.b(0, 1.03, -0.06, 3.4, 0.03, 0.035, '#62C8F4', 'glow'); for (let i = 0; i < 17; i++) f.b(-1.6 + i * 0.2, 0.12, -0.03, 0.13, 0.04, 0.9, i % 2 ? '#8a5a32' : '#7a5230', 'wood');
    f.sign(0, 0.38, -0.062, 1.7, 0.42, K.text('טורבו · שירות', { bg: '#0a141d', frame: '#F5B700' }), [0.7, 0.8], 256);
    Q.monitor(f, 0.5, 1.16, 0.08, -1, 0.5); f.b(0.5, 1.16, 0.26, 0.36, 0.12, 0.02, '#2a2d31');
    f.b(-0.75, 1.16, 0.06, 0.4, 0.36, 0.13, '#30343a', 'carpaint'); f.b(-0.75, 1.29, 0.1, 0.36, 0.26, 0.03, '#d9dcde'); f.b(-0.75, 1.32, -0.06, 0.26, 0.05, 0.12, '#1a1d21'); f.b(-0.75, 1.34, -0.087, 0.2, 0.006, 0.07, '#6fe08c', 'glow'); // קופה
    f.b(-0.3, 1.16, -0.12, 0.1, 0.17, 0.04, '#23262a'); f.b(-0.3, 1.2, -0.09, 0.08, 0.06, 0.012, '#8fd0ee', 'glow'); f.l(0.05, 1.16, -0.14, [[0.05, 0], [0.05, 0.012], [0.045, 0.02], [0.02, 0.05], [0.001, 0.055]], 10, '#d9a55a', 'gold'); // מסוף, פעמון
    yield;
    for (let k = 0; k < 3; k++) f.b(1.05 + k * 0.16, 1.16, -0.1, 0.13, 0.08, 0.16 + (k % 2) * 0.03, ['#c8312b', '#28609a', '#e0a020'][k]); }
  yield;
  K.person(9.2, RZ1 - 0.9, Math.PI, '#F5B700');                              // עובד הקבלה (בגד צוות)
  yield;
  K.sign(8.5, 2.5, Z0 + 0.06, 2.6, 0.6, K.text('קבלה וקופה', { bg: '#0a141d', frame: '#F5B700' }), FACE.back, [0.6, 0.7], 512);
  yield;
  K.sign(X1 - 0.05, 1.5, 2.9, 2.0, 1.5, (g, w, h) => { // מחירון קריא
    g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#F5B700'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10); g.direction = 'rtl'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#F5B700'; g.font = `900 ${h * 0.14}px Arial`; g.fillText('מחירון', w / 2, h * 0.13);
    [['צביעה', '150 ₪'], ['החלפת שמן', '120 ₪'], ['תיקון', 'לפי הנזק'], ['מנוע ובלמים', 'באפליקציה']].forEach(([a, b], i) => { const y = h * (0.32 + i * 0.17); g.font = `700 ${h * 0.095}px Arial`; g.textAlign = 'right'; g.fillStyle = '#eaf2f8'; g.fillText(a, w * 0.93, y); g.textAlign = 'left'; g.fillStyle = '#62C8F4'; g.fillText(b, w * 0.07, y); g.fillStyle = '#24384a'; g.fillRect(w * 0.07, y + h * 0.075, w * 0.86, 2); });
  }, FACE.left, [0.6, 0.7], 512);
  Q.binders(Q.frame(K, X1 - 0.16, 0.95, HP), -0.4, 1.3, 0, 7); K.box(X1 - 0.16, 1.26, 0.95, 0.3, 1.1, 0.04, '#7a5230', { mat: 'wood' }); K.lamp(9.1, 3.3, 2.6, 1.6, 0.25, '#fff2d8', 9, 7); for (const s of [-0.6, 0.6]) K.beam(9.1 + s, 3.36, 2.6, 9.1 + s, H, 2.6, 0.02, '#5f676d', { mat: 'metal' });
  yield;
  K.col.box(9.1, RZ1 - 0.35, 1.7, 0.35);
  Q.plant(K, 7.9, 5.35, 0.95, 'snake', '#e6e8e8');
  yield;
  // מסך חי מעל המעבר: השעה במשחק והתור לתאים (K.screen — מתעדכן פעמיים בשנייה)
  K.box(X1 - 0.04, 3.4, 7, 0.07, 2.3, 1.3, '#1a1d21', { mat: 'paint' });
  yield;
  K.screen(X1 - 0.085, 3.46, 7, 2.2, 1.18, -Math.PI / 2, (g, w, h, t, tod) => {
    g.fillStyle = '#0a141d'; g.fillRect(0, 0, w, h);
    g.direction = 'rtl'; g.textAlign = 'right'; g.fillStyle = '#F5B700'; g.font = `900 ${h * 0.16}px Arial`; g.fillText('תור לתאים', w - 16, h * 0.2);
    const hh = Math.floor(tod), mm = Math.floor((tod - hh) * 60);
    g.textAlign = 'left'; g.fillStyle = '#62C8F4'; g.fillText(String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'), 16, h * 0.2);
    g.textAlign = 'right'; g.font = `700 ${h * 0.12}px Arial`;
    [['תא 1', 'שדרוג מנוע', '#6fd08c'], ['תא 2', 'שירות שוטף', '#F5B700'], ['תא 3', 'ממתין לגרר', '#9aa4ab']].forEach(([a, b, c], i) => { g.fillStyle = c; g.fillText(a + ' · ' + b, w - 16, h * (0.42 + i * 0.2)); });
  }, 2);
  yield;
  // פינת ההמתנה (הקיר הימני, אחרי המעבר): כיסאות, שולחן קפה, מכונת קפה, מתקן מים, לוח מודעות
  K.box(9.75, 0.004, 11.3, 1.9, 3.0, 0.012, '#35506b', { mat: 'carpet', noAO: true }); K.box(9.75, 0.004, 11.3, 2.05, 3.15, 0.008, '#d9a55a', { mat: 'carpet', noAO: true });
  Q.waitChairs(K, X1 - 0.36, 11.3, HP, 4); Q.waterCooler(K, X1 - 0.25, 9.8, HP);
  yield;
  { const f = Q.frame(K, 9.05, 11.3, HP); f.b(0, 0.36, 0, 1.1, 0.52, 0.05, '#b98a55', 'wood'); for (const a of [-1, 1]) for (const b of [-1, 1]) f.b(a * 0.48, 0, b * 0.2, 0.05, 0.05, 0.36, '#23262a', 'metal', { ao: 1 }); f.b(-0.2, 0.41, 0, 0.2, 0.28, 0.02, '#c8312b'); f.b(-0.16, 0.43, 0.02, 0.2, 0.28, 0.015, '#e9eef0'); f.b(0.25, 0.41, -0.05, 0.3, 0.2, 0.02, '#28609a'); f.col(1.1, 0.52); }
  yield;
  { const f = Q.cabinetRun(K, X1 - 0.31, 13.35, HP, 1.15, { door: '#28609a' }); Q.coffee(K, f, -0.2, 0.905, 0.02); f.b(0.4, 0.905, 0.05, 0.22, 0.2, 0.18, '#e0a020'); f.b(0.4, 1.085, 0.05, 0.2, 0.18, 0.02, '#f4f2ea'); }
  Q.notices(K, X1, 1.6, 11.3, 2.2, 1.05, HP, 'לוח מודעות', [['ברוכים הבאים', 'קפה ומים חינם', 'ללקוחות'], ['בטיחות', 'לא נכנסים', 'מתחת לרכב'], ['מבצע', 'בדיקת בלמים', 'חינם השבוע'], ['שעות', 'א׳–ה׳ 7–19', 'ו׳ 7–13']]);
  Q.plant(K, X1 - 0.35, 14.35, 1.1);
  yield;
  // המשרד (פינה ימנית אחורית): שולחן עם מחשב, כיסא, תיקיות, ארון תיקים, שעון
  K.box(9.0, 0.004, 16.3, 3.2, 2.4, 0.012, '#5a6b52', { mat: 'carpet', noAO: true });
  Q.officeDesk(K, 9.0, Z1 - 0.45, 0, 1.9); Q.chairPC(K, 9.05, 16.35, Math.PI - 0.3); Q.fileCabinet(K, X1 - 0.33, 15.4, HP, 4); Q.fileCabinet(K, X1 - 0.33, 15.92, HP, 4, '#6f7c86');
  yield;
  { const f = Q.frame(K, 9.0, Z1, 0); f.b(0, 1.75, -0.15, 1.7, 0.3, 0.04, '#7a5230', 'wood'); Q.binders(f, -0.75, 1.79, -0.16, 12); f.b(0.5, 1.79, -0.14, 0.3, 0.22, 0.2, '#c49a5a', 'card'); f.l(0.75, 1.79, -0.15, [[0.05, 0], [0.07, 0.1], [0.001, 0.1]], 8, '#e6e8e8'); }
  Q.clock(K, 7.35, 2.35, Z1, 0);
  yield;
  K.sign(9.0, 2.3, Z1 - 0.05, 1.5, 0.42, K.text('המשרד', { bg: '#0a141d', frame: '#62C8F4' }), FACE.door, [0.6, 0.7], 256);
  yield;
  K.part('reception'); K.part('office');

  // ===== המעבר המקורה אל האולם (x 10.8..13.6, z 5..9) =====
  K.room(X1, 5, 13.6, 9, 3.2, { wall: '#eceff0', floor: '#a3acb1', floorMat: 'epoxy', ceil: '#c3cacd', ceilMat: 'rib', both: true, outer: '#d0d4d8', doors: [{ side: 'left', a: 5, b: 9, h: 3.2 }, { side: 'right', a: 5, b: 9, h: 3.2 }] });
  yield;
  K.lamp(12.2, 3.15, 7, 0.25, 1.4, '#f6fbff', 0, 8);
  Q.dado(K, 'front', 5, X1, 13.6, 1.2, '#2b6391', 'tile', '#F5B700'); Q.dado(K, 'back', 9, X1, 13.6, 1.2, '#2b6391', 'tile', '#F5B700');
  yield;
  K.sign(12.2, 1.6, 8.96, 1.9, 0.7, K.text('אל תאי השירות\nתיקון · צבע · צמיגים', { bg: '#0a141d', frame: '#62C8F4' }), FACE.door, [0.6, 0.7], 256);

  // ===== האולם החדש (GHALL): 3 תאים תחת גג שקוף + 3 חדרים מאחור. רצפת בטון גלוי — מול האפוקסי של המוסך הישן =====
  const AX0 = 13.6, AX1 = 28.6, AZ0 = 0.6, AZB = 11.2, AZ1 = 18.4, RY = 4.6, RH = 4.4, bw = (AX1 - AX0) / 3;
  yield;
  K.flat(AX0, AZ0, AX1, AZB, 0, '#a3a49f', true);
  yield;
  { const lw = (x0, z0, x1, z1) => { K.wall(x0, z0, x1, z1, 0, 0.95, '#cdd2d4', { both: true, mat: 'block' }); const X = Math.abs(x1 - x0) > 0.1; K.box((x0 + x1) / 2, 0.95, (z0 + z1) / 2, X ? Math.abs(x1 - x0) : 0.16, X ? 0.16 : Math.abs(z1 - z0), 0.07, '#28609a', { mat: 'carpaint', noAO: true }); };
    lw(AX0, AZB, AX0, 9); lw(AX0, 5, AX0, AZ0); lw(AX1, AZ0, AX1, AZB); }
  yield;
  for (const x of [AX0 + 0.2, AX1 - 0.2]) { K.box(x, 0, AZ0 + 0.2, 0.26, 0.26, RY, '#7f8a92', { metal: true, solid: true }); K.box(x, 0, AZ0 + 0.2, 0.42, 0.42, 0.05, '#4a525a', { metal: true }); for (let k = 0; k < 4; k++) K.box(x, 0.2 + k * 0.3, AZ0 + 0.2, 0.275, 0.275, 0.15, k % 2 ? '#1d1f22' : '#F5B700', { mat: 'paint', noAO: true }); }
  Q.ibeam(K, AX0, AZ0 + 0.2, AX1, AZ0 + 0.2, RY, 0.36);
  yield;
  for (let i = 0; i <= 3; i++) Q.ibeam(K, AX0 + bw * i, AZ0, AX0 + bw * i, AZB, RY, 0.3);
  yield;
  for (let z = AZ0 + 2; z < AZB; z += 2.4) K.box((AX0 + AX1) / 2, RY + 0.3, z, AX1 - AX0, 0.08, 0.1, '#7f8a92', { metal: true });
  yield;
  for (let x = AX0 + 1.25; x < AX1; x += 1.25) K.box(x, RY + 0.4, (AZ0 + AZB) / 2, 0.05, AZB - AZ0, 0.05, '#dfe4e6', { mat: 'paint' });
  Q.sheet(K, [[[AX0, RY + 0.43, AZ0], [AX1, RY + 0.43, AZ0], [AX1, RY + 0.43, AZB], [AX0, RY + 0.43, AZB]]], '#cfe9f5', 0.26);
  yield;
  K.part('glassroof');
  yield;
  // תעלת ניקוז לאורך החזית, קווי התאים, המספרים והשמות על הרצפה (GHALL: BAYN)
  K.box((AX0 + AX1) / 2, 0.004, AZ0 + 0.25, AX1 - AX0 - 0.6, 0.3, 0.01, '#5f676d', { mat: 'rib', noAO: true });
  const BAYN = [['1', 'תיקון ושדרוגים'], ['2', 'שירות'], ['3', 'קבלת רכב גרור']];
  yield;
  for (let i = 0; i <= 3; i++) K.box(AX0 + bw * i, 0.006, (AZ0 + AZB) / 2, 0.14, AZB - AZ0 - 0.4, 0.008, '#f2c230', { mat: 'paint', noAO: true });
  BAYN.forEach(([n, t], i) => K.floorText(AX0 + bw * (i + 0.5), AZ0 + 1.6, 3.4, 1.7, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(242,194,48,.95)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(242,194,48,.95)';
    g.font = `900 ${h * 0.5}px Arial`; g.fillText(n, w / 2, h * 0.38); g.font = `700 ${h * 0.17}px Arial`; g.fillText(t, w / 2, h * 0.8);
  }, Math.PI));
  yield;
  for (let i = 0; i < 3; i++) K.lamp(AX0 + bw * (i + 0.5), RY - 0.12, (AZ0 + AZB) / 2, 0.25, 6, '#fff8e6', i === 1 ? 12 : 8, 12);
  yield;
  // תא 1: מתקן + רכב מורם (קדימה מהמעבר — כדי שהכניסה לאולם תהיה פנויה) ומכונאי · תא 2: רכב עם מכסה פתוח ויוני · תא 3: קבלת רכב גרור
  const b1 = AX0 + bw * 0.5 + 0.3, b2 = AX0 + bw * 1.5, b3 = AX0 + bw * 2.5, bz = (AZ0 + AZB) / 2 + 0.3, lz = 3.9;
  yield;
  K.lift(b1, lz, 0, '#f1f1ee', 1.6, 22); K.stain(b1, lz + 0.6, 0.9, 0.4); K.stain(b1 - 1.2, 8.8, 0.7, 0.35);
  yield;
  K.mechanic(b1 + 0.9, lz + 3.0, 2.6, '#2d5f8a'); Q.trolley(K, 14.15, 9.75, -HP); 
  yield;
  K.car(b2, bz, 0, '#f5b700', { hood: true, type: 'hatch' });
  yield;
  K.mechanic(b2, bz - 3.0, 0, '#3f5a78');
  Q.trolley(K, b2 + 1.75, bz - 2.2, HP); K.stain(b2 - 1.4, 3.0, 0.7, 0.4); K.stain(b2 + 0.3, 9.9, 0.9, 0.4);
  Q.drum(K, 19.1, 9.9, '#28609a', { pump: true, yaw: 0 });
  yield;
  for (const [dx, dz] of [[-1.6, -3.2], [1.6, -3.2], [-1.6, 2.6], [1.6, 2.6]]) Q.cone(K, b3 + dx, bz + dz);
  yield;
  K.box(b3, 0.004, bz + 2.0, 1.6, 0.6, 0.01, '#e0b020', { mat: 'paint', noAO: true }); K.floorText(b3, bz + 2.0, 1.5, 0.5, K.text('חיבור גרר', { bg: null, fg: '#151516', size: 40 }), Math.PI, 0.016);
  yield;
  { const f = Q.frame(K, b3, bz + 1.1, 0.35); for (let i = 0; i < 16; i++) f.b(Math.sin(i * 0.5) * 0.12, 0.012, -1.3 + i * 0.1, i % 2 ? 0.09 : 0.035, 0.12, 0.035, '#79828a', 'metal'); f.path([[0, 0.05, -1.35], [0, 0.05, -1.5], [0.12, 0.05, -1.6], [0.1, 0.05, -1.75], [-0.06, 0.05, -1.75]], 0.06, '#c8312b', 'carpaint'); } // שרשרת גרירה עם וו
  yield;
  { const f = Q.frame(K, b3 + 1.75, 7.2, HP); f.b(0, 0.12, 0, 0.7, 0.4, 0.42, '#c8312b', 'carpaint', { ao: 1 }); for (const s of [-1, 1]) { f.caster(s * 0.28, 0.14, 0.07); f.caster(s * 0.28, -0.14, 0.07); } f.b(-0.1, 0.36, -0.205, 0.3, 0.015, 0.12, '#1a1d21'); f.b(-0.1, 0.39, -0.215, 0.24, 0.006, 0.06, '#6fe08c', 'glow'); f.path([[0.3, 0.5, 0.16], [0.36, 0.95, 0.24], [-0.36, 0.95, 0.24], [-0.3, 0.5, 0.16]], 0.03, '#c9ced2', 'chrome'); for (const s of [-1, 1]) f.path([[0.1 * s, 0.54, 0], [0.2 * s, 0.66, -0.1], [0.3 * s, 0.4, -0.24], [0.16 * s, 0.05, -0.34], [0.3 * s, 0.03, -0.6]], 0.03, s > 0 ? '#c8312b' : '#1d1f22', 'rubber'); f.col(0.75, 0.45); } // מטען התנעה עם כבלים
  Q.floodlight(K, 24.3, 10.2, 0); K.bench(AX1 - 0.55, 3.4, 2.6, HP);
  yield;
  // על הקיר בין הדלתות: גליל צינור, מטף, ארון חשמל, לוח כלים
  Q.hoseReel(K, 18.35, 2.6, AZB, 0); Q.extinguisher(K, 18.95, AZB, 0, 1.0); Q.elecPanel(K, 23.35, AZB, 0, 1.2, RH); Q.extinguisher(K, 24.05, AZB, 0, 1.0);
  yield;
  K.part('bays3');

  // ===== שלושת החדרים מאחור (GHALL: ROOMS) =====
  const ROOMS = [['מחסן חלקים', '#c9a24a', '#a58d58', 'block'], ['תא צבע', '#3f8f5a', null], ['חישוקים וצמיגים', '#9aa4ad', '#6d7a84', 'block']];
  ROOMS.forEach(([name, c, dc, dm], i) => {
    const x0 = AX0 + bw * i, x1 = x0 + bw, xm = (x0 + x1) / 2;
    K.room(x0, AZB, x1, AZ1, RH, { wall: i === 1 ? '#c9d8df' : '#ece8df', wallMat: i === 1 ? 'tile' : 'block', floor: i === 1 ? '#98a7ae' : i ? '#8b8f90' : '#9c9689', floorMat: i === 1 ? 'epoxy' : 'concrete', ceil: i === 1 ? '#eef1f1' : '#c3cacd', ceilMat: i === 1 ? 'plaster' : 'rib', doors: [{ side: 'front', a: xm - 1.5, b: xm + 1.5, h: 2.9 }] });
    for (const [a, b, y] of [[x0, xm - 1.5, 0], [xm + 1.5, x1, 0], [xm - 1.5, xm + 1.5, 2.9]]) K.wall(b, AZB - 0.01, a, AZB - 0.01, y, RH, '#e6e1d5', { solid: false, mat: 'block' }); // החזית לאולם
    if (dc) { Q.dado(K, 'left', x0, AZB, AZ1, 1.0, dc, dm, c); Q.dado(K, 'right', x1, AZB, AZ1, 1.0, dc, dm, c); Q.dado(K, 'back', AZ1, x0, x1, 1.0, dc, dm, c); }
    K.box(xm, 2.9, AZB - 0.14, 3.1, 0.26, 0.3, '#9aa3a9', { mat: 'rib', bottom: true });
    for (const s of [-1, 1]) K.box(xm + s * 1.57, 0, AZB - 0.06, 0.14, 0.2, 2.95, c, { mat: 'carpaint' });
    K.sign(xm, 3.3, AZB - 0.12, 3.6, 0.62, K.text(name, { bg: '#151516', fg: '#ffffff', frame: c }), FACE.door, [0.6, 0.7], 512);
    if (i !== 1) K.lamp(xm, RH - 0.03, (AZB + AZ1) / 2, 0.25, 3, '#fff6df', 9, 8);
  });
  yield;
  // מחסן חלקים: מדפים עם קרטונים מסומנים, מסננים, דיסקים ושמנים; דלפק עם מחשב; רצועות תלויות; סולם
  { const x0 = AX0, x1 = AX0 + bw, xm = (x0 + x1) / 2;
    Q.partsShelf(K, x0 + 0.36, 15.4, 5.4, 0.6, 3.2, 5, -HP, 0); Q.partsShelf(K, x1 - 0.36, 15.4, 5.4, 0.6, 3.2, 5, HP, 4); Q.partsShelf(K, xm, AZ1 - 0.36, 3.4, 0.6, 3.2, 5, 0, 7);
    Q.belts(K, x0, 2.3, 12.0, 1.3, -HP); Q.belts(K, x1, 2.3, 12.0, 1.3, HP);
    const f = Q.cabinetRun(K, xm, 14.95, 0, 2.1, { c: '#8a6238', door: '#9c7347', top: '#5a3a22', topMat: 'wood' });
    Q.monitor(f, 0.55, 0.905, 0.08, -1, 0.46); f.b(0.0, 0.905, -0.05, 0.36, 0.26, 0.03, '#f7f5ee'); f.b(0.0, 0.935, -0.05, 0.3, 0.2, 0.004, '#28609a'); Q.carton(f, -0.62, 0.905, 0.0, 0.42, 0.32, 0.26, 1); Q.carton(f, -0.6, 1.165, 0.02, 0.28, 0.24, 0.16, 5); f.l(0.28, 0.905, -0.14, [[0.05, 0], [0.05, 0.012], [0.02, 0.05], [0.001, 0.055]], 10, '#d9a55a', 'gold'); f.b(0.8, 0.905, -0.14, 0.09, 0.16, 0.05, '#c8312b', 'carpaint');
    f.sign(0, 0.3, -0.31, 1.3, 0.34, K.text('דלפק חלקים', { bg: '#0a141d', frame: '#c9a24a' }), [0.6, 0.7], 256);
    yield;
    { const g = Q.frame(K, x0 + 0.95, 17.2, 0); for (const s of [-1, 1]) g.r(s * 0.2, 0, -0.25, s * 0.17, 2.6, 0.55, 0.05, '#c9ced2', 'chrome'); for (let k = 0; k < 8; k++) g.r(-0.19, 0.3 + k * 0.29, -0.16 + k * 0.09, 0.19, 0.3 + k * 0.29, -0.16 + k * 0.09, 0.035, '#c9ced2', 'chrome'); }
    yield;
    { const g = Q.frame(K, x1 - 0.55, 11.75, 0); Q.carton(g, 0, 0, 0, 0.6, 0.5, 0.42, 0); Q.carton(g, 0.04, 0.42, 0.02, 0.5, 0.42, 0.34, 4); g.col(0.6, 0.5); } }
  yield;
  // תא הצבע: רכב ממוסך בנייר, צבע מרסס בחליפה לבנה, עמודי אור, קיר מסננים, רשתות יניקה, פחיות, אקדח צבע וניילון
  { const x0 = AX0 + bw, x1 = x0 + bw, xm = (x0 + x1) / 2;
    yield;
    K.car(xm, 15.1, 0, '#e0a020', { type: 'sedan', lod: 2 }); Q.maskCar(K, xm, 15.1, 0, 'sedan'); K.person(xm + 1.45, 13.4, -0.6, '#f1f1ee', false);
    yield;
    for (const s of [-1, 1]) K.box(xm + s * 1.35, 0.004, 14.9, 0.7, 5.4, 0.012, '#6a7278', { mat: 'rib', noAO: true });
    Q.filterWall(K, xm, 0.25, AZ1, 4.5, 3.3, 0, 4, 3);
    yield;
    for (const z of [12.9, 14.9, 16.9]) { Q.lightPillar(K, x0, z, -HP); Q.lightPillar(K, x1, z, HP); }
    yield;
    for (const s of [-1, 1]) for (const z of [13.2, 16.2]) K.lamp(xm + s * 1.1, RH - 0.03, z, 0.6, 2.4, '#f4fff8', 4, 7);
    Q.paintShelf(K, x0 + 0.52, 11.45, Math.PI, 0.86, 4);
    yield;
    { const f = Q.cabinetRun(K, x1 - 0.5, 11.55, Math.PI, 0.86, { door: '#aeb6bb', top: '#c9ced2', topMat: 'metal' }); ['#c8312b', '#1f5fd1', '#e0a020'].forEach((c, i) => f.l(-0.28 + i * 0.2, 0.905, 0.02, [[0.075, 0], [0.075, 0.16], [0.068, 0.16, c], [0.001, 0.15]], 10, '#c3c9cd', 'chrome')); f.b(0.32, 0.905, 0, 0.2, 0.24, 0.05, '#3a434b'); f.b(0.32, 0.92, -0.125, 0.12, 0.006, 0.03, '#6fe08c', 'glow'); }
    yield;
    { const f = Q.frame(K, x0, 12.0, -HP); f.b(0, 1.62, -0.04, 0.5, 0.05, 0.08, '#8d959b', 'metal'); Q.sprayGun(f, -0.12, 1.62, -0.12); Q.sprayGun(f, 0.12, 1.62, -0.12, '#c8312b'); }
    K.sign(x1 - 0.05, 1.45, 12.0, 0.95, 0.75, (g, w, h) => { g.fillStyle = '#f4f3ee'; g.fillRect(0, 0, w, h); ['#c8312b', '#e07a1f', '#e0a020', '#3f8f5a', '#2aa0b0', '#1f5fd1', '#23262a', '#8d959b', '#efefea', '#7a1f1f', '#14284a', '#d9c59a'].forEach((c, i) => { g.fillStyle = c; g.fillRect(w * 0.05 + (i % 4) * w * 0.23, h * 0.24 + Math.floor(i / 4) * h * 0.24, w * 0.2, h * 0.2); }); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1d2733'; g.font = `800 ${h * 0.15}px Arial`; g.fillText('גוונים', w / 2, h * 0.12); }, FACE.left, [0.6, 0.6], 256);
    const zN = AZB + 0.12, q = []; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const a = xm + s * (1.5 - k * 0.17), b = xm + s * (1.5 - (k + 1) * 0.17), za = zN + (k % 2) * 0.09, zb = zN + ((k + 1) % 2) * 0.09; q.push([[a, 0.03, za], [b, 0.03, zb], [b, 2.88, zb], [a, 2.88, za]]); } Q.sheet(K, q, '#eaf6fb', 0.42); K.box(xm, 2.86, zN + 0.05, 3.0, 0.05, 0.05, '#c9ced2', { mat: 'chrome' });
    K.part('paintbooth'); }
  yield;
  // חישוקים וצמיגים: מתלה צמיגים, מכונת החלפת צמיגים, מאזנת, חישוקי סגסוגת על הקיר, ערימות
  { const x0 = AX0 + bw * 2, x1 = x0 + bw, xm = (x0 + x1) / 2;
    Q.tireRack(K, x1 - 0.42, 15.6, 4.1, HP, 3); Q.tireChanger(K, x0 + 0.85, 13.5, -HP); Q.balancer(K, x0 + 0.75, 16.2, -HP);
    const f = Q.frame(K, xm - 0.2, AZ1, 0); f.b(0, 1.12, -0.02, 3.5, 0.04, 1.95, '#2b343b', 'peg'); for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) Q.alloy(f, -1.28 + k * 0.85, 1.6 + r * 0.92, -0.05, 0.37, [5, 10, 6, 7][(k + r) % 4], ['#d5dadd', '#d9b04a', '#3a4046', '#d5dadd'][(k + r * 2) % 4]);
    yield;
    { const g = Q.frame(K, xm - 0.6, 17.75, 0); for (let k = 0; k < 4; k++) Q.tireLP(g, (k % 2) * 0.03, k * 0.225, 0, 0.33, 0.22, null, 1); for (let k = 0; k < 3; k++) Q.tireLP(g, 0.8 - (k % 2) * 0.03, k * 0.225, 0.02, 0.35, 0.22, null, 1); g.col(1.5, 0.7, 0.4); }
    Q.hoseReel(K, x0, 2.7, 14.9, -HP, '#e0a020');
    K.part('tires'); }
  Q.flush(K);

  return {
    title: museum ? 'הסדנה של זאב — מוזיאון טורבו' : 'המוסך של טורבו',
    bounds: [X0, Z0, AX1, AZ1],
    spawn: { x: -4.8, z: 1.8, yaw: Math.PI },
    actions: [
      { id: 'reception', x: 9.1, z: RZ1 + 0.9, r: 1.8, text: 'קבלה וקופה — אפליקציית המוסך', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
      { id: 'parts', x: AX0 + bw * 0.5, z: AZB + 2.6, r: 1.8, text: 'מחסן החלקים', run: () => 'מחסן החלקים: רפידות, מסננים, רצועות ומצתים — הכול מסודר לפי מדפים. שדרוגים קונים באפליקציית המוסך.' },
      { id: 'paint', x: AX0 + bw * 1.5, z: AZB + 1.4, r: 1.8, text: 'תא הצבע — לבחור צבע', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
      { id: 'tires', x: AX0 + bw * 2.5, z: AZB + 1.6, r: 1.8, text: 'חישוקים וצמיגים', run: () => 'מכונת פירוק צמיגים ומאזנת. צמיגי כביש, צמיגי מירוץ, וחישוקים מבריקים לכל רכב.' },
      { id: 'yoni', x: b2, z: bz - 3.0, r: 1.6, text: 'לדבר עם יוני', run: () => 'יוני: "המוסך החדש מדהים! תא 3 מחכה לרכב הגרור הבא — ריבי כבר שלחה עבודה."' },
      { id: 'bench', x: -4.8, z: Z1 - 1.3, r: 1.8, text: 'שולחן העבודה — אפליקציית המוסך', run: ({ call }) => { call('ui', 'openPhone', 'garage'); return null; } },
    ],
  };
}
