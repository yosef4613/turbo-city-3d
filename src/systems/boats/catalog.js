// חנות הסירות — הקטלוג (r5-boats, מכונה 76). נתונים טהורים: בלי three ובלי DOM, אפשר לייבא גם מ-node ומכל מערכת.
// המקור: המשחק הקודם, 074g_boatshop.js (BSHOP.MODELS / TYPES / UP / HULLS / STRIPES / NAMES) — המחירים, המפרט, הצבעים, הטקסטים וכללי
// המכירה כמו שהם. ב-3D נוסף vtype: סוג הרכב ב-vehicles/specs.js (vehicles.spawn(vtype, pose)), והמהירות פי 1.3 (הים כאן גדול יותר).

export const SPEED_K = 1.3;            // קשר של הקטלוג → מהירות במשחק
export const KN = 0.514444;            // קשר → מ"ש
export const SMALL_MAX = 8;

/** קטגוריות המעגן, מהקטן לגדול. סירה נכנסת למקום מהסוג שלה או למקום גדול יותר (אופנוע ים — רק למקום של אופנוע ים). */
export const CLASSES = ['jet', 'small', 'medium', 'large'];
export const CLASS_HE = { jet: 'אופנוע ים', small: 'סירה עד 8 מ׳', medium: 'סירה עד 12 מ׳', large: 'יאכטה עד 18.5 מ׳' };

export const TYPES = [
  ['fishing', 'סירות דיג', 'לדיג העמוק, עם ציוד דיג מהמפעל'],
  ['jet', 'אופנועי ים', 'הכי מהירים, לשיט קצר'],
  ['motor', 'סירות מנוע', 'לטיול בים עם חברים'],
  ['sail', 'מפרשיות', 'שקטות, שטות עם הרוח'],
  ['yacht', 'יאכטות', 'הגדולות והמפוארות'],
];

/** id — מזהה הדגם (נשמר בשמירה) · vtype — סוג הרכב ב-vehicles · t34 — הסוג ב-quarry/vehicles/boats.js BOAT_T (buildShipQ, ships_q.js) ·
    len/beam במטרים · kn קשר · tank ליטר · burn ליטר לשנייה בגז מלא · price ₪ · cls מעגן · fish0 דרגת ציוד הדיג מהמפעל · liv צבעי [גוף, פס]. */
