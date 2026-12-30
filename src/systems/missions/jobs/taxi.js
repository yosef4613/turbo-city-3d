// עבודת המונית "כמו באמת" (גרסה 2). שלב 'deliver' עם cargo 'passenger' ו-taxi — מטופל כאן במקום הטיפול הכללי של steps.js.
// השלבים (st.phase): pickup — נוסע מחכה על המדרכה ומנופף · board — עוצרים לידו, הוא הולך אל הדלת הימנית, הדלת נפתחת,
//   הוא נכנס ויושב · drop — הנסיעה: מונה רץ על המסך, הנוסע אומר משפט או שניים, נהיגה פרועה / מכות / אור אדום מורידים
//   את הנוחות (ואת הטיפ) · alight — עוצרים ביעד, משלמים (מונה + טיפ), הדלת נפתחת, הוא יוצא, אומר תודה והולך משם.
// מהמשחק הקודם (turbo-city, ‏parts/):
//   · התעריף — 025_A4_B4_B3_p573 (TAXI_BASE_FARE=12, ‏TAXI_METER_RATE=.12 למטר, מינימום 18 — taxiRideFare). כאן ×2,
//     כדי שהשכר יתאים לשאר העבודות של econ.json (במשחק הקודם המונית שילמה סכום קבוע, 700–860).
//   · הבונוסים — 050_F2 ‏f2PickupBonus: ‎+80 על הגעה מוקדמת, ‎+40 על נסיעה בלי מכה. כאן — חלק מהטיפ.
//   · הנוסע נכנס ויוצא בדלת שבצד המדרכה — 074zf_doors ‏drTaxiDoor; הסבלנות לפני האיסוף (150 שנ') — 049_F2 ‏M-F2-PICKUP.
//   · הטקסטים: 'הנוסע עלה · סע ליעד', 'איסוף נוסע', 'הורדת נוסע' — 039_B2_D4_B1 ‏M-TAXI-01.
//   סוגי נוסעים, טיפ, מונה חי ומשפטים של נוסעים לא היו במשחק הקודם — נבנו כאן מחדש.
// מהשדה (גרסה 2, הטרמינל — צד הנחיתה): כשטיסה נחתה לאחרונה (city.terminal().recentArrival), חלק מהנסיעות מתחילות בתחנת המוניות
//   של הטרמינל — הנוסע יוצא מדלתות "יציאה · מוניות" של אולם הנחיתות והולך לתחנה (במשחק הקודם הנוסע הנוחת פשוט נעלם בדלת D5).
// הנוסעים: גברים, בחורים, ילד עם אבא — אף פעם לא אישה או בת מעל גיל 6. מצוירים במערכת הדמויות (player/npc, ‏pose.look).
import { prebuildNpc, npcReady } from '../../player/npc/pool.js';
import { headingOf } from '../../../core/util.js';
import { readTime } from '../comms.js';
import { SHUL, closedNow, walkIn, walkY, sOf } from '../../city/synagogue/rides.js';
import { hash01, onIsland, roadDist, villaStops } from '../island.js';
import { PALM } from '../../../shared/palm.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- התעריף (המונה) ----------
export const TARIFF = {
  open: 60, // פתיחה (12 במשחק הקודם). סבב 4: 24→60 ו-0.24→0.3 — המונית שילמה ₪76–140 לדקה, ושאר העבודות 160–220
  perM: 0.3, // לכל מטר נסיעה (0.12)
  min: 60, // מינימום (18)
  perSlowSec: 0.4, // זמן המתנה — כשהמונית כמעט עומדת (פקק, רמזור), כמו מונה אמיתי
  slowKmh: 12,
  night: 1.25, // "תעריף 2" — לילה
};
// הטיפ: חלק מהמונה לפי הנוחות (0–100), ועוד בונוסים קבועים (מ-f2PickupBonus)
// (בנסיעה קצרה הבונוסים קטנים יותר: עד 15% / 25% מהמונה — שהטיפ לא יהיה גדול מהנסיעה)
export const TIP = { clean: 40, early: 80, cleanMax: 0.15, earlyMax: 0.25, floor: 30 }; // floor — מתחת לנוחות הזו אין טיפ בכלל
// עונשי הנוחות לכל אירוע (לפני מקדם הסבלנות של סוג הנוסע), וזמן הצינון בין אירועים מאותו סוג
// horn — צפירה (H) · radio — רדיו דולק (כל 8 שנ', אחרי 7 שנ' חסד בעלייה)
export const PENALTY = { hit: 12, red: 20, speed: 6, skid: 8, brake: 5, air: 15, horn: 6, radio: 7 };
const COOL = { hit: 1.2, red: 8, speed: 5, skid: 3, brake: 3, air: 3, horn: 2, radio: 8 };
const RADIO_GRACE = 7;
// הקלט (צופר) — missions/index.js מחבר את ctx.input; בלי — אין צפירות
let INPUT = null;
export function setTaxiInput(inp) { INPUT = inp || null; }
const hornDown = () => { try { return !!(INPUT && INPUT.down('horn')); } catch { return false; } };
const RED = { radius: 9, minKmh: 25 }; // כמו data/police/config.json ‏redLight
const PATIENCE = 150; // שניות — הנוסע מחכה, ואחר כך מזמין מונית אחרת
const ALONE_MAX = 60; // שניות שהנוסע מחכה לבד ברכב
const BOARD_STOP = 8; // קמ"ש — "עצרת"
const WAVE_R = 70;

// ---------- סוגי הנוסעים ----------
// tipMax — הטיפ המרבי (חלק מהמונה) · tol — כמה כל סוג אירוע מפריע לו (שלילי = נהנה) · rush — יש שעה שצריך להגיע עד אליה
// request — הבקשה של הנוסע (במונה ובכרטיס ההוראות)
export const TYPES = {
  prayer: { name: 'ממהר לתפילה', rush: true, tipMax: 0.3, request: 'להגיע לתפילה בזמן — מהר, אבל בלי לסכן', tol: { hit: 1.2, red: 1.4, speed: 0.4, skid: 1, brake: 0.8, air: 1.2, horn: 0.5, radio: 0 } },
  flight: { name: 'ממהר לטיסה', rush: true, tipMax: 0.35, request: 'לשדה התעופה לפני שהדלפק נסגר', tol: { hit: 1, red: 1, speed: 0.3, skid: 0.8, brake: 0.6, air: 1, horn: 0.3, radio: 0 } },
  quiet: { name: 'מבקש נסיעה שקטה', quiet: true, tipMax: 0.4, request: 'נסיעה שקטה: בלי צפירות, בלי בלמים חזקים, בלי רדיו', tol: { hit: 1.8, red: 1.5, speed: 1.8, skid: 2, brake: 2.4, air: 2, horn: 2.5, radio: 1 } },
  family: { name: 'אבא עם ילד', tipMax: 0.3, kid: true, request: 'יש ילד ברכב — לאט ובעדינות', tol: { hit: 1.6, red: 1.5, speed: 1.5, skid: 1.6, brake: 1.4, air: 1.6, horn: 1.2, radio: 0 } },
  rush: { name: 'ממהר', rush: true, tipMax: 0.3, request: 'להגיע מהר', tol: { hit: 1, red: 1, speed: 0.5, skid: 0.9, brake: 0.7, air: 1, horn: 0.3, radio: 0 } },
  regular: { name: 'נוסע', tipMax: 0.25, request: '', tol: { hit: 1, red: 1, speed: 1, skid: 1, brake: 1, air: 1, horn: 0.6, radio: 0 } },
  fan: { name: 'אוהב מהירות', tipMax: 0.3, request: 'נסיעה עם קצת אקשן', tol: { hit: 1, red: 1, speed: -0.6, skid: -0.5, brake: 0.3, air: -0.6, horn: -0.3, radio: -0.3 } },
};
// שמות האירועים בפירוט הטיפ
export const INC_NAMES = { hit: 'מכות', red: 'אור אדום', speed: 'מהירות', skid: 'החלקות', brake: 'בלימות חזקות', air: 'קפיצות', horn: 'צפירות', radio: 'רדיו' };

