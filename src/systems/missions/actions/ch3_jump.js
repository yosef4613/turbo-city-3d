// פרק 3, משימה 14 — קפיצה בגבעות (docs/v2/ch34_script.md):
//   HOOKS m14.s2 — מסביב לשלב stunt הקיים (הוא ששופט): מבט פתיחה על הרמפה, מד מהירות עם פס ירוק, בלימה לפני הסלעים כשאין מספיק
//                  מהירות, והקפיצה עצמה: מצלמה ליד הגלגל → הילוך איטי (core.setSimRate) מהצד אל מתחת לרכב → נחיתה, רעידה ואבק
//   ch3_scope   — מכשיר המדידה בראש הגבעה: מסתכלים בקנה, מסובבים עד שהמגדלור הכבוי בעיגול, ואז נפתח תא ובו הלוח החרוט
// המצלמה של הקפיצה מחושבת בכל פריים מהמיקום המצויר (המאונטרפל) של הרכב — חלקה גם כשהסימולציה איטית.
import { D, clamp, lerp, smooth, fwdX, fwdZ, rightX, rightZ, KEY, keyDown, lockPlayer, createCam, createSeq, linesOf, stage, cine, sfx, REAL } from './ch34_kit.js';
import { addFx, removeFx } from '../jobs/fx.js';
import { makeProp } from './props.js';
import { SPEC } from '../../city/rockslide.js';
import { SURVEY, SCOPE_H, places, createDust, createDrip } from './ch3_places.js';

const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';
const gy = (E, x, z) => REAL.groundY(E, x, z);
// ציר הרמפה: S — תחילתה, L — הקצה, A — כיוון הקפיצה, N — ימינה ממנו
const R = SPEC.ramp, A = { x: Math.cos(R.dir), z: Math.sin(R.dir) }, S = { x: R.x, z: R.z }, L = { x: R.x + A.x * R.len, z: R.z + A.z * R.len }, N = { x: -A.z, z: A.x };
const ROCK_END = 14.5; // מהקצה: כאן נגמרים הסלעים
const along = (p, o) => (p.x - o.x) * A.x + (p.z - o.z) * A.z;
const across = (p, o) => (p.x - o.x) * N.x + (p.z - o.z) * N.z;
const rate = (E, k, sec) => { try { const C = E.api('core'); if (C && C.setSimRate) C.setSimRate(k, sec); } catch { /* */ } };

// ---------- מד המהירות: פס, אזור ירוק, מחט, והמספר שהמשחק באמת דורש ----------
let gEl = null, gKey = '';
function styles() {
  if (document.getElementById('tc-ch3-style')) return;
  const s = document.createElement('style'); s.id = 'tc-ch3-style';
  s.textContent = `.tc-ch3g{position:fixed;left:50%;bottom:15%;transform:translateX(-50%);z-index:30;width:min(440px,60vw);direction:rtl;font-family:${FONT};color:#f6f3ea;background:rgba(14,18,24,.78);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:9px 16px 11px;pointer-events:none;text-align:center}
.tc-ch3g b{font-size:17px;font-weight:800}.tc-ch3g i{position:relative;direction:ltr;display:block;height:18px;border-radius:9px;margin-top:8px;overflow:hidden;background:#3a4048}.tc-ch3g u{position:absolute;top:0;bottom:0;right:0;background:linear-gradient(#5be38c,#2fae5e)}.tc-ch3g s{position:absolute;top:-2px;bottom:-2px;width:6px;margin-left:-3px;border-radius:3px;background:#fff;box-shadow:0 0 0 2px rgba(0,0,0,.55)}.tc-ch3g.ok{border-color:#4cd17b;background:rgba(12,48,28,.85)}
.tc-ch3s{position:fixed;inset:0;z-index:0;background:#050608;pointer-events:none;opacity:0;overflow:hidden}.tc-ch3s .o{position:absolute;left:50%;top:50%;border-radius:50%;overflow:hidden;transform:translate(-50%,-50%);background:#9fb9c8}.tc-ch3s canvas{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}.tc-ch3s .v{position:absolute;inset:0;border-radius:50%;box-shadow:inset 0 0 6vmin 1.6vmin rgba(4,6,8,.85),inset 0 0 0 4px #0b0d10;background:radial-gradient(circle,rgba(255,240,200,.05) 40%,rgba(30,40,30,.25) 100%)}.tc-ch3s svg{position:absolute;inset:0;width:100%;height:100%}.tc-ch3s p{position:absolute;left:0;right:0;bottom:9%;margin:0;text-align:center;direction:rtl;font:700 15px ${FONT};color:#e9d7a4;text-shadow:0 1px 3px #000}`;
  document.head.appendChild(s);
}
function gauge(kmh, need) {
  if (typeof document === 'undefined') return;
  if (kmh == null) { if (gEl) { gEl.remove(); gEl = null; gKey = ''; } return; }
  if (!gEl) { styles(); gEl = document.createElement('div'); gEl.className = 'tc-ch3g'; gEl.innerHTML = '<b></b><i><u></u><s></s></i>'; document.body.appendChild(gEl); }
  const max = need * 1.4, v = Math.round(kmh), key = v + '|' + need;
  if (key === gKey) return;
  gKey = key;
  gEl.classList.toggle('ok', v >= need);
  gEl.querySelector('b').textContent = v >= need ? `${v} קמ"ש — עכשיו!` : `${v} מתוך ${need} קמ"ש`;
  gEl.querySelector('u').style.left = (need / max) * 100 + '%';
  gEl.querySelector('s').style.left = clamp(v / max, 0.01, 0.99) * 100 + '%';
}
// המהירות הנדרשת לכל רכב: ~88% ממה שהוא באמת מגיע אליו בקצה הרמפה מנקודת התנופה, בגז מלא ובניטרו. נמדד בפיזיקה: סדאן 98,
// מיניוואן 87, טנדר 86, גרר 64 → יחס ההספק למשקל בחזקת 0.36. לא פחות מ-55 (מתחת לזה נוחתים על הסלעים) ולא יותר מ-110.
export function wantSpeed(E) {
  const vid = E.pos().vid, V = E.api('vehicles'), v = vid && V.get(vid), sp = v && V.spec ? V.spec(v.type) : null;
  if (!sp || !sp.power || !sp.mass) return 75;
  return clamp(Math.round((0.88 * 98 * Math.pow((sp.power * 10) / sp.mass, 0.36)) / 5) * 5, 55, 110);
}
const LOW = 50;
// השופט (steps.js, stunt.need) מחשב max(lowNeed, jumpNeed(minSpeed) − st.relax). st.relax הוא הכיול היחיד שלו, ולכן קובעים אותו כך
// שהתוצאה תהיה בדיוק המספר שעל המסך. ההקלות שהוא נותן אחרי ניסיון איטי נספרות ב-J.ease.
function calibrate(E, s, st) {
  const J = st.J, vid = E.pos().vid, V = E.api('vehicles'), v = vid && V.get(vid), sp = v && V.spec ? V.spec(v.type) : null;
  if (J.rx !== undefined && st.relax !== J.rx) J.ease = Math.min(20, J.ease + 5);
  st.lowNeed = LOW; // פחות מזה נוחתים על הסלעים: השופט לא מבטיח הקלה נוספת
  J.need = Math.max(LOW, wantSpeed(E) - J.ease);
  s.minSpeed = J.need; // גם כרטיס ההוראות ושורת המקשים (ui/help) מראים את המספר הזה; חוזר למקור ב-exit
  let base = s.minSpeed;
  if (sp && sp.vmax > 0) base = Math.min(base, Math.max(40, Math.round((sp.vmax * 3.6 * 0.45) / 5) * 5));
  st.relax = J.rx = base - J.need;
  return J.need;
}

