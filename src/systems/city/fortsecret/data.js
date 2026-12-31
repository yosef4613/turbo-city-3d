// "סוד המבצר" (r9-escape-hard) — הנתונים וההיגיון של 13 החידות, בלי three ובלי העולם. tests/escape/fort_logic.mjs בודק שלכל אחת יש תשובה אחת.
// המסגרת: (a, b) של shared/fortress.js — a אל הארמון והעיר, b ימינה משם. התוכנית: docs/v2/r9-escape-hard.md
import { FORT, CISTERN, TOWERS, HT, STORES, PALACE } from '../../../shared/fortress.js';

export const Y = FORT.top, F = CISTERN.y, W0 = Y - 10.35;      // רצפת המפעל הסמוי: בגובה הקו העתיק
export const MODES = { hard: { name: 'קשה' }, vhard: { name: 'קשה מאוד' } };

// ---------- שבעת סימני הבנאים (קו, 0–100) ----------
export const SIG = [
  { n: 'קשת', d: 'M14 88V52a36 36 0 0 1 72 0V88H66V54a16 16 0 0 0-32 0V88Z' },
  { n: 'דלי', d: 'M20 36H80L70 90H30ZM27 36a23 23 0 0 1 46 0' },
  { n: 'פטיש', d: 'M18 16H64V42H18ZM64 22L84 29 64 36M41 42V92' },
  { n: 'סולם', d: 'M32 8V92M68 8V92M32 26H68M32 50H68M32 74H68' },
  { n: 'גלגל', d: 'M50 10a40 40 0 1 0 .1 0M50 38a12 12 0 1 0 .1 0M50 10V38M50 62V90M60 44L85 30M40 56L15 70M40 44L15 30M60 56L85 70' },
  { n: 'מפתח', d: 'M50 8a17 17 0 1 0 .1 0M50 42V92M50 74H70M50 88H70' },
  { n: 'כד', d: 'M36 10H64M42 10V26C16 40 18 72 38 90H62C82 72 84 40 58 26V10M36 32C20 24 14 36 24 46M64 32C80 24 86 36 76 46' },
];
export const [ARCH, BUCKET, HAMMER, LADDER, WHEEL, KEY, JAR] = [0, 1, 2, 3, 4, 5, 6];

// ---------- 1. השער ----------
export const STONES = [{ s: LADDER, w: 1 }, { s: BUCKET, w: 2 }, { s: HAMMER, w: 3 }, { s: ARCH, w: 5 }, { s: JAR, w: 8 }], GATE_W = 12, HOOKS = 3;
export const SCALES = [[[BUCKET], [LADDER, LADDER]], [[BUCKET, BUCKET], [HAMMER, LADDER]], [[ARCH], [BUCKET, HAMMER]], [[WHEEL, LADDER], [ARCH, HAMMER]], [[JAR, LADDER], [WHEEL, BUCKET]], [['gate'], [WHEEL, ARCH]]];

// ---------- 2. התוכנית: 9 שברים. tile = איזה שבר עכשיו במקום, rot = רבעי סיבוב ----------
export const PLAN0 = { tile: [4, 7, 0, 8, 2, 5, 3, 6, 1], rot: [1, 3, 2, 0, 2, 1, 3, 1, 2] };
export const planDone = (p) => p.tile.every((t, i) => t === i) && p.rot.every((r) => r % 4 === 0);

