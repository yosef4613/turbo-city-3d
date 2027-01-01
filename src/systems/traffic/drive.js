// תנועה — הנהיגה: IDM (שמירת מרחק), MOBIL (החלפת נתיב), הזמנת צומת, כיכרות, רמזורים ושחרור קיפאון.
// הנוסחאות (כתובות כאן מחדש, בלי קוד חיצוני):
//   IDM:   a = a0·[1 − (v/v0)^4 − (s*/s)^2],   s* = s0 + max(0, v·T + v·Δv / (2·√(a0·b)))
//   MOBIL: ã_c − a_c + p·(ã_n − a_n) > Δa_th,  ובטיחות: ã_n ≥ −b_safe  (c — אני, n — העוקב החדש)
// המצב של כל רכב הוא "תכנון" על גרף הנתיבים (lane, s, path). הרכב עצמו נוהג דרך vehicles.setControls ("רכב אחד, שני נהגים");
// בכל צעד קוראים את המיקום האמיתי (vehicles.get), מטילים על הנתיב ומחשבים תאוצה, הגה, גז ובלם.
import { pointAt, project } from './lanes.js';
import { HARBOR } from '../../shared/bigbridges.js';
import { XING } from '../../shared/crossing.js';
const FACE_M = 2; // מ' נוספים מול שחקן שעומד אף מול אף
const TIGHT_K = 1.2; // כמה דרך צריך לכל מטר של סטייה הצידה
const STAND = { pseudo: true, ref: 'player', v: 0, len: 0, s: 0, holds: [], path: [] }; // השחקן עומד ממש לפניי (playerAhead)
const GATE = { pseudo: true, v: 0, len: 0, s: 0, holds: [], path: [] }; // המחסום של גשר המגדלים (כמו מכשול עומד)

export const STOP_GAP = 0.7;
const TAU = Math.PI * 2;

// סבב 4 (הקצאות): הגוף גדול מכדי להיכנס ב-inline אצל כל הקוראים, וכל מספר עשרוני שעובר בקריאה כזו "נארז" (4 ארגומנטים
// והתוצאה, לכל רכב בכל צעד) — לכן המספרים עוברים דרך _io, ו-idm עצמה היא עטיפה קטנה. אותו חישוב
const _io = new Float64Array(5);
export function idm(v, v0, gap, dv, p) { _io[0] = v; _io[1] = v0; _io[2] = gap; _io[3] = dv; idmBody(p); return _io[4]; }
function idmBody(p) {
  const v = _io[0], v0 = _io[1], gap = _io[2], dv = _io[3];
  const vv = v < 0 ? 0 : v;
  const free = 1 - Math.pow(vv / Math.max(0.5, v0), 4);
  if (gap >= 1e8) { _io[4] = Math.max(-9, p.a * free); return; }
  const ss = p.s0 + Math.max(0, vv * p.T + (vv * dv) / (2 * Math.sqrt(p.a * p.b)));
  const g = gap < 0.05 ? 0.05 : gap;
  _io[4] = Math.max(-9, p.a * (free - (ss / g) * (ss / g)));
}

// רמזור: מצב לכל שלב בזמן t. מחזור: ירוק0, צהוב, אדום־לכולם, ירוק1, צהוב, אדום־לכולם
export const SIG_Y = 3, SIG_AR = 2;
export function sigState(sg, phase, t) {
  const g0 = sg.g[0], g1 = sg.g[1];
  const cyc = g0 + g1 + 2 * SIG_Y + 2 * SIG_AR;
  let u = (t + sg.off) % cyc;
  if (u < 0) u += cyc;
  if (phase === 0) return u < g0 ? 'green' : u < g0 + SIG_Y ? 'yellow' : 'red';
  const b = g0 + SIG_Y + SIG_AR;
  return u >= b && u < b + g1 ? 'green' : u >= b + g1 && u < b + g1 + SIG_Y ? 'yellow' : 'red';
}

/**
 * createDriver(env) — הלוגיקה של כל הרכבים. env: { net, lanes, rng, now() (זמן הסימולציה), cfg, hooks }
 * הסוכן (agent) — אובייקט ממאגר; השדות מאותחלים ב-initAgent.
 */
