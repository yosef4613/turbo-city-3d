/* ===== src/systems/audio/lib/render.js — רינדור המוזיקה מראש (סבב 4, r4-audio-cuts) =====
   לוקח אירועים של המלחין (composer.build) ומחזיר AudioBuffer סטריאו מוכן, כולל ההד — מחוץ ל-thread הראשי ומחוץ לתהליכון השמע החי.
   מה השתנה מ-r3 ולמה (המדידות: docs/v2/audio_cuts.md):
   1. קודם כל התווים של קטע (24 שנ׳, ~400 תווים, אלפי צמתים) נבנו מראש, והמנוע עבר על כולם בכל 128 דגימות — 37% ליבה לכל שנייה של מוזיקה.
      במחשב חלש זה תפס ליבה שלמה, המוזיקה איחרה והמשחק נחנק. עכשיו הרינדור נעצר כל STEP שניות (OfflineAudioContext.suspend), ומוסיפים
      רק את התווים של הצעד הבא — ~10% ליבה, אותם תווים בדיוק. דפדפן בלי suspend — כמו קודם, הכול מראש.
   2. ההד היה Convolver חי של 2.8 שנ׳ על תהליכון השמע (4.5% ליבה, תמיד). עכשיו הוא חלק מהקטע: רשת של 8 קווי השהיה (FDN) בתוך הרינדור —
      אפס עלות בזמן אמת, אפס חישוב מוקדם (ל-Convolver חדש בכל קטע הייתה עצירה של 10–15 מ"ש), וחצי מהזיכרון (2 ערוצים במקום 4).
   3. רינדור אחד בכל רגע לכל המשחק (תור): הרדיו והמוזיקה של מקומות (placeMusic) לא מתחרים. ===== */
import { createComposer } from './composer.js';
import { kr } from './krate.js';
import { DC } from '../dc.js';

export const SR = 30000, LEAD = 0.05, TAIL = 3;
const STEP = 2, SLICE_MS = 3;
const VOL = 0.8, WET = Math.pow(VOL, 1.6) * 0.95;                 // עוצמת המאסטר של המלחין — גם על ההד (הוא לא עובר בה)
const FDN = [31.7, 37.9, 43.3, 50.9, 58.7, 67.1, 73.3, 82.7];     // מ"ש — בלי יחס פשוט ביניהם (אין "צלצול")
const FDN_GAIN = 0.2, DB_S = 18;                                  // העוצמה — כמו ההד הקודם (כיול: rms של הערוץ הרטוב); הדעיכה — dB לשנייה

/* ההד של האולם: הדים ראשונים (11/19/27/41 מ"ש, כמו קודם) ורשת השהיות עם דעיכה אחידה וצלילים גבוהים שדועכים מהר יותר */
function hall(off) {
  const inp = off.createGain(), sp = off.createChannelSplitter(2), mg = off.createChannelMerger(2), out = off.createGain();
  inp.channelCountMode = 'explicit'; inp.channelCount = 2; inp.connect(sp); mg.connect(out);
  const g = (v, d, o = 0, i = 0) => { const n = off.createGain(); n.gain.value = v; n.connect(d, o, i); return n; };
  const dl = (s) => { const d = off.createDelay(0.2); d.delayTime.value = s; return d; };
  for (const [ms, v] of [[11, 0.5], [19, 0.35], [27, 0.3], [41, 0.22]]) for (const ch of [0, 1]) { const d = dl((ms / 1000) * (ch ? 1.07 : 1)); sp.connect(d, ch); d.connect(g(v * 0.42 * (ch ? -1 : 1), mg, 0, ch)); }
  // מטריצת Householder: כל קו מקבל את עצמו פחות רבע מהסכום — מערבב בלי להגביר
  const sum = off.createGain(); sum.gain.value = -2 / FDN.length;
  FDN.forEach((ms, i) => {
    const d = dl(ms / 1000), lp = kr(off.createBiquadFilter()), fb = g(Math.pow(10, (-DB_S * ms) / 1000 / 20), d);
    lp.type = 'lowpass'; lp.frequency.value = 6800; lp.Q.value = -3;
    sp.connect(d, i % 2); d.connect(lp); lp.connect(fb); lp.connect(sum); sum.connect(fb);
    lp.connect(g(FDN_GAIN * (i % 4 < 2 ? 1 : -1), mg, 0, i % 2)); lp.connect(g(FDN_GAIN * 0.35 * (i % 3 ? 1 : -1), mg, 0, (i + 1) % 2));
  });
  return { inp, out };
}

