// ערכת הבימוי של פרקים 3–4 (מכונה 66): מצלמה בתנועה, רצף של רגעים (מצלמה + פעולה + שורות), דמות שהולכת במסלול,
// מד על המסך, ועזרים למיני־משחקים. (סצנות, דיבור בנסיעה ומעברים — הכלים של מכונה 68, docs/v2/story_tools.md) כל סוג שלב חדש של הפרקים נבנה על זה (ch3_*.js, ch4_*.js).
// כללים: הכול דטרמיניסטי בזמן משחק (dt, בלי Math.random ובלי setTimeout); כל מה שנוצר נמחק ב-stop/exit; השליטה והמצלמה תמיד חוזרות.
import * as THREE from 'three';
import { ACTIONS } from '../../../core/input.js';
import { REAL } from './real.js';

export const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const fwdX = (h) => Math.sin(h), fwdZ = (h) => -Math.cos(h);
export const rightX = (h) => Math.cos(h), rightZ = (h) => Math.sin(h);
export const headingOf = (dx, dz) => Math.atan2(dx, -dz);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const KEY = (a = 'action') => ((ACTIONS[a] && ACTIONS[a][0]) || 'KeyF').replace(/^Key/, '');
// מקשים בזמן מיני־משחק (קריאה בלבד): 'up' | 'down' | 'left' | 'right' | 'handbrake' | 'boost' | 'action'
export const keyDown = (E, a) => { const I = typeof E.input === 'function' ? E.input() : E.input; return !!(I && I.down && I.down(a)); };
const player = (E) => E.api('player');

// ---------- שליטה ----------
// נעילה בכוונה: נרשמת לשלב הפעיל, כדי שהשומר של השחקן (rescue.js) לא ישחרר אותה באמצע סצנה
const mark = (E, on = true) => { if (E.lockMark) E.lockMark(on); };
let held = false;
export function lockPlayer(E, on) { held = !!on; mark(E, on); const P = player(E); if (P && P.setControlEnabled) P.setControlEnabled(!on); }
export function faceTo(E, x, z) { const p = E.pos(); if (p.vid) return; try { player(E).teleport(p.x, p.z, headingOf(x - p.x, z - p.z)); } catch { /* */ } }

