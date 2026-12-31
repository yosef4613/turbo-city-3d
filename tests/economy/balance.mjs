#!/usr/bin/env node
// סימולציית האיזון של הכלכלה: "שחקן טיפוסי" עובר את 30 המשימות + משימות צד, דקה אחרי דקה,
// ומחשב כמה דקות משחק עד כל שדרוג, עסק ורכב. ‎--write‎ — כותב את התוצאה לשדה balance ב-data/economy/econ.json.
// ההנחות (בתוך התוצאה, שדה assumptions): משך כל משימה, זמן הצד בין משימות, שכר העבודות לפי model.js, איסוף הקופות.
// ‎--full‎ — "כל המשחק": גם חמשת שלבי המוסך (data/garage/growth.json) ו-8 רמות הבית (חוץ ופנים, house8/levels.js), עד שהכול נקנה.
// ‎--chains‎ — שחקן שמשקיע כל שקל בסניפים, מוקדם ככל האפשר (רשתות, holdings.js): כמה הוא מכניס, ומתי נגמר לו מה לקנות.
// בודק את היעדים: שדרוג ראשון ≈ 10 דק׳, מכונית־על ראשונה בפרק 3, כל השדרוגים עד סוף הסיפור.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASSETS } from '../../src/systems/economy/assets.js';
import { quoteJob, rankOf, priceOf, chainPrice } from '../../src/systems/economy/model.js';
import { buildShopMap } from '../../src/systems/city/shops.js';
import { PRICES as HOME } from '../../src/systems/home/house8/levels.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ECON = path.join(ROOT, 'data/economy/econ.json');
const cfg = JSON.parse(fs.readFileSync(ECON, 'utf8'));
const chapters = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/chapters.json'), 'utf8')).chapters;
const side = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/side.json'), 'utf8'));

// --- ההנחות ---
// משך המשימות (דקות משחק, כולל נסיעה אל נקודת ההתחלה) — לפי סוג השלבים בכל משימה
const DUR = {
  m01: 6, m02: 3, m03: 4, m04: 5, m05: 4,
  m06: 5, m07: 5, m08: 8, m09: 4, m10: 4,
  m11: 5, m12: 8, m13: 6, m14: 6, m15: 5,
  m16: 6, m17: 8, m18: 7, m19: 5, m20: 8,
  m21: 6, m22: 8, m23: 9, m24: 8, m25: 5,
  m26: 7, m27: 7, m28: 8, m29: 6, m30: 10,
};
// זמן הצד אחרי כל משימה (חלק ממשך המשימה): בפרק 1 מעט (העבודות נפתחות במשימות 4–5), אחר כך יותר
const SIDE_RATIO = { 1: 0.35, 2: 0.6, 3: 0.65, 4: 0.65, 5: 0.6, 6: 0.55 };
const JOB_DIST = 1500;        // מרחק טיפוסי (מ')
const JOB_OVERHEAD = 55;      // שניות: נסיעה אל האיסוף, המתנה
const JOB_EFF = 0.72;         // חלק הזמן המרבי שהשחקן באמת צריך
const COLLECT_EFF = 0.75;     // כמה מהכנסת העסקים נאספת בפועל (ביקורים, תקרת הקופה)
const REPAIR_SHARE = 0.03;    // תיקונים — 3% מההכנסה
const SIDEPAY = process.argv.includes('--sidepay'); // השוואה: השכר של העבודות לפי side.json במקום jobQuote

// הכנסות צד שאינן עבודות (מירוצים, קפיצות, דפי יומן) — מתחלקות על זמן הצד בפרקים 2–6, 70% מהן
const extraSide = (side.races || []).reduce((a, r) => a + (r.reward || 0) * 0.8, 0)
  + (side.stunts || []).reduce((a, s) => a + (s.reward || 0), 0)
  + (side.journal ? side.journal.count * side.journal.reward.perPage + side.journal.reward.all : 0);

