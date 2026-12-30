// מדידת העוצמה של הקלטה — חישוב טהור (רץ ב-Worker: core/interior_jobs.js 'audio.gain', ובניגון עצמו אם ה-Worker לא הספיק)
/* עוצמה אחידה בין ההקלטות (פער של 12 dB בין דמויות — ביקורת שמע, סבב 4): הדיבור עצמו מובא לכ-‎-16 dB, בלי לקטום */
const TARGET_RMS = 0.158;
export function loudnessGain(buf) {
  if (buf.__gain) return buf.__gain;
  const d = buf.getChannelData(0), W = Math.max(8, Math.round(buf.sampleRate * 0.01)), e = [];
  let peak = 0;
  for (let i = 0; i + W <= d.length; i += W) { let s = 0, k = 0; for (let j = i; j < i + W; j += 4) { const x = d[j], a = Math.abs(x); s += x * x; k++; if (a > peak) peak = a; } e.push(s / k); }
  const q = e.slice().sort((a, b) => a - b)[Math.floor(e.length * 0.8)] || 0, act = e.filter((x) => x > q * 0.02);
  const rms = Math.sqrt(act.reduce((s, x) => s + x, 0) / (act.length || 1));
  return (buf.__gain = rms > 0.005 ? Math.max(0.7, Math.min(TARGET_RMS / rms, peak > 0 ? 1 / peak : 2, 2)) : 1);
}