// ---------- 3. המחסנים ----------
export const GOODS = ['שמן', 'דבש', 'תמרים', 'תבואה', 'מים', 'עצים', 'חבלים', 'ריק'];
export const ROOMS = [4, 5, 7, 3, 0, 1, 2, 6]; // 8 תגים: הסדר על המתלה בהתחלה
export const storeRules = [ // p[g] — מספר החדר של כל סחורה
  { t: 'השמן, הדבש והתמרים עמדו בחדרים שיש להם גג.', f: (p) => [p[0], p[1], p[2]].every((r) => r >= 4 && r <= 6) },
  { t: 'הדבש והשמן לא היו שכנים.', f: (p) => Math.abs(p[0] - p[1]) > 1 },
  { t: 'בין התבואה לשמן היו בדיוק שני חדרים.', f: (p) => Math.abs(p[3] - p[0]) === 3 },
  { t: 'המים עמדו באחד מקצות השורה.', f: (p) => p[4] === 1 || p[4] === 8 },
  { t: 'החבלים והתבואה לא היו שכנים של המים.', f: (p) => Math.abs(p[4] - p[6]) > 1 && Math.abs(p[4] - p[3]) > 1 },
  { t: 'הדבש היה בין העצים לבין החבלים. לא בהכרח צמוד.', f: (p) => (p[5] - p[1]) * (p[6] - p[1]) < 0 },
  { t: 'החדר הריק היה שכן של העצים, ולא של המים.', f: (p) => Math.abs(p[7] - p[5]) === 1 && Math.abs(p[7] - p[4]) > 1 },
];
export const storesSolved = (hooks) => { if (hooks.some((g) => g == null)) return false; const p = []; hooks.forEach((g, i) => { p[g] = i + 1; }); return storeRules.every((r) => r.f(p)); };
export const EMPTY_ROOM = 3, DW = (STORES.a1 - STORES.a0) / STORES.n, roomA = (n) => STORES.a0 + (n - 0.5) * DW;

// ---------- 4. אש על החומה: לפי סדר ההליכה סביב. x — עצים, הלוח: סכום שני השכנים ----------
export const FIRES = [1, 3, 2, 2, 1], FIRE_SUM = 9, BROKEN = 1;
export const RING = [0, 1, 4, 3, 2].map((i) => TOWERS[i]); // מגדלי החומה סביב
export const plaque = (i) => FIRES[(i + 4) % 5] + FIRES[(i + 1) % 5];
export const FIRE_AT = RING.map(([a, b], i) => (i === 0 ? { a: a + HT + 1.5, b: 0, da: -1, db: 0 } : { a, b: b - Math.sign(b) * (HT + 1.5), da: 0, db: Math.sign(b) }));

// ---------- 5. הקו העתיק: main — הבור, side — הבריכה הצדדית ----------
export const SIDE_MAX = 12, OVER = 9, TARGET = 7.5;
export const VALVES = [{ s: BUCKET, act: 'drain', name: 'דלי', text: 'מרוקן את הבור', w: 'לרוקן' }, { s: LADDER, act: 'join', name: 'סולם', text: 'מחבר את הבריכה לבור', w: 'לחבר' }, { s: JAR, act: 'fill', name: 'כד', text: 'ממלא את הבריכה הצדדית', w: 'למלא' }]; // לא לפי סדר הפתרון
export function valve(st, act) { let { main, side } = st; if (act === 'fill') side = SIDE_MAX; else if (act === 'drain') main = 0; else { const m = (main + side) / 2; main = side = m; } const over = main > OVER; if (over) main = OVER; return { main, side, over }; }
export const levelY = (l) => F + 0.42 + l * 0.925;             // 7.5 → הקו הלבן שעל הקיר (F + 7.36)

// ---------- 6. אבן הראשה: r — הסימן מימין, l — משמאל, w — עובי, key — ראשה ----------
export const VOUS = [{ r: 0, l: 1, w: 1 }, { r: 2, l: 0, w: 3 }, { r: 1, l: 5, w: 2 }, { r: 0, l: 1, w: 3 }, { r: 6, l: 0, w: 2 }, { r: 0, l: 1, w: 2, key: 1 }, { r: 0, l: 2, w: 1 }, { r: 1, l: 0, w: 3 }];
export const SPRING = { r: JAR, l: KEY }, ARCH_N = 7;
export function archCheck(seq) { // null — שלמה; אחרת מה לא בסדר
  if (seq.length < ARCH_N || seq.some((k) => k == null)) return 'חסרות אבנים. הקשת לא נסגרת';
  let m = SPRING.r; for (const k of seq) { if (VOUS[k].r !== m) return 'יש מקום שבו שני סימנים שונים נפגשים'; m = VOUS[k].l; }
  if (m !== SPRING.l) return 'האבן האחרונה לא מתאימה לסימן שבקיר'; if (!VOUS[seq[3]].key) return 'באמצע חייבת לעמוד אבן הראשה';
  for (let i = 0; i < 3; i++) if (VOUS[seq[i]].w !== VOUS[seq[6 - i]].w) return 'הקשת נוטה הצידה: העובי משני הצדדים לא שווה'; return null;
}

