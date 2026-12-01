/* ===== quarry/vehicles/cars.js — המידות של כלי הרכב בכביש (טורבו סיטי 3D, סבב 1) =====
   המקור (קריאה בלבד): 063a_cars70_prop.js (R70.T, ‏R70.REF), ‏011_core.js (FLEET_REAL, ‏VD_T, ‏VD_M, ‏PAL), ‏012b_cars14_models.js (TC_CARS14),
   ‏012c_sp05_asset.js (TC_SP05), ‏012d_sp06_asset.js (TC_SP06), ‏012e_gvan_asset.js (TC_GVAN). חולץ אוטומטית (node) — המספרים זהים למקור.
   היחידות: מטרים אמיתיים. בטבלה של R‑70 המידות כבר היו ×1 (המשחק הישן הכפיל ב-1.125 ובקנה 10 פיקס׳ = 1 מ׳ רק בזמן הציור) — כאן אין שום הכפלה.

   שורה בטבלה (CAR_T[id]) — לאורך הרכב מהחרטום אחורה, ובגובה מהקרקע:
     L, W, H     — אורך, רוחב, גובה (המעטפת של המחלקה במשחק הישן; real — המידות של הרכב האמיתי שהוא הייחוס)
     wb, of, or  — המרחק בין הסרנים, הבליטה הקדמית (מהחרטום לסרן הקדמי), הבליטה האחורית
     hood, ws, roof, rw, trunk — האורכים מהחרטום: מכסה המנוע (עד בסיס השמשה), השמשה הקדמית, הגג, השמשה האחורית, ותא המטען (השארית)
     nose, belt, tail, gc — הגבהים: קצה מכסה המנוע, קו החלונות, הזנב, המרווח מהקרקע
     wd          — הקוטר החיצוני של הגלגל (אם חסר: WHEEL_D לפי הסוג)
     door        — הדלתות: x0/x1 במטרים מהזנב קדימה, z0/z1 גובה הפתח, side L/R/rear/front, type hinged/lift/slide/scissor/butterfly, angle במעלות
     floor / box / cab — רצפת הארגז (טנדר), גובה התיבה (משאית / אמבולנס / כבאית), אורך הקבינה (ואן)
   ההמרה לתלת־ממד (המוסכמה שלנו: Y למעלה): מרכז הרכב בראשית, החרטום ל-‎−Z, ימין ל-‎+X; נקודה במרחק d מהחרטום — z = d − L/2.
   carDims(id) מחזירה שורה מוכנה, ובברירת המחדל מותאמת למידות האמיתיות (real) — במשחק החדש אין מעטפת של מחלקה. ===== */

