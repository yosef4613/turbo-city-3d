// השלב של סיפור הכדורים (r9-sky; נטען לבד כמו כל sidestories/act_*.js).
//   sky_fly — { high, riding, down }: עולים לסל בשדה הכדורים, מגיעים לגובה high ונוחתים (או חוזרים לשדה). בסיפור הטיסה חינם.
const F = { x: 1632, z: 220 }, sky = (E) => E.api('sky');
const near = (E) => { const p = E.pos(); return !p.vid && Math.hypot(p.x - F.x, p.z - F.z) < 5; };
const busy = (E) => { const s = sky(E); return s && s.busy ? s.busy() : false; };
const sky_fly = {
  enter(M, s, st, E) { st.up = false; st.on = false; const S = sky(E); if (S && S.load) S.load(); },
  at(s, st, E) { return !busy(E) && near(E); },
  wantsInteract(M, s, st, E) { return sky_fly.at(s, st, E); },
  interact(M, s, st, E) { if (!sky_fly.at(s, st, E)) return false; const S = sky(E), m = S && S.main && S.main(); if (!m) return false; m.balloons().start({}); E.stepChanged(M); return true; },
  tick(M, s, st, E) {
    const S = sky(E), on = busy(E) === 'balloon'; if (on !== st.on) { st.on = on; E.stepChanged(M); }
    if (on) { const q = S.state(); if (q && !st.up && q.agl > (s.high || 60)) { st.up = true; E.stepChanged(M); } return null; }
    if (st.up && !busy(E)) return 'done'; return null;
  },
  target(M, s, st) { return st.on ? null : { x: F.x, z: F.z, radius: 4, label: 'הסל' }; },
  objective(M, s, st, E) { return st.on ? (st.up ? s.down : s.riding) : sky_fly.at(s, st, E) ? 'F — לעלות לסל' : s.objective; },
};
export const HANDLERS = { sky_fly };
