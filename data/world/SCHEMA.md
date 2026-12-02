# world.json — מבנה העולם של טורבו סיטי 3D

הקבצים נוצרים ב-`node tools/worldgen/index.mjs` (זרע קבוע 7310 → אותה עיר תמיד; בסוף רצות הבדיקות). לא עורכים אותם ביד.
אחרי האכלוס רץ `tools/worldgen/fixups.mjs` — תיקונים נקודתיים לרשת הכבישים (צמתים חסרים, צומת על גדת הנהר, לולאה מנוונת, שוליים במים, פנסים על גשרים). המזהים של צמתים וקשתות יציבים: חדשים נוספים רק בסוף (חריג אחד: קשת שהוסרה — הקשת האחרונה עוברת למקומה).

## הקבצים והחלקים
- `world.json` — הקובץ הראשי. בו `parts: ["world_1.json", …]`.
- כל חלק: `{ part, of, data }`. כל מערך בתוך `data` **מצורף (concat)** למערך באותו נתיב בקובץ הראשי (למשל `data.buildings`, `data.blocks`, `data.props.trees`). אובייקטים מתמזגים.
- הטעינה: `loadWorld(fetchJson)` ב-`src/shared/worldload.js` (או `mergeWorldPart(world, part)` לכל חלק).
- כל קובץ ≤ 1.3 מ"ב, ציון סינון ≤ 20.

## יחידות וצירים
- מטרים. **X מזרחה, Z דרומה, Y למעלה.** העיר: X ו-Z מ-0 עד 4000. פני הים: 0.
- נקודה: `[x, z]` (עשירית מטר). גובה הקרקע **לא נשמר** — מחשבים `heightAt(x, z)` מ-`src/shared/terrain.js` (אותו קוד במחולל ובמשחק).
- **כיוון (heading):** ברדיאנים, `0` = צפון (‎-Z), גדל **עם כיוון השעון** (`π/2` = מזרח, `π` = דרום, `3π/2` = מערב). טווח `[0, 2π)`. וקטור הכיוון: `(sin h, -cos h)`.
- מזהים מספריים (צמתים, קשתות, בלוקים, בניינים) הם האינדקס במערך.

## meta
`{ seed, size:[4000,4000], units:'m', version, axes, generator }`

## terrain
`{ seed, params:{ seed, seaLevel, riverLevel, size, hills:[{x,z,h,r}], flats:[id…], source } }` — הפרמטרים לתיעוד בלבד; הגובה מחושב בקוד המשותף.
בקוד המשותף: `heightAt(x,z)`, `isWater(x,z)`, `inSea`, `inRiver`, `onIsland`, `riverInfo(x,z)` (`{d, s, hw, edge}`), `gradAt`, `coastSigned`, `noise2`, `fbm`.

## water
- `sea` — מצולע הים (כולל שטח מחוץ למפה במערב, עד x=-4000, כדי שהים יימשך לאופק). האי הוא חור בו.
- `island` — מצולע האי (יבשה בתוך הים).
- `river` — מצולע הנהר (מזרח → מערב, נשפך למפרץ). רוחב 54–104 מ׳.
- `lakes: []`, `seaLevel: 0`, `riverLevel: 0.3` (פני המים בנהר — מישור אחד).

## districts
`[{ id, name, style, poly }]` — נבדקים **לפי הסדר**, המצולע הראשון שמכיל את הנקודה קובע; האחרון (`rural`) מכסה את כל המפה.
| id | style | שם |
|---|---|---|
| island | island | האי |
| downtown | downtown | מרכז העסקים (רשת) |
| oldtown | oldtown | העיר העתיקה |
| marina | marina | המרינה והטיילת |
| port_airport | port_airport | הנמל ושדה התעופה |
| sports | sports | קריית הספורט |
| hills | hills | הגבעות |
| suburbs | suburbs | הפרברים (כל פנים הטבעת שאינו רובע אחר) |
| rural | rural | השדות והחורש |

## areas (תוספת)
`[{ id, kind, name, poly }]` — שטחים בלי בניינים רגילים. `kind`:
`park` (פארקים, פארקי הנהר), `plaza` (כיכר העיר, כיכר השוק, התצפית), `sand` (רצועת החול), `airfield` (גדר שדה התעופה), `runway`, `taxiway`, `apron`, `yard` (חצרות המכולות), `site` (אתר של בניין ציון: קניון, בית חולים, אצטדיון), `infield` (בתוך מסלול המירוצים), `parking`, `pier` (רציפים במים), `breakwater` (שובר גלים במים).

## roads
- `classes` — `{ highway:{width:22,lanes:3,speed:90}, avenue:{16,2,60}, street:{11,1,45}, lane:{7,1,25}, dirt:{6,1,30} }`. `width` = רוחב הכביש כולו (מטר), `lanes` = נתיבים **לכל כיוון**, `speed` = קמ"ש.
- `nodes: [{ id, x, z, kind, signal, r? }]` — `kind`: `junction` | `roundabout` (עם `r` = רדיוס האי, מטר) | `end` (מבוי סתום). `signal: true` = רמזור.
- `edges: [{ id, a, b, cls, pts, lanesF, lanesB, name, bridge, bridgeType?, tag? }]`
  - `pts` — הקו המלא, כולל הקצוות (`pts[0]` = צומת `a`, האחרון = צומת `b`).
  - `lanesF` נתיבים בכיוון a→b, ‏`lanesB` בכיוון b→a. נוסעים **בימין**.
  - `bridge: true` — גשר. `bridgeType`: `suspension` (הגשר התלוי, שדרות העצמאות), `beam` (שני הגשרים של הטבעת על הנהר), `long` (גשר האי, ~324 מ׳). קצות הגשר על היבשה; גובה הסיפון — לבחירת המשחק (הצעה: עלייה מהגדות ל-8–14 מ׳ באמצע).
  - `tag`: `promenade` (טיילת הדקלים), `serpentine` (הדרך המפותלת לגבעה), `scenic` (דרך הרכס), `racetrack` (מסלול המירוצים — לולאה סגורה).
