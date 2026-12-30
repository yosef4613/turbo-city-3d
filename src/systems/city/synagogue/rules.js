// בית הכנסת הגדול — כללי הרחבה (כבוד המקום). createRules({ ctx, api, call, warn }) → { step(dt, inside), state() }
//   · נכנסים רק ברגל. העמודונים והחומה עוצרים רכב; כאן רשת הביטחון: רכב שהמרכז שלו עבר את הגבול חוזר לנקודה האחרונה
//     שבחוץ ועומד, עם הודעה אחת. רכב אחר (תנועה, משטרה, רכב של עבודה) — מפונה מהתחום.
//   · השחקן בתחום — המשטרה מחכה בכביש (police.sanctuary): בלי צפירה, בלי מעצר, והכוכבים נשמרים עד שיוצאים.
//   · הרדיו נשמע רק ברכב, ולכן ברחבה הוא ממילא שקט; מה שכן נשמע שם (מוזיקה של קטע מצולם, משפט של השדרן שנשאר מהרכב) —
//     נעצר, והתחנה חוזרת ביציאה. רעשי העיר יורדים (audio.quiet). שיחות ומשימות — לא נוגעים.
//   · בפנים: רחש רך של קהל, בלי מילים ובלי מנגינה, וצעדים עם הד — סינתזה, דרך audio.play.
// רחוק מהמקום (רוב המשחק): מיקום ובדיקת מרחק אחת, בלי הקצאות.
import { SYN, toWorld, headingOf } from './layout.js';
import { ONE, LOOP, noiseBuffers } from '../../audio/lib/sfxlib.js';

const NEAR = 200;                                   // מכאן והלאה (מהמרכז) בודקים
const L = SYN.lot, S = Math.sin(SYN.ang), K = Math.cos(SYN.ang);
const OUT_PAD = 2.5;                                // "בחוץ" לצורך הזיכרון: לפחות כך מהגבול
const TOLD_GAP = 30;                                // שניות בין הודעות
const PLAZA_K = 0.5, INSIDE_K = 0.05;               // רעשי העיר ברחבה / בפנים
const STEP_LEN = 0.74;
const HELD_KEY = 'synRadio';

// בתוך התחום — כמו inLot של layout.js, בלי מערכים (נקרא בכל צעד)
function inside2(x, z, pad) {
  const dx = x - SYN.C[0], dz = z - SYN.C[1], s = dx * S + dz * K;
  if (s < L.s0 - pad || s > L.s1 + pad) return false;
  return Math.abs(dx * K - dz * S) <= (s <= L.sMid + pad ? L.v : L.vFront) + pad;
}

// המקומות שבהם הניידות מחכות: בשני צידי הכניסה, כל אחת בנתיב שלה ופונה אל הכניסה
const WARD = {
  wait: [-40, 40, -56, 56, -72, 72].map((v) => {
    const p = toWorld(v, SYN.street + (v < 0 ? 2.7 : -2.7));
    return { x: p[0], z: p[1], heading: headingOf(v < 0 ? 1 : -1, 0) };
  }),
};

