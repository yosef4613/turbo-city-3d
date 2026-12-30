#!/usr/bin/env node
// שחקן אנושי לסיפורי הצד של מכונה 80: בעיר, בנסיעה ובטיסה (side.mjs של מכונה 79 — לסיפורים בתוך מבנים) (מקשים אמיתיים, בלי טלפורט אחרי ההתחלה): נוהג, הולך, נכנס למבנים, מחזיק F ומחליט.
//   node tests/missions/human/side_city.mjs --id=book --path=truth [--dist=] [--shots=dir] [--from=שלב] [--mark] [--quiet]
// --from: מתחילים משלב באמצע (לתיקונים). --mark: בסוף ניגשים אל הסימנים בעולם ומצלמים. הסצנות מצולמות פעם בכ-4 שניות.
import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './human.mjs';
import { ROOT } from '../world_node.mjs';
const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d, has = (k) => process.argv.includes('--' + k);
const id = 'ss_' + arg('id', 'book'), want = arg('path', '').split(',').filter(Boolean), t0 = Date.now();
const dir = path.join(ROOT, 'data/story/side');
const def = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => { const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); return j.stories || [j]; }).find((s) => s.id === arg('id', 'book'));
const hr = def.start.hours || [9, 18];
const h = await openGame({ dist: arg('dist'), shots: arg('shots', null), quiet: has('quiet'), params: `&nosave&tod=${arg('tod', hr[0] + Math.min(1.5, (hr[1] - hr[0]) / 3))}` });
const after = def.start.after || [];
const q = await h.ev(([id, after]) => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'); if (M.active()) M.abort(); if (P.vehicle()) P.exit(true); M._doneForTest(after); window.__H.step(30); const s = M._sideSpot(id); if (s) { P.teleport(s.x + Math.sin(s.h) * 26, s.z - Math.cos(s.h) * 26, s.h + Math.PI); const W = T.api('world'), n = W.nearestRoad && W.nearestRoad(s.x, s.z, 120); if (n) T.api('vehicles').spawn('sedan', { x: n.x, z: n.z, heading: n.heading || 0 }, { driver: 'none', color: 0x4a78a8 }); } return s; }, [id, after]);
console.log('ההתחלה:', JSON.stringify(q));
await h.step(120); await h.shot('hook');
if (arg('from')) await h.ev(([id, i]) => window.__TC3D.api('missions').start(id, { force: true, from: i }), [id, Math.max(0, def.steps.findIndex((s) => s.id === arg('from')))]);
else { for (let k = 0; k < 6 && !(await h.status()).a; k++) { await h.walkTo(q, { near: 2.2, max: 1500 }); await h.step(40); } }
let ci = 0, sn = 0;
const act0 = h.act, wait0 = h.waitChange;
// בזמן סצנה — צילום כל כמה שניות
h.waitChange = async (n) => { for (let k = 0; k < 60; k++) { const s0 = await h.status(); await wait0(Math.min(n, 60 * 4)); const s1 = await h.status(); if (h.shotsDir && sn < 70 && k % 2 === 0) await h.shot(`${id}_z${String(sn++).padStart(2, '0')}`); if (!s1.a || !s0.a || s1.a.stepId !== s0.a.stepId || s1.a.intro !== s0.a.intro || s1.a.objective !== s0.a.objective || (n -= 240) <= 0) return; } };
const room = () => h.ev(() => { const C = window.__TC3D.api('city'), R = C.rooms && C.rooms(); return R && R.building() ? { b: R.building(), p: R.pos(), acts: (R.R().api && R.actions()) || [] } : null; });
h.act = async (s, a, same) => {
  const tg = a.target, d = tg ? Math.hypot(tg.x - s.p.x, tg.z - s.p.z) : 0;
  if (a.intro) return act0(s, a, same);
  if (a.type === 'choice') { await h.step(60); await h.shot(id + '_choice'); const o = want[ci++]; await h.ev((o) => window.__TC3D.api('missions').trigger('choose', o), o); console.log('   » ' + o); await h.step(120); await h.ev(() => { const U = window.__TC3D.api('ui'); if (U.closeChoice) U.closeChoice(); }); return; }
  if (a.need === 'foot' || a.need) return act0(s, a, same);
  if (a.type === 'ss_room' || a.type === 'room') {
    const r = await room();
    if (!r) { // הולכים אל הדלת ועוברים את הסף
      if (s.vid) { if (d > 40) { await h.driveTo(tg, { stopShort: 14 }); return; } await h.exitCar(); return; }
      if (d > 200 && await h.nearestCar()) return;
      const dr = await h.ev((b) => window.__TC3D.api('city').rooms().door(b), def.steps.find((x) => id + '.' + x.id === a.stepId).room);
      const o = dr.out || [Math.sin(dr.heading), -Math.cos(dr.heading)];
      await h.walkTo({ x: dr.x + o[0] * 3, z: dr.z + o[1] * 3 }, { near: 0.8, max: 2400 });
      await h.ev(([x, z]) => window.__H.look(x, z), [dr.x - o[0] * 6, dr.z - o[1] * 6]); await h.hold('up', 120); await h.page.waitForTimeout(1500); await h.step(60); return;
    }
    if (/^צא החוצה/.test(a.objective || '')) { // יוצאים בהליכה
      await h.ev(() => { const R = window.__TC3D.api('city').rooms(), e = (R.exits() || [])[0]; if (e) { const o = e.out || [0, 1]; R.walkTo(e.x - o[0] * 2.2, e.z - o[1] * 2.2, Math.atan2(o[0], -o[1]), e.si); } });
      await h.step(20); await h.hold('up', 160); await h.page.waitForTimeout(900); await h.step(60); return;
    }
    if (want[ci] && await h.ev(() => { const q = window.__TC3D.api('missions')._room(); return !!(q && q.ask); })) { await h.shot(id + '_choice'); const o = want[ci]; if (await h.ev((o) => window.__TC3D.api('missions').trigger('choose', o), o)) { ci++; console.log('   » ' + o); } await h.step(120); return; }
    await h.shot(id + '_room');
    const S = def.steps.find((x) => id + '.' + x.id === a.stepId);
    const spot = await h.ev((sid) => { const R = window.__TC3D.api('city').rooms(), L = (R.actions() || []).filter((x) => String(x.id).startsWith(sid + '.') || x.first); const w = L[0]; if (!w) return null; R.walkTo(w.x, w.z + 0.5, 0, w.si); return { id: w.id, text: typeof w.text === 'string' ? w.text : '' }; }, a.stepId);
    await h.step(200); await h.tap('action'); await h.step(150); await h.shot(id + '_roomact'); await h.step(120);
    if (!spot) await wait0(300); void S; return;
  }
  if (a.type === 'ss_bus' && s.vid && tg) { const r = await h.ev((o) => window.__H.tail(o), { gap: 26, max: 60 * 14 }); await h.pull(); if (same % 2 === 0) await h.shot(id + '_bus' + (sn++)); if (r.why === 'novehicle') await h.step(60); return; }
  if (/עלה לאוטובוס/.test(a.objective || '')) { if (s.vid) { await h.exitCar(); return; } await h.walkTo(tg, { near: 5.5, max: 1200 }); await h.tap('action'); await h.step(260); return; }
  if (a.type === 'ss_escort' && s.vid) { const gap = +(/(\d+) מ׳/.exec(a.objective || '') || [])[1] || 0; if ((gap > 55 && /מאחוריך/.test(a.objective)) || d < 14) { await h.step(90); return; } await h.driveTo(tg, { speed: 11, stopShort: 5, max: 60 * 6 }); if (same % 3 === 0) await h.shot(id + '_esc' + (sn++)); return; }
  if ((a.type === 'ss_paint' || a.type === 'ss_hold' || a.type === 'ss_page') && tg) {
    if (/^החזק F/.test(a.objective || '')) { await h.shot(id + '_' + a.stepId.split('.')[1]); await h.hold('action', 200); await h.shot(id + '_' + a.stepId.split('.')[1] + '_mid'); await h.hold('action', 60 * 8); await h.shot(id + '_' + a.stepId.split('.')[1] + '_end'); await wait0(60 * 40); return; }
    if (s.vid && d < 40) { await h.exitCar(); return; }
    if (!s.vid && d < 60) { await h.walkTo(tg, { near: 1.2, max: 2400 }); await h.step(20); return; }
  }
  { const S = def.steps.find((x) => id + '.' + x.id === a.stepId); if (S && S.type === 'drive_to' && S.onFoot && tg && !a.intro) { if (s.vid) await h.exitCar(); else await h.walkTo(tg, { near: 1.2, max: 2400 }); await h.step(30); return; } }
  if (a.type === 'ss_fly' && tg) { // טיסה במקשים: W/S, A/D, Shift עולה, רווח יורד
    if (!s.vid) { if (d > 4) await h.walkTo(tg, { near: 2.6, max: 2400 }); await h.tap('action'); await h.step(90); return; }
    const f = await h.ev(([x, z, sid]) => {
      const T = window.__TC3D, A = T.api('vehicles').air, M = T.api('missions'), id = A.current(), KEY = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', climb: 'ShiftLeft', sink: 'Space' }, held = new Set();
      if (!id) return null; const send = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { code: KEY[k], bubbles: true }));
      const set = (ks) => { for (const k of [...held]) if (!ks.includes(k)) { send('keyup', k); held.delete(k); } for (const k of ks) if (!held.has(k)) { send('keydown', k); held.add(k); } };
      let q = A.state(id), D = 0;
      for (let t = 0; t < 12; t += 0.25) {
        const m = M.active(); if (!m || m.stepId !== sid) break;
        D = Math.hypot(x - q.x, z - q.z); let a = Math.atan2(x - q.x, -(z - q.z)) - q.heading; a = Math.atan2(Math.sin(a), Math.cos(a));
        const k = [], want = Math.min(130, Math.max(0, D - 3) * 0.7), over = D < 7;
        if (!over && q.agl > 12) { if (a > 0.08) k.push('right'); else if (a < -0.08) k.push('left'); if (Math.abs(a) < 0.5 && q.kmh < want) k.push('up'); else if (q.kmh > want + 8) k.push('down'); }
        const alt = D > 90 ? 55 : 28; if (over && q.kmh < 8) k.push('sink'); else if (q.agl < alt - 6) k.push('climb'); else if (q.agl > alt + 12) k.push('sink');
        set(k); window.__H.step(15); q = A.state(id);
      }
      set([]); window.__H.step(2); return { d: Math.round(D), agl: Math.round(q.agl), kmh: Math.round(q.kmh), ground: q.ground, dmg: q.damage };
    }, [tg.x, tg.z, a.stepId]);
    await h.pull(); console.log('      טיסה → ' + JSON.stringify(f)); if (same % 2 === 0) await h.shot(id + '_fly' + (sn++)); return;
  }
  if (a.type === 'ss_train') { await wait0(60 * 10); await h.shot(id + '_train' + (sn++)); return; }
  if (a.type === 'ss_people' && s.vid && tg && d < 14) { await h.step(90); if (same % 2 === 0) await h.shot(id + '_ppl' + (sn++)); return; }
  return act0(s, a, same);
};
const s0 = await h.status();
const r = s0.a ? await h.play(id, { running: true, maxFails: 2, patience: 45 }) : { ok: false, why: 'לא התחיל', fails: [], dead: [], secs: 0, lines: 0 };
if (has('mark') && r.ok) {
  await h.step(300);
  for (const w of (await h.ev(() => window.__TC3D.api('missions')._sides())).world.filter((x) => x.story === id && x.want)) {
    const p = await h.ev((k) => window.__TC3D.api('missions')._sideMark(k), w.key); if (!p) continue;
    await h.ev(([x, z, H]) => { const P = window.__TC3D.api('player'); if (P.vehicle()) P.exit(true); P.teleport(x + Math.sin(H) * 6, z - Math.cos(H) * 6, H + Math.PI); }, [p.x, p.z, p.h || 0]);
    await h.step(200); await h.shot('mark_' + w.key.replace(/\W/g, '_'));
  }
}
const sys = await h.ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; '))).catch(() => []);
console.log(`\n${r.ok ? '✓' : '✗'} ${id}[${want}] ${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, '0')} · שורות ${r.lines} · כישלונות ${(r.fails || []).join(',') || 'אין'} · מתים ${(r.dead || []).join(' ; ') || 'אין'} ${r.why || ''}`);
for (const x of h.notes) console.log('  ! ' + x);
console.log('מערכת:', sys.join(' | ') || 'אין', '· קונסול:', h.errors.slice(0, 4).join(' | ') || 'אין', '· זמן אמת', Math.round((Date.now() - t0) / 1000), 'שנ׳');
await h.close(); process.exit(r.ok ? 0 : 1);
