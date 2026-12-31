// "אף פעם לא תקועים" (r8-clear) — איפה בדיוק הדבר הבא, גם בתוך מבנה ובקומה אחרת, ומה אומרים למי שמחפש.
// פעם אחת לכל המשימות, העבודות וסיפורי הצד; שלב שיודע יותר מוסיף (רשות):
//   help(M, s, st, E)  → טקסט הרמז לשלב הפנימי של עכשיו (או בנתונים: helps: {"walk": "…"} לפי st.phase / st.ph)
//   guideAt(M, s, st, E) → {x, y?, z, label} — המקום המדויק (y — הרצפה), כשה-target הרגיל לא מספיק · false — אין מה לסמן
// point() — הסדר: guideAt של השלב · המקום של הסיפור בחדר (R.goal / הטבעת) · החץ הצהוב של הפעולות (REAL.setMark) · ה-target.
import { guide as homeWay } from './actions/ch8_kit.js';
import { sideOf, dist } from './goals.js';

const NEAR = 1.6; // קרוב מזה כבר לא מצביעים
const ASK_R = 2.6; // מאיזה מרחק שואלים דמות "מה עכשיו?"
const KEYS = /^([A-Z]) — (.+)/;
const quiet = (fn, d = null) => { try { return fn(); } catch { return d; } };

