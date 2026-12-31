// m50 "מים שעומדים" (פרק 9, מכונה 169): ערב, קהל, שידור חי. המופע של מגדל הרקיע מתחיל, והמחשב שלו מת. שבתאי מחבר לוח ישן עם ארבעה מקשים,
// ויוסף מנגן את המים בזמן אמת, על מנגינה של המשחק. טעות לא פוסלת: המים עונים אחרת, והקהל צוחק.
//   m50_dark — הקהל, מרדכי באוויר, והמופע נעצר באמצע · m50_play — מחברים ארבעה כבלים, ומנגנים · אחר כך הלוח נשאר ליד האגם (הדגל fountain_keys)
// המים, המוזיקה והסימנים — city/skytower/show.js · live ו-keys.js.
import { clamp, headingOf, isLow } from './ch56_kit.js';
import { tools, seen, NIGHT, pic } from './st9_kit.js';
import { SKY, toWorld, headingOf as hd } from '../../city/skytower/layout.js';

const V0 = SKY.view[1], at = (v, s, h) => { const [x, z] = toWorld(v, s); return { x, z, h: h ?? hd(0, -1) }; };
const TOWER = (k) => { try { return k.E.api('city').skytower(); } catch { return null; } };
const LAKE = at(0, 30), PLACE = at(0, V0 + 3.2), CABLES = [-1.05, -0.35, 0.35, 1.05];

function people(k, n) { // חצי עיגול על הטיילת, ומשני צדי האגם
  const C = k.crowd(170); if (C.list.length) return C; const low = isLow(k.E), N = Math.round(n * (low ? 0.65 : 1));
  for (let i = 0; i < N; i++) { const row = i % 6, a = ((i * 0.618) % 1) * 2 - 1, side = i % 5 === 4; const v = side ? (a > 0 ? 1 : -1) * (25.5 + (row % 3) * 1.1) : a * 15, s = side ? V0 - 12 - Math.abs(a) * 40 : V0 + 0.6 + row * 1.25 + (i % 3) * 0.2; if (!side && Math.abs(v) < 4.6 - row * 0.45) continue; const p = at(v, s); C.add({ x: p.x, z: p.z, h: headingOf(LAKE.x - p.x, LAKE.z - p.z), kind: i % 4 === 0 ? 'kid' : i % 7 === 3 ? 'elder' : i % 3 ? 'man' : 'bochur' }); }
  C.face = { x: LAKE.x, z: LAKE.z }; C.cheer = 0.2; return C;
}
function cast(k) { const y = at(-2.4, V0 - 0.2), e = at(1.35, V0 - 0.35), sh = at(3.0, V0 - 0.9), m = at(-4.2, V0 - 1.2); k.npc('yoni', y); k.npc('elyakim', e); k.npc('shabtai', { ...sh, h: headingOf(-1, 0.1) }); k.npc('mordechai', { ...m, h: hd(0.6, 1) }); }

