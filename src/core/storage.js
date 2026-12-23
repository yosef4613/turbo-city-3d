// אחסון: localStorage עם הגנה (מצב פרטי / חסום), ובמצב בדיקה — זיכרון בלבד (בדיקות לא תלויות בשמירות קודמות).
// raw / setRaw — המחרוזת עצמה (save.js: גיבוי של שמירה, ושמירה פגומה שנשמרת בצד). error — למה הכתיבה האחרונה נכשלה:
// 'quota' (אין מקום) | 'write' | null. persistent=false — הדפדפן חוסם את האחסון: הכול בזיכרון עד סגירת הדף.
export function createStorage({ memoryOnly = false, prefix = 'tc3d.' } = {}) {
  const mem = new Map();
  let ls = null, error = null;
  if (!memoryOnly) {
    try {
      ls = window.localStorage;
      // קריאה בלבד: ניסיון כתיבה נכשל גם כשהמכסה מלאה — ואז היינו מאבדים גם את הקריאה של השמירות הקיימות
      ls.getItem(prefix + '__probe');
      try {
        ls.setItem(prefix + '__probe', '1');
        ls.removeItem(prefix + '__probe');
      } catch (e) {
        if (!isQuota(e)) ls = null;
      }
    } catch {
      ls = null;
    }
  }
  function isQuota(e) { return !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014); }
  // mem קודם: ערך שלא נכנס ל-localStorage (מכסה) — החדש מבין השניים
  function raw(key) {
    try {
      if (mem.has(key)) return mem.get(key);
      return ls ? ls.getItem(prefix + key) : null;
    } catch {
      return null;
    }
  }
  function setRaw(key, str) {
    error = null;
    if (!ls) { mem.set(key, str); return true; }
    try {
      ls.setItem(prefix + key, str);
      mem.delete(key);
      return true;
    } catch (e) {
      error = isQuota(e) ? 'quota' : 'write';
      return false;
    }
  }
  return {
    persistent: !!ls,
    get error() { return error; },
    raw,
    setRaw,
    get(key, def = null) {
      const s = raw(key);
      if (s == null) return def;
      try { return JSON.parse(s); } catch { return def; }
    },
    set(key, value) {
      const str = JSON.stringify(value);
      const ok = setRaw(key, str);
      if (!ok) mem.set(key, str); // לפחות עד סגירת הדף
      return ok;
    },
    remove(key) {
      try {
        if (ls) ls.removeItem(prefix + key);
      } catch { /* לא חשוב */ }
      mem.delete(key);
    },
  };
}