// h: { api, M(), H(step), E, target(), objective(), pos(), cur() → המצב של real.js, indoors() }
export function createGuide(h) {
  const R0 = () => quiet(() => { const RM = h.api('city').rooms(); return RM && RM.inside() ? RM.R() : null; });
  // איפה יוסף באמת: בתוך מבנה הגוף הרגיל נשאר ליד הדלת, והמקום הוא של "הבובה"
  function me() {
    const p = h.pos(), P = h.api('player'), q = P.puppetPos ? quiet(() => P.puppetPos()) : null;
    return q ? { x: q.x, y: q.y, z: q.z, heading: q.heading, vid: null, kmh: 0, room: true } : { ...p, room: false };
  }
  const floorY = (x, z) => quiet(() => { const y = h.api('city').heightOnRoad(x, z); return Number.isFinite(y) ? y : h.api('world').heightAt(x, z); }, 0) || 0;

  // בחדר של rooms: נקודה בקואורדינטות המבנה → עולם. קומה אחרת — קודם המעלית, אם יש פעולה כזאת בקומה שלנו
  function inRoom(R, g, label) {
    const si = g.storey ?? 0;
    if (si !== R.st.si) {
      const up = si > R.st.si, a = quiet(() => h.api('city').rooms().actions().find((q) => q.storey === R.st.si && /מעלית/.test(q.text || '')));
      if (a) return at(R, a, R.st.si, up ? 'המעלית — למעלה' : 'המעלית — למטה');
      // מדרגות: הקצה שבקומה שלנו (dir — לאן עולים). המעבר בין קומות הוא בגרם של הקומה התחתונה
      const low = up ? R.st.si : R.st.si - 1, L = ((R.plan.storeys[low] || {}).stairs || []).filter((q) => !/hidden/.test(q.room || ''));
      let b = null, bd = 1e9;
      for (const q of L) {
        const [x0, z0, x1, z1] = q.r, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = up ? 0.7 : -0.7, e = { n: [cx, up ? z1 + k : z0 + k], s: [cx, up ? z0 - k : z1 - k], e: [up ? x0 - k : x1 - k, cz], w: [up ? x1 + k : x0 + k, cz] }[q.dir || 'n'];
        const d = Math.hypot(e[0] - R.st.x, e[1] - R.st.z);
        if (d < bd) { bd = d; b = { x: e[0], z: e[1] }; }
      }
      if (b) return at(R, b, R.st.si, up ? 'המדרגות — למעלה' : 'המדרגות — למטה');
      return at(R, g, si, label || (up ? 'למעלה' : 'למטה'));
    }
    return at(R, g, si, label);
  }
  const at = (R, q, si, label) => { const w = R.world3(q.x, 0, q.z, si); return { x: w.x, y: w.y, z: w.z, label: label || 'לכאן', room: true }; };
  function exitOf(R) {
    const L = quiet(() => h.api('city').rooms().exits(), []) || [], st = R.st;
    let b = null, bd = 1e9;
    for (const e of L) { const d = Math.hypot(e.x - st.x, e.z - st.z) + (e.storey === st.si ? 0 : 500); if (d < bd) { bd = d; b = e; } }
    return b ? inRoom(R, { x: b.x, z: b.z, storey: b.storey }, 'היציאה') : null;
  }

  // נכנסו לבניין עם השק ביד, והרכב חונה צמוד לקיר: הפנים רחבים מהחזית, ותא המטען "נופל" בתוך החדר (m21, תחנת הכיבוי) — היציאה, ולא קיר
  const trunkOut = (M, s, tg) => s.type === 'deliver' && /^(load|unload)$/.test((M.st || {}).phase || '') && /^(תא המטען|הדלת האחורית|מקדימה)$/.test(tg.label || '');
  function point() {
    const M = h.M(), s = M && M.step;
    if (!s || M.introWait || (M.st || {}).seq || (M.st || {}).cine) return null;
    const H = h.H(s), q = H.guideAt ? quiet(() => H.guideAt(M, s, M.st, h.E)) : null;
    if (q === false) return null;
    if (q && Number.isFinite(q.x)) return { ...q, y: Number.isFinite(q.y) ? q.y : floorY(q.x, q.z), label: q.label || '' };
    const p = me(), R = R0(), tg = h.target();
    if (R) {
      if (R.goal && Number.isFinite(R.goal.x)) return inRoom(R, R.goal, R.goal.label);
      const b = quiet(() => h.api('city').rooms().where());
      // היעד בחוץ, גם כשהוא קרוב (הרכב שליד בית החולים): קודם מראים את היציאה, ולא קיר
      if (tg && b) { const x = tg.x - (b.x - R.st.x), z = tg.z - (b.z - R.st.z), in_ = R.plan.storeys.some((S) => S.rooms.some((q) => x > q.x0 - 0.8 && x < q.x1 + 0.8 && z > q.z0 - 0.8 && z < q.z1 + 0.8)); if (!in_ || trunkOut(M, s, tg) || /^(vehicle|role)$/.test(quiet(() => h.need()) || '')) return exitOf(R); }
      const r = R.ringMe;
      // הטבעת שליד דלת החוצה (m08.s1, m09.s4): "היציאה", ולא "לכאן" או שם המקום שנוסעים אליו אחר כך
      const ex = r && r.visible && (quiet(() => h.api('city').rooms().exits(), []) || []).find((e) => e.storey === (R.ringSi || 0) && Math.hypot(e.x - r.position.x, e.z - r.position.z) < 2.2);
      if (ex) return inRoom(R, { x: ex.x, z: ex.z, storey: ex.storey }, 'היציאה');
      if (r && r.visible) return inRoom(R, { x: r.position.x, z: r.position.z, storey: R.ringSi || 0 }, tg && tg.label);
    }
    // בתוך הבית, והיעד בחוץ: המדרגות, ואז הדלת — לא חץ אל המרינה דרך הקיר (m20 מתחילה בחדר השינה)
    const W = quiet(() => { const H8 = h.api('home'); return H8 && H8.inside && H8.inside() && H8.walker ? H8.walker() : null; });
    if (W && tg && Math.hypot(tg.x - W.x, tg.z - W.z) > 45) { const q = quiet(() => homeWay(h.E, { x: tg.x, z: tg.z })); if (q && (q.stairs || q.door)) return { x: q.mx ?? q.x, y: q.y, z: q.mz ?? q.z, label: q.stairs ? 'המדרגות — למטה' : 'היציאה', room: true }; }
    const c = h.cur(), k = c && c.mark;
    if (k && (!tg || Math.hypot(tg.x - k.x, tg.z - k.z) < 25) && Math.hypot(k.x - p.x, k.z - p.z) < 60) return { x: k.x, y: k.y, z: k.z, top: k.top || 0.6, label: (tg && tg.label) || '' };
    if (!tg) return R && /(^|[!·.] ?)צא מ/.test(h.objective() || '') ? exitOf(R) : null; // "צא מהעירייה" בלי מטרה (m26): החץ מראה את היציאה
    return { x: tg.x, y: Number.isFinite(tg.y) ? tg.y : floorY(tg.x, tg.z), z: tg.z, label: tg.label || '', far: true };
  }

  // הטקסט: של השלב הפנימי, של השלב, ואחרת — מה שהמטרה אומרת ואיפה זה
  function own() {
    const M = h.M(), s = M && M.step;
    if (!s) return '';
    const H = h.H(s), st = M.st || {}, a = H.help ? quiet(() => H.help(M, s, st, h.E)) : null;
    return a || (s.helps && (s.helps[st.phase] || s.helps[st.ph])) || '';
  }
  function where(q = point()) {
    if (!q) return '';
    const p = me(), d = Math.hypot(q.x - p.x, q.z - p.z), up = q.y - (p.y || 0);
    if (d <= NEAR) return '';
    const floor = p.room && Math.abs(up) > 2.2 && d < 60 ? (up > 0 ? ', קומה למעלה' : ', קומה למטה') : '';
    return `${q.label || 'היעד'} — ${dist(d)}, ${sideOf(p, q)}${floor}`;
  }
  // מה דמות עונה למי ששואל אותה באמצע שלב: ההסבר, ולאן
  function answer() {
    const M = h.M(), s = M && M.step;
    if (!s || M.introWait) return '';
    const text = own() || s.help || h.objective() || '', w = text.length < 70 ? where() : '';
    return [text, w && !text.includes(w.split(' — ')[0]) ? w : ''].filter(Boolean).join(' · ').replace(/^([A-Z]) — /, 'לחץ $1: ');
  }

  // דמות של הסיפור שעומדת ליד: F — שואלים אותה. לא כשהמשימה עצמה מחכה ל-F, ולא כשהיא היעד של שיחה
  const ask = { id: null, t: 0 };
  function askId() {
    const M = h.M();
    if (!M || !M.step || M.introWait || /(^|· )F — /.test(h.objective() || '') || (M.st || {}).phase === 'talk') return null;
    const p = me();
    if (p.vid || h.pos().mode !== 'foot') return null;
    const N = h.api('npc'), who = M.st && M.st.who;
    if (!N.list || !N.get || (N.conversing && N.conversing())) return null;
    let id = null, bd = ASK_R;
    for (const k of N.list()) {
      if (k === who && M.st.phase === 'walk') continue; // השיחה איתו מתחילה לבד
      const g = N.get(k);
      if (!g || g.visible === false || g.rider || g.ride || g.state === 'walk' || Math.abs((g.y || 0) - (p.y || 0)) > 2) continue;
      const d = Math.hypot(g.x - p.x, g.z - p.z);
      if (d < bd) { bd = d; id = k; }
    }
    return id;
  }

  return {
    /** סוף שלב: היעד שהשלב שם בחדר לא עובר לשלב הבא */
    stepEnd() { const R = R0(); if (R) R.goal = null; ask.id = null; },
    me, point, own, where, answer,
    near: () => ask.id,
    tick(dt) { ask.t += dt; if (ask.t > 0.25) { ask.t = 0; ask.id = quiet(askId); } return ask.id; },
    keys: (o) => { const k = KEYS.exec(o || ''); return k ? { key: k[1], text: k[2] } : null; },
  };
}