// רצף המשימות והתגמולים
const missions = [];
for (const ch of chapters) {
  // פרק 9 מחולק לכמה קבצים (files); משימה שעוד לא נכתבה — מדלגים
  const list = [ch.file, ...(ch.files || [])].filter((f) => fs.existsSync(path.join(ROOT, f))).flatMap((f) => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); return Array.isArray(j) ? j : j.missions; });
  for (const id of ch.missions) {
    const m = list.find((x) => x.id === id);
    if (!m) { if (ch.num === 9) continue; throw new Error('משימה חסרה: ' + id); }
    let money = (m.reward && m.reward.money) || 0;
    for (const s of m.steps || []) for (const a of s.onDone || []) if (a.do === 'money') money += a.amount;
    const unlock = [...((m.reward && m.reward.unlock) || []), ...(m.done || []).filter((a) => a.do === 'unlock').map((a) => a.what)];
    missions.push({ id, chapter: ch.num, money, unlock: [...new Set(unlock)], dur: DUR[id] || 6, last: id === ch.missions[ch.missions.length - 1] });
  }
}
const totalSideMin = missions.reduce((a, m) => a + (m.chapter >= 2 ? m.dur * SIDE_RATIO[m.chapter] : 0), 0);
const extraPerSideMin = (extraSide * 0.7) / totalSideMin;

// --- הקטלוג ---
const U = cfg.upgrades.parts;
const upgradeItems = [];
for (const part of cfg.upgrades.order) for (const L of U[part].levels) upgradeItems.push({ key: `${part}${L.level}`, kind: 'upgrade', part, level: L.level, price: L.price, unlock: L.unlock, chapter: L.chapter || 1, name: `${U[part].name} ${L.level} — ${L.name}` });
const bizItems = ASSETS.filter((a) => !a.needs).map((b) => ({ key: 'biz:' + b.id, kind: 'business', id: b.id, price: priceOf(cfg, b), chapter: b.chapter, unlock: 'garage', income: b.income, name: b.name }));
const carItems = cfg.vehicles.list.filter((v) => v.price > 0).map((v) => ({ key: 'car:' + v.id, kind: 'vehicle', id: v.id, price: v.price, chapter: v.chapter, unlock: 'garage', name: v.name }));
const FULL = process.argv.includes('--full');
const growth = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/garage/growth.json'), 'utf8')).stages;
const growthItems = !FULL ? [] : growth.filter((g) => g.id > 1).map((g) => ({ key: 'growth:' + g.id, kind: 'growth', g, price: g.price, chapter: 1, unlock: 'garage', name: `מוסך שלב ${g.id} — ${g.name}` }));
const homeItems = !FULL ? [] : ['ext', 'int'].flatMap((k) => HOME.map((price, i) => ({ key: `home:${k}${i + 1}`, kind: 'home', price, chapter: 1, unlock: 'garage', name: `בית ${k === 'ext' ? 'חוץ' : 'פנים'} ${i + 1}` })).slice(1));
// כלי הטיס של "טורבו אוויר" (data/air/air.json) — רק ב---full
const airItems = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/air/air.json'), 'utf8')).models.map((m) => ({ key: 'air:' + m.id, kind: 'vehicle', id: m.id, price: m.price, chapter: m.chapter, unlock: 'garage', name: m.title }));
const byKey = new Map([...airItems, ...upgradeItems, ...bizItems, ...carItems, ...growthItems, ...homeItems].map((x) => [x.key, x]));

