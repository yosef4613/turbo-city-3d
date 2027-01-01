// עבודה: משמרות בנמל (job:port) — ארבע משמרות אצל יעקב, מנהל המשמרת, ליד שער הנמל. הכול על הנמל החי (systems/port, PORT.shift):
//   haul  — הובלה: משאית מכולות, נתיב היציאה של הערימה, מנוף החצר מעמיס מכולה אמיתית מהפנקס, נסיעה ליעד, פריקה וחזרה;
//   heavy — הובלה כבדה (דרגה 4): אותו דבר עם ראש תורן, נגרר ומכולת 40;
//   count — ספירה: ברגל, 4–6 מספרים שמצוירים על המכולות, F לידה. טעות — קנס, שלוש טעויות — סוף המשמרת;
//   fork  — מלגזה (דרגה 2): מעבירים משטחים ממקום למקום; F מעלה ומוריד את השיניים;
//   crane — מנוף (דרגה 3): עולים בסולם לתא ומפעילים את מנוף החצר או את עגורן הרציף, עם אותן עבודות שהתור שלו היה עושה.
// במשחק הקודם: ACT_JOB_LIST ‏(ACT-PORT-1..5) ב-040 — ספירה, מלגזה, קנס 30 ושלוש טעויות; ECON_PRO: ‏240 לדקה.
// מפתיח ועד סוף: כל יציאה (סיום, כישלון, ביטול, טעינה) עוברת ב-exit, שמחזיר את המנוף לאוטומט ואת המכולות לפנקס.
import { PORT, YARD } from '../../../shared/portstate.js';
import { RAMP, LOT, GATE_N, GATE_W, DEALER_STOP, rowName } from '../../../shared/importlot.js';
import { COLORS, GATE_IN, GATE_OUT } from '../../port/plan.js';
import { addFx, removeFx, clamp, sceneGroup } from './fx.js';
import { expectedPay } from './common.js';
import { listPanel, cranePanel, hidePanel } from './port_hud.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const LTR = (s) => '\u2066' + String(s).replace(/ /g, '\u00a0') + '\u2069'; // מספר מכולה: משמאל לימין, בלי לישבר בין שורות
export const PORT_KINDS = ['haul', 'count', 'cars', 'dealer', 'fork', 'crane', 'heavy', 'air'];
const NAME = { air: 'מהנמל למטוס', cars: 'רכבים מהאונייה', dealer: 'משלוח לסוכנות', heavy: 'הובלה כבדה', haul: 'הובלה', count: 'ספירת מכולות', fork: 'מלגזה', crane: 'מנוף' };
const OPT = { air: 'מהנמל למטוס — מכולה דחופה אל מסוף המטען של שדה התעופה', cars: 'רכבים מהאונייה — להוריד רכבים חדשים אל השורות, בלי שריטה', dealer: 'משלוח לסוכנות — מוביל עמוס ממגרש היבוא', heavy: 'הובלה כבדה — ראש תורן ומכולת 40 רגל', haul: 'הובלה — משאית מכולות אל העיר', count: 'ספירה — למצוא מכולות לפי המספר', fork: 'מלגזה — להעביר משטחים', crane: 'מנוף — להפעיל מהתא' };
const WHAT = {
  air: 'מכולה דחופה לטיסת מטען. מעמיסים בנמל, נוסעים ב"דרך המטענים" אל שער המסוף האווירי, ועוצרים מתחת למנוף של חצר המכולות, עם הפנים מערבה. משם היא ממשיכה בלעדיכם: גורר, מעמיס, ומטוס.',
  cars: 'רכבים חדשים יורדים מ"גלי הכרמל". לוקחים אחד מהרמפה, עוברים את רחוב הרציף, ומחנים במקום המסומן בשורה שלו, החזית אל המעבר. ההסעה מחזירה אתכם לרכב הבא. כל שריטה יורדת מהשכר.',
  dealer: 'מוביל רכבים עמוס מחכה במגרש היבוא. נוהגים בו לאט אל סוכנות הרכב, עוצרים לצד המגרש שלה, והרכבים יורדים אחד אחד.',
  heavy: 'נוהגים בראש תורן עם נגרר ארוך: פונים רחב, כי הנגרר חותך את הפינה. עוצרים ישר בנתיב ההעמסה, מקבלים מכולת 40 רגל, ופורקים לאורך המרכז הלוגיסטי, מול הדלת הרחבה.',
  haul: 'עולים על משאית המכולות, עוצרים בנתיב ההעמסה, ומנוף החצר מעמיס את המכולה שבהזמנה. מביאים אותה ליעד, פורקים, ומחזירים את המשאית לשער.',
  count: 'מקבלים רשימת מספרים ומחפשים כל מכולה בערימה לפי המספר שמצויר עליה. F מול המכולה — לספור. טעות — קנס, שלוש טעויות — סוף המשמרת.',
  fork: 'נוהגים במלגזה: השיניים נכנסות לפתחים של המשטח, F מרים, ו-F מניח על הסימון הצהוב. כל המשטחים — והמשמרת הסתיימה.',
  crane: 'עולים בסולם לתא של המנוף: חיצים מזיזים, Shift מעלה, רווח מוריד, ו-F נועל או משחרר כשהתופסן יושב על המכולה. שלוש הרמות.',
};
const RANK = { air: 1, cars: 1, dealer: 2, heavy: 4, haul: 1, count: 1, fork: 2, crane: 3 };
const COLOR_HE = ['אדומה', 'כחולה', 'ירוקה', 'כתומה', 'צהובה', 'בורדו', 'טורקיז', 'אפורה', 'שמנת', 'כחול כהה', 'לבנה'];
const FINE = 30, STRIKES = 3, LIFTS = 3;
const TIME = { count: 330, fork: 330, crane: 480 };
// המשטחים: ליד הגדר שלאורך רחוב הרציף ← הפתח שבין גושי המכולות, ליד הערימה
const FORK = {
  start: { x: 1274, z: 2712, h: Math.PI / 2 }, bounds: { x0: 1248, x1: 1286.5, z0: 2684, z1: 2766 },
  items: [2690, 2695.5, 2701, 2706.5].map((z) => ({ x: 1284, z, h: Math.PI / 2 })),
  drops: [2718.6, 2722.6, 2726.6, 2730.6].map((z) => ({ x: 1258, z, h: -Math.PI / 2 })),
  goods: [{ label: 'חלקי חילוף', kind: 'carton', color: '#2f7fd1' }, { label: 'חבלים', kind: 'wrap', color: '#e06a1a' }, { label: 'שמן מנוע', kind: 'drums', color: '#1f8a70' }, { label: 'רשתות דיג', kind: 'wrap', color: '#3e5e8e' }],
};
let tools = null; // careers/index.js TOOLS — המלגזה והמשטחים
const inYard = (p) => p.x > 1200 && p.x < 1291 && p.z > 2560 && p.z < 3040;

export const portRank = (E) => { try { const j = (E.api('economy').jobs() || []).find((x) => x.id === 'port'); return (j && j.rank) || 1; } catch { return 1; } };

const shiftCount = (E) => { try { const j = (E.api('economy').jobs() || []).find((x) => x.id === 'port'); return (j && j.count) || 0; } catch { return 0; } };

