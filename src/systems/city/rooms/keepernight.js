// המגדלור בלילה של "שומר האור" (r9-keeper): החדרים האמיתיים של lighthouse.js (המכונה, השעון, הפנס), ובאמצע שתי קומות רק ללילה הזה — מגורי השומר, והמפות והרדיו.
// מה שיש בכל קומה: keeper/floors/f*.js ({ storey?, furnish(K, L, mode), bind(R, c, L) → { sync(c), step(c, dt, t), light?(c) } }). ההיגיון: keeper/levels/l*.js.
// בלי הלילה הפעיל (צילום לתפריט) הכול נבנה במצב ההתחלה, בלי פעולות.
import base, { LH } from './lighthouse.js';
import { live } from '../keeper/live.js';
import { ARRIVE, NAMES, STOREY, TOWER, YS } from '../keeper/plan.js';
import { FLOORS } from '../keeper/floors/index.js';
import { PEOPLE } from '../keeper/people.js';

const LV = [0, 2, 3, 4, 5], mode = () => (live.run && live.run.G ? live.run.G.S.mode : 'medium'), bs = Object.fromEntries(base.storeys.map((s) => [s.id, s]));
const extra = (id, name, y, o) => ({ id, name, y, h: 4, horizon: 10, rooms: [{ id, name, r: [-4.3, LH.CZ - 4.3, 4.3, LH.CZ + 4.3], light: 0.8, dado: null, frameDark: true, ...o }], doors: [] });
export default () => {
  const F = {}, K0 = { ...LH, mode: 'medium' }; let cur = -1;
  const storeys = [bs.mech, extra('quarters', NAMES[2], YS[1], FLOORS[2] ? FLOORS[2].storey : {}), extra('charts', NAMES[3], YS[2], FLOORS[3] ? FLOORS[3].storey : {}), bs.clock, bs.lamp].map((s, i) => ({ ...s, y: YS[i], rooms: s.rooms.map((r) => ({ ...r })) }));
  const furnish = {}; TOWER.forEach((id, i) => { const n = LV[i], f = FLOORS[n]; furnish[id] = (K, R) => { K0.mode = mode(); if (base.furnish[id]) base.furnish[id](K, R); else shellOf(K); if (f && f.furnish) f.furnish(K, K0, K0.mode); if (LH.glows()) LH.glowProp(K, 'glowN_' + id); }; });
  function shellOf(K) { // קירות, קורות ומדרגות של הקומות הנוספות
    const f = K.R.id === 'quarters' ? FLOORS[2] : FLOORS[3], s = (f && f.shell) || {}; LH.octagon(K, 4.3, 4, { wall: s.wall || LH.STONED, base: LH.WOODD, pier: s.pier || LH.WOODD, pw: 0.24, cornice: LH.WOODD, beam: LH.WOODD });
    LH.hatch(K, LH.face(4.3, 225, 0.95), 0.74, Math.PI / 4); LH.spiral(K, LH.face(4.3, 135, 1.0), 4, { a0: -0.8, dir: -1, r: 0.82 });
  }
  return {
    id: 'keepernight', style: 'wood', storeys, furnish,
    people: () => (live.run ? [{ id: 'nati', look: PEOPLE.boy, room: 'mech', at: { x: 1.55, z: -3.55, yaw: -0.5, sit: true }, name: 'נתי', title: 'הנכד של זלמן', lines: ['סבא תמיד אומר: כשחשוך, מתחילים מהתה.', 'אני שומר על הדלת. ועל הפנס. ועל הסנדוויץ׳.', 'אתה חושב שהספינה רואה אותנו? אני רואה אותה.', 'סבא כותב פתקים לכל דבר. פעם מצאתי פתק: "לא לשכוח פתקים".'] }] : []),
    actions: () => {
      const run = live.run, A = []; if (!run) return A; const G = run.G;
      TOWER.forEach((id, si) => { const n = LV[si]; if (G.LEVELS[n]) for (const s of G.spots(n)) A.push({ id: s.id, room: id, at: s.at, r: s.r || 1.1, text: () => G.val(s.text), sub: () => G.val(s.sub) || '', when: () => G.S.lv === n && !G.ui.open && !G.busy && (!s.when || s.when(G.C(n))), run: () => { G.spotRun(s); } });
        const upAt = { mech: [-1.75, -2.75], lamp: null }[id] === undefined ? [1.55, -3.05] : { mech: [-1.75, -2.75], lamp: null }[id], dnAt = { mech: null, lamp: [1.35, -2.65] }[id] === undefined ? [-1.55, -2.95] : { mech: null, lamp: [1.35, -2.65] }[id];
        if (upAt && LV[si + 1]) A.push({ id: 'up' + si, room: id, at: upAt, r: 1.0, text: 'לעלות במדרגות', sub: NAMES[LV[si + 1]], when: () => !G.ui.open, run: (R) => { if (n && !G.done(n)) { const k = Object.values(G.LEVELS[n].puzzles).filter((p) => p.kind === 'main' && !G.S.solved[p.id]).length; G.snd.sfx('locked'); G.say(`השער של המדרגות נעול. נשארו ${k === 1 ? 'חידת חובה אחת' : k + ' חידות חובה'} בקומה הזאת.`); return; } if (!G.LEVELS[LV[si + 1]]) return; R.travel(ARRIVE[TOWER[si + 1]].up, si + 1, 'עולים…'); } });
        if (dnAt) A.push({ id: 'down' + si, room: id, at: dnAt, r: 0.95, text: 'לרדת במדרגות', sub: si === 1 ? 'חדר המכונה והיציאה' : NAMES[LV[si - 1]], when: () => !G.ui.open, run: (R) => R.travel(ARRIVE[TOWER[si - 1]].down, si - 1, 'יורדים…') }); });
      return A;
    },
    ambience: [{ id: 'waves', volume: 0.1 }, { id: 'wind', volume: 0.14 }, { id: 'rain', volume: 0.06 }],
    start(R) {
      base.start(R); const s = R.lh; s.busy = true; s.lit = false; s.watch = 1e9; R.mech.lamp(false); R.mech.lever(0); s.w = 0; s.v = 0; s.k = 0; cur = -1; for (const id of ['glow0', 'glow1']) { const o = R.props[id]; if (o && o.userData.y0 !== undefined) o.position.y = o.userData.y0; } /* הפנסים של החדרים דולקים גם בלילה הזה */ // המנגנון עומד, והעדשה כבויה. בלי לגעת בדגלים
      const run = live.run; R.keeperG = () => (live.run ? live.run.G : null); if (!run) return; run.entered(R); for (const n of [2, 3, 4, 5]) if (FLOORS[n] && run.G.LEVELS[n]) { const c = run.G.C(n), q = (F[n] = FLOORS[n].bind(R, c, K0)); run.G.LEVELS[n].sync = (x) => { if (F[n] === q) q.sync(x); }; run.G.LEVELS[n].step = (x, dt, t) => { if (F[n] === q && q.step) q.step(x, dt, t); }; q.sync(c); }
    },
    step(R, dt) {
      base.step(R, dt); const run = live.run; if (!run || !run.G) return; const si = R.st.si; if (si !== cur) { cur = si; if (LV[si]) run.enterLevel(LV[si]); else run.G.hud(); }
    },
    frame(R) {
      base.frame(R); const run = live.run, n = LV[R.st.si], f = F[n], L = (run && f && f.light && f.light(run.G.C(n))) || (n === 2 || n === 3 ? { k: 0.85 } : { k: 0.6 }), q = L.k; // אור פנסים חם; k — כמה מואר
      R.U.uLamp.value.setRGB(1.5 * q, 1.12 * q, 0.68 * q); if (R.lh.hemi) { R.lh.hemi.intensity = 1.5 * Math.min(1, 0.35 + q * 0.6); R.lh.hemi.color.setRGB(1, 0.9, 0.72); } if (R.lh.dirl) R.lh.dirl.intensity = 0.8 * q; if (R.lh.signs) R.lh.signs.color.setScalar(0.45 + 0.5 * q); R.U.uExp.value = Math.max(R.U.uExp.value, 0.9);
    },
    stop(R) { for (const n in F) { if (F[n].dispose) F[n].dispose(); delete F[n]; } if (live.run) live.run.left(R); if (base.stop) base.stop(R); },
  };
};
