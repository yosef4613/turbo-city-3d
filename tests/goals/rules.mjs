#!/usr/bin/env node
// החישוב הטהור של ההישגים (systems/goals/rules.js) והנתונים (data/goals/goals.json) — בלי דפדפן.   node tests/goals/rules.mjs
import fs from 'node:fs';
import * as R from '../../src/systems/goals/rules.js';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const D = JSON.parse(fs.readFileSync(new URL('../../data/goals/goals.json', import.meta.url))), G = D.goals;
ok('לפחות 30 הישגים', G.length >= 30, G.length); ok('מזהים ושמות בלי כפילות', new Set(G.map((g) => g.id)).size === G.length && new Set(G.map((g) => g.name)).size === G.length);
ok('לכל הישג: שם, איך הורווח, תחום, נתון, כמות, דרגה וציור', G.every((g) => g.name && g.desc && g.stat && g.n > 0 && [1, 2, 3].includes(g.tier) && g.art && g.art.kind && D.areas.some((a) => a[0] === g.area)));
ok('הישג גלוי אומר מה עושים, ויש גם הפתעות', G.every((g) => g.hidden || g.todo) && G.filter((g) => g.hidden).length >= 5, G.filter((g) => g.hidden).length);
ok('כל התחומים מיוצגים', D.areas.every((a) => G.some((g) => g.area === a[0])));
const have = (o) => (k) => o[k] || 0, S = R.fresh(), full = Object.fromEntries(G.map((g) => [g.stat, 1e9]));
ok('שחקן חדש: כלום', !R.unlock(S, G, have({}), 1).length); let w = R.unlock(S, G, have({ jobs: 5, driveM: 1200 }), 3);
ok('נפתחים בדיוק מה שהושלם', w.map((g) => g.id).sort().join() === 'job-first,job-five,road-1k', w.map((g) => g.id).join()); ok('פעם אחת בלבד', !R.unlock(S, G, have({ jobs: 5, driveM: 1200 }), 4).length && S.got['job-five'] === 3);
const near = R.nearest(G.map((g) => R.row(S, g, have({ jobs: 24, driveM: 9000, cars: 2 }), () => true)), 4); ok('הכי קרוב: מה שכמעט גמור ראשון, ובלי הפתעות', near[0].id === 'job-ten' && near[1].id === 'road-10k' && near.every((g) => !g.hidden && !g.on), near.map((g) => g.id).join());
ok('לא מציעים מה שעוד נעול בסיפור', R.nearest(G.map((g) => R.row(R.fresh(), g, have({}), () => false)), 60).every((g) => !g.after));
ok('נמכר רכב: ההישג נשאר, ומוצג מלא', (() => { const T = R.fresh(), d = G.find((g) => g.id === 'garage-3'); R.unlock(T, [d], have({ cars: 3 }), 2); const r = R.row(T, d, have({ cars: 1 }), () => true); return r.on && r.k === 1; })());
ok('הכול ניתן להשלמה', R.unlock(R.fresh(), G, have(full), 1).length === G.length);
// שמירה
R.restore(null); const s2 = R.restore(JSON.parse(JSON.stringify({ ...S, seen: { places: ['a', 'a', 5] }, sp: { tow: [2, 9] }, arm: { job: 'tow', rank: 3 }, n: { x: 'no', driveM: 7 } })));
ok('שמירה פגומה חלקית נטענת נקייה', s2.got['job-five'] === 3 && s2.seen.places.join() === 'a' && s2.sp.tow.join() === '2' && s2.arm.rank === 3 && s2.n.driveM === 7 && !('x' in s2.n));
// משימה מיוחדת ותג זהב
const C = R.fresh(); ok('בדרגה 1 אין משימה מיוחדת, בדרגה 3 — קודם של דרגה 2', R.openSpecial(C, 'tow', 1) === null && R.openSpecial(C, 'tow', 3) === 2);
C.arm = { job: 'tow', rank: 2 }; ok('עבודה אחרת לא סוגרת אותה; פגיעה משאירה אותה פתוחה', R.specialDone(C, 'taxi', 100, true) === null && R.specialDone(C, 'tow', 100, false).ok === false && C.arm);
const d = R.specialDone(C, 'tow', 340, true); ok('נקייה: פי 2 בשכר', d.ok && d.bonus === 340 && !C.arm && R.openSpecial(C, 'tow', 3) === 3);
for (const r of [3, 4, 5]) { C.arm = { job: 'tow', rank: r }; R.specialDone(C, 'tow', 100, true); } ok('אחרי דרגה 5 — תג זהב', R.isGold(C, 'tow') && R.golds(C).join() === 'tow' && R.openSpecial(C, 'tow', 5) === null);
ok('אחוז כולל', R.percent([{ have: 5, n: 10 }, { have: 30, n: 10 }]) === 75 && R.percent([]) === 0);
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);