// ---------- מצלמה בתנועה ----------
// shot: { x,y,z, lx,ly,lz, fov } · go(from, to, sec, {ease:false}) · hold(shot) · track(fn(t) → shot, sec) · tick(dt) · end()
// הקיר לא נכנס בין המצלמה למטרה: clearShot מקרב אותה (קרן אחת כשהשוט מתחיל).
export function clearShot(E, s) {
  try {
    const C = E.api('city');
    const dx = s.x - s.lx, dy = s.y - s.ly, dz = s.z - s.lz, L = Math.hypot(dx, dy, dz);
    if (L < 0.6 || !C || !C.raycast) return s;
    const r = C.raycast({ x: s.lx, y: s.ly, z: s.lz }, { x: dx / L, y: dy / L, z: dz / L }, L);
    if (!r || !r.point) return s;
    const t = Math.hypot(r.point.x - s.lx, r.point.y - s.ly, r.point.z - s.lz);
    if (t >= L - 0.05) return s;
    const k = Math.max(0.5, t - 0.25) / L;
    return { ...s, x: s.lx + dx * k, y: s.ly + dy * k, z: s.lz + dz * k };
  } catch { return s; }
}
// בזמן שהמצלמה שלנו פעילה — "מצב סצנה": פסים, בלי מד מהירות, מפה, ארנק וכרטיס המשימה (הכתוביות, המטרה והמדים נשארים).
// createCam(E, { hud: true }) — בלי מצב סצנה (מיני־משחק שצריך מסך מלא, קפיצה).
let cineN = 0, callE = null, cineSaid = false;
export function cine(on) {
  if (typeof document === 'undefined') return;
  const u = document.querySelector('.tcui');
  if (!u) return;
  if (!document.getElementById('tc-m34-cine')) {
    const st = document.createElement('style');
    st.id = 'tc-m34-cine';
    st.textContent = ".tcui.m34cine .helpl{opacity:0!important;pointer-events:none}.tcui.m34cine[data-hud='cine'] .lbox{height:5vh}.tcui.m34cine[data-hud='cine'] .subs{bottom:8vh}.tcui.m34cine .hud .objective{top:calc(5vh + 12px)}.tcui.m34cine.m34act[data-hud='cine'] .hud .objective{opacity:1}";
    document.head.appendChild(st);
    u.addEventListener('tc-scene-off', () => { cineN = 0; cineSaid = false; prompt(false); u.classList.remove('m34cine'); });
  }
  cineN = Math.max(0, cineN + (on ? 1 : -1));
  const want = cineN > 0;
  if (!want) prompt(false);
  u.classList.toggle('m34cine', want);
  if (want) { if (!u.dataset.hud) u.dataset.hud = 'cine'; } else if (u.dataset.hud === 'cine') u.dataset.hud = '';
  // שיחת טלפון באמצע סצנה — כתובית בלבד: בלי זה הטלפון הגדול כיסה שליש מהתמונה (m12 המפולת, עמודי המזח)
  if (callE && want !== cineSaid) { cineSaid = want; try { const U = callE.ctx.api('ui'); if (U && U.scene) U.scene(want); } catch { /* */ } }
}
// באמצע סצנה כל הממשק מוסתר (ui.css, hud=cine). כשמחכים ללחיצה של השחקן — ההוראה "F — …" חייבת להיראות (m19 המנוע, m20 הקפיצה, הוו והכננת:
// קודם לא היה כתוב שום דבר, ומי שלא ניחש F נשאר תקוע)
let actOn = false;
export function prompt(on) {
  if (actOn === !!on || typeof document === 'undefined') return;
  const u = document.querySelector('.tcui'); if (!u) return;
  actOn = !!on; u.classList.toggle('m34act', actOn);
}
// מיני־משחק במסך מלא: כרטיס פירוט המשימה (שנסגר לבד רק בנסיעה) לא מסתיר אותו. J מחזיר אותו
function hideBrief(E) { try { const u = E.ctx.api('ui'); if (u && u.closeBrief) u.closeBrief(); } catch { /* */ } }
export function createCam(E, o = {}) {
  callE = E;
  let a = null, b = null, fn = null, t = 0, T = 0, on = false, ease = true, beat = 0;
  const K = ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov'];
  const put = (s) => { if (!on) { on = true; mark(E); if (!o.hud) cine(true); else hideBrief(E); } player(E).cameraCut({ x: s.x, y: s.y, z: s.z, lx: s.lx, ly: s.ly, lz: s.lz, fov: s.fov || 50, duration: 1e6, then: 'hold' }); };
  const cur = () => {
    if (fn) return fn(T > 0 ? clamp(t / T) : t, t);
    if (!b) return a;
    const k = ease ? smooth(t / T) : clamp(t / T), r = {};
    for (const q of K) r[q] = lerp(a[q] ?? 50, b[q] ?? a[q] ?? 50, k);
    return r;
  };
  return {
    hold(s) { a = clearShot(E, s); b = null; fn = null; t = 0; put(a); },
    go(from, to, sec, g = {}) { a = from ? clearShot(E, from) : cur() || clearShot(E, to); b = clearShot(E, to); fn = null; t = 0; T = Math.max(0.05, sec); ease = g.ease !== false; put(cur()); },
    track(f, sec = 0) { fn = f; a = b = null; t = 0; T = sec; const s = cur(); if (s) put(s); },
    tick(dt) { if (!on) return; t += dt; if ((beat += dt) > 5) { beat = 0; mark(E); } if (fn || b) { const s = cur(); if (s) put(s); } },
    on: () => on,
    // רגע שבו השחקן בוחר או לוחץ: ההוראה, המקשים וההודעות חוזרים למסך, והמצלמה נשארת (hud(false) — חזרה לסצנה)
    hud(v) { v = !!v; if (!!o.hud === v) return; o.hud = v; if (on) { cine(!v); if (v) hideBrief(E); } },
    end() { if (!on) return; on = false; if (!o.hud) cine(false); mark(E, held); a = b = fn = null; try { player(E).cameraCut(null); } catch { /* */ } },
  };
}
// שוט "מהצד" על נקודה: רואים את יוסף ואת מה שהוא עושה. side — 1 ימין, ‎-1 שמאל
export function sideShot(f, from, o = {}) {
  const dx = from.x - f.x, dz = from.z - f.z, L = Math.hypot(dx, dz) || 1, d = o.dist || 1.9, s = o.side || 1;
  return { x: f.x + (dx / L) * d * 0.6 - (dz / L) * d * s, y: f.y + (o.up ?? 0.6), z: f.z + (dz / L) * d * 0.6 + (dx / L) * d * s, lx: f.x, ly: f.y, lz: f.z, fov: o.fov || 44 };
}

