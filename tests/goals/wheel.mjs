#!/usr/bin/env node
// ההישג של הגלגל (איחוד 3.3): הפארק (r8-park) משדר ושומר, ומערכת ההישגים (r8-goals) נותנת "על ראש העיר" פעם אחת.
//   TC3D_DIST=<בנייה> node tests/goals/wheel.mjs
import { launch, open } from '../ui/lib/menus_kit.mjs';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch(), G = await open(L, { q: '&goals', size: { width: 400, height: 240 } });
const R = await G.ev(() => {
  const T = window.__TC3D, K = T.api('city').funpark(), E = T.api('economy'), got = () => T.api('goals').list().filter((q) => q.id === 'wheel-top' && q.on).length;
  T.step(240); const before = got(), m0 = E.money(); T.emit('funpark:peak', {}); T.step(300); const after = got(), m1 = E.money(); T.emit('funpark:peak', {}); T.step(300);
  return { before, after, pay: m1 - m0, again: E.money() - m1, peak: K.save().peak };
});
ok('לפני העלייה אין הישג', R.before === 0); ok('בראש הגלגל: ההישג נפתח', R.after === 1); ok('₪100, פעם אחת בלבד', R.pay === 100 && R.again === 0, `${R.pay}, ${R.again}`); ok('הפארק שומר את זה', R.peak === true);
process.exit(bad ? 1 : 0);
