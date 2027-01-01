// המטוסים של turbo-city — הסוגים (מידות) ובניית הרשת (סבב 4: הצורה נבנתה מחדש; המידות, השערים, הדלתות והגלגלים — כמו שהיו).
// המקור של המידות: המשחק הקודם (quarry/vehicles/planes.js — שם גם שאר הסוגים וההסברים). כאן תשעת הסוגים של השדה.
//
// buildPlane(id, { lod, map, breaks, winGeo }) → { position, normal, color (ליניארי), uv, det, index, tris, tyres, legs, props, anchors, info }
//   מערכת three: גלגל האף ב-(0,0,0), האף ל-‎-Z, ימין ל-‎+X, ‏y=0 בקרקע.
//   map — מי צובע: { fus(u, v), fin(left, s, h), sw(k), none() } → [uvx, uvy, r, g, b] (צבע שמוכפל בצבע הקודקוד).
//     u: אף→זנב 0..1 ; ‏v: היקף — 0 שדרה, 0.25 שמאל, 0.5 בטן, 0.75 ימין ; ‏sw: ‏0 מנוע, 1 זנב, 2 בסיס, 3 בטן.
//   det (vec4: x, y, סוג, פרמטר) — פרטים שהשיידר של הצי מצייר חדים בכל מרחק, בלי משולשים ובלי טקסטורה (fleet.js):
//     1 חלונות נוסעים: x ביחידות חלון, y במטרים, הפסיעה ‏· 2 דלת: x,y במטרים, הפרמטר — חצי רוחב וחצי גובה (doorParam)
//     3 זכוכית תא הטייס ‏· 4 כנף: x שבר המוטה, y שבר המיתר, המיתר במטרים (שלילי — מלמטה) ‏· 5 סנפיר: y שבר הגובה (אור לוגו)
//     6 מאוורר: x,y בעיגול היחידה ‏· 7 מתכת מבריקה ‏· 8 מעטפת מנוע: x לאורך, y היקף, האורך במטרים (תפרים וסגרים) ‏· 9 חרוט המאוורר: x לאורך, y היקף (ספירלה)
//     3: x,y בתוך השמשה (0..1), הפרמטר — רוחב/גובה (מסגרת מתכת ואטם); שלילי — בלי מסגרת ב-x=0 (חצי של שמשה אחת רצופה)
//   far — הדגם הפשוט מאוד (כ-450 משולשים, עם הגלגלים): המטוסים של חניון המטוסים מרחוק (airport/park_draw.js). אותו מיפוי ואותם צבעים
//   eng — פתחי המנועים { x, y, z, r } (כיסויים)
//     10 רישום (תעופה כללית): x,y במטרים מאמצע הכתובת, הפרמטר — גודל פיקסל של אות (שלילי — מטוס קל)
//   map.fus מקבל גם את גובה הנקודה (y): העטיפות הפרטיות (fleet_mesh.js: MAP_GA) צובעות לפי הגובה ולא לפי ההיקף
//   אורך הנורמל: 1 רגיל ‏· 2 — האף הנפתח של מטוס המטען הכבד ‏· 3 — הכבש שלו (מסתובבים בשיידר לפי aLiv — fleet.js; הציר ב-info.visor)
//   knots — ערכי v שחייבים קודקוד (קפלי הפריסה של האטלס — livery_q.js) ;
//   breaks — זוויות (v) שבהן הצבע מתחלף בחדות (למטוס בלי אטלס) ; winGeo — חלונות כמשטחים כהים (לחומר בלי השיידר של הצי).
// ההצללה האפויה (AO) — בצבע הקודקודים: מתחת לכנף, שורש הכנף והזנב, מעל המנועים, הבטן.
import * as THREE from 'three';

const TAU = Math.PI * 2, D2R = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (x) => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
const nrm = (v) => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const hex = (h) => [lin((h >> 16 & 255) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255)];

// L אורך, WS מוטה, fw/fh רוחב/גובה הפיוזלאז׳, wc/tc מיתר הכנף בשורש/בקצה, sw משיכת הקצה, zb תחתית הפיוזלאז׳, H גובה הזנב, wz שורש הכנף,
// dih דיהדרל, wt עובי הכנף [שורש, קצה], kink שבירת שפת הזרימה, eng/prop מיקום המנוע (שבר חצי המוטה), ed קוטר המעטפת, hs מוטת המייצב; fit — תיקון האורך/המוטה
const TYPES = {
  'AC-MW-01': { he: 'רחב-פיוזלז׳ דו-מנועי', mk: 'TD-789', fit: [1, 1], L: 62.81, WS: 60.12, fw: 5.77, fh: 5.97, wc: 9.6, tc: 1.9, sw: 14.5, nl: .085, tl: .22, zb: 1.95, H: 17.02, wz: 2.6, dih: 6, wt: [1.35, .28], kink: .34, rake: 2.9,
    winglet: 0, fin: [41, .175, .33, .1, .272], chev: true, eng: [.32], ed: 3.3, elen: 1.3, hs: .33, gear: { main: [[4.9, 2]], tire: [.68, .45] }, cd: [.22, .744], doors: [.109, .40, .64, .86], win: [.13, .88, 48, [[.37, .42], [.62, .66]]], liv: 'sunbeak',
    src: 'Boeing 787-9 במקום התלת-מנועי (הבעלים 16:46, סעיף 3 — ברירת מחדל שממתינה לאישור; אותו תפקיד, בלי מטוס נוסף): אורך 62.81 מ׳, מוטה 60.12, גובה 17.02, פיוזלז׳ 5.77 × 5.97; כנף משוכה 32° עם קצה כנף נטוי (בלי כנפון), שני מנועים גדולים מתחת לכנף, זנב רגיל, 4 דלתות לצד, חלונות גדולים. לא בטוח: מוטת המייצב (≈19.8), קוטר המעטפת של המנוע (3.3)' },
  'AC-NB-01': { he: 'צר־גוף', mk: 'TN-321', fit: [1, 1], L: 44.51, WS: 35.8, fw: 4, wc: 6.4, tc: 1.5, sw: 9, nl: .1, tl: .2, zb: 1.65, H: 11.76, wz: 2.1, dih: 6, wt: [.95, .22], kink: .34,
    winglet: 2.4, fin: [36, .152, .4, .03, .286], eng: [.34], ed: 2.6, elen: .92, chev: true, hs: .36, gear: { main: [[3.8, 1]], tire: [.58, .38] }, doors: [.1, .3, .63, .89], win: [.14, .87, 34, [[.28, .32], [.61, .65]]], liv: 'aurelia',
    src: 'A321neo: אורך 44.51 מ׳, מוטה 35.8, גובה 11.76; מנועים גדולים חדשים, כנפון סכין גבוה, גוף ארוך' },
  'AC-TP-01': { he: 'טורבו־פרופ ארוך', mk: 'TP-84', fit: [1, 1], L: 32.8, WS: 28.4, fw: 2.75, wc: 2.95, tc: 1.55, sw: .75, nl: .1, tl: .25, zb: 1.15, H: 8.35, high: true, dih: 1.6, wt: [.55, .24], kink: 0,
    winglet: 0, prop: [.31], pr: 2.05, pn: .74, ttail: true, fin: [36, .16, .62, .09, .3], hs: .3, gear: { main: [[4.4, 1]], tire: [.52, .32], nac: true }, doors: [.105, .87], win: [.16, .82, 26, [[.42, .47]]], liv: 'skyline',
    src: 'Dash 8-400: אורך 32.8 מ׳, מוטה 28.4, גובה 8.35; גוף ארוך ודק, גלגלים ראשיים גבוהים שיורדים מבתי המנועים, שישה להבים' },
  'AC-RJ-01': { he: 'סילון אזורי', mk: 'TR-95', fit: [1, 1], L: 41.5, WS: 35.12, fw: 3.01, fh: 3.35, wc: 5.4, tc: 1.15, sw: 8.2, nl: .1, tl: .24, zb: 1.35, H: 10.91, wz: 1.75, dih: 6.5, wt: [.6, .16], kink: .3, rake: 2.3,
    winglet: 0, eng: [.32], ed: 2.15, elen: 1.05, hs: .36, fin: [38, .165, .42, .07, .28], gear: { main: [[2.97, 1]], tire: [.5, .3] }, doors: [.09, .88], win: [.155, .85, 30, [[.44, .48]]], liv: 'aurelia',
    src: 'E195-E2: אורך 41.5 מ׳, מוטה 35.12, גובה 10.91, גוף 3.01 × 3.35 (בועה כפולה); אף ארוך ומחודד, גוף דק, כנף ארוכה וצרה עם קצה משוך, מנועים גדולים' },
  'AC-CG-01': { he: 'מטען רחב־גוף', mk: 'TF-77F', fit: [1, 1], L: 63.73, WS: 64.8, fw: 6.2, wc: 10.8, tc: 1.8, sw: 15.5, nl: .09, tl: .25, zb: 2.05, H: 18.6, wz: 2.75, dih: 6.5, wt: [1.4, .28], kink: .32, rake: 1.6, knife: true,
    winglet: 0, eng: [.305], ed: 3.95, elen: 1.05, hs: .33, fin: [40, .16, .34, .05, .285], cargo: true, gear: { main: [[5.5, 3]], tire: [.62, .42] }, cd: [.206, .72], doors: [.105], liv: 'crateway',
    src: '777F: אורך 63.73 מ׳, מוטה 64.8, גובה 18.6, גוף 6.2; שני מנועים ענקיים, שלושה סרנים בכל רגל, קצה זנב שטוח כמו להב, בלי חלונות נוסעים' },
  // r9-planes: ארבעת הגדלים שהיו במשחק הישן ולא בשדה. hump — הקומה העליונה [גובה, רוחב, תחילה, מלא, סוף מלא, סוף] ; main: [x, סרנים, הזזה לאורך]
  'AC-LG-01': { he: 'שתי קומות, ארבעה מנועים', mk: 'TW-748', fit: [1, 1], L: 70.7, WS: 67.4, fw: 6.5, fh: 6.5, wc: 12.2, tc: 2.1, sw: 18.8, nl: .075, tl: .22, zb: 2.45, H: 19.41, wz: 3.35, dih: 7, wt: [1.7, .32], kink: .36, rake: 2.6,
    winglet: 0, fin: [43, .165, .36, .055, .28], chev: true, eng: [.35, .62], ed: 3.1, elen: .88, hump: [1.38, .64, .3, 7.4, 23.5, 31.5], hs: .325, gear: { main: [[5.5, 2, -1.5], [1.9, 2, 1.7]], tire: [.62, .42] }, cd: [.195, .745], doors: [.115, .27, .43, .6, .745], win: [.09, .9, 62, [[.4, .455], [.6, .64]]], win2: [.12, .37], liv: 'mirage',
    src: 'quarry AC-LG-01 / 747-8: במשחק אורך 70.7 מ׳ ומוטה 67.4 (כמו במשחק הישן, ומה שנכנס בעמדה), גובה 19.41; קומה עליונה ארוכה, ארבעה מנועים גדולים עם שוליים משוננים, קצות כנף משוכים בלי כנפון' },
  'AC-HC-01': { he: 'מטען כבד', mk: 'TH-40F', fit: [0.9715, 1], L: 69.1, WS: 73.3, fw: 7.1, fh: 8.0, wc: 11.4, tc: 3.4, sw: 12.5, nl: .07, tl: .24, zb: 1.35, H: 21.08, high: true, wy: 8.55, wzb: .5, dih: -3.2, wt: [1.7, .4], kink: .3,
    winglet: 0, eng: [.31, .56], ed: 2.9, elen: .85, hang: 1.4, hs: .36, cargo: true, visor: true, gear: { main: [[3.35, 5]], tire: [.62, .42], sponson: [.95, 1.5, 2.3, 1.15, 1.06], ssw: 3 }, doors: [.14], liv: 'boxline',
    src: 'quarry AC-HC-01 / Antonov An-124-100: אורך 69.1 מ׳, מוטה 73.3, גובה 21.08; כנף עליונה עם שיפוע מטה, ארבעה מנועים, אף שנפתח למעלה, זנב רגיל' },
  'AC-QJ-01': { he: 'צר־גוף קטן', mk: 'TS-220', fit: [1, 1], L: 38.7, WS: 35.08, fw: 3.5, fh: 3.7, wc: 5.7, tc: 1.35, sw: 7.6, nl: .1, tl: .27, zb: 1.4, H: 11.5, wz: 1.85, dih: 5.5, wt: [.72, .18], kink: .33,
    winglet: 1.35, wbl: 1.5, wla: 34, eng: [.33], ed: 2.35, elen: 1.0, chev: true, hs: .36, fin: [37, .185, .36, .085, .272], gear: { main: [[3.35, 1]], tire: [.55, .34] }, doors: [.1, .88], win: [.155, .845, 34, [[.42, .46]]], liv: 'aurelia',
    src: 'r10-planes (המזהה מהמשחק הישן, הדגם חדש) / A220-300: אורך 38.7 מ׳, מוטה 35.1, גובה 11.5, גוף 3.5; אף שיורד, ארבע שמשות גדולות, חלונות גדולים, קצות כנף מתעקלים החוצה, שני מנועים גדולים' },
  'AC-TB-01': { he: 'טורבו־פרופ מטען', mk: 'TK-72F', fit: [1, 1], L: 27.17, WS: 27.05, fw: 2.86, wc: 2.6, tc: 1.65, sw: .5, nl: .12, tl: .28, zb: .95, H: 7.75, high: true, dih: 1.2, wt: [.5, .25], kink: 0,
    winglet: 0, prop: [.29], pr: 1.96, pn: .64, ttail: true, fin: [30, .19, .6, .11, .285], cargo: true, bigDoor: [.29, 1.5], hs: .3, gear: { main: [[2.05, 1]], tire: [.45, .3], sponson: true }, doors: [.87], win: null, liv: 'swiftpak',
    src: 'r10-planes (המזהה מהמשחק הישן, הדגם חדש) / ATR 72-600F: אורך 27.2 מ׳, מוטה 27.05, גובה 7.65; בלי חלונות נוסעים, דלת מטען ענקית מקדימה, כנף עליונה, זנב T' },
  // r10-planes: רחבי־הגוף החדשים
  'AC-XW-01': { he: 'רחב־גוף חדש', mk: 'TX-350', fit: [1, 1], L: 66.8, WS: 64.75, fw: 5.96, fh: 6.09, wc: 10.4, tc: 1.9, sw: 16.2, nl: .085, tl: .24, zb: 2.05, H: 17.05, wz: 2.75, dih: 6, wt: [1.4, .28], kink: .33,
    winglet: 3.5, wbl: 1.75, wla: 10, wsw: 1.15, mask: true, eng: [.325], ed: 3.65, elen: 1.12, hs: .34, fin: [40, .17, .36, .05, .275], gear: { main: [[5.2, 2]], tire: [.7, .46] }, cd: [.207, .73], doors: [.1, .33, .63, .818], win: [.125, .88, 54, [[.31, .35], [.61, .65]]], liv: 'coral',
    src: 'A350-900: אורך 66.8 מ׳, מוטה 64.75, גובה 17.05; מסכה שחורה סביב חלונות התא, קצות כנף מתעקלים למעלה ולאחור' },
  'AC-XG-01': { he: 'רחב־גוף ענק, כנף מתקפלת', mk: 'TW-777', fit: [1, 1], L: 70.9, WS: 64.85, fw: 6.2, wc: 11.6, tc: 2.55, sw: 16.6, nl: .09, tl: .25, zb: 2.55, H: 19.6, wz: 3.35, dih: 6.5, wt: [1.5, .34], kink: .33,
    winglet: 0, fold: 3.45, eng: [.315], ed: 4.55, elen: 1.02, chev: true, knife: true, hs: .345, fin: [41, .165, .35, .05, .283], gear: { main: [[5.6, 3]], tire: [.64, .44] }, cd: [.195, .728], doors: [.1, .29, .47, .64, .763], win: [.12, .885, 58, [[.27, .31], [.45, .49], [.64, .68]]], liv: 'mirage',
    src: '777-8: אורך 70.9 מ׳, מוטה 71.8 (64.85 כשהקצוות מקופלים), גובה 19.5; שני המנועים הגדולים ביותר, זנב להב, וקצות כנף שעומדים זקוף על הקרקע ונפרשים לפני ההמראה' },
  // r10-ga: תעופה כללית. ga — צבע פרטי בשיידר (fleet.js) ולא שורה באטלס. Lf — אורך הגוף (הזנב בולט ממנו אחורה) ; yn — מהאף לגלגל האף ;
  // wle/zg — שפת ההתקפה בשורש והגלגל הראשי, מהאף ; reng — מנועים על הגוף מאחור ; nprop — מדחף באף ; stab — המייצב [מיתר, מיתר בקצה, משיכה, מהאף, גובה]
  'AC-BJ-01': { he: 'סילון מנהלים', mk: 'TJ-350', ga: true, fit: [1, 1], L: 20.9, Lf: 19.9, WS: 19.6, fw: 2.25, fh: 2.3, wc: 4.0, tc: 1.25, sw: 5.0, nl: .1, tl: .26, zb: .95, H: 6.1, wz: 1.22, dih: 4, wt: [.44, .12], kink: .32,
    winglet: 1.15, wbl: .85, wla: 16, wsw: .9, reng: { at: .735, ed: 1.24, elen: 3.5, gap: .3, up: .36 }, ttail: true, stab: [1.75, .85, 1.15], hs: .33, fin: [42, .17, .57, .07, .262],
    gear: { main: [[1.35, 1]], tire: [.34, .2], r: .09, nx: .13, k: .6 }, doors: [], door1: .197, win: [.234, .58, 7, []], wp: 1.02, regAt: [12.82, .665, .04], liv: 'private',
    src: 'r10-ga (המזהה מהמשחק הישן, הדגם חדש) / סילון מנהלים בינוני בסדר הגודל של Challenger 350: אורך 20.9 מ׳, מוטה כ-20 עם הכנפונים, גובה 6.1, גוף 2.25; כנף נמוכה משוכה, שני מנועים על הגוף מאחור, זנב T, שבעה חלונות גדולים' },
  'AC-PR-01': { he: 'מטוס קל', mk: 'TA-12', ga: true, light: true, fit: [1, 1], L: 8.28, Lf: 7.8, WS: 11, fw: 1.12, fh: 1.42, box: 4.2, wc: 1.63, tc: 1.12, sw: .16, nl: .16, tl: .32, zb: .62, H: 2.72, high: true, wy: 2.1, dih: 1.7, wt: [.2, .12], kink: .48,
    yn: 1.15, wle: 2.0, zg: 2.85, winglet: 0, nprop: { r: .965, y: 1.27 }, strut: true, stab: [1.12, .78, .14, 6.95, 1.43], hs: .315, fin: [38, .165, .58, .13, .278],
    gear: { main: [[1.27, 1]], tire: [.21, .14], nr: .18, fixed: true }, doors: [], win: null, regAt: [5.15, .525, .032], liv: 'private',
    src: 'quarry AC-PR-01 / Cessna 172S: אורך 8.28 מ׳, מוטה 11, גובה 2.72, מדחף 1.93; כנף עליונה עם תומכות, חלון אחורי, גלגלים קבועים בכיסויים' },
};
/** המטוסים לתפאורה */
export const PLANE_PICK = [
  { id: 'AC-NB-01', liv: 'aurelia', he: 'צר־פיוזלז׳', role: 'ממריא ונוחת במסלול הקבוע; חונה בטרמינל' },
  { id: 'AC-MW-01', liv: 'sunbeak', he: 'רחב־פיוזלז׳', role: 'חונה בטרמינל; נחיתה פעם בכמה דקות' },
  { id: 'AC-TP-01', liv: 'skyline', he: 'טורבו־פרופ אזורי', role: 'טיסה נמוכה מעל המפרץ אל האי (מדחפים מסתובבים)' },
];

