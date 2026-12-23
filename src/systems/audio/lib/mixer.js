/* ===== src/systems/audio/lib/mixer.js — עותק של quarry/audio/mixer.js. שינויים: DC מ-dc.js; הכיוון — StereoPanner במקום PannerNode/HRTF (r4-audio-cuts); setMax. ===== */
import { DC } from '../dc.js';
import { kr } from './krate.js';
/* ===== quarry/audio/mixer.js — TCSFX: המערבל של צלילי העולם, במרחב תלת־ממדי (טורבו סיטי 3D, סבב 1) =====
   המקור (קריאה בלבד): 074s_sfx_engine.js (TCSFX). נשמרו: תקרה של 24 קולות, עדיפויות (ממשק ושחקן גונבים את הלולאה השקטה ביותר),
   לולאות ששייכות למקור (key) — לולאה שלא קראו לה בעדכון האחרון דועכת ונעצרת ("0 לולאות זומבי"), רק שינוי אמיתי עובר לתהליך השמע,
   תתי־ערוצים player / ui / env, שליחה להד חוץ (צופר אונייה, רעם, רכבת), ועקומת העוצמה לפי מרחק: מלאה עד ref, אחר כך ref/(ref+(d−ref)),
   ואפס ב-max (דעיכה רכה ב-30% האחרונים).
   מה הוחלף: המיקום הדו־ממדי (מרכז המצלמה, שמאל־ימין לפי המסך, 0.047 מ׳ לפיקסל) → מאזין ומקור ב-(x, y, z) במטרים, עם StereoPanner לכיוון
   (side). העוצמה לפי מרחק — שלנו, כדי לשמור על העקומה ועל החיתוך של המקורות הרחוקים.
   בלי מאזינים לאירועים של הדף ובלי יצירת הקשר: ההקשר המשותף מגיע מבחוץ, והמשחק קורא ל-tick() (כ-10 פעמים בשנייה).
   השימוש:
     const S = createSfx(ctx, { dest: A.bus.sfx });
     S.setListener({x,y,z}, {x:fx,y:fy,z:fz});         // כל פריים / עדכון — מהמצלמה
     S.play('horn', {}, { pos:{x,y,z}, ref:8, max:120 }); // צליל קצר במרחב; בלי pos — "צמוד לראש" (ממשק, השחקן)
     S.hook(t => S.loop('car:'+id, 'car', {f, tire}, { pos, ref:6, max:90 }));   // לולאה לכל מקור שעדיין קיים
     S.tick();                                          // מריץ את ה-hooks ומכבה לולאות שלא נקראו ===== */
import { ONE, LOOP } from './sfxlib.js';
const unplug = (...n) => { for (const x of n) try { x && x[DC]() } catch (e) { } };

