// הדרך (r5-story-drives) — בכל נסיעה של משימה קורה משהו: שיחה בין אנשי הצוות, אירוע שרואים בכביש, או קיצור שבוחרים.
// הנתונים: data/story/road.json → steps["m07.s1"] = { gap, beats: [...] }. מה כל שדה עושה: docs/v2/r5-story-drives.md.
//   { at: 0.3, kind: 'call'|'scene'|'radio'|'msg', lines: [...] }            — שיחה, מהרגע שעברו 30% מהדרך
//   { at: 0.4, show: 'ducks', ahead: 150, lines: [...], after: [...] }        — אירוע בכביש (ch1_road_shows.js): lines כשרואים, after אחרי שעברו
//   { on: 'hit'|'fast'|'jump', lines: [...] }                                 — תגובה למה שהשחקן עשה, פעם אחת
//   { show: 'towboat', flag: 'road_m19', picks: { yes: [...] } }               — אירוע עם בחירה: מה שקרה נאמר מיד ונשמר בדגל, ו-if.flag במשימה אחרת זוכר אותו
//   { sec: 24, phase: 'run', lines: [...] }                                   — לפי זמן ולא לפי דרך (הקפה במסלול, המתנה)
//   { fork: { a: מקום, b: מקום, … } }                                        — שתי דרכים: השחקן בוחר בהגה, והצוות מגיב
//   ease: 0.35 על השלב                                                       — פחות תנועה מתחילת השלב (מרדף בסמטאות, m13)
// אותו קטע בסדר הרשימה. אין דיבור 26 שנ' (gap) — הקטע הבא נאמר גם אם עוד לא הגיעו ל-at. שורות שלא נכנסות בזמן שנשאר — מוותרים.
import { SHOWS } from './ch1_road_shows.js';
import { runLengths, pointAlong, progressOn } from '../roadnet.js';
import { lineSec, isHardHit } from '../travel.js';

const DATA = { steps: {}, jam: [] };
export function setRoadData(d) { DATA.steps = (d && d.steps) || {}; DATA.jam = (d && d.jam) || []; }

const LULL = 26, CALM = 7, EARLY = 0.12; // שניות שקט עד שמקדימים · רווח לפני קטע שהגיע זמנו · התחלת נסיעה
const JAM = 20, STILL = 34; // שניות בפקק עד שהתנועה מידלדלת · שקט בעמידה עד שמישהו מדבר
const lullOf = (R) => R.spec.gap || LULL;
// דרך ארוכה או נהג איטי: מפזרים את מה שנשאר עד הסוף (26–48 שנ' בין קטע לקטע), ולא מסיימים הכול בחצי הדרך
function spread(R, a, sec) {
  if (R.spec.gap) return R.spec.gap;
  let n = 0; for (const x of R.beats) if (!x.done && !x.b.on && x.b.sec == null && (!x.b.phase || x.b.phase === a.phase)) n++;
  return Math.max(LULL, Math.min(48, sec / (n + 1) - 6));
}
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clock = (E) => E.tod();

// תנאי של קטע מול העולם
function fits(b, E, M) {
  const c = b.if;
  if (!c) return true;
  if (c.hour) { const t = clock(E), [a, z] = c.hour; if (!(a <= z ? t >= a && t < z : t >= a || t < z)) return false; }
  if (c.retry != null && !!M.retry !== c.retry) return false;
  if (c.vtype) { const v = E.vehicle(E.pos().vid); if (!v || ![].concat(c.vtype).includes(v.type)) return false; }
  if (c.not) { const v = E.vehicle(E.pos().vid); if (v && [].concat(c.not).includes(v.type)) return false; }
  if (c.dist && !(M.st.road.d0 >= c.dist)) return false; // רק בדרך ארוכה
  if (c.flag && (Array.isArray(c.flag) ? !c.flag.slice(1).includes(E.flag(c.flag[0])) : !E.flag(c.flag))) return false; // ["road_m19", "yes"] — רק מי שבחר כך
  if (c.done && !E.api('missions').isDone(c.done)) return false; // מי שעוד לא הכרנו לא מתקשר
  if (c.yoni != null && yoniHere(E) !== c.yoni) return false;
  return true;
}
const yoniHere = (E) => { try { const k = E.api('npc').companion(); return !!(k && k.mode === 'with' && k.state === 'ride') || !!(E.api('npc').riding('yoni') || {}).phase; } catch { return false; } };
const secOf = (lines, E) => lines.reduce((s, l) => s + lineSec(l, (id) => E.voiceDur && E.voiceDur(id)) + 0.7, 0);
const legKey = (a) => (a && a.target ? `${a.stepId}|${a.phase || ''}|${Math.round(a.target.x / 30)},${Math.round(a.target.z / 30)}` : '');

