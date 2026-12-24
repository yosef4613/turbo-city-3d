// הרווח של הדיג — חישוב נקי (בלי three, בלי מצב חיצוני): המחיר בשוק, השוק שמתמלא, והמקום שמתרוקן. המספרים: gear.json · pay.
// המחירים מהמשחק הקודם (species.json, engine.valueOf) נשארים כמו שהם; כאן הופכים אותם לשקלים של היום, בעקומה אחת לכל הדגים:
//   price(v) = k × v^p — דג קטן עולה הרבה ודג ענק מעט. מכפיל אחיד לא מתאים: מהמזח הרווח היה פחות מחצי מעבודה רגילה, ובים העמוק פי 5 ויותר.
// שוק: ככל שמוכרים יותר (בשקלים) מאותו מין — הדג הבא שווה פחות, עד floor. מתאושש לחצי אחרי half שעות משחק.
// מקום: אחרי cap תפיסות הדגים שם נזהרים וההמתנה מתארכת, עד max. מתמלא בחזרה — refill תפיסות בדקה.
export const priceOf = (P, v) => Math.max(1, Math.round(P.k * Math.pow(Math.max(1, v), P.p)));

export function createMarket(P) {
  let sold = {}; // id → [₪ שנמכרו, שעת משחק]
  const now = (id, h) => { const s = sold[id]; return s ? s[0] * Math.pow(0.5, Math.max(0, h - s[1]) / P.half) : 0; };
  const f = (S) => Math.max(P.floor, Math.exp(-Math.max(0, S - P.free) / P.demand));
  return {
    factor: (id, h) => f(now(id, h)),
    // מה כל דג יביא עכשיו, לפי הסדר (היקר קודם); commit — מכירה ממש. rows: [{id, value}] → [מקדם לכל דג]
    apply(rows, h, commit = false) {
      const S = {}, out = new Array(rows.length);
      for (const i of rows.map((_, k) => k).sort((a, b) => rows[b].value - rows[a].value)) { const r = rows[i]; if (S[r.id] == null) S[r.id] = now(r.id, h); out[i] = f(S[r.id]); S[r.id] += r.value; }
      if (commit) for (const id in S) sold[id] = [Math.round(S[id]), h];
      return out;
    },
    save: () => Object.fromEntries(Object.entries(sold).map(([k, v]) => [k, v.slice()])),
    load(s) { sold = {}; if (s && typeof s === 'object') for (const [k, v] of Object.entries(s)) if (Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1])) sold[k] = [Math.max(0, v[0]), v[1]]; },
  };
}

export function createRest(P) {
  let taken = new Map(); // מקום → [כמה נתפסו, שנייה]
  const n = (id, t) => { const s = taken.get(id); return s ? Math.max(0, s[0] - (Math.max(0, t - s[1]) / 60) * P.refill) : 0; };
  return {
    slow: (id, t) => Math.min(P.max, 1 + Math.max(0, n(id, t) - P.cap) * P.step),
    take(id, t) { taken.set(id, [n(id, t) + 1, t]); },
    clear() { taken = new Map(); },
  };
}