// ---------- הקפיצה ----------
// J.stage: '' → 'wheel' (המטרים האחרונים) → 'air' → 'land' (1.25 שנ') → ''
function startCine(E, J, vid) {
  J.stage = 'wheel'; J.vid = vid; J.t = 0; J.view = true; J.far = 0; J.fix = null; J.lt = 0;
  cine(true); // מצב סצנה: פסים, בלי מד, מפה וכרטיס
  J.dust = createDust(34);
  J.marks = E.api('render').scene().getObjectByName('missions-markers'); if (J.marks) J.marks.visible = false; // בלי עמוד האור בתמונה
  J.set = stage(E, 'jump'); J.set.root.add(J.dust.mesh);
  J.fx = addFx({ frame: (real) => frameCine(E, J, real) });
}
function endView(E, J) { if (J.view) { J.view = false; cine(false); try { E.api('player').cameraCut(null); } catch { /* */ } } }
function endCine(E, J) {
  if (!J || !J.stage) return;
  rate(E, 1);
  endView(E, J);
  removeFx(J.fx);
  if (J.marks) J.marks.visible = true;
  J.dust.dispose(); J.set.dispose();
  J.stage = '';
}
// הזמן הצפוי באוויר והמרחק, מהמהירות בקצה (קליעה)
function flight(v, h0) { const a = Math.atan2(R.rise, R.len), vy = v * Math.sin(a), T = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * 9.81 * h0))) / 9.81; return { T, X: v * Math.cos(a) * T }; }
function frameCine(E, J, real) {
  const V = E.api('vehicles'), o = V.object3d(J.vid), cam = E.api('render').camera();
  if (!o || !cam) return;
  J.dust.tick(real * (J.stage === 'air' ? 0.35 : 1), cam);
  if (!J.view) return;
  const c = o.position, u = along(c, L), len = J.len;
  let s;
  if (J.stage === 'wheel') {
    // נמוך, מאחורי הגלגל האחורי הימני, מסתכל קדימה אל הקצה
    const b = clamp((u + R.len + 15) / 25), bk = len * 0.5 + 0.7 - b * 0.5, sd = 1.55 + b * 0.25;
    s = { x: c.x - A.x * bk + N.x * sd, y: c.y + 0.42 + b * 0.1, z: c.z - A.z * bk + N.z * sd, lx: c.x + A.x * 7 + N.x * 0.4, ly: c.y + 1.0, lz: c.z + A.z * 7 + N.z * 0.4, fov: 72 };
  } else if (J.stage === 'air') {
    // מהצד ומאחור (העיר והמפרץ ממול), ואל מתחת לרכב כשהסלעים כבר מאחור
    const k = clamp(u / J.X), q = smooth(k), dn = Math.exp(-(((u - ROCK_END - 6) / 3.4) ** 2)); // מתחת לרכב — חצי שנייה, ומיד חזרה אל הצד
    const bk = lerp(7.2, 1.2, q) - dn * 1.6, sd = lerp(5.6, 4.6, q) - dn * 2.6;
    s = { x: c.x - A.x * bk + N.x * sd, y: c.y + lerp(0.7, 1.5, q) - dn * 3.0, z: c.z - A.z * bk + N.z * sd, lx: c.x + A.x * 0.9, ly: c.y + 0.55 + dn * 0.4, lz: c.z + A.z * 0.9, fov: lerp(52, 60, q) + dn * 10 };
    const uC = along(s, L), floor = gy(E, s.x, s.z) + (uC > -1 && uC < ROCK_END ? 3.3 : 0.75);
    if (s.y < floor) s.y = floor;
  } else {
    // נחיתה: המצלמה נשארת במקום, הרכב חולף ומתרחק, והתמונה רועדת
    if (!J.fix) { J.fix = { x: c.x + A.x * 9 + N.x * 4.4, z: c.z + A.z * 9 + N.z * 4.4 }; J.fix.y = gy(E, J.fix.x, J.fix.z) + 0.8; }
    J.lt += real;
    const sh = 0.16 * Math.exp(-J.lt * 4.2);
    s = { x: J.fix.x, y: J.fix.y + Math.sin(J.lt * 61) * sh, z: J.fix.z + Math.sin(J.lt * 47 + 1) * sh, lx: c.x, ly: c.y + 0.7 + Math.sin(J.lt * 53) * sh, lz: c.z, fov: 58 };
  }
  // קודם "קטע מצולם" (שהמצלמה הרגילה תוותר), ואז המיקום המדויק של הפריים הזה — בלי פיגור של פריים
  E.api('player').cameraCut({ ...s, duration: 1e6, then: 'hold' });
  cam.position.set(s.x, s.y, s.z); cam.up.set(0, 1, 0); cam.lookAt(s.lx, s.ly, s.lz);
  if (Math.abs(cam.fov - s.fov) > 0.05) { cam.fov = s.fov; cam.updateProjectionMatrix(); }
  cam.updateMatrixWorld();
}

