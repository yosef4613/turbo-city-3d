// m54 "חלונות שנדלקים לבד" (פרק 9, מכונה 169): הפסקת חשמל בכל העיר.
//   m54_out  — ערב רגיל, ואז רובע אחרי רובע נכבה · m54_air — האקווריום: שלוש משאבות יד, עד שיש אוויר בכל המכלים
//   m54_grid — חדר הפיקוד: ששת המתגים האמיתיים. כל רובע שנדלק מושך כפול בשניות הראשונות, ולכן הסדר חשוב. אחרי כל מתג רואים אותו חוזר
// החושך עצמו — shared/grid.js (ערך אחיד אחד לחלונות, לפנסים ולשלטים). לא נשמר: הבמה מחשיכה בכניסה ומשחררת ביציאה, וטעינה תמיד עם חשמל.
import * as THREE from 'three';
import { clamp } from './ch56_kit.js';
import { tools, seen, NIGHT } from './st7_kit.js';
import { showMeter } from './ch34_kit.js';
import { paintedGeo } from '../jobs/careers/crowd.js';

const WHO = 'm54', gridOf = (k) => { try { return k.E.api('city').grid(); } catch { return null; } }, roomsOf = (k) => { try { return k.E.api('city').rooms(); } catch { return null; } };
/** מחזיק את העיר חשוכה כל עוד השלב פעיל. lit — הרובעים שכבר חזרו */
function dark(k, lit = []) { const G = gridOf(k); if (!G) return null; G.hold(WHO); for (let i = 0; i < 6; i++) G.set(i, lit.includes(i) ? 1 : 0, 0, WHO); k.onDispose(() => G.release(WHO)); return G; }
// מצלמות על הרובעים (x, גובה מעל הקרקע, z → לאן), לפי הסדר של המתגים
const VIEW = [
  { x: 1660, y: 105, z: 2120, lx: 2060, ly: 70, lz: 1500 }, { x: 1420, y: 48, z: 2110, lx: 1340, ly: 6, lz: 1780 }, { x: 640, y: 62, z: 1700, lx: 960, ly: 14, lz: 1430 },
  { x: 1010, y: 70, z: 2560, lx: 1330, ly: 8, lz: 2900 }, { x: 2560, y: 62, z: 1960, lx: 2880, ly: 4, lz: 2260 }, { x: 2990, y: 70, z: 1010, lx: 3260, ly: 40, lz: 700 },
];
const camOf = (k, i, u = 0) => { const v = VIEW[i], g = Math.max(0, k.ground(v.x, v.z)), dx = v.lx - v.x, dz = v.lz - v.z; return { x: v.x + dx * u * 0.1, y: g + v.y, z: v.z + dz * u * 0.1, lx: v.lx, ly: Math.max(0, k.ground(v.lx, v.lz)) + v.ly, lz: v.lz, fov: 58 }; };

// ================= החושך יורד =================
function outStage(k) {
  const { E, st, s } = k, T = tools(k); let t = -1, G = null, i = -1, over = false, stop = null, wait = 0; const ORDER = [5, 4, 0, 1, 2, 3], AT = [1.6, 3.0, 5.2, 7.4, 8.8, 9.8];
  return {
    tick(dt) {
      if (t < 0) { NIGHT(E); G = G || dark(k, [0, 1, 2, 3, 4, 5]); if (!G) return 'done'; k.lock(true); T.fade(true, 1); const h = E.tod(); if ((wait += dt) < 5 && h > 4 && h < 20.4) return 'hold'; /* השעון עוד רץ אל הערב: מחכים מאחורי מסך שחור */ t = 0; st.phase = 'out'; k.cinema(true); const a = camOf(k, 0), b = camOf(k, 0, 1); b.y += 26; stop = k.dolly(a, b, 9.6); k.after(0.5, () => T.fade(false, 700)); }
      t += dt; if ((k._al = (k._al || 0) + dt) > 1) { k._al = 0; k.alive(); if (!over) k.cinema(true); /* כרטיס הפתיחה של הפרק סוגר את הקולנוע */ } while (i < 5 && t > AT[i + 1]) { i++; G.set(ORDER[i], 0, ORDER[i] === 0 ? 1.9 : 1.1, WHO); k.sound(ORDER[i] === 0 ? 'thunder' : 'clank'); }
      if (t > 10.4 && !over) { over = true; if (stop) stop.stop(); const p = E.pos(); k.npc('yoni', { x: p.x + 1.7, z: p.z + 0.4, h: 0 }); k.npc('elyakim', { x: p.x + 1.0, z: p.z + 1.4, h: 0 }); k.cinema(false); k.cam(null); k.lock(false); k.dialogue(s.lines, { then: () => { t = 1e6; } }); }
      return t >= 1e6 ? 'done' : 'hold';
    },
    target: () => null, objective: () => 'האורות נכבים', debug: () => ({ mode: 'out', t }),
  };
}

