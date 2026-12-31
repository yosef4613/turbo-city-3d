# פרק 9: איך כותבים משימה (מכונה 135)

התכנון: `r9-around.md`. השורות: `r9-ch9_lines.md`. הבדיקה של התשתית: `node tests/missions/ch9_kit.mjs`.

## קבצים
| מה | איפה |
|---|---|
| נתונים | `data/story/missions_ch9_{a,b,d,e}.json` — a: ‏135, b: ‏134, d: ‏168, e: ‏169. מבנה כמו `missions_ch8.json`. קובץ או משימה שעוד לא קיימים — מדלגים |
| במות | `src/systems/missions/actions/st9_<שם>.js` → `export const STAGES = { m44_drift: seen(driftStage) }`. **נטען לבד.** קובץ בנייה משלו (`ch9`), רק למשימות של הפרק |
| כלים | `./st9_kit.js` — גם כל מה שב-`st7_kit.js` (‏`tools`, `glow`, `smooth`…) וב-`ch56_kit.js` (‏`dist`, `clamp`, `groundY`…) |

לא עורכים: `ch56.js`, ‏`stage.js`, ‏`engine.js`, ‏`chapters.json`, ‏`map9.js`. חסר משהו — לכתוב ל-135.

## הנתונים
```json
{ "id": "m44", "police": false, "chapter": 9, "order": 2, "name": "האי שהוא עץ", "giver": "elyakim", "summary": "…",
  "start": { "after": ["m43"], "group": "map9", "at": { "x": 0, "z": 0, "label": "המזח" }, "time": "afternoon", "clock": 0.15 },
  "steps": [ { "id": "m44.s1", "type": "show", "stage": "m44_drift", "hint": "…", "at": { "x": 0, "z": 0, "label": "…" }, "lines": [ ], "talk": { "far": { "kind": "scene", "lines": [ ] } } } ],
  "reward": { "money": 3600 } }
```
- `group: "map9"` — עד שלוש פתוחות יחד, לפי הסדר. השחקן בוחר ציור בדף, או פשוט נוסע אל אחד מהסימנים. m52: ‏`"after": ["m43", "m51"]`.
- תמיד `start.at`: הדמות (`giver`) מחכה שם, ומי שעוצר לידה מתחיל. בלי `bridge`.
- הדף עם הציורים נפתח לבד אחרי כל משימה. **הציור נצבע לבד** כשהמשימה הושלמה; אין פונקציה לקרוא לה.

## מלווים
```js
import { crew, pic, tools, seen, DAY } from './st9_kit.js';
const C = crew(k, { on: ['elyakim', 'yoni'] });   // בכניסה לבמה. גם 'shimon'
C.park('yoni', { x, z, h });  // עומד במקום קבוע ('walk: true' — הולך לשם)
C.free('yoni');               // שוב עם יוסף. C.free() — כולם
C.hide('yoni'); C.show('yoni', at); C.where('yoni'); C.ready(); // ready — כולם יושבים, אפשר לנסוע
const P = pic(k, 'm44');      // הציור של המשימה בפינה. P.color() ברגע הגילוי, P.gone()
```
- **ברכב:** נכנסים ויורדים לבד. **ברגל:** הולכים אחרי יוסף, ומי שנשאר מאחור (מעלית, קפיצה) מופיע לידו.
- **בסירה:** אותו דבר, אבל הבמה חייבת לבקש סירה: `k.st.req = { boat: true }`. בלי זה המנוע עוצר את השלב ושולח את השחקן למזח.
- **על סיפון, בקרון או במקום זז אחר:** `C.hide(id)`, ואז `k.npc(id, at)` ו-`k.N.follow(id, () => ({ vid, lx, ly, lz, lh, stand: true }))` (כמו ב-`st7_lift.js`), או `{ x, y, z, heading, state }`. בסוף `k.N.follow(id, null)` ו-`C.show(id)`.
- **בתוך חדר (`rooms`):** ‏`C.hide()` ושמים אותם כאנשים של החדר (`addPerson`). `crew` לא נכנס למבנים.

## מה כל במה חייבת
- `reopen: true`, ‏`save()` שמחזיר נתונים, וקריאה שלהם מ-`k.st.stgData` בבנייה — כמו ב-`st8_*.js`. נקודת ביניים נשמרת כש-`k.st.phase` מתחלף.
- `target()` בכל רגע, `objective()` כשההוראה משתנה, ו-`help()`.
- אי אפשר להיתקע: ניסיון חוזר מהשלב, ואחרי שני כישלונות מקלים.
- מחזירים שליטה, מצלמה ותנוחה ב-`exit()`.
- בלי נשים ובנות מעל גיל 6, לא בשבת, בלי בנייה או טעינה של פנים בזמן נהיגה, ובלי לשנות `castShadow`, מספר אורות או tone mapping.
- שורות חדשות: `node tools/voices_sync.mjs --write`.

## דגלים משותפים
`eagle_square` — הנשר עומד בכיכר (134, סוף m52). ‏`map9_pick`, ‏`map9_small` — של התשתית.

## להריץ משימה אחת
```js
missions.start('m44', { force: true, cut: true })   // בבדיקה; __st7 — הבמה הפעילה (?test)
```