// ---------- הצליל של הפנים (בפורמט של ספריית הצלילים: LOOP / ONE) ----------
function echo(c, dest, taps, fb, cut) {
  const inp = c.createGain(), lp = c.createBiquadFilter(), back = c.createGain(), nodes = [inp, lp, back];
  lp.type = 'lowpass'; lp.frequency.value = cut; back.gain.value = fb;
  for (const [t, g] of taps) {
    const d = c.createDelay(1), dg = c.createGain();
    d.delayTime.value = t; dg.gain.value = g;
    inp.connect(d); d.connect(lp); lp.connect(dg); dg.connect(dest); nodes.push(d, dg);
  }
  lp.connect(back); back.connect(inp);
  return { inp, nodes };
}
/* רחש של אולם גדול: שלושה פסים של רעש מסונן, כל אחד עולה ויורד לאט בקצב אחר, והד ארוך וכהה. בלי הברות ובלי צליל בגובה מוגדר */
function hallHush(c, o) {
  const t0 = c.currentTime, out = c.createGain(); out.gain.value = 0; out.connect(o);
  const E = echo(c, out, [[0.061, 0.5], [0.097, 0.4], [0.143, 0.32]], 0.5, 1100);
  const src = [], nodes = [out, ...E.nodes];
  const bands = [['brown', 210, 0.8, 0.85, 0.07], ['pink', 430, 0.9, 0.3, 0.11], ['pink', 760, 1.1, 0.1, 0.173]];
  for (const [kind, f, q, g, lf] of bands) {
    const n = c.createBufferSource(); n.buffer = noiseBuffers(c)[kind]; n.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    const a = c.createGain(); a.gain.value = g;
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = lf; lg.gain.value = g * 0.35;
    const l2 = c.createOscillator(), lg2 = c.createGain(); l2.frequency.value = lf * 2.7; lg2.gain.value = g * 0.15;
    l.connect(lg); lg.connect(a.gain); l2.connect(lg2); lg2.connect(a.gain);
    n.connect(bp); bp.connect(a); a.connect(out); a.connect(E.inp);
    n.start(t0, Math.random() * 2); l.start(t0); l2.start(t0);
    src.push(n, l, l2); nodes.push(bp, a, lg, lg2);
  }
  return {
    set(p, t) { out.gain.setTargetAtTime(0.16 * (p && p.v != null ? p.v : 1), t, 1.1); }, // נכנס לאט (~3 שנ')
    stop(t) { for (const n of src) try { n.stop(t); } catch { /* כבר נעצר */ } setTimeout(() => { for (const n of nodes) try { n.disconnect(); } catch { /* */ } }, 900); },
  };
}
/* צעד על רצפת אבן באולם: נקישה עמומה ושלוש החזרות */
function hallStep(c, o, t, p) {
  const v = p && p.v != null ? p.v : 1, E = echo(c, o, [[0.085, 0.42], [0.16, 0.26], [0.27, 0.15]], 0.3, 1300);
  for (const [kind, type, f, g, d] of [['brown', 'lowpass', 240, 0.5, 0.05], ['white', 'bandpass', 1500, 0.07, 0.02]]) {
    const n = c.createBufferSource(); n.buffer = noiseBuffers(c)[kind];
    const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f * (0.9 + Math.random() * 0.2);
    const e = c.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g * v, t + 0.004); e.gain.setTargetAtTime(0, t + 0.006, d);
    n.connect(b); b.connect(e); e.connect(o); e.connect(E.inp); n.start(t, Math.random() * 2, 0.4);
  }
  setTimeout(() => { for (const n of E.nodes) try { n.disconnect(); } catch { /* */ } }, 2200);
  return t + 1.4;
}

