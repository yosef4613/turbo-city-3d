import { ESC } from '../../../shared/escape_state.js';
// כל המקשים של המשחק, במקום אחד: מסך F1, לשונית "מקשים" בהגדרות, שורת המקשים הקבועה וכרטיס ההוראות של המשימה.
// המקשים עצמם — לפי src/core/input.js (ACTIONS) ולפי המקשים שמערכות מאזינות להם ישירות (G — missions, J ו-F1 — כאן).
// מהמשחק הקודם: הרמז הקבוע בתחתית (‎#help‎ — "WASD נהיגה/הליכה · Shift ריצה · …"), טבלת המקשים בהגדרות (TCSET.KEYS)
// ומסך "איך משחקים" (sHowto). כאן הם מסודרים לפי נושאים, והשורה על המסך משתנה לפי מה שעושים עכשיו.

/** קבוצות המקשים למסך F1: [כותרת, סמל, [[תיאור, [מקשים], [חלופה]?]...]] */
export const KEY_GROUPS = [
  ['נהיגה', 'car', [
    ['גז', ['W'], ['↑']],
    ['בלם', ['רווח']],
    ['בלם יד (עם הגה: החלקה לסיבוב חד), ובעמידה נסיעה לאחור', ['S'], ['↓']],
    ['היגוי', ['A', 'D'], ['←', '→']],
    ['ניטרו', ['Shift']],
    ['יציאה מהרכב', ['E'], ['Enter']],
    ['תפריט המקום שלידו (המוסך, עסק)', ['F']],
    ['צופר', ['H']],
    ['להזמין את הרכב שלי אליי, בכל מקום', ['T']],
    ['מבט לאחור', ['Q']],
  ]],
  ['טיסה — מסוק ומטוס קל', 'plane', [
    ['קדימה / אחורה (במטוס: יותר גז / פחות גז)', ['W', 'S'], ['↑', '↓']],
    ['פנייה', ['A', 'D'], ['←', '→']],
    ['לעלות', ['Shift']],
    ['לרדת', ['רווח']],
    ['כניסה, ויציאה אחרי נחיתה', ['E'], ['Enter']],
    ['מצב קל / מצב אמיתי (על הקרקע)', ['F']],
    ['מצלמה: מאחור, רחוק, קרוב, תא הטייס', ['C']],
  ]],
  ['מצנח, כדור פורח וספינת אוויר', 'plane', [
    ['לקפוץ ממסוק, ממטוס, מסל הכדור או ממרפסת קפיצה', ['E', 'F']],
    ['בנפילה: לצלול / להאט · פנייה', ['W', 'S', 'A', 'D']],
    ['לפתוח את המצנח (נפתח לבד אם שוכחים)', ['F']],
    ['במצנח: לבלום לפני הנחיתה', ['S']],
    ['בכדור פורח: מבער — לעלות', ['רווח']],
    ['בכדור פורח: לרדת מהר', ['S']],
    ['בכדור פורח: לחזור לשדה · במשלוח: לשחרר את הארגז', ['F']],
  ]],
  ['ברגל', 'person', [
    ['הליכה', ['W', 'A', 'S', 'D'], ['חצים']],
    ['ריצה', ['Shift']],
    ['קפיצה', ['רווח']],
    ['כניסה לרכב (ליד הדלת)', ['E'], ['Enter']],
    ['להזמין את הרכב שלי אליי, בכל מקום', ['T']],
    ['מונית לכל מקום: "מוניות טורבו" בטלפון, או "מונית לכאן" במפה', ['P'], ['M']],
    ['כניסה למבנה ויציאה — הולכים פנימה דרך הדלת', ['W']],
    ['פעולה: לקנות, לדבר, לישון, מעלית, רכבל · תפריט של מוסך או עסק', ['F']],
  ]],
  ['דיג', 'pin', [
    ['להתחיל לדוג — על מזח, ליד המים', ['F']],
    ['הטלה: מחזיקים ועוזבים · נשיכה: לוחצים · משיכה: מחזיקים, ועוזבים כשהמתח באדום', ['F']],
    ['כיוון ההטלה · במאבק: להטות את החכה נגד הדג', ['A', 'D']],
    ['לבחור חכה ופיתיון, ולראות את הסיכויים', ['C', 'Q']],
    ['לסיים לדוג', ['E']],
  ]],
  ['משימות', 'missions', [
    ['התחלת משימה ליד הסמן · מענה לשיחה · "נסה שוב" · מה הבא בסיפור', ['G']],
    ['פעולה במשימה (להרים, לצלם, לחבר) · דילוג על משפט', ['F']],
    ['הוראות המשימה — הכרטיס שוב', ['J']],
    ['מפת העיר וה-GPS', ['M']],
  ]],
  ['טלפון ומפה', 'phone', [
    ['הטלפון', ['P'], ['Tab']],
    ['טלפון בעמידה — לחיצה קצרה', ['↑']],
    ['כל מה שקנית ויש לך: "הדברים שלי" בטלפון', ['P']],
    ['בתוך חלון: בחירה ואישור', ['↑', '↓'], ['Enter']],
    ['חזרה אחורה', ['Backspace']],
    ['מסך גדול לכל אפליקציה', ['B']],
    ['מצלמה בטלפון: לצלם, זום, גלריה', ['רווח'], ['גלגלת'], ['G']],
    ['תמונה בגלריה: הקודמת והבאה', ['←', '→']],
    ['במפה: זום', ['+', '−'], ['גלגלת']],
    ['במפה: חיפוש מקום שנכנסים אליו', ['הקלדה']],
    ['במפה: ברשימה', ['↑', '↓'], ['Enter']],
    ['סגירה', ['Esc']],
  ]],
  ['מצלמה ורדיו', 'radio', [
    ['מצלמה (3 מרחקים)', ['C']],
    ['בתוך מבנה: מאחור / גוף ראשון', ['C']],
    ['סיבוב המצלמה', ['עכבר']],
    ['מצב צילום: עוצרים, מכוונים ושומרים תמונה', ['O']],
    ['החלפת תחנת רדיו — ברכב, וגם ברגל עם אוזניות', ['R']],
    ['אוזניות: הטלפון ← רדיו ← "שמע באוזניות"', ['P']],
  ]],
  ['המשחק', 'gear', [
    ['הפסקה: שמירה, הגדרות, מפה', ['Esc']],
    ['המסך הזה — כל המקשים וההוראות', ['F1']],
    ['"עכשיו נתקע לי" — מסמן את הרגע בדוח התקיעות', ['F8']],
    ['בכל תפריט וחלון: לבחור', ['↑', '↓'], ['1', '2', '3']],
    ['בכל תפריט וחלון: לאשר', ['F'], ['Enter']],
    ['בכל תפריט, מסמך או לוח: לצאת', ['E'], ['Esc']],
  ]],
];

