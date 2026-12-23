# איך בונים מקום שנכנסים אליו — בלי לתקוע את המשחק

המדריך הזה למכונות 54 ו-55 ולכל מי שמוסיף תוכן לפנים. כתבה מכונה 46 (`r4-stall-doors`).
הדוגמה המלאה: `src/systems/city/mall/index.js`, הפונקציה `build`. המנגנון: `src/core/interior_loader.js`.

## איך זה עובד
המקום נבנה בגנרטור (`function* build(S)`), צעד אחרי צעד. אחרי כל `yield` המשחק מקבל את החוט בחזרה: ציור, קלט ושמע.

| מתי | מה רץ | כמה זמן בכל פעם |
|---|---|---|
| השחקן במרחק עד 260 מ' מהדלת | רק העבודות ב-Worker | לא נוגע בחוט הראשי |
| השחקן במרחק עד 110 מ' | גם העבודה בחוט הראשי | עד 8 מ"ש אחרי כל פריים |
| מסך המעבר פתוח | מה שעוד לא הסתיים | עד 26 מ"ש ואז נשימה |

ביציאה המקום נשאר בזיכרון (שני המקומות האחרונים), והכניסה הבאה רק מחזירה אותו לסצנה.

## ארבעה כללים
1. **גאומטריה גדולה ואפייה — ב-Worker.** הקוד שלה טהור: בלי `document`, בלי `canvas`, בלי `ctx`, בלי `Math.random`, ובלי פונקציות בתוצאה. ב-`build.js` של הקניון, של הטרמינל ושל הבית פשוט ממשיכים להוסיף קופסאות, כרגיל. עבודה חדשה רושמים בשורה אחת ב-`src/core/interior_jobs.js`. מה שהבנייה כותבת לתוך הפרמטרים שלה (למשל `s.counter = …` בתוך התוכנית) לא חוזר מה-Worker: מחזירים אותו בתוצאה.
2. **מה שחייב את החוט הראשי — בצעדים.** שמים `yield` אחרי כל 2–4 מ"ש של עבודה (שלט אחד, דמות אחת, רשת אחת). צעד אחד לא עובר 15 מ"ש.
3. **כל רשת, טקסטורה וחומר חדשים נכנסים ל-`group` לפני `S.warm(group, { layer })`.** מה שנוסף אחרי כן יעלה לכרטיס ויתקמפל בפריים הראשון, וזו בדיוק התקיעה.
   בנסיעה כל הטעינה ברקע עומדת (עבודות, בנייה, קומפילציה), וממשיכה כשהשחקן ברגל או עומד — שיידר אחד בכל שלושה פריימים.
   בדיקה: `node tests/perf/drive_by.mjs` — 0 קומפילציות ו-0 צעדי טעינה בנסיעה.
4. **אין מצב שנשאר מכניסה קודמת.** `build` רץ פעם אחת. מה שצריך להתאפס בכל כניסה (מיקום, דמויות, אור לפי השעה) נמצא ב-`enter`.

## דוגמה
```js
function* build(S) {
  const geo = S.job('terminal.geo', { L });   // מתחיל ב-Worker, לא מחכים
  geo.catch(() => {});
  yield S.CLOSE;                                  // מכאן: רק כשהשחקן קרוב
  const labels = yield* labelSteps();             // yield אחרי כל שלט
  yield 0.35;                                     // התקדמות לפס (0..1)
  const G = yield geo;                            // עכשיו מחכים לתוצאה
  // … מרכיבים את group …
  yield* S.warm(group, { layer: MALL_LAYER });    // מאגרים, אטלסים ותוכניות, אחד־אחד
  return V;                                       // מה ש-enter מקבל מ-LOAD.ensure()
}
const LOAD = createInteriorLoader(ctx, { id: 'mall', build, drop: dropAll, variant: () => quality });
// בכל צעד בחוץ: LOAD.approach(distance) · בכניסה: await LOAD.ensure({ onProgress }) · ביציאה: LOAD.release()
```

עוד כלים:
- `S.after(function* () {…})` — תוכן שלא חייב להיות מוכן בכניסה. הוא מצטרף ברקע אחריה.
- `cubeSteps` — מפת סביבה, פאה אחת בכל צעד.
- `LOAD.invalidate()` — הרמה השתנתה וצריך לבנות מחדש.

