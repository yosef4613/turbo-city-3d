#!/usr/bin/env node
// שחקן אנושי לסיפורי הצד: במקשים בלבד — הולך, נוהג, לוחץ F, דג, ובוחר בתפריט. לפי מה שכתוב על המסך ומה שמסומן.
//   node tests/missions/human/sides.mjs --only=fish_morning [--dist=] [--shots=] [--pick=0]
// קיצורים (לא חלק ממה שנבדק): הסיפור נפתח בדגל, מתחילים 11 מ' מהדמות, ו---lic נותן רישיון דיג עמוק (25 תפיסות).
import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './human.mjs';
import { ROOT } from '../world_node.mjs';
const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const only = arg('only', 'fish_morning'), PICK = +arg('pick', 0), shots = arg('shots', null);
const dir = path.join(ROOT, 'data/story/side');
const story = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))).flatMap((j) => j.stories || [j]).find((s) => s.id === only);
const id = 'ss_' + story.id, mm = (t) => Math.floor(t / 60) + ':' + String(Math.round(t % 60)).padStart(2, '0');
const h = await openGame({ dist: arg('dist'), shots, quiet: true, params: '&flow' });
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), say = (t) => console.log(t);
const screen = () => h.ev(() => { const T = window.__TC3D, F = T.api('fishing'), M = T.api('missions'), q = document.querySelector('.actprompt.on'), sea = F.sea && F.sea(); return { prompt: q ? [...q.querySelectorAll('kbd')].map((k) => k.textContent).join('/') + ' ' + q.querySelector('.ap-t').textContent : '', hint: (document.querySelector('.objective .ohint') || {}).textContent || '', fish: F.state().phase, sea: sea ? sea.snapshot() : null, opts: [...document.querySelectorAll('.choice.on .opt, .choice.on button')].map((b) => b.textContent), guide: M.guide() }; });
const digit = async (n) => { await h.page.keyboard.down('Digit' + n); await h.step(8); await h.page.keyboard.up('Digit' + n); await h.step(10); };
// דג אחד מהחוף: F ליד העמדה, החזקה ועזיבה, F בנשיכה, וגלגול עם הפסקות
async function shoreFish() {
  const n0 = await h.ev(() => window.__TC3D.api('fishing').log().total);
  await h.ev(() => window.__TC3D.api('fishing').load().then(() => 1));
  await h.tap('action'); await h.step(40);
  const lic = await h.ev(() => [...document.querySelectorAll('.choice.on')].map((e) => e.textContent)[0] || ''); if (lic) { say(`      חלון: ${lic.slice(0, 90)}`); await digit(1); await h.step(30); }
  for (let t = 0; t < 60 * 240; ) {
    const q = await h.ev(() => { const F = window.__TC3D.api('fishing'); return { p: F.state().phase, n: F.log().total, bait: F.state().bait }; });
    if (q.n > n0 && q.p !== 'show') break;
    if (q.p === 'idle') return false;
    if (q.p === 'aim') { if (t > 9000) break; await h.hold('action', 45); await h.step(12); t += 57; continue; }
    if (q.p === 'bite') { await h.tap('action'); t += 6; continue; }
    if (q.p === 'fight') { await h.hold('action', 90); await h.step(20); t += 110; continue; }
    if (q.p === 'show') { await h.step(60); await h.tap('action'); t += 66; continue; }
    await h.step(10); t += 10;
  }
  await h.tap('use'); await h.step(60);
  return (await h.ev(() => window.__TC3D.api('fishing').log().total)) > n0;
}
async function seaFish(q) {
  const s = q.sea;
  if (!s) { await h.step(120); return; }
  if (s.asking) { say(`      הסקיפר: ${s.asking.join(' / ')}`); await digit(1); await h.step(60); return; }
  if (!s.at && s.rental) { await h.hold('up', 60); await h.step(20); return; }
  if (s.phase === 'bite') { await h.tap('action'); return; }
  if (s.phase === 'fight') { const side = s.side || 0; if (side > 0.4) await h.hold('left', 10); else if (side < -0.4) await h.hold('right', 10); if ((s.T ?? 0) < 0.72) await h.hold('action', 20); else await h.step(15); return; }
  if (s.at === 'berth' || s.at === 'spot' || s.at === 'ride') { if (s.at !== 'spot' || !s.phase || s.tackle || s.phase === 'show') await h.tap('action'); await h.step(60); return; }
  await h.step(60);
}
let ok = false, why = '';
const steps = [];
try {
  await h.ev(([after, flag, hour, lic]) => { const T = window.__TC3D, M = T.api('missions'); T.step(20); if (M.active()) M.abort(); M._doneForTest(after); if (flag) M.setFlag(flag, true); T.api('economy').add(3000, 'test'); if (hour) T.setTime(hour); if (lic) T.api('fishing').grantLicence('FISH-OFF'); T.step(120); }, [story.start.after || [], /^@g:/.test(story.start.if || '') ? story.start.if.slice(3) : null, story.start.hours ? story.start.hours[0] + 1.5 : 9, process.argv.includes('--lic')]);
  await h.ev(() => { const P = window.__TC3D.api('player'); if (P.vehicle()) P.exit(true); window.__TC3D.step(20); });
  const c = story.start.at; await h.ev(([x, z, a]) => { window.__TC3D.api('player').teleport(x + Math.sin(a) * 11, z - Math.cos(a) * 11, a + Math.PI); window.__TC3D.step(60); }, [c.x, c.z, c.h || 0]);
  say(`━━ ${story.name} (${only})`);
  await h.walkTo({ x: c.x + Math.sin(c.h || 0) * 1.6, z: c.z - Math.cos(c.h || 0) * 1.6 }, { near: 1.4, max: 60 * 60, until: 'none' });
  for (let k = 0; k < 20 && !(await h.status()).a; k++) await h.step(30);
  if (!(await h.status()).a) say(JSON.stringify(await h.ev(() => ({ p: window.__TC3D.api('player').position(), sides: window.__TC3D.api('missions')._sides(), comms: window.__TC3D.state().missions.comms, tod: window.__TC3D.api('core').time().tod }))).slice(0, 900));
  let s = await h.status(true); if (!s.a) throw new Error('הסיפור לא התחיל לבד ליד הדמות · ' + s.objective);
  const t0 = s.tick; let last = '', same = 0, tS = s.tick;
  for (let g = 0; g < 700; g++) {
    s = await h.status(true); const a = s.a;
    if (!a || a.id !== id) { ok = await h.ev((i) => window.__TC3D.api('missions').isDone(i), id); if (!ok) why = 'נעצר'; break; }
    const q = await screen(), key = a.stepId + '|' + (a.objective || '').replace(/[\d.]+/g, '#') + '|' + !!a.target;
    if (key !== last) { last = key; same = 0; tS = s.tick; say(`   ${mm((s.tick - t0) / 60)} ${a.stepId.split('.')[1]} "${a.objective}" → ${a.target ? `${a.target.label || '•'} ${Math.round(D(a.target, s.p))} מ'` : 'בלי יעד'}${q.prompt ? ` [${q.prompt}]` : ''}`); steps.push(key); await h.shot(only + '_' + steps.length); }
    else if (++same > 60) { why = `תקוע ב-"${a.objective}" [${q.prompt}] ${JSON.stringify(q.sea && { at: q.sea.at, ph: q.sea.phase, ask: q.sea.asking })}`; break; }
    if (q.hint && !steps.includes(q.hint)) { steps.push(q.hint); say(`        רמז: ${q.hint}`); }
    if (a.type === 'choice' && q.opts.length) { say(`        בחירה: ${q.opts.join(' / ')}`); await digit(PICK + 1); await h.step(60); continue; }
    if (a.intro || a.scene || a.locked || a.type === 'talk') { if (a.target && !a.scene) await h.walkTo(a.target, { near: 1.6, max: 1200 }); await h.step(60); continue; }
    if (a.type === 'fish_catch') {
      if (q.sea && (q.sea.at || q.sea.asking || (q.sea.rental && (!a.target || D(a.target, s.p) < 6)))) { await seaFish(q); continue; }
      if (a.target && D(a.target, s.p) > 3) { if (D(a.target, s.p) > 150) { if (!s.vid) await h.nearestCar(); await h.driveTo(a.target, { stopShort: 12 }); } if ((await h.status()).vid) await h.exitCar(); await h.walkTo(a.target, { near: 1.2, max: 3600, until: 'none' }); }
      { const w = await h.status(); if (w.a && w.a.target && D(w.a.target, w.p) > 12) { same += 4; continue; } } // עוד בדרך
      const z = await screen(); if (!z.prompt) { const w = await h.status(); say(`        בלי הנחיה למקש, ${D(a.target || w.p, w.p).toFixed(1)} מ' מהיעד, y ${w.p.y.toFixed(1)} · ${w.mode}`); if (++same > 6) { why = 'אין הנחיה בעמדה'; break; } await h.step(60); continue; }
      say(`        בעמדה: [${z.prompt}]`);
      if (/לשכור/.test(z.prompt)) { await h.tap('action'); await h.step(20); continue; }
      say(`        ${(await shoreFish()) ? 'נתפס דג' : 'לא נתפס'}`); continue;
    }
    // עוד על הסירה אחרי הדג: E → "חזרה למרינה" → F מדלג → הולכים אל המזח
    if (q.sea && q.sea.at) {
      const S = q.sea;
      if (S.asking) { const n = S.asking.findIndex((t) => /חזרה למרינה|לרדת מהסירה/.test(t)); say(`      הסקיפר: ${S.asking.join(' / ')} → ${n + 1}`); await digit(n + 1); await h.step(60); }
      else if (S.at === 'done') { await h.hold(same % 6 < 3 ? 'right' : 'left', 80); await h.step(20); }
      else { await h.tap(S.at === 'spot' || S.at === 'helm' ? 'use' : 'action'); await h.step(40); }
      continue;
    }
    await h.act(s, a, same);
  }
  await h.step(60); await h.shot(only + '_end');
  say(`━━ ${ok ? '✓ הושלם' : '✗ ' + (why || 'לא הושלם')} · ${mm(((await h.status()).tick - t0) / 60)}`);
} catch (e) { say('✗ ' + (e.message || e).toString().slice(0, 300)); }
for (const n of h.notes) say('  ! ' + n);
say('שגיאות: ' + (h.errors.slice(0, 4).join(' | ') || 'אין'));
await h.close(); process.exit(ok ? 0 : 1);
