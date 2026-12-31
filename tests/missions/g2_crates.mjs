#!/usr/bin/env node
// g2.s5, הארגזים בשער הנמל: במקשים (הליכה, F), מכל חניה סבירה — ישר, עקום, עם הזנב לארגז, צמוד לקיר ולגדר, מול דלת המחסן — וגם כשנכנסים
// בטעות למחסן עם הארגז ביד, ועם שמירה וטעינה לפני ההרמה ותוך כדי סחיבה. בכל פעם: מרימים, סוחבים, מעמיסים, והמשימה ממשיכה.
//   node tests/missions/g2_crates.mjs [<בנייה>]   (או TC3D_DIST)
import { openGame } from './human/human.mjs';
const h = await openGame({ dist: process.argv[2] || process.env.TC3D_DIST || 'dist', quiet: true, params: '&nosave&flow' });
let bad = 0; // flow — גם הרמזים (goals.js)
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
await h.ev(() => {
  const T = window.__TC3D, A = T.api('missions'), H = window.__H, P = T.api('player'), V = T.api('vehicles');
  for (let i = 1; i < 11; i++) { const k = 'm' + String(i).padStart(2, '0'); A.start(k, { force: true }); H.step(3); A.complete(); H.step(3); }
  T.api('growth').story(2, 1); H.step(30);
  const act = () => A.active() || {}, C = window.__C = {
    act, st: () => { const a = act(), p = P.position(); return { step: a.stepId, ph: a.phase, o: a.objective, t: a.target && [Math.round(a.target.x), Math.round(a.target.z)], p: [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10], room: H.inRoom ? !!H.inRoom() : null }; },
    begin(x, z, hd) {
      if (A.active()) A.abort(); H.step(20); if (P.vehicle()) { P.exit(); T.step(120); }
      if (C.vid && V.get(C.vid)) V.despawn(C.vid);
      A.start('g2', { force: true, from: 4 }); H.step(10); P.teleport(x + 8, z + 8, 0);
      C.vid = V.spawn('minivan', { x, z, heading: hd }, { driver: 'none' }); T.step(5); P.enter(C.vid, true); H.step(90); H.tap('exit', 4); T.step(20); if (P.vehicle()) P.exit(); H.step(150);
      return C.st();
    },
    // הולכים אל הסמן ולוחצים, כמו שחקן, עד שהשלב "load" נגמר
    async finish() {
      const log = [];
      for (let i = 0; i < 14; i++) {
        const a = act(); if (a.stepId !== 'g2.s5' || a.phase === 'talk') return { done: !!a.stepId && log.includes('F'), log, at: a.stepId };
        if (a.phase === 'go') { log.push('go'); H.step(60); if (a.target && act().phase === 'go' && !P.vehicle()) H.walk(a.target.x, a.target.z, { near: 2, max: 2400 }); continue; }
        if (P.vehicle()) { H.tap('exit', 4); H.step(150); continue; }
        if (a.target) { const w = H.walk(a.target.x, a.target.z, { near: 1.3, max: 2400 }); log.push(`${w.why} ${w.d}`); } else { H.tap('action', 4); H.step(40); log.push('F'); }
        await new Promise((r) => setTimeout(r, 5));
      }
      return { done: false, log, st: C.st() };
    },
    carry: () => { for (let i = 0; i < 6; i++) { const a = act(); if (/^סחוב|העמס/.test(a.objective || '')) return true; if (a.target) H.walk(a.target.x, a.target.z, { near: 1.3, max: 2400 }); else { H.tap('action', 4); H.step(40); } } return false; },
  };
});
// השיחות שהצטברו מהדילוג על m01–m10 נגמרות לפני שמתחילים
await h.ev(() => { const T = window.__TC3D, H = window.__H; for (let k = 0; k < 300 && (T.state().missions.comms || T.api('ui').isOpen()); k++) { for (let i = 0; i < 6; i++) { H.tap('action', 2); H.step(30); } if (k % 10 === 9) T.api('ui').closePhone(); } });
const run = async (name, x, z, hd, mid = null) => {
  const s = await h.ev(([x, z, hd]) => window.__C.begin(x, z, hd), [x, z, hd]); let m = null; if (mid) m = await mid();
  const r = await h.ev(() => window.__C.finish()); ok(name, r.done && (mid !== room || okRoom(m)), JSON.stringify(r.done ? { ...(m ? { mid: m } : null), log: r.log.slice(-8) } : { s, m, r }));
};
const CR = [1400, 2791.1], only = process.env.ONLY;
const L = [
  ['חניה רגילה בכביש', 1396.5, 2796.5, -1.57], ['עקום', 1395, 2794, 0.6], ['הזנב צמוד לארגז', 1400, 2795.2, Math.PI], ['החזית צמודה לארגז', 1400, 2795.2, 0], ['הרכב ליד הארגז, בצד', 1397.6, 2791, 0],
  ['הזנב מול דלת המחסן', 1403.9, 2791.5, Math.PI], ['הזנב צמוד לקיר המחסן', 1397.5, 2789, Math.PI], ['לאורך קיר המחסן', 1398.5, 2787.6, 1.57], ['רחוק, 20 מ\'', 1384, 2800, 1.57],
];
for (const q of L) if (!only || new RegExp(only).test(q[0])) await run(...q);
var room = () => h.ev(async () => { const C = window.__C, H = window.__H, T = window.__TC3D; const got = C.carry(); H.walk(1403.88, 2788.1, { near: 0.7, max: 1500, until: 'none', slow: true }); H.look(1403.8, 2780); H.hold('up'); T.step(110); H.release('up'); for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 120)); T.step(6); } const inside = !!H.inRoom(); let tries = 0;
  // יוצאים כמו שחקן: אל היציאה שהחץ בחדר מראה, וישר החוצה דרך הסף
  const goal = (H.roomState() || {}).goal;
  for (; tries < 6 && H.inRoom(); tries++) { const R = T.api('city').rooms(), e = R.exits().sort((a, b) => Math.hypot(a.x - R.pos().x, a.z - R.pos().z) - Math.hypot(b.x - R.pos().x, b.z - R.pos().z))[0], w = R.where(), q = R.pos(); H.roomTo(e.x + e.out[0] * 3 + w.x - q.x, e.z + e.out[1] * 3 + w.z - q.z, { near: 0.4, max: 600 }); for (let i = 0; i < 12 && R.state() !== 'out'; i++) { await new Promise((r) => setTimeout(r, 100)); T.step(6); } }
  return { got, inside, goal: goal && goal.label, tries, out: !H.inRoom(), ...C.st() }; });