// ---------- המראות (במערכת הדמויות) ----------
const SKIN = ['#d6aa8a', '#c99673', '#cf9f80', '#b98262', '#d2a487'];
const HAIR = ['#2e241d', '#1e1713', '#3b2a1c', '#5a3a22'];
export function look(kind, r) {
  const skin = SKIN[Math.floor(r() * SKIN.length)], hair = HAIR[Math.floor(r() * HAIR.length)];
  const out = {
    bochur: { name: 'בחור', height: 1.74 + r() * 0.08, age: 20, build: { width: 0.92, belly: 0, shoulders: 0.96 }, skin, hair: { style: 'short', color: hair }, beard: { style: r() < 0.5 ? 'none' : 'short', color: hair },
      outfit: { top: 'shirt', shirt: '#f4f4f2', main: '#f4f4f2', trousers: '#1b1c20', trim: '#1b1c20', shoes: '#111214' }, accessories: ['kippah', 'watch'], anim: { posture: 0, energy: 0.8, gesture: 'eager' } },
    avrech: { name: 'אברך', height: 1.76, age: 32, build: { width: 1, belly: 0.15, shoulders: 1 }, skin, hair: { style: 'short', color: hair }, beard: { style: 'full', color: hair },
      outfit: { top: 'vest', shirt: '#f6f5f0', main: '#16171b', trousers: '#16171b', trim: '#16171b', shoes: '#111214' }, accessories: ['kippah', 'watch'], anim: { posture: 0.05, energy: 0.6, gesture: 'lively' } },
    elder: { name: 'סבא', height: 1.72, age: 72, build: { width: 1.02, belly: 0.35, shoulders: 0.98 }, skin, hair: { style: 'receding', color: '#c4c1bb' }, beard: { style: 'full', color: '#d8d5cf' }, glasses: { style: 'round', color: '#5a4a2a' },
      face: { wrinkles: 0.85 }, outfit: { top: 'suit', shirt: '#f6f4ee', main: '#1d1e24', trousers: '#1d1e24', trim: '#1d1e24', shoes: '#141012' }, accessories: ['kippah'], anim: { posture: 0.4, energy: 0.3, gesture: 'calm' } },
    suit: { name: 'איש עסקים', height: 1.8, age: 42, build: { width: 1, belly: 0.1, shoulders: 1.02 }, skin, hair: { style: 'short', color: hair }, beard: { style: 'short', color: hair },
      outfit: { top: 'suit', shirt: '#eef2f7', main: '#26324a', trousers: '#26324a', trim: '#2f7fd1', shoes: '#1a1410' }, accessories: ['tie', 'watch', 'kippah'], anim: { posture: 0, energy: 0.7, gesture: 'firm' } },
    father: { name: 'אבא', height: 1.78, age: 37, build: { width: 1.02, belly: 0.2, shoulders: 1 }, skin, hair: { style: 'short', color: hair }, beard: { style: 'short', color: hair },
      outfit: { top: 'shirt_sweater', shirt: '#f4f4f2', main: '#3f4d63', trousers: '#2a2c33', trim: '#3f4d63', shoes: '#2a1e16' }, accessories: ['kippah'], anim: { posture: 0, energy: 0.6, gesture: 'calm' } },
    kid: { name: 'ילד', height: 1.3, age: 8, build: { width: 0.86, belly: 0, shoulders: 0.9 }, skin, hair: { style: 'short', color: hair }, beard: { style: 'none', color: hair },
      outfit: { top: 'shirt', shirt: '#cfe0f5', main: '#cfe0f5', trousers: '#2a2c33', trim: '#2a2c33', shoes: '#2f6fb5' }, accessories: ['kippah'], anim: { posture: 0, energy: 1, gesture: 'bouncy' } },
    tourist: { name: 'תייר', height: 1.82, age: 56, build: { width: 1.06, belly: 0.45, shoulders: 1 }, skin: '#e0b89c', hair: { style: 'bald_ring', color: '#a9a49c' }, beard: { style: 'none', color: '#a9a49c' }, glasses: { style: 'round', color: '#2a2a2a' },
      outfit: { top: 'colorful_shirt', shirt: '#f5b700', main: '#2f9e8f', trousers: '#c9b48a', trim: '#e6402e', shoes: '#6b4a2a' }, accessories: ['watch'], anim: { posture: 0.1, energy: 0.8, gesture: 'storyteller' } },
    chef: { name: 'שף', height: 1.75, age: 35, build: { width: 1.05, belly: 0.3, shoulders: 1 }, skin, hair: { style: 'short', color: hair }, beard: { style: 'short', color: hair },
      outfit: { top: 'shirt', shirt: '#fafafa', main: '#fafafa', trousers: '#2a2c33', trim: '#2a2c33', shoes: '#111214' }, accessories: ['kippah'], anim: { posture: 0, energy: 0.7, gesture: 'lively' } },
    fan: { name: 'מעריץ', height: 1.77, age: 24, build: { width: 0.95, belly: 0, shoulders: 1 }, skin, hair: { style: 'curly', color: hair }, beard: { style: 'none', color: hair },
      outfit: { top: 'sport_jacket', shirt: '#ffffff', main: '#c8312b', trousers: '#2d3a52', trim: '#f2c230', shoes: '#f4f4f2' }, accessories: ['kippah', 'headphones'], anim: { posture: 0, energy: 0.95, gesture: 'bouncy' } },
  }[kind];
  return out || null;
}

