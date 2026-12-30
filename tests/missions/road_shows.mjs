#!/usr/bin/env node
// האירועים שרואים בדרך (src/systems/missions/actions/ch1_road_shows.js): כל אירוע עולה דרך המנוע (ch1_road.js) בזמן נסיעה אמיתית במקשים.
// נבדק: הופיע רחוק או מחוץ לתמונה · ראו אותו (saw) · עברו אותו (passed) · נוקה (dispose) · בלי שגיאות · לא נתקעים · אף חיה או אדם לא נדרסים.
// שימוש: TC3D_SLOTS=3 node tests/missions/human/with_slot.mjs tests/missions/road_shows.mjs <dist> [--only=greet,ducks] [--shots=תיקייה] [--shot=מרחק] [--q=low]
import fs from 'node:fs';
import path from 'node:path';
import { open } from './probe_lib.mjs';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const DIST = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : process.env.TC3D_DIST || 'dist', OUT = arg('shots', ''), Q = arg('q', 'low'), only = arg('only', '').split(',').filter(Boolean);
// דרכים: העיר (רחובות ושדרות), הטבעת הדרומית (כביש מהיר), והגבעות
const CITY = { from: 'garage_turbo', to: 'mega_motors' }, RING = { from: 'airport_terminal', to: { x: 1300, z: 2528 } }, HILL = { from: { x: 2652, z: 1262 }, to: 'hills_lookout', skip: 1000 };
const CASES = [
  { id: 'greet_taxi', beat: { show: 'greet', type: 'taxi' }, way: RING, shot: 28 },
  { id: 'greet_police', beat: { show: 'greet', type: 'police' }, way: CITY, shot: 26 },
  { id: 'overtake', beat: { show: 'overtake', who: 'shuki' }, way: RING, at: 0.2, shot: -14, moving: true },
  { id: 'lead', beat: { show: 'lead', who: 'shuki' }, way: RING, shot: 24, lead: true },
  { id: 'convoy', beat: { show: 'convoy' }, way: CITY, shot: 28 },
  { id: 'convoy_night', beat: { show: 'convoy' }, way: CITY, shot: 28, hour: 21.5 },
  { id: 'fans', beat: { show: 'fans', sign: 'צוות טורבו!' }, way: CITY, shot: 18 },
  { id: 'fans_long', beat: { show: 'fans', sign: 'המגדלור — בשנה הבאה', count: 4 }, way: CITY, shot: 20 },
  { id: 'fork', beat: { fork: { a: { x: 1896, z: 1417, r: 45, sign: 'רחוב הספר' }, b: { x: 1997, z: 1584, r: 45, sign: 'קיצור?' } } }, way: { from: 'old_town_market', to: 'mall' }, shot: 18, fork: true },
  { id: 'melons', beat: { show: 'melons', ahead: 130 }, way: CITY, shot: 18 },
  { id: 'ducks', beat: { show: 'ducks' }, way: CITY, shot: 16, slow: true },
  { id: 'sheep', beat: { show: 'sheep' }, way: HILL, at: 0.05, shot: 17, slow: true },
  { id: 'sheep_night', beat: { show: 'sheep' }, way: HILL, at: 0.05, shot: 17, hour: 21.5, slow: true },
  { id: 'balloons', beat: { show: 'balloons' }, way: CITY, shot: 26 },
  { id: 'balloons_eve', beat: { show: 'balloons' }, way: CITY, shot: 24, hour: 19.5 },
  { id: 'workers', beat: { show: 'workers' }, way: CITY, shot: 20 },
  { id: 'workers_road', beat: { show: 'workers', what: 'road' }, way: CITY, shot: 15 },
  { id: 'tree', beat: { show: 'tree' }, way: CITY, shot: 18, slow: true, weather: 'storm' },
  { id: 'hat', beat: { show: 'hat' }, way: CITY, shot: 15 },
  { id: 'hat_storm', beat: { show: 'hat' }, way: CITY, shot: 15, hour: 21.5, weather: 'storm' },
  { id: 'siren_fire', beat: { show: 'siren', type: 'fire' }, way: RING, at: 0.2, shot: -16, moving: true },
  { id: 'siren_front', beat: { show: 'siren', type: 'ambulance', front: true }, way: CITY, shot: 26, hour: 21.5, weather: 'storm' },
  { id: 'siren_ambulance', beat: { show: 'siren', type: 'ambulance' }, way: CITY, at: 0.25, shot: -14, moving: true },
  { id: 'towboat', beat: { show: 'towboat' }, way: CITY, shot: 24, slow: true },
  { id: 'pulled', beat: { show: 'pulled' }, way: RING, shot: 24 },
  { id: 'tickets', beat: { show: 'tickets' }, way: CITY, shot: 20, slow: true },
  { id: 'buttons', beat: { show: 'buttons', ahead: 130 }, way: CITY, shot: 18 },
  { id: 'eagle', beat: { show: 'eagle' }, way: CITY, shot: 22 },
  { id: 'lookout', beat: { show: 'lookout' }, way: CITY, shot: 18 },
].filter((c) => !only.length || only.some((o) => c.id === o || c.beat.show === o || (o === 'fork' && c.fork)));

