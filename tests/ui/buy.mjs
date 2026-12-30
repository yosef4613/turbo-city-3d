#!/usr/bin/env node
// קנייה בלי טעויות וגילוי מקומות (r8-play): מספר בוחר ו-F קונה, שאלת אישור אחת מעל ₪5,000, מילות החיפוש, המקרא,
// הודעה אחת לכל מקום חדש, ופארק הטיילת: הנכס נספר, ובזמן מתקן אין הנחיות הליכה ואין "היית במים".
//   TC3D_DIST=<בנייה> node tests/ui/buy.mjs [--no-build]
import { launch, open } from './lib/menus_kit.mjs';
import { createNewPlaces, NEW_PLACES } from '../../src/systems/ui/newplaces.js';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' && i != null ? ' — ' + i : ''}`); };
const L = await launch(), G = await open(L, { q: '&newplaces=1' }), money = () => G.ev(() => window.__TC3D.api('economy').money()), shop = () => G.ev(() => window.__TC3D.state().ui.shop), last = () => G.ev(() => window.__got);
await G.ev(() => { const T = window.__TC3D; window.__got = null; T.on('ui:choice', (e) => { window.__got = e; }); T.api('player').exit(true); T.stepOnly(60); });
const ask = async (id, opts, o) => { await G.ev(([id, opts, o]) => { window.__got = null; window.__TC3D.api('ui').choice(id, 'מה לקנות?', opts, o); }, [id, opts, o]); for (let i = 0; i < 40 && o && !(await shop())?.items.length; i++) await G.step(2, 80); await G.step(2, 100); };

// ---------- מספר בוחר, F קונה ----------
const P = [{ id: 'a', label: 'פטיש · ₪40' }, { id: 'b', label: 'סולם · ₪90' }, { id: 'c', label: 'טרקטור · ₪9,000' }, { id: 'x', label: 'לסגור' }];
await ask('buy1', P, { shop: true }); await G.key('Digit2'); let s = await shop(); ok('מסך גדול: מספר רק בוחר', !(await last()) && s.cur === 'סולם', s && s.cur); ok('וכתוב על המסך ש-F מאשר', /בוחר, F מאשר/.test(await G.ev(() => document.querySelector('.tcui .choice footer').textContent)));
await G.key('KeyF'); ok('F קונה', (await last())?.choice === 'b');
await ask('buy2', P, { shop: true }); await G.key('Digit3'); await G.key('KeyF'); s = await shop(); ok('מעל ₪5,000: F ראשון רק שואל', !(await last()) && /בטוח/.test(s.buy), s.buy);
await G.key('KeyF'); ok('לחיצה כפולה מהירה לא מאשרת', !(await last()) || (await last()).choice === 'c'); // במחשב איטי עוברות 300 מ"ש
await ask('buy3', P, { shop: true }); await G.key('Digit3'); await G.key('KeyF'); await G.key('KeyE'); s = await shop(); ok('E מבטל את השאלה, והמסך נשאר', !!s && !/בטוח/.test(s.buy) && !(await last()), s && s.buy);
await G.key('KeyF'); await G.key('Digit1'); s = await shop(); ok('בחירה אחרת מבטלת את השאלה', !(await last()) && !/בטוח/.test(s.buy) && s.cur === 'פטיש', s.buy);
await G.key('Digit3'); await G.key('KeyF'); await G.wait(400); await G.key('KeyF'); ok('F שני קונה', (await last())?.choice === 'c');
await ask('missions:q', ['לעזור', 'לא עכשיו']); await G.key('Digit1'); ok('בלי מחירים מספר עונה מיד', (await last())?.index === 0);
await ask('lift', ['לובי', 'קומה 1', 'קומה 2', 'גג'], { shop: 'side' }); await G.key('Digit3'); ok('מעלית: מספר נוסע מיד', (await last())?.index === 2);

// ---------- החיפוש והמקרא ----------
await G.key('KeyM', 10); await G.wait(400);
for (const [q, re] of [['שעשועים', /פארק הטיילת/], ['גלגל', /פארק הטיילת/], ['צלילה', /צלילה/], ['ספארי', /ספארי/], ['כפר האגם', /כפר האגם/], ['אריות', /ספארי/], ['יער', /אגם|ראלי|כפר/], ['אקווריום', /אקווריום/]]) {
  await G.page.locator('.pl-q').fill(q); await G.wait(80); const n = await G.ev(() => (document.querySelector('.pl-row .pl-name') || {}).textContent || ''); ok(`חיפוש "${q}"`, re.test(n), n);
}
await G.page.locator('.pl-q').fill('שעשועים'); await G.wait(80); ok('"מקום אחד", ולא "1 מקומות"', (await G.ev(() => document.querySelector('.pl-n').textContent)) === 'מקום אחד');
ok('במקרא: פארק הטיילת וספארי', await G.ev(() => ['פארק הטיילת', 'ספארי'].every((t) => [...document.querySelectorAll('.legend .li')].some((e) => e.textContent === t))));
await G.page.locator('.pl-q').fill(''); await G.page.locator('.pl-x').click(); await G.step(6, 200); ok('המפה נסגרה', !(await G.ev(() => window.__TC3D.state().ui.open)));

