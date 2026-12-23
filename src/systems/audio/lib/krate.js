/* ===== src/systems/audio/lib/krate.js — פרמטרים בקצב k (סבב 4, r4-audio-cuts) =====
   ברירת המחדל של WebAudio היא קצב a: ערך חדש לכל דגימה (48,000 בשנייה) לכל פרמטר שזז. קצב k — ערך אחד לכל 128 דגימות (375 בשנייה) —
   נשמע אותו דבר בתדרים, במסננים ובמיקום (לא בעוצמות: שם נשאר a, כדי שלא יהיו "מדרגות"), ועולה חצי ופחות מזה.
   kr(node) — על מתנד / מסנן / פאנר מיד אחרי היצירה. ===== */
const KEYS = ['frequency', 'detune', 'Q', 'gain', 'pan'];
export function kr(node) {
  for (const k of KEYS) { const p = node[k]; if (p && p.automationRate === 'a-rate') try { p.automationRate = 'k-rate'; } catch (e) { /* דפדפן ישן — נשאר a */ } }
  return node;
}
