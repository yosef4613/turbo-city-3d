# ערכת החדרים — איך נותנים פנים למבנה תוך דקות (r4-inside-kit)

כל מבנה = שני קבצים ב-`src/systems/city/rooms/`. הערכה עושה את כל השאר: קירות, משקופים, חלונות, אור אפוי, השתקפות ברצפה, דלתות שנפתחות, הליכה, מצלמה מאחורי יוסף, פעולות ב-F, דמויות שמוצאות דרך, שמירה, וכניסה ויציאה **בהליכה** (בלי כפתור — דרך `core/walkdoor.js`). אין צורך לגעת ב-`city/index.js`, ב-`vite.config.js` או ב-`index.js` של הערכה.

## קובץ 1: `‎<שם>.place.js` — קטן, נטען עם העיר
```js
export default ({ building, poi, H, edgeDoor, world, env }) => {
  const b = building('city_hall'), p = poi('city_hall');
  const d = edgeDoor(b.poly, { near: p, out: 2 });          // הדלת על הקיר הקרוב לנקודה: {x, z, heading, wx, wz, nx, nz}
  return {
    id: 'cityhall', name: 'העירייה', x: b.poly[0][0], z: b.poly[0][1], y: H(d.x, d.z),   // הראשית של הפנים בעולם (רק מיקום; בלי סיבוב)
    row: ['מילים', 'למסך', 'המעבר'], icon: '◆', hello: 'משפט בכניסה הראשונה',
    doors: [{ id: 'main', ...d, kind: 'glass', w: 4, color: '#7a5a2a', label: 'העירייה', to: { room: 'lobby', at: [0, -1.8], yaw: 0 }, }],
  };
};
```
- `kind` של הדלת מבחוץ: `glass` · `bay` (מפרץ רחב) · `plain`. נבנית בתוך הגאומטריה של העיר — אפס קריאות ציור. `draw: false` — בלי ציור (יש כבר דלת בעולם). `pass` — רוחב המעבר (ברירת מחדל: קצת יותר מחצי `w`; השאר זכוכית קבועה). `view` — מה רואים מבעד לזכוכית מבחוץ: lobby (ברירת מחדל) clinic er police garage fire; ציור חדש מוסיפים ב-entrance_view.js. `sill` — מרחק קו הסף מהקיר (0.8). `hidden: true` — רק כניסה ישירה ממשימה.
- `to: {room, at}` — ליד איזו דלת בפנים נכנסים. **חובה שתהיה בתוכנית דלת על קיר חיצוני** (כמו `{at: [0, 0], w: 2.6, kind: 'slide'}`): הערכה מתאימה כל דלת בעולם לדלת החיצונית הקרובה ל-`to.at`, שם עומדים אחרי הכניסה, ודרכה יוצאים בהליכה. קומה אחרת: `inside: {storey: 1, x, z}`. כמה דלתות שרוצים.
- `open: (ctx) => true | 'הסיבה שסגור'` על המקום — שעות פתיחה / נעול בסיפור.
- קובץ הפנים נקרא כמו `id`; אחרת `file: 'שם'`. מבנה שמחזיק כמה מקומות (תחנות דלק) — מחזירים מערך, כולם עם אותו `file`.

- הפונקציה מקבלת גם `ctx` — להאזנה קלה לאירועים כשהשחקן בחוץ (`ctx.on('police:busted', …)`); מה ששומרים — ב-`ctx.api('city').rooms().mem('<id>')`, וזה אותו `R.mem` בפנים.

