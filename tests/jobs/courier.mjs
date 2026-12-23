#!/usr/bin/env node
// בדיקת הקריירה "שליחויות" (careers/courier.js): סבב מעטפות (השם על התיבה), שלוש חתימות (שאלה, פקיד שיצא, החתימה נכתבת), ושליחות דחופה.
// שימוש: node tests/jobs/courier.mjs [--no-build] [--shots | --only-shots]
import { runCareer } from './careers_run.mjs';

const hooks = `{
  task(t, R, at) {
    if (t.id !== 'post') return false;
    const T = window.__TC3D, P = T.api('player');
    if (P.vehicle()) { P.exit(true); T.step(3); }
    const bk = R.lastBank;
    if (t.busy || !bk) { T.step(12); return true; }
    let i = bk.names.indexOf((/משפחת (.+)$/.exec(t.go()) || [])[1]);
    if (window.__wrong) i = (i + 1) % 4; // לבדיקת הטעות
    const w = bk.at(i);
    P.teleport(w.x + Math.sin(at.h) * 0.8, w.z - Math.cos(at.h) * 0.8, at.h + Math.PI); T.step(4);
    T.api('missions').trigger('interact'); T.step(12);
    return true;
  },
  choose(q, o, R) { const d = R._doc; return Math.max(0, o.findIndex((x) => [d.who, d.date, d.fee].includes(x))); },
}`;
await runCareer({
  job: 'courier', hooks,
  modes: [{ name: 'סבב מעטפות', cancel: 12 }, { name: 'שלוש חתימות', cancel: 7 }, { name: 'שליחות דחופה', cancel: 5 }],
  async extra(page, ok) {
    const r = await page.evaluate(async () => {
      const T = window.__TC3D, J = window.__careers, M = T.api('missions');
      J.start('courier', 'סבב מעטפות'); await J.upto('post');
      window.__wrong = 1;
      const e0 = window.__CAREER.errs;
      for (let i = 0; i < 6; i++) { J.act(window.__hooks); J.st(40); }
      const one = window.__CAREER ? window.__CAREER.errs : 3;
      for (let i = 0; i < 40 && M.active(); i++) { J.act(window.__hooks); J.st(30); }
      window.__wrong = 0;
      T.api('ui').closeChoice(); T.step(5);
      const o = { e0, one, over: !M.active(), left: J.left() };
      return o;
    });
    ok('מעטפה בתיבה הלא נכונה: טעות, ושלוש טעויות — נכשל ומנוקה', r.e0 === 0 && r.one >= 1 && r.over && !r.left.objs.length, JSON.stringify(r));
  },
  shots: [
    { name: 'boxes', run: async () => { const J = window.__careers; J.start('courier', 'סבב מעטפות'); await J.upto('post'); const a = await J.foot(0.05); J.st(10); window.__TC3D.api('missions').trigger('interact'); J.st(34); J.see(a, 1.5, 2.3, 1.75, 1.15, 48); return a; } },
    { name: 'sign', run: async () => { const J = window.__careers; J.start('courier', 'שלוש חתימות'); await J.upto('sign'); const a = await J.foot(); window.__TC3D.api('missions').trigger('interact'); J.st(150); const d = window.__CAREER.root.children.find((c) => c.name === 'crr-clip').position; J.see({ x: d.x, y: d.y, z: d.z, h: a.h }, 1.5, 1.7, 1.25, 0.05, 50); return a; } },
    { name: 'rush', run: async () => { const J = window.__careers; J.start('courier', 'שליחות דחופה'); await J.upto('give'); const c = window.__TC3D.api('npc').get('crr-cust'); const a = { x: c.x, z: c.z, y: c.y, h: c.heading }; const P = window.__TC3D.api('player'); if (P.vehicle()) { P.exit(true); } J.st(4); P.teleport(a.x + Math.sin(a.h) * 1.15, a.z - Math.cos(a.h) * 1.15, a.h + Math.PI); J.st(30); J.see(a, 1.3, 3.1, 1.6, 1.0, 50); return a; } },
  ],
});
