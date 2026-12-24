# מיזוג r5-player-fix (2.2.1) עם בית השכן, דגם 7

עד ead6aa2b הכול כבר ממוזג אצל 93, כולל התיקון לתחתית הקירות (neighbor7_footings.patch — לא להחיל שוב).

התנגשות אחת, בסוף `heightCalc` ב-`src/shared/terrain.js`. הקריאה `hillRoad(k)` כבר לא קיימת; משאירים רק:

```js
  if (hr) for (let i = 0; i < hrN; i++) h += (_sy[i] - h) * _sw[i];
  _hv[k] = h;
  if (x > 3325 && x < 3360 && z > 810 && z < 852) _hv[k] = siteHeight(x, z, _hv[k]);
```

רחוב העננים פונה עכשיו מערבה ב-(3321.8, 819), מול הכניסה לחניה. הקטע הישן, לאורך הקיר המערבי עד דרך הגבעה, הוא שוב מדרון טבעי —
שיחים ואבנים לאורך הקיר צריכים לקחת גובה מ-`heightAt`.

אחרי המיזוג להריץ: tests/home/site7.mjs, tests/home/enter.mjs, tests/vehicles/hillroad.mjs.
