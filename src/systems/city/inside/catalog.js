// פנים — הקטלוג: לכל מותג בעיר (city/shops.js · buildShopMap — 630 חנויות) איזה חדר נפתח, מה נמכר ובכמה, ומה המוכר אומר.
// המלאי והמחירים מהמשחק הקודם (UNIQUE_SHOP_STOCK, 028_C2_D2_D3_p332 · ISHOP 074zzP · SHOP_CATALOG 028 · A6_MARKET 049) — docs/old_game/01_businesses.md, סעיפים 33–58.
// wear — חנות לבוש: הפריטים מ-player/wardrobe.js, ומה שקונים נראה על יוסף (items שלא לובשים — KEEP_ITEMS).
// keep — מה שקונים נשאר: 'bags' ביד או בתא המטען, 'home' בבית (shared/belongings.js).
// room — קובץ ב-rooms/. do: פעולות מיוחדות (index.js · ACTS). say — מה המוכר אומר בכניסה (טקסט).
import { SHOPS, FOODS, DEPT_SHOP, SUPER_SHOP } from '../mall/plan.js';
import { BAGS, HOME } from '../../../shared/belongings.js';
import { MORE } from '../shops_more.js';
import { ROOMS } from './rooms/index.js';
import { LIKES, skinned } from './likes.js';
const priced = (L) => L.map((x) => [x.name, x.price]);
const mallItems = (id) => { const s = SHOPS.concat(FOODS).find((x) => x.id === id); return s ? s.items : []; };

