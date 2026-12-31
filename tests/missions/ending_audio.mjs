// הסיום של m30 בזמן אמיתי ועם שמע: האם באמת נשמעים קולות, מוזיקה וכתוביות. מודדים עוצמה (dB) בערוצי המשחק, 10 פעמים בשנייה.
// הקיצור: מתחילים בידית. שימוש: node tests/missions/ending_audio.mjs --dist=<בנייה>
import { openGame } from './human/human.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const h = await openGame({ dist: opt('dist', process.env.TC3D_DIST || 'dist'), quiet: true, audio: true }); let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
await h.page.mouse.click(90, 50); await h.page.keyboard.press('KeyW');
await h.ev(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'); T.step(10); if (M.active()) M.abort(); M._doneForTest(Array.from({ length: 29 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'))); T.setTime(21.5); if (P.vehicle()) P.exit(true); P.teleport(209, 2050, -Math.PI / 2); M.start('m30', { force: true, from: 2 }); T.stepOnly(60); });
for (let k = 0; k < 30; k++) { const s = await h.status(); if (!s.a || /דולק|טורבו סיטי/.test(s.a.objective)) break; await h.act(s, s.a, k); }
await h.page.setViewportSize({ width: 1366, height: 768 }); // אורך הכתוביות תלוי בגובה המסך
const rows = []; let after = 0, last = '';
await h.ev(() => { window.__v = []; });
for (let t = 0; t < 2600 && after < 260; t++) {
  const w = Date.now();
  const q = await h.ev(() => { window.__H.step(6); const T = window.__TC3D, A = T.api('audio'), a = T.api('missions').active(), sp = window.__H.takeEvents().filter((e) => e.type === 'audio:voice-start').map((e) => e.p.lineId); return { l: (T.state().audio || {}).level || {}, cr: !!document.querySelector('.tc-credits.on'), on: !!(a && a.id === 'm30'), sp }; });
  if (q.sp.length) last = q.sp.at(-1); const ph = q.cr ? 'credits' : q.on ? 'finale' : 'radio'; if (ph === 'radio') after++;
  rows.push({ ph, line: last, ...q.l }); await new Promise((r) => setTimeout(r, Math.max(0, 100 - (Date.now() - w))));
}
const max = (R, k) => R.reduce((m, r) => Math.max(m, Number.isFinite(r[k]) ? r[k] : -120), -120), share = (R, k, d) => R.length ? Math.round(100 * R.filter((r) => r[k] > d).length / R.length) : 0;
for (const ph of ['finale', 'credits', 'radio']) { const R = rows.filter((r) => r.ph === ph); console.log(`   ${ph}: ${(R.length / 10).toFixed(0)} שנ' · כללי ${max(R, 'master').toFixed(0)} dB · מוזיקה ${max(R, 'music').toFixed(0)} (${share(R, 'music', -60)}% מהזמן) · קול ${max(R, 'voice').toFixed(0)} · אפקטים ${max(R, 'sfx').toFixed(0)}`); }
const lines = [...new Set(rows.map((r) => r.line).filter((l) => /^m30\./.test(l)))]; for (const l of lines) console.log(`   ${l}: קול ${max(rows.filter((r) => r.line === l), 'voice').toFixed(0)} dB`);
const F = rows.filter((r) => r.ph === 'finale'), C = rows.filter((r) => r.ph === 'credits'), D = rows.filter((r) => r.ph === 'radio');
{ const e = C.length - 1; let q = e; while (q > 0 && !(C[q].music > -60)) q--; console.log(`   המוזיקה נעצרת ${((e - q) / 10).toFixed(0)} שנ' לפני סוף הכתוביות`); ok('הכתוביות: מוזיקה עד הסוף', C.length > 100 && e - q < 40); }
ok('הסיום: שבע שורות, ולכולן קול נשמע', ['m30.15', 'm30.16', 'm30.17', 'm30.18', 'm30.19', 'm30.21'].every((l) => lines.includes(l) && max(rows.filter((r) => r.line === l), 'voice') > -50));
ok('הסיום: מוזיקה נשמעת', max(F, 'music') > -50);
ok('מרדכי ברדיו אחרי הכתוביות: קול נשמע', max(D, 'voice') > -50 || max(D, 'radio') > -50);
await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
