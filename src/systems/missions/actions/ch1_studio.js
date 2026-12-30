// האולפן של מרדכי מבפנים (m05.s2–s3): נכנסים לתחנה בהליכה, "בשידור" נדלק מעבר לזכוכית, מרדכי מסמן לשבת מולו, יוסף מתיישב
// בכיסא האורח — ומרדכי משדר עליו. ב"תתקשרו לצוות טורבו" קווי המאזינים מתחילים להבהב, ומשם ריבי (s4) כבר בדרך החוצה.
// הפנים — city/rooms/radio.js (R.anchor, R.command). בלי פנים (או ?test=missions) — העמדה שמחוץ לתחנה (ch1_m05.js), כמו קודם.
import { gate, inside, doorTarget, wanted, dolly, hold, letGo, far, talkSync, ring } from './ch1_rooms.js';
import { HOOKS as M05, bringPickup } from './ch1_m05.js';

const ID = 'radio';
// שוטים (מטרים בתוך התחנה; מרדכי ב-[0.8, -15.2] פונה אל הרחוב, יוסף בכיסא האורח [-1.6, -12.6])
const SHOT = {
  lamp: { a: [0.9, 1.6, -11.2], b: [0.85, 1.55, -11.9], la: [0.8, 2.3, -17.9], lb: [0.8, 1.45, -16.0], sec: 2.2, fov: 46 }, // מהנורה אל מרדכי
  sit: { a: [-3.4, 1.7, -11.6], b: [-3.2, 1.6, -11.8], la: [0.1, 1.05, -14.4], sec: 4, fov: 50 },
  'm05.01': { a: [-0.5, 1.66, -12.8], b: [-0.3, 1.6, -13.0], la: [0.78, 1.22, -15.1], sec: 11, fov: 36 },
  'm05.02': { a: [-0.05, 1.5, -15.0], b: [-0.25, 1.45, -14.7], la: [-1.6, 1.08, -12.6], sec: 6, fov: 42 }, // מהצד של מרדכי, אל יוסף שמקשיב
  phones: { a: [-0.75, 1.42, -13.1], b: [-0.45, 1.3, -13.3], la: [0.15, 0.93, -13.85], sec: 4, fov: 40 },
  'm05.03': { a: [-2.7, 1.55, -11.8], b: [-2.95, 1.62, -11.6], la: [0.2, 1.25, -14.8], sec: 6, fov: 50 },
};
const CALL_AT = 0.68; // החלק של m05.02 שבו נאמר "צריכים משהו מהר? תתקשרו"

// יוסף נכנס עד כיסא האורח. true — יושב ומוכן לשידור. בלי פנים — 'off'
function toSeat(M, st, E, dt) {
  const v = st.v || (st.v = {}), g = gate(M, st, E, ID, 'main', dt);
  st.req = { foot: true };
  if (g === 'off') return 'off';
  if (g !== 'in') { if (v.w) { v.w = null; M.dirty = true; } return false; }
  const R = inside(E, ID), H = R.people.get('mordechai');
  const w = R.m05 || (R.m05 = { ph: 'lobby', t: 0, win: R.anchor('studio_window'), seat: R.anchor('studio_guest') });
  if (v.w !== w) { v.w = w; M.dirty = true; }
  w.t += dt;
  const to = (ph) => { w.ph = ph; w.t = 0; M.dirty = true; };
  if (w.ph === 'lobby') {
    ring(R, w.win.x, w.win.z, 0); R.goal = { x: w.win.x, z: w.win.z, label: 'האולפן' };
    if (R.room() === 'studio' || far(R, w.win.x, w.win.z) < 2.4) { // מול הזכוכית: הנורה האדומה, ומרדכי רואה אותו
      to('wave'); R.command('phones_blink', 0); R.command('on_air', true); E.play('click');
      if (H) { R.people.talk(H, false); H.anim.gesture('open', 2.4); }
      hold(E, R, { x: R.st.x, z: R.st.z, yaw: Math.atan2(0.8 - R.st.x, 15.2 + R.st.z) });
    }
  } else if (w.ph === 'wave') {
    dolly(E, R, SHOT.lamp, w.t);
    if (!w.pt && w.t > 1.2) { w.pt = true; if (H) H.anim.point(true, 'R'); }
    if (w.t > 2.6) { letGo(E, R); to('walk'); if (H) H.anim.point(false); }
  } else if (w.ph === 'walk') {
    const s = w.seat.stand || w.seat;
    ring(R, s.x, s.z, 0); R.goal = { x: s.x, z: s.z, label: 'כיסא האורח' };
    if (R.room() === 'studio' && far(R, s.x, s.z) < 1.1) { // מתיישב לבד
      ring(R, 0, 0, 0, false); R.goal = null; to('sit');
      hold(E, R, { x: w.seat.x, z: w.seat.z, yaw: w.seat.yaw });
      R.sit({ x: w.seat.x, z: w.seat.z, yaw: w.seat.yaw, seatH: 0.46, outX: s.x, outZ: s.z });
      if (H) H.anim.gesture('nod', 1.2);
    }
  } else if (w.ph === 'sit') { dolly(E, R, SHOT.sit, w.t); return w.t > 1.5; }
  return w.ph === 'air';
}
const say = (st, E) => {
  const w = st.v && st.v.w;
  if (!w) return st.gate && !st.gate.off ? (wanted(E) ? 'קודם תיפטר מהמשטרה — הדלת סגורה' : 'היכנס לתחנה, אל האולפן') : null;
  return { lobby: 'לך אל הזכוכית של האולפן', wave: 'מרדכי מסמן לך להיכנס', walk: 'היכנס לאולפן ושב מול מרדכי' }[w.ph] || 'שב מול מרדכי';
};
const where = (st, E) => (st.v && st.v.w ? false : st.gate && !st.gate.off ? doorTarget(E, ID, 'main', 'הכניסה לתחנה') : null);
// נעצר באמצע (כישלון, טעינה, הפסקה)
function release(E) { const R = inside(E, ID); if (R && R.m05 && R.locked) { R.command('on_air', null); letGo(E, R); } if (R) { ring(R, 0, 0, 0, false); R.goal = null; R.m05 = null; } }

