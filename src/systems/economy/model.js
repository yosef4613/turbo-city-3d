// כסף ומוסך — החישובים הטהורים (בלי ctx, בלי DOM): שכר עבודות, דרגות, מחיר תיקון, הקופה של עסק, נתוני "לפני ואחרי" לשדרוג.
// משמש גם את המערכת (index.js) וגם את סימולציית האיזון (tests/economy/balance.mjs) — אותם מספרים בדיוק.

export const PARTS = ['engine', 'brakes', 'grip', 'nitro'];
export const MAX_LEVEL = 3;

export const round10 = (n) => Math.round(n / 10) * 10;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const num = (x, d = 0) => (Number.isFinite(x) ? x : d);

/** נזק 0–1 (מקבל גם 0–100) */
export function damage01(d) {
  d = num(d);
  return clamp01(d > 1 ? d / 100 : d);
}

/** הדרגה (1–5) לפי XP */
export function rankOf(xp, ranks) {
  const t = (ranks && ranks.xp) || [0];
  let r = 1;
  for (let i = 1; i < t.length; i++) if (xp >= t[i]) r = i + 1;
  return r;
}

/** {rank, name, xp, next (XP לדרגה הבאה או null), progress 0..1} */
export function rankInfo(xp, ranks) {
  const t = ranks.xp;
  const rank = rankOf(xp, ranks);
  const lo = t[rank - 1] || 0;
  const hi = rank < t.length ? t[rank] : null;
  return { rank, name: ranks.names[rank - 1] || '', xp: Math.round(xp), next: hi, progress: hi == null ? 1 : clamp01((xp - lo) / (hi - lo)) };
}

/**
 * שכר של עבודה. info: {distance (מ'), timeLimit? (שנ'), timeLeft? (שנ'), timeUsed?, damage? 0–1, smooth? 0–1,
 * style? (סגנון הרובע של היעד), night?, storm?, prize?, place? (מקום במירוץ), xp? (ה-XP הנוכחי בעבודה)}.
 * מחזיר {job, pay (השכר בלי בונוס הדרגה — את זה משלם מי שמריץ את העבודה), rankBonus (‎+5%‎ לכל דרגה — economy משלמת ב-job:completed),
 *  total, base, bonus, mul:{place,env,rank}, timeLimit, xp, rank, label}.
 */
export function quoteJob(cfg, jobId, info = {}) {
  const J = cfg.jobs;
  const id = (J.alias && J.alias[jobId]) || jobId;
  const j = J.list[id];
  if (!j) return { job: id, pay: 0, base: 0, bonus: 0, xp: 0, mul: { place: 1, env: 1, rank: 1 }, timeLimit: 0, rank: 1, label: '' };
  const rank = rankOf(num(info.xp), J.ranks);
  const rankMul = 1 + J.ranks.bonus * (rank - 1);
  if (id === 'racing') {
    const prize = num(info.prize, j.defaultPrize);
    const place = Math.max(1, Math.round(num(info.place, 1)));
    const share = j.prize[place - 1] || 0;
    const pay = round10(prize * share);
    const rankBonus = round10(pay * (rankMul - 1));
    return { job: id, pay, rankBonus, total: pay + rankBonus, base: pay, bonus: 0, mul: { place: 1, env: 1, rank: rankMul }, timeLimit: 0, xp: Math.round((pay + rankBonus) * J.ranks.xpPerPay), rank, label: '' };
  }
  const dist = Math.max(0, num(info.distance, 1200));
  const T = num(info.timeLimit, 0) > 0 ? info.timeLimit : j.time.base + j.time.perMeter * dist;
  const base = j.rate * (J.expect || 0.7) * (T / 60);
  const placeMul = num(J.places[info.style], 1);
  let env = 1;
  if (info.night && j.night) env += j.night;
  if (info.storm && j.storm) env += j.storm;
  // בונוס
  let pct = 0;
  const b = j.bonus;
  if (b) {
    if (b.kind === 'time') {
      const left = Number.isFinite(info.timeLeft) ? info.timeLeft : Number.isFinite(info.timeUsed) ? T - info.timeUsed : 0;
      pct = b.max * clamp01((left / T) * 2);
    } else if (b.kind === 'gentle') {
      pct = Number.isFinite(info.damage) ? b.max * clamp01(1 - damage01(info.damage) / 0.3) : 0;
    } else if (b.kind === 'smooth') {
      pct = b.max * clamp01(num(info.smooth, 0));
    }
  }
  let pay = round10(base * placeMul * env) + round10(base * pct);
  if (j.fee) pay = Math.max(pay, round10(j.fee.base + (dist / 10) * j.fee.per10m));
  const rankBonus = round10(pay * (rankMul - 1));
  return {
    job: id, pay, rankBonus, total: pay + rankBonus, base: round10(base), bonus: round10(base * pct),
    mul: { place: placeMul, env: Math.round(env * 100) / 100, rank: Math.round(rankMul * 100) / 100 },
    timeLimit: Math.round(T), xp: Math.round((pay + rankBonus) * J.ranks.xpPerPay), rank, label: b ? b.label : '',
  };
}

