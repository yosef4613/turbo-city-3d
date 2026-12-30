#!/usr/bin/env node
// m02.s4b: השלט הישן — עולים בסולם (F), A/D משפשפים, והאותיות מתגלות. וגם: מי שלא נוגע במקשים ממשיך לבד.
// שימוש: node tests/missions/m02_wipe.mjs <dist> [--shots=תיקייה]
import path from 'node:path';
import { open } from './probe_lib.mjs';
const OUT = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8), h = await open(process.argv[2] || process.env.TC3D_DIST || 'dist', '&q=low', { width: OUT ? 960 : 192, height: OUT ? 540 : 108 });
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n} ${i}`); };
const st = () => h.ev(() => { const a = window.__TC3D.api('missions').active(); return a ? { s: a.stepId, ph: a.phase, o: a.objective, t: a.target } : null; });
const shot = async (n) => { if (OUT) { await h.ev(() => { window.__TC3D.stepOnly(1); window.__TC3D.render(); }); await h.page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 82 }); } };
const begin = () => h.ev(() => { const T = window.__TC3D, M = T.api('missions'); T.settings.set('quality', 'low'); if (M.active()) M.abort(); T.setTime(11); const q = T.api('world').poi('garage_turbo'); if (T.api('player').vehicle()) T.api('player').exit(true); T.api('player').teleport(q.x + 4, q.z - 6, 0); T.stepOnly(10); const i = 4; M.start('m02', { force: true, from: i }); T.stepOnly(60); });
await begin(); let s = await st(); ok('השלב מתחיל', s && s.s === 'm02.s4b', JSON.stringify(s)); await shot('m02_ladder');
await h.ev((t) => { const T = window.__TC3D; T.api('player').teleport(t.x, t.z, 0); T.stepOnly(20); }, s.t); s = await st(); ok('ליד הסולם: F', /^F —/.test(s.o), s.o);
await h.ev(() => { const T = window.__TC3D; T.input.tap('action'); T.stepOnly(30); }); s = await st(); ok('עלה', s.ph === 'rub', s.o); await shot('m02_rub0');
await h.ev(() => { window.__TC3D.stepOnly(120); }); s = await st(); ok('בלי מקשים השלט לא מתנקה לבד מיד', s.ph === 'rub');
const t = await h.ev(async () => { const T = window.__TC3D; let k = 0; for (; k < 60; k++) { const a = T.api('missions').active(); if (!a || a.phase !== 'rub') break; T.input.release(k % 2 ? 'left' : 'right'); T.input.hold(k % 2 ? 'right' : 'left'); T.stepOnly(18); if (k === 5) break; } return k; }); await shot('m02_rub1');
const t2 = await h.ev(() => { const T = window.__TC3D; let k = 6; for (; k < 80; k++) { const a = T.api('missions').active(); if (!a || a.phase !== 'rub') break; T.input.release(k % 2 ? 'left' : 'right'); T.input.hold(k % 2 ? 'right' : 'left'); T.stepOnly(18); } T.input.clear(); return k; }); void t; s = await st(); ok('נוקה במקשים', s && s.ph !== 'rub', `${(t2 * 0.3).toFixed(1)} שנ'`); await h.ev(() => window.__TC3D.stepOnly(50)); await shot('m02_done');
await h.ev(() => window.__TC3D.stepOnly(120)); s = await st(); ok('ממשיך אל יוני', s && s.s === 'm02.s5', JSON.stringify(s && s.s)); ok('השליטה חזרה', await h.ev(() => { const T = window.__TC3D; T.api('missions').advance(); T.stepOnly(60); const a = T.api('player').position(); T.input.hold('down'); T.stepOnly(90); T.input.clear(); const b = T.api('player').position(); return Math.hypot(a.x - b.x, a.z - b.z) > 0.8; }));
await begin(); s = await st(); await h.ev((q) => { const T = window.__TC3D; T.api('player').teleport(q.x, q.z, 0); T.stepOnly(20); T.input.tap('action'); T.stepOnly(60 * 22); }, s.t); s = await st(); ok('בלי מקשים בכלל: נגמר לבד', s && s.s !== 'm02.s4b', JSON.stringify(s && s.s));
ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 2).join(' | ')); await h.close(); process.exit(bad ? 1 : 0);
