// כלי רכב — צורת הגוף (סבב 7, "כמו אמיתי"): פונקציות של d (מרחק מהחרטום, 0..L) שמגדירות חתך רוחב של 26 נקודות
// (חצי ימני, מהתחתית במרכז ועד מרכז הגג), ו"לופט" של החתכים לאורך הרכב.
// הקווים בצד: קו הכתף ySh(d) (כנף ← קו החלונות ← מכסה תא המטען), קו המרכז העליון yC(d) (מכסה מנוע ← שמשה ← גג ← שמשה
// אחורית ← תא מטען), התחתית yb(d) עם קשתות הגלגלים. רצועת החלונות (band) — בין קו החלונות לשפת הגג; גובהה 0 מחוץ
// לתא הנוסעים, כך שכל הגבולות (עמודים, מסגרות, שמשות) עוברים לאורך קווי הרשת — חדים, בלי "מדרגות".
// מבט מלמעלה: עיגול החרטום והזנב (סופר־אליפסה, zf/pf, zr/pr), ונסיגה לפי הגובה (פגוש בולט, מכסה נסוג).
// מערכת הצירים: x ימינה, y למעלה (0 = הקרקע), z = d − L/2 (החרטום ב-‎−L/2).
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// אינדקסים בחתך (L0): הפאה i — בין הנקודה i ל-i+1
export const NS = 26;
export const ROW = { UNDER: 2, ROCK: 4, SHOULDER: 10, LEDGE: 11, BAND0: 11, BAND1: 15, CORNER0: 15, CORNER1: 18, TOP0: 18 };
// תת־קבוצות לרמות הפירוט (חייבות לכלול 0, 4, 11, 15, 18, 25 — גבולות הסוגים)
export const SUB = {
  0: null,
  1: [0, 2, 4, 6, 9, 10, 11, 13, 15, 17, 18, 20, 22, 25],
  2: [0, 4, 9, 11, 15, 18, 22, 25],
};

// r4-gfx: קווי האופי בצד. שורה 6 — קו הדלת התחתון, שורה 9 — קו הכתף; בשתיהן הנורמל נשבר (קצה חד שתופס אור), וביניהן
// משטח קעור קלות. lo/hi: הגובה היחסי [ליד הגלגל הקדמי, ליד האחורי], a — עומק השקע (מ'), haunch — הכתף "עולה" מעל הגלגל האחורי
export const CREASE = [6, 9];
const SIDE = {
  wedge: { lo: [0.2, 0.36], hi: [0.72, 0.86], a: 0.017, haunch: 0 },
  straight: { lo: [0.27, 0.29], hi: [0.79, 0.81], a: 0.013, haunch: 0 },
  muscle: { lo: [0.24, 0.32], hi: [0.76, 0.78], a: 0.016, haunch: 0.09 },
  flat: { lo: [0.24, 0.24], hi: [0.82, 0.82], a: 0.007, haunch: 0 },
};
// r9-cars: ds.nu — הגוף החדש (specs_body.js). בלי nu הכול כמו קודם. כל מידה במטרים:
// hp — עקמומיות מכסה המנוע (1 ישר, 2 עולה מהר ומשתטח) · rE/rake — עיגול שפת המכסה ונטיית החזית · zf,pf / zr,pr — עיגול הפינות מלמעלה ·
// liftF/liftR — כמה התחתית עולה בקצוות · tuck — כתף (כמה הדופן נכנסת מתחת לחלונות) · waist — כמה הדלתות נסוגות בין הקשתות · side — קווי הצד ·
// kick — עליית קו החלונות · rC — עיגול הגג · arcF/arcFt, arcR/arcRt — ירידת הגג לפנים ולאחור, והחלק שבו היא קורית · fast — שיפוע התחלתי של השמשה האחורית ·
// batter — הדופן נוטה פנימה כלפי מטה · trap — קשת טרפז (רוחב הראש, חלק מהרדיוס) · rail — מסילת פח מעל החלונות (r9-cars-c)
// bow/bowR — השמשות קמורות במבט מלמעלה · lean — העמוד האחורי נוטה · dome — גב המכסה מורם · winTop — גובה ראש החלון (ואן: מעליו קיר)
const curve = (P, x) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) return lerp(P[i - 1][1], P[i][1], (x - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); return P[P.length - 1][1]; };
export { curve };
// r9-cars-a, c: עקומה חלקה דרך נקודות [x, y] (Hermite מונוטוני — בלי גלים). איבר שלישי 1 — פינה חדה בנקודה הזו
export function spline(P) {
  const n = P.length, s = [], L = [], R = [];
  for (let i = 0; i < n - 1; i++) s.push((P[i + 1][1] - P[i][1]) / Math.max(1e-6, P[i + 1][0] - P[i][0]));
  for (let i = 0; i < n; i++) {
    if (!i || i === n - 1 || P[i][2]) { L.push(s[Math.max(0, i - 1)]); R.push(s[Math.min(n - 2, i)]); continue; }
    const a = s[i - 1], b = s[i], h0 = P[i][0] - P[i - 1][0], h1 = P[i + 1][0] - P[i][0], m = a * b <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
    L.push(m); R.push(m);
  }
  return (x) => {
    if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1];
    let i = 0; while (x > P[i + 1][0]) i++;
    const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return P[i][1] * (2 * t3 - 3 * t2 + 1) + R[i] * h * (t3 - 2 * t2 + t) + P[i + 1][1] * (3 * t2 - 2 * t3) + L[i + 1] * h * (t3 - t2);
  };
}
export const pchip = spline;
const sideStyle = (ds, flat, big) => SIDE[ds.side] || (big || flat > 0.5 ? SIDE.flat : (ds.pf || 3) < 2.7 ? SIDE.wedge : (ds.fl || 0.7) > 0.8 ? SIDE.muscle : SIDE.straight);

