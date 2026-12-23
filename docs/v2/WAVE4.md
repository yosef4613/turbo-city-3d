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
| 60 | r4-review-story | ביקורת: כל 30 המשימות וכל העבודות, כמו שחקן, ותיקון | missions/*, data/story, data/jobs |
| 61 | r4-review-world | ביקורת: תנועה, משטרה, רכבים (נהיגה), ממשק, מוסך, שמירה, ותיקון | traffic (התנהגות), police, vehicles (נהיגה), ui/*, economy |

## קרקע למקומות החדשים (56–59)
כל מכונה בוחרת מקום פנוי ב-data/world לפי המפה (`tools/mapview`), בלי לדרוס כבישים, משימות ונקודות קיימות, ורושמת אותו כאן בדחיפה הראשונה כדי שהאחרות לא יבחרו אותו:
- 56: באזור המרכז / מגורים, ליד כביש, עם רחבה.
- 57: בים, מול הטיילת. הגשר האדום מחבר את האי או חוצה את המפרץ.
  **תפוס (57):** אי הדקל — עיגול ברדיוס 350 מ' סביב (335, 1270), x ‏19–665, z ‏910–1615. הגשר האדום — קו ישר מצומת 339 בחוף הצפוני (525, 367) אל בסיס הגזע (396, 980), רוחב 45 מ', מרווח שיט 18.8 מ' (בלי המסבך), מגדלים 84 מ' מעל הסיפון. הכול מתווסף בקוד (`src/shared/palm.js`, ‏addPalm) בלי לשנות את world.json; מזהי הצמתים והקשתות נוספים בסוף הרשימה.
- 58: על תוואי הרכבת הקיים; הגשר הנפתח בכניסה לנמל.
- 59: על ההר שהרכבל מגיע אליו; מגדל השעון בכיכר העיר.
כל מקום חדש נטען רק כשמתקרבים אליו (קובץ נפרד בבנייה), ורחוק ממנו — גרסה פשוטה אחת בקריאת ציור אחת או שתיים.

## מזהי המכונות
(המתאם ממלא אחרי הפתיחה)
