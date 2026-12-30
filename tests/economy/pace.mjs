#!/usr/bin/env node
// קצב הנכסים: אחרי כמה דקות משחק קונים את הנכס הראשון, השלישי, החמישי והעשירי — לפי איך משחקים:
//   story — רק הסיפור, משימה אחרי משימה · jobs — הסיפור עד שנפתחות העבודות, ומשם רק עבודות · mix — הסיפור ועבודות ביניהן (כמו balance.mjs)
// ולכל אחד שני שחקנים: "רק נכסים" — כל שקל הולך לנכס הזול הבא (המהיר ביותר שאפשר) · "רגיל" — קודם שדרוגי הרכב והמוסך, ואז נכסים.
// אותן הנחות של balance.mjs (משך משימה, שכר עבודה, איסוף 75%). הנסיעה אל הנכס לא נספרת. ‎--json‎ — פלט לנתונים.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASSETS } from '../../src/systems/economy/assets.js';
import { quoteJob, priceOf, assetLock } from '../../src/systems/economy/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', p), 'utf8'));
const cfg = json('economy/econ.json'), side = json('story/side.json'), A = cfg.balance.assumptions, DUR = A.missionMinutes;
const missions = json('story/chapters.json').chapters.flatMap((ch) => {
  const f = json(ch.file.replace(/^data\//, '')), list = Array.isArray(f) ? f : f.missions;
  return ch.missions.map((id, i) => {
    const m = list.find((x) => x.id === id); let money = (m.reward && m.reward.money) || 0;
    for (const s of m.steps || []) for (const a of s.onDone || []) if (a.do === 'money') money += a.amount;
    const unlock = [...((m.reward && m.reward.unlock) || []), ...(m.done || []).filter((a) => a.do === 'unlock').map((a) => a.what)];
    return { id, ch: ch.num, money, unlock, dur: DUR[id] || 6, last: i === ch.missions.length - 1 };
  });
});
void side;
export function pace(mode, thrifty, assets = ASSETS.filter((a) => !a.needs), opens = 0) {
  const S = { t: 0, money: cfg.startMoney, ch: 1, xp: 0, inc: 0, open: new Set(), garage: false }, got = [], up = [];
  const wish = thrifty ? [] : cfg.upgrades.order.flatMap((p) => cfg.upgrades.parts[p].levels.map((l) => ({ price: l.price, ch: l.chapter || 1, need: l.unlock }))).sort((a, b) => a.price - b.price);
  const left = assets.map((a) => ({ id: a.id, price: priceOf(cfg, a), inc: a.income, a })).sort((a, b) => a.price - b.price);
  const lock = (a) => assetLock(cfg, a, { ready: S.garage, chapter: S.ch, xp: S.xp });
  const buy = () => { for (;;) {
    // שחקן רגיל: שדרוג פתוח קודם לנכס, לסירוגין (לא מחכה לשדרוג נעול)
    const w = wish.find((x) => x.ch <= S.ch && S.open.has(x.need)), b = S.t >= opens ? left.find((x) => !lock(x.a)) : null;
    const it = w && (!b || up.length <= got.length) ? w : b; if (!it || S.money - (thrifty ? 0 : cfg.reserve) < it.price) return;
    S.money -= it.price; if (it === w) { up.push(S.t); wish.splice(wish.indexOf(w), 1); } else { S.inc += it.inc; got.push([Math.round(S.t), it.id]); left.splice(left.indexOf(it), 1); }
  } };
  const minute = (job) => {
    S.money += S.inc * A.businessCollected; S.t++;
    if (job && [...S.open].some((u) => /^jobs:/.test(u))) {
      const q = quoteJob(cfg, 'taxi', { distance: A.jobDistance, smooth: 0.5, xp: S.xp }), d = quoteJob(cfg, 'delivery', { distance: A.jobDistance, timeLeft: (1 - A.jobTimeUsed) * q.timeLimit, xp: S.xp });
      const per = ((q.total + d.total) / 2 / (A.jobTimeUsed * q.timeLimit + A.jobOverheadSec)) * 60; S.money += per * (1 - A.repairsShare); S.xp += per * cfg.jobs.ranks.xpPerPay;
    }
    buy();
  };
  buy();
  for (const m of missions) {
    for (let i = 0; i < m.dur; i++) minute(false);
    S.money += m.money; m.unlock.forEach((u) => S.open.add(u)); if (m.id === 'm02') { S.open.add('garage'); S.garage = true; }
    if (m.last) S.ch = Math.min(6, m.ch + 1); buy();
    if (mode === 'jobs' && [...S.open].some((u) => /^jobs:/.test(u))) break;
    if (mode === 'mix') for (let i = 0; i < Math.round(m.dur * A.sideRatio[m.ch]); i++) minute(true);
  }
  const storyEnd = S.t;
  while (S.t < 1500 && left.length) minute(mode !== 'story');
  const at = (n) => (got[n - 1] ? got[n - 1][0] : null);
  return { mode, thrifty, storyEnd: Math.round(storyEnd), n: got.length, chapter: S.ch, first: at(1), third: at(3), fifth: at(5), tenth: at(10), twenty: at(20) };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rows = ['story', 'jobs', 'mix'].flatMap((m) => [true, false].map((t) => pace(m, t)));
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
  else for (const r of rows) console.log(`${{ story: 'רק סיפור', jobs: 'רק עבודות', mix: 'סיפור ועבודות' }[r.mode]} · ${r.thrifty ? 'רק נכסים' : 'רגיל'}: ראשון ${r.first} · שלישי ${r.third} · חמישי ${r.fifth} · עשירי ${r.tenth} · עשרים ${r.twenty} (דק׳; סה״כ ${r.n}, פרק ${r.chapter})`);
}
