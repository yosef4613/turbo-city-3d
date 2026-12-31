// נהג קטר (r9, מכונה 169): העבודה הקבועה שנשארת אחרי m49 "נהג ליום אחד". אותו קטר אמיתי של רכבת הנמל (loco_rig.js, traffic/train.js · drive),
// ואותו עגורן שפורק. מהנמל אל שדה התעופה, ועוצרים בדיוק מתחתיו. בסוף הרכבת חוזרת לנסוע לבד.
// מצבים: long — שלושה קרונות, שלוש עצירות מדויקות · express — משלוח דחוף, על הזמן · glass — משא שביר: כל טלטלה חזקה שוברת.
import { expectedPay } from '../common.js';
import { createRig, freightOf } from './loco_rig.js';

const YARD = { x: 1266, z: 3062 }, FOLK = [352, 430], LIMIT = 20, LEN = 800;
const V = {
  long: { stops: [0, 1, 2], time: 0, desc: 'שלושה קרונות. כל אחד מהם צריך לעמוד בדיוק מתחת לעגורן.' },
  express: { stops: [0], time: 125, desc: 'מטען דחוף למטוס. המנוף מחכה, והמטוס פחות.' },
  glass: { stops: [0, 1], time: 0, jolt: 2.1, desc: 'ארגזי זכוכית. מאיצים לאט, ובולמים עוד יותר לאט.' },
};
let LIVE = null;

function makeJob(J) {
  const v = V[J.v.id]; if (!v || !freightOf(J.E)) return null;
  return {
    ...J.base, start: {}, summary: v.desc,
    steps: [{ id: 'job.loco.s1', type: 'loco_run', mode: J.v.id, v, objective: 'רכבת הנמל', help: 'W — גז. S — בלם, ואחרי עצירה אחורה. H — צופר. C — מבט. A ו-D — להציץ הצידה.' }],
    reward: { money: expectedPay(J.E, 'loco', { distance: LEN, timeLimit: v.time || 240, damage: 0 }, 700) }, quote: { distance: LEN, timeLimit: v.time || 240 }, done: [],
  };
}