function darkStage(k) {
  const { E, st, s } = k, T = tools(k); let mode = 'go', t = 0, C = null; const W = TOWER(k);
  return {
    enter() { NIGHT(E); if (W) W.hushShow(120); C = people(k, 34); cast(k); st.phase = 'go'; },
    tick(dt) {
      t += dt; const p = E.pos();
      if (mode === 'go' && !p.vid && Math.hypot(p.x - PLACE.x, p.z - PLACE.z) < 6) {
        mode = 'show'; st.phase = 'show'; k.lock(true); k.cinema(true); T.stand({ ...at(0.2, V0 + 0.6) }); if (W) { W.hushShow(0); W.startShow(0); } C.cheer = 0.5;
        const a = at(11, V0 + 9), l = at(0, 25), y = k.ground(PLACE.x, PLACE.z), b = at(5, V0 + 7); k.dolly({ x: a.x, y: y + 6, z: a.z, lx: l.x, ly: y + 12, lz: l.z, fov: 60 }, { x: b.x, y: y + 4, z: b.z, lx: l.x, ly: y + 9, lz: l.z, fov: 56 }, 9);
        k.after(9.2, () => { if (W) { W.killShow(); W.hushShow(600); } k.sound('clank'); C.cheer = 0; mode = 'dead'; st.phase = 'dead'; }); // באמצע הגל: הכול נופל
        k.after(11, () => { k.dialogue(s.lines, { wide: { x: at(3.4, V0 + 4.6).x, y: y + 2.2, z: at(3.4, V0 + 4.6).z, lx: at(0.6, V0 - 0.4).x, ly: y + 1.35, lz: at(0.6, V0 - 0.4).z, fov: 50 }, then: () => { T.fade(true, 500); k.after(0.7, () => { mode = 'done'; }); } }); });
      }
      if (mode !== 'go' && (k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      return mode === 'done' ? 'done' : 'hold';
    },
    exit() { if (W) W.killShow(); },
    target: () => (mode === 'go' ? { x: PLACE.x, z: PLACE.z, radius: 4, label: 'אגם המזרקות' } : null), objective: () => (mode === 'go' ? (E.pos().vid ? 'צא מהרכב (E), ולך אל הקהל' : 'לך אל שבתאי, ליד האגם') : 'שבתאי מנסה את המופע'), debug: () => ({ mode }),
  };
}

function playStage(k) {
  const { E, st } = k, T = tools(k), W = TOWER(k), K = W && W.keys && W.keys(); let mode = 'wire', n = 0, C = null, hold = null, bad = 0, last = '', runT = 0, hot = 0, res = null; const y = () => k.ground(PLACE.x, PLACE.z);
  { const d = st.stgData; if (d) { n = clamp(d.n | 0, 0, 4); bad = d.bad | 0; } }
  const lastAt = (S) => { const q = S.chart.find((o) => o.i === 3); return q ? q.t : 999; };
  const spot = () => { const q = at(CABLES[n] * 1.0, V0 - 0.55); return q; };
  function wire() { if (n >= 4) { mode = 'ready'; st.phase = 'ready'; T.say('teach'); k.dirty(); return; } const q = spot(); hold = k.holdF({ at: q, r: 1.7, sec: 1.1, label: ['לחבר את הכבל הכחול — גל', 'לחבר את הצהוב — קשתות', 'לחבר את הסגול — עמודים', 'לחבר את הכתום — שיא'][n], pose: 'work', onDone() { n++; k.sound('clank'); if (W) W.hushShow(600); C.cheer = 0.15 + n * 0.1; st.phase = 'w' + n; wire(); } }); k.dirty(); }
  function begin() {
    mode = 'play'; st.phase = 'play'; T.hint([], null); T.stand({ x: K.DESK.sx, z: K.DESK.sz, h: K.DESK.h }); k.cinema(true); k.lock(true); hot = 0; runT = 0; last = '';
    K.start({ seed: 7, len: 72, dense: bad ? 1 : 1 + 0, exit: false, keepLock: true, last: true, onHit(i, how) { if (how === 'hit') hot = Math.min(1, hot + 0.12); if (how === 'other' && !k.busy() && k.t - (k._ot || -99) > 16) { k._ot = k.t; T.say('miss'); } k.pose('type', {}); }, onEnd(r) { res = r; finale(); } }); T.say('start');
  }
  function finale() { // הכול נרגע, הקהל, ואליקים
    mode = 'end'; st.phase = 'end'; C.cheer = 1; k.sound('cheer'); k.pose(null); const c = at(4.2, V0 + 3.2), l = at(0.5, V0 - 0.5), Y = y();
    k.after(0.2, () => { k.cinema(true); k.lock(true); T.hold({ x: c.x, y: Y + 2.0, z: c.z, lx: l.x, ly: Y + 1.35, lz: l.z, fov: 46 }); });
    const P9 = pic(k, 'm50'); k.after(7.5, () => P9.color());
    k.after(2.2, () => { C.cheer = 0.45; k.dialogue(T.lines('after').concat(T.lines('reveal'), T.lines('end')), { wide: { x: c.x, y: Y + 2.0, z: c.z, lx: l.x, ly: Y + 1.35, lz: l.z, fov: 46 }, then: () => { E.setFlag('fountain_keys', true); mode = 'done'; } }); });
  }
  return {
    reopen: true,
    enter() { NIGHT(E); T.fade(true, 1); k.after(1.0, () => T.fade(false, 800)); /* שבע דקות אחרי: הקהל כבר כאן */ if (!K) return; try { E.api('ui').closeBrief(); } catch { /* */ } W.killShow(); W.hushShow(900); K.desk(true); C = people(k, 190); cast(k); k.onDispose(() => { K.stop(true); K.desk(false); W.hushShow(30); }); st.phase = 'w' + n; wire(); },
    tick(dt) {
      if (!K || mode === 'done') return 'done';
      if (mode === 'play') {
        runT += dt; const S = K.state(); if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); } if (S) { C.cheer = clamp(S.heat * 0.9); C.party = { b: S.t / 0.73, sway: 0.25 + S.heat * 0.35, clap: S.heat * 0.35, hop: S.heat > 0.8 ? 0.6 : 0 }; for (const [q, at2] of [['good', S.hit > 7 ? 16 : 30], ['build', 42], ['climax', lastAt(S) - 3]]) if (S.t > at2 && !T.said(q) && !k.busy()) T.say(q); } hot = Math.max(0, hot - dt * 0.05);
      } else if (C) C.party = null;
      if (mode === 'end' && (k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      return 'hold';
    },
    interact() { if (mode === 'play' || mode === 'end') return true; const p = E.pos(); if (p.vid) return false; if (mode === 'wire' && hold) return hold.press(); if (mode === 'ready' && Math.hypot(p.x - K.DESK.sx, p.z - K.DESK.sz) < 2.4) { begin(); return true; } return false; },
    target: () => (mode === 'wire' ? { ...spot(), radius: 1.6, label: 'הלוח הישן' } : mode === 'ready' ? { x: K.DESK.sx, z: K.DESK.sz, radius: 1.8, label: 'ארבעה מקשים' } : null),
    objective: () => (mode === 'wire' ? (hold && hold.objective()) || `חבר את הכבלים ללוח · ${n} מתוך 4` : mode === 'ready' ? 'F — לנגן את המים' : mode === 'play' ? 'חצים: לחץ כשהסימן מגיע לעיגול' : 'המים עומדים'),
    save: () => ({ n, bad }), exit() { T.hint([], null); k.pose(null); },
    debug: () => ({ mode, n, near: hold && hold.near(), S: K && K.state(), spot: mode === 'wire' ? spot() : K && { x: K.DESK.sx, z: K.DESK.sz } }),
  };
}
export const STAGES = { m50_dark: seen(darkStage), m50_play: seen(playStage) };
