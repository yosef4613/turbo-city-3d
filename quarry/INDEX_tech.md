# חומר הגלם הטכני מהמשחק הקודם — quarry (סבב 1)

כל קובץ כאן הוא **מודול ES עצמאי**: בלי תלות בקוד הישן, בלי `window`, בלי עטיפות. הכול **במטרים אמיתיים** (בוטלו ההגדלה ×1.125 והקנה 10 פיקס׳ = 1 מ׳).
המקור — `~/old/src/parts/` (קריאה בלבד); החילוץ נעשה אוטומטית (node), כך שהמספרים והקוד זהים למקור, חוץ מהשינויים שמסומנים בכל קובץ.
הצירים שלנו: Y למעלה, X מזרחה, Z דרומה; לכלי רכב — החרטום ל-‎−Z וימין ל-‎+X.

## vehicles/ — כלי הרכב, הסירות והמטוסים
| קובץ | מה יש | המקור |
|---|---|---|
| `cars.js` | `CAR_T` — 61 דגמים: אורך, רוחב, גובה, בין הסרנים, בליטות, אורכי מכסה המנוע / השמשה / הגג / השמשה האחורית / תא המטען, גבהים (קצה המכסה, קו החלונות, זנב, מרווח), קוטר הגלגל, הדלתות (מ׳ מהזנב). `CAR_REF` (הרכב האמיתי שהוא הייחוס), `CAR_NAME`, `DESIGN_T` / `DESIGN_M` (סגנון הפנסים, הגריל, מכסה המנוע, הפרטים), `PAINTS`, `SPECIAL_PAINT`, `FLEET_REAL`, `GVAN_DETAIL` (הטנדר של סבא — מיקומי הפרטים והמטען). `carDims(id)` — שורה מוכנה, מותאמת למידות האמיתיות. | 063a (R70.T), 011 (FLEET_REAL, VD_T, VD_M, PAL), 012b–e |
| `boats.js` | `BOAT_T` — 24 סוגים (מידות, גובה הסיפון, צורת הגוף, צבעים); `boatOutline(type)` — קו הסיפון; `BOAT_PARTS` — חלקי המבנה של 3 הסירות (כל הדגמים־משנה) במטרים. | 074b (BOAT34: T, outline, build) |
| `planes.js` | `TYPES` (14 מטוסים), `LIV` (4 עטיפות), `NOSE`, `fusShape`, `fusP`, `face`, `build()` — הגאומטריה התלת־ממדית המקורית; `planeMesh(id, liv)` → מערכי משולשים לשלושה.js (Float32Array: position, color) + צמיגים ורגליים. כ-8,000 משולשים למטוס, ~90 מ"ש. | 067 (541–651), 068 (עד buildRaw) |
| `index.js` | `CAR_PICK` — 12 הדגמים הפרטיים, `SERVICE_PICK` — 7 כלי שירות, וכל הייצוא. | — |

**הבחירה:** עירונית VH-HB-03 · משפחתית VH-SD-02 · ג׳יפ VH-SU-06 · טנדר VH-PK-02 · ספורט VH-SP-01 · מכוניות־על VH-SP-05 "טריז" ו-VH-SP-06 "שביט" · רכב שטח VH-SU-02 · מיניוואן VH-MV-02 · יוקרה VH-PR-02 · חשמלית VH-SD-06 · **הטנדר הישן VH-GV-01** (פרק 1: "זאב מחכה עם הטנדר הישן").
שירות: מונית VS-TX-01 · ניידת VS-PL-01 · אמבולנס VS-AM-01 · כבאית VS-FR-01 · **אוטובוס BUS-01 (שורה חדשה — במקור לא הייתה)** · משאית VS-DL-02 · גרר VS-TW-01.
סירות: `motor`, `yacht`, `fish`. מטוסים: AC-NB-01 (aurelia), AC-MW-01 (sunbeak), AC-TP-01 (skyline).

```js
import { carDims, CAR_PICK, planeMesh, BOAT_PARTS, boatOutline } from './quarry/vehicles/index.js';
const d = carDims('VH-SP-05');        // {L, W, H, wb, of, hood, ws, roof, …, wd, door:[…], design:{…}, type, name}
const m = planeMesh('AC-NB-01', 'aurelia');  // geometry.setAttribute('position', new BufferAttribute(m.position, 3)) …
```
שימו לב: `planeMesh` — `side: DoubleSide` ו-`computeVertexNormals()`; בסירות — המרה (x, y, z) → (y, z, −x).

## audio/ — השמע, על AudioContext משותף אחד
| קובץ | מה יש | המקור |
|---|---|---|
| `bus.js` | `createAudioBus(ctx)` — TCAUDIO: 4 ערוצים (master, music, voice, sfx), עקומה v^1.6, השתקה, שמירה. | 074za |
| `sfxlib.js` | `ONE` (34 צלילים קצרים), `LOOP` (16 לולאות: engine, car, boat, traffic, train, waves, wind, rain, crowd, jet…), `engineParams(kmh, ev)` — 5 הילוכים → סל״ד → תדר. מועתק כמו שהוא. | 074s (SFXLIB) |
| `mixer.js` | `createSfx(ctx, {dest})` — TCSFX בתלת־ממד: `setListener(pos, forward, up)`, `play(name, p, {pos, ref, max})`, `loop(key, name, p, {pos})`, `hook(f)`, `tick()`. PannerNode לכיוון; העוצמה לפי מרחק — העקומה של המקור; תקרה 24 קולות, עדיפויות, 0 לולאות זומבי. | 074s (TCSFX) |
| `composer.js` | `createComposer(ctx, {dest})` — TCSND: 22 כלים, רקעים, אפקטים, `compose` / `build` / `play` / `playNow(spec, {len, loop})`. | 029a |
| `songs.js` | `makeSong('turbo'|'classic'|'simcha', seed, len)` — שיר חדש מכל זרע (אינסופי), `JINGLE`, `STATIONS`. **חדש.** | — |
| `voice.js` | `gameVoice(ctx, text, {pitch, rate, timbre, v, dest})` — "קול משחק": הברות רכות בסולם פנטטוני עם פורמנטים של תנועות, ירידה במשפט ועלייה בשאלה; `VOICE_PRESETS` לכל 13 הדמויות. **חדש.** | — |
| `index.js` | `createAudio(ctx)` → `{bus, sfx, music, say(text, who)}` — הכול מחובר. | — |