// ---------------------------------------------------------------- הצורה ----------------------------------------------------------------
// החרטום: a מטרים מהקצה → השדרה, הסנטר וחצי הרוחב (מטרים מציר הפיוזלאז׳), ותא הטייס: גובה הסף והקצה העליון (zs, zh), והשמשות —
// קטעים לאורך קו החתך האופקי מהאמצע אחורה (b בסף, t למעלה). N2 — צר (רדיוס 2, שמשה תלולה מעט); W3 — רחב (רדיוס 2.985, קו רציף).
const N2 = { R: 2, W: 2, x: [0, .1, .3, .7, 1.2, 1.6, 2.1, 2.7, 3.3, 4.2, 5.4, 7.2],
  top: [-.45, .0, .28, .57, .82, .98, 1.26, 1.59, 1.79, 1.93, 1.985, 2], bot: [-.45, -.9, -1.13, -1.36, -1.53, -1.63, -1.71, -1.81, -1.88, -1.95, -1.99, -2],
  hw: [0, .56, .91, 1.23, 1.48, 1.61, 1.7, 1.82, 1.9, 1.96, 1.99, 2],
  cab: { zs: 1.0, zh: 1.57, b: [[.04, 1.1], [1.17, 1.9], [1.97, 2.42]], t: [[.04, .86], [.93, 1.5], [1.57, 1.86]] } };
const W3 = { R: 2.985, W: 2.885, x: [0, .15, .5, 1, 1.7, 2.4, 3.2, 4, 4.9, 6.2, 7.8, 9.2],
  top: [-.6, .07, .52, .92, 1.34, 1.75, 2.18, 2.49, 2.71, 2.88, 2.965, 2.985], bot: [-.6, -1.22, -1.56, -1.87, -2.16, -2.38, -2.57, -2.71, -2.82, -2.92, -2.975, -2.985],
  hw: [0, .7, 1.16, 1.54, 1.9, 2.15, 2.34, 2.53, 2.67, 2.8, 2.87, 2.885],
  cab: { zs: 1.42, zh: 2.2, b: [[.04, 1.62], [1.71, 3.05]], t: [[.04, 1.28], [1.37, 2.35]] } };
// J7 — שתי קומות: אף מעוגל, והתא בקומה העליונה (הגובה כולל את hump). A4 — מטען כבד: אף קהה ותא גבוה. B1 — מטען קטן: חרטום קצר ושמשה גדולה
const J7 = { R: 3.25, W: 3.25, x: [0, .2, .6, 1.2, 2, 3, 4.2, 5.6, 7.2, 9.2, 11.5],
  top: [-1.0, -.12, .48, 1.08, 1.68, 2.24, 2.68, 2.98, 3.16, 3.23, 3.25], bot: [-1.0, -1.78, -2.22, -2.57, -2.83, -3.02, -3.13, -3.2, -3.235, -3.25, -3.25],
  hw: [0, .98, 1.6, 2.13, 2.55, 2.84, 3.04, 3.16, 3.22, 3.245, 3.25],
  cab: { zs: 2.85, zh: 3.62, b: [[.04, .86], [.93, 1.72], [1.79, 2.5]], t: [[.04, .7], [.77, 1.42], [1.49, 1.98]] } };
const A4 = { R: 4, W: 3.55, x: [0, .3, .9, 1.7, 2.7, 3.8, 5, 6.3, 8, 10.4, 13],
  top: [-1.5, -.45, .42, 1.2, 1.95, 2.62, 3.17, 3.56, 3.83, 3.97, 4], bot: [-1.5, -2.42, -3.02, -3.42, -3.68, -3.84, -3.93, -3.97, -3.99, -4, -4],
  hw: [0, 1.15, 1.88, 2.45, 2.87, 3.15, 3.34, 3.45, 3.52, 3.55, 3.55],
  cab: { zs: 2.33, zh: 3.0, b: [[.04, .92], [1, 1.86], [1.94, 2.62]], t: [[.04, .76], [.84, 1.52], [1.6, 2.1]] } };
const B1 = { R: 1.25, W: 1.175, x: [0, .12, .35, .7, 1.1, 1.55, 2.1, 2.7, 3.4],
  top: [-.42, -.1, .1, .26, .42, .78, 1.1, 1.22, 1.25], bot: [-.42, -.72, -.88, -1.02, -1.12, -1.18, -1.22, -1.245, -1.25],
  hw: [0, .42, .68, .89, 1.02, 1.1, 1.15, 1.17, 1.175],
  cab: { zs: .44, zh: .98, b: [[.03, .7], [.76, 1.5]], t: [[.03, .6], [.66, 1.24]] } };
// E1 — אזורי: ארוך ומחודד ; D1 — שלושה מנועים: מצח גבוה ושמשות גדולות ; T1 — טורבו־פרופ: חרטום צר ושמשה זקופה
const E1 = { R: 1.675, W: 1.505, x: [0, .15, .4, .9, 1.6, 2.3, 3, 3.8, 4.8, 6.2, 8],
  top: [-.55, -.27, -.06, .22, .5, .8, 1.2, 1.48, 1.6, 1.66, 1.675], bot: [-.55, -.77, -.92, -1.12, -1.3, -1.43, -1.53, -1.6, -1.645, -1.67, -1.675],
  hw: [0, .27, .48, .76, 1.02, 1.2, 1.32, 1.41, 1.47, 1.5, 1.505], cab: { zs: .76, zh: 1.3, b: [[.03, .9], [.96, 1.78]], t: [[.03, .68], [.74, 1.46]] } };
const D1 = { R: 3.01, W: 3.01, x: [0, .2, .6, 1.2, 2, 2.9, 3.8, 4.8, 6, 7.6, 9.6],
  top: [-.8, -.02, .5, 1.04, 1.52, 1.98, 2.46, 2.76, 2.92, 2.99, 3.01], bot: [-.8, -1.46, -1.87, -2.22, -2.52, -2.72, -2.84, -2.92, -2.97, -3, -3.01],
  hw: [0, .85, 1.4, 1.9, 2.3, 2.57, 2.74, 2.86, 2.95, 2.99, 3.01], cab: { zs: 1.55, zh: 2.42, b: [[.04, 1.02], [1.09, 1.92], [1.99, 2.74]], t: [[.04, .84], [.91, 1.58], [1.65, 2.18]] } };
const T1 = { R: 1.4, W: 1.4, x: [0, .12, .35, .8, 1.4, 1.95, 2.45, 3.1, 4, 5.2],
  top: [-.4, -.18, 0, .2, .4, .6, 1.02, 1.29, 1.38, 1.4], bot: [-.4, -.63, -.78, -.98, -1.15, -1.26, -1.33, -1.38, -1.395, -1.4],
  hw: [0, .28, .47, .72, .95, 1.1, 1.22, 1.33, 1.39, 1.4], cab: { zs: .56, zh: 1.1, b: [[.03, .68], [.74, 1.5]], t: [[.03, .56], [.62, 1.3]] } };
// X5 — רחב־גוף חדש: אף קצר ומעוגל, שש שמשות ברצף אחד ומסכה כהה ; S2 — צר־גוף קטן: אף שיורד, ארבע שמשות גבוהות
const X5 = { R: 3.045, W: 2.98, x: [0, .18, .55, 1.1, 1.8, 2.6, 3.5, 4.5, 5.7, 7.2, 9.4],
  top: [-.95, -.2, .3, .84, 1.4, 1.95, 2.42, 2.74, 2.94, 3.03, 3.045], bot: [-.95, -1.62, -2.0, -2.32, -2.57, -2.76, -2.89, -2.97, -3.02, -3.04, -3.045],
  hw: [0, .84, 1.38, 1.84, 2.22, 2.5, 2.7, 2.84, 2.93, 2.97, 2.98], cab: { zs: 1.32, zh: 2.12, b: [[.04, 1.06], [1.13, 2.04], [2.11, 2.98]], t: [[.04, .86], [.93, 1.66], [1.73, 2.28]] } };
