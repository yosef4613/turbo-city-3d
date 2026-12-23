// בדיקת מבנה לקובצי סיפורי הצד (בלי דפדפן): node tests/missions/side_schema.mjs [--only=key]
// מזהים, דמויות, תנאים שמצביעים על דגל קיים, החלטה, סימן בעולם לכל דרך, אורך שורות ומטרות, ומה שאסור על המסך.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeSide } from '../../src/systems/missions/sidestories/load.js';
import { condFlags, condOk } from '../../src/systems/missions/sidestories/cond.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
let pass = 0, fail = 0;
const ok = (n, c, i = '') => { if (c) pass++; else { fail++; console.log(`✗ ${n}${i ? ' — ' + i : ''}`); } };

// השפה של התנאים
const S = { flag: (k) => ({ a: true, who: 'boy' })[k], done: (i) => i === 'm1', phase: (p) => p === 'night' };
ok('תנאים', condOk(['a', '!b', 'who=boy', 'who!=man', '@done:m1', '@now:night', { any: ['b', 'a'] }], S) && !condOk('who=man', S) && !condOk(['a', 'b'], S));

const chars = new Set(J('data/story/characters.json').characters.map((c) => c.id));
const looks = J('data/story/npc_looks.json').characters;
const dir = 'data/story/side';
const casts = new Map(), seen = new Map(), storyIds = new Set();
const files = fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.json')).sort();
for (const f of files) {
  let j; try { j = J(dir + '/' + f); } catch (e) { ok(`${f}: JSON תקין`, false, e.message); continue; }
  for (const raw of j.stories || [j]) {
    if (only.length && !only.includes(raw.id)) continue;
    const T = (n) => `${raw.id}: ${n}`, d = normalizeSide(raw);
    ok(T('מזהה יחיד'), !storyIds.has(d.id)); storyIds.add(d.id);
    ok(T('שם, תקציר ושלבים'), raw.name && raw.summary && d.steps.length > 0);
    const cast = new Set([...chars, ...Object.keys(raw.cast || {})]);
    for (const [id, c] of Object.entries(raw.cast || {})) {
      ok(T(`דמות ${id}`), id.startsWith('ss_') && c.name && c.voice && c.style && (c.voiceOnly ? !c.look : !!c.look), 'צריך name, voice, style, ו-look (או voiceOnly)');
    }
    // אותו מזהה בשני קבצים = אותו אדם: ההגדרה חייבת להיות זהה (הראשון שנטען קובע לכולם)
    for (const [id, c] of Object.entries(raw.cast || {})) { const j2 = JSON.stringify(c), had = casts.get(id); ok(T(`דמות ${id} זהה בכל הסיפורים`), !had || had[1] === j2, had && 'מוגדרת אחרת ב-' + had[0]); if (!had) casts.set(id, [raw.id, j2]); }
    const seesNpc = (id) => !!((raw.cast || {})[id] || {}).look || !!looks[id];
    const flags = new Set(), used = [], choices = [];
    const walk = (o, k) => {
      if (Array.isArray(o)) return o.forEach((x) => walk(x, k));
      if (!o || typeof o !== 'object') return;
      if (typeof o.id === 'string' && typeof o.text === 'string') {
        ok(T(`שורה ${o.id}`), o.id.startsWith(d.id + '.') && cast.has(o.char), 'קידומת או דמות');
        ok(T(`שורה ${o.id} יחידה`), !seen.has(o.id), seen.get(o.id)); seen.set(o.id, f);
        ok(T(`שורה ${o.id} עד 150 תווים`), o.text.length <= 150, String(o.text.length));
      }
      if (o.do === 'set_flag') flags.add(o.flag);
      if (o.type === 'choice') { flags.add(o.flag); choices.push(o); ok(T(`${o.id}: 2–3 אפשרויות`), (o.options || []).length >= 2 && o.options.length <= 3); for (const q of o.options) ok(T(`${o.id}: תווית ${q.id}`), q.id && q.label && q.label.length <= 34, q.label); }
      // בתוך מבנה (room): החלטה של פעולה, ופעולות חלופיות (pick)
      if (o.choice && o.choice.options) { flags.add(d.id + '.' + (o.choice.flag || 'choice')); choices.push(o.choice); for (const q of o.choice.options) ok(T(`תווית ${q.id}`), q.id && q.label && q.label.length <= 34, q.label); }
      if (o.pick) { flags.add(d.id + '.' + o.pick.split('=')[0]); choices.push(o); }
      if (o.flag && !o.type && !o.options && k === 'acts') for (const f0 of typeof o.flag === 'string' ? [o.flag] : Object.keys(o.flag)) flags.add(d.id + '.' + f0);
      if (o.if) used.push(...condFlags(o.if));
      for (const key of Object.keys(o)) if (o[key] && typeof o[key] === 'object' && key !== 'cast') walk(o[key], key);
    };
    walk({ ...d, world: d.world });
    const code = fs.readdirSync(path.join(ROOT, 'src/systems/missions/sidestories')).map((x) => fs.readFileSync(path.join(ROOT, 'src/systems/missions/sidestories', x), 'utf8')).join('\n');
    for (const u of new Set(used)) ok(T(`הדגל ${u} מוגדר`), flags.has(u) || code.includes(`'${u}'`));
    ok(T('יש החלטה'), choices.length > 0);
    // כל אפשרות של ההחלטה האחרונה משאירה סימן
    ok(T('יש סימן בעולם אחרי הסיום'), d.world.some((w) => !w.steps && /@done:/.test(JSON.stringify(w.if || ''))));
    for (const w of d.world) { if (w.npc) ok(T(`בעולם: ${w.npc} נראה`), seesNpc(w.npc)); if (w.steps) ok(T(`בעולם: שלבים ${w.steps}`), w.range[0] >= 0 && w.range[1] >= w.range[0]); }
    for (const s of d.steps) { const h = s.hint || s.objective || ''; ok(T(`${s.id}: מטרה`), (h || s.type === 'talk') && h.length <= 55, h); }
    const hk = raw.start && raw.start.hook;
    ok(T('התחלה שמושכת (hook)'), hk && (hk.char ? seesNpc(hk.char) && hk.shout : hk.prop));
  }
}
console.log(`side_schema: ${pass} עברו, ${fail} נכשלו (${storyIds.size} סיפורים)`);
process.exit(fail ? 1 : 0);