/** def של העבודה (side.js · makeJob) */
export function portJob(J) {
  const { v, base, t } = J, T = (J.acts && J.acts.port) || {};
  tools = (J.acts && J.acts.careers && J.acts.careers.tools) || tools;
  return {
    ...base, start: { at: 'port_gate' },
    intro: { kind: 'call', lines: T.intro || [] },
    steps: [{ id: 'job.port.s1', type: 'port', kind: PORT_KINDS.includes(v.kind) ? v.kind : null, text: T, objective: 'משמרת בנמל — יעקב מחכה בשער' }],
    reward: { money: expectedPay(J.E, 'port', { timeLimit: 330 }, (t && t.reward && t.reward.base) || 700) },
    quote: { distance: 0, timeLimit: 330 },
    done: [], fail: { kind: 'call', lines: (T.fail || []).slice(0, 1) }, variant: v.id || null,
  };
}

const text = (s, k) => ((s.text && s.text[k]) || []);
const say = (E, M, lines, onDone) => { if (lines && lines.length) E.say(M, { kind: 'scene', lines, npc: false }, onDone); };

// משאית שהשחקן נשאר בה כשהמשמרת בוטלה באמצע הדרך: שלו עד שיורד ומתרחק, ואז נעלמת
function leaveLater(E, vid) {
  let t = 0;
  const o = addFx({ frame: (dt) => {
    if ((t += dt) < 0.2) return;
    t = 0;
    const V = E.api('vehicles'), v = V.get(vid);
    if (!v) { removeFx(o); return; }
    if (E.api('player').vehicle() === vid) return;
    if (D(E.api('player').position(), v) > 35) { V.despawn(vid); removeFx(o); }
  } });
}

// ---------- הובלה ----------
const haul = {
  start(M, s, st, E) {
    const heavy = st.heavy = st.kind === 'heavy', H = st.H = PORT.shift.haul(heavy);
    const ds = H.dests(), n = (M.def.shiftN || 0) % Math.max(1, ds.length);
    const air = st.kind === 'air' && ds.find((d) => d.id === 'air');
    st.dest = air ? 'air' : s.dest && ds.find((d) => d.id === s.dest) ? s.dest : ds[n] && ds[n].id;
    const d = ds.find((q) => q.id === st.dest) || { go: 1500, back: 1500, name: '' };
    st.dName = d.name;
    if (air) d.back = 0; // נגמר בשדה התעופה: לא חוזרים עם המשאית לנמל
    st.T = Math.round((heavy ? 280 + (d.go + d.back) / 9.5 : 210 + (d.go + d.back) / 11) / 10) * 10;
    st.slack = heavy ? 150 : 120; // על השעון, לא בשכר: נסיעה ישרה בלי שום טעות הגיעה לשער בשנייה האחרונה
    st.dist = Math.round(d.go + d.back + 700);
    st.park = E.shoulder(E.place('port_gate', 'road'), -0.1);
    st.park = { x: st.park.x + Math.sin(st.park.heading) * 16, z: st.park.z - Math.cos(st.park.heading) * 16, h: st.park.heading };
    st.vid = E.spawnNpc(M, heavy ? 'port_semi' : 'port_truck', { x: st.park.x, z: st.park.z, heading: st.park.h }, { driver: 'none' });
    if (st.vid) M.vehicles[heavy ? 'port_semi' : 'port_truck'] = st.vid;
    H.bind(st.vid);
    st.sub = 'truck';
  },
  tick(M, s, st, E, dt) {
    const H = st.H, p = E.pos(), v = E.vehicle(st.vid);
    if (!v) return { fail: 'vehicle' };
    H.step(dt);
    if (!H.box && !H.t.cargo && (st.sub === 'truck' || st.sub === 'lane') && (st.ask = (st.ask || 0) - dt) <= 0) { st.ask = 1; if (H.order(st.dest)) E.stepChanged(M); }
    const inside = p.vid === st.vid;
    if (inside !== st.inside) { st.inside = inside; E.stepChanged(M); }
    const T = H.t, stop = Math.abs(T.v) < 0.14;
    if (st.sub === 'truck') { if (inside) { st.sub = 'lane'; E.stepChanged(M); } return null; }
    if (st.sub === 'lane') {
      if (T.cargo) { st.sub = 'up'; st.w = 2.2; st.hint = ''; H.pad(null); E.notify(`${LTR(H.box.num)} על המשאית`, { kind: 'ok' }); E.stepChanged(M); return null; }
      if (!H.req) return null;
      const q = H.stopAt(), a = H.at(q);
      H.pad({ ...q, ok: a.ok });
      if (!H.loading && a.d < 30) H.load(); // המנוף מביא את המכולה כבר כשהמשאית מתקרבת
      if (H.loading && a.d < 30 && !st.said) { st.said = true; E.notify('מנוף החצר בדרך עם המכולה שלך', { kind: 'info' }); }
      const hint = a.d < 9 && stop && !a.ok ? (Math.abs(a.da) > 0.17 ? 'turn' : Math.abs(a.la) > 0.95 ? 'side' : a.al > 0 ? 'back' : 'fwd') : a.ok && stop ? 'hold' : a.ok ? 'stop' : '';
      if (hint !== st.hint) { st.hint = hint; E.stepChanged(M); }
      return null;
    }
    if (st.sub === 'up') { if ((st.w -= dt) <= 0) { st.sub = 'go'; E.stepChanged(M); } return null; } // התופסן עולה ומתרחק
    if (st.sub === 'go') {
      if (!st.out && !inYard(p)) { st.out = true; E.stepChanged(M); }
      const q = H.destStop(), a = H.at(q);
      H.pad(a.d < 160 ? { ...q, ok: a.ok } : null);
      const hint = a.d < 12 && stop && !a.ok ? (Math.abs(a.da) > 0.17 ? 'turn' : Math.abs(a.la) > 0.95 ? 'side' : a.al > 0 ? 'back' : 'fwd') : a.ok && !stop ? 'stop' : a.ok ? 'busy' : '';
      if (a.ok && stop && H.unload()) { st.sub = 'unload'; H.pad(null); E.stepChanged(M); return null; }
      if (hint !== st.hint) { st.hint = hint; E.stepChanged(M); }
      return null;
    }
    if (st.sub === 'unload') {
      const r = H.unloading();
      if (!T.cargo && !st.off) { st.off = true; E.notify('המכולה ירדה מהמשאית', { kind: 'ok' }); E.stepChanged(M); }
      if (r === 'done') { if (st.kind === 'air') { PORT.watch = H.box ? H.box.num : null; st.park = { x: 1230, z: 3366, h: Math.PI }; return 'done'; } st.sub = 'back'; E.stepChanged(M); }
      return null;
    }
    H.pad({ ...st.park, ok: D(T, st.park) < 5 });
    return D(T, st.park) < 6 && Math.abs(T.v) < 1.2 ? 'done' : null;
  },
  target(M, s, st, E) {
    const H = st.H, p = E.pos();
    if (st.sub === 'truck' || !st.inside) { const v = E.vehicle(st.vid); return v ? { x: v.x, z: v.z, radius: 4, label: st.heavy ? 'ראש התורן' : 'משאית המכולות' } : null; }
    if (st.sub === 'lane') {
      if (!inYard(p)) return { x: GATE_IN.x - 3, z: GATE_IN.z, radius: 8, label: 'כניסת המשאיות לנמל' };
      return H.req ? { ...H.stopAt(), radius: 3, label: 'מקום ההעמסה' } : null;
    }
    if (st.sub === 'go') return st.out ? { ...H.destStop(), radius: 4, label: st.dName } : { x: GATE_OUT.x - 3, z: GATE_OUT.z, radius: 8, label: 'היציאה מהנמל' };
    if (st.sub === 'back') return { x: st.park.x, z: st.park.z, radius: 6, label: 'חניית המשאיות בשער' };
    return null;
  },
  objective(M, s, st) {
    const H = st.H, num = H.box ? LTR(H.box.num) : '';
    if (st.sub === 'truck') return st.heavy ? 'עלה על ראש התורן (E)' : 'עלה על משאית המכולות (E)';
    if (!st.inside) return st.heavy ? 'חזור לראש התורן (E)' : 'חזור למשאית המכולות (E)';
    const fix = { turn: st.heavy ? 'ישר את המשאית והנגרר: קצת אחורה, ואז ישר קדימה' : 'ישר את המשאית לכיוון החץ', side: 'המשאית עומדת הצידה מהסימון — ישר אותה', back: 'עברת את הסימון — קצת אחורה', fwd: 'עוד קצת קדימה, עד הסימון' }[st.hint];
    if (st.sub === 'lane') return !H.req ? 'ממתינים להזמנה מהמחשב של הנמל…' : fix || (st.hint === 'hold' ? `עמוד במקום — המנוף מוריד את ${num}` : st.hint === 'stop' ? 'עצור כאן' : `הזמנה ${num} · היכנס לנתיב ההעמסה ועצור על הסימון הצהוב`);
    if (st.sub === 'up') return 'המנוף מתרחק — רגע';
    if (st.sub === 'go') return fix || (st.hint === 'busy' ? (st.dest === 'air' ? 'חצר המכולות מלאה — חכה על הסימון' : 'המלגזה עסוקה במשאית אחרת — חכה על הסימון') : st.hint === 'stop' ? 'עצור על הסימון' : `הבא את ${num} אל ${st.dName}`);
    if (st.sub === 'unload') return st.off ? (st.dest === 'air' ? 'המנוף מתרחק — רגע' : 'המלגזה מתרחקת — רגע') : 'פורקים את המכולה — לא לזוז';
    return 'המכולה נמסרה · החזר את המשאית לשער הנמל';
  },
  keys: (M, s, st) => (st.inside ? [['W S', 'גז / בלם ורוורס'], ['A D', 'היגוי'], ['C', 'מצלמה'], ['E', 'יציאה מהמשאית']] : [['E', 'עלייה למשאית', true], ['Shift', 'ריצה']]),
  result(M, s, st, E) { const v = E.vehicle(st.vid); return { dmg: Math.round((v ? Number(v.damage) || 0 : 0) * 100) }; },
  exit(M, s, st, E, ok) {
    st.H.end();
    const P = E.api('player');
    if (P.vehicle() !== st.vid) return; // engine מסלק את המשאית שעומדת ריקה
    if (ok) fadeOut(E, () => { const q = st.park, x = q.x + Math.cos(q.h) * 2.6, z = q.z + Math.sin(q.h) * 2.6; P.exit(true); P.teleport(x, z, q.h); E.api('vehicles').despawn(st.vid); });
    else leaveLater(E, st.vid);
  },
  debug: (st) => ({ ...st.H.snapshot(), sub: st.sub, vid: st.vid, dest: st.dest, inside: st.inside, stop: st.H.req ? st.H.stopAt() : null, drop: st.H.dest ? st.H.destStop() : null, park: st.park }),
};
// כרטיס ההוראות נסגר לבד רק בנסיעה מהירה — בתא ובמלגזה הוא היה נשאר על המסך (J מחזיר אותו)
const closeCard = (E) => { try { const U = E.api('ui'); if (U.closeBrief) U.closeBrief(); } catch { /* */ } };
function fadeOut(E, fn) { const U = E.api('ui'); try { U.fade(true, 250); } catch { /* */ } try { fn(); } catch { /* */ } try { U.fade(false, 600); } catch { /* */ } }