// המסלול הטיפוסי — סדר הקניות של שחקן שמשקיע (שדרוגים ראשונים, עסקים קטנים, מכונית־על, השאר)
const PATH = [
  'engine1', 'biz:corner', 'brakes1', 'grip1', 'biz:icecream', 'biz:cafe', 'biz:antenna',
  'engine2', 'nitro1', 'biz:fishing', 'grip2', 'brakes2', 'car:wedge',
  'biz:table', 'biz:market', 'biz:books', 'biz:apt_w12b', 'biz:vine', 'engine3', 'biz:fuel', 'biz:off_hq5', 'nitro2', 'grip3', 'brakes3',
  'biz:hotel', 'nitro3', 'biz:co_taxi', 'car:comet', 'biz:co_bus', 'biz:mall',
];
// כל המשחק: רכב שני זול בהתחלה, המוסך כשהוא נפתח, ובית בין לבין; בסוף — הרמות היקרות של הבית
if (FULL) PATH.splice(0, PATH.length,
  'engine1', 'car:scooter', 'brakes1', 'biz:icecream', 'biz:cafe', 'grip1', 'biz:antenna', 'engine2', 'nitro1', 'biz:fishing', 'growth:2', 'grip2', 'brakes2',
  'home:ext2', 'car:sport', 'biz:table', 'biz:market', 'biz:books', 'growth:3', 'engine3', 'biz:fuel', 'home:int2', 'nitro2', 'biz:hotel', 'growth:4',
  'grip3', 'brakes3', 'car:wedge', 'biz:mall', 'nitro3', 'home:ext3', 'growth:5', 'home:int3', 'car:comet', 'home:ext4', 'home:int4', 'home:ext5', 'home:int5', 'home:ext6', 'home:int6', 'home:ext7', 'home:int7', 'home:ext8', 'home:int8');
const CHAINS = process.argv.includes('--chains');
// הסניפים: הדלתות של המותג בעיר (city/shops.js). בלי החנות שבקניון ובלי דלתות שנחסמו — הפרש של סניף או שניים
const left = new Map(), all = new Map();
if (CHAINS) {
  const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world', f), 'utf8')), W = J('world.json');
  for (const p of W.parts || []) W.buildings.push(...(J(p).data.buildings || [])); // העולם מחולק לקבצים
  const n = new Map(); for (const r of buildShopMap(W).values()) n.set(r.brand, (n.get(r.brand) || 0) + 1);
  for (const a of ASSETS) if (a.group === 'biz' && a.bid != null && a.id !== 'fuel' && n.get(a.brand) > 1) { all.set(a.id, n.get(a.brand)); left.set(a.id, n.get(a.brand)); }
}
const chainLog = [];
if (FULL) PATH.push(...ASSETS.map((a) => 'biz:' + a.id).filter((k) => !PATH.includes(k))); // וכל 50 הנכסים
if (FULL) for (const [k, before] of [['shachaf', 'home:ext4'], ['ruach', 'home:ext5'], ['dror', 'home:ext6'], ['ayit', 'home:ext7'], ['keter', 'home:ext8'], ['barak', null]]) { const i = before ? PATH.indexOf(before) : PATH.length; PATH.splice(i, 0, 'air:' + k); }

// --- הסימולציה ---
const S = { t: 0, money: cfg.startMoney, chapter: 1, unlocked: new Set(), up: { engine: 0, brakes: 0, grip: 0, nitro: 0 }, owned: new Set(), income: 0, xp: 0, stage: 1, jobsDone: 0, earned: { missions: 0, jobs: 0, side: 0, business: 0, garage: 0 }, spent: 0 };
const bought = {};
const gifted = new Set();
const afford = {};
const chapterStart = { 1: 0 };
const missionAt = {};
let pathIdx = 0;
const jobsOpen = () => ['jobs:taxi', 'jobs:delivery', 'jobs:tow', 'jobs:ambulance'].some((u) => S.unlocked.has(u));
const done = new Set();
const growOpen = (g) => (!g.after || done.has(g.after)) && rankOf(S.xp, cfg.jobs.ranks) >= g.rank && S.jobsDone >= g.jobs && S.stage === g.id - 1;
const isOpen = (it) => (it.kind !== 'growth' || growOpen(it.g)) && (it.unlock === 'garage' ? S.unlocked.has('garage') : S.unlocked.has(it.unlock)) && S.chapter >= (it.chapter || 1)
  && (it.kind !== 'upgrade' || S.up[it.part] === it.level - 1);

