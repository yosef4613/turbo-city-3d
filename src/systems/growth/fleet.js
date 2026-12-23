// הצי של טורבו ברחובות (growth): 4/7/11/15 כלי צי לפי השלב, בצהוב טורבו (ודגמי turbo_* עם הלוגו כשהם קיימים).
// כלי הצי *מחליפים* רכבים רגילים של התנועה (traffic.setFleet) ולא נוספים עליהם: כשנולד רכב וחסר כלי צי — נולד כלי צי.
// לכן הם נוסעים גם בזמן משימה, נעלמים כמו כל רכב, ולא עוברים מחצית מהתנועה. אחרי עליית שלב — traffic.refreshFleet.
const TURBO = 0xF5B700;
const MAX = 15;
// [מספר היעד המינימלי, הדגמים לפי הסדר] — ככל שגדלים: טנדרים וואנים → גררים ואמבולנס → משאיות → הכול ואוטובוסון
const MIX = [
  [15, ['truck', 'tow', 'light', 'bus', 'truck', 'pickup', 'ambulance', 'truck', 'van', 'heavytow', 'truck', 'taxi', 'light']],
  [11, ['truck', 'tow', 'pickup', 'light', 'van', 'ambulance', 'truck']],
  [7, ['tow', 'pickup', 'van', 'ambulance', 'tow', 'van']],
  [1, ['pickup', 'van']],
];
// הדגם הרגיל (בצהוב) כשאין דגם turbo_* (אוטובוסון — ואן ארוך). בדגמי turbo_* הצהוב והלוגו כבר בפנים — בלי צבע
export const own = (type) => type.startsWith('turbo_');
const PLAIN = { truck: 'truck', tow: 'tow', pickup: 'pickup', van: 'servicevan', bus: 'longvan', ambulance: 'ambulance', light: 'lighttruck', heavytow: 'heavytow', taxi: 'taxi' };

export function fleetModel(ctx, kind) {
  let types = null;
  try { types = ctx.api('vehicles').types(); } catch (e) { /* */ }
  const t = 'turbo_' + kind;
  return types && types.includes(t) ? t : PLAIN[kind] || kind;
}

export function createFleet(ctx) {
  let want = 0, cap = 0, seq = 0, born = 0, fresh = false, wait = 0;
  let reg = null; // ה-api של התנועה שאצלו נרשמנו
  const opt = { type: 'pickup', color: TURBO, own: false };
  const A = (id) => { try { return ctx.api(id); } catch (e) { return null; } };

  // נקרא מהתנועה לפני כל הופעה של רכב רגיל
  function next(target) {
    cap = Math.min(want, target >> 1);
    if (!reg || reg.fleetCount() >= cap) return null;
    const list = MIX.find((m) => want >= m[0]);
    if (!list) return null;
    opt.type = fleetModel(ctx, list[1][seq++ % list[1].length]);
    opt.own = own(opt.type);
    born++;
    return opt;
  }
  function register() {
    const T = A('traffic');
    if (T && T !== reg && typeof T.setFleet === 'function') { reg = T; T.setFleet(next); }
    return reg;
  }

  return {
    setCount(n) {
      const w = Math.max(0, Math.min(MAX, n | 0));
      if (w > want) fresh = true;
      want = w;
      register();
    },
    update(dt, tick) {
      if (tick % 30 !== 0) return;
      const T = register();
      if (!T || !want) return;
      const s = T.fleetStats();
      cap = Math.min(want, s.target >> 1);
      // היעד של התנועה ירד (למשל בתחילת משימה) — שהצי לא יהיה רוב התנועה
      if (s.count > cap + 1) { fresh = false; if (--wait <= 0) { T.refreshFleet(cap - s.count); wait = 10; } return; }
      if (s.count >= cap) { fresh = false; return; }
      // אחרי עליית שלב — מחליפים מיד את מה שלא רואים; אחר כך — כלי אחד כל 5 שניות עד שמגיעים ליעד
      if (fresh) { T.refreshFleet(cap - s.count); fresh = false; wait = 10; } else if (--wait <= 0) { T.refreshFleet(1); wait = 10; }
    },
    info() {
      const s = reg ? reg.fleetStats() : null;
      const list = s ? s.list : [];
      return { want, cap: s ? Math.min(want, s.target >> 1) : cap, count: list.length, spawned: born, traffic: s ? s.traffic : 0, target: s ? s.target : 0, vids: list.map((c) => c.vid), types: list.map((c) => c.type) };
    },
    dispose() { if (reg) reg.setFleet(null); reg = null; want = 0; },
  };
}
