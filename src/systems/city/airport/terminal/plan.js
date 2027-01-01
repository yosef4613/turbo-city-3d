// הטרמינל מבפנים — הנתונים והפריסה. קוד טהור (בלי three): אותה פריסה (L של שדה התעופה) → אותה תוכנית.
// מערכת הצירים המקומית: מקור בדלת הכניסה הראשית (אמצע החזית הצפונית של בניין הטרמינל), x מזרחה, z דרומה (אל תוך הבניין,
// לכיוון הרחבה והמטוסים), y למעלה מהרצפה (= L.ground). עולם = (OX + x, G + y, OZ + z).
//
// מה נלקח מהמשחק הקודם (docs/old_game/05_terminal.md):
//   · סדר האזורים: כניסה ← מודיעין ← צ'ק-אין ← בידוק (4 מסלולים, 5 מ' בין מסלול למסלול) ← מעבר בדיוטי פרי ← חנויות ומזנונים ← שערים
//     (074x_S15j_terminal · S15J_L.zones/items/security)
//   · המזנונים: פיצה, שווארמה, סלטים, מיצים, קפה השער, קפה הטרמינל (S15J_L.items k:'shop'); פינת ילדים, חדר תפילה, טרקלין עסקים,
//     שירותים, דלפק "השכרת רכב · מוניות", 2 כספומטים, אבידות ומציאות (S15J_L.items)
//   · זוגות החברות בדלפקי הצ'ק-אין (S15J_AIRC: A — מקור השמש + אורליה, B — קו הרקיע + חוף האלמוגים, C — רוח הגאות + זברנו)
//   · לוח הטיסות: קודי החברות (S15GR_AL), הסטטוסים והצבעים שלהם (S15GR_ST + 'late' מ-G77_FIDS_ST), 5 העמודות מימין לשמאל
//     (S15PAX_COLS) — 074k_S15c_ground, 074x3_S15pax. הטיסות עצמן (ערים, מספרים, שעות) — מהשדה: traffic/airport/flights.js
//   · מושבים לפי דגם המטוס (S15PAX_P.seats) — לתצוגת "כמה נוסעים"
// במשחק הקודם לא היו בטרמינל מחירים ותפריטים (הנוסעים רק עברו). מה שנלקח: מחירי מלון השדה והשינה, "לשבת ולאכול" ומחיר הפתיחה
// של המונית (ראו למטה); מחירי המוצרים בחנויות ובמזנונים — חדשים, בסדר הגודל של הכלכלה במשחק.

export const HALL = { x0: -207.5, x1: 207.5, z0: 0, z1: 52, h: 16 };
export const ZSEC = 24.5;      // קו הבידוק: מצפון — צד הנוסעים (land), מדרום — צד המטוסים (air)
export const LAND_X = 150;     // צד הנוסעים: x בין ‎-150 ל-150 (מעבר לזה — משרדים)
export const ZSHOP = 34;       // חזית החנויות בצד המטוסים
export const ZWIN = 52;        // קיר הזכוכית מול הרחבה

// ---------- חברות התעופה ----------
// קודי החברות מהלוח הישן (S15GR_AL). הסדר בדלפקים: הזוגות של S15J_AIRC, ואחריהם מיראז' וקונפטי
export const AIRLINES = {
  sunbeak: { code: 'SB', name: 'מקור השמש', color: '#f6c518' },
  aurelia: { code: 'AU', name: 'אורליה', color: '#1f5aa6' },
  skyline: { code: 'SK', name: 'קו הרקיע', color: '#3a3f8f' },
  coral: { code: 'CC', name: 'חוף האלמוגים', color: '#e2563f' },
  tidewind: { code: 'TW', name: 'רוח הגאות', color: '#13294b' },
  zebrano: { code: 'ZB', name: 'זברנו', color: '#18181a' },
  mirage: { code: 'MJ', name: "מיראז'", color: '#8a5a2b' },
  confetti: { code: 'CF', name: 'קונפטי', color: '#d63384' },
};
export const CHECKIN_ORDER = ['sunbeak', 'aurelia', 'skyline', 'coral', 'tidewind', 'zebrano', 'mirage', 'confetti'];