// ---------- הנסיעות ----------
// type · dest (POI ושם היעד בפי הנוסע) · looks · from — מזהה ב-data/story/side.json שהשורות שלו נלקחות (intro=בעלייה,
// done=תודה, fail=איחור/נסיעה פרועה) · board/ride/thanks/late/wild — שורות משלנו · kid — שורות של הילד
const L = (id, text, char = 'client') => ({ id: 'taxi.' + id, char, text });
export const RIDES = [
  { id: 'mincha', type: 'prayer', dest: 'market_shul', looks: ['avrech', 'elder', 'bochur'], when: 'day',
    board: L('mincha.board', 'לבית הכנסת בשוק, בבקשה. מנחה מתחילה עוד כמה דקות, ואני לא רוצה לפספס את המניין.'),
    ride: [L('mincha.ride1', 'כל יום אני אומר לעצמי: מחר אצא מוקדם יותר. ומחר — זה תמיד מחר.'), L('mincha.ride2', 'אם נגיע בזמן, אתפלל גם עליך.')],
    thanks: L('mincha.thanks', 'הגענו בזמן! תודה רבה, ושיהיה לך יום מוצלח.'), late: L('mincha.late', 'המניין כבר התחיל… לא נורא, אצטרף באמצע. תודה.') },
  { id: 'maariv', type: 'prayer', dest: 'great_synagogue', looks: ['avrech', 'elder'], when: 'evening',
    board: L('maariv.board2', 'לבית הכנסת הגדול, בבקשה. מעריב בעוד רבע שעה.'), // מזהה חדש: הטקסט הישן אמר "לכיכר העיר"
    ride: [L('maariv.ride1', 'הבן שלי לומד שם בערבים. אני תמיד בא לראות אותו לפני התפילה.')],
    thanks: L('maariv.thanks', 'בדיוק בזמן. יישר כוח!'), late: L('maariv.late2', 'כבר התחילו… טוב, העיקר שהגעתי.') },
  // r4-fortress: מגדל השעון (בכיכר) ומבצר הצוק (נוסעים עד התצפית, ומשם ברגל)
  { id: 'clock', type: 'rush', dest: 'city_square', looks: ['father', 'tourist'],
    board: L('clock.board', 'למגדל השעון בכיכר, בבקשה. קבענו להיפגש שם בשעה עגולה, בדיוק כשהוא מצלצל.'),
    ride: [L('clock.ride1', 'עולים שם מאה ושלושים מדרגות, ורואים את כל גלגלי השיניים עובדים.')],
    thanks: L('clock.thanks', 'הגענו לפני הצלצול! תודה רבה.'), late: L('clock.late', 'כבר צלצל… טוב, נחכה לשעה הבאה.') },
  { id: 'fortress', type: 'family', dest: 'hills_lookout', looks: ['father', 'tourist'],
    board: L('fortress.board', 'לתצפית בגבעות. אנחנו עולים היום למבצר הצוק, בשביל הנחש!'),
    ride: [L('fortress.kid1', 'אבא, באמת יש שם בור ענק בתוך ההר?'), L('fortress.ride1', 'באמת. תשעים מדרגות למטה. והבאנו מים.')],
    thanks: L('fortress.thanks', 'תודה רבה! מפה ממשיכים ברגל.'), kidThanks: L('fortress.kidthanks', 'תודה, נהג! תעלה גם אתה פעם!') },
  { id: 'chazan', type: 'prayer', dest: 'old_shul', looks: ['bochur'],
    board: L('chazan.board', 'לשוק, לבית הכנסת הישן. יש שם מניין של בחורים — ואני החזן היום!'),
    ride: [L('chazan.ride1', 'אני חוזר על הניגון בראש כל הדרך. אל תדאג, לא אשיר בקול.')],
    thanks: L('chazan.thanks', 'תודה! עכשיו רק שלא אתבלבל בניגון.'), late: L('chazan.late', 'התחילו בלעדיי… מישהו אחר חזן. נו, בפעם הבאה.') },
  { id: 'flight', type: 'flight', dest: 'airport_terminal', looks: ['suit'], from: 'side.taxi.01',
    ride: [L('flight.ride1', 'יש לי רק תיק אחד. למדתי מהפעם הקודמת.')] },
  { id: 'passport', type: 'flight', dest: 'airport_terminal', looks: ['suit', 'father'],
    board: L('passport.board', 'לטרמינל, ומהר! שכחתי את הדרכון בבית, חזרתי לקחת אותו, ועכשיו הכול צפוף.'),
    ride: [L('passport.ride1', 'הנה הוא, בכיס. הדרכון. בדקתי כבר שלוש פעמים.')],
    thanks: L('passport.thanks', 'הצ׳ק־אין עוד פתוח! אתה נהג אמיתי. תודה!'), late: L('passport.late', 'הדלפק נסגר. אחכה לטיסה הבאה — לפחות הדרכון איתי.') },
  { id: 'sunset', type: 'quiet', dest: 'promenade', looks: ['elder'], from: 'side.taxi.04' },
  // מהשדה: נוסע שנחת עכשיו (רק כשיש טיסה שנחתה — makeTaxiJob; היעד נבחר מהרשימה dests)
  { id: 'landed', type: 'regular', airport: true, dest: 'city_square', dests: ['city_square', 'old_town_market', 'marina', 'promenade', 'city_hall', 'mall', 'hospital'], looks: ['suit', 'tourist', 'avrech', 'father'],
    board: L('landed.board', 'שלום! נחתתי עכשיו, והמזוודה שלי יצאה ראשונה על הסרט — יום של מזל. סע, בבקשה.'),
    ride: [L('landed.ride1', 'כל פעם שאני חוזר מטיסה, העיר נראית לי קצת יותר גדולה.'), L('landed.ride2', 'בביקורת הגבולות היה תור ארוך, אבל השער האוטומטי עבד מהר.')],
    thanks: L('landed.thanks', 'תודה! אחרי טיסה ארוכה — אין כמו נהג טוב.'), wild: L('landed.wild', 'שרדתי טיסה עם מערבולות… אבל הנסיעה הזאת הייתה גרועה יותר.') },
  { id: 'headache', type: 'quiet', dest: 'archive', looks: ['elder', 'avrech'],
    board: L('headache.board', 'לארכיון העירייה, בבקשה. ואם אפשר — בשקט ובלי מהירות. יש לי כאב ראש.'),
    thanks: L('headache.thanks', 'נסיעה שקטה, בדיוק כמו שביקשתי. תודה רבה.'), wild: L('headache.wild', 'ביקשתי בשקט… הראש שלי.') },
  { id: 'icecream', type: 'family', dest: 'mall', looks: ['father'],
    board: L('icecream.board', 'לקניון, בבקשה. הבטחתי לבן שלי גלידה אם יסדר את החדר. והוא סידר!'),
    ride: [L('icecream.kid1', 'אבא, המונית הזאת מהירה כמו של צוות טורבו?'), L('icecream.ride1', 'שב יפה, מוישי. ותחזיק חזק.')],
    thanks: L('icecream.thanks', 'תודה רבה! מוישי, תגיד תודה לנהג.'), kidThanks: L('icecream.kidthanks', 'תודה, נהג!') },
  { id: 'boats', type: 'family', dest: 'marina', looks: ['father'],
    board: L('boats.board', 'למרינה. מוישי רוצה לראות את הסירות הגדולות מקרוב.'),
    ride: [L('boats.kid1', 'אבא, אפשר לנסוע בסירה? רק פעם אחת?'), L('boats.ride1', 'נראה, נראה. קודם נגיע.')],
    thanks: L('boats.thanks', 'הגענו. תודה רבה, ונסיעה טובה!'), kidThanks: L('boats.kidthanks', 'ביי, נהג!') },
  { id: 'meeting', type: 'rush', dest: 'city_hall', looks: ['suit'], from: 'side.taxi.05',
    ride: [L('meeting.ride1', 'תגיד, עניבה כחולה מתאימה לפגישה? אין לי אחרת, אז תגיד שכן.')] },
  { id: 'chef', type: 'rush', dest: 'marina', looks: ['chef'], from: 'side.taxi.06',
    ride: [L('chef.ride1', 'הערב אני מכין דג בתנור עם לימון. אם נגיע בזמן — אולי תישאר מנה גם לך.')] },
  { id: 'sale', type: 'rush', dest: 'mall', looks: ['bochur', 'father'], from: 'side.taxi.08',
    ride: [L('sale.ride1', 'אני מכין רשימה: גרביים, עוד גרביים, ואולי מחבת. הכול במבצע.')] },
  { id: 'tourist', type: 'regular', dest: 'hills_lookout', looks: ['tourist'], from: 'side.taxi.07',
    ride: [L('tourist.ride1', 'העיר יפה יותר ממה שראיתי בתמונות. מה זה הבניין הגבוה ההוא?'), L('tourist.ride2', 'אצלנו הנהגים שותקים. כאן אפשר לדבר. אני אוהב את זה.')] },
  { id: 'history', type: 'regular', dest: 'archive', looks: ['elder', 'avrech'], from: 'side.taxi.10',
    ride: [L('history.ride1', 'הידעת? הגשר התלוי נבנה לפני הכביש. קודם היה שם רק מעבר להולכי רגל.')] },
  { id: 'fan', type: 'fan', dest: 'racetrack', looks: ['fan'], from: 'side.taxi.09',
    ride: [L('fan.ride1', 'תלחץ על הגז! כמו שוקי בסיבוב האחרון!'), L('fan.ride2', 'ההגה כבד? שוקי אומר שהגה טוב מרגישים בידיים.')] },
];
// ---------- נסיעות אל אי הדקל וממנו (r4-island) ----------
// from: 'city' (איסוף בעיר כרגיל) | POI באי | 'villa' · dest: POI | 'villa'. נפרד מ-RIDES כדי שזרם ההגרלות לא ישתנה:
// אחרי ההגרלות הרגילות, לפי הזרע של הנוסע, חלק מהנסיעות מוחלפות בנסיעה מהרשימה הזו (makeTaxiJob).
export const ISLE_CHANCE = 0.22;
export const ISLE_RIDES = [
  { id: 'isle.hotel', type: 'regular', from: 'city', dest: 'palm_hotel', looks: ['suit', 'tourist'],
    board: L('isle.hotel.board', 'למלון הדקל, בבקשה. באתי לשבע ברכות של אחיין, ואמרו לי שמהחדר רואים מים מכל הצדדים.'),
    ride: [L('isle.hotel.ride1', 'זה הגשר האדום? בתמונות הוא נראה קטן. מקרוב — אני לא רואה איפה הוא נגמר.'), L('isle.hotel.ride2', 'אי בצורת דקל… מי שתכנן את זה בטח אהב תמרים.')],
    thanks: L('isle.hotel.thanks', 'הגענו! איזה מקום. תודה, ושיהיה לך רק שמחות.') },
  { id: 'isle.marina', type: 'family', from: 'city', dest: 'palm_marina', looks: ['father'],
    board: L('isle.marina.board', 'למרינה של אי הדקל. מוישי בטוח שמשם תופסים את הדגים הכי גדולים.'),
    ride: [L('isle.marina.kid1', 'אבא, אם נתפוס דג — הוא יבוא איתנו בשבת?'), L('isle.marina.ride1', 'קודם שיסכים להיתפס, מוישי.')],
    thanks: L('isle.marina.thanks', 'תודה רבה! אם יהיה דג — נשמור לך ראש, לראש השנה.'), kidThanks: L('isle.marina.kidthanks', 'תודה, נהג!') },
  { id: 'isle.light', type: 'quiet', from: 'city', dest: 'bay_light', looks: ['elder'],
    board: L('isle.light.board', 'לפנס המפרץ, לאט ובנחת. יש שם ספסל, ואני רוצה לגמור פרק תהילים מול המים.'),
    ride: [L('isle.light.ride1', 'אבא שלי היה אומר: מי שרואה אור מרחוק, כבר חצי הגיע.')],
    thanks: L('isle.light.thanks', 'כאן. תודה, נסעת כמו שצריך.'), wild: L('isle.light.wild', 'אמרתי בנחת… הלב שלי כבר לא צעיר.') },
  { id: 'isle.brit', type: 'rush', from: 'city', dest: 'villa', looks: ['avrech', 'bochur'],
    board: L('isle.brit.board', 'לאי הדקל, מהר! ברית אצל חבר, אני הסנדק, וכולם כבר מחכים.'),
    ride: [L('isle.brit.ride1', 'הוא גר בסמטה הזאת, או בזאת שלידה… כולן נראות כמו ענף. רגע, מצאתי.')],
    thanks: L('isle.brit.thanks', 'בדיוק לפני המוהל. מזל טוב לכולנו!'), late: L('isle.brit.late', 'התחילו עם סנדק אחר… נו, העיקר שיש ברית.') },
  { id: 'isle.flight', type: 'flight', from: 'palm_hotel', dest: 'airport_terminal', looks: ['suit', 'tourist'],
    board: L('isle.flight.board', 'ממלון הדקל לשדה התעופה. ישנתי מצוין — קצת יותר מדי מצוין. הטיסה לא מחכה.'),
    ride: [L('isle.flight.ride1', 'כל הלילה הפנס הסתובב מול החלון. ספרתי סיבובים במקום כבשים.')],
    thanks: L('isle.flight.thanks', 'הספקתי! בפעם הבאה אזמין אותך לפני שאני נרדם.'), late: L('isle.flight.late', 'הדלפק נסגר… אחזור למלון. לפחות המיטה טובה.') },
  { id: 'isle.shop', type: 'rush', from: 'villa', dest: 'old_town_market', looks: ['father', 'avrech'],
    board: L('isle.shop.board', 'לשוק, בבקשה! יום שישי, אשתי שלחה אותי לחלות, ובאי יש הכול חוץ ממאפייה.'),
    ride: [L('isle.shop.ride1', 'וילה על הים זה נחמד, עד שחסר לך פטרוזיליה.')],
    thanks: L('isle.shop.thanks', 'תודה! עוד נשארו חלות, ניצלתי.'), late: L('isle.shop.late', 'נגמרו החלות עם השומשום. הביתה אחזור עם הסבר ארוך.') },
  { id: 'isle.sunset', type: 'regular', from: 'palm_marina', dest: 'promenade', looks: ['chef', 'bochur'],
    board: L('isle.sunset.board', 'מהמרינה לטיילת. הדגים כבר בצידנית, ואני לא מריח כלום. אתה תגיד.'),
    ride: [L('isle.sunset.ride1', 'מהגשר רואים את כל העיר. בים היא נראית שקטה הרבה יותר.')],
    thanks: L('isle.sunset.thanks', 'תודה רבה. ותפתח חלון, זה יעזור.') },
];

// שורות כלליות לאירועים (לפי סוג האירוע), ולסוף הנסיעה לפי הנוחות
const GEN = {
  hit: [L('gen.hit1', 'אוי! זה היה קרוב מדי.'), L('gen.hit2', 'וואו! הכול בסדר?'), L('gen.hit3', 'בעדינות, בבקשה!')],
  red: [L('gen.red1', 'זה היה אדום!'), L('gen.red2', 'רמזור אדום! אני לא ממהר עד כדי כך.'), L('gen.red3', 'אדום זה אדום, נהג.')],
  wild: [L('gen.wild1', 'לאט, בבקשה…'), L('gen.wild2', 'אני מרגיש כמו בתוך מערבל.'), L('gen.wild3', 'לא צריך לנסוע כמו במירוץ.')],
  family: [L('gen.family1', 'יש פה ילד! לאט, בבקשה.'), L('gen.family2', 'נהג, בעדינות — הילד מפחד.')],
  quiet: [L('gen.quiet1', 'שקט ולאט, ביקשתי…')],
  fan: [L('gen.fan1', 'כן! עוד אחד כזה!'), L('gen.fan2', 'וואו! אתה נוהג כמו שוקי!')],
  horn: [L('gen.horn1', 'בלי צפירות, בבקשה… זה עושה לי כאב ראש.'), L('gen.horn2', 'הצפירה הזאת הקפיצה אותי.')],
  brakeQ: [L('gen.brakeq1', 'בעדינות עם הבלם… כמעט נפלתי קדימה.')],
  radioAsk: L('gen.radioask', 'אפשר לכבות את הרדיו? ביקשתי נסיעה שקטה.'),
  radio: [L('gen.radio1', 'הרדיו עדיין דולק… שקט, בבקשה.')],
  radioThanks: L('gen.radiothanks', 'תודה. ככה הרבה יותר נעים.'),
  hurry: [L('gen.hurry1', 'אפשר קצת יותר מהר? אני ממש ממהר.'), L('gen.hurry2', 'עוד רחוק? השעון לא מחכה.')],
  meh: L('gen.meh', 'הגענו. נו, העיקר שהגענו. תודה.'),
  bad: L('gen.bad', 'הנה הכסף. טיפ? אחרי נסיעה כזאת? להתראות.'),
  alone: L('gen.alone', 'סליחה, נהג? לאן הלכת? אני עוד כאן, במונית.'),
  gone: L('gen.gone', 'חיכיתי הרבה זמן… הזמנתי מונית אחרת.'),
};

