# חנות הסירות והמעגן — מכונה 76 (ענף r5-boats, מתוך int-21)

## החוזה (למכונות 82 — הנמל, ו-85 — סירות הדיג)

### הדגמים — `src/systems/boats/catalog.js` (נתונים טהורים, מותר לייבא מכל מקום)
`MODELS` — 10 דגמים מהמשחק הקודם (074g_boatshop.js), המחירים והמפרט כמו שהם:

| id | vtype (סוג הרכב) | שם | t34 (BOAT_T) | אורך × רוחב | מעגן | מחיר |
|---|---|---|---|---|---|---|
| F-600 | `boat_f600` | דייג 600 | console | 6.0 × 2.4 | small | 6,800 |
| F-740 | `boat_f740` | ים תיכון 740 | sport | 7.4 × 2.8 | small | 13,500 |
| F-1100 | `boat_f1100` | לבנטין 1100 | fish | 11 × 3.5 | medium | 21,000 |
| J-110 | `boat_j110` | גל 110 | jetski | 3.6 × 1.3 | jet | 2,600 |
| J-180 | `boat_j180` | ברק 180 | jetski | 3.8 × 1.4 | jet | 4,200 |
| M-600 | `boat_m600` | חופית 600 | motor | 6.0 × 2.4 | small | 7,500 |
| M-650 | `boat_m650` | חץ 650 | speed | 6.5 × 2.3 | small | 11,000 |
| M-800 | `boat_m800` | אלמוג 800 | motor | 8.0 × 2.7 | small | 14,500 |
| Y-46 | `boat_y46` | אופק 46 | cruiser | 14 × 4.2 | large | 34,000 |
| Y-60 | `boat_y60` | אדמירל 60 | yacht | 18 × 4.9 | large | 58,000 |

- **mesh**: `vehicles.spawn(vtype, pose, {driver, color, custom: {stripe, up}})` — סירה מלאה שאפשר לשוט בה. דגם פשוט לרחוק: `buildShipQ(t34, …)` ב-traffic/ships_q.js (כבר קיים, 24 סוגים).
- **"שחף"** = הדגם `F-600`, **"אלבטרוס"** = `F-740` (אותן סירות כמו F3-RB-A / F3-RB-B במשחק הקודם).
- שאר כלי השיט של הנמל (אוניות, גוררות, מכמורות) — נשארים של ships_q.js / מכונה 82.

### המעגנים — `src/systems/boats/berths.js`
המזח: `pier_0` (הצפוני במרינה, x ‏840–936, z ‏1047.5–1052.5). הצד הצפוני: `BERTHS` — 10 של השחקן (`my1`–`my10`) ו-2 מעגני אורח (`guest1`, `guest2`). הצד הדרומי: `SHOW` — 10 הסירות למכירה.
`berthPose(berth, len)` · `lanePose` (מחוץ למקום) · `boardPose` (איפה עומדים על המזח) · `FUEL` · `FAIRWAY` (הדרך לים).
**מזחים pier_1, pier_2, pier_3 ומזח המעבורת פנויים למכונה 82.** מהצד הצפוני של pier_1 — רק סירות עד 8 מ', כדי שהיאכטות למכירה יוכלו לצאת.

### ה-api — `ctx.api('boats')`
| פונקציה | מה היא עושה |
|---|---|
| `spawn(model, pose, {lv, up, driver, moor, lock})` → vid | סירה חופשית (המזמין מפנה אותה ב-`vehicles.despawn`). `moor: true` — קשורה ומתנודדת על הגל |
| `guest(n, {model, lv, up, name, lock})` → key · `release(n)` | סירה קבועה במעגן אורח 1/2: נולדת ונעלמת לפי המרחק, וחוזרת לבד למקום כשיורדים לידו. `lock` — טקסט שמוצג ב-E כשאסור לעלות (לפני ששילמו) |
| `vehicleOf(key)` → vid / null · `boatOf(vid)` → {id, kind, model, name} | המרה בין סירה לרכב |
| `gear(vid)` → {rods, tools, weights, elec, model, seats} | ציוד הדיג שעל הסירה (לדיג בים) |
| `owned()` · `boat(id)` · `buy` · `sell` · `order` · `refuel` · `rename` · `tryBoat` · `endTry` | הסירות של השחקן |
| `calm(x, z)` | המים של המרינה: בלי דיג |
| `dock(key)` | לקשור עכשיו את הסירה שהשחקן בה, ולהוריד אותו למזח (מבחן, משימה) |

### חדש ב-`vehicles`
- `moor(vid, {x, z, heading, lift?, v?, lock?})` / `moor(vid, null)` — סירה קשורה: עומדת במקום ומתנודדת על `render.waveAt`, בלי פיזיקה. נהג שעולה משחרר אותה.
- `moored(vid)` · `tuneBoat(vid, {v, a})` · `setCustom(vid, {stripe, up})`.

### אירועים
`boats:bought` {id, model, berth, price} · `boats:sold` {id, model, value} · `boats:try` {model, vid} · `boats:try-end` {model, why} · `boats:sail` {id, model, vid} · `boats:moored` {id, berth} · `boats:work` / `boats:upgraded` / `boats:work-done` {id, cat, val}.

## מצב ומה הצעד הבא
- [x] החוזה, הנתונים, הכללים, השמירה, הסירות במעגנים, קנייה/מכירה/ניסיון/עבודה/דלק (לוגיקה).
- [ ] הצורה של כל דגם (עכשיו: צורות זמניות מתוחות מ-3 הסירות הקיימות).
- [ ] המזח: אצבעות, שלטים, דלפק, תחנת דלק. האפליקציה בטלפון.
- [ ] tests/sea/boats.mjs וצילומים.
