// עבודה: שירותי קרקע בשדה התעופה (job:ground) — השחקן נוהג באחד מכלי הרחבה, ליד מטוסים אמיתיים (traffic/airport/ground).
// שלוש קריאות קצרות (variant.kind), כל אחת למטוס שבאמת צריך את השירות עכשיו:
//   fuel — המכלית: לנסוע אל מול הכנף הימנית, לעצור, לתדלק (הצינור נמתח לפתח), ולהחזיר את המכלית לחניון הכלים;
//   bags — טרקטור המזוודות עם 2 עגלות: לעמוד ליד רגל המסוע, המזוודות יורדות מהבטן לעגלות, ולהביא אותן לדלת הכבודה בטרמינל;
//   push — הגורר: להיצמד מול האף, לחכות לאישור, והמטוס נדחף לאחור עם הגורר עד ציר ההסעה.
// ההתחלה: חונים ליד הטרמינל ועוברים ברגל בשער העובדים (פתח עם שלט ליד החזית, בלי כפתור) — ועולים על הכלי שמחכה בחניון.
// בסוף: יוצאים מאותו שער, ליד הרכב שחנה בחוץ (קודם השחקן נשאר תקוע על הרחבה, מאחורי הטרמינל).
// במשחק הקודם: מקצוע 'ground' (ECON_PRO, שכר 280) ומשימות האימון "שירותי קרקע" ברחבת E2 (EW2_JOB_DATA: כבודה, תדלוק, גרירה).
// הכלי: הרכב של העבודה הוא טנדר התחזוקה של השדה (הפיזיקה), ובמקומו מצויר הכלי האמיתי (ground/index.js מסתיר את הרכב).

import { addFx, removeFx, groundY, angDiff, mat, box, textSign, sceneGroup, padMesh } from './fx.js';
import { expectedPay } from './common.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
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
    reward: { money: expectedPay(J.E, 'ground', { distance: 900, timeLimit: time }, money) },
    quote: { distance: 900, timeLimit: time },
    done: [{ do: 'call', lines: v.done || [] }], fail: { kind: 'call', lines: v.fail || [] }, variant: v.id || null,
  };
}

// שער העובדים: ליד חזית הטרמינל, מערבית לכניסה הראשית. door() של הטרמינל — עולם; בלי טרמינל — ליד הכביש
function staffGate(E, go) {
  let d = null;
  try { const t = E.api('city').terminal(); d = t && t.door ? t.door() : null; } catch { d = null; }
  return d && Number.isFinite(d.x) ? { x: d.x - 26, z: d.z - 0.6 } : { x: go.x - 20, z: go.z + 9 };
}
function gateMesh(E, at) {
  const g = sceneGroup(E, 'ground-gate');
  const y = groundY(E, at.x, at.z);
  const post = mat(0xf2b01e, { m: 0.3, r: 0.5 }), dark = mat(0x15181d, { r: 1 });
  for (const s of [-1, 1]) { const p = box(0.18, 2.5, 0.3, post); p.position.set(at.x + s * 0.95, y + 1.25, at.z); g.add(p); }
  const top = box(2.08, 0.2, 0.3, post); top.position.set(at.x, y + 2.55, at.z); g.add(top);
  const back = box(1.72, 2.45, 0.04, dark); back.position.set(at.x, y + 1.23, at.z + 0.35); g.add(back);
  const sign = textSign(['כניסת עובדים', 'רחבת המטוסים'], { w: 2.4, h: 0.8, bg: '#1d3557', fg: '#ffffff' });
  sign.position.set(at.x, y + 3.1, at.z - 0.16); sign.rotation.y = Math.PI; g.add(sign);
  return g;
}
// סימון החנייה על הרחבה (padMesh): בלי הכיוון הנכון התדלוק לא מתחיל, ולא היה ברור למה
const PAD = { fuel: [3.4, 9.4], bags: [2.4, 4.4], push: [3, 5] };
function G(E) { try { const tr = E.api('traffic').transit(); return tr && tr.ground ? tr.ground : null; } catch { return null; } }

