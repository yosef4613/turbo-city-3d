# סבב 4 — חלוקת המכונות (נפתח 23.12)

בסיס: `int-206` (= main, ‏v2.0.4). המתאם ממזג. קוראים קודם את `docs/BRIEF_V2_COMMON.md`, ובמיוחד סעיף 6.

"הקבצים שלי" = רק המכונה הזאת משנה אותם באופן חופשי. צריך לשנות קובץ של מכונה אחרת — שינוי קטן ומוקף, או מבקשים ממנה ב-send_message (המזהים בטבלה למטה).

| מס' | ענף | תחום | הקבצים שלי |
|---|---|---|---|
| 42 | r4-audio-cuts | קטיעות בשמע: מנוע השמע, ההקשר, המאגר, ההד, הקטעים, הפענוח | src/systems/audio: index.js (הקשר, pump), radio.js, lib/*, cars.js, ambience.js, planes.js |
| 43 | r4-audio-flow | מי קוטע את מי: דיבור, שדרן, רדיו, יוטיוב, שידור חי, שיחות, משימות | src/systems/audio: voices.js, stream.js, seq.js, host.js, shows.js, talks.js, flash.js, kolturbo.js, choir*.js |
| 44 | r4-stall-drive | תקיעות בנסיעה: בנייה ושחרור של חלקי העיר, השדה, אריחי הקרקע | core/idle.js, core/loop.js, city/index.js, city/geo.js, city/pull.js, world/terrain_*, traffic/airport/ground |
| 45 | r4-stall-gc | תקיעות מזיכרון ומשיידרים: הקצאות, השתקפות המים, צללים, חימום שיידרים | render/* (שלד ומעברים), world/water_basic.js, peds/sim.js, vehicles/physics.js |
| 46 | r4-stall-doors | כניסות לפנים (קניון, טרמינל, מוסך, בית, מגדל) — מהר ובלי קיפאון | ui/warp.js, הטעינה של כל פנים, core/interior_* |
| 47 | r4-blackbox | "קופסה שחורה" במשחק: רושמת כל תקיעה וקטיעת שמע וסיבתה, ודוח בלחיצה | src/core/blackbox*, tests/perf/*, data/perf |
| 48 | r4-gfx-buildings | בניינים, חזיתות, גגות, קו הרקיע | city/buildings.js, city/landmarks.js, city/materials.js |
| 49 | r4-gfx-streets | כבישים, מדרכות, חזיתות חנויות, שלטים, ריהוט רחוב | city/roads.js, shops.js, signs.js, props.js, brands/*, lamps.js |
| 50 | r4-gfx-light | אור, שמיים, לילה, מזג אוויר, מים, צבע התמונה | render: sky/light/weather/post/water |
| 51 | r4-gfx-nature | קרקע, דשא, עצים, גבעות, חוף, פארקים | world/vegetation.js, trees.js, ground_material.js, areas3d.js, city/areas.js |
| 52 | r4-gfx-vehicles | מראה כל כלי הרכב: מכוניות, אופנועים, משאיות, אוניות, מטוסים, רכבת | vehicles (מודלים וחומרים), traffic (מראה בלבד), city/rail.js (מראה הקרון) |
| 53 | r4-gfx-people | יוסף, דמויות הסיפור, הולכי רגל: פנים, ידיים, בגדים, תנועה | player (מודל ואנימציה), player/npc/*, peds (מראה) |
| 54 | r4-gfx-inside1 | פנים: הקניון, החנויות והעסקים | city/mall/* והעסקים |
| 55 | r4-gfx-inside2 | פנים: הטרמינל, מגדל הרקיע, המוסך, הבית | airport terminal, city/skytower/*, growth/*, home/* |
| 56 | r4-synagogue | בית הכנסת הגדול (בסגנון בית הכנסת של בעלז) — חוץ ופנים | src/systems/city/synagogue/* |
| 57 | r4-island | אי בצורת דקל עם מגדלור, וגשר תלוי אדום מעל המפרץ | src/systems/city/island/* |
| 58 | r4-bridges | גשר מיתרים עם הרכבת, וגשר מגדלים שנפתח לאוניות בנמל | city/bridges.js, city/rail.js (מסלול), src/systems/city/bigbridges/* |
| 59 | r4-fortress | מבצר על ההר עם הרכבל, ומגדל שעון בכיכר | src/systems/city/fortress/*, clocktower/*, city/cablecar |
| 60 | r4-review-story | ביקורת כמו שחקן: כל 30 המשימות (הממצאים עוברים ל-65–68), ותיקון של העבודות, משימות הצד ומשימות הצמיחה | missions/jobs/*, side.js, data/jobs, data/story/side.json, missions_growth.json |
| 61 | r4-review-world | ביקורת: תנועה, משטרה, רכבים (נהיגה), ממשק, מוסך, שמירה, ותיקון | traffic (התנהגות), police, vehicles (נהיגה), ui/*, economy |
| 62 | r4-inside-kit | ערכת חדרים משותפת לכל המבנים + פנים: בית החולים, מטה המשטרה, תחנת הכיבוי | src/systems/city/rooms/kit*, rooms/hospital*, police*, fire* |
| 63 | r4-inside-civic | פנים: קול טורבו, העירייה, הארכיון, מוזיאון המדע, היכל התערוכות | src/systems/city/rooms/radio*, cityhall*, archive*, museum*, expo* |
| 64 | r4-inside-towers | פנים: מלון המפרש, מגדלי התאומים, מגה־מוטורס, המגדלור, השוק, תחנות הדלק, הנמל והמרינה | src/systems/city/rooms/hotel*, twins*, mega*, lighthouse*, market*, fuel*, port* |
| 65 | r4-ch12 | פרקים 1–2 (משימות 1–10): אמיתי וזורם | data/story/missions_ch1.json, missions_ch2.json, src/systems/missions/actions/ch1*, ch2* |
| 66 | r4-ch34 | פרקים 3–4 (משימות 11–20): אמיתי וזורם | data/story/missions_ch3.json, missions_ch4.json, actions/ch3*, ch4* |
| 67 | r4-ch56 | פרקים 5–6 (משימות 21–30): אמיתי וזורם | data/story/missions_ch5.json, missions_ch6.json, actions/ch5*, ch6* |
| 68 | r4-story-flow | מנוע הסיפור: מעברים, סרטונים, מצלמה, שיחות, משחק של הדמויות, והקלטת כל השורות החדשות | src/systems/missions: engine.js, steps.js, comms.js, brief.js, story.js, driver.js; data/voices |
| 69 | r4-crit-story | ביקורת בלבד: הסיפור, הדיאלוגים, הקצב והכיף של 30 המשימות | docs/v2/reviews/story* |
| 70 | r4-crit-speed | ביקורת בלבד: מהירות, תקיעות, טעינות וזיכרון, בכל המשחק | docs/v2/reviews/speed*, tests/review/speed* |
| 71 | r4-crit-look | ביקורת בלבד: איכות המראה, בחוץ ובפנים | docs/v2/reviews/look*, tests/review/look* |
| 72 | r4-crit-sound | ביקורת בלבד: קולות, רדיו, אפקטים, עוצמות וקטיעות | docs/v2/reviews/sound*, tests/review/sound* |
| 73 | r4-crit-player | ביקורת בלבד: שחקן חדש מההתחלה, השעות הראשונות, ובסוף אישור לכל גרסה לפני פרסום | docs/v2/reviews/player* |

## תוספת של הבעלים (23.12, אחר כך)
"יש גם את כל מבנים החדשים הקימים שצריך שיהיה להם פנים, ואת הפרקים במשחק שהכל יהיה אמיתי ויזרום כמו שצריך, זה עדיין ממש לא שם. אני נוסע ולא יהיה זמין עד הערב או מחר בבוקר, אז הכל חייב לזרום לבד. יש המון מכסה."
- לכן נוספו מכונות 62–68. הבעלים לא זמין: לא עוצרים בשביל שאלה. מחליטים, רושמים בדוח, וממשיכים.
- פנים של מבנים: ערכת החדרים של מכונה 62 היא הבסיס גם ל-54, 63, 64. לא בונים ערכה שנייה.

## איך עובדת הביקורת (60, 61, 69–73)
הבעלים: "אני רוצה המון ביקורת על הסיפור, המהירות, האיכות וכו׳."
1. המבקר משחק כמו שחקן, במקשים, ומודד. הוא לא מאמין לדוחות של המכונות האחרות, ובודק בעצמו.
2. כל ממצא: ציון 1–10, איפה, צילום או מספר, איך לשחזר, מה צריך להיות במקום. חומרה: חוסם / מפריע / לא ברמה.
3. הממצא נשלח ב-send_message למכונה שהקובץ שלה (הודעה אחת מרוכזת, לא הודעה לכל ממצא), ונרשם ב-docs/v2/reviews/. המכונה שקיבלה מתקנת לפי חומרה.
4. המבקר מתקן בעצמו דבר קטן שאין לו מכונה, או שהמכונה שלו כבר סיימה.
5. סבבים: סבב ראשון על v2.0.4 (הבסיס), ואחר כך סבב בכל פעם ש-int-206 מתקדם עם מיזוגים. בכל סבב: מה תוקן באמת, מה חזר, מה הציון עכשיו.
6. היעד: אף תחום מתחת ל-8, ואפס ממצאים חוסמים לפני פרסום.

## קרקע למקומות החדשים (56–59)
כל מכונה בוחרת מקום פנוי ב-data/world לפי המפה (`tools/mapview`), בלי לדרוס כבישים, משימות ונקודות קיימות, ורושמת אותו כאן בדחיפה הראשונה כדי שהאחרות לא יבחרו אותו:
- 56: באזור המרכז / מגורים, ליד כביש, עם רחבה.
- 57: בים, מול הטיילת. הגשר האדום מחבר את האי או חוצה את המפרץ.
  **תפוס (57):** אי הדקל — עיגול ברדיוס 350 מ' סביב (335, 1270), x ‏19–665, z ‏910–1615. הגשר האדום — קו ישר מצומת 339 בחוף הצפוני (525, 367) אל בסיס הגזע (396, 980), רוחב 45 מ', מרווח שיט 15.5 מ' (כולל המסבך), מגדלים 84 מ' מעל הסיפון. הכול מתווסף בקוד (`src/shared/palm.js`, ‏addPalm) בלי לשנות את world.json; מזהי הצמתים והקשתות נוספים בסוף הרשימה.
- 58: על תוואי הרכבת הקיים; הגשר הנפתח בכניסה לנמל.
- 59: על ההר שהרכבל מגיע אליו; מגדל השעון בכיכר העיר.
  - **נתפס (59, r4-fortress):** מגדל השעון — כיכר העיר, מרכז (1935.5, 1741), ריבוע 11×11 מ' (הרבע הדרומי־מערבי; המזרקה והנקודה city_square פנויות). מבצר הצוק — הרכס מצפון־מזרח לתחנה העליונה של הרכבל: מרכז (3530, 372), בערך x 3430–3625, ‏z 270–500 (כולל שביל הנחש). הקרקע (terrain.js) לא השתנתה.
כל מקום חדש נטען רק כשמתקרבים אליו (קובץ נפרד בבנייה), ורחוק ממנו — גרסה פשוטה אחת בקריאת ציור אחת או שתיים.

## מזהי המכונות
לפנייה בין מכונות: send_message (claude-code-remote) עם המזהה המלא.

| מס' | session_id |
|---|---|
| 42 | session_01LQv4znvsuvqaJrqahzS4HC |
| 43 | session_01LQv4znKia9M5kW4AYtmgHr |
| 44 | session_01LQv4zo2gA9CU6yqhR55jb9 |
| 45 | session_01LQv4zpftaHySuyG6wg1GHR |
| 46 | session_01LQv4zqYsfszTwPdPgfjvSX |
| 47 | session_01LQv4zotcGhDnSpp7pgjddK |
| 48 | session_01LQv4zqji2dGteap8YGSQe8 |
| 49 | session_01LQv4zoBD8Ka4HgAdDHHTKw |
| 50 | session_01LQv4zpvxgMfd6gvGiEArB8 |
| 51 | session_01LQv4zrbbf1txKy6otvm7LS |
| 52 | session_01LQv4zoRUN4AV3F33sQGWTw |
| 53 | session_01LQv4zqRRhaeoEmDUVgKLyp |
| 54 | session_01LQv4zpW5iHq4fTSZ4qVuij |
| 55 | session_01LQv4zq2FBK9DhoovvcgGiR |
| 56 | session_01LQv4zpLR35UMBfLRg3CtUm |
| 57 | session_01LQv4zrqse3zPAXQaxxhhfe |
| 58 | session_01LQv4zqjcaPy1Gs8JFsZkxD |
| 59 | session_01LQv4znSqSpTta4njffU42D |
| 60 | session_01LQv4zpmnXXujeZ9AQ5dXw2 |
| 61 | session_01LQv4zrfJ9cB11h3WbSeyDj |
| 62 | session_01LQv4zrbetA3gndMJxACL5i |
| 63 | session_01LQv4zrpDgVGybaYyfA4ezA |
| 64 | session_01LQv4zqN1KA19R42aeUytno |
| 65 | session_01LQv4zpX7UbBAr5ArT3VxTq |
| 66 | session_01LQv4zoHGkxVfJG9ZCsdKAb |
| 67 | session_01LQv4zoWdRWAUBRLUW6EReB |
| 68 | session_01LQv4zoiiT3rpDbQhEcbh3b |
| 69 | session_01LQv4zofPXEhjmaYwmzigH9 |
| 70 | session_01LQv4zoE5m7V5MBsGo78p2Z |
| 71 | session_01LQv4zqpSns9FPyUuGEndZf |
| 72 | session_01LQv4znBg88HTRnYE7FgGgo |
| 73 | session_01LQv4zqCZnuAN6xiHzjGa4B |

70–73 ממתינות לתור: יש תקרה למספר הצ'אטים שרצים יחד. המתאם מפעיל אותן כשמתפנה מקום.

## תוספת 23.12 (07:35): דלתות, מלון המפרש והסיפור המושלם
- **דלתות בהליכה:** הכלל המלא ב-`docs/BRIEF_V2_COMMON.md` סעיף 6. 46 בונה את `src/core/walkdoor.js`; 55 מעבירה אליו את הטרמינל, המוסך, הבית והמגדל; 54 את הקניון והעסקים; 56, 59, 62, 63, 64 בונות ישר איתו. 60 ו-65–67 מסירות "F להיכנס" מהמשימות. 61 מעדכנת טיפים ומסך מקשים.
- **מלון המפרש:** כולו אצל 64, גם מבחוץ. `safe('sail', …)` יוצא מ-`skytower/extras.js` לקובץ של 64. הגשר (z≈1700–1704, x 807–905), האי (רדיוס 30 סביב 778,1700) והמבנה.
- **כל השטחים שנראים הליכים:** 61 סורקת גשרים, מזחים, רציפים ואיים בכל העולם ומתקנת כל מקום שנופלים בו.
- **הסיפור הראשי מושלם:** "שכל הסיפור הראשי של המשחק יהיה מושלם". משימה שקיבלה מ-69 פחות מ-8 חוזרת למכונה שלה, ושוב לביקורת, עד שהיא 8 ומעלה.
- **הסבב הבא:** `docs/v2/WAVE5.md`.

## תוספת 23.12 (07:50): המוסך והבית חובה בסיפור
| מי | מה |
|---|---|
| 60 | המשימות עצמן: g2–g5 של המוסך (להעלות לרמת הסיפור הראשי), ושלוש משימות בית חדשות ‏h1–h3 |
| 68 | הסדר: המשימות נכנסות לרצף הראשי בגבולות הפרקים, מימון בלי טחינה, שמירות ישנות לא נחסמות. ההקלטות של כל השורות החדשות |
| 65–67 | המעברים בסוף הפרקים מובילים אל שלב המוסך ואל משימות הבית |
| 55 | הפנים של 5 שלבי המוסך ו-8 רמות הבית מוכנים לאנשים ולאירועים של המשימות |
| 69 | ציון 8 ומעלה גם להן |
הסדר: g2 אחרי m10, ‏g3 אחרי m15, ‏g4 אחרי m20, ‏g5 אחרי m30 (סיום). הבית: h1 בפרק 1–2 (הבית הראשון, שינה ושמירה, השדרוג הראשון), h2 בפרק 4 (אירוח הצוות בבית גדול יותר), h3 בפרק 6 (המנחת בבית). שורה מוקלטת בכל עליית רמה, חוץ ופנים.
**הצי של טורבו = ההצלחה שרואים.** הבעלים (23.12): "צריך שצמיחת המוסך תהיה חובה בחלק מהסיפור, וזה גדול ויהיה להם הרבה משאיות עם הלוגו וכו'. זו ההצלחה של השחקן." 52: משאיות, גררים, טנדרים ואוטובוסון בצבעי טורבו עם הלוגו. 55: `growth/fleet.js`, הרבה יותר כלי צי בכל שלב, נוסעים ברחובות, חונים במוסך ויוצאים לעבודות. בתוך תקציב הביצועים: כלי הצי מחליפים רכבי תנועה רגילים ולא נוספים עליהם.

| 81 | r4-fast2x | פי 2 מהיר ב-high על מחשב חלש, בלי לרדת במראה. session_01LQv4zpegeKxCXWHpsyGiQh. **ראשונה בתור כשמתפנה מקום**, לפני 70, 72, 71, 73 |
|---|---|---|

**המגדלור** (הבעלים: "התאורה במגדל כבוי עד שזה מתוקן בסיפור", "יש היום אלומה מסתובבת"): שוחזר ותוקן ב-int-206. הסיבה: העטיפות של `lm.frame` (טרמינל, שדה תעופה, קניון, מגדל הרקיע, מותגים) השמיטו את הפרמטר `lit`, וברירת המחדל הייתה "דולק". מי שעוטף `lm.frame` מעביר `...rest`. הבדיקה: `tests/city/lighthouse.mjs`. 64: גם הפנים חשוך עד m30.