var okRoom = (m) => m && m.got && m.inside && m.out && /הרכב/.test(m.o || '');
if (!only || /מחסן בטעות/.test(only)) await run('נכנסים למחסן בטעות עם הארגז ביד', 1396.5, 2796.5, -1.57, room);
const reload = async () => { await h.save(); await h.load(); await h.step(60); return h.ev(() => { const A = window.__TC3D.api('missions'), H = window.__H, off = !A.active(); if (off) A.start('g2', { force: true }); H.step(60); return { off, ...window.__C.st() }; }); }; // אחרי טעינה המשימה ממשיכה מהשלב השמור
if (!only || /שמירה/.test(only)) {
  await run('שמירה וטעינה לפני ההרמה', 1396.5, 2796.5, -1.57, reload);
  await run('שמירה וטעינה בזמן שסוחבים', 1396.5, 2796.5, -1.57, async () => { const c = await h.ev(() => window.__C.carry()); return { c, ...(await reload()) }; });
}
// עומד במקום ולא עושה כלום: רמז על המסך בתוך פחות מדקה, עם הכיוון והמרחק — לפני ההרמה, ועם הארגז ביד
if (!only || /רמז/.test(only)) for (const carry of [false, true]) {
  const r = await h.ev((carry) => { const C = window.__C, H = window.__H, T = window.__TC3D; C.begin(1396.5, 2796.5, -1.57); if (carry) C.carry(); /* מסך פתוח (שיחת טלפון) עוצר את שעון הרמזים — סוגרים אותו, כמו שחקן */ const open = T.api('ui').isOpen(); for (let k = 0; k < 40 && T.api('ui').isOpen(); k++) { T.api('ui').closePhone(); H.step(120); } T.api('player').teleport(1412, 2799, 0); H.step(10); let at = 0, text = ''; for (; at < 75 && !text; at++) { T.step(60); if (!T.state().missions.goals.n) continue; text = (document.querySelector('#hud, .tcui') ? [...document.querySelectorAll('*')].filter((e) => !e.children.length && /החץ הזהוב/.test(e.textContent)).map((e) => e.textContent)[0] : '') || ''; } return { at, text, open, still: T.api('ui').isOpen(), o: C.st().o, g: T.state().missions.goals }; }, carry);
  ok(`עומד במקום ${carry ? 'עם הארגז ביד' : 'לפני ההרמה'}: רמז בתוך דקה`, !!r.text && r.at <= 60 && /\d/.test(r.text), JSON.stringify(r));
}
ok('אין שגיאות', !h.errors || !h.errors.length, (h.errors || []).slice(0, 2).join(' | '));
await (h.close ? h.close() : null); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
