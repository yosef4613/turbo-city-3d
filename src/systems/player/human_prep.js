// ההכנה החד־פעמית של הדמויות (~0.4 שנ' מעבד): ב-Worker, מרגע שהמודול נטען — החוט הראשי של הטעינה לא מחכה לה.
// prepHumans() → הבטחה שמתקיימת כשבסיס הפנים מוכן (הבד מגיע קצת אחריו ומתעדכן במקום). בלי Worker, או אם הוא לא ענה —
// הכול מחושב בחוט הראשי בפעם הראשונה שצריך, אותה תוצאה בדיוק.
import { seed } from './head_base.js';
import { fillCloth } from './cloth_tex.js';

// רשתות הראש של QUALITY (human.js): יוסף, קרוב, רחוק · מפת הפנים
export const HEAD_GRIDS = { y: [46, 36, true], 0: [36, 28, true], 1: [20, 15, false] };
export const FACE_S = 256;
const WAIT_MS = 6000;
let headP = null, clothP = null;

export function prepHumans() {
  if (headP) return headP;
  let okHead, okCloth;
  headP = new Promise((r) => { okHead = r; });
  clothP = new Promise((r) => { okCloth = r; });
  const local = () => { fillCloth(); okHead(false); okCloth(false); };
  if (typeof Worker === 'undefined') { local(); return headP; }
  let w = null, tm = 0;
  const stop = () => { clearTimeout(tm); if (w) { w.terminate(); w = null; } };
  try {
    w = new Worker(new URL('./human_worker.js', import.meta.url), { type: 'module' });
    tm = setTimeout(() => { stop(); local(); }, WAIT_MS);
    w.onerror = () => { stop(); local(); };
    w.onmessage = (e) => {
      const d = e.data || {};
      if (d.error) { stop(); local(); return; }
      if (d.head) { seed(d.head); okHead(true); }
      if (d.cloth) { fillCloth(d.cloth); okCloth(true); stop(); }
    };
    w.postMessage({ grids: Object.values(HEAD_GRIDS), masks: [FACE_S] });
  } catch { stop(); local(); }
  return headP;
}
export const clothReady = () => { prepHumans(); return clothP; };
