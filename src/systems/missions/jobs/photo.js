// צילומים ל"קול טורבו" (side.json → jobs.photo) — שלב אחד מסוג 'photo_shoot', ורואים את הצילום:
//   go   — נוסעים למקום. wait — מרדכי ביקש שעה (שקיעה / לילה / בוקר): F — מחכים לה (מסך מושחר, השעה מתקדמת).
//   aim  — ברגל, מסובבים את המבט אל הנושא: מסגרת צהובה מסמנת אותו, וירוקה כשהוא במרכז ושום דבר לא מסתיר. F — צילום.
//   shot — הבזק, זום של המצלמה אל הנושא, והתמונה עצמה (מה שצויר באותו רגע) מוצגת על כרטיס עם הציון.
// השכר: של side.json, ועד 25% יותר לפי הציון (מרכוז, בלי הסתרה). עד סבב 4 זה היה "סע לשם ולחץ F" בלי שום תמונה.
import * as THREE from 'three';
import { addFx, removeFx, groundY, clamp } from './fx.js';
import { roadSpot } from './common.js';
import { judge } from '../../goals/album/judge.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const TIME_HE = { evening: 'שקיעה', night: 'לילה', morning: 'בוקר' };
const ARRIVE = 60, SNAP = 1.15, SHOW = 4.6; // SNAP — אחרי שהמצלמה גולשת לעיניים של יוסף ומתקרבת: ההבזק והצילום

export function photoStep(spot) {
  const sh = spot.shot || {};
  return {
    id: `photo.${spot.id}.s1`, type: 'photo_shoot', interact: true, photo: spot.id, title: spot.title, poi: (spot.step && spot.step.poi) || spot.poi,
    radius: (spot.step && spot.step.radius) || ARRIVE, subject: sh.subject || spot.poi, name: sh.name || spot.title, at: sh.at || null, prop: sh.prop || null, r: sh.r || 0, dist: sh.d || 0, tall: !!sh.tall, time: sh.time || null, plane: !!sh.plane,
    h: sh.h || 0, reward: spot.reward || 300, objective: 'סע לצלם: ' + spot.title,
  };
}

// הנושא: הבניין הקרוב ל-POI (או הגבוה, לאנטנה) — או ה-POI עצמו עם גובה מהנתונים
// (r5-careers) export — גם לסיורים: careers/tours.js
export function subjectOf(E, s) {
  const p = s.at ? { x: s.at[0], z: s.at[1] } : E.api('world').poi(s.subject); // at — מה שבאמת מצלמים (הסירות, ההיכל), לא נקודת הכניסה
  if (!p) return null;
  const y0 = groundY(E, p.x, p.z);
  if (s.h) return { x: p.x, z: p.z, y0, h: s.h, r: s.r || 12, d: s.dist };
  let best = null;
  try { for (const b of E.api('city').collidersNear(p.x, p.z, 45) || []) {
    if ((b.h || 0) < 5) continue;
    // הבניין הקרוב ביותר למקום; tall — הגבוה ביותר (האנטנה)
    const ex = Math.max(b.minX - p.x, p.x - b.maxX, 0), ez = Math.max(b.minZ - p.z, p.z - b.maxZ, 0), sc = s.tall ? b.h : -Math.hypot(ex, ez) + b.h * 0.05;
    if (!best || sc > best.sc) best = { sc, x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2, h: b.h, r: Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2 };
  } } catch { best = null; }
  if (!best || best.h < 4) return { x: p.x, z: p.z, y0, h: 7, r: 10 };
  return { ...best, y0, d: s.dist };
}
const MOVING = { roll: 5, rotate: 6, climb: 6, takeoff: 6, landing: 4, flare: 4, approach: 3, rollout: 3, lineup: 2 };
function planeSubject(E, st, p) {
  let list = [];
  try { list = E.api('traffic').transit().planes || []; } catch { list = []; }
  let best = null, bs = 0;
  const any = st.planeWait > 70; // אין המראות עכשיו — גם מטוס שעומד טוב
  for (const q of list) {
    const d = D(q, p);
    if (d > 1300 || (q.y || 0) > 260) continue;
    const sc = (MOVING[q.phase] || (any ? 1 : 0)) * (1 - d / 2600);
    if (sc > bs) { bs = sc; best = q; }
  }
  return best ? { x: best.x, z: best.z, y0: best.y - 2, h: 10, r: 18, plane: true, moving: !!MOVING[best.phase] } : null;
}

