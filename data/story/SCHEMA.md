# מבנה נתוני הסיפור — טורבו סיטי 3D

מערכת המשימות **מונעת־נתונים**: כל העלילה, משימות הצד והדיאלוגים נמצאים בקובצי JSON בתיקייה הזאת, והקוד רק מריץ אותם.
אין כאן קוד ואין כאן החלטות עיצוב של המערכת עצמה — רק החוזה בין הנתונים לבין מנוע המשימות.

## הקבצים

| קובץ | מה יש בו |
|---|---|
| `chapters.json` | 6 הפרקים: מזהה, שם, תקציר, צבע, הקובץ של המשימות, רשימת המשימות, ושורת הרדיו של סוף הפרק |
| `missions_ch1.json` … `missions_ch6.json` | 30 המשימות (5 בכל פרק), עם כל הדיאלוגים |
| `side.json` | משימות צד: עבודות (משלוחים, אמבולנס, מונית, גרירה, צילומים), 8 מירוצים, 10 קפיצות, 40 דפי יומן |
| `characters.json` | הדמויות: שם, תפקיד, צבע, סמל, "קול משחק" לסינתיסייזר, וקול Gemini עם הנחיית סגנון |
| `../radio/mordechai.json` | שורות השדרן לפי אירועים |
| `../radio/stations.json` | 3 התחנות, עם הנחיות למלחין |
| `../voices/QUEUE.json` | תור ההקלטות — כל השורות שצריך להקליט |

## יחידות ומקומות
- מטרים. ‏X מזרחה, ‏Z דרומה, העיר 0–4000 בשני הצירים (ראו world.json).
- **מקום** הוא אחד משניים:
  1. **מזהה POI** מהטבלה המשותפת (`garage_turbo`, `hospital`, `marina` …) — מחרוזת.
  2. **נקודה משוערת**: `{ "x": 1480, "z": 1760, "approx": true, "near": "old_town_market", "label": "מגדל השעון" }`.
     `approx: true` אומר שמחולל העיר (או המנוע בזמן הטעינה) צריך להצמיד אותה לנקודה הקרובה המתאימה (כביש, מדרכה, רציף) — עדיף באזור של `near`.
- מקומות מיוחדים בתבניות צד: `random_street` (רחוב אקראי ליד השחקן), `random_roadside` (שוליים של כביש ראשי).

## שורת דיאלוג
```json
{ "id": "m04.07", "char": "mordechai", "text": "בוקר טוב טורבו סיטי!…", "note": "בשידור" }
```
- `id` — **ייחודי בכל הפרויקט**; הוא גם המפתח של ההקלטה ב-QUEUE.json. אחרי שהוקלט — לא משנים מספור. שורה חדשה מקבלת מספר חדש בסוף (למשל `m04.21`).
- `char` — מזהה מ-characters.json. `note` (רשות) — הערת במה: "בטלפון", "בשידור", "אבא של הילדה" וכו'.
- תבנית המזהים: משימות `mNN.NN`; שדרן `radio.<קטגוריה>.NN`; צד `side.<סוג>.NN.<intro|done|fail>.N`, ‏`side.race.NN.<intro|win|lose>.1`, ‏`side.stunt.NN.1`, ‏`side.photo.NN.<intro|done>.1`.

## קבוצת שורות (talk)
```json
{ "kind": "call", "lines": [ …שורות… ] }
```
`kind`: ‏`call` (שיחת טלפון — מסך הטלפון), ‏`msg` (הודעה באפליקציה של ריבי), ‏`radio` (בשידור/בקשר — מסך הרדיו), ‏`scene` (שיחה פנים אל פנים או ברכב — כתוביות).

