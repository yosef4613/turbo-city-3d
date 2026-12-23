#!/usr/bin/env node
// האירועים שרואים בדרך (src/systems/missions/actions/ch1_road_shows.js): כל אירוע עולה דרך המנוע (ch1_road.js) בזמן נסיעה אמיתית במקשים.
// נבדק: הופיע רחוק או מחוץ לתמונה · ראו אותו (saw) · עברו אותו (passed) · נוקה (dispose) · בלי שגיאות · לא נתקעים · אף חיה או אדם לא נדרסים.
// שימוש: TC3D_SLOTS=3 node tests/missions/human/with_slot.mjs tests/missions/road_shows.mjs <dist> [--only=greet,ducks] [--shots=תיקייה] [--shot=מרחק] [--q=low]
import fs from 'node:fs';
import path from 'node:path';
import { open } from './probe_lib.mjs';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const DIST = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'dist', OUT = arg('shots', ''), Q = arg('q', 'low'), only = arg('only', '').split(',').filter(Boolean);
// דרכים: העיר (רחובות ושדרות), הטבעת הדרומית (כביש מהיר), והגבעות
const CITY = { from: 'garage_turbo', to: 'mega_motors' }, RING = { from: 'airport_terminal', to: { x: 1300, z: 2528 } }, HILL = { from: { x: 2652, z: 1262 }, to: 'hills_lookout' };
const CASES = [
  { id: 'greet_taxi', beat: { show: 'greet', type: 'taxi' }, way: RING, shot: 32 },
  { id: 'greet_police', beat: { show: 'greet', type: 'police' }, way: CITY, shot: 28 },
  { id: 'overtake', beat: { show: 'overtake', who: 'shuki' }, way: RING, at: 0.2, shot: -14, moving: true },
  { id: 'lead', beat: { show: 'lead', who: 'shuki' }, way: RING, shot: 24, lead: true },
  { id: 'convoy', beat: { show: 'convoy' }, way: CITY, shot: 26 },
  { id: 'convoy_night', beat: { show: 'convoy' }, way: CITY, shot: 26, hour: 21.5 },
  { id: 'fans', beat: { show: 'fans', sign: 'צוות טורבו!' }, way: CITY, shot: 24 },
  { id: 'fans_long', beat: { show: 'fans', sign: 'המגדלור — בשנה הבאה', count: 4 }, way: CITY, shot: 32 },
  { id: 'fork', beat: { fork: { a: { x: 1896, z: 1417, r: 45, sign: 'רחוב הספר' }, b: { x: 1997, z: 1584, r: 45, sign: 'קיצור?' } } }, way: { from: 'old_town_market', to: 'mall' }, shot: 26, fork: true },
  { id: 'melons', beat: { show: 'melons', ahead: 130 }, way: CITY, shot: 24 },
  { id: 'ducks', beat: { show: 'ducks' }, way: CITY, shot: 22, slow: true },
  { id: 'sheep', beat: { show: 'sheep' }, way: HILL, at: 0.25, shot: 24, slow: true },
  { id: 'sheep_night', beat: { show: 'sheep' }, way: HILL, at: 0.25, shot: 22, hour: 21.5, slow: true },
  { id: 'balloons', beat: { show: 'balloons' }, way: CITY, shot: 34 },
  { id: 'balloons_eve', beat: { show: 'balloons' }, way: CITY, shot: 24, hour: 19.5 },
  { id: 'workers', beat: { show: 'workers' }, way: CITY, shot: 26 },
  { id: 'workers_road', beat: { show: 'workers', what: 'road' }, way: CITY, shot: 20 },
  { id: 'tree', beat: { show: 'tree' }, way: CITY, shot: 24, slow: true, weather: 'storm' },
  { id: 'hat', beat: { show: 'hat' }, way: CITY, shot: 24 },
  { id: 'hat_storm', beat: { show: 'hat' }, way: CITY, shot: 24, hour: 21.5, weather: 'storm' },
  { id: 'siren_fire', beat: { show: 'siren', type: 'fire' }, way: RING, at: 0.2, shot: -16, moving: true },
  { id: 'siren_front', beat: { show: 'siren', type: 'ambulance', front: true }, way: CITY, shot: 24, hour: 21.5, weather: 'storm' },
  { id: 'siren_ambulance', beat: { show: 'siren', type: 'ambulance' }, way: CITY, at: 0.25, shot: -14, moving: true },
].filter((c) => !only.length || only.some((o) => c.id === o || c.beat.show === o || (o === 'fork' && c.fork)));

