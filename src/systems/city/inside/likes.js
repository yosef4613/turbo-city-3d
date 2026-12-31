// רשתות נוספות מאותו סוג (r9-shops): החדר של המותג הוותיק, במידות, ברצפה, בצבעים ובמלאי משלהן. בלי תוספת קוד של חדרים.
//   skin — מחליף שדות של החדר (rooms/*.js) · grow — כמה מ' להעמיק · items / say — מה שונה במדפים ובמוכר
const S = { stone: 9, parquet: 10, tile: 11, concrete: 13, checker: 14, plaster: 6, slats: 26, wood: 2, gloss: 1 };
export const LIKES = {
  rimon: { skin: { floor: ['#c4a27a', S.parquet], wall: '#f7e4d8', back: '#7a1a34' }, grow: 1.4, items: [['לחם', 9], ['חלב', 7], ['רימונים — קילו', 14, 'basketF'], ['נרות שבת', 24], ['חומוס', 12, 'hummus'], ['קפה נמס', 26, 'coffeebag'], ['שקית חלב לילד', 5, 'milk']], say: 'לרשום בהקפה, או במזומן?' },
  kolbo: { skin: { floor: ['#b8c0c4', S.tile, 40], wall: '#e4eef2', back: '#1a4f63' }, grow: -0.7, items: [['ביצים', 14], ['לחם אחיד', 8], ['גבינה צהובה', 22, 'cheese'], ['ופלים', 9, 'snacks'], ['סבון כלים', 13, 'clean'], ['נורה', 11, 'bulbs'], ['מים', 6]], say: 'שכחת משהו? ידעתי שתחזור.' },
  shefa: { skin: { wall: '#fff2dc', trim: '#ffd84a' }, grow: 1.2, say: 'ברוכים הבאים לשפע! היום מבצע על הפירות.' },
  kumkum: { skin: { floor: ['#8a6a4e', S.parquet], wall: '#dfe8dc', back: '#1f3f3a' }, grow: 1.2, items: [['תה עם נענע', 12], ['תה פירות', 13, 'tea'], ['קפה הפוך', 17], ['עוגת גבינה', 26, 'cake'], ['טוסט גבינה', 28], ['קומקום לבית', 95]], say: 'שישה סוגי תה. מתחילים מהנענע?' },
  simta: { skin: { floor: ['#b57a54', S.tile, 30], wall: '#f7dcc0', back: '#6a2f1a' }, grow: -0.8, items: [['אספרסו', 9], ['קפה שחור', 8, 'coffee'], ['קרואסון', 14], ['כריך גבינה', 24], ['לימונדה', 13], ['עוגיות', 12, 'rugelach']], say: 'יש שולחן אחד בצל. הוא שלך.' },
  shaar: { skin: { floor: ['#c4ccc4', S.stone, 8], wall: '#d8ece4', back: '#013a35' }, grow: 0.6, items: [['אייס קפה', 19], ['קפה הפוך', 17], ['כריך לדרך', 29, 'sandwich'], ['מאפין', 14], ['מים', 8]], say: 'הטיסה מאחרת? גם כאן אין מה למהר.' },
  terminalcafe: { skin: { floor: ['#6a5a4c', S.parquet], wall: '#e9dcc4', back: '#0b3b3a' }, grow: 0.4, items: [['אספרסו כפול', 13], ['קפוצ׳ינו', 17, 'coffee'], ['קרואסון שקדים', 18], ['סלט לדרך', 34, 'salad'], ['תה', 11, 'tea']], say: 'קפה לפני הדרך? לשבת או לקחת?' },
  mapheh: { skin: { floor: ['#a8764a', S.parquet], wall: '#f2dcc0', back: '#3a1c08' }, grow: 1.0, items: [['קרואסון חמאה', 13], ['שושנת קינמון', 16, 'rugelach'], ['אספרסו', 10], ['לחם אגוזים', 24], ['קיש ירקות', 32, 'cake'], ['עוגיות שקדים', 28, 'rugelach']], say: 'השושנים יצאו עכשיו. איתן שותים קפה.' },
  kemah: { skin: { floor: ['#c4b49a', S.stone, 5], wall: '#e4ecf2', back: '#2a4a6b' }, grow: -0.6, items: [['לחם שאור', 26], ['לחם כוסמין', 24], ['חלה ענקית', 22], ['קמח — קילו', 8, 'nutbag', { c: '#efe6d2' }], ['פוקאצ׳ה', 18, 'loaf'], ['בורקס תפוח אדמה', 12]], say: 'השאור הזה בן עשרים. מבוגר מהבן שלי.' },
  beitmir: { skin: { floor: ['#cfe0d8', S.tile, 60], wall: '#e4f4ec', back: '#0b4a38' }, grow: 0.8, say: 'שלום, תור מספר אחת. מה מרגישים?' },
  hadas: { skin: { floor: ['#c9d4dc', S.stone, 7], wall: '#eef5fb', back: '#235a8a' }, grow: -0.6, say: 'יש לי תה בשבילך, וגם משהו לגרון.' },
  misparaim: { skin: { floor: ['#3a4a52', S.checker, 5], wall: '#dcecf0', back: '#0f3f4f' }, grow: 0.8, say: 'קצר בצדדים? פאות להשאיר, כמובן.' },
  kikar: { skin: { floor: ['#c9a27a', S.parquet], wall: '#f2e0cc', back: '#5a1f1f' }, grow: -0.5, say: 'מגבת חמה קודם. ככה עושים את זה כאן.' },
  gahelet: { skin: { floor: ['#5a4030', S.parquet], wall: '#d9b890', back: '#1f1512' }, grow: 1.2, items: [['סטייק אנטריקוט', 128, 'schnitzel'], ['קבב על האש', 62, 'schnitzel'], ['פרגית', 68, 'chicken'], ['ירקות בגריל', 34, 'salad'], ['לאפה חמה', 8, 'wrapL'], ['בירה שחורה', 14, 'redBottle']], say: 'מדיום? סמוך עליי, מדיום.' },
  savta: { skin: { floor: ['#b0835a', S.tile, 30], wall: '#eef0d8', back: '#2f4a2a' }, grow: -0.5, items: [['ממולאים', 48, 'dolma'], ['קציצות ברוטב', 46, 'dolma', { c: '#a8402a' }], ['מרק עוף', 24, 'soup'], ['אורז ושעועית', 22, 'rice'], ['קומפוט', 14, 'icup']], say: 'למה אתה רזה כזה? שב, יש עוד סיר.' },
  shleg: { skin: { floor: ['#cfe0ea', S.checker, 5], wall: '#e4f2fb', back: '#1a5a8a' }, grow: 0.8, say: 'שנים־עשר טעמים, ואחד סודי. מנחש?' },
  nitzan: { skin: { floor: ['#c4b4a4', S.stone, 6], wall: '#fbe8ee', back: '#6b1f4a' }, grow: -0.6, say: 'הוורדים נפתחו הבוקר. תריח.' },
  dagat: { skin: { floor: ['#a8c0c8', S.tile, 40], wall: '#e4f4f8', back: '#0c3f5a' }, grow: 0.8, items: [['דניס', 52, 'fish'], ['פורל', 48, 'fish', { c: '#c98a7a' }], ['פילה אמנון', 44, 'fillet'], ['טונה טרייה', 78, 'fillet'], ['כדורי דג', 36, 'salted']], say: 'לנקות ולחתוך? לשבת או להיום?' },
  tzaad: { wear: null, skin: { floor: ['#e0c49a', S.parquet], wall: '#dff0fa', back: '#0f5f8a' }, grow: -0.6, items: [['נעלי צעד ראשון', 140, 'shoe'], ['נעלי שבת לילד', 180, 'shoe'], ['סנדלים לילד', 95, 'sandals'], ['מגפי גשם', 80, 'boots'], ['נעלי בית', 45, 'shoe'], ['גרביים — 3 זוגות', 25, 'towels']], say: 'תעמוד על המדידה, חזק ואמיץ!' },
  bahir: { skin: { floor: ['#b8a8c0', S.carpet], wall: '#f4ecf4', back: '#4a1a4f' }, grow: 0.6, say: 'איזו שורה אתה רואה? מצוין, ועכשיו בלי לרמות.' },
  seferdaf: { skin: { floor: ['#6a4a34', S.parquet], wall: '#e4dcc8', back: '#0c1c38' }, grow: 0.8, items: [['עיתון הבוקר', 8, 'newspage'], ['מפת דרכים', 30], ['ספר מתח', 62, 'book'], ['ספר ילדים', 48, 'comic'], ['מחברת', 14], ['תשבצים', 18, 'notebook']], say: 'העיתון עוד חם מהדפוס.' },
  tzatzua: { skin: { floor: ['#e8c890', S.parquet], wall: '#dfe8ff', back: '#0a24a8' }, grow: 1.0, items: [['מטוס עץ', 110, 'plane'], ['דובי', 75], ['קוביות', 90], ['רכבת עץ', 120], ['פאזל', 60], ['סביבונים', 12, 'plushball']], say: 'המטוס הזה באמת מסתובב. תנסה!' },
  sela: { skin: { floor: ['#a8a49a', S.stone, 9], wall: '#e9e4d8', back: '#2f2f36' }, grow: 0.6, say: 'בנק הסלע. יציבים, גם ביום סוער.' },
  gan: { skin: { wall: '#e8f0dc', back: '#1f4a34' }, say: 'ברוך הבא למלון הגן. חדר לחצר?' },
  maayan: { skin: { wall: '#dceaf2', back: '#1a4a6a' }, say: 'שלום! החדרים שלנו שקטים במיוחד.' },
  orhim: { skin: { wall: '#f4e0c8', back: '#6a3a1f' }, say: 'תיכנס, תיכנס. התה על האש.' },
};
const cache = new Map();
/** החדר של רשת כזאת: אותה פונקציית בנייה, מעטפת אחרת */
export function skinned(def, brand) {
  const L = LIKES[brand]; if (!L || !def) return def; let d = cache.get(brand);
  if (!d) { d = { ...def, ...(L.skin || {}), D: def.D + (L.grow || 0), id: def.id, skin: brand }; cache.set(brand, d); }
  return d;
}
