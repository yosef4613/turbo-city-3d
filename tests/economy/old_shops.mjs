#!/usr/bin/env node
// שמירה ישנה אחרי סידור הרחובות (r9-shops): הרשתות קטנו, והבניינים של הסניפים החליפו מותג. מי שקנה סניף, כמה סניפים או רשת שלמה —
// לא מאבד הכנסה, ערך מכירה, קופה, רמה או עובד; ובעל כל הרשת נשאר בעל כל הרשת. שלושת המצבים נבדקים בכל אחת מהרשתות הישנות.
// בלי דפדפן: הכלכלה האמיתית (holdings.js) מול הדלתות של היום (shops.js) ושל גרסה 3.3 (fixtures/shops_3_3.json).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { ASSETS } from '../../src/systems/economy/assets.js';
import { createHoldings } from '../../src/systems/economy/holdings.js';
import { buildShopMap } from '../../src/systems/city/shops.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const cfg = J('data/economy/econ.json'), OLD = J('tests/economy/fixtures/shops_3_3.json').open, W = J('data/world/world.json'); for (const p of W.parts || []) W.buildings.push(...(J('data/world/' + p).data.buildings || []));
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const map = buildShopMap(W), NOW = [...map.values()].map((r) => ({ bid: r.bid, brand: r.brand, x: r.x, z: r.z, nx: 0, nz: 1, biz: r.biz }));
const THEN = Object.entries(OLD).flatMap(([brand, L]) => L.map((bid) => ({ bid, brand, x: 0, z: 0, nx: 0, nz: 1, biz: (ASSETS.find((a) => a.bid === bid && a.brand === brand) || {}).id })));
{ const has = new Set(W.buildings.map((b) => b.id)); for (const q of THEN) if (!has.has(q.bid)) NOW.push(q); } // הצפון (shared/north.js) נוסף רק במשחק, ולא השתנה
const MALL = ['cafe', 'icecream', 'antenna', 'flowers', 'books', 'sole', 'eyes', 'table', 'cellar', 'vine', 'haircut', 'fishing', 'dept', 'post', 'bay', 'shibolet', 'market', 'bakery', 'judaica', 'toys', 'bags', 'homeware', 'tools'];
function world(open) { let money = 1e9; const toasts = []; const call = (id, fn, ...a) => { if (id === 'city' && fn === 'inside') return { open: () => open }; if (id === 'city' && fn === 'mall') return { brands: () => MALL }; if (id === 'ui' && fn === 'toast') toasts.push(a[0]); return undefined; };
  const H = createHoldings({ ctx: { status: () => 'ok', emit() {} }, cfg, call, money: () => money, change: (n) => { money += n; }, lockReason: () => null, lockOf: () => null }); return { H, toasts, money: () => money, get: (id) => H.api.businesses().find((b) => b.id === id) }; }