export function createSfx(ctx, opt) {
  opt = opt || {};
  let MAX = opt.maxVoices || 24;
  const X = { ctx, loops: new Map(), shots: [], ticks: 0, made: { one: 0, loop: 0 }, dropped: 0, stolen: 0, err: null, errs: 0, hooks: [], peakVoices: 0, by: {},
    lis: { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1, ux: 0, uy: 1, uz: 0 }, muted: false };
  const out = opt.dest || ctx.destination;
  /* תתי־ערוצים ושליחה להד חוץ */
  const SUB = {}; for (const k of ['player', 'ui', 'env']) { SUB[k] = ctx.createGain(); SUB[k].connect(out) }
  const echo = ctx.createDelay(1), fb = ctx.createGain(), elp = kr(ctx.createBiquadFilter()), wet = ctx.createGain();
  echo.delayTime.value = .34; fb.gain.value = .32; elp.type = 'lowpass'; elp.frequency.value = 1400; wet.gain.value = .5;
  echo.connect(elp); elp.connect(fb); fb.connect(echo); elp.connect(wet); wet.connect(SUB.env);

  /* המאזין (מטרים): מיקום, כיוון המבט, ולמעלה */
  function setListener(p, f, u) {
    const L = X.lis; L.x = p.x; L.y = p.y; L.z = p.z; if (f) { L.fx = f.x; L.fy = f.y; L.fz = f.z } if (u) { L.ux = u.x; L.uy = u.y; L.uz = u.z }
  }
  /** העוצמה לפי מרחק (מטרים) — העקומה של המקור */
  function att(p, ref, max) { const L = X.lis, dx = p.x - L.x, dy = (p.y || 0) - L.y, dz = p.z - L.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d >= max) return 0; let g = ref / (ref + Math.max(0, d - ref)); if (d > max * .7) g *= (max - d) / (max * .3); return g }
  /* סבב 4 (r4-audio-cuts): הכיוון מחושב כאן (ימין־שמאל ביחס למצלמה), ו-StereoPanner רק מנגן אותו. קודם: PannerNode עם HRTF לכל קול,
     ו-9 פרמטרים של המאזין שזזו 30 פעם בשנייה בקצב a — כ-1% ליבה לכל קול במרחב, וזה מה שרוקן את המאגר במחשב חלש. עכשיו ~0.1% */
  function side(p) { const L = X.lis, dx = p.x - L.x, dy = (p.y || 0) - L.y, dz = p.z - L.z;
    let rx = L.fy * L.uz - L.fz * L.uy, ry = L.fz * L.ux - L.fx * L.uz, rz = L.fx * L.uy - L.fy * L.ux; const rl = Math.hypot(rx, ry, rz) || 1;
    const d = Math.hypot(dx, dy, dz), s = (dx * rx + dy * ry + dz * rz) / rl / Math.max(d, .01);
    return Math.asin(Math.max(-1, Math.min(1, s))) / (Math.PI / 2) * .9 * Math.min(1, d / 4) }   /* צמוד למאזין — במרכז; ואף פעם לא באוזן אחת בלבד */
  function panner(p) { const pn = kr(ctx.createStereoPanner()); pn.pan.value = pn.last = side(p); return pn }
  function setPos(pn, p) { const s = side(p); if (Math.abs(s - pn.last) < .015) return; pn.last = s; pn.pan.setTargetAtTime(s, ctx.currentTime, .05) }
  function count() { const t = ctx.currentTime; X.shots = X.shots.filter(s => s.end > t); return X.loops.size + X.shots.length }
  function room(prio) { if (count() < MAX) return true; if (prio < 4) { X.dropped++; return false } let q = null;
    for (const [, v] of X.loops) if (v.prio < prio && (!q || v.g < q.g)) q = v; if (q) { kill(q, .05); X.stolen++; return true } X.dropped++; return false }
  /** צליל קצר. o: {pos:{x,y,z}, ref (10), max (80), sub ('env'|'player'|'ui'), prio (2; 4+ גונב), at (זמן ההקשר), echo (0–1), g} */
  function play(name, p, o) {
    try { o = o || {}; if (ctx.state !== 'running' || X.muted) return false; const f = ONE[name]; if (!f) return false;
      let g = o.g != null ? o.g : 1; if (o.pos) { g *= att(o.pos, o.ref || 10, o.max || 80); if (g < .004) return false }
      const prio = o.prio || 2; if (!room(prio)) return false; const t = Math.max(ctx.currentTime + .005, o.at || 0), gg = ctx.createGain(); gg.gain.value = g;
      let pn = null; if (o.pos) { pn = panner(o.pos); gg.connect(pn); pn.connect(SUB[o.sub || 'env']) } else gg.connect(SUB[o.sub || 'ui']);
      let e = null; if (o.echo) { e = ctx.createGain(); e.gain.value = o.echo; gg.connect(e); e.connect(echo) }
      const end = f(ctx, gg, t, p || {}); X.shots.push({ name, end, prio, pn, pos: o.pos || null }); X.made.one++; X.by[name] = (X.by[name] || 0) + 1;
      setTimeout(() => unplug(gg, pn, e), (end - ctx.currentTime) * 1000 + 250); return true
    } catch (e) { X.errs++; X.err = String(e && e.message || e); return false }
  }
  /** לולאה ששייכת למקור key. כל עדכון (tick) שלא קורא לה — היא דועכת ונעצרת. o: כמו play, ועוד fast (שינוי עוצמה מהיר), src */
  function loop(key, name, p, o) {
    try { o = o || {}; if (ctx.state !== 'running' || X.muted) return null; let v = X.loops.get(key); let g = o.g != null ? o.g : 1;
      if (o.pos) g *= att(o.pos, o.ref || 10, o.max || 80);
      if (g < .003) return null;   /* רחוק מדי: לא מסמנים "נראה" — הלולאה, אם יש, דועכת בסוף העדכון */
      if (!v) { if (!room(o.prio || 1)) return null; if (!LOOP[name]) return null; const gg = ctx.createGain(); gg.gain.value = 0; let pn = null;
        if (o.pos) { pn = panner(o.pos); gg.connect(pn); pn.connect(SUB[o.sub || 'env']) } else gg.connect(SUB[o.sub || 'player']);
        let e = null; if (o.echo) { e = ctx.createGain(); e.gain.value = o.echo; gg.connect(e); e.connect(echo) }
        const lp = LOOP[name](ctx, gg, p || {}); v = { key, name, gg, pn, e, lp, prio: o.prio || 1, g: 0, seen: X.ticks, born: ctx.currentTime, src: o.src || null }; X.loops.set(key, v); X.made.loop++ }
      v.seen = X.ticks; v.g = g; const t = ctx.currentTime;
      if (v.gl == null || Math.abs(g - v.gl) > Math.max(.004, v.gl * .03)) { v.gg.gain.setTargetAtTime(g, t, o.fast ? .03 : .12); v.gl = g }
      if (v.pn && o.pos) setPos(v.pn, o.pos);
      const q = p || {}; if (!v.lq || changed(v.lq, q)) { v.lp.set(q, t); v.lq = Object.assign({}, q) } return v
    } catch (e) { X.errs++; X.err = String(e && e.message || e); return null }
  }
  function changed(a, b) { for (const k in b) { const x = a[k], y = b[k]; if (typeof y === 'number') { if (typeof x !== 'number' || Math.abs(x - y) > Math.max(.01, Math.abs(y) * .02)) return true } else if (x !== y) return true } return false }
  function kill(v, fade) { if (!v || v.dead) return; v.dead = true; X.loops.delete(v.key); const t = ctx.currentTime, f = fade || .25;
    try { v.gg.gain.cancelScheduledValues(t); v.gg.gain.setValueAtTime(v.gg.gain.value, t); v.gg.gain.linearRampToValueAtTime(0, t + f); v.lp.stop(t + f + .05) } catch (e) { }
    setTimeout(() => unplug(v.gg, v.pn, v.e), (f + .2) * 1000) }
  function sweep() { for (const v of [...X.loops.values()]) if (v.seen < X.ticks) kill(v, .35) }
  function stopAllLoops() { for (const v of [...X.loops.values()]) kill(v, .15) }
  /** עדכון אחד (כ-10 בשנייה): מריץ את ה-hooks (שקוראים ל-loop של כל מקור חי) ומכבה את מה שלא נקרא */
  function tick() { if (ctx.state !== 'running') return; X.ticks++; for (const f of X.hooks) { try { f(ctx.currentTime) } catch (e) { X.errs++; X.err = String(e && e.message || e) } } sweep(); const n = count(); for (const s of X.shots) if (s.pn) setPos(s.pn, s.pos); if (n > X.peakVoices) X.peakVoices = n }
  /** התקרה (r4: ירידה חיננית): פחות מקום — הלולאות השקטות ביותר נעצרות בדעיכה */
  function setMax(n) { MAX = n; const q = [...X.loops.values()].filter(v => v.prio < 4).sort((a, b) => a.g - b.g); let over = count() - MAX; for (const v of q) { if (over-- <= 0) break; kill(v, .4) } }
  /** שקט הדרגתי של תת־ערוץ (מסך פתוח, השהיה) */
  function subLevel(k, v, tau) { SUB[k].gain.setTargetAtTime(v, ctx.currentTime, tau || .25) }
  function setMuted(m) { X.muted = !!m; if (m) stopAllLoops() }
  function state() { return { ctx: ctx.state, voices: count(), loops: X.loops.size, shots: X.shots.length, peak: X.peakVoices, max: MAX, ticks: X.ticks, made: X.made, by: X.by, dropped: X.dropped, stolen: X.stolen, errs: X.errs, err: X.err,
    list: [...X.loops.values()].map(v => [v.key, v.name, +v.g.toFixed(3)]) } }
  return { X, play, loop, kill, sweep, tick, hook: f => X.hooks.push(f), unhook: f => { const i = X.hooks.indexOf(f); if (i >= 0) X.hooks.splice(i, 1) },
    setListener, att, setMax, subLevel, setMuted, stopAllLoops, state, sub: SUB, echo };
}
