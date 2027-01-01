/* ===== src/systems/audio/sfx_more.js — צלילים נוספים לטורבו סיטי 3D (סבב 2) =====
   משלים את ספריית המחצבה (lib/sfxlib.js: 34 קצרים, 16 לולאות) למה שמשחק נהיגה צריך: מנוע עשיר עם הילוכים, חריקת צמיגים,
   ניטרו, החלפת הילוך, "פיצוצי" אגזוז, התנגשויות, נחיתה, צפירה, צלילי משימה ומשטרה, ורעש כוונון של רדיו.
   אותו פורמט בדיוק: ONE[שם](c, out, t, p) → זמן הסוף; LOOP[שם](c, out, p) → {set(p, t), stop(t)}. נרשמים לתוך ONE / LOOP של הספרייה
   (register), כך שהמערבל (lib/mixer.js) מכיר אותם. הכול סינתזה — בלי קבצים. ===== */
import { ONE, LOOP, noiseBuffers, mtof } from './lib/sfxlib.js';
import { kr } from './lib/krate.js';

const R = Math.random, rr = (a, b) => a + R() * (b - a), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const V = (p) => (p && p.v != null ? p.v : 1);
function noise(c, kind, t, end, dest, rate) {
  const s = c.createBufferSource(); s.buffer = noiseBuffers(c)[kind || 'white']; s.loop = true;
  if (rate) s.playbackRate.value = rate; s.connect(dest); s.start(t, R() * 2.5); if (end) s.stop(end); return s;
}
function osc(c, type, f, t, end, dest) { const o = kr(c.createOscillator()); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); if (end) o.stop(end); return o; }
function filt(c, type, f, q, dest) { const b = kr(c.createBiquadFilter()); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(dest); return b; }
function gn(c, v, dest) { const g = c.createGain(); g.gain.value = v; g.connect(dest); return g; }
function env(c, dest, t, a, peak, hold, rel) {
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a + hold, rel / 4); g.connect(dest); return g;
}
function shaper(c, k, dest) {
  const s = c.createWaveShaper(), n = 512, cu = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; cu[i] = Math.tanh(k * x) / Math.tanh(k); }
  s.curve = cu; s.connect(dest); return s;
}
function lfo(c, f, depth, param, type, t) { const o = kr(c.createOscillator()); o.type = type || 'sine'; o.frequency.value = f; const g = c.createGain(); g.gain.value = depth; o.connect(g); g.connect(param); o.start(t || c.currentTime); return o; }
const stopAll = (a, t) => { for (const s of a) try { s.stop(t); } catch (e) { /* כבר נעצר */ } };
/* מכה מתכתית: כמה תדרים לא הרמוניים שדועכים מהר (פח, דלת, פגוש) */
function metal(c, o, t, v, base, n, dec) {
  for (let i = 0; i < n; i++) {
    const f = base * (1 + i * 0.71 + R() * 0.4), g = c.createGain();
    g.gain.setValueAtTime(v * (1 - i / (n + 1)), t); g.gain.setTargetAtTime(0, t, (dec * (1 - i * 0.08)) / 4); g.connect(o);
    osc(c, i % 2 ? 'triangle' : 'sine', f, t, t + dec * 1.6, g);
  }
}
/* צליל פעמון רך (לצלילי משימה) */
function bell(c, o, t, f, v, dec) {
  for (const [k, a, tau] of [[1, 1, dec], [2.01, 0.3, dec * 0.5], [3.98, 0.1, dec * 0.25]]) {
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + 0.004); g.gain.setTargetAtTime(0, t + 0.005, tau / 4); g.connect(o);
    osc(c, 'sine', f * k, t, t + tau * 1.6 + 0.05, g);
  }
  return t + dec * 1.6;
}
/* "כלי נשיפה" מסונתז: שני מסורים מעט מכוונים זה מזה, מסנן שנפתח */
function brass(c, o, t, m, d, v) {
  const f = mtof(m), lp = filt(c, 'lowpass', f * 2, 0.8, o), g = env(c, lp, t, 0.04, v, d, 0.25);
  lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.linearRampToValueAtTime(f * 5, t + 0.08); lp.frequency.setTargetAtTime(f * 3, t + 0.1, 0.2);
  for (const det of [-6, 7]) { const q = osc(c, 'sawtooth', f, t, t + d + 0.5, g); q.detune.value = det; }
  return t + d + 0.5;
}

