# לפתח חלק משלך במשחק

הענף הזה (`my-part`) שייך לבעלים. הצ'אטים שבונים את המשחק לא דוחפים אליו, לא מוחקים אותו ולא דורסים אותו.
הדף המעוצב עם אותן הוראות: אצל הבעלים.

## מה כבר מוכן כאן
חלק קטן שעובד ונבדק, בשם "החלק שלי". מחליפים את התוכן שלו במה שרוצים:

| קובץ | מה הוא עושה |
|---|---|
| `data/extra/items.json` | הטקסטים, שם החלק, ואיפה עומד המסך. עורכים בלי לגעת בקוד |
| `src/systems/extra/index.js` | הלב: מקשיב למה שקורה במשחק, מוסיף שורות, שומר אותן |
| `src/systems/extra/screen.js` | המסך שעומד בעיר, ליד המוסך של טורבו. ציור ב-Canvas |
| `src/systems/extra/app.js` | האפליקציה בטלפון (P) |
| `src/systems/extra/fallback.js` | גיבוי: אם החלק נכשל, המשחק ממשיך בלעדיו |
| `tests/extra/extra.mjs` | בדיקה אוטומטית עם שני צילומים |

החיבור למשחק הוא חמש שורות: `src/core/registry.js`, ‏`src/core/contracts.js`, ‏`src/systems/ui/apps/index.js`, ‏`src/systems/ui/phone.js`, ‏`src/systems/ui/index.js`.

## להריץ במחשב
צריך Node.js 22 ומעלה, ו-Git.

```bash
git clone --depth 1 -b my-part https://github.com/yosef4613/turbo-city-3d.git
cd turbo-city-3d
npm ci
npm run dev
```
פותחים בדפדפן את http://localhost:5173. כל שמירה של קובץ מרעננת את המשחק.

## איפה נמצא מה
| מה | איפה |
|---|---|
| החדשות ברדיו (מבזקים) | `src/systems/audio/flash.js`, ‏`data/radio/flash.json`, השורות של השדרן: `data/radio/mordechai.json` |
| מהדורת "חדשות טורבו" אחרי כל פרק | `data/radio/shows.json`, ‏`src/systems/audio/shows.js` |
| החדשות והרדיו בטלפון | `src/systems/ui/apps/radio.js` |
| אפליקציות הטלפון | `src/systems/ui/apps/`, הרשימה: `src/systems/ui/phone.js` ‏(`APPS`) |
| שלטים בעיר | `src/systems/city/signs.js`, ‏`src/systems/city/brands/` |
| מותגים וסמלים שמצוירים בקוד | `src/systems/city/brands.js`, הנתונים: `quarry/` |
| המקומות בעיר ושמותיהם | `data/world/world.json` ‏(`poi`) |
| משימות וסיפור | `data/story/`, ‏`src/systems/missions/` |
| מה כל מערכת יודעת לעשות | `PLAN.md` סעיף 12, ‏`src/core/contracts.js` |

## להתחבר למשחק
בתוך `init(ctx)`:
```js
ctx.on('mission:completed', (e) => add('כותרת', 'שורה'));   // משהו קרה במשחק
ctx.api('ui').toast('הודעה קצרה', { kind: 'info' });         // הודעה על המסך
ctx.api('economy').money();                                   // כמה כסף יש לשחקן
ctx.api('world').poi('garage_turbo');                         // מקום בעיר
ctx.api('render').add(group);                                 // חפץ תלת־ממדי בעיר
```
אירועים שימושיים: `mission:completed`, ‏`job:completed`, ‏`race:*`, ‏`money:changed`, ‏`business:bought`, ‏`weather:changed`, ‏`clock:hour`, ‏`story:chapter`. הרשימה המלאה: `PLAN.md` סעיף 12.13.

## כללים שבלעדיהם זה נשבר
- בלי קובצי תמונה. הכול מצויר בקוד (Canvas או three.js).
- קובץ אחד עד 1.3 מ"ב, וציון הסינון של כל הקבצים עד 20 (`npm run check` בודק).
- לא לצייר מחדש בכל פריים, רק כשמשהו השתנה.
- לא להוסיף מנורות ולא להפעיל צללים בזמן משחק: זה עוצר את המשחק לשניות במחשב חלש.
- אקראי בסימולציה: `ctx.rng('שם')`, לא `Math.random`.

## לבדוק
```bash
npm run build
npm run check
npx playwright install chromium
node tests/extra/extra.mjs
npm run smoke
```

## לשמור ולהעלות
```bash
git add -A
git commit -m "מה עשיתי"
git push
```
לקבל את העדכונים האחרונים של המשחק לתוך הענף:
```bash
git fetch --unshallow origin main
git merge origin/main
```
(בפעם השנייה ואילך: `git fetch origin main`.)

## לראות באתר
האתר מציג את מה שבענף `main`. כדי לראות את הגרסה שלך בכתובת נפרדת, בלי לגעת במשחק שבתיקייה `play/`, מעתיקים את הבנייה לתיקייה `my/`:
```bash
npm run build
git fetch origin main
git worktree add ../site origin/main
cp -r dist ../site/my
cd ../site
git add my && git commit -m "גרסת ניסיון" && git push origin HEAD:main
```
אחרי כמה דקות: https://yosef4613.github.io/turbo-city-3d/my/

כדי שהחלק יהיה בכל הגרסאות הבאות של המשחק עצמו, ממזגים את `my-part` לענף שממנו בונים את הגרסאות (`int-24`), ומריצים את הבדיקות.