/** הטבלה: 61 דגמים (R70.T: 45, ‏cars14 / sp05 / sp06 / gvan: 15, ואוטובוס חדש) */
export const CAR_T = {
  "VH-HB-01": {"L":4,"W":1.75,"H":1.48,"wb":2.55,"of":0.8,"or":0.65,"hood":1,"ws":0.7,"roof":1.62,"rw":0.36,"trunk":0.32,"nose":0.72,"belt":0.97,"tail":0.95,"gc":0.15,"ref":"האצ׳בק עירונית 5 דלתות","real":[4,1.75,1.48]},
  "VH-HB-02": {"L":4,"W":1.75,"H":1.44,"wb":2.58,"of":0.8,"or":0.62,"hood":1.05,"ws":0.74,"roof":1.5,"rw":0.4,"trunk":0.31,"nose":0.7,"belt":0.95,"tail":0.93,"gc":0.14,"ref":"האצ׳בק ספורטיבית 3 דלתות","real":[4.05,1.78,1.44]},
  "VH-HB-03": {"L":4,"W":1.75,"H":1.43,"wb":2.57,"of":0.78,"or":0.65,"hood":0.95,"ws":0.72,"roof":1.7,"rw":0.33,"trunk":0.3,"nose":0.72,"belt":0.98,"tail":0.95,"gc":0.14,"ref":"מיני 5 דלתות — גג ארוך ושטוח, חרטום קצר","real":[4,1.73,1.43]},
  "VH-SD-01": {"L":4.8,"W":1.85,"H":1.45,"wb":2.75,"of":0.93,"or":1.12,"hood":1.38,"ws":0.62,"roof":1.5,"rw":0.45,"trunk":0.85,"nose":0.72,"belt":0.97,"tail":0.98,"gc":0.15,"ref":"סדאן קומפקטית","real":[4.55,1.78,1.45]},
  "VH-SD-02": {"L":4.8,"W":1.85,"H":1.45,"wb":2.8,"of":0.95,"or":1.05,"hood":1.42,"ws":0.62,"roof":1.52,"rw":0.42,"trunk":0.82,"nose":0.72,"belt":0.97,"tail":1,"gc":0.15,"ref":"סדאן משפחתית (D) — הנמדדת ב-R‑70","real":[4.8,1.85,1.45]},
  "VH-SD-03": {"L":4.8,"W":1.85,"H":1.43,"wb":2.8,"of":0.95,"or":1.05,"hood":1.38,"ws":0.7,"roof":1.35,"rw":0.8,"trunk":0.57,"nose":0.72,"belt":0.96,"tail":0.98,"gc":0.15,"ref":"ליפטבק — שמשה אחורית ארוכה ומשופעת","real":[4.75,1.83,1.43]},
  "VH-SD-04": {"L":4.8,"W":1.85,"H":1.44,"wb":2.81,"of":0.92,"or":1.07,"hood":1.4,"ws":0.62,"roof":1.42,"rw":0.5,"trunk":0.86,"nose":0.7,"belt":0.96,"tail":0.98,"gc":0.14,"ref":"סדאן קומפקטית ארוכת חרטום (דגם האב של הסדאן) — לפי הייחוס, במעטפת של 4.8 מ׳","real":[4.66,1.8,1.44]},
  "VH-SU-01": {"L":4.8,"W":1.95,"H":1.62,"wb":2.8,"of":0.92,"or":1.08,"hood":1.2,"ws":0.72,"roof":2.1,"rw":0.4,"trunk":0.38,"nose":0.88,"belt":1.06,"tail":1.05,"gc":0.19,"ref":"קרוסאובר","real":[4.6,1.86,1.62]},
  "VH-SU-02": {"L":4.8,"W":1.95,"H":1.72,"wb":2.82,"of":0.92,"or":1.06,"hood":1.2,"ws":0.65,"roof":2.42,"rw":0.23,"trunk":0.3,"nose":0.94,"belt":1.1,"tail":1.08,"gc":0.2,"ref":"רכב שטח גדול — גג גבוה עד הזנב (דגם האב של רכב השטח)","real":[4.81,1.9,1.7]},
  "VH-SU-03": {"L":4.8,"W":1.95,"H":1.68,"wb":2.82,"of":0.92,"or":1.06,"hood":1.18,"ws":0.7,"roof":2.3,"rw":0.27,"trunk":0.35,"nose":0.92,"belt":1.1,"tail":1.08,"gc":0.2,"ref":"רכב שטח בינוני (המעטפת של היום 4.8 מ׳)","real":[4.45,1.85,1.66]},
  "VH-SU-04": {"L":4.8,"W":1.95,"H":1.88,"wb":2.75,"of":0.85,"or":1.2,"hood":1.15,"ws":0.48,"roof":2.5,"rw":0.12,"trunk":0.55,"nose":1,"belt":1.18,"tail":1.15,"gc":0.28,"ref":"רכב שטח קלאסי — שמשה זקופה, גלגל רזרבי מאחור","real":[4.7,1.9,1.88]},
  "VH-SU-05": {"L":4.8,"W":1.95,"H":1.62,"wb":2.8,"of":0.92,"or":1.08,"hood":1.22,"ws":0.72,"roof":1.55,"rw":0.78,"trunk":0.53,"nose":0.88,"belt":1.06,"tail":1.02,"gc":0.19,"ref":"קרוסאובר קופה — גג יורד לאחור","real":[4.75,1.9,1.62]},
  "VH-MV-01": {"L":5.1,"W":1.95,"H":1.76,"wb":3.05,"of":0.98,"or":1.07,"hood":0.9,"ws":1,"roof":2.7,"rw":0.2,"trunk":0.3,"nose":0.88,"belt":1.04,"tail":1.02,"gc":0.16,"ref":"מיניוואן","real":[5.1,1.95,1.76]},
  "VH-MV-02": {"L":5.1,"W":1.95,"H":1.68,"wb":3.1,"of":0.98,"or":1.02,"hood":0.95,"ws":1.02,"roof":2.6,"rw":0.22,"trunk":0.31,"nose":0.86,"belt":1.02,"tail":1,"gc":0.15,"ref":"מיניוואן קומפקטית בהגדלה של המעטפת (5.1 מ׳) — חרטום קצר, שמשה ארוכה, גג עד הזנב (דגם האב)","real":[4.53,1.83,1.66]},
  "VH-MV-03": {"L":5.1,"W":1.95,"H":1.8,"wb":3.08,"of":0.98,"or":1.04,"hood":0.95,"ws":0.95,"roof":2.75,"rw":0.18,"trunk":0.27,"nose":0.9,"belt":1.06,"tail":1.04,"gc":0.17,"ref":"מיניוואן משפחתית גדולה","real":[5.15,1.99,1.8]},
  "VH-PK-01": {"L":5.4,"W":2,"H":1.82,"wb":3.25,"of":0.93,"or":1.22,"hood":1.42,"ws":0.55,"roof":0.85,"rw":0.1,"trunk":2.48,"nose":1.02,"belt":1.22,"tail":1.18,"gc":0.23,"ref":"טנדר — קבינה רגילה וארגז ארוך","real":[5.3,1.95,1.8],"floor":0.88},
  "VH-PK-02": {"L":5.4,"W":2,"H":1.82,"wb":3.12,"of":0.93,"or":1.35,"hood":1.42,"ws":0.55,"roof":1.55,"rw":0.1,"trunk":1.78,"nose":1.02,"belt":1.22,"tail":1.18,"gc":0.23,"ref":"טנדר דאבל קבינה — 4 דלתות, ארגז קצר יותר (דגם האב)","real":[5.33,1.86,1.82],"floor":0.88},
  "VH-PK-03": {"L":5.4,"W":2,"H":1.75,"wb":3.15,"of":0.92,"or":1.33,"hood":1.35,"ws":0.55,"roof":1.15,"rw":0.1,"trunk":2.25,"nose":0.98,"belt":1.18,"tail":1.14,"gc":0.22,"ref":"טנדר קומפקטי — קבינה וחצי","real":[5,1.85,1.75],"floor":0.84},
  "VH-PR-01": {"L":5.1,"W":1.9,"H":1.47,"wb":3,"of":0.95,"or":1.15,"hood":1.55,"ws":0.66,"roof":1.55,"rw":0.48,"trunk":0.86,"nose":0.72,"belt":0.98,"tail":1.02,"gc":0.14,"ref":"סדאן פרימיום","real":[5,1.88,1.47]},
  "VH-PR-02": {"L":5.1,"W":1.9,"H":1.48,"wb":3.1,"of":0.95,"or":1.05,"hood":1.55,"ws":0.66,"roof":1.65,"rw":0.45,"trunk":0.79,"nose":0.73,"belt":0.99,"tail":1.03,"gc":0.14,"ref":"סלון יוקרה ארוך","real":[5.15,1.92,1.48]},
  "VH-PR-03": {"L":5.1,"W":1.9,"H":1.32,"wb":2.85,"of":0.98,"or":1.27,"hood":1.75,"ws":0.72,"roof":1.05,"rw":0.7,"trunk":0.88,"nose":0.66,"belt":0.9,"tail":0.95,"gc":0.12,"ref":"קופה יוקרה / גרנד טורר (D‑388) — מכסה מנוע ארוך, תא לאחור","real":[4.95,1.95,1.32]},
  "VH-PR-04": {"L":5.1,"W":1.9,"H":1.7,"wb":3,"of":0.95,"or":1.15,"hood":1.28,"ws":0.72,"roof":2.3,"rw":0.4,"trunk":0.4,"nose":0.92,"belt":1.1,"tail":1.08,"gc":0.21,"ref":"רכב שטח ספורטיבי יוקרתי (D‑388)","real":[5,2,1.7]},
  "VH-SP-01": {"L":4.5,"W":1.9,"H":1.28,"wb":2.7,"of":0.86,"or":0.94,"hood":1.7,"ws":0.8,"roof":0.6,"rw":0.8,"trunk":0.6,"nose":0.64,"belt":0.92,"tail":0.95,"gc":0.11,"ref":"קופה ספורט יוקרתית מודרנית — מנוע מלפנים מאחורי הסרן (front-mid), מכסה ארוך, התא לאחור, גג פאסטבק, זנב קצר","real":[4.47,1.94,1.27],"pt":0.05,"wd":0.7,"rimR":0.74,"coupe":1,"vd":{"hl":"slim","gr":"big","hood":"long","tl":"line","zf":0.19,"pf":2.5,"feat":["lip"]},"door":[{"side":"L","x0":1.45,"x1":2.75,"hinge":"front","type":"hinged","z0":0.26,"z1":1.22,"angle":65,"role":"driver"},{"side":"R","x0":1.45,"x1":2.75,"hinge":"front","type":"hinged","z0":0.26,"z1":1.22,"angle":65,"role":"front"},{"side":"rear","x0":0,"x1":1.4,"hinge":"top","type":"lift","z0":0.72,"z1":1.22,"angle":75,"role":"tailgate","bags":2}]},
  "VH-SP-02": {"L":4.5,"W":1.9,"H":1.18,"wb":2.67,"of":1,"or":0.83,"hood":1,"ws":0.98,"roof":0.72,"rw":0.92,"trunk":0.88,"nose":0.48,"belt":0.78,"tail":0.95,"gc":0.1,"ref":"מכונית־על מודרנית — מנוע מאחורי התא, התא קדימה, מכסה קדמי קצר, נמוכה (דגם האב; ‏D‑388: המעוגלת)","real":[4.54,1.93,1.2],"pt":0.05,"glassRoof":0.5},
  "VH-SP-03": {"L":4.5,"W":1.9,"H":1.18,"wb":2.5,"of":0.92,"or":1.08,"hood":1.5,"ws":0.55,"roof":0.9,"rw":0.3,"trunk":1.25,"nose":0.62,"belt":0.86,"tail":0.9,"gc":0.12,"ref":"רודסטר — גג פתוח, תא קצר","real":[4.2,1.8,1.25]},
  "VH-SP-04": {"L":4.5,"W":1.9,"H":1.36,"wb":2.72,"of":0.95,"or":0.83,"hood":1.6,"ws":0.68,"roof":1,"rw":0.55,"trunk":0.67,"nose":0.7,"belt":0.92,"tail":0.96,"gc":0.13,"ref":"קופה שרירים — מכסה מנוע ארוך","real":[4.8,1.92,1.36]},
  "VH-VN-01": {"L":5.5,"W":2,"H":2.35,"wb":3.4,"of":0.95,"or":1.15,"hood":0.78,"ws":0.72,"roof":3.82,"rw":0,"trunk":0.18,"nose":0.98,"belt":1.12,"tail":1.1,"gc":0.19,"ref":"ואן מטען","real":[5.5,2,2.35],"cab":1.25},
  "VH-VN-02": {"L":5.5,"W":2,"H":2.45,"wb":3.5,"of":0.92,"or":1.08,"hood":0.72,"ws":0.75,"roof":3.85,"rw":0,"trunk":0.18,"nose":0.98,"belt":1.12,"tail":1.1,"gc":0.19,"ref":"ואן מטען ארוך","real":[6,2.05,2.5],"cab":1.25},
  "VH-VN-03": {"L":5.5,"W":2,"H":2.2,"wb":3.3,"of":0.98,"or":1.22,"hood":0.82,"ws":0.7,"roof":3.78,"rw":0,"trunk":0.2,"nose":0.96,"belt":1.1,"tail":1.08,"gc":0.18,"ref":"ואן חלוקה קצר","real":[4.9,1.9,2],"cab":1.2},
  "VH-TR-01": {"L":9,"W":2.5,"H":3.1,"wb":5.1,"of":1.35,"or":2.55,"hood":0.18,"ws":0.32,"roof":1.62,"rw":0.02,"trunk":6.86,"nose":1.3,"belt":1.45,"tail":1.3,"gc":0.26,"ref":"משאית קלה — קבינה מעל המנוע","real":[9,2.5,3.2],"box":3.1},
  "VS-TX-01": {"L":4.8,"W":1.85,"H":1.45,"wb":2.8,"of":0.95,"or":1.05,"hood":1.42,"ws":0.62,"roof":1.52,"rw":0.42,"trunk":0.82,"nose":0.72,"belt":0.97,"tail":1,"gc":0.15,"ref":"מונית — על הסדאן המשפחתית","real":[4.8,1.85,1.45]},
  "VS-TX-02": {"L":4.8,"W":1.85,"H":1.72,"wb":2.9,"of":0.95,"or":0.95,"hood":0.92,"ws":0.95,"roof":2.45,"rw":0.2,"trunk":0.28,"nose":0.88,"belt":1.04,"tail":1.02,"gc":0.16,"ref":"מונית מיניוואן (המעטפת של המונית 4.8 מ׳)","real":[4.8,1.85,1.72]},
  "VS-PL-01": {"L":4.9,"W":1.9,"H":1.47,"wb":2.85,"of":0.96,"or":1.09,"hood":1.45,"ws":0.63,"roof":1.55,"rw":0.43,"trunk":0.84,"nose":0.73,"belt":0.98,"tail":1,"gc":0.15,"ref":"ניידת — על סדאן","real":[4.9,1.86,1.47]},
  "VS-PL-02": {"L":4.9,"W":1.9,"H":1.75,"wb":2.88,"of":0.94,"or":1.08,"hood":1.22,"ws":0.66,"roof":2.42,"rw":0.25,"trunk":0.35,"nose":0.94,"belt":1.11,"tail":1.09,"gc":0.21,"ref":"ניידת רכב שטח","real":[4.9,1.95,1.75]},
  "VS-AM-01": {"L":6.5,"W":2.3,"H":2.75,"wb":3.65,"of":0.95,"or":1.9,"hood":0.8,"ws":0.74,"roof":4.85,"rw":0,"trunk":0.11,"nose":1,"belt":1.15,"tail":1.12,"gc":0.2,"ref":"אמבולנס ואן","real":[6.4,2.25,2.75],"cab":1.3},
  "VS-AM-02": {"L":6.5,"W":2.3,"H":3,"wb":3.8,"of":0.95,"or":1.75,"hood":0.95,"ws":0.45,"roof":1.4,"rw":0.03,"trunk":3.67,"nose":1.1,"belt":1.3,"tail":1.2,"gc":0.24,"ref":"אמבולנס עם תיבה","real":[7,2.4,3],"box":3},
  "VS-FR-01": {"L":9.5,"W":2.5,"H":3.3,"wb":4.8,"of":1.4,"or":3.3,"hood":0.3,"ws":0.35,"roof":2.3,"rw":0.02,"trunk":6.53,"nose":1.4,"belt":1.55,"tail":1.4,"gc":0.28,"ref":"כבאית סולם — קבינת צוות","real":[9.5,2.5,3.3],"box":3.3},
  "VS-FR-02": {"L":9.5,"W":2.5,"H":3.2,"wb":4.6,"of":1.4,"or":3.5,"hood":0.3,"ws":0.35,"roof":2.25,"rw":0.02,"trunk":6.58,"nose":1.4,"belt":1.55,"tail":1.4,"gc":0.28,"ref":"כבאית מים — קבינת צוות","real":[8.6,2.5,3.2],"box":3.2},
  "VS-TW-01": {"L":9,"W":2.5,"H":2.7,"wb":5,"of":1.3,"or":2.7,"hood":0.9,"ws":0.45,"roof":1.1,"rw":0.03,"trunk":6.52,"nose":1.2,"belt":1.38,"tail":1.1,"gc":0.25,"ref":"גרר קל — קבינה ומשטח (המעטפת של היום: משאית 9 מ׳)","real":[6.8,2.3,2.6]},
  "VS-TW-02": {"L":9,"W":2.5,"H":3,"wb":5.1,"of":1.35,"or":2.55,"hood":0.3,"ws":0.35,"roof":1.7,"rw":0.02,"trunk":6.63,"nose":1.35,"belt":1.5,"tail":1.2,"gc":0.28,"ref":"גרר כבד — קבינה מעל המנוע","real":[9.5,2.55,3.1]},
  "VS-DL-01": {"L":5.5,"W":2,"H":2.4,"wb":3.4,"of":0.95,"or":1.15,"hood":0.78,"ws":0.72,"roof":3.82,"rw":0,"trunk":0.18,"nose":0.98,"belt":1.12,"tail":1.1,"gc":0.19,"ref":"ואן משלוחים","real":[5.5,2,2.4],"cab":1.25},
  "VS-DL-02": {"L":9,"W":2.5,"H":3.2,"wb":5.1,"of":1.3,"or":2.6,"hood":0.2,"ws":0.32,"roof":1.6,"rw":0.02,"trunk":6.86,"nose":1.3,"belt":1.45,"tail":1.3,"gc":0.26,"ref":"משאית תיבה למשלוחים","real":[8,2.5,3.4],"box":3.2},
  "VS-MN-01": {"L":5.4,"W":2,"H":1.95,"wb":3.25,"of":0.93,"or":1.22,"hood":1.42,"ws":0.55,"roof":1.55,"rw":0.1,"trunk":1.78,"nose":1.02,"belt":1.22,"tail":1.18,"gc":0.23,"ref":"טנדר תחזוקה עירוני — דאבל קבינה, גגון אורות","real":[5.35,1.9,1.95],"floor":0.88},
  "VS-GS-01": {"L":5.5,"W":2,"H":2.3,"wb":3.4,"of":0.95,"or":1.15,"hood":0.8,"ws":0.72,"roof":3.78,"rw":0,"trunk":0.2,"nose":0.98,"belt":1.12,"tail":1.1,"gc":0.19,"ref":"ואן שירות","real":[5,1.95,2.2],"cab":1.25},
  "VH-LM-01": {"L":8.53,"W":1.99,"H":1.48,"wb":6.17,"of":1.07,"or":1.29,"hood":1.55,"ws":0.7,"roof":4.6,"rw":0.55,"trunk":1.13,"nose":0.73,"belt":0.98,"tail":1,"gc":0.15,"ref":"לימוזינת מתיחה קלאסית — גוף ארוך אחד, 4 חלונות בצד","real":[8.53,1.99,1.48],"wd":0.7,"pillars":[3.375,4.925,5.9],"doors":[3.4,4.9,5.95,7],"door":[{"side":"L","x0":5.95,"x1":7,"hinge":"front","type":"hinged","z0":0.3,"z1":1.4,"angle":65,"role":"driver"},{"side":"R","x0":5.95,"x1":7,"hinge":"front","type":"hinged","z0":0.3,"z1":1.4,"angle":65,"role":"front"},{"side":"L","x0":3.4,"x1":4.9,"hinge":"front","type":"hinged","z0":0.3,"z1":1.42,"angle":70,"role":"passengers"},{"side":"R","x0":3.4,"x1":4.9,"hinge":"front","type":"hinged","z0":0.3,"z1":1.42,"angle":70,"role":"passengers"},{"side":"rear","x0":0,"x1":1.13,"hinge":"front","type":"lift","z0":0.75,"z1":1,"angle":80,"role":"trunk","bags":3}]},
  "VH-PR-05": {"L":4.5,"W":1.9,"H":1.2,"wb":2.71,"of":0.87,"or":0.92,"hood":1.46,"ws":0.66,"roof":1.08,"rw":0.42,"trunk":0.88,"nose":0.68,"belt":0.92,"tail":0.95,"gc":0.13,"wd":0.73,"pt":0.1,"door":[{"side":"L","x0":1.8,"x1":3,"hinge":"front","type":"hinged","z0":0.28,"z1":0.97,"angle":65,"role":"driver"},{"side":"R","x0":1.8,"x1":3,"hinge":"front","type":"hinged","z0":0.28,"z1":0.97,"angle":65,"role":"front"},{"side":"rear","x0":0,"x1":0.88,"hinge":"front","type":"lift","z0":0.7,"z1":0.95,"angle":72,"role":"trunk","bags":2}],"real":[4.77,1.92,1.35],"realFrom":"ref"},
  "VH-SD-05": {"L":4.8,"W":1.85,"H":1.43,"wb":2.86,"of":0.84,"or":1.1,"hood":1.42,"ws":0.72,"roof":1.3,"rw":0.62,"trunk":0.74,"nose":0.7,"belt":0.94,"tail":0.98,"gc":0.12,"wd":0.68,"pt":0.1,"door":[{"side":"L","x0":2.28,"x1":3.33,"hinge":"front","type":"hinged","z0":0.27,"z1":1.38,"angle":65,"role":"driver"},{"side":"R","x0":2.28,"x1":3.33,"hinge":"front","type":"hinged","z0":0.27,"z1":1.38,"angle":65,"role":"front"},{"side":"L","x0":1.32,"x1":2.24,"hinge":"front","type":"hinged","z0":0.27,"z1":1.38,"angle":70,"role":"rear"},{"side":"R","x0":1.32,"x1":2.24,"hinge":"front","type":"hinged","z0":0.27,"z1":1.38,"angle":70,"role":"rear"},{"side":"rear","x0":0,"x1":0.74,"hinge":"front","type":"lift","z0":0.73,"z1":0.98,"angle":72,"role":"trunk","bags":3}],"real":[4.79,1.9,1.43],"realFrom":"ref"},
  "VH-PK-04": {"L":5.4,"W":2,"H":1.92,"wb":3.27,"of":0.95,"or":1.18,"hood":1.45,"ws":0.55,"roof":1.55,"rw":0.1,"trunk":1.75,"nose":1.12,"belt":1.3,"tail":1.22,"gc":0.27,"floor":0.95,"wd":0.83,"pt":0.6,"door":[{"side":"L","x0":2.92,"x1":3.9,"hinge":"front","type":"hinged","z0":0.42,"z1":1.78,"angle":65,"role":"driver"},{"side":"R","x0":2.92,"x1":3.9,"hinge":"front","type":"hinged","z0":0.42,"z1":1.78,"angle":65,"role":"front"},{"side":"L","x0":2.03,"x1":2.88,"hinge":"front","type":"hinged","z0":0.42,"z1":1.78,"angle":70,"role":"rear"},{"side":"R","x0":2.03,"x1":2.88,"hinge":"front","type":"hinged","z0":0.42,"z1":1.78,"angle":70,"role":"rear"},{"side":"rear","x0":0,"x1":0.08,"hinge":"bottom","type":"drop","z0":0.95,"z1":1.22,"angle":90,"role":"tailgate","bags":6}],"real":[5.38,2.03,1.92],"realFrom":"ref"},
  "VH-SU-06": {"L":4.8,"W":1.95,"H":2,"wb":2.89,"of":0.72,"or":1.19,"hood":1.19,"ws":0.33,"roof":2.95,"rw":0.05,"trunk":0.28,"nose":1.1,"belt":1.3,"tail":1.3,"gc":0.25,"wd":0.81,"pt":0.9,"door":[{"side":"L","x0":2.65,"x1":3.56,"hinge":"front","type":"hinged","z0":0.45,"z1":1.88,"angle":65,"role":"driver"},{"side":"R","x0":2.65,"x1":3.56,"hinge":"front","type":"hinged","z0":0.45,"z1":1.88,"angle":65,"role":"front"},{"side":"L","x0":1.75,"x1":2.61,"hinge":"front","type":"hinged","z0":0.45,"z1":1.88,"angle":70,"role":"rear"},{"side":"R","x0":1.75,"x1":2.61,"hinge":"front","type":"hinged","z0":0.45,"z1":1.88,"angle":70,"role":"rear"},{"side":"rear","x0":0,"x1":0.1,"hinge":"side","type":"hinged","z0":0.55,"z1":1.85,"angle":90,"role":"rear","bags":4}],"real":[4.64,1.79,2],"realFrom":"ref"},
  "VH-SD-06": {"L":4.8,"W":1.85,"H":1.44,"wb":2.92,"of":0.87,"or":1.01,"hood":1.07,"ws":1.02,"roof":1.32,"rw":0.71,"trunk":0.68,"nose":0.66,"belt":0.95,"tail":0.98,"gc":0.14,"wd":0.67,"pt":0.2,"glassRoof":0.55,"door":[{"side":"L","x0":2.62,"x1":3.68,"hinge":"front","type":"hinged","z0":0.29,"z1":1.38,"angle":65,"role":"driver"},{"side":"R","x0":2.62,"x1":3.68,"hinge":"front","type":"hinged","z0":0.29,"z1":1.38,"angle":65,"role":"front"},{"side":"L","x0":1.62,"x1":2.58,"hinge":"front","type":"hinged","z0":0.29,"z1":1.38,"angle":70,"role":"rear"},{"side":"R","x0":1.62,"x1":2.58,"hinge":"front","type":"hinged","z0":0.29,"z1":1.38,"angle":70,"role":"rear"},{"side":"rear","x0":0,"x1":0.68,"hinge":"front","type":"lift","z0":0.73,"z1":0.98,"angle":72,"role":"trunk","bags":3}],"real":[4.72,1.85,1.44],"realFrom":"ref"},
  "VH-SU-07": {"L":4.8,"W":1.95,"H":1.61,"wb":3.11,"of":0.83,"or":0.86,"hood":1.04,"ws":0.95,"roof":2.02,"rw":0.39,"trunk":0.4,"nose":0.82,"belt":1,"tail":1.05,"gc":0.16,"wd":0.74,"pt":0.2,"door":[{"side":"L","x0":2.62,"x1":3.71,"hinge":"front","type":"hinged","z0":0.31,"z1":1.56,"angle":65,"role":"driver"},{"side":"R","x0":2.62,"x1":3.71,"hinge":"front","type":"hinged","z0":0.31,"z1":1.56,"angle":65,"role":"front"},{"side":"L","x0":1.55,"x1":2.58,"hinge":"front","type":"hinged","z0":0.31,"z1":1.56,"angle":70,"role":"rear"},{"side":"R","x0":1.55,"x1":2.58,"hinge":"front","type":"hinged","z0":0.31,"z1":1.56,"angle":70,"role":"rear"},{"side":"rear","x0":0,"x1":0.79,"hinge":"top","type":"lift","z0":0.75,"z1":1.56,"angle":80,"role":"tailgate","bags":4}],"real":[4.64,1.89,1.61],"realFrom":"ref"},
  "VH-HB-04": {"L":4,"W":1.75,"H":1.56,"wb":2.6,"of":0.69,"or":0.71,"hood":0.7,"ws":0.99,"roof":1.64,"rw":0.38,"trunk":0.29,"nose":0.78,"belt":1,"tail":1,"gc":0.14,"wd":0.69,"pt":0.15,"door":[{"side":"L","x0":2.27,"x1":3.25,"hinge":"front","type":"hinged","z0":0.29,"z1":1.5,"angle":65,"role":"driver"},{"side":"R","x0":2.27,"x1":3.25,"hinge":"front","type":"hinged","z0":0.29,"z1":1.5,"angle":65,"role":"front"},{"side":"L","x0":1.4,"x1":2.23,"hinge":"front","type":"hinged","z0":0.29,"z1":1.5,"angle":70,"role":"rear"},{"side":"R","x0":1.4,"x1":2.23,"hinge":"front","type":"hinged","z0":0.29,"z1":1.5,"angle":70,"role":"rear"},{"side":"rear","x0":0,"x1":0.67,"hinge":"top","type":"lift","z0":0.7,"z1":1.51,"angle":80,"role":"tailgate","bags":2}],"real":[4.26,1.81,1.56],"realFrom":"ref"},
  "VH-HB-05": {"L":2.7,"W":1.66,"H":1.55,"wb":1.87,"of":0.45,"or":0.38,"hood":0.45,"ws":0.75,"roof":1.1,"rw":0.25,"trunk":0.15,"nose":0.78,"belt":1,"tail":1,"gc":0.15,"wd":0.6,"pt":0.2,"door":[{"side":"L","x0":1.1,"x1":2.2,"hinge":"front","type":"hinged","z0":0.3,"z1":1.48,"angle":65,"role":"driver"},{"side":"R","x0":1.1,"x1":2.2,"hinge":"front","type":"hinged","z0":0.3,"z1":1.48,"angle":65,"role":"front"},{"side":"rear","x0":0,"x1":0.4,"hinge":"top","type":"lift","z0":0.55,"z1":1.45,"angle":80,"role":"tailgate","bags":1}],"real":[2.7,1.66,1.55],"realFrom":"ref"},
  "VH-SU-08": {"L":4,"W":1.75,"H":1.56,"wb":2.45,"of":0.83,"or":0.72,"hood":0.96,"ws":0.72,"roof":1.53,"rw":0.43,"trunk":0.36,"nose":0.88,"belt":1.03,"tail":1.02,"gc":0.17,"wd":0.67,"pt":0.5,"door":[{"side":"L","x0":2.05,"x1":2.99,"hinge":"front","type":"hinged","z0":0.32,"z1":1.5,"angle":65,"role":"driver"},{"side":"R","x0":2.05,"x1":2.99,"hinge":"front","type":"hinged","z0":0.32,"z1":1.5,"angle":65,"role":"front"},{"side":"L","x0":1.2,"x1":2.01,"hinge":"front","type":"hinged","z0":0.32,"z1":1.5,"angle":70,"role":"rear"},{"side":"R","x0":1.2,"x1":2.01,"hinge":"front","type":"hinged","z0":0.32,"z1":1.5,"angle":70,"role":"rear"},{"side":"rear","x0":0,"x1":0.79,"hinge":"top","type":"lift","z0":0.72,"z1":1.51,"angle":80,"role":"tailgate","bags":3}],"real":[4.18,1.77,1.56],"realFrom":"ref"},
  "VH-WG-01": {"L":4.8,"W":1.85,"H":1.47,"wb":2.75,"of":0.93,"or":1.12,"hood":1.28,"ws":0.74,"roof":2.15,"rw":0.31,"trunk":0.32,"nose":0.72,"belt":0.97,"tail":0.95,"gc":0.14,"wd":0.64,"pt":0.3,"door":[{"side":"L","x0":2.47,"x1":3.47,"hinge":"front","type":"hinged","z0":0.29,"z1":1.4,"angle":65,"role":"driver"},{"side":"R","x0":2.47,"x1":3.47,"hinge":"front","type":"hinged","z0":0.29,"z1":1.4,"angle":65,"role":"front"},{"side":"L","x0":1.45,"x1":2.43,"hinge":"front","type":"hinged","z0":0.29,"z1":1.4,"angle":70,"role":"rear"},{"side":"R","x0":1.45,"x1":2.43,"hinge":"front","type":"hinged","z0":0.29,"z1":1.4,"angle":70,"role":"rear"},{"side":"rear","x0":0,"x1":0.63,"hinge":"top","type":"lift","z0":0.68,"z1":1.42,"angle":80,"role":"tailgate","bags":4}],"real":[4.69,1.83,1.47],"realFrom":"ref"},
  "VH-WG-02": {"L":4.8,"W":1.85,"H":1.6,"wb":2.71,"of":0.92,"or":1.17,"hood":1.28,"ws":0.78,"roof":2.2,"rw":0.26,"trunk":0.28,"nose":0.8,"belt":1.02,"tail":1,"gc":0.21,"wd":0.73,"pt":0.4,"door":[{"side":"L","x0":2.42,"x1":3.47,"hinge":"front","type":"hinged","z0":0.36,"z1":1.55,"angle":65,"role":"driver"},{"side":"R","x0":2.42,"x1":3.47,"hinge":"front","type":"hinged","z0":0.36,"z1":1.55,"angle":65,"role":"front"},{"side":"L","x0":1.42,"x1":2.38,"hinge":"front","type":"hinged","z0":0.36,"z1":1.55,"angle":70,"role":"rear"},{"side":"R","x0":1.42,"x1":2.38,"hinge":"front","type":"hinged","z0":0.36,"z1":1.55,"angle":70,"role":"rear"},{"side":"rear","x0":0,"x1":0.54,"hinge":"top","type":"lift","z0":0.75,"z1":1.55,"angle":80,"role":"tailgate","bags":4}],"real":[4.87,1.88,1.6],"realFrom":"ref"},
  "VH-MV-04": {"L":4.8,"W":1.85,"H":1.64,"wb":3.06,"of":0.78,"or":0.96,"hood":1,"ws":0.9,"roof":2.3,"rw":0.22,"trunk":0.38,"nose":0.9,"belt":1.08,"tail":1.06,"gc":0.2,"wd":0.66,"pt":0.3,"door":[{"side":"L","x0":2.75,"x1":3.75,"hinge":"front","type":"hinged","z0":0.35,"z1":1.59,"angle":65,"role":"driver"},{"side":"R","x0":2.75,"x1":3.75,"hinge":"front","type":"hinged","z0":0.35,"z1":1.59,"angle":65,"role":"front"},{"side":"L","x0":1.7,"x1":2.71,"hinge":"front","type":"hinged","z0":0.35,"z1":1.59,"angle":70,"role":"rear"},{"side":"R","x0":1.7,"x1":2.71,"hinge":"front","type":"hinged","z0":0.35,"z1":1.59,"angle":70,"role":"rear"},{"side":"rear","x0":0,"x1":0.6,"hinge":"top","type":"lift","z0":0.75,"z1":1.58,"angle":80,"role":"tailgate","bags":4}],"real":[4.55,1.78,1.63],"realFrom":"ref"},
  "VH-SP-05": {"L":4.78,"W":2,"H":1.13,"wb":2.7,"of":1.1,"or":0.98,"hood":1.12,"ws":1,"roof":0.62,"rw":1.3,"trunk":0.74,"nose":0.4,"belt":0.8,"tail":0.96,"gc":0.11,"door":[{"side":"L","x0":1.98,"x1":3.26,"hinge":"front","type":"scissor","z0":0.16,"z1":1.1,"angle":80,"tilt":8,"role":"driver"},{"side":"R","x0":1.98,"x1":3.26,"hinge":"front","type":"scissor","z0":0.16,"z1":1.1,"angle":80,"tilt":8,"role":"front"},{"side":"front","x0":3.7,"x1":4.62,"hinge":"rear","type":"lift","z0":0.3,"z1":0.62,"angle":55,"role":"frunk","bags":1},{"side":"rear","x0":0.2,"x1":1.5,"hinge":"front","type":"lift","z0":0.8,"z1":0.98,"angle":40,"role":"engine","bags":0}],"wd":0.69,"real":[4.78,2,1.13]},
  "VH-SP-06": {"L":4.8,"W":1.98,"H":1.06,"wb":2.82,"of":1,"or":0.98,"hood":1.3,"ws":0.8,"roof":0.45,"rw":0.6,"trunk":1.65,"nose":0.34,"belt":0.64,"tail":0.72,"gc":0.1,"door":[{"side":"L","x0":2.25,"x1":3.38,"hinge":"front","type":"butterfly","z0":0.16,"z1":1.02,"angle":70,"tilt":24,"role":"driver"},{"side":"R","x0":2.25,"x1":3.38,"hinge":"front","type":"butterfly","z0":0.16,"z1":1.02,"angle":70,"tilt":24,"role":"front"},{"side":"front","x0":3.9,"x1":4.66,"hinge":"rear","type":"lift","z0":0.28,"z1":0.54,"angle":50,"role":"frunk","bags":1},{"side":"rear","x0":0.2,"x1":1.4,"hinge":"front","type":"lift","z0":0.66,"z1":0.86,"angle":35,"role":"engine","bags":0}],"wd":0.66,"real":[4.8,1.98,1.06]},
  "VH-GV-01": {"L":4.98,"W":2,"H":1.78,"wb":2.97,"of":0.86,"or":1.15,"hood":1.56,"ws":0.3,"roof":0.76,"rw":0.08,"trunk":2.28,"nose":1.08,"belt":1.2,"tail":1.12,"gc":0.22,"door":[{"side":"L","x0":2.28,"x1":3.3,"hinge":"front","type":"hinged","z0":0.38,"z1":1.74,"angle":65,"role":"driver"},{"side":"R","x0":2.28,"x1":3.3,"hinge":"front","type":"hinged","z0":0.38,"z1":1.74,"angle":65,"role":"front"},{"side":"rear","x0":0,"x1":0.06,"hinge":"bottom","type":"drop","z0":0.78,"z1":1.12,"angle":90,"role":"tailgate","bags":6}],"wd":0.72,"real":[4.98,2,1.78],"floor":0.78},
  "BUS-01": {"L":12,"W":2.55,"H":3.1,"wb":5.9,"of":2.7,"or":3.4,"hood":0.05,"ws":0.3,"roof":11.55,"rw":0.05,"trunk":0.05,"nose":0.95,"belt":1.05,"tail":3,"gc":0.3,"ref":"אוטובוס עירוני רצפה נמוכה — 3 דלתות, חזית זקופה (שורה חדשה, 3D סבב 1)","real":[12,2.55,3.1],"wd":1,"box":3.1,"isNew":1,"door":[{"side":"R","x0":10.55,"x1":11.75,"type":"slide","z0":0.3,"z1":2.4,"role":"front"},{"side":"R","x0":5.6,"x1":6.8,"type":"slide","z0":0.3,"z1":2.4,"role":"mid"},{"side":"R","x0":1.6,"x1":2.8,"type":"slide","z0":0.3,"z1":2.4,"role":"rear"}]}
};

