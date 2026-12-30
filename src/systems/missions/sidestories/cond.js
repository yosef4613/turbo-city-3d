// תנאים של סיפורי הצד (וגם של כל משימה): על שלב, שורה, פעולה, פרס או סימן בעולם — שדה "if".
//   "key"            — הדגל קיים (כל ערך חוץ מ-false/0/ריק)
//   "!key"           — הדגל לא קיים
//   "who=baruch"     — הדגל שווה לערך · "who!=baruch"
//   ["a", "!b"]      — הכול ביחד · { "any": ["a", "b"] } — אחד מהם
//   "later"          — הסיפור הושלם, ומאז עבר לילה (מה שקורה "אחרי יום": מכתב שהגיע, תשובה)
//   "@done:m10"      — משימה הושלמה · "@now:evening" — שעה ביום · "@g:storm" — דגל כללי של המשחק (לא של הסיפור)
// בתוך קובץ סיפור השמות מקומיים: load.js מוסיף להם את הקידומת של הסיפור, כך ששני סיפורים לא מתנגשים.
//   "@feast:purim"   — עכשיו ההכנות או ימי החג (shared/calendar.js); "@feast:purim:day" — רק החג עצמו;
//     "@feast:rosh:before" — רק הימים שלפני ערב החג
//   "@shmita"        — שנת שמיטה בלוח של המשחק
let src = { flag: () => undefined, done: () => false, later: () => false, phase: () => false, feast: () => null, shmita: () => false };
export function setCondSource(s) { src = { ...src, ...s }; }

export function condOk(c, s = src) {
  if (c == null || c === '') return true;
  if (Array.isArray(c)) return c.every((x) => condOk(x, s));
  if (typeof c === 'object') return Array.isArray(c.any) ? c.any.some((x) => condOk(x, s)) : true;
  let k = String(c).trim();
  if (k[0] === '!') return !condOk(k.slice(1), s);
  if (k.startsWith('@done:')) return !!s.done(k.slice(6));
  if (k.startsWith('@later:')) return !!s.later(k.slice(7));
  if (k.startsWith('@now:')) return !!s.phase(k.slice(5));
  if (k.startsWith('@feast:')) { const [, id, day] = k.split(':'), f = s.feast ? s.feast() : null; return !!f && f.id === id && (!day || (day === 'before' ? !f.during && f.left > 1 : f.during)); }
  if (k === '@shmita') return !!(s.shmita && s.shmita());
  if (k.startsWith('@g:')) k = k.slice(3);
  const m = /^([^=!]+)(!?=)(.*)$/.exec(k);
  if (!m) return !!s.flag(k);
  const v = s.flag(m[1].trim()), eq = String(v ?? '') === m[3].trim();
  return m[2] === '=' ? eq : !eq;
}

// מוסיף קידומת לשמות המקומיים. "done" לבד = הסיפור הזה הושלם
export function scopeCond(c, pre, id) {
  if (c == null) return c;
  if (Array.isArray(c)) return c.map((x) => scopeCond(x, pre, id));
  if (typeof c === 'object') return { ...c, any: (c.any || []).map((x) => scopeCond(x, pre, id)) };
  const k = String(c).trim();
  if (k[0] === '!') return '!' + scopeCond(k.slice(1), pre, id);
  if (k === 'done') return '@done:' + id;
  if (k === 'later') return '@later:' + id;
  return k[0] === '@' || k.startsWith(pre) ? k : pre + k;
}
// כל שמות הדגלים בתנאי (לבדיקת המבנה)
export function condFlags(c) {
  if (c == null) return [];
  if (Array.isArray(c)) return c.flatMap(condFlags);
  if (typeof c === 'object') return (c.any || []).flatMap(condFlags);
  const k = String(c).trim().replace(/^!/, '');
  return k[0] === '@' ? [] : [k.split(/!?=/)[0].trim()];
}