// קווים מפורשים (own) שנמדדו במידה אחת: ברכב שעוצב מחדש הם נמתחים איתו
const stretch = (nu, l, h) => (Math.abs(l - 1) + Math.abs(h - 1) < 1e-6 ? nu : { ...nu, dlo: nu.dlo * l, top: nu.top.map(([d, y, c]) => [d * l, y * h, c]), sh: nu.sh.map(([d, y, c]) => [d * l, y * h, c]), wid: nu.wid.map(([d, w, c]) => [d * l, w, c]), fr: nu.fr.map(([y, d]) => [y * h, d * l]), rr: nu.rr.map(([y, d]) => [y * h, d * l]) });
export function makeShape(dm, ds, kind) {
  const L = dm.L, W = dm.W, H = dm.H, r = dm.wd / 2;
  const dA = dm.of, dB = dm.of + dm.wb;
  const k0 = dm.hood, k1 = k0 + dm.ws, k2 = k1 + dm.roof, k3 = k2 + dm.rw;
  const boxy = dm.rw < 0.06;
  const isCar = kind === 'car', nu = ds.nu && ds.own && ds.own.L ? stretch(ds.nu, L / ds.own.L, H / ds.own.H) : ds.nu || null; // קבינות של משאיות מקבלות nu כמו מכוניות (cab — חלון צד עם מסגרת ושמשה מעל לוח חזית)
  const nv = (k, d) => (nu && nu[k] != null ? nu[k] : d);
  const big = !isCar || (H > 2.2 && !(nu && nu.small));
  const AX = nu && nu.ax ? nu.ax : [dA, dB], topP = nu && nu.top && nu.top[0][0] < Math.min(0.35, k0) ? pchip(nu.top) : null, shP = nu && nu.sh ? pchip(nu.sh) : null, widP = nu && nu.wid ? pchip(nu.wid) : null; // r9-cars-c: קווים מפורשים
  const gc = nv('y0', dm.gc), belt = dm.belt, nose = dm.nose, tail = dm.tail; // y0 — תחתית הגוף גבוהה מהשלדה (מפלצת גלגלים, r9-cars-c)
  // רדיוס הקשת: הגלגל + מרווח (רכבי שטח — מרווח גדול יותר)
  const gap = big ? 0.055 : H > 1.6 ? 0.06 : 0.04;
  const ra = r + gap;
  const archN = nv('archN', 2); // 2 — קשת עגולה, 3–5 — קשת מרובעת (רכב שטח), 8 — קשת טרפז בקווים ישרים
  const tumble = ds.tumble != null ? ds.tumble : 0.17;
  // שיפוע הצד של תא הנוסעים (tumblehome): tan של הזווית מהאנך
  const tanA = Math.min(0.62, tumble * 2.1 + 0.02);
  const rC = nv('rC', big ? 0.06 : Math.min(0.085, 0.05 + (H - 1.0) * 0.05)); // רדיוס הפינה (עמודים, שפת הגג, שפת המכסה)
  const kick = nv('kick', isCar && !boxy ? 0.025 + (ds.fl || 0.7) * 0.008 : 0.0); // עליית קו החלונות לאחור
  const [crownHood, crownRoof, crownDeck] = nv('crown', isCar ? [0.028, 0.022, 0.02] : [0.012, 0.01, 0.01]);
  const ledgeW = nv('ledge', big ? 0.012 : 0.02);
  // "קופסתיות": דגמים עם חרטום זקוף (pf גבוה — ג'יפ, טנדר, ואן) מקבלים צד שטוח יותר
  const flat = clamp01(((ds.pf || 3) - 4) / 4);
  const tuck = nv('tuck', big ? 0.014 : lerp(0.04, 0.014, flat));
  const rr0 = nu && typeof nu.rr === 'number' ? nu.rr : big ? 0.05 : 0.045;

  // r9-cars-a: טנדר — nu.gap [תחילה, סוף, גובה התחתית]: חריץ אמיתי בין הקבינה לארגז (רק ברמה הקרובה; רחוק יותר — פס כהה, looks_a.js)
  const slot = isCar && nu && nu.gap || null, GAPW = 0.009;
  // ---- מבט מלמעלה: עיגול החרטום/הזנב ----
  // עיגול הפינות במבט מלמעלה: במכוניות אמיתיות רדיוס הפינה ~0.25–0.45 מ' — לכן חלק מ-zf/zr של המחצבה
  const zfL = nu ? Math.min(nu.zf, dA - ra + 0.12) : Math.max(0.04, ds.zf * L * (isCar ? 0.62 : 1)), zrL = nu && nu.zr ? Math.min(nu.zr, L - dB - ra + 0.14) : Math.max(0.04, ds.zr * L * (isCar ? 0.55 : 1)); // העיגול נגמר לפני הגלגל — הצמיג לא בולט מהגוף
  const pf = nv('pf', (ds.pf || 3) * (isCar ? 1.3 : 1)), pr = nv('pr', (ds.pr || 3.5) * (isCar ? 1.4 : 1));
  const yBumpF = gc + (nose - gc) * nv('bumpF', 0.42), yBumpR = gc + (Math.min(tail, belt) - gc) * nv('bumpR', 0.48);
  const frP = nu && !ds.a && nu.fr ? pchip(nu.fr) : null, bkP = nu && nu.bk ? pchip(nu.bk) : null; // הנסיגה הכי קטנה חייבת להיות בגובה bumpF / bumpR
  const recTopF = frP ? frP(1) : nu ? nv('rE', 0.1) + nv('rake', 0.05) : isCar ? Math.min(0.17, ds.zf * L * 0.22 + 0.04) : 0.05, recBotF = isCar ? 0.06 : 0.03;
  // טנדר (ארגז): דלת אחורית זקופה ושטוחה — בלי נסיגה של "מכסה תא מטען" ובלי מדרגה
  const flatR = (ds.feat || []).some((f) => f === 'tonneau' || f === 'oldCargo' || f === 'bed');
  const recTopR = bkP ? bkP(1) : nu && nu.recR != null ? nu.recR : isCar && !boxy && !flatR ? Math.min(0.11, ds.zr * L * 0.25 + 0.03) : flatR ? 0.012 : 0.025, recBotR = isCar ? 0.07 : 0.03;
  // הנסיגה (d) של החזית בגובה y: הפגוש — הכי קדימה; מעליו נסוג עד שפת מכסה המנוע, מתחתיו — השפה התחתונה
  // מעל הפגוש: פנים כמעט זקופות (נטייה קלה), ובקצה העליון עיגול קטן אל שפת מכסה המנוע (רבע עיגול ברדיוס rE)
  const rE = nv('rE', isCar ? 0.055 : 0.03);
  // מעל שפת המכסה: מכונית — מכסה המנוע (0.35 מ' של d לכל מ' גובה); רכב גדול/קבינה — השמשה כמעט זקופה
  // קבינה מעל המנוע (אוטובוס, משאית): השמשה עצמה היא החזית (yC) — בלי נסיגה נוספת מעל שפת המכסה
  const above = isCar && dm.hood > 0.5 ? 0.35 : dm.hood < 0.4 ? 0 : Math.max(0.03, Math.min(0.35, dm.ws / Math.max(0.3, H - nose)));
  const slopeF = isCar ? Math.max(0, (recTopF - rE) / Math.max(0.1, nose - rE - yBumpF)) : 0.04;
  const cF = nu && ds.a && nu.fr ? spline(nu.fr) : null, cR = nu && Array.isArray(nu.rr) ? spline(nu.rr) : null; // r9-cars-a: פרופיל חזית וזנב במטרים (קבוצה ג: fr / bk, בחלקים מהגובה)
  function recF(y) {
    if (frP) return frP(clamp01((y - gc) / (nose - gc))) + Math.max(0, y - nose) * above;
    if (cF) return cF(y) + Math.max(0, y - nu.fr[nu.fr.length - 1][0]) * above;
    if (y >= yBumpF) {
      const yE0 = nose - rE;
      if (y <= yE0) return slopeF * (y - yBumpF);
      const base = slopeF * (yE0 - yBumpF);
      if (y <= nose) { const q = (y - yE0) / rE; return base + rE * (1 - Math.sqrt(Math.max(0, 1 - q * q))); }
      return base + rE + (y - nose) * above;
    }
    const u = clamp01((yBumpF - y) / Math.max(0.05, yBumpF - gc)); return recBotF * u * u;
  }
  // האחור: הפגוש (הכי אחורה), מעליו מדרגה קטנה (קו הפגוש — "מדף" שתופס אור), ואז מכסה תא המטען נסוג אל השפה
  const topR = flatR ? tail : Math.min(tail, belt + 0.05);
  const yStepR = yBumpR + Math.min(0.12, (topR - yBumpR) * 0.32), stepR = isCar && !flatR ? (boxy ? 0.018 : 0.03) : 0;
  function recR(y) {
    if (bkP) return bkP(clamp01((y - gc) / (topR - gc))) + Math.max(0, y - topR) * (boxy || flatR ? 0.04 : 0.3);
    if (cR) return cR(y) + Math.max(0, y - nu.rr[nu.rr.length - 1][0]) * (boxy || flatR ? 0.04 : 0.3);
    if (y >= yBumpR) {
      let r = 0.006 * Math.pow(clamp01((y - yBumpR) / Math.max(0.02, yStepR - yBumpR)), 2);
      if (y > yStepR) r += stepR * smooth(yStepR, yStepR + 0.022, y) + Math.max(0, recTopR - stepR - 0.006) * Math.pow(clamp01((y - yStepR) / Math.max(0.05, topR - yStepR)), 1.6);
      return r + Math.max(0, y - topR) * (boxy || flatR ? nv('backK', 0.04) : 0.3);
    }
    const u = clamp01((yBumpR - y) / Math.max(0.05, yBumpR - gc)); return recBotR * u * u;
  }
  // הגבהים שבהם קיים משטח החזית / האחור בתחנה d (ההפוך של recF / recR): מעליהם ומתחתם הנקודות "נחתכות" לגובה הזה —
  // כך שקו המרכז של מכסה המנוע / תא המטען לא בולט קדימה/אחורה כ"רכס" (אחרת נקודות x=0 לא מושפעות מהעיגול)
  // קו חופשי: הנקודה הכי בולטת של הפרופיל, ומשם חיפוש למעלה ולמטה
  const tip = (P) => P.reduce((m, q) => (q[1] < m[1] ? q : m))[0];
  const inv = (f, P, d) => {
    const y0 = tip(P), top = P[P.length - 1][0]; let hi = 1e9, lo = -1;
    if (d < f(top)) { let a = y0, b = top; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (f(m) <= d) a = m; else b = m; } hi = a; } else { const k = f(top + 1) - f(top); if (k > 1e-4) hi = top + (d - f(top)) / k; }
    if (d < f(P[0][0])) { let a = P[0][0], b = y0; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (f(m) <= d) b = m; else a = m; } lo = b; }
    return [lo, hi];
  };
  function spanF(d) {
    if (cF) return inv(recF, nu.fr, d);
    let hi, lo;
    // ההפוך של recF בענף העליון (חיפוש בינארי — הפונקציה עולה)
    if (d >= recF(nose)) hi = above > 0 ? nose + (d - recF(nose)) / above : 1e9;
    else { let a = yBumpF, b = nose; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (recF(m) <= d) a = m; else b = m; } hi = a; }
    if (frP) { if (d >= frP(0)) lo = -1; else { let a = gc, b = yBumpF; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (recF(m) <= d) b = m; else a = m; } lo = a; } }
    else if (d >= recBotF) lo = -1; else lo = yBumpF - Math.sqrt(Math.max(0, d) / recBotF) * (yBumpF - gc);
    return [lo, hi];
  }
  function spanR(dd) {
    const q = L - dd;
    if (cR) return inv(recR, nu.rr, q);
    let hi, lo;
    const k = boxy || flatR ? nv('backK', 0.04) : 0.3;
    const rTop = recR(topR);
    if (q >= rTop) hi = topR + (q - rTop) / k;
    else { let a = yBumpR, b = topR; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (recR(m) <= q) a = m; else b = m; } hi = a; }
    if (bkP) { if (q >= bkP(0)) lo = -1; else { let a = gc, b = yBumpR; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (recR(m) <= q) b = m; else a = m; } lo = a; } } // a ולא b: הרוחב שם 0 בדיוק, בלי חריץ שחור באמצע
    else if (q >= recBotR) lo = -1; else lo = yBumpR - Math.sqrt(Math.max(0, q) / recBotR) * (yBumpR - gc);
    return [lo, hi];
  }
  const se = (u, p) => Math.pow(1 - Math.pow(1 - clamp01(u), p), 1 / p);
  function taperY(d, y) {
    let t = 1;
    const dF = d - recF(y), dR = d + recR(y);
    if (dF < zfL) t = Math.min(t, dF <= 0 ? 0 : se(dF / zfL, pf));
    if (dR > L - zrL) t = Math.min(t, dR >= L ? 0 : se((L - dR) / zrL, pr));
    return t;
  }
  function taper(d) { return taperY(d, yBumpF); }

  // ---- הקשתות ----
  const archFac = (d) => {
    let f = 0;
    for (const da of AX) { const u = Math.abs(d - da) / (ra * 1.55); if (u < 1) f = Math.max(f, 0.5 + 0.5 * Math.cos(u * Math.PI)); }
    return f;
  };
  // ---- קו הכתף (כנף ← קו חלונות ← תא מטען) ----
  const beltAt = (d) => (nu && nu.bl ? curve(nu.bl, d) : belt + kick * smooth(k0, boxy ? L : k3, d)); // bl — קו חלונות חופשי [[d, y], …] (looks_b.js)
  function ySh(d) {
    let y;
    if (shP) { // fit: צד המכסה עוקב אחרי קו האמצע במרחק שמתאים בדיוק לעיגול השפה — מכסה חלק, בלי גלים והברקות שבורות
      y = shP(d); if (nu.fit && topP && d < k0) y = lerp(topP(d) - 0.012 - (rC * 0.72 + 0.014) * lipQ(d), y, smooth(k0 - 0.35, k0, d));
    }
    else if (d < k0) {
      const u = nu ? clamp01((d - recTopF) / Math.max(0.1, k0 - recTopF)) : clamp01(d / Math.max(0.1, k0));
      // הכנף עולה מהפנס אל בסיס העמוד הקדמי — כמעט ישר, מעט קמור
      y = lerp(nose - (isCar ? 0.035 : 0.02), beltAt(k0), nu ? 1 - Math.pow(1 - u, nv('hp', 1.8)) : u * (1.15 - 0.15 * u));
    } else if (boxy || d < k3) y = beltAt(d);
    else {
      const u = clamp01((d - k3) / Math.max(0.1, L - k3));
      y = lerp(beltAt(k3), Math.min(tail, beltAt(k3) + 0.06) - 0.02, Math.pow(u, 0.9));
    }
    // כנף "שרירית" מעל הקשתות: קו הכתף לא יורד מתחת לראש הקשת + עובי הכנף (מכוניות־על נמוכות — אחרת נפתח חור
    // בראש הכנף). בליטה חלקה (קוסינוס) סביב הסרן, ורק כשצריך.
    if (isCar) for (const da of AX) {
      const q = Math.abs(d - da), w = ra * 1.6;
      if (q < w) {
        const need = r + ra + (nu && nu.need != null ? nu.need : 0.06), hip = nu ? (da === dA ? (nu.fit ? 0 : nu.fend) : nu.hip) || 0 : 0; // כנף / ירך שעולה מעל הגלגל
        if (hip) y += hip * (0.5 + 0.5 * Math.cos((q / w) * Math.PI));
        if (need > y) y += (need - y) * (0.5 + 0.5 * Math.cos((q / w) * Math.PI));
      }
    }
    return y;
  }
  // ---- קו המרכז העליון ----
  const Hr = H - crownRoof * 0.3;
  const lipQ = (d) => (nu && d < k0 ? smooth(recTopF * 0.5, recTopF + nv('lipL', 0.85), d) : 1); // גב המכסה מתרומם מעל הכנף בהדרגה, ולא מיד בשפה
  const cowl = (d) => ySh(d) + (rC * 0.7 + crownHood) * lipQ(d);
  const deckC = (d) => ySh(d) + rC * 0.7 + crownDeck;
  const arcF = nv('arcF', 0), arcR = nv('arcR', 0), arcFt = nv('arcFt', 0.3), arcRt = nv('arcRt', 0.4), dome = nv('dome', 0);
  // קו הגג: עולה מהשמשה, שטוח, ויורד לאחור
  const roofY = (t) => Hr - (t < arcFt ? arcF * Math.pow(1 - t / arcFt, 2) : 0) - (t > arcRt ? arcR * Math.pow((t - arcRt) / (1 - arcRt), 2) : 0);
  function yC(d) {
    if (topP) return topP(d); // קו גג מלא, מהחרטום (קבוצות א, ג)
    if (nu && nu.top && d >= k1) return curve(nu.top, d); // קו גג חופשי [[d, y], …], מ-k1 ועד הסוף (קבוצה ב)
    if (d <= k0) return cowl(d) + dome * smooth(recTopF, recTopF + 0.35, d) * (1 - smooth(k0 - 0.3, k0, d));
    if (nu) {
      const yT = nu.top ? curve(nu.top, k1) : Hr - arcF, end = boxy ? L : k2;
      if (d < k1) { const t = (d - k0) / dm.ws, y0 = cowl(k0); return y0 + (yT - y0) * (t + 0.05 * Math.sin(Math.PI * t) + 0.02 * Math.sin(Math.PI * t) * t); }
      if (d <= end) { const t = clamp01((d - k1) / Math.max(0.1, end - k1)); return roofY(t) + crownRoof * Math.sin(Math.PI * t) * 0.7; }
      const yR = Hr - arcR;
      if (d < k3) { const t = (d - k2) / dm.rw, y1 = deckC(k3), a = nv('fast', 0.7); return yR - (yR - y1) * (a * t + (1 - a) * t * t); }
      return deckC(d) + (flatR ? 0 : 0.014 * smooth(L - 0.4, L - 0.1, d));
    }
    if (d < k1) {
      const t = (d - k0) / dm.ws, y0 = cowl(k0);
      // שמשה כמעט ישרה (קמורה מעט), ובראשה מתעגלת אל הגג בשיפוע 0 (רדיוס הכותרת)
      const t1 = 0.84, m = 2 / (1 + t1);
      const f = t <= t1 ? m * t : m * t1 + m * (t - t1) - (m * (t - t1) * (t - t1)) / (2 * (1 - t1));
      return y0 + (Hr - y0) * (f + 0.025 * Math.sin(Math.PI * t));
    }
    if (d <= k2 || boxy) {
      const end = boxy ? L : k2;
      const t = clamp01((d - k1) / Math.max(0.1, end - k1));
      return Hr + crownRoof * Math.sin(Math.PI * Math.min(1, t * 1.02)) * 0.7 - (boxy ? 0.01 * Math.pow(t, 3) : 0);
    }
    if (d < k3) {
      const t = (d - k2) / dm.rw, y1 = deckC(k3);
      // שמשה אחורית: קמורה (fastback) — יורדת לאט בהתחלה
      return Hr - (Hr - y1) * Math.pow(t, 1.35);
    }
    return deckC(d) + (isCar && !flatR ? 0.012 * smooth(L - 0.45, L - 0.08, d) : 0);
  }
  // ---- התחתית וקשתות הגלגלים ----
  // ybase — התחתית בלי הקשתות (הצד מוגדר ביחס אליה, והקשת רק "חותכת" אותו — הקווים לא מתעקמים מעל הגלגל)
  function ybase(d) {
    let y = gc + 0.015;
    const fo = dA - ra * 0.6, ro = L - dB - ra * 0.6;
    if (d < fo) y += nv('liftF', Math.min(0.14, (nose - gc) * 0.22)) * Math.pow(1 - d / Math.max(0.05, fo), 2);
    if (d > L - ro) y += nv('liftR', Math.min(0.2, (tail - gc) * 0.2)) * Math.pow(1 - (L - d) / Math.max(0.05, ro), 2);
    return y;
  }
  function yb(d) {
    let y = ybase(d);
    for (const da of AX) {
      const q = Math.abs(d - da);
      if (q < ra - (nu && nu.need != null ? 1e-3 : 0)) y = Math.max(y, nu && nu.trap ? r + ra * Math.min(1, (1 - q / ra) / (1 - nu.trap)) : r + (archN === 2 ? Math.sqrt(ra * ra - q * q) : archN === 8 ? Math.min(ra, 1.4142 * ra - q) : ra * Math.pow(1 - Math.pow(q / ra, archN), 1 / archN)));
    }
    return y;
  }
  // רוחב: מקסימום בצד, סף פנימי, כתף
  // "מותן": הדלתות נסוגות מעט בין הגלגלים, כך שהכנפיים בולטות (המידה החיצונית לא משתנה)
  const waist = nv('waist', isCar && !big ? 0.013 * (1 - flat * 0.6) : 0);
  const hwM = (d) => (W / 2) * (widP ? widP(d) : 1) + archFac(d) * (ds.fl || 0.7) * 0.008 - waist * (1 - archFac(d)) * smooth(dA - ra, dA + ra, d) * (1 - smooth(dB - ra, dB + ra, d));
  const SY = (nu && nu.side) || sideStyle(ds, flat, big);
  const TT = (d) => clamp01((d - dA) / Math.max(0.5, dB - dA));
  // גובה יחסי של שורות הצד 5..10 בתחנה d
  const _ss = [0, 0, 0, 0, 0, 1];
  function rowS(d) {
    const t = TT(d), lo = lerp(SY.lo[0], SY.lo[1], t), hb = d - (dB - ra * 1.1);
    const hi = lerp(SY.hi[0], SY.hi[1], t) + SY.haunch * smooth(0, ra * 1.6, hb) * (1 - smooth(ra * 2.2, ra * 4, hb));
    _ss[0] = lo * 0.45; _ss[1] = lo; _ss[2] = lerp(lo, hi, 0.4); _ss[3] = lerp(lo, hi, 0.74); _ss[4] = hi;
    return _ss;
  }

  // ---- החתך ----
  // pts: 26 נקודות [x, y]; g — גובה רצועת החלונות (0 — אין תא נוסעים בתחנה הזו)
  function section(d) {
    d = Math.max(0, Math.min(L, d));
    const yB = yb(d), yS = ySh(d), yc = yC(d);
    const hw = hwM(d), hwB = hw - (big ? 0.025 : lerp(0.04, 0.022, flat)), hwS = hw - tuck;
    const rr = Math.max(0.008, Math.min(rr0, (yS - yB) * 0.22));
    // רצועת החלונות: מקו החלונות עד שפת הגג (מתחת למרכז העליון בגובה הקשת + הפינה)
    const crown = d > k1 && (d < k2 || boxy) ? crownRoof : d < k0 ? crownHood : crownDeck;
    const yEr = Math.max(yS, yc - crown - rC * 0.75), wt = nu && (nu.rail ? yEr - nu.rail : nu.wt && nu.winTop ? curve(nu.wt, d) : nu.winTop), yE = wt ? Math.min(yEr, Math.max(yS, wt)) : yEr; // rail — מסילת פח מעל החלונות, לאורך הגג
    const bh = yE - yS;
    const g = smooth(0.0, 0.05, bh);
    const ledge = ledgeW * g;
    const pts = new Array(NS);
    pts[0] = [0, yB];
    pts[1] = [hwB * 0.55, yB];
    pts[2] = [hwB - rr, yB];
    pts[3] = [hwB - rr * 0.29, yB + rr * 0.29];
    pts[4] = [hwB, yB + rr];
    // הצד: פרופיל X(s) ביחס לתחתית בלי הקשתות — סף שנכנס פנימה, קו דלת תחתון, משטח קעור קלות, קו כתף, ומעליו גלגול פנימה.
    // הקשת חותכת: שורות שמתחת לשפת הקשת מתכנסות אליה (פאות מנוונות — מדלגים עליהן)
    const yR = ybase(d) + rr, span = Math.max(0.05, yS - yR), SS = rowS(d);
    const fl = archFac(d) * (ds.fl || 0.7) * 0.008;
    const lo = SS[1], hi = SS[4];
    const X = (s) => {
      let x;
      if (s <= lo) { const q = clamp01(s / lo); x = hwB + (hw - 0.002 - hwB) * (0.25 * q + 0.75 * (1 - (1 - q) * (1 - q))); }
      else if (s <= hi) { const q = (s - lo) / (hi - lo); x = hw - 0.002 * (1 - q) - SY.a * Math.sin(Math.PI * Math.pow(q, 0.8)); }
      else { const q = clamp01((s - hi) / (1 - hi)); x = hw - (hw - hwS) * (0.8 * q + 0.2 * q * q); }
      if (nu && nu.batter) x -= nu.batter * (1 - Math.min(1, Math.max(0, s) / hi)); // r9-cars-c: דופן שטוחה שנוטה פנימה כלפי מטה
      return x + fl * Math.sin(Math.PI * Math.min(1, Math.max(0, s) * 1.6));
    };
    const y4 = Math.min(yB + rr, yS - 0.012);
    pts[4] = [X((y4 - yR) / span), y4];
    // השפה התחתונה (עיגול הסף / שפת הקשת) צמודה לצד שמעליה
    const xe = pts[4][0];
    pts[1][0] = xe * 0.55; pts[2][0] = xe - rr; pts[3][0] = xe - rr * 0.29;
    for (let k = 0; k < 6; k++) {
      const s = SS[k], y = Math.max(y4, yR + span * s);
      pts[5 + k] = [y <= y4 ? xe : X(s), y];
    }
    pts[10] = [Math.min(pts[10][0], hwS + fl), Math.max(y4, yS)];
    // מדף קו החלונות (אטם) ורצועת החלונות — נוטה פנימה (tumblehome), קמורה מעט
    const x0 = hwS - ledge, y0 = yS + 0.004 * g;
    const xE = x0 - bh * tanA;
    pts[11] = [x0, y0];
    const t1 = nu && nu.strip && bh > 1e-4 ? Math.min(1, nu.strip / bh) : 0; // strip — רצועת פח (מ') בין קו הקפל לשפת החלון, לכל האורך
    for (let k = 1; k <= 4; k++) {
      const t = t1 ? (k === 1 ? t1 : t1 + ((1 - t1) * (k - 1)) / 3) : k / 4;
      pts[11 + k] = [lerp(x0, xE, t) + 0.01 * Math.sin(Math.PI * t) * g, lerp(y0, yE, t)];
    }
    // הפינה: בזייה ריבועית מכיוון הרצועה אל המשטח העליון (אופקי)
    const P0 = pts[15];
    const dirx = bh > 1e-4 ? -tanA : 0, diry = 1;
    const yTopEdge = yE + rC * 0.72 * lipQ(d);
    const P2 = [Math.max(0, P0[0] - rC * (nu ? 0.4 + 0.6 * lipQ(d) : 1)), yTopEdge];
    // נקודת הבקרה: על קו הכיוון של הרצועה, בגובה P2
    const tq = (P2[1] - P0[1]) / diry;
    const C = [P0[0] + dirx * tq, P2[1]];
    for (let k = 1; k <= 3; k++) {
      const t = k / 3, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
      pts[15 + k] = [a * P0[0] + b * C[0] + c * P2[0], a * P0[1] + b * C[1] + c * P2[1]];
    }
    if (wt && !(nu.lip && d < k0)) { // (lip: 1 — מכסה המנוע חלק עד השפה, בלי המדרגה של הקיר) ואן: קיר מעל החלון, ורק בראשו הפינה המעוגלת
      const xt = Math.max(0, xE - (yEr - yE) * tanA), yt2 = yEr + rC * 0.72;
      pts[16] = [xt, yEr]; pts[17] = [Math.max(0, xt - rC * 0.32), yEr + rC * 0.5]; P2[0] = Math.max(0, xt - rC); P2[1] = yt2; pts[18] = [P2[0], yt2];
    }
    const yTop1 = P2[1];
    // המשטח העליון: מהשפה אל המרכז, עם קשת (crown) — שיפוע 0 במרכז
    const UU = [0.16, 0.33, 0.5, 0.66, 0.8, 0.92, 1];
    const ycen = Math.max(yc, yTop1 - 0.06);
    for (let k = 0; k < 7; k++) {
      const u = UU[k];
      pts[19 + k] = [P2[0] * (1 - u), yTop1 + (ycen - yTop1) * (nu && d < k0 && nu.ridge ? smooth(nu.ridge, nu.ridge + (nu.ridgeW || 0.34), u) : 1 - (1 - u) * (1 - u))];
    }
    pts[25][0] = 0;
    // החזית והאחור: חיתוך הגובה לפי הנסיגה, ואז עיגול במבט מלמעלה — לפי הגובה
    if (d < recTopF + 0.6 || d > L - recTopR - 0.6) {
      const [loF, hiF0] = d < recTopF + 0.6 ? spanF(d) : [-1, 1e9];
      const hiF = hiF0;
      const [loR, hiR] = d > L - recTopR - 0.6 ? spanR(d) : [-1, 1e9];
      const lo = Math.max(loF, loR), hi = Math.min(hiF, hiR);
      if (nu && nu.smooth && hi < pts[25][1] && !(nu.sq && d > L / 2)) { // sq: 1 — זנב מרובע (דלת ארגז): בלי העיגול של smooth מאחור
        // r9-cars-a: קצה עגול — השורות שמעל הגובה הזה מתחלקות על קו המתאר, ולא מתכווצות כולן לנקודה אחת באמצע (קפל בצורת V)
        let a = 10; while (a > 5 && pts[a][1] > hi - 0.004) a--;
        const [x0, y0] = pts[a], w = Math.max(x0, hw * 0.96);
        for (let k = a + 1; k < NS; k++) { const t = Math.min(1, (k - a) / 6), q = Math.min(1, k - a); pts[k] = [t < 1 ? lerp(x0, w, q) : 0, t < 1 ? y0 + (hi - y0) * (1 - (1 - t) * (1 - t)) : hi]; }
      }
      for (let k = 0; k < NS; k++) pts[k][1] = Math.max(lo, Math.min(hi, pts[k][1]));
    }
    for (let k = 0; k < NS; k++) pts[k][0] *= taperY(d, pts[k][1]);
    if (slot && d > slot[0] - 1e-6 && d < slot[1] + 1e-6) { // טנדר: חריץ בין הקבינה לארגז — הפח נכנס פנימה ויורד
      const k = clamp01(Math.min(d - slot[0], slot[1] - d) / GAPW);
      for (let i = 0; i < NS; i++) { if (i > 1) pts[i][0] = Math.max(0, pts[i][0] - 0.055 * k * Math.min(1, pts[i][0] / 0.3)); pts[i][1] = Math.min(pts[i][1], lerp(yc + 0.05, slot[2], k)); }
    }
    if (nu && nu.cab > 1) for (let k = 19; k < NS; k++) pts[k][0] = Math.min(pts[k][0], pts[k - 1][0]); // בלי קפל באמצע החזית הזקופה
    return { pts, g, bh, hw: hw * taperY(d, yS), yt: ycen, yb: yB, yShoulder: yS, yE };
  }

  // טבלה צפופה של חתכים (כל ~1.5 ס"מ) — לשאילתות מהירות של הפרטים (sideX, topY, חזית/אחור)
  // r9-cars: הזזה לאורך (z) של נקודה בשורה i: השמשות קמורות במבט מלמעלה (0 בשפה — החלונות והדלתות לא זזים), והעמוד האחורי נוטה
  const bow = nv('bow', 0), bowR = nv('bowR', 0), lean = nv('lean', 0), leanD = L - nv('leanAt', 0.45);
  const bowAt = (d) => -bow * (d < k0 ? smooth(k0 - nv('bowL', 0.5), k0, d) : 1 - smooth(k1, k1 + 0.45, d)) * (1 - smooth(k0, k1, d) * 0.25) + (boxy ? 0 : bowR * (d < k2 ? smooth(k2 - 0.4, k2, d) : 1 - smooth(k3, Math.max(k3 + 0.01, Math.min(L - 0.05, k3 + 0.35)), d)));
  const shift = !nu ? null : (i, d, x, x18) => {
    let z = 0;
    if (i > 18 && x18 > 0.05) z = bowAt(d) * (1 - Math.pow(Math.min(1, x / x18), 2));
    if (lean && i > 11 && d > leanD - 0.4) z -= lean * Math.min(1, (i - 11) / 4) * smooth(leanD - 0.4, leanD, d) * (1 - smooth(L - 0.22, L - 0.02, d));
    return z;
  };
  const shiftTop = !nu ? () => 0 : (d, x) => shift(25, d, x, section(d).pts[18][0]);
  const TN = Math.max(120, Math.round(L / 0.015));
  const table = new Array(TN + 1);
  // setStations(st) — אחרי הלופט: השאילתות מחזירות את הרשת שמצוירת בפועל (אינטרפולציה בין התחנות שלה), ולא את הצורה
  // התאורטית — כך פנסים, מדבקות וידיות יושבים בדיוק על הפח ולא נחתכים בו
  let stL = null, stS = null;
  const setStations = (st) => { stL = st; stS = st.map((d) => section(d)); };
  const tableAt = (d) => {
    if (stL) {
      let a = 0, b = stL.length - 1;
      while (b - a > 1) { const m = (a + b) >> 1; if (stL[m] <= d) a = m; else b = m; }
      return [stS[a], stS[b], clamp01((d - stL[a]) / Math.max(1e-6, stL[b] - stL[a]))];
    }
    const f = Math.max(0, Math.min(TN, (d / L) * TN));
    const i = Math.min(TN - 1, Math.floor(f)), t = f - i;
    if (!table[i]) table[i] = section((i / TN) * L);
    if (!table[i + 1]) table[i + 1] = section(((i + 1) / TN) * L);
    return [table[i], table[i + 1], t];
  };

  return {
    L, W, H, r, dA, dB, k0, k1, k2, k3, Hr, deck: tail, boxy, ra, rC, tanA, gc, belt, nose, tail, big, isCar,
    section, ytop: yC, ySh, yb, taper, taperY, archFac, recF, recR, tableAt, setStations, rowS, recTopF, recTopR, zfL, zrL,
    topR, yBumpF, yBumpR, flatR, archN, nu, AX, shift, shiftTop, ybase, few: !!(ds.cab && ds.cab.fire), aKind: !!ds.a,
    corners: ds.a && nu ? [...(nu.top || []), ...(nu.sh || [])].filter((p) => p[2]).map((p) => p[0]) : [],
    gap: slot, bed0: slot ? slot[1] + 0.05 : k3 + 0.04, bed1: slot ? L - Math.max(0.07, recR(tail) + 0.055) : L - 0.07, // הארגז הפתוח: מאיפה עד איפה
  };
}