/** הרכב האמיתי שהוא הייחוס של כל דגם: [שם, אורך, רוחב, גובה, בין הסרנים] (מ׳). במשחק — צורה מקורית ושם בדיוני. */
export const CAR_REF = {
  "VH-HB-01": ["Volkswagen Polo",4.07,1.75,1.46,2.56],
  "VH-HB-02": ["Volkswagen Golf GTI",4.29,1.79,1.46,2.63],
  "VH-HB-03": ["MINI Cooper 5 דלתות",4.01,1.73,1.43,2.57],
  "VH-SD-01": ["Toyota Corolla סדאן",4.63,1.78,1.43,2.7],
  "VH-SD-02": ["Toyota Camry",4.88,1.84,1.45,2.83],
  "VH-SD-03": ["Škoda Octavia ליפטבק",4.69,1.83,1.47,2.69],
  "VH-SD-04": ["Mazda3 סדאן",4.66,1.8,1.44,2.73],
  "VH-SU-01": ["Hyundai Tucson",4.5,1.87,1.65,2.68],
  "VH-SU-02": ["Kia Sorento",4.81,1.9,1.7,2.82],
  "VH-SU-03": ["Toyota RAV4",4.6,1.86,1.69,2.69],
  "VH-SU-04": ["Toyota Land Cruiser Prado",4.84,1.89,1.85,2.79],
  "VH-SU-05": ["BMW X4",4.75,1.92,1.62,2.86],
  "VH-MV-01": ["Toyota Sienna",5.17,1.99,1.77,3.06],
  "VH-MV-02": ["Volkswagen Touran",4.53,1.83,1.66,2.79],
  "VH-MV-03": ["Kia Carnival",5.16,2,1.78,3.09],
  "VH-PK-01": ["Toyota Hilux קבינה בודדת",5.27,1.8,1.7,3.09],
  "VH-PK-02": ["Toyota Hilux דאבל קבינה",5.33,1.86,1.82,3.09],
  "VH-PK-03": ["Ford Maverick",5.07,1.84,1.75,3.08],
  "VH-PR-01": ["BMW סדרה 5",4.94,1.87,1.48,2.98],
  "VH-PR-02": ["Mercedes-Benz S-Class",5.18,1.95,1.5,3.11],
  "VH-PR-03": ["BMW סדרה 8 קופה",4.85,1.9,1.34,2.82],
  "VH-PR-04": ["Porsche Cayenne",4.93,1.98,1.7,2.9],
  "VH-SP-01": ["Aston Martin Vantage (2018–)",4.47,1.94,1.27,2.7],
  "VH-SP-02": ["McLaren 720S",4.54,1.93,1.2,2.67],
  "VH-SP-03": ["Mazda MX-5",3.92,1.74,1.23,2.31],
  "VH-SP-04": ["Ford Mustang",4.79,1.92,1.38,2.72],
  "VH-LM-01": ["Lincoln Town Car 120″ (לימוזינת מתיחה)",8.53,1.99,1.48,6.17],
  "VH-PR-05": ["Lexus LC 500 Convertible",4.77,1.92,1.35,2.87],
  "VH-SD-05": ["BMW M3 (G80)",4.79,1.9,1.43,2.86],
  "VH-PK-04": ["Ford Ranger Raptor",5.38,2.03,1.92,3.27],
  "VH-SU-06": ["Land Rover Defender 110 (הקלאסי)",4.64,1.79,2,2.79],
  "VH-SD-06": ["Tesla Model 3",4.72,1.85,1.44,2.88],
  "VH-SU-07": ["Hyundai Ioniq 5",4.64,1.89,1.61,3],
  "VH-HB-04": ["Volkswagen ID.3",4.26,1.81,1.56,2.77],
  "VH-HB-05": ["Smart ForTwo",2.7,1.66,1.55,1.87],
  "VH-SU-08": ["Toyota Yaris Cross",4.18,1.77,1.56,2.56],
  "VH-WG-01": ["Škoda Octavia Combi",4.69,1.83,1.47,2.69],
  "VH-WG-02": ["Subaru Outback",4.87,1.88,1.6,2.75],
  "VH-MV-04": ["Dacia Jogger",4.55,1.78,1.63,2.9],
  "VH-SP-05": ["Lamborghini Aventador (למידות בלבד)",4.78,2.03,1.14,2.7],
  "VH-SP-06": ["מכונית־על עם מנוע באמצע (למידות בלבד)",4.8,1.98,1.08,2.82],
  "VH-GV-01": ["טנדר עבודה אמריקאי, חצי טון, סוף שנות ה-60 / ה-70 — קבינה בודדת וארגז של 6.5 רגל (למידות בלבד)",4.98,2,1.78,2.97],
  "BUS-01": ["אוטובוס עירוני 12 מ׳ (מידות בלבד)",12,2.55,3.1,5.9]
};

