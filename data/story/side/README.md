# סיפור צד — מבנה הקובץ (מכונה 79; כותבות עליו גם 80 ו-87)

קובץ אחד = סיפור אחד: `data/story/side/<שם>.json`. **נטען לבד** — אין רשימה לעדכן. קוד מיוחד (רק אם אין ברירה): `src/systems/missions/sidestories/act_<שם>.js` עם `HANDLERS` / `HOOKS` / `WORLD` (story_tools.md §0), גם הוא נטען לבד.
דוגמה שרצה: `key.json`. בדיקת מבנה לכל הקבצים: `node tests/missions/side_schema.mjs`. משחק אוטומטי מההתחלה עד הסוף, בכל דרך: `node tests/missions/side_play.mjs --only=key`.

```json
{
  "id": "key", "name": "המפתח שנשכח", "giver": "ss_yotam", "summary": "שורה אחת לכרטיס",
  "cast": { "ss_yotam": { "name": "יותם", "voice": "Leda", "style": "הנחיית הקלטה", "gameVoice": { "pitch": 260 }, "look": { … כמו ב-npc_looks.json … } } },
  "start": { "after": ["m05"], "at": "old_town_market", "hours": [7, 20],
             "hook": { "char": "ss_yotam", "shout": { "id": "ss_key.00", "char": "ss_yotam", "text": "…" } } },
  "intro": { "kind": "scene", "lines": [ … ] },
  "steps": [ … ],
  "outro": { … }, "reward": { "money": 300 }, "rewards": [ { "if": "who=boy", "money": 500 } ],
  "done": [ … ],
  "world": [ … ]
}
```

- **`id`** — קצר, באנגלית. במנוע המשימה נקראת `ss_<id>`. מזהי השלבים והדגלים מקבלים את הקידומת לבד. **מזהי השורות כותבים מלא:** `ss_<id>.01` (המפתח של ההקלטה).
- **`cast`** — דמויות חדשות של הסיפור. גברים, בחורים וילדים בלבד. `geminiVoice` נקרא כאן `voice`. דמות נשית: `"voiceOnly": true`, בלי `look` — קול, טלפון או טקסט. מזהה: `ss_<שם>`. אפשר להשתמש גם בדמויות הקיימות.
- **`start.hook`** — איך הסיפור פוגש את השחקן: `char` + `shout` (דמות שמנופפת וקוראת לו; ניגשים ברגל — מתחיל), או `prop` (חפץ שזוהר; ניגשים — מתחיל). `start.at` — מזהה מקום, `{x,z,h}`, או `{x,y,z,h}` בתוך חדר. `hours` — רק בשעות האלה.
- **שלבים** — כל הסוגים שב-SCHEMA.md וב-story_tools.md (`talk`, `take`, `put`, `give`, `search`, `open`, `peek`, `hide`, `inspect`, `install`, `deliver`, `drive_to`, `follow`, `race`…), ועוד:

## החלטה — `choice`
```json
{ "type": "choice", "flag": "who", "q": "מה עושים עם המפתח?", "objective": "החלט",
  "options": [ { "id": "boy", "label": "לתת ליותם", "lines": [ … ] }, { "id": "owner", "label": "להחזיר לבעלים", "if": "knows", "lines": [ … ] } ] }
```
- בלי `at` — חלון עם 2–3 תשובות, בלי שעון. עם `at` בכל אפשרות — הולכים אל אחת מהן ולוחצים F (עדיף כשאפשר: החלטה שעושים, לא תפריט).
- הבחירה נשמרת בדגל `flag`.

