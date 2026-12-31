#!/usr/bin/env node
// שחקן חדש, מהתחלה ועד הסוף: כל הנסיעות במקשים, רצף אמיתי (flow), שמירה אמיתית בדפדפן ודף חדש באמצע כל משימה.
// node tests/missions/human/walkc.mjs --from=m21 --upto=m30 [--dist=] [--shots=dir] [--every=25 (צילום כל N שנ׳)] [--reload=2 (באיזה שינוי שלב)] [--mess=שם] [--after] [--quiet]
// קיצור יחיד: המשימות שלפני from מסומנות כגמורות. משם: שמירה, דף חדש, ומשחקים.
import { openGame } from './human.mjs';
import { MESS, buy, sleep } from './mess.mjs';
const ERR = { 'm21.s1': buy, 'm26.s1': sleep, 'm29.s1': buy }; // --errands: קנייה ושינה באמצע
const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d, has = (k) => process.argv.includes('--' + k);
const from = arg('from', 'm21'), upto = arg('upto', from), every = +arg('every', 0) * 60, reloadAt = arg('reload', '2').split(','), mess = arg('mess', ''), t0 = Date.now();
const h = await openGame({ dist: arg('dist'), shots: arg('shots', null), quiet: has('quiet'), params: '&flow&persist' }); h.push = process.argv.includes('--push');
const errs = [], bad = async (where) => { const e = await h.ev(() => Object.entries(window.__TC3D.errors()).flatMap(([k, v]) => (v || []).map((x) => k + ': ' + x.phase + ' ' + x.error))); for (const x of e) if (!errs.some((q) => q.x === x)) { errs.push({ where, x }); console.log('  ✗✗ שגיאת מערכת', where, x.slice(0, 400)); } };
const st = () => h.ev(() => { const T = window.__TC3D, m = T.state().missions; return { f: m.flow, line: T.state().ui.storyNext || '', id: m.active ? m.active.id : null, comms: !!m.comms }; });
const save = () => h.ev(() => window.__TC3D.save('auto'));
// ---- מדלגים עד from ----
{ const q = h.quiet; h.quiet = true;
  await h.ev((to) => { const T = window.__TC3D, M = T.api('missions'), H = window.__H;
    for (let k = 0; k < 60; k++) { let id = null; for (let w = 0; w < 60 && !id; w++) { const a = M.active(); id = a ? a.id : (T.state().missions.flow || {}).id || null; if (!id) H.step(60); }
      if (!id || id === to) return; if (!M.active()) M.start(id, { force: true, cut: true }); H.step(5); M.complete(); H.step(5); } }, from);
  const s0 = await st(); if (s0.id === from) { /* chain: כבר התחילה — זו נקודת הפתיחה */ }
  for (let k = 0; k < 120 && (await st()).comms; k++) await h.ev(() => { for (let i = 0; i < 6; i++) { window.__H.tap('action', 2); window.__H.step(20); } });
  await h.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), me = T.api('player').vehicle(), keep = []; for (const v of V.list().filter((v) => v.driver !== 'ai' && v.id !== me)) { if (keep.some((k) => Math.hypot(k.x - v.x, k.z - v.z) < 4)) V.despawn(v.id); else keep.push(v); } const E = T.api('police'); if (E.clear) E.clear('test'); window.__H.step(60); });
  await bad('דילוג'); await save(); await h.reopen(); await h.step(60 * 20); await h.pull(); h.timeline.length = 0; h.quiet = q; }