## קובץ 2: `‎<שם>.js` — נטען רק בכניסה (קובץ משלו בבנייה)
```js
import { m } from './kit_mat.js';
export default {                       // או (place) => ({...})
  style: 'lobby',                      // clinic office lobby police garage tech wood tiled museum yard
  storeys: [
    { id: 'g', y: 0, h: 3.4, rooms: [
      { id: 'lobby', name: 'האולם', r: [-8, -10, 8, 0], h: 4.5, windows: [{ side: 's', n: 2 }] },
      { id: 'office', name: 'המשרד', r: [8, -10, 14, 0], style: 'office', glass: [{ side: 'w', a: 1, b: 4 }] },
    ], doors: [
      { at: [0, 0], w: 2.4, h: 2.5, kind: 'slide' },           // הכניסה מבחוץ
      { at: [8, -7], w: 1.1, sign: 'משרד', color: '#8a5a33' },  // בין שני חדרים
    ] } ],
  furnish: { lobby(K, R) { … }, office(K, R) { … } },
  people: [ … ], actions: [ … ],
  start(R) {}, step(R, dt) {}, stop(R) {},   // רשות
};
```

### הצירים — כמו מפה ביד
הכניסה למטה (z=0), **פנימה = z שלילי**, x ימינה, y למעלה, מטרים. `yaw`: ‏0 = פנימה, ‏PI/2 = ימינה, ‏PI = אל הכניסה, ‏‎-PI/2 = שמאלה.
צלעות: `n` בפנים · `s` לכיוון הכניסה · `w` שמאל · `e` ימין. `r: [x0, z0, x1, z1]`. חדרים צמודים חולקים קו. שימו לב ש-`id` של חדר ייחודי בכל המבנה.

### חדר
`style` (ואפשר לדרוס: `floor`, `wall`, `dado`+`dadoH`, `rail`, `base`, `ceil` — חומרים מ-`m()`; `walls: {n: m(..)}` לקיר אחד) · `h` · `light` (1 רגיל, 0.7 אפלולי) · `lamps`: ‏`'grid'` / `'strip'` / `'spot'` / `'none'` / רשימה `[{x, z, w, d, y?, power, range, round, color}]` (y נמוך מהתקרה — מנורה תלויה) · `lampStep` · `windows: [{side, n}]` או `{side, a, b, y0, y1}` (מטרים מהפינה השמאלית במבט מבפנים; רואים את העיר לפי השעה) · `glass` — מחיצה שרואים דרכה · `rugAt` · `noWall: ['n']`.
**דלת** `{at: [x, z], w, h, kind, sign, color, flip}`: ‏`swing` (רגילה) · `double` · `slide` (זכוכית, לבד) · `open` (פתח; ברוחב כל הקיר — חלל אחד). הנקודה חייבת להיות על קו הקיר.
**קומות**: `y` לכל קומה. `horizon: 10` על קומה — החלונות פונים לים במקום לעיר. מעלית — פעולה: `run: (R) => R.lift([{storey: 0, label: 'קומת כניסה', at: {x, z, yaw}}, …])`. מדרגות: `stairs: [{r: [x0,z0,x1,z1], dir: 'n', rise: 3.6, room: 'hall'}]` בקומה התחתונה, `ceilHole` לחדר למטה ו-`floorHole` לחדר למעלה (אותו מלבן), ו-`link: 'id של החדר השני'` בשניהם כדי לראות את שתי הקומות.

### חומרים — `m(דוגמה, צבע, {gloss, glow, scale})`
flat plaster terrazzo tile wood veneer concrete carpet panel metal fabric vinyl epoxy stone marble leaf books roller drawers paper rug perf checker herring brick slats leather acoustic hazard grass rack bottles screen keys.
`glow: 1` — זוהר (מנורות, שלטי ניאון). `m('flat', c, {glow: 1, kind: 2})` — נורת אזעקה (מהבהבת ב-`R.alarm(true)`).