// ---------- הודעה אחת לכל מקום ----------
{ // הלוגיקה עצמה, בלי דפדפן: 40 דקות משחק
  const got = []; let n = 0, free = true; const at = NEW_PLACES.map((q, i) => ({ id: q.id, x: 9000 + i * 1000, z: 0 })), N = createNewPlaces({ done: () => n, free: () => free, at: () => at, pos: () => ({ x: 0, z: 0 }), send: (t) => got.push(t) });
  for (let i = 0; i < 300; i++) N.tick(); ok('לפני הסיפור אין הודעות', !got.length); n = 9; free = false; for (let i = 0; i < 300; i++) N.tick(); ok('באמצע משימה — מחכים', !got.length); free = true;
  for (let i = 0; i < 200; i++) N.tick(); ok('הודעה אחת, ולא כולן יחד', got.length === 1, got[0]); const sv = N.save(); N.load(sv); for (let i = 0; i < 2400; i++) N.tick(); ok('לכל מקום הודעה אחת בלבד, גם אחרי טעינה', got.length === NEW_PLACES.length && new Set(got).size === got.length, got.length);
}

{ // ובמשחק עצמו: משימה אחת הושלמה ← הודעה בטלפון
  const m = await G.ev(() => { const T = window.__TC3D, A = T.api('missions'), was = A.list, n0 = T.state().ui.messages; T.api('player').teleport(1950, 1700, 0); A.list = () => [{ id: 'm01', status: 'done' }]; T.stepOnly(60 * 40); A.list = was; return [n0, T.state().ui.messages]; }); ok('הודעה אחת הגיעה לטלפון', m[1] === m[0] + 1, m.join(' ← '));
}
// ---------- פארק הטיילת ----------
await G.ev(() => { const T = window.__TC3D, K = T.api('city').funpark(); T.api('ui').closeChoice(); T.api('player').teleport(882, 1487, 0); T.stepOnly(30); K.manage.buyPark(); T.step(10); });
for (let i = 0; i < 12; i++) await G.ev(() => window.__TC3D.step(10)); const hud = await G.ev(() => document.querySelector('.tcui').textContent); ok('אחרי קניית הפארק הנכס נספר', /נכס אחד/.test(hud) && !/אין נכסים/.test(hud));
const ride = await G.ev(async () => {
  const T = window.__TC3D, K = T.api('city').funpark(), R = K.all.find((q) => q.id === 'coaster'), P = T.api('player'); P.teleport(R.at.x, R.at.z, 0, R.at.y); T.stepOnly(20); K.guest('coaster'); let water = 0, bar = '', n = 0;
  T.on('player:rescued', () => water++); for (let i = 0; i < 90 && !K.riding(); i++) T.stepOnly(60); const on = K.riding();
  for (; n < 60 && K.riding(); n++) { T.step(60); if (/היית במים/.test(document.querySelector('.tcui').textContent)) water++; if (n === 12) bar = [...document.querySelectorAll('.tcui .keycap')].filter((e) => { const r = e.getBoundingClientRect(); if (!r.width) return false; for (let q = e; q; q = q.parentElement) { const c = getComputedStyle(q); if (c.visibility === 'hidden' || c.opacity < 0.1) return false; } return true; }).map((e) => e.parentElement.textContent).join(' '), window.__pr = !!document.querySelector('.tcui .actprompt.on'); }
  return { on, water, bar, sec: n, prompt: window.__pr };
});
ok('עולים על סופת הים', ride.on, ride.sec + ' שנ\''); ok('מעל הים אין "היית במים"', !ride.water, ride.water); ok('בזמן הנסיעה אין הנחיות הליכה', /לסיים ולרדת/.test(ride.bar) && !/ריצה|כניסה לרכב/.test(ride.bar), ride.bar.slice(0, 120)); ok('וההנחיה הגדולה ירדה מהנוף', !ride.prompt);
ok('אין שגיאות', !G.errors.length, G.errors.slice(0, 3).join(' | '));
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
