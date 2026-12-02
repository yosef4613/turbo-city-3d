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
  1: [0, 2, 4, 6, 8, 10, 11, 13, 15, 17, 18, 20, 22, 25],
  2: [0, 4, 8, 11, 15, 18, 22, 25],
};

export function makeShape(dm, ds, kind) {
  const L = dm.L, W = dm.W, H = dm.H, r = dm.wd / 2;
  const dA = dm.of, dB = dm.of + dm.wb;
  const k0 = dm.hood, k1 = k0 + dm.ws, k2 = k1 + dm.roof, k3 = k2 + dm.rw;
  const boxy = dm.rw < 0.06;
  const isCar = kind === 'car';
  const big = !isCar || H > 2.2;
  const gc = dm.gc, belt = dm.belt, nose = dm.nose, tail = dm.tail;
  // רדיוס הקשת: הגלגל + מרווח (רכבי שטח — מרווח גדול יותר)
  const gap = big ? 0.055 : H > 1.6 ? 0.06 : 0.04;
  const ra = r + gap;
  const tumble = ds.tumble != null ? ds.tumble : 0.17;
  // שיפוע הצד של תא הנוסעים (tumblehome): tan של הזווית מהאנך
  const tanA = Math.min(0.62, tumble * 2.1 + 0.02);
  const rC = big ? 0.06 : Math.min(0.085, 0.05 + (H - 1.0) * 0.05); // רדיוס הפינה (עמודים, שפת הגג, שפת המכסה)
  const kick = isCar && !boxy ? 0.025 + (ds.fl || 0.7) * 0.008 : 0.0; // עליית קו החלונות לאחור
  const crownHood = isCar ? 0.028 : 0.012, crownRoof = isCar ? 0.022 : 0.01, crownDeck = isCar ? 0.02 : 0.01;
  const ledgeW = big ? 0.012 : 0.02;
  // "קופסתיות": דגמים עם חרטום זקוף (pf גבוה — ג'יפ, טנדר, ואן) מקבלים צד שטוח יותר
  const flat = clamp01(((ds.pf || 3) - 4) / 4);
  const tuck = big ? 0.014 : lerp(0.04, 0.014, flat);
  const rr0 = big ? 0.05 : 0.045;

  // ---- מבט מלמעלה: עיגול החרטום/הזנב ----
  // עיגול הפינות במבט מלמעלה: במכוניות אמיתיות רדיוס הפינה ~0.25–0.45 מ' — לכן חלק מ-zf/zr של המחצבה
  const zfL = Math.max(0.04, ds.zf * L * (isCar ? 0.62 : 1)), zrL = Math.max(0.04, ds.zr * L * (isCar ? 0.55 : 1));
  const pf = (ds.pf || 3) * (isCar ? 1.3 : 1), pr = (ds.pr || 3.5) * (isCar ? 1.4 : 1);
  const yBumpF = gc + (nose - gc) * 0.42, yBumpR = gc + (Math.min(tail, belt) - gc) * 0.48;
  const recTopF = isCar ? Math.min(0.17, ds.zf * L * 0.22 + 0.04) : 0.05, recBotF = isCar ? 0.06 : 0.03;
  // טנדר (ארגז): דלת אחורית זקופה ושטוחה — בלי נסיגה של "מכסה תא מטען" ובלי מדרגה
  const flatR = (ds.feat || []).some((f) => f === 'tonneau' || f === 'oldCargo' || f === 'bed');
  const recTopR = isCar && !boxy && !flatR ? Math.min(0.11, ds.zr * L * 0.25 + 0.03) : flatR ? 0.012 : 0.025, recBotR = isCar ? 0.07 : 0.03;
  // הנסיגה (d) של החזית בגובה y: הפגוש — הכי קדימה; מעליו נסוג עד שפת מכסה המנוע, מתחתיו — השפה התחתונה
  // מעל הפגוש: פנים כמעט זקופות (נטייה קלה), ובקצה העליון עיגול קטן אל שפת מכסה המנוע (רבע עיגול ברדיוס rE)
  const rE = isCar ? 0.055 : 0.03;
  // מעל שפת המכסה: מכונית — מכסה המנוע (0.35 מ' של d לכל מ' גובה); רכב גדול/קבינה — השמשה כמעט זקופה
  // קבינה מעל המנוע (אוטובוס, משאית): השמשה עצמה היא החזית (yC) — בלי נסיגה נוספת מעל שפת המכסה
  const above = isCar && dm.hood > 0.5 ? 0.35 : dm.hood < 0.4 ? 0 : Math.max(0.03, Math.min(0.35, dm.ws / Math.max(0.3, H - nose)));
  const slopeF = isCar ? Math.max(0, (recTopF - rE) / Math.max(0.1, nose - rE - yBumpF)) : 0.04;
  function recF(y) {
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
    if (y >= yBumpR) {
      let r = 0.006 * Math.pow(clamp01((y - yBumpR) / Math.max(0.02, yStepR - yBumpR)), 2);
      if (y > yStepR) r += stepR * smooth(yStepR, yStepR + 0.022, y) + Math.max(0, recTopR - stepR - 0.006) * Math.pow(clamp01((y - yStepR) / Math.max(0.05, topR - yStepR)), 1.6);
      return r + Math.max(0, y - topR) * (boxy || flatR ? 0.04 : 0.3);
    }
    const u = clamp01((yBumpR - y) / Math.max(0.05, yBumpR - gc)); return recBotR * u * u;
  }
  // הגבהים שבהם קיים משטח החזית / האחור בתחנה d (ההפוך של recF / recR): מעליהם ומתחתם הנקודות "נחתכות" לגובה הזה —
  // כך שקו המרכז של מכסה המנוע / תא המטען לא בולט קדימה/אחורה כ"רכס" (אחרת נקודות x=0 לא מושפעות מהעיגול)
  function spanF(d) {
    let hi, lo;
    // ההפוך של recF בענף העליון (חיפוש בינארי — הפונקציה עולה)
    if (d >= recF(nose)) hi = above > 0 ? nose + (d - recF(nose)) / above : 1e9;
    else { let a = yBumpF, b = nose; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (recF(m) <= d) a = m; else b = m; } hi = a; }
    if (d >= recBotF) lo = -1; else lo = yBumpF - Math.sqrt(Math.max(0, d) / recBotF) * (yBumpF - gc);
    return [lo, hi];
  }
  function spanR(dd) {
    const q = L - dd;
    let hi, lo;
    const k = boxy || flatR ? 0.04 : 0.3;
    const rTop = recR(topR);
    if (q >= rTop) hi = topR + (q - rTop) / k;
    else { let a = yBumpR, b = topR; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (recR(m) <= q) a = m; else b = m; } hi = a; }
    if (q >= recBotR) lo = -1; else lo = yBumpR - Math.sqrt(Math.max(0, q) / recBotR) * (yBumpR - gc);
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
    for (const da of [dA, dB]) { const u = Math.abs(d - da) / (ra * 1.55); if (u < 1) f = Math.max(f, 0.5 + 0.5 * Math.cos(u * Math.PI)); }
    return f;
  };
  // ---- קו הכתף (כנף ← קו חלונות ← תא מטען) ----
  const beltAt = (d) => belt + kick * smooth(k0, boxy ? L : k3, d);
  function ySh(d) {
    let y;
    if (d < k0) {
      const u = clamp01(d / Math.max(0.1, k0));
      // הכנף עולה מהפנס אל בסיס העמוד הקדמי — כמעט ישר, מעט קמור
      y = lerp(nose - (isCar ? 0.035 : 0.02), beltAt(k0), u * (1.15 - 0.15 * u));
    } else if (boxy || d < k3) y = beltAt(d);
    else {
      const u = clamp01((d - k3) / Math.max(0.1, L - k3));
      y = lerp(beltAt(k3), Math.min(tail, beltAt(k3) + 0.06) - 0.02, Math.pow(u, 0.9));
    }
    // כנף "שרירית" מעל הקשתות: קו הכתף לא יורד מתחת לראש הקשת + עובי הכנף (מכוניות־על נמוכות — אחרת נפתח חור
    // בראש הכנף). בליטה חלקה (קוסינוס) סביב הסרן, ורק כשצריך.
    if (isCar) for (const da of [dA, dB]) {
      const q = Math.abs(d - da), w = ra * 1.6;
      if (q < w) {
        const need = r + ra + 0.06;
        if (need > y) y += (need - y) * (0.5 + 0.5 * Math.cos((q / w) * Math.PI));
      }
    }
    return y;
  }
  // ---- קו המרכז העליון ----
  const Hr = H - crownRoof * 0.3;
  const cowl = (d) => ySh(d) + rC * 0.7 + crownHood;
  const deckC = (d) => ySh(d) + rC * 0.7 + crownDeck;
  function yC(d) {
    if (d <= k0) return cowl(d);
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
  function yb(d) {
    let y = gc + 0.015;
    const fo = dA - ra * 0.6, ro = L - dB - ra * 0.6;
    if (d < fo) y += Math.min(0.14, (nose - gc) * 0.22) * Math.pow(1 - d / Math.max(0.05, fo), 2);
    if (d > L - ro) y += Math.min(0.2, (tail - gc) * 0.2) * Math.pow(1 - (L - d) / Math.max(0.05, ro), 2);
    for (const da of [dA, dB]) {
      const q = Math.abs(d - da);
      if (q < ra) y = Math.max(y, r + Math.sqrt(ra * ra - q * q));
    }
    return y;
  }
  // רוחב: מקסימום בצד, סף פנימי, כתף
  const hwM = (d) => W / 2 + archFac(d) * (ds.fl || 0.7) * 0.008;

  // ---- החתך ----
  // pts: 26 נקודות [x, y]; g — גובה רצועת החלונות (0 — אין תא נוסעים בתחנה הזו)
  function section(d) {
    d = Math.max(0, Math.min(L, d));
    const yB = yb(d), yS = ySh(d), yc = yC(d);
    const hw = hwM(d), hwB = hw - (big ? 0.025 : lerp(0.04, 0.022, flat)), hwS = hw - tuck;
    const rr = Math.max(0.008, Math.min(rr0, (yS - yB) * 0.22));
    // רצועת החלונות: מקו החלונות עד שפת הגג (מתחת למרכז העליון בגובה הקשת + הפינה)
    const crown = d > k1 && (d < k2 || boxy) ? crownRoof : d < k0 ? crownHood : crownDeck;
    const yE = Math.max(yS, yc - crown - rC * 0.75);
    const bh = yE - yS;
    const g = smooth(0.0, 0.05, bh);
    const ledge = ledgeW * g;
    const pts = new Array(NS);
    pts[0] = [0, yB];
    pts[1] = [hwB * 0.55, yB];
    pts[2] = [hwB - rr, yB];
    pts[3] = [hwB - rr * 0.29, yB + rr * 0.29];
    pts[4] = [hwB, yB + rr];
    // הצד התחתון: בליטה עד הרוחב המרבי (~45% מהגובה), ואז "גלגול" הכתף פנימה; קו אופי קרוב לכתף
    const fl = archFac(d) * (ds.fl || 0.7) * 0.008;
    // קו אופי (crease) ב-s≈0.78: מעליו הצד נכנס בשיפוע חד יותר — קו אור חד לאורך הרכב
    const SS = [0.14, 0.34, 0.56, 0.75, 0.81, 1];
    const sc = 0.78;
    for (let k = 0; k < 6; k++) {
      const s = SS[k];
      const y = yB + rr + (yS - yB - rr) * s;
      let x;
      if (s <= 0.46) x = hwB + (hw - hwB) * Math.sin((s / 0.46) * Math.PI * 0.5);
      else if (s <= sc) x = hw - (hw - hwS) * 0.22 * Math.pow((s - 0.46) / (sc - 0.46), 2);
      else x = hw - (hw - hwS) * (0.22 + 0.78 * Math.pow((s - sc) / (1 - sc), 1.15));
      x += fl * Math.sin(Math.PI * Math.min(1, s * 1.6));
      pts[5 + k] = [x, y];
    }
    // מדף קו החלונות (אטם) ורצועת החלונות — נוטה פנימה (tumblehome), קמורה מעט
    const x0 = hwS - ledge, y0 = yS + 0.004 * g;
    const xE = x0 - bh * tanA;
    pts[11] = [x0, y0];
    for (let k = 1; k <= 4; k++) {
      const t = k / 4;
      pts[11 + k] = [lerp(x0, xE, t) + 0.01 * Math.sin(Math.PI * t) * g, lerp(y0, yE, t)];
    }
    // הפינה: בזייה ריבועית מכיוון הרצועה אל המשטח העליון (אופקי)
    const P0 = pts[15];
    const dirx = bh > 1e-4 ? -tanA : 0, diry = 1;
    const yTopEdge = yE + rC * 0.72;
    const P2 = [Math.max(0, P0[0] - rC), yTopEdge];
    // נקודת הבקרה: על קו הכיוון של הרצועה, בגובה P2
    const tq = (P2[1] - P0[1]) / diry;
    const C = [P0[0] + dirx * tq, P2[1]];
    for (let k = 1; k <= 3; k++) {
      const t = k / 3, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
      pts[15 + k] = [a * P0[0] + b * C[0] + c * P2[0], a * P0[1] + b * C[1] + c * P2[1]];
    }
    // המשטח העליון: מהשפה אל המרכז, עם קשת (crown) — שיפוע 0 במרכז
    const UU = [0.16, 0.33, 0.5, 0.66, 0.8, 0.92, 1];
    const ycen = Math.max(yc, yTopEdge - 0.06);
    for (let k = 0; k < 7; k++) {
      const u = UU[k];
      pts[19 + k] = [P2[0] * (1 - u), yTopEdge + (ycen - yTopEdge) * (1 - (1 - u) * (1 - u))];
    }
    pts[25][0] = 0;
    // החזית והאחור: חיתוך הגובה לפי הנסיגה, ואז עיגול במבט מלמעלה — לפי הגובה
    if (d < recTopF + 0.6 || d > L - recTopR - 0.6) {
      const [loF, hiF0] = d < recTopF + 0.6 ? spanF(d) : [-1, 1e9];
      const hiF = hiF0;
      const [loR, hiR] = d > L - recTopR - 0.6 ? spanR(d) : [-1, 1e9];
      const lo = Math.max(loF, loR), hi = Math.min(hiF, hiR);
      for (let k = 0; k < NS; k++) pts[k][1] = Math.max(lo, Math.min(hi, pts[k][1]));
    }
    for (let k = 0; k < NS; k++) pts[k][0] *= taperY(d, pts[k][1]);
    return { pts, g, bh, hw: hw * taperY(d, yS), yt: ycen, yb: yB, yShoulder: yS, yE };
  }

  // טבלה צפופה של חתכים (כל ~1.5 ס"מ) — לשאילתות מהירות של הפרטים (sideX, topY, חזית/אחור)
  const TN = Math.max(120, Math.round(L / 0.015));
  const table = new Array(TN + 1);
  const tableAt = (d) => {
    const f = Math.max(0, Math.min(TN, (d / L) * TN));
    const i = Math.min(TN - 1, Math.floor(f)), t = f - i;
    if (!table[i]) table[i] = section((i / TN) * L);
    if (!table[i + 1]) table[i + 1] = section(((i + 1) / TN) * L);
    return [table[i], table[i + 1], t];
  };

  return {
    L, W, H, r, dA, dB, k0, k1, k2, k3, Hr, deck: tail, boxy, ra, rC, tanA, gc, belt, nose, tail, big, isCar,
    section, ytop: yC, ySh, yb, taper, taperY, archFac, recF, recR, tableAt, recTopF, recTopR, zfL, zrL,
    topR, yBumpF, yBumpR, flatR,
  };
}