### ריהוט — `K.x(מקום, אפשרויות)`
מקום: `[x, z, yaw]` או `K.wall('w', 3, 0.3)` — על הקיר השמאלי, 3 מ' מהפינה (שלילי — מהסוף), 0.3 מ' מהקיר, הפנים אל החדר. **הפנים של כל רהיט לכיוון yaw.** (‏out = חצי העומק של הרהיט.)
chair · bench (מושבי המתנה) · sofa · desk · counter · table (עם כיסאות) · shelf (books/shelves/cabinet/files/lockers/bottles/rack/glass) · rackShelf · bed · stretcher · monitor · iv · cart · curtain · plant · bin · cooler · vending · board · tv · clock · picture · sink · kitchen · fridge · column · rope · rug · box · pc.
מוחזר: `seat`/`seats[]`, `worker(s)`, `visitor`/`fronts[]`, `front`, `lie`, `side` — נקודות מוכנות לדמויות ולפעולות.
**משהו שאין:** `K.put([x,z,yaw], רוחב, עומק, גובה, (g) => { g.box(x, y, z, w, h, d, m(...), {bev}); g.cyl(x, y, z, r0, r1, h, m, seg); g.rod(a, b, r, m); g.ball(...); g.plane(...) })` — מקומי, הפנים אל ‎-z, y מהרצפה. ההתנגשות והצל נרשמים לבד.
שלט: `K.sign({text, x, z, y, w, h, yaw, bg, fg})` או `draw(g, w, h)` · מסך חי: `K.tv(place, {w, draw(g, w, h, t, R), fps, id})` · מפת העיר חיה: `import { cityMap } from './kit_signs.js'` → `K.tv(place, {w: 3, fps: 1, draw: cityMap({ title, marks: (R) => [{x, z, color, label, blink}] })})` · חפץ נייד: `K.prop('id', [x,z,yaw], (g) => …)` → `R.props.id`.

### שמע
`ambience: [{ id: 'crowd', volume: 0.05 }]` (ברירת המחדל — המולה שקטה; `null` — שקט). צלילים: שמות מ-audio/lib/sfxlib.js. הצעדים של יוסף נשמעים לבד. בפעולות: `R.sfx('ding')`.

### דמויות (גברים, בחורים וילדים בלבד)
`{ id, role, v, room, at: [x, z, yaw] | seat, do: 'type'|'talk'|'point', name, lines: ['…'], roam: [[x,z,yaw]…], wait: [4,10], extra: true }`
תפקידים: doctor nurse medic patient police officer detective fire firegear clerk guard tech worker seller cook visitor elder boy — או `look` מלא (כמו npc_looks.json). `v` — גרסת מראה; **אותו role+v חולק גאומטריה** — עדיף 6–9 מראות ל-15 דמויות. `lines` → "F — לדבר". `extra` — לא ב-low. עד ~14 דמויות בקומה.

### פעולות (F) — לפחות שתיים לחדר
`{ id, room, at: [x, z], r: 1.5, text, sub, when(R), run(R) }` — `run` מחזיר טקסט להודעה או כלום. `text`/`sub` יכולים להיות פונקציה.
**R**: `toast` · `menu(כותרת, [{label, run}])` · `pay(מחיר)` / `earn` · `work(שניות, 'טקסט', done)` · `say(דמות, משפט)` · `sit(seat)` · `lift` · `travel` · `carry(propId)` · `slide(propId, {x,y,z,yaw}, sec, done)` · `shot(cam, look, sec, done)` (מצלמת סצנה) · `alarm(on)` · `after` / `every` · `people.go(id, [x,z,yaw], done)` · `people.place` / `hide` / `talk` · `addPerson` · `addAction` / `removeAction` · `redraw(screenId)` · `sfx` · `mem` (נשמר עם המשחק) · `world` (נתוני העולם) · `tod()` · `api('missions')` · `emit`.