// ---------- ספירה ----------
const count = {
  start(M, s, st, E) {
    const r = E.rng(), n = 4 + Math.min(2, portRank(E) - 1);
    st.C = PORT.shift.scan(n, () => r.next());
    st.err = 0; st.T = TIME.count + (n - 4) * 30; st.dist = 500; st.sub = 'scan'; st.hintT = 0;
  },
  left: (st) => st.C.list.filter((q) => !q.got),
  tick(M, s, st, E, dt) {
    const p = E.pos(), left = count.left(st).length;
    if (st.sub === 'scan') {
      st.hintT += dt;
      let hot = null;
      if (p.mode === 'foot') { const f = camDir(E, p); hot = st.C.aim(p.x, p.z, f.x, f.z); }
      const has = hot && !st.C.list.some((q) => q.got && q.box === hot.b) ? hot.b.num : '', near = p.mode === 'foot' && p.x > 1218 && p.x < 1247 && p.z > 2600 && p.z < 2780;
      if (has !== st.has || near !== st.near) { st.has = has; st.near = near; E.stepChanged(M); }
      st.hot = hot;
      if (!left) { st.sub = 'report'; E.notify('כל המכולות נמצאו — חזור ליעקב עם הדוח', { kind: 'ok' }); E.stepChanged(M); }
    }
    listPanel('מכולות לספירה', `${st.C.list.length - left}/${st.C.list.length}`, st.C.list.map((q) => ({ num: q.num, hex: COLORS[q.ci], name: COLOR_HE[q.ci], ok: q.got })), st.sub === 'report' ? 'למסור את הדוח ליעקב בשער' : st.err ? `טעויות: ${st.err} מתוך ${STRIKES}` : 'המספר מצויר בצד המכולה, למעלה. הן בקומה התחתונה, משני צדי הערימה');
    return null;
  },
  interact(M, s, st, E) {
    if (st.sub === 'report') {
      if (D(E.pos(), st.desk) > 5) return false;
      st.finish = true; E.play('ding'); return true;
    }
    if (E.pos().mode !== 'foot') { E.flash('סופרים ברגל — צא מהרכב', 1400, 'warn'); return true; }
    const h = st.hot;
    if (!h) { E.flash('עמוד מול מכולה, קרוב יותר', 1200, 'warn'); return true; }
    const q = st.C.list.find((x) => x.box === h.b);
    try { E.api('player').gesture('point', 0.8); } catch { /* */ }
    if (q && q.got) { E.flash('כבר נספרה', 1100); return true; }
    if (!q && (st.wrong || (st.wrong = new Set())).has(h.b)) { E.flash('כבר בדקת — היא לא ברשימה', 1400, 'warn'); return true; }
    if (!q) st.wrong.add(h.b);
    if (q) { q.got = true; st.hintT = 0; E.play('ding'); E.flash(`✓ ${LTR(q.num)}`, 1500, 'ok'); E.stepChanged(M); return true; }
    st.err++;
    E.play('bump');
    try { E.api('economy').spend(FINE, 'port:fine'); } catch { /* */ }
    E.notify(`✗ ${LTR(h.b.num)} לא ברשימה · קנס ₪${FINE} · טעות ${st.err} מתוך ${STRIKES}`, { kind: 'warn', urgent: true });
    if (st.err >= STRIKES) st.failNow = 'strikes';
    return true;
  },
  target(M, s, st, E) {
    if (st.sub === 'report') return { ...st.desk, radius: 4, label: 'יעקב' };
    const p = E.pos();
    if (!st.near) return { x: 1244.4, z: 2771, radius: 6, label: 'ערימת המכולות' };
    // 40 שנ' בלי למצוא — רמז: הסימון עובר למכולה הקרובה ביותר
    if (st.hintT > 40) { let b = null; for (const q of count.left(st)) if (!b || D(q, p) < D(b, p)) b = q; return b && { x: b.x + b.side * 3, z: b.z, radius: 3, label: 'המכולה' }; }
    return null;
  },
  objective(M, s, st) {
    const L = st.C.list, n = L.filter((q) => q.got).length;
    if (st.sub === 'report') return 'חזור ליעקב בשער · F — למסור את הדוח';
    if (!st.near) return 'לך אל ערימת המכולות שמתחת למנופים הצהובים';
    return `מצא את המכולות שברשימה · ${n}/${L.length}${st.has ? ` · מולך ${LTR(st.has)} · F — לספור, אם היא ברשימה` : ''}`;
  },
  keys: (M, s, st) => [...(st.sub === 'report' || st.has ? [['F', st.sub === 'report' ? 'למסור את הדוח' : 'לספור את המכולה שמולך', true]] : []), ['W A S D', 'הליכה'], ['Shift', 'ריצה']],
  result: (M, s, st) => ({ dmg: st.err * 10 }),
  exit(M, s, st) { st.C.end(); },
  debug: (st) => ({ sub: st.sub, err: st.err, hot: st.hot ? st.hot.b.num : null, list: st.C.list.map((q) => ({ num: q.num, x: q.x, z: q.z, side: q.side, got: q.got })) }),
};
function camDir(E, p) {
  try { const c = E.api('render').camera(), e = c.matrixWorld.elements; const x = -e[8], z = -e[10]; if (Math.hypot(x, z) > 0.2) return { x, z }; } catch { /* */ }
  return { x: Math.sin(p.heading), z: -Math.cos(p.heading) };
}