let lastShot = 0; const pull0 = h.pull; let busy = false;
h.pull = async () => { const r = await pull0(); if (every && !busy) { const t = await h.ev(() => window.__H.ticks()); if (t - lastShot > every || t < lastShot) { busy = true; lastShot = t; await h.shot('t_' + Math.round(t / 60)); busy = false; } } return r; };
const pose = () => h.ev(() => { const T = window.__TC3D, p = T.api('player').position(), a = T.api('missions').active(); return { x: p.x, z: p.z, veh: T.api('player').vehicle() ? T.api('vehicles').get(T.api('player').vehicle()).type : null, step: a && a.stepId, id: a && a.id, obj: a && a.objective, money: T.api('economy').money(), tod: T.api('core').time().tod }; });
const reload = async (why) => { const a = await pose(); await save(); await bad('לפני טעינה'); await h.reopen(); await h.step(120); const b = await pose(); await bad('אחרי טעינה ' + why);
  console.log(`   ⟳ דף חדש (${why}): ${a.step} "${a.obj}" → ${b.step || '—'} "${b.obj || ''}" · זז ${Math.round(Math.hypot(a.x - b.x, a.z - b.z))} מ' · ${a.veh} → ${b.veh} · ₪${a.money}→${b.money} · ${a.tod.toFixed(1)}→${b.tod.toFixed(1)}`); await h.shot('reload_' + why); };
h.reload = reload; h.bad = bad;
const out = [];
for (let i = 0; i < 20 && !out.some((q) => q.id === upto); i++) { // כולל משימות הבית והמוסך שבאמצע (h3), עד סוף upto
  const id = i ? 'next' : from; let guard = 0, last = '', T1 = 0, s = await st();
  while (!s.id && guard++ < 300) {
    const f = s.f || {}, key = [f.id, f.kind, f.phase, s.line].join('|'); if (key !== last) { last = key; console.log('   ⋯ ' + T1 + " שנ' " + key); await h.shot(`tr_${id}_${f.kind || ''}_${f.phase || ''}`); }
    if (f.phase === 'ring') { await h.tap('mission'); await h.step(30); T1++; }
    else if (f.kind === 'wait' || f.kind === 'event') { const av = (await h.status(true)).avail.find((a) => a.id === f.id), q = await h.status(); if (av && av.x != null && Math.hypot(av.x - q.p.x, av.z - q.p.z) > 12) { if (!q.vid && Math.hypot(av.x - q.p.x, av.z - q.p.z) > 90) await h.nearestCar(400); if ((await h.status()).vid) await h.driveTo(av, { stopShort: 7 }); else await h.walkTo(av, { near: 3, max: 3600 }); } else await h.step(60); T1++; }
    else { const q = await h.status(true); if (q.retry) await h.tap('mission'); await h.step(60); T1++; }
    s = await st();
  }
  if (!s.id || (!i && s.id !== from)) { { console.log('✗ במקום', id, 'הגיע', s.id); await h.shot('STUCK'); if (!s.id) break; } }
  let n = 0; const M = mess ? { ...MESS[mess] } : null;
  const r = await h.play(s.id, { running: true, maxFails: 4, onStep: async (hh, q, k) => { n++; await bad(k); const R = reloadAt.find((q) => q === String(n) || (q.length > 1 && k.includes(q))); if (R && !hh['r' + id + R]) { hh['r' + id + R] = 1; await reload(k); return true; } const did = has('errands') && ERR[k.split('|')[0]]; if (did && !hh['e' + k.split('|')[0]]) { hh['e' + k.split('|')[0]] = 1; await did(hh); await bad('סידורים'); return true; } if (M && M.step) return M.step(hh, q, k, n); return false; } });
  await bad('סוף ' + id); out.push(r); if (!r.ok) await h.shot('BAD_' + id);
}
if (has('after')) { const { after } = await import('./after.mjs'); await after(h, { reload, bad }); }
console.log('\n===== סיכום =====');
for (const r of out) console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, '0')} · שורות ${r.lines} · מכות ${r.hits} · כישלונות ${r.fails.join(',') || 0} · שקט ${r.dead.join('; ') || 'אין'} ${r.why || ''}`);
for (const x of h.notes) console.log('  ! ' + x);
console.log('שגיאות מערכת:', errs.map((e) => e.where + ' → ' + e.x.slice(0, 200)).join(' | ') || 'אין', '· קונסול:', [...new Set(h.errors)].slice(0, 6).join(' | ') || 'אין', '· זמן אמת', Math.round((Date.now() - t0) / 1000));
await h.close(); process.exit(0);