// ---------- 7. השולחן של השמש: 8 תחנות פנס, 0 = צפון, עם כיוון השעון ----------
export const DIRS = ['צפון', 'צפון־מזרח', 'מזרח', 'דרום־מזרח', 'דרום', 'דרום־מערב', 'מערב', 'צפון־מערב'];
export const RELIEF = { 0: WHEEL, 2: HAMMER, 4: JAR, 6: ARCH }, SUN_CODE = [HAMMER, JAR, ARCH];

// ---------- 8. ההד ----------
export const PIPES = [12, 18, 9, 15, 21, 6], STEP = 3, BLOCK = { pipe: 4, at: 12 };
export const echoOf = (i) => (i === BLOCK.pipe ? BLOCK.at : PIPES[i]) / STEP;

// ---------- 9. תשע מידות. t — הזמן; g[i] = {cap, top} — כמה נשאר למעלה ----------
export const CLOCKS = [4, 7], NINE = 9;
export const clock0 = () => ({ top: [0, 0], open: false, tank: 0 });
export const clockFlip = (s, i) => { const top = s.top.slice(); top[i] = CLOCKS[i] - top[i]; return { ...s, top }; };
/** מחכים עד שאחד השעונים נגמר: כמה מידות עברו */
export const clockNext = (s) => { const L = s.top.filter((v) => v > 0); return L.length ? Math.min(...L) : 0; };
export const clockRun = (s, d) => ({ ...s, top: s.top.map((v) => Math.max(0, v - d)), tank: s.open ? s.tank + d : s.tank });

// ---------- 10. היחס: slots = [ידית, ציר א, ציר ב, תוף] ----------
export const GEARS = [8, 12, 16, 28, 32, 36, 24], FOUND = 24, D1 = 40, D2 = 44, RATIO = 4;
export function gearCheck(s) {
  if (s.some((g) => !g)) return 'חסר גלגל על אחד הצירים'; const [a, b, c, d] = s; if (a + b < D1) return 'הזוג הראשון לא נוגע'; if (a + b > D1) return 'הזוג הראשון נתקע: גדול מדי'; if (c + d < D2) return 'הזוג השני לא נוגע'; if (c + d > D2) return 'הזוג השני נתקע: גדול מדי';
  const r = (b * d) / (a * c); return Math.abs(r - RATIO) < 1e-9 ? null : `התוף הסתובב פעם אחת בכל ${Math.round(r * 100) / 100} סיבובי ידית`;
}

// ---------- 11. שלושה אורות. החורים במפה: מקומות אמיתיים ----------
export const MAP_BOX = { x0: -150, x1: 4150, z0: -1150, z1: 3850 };
export const HOLES = [[3480, 409, 'המבצר'], [207, 2050, 'המגדלור'], [1935, 1741, 'מגדל השעון'], [2163, 1920, 'מגדל הרקיע'], [1250, 2800, 'הנמל'], [2260, 1143, 'הקניון'], [1900, 3353, 'שדה התעופה'], [3309, 3381, 'היכל התערוכות'], [430, 1360, 'אי הדקל'], [1420, 1330, 'גשר התאומים'], [2050, -762, 'מצפה הרכס'], [546, 1068, 'פנס המפרץ'], [929, 1650, 'הטיילת'], [3750, 2650, 'הספארי']];
export const PEGS = [{ t: 'אני עומד מעל כולם, ומכאן יוצאים כל החבלים', h: 0 }, { t: 'האור שמחכה לאוניות', h: 1 }, { t: 'ארבע פנים, ואותה שעה', h: 2 }, { t: 'הענן נוגע בי, והמים רוקדים לרגליי', h: 3 }];

