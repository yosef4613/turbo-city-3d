// תוצאות של חישובי העלייה שנשמרות בין פתיחות (r8-light): IndexedDB, רשומה אחת לכל שם. הן תלויות רק בקוד ובנתונים של הבנייה,
// ולכן הגרסה שלהן היא שם קובץ הכניסה (הטביעה שלו משתנה עם כל שינוי בקוד) וטביעת הנתונים שב-data/manifest.json.
//   openBootCache({ code, on })  — בתחילת boot: הקריאות מתחילות מיד, במקביל להורדה
//   setBootData(v)               — הגרסה של הנתונים, אחרי שהרשימה ירדה
//   await cached('שם')           — הערך, או null: אין, של בנייה אחרת, פגום, או שהאחסון חסום ← המערכת מחשבת כרגיל
//   keepCached('שם', value)      — אחרי חישוב. הערך מועתק מיד, אז מותר לשנות אותו אחר כך
//   bootCacheOk(good)            — העלייה הסתיימה (good — אף מערכת לא נפלה לגיבוי). אחרת הפתיחה הבאה מחשבת הכול מחדש ומחליפה את מה ששמור
const DB = 'tc3d-boot', FLAG = 'tc3d.boot.try', WAIT_MS = 4000;
const NAMES = ['traffic.net', 'city.goods', 'world.parks'];
// תוצאות של ה-Worker (core/prebuild.js), ארוזות: 1 — תלויות בקוד בלבד, 2 — גם בנתוני העולם. ה-Worker כותב אותן בעצמו (interior_worker.js)
const JOBS = { 'world.ground': 1, 'city.kinds': 1, 'npc.all': 1, 'npc.all#warm': 1, 'vehicle.near': 1, 'airport.fleet': 1, 'water.normal': 1, 'water.mask': 1, 'city.roads': 2, 'train.atlas': 2 };
const HAVE = 'tc3d.boot.have';
let have = false; // הפתיחה הקודמת של אותה בנייה הסתיימה: שווה לחכות לתשובה לפני ששולחים ל-Worker
let on = false, code = '', dataV = '', dbP = null, dbNow = null, slow = null;
const reads = new Map();
export const bootCacheStats = { hit: [], miss: [], kept: [] };

const later = (ms) => new Promise((r) => { setTimeout(r, ms, null); });
function open() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('k'); };
    r.onsuccess = () => { const db = r.result; db.onversionchange = () => { dbNow = null; db.close(); }; dbNow = db; ok(db); };
    r.onerror = r.onblocked = () => no(r.error);
  });
}
export function openBootCache(o) {
  on = false; code = (/[\w-]+-[\w-]{8}\.js$/.exec(String(o.code || '').split('?')[0]) || [''])[0]; // שרת הפיתוח: בלי טביעה, ובלי מטמון
  if (!o.on || !code || typeof indexedDB === 'undefined') return;
  on = true;
  let bad = false;
  try { bad = !!localStorage.getItem(FLAG); have = !bad && localStorage.getItem(HAVE) === code; localStorage.setItem(FLAG, '1'); } catch { /* אחסון חסום */ }
  dbP = open().catch(() => { on = false; return null; });
  slow = later(WAIT_MS); // תקרה אחת לכל ההמתנות יחד: דפדפן שלא עונה לא מאט כל מערכת לחוד
  if (!have) { // בנייה חדשה, או שהעלייה הקודמת לא הסתיימה: כל מה ששמור נמחק, כדי שגרסאות ישנות לא יצטברו בדיסק
    dbP.then((db) => { if (db) { const t = db.transaction('k', 'readwrite'); t.onerror = t.onabort = (e) => { e.preventDefault(); }; t.objectStore('k').clear(); } }).catch(() => {});
    return;
  }
  for (const n of [...NAMES, ...Object.keys(JOBS)]) reads.set(n, read(n));
}
const read = (n) => dbP.then((db) => db && new Promise((ok) => { const r = db.transaction('k').objectStore('k').get(n); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); })).catch(() => null);
export function setBootData(v) { dataV = String(v || ''); if (!dataV) on = false; }
export async function cached(name) {
  const p = reads.get(name) || (have && on && kindOf(name) ? read(name) : null); // שורות אטלס המטוסים נקראות רק כשצריך אותן
  reads.delete(name);
  const r = on && p ? await Promise.race([p, slow]) : null;
  const ok = !!r && r.code === code && (r.data === '*' || r.data === dataV) && r.value != null;
  if (on) (ok ? bootCacheStats.hit : bootCacheStats.miss).push(name);
  return ok ? r.value : null;
}
export function keepCached(name, value) {
  if (!on || !dbNow) return;
  try {
    const t = dbNow.transaction('k', 'readwrite');
    t.onerror = t.onabort = (e) => { e.preventDefault(); }; // אין מקום בדיסק: בפעם הבאה מחשבים
    t.objectStore('k').put({ code, data: dataV, value }, name);
    bootCacheStats.kept.push(name);
  } catch { /* ערך שאי אפשר להעתיק, או מסד שנסגר */ }
}
// עבודה של ה-Worker: null — לא נשמרת; { wait } — אולי שמורה, ו-{ put } — איפה ה-Worker ישמור אותה
export const bootCacheHas = () => on && have;
const kindOf = (name) => JOBS[name] || (name.startsWith('airport.row#') ? 1 : 0);
export const jobSlot = (name) => (on && kindOf(name) ? { wait: have, put: { db: DB, name, code, data: kindOf(name) === 2 ? dataV : '*' } } : null);
/** אחרי הכניסה: רשת הנתיבים חסרה במטמון? מה לשלוח ל-Worker שיבנה וישמור אותה, או null */
export const netToKeep = () => (on && dbNow && !bootCacheStats.hit.includes('traffic.net') ? { db: DB, code, data: dataV } : null);
export function bootCacheOk(good = true) { try { if (code) localStorage.removeItem(FLAG); if (on && good && dbNow) localStorage.setItem(HAVE, code); else localStorage.removeItem(HAVE); } catch { /* */ } reads.clear(); }
