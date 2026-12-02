# שגרת בדיקות GPU על מחשב של הבעלים (טורבו סיטי 3D)

**עונים ומדווחים רק בעברית.** השגרה הזו רצה בשיחת Claude Code על מחשב Windows של הבעלים, ומודדת את המשחק על כרטיס המסך האמיתי שלו. המכונות בענן אין להן GPU — רק כאן יש מספרים אמיתיים.

## הכנה (פעם אחת)
1. שכפול: `git clone https://github.com/yosef4613/turbo-city-3d` (או `git pull` אם קיים), ואז `npm ci`.
2. **NetFree:** אם יש שגיאות תעודה (‏`unable to get local issuer certificate` / ‏`SELF_SIGNED_CERT_IN_CHAIN`) — לייצא את תעודות השורש של NetFree מ-Windows לקובץ PEM ולהגדיר `$env:NODE_EXTRA_CA_CERTS = "<הקובץ>"` (וגם `git config --global http.sslCAInfo` לאותו קובץ אם git נכשל).
3. `npx playwright install chromium`.
4. **שם המחשב:** לקבוע מזהה קצר (למשל `pc2`) לפי כרטיס המסך — הוא מופיע בשמות הקבצים והענף.
5. **זיהוי הכרטיס:** להריץ את המשחק פעם אחת ולקרוא את `renderer` ב-WebGL (או `?diag`). אם במחשב יש גם כרטיס נפרד (NVIDIA/AMD) — לוודא ש-Chromium רץ עליו: Windows → הגדרות → תצוגה → גרפיקה → להוסיף את chrome.exe של Playwright (ושל Chrome) → "ביצועים גבוהים". לרשום בדוח באיזה כרטיס נמדד.

## הדגלים לכרטיס אמיתי
- Chromium של Playwright, **בלי** swiftshader: `--use-angle=d3d11 --use-gl=angle --ignore-gpu-blocklist --enable-gpu-rasterization`. בבדיקות המאגר: `TC3D_GPU=1` (למשל `$env:TC3D_GPU=1; node tests/smoke/smoke.mjs --no-build`).
- לפני מדידה: לסגור Chrome רגיל ותוכנות כבדות, מחובר לחשמל, מצב צריכת חשמל "ביצועים מיטביים", **שומר מסך כבוי** (לבדוק כל 30 שנ' שלא נדלק). לרשום בדוח אם משהו מזה לא התקיים.

## סבב מדידה (לכל גרסה חדשה)
הגרסה = `play/BUILD_ID.txt` ב-main (`git pull`). בונים: `npm run build`.
1. `tests/smoke/smoke.mjs --no-build` ו-`tests/shots/shots.mjs` (עם TC3D_GPU=1) — עובר/נכשל, שגיאות קונסול.
2. **משחק רגיל** — `play/?nosave&nomenu` (או dist), 60 שניות מרגע העלייה: fps והפריים הארוך בכל שנייה, כמה שניות עם פריים ≥250ms, מאיזו שנייה נרגע, fps אחרי שנרגע. האיכות האוטומטית — מה הרזולוציה שהיא בחרה (`__TC3D.state().render`).
3. **‎?gpuprobe** — `?gpuprobe&nomenu&nosave&probenight` (~4 דק', בלי לגעת), הדוח מ-`localStorage['tc3d.gpuprobe.last']` או `__TC3D.state().render.gpuProbe.report` (עם `?test&run&gpuprobe`). **זה הנתון החשוב ביותר** — כמה כל רכיב (חזיתות, קרקע, צל, post, שמיים, מים, צמחייה, רכבים, prepass, מתגי city.setCheap) עולה בכרטיס הזה.
4. **נסיעה** — `?test&run` דקה במרכז העסקים, יום ולילה, ועם `&aq`: fps ממוצע, 1% נמוך, הפריים הארוך, פריימים מעל 100ms, draw calls/משולשים.
5. **8 הנקודות** (`tests/shots`) — fps לכל נקודה, ברירת מחדל ו-`?rq=high`.
6. **מסך שחור** — 40 שנ' דגימה (ברירת מחדל, high, בלי post).
7. **A/B מול גרסה קודמת** — כשהבעלים שואל "מה יותר טוב": `git worktree add ../tc-prev <commit של הגרסה הקודמת>` (ה-commit לפי `git log -- play/BUILD_ID.txt`), לבנות את שתיהן ולמדוד את סעיפים 2 ו-4 בזו אחר זו, באותם תנאים. בפעם הראשונה במחשב חדש: A/B בין **v1-r5b** (לפני עבודת המהירות של 02.12) לבין הגרסה הנוכחית.

## הדוח
- הקובץ: `tests/gpu_report_<מזהה>.md` — בעברית, בפורמט של `tests/gpu_report.md` בענף `gpu-report` (המחשב הראשון, HD 620): כותרת עם הגרסה, התאריך, הכרטיס (מה ש-WebGL רואה), המחשב והדפדפן; "מה השתפר ומה עדיין לא טוב"; הטבלאות; דוח gpuprobe המלא; השוואה לסבב הקודם.
- **ענף נפרד לכל מחשב:** `gpu-report-<מזהה>` (לא `gpu-report` — הוא של המחשב הראשון). commit בעברית ו-`git push -u origin gpu-report-<מזהה>`. לא לגעת ב-main.
- המתאם בענן קורא את הענף ומעביר את הממצאים למכונות.

## תזמון
- `/loop 30m` עם ההוראה: "בדוק אם play/BUILD_ID.txt ב-main השתנה מאז הסבב האחרון; אם כן — הרץ סבב מדידה לפי tests/gpu/LOCAL_ROUTINE.md ודחוף דוח". אם הבעלים משחק במחשב — לעצור כשהוא מבקש ("תעצור את הבדיקות"), ולהמשיך כשהוא אומר "תמשיך". לא להריץ בזמן שהבעלים משחק — שני הדברים על אותו כרטיס מסך מקלקלים את המדידה.