// הדרך חסומה, ומכוניות נעצרות בתור לפני הסלעים — על מסלול התנופה. מפנים אותו: הכול ברגע של מעבר (cut), ואחר כך רק רחוק מהשחקן
function clearRun(E, all) {
  const TR = E.api('traffic'), p = E.pos();
  if (!TR || !TR.clearArea) return;
  for (let u = -105; u <= 45; u += 30) { const x = S.x + A.x * u, z = S.z + A.z * u + (u < -50 ? (-u - 50) * 0.22 : 0); if (all || Math.hypot(p.x - x, p.z - z) > 45) TR.clearArea(x, z, 18); }
}

const jumpHook = {
  enter(M, s, st, E) {
    const J = st.J = { stage: '', view: false, ease: 0, min0: s.minSpeed }, p = E.pos();
    J.f = keyDown(E, 'action'); calibrate(E, s, st); clearRun(E, true);
    if (D(p, S) > 160) return;
    // מבט פתיחה: הרמפה, הסלעים שאחריה, והכביש בצד השני
    const g = gy(E, L.x, L.z), at = (u, w, h) => ({ x: L.x + A.x * u + N.x * w, y: h, z: L.z + A.z * u + N.z * w });
    const mk = (q, l, fov) => ({ x: q.x, y: q.y, z: q.z, lx: l.x, ly: l.y, lz: l.z, fov });
    const s0 = mk(at(-27, 5.5, g + 2.0), at(-6, 0, g + 1.6), 50), s1 = mk(at(-19, 7, g + 2.6), at(-6, 0, g + 1.6), 48), s2 = mk(at(3, 15, g + 9), at(9, 0, g + 1), 54), s3 = mk(at(9, 12, g + 8), at(40, -3, g - 1.5), 54);
    lockPlayer(E, true); J.intro = true;
    J.seq = createSeq(E, M, [
      { min: 1.6, cam: (k) => k.go(s0, s1, 1.6) },
      { min: 3.4, cam: (k) => k.track((t) => { const q = smooth(t) * 2, a = q < 1 ? s1 : s2, b = q < 1 ? s2 : s3, w = q < 1 ? q : q - 1, r = {}; for (const n of ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov']) r[n] = lerp(a[n], b[n], w); return r; }, 3.2) },
    ]);
  },
  tick(M, s, st, E, dt) {
    const J = st.J; if (!J) return;
    const p = E.pos(), f = keyDown(E, 'action'), fHit = f && !J.f, need = calibrate(E, s, st); J.f = f;
    st.obj = J.intro || J.stage ? 'קפוץ מהרמפה מעל הסלעים' : st.light && p.vid !== st.light && E.vehicle(st.light) ? 'G — להחליף למכונית הקלה, ולקפוץ מהרמפה' : st.run && D(p, st.run) >= 25 ? 'קפוץ מהרמפה · G — לנקודת התנופה' : 'גז מלא ו-Shift (ניטרו), ישר לאמצע הרמפה';
    // G לנקודת התנופה (קפיצה במקום) — המסלול פנוי; ואחר כך פעם בשנייה
    J.ct = (J.ct || 0) + dt;
    if (J.lx !== undefined && Math.hypot(p.x - J.lx, p.z - J.lz) > 25) { clearRun(E, true); if (J.stage) jumpHook.close(M, st, E); } // G באמצע הקפיצה — סוגרים את הקטע לפי המקום שהגיע אליו
    else if (J.ct > 1 && !J.stage) { J.ct = 0; clearRun(E, false); }
    J.lx = p.x; J.lz = p.z;
    if ((st.slowN || 0) > (J.slowN || 0)) { J.slowN = st.slowN; jumpHook.fail(M, st, E); } // עבר על הרמפה לאט מדי (אוטובוס) — גם זה ניסיון
    if (J.intro) {
      if (J.seq.tick(dt) || (fHit && M.stepT > 0.5)) { J.seq.stop(); J.intro = false; lockPlayer(E, false); }
      return;
    }
    const V = E.api('vehicles'), v = p.vid ? E.vehicle(p.vid) : null;
    const u = along(p, S), w = across(p, S), sp = Math.abs(p.speed || 0), toward = v ? fwdX(p.heading) * A.x + fwdZ(p.heading) * A.z : 0;
    // המד — רק בגישה לרמפה, ברכב, בכיוון שלה
    if (v && (!J.stage || J.stage === 'wheel') && u > -260 && u < R.len && Math.abs(w) < 40 && toward > 0.4) gauge(p.kmh, need); else gauge(null);
    if (st.ok && J.stage) { st.ok = false; J.held = true; } // השופט אמר כן — מחכים לנחיתה ולמצלמה
    if (!J.stage) {
      if (!v) return;
      const on = Math.abs(w) < R.wid / 2 + 0.6 && toward > 0.8;
      // אין סיכוי להגיע למהירות עד הקצה: בולמים לפני הסלעים, ואומרים כמה חסר
      if (!J.brake && on && sp > 3 && u < -1 && u > -(sp * sp) / 13 - 5 && Math.sqrt(sp * sp + 2 * 3.2 * (R.len - u)) * 3.6 < need) {
        J.brake = true;
        if (p.kmh > need * 0.6) J.ease = Math.min(20, J.ease + 5);
        if (!st.failed && s.failSay) { st.failed = true; E.say(M, s.failSay); }
        jumpHook.fail(M, st, E);
        E.notify(`בלמת בזמן: היית ב-${Math.round(p.kmh)}, צריך ${need} קמ"ש. G — לנקודת התנופה`, { kind: 'warn', urgent: true, ms: 5000 });
      }
      if (J.brake) { if (sp < 0.6 || toward < 0.5) J.brake = false; else V.setControls(p.vid, { brake: 1 }); return; }
      if (on && u > -12 && u < 4 && p.kmh >= need) { J.len = (V.spec(v.type) || {}).len || 4.5; startCine(E, J, p.vid); sfx(E, 'whoosh', 0.6); }
      return;
    }
    // ---- תוך כדי קפיצה ----
    J.t += dt;
    J.far = Math.max(J.far, along(p, L)); // עד לאן הגיע — גם אם הקטע נקטע באמצע
    if (fHit) { rate(E, 1); endView(E, J); }
    const T = V.telemetry(J.vid);
    if (!T || !v || p.vid !== J.vid || J.t > 7) { jumpHook.close(M, st, E); return; }
    if (J.stage === 'wheel') {
      // airborne נדלק רק אחרי ~0.15 שנ' באוויר (מהר = כבר 5–7 מ'): מספיק שהגלגלים עזבו את הקצה. קודם קפיצה מהירה וטובה נסגרה כ"לא המריא" ונאמר "נחתת על הסלעים"
      if (along(p, L) > 0 && (T.airborne || T.onGround === false)) {
        const fl = flight(sp, v.y - gy(E, p.x + A.x * 25, p.z + A.z * 25));
        J.stage = 'air'; J.X = Math.max(16, fl.X); J.airT = 0;
        if (J.view) rate(E, 0.35, Math.min(5, (fl.T * 1.1) / 0.35 + 0.3));
        sfx(E, 'whoosh', 1); J.dust.burst(L.x, gy(E, L.x, L.z) + R.rise, L.z, { n: 9, r: 0.4, spread: 1.2, vx: A.x * 5, vz: A.z * 5 });
      } else if (along(p, L) > 10 || J.t > 2.5) jumpHook.close(M, st, E); // לא המריא
    } else if (J.stage === 'air') {
      J.airT += dt;
      if ((J.airT > 0.2 && !T.airborne && T.onGround !== false) || (J.airT > 0.8 && sp < 2)) { // גם מי שנתקע על הסלעים "נחת"
        J.stage = 'land'; J.t2 = 0;
        rate(E, 1);
        const y = gy(E, p.x, p.z);
        for (const q of [-1, 1]) for (const e of [-1, 1]) J.dust.burst(p.x + N.x * q * 0.9 + A.x * e * 1.4, y, p.z + N.z * q * 0.9 + A.z * e * 1.4, { n: 8, r: 0.8, spread: 3, up: 1.3, life: 1.8, vx: A.x * 5, vz: A.z * 5 });
        sfx(E, 'land', 1); sfx(E, 'boom', 0.5);
      }
    } else if (J.stage === 'land') { J.t2 += dt; if (J.t2 > (J.view ? 1.25 : 0.2)) jumpHook.close(M, st, E); }
  },
  // סוף הקטע: המצלמה והקצב חוזרים, והשופט מקבל את התשובה — רק מי שנחת מעבר לסלעים
  close(M, st, E) {
    const J = st.J, held = J.held, far = J.far || 0;
    endCine(E, J);
    J.held = false;
    if (held && far > ROCK_END - 5) st.ok = true;
    else if (held) { E.notify('כמעט! נחתת על הסלעים. G — לנקודת התנופה', { kind: 'warn', urgent: true, ms: 4500 }); jumpHook.fail(M, st, E); }
  },
  // אחרי שני ניסיונות שלא הצליחו (משאית כבדה, רכב פגוע) — רכב קל מחכה בנקודת התנופה
  fail(M, st, E) {
    const J = st.J;
    J.fails = (J.fails || 0) + 1;
    if (J.fails !== 2 || !st.run) return;
    const h = st.run.heading, vid = E.spawnNpc(M, 'sedan', { x: st.run.x + rightX(h) * 4.6, z: st.run.z + rightZ(h) * 4.6, heading: h }, { driver: 'none' });
    st.light = vid || null;
    if (vid) E.notify('שבתאי השאיר לך מכונית קלה בנקודת התנופה. G — להחליף אליה', { kind: 'ok', urgent: true, ms: 6000 });
  },
  exit(M, s, st, E) {
    const J = st.J; gauge(null);
    if (!J) return;
    s.minSpeed = J.min0; st.obj = null;
    if (J.intro) { J.seq.stop(); J.intro = false; lockPlayer(E, false); }
    endCine(E, J);
  },
};

// ---------- מכשיר המדידה ----------
// מה שרואים בקנה: פנורמה מצוירת של המפרץ מהגבעה, לפי הכיוונים האמיתיים: המגדלור, המרינה, קו החוף
const PX = 84, AZ_R = 28, EL_T = 2.2, EL_B = -7.4, HALF = 6; // פיקסלים למעלה; כמה מעלות ימינה מהמגדלור מתחילים, וגבולות הגובה
const PW = Math.round((AZ_R + HALF * 2) * PX), PH = Math.round((EL_T - EL_B) * PX);
const px = (az) => (az + HALF) * PX, py = (el) => (EL_T - el) * PX; // az — מעלות ימינה מהמגדלור
const T_EL = -2.1; // אמצע המגדלור
function paintBay(tod) {
  const c = document.createElement('canvas'); c.width = PW; c.height = PH;
  const q = c.getContext('2d'); let s = 9; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const eve = tod > 16.5 || tod < 6.5, night = tod > 19.5 || tod < 5;
  const G = (y0, y1, a) => { const g = q.createLinearGradient(0, y0, 0, y1); a.forEach((k, i) => g.addColorStop(i / (a.length - 1), k)); return g; };
  const hz = py(-0.4);
  q.fillStyle = G(0, hz, night ? ['#16233c', '#33476a'] : eve ? ['#7f9fc4', '#e8b98a', '#f7d9a6'] : ['#8fbfe2', '#cfe5ee', '#e9f1ee']); q.fillRect(0, 0, PW, hz + 1);
  for (let i = 0; i < 9; i++) { const x = rnd() * PW, y = rnd() * hz * 0.7; q.fillStyle = `rgba(255,255,255,${night ? 0.05 : 0.22})`; for (let k = 0; k < 7; k++) { q.beginPath(); q.ellipse(x + k * 34 - 90, y + rnd() * 10, 40 + rnd() * 30, 7 + rnd() * 6, 0, 0, 7); q.fill(); } }
  // הים
  const coast = (az) => -3.55 - 0.35 * Math.sin(az * 0.35 + 0.8) - 0.22 * Math.sin(az * 0.9) - az * 0.015;
  q.fillStyle = G(hz, py(-4.6), night ? ['#253b57', '#12283f'] : eve ? ['#d9b78f', '#6f93a4', '#2f6b80'] : ['#a9cfdb', '#5ea6b9', '#2f8a9a']); q.fillRect(0, hz, PW, PH - hz);
  for (let i = 0; i < 900; i++) { const y = hz + rnd() ** 1.6 * (py(-4.4) - hz), w = 4 + ((y - hz) / 200) * 26 * rnd(); q.fillStyle = `rgba(255,255,255,${0.05 + rnd() * 0.16})`; q.fillRect(rnd() * PW, y, w, 1.2); }
  // סירות מפרש רחוקות, ואונייה בקו האופק
  const sail = (az, el, k) => { const x = px(az), y = py(el); q.fillStyle = '#f4f1e8'; q.beginPath(); q.moveTo(x, y - 26 * k); q.lineTo(x, y - 3 * k); q.lineTo(x + 14 * k, y - 3 * k); q.fill(); q.beginPath(); q.moveTo(x - 2 * k, y - 22 * k); q.lineTo(x - 2 * k, y - 3 * k); q.lineTo(x - 10 * k, y - 3 * k); q.fill(); q.fillStyle = '#5b3a26'; q.fillRect(x - 11 * k, y - 2 * k, 26 * k, 4 * k); };
  sail(5.2, -1.6, 0.8); sail(8.1, -2.2, 1.1); sail(16.5, -1.3, 0.7); sail(23, -2.0, 1);
  { const x = px(20), y = py(-0.42); q.fillStyle = '#56707d'; q.fillRect(x, y - 7, 90, 8); q.fillRect(x + 66, y - 20, 14, 14); for (let i = 0; i < 5; i++) { q.fillStyle = ['#8c5a4a', '#5d7a8a', '#8a8258'][i % 3]; q.fillRect(x + 6 + i * 11, y - 13, 10, 6); } }
  // המגדלור: לשון סלע, פסים לבן־אדום, חלון הפנס כהה — כבוי
  { const x = px(0), y = py(-2.85), H = 128, w0 = 17, w1 = 11.5;
    q.fillStyle = eve ? '#6e5c4c' : '#7f7a6b'; q.beginPath(); q.moveTo(x - 150, y + 14); q.quadraticCurveTo(x - 60, y - 12, x, y - 6); q.quadraticCurveTo(x + 70, y - 10, x + 210, y + 16); q.closePath(); q.fill();
    q.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 26; i++) q.fillRect(x - 150 + i * 14 + rnd() * 6, y + 12 + rnd() * 4, 6 + rnd() * 9, 1.8);
    q.fillStyle = '#cdbb95'; q.fillRect(x - 23, y - 14, 46, 13);
    for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, wa = lerp(w0, w1, a), wb = lerp(w0, w1, b), ya = y - 14 - (H - 34) * a, yb = y - 14 - (H - 34) * b; q.fillStyle = i % 2 ? '#c23a2c' : '#f6f2e8'; q.beginPath(); q.moveTo(x - wa, ya); q.lineTo(x + wa, ya); q.lineTo(x + wb, yb); q.lineTo(x - wb, yb); q.fill(); const sg = q.createLinearGradient(x - wa, 0, x + wa, 0); sg.addColorStop(0, 'rgba(255,255,255,.18)'); sg.addColorStop(0.55, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(20,20,40,.4)'); q.fillStyle = sg; q.fill(); }
    const t = y - 14 - (H - 34); q.fillStyle = '#2a2f33'; q.fillRect(x - 17, t - 3, 34, 4); for (let i = 0; i < 8; i++) q.fillRect(x - 16 + i * 4.5, t - 9, 1.2, 7);
    q.fillStyle = '#25333c'; q.fillRect(x - 8.5, t - 18, 17, 16); q.fillStyle = '#4b626d'; q.fillRect(x - 5, t - 16, 3, 12); q.fillStyle = '#9e4430'; q.beginPath(); q.moveTo(x - 11, t - 18); q.lineTo(x, t - 31); q.lineTo(x + 11, t - 18); q.fill(); q.fillRect(x - 0.8, t - 39, 1.6, 9);
    q.fillStyle = '#eadfc6'; q.fillRect(x + 34, y - 21, 40, 17); q.fillStyle = '#a8452f'; q.beginPath(); q.moveTo(x + 30, y - 21); q.lineTo(x + 54, y - 34); q.lineTo(x + 78, y - 21); q.fill(); }
  // החוף: חול, גינות, בתים, מגדלים; והמרינה 11 מעלות ימינה
  const land = (off, col, amp) => { q.fillStyle = col; q.beginPath(); q.moveTo(0, PH); for (let x = 0; x <= PW; x += 6) q.lineTo(x, py(coast(x / PX - HALF)) + off + amp * Math.sin(x * 0.05) * Math.sin(x * 0.013)); q.lineTo(PW, PH); q.fill(); };
  land(0, eve ? '#d8b483' : '#e6d3a3', 1.5); land(9, eve ? '#58664a' : '#6d8a58', 3);
  { const x = px(11), y = py(coast(11)); q.strokeStyle = '#8b8478'; q.lineWidth = 5; for (let i = 0; i < 4; i++) { q.beginPath(); q.moveTo(x - 60 + i * 44, y + 4); q.lineTo(x - 74 + i * 42, y - 26); q.stroke(); } for (let i = 0; i < 17; i++) { const bx = x - 84 + i * 11 + rnd() * 4, by = y - 6 - rnd() * 20; q.fillStyle = '#f4f3ee'; q.fillRect(bx - 5, by, 11, 3.5); q.strokeStyle = 'rgba(250,250,245,.9)'; q.lineWidth = 1; q.beginPath(); q.moveTo(bx, by); q.lineTo(bx, by - 13 - rnd() * 7); q.stroke(); } }
  const pal = night ? ['#4a5162', '#565d6e', '#40485a'] : eve ? ['#d6b792', '#c9a384', '#e2c6a0', '#b7917a'] : ['#e8dfcc', '#d9ccb2', '#f1ebdd', '#cfc3ad', '#dfe4e4'];
  for (let row = 0; row < 7; row++) for (let i = 0; i < 95; i++) {
    const x = rnd() * PW, y = py(coast(x / PX - HALF)) + 24 + row * 34 + rnd() * 20, k = 0.7 + row * 0.16, w = (15 + rnd() * 26) * k, tall = row > 0 && rnd() > 0.9, h = (tall ? 62 + rnd() * 60 : 13 + rnd() * 20) * k;
    q.fillStyle = pal[(rnd() * pal.length) | 0]; q.fillRect(x, y - h, w, h + 30); q.fillStyle = 'rgba(30,40,60,.22)'; q.fillRect(x + w * 0.62, y - h, w * 0.38, h + 30);
    if (!tall && rnd() > 0.45) { q.fillStyle = eve ? '#a34e38' : '#b9573f'; q.beginPath(); q.moveTo(x - 2, y - h); q.lineTo(x + w / 2, y - h - 9 * k); q.lineTo(x + w + 2, y - h); q.fill(); }
    q.fillStyle = night && rnd() > 0.4 ? 'rgba(255,215,140,.85)' : 'rgba(45,70,90,.5)'; for (let a = 0; a < Math.floor(w / 7); a++) for (let b = 0; b < Math.floor(h / 9); b++) q.fillRect(x + 3 + a * 7, y - h + 4 + b * 9, 2.6, 4);
    if (rnd() > 0.55) { q.fillStyle = eve ? '#4d5b40' : '#5a7a49'; q.beginPath(); q.arc(x + w + 6, y - 1, 6 + rnd() * 7 * k, 0, 7); q.fill(); }
  }
  // אובך ליד האופק
  q.fillStyle = G(hz - 30, hz + 70, ['rgba(255,250,235,0)', night ? 'rgba(80,100,130,.25)' : 'rgba(255,248,230,.45)', 'rgba(255,250,235,0)']); q.fillRect(0, hz - 30, PW, 100);
  return c;
}
function scopeUi(tod) {
  styles();
  const root = document.createElement('div'); root.className = 'tc-ch3s';
  root.innerHTML = '<div class="o"></div><p></p>';
  const o = root.querySelector('.o'), cv = paintBay(tod); o.appendChild(cv);
  const v = document.createElement('div'); v.className = 'v'; o.appendChild(v);
  // סימוני הכוונת: טבעות ושנתות מסביב (בלי קווים שחוצים את המרכז)
  let t = ''; for (let i = 0; i < 36; i++) { const g = (i * Math.PI) / 18, r1 = 45, r2 = i % 9 ? (i % 3 ? 47 : 48.2) : 41; t += `M${(50 + Math.cos(g) * r1).toFixed(2)} ${(50 + Math.sin(g) * r1).toFixed(2)}L${(50 + Math.cos(g) * r2).toFixed(2)} ${(50 + Math.sin(g) * r2).toFixed(2)}`; }
  o.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 100 100" fill="none" stroke="#14181c" stroke-width=".32"><path d="${t}"/><circle cx="50" cy="50" r="6.5"/><circle cx="50" cy="50" r="17" stroke-dasharray="3 2.34"/></svg>`);
  const hud = document.getElementById('hud') || document.body; hud.insertBefore(root, hud.firstChild); // מתחת לשורת המטרה
  const svg = o.querySelector('svg'), p = root.querySelector('p');
  return {
    // az, el — מרכז הכוונת; z — הגדלה; al — שקיפות
    set(az, el, z, al, txt, ok) {
      const d = Math.min(window.innerWidth, window.innerHeight) * 0.86, k = (d / (6.4 * PX)) * z;
      o.style.width = o.style.height = d + 'px';
      cv.style.transform = `translate(${d / 2 - px(az) * k}px,${d / 2 - py(el) * k}px) scale(${k})`;
      root.style.opacity = al;
      if (txt !== undefined && p.textContent !== txt) p.textContent = txt;
      const c = ok ? '#ffcf4a' : '#14181c'; if (svg.getAttribute('stroke') !== c) { svg.setAttribute('stroke', c); svg.setAttribute('stroke-width', ok ? '.6' : '.32'); }
    },
    end() { root.remove(); },
  };
}
const DEG = 180 / Math.PI, BEAR = ((SCOPE_H * DEG) % 360 + 360) % 360;
const FX = fwdX(SCOPE_H), FZ = fwdZ(SCOPE_H), RX = rightX(SCOPE_H), RZ = rightZ(SCOPE_H);
const H2 = SCOPE_H - 1.2; // אחרי שהוציא את הלוח — פונה דרומה, אל השמש, ורואים אותו ואת הלוח מלפנים
const EYE = { x: SURVEY.x - FX * 0.92, z: SURVEY.z - FZ * 0.92 };
const turnHead = (st) => { const o = places().survey; if (o && o.head) o.head.rotation.y = -(SCOPE_H + st.az / DEG); };
const door = (k) => { const o = places().survey; if (o && o.door) o.door.rotation.y = -SCOPE_H + smooth(k) * 1.9; };
const scope = {
  wantsInteract: () => true,
  enter(M, s, st, E) { st.phase = 'walk'; st.req = null; st.drip = createDrip(s.msgs, 1.5); st.az = AZ_R - 1; st.el = -1.1; st.t = 0; turnHead(st); door(0); st.cam = createCam(E, { hud: true }); },
  tick(M, s, st, E, dt) {
    st.t += dt;
    st.cam.tick(dt);
    if (st.phase === 'walk') { st.drip.tick(M, E, dt); if (!st.req && D(E.pos(), SURVEY) < 30) { st.req = { foot: true }; M.dirty = true; } return null; } // אפשר להגיע ברכב
    st.pt += dt;
    const bear = () => `${Math.round(BEAR + st.az)}°`;
    if (st.phase === 'intro') {
      if (st.pt > 0.95 && !st.ui && typeof document !== 'undefined') st.ui = scopeUi((E.api('core').time() || {}).tod || 12);
      if (st.ui) st.ui.set(st.az, st.el, lerp(1.5, 1, smooth((st.pt - 0.95) / 0.7)), clamp((st.pt - 0.95) / 0.35), bear());
      if (st.pt > 1.7) { st.phase = 'mini_scope'; st.pt = 0; M.dirty = true; }
      return null;
    }
    if (st.phase === 'mini_scope') {
      const l = keyDown(E, 'left'), r = keyDown(E, 'right'), up = keyDown(E, 'up'), dn = keyDown(E, 'down');
      // עזרה לבד: אחרי 40 שנ' בשלב (או שני נעילות שגויות של D) — חץ וסובלנות; אחרי עוד 15 — הקנה זז לבד
      const ph = st.az > 0 ? 1 : 2;
      if (ph !== st.ph) { st.ph = ph; st.ht = 0; }
      st.ht += dt;
      const lvl = st.ht > 55 ? 2 : st.ht > 40 || (ph === 1 && st.bad >= 2) ? 1 : 0;
      st.v = lerp(st.v || 0, (l && !r) || (lvl === 2 && ph === 1) ? 7.5 : 0, 1 - Math.exp(-dt * 5));
      const a0 = st.az; st.az = Math.max(0, st.az - st.v * dt);
      if (Math.floor(a0 / 2) !== Math.floor(st.az / 2)) sfx(E, 'step', 0.35);
      if (st.az === 0 && a0 > 0) { sfx(E, 'clank', 0.9); st.jolt = 0.4; M.dirty = true; } // כאן הציר נעצר: לשם רצו שיסתכלו
      if (r && !st.rHeld) { st.bad = (st.bad || 0) + 1; sfx(E, 'clank', 0.4); st.jolt = 0.25; if (!st.rSaid) { st.rSaid = true; E.notify('תקוע. הציר מסתובב רק שמאלה', { ms: 3000 }); } }
      st.rHeld = r;
      if (ph === 2) st.el = clamp(st.el + (lvl === 2 && !up && !dn ? Math.sign(T_EL - st.el) * Math.min(1, Math.abs(T_EL - st.el) * 4) * 0.8 : (up ? 1 : 0) - (dn ? 1 : 0)) * 2.2 * dt, -5.2, 0.6); // קודם A, אחר כך W/S
      st.jolt = Math.max(0, (st.jolt || 0) - dt);
      const on = st.az < 0.3 && Math.abs(st.el - T_EL) < (lvl ? 0.6 : 0.32);
      st.on = on && !up && !dn ? (st.on || 0) + dt : 0;
      turnHead(st);
      if (st.ui) st.ui.set(st.az + Math.sin(st.t * 70) * st.jolt * 0.12, st.el, 1, 1, lvl ? (ph === 1 ? '◀ A' : st.el > T_EL ? '▼ S' : '▲ W') : bear(), on);
      if (st.on > 0.5) scope.lock(M, st, E);
      return null;
    }
    if (st.phase === 'lock') {
      // המגדלור מתקרב, והעיגול מוזהב
      const k = smooth(st.pt / 2.2), out = clamp((st.pt - 2.6) / 0.5);
      if (st.ui) st.ui.set(lerp(st.az, 0, k), lerp(st.el, T_EL + 0.15, k), 1 + k * 1.1, 1 - out, 'המגדלור. הוא כבוי', true);
      if (st.pt > 2.55 && !st.seq) scope.open(M, s, st, E);
      if (st.seq) st.seq.tick(dt);
      if (st.pt > 3.15) { if (st.ui) { st.ui.end(); st.ui = null; } st.phase = 'end'; M.dirty = true; }
      return null;
    }
    return st.phase === 'end' && st.seq.tick(dt) ? 'done' : null;
  },
  interact(M, s, st, E) {
    if (st.phase !== 'walk' || D(E.pos(), SURVEY) > 2.6) return false;
    st.phase = 'intro'; st.pt = 0;
    try { E.api('player').teleport(EYE.x, EYE.z, SCOPE_H); } catch { /* */ }
    lockPlayer(E, true); REAL.setPose(E, 'look', {});
    REAL.act(M, s, E, 'inspect', { kind: 'survey_post' });
    const y = gy(E, SURVEY.x, SURVEY.z);
    st.cam.go({ x: EYE.x - FX * 2.0 + RX * 1.3, y: y + 1.95, z: EYE.z - FZ * 2.0 + RZ * 1.3, lx: SURVEY.x + FX * 3, ly: y + 1.35, lz: SURVEY.z + FZ * 3, fov: 56 }, { x: EYE.x + FX * 0.3, y: y + 1.56, z: EYE.z + FZ * 0.3, lx: SURVEY.x + FX * 4, ly: y + 1.4, lz: SURVEY.z + FZ * 4, fov: 34 }, 1.25);
    M.dirty = true;
    return true;
  },
  lock(M, st, E) { st.phase = 'lock'; st.pt = 0; sfx(E, 'place', 0.9); sfx(E, 'click', 1); M.dirty = true; },
  // התא נפתח בצד העמוד, והלוח בפנים; יוסף מוציא אותו ומסתכל
  open(M, s, st, E) {
    const y = gy(E, SURVEY.x, SURVEY.z), dx = SURVEY.x - FX * 0.3, dz = SURVEY.z - FZ * 0.3;
    REAL.setPose(E, null, { prop: null });
    try { E.api('player').teleport(SURVEY.x - FX * 1.25 + RX * 0.35, SURVEY.z - FZ * 1.25 + RZ * 0.35, SCOPE_H); } catch { /* */ }
    const c = REAL.rt(E), t = makeProp((s.take && s.take.kind) || 'metal_plate', s.take || {});
    c.props.add(t); c.root.add(t.group);
    t.group.position.set(SURVEY.x - FX * 0.32, y - 0.25 + 0.66, SURVEY.z - FZ * 0.32); t.group.rotation.y = -(SCOPE_H + Math.PI);
    t.group.traverse((o) => { if (o.material && o.material.emissive) { o.material.emissive.set('#8f9aa3'); o.material.emissiveIntensity = 0.35; } }); // נראה גם בצל התא
    const near = { x: dx - FX * 1.0 - RX * 0.75, y: y + 0.95, z: dz - FZ * 1.0 - RZ * 0.75, lx: dx, ly: y + 0.62, lz: dz, fov: 44 };
    st.cam.end(); st.cam = createCam(E);
    st.seq = createSeq(E, M, [
      { min: 1.7, start: () => { sfx(E, 'clank', 1); sfx(E, 'doorOpen', 0.6); }, tick: (q, T) => door(T / 0.9), cam: (k) => k.go({ ...near, fov: 50 }, { ...near, x: near.x + FX * 0.25, z: near.z + FZ * 0.25, fov: 40 }, 2.4) },
      { min: 0.7, start: () => REAL.setPose(E, 'inspect', {}) },
      { // מוציא ומרים אל העיניים
        min: 2.8, lines: linesOf(s, 'm14.08'), kind: 'scene',
        start: () => { const q = E.pos(); try { E.api('player').teleport(q.x, q.z, H2); } catch { /* */ } c.hand = t; REAL.setPose(E, 'give', { prop: t.group, dy: 0.06, dx: -0.08 }); t.group.traverse((o) => { if (o.material && o.material.emissive) o.material.emissiveIntensity = 0.12; }); REAL.act(M, s, E, 'take', t); st.took = true; sfx(E, 'pickup', 0.8); },
        cam: (k) => { const p = E.pos(), f2x = fwdX(H2), f2z = fwdZ(H2), r2x = rightX(H2), r2z = rightZ(H2), at = (f, r) => ({ x: p.x + f2x * f + r2x * r, z: p.z + f2z * f + r2z * r }), A0 = at(1.9, -0.95), A1 = at(1.75, -0.25), L0 = at(0.2, 0.05), L1 = at(0.45, 0.08); k.go({ x: A0.x, y: y + 1.6, z: A0.z, lx: L0.x, ly: y + 1.36, lz: L0.z, fov: 46 }, { x: A1.x, y: y + 1.6, z: A1.z, lx: L1.x, ly: y + 1.42, lz: L1.z, fov: 41 }, 2.6); },
      },
      { // ומאחוריו — המפרץ והעיר
        min: 2.2, lines: linesOf(s, 'm14.09'), kind: 'call', start: () => { const q = E.pos(); try { E.api('player').teleport(q.x, q.z, SCOPE_H); } catch { /* */ } REAL.setPose(E, 'carrySmall', { prop: t.group }); },
        cam: (k) => { const p = E.pos(); k.go({ x: p.x - FX * 3.2 + RX * 1.6, y: y + 1.9, z: p.z - FZ * 3.2 + RZ * 1.6, lx: p.x + FX * 6, ly: y + 0.9, lz: p.z + FZ * 6, fov: 52 }, { x: p.x - FX * 5.2 + RX * 2.4, y: y + 2.7, z: p.z - FZ * 5.2 + RZ * 2.4, lx: p.x + FX * 8, ly: y + 0.8, lz: p.z + FZ * 8, fov: 52 }, 7); },
      },
    ], { cam: st.cam });
  },
  manual(M, s, st, E, name) {
    if (name !== 'solve' || !/^mini/.test(st.phase)) return false;
    st.az = 0; st.el = T_EL; turnHead(st); scope.lock(M, st, E); return true;
  },
  target(M, s, st, E) { return st.phase === 'walk' && D(E.pos(), SURVEY) > 2.3 ? { x: EYE.x, z: EYE.z, radius: st.req ? 1.3 : 25, label: 'מכשיר המדידה' } : null; },
  objective(M, s, st, E) {
    if (st.phase === 'walk') return scope.target(M, s, st, E) ? s.objective : `${KEY()} — הסתכל בקנה`;
    if (st.phase === 'mini_scope') return st.az > 0 ? 'A — סובב את הקנה שמאלה, עד הסוף' : 'W/S — כוון את המגדלור לתוך העיגול';
    return 'הלוח החרוט';
  },
  exit(M, s, st, E) {
    if (st.seq) st.seq.stop();
    st.cam.end();
    if (st.ui) { st.ui.end(); st.ui = null; }
    if (st.phase !== 'walk') { lockPlayer(E, false); if (!st.took) REAL.setPose(E, null, { prop: null }); }
  },
  save: (st) => ({ az: Math.round(st.az * 10) / 10, el: Math.round(st.el * 100) / 100 }),
  restore(M, s, st, E, d) { if (d && Number.isFinite(d.az)) { st.az = clamp(d.az, 0, AZ_R); st.el = clamp(Number(d.el) || 0, -5.2, 0.6); turnHead(st); } },
};

export const HANDLERS = { ch3_scope: scope };
export const HOOKS = { 'm14.s2': jumpHook };