/** רשימה שטוחה (לשונית "מקשים" בהגדרות — אותו פורמט כמו KEY_LIST הישן) */
export const KEY_LIST = KEY_GROUPS.flatMap(([, , rows]) => rows);

export const F1_HINT = ['F1', 'כל המקשים וההוראות'];

// "איך משחקים" — מהמשחק הקודם (sHowto, ארבעה כרטיסים), מותאם למקשים ולמערכות של המשחק החדש
export const HOWTO = [
  ['נוסעים', 'car', ['W A S D או החצים — נוסעים, או הולכים ברגל.', 'E — נכנסים לרכב ויוצאים. למבנה הולכים פנימה דרך הדלת. F — פעולה: לקנות, לדבר, לישון. רווח — בלם. S — בלם יד, ובעמידה אחורה. Shift — ניטרו (ברגל: ריצה).']],
  ['משימות — G', 'missions', ['עמוד אור צהוב עם "G" — שם מתחילה משימה. עומדים בתוכו ולוחצים G.', 'G גם עונה לשיחה ואומר מה הבא בסיפור. J — ההוראות של המשימה שוב.']],
  ['הטלפון — P', 'phone', ['המשימות של הצוות, הודעות, הרדיו, המוסך, המצלמה, הגלריה והשמירה.', 'P או Esc — סגירה. אפשר להמשיך לנסוע כשהטלפון פתוח.']],
  ['המפה — M', 'map', ['כל העיר, השכונות והמקומות. לחיצה על המפה — יעד ל-GPS.', 'המפה הקטנה תמיד בפינה. המשחק נשמר לבד, ו-Esc ← "שמירה" שומר מתי שרוצים.']],
];

/**
 * השורה הקבועה לפי המצב. s: { ctx, inCar, kmh, mission:{type,need,minSpeed,interact,skippable}|null, phoneCall, nChoices, place }
 * place — שם המקום שלידו (יש לו תפריט ב-F: "המוסך של טורבו") או null
 * phones — יוסף באוזניות: R מחליף תחנה גם ברגל
 * מחזירה { id, keys:[[מקש, טקסט, חשוב?]...] } — F1 תמיד בסוף (בקשת הבעלים)
 */
