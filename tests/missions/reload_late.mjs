// m26: נטענים אחרי שהאי ניצל — לא מניחים את השטר שוב; ואחרי שהשטר הונח — ממשיכים בתיק של אלון. וגם: הרמז עם מונה (m27, "2/4") מתעדכן.
// שימוש: node tests/missions/reload_late.mjs --dist=<בנייה>
import { openGame } from './human/human.mjs';
import { createGoals } from '../../src/systems/missions/goals.js';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
{ let obj = 'F — תפוס את הגלגל! · 1/4', said = ''; const G = createGoals({ info: () => ({ key: 'm27|2|roll|', step: { id: 'm27.s3' }, objective: obj, pos: { x: 0, z: 0 }, where: '' }), idle: () => false, say: (t) => { said = t; }, emit() {} });
  for (let i = 0; i < 400 && !said; i++) G.tick(1); const a = said; obj = 'F — תפוס את הגלגל! · 3/4'; G.tick(0.25); ok('הרמז מתעדכן עם המונה', /1\/4/.test(a) && /3\/4/.test(said), a + ' → ' + said); }
const h = await openGame({ dist: opt('dist', process.env.TC3D_DIST || 'dist'), quiet: true, params: '&flow&persist' });
const ph = async () => { const a = (await h.status()).a; return a && a.stepId === 'm26.s3' ? a.phase : a ? a.stepId : null; };
await h.ev(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'); T.step(20); if (M.active()) M.abort(); M._doneForTest(M.list().filter((m) => /^[gh]\d/.test(m.id) || (/^m\d/.test(m.id) && +m.id.slice(1) < 26)).map((m) => m.id)); T.setTime(12.5); if (P.vehicle()) P.exit(true); P.teleport(1864, 1684, 0); M.start('m26', { force: true, cut: true, from: 2 }); T.stepOnly(90); });
const until = async (want, max = 60) => { for (let k = 0; k < max && (await ph()) !== want; k++) { const s = await h.status(); if (!s.a) return; if (/^(talk|talk2)$/.test(s.a.phase)) { await h.tap('action'); await h.step(60); } else await h.act(s, s.a, k); } };
const again = async () => { await h.step(120); await h.ev(() => window.__TC3D.save('auto')); await h.reopen(); for (let k = 0; k < 20 && !(await h.status()).a; k++) await h.step(30); await h.step(120); return ph(); };
await until('file'); ok('השטר הונח', (await ph()) === 'file', await ph());
const r1 = await again(); ok('דף חדש — עדיין אחרי הנחת השטר', r1 === 'file', r1);
await until('out'); ok('האי ניצל', (await ph()) === 'out', await ph());
const r2 = await again(); ok('דף חדש — לא חוזרים לטקס', /^(out|leave|gideon)$/.test(r2 || ''), r2);
for (let k = 0; k < 40; k++) { const s = await h.status(); if (!s.a || s.a.id !== 'm26') break; await h.act(s, s.a, k); }
ok('המשימה נגמרת', await h.ev(() => window.__TC3D.api('missions').isDone('m26')));
const e = await h.ev(() => Object.entries(window.__TC3D.errors()).flatMap(([k, v]) => (v || []).map((x) => k + ': ' + x.error))); ok('בלי שגיאות', !e.length && !h.errors.length, [...e, ...h.errors].slice(0, 2).join(' | '));
await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