function newLeg(R, M, E, a, p) {
  R.leg = legKey(a); R.to = { x: a.target.x, z: a.target.z, r: a.target.radius || 0 }; R.pathT = 0; R.path = null;
  route(R, E, p);
  R.d0 = R.left;
}
function route(R, E, p) {
  const n = E.env().net, r = n.count ? n.route({ x: p.x, z: p.z }, R.to) : null;
  if (r && r.length > 1) { R.path = r.map((q) => (Array.isArray(q) ? [q[0], q[1]] : [q.x, q.z])); R.lens = runLengths(R.path); R.i = 1; R.left = R.lens[R.lens.length - 1]; } else { R.path = null; R.left = D(p, R.to) * 1.3; }
}
// כמה נשאר, לאורך הכביש. סטו מהמסלול — מחשבים אותו שוב (לכל היותר פעם ב-4 שנ')
function follow(R, E, p, dt) {
  R.pathT += dt;
  if (!R.path) { R.left = D(p, R.to) * 1.3; return; }
  const q = progressOn(R.path, R.lens, p.x, p.z, R.i, 24), at = pointAlong(R.path, q.s);
  R.i = q.i; R.s = q.s; R.left = R.lens[R.lens.length - 1] - q.s;
  if (Math.hypot(at.x - p.x, at.z - p.z) > 45 && R.pathT > 4) { R.pathT = 0; route(R, E, p); }
}
/** נקודה על המסלול m מטרים לפני השחקן; off — מטרים ימינה מאמצע הכביש */
export function aheadOf(R, m, off = 0) {
  if (!R.path) return null;
  const s = (R.s || 0) + m; if (s > R.lens[R.lens.length - 1] - 12) return null;
  const q = pointAlong(R.path, s), h = q.heading;
  return { x: q.x + Math.cos(h) * off, z: q.z + Math.sin(h) * off, h, s };
}

const SAID = new Set(); // "נסה שוב": קטע שכבר נאמר לא נאמר שוב
const idOf = (b) => { const l = (b.lines || (b.fork && b.fork.ask) || [])[0]; return l ? l.id : ''; };
const say = (M, E, b, lines) => E.roadSay(M, { kind: b.kind || 'call', lines, noRing: b.noRing });

// ---------- קיצור שבוחרים ----------
// fork: { a: {near|x,z, r}, b: {…}, ask: [...], onA: [...], onB: [...], bonus: שניות למשלוח, sign: {a: 'טקסט', b: 'טקסט'} } — מי שעובר ליד a או b בחר בו
function forkTick(R, M, E, p) {
  const f = R.fork; if (!f || f.done) return;
  for (const k of ['a', 'b']) {
    const q = f.pt[k]; if (!q || D(p, q) > (f.spec[k].r || 45)) continue;
    f.done = true; if (f.spec.flag) E.setFlag(f.spec.flag, k); const S = k === 'a' ? f.spec.onA : f.spec.onB, bonus = f.spec[k].bonus || 0;
    if (S && S.length) say(M, E, f.spec, S);
    if (bonus && Number.isFinite(M.st.left ?? M.st.timeLeft)) { if (Number.isFinite(M.st.left)) M.st.left += bonus; /* הצלה (m07) */ else { M.st.timeLeft += bonus; if (Number.isFinite(M.st.t0)) M.st.t0 += bonus; /* משלוח: השעון נמדד מ-t0 */ } E.notify(`+${bonus} שנ׳`, { ms: 2200 }); }
    E.emit('story:fork', { id: M.id, step: M.step && M.step.id, took: k });
    if (f.show) f.show.leave = true;
    return;
  }
}

