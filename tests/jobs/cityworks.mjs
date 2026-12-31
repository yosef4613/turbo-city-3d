#!/usr/bin/env node
// בדיקת הקריירה "שירותי העירייה" (careers/cityworks.js): נורה בפנס אמיתי, פינוי פחים, בור בכביש ושטיפת קיר. שימוש: node tests/jobs/cityworks.mjs [--no-build] [--shots | --only-shots]
import { runCareer } from './careers_run.mjs';

const hooks = `{
  task(t, R, at) {
    const T = window.__TC3D, P = T.api('player'), I = T.input;
    if (t.id === 'rise' || t.id === 'lower') { const k = t.id === 'rise' ? 'up' : 'down'; I.hold(k); T.step(60); I.release(k); T.render(); window.__puppet = Math.max(window.__puppet || 0, (P.puppetPos() || {}).y || 0); return true; }
    if (t.id === 'spray' && at) { P.teleport(at.x, at.z, at.h + Math.PI); T.step(2); T.api('missions').trigger('interact'); T.step(26); return true; }
    return false;
  },
}`;
await runCareer({
  job: 'cityworks', hooks,
  modes: [{ name: 'פנסים כבויים', cancel: 'swap' }, { name: 'פינוי פחים', cancel: 'back' }, { name: 'בור בכביש', cancel: 'pack' }, { name: 'ניקוי קיר', cancel: 'spray' }],
  async extra(page, ok) {
    const r = await page.evaluate(async () => {
      const T = window.__TC3D, J = window.__careers, C = T.api('city'), M = T.api('missions');
      const on = C.lampOn; const log = []; // רושמים מה קרה לפנסים
      C.lampOn = (id, v) => { log.push([id, v]); return on(id, v); };
      J.start('cityworks', 'פנסים כבויים'); const off = log.filter((x) => !x[1]).map((x) => x[0]);
      await J.upto('collect'); const lit = log.filter((x) => x[1]).map((x) => x[0]);
      M.abort(); T.step(5); const end = log.filter((x) => x[1]).map((x) => x[0]);
      C.lampOn = on;
      return { off, lit, end, puppet: window.__puppet, ground: T.api('player').position().y };
    });
    ok('שני פנסים אמיתיים כבו, הראשון נדלק בתיקון, ובביטול כולם דולקים', r.off.length === 2 && r.lit.length === 1 && r.off.every((x) => r.end.includes(x)), JSON.stringify(r));
    // F לחוץ עוד לפני שמגיעים אל הקיר או אל הבור: העבודה מתחילה (engine.js lateHold)
    for (const [mode, id] of [['ניקוי קיר', 'spray'], ['בור בכביש', 'pour']]) {
      const q = await page.evaluate(async ([mode, id]) => {
        const T = window.__TC3D, J = window.__careers, M = T.api('missions'), P = T.api('player'); T.setTime(11); J.start('cityworks', mode); await J.upto(id); const a = await J.foot(), at = { x: a.x, z: a.z };
        T.input.clear(); P.teleport(at.x + 14, at.z, 0); T.step(20); T.input.hold('action'); T.step(20); P.teleport(at.x, at.z, a.h || 0); T.step(40); const c = window.__CAREER.cur, r = { on: !!(c.on || (c.h && c.h.holding)), obj: (M.active() || {}).objective };
        T.input.release('action'); T.step(5); M.abort(); T.step(5); return r;
      }, [mode, id]);
      ok(`${mode}: מי שכבר מחזיק F — העבודה מתחילה`, q.on, JSON.stringify(q));
    }
    ok('יוסף עלה בסל', r.puppet > r.ground + 2, `${r.puppet}`);
  },
  shots: [
    { name: 'lamp', run: async () => { const J = window.__careers, T = window.__TC3D; J.start('cityworks', 'פנסים כבויים'); await J.upto('swap'); for (let i = 0; i < 10; i++) { await new Promise((r) => setTimeout(r, 120)); J.st(2); } T.api('missions').trigger('interact'); J.st(170); return window.__CAREER.cur.id; } },
    { name: 'bins', run: async () => { const J = window.__careers, T = window.__TC3D; T.setTime(11); J.start('cityworks', 'פינוי פחים'); await J.upto('hook'); await J.foot(); T.api('missions').trigger('interact'); for (let i = 0; i < 60 && window.__CAREER.cur.k < 2.0; i++) J.st(3); return window.__CAREER.cur.id; } },
    { name: 'hole_before', run: async () => { const J = window.__careers, T = window.__TC3D; T.setTime(11); J.start('cityworks', 'בור בכביש'); T.step(90); T.setTime(11); await J.upto('pour'); T.setTime(11); const a = await J.foot(); J.see({ ...a }, -3.2, 3.6, 2.3, 0.4, 50); return a; } },
    { name: 'hole_after', run: async () => { const J = window.__careers, T = window.__TC3D; T.setTime(11); J.start('cityworks', 'בור בכביש'); T.step(90); T.setTime(11); await J.upto('plateback'); T.setTime(11); const h = window.__CAREER.root.children.find((o) => o.isMesh && o.renderOrder === 3).position; J.see({ x: h.x, y: h.y, z: h.z, h: 0 }, -3.2, 3.6, 2.3, 0.4, 50); return h; } },
    { name: 'wash', run: async () => { const J = window.__careers, T = window.__TC3D, P = T.api('player'); T.setTime(11); J.start('cityworks', 'ניקוי קיר'); await J.upto('spray'); const a = await J.foot(); for (let i = 0; i < 9; i++) { J.act(window.__hooks); } T.api('missions').trigger('interact'); J.st(8); J.see({ ...a, y: P.position().y }, 3.4, 3.2, 1.9, 1.2, 52); T.api('missions').trigger('interact'); J.st(6); return a; } },
  ],
});
