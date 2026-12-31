// החפצים של יוסף: תיקים ומזוודות (brand ‏bags) וכלי בית (brand ‏homeware) שקנה בחנויות — מה יש לו ואיפה זה עכשיו.
// נתונים בלבד (בלי three): הציור של התיק — player/bag.js; כלי הבית בבית — home/house8/keep8.js. שמירה וטעינה — אצל player.
//
// תיק אחד ביד (או על הגב) בכל רגע: held(). כשיוסף ברכב התיק בתא המטען: at() = { at: 'hand' | 'trunk', vid }.
// carry — איך מחזיקים: 'hand' (תלוי מהידית ליד הירך), 'roll' (נגררת על גלגלים), 'back' (על הגב).
// size — [אורך, גובה, עובי] במטרים. color / trim — הגוף והידיות.

export const BAGS = [
  { id: 'bag-leather', name: 'תיק יד מעור חום', price: 240, kind: 'satchel', carry: 'hand', size: [0.37, 0.27, 0.11], color: '#7a4a26', trim: '#4e2c14' },
  { id: 'bag-brief', name: 'תיק מסמכים שחור', price: 290, kind: 'case', carry: 'hand', size: [0.43, 0.31, 0.1], color: '#1b1c20', trim: '#c9a85a' },
  { id: 'bag-pack', name: 'תרמיל כחול', price: 160, kind: 'pack', carry: 'back', size: [0.3, 0.42, 0.15], color: '#2a5596', trim: '#1b2c48' },
  { id: 'bag-hike', name: 'תרמיל טיולים ירוק', price: 320, kind: 'hike', carry: 'back', size: [0.33, 0.58, 0.2], color: '#4c6a35', trim: '#2b3320' },
  { id: 'bag-cabin', name: 'מזוודת עלייה למטוס כחולה', price: 280, kind: 'suitcase', carry: 'hand', size: [0.52, 0.36, 0.19], color: '#2467a8', trim: '#20242b' },
  { id: 'bag-large', name: 'מזוודה גדולה בורדו', price: 420, kind: 'trolley', carry: 'roll', size: [0.45, 0.64, 0.26], color: '#7c2036', trim: '#23252a' },
  { id: 'bag-duffel', name: 'תיק נסיעות', price: 180, kind: 'duffel', carry: 'hand', size: [0.54, 0.28, 0.24], color: '#3f4853', trim: '#a87443' },
];

export const HOME = [
  { id: 'home-pots', name: 'סט סירים', price: 320, kind: 'pots', color: '#2f7a5c', trim: '#23282b' },
  { id: 'home-kettle', name: 'קומקום', price: 120, kind: 'kettle', color: '#c23a2c', trim: '#26292b' },
  { id: 'home-plates', name: 'סט צלחות', price: 190, kind: 'plates', color: '#fbfaf6', trim: '#1f5fae' },
  { id: 'home-lamp', name: 'מנורת שולחן', price: 160, kind: 'lamp', color: '#2f7f86', trim: '#b48f42' },
  { id: 'home-clock', name: 'שעון קיר', price: 130, kind: 'clock', color: '#8a5a30', trim: '#b48f42' },
  { id: 'home-vase', name: 'אגרטל עם פרחים', price: 95, kind: 'vase', color: '#3a6fb5', trim: '#e8b93a' },
  { id: 'home-glasses', name: 'סט כוסות וקנקן', price: 85, kind: 'glasses', color: '#8ec5dc', trim: '#9a6a3c' },
  { id: 'home-bread', name: 'ארגז לחם', price: 110, kind: 'bread', color: '#c08a4e', trim: '#8a5a30' },
];

// שקית הקנייה של חנות כלי הבית: ביד מהקנייה ועד שעולים לרכב, לוקחים תיק או מגיעים הביתה. לא קונים אותה, והיא לא נשמרת
export const PARCEL = { id: 'parcel', name: 'שקית מבית יפה', kind: 'shopbag', carry: 'hand', size: [0.32, 0.36, 0.17], color: '#f1e6cf', trim: '#1f5a66' };

// מוצרים מחנות "אופק טכנולוגיות" (city/rooms/tech.js) — עומדים בסלון כמו כלי הבית, אבל לא נמכרים בחנות כלי הבית
export const GADGETS = [
  { id: 'tech-model', name: 'דגם מודפס של המכונית', price: 120, kind: 'carmodel', color: '#f07a24', trim: '#e9eef2' },
  { id: 'tech-lamp', name: 'מנורת אופק', price: 190, kind: 'horizon', color: '#ffd9a0', trim: '#2b343d' },
  { id: 'tech-robot', name: 'רובוט שולחן "קוביקו"', price: 260, kind: 'deskbot', color: '#eef2f5', trim: '#2ec4d6' },
];

