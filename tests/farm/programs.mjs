#!/usr/bin/env node
// החווה לא מקמפלת שיידרים באמצע המשחק: מספר התוכניות לפני ואחרי שמגיעים, עולים על הטרקטור, מחליפים כלי ונכנסים לחממה.
import { start, ok, arg } from './lib.mjs';
const S = await start({ query: `quality=${arg('q', 'low')}&tod=10` }), { page } = S;
const r = await page.evaluate(() => {
  const T = __TC3D, R = T.api('render').renderer(), n = () => R.info.programs.length, o = {}, V = T.api('vehicles'), names = () => new Set(R.info.programs.map((p) => p.cacheKey));
  const dr = (k = 3) => { for (let i = 0; i < k; i++) T.render(); };
  __F.A('player').teleport(1700, 330, 0); __F.st(5); dr(); o.near0 = n(); const a = names();
  // רכב רגיל קודם: החומרים של הרכבים עצמם
  __F.go(0, 20, Math.PI); __F.st(120); dr(4); o.farm = n();
  __F.go(-14, 54, -1.57); __F.st(30); dr(4); o.barn = n(); __F.go(70, 50, 1.57); __F.st(30); dr(4); o.gh = n(); __F.go(22, 25, 0); __F.st(30); dr(4); o.shop = n();
  __F.go(-49, 104, 1.57); T.api('farm').debugStage(4); __F.st(10); dr(4); o.crops = n();
  o.added = R.info.programs.filter((p) => !a.has(p.cacheKey)).map((p) => p.name + ' ' + String(p.cacheKey).slice(0, 90));
  return o;
});
console.log(JSON.stringify(r)); { const t = await page.evaluate(() => __TC3D.loadTimes()); const all = Object.values(t.sys).reduce((a, b) => a + b, 0); ok('החווה פחות מ-2.5% מזמן העלייה', t.sys.farm < all * 0.025, `${t.sys.farm} מתוך ${all} מ"ש`); }
ok('בלי תוכניות שיידר חדשות בחווה', r.crops === r.near0, `${r.near0} → ${r.crops}`);
await S.end();
