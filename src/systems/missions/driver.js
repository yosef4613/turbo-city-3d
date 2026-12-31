// נהג פשוט לרכבי המשימות (יריבים, מטרות למעקב ולמרדף) — כשהתנועה (traffic.spawnAi) לא לוקחת אותם.
// עוקב אחרי קו שבור (רדיפה טהורה — pure pursuit), שומר על מהירות יעד ומאט לפני פניות. כותב רק vehicles.setControls.
// רכב שנתקע (מהירות ~0 כמה שניות) — מוקפץ קדימה על המסלול. דטרמיניסטי (בלי Math.random).
import { runLengths, progressOn, pointAlong, headingOf } from './roadnet.js';

const wrap = (a) => {
  a = (a + Math.PI) % (Math.PI * 2);
  return (a < 0 ? a + Math.PI * 2 : a) - Math.PI;
};

export function createDriver(path, opts = {}) {
  const pts = path;
  const lens = runLengths(pts);
  const total = lens[lens.length - 1] || 0;
  const st = { s: 0, i: 1, stuck: 0, jam: 0, done: false, speed: opts.speed || 15 };
  if (opts.startS > 0) {
    const p = pointAlong(pts, opts.startS);
    st.i = progressOn(pts, lens, p.x, p.z, 1, pts.length).i;
    st.s = opts.startS;
  }

  function control(v, dt, wantSpeed) {
    const pr = progressOn(pts, lens, v.x, v.z, st.i, 16);
    st.i = pr.i;
    st.s = Math.max(st.s, pr.s);
    if (st.s >= total - 4) st.done = true;
    const look = 7 + Math.abs(v.speed) * 0.55;
    const tp = pointAlong(pts, Math.min(total, st.s + look));
    const want = headingOf(tp.x - v.x, tp.z - v.z);
    const err = wrap(want - v.heading);
    // מאטים לפני פנייה: שינוי הכיוון ב-35 המטרים הבאים
    const a = pointAlong(pts, Math.min(total, st.s + 12));
    const b = pointAlong(pts, Math.min(total, st.s + 40));
    const turn = Math.abs(wrap(headingOf(b.x - a.x, b.z - a.z) - a.heading));
    let target = wantSpeed ?? st.speed;
    target = Math.min(target, Math.max(7, target * (1 - turn * 0.9)));
    if (st.done) target = 0;
    const sp = v.speed;
    const c = { steer: Math.max(-1, Math.min(1, err * 2.2)), throttle: 0, brake: 0, handbrake: 0, boost: 0 };
    if (sp < target - 0.5) c.throttle = Math.min(1, (target - sp) / 4 + 0.35);
    else if (sp > target + 1.5) c.brake = Math.min(1, (sp - target) / 6);
    if (st.done) { c.brake = 1; c.throttle = 0; }
    // תקוע — מקפיצים קדימה על הקו
    if (!st.done && c.throttle > 0 && Math.abs(sp) < 0.6) st.stuck += dt;
    else st.stuck = Math.max(0, st.stuck - dt);
    let teleport = null;
    if (st.stuck > 3) {
      st.stuck = 0;
      const p = pointAlong(pts, Math.min(total, st.s + 14));
      teleport = { x: p.x, z: p.z, heading: p.heading };
      st.jam++;
      // st.s לא מתקדם כאן: מי שקרוב לשחקן לא מוקפץ, ואז המד רץ לבד עד הסוף והרכב נעצר לתמיד (m24, גדעון). אחרי הקפצה הוא נמדד מהמקום החדש
    } else if (Math.abs(sp) > 3) st.jam = 0;
    return { controls: c, teleport, jam: st.jam }; // jam > 1 — תקוע כבר 6 שניות: מקפיצים גם מול השחקן
  }

  return {
    control,
    state: st,
    total,
    progress: () => st.s,
    setSpeed(v) { st.speed = v; },
    poseAt(s) { const p = pointAlong(pts, Math.max(0, Math.min(total, s))); return { x: p.x, z: p.z, heading: p.heading }; },
    pts,
    lens,
  };
}