/** קונה כל סניף שיש עליו כסף: קודם רשת שלמה (הזולה ביותר ליחס), אחר כך סניף בודד עם ההחזר הקצר */
function buyChains() {
  const one = { lv: 1, w: null }, open = ASSETS.filter((a) => left.get(a.id) > 0 && S.chapter >= a.chapter && S.unlocked.has('garage'));
  for (;;) {
    let best = null;
    for (const a of open) {
      const n = left.get(a.id); if (!n) continue;
      for (const [k, price] of [[n, chainPrice(cfg, a, one, n)], [1, priceOf(cfg, a)]]) { const back = price / (a.income * k); if (S.money - cfg.reserve >= price && (!best || back < best.back)) best = { a, k, price, back }; }
    }
    if (!best) return;
    S.money -= best.price; S.spent += best.price; S.income += best.a.income * best.k; left.set(best.a.id, left.get(best.a.id) - best.k);
    if (!left.get(best.a.id)) chainLog.push([best.a.name, Math.round(S.t), S.chapter]);
  }
}
function tryBuy() {
  if (CHAINS) buyChains();
  for (;;) {
    while (pathIdx < PATH.length && bought[PATH[pathIdx]] != null) pathIdx++;
    const it = byKey.get(PATH[pathIdx]);
    if (!it || !isOpen(it) || S.money - cfg.reserve < it.price) break;
    S.money -= it.price; S.spent += it.price;
    bought[it.key] = Math.round(S.t);
    if (it.kind === 'upgrade') S.up[it.part] = it.level;
    if (it.kind === 'business') { S.owned.add(it.id); S.income += it.income; }
    if (it.kind === 'growth') S.stage = it.g.id; // הבנייה — שעה עד שלוש, זניח כאן
    pathIdx++;
  }
  for (const it of byKey.values()) if (afford[it.key] == null && (it.kind !== 'upgrade' ? true : true) && (it.unlock === 'garage' ? S.unlocked.has('garage') : S.unlocked.has(it.unlock)) && S.chapter >= it.chapter && S.money >= it.price) afford[it.key] = Math.round(S.t);
}

const snap = {}; // תחילת כל פרק: [דקה, סניפים, הכנסה לשעה, כסף]
function minute(kind) {
  // עסקים
  const biz = S.income * COLLECT_EFF;
  S.money += biz; S.earned.business += biz;
  const gs = growth[S.stage - 1];
  if (FULL) { S.money += gs.income; S.earned.garage += gs.income; }
  if (kind === 'side') {
    if (jobsOpen()) {
      const q = quoteJob(cfg, 'taxi', { distance: JOB_DIST, smooth: 0.5, xp: S.xp });
      const q2 = quoteJob(cfg, 'delivery', { distance: JOB_DIST, timeLeft: (1 - JOB_EFF) * q.timeLimit, xp: S.xp });
      let pay = (q.total + q2.total) / 2;
      if (SIDEPAY) { // השכר לפי הנוסחה של side.json (מה ש-missions עושה היום), ועוד בונוס הדרגה של economy
        const t = side.jobs.taxi.template.reward, d = side.jobs.delivery.template.reward;
        const p1 = (t.base + t.perMeter * JOB_DIST) * (1 + t.tipForSmooth * (1 - JOB_EFF)), p2 = (d.base + d.perMeter * JOB_DIST) * (1 + d.timeBonus * (1 - JOB_EFF));
        pay = ((p1 + p2) / 2) * (q.total / Math.max(1, q.pay));
      }
      const secs = JOB_EFF * q.timeLimit + JOB_OVERHEAD;
      const perMin = (pay / secs) * 60;
      S.jobsDone += 60 / secs;
      if (FULL) { S.money += perMin * gs.jobBonus; S.earned.garage += perMin * gs.jobBonus; }
      S.money += perMin * (1 - REPAIR_SHARE); S.earned.jobs += perMin; S.xp += perMin * cfg.jobs.ranks.xpPerPay;
    }
    if (S.chapter >= 2) { S.money += extraPerSideMin; S.earned.side += extraPerSideMin; }
  }
  S.t += 1;
  tryBuy();
}

