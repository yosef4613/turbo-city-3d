# מיזוג r5-player-fix עם r5-haneviim7 (בית השכן, דגם 7)

שתי התנגשויות: ב-`DECISIONS.md` משאירים את שני הצדדים, וב-`src/shared/terrain.js`:

1. שתי שורות ה-import נשארות (`hillroad.js` ו-`homesite.js`).
2. בסוף `heightCalc` — קודם היישור של דרך הגבעה, ואחריו המגרש:

```js
  _hv[k] = h;
  if (hrN > 0 && x > HR_X0 && x < HR_X1 && z > HR_Z0 && z < HR_Z1) hillRoad(k);
  if (x > 3325 && x < 3360 && z > 810 && z < 852) _hv[k] = siteHeight(x, z, _hv[k]);
```

3. אחרי המיזוג: `git apply docs/v2/r5-player-fix/haneviim7_footings.patch`.
   הדרך המיושרת עוברת מדרום למגרש כ-5 מ' מתחת לחצר, והקירות התומכים של הדגם נגמרים 2–2.8 מ' מתחתיה — בלי התיקון הם באוויר.
   התיקון מוריד את תחתית הקירות אל הקרקע.

רחוב העננים מול הכניסה לחניה נשאר בגובה הטבעי, ולכן `homesite.js` ו-`home.json` לא משתנים.
נבדק מול r5-haneviim7 ‏24659f7c. הצילומים מהמיזוג הניסיוני: `hill_n7_lane.jpg`, `hill_n7_south.jpg`.
