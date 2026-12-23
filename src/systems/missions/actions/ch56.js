// פרקים 5–6: כל הבמות (stage) לפי מפתח, והתפאורה שביניהן. קובץ נפרד בבנייה (טעינה עצלה מ-stage.js).
import { createKit } from './ch56_kit.js';
import { STAGES as storm } from './ch5_storm.js'; // m21 אזהרת סערה, m22 הצלה בגשם
import { STAGES as island } from './ch5_island.js'; // m23 האי מנותק
import { STAGES as secret } from './ch5_secret.js'; // m24 החצי השני, m25 הסוד
import { STAGES as race } from './ch6_deed.js'; // m26 נגד השעון, m27 מכונית המירוץ
import { STAGES as fest } from './ch6_festival.js'; // m28 המגדלור, m29 ערב הפתיחה
import { STAGES as final } from './ch6_final.js'; // m30 המירוץ הגדול והסיום
export { ambient, ambientReset } from './ch56_ambient.js';
export { createKit };
export const STAGES = { ...storm, ...island, ...secret, ...race, ...fest, ...final };