for (const m of missions) {
  for (let i = 0; i < m.dur; i++) minute('mission');
  S.money += m.money; S.earned.missions += Math.max(0, m.money);
  if (m.money < 0) S.spent -= m.money; // הסירה (m19) — קנייה בתוך המשימה
  for (const u of m.unlock) S.unlocked.add(u);
  if (m.id === 'm02') { S.unlocked.add('garage'); }
  const gift = cfg.upgrades.gifts[m.id];
  if (gift) for (const p of cfg.upgrades.order) if (gift[p]) {
    S.up[p] = Math.min(3, S.up[p] + gift[p]);
    for (let l = 1; l <= S.up[p]; l++) if (bought[p + l] == null) { bought[p + l] = Math.round(S.t); gifted.add(p + l); }
  }
  missionAt[m.id] = Math.round(S.t); done.add(m.id);
  if (m.last && m.chapter < 6) { S.chapter = m.chapter + 1; chapterStart[S.chapter] = Math.round(S.t); if (CHAINS) snap[S.chapter] = [Math.round(S.t), [...all].reduce((a, [k, n]) => a + n - left.get(k), 0), Math.round(S.income), Math.round(S.money)]; }
  tryBuy();
  const sideMin = Math.round(m.dur * SIDE_RATIO[m.chapter]);
  for (let i = 0; i < sideMin; i++) minute('side');
}
const storyEnd = Math.round(S.t);
// אחרי הסיפור: ממשיכים לשחק (צד) עד שהכול נקנה, או 120 דקות
S.unlocked.add('lighthouse_on');
let extra = 0;
while (pathIdx < PATH.length && extra < (FULL ? 5000 : 120)) { minute('side'); extra++; }

const chapterOf = (t) => { let c = 1; for (const [k, v] of Object.entries(chapterStart)) if (t >= v) c = Math.max(c, +k); return c; };
const rows = [];
for (const it of [...upgradeItems, ...bizItems, ...carItems, ...growthItems, ...homeItems]) {
  const at = bought[it.key] != null ? bought[it.key] : afford[it.key];
  rows.push({ key: it.key, kind: it.kind, name: it.name, price: it.price, min: at != null ? at : null, chapter: at != null ? chapterOf(at) : null, path: bought[it.key] != null, ...(gifted.has(it.key) ? { gift: true } : {}) });
}
rows.sort((a, b) => (a.min == null) - (b.min == null) || a.min - b.min);

const firstUpgrade = Math.min(...upgradeItems.map((it) => bought[it.key] ?? Infinity));
const firstSuper = bought['car:wedge'];
const allUp = Math.max(...upgradeItems.map((it) => bought[it.key] ?? Infinity));
const goals = {
  firstUpgradeMin: firstUpgrade,
  firstUpgradeOk: firstUpgrade >= 7 && firstUpgrade <= 13,
  firstSupercarMin: firstSuper ?? null,
  firstSupercarChapter: firstSuper != null ? chapterOf(firstSuper) : null,
  firstSupercarOk: firstSuper != null && chapterOf(firstSuper) === 3,
  allUpgradesMin: Number.isFinite(allUp) ? allUp : null,
  allUpgradesOk: Number.isFinite(allUp) && allUp <= storyEnd,
};
const balance = {
  note: 'נוצר אוטומטית: node tests/economy/balance.mjs --write. min — דקות משחק מההתחלה עד הקנייה (במסלול הטיפוסי — path:true) או עד שיש מספיק כסף (path:false). chapter — הפרק באותו רגע.',
  assumptions: {
    missionMinutes: DUR, sideRatio: SIDE_RATIO, jobDistance: JOB_DIST, jobOverheadSec: JOB_OVERHEAD, jobTimeUsed: JOB_EFF,
    businessCollected: COLLECT_EFF, repairsShare: REPAIR_SHARE, reserve: cfg.reserve, gameHourRealSec: 60, extraSidePerMin: Math.round(extraPerSideMin),
  },
  story: { minutes: storyEnd, chapterStart, missionDone: missionAt },
  goals,
  totals: { earnedMissions: Math.round(S.earned.missions), earnedJobs: Math.round(S.earned.jobs), earnedSide: Math.round(S.earned.side), earnedBusiness: Math.round(S.earned.business), spent: Math.round(S.spent), moneyAtEnd: Math.round(S.money), jobRankAtStoryEnd: rankOf(S.xp, cfg.jobs.ranks) },
  path: PATH,
  table: rows,
};