// פרסים מדוכני המשחק בפארק הטיילת (city/funpark/games.js): לא נמכרים. עומדים בבית על מדף הפרסים (home/house8/keep8.js)
export const PRIZES = [
  { id: 'park-bear', name: 'דובי כתום', price: 0, kind: 'bear', color: '#e8842c', trim: '#f7ead2' },
  { id: 'park-ball', name: 'כדור זהב על כן', price: 0, kind: 'goldball', color: '#e3b341', trim: '#5a3a22' },
  { id: 'park-pinwheel', name: 'שבשבת צבעונית', price: 0, kind: 'pinwheel', color: '#d9342b', trim: '#f5b51e' },
  { id: 'park-lion', name: 'אריה מבד', price: 0, kind: 'lion', color: '#e0a94a', trim: '#8a4f22' },
  { id: 'park-duck', name: 'ברווזון גומי', price: 0, kind: 'duck', color: '#f8cf2e', trim: '#ef7a1c' },
  { id: 'park-boat', name: 'סירת מפרש קטנה', price: 0, kind: 'sailboat', color: '#2c7fd0', trim: '#f7f4ea' },
  { id: 'park-bell', name: 'פעמון נחושת', price: 0, kind: 'bell', color: '#c98a3a', trim: '#5a3a22' },
  { id: 'park-wheel', name: 'דגם של הגלגל', price: 140, kind: 'miniwheel', color: '#ef7a1c', trim: '#f4f4f0' }, // שני אלה נמכרים בעגלת המזכרות
  { id: 'park-globe', name: 'כדור שלג של הטיילת', price: 65, kind: 'snowglobe', color: '#bfe3f2', trim: '#1e3a70' },
  { id: 'park-cup', name: 'גביע פטיש הכוח', price: 0, kind: 'cup', color: '#e9bd3e', trim: '#23272e' },
];

const KIND = new Map([...BAGS.map((x) => [x.id, 'bags']), ...HOME.concat(GADGETS, PRIZES).map((x) => [x.id, 'home'])]);
const ITEM = new Map([...BAGS, ...HOME, ...GADGETS, ...PRIZES].map((x) => [x.id, x]));
/** הפריט לפי מזהה, או לפי השם שכתוב בתפריט של החנות */
export const itemOf = (id) => ITEM.get(id) || null;
export const byName = (name) => [...ITEM.values()].find((x) => x.name === name) || null;
export const isBag = (id) => KIND.get(id) === 'bags';

export function createBelongings() {
  let mine = [], held = null, at = 'hand', vid = null, parcel = false; // mine — לפי סדר הקנייה
  const subs = new Set();
  const emit = (what) => { for (const f of [...subs]) { try { f(what); } catch { /* מאזין תקול לא עוצר את הקנייה */ } } };
  const api = {
    /** קנו. תיק חדש — מיד ביד (הקודם נשאר בבית, בארון). false — מזהה לא מוכר */
    own(id) {
      if (!KIND.has(id)) return false;
      const isNew = !mine.includes(id);
      if (isNew) mine.push(id);
      if (isBag(id) && (isNew || !held)) { held = id; at = 'hand'; vid = null; parcel = false; }
      if (isNew && !isBag(id) && (!held || at === 'trunk')) parcel = true; // כלי בית: בשקית, אם היד פנויה
      emit(isNew ? 'own' : 'hold');
      return true;
    },
    has: (id) => mine.includes(id),
    /** kind: 'bags' | 'home' | בלי — הכול. מחזיר את הפריטים עצמם (מ-BAGS / HOME / GADGETS) */
    list: (kind) => mine.filter((id) => !kind || KIND.get(id) === kind).map((id) => ITEM.get(id)),
    /** התיק שיוסף לקח איתו (מזהה), גם כשהוא בתא המטען; null — בלי תיק */
    held: () => held,
    /** לקחת תיק שיש לו (ליד), או null — להשאיר בבית */
    hold(id) {
      if (id == null) { if (!held) return true; held = null; at = 'hand'; vid = null; emit('hold'); return true; }
      if (!isBag(id) || !mine.includes(id)) return false;
      if (held === id && at === 'hand') return true;
      held = id; at = 'hand'; vid = null; parcel = false; emit('hold');
      return true;
    },
    /** שקית הקנייה שביד (PARCEL) או null. dropParcel — עלו לרכב או הגיעו הביתה */
    parcel: () => (parcel ? PARCEL : null),
    dropParcel() { if (!parcel) return false; parcel = false; emit('move'); return true; },
    /** איפה התיק: { at: 'hand' | 'trunk', vid } | null */
    at: () => (held ? { at, vid } : null),
    /** לשים בתא המטען של רכב / לקחת ממנו ליד */
    stow(carId) { if (!held || carId == null || (at === 'trunk' && vid === carId)) return false; at = 'trunk'; vid = carId; emit('move'); return true; },
    take() { if (!held || at === 'hand') return false; at = 'hand'; vid = null; parcel = false; emit('move'); return true; },
    /** מזהי הרכבים מתחלפים בטעינה: carId — הרכב שנשמר עם השחקן. תיק בתא של רכב אחר חוזר ליד */
    save: (carId) => ({ own: mine.slice(), held, at: held && at === 'trunk' && (carId === undefined || vid === carId) ? 'trunk' : 'hand' }),
    /** שמירה ישנה או משחק חדש (בלי s) — ריק. newCar — הרכב שנטען */
    load(s, newCar = null) {
      mine = []; held = null; at = 'hand'; vid = null; parcel = false;
      if (s && typeof s === 'object') {
        for (const id of Array.isArray(s.own) ? s.own : []) if (KIND.has(id) && !mine.includes(id)) mine.push(id);
        if (isBag(s.held) && mine.includes(s.held)) { held = s.held; if (s.at === 'trunk' && newCar != null) { at = 'trunk'; vid = newCar; } }
      }
      emit('load');
    },
    /** fn('own' | 'hold' | 'move' | 'load') בכל שינוי. מחזיר פונקציה שמבטלת */
    onChange(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
  return api;
}

/** המופע האחד של המשחק */
export const belongings = createBelongings();