export const MORE_ONE = {
  /* מגדל השעון (r4-fortress): צלצול קצר ורך בשעה עגולה — ארבעה צלילים יורדים ופעימה נמוכה אחת */
  towerChime(c, o, t, p) {
    const v = V(p), lp = filt(c, 'lowpass', 2600, 0.5, o);
    [64, 60, 62, 55].forEach((m, i) => bell(c, lp, t + i * 0.72, mtof(m), 0.10 * v, 2.2));
    return bell(c, lp, t + 3.4, mtof(48), 0.15 * v, 3.6);
  },
  /* תקתוק המנגנון */
  clockTick(c, o, t, p) {
    noise(c, 'white', t, t + 0.05, env(c, filt(c, 'bandpass', 2100, 3, o), t, 0.001, 0.12 * V(p), 0.004, 0.02));
    metal(c, o, t, 0.012 * V(p), 900, 2, 0.08);
    return t + 0.12;
  },
  /* הנמל: צפצוף אזהרה של מנוף או מלגזה בתנועה, ומכולה שמונחת (מכה נמוכה ורחוקה וצלצול פח קצר) */
  portBeep(c, o, t, p) { const g = env(c, filt(c, 'lowpass', 2400, 0.7, o), t, 0.008, 0.05 * V(p), 0.26, 0.05), f = (p && p.f) || 1180; osc(c, 'square', f, t, t + 0.4, g); return t + 0.42; },
  boxDrop(c, o, t, p) {
    const v = V(p), s = osc(c, 'sine', 92, t, t + 0.6, env(c, o, t, 0.004, 0.42 * v, 0.05, 0.34)); s.frequency.exponentialRampToValueAtTime(44, t + 0.3);
    noise(c, 'brown', t, t + 0.4, env(c, filt(c, 'lowpass', 520, 0.8, o), t, 0.003, 0.5 * v, 0.03, 0.2)); metal(c, o, t + 0.01, 0.03 * v, 260, 4, 0.45);
    return t + 0.85;
  },
  /* ---------- הרכב ---------- */
  /* התנגשות חזקה: מכת גוף נמוכה, קריסת פח, ו(אם p.glass) זכוכית. p.v — עוצמה (≈ impulse/40) */
  crash(c, o, t, p) {
    const v = cl(V(p), 0.2, 1.6);
    const th = env(c, o, t, 0.002, 0.9 * v, 0.03, 0.35), s = osc(c, 'sine', 95, t, t + 0.6, th); s.frequency.exponentialRampToValueAtTime(38, t + 0.35);
    noise(c, 'brown', t, t + 0.5, env(c, filt(c, 'lowpass', 420, 0.7, o), t, 0.002, 1.1 * v, 0.04, 0.3));
    noise(c, 'white', t, t + 0.35, env(c, filt(c, 'bandpass', 2600, 0.9, o), t, 0.001, 0.32 * v, 0.02, 0.2));
    metal(c, o, t + 0.005, 0.07 * v, rr(260, 340), 6, 0.55);
    metal(c, o, t + rr(0.06, 0.12), 0.04 * v, rr(500, 700), 4, 0.3);
    if (p && p.glass) MORE_ONE.glass(c, o, t + 0.03, { v: v * 0.8 });
    return t + 1.1;
  },
  /* נגיעה קלה / פגוש בעמוד */
  crashLight(c, o, t, p) {
    const v = cl(V(p), 0.1, 1.2);
    const th = env(c, o, t, 0.002, 0.5 * v, 0.02, 0.18), s = osc(c, 'sine', 130, t, t + 0.3, th); s.frequency.exponentialRampToValueAtTime(60, t + 0.18);
    noise(c, 'pink', t, t + 0.2, env(c, filt(c, 'bandpass', 900, 0.8, o), t, 0.002, 0.35 * v, 0.015, 0.1));
    metal(c, o, t + 0.003, 0.035 * v, rr(380, 480), 4, 0.25);
    return t + 0.45;
  },
  /* זכוכית מתנפצת: רעש גבוה וחד, ואחריו "צלצולים" של רסיסים */
  glass(c, o, t, p) {
    const v = V(p);
    noise(c, 'white', t, t + 0.3, env(c, filt(c, 'highpass', 3200, 0.6, o), t, 0.001, 0.4 * v, 0.01, 0.15));
    for (let i = 0; i < 9; i++) {
      const tt = t + 0.01 + R() * 0.5, f = rr(3000, 7800), g = env(c, o, tt, 0.001, rr(0.02, 0.05) * v, 0.005, rr(0.08, 0.25));
      osc(c, 'sine', f, tt, tt + 0.35, g);
    }
    return t + 0.9;
  },
  /* החלפת הילוך: נקישה מכנית קצרה ו"טוק" נמוך */
  gearShift(c, o, t, p) {
    const v = V(p);
    noise(c, 'white', t, t + 0.03, env(c, filt(c, 'bandpass', 1500, 2.5, o), t, 0.001, 0.12 * v, 0.004, 0.02));
    const g = env(c, o, t + 0.01, 0.002, 0.1 * v, 0.02, 0.06); const s = osc(c, 'sine', 150, t + 0.01, t + 0.15, g); s.frequency.exponentialRampToValueAtTime(90, t + 0.08);
    return t + 0.16;
  },
  /* "פיצוצי" אגזוז כשעוזבים את הגז בסל"ד גבוה. p.n — כמה (1–4) */
  pop(c, o, t, p) {
    const v = V(p), n = (p && p.n) || 1 + Math.floor(R() * 3); let tt = t;
    for (let i = 0; i < n; i++) {
      const k = rr(0.7, 1.2);
      noise(c, 'white', tt, tt + 0.05, env(c, filt(c, 'lowpass', 1600 * k, 0.8, o), tt, 0.0008, 0.5 * v * k, 0.006, 0.04));
      const g = env(c, o, tt, 0.001, 0.35 * v, 0.01, 0.07), s = osc(c, 'sine', 110 * k, tt, tt + 0.12, g); s.frequency.exponentialRampToValueAtTime(50, tt + 0.08);
      tt += rr(0.05, 0.16);
    }
    return tt + 0.12;
  },
  /* שסתום טורבו: "פשששש" קצר */
  blowoff(c, o, t, p) {
    const v = V(p), bp = filt(c, 'bandpass', 3800, 1.4, o), g = env(c, bp, t, 0.01, 0.16 * v, 0.06, 0.35);
    bp.frequency.setValueAtTime(4200, t); bp.frequency.exponentialRampToValueAtTime(1500, t + 0.45); noise(c, 'white', t, t + 0.6, g);
    return t + 0.6;
  },
  /* צלצול טלפון לשיחה נכנסת: שני "טרררר" (רטט של 18 הרץ על שני צלילים), ~2.1 שנ׳ */
  phoneRing(c, o, t, p) {
    const v = V(p), lp = filt(c, 'lowpass', 3400, 0.7, o);
    for (let r = 0; r < 2; r++) {
      const t0 = t + r * 1.15, g = c.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.2 * v, t0 + 0.02); g.gain.setValueAtTime(0.2 * v, t0 + 0.8); g.gain.linearRampToValueAtTime(0, t0 + 0.86); g.connect(lp);
      const am = c.createGain(); am.gain.value = 0.5; am.connect(g); const l = lfo(c, 18, 0.5, am.gain, 'square', t0); l.stop(t0 + 0.9);
      osc(c, 'triangle', 1318, t0, t0 + 0.9, am); osc(c, 'triangle', 1568, t0, t0 + 0.9, am);
    }
    return t + 2.2;
  },
  /* הדלקת ניטרו: "ווווש" עולה ומכת לחץ נמוכה */
  nitroOn(c, o, t, p) {
    const v = V(p), bp = filt(c, 'bandpass', 500, 1.1, o), g = env(c, bp, t, 0.03, 0.5 * v, 0.25, 0.4);
    bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(3200, t + 0.45); noise(c, 'pink', t, t + 0.9, g);
    const b = env(c, o, t, 0.01, 0.5 * v, 0.05, 0.4), s = osc(c, 'sine', 70, t, t + 0.6, b); s.frequency.exponentialRampToValueAtTime(42, t + 0.4);
    return t + 0.9;
  },
  /* נחיתה אחרי קפיצה: מכת מתלים וחריקה קטנה. p.v לפי זמן האוויר */
  land(c, o, t, p) {
    const v = cl(V(p), 0.2, 1.4);
    const g = env(c, o, t, 0.002, 0.8 * v, 0.03, 0.25), s = osc(c, 'sine', 85, t, t + 0.45, g); s.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    noise(c, 'brown', t, t + 0.3, env(c, filt(c, 'lowpass', 300, 0.7, o), t, 0.002, 0.9 * v, 0.02, 0.18));
    metal(c, o, t + 0.02, 0.025 * v, 640, 3, 0.2);
    const sq = env(c, o, t + 0.08, 0.02, 0.012 * v, 0.08, 0.1), q = osc(c, 'triangle', 900, t + 0.08, t + 0.35, sq); q.frequency.linearRampToValueAtTime(700, t + 0.3);
    return t + 0.5;
  },
  /* פיצוץ (רכב שנהרס) */
  boom(c, o, t, p) {
    const v = V(p), g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.2 * v, t + 0.02); g.gain.setTargetAtTime(0, t + 0.1, 0.6); g.connect(o);
    const lp = filt(c, 'lowpass', 1200, 0.7, g); lp.frequency.setValueAtTime(1500, t); lp.frequency.exponentialRampToValueAtTime(140, t + 2); noise(c, 'brown', t, t + 3, lp);
    const sg = env(c, o, t, 0.005, 0.9 * v, 0.1, 1.2), s = osc(c, 'sine', 55, t, t + 2.5, sg); s.frequency.exponentialRampToValueAtTime(28, t + 1.5);
    for (let i = 0; i < 10; i++) { const tt = t + 0.2 + R() * 1.6; noise(c, 'white', tt, tt + 0.03, env(c, filt(c, 'bandpass', rr(1500, 4000), 1, o), tt, 0.001, rr(0.05, 0.15) * v, 0.004, 0.02)); }
    return t + 3;
  },
  /* נפילה גדולה למים */
  splashBig(c, o, t, p) {
    const v = V(p), e = ONE.splash(c, o, t, { v: v * 1.2 });
    noise(c, 'brown', t, t + 0.6, env(c, filt(c, 'lowpass', 220, 0.7, o), t, 0.005, 1 * v, 0.06, 0.4));
    ONE.splashSmall(c, o, t + 0.5, { v: v * 0.5 });
    return Math.max(e, t + 1.2);
  },
  /* רכב שחולף מהר (ווש) */
  whoosh(c, o, t, p) {
    const v = V(p), d = (p && p.d) || 0.8, bp = filt(c, 'bandpass', 600, 0.9, o), g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35 * v, t + d * 0.5); g.gain.linearRampToValueAtTime(0, t + d); g.connect(bp);
    bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(1800, t + d * 0.5); bp.frequency.exponentialRampToValueAtTime(400, t + d);
    noise(c, 'pink', t, t + d + 0.05, g); return t + d + 0.05;
  },
  /* ---------- משימות, משטרה, מירוצים ---------- */
  missionStart(c, o, t, p) {
    const v = V(p), lp = filt(c, 'lowpass', 4200, 0.7, o);
    [67, 71, 74, 79].forEach((m, i) => { const tt = t + i * 0.09, g = env(c, lp, tt, 0.006, 0.08 * v, 0.06, 0.4); osc(c, 'triangle', mtof(m), tt, tt + 0.7, g); });
    bell(c, o, t + 0.27, mtof(91), 0.03 * v, 0.9); return t + 1.3;
  },
  missionPass(c, o, t, p) {
    const v = V(p), lp = filt(c, 'lowpass', 5000, 0.7, o);
    brass(c, lp, t, 60, 0.16, 0.09 * v); brass(c, lp, t, 64, 0.16, 0.07 * v);
    brass(c, lp, t + 0.18, 67, 0.16, 0.09 * v); brass(c, lp, t + 0.18, 71, 0.16, 0.06 * v);
    for (const m of [60, 64, 67, 72]) brass(c, lp, t + 0.38, m, 0.9, 0.06 * v);
    bell(c, o, t + 0.38, mtof(84), 0.05 * v, 1.4); bell(c, o, t + 0.5, mtof(91), 0.03 * v, 1.2);
    noise(c, 'white', t + 0.38, t + 2, env(c, filt(c, 'highpass', 6000, 0.5, o), t + 0.38, 0.005, 0.05 * v, 0.1, 1.2));
    return t + 2.2;
  },
  missionFail(c, o, t, p) {
    const v = V(p), lp = filt(c, 'lowpass', 2200, 0.7, o);
    [[0, 67], [0.22, 63], [0.44, 58]].forEach(([dt, m]) => { const g = env(c, lp, t + dt, 0.01, 0.09 * v, 0.16, 0.4); osc(c, 'triangle', mtof(m), t + dt, t + dt + 0.8, g); osc(c, 'sine', mtof(m - 12), t + dt, t + dt + 0.8, g); });
    const g = env(c, o, t + 0.44, 0.005, 0.4 * v, 0.05, 0.5), s = osc(c, 'sine', 70, t + 0.44, t + 1.3, g); s.frequency.exponentialRampToValueAtTime(40, t + 1);
    return t + 1.5;
  },
  /* עלייה ברמת החיפוש: צליל מתוח של שני תווים צמודים */
  wantedUp(c, o, t, p) {
    const v = V(p), lp = filt(c, 'lowpass', 2600, 1.2, o);
    for (const [dt, m] of [[0, 62], [0.16, 63]]) { const g = env(c, lp, t + dt, 0.005, 0.07 * v, 0.1, 0.12); osc(c, 'square', mtof(m), t + dt, t + dt + 0.35, g); osc(c, 'square', mtof(m + 12), t + dt, t + dt + 0.35, gn(c, 0.4, g)); }
    noise(c, 'white', t, t + 0.12, env(c, filt(c, 'bandpass', 2000, 0.8, o), t, 0.001, 0.12 * v, 0.01, 0.06));
    return t + 0.6;
  },
  wantedClear(c, o, t, p) { const v = V(p); bell(c, o, t, mtof(76), 0.07 * v, 0.6); bell(c, o, t + 0.14, mtof(83), 0.07 * v, 0.9); return t + 1.4; },
  busted(c, o, t, p) {
    const v = V(p), lp = filt(c, 'lowpass', 1800, 0.8, o);
    brass(c, lp, t, 55, 0.25, 0.1 * v); brass(c, lp, t + 0.3, 54, 0.25, 0.1 * v); brass(c, lp, t + 0.6, 49, 0.9, 0.1 * v);
    noise(c, 'white', t + 0.6, t + 0.8, env(c, filt(c, 'bandpass', 1800, 0.7, o), t + 0.6, 0.001, 0.2 * v, 0.02, 0.1));
    return t + 1.8;
  },
  stunt(c, o, t, p) { const v = V(p); MORE_ONE.whoosh(c, o, t, { v: v * 0.8, d: 0.5 }); bell(c, o, t + 0.3, mtof(84), 0.06 * v, 0.6); bell(c, o, t + 0.42, mtof(88), 0.06 * v, 0.6); bell(c, o, t + 0.54, mtof(91), 0.06 * v, 0.9); return t + 1.4; },
  /* ספירה לאחור במירוץ: p.go — הצליל הארוך של "צא!" */
  countdown(c, o, t, p) {
    const v = V(p), go = p && p.go, f = go ? 1320 : 660, d = go ? 0.55 : 0.16, g = env(c, filt(c, 'lowpass', 5000, 0.7, o), t, 0.004, 0.09 * v, d, 0.06);
    osc(c, 'square', f, t, t + d + 0.1, g); osc(c, 'sine', f * 2, t, t + d + 0.1, gn(c, 0.3, g)); return t + d + 0.12;
  },
  /* ---------- הרדיו ---------- */
  /* רעש כוונון בין תחנות: רחש מסונן, "גמגום", ושני ציוצים */
  tuning(c, o, t, p) {
    const v = V(p), d = (p && p.d) || 0.42, bp = filt(c, 'bandpass', 1800, 0.7, o), g = c.createGain(); g.connect(bp);
    g.gain.setValueAtTime(0, t); for (let i = 0; i < 9; i++) g.gain.linearRampToValueAtTime(0.18 * v * rr(0.3, 1), t + (d * (i + 1)) / 10); g.gain.linearRampToValueAtTime(0, t + d);
    noise(c, 'white', t, t + d + 0.02, g);
    for (const dt of [0.05, d * 0.6]) { const sg = env(c, o, t + dt, 0.005, 0.02 * v, 0.04, 0.05), s = osc(c, 'sine', rr(900, 2400), t + dt, t + dt + 0.15, sg); s.frequency.exponentialRampToValueAtTime(rr(300, 700), t + dt + 0.1); }
    return t + d + 0.05;
  },
};