## משימה
```json
{
  "id": "m04", "chapter": 1, "order": 4, "name": "גרירה בכביש הטבעתי", "giver": "mordechai",
  "summary": "…",
  "brief": {"where": "השוק", "vehicles": ["כל רכב"], "keys": [["Q", "מבט לאחור"]]},   // רשות: כרטיס המשימה, כשהשלבים מספרים דבר לא נכון (רכב שעוד לא נבנה, יעד שרק באמצע)
  "start": { "after": ["m03"], "delay": 30, "at": "garage_turbo", "time": "morning", "weather": "storm", "requireMoney": 1000 },
  "intro": { "kind": "call", "lines": [ … ] },
  "steps": [ …שלבים… ],
  "reward": { "money": 250, "unlock": ["jobs:tow"] },
  "done": [ …פעולות… ],
  "fail": { "kind": "call", "lines": [ … ] }  // בשורש המשימה. "on": ["time"] — רק בסיבות האלה (time, damage, race, lost, busted, wrecked…), "steps": ["m23.s2"] — רק בשלבים האלה
}
```
- `start.after` — המשימות שחייבות להסתיים קודם. `delay` — שניות אחרי שהתנאים מתקיימים. `at` (רשות) — סמן המשימה על המפה; בלי `at` המשימה מתחילה בשיחה/הודעה.
- `start.time` (רשות): ‏`dawn` / `morning` / `noon` / `afternoon` / `evening` / `night` — המשחק מקדם את השעון אם צריך. `start.weather` (רשות): ‏`storm` / `storm_ending` — מזג האוויר בזמן המשימה.
- `start.clock` (רשות): קצב השעון בזמן המשימה. 0.15 — לילה שלא נגמר באמצע.
- `requireMoney` (רשות) — המשימה לא נפתחת עד שיש לשחקן הסכום.
- `reward` — מה השחקן מקבל בסיום (מוצג במסך הסיום). `done` — הפעולות שרצות בסיום (ושם גם השורות של סוף המשימה).
- `police: false` (רשות) — בלי משטרה בזמן המשימה (חירום, מרוץ). חוזרת לבד בסיום, בכישלון ובטעינה.
- `start.nextDay: true` — המשימה מתחילה ביום הבא, גם אם השעה כבר מתאימה.
- `stage: "<מפתח>"` על שלב, או `type: "scene"` — במה של פרקים 5–6 (actions/stage.js).
- `roadblock` (רשות) — מחסום אמיתי בעולם לכל אורך המשימה: `{x, z, heading, count, gap, car}` — ניידות חונות לרוחב הכביש (m23: "הגשר לאי סגור"). נמחקות בסוף המשימה.
- `fail` (רשות) — שורות כשהמשימה נכשלת; אחרי כישלון אפשר לנסות שוב מתחילת המשימה (או מהשלב האחרון — החלטה של מנוע המשימות).

## שלב
כל שלב: `{ "id": "m04.s2", "type": "...", "hint": "הטקסט שמופיע למעלה במסך", ... }`.
שדות משותפים (רשות):
- `say` — קבוצת שורות שמושמעת בתחילת השלב.
- `onDone` — פעולות בסוף השלב. `failSay` — שורות כשהשלב נכשל.
- אירועי ביניים: `onPickup`, ‏`onHalfTime` (חצי מהזמן עבר), ‏`onMid` (באמצע הדרך), ‏`onDamage` (פגיעה ראשונה), ‏`onLead`/`onBehind` (מירוץ — עלייה להובלה / ירידה), ‏`onBridge`, ‏`onTooClose`/`onTooFar` (מעקב/מרדף), ‏`onFar`, ‏`onStarUp`/`onStarDown` (משטרה). כל אחד — קבוצת שורות, מושמעת פעם אחת.
- `vehicle` — הרכב שחייבים להיות בו (`pickup_old`, `tow_truck`, `race_car`, `ambulance`…); ‏`enterVehicle` — השלב נגמר כשנכנסים לרכב הזה; `onFoot: true` — ברגל.
- `timeLimit` / `time` — זמן בשניות. `maxDamage` — אחוז נזק מרבי (למטען או לרכב). `fragile: true` — מטען עדין (נזק נספר מכל מכה).
- `tips` — מזהי הדרכה (`tip.accelerate` …) שהממשק מציג.
- `minigame`, ‏`cinematic`, ‏`interact` — רמזים למערכות אחרות (התקנה במוסך, צילום קולנועי, ידית במגדלור, צילום).
- `stealth: true` (ב-`drive_to` עם `onFoot`) — קטע "בשקט": המטרה על המסך מוסיפה "בשקט"; אין מנגנון גילוי (המשימה לא נכשלת בגללו).
- `passenger: "<char>"` — דמות שנוסעת עם השחקן בשלב הזה (לכתוביות ולשיחה ברכב). לא משנה את תנאי הסיום.
- `lesson: true` (ב-`follow`) — שיעור: המטרה מחכה כשמתרחקים, ואין כישלון על קרבה או מרחק.