- הרשת היא **רכיב קשירות אחד**. הכביש הטבעתי מחובר לרחובות רק בצמתים מתוכננים (רמזורים).
- ‏3 גשרים על הנהר בדיוק: הטבעת (מערב), הטבעת (מזרח), שדרות העצמאות (תלוי).

## blocks
`[{ id, district, poly }]` — פאות סגורות של גרף הכבישים (על קווי האמצע של הכבישים), 400–700,000 מ"ר.

## buildings
`[{ id, block, district, poly, h, floors, style, use, brand?, poi? }]`
- `poly` — ארבע פינות (או מצולע לבניין עגול/האצטדיון). `h` = גובה כולל במטרים (כולל גג). `block` = הבלוק שמכיל את המרכז, או `null` מחוץ לבלוק סגור.
- `style`: `tower` `glass` `office` (מרכז), `stone` (עתיקה, גגות אדומים), `white` (מרינה), `house` `apartment` (פרברים), `villa` (גבעות), `warehouse` `containers` `hangar` `control_tower` `terminal` (נמל ותעופה), `hall` `stadium` (ספורט), `fisher` (האי), `farm`, ובנייני ציון: `garage` `showroom` `radio` (עם אנטנה) `civic` `hospital` `firehouse` `mall` `marina` `shed` `lighthouse` `gas`.
- `use`: `residential` | `mixed` (חנויות בקומת הקרקע) | `commercial` | `office` | `hotel` | `industrial` | `civic` | `landmark`.
- `brand: null` — מקום לשלט מותג (חזית חנות/מכולה/תחנת דלק). סוכן המותגים ממלא מזהה מותג.
- `poi` — מזהה המקום, אם זה בניין ציון.

## poi
`[{ id, kind, name, x, z, heading, building?, edge?, length? }]` — כל המזהים מהטבלה ב-r1_shared.md.
- `kind`: `place` | `fuel` | `road` | `bridge` | `water` (רק `shipwreck_site`).
- `x,z` — נקודת ההגעה: ליד הכניסה, על המדרכה, עד 25 מ׳ מכביש (שדה התעופה, החוף, השוק, כיכר העיר, המכולות, התצפית — בתוך השטח). `heading` — הכיוון אל הבניין/לאורך הכביש.
- `building` — הבניין של המקום. `edge` — הקשת הקרובה. `length` — אורך הגשר (לגשרים).

## rail
`{ elevated:true, deckHeight:9, loop:[[x,z]…], stations:[{ id, name, x, z, heading, index }] }` — לולאה סגורה אחת, מוגבהת (מעל הכבישים והנהר). `index` = הנקודה בלולאה. אין בניינים ב-9 מ׳ מהמסילה.

## bus
`{ loops:[{ id, name, edges:[edgeId…], dirs:[1|-1…], stops:[{ id, name, x, z, heading }], length }] }` — 3 קווים סגורים. `dirs[i]=1` נוסעים a→b. הקשתות רציפות וחוזרות להתחלה. התחנות בצד ימין של הנסיעה, על שפת המדרכה.

## paths
- `planes: [{ id, kind, pts:[[x,y,z]…], loop? }]` — `landing_east`, `takeoff_east`, `taxi_gate`, `city_circuit`. מסלול ההמראה: z=3600, x 950–2700.
- `ships: [{ id, kind, pts:[[x,z]…] }]` — `cargo_in`/`cargo_out` (לרציף הנמל), `cruise_pass`, `fishing`.
- `ferry: [{ id, kind, from, to, pts }]` — המרינה ↔ נמל הדייגים באי. כל מסלולי המים נבדקו שהם במים.

## spawns
- `player: { x, z, heading, note }` — ליד הטרמינל (המשימה הראשונה).
- `parked: [{ x, z, heading }]` — רכבים חונים בצד הרחוב ובחניונים.

## props
- `trees: [[x, z, type]…]` — `palm` `plane` `oak` `olive` `pine` `cypress`.
- `lamps: [[x, z, heading]…]` — הפנס פונה אל הכביש.
- `billboards: [{ id, x, z, heading, size:'large'|'medium', brand:null }]` — פונים אל הכביש.

## הבדיקות (tools/worldgen/check.mjs)
רכיב קשירות אחד · קצוות תואמים · 3 גשרים על הנהר (אחד תלוי) וגשר ארוך לאי · אין כביש רגיל במים · אין בניין שחותך כביש, במים או חופף · כל ה-POI קיימים, על יבשה וליד כביש (האונייה — במים) · מסלולי מים במים · אוטובוסים רציפים · נקודת התחלה על כביש · כיוונים בטווח · גודל קבצים · ציון סינון.