// ---------- מה שעל המסך: מסגרת הנושא, ההבזק והתמונה ----------
let ui = null;
export function screen() { // גם צילומי הספארי (safari/camera.js)
  if (typeof document === 'undefined') return null;
  if (ui) return ui;
  const css = document.createElement('style');
  css.textContent = `.tc-ph{position:fixed;inset:0;z-index:28;pointer-events:none;direction:rtl;font-family:var(--tc-font,system-ui,sans-serif)}
.tc-ph-b{position:absolute;left:0;top:0;width:120px;height:120px;margin:-60px 0 0 -60px;--c:#ffd23f;background:linear-gradient(var(--c),var(--c)) 0 0/26px 3px,linear-gradient(var(--c),var(--c)) 0 0/3px 26px,linear-gradient(var(--c),var(--c)) 100% 0/26px 3px,linear-gradient(var(--c),var(--c)) 100% 0/3px 26px,linear-gradient(var(--c),var(--c)) 0 100%/26px 3px,linear-gradient(var(--c),var(--c)) 0 100%/3px 26px,linear-gradient(var(--c),var(--c)) 100% 100%/26px 3px,linear-gradient(var(--c),var(--c)) 100% 100%/3px 26px;background-repeat:no-repeat;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
.tc-ph-b.ok{--c:#4cd17b}.tc-ph-b span{position:absolute;top:100%;left:50%;transform:translateX(-50%);margin-top:6px;white-space:nowrap;color:#fff;font-size:13px;font-weight:700;text-shadow:0 1px 3px #000}
.tc-ph-w{position:absolute;inset:0;background:#fff;opacity:0}
.tc-ph-c{position:absolute;left:50%;top:50%;width:min(56vw,560px);transform:translate(-50%,-50%) rotate(-2.5deg);background:#fbfaf5;padding:12px 12px 10px;border-radius:4px;box-shadow:0 14px 44px rgba(0,0,0,.55);transition:opacity .25s;color:#23252b}
.tc-ph-c canvas{display:block;width:100%;background:#222}.tc-ph-c div{display:flex;justify-content:space-between;align-items:baseline;margin-top:8px;font-weight:700;font-size:16px}.tc-ph-c i{font-style:normal;color:#d99a00;letter-spacing:2px;direction:ltr}.tc-ph-c small{font-size:12px;opacity:.7}`;
  document.head.appendChild(css);
  const root = document.createElement('div');
  root.className = 'tc-ph';
  root.innerHTML = '<div class="tc-ph-b"><span></span></div><div class="tc-ph-w"></div><div class="tc-ph-c"><canvas width="640" height="360"></canvas><div><b></b><i></i></div><small>צילום: יוסף · קול טורבו 101.7</small></div>';
  document.body.appendChild(root);
  const q = (s) => root.querySelector(s);
  ui = { root, box: q('.tc-ph-b'), lab: q('.tc-ph-b span'), white: q('.tc-ph-w'), card: q('.tc-ph-c'), cv: q('canvas'), title: q('.tc-ph-c b'), stars: q('.tc-ph-c i'), by: q('.tc-ph-c small') }; ui.by0 = ui.by.textContent;
  return ui;
}
export function hideAll() { if (ui) { ui.box.style.display = 'none'; ui.card.style.display = 'none'; ui.white.style.opacity = 0; ui.root.style.display = 'none'; } }

