// m49 "נהג ליום אחד" (פרק 9, מכונה 169): הנהג של רכבת הנמל איבד את הקול. אליקים צועק את האיתותים, ויוסף נוהג.
//   m49_board — הקטר ליד הנמל: הנהג לוחש, ואליקים מתרגם · m49_drive — רמזור אדום, קהל סקרנים, עוד רמזור, ועצירה מתחת לעגורן
//   m49_horn  — העגורן מוריד את המכולה באמת, ואליקים מושך בחבל של הצופר
// בלי כישלון של המשימה: מי שעבר באדום או טס ליד הקהל חוזר לנקודה האחרונה. אחרי שתי פעמים הקטר בולם לבד והסלחנות גדלה.
import * as THREE from 'three';
import { clamp, headingOf } from './ch56_kit.js';
import { tools, glow, seen, pic } from './st9_kit.js';
import { createRig, freightOf } from '../jobs/careers/loco_rig.js';
import { paintedGeo, paintMat } from '../jobs/careers/crowd.js';

export const SIG1 = 236, SIG2 = 580, FOLK = [352, 430], LIMIT = 20, WAGON = 0;
const POINTS = [null, SIG1 + 14, FOLK[1] + 14, SIG2 + 14]; // נקודות הביניים (הקצה הקדמי של הקטר)

// ---------- רמזור מסילה ----------
let SG = null;
export function signal(k, F, s, side = 1) {
  SG = SG || paintedGeo([[0.16, 4.6, 0.16, 0, 2.3, 0, '#8c9398'], [0.62, 1.5, 0.3, 0, 4.4, 0, '#15181b'], [0.9, 0.12, 0.5, 0, 0.06, 0, '#59636a'], [0.34, 0.24, 0.05, 0, 3.45, 0.02, '#f2efe6']]);
  const q = F.drive.point(s), o = new THREE.Group(), post = new THREE.Mesh(SG, paintMat()); o.add(post); const lamps = [['#ff3a28', 4.87], ['#ffb62e', 4.4], ['#3fe07f', 3.93]].map(([c, y]) => {
    const m = new THREE.MeshBasicMaterial({ color: 0x22272a }), b = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), m); b.position.set(0, y, 0.156); b.userData.free = true; m.userData = {}; o.add(b); const gl = glow(c, 2.6, 0); gl.position.set(0, y, 0.3); o.add(gl); return { m, gl, c: new THREE.Color(c) }; });
  o.position.set(q.x - q.tz * 3.1 * side, k.ground(q.x - q.tz * 3.1 * side, q.z + q.tx * 3.1 * side), q.z + q.tx * 3.1 * side); o.rotation.y = Math.atan2(-q.tx, -q.tz); k.add(o); // הפנים אל הרכבת המתקרבת
  let is = ''; const S = { s, get is() { return is; }, set(c) { if (c === is) return; is = c; lamps.forEach((L, i) => { const v = ['red', 'yellow', 'green'][i] === c; L.m.color.set(v ? L.c : 0x22272a); L.gl.material.opacity = v ? 0.85 : 0; }); } };
  k.onDispose(() => { for (const L of lamps) { L.m.dispose(); L.gl.material.dispose(); } }); S.set('red'); return S;
}
const side = (F, s, lat) => { const q = F.drive.point(s); return { x: q.x - q.tz * lat, z: q.z + q.tx * lat, tx: q.tx, tz: q.tz, y: q.y }; };

// ================= ליד הקטר =================
function boardStage(k) {
  const { E, s, st } = k, T = tools(k); let rig = null, mode = 'go', boss = null;
  function boot() {
    rig = createRig(E, { at: 'port', i: 1 }); if (!rig) return; rig.D.fill(4); k.onDispose(() => rig.dispose()); st.phase = 'go';
    k.after(0.1, () => { const L = rig.ladder(-1); boss = { x: L.x, z: L.z }; k.npc('ch9_loco', { x: L.x - 1.2, z: L.z + 0.6, h: headingOf(1, 0.8) }, { look: 'driver' }); k.npc('elyakim', { x: L.x + 1.1, z: L.z + 1.2, h: Math.PI }); k.npc('yoni', { x: L.x + 2.3, z: L.z + 1.0, h: Math.PI }); k.npc('yaakov', { x: L.x - 0.2, z: L.z + 2.4, h: 0 }); k.dirty(); });
  }
  return {
    tick() {
      if (!rig) { boot(); if (!rig) return 'done'; }
      if (!boss) return 'hold'; const p = E.pos(), d = Math.hypot(p.x - boss.x, p.z - boss.z);
      if (mode === 'go' && !p.vid && d < 5) { mode = 'talk'; st.phase = 'talk'; T.hint([], null); k.dialogue(s.lines, { then: () => { mode = 'done'; } }); }
      return mode === 'done' ? 'done' : 'hold';
    },
    target: () => (boss && mode === 'go' ? { x: boss.x, z: boss.z, radius: 4, label: 'הקטר' } : undefined),
    objective: () => (mode === 'go' ? (E.pos().vid ? 'צא מהרכב (E), ולך אל הקטר' : 'לך אל הנהג, ליד הקטר') : 'הנהג איבד את הקול'),
    debug: () => ({ mode, boss }),
  };
}