/** שם עברי קצר לכל דגם */
export const CAR_NAME = {
  "VH-HB-01": "האצ׳בק עירונית 5 דלתות",
  "VH-HB-02": "האצ׳בק ספורטיבית 3 דלתות",
  "VH-HB-03": "מיני 5 דלתות",
  "VH-SD-01": "סדאן קומפקטית",
  "VH-SD-02": "סדאן משפחתית (D)",
  "VH-SD-03": "ליפטבק",
  "VH-SD-04": "סדאן קומפקטית ארוכת חרטום (דגם האב של הסדאן)",
  "VH-SU-01": "קרוסאובר",
  "VH-SU-02": "רכב שטח גדול",
  "VH-SU-03": "רכב שטח בינוני (המעטפת של היום 4.8 מ׳)",
  "VH-SU-04": "רכב שטח קלאסי",
  "VH-SU-05": "קרוסאובר קופה",
  "VH-MV-01": "מיניוואן",
  "VH-MV-02": "מיניוואן קומפקטית בהגדלה של המעטפת (5.1 מ׳)",
  "VH-MV-03": "מיניוואן משפחתית גדולה",
  "VH-PK-01": "טנדר",
  "VH-PK-02": "טנדר דאבל קבינה",
  "VH-PK-03": "טנדר קומפקטי",
  "VH-PR-01": "סדאן פרימיום",
  "VH-PR-02": "סלון יוקרה ארוך",
  "VH-PR-03": "קופה יוקרה / גרנד טורר (D‑388)",
  "VH-PR-04": "רכב שטח ספורטיבי יוקרתי (D‑388)",
  "VH-SP-01": "קופה ספורט יוקרתית מודרנית",
  "VH-SP-02": "מכונית־על מודרנית",
  "VH-SP-03": "רודסטר",
  "VH-SP-04": "קופה שרירים",
  "VH-VN-01": "ואן מטען",
  "VH-VN-02": "ואן מטען ארוך",
  "VH-VN-03": "ואן חלוקה קצר",
  "VH-TR-01": "משאית קלה",
  "VS-TX-01": "מונית",
  "VS-TX-02": "מונית מיניוואן (המעטפת של המונית 4.8 מ׳)",
  "VS-PL-01": "ניידת",
  "VS-PL-02": "ניידת רכב שטח",
  "VS-AM-01": "אמבולנס ואן",
  "VS-AM-02": "אמבולנס עם תיבה",
  "VS-FR-01": "כבאית סולם",
  "VS-FR-02": "כבאית מים",
  "VS-TW-01": "גרר קל",
  "VS-TW-02": "גרר כבד",
  "VS-DL-01": "ואן משלוחים",
  "VS-DL-02": "משאית תיבה למשלוחים",
  "VS-MN-01": "טנדר תחזוקה עירוני",
  "VS-GS-01": "ואן שירות",
  "VH-LM-01": "לימוזינת מתיחה קלאסית",
  "BUS-01": "אוטובוס עירוני",
  "VH-PR-05": "קבריולט יוקרתי",
  "VH-SD-05": "סדאן ספורט",
  "VH-PK-04": "טנדר שטח ספורטיבי",
  "VH-SU-06": "רכב שטח קלאסי",
  "VH-SD-06": "סדאן חשמלית",
  "VH-SU-07": "קרוסאובר חשמלי",
  "VH-HB-04": "האצ׳בק חשמלית",
  "VH-HB-05": "מיקרו עירונית",
  "VH-SU-08": "קרוסאובר עירוני קטן",
  "VH-WG-01": "סטיישן משפחתית",
  "VH-WG-02": "סטיישן מוגבהת",
  "VH-MV-04": "שבעה־מושבית קומפקטית",
  "VH-SP-05": "מכונית־העל טריז",
  "VH-SP-06": "מכונית־העל שביט",
  "VH-GV-01": "הטנדר של סבא"
};