export const MODELS = [
  { id: 'F-600', vtype: 'boat_f600', type: 'fishing', name: 'דייג 600', he: 'סירת דיג עם קונסולה מרכזית', t34: 'console', len: 6.0, beam: 2.4, kn: 22, tank: 120, burn: 0.17, seats: 3, engine: 'מנוע חיצוני 115 כ״ס', price: 6800, cls: 'small', fish0: 1, liv: [['#f5f5f1', '#1d6fa5'], ['#f2efe6', '#c43b2f'], ['#1f3f66', '#e8e4d8']] },
  { id: 'F-740', vtype: 'boat_f740', type: 'fishing', name: 'ים תיכון 740', he: 'סירת דיג ספורט עם תא הגה', t34: 'sport', len: 7.4, beam: 2.8, kn: 28, tank: 300, burn: 0.36, seats: 5, engine: 'שני מנועים חיצוניים 2 × 150 כ״ס', price: 13500, cls: 'small', fish0: 1, liv: [['#1f3f66', '#e8e4d8'], ['#f5f5f1', '#16857a'], ['#2a2f35', '#f2c230']] },
  { id: 'F-1100', vtype: 'boat_f1100', type: 'fishing', name: 'לבנטין 1100', he: 'ספינת דיג עם בית הגה', t34: 'fish', len: 11, beam: 3.5, kn: 16, tank: 900, burn: 0.6, seats: 6, engine: 'מנוע דיזל פנימי 280 כ״ס', price: 21000, cls: 'medium', fish0: 2, liv: [['#2a5a8a', '#f2f0e8'], ['#c8402a', '#f2f0e8'], ['#1f6a5a', '#f2c230']] },
  { id: 'J-110', vtype: 'boat_j110', type: 'jet', name: 'גל 110', he: 'אופנוע ים לשניים', t34: 'jetski', len: 3.6, beam: 1.3, kn: 42, tank: 60, burn: 0.17, seats: 2, engine: 'מנוע סילון 110 כ״ס', price: 2600, cls: 'jet', fish0: 0, liv: [['#f4f4f4', '#d8302a'], ['#f2c230', '#1d1f22'], ['#1f6fb0', '#f4f4f4']] },
  { id: 'J-180', vtype: 'boat_j180', type: 'jet', name: 'ברק 180', he: 'אופנוע ים ספורט לשלושה', t34: 'jetski', len: 3.8, beam: 1.4, kn: 52, tank: 70, burn: 0.21, seats: 3, engine: 'מנוע סילון 180 כ״ס עם מגדש', price: 4200, cls: 'jet', fish0: 0, liv: [['#1d1f22', '#f2c230'], ['#16857a', '#f4f4f4'], ['#d8302a', '#f4f4f4']] },
  { id: 'M-600', vtype: 'boat_m600', type: 'motor', name: 'חופית 600', he: 'סירת מנוע פתוחה עם מושבים בחרטום', t34: 'motor', len: 6.0, beam: 2.4, kn: 30, tank: 150, burn: 0.23, seats: 6, engine: 'מנוע חיצוני 150 כ״ס', price: 7500, cls: 'small', fish0: 0, liv: [['#f6f6f2', '#1d6fa5'], ['#f2efe6', '#c43b2f'], ['#1f3f66', '#f2f0e8']] },
  { id: 'M-650', vtype: 'boat_m650', type: 'motor', name: 'חץ 650', he: 'סירה מהירה עם קשת', t34: 'speed', len: 6.5, beam: 2.3, kn: 46, tank: 200, burn: 0.42, seats: 4, engine: 'מנוע חיצוני 250 כ״ס', price: 11000, cls: 'small', fish0: 0, liv: [['#d8302a', '#f4f4f4'], ['#1d1f22', '#f2c230'], ['#f4f4f4', '#1f6fb0']] },
  { id: 'M-800', vtype: 'boat_m800', type: 'motor', name: 'אלמוג 800', he: 'סירת מנוע עם תא בחרטום', t34: 'motor', len: 8.0, beam: 2.7, kn: 34, tank: 320, burn: 0.41, seats: 8, engine: 'מנוע חיצוני 300 כ״ס', price: 14500, cls: 'small', fish0: 0, liv: [['#f6f6f2', '#2a2f35'], ['#1f3f66', '#f2f0e8'], ['#f2efe6', '#16857a']] },
  // שני דגמים שלא היו במשחק הקודם (מכונה 86 בונה את הצורה). up — הדרגה הגבוהה ביותר של שדרוג, כשהיא שונה מהרגיל
  { id: 'R-380', vtype: 'boat_r380', type: 'motor', name: 'גומי 380', he: 'סירת גומי קלה עם מנוע קטן', t34: 'rent', len: 3.8, beam: 1.8, kn: 20, tank: 30, burn: 0.05, seats: 4, engine: 'מנוע חיצוני 25 כ״ס', price: 1900, cls: 'small', fish0: 0, max: { fishing: 0, elec: 0 }, liv: [['#8f979c', '#d8302a'], ['#2a2f35', '#f2c230'], ['#e0731d', '#f4f4f4']] },
  { id: 'S-720', vtype: 'boat_s720', type: 'sail', name: 'רוח 720', he: 'מפרשית עם תא קטן', t34: 'sail', len: 7.2, beam: 2.5, kn: 11, tank: 40, burn: 0.02, seats: 5, engine: 'מפרשים, ומנוע עזר 10 כ״ס', price: 16500, cls: 'small', fish0: 0, max: { fishing: 2 }, liv: [['#f6f6f2', '#1d6fa5'], ['#1f3f66', '#f6f6f2'], ['#f6f6f2', '#c43b2f']] },
  { id: 'Y-46', vtype: 'boat_y46', type: 'yacht', name: 'אופק 46', he: 'יאכטת מנוע 14 מ׳ עם גג קשיח', t34: 'cruiser', len: 14, beam: 4.2, kn: 26, tank: 1400, burn: 1.17, seats: 10, engine: 'שני מנועי דיזל 2 × 370 כ״ס', price: 34000, cls: 'large', fish0: 0, liv: [['#f6f8fa', '#1d3a63'], ['#f4f2ea', '#7a2a2a'], ['#2a3038', '#c9c9c4']] },
  { id: 'Y-60', vtype: 'boat_y60', type: 'yacht', name: 'אדמירל 60', he: 'יאכטה 18 מ׳ עם גשר עליון', t34: 'yacht', len: 18, beam: 4.9, kn: 24, tank: 3200, burn: 2.13, seats: 12, engine: 'שני מנועי דיזל 2 × 800 כ״ס', price: 58000, cls: 'large', fish0: 0, liv: [['#f6f8fa', '#24497a'], ['#1d2a3a', '#c9a77a'], ['#f6f8fa', '#2a2f35']] },
];
export const MOD = Object.fromEntries(MODELS.map((m) => [m.id, m]));
export const BY_VTYPE = Object.fromEntries(MODELS.map((m) => [m.vtype, m]));