const steps = {};
for (const c of CASES) steps[`rs.${c.id}`] = { gap: 999, beats: [{ at: c.at ?? 0.02, kind: 'scene', calm: 0, ...c.beat }] };
const h = await open(DIST, `&q=${Q}`, { width: 192, height: 108 }, (page) => page.route('**/story/road.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: 1, steps }) })));
if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await h.page.setViewportSize({ width: 960, height: 540 }); }
await h.ev((q) => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), R = T.api('render'), M = T.api('missions');
  T.settings.set('quality', q);
  const G = R.renderer(), real = G.render, X = (window.__RS = { G });
  X.draw = (on) => { if (on) G.render = real; else G.render = () => {}; };
  X.css = document.createElement('style'); X.css.textContent = '.tcui{opacity:0!important}'; document.head.appendChild(X.css);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const poi = (p) => (typeof p === 'string' ? T.api('world').poi(p) : p);
  X.start = (c) => {
    T.input.clear(); X.draw(false); T.roadShow = null; X.log = null;
    const a = poi(c.way.from), b = poi(c.way.to), C = T.api('city'), n = C.nearestRoad(a.x, a.z, 300);
    X.path = null; T.setTime(c.hour || 11); R.setWeather(c.weather || 'clear', 0);
    const vid = V.spawn('sedan', { x: n.x + Math.cos(n.heading) * 2.5, z: n.z + Math.sin(n.heading) * 2.5, heading: n.heading }, { color: 0xf2f2ee });
    if (P.vehicle()) P.exit(true);
    P.teleport(n.x, n.z, n.heading); T.stepOnly(2); P.enter(vid, true); T.stepOnly(30); X.vid = vid;
    M.register({ id: 'rs_' + c.id, title: 'בדיקה', kind: 'custom', steps: [{ id: 'rs.' + c.id, type: 'drive_to', at: { x: b.x, z: b.z }, radius: 12, objective: 'סע' }, { id: 'rs.end', type: 'drive_to', at: { x: a.x, z: a.z }, radius: 5, objective: 'סוף' }] });
    M.start('rs_' + c.id, { force: true }); T.stepOnly(5);
    X.path = window.__net.route({ x: n.x, z: n.z }, { x: b.x, z: b.z }); X.i = 1; X.lens = null; X.t = 0; X.stuck = 0; X.maxStuck = 0;
    X.progs = G.info.programs.length;
    return { on: !!M.active(), L: X.path.length };
  };
  // נהג פשוט במקשים: הנתיב הימני, עוצר מאחורי רכב
  X.drive = (vmax) => {
    const v = V.get(X.vid), pts = X.path; if (!v) return;
    // לפי ההתקדמות על הקו (הנקודות במסלול רחוקות זו מזו עד 40 מ')
    X.lens = X.lens || window.__run(pts); const pr = window.__prog(pts, X.lens, v.x, v.z, X.i, 6); X.i = pr.i; X.s = pr.s;
    const q = window.__along(pts, pr.s + 7 + v.speed * 0.5), off = X.off ?? 2.3, x = q.x + Math.cos(q.heading) * off, z = q.z + Math.sin(q.heading) * off;
    const err = wrap(Math.atan2(x - v.x, -(z - v.z)) - v.heading); let want = vmax * (Math.abs(err) > 0.5 ? 0.35 : Math.abs(err) > 0.2 ? 0.65 : 1);
    for (const o of V.list()) { if (o.id === X.vid) continue; const dx = o.x - v.x, dz = o.z - v.z, f = dx * Math.sin(v.heading) - dz * Math.cos(v.heading), r = dx * Math.cos(v.heading) + dz * Math.sin(v.heading); if (f > 1 && f < 8 + v.speed * 1.4 && Math.abs(r) < 1.9) want = Math.min(want, Math.max(0, o.speed * Math.cos(o.heading - v.heading) + (f - 8) * 0.5)); }
    const s = (k2, on) => (on ? T.input.hold(k2) : T.input.release(k2)); s('up', v.speed < want); s('down', v.speed > want + 1.5 || (want < 0.2 && v.speed > 0.3)); s('left', err < -0.04); s('right', err > 0.04);
    X.stuck = v.speed < 0.5 ? X.stuck + 3 / 60 : 0; X.maxStuck = Math.max(X.maxStuck, X.stuck);
  };
  X.run = (n, vmax) => { // עד n צעדים; מחזיר כשמשהו משתנה
    for (let k = 0; k < n; k += 3) {
      X.drive(vmax); T.stepOnly(3); X.t += 3 / 60;
      const S = T.roadShow;
      if (S && !X.log) { const p = P.position(), a = S.at(), cam = R.camera().matrixWorld.elements; const q = S.pose || a, dx = q.x - cam[12], dz = q.z - cam[14], d = Math.hypot(q.x - p.x, q.z - p.z); X.log = { t0: X.t, d0: Math.round(d), seen0: (-dx * cam[8] - dz * cam[10]) / Math.hypot(dx, dz) > 0.55, saw: false, tail: false, min: 1e9, maxDraw: 0 }; const f = S.tick; S.tick = (dt, i) => { if (i) { if (i.saw) X.log.saw = true; if (i.tail) X.log.tail = true; } return f(dt, i); }; return 'born'; }
      if (S && X.log) { const p = P.position(), a = S.pose || S.at(), v = V.get(X.vid); if (a) { const d = Math.hypot(a.x - p.x, a.z - p.z), f = (a.x - p.x) * Math.sin(v.heading) - (a.z - p.z) * Math.cos(v.heading); X.log.d = d; X.log.f = f; X.log.min = Math.min(X.log.min, d); } if (S.hits) X.log.hits = S.hits(); if (S.dead()) return 'dead'; if (X.stop && X.stop(X.log)) return 'stop'; }
    }
    return 'time';
  };
}, Q);
await h.page.addScriptTag({ content: '(() => {' + fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '../../src/systems/missions/roadnet.js'), 'utf8').replace(/^export /gm, '') + '\nwindow.__run = runLengths; window.__prog = progressOn; window.__along = pointAlong; window.__net = createRoadNet(window.__TC3D.api("world").data().roads); })();' });