/** הקוטר החיצוני של הגלגל לפי הסוג (מ׳) — R70WD */
export const WHEEL_D = {"hatch":0.63,"sedan":0.67,"prem":0.7,"suv":0.74,"mv":0.68,"sport":0.68,"van":0.7,"pk":0.78,"truck":0.95};

/** המעטפת של כל מחלקה בכביש (אורך, רוחב — מ׳) — FLEET_REAL של 011. האוטובוס, האוטוקר והסמיטריילר — רק כאן */
export const FLEET_REAL = {"Compact":[4,1.75],"Sedan":[4.8,1.85],"SUV":[4.8,1.95],"Minivan":[5.1,1.95],"Van":[5.5,2],"Pickup":[5.4,2],"Sports":[4.5,1.9],"Premium":[5.1,1.9],"Taxi":[4.8,1.85],"Police":[4.9,1.9],"Ambulance":[6.5,2.3],"FireTruck":[9.5,2.5],"Truck":[9,2.5],"Bus":[12,2.55],"Coach":[12.2,2.55],"Semi":[16.5,2.55],"Trailer":[13.6,2.55]};

/** גיליון העיצוב לפי הסוג (VD_T): zf/zr — כמה מהאורך תופס העיגול של החרטום/הזנב, pf/pr — חדות העיגול, fl — בליטת קשתות הגלגלים,
    pt — כמה הגלגל בולט, hood/hl/gr/tl — סגנון (שמות שהוחלפו מהמקור בשביל הסינון: tl/hl 'line' — פס אור רציף, gr 'slit' / 'vslits' — סורג צר / אנכי, gr 'ribs' — סורג צלעות, feat 'rollcage' / 'pushguard') מכסה המנוע, הפנסים, הגריל ופנסי הזנב, doors — מספר הדלתות */
