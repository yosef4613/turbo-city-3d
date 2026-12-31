// הבתים שקונים כדי לגור בהם (r9-homes) — הקטלוג היחיד. נתונים בלבד: בלי three, בלי DOM ובלי ייבוא.
// להוסיף בית: שורה כאן, וקובץ פנים ‎city/rooms/casa_<שם>.js (casa_common.js · house). כל השאר — הדלת, השלט, הגינה, החנייה, השינה, המפה והטלפון — נבנה מכאן.
//   price — ₪ · chapter — הפרק שפותח את הקנייה (או ה-XP, כמו בנכסים) · door — אמצע הדלת על הקיר והכיוון החוצה, בעולם
//   מסגרת הדלת, לכל המידות שלמטה: x — ימינה כשנכנסים, z — החוצה מהדלת (אל הרחוב), במטרים. אותם צירים כמו בפנים (שם פנימה = z שלילי)
//   lot — מגרש באי הדקל · size — כמה מטרים הבית מבחוץ [x0, z0, x1, z1] · rise — גובה הסף מעל הקרקע
//   post — השלט · stalls — חניות [x, z, כיוון] (0 — החרטום אל הבית) · dock — המזח (shared/villa_boats.js) · wake — איפה קמים · deck — מרפסת אמיתית (rooms/homes.deck.js)
//   view — הנוף מהחלונות, לפי קומה: {storey, side, x, z, y} · yard — מה שעומד בחצר (rooms/homes.place.js)
export const HOMES = [
  {
    id: 'casa_fisher', name: 'בית הדייגים', kind: 'בית קטן', area: 'נמל האי', price: 2400, chapter: 2, icon: '⚓', rooms: ['סלון ומטבח', 'חדר שינה', 'פינת רשתות'],
    text: 'בית לבן עם רעפים אדומים, חמש דקות הליכה מהסירות. קטן, חם, וריח של ים.', feats: ['אח', 'מטבח', 'פינת רשתות'],
    door: { wx: 463.31, wz: 1847.95, nx: -0.3838, nz: 0.9234 }, size: [-3.3, -8.6, 5, 0], color: '#2f6b57', wood: '#3f7f68', trim: '#f4f1e8', post: [2.7, 3.2], stalls: [[-5.4, 0.4, 0]],
    wake: { room: 'sleep', at: [-0.75, -6.9], yaw: 3.14, storey: 0 }, view: [{ storey: 0, side: 'n', x: 1, z: -9, y: 1.7 }],
    yard: [['path', 0, 1.6, 1.5, 3.2], ['flora', -2.1, 0.9, 1.7, '#d4568c'], ['flora', 3.4, 0.9, 1.8, '#f2b63c'], ['crates', 5.9, -1.4], ['net', 5.7, -4.2], ['seat', 2.3, 0.95]],
  },
  {
    id: 'casa_hills', name: 'וילת הנוף', kind: 'וילה', area: 'הגבעות', price: 28000, chapter: 4, icon: '⛰', rooms: ['סלון נוף', 'מטבח', 'ספרייה', 'קומת שינה', 'מרפסת גג'],
    text: 'שתי קומות בראש דרך הגבעה, ומרפסת גג שרואים ממנה את כל העיר עד הגשר האדום.', feats: ['טלסקופ על המרפסת', 'אח', 'ספרייה', 'מנגל בגינה'],
    door: { wx: 3400.8, wz: 591.8, nx: 0.1382, nz: -0.9904 }, size: [-8.7, -12.5, 8.7, 0], color: '#5a3b26', wood: '#8a5a34', trim: '#e9dfc9', post: [4.6, 6.6], stalls: [[-6.2, 7.2, 1.57], [-6.2, 10.2, 1.57]],
    wake: { room: 'master', at: [5.5, -8], yaw: 1.57, storey: 1 }, view: [{ storey: 0, side: 'e', x: 9.4, z: -8, y: 2.6 }, { storey: 1, side: 'e', x: 9.4, z: -8, y: 6 }],
    deck: {
      r: [-8.35, -3.3, 8.35, -0.4], y: 3.5, at: [0.6, -2.3], back: { room: 'landing', at: [0.9, -4.7], yaw: 0, storey: 1 },
      items: [['scope', 7.1, -1.3], ['sofa', 3.7, -2.75, 0], ['table', 3.7, -1.5], ['plant', -7.8, -0.9], ['plant', 1.9, -2.9], ['lamp', 5.2, -2.9], ['dining', -4.2, -1.85]],
      acts: [{ id: 'scope', at: [6.4, -1.4], text: 'להביט בטלסקופ', sub: 'העיר, הים והגשר האדום', scope: [7.6, -1.3] }],
    },
    yard: [['path', 0, 3.6, 2.2, 7.2], ['gate', 0, 7.4, 2.6], ['hedge', -3.4, 7.4, 4, 0.7], ['hedge', 3.9, 7.4, 4.8, 0.7], ['flora', -2.6, 1, 2.6, '#8c6fd0'], ['flora', 2.6, 1, 2.6, '#f2b63c'], ['grill', 7.2, 3.4], ['seat', 5.2, 2.2], ['cypress', -8.2, 2.4], ['cypress', 8.4, 6]],
  },
  {
    id: 'casa_water', name: 'וילת המזח', kind: 'וילה על המים', area: 'אי הדקל', price: 45000, chapter: 5, icon: '🌊', rooms: ['סלון ים', 'מטבח', 'חדר השייט', 'קומת שינה', 'מזח'],
    text: 'וילה לבנה באי הדקל: מהסלון יוצאים אל הבריכה, ומהבריכה אל המזח שלך. היאכטה באה עם הבית.', feats: ['מזח ויאכטה', "ג'קוזי במרפסת", 'אקווריום', 'חדר שייט'],
    door: { wx: 380.88, wz: 1464.51, nx: -0.9993, nz: 0.0376, y: 2.6 }, size: [-7.3, -5.6, 5, 0], lot: 0, color: '#a87647', wood: '#a87647', trim: '#fcfaf5', post: [3.3, 2.3], stalls: [[-6, 2.7, 0]], dock: 'villa0',
    wake: { room: 'master', at: [-0.55, -5.0], yaw: 0, storey: 1 }, view: [{ storey: 0, side: 'n', x: -2, z: -5.8, y: 1.9 }, { storey: 1, side: 'n', x: -2, z: -6.2, y: 5 }],
    sea: { x: -0.7, z: -5, sill: 2.1, to: { room: 'living', at: [-2, -5.2], yaw: Math.PI } },
    yard: [['flora', 2.1, 0.75, 1.3, '#ec8fb2']],
  },
];
export const HOME = new Map(HOMES.map((h) => [h.id, h]));
/** מגרשים באי הדקל שהשער שלהם פתוח (island/villas.js, island/index.js) */
export const OPEN_LOTS = new Set(HOMES.filter((h) => h.lot != null).map((h) => h.lot));
export const SELL_BACK = 0.75;
/** מסגרת הדלת → עולם: x ימינה כשנכנסים, z החוצה */
export const homeXZ = (h, x, z) => { const d = h.door; return [d.wx + d.nz * x + d.nx * z, d.wz - d.nx * x + d.nz * z]; };
/** הכיוון (0 = צפון, עם כיוון השעון) של מי שנכנס בדלת */
export const homeHeading = (h) => (Math.atan2(-h.door.nx, h.door.nz) + Math.PI * 2) % (Math.PI * 2);
export const ils = (n) => '₪' + Math.round(n).toLocaleString('en-US');
