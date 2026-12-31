// הצלילים של החידות: סינתזה בלבד, דרך ערוץ האפקטים של המשחק (העוצמה והשתיקה לפי ההגדרות). הרכבת עצמה (גלגלים, צופר, בלימה) — מהרכבות של העיר.
export const N = (m) => 440 * 2 ** ((m - 69) / 12);
export function createSound(call) {
  let ac = null, out = null, noise = null;
  function init() {
    if (ac) return true; const c = call('audio', 'context'), bus = call('audio', 'sfxOut'); if (!c || !bus) return false;
    ac = c; out = c.createGain(); out.gain.value = 0.8; out.connect(bus); noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return true;
  }
  const env = (g, t, v, att, dur) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, att + 0.02)); };
  function tone(f, dur = 0.2, o = {}) {
    if (!init()) return; const t = ac.currentTime + (o.at || 0), osc = ac.createOscillator(), g = ac.createGain(); osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    if (o.vib) { const l = ac.createOscillator(), k = ac.createGain(); l.frequency.value = o.vib; k.gain.value = f * 0.012; l.connect(k); k.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.1); }
    env(g, t, o.vol ?? 0.22, o.att || 0.01, dur); osc.connect(g); g.connect(out); osc.start(t); osc.stop(t + dur + 0.05);
  }
  function hiss(dur = 0.2, o = {}) {
    if (!init()) return; const t = ac.currentTime + (o.at || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = o.ft || 'bandpass'; f.frequency.setValueAtTime(o.f || 1200, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur); f.Q.value = o.q ?? 1;
    env(g, t, o.vol ?? 0.2, o.att || 0.01, dur); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  const SFX = {
    click: () => tone(1700, 0.04, { type: 'square', vol: 0.05 }),
    pick: () => { tone(660, 0.1, { vol: 0.16 }); tone(990, 0.16, { at: 0.07, vol: 0.15 }); },
    unlock: () => { hiss(0.05, { f: 3200, q: 4, vol: 0.3 }); hiss(0.06, { f: 2200, q: 4, vol: 0.3, at: 0.12 }); tone(1320, 0.3, { at: 0.15, type: 'triangle', vol: 0.12 }); },
    locked: () => { hiss(0.06, { f: 900, q: 3, vol: 0.35 }); hiss(0.06, { f: 700, q: 3, vol: 0.35, at: 0.1 }); },
    solve: () => [72, 76, 79, 84].forEach((m, i) => tone(N(m), 0.4, { at: i * 0.09, type: 'triangle', vol: 0.18 })),
    error: () => tone(170, 0.3, { type: 'sawtooth', to: 90, vol: 0.1 }),
    door: () => { hiss(0.7, { ft: 'lowpass', f: 900, f2: 240, vol: 0.35, att: 0.1 }); hiss(0.14, { f: 280, q: 2, vol: 0.45, at: 0.68 }); },
    paper: () => { hiss(0.18, { ft: 'highpass', f: 2600, vol: 0.14 }); hiss(0.12, { ft: 'highpass', f: 3600, vol: 0.1, at: 0.1 }); },
    coin: () => { tone(988, 0.1, { type: 'square', vol: 0.07 }); tone(1319, 0.4, { at: 0.08, type: 'square', vol: 0.07 }); },
    gold: () => { [84, 88, 91, 96, 100].forEach((m, i) => tone(N(m), 0.6, { at: i * 0.07, vol: 0.11 })); hiss(0.9, { ft: 'highpass', f: 6000, vol: 0.05, at: 0.1 }); },
    ticket: () => { hiss(0.25, { ft: 'highpass', f: 3000, vol: 0.12 }); [67, 71, 74, 79].forEach((m, i) => tone(N(m), 0.45, { at: 0.15 + i * 0.08, type: 'triangle', vol: 0.14 })); },
    steam: () => hiss(1.3, { f: 2600, f2: 900, q: 0.7, vol: 0.22, att: 0.05 }),
    bell: () => [1, 2.76, 5.4].forEach((k, i) => tone(880 * k, 1.6 / (i + 1), { vol: 0.14 / (i + 1) })),
    clank: () => { hiss(0.15, { ft: 'lowpass', f: 600, vol: 0.5 }); tone(210, 0.25, { type: 'triangle', vol: 0.2 }); },
    whistle: () => { tone(740, 1.5, { vol: 0.1, att: 0.08, vib: 5 }); tone(932, 1.5, { vol: 0.08, att: 0.08, vib: 5 }); hiss(1.5, { f: 1800, q: 2, vol: 0.05 }); },
    slide: () => hiss(0.12, { f: 600, q: 1, vol: 0.18 }), beep: () => tone(760, 0.12, { vol: 0.14 }), whoosh: () => hiss(0.55, { f: 400, f2: 2400, q: 0.8, vol: 0.2, att: 0.18 }),
    spark: () => { hiss(0.4, { ft: 'highpass', f: 4000, vol: 0.16 }); [96, 100, 103].forEach((m, i) => tone(N(m), 0.3, { at: i * 0.05, vol: 0.05 })); }, page: () => hiss(0.22, { f: 1800, f2: 4000, q: 0.6, vol: 0.1 }),
  };
  return { init, tone, hiss, midi: N, sfx(n) { try { if (init() && SFX[n]) SFX[n](); } catch { /* בלי צליל */ } }, dispose() { if (out) { try { out.disconnect(); } catch { /* */ } } ac = out = null; } };
}
