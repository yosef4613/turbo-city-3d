// הפה והקצב של הדיבור — מהטקסט ומשך השורה (audio:voice-start נותן duration אמיתי, גם להקלטה).
// אין במערכת השמע קריאה זולה לעוצמת הקול הרגעית (ה-AnalyserNode של ערוץ הקול פנימי; נחשף רק ב-snapshot שלם),
// לכן: ציר זמן של הברות שנבנה פעם אחת בתחילת השורה — אותיות גרוניות ותנועות פותחות, ב/מ/פ סוגרות שפתיים,
// ו/י מצרות, רווח = ירידה קצרה, פיסוק = הפסקה. אם אי פעם ייחשף audio.voiceLevel() (0..1) — הוא מכפיל את המעטפת (level).
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const MAX = 512;
const LIPS = 'במפ', OPEN = 'אהחעc', NARROW = 'וי', FINALS = { 'ם': 'מ', 'ף': 'פ' };
const LONG = '.!?…', SHORT = ',;:—–-';

export function createSpeech() {
  const T = new Float32Array(MAX), V = new Float32Array(MAX), S = new Float32Array(MAX); // זמן, פתיחה, הדגשה
  let n = 0, i = 0, t = 0, dur = 0, on = false, m = 0, stress = 0, gap = true, q = false, ex = false;
  const push = (tt, v, s) => { if (n < MAX) { T[n] = tt; V[n] = v; S[n] = s; n++; } };
  return {
    // תחילת שורה. בלי טקסט — פטפוט כללי באורך sec
    say(text, sec) {
      const s = String(text || '').replace(/[\u0591-\u05C7"'״׳]/g, '') || 'אבל מה שאמרתי לך, זה בדיוק מה שצריך לעשות עכשיו';
      n = 0; i = 0; t = 0; on = true; m = 0;
      q = /\?\s*$/.test(s); ex = /!\s*$/.test(s);
      push(0, 0, 0);
      let u = 0.6, words = 0; // יחידות זמן; מנורמלות למשך השורה
      for (let k = 0; k < s.length; k++) {
        let c = s[k]; c = FINALS[c] || c;
        if (LONG.includes(c)) { push(u + 0.3, 0, 0); u += 5.5; push(u, 0, 0); continue; }
        if (SHORT.includes(c)) { push(u + 0.3, 0.02, 0); u += 2.6; push(u, 0.02, 0); continue; }
        if (c === ' ' || c === '\n') { words++; push(u + 0.25, 0.14, 0); u += 0.55; continue; }
        const h = ((k * 7919 + c.charCodeAt(0) * 104729) % 97) / 97;
        const first = k === 0 || s[k - 1] === ' ';
        const st = first && (words % 3 === 0 || h > 0.75) ? 1 : 0; // הדגשה בערך כל שלוש מילים
        if (LIPS.includes(c)) { push(u + 0.35, 0, 0); push(u + 0.95, 0.5 + 0.35 * h, st); u += 1.25; }
        else if (OPEN.includes(c)) { push(u + 0.5, 0.72 + 0.28 * h, st); u += 1.15; }
        else if (NARROW.includes(c)) { push(u + 0.4, 0.3 + 0.12 * h, 0); u += 0.8; }
        else if (c >= '0' && c <= '9') { push(u + 0.6, 0.7, st); push(u + 1.4, 0.2, 0); push(u + 2.1, 0.6, 0); u += 2.8; }
        else { push(u + 0.25, 0.16, 0); push(u + 0.75, 0.42 + 0.35 * h, st); u += 1.05; }
      }
      // הפיסוק האחרון לא מאריך את השורה: הדיבור נגמר מעט לפני סוף הקול
      dur = sec > 0.2 ? sec : Math.max(1.2, u * 0.075);
      let end = 0; for (let k = n - 1; k >= 0; k--) if (V[k] > 0.1) { end = T[k] + 0.6; break; }
      const f = Math.max(0.3, dur - 0.18) / Math.max(1, end);
      for (let k = 0; k < n; k++) T[k] = T[k] * f + 0.04;
      push(dur, 0, 0);
    },
    stop() { on = false; },
    // level — עוצמה רגעית מבחוץ (0..1) אם יש; אחרת undefined
    update(dt, level) {
      let v = 0; gap = true;
      if (on) {
        t += dt;
        while (i < n - 1 && T[i + 1] <= t) { i++; if (S[i] > 0) stress = 1; }
        if (i < n - 1) {
          const a = clamp((t - T[i]) / Math.max(1e-3, T[i + 1] - T[i]), 0, 1), e = a * a * (3 - 2 * a);
          v = V[i] + (V[i + 1] - V[i]) * e;
          gap = V[i] < 0.03 && V[i + 1] < 0.03;
        }
        if (t >= dur + 0.05) on = false;
        if (level !== undefined && Number.isFinite(level)) v *= clamp(0.35 + level * 1.3, 0, 1.2);
      }
      m += (v - m) * (1 - Math.exp(-dt * (v < m ? 30 : 24)));
      stress = Math.max(0, stress - dt * 2.6);
    },
    mouth: () => m, stress: () => stress, pause: () => gap, active: () => on, time: () => t, duration: () => dur,
    question: () => q && on && t > dur * 0.55, exclaim: () => ex && on,
  };
}
