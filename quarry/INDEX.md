# quarry — חומר הגלם מהמשחק הקודם

## מותגים, קבוצות, עטיפות

רק מה שאושר (D‑626/631/666/672/673/687/706/707/709/710). בלי airlogos, בלי טיוטות. בלי קובצי תמונה: הכול נתונים + קוד קנבס.
כל קובץ ≤ 1.3 מ"ב ועובר `nf_score` (≤ 20). הנתונים נוצרים מחדש ב-`python3 tools/quarry_check/brands_extract.py` (קורא את המקורות הישנים; דטרמיניסטי).
הבדיקה: `node tools/quarry_check/brands_shot.mjs <shots>` (רשת של הכול ב-`tools/quarry_check/brands.html`), ‏`node tools/quarry_check/brands_compare.mjs <shots>` (השוואה פיקסל-פיקסל לקוד של המעצב).

### מה יש

| מה | כמה | איפה | מקור |
|---|---|---|---|
| מותגי העיר — נתיבים וקטוריים (חדים בכל גודל) | 62 (28 עם logo/poster/rear/side/wrap, 34 עם logo בלבד) | `brands/data/city_0..5.js` (~0.8 מ"ב כל אחד) | `074m_brands_data`, `074m6_brands6_data` (TCB, ‏ALPH2) |
| מותגים באיכות מלאה של המעצב — logo + sign | 24: 8 חנויות טרמינל, 8 חברות תעופה, 4 חברות מטען, 4 מקומיים | `brands/data/hq_<id>.js` (0.7–1.1 מ"ב; ‏apt-gifts בשני קבצים) | `set7_watch/next_0030/refined*/brands` (המקור המלא של `074v_brandin2`) |
| שמות המקומות (סט 12) | 471 | `brands/places.js` | `074v_signs12` (TCS12_ROWS) |
| הקבוצות — שם, תלבושת, ליגה, סמל גדול 720×720 + סמל קטן (קוד) | 16 (8 כדורגל, 8 כדורסל) | `teams/meta.js`, `teams/micro.js`, `teams/data/crest_<ID>.js` | `set7_watch/next_0430/sports.html` (TC_SPORTS) + תלבושת החוץ מ-`074f_league4` / `074zx1_bkleague` / `074f0_league8_teams` |
| עטיפות מטוסים | 24 (12 חברות × 2, סבב 3; ‏`zebrano:1` = Graphite Edition מסבב 2) + 6 פרטיים | `liveries/index.js`, `liveries/catalog.js` | `next_0730/liveries.html` (liveryPaintFactory, privateAircraftFactory: makeAtlas, getUVLayout, field), ‏`next_0630` לזברנו ב׳ |

### ה-api (מודולי ES, בלי תלות בקוד הישן)

```js
import * as brands from './quarry/brands/index.js';
brands.list({ group, type, src, part })   // → ids. group: city | civic | airport | local | airline | cargo; src: tcb | hq
brands.meta(id)    // → { id, name, nameEn?, kind (סוג עסק בעברית), type (באנגלית), group, colors:{deep,accent,light}, slogan?, parts:{logo:[w,h],...}, poi?, signs? }
await brands.load(ids?, parts?)            // import דינמי של קובצי הנתונים הדרושים בלבד
brands.draw(ctx, id, part='logo', x, y, w, h, { fit: 'contain'|'cover'|'fill', night })   // → true, או false כשלא נטען
brands.texture(id, part, w?, h?)           // → קנבס (לטקסטורה בתלת־ממד)
brands.raw(id, part)                       // הנתונים הגולמיים
// המפענחים: brands/tcb.js (dec, smooth, drawPart — נתיבי ALPH2), ‏brands/rects.js (eachRect, texture, compose, drawBoxed — מלבני Q89)
import { PLACES, placeKind } from './quarry/brands/places.js';   // שורה: [שם, מותג, צבע, סיווג, משטחי שלט, אזור במפה הישנה]

import * as teams from './quarry/teams/index.js';
teams.list('football'|'basketball'); teams.meta(id); await teams.load(ids?);
teams.draw(ctx, id, 'large'|'micro'|'auto'|'flag', x, y, w, h, { night })   // micro — בלי טעינה

import * as liveries from './quarry/liveries/index.js';
liveries.list('passenger'|'cargo'|'private'); liveries.meta(id); await liveries.load(ids?);   // id: 'aurelia:0' … ו-'ga-pearl' / 'ga-pearl:jet'
liveries.draw(ctx, id, part, x, y, w, h, { physical, night })    // part: שם משטח | 'atlas' | 'wrap'
liveries.makeAtlas(id, { resolution: 2048 })   // קנבס 2048×2560 עם ‎.uvLayout‎ (20 משטחים, רשת 4×5)
liveries.getUVLayout(res); liveries.surfaces(); liveries.surfaceInfo(name); liveries.sample(id, u, v)   // sample = TC_LIV3.field
```

הערות:
- **הקידוד:** נתיבי TCB — כמו שהם (ALPH2, כבר בלי תנועות). המלבנים של המעצב — הוחלפו תו-בתו לאלפבית Q89 (‏76 תווי ASCII בלי תנועות ובלי v, ועוד 13 לטיניים; המפענח ב-`brands/rects.js`, האלפבית ב-`brands/meta.js`). טקסט עברי — ‎`\uXXXX`‎. צבעי העטיפות — מספרים.
- **מזהים ששונו:** `barber` → `haircut`, ‏`sportsclub` → `sportscenter` (מילים שהסינון סופר); המותגים של המעצב שמתנגשים במותגי העיר — `apt-…` (apt-books, apt-hotel…); ‏`city-apt-taxi` → `airport-taxi`, ‏`city-g8-island-marina` → `island-marina`, ‏`city-c1-barn/workshop` → `village-barn/workshop`. משטחי הגוף של המטוס: `body_*` → `fuselage_*`.
- **ביצועים:** מותג hq ≈ 0.2–0.4 שנ׳ לטקסטורה בפעם הראשונה (כ-400 אלף מלבנים), ואז נשמר. כדאי `texture()` פעם אחת לכל מותג ולשמור.
- **העטיפות** הן מפת הייחוס של המעצב (מטוס 37.6 מ׳), לא UV של מודל מהמשחק. הצד השמאלי / הימני הפוכים במפה (כמו אצל המעצב) — `{physical:true}` לתצוגה. צורת המטוס (mesh) לא נכללה כאן.
- **לא נלקח:** ‏airlogos, ‏brandin (ששת המזנונים), גרסת brandin2 המוקטנת (120×96 — מטושטשת ב-512; נלקח המקור המלא שלה), ‏SYM (סמלי הקו הזמניים של הקבוצות), ‏TC_LIV3M (הסמלים המוקטנים — העטיפות מציירות מהלוגו המלא).

### רשימת המותגים (id, שם, סוג עסק) — לחולל העיר והבניינים

`type` — סוג העסק באנגלית (לבחירה לפי ייעוד הבניין); `→ poi` — המקום מהטבלה המשותפת.

**city** (44)

| id | שם | סוג עסק | type | חלקים |
|---|---|---|---|---|
| shibolet | שיבולת | סופרמרקט | supermarket | logo, poster, rear, side, wrap |
| cafe | קפה טורבו | בית קפה | cafe | logo, poster, rear, side, wrap |
| fishing | קרס וחכה | חנות דיג | fishing_shop | logo, poster, rear, side, wrap |
| mall | קניון טורבו | קניון | mall → mall | logo, poster, rear, side, wrap |
| sole | סוליה | נעליים | shoes | logo, poster, rear, side, wrap |
| flowers | פרחי השדה | פרחים | florist | logo, poster, rear, side, wrap |
| antenna | אנטנה | טלפונים | phones | logo, poster, rear, side, wrap |
| books | דף ועט | ספרים | bookshop | logo, poster, rear, side, wrap |
| eyes | משקפי המגדלים | משקפיים | optician | logo, poster, rear, side, wrap |
| dept | כלבו השדרה | כלבו | department_store | logo, poster, rear, side, wrap |
| market | שוק העיר | סופרמרקט | supermarket | logo, poster, rear, side, wrap |
| icecream | גלידת הכפר | גלידרייה | ice_cream | logo, poster, rear, side, wrap |
| table | שולחן העיר | מסעדה | restaurant | logo, poster, rear, side, wrap |
| tools | ארגז הכלים | כלי עבודה | hardware | logo, poster, rear, side, wrap |
| vine | בית מרקחת הגפן | בית מרקחת | pharmacy | logo, poster, rear, side, wrap |
| fuel | דלק טורבו | תחנת דלק | gas_station → gas_station | logo, poster, rear, side, wrap |
| bay | בנק המפרץ | בנק | bank | logo, poster, rear, side, wrap |
| cellar | מרתף הכרם | חנות יין | beverage_shop | logo, poster, rear, side, wrap |
| post | דואר טורבו | דואר | post_office | logo, poster, rear, side, wrap |
| haircut | מספרת השדרה | מספרה | haircut | logo, poster, rear, side, wrap |
| cinema | קולנוע השדרה | קולנוע | cinema | logo, poster, rear, side, wrap |
| hotel | המלון הגדול | מלון | hotel | logo, poster, rear, side, wrap |
| sportscenter | מועדון הספורט | מועדון ספורט | sports_center | logo, poster, rear, side, wrap |
| lakec | קפה האגם | בית קפה | cafe | logo, poster, rear, side, wrap |
| coastcafe | בית קפה החוף | בית קפה | cafe | logo, poster, rear, side, wrap |
| coastfishing | חנות דיג החוף | ציוד דיג | fishing_shop | logo, poster, rear, side, wrap |
| depot | מחסן הובלה קלה | מרכז משלוחים | delivery_depot | logo, poster, rear, side, wrap |
| driverscafe | בית קפה לנהגים | בית קפה | cafe | logo, poster, rear, side, wrap |
| hq | מגדל המטה | משרדים | offices | logo |
| tech | אופק טכנולוגיות | קמפוס ההייטק | tech_campus | logo |
| hotel2 | המלון השני | מלון | hotel | logo |
| distribution | מרכז ההפצה D4 | מרכז הפצה | distribution_center | logo |
| metal | מטרו עבודות מתכת | מפעל מתכת | metal_works | logo |
| marina | המרינה ומועדון השייט | מרינה | marina → marina | logo |
| fishmarket | שוק הדגים | שוק דגים | fish_market | logo |
| boatrental | ביתן השכרת הסירות | השכרת סירות | boat_rental | logo |
| hostel | אכסניית ההר | אכסניה | hostel | logo |
| squaretower | מגדל הכיכר | מגדל משרדים | offices | logo |
| seahotel | מלון הים | מלון | hotel | logo |
| farmmarket | חנות התוצרת של החווה | חנות תוצרת | farm_shop | logo |
| garage | המוסך העירוני | מוסך | garage | logo |
| rental | מתחם השכרת הרכב | השכרת רכב | car_rental | logo |
| theatre | התיאטרון העירוני | תיאטרון | theatre | logo |
| dealer | סוכנות הרכב | סוכנות רכב | car_dealer | logo |

**civic** (18)

| id | שם | סוג עסק | type | חלקים |
|---|---|---|---|---|
| rail | רכבת טורבו סיטי | רכבת | rail_station | logo |
| airport | נמל התעופה טורבו סיטי | נמל תעופה | airport → airport_terminal | logo |
| cityhall | עיריית טורבו סיטי | עירייה | city_hall → city_hall | logo |
| hospital | בית החולים העירוני | בית חולים | hospital → hospital | logo |
| police | תחנת המשטרה | משטרה | police → police_hq | logo |
| fire | תחנת הכיבוי | כיבוי והצלה | fire_station → fire_station | logo |
| ems | בסיס האמבולנסים | אמבולנסים | ambulance | logo |
| port | נמל טורבו סיטי | נמל | port → port_gate | logo |
| university | האוניברסיטה | אוניברסיטה | university | logo |
| customs | המכס | מכס | customs | logo |
| ferry | מסוף המעבורת | מעבורת | ferry_terminal → island_harbor | logo |
| community | המתנ״ס | מרכז קהילתי | community_center | logo |
| court | בית המשפט | בית משפט | courthouse | logo |
| cable | רכבל האי | רכבל | cable_car | logo |
| plant | בית הזיקוק | בית זיקוק | refinery | logo |
| power | חברת החשמל | תחנת כוח | power_plant | logo |
| museum | מוזיאון העיר | מוזיאון | museum | logo |
| library | הספרייה העירונית | ספרייה | library | logo |

**airport** (8)

| id | שם | סוג עסק | type | חלקים |
|---|---|---|---|---|
| apt-bakery | מאפה וקפה | מאפייה ובית קפה | bakery_cafe | logo, sign |
| apt-books | ספרים ועיתונים | ספרים ועיתונים | bookshop | logo, sign |
| apt-dutyfree | דיוטי פרי | דיוטי פרי | duty_free | logo, sign |
| apt-electronics | אלקטרוניקה | אלקטרוניקה | electronics | logo, sign |
| apt-gifts | מתנות | מתנות | gifts | logo, sign |
| apt-hotel | מלון השדה | מלון | hotel | logo, sign |
| apt-pharmacy | בית מרקחת | בית מרקחת | pharmacy | logo, sign |
| apt-toys | צעצועים | צעצועים | toys | logo, sign |

**local** (4)

| id | שם | סוג עסק | type | חלקים |
|---|---|---|---|---|
| airport-taxi | תחנת המוניות של הטרמינל | תחנת מוניות | taxi_stand | logo, sign |
| village-barn | אסם הכפר | אסם | barn | logo, sign |
| village-workshop | סדנת הכפר | סדנה | workshop | logo, sign |
| island-marina | המרינה הקטנה באי | מרינה | marina | logo, sign |

**airline** (8)

| id | שם | סוג עסק | type | חלקים |
|---|---|---|---|---|
| aurelia | אורליה (Aurelia Air) | חברת תעופה | airline | logo, sign |
| coral | חוף האלמוגים (Coral Coast) | חברת תעופה | airline | logo, sign |
| sunbeak | מקור השמש (Sunbeak) | חברת תעופה | airline | logo, sign |
| zebrano | זברנו (Zebrano) | חברת תעופה | airline | logo, sign |
| confetti | קונפטי (Confetti Air) | חברת תעופה | airline | logo, sign |
| mirage | מיראז׳ (Mirage Jet) | חברת תעופה | airline | logo, sign |
| skyline | קו הרקיע (Skyline Regional) | חברת תעופה | airline | logo, sign |
| tidewind | רוח הגאות (Tidewind Air) | חברת תעופה | airline | logo, sign |

**cargo** (4)

| id | שם | סוג עסק | type | חלקים |
|---|---|---|---|---|
| boxline | בוקסליין (Boxline Cargo) | חברת מטען אווירי | cargo_airline | logo, sign |
| crateway | קרייטווי (Crateway Cargo) | חברת מטען אווירי | cargo_airline | logo, sign |
| pelicarga | פליקרגו (Pelicarga) | חברת מטען אווירי | cargo_airline | logo, sign |
| swiftpak | סוויפטפאק (Swiftpak) | חברת מטען אווירי | cargo_airline | logo, sign |

### הקבוצות

| id | שם | ליגה | חולצה / מכנס / צבע שני |
|---|---|---|---|
| TRB | טורבו סיטי | כדורגל | #1f5fd1 / #f4f4f0 / #f2c230 |
| NML | ספינות הנמל | כדורגל | #c0392b / #1f2326 / #f4f4f0 |
| HOF | גלי החוף | כדורגל | #f2c230 / #1f3f8a / #1f3f8a |
| MSL | קטרי המסילה | כדורגל | #e67e22 / #2b2f33 / #2b2f33 |
| SDE | נשרי השדה | כדורגל | #6a3fb5 / #f4f4f0 / #c9ced3 |
| GVA | אריות הגבעה | כדורגל | #2e8b57 / #f4f4f0 / #f4f4f0 |
| MRK | מגדלי המרכז | כדורגל | #2b2f33 / #c9ced3 / #c9ced3 |
| HVA | סוסי החווה | כדורגל | #8b4a1f / #f4e3c1 / #f4e3c1 |
| TRB-BK | טורבו סיטי — כדורסל | כדורסל | #1f5fd1 / #f4f4f0 / #f2c230 |
| MGD | מגדלורי האי | כדורסל | #1f3f8a / #f4f4f0 / #f2c230 |
| RKB | רכבלי ההר | כדורסל | #c0392b / #1f2326 / #f4f4f0 |
| MRN | מפרשי המרינה | כדורסל | #f4f4f0 / #1f5fd1 / #1f5fd1 |
| GSR | קשתות הגשר | כדורסל | #e67e22 / #2b2f33 / #2b2f33 |
| KFR | צוקי הכפר | כדורסל | #2e8b57 / #f2c230 / #f2c230 |
| MNH | מסוקי המנחת | כדורסל | #6a3fb5 / #c9ced3 / #c9ced3 |
| SNT | דולפיני השונית | כדורסל | #0e9aa7 / #f4f4f0 / #f4f4f0 |

### העטיפות

`aurelia:0` אורליה — Heritage Classic · `aurelia:1` אורליה — Midnight Entire · `sunbeak:0` מקור השמש — Golden Sun · `sunbeak:1` מקור השמש — Orange Flight · `zebrano:0` זברנו — Zebra Entire · `zebrano:1` זברנו — Graphite Edition (סבב 2) · `coral:0` חוף האלמוגים — Coral Nose · `coral:1` חוף האלמוגים — Entire Lagoon · `tidewind:0` רוח הגאות — Long Ocean Waves · `tidewind:1` רוח הגאות — Two-Tone Atlantic · `mirage:0` מיראז׳ — Copper Nose · `mirage:1` מיראז׳ — Velvet Entire · `confetti:0` קונפטי — Full Origami · `confetti:1` קונפטי — Night Carnival · `skyline:0` קו הרקיע — Classic Dorsal · `skyline:1` קו הרקיע — City Horizon · `crateway:0` ארגזי הדרך — Orange Freight Entire · `crateway:1` ארגזי הדרך — Graphite Express · `boxline:0` קו התיבה — Cyan Triptych · `boxline:1` קו התיבה — Classic Cyan Belly · `swiftpak:0` חבילה מהירה — Scarlet Entire · `swiftpak:1` חבילה מהירה — Nose Express · `pelicarga:0` שקנאי המטען — Pacific Classic · `pelicarga:1` שקנאי המטען — Apricot Entire · `ga-pearl` פנינה ובורדו — Pearl & Burgundy · `ga-midnight` כחול חצות וזהב — Midnight Gold · `ga-orange` כתום אקרובטי — Aerobatic Orange · `ga-lagoon` אגם טורקיז — Turquoise Lagoon · `ga-silver` כסף וגרפיט — Silver Graphite · `ga-sunset` סגול שקיעה — Violet Sunset
