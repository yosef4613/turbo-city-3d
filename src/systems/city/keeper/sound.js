// "שומר האור" — הצלילים הקטנים של החידות (מהמשחק המקורי של הבעלים): צלילי פעמון, מורס, גלגלי שיניים. מתחבר להקשר השמע של המשחק, בעוצמת האפקטים.
export function createSound({ context, volume }) {
  let ac = null, master = null, noise = null;
  function init() {
    const c = context(); if (!c || c.state !== 'running') return false; if (ac === c) { master.gain.value = 0.8 * volume(); return true; }
    ac = c; master = ac.createGain(); master.gain.value = 0.8 * volume(); master.connect(ac.destination);
    const len = ac.sampleRate * 2, d = (noise = ac.createBuffer(1, len, ac.sampleRate)).getChannelData(0); let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.6 + b * 2.2; }
    return true;
  }
  const env = (g, t, v, att, dur) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, att + 0.01)); };
  /** צליל נקי: תדר, אורך, {type, to, vol, at, att} */
  function tone(f, dur = 0.2, o = {}) {
    if (!init()) return; const t = ac.currentTime + (o.at || 0), s = ac.createOscillator(), g = ac.createGain(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    env(g, t, o.vol ?? 0.22, o.att || 0.01, dur); s.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
  }
  /** רעש מסונן: אורך, {ft, f, f2, q, vol, at, att} */
  function hiss(dur = 0.2, o = {}) {
    if (!init()) return; const t = ac.currentTime + (o.at || 0), s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(); f.type = o.ft || 'bandpass'; f.frequency.setValueAtTime(o.f || 1200, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur); f.Q.value = o.q ?? 1;
    const g = ac.createGain(); env(g, t, o.vol ?? 0.2, o.att || 0.01, dur); s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  const N = (m) => 440 * 2 ** ((m - 69) / 12);
  const SFX = {
    click: () => tone(1700, 0.04, { type: 'square', vol: 0.05 }),
    pick: () => { tone(660, 0.1, { vol: 0.16 }); tone(990, 0.16, { at: 0.07, vol: 0.15 }); },
    unlock: () => { hiss(0.05, { f: 3200, q: 4, vol: 0.3 }); hiss(0.06, { f: 2200, q: 4, vol: 0.3, at: 0.12 }); tone(1320, 0.3, { at: 0.15, type: 'triangle', vol: 0.12 }); },
    locked: () => { hiss(0.06, { f: 900, q: 3, vol: 0.35 }); hiss(0.06, { f: 700, q: 3, vol: 0.35, at: 0.1 }); },
    solve: () => [72, 76, 79, 84].forEach((m, i) => tone(N(m), 0.45, { at: i * 0.09, type: 'triangle', vol: 0.17 })),
    error: () => tone(170, 0.3, { type: 'sawtooth', to: 90, vol: 0.1 }),
    door: () => { hiss(0.9, { f: 380, f2: 620, q: 8, vol: 0.12, att: 0.2 }); hiss(0.5, { ft: 'lowpass', f: 500, vol: 0.3, at: 0.6 }); },
    creak: () => hiss(0.7, { f: 420, f2: 700, q: 12, vol: 0.1, att: 0.2 }),
    paper: () => { hiss(0.18, { ft: 'highpass', f: 2600, vol: 0.14 }); hiss(0.12, { ft: 'highpass', f: 3600, vol: 0.1, at: 0.1 }); },
    coin: () => { tone(988, 0.1, { type: 'square', vol: 0.07 }); tone(1319, 0.4, { at: 0.08, type: 'square', vol: 0.07 }); },
    gold: () => { [84, 88, 91, 96, 100].forEach((m, i) => tone(N(m), 0.7, { at: i * 0.07, vol: 0.11 })); hiss(1, { ft: 'highpass', f: 6000, vol: 0.05, at: 0.1 }); },
    page: () => { hiss(0.3, { f: 1800, f2: 4200, q: 0.6, vol: 0.12 }); [64, 67, 71, 76].forEach((m, i) => tone(N(m), 0.5, { at: 0.2 + i * 0.09, type: 'triangle', vol: 0.12 })); },
    splash: () => { hiss(0.5, { ft: 'lowpass', f: 1600, f2: 300, vol: 0.35, att: 0.01 }); hiss(0.3, { ft: 'highpass', f: 3000, vol: 0.1, at: 0.05 }); },
    bell: () => [1, 2.76, 5.4].forEach((k, i) => tone(660 * k, 2 / (i + 1), { vol: 0.16 / (i + 1) })),
    horn: () => { tone(98, 2.2, { type: 'sawtooth', vol: 0.09, att: 0.15 }); tone(147, 2.2, { type: 'sawtooth', vol: 0.06, att: 0.15 }); hiss(2.2, { ft: 'lowpass', f: 300, vol: 0.1, att: 0.2 }); },
    gear: () => { for (let i = 0; i < 4; i++) hiss(0.03, { f: 2600, q: 5, vol: 0.16, at: i * 0.06 }); },
    lever: () => { hiss(0.12, { ft: 'lowpass', f: 500, vol: 0.45 }); tone(140, 0.25, { type: 'triangle', vol: 0.2, at: 0.02 }); },
    valve: () => hiss(1.1, { f: 2800, f2: 1200, q: 0.8, vol: 0.16, att: 0.08 }),
    ignite: () => { hiss(0.6, { f: 300, f2: 2400, q: 0.7, vol: 0.3, att: 0.25 }); hiss(2.2, { ft: 'lowpass', f: 400, vol: 0.22, at: 0.5, att: 0.4 }); },
    chime: () => [79, 83, 86].forEach((m, i) => tone(N(m), 1.2, { at: i * 0.12, vol: 0.1 })),
    beep: () => tone(760, 0.12, { vol: 0.14 }),
    whoosh: () => hiss(0.55, { f: 400, f2: 2400, q: 0.8, vol: 0.2, att: 0.18 }),
    spark: () => { hiss(0.4, { ft: 'highpass', f: 4000, vol: 0.16 }); [96, 100, 103].forEach((m, i) => tone(N(m), 0.3, { at: i * 0.05, vol: 0.05 })); },
    slide: () => hiss(0.18, { f: 700, q: 1, vol: 0.2 }),
    drawer: () => { hiss(0.28, { f: 500, f2: 300, q: 2, vol: 0.25 }); hiss(0.06, { ft: 'lowpass', f: 400, vol: 0.3, at: 0.27 }); },
    glass: () => [2400, 3100, 3900].forEach((f, i) => tone(f, 0.5, { at: i * 0.03, vol: 0.04 })),
    thunder: (near = 1) => { hiss(0.35, { f: 900, q: 0.5, vol: 0.25 * near }); hiss(4, { ft: 'lowpass', f: 260, f2: 50, vol: 0.55 * near, att: 0.05 }); hiss(2.6, { ft: 'lowpass', f: 120, vol: 0.35 * near, at: 0.4, att: 0.3 }); }
  };
  return { tone, hiss, midi: N, sfx(n, a) { try { if (SFX[n]) SFX[n](a); } catch { /* שמע לא עוצר משחק */ } }, dispose() { try { if (master) master.disconnect(); } catch { /* */ } ac = master = null; } };
}
