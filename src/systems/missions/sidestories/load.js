// קובץ סיפור צד (data/story/side/<שם>.json, המבנה: data/story/side/README.md) → הגדרת משימה רגילה של המנוע.
// מה שנוסף: kind 'side' · מזהה 'ss_<id>' · קידומת לדגלים ולמזהי השלבים · הדמויות של הסיפור (cast) · רשימת הסימנים בעולם (world).
import { scopeCond } from './cond.js';

const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

export function normalizeSide(file) {
  const id = 'ss_' + file.id, pre = id + '.';
  const steps = (file.steps || []).map((s, i) => ({ ...s, id: pre + (s.id || 's' + (i + 1)) }));
  // הקידומת לדגלים: if בכל מקום, set_flag, וההחלטה (choice.flag)
  const walk = (o) => {
    if (Array.isArray(o)) return o.map(walk);
    if (!isObj(o)) return o;
    const out = {};
    for (const [k, v] of Object.entries(o)) out[k] = k === 'if' ? scopeCond(v, pre, id) : walk(v);
    if (out.do === 'set_flag' && out.flag && !String(out.flag).startsWith('@g:')) out.flag = String(out.flag).startsWith(pre) ? out.flag : pre + out.flag;
    else if (out.do === 'set_flag') out.flag = String(out.flag).slice(3);
    // שם הדובר על המסך (הכתובית והטלפון קוראים אותו מהשורה)
    if (typeof out.text === 'string' && !out.name && file.cast && file.cast[out.char]) out.name = file.cast[out.char].short || file.cast[out.char].name;
    if (out.type === 'choice') out.flag = pre + (out.flag || 'choice');
    return out;
  };
  const def = { ...walk({ ...file, steps }), cast: file.cast };
  const at = (x) => steps.findIndex((s) => s.id === pre + x);
  const world = (def.world || []).map((w, i) => {
    const r = Array.isArray(w.steps) ? [at(w.steps[0]), at(w.steps[1] ?? w.steps[0])] : null;
    return { ...w, key: `${id}:${w.id || i}`, story: id, range: r };
  });
  return { ...def, id, side: file.id, name: file.name, title: file.name, kind: 'side', chapter: 0, card: file.card, start: { after: [], ...(def.start || {}) }, world };
}

// כל קובצי הסיפורים (כל קובץ — סיפור אחד, או { stories: [...] }). קובץ שבור לא מפיל את השאר
export async function loadSideStories(data, warn = console.warn) {
  await data.ready();
  const files = data.list('story/side/').filter((f) => f.endsWith('.json')).sort();
  const got = await Promise.all(files.map((f) => data.json(f)));
  const defs = [], seen = new Set();
  got.forEach((j, i) => {
    for (const s of j ? j.stories || [j] : []) {
      if (!s || !s.id || !Array.isArray(s.steps) || s.off) continue;
      try {
        const d = normalizeSide(s);
        if (seen.has(d.id)) { warn(`סיפור צד כפול: ${d.id} (${files[i]})`); continue; }
        seen.add(d.id); defs.push(d);
      } catch (e) { warn(`סיפור צד לא נטען: ${files[i]}`, e); }
    }
  });
  return defs;
}

// הדמויות של הסיפורים נכנסות לאותן טבלאות של דמויות הסיפור (שם וקול — chars, מראה — looks). גברים, בחורים וילדים בלבד;
// voiceOnly — קול בלי מראה (כל דמות נשית)
export function addCast(defs, chars, looks) {
  for (const d of defs) for (const [id, c] of Object.entries(d.cast || {})) {
    if (!chars.has(id)) chars.set(id, { id, name: c.name, short: c.short || c.name, role: c.role || '', color: c.color || '#8aa4b8', gameVoice: c.gameVoice, geminiVoice: c.voice, style: c.style });
    if (looks && c.look && !c.voiceOnly && !looks[id]) looks[id] = { name: c.short || c.name, ...c.look };
  }
}
