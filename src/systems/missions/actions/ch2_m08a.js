// משימה 8 — שוקי מביא את הבלמים (מי שמגיע אחרון שוטף כוסות), והמדידה במסלול עם הזמן האמיתי.
//   { type: 'arrive', who, car, from:{x,z}, at:{x,z,heading}, lines } — רכב נוסע ונעצר לידך, והדמות יוצאת ממנו.
import { npcOf, player, D, carPoint, headingOf } from './ch1_kit.js';
import { addPerson, dropPerson } from './ch1_people.js';
import { createDriver } from '../driver.js';

const arrive = {
  enter(M, s, st, E) {
    st.t = 0; st.ph = 'drive';
    const path = E.routePath([s.from, s.at]), V = E.api('vehicles');
    if (E.pos().vid) player(E).exit();
    if (path && path.length > 3) {
      st.path = [...path.slice(0, -1), [s.at.x, s.at.z]];
      st.drv = createDriver(st.path, { speed: 17 });
      st.vid = E.spawnNpc(M, s.car, { ...st.drv.poseAt(0) }, { driver: 'ai' });
    }
    if (!st.vid) { st.vid = E.ensureRole(M, s.car, s.at); if (st.vid) { E.makeRoom(s.at, st.vid); V.teleport(st.vid, s.at); } st.ph = 'stop'; }
    dropPerson(E, s.who);
    E.play('horn');
  },
  tick(M, s, st, E, dt) {
    st.t += dt;
    const V = E.api('vehicles'), v = st.vid && V.get(st.vid);
    if (!v) return 'done';
    if (st.ph === 'drive') {
      const d = D(v, s.at), out = st.drv.control(v, dt, d < 45 ? Math.max(3, d * 0.34) : 17);
      V.setControls(st.vid, d < 5 ? { brake: 1, handbrake: 1 } : out.controls);
      if (out.teleport && D(v, E.pos()) > 45) V.teleport(st.vid, out.teleport);
      if ((d < 6 && Math.abs(v.speed) < 1) || st.t > 16) { if (d > 12) { E.makeRoom(s.at, st.vid); V.teleport(st.vid, s.at); } st.ph = 'stop'; st.t = 0; E.play('skid'); }
      return null;
    }
    V.setControls(st.vid, { brake: 1, handbrake: 1 });
    if (st.ph === 'stop' && st.t > 0.5) {
      const p = carPoint(E, st.vid, -1.7, 0.3), me = E.pos(), N = npcOf(E);
      addPerson(E, { id: s.who, look: s.who, char: s.who }, { x: p.x, z: p.z, heading: headingOf(me.x - p.x, me.z - p.z) });
      // נעצר 2.1 מ' מיוסף, בצד שלו, ולא עובר דרך מי שכבר עומד שם (שבתאי). ממהר: מי שמגיע אחרון שוטף כוסות
      const L = D(p, me), h = headingOf(p.x - me.x, p.z - me.z); let to = null, bs = -1;
      for (const a of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05]) {
        const x = me.x + Math.sin(h + a) * 2.1, z = me.z - Math.cos(h + a) * 2.1, sx = x - p.x, sz = z - p.z, q = sx * sx + sz * sz || 1; let near = 1.3;
        for (const o of s.people || []) { const k = Math.max(0, Math.min(1, ((o.x - p.x) * sx + (o.z - p.z) * sz) / q)); near = Math.min(near, Math.hypot(p.x + sx * k - o.x, p.z + sz * k - o.z)); }
        if (near - Math.abs(a) * 0.05 > bs) { bs = near - Math.abs(a) * 0.05; to = { x, z }; }
      }
      if (N && L > 2.1) N.walkTo(s.who, to.x, to.z, L > 5 ? 2.2 : 1.3);
      st.ph = 'walk'; st.t = 0;
    }
    if (st.ph !== 'walk') return null;
    // הסצנה מתחילה כשהוא כבר ליד יוסף. קודם היא התחילה כשהוא במרחק 14 מ' ומעלה, והבמאי הציב אותו ליד יוסף בבת אחת
    const n = npcOf(E) && npcOf(E).get(s.who);
    return st.t > 0.6 && (!n || D(n, E.pos()) < 2.5 || st.t > 11) ? 'done' : null;
  },
  target: () => null,
  objective: (M, s) => s.objective,
};

let laps = 0; // כמה פעמים כבר יצאנו להקפה
export const HANDLERS = { arrive };
export const HOOKS = {
  // "תשעים ושתיים שניות" נשמעת רק כשזה באמת בערך הזמן; אחרת שבתאי כותב את המספר האמיתי
  // היעד הוא 95, אבל שבתאי סלחן: עד 105 הוא "מתקן את הנוסחה, לא אותך" (m08.20). אחרי הקפה שלא הספיקה — עוד 5 שניות בכל ניסיון
  'm08.s1': { enter(M, s, st, E) { if (s.sms) E.say(M, s.sms); } }, // ההודעה של שוקי, לפני הדיבור של הנסיעה
  'm08.s4': { enter() { laps = 0; } },
  'm08.s5': {
    enter(M, s) { s.timeTarget = Math.min(125, 105 + laps * 5); laps++; },
    objective(M, s, st) {
      if (st.phase !== 'run') return null;
      const left = 95 - (st.tNow || 0), n = st.cps ? st.cps.length : 0;
      return left > 0 ? `${s.hint} · נקודה ${Math.min((st.k || 0) + 1, n)}/${n} · ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : 'עוד קצת! הקו ממש לפניך';
    },
    exit(M, s, st, E) {
      const t = st.result && st.result.time;
      if (!t) return;
      const T = (x) => x.toFixed(1).replace('.0', '');
      if (t >= 90 && t <= 95) E.say(M, { kind: 'call', lines: s.exactLines });
      else E.say(M, { kind: 'msg', lines: [{ id: 'm08.20', char: 'shabtai', text: `חישבתי תשעים ושתיים. עשית ${T(t)}. אני מתקן את הנוסחה, לא אותך.` }] });
    },
  },
};