// ================= הנסיעה =================
function driveStage(k) {
  const { E, s, st } = k, T = tools(k); let rig = null, F = null, mode = 'climb', cp = 0, S1 = null, S2 = null, folk = null, bad = 0, wait = 0, hot = 0, nearT = 0, tol = 1.2, told = '', lift = 0, greet = false, worker = null, back = 0, dockS = 0;
  const ease = () => bad >= 2;
  function boot() {
    F = freightOf(E); if (!F) return false; const d = st.stgData || {}; cp = d.cp | 0; bad = d.bad | 0; if (d.m === 'horn') mode = 'horn';
    rig = createRig(E, cp ? { at: POINTS[cp] } : { at: 'port', i: 1 }); if (!rig) return false; rig.D.fill(4); k.onDispose(() => rig.dispose());
    S1 = signal(k, F, SIG1); S2 = signal(k, F, SIG2); if (cp >= 1) S1.set('green'); if (cp >= 3) S2.set('green');
    // הסקרנים: משני צדי הפסים בעיקול, מאחורי סרט
    const C = (folk = k.crowd(40)); for (let i = 0; i < 26; i++) { const a = side(F, FOLK[0] + 8 + ((i * 2.7) % 62), (i % 2 ? 1 : -1) * (4.3 + (i % 3) * 0.8)), q = F.drive.point(FOLK[0] + 8 + ((i * 2.7) % 62)); C.add({ x: a.x, z: a.z, h: headingOf(q.x - a.x, q.z - a.z), kind: i % 3 === 0 ? 'kid' : i % 3 === 1 ? 'man' : 'bochur' }); } C.cheer = 0.25;
    { const y = side(F, F.drive.B.s + 30, 6.4); k.npc('yoni', { x: y.x, z: y.z, h: headingOf(-y.tx, -y.tz) }); const y2 = side(F, F.drive.B.s + 31.2, 6.9); k.npc('yaakov', { x: y2.x, z: y2.z, h: headingOf(-y2.tx, -y2.tz) }); }
    { const w = side(F, SIG2 + 9, 5.5); worker = { a: w, b: side(F, SIG2 + 9, -5.5) }; k.npc('ch9_w2', { x: w.x, z: w.z, h: headingOf(worker.b.x - w.x, worker.b.z - w.z) }, { look: 'worker' }); }
    dockS = F.drive.dock('air', WAGON, tol); if (cp || mode === 'horn') aboard(); else st.phase = 'climb'; if (mode === 'horn') { rig.D.put('air', WAGON); docked(); }
    return true;
  }
  function aboard() { if (E.pos().vid) k.P.exit(true); try { E.api('ui').closeBrief(); } catch { /* */ } rig.mate('elyakim'); rig.ride(true); if (mode !== 'horn') { mode = 'drive'; st.phase = 'c' + cp; } T.hint([], null); if (!cp) T.say('go'); k.dirty(); }
  const reach = (n) => { if (n <= cp) return; cp = n; st.phase = 'c' + cp; k.dirty(); };
  // חזרה לנקודה האחרונה: החשכה קצרה, ושורה
  function oops(why) { if (back) return; back = 1; bad++; rig.lock(true); T.blink(() => { rig.D.put(cp ? POINTS[cp] : 'port', 1); if (cp < 1) S1.set('red'); if (cp < 3) S2.set('red'); wait = hot = 0; rig.lock(false); back = 0; told = ''; k.note((why === 'ran' ? 'זה היה אדום. ' : 'מהר מדי ליד אנשים. ') + (ease() ? 'ממשיכים מאותו מקום, ועכשיו הקטר עוזר לבלום' : 'ממשיכים מאותו מקום')); k.dirty(); }, 420); }
  function light(S, n, x) { // רמזור אדום: עוצרים לפניו, מחכים, והוא מתחלף
    const d = S.s - x; if (S.is === 'green') return; const v = Math.abs(rig.D.state().v);
    if (d < 60 && told !== 'r' + n) { told = 'r' + n; if (!k.busy()) T.say('brake'); }
    if (d < -0.5) { oops('ran'); return; }
    if (d < 32 && v < 0.25) { if (n === 2 && !wait) k.walk('ch9_w2', [worker.b], { speed: 1.5 }); wait += 1 / 60; if (wait > (n === 2 ? 6.5 : 3)) { wait = 0; S.set('green'); k.sound('ding'); reach(n === 1 ? 1 : 3); } } else if (v > 0.25) wait = 0;
  }
  function docked() { mode = 'lift'; lift = 0; st.phase = 'lift'; rig.lock(true); T.hint([], null); k.cinema(true); k.sound('clank'); T.say('spot');
    const c = F.drive.point(F.drive.B.s), lat = F.drive.B.stack || 1, y = c.y; let t = 0, w0 = -1;
    rig.film((dt) => { t += dt; const e = clamp(t / 9), q = 1 - (1 - e) * (1 - e); return { x: c.x - c.tz * -13 * lat + c.tx * (13 - q * 6), y: y + 3.2 + q * 2.6, z: c.z + c.tx * -13 * lat + c.tz * (13 - q * 6), lx: c.x - c.tz * 1.5 * lat, ly: y + 3 + q * 1.6, lz: c.z + c.tx * 1.5 * lat, fov: 56 }; }); void w0; k.dirty(); }
  // הרגע: אליקים מושך בחבל
  function pull() {
    mode = 'pull'; st.phase = 'horn'; k.after(0.1, () => { rig.mate('elyakim', [-0.62, 2.2, -4.72], 0.5); });
    rig.film(() => { const p = rig.W(-0.86, 3.5, -6.2), x = p.x, y = p.y, z = p.z, l = rig.W(-0.42, 3.22, -4.6); return { x, y, z, lx: l.x, ly: l.y, lz: l.z, fov: 56 }; });
    k.dialogue(T.lines('horn'), { cam: false, cine: false, lock: false, then: () => {
      if (k.N && k.N.gesture) k.N.gesture('elyakim', 'open', 2.4); k.after(0.5, () => { rig.horn(2.4); folk.cheer = 1; k.after(1.4, outside); });
    } });
  }
  function outside() { let t = 0; const p = rig.pose(), px = p.x, py = p.y, pz = p.z, h = p.h; rig.film((dt) => { t += dt; const a = 9 + t * 1.6, lat = 6.5; return { x: px + Math.sin(h) * a + Math.cos(h) * -lat, y: py + 2.4 + t * 0.5, z: pz - Math.cos(h) * a + Math.sin(h) * -lat, lx: px + Math.sin(h) * 2, ly: py + 3, lz: pz - Math.cos(h) * 2, fov: 46 }; });
    k.after(1.6, () => rig.horn(0.9)); k.after(2.9, () => rig.horn(2.2)); const P9 = pic(k, 'm49'); k.after(3.4, () => P9.color()); k.after(3.2, () => k.dialogue(T.lines('reveal').concat(T.lines('end')), { cam: false, cine: false, lock: false, then: () => { mode = 'out'; T.blink(() => { rig.unmate('elyakim'); rig.film(null); rig.ride(false); k.cinema(false); const L = rig.ladder(-1); k.npc('elyakim', { x: L.x + 1.2, z: L.z, h: 0 }, { keep: true }); mode = 'done'; }); } })); }
  return {
    reopen: true,
    tick(dt) {
      if (!rig) { if (!boot()) return 'done'; return 'hold'; }
      if (mode === 'done') return 'done';
      if (mode === 'climb') { const p = E.pos(), L = rig.ladder(-1); T.hint(!p.vid && Math.hypot(p.x - L.x, p.z - L.z) < 4.5 ? ['F'] : [], 'לעלות לקטר'); if (p.vid || Math.hypot(p.x - L.x, p.z - L.z) >= 4.5) T.hint([], null); if (!k.get('elyakim')) k.npc('elyakim', { x: L.x + 1.2, z: L.z + 1, h: Math.PI }); return 'hold'; }
      const S = rig.D.state(), x = S.s;
      if (mode === 'lift') { rig.step(dt); lift += dt; if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); } if ((rig.D.want() !== WAGON && lift > 4 && lift < 60 && !k.busy()) || lift > 26) pull(); return 'hold'; }
      if (mode !== 'drive') { rig.step(dt); if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); } return 'hold'; }
      // אחרי שני כישלונות: הקטר בולם לבד לפני אדום וליד הקהל
      let ctl = null; if (ease() && !back) { const R = S1.is === 'red' ? S1 : S2.is === 'red' ? S2 : null, d = R ? R.s - 5 - x : 1e9, inF = x > FOLK[0] - 30 && x < FOLK[1]; if ((d > 0 && S.v * S.v > 2 * 0.9 * d) || (inF && S.kmh > LIMIT)) ctl = { thr: 0, brk: 1 }; }
      rig.step(dt, ctl); if (S.at === 'fr_air') { docked(); return 'hold'; }
      light(S1, 1, x); if (S1.is === 'green') light(S2, 2, x);
      // הקהל
      const inF = x > FOLK[0] && x < FOLK[1]; folk.face = rig.pose(); if (x > FOLK[0] - 110 && x < FOLK[0] - 20) { if (!k.busy()) T.say('slow'); }
      if (inF) { hot = S.kmh > LIMIT + (ease() ? 12 : 5) ? hot + dt : Math.max(0, hot - dt); if (hot > 1.7) { hot = 0; oops('fast'); } }
      if (rig.honking && Math.abs(x - 390) < 90 && !greet) { greet = true; folk.cheer = 1; k.after(4, () => { folk.cheer = 0.45; }); } if (x > FOLK[1] + 12) reach(2);
      // מתחת לעגורן
      const off = dockS - x; if (off < 75 && S2.is === 'green') { nearT += dt; const w = 1.2 + Math.min(2.4, Math.max(0, nearT - 30) * 0.05) + bad * 0.25; if (w - tol > 0.2) { tol = w; F.drive.dock('air', WAGON, tol); } if (off < -tol - 1 && Math.abs(S.v) < 0.3) T.say('over', null, 14); else if (off < 9 && off > tol + 0.2 && Math.abs(S.v) < 0.12 && !k.busy()) T.say('short', null, 14); }
      const R = S1.is !== 'green' ? S1 : S2.is !== 'green' ? S2 : null, dR = R ? R.s - x : 1e9;
      rig.board(dR < 110 ? { sig: dR < 60 ? R.is : 'yellow', limit: 0, title: `אדום בעוד ${Math.max(0, Math.round(dR))} מ׳`, sub: dR < 32 && S.kmh < 1 ? 'מחכים לירוק' : 'S — לבלום ולעצור לפניו' } : x > FOLK[0] - 70 && x < FOLK[1] ? { sig: 'green', limit: LIMIT, title: 'אנשים ליד הפסים', sub: 'H — לצפור להם' } : off < 90 ? { sig: 'green', limit: off < 40 ? 12 : 0, title: off < -tol ? 'עברנו. S — קצת אחורה' : `העגורן בעוד ${Math.max(0, off).toFixed(off < 14 ? 1 : 0)} מ׳`, sub: Math.abs(off) < tol ? 'עכשיו! S — לעצור' : 'הקרון הראשון, בדיוק מתחתיו', off, tol } : { sig: 'green', limit: 50, title: 'המסילה פנויה', sub: S.kmh < 2 ? 'W — גז' : 'C — להחליף מבט' });
      return 'hold';
    },
    interact() { if (rig && mode !== 'climb') return true; /* בקטר F לא שואל את מי שעומד ליד */ if (!rig || E.pos().vid) return false; const p = E.pos(), L = rig.ladder(-1); if (Math.hypot(p.x - L.x, p.z - L.z) > 5) return false; aboard(); return true; },
    target() { if (!rig) return undefined; if (mode === 'climb') { const L = rig.ladder(-1); return { x: L.x, z: L.z, radius: 3, label: 'הקטר' }; } return null; },
    objective: () => (mode === 'climb' ? 'F — עלה לקטר' : mode !== 'drive' ? 'בדיוק מתחת לעגורן' : cp === 0 ? 'W — גז. עצור לפני הרמזור האדום' : cp === 1 ? 'לאט ליד הקהל, ותצפור (H)' : cp === 2 ? 'עצור לפני הרמזור האדום' : 'עצור כשהקרון הראשון מתחת לעגורן'),
    save: () => (mode === 'climb' ? null : { cp, bad, m: ['lift', 'pull', 'out', 'done'].includes(mode) ? 'horn' : 'drive' }),
    exit() { T.hint([], null); },
    debug: () => ({ mode, cp, bad, horns: rig ? rig.horns() : 0, s: rig ? rig.D.state() : null, s1: S1 && S1.is, s2: S2 && S2.is, dockS, tol, rig }),
  };
}
export const STAGES = { m49_board: seen(boardStage), m49_drive: seen(driveStage) };