// ---------- מלגזה ----------
// המלגזה עצמה — careers/forklift.js (אותה אחת של המחסן): כאן רק המקומות בנמל, המשטחים והסימונים
const LIFT = 0.07; // הבטון המצויר מעל קרקע הפיזיקה (city/portquay.js)
const fork = {
  start(M, s, st, E) {
    const n = portRank(E) >= 4 ? 4 : 3, G = (E.api('world').heightAt(FORK.start.x, FORK.start.z) || 2.6) + LIFT, T = tools;
    st.K = T.depotKit(FORK.goods.map((g) => g.label));
    const root = st.root = sceneGroup(E, 'port-fork'), site = { root, ground: G, pallets: [], nooks: [], solids: [] };
    for (let i = 0; i < n; i++) {
      const q = FORK.items[i], g = FORK.goods[i], d = FORK.drops[i];
      const p = T.pallet(st.K, { ...g, h: 0.95, x: q.x, y: G, z: q.z, h0: q.h });
      root.add(p.mesh); site.pallets.push(p);
      site.nooks.push({ id: 'd' + i, x: d.x, y: G, z: d.z, h: d.h, label: `סימון ${i + 1}`, kind: 'deck', pal: null });
    }
    st.site = site; st.n = n; st.bumps = 0;
    st.fk = T.createForklift(E, { K: st.K, x: FORK.start.x, z: FORK.start.z, heading: FORK.start.h, site, bounds: FORK.bounds, lift: LIFT, onEvent: (t, e) => { if (t === 'bump') st.bumps++; else if (t === 'refuse') E.notify(e.why, { kind: 'warn' }); else if (t === 'place' && e.nook) E.notify(`משטח ${fork.count(st)} מתוך ${n} במקום`, { kind: 'ok' }); E.stepChanged(M); } });
    st.unmark = PORT.shift.marks('padPallet', () => {
      const L = st.fk.load, out = [], u = L && st.fk.nook();
      for (const q of site.nooks) if (!q.pal) out.push({ x: q.x, z: q.z, h: q.h, ok: q === u });
      const p = !L && fork.next(st);
      if (p) out.push({ x: p.x, z: p.z, h: p.h, ok: !!(st.hint && st.hint.pal === p), s: 1.12 });
      return out;
    });
    st.T = TIME.fork + (n - 3) * 60; st.sub = 'walk';
  },
  count: (st) => st.site.nooks.reduce((a, q) => a + (q.pal ? 1 : 0), 0),
  next(st) { const f = st.fk.pose(); let b = null; for (const p of st.site.pallets) if (!p.nook && p !== st.fk.load && (!b || D(p, f) < D(b, f))) b = p; return b; },
  drop(st) { const f = st.fk.pose(); let b = null; for (const q of st.site.nooks) if (!q.pal && (!b || D(q, f) < D(b, f))) b = q; return b; },
  tick(M, s, st, E, dt) {
    const fk = st.fk;
    if (!E.vehicle(fk.vid)) return { fail: 'vehicle' };
    fk.step(dt);
    const inside = fk.mounted();
    if (inside !== st.inside) { st.inside = inside; if (inside) { st.sub = 'work'; closeCard(E); } E.stepChanged(M); }
    st.hint = inside ? fk.hint() : null;
    const k = (st.hint ? st.hint.text : '') + !!fk.load;
    if (k !== st.key) { st.key = k; E.stepChanged(M); }
    if (fork.count(st) >= st.n && !fk.load && !fk.busy) { st.w = (st.w || 0) + dt; if (st.w > 1.2) return 'done'; } else st.w = 0;
    return null;
  },
  interact(M, s, st) { return st.inside ? st.fk.press() : false; },
  target(M, s, st) {
    const f = st.fk.pose();
    if (!st.inside) return { x: f.x, z: f.z, radius: 3, label: 'המלגזה' };
    const q = st.fk.load ? fork.drop(st) : fork.next(st);
    return q ? { x: q.x, z: q.z, radius: 2, label: st.fk.load ? 'להניח כאן' : 'משטח' } : null;
  },
  objective(M, s, st) {
    if (!st.inside) return st.sub === 'walk' ? 'לך אל המלגזה שבחצר ועלה עליה (E)' : 'חזור למלגזה (E)';
    const h = st.hint, c = fork.count(st), L = st.fk.load, n = ` · ${c}/${st.n}`;
    if (c >= st.n) return 'כל המשטחים במקום' + n;
    if (h && (h.ok || h.pal) && !h.floor) return h.text + n;
    return (L ? 'הבא את המשטח אל הסימון הצהוב, ישר מולו' : 'סע אל המשטח המסומן והכנס את השיניים לפתחים, ישר ולאט') + n;
  },
  keys: (M, s, st) => (st.inside ? [['F', st.hint && st.hint.ok ? st.hint.text.replace(/^F — /, '') : st.fk.load ? 'להניח' : 'להרים', !!(st.hint && st.hint.ok)], ['W S', 'קדימה / אחורה'], ['A D', 'היגוי (הגלגלים האחוריים)'], ['רווח', 'בלם'], ['E', 'ירידה מהמלגזה']] : [['E', 'עלייה למלגזה', true], ['Shift', 'ריצה']]),
  result: (M, s, st) => ({ dmg: Math.min(30, st.bumps * 5) }),
  exit(M, s, st, E) {
    const done = () => { if (st.unmark) st.unmark(); if (st.fk) st.fk.dispose(); if (st.root) st.root.userData.dispose(); if (st.site) for (const p of st.site.pallets) p.mesh.geometry.dispose(); if (st.K) st.K.dispose(); };
    if (st.fk && st.fk.mounted()) { const f = st.fk.pose(); fadeOut(E, () => { done(); E.api('player').teleport(f.x - Math.cos(f.h) * 1.7, f.z - Math.sin(f.h) * 1.7, f.h); }); } else done();
  },
  debug: (st) => { const n = fork.next(st), d = fork.drop(st), at = (q) => q && { x: q.x, z: q.z, h: q.h }; return { ...st.fk.pose(), y: st.fk.forkY, load: st.fk.load ? st.fk.load.id : null, busy: st.fk.busy, speed: st.fk.speed, done: fork.count(st), bumps: st.bumps, sub: st.sub, vid: st.fk.vid, inside: st.inside, hint: st.hint, next: at(n), drop: at(d) }; },
};

