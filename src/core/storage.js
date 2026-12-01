// אחסון: localStorage עם הגנה (מצב פרטי / חסום), ובמצב בדיקה — זיכרון בלבד (בדיקות לא תלויות בשמירות קודמות).
export function createStorage({ memoryOnly = false, prefix = 'tc3d.' } = {}) {
  const mem = new Map();
  let ls = null;
  if (!memoryOnly) {
    try {
      ls = window.localStorage;
      const k = prefix + '__probe';
      ls.setItem(k, '1');
      ls.removeItem(k);
    } catch {
      ls = null;
    }
  }
  return {
    persistent: !!ls,
    get(key, def = null) {
      try {
        const raw = ls ? ls.getItem(prefix + key) : mem.get(key) ?? null;
        return raw == null ? def : JSON.parse(raw);
      } catch {
        return def;
      }
    },
    set(key, value) {
      const raw = JSON.stringify(value);
      try {
        if (ls) ls.setItem(prefix + key, raw);
        else mem.set(key, raw);
        return true;
      } catch {
        mem.set(key, raw);
        return false;
      }
    },
    remove(key) {
      try {
        if (ls) ls.removeItem(prefix + key);
      } catch { /* לא חשוב */ }
      mem.delete(key);
    },
  };
}
