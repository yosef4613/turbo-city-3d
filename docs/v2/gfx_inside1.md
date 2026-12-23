# פנים: הקניון והעסקים בעיר — דוח ומדריך (סבב 4, ענף r4-gfx-inside1)

## איך מוסיפים עסק (קובץ אחד)
1. קובץ חדש `src/systems/city/inside/rooms/<שם>.js` עם `export default { id, W, D, H, floor, wall, back, wains, ceil, build(K, o) }` — נרשם לבד.
2. שורה ב-`src/systems/city/inside/catalog.js`: מותג → `room`, המלאי והמחירים, ומה המוכר אומר. כל החנויות בעיר עם המותג הזה נפתחות.
3. צילום: `npx vite build --outDir <תיקייה>` ואז `TC3D_DIST=<תיקייה> node tests/inside/shots.mjs --no-mall --places <מותג> --out <תיקייה>`.

### הצירים בחדר
הדלת ב-z=0, פנימה = `+z` עד `K.D`, ‏x=0 באמצע (‎±K.W/2), ‏y למעלה עד `K.H`. **כל רהיט פונה ל-`-z` (אל הדלת), והגב שלו ב-z=0 של עצמו.**
- `K.back(x, fn)` — צמוד לקיר האחורי · `K.left(z, fn)` / `K.right(z, fn)` — צמוד לקיר הצד, פונה פנימה (בתוך fn, ‏x הוא לאורך הקיר).
- `K.at(x, z, rot, fn, y)` — בכל מקום. rot: ‏0 פונה לדלת, `Math.PI` גב לדלת, `Math.PI/2` פונה ל-`-x`, ‏`-Math.PI/2` פונה ל-`+x`.
- שימו לב: כשמביטים מהדלת פנימה, **ימין של המסך הוא `-x`**.

### החלקים (kit.js)
`shelf` מדף קיר · `gondola` מדף כפול · `table` שולחן תצוגה · `counter` דלפק+קופה+מוכר+נקודת F · `display` ויטרינה מוארת · `fridge` מקרר · `cafeTable` / `chair` / `bench` / `sofa` · `plant` · `picture` / `clock` · `rug` / `mat` · `crate` · `lampPanel` / `pendant` / `track` / `led` / `light` · `row` שורת סחורה · `card` ציור בודד · `label`+`sign` שלט · `person` אדם · `solid` / `shadow` · `box` / `cyl` / `rod` / `ball` / `torus` / `panel`.

### הסחורה (goods.js)
אטלס אחד שמצויר בקוד. "שורה" = 512×96 פיקסלים = 2 מ' × 0.375 מ'. אפשר להוסיף שורה גם מתוך קובץ של חדר: `import { row, cell } from '../goods.js'`.

### האור (material.js, roommap.js)
אין אורות חיים. כל מנורה (`pendant`, `lampPanel`, `track`, `light`) מציירת כתם חם במפת החדר, וכל `solid` — צל מגע. הרצפה המבריקה משקפת את המנורות האמיתיות.