const cops0 = (E) => { try { return E.api('police').wanted() > 0; } catch { return false; } };
function openFork(R, M, E, b) {
  SAID.add(idOf(b)); const f = b.fork, pt = {}; if (f.flag) E.setFlag(f.flag, ''); // הבחירה של עכשיו, לא של ניסיון קודם
  for (const k of ['a', 'b']) pt[k] = f[k] && E.place(f[k].near || { x: f[k].x, z: f[k].z }, 'road');
  R.fork = { spec: { ...f, kind: b.kind }, pt, done: false }; if (f.ask) say(M, E, b, f.ask);
  if (SHOWS.fork_sign) { try { R.fork.show = SHOWS.fork_sign({ E, M, R, ahead: (m, off) => aheadOf(R, m, off) }, f); if (R.fork.show) TAIL.add({ S: R.fork.show, E, t: -200 }); } catch { /* */ } }
}

function startShow(R, M, E, b) {
  const make = SHOWS[b.show];
  if (!make) return false;
  let S = null;
  // pick(מה) — האירוע יודע מה השחקן בחר (עצר לעזור, התחמק, נשאר מאחור): b.on[מה] נאמר עכשיו במקום after, ו-b.flag נשמר למשימות הבאות
  const L = { b, t: 0, saw: false, took: null }, pick = (k) => { if (L.took) return; L.took = k; if (b.flag) E.setFlag(b.flag, k); E.emit('story:pick', { id: M.id, step: M.step && M.step.id, show: b.show, took: k }); const l = b.picks && b.picks[k]; if (l && l.length && E.api('missions').active()) say(M, E, b, l); };
  try { S = make({ E, M, R, ahead: (m, off) => aheadOf(R, m, off), say: (l, kind) => say(M, E, { kind }, l), pick, took: () => L.took }, b); } catch (e) { if (typeof console !== 'undefined') console.warn('road show', b.show, e); }
  if (!S) return false;
  R.live = Object.assign(L, { S });
  E.emit('story:road', { id: M.id, step: M.step.id, show: b.show });
  return true;
}
// האירוע חי גם אחרי שהשלב נגמר (עד שמתרחקים ממנו) — בלי קפיצה מול העיניים
const TAIL = new Set();
// "רואים" = לפני השחקן, ובלי בניין באמצע (הכבאית של m21 הוכרזה כשהיא מאחורי בניין). מי שבא מאחור ועוקף — נראה כשהוא צמוד
function seen(E, L, p, near) {
  if (!L.S.at || near < 22 || (L.b.behind && near < 45)) return true; // behind: שומעים אותה מאחור לפני שרואים
  const q = L.S.at(), f = (q.x - p.x) * Math.sin(p.heading) - (q.z - p.z) * Math.cos(p.heading); if (f < near * 0.3) return false;
  try { const C = E.api('city'), dy = 0.3; return !(C && C.raycast && C.raycast({ x: p.x, y: (p.y || 0) + 1.6, z: p.z }, { x: (q.x - p.x) / near, y: dy / near, z: (q.z - p.z) / near }, near - 3)); } catch { return true; }
}
function showTick(R, M, E, p, dt) {
  const L = R.live; if (!L) return;
  L.t += dt;
  const near = L.S.at ? D(p, L.S.at()) : 0;
  if (!L.saw && near < (L.b.see || 75) && seen(E, L, p, near)) { L.saw = true; if (L.b.lines && L.b.lines.length) say(M, E, L.b, L.b.lines); }
  const end = L.S.tick(dt, { near, saw: L.saw });
  if (L.saw && !L.passed && (L.S.passed ? L.S.passed() : near > 30 && near > (L.min || 1e9) + 12)) { L.passed = true; if (!L.took && L.b.after && L.b.after.length) say(M, E, L.b, L.b.after); }
  L.min = Math.min(L.min ?? 1e9, near);
  L.near = near;
  if (L.saw && (L.seen = (L.seen || 0) + dt) < 20) R.quiet = 0; // אירוע שעוד רחוק, או שכבר נמשך 20 שנ', לא נחשב למשהו שקורה
  if (end || L.passed || L.t > (L.b.max || 70)) { TAIL.add({ S: L.S, E, t: 0 }); R.live = null; }
}
// אחרי דקה מוותרים — אבל לא כשהשחקן עומד ליד: עץ או שלט לא נעלמים מול העיניים
function tailTick(dt) {
  for (const x of TAIL) { x.t += dt; let end = false; try { const p = x.E.pos(), q = x.S.at && x.S.at(); end = x.S.tick(dt, { near: q ? D(p, q) : 0, tail: true }) === 'gone' || !q || D(p, q) > 170 || (x.t > 60 && D(p, q) > 80) || x.t > 240; } catch { end = true; } if (end) { TAIL.delete(x); try { x.S.dispose(); } catch { /* */ } } }
}
let stepped = false; // בזמן משימה — בכל צעד (HOOKS); בין משימות — כל חצי שנייה
export const WORLD = { init() {}, tick(dt) { if (TAIL.size && !stepped) tailTick(dt); stepped = false; }, dispose() { for (const x of TAIL) { try { x.S.dispose(); } catch { /* */ } } TAIL.clear(); } };