// הוראת "היכנס ל…" כשעוד יושבים ברכב ליד הדלת: ברכב לא נכנסים, אז קודם אומרים לצאת
export const walkIn = (E, text) => (E.pos().vid ? 'צא מהרכב (E) · ' : '') + text;

// ---------- רצף רגעים ----------
// beats: [{ start(), cam(cam), lines:[…], kind, min: שניות לפחות, tick(dt, t), until: () => bool, max, end() }]
// רגע נגמר כשהשורות שלו נגמרו, עבר min, ו-until (אם יש) מתקיים (או max). F מדלג על שורה (המנוע).
export function createSeq(E, M, beats, o = {}) {
  const cam = o.cam || createCam(E);
  let i = -1, t = 0, talked = true, ended = false;
  const next = () => {
    if (i >= 0 && beats[i].end) beats[i].end();
    i++; t = 0;
    const b = beats[i];
    if (!b) { ended = true; if (!o.keepCam) cam.end(); return; }
    if (b.start) b.start();
    if (b.cam) b.cam(cam);
    talked = !(b.lines && b.lines.length);
    if (!talked) { const me = i; E.say(M, { kind: b.kind || 'scene', lines: b.lines }, () => { if (me === i) talked = true; }); }
  };
  return {
    cam,
    index: () => i,
    name: () => (beats[i] && beats[i].name) || '',
    tick(dt) {
      if (ended) return true;
      if (i < 0) next();
      cam.tick(dt);
      const b = beats[i];
      if (!b) return true;
      t += dt;
      if (b.tick) b.tick(dt, t);
      const fin = talked && t >= (b.min ?? 0.2) && (!b.until || b.until(t) || (b.max && t > b.max));
      if (fin) next();
      return ended;
    },
    stop() { if (!ended) { ended = true; if (i >= 0 && beats[i] && beats[i].end) beats[i].end(); } cam.end(); },
  };
}
// שורות של שלב לפי מזהה: linesOf(s, 'm11.04', 'm11.05')
export function linesOf(s, ...ids) { const all = [...(s.lines || []), ...(s.more || [])]; return ids.map((id) => all.find((l) => l.id === id)).filter(Boolean); }

// ---------- דמות שהולכת במסלול (בלי מגבלת 60 מ' של walkTo) ----------
// walker = npcPath(E, id, [{x,z}|…], {speed, onDone}) → {pos(), done(), stop(), speed(v)} — רץ מ-3.2 מ'/ש
export function npcPath(E, id, pts, o = {}) {
  const N = REAL.npcOf(E);
  const g = N && N.get(id);
  if (!g) return null;
  const P = [{ x: g.x, z: g.z }, ...pts];
  let i = 1, x = P[0].x, z = P[0].z, h = g.heading || 0, v = o.speed || 1.3, end = P.length < 2, last = null;
  N.follow(id, () => {
    const now = E.time ? E.time() : 0, dt = last == null ? 1 / 60 : clamp(now - last, 0, 0.1) || 1 / 60;
    last = now;
    let step = v * dt;
    while (!end && step > 0) {
      const q = P[i], d = Math.hypot(q.x - x, q.z - z);
      if (d <= step) { x = q.x; z = q.z; step -= d; if (++i >= P.length) { end = true; if (o.onDone) o.onDone(); } } else { h = headingOf(q.x - x, q.z - z); x += ((q.x - x) / d) * step; z += ((q.z - z) / d) * step; step = 0; }
    }
    return { x, z, heading: end && o.face != null ? o.face : h, state: end || v < 0.05 ? 'stand' : 'walk', speed: v };
  });
  return { pos: () => ({ x, z, heading: h }), done: () => end, speed(s) { v = s; }, stop() { const n = REAL.npcOf(E); if (n && n.get(id)) n.follow(id, null); } };
}