export function createRules({ ctx, api, call, warn }) {
  LOOP.synHush = hallHush; ONE.synStep = hallStep;
  const pos = {}, last = { on: false, x: 0, z: 0, heading: 0 }, cars = [], foot = { on: false, x: 0, z: 0, d: 0 };
  const st = { near: false, zone: 'out', t: 0, tick: 0, toldAt: -1e9, evicted: 0, swept: 0, hush: null, held: null, quiet: 1, line: null, ward: false };

  // התחנה שהופסקה כאן, אם המשחק נסגר באמצע — חוזרת בכניסה הבאה למשחק
  try { const h = ctx.storage.get(HELD_KEY); if (h) st.held = String(h); } catch { /* בלי אחסון */ }
  const keepHeld = (id) => { st.held = id; try { ctx.storage.set(HELD_KEY, id || ''); } catch { /* */ } };

  // משפט של הרדיו (שדרן, חדשות) שהתחיל ברכב
  ctx.on('audio:voice-start', (e) => {
    if (!e || e.channel !== 'radio') return;
    if (st.zone === 'out') st.line = e.id; else call('audio', 'stopVoice', e.id);
  });
  ctx.on('audio:voice-end', (e) => { if (e && e.id === st.line) st.line = null; });
  ctx.on('core:mode', (e) => {
    if (!e || e.mode === 'play') return;
    hush(false);
    if (e.mode === 'cutscene' && st.zone !== 'out') radio(true); // בקטע מצולם הרדיו מתנגן גם ברגל (והצעדים עומדים)
  });

  // ---------- רכבים ----------
  function freeRoad(x, z) {
    const C = api('city'), V = api('vehicles');
    if (!C || !C.nearestRoad) return null;
    const base = C.nearestRoad(x, z, 200);
    if (!base || !Number.isFinite(base.x)) return null;
    const fx = Math.sin(base.heading || 0), fz = -Math.cos(base.heading || 0);
    for (const k of [0, 9, -9, 18, -18, 27, -27, 40, -40]) {
      const q = k ? C.nearestRoad(base.x + fx * k, base.z + fz * k, 40) : base;
      if (q && Number.isFinite(q.x) && !inside2(q.x, q.z, 1) && !V.nearest(q.x, q.z, 5)) return q;
    }
    return base;
  }
  function evictPlayer(vid) {
    const to = last.on ? last : freeRoad(pos.x, pos.z);
    if (!to) return;
    call('vehicles', 'teleport', vid, { x: to.x, z: to.z, heading: to.heading });
    st.evicted++;
    if (st.t - st.toldAt > TOLD_GAP) { st.toldAt = st.t; call('ui', 'toast', 'לרחבה נכנסים ברגל', { kind: 'info', icon: 'shul' }); }
  }
  function sweep(mine) {
    const V = api('vehicles');
    if (!V || !V.listInto) return;
    V.listInto(cars);
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (c.id === mine || !inside2(c.x, c.z, 0)) continue;
      st.swept++;
      if (call('traffic', 'isAi', c.id)) { call('traffic', 'clearArea', c.x, c.z, 3); if (!V.get(c.id)) continue; }
      const q = freeRoad(c.x, c.z);
      if (q) V.teleport(c.id, { x: q.x, z: q.z, heading: q.heading || 0 });
    }
  }

  // ---------- הרדיו והרעש ----------
  function radio(on) {
    const now = call('audio', 'station');
    if (on) {
      if (!now || now === 'off') return;
      keepHeld(now); call('audio', 'setStation', 'off');
    } else if (st.held) {
      const id = st.held; keepHeld(null);
      if (now === 'off') call('audio', 'setStation', id); // השחקן בחר בינתיים תחנה אחרת — לא נוגעים
    }
  }
  function quiet(k) { if (k !== st.quiet) { st.quiet = k; call('audio', 'quiet', k); } }
  function hush(on) {
    if (on && st.hush == null) st.hush = call('audio', 'play', 'synHush', { loop: true, volume: 0.5 }) || null;
    else if (!on && st.hush != null) { call('audio', 'stop', st.hush); st.hush = null; }
  }
  function steps() {
    const C = api('city'), I = C && C.synagogue && C.synagogue(), p = I && I.interior && I.interior() && I.interior().pos();
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) { foot.on = false; return; }
    if (foot.on) {
      const d = Math.hypot(p.x - foot.x, p.z - foot.z);
      if (d < 2) foot.d += d; // יותר מזה — קפיצה, לא הליכה
      if (foot.d > STEP_LEN) { foot.d = 0; call('audio', 'play', 'synStep', { volume: 0.55 }); }
    }
    foot.on = true; foot.x = p.x; foot.z = p.z;
  }

  function enterZone(z) {
    const was = st.zone;
    st.zone = z;
    if (was === 'out') {
      st.ward = true; call('police', 'sanctuary', WARD);
      if (st.line) { call('audio', 'stopVoice', st.line); st.line = null; }
    }
    quiet(z === 'in' ? INSIDE_K : PLAZA_K);
    if (z !== 'in') { hush(false); foot.on = false; foot.d = 0; }
  }
  function leaveZone() {
    st.zone = 'out';
    st.ward = false;
    call('police', 'sanctuary', null);
    quiet(1); hush(false); radio(false); foot.on = false; foot.d = 0;
  }

  function step(dt, inside) {
    const P = api('player');
    if (!P) return;
    st.t += dt;
    if (P.positionInto) { if (!P.positionInto(pos)) return; } else { const p = P.position && P.position(); if (!p) return; pos.x = p.x; pos.z = p.z; pos.heading = p.heading; }
    { const V = api('vehicles'), a = V && V.airState ? V.airState() : null; if (a && a.agl > 3) return; } // r5-fly: טסים מעל — לא נכנסו לרחבה
    const dx = pos.x - SYN.C[0], dz = pos.z - SYN.C[1];
    if (!inside && dx * dx + dz * dz > NEAR * NEAR) {
      if (st.near) { st.near = false; last.on = false; if (st.zone !== 'out') leaveZone(); }
      if (st.held && st.zone === 'out') radio(false);
      return;
    }
    st.near = true;
    st.tick++;
    const vid = inside ? null : P.vehicle();
    if (vid) {
      if (inside2(pos.x, pos.z, 0)) { evictPlayer(vid); return; }
      if (!inside2(pos.x, pos.z, OUT_PAD)) { last.on = true; last.x = pos.x; last.z = pos.z; last.heading = pos.heading || 0; }
    }
    const z = inside ? 'in' : !vid && inside2(pos.x, pos.z, 0) ? 'plaza' : 'out';
    if (z !== st.zone) { if (z === 'out') leaveZone(); else enterZone(z); }
    if (st.tick % 30 === 0) sweep(vid);
    if (z === 'in') { if (st.hush == null && st.tick % 30 === 1) hush(true); steps(); }
  }

  return {
    step(dt, inside) { try { step(dt, inside); } catch (e) { warn('כללים — ' + (e && e.message)); } },
    state: () => ({ near: st.near, zone: st.zone, evicted: st.evicted, swept: st.swept, ward: st.ward, held: st.held, quiet: st.quiet, hush: st.hush != null }),
  };
}
