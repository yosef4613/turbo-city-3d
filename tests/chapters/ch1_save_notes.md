# פרק 1 — שמירה, טעינה, רצף, שעות/מזג אוויר, ביצועים (r7-ch1, הסוכן של השמירה)

הבדיקות: `tests/chapters/ch1_save.mjs` (שמירה/טעינה/רצף/שעות/משחק רגיל), ‏`tests/chapters/ch1_perf.mjs` (אירועי המשימה),
‏`tests/chapters/ch1_save_lib.mjs` (עזרים משותפים). הבנייה: `/home/user/ch1-dist` (קפואה), לביצועים — בנייה בלי כיווץ.

```
TC3D_DIST=/home/user/ch1-dist node tests/chapters/ch1_save.mjs            # הכול (~40–60 דק' במחשב עמוס)
TC3D_DIST=/home/user/ch1-dist node tests/chapters/ch1_save.mjs --parts=seq,inplace
TC3D_DIST=/home/user/ch1-dist node tests/chapters/ch1_save.mjs --parts=fresh,time,real   # משתמש ב-/tmp/ch1/c/ch1_points.json מ-seq
npx vite build --minify false --outDir /tmp/ch1/c/dist-nomin --emptyOutDir
TC3D_DIST=/tmp/ch1/c/dist-nomin node tests/chapters/ch1_perf.mjs --runs 2
```

## איך נשמר מה (קריאת הקוד)
- `core.save(slot)` (src/core/save.js) — `{v, at, clock, systems}`; כל מערכת `save()`. ‏missions שומר done/flags/chapter, ‏
  `readyIn` (כמה שניות עברו מאז שהמשימה הבאה "מוכנה"), ‏`resume` (המשימה הפעילה → אינדקס השלב של נקודת הביקורת), ‏announced, side.
  **המשימה הפעילה עצמה לא נשמרת**: אחרי טעינה היא לא פעילה, והיא חוזרת להיות "זמינה" עם resume — G מחדש אותה משלב הביקורת
  (מתחילת השלב: מטען/טיימר/גרר מתחילים מחדש; עם resume אין המתנה — engine.js:390).
- player: מצב (ברגל/נוהג), מקום, כיוון, ‏vtype. ‏vehicles: רק הרכב שהשחקן נוהג בו (סוג, נזק, צבע, שדרוגים).
- השמירה האוטומטית: בסוף כל משימת סיפור (`api('core').save('auto')`, לא במצב test), כל 120 שנ' משחק (core/fallback.js), ‏
  בשינה בבית, ו"שמירה" בתפריט ההפסקה. ‏`core:saved {auto}` → מועתק גם למשבצת הפעילה (src/ui/opening/slots.js).
- במשחק הרגיל: `main.js` טוען את 'auto' בעלייה (לפני מסך הפתיחה), ו"המשך" טוען שוב את המשבצת האחרונה (טעינה כפולה, במקום).
- כדי לבדוק "דף חדש" במצב test (האחסון בזיכרון): הגוש נשלף מהאחסון (hasSave → JSON.parse) ומוזרק לדף חדש
  (save עם JSON.stringify שמחזיר אותו, ואז load) — `ch1_save_lib.mjs: blob()/inject()`.

## ממצאים

