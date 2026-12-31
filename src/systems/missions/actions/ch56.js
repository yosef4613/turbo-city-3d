// פרקים 5–7: כל הבמות (stage) לפי מפתח, והתפאורה שביניהן. קובץ נפרד בבנייה (טעינה עצלה מ-stage.js).
import { createKit } from './ch56_kit.js';
import { STAGES as storm } from './ch5_storm.js'; // m21 אזהרת סערה, m22 הצלה בגשם
import { STAGES as island } from './ch5_island.js'; // m23 האי מנותק
import { STAGES as secret } from './ch5_secret.js'; // m24 החצי השני, m25 הסוד
import { STAGES as race } from './ch6_deed.js'; // m26 נגד השעון, m27 מכונית המירוץ
import { STAGES as fest } from './ch6_festival.js'; // m28 המגדלור, m29 ערב הפתיחה
import { STAGES as final } from './ch6_final.js'; // m30 המירוץ הגדול והסיום
import { STAGES as ship7 } from './st7_ship.js'; // m31 לילה טוב, אונייה
import { STAGES as scope7 } from './st7_scope.js'; // m32 מישהו במגדלור
import { STAGES as lift7 } from './st7_lift.js'; // m34 מה ששמר הים
import { STAGES as sling7 } from './st7_sling.js'; // m35 לאט, למעלה
import { STAGES as lights7 } from './st7_lights.js'; // m36 כל האורות
import { STAGES as pool7 } from './st7_pool.js'; // m33 הקומקום והים
import { STAGES as road8 } from './st8_road.js'; // m37 איפה שהמפה נגמרת
import { STAGES as mill8 } from './st8_mill.js'; // m38 הילד עם הפנס
import { STAGES as drop8 } from './st8_drop.js'; // m39 דואר מהשמיים
import { STAGES as bridge8 } from './st8_bridge.js'; // m40 הגשר הצף
import { STAGES as plow8 } from './st8_plow.js'; // m42 שולחן אחד: המפלסת והשיירה
import { STAGES as table8 } from './st8_table.js'; // m42: השולחן, והאור מצפון
import { STAGES as load8 } from './st8_load.js'; // m41 כל עסק נותן אחד: השוק וההעמסה
import { STAGES as convoy8 } from './st8_convoy.js'; // m41: השיירה, הגשר והפריקה
import { STAGES as sea9 } from './st9_sea.js'; // m44 האי שהוא עץ
import { STAGES as herd9 } from './st9_herd.js'; // m45 צוואר ארוך מדי
import { STAGES as cradle9 } from './st9_cradle.js'; // m47 גשר בשמיים
import { STAGES as horse9 } from './st9_horse.js'; // m48 הרכב שאוכל
export { ambient, ambientReset, ambientSave, ambientLoad, festInfo, festGuide } from './ch56_ambient.js';
import { setsReset } from './ch6_deed.js';
import { clinicReset } from './ch5_island.js';
import { keptReset } from './ch56_lighthouse.js';
// טעינת שמירה: תפאורה שנשארה ממשימה אחרת (המרפאה באי, הסדנה, השולחן) לא עוברת לעולם שנטען
export function sceneryReset() { for (const f of [setsReset, clinicReset, keptReset]) { try { f(); } catch { /* */ } } }
export { createKit };
export const STAGES = { ...storm, ...island, ...secret, ...race, ...fest, ...final, ...ship7, ...scope7, ...pool7, ...lift7, ...sling7, ...lights7, ...road8, ...mill8, ...drop8, ...bridge8, ...plow8, ...table8, ...load8, ...convoy8, ...sea9, ...herd9, ...cradle9, ...horse9 };