const S2 = { R: 1.85, W: 1.75, x: [0, .12, .35, .8, 1.4, 2, 2.6, 3.3, 4.2, 5.6, 7.4],
  top: [-.82, -.46, -.18, .14, .48, .86, 1.3, 1.62, 1.78, 1.84, 1.85], bot: [-.82, -1.1, -1.26, -1.44, -1.58, -1.68, -1.75, -1.8, -1.83, -1.848, -1.85],
  hw: [0, .42, .7, 1.02, 1.28, 1.45, 1.57, 1.66, 1.72, 1.745, 1.75], cab: { zs: .74, zh: 1.44, b: [[.03, 1.0], [1.07, 1.98]], t: [[.03, .78], [.85, 1.58]] } };
// BZ — סילון מנהלים: אף מחודד ושמשה רחבה עוטפת ; LP — מטוס קל: כל הגוף בטבלה אחת (full) — חרוט, כיסוי מנוע, תא עם שמשה, וזנב שיורד מאחורי החלון האחורי
const BZ = { R: 1.15, W: 1.125, x: [0, .1, .3, .7, 1.25, 1.85, 2.35, 2.95, 3.8, 5],
  top: [-.5, -.31, -.13, .1, .33, .53, .88, 1.08, 1.14, 1.15], bot: [-.5, -.68, -.81, -.95, -1.04, -1.09, -1.115, -1.135, -1.148, -1.15],
  hw: [0, .22, .4, .61, .8, .93, 1.01, 1.075, 1.115, 1.125], cab: { zs: .52, zh: .96, b: [[.03, .8], [.86, 1.62]], t: [[.03, .6], [.66, 1.2]] } };
const LP = { R: .71, W: .56, full: true, hi: 2.2, x: [0, .27, .3, .36, .5, .8, 1.25, 1.52, 1.64, 1.9, 2.1, 2.35, 3.65, 3.95, 4.3, 4.7, 5.5, 6.5, 7.3, 7.8],
  top: [-.06, -.03, .07, .12, .155, .19, .235, .262, .3, .535, .675, .71, .7, .63, .46, .33, .245, .165, .1, .05], bot: [-.06, -.09, -.34, -.42, -.49, -.56, -.64, -.675, -.685, -.7, -.71, -.71, -.71, -.69, -.655, -.6, -.46, -.25, -.08, -.01],
  hw: [0, .03, .33, .395, .43, .465, .5, .52, .527, .545, .555, .56, .56, .55, .51, .445, .325, .19, .09, .035], rb: [.35, .35, .5, .6, .6, .6, .7, .8, .85, .95, 1, 1, 1, 1, .9, .75, .6, .5, .4, .4],
  st: [0, .27, .285, .3, .36, .5, .8, 1.25, 1.52, 1.64, 1.76, 1.9, 2.1, 2.35, 3.0, 3.65, 3.95, 4.12, 4.3, 4.5, 4.7, 5.1, 5.6, 6.3, 7.1, 7.6, 7.8], stL: [.27, .33, .8, 1.52, 1.64, 2.1, 3.65, 4.15, 4.7, 6.3, 7.8],
  cab: { zs: .31, zh: .655, b: [[0, .66]], t: [[0, .5]] } };
const NOSE = { 'AC-BJ-01': [BZ, 1], 'AC-PR-01': [LP, 1], 'AC-LG-01': [J7, 1], 'AC-HC-01': [A4, 1], 'AC-QJ-01': [S2, 1], 'AC-TB-01': [T1, 1.02], 'AC-XW-01': [X5, 1], 'AC-XG-01': [D1, 1.02], 'AC-NB-01': [N2, 1], 'AC-RJ-01': [E1, 1], 'AC-TP-01': [T1, 1], 'AC-MW-01': [W3, 1], 'AC-CG-01': [D1, 1.03] };

// עקומה חלקה דרך טבלה (Hermite עם נגזרות לפי המרווחים האמיתיים — בלי "גלים"); הפרמטר √a: קצה החרטום יוצא עגול
function curve(X, Y) {
  const T = X.map(Math.sqrt), n = T.length, M = new Array(n);
  for (let i = 0; i < n; i++) {
    if (i === 0) M[i] = (Y[1] - Y[0]) / (T[1] - T[0]);
    else if (i === n - 1) M[i] = 0;
    else { const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i]; M[i] = (((Y[i] - Y[i - 1]) / h0) * h1 + ((Y[i + 1] - Y[i]) / h1) * h0) / (h0 + h1); }
  }
  return (a) => {
    const t = Math.sqrt(Math.max(0, a)); if (t >= T[n - 1]) return Y[n - 1];
    let i = 0; while (t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * M[i] + (3 * u2 - 2 * u3) * Y[i + 1] + (u3 - u2) * h * M[i + 1];
  };
}