// תחנות הלופט: צפוף בעיגול החרטום/הזנב, בקשתות ובקווי תא הנוסעים
export function stations(S, lod, extra = []) {
  const L = S.L, list = [], nuEnds = new Set();
  const n = (S.nu && S.nu.less ? -S.nu.less[lod] : 0) + (lod === 2 ? (S.nu ? S.nu.n2 || 2 : S.few ? 5 : 10) : lod === 1 ? (S.corners.length ? -1 : 0) + Math.round(S.nu ? S.nu.n1 || 3 + L * 0.8 : 12 + L * 1.4 - (S.few ? 4 : 0)) : Math.round((S.nu ? (S.nu.cab ? 1 : 11) : S.few ? 10 : 14) + L * (S.nu ? 0.9 : 2.4))); // less — [פחות תחנות אחידות בכל רמה] (r9-cars-c)
  // L0: תחנה אחידה שצמודה לקו דלת או חלון — מיותרת (כל תחנה היא ~95 משולשים)
  for (let i = 0; i <= n; i++) { const d = (i / n) * L; if (lod || !i || i === n || !extra.some((e) => Math.abs(e - d) < 0.13)) if (!S.gap || d < S.gap[1] || d > L - 0.3) list.push(d); } // ארגז: דופן ישרה, בלי תחנות אחידות
  const fr = lod === 2 ? [0.14, 0.45] : lod === 1 ? [0.05, 0.2, 0.5] : S.nu && S.nu.cab ? [0.02, 0.1, 0.3, 0.62] : S.nu ? [0.006, 0.024, 0.07, 0.14, 0.26, 0.46, 0.7] : [0.01, 0.045, 0.12, 0.26, 0.5];
  if (S.nu && lod) { // הגוף החדש מרחוק: הקצוות מהנקודות שקובעות את הצללית — קצה הפגוש, תחתיתו, שפת המכסה ואמצע העיגול
    const a = S.recF(S.nose), b = S.recR(S.topR), E = [0.012, ...(lod === 1 ? [0.2 * S.zfL] : []), ...(lod === 2 && S.gap ? [] : [0.05]), a + 0.015, ...(lod === 2 && S.gap ? [] : [0.55 * S.zfL])], G = [0.012, 0.055, b + 0.012, Math.max(b + 0.1, 0.5 * S.zrL)];
    if (S.boxy) G.push(S.recR(S.Hr - 0.02) + 0.01);
    if (S.nu.cab > 1) G.splice(0, G.length, 0.03); // cab: 2 — קבינה קלה מרחוק: הגב שטוח ומוסתר
    for (const d of E) { nuEnds.add(d); list.push(d); } for (const d of G) { nuEnds.add(L - d); list.push(L - d); }
  } else fr.forEach((u, k) => {
    list.push(u * S.zfL, L - u * S.zrL);
  });
  const sharp = S.nu && !S.aKind && (S.nu.top || S.nu.sh) ? [...(S.nu.top || []), ...(S.nu.sh || [])].filter((p) => p[2]).map((p) => p[0]) : [];
  if (sharp.length || (S.nu && S.nu.stx)) { const e = [...new Set([...sharp, ...(lod === 2 || (lod && S.archN === 8) ? [] : S.nu.stx || [])])].filter((d) => !extra.includes(d)); for (const d of e) nuEnds.add(d); extra = [...extra, ...e]; } // r9-cars-c: פינה חדה — תחנה משלה בכל הרמות
  const ks = [S.k0, S.k1, S.k2, S.k3];
  for (const k of ks) if (k > 0.02 && k < L - 0.02) { list.push(k); if (!lod && !(S.gap && k >= S.k2)) for (const d of [k - 0.035, k + 0.035]) if (!extra.some((e) => Math.abs(e - d) < 0.03)) list.push(d); }
  const au = lod === 2 ? [-1, 0, 1] : lod === 1 ? [-1, -0.6, 0, 0.6, 1] : [-1.012, -0.985, -0.9, -0.76, -0.56, -0.3, 0, 0.3, 0.56, 0.76, 0.9, 0.985, 1.012];
  for (const da of S.AX) for (const u of au) list.push(da + u * S.ra);
  if (S.nu && S.nu.st) extra = [...extra, ...S.nu.st.filter((e, k) => !lod || S.nu.st2 || (S.nu.stAll && S.nu.stAll.includes(e)) || (lod < 2 && k < (S.nu.st1 != null ? S.nu.st1 : 99)))]; // תחנות לקו גג / חלונות חופשי; stAll — אילו מהן בכל הרמות
  for (const e of extra) if (!(lod && S.gap && (e >= S.bed0 || (lod === 2 && e < S.k0 + 0.1)))) list.push(e);
  if (S.gap && !lod) for (const e of [S.gap[0], S.gap[0] + 0.009, S.gap[1] - 0.009, S.gap[1]]) list.push(e);
  if (lod < 2) for (const e of S.corners || []) list.push(e);
  const out = [];
  const minGap = lod === 2 ? (S.nu ? S.nu.gap2 || 0.13 : 0.06) : lod === 1 ? (S.nu && S.nu.gap1) || 0.045 : (S.nu && S.nu.gap0) || (S.gap ? 0.028 : 0.014); // gap0 — כמו gap1, לרמה הקרובה (looks_a_mpv.js)
  // תחנות הקשת קודמות לתחנות האחידות (L0): שפת הקשת עגולה ונקייה
  const inArch = (d) => !lod && S.AX.some((da) => Math.abs(Math.abs(d - da) - S.ra) < S.ra * 0.35 || Math.abs(d - da) < S.ra);
  const keep = new Set(lod ? [] : S.AX.flatMap((da) => au.map((u) => da + u * S.ra)));
  if (!lod) for (const e of extra) keep.add(e);
  if (!lod && S.gap) for (const e of [S.gap[0], S.gap[0] + 0.009, S.gap[1] - 0.009, S.gap[1]]) keep.add(e);
  // גב זקוף (ואן, רכב שטח): תחנה לכל כ-20 ס"מ גובה של הדופן האחורית — אחרת היא נבנית ממשולשים ארוכים עם כתמי הצללה
  const backs = new Set();
  // החזית והאחור של כל רכב (L0): תחנה לכל ~גובה שווה של הדופן, כך שההצללה רציפה (בלי "קפלים" מתחת לשמשה האחורית)
  if (!lod) for (let i = 1; i <= 5; i++) {
    const t = i / 5;
    for (const e of [S.recF(S.yBumpF + (S.nose - S.yBumpF) * t), L - S.recR(S.yBumpR + (S.topR - S.yBumpR) * t)].slice(S.nu && i === 5 ? 1 : 0, S.gap ? 1 : 2)) { backs.add(e); list.push(e); }
  }
  if (S.gap && S.nu.rr && !lod) for (const p of S.nu.rr) { const e = L - p[1]; backs.add(e); list.push(e); } // הפגוש האחורי: מדרגה חדה
  if (!lod && S.nu) for (const o of S.nu.cab ? [0.004, 0.05] : S.gap ? [0.004, 0.032, 0.1] : [0.002, 0.012, 0.032, 0.07, 0.13]) { const e = S.recF(S.nose) + o; backs.add(e); list.push(e); } // שפת מכסה המנוע: עיגול נקי במבט מלמעלה
  // רמות רחוקות: החזית והאחור נבנים מהפגוש ומשפת המכסה (ולא מתחנות אקראיות) — הצללית נשארת של הדגם
  if (lod && !S.nu) for (const e of [S.recF(S.yBumpF + (S.nose - S.yBumpF) * 0.75), S.recF(S.nose) + 0.004, L - S.recR(S.yBumpR + (S.topR - S.yBumpR) * 0.75), L - S.recR(S.topR) - 0.004]) { backs.add(e); list.push(e); }
  if (S.boxy && lod < 2 && !(lod && S.nu)) { const n = lod ? 3 : (S.nu && S.nu.backN) || 7; for (let i = 1; i <= n; i++) { const e = L - S.recR(S.topR + ((S.Hr - S.topR) * i) / n); backs.add(e); list.push(e); } }
  if (S.nu && S.nu.fewB) { const f = list.filter((d) => d < L - 0.1 || keep.has(d)); list.length = 0; list.push(...f, L - 0.09, L - 0.022, L); } // fewB — גב קבינה שטוח ומוסתר (looks_b.js): בלי תחנות צפופות
  list.sort((a, b) => a - b);
  for (const d of list) {
    if (d < 0 || d > L) continue;
    if (S.gap && d > S.gap[0] - 0.012 && d < S.gap[1] + 0.012 && !(!lod && [S.gap[0], S.gap[0] + 0.009, S.gap[1] - 0.009, S.gap[1]].includes(d))) continue;
    if (!lod && !keep.has(d) && inArch(d) && S.AX.some((da) => Math.abs(d - da) < S.ra * 1.05)) continue;
    if (!out.length || d - out[out.length - 1] > (nuEnds.has(d) ? 0.008 : backs.has(d) ? (S.gap ? 0.0045 : 0.002) : keep.has(d) ? 0.007 : minGap)) out.push(d);
  }
  if (out[0] > 0) out.unshift(0);
  if (out[out.length - 1] < L) out.push(L);
  return out;
}