export function createRenderer(o = {}) {
  const st = { renders: 0, renderMs: 0, schedMs: 0, maxSliceMs: 0, starved: 0, over8: 0 };
  /* פרוסות זמן ב-thread הראשי: מחכים לזמן פנוי בין פריימים (requestIdleCallback, עד 200 מ"ש), ובכל פרוסה עובדים לפי הזמן הפנוי
     (2–6 מ"ש, ובדיקה אחרי כל תו — כדי שלא יעברו 8; ברירת מחדל 3). אם ה-thread "חנוק" (עברו > 120 מ"ש בין פרוסות — פריימים כבדים מאוד) — פרוסה של עד 20 מ"ש,
     ובלי לחכות לזמן פנוי שלא יגיע (תור רגיל), כדי שהמוזיקה לא תאחר; > 300 מ"ש — עד 50 מ"ש (פחות מעשירית מפריים כזה). */
  const hasIdle = typeof requestIdleCallback === 'function';
  const yieldNow = (soon) => new Promise((r) => (hasIdle && !soon ? requestIdleCallback((d) => r(d), { timeout: 200 }) : setTimeout(() => r(null), 0)));
  let starved = false;                                              // משותף לכל הפרוסות: ה-thread חנוק עכשיו
  function slicer() {
    let t0 = performance.now(), budget = starved ? 20 : SLICE_MS;
    const stop = () => { const d = performance.now() - t0; st.schedMs += d; if (starved) st.starved++; else { if (d > st.maxSliceMs) st.maxSliceMs = d; if (d > 8) st.over8++; } };
    return {
      begin() { t0 = performance.now(); },                         // אחרי המתנה לרינדור — מודדים מחדש
      async check() {
        if (performance.now() - t0 < budget) return;
        stop(); const tEnd = performance.now(), d = await yieldNow(starved), gap = performance.now() - tEnd;
        starved = gap > (starved ? 60 : 120); budget = starved ? (gap > 300 ? 50 : 20) : d && !d.didTimeout ? Math.max(2, Math.min(6, d.timeRemaining() - 1)) : SLICE_MS;
        t0 = performance.now();
      },
      end: stop,
    };
  }
  /* הרעשים של המלחין — אותו מתכון כמו fxBuild שב-composer.js, פעם אחת, בפרוסות */
  let fxP = null;
  function buildFx() {
    if (fxP) return fxP;
    fxP = (async () => {
      const mk = new OfflineAudioContext(1, 128, SR), m = SR * 3, noise = mk.createBuffer(1, m, SR), white = mk.createBuffer(1, m, SR), pd = noise.getChannelData(0), wd = white.getChannelData(0), R = Math.random;
      const sl = slicer(); let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < m; i++) {
        const w = R() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526;
        pd[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16; wd[i] = R() * 2 - 1;
        if ((i & 2047) === 2047) await sl.check();
      }
      sl.end(); return { ir: null, noise, white };
    })();
    return fxP;
  }
  async function renderNow(ev, a, b) {
    const fx = await buildFx(), len = b - a + TAIL, off = new OfflineAudioContext(2, Math.ceil(len * SR), SR), sl = slicer();
    const h = hall(off), tone = kr(off.createBiquadFilter()), wet = off.createGain();
    tone.type = 'peaking'; tone.frequency.value = 3200; tone.Q.value = 0.8; tone.gain.value = -3.5; h.out.connect(tone); tone.connect(wet);
    wet.gain.value = WET; wet.gain.setValueAtTime(WET, len - 0.5); wet.gain.linearRampToValueAtTime(0, len - 0.02); wet.connect(off.destination);
    await sl.check();
    const C = createComposer(off, { dest: off.destination, vol: VOL, revOut: h.inp });
    C.ensure(); C.setFx(fx); const S = C.session();
    await sl.check();   // אחרי הכנת המלחין — התווים מתחילים בפרוסה חדשה אם צריך
    let i = 0, hi = ev.length; while (i < hi) { const m = (i + hi) >> 1; if (ev[m].t < a) i = m + 1; else hi = m; }
    const feed = async (to) => {                                    // התווים שמתחילים לפני to
      for (; i < ev.length && ev[i].t < to; i++) {
        const e = ev[i];
        if (e.k === 'n') { const f = C.INST[e.i]; if (f) try { f(e.t - a + LEAD, e.m, e.d, e.v, S.mus, e.o || {}); } catch (x) { /* תו פגום — מדלגים */ } }
        await sl.check();   // אחרי כל תו — לכל היותר תו אחד מעבר לתקציב (תו של כלי כבד: עד ~1 מ"ש)
      }
    };
    const inc = typeof off.suspend === 'function', step = starved ? STEP * 2 : STEP;   // חנוק — פחות סיבובים דרך ה-thread הראשי
    await feed(inc ? Math.min(b, a + step) : b);
    if (inc) for (let t = step; t < b - a; t += step) off.suspend(t).then(async () => { sl.begin(); try { await feed(Math.min(b, a + t + step)); } finally { sl.end(); off.resume(); } }).catch((e) => o.onError && o.onError(e));
    sl.end();
    const r0 = performance.now(), buf = await off.startRendering();
    st.renders++; st.renderMs += performance.now() - r0;
    return buf;
  }
  /** האירועים של שיר שלם, חלק־חלק (cue אחרי cue) — בבת אחת זה 5–7 מ"ש בריצה הראשונה, ובמחשב חלש פי 3 */
  async function events(planner, spec) {
    const cues = spec.cues || [], sl = slicer(); let ev = planner.build({ ...spec, cues: [] });
    for (const c of cues) { await sl.check(); ev = ev.concat(planner.build({ cues: [c] })); }
    ev.sort((x, y) => x.t - y.t); sl.end();
    return ev;
  }
  let chain = Promise.resolve();
  /** render(events, a, b) → AudioBuffer: LEAD שנ׳ שקט, הקטע [a, b), ו-TAIL שנ׳ של שחרור והד (חופף לקטע הבא) */
  function render(ev, a, b) { const p = chain.then(() => renderNow(ev, a, b)); chain = p.catch(() => {}); return p; }

  /** ניגון של spec שלם בקטעים מוכנים (מוזיקה של מקום) — מתחיל מהמקום שבו השעון כבר נמצא (מסונכרן לרגע הקריאה). → {stop()} */
  function playSpec(ac, dest, spec, len) {
    const T0 = ac.currentTime + 0.05, srcs = new Set(); let dead = false;
    (async () => {
      const ev = await events(createComposer(null), spec);
      for (let a = 0, n = 0; a < len && !dead; n++) {
        const b = Math.min(len, a + (n ? 12 : 4)), buf = await render(ev, a, b); if (dead) return;
        const g = ac.createGain(), s = ac.createBufferSource(), now = ac.currentTime, at = T0 + a - LEAD, late = Math.max(0, now + 0.02 - at);
        s.buffer = buf; s.connect(g); g.connect(dest);
        if (late > 0) { g.gain.setValueAtTime(0, now + 0.02); g.gain.linearRampToValueAtTime(1, now + 0.2); }
        if (late < buf.duration) { s.start(Math.max(at, now + 0.02), late); srcs.add(s); s.onended = () => { srcs.delete(s); try { g[DC](); } catch (e) { /* */ } }; }
        a = b;
        while (!dead && T0 + a - ac.currentTime > 14) await new Promise((r) => setTimeout(r, 500));
      }
    })().catch((e) => o.onError && o.onError(e));
    return { stop() { dead = true; for (const s of srcs) try { s.stop(); } catch (e) { /* */ } } };
  }
  return { render, events, playSpec, stats: st };
}