export function createDriver(env) {
  const { net } = env;
  const L = net.lanes;
  const tmp = { x: 0.5, z: 0.5, tx: 0.5, tz: 0.5, i: 0 }; // (0.5 — שדות עשרוניים ב-V8 מההתחלה; תמיד נכתבים לפני קריאה)
  const tmp2 = { x: 0.5, z: 0.5, tx: 0.5, tz: 0.5, i: 0 };
  const pr = { s: 0.5, d: 0.5, i: 0, dist: 0.5 };
  let step = 0;
  // קטע טבעת → המחברים שנכנסים לכיכר בסופו (למי שבטבעת: מישהו מחכה שם הרבה — נותנים לאחד להיכנס)
  const ringIn = new Map();
  for (const c of L) if (c.entryRing >= 0) { const P = net.rings[c.entryRing].ports[c.entryPort]; if (P && P.inLane != null) { let l = ringIn.get(P.inLane); if (!l) ringIn.set(P.inLane, (l = [])); l.push(c); } }
  function letIn(ln) {
    const l = ringIn.get(ln.id);
    if (l) for (let i = 0; i < l.length; i++) { const c = l[i], w = c.waiter; if (w && !w.dead && c.waitStep >= step - 15 && w.jamT > 5 && w.v < 1 && w.path[0] === c && !holds(w, c) && (freeSpace(L[c.to], w) > w.len + 1.5 || (L[c.to].cars && L[c.to].cars.length && L[c.to].cars[0].v > 2))) return w; }
    return null;
  }

  // ---------- רשימות הרכבים בכל נתיב ----------
  // הנתיבים שיש בהם משהו (רכבים, רוחות, זנבות, הזמנות) — מערך + דגל בנתיב (act), בלי Set ואיטרטורים בכל צעד
  const active = [];
  const activate = (ln) => { if (!ln.act) { ln.act = true; active.push(ln); } };
  function laneAdd(ln, a) { if (!ln.cars) ln.cars = []; ln.cars.push(a); activate(ln); }
  function laneRemove(ln, a) { if (!ln || !ln.cars) return; const i = ln.cars.indexOf(a); if (i >= 0) ln.cars.splice(i, 1); }
  function ghostAdd(ln, a) { if (!ln.ghosts) ln.ghosts = []; if (!ln.ghosts.includes(a)) ln.ghosts.push(a); activate(ln); }
  function ghostRemove(ln, a) { if (!ln || !ln.ghosts) return; const i = ln.ghosts.indexOf(a); if (i >= 0) ln.ghosts.splice(i, 1); }
  function sortLanes() {
    let w = 0;
    for (let k = 0; k < active.length; k++) {
      const ln = active[k];
      const c = ln.cars;
      if ((!c || !c.length) && (!ln.ghosts || !ln.ghosts.length) && (!ln.tails || !ln.tails.length) && (!ln.inbound || !ln.inbound.length) && (!ln.holders || !ln.holders.length)) { ln.act = false; continue; }
      active[w++] = ln;
      if (!c) continue;
      for (let i = 1; i < c.length; i++) {
        const x = c[i];
        let j = i - 1;
        while (j >= 0 && c[j].s > x.s) { c[j + 1] = c[j]; j--; }
        c[j + 1] = x;
      }
    }
    active.length = w;
  }

  // ---------- הזמנות בצמתים ----------
  function releaseOne(a, c) {
    if (c.holders) { const i = c.holders.indexOf(a); if (i >= 0) c.holders.splice(i, 1); }
    const T = L[c.to];
    if (T && T.inbound) { const i = T.inbound.indexOf(a); if (i >= 0) T.inbound.splice(i, 1); }
    const k = a.holds.indexOf(c);
    if (k >= 0) a.holds.splice(k, 1);
  }
  function release(a) {
    while (a.holds.length) releaseOne(a, a.holds[a.holds.length - 1]);
    a.holdT = 0;
  }
  const holds = (a, c) => a.holds.indexOf(c) >= 0;
  const me = (a, c) => c === a || (c.mine !== null && c.mine === a.vid) || (c.pseudo && c.ref === a.offRef); // אני, הנגרר שלי (מכשול שנרשם עם mine — systems/port/trailer.js), או הרשומה שלי בנתיבים שהוסטתי אליהם
  // כמה הרכב התקדם על המחבר (האחורי) — לבדיקת "עבר את אזור הקונפליקט"
  function progressOn(h, c) {
    if (h.lane === c) return h.s - h.len / 2;
    if (h.lane.id === c.to) return c.L + h.s - h.len / 2;
    return -1e9;
  }
  // מקום פנוי בתחילת נתיב (עד האחורי של הרכב הראשון), פחות מי שכבר בדרך אליו
  function freeSpace(T, a) {
    let free = T.L;
    const c = T.cars;
    if (c && c.length) {
      const sq = !!a && a.sqzT > 0 && T.right < 0;
      for (let i = 0; i < c.length; i++) {
        const q = c[i], r = q.s - q.len / 2;
        // נצמדים ימינה (index: sqzT): מי שעומד ליד קו האמצע, ויש מקום לעבור לידו — לא תופס את הנתיב
        if (sq && q.pseudo && !q.zeb && q.lat != null && Math.abs(q.v) < 1.5 && 1.2 - q.lat > (q.wid + a.wid) / 2 + 0.15) continue;
        // הכבאית: כלי שעומד בצד, ויש מקום לעבור לידו — לא תופס את הנתיב
        if (a && a.halt && q.pseudo && !q.zeb && q.lat != null && Math.abs(q.lat) > (q.wid + a.wid) / 2 + 0.1) continue;
        if (r < free && !me(a, q)) free = r;
      }
    }
    const tg = T.ghosts;
    if (tg) for (let i = 0; i < tg.length; i++) { const g = tg[i]; const r = g.s - g.len / 2; if (r < free && !me(a, g)) free = r; }
    // מי שבדרך לנתיב הזה — אלא אם הוא מאחוריי באותו נתיב (הוא ייכנס אחריי, לא לפניי)
    const ti = T.inbound;
    if (ti) for (let i = 0; i < ti.length; i++) { const h = ti[i]; if (!me(a, h) && !behindMe(h, a)) free -= h.len + 2.2; }
    // נתיב קצר מאוד (קטע של 1–14 מ' בין צמתים/כיכר) — מסתכלים גם על הבא אחריו במסלול שלי (או היחיד):
    // אחרת רכב לא "נכנס" לקטע שקצר ממנו ונתקע לנצח מולו
    if (free >= T.L - 0.01 && T.L < 14) {
      let N = null;
      if (a && a.path) { const k = a.path.indexOf(T); if (k >= 0 && a.path[k + 1]) N = a.path[k + 1]; }
      if (!N && T.next.length === 1) N = L[T.next[0]];
      if (!N && T.next.length > 1) {
        // לא ידוע לאן ממשיכים: הקטע הבא הכי פנוי (הפנייה תיבחר שם)
        let bf = -1;
        for (let i = 0; i < T.next.length; i++) { const X = L[T.next[i]]; const f = X.cars && X.cars.length ? X.cars[0].s - X.cars[0].len / 2 : X.L; if (f > bf) { bf = f; N = X; } }
      }
      if (N) {
        let f2 = N.L;
        const nc = N.cars, ng = N.ghosts, nh = N.holders, ni = N.inbound;
        if (nc) for (let i = 0; i < nc.length; i++) { const c2 = nc[i]; if (me(a, c2)) continue; const r = c2.s - c2.len / 2; if (r < f2) f2 = r; }
        if (ng) for (let i = 0; i < ng.length; i++) { const g = ng[i]; if (me(a, g)) continue; const r = g.s - g.len / 2; if (r < f2) f2 = r; }
        if (nh) for (let i = 0; i < nh.length; i++) { const h = nh[i]; if (!me(a, h)) f2 = Math.min(f2, Math.max(0, h.lane === N ? h.s - h.len / 2 : 0)); }
        if (ni) for (let i = 0; i < ni.length; i++) { const h = ni[i]; if (!me(a, h) && !behindMe(h, a)) f2 -= h.len + 2.2; }
        free = T.L + Math.max(0, f2);
      }
    }
    return free;
  }
  const behindMe = (h, a) => !!a && h.lane === a.lane && h.s < a.s;
  const hot = { a: null, node: -1, group: -1, step: -99 }; // הצומת שהכבאית עומדת להיכנס אליו
  function tryAcquire(a, c, dEnd, from) {
    if (holds(a, c)) return true;
    from = from || L[c.from];
    // כבאית עם צפירה מתקרבת לצומת הזה מרחוב אחר: מי שעוד יכול לעצור נותן לה לעבור (hot נכתב ב-control של הכבאית)
    if (hot.a && step - hot.step < 5 && c.node === hot.node && !a.halt && from.group !== hot.group && c.node >= 0 && dEnd > (a.v * a.v) / (2 * 3.2) + 0.5) { a.jrr = 'junction'; return false; }
    // רמזור. קטע קצרצר בין שני חלקים של אותו צומת, והרכב כבר בתוכו: מפנים את הצומת גם באדום (עדיין רק כשהדרך פנויה).
    // קודם הוא עמד באמצע וחיכה לאור, מי שמולו עשה אותו דבר, ושניהם חסמו זה את זה דקות
    if (from.sig && !a.ignoreSig && !(from.L < 4 && (a.lane === from || a.lane.kind === 'conn'))) {
      const sg = net.signals[from.sig.s];
      const st = sigState(sg, from.sig.phase, env.now());
      if (st === 'red') { a.jrr = 'signal'; return false; }
      if (st === 'yellow' && dEnd > (a.v * a.v) / (2 * 3.2) + 1.0) { a.jrr = 'signal'; return false; }
    }
    // מעבר חצייה על המחבר (קו העצירה לפניו): מישהו חוצה או מחכה לחצות — לא נכנסים לצומת, אלא אם כבר אי אפשר לעצור
    if ((a.halt ? c.pedHard : c.pedStep) >= step - 1 && dEnd > (a.v * a.v) / (2 * 3.4) + 0.2) { a.jrr = 'ped'; return false; }
    // לא מזמינים צומת לפני הרכב שלפניי בנתיב (שעדיין מחכה): אחרת הוא מחכה לי ואני לו — מעגל
    const fc = from.cars;
    if (fc) for (let i = 0; i < fc.length; i++) {
      const h = fc[i];
      if (me(a, h) || h.pseudo || h.s <= a.s) continue;
      // בטבעת: מי שלפניי ממשיך בסיבוב (לא מזמין כלום) — הוא לא מחכה, ולא מונע ממני לצאת. בלי זה בכיכר צפופה אף אחד לא
      // יכול היה לצאת, וכולם הסתובבו בה לנצח וחסמו את הכניסות
      if (from.kind === 'ring' && h.path[0] && h.path[0].kind === 'ring') continue;
      let go = false;
      for (let j = 0; j < h.holds.length; j++) if (h.holds[j].from === from.id) { go = true; break; }
      if (!go) { a.jrr = 'leader'; a.jBlock = h; return false; }
      break;
    }
    // תקוע הרבה זמן (index: pushT2): נכנסים כשכל מי שבדרך עומד ולא נמצא בתוך המסלול שלי
    const squeeze = a.pushT2 > 0 && canSqueeze(a, c);
    if (squeeze) { take(a, c); return true; }
    // כניסה לכיכר: רווח בטבעת
    if (c.entryRing >= 0 && !ringGap(a, c)) { a.jrr = 'yield'; return false; }
    // קונפליקטים
    const conf = c.conf;
    for (let k = 0; k < conf.length; k++) {
      const C = L[conf[k].c];
      const hs = C.holders;
      if (hs && hs.length) {
        for (let m = 0; m < hs.length; m++) {
          const h = hs[m];
          if (me(a, h) || behindMe(h, a)) continue;
          if (progressOn(h, C) < conf[k].end) { a.jrr = 'junction'; a.jBlock = h; return false; }
        }
      }
    }
    // מי שמחכה הרבה זמן במחבר מתנגש — קודם לו (אלא אם אני כבר לא יכול לעצור). מי שעומד באדום לא מתחרה: בלי זה עבר רכב אחד בכל ירוק
    const committed = dEnd < (a.v * a.v) / (2 * 4.5) + 0.3;
    if (!committed) {
      for (let k = 0; k < conf.length; k++) {
        const C = L[conf[k].c];
        const w = C.waiter;
        if (w && w !== a && w.jrr !== 'signal' && !behindMe(w, a) && C.waitStep >= step - 1 && w.waitT > 2.5 && (w.waitT > a.waitT + 0.5 || (Math.abs(w.waitT - a.waitT) <= 0.5 && w.id < a.id))) {
          a.jrr = 'junction'; a.jBlock = w; return false;
        }
      }
    }
    // נתיבים שעוברים בקופסה: אין רכב בתוך האזור או מתקרב אליו
    if (c.cross) {
      for (let k = 0; k < c.cross.length; k++) {
        const z = c.cross[k];
        const Z = L[z.lane];
        const cs = Z.cars;
        if (!cs) continue;
        for (let i = 0; i < cs.length; i++) {
          const h = cs[i];
          if (me(a, h)) continue;
          const rear = h.s - h.len / 2, fr = h.s + h.len / 2;
          if (rear < z.s1 + 1.0 && fr > z.s0 - (Math.max(0, h.v) * 2.2 + 3)) { a.jrr = 'junction'; a.jBlock = h.pseudo ? null : h; return false; }
        }
      }
    }
    // רכב ארוך בפנייה צפופה מתרחב: מחכים שהנתיבים הנגדיים של היעד יהיו פנויים ליד הצומת
    if (a.wb > 4 && c.minR != null && c.minR < a.wb / 0.55 + 2 && (c.turn === 'R' || c.turn === 'L')) {
      const T0 = L[c.to];
      const opp = net.groups.get(T0.group ^ 1);
      if (opp) for (let k = 0; k < opp.length; k++) {
        const O = L[opp[k]], oc = O.cars;
        if (oc) for (let i = 0; i < oc.length; i++) { const h = oc[i]; if (!me(a, h) && h.s + h.len / 2 > O.L - 14) { a.jrr = 'junction'; a.jBlock = null; return false; } }
      }
    }
    // הקופסה: יש מקום אחרי הצומת?
    const T = L[c.to];
    if (c.entryRing < 0) {
      const need = Math.min(a.len + 2.4, Math.max(2, T.L - 0.5));
      if (freeSpace(T, a) < need) {
        a.jrr = 'space';
        a.jBlock = T.cars && T.cars.length ? T.cars[0] : null;
        return false;
      }
    }
    take(a, c);
    return true;
  }
  function take(a, c) {
    const T = L[c.to];
    if (!c.holders) c.holders = [];
    c.holders.push(a);
    if (!T.inbound) T.inbound = [];
    T.inbound.push(a);
    activate(c); activate(T);
    a.holds.push(c);
    a.holdT = 0;
  }
  // כל מי שמחזיק מחבר מתנגש — עומד, ועוד לפני נקודת החיתוך; ובתחילת היעד יש מקום לפגוש שלי
  function canSqueeze(a, c) {
    const conf = c.conf;
    for (let k = 0; k < conf.length; k++) {
      const C = L[conf[k].c], hs = C.holders;
      if (hs) for (let m = 0; m < hs.length; m++) {
        const h = hs[m];
        if (me(a, h) || behindMe(h, a)) continue;
        if (progressOn(h, C) >= conf[k].end) continue;
        if (Math.abs(h.v) > 0.4 || (h.lane === C && h.s + h.len / 2 > conf[k].start - 0.4) || h.lane.id === C.to) return false;
      }
    }
    if (c.cross) for (let k = 0; k < c.cross.length; k++) {
      const z = c.cross[k], cs = L[z.lane].cars;
      if (cs) for (let i = 0; i < cs.length; i++) { const h = cs[i]; if (!me(a, h) && h.s - h.len / 2 < z.s1 + 1 && h.s + h.len / 2 > z.s0 - 1 - Math.max(0, h.v) * 2.5) return false; }
    }
    if (c.entryRing >= 0) return ringGap(a, c);
    return freeSpace(L[c.to], a) > Math.min(a.len + 0.8, Math.max(2, L[c.to].L - 0.5));
  }
  function markWaiter(c, a) {
    if (c.waitStep !== step || !c.waiter || a.waitT > c.waiter.waitT) { c.waiter = a; c.waitStep = step; }
  }
  // הכיכר: אין רכב בטבעת שמתקרב לנקודת הכניסה, ויש מקום אחריה
  function ringGap(a, c) {
    const R = net.rings[c.entryRing];
    const T = L[c.to];
    // ככל שמחכים יותר — מסתפקים ברווח קטן יותר (כמו נהג אמיתי); מי שבטבעת רואה אותנו ("merge") ומאט קצת
    const pat = a.jamT > 3 ? Math.min(1, (a.jamT - 3) / 7) : 0;
    const need = a.len + 2.5 - pat;
    if (freeSpace(T, a) < need) return false;
    // אחורה בטבעת: הקטע שנגמר בנקודה, והקטע שלפניו
    const port = R.ports[c.entryPort];
    let U = L[port.inLane];
    let base = 0;
    for (let k = 0; k < 2 && U; k++) {
      const cs = U.cars;
      if (cs) for (let i = 0; i < cs.length; i++) {
        const h = cs[i];
        if (h.pseudo) continue;
        // מי שיוצא בנקודה הזו (בקטע השני) — לא רלוונטי
        if (k === 1 && h.path[0] && h.path[0].exitRing >= 0) continue;
        const dist = base + U.L - h.s - h.len / 2;
        const vh = Math.max(h.v, 3 - 2 * pat);
        if (pat > 0 && Math.abs(h.v) < 0.6 && dist > 0.6) continue; // עצר לפני נקודת הכניסה — נותן לנו להיכנס
        if (dist < 4 - pat + vh * (2.0 - pat)) return false;
      }
      base += U.L;
      const P = R.ports[U.portStart];
      U = P && P.inLane != null ? L[P.inLane] : null;
    }
    return true;
  }

  // ---------- בחירת המשך ----------
  function weightTurn(a, c) {
    const T = L[c.to];
    let w = c.turn === 'S' ? 3 : c.turn === 'R' ? 1.6 : c.turn === 'L' ? 1.3 : c.turn === 'E' ? 1 : 0.08;
    if (!T.main) return 0;
    if (c.busOnly && a.kind !== 'bus') return 0;
    if (c.blocked || T.blocked) w *= 0.02;
    if (a.wb > 4 && c.minR != null && c.minR < a.wb / 0.55 + 1) w *= 0.05;
    const en = T.endNode;
    if (en != null && en >= 0 && T.kind === 'road' && net.J[en] && net.J[en].type === 'end') w *= 0.12;
    if (T.cls === 'highway' && a.kind !== 'bus') w *= env.cfg.highwayBias || 1;
    // תנועה "רק סביב השחקן": רחוק ממנו — נוטים לפנות אליו, כדי שהעיר סביבו תישאר מלאה
    const F = env.focus;
    if (F && F.ok && !a.goal && a.owner === 'traffic') {
      const p = pointAt(T, Math.min(T.L, 30), tmp2);
      const fx = F.x - p.x, fz = F.z - p.z, fl = Math.sqrt(fx * fx + fz * fz) || 1;
      if (fl > 200) w *= Math.exp(Math.min(1.6, (fl - 200) / 120) * ((p.tx * fx + p.tz * fz) / fl));
    }
    if (a.goal) {
      const p = pointAt(T, Math.min(T.L, 30), tmp2);
      const gx = a.goal.x - p.x, gz = a.goal.z - p.z;
      const gl = Math.sqrt(gx * gx + gz * gz) || 1;
      const dot = (p.tx * gx + p.tz * gz) / gl;
      w *= Math.exp((a.behavior === 'flee' ? -2.5 : 2.5) * dot);
    }
    return w;
  }
  // בחירה משוקללת מתוך האפשרויות (optV/optW, optN הראשונות) — מערכים קבועים, בלי אובייקטים בכל בחירה
  const optV = [], optW = [];
  let optN = 0;
  function pickWeighted() {
    let tot = 0;
    for (let i = 0; i < optN; i++) tot += optW[i];
    if (tot <= 0) return optN ? optV[0] : null;
    let r = env.rng.next() * tot;
    for (let i = 0; i < optN; i++) { r -= optW[i]; if (r <= 0) return optV[i]; }
    return optV[optN - 1];
  }
  const oneId = [0];
  // יעד בסוף נתיב כביש: הקבוצה (קשת+כיוון) שאליה יוצאים, או כניסה לכיכר — ringWant(r) (מספר שלילי, לא מחרוזת)
  function chooseWant(ln, a) {
    if (a.route) return routeWant(ln, a); // אוטובוס / מסלול קבוע
    let grp = net.groups.get(ln.group);
    if (!grp) { oneId[0] = ln.id; grp = oneId; }
    optN = 0;
    for (let gi = 0; gi < grp.length; gi++) {
      const nx = L[grp[gi]].next;
      for (let ni = 0; ni < nx.length; ni++) {
        const c = L[nx[ni]];
        if (c.kind !== 'conn') continue;
        const key = c.entryRing >= 0 ? ringWant(c.entryRing) : L[c.to].group;
        let seen = false;
        for (let k = 0; k < optN; k++) if (optV[k] === key) { seen = true; break; }
        if (seen) continue;
        const w = weightTurn(a, c);
        optV[optN] = key; optW[optN] = w; optN++;
      }
    }
    return pickWeighted();
  }
  // אוטובוס: הקבוצה הבאה במסלול
  function routeWant(ln, a) {
    const r = a.route;
    let k = r.groups.indexOf(ln.group, Math.max(0, a.routeK - 1));
    if (k < 0) k = r.groups.indexOf(ln.group);
    if (k < 0) return null;
    return r.groups[(k + 1) % r.groups.length];
  }
  // מחבר מהנתיב הנוכחי שמוביל ליעד (או הכי קרוב לו)
  function connToward(ln, want, a) {
    let best = null, bw = -1;
    const nx = ln.next;
    for (let i = 0; i < nx.length; i++) {
      const c = L[nx[i]];
      if (c.kind !== 'conn') continue;
      if (c.busOnly && a.kind !== 'bus') continue;
      if (want != null && (L[c.to].group === want || (c.entryRing >= 0 && want === ringWant(c.entryRing)))) return c;
    }
    // אין — הכי סביר מהנתיב הזה
    for (let i = 0; i < nx.length; i++) {
      const c = L[nx[i]];
      if (c.kind !== 'conn') continue;
      const w = weightTurn(a, c) + (L[c.to].main ? 0.001 : 0);
      if (w > bw) { bw = w; best = c; }
    }
    return best;
  }
  // בכיכר: לאן יוצאים (קבוצת היציאה)
  function chooseRingExit(a, R, fromGroup) {
    if (a.halt && a.halt.D) { let g = null, bd = Infinity; for (const p of R.ports) if (p.type === 'X' && p.conn != null) { const T = L[L[p.conn].to], d = a.halt.D[T.id]; if (d < bd) { bd = d; g = T.group; } } if (g != null) return g; }
    optN = 0;
    for (let pi = 0; pi < R.ports.length; pi++) {
      const p = R.ports[pi];
      if (p.type !== 'X' || p.conn == null) continue;
      const c = L[p.conn];
      const T = L[c.to];
      if (!T.main) continue;
      const back = fromGroup != null && (T.group ^ 1) === fromGroup;
      let w = back ? 0.05 : 1;
      if (a.route) { w = T.group === a.ringWantG ? 1 : 0; }
      else if (a.goal) {
        const q = pointAt(T, Math.min(T.L, 30), tmp2);
        const gx = a.goal.x - q.x, gz = a.goal.z - q.z;
        w *= Math.exp((a.behavior === 'flee' ? -2.5 : 2.5) * (q.tx * gx + q.tz * gz) / (Math.sqrt(gx * gx + gz * gz) || 1));
      }
      optV[optN] = T.group; optW[optN] = w; optN++;
    }
    return pickWeighted();
  }
  function haltTurn(a, ln) {
    const D = a.halt.D; let best = null, bd = Infinity, exit = null;
    for (let i = 0; i < ln.next.length; i++) {
      const c = L[ln.next[i]]; if (c.kind !== 'conn' || c.busOnly) continue;
      if (c.entryRing >= 0) { const P = net.rings[c.entryRing].ports; for (let k = 0; k < P.length; k++) { const q = P[k]; if (q.type !== 'X' || q.conn == null) continue; const T = L[L[q.conn].to], d = 60 + D[T.id]; if (d < bd && T.group !== (ln.group ^ 1)) { bd = d; best = c; exit = T.group; } } } else {
        const d = c.L + D[c.to] + (c.minR == null || c.minR >= a.wb / 0.55 + 1 ? 0 : c.minR < 6.6 ? 900 : 90) + (c.blocked ? 900 : 0); if (d < bd) { bd = d; best = c; exit = null; }
      }
    }
    if (exit != null) { a.ringFor = best.entryRing; a.ringLaps = 0; a.ringExitG = exit; }
    return best;
  }
  function successor(a, ln, depth) {
    if (ln.kind === 'conn') return L[ln.to];
    if (ln.kind === 'ring') {
      const R = net.rings[ln.ring];
      const P = R.ports[ln.portEnd];
      let cont = null;
      for (let i = 0; i < ln.next.length; i++) if (L[ln.next[i]].kind === 'ring') cont = L[ln.next[i]];
      if (P.type === 'X' && P.conn != null && a.ringExitG != null && L[L[P.conn].to].group === a.ringExitG) return L[P.conn];
      return cont;
    }
    // הכבאית (halt.D — המרחק מכל נתיב עד השריפה, fire_spot.js): הפנייה שמהנתיב הזה מגיעה הכי מהר
    if (a.halt && a.halt.D) { const c = haltTurn(a, ln); if (c) return c; }
    // כביש
    let want;
    if (ln.group === a.lane.group) {
      if (a.wantFor !== ln.group) { a.want = chooseWant(ln, a); a.wantFor = ln.group; }
      want = a.want;
    } else {
      if (a.nextWantFor !== ln.group) { a.nextWant = chooseWant(ln, a); a.nextWantFor = ln.group; }
      want = a.nextWant;
    }
    const c = connToward(ln, want, a);
    if (c && c.entryRing >= 0 && depth <= 1) {
      // הכיכר: בוחרים יציאה עכשיו
      if (a.ringFor !== c.entryRing) {
        a.ringFor = c.entryRing; a.ringLaps = 0;
        if (a.route) a.ringWantG = routeAfterRing(a, ln);
        a.ringExitG = chooseRingExit(a, net.rings[c.entryRing], ln.group);
      }
    }
    return c;
  }
  function routeAfterRing(a, ln) {
    const r = a.route;
    const k = r.groups.indexOf(ln.group);
    return k < 0 ? null : r.groups[(k + 1) % r.groups.length];
  }
  function rebuildPath(a) {
    a.path.length = 0;
    extendPath(a);
  }
  function extendPath(a) {
    let last = a.path.length ? a.path[a.path.length - 1] : a.lane;
    let ahead = a.lane.L - a.s;
    for (let k = 0; k < a.path.length; k++) ahead += a.path[k].L;
    let depth = a.path.length;
    while (a.path.length < 5 && (ahead < 110 || a.path.length < 2)) {
      const n = successor(a, last, depth);
      if (!n) break;
      a.path.push(n);
      ahead += n.L;
      last = n;
      depth++;
    }
  }

  // ---------- מעבר בין נתיבים ----------
  function tailRemove(a) {
    const t = a.tail;
    if (!t) return;
    if (t.tails) { const i = t.tails.indexOf(a); if (i >= 0) t.tails.splice(i, 1); }
    a.tail = null; a.tailLane = null;
  }
  function enterLane(a, ln) {
    laneRemove(a.lane, a);
    if (a.ghost) { ghostRemove(a.ghost, a); a.ghost = null; }
    const prev = a.lane;
    // הזנב: עד שהאחורי עובר את סוף הנתיב הקודם, הרכב עדיין "בו" (למי שמאחוריו ופונה למקום אחר)
    tailRemove(a);
    if (prev) { if (!prev.tails) prev.tails = []; prev.tails.push(a); a.tail = prev; a.tailLane = ln; activate(prev); }
    a.lane = ln;
    laneAdd(ln, a);
    if (ln.kind === 'road') {
      // היעד שתוכנן לנתיב הזה עובר להיות היעד הנוכחי
      if (a.nextWantFor === ln.group) { a.want = a.nextWant; a.wantFor = ln.group; a.nextWantFor = -1; }
      else if (a.wantFor !== ln.group) a.wantFor = -1;
      if (a.route) { const k = a.route.groups.indexOf(ln.group, Math.max(0, a.routeK)); a.routeK = k >= 0 ? k : a.route.groups.indexOf(ln.group); if (a.routeK < 0) a.offRoute = true; }
      a.ringFor = -1;
    }
    // נכנסים לכיכר בלי שנבחרה יציאה: כביש קצר לפני הכיכר — המסלול תוכנן מרחוק (successor, depth > 1), והיציאה לא נבחרה
    // אף פעם. רכבים כאלה הסתובבו בכיכר לנצח וסתמו אותה. בוחרים עכשיו, והמשך המסלול נבנה מחדש (extendPath אחרי הקריאה)
    if (ln.kind === 'conn' && ln.entryRing >= 0 && a.ringFor !== ln.entryRing) {
      a.ringFor = ln.entryRing; a.ringLaps = 0;
      const F = L[ln.from];
      if (a.route) a.ringWantG = routeAfterRing(a, F);
      a.ringExitG = chooseRingExit(a, net.rings[ln.entryRing], F.group);
      a.path.length = 0;
    }
    if (ln.kind === 'ring' && prev && prev.kind === 'ring') {
      const P = net.rings[ln.ring].ports[ln.portStart];
      if (P.type === 'X' && a.ringExitG != null && P.conn != null && L[L[P.conn].to].group === a.ringExitG) {
        a.ringLaps++;
        if (a.ringLaps >= 2) a.ringExitG = chooseRingExit(a, net.rings[ln.ring], null);
      }
    }
  }
  // מקדם את s לאורך הנתיבים לפי המיקום האמיתי (a.x, a.z — שדות, לא ארגומנטים: מספר עשרוני כארגומנט לפונקציה שלא
  // משולבת בקוד הקורא נארז כאובייקט בכל קריאה)
  function localize(a) {
    const x = a.x, z = a.z;
    project(a.lane, x, z, a.s, pr);
    for (let guard = 0; guard < 4 && pr.s > a.lane.L; guard++) {
      const nx = a.path[0];
      if (!nx) break;
      // לא נכנסים למחבר בלי הזמנה — אלא אם כבר בתוך הצומת (אז לוקחים בכוח)
      if (nx.kind === 'conn' && !holds(a, nx)) {
        if (!tryAcquire(a, nx, a.lane.L - a.s - a.len / 2, a.lane)) { if (pr.s > a.lane.L + 2.5) forceHold(a, nx); else break; }
      }
      a.path.shift();
      enterLane(a, nx);
      project(nx, x, z, 0, pr);
      extendPath(a);
    }
    a.s = pr.s;
    a.d = pr.d;
    a.laneDist = pr.dist;
    if (a.tail && (a.lane !== a.tailLane || a.s - a.len / 2 > (a.lane.kind === "conn" ? 3.5 : 0.5))) tailRemove(a);
    // שחרור הזמנות: האחורי עבר את תחילת הנתיב שאחרי המחבר, או שהמחבר כבר לא בדרך
    for (let k = a.holds.length - 1; k >= 0; k--) {
      const c = a.holds[k];
      if (a.lane.id === c.to && a.s - a.len / 2 > 0.3) { releaseOne(a, c); continue; }
      if (a.lane !== c && a.lane.id !== c.to && a.path.indexOf(c) < 0) releaseOne(a, c);
    }
  }
  function forceHold(a, c) {
    if (holds(a, c)) return;
    if (!c.holders) c.holders = [];
    c.holders.push(a);
    const T = L[c.to];
    if (!T.inbound) T.inbound = [];
    T.inbound.push(a);
    activate(c); activate(T);
    a.holds.push(c);
  }

  // ---------- חיפוש מוביל ----------
  const lead = { gap: 0.5, v: 0.5, who: null, kind: '', hz: 0.5 };
  lead.gap = 1e9; lead.v = 0; lead.hz = 0;
  function considerLead(gap, v, who, kind) {
    if (gap < lead.gap) { lead.gap = gap; lead.v = v; lead.who = who; lead.kind = kind; }
  }
  // horizon — lead.hz (שדה, לא ארגומנט — ראו localize)
  function scanAhead(a) {
    const horizon = lead.hz;
    lead.gap = 1e9; lead.v = 0; lead.who = null; lead.kind = '';
    const front = a.len / 2;
    let ln = a.lane;
    let base = -a.s; // המרחק מהמרכז שלי אל s=0 של הנתיב הנוכחי
    for (let depth = 0; depth <= a.path.length; depth++) {
      if (depth > 0) ln = a.path[depth - 1];
      const cs = ln.cars;
      if (cs) {
        for (let i = 0; i < cs.length; i++) {
          const c = cs[i];
          if (me(a, c)) continue;
          const rel = base + c.s;
          if (rel <= (depth === 0 ? 0.01 : -c.len)) continue;
          if (a.overtake && (c === a.overtake.obj || (c.pseudo && c.ref === a.overtake.obj))) {
            // עוקפים אותו: כשיש מספיק רווח לרוחב — מתעלמים; עד אז — זוחלים לאט (עוצרים רק צמוד ממש)
            if (ovClear(a, c)) continue;
            const g = rel - c.len / 2 - front;
            a.ovCreep = true;
            if (g > 0.9) continue;
          }
          if (c.zeb) {
            if (c.soft && a.halt) continue; // צפירה: מי שמחכה על השפה מחכה עוד רגע
            // מעבר חצייה: עוצרים לפניו. "רך" (מישהו מחכה / עוד לא הגיע לנתיב שלי) — רק מי שיכול לעצור בנוחות, או שכבר החליט
            const g = rel - c.len / 2 - front;
            if (g < -0.6) continue;
            if (c.soft && a.zebRef !== c.ref && g < (a.v * a.v) / 5.2 + 1.6) continue;
            a.zebRef = c.ref;
            considerLead(g, 0, c, 'pseudo');
            break;
          }
          // איפה שהשחקן יהיה בעוד רגע (רכה): רק מי שעוד יכול לעצור לפני כן. מי שכבר קרוב — ממשיך ומפנה, לא נעמד בדרכו
          if (c.pseudo && c.soft && rel - c.len / 2 - front < (a.v * a.v) / 9 + 1.5) continue;
          if (c.pseudo && c.lat != null && Math.abs(c.lat - (a.lat || 0)) > (c.wid + a.wid) / 2 + (a.sqzT > 0 || a.halt ? 0.15 : 0.7)) continue;
          // מאחורי שחקן שעומד משאירים עוד 4.5 מ' — מרחק שממנו אפשר לסטות ולעקוף בלי לגעת בו
          considerLead(rel - c.len / 2 - front - (c.pseudo && c.ref === 'player' && Math.abs(c.v) < 0.5 && !a.overtake && !(a.sqzT > 0) && !a.tight && !a.halt ? (Math.cos(env.focus.h - a.h) > 0.5 ? 4.5 : FACE_M) : 0), c.vAlong != null ? c.vAlong : c.v, c, c.pseudo ? 'pseudo' : 'car');
          break;
        }
      }
      // על מחבר: מי שיצא מאותו נתיב לכיוון אחר (התפצלות) ועדיין צמוד — לפניי
      if (depth === 0 && ln.kind === 'conn' && ln.from >= 0) {
        const F = L[ln.from];
        const ft = F.tails;
        if (ft) for (let i = 0; i < ft.length; i++) {
          const t = ft[i];
          if (me(a, t) || t.lane === ln) continue;
          const rel = t.s - a.s;
          if (rel > 0.01) considerLead(rel - t.len / 2 - front, t.v, t, 'tail');
        }
      }
      const ts = ln.tails;
      if (ts) for (let i = 0; i < ts.length; i++) {
        const t = ts[i];
        if (me(a, t)) continue;
        const rel = base + ln.L + t.s;
        if (rel > 0.01) considerLead(rel - t.len / 2 - front, t.v, t, 'tail');
      }
      // (r4-bridges) מחסום הגשר הנפתח: קו עצירה על הנתיב — כמו רמזור אדום. מי שכבר עבר את הקו ממשיך ויוצא
      if (ln.gateS !== undefined && HARBOR.closed) {
        const rg = base + ln.gateS - front;
        if (rg > -1.2) considerLead(rg, 0, GATE, 'gate');
      }
      // מחסום הרכבת: אותו קו עצירה. מי שכבר קרוב מדי בשביל לעצור — ממשיך ומפנה
      if (ln.xingS !== undefined && XING.closed) {
        const rg = base + ln.xingS - front;
        if (rg > -1.2 && (a.v < 3 || rg > (a.v * a.v) / 14)) considerLead(rg, 0, GATE, 'gate');
      }
      const gs = ln.ghosts;
      if (gs) for (let i = 0; i < gs.length; i++) {
        const g = gs[i];
        if (me(a, g)) continue;
        const rel = base + g.s;
        if (rel > 0.01) considerLead(rel - g.len / 2 - front, g.v, g, 'ghost');
      }
      // נכנסים לכיכר: רכב בטבעת שקרוב יותר לנקודת המיזוג — נכנס לפניי (גם אחרי שקיבלתי את המחבר)
      if (depth > 0 && ln.kind === 'ring') {
        const pc = depth >= 2 ? a.path[depth - 2] : a.lane;
        if (pc && pc.kind === 'conn' && pc.entryRing >= 0) {
          const P = net.rings[pc.entryRing].ports[pc.entryPort];
          const U = P && P.inLane != null ? L[P.inLane] : null;
          const uc = U ? U.cars : null;
          if (uc) for (let i = 0; i < uc.length; i++) {
            const h = uc[i];
            if (me(a, h) || h.pseudo) continue;
            const dh = U.L - h.s;
            // (הגבול משלים בדיוק את התנאי של מי שבטבעת — "r < base − 1" למטה; 1.5 נתן חצי מטר שבו שניהם מוותרים זה לזה לנצח)
            if (dh < base + 1 && dh > -h.len) considerLead(base - dh - h.len / 2 - front, h.v, h, 'merge');
          }
        }
      }
      if (depth > 0 && ln.inbound) {
        const ib = ln.inbound;
        for (let i = 0; i < ib.length; i++) {
          const m = ib[i];
          if (me(a, m) || m.lane === ln) continue;
          // m בדרך לנתיב הזה דרך מחבר אחר. r = המרחק שלו עד תחילת הנתיב
          let c = null;
          for (let j = 0; j < m.holds.length; j++) if (m.holds[j].to === ln.id) c = m.holds[j];
          if (!c || (depth >= 2 && a.path[depth - 2] === c)) continue;
          let r;
          if (m.lane === c) r = c.L - m.s;
          else if (m.lane.id === c.from) r = m.lane.L - m.s + c.L;
          else continue;
          if (r < base - 1) considerLead(base - r - m.len / 2 - front, m.v, m, 'merge');
        }
      }
      // באמצע החלפת נתיב: עד שיצאתי לגמרי מהנתיב הקודם — מי שעומד בו לפניי (אוטובוס בתחנה) עדיין בדרך שלי
      if (depth === 0 && a.ghost && a.ghost.cars && ln.kind === 'road') {
        const sep = Math.abs((a.ghost.off || 0) - (ln.off || 0)) || 3.5, gc = a.ghost.cars;
        for (let i = 0; i < gc.length; i++) {
          const c = gc[i], rel = c.s - a.s;
          if (me(a, c) || rel < 0.5) continue;
          if (rel > 40) break;
          if (sep - Math.abs(a.d || 0) < (a.wid + (c.wid || 1.9)) / 2 + 0.3) { const g = rel - c.len / 2 - front; if (g > 2) considerLead(g - 0.8, c.v, c, 'side'); else a.ovCreep = true; }
          break;
        }
      }
      // רכבים בנתיב השכן שסוטים לתוך הנתיב שלי (משאית בפנייה, אוטובוס בתחנה)
      if (depth === 0 && ln.kind === 'road') {
        for (let si = 0; si < 2; si++) { const side = si ? ln.right : ln.left; // בלי מערך חדש בכל צעד (אותו סדר: שמאל, ימין)
          if (side < 0) continue;
          const nb = L[side];
          const sep = Math.abs(nb.off - ln.off) || 3.5;
          const sg = side === ln.left ? 1 : -1; // השכן משמאל: חודר כשהוא סוטה ימינה (d>0)
          const cs2 = nb.cars;
          if (!cs2) continue;
          for (let i = 0; i < cs2.length; i++) {
            const c = cs2[i];
            if (me(a, c) || c.pseudo) continue;
            const rel = c.s - a.s;
            if (rel < 0.5) continue;
            if (rel > 40) break;
            const lat = sep - sg * (c.d || 0) + sg * (a.d || 0);
            if (lat < (a.wid + c.wid) / 2 + 0.35) considerLead(rel - c.len / 2 - front, c.v, c, 'side');
          }
        }
      }
      if (lead.gap < 1e8 && base + ln.L - front > lead.gap + 5) break;
      base += ln.L;
      if (base - front > horizon) break;
    }
    playerAhead(a);
    return lead;
  }

  // השחקן עומד (ברכב או ברגל) ממש לפניי, ואני זוחל — עוקף או נצמד ימינה (r8-play): לפי המיקום בפועל ולא לפי הנתיב. מתקדמים רק אם
  // נשארה מספיק דרך כדי לסטות ולעבור לידו; אחרת עוצרים. קודם נסעו לתוכו ב-9 קמ"ש ודחפו אותו (ליד הקניון: 22 מ' ב-40 שנ')
  function playerAhead(a) {
    a.tight = false;
    const F = env.focus; if (!F || !F.ok || F.cab || F.mode === 'view' || Math.abs(F.v) > 1.5) return;
    const dx = F.x - a.x, dz = F.z - a.z; if (dx * dx + dz * dz > 400) return;
    const sn = Math.sin(a.h), cs = Math.cos(a.h), al = dx * sn - dz * cs; if (al < 0) return;
    const car = F.mode === 'drive' && F.vid, L2 = car ? ((F.spec && F.spec.len) || 4.6) / 2 : 0.35, W2 = car ? ((F.spec && F.spec.w) || 1.9) / 2 : 0.35;
    const c = Math.abs(Math.cos(F.h - a.h)), q = Math.abs(Math.sin(F.h - a.h));
    const over = q * L2 + c * W2 + a.wid / 2 + 0.02 - Math.abs(dx * cs + dz * sn); if (over <= 0) return;
    const gap = al - (c * L2 + q * W2) - a.len / 2, way = Math.min(over, 1) * TIGHT_K + 0.25; if (gap > way) return;
    if (!meet(dx - sn * way, dz + cs * way, a, F, L2, W2) && !meet(dx - sn * way * 0.5, dz + cs * way * 0.5, a, F, L2, W2)) return; // הפינות באמת נפגשות, לא רק התיבה
    a.tight = true; considerLead(Math.min(gap, 0.3), 0, STAND, 'pseudo');
  }

  // שני מלבנים מסובבים (אני, והשחקן ב-dx,dz ממני) נוגעים?
  function meet(dx, dz, a, F, L2, W2) {
    const c = Math.abs(Math.cos(F.h - a.h)), q = Math.abs(Math.sin(F.h - a.h)), A2 = a.len / 2, B2 = a.wid / 2;
    for (let k = 0; k < 2; k++) {
      const h = k ? F.h : a.h, sn = Math.sin(h), cs = Math.cos(h), al = Math.abs(dx * sn - dz * cs), si = Math.abs(dx * cs + dz * sn);
      const l0 = k ? L2 : A2, w0 = k ? W2 : B2, l1 = k ? A2 : L2, w1 = k ? B2 : W2;
      if (al > l0 + c * l1 + q * w1 || si > w0 + q * l1 + c * w1) return false;
    }
    return true;
  }
  // עקיפה: הרווח לרוחב ביני (שמאלה, d<0) לבין המכשול מספיק
  function ovClear(a, c) {
    const cd = c.pseudo ? (c.lat || 0) : (c.d || 0);
    return cd - (a.d || 0) >= (a.wid + (c.wid || 1.9)) / 2 + 0.3;
  }

  // המינימום של מגבלת העקומה מכל נקודה ועד סוף הנתיב (מחושב פעם אחת לנתיב)
  function capMinOf(ln) {
    const cap = ln.vcap, n = cap.length, cm = new Float64Array(n);
    let m = Infinity;
    for (let i = n - 1; i >= 0; i--) { if (cap[i] < m) m = cap[i]; cm[i] = m; }
    ln.capMin = cm;
    return cm;
  }

  // ---------- צעד לסוכן ----------
  const near = { x: 0, z: 0, tx: 0, tz: 0, i: 0 }, DAMP = 0.7;
  const out = { throttle: 0, brake: 0, steer: 0, handbrake: 0, boost: 0, reverse: 0 };
  // dt — a.udt (הזמן מאז העדכון הקודם של הרכב)
  function control(a, V) {
    const dt = a.udt;
    const p = a.p;
    const v = a.v;
    const ln = a.lane;
    a.reason = 'free';
    a.blockAgent = null;
    const front = a.len / 2;
    // מהירות רצויה: מגבלת הכביש × הנהג, עקומות לפנים
    let v0 = ln.vmax * p.vf;
    if (a.behavior === 'flee' || a.behavior === 'race') v0 *= 1.35;
    // רכב חירום מאחור: בנתיב הימני / היחיד — זזים הצידה ומאטים כמעט לעצירה; בנתיב אחר — מאטים ומחפשים לעבור ימינה
    if (a.yieldT > 0) v0 = Math.min(v0, ln.kind === 'road' && ln.right >= 0 ? 7 : 2.5);
    if (a.overtake) v0 = Math.min(v0, 9);
    if (a.shakenT > 0) v0 = 0;
    const horizon = Math.max(45, (v * v) / 2.4 + 22);
    // עקומות: v_allow = √(cap² + 2·b·d)
    // (מהירות שלב 3: התוצאה משמשת רק דרך min(v0, vcap) — אז מתחילים מ-v0 ועוצרים מוקדם: נקודה רחוקה מ-vcap²/3.2+1
    //  לא יכולה להוריד, וגם לא נקודות שהמינימום של cap מהן והלאה (capMin) כבר מעל vcap. אותה תוצאה בדיוק, פחות לולאה)
    let vcap = v0;
    {
      const fk = a.kind === 'car' ? (a.wb > 3.3 ? 0.85 : 1) : 0.72;
      const vm0 = p.vf * (a.behavior === 'flee' || a.behavior === 'race' ? 1.35 : 1);
      let lnn = ln, base = -a.s;
      for (let depth = 0; depth <= a.path.length && base < horizon; depth++) {
        if (depth > 0) lnn = a.path[depth - 1];
        const cap = lnn.vcap;
        const vm = lnn.vmax * vm0;
        if (depth > 0) { const dd = Math.max(0, base - front); vcap = Math.min(vcap, Math.sqrt(vm * vm + 2 * 1.6 * dd)); }
        const vv = (vcap * vcap) / 3.2;
        // מכאן והלאה גם √(vm²+3.2·(base−front)) וגם כל נקודה (d−1 ≥ base−1) לא יורדים מתחת ל-vcap
        if (base - Math.max(1, front) > vv) break;
        const dLim = Math.min(horizon, vv + 1);
        const cm = lnn.capMin || capMinOf(lnn);
        const cs = lnn.cs, n = cs.length;
        // הנקודה הראשונה עם d ≥ ‎-2 (חיפוש בינארי במקום מעבר מתחילת הנתיב)
        let i = 0;
        if (base + cs[0] < -2) { let lo = 0, hi = n - 1; if (base + cs[hi] < -2) i = n; else { while (hi - lo > 1) { const m = (lo + hi) >> 1; if (base + cs[m] < -2) lo = m; else hi = m; } i = hi; } }
        for (; i < n; i++) {
          if (cm[i] * fk >= vcap) break;
          const d = base + cs[i];
          if (d > dLim) break;
          const c = cap[i] * fk;
          const va = Math.sqrt(c * c + 2 * 1.6 * Math.max(0, d - 1));
          if (va < vcap) vcap = va;
        }
        // R5-11 (הבודק): פינה חדה בין שני נתיבים בלי מחבר צומת ביניהם (צומת של שתי קשתות) — העקמומיות לא נמדדת באף
        // נתיב, והרכב נכנס לפנייה של 95° ב-68 קמ"ש. מגבלה בגבול: הזווית בין הקטע האחרון לראשון, כקשת של ~6 מ'
        const nxL = depth < a.path.length ? a.path[depth] : null;
        if (nxL && nxL.kind !== 'conn' && lnn.kind !== 'conn') {
          const xs = lnn.xs, zs = lnn.zs, m = xs.length;
          const nxs = nxL.xs, nzs = nxL.zs;
          if (m >= 2 && nxs && nxs.length >= 2) {
            const ax = xs[m - 1] - xs[m - 2], az = zs[m - 1] - zs[m - 2], bx = nxs[1] - nxs[0], bz = nzs[1] - nzs[0];
            const ang = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
            if (ang > 0.52) {
              const c = Math.sqrt(2.6 * (6 / ang)) * fk;
              const d = base + lnn.L - front;
              const va = Math.sqrt(c * c + 2 * 1.6 * Math.max(0, d - 1));
              if (va < vcap) vcap = va;
            }
          }
        }
        base += lnn.L;
      }
    }
    v0 = Math.max(0.5, Math.min(v0, vcap));
    // מוביל
    a.ovCreep = false;
    lead.hz = horizon;
    scanAhead(a);
    if (a.ovCreep) v0 = Math.min(v0, 2.6);
    let acc = idm(v, v0, lead.gap, v - lead.v, p);
    if (lead.who) { a.reason = lead.kind === 'gate' ? 'signal' : lead.kind === 'pseudo' && !lead.who.by ? (lead.who.zeb ? 'ped' : 'player') : 'leader'; a.blockAgent = lead.kind === 'gate' ? null : lead.kind === 'pseudo' ? lead.who.by || null : lead.who; }
    // השחקן בא מולי בנתיב שלי (נגד הכיוון): צופרים ונצמדים ימינה (index)
    if (a.reason === 'player' && lead.v < -2.5 && lead.gap < 55) a.oncT = 1;
    // צומת: עצירה לפני קו העצירה עד שמקבלים הזמנה
    {
      let base = -a.s, lnn = ln;
      for (let depth = 0; depth <= Math.min(3, a.path.length); depth++) {
        if (depth > 0) { base += lnn.L; lnn = a.path[depth - 1]; }
        const nx = depth < a.path.length ? a.path[depth] : null; // (בלי קריאה מעבר לסוף המערך — deopt)
        const dEnd = base + lnn.L - front;
        // אזור של צומת אחר על הנתיב: נותנים זכות קדימה למי שמחזיק את המחבר
        if (lnn.zones) {
          let stopZ = false;
          const zs = lnn.zones;
          for (let zi = 0; zi < zs.length; zi++) {
            const z = zs[zi];
            const dz = base + z.s0 - front;
            if (dz < -0.3) continue;
            if (dz > horizon) break;
            const C = L[z.c];
            const hs = C.holders;
            if (!hs || !hs.length) continue;
            let blk = null;
            for (let i = 0; i < hs.length; i++) { const h = hs[i]; if (!me(a, h) && progressOn(h, C) < z.cs1 + 1.0) { blk = h; break; } }
            if (!blk) continue;
            // שניים שכל אחד עומד לפני האזור של השני (צמתים צמודים) — מחכים זה לזה לנצח: מי שהגיע קודם (id נמוך) עובר
            if (a.jamT > 4 && blk.jamT > 3 && blk.v < 0.3 && blk.id > a.id && !blk.pseudo && !(blk.lane === C && blk.s + blk.len / 2 > z.cs0)) continue;
            const aa = idm(v, v0, dz - 0.5, v, p);
            if (aa < acc) { acc = aa; a.reason = 'junction'; a.blockAgent = blk.pseudo ? null : blk; }
            stopZ = true;
            break;
          }
          if (stopZ) break;
        }
        // אזור הדדי עם נתיב כביש אחר (קשתות צפופות): מי שמגיע ראשון עובר
        if (lnn.rzones && depth <= 2) {
          let stopR = false;
          const rz = lnn.rzones;
          for (let zi = 0; zi < rz.length; zi++) {
            const z = rz[zi];
            const dz = base + z.s0 - front;
            if (dz < -0.3) continue;
            if (dz > 45) break;
            const O = L[z.lane];
            const hs = O.cars;
            if (!hs) continue;
            const myEta = dz / Math.max(v, 0.5);
            for (let i = 0; i < hs.length; i++) {
              const h = hs[i];
              if (me(a, h)) continue;
              const hr = h.s - h.len / 2, hf = h.s + h.len / 2;
              let blocks = hr < z.os1 + 1.0 && hf > z.os0 - 0.3;
              if (!blocks) {
                const dO = z.os0 - hf;
                if (dO > 0 && dO < 30) {
                  const eta = dO / Math.max(h.v || 0, 0.5);
                  blocks = eta < myEta - 0.2 || (Math.abs(eta - myEta) <= 0.2 && (h.id || 0) < a.id);
                }
              }
              if (blocks) {
                const aa = idm(v, v0, dz - 0.5, v, p);
                if (aa < acc) { acc = aa; a.reason = 'junction'; a.blockAgent = h.pseudo ? null : h; }
                stopR = true;
                break;
              }
            }
            if (stopR) break;
          }
          if (stopR) break;
        }
        if (dEnd > horizon) break;
        if (!nx) {
          // סוף הדרך — עוצרים
          const aa = idm(v, v0, dEnd - STOP_GAP, v, p);
          if (aa < acc) { acc = aa; a.reason = 'end'; }
          break;
        }
        if (nx.kind === 'ring' && lnn.kind === 'ring' && depth <= 1 && dEnd > (v * v) / 4 + 1 && dEnd < 16) {
          const w = letIn(lnn);
          if (w) { const aa = idm(v, v0, dEnd - 1, v, p); if (aa < acc) { acc = aa; a.reason = 'yield'; a.blockAgent = null; } break; }
        }
        if (nx.kind !== 'conn' || holds(a, nx)) continue;
        const reqD = Math.max(14, (v * v) / (2 * 2.2) + 8);
        if (dEnd < reqD) {
          a.jr = 'near'; a.jrr = 'junction'; a.jBlock = null;
          if (tryAcquire(a, nx, dEnd, lnn)) continue;
          if (lnn.kind === 'ring' && nx.exitRing >= 0 && depth === 0) {
            // היציאה מהכיכר חסומה — ממשיכים עוד סיבוב (לא עוצרים בטבעת)
            a.path.length = 0;
            for (let i = 0; i < ln.next.length; i++) if (L[ln.next[i]].kind === 'ring') { a.path.push(L[ln.next[i]]); break; }
            extendPath(a);
            break;
          }
        } else a.jr = 'far';
        const aa = idm(v, v0, dEnd - STOP_GAP, v, p);
        if (aa < acc) { acc = aa; a.reason = a.jr === 'far' ? 'junction' : a.jrr; a.blockAgent = a.jr === 'far' ? null : a.jBlock; }
        if (dEnd < 6 && v < 1.5) { a.waitT += dt; markWaiter(nx, a); }
        break;
      }
    }
    if (a.reason !== 'junction' && a.reason !== 'signal' && a.reason !== 'space' && a.reason !== 'yield') a.waitT = 0;
    // אוטובוס: עוצר בתחנה
    if (a.bus || a.haul) { const ba = env.hooks.busAcc(a, v, v0, p); if (ba < acc) { acc = ba; if (a.bus) { a.reason = 'dwell'; a.blockAgent = null; } } } // haul — משאית מכולות (systems/port/road.js)
    if (a.halt && a.ignoreSig) { let b = ln.L - a.s; for (let i = 0; i < a.path.length && b < 60; i++) { const q = a.path[i]; if (q.kind === 'conn') { hot.a = a; hot.node = q.node; hot.group = i ? a.path[i - 1].group : ln.group; hot.step = step; break; } b += q.L; } }
    // עוצר במקום קבוע ונשאר שם (halt: הכבאית והניידת ליד השריפה)
    if (a.halt) {
      let d = 1e9;
      if (ln.group === a.halt.group && ln.kind === 'road') d = a.halt.s - a.s;
      else { let b = ln.L - a.s; for (let i = 0; i < a.path.length; i++) { const q = a.path[i]; if (q.group === a.halt.group && q.kind === 'road') { d = b + a.halt.s; break; } b += q.L; } }
      if (d < horizon + 12) { const ha = d < 0.3 ? -4 : idm(v, v0, d + p.s0 - 0.2, v, p); if (ha < acc) { acc = ha; a.reason = 'dwell'; a.blockAgent = null; } }
    }
    if (a.behavior === 'follow' && a.goal) { const gdx = a.goal.x - a.x, gdz = a.goal.z - a.z, dg = Math.sqrt(gdx * gdx + gdz * gdz); if (dg < 40) { const ff = idm(v, v0, Math.max(0.1, dg - 14), v, p); if (ff < acc) acc = ff; } }
    if (a.shakenT > 0) acc = Math.min(acc, -4);
    a.acc = acc;
    // ---------- גז ובלם ----------
    a.vT += acc * dt;
    if (a.vT > v + 1.6) a.vT = v + 1.6;
    if (a.vT < v - 2.5) a.vT = v - 2.5;
    if (a.vT < 0) a.vT = 0;
    const e = a.vT - v;
    let thr = 0, brk = 0, hb = 0;
    if (a.vT < 0.05 && v < 0.8) { hb = 1; a.I *= 0.9; }
    else if (acc > -0.6 && e > -0.4) {
      a.I += 0.35 * e * dt;
      if (a.I < 0) a.I = 0; if (a.I > 0.85) a.I = 0.85;
      thr = a.I + 0.45 * e + 0.08 * Math.max(0, acc);
      if (thr < 0) thr = 0; if (thr > 1) thr = 1;
    } else {
      a.I *= 0.96;
      brk = -acc / 8 + 0.3 * Math.max(0, -e);
      if (brk < 0) brk = 0; if (brk > 1) brk = 1;
      // במהירות נמוכה: בלם יד (הבלם הרגיל עלול להפוך לרוורס)
      if (v < 0.9) { hb = brk > 0.05 ? 1 : 0; brk = 0; }
    }
    if (v < -0.2 && !(a.revT > 0)) { hb = 1; brk = 0; thr = 0; }
    // ---------- הגה: מרדף טהור אחרי נקודה על הנתיב ----------
    const ld = Math.max(4.5, 1.3 * a.wb, Math.min(15, 3 + 0.5 * Math.abs(v)));
    {
      let s = a.s + ld, pl = a.lane, k = 0;
      while (s > pl.L && k < a.path.length) { s -= pl.L; pl = a.path[k++]; }
      pointAt(pl, s, tmp);
    }
    const lat = a.lat || 0;
    const tx = tmp.x - tmp.tz * lat, tz = tmp.z + tmp.tx * lat; // ימין = (‎-tz, tx)
    const sh = Math.sin(a.h), ch = Math.cos(a.h);
    const dx = tx - a.x, dz = tz - a.z;
    const fy = dx * sh - dz * ch; // קדימה (sin h, −cos h)
    const lx = dx * ch + dz * sh; // ימין (cos h, sin h)
    const alpha = Math.atan2(lx, Math.max(0.1, fy));
    const dist = Math.sqrt(dx * dx + dz * dz) || 1;
    let delta = Math.atan((2 * a.wb * Math.sin(alpha)) / dist);
    // ריסון: מי שמתיישר אחרי פנייה לא חוצה את מרכז הנתיב וממשיך עד המכוניות החונות (היה 0.9 מ' ימינה, 25 מ' אחרי הצומת)
    if (a.lane.kind === 'road' && v > 2) {
      const off = a.d - lat;
      if (off > -1.8 && off < 1.8) {
        pointAt(a.lane, a.s, near);
        const sp = -(sh * near.tz + ch * near.tx); // הסטייה מכיוון הנתיב, ימינה חיובי
        if (sp > -0.6 && sp < 0.6) delta -= (DAMP * 2 * a.wb * sp) / dist;
      }
    }
    const sv = Math.abs(v);
    // זווית ההגה המרבית — אותה עקומה כמו ב-vehicles (physics: maxSteer → steerHi בין 3 ל-45 מ"ש), אחרת הפקודה
    // "מוגזמת" ב-10–15% והרכב חותך פנימה (בכיכר — עד אבן השפה של האי)
    const big = a.kind !== 'car';
    const m0 = big ? 0.6 : 0.62, m1 = big ? 0.2 : 0.13;
    const lim = m0 + (m1 - m0) * Math.min(1, Math.max(0, (sv - 3) / 42));
    let steer = delta / lim;
    if (a.revT > 0 && v < -0.2) steer = a.revSteer;
    if (steer > 1) steer = 1; if (steer < -1) steer = -1;
    // תקוע פיזית (נוגע בשפה / ברכב / בעמוד): נותן גז ולא זז — רוורס קצר עם הגה הפוך, ושוב קדימה
    if (a.revT > 0) {
      a.revT -= dt;
      thr = 0.5; brk = 0; hb = 0; steer = a.revSteer;
      a.I = 0;
    } else if (thr > 0.3 && Math.abs(v) < 0.35) {
      a.pushT = (a.pushT || 0) + dt;
      if (a.pushT > 2.2) { a.pushT = 0; a.revT = 1.3; a.revSteer = -(Math.sign(steer) || 1) * 0.8; a.unstuck = (a.unstuck || 0) + 1; }
    } else if (a.pushT) a.pushT = Math.max(0, a.pushT - dt);
    out.throttle = thr; out.brake = brk; out.steer = steer; out.handbrake = hb; out.boost = 0; out.reverse = a.revT > 0 ? 1 : 0;
    V.setControls(a.vid, out);
  }
  // נקודה על המסלול במרחק s מתחילת הנתיב הנוכחי (ממשיך לתוך path)
  function pathPoint(a, s, o) {
    let ln = a.lane;
    let k = 0;
    while (s > ln.L && k < a.path.length) { s -= ln.L; ln = a.path[k++]; }
    return pointAt(ln, s, o);
  }

  // ---------- MOBIL ----------
  // המוביל (nbLd) והעוקב (nbFl) בנתיב ln סביב s — כולל מי שעוזב את הנתיב (רוח רפאים: עוד חלקית בו)
  let nbLd = null, nbFl = null;
  function nbScan(cs, s, a) {
    if (!cs) return;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (c === a) continue;
      if (c.s >= s) { if (!nbLd || c.s < nbLd.s) nbLd = c; }
      else if (!nbFl || c.s > nbFl.s) nbFl = c;
    }
  }
  function laneNeighbors(ln, s, a) {
    nbLd = null; nbFl = null;
    nbScan(ln.cars, s, a);
    nbScan(ln.ghosts, s, a);
  }
  function preferred(ln, a) {
    if (a.halt && a.halt.D) { const D = a.halt.D, me = D[ln.id]; return !(ln.left >= 0 && D[ln.left] < me - 12) && !(ln.right >= 0 && D[ln.right] < me - 12); }
    if (a.want == null) return true;
    for (let i = 0; i < ln.next.length; i++) {
      const c = L[ln.next[i]];
      if (L[c.to] && (L[c.to].group === a.want || (c.entryRing >= 0 && a.want === ringWant(c.entryRing)))) return true;
    }
    return false;
  }
  function tryLaneChange(a) {
    const ln = a.lane;
    if (ln.kind !== 'road' || a.ghost || a.holds.length || a.overtake || a.lcCool > 0) return false;
    if (ln.left < 0 && ln.right < 0) return false;
    if (a.kind === 'bus' && preferred(ln, a)) return false;
    const distEnd = ln.L - a.s;
    if (a.s < 6 || distEnd < 16 + a.v * 0.8) return false;
    const p = a.p;
    const v0 = ln.vmax * p.vf;
    const accCur = a.acc;
    const prefCur = preferred(ln, a);
    let best = null, bestS = 0, bestD = 0, bestGain = 0.3;
    for (let si = 0; si < 2; si++) {
      const side = si ? ln.right : ln.left; // (אותו סדר: שמאל, ימין — בלי מערך חדש)
      if (side < 0) continue;
      const nb = L[side];
      project(nb, a.x, a.z, a.s, pr);
      const s = pr.s;
      if (s < 3 || s > nb.L - 12) continue;
      laneNeighbors(nb, s, a);
      const ld = nbLd, fl = nbFl;
      // לא חופפים, ומרווח בטוח מאחור לפי הפרש המהירויות
      if (ld && ld.s - ld.len / 2 - (s + a.len / 2) < 2.5) continue;
      if (fl && s - a.len / 2 - (fl.s + fl.len / 2) < 3.0 + Math.max(0, fl.v - a.v) * 1.6) continue;
      const gapN = ld ? ld.s - ld.len / 2 - (s + a.len / 2) : 1e9;
      const accNew = idm(a.v, v0, gapN, a.v - (ld ? ld.v : 0), p);
      let accF = 0, accFOld = 0;
      if (fl && !fl.pseudo) {
        const g2 = s - a.len / 2 - (fl.s + fl.len / 2);
        accF = idm(fl.v, nb.vmax * fl.p.vf, g2, fl.v - a.v, fl.p);
        accFOld = fl.acc || 0;
        if (accF < -3.2) continue; // בטיחות
      } else if (fl && fl.pseudo) {
        const g2 = s - a.len / 2 - (fl.s + fl.len / 2);
        if (g2 < 6 + Math.max(0, fl.v - a.v) * 2.5) continue;
      }
      let gain = accNew - accCur + p.pol * (accF - accFOld);
      if (side === ln.right) gain += 0.12; // נוטים ימינה
      const prefNb = preferred(nb, a);
      const urg = 1 - Math.min(1, distEnd / 220);
      if (prefNb && !prefCur) gain += 1.0 + 3.0 * urg;
      if (prefCur && !prefNb) gain -= 1.5 + 4 * urg;
      if (a.yieldT > 0) gain += side === ln.right ? 2.5 : -3;
      if (gain > bestGain) { bestGain = gain; best = nb; bestS = s; bestD = pr.d; }
    }
    if (!best) return false;
    // מבצעים: עוברים לנתיב השכן מיד, ההיסט הצידי דועך לאפס (~3 שניות)
    const old = a.lane;
    laneRemove(old, a);
    a.lane = best;
    laneAdd(best, a);
    a.s = bestS;
    a.lat = bestD; // המרחק הנוכחי ממרכז הנתיב החדש
    a.ghost = old;
    ghostAdd(old, a);
    a.lcCool = 4;
    a.wantLane = best.id;
    rebuildPath(a);
    return true;
  }

  return {
    idm, tryAcquire, release, rebuildPath, extendPath, localize, control, tryLaneChange, laneAdd, laneRemove, ghostAdd, ghostRemove,
    sortLanes, enterLane, pathPoint, tailRemove, scanAhead, freeSpace, ovClear,
    setStep(n) { step = n; },
    active,
  };
}

export { TAU };
// יעד "כניסה לכיכר r" — מספר שלילי שלא מתנגש בקבוצות (‎≥ -1)
function ringWant(r) { return -1000 - r; }