## בתוך מבנה — `room` (בלי קוד)
המבנים: archive, cityhall, expo, fire, hospital, hotel, lighthouse, marina, market, mega, museum, palmhotel, police, port, radio, twins, ותחנות הדלק. הקואורדינטות וה-id של החדרים — בקובץ המבנה `src/systems/city/rooms/<שם>.js` (`storeys`, `people`, `actions`, `anchors`). ‏`[x, z, yaw]` במטרים: z שלילי = פנימה, ‏yaw ‏0 = פנימה, ‏PI = אל הכניסה.
```json
{ "type": "room", "room": "fire", "name": "תחנת הכיבוי", "hint": "היכנס לתחנת הכיבוי", "inside": "מצא את ארונית תשע",
  "people": [ { "char": "ss_yotam", "room": "gear", "at": [-13.4,-4.9,-1.4] }, { "char": "ss_elhanan", "use": "chief" } ],
  "props": [ { "id": "locker", "prop": { "kind": "locker", "num": "9" }, "at": [-16.5,-5.9,1.57], "y": 0, "room": "gear" } ],
  "acts": [ { "at": [-15.5,-6.3], "room": "gear", "text": "לסובב את המפתח", "hint": "נסה את המפתח בארונית", "sec": 2.6, "doing": "המנעול חורק", "pose": "turn", "sfx": "clank", "open": "locker", "lines": [ … ] } ] }
```
- `acts` קורות לפי הסדר; כל אחת — מקום מסומן ו-F. `lines` אחרי הפעולה; המצלמה עוברת לדובר לבד (או `shot`). כל השדות: בראש `sidestories/act_room.js`.
- `use` — דמות שכבר חיה במבנה מקבלת תפקיד וקול. `take` / `put` — חפץ מהחדר ליד / מהיד לחדר. `show` / `hide` / `open`. `hidden: true` — חפץ שמופיע רק אחר כך.
- `auto: true` — קורה לבד. `group: "a"` — פעולות סמוכות בכל סדר (חקירה). **`pick: "who=boy"`** — פעולות סמוכות חלופיות: החלטה שעושים בהליכה ובידיים. `choice` בתוך פעולה — חלון.
- כמה שלבי `room` רצופים באותו מבנה — ממשיכים בלי לצאת.
- סימן בעולם בתוך מבנה: `{ "npc"|"prop": …, "room": "fire", "in": "gear", "at": [x,z,yaw], "y": 1.2, "if": "done", "say": […] }`.
- לבדוק מאיזה צד עומדים מול דלפק: המקום של פעולה קיימת של המבנה באותו דוכן הוא הצד הנכון.

## הסתעפות — `if`
על שלב, על שורה, על פעולה (`done`, `onDone`), על אפשרות, על פרס ועל סימן בעולם:
`"key"` · `"!key"` · `"who=boy"` · `"who!=boy"` · `["a","!b"]` · `{"any":["a","b"]}` · `"done"` (הסיפור הושלם) · `"@done:m10"` · `"@now:evening"`. דגל אחר: `{ "do": "set_flag", "flag": "knows" }`.

## סימן בעולם — `world`
מה שעומד במקום בזמן הסיפור, ומה שנשאר אחריו לתמיד (גם אחרי שמירה וטעינה). כל רשומה — דבר אחד:
```json
{ "npc": "ss_yotam", "at": {"x":1500,"z":1800,"h":1.2}, "if": "done", "gesture": "wave", "say": [ {שורה}, {שורה} ] },
{ "prop": { "kind": "sign", "text": "תיקונים אצל סבא", "w": 1.8 }, "at": …, "up": 2.2, "if": ["done","who=boy"] },
{ "car": "muscle", "color": 2052008, "at": …, "if": "done" },
{ "npc": "ss_baruch", "at": …, "steps": ["s2","s5"] },
{ "code": "clock_late", "if": "!done" }
```
`steps: [מ-, עד]` — רק בשלבים האלה. `at` של מזהה מקום מקבל גם `off: [ימינה, קדימה]`: ‏`{"poi":"archive","off":[2,0]}`. `solid: [רוחב, עומק]` — לא עוברים דרכו.
חפצים: `actions/props.js`, `actions/kit_props.js`, `sidestories/act_props.js`.

## כללים
התחלה שמושכת, תפנית, החלטה אחת לפחות, וסוף שמשאיר סימן שונה לכל החלטה. לא "סע לשם וקח חבילה". 5–9 דקות. `hint` עד 55 תווים, בציווי. שורה — עד 140 תווים, שפה נקייה.
השחקן עוצר סיפור ב-G פעמיים (או כשמתחילה משימה אחרת) וממשיך מאותו שלב; כמה סיפורים פתוחים יחד.

### תוספות לשלב `room`
- בשלב: `away: ["boyL"]` — אנשים של המבנה שמפנים את הבמה עד סוף השלב.
- בפעולה: `mutual: ["ss_a", "ss_b"]` — שתי דמויות מדברות זו עם זו ולא עם יוסף · `back: { char, lines: [מזהי שורות] }` — עומד עם הגב בשורות האלה · `linger: 2.5` — מבט בלי מילים, עם `shot`. פעולה עם `sec` ועם `shot` מצולמת גם בזמן העבודה.
- בשורה: `shot` — צילום לשורה אחת · `stand: { char, at }` — הדמות מסתובבת או עוברת מקום כשהשורה מתחילה.
- ב-`people`: אותה דמות פעמיים עם `if` שונה — עוברת מקום כשהדגל משתנה (`sit: true` — מתיישבת).
- שיחת טלפון בנסיעה: `sayAt: [{ "at": 0.1, "kind": "call", "lines": […] }]` ולא `say`, כדי שהטלפון יצלצל אחרי שיוצאים לדרך.