const shot = async (name) => { if (!OUT) return; await h.ev(() => { const X = window.__RS; X.draw(true); window.__TC3D.stepOnly(1); window.__TC3D.render(); }); await h.page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 82 }); await h.ev(() => { const X = window.__RS; X.info = { calls: X.G.info.render.calls, progs: X.G.info.programs.length }; X.draw(false); }); };
let bad = 0;
for (const c of CASES) {
  const t0 = Date.now(), e0 = h.errors.length, why = [], V0 = c.moving ? 17 : 14;
  await h.ev((q) => window.__RS.start(q), c);
  let r = 'time'; for (let k = 0; k < 40 && r !== 'born'; k++) r = await h.ev((v) => window.__RS.run(240, v), V0);
  if (r !== 'born') { console.log(`✗ ${c.id}: לא הופיע ${JSON.stringify(await h.ev(() => [(({ x, z, kmh }) => [x, z, kmh])(window.__TC3D.api('player').position()), window.__RS.i, window.__RS.path.length, window.__RS.maxStuck]))}`); bad++; continue; }
  // עד מרחק הצילום (שלילי — כשהוא כבר לפנינו, אחרי שעקף)
  const D0 = Number(arg('shot', c.shot));
  await h.ev(([d, mv, ld]) => { window.__RS.stop = mv ? (L) => L.min < 30 && L.f > -d && L.f < -d + 12 : (L) => (L.k = L.f > L.d * 0.9 && L.d < d ? (L.k || 0) + 1 : 0) > (ld ? 80 : 0); }, [D0, c.moving && D0 < 0, c.lead]);
  r = 'time'; for (let k = 0; k < 20 && r === 'time'; k++) r = await h.ev((v) => window.__RS.run(240, v), V0);
  if (r === 'stop') { await shot(c.id); if (arg('more', '')) for (const n of arg('more', '').split(',').map(Number)) { await h.ev((n2) => { window.__RS.stop = null; window.__RS.run(n2, 4); }, n); await shot(`${c.id}_${n}`); } } else why.push('לא הגענו למרחק הצילום: ' + r);
  await h.ev(() => { window.__RS.stop = null; });
  r = 'time'; for (let k = 0; k < 30 && r !== 'dead'; k++) r = await h.ev((v) => window.__RS.run(240, v), c.slow ? 9 : V0);
  const L = await h.ev(() => { const X = window.__RS, T = window.__TC3D; const o = { ...X.log, stuck: X.maxStuck, t: X.t, ...X.info, p0: X.progs, dmg: (T.api('vehicles').get(X.vid) || {}).damage }; T.input.clear(); T.api('missions').abort(); T.stepOnly(40); T.api('vehicles').despawn(X.vid); return o; });
  if (L.seen0 && L.d0 < (c.fork ? 70 : 108)) why.push(`הופיע מול העיניים, ${L.d0} מ'`);
  if (!L.saw && !c.fork) why.push('לא ראו אותו (saw)');
  if (!L.tail) why.push('לא עברו אותו (passed)');
  if (r !== 'dead') why.push('לא נוקה (dispose)');
  if (L.stuck > 14) why.push(`השחקן עמד ${L.stuck.toFixed(1)} שנ'`);
  if (L.hits) why.push(`נדרסו: ${L.hits}`);
  const er = h.errors.slice(e0); if (er.length) why.push('שגיאות: ' + er.slice(0, 3).join(' | '));
  if (why.length) bad++;
  console.log(`${why.length ? '✗' : '✓'} ${c.id}: הופיע ב-${L.d0} מ'${L.seen0 ? '' : ' (מחוץ לתמונה)'}, הכי קרוב ${L.min.toFixed(1)}, עמד ${L.stuck.toFixed(1)} שנ', ${Math.round(L.t)} שנ' משחק, תוכניות ${L.p0}→${L.progs}, נזק ${(L.dmg || 0).toFixed(2)} [${((Date.now() - t0) / 1000).toFixed(0)}s] ${why.join(' · ')}`);
}
// שמירה נטענת באמצע אירוע: בלי שגיאות, והאירוע מתפנה
if (!only.length || only.includes('load')) {
  const c = CASES[0]; const e0 = h.errors.length;
  if (c) { await h.ev((q) => window.__RS.start(q), c); let r = 'time'; for (let k = 0; k < 20 && r !== 'born'; k++) r = await h.ev(() => window.__RS.run(240, 14)); const dead = await h.ev(() => { const T = window.__TC3D, S = T.roadShow; T.input.clear(); T.save('rs'); T.load('rs'); T.stepOnly(60); T.api('missions').abort(); T.api('player').teleport(3200, 3200, 0); T.stepOnly(200); return !S || S.dead(); }); const er = h.errors.slice(e0); const ok = dead && !er.length; if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} טעינת שמירה באמצע אירוע: ${dead ? 'נוקה' : 'לא נוקה'} ${er.slice(0, 2).join(' | ')}`); }
}
await h.close();
process.exit(bad ? 1 : 0);
