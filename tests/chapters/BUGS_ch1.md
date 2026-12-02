# תקלות — פרק 1 (m01–m05) · מכונה r7-ch1

- **בנייה:** main ‏810f673 (אחרי מיזוג r7-ux), נבנה ל-`/home/user/ch1-dist`. ‏Chromium headless + SwiftShader.
- **חומרה:** חוסם = אי אפשר להמשיך · גבוה = מפריע · בינוני · נמוך · לא ברמה.
- **מנה 1 (ביניים)** — ממצאי "גבוה" ראשונים. הדוח המלא יבוא בהמשך.

## גבוה

### CH1-01 שיחה פנים אל פנים ושיחת טלפון "נלחמות" על תור הקול — שורות נבלעות (בלי קול ובלי כתובית) ויוצאות מהסדר
- **שחזור:** ‏m01 → ‏G → השיחה של זאב (call, ‏m01.01–03) מתחילה → רצים אל הטנדר (~45 מ', ‏Shift) ומגיעים לפני שהשיחה נגמרה → השלב "דבר עם זאב" (scene, ‏npc.converse, ‏m01.04–07) מתחיל באמצע השיחה. בפועל נשמע `m01.01 m01.04 m01.05 m01.03 m01.08…` — **m01.02, ‏m01.06 ו-m01.07 לא מושמעות בכלל** (אין `audio:voice-start`), ושורת הטלפון m01.03 נשמעת באמצע השיחה פנים אל פנים. במשחק הרגיל זה קורה לכל שחקן שרץ אל הטנדר אחרי הסרט.
- **הסיבה:** שני מפיקים עצמאיים דוחפים לאותו תור ב-audio (שורה אחת בכל פעם), ולכל אחד שעון משלו **מרגע ההכנסה לתור, לא מרגע תחילת הקול**:
  - `src/systems/player/npc/converse.js:170,238` — ‏`cur.dur = lineDuration(line)`, ‏`if (cur.t >= cur.dur) next()` → ‏`stopVoice` על קול שעוד מחכה בתור.
  - `src/systems/missions/comms.js:58,130` — ‏`left = readTime*2+4` מרגע `begin`; כשנגמר → ‏`stopVoice`.
  - `src/systems/audio/voices.js:152–154` — ‏`stop(id)` על קול שעוד בתור → ‏`finish` → ‏`voice-end` בלי `voice-start`.
  - הכתובית של npc (`converse.js:182`) מוצגת מיד ב-next(), גם כשבפועל נשמעת שורה אחרת.
- **מערכת:** missions (‏engine.js ‏npcConverse ~254, ‏steps.js ‏talk ~65) · player/npc (‏converse.js) · audio (‏voices.js).
- **תיקון מוצע:** (1) ‏engine: לא להתחיל npc.converse או שלב talk כל עוד `comms.busy(M.id)` — לחכות לסוף השיחה הקודמת, או לבטל את שאר השורות שלה; (2) ‏converse.js: להתחיל את השעון של שורה רק ב-`audio:voice-start` של הקול שלה; (3) ‏comms: אותו דבר; (4) ‏voices.stop על קול שעוד לא התחיל — להוציא מהתור בלי `voice-end` (או עם `{dropped:true}`).
- **קשור:** החלון של שורה ב-converse הוא `max(1.8, 0.075·אורך+0.4)` שנ', וההקלטות של זאב איטיות יותר (6.5–9.5 תווים לשנייה). לכן 13 מתוך 15 השורות המוקלטות של m01.s2 ושל הפתיח של m02 נקטעות 0.7–4.3 שנ' לפני הסוף, גם בלי השיחה המתחרה.

### CH1-02 טעינה באמצע שיחה פנים אל פנים — השיחה הישנה ממשיכה והשליטה נעולה (~45 שנ')
- **שחזור:** ‏m02 → ‏G במוסך (זאב מדבר, ‏npc.converse) → טעינה של שמירה אחרת (טלפון "טען" / מסך הפתיחה "טען משחק"). אחרי הטעינה: `npc.conversing()='zeev'`, ‏`player.controlEnabled()=false`, הכתוביות והמצלמה של השיחה ממשיכות. גם אחרי טעינה נוספת — עדיין נעול, עד שהשיחה הישנה נגמרת.
- **מערכת:** missions · `src/systems/missions/engine.js:1040` (‏load) — מבטל רק `comms.cancel(M.id)`, לא את `npcConv`/`npcOurs` ולא את `npc.converse`.
- **תיקון מוצע:** ב-load(): `if (npcConv) { npcConv = null; const N = npcApi(); if (N) N.converse(null); }` וסילוק הדמויות של npcOurs (`N.despawn`), כמו בכישלון (`finish(false)`).

### CH1-03 טעינת שמירה ישנה באותו סשן משאירה את הפתיחות (unlock) "מהעתיד"
- **שחזור:** מסיימים את הפרק → טוענים שמירה מאמצע m01. ‏done, דגלים וכסף חוזרים, אבל `economy.unlocked` נשאר `[garage, garage_save, jobs:delivery, jobs:taxi, jobs:tow, phone_app, vehicle:tow_truck]`. כבר בהדרכה של m01 מוצעות עבודות צד (סמנים `m:job:delivery/taxi/tow`) והטלפון פתוח.
- **מערכת:** economy · `src/systems/economy/index.js:590` — `for (const f of s.unlocked) unlockedSet.add(f)` בלי לנקות קודם (גם `jobs` מתמזג ולא מתאפס).
- **תיקון מוצע:** `unlockedSet.clear()` ואיפוס jobs לפני ההוספה. בדף חדש אין בעיה — רק ב"טען" באותו סשן.
