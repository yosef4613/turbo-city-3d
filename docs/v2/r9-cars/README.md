# r9-cars — עיצוב מחדש של הרכבים (מכונה 166)

הבקשה: "תעבור על כל התמונות ... ותן ציון לכל דבר כמה הוא נראה טוב ומי שנראה גרוע יצטרך לקבל עיצוב מחדש לדגם הזה".

**מה השתנה:** 62 מ-101 כלי הרכב קיבלו צורה חדשה. 39 נשארו זהים בדיוק, ובהם כל מי שסומן "לא נוגעים".

## למה הם נראו אותו רכב
מכסה מנוע בקו ישר, גג שטוח עם פינות, דופן בלי כתף, חרטום מרובע במבט מלמעלה, שמשה שטוחה, ו"רגליים" של הקשתות שתלויות מתחת לפח.

## מה בנוי עכשיו
- `src/systems/vehicles/specs_body.js`: 14 משפחות גוף, משפחות של חזית ושל אחור, וטבלה שאומרת לכל דגם מה משולב בו. כאן משנים מראה.
- `src/systems/vehicles/trim_face.js`: גריל, פתחי פגוש, פנס בפגוש, מראות ואחור.
- `body.js` (הפרמטר `nu`): עקומת מכסה, קשת גג, שמשות קמורות, כתף, מותן, ומצח גג לוואנים.
- כבאיות: קבינת משאית במקום חזית של ואן, פגוש לבן, שלט "כבאות והצלה" והבזקים בגריל.
- מובילים: על המשטח עומדים דגמים אמיתיים מהמשחק (עירונית, משפחתית, קרוסאובר).

המזהים, השמות, המחירים, המידות להתנגשות, הגלגלים, המשקל והנהיגה לא השתנו.

## ציונים אחרי (בעין של המכונה, מתוך 10; מי שמתחת ל-7 היה חוזר לתיקון)
| ציון | דגמים |
|---|---|
| 8.5 | muscle, firetruck, pumper, ambulance, turbo_ambulance |
| 8 | sedan, taxi, police, suv, crossover, minisuv, coupesuv, luxsuv, grandmpv, jogger, luxury, exec, gt, sportsedan, cargovan, longvan, servicevan, turbo_van, offpickup, comet, carrier, carrier_turbo |
| 7.5 | wagon, allroad, liftback, sedan3, compact, hothatch, midsuv, offroader, policesuv, minivan, mpv, taximpv, evsuv, citivan, delivan, turbo_bus, wedge, superv12, superv8, midengine, hyperev, sport, pickup, workpickup, maint, minipickup, turbo_taxi, turbo_pickup, limo |
| 7 | polo, ev, evhatch, hatch, rearsport |

## תמונות
1–6: לפני ואחרי, כל הדגמים באותו צבע ומאותה זווית · 7: אותו רחוב במשחק, ביום ובלילה, ב-low · 8: פנסים בלילה · 9: דלתות פתוחות.

## לבדוק שוב
- `node tests/vehicles/look/geo_same.mjs <מאגר הבסיס>`: אילו דגמים השתנו, שהמידות והנהיגה לא זזו, ושאין יותר משולשים מקודם באף רמה.
- `node tests/vehicles/look/cars_sheet.mjs --m sedan,suv --v f,r,s`: לוח תמונות מהיר, בלי בנייה.
- אם משנים צורה: להריץ `node tools/bake_parked.mjs` (הצלליות של החונות).

## פתוח
- fps לא נמדד על כרטיס אמיתי. ברחוב הבדיקה ב-low: ‏136 קריאות ציור ו-400 אלף משולשים, מול 137 ו-408 אלף קודם.
- הפתוחים (cabrio, roadster, superspider), הגררים ו-boxamb לא היו ברשימה ולא שונו.
