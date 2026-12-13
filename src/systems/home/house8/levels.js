// בית השחקן — 8 הרמות (חוץ ופנים נקנים בנפרד). הנתונים מהמשחק הקודם:
//   · המחירים והמוסך: 027_D3.js HOME_UPGRADE_PRICES / HOME_GARAGE_CAPACITY + 074zz5_house8.js (מחירי הבעלים 6–8: 35,000 / 55,000 / 80,000,
//     D-343) — 0 / 4,200 / 9,000 / 17,000 / 28,000 / 35,000 / 55,000 / 80,000 (סה"כ 228,200) · חניות 1, 2, 4, 5, 7, 8, 10, 12.
//   · השמות והתיאורים: 031_B3_C3_B4_p593.js C3LV[n].he (רמה 8 — "ארמון עם מנחת — 12 חניות", בלי מבנה למסוק: D-373).
//   · מידות הבניינים וצבעיהם: 030_B4.js def('PH1'…'PH8', 'PH7W', 'PH8W', 'STUDIO') — W×D במטרים, קומות, חומר (טיח/אבן), קיר, גג, דלת, מסגרות, תריסים.
//   · הבריכה (מרמה 5), המנחת (רמות 7–8), הדגלים: C3LV[n].pool / pad / flag.
//   · החדרים בכל קומה: 074zz7_home_in_data.js HIN.LV (מלבנים במטרים, 0,0 = הפינה הצפון-מערבית, x מזרחה, y דרומה) והפלטה HIN.PAL.
//     לפי הכללים: "קולנוע ביתי" → "חדר הדגמים" (hobby), "פינת טלוויזיה" → "פינת ישיבה" (lounge, בלי טלוויזיה).

export const PRICES = [0, 4200, 9000, 17000, 28000, 35000, 55000, 80000];
export const GARAGE = [1, 2, 4, 5, 7, 8, 10, 12];
export const MAX_LEVEL = 8;

export const ROOM_NAME = {
  entry: 'מבואה', hall: 'מסדרון ומדרגות', kitchen: 'מטבח', dining: 'פינת אוכל', living: 'סלון', bedroom: 'חדר שינה', guest: 'חדר אורחים',
  dressing: 'חדר הלבשה', bath: 'חדר רחצה', office: 'חדר עבודה', storage: 'מחסן וכלים', game: 'חדר משחקים', gym: 'חדר כושר', hobby: 'חדר הדגמים',
  library: 'ספרייה', trophy: 'חדר הגביעים', display: 'אולם התצוגה', balcony: 'מרפסת', terrace: 'מרפסת גג', lounge: 'פינת ישיבה', studio: 'סטודיו העיצוב',
};

const R = (t, x0, y0, x1, y1, he) => (he ? [t, x0, y0, x1, y1, he] : [t, x0, y0, x1, y1]);

// סגנון הבניינים מבחוץ (030_B4.js). mat: 'render' — טיח, 'stone' — אבן מסותתת. roof: 'gable' / 'hip' / 'flat'
const PH = {
  PH1: { W: 8, D: 8, nf: 1, mat: 'render', wall: '#efe4cf', roof: '#a5533a', door: '#7b4b2a', frame: '#f4efe6', roofType: 'gable' },
  PH2: { W: 10, D: 9, nf: 2, mat: 'render', wall: '#f1e6d0', roof: '#9a4a32', door: '#5d6b3c', frame: '#f4efe6', shut: '#5d6b3c', bal: true, roofType: 'gable' },
  PH3: { W: 12, D: 10, nf: 2, dl: 1, mat: 'stone', wall: '#e3d5b6', roof: '#8a5240', door: '#7b4b2a', frame: '#4a3a2c', shut: '#6d4a2e', bal: true, roofType: 'hip' },
  PH4: { W: 13, D: 10.5, nf: 2, mat: 'render', wall: '#e9e8e2', roof: '#6f6863', door: '#41545e', frame: '#41545e', bal: true, pv: true, roofType: 'hip', slate: true },
  PH5: { W: 15, D: 11, nf: 2, dl: 1, mat: 'render', wall: '#f6f4ef', frame: '#3d464d', shut: '#8d969b', door: '#2f363c', porch: '#3b4248', bal: true, roofType: 'flat', modern: true },
  PH6: { W: 17, D: 12, nf: 2, mat: 'render', wall: '#f4f2ec', frame: '#2f363c', shut: '#8d969b', door: '#2f363c', porch: '#3b4248', bal: true, roofType: 'flat', modern: true, stoneBand: true },
  PH7: { W: 20, D: 12, nf: 2, dl: 1, mat: 'stone', wall: '#e6d7b4', roof: '#7a3f2c', door: '#5a3a24', frame: '#3a2a1c', shut: '#5a3a24', bal: true, roofType: 'hip', grand: true },
  PH7W: { W: 8, D: 10, nf: 2, dl: 1, mat: 'stone', wall: '#e6d7b4', roof: '#7a3f2c', door: '#5a3a24', frame: '#3a2a1c', shut: '#5a3a24', roofType: 'hip' },
  PH8: { W: 18, D: 13, nf: 3, mat: 'render', wall: '#f3ead8', roof: '#8c3b2a', door: '#4a2e1c', frame: '#f8f2e4', plinth: '#cdb98e', bal: true, roofType: 'hip', grand: true, palace: true },
  PH8W: { W: 7, D: 11, nf: 2, dl: 1, mat: 'render', wall: '#f3ead8', roof: '#8c3b2a', door: '#4a2e1c', frame: '#f8f2e4', plinth: '#cdb98e', roofType: 'hip', palace: true },
  STUDIO: { W: 10, D: 8, nf: 1, dl: 1, mat: 'glass', wall: '#eef1f3', roof: '#3c4248', door: '#2b2f36', frame: '#2b2f36', roofType: 'flat', studio: true },
};