/* מנוע רזה (רכבים אחרים): מסור + ריבוע + רעש גוף — 5 צמתים פחות, ומרחוק נשמע אותו דבר */
function motorLite(c, o) {
  const t = c.currentTime, out = gn(c, 0, o), lp = filt(c, 'lowpass', 600, 0.9, out), sh = shaper(c, 2.4, lp), pre = gn(c, 0.5, sh);
  const a = osc(c, 'sawtooth', 30, t, 0, gn(c, 0.62, pre)), b = osc(c, 'square', 15, t, 0, gn(c, 0.32, pre));
  const rlp = filt(c, 'lowpass', 160, 0.7, out), rg = gn(c, 0, rlp), rn = noise(c, 'brown', t, 0, rg);
  return {
    set(q, tt) {
      const v = V(q), load = cl(q.load || 0), cyl = q.cyl || 4, heavy = q.kind === 'truck' || q.kind === 'bus';
      const rpm = Math.max(500, q.rpm || 800), f = (rpm / 60) * (cyl / 2) * (heavy ? 0.62 : 1), ev = !!q.ev;
      a.frequency.setTargetAtTime(f, tt, 0.05); b.frequency.setTargetAtTime(f * 0.5, tt, 0.05);
      lp.frequency.setTargetAtTime(Math.min(9000, 150 + f * 4.5 + load * 1500 + (heavy ? -60 : 0)), tt, 0.06);
      pre.gain.setTargetAtTime(ev ? 0 : 0.3 + 0.75 * load, tt, 0.05);
      out.gain.setTargetAtTime(v * (ev ? 0.35 : 0.2 + 0.16 * load), tt, 0.06);
      rg.gain.setTargetAtTime(v * (ev ? 0.12 : heavy ? 0.5 : 0.28) * (0.45 + 0.55 * load) * cl(0.5 + rpm / 6000, 0.5, 1.4), tt, 0.08);
      rlp.frequency.setTargetAtTime(110 + f * 1.2, tt, 0.1);
    },
    stop(tt) { stopAll([a, b, rn], tt); },
  };
}
export const MORE_LOOP = {
  /* המנוע של הרכב (לשחקן ולרכבים הקרובים): תדר ההצתה (סל"ד/60 × צילינדרים/2) במסור + "בטן" בחצי התדר + הרמוניה שנייה,
     דרך עיוות שגדל עם העומס ומסנן שנפתח עם הסל"ד והמצערת; רעם אגזוז (רעש חום), יניקה (רעש ורוד בפס לפי הסל"ד), ויבבת תיבת הילוכים.
     p: rpm, load 0–1, cyl (4), v, kind ('car'|'truck'|'bus'), ev (חשמלי) */
  // p.lite (רכבים אחרים, ומחשב עמוס): בלי ההרמוניה השלישית, היניקה והיבבה — לא נשמעים מרחוק
  motor(c, o, p) {
    if (p && p.lite) return motorLite(c, o);
    const t = c.currentTime, out = gn(c, 0, o), lp = filt(c, 'lowpass', 600, 0.9, out), sh = shaper(c, 2.4, lp), pre = gn(c, 0.5, sh);
    const ga = gn(c, 0.55, pre), gb = gn(c, 0.32, pre), gh = gn(c, 0.16, pre);
    const a = osc(c, 'sawtooth', 30, t, 0, ga), b = osc(c, 'square', 15, t, 0, gb), h = osc(c, 'triangle', 60, t, 0, gh);
    const j = lfo(c, 6.1, 0.9, a.frequency, 'sine', t);                                   // חוסר יציבות קל — לא מתנד "נקי"
    const rlp = filt(c, 'lowpass', 160, 0.7, out), rg = gn(c, 0, rlp), rn = noise(c, 'brown', t, 0, rg);
    const ib = filt(c, 'bandpass', 400, 1.3, out), ig = gn(c, 0, ib), inn = noise(c, 'pink', t, 0, ig);
    const wg = gn(c, 0, out), w = osc(c, 'sine', 900, t, 0, wg);
    return {
      set(q, tt) {
        const v = V(q), load = cl(q.load || 0), cyl = q.cyl || 4, heavy = q.kind === 'truck' || q.kind === 'bus';
        const rpm = Math.max(500, q.rpm || 800), f = (rpm / 60) * (cyl / 2) * (heavy ? 0.62 : 1);
        if (q.ev) {                                                                        // חשמלי: רק יבבה ורחש
          out.gain.setTargetAtTime(v * 0.35, tt, 0.08); pre.gain.setTargetAtTime(0, tt, 0.05); rg.gain.setTargetAtTime(0, tt, 0.1);
          w.frequency.setTargetAtTime(180 + rpm * 0.35, tt, 0.08); wg.gain.setTargetAtTime(v * 0.06 * (0.3 + load), tt, 0.08); ig.gain.setTargetAtTime(v * 0.04, tt, 0.1); return;
        }
        a.frequency.setTargetAtTime(f, tt, 0.05); b.frequency.setTargetAtTime(f * 0.5, tt, 0.05); h.frequency.setTargetAtTime(f * 2, tt, 0.05);
        lp.frequency.setTargetAtTime(Math.min(9000, 150 + f * 4.5 + load * 1500 + (heavy ? -60 : 0)), tt, 0.06);
        pre.gain.setTargetAtTime(0.3 + 0.75 * load, tt, 0.05);
        out.gain.setTargetAtTime(v * (0.2 + 0.16 * load), tt, 0.06);
        rg.gain.setTargetAtTime(v * (heavy ? 0.5 : 0.28) * (0.45 + 0.55 * load) * cl(0.5 + rpm / 6000, 0.5, 1.4), tt, 0.08);
        rlp.frequency.setTargetAtTime(110 + f * 1.2, tt, 0.1);
        ib.frequency.setTargetAtTime(Math.min(6000, f * 4.5), tt, 0.06); ig.gain.setTargetAtTime(v * load * 0.16, tt, 0.06);
        w.frequency.setTargetAtTime(Math.min(7000, f * 8.5), tt, 0.06); wg.gain.setTargetAtTime(v * 0.006 * (0.2 + load) * cl(rpm / 5000, 0, 1.4), tt, 0.08);
      },
      stop(tt) { stopAll([a, b, h, j, rn, inn, w], tt); },
    };
  },
  /* חריקת צמיגים: שני פסי רעש צרים וצליל "יללה" עם רעידה. p.s — החלקה 0–1, p.kmh */
  skid(c, o, p) {
    const t = c.currentTime, out = gn(c, 0, o);
    const b1 = filt(c, 'bandpass', 1150, 7, out), b2 = filt(c, 'bandpass', 2350, 5, out), ng = gn(c, 0.7, b1); ng.connect(b2);
    const n = noise(c, 'white', t, 0, ng);
    const sq = gn(c, 0, filt(c, 'lowpass', 3500, 0.7, out)), s = osc(c, 'triangle', 1250, t, 0, sq), l = lfo(c, 11, 55, s.frequency, 'sine', t), l2 = lfo(c, 3.3, 0.35, sq.gain, 'sine', t);
    return {
      set(q, tt) {
        const v = V(q), sl = cl(q.s || 0), k = cl((q.kmh || 40) / 90, 0.3, 1.3);
        out.gain.setTargetAtTime(v * sl * sl * 0.9, tt, 0.05);
        sq.gain.setTargetAtTime(0.05 * sl, tt, 0.06); s.frequency.setTargetAtTime(1050 + 380 * k + 200 * sl, tt, 0.1);
        b1.frequency.setTargetAtTime(950 + 400 * k, tt, 0.1);
      },
      stop(tt) { stopAll([n, s, l, l2], tt); },
    };
  },
  /* ניטרו פעיל: שריקה של גז ושאגה נמוכה עם רפרוף */
  nitro(c, o, p) {
    const t = c.currentTime, out = gn(c, 0, o), hp = filt(c, 'highpass', 1600, 0.6, out), hg = gn(c, 0.6, hp), n1 = noise(c, 'pink', t, 0, hg);
    const lp = filt(c, 'lowpass', 260, 0.8, out), lg = gn(c, 0.9, lp), n2 = noise(c, 'brown', t, 0, lg), fl = lfo(c, 27, 0.3, lg.gain, 'sine', t);
    return { set(q, tt) { out.gain.setTargetAtTime(V(q) * 0.45, tt, 0.06); }, stop(tt) { stopAll([n1, n2, fl], tt); } };
  },
  /* מנוע סילון במרחב: q.th — דחף 0..1 (המראה ≈ 1), q.dop — מקדם דופלר (גובה הצליל ו"צבע" הרעש), q.v — עוצמה */
  jetSp(c, o, p) {
    const t = c.currentTime, out = gn(c, 0, o);
    const lp = filt(c, 'lowpass', 400, 0.6, out), rg = gn(c, 0, lp), r = noise(c, 'brown', t, 0, rg);
    const bp = filt(c, 'bandpass', 1800, 0.8, out), hg = gn(c, 0, bp), h = noise(c, 'pink', t, 0, hg);
    const wg = gn(c, 0, out), w = osc(c, 'sine', 2400, t, 0, wg);
    const fl = filt(c, 'lowpass', 1400, 0.8, out), fg = gn(c, 0, fl), f = osc(c, 'sawtooth', 800, t, 0, fg);
    const crackle = lfo(c, 23, 0.25, rg.gain, 'sawtooth', t);
    return {
      set(q, tt) {
        const th = cl(q.th || 0), d = cl(q.dop || 1, 0.7, 1.4), v = V(q);
        out.gain.setTargetAtTime(v, tt, 0.25);
        rg.gain.setTargetAtTime(0.12 + 0.9 * th * th, tt, 0.4); lp.frequency.setTargetAtTime((220 + th * 1100) * d, tt, 0.3);
        r.playbackRate.setTargetAtTime(d, tt, 0.2); h.playbackRate.setTargetAtTime(d, tt, 0.2);
        hg.gain.setTargetAtTime(0.02 + 0.22 * th * th, tt, 0.4); bp.frequency.setTargetAtTime((1300 + th * 1700) * d, tt, 0.3);
        w.frequency.setTargetAtTime((2100 + th * 2300) * d, tt, 0.25); wg.gain.setTargetAtTime(0.006 + 0.018 * th, tt, 0.4);
        f.frequency.setTargetAtTime((650 + th * 550) * d, tt, 0.25); fg.gain.setTargetAtTime(0.02 * th, tt, 0.4);
      },
      stop(tt) { stopAll([r, h, w, f, crackle], tt); },
    };
  },
  /* צפירה של ניידת: "יללה" עולה ויורדת (650–1450 הרץ), מעט עיוות כמו רמקול */
  siren(c, o, p) {
    const t = c.currentTime, out = gn(c, 0, o), lp = filt(c, 'lowpass', 3200, 0.8, out), sh = shaper(c, 1.6, lp), g = gn(c, 0.5, sh);
    const s = osc(c, 'sawtooth', 1050, t, 0, g), l = lfo(c, 0.24, 400, s.frequency, 'triangle', t), s2 = osc(c, 'square', 1052, t, 0, gn(c, 0.15, sh)), l2 = lfo(c, 0.24, 400, s2.frequency, 'triangle', t);
    return { set(q, tt) { out.gain.setTargetAtTime(V(q) * 0.16, tt, 0.1); }, stop(tt) { stopAll([s, l, s2, l2], tt); } };
  },
};

