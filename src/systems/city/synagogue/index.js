// בית הכנסת הגדול (סבב 4, בקשת הבעלים) — החיבור לעיר. הפריסה ונתוני העולם: layout.js.
// מה נטען מתי:
//   · עם העיר: הגוש הפשוט (massing.js) — נכנס לאריחים של העיר (0 קריאות ציור נוספות), נראה מכל מקום; ההתנגשות והמדרגות.
//   · כשמתקרבים (NEAR_IN): החזית המפורטת (exterior.js) והמתפללים בחוץ (crowd.js) — קובץ נפרד בבנייה; משתחרר ב-NEAR_OUT.
//   · 260 מ' מהדלת ומטה: הפנים (interior/) נבנים מראש ברקע (core/interior_loader.js), ונכנסים בהליכה — בלי כפתור (core/walkdoor.js).
//   · rules.js — כבוד המקום: רק ברגל, בלי משטרה/תנועה/רדיו ברחבה, שבת.
import { SYN, F, G0, DOORS, doorOut, curbPoint, toWorld, toLocal, inLot, isShabbat } from './layout.js';
import { buildMassing } from './massing.js';
import { walkDoor } from '../../../core/walkdoor.js';
import { arrive, enterSay } from '../../../core/interior_loader.js';

const NEAR_IN = { high: 420, medium: 320, low: 260 }, NEAR_OUT = 1.3;

export function withSynagogue(lm, { world, env, ctx }) {
  if (!lm || !(world.areas || []).some((a) => a.id === 'synagogue_plaza')) return lm;
  const done = lm.done || new Set();
  const warn = (m) => { try { ctx.warn('בית הכנסת: ' + m); } catch { /* */ } };
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  let info = {};
  try { info = buildMassing(env); done.add('synagogue'); } catch (e) { done.add('!synagogue'); warn('הגוש — ' + (e && e.message)); }

  const T = { near: null, loading: false, inner: null, innerP: null, rules: null, dist: Infinity };
  const pos = {};
  import('./rules.js').then((m) => { T.rules = m.createRules({ ctx, api, call, warn }); }).catch((e) => warn('כללים — ' + (e && e.message)));

  const inside = () => !!(T.inner && T.inner.state() !== 'out');

  // ---------- הטעינה הקרובה ----------
  function syncNear(cam) {
    const q = call('render', 'quality') || 'low', r = NEAR_IN[q] || NEAR_IN.low;
    const d = Math.hypot(cam.x - SYN.C[0], cam.z - SYN.C[1]);
    T.dist = d;
    if (d < r && !T.near && !T.loading) {
      T.loading = true;
      import('./exterior.js').then((m) => m.createExterior({ env, ctx, api, call, doorAmount })).then((n) => { T.near = n; T.loading = false; }).catch((e) => { T.loading = 'fail'; warn('החזית — ' + (e && e.message)); });
    } else if (T.near && d > r * NEAR_OUT) { T.near.dispose(); T.near = null; }
  }

  // ---------- הכניסה: בהליכה דרך שלוש הדלתות ----------
  const loadInner = () => T.innerP || (T.innerP = import('./interior/index.js').then((m) => (T.inner = m.createInterior({ ctx, api, call, warn }))).catch((e) => { T.innerP = null; warn('הפנים — ' + (e && e.message)); return null; }));
  async function preload() { const I = await loadInner(); if (I && I.state() === 'out') I.preload(); }
  const closed = () => ((call('police', 'wanted') || 0) > 0 ? 'לא עכשיו — המשטרה מחפשת אותך' : true);
  const here = () => { const P = api('player'), p = P && P.position && P.position(); return p ? { x: p.x, z: p.z } : null; };
  async function enter() {
    if (inside() || closed() !== true) return false;
    const at = here();
    let I = T.inner;
    if (!I) {
      try { I = await arrive(loadInner()); } catch (e) { call('ui', 'toast', enterSay(e), { icon: 'info' }); return false; }
      const p = here(); // הקוד הגיע אחרי המתנה: מי שכבר הלך מהדלת לא נשאב פנימה
      if (at && p && Math.hypot(p.x - at.x, p.z - at.z) > 6) return false;
    }
    return I ? I.enter() : false;
  }
  function exit() { return T.inner ? T.inner.exit() : false; }
  // קו הסף: 1.3 מ' לפני מישור הדלת (שם השחקן נעצר בקיר). out — אל הרחבה
  const o0 = toWorld(0, 0), o1 = toWorld(0, 1), out = [o1[0] - o0[0], o1[1] - o0[1]];
  const doors0 = toWorld(0, SYN.hall.s1 + 1.5), doors = DOORS.map((v, i) => walkDoor(ctx, { id: 'synagogue-' + i, name: SYN.name, at: toWorld(v, SYN.hall.s1 + 1.5), out, halfW: 2.1, y: F, spots: DOORS.map((q) => { const p = toWorld(q, SYN.hall.s1 + 1.5); return { x: p[0], z: p[1] }; }), side: 'enter', preload: () => { preload(); }, go: () => { enter(); } }));

  const amt = [0, 0, 0];
  function doorAmount() { for (let i = 0; i < 3; i++) amt[i] = doors[i].amount; return amt; }
  function stepOut(dt) {
    const P = api('player');
    const p = P && (P.positionInto ? P.positionInto(pos) || pos : P.position && P.position());
    if (p) p.foot = call('player', 'mode') === 'foot';
    if (p && !ctx.sync) { const d = Math.hypot(p.x - doors0[0], p.z - doors0[1]); if (T.inner) T.inner.approach(d); else if (d < 260) loadInner(); }
    if (T.dist < 160) for (let i = 0; i < doors.length; i++) doors[i].step(dt, p || null);
  }

  const prevStep = lm.step, prevFrame = lm.frame;
  let tick = 0, last = performance.now();
  lm.step = function (dt) {
    if (prevStep) prevStep.call(lm, dt);
    try {
      if (inside()) T.inner.step(dt);
      else if (T.dist < 480) stepOut(dt);
      if (T.rules) T.rules.step(dt, inside());
      if (T.near && !inside()) T.near.step(dt);
    } catch (e) { warn(e && e.message); }
  };
  lm.frame = function (night, t, cam, ...rest) {
    if (prevFrame) prevFrame.call(lm, night, t, cam, ...rest);
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    try {
      if (inside()) { T.inner.frame(dt); return; }
      if (cam && (tick++ % 15 === 0)) syncNear(cam);
      if (T.near) T.near.frame(night, t, cam, dt);
    } catch (e) { warn(e && e.message); }
  };

  lm.synagogue = {
    inside, state: () => (T.inner ? T.inner.state() : 'out'),
    enter, exit, preload, doorAmount: () => doorAmount().slice(),
    door: doorOut, curb: curbPoint, inLot,
    sill: () => { const p = toWorld(DOORS[1], SYN.hall.s1 + 1.5); return { x: p[0], z: p[1], out: out.slice() }; }, // הדלת האמצעית (למפה)
    isShabbat: () => isShabbat(ctx.clock.day, ctx.clock.tod),
    interior: () => T.inner,
    rules: () => T.rules,
    info: () => ({ ...SYN.C, x: SYN.C[0], z: SYN.C[1], F, G0, ...info, near: !!T.near, loading: T.loading, dist: Math.round(T.dist), exterior: T.near ? T.near.stats() : null }),
    toWorld, toLocal,
  };
  return lm;
}
