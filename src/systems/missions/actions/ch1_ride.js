// ride — דמויות סיפור שבאמת יושבות ברכב לאורך כמה שלבים (מכונה 65; לשימוש כל הפרקים).
// "police": false — בלי כוכבים בשלב הזה (מירוץ, ליווי).
//   "ride": [{ "char": "zeev", "seat": "front" }]   (או "ride": ["zeev"])   על כל שלב נסיעה.
// הן הולכות אל הדלת, נכנסות, והשלב מתחיל לספור כשהן יושבות. בשלב הבא בלי השם שלהן — הן יוצאות ונשארות לעמוד ליד הרכב.
// טעינה באמצע / "נסה שוב" / רכב שזז לפני שישבו — הן כבר בפנים. אין משימה פעילה 20 שנ' — יוצאות והולכות לדרכן.
// גם: "stop": true על drive_to — השלב נגמר רק כשעצרו · "out": true — יוסף יוצא מהרכב בתחילת השלב.
import { addFx, removeFx } from '../jobs/fx.js';
import { npcOf, player, D, carPoint } from './ch1_kit.js';

const ON = new Map(); // char → { vid, talk }
let watch = null;

const seatsFor = (seat) => (seat === 'rear' ? ['rearR', 'rearL', 'rearM', 'front'] : seat === 'front' || !seat ? ['front', 'rearR', 'rearL', 'rearM'] : [seat, 'front', 'rearR', 'rearL']);
const norm = (r) => (Array.isArray(r) ? r : r ? [r] : []).map((x) => (typeof x === 'string' ? { char: x } : x));
export const riding = (char) => ON.has(char);

function letOut(E, char, leave) {
  const N = npcOf(E);
  ON.delete(char);
  if (!N || !N.get(char)) return;
  const r = N.riding(char);
  if (!r) return;
  if (r.phase === 'in' || r.phase === 'swap') N.alight(char, leave ? {} : { stay: true, despawn: false });
  else { N.unride(char); if (leave) N.despawn(char); }
}

function board(E, w, vid, instant) {
  const N = npcOf(E), V = E.api('vehicles');
  const v = vid && V.get(vid);
  if (!N || !v) return false;
  if (!N.get(w.char)) {
    const p = carPoint(E, vid, 2.4, 0.4);
    if (!N.spawn(w.char, { x: p.x, z: p.z, heading: p.h - Math.PI / 2 })) return false;
  }
  const g = N.get(w.char);
  const far = Math.hypot(g.x - v.x, g.z - v.z) > 18;
  const seat = N.board(w.char, { vid, seat: seatsFor(w.seat), priority: 2, speed: 1.7, hurt: !!w.hurt, instant: !!instant || far || Math.abs(v.speed || 0) > 3 });
  if (seat) ON.set(w.char, { vid, talk: false });
  return !!seat;
}

// מי שיושב ומדבר — מזיז ידיים וראש; וכשאין משימה — יוצאים
function startWatch(E) {
  if (watch) return;
  let idle = 0, t = 0;
  watch = addFx({
    frame(dt) {
      if (!ON.size) { removeFx(watch); watch = null; return; }
      t += dt;
      if (t < 0.12) return;
      const step = t; t = 0;
      const N = npcOf(E);
      const cur = E.speaking ? E.speaking() : null;
      if (N) for (const [c, o] of ON) { const on = !!(cur && cur.char === c); if (on !== o.talk) { o.talk = on; N.talk(c, on); if (on) N.lookAt(c, null); } }
      const live = (E.api('missions').list() || []).some((m) => m.status === 'active');
      idle = live ? 0 : idle + step;
      if (idle > 20) for (const c of [...ON.keys()]) {
        const o = ON.get(c), v = E.api('vehicles').get(o.vid);
        if (!v || Math.abs(v.speed || 0) < 1) letOut(E, c, true);
      }
    },
  });
}

export const HOOKS = {
  '*': {
    enter(M, s, st, E) {
      const want = norm(s.ride);
      for (const c of [...ON.keys()]) if (!want.some((w) => w.char === c)) letOut(E, c);
      if (s.police === false) { E.api('police').clear && E.api('police').clear('mission'); E.api('police').setEnabled(false); st.noPol = true; } // מסלול סגור / ליווי של אלון
      if (s.out) { const P = player(E); if (E.pos().vid) P.exit(); }
      if (s.on === 'vehicle' && !st.vid) st.vid = s.vehicleRole ? E.ensureRole(M, s.vehicleRole, null) : E.pos().vid || null;
      if (!want.length) return;
      st.ride = { want, t: 0, ok: false };
      const vid = s.vehicle ? E.ensureRole(M, s.vehicle, null) : E.pos().vid;
      if (vid) for (const w of want) { const o = ON.get(w.char); if (!o || o.vid !== vid) board(E, w, vid, false); }
      startWatch(E);
    },
    tick(M, s, st, E, dt) {
      const p = E.pos();
      // sayAt: שורה לפי המקום — [{ at:{x,z}, r, say }]
      if (s.sayAt && s.type !== 'follow') for (const x of s.sayAt) if (!(st.saidAt || (st.saidAt = new Set())).has(x) && D(p, x.at) < (x.r || 50)) { st.saidAt.add(x); E.say(M, x.say); }
      if (s.stop && p.vid && p.kmh > 4 && st.tg && D(p, st.tg) <= (s.radius || 20)) return 'wait';
      const R = st.ride;
      if (!R || !p.vid) return null;
      const N = npcOf(E);
      if (!N) return null;
      let all = true;
      for (const w of R.want) {
        const r = N.riding(w.char);
        const o = ON.get(w.char);
        if (!r || !o || o.vid !== p.vid) { board(E, w, p.vid, R.t > 5); all = all && R.t > 5; continue; }
        if (r.phase === 'walk' || r.phase === 'enter') { all = false; if (R.t > 7) board(E, w, p.vid, true); }
      }
      if (R.ok) return null;
      R.t += dt;
      if (all || R.t > 8) { R.ok = true; if (R.hold) { player(E).setControlEnabled(true); R.hold = false; } M.dirty = true; return null; }
      // מחכים שיישב: הרכב לא זז (בלי "קפיצה" של הדמות פנימה)
      if (!R.hold) { R.hold = true; player(E).setControlEnabled(false); M.dirty = true; }
      return 'wait';
    },
    objective(M, s, st, E) {
      const R = st.ride;
      return R && R.hold ? `רגע — ${R.want.map((w) => E.charName(w.char)).join(' ו')} ${R.want.length > 1 ? 'נכנסים' : 'נכנס'} לרכב` : null;
    },
    exit(M, s, st, E) { if (st.noPol) E.api('police').setEnabled(true); if (st.ride && st.ride.hold) player(E).setControlEnabled(true); },
  },
};