// ---------- בניית העבודה (נקרא מ-side.js) ----------
// h: { here, choosePoi, poiName, heb, base, variants } → הגדרת משימה, או null (ואז side.js בונה כרגיל)
// force (משימות צד, jobs/gigs.json): {gig, ride: {…כמו ב-RIDES}, pickup: POI, title, giver, kind, intro, done}
export function makeTaxiJob(E, j, h, force) {
  const r = () => E.rng().next();
  const t = (j && j.template) || {};
  const pool = (t.pickupFrom || []).filter((x) => x !== 'stadium');
  const night = E.isPhase('night') || E.isPhase('evening');
  let rides = RIDES.filter((x) => !x.airport && (!x.when || (x.when === 'evening' ? night : !night)) && E.api('world').poi(x.dest) && !closedNow(E, x.dest));
  // מהשדה: טיסה נחתה לאחרונה → לפעמים הנוסע יוצא מאולם הנחיתות לתחנת המוניות של הטרמינל
  const air = force ? null : airportRide(E, h, r);   // משימת צד כפויה — תמיד הנסיעה שלה
  if (air) return air;
  // לא אותה נסיעה פעמיים ברצף
  const S = makeTaxiJob.last || (makeTaxiJob.last = []);
  const fresh = rides.filter((x) => !S.includes(x.id));
  if (fresh.length) rides = fresh; else S.length = 0;
  const fr = force && force.ride && E.api('world').poi(force.ride.dest) ? force.ride : null;
  if (!rides.length && !fr) return null;
  const ride = fr || rides[Math.floor(r() * rides.length)];
  if (!fr) { S.push(ride.id); if (S.length > 6) S.shift(); }
  const type = TYPES[ride.type] || TYPES.regular;
  const pick = (force && force.pickup && E.api('world').poi(force.pickup) && force.pickup) || h.choosePoi(pool.filter((x) => x !== ride.dest), h.here, 0, 900);
  const pp = E.api('world').poi(pick) || h.here;
  const dp = E.api('world').poi(ride.dest) || pp;
  const dist = Math.max(400, D(pp, dp) * 1.3);
  // שורות מ-side.json (אם יש)
  const v = ride.from ? (h.variants || []).find((x) => x.id === ride.from) : null;
  const first = (arr) => (arr && arr[0] ? { id: arr[0].id, char: arr[0].char || 'client', text: arr[0].text } : null);
  const lines = {
    board: ride.board || first(v && v.intro), thanks: ride.thanks || first(v && v.done),
    late: ride.late || (type.rush ? first(v && v.fail) : null), wild: ride.wild || (!type.rush ? first(v && v.fail) : null),
    ride: (ride.ride || []).slice(0, 2), kidThanks: ride.kidThanks || null,
  };
  let lk = ride.looks[Math.floor(r() * ride.looks.length)];
  const seed = Math.floor(r() * 1e6);
  let trip = { ride, type, lines, dist, pickup: pick, dropoff: ride.dest, pickName: h.poiName(pick), destName: h.poiName(ride.dest), startAt: pick };
  if (force ? force.isle : hash01(seed) < ISLE_CHANCE) trip = islandTrip(E, h, pp, seed, pick, force && force.isle) || trip;
  if (trip.look) lk = trip.look;
  // זמן יעד לממהרים: מהירות ממוצעת ~11 מ"ש בעיר, ועוד מרווח
  const deadline = trip.type.rush ? Math.round((trip.dist / 11 + 25) / 5) * 5 : null;
  const destName = trip.destName, pickName = trip.pickName;
  const est = fareFor(trip.dist, 0, night);
  // הבקשה של הנוסע והכלל של הטיפ — שורה בכרטיס ההוראות
  const request = trip.ride.request || trip.type.request || '';
  const note = (request ? 'הנוסע מבקש: ' + request + '. ' : '') + 'הטיפ — לפי איך שנהגת: מהירות, מכות, בלימות' + (trip.type.quiet ? ', צפירות ורדיו.' : '.');
  const dispatch = [{ id: 'taxi.dispatch', char: (j && j.giver) || 'rivi', text: `נסיעה חדשה: ${trip.type.name === 'נוסע' ? 'נוסע' : 'נוסע ' + trip.type.name} מחכה ליד ${pickName}. עצור לידו — הוא יעלה לבד.` }];
  return {
    ...h.base, start: { at: trip.startAt },
    ...(force && force.gig ? { id: 'gig:' + force.gig, gig: force.gig, title: force.title || h.base.title, giver: force.giver || h.base.giver } : {}),
    summary: (force && force.summary) || '', note,
    intro: { kind: (force && force.kind) || 'msg', lines: force && force.intro ? force.intro : dispatch },
    steps: [{
      id: 'job.taxi.s1', type: 'deliver', cargo: 'passenger', taxi: { ride: trip.ride.id, type: trip.ride.type, look: lk, seed, kid: !!trip.type.kid, deadline, lines: trip.lines, est, drop: h.heb('ל', destName), request, name: trip.ride.name || null },
      pickup: trip.pickup, dropoff: trip.dropoff, radius: 15,
      objective: `איסוף נוסע: ${pickName} · הורדת נוסע ${h.heb('ב', destName)}`,
    }],
    reward: { money: Math.round(est / 10) * 10 }, // מתעדכן בסוף הנסיעה: המונה + הטיפ
    bad: (force && force.bad) || null, rough: (force && force.rough) || null, badKind: (force && force.kind) || 'call',
    done: force && force.done ? [{ do: force.kind || 'call', lines: force.done }] : [], fail: { kind: 'scene', lines: [GEN.gone] }, variant: (trip.ride === ride && ride.from) || trip.ride.id, taxiRide: trip.ride.id,
  };
}

// נסיעה אל האי או ממנו. מהאי — רק כשהשחקן קרוב אליו; אחרת איסוף בעיר (מהמקום שכבר הוגרל) אל האי
function islandTrip(E, h, pp, seed, pick, only = null) {
  const W = E.api('world'), net = E.env().net;
  if (!W.poi('palm_hotel')) return null;
  const nearIsle = Math.hypot(h.here.x - PALM.C[0], h.here.z - PALM.C[1]) < 460; // על האי או בפתחו (הטיילת כ־590 מ' — לא)
  const list = ISLE_RIDES.filter((x) => (x.from === 'city') !== nearIsle);
  const ride = (only && ISLE_RIDES.find((x) => x.id === only)) || list[Math.floor(hash01(seed + 3) * list.length) % list.length];
  const villas = villaStops(net);
  const spot = (id, k) => {
    if (id === 'villa') { const v = villas[Math.floor(hash01(seed + k) * villas.length) % villas.length]; return v && { at: { x: v.x, z: v.z, heading: v.heading }, name: v.label }; }
    const p = W.poi(id);
    if (!p) return null;
    if (!onIsland(p)) return { at: id, name: h.poiName(id), p };
    const q = net.nearest(p.x, p.z, { maxDist: 60, filter: (e) => !e.bridge });
    return q && { at: { x: q.x, z: q.z, heading: q.heading }, name: h.poiName(id) };
  };
  const from = ride.from === 'city' ? { at: pick, name: h.poiName(pick) } : spot(ride.from, 4);
  const to = spot(ride.dest, 5);
  if (!from || !to) return null;
  const type = TYPES[ride.type] || TYPES.regular;
  const A = ride.from === 'city' ? pp : from.at, B = to.p || to.at;
  if (!A || !Number.isFinite(A.x)) return null;
  const lines = { board: ride.board, thanks: ride.thanks, late: ride.late || null, wild: ride.wild || null, ride: (ride.ride || []).slice(0, 2), kidThanks: ride.kidThanks || null };
  return {
    ride, type, lines, dist: Math.max(400, roadDist(net, A, B)), look: ride.looks[Math.floor(hash01(seed + 6) * ride.looks.length) % ride.looks.length],
    pickup: from.at, dropoff: to.at, pickName: from.name, destName: to.name, startAt: from.at,
  };
}

function terminalApi(E) { try { const c = E.api('city'); return c && typeof c.terminal === 'function' ? c.terminal() : null; } catch { return null; } }
function airportRide(E, h, r) {
  const tm = terminalApi(E);
  if (!tm || typeof tm.recentArrival !== 'function' || typeof tm.taxiStand !== 'function') return null;
  const fl = tm.recentArrival();
  const ap = E.api('world').poi('airport_terminal');
  if (!fl || !ap) return null;
  const near = D(h.here, ap) < 1400;
  if (r() > (near ? 0.55 : 0.25)) return null;
  const ride = RIDES.find((x) => x.id === 'landed');
  const dests = ride.dests.filter((d) => E.api('world').poi(d));
  if (!dests.length) return null;
  const dest = dests[Math.floor(r() * dests.length)];
  const stand = tm.taxiStand();
  const dp = E.api('world').poi(dest);
  const dist = Math.max(400, D(stand, dp) * 1.3);
  const lk = ride.looks[Math.floor(r() * ride.looks.length)];
  const night = E.isPhase('night') || E.isPhase('evening');
  const est = fareFor(dist, 0, night);
  const destName = h.poiName(dest);
  const lines = { board: ride.board, thanks: ride.thanks, late: null, wild: ride.wild, ride: ride.ride.slice(0, 2), kidThanks: null };
  const note = 'הנוסע נחת עכשיו ויוצא עם מזוודה. הטיפ — לפי איך שנהגת: מהירות, מכות, בלימות.';
  return {
    ...h.base, start: { at: 'airport_terminal' }, summary: '', note,
    intro: { kind: 'msg', lines: [{ id: 'taxi.dispatch', char: 'rivi', text: `נסיעה מהשדה: נוסע שנחת עכשיו מ${fl.city} (${fl.code} ${fl.num}) יוצא מאולם הנחיתות לתחנת המוניות של הטרמינל. עצור לידו — הוא יעלה עם המזוודה.` }] },
    steps: [{
      id: 'job.taxi.s1', type: 'deliver', cargo: 'passenger',
      taxi: { ride: ride.id, type: ride.type, look: lk, seed: Math.floor(r() * 1e6), kid: false, deadline: null, lines, est, drop: h.heb('ל', destName), request: '', name: null, stand, flight: fl },
      pickup: 'airport_terminal', dropoff: dest, radius: 15,
      objective: `איסוף נוסע: תחנת המוניות של הטרמינל · הורדת נוסע ${h.heb('ב', destName)}`,
    }],
    reward: { money: Math.round(est / 10) * 10 }, done: [], fail: { kind: 'scene', lines: [GEN.gone] }, variant: ride.id, taxiRide: ride.id,
  };
}

