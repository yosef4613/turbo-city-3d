/* ===== src/systems/audio/seq.js — נגן של תוכנית מדוברת: רצף קטעים מוקלטים (פודקאסט, פינה, שיחה, מהדורה) — r8 =====
   - כל קטע נאמר דרך voices.say בערוץ הרדיו (o.say), עם ההקלטה עצמה (buf) — נטענת בלי מטמון (o.load), והקטע הבא נטען מראש.
   - עצירה והמשך (pause / resume) — מאותה נקודה (פחות שנייה): מבזק, יציאה מהרכב, החלפת תחנה. ההמשך — say עם offset.
   - שיחה נכנסת (o.busy) קוטעת את הקטע (voices מפסיק את ערוץ הרדיו) — מחכים לסוף השיחה וממשיכים מאותה נקודה (פחות שנייה וחצי).
   - בלי שמע (בדיקות ?test, אין WebAudio) — "שקט": אותו רצף, לפי זמן משוער לכל קטע (o.est), בלי הקלטה.
   - קטע שלא נטען / לא התחיל — end('fail'); הכול נאמר — end('done'). ===== */

/**
 * createSeq(o) — o: { audio() → יש שמע (צריך הקלטות), now(audio) → שניות (שעון השמע / שעון המשחק), load(part) → Promise<AudioBuffer|null>,
 *   est(part) → שניות (בלי שמע), say(part, offset, dur) → voiceId | null, stopVoice(id), busy() → שיחה / משימה מדברת, onEnd(why), onPart(part, i) }
 * part: { key, text, char, … } (buf נשמר עליו בזמן הנגינה)
 */