// ================= האקווריום: משאבות יד =================
const PUMPS = [{ id: 'big', room: 'lobby', x: 4.6, z: -12.2, name: 'המכל הגדול' }, { id: 'sea', room: 'sea', x: 15.2, z: -4.2, name: 'דגי הים' }, { id: 'lake', room: 'lake', x: -15.4, z: -4.2, name: 'דגי האגם' }];
const ENOUGH = 0.72;
function airStage(k) {
  const { E, st } = k, T = tools(k), RM = roomsOf(k), door = RM && RM.door('aquarium'); let R = null, air = [0.34, 0.26, 0.3], mode = 'go', cur = -1, last = 0, arm = 0, own = [], G = null, bub = null, t = 0, crew = [], beat = 0, told = 0;
  { const d = st.stgData; if (d && d.air) { air = d.air.slice(0, 3); } }
  const here = () => !!R && RM.inside() && RM.building() === 'aquarium', inp = (a) => !!(E.input && E.input.down(a)), all = () => air.every((v) => v >= ENOUGH);
  function build() {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), base = paintedGeo([[0.62, 0.1, 0.62, 0, 0.05, 0, '#59636a'], [0.3, 0.72, 0.3, 0, 0.42, 0, '#e2603a'], [0.36, 0.08, 0.36, 0, 0.8, 0, '#f2c230'], [0.09, 0.09, 0.8, 0, 0.18, -0.5, '#2b3036'], [0.1, 0.34, 0.1, 0, 0.98, 0, '#8c9398']]), lev = paintedGeo([[1.25, 0.07, 0.07, 0, 0, 0, '#c8ccce'], [0.24, 0.09, 0.1, -0.56, 0, 0, '#23292e'], [0.24, 0.09, 0.1, 0.56, 0, 0, '#23292e']]); own.push(mat, base, lev);
    G = PUMPS.map((p) => { const g = new THREE.Group(), l = new THREE.Mesh(lev, mat); g.add(new THREE.Mesh(base, mat), l); l.position.y = 1.14; g.lever = l; R.add(g, { x: p.x, y: 0, z: p.z, yaw: 0, storey: 0, room: p.room }); return g; });
    // בועות: עולות מהמשאבה הפעילה
    const bg = new THREE.SphereGeometry(0.05, 7, 5), bm = new THREE.MeshBasicMaterial({ color: 0xcff6ff, transparent: true, opacity: 0.85 }); bub = new THREE.InstancedMesh(bg, bm, 60); bub.frustumCulled = false; bub.count = 0; bub.list = []; own.push(bg, bm, bub); R.add(bub, { x: 0, y: 0, z: 0, storey: 0 });
  }
  function entered(r) {
    R = r; crew = []; own = []; build(); R.power(false); mode = 'walk'; st.phase = 'walk'; T.say('in');
    PUMPS.forEach((p, i) => k.roomAction(R, { id: 'm54_p' + i, room: p.room, at: [p.x, p.z + 1.0], r: 1.8, first: true, text: () => `לשאוב אוויר: ${p.name}`, sub: () => `${Math.round(air[i] * 100)}%`, when: () => mode === 'walk' && air[i] < 0.97, run: () => grab(i) }));
    for (const [id, x, z] of [['elyakim', 1.4, -4.2], ['yoni', -1.4, -4.6]]) r.addPerson({ id: 'p_' + id, char: id, room: 'lobby', at: [x, z, 0] }).then((P) => { if (P) crew.push(P); }); k.dirty();
  }
  function grab(i) { cur = i; mode = 'pump'; st.phase = 'pump'; last = 0; R.locked = true; const p = PUMPS[i]; R.move({ x: p.x, z: p.z + 0.62, yaw: 0 }, 0); R.shot({ x: p.x + 1.7, y: 1.9, z: p.z + 2.9, fov: 58 }, { x: p.x - 0.2, y: 1.15, z: p.z - 0.9 }, 1e6); T.say('pump'); if (crew[i % 2]) crew[i % 2].stand({ x: p.x - 1.3, z: p.z + 0.5, yaw: 0.9 }); k.dirty(); }
  function letGo() { mode = 'walk'; st.phase = 'walk'; cur = -1; R.locked = false; R.shot({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 0); showMeter('air9', null); k.dirty(); }
  const nextP = () => { let b = -1; air.forEach((v, i) => { if (v < ENOUGH && (b < 0 || v < air[b])) b = i; }); return b; }, M4 = new THREE.Matrix4();
  return {
    reopen: true,
    enter() { NIGHT(E); dark(k); const off = RM && RM.onEnter ? RM.onEnter('aquarium', entered) : null; k.onDispose(() => { if (typeof off === 'function') off(); showMeter('air9', null); if (here()) { R.power(true); R.locked = false; R.goal = null; R.shot({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 0); for (const g of G || []) g.visible = false; if (bub) bub.visible = false; } for (const o of own.splice(0)) o.dispose(); }); st.phase = 'go'; },
    tick(dt) {
      if (mode === 'done' || !door) return 'done'; t += dt;
      if (!here()) { if (R) { R = null; cur = -1; mode = 'go'; st.phase = 'go'; showMeter('air9', null); k.dirty(); } return 'hold'; }
      if (mode === 'talk') return 'hold';
      for (let i = 0; i < 3; i++) if (i !== cur) air[i] = Math.max(0.08, air[i] - dt * (air[i] > ENOUGH ? 0.0022 : 0.0045));
      if (mode === 'pump') {
        const a = inp('left') ? -1 : inp('right') ? 1 : 0; beat += dt; if (a && a !== last) { const good = last === 0 || beat > 0.16; last = a; beat = 0; if (good) { air[cur] = Math.min(1, air[cur] + 0.045); R.sfx('plop', { volume: 0.35 }); for (let i = 0; i < 5; i++) if (bub.list.length < 60) bub.list.push({ x: PUMPS[cur].x + (Math.random() - 0.5) * 1.6, y: 1.0 + Math.random() * 0.2, z: PUMPS[cur].z - 1.35 - Math.random() * 0.25, v: 0.6 + Math.random() * 0.5, k: 0.5 + Math.random() }); } }
        arm += clamp(last * 0.4 - arm, -dt * 5, dt * 5); G[cur].lever.rotation.z = -arm;
        showMeter('air9', { label: `אוויר · ${PUMPS[cur].name}`, k: air[cur], color: air[cur] >= ENOUGH ? '#5cc87a' : '#59c8ff', hint: air[cur] >= ENOUGH ? 'מספיק. F — לעזוב' : '← → ← → לסירוגין · F — לעזוב' });
        if (air[cur] >= 0.97 || (E.input && E.input.pressed('action') && t > 0.4 && beat > 0.05)) { if (E.input) E.input.consume('action'); if (air[cur] >= ENOUGH) { R.sfx('ding'); if (!told++) T.say('one'); } letGo(); }
      }
      { let n = 0; for (const b of bub.list.slice()) { b.y += b.v * dt; b.x += Math.sin(b.y * 9) * dt * 0.1; if (b.y > 2.6) { bub.list.splice(bub.list.indexOf(b), 1); continue; } M4.makeScale(b.k, b.k, b.k).setPosition(b.x, b.y, b.z); bub.setMatrixAt(n++, M4); } bub.count = n; bub.instanceMatrix.needsUpdate = true; }
      const n = nextP(); if (n >= 0) { const p = PUMPS[n]; R.goal = mode === 'walk' ? { x: p.x, z: p.z + 1.0, storey: 0, label: p.name } : null; } else if (mode === 'walk') { mode = 'talk'; R.goal = null; k.after(0.4, () => k.dialogue(T.lines('done'), { cam: false, lock: false, then: () => { mode = 'done'; } })); }
      return 'hold';
    },
    target: () => (here() || !door ? null : { x: door.x, z: door.z, radius: 2.5, label: 'האקווריום' }),
    objective: () => (!here() ? 'היכנס לאקווריום. הדגים בלי אוויר' : mode === 'pump' ? 'שאב: ימינה ושמאלה לסירוגין' : `תן אוויר לשלושת המכלים · ${air.map((v) => Math.round(v * 100) + '%').join(' · ')}`),
    save: () => ({ air: air.map((v) => +v.toFixed(2)) }), exit() { T.hint([], null); },
    debug: () => ({ mode, air, cur, inn: here(), next: nextP(), at: nextP() >= 0 ? { x: PUMPS[nextP()].x, z: PUMPS[nextP()].z + 1.0 } : null, last }),
  };
}

// ================= חדר הפיקוד =================
const KW = [40, 25, 20, 35, 30, 15], NAME = ['מרכז העסקים', 'העיר העתיקה', 'המרינה', 'הנמל והשדה', 'הפרברים', 'הגבעות'], CAP0 = 60, CAP1 = 180, SURGE = 4.5;
/** מתג שכדאי להדליק עכשיו (רמז): המרינה, הטורבינה, ואז מהגדול לקטן */
export const best = (on, cap) => (!on[2] ? 2 : cap < CAP1 ? 'valve' : [0, 3, 4, 1, 5].find((i) => !on[i]) ?? -1);
function gridStage(k) {
  const { E, st } = k, T = tools(k), RM = roomsOf(k), door = RM && RM.door('power'); let R = null, P = null, mode = 'go', on = [0, 0, 0, 0, 0, 0], surge = [0, 0, 0, 0, 0, 0], cap = CAP0, trips = 0, G = null, film = null, calm = 0, all = 0, fails = 0;
  { const d = st.stgData; if (d) { if (d.on) on = d.on.slice(0, 6); if (d.cap) cap = d.cap; trips = d.trips | 0; } }
  const here = () => !!R && RM.inside() && RM.building() === 'power', load = () => on.reduce((a, q, i) => a + (q ? KW[i] * (1 + (surge[i] > 0 ? Math.min(1, surge[i] / 1.2) : 0)) : 0), 0) | 0;
  // יוצאים במצלמה אל העיר, ורואים את הרובע נדלק (או את כולם נכבים). העולם שבחוץ מצויר במקום החדר — ואז חוזרים
  const over = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 58 };
  function outside(cam, sec, then) { R.locked = true; film = { cam, t: 0, sec, then }; try { E.api('render').setInterior(0); } catch { /* */ } k.cinema(true); }
  k.onFrame((dt) => { if (!film) return; film.t += dt; Object.assign(over, film.cam(film.t / film.sec, film.t)); try { E.api('render').setCameraOverride(over); } catch { /* */ } });
  function inside() { const f = film; film = null; try { E.api('render').setCameraOverride(null); if (here()) E.api('render').setInterior(RM.layer); } catch { /* */ } k.cinema(false); if (here()) R.locked = false; if (f && f.then) f.then(); }
  function flip(i) {
    if (film || mode !== 'play') return; R.sfx('clank', { volume: 0.5 });
    if (on[i]) { on[i] = 0; surge[i] = 0; P.on[i] = 0; P.show(); G.set(i, 0, 0.6, WHO); k.dirty(); return; }
    on[i] = 1; surge[i] = SURGE; P.on[i] = 1; P.show(); const l = on.reduce((a, q, j) => a + (q ? KW[j] * (surge[j] > 0 ? 2 : 1) : 0), 0);
    if (l > cap) { trip(); return; } st.phase = 'n' + on.filter(Boolean).length; k.dirty();
    if (on.every(Boolean)) { finale(i); return; }
    outside((u) => camOf(k, i, u), 3.6, () => { if (i === 2 && cap < CAP1) T.say('water'); else T.say('back' + on.filter(Boolean).length); }); k.after(0.5, () => { G.set(i, 1, 2.3, WHO); k.sound('ding'); });
  }
  function trip() { // עומס יתר: הכול נופל שוב. הטורבינה נשארת
    trips++; const was = on.slice(); mode = 'trip'; st.phase = 'trip'; R.sfx('thunder', { volume: 0.5 }); R.power(false); P.dark = 2.6;
    k.after(0.9, () => { outside((u) => { const c = camOf(k, 0, u); c.y += 20; return c; }, 2.6, () => { on = [0, 0, 0, 0, 0, 0]; surge = [0, 0, 0, 0, 0, 0]; P.on = [0, 0, 0, 0, 0, 0]; P.dark = 0; P.show(); R.power(true); mode = 'play'; st.phase = 'n0'; T.say(trips >= 2 ? 'hint' : 'trip', null, 3); k.dirty(); }); k.after(0.5, () => { for (let i = 0; i < 6; i++) if (was[i]) G.set(i, 0, 0.7, WHO); }); });
  }
  function valve() { if (cap >= CAP1) return; if (!on[2]) { R.sfx('clank', { volume: 0.4 }); T.say('dry', null, 8); return; } P.val = 1.6; P.vt = 9; R.sfx('ratchet', { volume: 0.5 }); R.after(1.7, () => { cap = CAP1; P.cap = CAP1; R.sfx('engine', { volume: 0.3, rate: 0.7 }); T.say('turbine'); st.phase = 't' + on.filter(Boolean).length; k.dirty(); }); }
  function finale(i) { // הרובע האחרון, ואז כל העיר
    mode = 'end'; st.phase = 'end'; k.after(0.4, () => G.set(i, 1, 2.0, WHO)); R.power(true);
    outside((u, t) => { if (t < 3.4) return camOf(k, i, t / 3.4); const a = -2.45 + (t - 3.4) * 0.05, r = 640 - (t - 3.4) * 7, x = 2030 + Math.sin(a) * r, z = 1640 - Math.cos(a) * r; return { x, y: 150 + (t - 3.4) * 5, z, lx: 2040, ly: 70, lz: 1620, fov: 60 }; }, 15.5, () => { mode = 'done'; });
    k.after(4.2, () => { k.sound('cheer'); k.say(T.lines('all'), 'scene'); });
  }
  function entered(r) {
    R = r; P = R.pw; if (!P) return; P.on = on.slice(); P.cap = cap; P.dark = 0; P.vt = P.v = cap >= CAP1 ? 9 : 0.5; P.k = on.slice(); P.load = load; P.flip = flip; P.turn = valve; P.show(); mode = 'play'; st.phase = 'n' + on.filter(Boolean).length;
    for (const [id, x, z] of [['elyakim', 0.9, -15.9], ['yoni', -0.8, -16.2]]) r.addPerson({ id: 'g_' + id, char: id, room: 'control', at: [x, z, 0] }); T.say('in'); k.dirty();
  }
  return {
    reopen: true,
    enter() { NIGHT(E); G = dark(k, on.map((q, i) => (q ? i : -1)).filter((q) => q >= 0)); const off = RM && RM.onEnter ? RM.onEnter('power', entered) : null; k.onDispose(() => { if (typeof off === 'function') off(); if (film) { film = null; try { E.api('render').setCameraOverride(null); E.api('render').setInterior(RM.inside() ? RM.layer : 0); } catch { /* */ } } if (here()) { R.locked = false; R.goal = null; R.power(true); } }); st.phase = 'go'; },
    tick(dt) {
      if (mode === 'done' || !door) return 'done';
      if (film && film.t >= film.sec) inside(); if ((k._al = (k._al || 0) + dt) > 4 && film) { k._al = 0; k.alive(); }
      if (!here()) { if (R) { R = null; P = null; if (mode !== 'end') { mode = 'go'; st.phase = 'go'; } k.dirty(); } return 'hold'; }
      for (let i = 0; i < 6; i++) if (surge[i] > 0 && (!film || film.t > 2.4)) surge[i] = Math.max(0, surge[i] - dt);
      if (mode === 'play' && !film) { const b = best(on, cap), show = trips >= 2 || (calm += dt) > 45; R.goal = show && b !== -1 ? (b === 'valve' ? { x: 9.4, z: -12.4, storey: 0, label: 'השסתום של הטורבינה' } : { x: -4.75 + b * 1.9, z: -17.5, storey: 0, label: NAME[b] }) : b === 'valve' ? { x: 9.4, z: -12.4, storey: 0, label: 'השסתום של הטורבינה' } : { x: 0, z: -16.4, storey: 0, label: 'המתגים' }; }
      return 'hold';
    },
    target: () => (here() || !door ? null : { x: door.x, z: door.z, radius: 2.5, label: 'חברת החשמל' }),
    objective: () => { if (!here()) return 'סע בעיר החשוכה אל חברת החשמל'; if (mode === 'trip') return 'עומס יתר!'; const n = on.filter(Boolean).length; return cap < CAP1 && on[2] ? 'המים חזרו. פתח את השסתום של הטורבינה' : `החזר את הרובעים · ${n} מתוך 6 · עומס ${load()} מתוך ${cap}`; },
    save: () => (mode === 'end' ? { on: [1, 1, 1, 1, 1, 0], cap: CAP1, trips } : { on, cap, trips }), exit() { T.hint([], null); },
    debug: () => ({ mode, on, cap, load: load(), trips, best: best(on, cap), film: !!film, inn: here(), surge: Math.max(...surge) }),
  };
}
export const STAGES = { m54_out: seen(outStage), m54_air: seen(airStage), m54_grid: seen(gridStage) };