const chains = ASSETS.filter((a) => a.group === 'biz' && a.src !== 'R9' && (OLD[a.brand] || []).length > 1 && a.bid != null && a.id !== 'fuel');
const CASES = [['סניף אחד, לא הראשי', (H, id, L) => H.api.buyBusiness(id, L[L.length - 1].bid)], ['חצי מהרשת', (H, id, L) => { for (const q of L.slice(0, Math.ceil(L.length / 2))) H.api.buyBusiness(id, q.bid); }], ['כל הרשת', (H, id) => H.api.buyBusiness(id, 'all')]];
for (const [name, buy] of CASES) {
  const lose = [], full = []; let moved = 0, extra = 0;
  for (const a of chains) {
    const A = world(THEN); A.H.ready(); buy(A.H, a.id, A.H.api.branches(a.id)); A.H.api.upgradeBusiness(a.id); A.H.api.hire(a.id, 'fast'); A.H.accrue(5);
    const was = A.get(a.id), save = JSON.parse(JSON.stringify(A.H.save())); delete save[a.id].x; delete save[a.id].n; // בגרסה הישנה אין x ו-n
    const B = world(NOW); B.H.load(save, 1); B.H.ready(); const now = B.get(a.id);
    if (now.income < was.income || now.sell < was.sell || now.till < was.till || now.level !== was.level || now.worker !== was.worker || !now.owned) lose.push(`${a.id} ${was.income}→${now.income}`);
    if (now.have + now.extra < was.have) lose.push(a.id + ' סניפים'); if (name === 'כל הרשת' && !now.full) full.push(a.id); if (was.have >= now.total && !now.full) full.push(a.id + '*');
    moved += B.toasts.length; extra += now.extra;
    // שומרים וטוענים שוב: שום דבר לא זז, והודעה לא חוזרת
    const C = world(NOW); C.H.load(JSON.parse(JSON.stringify(B.H.save())), 1); C.H.ready(); const again = C.get(a.id); if (again.income !== now.income || again.have !== now.have || again.extra !== now.extra || C.toasts.length) lose.push(a.id + ' בטעינה שנייה');
    // מכירה: הכול יחד, כולל הוותיקים
    const m = B.money(), s = now.sell, t = now.till; B.H.api.sellBusiness(a.id); if (B.money() - m !== s + t) lose.push(`${a.id} מכירה ${B.money() - m}≠${s + t}`);
  }
  ok(`${name}: שום הכנסה, ערך, קופה, רמה או עובד לא אבדו (${chains.length} רשתות)`, !lose.length, lose.join(', ') || `${extra} סניפים ותיקים ממשיכים להכניס, ${moved} הודעות`);
  ok(`${name}: בעל כל הרשת נשאר בעל כל הרשת`, !full.length, full.join(', '));
}
{ // רשת שגדלה בין גרסאות: בעל הכול מקבל גם את החדשים; מי שחסר לו סניף אחד — לא
  const a = ASSETS.find((q) => q.id === 'cafe'), few = NOW.filter((q) => q.brand !== 'cafe' || q.bid === a.bid || q.bid % 2), go = (skip) => { const A = world(few); A.H.ready(); A.H.api.buyBusiness('cafe', 'all'); if (skip) A.H.api.sellBusiness('cafe', A.H.api.branches('cafe').at(-1).bid); const n = A.get('cafe').have, B = world(NOW); B.H.load(JSON.parse(JSON.stringify(A.H.save())), 1); B.H.ready(); return [n, B.get('cafe')]; };
  const [n0, f0] = go(false), [n1, f1] = go(true); ok('רשת שגדלה: בעל הכול נשאר בעל הכול, ומי שחסר לו סניף לא מקבל מתנה', f0.full && f0.have > n0 && !f1.full && f1.have === n1, `${n0}→${f0.have}, ${n1}→${f1.have}`); }
{ const Z = world([]); Z.H.load({ cafe: { owned: true, br: [355, 1, 2], till: 5 } }, 1); Z.H.ready(); ok('העיר לא עלתה: לא נוגעים בסניפים', Z.H.save().cafe.br.length === 3); }
{ const N = world(NOW); N.H.ready(); const R9 = ASSETS.filter((a) => a.src === 'R9'), t = R9.map((a) => [a.id, N.H.api.branches(a.id)]); ok('כל עסק חדש נקנה: הסניף הראשי הוא דלת של המותג', R9.length >= 45 && t.every(([id, L]) => { const a = R9.find((q) => q.id === id), d = map.get(a.bid); return L.length >= 2 && d && d.brand === a.brand && new Set(L.map((q) => q.bid)).size === L.length; }), `${R9.length} עסקים, ${t.reduce((n, [, L]) => n + L.length, 0)} סניפים`);
  const d = N.H.api.branchDeal('falafel', 'all'); N.H.api.buyBusiness('falafel', 'all'); const f = N.get('falafel'); ok('קונים רשת חדשה שלמה: חוזרת תוך 54–81 דקות', f.full && [54, 68, 81].includes(Math.round(d.price / f.income)), `₪${d.price}, ₪${f.income} לשעה`); }
process.exit(bad ? 1 : 0);
