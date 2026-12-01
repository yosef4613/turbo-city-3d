/* ===== src/systems/audio/cars.js — הקולות של כלי הרכב (סבב 2) =====
   כל עדכון (20 בשנייה, מ-frame של המערכת): הרכב של השחקן + עד 5 הרכבים הקרובים (עד 110 מ׳) — סה"כ 6 מנועים לכל היותר.
   - המנוע (LOOP 'motor' — sfx_more.js) לפי vehicles.telemetry: rpm, gear, load (מצערת), slip, nitro, onGround. אין telemetry — מהמהירות
     (engineParams של הספרייה: 5 הילוכים). הרכב של השחקן — "צמוד לראש" (בלי מרחב); האחרים — PannerNode במקום שלהם, עם דופלר מקורב.
   - החלפת הילוך (gear משתנה): נקישה + "נשימה" קצרה בעומס. עזיבת גז בסל"ד גבוה: פיצוצי אגזוז.
   - החלקה (slip): חריקת צמיגים. בלימה חזקה (תאוטה > 5 מ׳/שנ׳²): חריקת בלמים. ניטרו: "ווש" ושריקה. צופר (H) ברכב של השחקן.
   - ניידות: צפירה כשיש רמת חיפוש. סירות: LOOP 'boat'. ברגל: צעדים לפי המשטח.
   engine(vid, {rpm, load, gear, slip?, kmh?, nitro?}) של ה-api — עוקף את ה-telemetry ל-0.6 שנ׳ (לקטעים מצולמים ולבדיקה). ===== */
import { engineParams } from './lib/sfxlib.js';