// גובה קומה לפי הרמה (רצפה עד רצפה)
export const FLOOR_H = [2.9, 2.9, 3.0, 3.0, 3.2, 3.3, 3.5, 3.6];

// הרמות. site.dx / dz — ההיסט של הבניין מהפינה הצפון-מערבית של המתחם (מטרים); floors — החדרים מ-HIN.LV
export const LEVELS = [
  {
    n: 1, name: 'בית קטן', he: 'בית קטן — חניה אחת ונקודת שמירה, המלתחה', price: PRICES[0], garage: GARAGE[0],
    inside: 'צנוע וחמים — עץ אורן, בד ג׳ינס', insideHe: 'בית קטן — חדר אחד גדול, מטבחון, פינת שינה ומלתחה',
    sites: [{ b: 'H', type: 'PH1', dx: 0, dz: 0, st: null, floors: [[R('kitchen', 0, 0, 3.4, 3.3), R('dining', 0, 3.3, 3.4, 4.8), R('living', 3.4, 0, 8, 4.8), R('bedroom', 0, 4.8, 4.4, 8), R('bath', 4.4, 4.8, 5.8, 8), R('entry', 5.8, 4.8, 8, 8)]] }],
    garden: { fence: 'picket', trees: 9, beds: 3, bench: 1 },
  },
  {
    n: 2, name: 'בית עם חזית', he: 'בית עם חזית — 2 חניות', price: PRICES[1], garage: GARAGE[1],
    inside: 'כפרי — עץ חום, ירוק זית', insideHe: 'שתי קומות: למטה מטבח, סלון ופינת עבודה; למעלה חדר שינה, חדר הלבשה ומרפסת',
    sites: [{ b: 'H', type: 'PH2', dx: 0, dz: 0, st: [4, 5.6, 1.1, 3], floors: [
      [R('kitchen', 0, 0, 3.8, 3.6), R('dining', 0, 3.6, 3.8, 6), R('living', 3.8, 0, 10, 5), R('office', 0, 6, 3.8, 9), R('hall', 3.8, 5, 6.4, 9), R('entry', 6.4, 5, 10, 9)],
      [R('bedroom', 0, 0, 5.4, 4.8), R('lounge', 5.4, 0, 10, 4.8), R('dressing', 0, 4.8, 3.8, 9), R('hall', 3.8, 4.8, 6.4, 9), R('bath', 6.4, 4.8, 10, 9), R('balcony', 3.8, 9, 10, 10.3)]] }],
    garden: { fence: 'hedge', trees: 8, beds: 3, bench: 1, veg: 1 },
  },
  {
    n: 3, name: 'בית גדול וציוד', he: 'בית גדול יותר וציוד — 4 חניות', price: PRICES[2], garage: GARAGE[2],
    inside: 'אבן ועור — אלון כהה, חלודה', insideHe: 'אבן; מחסן ציוד, אי במטבח, חדר עבודה ומרפסת',
    sites: [{ b: 'H', type: 'PH3', dx: 0, dz: 0, st: [3.4, 6.6, 1.1, 3], floors: [
      [R('living', 0, 0, 5, 6), R('dining', 5, 0, 8, 6), R('kitchen', 8, 0, 12, 6), R('entry', 0, 6, 3.2, 10), R('hall', 3.2, 6, 5.8, 10), R('storage', 5.8, 6, 8.6, 10), R('bath', 8.6, 6, 12, 10)],
      [R('bedroom', 0, 0, 5.2, 5.6), R('dressing', 5.2, 0, 8.2, 5.6), R('office', 8.2, 0, 12, 5.6), R('bath', 0, 5.6, 3.2, 10), R('hall', 3.2, 5.6, 5.8, 10), R('guest', 5.8, 5.6, 12, 10), R('balcony', 3.2, 10, 12, 11.2)]] }],
    garden: { fence: 'stone', trees: 7, beds: 2, bench: 1, shed: 1 },
  },
  {
    n: 4, name: 'בית וגינה', he: 'בית וגינה — 5 חניות', price: PRICES[3], garage: GARAGE[3],
    inside: 'בהיר ושקט — אלון אפור, צפחה', insideHe: 'דלת זכוכית לגינה, חדר משחקים, חדר הגביעים ומרפסת',
    sites: [{ b: 'H', type: 'PH4', dx: 0, dz: 0, st: [6.4, 6.6, 1.1, 3.2], floors: [
      [R('kitchen', 0, 0, 4.2, 6), R('dining', 4.2, 0, 7.6, 6), R('living', 7.6, 0, 13, 6), R('office', 0, 6, 3.6, 10.5), R('storage', 3.6, 6, 6.2, 10.5), R('hall', 6.2, 6, 8.8, 10.5), R('entry', 8.8, 6, 13, 10.5)],
      [R('bedroom', 0, 0, 5.4, 6), R('dressing', 5.4, 0, 8.4, 6), R('game', 8.4, 0, 13, 6), R('bath', 0, 6, 3.6, 10.5), R('trophy', 3.6, 6, 6.2, 10.5), R('hall', 6.2, 6, 8.8, 10.5), R('guest', 8.8, 6, 13, 10.5), R('balcony', 6.2, 10.5, 13, 11.7)]] }],
    garden: { fence: 'stone', trees: 8, beds: 4, bench: 2, pergola: 1 },
  },
  {
    n: 5, name: 'בית מלא עם בריכה', he: 'בית מלא עם בריכה — 7 חניות', price: PRICES[4], garage: GARAGE[4],
    inside: 'מודרני — בטון בהיר, פחם וטורקיז', insideHe: 'מודרני; אח בסלון, שולחן ביליארד, יציאה לבריכה, חדר הלבשה צמוד',
    sites: [{ b: 'H', type: 'PH5', dx: 0, dz: 0, st: [3.8, 7, 1.1, 3.4], floors: [
      [R('living', 0, 0, 6, 6.4), R('dining', 6, 0, 9.4, 6.4), R('kitchen', 9.4, 0, 15, 6.4), R('entry', 0, 6.4, 3.6, 11), R('hall', 3.6, 6.4, 6.2, 11), R('game', 6.2, 6.4, 10.6, 11), R('storage', 10.6, 6.4, 12.6, 11), R('bath', 12.6, 6.4, 15, 11)],
      [R('bedroom', 0, 0, 6, 6.4), R('dressing', 6, 0, 9.4, 6.4), R('bath', 9.4, 0, 11.6, 6.4), R('office', 11.6, 0, 15, 6.4), R('guest', 0, 6.4, 3.6, 11), R('hall', 3.6, 6.4, 6.2, 11), R('trophy', 6.2, 6.4, 10.6, 11), R('library', 10.6, 6.4, 15, 11), R('balcony', 3.6, 11, 15, 12.2)]] }],
    pool: { w: 12, d: 4.6 },
    garden: { fence: 'slats', trees: 6, beds: 2, bench: 2, loungers: 2 },
  },
  {
    n: 6, name: 'וילה וסטודיו העיצוב', he: 'וילה עם סטודיו העיצוב — 8 חניות', price: PRICES[5], garage: GARAGE[5],
    inside: 'וילה — שיש בהיר, קטיפה סגולה וזהב', insideHe: 'ספרייה, אולם תצוגה, חדר הלבשה גדול עם קיר נעליים, חדר הדגמים; וסטודיו העיצוב',
    sites: [
      { b: 'H', type: 'PH6', dx: 0, dz: 0, st: [10.6, 7.4, 1.1, 3.4], floors: [
        [R('library', 0, 0, 4.4, 6.8), R('living', 4.4, 0, 10.4, 6.8), R('dining', 10.4, 0, 13.4, 6.8), R('kitchen', 13.4, 0, 17, 6.8), R('office', 0, 6.8, 3.8, 12), R('display', 3.8, 6.8, 8.4, 12), R('storage', 8.4, 6.8, 10.4, 12), R('hall', 10.4, 6.8, 13, 12), R('entry', 13, 6.8, 17, 12)],
        [R('bedroom', 0, 0, 6, 6.8), R('dressing', 6, 0, 10.4, 6.8), R('bath', 10.4, 0, 13, 6.8), R('game', 13, 0, 17, 6.8), R('guest', 0, 6.8, 4.2, 12), R('trophy', 4.2, 6.8, 10.4, 12), R('hall', 10.4, 6.8, 13, 12), R('hobby', 13, 6.8, 17, 12), R('balcony', 10.4, 12, 17, 13.2)]] },
      { b: 'S', type: 'STUDIO', dx: 19, dz: 1.5, st: null, pal: 'S', floors: [[R('studio', 0, 0, 10, 8)]] }],
    pool: { w: 12, d: 4.6 },
    garden: { fence: 'slats', trees: 5, beds: 2, bench: 2, loungers: 3 },
  },
  {
    n: 7, name: 'אחוזה עם מנחת', he: 'אחוזה עם מנחת בחצר — 10 חניות', price: PRICES[6], garage: GARAGE[6],
    inside: 'אחוזה — פרקט אגוז, בורדו וזהב', insideHe: 'אולם כניסה עם מדרגות, ספרייה, חדר הגביעים; ובאגף — אורחים וחדר כושר',
    sites: [
      { b: 'H', type: 'PH7', dx: 0, dz: 0, st: [3.8, 7.2, 1.2, 3.6], floors: [
        [R('living', 0, 0, 6.4, 6.6), R('dining', 6.4, 0, 10.6, 6.6), R('kitchen', 10.6, 0, 15, 6.6), R('library', 15, 0, 20, 6.6), R('entry', 0, 6.6, 5.4, 12, 'אולם הכניסה'), R('trophy', 5.4, 6.6, 10.4, 12), R('office', 10.4, 6.6, 14, 12), R('storage', 14, 6.6, 16, 12), R('bath', 16, 6.6, 20, 12)],
        [R('bedroom', 0, 0, 6.6, 6.6), R('dressing', 6.6, 0, 11, 6.6), R('bath', 11, 0, 13.4, 6.6), R('guest', 13.4, 0, 20, 6.6), R('hall', 0, 6.6, 5.4, 12), R('game', 5.4, 6.6, 11, 12), R('lounge', 11, 6.6, 20, 12), R('balcony', 0, 12, 11, 13.2)]] },
      { b: 'W', type: 'PH7W', dx: 22, dz: 1, st: null, floors: [[R('guest', 0, 0, 8, 5.2, 'סוויטת אורחים'), R('entry', 0, 5.2, 4, 10), R('gym', 4, 5.2, 8, 10)], [R('guest', 0, 0, 8, 10, 'חדר אורחים')]] }],
    pool: { w: 8, d: 4.4 }, pad: true, flags: 2, fountain: true,
    garden: { fence: 'iron', trees: 4, beds: 4, bench: 2, loungers: 2 },
  },
  {
    n: 8, name: 'ארמון עם מנחת', he: 'ארמון עם מנחת — 12 חניות', price: PRICES[7], garage: GARAGE[7],
    inside: 'ארמון — שיש לבן, כחול מלכותי וזהב', insideHe: 'שלוש קומות: אולם, סלון ונשפים; סוויטה ומרפסת; חדר משחקים, כושר ומרפסת גג; באגפים — חדר הדגמים ואולם התצוגה',
    sites: [
      { b: 'W1', type: 'PH8W', dx: 0, dz: 1.4, st: null, floors: [[R('hobby', 0, 0, 7, 7.4), R('entry', 0, 7.4, 7, 11)], [R('guest', 0, 0, 7, 11, 'חדר אורחים')]] },
      { b: 'H', type: 'PH8', dx: 7.2, dz: 0, st: [12.6, 7.6, 1.2, 3.6], floors: [
        [R('living', 0, 0, 7, 7, 'הסלון הגדול'), R('dining', 7, 0, 12.4, 7, 'אולם הנשפים'), R('kitchen', 12.4, 0, 18, 7), R('library', 0, 7, 4.6, 13), R('trophy', 4.6, 7, 9, 13), R('office', 9, 7, 12.4, 13), R('entry', 12.4, 7, 18, 13, 'אולם הכניסה')],
        [R('bedroom', 0, 0, 7, 7, 'הסוויטה'), R('dressing', 7, 0, 11.4, 7, 'סלון ההלבשה'), R('bath', 11.4, 0, 14, 7), R('guest', 14, 0, 18, 7), R('game', 0, 7, 6, 13), R('lounge', 6, 7, 12.4, 13), R('hall', 12.4, 7, 15.2, 13), R('guest', 15.2, 7, 18, 13), R('balcony', 0, 13, 12.4, 14.2)],
        [R('game', 0, 0, 9, 7, 'אולם המשחקים'), R('gym', 9, 0, 14, 7), R('bath', 14, 0, 18, 7), R('terrace', 0, 7, 12.4, 13), R('hall', 12.4, 7, 15.2, 13), R('storage', 15.2, 7, 18, 13)]] },
      { b: 'W2', type: 'PH8W', dx: 25.4, dz: 1.4, st: null, floors: [[R('display', 0, 0, 7, 7.4, 'אולם התצוגה והדגמים'), R('entry', 0, 7.4, 7, 11)], [R('guest', 0, 0, 7, 11, 'חדר אורחים')]] }],
    pool: { w: 12, d: 3.6, front: true }, pad: true, flags: 1, fountain: true,
    garden: { fence: 'iron', trees: 4, beds: 6, bench: 2, loungers: 3 },
  },
];