// הלופט: מיקומים ונורמלים חלקים (נורמלים נפרדים לתחתית ולעור — קצה חד בסף), וקריאה ל-emit לכל פאה
// emit(s, i0, i1, side, q, st, secs) — q: Float32Array(24) = 4 פינות × [x,y,z,nx,ny,nz] בסדר a=(s,i) b=(s,i+1) c=(s+1,i) d=(s+1,i+1)
export function loft(S, st, lod, emit) {
  const sub = SUB[lod] || null;
  const idx = sub || Array.from({ length: NS }, (_, i) => i);
  const M = idx.length;
  const nSt = st.length;
  const P = new Float32Array(nSt * M * 2);
  const secs = [];
  for (let s = 0; s < nSt; s++) {
    const sec = S.section(st[s]);
    secs.push(sec);
    for (let j = 0; j < M; j++) { const p = sec.pts[idx[j]]; P[(s * M + j) * 2] = p[0]; P[(s * M + j) * 2 + 1] = p[1]; }
  }
  const Zs = new Float64Array(nSt * M);
  for (let s = 0; s < nSt; s++) for (let j = 0; j < M; j++) Zs[s * M + j] = st[s] - S.L / 2 + (S.shift ? S.shift(idx[j], st[s], secs[s].pts[idx[j]][0], secs[s].pts[18][0]) : 0);
  const z = (s, j) => Zs[s * M + j];
  // נורמלים (חצי ימני; השמאלי — שיקוף): שתי קבוצות — תחתית (פאות 0..UNDER) ועור (השאר)
  const grpOf = (j) => (idx[j] < ROW.UNDER ? 0 : 1);
  const NN = [new Float32Array(nSt * M * 3), new Float32Array(nSt * M * 3)];
  // חצאי הנורמל של שורות הקו (CREASE): מהפאות שמתחת בלבד ומהפאות שמעל בלבד
  const LOW = new Float32Array(nSt * M * 3), UPP = new Float32Array(nSt * M * 3);
  const add = (gN, s, j, nx, ny, nz) => { const o = (s * M + j) * 3; gN[o] += nx; gN[o + 1] += ny; gN[o + 2] += nz; };
  for (let s = 0; s < nSt - 1; s++) for (let j = 0; j < M - 1; j++) {
    const ax = P[(s * M + j) * 2], ay = P[(s * M + j) * 2 + 1], az = z(s, j);
    const bx = P[(s * M + j + 1) * 2], by = P[(s * M + j + 1) * 2 + 1], bz = z(s, j + 1);
    const cx = P[((s + 1) * M + j) * 2], cy = P[((s + 1) * M + j) * 2 + 1], cz = z(s + 1, j);
    const dx = P[((s + 1) * M + j + 1) * 2], dy = P[((s + 1) * M + j + 1) * 2 + 1], dz = z(s + 1, j + 1);
    // נורמל הפאה (אלכסונים) — החוצה בצד ימין
    const ux = dx - ax, uy = dy - ay, uz = dz - az, vx = bx - cx, vy = by - cy, vz = bz - cz;
    // v × u (ולא u × v): החוצה בצד ימין
    const nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux;
    const gN = NN[grpOf(j)];
    add(gN, s, j, nx, ny, nz); add(gN, s, j + 1, nx, ny, nz); add(gN, s + 1, j, nx, ny, nz); add(gN, s + 1, j + 1, nx, ny, nz);
    add(UPP, s, j, nx, ny, nz); add(LOW, s, j + 1, nx, ny, nz); add(UPP, s + 1, j, nx, ny, nz); add(LOW, s + 1, j + 1, nx, ny, nz);
  }
  // שורות שהתכנסו לשפת הקשת (אותה נקודה): נורמל משותף — אחרת כתמי הצללה סביב הגלגל
  const same = (s, j, k) => Math.abs(P[(s * M + j) * 2 + 1] - P[(s * M + k) * 2 + 1]) < 1e-5 && Math.abs(P[(s * M + j) * 2] - P[(s * M + k) * 2]) < 1e-5;
  for (let s = 0; s < nSt; s++) for (let j = 0; j < M - 1; j++) {
    if (idx[j] < 4 || (idx[j] > 10 && !(S.nu && S.nu.smooth))) continue;
    let k = j; while (k + 1 < M && same(s, j, k + 1)) k++;
    if (k === j) continue;
    const gN = NN[1]; let x = 0, y = 0, w = 0;
    for (let m = j; m <= k; m++) { const o = (s * M + m) * 3; x += gN[o]; y += gN[o + 1]; w += gN[o + 2]; }
    for (let m = j; m <= k; m++) { const o = (s * M + m) * 3; for (const g2 of [gN, LOW, UPP]) { g2[o] = x; g2[o + 1] = y; g2[o + 2] = w; } }
    j = k;
  }
  // r9-cars-a (nu.mid): קצה החרטום / הזנב — כל השורות מתכנסות שם לקו האמצע, ופאות זעירות הפוכות השאירו כתם כהה: נורמל משותף לשכנות
  if (S.nu && S.nu.mid) for (let s = 0; s < nSt; s++) if (st[s] < S.zfL || st[s] > S.L - S.zrL) for (const gN of NN) for (let j = 0; j < M; j++) {
    if (P[(s * M + j) * 2] > 0.03) continue;
    let k = j, x = 0, y = 0, w = 0; while (k + 1 < M && P[(s * M + k + 1) * 2] <= 0.03 && Math.abs(P[(s * M + k + 1) * 2 + 1] - P[(s * M + j) * 2 + 1]) < 0.02) k++;
    for (let m = j; m <= k; m++) { const o = (s * M + m) * 3; x += gN[o]; y += gN[o + 1]; w += gN[o + 2]; }
    if (w * (st[s] - S.L / 2) <= 0) { x = 0; y = 0; w = st[s] - S.L / 2; } // הפוך לגמרי: פונה קדימה / אחורה
    if (k > j || !x) for (let m = j; m <= k; m++) { const o = (s * M + m) * 3; for (const g2 of gN === NN[1] ? [gN, LOW, UPP] : [gN]) { g2[o] = x; g2[o + 1] = y; g2[o + 2] = w; } }
    j = k;
  }
  const nrm = (gN) => { for (let k = 0; k < nSt * M; k++) { const o = k * 3, l = Math.hypot(gN[o], gN[o + 1], gN[o + 2]); if (l > 1e-12) { gN[o] /= l; gN[o + 1] /= l; gN[o + 2] /= l; } } };
  for (const gN of NN) nrm(gN);
  nrm(LOW); nrm(UPP);
  // עוצמת הקו: מלאה לאורך הצד, דועכת אל החרטום והזנב
  const crease = new Map();
  if (S.isCar) for (const r of CREASE) { const j = idx.indexOf(r); if (j > 0) crease.set(j, true); }
  const cKn = S.nu && S.nu.crease != null ? S.nu.crease : 1; // crease — חדות קווי הצד (0 — עגול לגמרי)
  const cK = (s) => cKn * smooth(S.zfL * 0.1, S.zfL * 0.6, st[s]) * smooth(S.zrL * 0.1, S.zrL * 0.6, S.L - st[s]);
  for (const j of crease.keys()) for (let s = 0; s < nSt; s++) {
    const k = cK(s), o = (s * M + j) * 3, gN = NN[1];
    for (const H of [LOW, UPP]) {
      const ok = H[o] || H[o + 1] || H[o + 2];
      const x = lerp(gN[o], ok ? H[o] : gN[o], k), y = lerp(gN[o + 1], ok ? H[o + 1] : gN[o + 1], k), w = lerp(gN[o + 2], ok ? H[o + 2] : gN[o + 2], k);
      const l = Math.hypot(x, y, w) || 1; H[o] = x / l; H[o + 1] = y / l; H[o + 2] = w / l;
    }
  }
  // בקו האמצע — בלי רכיב x
  if (S.nu && S.nu.smooth) for (let s = 0; s < nSt; s++) for (let j = 1; j < M - 1; j++) if (P[(s * M + j) * 2] < 1e-5) for (const g2 of [NN[0], NN[1], LOW, UPP]) { const o = (s * M + j) * 3; g2[o] = 0; const l = Math.hypot(g2[o + 1], g2[o + 2]) || 1; g2[o + 1] /= l; g2[o + 2] /= l; }
  for (let s = 0; s < nSt; s++) for (const j of [0, M - 1]) for (const gN of NN) {
    const o = (s * M + j) * 3; gN[o] = 0; const l = Math.hypot(gN[o + 1], gN[o + 2]) || 1; gN[o + 1] /= l; gN[o + 2] /= l;
  }
  // q — מאגר אחד לשימוש חוזר: 4 פינות × (מיקום 3 + נורמל 3), בסדר a,b,c,d (בלי הקצאות לכל פאה)
  const q = new Float32Array(24);
  const put = (k, s, j, gN, side) => {
    const o = (s * M + j) * 2, n = (s * M + j) * 3, w = k * 6;
    q[w] = side * P[o]; q[w + 1] = P[o + 1]; q[w + 2] = S.shift ? Zs[s * M + j] : st[s] - S.L / 2;
    q[w + 3] = side * gN[n]; q[w + 4] = gN[n + 1]; q[w + 5] = gN[n + 2];
  };
  const Z3 = new Float32Array(3); // r9-cars-c · hard: נורמל אחד לכל פאה
  const flat = (s, j, side) => {
    put(0, s, j, NN[1], side); put(1, s, j + 1, NN[1], side); put(2, s + 1, j, NN[1], side); put(3, s + 1, j + 1, NN[1], side);
    const u = [18, 19, 20].map((k, i) => q[k] - q[i]), v = [6, 7, 8].map((k) => q[k] - q[k + 6]);
    Z3[0] = (v[1] * u[2] - v[2] * u[1]) * side; Z3[1] = (v[2] * u[0] - v[0] * u[2]) * side; Z3[2] = (v[0] * u[1] - v[1] * u[0]) * side;
    const l = Math.hypot(Z3[0], Z3[1], Z3[2]) || 1; for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) q[k * 6 + 3 + i] = Z3[i] / l;
  };
  // nu.soft (מעלות, עם hard): פאות שכנות שהזווית ביניהן קטנה מ-soft מתמזגות למשטח חלק; רק קפל אמיתי נשאר חד
  const soft = S.nu && S.nu.hard && S.nu.soft ? Math.cos((S.nu.soft * Math.PI) / 180) : 0;
  const FN = soft ? new Float32Array((nSt - 1) * M * 3) : null;
  if (FN) for (let s = 0; s < nSt - 1; s++) for (let j = 0; j < M - 1; j++) {
    const a = s * M + j, b = a + 1, c = a + M, d = c + 1, ux = P[d * 2] - P[a * 2], uy = P[d * 2 + 1] - P[a * 2 + 1], uz = Zs[d] - Zs[a], vx = P[b * 2] - P[c * 2], vy = P[b * 2 + 1] - P[c * 2 + 1], vz = Zs[b] - Zs[c];
    FN[a * 3] = vy * uz - vz * uy; FN[a * 3 + 1] = vz * ux - vx * uz; FN[a * 3 + 2] = vx * uy - vy * ux;
  }
  const softN = (s, j, side) => {
    const o = (s * M + j) * 3, x = FN[o], y = FN[o + 1], w = FN[o + 2], l = Math.hypot(x, y, w); if (l < 1e-9) return;
    for (let k = 0; k < 4; k++) {
      const s1 = s + (k >> 1), j1 = j + (k & 1); let X = 0, Y = 0, W = 0;
      const mix = (a, b, c) => { const m = Math.hypot(a, b, c); if (m > 1e-9 && (a * x + b * y + c * w) / (m * l) > soft) { X += a; Y += b; W += c; } };
      for (let e = s1 - 1; e <= s1; e++) for (let f = j1 - 1; f <= j1; f++) { if (e < 0 || e > nSt - 2 || f < 0) continue; const q1 = (e * M + (f === M - 1 ? f - 1 : f)) * 3; mix(f === M - 1 ? -FN[q1] : FN[q1], FN[q1 + 1], FN[q1 + 2]); }
      const m = Math.hypot(X, Y, W) || 1; q[k * 6 + 3] = (side * X) / m; q[k * 6 + 4] = Y / m; q[k * 6 + 5] = W / m;
    }
  };
  for (let s = 0; s < nSt - 1; s++) for (let j = 0; j < M - 1; j++) {
    const ax = P[(s * M + j) * 2], ay = P[(s * M + j) * 2 + 1], bx = P[(s * M + j + 1) * 2], by = P[(s * M + j + 1) * 2 + 1];
    const cx = P[((s + 1) * M + j) * 2], cy = P[((s + 1) * M + j) * 2 + 1], dx = P[((s + 1) * M + j + 1) * 2], dy = P[((s + 1) * M + j + 1) * 2 + 1];
    // פאה מנוונת (רצועת חלונות באורך 0, נקודות שהתכווצו לאפס) — מדלגים
    const e1 = Math.abs(ax - bx) + Math.abs(ay - by), e2 = Math.abs(cx - dx) + Math.abs(cy - dy);
    const e3 = Math.abs(ax - cx) + Math.abs(ay - cy) + Math.abs(st[s + 1] - st[s]);
    if ((e1 < 1e-5 && e2 < 1e-5) || e3 < 1e-6) continue;
    const gN = NN[grpOf(j)];
    for (let side = 1; side >= -1; side -= 2) {
      const nA = crease.has(j) ? UPP : gN, nB = crease.has(j + 1) ? LOW : gN;
      if (S.nu && S.nu.hard) { flat(s, j, side); if (soft) softN(s, j, side); emit(s, idx[j], idx[j + 1], side, q, st, secs); continue; }
      put(0, s, j, nA, side); put(1, s, j + 1, nB, side); put(2, s + 1, j, nA, side); put(3, s + 1, j + 1, nB, side);
      emit(s, idx[j], idx[j + 1], side, q, st, secs);
    }
  }
  return { secs };
}