// ---------- מנוף ----------
const crane = {
  start(M, s, st, E) {
    const sh = PORT.shift;
    // עגורן הרציף — כשיש אונייה עם מספיק מכולות וזמן; אחרת מנוף החצר (ולסירוגין, כשאפשר)
    const force = (typeof window !== 'undefined' && window.__TC3D_SHIFT && window.__TC3D_SHIFT.force) || null;
    const k = force === 'rtg' ? -1 : sh.bestSts(2);
    st.C = k >= 0 && (force === 'sts' || (M.def.shiftN || 0) % 2 === 1) ? sh.crane('sts', k) : sh.crane('rtg', sh.nearRtg(E.pos().z));
    st.goal = LIFTS;
    if (st.C.kind === 'sts') { st.goal = Math.min(LIFTS, st.C.left()); st.C.hold(true); } // המכולות של העגורן הזה מחכות לשחקן
    st.n = 0; st.T = TIME.crane; st.dist = 500; st.sub = 'walk'; st.view = 0; st.armed = true;
  },
  tick(M, s, st, E, dt) {
    const C = st.C, p = E.pos(), I = E.input, L = C.ladder();
    if (st.sub === 'walk') {
      const d = p.mode === 'foot' ? D(p, L) : 1e9;
      C.hold(d < 14 || (C.kind === 'sts' && !st.been));
      const near = d < 3.2;
      if (near !== st.near) { st.near = near; E.stepChanged(M); }
      if (d > 2.6) st.armed = true;
      if (p.mode === 'foot' && ((st.armed && d < 1.25) || (near && I.pressed('use')))) crane.climb(M, st, E, L);
      return null;
    }
    if (st.sub === 'climb') {
      st.w += dt;
      const k = clamp(st.w / 1.7, 0, 1), P = E.api('player');
      P.puppet({ x: L.x + Math.sin(L.h) * 0.4, y: st.y0 + 0.05 + k * 3.1, z: L.z, heading: L.h, climb: 1.8, speed: 1 });
      if (st.w > 1.35 && !st.dark) { st.dark = true; try { E.api('ui').fade(true, 300); } catch { /* */ } }
      if (st.w > 1.75) crane.cab(M, st, E);
      return null;
    }
    // בתא
    if ((st.beat = (st.beat || 0) + dt) > 2) { st.beat = 0; E.lockMark(); }
    if (I.pressed('camera')) { st.view = (st.view + 1) % 3; st.cut = null; E.play('click'); }
    if (I.pressed('use')) { crane.down(M, st, E); return null; }
    C.step({ f: I.axis('y'), r: I.axis('x'), y: (I.down('boost') ? 1 : 0) - (I.down('handbrake') ? 1 : 0) }, dt);
    crane.camera(st, E);
    const q = C.state();
    if (C.kind === 'sts' && !C.c.cargo && !q.job && !C.left()) { // האונייה יצאה או התרוקנה
      if (st.n > 0) { E.notify('אין עוד מכולות לעגורן הזה — המשמרת נסגרת', { kind: 'info' }); return 'done'; }
      crane.down(M, st, E); st.C = PORT.shift.crane('rtg', PORT.shift.nearRtg(E.pos().z)); st.goal = LIFTS; E.notify('האונייה יוצאת — עוברים למנוף החצר', { kind: 'warn' }); E.stepChanged(M); return null;
    }
    crane.panel(st, q);
    if (st.n >= st.goal) { st.w += dt; if (st.w > 1.1) return 'done'; }
    return null;
  },
  climb(M, st, E, L) {
    st.sub = 'climb'; st.w = 0; st.dark = false; st.y0 = E.pos().y || 0;
    st.C.hold(true);
    const P = E.api('player');
    P.setControlEnabled(false); E.lockMark();
    P.walkTo(L.x, L.z, true);
    P.cameraCut({ x: L.x - Math.sin(L.h) * 3.4, y: st.y0 + 2.6, z: L.z + 5.2, lx: L.x + Math.sin(L.h) * 0.6, ly: st.y0 + 2.6, lz: L.z, fov: 52, duration: 1e6, then: 'hold', blend: 0.4 });
    E.stepChanged(M);
  },
  cab(M, st, E) {
    const P = E.api('player');
    P.puppet(null); P.setHidden(true);
    closeCard(E);
    st.C.take(); st.been = true; st.sub = 'cab'; st.w = 0; st.cut = null; st.inCab = true;
    crane.camera(st, E);
    try { E.api('ui').fade(false, 450); } catch { /* */ }
    E.stepChanged(M);
  },
  // יורדים (E, סיום או ביטול): השחקן ליד הסולם, והמנוף ממשיך לבד מהמקום שבו עצר
  down(M, st, E, quiet) {
    const P = E.api('player'), C = st.C, L = C.ladder();
    try { E.api('ui').fade(true, 200); } catch { /* */ }
    C.leave();
    P.puppet(null); P.setHidden(false); P.cameraCut(null, { jump: true }); P.setControlEnabled(true); E.lockMark(false);
    P.walkTo(L.x, L.z + 1.5, true); P.view(Math.PI, -0.15);
    st.sub = 'walk'; st.armed = false; st.inCab = false;
    hidePanel();
    try { E.api('ui').fade(false, 400); } catch { /* */ }
    if (!quiet) E.stepChanged(M);
  },
  camera(st, E) {
    const P = E.api('player'), q = st.C.cam(st.view);
    if (!st.cut) { st.cut = true; P.cameraCut({ ...q, duration: 1e6, then: 'hold', hard: true }); } else P.cameraMove(q.x, q.y, q.z, q.lx, q.ly, q.lz, q.fov);
  },
  panel(st, q) {
    const j = q.job;
    const c = st.C.c, mv = [Math.abs(q.f || 0) > 0.28 && `${q.f > 0 ? '↑' : '↓'} ${Math.abs(q.f).toFixed(1)} מ׳`, Math.abs(q.r || 0) > 0.26 && `${q.r > 0 ? '→' : '←'} ${Math.abs(q.r).toFixed(1)} מ׳`].filter(Boolean).join(' · ');
    const low = Math.abs(q.f || 0) + Math.abs(q.r || 0) > 1.2 && c.y < c.travel - 1;
    const status = st.n >= st.goal ? 'סיימת — יורדים' : !j ? 'מחכים להזמנה הבאה…' : q.ok ? (q.cargo ? 'F — שחרר' : 'F — נעל') : !q.ready ? (q.cargo ? 'מחכים שהרכב ייעמד מתחת' : 'מחכים') : !q.al ? (low ? 'קודם Shift — להרים, ואז להזיז' : mv ? 'להזיז: ' + mv : 'יישר מעל הסימון') : `רווח — להוריד עוד ${Math.max(0, q.dy).toFixed(1)} מ׳`;
    cranePanel({ title: st.C.kind === 'rtg' ? `מנוף חצר ${st.C.k + 1}` : `עגורן רציף ${st.C.k + 1}`, side: `${st.n}/${st.goal}`, num: j ? j.num + (j.twin ? ' ×2' : '') : '', hex: j ? COLORS[j.ci] : '', line: j ? (q.cargo ? `על התופסן · ${j.to}` : `${j.from} · ${j.to}`) : 'התור ריק', wide: st.C.kind === 'sts', f: q.f || 0, r: q.r || 0, dy: q.dy || 0, max: st.C.kind === 'sts' ? 26 : 12, al: q.al, ok: q.ok, wait: q.wait, status });
  },
  interact(M, s, st, E) {
    if (st.sub !== 'cab') return false;
    const r = st.C.act();
    if (r === 'release') { st.n++; st.w = 0; E.play('ding'); E.flash(`הרמה ${st.n} מתוך ${st.goal} ✓`, 1500, 'ok'); E.stepChanged(M); } else if (r === 'lock') { E.flash('נעול — אפשר להרים', 1300, 'ok'); E.stepChanged(M); } else if (r !== 'none') E.flash({ align: 'התופסן לא מיושר — הזז עד שהסימון ירוק', low: 'הורד עד הסוף ואז F', wait: 'מחכים שהרכב ייעמד מתחת' }[r], 1300, 'warn');
    return true;
  },
  target(M, s, st) {
    if (st.sub !== 'walk') return null;
    return { ...st.C.ladder(), radius: 1.6, label: st.C.kind === 'rtg' ? 'הסולם של מנוף החצר' : 'הסולם של עגורן הרציף' };
  },
  objective(M, s, st) {
    if (st.sub === 'walk') return st.near ? 'עלה בסולם — לך אליו, או E' : `לך אל הסולם של ${st.C.kind === 'rtg' ? 'מנוף החצר הצהוב' : 'עגורן הרציף'}`;
    if (st.sub === 'climb') return 'עולים לתא';
    const j = st.C.c.job, q = j && j.txt;
    const nn = `הרמה ${Math.min(st.goal, st.n + 1)} מתוך ${st.goal}`;
    if (st.n >= st.goal) return 'סיימת — יורדים מהמנוף';
    if (!q) return nn + ' · מחכים להזמנה';
    return `${nn} · ${st.C.c.cargo ? `הנח את ${LTR(q.num)} ${q.to}` : `קח את ${LTR(q.num)} ${q.from}`}`;
  },
  keys: (M, s, st) => (st.sub === 'cab' ? [['F', st.C.c.cargo ? 'שחרור המכולה' : 'נעילה על המכולה', true], ['↑ ↓', st.C.kind === 'rtg' ? 'נסיעת המנוף' : 'העגלה: לים / ליבשה'], ['← →', st.C.kind === 'rtg' ? 'העגלה' : 'נסיעת העגורן'], ['Shift', 'הרמה'], ['רווח', 'הורדה'], ['C', 'החלפת מבט'], ['E', 'ירידה מהתא']] : [...(st.near ? [['E', 'עלייה בסולם', true]] : []), ['W A S D', 'הליכה'], ['Shift', 'ריצה']]),
  result: (M, s, st) => ({ dmg: Math.min(30, st.C.bumps() * 4) }),
  exit(M, s, st, E) {
    if (st.sub === 'walk') { st.C.hold(false); return; }
    crane.down(M, st, E, true);
  },
  debug: (st) => ({ ...st.C.snapshot(), kind: 'crane', craneKind: st.C.kind, sub: st.sub, n: st.n, goal: st.goal, view: st.view, ladder: st.C.ladder(), state: st.C.state() }),
};