export const NAMES = ['גל ראשון', 'חופש', 'רוח דרומית', 'כוכב הצפון', 'אלמוג', 'סנונית', 'נמל הבית', 'אופק כחול', 'שחר', 'מפרץ', 'תכלת', 'הרפתקה'];
export const HULLS = [['#f6f6f2', 'לבן'], ['#1f3f66', 'כחול ים'], ['#d8302a', 'אדום'], ['#1d1f22', 'שחור'], ['#f2c230', 'צהוב'], ['#16857a', 'טורקיז'], ['#2a5a8a', 'תכלת עמוק'], ['#7a2a2a', 'בורדו'], ['#c9c9c4', 'כסף'], ['#e0731d', 'כתום']];
export const STRIPES = [['#1d6fa5', 'כחול'], ['#c43b2f', 'אדום'], ['#f2c230', 'זהב'], ['#f4f4f4', 'לבן'], ['#2a2f35', 'גרפיט'], ['#16857a', 'טורקיז']];
export const DESIGNS = ['בלי עיצוב', 'פסי מרוץ על החרטום', 'גג בצבע הפס ודגלון'];

/** 5 סוגי השדרוג. frac — חלק ממחיר הסירה, בין lo ל-hi; vK מהירות, aK תאוצה, bK צריכה, tK מיכל. */
export const UP = {
  engine: { he: 'מנוע', icon: 'engine', max: 2, sec: 36, frac: [0.16, 0.27], lo: [900, 1800], hi: [9000, 16000], txt: ['מנוע מקורי', 'מנוע משופר: 12% יותר מהירות, 20% יותר תאוצה', 'מנוע מרוץ: 25% יותר מהירות, 45% יותר תאוצה'], vK: [1, 1.12, 1.25], aK: [1, 1.2, 1.45], bK: [1, 1.1, 1.22] },
  tank: { he: 'מיכל דלק', icon: 'fuel', max: 2, sec: 26, frac: [0.05, 0.085], lo: [400, 800], hi: [2600, 4600], txt: ['מיכל מקורי', 'מיכל נוסף: 40% יותר דלק וטווח', 'שני מיכלים נוספים: 80% יותר דלק וטווח'], tK: [1, 1.4, 1.8] },
  fishing: { he: 'ציוד דיג', icon: 'fish', max: 3, sec: 28, frac: [0.1, 0.18, 0.3], lo: [700, 1500, 2800], hi: [1600, 3200, 5600], txt: ['בלי ציוד דיג', 'תושבות חכה, חכת ג׳יגינג, רשת ומשקולות: דיג בים העמוק', 'ועוד חכת טרולינג, חכות על הגג וזרועות צד: דיג בשיט', 'ועוד חכת עומק עם סליל חשמלי, כיסא מאבק וגאף: לדגים הגדולים'] },
  elec: { he: 'אלקטרוניקה', icon: 'radar', max: 2, sec: 24, frac: [0.09, 0.17], lo: [1200, 2600], hi: [2600, 5200], txt: ['בלי', 'מאתר דגים: נשיכות מהירות ב-15%, והלהקה שמתחת לסירה על המסך', 'ועוד מכ״ם: הכיוון והמרחק לנקודת הדיג הקרובה ולמעגן שלך, גם בלילה'] },
  paint: { he: 'צבע ועיצוב', icon: 'paint', max: 1, sec: 30, frac: [0.07], lo: [450], hi: [3800], txt: ['צבע גוף, צבע פס ועיצוב לבחירה. כל צביעה כוללת צבע תחתית נגד צמדה: 3% יותר מהירות'] },
};
/** מה יש על הסירה לפי דרגת ציוד הדיג (מכונות הדיג 84–87): מזהי החכות, הכלים והמשקולות של המשחק הקודם. */
export const FGEAR = [
  { rods: [], tools: [], weights: [] },
  { rods: ['SR-JIG'], tools: ['net'], weights: ['w150', 'w300'] },
  { rods: ['SR-JIG', 'SR-TROLL'], tools: ['net'], weights: ['w0', 'w150', 'w300'] },
  { rods: ['SR-JIG', 'SR-TROLL', 'SR-DEEP'], tools: ['net', 'gaff'], weights: ['w0', 'w150', 'w300', 'w600'] },
];