```js
const ctx = new AudioContext();                 // בלחיצה הראשונה של השחקן
const A = createAudio(ctx);
A.sfx.hook(() => A.sfx.loop('player', 'engine', engineParams(kmh), { sub: 'player' }));
setInterval(() => A.sfx.tick(), 100);
A.sfx.setListener(camPos, camForward);
A.music.playNow(() => makeSong('turbo', seed++, 90), { len: 90, loop: true });
A.say('בוקר טוב טורבו סיטי!', 'mordechai');
```

## world/ — יום ולילה, מזג אוויר, כלכלה (חוקים ומספרים, בלי ציור ובלי עונות)
| קובץ | מה יש | המקור |
|---|---|---|
| `daynight.js` | `CLOCK` (0.5 דקת משחק לשנייה — יממה = 48 דקות; התחלה 07:00), `createClock()`, `sunTimes()` (05:45 / 19:30), `skyAt(min)` → night / warm / phase, `veils()` (צבעי האווירה), **`sunDir(min)` — כיוון השמש (חדש; השקיעה מעל המפרץ במערב)**. | 074d, 070 |
| `weather.js` | `createWeather({seed})`: משבצות של 3 שעות, מעבר של שעה וחצי, `atAbs(H)` / `at(day, hour)` / `forecast` / `force(kind)`; `createVisual().tick(dt, H)` — מעבר של ~6 שנ׳, כביש רטוב (20 / 70 שנ׳), windGain, waveGain. מצבים: clear, cloudy, rain, wind, **fog (חדש — ערפל בוקר)**, ו-`VISIBILITY` (מ׳) לערפל של three.js. | 074c, 074e |
| `econ.js` | `PROPS_ALL` (23 העסקים), **`BUSINESSES` — 10 שנבחרו, כל אחד עם POI**, החזר השקעה, קופה של 3 שעות, מכירה 75%; דרגות (0/300/900/2000/4000 XP, ‎+5%‎); `payFor(rate, time)`; **`JOBS` — 5 העבודות**; `UPGRADES` (מנוע ‎+4.5%‎, אחיזה ‎+5.5%‎, בלמים ‎+7%‎ לרמה, 5 רמות, המחירים), `upgradeMul()`. | 074v_econ, 027, 028, 074v_econ2_tow |

## ui/ — הטלפון, הממשק, מסך הטעינה והלוגו
| קובץ | מה יש | המקור |
|---|---|---|
| `styles.js` | `CSS` (‏#playerHud, ‏.hudBox, ‏#toast, הכפתורים, כל הטלפון, ו-ui7a) + `injectStyles(document)`; `TC_COLORS` (7 הצבעים), `STATUS_COLORS`, `BASE`, `PHONE_COLORS`. | 001, 002, 074zd_ui7a (CSS בלבד) |
| `phone.js` | `ICONS` (13 של המקור + radio, msg, card, home — כנתונים), `drawIcon` / `drawAppTile` (קנבס), `PHONE_APPS` (12 לגרסה 1), `PHONE_APPS_OLD`, `buildPhone(document, opt)` — הטלפון של המקור ב-DOM. | 028 (274–281), shell.html |
| `loading.js` | `createLoading(opt)` — מסך הטעינה: כרטיסי טיפים מאוירים, קו הרקיע בלילה, הלוגו, פס התקדמות לפי שלבים. | 009c |
| `logo.js` + `logo_data.js` | `mountLogo(el, {fps})`, `makeLogo(k)`, `logoReady()`; `tcNv64` — המפענח. הנתונים: 620 ק"ב. | 009b, 009a |

## בדיקה
- `tools/quarry_check/audio.html?auto` — מנוע ב-0–160 קמ״ש וחשמלי, רכב שעובר במרחב, 5 צלילים, 3 קולות משחק, ג׳ינגל ו-20 שנ׳ של "קול טורבו". מחזיר `window.__report` (שגיאות, שיא היציאה, מה הושמע). `?fast` — 6 שנ׳.
- `tools/quarry_check/ui.html` — הטלפון, הפס העליון, כל האייקונים והלוגו החי; `?loading` — מסך הטעינה.
- הדפים צריכים שרת (מודולים): לדוגמה `python3 -m http.server` משורש המאגר.

## שינויי שמות (בשביל הסינון)
`#phoneBody` → `#phoneMain`; במטוסים: סוג החלק `body` → `hull`, ‏`model` → `mk`; בעיצוב הרכבים: ‏`bar` → `line`, ‏`slot` → `slit`, ‏`bars` → `ribs`, ‏`rollbar` → `rollcage`, ‏`pushbar` → `pushguard`; מסך הטעינה: המראה `strip` → `band`, המחלקה `.bar` → `.prg`; תופי המלחין: `'groove'` (= `'dance'`).