// עקומה בלי חריגות דרך טבלה (Hermite מונוטוני): לגוף שכולו בטבלה, עם שינויים חדים (כיסוי המנוע, השמשה)
function mono(X, Y) {
  const n = X.length, D = X.slice(1).map((x, i) => (Y[i + 1] - Y[i]) / (x - X[i])), M = X.map((_, i) => (i === 0 ? D[0] : i === n - 1 ? D[n - 2] : D[i - 1] * D[i] <= 0 ? 0 : 2 * D[i - 1] * D[i] / (D[i - 1] + D[i])));
  return (a) => { if (a <= X[0]) return Y[0]; if (a >= X[n - 1]) return Y[n - 1]; let i = 0; while (a > X[i + 1]) i++;
    const h = X[i + 1] - X[i], u = (a - X[i]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * M[i] + (3 * u2 - 2 * u3) * Y[i + 1] + (u3 - u2) * h * M[i + 1]; };
}

/** חתך הפיוזלאז׳ במרחק a מהחרטום: {zm מרכז, rv חצי גובה, rs חצי רוחב} */
function fusShape(t) {
  const L = t.Lf || t.L, R = t.fw / 2, Rz = (t.fh || t.fw) / 2, zc = t.zb + Rz, [N, ka] = NOSE[t.id], kz = Rz / N.R, kx = R / N.W;
  if (N.full) {   // מטוס קל: הטבלה היא כל הגוף
    const top = mono(N.x, N.top), bot = mono(N.x, N.bot), hw = mono(N.x, N.hw), rb = mono(N.x, N.rb), xN = N.x[N.x.length - 1];
    return Object.assign((a) => { const tp = zc + kz * top(a), bt = zc + kz * bot(a); return { zm: (tp + bt) / 2, rv: (tp - bt) / 2, rs: kx * hw(a), h: 0, b: rb(a) }; }, { R, Rz, zc, xN, aT: xN, L, cab: N.cab, ck: [1, 1, 1], hi: N.hi, N });
  }
  const top = curve(N.x, N.top), bot = curve(N.x, N.bot), hw = curve(N.x, N.hw), xN = N.x[N.x.length - 1] * ka;
  const tlv = t.tl * L * 1.3, aT = L - tlv, ze = zc + (t.boom ? .3 : t.visor ? .5 : .42) * Rz, re = (t.boom ? .34 : .075) * R, rk = t.knife ? .2 * Rz : re, rw = t.knife ? .02 * R : re, U = t.hump;
  const step = (a, p, q) => sm((a - p) / (q - p));
  const f = (a) => {
    let tp, bt, rs;
    if (a < xN) { tp = zc + kz * top(a / ka); bt = zc + kz * bot(a / ka); rs = kx * hw(a / ka); }
    else if (a <= aT) { tp = zc + Rz; bt = zc - Rz; rs = R; }
    else {   // החרוט האחורי: הבטן עולה ברצף (בלי קפל בתחילתו), השדרה יורדת מעט, והקצה מתעגל
      const s = Math.min(1, (a - aT) / tlv), up = lerp(s * s * (3 - 2 * s), Math.pow(s, 1.45), .55);
      const e = s > .97 ? Math.sqrt(Math.max(0, 1 - ((s - .97) / .03) ** 2)) * .4 + .6 : 1;
      tp = zc + Rz + (ze + rk - zc - Rz) * Math.pow(s, 1.9); bt = zc - Rz + (ze - rk - zc + Rz) * up; rs = lerp(R, rw, Math.pow(s, 1.55));
      const m = (tp + bt) / 2, h = (tp - bt) / 2 * e; tp = m + h; bt = m - h; rs *= e;
    }
    const h = U ? step(a, U[2], U[3]) * (1 - step(a, U[4], U[5])) * U[0] / Rz : 0;
    return { zm: (tp + bt) / 2, rv: (tp - bt) / 2, rs, h };
  };
  return Object.assign(f, { R, Rz, zc, xN, aT, L, cab: N.cab, ck: [kx, ka, kz] });
}

/** נקודה על החתך (יחסית לחצאי הצירים): אליפסה ‏· קופסה מעוגלת (box — המעריך) ‏· שתי קומות: איחוד חלק של שני עיגולים (hump) */
function sect(t, r, ph) {
  const s = Math.sin(ph), c = Math.cos(ph);
  if (t.box) { const e = 2 / t.box, g = r.b === undefined ? 1 : r.b, q = (v) => Math.sign(v) * lerp(Math.abs(v), Math.pow(Math.abs(v), e), g); return [-q(s), q(c)]; }
  if (r.h > 1e-4 && c > 0) {
    const w = t.hump[1], d = 1 + r.h - w, D = w * w - d * d * s * s;
    if (D > 0) { const a = d * c + Math.sqrt(D), k = .05 * Math.min(1, r.h * 5), x = a - 1, g = (x + Math.sqrt(x * x + k * k)) / 2, m = 1 + g; return [-s * m, c * m]; }
  }
  return [-s, c];
}

/** פרמטר דלת: חצי רוחב (בצעדים של 5 ס"מ) וחצי גובה, ארוזים במספר אחד */
const doorParam = (hw, hh) => Math.round(hw / .05) + hh / 2;

// חתך הכנף: שברי המיתר ועובי מנורמל (שפת התקפה עגולה, שפת זרימה דקה)
const thick = (c) => 10 * (.2969 * Math.sqrt(c) - .126 * c - .3516 * c * c + .2843 * c ** 3 - .1036 * c ** 4);
const CH = [[0, .012, .05, .13, .28, .47, .72, 1], [0, .035, .16, .45, 1], [0, .22, 1]];

export function buildPlane(id, opt) {
  const t0 = TYPES[id]; if (!t0) throw new Error('planes: אין סוג ' + id);
  const far = !!(opt && opt.far), lod = far || !!(opt && opt.lod), map = opt.map, winGeo = !!opt.winGeo, breaks = opt.breaks || [], knots = far ? [] : opt.knots || [];
  const t = Object.assign({}, t0, { id, L: t0.L * t0.fit[0], WS: t0.WS * t0.fit[1] });
  const L = t.L, Lf = t.Lf || L, uW = t.uW || 1, R = t.fw / 2, HS = t.WS / 2, yN = t.yn || .17 * L, F = fusShape(t), Rz = F.Rz, LT = !!t.light;
  const pos = [], nor = [], col = [], uv = [], det = [], idx = [];
  const NODET = [0, 0, 0, 0];

  // ---- רשת מלבנית: P(i,j) → { p, n, c?, m (מיפוי), d? } ; הכיוון נקבע לפי הנורמלים; משולשים מנוונים נזרקים ----
  function grid(rows, cols, at) {
    const b = pos.length / 3;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const v = at(i, j), m = v.m, c = v.c || [1, 1, 1], d = v.d || NODET;
      pos.push(v.p[0], v.p[1], v.p[2]); nor.push(v.n[0], v.n[1], v.n[2]);
      uv.push(m[0], m[1]); col.push(c[0] * m[2], c[1] * m[3], c[2] * m[4]); det.push(d[0], d[1], d[2], d[3]);
    }
    const q = (k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]], qn = (k) => [nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]];
    const T = [];
    let s = 0;
    for (let i = 0; i + 1 < rows; i++) for (let j = 0; j + 1 < cols; j++) {
      const A = b + i * cols + j, B = A + 1, C = A + cols, D = C + 1;
      for (const tr of [[A, B, D], [A, D, C]]) {
        const g = crs(sub(q(tr[1]), q(tr[0])), sub(q(tr[2]), q(tr[0])));
        if (Math.hypot(...g) < 2e-6) continue;
        const nn = qn(tr[0]), n2 = qn(tr[1]), n3 = qn(tr[2]);
        s += dot(g, [nn[0] + n2[0] + n3[0], nn[1] + n2[1] + n3[1], nn[2] + n2[2] + n3[2]]);
        T.push(tr);
      }
    }
    for (const tr of T) { if (s >= 0) idx.push(tr[0], tr[1], tr[2]); else idx.push(tr[0], tr[2], tr[1]); }
  }

  // ---- משטח הפיוזלאז׳: phi = 2π·v (0 שדרה, π/2 שמאל, π בטן) ----
  const odd = !!(t.box || t.hump);
  const S = (a, ph) => { const r = F(a), q = sect(t, r, ph); return [r.rs * q[0], r.zm + r.rv * q[1], a - yN]; };
  const crownAt = (a) => S(a, 0)[1];
  // הזווית (0..π) שבה דופן הגוף בגובה y
  const phAt = (a, y) => { const r = F(a); if (!odd) return Math.acos(cl((y - r.zm) / r.rv, -1, 1)); let lo = 0, hi = Math.PI; for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; if (r.zm + r.rv * sect(t, r, m)[1] > y) lo = m; else hi = m; } return (lo + hi) / 2; };
  const N = (a, ph) => {
    if (a < 1e-4) return [0, 0, -1];
    const r = F(a), h = Math.min(.03, a * .5), dp = odd ? sub(S(a, ph + .02), S(a, ph - .02)) : [-r.rs * Math.cos(ph), -r.rv * Math.sin(ph), 0];
    let n = nrm(crs(dp, sub(S(Math.min(Lf, a + h), ph), S(a - h, ph))));
    if (n[0] * -Math.sin(ph) * r.rv + n[1] * Math.cos(ph) * r.rs < 0) n = [-n[0], -n[1], -n[2]];
    return n;
  };
  const fusV = (ph) => { let v = ph / TAU; if (v < 0) v += 1; return v; };
  const off = (a, ph, o) => { const p = S(a, ph), n = N(a, ph); return { p: [p[0] + n[0] * o, p[1] + n[1] * o, p[2] + n[2] * o], n }; };

  // ---- הכנף: קווי המתאר (במרחק x מהציר) ----
  const cz = t.yn ? .5 * L - yN : .33 * L;   // מרכז המטוס (z)
  const zR = t.wle ? t.wle - yN : cz - .06 * L, yr = .41 * t.fw, hs1 = HS - yr;
  const wLE = (x) => zR + t.sw * cl((x - yr) / hs1, 0, 1.2), wTE = (x) => { const f = (x - yr) / hs1; return f <= t.kink ? zR + t.wc : lerp(zR + t.wc, zR + t.sw + t.tc, (f - t.kink) / (1 - t.kink)); };
  const wY = (x) => (t.high ? t.wy || t.zb + t.fw + .25 : t.wz) + Math.max(0, x - R) * Math.tan(t.dih * D2R);
  const wT = (x) => lerp(t.wt[0], t.wt[1], cl((x - R) / (HS - R), 0, 1));
  const engX = (t.eng || t.prop || []).map((f) => f * HS);

  // ---- הפיוזלאז׳ ----
  const st = [];
  if (LT) st.push(...(lod ? F.N.stL : F.N.st));
  else { const n = far ? 5 : lod ? (t.ga ? 5 : 7) : t.ga ? 12 : 16; for (let i = 0; i < n; i++) st.push(F.xN * (i / n) ** 2);
    const nm = far ? 1 : Math.max(3, Math.round((F.aT - F.xN) / (lod ? 7 : 2.6))); for (let i = 0; i < nm; i++) st.push(lerp(F.xN, F.aT, i / nm));
    const nt = far ? 3 : lod ? (t.ga ? 4 : 6) : t.ga ? 8 : 11; for (let i = 0; i < nt; i++) st.push(lerp(F.aT, Lf * .985, i / nt)); if (far) st.push(Lf * .985, Lf); else st.push(Lf * .985, Lf * .995, Lf);
    if (t.hump) { const U = t.hump; for (const q of lod ? [.5, 1] : [.25, .5, .75, 1]) st.push(lerp(U[4], U[5], q)); st.push(U[4]); st.sort((a, b) => a - b); } }
  const seg = far ? 8 : lod ? (LT ? 10 : t.ga ? 12 : 20) : LT ? 24 : t.ga ? 26 : t.fw > 5 ? 40 : 34;
  let phis = []; for (let j = 0; j <= seg; j++) phis.push(j / seg);
  for (const b of breaks) { phis = phis.filter((v) => Math.abs(v - b) > .008); phis.push(b - .0012, b + .0012); }
  for (const b of knots) { phis = phis.filter((v) => Math.abs(v - b) > .009); phis.push(b); }   // קפלי הפריסה של האטלס — על קודקודים
  phis.sort((a, b) => a - b);
  const fusVert = (a, v, o, d, c) => { const q = off(a, v * TAU, o); q.m = map.fus(a / Lf * uW, v, q.p[1]); q.d = d; q.c = c; return q; };
  // האף הנפתח (מטען כבד): התפר משופע — מתחת לתא הטייס, ועד מאחורי הסנטר
  const vCut = (v) => { const c = Math.cos(v * TAU); return lerp(6.6, 2.35, sm((c + 1) / 2)); };
  const VIS = t.visor ? { y: 0, z: 0, fy: t.zb + .95, fz: 7.4 - yN } : null;
  if (VIS && !lod) { VIS.y = crownAt(2.35) - .12; VIS.z = 2.35 - yN + .25; heavyNose(); } else grid(st.length, phis.length, (i, j) => fusVert(st[i], phis[j], 0));
  function heavyNose() {
    const big = (q, k) => { q.n = q.n.map((x) => x * k); return q; }, nv = 15, s2 = st.filter((a) => a > 7.2), inC = hex(0x8d9498);
    grid(nv, phis.length, (i, j) => big(fusVert(vCut(phis[j]) * (i / (nv - 1)) ** 1.7, phis[j], 0), 2));                                    // האף
    grid(8, phis.length, (i, j) => { const q = off(vCut(phis[j]) * (.12 + .88 * i / 7), phis[j] * TAU, -.16); q.n = q.n.map((x) => -2 * x); q.m = map.none(); q.c = i === 7 ? hex(0x2c3338) : inC; return q; });  // הדופן הפנימית שלו
    grid(2, phis.length, (i, j) => { const q = off(vCut(phis[j]), phis[j] * TAU, i ? -.16 : 0), k = [0, 0, 2]; return { p: q.p, n: k, m: map.none(), c: hex(0xd9a21b) }; });
    grid(5 + s2.length, phis.length, (i, j) => fusVert(i < 5 ? lerp(vCut(phis[j]) + .012, 7.2, i / 4.6) : s2[i - 5], phis[j], 0));             // שאר הגוף
    // הפתח: מסגרת, ואולם מטען עם רצפה, פסי אור ושורות עיגון
    const hw = 2.7, y0 = VIS.fy, y1 = y0 + 4.5, z1 = 30, hold = (v) => { const a = v * TAU, q = 3.2, S2 = (x) => Math.sign(x) * Math.pow(Math.abs(x), 2 / q); return [-hw * S2(Math.sin(a)), (y0 + y1) / 2 + (y1 - y0) / 2 * S2(Math.cos(a))]; };
    grid(5, phis.length, (i, j) => { const q = off(vCut(phis[j]) + .012, phis[j] * TAU, i === 0 ? 0 : i < 3 ? -.18 : -.2), h = hold(phis[j]); return { p: i < 4 ? q.p : [h[0], h[1], VIS.fz - .35], n: nrm([h[0] * -.4, ((y0 + y1) / 2 - h[1]) * .4, -1.6]), m: map.none(), c: i < 2 ? hex(0xd9a21b) : i < 4 ? hex(0x7b858c) : hex(0x5d666d) }; });
    const zs = [VIS.fz - .35, 2, 8, 14, 20, z1];
    grid(zs.length, phis.length, (i, j) => { const h = hold(phis[j]), v = phis[j], fl = Math.cos(v * TAU) < -.72, top = Math.abs(Math.min(v, 1 - v) - .095) < .012, k = 1 - i * .1; return { p: [h[0], h[1], zs[i]], n: nrm([-h[0], (y0 + y1) / 2 - h[1], 0]), m: map.none(), c: (top ? [2.4, 2.3, 2.05] : fl ? hex(0x4a5157) : hex(0xb7bcbf)).map((x) => x * k) }; });
    grid(2, 2, (i, j) => ({ p: [(j ? 1 : -1) * hw, i ? y1 : y0, z1], n: [0, 0, -1], m: map.none(), c: hex(0x596066) }));
    // הכבש: פרוש אל הקרקע ברשת הוא מקופל בתוך האף (כך גם הצל נכון), והשיידר פורש אותו לפי הפתיחה (fleet.js). שני צדדים, פסי דריכה ושוליים צהובים
    const rl = 9.2, rw = 2.5, rz = VIS.fz - .3, dy = y0 - .1, dz = Math.sqrt(rl * rl - dy * dy);
    for (const u of [1, -1]) grid(15, 7, (i, j) => { const f = i / 14, x = [-1, -.955, -.95, 0, .95, .955, 1][j] * rw, up = nrm([0, dz, -dy]); const c0 = Math.cos(1.85), s0 = Math.sin(1.85), st1 = (y, z, k) => [(y * c0 - z * s0) * k, (y * s0 + z * c0) * k], P0 = st1((.06 - y0) * f - (u < 0 ? .16 : 0), -dz * f, .42), N0 = st1(up[1], up[2], 3 * u); return { p: [x, y0 + P0[0], rz + P0[1]], n: [0, N0[0], N0[1]], m: map.none(), c: j < 2 || j > 4 ? hex(0xe0a81c) : i % 2 ? hex(0x6b7379) : hex(0x4d555b) }; });
  }
  // הפתח של ה-APU בקצה הזנב
  if (!far) { const r = F(Lf), zE = Lf - yN; if (t.boom || LT) grid(2, 17, (i, j) => { const p = S(Lf, j / 16 * TAU); return { p: i ? p : [0, r.zm, zE], n: [0, 0, 1], m: map.none(), c: hex(0xb9c0c5) }; });
    else { // צינור הפליטה של ה-APU: טבעת מתכת, דופן פנימית וחור עמוק — הקצה מתעגל אליו ולא נחתך
      if (t.knife) { /* להב: אין צינור בקצה */ grid(2, 9, (i, j) => { const p = S(Lf, j / 8 * TAU); return { p: i ? p : [0, r.zm, zE], n: [0, 0, 1], m: map.none(), c: hex(0x8b9298) }; }); }
      const n = lod ? 9 : 19, ring = (k, z, dn, c, d) => (i, j) => { const a = j / (n - 1) * TAU, q = i ? k[1] : k[0]; return { p: [-r.rs * q * Math.sin(a), r.zm + r.rv * q * Math.cos(a), i ? z[1] : z[0]], n: nrm([-Math.sin(a) * dn[0], Math.cos(a) * dn[0], dn[1]]), m: map.none(), c, d }; };
      if (t.knife) { /* */ } else if (!lod) { grid(2, n, ring([.99, .8], [zE - .02, zE + .16], [1, .25], hex(0x8b9298), [0, 0, 7, 0])); grid(2, n, ring([.8, .66], [zE + .16, zE + .15], [.2, 1], hex(0xb5bbc0), [0, 0, 7, 0])); grid(2, n, ring([.66, .6], [zE + .15, zE - .3], [-1, 0], hex(0x1a1e22))); grid(2, n, ring([0, .6], [zE - .3, zE - .3], [0, 1], hex(0x07090b))); }
      else grid(2, n, ring([0, 1], [zE, zE], [0, 1], hex(0x23282d))); } }
  // רצועה על הפיוזלאז׳: v0..v1, ‏a0..a1; דגימה בתחנות של הגוף (כדי שלא תשקע בו)
  const stations = (a0, a1, step) => { const o = [a0]; for (const a of st) if (a > a0 + .05 && a < a1 - .05) o.push(a); o.push(a1);
    const r = []; for (let i = 0; i + 1 < o.length; i++) { const n = a0 < F.xN || a1 > F.aT ? Math.max(1, Math.ceil((o[i + 1] - o[i]) / step)) : 1; for (let k = 0; k < n; k++) r.push(lerp(o[i], o[i + 1], k / n)); } r.push(a1); return r; };
  function strip(a0, a1, v0, v1, nv, o, dfn, cfn, step = 1.4) {
    const A = stations(a0, a1, step);
    grid(A.length, nv + 1, (i, j) => { const v = lerp(v0, v1, j / nv); return fusVert(A[i], v, o, dfn ? dfn(A[i], v) : null, cfn ? cfn(A[i], v) : null); });
  }
  // ---- חלונות הנוסעים ----
  if (t.win) {
    const [w0, w1, , skip] = t.win, big = t.fw > 5, pitch = t.wp || (big ? .8 : t.fw > 3.5 ? .72 : .78);
    let vc = .25 - Math.asin(.36) / TAU; const hv = .36 / Rz / TAU;
    const cuts = []; let p = w0; for (const [q0, q1] of skip) { cuts.push([p, q0]); p = q1; } cuts.push([p, w1]); if (t.win2 && !winGeo) cuts.push([...t.win2, 1]);
    for (const [q0, q1, up] of cuts) {
      if (up) vc = phAt(.23 * L, F.zc + Rz * .9) / TAU;
      const n = Math.max(1, Math.round((q1 - q0) * L / pitch)), a0 = q0 * L, a1 = a0 + n * pitch;
      for (const sd of [0, 1]) {
        const V = (v) => (sd ? 1 - v : v), id0 = Math.round(a0) * 7 + sd * 131;
        if (winGeo) { for (let k = 0; k < n; k++) { const a = a0 + (k + .5) * pitch; strip(a - .14, a + .14, V(vc - hv * .5), V(vc + hv * .5), 1, .02, null, () => hex(0x18222c), 9); } continue; }
        strip(a0, a1, V(vc - hv), V(vc + hv), far ? 1 : 2, .014, (a, v) => [id0 + (a - a0) / pitch, ((sd ? 1 - v : v) - vc) / hv * -.36, 1, pitch]);
      }
    }
  }
  // ---- הדלתות (סף L1 = כמו layout.doorLocal) ----
  if (!lod && !winGeo) {
    const door = (ac, side, y0, y1, hw) => {   // side: ‏1 שמאל, ‎-1 ימין
      const r = F(ac), vAt = (y) => { const v = phAt(ac, y) / TAU; return side > 0 ? v : 1 - v; }, hh = (y1 - y0) / 2, yc = (y0 + y1) / 2, m = .07, nv = 5;
      const A = stations(ac - hw - m, ac + hw + m, .6);
      const ys = []; for (let j = 0; j <= nv; j++) ys.push(lerp(y0 - m, y1 + m, j / nv));
      for (const b of knots) { const y = S(ac, b * TAU)[1]; let e = 1; for (let j = 1; j < nv; j++) if (Math.abs(ys[j] - y) < Math.abs(ys[e] - y)) e = j; if (y > ys[0] + .05 && y < ys[nv] - .05) ys[e] = y; }
      grid(A.length, nv + 1, (i, j) => fusVert(A[i], vAt(ys[j]), .011, [A[i] - ac, ys[j] - yc, 2, doorParam(hw, hh)]));
    };
    const sill = t.zb + .42 * Rz * 2, top = Math.min(sill + 1.86, F.zc + .9 * Rz), n = t.doors.length;
    t.doors.forEach((u) => { for (const s of [1, -1]) door(u * L, s, sill, top, t.fw > 3.5 ? .45 : .38); });
    if (t.win) for (const [q0, q1] of t.win[3]) if (n < 4) for (const s of [1, -1]) for (const k of q1 - q0 > .05 ? [-.55, .55] : [0]) door((q0 + q1) / 2 * L + k, s, sill + .5, sill + 1.42, .25);
    // דלתות המטען: בבטן מימין; במטוס המטען — הדלת הראשית הגדולה משמאל
    if (t.door1) door(t.door1 * L, 1, t.zb + .25 * Rz * 2, F.zc + .86 * Rz, .4);   // סילון מנהלים: דלת אחת, משמאל
    if (LT) for (const s of [1, -1]) door(2.55, s, .74, 1.51, .46);
    if (t.regAt) for (const s of [1, -1]) {   // הרישום: אותיות שהשיידר מצייר על הגוף (fleet.js), נקראות משני הצדדים
      const [ac, fy, px] = t.regAt, yc = t.zb + fy * Rz * 2, hw = px * 18, hh = px * 4.2, A = stations(ac - hw, ac + hw, LT ? .3 : .5), vAt = (a, y) => { const v = phAt(a, y) / TAU; return s > 0 ? v : 1 - v; };
      grid(A.length, 7, (i, j) => { const y = lerp(yc - hh, yc + hh, j / 6); return fusVert(A[i], vAt(A[i], y), .016, [s * (A[i] - ac), y - yc, 10, LT ? -px : px]); });
    }
    if (!t.high && !t.ga) for (const u of t.cd || [.22, .72]) door(u * L, -1, t.zb + .16 * Rz, t.zb + .16 * Rz + Math.min(1.5, .55 * Rz), Math.min(1.25, .45 * Rz));
    if (t.bigDoor) door(t.bigDoor[0] * L, 1, t.zb + .32 * Rz, F.zc + .78 * Rz, t.bigDoor[1]); else if (t.cargo && !t.visor) door(t.boom ? .36 * L : .25 * L, 1, t.boom ? t.zb + .3 : sill, t.boom ? F.zc + .72 * Rz : F.zc + .9 * Rz, t.boom ? .95 : 1.7);
    if (t.hump) for (const s of [1, -1]) door(.275 * L, s, F.zc + Rz * .62, F.zc + Rz * 1.12, .42);
  }
  // ---- תא הטייס: מסגרת כהה ושמשות על המשטח עצמו; חתך אופקי בגובה z, לפי אורך הקשת מהאמצע ----
  {
    const C = F.cab, [kx, ka, kz] = F.ck, zs = F.zc + C.zs * kz, zh = F.zc + C.zh * kz, crown = crownAt;
    const sect = new Map();
    const section = (z) => { let q = sect.get(z); if (q) return q;
      let lo = .02, hi = F.hi || F.xN; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (crown(m) < z) lo = m; else hi = m; }
      q = [{ a: hi, x: 0, w: 0 }]; let px = 0, pa = hi;
      for (let k = 1; k <= 90; k++) { const a = hi + (k / 90) ** 2 * 4.6 * ka, r = F(a), x = odd ? -S(a, phAt(a, z))[0] : r.rs * Math.sqrt(Math.max(0, 1 - ((z - r.zm) / r.rv) ** 2)); q.push({ a, x, w: q[k - 1].w + Math.hypot(x - px, a - pa) }); px = x; pa = a; }
      sect.set(z, q); return q; };
    const pt = (z, w, sd, o) => { const q = section(z); let i = 0; while (i + 2 < q.length && q[i + 1].w < w) i++; const e = q[i], g = q[i + 1], f = cl((w - e.w) / (g.w - e.w || 1), 0, 1), a = lerp(e.a, g.a, f), ph = phAt(a, z);
      return off(a, w <= 0 ? 0 : sd > 0 ? ph : -ph, o); };
    const kw = (kx + ka) / 2, pad = .075 * Math.min(1.15, kz), nz = far ? 1 : lod ? 2 : 3;
    const pane = (b, tt, z0, z1, o, nw, c, d, sd) => grid(nz + 1, nw + 1, (i, j) => { const f = i / nz, z = lerp(z0, z1, f), q = pt(z, lerp(lerp(b[0], tt[0], f), lerp(b[1], tt[1], f), j / nw), sd, o); q.m = map.none(); q.c = c; q.d = d && [j / nw, f, 3, ((b[1] - b[0]) + (tt[1] - tt[0])) / 2 / (z1 - z0) * (sd > 0 ? 1 : 1)]; return q; });
    const nP = C.b.length, black = hex(0x1b2127), gl = hex(0x0e151c);
    if (LT) lightGlass(); else for (const sd of [1, -1]) {
      if (VIS && lod) { /* אותה צורה מרחוק */ }
      const bE = C.b[nP - 1][1] * kw + pad * 1.5, tE = C.t[nP - 1][1] * kw + pad * 1.5;
      pane([0, bE], [0, tE], zs - pad, zh + pad, lod ? .02 : .011, far ? 2 : lod ? 5 : 12, black, null, sd); if (far) continue;
      if (t.mask) pane([0, bE + .42], [0, tE + .5], zs - pad * 2.6, zh + pad * 1.2, lod ? .012 : .007, lod ? 5 : 12, black, null, sd);   // מסכה כהה סביב השמשות
      for (let k = 0; k < nP; k++) pane(C.b[k].map((v) => v * kw), C.t[k].map((v) => v * kw), zs, zh, lod ? .045 : .024, lod ? 2 : k ? 4 : 6, gl, [0, 0, 3, 0], sd);
    }
  }
  // מטוס קל: שמשה קדמית אחת עוטפת, שני חלונות לכל צד (דלת, מושב אחורי) וחלון אחורי על המורד שמאחורי הכנף
  function lightGlass() {
    const C = F.cab, gl = hex(0x0e151c), o = lod ? .03 : .014, glass = (rows, cols, at, asp) => grid(rows + 1, cols + 1, (i, j) => { const q = at(i / rows, j / cols); q.m = map.none(); q.c = gl; q.d = [q.x, i / rows, 3, asp]; return q; });
    const z0 = F.zc + C.zs * F.ck[2], z1 = F.zc + C.zh * F.ck[2], cut = (z) => { let lo = .3, hi = F.hi; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (crownAt(m) < z) lo = m; else hi = m; } return hi; };
    for (const sd of [1, -1]) glass(lod ? 1 : 3, lod ? 2 : 6, (f, g) => { const z = lerp(z0, z1, f), a0 = cut(z), a1 = lerp(2.0, 2.2, f), a = lerp(a0, a1, g * g), q = off(a, g === 0 ? 0 : sd * phAt(a, z), o); q.x = g; return q; }, -1.4);
    for (const sd of [1, -1]) for (const [b0, b1, t0, t1] of [[2.1, 3.02, 2.3, 3.02], [3.13, 4.0, 3.13, 3.78]]) glass(lod ? 1 : 2, lod ? 1 : 4, (f, g) => { const a = lerp(lerp(b0, t0, f), lerp(b1, t1, f), g), q = off(a, sd * phAt(a, lerp(1.555, 1.93, f)), o); q.x = g; return q; }, 2.1);
    glass(lod ? 1 : 3, lod ? 2 : 6, (f, g) => { const q = off(lerp(4.52, 4.0, f), (g - .5) * 1.35, o); q.x = g; return q; }, 1.3);
  }

  // מגבים, חיישני אוויר (פיטו) וזרועות זווית — רק מקרוב
  if (!lod && !winGeo && !LT) {
    const stick = (p, q, r0, r1, c, dt) => { const d = nrm(sub(q, p)), u = nrm(crs(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), w = crs(u, d); grid(2, 6, (i, j) => { const a = j / 5 * TAU, n = [0, 1, 2].map((k) => u[k] * Math.cos(a) + w[k] * Math.sin(a)), b = i ? q : p, r = i ? r1 : r0; return { p: b.map((x, k) => x + n[k] * r), n, m: map.none(), c, d: dt }; }); };
    const [kx, , kz] = F.ck, C = F.cab, z0 = F.zc + C.zs * kz, z1 = F.zc + C.zh * kz, kk = Math.max(.6, Math.min(1.2, kz));
    for (const sd of [1, -1]) {
      const at = (z, w) => { let a = .05, b = F.xN; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (S(m, phAt(m, z))[1] < z - .004 || -S(m, phAt(m, z))[0] < w) a = m; else b = m; } return off(b, sd * phAt(b, z), .05).p; };
      stick(at(z0 - .03, .1), at(lerp(z0, z1, .82), C.b[0][1] * kx * .6), .016 * kk, .01 * kk, hex(0x14181c));
      for (const [u, dy] of [[.5, -.16], [.56, -.27]]) { const a = F.xN * u, q = off(a, sd * phAt(a, F.zc + dy * Rz), 0), e = off(a, sd * phAt(a, F.zc + dy * Rz), .1 * kk).p; stick(q.p, e, .02, .014, hex(0x6d757c)); stick([e[0], e[1], e[2] + .03], [e[0], e[1], e[2] - .17 * kk], .013, .008, hex(0x7d858c)); }
    }
  }

  // ---- חיבור הכנף לגוף: הפיוזלאז׳ "מתנפח" ברכות סביב שורש הכנף (אותה עטיפה) ----
  function bulge(a0, a1, v0, v1, na, nv, h) {
    grid(na + 1, nv + 1, (i, j) => {
      const e0 = i / na, s = e0 - .11 * Math.sin(e0 * TAU), a = lerp(a0, a1, s), v = lerp(v0, v1, j / nv), H = (ss, vv) => -.025 + h(cl(ss, 0, 1), vv);
      const q = off(a, v * TAU, H(s, v)), e = .01;   // הנורמל — נומרי, כולל ההתנפחות
      const da = sub(off(cl(a + .05, 0, Lf), v * TAU, H(s + .05 / (a1 - a0), v)).p, off(a - .05, v * TAU, H(s - .05 / (a1 - a0), v)).p), dv = sub(off(a, (v + e) * TAU, H(s, v + e)).p, off(a, (v - e) * TAU, H(s, v - e)).p);
      let n = nrm(crs(da, dv)); if (dot(n, q.n) < 0) n = [-n[0], -n[1], -n[2]];
      const w = sm(H(s, v) / .14); n = nrm([0, 1, 2].map((k) => lerp(q.n[k], n[k], w)));   // בשוליים — הנורמל של הגוף: החיבור לא נראה
      return { p: q.p, n, m: map.fus(a / Lf * uW, v, q.p[1]) };
    });
  }
  const aW0 = wLE(R) + yN, aW1 = wTE(R) + yN, rise = (s, p, q) => sm(s / p) * sm((1 - s) / q);
  if (far) { /* בלי ההתנפחות סביב שורש הכנף */ } else if (!t.high) {
    const vW = .25 + .02, amp = .15 * R;
    bulge(aW0 - 1.15 * R, aW1 + 1.35 * R, vW - .045, 1 - vW + .045, lod ? (t.ga ? 3 : 7) : t.ga ? 11 : 18, lod ? (t.ga ? 6 : 10) : t.ga ? 14 : 22, (s, v) => {
      const d = Math.abs(v - .5), side = sm((.5 - vW + .045 - d) / .05), corner = Math.exp(-(((d - .15) / .07) ** 2));
      return rise(s, .3, .42) * side * (amp * (.34 + .9 * corner) + .025); });
  } else if (!LT) {
    for (const o of [0, .83]) bulge(aW0 - .8 * R, aW1 + 1.2 * R, o, o + .17, lod ? 5 : 12, lod ? 3 : 6, (s, v) => rise(s, .3, .4) * sm((.17 - Math.min(Math.abs(v), Math.abs(1 - v))) / .09) * (t.wy ? Math.max(.1, t.wy + .42 * t.wt[0] - (t.zb + 2 * Rz) + .12) : .27 + t.wt[0] * .22 + .05));
  }

  // ---- כנף / מייצב / סנפיר: תחנות { x, y, z (שפת התקפה), ch, th, ux, uy (כיוון "למעלה" של החתך), s (שבר המוטה), m? } ----
  const cs = CH[far ? 2 : lod ? 1 : 0], nc = cs.length;
  function foil(sts, o) {   // o: { top, bot (צבעים), kind, half: צד אחד בלבד (סנפיר), map(st, c, up) }
    const loop = []; for (let k = nc - 1; k >= 0; k--) loop.push([cs[k], 1]); for (let k = 1; k < nc; k++) loop.push([cs[k], -1]);
    const kT = o.kT || .5, kB = o.kB || .38;
    const P = (q, c, u) => { const h = u * (u > 0 ? kT : kB) * q.th * thick(c); const p = [q.x + q.ux * h, q.y + q.uy * h, q.z + c * q.ch]; return o.fix ? o.fix(p, q, c, u) : p; };
    const list = o.half ? loop.filter(([, u]) => u === o.half).concat(o.half > 0 ? [] : [[0, -1]]).sort((a, b) => a[0] - b[0]) : loop;
    grid(sts.length, list.length, (i, j) => {
      const q = sts[i], [c, u] = list[j], p = P(q, c, u), a = sts[Math.max(0, i - 1)], b = sts[Math.min(sts.length - 1, i + 1)];
      const span = sub(P(b, c, u), P(a, c, u)), e = .004, up = [q.ux, q.uy, 0];
      const tc = c < .002 ? up : sub(P(q, Math.min(1, c + e), u), P(q, Math.max(0, c - e), u));
      let n = nrm(crs(span, tc)); if (c < .002 ? n[2] > 0 : dot(n, up) * u < 0) n = [-n[0], -n[1], -n[2]];
      if (c > .99) n = nrm([n[0], n[1], n[2] * .5]);
      return { p, n, c: u > 0 ? o.top : o.bot, m: o.map ? o.map(q, c, u, p) : map.none(), d: o.kind ? [q.s, c, o.kind, q.ch * (u > 0 ? 1 : -1)] : null };
    });
  }
  const gTop = hex(0xe4e8eb), gBot = hex(0xc6cdd3);
  let tip = [0, 0, 0], FOLD = null;
  if (LT) for (const sd of [1, -1]) {   // כנף עליונה: ישרה עד האמצע ואז מתחדדת, וקצה מעוגל בצבע של המטוס. s שלילי — בלי סלאטים וספוילרים בשיידר
    const mk = (x) => ({ x: sd * x, y: wY(x), z: wLE(x), ch: wTE(x) - wLE(x), th: wT(x), ux: 0, uy: 1, s: -(x + .1) / HS }), xk = yr + hs1 * t.kink, xe = HS - .42;
    foil((lod ? [0, xk, xe] : [0, R, xk, lerp(xk, xe, .5), xe]).map(mk), { top: gTop, bot: gBot, kind: 4 });
    foil((lod ? [0, 1] : [0, .4, .75, .94, 1]).map((f) => { const q = mk(lerp(xe, HS, f)), k = f * f; q.z += .2 * k; q.ch -= .46 * k; q.th *= 1 - .7 * k; return q; }), { top: [1, 1, 1], bot: [.9, .9, .9], map: () => map.sw(1) });
    tip = [HS, wY(HS), wLE(HS) + .3];
  } else for (const sd of [1, -1]) {
    const X = [], xk = yr + hs1 * t.kink, x0 = t.high ? .1 : R * .72, blend = t.winglet ? (t.wbl || .42) * t.winglet : 0, xe = HS - blend;
    X.push(x0, R * 1.02); if (far) X.push(t.kink ? xk : lerp(R, HS, .45)); else if (t.kink) X.push(lerp(R, xk, .5), xk); else if (lod) X.push(lerp(R, HS, .45));
    if (!lod) X.push(lerp(Math.max(xk, R), xe, .33), lerp(Math.max(xk, R), xe, .68)); X.push(xe);
    const mk = (x) => ({ x: sd * x, y: wY(x), z: wLE(x), ch: wTE(x) - wLE(x), th: wT(x), ux: 0, uy: 1, s: (x - R) / (HS - R) });
    let sts = X.map(mk);
    if (t.winglet) {   // הכנפון: עקומה רציפה מהכנף ולמעלה, בצבע הזנב
      foil(sts, { top: gTop, bot: gBot, kind: 4 });
      const h = t.winglet, e = mk(xe), lx = HS + h * Math.tan((t.wla || 14) * D2R), ly = wY(HS) + h, B = [[xe, e.y], [HS + .12 * h, wY(HS) - .02], [lx, ly]], n = far ? 2 : lod ? (t.ga ? 2 : 3) : t.ga ? 5 : 7;
      const zT = wLE(HS) + .12 * t.tc + (t.wsw || .74) * h, wl = [];
      for (let i = 0; i <= n; i++) {
        const f = i / n, g = 1 - f, bx = g * g * B[0][0] + 2 * f * g * B[1][0] + f * f * B[2][0], by = g * g * B[0][1] + 2 * f * g * B[1][1] + f * f * B[2][1];
        const dx = g * (B[1][0] - B[0][0]) + f * (B[2][0] - B[1][0]), dy = g * (B[1][1] - B[0][1]) + f * (B[2][1] - B[1][1]), l = Math.hypot(dx, dy);
        wl.push({ x: sd * bx, y: by, z: lerp(e.z, zT, Math.pow(f, 1.25)), ch: lerp(e.ch, .36 * t.tc, Math.pow(f, .8)), th: lerp(e.th, .05, f), ux: -sd * dy / l, uy: dx / l, s: 1 });
      }
      foil(wl, { top: [1, 1, 1], bot: [.92, .92, .92], map: () => map.sw(1) });
      if (t.wlow) foil([0, 1].map((f) => ({ x: sd * (HS + .1 + f * .55), y: wY(HS) - .05 - f * t.wlow, z: wLE(HS) - .1 + f * .75, ch: lerp(1.5, .6, f), th: lerp(.16, .06, f), ux: -sd * .82, uy: -.57, s: 1 })), { top: [1, 1, 1], bot: [.9, .9, .9], map: () => map.sw(1), kB: .5 });
      const w = wl[n]; tip = [Math.abs(w.x), w.y, w.z + w.ch];
    } else if (t.fold) {   // r10-planes: קצה מתקפל — זקוף על הקרקע; אורך הנורמל 4, והשיידר פורש אותו (fleet.js: OPEN_NORMAL, הציר ב-info.fold)
      foil(sts, { top: gTop, bot: gBot, kind: 4 });
      const e = sts[sts.length - 1], nT = (lod ? [0, 1] : [0, .4, .8, 1]), n0 = nor.length;
      foil(nT.map((f) => ({ x: e.x, y: e.y + f * t.fold, z: e.z + .42 * f * t.fold + (f > .9 ? .5 : 0), ch: lerp(e.ch, .62, Math.pow(f, 1.1)), th: lerp(e.th, .07, f), ux: -sd, uy: 0, s: .97 })), { top: gTop, bot: gBot, map: () => map.sw(1) });
      for (let k = n0; k < nor.length; k++) nor[k] *= 4;
      FOLD = { x: HS, y: e.y }; tip = [HS, e.y + .05, e.z + e.ch];
    } else {   // קצה כנף נטוי לאחור (raked) ומעוגל
      sts.pop(); const rk = t.rake || Math.min(t.tc * .75, 1.3), rl = t.rake ? 5.2 : 1.6 * t.tc;
      for (const f of lod ? [0, 1] : [0, .55, .85, 1]) { const x = lerp(HS - rl, HS, f), q = mk(x), k = f * f; q.z += rk * k; q.ch = Math.max(.3, q.ch - ((t.rake ? 1.05 : rk) + .25 * t.tc) * k); q.th *= 1 - .8 * k; q.y += .25 * k; sts.push(q); }
      foil(sts, { top: gTop, bot: gBot, kind: 4 });
      const w = sts[sts.length - 1]; tip = [Math.abs(w.x), w.y, w.z + w.ch];
    }
    // מסילות המדפים: גופים מחודדים מתחת לשפת הזרימה
    if (!lod) for (const f of t.high ? [.22, .5, .72] : t.WS > 45 ? [.13, .45, .6, .74] : [.16, .5, .7]) {
      const x = lerp(R, HS, f), ch = wTE(x) - wLE(x), z0 = wLE(x) + ch * .5, z1 = wTE(x) + ch * .13, r = cl(ch * .045, .1, .24), yb = wY(x) - .38 * wT(x) * .72;
      rev(sd * x, yb, [[z0, .01, .06], [lerp(z0, z1, .22), r * .9, -.02], [lerp(z0, z1, .55), r, -.06], [lerp(z0, z1, .85), r * .6, .0], [z1, .01, .04]].map(([z, r2, dy]) => ({ z, r: r2, ry: r2 * 1.35, dy })), 6, { c: gBot });
    }
  }
  // ---- גוף סיבוב לאורך z: טבעות { z, r, ry?, dy?, c? } ----
  function rev(x0, y0, rings, sg, o) {
    o = o || {};
    grid(rings.length, sg + 1, (i, j) => {
      const q = rings[i], a = rings[Math.max(0, i - 1)], b = rings[Math.min(rings.length - 1, i + 1)], th = j / sg * TAU, ry = q.ry || q.r;
      // הנורמל לפי כיוון ההתקדמות של הטבעות: קדימה→אחורה — כלפי חוץ (inside הופך)
      const s = o.inside ? -1 : 1, dz = (b.z - a.z) * s, dr = (b.r - a.r) * s, c = Math.cos(th), si = Math.sin(th);
      const n = nrm([c * dz, si * dz * (q.r / ry), -dr]);
      return { p: [x0 + q.r * c, y0 + (q.dy || 0) + ry * si, q.z + (o.chev && i === rings.length - 1 && j % 2 ? o.chev : 0)], n, m: o.m ? o.m() : map.none(), c: q.c || o.c, d: o.df ? o.df(i, j / sg) : o.d };
    });
  }
  function disc(x0, y0, z, r, sg, dir, c, d) { grid(2, sg + 1, (i, j) => { const th = j / sg * TAU, x = i * Math.cos(th), y = i * Math.sin(th); return { p: [x0 + r * x, y0 + r * y, z], n: [0, 0, dir], m: map.none(), c, d: d ? [x, y, 6, d] : null }; }); }

  // ---- המנועים: שפת כונס מבריקה, תעלה, מאוורר ומפוזר, מעטפת, פליטה, ליבה וחרוט, ופילון ----
  const props = [], eng = [], steel = hex(0x7d858c), dark = hex(0x14181c), sg = far ? 7 : lod ? 14 : t.eng && t.eng.length > 1 ? 24 : 34;
  if (t.eng) for (const x of engX) for (const sd of [1, -1]) {
    const n = t.fw * t.elen, r = t.ed / 2, zc = cz - (.06 * L - t.sw * (x / HS) + t.fw * .45), y0 = wY(x) - wT(x) * .3 - r * (t.hang || .62), X = sd * x, z0 = zc - n / 2, Z = (s) => z0 + s * n, rr = (l) => l.map(([s, k, c]) => ({ z: Z(s), r: r * k, c }));
    const eng0 = () => map.sw(0); eng.push({ x: X, y: y0, z: z0, r });
    if (far) {
      rev(X, y0, rr([[0, .94], [.35, 1.01], [.84, .78]]), sg, { m: eng0 });
      disc(X, y0, Z(.12), r * .93, sg, -1, hex(0x2b3036), 22); disc(X, y0, Z(.84), r * .78, sg, 1, hex(0x3a4147));
    } else if (lod) {
      rev(X, y0, rr([[0, .9], [.05, .985], [.35, 1.01], [.82, .8]]), sg, { m: eng0 });
      rev(X, y0, rr([[.0, .9], [.02, .82], [.22, .8]]), sg, { inside: 1, c: steel });
      disc(X, y0, Z(.2), r * .8, sg, -1, hex(0x2b3036), 22);
      rev(X, y0, rr([[.76, .6], [1.0, .4], [1.12, .06]]), 10, { c: steel });
      disc(X, y0, Z(.8), r * .8, 14, 1, dark);
    } else {
      // שפת הכונס — מתכת דקה ומלוטשת; תעלה עם ציפוי סופג רעש; מאוורר עמוק וחרוט עם ספירלה
      rev(X, y0, rr([[.062, .99], [.03, .972], [.008, .938], [.0, .9], [.006, .868], [.035, .842]]), sg, { inside: 1, c: hex(0xc3cad0), d: [0, 0, 7, 0] });
      const out = [[.062, .99], [.14, 1.008], [.26, 1.02], [.4, 1.012], [.55, .975], [.7, .905], [.84, .805]];
      rev(X, y0, rr(out), sg, { m: eng0, df: (i, a) => [out[i][0], a, 8, n], chev: t.chev ? .09 * n : 0 });
      rev(X, y0, rr([[.035, .842, hex(0x6d757c)], [.06, .828, hex(0x545c63)], [.062, .828, hex(0x747c82)], [.17, .822, hex(0x5b636a)], [.172, .822, hex(0x3b4248)], [.26, .83, hex(0x22272c)]]), sg, { inside: 1 });
      disc(X, y0, Z(.25), r * .83, sg, -1, hex(0x4a525a), 24);
      { const sp = [[.105, .012], [.12, .075], [.15, .14], [.19, .2], [.25, .262]]; rev(X, y0, rr(sp), 20, { c: hex(0x23282d), df: (i, a) => [i / 4, a, 9, 0] }); }
      // כנפון קטן על המעטפת (צד הגוף)
      if (t.ed > 1.6) foil([0, 1].map((f) => ({ x: X - sd * r * (.72 + f * .2), y: y0 + r * (.72 + f * .2), z: Z(.24 + f * .1), ch: n * (.26 - .1 * f), th: .05, ux: .7, uy: sd * .7, s: 0 })), { top: [.95, .95, .95], bot: [.95, .95, .95], map: () => map.sw(0), kB: .5 });
      rev(X, y0, rr([[.84, .805], [.843, .785], [.7, .8]]), sg, { c: hex(0x2a2f34) });
      disc(X, y0, Z(.72), r * .82, 20, 1, dark);
      rev(X, y0, rr([[.7, .62], [.84, .58], [.94, .5], [1.02, .42]]), 20, { c: hex(0x6d757c), d: [0, 0, 7, 0] });
      rev(X, y0, rr([[1.02, .42], [.97, .38]]), 20, { c: dark }); disc(X, y0, Z(.98), r * .4, 14, 1, dark);
      rev(X, y0, rr([[.96, .27], [1.06, .2], [1.16, .1], [1.22, .01]]), 12, { c: hex(0x555c63), d: [0, 0, 7, 0] });
    }
    // הפילון: קיר דק ומעוגל מגב המעטפת אל הכנף
    const ch = wTE(x) - wLE(x), yT = Math.max(wY(x) + .22 * wT(x), y0 + r * 1.12), P = [{ y: y0 + r * .86, z: Z(.3), ch: n * .8, th: .5 }, { y: y0 + r * 1.02, z: Z(.33), ch: n * .86, th: .46 }, { y: yT, z: Math.min(wLE(x) + .12 * ch, Z(.62)), ch: .62 * ch + Math.max(0, wLE(x) - Z(.62)), th: .42 }];
    foil(P.map((q) => ({ x: X, ux: 1, uy: 0, s: 0, ...q })), { top: [.9, .9, .9], bot: [.9, .9, .9], kB: .5, map: () => map.sw(2) });
  }
  if (t.reng) {   // מנועים על הגוף מאחור: מעטפת ארוכה, שפת כונס מבריקה, מאוורר, פיית פליטה ועמוד קצר אל הגוף
    const e = t.reng, q0 = F(e.at * L), r = e.ed / 2, n = e.elen, X0 = q0.rs + e.gap + r, y0 = q0.zm + e.up * Rz, Z = (s) => e.at * L - yN + (s - .5) * n, rr = (l) => l.map(([s, k, c]) => ({ z: Z(s), r: r * k, c })), eng = () => map.sw(0), sr = lod ? 8 : 22;
    for (const sd of [1, -1]) {
      const X = sd * X0;
      if (lod) {
        rev(X, y0, rr([[0, .9], [.05, .985], [.5, 1], [.82, .88], [1, .7]]), sr, { m: eng });
        rev(X, y0, rr([[0, .9], [.03, .76]]), sr, { inside: 1, c: hex(0xc3cad0) }); disc(X, y0, Z(.03), r * .76, sr, -1, hex(0x2b3036), 22); disc(X, y0, Z(.995), r * .69, 8, 1, dark);
      } else {
        rev(X, y0, rr([[.05, .985], [.018, .95], [.0, .895], [.007, .84], [.04, .81]]), sr, { inside: 1, c: hex(0xc3cad0), d: [0, 0, 7, 0] });
        const out = [[.05, .985], [.15, 1.005], [.45, 1.005], [.68, .96], [.84, .86], [.93, .775]];
        rev(X, y0, rr(out), sr, { m: eng, df: (i, a) => [out[i][0], a, 8, n] });
        rev(X, y0, rr([[.04, .81, hex(0x6d757c)], [.1, .8, hex(0x545c63)], [.16, .81, hex(0x22272c)]]), sr, { inside: 1 });
        disc(X, y0, Z(.155), r * .81, sr, -1, hex(0x5a636b), 20);
        { const sp = [[.06, .012], [.085, .12], [.155, .25]]; rev(X, y0, rr(sp), 14, { c: hex(0x23282d), df: (i, a) => [i / 2, a, 9, 0] }); }
        rev(X, y0, rr([[.93, .775], [.935, .755], [1, .66]]), sr, { c: hex(0x8f979e), d: [0, 0, 7, 0] });
        rev(X, y0, rr([[1, .66], [.94, .63]]), sr, { inside: 1, c: dark }); disc(X, y0, Z(.945), r * .64, 14, 1, dark);
        rev(X, y0, rr([[.94, .3], [1.0, .2], [1.06, .01]]), 10, { c: hex(0x555c63), d: [0, 0, 7, 0] });
      }
      foil([q0.rs * .6, X0 - r * .8].map((x, i) => ({ x: sd * x, y: y0 - .04, z: Z(.2 + i * .04), ch: n * (.62 - i * .06), th: .32, ux: 0, uy: 1, s: 0 })), { top: [.95, .95, .95], bot: [.85, .85, .85], kB: .5, map: () => map.sw(2) });
    }
  }
  if (t.nprop) {   // מדחף באף: חרוט, שני פתחי אוויר, כונס תחתון, פנס וצינור פליטה. הלהבים — מופע מסתובב (fleet.js; n — זוגות להבים)
    const y0 = t.nprop.y, oval = (x, y, a, rx, ry, c, d) => grid(2, (lod ? 6 : 12) + 1, (i, j) => { const h = j / (lod ? 6 : 12) * TAU; return { p: [x + i * rx * Math.cos(h), y + i * ry * Math.sin(h), a - yN], n: [0, 0, -1], m: map.none(), c, d }; });
    rev(0, y0, [[0, .01], [.03, .055], [.1, .11], [.2, .15], [.29, .162]].map(([a, r]) => ({ z: a - yN, r })), lod ? 8 : 18, { m: () => map.sw(1) });
    for (const sd of [1, -1]) oval(sd * .245, y0 + .01, .268, .068, .058, hex(0x0d1013));
    if (!lod) { oval(0, y0 - .225, .268, .085, .04, hex(0x0d1013)); rev(.2, .67, [[1.1, .03], [1.1, .036], [1.42, .036], [1.42, .02]].map(([a, r]) => ({ z: a - yN, r, dy: (1.1 - a) * .25 })), 8, { c: hex(0x6d6a66), d: [0, 0, 7, 0] }); }
    props.push({ x: 0, y: y0, z: .17 - yN, r: t.nprop.r, n: 1 });
  }
  if (t.prop) for (const x of engX) for (const sd of [1, -1]) {   // טורבו־פרופ: מעטפת ארוכה מתחת לכנף, כונס סנטר, צינור פליטה
    const r = t.pn || .62, kp = r / .62; eng.push({ x: sd * x, y: wY(x) - .3 - .62 * r, z: wLE(x) - 2.3 * kp + .22, r: .34, small: 1 }); const y0 = wY(x) - .3, X = sd * x, zF = wLE(x) - 2.3 * kp, zB = wTE(x) + (t.boom ? .6 : 1.6), ns = far ? 6 : lod ? 10 : 18, b2 = () => map.sw(2);
    const Q = (f, k, ky, dy) => ({ z: lerp(zF, zB, f), r: r * k, ry: r * ky, dy: dy * r });
    if (far) rev(X, y0, [Q(0, .6, .7, 0), Q(.1, .86, 1.02, -.1), Q(.5, .95, 1.12, -.1), Q(1, .1, .1, .32)], ns, { m: b2 }); else rev(X, y0, [Q(0, .56, .6, 0), Q(.03, .7, .78, -.03), Q(.1, .86, 1.02, -.1), Q(.25, .95, 1.16, -.16), Q(.5, .95, 1.12, -.1), Q(.75, .75, .8, .05), Q(.93, .4, .42, .25), Q(1, .1, .1, .32)], ns, { m: b2 });
    disc(X, y0, zF, r * .56, ns, -1, dark);
    if (!lod) { rev(X, y0 - .62 * r, [{ z: zF + .28, r: .27, ry: .13 }, { z: zF + .24, r: .3, ry: .16 }, { z: zF + .3, r: .33, ry: .19 }, { z: zF + 1.1, r: .3, ry: .2 }], 12, { m: b2 }); grid(2, 11, (i, j) => { const th = j / 10 * TAU; return { p: [X + i * .26 * Math.cos(th), y0 - .62 * r + i * .12 * Math.sin(th), zF + .275], n: [0, 0, -1], m: map.none(), c: dark }; }); }
    if (!far) rev(X + sd * r * .8, y0 + .1, [{ z: lerp(zF, zB, .55), r: .1 }, { z: lerp(zF, zB, .62), r: .17 }, { z: lerp(zF, zB, .7), r: .15 }], 8, { c: hex(0x4c5359) });
    if (!far) disc(X + sd * r * .8, y0 + .1, lerp(zF, zB, .69), .15, 8, 1, dark);
    if (!lod) { for (const f of [.2, .42]) rev(X, y0, [0, 1].map((i) => { const k = f < .3 ? [.935, 1.12, -.14] : [.955, 1.15, -.13]; return { z: lerp(zF, zB, f) + i * .02, r: r * k[0] * 1.006, ry: r * k[1] * 1.006, dy: k[2] * r }; }), ns, { c: hex(0x59626a) }); }   // תפרי המעטפת
    const zP = zF - .35 * kp;   // חרוט המדחף; הלהבים — מופע נפרד מסתובב (fleet.js)
    rev(X, y0, [{ z: zP - .55 * kp, r: .015 }, { z: zP - .46 * kp, r: .13 * kp }, { z: zP - .25 * kp, r: .24 * kp }, { z: zP + .05, r: .315 * kp }, { z: zF + .02, r: .33 * kp }], far ? 5 : lod ? 8 : 18, { m: b2 });
    props.push({ x: X, y: y0, z: zP - .05, r: t.pr || 1.96 });
    if (winGeo) for (let k = 0; k < 6; k++) {   // בלי הצי — הלהבים חלק מהרשת (החומר דו־צדדי)
      const a = k / 6 * TAU + .3, C = Math.cos(a), D = Math.sin(a), B = [[.25, .1], [.95, .17], [1.8, .14], [1.96, .04]];
      grid(4, 2, (i, j) => { const [q, w] = B[i], e = (j - .5) * 2 * w; return { p: [X + C * q - D * e * .75, y0 + D * q + C * e * .75, zP - .05 + e * .6], n: [0, 0, -1], m: map.none(), c: hex(0x2a2e33) }; });
    }
  }

  // ---- הסנפיר (המיפוי לאטלס — כמו שהיה: s לאורך, h מלמעלה) והמייצבים ----
  const FN = t.fin || (t.ttail ? [32, .185, .64, .07, .285] : [39, .19, .4, .07, .27]);   // [משיכה°, מיתר בשורש, יחס הקצה, סנפירון שדרה, תחילה] — שברי האורך
  const te = t.tailEng, teY = te ? crownAt(.82 * L) + te * .72 : 0;
  const finY0 = t.boom ? wY(engX[0]) - .5 : te ? teY + te * .8 : F(.8 * L).zm + F(.8 * L).rv - (LT ? .1 : .25), fz0 = cz + FN[4] * L, c0 = FN[1] * L, span = t.H - finY0, swp = Math.tan(FN[0] * D2R), ct = c0 * FN[2];
  if (te) {   // המנוע השלישי: צינור ישר דרך בסיס הזנב, על כן שיוצא מהשדרה
    const z0 = .775 * L - yN, z1 = .985 * L - yN, n = z1 - z0, sgt = lod ? 14 : 28, rr = (l) => l.map(([q, k, c]) => ({ z: z0 + q * n, r: te * k, c })), m1 = () => map.sw(1);
    rev(0, teY, rr(lod ? [[0, .95], [.1, 1.02], [.6, 1], [1, .62]] : [[.02, .985], [.08, 1.02], [.3, 1.05], [.6, 1], [.8, .88], [.94, .72]]), sgt, lod ? { m: m1 } : { m: m1, df: (i, a) => [[.02, .08, .3, .6, .8, .94][i], a, 8, n] });
    if (!lod) { rev(0, teY, rr([[.02, .985], [.008, .96], [0, .92], [.004, .88], [.014, .86]]), sgt, { inside: 1, c: hex(0xc3cad0), d: [0, 0, 7, 0] }); rev(0, teY, rr([[.94, .72], [1, .6]]), sgt, { c: hex(0x6d757c), d: [0, 0, 7, 0] }); rev(0, teY, rr([[1, .6], [.95, .55]]), sgt, { inside: 1, c: hex(0x14181c) }); }
    rev(0, teY, rr([[.014, .86], [.12, .8]]), sgt, { inside: 1, c: hex(0x545c63) }); disc(0, teY, z0 + .12 * n, te * .82, sgt, -1, hex(0x3a424a), 22); disc(0, teY, z0 + (lod ? .99 : .955) * n, te * .58, sgt, 1, hex(0x0d1013));
    foil([[crownAt(.79 * L) - 1.1, .5, 0, 1.02], [teY - te * .8, .62, .02, .9]].map(([y, th, a, c]) => ({ x: 0, y, z: z0 + a * n, ch: c * n, th: th * 1.6, ux: 1, uy: 0, s: 0 })), { top: [1, 1, 1], bot: [1, 1, 1], kB: .5, map: m1 });
  }
  const finS = (f) => { const c = lerp(c0, ct, f); return { x: 0, y: finY0 + span * f, z: fz0 + span * f * swp, ch: c, th: c * .1, ux: 1, uy: 0, s: f }; };
  const fZ1 = Math.max(fz0 + c0, fz0 + span * swp + ct);
  const crownFix = (p, q) => { if (q.s <= 0) { const r = F(cl(p[2] + yN, 0, L)); p[1] = Math.min(p[1], r.zm + r.rv - (LT ? .05 : .14)); } return p; };
  const finMap = (sd) => (q, c, u, p) => map.fin(sd < 0, cl((p[2] - fz0) / (fZ1 - fz0), .004, .996), cl((t.H - p[1]) / span, .004, .996));
  if (!t.boom) for (const sd of [1, -1]) {
    const list = [finS(0), finS(.12), finS(.5), finS(.94), finS(1)]; if (far) list.splice(1, 3); else if (lod) list.splice(1, 1);
    list[list.length - 1].th *= .35; list[list.length - 1].z += .12; list[list.length - 1].ch -= .12;
    // סנפירון שדרה: שפת ההתקפה נמשכת קדימה אל הגוף
    const d = finS(0); d.s = -.1; d.z -= FN[3] * L; d.ch += FN[3] * L; d.th *= .8; d.y -= LT ? .04 : .25; list[0] = d;
    foil(list, { top: [1, 1, 1], bot: [1, 1, 1], half: sd, kT: .5, kB: .5, fix: te ? null : crownFix, kind: LT ? 0 : 5, map: finMap(sd) });
  }
  if (t.boom) {   // שתי קורות זנב: מהמנוע אחורה, סנפיר לכל קורה, ומייצב שמחבר ביניהם
    const X = engX[0], zE = L - yN, za = wTE(X) - .5, yb = wY(X) - .28, rf = 1.95, top = t.H, y1 = yb - .1, ns = lod ? 8 : 16;
    for (const sd of [1, -1]) {
      rev(sd * X, yb, [{ z: za - .9, r: .2 }, { z: za, r: .3, ry: .36 }, { z: za + .8, r: .29, ry: .35 }, { z: lerp(za, zE, .6), r: .215, ry: .25, dy: .03 }, { z: zE - .35, r: .14, ry: .17, dy: .05 }, { z: zE - .04, r: .07, ry: .09, dy: .05 }, { z: zE, r: .01, dy: .05 }], ns, { m: () => map.sw(2) });
      const st = (f) => ({ x: sd * X, y: lerp(y1, top, f), z: zE - rf - .12 + 1.0 * f, ch: lerp(rf, 1.12, f), th: lerp(.2, .1, f), ux: 1, uy: 0, s: f }), z0 = zE - rf - .12;
      for (const h of [1, -1]) { const q = st(1); q.th *= .3; q.z += .1; q.ch -= .14; foil(lod ? [st(0), q] : [st(0), st(.5), st(.94), q], { top: [1, 1, 1], bot: [1, 1, 1], half: h, kT: .5, kB: .5, kind: 5, map: (q2, c, u, p) => map.fin(h < 0, cl((p[2] - z0) / 2.2, .01, .99), cl((top - p[1]) / (top - y1), .01, .99)) }); }
      foil([0, 1].map((f) => ({ x: sd * X, y: lerp(yb - .1, yb - .75, f), z: zE - 1.2 + f * .35, ch: lerp(1.05, .55, f), th: .1, ux: 1, uy: 0, s: 0 })), { top: [1, 1, 1], bot: [1, 1, 1], kB: .5, map: () => map.sw(1) });
    }
    foil((lod ? [-1, 1] : [-1, -.5, 0, .5, 1]).map((f) => ({ x: f * X, y: top - .75, z: zE - 1.42, ch: 1.22, th: .13, ux: 0, uy: 1, s: .06 + .8 * Math.abs(f) })), { top: gTop, bot: gBot, kind: 4 });
  } else {
    const tt = t.ttail, hs = HS * t.hs;
    let zl, rc, tcc, sw, y0, xr, dih;
    if (LT) { [rc, tcc, sw, zl, y0] = t.stab; zl -= yN; xr = .04; dih = 0; }
    else if (tt) { zl = fz0 + span * swp - .4; rc = .07 * L; tcc = .04 * L; sw = .05 * L; y0 = t.H - .15; xr = .1; dih = 0; if (t.stab) [rc, tcc, sw] = t.stab; }
    else { zl = cz + .36 * L; rc = .1 * L; tcc = .045 * L; sw = .07 * L; const r = F(zl + yN); y0 = r.zm + r.rv * .15; xr = Math.max(.2, r.rs * .3); dih = 6; }
    const w1 = () => (tt ? map.sw(t.ga ? 2 : 1) : map.none());
    for (const sd of [1, -1]) {
      const q = (f) => ({ x: sd * lerp(xr, hs, f), y: y0 + (hs - xr) * f * Math.tan(dih * D2R) + (tt ? .1 * f : 0), z: zl + sw * f, ch: lerp(rc, tcc, f), th: lerp(rc, tcc, f) * (tt ? .06 : .1), ux: 0, uy: 1, s: LT ? -.1 - f : f });
      const L2 = (lod ? [0, .97] : [0, .5, .95]).map(q), e = q(1); e.z += .25 * tcc; e.ch *= .7; e.th *= .4; L2.push(e);
      foil(L2, { top: tt ? [1, 1, 1] : gTop, bot: tt ? [.9, .9, .9] : gBot, kind: 4, map: w1 });
    }
    if (tt && !far) rev(0, y0, [{ z: zl - .5, r: .02 }, { z: zl - .2, r: .16 }, { z: zl + .5, r: .22, ry: .2 }, { z: zl + rc * .8, r: .17 }, { z: zl + rc + .5, r: .02 }], 8, { m: () => map.sw(1) });
  }

  // תומכות הכנף
  if (t.strut) for (const sd of [1, -1]) { const a = [sd * R * .94, t.zb + .5], b = [sd * HS * .46, wY(HS * .46) - .34 * wT(HS * .46)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), zm = wLE(R) + .32 * t.wc;
    foil([0, 1].map((f) => ({ x: lerp(a[0], b[0], f), y: lerp(a[1], b[1], f), z: zm, ch: .17, th: .075, ux: -(b[1] - a[1]) / l * sd, uy: Math.abs(b[0] - a[0]) / l, s: 0 })), { top: gTop, bot: gBot, kB: .5 }); }
  if (LT) lightGear();

  // ---- כן הנסע: המיקומים כמו שהיו (tyres / legs — מצוירים כמופעים ב-fleet.js); בטורבו־פרופ — הגונדולות בצדי הגוף ----
  const tyres = [], legs = [], [tr, tw] = t.gear.tire, zg = t.zg ? t.zg - yN : cz - .06 * L + t.wc * .55;
  if (t.gear.fixed) for (const [x, r, z] of [[t.gear.main[0][0], tr, zg], [-t.gear.main[0][0], tr, zg], [0, t.gear.nr, 0]]) {   // קבועים: הרגליים והכיסויים ברשת עצמה, ורק הצמיג הוא מופע
    tyres.push({ x, y: r, z, r, w: tw }); legs.push({ x, z, y0: r, y1: r + .3, r: .04, fixed: true });
  } else for (const [gx, nAx, dz = 0] of t.gear.main) for (const sd of [1, -1]) {
    for (let i = 0; i < nAx; i++) for (const dx of [-.42, .42]) tyres.push({ x: sd * gx + dx * tr * 1.25, y: tr, z: zg + dz - (nAx > 1 ? (i - (nAx - 1) / 2) * tr * 2.3 : 0), r: tr, w: tw });
    legs.push({ x: sd * gx, z: zg + dz, y0: tr * .9, y1: t.gear.nac ? wY(gx) - .75 : t.high ? t.zb + .6 : Math.min(wY(gx) - .2, t.zb + 1.4), r: t.gear.r || (t.boom ? .09 : .17), ...(t.gear.k ? { k: t.gear.k } : {}) });
  }
  if (!t.gear.fixed) { const nr = tr * .72, nx = t.gear.nx || .32; for (const x of [nx, -nx]) tyres.push({ x, y: nr, z: 0, r: nr, w: tw * .9 }); legs.push({ x: 0, z: 0, y0: nr, y1: t.zb + .2, r: t.gear.r ? t.gear.r * .8 : .1, ...(t.gear.k ? { k: t.gear.k } : {}) }); }
  function lightGear() {   // מטוס קל: רגלי קפיץ שטוחות, מזלג קדמי וכיסויי גלגלים (הצמיג בולט מתחתם)
    const z1 = t.zg - yN, gx = t.gear.main[0][0], pant = (x, y, z, k) => rev(x, y, (lod ? [[-.4, .02], [-.18, .12], [.2, .1], [.56, .01]] : [[-.42, .01], [-.37, .06], [-.22, .112], [0, .127], [.22, .102], [.45, .045], [.58, .006]]).map(([q, r]) => ({ z: z + q * k, r: r * k, ry: r * k * 1.32, dy: .1 * Math.max(0, q) * k })), lod ? 6 : 12, { m: () => map.sw(2) });
    for (const sd of [1, -1]) {
      const a = [sd * .36, .72], b = [sd * (gx - .06), .3], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      foil([0, 1].map((f) => ({ x: lerp(a[0], b[0], f), y: lerp(a[1], b[1], f), z: z1 - .11 + f * .03, ch: .2 - .07 * f, th: .045, ux: -(b[1] - a[1]) / l * sd, uy: Math.abs(b[0] - a[0]) / l, s: 0 })), { top: [.95, .95, .95], bot: [.8, .8, .8], kB: .5, map: () => map.sw(2) });
      pant(sd * gx, .245, z1, 1);
    }
    pant(0, .21, 0, .88);
    foil([.3, .8].map((y) => ({ x: 0, y, z: -.04, ch: .075, th: .07, ux: 1, uy: 0, s: 0 })), { top: steel, bot: steel, kB: .5 });
  }
  const SP = Array.isArray(t.gear.sponson) ? t.gear.sponson : [.792, .66, 1, .62, .82];
  if (t.gear.sponson) for (const sd of [1, -1]) rev(sd * R * (SP[4] || .82), t.zb + SP[3], [[-2.3, .02], [-1.9, .32], [-1.1, .56], [0, .66], [1.1, .58], [2.0, .3], [2.6, .02]].map(([z, r]) => ({ z: zg + z * SP[2], r: r / .66 * SP[0], ry: r / .66 * SP[1] })), far ? 5 : lod ? 8 : 16, { m: () => map.sw(t.gear.ssw || 2) });
  if (far) for (const l of legs) { const my = tyres.filter((q) => Math.abs(q.x - l.x) < 1.2 && Math.abs(q.z - l.z) < 3.4), lo = (k, f) => f(...my.map((q) => q[k])), x0 = lo('x', Math.min) - .2, x1 = lo('x', Math.max) + .2, z0 = lo('z', Math.min) - my[0].r * .8, z1 = lo('z', Math.max) + my[0].r * .8, yT = my[0].r * 1.9, c = hex(0x15171a); // הגלגלים: תיבה כהה אחת לכל רגל
    for (const [x, n] of [[x0, -1], [x1, 1]]) grid(2, 2, (i, j) => ({ p: [x, i ? yT : 0, j ? z1 : z0], n: [n, 0, 0], m: map.none(), c })); for (const [z, n] of [[z0, -1], [z1, 1]]) grid(2, 2, (i, j) => ({ p: [j ? x1 : x0, i ? yT : 0, z], n: [0, 0, n], m: map.none(), c })); grid(2, 2, (i, j) => ({ p: [l.x + (j ? .2 : -.2), i ? l.y1 : yT, l.z], n: [0, 0, -1], m: map.none(), c: hex(0x8d9499) })); }

  // ---- אנטנות: להבים קטנים על השדרה ובבטן, וכיפת תקשורת ----
  if (!lod && !LT) {
    const blade = (u, up, h, c) => { const r = F(u * L), y = up > 0 ? crownAt(u * L) - .05 : r.zm - r.rv + .05, z = u * L - yN;
      foil([0, 1].map((f) => ({ x: 0, y: y + up * h * f, z: z + f * h * .55, ch: c * (1 - .45 * f), th: .06, ux: 1, uy: 0, s: 0 })), { top: gTop, bot: gTop, kB: .5 }); };
    if (t.ga) { blade(.25, 1, .22, .3); blade(.52, 1, .22, .3); blade(.3, -1, .18, .26); } else { blade(.2, 1, .36, .4); blade(.56, 1, .36, .4); blade(.3, -1, .3, .36); }
    if (t.fw > 3.5) { const a = .66 * L, k = t.fw / 4; bulge(a - 1.3 * k, a + 1.6 * k, -.045, .045, 7, 6, (s, v) => rise(s, .45, .5) * sm((.045 - Math.abs(v)) / .035) * (.26 * k) + .02); }
  }

  // ---- הצללה אפויה ----
  const nv = pos.length / 3, yW = wY(R), zW0 = wLE(R), zW1 = wTE(R);
  for (let k = 0; k < nv; k++) {
    const x = Math.abs(pos[k * 3]), y = pos[k * 3 + 1], z = pos[k * 3 + 2], ny = nor[k * 3 + 1], nx = Math.abs(nor[k * 3]);
    let ao = 1 - .16 * Math.max(0, -ny);
    const inW = sm((z - zW0 + 1.2) / 2.2) * sm((zW1 + 1.2 - z) / 2.2);
    if (x < R * 1.16 && z > zW0 - 2 && z < zW1 + 2) {   // דופן הגוף ליד הכנף: כהה מתחת, מגע רך מעל
      const dy = y - yW; ao *= 1 - inW * nx * (dy < 0 ? .42 * Math.exp(dy / 1.6) + .1 : .3 * Math.exp(-dy / .45));
    }
    const dt = det[k * 4 + 2];
    if (dt === 4 && Math.abs(y - yW) < 6 && z < fz0) {   // הכנף: ליד הגוף, ומעל המנוע (מלמטה)
      ao *= 1 - .34 * Math.exp(-Math.max(0, x - R) / (ny < 0 ? 1.5 : .55));
      if (ny < 0) for (const e of engX) ao *= 1 - .4 * Math.exp(-(((x - e) / (t.eng ? t.ed * .62 : .9)) ** 2));
    } else if (dt === 4) ao *= 1 - .28 * Math.exp(-x / .7);
    if (t.reng && dt !== 4 && dt !== 7 && x < R && z > cz + .16 * L) ao *= 1 - .22 * nx * sm((z - cz - .16 * L) / 1.2) * sm((cz + .34 * L - z) / 1.2);   // הגוף שמול המנועים האחוריים
    if (dt === 5) ao *= 1 - .3 * Math.exp(-Math.max(0, y - finY0 - .2) / .45);
    if (t.eng && y < yW + 2) for (const e of engX) { const d = Math.abs(x - e); if (d < t.ed * .6 && ny > .2 && y < wY(e) + .1 && dt !== 4) ao *= 1 - .38 * ny * sm((z - wLE(e) + 2.2) / 2.4); }
    col[k * 3] *= ao; col[k * 3 + 1] *= ao; col[k * 3 + 2] *= ao;
  }

  const rMid = F(.42 * L), rEnd = F(Lf - .3), lx = R + 1.2;
  const anchors = {
    navL: [-tip[0] - .08, tip[1] + .05, tip[2] + .1], navR: [tip[0] + .08, tip[1] + .05, tip[2] + .1],
    tail: t.boom ? [engX[0], wY(engX[0]) - .2, L - yN + .1] : [0, rEnd.zm, L - yN + .3],
    beaconTop: [0, crownAt(.42 * L) + (t.high ? .75 : .12), .42 * L - yN], beaconBot: [0, rMid.zm - rMid.rv - .25, .42 * L - yN + 2],
    strobeL: [-tip[0] - .08, tip[1] + .05, tip[2] + .4], strobeR: [tip[0] + .08, tip[1] + .05, tip[2] + .4],
    landL: [-lx, wY(lx) - .1, wLE(lx) - .05], landR: [lx, wY(lx) - .1, wLE(lx) - .05],
    nose: [0, legs[legs.length - 1].y1 * .7, -.35],
  };
  if (t.ga) anchors.tail = LT ? [0, 1.32, fz0 + c0 + .05] : [0, rEnd.zm, Lf - yN + .2];
  if (LT) { anchors.beaconTop = [0, t.H + .04, fz0 + span * swp + ct * .5]; anchors.beaconBot = [0, rMid.zm - rMid.rv - .05, t.zg - yN]; }
  const A = (T, a) => new T(a);
  return {
    position: A(Float32Array, pos), normal: A(Float32Array, nor), color: A(Float32Array, col), uv: A(Float32Array, uv), det: A(Float32Array, det), index: A(nv > 65535 ? Uint32Array : Uint16Array, idx),
    tris: idx.length / 3, tyres, legs, props, eng, anchors,
    info: { id, L, span: HS * 2, height: t.H, noseZ: -yN, tailZ: L - yN, wingY: wY, type: TYPES[id], visor: VIS, fold: FOLD },
  };
}

/** THREE.BufferGeometry מהתוצאה של buildPlane (withDet — עם uv ופרטי השיידר של הצי) */
export function planeGeometry(m, withDet = true) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(m.color, 3));
  if (withDet) { g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2)); g.setAttribute('aDet', new THREE.BufferAttribute(m.det, 4)); }
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.computeBoundingSphere();
  return g;
}
export { TYPES, fusShape, doorParam };