const MAX_ENGINES = 6, RANGE = 110, C_SOUND = 343;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function createCars(S) {
  // S — המערבל (lib/mixer.js)
  const prev = new Map();           // vid → {kmh, gear, load, nitro, x, z, t, shiftT}
  const manual = new Map();         // vid → {rpm, load, gear, slip, kmh, until}
  const nitroOn = new Map();
  let stepT = 0, lastT = 0, nitroSeen = false;
  const out = { engines: 0, list: [] };

  function telemetryOf(V, id, v, now) {
    const m = manual.get(id);
    if (m && m.until > now) return { rpm: m.rpm, gear: m.gear || 1, load: m.load ?? 0.5, slip: m.slip || 0, nitro: m.nitro || 0, onGround: true, kmh: m.kmh ?? (v ? v.kmh : 40) };
    const t = V && V.telemetry ? V.telemetry(id) : null;
    if (t && Number.isFinite(t.rpm)) return { ...t, kmh: v ? Math.abs(v.kmh ?? v.speed * 3.6) : 0 };
    const kmh = v ? Math.abs(v.kmh ?? (v.speed || 0) * 3.6) : 0, ep = engineParams(kmh);
    return { rpm: ep.f * 30, gear: 1, load: ep.th, slip: 0, nitro: 0, onGround: true, kmh };
  }

  /**
   * tick(env): env = { now (ac time), dt, V (vehicles api), playerVid, playerMode, playerPos, lis {x,y,z}, wanted, horn, surface(x,z), kindOf(type) }
   */
  function tick(env) {
    const { now, V } = env, dt = Math.max(0.02, Math.min(0.25, now - (lastT || now - 0.05))); lastT = now;
    const list = (V && V.list && V.list()) || [];
    const L = env.lis, cand = [];
    for (const v of list) {
      if (v.id === env.playerVid) continue;
      const dx = v.x - L.x, dz = v.z - L.z, d2 = dx * dx + dz * dz;
      if (d2 < RANGE * RANGE) cand.push([d2, v]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    const chosen = [];
    if (env.playerVid && env.playerMode === 'drive') { const pv = list.find((v) => v.id === env.playerVid) || (V && V.get && V.get(env.playerVid)); if (pv) chosen.push([0, pv, true]); }
    for (const [d2, v] of cand) { if (chosen.length >= MAX_ENGINES) break; chosen.push([d2, v, false]); }
    for (const [id, m] of manual) if (m.until > now && !chosen.some((c) => c[1].id === id) && !list.some((v) => v.id === id)) chosen.unshift([0, { id, type: 'demo', x: L.x, y: L.y, z: L.z, kmh: m.kmh ?? 40 }, true]);
    out.engines = 0; out.list.length = 0;
    for (const [, v, mine] of chosen.slice(0, MAX_ENGINES)) voice(env, v, mine, now, dt);
    // סירנות של ניידות קרובות כשיש רמת חיפוש
    if (env.wanted > 0) {
      let n = 0;
      for (const v of list) {
        if (n >= 2 || (v.type !== 'police' && v.type !== 'police_car')) continue;
        const dx = v.x - L.x, dz = v.z - L.z; if (dx * dx + dz * dz > 320 * 320) continue;
        S.loop('siren:' + v.id, 'siren', { v: 1 }, { pos: { x: v.x, y: (v.y || 0) + 1.6, z: v.z }, ref: 18, max: 320, prio: 3 }); n++;
      }
    }
    // צופר
    if (env.horn && env.playerMode === 'drive') S.loop('horn:player', 'horn', { on: 1, v: 1, low: env.playerKind === 'truck' || env.playerKind === 'bus' ? 1 : 0 }, { sub: 'player', prio: 5, fast: true });
    // צעדים
    if (env.playerMode === 'foot' && env.playerPos) {
      const k = env.playerPos.kmh || 0;
      if (k > 1.5) {
        const iv = k > 11 ? 0.31 : 0.52; stepT -= dt;
        if (stepT <= 0) { stepT = iv; S.play('step', { surf: env.surface ? env.surface(env.playerPos.x, env.playerPos.z) : 'road', run: k > 11, v: 0.7 }, { sub: 'player', prio: 3 }); }
      } else stepT = 0;
    }
    for (const id of [...prev.keys()]) if (prev.get(id).t < now - 2) prev.delete(id);
  }

  function voice(env, v, mine, now, dt) {
    const T = telemetryOf(env.V, v.id, v, now), kind = env.kindOf ? env.kindOf(v.type) : 'car';
    const p = prev.get(v.id) || { kmh: T.kmh, gear: T.gear, load: T.load, nitro: 0, x: v.x, z: v.z, t: now, shiftT: 0 };
    const pos = mine ? null : { x: v.x, y: (v.y || 0) + 0.7, z: v.z };
    const o = mine ? { sub: 'player', prio: 5, fast: true } : { pos, ref: kind === 'car' ? 7 : 10, max: RANGE, prio: 2 };
    const key = v.id;
    // דופלר מקורב: המהירות הרדיאלית ביחס למאזין (לרכבים אחרים)
    let dop = 1;
    if (!mine && p.t < now) {
      const L = env.lis, d0 = Math.hypot(p.x - L.x, p.z - L.z), d1 = Math.hypot(v.x - L.x, v.z - L.z), vr = (d1 - d0) / Math.max(0.03, now - p.t);
      dop = cl(C_SOUND / (C_SOUND + cl(vr, -60, 60)), 0.85, 1.18);
    }
    let nOn = false;
    if (kind === 'boat') {
      S.loop('eng:' + key, 'boat', { s: cl(T.kmh / 60), v: 1 }, o);
    } else {
      let load = T.load;
      if (T.gear > p.gear && p.gear > 0 && T.kmh > 8) { p.shiftT = now + 0.14; if (mine) S.play('gearShift', { v: 0.8 }, { sub: 'player', prio: 3 }); }
      if (now < p.shiftT) load *= 0.15;
      // עזיבת גז בסל"ד גבוה → פיצוצי אגזוז
      if (mine && p.load > 0.65 && T.load < 0.15 && T.rpm > 4300 && kind === 'car') S.play('pop', { v: 0.55 }, { sub: 'player', prio: 3 });
      const air = T.onGround === false;
      S.loop('eng:' + key, 'motor', { rpm: Math.round(T.rpm * (air ? 1.08 : 1) * dop), load: air ? load * 0.6 : load, cyl: kind === 'truck' || kind === 'bus' ? 6 : 4, kind, v: mine ? 1 : 0.85, ev: T.ev ? 1 : 0 }, o);
      out.engines++;
      if (out.list.length < MAX_ENGINES) out.list.push([key, Math.round(T.rpm), T.gear, +(+load).toFixed(2)]);
      // צמיגים
      const slip = cl(T.slip || 0);
      if (T.onGround !== false && slip > 0.18 && T.kmh > 12) S.loop('skid:' + key, 'skid', { s: cl((slip - 0.18) / 0.6), kmh: T.kmh, v: mine ? 1 : 0.9 }, mine ? { sub: 'player', prio: 4, fast: true } : { pos, ref: 9, max: 140, prio: 2, fast: true });
      // בלמים: תאוטה חזקה בלי החלקה
      const decel = ((p.kmh - T.kmh) / 3.6) / Math.max(0.03, now - p.t || dt);
      if (decel > 5 && T.kmh > 4 && slip < 0.3 && T.onGround !== false) S.loop('brake:' + key, 'brake', { sq: T.kmh < 35 ? 0.8 : 0.25, scrub: cl(decel / 14), v: mine ? 0.9 : 0.7 }, mine ? { sub: 'player', prio: 3, fast: true } : { pos, ref: 8, max: 90, prio: 1, fast: true });
      // ניטרו: לפי האירוע vehicle:nitro אם המערכת פולטת אותו; אחרת לפי telemetry (בגיבוי: 1 כשלוחצים)
      // סדר העדיפות: telemetry.nitroOn (סבב 3) → האירוע vehicle:nitro → nitro > 0 (גיבוי / engine() ידני)
      nOn = T.nitroOn !== undefined ? !!T.nitroOn : nitroSeen ? !!nitroOn.get(key) : T.nitro > 0;
      if (nOn) {
        if (!(p.nitro > 0)) { if (mine) S.play('nitroOn', { v: 0.9 }, { sub: 'player', prio: 4 }); else S.play('nitroOn', { v: 0.7 }, { pos, ref: 8, max: 100, prio: 2 }); } S.loop('nitro:' + key, 'nitro', { v: mine ? 1 : 0.8 }, mine ? { sub: 'player', prio: 4 } : { pos, ref: 8, max: 100, prio: 1 }); }
    }
    p.kmh = T.kmh; p.gear = T.gear; p.load = T.load; p.nitro = nOn ? 1 : 0; p.x = v.x; p.z = v.z; p.t = now;
    prev.set(v.id, p);
  }

  return {
    tick,
    manual(vid, q, now) { manual.set(vid, { ...q, until: now + 0.6 }); },
    nitroEvent(vid, on) { nitroSeen = true; nitroOn.set(vid, !!on); },
    stats: () => ({ engines: out.engines, list: out.list.slice() }),
  };
}