// הסטטוסים והצבעים (S15GR_ST, ו-late מ-G77_FIDS_ST)
export const STATUS = {
  ontime: { he: 'בזמן', c: '#57d27a' },
  board: { he: 'עלייה למטוס', c: '#ffd25a' },
  approach: { he: 'בנחיתה', c: '#8fd0ff' }, // traffic/airport/flights.js — המטוס בגישה הסופית
  landed: { he: 'נחת', c: '#8fd0ff' },
  atgate: { he: 'בשער', c: '#8fd0ff' },
  gone: { he: 'יצא מהשער', c: '#c8d0da' },
  dep: { he: 'המריא', c: '#9aa3ad' },
  late: { he: 'עיכוב', c: '#ff7a5c' },
  final: { he: 'קריאה אחרונה', c: '#ff9f43' },
};
// מושבים לפי דגם (S15PAX_P.seats)
export const SEATS = { 'AC-RJ-01': 42, 'AC-NB-01': 66, 'AC-MW-01': 96, 'AC-TP-01': 34, 'AC-LG-01': 136, 'AC-QJ-01': 54, 'AC-XW-01': 104, 'AC-XG-01': 120 }; // בקנה המידה של הטרמינל (רחב־גוף אמיתי 290 → 96; שתי קומות 416 → 136)

// ---------- החנויות (8 המותגים של המעצב, quarry: group 'airport') ----------
// מחירים בש"ח — חדשים (במשחק הקודם לא היו מחירים בטרמינל)
export const SHOPS = [
  { id: 'apt-books', name: 'ספרים ועיתונים', side: 'W', items: [['עיתון של היום', 8], ['ספר מסע', 49], ['חוברת תשבצים', 15]] },
  { id: 'apt-toys', name: 'צעצועים', side: 'W', items: [['מטוס צעצוע', 35], ['דובי טייס', 59], ['פאזל של טורבו סיטי', 42]] },
  { id: 'apt-pharmacy', name: 'בית מרקחת', side: 'W', items: [['כדור לכאב ראש', 18], ['כרית צוואר לטיסה', 65], ['קרם הגנה', 39]] },
  { id: 'apt-dutyfree', name: 'דיוטי פרי', side: 'C', items: [['בושם', 180], ['שוקולד גדול', 45], ['משקפי שמש', 120]] },
  { id: 'apt-gifts', name: 'מתנות', side: 'E', items: [['מחזיק מפתחות של טורבו סיטי', 12], ['ספל של שדה התעופה', 29], ['דגם של מגדל הפיקוח', 75]] },
  { id: 'apt-electronics', name: 'אלקטרוניקה', side: 'E', items: [['מטען לטלפון', 49], ['אוזניות', 149], ['סוללה ניידת', 99]] },
  { id: 'apt-bakery', name: 'מאפה וקפה', side: 'E', items: [['קפה הפוך', 12], ['קרואסון חמאה', 14], ['בורקס גבינה', 16]] },
];
// מלון השדה: המחיר והאפשרויות מהמשחק הקודם (074zzP_places · HOTELS['S16-HOTEL'] night 150, sleepPrice: שעתיים 35%,
// 4 שעות 55%, 8 שעות 85% — מעוגל לעשרות; 074zz6_home_sleep · TCSLEEP.OPTS)
export const HOTEL = { id: 'apt-hotel', name: 'מלון השדה', night: 150 };
export const SLEEP = [['morning', 'עד 07:00 בבוקר', 1], ['h2', 'שעתיים', 0.35], ['h4', '4 שעות', 0.55], ['h8', '8 שעות', 0.85]];
export const sleepPrice = (k) => { const o = SLEEP.find((q) => q[0] === k); return k === 'morning' ? HOTEL.night : Math.round(HOTEL.night * o[2] / 10) * 10; };
// "לשבת ולאכול" (074zzP_places · EAT: קפה ומאפה 14 ש"ח, 15 דקות משחק) ומונית (025 · TAXI_BASE_FARE 12)
export const EAT_SIT = { label: 'קפה ומאפה — לשבת ולאכול', price: 14, minutes: 15 };
export const TAXI_BASE = 12;

// המזנונים (S15J_L.items k:'shop' — פיצה, שווארמה, סלטים, מיצים, קפה השער) + קפה הטרמינל בצד הנוסעים
export const FOOD = [
  { id: 'pizza', name: 'פיצה', color: '#c8282c', items: [['משולש פיצה', 16], ['מגש משפחתי', 60], ['פחית שתייה', 8]] },
  { id: 'shawarma', name: 'שווארמה', color: '#e07a1a', items: [['שווארמה בפיתה', 38], ['שווארמה בלאפה', 45], ['צ\'יפס', 15]] },
  { id: 'salads', name: 'סלטים', color: '#2e9e3e', items: [['סלט ישראלי', 29], ['סלט טונה', 36], ['מים מינרליים', 7]] },
  { id: 'juice', name: 'מיצים', color: '#e0a21a', items: [['מיץ תפוזים סחוט', 15], ['לימונדה', 12], ['שייק פירות', 22]] },
  { id: 'gatecafe', name: 'קפה השער', color: '#2e8b57', items: [['אספרסו', 9], ['קפה הפוך', 12], ['תה עם נענע', 9]] },
];
export const CAFE = { id: 'termcafe', name: 'קפה הטרמינל', color: '#7a4a2a', items: [['קפה הפוך', 12], ['מאפין', 13], ['כריך חביתה', 26]] };
export const LOUNGE = { price: 90 };

