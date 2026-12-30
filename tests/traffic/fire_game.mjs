#!/usr/bin/env node
// שריפה בתוך המשחק (דפדפן): הסימן במפה, שלוש הידיעות ב"חדשות טורבו", המשפט של מרדכי, הכבאים והצינור מצוירים, עזרה לכבאים ותשלום,
// שמירה וטעינה באמצע הכיבוי ובדרך, לא בזמן משימה, ולא לפני שעברו 20 דקות. 12 השריפות ב-6 אזורים — fire.mjs (node).
//   node tests/traffic/fire_game.mjs --part=1|2 [--no-build] · TC3D_DIST
import { launch, open } from '../ui/lib/menus_kit.mjs';
const part = +((process.argv.find((a) => a.startsWith('--part=')) || '').split('=')[1] || 0);
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L, { size: { width: 480, height: 270 } });
  await G.ev(() => {
    const T = window.__TC3D, P = T.api('player'); T.api('traffic').setDensity(0.6); if (P.mode() === 'drive') P.exit(); T.stepOnly(140); P.teleport(1335, 1832, 0); T.stepOnly(60);
    window.F = () => T.api('traffic').fire(); window.S = () => F().state();
    window.until = async (p, max) => { for (let i = 0; i < max * 6; i++) { T.stepOnly(10); const s = S(); if (!s || p.includes(s.phase)) return s ? s.phase : 'gone'; if (i % 20 === 0) await new Promise((r) => setTimeout(r, 0)); } return 'timeout:' + S().phase; };
    window.near = () => { const s = S(); P.teleport(s.hyd.x + s.halt.tx * 1.4, s.hyd.z + s.halt.tz * 1.4, 0); T.stepOnly(4); };
  });
  const until = (p, max = 120) => G.ev(([p, m]) => window.until(p, m), [p, max]), S = () => G.ev(() => S()), news = () => G.ev(() => window.__TC3D.api('ui').news().rows().filter((r) => r.k === 'fire').map((r) => r.h + ' / ' + r.s)), mark = () => G.ev(() => window.__TC3D.api('ui').markers().some((m) => m.id === 'fire'));
  if (part !== 2) {
    ok('השריפה התחילה', await G.ev(() => F().start(1335, 1832, 40, 260))); await G.ev(() => window.__TC3D.stepOnly(30));
    ok('סימן במפה וידיעה ראשונה עם הרחוב', (await mark()) && /פרצה שריפה/.test((await news())[0] || ''), (await news())[0]);
    ok('מרדכי אומר משפט ברדיו', await G.ev(() => window.__TC3D.events(300).some((e) => e.type === 'radio:ticker' && /מרדכי: .*(שריפה|עשן)/.test((e.payload || e.data || e).text || JSON.stringify(e)))));
    await G.ev(() => { window.near(); window.__TC3D.step(2); window.__TC3D.render(); });
    ok('הכבאית הגיעה', (await until(['deploy', 'fight'])) !== 'gone', JSON.stringify((await S()).t)); ok('הכבאים מכבים', (await until(['fight'], 40)) === 'fight'); await G.ev(() => window.near());
    const d = await G.ev(() => { window.__TC3D.step(2); window.__TC3D.render(); const r = window.__TC3D.api('render').scene(); return { n: S().draw, crew: S().crew, watch: S().watch, kit: r.getObjectByName('fire-kit').visible }; });
    ok('רואים אש, מים, צינור, ארבעה כבאים וצופים', d.n > 40 && d.crew === 4 && d.watch >= 2 && d.kit, JSON.stringify(d));
    ok('הידיעה השנייה: הכבאים בפעולה', /הכבאים בפעולה/.test((await news())[0]), (await news())[0]);
    // עזרה במקש אמיתי
    await G.ev(() => window.__TC3D.stepOnly(20)); const m0 = await G.ev(() => window.__TC3D.api('economy').money()), pr = await G.prompt(); await G.key('KeyF', 20);
    ok('F ליד הברז: מחברים ופותחים', /ברז/.test(pr || '') && (await S()).helped, pr);
    ok('האש כבתה', (await until(['steam'], 90)) === 'steam'); await G.ev(() => window.__TC3D.stepOnly(30)); const m1 = await G.ev(() => window.__TC3D.api('economy').money());
    ok('תשלום קטן ותודה', m1 - m0 === 300, m1 - m0); const N = await news(); ok('הידיעה השלישית: כובתה, הסיבה, ומי עזר', /כובתה/.test(N[0]) && /הסיבה:/.test(N[0]) && /עזר/.test(N[0]) && N.length === 3, N[0]);
    ok('הסימן ירד מהמפה', !(await mark())); ok('הכבאית נוסעת', (await until(['cold'], 60)) === 'cold'); const c = await S(); ok('הכבאים עלו לכבאית', c.crew === 0, JSON.stringify(c.phase));
    await G.ev(() => { window.__TC3D.api('player').teleport(2900, 2400, 0); }); await until(['none'], 6); ok('כשמתרחקים הכול נוקה', !(await S()) && (await G.ev(() => F().stat().held === 0 && !F().zone.on)));
  }
  if (part !== 1) {
    await G.ev(() => { window.__TC3D.api('player').teleport(1335, 1832, 0); window.__TC3D.stepOnly(60); F().start(1335, 1832, 40, 260); });
    await G.ev(() => { window.__TC3D.stepOnly(300); window.__TC3D.save('fire_a'); }); const a = await S(); await G.ev(() => { window.__TC3D.stepOnly(200); window.__TC3D.load('fire_a'); window.__TC3D.stepOnly(60); }); const b = await S();
    ok('שמירה כשהכבאית בדרך: אותה שריפה, והכבאית שוב בדרך', b && b.id === a.id && b.phase === 'drive' && b.truck, JSON.stringify(b && [b.id, b.phase]));
    ok('מגיעה ומתחילה לכבות', (await until(['fight'], 130)) === 'fight'); await G.ev(() => window.__TC3D.stepOnly(600)); const h = await S(); await G.ev(() => { window.__TC3D.save('fire_b'); window.__TC3D.load('fire_b'); window.__TC3D.stepOnly(60); }); const q = await S();
    ok('שמירה באמצע הכיבוי: אותו חום, והכבאית כבר במקום', q && q.id === h.id && q.phase !== 'drive' && Math.abs(q.heat.reduce((x, y) => x + y, 0) - h.heat.reduce((x, y) => x + y, 0)) < 0.35, JSON.stringify([h.heat, q && q.heat, q && q.phase]));
    const cars = await G.ev(() => window.__TC3D.api('vehicles').list().filter((v) => v.type === 'firetruck').length); ok('כבאית אחת בלבד אחרי הטעינה', cars === 1, cars);
    ok('והיא נגמרת כרגיל', (await until(['cold'], 150)) === 'cold');
    await G.ev(() => { F().clear(); F().setNext(0); const M = window.__TC3D.api('missions'); M.start('m01', { force: true }); window.__TC3D.stepOnly(900); }); ok('בזמן משימה לא פורצת שריפה', !(await S()));
    await G.ev(() => { const M = window.__TC3D.api('missions'); F().setNext(600); (M.abort || M.cancel)(true); window.__TC3D.stepOnly(120); F().setNext(0); }); /* 600 — שלא תפרוץ כבר בשתי השניות האלה, לפני שמודדים */ const began = await G.ev(async () => { for (let i = 0; i < 200 && !S(); i++) window.__TC3D.stepOnly(20); return { on: !!S(), next: F().nextIn(), a: !!window.__TC3D.api('missions').active() }; });
    ok('בלי משימה היא פורצת לבד, והבאה רק אחרי 20 דקות', began.on && began.next >= 1190, JSON.stringify(began));
  }
  ok('אין שגיאות', !G.errors.length, G.errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 400)); }
await L.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);