const _v = new THREE.Vector3();
// איפה הנושא על המסך: {x,y — NDC, front}
export function project(E, sb) {
  const cam = E.api('render').camera();
  if (!cam) return null;
  cam.updateMatrixWorld();
  _v.set(sb.x, sb.y0 + sb.h * 0.5, sb.z).applyMatrix4(cam.matrixWorldInverse);
  const front = _v.z < 0;
  _v.applyMatrix4(cam.projectionMatrix);
  return { x: _v.x, y: _v.y, front };
}
// בניין אחר מסתיר? קרן מהעיניים אל הנושא
export function hidden(E, p, sb) {
  const C = E.api('city'), W = E.api('world');
  if (!C || !C.raycast) return false;
  const y = (p.y || 0) + 1.7, ty = sb.y0 + sb.h * 0.7, d = Math.hypot(sb.x - p.x, sb.z - p.z);
  // הקרקע (גבעה) מסתירה?
  for (let i = 1; i < 24; i++) { const k = (i / 24) ** 2; const g = W.heightAt(p.x + (sb.x - p.x) * k, p.z + (sb.z - p.z) * k); if (Number.isFinite(g) && g > y + (ty - y) * k - 0.4) return true; }
  const len = d - sb.r - 6;
  if (len < 4) return false;
  // שתי קרניים: אל ראש הנושא, ואחת נמוכה יותר (גג רעפים גבוה מקופסת ההתנגשות של הבית)
  for (const [y1, y2] of [[y, ty], [y - 1.4, sb.y0 + sb.h * 0.25]]) {
    const L = Math.hypot(d, y2 - y1);
    try { const hit = C.raycast({ x: p.x, y: y1, z: p.z }, { x: (sb.x - p.x) / L, y: (y2 - y1) / L, z: (sb.z - p.z) / L }, len); if (hit && hit.distance < len) return true; } catch { return false; }
  }
  return false;
}

export function viewSpot(E, sb) {
  const net = E.env().net, C = E.api('world');
  if (!net || !net.count) return null;
  const want = sb.d || clamp(Math.max(sb.h, sb.r) * 2.1, 26, 120), me = E.pos();
  let best = null;
  for (const k of [1, 1.35, 0.8]) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const q = net.nearest(sb.x + Math.cos(a) * want * k, sb.z + Math.sin(a) * want * k, { maxDist: 35, filter: (e) => !e.bridge && e.cls !== 'highway' });
    if (!q || E.isWater(q.x, q.z)) continue;
    const d = D(q, sb);
    if (d < want * 0.65 || d > want * 1.7) continue;
    const y = C.heightAt(q.x, q.z) || 0;
    if (hidden(E, { x: q.x, y, z: q.z }, sb)) continue;
    const sc = Math.abs(d - want) + D(q, me) * 0.03;
    if (!best || sc < best.sc) best = { x: q.x, z: q.z, heading: q.heading, sc };
  }
  return best;
}