## דמויות
`peopleSteps(S, group, spots, opts)` ב-`terminal/people.js`. הרשתות נבנות ב-Worker, והדמויות משותפות לכל המקומות. 6 מוכנות בכניסה, והשאר מצטרפות אחריה רחוק מהעין. שינוי מראה עושים ב-`lookFor`; הוא חייב לתת אותה תוצאה בכל פעם.

## הדלת: נכנסים ויוצאים בהליכה
מי שעבר אחורה עם S וממשיך להחזיק עומד במקום עד שהוא עוזב את המקש (`ctx.input.hush('down')`, בתוך הדלת עצמה).

`src/core/walkdoor.js` (הבדיקה: `tests/core/walkdoor.mjs`). דלת בחוץ ודלת בפנים, כל אחת עם `step` בכל צעד:
```js
const dIn = walkDoor(ctx, { id: 'mall', name: 'הקניון', at: [doorX, doorZ], out: [nx, nz], halfW: 2, side: 'enter',
  open: () => (wanted() ? 'המשטרה מחפשת אותך' : true), preload: () => {}, go: () => enter() });
const dOut = walkDoor(ctx, { id: 'mall-exit', at: [0, 0.4], out: [0, -1], halfW: 2, side: 'exit', go: () => exit({ smooth: true }) });
// בחוץ: LOAD.approach(d); dIn.step(dt, { x: p.x, z: p.z, foot: mode === 'foot' });   בפנים: dOut.step(dt, walker.st);
```
- `at` הוא מקום שהשחקן באמת מגיע אליו: כ-0.4 מ' לפני הקיר שעוצר אותו.
- `D.amount` (0..1) מזיז את הכנפיים. `arrive(at, out, side)` נותן את נקודת העמידה אחרי המעבר.
- כשהמקום כבר בזיכרון (`LOAD.ready()`), `showOverlay` עם `quick: true` נותן מעבר של כ-0.3 שנ'. מחליפים מקום רק אחרי `await ov.shown`.

## בדיקה לפני דחיפה
```
npx vite build --minify false --outDir /tmp/dist-x
node tests/perf/doors.mjs --dist /tmp/dist-x --seg mall --approach 0 --log
```
זה מאט את המעבד פי 4. `--seg` יכול להיות mall, terminal, garage, home, house8 או skytower.
היעד: כניסה ראשונה עד 3 שנ', שנייה עד 1 שנ', ואף חסימה מעל 100 מ"ש. `--log` מראה איזה שלב ארוך ומה הצעד הכבד, ו-`--prof` מראה איזו פונקציה.

## המוסך והבתים
- **המוסך:** `stageN.js` מייצא `function* build(K, opt)`, עם `yield;` בין חלק לחלק. טוען נפרד לכל מקום (`garage:old`, `garage:compound`…). הרכבים, מיון הרשת ואפיית האור רצים ב-Worker (`growth/interior/level.js`), והמדפים, קירות הכלים ושולחנות העבודה נבנים כל אחד בצעד משלו (`defer` ב-`kit.js`).
- **פתח חדש במוסך:** שורה ב-`gates` ב-`growth/frames.js` (מקום לאורך החזית, חצי רוחב, עומק הקיר). הדלת בחוץ ובפנים נוצרת לבד.
- **הבתים:** `buildInterior` ו-`buildInterior8` רצים ב-Worker, ולכן הקוד שלהם טהור. כנף הדלת היא רשת נפרדת (`home/doorleaf.js`).
- **הטרמינל והמגדל:** `buildTerminalAll`, `buildFloorData` ו-`buildCabData` רצים ב-Worker (`terminal.geo`, `skytower.floor`, `skytower.cab`) ומחזירים נתונים בלבד. הטקסטורה של מפת האור נוצרת בחוט הראשי.
- **חומר משותף, מפת אור לכל מקום:** החומרים של `interior_surf` נשמרים בין כניסות. לכן מחברים אליהם את מפת האור מחדש בכל כניסה (`K.use()` במוסך, `mountInside` בבתים).
- הבדיקות של כל הדלתות: `node tests/inside2/walkin.mjs` ו-`node tests/home/walkdoors.mjs`. כניסה ברכב למוסך: `tests/inside2/drivein.mjs`. מדידה בשלב או ברמה גבוהים: `doors.mjs --stage 5 --home 8`, וקנייה והצצה: `--seg houseup`.