/** מחיר תיקון: max(min, נזק × (base + perValue × ערך)) מעוגל ל-10; 0 מתחת ל-freeBelow */
export function repairPrice(cfg, dmg, value) {
  const R = cfg.repair;
  const d = damage01(dmg);
  if (d < R.freeBelow) return 0;
  const v = num(value, R.defaultValue);
  return Math.max(R.min, round10(d * (R.base + R.perValue * v)));
}

/** הקופה של עסק אחרי hours שעות משחק (עד התקרה) */
export function tillAfter(b, prev, hours, tillHours) {
  const cap = b.income * tillHours;
  return Math.min(cap, Math.max(0, num(prev) + b.income * Math.max(0, hours)));
}

// ---------- הנכסים (assets.js) — כל קנייה מחזירה את עצמה בדיוק תוך payback דקות משחק ----------
export const paybackOf = (cfg, a) => cfg.businesses.payback[a.kind];
/** המחיר: ההכנסה לשעה × דקות ההחזר (שעת משחק = דקה) */
export const priceOf = (cfg, a) => a.income * paybackOf(cfg, a);
// 12345 → 12,345. לא toLocaleString: businesses() עוברת על 137 נכסים, וזה היה רוב הזמן שלה
const commas = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
/**
 * למה הנכס עוד לא נפתח (או null): הקנייה הראשונה אחרי משימה 2, ואז לפי הפרק או לפי דרגת הנהג — מה שבא קודם.
 * st: {ready — משימה 2 הושלמה, chapter, xp — סכום ה-XP של העבודות}
 */
export function assetLock(cfg, a, st) {
  const C = cfg.businesses, need = C.openXp[a.chapter];
  if (!st.ready && st.chapter < 2) return C.firstNeed.text;
  if (st.chapter >= a.chapter || (!a.story && need != null && st.xp >= need)) return null;
  if (a.story || need == null) return `נפתח בפרק ${a.chapter}`;
  const R = cfg.jobs.ranks, r = R.xp.indexOf(need);
  return `נפתח בפרק ${a.chapter}, או ${r > 0 ? `בדרגת ${R.names[r]} בעבודות` : `עם ${commas(need)} XP בעבודות (יש לך ${commas(Math.floor(st.xp || 0))})`}`; // כמה יש — כי ה-XP שלמעלה על המסך כולל גם את הסיפור
}
/** תוספת קבועה: חלק מההכנסה הבסיסית, לפחות ₪1 לשעה */
const part = (a, k) => Math.max(1, Math.round(a.income * k));
/** השדרוג לרמה level: {level, add, price} */
export function upgradeOf(cfg, a, level) {
  const add = part(a, cfg.businesses.levelAdd);
  return { level, add, price: add * paybackOf(cfg, a) };
}
/** שלושת המועמדים לעבודה בעסק — קבועים לפי המזהה (בלי אקראיות). add — אחרי השכר של העובד */
export function candidatesOf(cfg, a) {
  if (a.group !== 'biz') return [];
  const W = cfg.businesses.workers;
  let h = 7;
  for (let i = 0; i < a.id.length; i++) h = (h * 31 + a.id.charCodeAt(i)) >>> 0;
  return W.traits.map((t, i) => { const add = part(a, t.add); return { id: t.id, name: W.names[(h + i * 7) % W.names.length], trait: t.name, desc: t.desc, add, fee: add * W.payback }; });
}
/** ההכנסה לשעה עם הרמה והעובד */
export function incomeOf(cfg, a, s) {
  let n = a.income + (Math.max(1, (s && s.lv) || 1) - 1) * part(a, cfg.businesses.levelAdd);
  if (s && s.w) { const t = cfg.businesses.workers.traits.find((x) => x.id === s.w); if (t) n += part(a, t.add); }
  return n;
}

