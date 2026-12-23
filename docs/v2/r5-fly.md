# r5-fly (מכונה 74) — השחקן טס: מסוק ומטוס קל

## החוזה (למכונה 75 ולמשימות)
`ctx.api('vehicles').air` — הפירוט המלא בראש `src/systems/vehicles/air/index.js`.

כלי טיס הוא רכב רגיל עם `spec.kind === 'air'`: אותו `vid`, ואותם `vehicles.get / setColor / saveState / object3d`, `player.enter / exit`. הוא **לא** ב-`vehicles.types()` (לא מופיע במוסך, בתנועה ובאולם התצוגה).

| מה | איך |
|---|---|
| סוגים | `air.types()` → `heli_light` (מסוק קל, R44), `plane_light` (מטוס קל). `air.spec(type)`: שם, מידות, מהירות, אגרת שכירות (250 / 200), רישיון (LIC-16 / LIC-14), צבעים |
| מנחתים | `air.pads()`, `air.pad(id)`: `airport_heli`, `airport_ga`, `runway_09`, `runway_27`, `hospital`, `sky_tower`, `sail_hotel`, `home` (רמות 7–8, אחרת null). מנחת נוסף: `air.registerPad({id, name, kind, x, z, y?, r?, heading?})` |
| הצבה | `air.spawn(type, padId או {x, z, heading, alt?}, {color})` → vid, או null כשהמנחת תפוס או לא קיים |
| כניסה ויציאה | `air.enter(vid)` → true או סיבה · `air.exit()` → `{ok, why, pad}` · במשחק: E |
| רישיון ובעלות | `air.setGate(({vid, type}) => true או 'סיבה')` — נבדק בכל כניסה |
| מצב | `air.state(vid)`, `air.current()`, `air.mode()` / `setMode('easy' או 'real')` |
| תיקון והחזרה | `air.recover(vid, padId?)` |
| כלי הטיס של מועדון הטיסה | מחכים בשדה התעופה. `air.setClub(false)` מכבה, כש-75 מציבה כלי טיס משלה |
| אירועים | `air:enter`, `air:exit`, `air:takeoff`, `air:land` {pad, vs, hard}, `air:crash`, `air:recovered`, `air:mode`, `air:gate` |

## נלקח מהמשחק הקודם
- `074zv_flight.js` (FLY): המקשים (W/S, ‏A/D, ‏Shift עולה, רווח יורד, E יוצא), האגרות, הרישיונות, ריחוף עם ייצוב, הזדקרות.
- `014_A4_A3_H0_p279.js` (AC-HL-01) ו-`067` (AC-PR-01): המידות.

## מה השחקן מקבל
- מסוק ומטוס של מועדון הטיסה מחכים בקצה המזרחי של שדה התעופה (מסומן במפה). הרישיון, השכירות והקנייה: מכונה 75.
- המקשים: Shift עולה, רווח יורד, W/S קדימה ואחורה (במטוס: גז), A/D פנייה, E כניסה ויציאה, F על הקרקע מחליף מצב קל / אמיתי, C מצלמה ותא טייס, P טלפון.
- מצב קל: עוזבים הכול והמסוק מרחף, המטוס שומר גובה; הנחיתה רכה לבד; לפני בניין מאטים או פונים. מצב אמיתי: תנע, הזדקרות, נחיתה קשה ונזק.
- לוח טיסה, סימון המנחתים והיעד בתוך הנוף, הדרכה בשלוש הטיסות הראשונות, צל על הקרקע, אורות ניווט ופנס נחיתה.
- מנחתים: שדה התעופה, גג בית החולים, מגדל הרקיע (מנחת חדש, ~150 מ'), מלון המפרש והבית. בגבוהים יוצאים אל המרפסת ויורדים במעלית.
- לכל כלי תחושה משלו: `air/feel.js`.

## הקבצים
`src/systems/vehicles/air/`: ‏index (החוזה), fly (פיזיקה), feel, pads, camera, hud, shadow, models + mesh_* + cockpit_air. ‏`src/shared/flight_view.js` — מצב הגובה המשותף; המדידות: `r5-fly/perf.md`.

## בדיקות
`node tests/air/air.mjs [heli plane pads crash save six mission]`, `tests/air/above.mjs`, `tests/air/perf.mjs`.

## פתוח
- לא נבדק על מחשב אמיתי.
- בגובה עדיין יותר קריאות ציור מאשר ברחוב ברוב המקומות. הצעד הבא: לאחד אריחים רחוקים לרשתות גדולות.
- המסכים בתא של ארבעת כלי החנות קבועים (לא זזים עם הטיסה); ברוח ובשחף השעונים חיים.
- נוסעי הרכבת נבנים בצעד אחד גם בנסיעה ברכב ליד תחנה (לא נמדד).