export const DESIGN_T = {
  "hatch": {"zf":0.13,"pf":2.9,"zr":0.07,"pr":4.2,"tf":0.07,"tr":0.04,"fl":0.9,"pt":0.35,"hood":"flat","hl":"slim","gr":"wide","tl":"L","sb":0.065,"doors":4},
  "sedan": {"zf":0.13,"pf":3.1,"zr":0.09,"pr":3.6,"tf":0.07,"tr":0.05,"fl":0.7,"pt":0.3,"hood":"twin","hl":"slim","gr":"wide","tl":"line","sb":0.06,"doors":4},
  "suv": {"zf":0.09,"pf":4.6,"zr":0.05,"pr":5.5,"tf":0.05,"tr":0.03,"fl":1.5,"pt":0.9,"hood":"dome","hl":"rect","gr":"big","tl":"vert","sb":0.07,"doors":4},
  "mv": {"zf":0.1,"pf":3.4,"zr":0.04,"pr":6,"tf":0.06,"tr":0.02,"fl":0.6,"pt":0.3,"hood":"short","hl":"wrap","gr":"slit","tl":"vert","sb":0.065,"doors":4},
  "pk": {"zf":0.08,"pf":5,"zr":0.03,"pr":8,"tf":0.04,"tr":0,"fl":1.7,"pt":1.1,"hood":"twin","hl":"rect","gr":"ribs","tl":"vert","sb":0.07,"doors":4},
  "prem": {"zf":0.14,"pf":3,"zr":0.1,"pr":3.4,"tf":0.07,"tr":0.05,"fl":0.8,"pt":0.3,"hood":"long","hl":"split","gr":"big","tl":"line","sb":0.06,"doors":4},
  "sport": {"zf":0.2,"pf":2.3,"zr":0.12,"pr":2.9,"tf":0.12,"tr":0.07,"fl":1.9,"pt":0.45,"hood":"vents","hl":"slim","gr":"intakes","tl":"line","sb":0.07,"doors":2},
  "van": {"zf":0.06,"pf":5.5,"zr":0.03,"pr":9,"tf":0.04,"tr":0,"fl":0.5,"pt":0.35,"hood":"short","hl":"rect","gr":"slit","tl":"vert","sb":0.06,"doors":2},
  "truck": {"zf":0.05,"pf":6.5,"zr":0.02,"pr":10,"tf":0.03,"tr":0,"fl":0.4,"pt":0.7,"hood":"cab","hl":"rect","gr":"ribs","tl":"vert","sb":0.05,"doors":2}
};

