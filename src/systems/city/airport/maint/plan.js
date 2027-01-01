// אזור התחזוקה (r10-cargo) — המידות שנגזרות מ-MAINT (shared/airfield_ext.js): הקירות, הגג הקשתי, הדלתות, המטוסים שבעבודה והמקומות שבתוך
// M2 ו-M3. הכול מטרים; גבהים מעל הקרקע. טהור: ה-Worker, הבנייה, ההתנגשויות, העובדים והבדיקה קוראים מכאן.
import { MAINT } from '../../../../shared/airfield_ext.js';
import { planeDims } from './plane.js';
import { F } from './kit.js';

export const T = 0.3; // עובי הקיר
const extra = (q) => { const big = q.h > 20, eave = big ? 21 : 14, cx = (q.x0 + q.x1) / 2, W = q.x1 - q.x0; return { ...q, big, cx, cz: (q.z0 + q.z1) / 2, W, D: q.z1 - q.z0, eave, rise: q.h - eave, head: big ? 20.5 : 13.4, half: q.open / 2, leaf: q.open / 8, roof: (x) => eave + (q.h - eave) * (1 - ((x - cx) / (W / 2)) ** 2) }; };
export const H = Object.fromEntries(MAINT.hangars.map((q) => [q.id, extra(q)]));
export const DOOR = { w: 2, h: 2.5 };                            // הדלת הקטנה שבצד
export const START = { M1: 0.34, M2: 1, M3: 1, M4: 0 };            // כמה הדלת פתוחה בהתחלה (M2 ו-M3 — תמיד)

const spot = (h, type, livery, dy) => { const D = planeDims(type), nz = h.z1 - 4 - D.yN; return { type, livery, D, dy, cx: h.cx, nz, X: (x) => h.cx - x, Z: (z) => nz - z, nose: h.z1 - 4 }; }; // X, Z — ממקומי למטוס לעולם
/** M2: אורליה, על מגבהים. M3: ארגזי הדרך, המנוע המזרחי ירד */
export const A = spot(H.M2, 'AC-MW-01', 'aurelia', 0.95), B = spot(H.M3, 'AC-CG-01', 'crateway', 0);
export const DROP = -1; // איזה מנוע ירד ב-M3 (מקומי: ‎-1 = מזרחה בעולם)

// ---------- M2: המגדל שעולים עליו. שני מהלכי מדרגות, במת ביניים ליד הדלת הפתוחה, וגשר מעל הגב של המטוס ----------
export const DOCK = { y1: 5.34, y2: 10.5, a: [1788.2, 1790], b: [1790.3, 1792.1], z0: 3884, z1: 3892.5, mid: { x0: 1788.2, x1: 1800.1, z0: 3892.5, z1: 3896.6, gap: 3893.6 }, back: 3884.5, top: { x0: 1790.3, x1: 1811.4, z0: 3880, z1: 3884.5 } };
// ---------- M3: המנוע על העגלה, הלוח והמקומות של בדיקת המנוע. פני המאוורר לצפון, אל הדלת ----------
export const ENG = { x: 1921, y: 2.95, z0: 3845.6, r: 1.72, n: 6.9 };
export const CHECK = {
  board: { x: 1913.6, z: 3843.2 }, stand: [1913.6, 3842.2],     // הלוח פונה צפונה
  spots: [
    { id: 'bird', name: 'ציפור במאוורר', at: [1921.4, 3844.2], p: [1921.55, 1.72, 3845.62] },
    { id: 'bolt', name: 'בורג חסר בטבעת', at: [1924.1, 3847.5], p: [1922.84, 2.5, 3847.3] },
    { id: 'leak', name: 'צינור דולף', at: [1918.3, 3849.7], p: [1919.56, 2.25, 3849.7] },
  ],
};
export const STORE = MAINT.store, RUN = MAINT.runup, Z0 = MAINT.door;
/** העובדים: [x, z, כיוון (0 = דרומה), תנוחה]. ‏y — מעל הרצפה */
export const MEN = [
  { x: 1799.0, z: 3882.2, yaw: Math.PI, pose: 'POINT', y: DOCK.y2 - F }, { x: 1796.4, z: 3894.9, yaw: Math.PI / 2, pose: 'ARRANGE', y: DOCK.y1 - F }, { x: 1790.9, z: 3877.6, yaw: 2.3, pose: 'NONE' }, { x: 1808.6, z: 3877.9, yaw: -2.6, pose: 'ARRANGE' },
  { x: 1772.4, z: 3903.4, yaw: 0, pose: 'ARRANGE' }, { x: 1786.4, z: 3846.4, yaw: 1.2, pose: 'CART' },
  { x: 1919.0, z: 3843.6, yaw: 0.5, pose: 'TALK' }, { x: 1917.2, z: 3844.5, yaw: 1.7, pose: 'NONE' }, { x: 1924.6, z: 3851.6, yaw: -Math.PI / 2, pose: 'ARRANGE' }, { x: 1905.8, z: 3878.4, yaw: 2.9, pose: 'POINT' }, { x: 1862.6, z: 3903.3, yaw: 0, pose: 'ARRANGE' }, { x: 1883.4, z: 3877.4, yaw: 2.6, pose: 'KNEEL' },
  { x: 1731.6, z: 3853.0, yaw: 2.6, pose: 'POINT' }, { x: 2012.0, z: 3843.6, yaw: 2.9, pose: 'CARRY' }, { x: 2062.4, z: 3886.6, yaw: 2.6, pose: 'WAVE' },
];
