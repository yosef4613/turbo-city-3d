// השירותים לפי סוג הכלי (VEH ב-plan.js). כל שירות הוא אובייקט:
//   crew(G, v) → העובדים שיורדים מהכלי כשהוא מתחיל לעבוד ; step(G, v, dt, up) — צעד עבודה (up(key, rate) מרים/מוריד v.anim[key])
//   done(ta, sv, v, G) — גמר? (ברירת מחדל: עבד sv.dur שניות) ; lower — איזה חלק מורידים לפני היציאה ; ride(v, w) — גובה העובד שעל הכלי
//   hose(v) — צינור או כבל לציור ; finished(G) — סטטיסטיקה
import { belt } from './belt.js';
import { cater } from './cater.js';
import { fuel } from './fuel.js';
import { gpu } from './gpu.js';
import { stairs, bus } from './pax.js';
import { train } from './train.js';
import { water, lav } from './water.js';
import { clean } from './clean.js';
import { loader } from './loader.js';
import { crew } from './crew.js';

export const SERVICES = { belt, cater, fuel, gpu, stairs, bus, train, water, lav, clean, loader, crew };
