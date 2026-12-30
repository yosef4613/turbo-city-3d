#!/usr/bin/env node
// כמה מרוויחים בחווה, לעומת עסקים ועבודות (data/economy/econ.json). שחקן חרוץ: תמיד עושה את הדבר הבא בכל 20 החלקות, ובוחר כל פעם
// את הגידול שמשתלם ביותר עכשיו. זמן לכל ביקור בחלקה: העבודה עצמה + הליכה ובחירה (WALK שניות). מכירה בכל SELL שניות (נסיעה לחנות: 25 שנ׳).
import fs from 'node:fs';
import { createRules } from '../../src/systems/farm/rules.js';
const J = (p) => JSON.parse(fs.readFileSync(new URL('../../data/' + p, import.meta.url), 'utf8')), cfg = J('farm/farm.json'), econ = J('economy/econ.json');
const WALK = 7, SELL = 300, MIN = 60;
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
function play(minutes, maxPlots) {
  const R = createRules(cfg); for (const s of R.plots.values()) { s.phase = 'raw'; s.crop = null; } // בלי היבול המוכן של ההתחלה
  const L = [...R.plots.values()].slice(0, maxPlots); let money = 0, t = 0, last = 0, seeds = 0;
  const spend = (d) => { t += d; R.tick(d); };
  const sell = () => { spend(25); for (const k of Object.keys(R.S.bag)) money += R.sellValue ? R.sell(k, true).sum : R.priceOf(k) * R.take(k, true); last = t; };
  while (t < minutes * 60) {
    if (t - last > SELL && Object.keys(R.S.bag).length) { sell(); continue; }
    const s = L.filter((q) => R.need(q)).sort((a, b) => (R.need(a) === 'harvest' ? -1 : 0) - (R.need(b) === 'harvest' ? -1 : 0))[0];
    if (!s) { spend(2); continue; }
    const k = R.need(s); let crop = null;
    if (k === 'sow') { const v = (c) => ((R.sellValue ? R.sellValue(c.id, c.yield + (R.S.bag[c.id] || 0) + [...R.plots.values()].filter((q) => q.crop === c.id).length * c.yield) - R.sellValue(c.id, (R.S.bag[c.id] || 0) + [...R.plots.values()].filter((q) => q.crop === c.id).length * c.yield) : c.yield * c.price) - c.seed) / (maxPlots > 4 ? 60 : c.grow + 60); crop = R.cropsFor(s).sort((a, b) => v(b) - v(a))[0]; R.addSeeds(crop.id); money -= crop.seed; seeds += crop.seed; }
    R.begin(s, k, 'hand', crop && crop.id); spend(WALK + R.handSec(s, k)); R.coverTo(s, 1); R.finish(s);
  }
  sell(); return money / (t / MIN);
}
const biz = (await import('../../src/systems/economy/assets.js')).ASSETS.filter((b) => b.id !== 'farmshop'), top = Math.max(...biz.map((b) => b.income)), allBiz = biz.reduce((a, b) => a + b.income, 0);
const E = econ.jobs.list, D = 1500, jobMin = (j) => { const T = j.time.base + j.time.perMeter * D; return (j.rate * 0.7 * T) / 60 / ((T * 0.72 + 55) / 60); };
const jobs = Object.fromEntries(Object.entries(E).filter(([, j]) => j.rate && j.time && j.time.perMeter).map(([k, j]) => [k, Math.round(jobMin(j))]));
const one = play(60, 1), four = play(60, 4), full = play(60, 20), short = play(15, 20);
console.log(`עבודות (₪ לדקת עבודה, 1,500 מ׳): ${JSON.stringify(jobs)} · עסקים: הגדול ${top}, כולם יחד ${allBiz} לדקה`);
console.log(`חווה, ₪ לדקה נטו: חלקה אחת ${one.toFixed(0)} · ארבע ${four.toFixed(0)} · כל ה-20 ברצף שעה ${full.toFixed(0)} · רבע שעה ${short.toFixed(0)}`);
const low = Math.min(...['taxi', 'delivery', 'ambulance', 'tow', 'ground'].map((k) => jobs[k])); // עבודות של נסיעות ארוכות; הקריירות של גרסה 3 (שליח, מדריך, עירייה) בנויות מעצירות קצרות, והחישוב ל-1,500 מ׳ לא מתאים להן
ok('חלקה אחת משתלמת, ופחות מהעסק הגדול', one > 15 && one < top, one.toFixed(0) + ' מול ' + top);
ok('חווה שלמה בעבודה רצופה לא עוקפת את עבודת הנהיגה הכי פחות משתלמת', full < low, `${full.toFixed(0)} מול ${low}`);
process.exit(bad ? 1 : 0);
