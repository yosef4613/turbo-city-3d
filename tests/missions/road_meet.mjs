#!/usr/bin/env node
// הבחירות בדרך (r8-drives, ch1_road_meet.js): עוצרים ליד הדייג וגוררים את הסירה, עוצרים ליד שוקי ואלון, נשארים מאחורי המשאית עם הנשר,
// עוקפים את הכפתורים, עוברים מול הג'יפ — והדגל נשמר. ולכל אחד גם "ממשיכים": בלי דגל, ובלי שנתקעים.
// שימוש: node tests/missions/road_meet.mjs <dist> [--only=towboat,pulled] [--shots=תיקייה] [--q=low]
import fs from 'node:fs';
import path from 'node:path';
import { open } from './probe_lib.mjs';
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const DIST = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : process.env.TC3D_DIST || 'dist', OUT = arg('shots', ''), only = arg('only', '').split(',').filter(Boolean);
const CITY = ['garage_turbo', 'mega_motors'], RING = ['airport_terminal', { x: 1300, z: 2528 }];
const CASES = [
  { id: 'towboat', way: CITY, act: 'stop', want: 'yes', cam: [[-5, -10, 2.4], [-1, -2, 0.8]] },
  { id: 'pulled', way: RING, act: 'stop', want: 'yes', cam: [[-4, 9, 2.2], [1.5, -1, 1]] },
  { id: 'tickets', way: CITY, act: 'pass', cam: [[-4, -17, 2.2], [0.3, -4, 2]] },
  { id: 'buttons', way: CITY, act: 'pass', want: /saved|crushed/, cam: [[-3, -9, 2.6], [0, 2, 0.3]] },
  { id: 'eagle', way: CITY, act: 'follow', want: 'yes', cam: [[1.5, -13, 2.6], [0, 0, 2.2]] },
  { id: 'lookout', way: CITY, act: 'pass', want: 'seen', cam: [[-3, -10, 2], [1.6, -3, 1.3]] },
].filter((c) => !only.length || only.includes(c.id));
const steps = {}; for (const c of CASES) steps['rm.' + c.id] = { gap: 999, beats: [{ at: 0.01, kind: 'scene', calm: 0, show: c.id, flag: 'rm_' + c.id, max: 90 }] };
const h = await open(DIST, `&q=${arg('q', 'low')}`, { width: OUT ? 960 : 192, height: OUT ? 540 : 108 }, (page) => page.route('**/story/road.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: 1, steps }) })));
if (OUT) fs.mkdirSync(OUT, { recursive: true });
await h.page.addScriptTag({ content: '(() => {' + fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '../../src/systems/missions/roadnet.js'), 'utf8').replace(/^export /gm, '') + '\nwindow.__run = runLengths; window.__prog = progressOn; window.__along = pointAlong; window.__net = createRoadNet(window.__TC3D.api("world").data().roads); })();' });
await h.ev((q) => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), R = T.api('render'), M = T.api('missions'), G = R.renderer(), real = G.render, X = (window.__RM = {});
  T.settings.set('quality', q); X.draw = (on) => { G.render = on ? real : () => {}; }; X.draw(false);
  const poi = (p) => (typeof p === 'string' ? T.api('world').poi(p) : p), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  X.start = (c) => {
    T.input.clear(); T.roadShow = null; M.setFlag('rm_' + c.id, ''); T.setTime(11);
    const a = poi(c.way[0]), b = poi(c.way[1]), n = T.api('city').nearestRoad(a.x, a.z, 300), vid = V.spawn('sedan', { x: n.x, z: n.z, heading: n.heading }, { color: 0xf2f2ee });
    if (P.vehicle()) P.exit(true); P.teleport(n.x, n.z, n.heading); T.stepOnly(2); P.enter(vid, true); T.stepOnly(30); X.vid = vid;
    M.register({ id: 'rm_' + c.id, title: 'בדיקה', kind: 'custom', steps: [{ id: 'rm.' + c.id, type: 'drive_to', at: { x: b.x, z: b.z }, radius: 12, objective: 'סע' }] });
    M.start('rm_' + c.id, { force: true }); T.stepOnly(5); T.api('traffic').ease(0.1);
    X.path = window.__net.route({ x: n.x, z: n.z }, { x: b.x, z: b.z }).map((q2) => (Array.isArray(q2) ? q2 : [q2.x, q2.z])); X.lens = window.__run(X.path); X.i = 1; X.t = 0; X.off = 2.4; X.stuck = 0;
  };
  X.drive = (want) => {
    const v = V.get(X.vid), pr = window.__prog(X.path, X.lens, v.x, v.z, X.i, 6); X.i = pr.i; X.s = pr.s;
    const q = window.__along(X.path, pr.s + 7 + v.speed * 0.5), x = q.x + Math.cos(q.heading) * X.off, z = q.z + Math.sin(q.heading) * X.off, err = wrap(Math.atan2(x - v.x, -(z - v.z)) - v.heading), s = (k, on) => (on ? T.input.hold(k) : T.input.release(k));
    if (Math.abs(err) > 0.4) want = Math.min(want, 6);
    for (const o of V.list()) { if (o.id === X.vid) continue; const dx = o.x - v.x, dz = o.z - v.z, f = dx * Math.sin(v.heading) - dz * Math.cos(v.heading), r = dx * Math.cos(v.heading) + dz * Math.sin(v.heading); if (f > 1 && f < 8 + v.speed * 1.4 && Math.abs(r) < 1.8) want = Math.min(want, Math.max(0, o.speed * Math.cos(o.heading - v.heading) + (f - 8) * 0.5)); }
    s('up', v.speed < want); s('down', v.speed > want + 1 || (want < 0.1 && v.speed > 0.25)); s('left', err < -0.04); s('right', err > 0.04);
  };
  // עד שמשהו קורה: until(S, d, f) — S האירוע, d המרחק, f כמה הוא לפנינו
  X.run = (sec, want, until) => { const U = until && new Function('S', 'd', 'f', 'return ' + until); for (let k = 0; k < sec * 20; k++) { X.drive(want); T.stepOnly(3); X.t += 0.05; const S = T.roadShow, a = S && S.at && S.at(), v = V.get(X.vid); if (!v) return 'novehicle'; const d = a ? Math.hypot(a.x - v.x, a.z - v.z) : 1e9, f = a ? (a.x - v.x) * Math.sin(v.heading) - (a.z - v.z) * Math.cos(v.heading) : 1e9; X.stuck = v.speed < 0.4 && want > 1 ? X.stuck + 0.05 : 0; X.maxStuck = Math.max(X.maxStuck || 0, X.stuck); if (U && S && U(S, d, f)) return 'hit'; } return 'time'; };
  X.flag = (id) => M.flag('rm_' + id);
  { const st = document.createElement('style'); st.textContent = '.tcui{opacity:0!important}'; document.head.appendChild(st); }
  X.look = (c) => { const S = T.roadShow, a = S.at(), q = window.__net.route ? window.__prog(X.path, X.lens, a.x, a.z, 1, 1e3) : null, hh = a.heading ?? window.__along(X.path, q.s).heading, y = T.api('world').heightAt(a.x, a.z), p = ([r, f, u]) => ({ x: a.x + Math.cos(hh) * r + Math.sin(hh) * f, y: y + u, z: a.z + Math.sin(hh) * r - Math.cos(hh) * f }), A = p(c.cam[0]), B = p(c.cam[1]); X.draw(true); T.stepOnly(1); T.render(); const cam = R.camera().clone(); cam.position.set(A.x, A.y, A.z); cam.fov = 50; cam.updateProjectionMatrix(); cam.lookAt(B.x, B.y, B.z); cam.updateMatrixWorld(); let sc = V.object3d(X.vid); while (sc.parent) sc = sc.parent; real.call(G, sc, cam); };
  X.unlook = () => { X.draw(false); };
}, arg('q', 'low'));
const shot = async (c, n) => { if (!OUT) return; await h.ev((q) => window.__RM.look(q), c); await h.page.screenshot({ path: path.join(OUT, `${c.id}_${n}.jpg`), type: 'jpeg', quality: 80 }); await h.ev(() => window.__RM.unlook()); };
const run = (a, b, c) => h.ev(([x, y, z]) => window.__RM.run(x, y, z), [a, b, c]);
let bad = 0;
for (const c of CASES) for (const mode of c.act === 'stop' ? ['stop', 'pass'] : [c.act]) {
  const why = [], e0 = h.errors.length; await h.ev((q) => window.__RM.start(q), c);
  if (await run(60, 15, 'true') !== 'hit') { console.log(`✗ ${c.id}: לא הופיע`); bad++; continue; }
  if (mode === 'stop') {
    await h.ev(() => { window.__RM.off = 2.9; });
    if (await run(60, 11, 'd < 24') !== 'hit') why.push('לא הגענו'); await run(8, 5, 'f < 3'); await run(3.5, 0); await shot(c, 'a');
    if (c.id === 'towboat') { const s = await h.ev(() => window.__TC3D.roadShow.state()); if (s.ph === 'wait') why.push('לא קשר: ' + JSON.stringify(s)); await run(5, 0); await run(1.3, 3); await shot(c, 'b'); await run(5, 3, 'S.state().ph === "done"'); await shot(c, 'c'); }
  } else if (mode === 'follow') { if (await run(80, 14, 'd < 17') !== 'hit') why.push('לא הגענו'); await shot(c, 'a'); await run(8, 12); } else { if (await run(70, 11, c.id === 'buttons' ? 'd < 30' : 'd < 20') !== 'hit') why.push('לא הגענו'); await shot(c, mode); await run(9, 11); }
  const f = await h.ev((id) => window.__RM.flag(id), c.id), exp = c.act === 'stop' && mode === 'pass' ? '' : c.want;
  if (exp instanceof RegExp ? !exp.test(f) : (f || '') !== (exp || '')) why.push(`הדגל: ${JSON.stringify(f)}`);
  const st = await h.ev(() => { const X = window.__RM, m = X.maxStuck; X.maxStuck = 0; const T = window.__TC3D; T.input.clear(); T.api('missions').abort(); T.stepOnly(30); T.api('player').exit(true); T.stepOnly(5); T.api('vehicles').despawn(X.vid); T.stepOnly(5); { const g = T.api('world').poi('hospital'); T.api('player').teleport(g.x, g.z, 0); } T.stepOnly(150); return { stuck: +(m || 0).toFixed(1), dead: T.roadShow.dead(), at: T.roadShow.at(), p: T.api('player').position() }; });
  if (!st.dead) why.push('לא נוקה ' + JSON.stringify([st.at.x, st.at.z, st.p.x, st.p.z].map(Math.round))); if (st.stuck > 12) why.push(`נתקע ${st.stuck} שנ'`); if (h.errors.length > e0) why.push(h.errors.slice(e0, e0 + 2).join(' | '));
  if (why.length) bad++; console.log(`${why.length ? '✗' : '✓'} ${c.id} · ${mode} · דגל ${JSON.stringify(f || '')} · עמד ${st.stuck} ${why.join(' · ')}`);
}
await h.close(); process.exit(bad ? 1 : 0);
