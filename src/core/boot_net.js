// רשת הנתיבים למטמון בין פתיחות (core/boot_cache.js), בלי לעלות לטעינה: ההעתקה שלה בחוט הראשי לקחה ~0.18 שנ' בפתיחה הראשונה.
// ה-Worker של הכבישים שומר את הנתונים שקיבל ('net.args'), ואחרי הכניסה למשחק Worker אחר בונה מהם את אותה רשת ושומר אותה.
import { drain } from '../shared/slice.js';
import { pointInPoly } from '../shared/roads_args.js';

const ask = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
/** רץ ב-Worker (interior_worker.js). k: { db, code, data }. מחזיר אם נשמר */
export async function storeNet(k) {
  const db = await ask(indexedDB.open(k.db, 1));
  try {
    const a = await ask(db.transaction('k').objectStore('k').get('net.args'));
    if (!a || a.code !== k.code || a.data !== k.data) return false;
    const { world, districts } = a.value, { buildNetSteps, bareNet } = await import('../systems/traffic/lanes.js');
    const district = (x, z) => { for (const d of districts) if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ && pointInPoly(x, z, d.poly)) return d.id; return null; }; // כמו world.district
    const value = bareNet(drain(buildNetSteps(world, { district })), world);
    await ask(db.transaction('k', 'readwrite').objectStore('k').put({ code: k.code, data: k.data, value }, 'traffic.net'));
    return true;
  } finally { db.close(); }
}