/* בעלי חיים (r7-animals): המיית יונה, יללה, נפנוף כנפיים, נביחה קצרה. שקטים; הקורא נותן מקום, והמערבל מנמיך לפי המרחק */
Object.assign(MORE_ONE, {
  coo(c, o, t, p) { const v = V(p), k = rr(0.92, 1.1), lp = filt(c, 'lowpass', 900, 0.7, o); let tt = t; for (const [d, f0, f1] of [[0.16, 300, 330], [0.42, 340, 295], [0.2, 300, 285]]) { const g = env(c, lp, tt, 0.05, 0.16 * v, d * 0.6, 0.12), s = osc(c, 'triangle', f0 * k, tt, tt + d + 0.2, g); s.frequency.linearRampToValueAtTime(f1 * k, tt + d); lfo(c, 24, 14, s.frequency, 'sine', tt).stop(tt + d + 0.2); tt += d + 0.07; } return tt + 0.2; },
  meow(c, o, t, p) { const v = V(p), k = rr(0.88, 1.18), d = rr(0.45, 0.7), bp = filt(c, 'bandpass', 900 * k, 2.2, o), g = env(c, bp, t, 0.07, 0.3 * v, d * 0.5, d * 0.7), s = osc(c, 'sawtooth', 480 * k, t, t + d + 0.3, g); s.frequency.linearRampToValueAtTime(720 * k, t + d * 0.35); s.frequency.linearRampToValueAtTime(430 * k, t + d); bp.frequency.setValueAtTime(800 * k, t); bp.frequency.linearRampToValueAtTime(1900 * k, t + d * 0.4); bp.frequency.linearRampToValueAtTime(750 * k, t + d); return t + d + 0.35; },
  wings(c, o, t, p) { const v = V(p), bp = filt(c, 'bandpass', 1500, 0.8, o); for (let i = 0; i < 9; i++) { const q = t + i * rr(0.055, 0.07), g = env(c, bp, q, 0.008, 0.16 * v * (1 - i / 11), 0.012, 0.04); noise(c, 'pink', q, q + 0.09, g); } return t + 0.8; },
  hoof(c, o, t, p) { const v = V(p), k = rr(0.85, 1.15), bp = filt(c, 'bandpass', 520 * k, 2.2, o), g = env(c, bp, t, 0.003, 0.7 * v, 0.015, 0.06); noise(c, 'pink', t, t + 0.09, g); const h = env(c, o, t, 0.002, 0.4 * v, 0.02, 0.05), s = osc(c, 'sine', 170 * k, t, t + 0.1, h); s.frequency.exponentialRampToValueAtTime(75 * k, t + 0.08); return t + 0.12; },
  // חיות החווה (r8-herd): גרון = מסור דרך שני פורמנטים, עם גובה שנע ורעד
  moo(c, o, t, p) { const v = V(p), k = rr(0.88, 1.12), d = rr(1.1, 1.6), lp = filt(c, 'lowpass', 520, 1.6, o), g = env(c, lp, t, 0.16, 0.4 * v, d * 0.65, d * 0.35), s = osc(c, 'sawtooth', 104 * k, t, t + d + 0.5, g); s.frequency.linearRampToValueAtTime(138 * k, t + d * 0.4); s.frequency.linearRampToValueAtTime(92 * k, t + d); lp.frequency.setValueAtTime(280, t); lp.frequency.linearRampToValueAtTime(820, t + d * 0.45); lp.frequency.linearRampToValueAtTime(380, t + d); return t + d + 0.5; },
  baa(c, o, t, p) { const v = V(p), k = rr(0.85, 1.2), d = rr(0.5, 0.8), bp = filt(c, 'bandpass', 1050 * k, 1.4, o), g = env(c, bp, t, 0.04, 0.36 * v, d * 0.6, d * 0.35), s = osc(c, 'sawtooth', 300 * k, t, t + d + 0.3, g); s.frequency.linearRampToValueAtTime(255 * k, t + d); lfo(c, 8.5, 26, s.frequency, 'sine', t).stop(t + d + 0.3); return t + d + 0.35; },
  neigh(c, o, t, p) { const v = V(p), k = rr(0.92, 1.1), d = 1.15, bp = filt(c, 'bandpass', 1500 * k, 1.1, o), g = env(c, bp, t, 0.05, 0.3 * v, d * 0.5, d * 0.55), s = osc(c, 'sawtooth', 620 * k, t, t + d + 0.4, g); s.frequency.linearRampToValueAtTime(980 * k, t + 0.18); s.frequency.linearRampToValueAtTime(330 * k, t + d); lfo(c, 13, 75, s.frequency, 'triangle', t).stop(t + d + 0.4); const e = env(c, bp, t + d * 0.9, 0.04, 0.12 * v, 0.12, 0.2); noise(c, 'pink', t + d * 0.9, t + d + 0.35, e); return t + d + 0.5; },
  bray(c, o, t, p) { const v = V(p), k = rr(0.92, 1.1), bp = filt(c, 'bandpass', 950 * k, 1.2, o); let q = t; for (let i = 0; i < 3; i++) { const g = env(c, bp, q, 0.03, 0.26 * v, 0.2, 0.12), s = osc(c, 'sawtooth', 560 * k, q, q + 0.4, g); s.frequency.linearRampToValueAtTime(640 * k, q + 0.25); q += 0.36; const h = env(c, bp, q, 0.04, 0.36 * v, 0.26, 0.14), u = osc(c, 'sawtooth', 205 * k, q, q + 0.45, h); u.frequency.linearRampToValueAtTime(165 * k, q + 0.35); q += 0.44; } return q + 0.2; },
  cluck(c, o, t, p) { const v = V(p), k = rr(0.88, 1.15), n = 3 + Math.floor(rr(0, 3)), bp = filt(c, 'bandpass', 1200 * k, 2, o); let q = t; for (let i = 0; i < n; i++) { const l = i === n - 1 ? 0.16 : 0.045, g = env(c, bp, q, 0.006, 0.3 * v, l, 0.05), s = osc(c, 'sawtooth', 430 * k, q, q + l + 0.1, g); s.frequency.exponentialRampToValueAtTime((i === n - 1 ? 760 : 340) * k, q + l); q += l + rr(0.09, 0.17); } return q + 0.2; },
  crow(c, o, t, p) { const v = V(p), k = rr(0.95, 1.05), bp = filt(c, 'bandpass', 1500 * k, 1.3, o); let q = t; for (const [d, a, b] of [[0.14, 520, 640], [0.12, 660, 700], [0.24, 740, 900], [0.75, 880, 520]]) { const g = env(c, bp, q, 0.02, 0.32 * v, d * 0.75, d * 0.3), s = osc(c, 'sawtooth', a * k, q, q + d + 0.2, g); s.frequency.linearRampToValueAtTime(b * k, q + d); q += d + 0.04; } return q + 0.3; },
  // דוכיפת: "הופ־הופ־הופ" נמוך וחלול · תוכי: צווחה צרודה קצרה
  hoopoe(c, o, t, p) { const v = V(p), k = rr(0.96, 1.05), lp = filt(c, 'lowpass', 1100, 0.8, o); for (let i = 0; i < 3; i++) { const q = t + i * 0.19, g = env(c, lp, q, 0.02, 0.3 * v, 0.05, 0.08), s = osc(c, 'sine', 520 * k, q, q + 0.2, g); s.frequency.setValueAtTime(560 * k, q); s.frequency.linearRampToValueAtTime(500 * k, q + 0.14); } return t + 0.7; },
  squawk(c, o, t, p) { const v = V(p), k = rr(0.92, 1.1), bp = filt(c, 'bandpass', 2100 * k, 1.4, o); for (const [d, a, b] of [[0, 900, 1500], [0.17, 1300, 760]]) { const q = t + d, g = env(c, bp, q, 0.012, 0.26 * v, 0.07, 0.08), s = osc(c, 'sawtooth', a * k, q, q + 0.2, g); s.frequency.setValueAtTime(a * k, q); s.frequency.exponentialRampToValueAtTime(b * k, q + 0.13); } return t + 0.5; },
  quack(c, o, t, p) { const v = V(p), k = rr(0.9, 1.12), n = 2 + Math.floor(rr(0, 2)), bp = filt(c, 'bandpass', 1350 * k, 1.8, o); for (let i = 0; i < n; i++) { const q = t + i * 0.24, g = env(c, bp, q, 0.01, 0.34 * v * (1 - i * 0.2), 0.08, 0.07), s = osc(c, 'square', 285 * k, q, q + 0.2, g); s.frequency.linearRampToValueAtTime(215 * k, q + 0.14); } return t + n * 0.24 + 0.2; },
  bark(c, o, t, p) { const v = V(p), k = rr(0.9, 1.1); for (let i = 0; i < 2; i++) { const q = t + i * 0.27, bp = filt(c, 'bandpass', 720 * k, 1.3, o), g = env(c, bp, q, 0.012, 0.36 * v, 0.05, 0.13), s = osc(c, 'sawtooth', 330 * k, q, q + 0.25, g); s.frequency.exponentialRampToValueAtTime(170 * k, q + 0.15); noise(c, 'pink', q, q + 0.12, gn(c, 0.35, g)); } return t + 0.7; },
});

