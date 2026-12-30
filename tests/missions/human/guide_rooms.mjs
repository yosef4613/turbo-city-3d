#!/usr/bin/env node
// החץ של המשימה בתוך מבנים (עם הפנים האמיתיים, לא ‎?test=missions): לא שולח למעלית הלא נכונה, ולא אל דלת המשרד במקום החוצה.
//   node tests/missions/human/guide_rooms.mjs [--dist=<בנייה>]     (המקום בתוך המבנה — בקיצור; נבדק רק מה שהחץ אומר)
import { openGame } from './human.mjs';
const dist = (process.argv.find((a) => a.startsWith('--dist=')) || '').slice(7) || undefined, h = await openGame({ dist, quiet: true, params: '&nosave' });
let bad = 0; const ok = (n, c, i) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n} — ${i}`); };
async function go(id, from, room, x, z, si) {
  await h.ev(([id, from, room]) => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), RM = T.api('city').rooms(), d = RM.door(room, 'main'), at = () => { if (P.vehicle()) P.exit(true); window.__H.step(10); P.teleport(d.x + d.nx * 2, d.z + d.nz * 2, 0); window.__H.step(3); }; M._doneForTest(Array.from({ length: +id.slice(1) - 1 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'))); at(); M.start(id, { force: true, from }); window.__H.step(20); at(); RM.enter(room, { door: 'main' }); }, [id, from, room]);
  await h.enterWait(); await h.step(20); await h.ev(([x, z, si]) => window.__TC3D.api('city').rooms().walkTo(x, z, 0, si), [x, z, si]); await h.step(90);
  const r = await h.ev(() => { const M = window.__TC3D.api('missions'), a = M.active(), g = M.guide(); return [g && g.point && g.point.label, a && a.stepId, a && a.objective]; });
  await h.ev(() => { const M = window.__TC3D.api('missions'); window.__TC3D.api('city').rooms().exit(); M.abort(); window.__H.step(60); }); return r;
}
let r = await go('m10', 1, 'hospital', -20, -13.5, 1); ok('m10, קומה 1: החץ אל חדר 102', /102/.test(r[0] || ''), JSON.stringify(r));
r = await go('m09', 3, 'mega', 16.1, -15.8, 1); ok('m09, "צא אל הרכב": החץ אל המדרגות למטה', /למטה/.test(r[0] || ''), JSON.stringify(r));
r = await go('m09', 3, 'mega', 2.4, -4, 0); ok('m09, באולם: החץ אל היציאה', /היציאה/.test(r[0] || ''), JSON.stringify(r));
ok('אין שגיאות', !h.errors.length, h.errors.slice(0, 2).join(' | ') || '0');
await h.close(); process.exit(bad ? 1 : 0);