export function fareFor(meters, slowSec, night) {
  const f = TARIFF.open + TARIFF.perM * Math.max(0, meters) + TARIFF.perSlowSec * Math.max(0, slowSec || 0);
  return Math.round(Math.max(TARIFF.min, f) * (night ? TARIFF.night : 1) * 100) / 100;
}

// הטיפ לפי הנוחות, סוג הנוסע והבונוסים (comfort 0..100)
export function tipFor(meter, comfort, info = {}) {
  const type = TYPES[info.type] || TYPES.regular;
  if (info.late) return 0;
  const k = clamp((comfort - TIP.floor) / (100 - TIP.floor), 0, 1);
  if (k <= 0) return 0;
  let tip = meter * type.tipMax * k;
  if (!info.hits && comfort >= 60) tip += Math.min(TIP.clean, meter * TIP.cleanMax);
  if (info.early && comfort >= 60) tip += Math.min(TIP.early, meter * TIP.earlyMax);
  return Math.round(tip / 5) * 5;
}

// מה הוריד מהטיפ: האירועים שמפריעים לסוג הנוסע הזה (tol>0), מהכבד לקל → [{kind, name, n}]
export function tipBreakdown(typeId, inc) {
  const type = TYPES[typeId] || TYPES.regular;
  return Object.entries(inc || {}).filter(([k, n]) => n > 0 && ((type.tol[k] ?? 1) > 0))
    .map(([k, n]) => ({ kind: k, name: INC_NAMES[k] || k, n, w: n * (PENALTY[k] || 5) * (type.tol[k] ?? 1) }))
    .sort((a, b) => b.w - a.w).map(({ kind, name, n }) => ({ kind, name, n }));
}

