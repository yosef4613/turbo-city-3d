#!/usr/bin/env node
// הדיג מהתחלה ועד הסוף, במקשים אמיתיים: הולכים בדלת לתוך חנות דיג, קונים חכה, פיתיון ורישיון, דגים במזח ובבריכה עם מה שקנינו,
// חוזרים לחנות ומוכרים. (הים: tests/fishing/sea.mjs trip.) קפיצות ממקום למקום — במקום הנסיעה בעיר.
// TC3D_DIST=<בנייה> node tests/fishing/flow.mjs
import { launch, open } from './kit.mjs';
const t0 = Date.now(), L = await launch(), g = await open(L), ev = (fn, a) => g.page.evaluate(fn, a); let fail = 0;
const ok = (n, c, i = '') => { console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); if (!c) fail++; };
const money = async () => (await g.full()).money;
const I = (f, ...a) => ev(([k, x]) => { const q = window.__TC3D.api('city').inside(); return typeof q[k] === 'function' ? q[k](...x) : null; }, [f, a]);
async function enterShop(brand) {
  const d = (await I('doors')).find((q) => q.brand === brand); if (!d) return null;
  await g.at(d.x + d.nx * 3, d.z + d.nz * 3, Math.atan2(-d.nx, d.nz)); await g.step(0.5, true);
  await g.down('KeyW'); for (let i = 0; i < 30 && !(await I('inside')); i++) { await g.step(0.2, true); await g.page.waitForTimeout(150); } await g.up('KeyW');
  for (let i = 0; i < 60 && !(await I('inside')); i++) { await g.step(0.1, true); await g.page.waitForTimeout(150); }
  await g.step(0.5, true); return d;
}
async function counter() { await ev(() => window.__TC3D.api('ui').closeChoice()); const a = (await I('actions'))[0]; await I('walkTo', a.x, a.z); await g.step(0.4, true); await g.press('KeyF'); await g.step(0.3, true); return I('menu'); }
// בוחרים במסך הקנייה לפי הטקסט: במקש המספר, ומהמוצר העשירי — בעכבר (לחיצה בוחרת, ועוד אחת קונה)
async function pick(re) { const m = await I('menu'), i = m ? m.options.findIndex((t) => re.test(t)) : -1; if (i < 0) return null; if (i < 9) { await g.press('Digit' + (i + 1)); } else await ev((n) => { const c = document.querySelector(`.tcui .sh-card[data-opt="${n}"]`); if (!c.classList.contains('focus')) c.click(); c.click(); }, i); await g.step(0.3, true); return m.options[i]; }
async function catchOne(tries = 5) { for (let i = 0; i < tries; i++) { await g.cast(0.8); const b = await g.until('bite', 25); if (b.phase !== 'bite') continue; await g.press('KeyF'); await g.fight(); const s = await g.until(['show', 'aim'], 6); if (s.phase === 'show') { await g.step(0.6); await g.press('KeyF'); await g.until('aim', 6); return s; } } return null; }
console.log('נטען', ((Date.now() - t0) / 1000).toFixed(0) + 's');
try {
  await ev(() => window.__TC3D.api('economy').add(2000, 'בדיקה'));
  const d = await enterShop('coastfishing'); ok('נכנסים בהליכה לחנות דיג החוף', !!d && (await I('inside')), d && `${Math.round(d.x)}, ${Math.round(d.z)}`);
  const m0 = await money(); await counter(); ok('קונים חכת מצוף', /רמה 2/.test((await pick(/רמה 2/)) || ''), '');
  await counter(); await pick(/תולעת ים/); await counter(); await pick(/תולעת ים/); await counter(); await pick(/תולעת ים/); await counter(); await pick(/רישיון/);
  let f = await g.full(); ok('הכסף ירד, והכול בציוד', m0 - f.money === 450 + 18 * 3 + 120 && f.rod === 'rod-l2' && f.own['bait-sea-worm'] === 12, `₪${m0 - f.money} ${JSON.stringify(f.own)}`);
  const m1 = f.money; await counter(); const again = await pick(/רמה 2/); ok('חכה שכבר קנינו: "בבעלותך", בלי תשלום נוסף', /בבעלותך/.test(again || '') && (await money()) === m1, again);
  await I('exit'); await g.step(1, true);
  await g.at(841.5, 1050); await g.ready(); await g.step(1); await g.press('KeyF'); await g.step(1); let s = await g.snap();
  ok('במזח: החכה והתולעת שקנינו ביד', s.phase === 'aim' && s.state.rod === 'rod-l2' && s.state.bait === 'bait-sea-worm', JSON.stringify(s.state)); const a = await catchOne(); ok('דג במזח', !!a, a && a.card); await g.press('KeyE'); await g.step(0.5);
  await g.at(1221, 1017, Math.PI / 2); await g.step(1.2); await g.press('KeyF'); await g.step(1); const b = await catchOne(); ok('דג בבריכה', !!b && (await g.full()).log.water.pond === 1, b && b.card); await g.press('KeyE'); await g.step(0.5);
  await ev(() => { const F = window.__TC3D.api('fishing'); if (!F.creel().length) { const E = F.engine(); F.land({ id: 'FS-SE-03', name: 'דניס', size: 1, len: 40, kg: 1, value: 58, keep: true }, { water: 'shore' }); void E; } }); // (שני הדגים היו של "תפוס ושחרר")
  await enterShop('coastfishing'); const val = await ev(() => window.__TC3D.api('fishing').quote(1)), m2 = await money(); await counter(); const sold = await pick(/למכור את הדגים/);
  f = await g.full(); ok('חוזרים לחנות ומוכרים במחיר מלא', !!sold && f.money - m2 === val && !f.creel.length, `${sold} → ₪${f.money - m2}`);
  ok('אין שגיאות', !g.errors.length, g.errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message.slice(0, 300)); }
await L.close(); console.log(`${fail ? `נכשלו: ${fail}` : 'הכול עבר.'} (${((Date.now() - t0) / 1000).toFixed(0)} שנ׳)`); process.exit(fail ? 1 : 0);