// ---------- הטיסות ----------
/** הסטטוס של טיסה בשעה now (דקות מחצות) — לפי החוקים של הלוח הישן, בדקות משחק */
export function statusOf(f, now) {
  if (f.st) return STATUS[f.st] ? f.st : 'ontime';   // טיסה אמיתית (traffic: 'airport:flights') — הסטטוס לפי השלב של המטוס
  const t = f.t + f.late, d = t - now;
  if (f.kind === 'dep') {
    if (d < -12) return 'dep';
    if (d < 0) return 'gone';
    if (d < 10) return 'final';
    if (d < 40) return 'board';
    return f.late ? 'late' : 'ontime';
  }
  if (d < -20) return 'atgate';
  if (d < 0) return 'landed';
  return f.late ? 'late' : 'ontime';
}
export const hhmm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

/** השורות שמוצגות עכשיו: המראות / נחיתות (מציג אחורה עד 40 דקות, כמו הלוח הישן) */
export function boardRows(list, now, kind, n = 8, gate = null) {
  const rows = [];
  for (const f of list) {
    if (f.kind !== kind || (gate != null && f.gate !== gate)) continue;
    const t = f.t + f.late;
    if (!f.live && t < now - 40) continue;   // הטיסות האמיתיות כבר מגיעות בחלון של היום
    rows.push({ f, st: statusOf(f, now) });
    if (rows.length >= n) break;
  }
  return rows;
}

// ---------- הפריסה ----------
/** makePlan(L) → מיקומים של כל האזורים, הדלפקים, השערים והנקודות לאנשים ולפעולות (במערכת המקומית) */
export function makePlan(L) {
  const T = L.terminal;
  const OX = Math.round((T.x0 + T.x1) / 2), OZ = T.zFace - 52, G = L.ground;
  const gates = L.stands.filter((s) => s.gate).map((s) => ({
    gate: s.gate, airline: s.airline, cls: s.cls, x: s.x - OX, type: (s.types && s.types[0]) || 'AC-NB-01',
    rot: s.bridge ? { x: s.bridge.rot.x - OX, z: s.bridge.rot.z - OZ, y: s.bridge.rot.y - G } : null, stand: s.id,
  }));
  // צ'ק-אין: 4 מערבית למעבר המרכזי ו-4 מזרחית; לכל חברה דלפק באורך 12 מ' (3 עמדות), קיר עם שלט מאחור
  const checkin = CHECKIN_ORDER.map((id, i) => {
    const w = i < 4 ? -1 : 1, k = i < 4 ? 3 - i : i - 4;
    const x = w * (34 + k * 15);
    return { airline: id, x, z: 19, w: 12 };
  });
  // החנויות: 3 מערבית, הדיוטי פרי באמצע (מעבר אחרי הבידוק), 3 מזרחית
  const shopPos = { 'apt-books': -88, 'apt-toys': -66, 'apt-pharmacy': -44, 'apt-dutyfree': 0, 'apt-gifts': 44, 'apt-electronics': 66, 'apt-bakery': 88 };
  const shops = SHOPS.map((s) => ({ ...s, x: shopPos[s.id], w: s.id === 'apt-dutyfree' ? 44 : 20, z0: ZSEC + 0.6, z1: ZSHOP }));
  // המזנונים: מזרחית לחנויות, דוכנים לאורך הקיר הצפוני ושולחנות לפניהם
  const food = FOOD.map((f, i) => ({ ...f, x: 112 + i * 13, w: 12, z0: ZSEC + 0.6, z1: ZSEC + 6.5 }));
  const rooms = {
    kids: { x0: -126, x1: -104, z0: ZSEC + 0.6, z1: ZSHOP, name: 'פינת ילדים' },
    wcAir: { x0: -146, x1: -132, z0: ZSEC + 0.6, z1: ZSHOP, name: 'שירותים', door: -139 },
    prayer: { x0: -174, x1: -152, z0: ZSEC + 0.6, z1: ZSHOP, name: 'חדר תפילה', door: -163 },
    lounge: { x0: 180, x1: 207, z0: ZSEC + 0.6, z1: ZSHOP + 3, name: 'טרקלין עסקים', door: 186 },
    cafe: { x0: -140, x1: -104, z0: 2, z1: 15, name: CAFE.name },
    wcLand: { x0: 132, x1: 146, z0: 0.6, z1: 12, name: 'שירותים', door: 139 },
  };
  const counters = {
    info: { x: 0, z: 8, r: 2.6 },
    hotel: { x: -128, z: 20, w: 8 },
    rental: { x: 112, z: 3.2, w: 12 },
    atm: [{ x: 121.5, z: 1.2 }, { x: 123.5, z: 1.2 }],
    lost: { x: 128, z: 20, w: 5 },
  };
  const lanes = [-15, -5, 5, 15].map((x) => ({ x, belt: x - 1.3, arch: x + 1.1 }));
  const walkways = [
    { x0: -190, x1: -42, z0: 38.9, z1: 40.3, dir: -1 }, { x0: -190, x1: -42, z0: 40.9, z1: 42.3, dir: 1 },   // מערבית ל-‎-196.6 — המסדרון של אולם המיון (baghall)
    { x0: 42, x1: 196, z0: 38.9, z1: 40.3, dir: 1 }, { x0: 42, x1: 196, z0: 40.9, z1: 42.3, dir: -1 },
  ];
  return {
    OX, OZ, G, gates, checkin, shops, food, rooms, counters, lanes, walkways,
    door: { x: 0, z: 0.8 }, // הדלת הראשית (בפנים)
    board: { x: 0, z: 15.5, y: 9, w: 12, h: 5.6 },
    columnsX: (() => { const a = []; for (let x = -192; x <= 192; x += 24) a.push(x); return a; })(),
  };
}

