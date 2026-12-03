/* ===== src/systems/audio/lib/voice.js — עותק של quarry/audio/voice.js. שינויים (סבב 2): o.vib (עומק הוויברטו), o.range (מרווח הגבהים, 6 = רגיל); DC מ-dc.js. ===== */
import { DC } from '../dc.js';
/* ===== quarry/audio/voice.js — "קול משחק" (PLAN סעיף 11, א׳) — חדש בטורבו סיטי 3D, סבב 1 =====
   כל דמות "מדברת" ברצף קצר של הברות מסונתזות (כמו במשחקים רבים), עם גובה, קצב וגוון משלה; הטקסט — על המסך.
   איך זה נעים ולא מעצבן: כל הברה 55–95 מ"ש עם התקפה ושחרור רכים, הגבהים — רק מסולם פנטטוני סביב הגובה של הדמות (אין צרימות),
   מסנני פורמנט של תנועות (א / ה / י / ו / ו) כדי שיישמע כמו דיבור ולא כמו צפצוף, ירידה קלה לאורך המשפט, עלייה בשאלה,
   הפסקות בפסיקים ובנקודות, ותקרה: עד 28 הברות לכל קריאה (משפט ארוך — "מדבר" רק את ההתחלה, והטקסט ממשיך על המסך).
   דטרמיניסטי: אותו טקסט ואותה דמות — אותה מנגינה. בלי קבצים ובלי קול הדפדפן.
   gameVoice(ctx, text, { pitch, rate, timbre, v, dest, at, maxSyl }) → { start, end, dur, syllables, stop() }
     pitch — גובה הבסיס בחצאי טונים ביחס ל-A3 (220 הרץ): 0 = 220, ‏+7 ≈ 330, ‏−5 ≈ 165; או מספר > 40 — הרץ ישירות
     rate — קצב (1 = רגיל; 1.3 מהר), timbre — 'soft' | 'warm' | 'bright' | 'reed' | 'bubble', v — עוצמה (0.5 ברירת מחדל), dest — ערוץ הקולות (bus.voice)
   VOICE_PRESETS — הקול של כל דמות מהסיפור (TURBO3D_STORY.md). ===== */

export const VOICE_PRESETS = {
  yosef: { he: 'יוסף יהודה', pitch: -3, rate: 1.0, timbre: 'warm' },
  mordechai: { he: 'מרדכי (השדרן)', pitch: -6, rate: 1.15, timbre: 'bright' },
  shuki: { he: 'שוקי', pitch: 2, rate: 1.35, timbre: 'bright' },
  shmuel: { he: 'שמואל', pitch: 4, rate: 1.2, timbre: 'bubble' },
  rivi: { he: 'ריבי', pitch: 9, rate: 1.15, timbre: 'soft' },
  shabtai: { he: 'שבתאי', pitch: -1, rate: .9, timbre: 'reed' },
  zeev: { he: 'זאב', pitch: -9, rate: .82, timbre: 'warm' },
  gideon: { he: 'גדעון ברק', pitch: -4, rate: 1.05, timbre: 'reed' },
  alon: { he: 'רס"ר אלון', pitch: -8, rate: .95, timbre: 'reed' },
  nachum: { he: 'קפטן נחום', pitch: -10, rate: .85, timbre: 'warm' },
  yaakov: { he: 'יעקב', pitch: -5, rate: 1.1, timbre: 'soft' },
  mayor: { he: 'ראש העיר', pitch: -2, rate: .95, timbre: 'bright' },
  yoni: { he: 'יוני', pitch: 6, rate: 1.25, timbre: 'soft' },
  // r8: אסתי מהשטח (רדיו), חני מהמוקד, מלכי מהשוק
  esti: { he: 'אסתי', pitch: 8, rate: 1.3, timbre: 'bright' },
  chani: { he: 'חני', pitch: 7, rate: 1.3, timbre: 'soft' },
  malki: { he: 'מלכי', pitch: 8, rate: 1.15, timbre: 'bubble' }
};

// הפורמנטים (הרץ) של חמש תנועות — ממוצע של דובר, מוזזים לפי הגובה
const VOW = [[730, 1090], [530, 1840], [300, 2300], [570, 840], [330, 1000]];
const PENTA = [-5, -3, 0, 2, 4];   // סולם פנטטוני סביב הגובה של הדמות (חצאי טונים)
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }

/** הטקסט → רשימת הברות: {k:'s', seed, stress} או {k:'p', d (שניות)} */
export function syllabify(text, maxSyl) {
  const out = []; let n = 0; maxSyl = maxSyl || 28;
  const words = String(text || '').split(/(\s+|[.,!?;:…־—-])/).filter(w => w && !/^\s+$/.test(w));
  for (const w of words) {
    if (n >= maxSyl) break;
    if (/^[.!?…]$/.test(w)) { out.push({ k: 'p', d: .26, end: w }); continue }
    if (/^[,;:־—-]$/.test(w)) { out.push({ k: 'p', d: .14 }); continue }
    const letters = w.replace(/[^\p{L}\p{N}]/gu, ''); if (!letters) continue;
    const cnt = Math.max(1, Math.min(4, Math.round(letters.length / 2.2)));
    for (let i = 0; i < cnt && n < maxSyl; i++, n++) out.push({ k: 's', seed: hash(letters + ':' + i), stress: i === cnt - 1 && cnt > 1, first: i === 0 });
    out.push({ k: 'p', d: .06 });
  }
  while (out.length && out[out.length - 1].k === 'p' && !out[out.length - 1].end) out.pop();
  return out;
}

export function gameVoice(ctx, text, o) {
  o = Object.assign({ pitch: 0, rate: 1, timbre: 'soft', v: .5 }, typeof o === 'string' ? VOICE_PRESETS[o] : o || {});
  const base = o.pitch > 40 ? o.pitch : 220 * Math.pow(2, o.pitch / 12), rate = Math.max(.5, Math.min(2, o.rate || 1));
  const T = { soft: { w: 'triangle', lp: 2400, f: .55 }, warm: { w: 'sawtooth', lp: 1700, f: .7 }, bright: { w: 'sawtooth', lp: 3200, f: .8 }, reed: { w: 'square', lp: 1900, f: .6 }, bubble: { w: 'sine', lp: 3000, f: .35, blip: 1 } }[o.timbre] || { w: 'triangle', lp: 2400, f: .55 };
  const S = syllabify(text, o.maxSyl), t0 = Math.max(ctx.currentTime + .02, o.at || 0), q = /\?\s*$/.test(String(text)), ex = /!\s*$/.test(String(text));
  // השרשרת: מקור → מסנן נמוך → שני פורמנטים במקביל + ישיר → עוצמה כללית → dest
  const out = ctx.createGain(); out.gain.value = (o.v == null ? .5 : o.v) * (ex ? 1.15 : 1) * .5; out.connect(o.dest || ctx.destination);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = T.lp; lp.Q.value = .5;
  const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), dry = ctx.createGain(), fg = ctx.createGain();
  f1.type = f2.type = 'bandpass'; f1.Q.value = 5; f2.Q.value = 7; dry.gain.value = 1 - T.f; fg.gain.value = T.f * 2.2;
  lp.connect(f1); lp.connect(f2); lp.connect(dry); f1.connect(fg); f2.connect(fg); fg.connect(out); dry.connect(out);
  const env = ctx.createGain(); env.gain.value = 0; env.connect(lp);
  const osc = ctx.createOscillator(); osc.type = T.w; osc.frequency.value = base; osc.connect(env);
  const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5.5; vg.gain.value = base * (o.vib != null ? o.vib : .012); vib.connect(vg); vg.connect(osc.frequency);
  let t = t0, k = 0; const syl = S.filter(s => s.k === 's').length; const fk = Math.pow(base / 220, .25);
  for (const s of S) {
    if (s.k === 'p') { t += s.d / rate; continue }
    const deg = PENTA[s.seed % 5];                                                          // מדרגה בסולם
    const decl = -2.2 * k / Math.max(1, syl - 1);                                            // ירידה לאורך המשפט
    const rise = q && k >= syl - 2 ? 4 + 3 * (k - (syl - 2)) : 0;                            // שאלה — עלייה בסוף
    const semi = deg * (o.range ? o.range / 6 : 1) + decl + rise + (s.stress ? 1.2 : 0), f = base * Math.pow(2, semi / 12);
    const d = (.055 + (s.seed >>> 7) % 5 * .009 + (s.stress ? .02 : 0)) / rate, a = .008, r = Math.min(.04, d * .45);
    osc.frequency.setTargetAtTime(f, t, .012); if (T.blip) { osc.frequency.setValueAtTime(f * 1.25, t); osc.frequency.exponentialRampToValueAtTime(f, t + d * .6) }
    const vw = VOW[(s.seed >>> 11) % 5]; f1.frequency.setTargetAtTime(vw[0] * fk, t, .01); f2.frequency.setTargetAtTime(vw[1] * fk, t, .01);
    const pk = s.stress ? 1 : .8;
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(pk, t + a); env.gain.setValueAtTime(pk, t + d - r); env.gain.linearRampToValueAtTime(0, t + d);
    t += d + .018 / rate; k++;
  }
  const end = t + .05; osc.start(t0); vib.start(t0); osc.stop(end + .05); vib.stop(end + .05);
  setTimeout(() => { try { out[DC]() } catch (e) { } }, (end - ctx.currentTime) * 1000 + 300);
  return { start: t0, end, dur: end - t0, syllables: syl, stop() { try { const n = ctx.currentTime; out.gain.cancelScheduledValues(n); out.gain.setTargetAtTime(0, n, .02); osc.stop(n + .1); vib.stop(n + .1) } catch (e) { } } };
}