export function createSeq(o) {
  const S = { parts: null, i: 0, off: 0, voice: null, started: null, dur: 0, until: 0, wait0: 0, audio: false, paused: false, call: null, gen: 0, loading: null };
  const now = () => o.now(S.audio);

  function end(why) {
    const parts = S.parts; if (!parts) return;
    S.parts = null; S.voice = null; S.paused = false; S.call = null; S.gen++;
    for (const p of parts) p.buf = null;                          // ההקלטות הגדולות — משתחררות
    o.onEnd && o.onEnd(why);
  }
  function load(p) {
    if (p.buf || p.loading) return p.loading || Promise.resolve(p.buf);
    p.loading = Promise.resolve().then(() => o.load(p)).catch(() => null).then((b) => { p.loading = null; if (b) p.buf = b; return b; });
    return p.loading;
  }
  function startPart() {
    if (!S.parts) return;
    const p = S.parts[S.i];
    if (!p) { end('done'); return; }
    S.audio = !!o.audio();
    S.voice = null; S.started = null;
    if (S.audio && !p.buf) {
      const g = S.gen;
      S.loading = p;
      load(p).then((b) => { if (g !== S.gen || !S.parts || S.paused) return; S.loading = null; if (!b) { end('fail'); return; } startPart(); });
      return;
    }
    S.loading = null;
    const full = S.audio ? p.buf.duration : Math.max(0.5, +o.est(p) || 1);
    const off = Math.max(0, Math.min(S.off, full - 0.5));
    S.off = off; S.dur = full;
    let v = null;
    try { v = o.say(p, off, full - off); } catch (e) { v = null; }
    if (!v) { end('fail'); return; }
    S.voice = v; S.wait0 = now();
    S.until = S.wait0 + 3 + (full - off) * 1.3 + 2;               // ההקלטה מתחילה (voice-start) — ואז לפי האורך האמיתי
    if (S.audio && S.parts[S.i + 1]) load(S.parts[S.i + 1]);      // הקטע הבא — מראש
    o.onPart && o.onPart(p, S.i);
  }
  function nextPart() {
    if (!S.parts) return;
    const p = S.parts[S.i]; if (p) p.buf = null;
    S.i++; S.off = 0;
    startPart();
  }
  const posNow = () => S.off + (S.started != null ? Math.max(0, now() - S.started) : 0);

  return {
    /** parts — הקטעים; i0 / off — מאיפה להתחיל (המשך של פודקאסט שנעצר) */
    play(parts, i0, off) {
      if (S.parts) { const v = S.voice; S.voice = null; if (v) try { o.stopVoice(v); } catch (e) { /* */ } }
      S.gen++;
      S.parts = (parts || []).map((p) => ({ ...p, buf: null, loading: null }));
      S.i = Math.max(0, Math.min(S.parts.length, i0 | 0)); S.off = Math.max(0, +off || 0); S.paused = false; S.call = null;
      if (!S.parts.length) { S.parts = null; o.onEnd && o.onEnd('done'); return; }
      startPart();
    },
    /** עוצרים באמצע (מבזק / יציאה מהרכב / תחנה אחרת) — ממשיכים ב-resume מאותה נקודה, שנייה אחורה */
    pause() {
      if (!S.parts || S.paused) return false;
      const pos = S.call ? S.call.pos : posNow();
      S.paused = true; S.call = null;
      S.off = Math.max(0, pos - (S.voice && S.started != null ? 1 : 0));
      const v = S.voice; S.voice = null; S.started = null;
      if (v) try { o.stopVoice(v); } catch (e) { /* */ }
      return true;
    },
    resume() {
      if (!S.parts || !S.paused) return false;
      S.paused = false;
      startPart();
      return true;
    },
    /** עוצרים לגמרי (בלי onEnd) */
    stop() {
      if (!S.parts) return;
      const v = S.voice; S.voice = null;
      for (const p of S.parts) p.buf = null;
      S.parts = null; S.paused = false; S.call = null; S.gen++;
      if (v) try { o.stopVoice(v); } catch (e) { /* */ }
    },
    voiceStart(id, dur) {
      if (!id || id !== S.voice) return;
      S.started = now();
      if (dur > 0) S.until = S.started + dur + 2;
    },
    voiceEnd(id) {
      if (!id || id !== S.voice) return;
      const pos = posNow(), heard = S.started != null;
      S.voice = null; S.started = null;
      // שיחה נכנסת קטעה את הקטע באמצע — ממשיכים אחריה מאותה נקודה
      if (heard && o.busy() && pos < S.dur - 0.7) { S.call = { pos: Math.max(0, pos - 1.5) }; return; }
      nextPart();
    },
    /** כל ~250 מ"ש: סוף שיחה → המשך; קטע שלא התחיל / לא נגמר בזמן → הלאה */
    tick() {
      if (!S.parts || S.paused) return;
      if (S.call) { if (!o.busy()) { S.off = S.call.pos; S.call = null; startPart(); } return; }
      if (S.voice && now() > S.until) {
        if (S.started == null && o.busy() && now() - S.wait0 < 60) { S.until = now() + 1; return; }   // שיחה — הקטע מחכה לסופה
        const v = S.voice; S.voice = null;
        try { o.stopVoice(v); } catch (e) { /* */ }
        if (S.started == null) { end('fail'); return; }
        nextPart();
      }
    },
    get active() { return !!S.parts; },
    get paused() { return !!(S.parts && S.paused); },
    /** מתנגן עכשיו (הקול התחיל, לא בהמתנה לשיחה / לטעינה) */
    get playing() { return !!(S.parts && !S.paused && !S.call && S.voice && S.started != null); },
    /** המקום: הקטע והשנייה בתוכו */
    pos: () => (S.parts ? { i: S.i, t: Math.round((S.paused || S.call ? (S.call ? S.call.pos : S.off) : posNow()) * 10) / 10, n: S.parts.length, dur: Math.round(S.dur) } : null),
    state: () => ({ active: !!S.parts, paused: S.paused, call: !!S.call, i: S.i, n: S.parts ? S.parts.length : 0, voice: S.voice, started: S.started != null, loading: !!S.loading, audio: S.audio }),
  };
}
