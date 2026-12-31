// שמירה ישנה → הגרסה המאוחדת: טוענים כל שמירה אמיתית מ-tests/save/fixtures, שומרים שוב, ומשווים שדה-שדה. שום שדה לא נעלם ושום ערך של התקדמות לא משתנה.
// TC3D_DIST=<בנייה> node tests/int/oldsave.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { start } from '../air/lib.mjs';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../save/fixtures');
const S = await start(), { page, errors } = await S.open('?test&persist&budget&nomenu&quality=low&rq=low&tod=12&seed=7', { width: 640, height: 360 });
let bad = 0, n = 0; const ok = (t, c, x = '') => { n++; if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + t + (x ? ' — ' + x : '')); };
// שדות שמשתנים מעצמם בכל שמירה: שעון, מיקום מדויק, מונים של זמן
const MOVING = /(^|\.)(t|time|savedAt|at|tod|day|x|y|z|heading|speed|kmh|playtime|playTime|rng|seed|clock|pos|v|ver|version|app|build|sinceNews|readyIn)(\.|$)/;
// שמות שהוחלפו בכוונה בגרסאות קודמות, ורשימות שנגזרות מנתון אחר (הרכבים שחונים עכשיו ליד הבית ← economy.cars, שנבדק כאן)
// מונים שמתקדמים צעד אחד בטעינה (גם כש-3.3 טוענת את השמירה של עצמה)
const COUNT = /^(traffic\.fire\.next|life\.ev\.gap|life\.road\.played|npc\.companion\.want)$/;
const DERIVED = /^(economy\.biz\.cinema$|home\.house8\.cars|npc\.companion\.mode)/;
const cmp = (a, b, p, out) => { if (a == null || DERIVED.test(p) || (b !== undefined && COUNT.test(p))) return; if (b === undefined) { out.lost.push(p); return; } if (typeof a === 'object') { if (typeof b !== 'object' || b === null) { out.lost.push(p); return; } if (Array.isArray(a) && b.length < a.length) out.lost.push(`${p} (${a.length}→${b.length})`); for (const k of Object.keys(a)) cmp(a[k], b[k], p ? p + '.' + k : k, out); return; } if (a !== b && !MOVING.test(p)) out.changed.push(`${p}: ${JSON.stringify(a)}→${JSON.stringify(b)}`); };
await page.waitForFunction(() => window.__TC3D && window.__TC3D.statuses && window.__TC3D.api('economy'), null, { timeout: 90000 });
for (const f of fs.readdirSync(DIR).sort()) {
  const x = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  const r = await page.evaluate((raw) => { const T = window.__TC3D; localStorage['tc3d.save.old'] = raw; const r = T.load('old'); T.engine.loop.step(90, false); T.save('new'); return { r, now: localStorage['tc3d.save.new'], st: Object.entries(T.statuses()).filter(([, s]) => s === 'fallback' || s === 'failed'), air: T.api('air')?.owned?.()?.length || 0, boats: T.api('boats')?.owned?.()?.length || 0 }; }, x.raw);
  const out = { lost: [], changed: [] }; cmp(JSON.parse(x.raw).systems, JSON.parse(r.now || '{}').systems || {}, '', out);
  ok(`${f}: נטענת, אף מערכת לא נפלה`, r.r && !r.st.length, JSON.stringify(r.st)); ok(`${f}: שום שדה לא אבד`, !out.lost.length, out.lost.slice(0, 12).join(' · ')); ok(`${f}: שום ערך לא השתנה`, !out.changed.length, out.changed.slice(0, 12).join(' · '));
  ok(`${f}: בלי כלי טיס וסירות מהאוויר (שמירה חדשה למערכות החדשות)`, r.air === 0 && r.boats === 0, `${r.air}/${r.boats}`);
}
ok('בלי שגיאות', !errors.length, errors.slice(0, 2).join(' | ')); await S.close(); console.log(bad ? `${n - bad}/${n} עברו` : 'הכול עבר'); process.exit(bad ? 1 : 0);
