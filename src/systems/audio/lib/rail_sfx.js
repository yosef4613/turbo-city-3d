// צלילי הרכבות (r7-trains): סינתזה בלבד, בלי קבצים. אותה חתימה כמו sfxlib: ONE(c, out, t, p) → זמן הסוף · LOOP(c, out, p) → { set, stop }.
// נרשמים ב-sfxlib.js (Object.assign), ולכן עוברים באותו מיקסר, עם מרחק ומיקום.
export function railSfx({ noise, osc, filt, gn, env, lfo, bell, stopAll, V, rr }) {
  const ONE = {
    /** בלימה: חריקת גלגל על פס (שני צלילים שיורדים לאט) ונשיפה של אוויר בסוף */
    trainBrake(c, o, t, p) {
      const v = V(p), d = (p && p.d) || 3.2, bp = filt(c, 'bandpass', 2600, 6, o), g = env(c, bp, t, 0.5, 0.05 * v, d * 0.6, d * 0.5);
      for (const f of [2320, 2710]) { const s = osc(c, 'sawtooth', f, t, t + d + 0.4, g); s.frequency.linearRampToValueAtTime(f * 0.93, t + d); lfo(c, 6 + rr(0, 2), 22, s.frequency, 'sine', t).stop(t + d + 0.4); }
      noise(c, 'pink', t, t + d + 0.3, env(c, filt(c, 'bandpass', 900, 0.8, o), t, 0.4, 0.1 * v, d * 0.6, d * 0.5));
      noise(c, 'white', t + d, t + d + 1.1, env(c, filt(c, 'highpass', 2400, 0.6, o), t + d, 0.01, 0.16 * v, 0.1, 0.7)); return t + d + 1.2;
    },
    /** הדלתות נפתחות: שני צלילי מרימבה ונשיפה · נסגרות: צפצוף מהיר ואז טריקה רכה */
    trainOpen(c, o, t, p) { const v = V(p); bell(c, o, t, 660, 0.09 * v, 0.3); bell(c, o, t + 0.22, 880, 0.09 * v, 0.4); noise(c, 'white', t + 0.1, t + 1.3, env(c, filt(c, 'bandpass', 3200, 0.8, o), t + 0.1, 0.05, 0.1 * v, 0.7, 0.3)); return t + 1.5; },
    trainClose(c, o, t, p) {
      const v = V(p); for (let i = 0; i < 5; i++) osc(c, 'square', 1180, t + i * 0.17, t + i * 0.17 + 0.09, env(c, filt(c, 'lowpass', 2600, 0.7, o), t + i * 0.17, 0.004, 0.03 * v, 0.06, 0.02));
      noise(c, 'white', t + 0.7, t + 1.7, env(c, filt(c, 'bandpass', 2800, 0.8, o), t + 0.7, 0.05, 0.09 * v, 0.6, 0.2)); noise(c, 'brown', t + 1.62, t + 1.9, env(c, filt(c, 'lowpass', 220, 0.8, o), t + 1.62, 0.003, 0.7 * v, 0.03, 0.14)); return t + 1.95;
    },
    /** משרוקית קיטור: אקורד של צינורות עם אוויר, עולה ויורדת בסוף */
    steamWhistle(c, o, t, p) {
      const v = V(p), d = (p && p.d) || 1.5, g = env(c, filt(c, 'lowpass', 4200, 0.7, o), t, 0.12, 0.055 * v, d, 0.4);
      for (const f of [523, 622, 784, 932]) { const s = osc(c, 'triangle', f * 0.94, t, t + d + 0.7, g); s.frequency.linearRampToValueAtTime(f, t + 0.16); s.frequency.setValueAtTime(f, t + d); s.frequency.linearRampToValueAtTime(f * 0.9, t + d + 0.4); lfo(c, 5.2, f * 0.006, s.frequency, 'sine', t).stop(t + d + 0.7); }
      noise(c, 'white', t, t + d + 0.6, env(c, filt(c, 'bandpass', 2600, 0.9, o), t, 0.06, 0.05 * v, d, 0.35)); return t + d + 0.8;
    },
    /** צופר דיזל נמוך */
    dieselHorn(c, o, t, p) { const v = V(p), d = (p && p.d) || 1.5, g = env(c, filt(c, 'lowpass', 1500, 0.8, o), t, 0.06, 0.1 * v, d, 0.3); for (const f of [233, 277, 349, 415]) osc(c, 'sawtooth', f * rr(0.996, 1.004), t, t + d + 0.5, g); return t + d + 0.5; },
  };
  const LOOP = {
    /** נשיפות הקיטור (צ'וף־צ'וף): ארבע לכל סיבוב גלגל. ‏p.ms — מהירות */
    steam(c, o, p) {
      const t = c.currentTime, bp = filt(c, 'bandpass', 620, 0.8, o), am = gn(c, 0, bp), n = noise(c, 'pink', t, 0, am), k = gn(c, 0, am.gain), l = osc(c, 'sawtooth', 2, t, 0, k), hs = gn(c, 0, filt(c, 'highpass', 3000, 0.6, o)), h = noise(c, 'white', t, 0, hs);
      return { set(q, tt) { const ms = Math.max(0, q.ms || 0), v = V(q), a = ms > 0.4 ? 0.34 * v : 0; l.frequency.setTargetAtTime(Math.max(0.6, ms / 1.35), tt, 0.15); am.gain.setTargetAtTime(a * 0.5, tt, 0.15); k.gain.setTargetAtTime(-a * 0.5, tt, 0.15); bp.frequency.setTargetAtTime(520 + ms * 26, tt, 0.3); hs.gain.setTargetAtTime(v * (ms > 0.4 ? 0.012 : 0.045), tt, 0.4); }, stop(tt) { stopAll([n, l, h], tt); } };
    },
    /** מנוע דיזל של קטר: פעימה נמוכה ומגדש שעולה עם המהירות */
    diesel(c, o, p) {
      const t = c.currentTime, lp = filt(c, 'lowpass', 240, 0.8, o), g = gn(c, 0, lp), a = osc(c, 'sawtooth', 31, t, 0, g), b = osc(c, 'square', 46.5, t, 0, g), wg = gn(c, 0, o), w = osc(c, 'sine', 900, t, 0, wg), ng = gn(c, 0, filt(c, 'lowpass', 500, 0.6, o)), n = noise(c, 'brown', t, 0, ng);
      return { set(q, tt) { const s = Math.min(1, Math.max(0, q.ms || 0) / 12), v = V(q), f = 29 + s * 26; a.frequency.setTargetAtTime(f, tt, 0.5); b.frequency.setTargetAtTime(f * 1.5, tt, 0.5); g.gain.setTargetAtTime(v * (0.085 + 0.055 * s), tt, 0.3); w.frequency.setTargetAtTime(760 + s * 900, tt, 0.6); wg.gain.setTargetAtTime(v * 0.006 * (0.4 + s), tt, 0.4); ng.gain.setTargetAtTime(v * 0.12, tt, 0.3); }, stop(tt) { stopAll([a, b, w, n], tt); } };
    },
  };
  return { ONE, LOOP };
}