### [גבוה] טעינה באמצע שיחה פנים אל פנים — השיחה הישנה ממשיכה והשליטה נעולה
- שחזור: m02 → G במוסך (זאב מדבר, npc.converse) → טעינה של כל שמירה אחרת (טלפון "טען" / מסך הפתיחה "טען משחק").
  אחרי הטעינה: `npc.conversing()='zeev'`, ‏`player.controlEnabled()=false`, הכתוביות והמצלמה של השיחה ממשיכות; גם אחרי טעינה
  נוספת (end ואז m02_s2) — עדיין `zeev/false` עד שהשיחה הישנה נגמרת (~45 שנ').
- מערכת: missions · ‏`engine.js:1038` ‏load() — מבטל רק `comms.cancel(M.id)`, לא את `npcConv`/`npcOurs` ולא את `npc.converse`.
- תיקון: ב-load(): ‏`if (npcConv) { npcConv = null; const N = npcApi(); if (N) N.converse(null); }` וגם סילוק הדמויות של npcOurs
  (`N.despawn`), כמו שעושים בכישלון (engine.js, finish(false)).

### [גבוה] טעינה במקום של שמירה ישנה משאירה את הפתיחות (unlock) מהעתיד
- שחזור: לסיים את הפרק → לטעון שמירה מאמצע m01 (או לפני m02). ‏done/flags/כסף חוזרים, אבל
  `economy.unlocked` נשאר `[garage, garage_save, jobs:delivery, jobs:taxi, jobs:tow, phone_app, vehicle:tow_truck]` — ובהדרכה
  של m01 כבר מוצעות עבודות צד (סמנים `m:job:delivery/taxi/tow`, ‏available כולל job:*), הטלפון פתוח וכו'.
- מערכת: economy · ‏`src/systems/economy/index.js:590` — `for (const f of s.unlocked) unlockedSet.add(f)` בלי לנקות קודם
  (גם `jobs` מתמזג ולא מתאפס).
- תיקון: `unlockedSet.clear()` (ואיפוס jobs) לפני ההוספה. בדף חדש אין בעיה (מתחילים ריק) — רק "טען" באותו סשן.

### [בינוני] סוג הרכב לא חוזר בטעינה
- שחזור (דף חדש / "המשך"): שמירה באמצע m04 בגרר → דף חדש → טעינה: השחקן בטנדר המשפחתי (minivan) של תחילת המשחק, לא בגרר.
  במקום (טעינה בתוך המשחק): נשאר ברכב הנוכחי — שמירה מ-m01 (בטנדר של זאב) נטענת כשהשחקן בגרר → בגרר. הנזק/הצבע/השדרוגים
  נשמרים רק כשהסוג זהה.
- מערכת: player · ‏`src/systems/player/index.js:686` — רכב נוצר רק כשהמצב הנוכחי "ברגל"; בעלייה השחקן תמיד ב-'van' (index.js:492),
  אז `vtype` לא משנה כלום. ‏vehicles · ‏`src/systems/vehicles/index.js:1053` — הנזק רק לסוג זהה.
- תיקון: ב-player.load — אם `s.mode==='drive'` והסוג הנוכחי ≠ ‏`s.vtype`: ליצור `s.vtype` במקום השמור, להיכנס אליו, ולהעביר אליו את
  נזק/צבע/שדרוגים מ-vehicles (או: vehicles.load שומר "ממתין" ומחיל כשהשחקן נכנס לרכב מאותו סוג); את רכב העלייה (driver none,
  לא נגעו בו) — לסלק.
- המשימה עצמה לא נשברת: בחידוש נוצר רכב תפקיד חדש ליד נקודת הביקורת ("היכנס לגרר").

### [בינוני] אחרי טעינה של שמירה מאמצע m01/m02 — צריך לחזור לסמן ההתחלה כדי להמשיך
- שחזור: שמירה באמצע m01 שלב 3 (בדרך למוסך, ~1.3 ק"מ מהטרמינל) → טעינה: m01 לא פעילה, הסמן שלה בטרמינל; כדי לחדש
  צריך לנסוע חזרה לטרמינל וללחוץ G, ומשם m01 ממשיכה משלב 3 (נסיעה למוסך) — כל הדרך שוב. אותו דבר ב-m02 (הסמן במוסך).
  ב-m03–m05 (בלי `start.at`) — G עונה מכל מקום, בלי בעיה.
- מערכת: missions · ‏`engine.js:394` — `at: d.start.at` גם כשיש `resume[sid]`.
- תיקון: כשיש resume — הסמן בנקודת הביקורת (המטרה של השלב הקודם, `lastTarget(resume)`) או "G — המשך" בלי מקום (כמו שיחה),
  או חידוש אוטומטי מיד אחרי טעינה.

### [בינוני] start.time=morning קופץ אחורה באותו יום
- שחזור: ברצף (בוט מהיר) m05 התחילה ב-12:02 יום 1 → השעון קפץ ל-08:30 יום 1 (אחורה). ב-m01/m05 בערב/לילה — אותו דבר.
  בסיפור m05 היא "מחר בבוקר" (m04.15 "מחר בבוקר, שיר שלם", m05.02 "אתמול הם גררו").
- מערכת: missions · ‏`engine.js:209` ‏setTimeOfDay → `core.setTime(TOD[name])` — clock.set שומר את היום.
- תיקון: אם `TOD[name] <= clock.tod` → `setTime(TOD[name], day + 1)` (כמו home.sleep).

### [בינוני] שתי מערכות משבצות שלא רואות זו את זו
- הטלפון (אפליקציית "שמירה") שומר ל-`save1..save3` (`src/systems/ui/phone.js:27`), מסך הפתיחה ("טען משחק", "המשך") קורא
  `slot1..slot3` (`src/ui/opening/slots.js:4`). שמירה ידנית מהטלפון לא מופיעה במסך הפתיחה אחרי שסוגרים את הדפדפן.
- תיקון: KEEPS בטלפון → `slot1..slot3`, ולעדכן את המטא (slots.stamp) — או להשתמש ב-slots api.

### [נמוך / "לא ברמה"] "השמירה במוסך" (garage_save) לא עושה כלום
- m02 פותחת `garage_save` (הודעה "נפתח: השמירה במוסך"), אבל אין שום שמירה במוסך: השמירה תמיד זמינה מהתפריט ומהטלפון,
  ו-garage_save רק פותח 'garage' (economy/index.js:453). אין נקודת שמירה במוסך עצמו (home.saveHere — רק בבית).

### נוסף (מחוץ לתחום — לסוכן המראה)
- הניידת של "קול טורבו" היא sedan כתומה: ROLES.radio_van (`src/systems/missions/story.js:22`) מחפש radio_van/VH-MV-02/van —
  אין אף אחד מהם ב-vehicles.types() (יש minivan) → נופל ל-sedan. הצעה: להוסיף 'minivan' לרשימה.
- הטנדר של זאב: ROLES.pickup_old (story.js:9) בוחר 'pickup' — קיים גם 'oldpickup'.

## לא תקלה (בדקתי)
- כרטיס שיחת הטלפון נשאר פתוח כמה שניות אחרי סוף משימה בבדיקה המהירה — נסגר לפי שעון אמיתי (setTimeout), לא תקלה.