const s2 = {
  tick(M, s, st, E, dt) {
    const r = toSeat(M, st, E, dt);
    if (r === 'off') { if (!st.outside) { st.outside = true; st.req = undefined; M05['m05.s2'].enter(M, s, st, E); M.dirty = true; } return null; } // אל העמדה שבחוץ
    if (r) { st.seated = true; return 'done'; }
    return 'wait';
  },
  objective: (M, s, st, E) => say(st, E),
  target: (M, s, st, E) => where(st, E),
  exit(M, s, st, E) { if (!st.seated) release(E); },
};
const s3 = {
  enter(M, s, st, E) {
    const R = inside(E, ID);
    if (R && R.m05 && R.m05.ph === 'sit') return;
    if (M.noRooms || !doorTarget(E, ID, 'main')) return; // מבחוץ
    E.hush(M); st.pending = false; st.walk = true; // טעינה / "נסה שוב": קודם נכנסים ומתיישבים
  },
  tick(M, s, st, E, dt) {
    if (st.walk) {
      const r = toSeat(M, st, E, dt);
      if (!r) return 'wait';
      st.walk = false; st.req = undefined; M.dirty = true;
      if (r === 'off') M05['m05.s3'].enter(M, s, st, E);
      E.say(M, { kind: s.kind, lines: s.lines }, () => { st.finished = true; });
    }
    const R = inside(E, ID), w = R && R.m05;
    if (!w) return null;
    const H = R.people.get('mordechai'), c = E.speaking(), id = c && SHOT[c.id] ? c.id : null;
    st.ct = (st.ct || 0) + dt;
    if (id && id !== st.shot) { st.shot = id; st.ct = 0; if (id === 'm05.03' && H) H.anim.gesture('thanks', 1.6); }
    if (!st.swap) { st.swap = true; bringPickup(M, E); } // בזמן שהם בפנים יוני מחליף את הניידת בטנדר
    const k = st.shot === 'm05.02' ? st.ct / (st.dur || 9.5) : 0;
    if (k > CALL_AT && !st.rang) { st.rang = true; st.ring = 0; }
    if (st.rang) { const n = Math.min(6, 1 + Math.floor((st.ring += dt) / 0.55)); if (n !== st.lit) { st.lit = n; R.command('phones_blink', n); R.sfx('uiClick', { volume: 0.25 }); } }
    if (st.shot === 'm05.02' && st.rang) dolly(E, R, SHOT.phones, st.ring); else dolly(E, R, SHOT[st.shot] || SHOT.sit, st.shot ? st.ct : 4);
    talkSync(E, R, w, { mordechai: H });
    return null;
  },
  event(M, s, st, E, type, e) { if (type === 'audio:voice-start' && e.lineId === 'm05.02' && Number(e.duration) > 0) st.dur = Number(e.duration); },
  objective: (M, s, st, E) => (st.walk ? say(st, E) : null),
  target: (M, s, st, E) => (st.walk ? where(st, E) : null),
  exit(M, s, st, E) { // השליטה חוזרת מיד; ריבי מתקשרת כשהוא כבר בדרך החוצה, והקווים באולפן ממשיכים להבהב
    const R = inside(E, ID);
    if (!R) return;
    if (!st.finished) { release(E); return; }
    R.command('on_air', null); letGo(E, R); R.m05 = null;
  },
};
export const HOOKS = { 'm05.s2': s2, 'm05.s3': s3 };
