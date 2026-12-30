// השלבים של סיפורי הפארק (r8-park; נטענים לבד כמו כל sidestories/act_*.js). הפארק עצמו — city/funpark (city.api.funpark()).
//   park_work — { spots: [{ at: {x,z}, r?, text, sec, pose, sfx?, story?, say? }], start?: story, coupons?: כרטיסי חינם בסוף }: הולכים מנקודה לנקודה, F, ורואים את יוסף עובד
//   park_ride — { ride: 'wheel', lines?, high? }: עולים על המתקן; השורות נאמרות כשמגיעים לגובה high. נגמר כשיורדים
//   park_show — { sec }: מופע זיקוקים; נגמר יחד איתו
const park = (E) => { const C = E.api('city'); return C && C.funpark ? C.funpark() : null; };
const near = (E, q, r) => { const p = E.pos(); return !p.vid && Math.hypot(p.x - q.x, p.z - q.z) < r; };

const park_work = {
  enter(M, s, st, E) { st.i = 0; st.t = 0; st.busy = false; st.say = false; const K = park(E); if (K && s.start) K.story(s.start); },
  cur: (s, st) => s.spots[st.i] || null,
  wantsInteract(M, s, st, E) { const q = park_work.cur(s, st); return !!q && !st.busy && !st.say && near(E, q.at, q.r || 2); },
  interact(M, s, st, E) {
    const q = park_work.cur(s, st); if (!q || st.busy || st.say || !near(E, q.at, q.r || 2)) return false;
    st.busy = true; st.t = q.sec || 2; E.api('player').setAction(q.pose || 'work', {}); if (q.sfx) E.api('audio').play(q.sfx, { volume: 0.7 }); E.stepChanged(M); return true;
  },
  tick(M, s, st, E, dt) {
    if (st.i >= s.spots.length) return st.say ? null : 'done';
    if (!st.busy) return null; const q = s.spots[st.i]; if (!near(E, q.at, (q.r || 2) + 1.5)) { st.busy = false; E.api('player').setAction(null); E.stepChanged(M); return null; }
    if ((st.t -= dt || 0) > 0) return null;
    st.busy = false; E.api('player').setAction(null); const K = park(E); if (K && q.story) K.story(q.story); if (K && q.fire) K.fx.fire(q.at.x - 2, q.at.z); st.i++;
    if (q.lines && q.lines.length) { st.say = true; E.say(M, { kind: 'scene', lines: q.lines }, () => { st.say = false; E.stepChanged(M); }); }
    E.stepChanged(M); return null;
  },
  exit(M, s, st, E) { if (st.busy) E.api('player').setAction(null); if (s.coupons && st.i >= s.spots.length) { const K = park(E); if (K) K.story('coupons', s.coupons); } },
  target(M, s, st) { const q = park_work.cur(s, st); return q ? { x: q.at.x, z: q.at.z, radius: q.r || 2, label: q.text } : null; },
  objective(M, s, st, E) { const q = park_work.cur(s, st); if (!q) return s.objective; const n = s.spots.length > 1 ? ` (${st.i + 1}/${s.spots.length})` : ''; return st.busy ? `${q.doing || q.text}…` : near(E, q.at, q.r || 2) ? `F — ${q.text}${n}` : `${q.text}${n}`; },
};

const park_ride = {
  events: () => ['funpark:done', 'funpark:riding'],
  enter(M, s, st) { st.on = false; st.said = false; st.done = false; },
  event(M, s, st, E, type, e) { if (!e || e.ride !== s.ride) return; if (type === 'funpark:riding') st.on = true; else { st.on = false; if (st.said || !s.lines) st.done = true; else E.notify('צריך להגיע עד למעלה — עולים שוב', { ms: 3200 }); } E.stepChanged(M); },
  // בסיפור עולים בלי כרטיס: F בתור
  atRide(s, st, E) { const K = park(E), R = K && K.ride(s.ride); return !!R && !st.on && !K.riding() && near(E, R.at, 3.4); },
  wantsInteract(M, s, st, E) { return park_ride.atRide(s, st, E); },
  interact(M, s, st, E) { if (!park_ride.atRide(s, st, E)) return false; park(E).guest(s.ride); return true; },
  tick(M, s, st, E) {
    if (st.done) return 'done'; const K = park(E); if (!K) return 'done';
    if (st.on && s.lines && !st.said) { const o = {}, R = K.ride(s.ride); if (R.side(o).y > (s.high || 0)) { st.said = true; E.say(M, { kind: 'scene', lines: s.lines }, () => { if (R.hurry) R.hurry(); }); E.stepChanged(M); } }
    return null;
  },
  target(M, s, st, E) { const K = park(E), R = K && K.ride(s.ride); return R && !st.on ? { x: R.at.x, z: R.at.z, radius: 3, label: R.name } : null; },
  objective(M, s, st, E) { return st.on ? (st.said ? 'עוד רגע למטה' : s.riding || s.objective) : park_ride.atRide(s, st, E) ? `F — לעלות · ${park(E).ride(s.ride).name}` : s.objective; },
};