// ---------- רשת סניפים: כל סניף שלך ברמה של העסק ועם אותו עובד, ולכן סניף נוסף עולה לפי מה שהוא מכניס ברמה הזאת ----------
/** מה ששולם על סניף אחד: המחיר והשדרוגים (בלי העובד) — ממנו מחושבת המכירה */
export function branchValue(cfg, a, s) {
  let v = priceOf(cfg, a);
  for (let l = 2; l <= ((s && s.lv) || 1); l++) v += upgradeOf(cfg, a, l).price;
  return v;
}
/** המחיר של סניף נוסף עכשיו: כולל הרמה והעובד (אחרת קונים סניפים בזול אחרי השדרוג) */
export function branchPrice(cfg, a, s) {
  const c = s && s.w ? candidatesOf(cfg, a).find((x) => x.id === s.w) : null;
  return branchValue(cfg, a, s) + (c ? c.fee : 0);
}
/** ההכנסה לשעה מ-n סניפים */
export const chainIncome = (cfg, a, s, n) => incomeOf(cfg, a, s) * n;
/** המחיר של n הסניפים שנשארו עד כל הרשת — chain.discount פחות מסכום הסניפים */
export const chainPrice = (cfg, a, s, n) => Math.round(branchPrice(cfg, a, s) * n * (1 - cfg.businesses.chain.discount));

/** ההשפעה של רמה על המדדים (באחוזים, לתצוגה): {power, vmax, brake, grip, boost, capacity} */
export function partEffect(cfg, part, level) {
  const e = cfg.upgrades.parts[part].effect;
  const out = {};
  for (const [k, v] of Object.entries(e)) out[k] = Math.round(v * level * 1000) / 10;
  return out;
}

/** הדירוג של רכב לתצוגה (0–100) לפי spec והשדרוגים: מהירות, תאוצה, בלימה, אחיזה, ניטרו */
export function statBars(spec, up, cfg) {
  spec = spec || {};
  up = up || {};
  const vmax = num(spec.vmax, 50) * (1 + cfg.upgrades.parts.engine.effect.vmax * (up.engine || 0));
  const p2m = (num(spec.power, 0) > 0 && num(spec.mass, 0) > 0) ? spec.power / spec.mass : 0.09;
  const accel = p2m * (1 + cfg.upgrades.parts.engine.effect.power * (up.engine || 0));
  const brake = 1 + cfg.upgrades.parts.brakes.effect.brake * (up.brakes || 0);
  const grip = num(spec.mu, 1.1) * (1 + cfg.upgrades.parts.grip.effect.grip * (up.grip || 0));
  const nitro = up.nitro ? 0.55 + cfg.upgrades.parts.nitro.effect.boost * up.nitro : 0;
  const pct = (x, lo, hi) => Math.round(clamp01((x - lo) / (hi - lo)) * 100);
  return {
    speed: pct(vmax * 3.6, 120, 360),
    accel: pct(accel, 0.04, 0.4),
    brake: pct(brake, 0.8, 1.3),
    grip: pct(grip, 0.9, 1.6),
    nitro: pct(nitro, 0, 0.91),
    kmh: Math.round(vmax * 3.6),
  };
}

// ניסיון מהסיפור: כל משימה של פרק נותנת חלק שווה, כך שבסוף הפרק מגיעים לפחות לסכום הזה (הדרגות: 300 · 900 · 2,000 · 4,000).
// נספר מהמשימות שהסתיימו, ולכן גם שמירות ישנות מקבלות אותו, ומשחק חוזר לא נותן פעמיים. רק לדרגה הכללית, לא לבונוס של עבודה.
export const STORY_XP = [0, 300, 900, 1400, 2000, 3000, 4000, 4600, 5200];
const xpAt = (ch) => STORY_XP[Math.max(0, Math.min(STORY_XP.length - 1, +ch || 0))]; // פרק שאין לו ערך לא מוריד ניסיון (פרק 7 הוריד מ"אגדה" ל"מתחיל")
/** done: Set של מזהים · chapters: Map מזהה → פרק */
export function storyXp(done, chapters) {
  const n = {}, all = {};
  for (const [id, ch] of chapters) { all[ch] = (all[ch] || 0) + 1; if (done.has(id)) n[ch] = (n[ch] || 0) + 1; }
  let xp = 0;
  for (const ch of Object.keys(n)) xp += (xpAt(ch) - xpAt(ch - 1)) * (n[ch] / all[ch]);
  return Math.round(xp);
}
