// עבודה: שירותי קרקע בשדה התעופה (job:ground) — השחקן נוהג באחד מכלי הרחבה, ליד מטוסים אמיתיים (traffic/airport/ground).
// שלוש קריאות קצרות (variant.kind), כל אחת למטוס שבאמת צריך את השירות עכשיו:
//   fuel — המכלית: לנסוע אל מול הכנף הימנית, לעצור, לתדלק (הצינור נמתח לפתח), ולהחזיר את המכלית לחניון הכלים;
//   bags — טרקטור המזוודות עם 2 עגלות: לעמוד ליד רגל המסוע, המזוודות יורדות מהבטן לעגלות, ולהביא אותן לדלת הכבודה בטרמינל;
//   push — הגורר: להיצמד מול האף, לחכות לאישור, והמטוס נדחף לאחור עם הגורר עד ציר ההסעה.
// ההתחלה: מגיעים לטרמינל (מצד העיר) — נכנסים בשער העובדים ועולים על הכלי שמחכה בחניון (מסך מושחר קצר).
// במשחק הקודם: מקצוע 'ground' (ECON_PRO, שכר 280) ומשימות האימון "שירותי קרקע" ברחבת E2 (EW2_JOB_DATA: כבודה, תדלוק, גרירה).
// הכלי: הרכב של העבודה הוא טנדר התחזוקה של השדה (הפיזיקה), ובמקומו מצויר הכלי האמיתי (ground/index.js מסתיר את הרכב).

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fmt = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const GROUND_KINDS = ['fuel', 'bags', 'push'];
const NAME = { fuel: 'תדלוק', bags: 'מזוודות', push: 'דחיפה לאחור' };
const LABEL = { fuel: 'מול הכנף הימנית', bags: 'רגל המסוע', push: 'מול האף' };

/** def של העבודה (side.js · makeJob) */
export function groundJob(J) {
  const { t, v, base } = J;
  const kind = GROUND_KINDS.includes(v.kind) ? v.kind : GROUND_KINDS[Math.floor((J.E.rng ? J.E.rng().next() : Math.random()) * 3)];
  const R = t.reward || { base: 230 };
  const time = (t.time && t.time[kind]) || 300;
  const money = Math.round(((R.base || 230) + ((R.kind && R.kind[kind]) || 0)) / 10) * 10;
  return {
    ...base, title: `${base.title} · ${NAME[kind]}`, start: { at: 'airport_terminal' },
    intro: { kind: 'call', lines: v.intro || [] },
    // (בלי vehicle/needVehicle: מגיעים ברכב שלך או ברגל, והכלי מחכה ברחבה)
    steps: [{ id: 'job.ground.s1', type: 'ground', kind, time, objective: `שירותי קרקע · ${NAME[kind]}` }],
    reward: { money },
    quote: { distance: 900, timeLimit: time },
    done: [{ do: 'call', lines: v.done || [] }], fail: { kind: 'call', lines: v.fail || [] }, variant: v.id || null,
  };
}

function G(E) { try { const tr = E.api('traffic').transit(); return tr && tr.ground ? tr.ground : null; } catch { return null; } }