export const ground = {
  enter(M, s, st, E) {
    st.phase = 'go'; st.t0 = M.t; st.T = s.time || 300; st.kind = s.kind;
    const g = G(E);
    // קודם מטוס שכבר חונה וצריך שירות, גם אם זה שירות אחר: מי שקיבל מטוס "בדרך" חיכה 3–5 דקות
    st.claim = g ? g.claim(s.kind, null, { now: true }) : null;
    for (const k of GROUND_KINDS) {
      if (st.claim || !g || k === s.kind) continue;
      st.claim = g.claim(k, null, { now: true });
      if (st.claim) { s.kind = st.kind = k; M.def.title = 'שירותי קרקע · ' + NAME[k]; }
    }
    if (!st.claim && g) st.claim = g.claim(s.kind, null);
    // אין מטוס שצריך את השירות הזה עכשיו — עוברים לשירות אחר שכן צריך (קודם העבודה נכשלה מיד כשהתחילו אותה)
    for (const k of GROUND_KINDS) {
      if (st.claim || !g || k === s.kind) continue;
      st.claim = g.claim(k, null);
      if (st.claim) { s.kind = st.kind = k; M.def.title = 'שירותי קרקע · ' + NAME[k]; E.notify(`שינוי תוכנית מהמגדל: ${NAME[k]}`, { kind: 'info', ms: 3500 }); }
    }
    if (!st.claim) return;
    const dp = st.claim.depot;
    st.depot = dp;
    st.vid = E.spawnNpc(M, 'apron', { x: dp.x, z: dp.z, heading: dp.h }, { driver: 'none' });
    if (st.vid) { M.vehicles.apron = st.vid; g.bind(st.vid); }
    const lp = E.place('airport_terminal', 'road');
    st.go = lp ? { x: lp.x, z: lp.z } : { x: dp.x, z: dp.z - 60 };
    st.gate = staffGate(E, st.go);
    st.vis = [gateMesh(E, st.gate), padMesh(E, 'ground-pad', ...(PAD[s.kind] || PAD.bags))];
    st.fx = addFx({ frame: () => {
      const pad = st.vis && st.vis[1], r = st.r;
      if (!pad) return;
      const tg = r && r.phase === 'drive' && st.phase === 'drive' ? r.target : null;
      pad.visible = !!tg;
      if (tg) { pad.position.set(tg.x, groundY(E, tg.x, tg.z) + 0.05, tg.z); pad.rotation.y = -(tg.h || 0); }
    } });
  },
  tick(M, s, st, E, dt) {
    const g = G(E);
    if (!st.claim || !g) { E.notify('אין כרגע מטוס שצריך את השירות — נסו שוב בעוד רגע', { kind: 'warn' }); return { fail: 'none' }; }
    const p = E.pos();
    const left = st.T - (M.t - st.t0);
    if (st.phase === 'go') {
      // כבר ברחבה (למשל F4) או ליד הטרמינל — נכנסים בשער העובדים ועולים על הכלי
      // (airside — כבר מאחורי הטרמינל, למשל מיד אחרי עבודת קרקע קודמת)
      const airside = st.gate && p.z > st.gate.z + 45 && Math.abs(p.x - st.go.x) < 500;
      const atDepot = airside || (st.depot && D(p, st.depot) < 120);
      const near = D(p, st.gate) < 45;
      if (near !== st.near) { st.near = near; E.stepChanged(M); }
      const through = p.mode === 'foot' && Math.abs(p.x - st.gate.x) < 1.1 && Math.abs(p.z - st.gate.z) < 1;
      if (atDepot || through) {
        st.fromGate = through;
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
    if (st.off !== !inside) { st.off = !inside; E.stepChanged(M); } // ירדו מהכלי על הרחבה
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
    if (r.wait) { st.t0 += dt; if (!st.waitSaid) { st.waitSaid = true; E.notify('המטוס עוד בדרך לעמדה — חכה לו על הסימון הצהוב, מחוץ לכנף', { kind: 'info' }); } }
    else if (st.waitSaid && !st.came) { st.came = true; E.notify('המטוס בעמדה — עבור לסימון הצהוב שליד המטוס', { kind: 'ok' }); E.stepChanged(M); }
    if (r.phase === 'done') return 'done';
    // זמן: נגמר רק לפני שהעבודה התחילה (בזמן תדלוק / דחיפה לא מכשילים)
    if (left <= 0 && r.phase === 'drive') { E.notify('צוות אחר לקח את המטוס — העבודה הלכה', { kind: 'warn' }); return { fail: 'time' }; }
    st.r = r;
    // על הסימון, עומד, אבל לא בכיוון — אומרים מה לתקן
    const turn = r.phase === 'drive' && s.kind !== 'bags' && inside && D(v, r.target) < 4 && (v.kmh || 0) < 4 && Math.abs(angDiff(v.heading, r.target.h || 0)) > 0.5;
    if (turn !== !!st.turn) { st.turn = turn; E.stepChanged(M); }
    return null;
  },
  target(M, s, st, E) {
    if (st.phase === 'go') return st.gate && (st.near ? { ...st.gate, radius: 1.5, label: 'שער העובדים' } : { ...st.go, radius: 40, label: 'שער העובדים בטרמינל' });
    if (st.off) { const v = E.vehicle(st.vid); if (v) return { x: v.x, z: v.z, radius: 4, label: 'הכלי שלך' }; }
    if (st.phase === 'back') return st.depot && { x: st.depot.x, z: st.depot.z, radius: 12, label: 'חניון כלי הרחבה' };
    const r = st.r;
    if (!r) return st.claim && { x: st.claim.target.x, z: st.claim.target.z, radius: 4, label: LABEL[s.kind] };
    if (r.phase === 'hooked' || r.phase === 'work') return null;
    return { x: r.target.x, z: r.target.z, radius: r.phase === 'deliver' ? 8 : 4, label: r.phase === 'deliver' ? 'דלת הכבודה' : LABEL[s.kind] };
  },
  objective(M, s, st) {
    const c = st.claim;
    const where = c ? `${c.standName}` : '';
    if (st.phase === 'go') return st.near ? 'צא מהרכב ועבור ברגל בשער העובדים (הפתח הצהוב)' : 'סע לטרמינל — שער העובדים';
    if (st.off) return 'חזור לכלי שלך (E) — הוא מסומן';
    if (st.phase === 'back') return 'החזר את המכלית לחניון הכלים ועצור';
    const r = st.r, ph = r ? r.phase : 'drive';
    if (ph === 'drive' && r && r.wait) return `המטוס בדרך ל${where} — חנה על הסימון הצהוב וחכה לו`;
    if (ph === 'drive' && st.turn) return 'אתה במקום — סובב את הכלי לכיוון החץ הצהוב שעל הרחבה';
    if (s.kind === 'fuel') return ph === 'work' ? `מתדלקים… ${Math.round((r.pct || 0) * 100)}%` : `סע אל מול הכנף הימנית של המטוס ב${where} ועצור על הסימון הצהוב, בכיוון החץ`;
    if (s.kind === 'bags') return ph === 'work' ? `פורקים מזוודות… ${Math.round((r.pct || 0) * 100)}%` : ph === 'deliver' ? 'הבא את העגלות לדלת הכבודה בקצה המערבי של הטרמינל' : `סע עם טרקטור המזוודות אל רגל המסוע ב${where} ועצור על הסימון הצהוב`;
    if (ph === 'hooked') return r.planePhase === 'pushback' ? 'דוחפים את המטוס לאחור…' : 'מחובר — ממתינים לאישור דחיפה';
    return `סע עם הגורר אל מול האף של המטוס ב${where} — פנים אל המטוס, ועצור על הסימון הצהוב`;
  },
  timeLeft(M, s, st) { return st.T ? Math.max(0, st.T - (M.t - st.t0)) : null; },
  exit(M, s, st, E) {
    const g = G(E);
    if (g) g.release();
    st.done = true;
    if (st.fx) { removeFx(st.fx); st.fx = null; }
    for (const m of st.vis || []) m.userData.dispose();
    st.vis = null;
    // סיום / ביטול / כישלון על הרחבה: יוצאים ברגל משער העובדים, ליד הרכב שחנה בחוץ (לא בטעינת שמירה — שם השחקן כבר לא על הכלי)
    try {
      const P = E.api('player');
      if (st.vid && st.gate && P.vehicle() === st.vid) {
        const U = E.api('ui');
        U.fade(true, 250);
        P.exit(true); P.teleport(st.gate.x, st.gate.z - 2.4, 0);
        E.api('vehicles').despawn(st.vid);
        U.fade(false, 600);
      } else if (st.vid && E.api('vehicles').get(st.vid)) E.api('vehicles').despawn(st.vid); // ירדו ממנו / כישלון: הכלי לא נשאר על הרחבה ליד הבא אחריו
    } catch { /* */ }
  },
  debug: (st) => ({ phase: st.phase, r: st.r ? st.r.phase : null, kind: st.kind, plane: st.claim ? st.claim.plane : null }),
};
