#!/usr/bin/env node
// הנחיה של דלת לא נתקעת: עומדים בפתח נעול (כוכב), קופצים 500 מ' (מעצר, בית חולים, נסיעה מהירה, תחילת משימה) — אין הנחיה, והדלת התאפסה.
// דלת אחת מכל סוג (כל מי שמשתמש ב-core/walkdoor.js). שימוש: node tests/city/door_prompt.mjs [תיקיית בנייה] [--all]
import { open } from '../missions/probe_lib.mjs'; import { slot } from '../missions/human/human.mjs'; await slot();
const dist = process.argv.slice(2).find((a) => !a.startsWith('--')) || process.env.TC3D_DIST || 'dist', ALLD = process.argv.includes('--all');
const h = await open(dist, '&q=low&nomenu&tod=11', { width: 320, height: 180 }); let pass = 0, fail = 0;
const ids = await h.ev((ALLD) => { const T = window.__TC3D, P = T.api('player'); P.exit(true); T.api('traffic').setDensity(0); T.simOnly(60); const seen = new Set();
  return T.doorsAll().filter((d) => d.side === 'enter').filter((d) => { const k = /^rooms:lobby_/.test(d.id) ? 'lobby' : /^rooms:/.test(d.id) ? 'rooms:' + (ALLD ? d.id : /police/.test(d.id) ? 'police' : '') : /^shop-/.test(d.id) ? 'shop' : ALLD ? d.id : d.id.replace(/[-_:]?\d+.*$/, ''); if (seen.has(k)) return false; seen.add(k); return true; }).map((d) => d.id); }, ALLD);
for (const id of ids) for (const how of ['star', 'open']) {
  const r = await h.ev(async ([id, how]) => {
    const T = window.__TC3D, P = T.api('player'), d = T.doorsAll().find((q) => q.id === id && q.side === 'enter'), txt = () => [...document.querySelectorAll('.tcui .actprompt.on')].map((e) => e.textContent).join(' | ');
    if (!d) return { none: true }; T.api('police').clear('test'); if (how === 'star') T.api('police').setWanted ? T.api('police').setWanted(1) : T.api('police').addHeat?.(100, 'test');
    P.teleport(d.x + d.nx * 1.8, d.z + d.nz * 1.8, Math.atan2(-d.nx, d.nz)); T.simOnly(20); T.step(2); const at = txt(), am = d.amount;
    const c = [[500, 0], [-500, 0], [0, 500], [0, -500]].map(([x, z]) => [d.x + x, d.z + z]).find(([x, z]) => !T.api('world').isWater(x, z) && !T.doorsAll().some((q) => Math.hypot(q.x - x, q.z - z) < 12)) || [d.x + 500, d.z + 260];
    P.teleport(c[0], c[1], 0); T.simOnly(40); T.step(2); const q = P.position(); return { at, am, after: txt(), amount: d.amount, wanted: T.api('police').wanted(), far: Math.round(Math.hypot(q.x - d.x, q.z - d.z)) };
  }, [id, how]);
  if (r.none) { console.log('· ' + id + ' — נעלמה'); continue; }
  const name = d => (d || '').slice(0, 60), good = r.far > 300 && r.amount === 0 && !(r.at && r.after === r.at); good ? pass++ : fail++;
  console.log(`${good ? '✓' : '✗'} ${id} · ${how === 'star' ? 'כוכב' : 'פתוחה'} — לפני: "${name(r.at)}" (${(+r.am).toFixed(1)}) · אחרי: "${name(r.after)}" (${r.amount}) · ${r.far} מ'`);
}
console.log(fail ? `נכשלו ${fail} מתוך ${pass + fail}` : `הכול עבר (${pass})`); await h.close?.(); process.exit(fail ? 1 : 0);