export const ground = {
  enter(M, s, st, E) {
    st.phase = 'go'; st.t0 = M.t; st.T = s.time || 300; st.kind = s.kind;
    const g = G(E);
    st.claim = g ? g.claim(s.kind, null) : null;
    if (!st.claim) return;
    const dp = st.claim.depot;
    st.depot = dp;
    st.vid = E.spawnNpc(M, 'apron', { x: dp.x, z: dp.z, heading: dp.h }, { driver: 'none' });
    if (st.vid) { M.vehicles.apron = st.vid; g.bind(st.vid); }
    const lp = E.place('airport_terminal', 'road');
    st.go = lp ? { x: lp.x, z: lp.z } : { x: dp.x, z: dp.z - 60 };
  },
  tick(M, s, st, E, dt) {
    const g = G(E);
    if (!st.claim || !g) { E.notify('אין כרגע מטוס שצריך את השירות — נסו שוב בעוד רגע', { kind: 'warn' }); return { fail: 'none' }; }
    const p = E.pos();
    const left = st.T - (M.t - st.t0);
    if (st.phase === 'go') {
      // כבר ברחבה (למשל F4) או ליד הטרמינל — נכנסים בשער העובדים ועולים על הכלי
      const atDepot = st.depot && D(p, st.depot) < 120;
      if (atDepot || D(p, st.go) < 45) {
        const P = E.api('player'), U = E.api('ui');
        try { U.fade(true, 250); } catch { /* */ }
        try { if (P.mode() === 'drive' && p.vid !== st.vid) P.exit(); P.teleport(st.depot.x + 2.2, st.depot.z, Math.PI); if (st.vid) P.enter(st.vid); } catch { /* */ }
        try { U.fade(false, 600); } catch { /* */ }
        st.phase = 'drive';
        E.notify(`עלית על ${s.kind === 'fuel' ? 'המכלית' : s.kind === 'bags' ? 'טרקטור המזוודות' : 'הגורר'} — ${st.claim.standName}`, { kind: 'ok' });
        E.stepChanged(M);
      }
      return null;
    }
    const v = st.vid ? E.vehicle(st.vid) : null;
    if (!v) return { fail: 'vehicle' };
    const inside = p.vid === st.vid;
    const r = g.step(inside ? { x: v.x, z: v.z, h: v.heading, v: (v.kmh || 0) / 3.6 } : null);
    if (!r) return { fail: 'none' };
    // הגורר צמוד לגלגל האף: הרכב זז עם המטוס
    if (r.phase === 'hooked' && r.pose) {
      try { E.api('vehicles').teleport(st.vid, { x: r.pose.x, z: r.pose.z, heading: r.pose.h }); } catch { /* */ }
    }
    if (r.phase !== st.rphase) {
      st.rphase = r.phase;
      if (r.phase === 'work') E.flash(s.kind === 'fuel' ? 'מתדלקים — לא לזוז' : 'פורקים מזוודות — לא לזוז', 1600);
      if (r.phase === 'deliver') E.notify('העגלות מלאות — להביא אותן לדלת הכבודה בטרמינל', { kind: 'ok' });
      if (r.phase === 'hooked') E.notify('הגורר מחובר — ממתינים לאישור דחיפה מהמגדל', { kind: 'ok' });
      if (r.phase === 'done' && s.kind === 'fuel') { st.phase = 'back'; E.notify('התדלוק הסתיים — להחזיר את המכלית לחניון הכלים', { kind: 'ok' }); }
      E.stepChanged(M);
    }
    if (st.phase === 'back') {
      if (inside && D(v, st.depot) < 14 && (v.kmh || 0) < 6) return 'done';
      if (left <= 0) return { fail: 'time' };
      return null;
    }
    if (r.phase === 'lost') { E.notify('המטוס הועבר לעמדה אחרת — העבודה בוטלה', { kind: 'warn' }); return { fail: 'none' }; }
    if (r.wait) { st.t0 += dt; if (!st.waitSaid) { st.waitSaid = true; E.notify('המטוס עוד בדרך לעמדה — חכה לו ליד המקום המסומן', { kind: 'info' }); } }
    if (r.phase === 'done') return 'done';
    // זמן: נגמר רק לפני שהעבודה התחילה (בזמן תדלוק / דחיפה לא מכשילים)
    if (left <= 0 && r.phase === 'drive') { E.notify('צוות אחר לקח את המטוס — העבודה הלכה', { kind: 'warn' }); return { fail: 'time' }; }
    st.r = r;
    return null;
  },
  target(M, s, st) {
    if (st.phase === 'go') return st.go && { ...st.go, radius: 40, label: 'שער העובדים בטרמינל' };
    if (st.phase === 'back') return st.depot && { x: st.depot.x, z: st.depot.z, radius: 12, label: 'חניון כלי הרחבה' };
    const r = st.r;
    if (!r) return st.claim && { x: st.claim.target.x, z: st.claim.target.z, radius: 4, label: LABEL[s.kind] };
    if (r.phase === 'hooked' || r.phase === 'work') return null;
    return { x: r.target.x, z: r.target.z, radius: r.phase === 'deliver' ? 8 : 4, label: r.phase === 'deliver' ? 'דלת הכבודה' : LABEL[s.kind] };
  },
  objective(M, s, st) {
    const left = st.T - (M.t - (st.t0 ?? M.t));
    const tm = ' · ' + fmt(left);
    const c = st.claim;
    const where = c ? `${c.standName}` : '';
    if (st.phase === 'go') return 'סע לטרמינל — שער העובדים' + tm;
    if (st.phase === 'back') return 'החזר את המכלית לחניון הכלים' + tm;
    const r = st.r, ph = r ? r.phase : 'drive';
    if (s.kind === 'fuel') return ph === 'work' ? `מתדלקים… ${Math.round((r.pct || 0) * 100)}%` : `סע אל מול הכנף הימנית של המטוס ב${where} ועצור (במקביל לכנף)` + tm;
    if (s.kind === 'bags') return ph === 'work' ? `פורקים מזוודות… ${Math.round((r.pct || 0) * 100)}%` : ph === 'deliver' ? 'הבא את העגלות לדלת הכבודה בקצה המערבי של הטרמינל' : `סע עם טרקטור המזוודות אל רגל המסוע ב${where} ועצור` + tm;
    if (ph === 'hooked') return r.planePhase === 'pushback' ? 'דוחפים את המטוס לאחור…' : 'מחובר — ממתינים לאישור דחיפה';
    return `סע עם הגורר אל מול האף של המטוס ב${where} — פנים אל המטוס, ועצור` + tm;
  },
  timeLeft(M, s, st) { return st.T ? Math.max(0, st.T - (M.t - st.t0)) : null; },
  exit(M, s, st, E) {
    const g = G(E);
    if (g) g.release();
    st.done = true;
  },
  debug: (st) => ({ phase: st.phase, r: st.r ? st.r.phase : null, kind: st.kind, plane: st.claim ? st.claim.plane : null }),
};
