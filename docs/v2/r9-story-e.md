# פרק 9: m46, m49, m50, m54 (מכונה 169)

| משימה | מה עושים | קבצים |
|---|---|---|
| m46 הקו שהשתגע | שלוש תחנות על פס שמאיץ: להטות, לצקת, לתפוס. מה שנופל נערם להר. בסוף מושכים את המתג | `actions/st9_factory.js`, ‏`rooms/choco.js` |
| m49 נהג ליום אחד | נוהגים באמת בקטר: גז, בלם, צופר, שלושה מבטים, שני רמזורים, קהל, ועצירה מתחת לעגורן | `actions/st9_loco.js`, ‏`careers/loco_rig.js`, ‏`traffic/train.js` (‏`freight.drive`) |
| m50 מים שעומדים | מחברים ארבעה כבלים ומנגנים את המזרקות בארבעה מקשים. טעות לא פוסלת | `actions/st9_fountain.js`, ‏`skytower/keys.js` |
| m54 חלונות שנדלקים לבד | העיר נכבית רובע אחרי רובע. שלוש משאבות יד לדגים, ואז חדר הפיקוד | `actions/st9_power.js`, ‏`shared/grid.js` |

**נשאר אחרי הסיפור:** עבודת "נהג קטר" (`careers/loco.js`: שלושה קרונות, משלוח דחוף, משא שביר), ונגינה חופשית ליד האגם (הדגל `fountain_keys`; לא בשבת).

## החושך (`src/shared/grid.js`)
ערך אחיד אחד לכל רובע, שמוכפל בחלונות, בפנסים ובשלטים שכבר קיימים. בלי אורות חדשים ובלי חומרים חדשים. `GRID.hold(who)` / `release(who)`: אם אף אחד לא מחזיק, האור חוזר אחרי שנייה. לא נשמר, ולכן טעינה תמיד מוארת.

## חדר הפיקוד
מהקטן אל הגדול: הגבעות, המרינה, השסתום, העיר העתיקה, הפרברים, הנמל, מרכז העסקים. רובע שנדלק מושך כפול ל־4.5 שניות. המכסה גדלה עם כל רובע שחזר (`capOf`), ולכן סדר אחר מפיל את הכול.

## בדיקות
- `node tests/missions/ch9e_play.mjs --only=m46 [--bad] [--resume] [--shots]` — שחקן במקשים
- `node tests/jobs/loco.mjs --mode=long|express|glass [--bad]`
- `node tests/r9/fountain_free.mjs` · `node tests/r9/dark_load.mjs` · `node tests/r9/grid.mjs --perf`

![](r9-story-e/m46_heap.jpg) ![](r9-story-e/m46_taste.jpg) ![](r9-story-e/m49_drive.jpg) ![](r9-story-e/m49_horn.jpg) ![](r9-story-e/m50_play.jpg) ![](r9-story-e/m50_climax.jpg) ![](r9-story-e/m54_dark.jpg) ![](r9-story-e/m54_back.jpg) ![](r9-story-e/job_loco.jpg)
