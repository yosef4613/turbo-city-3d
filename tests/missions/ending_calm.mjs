// דברי הסיום של m30: הודעות, קניות ועליית דרגה מחכות לסוף הרדיו, ואז מופיעות. וגם G אחרי סוף הסיפור.
// שימוש: node tests/missions/ending_calm.mjs --dist=<בנייה>
import { openGame } from './human/human.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const h = await openGame({ dist: opt('dist', process.env.TC3D_DIST || 'dist'), quiet: true }); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const seen = () => h.ev(() => ({ toast: [...document.querySelectorAll('.toast')].some((e) => /בדיקת הודעה/.test(e.textContent)), rank: !!document.querySelector('.banner.rank.on') }));
await h.ev(() => {
  const T = window.__TC3D, A = T.api('audio'); window.__sp = true; const f = A.speaking; A.speaking = (...r) => window.__sp || f.apply(A, r);
  T.emit('story:flag', { name: 'story_complete', value: true }); T.api('ui').toast('בדיקת הודעה', { kind: 'ok' }); const E = T.api('economy'), c = E.career; E.career = () => { const q = c.call(E); return { ...q, rank: q.rank + 1, name: 'בדיקה' }; };
});
await h.real(7); const a = await seen(); // הדרגה נקראת כל 4 שנ'
 ok('בזמן הדיבור — אין הודעה ואין כרזת דרגה', !a.toast && !a.rank, JSON.stringify(a));
await h.ev(() => { window.__sp = false; });
const b = { toast: false, rank: false }; for (let i = 0; i < 40 && !(b.toast && b.rank); i++) { await h.real(1); const q = await seen(); b.toast ||= q.toast; b.rank ||= q.rank; }
ok('אחרי הדיבור — ההודעה וכרזת הדרגה מופיעות', b.toast && b.rank, JSON.stringify(b));
await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