/** הטיסות האמיתיות של השדה (האירוע 'airport:flights' מ-traffic/airport/flights.js) → השורות של הטרמינל:
 *  { id, kind, gate (מספר), airline, name, code, num, city, t (דקות מחצות של היום, יכול לחרוג), late (עיכוב, בדקות — 0 אם אין),
 *    est (ההערכה העדכנית), min (לפני זה המטוס בטוח לא יוצא), pos (בהמראות: -1 בא מהחניון · 0 המטוס באוויר · 1 נחת · 2 בעמדה · 3 יצא), seats, st, live, plane }.
 *  todH — השעה עכשיו (ctx.clock.tod). בלי טיסות מטען (הלוחות של הנוסעים). */
export function liveFlights(e, todH) {
  if (!e || !Array.isArray(e.dep) || !Array.isArray(e.arr)) return null;
  const off = e.now - todH * 60;   // דקות מתחילת המשחק → דקות מחצות של היום
  const out = [];
  for (const r of [...e.dep, ...e.arr]) {
    if (r.cargo) continue;
    const g = Number(r.gate);
    out.push({ id: r.id, kind: r.kind, gate: Number.isFinite(g) && g > 0 ? g : r.gate, airline: r.airline, name: r.name, code: r.code, num: r.num, city: r.city,
      t: r.t - off, late: r.late || 0, est: (Number.isFinite(r.estT) ? r.estT : r.t) - off, min: (Number.isFinite(r.minT) ? r.minT : r.t) - off, pos: r.pos, seats: SEATS[r.type] || 66, st: r.st, live: true, plane: r.plane });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** מה מוצג עכשיו בשער gt (המסך שלו והדלפק): ההמראה של המטוס שהשלט מציג (gt.now — השורה של 'airport:gate'); כשהעמדה מחכה
 *  למטוס שעוד לא בגישה — הנחיתה שלו. null — אין טיסה */
export function gateFlight(list, gt) {
  const q = gt && gt.now; if (!q || !q.plane) return null;
  let a = null;
  for (const f of list) if (f.plane === q.plane) { if (f.kind === 'dep') return f; a = f; }
  return a || { ...q, t: null, late: 0 };   // הנחיתה כבר ירדה מהלוח, והמטוס עוד בעמדה
}
/** טיסה שנוסע יכול עוד לעלות אליה, משער עם שרוול: need(שער) — כמה דקות הוא צריך עד אליו. קודם מטוס שכבר נחת או עומד בשער
 *  ובטוח לא יוצא בזמן הזה; אחריו מי שנוחת בדקות הקרובות, ויהיה בשער קצת אחרי הנוסע; ובלי airline, אם אין אף אחד — מי שגמור ומחכה לתור למסלול. הקרובה ביותר; airline — רק של החברה הזאת. null — אין */
export function pickFlight(list, gates, now, need, airline = null) {
  let best = null, rank = 9;
  for (const f of list) {
    if (f.kind !== 'dep' || f.pos > 2 || (airline && f.airline !== airline) || !gates.some((g) => g.gate === f.gate && g.rot)) continue;
    const n = need(f.gate), k = f.pos > 0 && f.min - now >= n ? 0 : f.pos === 0 && f.est - now <= n + 660 ? 1 : !airline && f.pos === 2 && f.est - now >= n + 60 ? 2 : 9;
    if (k < rank || (k === rank && k < 9 && f.est < best.est)) { best = f; rank = k; }
  }
  return best;
}
