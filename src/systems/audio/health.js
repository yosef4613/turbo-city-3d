/* ===== src/systems/audio/health.js — בריאות השמע: המאגר, ההקשר, וירידה חיננית (סבב 4, r4-audio-cuts) =====
   1. המאגר (latencyHint): מתחילים ב-START. אם בביקור הקודם המאגר התרוקן שוב ושוב — הביקור הבא מתחיל במאגר גדול יותר (נשמר ב-storage 'audioBuf').
      את המאגר אי אפשר לשנות בהקשר קיים, ולכן בזמן המשחק התגובה היא ירידה חיננית (3).
   2. ההקשר: suspended / interrupted (החלפת רמקול או אוזניות, שינה, חלון אחר שתפס את הכרטיס) — חוזרים לבד, לא רק בלחיצה.
   3. ירידה חיננית: מדד הריקון של הדפדפן (AudioContext.playbackStats) נבדק פעם בשנייה. התרוקן — יורדים רמה מיד (פחות קולות אפקטים ומנועים);
      20 שנ׳ נקיות — עולים רמה. כל ירידה חוזרת מאריכה את ההמתנה לעלייה (עד 3 דק׳), כדי לא להתנדנד.
   בלי playbackStats (דפדפן ישן) — 1 ו-2 בלבד. ===== */
const HINTS = ['interactive', 0.04, 0.08, 0.14], START = 1;
const CHECK_MS = 1000, UP_MS = 20000;

export function createHealth(o) {
  // o: { store (ctx.storage), warn, emit, apply(level) }
  const saved = (() => { try { return o.store.get('audioBuf') || {}; } catch (e) { return {}; } })();
  let buf = Number.isInteger(saved.buf) ? Math.max(0, Math.min(HINTS.length - 1, saved.buf)) : START;
  let ac = null, level = 0, last = null, lastT = 0, cleanT = 0, upMs = UP_MS, wakeT = -1e9, bad = 0, noted = false;
  const st = { underruns: 0, underrunMs: 0, wakes: 0, peakLevel: 0, states: [] };
  const read = () => { const s = ac && ac.playbackStats; return s && Number.isFinite(s.underrunEvents) ? [s.underrunEvents, s.underrunDuration * 1000] : null; };
  const save = (n) => { try { o.store.set('audioBuf', { buf: n }); } catch (e) { /* אחסון לא זמין */ } };

  function setLevel(n) {
    n = Math.max(0, Math.min(3, n)); if (n === level) return;
    level = n; st.peakLevel = Math.max(st.peakLevel, n);
    try { o.apply(n); } catch (e) { o.warn(e); }
  }
  function wake() {
    if (!ac || document.hidden || ac.state === 'running' || ac.state === 'closed') return;
    wakeT = performance.now(); st.wakes++;
    ac.resume().catch(() => {});
  }
  return {
    hint: () => HINTS[buf],
    wake,
    attach(ctx) {
      ac = ctx; last = null; lastT = cleanT = performance.now();
      ac.addEventListener('statechange', () => { st.states.push(ac.state); if (st.states.length > 12) st.states.shift(); if (ac.state !== 'running') setTimeout(wake, 250); });
      // ההתקן נעלם או נכשל — הדפדפן משהה את ההקשר; wake מנסה שוב (tick) עד שיש התקן
      ac.addEventListener('error', () => { st.states.push('error'); setTimeout(wake, 500); });
    },
    /** מה-pump (10 פעמים בשנייה) */
    tick() {
      if (!ac) return;
      const now = performance.now();
      if (now - lastT < CHECK_MS) return;
      lastT = now;
      if (ac.state !== 'running') { if (now - wakeT > 2000) wake(); last = null; cleanT = now; return; }
      const r = read(); if (!r) return;
      if (!last) { last = r; cleanT = now; return; }                // הבדיקה הראשונה אחרי פתיחה / חזרה — הריקון של ההתחלה לא נספר
      const n = r[0] - last[0], ms = r[1] - last[1]; last = r;
      if (n > 0) {
        st.underruns += n; st.underrunMs += ms; bad++; cleanT = now;
        if (level > 0) upMs = Math.min(180000, upMs * 1.6);
        setLevel(level + 1);
        // שלוש שניות שונות עם ריקון באותו ביקור — הביקור הבא עם מאגר גדול יותר
        if (bad === 3 && !noted && buf < HINTS.length - 1) { noted = true; save(buf + 1); }
      } else if (level > 0 && now - cleanT > upMs) { cleanT = now; setLevel(level - 1); }
    },
    state: () => ({ hint: HINTS[buf], base: ac ? Math.round(ac.baseLatency * 1000) : 0, out: ac && ac.outputLatency ? Math.round(ac.outputLatency * 1000) : 0, level, peakLevel: st.peakLevel,
      underruns: st.underruns, underrunMs: Math.round(st.underrunMs), wakes: st.wakes, states: st.states.slice(), measured: !!read() }),
  };
}