// תחנות הלופט: צפוף בעיגול החרטום/הזנב, בקשתות ובקווי תא הנוסעים
export function stations(S, lod, extra = []) {
  const L = S.L, list = [];
  const n = lod === 2 ? 10 : lod === 1 ? Math.round(12 + L * 1.4) : Math.round(16 + L * 3.6);
  for (let i = 0; i <= n; i++) list.push((i / n) * L);
  const fr = lod === 2 ? [0.03, 0.12, 0.35] : lod === 1 ? [0.02, 0.09, 0.3, 0.6] : [0.006, 0.025, 0.06, 0.12, 0.22, 0.38, 0.6];
  fr.forEach((u, k) => {
    list.push(u * S.zfL, L - u * S.zrL);
    if (k < (lod ? 2 : 4)) list.push(u * S.zfL + S.recTopF * u, L - u * S.zrL - S.recTopR * u);
  });
  const ks = [S.k0, S.k1, S.k2, S.k3];
  for (const k of ks) if (k > 0.02 && k < L - 0.02) { list.push(k); if (!lod) list.push(k - 0.035, k + 0.035); }
  const au = lod === 2 ? [-1, 0, 1] : lod === 1 ? [-1, -0.6, 0, 0.6, 1] : [-1.02, -0.9, -0.66, -0.36, 0, 0.36, 0.66, 0.9, 1.02];
  for (const da of [S.dA, S.dB]) for (const u of au) list.push(da + u * S.ra);
  for (const e of extra) list.push(e);
  list.sort((a, b) => a - b);
  const out = [];
  const minGap = lod === 2 ? 0.06 : lod === 1 ? 0.045 : 0.014;
  for (const d of list) if (d >= 0 && d <= L && (!out.length || d - out[out.length - 1] > minGap)) out.push(d);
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
  const z = (s) => st[s] - S.L / 2;
  // נורמלים (חצי ימני; השמאלי — שיקוף): שתי קבוצות — תחתית (פאות 0..UNDER) ועור (השאר)
  const grpOf = (j) => (idx[j] < ROW.UNDER ? 0 : 1);
  const NN = [new Float32Array(nSt * M * 3), new Float32Array(nSt * M * 3)];
  const add = (gN, s, j, nx, ny, nz) => { const o = (s * M + j) * 3; gN[o] += nx; gN[o + 1] += ny; gN[o + 2] += nz; };
  for (let s = 0; s < nSt - 1; s++) for (let j = 0; j < M - 1; j++) {
    const ax = P[(s * M + j) * 2], ay = P[(s * M + j) * 2 + 1], az = z(s);
    const bx = P[(s * M + j + 1) * 2], by = P[(s * M + j + 1) * 2 + 1], bz = z(s);
    const cx = P[((s + 1) * M + j) * 2], cy = P[((s + 1) * M + j) * 2 + 1], cz = z(s + 1);
    const dx = P[((s + 1) * M + j + 1) * 2], dy = P[((s + 1) * M + j + 1) * 2 + 1], dz = z(s + 1);
    // נורמל הפאה (אלכסונים) — החוצה בצד ימין
    const ux = dx - ax, uy = dy - ay, uz = dz - az, vx = bx - cx, vy = by - cy, vz = bz - cz;
    // v × u (ולא u × v): החוצה בצד ימין
    const nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux;
    const gN = NN[grpOf(j)];
    add(gN, s, j, nx, ny, nz); add(gN, s, j + 1, nx, ny, nz); add(gN, s + 1, j, nx, ny, nz); add(gN, s + 1, j + 1, nx, ny, nz);
  }
  for (const gN of NN) for (let k = 0; k < nSt * M; k++) {
    const o = k * 3, l = Math.hypot(gN[o], gN[o + 1], gN[o + 2]);
    if (l > 1e-12) { gN[o] /= l; gN[o + 1] /= l; gN[o + 2] /= l; }
  }
  // בקו האמצע — בלי רכיב x
  for (let s = 0; s < nSt; s++) for (const j of [0, M - 1]) for (const gN of NN) {
    const o = (s * M + j) * 3; gN[o] = 0; const l = Math.hypot(gN[o + 1], gN[o + 2]) || 1; gN[o + 1] /= l; gN[o + 2] /= l;
  }
  // q — מאגר אחד לשימוש חוזר: 4 פינות × (מיקום 3 + נורמל 3), בסדר a,b,c,d (בלי הקצאות לכל פאה)
  const q = new Float32Array(24);
  const put = (k, s, j, gN, side) => {
    const o = (s * M + j) * 2, n = (s * M + j) * 3, w = k * 6;
    q[w] = side * P[o]; q[w + 1] = P[o + 1]; q[w + 2] = st[s] - S.L / 2;
    q[w + 3] = side * gN[n]; q[w + 4] = gN[n + 1]; q[w + 5] = gN[n + 2];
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
      put(0, s, j, gN, side); put(1, s, j + 1, gN, side); put(2, s + 1, j, gN, side); put(3, s + 1, j + 1, gN, side);
      emit(s, idx[j], idx[j + 1], side, q, st, secs);
    }
  }
  return { secs };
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
  const F = (x, y) => { const d = frontD(Math.abs(x), y); return d == null ? null : [x, y, z(d)]; };
  const R = (x, y) => { const d = rearD(Math.abs(x), y); return d == null ? null : [x, y, z(d)]; };
  const Sd = (d, y, side = 1) => [side * sideX(d, y), y, z(d)];
  const T = (d, x) => [x, topY(d, Math.abs(x)), z(d)];
  return { sideX, frontD, rearD, topY, F, R, S: Sd, T, z };
}
