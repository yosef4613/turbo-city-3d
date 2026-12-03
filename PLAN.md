# טורבו סיטי 3D — התכנון והחוזים (PLAN.md)

> חלק א׳ (סעיפים 1–11) — העתק מדויק של TURBO3D_PLAN.md (נעול, מאושר ע"י הבעלים). חלק ב׳ (סעיפים 12–16) — החוזים הטכניים של שלב 0.

## חלק א׳ — התכנון (מתוך TURBO3D_PLAN.md)

**העיקרון:** בונים רק מה שהשחקן רואה ומרגיש. מה שלקח מאות שעות במשחק הקודם ולא נראה כמעט (האוטובוסים עם הלוחות, שדה התעופה עם כל השירותים) — יוצא או הופך לתפאורה פשוטה.
**המטרה:** משחק מקצועי ויפה, שנבנה בימים — לא בחודשים.

---

## 1. החזון
משחק נהיגה בתלת־ממד כמו GTA: מצלמה מאחורי הרכב, יוצאים מהרכב והדמות נראית, עיר חוף יפה עם מפרץ, נהר, גבעות ואי. עלילה חדשה לגמרי — "צוות טורבו וסוד המגדלור" (TURBO3D_STORY.md), עם יוסף יהודה כדמות הראשית. עיצוב ברמה גבוהה — "ריאליזם מסוגנן": צורות נקיות ותאורה ואווירה מצוינות.

---

## 2. מה נשאר, מה מוקטן ומה יוצא
| נושא | במשחק הקודם | בגרסה החדשה |
|---|---|---|
| **אוטובוסים** | 6 קווים, לוחות זמנים, מסוף, מפרצים, חניון לילה, סדר דלק ושטיפה | **אוטובוסים כחלק מהתנועה**: נוסעים בלולאה ועוצרים בתחנות. בלי לוחות, בלי מסוף, בלי לילה. אפשר לעלות ולנהוג |
| **שדה התעופה** | טרמינל, מסועים, מזוודות, רכבי שירות, נתיבי בדיקה, מטען | **תפאורה**: מסלול, טרמינל, מגדל, מטוסים חונים, ומטוסים שממריאים ונוחתים במסלול קבוע. בלי שירותי קרקע |
| **רכבות** | מסילות, מסוטים, איתותים, רציפים | **קו אחד בלולאה** עם רכבת שנוסעת ועוצרת בתחנות. בלי איתותים |
| **נמל** | נתיבי בדיקה, משאיות, מחסנים | **תפאורה חיה**: עגורנים זזים, אוניות נכנסות ויוצאות במסלול קבוע |
| **שירותי חירום** | שליחה אמיתית לכל אירוע בעיר | **אירועים ליד השחקן בלבד**: שריפה ← כבאית מגיעה (תסריט קצר) |
| **תנועה** | מנוע מורכב עם עשרות תיקונים | **פשוט ואמין**: רכבים בנתיבים, רמזורים, כיכרות. רכבים רחוקים — לא מחושבים |
| **אנשים ברחוב** | הולכי רגל | **לא בגרסה 1** (חוסך הרבה). נהגים מאחורי חלונות כהים |
| **גודל העיר** | ~1×1 ק"מ צפוף | **כ-4×4 ק"מ**, פתוח |
| **רכבים** | 58 דגמים | **12 דגמים מעולים** (מהמידות האמיתיות) + אוטובוס, משאית, ניידת, אמבולנס, כבאית, מונית |
| **סירות** | 23 סוגים | **3**: סירת מנוע, יאכטה, סירת דייגים |
| **כלי טיס** | 14 סוגים | **מטוסים כתפאורה** (2–3 סוגים, עם העטיפות של המעצב). **מסוק ומטוס להטסה — גרסה 2** |
| **עסקים** | 23 + דירות | **10 עסקים** שמכניסים כסף |
| **קריירות** | 13 | **5 עבודות**: מונית, משלוחים, אמבולנס, גרר, מירוצים |
| **חווה** | 11 גידולים | **גרסה 2** |
| **ספורט** | 2 ליגות, משחקים חיים | **אצטדיון כתפאורה** + תוצאות ברדיו. ליגות מלאות — גרסה 2 |
| **עונות** | 4 עונות | **גרסה 2**. נשאר: יום ולילה, גשם, ערפל |
| **רדיו** | — | **3 תחנות** (המוזיקה נוצרת בקוד, זול ונראה) |
| **משטרה** | קנסות בלבד | **מרדף עד 5 כוכבים** (כיף ונראה) |
| **פעילויות** | — | **מירוצים, קפיצות פעלולים, פריטים לאיסוף, חפצים שנשברים** (זול וכיף) |

---

## 3. מה מעתיקים בקלות מהמשחק הקודם
| מה | למה זה קל |
|---|---|
| **המותגים** (62 + 24) — לוגואים, שלטים, עטיפות אוטובוסים | קוד ציור עצמאי ← שלטים ועטיפות בתלת־ממד |
| **עטיפות המטוסים** (30) + **צורת המטוס** | כבר תלת־ממד בקוד הקודם, ויש מפה מוכנה של המעצב |
| **המידות של הרכבים** | טבלאות במטרים ← בונים מהן את הרכבים |
| **ספריית הצלילים** (מנוע עם הילוכים, 45+ צלילים) | קוד עצמאי, עובד כמו שהוא |
| **המלחין התזמורתי** | ← המוזיקה של הרדיו |
| **יום ולילה, מזג אוויר** | חוקים ומספרים, בלי ציור |
| **מספרי הכלכלה** (עסקים, שדרוגים, משכורות) | טבלאות |
| **עיצוב הטלפון והממשק** (צבעים, אייקונים, גופנים) | CSS ו-HTML |
| **מסך הטעינה ולוגו הפתיחה** | עצמאיים |
| **16 הקבוצות והסמלים** | לאצטדיון ולרדיו |

**לא מעתיקים:** המפה (עיר חדשה), הסיפור (סיפור חדש), התנועה, האוטובוסים ושדה התעופה (בנויים בדו־ממד עם מאות תיקונים).

---

## 4. העיר — כ-4×4 ק"מ
- **מפרץ** במערב עם **טיילת** ושדרת דקלים · **נהר** באמצע עם 3 גשרים (אחד תלוי ומואר) · **גבעות** עם דרך מפותלת ותצפית · **אי** עם מגדלור וגשר ארוך.
- **7 רובעים:** מרכז העסקים (מגדלים, כיכר) · העיר העתיקה (סמטאות, שוק) · המרינה והחוף · הפרברים (רחובות מתעגלים, כיכרות) · הגבעות (וילות) · הנמל ושדה התעופה · קריית הספורט (אצטדיון, מסלול מירוצים).
- **כביש טבעתי מהיר** מסביב. רחובות שזורמים לפי השטח — לא רשת מרובעת (רק במרכז העסקים).
- **נוצרת בכלי שלנו** בזמן הבנייה (לפי השיטות של citygen ו-MapGenerator), נבדקת על מפה, ונשמרת כנתונים.

---

## 5. השחקן והדמויות
- **השחקן — יוסף יהודה — נראה** מחוץ לרכב: דמות בתלת־ממד בקוד (בלי קובצי מודל), לבוש מכובד (חולצה מכופתרת, מכנסיים ארוכים). הליכה, ריצה, קפיצה, כניסה ויציאה מרכב, כמו בכל משחק.
- **שאר הדמויות** — בטלפון ובקול (מרדכי גם ברדיו). בגרסה 1 לא נראות ברחוב.
- **הסיפור:** TURBO3D_STORY.md — מאושר. 6 פרקים, 30 משימות, משימות צד.

---

## 6. המראה
שמיים פיזיקליים ושעת זהב, צללים רכים, ערפל עומק, זוהר לפנסים ולחלונות בלילה, ים עם גלים, כביש רטוב בגשם, צבע רכב מבריק. פלטה ים־תיכונית: חזיתות לבנות וחול, גגות אדומים בעתיקה, זכוכית כחולה במרכז, ים טורקיז. ממשק כהה של "זכוכית" בעברית, בצבעים של טורבו סיטי.
**בקרת עיצוב:** בכל אבן דרך — 8 נקודות צילום קבועות (יום ולילה), מה שלא ברמה חוזר.

---

## 7. הטכנולוגיה
**לוקחים:** three.js (WebGL), postprocessing, Sky ו-CSM של three.js, three-mesh-bvh, simplex-noise, earcut, ngraph.path, mitt, Vite, Playwright.
**כותבים בעצמנו:** פיזיקת רכב (דריפט, ניטרו), הדמות ואנימציות בקוד, תנועה פשוטה, מחולל העיר, מים, טקסט עברי על שלטים.
כל ספרייה עוברת בדיקת סינון לפני השימוש. כל קובץ עד 1.3 מ"ב.

**12 מערכות** (במקום 15), כל אחת נפרדת עם חוזה וגרסת גיבוי:
ליבה · ציור ואווירה · עולם ושטח · בניינים וכבישים · כלי רכב · השחקן והמצלמה · תנועה · משימות וסיפור · כסף ומוסך · משטרה · קול ורדיו · ממשק וטלפון.

---

## 8. אבני הדרך
| # | אבן דרך | מה רואים בסוף |
|---|---|---|
| 0 | **שלד + מפה** | המשחק עולה, ומפה של כל העיר |
| 1 | **נהיגה** | רכב ומצלמה שמרגישים מצוין |
| 2 | **העיר במראה מלא** | שטח, ים, כבישים, בניינים, תאורה — ברמת העיצוב הסופית |
| 3 | **השחקן ברגל** | הדמות, הליכה, כניסה ויציאה מרכבים |
| 4 | **תנועה וחיים** | רכבים, רמזורים, אוטובוסים, רכבת, מטוסים, אוניות |
| 5 | **ממשק** | מפה, GPS, טלפון, תפריט, שמירה |
| 6 | **משימות וכסף** | פרקים 1–2, עבודות, מוסך, עסקים |
| 7 | **אקשן** | משטרה, מירוצים, פעלולים, איסוף, סירות |
| 8 | **קול** | מנועים, עיר, רדיו |
| 9 | **כל הסיפור** | פרקים 3–6 |
| 10 | **ליטוש ופרסום** | מסך פתיחה, הדרכה, ביצועים, פרסום |

**הערכה:** כ-25–35 סבבים. היעד: בסדר גודל של הניסוי בסרטון (12 שעות עם 8 סוכנים).

### תקציב וצוות
- **הצוות:** 12–14 סוכני Opus 5.5 במקביל (עד 13 בונים + בודק אחד).
- **תקרה: 45% מהמכסה השבועית — לא עוברים.**
  - אחרי סבב 2 בודקים ב-`/usage` כמה אחוזים ירדו לכל סבב, ומזה נקבע **מספר הסבבים המקסימלי** (45% חלקי האחוז לסבב). הוא נרשם ב-PROGRESS.md, והריצה עוצרת כשמגיעים אליו.
  - הסדר של אבני הדרך בנוי כך שבכל עצירה **יש משחק שעובד** — קודם נהיגה, עיר ומראה, ואחר כך התוספות.
  - אם בסבב 2 מתברר שהקצב לא מספיק לכל אבני הדרך — מקטינים את מספר הסוכנים במקביל או את היקף אבני הדרך האחרונות, ולא עוברים את ה-45%.

### חוק קבוע
**כל Claude שעובד על הפרויקט עונה רק בעברית — תמיד.** דיווחים, הודעות, קבצים ותיאורי שמירה — הכול בעברית.

---

## 9. ההחלטות שאושרו
- גודל העיר: **4×4 ק"מ**. מה יוצא ומה מוקטן — סעיף 2, מאושר. אנשים ברחוב — לא בגרסה 1.
- הסיפור: **המשולב** (צוות טורבו + סוד המגדלור). יוסף יהודה — הדמות הראשית. מרדכי — השדרן.
- קולות: **א׳ ו-ב׳ במקביל** (סעיף 11).

---

## 10. הלוגואים והמותגים
מותר לקחת **כל לוגו שכבר עוצב** במשחק הקודם — המותגים של העיר (62), המותגים של שדה התעופה והעיר (24+), הקבוצות (16), עטיפות המטוסים (30), שלטי המקומות (466). רק מה שאושר (D‑626 עד D‑710) — לא הטיוטות.
הם הולכים לכל מקום שרואים: חזיתות חנויות, שלטי חוצות, עטיפות אוטובוסים ומשאיות, מטוסים, האצטדיון, מסך הרדיו, והטלפון.

## 11. הרדיו והקולות
הקול של המחשב (קול הדפדפן) לא טוב, ולכן **לא משתמשים בו**.

**הרדיו — 3 תחנות:**
| תחנה | מה מתנגן |
|---|---|
| **קול טורבו** | מוזיקת נהיגה קצבית (כלית), עם השדרן מרדכי |
| **קלאסי** | תזמורת — החוזקה של המלחין מהמשחק הקודם |
| **שמחה** | כלייזמר וחסידי כלי: קלרינט, כינור, אקורדיון |

- **המוזיקה** נוצרת בקוד, בלי קבצים — כל שיר נבנה מהמלחין התזמורתי של המשחק הקודם, ואינסופית (לא חוזרת על עצמה).
- **צלילי תחנה** (ג׳ינגל "קול טורבו") — מסונתזים בקוד.
- **המגיש והחדשות:** על **מסך הרדיו** ברכב רץ טקסט — שם השיר, "מרדכי: בוקר טוב טורבו סיטי!", חדשות מהעיר לפי מה שקורה במשחק (סערה, מירוץ שניצחת, פרק חדש).
- מחליפים תחנה במקש, ואפשר לכבות.

**הקולות — א׳ וגם ב׳, במקביל:**
- **א׳ — "קול משחק" (מהיום הראשון):** כל דמות "מדברת" ברצף צלילים קצר עם גובה ומקצב משלה, והטקסט על המסך. המשחק עובד ככה תמיד.
- **ב׳ — קולות מוקלטים בעברית (במקביל לבנייה):** קול Gemini שונה לכל דמות, ולשדרן מרדכי.
  - **תור ההקלטות:** `data/voices/QUEUE.json` — כל השורות של הסיפור, הטלפון והרדיו, עם הקול של כל דמות. סוכן אחד אחראי עליו.
  - **כל הקלטה שמוכנה נכנסת למשחק** (מקודדת, עד 1.3 מ"ב לקובץ, עוברת סינון). המשחק משמיע הקלטה אם יש, ואם אין — "קול משחק". כך אף פעם לא מחכים להקלטות.
  - **נגמרה המכסה של Gemini:** **מודיעים לבעלים** (שורה בצ'אט + התראה לטלפון אם אפשר) — **בלי לעצור את הבנייה**. הבנייה ממשיכה; ההקלטות ממתינות.
  - **הבעלים כותב שהמכסה השתחררה** — ממשיכים מהשורה הבאה בתור.
  - **אין מפתח Gemini בסביבה:** מבקשים אותו מהבעלים פעם אחת (טופס מפתח מאובטח), וממשיכים לבנות בינתיים.
  - **בסוף:** כל השורות מוקלטות. `VOICES.md` מראה כמה הוקלטו מתוך כמה.
  - הכלי: `work/deliver/2026-11-10/voice/tools/gemini_tts.py` מהמאגר turbo-city (לבדוק אותו לפני שימוש).

---
---

# חלק ב׳ — החוזים (שלב 0, סבב 1)

> מכאן והלאה — הפירוט הטכני של סעיפים 1–11 (הם לא משתנים). כל בונה עובד **רק** לפי החוזה של המערכת שלו.
> חיבור חדש בין מערכות (אירוע, פונקציה ב-api, needs) — רק דרך המתאם: בקשה ב-PROGRESS.md, ועד שהיא מאושרת — עובדים עם מה שיש.
> הקוד של השלד (הליבה + 12 גרסאות הגיבוי) כבר עובד ועומד בחוזים האלה. בכל ספק — הקוד של fallback.js הוא הדוגמה.

## 12. החוזים של 12 המערכות

### 12.0 כללים משותפים

**המבנה בקוד**
```
index.html                  עברית, RTL, מסך טעינה
src/core/                   הליבה (מנוע): לולאה, אירועים, שעון, שמירה, הגדרות, קלט, נתונים, טעינת מערכות, ?test
src/systems/<id>/index.js   המערכת המלאה (primary). היום: stub שמחזיר את גרסת הגיבוי
src/systems/<id>/fallback.js  גרסת הגיבוי — פשוטה, תמיד עובדת, אותו api בדיוק
src/systems/<id>/*          קבצי עזר של המערכת (רק שלה)
src/shared/                 קוד משותף לעולם — בעלים: מחולל העיר (terrain.js: heightAt). קריאה בלבד לשאר
src/ui/                     theme.css (אסימוני העיצוב), loading.js (מסך הטעינה)
data/<id>/                  התוכן של המערכת (JSON, ≤ 1.3 מ"ב לקובץ). data/world — מחולל העיר; data/story, data/voices — סוכני התוכן
tests/<id>/                 הבדיקות של המערכת. tests/smoke, tests/shots — של הארכיטקט
tools/                      כלים: check_build.mjs, serve.mjs, nf_score.py, nv_encode.py, worldgen/
```

**מערכת** — `src/systems/<id>/index.js` מייצא ברירת מחדל **פונקציה** שמחזירה אובייקט (מופע חדש בכל קריאה):
```js
export default function create() {
  return {
    id: 'vehicles', needs: ['world', 'city'],   // חייבים להתאים ל-src/core/registry.js
    late: false,          // true — frame נקרא אחרי כל האחרות (רק render)
    alwaysUpdate: false,  // true — update רץ גם בהשהיה (core, render, ui)
    async init(ctx) {},   // מותר async (טעינת נתונים). זורק → מעבר לגיבוי
    update(dt) {},        // צעד סימולציה קבוע, dt = 1/60 תמיד. דטרמיניסטי
    frame(alpha, real) {},// ציור: alpha 0..1 לאינטרפולציה בין שני צעדים, real — זמן אמיתי מאז הפריים הקודם
    save() { return {} }, // מצב לשמירה (JSON קטן)
    load(slice) {},       // טעינת השמירה (גם אחרי מעבר לגיבוי — מקבל את ה-save של הקודמת)
    snapshot() { return {} }, // מצב לבדיקות (__TC3D.state()) — מספרים מעוגלים, בלי אובייקטים של three
    dispose() {},         // ניקוי: הסרה מהסצנה, מאזיני DOM. נקרא לפני מעבר לגיבוי
    api: { ... },         // הפונקציות הציבוריות — רק מה שכתוב בחוזה
  };
}
```

**ctx** (מה שהליבה נותנת ל-init):
| שדה | מה |
|---|---|
| `id`, `test`, `params`, `seed`, `STEP` | מזהה המערכת · מצב בדיקה · פרמטרי הכתובת · הזרע · 1/60 |
| `on(type, fn)`, `off`, `emit(type, payload)` | אירועים (mitt). מאזין שזורק — המערכת שלו עוברת לגיבוי, השולח לא נפגע |
| `api(id)` | ה-api של מערכת אחרת (פרוקסי יציב: אחרי מעבר לגיבוי — אותו אובייקט, מימוש אחר). מערכת שנכשלה לגמרי — כל פונקציה מחזירה `undefined`. שגיאה בתוך api נזקפת למערכת של ה-api |
| `status(id)` | `ok` / `stub` / `fallback` / `failed` |
| `clock` | `t`, `tod` (0–24), `day`, `phase` (dawn/day/dusk/night), `scale`, `label()`, `set(h)`. רק core משנה |
| `input` | `down(a)`, `pressed(a)` (נלחץ מאז הצעד הקודם), `axis('x'|'y')`, `mouse()` (תזוזה מצטברת — ב-frame), `requestPointerLock(el)` |
| `settings` | `get(k)`, `set(k,v)` → `settings:changed`. המפתחות: src/core/settings.js |
| `storage` | `get/set/remove` (localStorage; במצב בדיקה — זיכרון) — רק להעדפות קטנות של המערכת. שמירת משחק — דרך save() |
| `data` | `json(path)`, `text(path)`, `parts(base)`, `has(path)`, `list(prefix)` — יחסית ל-data/. קובץ שלא קיים → `null` בלי 404 |
| `rng(name)` | אקראי דטרמיניסטי (`next`, `range`, `int`, `pick`, `chance`). **אסור Math.random בסימולציה** (מותר רק לקישוט ב-frame) |
| `el` | `{ app, game, hud }` — game לקנבס (render בלבד), hud ל-DOM (ui בלבד; מערכות אחרות מבקשות דרך ui.api) |
| `engine` | פנימי — רק core משתמש (השהיה, שמירה). אחרות לא נוגעות |
| `log`, `warn` | הדפסה עם שם המערכת. **אסור console.error** (בדיקת העלייה נכשלת עליו) — שגיאה אמיתית זורקים, והליבה מטפלת |

**חוקים**
1. מערכת מייבאת רק: את התיקייה שלה, `src/core/util.js` (ו-rng.js), `src/shared/*`, `three` ו-`three/examples/jsm/*`, והספריות המאושרות (סעיף 16.3). **לא** מייבאת קבצים של מערכת אחרת.
2. מדברים רק דרך אירועים ו-api שבחוזה. אין משתנים גלובליים (`window.*`) — חוץ מ-`window.__TC3D` במצב בדיקה (של הליבה).
3. `needs` = סדר האתחול: מותר לקרוא ל-api של מערכת ב-init רק אם היא ב-needs. ב-update/frame מותר לקרוא לכל api — ולהתמודד עם `undefined`.
4. ה-api של הגיבוי וה-api המלא — **אותן חתימות** (רשימת השמות במכונה: `src/core/contracts.js`; בדיקת העלייה נכשלת אם חסרה פונקציה — `__TC3D.contract()`). פונקציה שהגיבוי לא יודע לעשות — מחזירה ערך ריק סביר (false, null, [], 0) ולא זורקת.
5. כל אובייקט תלת־ממדי נכנס לסצנה דרך `api('render').add(obj)` (בדרך כלל Group אחד למערכת). אם render עובר לגיבוי בזמן ריצה — מאזינים ל-`core:system-fallback` עם `id:'render'` ומוסיפים שוב.
6. יחידות: מטרים, שניות, רדיאנים, מ"ש. ‏Y למעלה, ‏X מזרחה, ‏Z דרומה. העיר: 0..4000 בשני הצירים.
   **כיוון (heading):** 0 = צפונה (‎-Z), חיובי = עם כיוון השעון במבט מלמעלה (מזרחה = π/2). קדימה = `(sin h, 0, -cos h)`. ב-three: `mesh.rotation.y = -heading`. (src/core/util.js)
7. "רכב אחד, שני נהגים": כלי רכב לא קוראים מקלדת. מי שנוהג (player, traffic, police, missions) כותב `vehicles.setControls`.
8. כל הטקסט למסך — בעברית. מספרים: `Intl.NumberFormat('he-IL')`. כסף: ₪.
9. בלי קובצי תמונה, בלי data URI של תמונות, בלי SVG. הכול Canvas/three/CSS בקוד.
10. אירוע = `'<תחום>:<מה קרה>'`, מטען = אובייקט JSON פשוט (בלי אובייקטים של three). מזהים: רכב `vid` ('v12'), מקום `poi`, משימה `id`.
11. אירועים בתדירות גבוהה (כל צעד) — אסורים. מיקום וכדומה — שואלים ב-api.

**ביצועים — היעד הכללי:** מחשב נייד ממוצע (Iris Xe / GTX 1650), ‏1920×1080, איכות `high` — ‏60 פריימים בשנייה ברוב העיר; `medium`/`low` — ‏60 גם במחשב חלש. בפריים (16.7 מ"ש): סימולציה (כל ה-update) ≤ 5 מ"ש, הכנת הציור ב-CPU ≤ 4 מ"ש, GPU ≤ 11 מ"ש. בסצנה: ≤ 900 קריאות ציור, ≤ 2.5 מיליון משולשים, זיכרון JS ≤ 700 מ"ב, טקסטורות ≤ 350 מ"ב. טעינה עד שאפשר לנהוג ≤ 10 שניות.

**הגדרת "גמור" — לכל מערכת (בנוסף לסעיף שלה):** ה-api המלא לפי החוזה · עובד גם כשכל מערכת אחרת בגיבוי (`?fallback=<השאר>`) · עובר ל-fallback בלי לשבור את המשחק (`?failrun=<id>`) · בדיקה ב-tests/<id>/ שרצה ב-Playwright על dist (דרך `__TC3D`) · בדיקת העלייה (tests/smoke) עוברת · כל קובץ ≤ 1.3 מ"ב וציון ≤ 20 (check_build) · עומד בתקציב הביצועים שלו · נראה ברמת תנ"ך העיצוב (סעיף 15) בנקודות הצילום שנוגעות לו.

**אירועי הליבה** (פולט: המנוע / core):
| אירוע | שדות |
|---|---|
| `core:ready` | systems (id→status), test, seed |
| `core:mode` | mode (`play`/`pause`/`menu`/`cutscene`), prev |
| `core:saved` / `core:loaded` / `core:save-failed` | slot |
| `core:system-fallback` | id, phase (`init`/`update`/`frame`/`api.<fn>`/`event:<type>`/`forced`), error, status |
| `clock:hour` | hour, day |
| `clock:phase` | phase, prev |
| `settings:changed` | key, value |

---

### 12.1 ליבה (`core`)
- **תיקייה:** `src/core/` (המנוע — הארכיטקט) + `src/systems/core/` (המערכת: מצב משחק). **needs:** —
- **אחריות:** הלולאה (צעד קבוע 60Hz, עד 5 צעדים לפריים), אפיק האירועים, השעון, השמירה (localStorage, `save.<slot>`, גרסה 1), ההגדרות, הקלט, טעינת נתונים (manifest), טעינת המערכות לפי needs ומעבר לגיבוי, מצב `?test`. המערכת `core`: מצב המשחק (משחק/השהיה/תפריט/קטע מצולם), Esc, שמירה אוטומטית כל 120 שניות משחק, משחק חדש.
- **פולט:** ראו הטבלה למעלה.
- **api:**
  `mode() → 'play'|'pause'|'menu'|'cutscene'` · `setMode(m)` · `pause()` · `resume()` · `togglePause()` ·
  `save(slot='auto') → bool` · `load(slot='auto') → bool` · `hasSave(slot) → bool` · `newGame()` (מלא: מוחק את השמירה, טוען מחדש) ·
  `time() → {tod, day, phase, label}` · `setTime(hours)` · `setTimeScale(minutesPerSecond)`
- **מקשים (src/core/input.js, לפי e.code):** up W/↑ · down S/↓ · left A/← · right D/→ · handbrake רווח (ברגל: קפיצה) · boost Shift (ניטרו / ריצה) · use F/Enter (כניסה/יציאה) · action E · horn H · camera C · lookBack Q · radio R · map M · phone P/Tab · pause Esc.
- **נתונים:** אין. הגדרות — `storage['settings']`.
- **גיבוי:** קיים (src/systems/core/fallback.js) — בלי תפריט ראשי, בלי newGame.
- **גמור:** כל הנ"ל + תפריט ראשי (המשך / משחק חדש / הגדרות) דרך ui · שמירה וטעינה של כל המערכות עובדות הלוך־חזור · ‏`?test` דטרמיניסטי (אותו קלט → אותו מצב).
- **ביצועים:** ≤ 0.2 מ"ש לפריים (בלי המערכות).

### 12.2 ציור ואווירה (`render`)
- **תיקייה:** `src/systems/render/`. **needs:** core. **late:** true. **alwaysUpdate:** true.
- **אחריות:** WebGLRenderer, הסצנה, המצלמה הראשית (האובייקט — את התנועה שלה קובע player), שמיים פיזיקליים (Sky), שמש וירח לפי השעה, CSM (צללים מדורגים), ערפל עומק, postprocessing (bloom, טון ACES, ויגנט, SMAA, אופציונלי SSAO ב-high), מזג אוויר (בהיר/עננים/גשם/ערפל/סערה: חלקיקי גשם, ברקים, כביש רטוב — פרמטר `wetness` שמערכות אחרות קוראות), מפת סביבה לחומרים (PMREM מהשמיים), איכות (high/medium/low), עקיפת מצלמה לצילומים.
- **פולט:** `weather:changed {kind, prev}` · `render:quality {level}` · `render:context-lost {}`.
- **מאזין:** `settings:changed` (quality), `clock:phase`.
- **api:**
  `scene() → THREE.Scene` · `camera() → THREE.PerspectiveCamera` · `renderer() → THREE.WebGLRenderer|null` · `canvas()` · `hasWebGL() → bool` ·
  `add(obj3d) → obj3d` · `remove(obj3d)` ·
  `weather() → 'clear'|'cloudy'|'rain'|'fog'|'storm'` · `setWeather(kind, transitionSec=20)` · `wetness() → 0..1` ·
  `sunDirection() → {x,y,z}` · `isNight() → bool` · `envMap() → THREE.Texture|null` (לחומרים מבריקים) ·
  `quality() → 'high'|'medium'|'low'` · `stats() → {calls, triangles}` ·
  `setCameraOverride({x,y,z, lx,ly,lz, fov}|null)` · `registerMaterial(mat, {wet:true})` (חומרים שמשתנים בגשם: כבישים, מדרכות).
- **נתונים:** `data/render/atmosphere.json` (אופציונלי: עקומות שעה→צבע/עוצמה, מזג אוויר — מהמחצבה 074c/074d/074e).
- **גיבוי:** קיים — WebGL בסיסי, אור לפי שעה, ערפל, בלי צללים/postfx. בלי WebGL — רץ בלי ציור עם הודעה.
- **גמור:** שעת זהב, לילה עם זוהר לפנסים ולחלונות, גשם עם כביש רטוב, ערפל — בכל 8 נקודות הצילום ברמת סעיף 15 · מעבר מזג אוויר חלק · שלוש רמות איכות שעובדות · אובדן הקשר WebGL לא מפיל.
- **ביצועים:** postfx ≤ 3 מ"ש GPU ב-high (≤ 1 ב-low) · צללים: high — CSM ‏3 שכבות 2048, medium — 2 שכבות 1024, low — שכבה אחת 1024 עד 150 מ' · pixelRatio ≤ 1.5 ב-high, 1 ב-low.

### 12.3 עולם ושטח (`world`)
- **תיקייה:** `src/systems/world/`. **needs:** render.
- **אחריות:** טעינת world.json (כולל חלקים world_0…), השטח (רשת לפי `heightAt` מ-src/shared/terrain.js, בחלקים עם LOD), חומרי השטח (חול, דשא, סלע, דשא יבש בגבעות — לפי גובה ושיפוע), הים והמפרץ (מים עם גלים, קצף בחוף, השתקפות שמיים), הנהר והאגמים, צמחייה (עצים מ-`props.trees` — Instanced), המקומות (POI), השאלות על העולם.
- **פולט:** `world:loaded {hasData, pois}`.
- **api:**
  `data() → world.json | null` (קריאה בלבד — לכל המערכות) · `size() → [4000,4000]` ·
  `heightAt(x,z) → m` · `normalAt(x,z) → {x,y,z}` · `isWater(x,z) → bool` · `waterLevel() → 0` · `surfaceAt(x,z) → 'water'|'sand'|'grass'|'rock'|'ground'` (הכביש — city.onRoad) ·
  `district(x,z) → {id,name,style}|null` · `pois() → [{id,kind,name,x,z,heading,radius?}]` · `poi(id) → poi|null` ·
  `spawn() → {x,z,heading}` · `parkedSpawns() → [{x,z,heading}]` · `raycastGround(x,z) → y` (כמו heightAt, כולל גשרים — דרך city).
- **נתונים:** `data/world/world.json` (סעיף 13) — **בעלים: מחולל העיר**; `src/shared/terrain.js` — **בעלים: מחולל העיר** (אותה פונקציה בכלי ובמשחק).
- **גיבוי:** קיים — קרקע אפורה שטוחה בגובה 0, ים שטוח (מ-world.water.sea אם יש, אחרת פס במערב), POI מ-world.json או משוערים (src/systems/world/pois.js).
- **גמור:** כל ה-4×4 ק"מ עם שטח, ים עם גלים, נהר, חוף, גבעות ואי · `heightAt` זהה למחולל (בדיקה: 1000 נקודות אקראיות) · צמחייה · נראה טוב בנקודות 2, 4, 5.
- **ביצועים:** ≤ 120 קריאות ציור לשטח+מים+צמחייה · ≤ 700 אלף משולשים · מים ≤ 1.5 מ"ש GPU · `heightAt` ≤ 2 מיקרו־שניות.

### 12.4 בניינים וכבישים (`city`)
- **תיקייה:** `src/systems/city/`. **needs:** world.
- **אחריות:** הכבישים מ-world.roads (רצועות עם נתיבים, סימונים, מדרכות, צמתים וכיכרות, גשרים — כולל הגשר התלוי המואר), הבניינים מ-world.buildings (שחול מצולע + גג לפי סגנון הרובע, חלונות בטקסטורת Canvas שנדלקים בלילה, LOD), שלטים ושלטי חוצות עם המותגים (טקסט עברי בקנבס), פנסי רחוב, תפאורה (ספסלים, עמודים, תמרורים) כולל **חפצים שנשברים**, המסילה והתחנות (הצורה — הרכבת עצמה בתנועה), גרף הכבישים לשאר המערכות, התנגשויות (BVH של three-mesh-bvh לבניינים ותפאורה).
- **פולט:** `city:ready {buildings, edges}` · `city:prop-broken {id, kind, x, z, by}` (by = vid).
- **api:**
  `roadGraph() → {nodes, edges, classes}` (כמו world.roads) · `nearestRoad(x,z,maxDist=200) → {edgeId,x,z,dist,heading}|null` · `onRoad(x,z) → bool` ·
  `route(from{x,z}, to{x,z}) → [[x,z]...]` (ngraph.path; הגיבוי: קו ישר) · `routeLength(path) → m` ·
  `collidersNear(x,z,r) → [{minX,maxX,minZ,maxZ,h,id}]` (קופסאות — לגיבוי ולתנועה) · `raycast(origin{x,y,z}, dir{x,y,z}, far) → {point, normal, id}|null` (BVH — לפיזיקה ולמצלמה) · `heightOnRoad(x,z) → y|null` (גשרים) ·
  `signals() → [{nodeId,x,z}]` (צמתים עם רמזור — המצב שלהם אצל traffic) · `signalState(nodeId)` (מחזיר את מה ש-traffic קובע; הגיבוי: 'green') ·
  `buildingCount() → n` · `breakProp(id, by)`.
- **נתונים:** world.roads/blocks/buildings/props/rail; `data/brands/` (המותגים והשלטים מהמחצבה, מקודדים ב-nv_encode; קריאה גם ל-vehicles ול-ui); `data/city/styles.json` (סגנונות בניין לרובע).
- **גיבוי:** קיים — קופסה לכל בניין (המלבן החוסם), פס כהה לכל קטע כביש; בלי world.json — רשת קבועה סביב המרכז.
- **גמור:** כל הרובעים בסגנון שלהם (סעיף 15) · כבישים עם סימונים וצמתים נקיים · גשרים שאפשר לנסוע עליהם · חלונות מוארים בלילה · שלטים עם מותגים · חפצים שנשברים · התנגשויות מדויקות.
- **ביצועים:** ≤ 350 קריאות ציור לבניינים+כבישים+תפאורה (מיזוג לפי חלקים של 250×250 מ' + Instanced) · ≤ 1.2 מיליון משולשים בתמונה · בנייה בטעינה ≤ 3 שניות (או ב-Worker) · `collidersNear` ≤ 20 מיקרו־שניות · `raycast` ≤ 50 מיקרו־שניות.

### 12.5 כלי רכב (`vehicles`)
- **תיקייה:** `src/systems/vehicles/`. **needs:** world, city.
- **אחריות:** 12 הדגמים + אוטובוס, משאית, ניידת, אמבולנס, כבאית, מונית, גרר, טנדר (מהמידות האמיתיות שבמחצבה, במטרים), 3 סירות (סירת מנוע, יאכטה, סירת דייגים), המודלים בקוד (גוף מעוגל, חלונות כהים, פנסים שנדלקים בלילה, צבע מבריק), פיזיקת רכב (מתלים, אחיזה, החלקה ודריפט, בלם יד, ניטרו, קפיצות, נזק חזותי), פיזיקת סירה, התנגשות רכב־רכב ורכב־עולם, גרירה (חיבור רכב לגרר).
- **פולט:** `vehicle:spawned {vid,type,driver}` · `vehicle:despawned {vid}` · `vehicle:driver {vid,driver,prev}` · `vehicle:collision {vid, other:'building'|'vehicle'|'prop'|'terrain', otherVid?, impulse, x, z}` (רק impulse > 3) · `vehicle:damaged {vid, damage}` · `vehicle:destroyed {vid}` · `vehicle:airborne {vid}` · `vehicle:landed {vid, airtime, distance, spin}` · `vehicle:nitro {vid, on}` · `vehicle:in-water {vid}` · `vehicle:towed {vid, by}`.
- **api:**
  `types() → [type]` · `spec(type) → {len,w,h,wb,mass,vmax,seats,kind:'car'|'boat'|'bus'|'truck', name}` ·
  `spawn(type, {x,z,heading}, {driver:'none'|'player'|'ai', color?, livery?, plate?}) → vid` · `despawn(vid)` ·
  `get(vid) → {id,type,x,y,z,heading,speed,kmh,driver,damage}|null` · `list() → [...]` · `nearest(x,z,r,filter?) → vid|null` ·
  `setControls(vid, {throttle 0..1, brake 0..1, steer -1..1, handbrake 0|1, boost 0|1})` · `setDriver(vid, driver)` ·
  `teleport(vid, {x,z,heading})` · `repair(vid)` · `setUpgrades(vid, {engine,brakes,grip,nitro: 0..3})` · `attachTow(towVid, vid) → bool` · `detachTow(towVid)` ·
  `object3d(vid) → THREE.Object3D|null` (למצלמה בלבד — לא לשנות) · `telemetry(vid) → {rpm, gear, load, slip, nitro, onGround}` (לקול ולממשק) · `setSiren(vid, on)` · `setLights(vid, on)`.
- **נתונים:** `data/vehicles/models.json` (מידות, צבעים, פרמטרים לנהיגה — מ-quarry: R70.T, ‏TC_CARS14, ‏FLEET_REAL, ‏074b_boats34; **מטרים, בלי ×1.125**).
- **גיבוי:** קיים — קופסה עם תא נוסעים כהה, מודל אופניים פשוט, דחיפה מקופסאות הבניינים.
- **גמור:** הנהיגה "מרגישה מצוין" (אבן דרך 1): היגוי חלק, החלקה מבוקרת, בלם יד לסיבוב, ניטרו, קפיצה ונחיתה · 18+ דגמים ו-3 סירות שנראים מצוין · רכבים מחשב (ai) משתמשים באותה פיזיקה (פשוטה יותר כשרחוקים) · בדיקה: תאוצה 0–100, מרחק בלימה, רדיוס סיבוב בטווח שנקבע.
- **ביצועים:** ≤ 1.2 מ"ש ל-update עם 60 רכבים (פיזיקה מלאה רק לשחקן ול-8 הקרובים) · רכב: ≤ 6 קריאות ציור, ≤ 15 אלף משולשים (≤ 3 אלף רחוק).

### 12.6 השחקן והמצלמה (`player`)
- **תיקייה:** `src/systems/player/`. **needs:** vehicles.
- **אחריות:** יוסף יהודה — דמות בקוד (חולצה מכופתרת, מכנסיים ארוכים; עצמות פשוטות), הליכה, ריצה, קפיצה, כניסה ויציאה מרכב (אנימציה), שליטה ברכב (קלט → setControls), מצלמה: מאחורי הרכב (עם עכבר לסיבוב, חזרה אוטומטית, מבט לאחור Q, 3 מרחקים ב-C), מאחורי הדמות, התנגשות מצלמה בקירות (city.raycast), קטעים מצולמים פשוטים (cameraCut) — המצלמה היחידה שמזיזה את `render.camera()`. זיהוי מקומות קרובים ורובע נוכחי.
- **פולט:** `player:enter-vehicle {vid,type}` · `player:exit-vehicle {vid}` · `player:poi-enter {poi, mode}` · `player:poi-leave {poi}` (רדיוס 30 מ' או poi.radius; בדיקה כל 12 צעדים) · `player:district {id, name, prev}` · `player:camera {mode}` · `player:jump {}`.
- **api:**
  `mode() → 'drive'|'foot'` · `position() → {x,y,z,heading,speed,kmh}` · `vehicle() → vid|null` ·
  `enter(vid) → bool` · `exit() → bool` · `teleport(x,z,heading)` · `setControlEnabled(bool)` · `controlEnabled()` ·
  `nearPois() → [poiId]` · `cameraCut({x,y,z,lx,ly,lz, duration, then:'back'}) → bool` · `cameraMode() → 'chase'|'far'|'hood'|'foot'|'cut'`.
- **נתונים:** `data/player/character.json` (מידות, צבעים) — אופציונלי.
- **גיבוי:** קיים — מתחיל בטנדר בנקודת ההתחלה; F יציאה/כניסה; ברגל — קופסה בשליטת "טנק"; מצלמה עוקבת מאחור.
- **גמור:** דמות שנראית טוב ומונפשת חלק · כניסה/יציאה בלי קפיצות · מצלמה שלא נכנסת לקירות ולא מקפצת · `?test`: אותו קלט → אותו מסלול.
- **ביצועים:** ≤ 0.4 מ"ש (כולל מצלמה) · הדמות ≤ 10 אלף משולשים, ≤ 4 קריאות ציור.

### 12.7 תנועה (`traffic`)
- **תיקייה:** `src/systems/traffic/`. **needs:** city, vehicles.
- **אחריות:** רכבים של המחשב בנתיבים (עקיבה אחרי edges, שמירת מרחק, צמתים, כיכרות, עקיפה פשוטה, תגובה לשחקן — צפירה ובלימה), רמזורים (המצב + ראשי הרמזור המוארים), **רק סביב השחקן** (נוצרים ב-150–400 מ', נעלמים מעבר) — רחוקים לא מחושבים. אוטובוסים בלולאה (world.bus) שעוצרים בתחנות — אפשר לעלות ולנהוג. רכבת אחת בלולאה (world.rail). מטוסים שממריאים ונוחתים, אוניות ומעבורת (world.paths) — תפאורה במסלולים קבועים. עגורנים זזים בנמל. שריפה ליד השחקן ← כבאית (תסריט קצר).
- **פולט:** `traffic:signal {nodeId, state}` (רק כשמשתנה, רק עד 300 מ' מהשחקן) · `transit:arrived {kind:'bus'|'train', line, stop}` · `traffic:hit {vid, aiVid}` (השחקן פגע ברכב מחשב — למשטרה) · `scene:event {kind:'fire', x, z, state}`.
- **מאזין:** `vehicle:collision`, `police:wanted` (רכבים זזים הצידה לניידות).
- **api:**
  `count() → n` · `density() → 0..2` · `setDensity(d)` · `signal(nodeId) → 'green'|'yellow'|'red'` · `clearArea(x,z,r) → n` (למשימות) ·
  `isAi(vid) → bool` · `spawnAi(type, pose, {route?, behavior:'cruise'|'flee'|'follow'|'race'}) → vid` (משימות, משטרה) · `release(vid)` ·
  `transit() → {buses, trains, planes, ships}` · `boardBus(vid) → bool`.
- **נתונים:** world.roads, world.bus, world.rail, world.paths; `data/traffic/config.json` (צפיפות לפי רובע ושעה, תמהיל דגמים).
- **גיבוי:** קיים — אין תנועה; כל הרמזורים ירוק; api מלא שמחזיר ריק.
- **גמור:** עיר חיה (אבן דרך 4) בלי פקקים תקועים ובלי רכבים שעוברים זה דרך זה · רמזורים וכיכרות · אוטובוס, רכבת, מטוסים, אוניות · בדיקה: 10 דקות משחק בלי רכב תקוע יותר מ-30 שניות.
- **ביצועים:** ≤ 1.5 מ"ש ל-update עם 60 רכבים פעילים · תפאורה בתנועה (מטוסים, אוניות, רכבת) ≤ 0.3 מ"ש.

### 12.8 משימות וסיפור (`missions`)
- **תיקייה:** `src/systems/missions/`. **needs:** player, economy.
- **אחריות:** טוען את `data/story/*.json` **לפי `data/story/SCHEMA.md`** (סוכן התוכן כותב אותו — הוא הקובע את מבנה הקובץ; כאן רק ה-api ומה שהמנוע יודע לעשות). מריץ פרקים, משימות, משימות צד, 5 העבודות (מונית, משלוחים, אמבולנס, גרר, מירוצים) והפעילויות (מירוצים, קפיצות פעלולים, פריטים לאיסוף). שומר התקדמות ודגלי סיפור.
- **המנוע (בלי קשר לפורמט):** משימה = רצף שלבים; לכל שלב: מטרה לתצוגה, יעד אופציונלי (POI או נקודה + רדיוס), תנאי סיום (טריגר), מגבלת זמן אופציונלית, ופעולות בכניסה וביציאה. המיפוי מ-SCHEMA.md לזה — של בונה המשימות. ‏`register(def)` מקבל את הצורה הפנימית (גם לבדיקות).
  - **טריגרים שהמנוע חייב לתמוך בהם** (כל אחד נשען על api/אירוע שכבר בחוזה): הגעה ל-POI/נקודה (`player:poi-enter` או מרחק; ברכב/ברגל/כל אחד) · כניסה/יציאה מרכב (`player:enter-vehicle` עם סוג) · אירוע כלשהו מהאפיק עם התאמת שדות · טיימר · רמת חיפוש (`police:wanted`) · כסף · מהירות · סוף דיבור (`audio:voice-end` לפי lineId) · נחיתה מקפיצה (`vehicle:landed`) · ידני (`trigger(name)` — מהממשק או מבדיקה). טריגר ב-SCHEMA שאין לו מקור — בקשה למתאם.
  - **פעולות:** דיבור (`audio.say`) · הודעת טלפון (`ui.phoneMessage`) · הודעה/מטרה (`ui.toast`, `ui.showObjective`) · סמן ו-GPS (`ui.setMarker`, `ui.setGps`) · רכב (`vehicles.spawn` / `traffic.spawnAi`) · משטרה (`police.setWanted`) · כסף (`economy.add`) · פתיחת יכולת (`economy.unlock`) · שעה ומזג אוויר (`core.setTime`, `render.setWeather`) · מצלמה (`player.cameraCut`) · דגל סיפור · חדשות לרדיו (`audio.ticker`).
- **פולט:** `mission:available {id, poi}` · `mission:started {id, title, chapter}` · `mission:step {id, index, stepId, objective, target:{x,z,poi?,radius}|null}` · `mission:completed {id, reward}` · `mission:failed {id, reason}` · `story:chapter {chapter, title}` · `story:flag {name, value}` · `job:started {job}` · `job:completed {job, pay}` · `activity:collected {id, count, total}` · `activity:stunt {id, score}` · `race:started {id}` · `race:finished {id, place, time}`.
- **api:**
  `list() → [{id,title,chapter,status:'locked'|'available'|'active'|'done', giver?, startPoi?}]` · `available() → [{id,poi}]` · `active() → {id,index,stepId,objective,target,t,timeLeft?}|null` ·
  `start(id, {force}) → bool` · `advance() → bool` · `complete()` · `fail(reason)` · `abort()` · `trigger(name, payload)` ·
  `register(def) → bool` · `isDone(id) → bool` · `progress() → {chapter, done:[id], flags:{}}` · `flag(name) → value` · `setFlag(name, value)` ·
  `jobs() → [{id,name,available}]` · `startJob(id) → bool`.
- **נתונים:** `data/story/*.json` + `data/story/SCHEMA.md` (**בעלים: סוכן התוכן**) · `data/activities/*.json` (מירוצים, קפיצות, פריטים — של בונה המשימות) · שורות הדיבור עם `lineId` — מתאימות ל-`data/voices/QUEUE.json`.
- **גיבוי:** קיים — נסיעה חופשית; מנוע שלבים מינימלי ("הגע אל") למשימות שנרשמות ב-register; לא קורא data/story.
- **גמור:** פרקים 1–2 (אבן דרך 6) ואחר כך 3–6 משחקים מההתחלה עד הסוף · כל משימה ניתנת לבדיקה ב-`?test` (start + טלפורט + trigger) · כישלון וניסיון חוזר · שמירה באמצע פרק.
- **ביצועים:** ≤ 0.3 מ"ש.

### 12.9 כסף ומוסך (`economy`)
- **תיקייה:** `src/systems/economy/`. **needs:** core.
- **אחריות:** הכסף, המוסך של טורבו (שדרוגים: מנוע, בלמים, אחיזה, ניטרו — 3 רמות, תיקון, צבע), 10 העסקים שמכניסים כסף (קנייה, הכנסה לפי שעה), משכורות של העבודות, פתיחת יכולות לפי הסיפור (המוסך נפתח במשימה 8).
- **פולט:** `money:changed {money, delta, reason}` · `garage:upgraded {part, level, vid?}` · `garage:repaired {vid, cost}` · `garage:painted {vid, color}` · `business:bought {id}` · `business:income {id, amount}` · `economy:unlocked {feature}`.
- **מאזין:** `clock:hour` (הכנסות), `mission:completed`, `job:completed`.
- **api:**
  `money() → n` · `can(amount) → bool` · `add(amount, reason) → bool` · `spend(amount, reason) → bool` ·
  `upgradeCatalog() → [{part, level, price, name}]` · `upgrades() → {engine,brakes,grip,nitro}` · `buyUpgrade(part) → bool` (מעדכן `vehicles.setUpgrades` של רכב השחקן) · `repairCost(vid) → n` · `repair(vid) → bool` · `paint(vid, color) → bool` ·
  `businesses() → [{id,name,price,income,owned,poi}]` · `buyBusiness(id) → bool` · `unlock(feature)` · `unlocked(feature) → bool`.
- **נתונים:** `data/economy/econ.json` (מ-quarry: ECON_PRO, ECON_PROPS — מחירים, הכנסות, שדרוגים, משכורות).
- **גיבוי:** קיים — ארנק (התחלה ₪500) עם שמירה; בלי מוסך ועסקים.
- **גמור:** הכלכלה מאוזנת (טבלת התקדמות: כמה דקות משחק עד כל שדרוג) · המוסך פועל דרך הטלפון / בכניסה למוסך · 10 עסקים.
- **ביצועים:** ≤ 0.1 מ"ש.

### 12.10 משטרה (`police`)
- **תיקייה:** `src/systems/police/`. **needs:** player.
- **אחריות:** רמת חיפוש 0–5 כוכבים (חום מעבירות: פגיעה ברכבים, מהירות מופרזת ליד ניידת, רמזור אדום, משימה), ניידות שנוצרות לפי הרמה (מאחורי השחקן, מחוץ לטווח הראייה), מרדף (עקיבה, חסימה, דחיפה — PIT), מחסומים ב-4+, מסוק ב-5 (תפאורה: פנס), בריחה (יציאה מטווח + זמן), "נתפסת" (עצירה ליד ניידת → קנס, חזרה ליד מטה המשטרה).
- **פולט:** `police:wanted {level, prev, reason}` · `police:escaped {prev}` · `police:busted {fine}` · `police:spotted {}` · `police:search {x, z, radius}` (לממשק — עיגול על המפה).
- **מאזין:** `traffic:hit`, `vehicle:collision`, `city:prop-broken`, `traffic:signal`.
- **api:**
  `wanted() → 0..5` · `setWanted(level, reason)` · `addHeat(amount, reason)` · `clear(reason)` · `units() → n` · `setEnabled(bool)` (משימות בלי משטרה) · `searchArea() → {x,z,radius}|null`.
- **נתונים:** `data/police/config.json` (חום לכל עבירה, ניידות לכל רמה, זמני בריחה).
- **גיבוי:** קיים — רמה בלבד, דועכת כוכב כל 20 שניות; בלי ניידות.
- **גמור:** מרדף כיפי עד 5 כוכבים (אבן דרך 7), משימה 18 עובדת · הניידות נוהגות דרך vehicles (אותה פיזיקה) · בריחה אפשרית בכל רמה.
- **ביצועים:** ≤ 0.6 מ"ש עם 8 ניידות.

### 12.11 קול ורדיו (`audio`)
- **תיקייה:** `src/systems/audio/`. **needs:** core.
- **אחריות:** AudioContext אחד (נפתח בלחיצה הראשונה), מערבל (מאסטר/מוזיקה/אפקטים/קול לפי ההגדרות), קולות במיקום תלת־ממדי (PannerNode לפי המצלמה), מנוע עם הילוכים (מ-quarry: 074s TCSFX) לכל רכב קרוב לפי `vehicles.telemetry`, צלילי העיר (ים, רוח, גשם, צפירות), 45+ אפקטים (התנגשות, בלם, ניטרו, צופר, צמיג, כסף, משימה), **3 תחנות רדיו** (קול טורבו / קלאסי / שמחה — המוזיקה נוצרת בקוד מהמלחין התזמורתי, אינסופית; ג׳ינגלים מסונתזים), מסך הרדיו: טקסט רץ ("מרדכי: …", חדשות לפי אירועי המשחק), **קולות**: הקלטה מקודדת אם יש (data/voices), אחרת "קול משחק" (רצף צלילים לכל דמות). **לא** קול הדפדפן (speechSynthesis).
- **פולט:** `radio:station {id, name}` · `radio:nowplaying {station, title}` · `radio:ticker {text, station}` · `radio:choir {…choir()}` · `radio:flash {on, kind, station, cat}` (מבזק חדשות — kind 'news', או פרסומת — kind 'ad', בתחנה שאינה "קול טורבו" — r8) · `audio:voice-start {id, who, text, lineId, duration, recorded}` · `audio:voice-end {id, who}` · `audio:unlocked {}`.
- **מאזין:** `vehicle:collision`, `vehicle:nitro`, `money:changed`, `mission:*`, `police:wanted`, `weather:changed`, `settings:changed`, `core:mode` (השתקה בהשהיה) — וכל מה שמייצר חדשות.
- **api:**
  `play(soundId, {x?,y?,z?, volume?, loop?, rate?}) → handle|null` · `stop(handle)` · `engine(vid, {rpm, load, gear})` (לרוב — אוטומטי לפי telemetry) · `unlock()` ·
  `stations() → [{id,name}]` · `station() → id|'off'` · `setStation(id|'off') → bool` · `nextStation() → bool` · `nowPlaying() → {station,title}|null` · `ticker(text)` ·
  `say(who, text, {lineId?, duration?}) → voiceId` · `speaking() → bool` · `stopVoice(voiceId)` · `ctxState() → "running"|"suspended"|"none"` · `preload(lineIds[]) → Promise` · `lineReady(lineId) → bool` · `line(lineId) → {ready, duration}` (סבב 6 — קול סרט הפתיחה) · `choir()` / `choirSkip()` / `choirDock()` — תחנת היוטיוב הפעילה, מה שיהיה ה-id שלה: "פרחי שמיים" או "רדיו לולי" (יוטיוב, נגן גלוי; סבב 7, הכללה ב-r8 — `choir().station` הוא ה-id, `held` — מבזק / פרסומת, `holdKind` — 'news' | 'ad').
- **נתונים:** `data/voices/QUEUE.json` + ההקלטות המקודדות (**בעלים: סוכן הקולות**) · `data/audio/voices.json` (גובה ומקצב "קול משחק" לכל דמות) · הקוד מהמחצבה (TCSFX, TCAUDIO, TCSND) — בתוך src/systems/audio/.
- **גיבוי:** קיים — שקט; R מחליף תחנה; `say` נמשך לפי אורך הטקסט ונגמר באירוע.
- **גמור:** מנוע שנשמע אמיתי עם הילוכים · 3 תחנות שנשמעות טוב ולא חוזרות · מרדכי והחדשות על מסך הרדיו · כל שורת דיבור: הקלטה או קול משחק · אין צלילים חתוכים / קליקים.
- **ביצועים:** ≤ 1 מ"ש ב-thread הראשי · ≤ 24 קולות בבת אחת · יצירת המוזיקה ב-AudioWorklet או בקטעים מראש (לא חוסמת פריים).

### 12.12 ממשק וטלפון (`ui`)
- **תיקייה:** `src/systems/ui/` (+ `src/ui/theme.css` — האסימונים; שינוי בהם דרך המתאם). **needs:** core. **alwaysUpdate:** true.
- **אחריות:** ה-HUD (כסף, כוכבים, שעה ומזג אוויר, רדיו, מד מהירות וניטרו, מיני־מפה עגולה עם GPS, מטרת המשימה, הודעות, כתוביות), **הטלפון** (אפליקציות: משימות של ריבי, אנשי קשר/הודעות, מפה, מוסך, עסקים, רדיו, הגדרות, שמירה), **מפת העיר המלאה** (M — מצוירת בקנבס מ-world.json, עם סמנים ו-GPS), תפריט ראשי והשהיה, מסך הגדרות, הדרכה. ממשק כהה של "זכוכית" בעברית (סעיף 15.4). רק המערכת הזו נוגעת ב-DOM של ה-HUD.
- **פולט:** `ui:phone {open}` · `ui:phone-app {app}` · `ui:map {open}` · `ui:menu {open, screen}` · `ui:gps {target}` · `ui:choice {id, choice}` · `ui:newgame {}`.
- **מאזין:** `money:changed`, `police:wanted`, `radio:*`, `audio:voice-*` (כתוביות), `mission:*`, `core:mode`, `core:saved`, `player:district`, `weather:changed`, `garage:*`, `business:*`.
- **api:**
  `toast(text, {ms, kind:'info'|'ok'|'warn'})` · `subtitle(who, text, ms)` · `showObjective(text)` · `hideObjective()` ·
  `setMarker(id, {x,z,kind,label,color?})` · `removeMarker(id)` · `markers() → [...]` · `setGps({x,z}|null) → bool` ·
  `phoneMessage(from, text, {app?})` · `openPhone(app?) → bool` · `closePhone() → bool` · `openMap() → bool` · `closeMap() → bool` · `isOpen() → 'phone'|'map'|'menu'|null` ·
  `choice(id, question, [options]) → void` (התשובה באירוע `ui:choice`) · `fade(toBlack:boolean, ms)`.
- **נתונים:** `data/ui/phone.json` (אפליקציות, אייקונים כנתיבי ציור — מהמחצבה PHONE_APPS/PI), `data/ui/strings.json` (טקסטים קבועים, אופציונלי).
- **גיבוי:** קיים — HUD בסיסי (כסף, כוכבים, שעה, רדיו, מהירות, מטרה, הודעות, כתוביות, השהיה); בלי טלפון ומפה.
- **גמור:** כל הנ"ל ברמת סעיף 15.4 · עובד ב-1280×720 עד 2560×1440 · אפשר לשחק עם מקלדת בלבד · כל טקסט בעברית ו-RTL נכון (מספרים LTR).
- **ביצועים:** עדכון DOM ≤ 10 פעמים בשנייה · ≤ 0.5 מ"ש לפריים · מיני־מפה ≤ 1 מ"ש (קנבס, 10Hz).

### 12.13 טבלת האירועים המלאה (מי פולט · מי מאזין בדרך כלל)
| אירוע | פולט | מאזינים עיקריים |
|---|---|---|
| core:ready / core:mode / core:saved / core:loaded / core:system-fallback | core | ui, audio, כולם (render-fallback) |
| clock:hour / clock:phase | core | economy, traffic, render, audio |
| settings:changed | core | render, audio, ui |
| weather:changed / render:quality | render | audio, ui, city, world |
| world:loaded | world | — |
| city:ready / city:prop-broken | city | police, missions, audio |
| vehicle:* | vehicles | audio, police, missions, traffic, ui |
| player:* | player | missions, ui, audio, police |
| traffic:signal / traffic:hit / transit:arrived / scene:event | traffic | police, missions, audio |
| mission:* / story:* / job:* / activity:* / race:* | missions | ui, audio, economy |
| money:changed / garage:* / business:* / economy:unlocked | economy | ui, audio, missions |
| police:* | police | ui, audio, missions, traffic |
| radio:* / audio:* | audio | ui, missions |
| ui:* | ui | missions, core, audio |

## 13. הנתונים

### 13.1 world.json (בעלים: מחולל העיר — `tools/worldgen/`)
`data/world/world.json`; אם גדול — חלקים `world_0.json`, `world_1.json` … (כל אחד ≤ 1.3 מ"ב, ציון ≤ 20). שתי צורות שהליבה יודעת לטעון (`ctx.data.parts('world/world')`):
(א) `world.json` עם `parts: ['world_1.json', …]` — החלקים נטענים וממוזגים (חלק בצורת המחולל `{part, of, data}` — ממוזג ה-`data`; כמו `mergeWorldPart` ב-src/shared/worldload.js); (ב) רק `world_0.json`, `world_1.json` … ברצף.
**מיזוג:** מערכים מתחברים (למשל `buildings` של כל חלק), אובייקטים מתמזגים לעומק (`roads.nodes` + `roads.nodes`), ערך פשוט — האחרון גובר. לכן כל חלק = אותו מבנה עם חלק מהרשימות.
```
{
  meta: { seed, size:[4000,4000], units:'m', version },
  terrain: { seed, params:{...} },        // heightAt(x,z) ב-src/shared/terrain.js — דטרמיניסטי, אותו קוד במחולל ובמשחק
  water: { sea:[[x,z]...] | [[[x,z]...]...], river:[[x,z]...], lakes:[[[x,z]...]...] },   // מצולעים
  districts: [{ id, name, style, poly:[[x,z]...] }],     // style: downtown|oldtown|marina|suburbs|hills|port_airport|sports|island|rural
  roads: {
    classes: { highway:{width,lanes,speed}, avenue:{...}, street:{...}, lane:{...}, dirt:{...} },   // width במטרים, speed בקמ"ש
    nodes: [{ id, x, z, kind:'junction'|'roundabout'|'end', signal:bool }],
    edges: [{ id, a, b, cls, pts:[[x,z]...], lanesF, lanesB, name, bridge:bool }]   // pts כולל את a ו-b בקצוות
  },
  blocks: [{ id, district, poly }],
  buildings: [{ id, block, district, poly:[[x,z]...], h, floors, style, use, brand? }],
  poi: [{ id, kind, name, x, z, heading, radius? }],       // המזהים — 13.3
  rail: { loop:[[x,z]...], stations:[{ id, name, x, z }] },
  bus: { loops:[{ id, name, edges:[edgeId...], stops:[{ id, name, x, z }] }] },
  paths: { planes:[...], ships:[...], ferry:[...] },        // מסלולים קבועים לתפאורה: [[x,y,z]...] או [[x,z]...]
  spawns: { player:{x,z,heading}, parked:[{x,z,heading}] },
  props: { trees:[[x,z,type]...], lamps:[[x,z]...], billboards:[{x,z,heading,brand}] }
}
```
**מוסכמות (חובה למחולל):** כיוון לפי 12.0 סעיף 6 (רדיאנים, 0 = צפונה/‎-Z, עם כיוון השעון). מצולעים — בלי לחזור על הנקודה הראשונה בסוף. מספרים מעוגלים ל-0.1 מ'. גובה הים: 0; `heightAt` < 0 — מתחת למים. שמות בעברית.
**הבודק:** world נכשל על world.json לא תקין → עובר לגיבוי (קרקע אפורה) והמשחק עולה.

### 13.2 נתונים לכל מערכת
| מערכת | קבצים | בעלים |
|---|---|---|
| world | data/world/world*.json, src/shared/terrain.js | מחולל העיר |
| render | data/render/atmosphere.json | render |
| city | data/city/styles.json, data/brands/* | city (המותגים — מהמחצבה) |
| vehicles | data/vehicles/models.json | vehicles |
| player | data/player/character.json | player |
| traffic | data/traffic/config.json | traffic |
| missions | data/story/*.json + SCHEMA.md · data/activities/*.json | סוכן התוכן · missions |
| economy | data/economy/econ.json | economy |
| police | data/police/config.json | police |
| audio | data/voices/* (QUEUE.json, הקלטות) · data/audio/voices.json | סוכן הקולות · audio |
| ui | data/ui/phone.json, data/ui/strings.json | ui |

כל קובץ נתונים: JSON תקין, ≤ 1.3 מ"ב, ציון ≤ 20; תוכן מקודד (בסיס 64, נתיבי לוגו) — דרך nv_encode (המפענח בקוד של המערכת). רק סיומות json/txt/bin/b64/nv נכנסות לבנייה (vite.config.js); `.md` לא.

### 13.3 מזהי המקומות (POI)
garage_turbo · mega_motors · radio_station · city_square · city_hall · archive · hospital · police_hq · fire_station · mall · old_town_market · promenade · beach · marina · port_gate · port_containers · airport_terminal · airport_runway · stadium · racetrack · hills_lookout · hills_road_top · river_bridge_suspension · island_bridge · island_harbor · lighthouse · ring_road_north · ring_road_south · gas_station_1..4 · shipwreck_site
(התיאורים — בהנחיות המשותפות של סבב 1. מיקומים משוערים לגיבוי — src/systems/world/pois.js.)

## 14. 8 נקודות הצילום הקבועות
בכל אבן דרך: `npm run build && node tests/shots/shots.mjs` — 16 צילומים (יום ולילה) לתיקייה מחוץ למאגר (TC3D_SHOTS). מה שלא ברמת סעיף 15 — חוזר.
המיקום יחסי ל-POI (‏dx מזרחה, dy מעל הקרקע בנקודת המצלמה, dz דרומה; ‏y= — גובה מוחלט מעל מים), כך שהנקודות נכונות גם כשהמחולל מזיז מקומות. ההגדרה המלאה: `tests/shots/shots.json`.

| # | id | מה רואים | המצלמה (מ־) | מבט אל | FOV | יום | לילה |
|---|---|---|---|---|---|---|---|
| 1 | s1_skyline | קו הרקיע של מרכז העסקים מעל הנהר | river_bridge_suspension ‎(-70, 36, 40) | city_square ‎(0, 45, 0) | 55 | 17:36 | 22:00 |
| 2 | s2_promenade | הטיילת, הדקלים, החוף והמפרץ בשעת זהב (מבט צפונה לאורך הטיילת) | promenade ‎(-6, 3, 70) | promenade ‎(-70, 2, -260) | 60 | 18:24 | 21:30 |
| 3 | s3_oldtown | סמטה בעיר העתיקה ליד השוק (סמטת הכובעים): קשתות, אבן, גגות אדומים, המגדלים בסוף | old_town_market ‎(-35, 1.7, 123) | old_town_market ‎(20, 5, 96) | 62 | 11:00 | 22:00 |
| 4 | s4_hills | כל העיר מהתצפית בגבעות | hills_lookout ‎(-25, 30, 20) | city_square ‎(0, 30, 0) | 36 | 16:00 | 23:00 |
| 5 | s5_lighthouse | הגשר לאי והמגדלור (מעל המים, צפונית לגשר) | island_bridge ‎(100, y=34, -60) | lighthouse ‎(40, 12, 10) | 30 | 09:30 | 21:00 |
| 6 | s6_port | עגורנים ומכולות בנמל | port_containers ‎(60, 30, -80) | port_containers ‎(-100, 10, 20) | 58 | 13:00 | 22:00 |
| 7 | s7_chase | מצלמת המשחק מאחורי הרכב בכביש הטבעתי (2.5 שניות נסיעה מזרחה, בנתיב הימני — 5.5 מ' ממרכז הכביש) | ring_road_north, כיוון הכביש | — | 60 | 15:00 | 22:00 |
| 8 | s8_downtown | שדרות העצמאות בגובה עיניים — מגדלי זכוכית משני הצדדים | city_square ‎(50, 1.7, 118) | city_square ‎(32, 40, -300) | 65 | 12:00 | 22:00 |

## 15. תנ"ך העיצוב — "ריאליזם מסוגנן" ים־תיכוני
צורות נקיות, פרטים מעטים ומדויקים, תאורה ואווירה מצוינות. הכול נוצר בקוד (Canvas/three) — בלי קובצי תמונה.

### 15.1 הפלטה
| תחום | צבעים |
|---|---|
| חזיתות | לבן חם `#F4F1EA` · שמנת `#EFE6D2` · חול `#E6D3B3` · אבן ירושלמית `#D9C7A3` · אוקר (הדגשה) `#C98E4B` |
| גגות — העיר העתיקה | טרקוטה `#B5523B` · `#C0643F` · כהה `#9E4430` |
| מרכז העסקים | זכוכית כחולה `#3E6E8E` · כחול עמוק `#2F5873` · מסגרות `#C9D3DA` · בטון בהיר `#CFCBC4` |
| ים ומים | טורקיז רדוד `#3FC1C9` · אמצע `#1E8FA6` · עמוק `#0E5470` · קצף `#F2FBFA` · נהר `#2B7F8F` |
| קרקע וצמחייה | חול חוף `#E8D5A9` · דשא `#7FA65A` · דשא יבש (גבעות) `#B8A86A` · אורן `#3F6B3A` · דקל `#4E7F3C` · סלע `#9C9284` |
| כבישים | אספלט `#34373B` · רטוב `#1F2226` · קו לבן `#EDEDE6` · קו צהוב `#F2C230` · מדרכה `#BDB6A8` · אבן שפה `#D6D0C3` |
| שמיים | זניט ביום `#4A90D9` · אופק `#BFE3F5` · שמש בשעת זהב `#FFB46B` · דמדומים `#F08A5D` → `#6B4C8A` · לילה `#0B1424` · ירח `#CFE3FF` |
| אורות בלילה | פנס נתרן (עתיקה, פרברים) `#FFB35C` · LED (מרכז) `#E8F0FF` · חלונות חמים `#FFD9A0` (60%) · קרים `#CFE6FF` (40%) · הגשר התלוי `#FFE3A3` · מגדלור `#FFF4C2` |
| רכבים | אדום `#C8312B` · כחול `#2F7FD1` · לבן פנינה `#F1F1EE` · שחור `#15181C` · כסף `#AEB4BA` · צהוב טורבו `#F5B700` · ירוק ים `#1F8A70` · כתום `#E06A1A` · בורדו `#6E1F2B` · טורקיז `#2AA6B8` · אפור כהה `#4A4F55` · שמנת `#E9DFC8` |
| מותג טורבו | זהב `#FFE08A` · כחול `#62C8F4` (כמו בממשק) |

### 15.2 התאורה (לפי השעה; השמש זורחת במזרח 06:00, שוקעת במערב 19:00)
| זמן | שמש (גובה, צבע, עוצמה) | שמיים ואווירה | חשיפה | bloom |
|---|---|---|---|---|
| זריחה 05:30–07:30 | 0–15°, `#FFB98A`, 1.2 | ערפל ורדרד דליל | 1.0 | 0.6 |
| יום 07:30–17:00 | עד 72° בצהריים, `#FFF4E5`, 3.0 | שמיים כחולים, אובך קל באופק, צללים חדים־רכים | 0.9 | 0.35 |
| **שעת זהב** 17:00–18:45 | 25°→3°, `#FFB46B`, 2.4 | שמיים חמים, צללים ארוכים, ניגוד גבוה — **המראה המרכזי של המשחק** | 1.0 | 0.6 |
| דמדומים 18:45–20:00 | מתחת לאופק | שמיים כתום→סגול, האורות נדלקים ב-19:00 | 1.15 | 0.9 |
| לילה 20:00–05:30 | ירח `#CFE3FF`, 0.25 | כחול כהה, חלונות ופנסים זוהרים, השתקפויות על הכביש | 1.25 | 1.2 |
- **צללים:** CSM לפי האיכות (12.2), רכים (PCF), הטיה נכונה בלי "אקנה". **ערפל עומק:** FogExp2, צבע = צבע האופק; בהיר 0.00035, עננים 0.0006, גשם 0.0012, ערפל 0.003.
- **גשם:** עננים אפורים `#8A96A0`, אספלט כהה ×0.6 וחלק (roughness 0.15) עם השתקפות, טיפות כחלקיקים קרובים למצלמה, ברקים בסערה.
- **טון:** ACESFilmic, sRGB. ויגנט עדין (0.25). בלי עיוות כרומטי ובלי טשטוש תנועה חזק.

### 15.3 החומרים
| חומר | הגדרה (three) |
|---|---|
| אספלט | Standard, roughness 0.9 (רטוב 0.15), טקסטורת Canvas: רעש עדין + סדקים, סימונים כגאומטריה/דקאל |
| חזיתות | Standard, roughness 0.85, חלונות בטקסטורת Canvas (אטלס לסגנון), בלילה — emissive לפי מפה (חלק מהחלונות דולקים, אקראי דטרמיניסטי) |
| זכוכית מגדלים | Standard, metalness 0.9, roughness 0.08, envMap מהשמיים — משקפת שקיעה |
| גגות רעפים | Standard, roughness 0.8, דוגמת רעפים בקנבס |
| צבע רכב | Physical, clearcoat 1, clearcoatRoughness 0.05, metalness 0.5, roughness 0.35, envMap |
| כרום / זכוכית רכב | metalness 1 roughness 0.15 / זכוכית כהה `#0F161D` מבריקה (רואים רק צללית נהג) |
| צמיגים, פלסטיק | roughness 0.95 / 0.7 |
| מים | Shader משלנו: גלי Gerstner (2–4), נורמלים מרעש, פרנל, השתקפות שמיים, צבע לפי עומק (רדוד → עמוק), קצף בחוף |
| צמחייה | Lambert/Standard פשוט, Instanced, מעט רוח בקודקודים |
- **טקסטורות:** רק מ-Canvas בזמן ריצה; ≤ 1024² בדרך כלל, אטלסים ≤ 2048²; מיפמפים; anisotropy 4–8. טקסט עברי על שלטים — Canvas 2D עם `direction='rtl'`.
- **עקביות:** קנה מידה אמיתי (דלת 2.1 מ', קומה 3.2 מ', נתיב 3.5 מ'). כל רובע — 2–4 סגנונות בניין, לא יותר.

### 15.4 הממשק
- **סגנון:** "זכוכית כהה" — רקע `rgba(10,20,29,.62)` עם טשטוש 14px, קו `#ffffff20`, פינות 14px, צל רך. האסימונים: `src/ui/theme.css` (`--tc-*`). אין צבעים קשיחים בקוד הממשק.
- **צבעים:** טקסט `#F3F7FA` · משני `#9FB0BD` · זהב `#FFE08A` · כחול `#62C8F4` · הצלחה `#63D99A` · אזהרה `#FFD166` · סכנה `#FF6D6D`.
- **גופן:** Rubik / Assistant / Heebo (מערכת), מספרים ב-LTR. גדלים: 12/14/16/22/34.
- **פריסה (RTL):** למעלה מימין — כסף וכוכבים · למעלה משמאל — שעה, מזג אוויר, רדיו · למטה מימין — מד מהירות וניטרו · למטה משמאל — מיני־מפה עגולה (180px) · למעלה במרכז — מטרת המשימה · למטה במרכז — כתוביות (שם הדובר בזהב) · הטלפון עולה מלמטה מימין (360×640).
- **תנועה:** 180–250 מ"ש, `cubic-bezier(.2,.8,.2,1)`. אייקונים — Canvas/CSS (לא SVG ולא תמונות).
- **מסך טעינה:** הלוגו "טורבו סיטי" (מהמחצבה — 009a/009b), פס התקדמות כחול→זהב.

## 16. בדיקות, כלים וספריות

### 16.1 הכלים (הפקודות)
| פקודה | מה |
|---|---|
| `npm run dev` | שרת פיתוח (data/ מוגש מהמאגר; `TC3D_DATA=<dir>` — תיקיית נתונים אחרת, גם לבנייה) |
| `npm run build` | בנייה ל-dist/ (‏data/ מועתק, data/manifest.json נוצר) |
| `npm run check` | `tools/check_build.mjs`: כל קובץ ≤ 1.3 מ"ב, אין תמונות, nf_score ≤ 20 לכל קובץ טקסט (חתיכות ~160 ק"ב; קובץ קטן — יחסית לחתיכה). החיבור של כולם — אזהרה (‎--strict-joined — כישלון) |
| `npm run smoke` | `tests/smoke/smoke.mjs`: בונה, מגיש, פותח ב-Chromium, מחכה לעלייה, אין שגיאות בקונסול, נהיגה, ‏?test דטרמיניסטי, יציאה/כניסה, שמירה/טעינה, גיבוי בכוח, כשל מכוון. צילומים ל-TC3D_SHOTS |
| `npm run shots` | `tests/shots/shots.mjs`: 8 נקודות הצילום, יום ולילה |
| `npm test` | build + check + smoke |
| `node tools/serve.mjs dist 4173` | הגשה מקומית |

### 16.2 מצב בדיקה — `?test`
הסימולציה לא רצה לבד (רק `step`), האחסון בזיכרון, המקלדת האמיתית כבויה (`&keys` — פועלת), `&run` — לולאה רגילה. פרמטרים: `seed=N` · `tod=H` · `fallback=all|id,id` · `fail=id` (כשל ב-init) · `failrun=id` (כשל ב-update בצעד 30) · `nosave`.
`window.__TC3D`: `step(n) → state` · `state()` · `render()` · `statuses()` · `errors()` · `api(id)` · `events(n)` · `emit(type, payload)` · `input.hold/release/tap/clear(action)` · `save(slot)` / `load(slot)` · `setTime(h)` · `settings.get/set` · `fps()`.
`state()` = `{tick, t, tod, day, paused, systems:{id:status}, <id>: snapshot()}`. בדיקה של מערכת: `tests/<id>/*.mjs` (Playwright על dist דרך serve.mjs, כמו smoke).

### 16.3 הספריות (מוצמדות ב-package.json, נבדקו בסינון בסבב 1)
| ספרייה | גרסה | ציון (חתיכה גרועה) | הערה |
|---|---|---|---|
| three | 0.187.0 (r187) | 14.2 | קובץ נפרד `three-*.js` (מתפצל ל-2 כשמשתמשים בהרבה) |
| three/examples (Sky, CSM) | 0.187.0 | 7.0 | `three-addons-*.js` |
| postprocessing | 6.39.6 | 12.5 | `postfx-*.js`. תואם three עד 0.187 — **לא לעדכן three בלי לבדוק** |
| three-mesh-bvh | 0.10.0 | 13.9 | `bvh-*.js` |
| simplex-noise | 4.0.3 | 0 | `libs-*.js` |
| earcut | 3.2.4 | 0 | |
| ngraph.graph / ngraph.path | 20.1.2 / 1.6.1 | 0 | |
| mitt | 3.0.1 | 0 | |
| vite (פיתוח) | 8.3.8 | — | rolldown; הפיצול ב-vite.config.js (`codeSplitting.groups`) |
| playwright (פיתוח) | 1.63.0 | — | תואם ל-Chromium המותקן (/opt/pw-browsers) |
כל הספריות יחד: כל קובץ ≤ 20 (המרבי 14.2). כשהכול מחובר לקובץ אחד — חתיכה אחת 22.8 (בגלל הצפיפות של מילים כמו beer/disco/model בקוד של three) — לכן הקבצים מתפרסמים **בנפרד**, לא מחוברים.