console.log(`הסיפור: ${storyEnd} דק׳ · פרקים מתחילים ב:`, JSON.stringify(chapterStart));
console.log(`שדרוג ראשון: ${goals.firstUpgradeMin} דק׳ ${goals.firstUpgradeOk ? '✓' : '✗'} · מכונית־על ראשונה: ${goals.firstSupercarMin} דק׳ (פרק ${goals.firstSupercarChapter}) ${goals.firstSupercarOk ? '✓' : '✗'} · כל השדרוגים: ${goals.allUpgradesMin} דק׳ ${goals.allUpgradesOk ? '✓' : '✗'}`);
console.log('סה"כ:', JSON.stringify(balance.totals));
for (const r of rows) console.log(`${String(r.min ?? '—').padStart(4)} דק׳  פרק ${r.chapter ?? '—'}  ${r.gift ? '★' : r.path ? '●' : '○'}  ₪${String(r.price).padStart(6)}  ${r.name}`);

if (CHAINS) {
  const sum = (m) => [...m.values()].reduce((a, b) => a + b, 0);
  console.log(`\nרשתות: ${all.size} עסקים, ${sum(all)} סניפים. בסוף הסיפור (${storyEnd} דק׳) נשארו ${sum(left)} סניפים, ההכנסה ₪${Math.round(S.income)} לשעה`);
  for (const [n, t, c] of chainLog) console.log(`  ${String(t).padStart(4)} דק׳ · פרק ${c} · כל הרשת של ${n}`);
  for (const [c, r] of Object.entries(snap)) console.log(`  תחילת פרק ${c} (${r[0]} דק׳): ${r[1]} סניפים, ₪${r[2]} לשעה, ₪${r[3]} ביד`);
}
if (FULL) {
  const M = (k) => (bought[k] != null ? bought[k] : '—');
  console.log(`\nכל המשחק (${storyEnd} דק׳ סיפור): רכב שני ${M('car:scooter')} · עסק ראשון ${M('biz:icecream')} · מוסך 2/3/4/5: ${[2, 3, 4, 5].map((n) => M('growth:' + n)).join('/')} · בית חוץ 2–8: ${[2, 3, 4, 5, 6, 7, 8].map((n) => M('home:ext' + n)).join('/')} · פנים 8: ${M('home:int8')} · הכנסה בסוף לדקה: ${Math.round(S.income * COLLECT_EFF)} עסקים + ${growth[S.stage - 1].income} מוסך`);
  const T = Object.entries(bought).sort((a, b) => a[1] - b[1]); let gap = [0, '', '']; for (let i = 1; i < T.length; i++) if (T[i][1] - T[i - 1][1] > gap[0]) gap = [T[i][1] - T[i - 1][1], byKey.get(T[i - 1][0]).name, byKey.get(T[i][0]).name];
  console.log(`כל הנכסים נקנו: ${ASSETS.every((a) => a.needs || bought['biz:' + a.id] != null) ? Math.max(...ASSETS.filter((a) => !a.needs).map((a) => bought['biz:' + a.id])) + ' דק׳' : 'לא'}`);
  console.log(`ההמתנה הארוכה ביותר בין קניות: ${gap[0]} דק׳ (${gap[1]} ← ${gap[2]})`);
  process.exit(0);
}
if (process.argv.includes('--write') && !SIDEPAY) {
  cfg.balance = balance;
  fs.writeFileSync(ECON, JSON.stringify(cfg, null, 1) + '\n');
  console.log('נכתב ל-' + path.relative(ROOT, ECON));
}
const pass = goals.firstUpgradeOk && goals.firstSupercarOk && goals.allUpgradesOk;
if (process.argv.includes('--check') && !pass) process.exit(1);