// park_top — { ride: 'wheel', guests, riding, lines }: עולים על הגלגל עם מי שבסיפור, והוא עוצר בשיא הגובה ונשאר שם. נגמר למעלה
// park_down — { lines }: הגלגל ממשיך ויורדים. מי שירד באמצע (או טען שמירה) — עולה שוב, בלי להיתקע
const park_top = {
  enter(M, s, st, E) { st.say = 0; const K = park(E); if (K) K.ride('wheel').guests = false; },
  atRide: (s, st, E) => park_ride.atRide({ ride: 'wheel' }, { on: false }, E),
  wantsInteract(M, s, st, E) { return park_top.atRide(s, st, E); },
  interact(M, s, st, E) { if (!park_top.atRide(s, st, E)) return false; const R = park(E).ride('wheel'); R.guests = !!s.guests; park(E).guest('wheel'); return true; },
  tick(M, s, st, E) {
    const K = park(E); if (!K) return 'done'; const R = K.ride('wheel'), on = K.riding(); if (on !== st.on) { st.on = on; E.stepChanged(M); } if (!on) { st.say = 0; return null; }
    R.hold(true); R.pace(2.6); if (!R.peak()) return null;
    if (!st.say) { st.say = 1; if (s.lines) E.say(M, { kind: 'scene', lines: s.lines }, () => { st.say = 2; }); else st.say = 2; } return st.say === 2 ? 'done' : null;
  },
  target(M, s, st, E) { const K = park(E), R = K && K.ride('wheel'); return R && !st.on ? { x: R.at.x, z: R.at.z, radius: 3, label: R.name } : null; },
  objective(M, s, st, E) { return st.on ? s.riding || s.objective : park_top.atRide(s, st, E) ? 'F — לעלות יחד לתא' : s.objective; },
};
const park_down = {
  enter(M, s, st, E) { const K = park(E); st.say = false; st.t = 0; if (K && K.riding()) { K.ride('wheel').hold(false); if (s.lines) { st.say = true; E.say(M, { kind: 'scene', lines: s.lines }, () => { st.say = false; K.ride('wheel').hurry(); }); } else K.ride('wheel').hurry(); } },
  tick(M, s, st, E) { const K = park(E); if (K && K.riding()) return null; if (K) K.ride('wheel').guests = false; return st.say ? null : 'done'; },
  target: () => null, objective: (M, s) => s.objective,
};

const park_show = {
  enter(M, s, st, E) { const K = park(E); st.t = 0; if (K) { K.fx.show(s.sec || 34); if (s.nightly) K.story('nightly'); } },
  tick(M, s, st, E, dt) { st.t += dt || 0; const K = park(E); return !K || (st.t > 3 && K.fx.left() <= 0) || st.t > 90 ? 'done' : null; },
  target: () => null, objective: (M, s) => s.objective,
};

export const HANDLERS = { park_work, park_ride, park_top, park_down, park_show };
// סיפור שהושהה באמצע — הרכבת לא נשארת תקועה
export const WORLD = { init(ctx) { WORLD.ctx = ctx; }, tick() { const c = WORLD.ctx; try { const K = c.api('city').funpark(), a = c.api('missions').active(); if (K && K.ride('coaster').stuck() && !(a && /^ss_park_stuck/.test(a.id))) K.story('release'); } catch { /* */ } }, dispose() {} };
