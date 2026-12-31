// מקהלת הבנים של m29 — קול מסונתז (WebAudio), בלי הקלטות. אותה מנגינה מקורית של המופע, בארבעה קולות.
//   prepareChoir()  → Promise<AudioBuffer|null> — מרנדר פעם אחת ב-OfflineAudioContext (ברקע, לא על תהליכון המשחק). לקרוא הרבה לפני המופע.
//   choirBuffer()   → החוצץ אם מוכן · beatAt(sec) → באיזו פעימה נמצאים (לתנועת הבנים ולמנצח) · CHOIR_LEN
//   renderChoir({parts, dry, sr}) — לבדיקות: רק חלק מהקולות, בלי הד
// איך זה בנוי: 13 זמרים (3 לכל קול, ועוד סולן). כל זמר — מתנד אחד רציף (מסור רך) שגולש מתו לתו, עם ויברטו, סטייה וכניסה משלו.
// כל קול עובר בבנק של 4 פורמנטים במקביל (גוף קול של ילד: גבוהים מגבר), והתנועה (אה / או / לה) היא אוטומציה של התדרים שלהם.
// המבנה (r8-pirchei, 85 שנ'): פתיחה · פזמון · סולו של ילד אחד · פזמון גבוה בחצי טון · סיום. הזיקוקים מתחילים ב-FIRE_AT, על המשפט האחרון.
const s1 = 60 / 84, s2 = 60 / 96;
export const PARTS = [
  { id: 'open', t0: 0, spb: s1, b0: 0, n: 3 }, { id: 'chorus', t0: 17.2, spb: s2, b0: 24, n: 4 }, { id: 'solo', t0: 37.2, spb: s2, b0: 56, n: 3 },
  { id: 'high', t0: 52.2, spb: s2, b0: 80, n: 4 }, { id: 'end', t0: 72.2, spb: s2, b0: 112, n: 4 }, { id: 'after', t0: 84.2, spb: s2, b0: 132, n: 4 },
];
export const CHOIR_LEN = 86, FIRE_AT = 72.2; // האורך כולל זנב ההד. הסיום המוזיקלי: 72.2 + 16 פעימות = 82.2
export const partAt = (t) => { let p = PARTS[0]; for (const q of PARTS) if (t >= q.t0) p = q; return p; };
export const beatAt = (t) => { const p = partAt(t); return p.b0 + Math.max(0, t - p.t0) / p.spb; };