const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const r50 = (v) => Math.round(v / 50) * 50;
export const modelOf = (id) => MOD[id] || BY_VTYPE[id] || null;
/** הדרגה הגבוהה ביותר של שדרוג בדגם (לאופנוע ים אין ציוד דיג, ויש רק מאתר). */
export const upMax = (m, cat) => (m.max && m.max[cat] != null ? m.max[cat] : m.type === 'jet' ? (cat === 'fishing' ? 0 : cat === 'elec' ? 1 : UP[cat].max) : UP[cat].max);
export function upPrice(m, cat, lvl = 1) { const u = UP[cat], i = cat === 'paint' ? 0 : lvl - 1; return r50(cl(m.price * u.frac[i], u.lo[i], u.hi[i])); }
/** המספרים של סירה עם השדרוגים שלה. kmh — מה שמד המהירות יראה. */
export function statsOf(m, up = {}) {
  const e = up.engine || 0, vK = UP.engine.vK[e] * (up.anti ? 1.03 : 1);
  return { kn: Math.round(m.kn * vK), kmh: Math.round(m.kn * KN * SPEED_K * 3.6 * vK), vK, aK: UP.engine.aK[e], tank: Math.round(m.tank * UP.tank.tK[up.tank || 0]), burn: m.burn * UP.engine.bK[e], rods: FGEAR[cl(up.fishing || 0, 0, 3)].rods.length, elec: up.elec || 0, design: up.design || 0 };
}
/** מחיר המכירה: 60% ממחיר הסירה ו-40% ממה שהושקע בשדרוגים (sellValue של המשחק הקודם). */
export function sellValue(m, up = {}) {
  let s = 0;
  for (const c of ['engine', 'tank', 'fishing', 'elec']) for (let l = (c === 'fishing' ? m.fish0 : 0) + 1; l <= (up[c] || 0); l++) s += upPrice(m, c, l);
  return r50(m.price * 0.6 + s * 0.4);
}
export const FUEL_PRICE = 0.2; // ₪ לליטר, כמו במשחק הקודם
/** השמות של צבעי המפעל שאינם ברשימות שלמעלה. */
export const EXTRA_NAMES = { '#f5f5f1': 'לבן', '#f4f4f4': 'לבן', '#f6f8fa': 'לבן', '#f2efe6': 'שמנת', '#f4f2ea': 'שמנת', '#2a2f35': 'גרפיט', '#2a3038': 'גרפיט', '#1d2a3a': 'כחול לילה', '#c8402a': 'אדום', '#1f6a5a': 'ירוק ים', '#1f6fb0': 'כחול' };
export const colorName = (c) => (HULLS.find((h) => h[0] === c) || STRIPES.find((h) => h[0] === c) || [0, 'צבע המפעל'])[1];