// "ציוד כללי" של SHOP_CATALOG (028): במשחק הקודם "נמכר בשיבולת, בכלבו השדרה ובקניון טורבו" (057)
const GENERAL = [['ערכת תיקון', 180], ['מיכל דלק 10L', 120]];
const COFFEE = [['אספרסו', 14], ['קפה הפוך', 18], ['תה עם נענע', 12], ['מאפה חם', 16], ['כריך גבינה', 26]];
export const CATALOG = {
  // ---- המזון ----
  bakery: { room: 'bakery', name: 'המאפייה', items: [['לחם כפרי', 9], ['חלה טרייה', 14], ['לחמניות — חבילה', 12], ['רוגלך — מגש', 28], ['בורקס', 12], ['עוגת שמרים', 32]], say: 'בוקר טוב! הלחם יצא מהתנור לפני רגע.' },
  corner: { room: 'grocery', items: [['לחם', 9], ['חלב', 7], ['ביצים', 14], ['ארגז ירקות', 50], ['ערכת ניקיון ביתית', 60], ['מארז לבית הספר', 36], ['מים', 6]], say: 'שלום שכן! מה חסר בבית?' },
  market: { room: 'market', items: [['לחם שכונתי', 18], ['ארגז ירקות', 50], ['ערכת ניקיון ביתית', 60], ['מארז לבית הספר', 36]], say: 'ברוך הבא לשוק! הכול טרי מהבוקר.' },
  shibolet: { room: 'supermarket', items: SUPER_SHOP.items.concat(GENERAL), say: 'ברוכים הבאים לשיבולת! העגלות מימין, הירקות משמאל.' },
  farmmarket: { room: 'farmmarket', items: [['זרעים', 35], ['סל קטיף', 65], ['כפפות עבודה', 48], ['ריבת תפוחים', 42]], say: 'ישר מהשדה!' },
  // שני הקיוסקים: חדר אחד, שני מראות לפי המותג (rooms/kiosk.js). המלאי: E3-KIOSK ו-B2-KIOSK (גם הפיתיונות — הקיוסק ליד האגם מכר אותם לדייגים, 039)
  stationk: { room: 'kiosk', items: [['נרתיק כרטיס נסיעה', 35], ['עיתון התחנה', 12], ['קפה תחנה', 24], ['כבל טעינה', 75]], say: 'הרכבת עוד מעט — להזדרז?' },
  lakek: { room: 'kiosk', items: [['שתייה קרה', 12], ['קפה', 14], ['גלידה', 16], ['כריך', 26], ['מאפה', 12], ['בקבוק מים קר', 15], ['כובע שמש', 55], ['מחצלת פיקניק', 80], ['פנס ראש', 95], ['פיתיון לחם/בצק', 5], ['פיתיון תירס', 9], ['פיתיון תולעת', 13], ['פיתיון חרק/חגב', 17], ['פיתיון דגיג קטן', 22], ['אוכל לברווזים', 6]], say: 'חם היום! משהו קר ליד המים?' },
  fishmarket: { room: 'fish', items: [['דג סול', 58], ['פילה סלמון', 72], ['קרפיון שלם', 46], ['דגים מלוחים', 28]], say: 'הדגים הגיעו מהנמל לפני שעה.' },
  cafe: { room: 'cafe', items: mallItems('cafe'), sit: true, say: 'מה תשתה היום?' },
  coastcafe: { room: 'coastcafe', items: [['קפה', 26], ['לימונדה', 24], ['כריך פיקניק', 38], ['תרמוס', 85], ['קפה חוף', 25], ['לימונדה חוף', 23], ['מארז פיקניק לחוף', 65], ['מחצלת חוף', 75]], sit: true, say: 'שולחן ליד החלון פנוי.' },
  lakec: { room: 'lakecafe', items: [['קפה האגם', 26], ['לימונדה', 24], ['כריך פיקניק', 38], ['תרמוס קטן', 85]], sit: true, say: 'שב על הדק, הקפה כבר מגיע.' },
  driverscafe: { room: 'diner', items: [['תרמוס קפה לנהג', 22], ['ארוחת נהג ארוזה', 35], ['מארז מים לנסיעה', 18], ['חטיף אנרגיה לנהג', 12]], sit: true, say: 'קפה לדרך, נהג?' },
  bistro: { room: 'bistro', items: [['מרק היום', 42], ['שניצל עם תוספת', 58], ['סלט גדול', 38], ['קינוח', 26]], sit: true, say: 'שולחן לאחד? בבקשה.' },
  table: { room: 'restaurant', items: mallItems('table'), sit: true, say: 'האוכל חם, תתיישב.' },
  icecream: { room: 'icecream', items: mallItems('icecream'), sit: true, say: 'איזה טעם? אפשר לטעום.' },
  cellar: { room: 'cellar', items: mallItems('cellar'), say: 'משהו לכבוד שבת?' },
  // ---- חנויות ----
  books: { room: 'books', items: mallItems('books'), say: 'הספרים החדשים על השולחן באמצע.' },
  antenna: { room: 'phones', items: mallItems('antenna'), say: 'אפשר לעזור עם הטלפון?' },
  eyes: { room: 'optics', wear: 'eyes', items: mallItems('eyes'), say: 'אפשר למדוד הכול, המראות משם.' },
  sole: { room: 'shoes', wear: 'sole', items: mallItems('sole'), say: 'איזו מידה?' },
  dept: { room: 'clothes', wear: 'dept', items: DEPT_SHOP.counters.clothes.items.concat(DEPT_SHOP.counters.home.items, GENERAL), say: 'החליפות בצד ימין.' },
  flowers: { room: 'flowers', items: mallItems('flowers'), say: 'זר לשבת?' },
  fishing: { room: 'fishing', items: mallItems('fishing'), say: 'הים שקט היום, יום טוב לדיג.' },
  // חנות דיג החוף (B6-TACKLE במשחק הקודם): פיתיונות הים, לחם, החכות והרישיון. השמות = data/fishing/gear.json · shop → הציוד של הדיג
  coastfishing: { room: 'fishing', name: 'חנות דיג החוף', items: [['תולעת ים', 18], ['דמוי סיליקון', 26], ['בצק ריחני', 22], ['רצועות מקרל', 34], ['חתיכות סרדין', 30], ['דמוי דגיג (פלאג)', 150], ['פיתיון לחם', 5], ...mallItems('fishing').filter((i) => /רמה|רישיון|מחוזק|משקל|אפוד|קופסת/.test(i[0])), ['חוט עמיד למי מלח', 160], ['נרתיק ציוד חופי', 125], ['מעמד חכה לחוף', 110], ['צידנית לדגים', 240]], say: 'שלום! לים צריך פיתיון של ים. מה תופסים היום?' },
  boatrental: { room: 'boats', items: [['אפוד הצלה', 120], ['חבל עגינה', 55], ['מפת החוף', 30], ['קרם הגנה', 32]], say: 'הסירות קשורות למזח.' },
  tools: { room: 'tools', items: [['סט בוקסות', 180], ['כפפות עבודה', 55], ['סט מקדחים', 95], ['רצועות ראצ׳ט', 120], ['ערכת תיקון', 180]], say: 'מה בונים היום?' },
  vine: { room: 'pharmacy', items: mallItems('vine'), say: 'במה אפשר לעזור?' },
  toys: { room: 'toys', name: 'עולם הצעצועים', items: [['מכונית שלט', 140], ['קוביות בנייה', 90], ['דובי גדול', 75], ['פאזל 500', 60], ['רכבת עץ', 120]], say: 'המתנה הכי טובה — כאן.' },
  judaica: { room: 'judaica', wear: 'judaica', name: 'יודאיקה טורבו', items: [['גביע כסף', 280], ['פמוטים', 340], ['סידור מהודר', 85], ['נרות שבת', 24], ['מגש לחלות', 160]], say: 'שלום עליכם! לחתן או לבית?' },
  hats: { room: 'hats', wear: 'hats', name: 'כובעי הדר', items: [['קופסת כובע לנסיעה', 60], ['מברשת לכובעים', 35], ['כיסוי גשם למגבעת', 25]], say: 'שלום וברכה! מגבעת לשבת, או מצחייה לשמש?' },
  bags: { room: 'bags', name: 'ארוז ומוכן', keep: 'bags', get items() { return priced(BAGS); }, say: 'לאן נוסעים? יש לנו תיק לכל דרך.' },
  homeware: { room: 'homeware', name: 'בית יפה', keep: 'home', get items() { return priced(HOME); } /* לא ברמת המודול: belongings.js יושב ב-chunk אחר */, say: 'ברוך הבא! מה חסר בבית?' },
  // ---- שירותים ----
  bay: { room: 'bank', items: mallItems('bay'), do: ['balance', 'deals'], say: 'בנק המפרץ, איך אפשר לעזור?' },
  post: { room: 'post', items: mallItems('post'), say: 'לשלוח או לאסוף?' },
  haircut: { room: 'barber', wear: 'haircut', items: mallItems('haircut'), service: 20, say: 'התור שלך! תתיישב בכיסא.' },
  fuel: { room: 'fuelshop', items: [['מיכל דלק 10 ליטר', 120], ['שמן מנוע', 65], ['נוזל שמשות', 28], ['קפה נהג', 22], ['חטיף', 12], ['מים', 8]], do: ['repair'], say: 'משאבה 3 פנויה. קפה לדרך?' },
  garage: { room: 'garage', items: [['ערכת תיקון', 180], ['שמן מנוע', 65], ['נורות לפנסים', 48], ['מגבים', 55]], do: ['repair'], say: 'תכניס אותו לליפט, נראה מה יש לו.' },
  taxi: { room: 'taxi', name: 'מוניות טורבו — המשרד', items: [['כרטיסיית נסיעות', 150], ['מפת העיר', 30], ['קפה מהמכונה', 8]], do: ['taxi'], say: 'מוניות טורבו, שלום! לאן?' },
  hotel: { room: 'hotel', items: [['ארוחת בוקר', 55], ['עיתון', 12]], do: ['night'], say: 'ברוך הבא למלון. חדר ללילה?' },
};
CATALOG.hotel2 = CATALOG.hotel; CATALOG.seahotel = { ...CATALOG.hotel, room: 'seahotel', say: 'ברוך הבא למלון הים! חדר מול הגלים?' }; CATALOG.hostel = { ...CATALOG.hotel, room: 'hostel', items: [['ארוחת בוקר', 35], ['מפת שבילים', 18], ['תה חם', 10]], say: 'תיכנס, האח דולקת. יש מיטה פנויה.' };
CATALOG.marina = CATALOG.boatrental;
void COFFEE;
// ---- r9-shops: רשתות נוספות מאותו סוג (likes.js), והחנויות החדשות — עד שהקובץ שלהן נטען (more/) יש כאן רק שם וחדר ----
for (const b of Object.values(MORE)) if (b.like) { const { wear, items, say, own } = LIKES[b.id]; CATALOG[b.id] = { ...CATALOG[b.like], name: b.name, ...(own ? { room: 'm_' + b.id, more: true, win: b.win } : { like: b.like }), ...(items ? { items } : {}), ...(say ? { say } : {}), ...(wear === null ? { wear: undefined } : {}) }; } else CATALOG[b.id] = { room: 'm_' + b.id, name: b.name, more: true, win: b.win, items: [] };
let moreP = null;
/** טוען את הפנים של החנויות החדשות (פעם אחת) ורושם אותם בקטלוג וב-ROOMS */
export const loadMore = () => moreP || (moreP = import('./more/index.js').then(({ SHOPS }) => { for (const id in SHOPS) { const { room, ...e } = SHOPS[id]; Object.assign(CATALOG[id], e, { more: false }); ROOMS[room.id] = room; } return true; }).catch((e) => { moreP = null; throw e; }));
export const needsMore = (brand) => !!(CATALOG[brand] && CATALOG[brand].more);
/** יש חדר (או שהוא בקובץ שעוד לא נטען) */
export const hasRoom = (e) => !!e && (e.more || !!ROOMS[e.room]);
/** תיאור החדר של מותג: משותף, או במראה משלו */
export const roomOf = (brand) => { const e = CATALOG[brand]; return e ? skinned(ROOMS[e.room], brand) : null; };
export const entryOf = (brand) => CATALOG[brand] || null;

// בחנות לבוש: מה עוד נמכר חוץ ממה שלובשים
const KEEP_ITEMS = { eyes: ['נרתיק קשיח', 'ערכת ניקוי עדשות'], dept: DEPT_SHOP.counters.home.items.concat(GENERAL).map((i) => i[0]), judaica: null, hats: null, halifa: null, hultza: null };
export const restItems = (E) => (!E.wear ? E.items : KEEP_ITEMS[E.wear] === null ? E.items : E.items.filter((i) => (KEEP_ITEMS[E.wear] || []).includes(i[0])));