export function barFor(s) {
  const k = [];
  let id = s.ctx;
  const add = (key, text, hot) => k.push([key, text, !!hot]);
  switch (s.ctx) {
    case 'menu':
      add('↑ ↓', 'בחירה'); add('F', 'אישור', true); add('E', s.menuSub ? 'חזרה' : 'חזרה למשחק');
      break;
    case 'title':
      add('↑ ↓', 'בחירה'); add('F', 'אישור', true); if (s.menuSub) add('E', 'חזרה');
      break;
    case 'map':
      add('חצים', 'הזזת המפה'); add('+ −', 'זום'); add('Enter', 'יעד ל-GPS'); add('Backspace', 'ביטול היעד'); add('Esc', 'סגירה');
      break;
    case 'phone':
      if (s.phoneCall) { add('Esc', 'סגירה — השיחה ממשיכה בדיבורית'); add('W A S D', s.inCar ? 'אפשר לנסוע' : 'אפשר ללכת'); }
      else { add('↑ ↓', 'בחירה'); if (s.inCar && !s.place) { add('Enter', 'פתיחה'); add('Backspace', 'חזרה'); add('P', 'סגירה'); } else { add('F', 'פתיחה', true); add('Backspace', 'חזרה'); add('E', 'סגירה', true); if (!s.inCar) add('B', 'מסך גדול'); } }
      break;
    case 'choice':
      // המקשים כתובים בחלון עצמו
      break;
    case 'talk':
      add('F', 'המשפט הבא', true);
      if (s.inCar) add('W A S D', 'הנהיגה ממשיכה');
      break;
    case 'ride': // על מתקן או בדוכן משחק בפארק הטיילת
      for (const [q, text, hot] of s.ride || []) add(q, text, hot);
      break;
    case 'cart': // נוסעים בעגלה בחווה
      add('W A S D', 'לנהוג בעגלה'); add('E', 'לרדת מהעגלה', true); add('עכבר', 'להסתכל מסביב');
      break;
    case 'home':
      add('W A S D', 'הליכה — גם פנימה והחוצה, דרך הדלת'); add('F', 'פעולה: לישון, מדרגות, מקרר…', true);
      break;
    case 'room':
      add('W A S D', 'הליכה'); add('Shift', 'ריצה'); if (s.place) add('F', s.place, true); if (s.aloft) add('המעלית', 'ללובי ולרחוב'); else add('הדלת', 'יוצאים בהליכה');
      break;
    case 'card':
      add('Enter', 'הבנתי — סגירת הכרטיס', true); add('W A S D', 'אפשר כבר לנסוע');
      break;
    default: {
      const m = s.mission;
      if (s.air) { // r5-fly: המקשים של הטיסה תמיד על המסך
        const a = s.air, heli = a.air === 'heli';
        id = 'air-' + a.air + (a.ground ? '-ground' : '');
        if (s.sub) add('F', 'המשפט הבא'); else if (m && (m.interact || m.f) && !a.ground) add('F', 'פעולה במשימה', true);
        add('Shift', heli ? 'לעלות' : a.ground ? 'להמריא (אחרי שצוברים מהירות)' : 'לעלות', heli && a.ground);
        add('רווח', 'לרדת'); add('W S', heli ? 'קדימה ואחורה' : a.ground ? 'גז ובלם' : 'יותר ופחות גז', !heli && a.ground); add('A D', 'פנייה');
        if (a.ground) { add('E', 'יציאה'); if (!s.sub) add('F', a.mode === 'real' ? 'לעבור למצב קל' : 'לעבור למצב אמיתי (קשה)'); } else { add('C', 'מצלמה'); }
        break;
      }
      if (s.sub && !(m ? m.interact || m.f : s.place)) add('F', 'המשפט הבא'); // F אחד בשורה: מה שהוא באמת עושה (engine.pressE)
      const brakes = () => { if (!s.horse && !s.bike && !s.boat) { add('רווח', 'בלם'); add('S ↓', 'בלם יד, ובעמידה אחורה'); } };
      const boost = s.horse ? 'לדהור' : s.bike ? 'לדווש חזק' : 'ניטרו', off = s.horse ? 'לרדת מהסוס' : s.bike ? 'לרדת מהאופניים' : s.boat ? 'לרדת מהסירה (ליד מזח או חוף)' : 'יציאה מהרכב'; // (r6-bikes) aboard — מה E יעשה כאן, או null כשאין לידך רכב
      if (m) {
        id = s.inCar ? 'mission-car' : 'mission-foot';
        if (m.keys) { for (const q of m.keys) add(q[0], q[1], q[2]); add('J', 'הוראות המשימה'); break; } // השלב מציג את המקשים שלו (מנוף, מלגזה)
        if (m.need === 'vehicle' || m.need === 'role') { add('E', 'היכנס לרכב', true); if (m.need === 'vehicle' && !m.needVid && s.myCar) add('T', 'הרכב שלי'); }
        else if (m.need === 'foot' && s.inCar) add('E', 'צא מהרכב — ממשיכים ברגל', true);
        else if (m.type === 'stunt') add('Shift', 'ניטרו — צריך ' + (m.minSpeed || 120) + ' קמ"ש', true);
        else if (m.interact || m.f) add('F', m.interact === 'photo' ? 'צלם' : 'פעולה במשימה', true);
        else if (s.place) add('F', s.place, true);
        else if (m.type === 'wait_time' && m.skippable) add('G', 'דלג על ההמתנה', true);
        else if (m.type === 'chase' && s.inCar) add('Shift', m.mode === 'pursue' ? 'ניטרו — להדביק אותו' : 'ניטרו — לברוח', true);
        add('J', 'הוראות המשימה');
        if (s.inCar) { if (m.type !== 'stunt' && m.type !== 'chase' && !s.tractor) add('Shift', boost); brakes(); if (m.need !== 'foot') add('E', off); }
        else if (m.need !== 'vehicle' && m.need !== 'role') { if (m.id === 'm01') add('W A S D', 'הליכה'); /* שחקן חדש */ add('Shift', 'ריצה'); if (s.aboard) add('E', s.aboard); }
        add('M', 'מפה');
      } else if (s.inCar) {
        id = 'car';
        if (s.place) add('F', s.place, true);
        if (s.boat) { id = 'boat'; add('W S', 'קדימה, ואחורה', !s.place); add('A D', 'הגה'); add('Shift', 'מהירות מלאה'); add('E', off); add('C', 'מצלמה'); add('M', 'מפה'); break; }
        if (!ESC.on) add('G', s.over ? 'עבודה קרובה' : 'המשימה הבאה', !s.place); brakes(); if (!s.tractor) add('Shift', boost); add('E', off); if (s.horse) add('רווח', 'קפיצה'); else if (s.bike) add('H', 'פעמון'); else add('R', 'רדיו'); if (!s.place && (s.horse || s.bike)) add('C', 'מצלמה');
      } else {
        id = 'foot';
        if (s.place) add('F', s.place, true);
        if (!ESC.on) add('G', s.over ? 'עבודה קרובה' : 'המשימה הבאה', !s.place); if (s.aboard) add('E', s.aboard, true); if (s.myCar && !s.aboard) add('T', 'הרכב שלי', true); add('Shift', 'ריצה'); if (s.phones) add('R', 'רדיו'); if (!s.place) add('רווח', 'קפיצה');
      }
    }
  }
  k.push([F1_HINT[0], F1_HINT[1], 'f1']);
  return { id, keys: k };
}