// ---------- 12. מים לשלושה: מחלק 0 שמאלה · 1 חצי · 2 ימינה ----------
export const SPLIT = [[1, 2], ['A', 3], [3, 'C'], ['A', 4], ['B', 'C']], NEED = { A: 4, B: 6, C: 6 }, SPLIT0 = [2, 0, 2, 0, 0];
export function flows(st) { const f = [16, 0, 0, 0, 0], o = { A: 0, B: 0, C: 0 }, e = []; for (let i = 0; i < 5; i++) { const v = f[i], p = [[v, 0], [v / 2, v / 2], [0, v]][st[i]]; SPLIT[i].forEach((t, j) => { e.push([i, j, p[j]]); if (typeof t === 'number') f[t] += p[j]; else o[t] += p[j]; }); } return { f, o, e }; }
export const flowOk = (st) => { const { o } = flows(st); return o.A === NEED.A && o.B === NEED.B && o.C === NEED.C; };

// ---------- 13. שולחן החותמות ----------
export const SEALS = [ // place — איפה נמצא; at — המקום בדגם
  { s: LADDER, place: 'מגדל התצפית', at: [-56, 2], t: 'מעליי רק שמיים.' }, { s: HAMMER, place: 'בית המפקד', at: [21, 19], t: 'אני גבוה מהקשת.' }, { s: JAR, place: 'המחסנים', at: [-17, 18], t: 'בין הסולם לביני יש חותם אחד.' },
  { s: ARCH, place: 'השער', at: [14, -36], t: 'אני גבוה מהדלי.' }, { s: BUCKET, place: 'בור המים', at: [-13, -23], t: 'בין הכד לביני יש חותם אחד.' }, { s: WHEEL, place: 'חדר הגלגלים', at: [36, -20], t: 'ממני המים יוצאים אל המפתח.' },
];
export const OUTLET = { s: KEY, place: 'הארמון', at: [75.5, 0] };
export const ORDER = [LADDER, HAMMER, JAR, ARCH, BUCKET, WHEEL, KEY];
export const orderOk = (o) => { const i = (s) => o.indexOf(s); return i(LADDER) === 0 && Math.abs(i(JAR) - i(LADDER)) === 2 && Math.abs(i(BUCKET) - i(JAR)) === 2 && i(HAMMER) < i(ARCH) && i(ARCH) < i(BUCKET) && i(WHEEL) === o.length - 2 && i(KEY) === o.length - 1; };
/** seat[i] — איזה חותם בשקע i (לפי SEALS), to[s] — לאיזה סימן החץ של חותם s מצביע */
export function sealsOk(seat, to) { return SEALS.every((q, i) => seat[i] === q.s) && ORDER.slice(0, -1).every((s, i) => to[s] === ORDER[i + 1]); }

// ---------- שבעת סימני הבנאים שחרוטים במבצר (לגביע הנסתר) ----------
export const MARKS = [ // a, b, y, הכיוון שאליו הסימן פונה, הסימן
  { a: 19.9, b: -32.95, y: Y, d: [0, 1], s: ARCH }, { a: -34.8, b: 16.0, y: Y, d: [0, 1], s: JAR, dy: 1.0 }, { a: -51.75, b: 4.6, y: Y, d: [1, 0], s: LADDER }, { a: 27.6, b: 14.4, y: Y, d: [-1, 0], s: HAMMER },
  { a: -36.4, b: -12.46, y: Y - 4.56, d: [0, -1], s: BUCKET }, { a: 22, b: -32.95, y: W0, d: [0, 1], s: WHEEL }, { a: 87.3, b: 3.2, y: PALACE.low.y, d: [1, 0], s: KEY },
];
export const ZONES = ['המבצר', 'בור המים', 'המפעל', 'הארמון'];
export const TOTAL = 13, NAME = 'סוד המבצר';