/** גיליון העיצוב של כל דגם — גובר על DESIGN_T; feat — הפרטים (roofBlack, rails, spoiler, pano, rollbar, basket…) */
export const DESIGN_M = {
  "VH-HB-01": {"hl":"round","gr":"slit","hood":"flat"},
  "VH-HB-02": {"hl":"slim","gr":"wide","hood":"twin","feat":["roofBlack","roofSpoiler"],"doors":2},
  "VH-HB-03": {"hl":"round","gr":"oval","hood":"dome","zf":0.11,"pf":2.6,"feat":["roofContrast"],"doors":2},
  "VH-SD-01": {"hl":"rect","gr":"slit","hood":"flat","tl":"L"},
  "VH-SD-02": {"hl":"slim","gr":"wide","hood":"twin","feat":["fin"]},
  "VH-SD-03": {"hl":"line","gr":"none","hood":"flat","zr":0.11,"pr":2.8,"feat":["hatchline"]},
  "VH-SD-04": {"hl":"quad","gr":"ribs","hood":"long","tl":"round","feat":["lip"]},
  "VH-SU-01": {"hl":"split","gr":"wide","feat":["railsBlack"]},
  "VH-SU-02": {"hl":"rect","gr":"big","feat":["sun","rails"]},
  "VH-SU-03": {"hl":"slim","gr":"slit","hood":"twin","feat":["ribs"]},
  "VH-SU-04": {"hl":"round","gr":"vslits","hood":"flat","pf":7,"zf":0.06,"fl":1.9,"pt":1.4,"feat":["basket"]},
  "VH-SU-05": {"hl":"slim","gr":"wide","hood":"twin","tl":"line","zr":0.09,"pr":3.4,"feat":["roofBlack"]},
  "VH-MV-01": {"hl":"wrap","gr":"slit","feat":["slidetrack"]},
  "VH-MV-02": {"hl":"wrap","gr":"wide","feat":["pano"]},
  "VH-MV-03": {"hl":"split","gr":"big","feat":["rails","slidetrack"]},
  "VH-PK-01": {"hl":"rect","gr":"ribs","feat":["toolbox"],"doors":2},
  "VH-PK-02": {"hl":"rect","gr":"big","feat":["tonneau"]},
  "VH-PK-03": {"hl":"round","gr":"slit","feat":["rollcage"],"doors":2},
  "VH-PR-01": {"hl":"split","gr":"big","feat":["sun"]},
  "VH-PR-02": {"hl":"slim","gr":"big","hood":"long","feat":["pano"]},
  "VH-PR-03": {"hl":"slim","gr":"wide","hood":"long","zf":0.18,"pf":2.6,"feat":["hoodvents"],"doors":2},
  "VH-PR-04": {"hl":"line","gr":"big","feat":["sun","rails"]},
  "VH-SP-01": {"hl":"slim","gr":"intakes","hood":"twin","feat":["stripes","spoiler"]},
  "VH-SP-02": {"hl":"slim","gr":"intakes","hood":"vents","zf":0.24,"pf":2,"feat":["enginevents"]},
  "VH-SP-03": {"hl":"round","gr":"oval","hood":"long","zf":0.2,"pf":2.4},
  "VH-SP-04": {"hl":"quad","gr":"ribs","hood":"flat","zf":0.12,"pf":3.4},
  "VH-VN-01": {"hl":"rect","gr":"slit","feat":["roofvents"]},
  "VH-VN-02": {"hl":"wrap","gr":"wide","feat":["ladder"]},
  "VH-VN-03": {"hl":"round","gr":"slit","feat":["deflector"]},
  "VH-TR-01": {"hl":"rect","gr":"ribs"},
  "VS-TX-01": {"hl":"rect","gr":"slit"},
  "VS-TX-02": {"hl":"wrap","gr":"slit"},
  "VS-PL-01": {"hl":"slim","gr":"wide","feat":["pushguard"]},
  "VS-PL-02": {"hl":"split","gr":"big","feat":["pushguard"]},
  "VS-AM-01": {"hl":"rect","gr":"slit"},
  "VS-AM-02": {"hl":"rect","gr":"ribs"},
  "VS-FR-01": {"hl":"quad","gr":"ribs"},
  "VS-FR-02": {"hl":"quad","gr":"ribs"},
  "VS-TW-01": {"hl":"rect","gr":"ribs"},
  "VS-TW-02": {"hl":"round","gr":"ribs"},
  "VS-DL-01": {"hl":"wrap","gr":"wide"},
  "VS-DL-02": {"hl":"rect","gr":"slit"},
  "VS-MN-01": {"hl":"rect","gr":"ribs"},
  "VS-GS-01": {"hl":"round","gr":"slit"},
  "VH-PR-05": {"hl":"slim","gr":"big","hood":"long","tl":"line","zf":0.16,"pf":2.7,"zr":0.1,"pr":3.2,"fl":1,"feat":[],"doors":2},
  "VH-SD-05": {"hl":"slim","gr":"vslits","hood":"vents","tl":"L","zf":0.12,"pf":3.2,"zr":0.09,"pr":3.4,"fl":1.25,"feat":["lip","roofBlack"],"doors":4},
  "VH-PK-04": {"hl":"rect","gr":"big","hood":"twin","tl":"vert","zf":0.07,"pf":5.5,"fl":2.1,"pt":0.6,"feat":["rollcage"],"doors":4},
  "VH-SU-06": {"hl":"round","gr":"ribs","hood":"flat","tl":"vert","zf":0.04,"pf":8,"zr":0.03,"pr":9,"fl":0.6,"pt":0.9,"feat":["roofContrast"],"doors":4},
  "VH-SD-06": {"hl":"slim","gr":"none","hood":"flat","tl":"L","zf":0.15,"pf":2.5,"zr":0.09,"pr":3.2,"fl":0.7,"feat":["pano"],"doors":4},
  "VH-SU-07": {"hl":"quad","gr":"none","hood":"flat","tl":"line","zf":0.06,"pf":5,"zr":0.04,"pr":5.5,"fl":1,"feat":["railsBlack"],"doors":4},
  "VH-HB-04": {"hl":"wrap","gr":"none","hood":"short","tl":"line","zf":0.13,"pf":2.6,"zr":0.07,"pr":4,"fl":0.6,"feat":["roofBlack"],"doors":4},
  "VH-HB-05": {"hl":"round","gr":"wide","hood":"short","tl":"vert","zf":0.14,"pf":2.4,"zr":0.08,"pr":3.4,"tf":0.06,"tr":0.04,"fl":0.5,"pt":0.2,"sb":0.065,"feat":["roofContrast"],"doors":2},
  "VH-SU-08": {"hl":"split","gr":"big","hood":"dome","tl":"L","zf":0.1,"pf":3.8,"zr":0.06,"pr":4.5,"fl":1.4,"pt":0.5,"feat":["railsBlack","roofBlack"],"doors":4},
  "VH-WG-01": {"hl":"slim","gr":"wide","hood":"twin","tl":"L","zf":0.12,"pf":3,"zr":0.05,"pr":5,"fl":0.7,"feat":["rails"],"doors":4},
  "VH-WG-02": {"hl":"split","gr":"big","hood":"twin","tl":"L","zf":0.1,"pf":3.4,"zr":0.05,"pr":4.6,"fl":1.3,"feat":["rails"],"doors":4},
  "VH-MV-04": {"hl":"rect","gr":"ribs","hood":"flat","tl":"vert","zf":0.08,"pf":4.2,"zr":0.04,"pr":5.5,"fl":1.1,"feat":["railsBlack"],"doors":4},
  "VH-SP-05": {"hl":"slim","gr":"intakes","hood":"flat","tl":"line","zf":0.17,"pf":1.45,"zr":0.07,"pr":2.2,"tf":0.16,"tr":0.06,"fl":1.25,"pt":0.05,"sb":0.07,"doors":2,"feat":[]},
  "VH-SP-06": {"hl":"slim","gr":"none","hood":"flat","tl":"line","zf":0.22,"pf":2.2,"zr":0.16,"pr":2,"tf":0.1,"tr":0.16,"fl":1.5,"pt":0.04,"sb":0.1,"doors":2,"feat":[]},
  "VH-GV-01": {"hl":"round","gr":"ribs","hood":"flat","tl":"round","zf":0.06,"pf":3.2,"zr":0.025,"pr":7,"tf":0.05,"tr":0,"fl":1.2,"pt":0.4,"sb":0.07,"doors":2,"feat":[]}
};

/** הצבעים של הרכבים בעיר (PAL) */
export const PAINTS = [["White","#f4f6f8"],["Black","#22262b"],["Gray","#7d858e"],["Silver","#c3c9cf"],["Blue","#2f6fd0"],["Red","#d23a3a"],["Green","#2f9e5f"],["Brown","#7a4f31"],["Yellow","#f3c623"],["Orange","#ee7d2d"],["Teal","#1f9aa6"],["Purple","#7a4ccf"]];