/** המקשים החשובים למשימה (בכרטיס ההוראות), לפי סוגי השלבים שלה */
export function briefKeys(b) {
  const out = [];
  const has = (key) => out.some((x) => x[0] === key);
  const add = (key, text) => { if (!has(key) && out.length < 5) out.push([key, text]); };
  for (const [k, t] of b.keys || []) add(k, t); // brief.keys במשימה עצמה: מקש שהשלבים לא מגלים (m13 — Q)
  const types = new Set((b.steps || []).map((s) => s.type));
  const st = b.steps || [];
  if (b.onFoot && !b.driving && !b.vehicles.length) { add('W A S D', 'הליכה'); add('Shift', 'ריצה'); }
  if (b.vehicles.length || b.driving || b.boat) add('E', b.boat ? 'עלייה לסירה ויציאה' : 'כניסה לרכב ויציאה');
  if (types.has('stunt')) { const sp = st.find((s) => s.type === 'stunt'); add('Shift', 'ניטרו — ' + ((sp && sp.minSpeed) || 120) + ' קמ"ש לקפיצה'); }
  if (types.has('race') || types.has('chase')) add('Shift', 'ניטרו');
  if (st.some((s) => s.interact === 'photo')) add('F', 'צלם');
  else if (st.some((s) => s.interact)) add('F', 'פעולה במשימה');
  if (types.has('talk')) add('F', 'המשפט הבא בשיחה');
  if (st.some((s) => s.type === 'wait_time' && s.skippable)) add('G', 'דלג על ההמתנה');
  if (types.has('deliver') && st.some((s) => s.fragile)) add('רווח', 'בלם — המטען עדין');
  if (b.driving && !has('Shift')) add('Shift', 'ניטרו');
  add('M', 'מפה ו-GPS');
  add('J', 'הכרטיס הזה שוב');
  return out;
}
