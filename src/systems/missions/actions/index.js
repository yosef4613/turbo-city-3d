// איסוף הקוד של הפרקים (docs/v2/story_tools.md §0): כל קובץ actions/ch<1-4>*.js ו-ch<7-8>*.js (המוסך, הבית) נטען לבד ומייצא (הכול רשות):
//   HANDLERS = { my_step: { enter, tick, target, objective, interact, event, exit } }  — סוגי שלבים חדשים
//   HOOKS    = { 'm07.s2': { enter(M,s,st,E), tick(M,s,st,E,dt), exit(M,s,st,E) }, '*': {…} } — תוספת לשלב קיים, לפי מזהה השלב;
//              '*' רץ על כל שלב, לפני המפתח של השלב עצמו
//   WORLD    = { init(ctx), tick(dt), dispose() } — תפאורה קבועה שקיימת גם בלי משימה. tick כל חצי שנייה; שגיאה מכבה רק את הקובץ שלה
// סיפורי הצד: השלבים הכלליים (choice, room) כאן; הקוד של כל סיפור — sidestories/lazy.js, אותו חוזה, נטען אחרי העלייה (addChapters).
// הקבצים של פרקים 5–6 כבדים ונטענים בעצלות (actions/stage.js) — לכן לא כאן.
// הסדר — לפי שם הקובץ. ייצוא לא תקין או שם של סוג שכבר תפוס: אזהרה, והשאר נטענים.
let mods = {};
try {
  // vite מחליף את הקריאה הזאת בזמן הבנייה. ב-Node (בדיקות) אין import.meta.glob — נופלים ל-catch
  mods = import.meta.glob(['./ch[1-4]*.js', './ch[7-8]*.js', '../sidestories/act_choice.js', '../sidestories/act_room.js', '../sidestories/act_props.js'], { eager: true });
} catch { mods = {}; }

const warn = (t, e) => console.warn('missions/actions: ' + t + (e ? ' ' + (e.message || e) : ''));
const isMap = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

