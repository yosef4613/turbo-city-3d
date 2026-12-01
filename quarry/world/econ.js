/* ===== quarry/world/econ.js — מספרי הכלכלה (טורבו סיטי 3D, סבב 1) =====
   המקור (קריאה בלבד): 074v_econ.js (ECON_PROPS, ‏ECON_PAYBACK, ‏ECON_LEVEL, ‏ECON_PRO, ‏ECON_RANK_XP — שלבים 20–21 של המשחק הקודם),
   027_D3.js (UPGRADE_PRICES), ‏028_C2_D2_D3_p332.js (updateCar: ‏engineMul / gripMul / brakeMul, ‏damageSlow), ‏074v_econ2_tow.js (מחיר הגרירה).
   PLAN סעיף 2: 10 עסקים מתוך 23 (בלי הדירות והמשרדים), 5 עבודות: מונית, משלוחים, אמבולנס, גרר, מירוצים. ===== */

/** החזר ההשקעה (דקות) ורמת השחקן שפותחת קנייה — לפי גודל העסק */
export const PAYBACK_MIN = { 'קטן': 600, 'בינוני': 660, 'גדול': 720 };
export const OPEN_LEVEL = { 'קטן': 3, 'בינוני': 5, 'גדול': 10 };
/** הקופה מתמלאת עד 180 דקות של הכנסה; מכירה — 75% מהמחיר */
export const TILL_MIN = 180, SELL = .75;

/** כל 23 העסקים של המשחק הקודם: [מזהה, שם, גודל, הכנסה לדקה]. ההכנסה — לדקה של זמן משחק (במקור: playTimeSeconds / 60, כלומר דקה אמיתית של משחק פעיל) */
export const PROPS_ALL = [
  ['B2-KIOSK', 'קיוסק האגם', 'קטן', 8], ['E3-KIOSK', 'קיוסק התחנה', 'קטן', 9], ['C2-ICECREAM', 'גלידת הכפר', 'קטן', 8], ['C2-FLOWERS', 'פרחי השדה', 'קטן', 8],
  ['D2-BOOKS', 'דף ועט', 'קטן', 9], ['D2-OPTICS', 'משקפי המגדלים', 'קטן', 10], ['D2-BARBER', 'מספרת השדרה', 'קטן', 9], ['C2-SOLE', 'סוליה', 'קטן', 10],
  ['D2-PHONES', 'אנטנה', 'קטן', 12], ['B2-CAFE', 'קפה האגם', 'קטן', 9], ['C2-CAFE', 'קפה טורבו', 'קטן', 11],
  ['C2-FISH', 'קרס וחכה', 'בינוני', 15], ['C2-WINE', 'מרתף הכרם', 'בינוני', 16], ['C2-MINI', 'כלבו השדרה', 'בינוני', 18], ['C2-RESTAURANT', 'שולחן העיר', 'בינוני', 19],
  ['D2-PHARMACY', 'בית מרקחת הגפן', 'בינוני', 20], ['C4-HARDWARE', 'ארגז הכלים', 'בינוני', 18], ['B4-S1', 'שוק העיר — השכונה', 'בינוני', 22], ['D2-CINEMA', 'קולנוע השדרה', 'בינוני', 24],
  ['C2-SUPER', 'שיבולת', 'גדול', 42], ['D3-FUEL', 'דלק טורבו', 'גדול', 48], ['D2-HOTEL-1', 'המלון הגדול', 'גדול', 66], ['C2-MALL', 'קניון טורבו', 'גדול', 85]
].map(([id, name, kind, inc]) => ({ id, name, kind, inc, price: Math.round(inc * PAYBACK_MIN[kind] / 100) * 100, lvl: OPEN_LEVEL[kind], cap: inc * TILL_MIN }));

/** 10 העסקים של טורבו סיטי 3D (3 קטנים, 4 בינוניים, 3 גדולים) — כל אחד ליד POI של העיר החדשה (r1_shared.md) */
const PICK = [
  ['C2-ICECREAM', 'promenade', 'דוכן גלידה על הטיילת'],
  ['C2-CAFE', 'city_square', 'בית הקפה בכיכר העיר'],
  ['D2-PHONES', 'mall', 'חנות טלפונים בקניון'],
  ['C2-FISH', 'marina', 'חנות דייג במרינה (קפטן נחום שולח לקוחות)'],
  ['C2-RESTAURANT', 'old_town_market', 'מסעדה בשוק של העיר העתיקה'],
  ['B4-S1', 'old_town_market', 'דוכנים בשוק'],
  ['D2-CINEMA', 'mall', 'קולנוע במרכז העסקים'],
  ['D3-FUEL', 'gas_station_1', 'תחנת דלק (אפשר גם 2–4)'],
  ['D2-HOTEL-1', 'promenade', 'המלון הגדול מול הים'],
  ['C2-MALL', 'mall', 'הקניון — העסק הגדול ביותר']
];
export const BUSINESSES = PICK.map(([id, poi, note]) => Object.assign({}, PROPS_ALL.find(p => p.id === id), { poi, note }));

