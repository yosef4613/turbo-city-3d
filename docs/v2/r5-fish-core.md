# r5-fish-core — ליבת הדיג (מכונה 84)

## למכונות 85–87: מה יש ואיך משתמשים
הכול דרך `ctx.api('fishing')`. המערכת מוכנה אחרי ה-init שלה; אירוע `fishing:ready` (ובפעם הראשונה של `update` ה-api כבר מלא).

- **עמדות:** `spots()`, `nearest(x, z)` → עמדה + `dist`, `addSpot({id, x, z, dir, water: 'pond'|'shore'|'sea', zone: 'pier'|'rock'|'sand', depth, name})`, `removeSpot(id)`. ‏`dir` — הכיוון אל המים (0 = צפון, עם השעון). מוסיפים אחרי `fishing:ready`. מכונה 86: גם `level` — גובה פני המים של הבריכה.
- **ציוד:** `gear.own(id)`, `gear.give(id, n)`, `gear.equip(id)`, `gear.list()`, `gear.use(id)` (יחידה אחת של פיתיון), `gear.baitsFor(rod, water)`, `gear.item(id)`. המזהים והמחירים: `data/fishing/gear.json`. קנייה מכל חנות: `ctx.emit('fishing:bought', {item: 'שם המוצר'})`, או `gear.give(id)`. השמות — במפתח `shop`.
- **תפיסה:** `land({id, name, size, len, kg, value, keep}, {spot, water, rod, bait})` — צידנית / שחרור ומענק, שיאים, מונים ואירועים. גם `sea/*` קורא לזה. `lost(why)`.
- **מכירה ויומן:** `creel()`, `sell(rate, where)` → `{sum, count, fish: [{id, name, len, kg, price…}]}` (כולל התשלום ל-economy), `log()` → `{species: {id: {n, best}}, total, lost, released, sold, earned, granted, water: {pond, shore, sea}, best}`.
- **רישיונות:** `licence('FISH-A'|'FISH-OFF'|'BOAT-B')` → `'none'|'can'|'owned'`, `grantLicence(id)`, `licences()`, `trialLeft()`. בלי FISH-A: ‏5 תפיסות ניסיון.
- **ים (85):** `engine()` → `seaWeights / seaOdds / seaWaitSec / seaCatch / effDepth(cfg, env, rnd)`: ‏`cfg = {rod: 'SR-JIG', bait: 'sea-jig', weight: 'w150', depth, bottomMode}`, ‏`env = {hab, bottom, sea: {wind, wave, storm}, hour, moving}`. ‏`hold('sea')` לפני שדגים מהסירה (שהיבשה לא תיפתח), `hold(null)` בסוף. `fight.begin({species, kg, len, rod, from: {dist, cap, wave, storm, reef}})` → `f.step(dt, {reel, side})`, ‏`f.T` מתח, `f.dist`, `f.stam`, `f.side`, `f.done: 'landed'|'lost'`, `f.why`; ‏`lostText(why)`.
- **`load()`** → הבטחה למסך ולסצנה המשותפים (`hud()`, `scene()`).
- **דגמים (86):** `src/systems/fishing/models/index.js` הוא גרסה זמנית שלי. מחליפים את הקובץ כולו; הממשק, הראשית והצירים כתובים בראש הקובץ.

אירועים: כמו בחוזה, ועוד `fishing:ready`, `fishing:gear {id, count, equipped?}`. ב-`fishing:landed` יש גם `water`.

## שמות שהוחלפו (אותם מספרים)
`bait-shrimp` → `bait-silicone` "דמוי סיליקון" · `bait-shellfish` → `bait-paste` "בצק ריחני" · `bait-squid` → `bait-mackerel` "רצועות מקרל" · `sea-squid` → `sea-mackerel` "רצועות מקרל גדולות".