const H = {
  enter(M, s, st, E) {
    st.phase = 'go';
    st.tg = E.place(s.poi, 'road');
    st.r = s.radius;
    // מאיפה מצלמים: נקודה על הכביש במרחק שבו רואים את הנושא כולו, ושום דבר לא מסתיר (לא מתחתיו)
    if (!s.plane) { st.sb = subjectOf(E, s); if (st.propAt && st.sb) { st.sb.x = st.propAt.x; st.sb.z = st.propAt.z; } const v = st.sb ? viewSpot(E, st.sb) : null; if (v) { st.tg = v; st.r = 14; } }
    st.planeWait = 0;
    // מה שמרדכי ביקש לראות בתמונה (הכבאית) — עומד שם
    if (s.prop) { const q = roadSpot(E, s.subject), sh = q && E.shoulder(q, 1.5); if (sh) E.spawnNpc(M, s.prop, sh, { driver: 'none' }); if (sh) st.propAt = sh; }
    st.fx = addFx({ frame: (dt) => H.frame(M, s, st, E, dt) });
  },
  subject(s, st, E, p) {
    if (s.plane) return planeSubject(E, st, p);
    return st.sb || (st.sb = subjectOf(E, s));
  },
  tick(M, s, st, E, dt) {
    const p = E.pos();
    if (st.phase === 'go') {
      if (!st.tg) return 'done';
      if (D(p, st.tg) <= st.r && p.kmh < 12) { st.phase = s.time && !E.isPhase(s.time) ? 'wait' : 'aim'; if (st.phase === 'aim') st.req = { foot: true }; E.stepChanged(M); }
      return null;
    }
    if (st.phase === 'wait') return null;
    if (st.phase === 'aim') {
      if (D(p, st.tg) > s.radius + 90) { st.phase = 'go'; st.req = undefined; E.stepChanged(M); return null; }
      const sb = H.subject(s, st, E, p);
      if (s.plane && !(sb && sb.moving)) st.planeWait += dt;
      let state = sb ? 'turn' : 'none';
      LAST = sb ? { x: sb.x, z: sb.z, h: sb.h, state: st.state } : { state: 'none' };
      if (sb) {
        const q = project(E, sb);
        st.q = q;
        if (q && q.front && Math.abs(q.x) < 0.5 && q.y > -0.9) state = (st.hidT = (st.hidT || 0) - dt) > 0 ? st.hid : (st.hidT = 0.3, st.hid = hidden(E, p, sb) ? 'hidden' : 'ok');
      }
      if (state !== st.state) { st.state = state; E.stepChanged(M); }
      // צילם במצלמה של הטלפון (ui/camera.js) ולא ב-F: אם הנושא בתמונה ושום דבר לא מסתיר, זו התמונה של מרדכי, והציון שלה קובע
      const C = sb && E.api('ui').camera && E.api('ui').camera(), shot = C && C.taken && C.taken(st);
      if (shot) { const r = judge(shot, { x: sb.x, y: sb.y0, z: sb.z, h: sb.h, w: sb.r * 2, k: 0.6 }, { big: true, hidden: () => hidden(E, p, sb) }); if (r && r.g) { H.pay(M, s, st, E, r.g); st.phase = 'shot'; st.t = SHOW - 1.4; st.taken = st.viaPhone = true; E.stepChanged(M); } else E.flash(r && r.why === 'hidden' ? 'משהו מסתיר את ' + s.name : 'למרדכי צריך את ' + s.name + ' בתמונה', 1800, 'warn'); }
      return null;
    }
    // הצילום
    st.t += dt;
    if (st.t >= SHOW) return 'done';
    return null;
  },
  interact(M, s, st, E) {
    if (st.phase === 'wait') { E.setTimeOfDay(s.time); st.phase = 'aim'; st.req = { foot: true }; E.stepChanged(M); return true; }
    if (st.phase !== 'aim') return false;
    if (st.state !== 'ok') { E.flash(st.state === 'hidden' ? 'משהו מסתיר — זוז כמה צעדים' : st.state === 'none' ? 'אין עוד מטוס בפריים — רגע' : 'סובב את המבט אל הסימון הצהוב', 1400, 'warn'); return true; }
    const p = E.pos(), sb = H.subject(s, st, E, p);
    const off = st.q ? Math.abs(st.q.x) : 0.5;
    H.pay(M, s, st, E, off < 0.16 ? 3 : off < 0.34 ? 2 : 1);
    st.phase = 'shot'; st.t = 0; st.taken = false;
    st.eye = { x: p.x, y: (p.y || 0) + 1.65, z: p.z };
    H.cut(E, st, sb);
    E.api('player').setControlEnabled(false);
    st.locked = true;
    E.stepChanged(M);
    return true;
  },
  /** הציון קובע את השכר (עד 25% יותר), ומודיעים שיש תמונה */
  pay(M, s, st, E, stars) {
    st.stars = stars; M.def.reward = { ...(M.def.reward || {}), money: Math.round((s.reward * (1 + 0.125 * (stars - 1))) / 10) * 10 };
    E.emit('photo:taken', { id: s.photo, stars });
  },
  cut(E, st, sb) {
    if (!sb) return;
    st.cutSb = sb;
    const e = st.eye, d = Math.max(4, Math.hypot(sb.x - e.x, sb.z - e.z)), k = 0.7 / d;
    const fov = clamp((2 * Math.atan((sb.h * 0.5) / d) * 180 / Math.PI) * 2.4, 34, 68);
    E.api('player').cameraCut({ x: e.x + (sb.x - e.x) * k, y: e.y, z: e.z + (sb.z - e.z) * k, lx: sb.x, ly: sb.y0 + sb.h * 0.5, lz: sb.z, fov, duration: SHOW, then: 'back' });
  },
  // בכל פריים (לפני הציור): המסגרת על הנושא; אחרי הציור של אותו פריים (מיקרו־משימה) — העתקת התמונה לכרטיס
  frame(M, s, st, E, dt) {
    const U = screen();
    if (!U) return;
    const p = E.pos();
    const aim = st.phase === 'aim' && p.mode === 'foot';
    U.root.style.display = aim || st.phase === 'shot' ? '' : 'none';
    if (aim) {
      const sb = H.subject(s, st, E, p), q = sb && project(E, sb);
      U.card.style.display = 'none'; U.white.style.opacity = 0;
      U.box.style.display = q ? '' : 'none';
      if (q) {
        // מאחורי הגב — הסימון נצמד לשולי המסך, בצד שאליו צריך להסתובב
        const x = q.front ? clamp(q.x, -0.9, 0.9) : q.x > 0 ? -0.9 : 0.9, y = q.front ? clamp(q.y, -0.6, 0.6) : 0;
        U.box.style.transform = `translate(${((x + 1) * 50).toFixed(2)}vw,${((1 - y) * 50).toFixed(2)}vh)`;
        U.box.className = 'tc-ph-b' + (st.state === 'ok' ? ' ok' : '');
        if (U.lab.textContent !== s.name) U.lab.textContent = s.name;
      }
      return;
    }
    if (st.phase !== 'shot') return;
    U.box.style.display = 'none';
    U.white.style.opacity = String(st.t < SNAP + 0.05 ? 0 : clamp(1 - (st.t - SNAP - 0.05) / 0.45, 0, 1));
    if (!st.taken && st.t > SNAP) {
      E.play('click');
      st.taken = true;
      const cv = E.api('render').canvas();
      Promise.resolve().then(() => {
        try {
          const g = U.cv.getContext('2d'), W = cv.width, HH = cv.height, w = Math.min(W, HH * 16 / 9), h = w * 9 / 16;
          g.drawImage(cv, (W - w) / 2, (HH - h) / 2, w, h, 0, 0, U.cv.width, U.cv.height);
          const Al = E.api('goals').album && E.api('goals').album(); if (Al && Al.fromJob) Al.fromJob(U.cv, s.photo, st.stars); // גם הצילום הזה בגלריה ובאלבום המקומות
        } catch { /* בלי תמונה */ }
      });
      U.title.textContent = s.title;
      U.stars.textContent = '★'.repeat(st.stars) + '☆'.repeat(3 - st.stars);
    }
    U.card.style.display = st.taken && !st.viaPhone && st.t > SNAP + 0.3 ? '' : 'none';
    void dt;
  },
  target(M, s, st) { return st.phase === 'go' && st.tg ? { ...st.tg, radius: st.r } : null; },
  objective(M, s, st, E) {
    if (st.phase === 'go') { const p = E && st.tg && E.pos(); return p && Math.hypot(p.x - st.tg.x, p.z - st.tg.z) < 45 ? 'עצור על הסימון הצהוב כדי לצלם' : s.objective; }
    if (st.phase === 'wait') return `F — חכה ${{ evening: 'לשקיעה', night: 'ללילה', morning: 'לבוקר' }[s.time] || ''} · מרדכי ביקש ${TIME_HE[s.time] || ''}`;
    if (st.phase === 'shot') return 'צילמת: ' + s.title;
    if (st.state === 'ok') return 'F — צלם: ' + s.name;
    if (st.state === 'hidden') return 'משהו מסתיר את ' + s.name + ' — זוז כמה צעדים';
    if (st.state === 'none') return 'חכה — מטוס עומד להמריא. המצלמה מוכנה';
    return 'סובב את המבט אל הסימון הצהוב: ' + s.name;
  },
  exit(M, s, st, E) {
    if (st.fx) { removeFx(st.fx); st.fx = null; }
    hideAll();
    if (st.locked) { st.locked = false; E.api('player').setControlEnabled(true); E.api('player').cameraCut(null); }
  },
};
// ?test — איפה הנושא (שחקן הבדיקה "רואה" את הסימון ומסתובב אליו): tests/missions/human/jobs.mjs
let LAST = null;
if (typeof window !== 'undefined' && typeof location !== 'undefined' && /[?&]test\b/.test(location.search)) window.__TC3D_PHOTO = () => LAST;
export const PHOTO_HANDLERS = { photo_shoot: H };
