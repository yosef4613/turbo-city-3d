#!/usr/bin/env node
// (r5-story-drives) הדרגה הכללית עולה עם הסיפור, המוסך נספר בנכסים, ומשפט הכישלון מתאים למה שקרה. שימוש: node tests/missions/story_rank.mjs <dist>
import { open } from './probe_lib.mjs';
const h = await open(process.argv[2] || process.env.TC3D_DIST || 'dist'); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n} — ${i}`); };
const r = await h.ev(() => {
  const T = window.__TC3D, M = T.api('missions'), E = T.api('economy'), out = { r0: E.career(), a0: document.querySelector('.w-assets')?.textContent }, rank = {};
  const ids = []; for (let i = 1; i <= 30; i++) ids.push('m' + String(i).padStart(2, '0'));
  for (const id of ids) { if (M.active()) M.abort(); M.start(id, { force: true, cut: true }); T.step(2); M.complete(); T.step(2); if (+id.slice(1) % 5 === 0) rank[id] = E.career().name; }
  T.step(120); out.rank = rank; out.r1 = E.career(); out.a1 = document.querySelector('.w-assets')?.textContent;
  return out;
});
if (h.errors.length) console.log('קונסול:', h.errors.slice(0, 3).join(' | ')); await h.close();
// משפטי הכישלון — כל אחד במשחק חדש (אחרי 30 משימות ברצף תור השיחות מלא)
r.fails = {};
const f = await open(process.argv[2] || process.env.TC3D_DIST || 'dist');
for (const [id, from, code] of [['m21', 2, 'damage'], ['m21', 2, 'time'], ['m23', 0, 'time'], ['m28', 0, 'time']]) r.fails[id + ':' + code] = await f.ev(([id, from, code]) => {
  const T = window.__TC3D, M = T.api('missions'), U = T.api('ui'), f0 = U.subtitle, heard = [];
  if (M.active()) M.abort(); T.step(60 * 12); M.start(id, { force: true, cut: true, from }); T.step(60);
  U.subtitle = (w, t, ...z) => { if (t) heard.push(t); return f0.call(U, w, t, ...z); }; M.fail(code); for (let i = 0; i < 20; i++) T.step(30); U.subtitle = f0;
  T.step(60 * 10); return heard.join(' / ');
}, [id, from, code]);
await f.close();
ok('מתחילים כ"מתחיל", ובסוף הסיפור "אגדה"', r.r0.rank === 1 && r.r1.rank === 5, JSON.stringify(r.rank));
ok('המוסך בנכסים אחרי m02', /אין נכסים/.test(r.a0 || '') && !/אין נכסים/.test(r.a1 || ''), `${r.a0} → ${r.a1}`);
ok('m21 מטען: הגנרטור', /הגנרטור חטף/.test(r.fails['m21:damage']), r.fails['m21:damage']);
ok('m21 זמן: המים', /לא הספקנו/.test(r.fails['m21:time']), r.fails['m21:time']);
ok('m23 בכביש: הקרח', /הקרח/.test(r.fails['m23:time']), r.fails['m23:time']);
ok('m28 זמן: הגלגל שלם', /הגלגל שלם/.test(r.fails['m28:time']), r.fails['m28:time']);
process.exit(bad ? 1 : 0);
