// איסוף הקוד של הפרקים (docs/v2/story_tools.md §0): כל קובץ actions/ch<1-4>*.js ו-ch<7-8>*.js (המוסך, הבית) נטען לבד ומייצא (הכול רשות):
//   HANDLERS = { my_step: { enter, tick, target, objective, interact, event, exit } }  — סוגי שלבים חדשים
//   HOOKS    = { 'm07.s2': { enter(M,s,st,E), tick(M,s,st,E,dt), exit(M,s,st,E) }, '*': {…} } — תוספת לשלב קיים, לפי מזהה השלב;
//              '*' רץ על כל שלב, לפני המפתח של השלב עצמו
//   WORLD    = { init(ctx), tick(dt), dispose() } — תפאורה קבועה שקיימת גם בלי משימה. tick כל חצי שנייה; שגיאה מכבה רק את הקובץ שלה
// הקבצים של פרקים 5–6 כבדים ונטענים בעצלות (actions/stage.js) — לכן לא כאן.
// הסדר — לפי שם הקובץ. ייצוא לא תקין או שם של סוג שכבר תפוס: אזהרה, והשאר נטענים.
let mods = {};
try {
  // vite מחליף את הקריאה הזאת בזמן הבנייה. ב-Node (בדיקות) אין import.meta.glob — נופלים ל-catch
  mods = import.meta.glob(['./ch[1-4]*.js', './ch[7-8]*.js'], { eager: true });
} catch { mods = {}; }

const warn = (t, e) => console.warn('missions/actions: ' + t + (e ? ' ' + (e.message || e) : ''));
const isMap = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

export function collect(all) {
  const out = { handlers: {}, hooks: {}, worlds: [], files: [] };
  for (const f of Object.keys(all).sort()) {
    try {
      const m = all[f] || {};
      for (const k of ['HANDLERS', 'HOOKS', 'WORLD']) if (m[k] !== undefined && !isMap(m[k])) warn(`${f}: ${k} אינו אובייקט — מדלגים עליו`);
      for (const [k, h] of Object.entries(isMap(m.HANDLERS) ? m.HANDLERS : {})) {
        if (!isMap(h)) warn(`${f}: הסוג "${k}" לא תקין — מדלגים עליו`);
        else if (out.handlers[k]) warn(`${f}: הסוג "${k}" כבר מוגדר בקובץ אחר — נשאר הראשון`);
        else out.handlers[k] = h;
      }
      for (const [k, h] of Object.entries(isMap(m.HOOKS) ? m.HOOKS : {})) {
        if (!isMap(h)) warn(`${f}: התוספת "${k}" לא תקינה — מדלגים עליה`);
        else (out.hooks[k] = out.hooks[k] || []).push(h);
      }
      if (isMap(m.WORLD)) out.worlds.push({ file: f, W: m.WORLD, on: false });
      out.files.push(f);
    } catch (e) { warn(`${f} לא נטען:`, e); }
  }
  return out;
}
const got = collect(mods);
export const CHAPTER_HANDLERS = got.handlers;
export const CHAPTER_HOOKS = got.hooks; // מזהה שלב (או '*') → רשימה: כמה קבצים יכולים להוסיף לאותו שלב
export const CHAPTER_WORLDS = got.worlds;
export const CHAPTER_FILES = got.files;

// ---------- תוספות לשלבים ----------
// התוספות של שלב: קודם '*', אחר כך של השלב עצמו. המערך נבנה פעם אחת לכל שלב ונשמר — בלי הקצאה בכל צעד. לא לשנות אותו
const NONE = Object.freeze([]);
export function makeHooksFor(hooks) {
  const memo = new Map(), all = hooks['*'] || NONE;
  return (id) => {
    let l = memo.get(id);
    if (!l) { const own = id !== '*' && Object.prototype.hasOwnProperty.call(hooks, id) ? hooks[id] : NONE; l = own.length ? all.concat(own) : all; memo.set(id, l); }
    return l;
  };
}
export const hooksFor = makeHooksFor(CHAPTER_HOOKS);

// שגיאה בתוספת לא עוצרת את המשימה: נרשמת פעם אחת, והשלב ממשיך
const bad = new Set();
export function runHooks(list, name, M, s, st, E, dt) {
  let r;
  for (let i = 0; i < list.length; i++) {
    const h = list[i];
    if (typeof h[name] !== 'function') continue;
    try { const x = h[name](M, s, st, E, dt); if (x === 'done') r = 'done'; else if (x === true && name === 'before') r = true; } catch (e) { const k = s.id + ':' + name + ':' + i; if (!bad.has(k)) { bad.add(k); warn(`התוספת ${s.id}.${name} נכשלה:`, e); } }
  }
  return r;
}
// מוסיף את סוגי הפרקים לסוגי המנוע (שם תפוס — הסוג של המנוע נשאר), ועוטף הכול בתוספות.
// enter — אחרי ה-enter של השלב · tick — אחרי ה-tick (‏'done' מסיים את השלב) · exit — לפני ה-exit. בלי תוספות — אין עטיפה ואין עלות.
export function withChapters(base, ch = got, find = hooksFor) {
  const all = { ...base };
  for (const [k, h] of Object.entries(ch.handlers)) { if (all[k]) warn(`הסוג "${k}" כבר קיים במנוע — נשאר של המנוע`); else all[k] = h; }
  if (!Object.keys(ch.hooks).length) return all;
  const out = {};
  for (const [type, H] of Object.entries(all)) {
    out[type] = {
      ...H,
      enter(M, s, st, E) { if (H.enter) H.enter(M, s, st, E); runHooks(find(s.id), 'enter', M, s, st, E); },
      // before → true: השלב מחכה (החבר עוד לא ישב ברכב — ride של פרק 1); המטרה נשארת, הזמן של השלב לא נגמר בגלל זה
      tick(M, s, st, E, dt) { if (runHooks(find(s.id), 'before', M, s, st, E, dt)) return null; const r = H.tick ? H.tick(M, s, st, E, dt) : null; return r || runHooks(find(s.id), 'tick', M, s, st, E, dt) || r; },
      exit(M, s, st, E) { runHooks(find(s.id), 'exit', M, s, st, E); if (H.exit) H.exit(M, s, st, E); },
    };
  }
  return out;
}

// ---------- תפאורה קבועה (WORLD) — missions/index.js קורא ----------
const off = (w, what, e) => { warn(`${w.file}: WORLD.${what} נכשל — התפאורה של הקובץ כבויה:`, e); w.on = false; try { if (w.W.dispose) w.W.dispose(); } catch { /* */ } };
export function worldInit(ctx, list = CHAPTER_WORLDS) {
  for (const w of list) {
    w.on = true; w.t = 0;
    try { const r = w.W.init && w.W.init(ctx); if (r && r.catch) r.catch((e) => { if (w.on) off(w, 'init', e); }); } catch (e) { off(w, 'init', e); }
  }
}
export function worldTick(dt, list = CHAPTER_WORLDS) {
  for (let i = 0; i < list.length; i++) {
    const w = list[i];
    if (!w.on || (w.t += dt) < 0.5) continue;
    const step = w.t;
    w.t = 0;
    try { if (w.W.tick) w.W.tick(step); } catch (e) { off(w, 'tick', e); }
  }
}
export function worldDispose(list = CHAPTER_WORLDS) {
  for (const w of list) { if (!w.on) continue; w.on = false; try { if (w.W.dispose) w.W.dispose(); } catch (e) { warn(`${w.file}: WORLD.dispose נכשל:`, e); } }
}