/* חיות הספארי (r8-safari): תרועת פיל, שאגה, נחירה של קרנף והיפופוטם, קופים, צהלת זברה וקריאת טווס. סינתזה, והמרחק — במערבל */
Object.assign(MORE_ONE, {
  elephant(c, o, t, p) { const v = V(p), k = rr(0.92, 1.08), d = rr(0.9, 1.2), bp = filt(c, 'bandpass', 1100 * k, 1.4, o), g = env(c, bp, t, 0.06, 0.3 * v, d * 0.6, d * 0.5); for (const [m, a] of [[1, 1], [1.505, 0.5], [2.02, 0.35]]) { const s = osc(c, 'sawtooth', 300 * k * m, t, t + d + 0.4, gn(c, a, g)); s.frequency.linearRampToValueAtTime(620 * k * m, t + d * 0.28); s.frequency.linearRampToValueAtTime(560 * k * m, t + d * 0.7); s.frequency.linearRampToValueAtTime(330 * k * m, t + d); } noise(c, 'pink', t, t + d, gn(c, 0.25, g)); return t + d + 0.5; },
  roar(c, o, t, p) { const v = V(p), k = rr(0.9, 1.1), d = rr(1.3, 1.8), lp = filt(c, 'lowpass', 520 * k, 0.9, o), g = env(c, lp, t, 0.18, 0.55 * v, d * 0.5, d * 0.6), s = osc(c, 'sawtooth', 78 * k, t, t + d + 0.5, g), n = gn(c, 0.7, g); s.frequency.linearRampToValueAtTime(118 * k, t + d * 0.3); s.frequency.linearRampToValueAtTime(58 * k, t + d); lfo(c, 27, 26, s.frequency, 'sawtooth', t).stop(t + d + 0.5); noise(c, 'pink', t, t + d + 0.4, n); lp.frequency.setValueAtTime(300, t); lp.frequency.linearRampToValueAtTime(820 * k, t + d * 0.35); lp.frequency.linearRampToValueAtTime(260, t + d); return t + d + 0.6; },
  grunt(c, o, t, p) { const v = V(p), k = rr(0.85, 1.15); for (let i = 0; i < 3; i++) { const q = t + i * rr(0.24, 0.32), lp = filt(c, 'lowpass', 420 * k, 1.1, o), g = env(c, lp, q, 0.02, 0.4 * v * (1 - i * 0.2), 0.08, 0.16), s = osc(c, 'sawtooth', 92 * k, q, q + 0.3, g); s.frequency.linearRampToValueAtTime(62 * k, q + 0.22); noise(c, 'pink', q, q + 0.2, gn(c, 0.4, g)); } return t + 1.1; },
  chatter(c, o, t, p) { const v = V(p), k = rr(0.9, 1.15); let q = t; for (let i = 0; i < 6; i++) { const bp = filt(c, 'bandpass', 1500 * k, 1.8, o), g = env(c, bp, q, 0.01, 0.22 * v, 0.05, 0.08), s = osc(c, 'square', (520 + 90 * (i % 3)) * k, q, q + 0.16, g); s.frequency.linearRampToValueAtTime(820 * k, q + 0.06); s.frequency.linearRampToValueAtTime(480 * k, q + 0.13); q += rr(0.1, 0.17); } return q + 0.2; },
  bray(c, o, t, p) { const v = V(p), k = rr(0.92, 1.1); let q = t; for (let i = 0; i < 4; i++) { const bp = filt(c, 'bandpass', 1200 * k, 1.3, o), g = env(c, bp, q, 0.02, 0.24 * v, 0.07, 0.1), s = osc(c, 'sawtooth', 640 * k, q, q + 0.24, g); s.frequency.linearRampToValueAtTime((i % 2 ? 420 : 900) * k, q + 0.14); q += 0.19; } return q + 0.2; },
  pavo(c, o, t, p) { const v = V(p), k = rr(0.94, 1.08); for (let i = 0; i < 2; i++) { const q = t + i * 0.55, bp = filt(c, 'bandpass', 1300 * k, 1.6, o), g = env(c, bp, q, 0.05, 0.24 * v, 0.2, 0.2), s = osc(c, 'sawtooth', 560 * k, q, q + 0.55, g); s.frequency.linearRampToValueAtTime(980 * k, q + 0.16); s.frequency.linearRampToValueAtTime(600 * k, q + 0.45); } return t + 1.2; },
});