// פקק: אחרי 20 שנ' של זחילה יש פחות תנועה (עד סוף השלב), ואחרי 34 שנ' של שקט מישהו מתקשר. כל שיחה כזאת — פעם אחת במשחק
const JAMMED = new Set();
const aboard = (E, c) => { try { return !!(E.api('npc').riding(c) || {}).phase; } catch { return false; } };
function jamTick(R, M, E, p, step, talking) {
  R.jam = p.kmh < 12 ? (R.jam || 0) + step : Math.max(0, (R.jam || 0) - step * 0.7);
  if (R.jam > JAM && !R.eased) { R.eased = true; try { E.api('traffic').ease(0.45); } catch { /* */ } }
  if (talking || R.live || R.joked || R.jam < JAM || R.quiet < STILL || R.left < 60) return;
  const b = DATA.jam.find((x) => !JAMMED.has(x.lines[0].id) && fits(x, E, M) && !x.lines.some((l) => l.char !== 'yosef' && aboard(E, l.char)) && !(x.skip || []).includes(M.id)); if (!b) return;
  JAMMED.add(b.lines[0].id); R.joked = true; R.quiet = 0; say(M, E, b, b.lines);
}

function react(R, M, E, k) {
  const x = R.beats.find((q) => !q.done && q.b.on === k && fits(q.b, E, M)); if (!x) return;
  if (E.react(M, x.b.lines[0], { kind: x.b.kind || 'scene' })) x.done = true;
}
// קטעים לפי זמן: נספר רק ב-phase שלהם
function timed(R, M, E, a, dt, talking) {
  for (const x of R.beats) { const b = x.b; if (x.done || b.sec == null || (b.phase && b.phase !== a.phase)) continue; x.t = (x.t || 0) + dt; if (x.t >= b.sec && !talking && fits(b, E, M)) { x.done = true; R.quiet = 0; say(M, E, b, b.lines); return; } }
}

