// m30 בעיני שחקן חדש: אחרי הצוק עומדים מול המגדלור; כרטיס ההוראות לא מכסה את המפה כשהמירוץ רץ; ואחרי הכתוביות לוח המחוונים לא מופיע מעל צילום העיר.
// הקיצור: מתחילים ישר בשלב הנבדק. שימוש: node tests/missions/m30_walk.mjs --dist=<בנייה>
import { openGame } from './human/human.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const h = await openGame({ dist: opt('dist', process.env.TC3D_DIST || 'dist'), quiet: true, shots: opt('shots', null) }); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const step = (n) => h.ev((n) => window.__TC3D.stepOnly(n), n);
await h.ev(() => { const T = window.__TC3D, M = T.api('missions'); M._doneForTest(Array.from({ length: 29 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'))); T.setTime(21.5); T.api('player').teleport(1968, 1754, 0); M.start('m30', { force: true }); T.stepOnly(60); });
// 1. הכרטיס
{ let run = false, card = false;
  for (let k = 0; k < 160 && !run; k++) { const s = await h.status(); if (s.a && s.a.phase === 'run') { run = true; break; } if (s.a && s.a.need) await h.act(s, s.a, 0); else await h.step(30); } // בלי F: הוא סוגר את הכרטיס
  await h.ev(() => window.__H.hold('up')); for (let i = 0; i < 25 && !card; i++) { await h.real(0.2); card = await h.ev(() => !!document.querySelector('.mbrief.on')); } await h.ev(() => window.__H.release('up'));
  ok('המירוץ רץ — הכרטיס לא על המסך', run && !card, JSON.stringify({ run, card })); }
// 2. הצוק
await h.ev(() => { const M = window.__TC3D.api('missions'); M.advance(); window.__TC3D.stepOnly(30); });
for (let k = 0; k < 200; k++) { const a = (await h.status()).a; if (a && a.stepId === 'm30.s3') break; await h.tap('action'); await step(20); }
await h.real(2); await h.shot('cliff');
const f = await h.ev(() => { const T = window.__TC3D, p = T.api('player').position(), H = window.__H, a = T.api('missions').active(); return { step: a && a.stepId, off: Math.abs(H.wrap(Math.atan2(192 - p.x, -(2050 - p.z)) - H.camYaw())), t: a && a.target && a.target.label }; });
ok('אחרי הצוק — המצלמה אל המגדלור', f.step === 'm30.s3' && f.off < 0.7, JSON.stringify(f));
// 3. הידית, הכתוביות, והמעבר החוצה
for (let k = 0; k < 40; k++) { const s = await h.status(); if (!s.a || /דולק|טורבו סיטי/.test(s.a.objective)) break; await h.act(s, s.a, k); }
await h.ev(() => window.__TC3D.stepOnly(60 * 6));
for (let k = 0; k < 400 && !(await h.ev(() => !!document.querySelector('.tc-credits'))); k++) await h.ev(() => window.__TC3D.stepOnly(30));
ok('הכתוביות עולות', await h.ev(() => !!document.querySelector('.tc-credits')));
await h.real(1.5);
const q = await h.ev(async () => { const T = window.__TC3D; let leak = 0; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF', bubbles: true })); for (let i = 0; i < 200; i++) { T.stepOnly(1); const a = T.api('missions').active(); if (!a || a.id !== 'm30') return { leak, done: true }; if (!T.api('ui').isCine()) leak++; } return { leak, done: false }; });
ok('סוף הכתוביות: המשימה נגמרת, ולוח המחוונים לא קופץ לפניה', q.done && q.leak === 0, JSON.stringify(q));
const e = await h.ev(() => Object.entries(window.__TC3D.errors()).flatMap(([k, v]) => (v || []).map((x) => k + ': ' + x.error)));
ok('בלי שגיאות מערכת', !e.length && !h.errors.length, [...e, ...h.errors].slice(0, 3).join(' | '));
await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