## למשימות (65–68)
```js
const RM = ctx.api('city').rooms();
RM.door('hospital', 'er')                                   // {x, z, heading} — לפני הדלת, מבחוץ (יעד למשימה; נכנסים משם בהליכה)
RM.enter('hospital', { room: 'er', at: [21, -20], yaw: 0 })  // כניסה ישירה (סצנה); { door: 'er' } — ליד הדלת הזאת
RM.onEnter('hospital', (R) => { R.addPerson({…}); R.addAction({ id: 'm07', room: 'er', at: [x, z], text: '…', run }); }) // → פונקציה שמבטלת
```
**דמות בסצנה** — `const P = await R.addPerson({ id, char: 'menashe', room, at })` (או `role`, או `R.people.get('id')` לדמות שכבר בחדר):
`await P.go([x, z, yaw], מהירות)` · `P.sit(at)` · `P.stand(at)` · `P.lieOn(at)` · `P.talk(true/false)` · `P.look({x, z} | null)` · `P.gesture('thanks' | 'watch' | 'brace', שניות)` · `P.wave(on)` · `P.point(on)` · `P.give(object3d | null)` (ביד ימין) · `P.remove()`.
**עוגנים** — `anchors: { שם: {room, x, z, yaw, y?, lie?, sit?} }` בקובץ המבנה. בפנים `R.anchor('שם')` (קואורדינטות המבנה — אפשר להעביר ישר ל-`P.go/sit/lieOn`, `R.move`, `R.sit`); מבחוץ `await RM.anchors('hospital')` → `{x, y, z, heading, local}` בעולם.
**מיקום יוסף** — `R.pos()` (מקומי) · `RM.where()` → `{id, room, x, y, z, heading}` בעולם או null.
**חפץ של משימה** — `R.add(object3d, {x, y, z, yaw, storey, room?})` (`room` — מצויר רק כשרואים את החדר) / `R.remove(o)`; `R.show(npc.root)` — דמות של מערכת npc נראית גם בפנים. שכבת הפנים: `RM.layer`.
**מצלמה** — `R.shot({x, y, z, fov}, {x, y, z}, sec, done)`: קואורדינטות המבנה, `y` כולל גובה הקומה. אחרי `R.move` לחכות 0.2 שנ' (`R.after`).
**חשמל** — `R.power(false)` הכול; `R.power(true, 'er')` חדר אחר חדר; `R.power(true)` הכול. **מוניטור** — `K.monitor(place, {live: 'שם'})` ואז `R.pulse('שם', 72)`.
**דלתות** — `RM.doors()` → כל הדלתות הרשומות `[{x, z, building, door}]` · `RM.hold('hospital', 'er', 20)` — הדלת פתוחה מבחוץ.
F של פעולה בחדר מופיע רק ליד נקודה; משימה שרוצה F משלה מוסיפה `R.addAction({..., first: true})` והיא קודמת לשאר.

**העברה של יוסף** — אם הוא מועבר ביותר מ-6 מ' בזמן שבפנים (`player.teleport`), או שנטענת שמירה, הפנים נסגרים לבד ויוסף נשאר איפה שהועבר (`rooms:exit` עם `moved: true`). בתוך מבנה מזיזים אותו רק עם `R.move`.

אירועים: `rooms:enter {building, door}` · `rooms:room {building, room}` · `rooms:action {building, room, action}` · `rooms:exit`.

## בדיקה וצילום
`TC3D_DIST=<בנייה> node tests/city/rooms_shot.mjs <שם> --q low --all` (כל חדר), או `--view lobby:x,z,מעלות`. `tests/city/rooms.mjs <שם>` — כניסה, הליכה בכל חדר, פעולות, יציאה, שמירה.
הבנייה: כשיוסף ב-95 מ' מהדלת (ברגל או בנסיעה איטית) המבנה נבנה ברקע בצעדים קצרים. אחרי יציאה הוא נבנה שוב ברקע, אלא אם כתוב `keep: true` בקובץ המבנה: אז הוא נשאר בזיכרון והכניסה הבאה מיידית. עם `keep` ‏`furnish` רץ **פעם אחת**, ולכן כל מה שמתאפס בכניסה חייב להיות ב-`start(R)`, וכל מה ש-`start` יוצר חייב לעבוד גם בפעם השנייה.
נמדד: ~1 קריאת ציור לכל המבנה + 1 לשלטים + 1–2 לדלתות וזכוכית + 1 לדמות. בלי אורות חיים. מציירים רק חדרים שרואים (דרך הדלתות).
כללים: בלי קובצי תמונה, בלי נשים ובנות, בלי סרטים/ספורט/דתות אחרות, קובץ עד 1.3MB.