// ---------- מונה על המסך (DOM קטן משלו) ----------
function createMeter() {
  if (typeof document === 'undefined' || !document.body) return null;
  if (!document.getElementById('tc-taxi-css')) {
    const css = document.createElement('style');
    css.id = 'tc-taxi-css';
    css.textContent = `
.tc-taxi{position:fixed;left:14px;top:114px;z-index:40;direction:rtl;min-width:178px;padding:10px 14px 9px;border-radius:14px;
 background:linear-gradient(170deg,rgba(18,20,26,.92),rgba(8,9,12,.9));border:1px solid rgba(255,206,60,.55);box-shadow:0 6px 22px rgba(0,0,0,.45);
 color:#f4f1e6;font:600 13px/1.35 var(--tc-font,system-ui,sans-serif);pointer-events:none;transition:opacity .3s}
.tc-taxi .tt{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12px;color:#ffd23c;letter-spacing:.02em}
.tc-taxi .tt b{background:#ffd23c;color:#111;border-radius:4px;padding:0 6px;font-size:11px}
.tc-taxi .fare{direction:ltr;text-align:center;font:700 32px/1.15 var(--tc-font-num,ui-monospace,monospace);color:#ffe27a;text-shadow:0 0 12px rgba(255,190,40,.35);margin:3px 0 2px}
.tc-taxi .row{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:#cfcab9}
.tc-taxi .stars{direction:ltr;color:#ffd23c;letter-spacing:1px}.tc-taxi .stars i{color:#4a4a52;font-style:normal}
.tc-taxi .say{margin-top:6px;padding:6px 9px;border-radius:12px 12px 12px 4px;background:rgba(255,255,255,.1);font-weight:500;font-size:12.5px;max-width:230px}
.tc-taxi .say:empty{display:none}
.tc-taxi .req{margin-top:5px;font-size:11.5px;font-weight:500;color:#ffe9a8;max-width:230px}.tc-taxi .req:empty{display:none}
.tc-taxi.pulse{border-color:#ff6a4a;box-shadow:0 0 0 2px rgba(255,106,74,.45),0 6px 22px rgba(0,0,0,.45)}`;
    document.head.appendChild(css);
  }
  const el = document.createElement('div');
  el.className = 'tc-taxi';
  el.innerHTML = '<div class="tt"><span>מונה</span><b class="tar">תעריף 1</b></div><div class="fare">₪ 0.00</div>'
    + '<div class="row"><span>נוחות</span><span class="stars"></span></div><div class="row"><span class="tl">טיפ צפוי</span><span class="tip">₪0</span></div>'
    + '<div class="row time" style="display:none"><span>להגיע תוך</span><span class="tm"></span></div><div class="req"></div><div class="say"></div>';
  document.body.appendChild(el);
  const q = (s) => el.querySelector(s);
  const parts = { fare: q('.fare'), tar: q('.tar'), stars: q('.stars'), tip: q('.tip'), time: q('.time'), tm: q('.tm'), say: q('.say'), req: q('.req') };
  const last = {};
  const put = (k, v, prop = 'textContent') => { if (last[k] !== v) { last[k] = v; parts[k][prop] = v; } };
  let pulseT = 0;
  return {
    set(m) {
      put('fare', '₪ ' + m.fare.toFixed(2));
      put('tar', m.night ? 'תעריף 2 · לילה' : 'תעריף 1');
      const n = Math.round(clamp(m.comfort, 0, 100) / 20);
      put('stars', '★'.repeat(n) + '<i>' + '★'.repeat(5 - n) + '</i>', 'innerHTML');
      put('tip', '₪' + m.tip);
      const on = m.timeLeft != null ? 1 : 0;
      if (last.timeOn !== on) { last.timeOn = on; parts.time.style.display = on ? '' : 'none'; }
      if (on) {
        const s = Math.max(0, Math.ceil(m.timeLeft));
        put('tm', Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
      }
      put('say', m.say || '');
      put('req', m.req ? 'בקשה: ' + m.req : '');
      if (m.pulse && pulseT <= 0) { el.classList.add('pulse'); pulseT = 0.6; }
      if (pulseT > 0) { pulseT -= m.dt || 0.016; if (pulseT <= 0) el.classList.remove('pulse'); }
    },
    remove() { el.remove(); },
    el,
  };
}

// ---------- הכניסה לרכב ----------
// ההליכה אל הדלת, הדלת, הישיבה (חגורה) והיציאה — בקוד המשותף לכל הנוסעים: player/npc/riders.js (npc.board / npc.alight).
// הנוסע במושב שליד הנהג (הדלת שבצד המדרכה), הילד — מאחור מימין; החבר לדרך (יוני) מפנה את המקום ועובר אחורה.
// מקום על המדרכה ליד נקודת כביש: מתרחקים לצד הימני של הכביש עד שיוצאים ממנו
export function sidewalk(E, q, side = 1) {
  if (!q) return null;
  const C = E.api('city');
  const h = q.heading || 0;
  for (let ex = 1.5; ex <= 9; ex += 0.5) {
    const s = E.shoulder(q, ex);
    if (!s) break;
    const x = q.x + (s.x - q.x) * side, z = q.z + (s.z - q.z) * side;
    let road = false;
    try { road = !!C.onRoad(x, z); } catch { road = false; }
    if (!road && !E.isWater(x, z)) {
      const s2 = E.shoulder(q, ex + 0.7);
      const fx = q.x + (s2.x - q.x) * side, fz = q.z + (s2.z - q.z) * side;
      return { x: fx, z: fz, heading: headingOf(q.x - fx, q.z - fz), along: h };
    }
  }
  const s = E.shoulder(q, 3);
  return s ? { x: s.x, z: s.z, heading: headingOf(q.x - s.x, q.z - s.z), along: h } : null;
}

// ---------- הנוסעים שהולכים משם (אחרי שהעבודה נגמרה) ----------
const leavers = [];
// נקרא מ-side.tick: ממשיכים ללכת על המדרכה, ונעלמים כשרחוקים מהשחקן או אחרי 25 שנ'
export function tickTaxiLeavers(E, dt) {
  if (!leavers.length) return;
  const N = npcOf(E);
  const p = E.pos();
  for (let i = leavers.length - 1; i >= 0; i--) {
    const l = leavers[i];
    l.t += dt;
    if (l.path) { if (!walkPath(l, dt) || (l.t > 6 && D(p, l) > 140)) { if (N) N.despawn(l.id); leavers.splice(i, 1); } continue; }
    const sp = 1.25;
    l.x += Math.sin(l.h) * sp * dt; l.z -= Math.cos(l.h) * sp * dt;
    if (l.t > 25 || (l.t > 4 && D(p, l) > 55)) { if (N) N.despawn(l.id); leavers.splice(i, 1); }
  }
}
// ירד בבית הכנסת הגדול: הולך ברחבה ובמדרגות עד הדלת, ונכנס (נעלם בפתח)
const SHUL_SPEED = 1.45;
function walkPath(l, dt) {
  let d = SHUL_SPEED * dt;
  while (l.i < l.path.length) {
    const b = l.path[l.i], dx = b.x - l.x, dz = b.z - l.z, L2 = Math.hypot(dx, dz);
    if (L2 > 0.01) l.h = headingOf(dx, dz);
    if (L2 > d) { l.x += (dx / L2) * d; l.z += (dz / L2) * d; break; }
    l.x = b.x; l.z = b.z; d -= L2; l.i++;
  }
  l.y = walkY(sOf(l.x, l.z));
  return l.i < l.path.length;
}
function walkToShul(st, E) {
  const V = E.api('vehicles'), N = st.N, v = V.get(st.vid), g = N.get(PAX);
  if (!v || !g) return;
  const sp = (V.spec && V.spec(v.type)) || {};
  const l = { id: PAX, x: g.x, z: g.z, h: g.heading || 0, t: 0, i: 1, y: undefined, path: walkIn(g, { x: v.x, z: v.z, heading: v.heading, len: sp.len || 4.6, w: sp.w || 1.85 }) };
  N.unride(PAX);
  leavers.push(l);
  st.walksIn = true;
  N.follow(PAX, () => ({ x: l.x, y: l.y, z: l.z, heading: l.h, state: 'walk', speed: SHUL_SPEED }));
}
function npcOf(E) {
  try { return E.api('npc'); } catch { return null; }
}

// ---------- השלב ----------
const PAX = 'taxi_pax', KID = 'taxi_kid';
const TX = {
  enter(M, s, st, E) {
    const T = s.taxi;
    st.phase = 'pickup';
    st.person = true;
    st.pick = E.place(s.pickup, 'road');
    st.drop = E.place(s.dropoff, 'road');
    st.spot = sidewalk(E, st.pick, 1);
    // מהשדה: התחנה של הטרמינל (המכונית עוצרת בכביש שמולה), והנוסע יוצא מדלתות אולם הנחיתות
    if (T.stand) { st.spot = { x: T.stand.x, z: T.stand.z, heading: T.stand.heading || 0, along: Math.PI / 2 }; st.pick = T.stand.road ? { ...T.stand.road } : { x: T.stand.x, z: T.stand.z - 7, heading: Math.PI / 2 }; }
    st.meters = 0; st.slow = 0; st.comfort = 100; st.hits = 0; st.inc = {}; st.cool = {}; st.log = [];
    st.night = E.isPhase('night');
    st.wait = 0; st.say = ''; st.sayT = 0; st.lineT = 0; st.rideIdx = 0; st.prevKmh = 0; st.overT = 0;
    st.hornPrev = false; st.radioAsk = null; st.radioAsked = false; st.radioThanked = false; st.rideT = 0;
    st.r = mulberry(T.seed || 1);
    // הנוסע (והילד) מחכים על המדרכה
    const N = npcOf(E);
    st.N = N && typeof N.spawn === 'function' ? N : null;
    if (st.N && st.spot) {
      for (const id of [PAX, KID]) { st.N.follow && st.N.follow(id, null); st.N.despawn(id); leavers.splice(0, leavers.length, ...leavers.filter((l) => l.id !== id)); }
      const lp = look(T.look, st.r) || look('bochur', st.r), lk = T.kid ? look('kid', st.r) : null;
      const door = T.stand && T.stand.door;
      const kp = T.kid ? kidSpot(st.spot) : null;
      // r4-stall-warp: הדמויות נבנות מראש, אחת בכל פריים (npc/pool.js), ומוצבות על המדרכה כשהן מוכנות (בבדיקות — מיד)
      prebuildNpc(lp); if (lk) prebuildNpc(lk);
      st.spawnT = 0;
      st.spawnPax = () => {
        st.spawnPax = null; st.waving = null;
        st.hasPax = st.N.spawn(PAX, { x: door ? door.x : st.spot.x, z: door ? door.z : st.spot.z, heading: st.spot.heading, look: lp });
        if (door && st.hasPax) {
          // הולך מהדלתות אל התחנה (עם המזוודה מהסרט)
          const L2 = D(door, st.spot), self = st;
          st.exitW = { from: { x: door.x, z: door.z }, t: 0, dur: Math.max(1, L2 / 1.25), h: headingOf(st.spot.x - door.x, st.spot.z - door.z) };
          st.N.follow(PAX, () => {
            const w = self.exitW; if (!w) return { x: self.spot.x, z: self.spot.z, heading: self.spot.heading, state: 'stand' };
            const k = clamp(w.t / w.dur, 0, 1);
            return { x: lerp(w.from.x, self.spot.x, k), z: lerp(w.from.z, self.spot.z, k), heading: w.h, state: 'walk', speed: 1.25 };
          });
        }
        if (T.kid) {
          st.hasKid = st.N.spawn(KID, { x: kp.x, z: kp.z, heading: st.spot.heading, look: lk });
          st.kidPos = kp;
        }
      };
      st.paxReady = () => npcReady(lp) && (!lk || npcReady(lk));
      if (st.paxReady()) st.spawnPax();
    }
    st.meter = null;
    // הסבלנות לפי המרחק: מי שרחוק (משימת צד, התחלה מהטלפון) לא נכשל לפני שהיה יכול להגיע
    st.patience = Math.max(PATIENCE, 70 + (D(E.pos(), st.spot || st.pick || E.pos()) * 1.35) / 9);
  },
  tick(M, s, st, E, dt) {
    const T = s.taxi;
    if (st.spawnPax && ((st.spawnT += dt) > 3 || st.paxReady())) st.spawnPax();
    const p = E.pos();
    const V = E.api('vehicles');
    st.sayT -= dt; if (st.sayT <= 0) st.say = '';
    if (st.talkT > 0) { st.talkT -= dt; if (st.talkT <= 0 && st.N) { st.N.talk(st.talkWho || PAX, false); } }
    // ---- מחכה על המדרכה
    if (st.phase === 'pickup') {
      st.wait += dt;
      if (st.exitW) {
        st.exitW.t += dt;
        if (st.exitW.t >= st.exitW.dur && st.N) { st.exitW = null; st.N.follow(PAX, null); st.N.spawn(PAX, { x: st.spot.x, z: st.spot.z, heading: st.spot.heading }); }
      }
      if (st.wait > st.patience && D(p, st.pick) > 40) { sayLine(M, st, E, GEN.gone); return { fail: 'left' }; }
      const near = D(p, st.spot || st.pick) < WAVE_R;
      if (st.N && near !== st.waving) { st.waving = near; st.N.wave(PAX, near); if (st.hasKid) st.N.wave(KID, near); }
      if (st.N && near) st.N.lookAt(PAX, p.x, null, p.z);
      // ממהר שמחכה — מסתכל בשעון מדי פעם (כשלא מנופף)
      if ((TYPES[T.type] || {}).rush && !near && (st.watchT = (st.watchT ?? 2) - dt) <= 0) { st.watchT = 6 + st.r() * 3; gest(E, st, 'watch', 1.8); }
      const tgt = st.spot || st.pick;
      // עוצרים ליד הנוסע — או ליד נקודת ה-GPS (באמצע בין הכביש למדרכה; כשהמדרכה רחוקה מהכביש היא רחוקה ממנו)
      const mid = st.spot && st.pick ? { x: (st.spot.x + st.pick.x) / 2, z: (st.spot.z + st.pick.z) / 2 } : tgt;
      if (p.vid && (D(p, tgt) <= (s.radius || 15) + 2 || D(p, mid) <= 8) && p.kmh < BOARD_STOP) startBoard(M, s, st, E);
      return null;
    }
    // ---- עולה לרכב (riders.js: הליכה אל הדלת, פתיחה, ישיבה, סגירה)
    if (st.phase === 'board') {
      const v = V.get(st.vid);
      if (!v) { st.phase = 'pickup'; return null; }
      st.bt += dt;
      const seated = (id) => { const r = st.N && st.N.riding(id); return !!(r && r.phase === 'in'); };
      // נסעת לפני שהוא נכנס? הוא חוזר למדרכה ומחכה
      if (st.boarded && (!st.N.riding(PAX) || (st.kidBoarded && !st.N.riding(KID)))) { cancelBoard(st, E); return null; }
      if (!st.boarded && D(v, st.stopAt) > 6) { cancelBoard(st, E); return null; }
      const inCar = st.boarded ? seated(PAX) && (!st.kidBoarded || seated(KID)) : st.bt >= st.tIn;
      if (inCar) {
        st.phase = 'drop';
        st.req = null; // גם ברגל השלב רץ: הנוסע מחכה ברכב (המטרה — לחזור אליו)
        st.t0 = M.t; st.lineT = 0; st.prev = { x: v.x, z: v.z };
        st.d0 = Math.max(80, D(v, st.drop || v));
        st.meter = createMeter();
        E.notify('הנוסע עלה · סע ליעד', { kind: 'ok' });
        if (T.lines.board) sayLine(M, st, E, T.lines.board);
        // נוסע שקט והרדיו דולק — מבקש לכבות (אחרי שורת העלייה)
        if ((TYPES[T.type] || {}).quiet && radioOn(E)) st.radioAsk = M.t + (T.lines.board ? readTime(T.lines.board.text) + 0.8 : 1.5);
        E.stepChanged(M);
      }
      return null;
    }
    // ---- הנסיעה
    if (st.phase === 'drop') {
      // הנוסע יושב ברכב אחד: יצאת ממנו (או לקחת רכב אחר) — הוא מחכה בו, אומר משהו, ואחרי דקה יוצא והולך
      if (p.vid !== st.vid) {
        if (!V.get(st.vid)) return { fail: 'wrecked' };
        st.alone = (st.alone || 0) + dt;
        if (!st.aloneSaid && st.alone > 5) { st.aloneSaid = true; sayLine(M, st, E, GEN.alone); }
        if (st.alone > ALONE_MAX) { st.gaveUp = true; return { fail: 'left' }; } // השורה — def.fail ("הזמנתי מונית אחרת")
        if (st.meter) updateMeter(s, st, dt);
        return null;
      }
      if (st.alone) { st.comfort = clamp(st.comfort - Math.min(30, st.alone), 0, 100); st.alone = 0; E.stepChanged(M); }
      const tel = p.vid ? V.telemetry(p.vid) : null;
      if (tel) {
        const kmh = Math.abs(tel.kmh || 0);
        st.meters += Math.min(Math.abs(tel.speed || 0) * dt, 4);
        if (kmh < TARIFF.slowKmh) st.slow += dt;
        watchDriving(M, s, st, E, p, tel, kmh, dt);
        st.prevKmh = kmh;
      }
      for (const k of Object.keys(st.cool)) st.cool[k] -= dt;
      st.rideT += dt;
      watchRadio(M, s, st, E);
      // משפטים בדרך: אחרי 6 שנ', ובערך באמצע
      const left = st.drop ? D(p, st.drop) : 0;
      const prog = 1 - left / st.d0;
      st.lineT += dt;
      const rl = T.lines.ride || [];
      if (st.rideIdx < rl.length && !E.busy(M) && ((st.rideIdx === 0 && st.lineT > 6) || (st.rideIdx === 1 && prog > 0.5 && st.lineT > 14))) {
        const ln = rl[st.rideIdx++];
        sayLine(M, st, E, ln, /kid/.test(ln.id) ? KID : PAX);
      }
      // ממהר ומאחר — מזכיר פעם אחת
      const tl = timeLeftOf(M, s, st);
      if (tl != null && !st.hurried && tl < (T.deadline || 60) * 0.35 && tl > 0) { st.hurried = true; sayLine(M, st, E, pickOf(st, GEN.hurry)); gest(E, st, 'watch', 2.2); }
      // ממהר: כשהזמן אוזל — מסתכל בשעון כל כמה שניות
      if (tl != null && tl < (T.deadline || 60) * 0.7 && (st.watchT = (st.watchT ?? 0) - dt) <= 0) { st.watchT = 8 + st.r() * 4; gest(E, st, 'watch', 1.8); }
      updateMeter(s, st, dt);
      if (st.drop && p.vid && D(p, st.drop) <= (s.radius || 15) && p.kmh < BOARD_STOP) startAlight(M, s, st, E);
      return null;
    }
    // ---- יורד
    if (st.phase === 'alight') {
      st.bt += dt;
      // הילד יוצא חצי שנייה אחרי אבא
      if (st.kidOut && st.bt >= 0.5) { st.kidOut = false; st.N.alight(KID, { out: st.kidOutAt, leaveH: st.leaveH }); }
      // יצא מהרכב אחרי נסיעה טובה — יד על הלב, "תודה"
      if (st.thankful && !st.thanked && st.bt > 0.9) { st.thanked = true; gest(E, st, 'thanks', 2.4); }
      updateMeter(s, st, dt);
      if (st.bt >= st.tOut) return 'done';
    }
    return null;
  },
  event(M, s, st, E, type, e) {
    if (st.phase !== 'drop') return;
    const p = E.pos();
    if (type === 'vehicle:collision' && e && e.vid === p.vid) {
      const imp = Number(e.impulse) || 4;
      if (imp <= 3 || (e.other === 'terrain' && imp < 6)) return;
      incident(M, s, st, E, 'hit', clamp(PENALTY.hit + (imp - 3) * 1.5, PENALTY.hit, 35));
    }
    if (type === 'vehicle:airborne' && e && e.vid === p.vid) incident(M, s, st, E, 'air', PENALTY.air);
  },
  target(M, s, st, E) {
    if (st.phase === 'pickup' || st.phase === 'board') {
      // הנוסע רחוק מנקודת הכביש (כיכר, רחבה — m05) — הסמן ליד הנוסע עצמו, כדי שעצירה בסמן תעלה אותו
      const tg = st.spot && st.pick ? (D(st.spot, st.pick) > 12 ? { x: st.spot.x, z: st.spot.z } : { x: (st.spot.x + st.pick.x) / 2, z: (st.spot.z + st.pick.z) / 2 }) : st.pick;
      return tg && { ...tg, radius: s.radius || 15, label: 'איסוף נוסע' };
    }
    if (st.phase === 'drop' && E.pos().vid !== st.vid) { const v = E.vehicle(st.vid); if (v) return { x: v.x, z: v.z, radius: 4, label: 'הנוסע מחכה ברכב' }; }
    return st.drop && { ...st.drop, radius: s.radius || 15, label: 'הורדת נוסע' };
  },
  objective(M, s, st, E) {
    const T = s.taxi;
    if (st.phase === 'pickup') {
      const near = E && st.spot && D(E.pos(), st.spot) < 60;
      return near ? 'עצור ליד הנוסע — הוא יעלה לבד' : `סע אל הנוסע · ${String(s.objective).replace(/^איסוף נוסע: /, '').split(' · ')[0]}`;
    }
    if (st.phase === 'board') return 'הנוסע עולה… חכה רגע';
    if (st.phase === 'alight') return 'הנוסע יורד · ₪' + (st.pay || 0) + (st.tip ? ' (טיפ ₪' + st.tip + ')' : '');
    if (E && st.vid && E.pos().vid !== st.vid) return 'הנוסע מחכה לך ברכב — חזור אליו (E)';
    return 'סע ' + T.drop + ' · מונה ₪' + Math.floor(st.fare || 0);
  },
  // באיסוף: השעון מופיע כשנשארה דקה ורבע (קודם העבודה נכשלה ב"נגמר הזמן" בלי שום שעון)
  timeLeft(M, s, st) { if (st.phase === 'pickup') { const l = (st.patience || PATIENCE) - st.wait; return l < 75 ? Math.max(0, l) : null; } return st.phase === 'drop' ? timeLeftOf(M, s, st) : null; },
  exit(M, s, st, E) {
    if (st.meter) { st.meter.remove(); st.meter = null; }
    const N = st.N;
    if (!N) return;
    for (const id of [PAX, KID]) {
      if (id === KID && !st.hasKid) continue;
      N.wave(id, false); N.talk(id, false);
      if (id === PAX && st.walksIn) continue; // הולך אל בית הכנסת (leavers)
      // יורד ברגע זה (riders.js ממשיך: יוצא, הולך לדרכו ונעלם רחוק) — לא נוגעים
      const r = N.riding(id);
      if (st.phase === 'alight' && r && r.phase !== 'in') continue;
      if ((st.phase === 'alight' || st.gaveUp) && r && r.phase === 'in') { N.alight(id, { leaveH: st.leaveH }); continue; }
      // לא עלה — הולך משם על המדרכה; עדיין יושב ברכב (העבודה נכשלה באמצע) — נעלם
      const out = st.phase === 'pickup' || (st.phase === 'board' && !(r && r.phase === 'in'));
      if (r) N.unride(id);
      const g = N.get(id);
      if (out && g) {
        const h = st.spot ? st.spot.along || 0 : g.heading;
        const l = { id, x: g.x, z: g.z, h, t: 0 };
        leavers.push(l);
        N.follow(id, () => ({ x: l.x, z: l.z, heading: l.h, state: 'walk', speed: 1.25 }));
      } else { N.follow(id, null); N.despawn(id); }
    }
  },
};

function kidSpot(sp) { return { x: sp.x + Math.sin(sp.along || 0) * 0.85, z: sp.z - Math.cos(sp.along || 0) * 0.85 }; }

export function mulberry(seed) {
  let a = seed >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function pickOf(st, arr) { return arr[Math.floor(st.r() * arr.length) % arr.length]; }

const s0Char = (M, who) => { const b = who === PAX && M.step && M.step.taxi && M.step.taxi.lines.board; return b && b.char !== 'client' ? b.char : null; };
function sayLine(M, st, E, line, who = PAX) {
  if (!line) return;
  // נוסע עם שם (מנשה) — גם השורות הכלליות בקול ובשם שלו
  const own = s0Char(M, who);
  if (own && line.char === 'client') line = { ...line, char: own };
  // נוסע עם שם אבל בלי קול משלו (אליהו, ר' פנחס) — השם שלו בכתובית, לא "לקוח"
  const nm = who === PAX && line.char === 'client' && M.step && M.step.taxi && M.step.taxi.name;
  if (nm) line = { ...line, name: nm };
  E.say(M, { kind: 'scene', lines: [line] });
  st.say = line.text; st.sayT = readTime(line.text) + 0.6;
  if (st.N) { st.N.talk(who, true); st.talkWho = who; st.talkT = readTime(line.text); }
}

// מחווה של הנוסע (npc.gesture) — ורואים אותה: נאחז / מסתכל בשעון / יד על הלב
function gest(E, st, kind, sec, who = PAX) {
  if (!st.N || !st.N.gesture) return;
  if (st.N.gesture(who, kind, sec)) { (st.gestLog || (st.gestLog = [])).push(kind); E.emit('taxi:gesture', { kind, who }); }
}
function timeLeftOf(M, s, st) {
  const T = s.taxi;
  if (!T.deadline || st.t0 == null) return null;
  return T.deadline - ((st.tEnd != null ? st.tEnd : M.t) - st.t0);
}

// ---- הנוסע הולך אל הרכב (riders.js)
function startBoard(M, s, st, E) {
  const p = E.pos();
  if (st.spawnPax) st.spawnPax(); // עצרו לידו עוד לפני שהיה מוכן
  if (st.exitW) { st.exitW = null; if (st.N) st.N.spawn(PAX, { x: st.spot.x, z: st.spot.z, heading: st.spot.heading }); }
  st.vid = p.vid;
  const V = E.api('vehicles');
  const v = V.get(st.vid);
  if (!v) return;
  st.phase = 'board';
  { const U = E.api('ui'); if (U.closeBrief) U.closeBrief(); } // הבקשה של הנוסע כתובה על המונה
  st.bt = 0;
  st.stopAt = { x: v.x, z: v.z };
  st.boarded = false; st.kidBoarded = false;
  E.stepChanged(M);
  if (!st.N || !st.hasPax) { st.tIn = 0.2; return; }
  st.N.wave(PAX, false);
  if (st.hasKid) st.N.wave(KID, false);
  const seat = st.N.board(PAX, { vid: st.vid, seat: ['front', 'rearR', 'rearL', 'rearM'] });
  st.boarded = !!seat;
  if (st.hasKid) st.kidBoarded = !!st.N.board(KID, { vid: st.vid, seat: ['rearR', 'rearL', 'rearM', 'front'], kid: true });
  if (!st.boarded) st.tIn = 0.2; // אין מושב פנוי (לא אמור לקרות במונית) — ממשיכים בלי דמות
}
function cancelBoard(st, E) {
  st.phase = 'pickup';
  if (st.N) {
    st.N.unride(PAX); st.N.spawn(PAX, { x: st.spot.x, z: st.spot.z, heading: st.spot.heading });
    if (st.hasKid) { st.N.unride(KID); st.N.spawn(KID, { x: st.kidPos.x, z: st.kidPos.z, heading: st.spot.heading }); }
    st.waving = false;
  }
  E.notify('הנוסע חזר למדרכה — עצור לידו', { kind: 'warn' });
}

// ---- ביעד: משלמים ויורדים
function startAlight(M, s, st, E) {
  const T = s.taxi;
  const p = E.pos();
  st.phase = 'alight';
  st.vid = p.vid || st.vid;
  st.bt = 0;
  st.tEnd = M.t;
  const tl = timeLeftOf(M, s, st);
  const late = tl != null && tl < 0;
  const early = tl != null && tl > 0;
  st.fare = fareFor(st.meters, st.slow, st.night);
  const meter = Math.round(st.fare);
  st.tip = tipFor(meter, st.comfort, { type: T.type, hits: st.hits, early, late });
  st.pay = meter + st.tip;
  st.result = { pay: st.pay, fare: meter, tip: st.tip, comfort: Math.round(st.comfort), meters: Math.round(st.meters), late, early, dmg: 0, timeLeft: tl, time: T.deadline, breakdown: tipBreakdown(T.type, st.inc) };
  M.def.reward = { ...(M.def.reward || {}), money: st.pay };
  // bad — איחר; rough — הגיע בזמן אחרי נסיעה פרועה. לא "נהגת כמו שעון", וגם לא "הוא עולה על הטיסה הבאה" כשהספיק
  if (M.def.gig && (late || st.comfort < 40)) { const L = late ? M.def.bad : M.def.rough; M.def.done = L ? [{ do: M.def.badKind, lines: L }] : []; }
  E.emit('taxi:fare', { ride: T.ride, type: T.type, ...st.result, incidents: { ...st.inc }, gestures: [...new Set(st.gestLog || [])] });
  // יוצאים לצד המדרכה (ימין הרכב), והולכים משם קדימה לאורכה (riders.js)
  const v = E.api('vehicles').get(st.vid);
  st.leaveH = v ? v.heading : p.heading || 0;
  if (st.N && st.hasPax) st.N.alight(PAX, { leaveH: st.leaveH, ...(s.dropoff === SHUL ? { onOut: () => walkToShul(st, E) } : {}) });
  if (st.N && st.hasKid) { st.kidOut = true; st.kidOutAt = v ? { x: v.x + Math.cos(v.heading) * 3 + Math.sin(v.heading) * 0.8, z: v.z + Math.sin(v.heading) * 3 - Math.cos(v.heading) * 0.8 } : null; }
  st.tOut = 2.2 + (T.kid ? 0.5 : 0);
  // התודה — לפי הנסיעה
  const good = st.comfort >= 60 && !late;
  st.thankful = good;
  let line = late ? T.lines.late || GEN.meh : good ? T.lines.thanks || GEN.meh : st.comfort >= TIP.floor ? GEN.meh : (T.lines.wild || GEN.bad);
  sayLine(M, st, E, line);
  if (T.kid && good && T.lines.kidThanks) E.say(M, { kind: 'scene', lines: [T.lines.kidThanks] });
  E.notify(`מונה ₪${meter}${st.tip ? ' + טיפ ₪' + st.tip : ' · בלי טיפ'}${st.night ? ' · תעריף לילה' : ''}`, { kind: st.tip ? 'ok' : 'warn', urgent: true, ms: 3500 });
  // פירוט: מה הוריד מהטיפ (רק מה שמפריע לנוסע הזה)
  E.notify(st.result.breakdown.length ? 'הטיפ ירד בגלל: ' + st.result.breakdown.map((b) => `${b.name} ×${b.n}`).join(' · ') : late ? 'איחור — בלי טיפ' : 'נסיעה חלקה — הנוסע מרוצה', { kind: st.result.breakdown.length ? 'warn' : 'ok', ms: 4000 });
  E.stepChanged(M);
}

// ---- הנהיגה: רמזור אדום, מהירות, החלקה, בלימה חזקה
let SIGNALS = null;
function signals(E) {
  if (SIGNALS) return SIGNALS;
  SIGNALS = [];
  try { for (const n of (E.api('city').roadGraph() || {}).nodes || []) if (n.signal) SIGNALS.push({ id: n.id, x: n.x, z: n.z }); } catch { /* */ }
  return SIGNALS;
}
function radioOn(E) {
  try { const id = E.api('audio').station(); return !!id && id !== 'off'; } catch { return false; }
}
// הרדיו: נוסע שקט מבקש לכבות; אם לא כיבו — הנוחות יורדת כל 8 שנ'. אוהב מהירות נהנה ממנו
function watchRadio(M, s, st, E) {
  const T = s.taxi;
  const type = TYPES[T.type] || TYPES.regular;
  const k = (type.tol && type.tol.radio) || 0;
  if (!k) return;
  const on = radioOn(E);
  if (st.radioAsk != null && M.t >= st.radioAsk) {
    st.radioAsk = null;
    if (on) { st.radioAsked = true; st.radioAskedT = st.rideT; sayLine(M, st, E, GEN.radioAsk); }
  }
  if (type.quiet && st.radioAsked && !on && !st.radioThanked) { st.radioThanked = true; sayLine(M, st, E, GEN.radioThanks); }
  if (!on) return;
  if (type.quiet && (st.radioAsk != null || st.rideT - (st.radioAskedT ?? 0) < RADIO_GRACE)) return;
  if (st.rideT < RADIO_GRACE) return;
  incident(M, s, st, E, 'radio', PENALTY.radio);
}
function watchDriving(M, s, st, E, p, tel, kmh, dt) {
  // צפירה (H): כל לחיצה — אירוע
  const hd = hornDown();
  if (hd && !st.hornPrev) incident(M, s, st, E, 'horn', PENALTY.horn);
  st.hornPrev = hd;
  // אור אדום
  if (kmh > RED.minKmh) {
    for (const n of signals(E)) {
      if (Math.abs(n.x - p.x) > RED.radius || Math.abs(n.z - p.z) > RED.radius) continue;
      if (st.cool['red:' + n.id] > 0) continue;
      let lt = 'green';
      try { lt = E.api('traffic').signal(n.id, (p.heading || 0) + Math.PI); } catch { lt = 'green'; }
      if (lt === 'red') { st.cool['red:' + n.id] = 12; incident(M, s, st, E, 'red', PENALTY.red); }
    }
  }
  // מהירות מופרזת (מעל 130% מהמותר ועוד 15) — יותר משנייה וחצי
  let lim = 50;
  try { const q = E.env().net.nearest(p.x, p.z, { maxDist: 25 }); const c = q && (E.env().net.classes || {})[q.cls]; if (c && c.speed) lim = c.speed; } catch { /* */ }
  if (kmh > lim * 1.3 + 15) { st.overT += dt; if (st.overT > 1.5) { st.overT = 0; incident(M, s, st, E, 'speed', PENALTY.speed); } } else st.overT = Math.max(0, st.overT - dt);
  // החלקה / דריפט
  if (kmh > 20 && ((tel.slip || 0) > 0.75 || Math.abs(tel.drift || 0) > 20)) incident(M, s, st, E, 'skid', PENALTY.skid);
  // בלימה חזקה: עצירת פתאום ממהירות גבוהה — ירידה של 34 קמ"ש ומעלה בתוך שנייה, כשבתחילתה נסעת מעל 58 (נוסע שקט — מעל 46).
  // (במקלדת הבלם הוא "הכול או כלום", 11 מ'/שנ'² — מדידה: כל נגיעה ב-S נחשבה בלימה חזקה, 34 בנסיעה אחת)
  const B = st.kmhLog || (st.kmhLog = []);
  B.push(kmh); if (B.length > 60) B.shift();
  if (B.length > 20 && B[0] > (((TYPES[s.taxi.type] || {}).quiet) ? 46 : 58) && B[0] - kmh > 34) { B.length = 0; incident(M, s, st, E, 'brake', PENALTY.brake); }
}
const RUSH_NOT = new Set(['taxi.gen.red2', 'taxi.gen.wild1', 'taxi.gen.wild3']);
function incident(M, s, st, E, kind, amount) {
  if (st.cool[kind] > 0) return;
  st.cool[kind] = COOL[kind] || 3;
  const T = s.taxi;
  const type = TYPES[T.type] || TYPES.regular;
  const k = type.tol[kind] ?? 1;
  const d = amount * k;
  if (!d) return; // לא מפריע לו בכלל
  st.comfort = clamp(st.comfort - d, 0, 100);
  st.inc[kind] = (st.inc[kind] || 0) + 1;
  if (kind === 'hit') st.hits++;
  st.pulse = d > 0;
  // מכה / בלימה / החלקה / קפיצה / אדום — הנוסע (והילד) נאחזים
  if (d > 0 && ['hit', 'brake', 'skid', 'air', 'red'].includes(kind)) { gest(E, st, 'brace', kind === 'hit' || kind === 'air' ? 1.6 : 1.2); if (st.hasKid) gest(E, st, 'brace', 1.6, KID); }
  E.emit('taxi:incident', { kind, comfort: Math.round(st.comfort), delta: -Math.round(d) });
  // תגובה — לא יותר ממשפט בכל 14 שנ', ואחרי 5 משפטים רק על מכות; ולא באמצע משפט אחר (היו 14 "לאט, בבקשה" בנסיעה אחת)
  if (M.t - (st.lastGripe ?? -99) < 14 || st.sayT > 0 || ((st.gripes || 0) >= 5 && kind !== 'hit')) return;
  st.lastGripe = M.t; st.gripes = (st.gripes || 0) + 1;
  let pool;
  if (d < 0) pool = GEN.fan;
  else if (kind === 'horn') pool = GEN.horn;
  else if (kind === 'radio') pool = GEN.radio;
  else if (type.quiet && kind === 'brake') pool = GEN.brakeQ;
  else if (type.kid) pool = GEN.family;
  else if (type.quiet) pool = T.lines.wild ? [T.lines.wild, ...GEN.quiet] : GEN.quiet;
  else pool = kind === 'hit' ? GEN.hit : kind === 'red' ? GEN.red : GEN.wild;
  if (type.rush) pool = pool.filter((l) => !RUSH_NOT.has(l.id)); // ממהר לא אומר "לאט" ו"אני לא ממהר"
  if (!pool.length) return;
  const said = st.said || (st.said = new Set());
  let fresh = pool.filter((l) => !said.has(l.id));
  if (!fresh.length) { for (const l of pool) said.delete(l.id); fresh = pool; }
  const line = pickOf(st, fresh);
  said.add(line.id);
  sayLine(M, st, E, line);
}

function updateMeter(s, st, dt) {
  const T = s.taxi;
  if (st.phase === 'drop') st.fare = fareFor(st.meters, st.slow, st.night);
  const meter = st.phase === 'alight' ? Math.round(st.fare) : st.fare;
  if (!st.meter) return;
  st.meter.set({
    fare: meter, night: st.night, comfort: st.comfort, dt,
    tip: st.phase === 'alight' ? st.tip : tipFor(Math.round(st.fare), st.comfort, { type: T.type, hits: st.hits }),
    timeLeft: st.phase === 'drop' ? st.tl : null, say: st.say, pulse: st.pulse, req: T.request || '',
  });
  st.pulse = false;
}

// ---- החיבור ל-steps.js: deliver עם s.taxi → כאן; כל השאר — כרגיל
export function withTaxi(base) {
  const out = {};
  const keys = new Set([...Object.keys(base), ...Object.keys(TX)]);
  for (const k of keys) {
    if (typeof (base[k] || TX[k]) !== 'function') continue;
    out[k] = (M, s, st, E, ...a) => {
      if (s && s.taxi && TX[k]) {
        if (k === 'tick' || k === 'objective') st.tl = timeLeftOf(M, s, st);
        return TX[k](M, s, st, E, ...a);
      }
      return base[k] ? base[k](M, s, st, E, ...a) : undefined;
    };
  }
  return out;
}