// הפלטה של הפנים לכל רמה (HIN.PAL) — לשלב הפנים
export const PAL = {
  1: { wall: '#efe4cf', wood: '#a0704a', floor: '#c9a074', tile: '#d8d2c4', fab: '#6f8fae', acc: '#c8653a', rug: '#b9784d', metal: '#9aa3ab', plank: 1 },
  2: { wall: '#f1e6d0', wood: '#8a5a38', floor: '#b98a5e', tile: '#d9d3c3', fab: '#6b8f5e', acc: '#d9a441', rug: '#9b6a3f', metal: '#a0a6aa', plank: 1 },
  3: { wall: '#e3d5b6', wood: '#6b4428', floor: '#9c6b46', tile: '#cfc6b2', fab: '#8a4f3d', acc: '#2f6f6a', rug: '#5d4a3a', metal: '#8e979e', plank: 1 },
  4: { wall: '#ecebe6', wood: '#9c8e78', floor: '#c2b8a6', tile: '#dedcd6', fab: '#41545e', acc: '#e0a43a', rug: '#7d8a91', metal: '#b0b6bb', plank: 1 },
  5: { wall: '#f6f4ef', wood: '#5b5550', floor: '#d9d4cb', tile: '#e9e7e2', fab: '#2f363c', acc: '#1f9aa6', rug: '#3c454c', metal: '#c5cbd0', plank: 0 },
  6: { wall: '#f4f2ec', wood: '#4a3a2e', floor: '#e3dccf', tile: '#efebe3', fab: '#5a4a7a', acc: '#c9a24a', rug: '#6a5a8a', metal: '#d6d0c2', plank: 0 },
  7: { wall: '#e6d7b4', wood: '#4e2e1a', floor: '#7a4a2a', tile: '#e2d9c4', fab: '#6e1f2f', acc: '#c9a24a', rug: '#7a2a35', metal: '#c9b27a', plank: 1 },
  8: { wall: '#f3ead8', wood: '#3a2416', floor: '#efe6d4', tile: '#f4efe4', fab: '#1f2a55', acc: '#d4af37', rug: '#8c2a2a', metal: '#d4af37', plank: 0, marble: 1 },
  S: { wall: '#eef1f3', wood: '#3c4248', floor: '#cfd4d6', tile: '#dfe3e5', fab: '#2b2f36', acc: '#f08a2c', rug: '#3a3f46', metal: '#c5cbd0', plank: 0 },
};

export const buildingType = (t) => PH[t];
export const level = (n) => LEVELS[Math.max(1, Math.min(MAX_LEVEL, n | 0)) - 1];
// מחיר השדרוג לרמה n (המחיר של הרמה עצמה)
export const priceOf = (n) => PRICES[Math.max(1, Math.min(MAX_LEVEL, n | 0)) - 1];