/* רחבת שדה התעופה (r10-ramp): מנוע דיזל של כלי שירות עם משאבה הידראולית (mo 0..1 — כמה היא עובדת), מסוע, שחרור אוויר ומזוודה שנוחתת. שקטים; המרחק — במערבל */
Object.assign(MORE_LOOP, {
  gse(c, o, p) {
    const t = c.currentTime, lp = filt(c, 'lowpass', 300, 0.9, o), g = gn(c, 0, lp), a = osc(c, 'sawtooth', 31, t, 0, g), am = lfo(c, 15.5, 0.05, g.gain, 'square', t), nb = filt(c, 'bandpass', 620, 0.8, o), ng = gn(c, 0, nb), n = noise(c, 'pink', t, 0, ng), hb = filt(c, 'bandpass', 940, 5, o), hg = gn(c, 0, hb), h = osc(c, 'sawtooth', 235, t, 0, hg);
    return { set(q, tt) { const v = V(q), m = cl(q.mo || 0), f = 29 + m * 11; a.frequency.setTargetAtTime(f, tt, 0.25); am.frequency.setTargetAtTime(f / 2, tt, 0.25); lp.frequency.setTargetAtTime(230 + m * 260, tt, 0.25); g.gain.setTargetAtTime(v * (0.2 + 0.08 * m), tt, 0.2); ng.gain.setTargetAtTime(v * (0.035 + 0.05 * m), tt, 0.2); h.frequency.setTargetAtTime(215 + m * 60, tt, 0.4); hg.gain.setTargetAtTime(v * 0.05 * m, tt, 0.25); }, stop(tt) { stopAll([a, am, n, h], tt); } };
  },
  conveyor(c, o, p) {
    const t = c.currentTime, bp = filt(c, 'bandpass', 420, 0.9, o), g = gn(c, 0, bp), n = noise(c, 'pink', t, 0, g), l = lfo(c, 9, 0, g.gain, 'sine', t), wg = gn(c, 0, filt(c, 'lowpass', 700, 1, o)), w = osc(c, 'triangle', 142, t, 0, wg);
    return { set(q, tt) { const v = V(q), m = cl(q.mo == null ? 1 : q.mo); g.gain.setTargetAtTime(v * 0.16 * m, tt, 0.2); wg.gain.setTargetAtTime(v * 0.06 * m, tt, 0.2); }, stop(tt) { stopAll([n, l, w], tt); } };
  },
});
Object.assign(MORE_ONE, {
  airHiss(c, o, t, p) { const v = V(p), hp = filt(c, 'highpass', 1900, 0.6, o), g = env(c, hp, t, 0.01, 0.16 * v, 0.05, 0.4); noise(c, 'white', t, t + 0.6, g); return t + 0.6; },
  bagThud(c, o, t, p) { const v = V(p), lp = filt(c, 'lowpass', 420, 0.8, o), g = env(c, lp, t, 0.004, 0.5 * v, 0.02, 0.12); noise(c, 'brown', t, t + 0.25, g); const s = osc(c, 'sine', 96 * rr(0.85, 1.2), t, t + 0.2, env(c, o, t, 0.003, 0.22 * v, 0.015, 0.1)); s.frequency.exponentialRampToValueAtTime(52, t + 0.15); return t + 0.3; },
});

/** רושם את הצלילים הנוספים בספרייה (פעם אחת) ומחזיר כמה יש בסך הכול */
export function registerMore() {
  Object.assign(ONE, MORE_ONE);
  Object.assign(LOOP, MORE_LOOP);
  return { one: Object.keys(ONE).length, loop: Object.keys(LOOP).length };
}