// ---------- שדה גובה: הרשת שמצוירת בפועל ----------
// tris — [x,y,z]×3 לכל משולש. field(iu, iv, iw, sign) → f(u, v): הנקודה החיצונית ביותר על הרשת בכיוון sign·w (או null).
// כל הפרטים (פנסים, לוחיות, מדבקות, ידיות) יושבים על המשולשים עצמם — בלי להיחתך בפח.
export function meshField(pos, n, iu, iv, iw, sign, cell = 0.08, keep = null) {
  const grid = new Map(), key = (a, b) => a * 4096 + b, O = 100;
  for (let t = 0; t + 2 < n; t += 3) {
    const a = t * 3, b = a + 3, c = a + 6;
    const au = pos[a + iu], av = pos[a + iv], bu = pos[b + iu], bv = pos[b + iv], cu = pos[c + iu], cv = pos[c + iv];
    const den = (bv - cv) * (au - cu) + (cu - bu) * (av - cv);
    if (Math.abs(den) < 1e-9 || (keep && !keep(pos, a))) continue;
    const u0 = Math.floor((Math.min(au, bu, cu) + O) / cell), u1 = Math.floor((Math.max(au, bu, cu) + O) / cell);
    const v0 = Math.floor((Math.min(av, bv, cv) + O) / cell), v1 = Math.floor((Math.max(av, bv, cv) + O) / cell);
    for (let i = u0; i <= u1; i++) for (let j = v0; j <= v1; j++) { const k = key(i, j); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(a, den); }
  }
  return (u, v) => {
    const l = grid.get(key(Math.floor((u + O) / cell), Math.floor((v + O) / cell)));
    if (!l) return null;
    let best = null;
    for (let i = 0; i < l.length; i += 2) {
      const a = l[i], den = l[i + 1], b = a + 3, c = a + 6;
      const cu = pos[c + iu], cv = pos[c + iv];
      const w0 = ((pos[b + iv] - cv) * (u - cu) + (cu - pos[b + iu]) * (v - cv)) / den;
      const w1 = ((cv - pos[a + iv]) * (u - cu) + (pos[a + iu] - cu) * (v - cv)) / den;
      const w2 = 1 - w0 - w1;
      if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
      const w = w0 * pos[a + iw] + w1 * pos[b + iw] + w2 * pos[c + iw];
      if (best == null || w * sign > best * sign) best = w;
    }
    return best;
  };
}