// ---------- מגרש היבוא (r9-import): רכבים מהאונייה אל השורות, ומוביל עמוס לסוכנות ----------
const okAt = (v, q, lat, lon, ang) => { const dx = v.x - q.x, dz = v.z - q.z, fx = Math.sin(q.h), fz = -Math.cos(q.h), da = Math.atan2(Math.sin(v.heading - q.h), Math.cos(v.heading - q.h)); return { d: Math.hypot(dx, dz), al: dx * fx + dz * fz, la: -dx * fz + dz * fx, da, ok: Math.abs(-dx * fz + dz * fx) < lat && Math.abs(dx * fx + dz * fz) < lon && Math.abs(da) < ang }; };
const CARS_N = 3, SCRATCH = 0.03, SCRATCH_FINE = 60;
const cars = {
  start(M, s, st, E) {
    const r = E.rng(); st.slots = YARD.live.reserve(CARS_N, () => r.next()); st.n = 0; st.bad = 0; st.T = 120 * st.slots.length; st.slack = 90; st.dist = 520 * st.slots.length; st.sub = 'walk';
    st.unmark = PORT.shift.marks('padCar', () => { const q = st.slots[st.n]; return q && st.sub === 'drive' ? [{ x: q.x, z: q.z, h: q.h, ok: !!st.fit }] : []; });
    cars.next(M, st, E);
  },
  /** הרכב הבא מחכה בתחתית הרמפה, החזית אל הרציף */
  next(M, st, E) {
    const q = st.slots[st.n], V = E.api('vehicles'); if (!q) return;
    st.vid = V.spawn(q.type, { x: RAMP.x1 + 3.6, z: RAMP.z, heading: Math.PI / 2 }, { driver: 'none', color: q.hex }); st.fit = false; st.hint = '';
    if (st.vid) { M.npcs.push(st.vid); M.vehicles.import_car = st.vid; }
  },
  tick(M, s, st, E, dt) {
    if (st.sub === 'swap') { st.w += dt; return st.n >= st.slots.length && st.w > 1.1 ? 'done' : null; }
    const v = E.vehicle(st.vid), p = E.pos(), q = st.slots[st.n]; if (!v) return { fail: 'vehicle' }; if (!q) return 'done';
    const inside = p.vid === st.vid; if (inside !== st.inside) { st.inside = inside; if (inside) { st.sub = 'drive'; closeCard(E); } E.stepChanged(M); }
    if (!inside) return null;
    const a = okAt(v, q, 0.55, 0.9, 0.2), stop = Math.abs(v.speed || 0) < 0.25, hint = a.ok ? (stop ? 'ok' : 'stop') : a.d < 7 ? (Math.abs(Math.abs(a.da) - Math.PI) < 0.5 ? 'flip' : Math.abs(a.da) > 0.2 ? 'turn' : Math.abs(a.la) > 0.55 ? 'side' : a.al > 0 ? 'back' : 'fwd') : '';
    if (hint !== st.hint) { st.hint = hint; st.fit = a.ok; E.stepChanged(M); }
    st.still = a.ok && stop ? (st.still || 0) + dt : 0; if (st.still > 0.5) cars.park(M, st, E, v, q);
    return null;
  },
  park(M, st, E, v, q) {
    const hurt = (Number(v.damage) || 0) > SCRATCH; if (hurt) { st.bad++; try { E.api('economy').spend(SCRATCH_FINE, 'port:fine'); } catch { /* */ } }
    E.play(hurt ? 'bump' : 'ding'); E.notify(hurt ? `יש שריטה · קנס ₪${SCRATCH_FINE} · רכב ${st.n + 1} מתוך ${st.slots.length}` : `חנה בשורה ${rowName(q)}, בלי שריטה · ${st.n + 1} מתוך ${st.slots.length}`, { kind: hurt ? 'warn' : 'ok' });
    st.sub = 'swap'; st.w = 0; st.n++; st.inside = false; const vid = st.vid, last = st.n >= st.slots.length;
    fadeOut(E, () => { // הרכב נשאר במגרש כחלק מהשורה; ההסעה מחזירה אל הרמפה
      const P = E.api('player'); P.exit(true); E.api('vehicles').despawn(vid); M.npcs = M.npcs.filter((x) => x !== vid); delete M.vehicles.import_car; YARD.live.fill(q);
      if (last) P.teleport(q.a, q.z, q.h); else { P.teleport(RAMP.x1 + 3.4, RAMP.z + 2.6, 0); cars.next(M, st, E); st.sub = 'walk'; }
    });
    E.stepChanged(M);
  },
  target(M, s, st, E) { const q = st.slots[st.n]; if (st.sub === 'swap' || !q) return null; if (!st.inside) { const v = E.vehicle(st.vid); return v ? { x: v.x, z: v.z, radius: 3, label: 'הרכב החדש' } : null; } const p = E.pos(); return p.x < 1384 && p.z < 3040 ? { x: GATE_W.x - 2, z: GATE_W.z, radius: 6, label: 'השער של מגרש היבוא' } : { x: q.x, z: q.z, radius: 2.4, label: `שורה ${rowName(q)}` }; },
  objective(M, s, st) {
    const q = st.slots[st.n], n = ` · ${Math.min(st.n + 1, st.slots.length)}/${st.slots.length}`; if (st.sub === 'swap' || !q) return st.n >= st.slots.length ? 'כל הרכבים בשורות' : 'ההסעה מחזירה אותך לאונייה'; if (!st.inside) return (st.sub === 'walk' ? 'עלה על הרכב החדש שליד הרמפה (E)' : 'חזור לרכב החדש (E)') + n;
    return ({ stop: 'במקום — עצור', ok: 'במקום — רגע אחד', flip: 'הפוך: החזית לכיוון החץ, אל עומק השורה', turn: 'ישר את הרכב לכיוון החץ', side: 'קצת הצידה, לאמצע הסימון', back: 'קצת אחורה', fwd: 'עוד קצת קדימה' }[st.hint] || `הבא את הרכב אל שורה ${rowName(q)} וחנה על הסימון, בלי שריטה`) + n;
  },
  keys: (M, s, st) => (st.inside ? [['W S', 'גז / בלם ורוורס'], ['A D', 'היגוי'], ['C', 'מצלמה']] : [['E', 'עלייה לרכב', true], ['Shift', 'ריצה']]),
  result: (M, s, st) => ({ dmg: st.bad * 12 }),
  exit(M, s, st, E, ok) { if (st.unmark) st.unmark(); for (const q of st.slots) if (!q.on && YARD.live) YARD.live.release(q); if (!ok && st.vid && E.api('player').vehicle() === st.vid) leaveLater(E, st.vid); },
  debug: (st) => ({ sub: st.sub, vid: st.vid, n: st.n, bad: st.bad, hint: st.hint, inside: st.inside, slots: st.slots.map((q) => ({ x: q.x, z: q.z, h: q.h, a: q.a, on: q.on })) }),
};
const dealer = {
  start(M, s, st, E) {
    const V = E.api('vehicles'), at = { x: GATE_N.x + 0.4, z: 2874, heading: 0 }; st.stop = { x: DEALER_STOP.x, z: DEALER_STOP.z, h: DEALER_STOP.h }; const D = PORT.shift.curb && PORT.shift.curb('dealer'); if (D) st.stop = D;
    st.vid = V.spawn('carrier_empty', at, { driver: 'none', color: 0x1f5fa8 }); if (st.vid) { M.npcs.push(st.vid); M.vehicles.import_carrier = st.vid; st.K = YARD.live.carrier(st.vid, shiftCount(E)); }
    st.T = 330; st.slack = 150; st.dist = 2600; st.sub = 'truck'; st.unmark = PORT.shift.marks('padTruck', () => { const p = E.pos(); return st.sub === 'go' && D2(p, st.stop) < 170 * 170 ? [{ ...st.stop, ok: !!st.fit }] : []; });
  },
  tick(M, s, st, E) {
    const v = E.vehicle(st.vid); if (!v || !st.K) return { fail: 'vehicle' }; const inside = E.pos().vid === st.vid; if (inside !== st.inside) { st.inside = inside; if (inside && st.sub === 'truck') { st.sub = 'go'; closeCard(E); } E.stepChanged(M); }
    const done = st.K.step(); if (st.sub === 'unload') { const n = st.K.left(); if (n !== st.left) { st.left = n; E.stepChanged(M); } return done ? 'done' : null; }
    if (st.sub !== 'go') return null; const a = okAt(v, st.stop, 1.5, 4, 0.25), stop = Math.abs(v.speed || 0) < 0.2, hint = a.ok ? 'stop' : a.d < 14 ? (Math.abs(a.da) > 0.25 ? 'turn' : Math.abs(a.la) > 1.5 ? 'side' : a.al > 0 ? 'back' : 'fwd') : '';
    if (hint !== st.hint) { st.hint = hint; st.fit = a.ok; E.stepChanged(M); } if (a.ok && stop) { st.sub = 'unload'; st.left = 4; st.K.unload(); E.notify('מורידים את הרכבים — לא לזוז', { kind: 'info' }); E.stepChanged(M); } return null;
  },
  target(M, s, st, E) { if (!st.inside && st.sub !== 'unload') { const v = E.vehicle(st.vid); return v ? { x: v.x, z: v.z, radius: 4, label: 'מוביל הרכבים' } : null; } return st.sub === 'go' ? { x: st.stop.x, z: st.stop.z, radius: 5, label: 'סוכנות הרכב' } : null; },
  objective(M, s, st) { if (st.sub === 'unload') return `הרכבים יורדים אל הסוכנות · נשארו ${st.left}`; if (!st.inside) return st.sub === 'truck' ? 'עלה על מוביל הרכבים שבמגרש היבוא (E)' : 'חזור למוביל (E)'; return { stop: 'עצור כאן', turn: 'ישר את המוביל לאורך הכביש', side: 'קרוב יותר לשפת הכביש', back: 'קצת אחורה', fwd: 'עוד קצת קדימה' }[st.hint] || 'הבא את הרכבים אל סוכנות הרכב, לאט בפניות'; },
  keys: (M, s, st) => (st.inside ? [['W S', 'גז / בלם ורוורס'], ['A D', 'היגוי'], ['C', 'מצלמה'], ['E', 'יציאה מהמוביל']] : [['E', 'עלייה למוביל', true], ['Shift', 'ריצה']]),
  result(M, s, st, E) { const v = E.vehicle(st.vid); return { dmg: Math.round((v ? Number(v.damage) || 0 : 0) * 100) }; },
  exit(M, s, st, E) { if (st.unmark) st.unmark(); if (st.K) st.K.end(); if (st.vid && E.api('player').vehicle() === st.vid) leaveLater(E, st.vid); },
  debug: (st) => ({ sub: st.sub, vid: st.vid, inside: st.inside, stop: st.stop, left: st.left, hint: st.hint }),
};
const D2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const KIND = { haul, air: haul, heavy: haul, count, fork, crane, cars, dealer };