// ---------- מד על המסך (חשד, אוויר, מרחק) — אחד לכל שם ----------
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';
const METERS = new Map();
export function showMeter(name, info) {
  if (typeof document === 'undefined') return;
  let el = METERS.get(name);
  if (!info) { if (el) { el.root.remove(); METERS.delete(name); } return; }
  if (!el) {
    if (!document.getElementById('tc-m34-style')) {
      const s = document.createElement('style');
      s.id = 'tc-m34-style';
      s.textContent = `.tc-m34{position:fixed;left:50%;top:96px;transform:translateX(-50%);z-index:30;direction:rtl;font-family:${FONT};color:#f3f1ea;background:rgba(14,18,24,.72);border:1px solid rgba(255,255,255,.13);border-radius:12px;padding:7px 14px 9px;min-width:210px;text-align:center;pointer-events:none}
.tc-m34 b{font-size:13px;font-weight:700}.tc-m34 small{display:block;font-size:11px;opacity:.8;margin-top:4px}.tc-m34 i{display:block;height:8px;border-radius:4px;background:rgba(255,255,255,.16);margin-top:5px;overflow:hidden}.tc-m34 u{display:block;height:100%;border-radius:4px}`;
      document.head.appendChild(s);
    }
    const root = document.createElement('div');
    root.className = 'tc-m34';
    root.innerHTML = '<b></b><i><u></u></i><small></small>';
    if (info.top) root.style.top = info.top; // מתחת לשורת המקשים
    document.body.appendChild(root);
    el = { root, b: root.querySelector('b'), u: root.querySelector('u'), s: root.querySelector('small'), key: '' };
    METERS.set(name, el);
  }
  const k = Math.round(clamp(info.k) * 100), key = info.label + '|' + k + '|' + (info.hint || '') + '|' + (info.color || '');
  // רמז בן שתי שורות מתחת למטרה — הפס יורד מתחתיו ולא מכסה אותו (נבדק פעם בחצי שנייה)
  const now = performance.now();
  if (!(now - el.at < 500)) { el.at = now; const o = document.querySelector('.tcui .objective'), r = o && o.getBoundingClientRect(), top = Math.round(Math.max(96, r && r.height ? r.bottom + 8 : 0)); if (top !== el.top) { el.top = top; el.root.style.top = top + 'px'; } }
  if (key === el.key) return; // בלי נגיעה ב-DOM כשלא השתנה כלום
  el.key = key;
  el.b.textContent = info.label;
  el.u.style.width = k + '%';
  el.u.style.background = info.color || (k > 70 ? '#e5533d' : k > 40 ? '#f2b33a' : '#4cd17b');
  el.s.textContent = info.hint || '';
  el.s.style.display = info.hint ? '' : 'none';
}
export function clearMeters() { for (const n of [...METERS.keys()]) showMeter(n, null); }

// ---------- עולם: קבוצה אחת לחפצי השלב, נמחקת כולה ----------
export function stage(E, name) {
  const root = new THREE.Group();
  root.name = 'ch34-' + name;
  const R = E.api('render');
  if (R && R.add) R.add(root);
  const cols = [];
  return {
    root,
    add(o, x, y, z, h = 0) { root.add(o); o.position.set(x, Number.isFinite(y) ? y : REAL.groundY(E, x, z), z); o.rotation.y = -h; return o; },
    // קופסת התנגשות (לשחקן ולרכבים), אם העיר תומכת
    solid(b) { const C = E.api('city'), q = C && C.addSolid ? C.addSolid(b) : null; if (q) cols.push(q); return q; },
    dispose() {
      const C = E.api('city');
      for (const c of cols.splice(0)) if (C && C.removeSolid) C.removeSolid(c);
      root.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); const own = o.userData && o.userData.own; if (own) for (const q of own) q.dispose && q.dispose(); });
      if (R && R.remove) R.remove(root);
      root.removeFromParent();
    },
  };
}
// השיחות בדרך (data/story/road.json, ch1_road.js → st.road) אחרי קפיצה ב-G: מי שדילג לא מקבל את כל מה שדילג עליו,
// רק את הקטע האחרון שלפני המקום החדש. travel שהצליח קובע st.hopped = 3 (כמה צעדים, עד שהמקום מתעדכן), וה-tick קורא לזה
export function hopRoad(E, st, tg) {
  if (!st.hopped || --st.hopped) return;
  const R = st.road; if (!R || !R.beats || !(R.d0 > 0)) return;
  const k = 1 - (D(E.pos(), tg) * 1.15) / R.d0, past = R.beats.filter((x) => !x.done && x.b.at != null && x.b.at < k);
  for (const x of past.slice(0, -1)) x.done = true;
  if (R.fork) R.fork.done = true;
  if (R.live) R.live.t = 1e9; // האירוע נשאר מאחור
}
// צליל קצר מהקיימים (audio.play) — בלי שגיאה כשאין
export function sfx(E, id, volume = 0.7) { try { E.api('audio').play(id, { volume }); } catch { /* */ } }
export { REAL };