// ---------- התווים ----------
const NM = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (n) => NM[n[0]] + (n[1] === '#' ? 1 : 0) + 12 * (+n[n.length - 1] + 1);
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const MEL1 = 'A4:1 D5:1 E5:1 F#5:2 E5:1 D5:1 F#5:1 A5:1 G5:3 F#5:1 E5:1 D5:1 B4:2 D5:1 C#5:1 E5:1 A4:1 D5:3';
const MEL2 = 'D5:1 F#5:1 A5:2 B5:1 A5:1 G5:2 E5:1 G5:1 C#5:1 E5:1 D5:3 r:1 B4:1 D5:1 F#5:2 G5:1 F#5:1 E5:2 A5:1.5 G5:.5 E5:1 C#5:1 D5:4';
const END2 = 'D5:1 F#5:1 A5:2 B5:1 A5:1 G5:2 E5:1 G5:1 C#5:1 E5:1 D5:4'; // החזרה נגמרת באמצע, על הטוניקה
// הקולות התחתונים לכל אקורד: [שני, אלט, אלט נמוך]
const H1 = ['F#4 D4 A3', 'E4 C#4 A3', 'F#4 D4 B3', 'G4 D4 B3', 'F#4 D4 A3', 'G4 D4 B3', 'E4 C#4 A3', 'F#4 D4 A3'];
const H2 = ['A4 F#4 D4', 'B4 G4 D4', 'A4 E4 C#4', 'A4 F#4 D4', 'F#4 D4 B3', 'G4 E4 B3', 'A4 E4 C#4', 'A4 F#4 D4'];
const parse = (str, t0, spb) => { let t = t0; const o = []; for (const w of str.split(' ')) { const [n, b] = w.split(':'), d = +b * spb; if (n !== 'r') o.push({ t, d, m: midi(n) }); t += d; } return o; };
export const up = (str, k) => str.replace(/([A-G]#?)(-?\d)/g, (w, n, o) => { const m = midi(n + o) + k; return ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][m % 12] + (Math.floor(m / 12) - 1); });
function score() {
  const [A, B, S, H, E] = PARTS, on = (str, p, v) => parse(str, p.t0, p.spb).map((n) => ({ ...n, v }));
  const P = [[...on(MEL1, A, 'la'), ...on(MEL2, B, 'ah'), ...on(up(MEL2, 1), H, 'ah'), ...on(up(END2, 1), E, 'ah')], [], [], [], on(MEL1, S, 'la')]; // 4 — הסולן
  const chords = (H0, p, cb, v, k = 0) => H0.forEach((c, i) => c.split(' ').forEach((n, j) => P[j + 1].push({ t: p.t0 + i * cb * p.spb, d: cb * p.spb, m: midi(n) + k, v })));
  chords(H1, A, 3, 'oo'); chords(H2, B, 4, 'ah'); chords(H1, S, 3, 'oo'); chords(H2, H, 4, 'ah', 1); chords(H2.slice(0, 4), E, 4, 'ah', 1);
  return P;
}
export const SCORE = score();

// ---------- הקול ----------
// תדר, רוחב, עוצמה — ילד בן 10–12. ב-"או" הפה סגור: הפורמנטים הגבוהים כמעט נעלמים
const VOW = {
  ah: { f: [960, 1480, 3150, 4200], g: [1, 0.62, 0.2, 0.1] },
  oo: { f: [470, 1020, 3000, 4000], g: [1, 0.26, 0.05, 0.025] },
  l: { f: [430, 1350, 2900, 4000], g: [0.5, 0.18, 0.05, 0.02] },
};
const BW = [190, 210, 300, 420];
const PART = [{ g: 0.42, pan: -0.12 }, { g: 0.27, pan: 0.4 }, { g: 0.27, pan: -0.45 }, { g: 0.3, pan: 0.16 }, { g: 0.62, pan: 0 }];
const rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const idle = () => new Promise((r) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => r(), { timeout: 150 }) : setTimeout(r, 0)));