// ביקורת: אותן דרכים בלי שום אירוע — כמה עומדים שם גם כך (רמזורים, פקק של התנועה)
const CONTROL = only.includes('control') ? [CITY, RING, HILL].slice(0, +arg('ways', 3)) : [], REP = +arg('repeat', 1);
const steps = {};
for (const c of CASES) steps[`rs.${c.id}`] = { gap: 999, beats: [{ at: c.at ?? 0.02, kind: 'scene', calm: 0, ...c.beat }] };
const h = await open(DIST, `&q=${Q}`, { width: 192, height: 108 }, (page) => page.route('**/story/road.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: 1, steps }) })));
if (OUT) { fs.mkdirSync(OUT, { recursive: true }); for (const c of CASES) fs.rmSync(path.join(OUT, c.id + '.jpg'), { force: true }); // צילום ישן לא נשאר כאילו הוא מהריצה הזו
  await h.page.setViewportSize({ width: 960, height: 540 }); }
await h.ev((q) => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), R = T.api('render'), M = T.api('missions');
  T.settings.set('quality', q);
  const G = R.renderer(), real = G.render, X = (window.__RS = { G });
  X.draw = (on) => { if (on) G.render = real; else G.render = () => {}; };
  X.css = document.createElement('style'); X.css.textContent = '.tcui{opacity:0!important}'; document.head.appendChild(X.css);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const poi = (p) => (typeof p === 'string' ? T.api('world').poi(p) : p);
  X.start = (c) => {
    T.input.clear(); X.draw(false); T.roadShow = null; T.why = null; X.log = null;
    let a = poi(c.way.from); const b = poi(c.way.to), C = T.api('city'); if (c.way.skip) a = window.__along(window.__net.route({ x: a.x, z: a.z }, { x: b.x, z: b.z }), c.way.skip); const n = C.nearestRoad(a.x, a.z, 300);
    X.path = null; X.draw(true); T.setTime(c.hour || 11); R.setWeather(c.weather || 'clear', 0);
    const vid = V.spawn('sedan', { x: n.x + Math.cos(n.heading) * 2.5, z: n.z + Math.sin(n.heading) * 2.5, heading: n.heading }, { color: 0xf2f2ee });
    if (P.vehicle()) P.exit(true);
    P.teleport(n.x, n.z, n.heading); T.stepOnly(2); P.enter(vid, true); for (let i = 0; i < 12; i++) T.stepOnly(3); X.draw(false); X.vid = vid;
    M.register({ id: 'rs_' + c.id, title: 'בדיקה', kind: 'custom', steps: [{ id: 'rs.' + c.id, type: 'drive_to', at: { x: b.x, z: b.z }, radius: 12, objective: 'סע' }, { id: 'rs.end', type: 'drive_to', at: { x: a.x, z: a.z }, radius: 5, objective: 'סוף' }] });
    M.start('rs_' + c.id, { force: true }); T.stepOnly(5);
    X.path = window.__net.route({ x: n.x, z: n.z }, { x: b.x, z: b.z }); X.i = 1; X.lens = null; X.t = 0; X.stuck = 0; X.sum = 0; X.back = 0; X.dodge = 0; X.maxStuck = 0; X.block = null;
    X.progs = G.info.programs.length;
    return { on: !!M.active(), L: X.path.length };
  };
  // נהג פשוט במקשים: הנתיב הימני, עוצר מאחורי רכב
  X.drive = (vmax) => {
    const v = V.get(X.vid), pts = X.path; if (!v) return;
    // לפי ההתקדמות על הקו (הנקודות במסלול רחוקות זו מזו עד 40 מ')
    X.lens = X.lens || window.__run(pts); const pr = window.__prog(pts, X.lens, v.x, v.z, X.i, 6); X.i = pr.i; X.s = pr.s;
    const q = window.__along(pts, pr.s + 7 + v.speed * 0.5), off = X.t < X.dodge ? -2.4 : 2.3, x = q.x + Math.cos(q.heading) * off, z = q.z + Math.sin(q.heading) * off;
    const err = wrap(Math.atan2(x - v.x, -(z - v.z)) - v.heading); let want = vmax * (Math.abs(err) > 0.5 ? 0.35 : Math.abs(err) > 0.2 ? 0.65 : 1);
    for (const o of V.list()) { if (o.id === X.vid) continue; const dx = o.x - v.x, dz = o.z - v.z, f = dx * Math.sin(v.heading) - dz * Math.cos(v.heading), r = dx * Math.cos(v.heading) + dz * Math.sin(v.heading); if (f > 1 && f < 8 + v.speed * 1.4 && Math.abs(r) < 1.9) want = Math.min(want, Math.max(0, o.speed * Math.cos(o.heading - v.heading) + (f - 8) * 0.5)); }
    // נתקע (רכב חונה, עץ): קצת אחורה, ואז עוקף משמאל — כמו אדם
    if (X.stuck > 3 && X.t > X.dodge) { X.back = X.t + 1.6; X.dodge = X.t + 9; X.stuck = 0; } if (X.t < X.back) { T.input.release('up'); T.input.release('left'); T.input.release('right'); T.input.hold('down'); return; }
    const s = (k2, on) => (on ? T.input.hold(k2) : T.input.release(k2)); s('up', v.speed < want); s('down', v.speed > want + 1.5 || (want < 0.2 && v.speed > 0.3)); s('left', err < -0.04); s('right', err > 0.04);
    X.stuck = v.speed < 0.5 ? X.stuck + 3 / 60 : 0; if (v.speed < 0.5 && X.log && X.log.d < 35 && !T.roadShow.dead()) X.sum += 3 / 60; if (X.stuck > X.maxStuck) { X.maxStuck = X.stuck; if (X.stuck > 8) { let b = null; for (const o of V.list()) { if (o.id === X.vid) continue; const d = Math.hypot(o.x - v.x, o.z - v.z); if (!b || d < b.d) b = { d: +d.toFixed(1), type: o.type, driver: o.driver, sp: +o.speed.toFixed(1), h: +wrap(o.heading - v.heading).toFixed(1) }; } X.block = { show: T.roadShow && !T.roadShow.dead() ? Math.round(X.log && X.log.d || 999) : null, q: V.list().filter((o) => o.id !== X.vid).map((o) => { const dx = o.x - v.x, dz = o.z - v.z; return [Math.round(dx * Math.sin(v.heading) - dz * Math.cos(v.heading)), Math.round(dx * Math.cos(v.heading) + dz * Math.sin(v.heading)), o.type, +o.speed.toFixed(1), o.id === (T.roadShow && T.roadShow.vid) ? 'SHOW' : '']; }).filter((o) => o[0] > -4 && o[0] < 70 && Math.abs(o[1]) < 14).sort((m, n) => m[0] - n[0]).slice(0, 9), x: Math.round(v.x), z: Math.round(v.z), want: +want.toFixed(1), err: +err.toFixed(2), near: b }; } }
  };
  X.run = (n, vmax) => { // עד n צעדים; מחזיר כשמשהו משתנה
    for (let k = 0; k < n; k += 3) {
      X.drive(vmax); T.stepOnly(3); X.t += 3 / 60;
      const S = T.roadShow;
      if (S && !X.log) { const p = P.position(), a = S.at(), cam = R.camera().matrixWorld.elements; const q = S.pose || a, dx = q.x - cam[12], dz = q.z - cam[14], d = Math.hypot(q.x - p.x, q.z - p.z); X.log = { t0: X.t, d0: Math.round(d), seen0: (-dx * cam[8] - dz * cam[10]) / Math.hypot(dx, dz) > 0.55, saw: false, tail: false, min: 1e9, maxDraw: 0 }; const f = S.tick; S.tick = (dt, i) => { if (i) { if (i.saw) X.log.saw = true; if (i.tail) X.log.tail = true; } return f(dt, i); }; return 'born'; }
      if (S && X.log) { const p = P.position(), a = S.pose || S.at(), v = V.get(X.vid); if (a) { const d = Math.hypot(a.x - p.x, a.z - p.z), f = (a.x - p.x) * Math.sin(v.heading) - (a.z - p.z) * Math.cos(v.heading); X.log.d = d; X.log.f = f; X.log.min = Math.min(X.log.min, d); } if (S.hits) X.log.hits = S.hits(); if (a && X.log.d < 75) { const cam = R.camera(), e = cam.matrixWorld.elements, dx = a.x - e[12], dy = (T.api('world').heightAt(a.x, a.z) || 0) + (S.pose ? 2.5 : 1.3) - e[13], dz = a.z - e[14], l = Math.hypot(dx, dy, dz), on = (-dx * e[8] - dy * e[9] - dz * e[10]) / l > 0.62; const hit = on && T.api('city').raycast({ x: e[12], y: e[13], z: e[14] }, { x: dx / l, y: dy / l, z: dz / l }, l - 2.5); if (on && !hit) X.log.vis = (X.log.vis || 0) + 3 / 60; } if (S.dead()) return 'dead'; if (X.stop && X.stop(X.log)) return 'stop'; }
    }
    return 'time';
  };
}, Q);
await h.page.addScriptTag({ content: '(() => {' + fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '../../src/systems/missions/roadnet.js'), 'utf8').replace(/^export /gm, '') + '\nwindow.__run = runLengths; window.__prog = progressOn; window.__along = pointAlong; window.__net = createRoadNet(window.__TC3D.api("world").data().roads); })();' });