const loco_run = {
  enter(M, s, st, E) {
    LIVE = { M, s, st, E }; st.phase = 'go'; st.req = null; st.n = 0; st.hits = 0; st.t = s.v.time; st.hot = 0; st.wait = 0; st.warn = 0; st.v0 = 0; st.end = 0;
  },
  tick(M, s, st, E, dt) {
    const p = E.pos();
    if (!st.rig) { // הרכבת מוזזת למקום רק כשמתקרבים
      if (Math.hypot(p.x - YARD.x, p.z - YARD.z) > 90) return null;
      st.rig = createRig(E, { at: 'port', i: 1 }); if (!st.rig) { E.notify('הקטר בטיפול. נסו שוב בעוד רגע', { kind: 'warn' }); return { fail: 'none' }; }
      st.rig.D.fill(4); st.off = st.rig.D.dock('air', s.v.stops[0], 1.2); E.stepChanged(M); return null;
    }
    const rig = st.rig, D = rig.D;
    if (st.phase === 'go') return null;
    E.lockMark(true); { const P = E.api('player'); if (P.controlEnabled()) P.setControlEnabled(false); }
    const S = D.state(), x = S.s, i = s.v.stops[st.n];
    if (st.phase === 'lift') { // העגורן האמיתי מרים את המכולה, ואז משחררים אל הקרון הבא
      rig.step(dt, { thr: 0, brk: 1 }); st.wait += dt; rig.board({ title: 'העגורן מרים', sub: `קרון ${st.n + 1} מתוך ${s.v.stops.length}` });
      if ((D.want() !== i && st.wait > 3) || st.wait > 26) {
        st.n++; if (st.n >= s.v.stops.length) return finish(M, s, st, E);
        st.off = D.dock('air', s.v.stops[st.n], 1.2 + st.n * 0.2); st.phase = 'drive'; st.near = 0; E.play('ding'); E.stepChanged(M);
      }
      return null;
    }
    rig.step(dt);
    if (S.at === 'fr_air') { st.phase = 'lift'; st.wait = 0; E.play('clank'); E.notify(['בול!', 'בדיוק במקום', 'סנטימטר לפה או לשם. בול'][st.n % 3], { kind: 'ok' }); E.stepChanged(M); return null; }
    if (s.v.time) { st.t -= dt; if (st.t <= -40) return { fail: 'time' }; }
    // טלטלה: שינוי מהירות חד מדי (רק במשא שביר)
    st.a = (st.a || 0) + ((S.v - st.v0) / Math.max(dt, 1e-3) - (st.a || 0)) * Math.min(1, dt * 5); st.v0 = S.v; st.warn = Math.max(0, st.warn - dt);
    if (s.v.jolt && Math.abs(st.a) > s.v.jolt && !st.warn && !S.assist) { st.warn = 2.5; st.hits++; E.play('glass'); E.notify('קנקן אחד פחות. לאט יותר על הבלם', { kind: 'warn' }); if (st.hits >= 5) return { fail: 'cargo' }; }
    const folk = x > FOLK[0] - 70 && x < FOLK[1]; if (x > FOLK[0] && x < FOLK[1] && S.kmh > LIMIT + 5) { if ((st.hot += dt) > 1.7) { st.hot = -6; st.hits++; E.notify('מהר מדי לעיקול. המשא זז', { kind: 'warn' }); } } else st.hot = Math.min(0, st.hot + dt);
    const off = st.off - x; st.near = (st.near || 0) + (Math.abs(off) < 40 ? dt : 0); const tol = 1.2 + Math.min(1.8, Math.max(0, st.near - 30) * 0.05); if (tol - (st.tol || 1.2) > 0.2) { st.tol = tol; D.dock('air', i, tol); }
    const clock = s.v.time ? ` · ${Math.max(0, Math.ceil(st.t))} שנ׳` : s.v.jolt ? ` · נשברו ${st.hits}` : '';
    rig.board(folk ? { limit: LIMIT, title: 'עיקול. לאט' + clock, sub: 'H — לצפור' } : off < 90 ? { limit: off < 40 ? 12 : 0, title: off < -tol ? 'עברנו. S — קצת אחורה' : `העגורן בעוד ${Math.max(0, off).toFixed(off < 14 ? 1 : 0)} מ׳${clock}`, sub: `קרון ${st.n + 1} מתוך ${s.v.stops.length}`, off, tol } : { limit: 50, title: 'המסילה פנויה' + clock, sub: S.kmh < 2 ? 'W — גז' : 'C — להחליף מבט' });
    return null;
  },
  wantsInteract(M, s, st, E) { if (!st.rig) return false; if (st.phase !== 'go' || !E) return true; const p = E.pos(), L = st.rig.ladder(-1); return !p.vid && Math.hypot(p.x - L.x, p.z - L.z) < 5; },
  interact(M, s, st, E) {
    if (!st.rig) return false; if (st.phase !== 'go') return true;
    const p = E.pos(), L = st.rig.ladder(-1); if (p.vid || Math.hypot(p.x - L.x, p.z - L.z) > 5) return false;
    try { E.api('ui').closeBrief(); } catch { /* */ } st.rig.ride(true); st.phase = 'drive'; E.stepChanged(M); return true;
  },
  target(M, s, st) { if (st.phase !== 'go') return null; if (!st.rig) return { ...YARD, radius: 12, label: 'רכבת הנמל' }; const L = st.rig.ladder(-1); return { x: L.x, z: L.z, radius: 3, label: 'הקטר' }; },
  objective(M, s, st, E) {
    if (st.phase === 'go') return !st.rig ? 'סע אל רכבת הנמל' : E && E.pos().vid ? 'צא מהרכב (E), ולך אל הקטר' : 'F — עלה לקטר';
    return st.phase === 'lift' ? 'העגורן מרים את המכולה' : `הבא את קרון ${st.n + 1} אל מתחת לעגורן`;
  },
  timeLeft: () => null,
  exit(M, s, st, E) { LIVE = null; if (!st.rig) return; const on = st.rig.on; st.rig.dispose(); st.rig = null; if (on) { E.lockMark(false); E.api('player').setControlEnabled(true); } },
  debug: (M, s, st) => ({ phase: st.phase, n: st.n, hits: st.hits }),
};
function finish(M, s, st) { st.result = { timeLeft: Math.max(0, st.t || 0), time: s.v.time || 240, dmg: Math.min(100, st.hits * 14) }; void M; return 'done'; }

export default {
  id: 'loco', name: 'נהג קטר', after: 'm49', lic: null, giver: 'yaakov', icon: 'pin', color: '#e8742a',
  desc: 'רכבת כבדה, בלם ארוך, ועגורן שלא מתכופף.',
  depot: { ...YARD, r: 11, name: 'רכבת הנמל', sub: 'לנהוג בקטר' },
  data: null, quote: [{ distance: LEN, timeLimit: 125 }, { distance: LEN, timeLimit: 240 }],
  variants: [{ id: 'long', name: 'שלושה קרונות' }, { id: 'express', name: 'משלוח דחוף' }, { id: 'glass', name: 'משא שביר' }],
  makeJob, handlers: { loco_run },
  debug: () => (LIVE ? { phase: LIVE.st.phase, mode: LIVE.s.mode, n: LIVE.st.n, hits: LIVE.st.hits, t: LIVE.st.t, off: LIVE.st.off, a: LIVE.st.a, tol: LIVE.st.tol || 1.2, s: LIVE.st.rig && LIVE.st.rig.on ? { ...LIVE.st.rig.D.state() } : null } : null),
};
