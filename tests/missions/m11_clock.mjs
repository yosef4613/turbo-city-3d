#!/usr/bin/env node
// m11, השעון לפי הדרך (timePer): מכל מקום שבו השחקן יכול להיות כשריבי מתקשרת, גם רכב איטי שנוסע לאט מגיע עם 45 שניות עודף לפחות,
// ומקרוב השעון קצר. נוסעים במקשים. שימוש: TC3D_DIST=<בנייה> node tests/missions/m11_clock.mjs [--only=garage_turbo,hills_lookout]
import { openGame } from './human/human.mjs';
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n} — ${i}`); };
const errs = [];
// כל נקודה בדף חדש: אחרי ההגעה המשימה כבר בתוך הארכיון
for (const [id, name] of [['garage_turbo', 'מהמוסך'], ['marina', 'מהמרינה'], ['hills_lookout', 'מהתצפית (שם נגמרת m10)']]) {
  if (only.length && !only.includes(id)) continue;
  const h = await openGame({ quiet: true, params: '&nosave&nomenu&blur=0&rq=low&tod=18' }), { ev } = h;
  // הרכב הפרטי הכי איטי עם ארבעה גלגלים, ובמהירות 47 קמ"ש לכל היותר
  const type = await ev(() => { const V = window.__TC3D.api('vehicles'); return ['hatch', 'sedan', 'minivan', 'oldpickup', 'suv', 'jeep', 'pickup'].filter((t) => V.spec(t)).sort((a, b) => V.spec(a).vmax - V.spec(b).vmax)[0]; });
  const a = await ev(([id, type]) => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), H = window.__H, w = T.api('world').poi(id); if (M.active()) M.abort(); if (T.api('city').inside && T.api('city').inside().inside && T.api('city').inside().inside()) T.api('city').inside().exit?.(); if (P.vehicle()) { P.exit(true); H.step(60); }
    const r = H.road({ x: w.x, z: w.z }, T.api('world').poi('archive')), q = r[0], n = r[Math.min(3, r.length - 1)], X = (c) => (Array.isArray(c) ? c : [c.x, c.z]); const v = V.spawn(type, { x: X(q)[0], z: X(q)[1], heading: Math.atan2(X(n)[0] - X(q)[0], -(X(n)[1] - X(q)[1])) }, { driver: 'none' });
    P.teleport(X(q)[0] + 3, X(q)[1], 0); H.step(20); P.enter(v, true); H.step(60); M.start('m11', { force: true, cut: true }); H.step(30); const b = M.brief('m11'), A = M.active(), mm = /(\d+):(\d\d)/.exec(A.objective || ''); return { left: mm ? +mm[1] * 60 + +mm[2] : null, p: P.position(), step: A.stepId, brief: b && b.timeSec, obj: A.objective, speed: V.spec(type).vmax }; }, [id, type]);
  let s = null; const t0 = await ev(() => window.__TC3D.state().tick);
  for (let i = 0; i < 24; i++) { s = await ev(() => { const T = window.__TC3D, H = window.__H, p = T.api('player').position(), q = T.api('world').poi('archive'); const r = H.drive(H.road({ x: p.x, z: p.z }, { x: q.x, z: q.z }), { speed: 13, stopShort: 3, max: 1800, until: 'none' }); window.__last = r; const A = T.api('missions').active(); return A ? { step: A.stepId, tick: T.state().tick } : { step: null }; }); if (process.argv.includes('--trace')) console.log('   ', JSON.stringify(await ev(() => { const r = window.__last, p = window.__TC3D.api('player').position(); return [Math.round(p.x), Math.round(p.z), r.why, r.s, r.total, r.hits, r.revs, r.ticks]; }))); if (s.step !== 'm11.s1') break; }
  const sec = Math.round(((s.tick || (await ev(() => window.__TC3D.state().tick))) - t0) / 60);
  ok(`${name}: מגיעים בזמן, עם 45 שנ׳ עודף לפחות`, s.step === 'm11.s2' && a.left - sec >= 45, `${type}, שעון ${a.left} שנ׳ (בכרטיס ${a.brief}), נסיעה ${sec} שנ׳, עודף ${Math.round(a.left - sec)} · ${a.obj}`);
  ok(`${name}: הזמן בכרטיס הוא הזמן שעל המסך`, Math.abs(a.brief - a.left) <= 2, `${a.brief} / ${a.left}`);
  errs.push(...h.errors); await h.page.context().browser().close();
}
ok('אין שגיאות', !errs.length, errs.slice(0, 2).join(' | ')); console.log(bad ? `נכשלו: ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