/** הצבעים המיוחדים: מכונית־העל טריז (תמיד אחד משלושה בוהקים), שביט (שלושה עמוקים + פחם), הטנדר של סבא (כחול, גג ופס לבנים, כרום) */
export const SPECIAL_PAINT = { 'VH-SP-05': {"lime":"#8fd31a","orange":"#ff6d10","yellow":"#ffc40c"}, 'VH-SP-06': {"ice":"#4fb8e6","red":"#c8102e","purple":"#6a34c4","carbon":"#202328","belt":"#dfe6ec"}, 'VH-GV-01': {"blue":"#2c62a6","blueD":"#204c86","fade":"#4c7fb9","white":"#f1efe6","chrome":"#d9dee3","chromeD":"#8e979f","rust":"#8a4a22","rustL":"#b8692e","wood":"#b98a52","woodD":"#8c6235","floor":"#8a6a45","red":"#c3352b","orange":"#f08a1e","tomato":"#d8402e","leaf":"#3f8a3a","sack":"#c9b07a","hose":"#2f8f46","amber":"#f2a33a","tail":"#d0262a","seat":"#7a4a2e","wall":"#efede4","rim":"#eeeae0"} };

/** למה כל דגם חדש נראה כמו שהוא נראה (מ-cars14 / sp05 / sp06 / gvan) — לבונה המודל */
export const CAR_WHY = {
  "VH-PR-05": "גרנד טורר פתוח — מכסה מנוע ארוך, הגג מקופל מאחורי המושבים (הגובה — מסגרת השמשה), זנב קצר, גלגל 21″",
  "VH-SD-05": "סדאן נמוכה ורחבה — קשתות גלגל בולטות, גריל אנכי גבוה, מכסה עם בליטה, תא מטען קצר, גג שחור, שפת פיצול",
  "VH-PK-04": "דאבל קבינה גבוהה — מרווח 27 ס״מ, צמיגי שטח 83 ס״מ, קשתות רחבות, קשת ספורט בארגז",
  "VH-SU-06": "קופסה: שמשה כמעט זקופה, גג שטוח עד הזנב, דלת אחורית על ציר בצד עם הגלגל הרזרבי, גג בצבע מנוגד",
  "VH-SD-06": "חרטום קצר ונמוך בלי גריל, שמשה ארוכה ומשופעת, גג זכוכית אחד, זנב קצר",
  "VH-SU-07": "בסיס גלגלים ארוך מאוד ובליטות קצרות, חרטום נמוך בלי גריל, גג ארוך ושטוח, פנסים מרובעים",
  "VH-HB-04": "מכסה מנוע קצר מאוד, השמשה מתחילה נמוך וקדימה, גלגלים בפינות, פס אור בין הפנסים",
  "VH-HB-05": "דו־מושבית קצרה וגבוהה — כמעט בלי חרטום ובלי זנב, גלגלים בקצוות, תא הבטיחות בצבע מנוגד; באורך שלה (2.70 מ׳)",
  "VH-SU-08": "האצ׳בק מוגבהת — מרווח 17 ס״מ, חיפוי שחור בקשתות, מכסה מנוע גבוה, מסילות גג, גג שחור",
  "VH-WG-01": "גג ארוך עד הזנב בגובה של סדאן, דלת אחורית כמעט זקופה, מסילות גג",
  "VH-WG-02": "סטיישן ארוכה שהורמה — מרווח 21 ס״מ, גלגלים גדולים, חיפוי שחור סביב, מכסה מנוע ארוך",
  "VH-MV-04": "משפחתית ארוכה וגבוהה לשלוש שורות — גג ארוך וגבוה עד הזנב, חרטום קצר, דלת אחורית זקופה",
  "VH-SP-05": "טריז נמוך וחד, מנוע באמצע מאחורי הנהג, דלתות מספריים, פנסי Y, כנף, 4 פליטות במרכז",
  "VH-SP-06": "טיפה ארוכה ועגולה, בועת זכוכית קדימה, סנפיר גבי, חוט אור לכל הרוחב, דלתות פרפר, שני גוונים",
  "VH-GV-01": "טנדר ישן: מכסה מנוע ארוך בין שתי כנפיים עגולות, פנסים עגולים, סורג כרום, פגושי כרום, גג לבן ופס לבן, חישוקי פלדה לבנים, ארגז עם המטען של סבא"
};

/** הטנדר של סבא: מיקומי הפרטים (מ׳ מהחרטום / מהציר / מהקרקע) והמטען בארגז — מ-TC_GVAN (P, cargo) */
export const GVAN_DETAIL = { P: {"spear":[0.97,1.01],"handle":[2.5,2.64,1.1,1.13],"fuel":[3.02,0.9,0.045],"grille":[0.56,0.6,0.98],"slats":[0.66,0.735,0.81,0.885],"head":[0.72,0.86,0.125],"park":[0.72,0.65,0.045],"tail":[0.86,0.95,0.065],"ribs":[0.74,1.07],"bumpF":[-0.02,0.12,0.99,0.4,0.6],"bumpR":[4.86,4.97,0.97,0.44,0.6],"mirror":[1.82,1.26,1.46],"roof":[1.86,2.62],"box":[2.76,4.92],"rust":[[1.4,0.44,0.045],[2.6,0.42,0.035],[4.35,0.48,0.05],[3.26,0.44,0.03]],"scratch":[[1.98,0.8,2.34,0.76],[2.08,0.72,2.3,0.71],[3.58,0.84,3.98,0.88],[3.66,0.78,3.84,0.79]],"dent":[4.1,0.74]}, cargo: [{"k":"crate","d":[3.05,3.55],"v":[-0.62,-0.08],"z":[0.78,1.2],"fruit":"orange"},{"k":"crate","d":[3.08,3.52],"v":[0.05,0.6],"z":[0.78,1.08],"fruit":"tomato"},{"k":"tool","d":[3.7,4.02],"v":[0.2,0.6],"z":[0.78,1.03]},{"k":"sack","d":[4.05,4.55],"v":[-0.62,-0.18],"z":[0.78,0.98]},{"k":"spade","d":[3.72,4.58],"v":[-0.03,0.03],"z":[0.8,0.8400000000000001],"blade":[4.4,4.58]},{"k":"hose","d":[4.22,4.54],"v":[0.24,0.56],"z":[0.78,0.8300000000000001]}], speed: {"kmh":65,"acc":0.75} };

/** הסוג של דגם (hatch / sedan / suv / mv / pk / prem / sport / van / truck / bus / limo) — לפי הקידומת */
export function carType(id) {
  const m = /^(VH|VS)-([A-Z]{2})-/.exec(id); if (id === 'BUS-01') return 'bus'; if (!m) return 'sedan';
  const k = m[2];
  if (m[1] === 'VS') return { TX: id === 'VS-TX-02' ? 'mv' : 'sedan', PL: id === 'VS-PL-02' ? 'suv' : 'sedan', AM: 'van', FR: 'truck', TW: 'truck', DL: id === 'VS-DL-02' ? 'truck' : 'van', MN: 'pk', GS: 'van' }[k] || 'van';
  return { HB: 'hatch', SD: 'sedan', SU: 'suv', MV: 'mv', PK: 'pk', PR: 'prem', SP: 'sport', VN: 'van', TR: 'truck', WG: 'sedan', LM: 'limo', GV: 'pk' }[k] || 'sedan';
}

/** שורה מוכנה לבונה המודל. opt.real (ברירת מחדל true): האורכים מותאמים לאורך האמיתי, הרוחב לרוחב האמיתי והגבהים לגובה האמיתי
    (כשאין real — כמו שהיא). מוסיף wd (קוטר הגלגל), type ו-name. */
export function carDims(id, opt) {
  const t = CAR_T[id]; if (!t) return null; const useReal = !opt || opt.real !== false, r = useReal && t.real ? t.real : [t.L, t.W, t.H];
  const kL = r[0] / t.L, kW = r[1] / t.W, kH = r[2] / t.H, q = Object.assign({}, t);
  for (const k of ['L', 'wb', 'of', 'or', 'hood', 'ws', 'roof', 'rw', 'trunk', 'cab']) if (typeof q[k] === 'number') q[k] = +(q[k] * kL).toFixed(3);
  q.W = +(t.W * kW).toFixed(3);
  for (const k of ['H', 'nose', 'belt', 'tail', 'floor', 'box']) if (typeof q[k] === 'number') q[k] = +(q[k] * kH).toFixed(3);
  if (Array.isArray(t.door)) q.door = t.door.map(d => Object.assign({}, d, { x0: +(d.x0 * kL).toFixed(3), x1: +(d.x1 * kL).toFixed(3), z0: d.z0 != null ? +(d.z0 * kH).toFixed(3) : d.z0, z1: d.z1 != null ? +(d.z1 * kH).toFixed(3) : d.z1 }));
  q.type = carType(id); q.wd = t.wd || WHEEL_D[q.type] || (q.type === 'bus' ? 1.0 : .67); q.name = CAR_NAME[id] || id; q.id = id;
  q.design = Object.assign({}, DESIGN_T[q.type] || DESIGN_T.sedan, DESIGN_M[id] || {});
  return q;
}
