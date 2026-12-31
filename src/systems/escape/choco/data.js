// "המתכון האבוד": הנתונים של החידות — מספרים, מקומות וצבעים. הציור (set.js), המשחק (game.js) והבדיקה (tests/escape/choco.mjs) קוראים מכאן.
export const PI = Math.PI;
export const CUBE = { x: 3.9, z: -2.5, turns: 2 };                               // כמה דחיפות עד שהיא מסתכלת על הדלת
export const SHAPES = ['car', 'bean', 'key', 'cubes'], SHAPE_NAME = { car: 'המכונית', bean: 'פול הקקאו', key: 'המפתח השוודי', cubes: 'הקוביות' };
export const TABLE = { x: 1.6, z: -13.7, xs: [-1.5, -0.5, 0.5, 1.5] };          // השקעים, משמאל לימין: לפי SHAPES
export const MOLDS = { bean: [-6.2, -12.7], car: [7.2, -11.4], cubes: [-2.4, -18.4], key: [6.9, -17.6] };
export const PEEK = [-12.0, -7.75], KID = { x: -14.7, z: -7.75, yaw: PI / 2 };
// המסוע: 0 ימינה (מזרח), 1 פנימה (צפון), 2 שמאלה, 3 החוצה. כל לחיצה מסובבת צעד אחד
export const NET = {
  start: [12.4, -12.6], y: 0.8, init: [0, 2, 0, 3], want: [1, 0, 1, 0],
  nodes: [[14.6, -12.6], [14.6, -15.6], [17.8, -15.6], [17.8, -18.6]],
  next: [{ 0: ['jump', 18.6, -12.6], 1: 1 }, { 0: 2, 3: 0 }, { 0: ['feather', 21.3, -15.6], 1: 3, 2: 1 }, { 0: ['end', 21.7, -18.6], 3: 2 }],
  desk: [[13.0, -10.4], [14.5, -10.4], [16.0, -10.4], [17.5, -10.4]], colors: ['#e5392c', '#f2b705', '#2a7fd0', '#2fa35a'], names: ['האדום', 'הצהוב', 'הכחול', 'הירוק'],
};
export const WRAPS = [['אדום', '#d0342a'], ['צהוב', '#f2b705'], ['כחול', '#2a62c8']];
export const ROW = { x: 16.9, dx: -0.68, z: -24.25, y: 0.92, seq: [0, 1, 2, 0, 1, 2, 0, 1, 2], open: [4, 7, 8], rolls: [[15.4, -22.5], [13.9, -22.5], [12.4, -22.5]] };
export const CLAW = { x: 20.9, z: -23.7, w: 4.2, items: [['duck', 19.35, 'ברווז גומי'], ['boot', 20.1, 'מגף'], ['gift', 20.85, 'קופסה ריקה'], ['star', 21.6, 'הגליל עם הכוכב'], ['ball', 22.35, 'סוכריית ענק']], stand: [20.9, -21.7] };
export const TAPS = { x: [-15.0, -13.3, -11.6, -9.9], z: -35.75, dest: { horn: -14.2, bubbles: -12.4, shower: -10.7, funnel: -6.3 }, map: ['shower', 'funnel', 'horn', 'bubbles'], lane: [2.3, 1.45, 1.87, 2.7], up: 3.1, funnelY: 2.35 };
// העוגיות: חמש שורות, בכל שורה שלושה צבעים. seq — הסדר שעל השלט
export const HOP = { x: [-6.15, -5.15, -4.15, -3.15, -2.15], z: [-31.6, -30.0, -28.4], start: [-7.75, -30], end: [-0.75, -30], seq: [1, 2, 0, 1, 2], rows: [[0, 1, 2], [2, 0, 1], [1, 2, 0], [2, 0, 1], [0, 1, 2]] };
export const BOIL = { x: 10, z: -39.6, r: 3.1, mouth: [10, -35.3], nose: [10, 2.95, -36.05] };
export const FOOD = [['cocoa', 3.2, -26.0, 'שק קקאו'], ['pickle', 5.4, -25.6, 'מלפפון חמוץ'], ['milk', 7.6, -25.6, 'כד חלב'], ['shoe', 12.4, -25.6, 'נעל'], ['honey', 14.6, -25.6, 'צנצנת דבש'], ['broc', 16.8, -26.0, 'ברוקולי']];
export const NEED = ['cocoa', 'milk', 'honey'], FEATHER = [15.6, -35.0];
// הקוביות המחייכות: חדר, מקום, גובה, שם, ומה היא אומרת
export const CUBES = [
  ['shop', -5.4, -1.0, 0.0, 'קוקו', 'חשבתי שאף אחד לא יסתכל בפינה.'],
  ['hall', 5.2, -9.05, 0.0, 'מרירי', 'אני לא מרירה. אני 70 אחוז.'],
  ['hall', -15.3, -22.9, 0.0, 'נמסה', 'חם פה, ליד המפל. אני קצת פחות מרובעת.'],
  ['pack', 11.0, -24.2, 0.0, 'עטופי', 'חיכיתי לנייר. נגמר לי הנייר.'],
  ['pack', 23.2, -9.0, 0.0, 'חלבי', 'ספרתי 12 קופסאות. או 4, שלוש פעמים.'],
  ['pipes', -15.2, -25.0, 0.0, 'קרמל', 'אני דביקה. אל תגיד שלא אמרתי.'],
  ['boiler', 18.9, -42.8, 0.0, 'לבנה', 'אני ישנה כאן כי הוא מחמם. והוא גם שר. בערך.'],
];
export const PUZZLES = ['cube', 'steps', 'molds', 'belts', 'wrap', 'claw', 'taps', 'hop', 'feed', 'tickle'], PIECES = 8;
export const ROOM_OF = { cube: 'shop', steps: 'hall', molds: 'hall', belts: 'pack', wrap: 'pack', claw: 'pack', taps: 'pipes', hop: 'pipes', feed: 'boiler', tickle: 'boiler' };
export const ENTRY = { shop: { x: 0, z: -1.9, yaw: 0 }, hall: { x: 3.0, z: -8.4, yaw: -0.4 }, pack: { x: 11.3, z: -9.6, yaw: 1.2 }, pipes: { x: -14.4, z: -25.6, yaw: 0.5 }, boiler: { x: 1.6, z: -30, yaw: 0.9 } };
// החותמת על דלת האולם ועל הדלתות הנעולות
export const LOCKS = [['toPack', 'molds', 10, -9.6], ['toPipes', 'claw', -14.4, -24], ['toBoiler', 'hop', 0, -30]];
// המזהה של שורה מדוברת: דובר + חתימה של הטקסט. הרשימה להקלטה: docs/v2/r9-escape-easy.md (node tests/escape/choco_lines.mjs)
const WHO = { 'נחי': 'kid', 'לוי השוקולטייר': 'levi', 'הדוד הגדול': 'dud' };
export const lineId = (who, text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return `choco.${WHO[who] || 'cube'}.${h.toString(36)}`; };
