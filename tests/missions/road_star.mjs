// נסיעה עם כוכב אחד (רמזור אדום): אירוע דרך שמחכה לא משתיק את השיחות שאחריו (קודם — 103 שנ' שתיקה ב-m12).
// שימוש: node tests/missions/road_star.mjs --dist=<בנייה>
import { openGame } from './human/human.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const h = await openGame({ dist: opt('dist', process.env.TC3D_DIST || 'dist'), quiet: true }); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const D = await h.ev(async () => { const r = await (await fetch('./data/story/road.json')).json(), m = (await (await fetch('./data/story/missions_ch3.json')).json()).missions.find((q) => q.id === 'm12'); return { beats: r.steps['m12.s3'].beats, k: m.steps.findIndex((q) => q.id === 'm12.s3') }; });
const texts = new Map(); D.beats.forEach((b, i) => (b.lines || []).forEach((l) => texts.set(l.text, { i, show: b.show || '' })));
await h.ev((k) => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), U = T.api('ui'); T.api('traffic').setDensity(0);
  window.__said = []; const f = U.subtitle; U.subtitle = (w, t, ...r) => { window.__said.push([T.state().tick, t]); return f.call(U, w, t, ...r); };
  const p0 = P.position(); if (!P.vehicle()) { const v = T.api('vehicles').spawn('sedan', { x: p0.x + 3, z: p0.z, heading: 0 }, { driver: 'none' }); window.__H.step(5); P.enter(v, true); window.__H.step(20); }
  M.start('m12', { force: true, from: k }); window.__H.step(60);
  const L = T.api('police'); window.__star = () => { if ((L.wanted() || 0) !== 1) { if (L.setWanted) L.setWanted(1); else if (L.setLevel) L.setLevel(1); } }; window.__star();
  // הכוכב מוחזק בכל תשובה של המשטרה — אחרת הוא כבה בין דגימות, והבדיקה לא בודקת כלום
  const w = L.wanted; L.wanted = (...r) => Math.max(1, w.apply(L, r) || 0);
}, D.k);
let max = 0; const t0 = (await h.status()).tick;
for (let i = 0; i < 24; i++) {
  await h.ev(() => window.__star()); const s = await h.status(); if (!s.a || s.a.stepId !== 'm12.s3' || !s.a.target) break;
  max = Math.max(max, await h.ev(() => window.__TC3D.api('police').wanted())); await h.driveTo(s.a.target, { max: 60 * 6, speed: 15 }); await h.real(0.4);
}
const said = await h.ev(() => window.__said), mine = said.filter(([, t]) => texts.has(t)).map(([k, t]) => ({ s: Math.round((k - t0) / 60), ...texts.get(t), t }));
console.log('   ', JSON.stringify(mine.map((q) => [q.s, q.i, q.show, q.t.slice(0, 30)])));
ok('נסענו עם כוכב אחד', max === 1 && await h.ev(() => window.__TC3D.api('police').wanted()) === 1, String(max));
const firstShow = D.beats.findIndex((b) => b.show || b.fork);
ok('אחרי האירוע שמחכה — השיחות ממשיכות', mine.some((q) => q.i > firstShow && !q.show), `האירוע הראשון: קטע ${firstShow}`);
ok('שורות של אירוע שלא קרה — לא נאמרו', !mine.some((q) => q.show), mine.filter((q) => q.show).map((q) => q.t).join(' | '));
await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
