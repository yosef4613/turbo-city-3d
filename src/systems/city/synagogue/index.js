// בית הכנסת הגדול (סבב 4, בקשת הבעלים) — החיבור לעיר. הפריסה ונתוני העולם: layout.js.
// מה נטען מתי:
//   · עם העיר: הגוש הפשוט (massing.js) — נכנס לאריחים של העיר (0 קריאות ציור נוספות), נראה מכל מקום; ההתנגשות והמדרגות.
//   · כשמתקרבים (NEAR_IN): החזית המפורטת (exterior.js) והמתפללים בחוץ (crowd.js) — קובץ נפרד בבנייה; משתחרר ב-NEAR_OUT.
//   · כשנכנסים בדלת: הפנים (interior/) — קובץ נפרד, שכבת ציור משלו.
//   · rules.js — כבוד המקום: רק ברגל, בלי משטרה/תנועה/רדיו ברחבה, שבת.
import { SYN, F, G0, DOOR, doorOut, curbPoint, toWorld, toLocal, inLot, isShabbat } from './layout.js';
import { buildMassing } from './massing.js';
import { ACTIONS } from '../../../core/input.js';

const NEAR_IN = { high: 420, medium: 320, low: 260 }, NEAR_OUT = 1.3;
const DOOR_R = 3.4;
// בזמן הקריאה ולא בטעינת המודול: הקבצים בבנייה מפנים זה לזה, ו-ACTIONS עוד לא מאותחל כשהמודול הזה רץ
const keyF = () => String((ACTIONS && ACTIONS.action && ACTIONS.action[0]) || 'KeyF').replace(/^Key/, '');

export function withSynagogue(lm, { world, env, ctx }) {
  if (!lm || !(world.areas || []).some((a) => a.id === 'synagogue_plaza')) return lm;
  const done = lm.done || new Set();
  const warn = (m) => { try { ctx.warn('בית הכנסת: ' + m); } catch { /* */ } };
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  let info = {};
  try { info = buildMassing(env); done.add('synagogue'); } catch (e) { done.add('!synagogue'); warn('הגוש — ' + (e && e.message)); }

  const T = { near: null, loading: false, inner: null, innerP: null, rules: null, dist: Infinity, hint: '', prev: null };
  const pos = {};
  import('./rules.js').then((m) => { T.rules = m.createRules({ ctx, api, call, warn }); }).catch((e) => warn('כללים — ' + (e && e.message)));

  function hint(h) {
    const k = h ? h.text + (h.sub || '') : '';
    if (k === T.hint) return;
    T.hint = k;
    call('ui', 'prompt', h || null);
  }
  const inside = () => !!(T.inner && T.inner.state() !== 'out');

  // ---------- הטעינה הקרובה ----------
  function syncNear(cam) {
    const q = call('render', 'quality') || 'low', r = NEAR_IN[q] || NEAR_IN.low;
    const d = Math.hypot(cam.x - SYN.C[0], cam.z - SYN.C[1]);
    T.dist = d;
    if (d < r && !T.near && !T.loading) {
      T.loading = true;
      import('./exterior.js').then((m) => m.createExterior({ env, ctx, api, call })).then((n) => { T.near = n; T.loading = false; }).catch((e) => { T.loading = 'fail'; warn('החזית — ' + (e && e.message)); });
    } else if (T.near && d > r * NEAR_OUT) { T.near.dispose(); T.near = null; }
  }

  // ---------- הכניסה ----------
  async function enter() {
    if (inside()) return false;
    if ((call('police', 'wanted') || 0) > 0) { call('ui', 'toast', 'לא עכשיו — המשטרה מחפשת אותך', { icon: 'badge' }); return false; }
    hint(null);
    if (!T.innerP) T.innerP = import('./interior/index.js').then((m) => (T.inner = m.createInterior({ ctx, api, call, warn }))).catch((e) => { T.innerP = null; warn('הפנים — ' + (e && e.message)); return null; });
    const I = await T.innerP;
    return I ? I.enter() : false;
  }
  function exit() { return T.inner ? T.inner.exit() : false; }

  function stepOut() {
    const P = api('player');
    const p = P && (P.positionInto ? P.positionInto(pos) || pos : P.position && P.position());
    if (!p) return;
    const mode = call('player', 'mode'), was = T.prev; T.prev = mode;
    const [v, s] = toLocal(p.x, p.z);
    if (mode === 'foot' && Math.hypot(v - DOOR.v, s - DOOR.s) < DOOR_R) {
      hint({ keys: [keyF()], text: 'להיכנס לבית הכנסת', sub: SYN.name });
      if (was === 'foot' && ctx.input.pressed('action')) { ctx.input.consume('action'); enter(); }
    } else if (T.hint) hint(null);
  }

  const prevStep = lm.step, prevFrame = lm.frame;
  let tick = 0, last = performance.now();
  lm.step = function (dt) {
    if (prevStep) prevStep.call(lm, dt);
    try {
      if (inside()) T.inner.step(dt);
      else if (T.dist < 220) stepOut();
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
    enter, exit,
    door: doorOut, curb: curbPoint, inLot,
    isShabbat: () => isShabbat(ctx.clock.day, ctx.clock.tod),
    interior: () => T.inner,
    rules: () => T.rules,
    info: () => ({ ...SYN.C, x: SYN.C[0], z: SYN.C[1], F, G0, ...info, near: !!T.near, loading: T.loading, dist: Math.round(T.dist), exterior: T.near ? T.near.stats() : null }),
    toWorld, toLocal,
  };
  return lm;
}
