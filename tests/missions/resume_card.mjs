// טוענים באמצע משימה: ממשיכים מיד, בלי כרטיס שמכסה את המפה; J עדיין פותח אותו. במשימה חדשה הכרטיס מופיע. ודמות בלי שם לא מוצגת כמזהה (m21_t1).
// שימוש: node tests/missions/resume_card.mjs --dist=<בנייה>
import { openGame } from './human/human.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const h = await openGame({ dist: opt('dist', process.env.TC3D_DIST || 'dist'), quiet: true, params: '&flow&persist' }); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const card = () => h.ev(() => !!document.querySelector('.mbrief.on'));
const seen = async (sec) => { for (let i = 0; i < sec * 5; i++) { await h.real(0.2); if (await card()) return true; } return false; };
await h.ev(() => { const T = window.__TC3D, M = T.api('missions'); T.step(20); if (M.active()) M.abort(); M._doneForTest(Array.from({ length: 20 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'))); T.stepOnly(30); if (!M.active() || M.active().id !== 'm21') M.start('m21', { force: true, cut: true }); });
ok('משימה חדשה — הכרטיס מופיע', await seen(12));
await h.ev(() => { window.__TC3D.api('missions').advance(); window.__TC3D.stepOnly(60); window.__TC3D.save('auto'); });
await h.reopen();
for (let k = 0; k < 20 && !(await h.status()).a; k++) await h.step(30);
const a = (await h.status()).a; ok('אחרי טעינה המשימה ממשיכה', !!a && a.id === 'm21' && a.stepId !== 'm21.s1', JSON.stringify(a && a.stepId));
ok('אחרי טעינה — בלי כרטיס', !(await seen(6)));
await h.tap('KeyJ'); ok('J פותח אותו', await seen(2));
const n = await h.ev(() => { const M = window.__TC3D.api('missions'); return M.charName ? M.charName('m21_t1') : null; });
if (n !== null) ok('דמות בלי שם', !/[a-z]/i.test(n), n);
await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
