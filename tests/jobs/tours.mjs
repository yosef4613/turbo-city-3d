#!/usr/bin/env node
// בדיקת הקריירה "סיורים" (careers/tours.js): הקבוצה עולה ויורדת, הסבר מול האתר, צילום בזווית, וחידות. שימוש: node tests/jobs/tours.mjs [--no-build] [--shots | --only-shots]
import { runCareer } from './careers_run.mjs';

const hooks = `{
  task(t, R, at) {
    if (t.id !== 'shoot') return false;
    const T = window.__TC3D, P = T.api('player');
    if (P.vehicle()) { P.exit(true); T.step(3); }
    if (t.k < 0) { const L = R.stops[R.idx].sb, h = Math.atan2(L.x - at.x, -(L.z - at.z)); P.teleport(at.x, at.z, h); if (P.view) P.view(h, 0.05); T.step(20); T.render(); T.step(12); if (t.s === 'ok') T.api('missions').trigger('interact'); else window.__bad = t.s; }
    T.step(12); return true;
  },
  choose(q, o, R) { // פעם אחת עונים לא נכון, ואז נכון
    const st = R.stops.find((s) => q.includes(s.riddle) || q.includes(s.q)), good = o.findIndex((x) => x === (q.includes(st.riddle) ? st.name : st.o[0]));
    if (!window.__one) { window.__one = 1; window.__fun0 = R.fun; return (good + 1) % o.length; }
    if (window.__one === 1) { window.__one = 2; window.__fun1 = R.fun; }
    return good;
  },
}`;
await runCareer({
  job: 'tours', hooks,
  modes: [{ name: 'סיור אתרים', cancel: 'talk' }, { name: 'סיור צילום', cancel: 'shoot' }, { name: 'סיור חידות', cancel: 'drive' }],
  async extra(page, ok) {
    const r = await page.evaluate(() => ({ a: window.__fun0, b: window.__fun1, bad: window.__bad || null }));
    ok('תשובה לא נכונה הורידה את ההנאה', r.b < r.a, JSON.stringify(r));
    const q = await page.evaluate(async () => {
      const T = window.__TC3D, J = window.__careers;
      J.start('tours', 'סיור אתרים'); await J.upto('drive');
      const R = window.__CAREER, N = T.api('npc'), in4 = R.group.map((id) => { const x = N.riding(id); return x && x.phase + ':' + x.seat; }), f0 = R.fun;
      for (let i = 0; i < 3; i++) { R.onEvent('vehicle:collision', { vid: R.vid('tour_van'), impulse: 9 }); T.step(90); }
      const o = { in4, f0, f1: Math.round(R.fun), dmg: Math.round(R.dmg) };
      T.api('missions').abort(); T.step(5); return o;
    });
    ok('ארבעה יושבים ברכב; מכות מורידות את ההנאה ומעלות את הניכוי', q.in4.filter((x) => /^in/.test(x || '')).length === 4 && q.f1 < q.f0 && q.dmg > 0, JSON.stringify(q));
  },
  shots: [
    { name: 'sights', run: async () => { const J = window.__careers; J.start('tours', 'סיור אתרים'); await J.upto('talk'); const a = await J.foot(); window.__TC3D.api('missions').trigger('interact'); J.st(150); return [window.__CAREER.stops[0].id, a]; } },
    { name: 'photo', run: async () => { const J = window.__careers, T = window.__TC3D; J.start('tours', 'סיור צילום'); await J.upto('shoot'); for (let i = 0; i < 8 && window.__CAREER.cur.k < 0; i++) J.act(window.__hooks); for (let i = 0; i < 40 && window.__CAREER.cur.k < 2.4; i++) J.st(6); T.render(); await new Promise((r) => setTimeout(r, 300)); return [window.__CAREER.stops[0].id, window.__CAREER.cur.s, window.__CAREER.cur.k]; } },
    { name: 'kids', run: async () => { const J = window.__careers, T = window.__TC3D; window.__one = 5; J.start('tours', 'סיור חידות'); await J.upto('look'); await J.foot(); T.api('missions').trigger('interact'); J.st(90); return window.__CAREER.stops[0].id; } },
    { name: 'van', run: async () => { const J = window.__careers, T = window.__TC3D; J.start('tours', 'סיור אתרים'); await J.upto('drive'); T.step(5); const R = window.__CAREER, v = T.api('vehicles').get(R.vid('tour_van')); J.see({ x: v.x, y: v.y, z: v.z, h: v.heading }, 3.6, 3.6, 1.7, 0.95, 50); return v; } },
  ],
});