// ---------- השלב: יעקב בשער, בחירת המשמרת, והמשמרת ----------
let last = null; // ?test — המצב לבדיקות (tests/port/shifts.mjs)
export const port = {
  events: () => ['ui:choice'],
  wantsInteract: () => true,
  enter(M, s, st, E) {
    st.phase = 'desk';
    const r = E.place('port_gate', 'road'), q = E.shoulder(r, 3.2); // על המדרכה, בצד של הכניסה לנמל
    st.desk = { x: q.x, z: q.z };
    st.kind = null;
    last = { M, s, st };
    try { // יעקב עומד בשער (אם הוא לא כבר בסצנה אחרת)
      const N = E.api('npc');
      if (N && N.spawn && !N.get('yaakov')) { const h = Math.atan2(r.x - q.x, -(r.z - q.z)); N.spawn('yaakov', { x: q.x, z: q.z, heading: Number.isFinite(h) ? h : 0 }); st.npc = !!N.get('yaakov'); }
    } catch { st.npc = false; }
  },
  ask(M, s, st, E) {
    st.asked = true; st.askT = 0;
    const r = portRank(E);
    st.opts = PORT_KINDS.filter((k) => RANK[k] <= r && (k !== 'fork' || tools) && ((k !== 'cars' && k !== 'dealer') || YARD.live));
    const lock = PORT_KINDS.filter((k) => RANK[k] > r).map((k) => `${NAME[k]} — מדרגה ${RANK[k]}`);
    E.api('ui').choice('port:shift', 'יעקב: איזו משמרת היום?' + (lock.length ? ` (${lock.join(' · ')})` : ''), st.opts.map((k) => OPT[k]));
  },
  begin(M, s, st, E, kind) {
    st.kind = kind; st.phase = kind; st.t0 = M.t;
    try { E.api('ui').closeChoice('port:shift'); } catch { /* */ }
    M.def.shiftN = shiftCount(E); // מי אחרי מי: היעד של ההובלה, ומנוף חצר / עגורן רציף — לסירוגין
    KIND[kind].start(M, s, st, E);
    M.def.title = `משמרת בנמל · ${NAME[kind]}`;
    M.def.summary = WHAT[kind];
    M.def.quote = { distance: 0, timeLimit: st.T + (st.slack || 0), payTime: st.T };
    M.def.reward = { ...(M.def.reward || {}), money: expectedPay(E, 'port', { timeLimit: st.T }, Math.round((240 * 0.7 * st.T) / 60)) };
    say(E, M, text(s, kind === 'heavy' ? 'haul' : kind));
    E.stepChanged(M);
  },
  event(M, s, st, E, type, e) {
    if (type !== 'ui:choice' || !e || e.id !== 'port:shift' || st.phase !== 'desk') return;
    const k = st.opts && st.opts[e.index];
    if (k) st.pick = k; else st.asked = false, st.askT = 0;
  },
  tick(M, s, st, E, dt) {
    if (!PORT.shift) { E.notify('הנמל סגור כרגע', { kind: 'warn' }); return { fail: 'none' }; }
    const p = E.pos();
    if (st.phase === 'desk') {
      if (st.pick) { port.begin(M, s, st, E, st.pick); return null; }
      const near = D(p, st.desk) < 14 && p.kmh < 9;
      if (near !== st.near) { st.near = near; E.stepChanged(M); }
      if (!near || !PORT.shift.ready()) return null;
      if (s.kind) { port.begin(M, s, st, E, s.kind); return null; }
      st.askT = (st.askT ?? 9) + dt;
      if (!st.asked && st.askT > 2.5 && (!E.busy(M) || st.askT > 9)) port.ask(M, s, st, E);
      return null;
    }
    const K = KIND[st.kind], left = st.T + (st.slack || 0) - (M.t - st.t0);
    const r = K.tick(M, s, st, E, dt);
    if (st.failNow || (r && r.fail)) { M.def.fail = { kind: 'call', lines: text(s, st.failNow || 'fail').slice(0, 1) }; return st.failNow ? { fail: st.failNow } : r; }
    if (r === 'done' || st.finish) { st.ok = true; st.result = { ...K.result(M, s, st, E), time: st.T, timeLeft: Math.max(0, Math.min(st.T, left - (st.slack || 0))) }; M.def.done = [{ do: 'call', lines: text(s, 'done').slice(0, 1) }]; return 'done'; }
    // העבודה עצמה נעשתה ונשארה רק הדרך חזרה (back / report): לא נכשלים על הזמן
    if (left <= 0 && st.sub !== 'back' && st.sub !== 'report') { M.def.fail = { kind: 'call', lines: text(s, 'fail').slice(0, 1) }; return { fail: 'time' }; }
    return null;
  },
  interact(M, s, st, E) {
    if (st.phase === 'desk') { if (st.near && !st.pick) { port.ask(M, s, st, E); return true; } return false; }
    const K = KIND[st.kind];
    return K.interact ? K.interact(M, s, st, E) : false;
  },
  target(M, s, st, E) { return st.phase === 'desk' ? { ...st.desk, radius: 8, label: 'יעקב, מנהל המשמרת' } : KIND[st.kind].target(M, s, st, E); },
  objective(M, s, st, E) { return st.phase === 'desk' ? (st.near ? 'בחר משמרת אצל יעקב (F — לשאול שוב)' : 'סע לשער הנמל — יעקב, מנהל המשמרת') : KIND[st.kind].objective(M, s, st, E); },
  keys(M, s, st, E) { return st.phase === 'desk' ? (st.near ? [['F', 'לדבר עם יעקב', true]] : null) : KIND[st.kind].keys(M, s, st, E); },
  timeLeft(M, s, st) { return st.phase === 'desk' ? null : Math.max(0, st.T + (st.slack || 0) - (M.t - st.t0)); },
  exit(M, s, st, E) {
    if (st.gone) return;
    st.gone = true;
    hidePanel();
    try { E.api('ui').closeChoice('port:shift'); } catch { /* */ }
    if (st.kind) KIND[st.kind].exit(M, s, st, E, st.ok);
    if (st.npc) { try { E.api('npc').despawn('yaakov'); } catch { /* */ } }
  },
};
if (typeof window !== 'undefined' && typeof location !== 'undefined' && /[?&]test\b/.test(location.search)) {
  const f = window.__TC3D_SHIFT = () => (last && last.st ? { kind: last.st.kind, phase: last.st.phase, desk: last.st.desk, gone: !!last.st.gone, ...(last.st.kind ? KIND[last.st.kind].debug(last.st) : {}) } : null);
  f.force = null; // 'rtg' | 'sts' — איזה מנוף במשמרת המנוף
  f.sts = () => PORT.shift.bestSts(2);
  window.__TC3D_IMPORT = () => YARD.live; // tests/port/import.mjs
  window.__TC3D_PORT = () => PORT.shift && PORT.shift.sim;
}