// ---------- שאילתות על פני הגוף (לפרטים: פנסים, גריל, מראות, ידיות) — מהטבלה הצפופה ----------
// sideX(d, y) — חצי הרוחב החיצוני בגובה y · frontD(x, y) / rearD(x, y) — ה-d של החזית / האחור בנקודה (x, y) ·
// topY(d, x) — גובה המשטח העליון · F/R/S/T — נקודות [x, y, z] על החזית / האחור / הצד / המשטח העליון
export function surf(S) {
  const L = S.L;
  const sx1 = (pts, y, a, b) => {
    let best = 0;
    for (let k = a; k < b; k++) {
      const p0 = pts[k], p1 = pts[k + 1];
      const y0 = p0[1], y1 = p1[1];
      if ((y >= y0 && y <= y1) || (y >= y1 && y <= y0)) {
        const t = Math.abs(y1 - y0) < 1e-7 ? 0 : (y - y0) / (y1 - y0);
        const x = p0[0] + (p1[0] - p0[0]) * t;
        if (x > best) best = x;
      }
    }
    return best;
  };
  function sideX(d, y, rows = [2, 18]) {
    const [s0, s1, t] = S.tableAt(Math.max(0, Math.min(L, d)));
    return sx1(s0.pts, y, rows[0], rows[1]) * (1 - t) + sx1(s1.pts, y, rows[0], rows[1]) * t;
  }
  const ALL = [0, NS - 1];
  function frontD(x, y) {
    const end = Math.min(L * 0.5, S.dA + 0.2);
    let lo = 0, hi = -1;
    const xx = Math.max(x, 0.004);
    for (let d = 0; d <= end; d += 0.04) { if (sideX(d, y, ALL) >= xx) { hi = d; lo = Math.max(0, d - 0.04); break; } }
    if (hi < 0) return null;
    for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2; if (sideX(m, y, ALL) >= xx) hi = m; else lo = m; }
    return hi;
  }
  function rearD(x, y) {
    const end = Math.max(L * 0.5, S.dB - 0.2);
    let lo = -1, hi = L;
    const xx = Math.max(x, 0.004);
    for (let d = L; d >= end; d -= 0.04) { if (sideX(d, y, ALL) >= xx) { lo = d; hi = Math.min(L, d + 0.04); break; } }
    if (lo < 0) return null;
    for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2; if (sideX(m, y, ALL) >= xx) lo = m; else hi = m; }
    return lo;
  }
  const ty1 = (pts, x) => {
    for (let k = NS - 1; k > 9; k--) {
      const [x0, y0] = pts[k], [x1, y1] = pts[k - 1];
      if (x >= x0 && x <= x1) { const t = (x - x0) / Math.max(1e-7, x1 - x0); return y0 + (y1 - y0) * t; }
    }
    return pts[10][1];
  };
  function topY(d, x) {
    const [s0, s1, t] = S.tableAt(Math.max(0, Math.min(L, d)));
    return ty1(s0.pts, x) * (1 - t) + ty1(s1.pts, x) * t;
  }
  const z = (d) => d - L / 2;
  const G = S.field; // הרשת בפועל (mesh_car.js, אחרי הלופט) — ואם אין פגיעה, הצורה התאורטית
  const F = (x, y) => { const q = G && G.front(Math.abs(x), y); if (q != null) return [x, y, q]; const d = frontD(Math.abs(x), y); return d == null ? null : [x, y, z(d)]; };
  const R = (x, y) => { const q = G && G.rear(Math.abs(x), y); if (q != null) return [x, y, q]; const d = rearD(Math.abs(x), y); return d == null ? null : [x, y, z(d)]; };
  const Sd = (d, y, side = 1) => { const q = G && G.side(z(d), y); return [side * (q != null ? q : sideX(d, y)), y, z(d)]; };
  const T = (d, x) => { const zz = z(d) + (S.nu ? S.shiftTop(d, Math.abs(x)) : 0), q = G && G.top(zz, Math.abs(x)); return [x, q != null ? q : topY(d, Math.abs(x)), zz]; };
  return { sideX, frontD, rearD, topY, F, R, S: Sd, T, z };
}