export async function renderChoir(o = {}) {
  const OAC = typeof OfflineAudioContext === 'function' ? OfflineAudioContext : null;
  if (!OAC) return null;
  const SR = o.sr || 24000, T = 0.06, off = new OAC(2, Math.ceil(CHOIR_LEN * SR), SR), R = rng(2905);
  const gain = (v, to) => { const n = off.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
  const master = gain(o.gain || GAIN, off.destination);
  const dry = gain(0.82, master);
  if (!o.dry) room(off, dry, master, gain);
  const parts = o.parts || [0, 1, 2, 3, 4];
  for (const k of parts) {
    const notes = SCORE[k], P = PART[k], pan = off.createStereoPanner(); pan.pan.value = P.pan; pan.connect(dry);
    const out = gain(P.g, pan), src = gain(1);
    // בנק הפורמנטים, ועוד נתיב ישיר חלש שמחזיק את התו הבסיסי
    const F = BW.map((bw, i) => { const b = off.createBiquadFilter(), g = gain(0, out); b.type = 'bandpass'; b.frequency.value = VOW.oo.f[i]; b.Q.value = VOW.ah.f[i] / bw; src.connect(b); b.connect(g); return { b, g }; });
    { const lp = off.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = hz(notes[0].m) * 1.5; lp.Q.value = -3; src.connect(lp); lp.connect(gain(0.3, out)); for (const n of notes) lp.frequency.setTargetAtTime(hz(n.m) * 1.5, T + n.t, 0.03); }
    for (const n of notes) {
      const f0 = hz(n.m), V = VOW[n.v === 'la' ? 'ah' : n.v], t = T + n.t;
      F.forEach((q, i) => {
        // בתווים גבוהים הזמר פותח את הפה: הפורמנט הראשון לא יורד מתחת לתו עצמו
        const f = i === 0 ? Math.max(V.f[0], f0 * 1.04) : i === 1 ? Math.max(V.f[1], f0 * 1.7) : V.f[i];
        if (n.v === 'la') { q.b.frequency.setTargetAtTime(VOW.l.f[i], t - 0.045, 0.014); q.g.gain.setTargetAtTime(VOW.l.g[i] * 0.55, t - 0.045, 0.014); }
        q.b.frequency.setTargetAtTime(f, t + (n.v === 'la' ? 0.025 : 0), n.v === 'la' ? 0.022 : 0.07);
        q.g.gain.setTargetAtTime(V.g[i], t + (n.v === 'la' ? 0.025 : 0), n.v === 'la' ? 0.022 : 0.07);
      });
    }
    for (let s = 0; s < (k === 4 ? 1 : 3); s++) {
      const osc = off.createOscillator(), soft = off.createBiquadFilter(), env = gain(0, src), lfo = off.createOscillator(), dep = gain(0), late = 0.004 + s * 0.013 + R() * 0.012, cents = k === 4 ? 0 : [-7, 1.5, 6][s] + (R() - 0.5) * 3;
      osc.type = 'sawtooth'; osc.detune.value = cents; soft.type = 'lowpass'; soft.frequency.value = 3000 + R() * 700; soft.Q.value = -3; osc.connect(soft); soft.connect(env);
      lfo.frequency.value = 4.9 + R() * 0.9; lfo.connect(dep); dep.connect(osc.detune); osc.frequency.value = hz(notes[0].m);
      const vib = 8 + R() * 6;
      notes.forEach((n, i) => {
        const t = T + n.t + late, f = hz(n.m), pv = notes[i - 1], nx = notes[i + 1], legato = pv && pv.t + pv.d > n.t - 0.01, hold = nx && nx.t < n.t + n.d + 0.01;
        osc.frequency.setTargetAtTime(f, t - 0.012, legato ? 0.016 : 0.001);
        // נשיפה: כניסה רכה, התרוממות קלה באמצע תו ארוך, ו"נשימה" קטנה בין תווים
        env.gain.setTargetAtTime(0.9, t, legato ? 0.03 : 0.06);
        if (n.d > 0.9) env.gain.setTargetAtTime(1, t + n.d * 0.3, 0.25);
        env.gain.setTargetAtTime(hold ? 0.62 : 0, T + n.t + n.d - (hold ? 0.05 : 0.02) + late * 0.5, hold ? 0.02 : 0.09);
        dep.gain.setTargetAtTime(1.5, t, 0.03); if (n.d > 0.8) dep.gain.setTargetAtTime(vib, t + 0.35, 0.2);
      });
      osc.start(0); lfo.start(0); osc.stop(CHOIR_LEN); lfo.stop(CHOIR_LEN);
      if (!o.now) await idle(); // בניית זמר אחד בכל רגע פנוי
    }
  }
  return off.startRendering();
}
// הד קצר של כיכר: שני החזרים וארבע השהיות עם דעיכה (כ-0.9 שנ')
function room(off, from, to, gain) {
  const send = gain(0.5), mg = off.createChannelMerger(2), wet = gain(0.34, to); from.connect(send); mg.connect(wet);
  const dl = (s) => { const d = off.createDelay(0.2); d.delayTime.value = s; return d; };
  [0.0311, 0.0373, 0.0419, 0.0467].forEach((s, i) => { const d = dl(s), lp = off.createBiquadFilter(), fb = gain(0.74, d); lp.type = 'lowpass'; lp.frequency.value = 4200; lp.Q.value = -3; send.connect(d); d.connect(lp); lp.connect(fb); const g = gain(0.42); lp.connect(g); g.connect(mg, 0, i % 2); });
  [0.019, 0.027].forEach((s, i) => { const d = dl(s), g = gain(0.5); send.connect(d); d.connect(g); g.connect(mg, 0, i); });
}
// עוצמה כללית: נקבעה במדידה (tests/missions/choir_sound.mjs), כך שהשיא מתחת ל-0.9
const GAIN = 1.25;

let BUF = null, job = null;
export const choirBuffer = () => BUF;
export function prepareChoir() {
  if (!job) job = renderChoir().then((b) => { BUF = b; return b; }).catch((e) => { console.warn('המקהלה לא רונדרה:', e && e.message); return null; });
  return job;
}
// הזיכרון (כ-16 מ"ב) משתחרר כשהכיכר מתפנה
export function dropChoir() { BUF = null; job = null; }