### סוגי השלבים
| type | שדות | נגמר כש… |
|---|---|---|
| `drive_to` | `poi` או `at`, `radius`, (`timeLimit`, ‏`timePer` — שעון לפי אורך הדרך: `{mps, spare, min, max}`) | השחקן בתוך הרדיוס |
| `deliver` | `pickup`, `dropoff`, `cargo` (טקסט, או `passenger` / `patient` / `tow`), `time`, (`fragile`, `maxDamage`, `blockers`) | המטען הגיע ליעד בזמן ובנזק המותר. `cargo: "tow"` — גרירה; `passenger`/`patient` — נוסע במושב |
| `race` | `route` (רשימת מקומות — נקודות ביקורת לפי הסדר), `laps`, `rivals` [{`char`, `car`/`boat`, `skill` 0–1, `label`}], `mustWin`, (`timeTarget`, `boat`) | חציית הקו — ראשון (`mustWin`) או מתחת ל-`timeTarget` |
| `chase` | `mode`: ‏`escape` (לברוח) / `pursue` (לרדוף); `stars` (1–5, משטרה); `until`: ‏`lose_stars` / `stop` / `reach`; `target` {`car`/`boat`, `route`, `spawnNear`, `flee` (`"alleys"` — בורח בסמטאות ובכבישים הצרים)}; `maxDistance`; `startDist` (pursue: המטרה מחכה עד שהשחקן קרוב מזה, ברירת מחדל 150 מ'; "רחוק מדי" נספר רק אחרי היציאה) | escape — הכוכבים נעלמו (או הגעה ל-`poi` ב-`reach`); pursue — המטרה נעצרה. נכשל אם המרחק > `maxDistance` |
| `follow` | `target` {`car`, `route`, `char`}, `minDist`, `maxDist`, `detectTime`, `sayAt` ([{`near` מקום, `r` רדיוס \| `at` 0–1 מהמסלול, `say` שורות}] — שורה כשהשחקן מגיע למקום) | המטרה הגיעה לסוף המסלול. נכשל אם קרוב מ-`minDist` יותר מ-`detectTime` שניות, או רחוק מ-`maxDist` |
| `collect` | `items` [{`id`, `poi` או x/z, `label`, `say`}], (`time`, `onFoot`, `winch`) | כל הפריטים נאספו |
| `stunt` | `at`, `minSpeed` (קמ"ש), `landAt` (מקום + `radius`), או `minDist` (מטרים) | קפיצה שעומדת בתנאים |
| `boat_to` | `poi`, `radius`, `boat`, (`waves`: ‏`calm`/`storm`, `maxDamage`) | הגעה בסירה |
| `talk` | `kind`, `lines` | כל השורות הוצגו |
| `wait_time` | `seconds` או `until` (`night` …), (`skippable`, `at`, `radius` — ברירת מחדל 18, `installTo` — ב-`minigame: install`: תפקיד הרכב שמקבל את השדרוג) | הזמן עבר (מותר לנהוג בינתיים) |

## פעולות (בשדה `done` ובשדות `onDone`)
| do | שדות | מה עושה |
|---|---|---|
| `msg` | `lines` | הודעה באפליקציה |
| `call` | `lines` | שיחת טלפון |
| `radio` | `lines` | מרדכי (או מישהו אחר) בשידור/בקשר |
| `money` | `amount` (יכול להיות שלילי — קנייה) | כסף |
| `unlock` | `what` | פתיחה: `phone_app`, ‏`garage_save`, ‏`garage_upgrades`, ‏`jobs:delivery|taxi|tow|ambulance|races|photo`, ‏`journal_pages`, ‏`stunts`, ‏`vehicle:tow_truck|boat_motor|race_car|classic_eagle`, ‏`poi:marina_pier`, ‏`lighthouse_on`, ‏`free_roam_after_story` |
| `set_flag` | `flag`, `value` (ברירת מחדל true) | דגל בשמירה. דגלים בשימוש: `chapter_done` (מספר), `storm` (true/false — מזג האוויר), `team_named`, `shuki_joined`, `shmuel_joined`, `shabtai_joined`, `legend_heard`, `logbook_found`, `half_map_1`, `half_map_2`, `island_saved`, `story_complete` ועוד |

## משימות צד (side.json)
- `jobs.<סוג>`: ‏`template` — איך בונים משימה (סוג שלב, מאיפה לאן, נוסחת זמן `base + perMeter × מרחק`, נוסחת תשלום); ‏`variants` — טקסטים (`intro`/`done`/`fail`) ומטען. המשחק בוחר וריאנט אקראי בלי חזרה עד שכולם נוצלו.
- `jobs.photo.spots` — 12 צילומים למרדכי: מגיעים למקום ולוחצים "צלם" (`interact: "photo"`).
- `races` — 8 מירוצים של שוקי (`kind`: ‏`sprint` / `circuit` / `drift`); ‏`rivals` — מספר יריבים; `unlockAfter` — המשימה שאחריה המירוץ נפתח.
- `stunts` — 10 קפיצות: `at`, ‏`minSpeed`, ‏`minDist`, ושורת רדיו כשמצליחים.
- `journal` — 40 דפים מיומן "הנשר": `near` (POI), ‏`hint`, ‏`text`. נפתח אחרי m11. כל הדפים — פרס ורכב מיוחד.

## הדמויות (characters.json)
`gameVoice` — "קול משחק" (הקול שעובד תמיד, בלי הקלטות): `pitch` הרץ, ‏`range` חצאי טונים, ‏`rate` הברות לשנייה, ‏`wave` (sine/triangle/square/sawtooth), ‏`vibrato` 0–1, ‏`pattern` (צורת המנגינה של המשפט), ‏`timbre` (תיאור).
`geminiVoice` + `style` — להקלטות (כל דמות — קול אחר). הקול של מרדכי: Puck (החלטת הבעלים).

## תור ההקלטות (QUEUE.json)
`{ key, char, voice, style, text, status: "todo"|"done"|"skip", prio, src, note? }` — לפי סדר חשיבות: פרק 1 (prio 1), השדרן (2), פרקים 2–6 (3–7), משימות צד (8).
בפרסומות של השדרן `text` במקור כולל `{brand}`; בתור נכנס `voiceText` — הנוסח בלי שם המותג (השם מופיע רק על המסך).

## פעולות אמיתיות (גרסה 2, סבב 3 — docs/v2/MISSIONS_REAL.md)
כל מה שמשימה אומרת — קורה ונראה. המקש: "פעולה" (`ACTIONS.action` ב-core/input.js — F אחרי החלפת המקשים). הקוד: `src/systems/missions/actions/` (real.js, props.js); התנוחות של יוסף: `player.setAction` (player/action_pose.js).

| שדה / סוג | איפה | מה קורה |
|---|---|---|
| `prop` | `deliver` | החפץ מצויר במקום האיסוף. נוסעים, יוצאים, מרימים (F), מעמיסים לרכב (רואים אותו ברכב), נוסעים, פורקים ומניחים. שדות: `kind` (מ-props.js: `parcel` + `shape`/`brand`/`size`/`fragile`, `sign`, `sack`, `generator`, `gear`, `speaker`, `briefcase`, `paper`…), `label`, `count` או `items` (כמה חפצים שונים), `heavy`/`small` (התנוחה), `dropLabel`, `handTo` (דמות שמקבלת ביד), `wall` (ליד הקיר), `install` {seconds, label, done} (אחרי ההנחה — מחזיקים F: תולים/מחברים), `from: "hand"` (החפץ כבר ביד מהשלב הקודם) |
| `board` | `deliver` | דמויות עולות לרכב ויורדות ביעד: `["shmuel","menashe"]` (דמויות הסיפור) או `[{id, look}]` (דמות כללית מ-jobs/fx.js LOOKS — רק גברים, בחורים וילדים) |
| `taxi` | `deliver` (`cargo: passenger`) | הנוסע מחכה, נכנס לרכב ויוצא (jobs/taxi.js). `story: true` — בלי מונה ובלי שכר מונית (התשלום של המשימה) |
| `handoff` | `talk` | חפץ עובר מיד ליד בסוף השיחה: `{from, to, prop, keep, label, spawn}`. `from`/`to` — מזהה דמות או `yosef`; `to` שווה ל-`from` — רק מראים (המעטפה של גדעון); `spawn` — מראה כללי למי שמקבל (הרופא באי) |
| `pose` | `talk` עם `interact` | תנוחה בלחיצה (m30: `pull` — מושכים את הידית) |
| `companion` | `drive_to` (`onFoot`) | דמות הולכת לצד יוסף (m16: יעקב) |
| `prop` (+ `items[i].prop`) | `collect` | החלקים מצוירים בעיר; לכל אחד — נוסעים, מרימים ומעמיסים (m27). `winch` — הכבל יורד והתיבה עולה לסירה (m20) |
| `inspect` | סוג שלב | `{at | on:"missionCar", prop, act, reveal, open, take, lines, cam, reach}`: ניגשים ברגל, F — מצלמה קרובה, יוסף מתכופף/מסתכל, משהו מתגלה (`reveal`/`open` של החפץ), ואז השורות. `prop.table` — על שולחן. `take` — לוקחים חלק ביד |
| `install` | סוג שלב | `{at | on:"vehicle", side, seconds, pose, prop, tool, helper, label, where, effect, consume, installTo, lines}`: מחזיקים F — פס התקדמות, תנוחת עבודה, המצלמה מהצד; העוזרים עומדים ליד. `effect`: `fuel`, `upgrade`; `consume`: `cargo`/`placed`; `installTo` — מה שנבנה הופך לרכב של התפקיד; `lines` — אחרי העבודה |

אירוע לכל פעולה: `mission:action {id, step, action, prop}` (pick/load/unload/place/give/install/inspect/take/receive/board/alight/winch/show). מצב לבדיקות: `missions.realState()`. הבדיקה: `tests/missions/real_actions.mjs`.

## צמיחת המוסך בסיפור
- `byStage` בשורה: `{"id","char","text","byStage":{"4":{"id","char","text"}}}` — בהשמעה נבחרת הגרסה של השלב הגבוה ביותר שהמוסך הגיע אליו (לכל גרסה מזהה והקלטה משלה).
- `name` בשורה של `client`: מי מדבר באמת (הדייג, הרופא). מוצג בכתובית ובטלפון במקום "לקוח".
- `missions_growth.json` — משימות הפתיחה של כל שלב (g2–g5, `kind: growth`). `start.growth` — השלב שצריך (מערכת growth של מכונה 28, האירוע `growth:stage`; בלי המערכת — הדגל `growth_stage`), `start.after` — משימת הסיפור שלפני.