export const HOOKS = {
  '*': {
    enter(M, s, st, E) { const d = DATA.steps[s.id]; if (d) st.road = { spec: d, beats: d.beats.map((b) => ({ b, done: !!M.retryPose && SAID.has(idOf(b)) })), quiet: 12, t: 0, slow: 0, left: 0, d0: 0, s: 0 }; if (d && d.ease) { st.road.eased = true; try { E.api('traffic').ease(d.ease); } catch { /* */ } } },
    tick(M, s, st, E, dt) {
      const R = st.road;
      if (TAIL.size) { stepped = true; tailTick(dt); }
      if (!R) return null;
      const p = E.pos();
      if (R.live) showTick(R, M, E, p, dt);
      R.t += dt;
      const talking = !!E.speaking() || E.busy(M) || E.api('audio').speaking();
      R.quiet = talking ? 0 : R.quiet + dt;
      if ((R.slow += dt) < 0.25) return null;
      const step = R.slow; R.slow = 0;
      const a = E.api('missions').active();
      if (a && !a.intro) timed(R, M, E, a, step, talking);
      if ((p.kmh || 0) > 105) { R.fast = (R.fast || 0) + step; if (R.fast > 2.5) react(R, M, E, 'fast'); } else R.fast = 0;
      if (!a || !a.target || a.intro || !p.vid || a.need) return null;
      if (legKey(a) !== R.leg) { const was = R.leg; if (D(p, a.target) < 120 && !was) return null; newLeg(R, M, E, a, p); }
      // קפיצה (G — דלג): מה שהיה אמור להיאמר בדרך שדילגו עליה — לא נערם בסוף. האחרון נשאר
      if (R.at && D(R.at, p) > 200) { route(R, E, p); const k = 1 - R.left / (R.d0 || 1), past = R.beats.filter((x) => !x.done && x.b.at != null && (!x.b.phase || x.b.phase === a.phase) && x.b.at < k); for (const x of past.slice(0, -1)) x.done = true; if (R.fork) R.fork.done = true; if (R.live) { TAIL.add({ S: R.live.S, E, t: 100 }); R.live = null; } }
      R.at = { x: p.x, z: p.z };
      follow(R, E, p, step);
      R.avg = (R.avg ?? 12) + (Math.min(30, Math.abs(p.speed || 0)) - (R.avg ?? 12)) * Math.min(1, step / 25); // מהירות ממוצעת בחצי הדקה האחרונה, כולל עמידה
      forkTick(R, M, E, p);
      // now — שאלה על פיצול שנמצא ממש ביציאה: נשאלת מיד, גם כשהרכב עוד עומד
      const ask = R.beats.find((x) => !x.done && x.b.now && (!x.b.phase || x.b.phase === a.phase) && fits(x.b, E, M)); if (ask && !talking && !cops0(E)) { ask.done = true; openFork(R, M, E, ask.b); return null; }
      const busy = R.live && R.quiet < lullOf(R) && (R.live.saw || (R.live.near ?? 0) < 130); // אירוע שנתקע מאחור (כבאית בפקק) לא משתיק את מה שאחריו
      const still = p.kmh < 12;
      const cops = E.api('police').wanted() || 0; // כוכב אחד (שריטה בניידת) לא משתיק את הנסיעה; מרדף אמיתי כן
      if (cops > 1) return null;
      if (busy || (still && (talking || R.quiet < STILL))) { jamTick(R, M, E, p, step, true); return null; }
      const prog = R.d0 > 0 ? 1 - R.left / R.d0 : 1, v = Math.max(9, Math.abs(p.speed || 0)), eta = R.left / v, lull = spread(R, a, R.left / Math.max(5, R.avg || 12));
      for (const x of R.beats) {
        const b = x.b;
        if (x.done || b.on || b.sec != null) continue;
        if (b.phase && b.phase !== a.phase) continue;
        if (still && (b.show || b.fork)) continue; // אירוע שרואים — רק כשנוסעים. הוא מחכה, והשיחות שאחריו לא
        if (cops && (b.show || b.fork || b.clear)) continue; // כוכב אחד (רמזור אדום): האירוע מחכה, והשיחות שאחריו ממשיכות (קודם — 103 שנ' שתיקה ב-m12). clear — שורה שאומרת שהמשטרה כבר הלכה
        if (!fits(b, E, M)) continue;
        const due = prog >= (b.at ?? EARLY) ? (b.show && talking) || R.quiet >= (b.calm ?? CALM) : R.quiet >= (b.hold ? 50 : lull); // hold — שורה לסוף הדרך, לא מקדימים אותה סתם. אירוע יוצא לדרך גם באמצע שיחה: עד שרואים אותו היא נגמרת (m01)
        if (!due) break; // לפי הסדר
        if (talking && !b.show) break;
        if (b.fork) { x.done = true; openFork(R, M, E, b); break; }
        if (b.show) { if (R.live) break; if (R.left < (b.ahead || 150) + 60) { x.done = true; continue; } if (x.next > R.t) continue; x.next = R.t + 0.8; if (startShow(R, M, E, b)) { x.done = true; SAID.add(idOf(b)); break; } x.tries = (x.tries || 0) + 1; if (x.tries < 45) continue; /* כ-36 שנ' של חיפוש מקום מתאים */ x.done = true; continue; }
        if (secOf(b.lines, E) > eta - 3 && !b.keep) { x.done = true; continue; } // אין זמן — מוותרים
        x.done = true; R.quiet = 0; SAID.add(idOf(b)); say(M, E, b, b.lines); break;
      }
      jamTick(R, M, E, p, step, R.quiet < 1);
      return null;
    },
    event(M, s, st, E, type, e) {
      const R = st.road; if (!R || R.t < 3) return;
      const vid = E.pos().vid; if (!vid || !e || e.vid !== vid) return;
      const k = type === 'vehicle:collision' && isHardHit(e) ? 'hit' : type === 'vehicle:landed' && (e.airtime || 0) > 0.7 ? 'jump' : '';
      if (!k) return;
      react(R, M, E, k);
    },
    exit(M, s, st, E) { const R = st.road; if (R && R.eased) { try { E.api('traffic').ease(1); } catch { /* */ } } if (R && R.live) { TAIL.add({ S: R.live.S, E, t: 0 }); R.live = null; } if (R && R.fork && R.fork.show) R.fork.show.leave = true; },
  },
};
