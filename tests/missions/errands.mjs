// סידורים באמצע משימה (m26), במקשים: קונים שדרוג בטלפון, ישנים שעתיים בבית, ושדרוג בלי כסף אומר למה ולא זורק שגיאה. המשימה נשארת.
// הקיצור: מתחילים ליד הבית. שימוש: node tests/missions/errands.mjs --dist=<בנייה> [--shots=תיקייה]
import { openGame } from './human/human.mjs';
import { buy, sleep } from './human/mess.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const h = await openGame({ dist: opt('dist', process.env.TC3D_DIST || 'dist'), quiet: true, shots: opt('shots', null), params: '&flow&nosave' }); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
await h.ev(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), E = T.api('economy'); T.step(20); if (M.active()) M.abort(); M._doneForTest(M.list().filter((m) => /^[gh]\d/.test(m.id) || (/^m\d/.test(m.id) && +m.id.slice(1) < 26)).map((m) => m.id)); T.setTime(12.5); E.add(9000, 'test'); if (E.unlock) E.unlock('garage'); if (P.vehicle()) P.exit(true); const q = T.api('city').nearestRoad(3373, 830, 200); P.teleport(q.x, q.z, 0); T.stepOnly(5); P.enter(T.api('vehicles').spawn('sedan', { x: q.x, z: q.z, heading: q.heading }, {}), true); M.start('m26', { force: true, cut: true }); T.stepOnly(90); });
ok('קונים שדרוג באמצע המשימה', await buy(h));
await h.ev(() => { const E = window.__TC3D.api('economy'); E.spend(E.money(), 'test'); }); const poor = await buy(h); ok('בלי כסף — לא נקנה, ובלי שגיאה', !poor && !h.errors.length, h.errors[0] || '');
const t0 = await h.ev(() => window.__TC3D.api('core').time().tod); ok('ישנים בבית ויוצאים', await sleep(h)); const t1 = await h.ev(() => window.__TC3D.api('core').time().tod); ok('עברו כשעתיים', t1 - t0 > 1.7 && t1 - t0 < 4.5, t0.toFixed(1) + ' → ' + t1.toFixed(1));
const a = (await h.status()).a; ok('המשימה עוד פעילה, עם הוראה', !!a && a.id === 'm26' && !!a.objective, a && a.objective);
await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
