#!/usr/bin/env node
// משימת סיפור לפי הנסיעות: את הנסיעות נוהגים במקשים (human.mjs), ואת מה שבין לבין פותר solver.js. לכל נסיעה: זמן, השקט הארוך, אירועים ובחירות.
// node tests/missions/human/legs.mjs <mission> --dist=<בנייה> [--fork=b] [--stop] [--shots=תיקייה] [--kmh=60] [--flags=road_m05:saved,…]
import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './human.mjs';
import { pointAlong } from '../../../src/systems/missions/roadnet.js';
const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d, id = process.argv[2], pick = arg('fork', 'a'), stop = process.argv.includes('--stop'), only = arg('only', '');
process.env.TC3D_KMH = arg('kmh', '58');
const h = await openGame({ dist: arg('dist'), shots: arg('shots', null), quiet: true, params: '&nosave' }), ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '../../..');
await h.page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8') });
const road = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/road.json'), 'utf8')).steps;
await h.skipTo(id);
await h.ev(([m, fl]) => { const T = window.__TC3D, M = T.api('missions'); for (const f of fl) M.setFlag(...f.split(':')); const n = M.next && M.next(); void n; if (!M.active() || M.active().id !== m) M.start(m, { force: true, cut: true }); window.__H.step(30); }, [id, arg('flags', '').split(',').filter(Boolean)]);
// מתחילים כמו בסיפור: במקום של המעבר (bridge.cut), ברכב
const def = fs.readdirSync(path.join(ROOT, 'data/story')).filter((f) => /^missions_/.test(f)).flatMap((f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story', f), 'utf8')).missions).find((m) => m.id === id), cut = ((def.start.bridge || {}).cut || {}).at || arg('at', 'city_square');
await h.ev((c) => { const T = window.__TC3D, w = typeof c === 'string' ? T.api('world').poi(c) : c, q = T.api('city').nearestRoad(w.x, w.z, 200), a = T.api('missions').active(); if (T.api('player').vehicle()) T.api('player').exit(true); T.api('player').teleport(q.x, q.z, q.heading); window.__H.step(5); if (a && a.need && a.needVid) return; const v = T.api('vehicles').spawn('sedan', { x: q.x + Math.cos(q.heading) * 2.3, z: q.z + Math.sin(q.heading) * 2.3, heading: c.heading ?? q.heading }, { color: 0x3f6fae }); window.__H.step(5); T.api('player').enter(v, true); window.__H.step(20); }, cut);
await h.pull(); h.timeline.length = 0;
const legs = []; let leg = null, guard = 0, solved = '', rep = 0, miss = 0, foot = 0, cars = 0;
const close = () => { if (leg) { legs.push(leg); leg = null; } };
const why = async (t) => { if (process.argv.includes('--v')) console.log('  ? ' + t, JSON.stringify(await h.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), v = V.get(T.api('player').vehicle()) || {}, a = T.api('missions').active(); return { me: [v.type, Math.round(v.x), Math.round(v.z), +(v.heading || 0).toFixed(1), +(v.damage || 0).toFixed(2)], ph: a && a.phase, o: a && a.objective, fuel: (V.telemetry(v.id) || {}).fuel, near: V.list().filter((o) => o.id !== v.id && Math.hypot(o.x - v.x, o.z - v.z) < 14).map((o) => [o.type, o.driver, +Math.hypot(o.x - v.x, o.z - v.z).toFixed(1)]) }; }))); };
// תקוע בין רכבים חונים (תחנת הדלק): 60 מ' קדימה, על המסלול
const toRoad = (s, m = 0) => { const t = s.a.target, r = h.net.route({ x: s.p.x, z: s.p.z }, { x: t.x, z: t.z }).map((q) => (Array.isArray(q) ? q : [q.x, q.z])), q = pointAlong(r, m); return h.ev((q) => { const T = window.__TC3D; T.api('vehicles').teleport(T.api('player').vehicle(), { x: q.x + Math.cos(q.heading) * 2.4, z: q.z + Math.sin(q.heading) * 2.4, heading: q.heading }); window.__H.step(20); }, q); };
while (guard++ < 260) {
  const s = await h.status(), a = s.a; if (!a || a.id !== id) { if (h.timeline.some((e) => e.type === 'mission:completed' && e.p && e.p.id === id) || ++miss > 3) break; close(); await h.step(150); await h.tap('mission'); await h.step(60); await h.pull(); continue; } // נכשלה: G, נסה שוב
  if (a.need === 'vehicle' && s.vid && ++cars < 40) { await h.step(30); if (a.needVid && a.needVid !== s.vid) await h.exitCar(); continue; }
  if (a.need === 'vehicle' && !s.vid && ++cars < 40) { // ההליכה לרכב — בקיצור; הנסיעה עצמה במקשים
    await h.ev((nv) => { const T = window.__TC3D, C = T.api('city'), RM = C.rooms ? C.rooms() : null, P = T.api('player'), V = T.api('vehicles'); if (RM && RM.inside && RM.inside()) { RM.exit('main'); T.stepOnly(30); } const p = P.position(); let v = (nv && V.get(nv) && nv) || V.nearest(p.x, p.z, 400, (o) => o.driver === 'none' && o.kind !== 'boat'); if (!v) { const q = C.nearestRoad(p.x, p.z, 300); v = V.spawn('sedan', { x: q.x + Math.cos(q.heading) * 2.3, z: q.z + Math.sin(q.heading) * 2.3, heading: q.heading }, {}); } const o = V.get(v); P.teleport(o.x + 2, o.z, 0); T.stepOnly(3); P.enter(v, true); window.__H.step(20); }, a.needVid); continue; }
  if (!s.vid && !s.in && !a.intro && a.target && /drive_to|deliver|ch3_ride|scene|give|take|race/.test(a.type) && Math.hypot(a.target.x - s.p.x, a.target.z - s.p.z) > 60 && ++foot < 30) { if (a.need) await h.act(s, a, 0); else if (!(await h.nearestCar(300))) await h.ev(() => { const T = window.__TC3D, p = T.api('player').position(), q = T.api('city').nearestRoad(p.x, p.z, 300), v = T.api('vehicles').spawn('sedan', { x: q.x, z: q.z, heading: q.heading }, {}); T.api('player').teleport(q.x, q.z, 0); window.__H.step(3); T.api('player').enter(v, true); window.__H.step(20); }); continue; }
  if (a.intro) { await h.waitChange(60 * 60); continue; }
  const d = a.target ? Math.hypot(a.target.x - s.p.x, a.target.z - s.p.z) : 0, dr = !!s.vid && !a.need && a.target && d > 45 && !/race|boat|tail|tow/.test(a.type) && s.v.kind !== 'boat' && !(a.type === 'race');
  const k = a.stepId + '|' + (a.phase || '');
  if (dr) {
    if (!leg || leg.k !== k) { close(); leg = { k, t0: s.tick, d0: Math.round(d), p0: [s.p.x, s.p.z].map(Math.round), off: await h.ev(() => window.__TC3D.state().tick - window.__H.ticks()) }; /* כתוביות נרשמות לפי שעון המשחק, והשאר לפי צעדי השחקן */ rep = 0; if (solved) await toRoad(s); }
    if (leg.px != null && Math.hypot(leg.px - s.p.x, leg.pz - s.p.z) < 12) { leg.res = (leg.res || 0) + 1; await why('תקוע'); await toRoad(s, 60); } leg.px = s.p.x; leg.pz = s.p.z; // תקוע במקום שהפותר השאיר אותו: לכביש
    if (++rep > 14) { console.log('✗ תקוע בנסיעה', k, Math.round(s.p.x), Math.round(s.p.z)); break; }
    const R = road[a.stepId], F = R && R.beats.find((b) => b.fork && (!b.phase || b.phase === a.phase));
    if (F && (leg.tryF = (leg.tryF || 0) + 1) < 5 && !leg.forked) { const q = F.fork[pick], b0 = s.p, r = await h.driveTo(q, { speed: +process.env.TC3D_KMH / 3.6, stopShort: 12, max: 60 * 60 }), n = (await h.status()).p; if (process.argv.includes('--v')) console.log('  · אל', pick, r.why, Math.round(n.x), Math.round(n.z)); if (Math.hypot(n.x - q.x, n.z - q.z) < 45) leg.forked = true; else if (Math.hypot(n.x - b0.x, n.z - b0.z) < 40) { const st = await h.status(); await toRoad({ p: st.p, a: { target: q } }, 60); } leg.t1 = (await h.status()).tick; continue; }
    // עוצרים למי שצריך עזרה
    const w = stop ? await h.ev(() => { const S = window.__TC3D.roadShow; return S && !S.dead() && S.pose ? S.pose : null; }) : null; void w;
    await h.act(s, a, rep); leg.t1 = (await h.status()).tick; leg.x = 1;
  } else {
    if (leg) close();
    if (solved === k + (a.need || '') && ++rep > 6) { console.log('✗ תקוע', k, a.need, a.objective); break; } if (solved !== k + (a.need || '')) rep = 0; solved = k + (a.need || '');
    if (only && !a.stepId.startsWith(only)) { await h.ev(() => { window.__TC3D.api('missions').advance(); window.__H.step(20); }); continue; }
    if (process.argv.includes('--v')) console.log('  · פותר', k, a.need || '', s.vid ? 'ברכב' : 'ברגל', Math.round(d));
    const r = await h.ev(([m, st, dl]) => window.__solveMission(m, { noStart: true, onlyStep: st, untilStep: dl ? st : undefined, untilPhase: dl || undefined, maxTicks: 60 * 200 }), [id, a.stepId, a.type === 'deliver' && a.phase !== 'drop' ? 'drop' : '']);
    if (r.forced && r.forced.length) console.log('· נכפה', JSON.stringify(r.forced)); await h.ev(() => window.__H.step(10));
  }
  await h.pull();
}
close(); await h.pull();
const tl = h.timeline, done = tl.some((e) => e.type === 'mission:completed' && e.p && e.p.id === id), fails = tl.filter((e) => e.type === 'mission:failed');
for (const L of legs) {
  const ev = tl.map((e) => (e.type === 'subtitle' ? { ...e, t: e.t - L.off } : e)).filter((e) => e.t >= L.t0 && e.t <= (L.t1 || 1e12)).sort((a, b) => a.t - b.t), talk = ev.filter((e) => /voice-start|subtitle|ui:phone-message|story:road/.test(e.type) || /^ui:phone/.test(e.type)); let prev = L.t0, q = 0; for (const e of [...talk, { t: L.t1 }]) { q = Math.max(q, e.t - prev); prev = e.t; }
  console.log(`${L.k} · ${L.d0} מ' בקו אוויר · ${Math.round((L.t1 - L.t0) / 60)} שנ' · שקט ארוך ${Math.round(q / 60)}${L.res ? ' · חילוץ ×' + L.res : ''}`);
  for (const e of ev) if (/^story:(road|fork|pick)|vehicle:collision|police:wanted/.test(e.type) || /voice-start|subtitle|ui:phone-message/.test(e.type)) { if (e.type === 'vehicle:collision') continue; console.log(`   ${String(Math.round((e.t - L.t0) / 60)).padStart(4)} ${e.type.startsWith('story') || e.type.startsWith('police') ? '◆ ' + e.type + ' ' + String(JSON.stringify(e.p || e.info || '')).slice(0, 110) : '🗣 ' + (e.p ? `[${e.p.lineId || ''}] ${e.p.who || e.p.from || ''}: ${String(e.p.text || '').slice(0, 70)}` : e.info || '')}`); }
}
for (const [k, R] of Object.entries(road)) if (k.startsWith(id + '.')) for (const b of R.beats) if (b.fork && b.fork.ask) { const e = tl.find((x) => /subtitle|voice-start/.test(x.type) && String(x.info).includes(b.fork.ask[0].text.slice(0, 30))); if (!e) console.log('  ! שאלת הפיצול לא נשמעה:', k); }
console.log(`${done ? '✓' : '✗'} ${id} · כישלונות ${fails.length}${fails.length ? ' ' + fails.map((f) => f.p && f.p.reason).join(',') : ''} · שגיאות ${h.errors.length} ${h.errors.slice(0, 2).join(' | ')} · ${JSON.stringify(await h.ev(() => window.__TC3D.errors())).slice(0, 200)}`);
await h.close(); process.exit(done ? 0 : 1);