/** הקופה של עסק: כמה מחכה לאיסוף אחרי dtMin דקות (עד התקרה) */
export function till(p, prev, dtMin) { return Math.min(p.cap, Math.max(0, (prev || 0) + p.inc * Math.max(0, dtMin))) }

/** דרגות המקצוע: XP לדרגות 1–5, ‎+5%‎ לשכר לכל דרגה, XP = השכר ÷ 10; משימה מיוחדת לכל דרגה (פי 2) */
export const RANK_XP = [0, 300, 900, 2000, 4000], RANK_PCT = .05, XP_PER_PAY = .1, SPECIAL_MUL = 2;
/** האיזון: שכר של עבודה = מטבעות לדקה של הדרג × 70% מהזמן המרבי (בדקות), מעוגל ל-10 */
export const EXPECT = .7;
export const payFor = (rate, timeLimitS) => Math.round(rate * EXPECT * timeLimitS / 60 / 10) * 10;
export const rankOf = xp => { let r = 1; for (let i = 1; i < RANK_XP.length; i++) if (xp >= RANK_XP[i]) r = i + 1; return r };

/** 13 המקצועות של המקור (tier — דרג, rate — מטבעות לדקה) */
export const PRO_ALL = [
  { id: 'errand', name: 'שליחויות', tier: 1, rate: 110 }, { id: 'route', name: 'סיורים ורב-תחנות', tier: 1, rate: 115 }, { id: 'municipal', name: 'שירותי העירייה', tier: 1, rate: 120 },
  { id: 'taxi', name: 'מונית', tier: 2, rate: 200 }, { id: 'delivery', name: 'משלוחים ומשאיות', tier: 2, rate: 220 }, { id: 'warehouse', name: 'מחסן ומלגזה', tier: 2, rate: 210 },
  { id: 'agri', name: 'חקלאות', tier: 2, rate: 210 }, { id: 'logistics', name: 'לוגיסטיקה', tier: 3, rate: 230 }, { id: 'port', name: 'נמל', tier: 3, rate: 240 },
  { id: 'bus', name: 'אוטובוס', tier: 3, rate: 235 }, { id: 'ground', name: 'שירותי קרקע', tier: 4, rate: 280 }, { id: 'tower', name: 'מגדל הפיקוח', tier: 4, rate: 280 }, { id: 'fishing', name: 'דיג', tier: 2, rate: null }];

/** 5 העבודות של טורבו סיטי 3D. מונית ומשלוחים — המספרים של המקור; אמבולנס, גרר ומירוצים — חדשים (src) */
export const JOBS = [
  { id: 'taxi', name: 'מונית', tier: 2, rate: 200, c: '#f2c230', vehicle: 'VS-TX-01', src: 'ECON_PRO.taxi' },
  { id: 'delivery', name: 'משלוחים', tier: 2, rate: 220, c: '#f2c230', vehicle: 'VS-DL-02', src: 'ECON_PRO.delivery' },
  { id: 'ambulance', name: 'אמבולנס', tier: 3, rate: 240, c: '#ff5a5f', vehicle: 'VS-AM-01', src: 'חדש — כמו הנמל (דרג 3), כי יש לחץ זמן וגם אחריות' },
  { id: 'tow', name: 'גרר', tier: 2, rate: 210, c: '#ff8a3d', vehicle: 'VS-TW-01', src: 'חדש — הדרג של המחסן; מחיר הגרירה ללקוח: 150 + 1 לכל 10 מ׳ (ECON_TOW)', fee: { base: 150, per10m: 1, kmh: 30, hookMin: 10 } },
  { id: 'racing', name: 'מירוצים', tier: 3, rate: null, c: '#5ab8ff', vehicle: null, src: 'חדש — פרס לפי מקום, לא לפי זמן', prize: [1, .5, .25] }
];

/** השדרוגים במוסך: 5 רמות לכל אחד; ההשפעה לכל רמה — מנוע ‎+4.5%‎ למהירות המרבית, אחיזה ‎+5.5%‎, בלמים ‎+7%‎ (updateCar במקור) */
export const UPGRADES = {
  engine: { he: 'מנוע', perLevel: .045, prices: [500, 900, 1400, 2100, 3000] },
  grip: { he: 'אחיזה / צמיגים', perLevel: .055, prices: [400, 700, 1100, 1700, 2500] },
  brakes: { he: 'בלמים', perLevel: .07, prices: [350, 600, 950, 1400, 2100] }
};
export const UPGRADE_MAX = 5;
/** המכפילים של רכב לפי הרמות ({engine, grip, brakes}) והנזק (0–100): damageSlow = 1 − min(70, damage)·0.004 */
export function upgradeMul(lv, damage) { lv = lv || {}; return { engine: 1 + (lv.engine || 0) * UPGRADES.engine.perLevel, grip: 1 + (lv.grip || 0) * UPGRADES.grip.perLevel,
  brakes: 1 + (lv.brakes || 0) * UPGRADES.brakes.perLevel, damageSlow: 1 - Math.min(70, damage || 0) * .004 } }

/** הכסף בהתחלה (במקור: 2,500 — מספיק לשדרוג הראשון של הבית אחרי ארבע עבודות מונית) */
export const START_MONEY = 2500;