const shot = async (name) => { if (!OUT) return; await h.ev(() => { const X = window.__RS; X.draw(true); for (let i = 0; i < 3; i++) window.__TC3D.stepOnly(1); window.__TC3D.render(); }); await h.page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 82 }); await h.ev(() => { const X = window.__RS; X.info = { calls: X.G.info.render.calls, progs: X.G.info.programs.length }; X.draw(false); }); };
const warns = []; h.page.on('console', (m) => { if (m.type() === 'warning' && /road show|נכבה/.test(m.text())) warns.push(m.text().slice(0, 300)); });
const look = () => h.ev(() => { const T = window.__TC3D, R = T.api('render'), cam = R.camera(), out = []; let sc = cam; const V3 = cam.position.constructor; const root = window.__RS.scene || (() => { let o = T.api('vehicles').object3d(window.__RS.vid); while (o.parent) o = o.parent; return (window.__RS.scene = o); })(); void sc; root.traverse((o) => { if (!/^road-/.test(o.name) || !(o.isMesh || o.isInstancedMesh)) return; const a = o.geometry.attributes.position, n = Math.min(a.count, 100000); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i += 7) for (let k = 0; k < 3; k++) { const q = a.array[i * 3 + k]; lo[k] = Math.min(lo[k], q); hi[k] = Math.max(hi[k], q); } const p = new V3(); o.getWorldPosition(p); let vis = true; for (let q = o; q; q = q.parent) vis = vis && q.visible; const e = p.clone().project(cam); out.push([o.name, vis, n, 'v' + a.version, lo.map((q) => +q.toFixed(1)).join(','), hi.map((q) => +q.toFixed(1)).join(','), 'scr ' + e.x.toFixed(2) + ',' + e.y.toFixed(2)]); }); return out; });
// הרשת הדינמית של האירוע: בסצנה, גלויה, ולא ריקה. בלי זה "עברו אותו" יכול להצליח גם כשלא רואים כלום
const MESH = { melons: 'road-melons', ducks: 'road-ducks', sheep: 'road-sheep', balloons: 'road-balloons', tree: 'road-tree', hat: 'road-hat', buttons: 'road-melons', towboat: 'road-towboat', lookout: 'road-lookout' };
let bad = 0;
for (const c of CASES.flatMap((q) => Array(REP).fill(q))) {
  const t0 = Date.now(), e0 = h.errors.length, why = [], V0 = c.moving ? 17 : c.slow ? 9 : 13;
  await h.ev((q) => window.__RS.start(q), c);
  let r = 'time'; for (let k = 0; k < 40 && r !== 'born'; k++) r = await h.ev((v) => window.__RS.run(240, v), V0);
  if (r !== 'born') { console.log(`✗ ${c.id}: לא הופיע ${JSON.stringify(await h.ev(() => [window.__TC3D.why, (({ x, z, kmh }) => [x, z, kmh])(window.__TC3D.api('player').position()), window.__RS.i, window.__RS.path.length, window.__RS.maxStuck]))}`); bad++; continue; }
  // עד מרחק הצילום (שלילי — כשהוא כבר לפנינו, אחרי שעקף)
  const D0 = Number(arg('shot', c.shot));
  await h.ev(([d, mv, ld]) => { window.__RS.stop = mv ? (L) => L.min < 30 && L.f > -d && L.f < -d + 12 : (L) => (L.k = L.f > L.d * 0.82 && L.d < d ? (L.k || 0) + 1 : 0) > (ld ? 80 : 0); }, [D0, c.moving && D0 < 0, c.lead]);
  r = 'time'; for (let k = 0; k < 20 && r === 'time'; k++) r = await h.ev((v) => window.__RS.run(240, v), V0);
  if (arg('dbg', '')) console.log(c.id, JSON.stringify(await h.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), a = T.roadShow.at(), me = V.get(window.__RS.vid), cam = T.api('render').camera(); return { at: a && [a.x, a.z].map(Math.round), type: a.type, vid: a.id, d: window.__RS.log.d, me: [me.x, me.z, me.heading].map((q) => +q.toFixed(1)), near: V.list().filter((o) => Math.hypot(o.x - a.x, o.z - a.z) < 25).map((o) => { const b = V.object3d(o.id), e = b && b.position.clone().project(cam); return [o.id, o.type, Math.round(o.x), Math.round(o.z), +o.speed.toFixed(1), b && b.visible, e && [e.x.toFixed(2), e.y.toFixed(2), e.z.toFixed(3)]]; }) }; })));
  const seen = await look(); if (arg('look', '')) console.log(c.id, JSON.stringify(seen));
  const want = MESH[c.beat.show]; if (want && r === 'stop') { const m = seen.find((q) => q[0] === want); if (c.beat.show === 'hat' && m && m[4] === m[5]) why.push('הכובע נתפס לפני שהגענו'); else if (!m) why.push(`הרשת ${want} לא בסצנה`); else if (!m[1] || m[4] === m[5]) why.push(`הרשת ${want} ריקה או מוסתרת`); }
  if (r === 'stop') { await shot(c.id); if (arg('more', '')) for (const n of arg('more', '').split(',').map(Number)) { await h.ev((n2) => { window.__RS.stop = null; window.__RS.run(n2, 4); }, n); await shot(`${c.id}_${n}`); } } else why.push('לא הגענו למרחק הצילום: ' + r);
  await h.ev(() => { window.__RS.stop = null; });
  r = 'time'; for (let k = 0; k < 30 && r !== 'dead'; k++) r = await h.ev((v) => window.__RS.run(240, v), c.slow ? 9 : V0);
  const L = await h.ev(() => { const X = window.__RS, T = window.__TC3D; const o = { ...X.log, stuck: X.maxStuck, block: X.block, sum: X.sum, t: X.t, ...X.info, p0: X.progs, dmg: (T.api('vehicles').get(X.vid) || {}).damage }; T.input.clear(); T.api('missions').abort(); T.stepOnly(40); T.api('vehicles').despawn(X.vid); return o; });
  if (L.seen0 && L.d0 < (c.fork ? 70 : 108)) why.push(`הופיע מול העיניים, ${L.d0} מ'`);
  if (!L.saw && !c.fork) why.push('לא ראו אותו (saw)');
  if (!((L.vis || 0) > 1.5)) why.push(`נראה מהמצלמה רק ${(L.vis || 0).toFixed(1)} שנ'`);
  if (!L.tail) why.push('לא עברו אותו (passed)');
  if (r !== 'dead') why.push('לא נוקה (dispose)');
  // עמידה נחשבת לכישלון רק כשהאירוע עצמו ליד. גם בלי שום אירוע עומדים באותן דרכים עד 27 שנ' (רמזור, רכב חונה: --only=control)
  if (L.stuck > 14) { const t = `השחקן עמד ${L.stuck.toFixed(1)} שנ' ${JSON.stringify(L.block)}`; if (L.block && L.block.show != null && L.block.show < 35) why.push(t); else console.log('  · לא ליד האירוע: ' + t); }
  if (L.sum > 14) why.push(`עמד ${L.sum.toFixed(1)} שנ' במצטבר ליד האירוע`);
  if (L.hits) why.push(`נדרסו: ${L.hits}`);
  if (warns.length) why.push('אזהרות: ' + warns.splice(0).join(' | '));
  const er = h.errors.slice(e0); if (er.length) why.push('שגיאות: ' + er.slice(0, 3).join(' | '));
  if (why.length) bad++;
  console.log(`${why.length ? '✗' : '✓'} ${c.id}: הופיע ב-${L.d0} מ'${L.seen0 ? '' : ' (מחוץ לתמונה)'}, הכי קרוב ${L.min.toFixed(1)}, נראה ${(L.vis || 0).toFixed(1)} שנ', עמד ${L.stuck.toFixed(1)} שנ', ${Math.round(L.t)} שנ' משחק, תוכניות ${L.p0}→${L.progs}, נזק ${(L.dmg || 0).toFixed(2)} [${((Date.now() - t0) / 1000).toFixed(0)}s] ${why.join(' · ')}`);
}
for (const way of CONTROL) for (const v of arg('speeds', '9,13,17').split(',').map(Number)) {
  await h.ev((q) => window.__RS.start(q), { id: 'control', way }); let e = 0; for (let k = 0; k < 30; k++) { await h.ev((q) => window.__RS.run(240, q), v); e = await h.ev(() => window.__RS.lens ? window.__RS.lens[window.__RS.lens.length - 1] - window.__RS.s : 0); if (e < 25) break; }
  console.log('· ביקורת בלי אירוע', JSON.stringify(way.to), v, JSON.stringify(await h.ev(() => { const X = window.__RS, T = window.__TC3D, o = { stuck: +X.maxStuck.toFixed(1), t: Math.round(X.t), block: X.block, show: !!T.roadShow }; T.input.clear(); T.api('missions').abort(); T.stepOnly(30); T.api('vehicles').despawn(X.vid); return o; })));
}
// שמירה נטענת באמצע אירוע: בלי שגיאות, והאירוע מתפנה
if (!only.length || only.includes('load')) {
  const c = CASES[0]; const e0 = h.errors.length;
  if (c) { await h.ev((q) => window.__RS.start(q), c); let r = 'time'; for (let k = 0; k < 20 && r !== 'born'; k++) r = await h.ev(() => window.__RS.run(240, 14)); const dead = await h.ev(() => { const T = window.__TC3D, S = T.roadShow; T.input.clear(); T.save('rs'); T.load('rs'); T.stepOnly(60); T.api('missions').abort(); T.api('player').teleport(3200, 3200, 0); T.stepOnly(200); return !S || S.dead(); }); const er = h.errors.slice(e0); const ok = dead && !er.length; if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} טעינת שמירה באמצע אירוע: ${dead ? 'נוקה' : 'לא נוקה'} ${er.slice(0, 2).join(' | ')}`); }
}
await h.close();
process.exit(bad ? 1 : 0);
