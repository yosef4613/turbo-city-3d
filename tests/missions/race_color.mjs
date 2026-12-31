// מכונית המירוץ שבנו ב-m27 כתומה — גם אחרי טעינה, גם ב-m30. ורכב תקוע: עוזבים את הגז ולוחצים R — הרכב חוזר לכביש, ולא מתחלפת תחנת רדיו.
// שימוש: node tests/missions/race_color.mjs --dist=<בנייה>
import { openGame } from './human/human.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const h = await openGame({ dist: opt('dist', process.env.TC3D_DIST || 'dist'), quiet: true, params: '&flow&persist' }); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const car = () => h.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), a = T.api('missions').active(), id = (a && a.needVid) || T.api('player').vehicle(), v = V.get(id), s = v && V.saveState(id); return { step: a && a.stepId, type: v && v.type, color: s && String(s.color) }; });
const start = (id, n) => h.ev(([id, n]) => { const T = window.__TC3D, M = T.api('missions'); T.step(20); if (M.active()) M.abort(); M._doneForTest(Array.from({ length: +id.slice(1) - 1 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'))); M.start(id, { force: true, cut: true, from: n }); T.stepOnly(120); }, [id, n]);
await start('m27', 6); const a = await car(); ok('השיעור — כתומה', /f2a33a/i.test(a.color), JSON.stringify(a));
await h.ev(() => window.__TC3D.save('auto')); await h.reopen(); await h.step(120); const b = await car(); ok('אחרי דף חדש — אותו צבע', b.color === a.color && !!b.type, JSON.stringify(b));
await h.ev(() => window.__TC3D.api('missions').abort());
await start('m30', 0); const c = await car(); ok('m30 — כתומה', /f2a33a/i.test(c.color), JSON.stringify(c));
await h.ev(() => window.__TC3D.save('auto')); await h.reopen(); await h.step(120); const d = await car(); ok('m30 אחרי דף חדש — כתומה', /f2a33a/i.test(d.color), JSON.stringify(d));
// הרכב תקוע: הנחיית R על המסך → עוזבים את הגז, ושנייה אחר כך לוחצים R
await h.ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); T.api('missions').abort(); if (P.vehicle()) P.exit(true); const w = (T.api('city').collidersNear(2000, 1700, 60) || []).filter((b) => b.maxX - b.minX > 12 && (b.h || 8) > 5 && !T.api('world').isWater((b.minX + b.maxX) / 2, b.maxZ + 6))[0], x = (w.minX + w.maxX) / 2; const v = V.spawn('sedan', { x, z: w.maxZ + 3.2, heading: 0 }, { driver: 'none' }); P.enter(v, true); T.stepOnly(30); window.__H.hold('up'); });
let on = false; for (let k = 0; k < 30 && !on; k++) { await h.step(15); on = await h.ev(() => !!document.querySelector('.tcr-hint.on')); }
const st = () => h.ev(() => { const T = window.__TC3D, A = T.api('audio'), p = T.api('player').position(); return { hint: !!document.querySelector('.tcr-hint.on'), station: JSON.stringify(A.radio ? (typeof A.radio === 'function' ? A.radio() : (A.radio.state && A.radio.state()) || null) : null).slice(0, 80), x: p.x, z: p.z }; });
await h.ev(() => window.__H.release('up')); await h.step(60); const q0 = await st(); ok('עזבו את הגז — ההנחיה עוד שם', on && q0.hint, JSON.stringify({ on, ...q0 }));
await h.tap('radio'); await h.step(60); const q1 = await st(); ok('R — הרכב חזר לכביש', Math.hypot(q1.x - q0.x, q1.z - q0.z) > 2 && !q1.hint, JSON.stringify(q1));
const ev = await h.ev(() => window.__TC3D.events(200).filter((e) => e.type === 'radio:station').length); ok('ולא התחלפה תחנה', ev <= 1, 'radio:station ×' + ev);
await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