export function collect(all) {
  const out = { handlers: {}, hooks: {}, worlds: [], files: [] };
  for (const f of Object.keys(all).sort()) {
    if (all[f] === undefined) console.error(`missions/actions: ${f} עוד לא רץ — מעגל בין קובצי הבנייה, הסוגים שלו לא נרשמו (vite.config.js: missions-side)`);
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
  const find = (id) => {
    let l = memo.get(id);
    if (!l) { const own = id !== '*' && Object.prototype.hasOwnProperty.call(hooks, id) ? hooks[id] : NONE; l = own.length ? all.concat(own) : all; memo.set(id, l); }
    return l;
  };
  find.clear = () => memo.clear(); // תוספות שהגיעו אחר כך (addChapters)
  return find;
}
export const hooksFor = makeHooksFor(CHAPTER_HOOKS);

// שגיאה בתוספת לא עוצרת את המשימה: נרשמת פעם אחת, והשלב ממשיך
const bad = new Set();
function call(h, name, s, i, a, b, c, d, e, f) {
  if (typeof h[name] !== 'function') return undefined;
  try { return h[name](a, b, c, d, e, f); } catch (err) { const k = s.id + ':' + name + ':' + i; if (!bad.has(k)) { bad.add(k); warn(`התוספת ${s.id}.${name} נכשלה:`, err); } return undefined; }
}
export function runHooks(list, name, M, s, st, E, x, y) { for (let i = 0; i < list.length; i++) call(list[i], name, s, i, M, s, st, E, x, y); }
// מוסיף את סוגי הפרקים לסוגי המנוע (שם תפוס — הסוג של המנוע נשאר), ועוטף הכול בתוספות (החוזה המשותף עם מכונה 65):
// enter — אחרי ה-enter של השלב · exit — לפני ה-exit · event — לפני ה-event
// tick — לפני ה-tick: 'wait' עוצר את השלב לצעד הזה, 'done' או {fail} מסיימים אותו. before → true — כמו 'wait'
// objective / target / interact — ערך שהוחזר גובר על של השלב (target: false — בלי סמן). בלי תוספות — אין עטיפה ואין עלות.
export function withChapters(base, ch = got, find = hooksFor) {
  const all = { ...base };
  for (const [k, h] of Object.entries(ch.handlers)) { if (all[k]) warn(`הסוג "${k}" כבר קיים במנוע — נשאר של המנוע`); else all[k] = h; }
  if (!Object.keys(ch.hooks).length) return all;
  const out = {};
  for (const [type, H] of Object.entries(all)) {
    out[type] = {
      ...H,
      enter(M, s, st, E) { if (H.enter) H.enter(M, s, st, E); runHooks(find(s.id), 'enter', M, s, st, E); },
      tick(M, s, st, E, dt) {
        const l = find(s.id);
        for (let i = 0; i < l.length; i++) {
          if (call(l[i], 'before', s, i, M, s, st, E, dt) === true) return null;
          const r = call(l[i], 'tick', s, i, M, s, st, E, dt);
          if (r === 'wait') return null;
          if (r === 'done' || (r && r.fail)) return r;
        }
        return H.tick ? H.tick(M, s, st, E, dt) : null;
      },
      exit(M, s, st, E) { runHooks(find(s.id), 'exit', M, s, st, E); if (H.exit) H.exit(M, s, st, E); },
      event(M, s, st, E, type2, e) { runHooks(find(s.id), 'event', M, s, st, E, type2, e); if (H.event) H.event(M, s, st, E, type2, e); },
      objective(M, s, st, E) {
        const l = find(s.id);
        for (let i = 0; i < l.length; i++) { const o = call(l[i], 'objective', s, i, M, s, st, E); if (o) return o; }
        return H.objective ? H.objective(M, s, st, E) : s.objective;
      },
      target(M, s, st, E) {
        const l = find(s.id);
        for (let i = 0; i < l.length; i++) { const o = call(l[i], 'target', s, i, M, s, st, E); if (o === false) return null; if (o != null) return o; }
        return H.target ? H.target(M, s, st, E) : null;
      },
      // help / guideAt (missions/guide.js): הרמז והמקום המדויק של עכשיו
      help(M, s, st, E) {
        const l = find(s.id);
        for (let i = 0; i < l.length; i++) { const o = call(l[i], 'help', s, i, M, s, st, E); if (o) return o; }
        return H.help ? H.help(M, s, st, E) : '';
      },
      guideAt(M, s, st, E) {
        const l = find(s.id);
        for (let i = 0; i < l.length; i++) { const o = call(l[i], 'guideAt', s, i, M, s, st, E); if (o != null) return o; }
        return H.guideAt ? H.guideAt(M, s, st, E) : null;
      },
      interact(M, s, st, E) {
        const l = find(s.id);
        for (let i = 0; i < l.length; i++) if (call(l[i], 'interact', s, i, M, s, st, E)) return true;
        return H.interact ? H.interact(M, s, st, E) : false;
      },
      wantsInteract(M, s, st, E) {
        const l = find(s.id);
        for (let i = 0; i < l.length; i++) if (typeof l[i].interact === 'function') return true;
        return H.wantsInteract ? H.wantsInteract(M, s, st, E) : !!s.interact;
      },
    };
  }
  return out;
}

// קבצים שנטענו אחרי העלייה (sidestories/lazy.js): סוגי השלבים, התוספות לפי מזהה שלב והתפאורה מצטרפים לקיימים. '*' — רק בקבצים שנטענים בהתחלה
export function addChapters(all, ch) {
  for (const [id, l] of Object.entries(ch.hooks)) { if (id === '*') { warn("תוספת '*' לא נתמכת בקובץ שנטען מאוחר"); continue; } got.hooks[id] = (got.hooks[id] || []).concat(l); }
  hooksFor.clear();
  const more = withChapters({}, { handlers: ch.handlers, hooks: got.hooks });
  for (const [k, h] of Object.entries(more)) { if (all[k]) warn(`הסוג "${k}" כבר קיים — נשאר הראשון`); else all[k] = h; }
  CHAPTER_WORLDS.push(...ch.worlds);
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
    if (w.on && w.W.step) { try { w.W.step(dt); } catch (e) { off(w, 'step', e); } } // בכל צעד (r8-ch8: הרכבים של כפר הנשר)
    if (!w.on || (w.t += dt) < 0.5) continue;
    const step = w.t;
    w.t = 0;
    try { if (w.W.tick) w.W.tick(step); } catch (e) { off(w, 'tick', e); }
  }
}
export function worldDispose(list = CHAPTER_WORLDS) {
  for (const w of list) { if (!w.on) continue; w.on = false; try { if (w.W.dispose) w.W.dispose(); } catch (e) { warn(`${w.file}: WORLD.dispose נכשל:`, e); } }
}
