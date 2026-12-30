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
  let maxE = MAX_ENGINES;            // הירידה החיננית (index.js govern) מורידה אותו במחשב עמוס
  const _list = [], candD = new Float64Array(MAX_ENGINES), candV = [], chV = [], chMine = [];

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
    // r6-cpu: הרשימה לתוך מערך קבוע (vehicles.listInto), והבחירה של הקרובים בלי מערך זוגות ומיון של הכול
    const list = (V && (V.listInto ? V.listInto(_list, true) : V.list && V.list())) || [];
    const L = env.lis;
    let n = 0;
    let pv = null;
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      if (v.id === env.playerVid) { pv = v; continue; }
      const dx = v.x - L.x, dz = v.z - L.z, d2 = dx * dx + dz * dz;
      if (d2 >= RANGE * RANGE) continue;
      // הכנסה ממוינת ל-MAX_ENGINES הקרובים (שווים — לפי סדר הרשימה, כמו מיון יציב)
      if (n === MAX_ENGINES && d2 >= candD[n - 1]) continue;
      let k = n < MAX_ENGINES ? n++ : n - 1;
      while (k > 0 && candD[k - 1] > d2) { candD[k] = candD[k - 1]; candV[k] = candV[k - 1]; k--; }
      candD[k] = d2; candV[k] = v;
    }
    chV.length = 0; chMine.length = 0;
    if (env.playerVid && env.playerMode === 'drive') { if (!pv && V && V.get) pv = V.get(env.playerVid); if (pv) { chV.push(pv); chMine.push(true); } }
    for (let k = 0; k < n && chV.length < MAX_ENGINES; k++) { chV.push(candV[k]); chMine.push(false); }
    for (let k = 0; k < n; k++) candV[k] = null;
    for (const [id, m] of manual) if (m.until > now && !chV.some((c) => c.id === id) && !list.some((v) => v.id === id)) { chV.unshift({ id, type: 'demo', x: L.x, y: L.y, z: L.z, kmh: m.kmh ?? 40 }); chMine.unshift(true); }
    out.engines = 0; out.list.length = 0;
    for (let k = 0; k < chV.length && k < maxE; k++) voice(env, chV[k], chMine[k], now, dt);
    // סירנות של ניידות קרובות כשיש רמת חיפוש
    if (env.wanted > 0) {
      let n = 0;
      for (const v of list) {
        if (n >= 2 || (v.type !== 'police' && v.type !== 'police_car')) continue;
        const dx = v.x - L.x, dz = v.z - L.z; if (dx * dx + dz * dz > 320 * 320) continue;
        const tm = env.V && env.V.telemetry ? env.V.telemetry(v.id) : null; if (tm && tm.siren === false) continue; // ניידת שמחכה בשקט (r4-synagogue)
        S.loop('siren:' + v.id, 'siren', { v: 1 }, { pos: { x: v.x, y: (v.y || 0) + 1.6, z: v.z }, ref: 18, max: 320, prio: 3 }); n++;
      }
    }
    // צופר
    if (env.horn && env.playerMode === 'drive' && !(chV.length && chMine[0] && (chV[0].type === 'bicycle' || chV[0].type === 'horse'))) S.loop('horn:player', 'horn', { on: 1, v: 1, low: env.playerKind === 'truck' || env.playerKind === 'bus' ? 1 : 0 }, { sub: 'player', prio: 5, fast: true });
    // צעדים
    if (env.playerMode === 'foot' && env.playerPos) {
      const k = env.playerPos.kmh || 0;
      if (k > 1.5) {
        const iv = k > 11 ? 0.31 : 0.52; stepT -= dt;
        if (stepT <= 0) { stepT = iv; S.play('step', { surf: env.surface ? env.surface(env.playerPos.x, env.playerPos.z) : 'road', run: k > 11, v: 0.7 }, { sub: 'player', prio: 3 }); }
      } else stepT = 0;
    }
    for (const [id, p] of prev) if (p.t < now - 2) prev.delete(id);
  }

  // (r6-bikes) אופניים: בלי מנוע ובלי צמיגים. שלי: מדוושים — שקשוק שרשרת עדין כל חצי סיבוב; מתגלגלים — תקתוק גלגל חופשי;
  // H — פעמון. (הצלילים קיימים: clockTick, ding)
  let tickT = 0, bellDown = false, hoofK = 0;
  function bike(env, v, dt) {
    const p = env.V && env.V.pedals ? env.V.pedals(v.id, _ped) : null;
    if (!p) return;
    if (env.horn && !bellDown) S.play(p.horse ? 'neigh' : 'ding', { v: 0.45 }, { sub: 'player', prio: 3 });
    bellDown = !!env.horn;
    if (p.horse) { const k = Math.floor((p.a * 2) / Math.PI); if (k !== hoofK && !p.air && p.kmh > 0.6) S.play('hoof', { v: 0.18 + Math.min(0.3, p.kmh * 0.008) }, { sub: 'player', prio: 2 }); hoofK = k; return; }
    if ((tickT -= dt) > 0 || p.kmh < 2) return;
    if (p.on) { tickT = Math.max(0.2, 0.43 - p.kmh * 0.008); S.play('clockTick', { v: 0.16 }, { sub: 'player', prio: 1 }); }
    else { tickT = Math.max(0.055, 1.4 / p.kmh); S.play('clockTick', { v: 0.22 }, { sub: 'player', prio: 1 }); }
  }
  const _ped = {};

  function voice(env, v, mine, now, dt) {
    if (v.type === 'bicycle' || v.type === 'horse') { if (mine) bike(env, v, dt); return; }
    const T = telemetryOf(env.V, v.id, v, now), kind = env.kindOf ? env.kindOf(v.type) : 'car';
    const p = prev.get(v.id) || { kmh: T.kmh, gear: T.gear, load: T.load, nitro: 0, x: v.x, z: v.z, t: now, shiftT: 0 };
    const pos = mine ? null : { x: v.x, y: (v.y || 0) + 0.7, z: v.z };
    const o = mine ? { sub: 'player', prio: 5, fast: true } : { pos, ref: kind === 'car' ? 7 : 10, max: RANGE, prio: 2 };
    const key = mine ? 'me:' + v.id : v.id;   // הרכב שלי והרכב של אחרים — לולאות נפרדות (המנוע שלי מלא ובמרכז; של אחרים — רזה ובמרחב)
    // דופלר מקורב: המהירות הרדיאלית ביחס למאזין (לרכבים אחרים)
    let dop = 1;
    if (!mine && p.t < now) {
      const L = env.lis, d0 = Math.hypot(p.x - L.x, p.z - L.z), d1 = Math.hypot(v.x - L.x, v.z - L.z), vr = (d1 - d0) / Math.max(0.03, now - p.t);
      dop = cl(C_SOUND / (C_SOUND + cl(vr, -60, 60)), 0.85, 1.18);
    }
    let nOn = false;
    if (kind === 'boat') {
      S.loop('eng:' + key, 'boat', { s: cl(T.kmh / 60), v: v.type === 'boat_s720' ? 0.18 : 1 }, o); // מפרשית — כמעט בלי מנוע
    } else if (kind === 'air') { // r5-fly: מסוק — הלהבים; מטוס — מנוע בוכנה נמוך
      if (T.rpm < 60) { /* כבוי */ } else if (v.type.startsWith('heli')) S.loop('eng:' + key, 'heli', { s: cl(T.rpm / 2500), v: (mine ? 0.9 : 1) * cl(T.rpm / 1800) }, o);
      else S.loop('eng:' + key, 'motor', { rpm: Math.round(T.rpm * 1.25 * dop), load: 0.35 + 0.6 * cl(T.load), cyl: 4, kind: 'truck', v: mine ? 0.95 : 1, ev: 0, lite: mine ? 0 : 1 }, o);
    } else {
      let load = T.load;
      if (T.gear > p.gear && p.gear > 0 && T.kmh > 8) { p.shiftT = now + 0.14; if (mine) S.play('gearShift', { v: 0.8 }, { sub: 'player', prio: 3 }); }
      if (now < p.shiftT) load *= 0.15;
      // עזיבת גז בסל"ד גבוה → פיצוצי אגזוז
      if (mine && p.load > 0.65 && T.load < 0.15 && T.rpm > 4300 && kind === 'car') S.play('pop', { v: 0.55 }, { sub: 'player', prio: 3 });
      const air = T.onGround === false;
      S.loop('eng:' + key, 'motor', { rpm: Math.round(T.rpm * (air ? 1.08 : 1) * dop), load: air ? load * 0.6 : load, cyl: kind === 'truck' || kind === 'bus' ? 6 : 4, kind, v: mine ? 1 : 0.85, ev: T.ev ? 1 : 0, lite: mine ? 0 : 1 }, o);
      out.engines++;
      if (out.list.length < MAX_ENGINES) out.list.push([v.id, Math.round(T.rpm), T.gear, +(+load).toFixed(2)]);
      // צמיגים
      const slip = cl(T.slip || 0);
      if (T.onGround !== false && slip > 0.18 && T.kmh > 12) S.loop('skid:' + key, 'skid', { s: cl((slip - 0.18) / 0.6), kmh: T.kmh, v: mine ? 1 : 0.9 }, mine ? { sub: 'player', prio: 4, fast: true } : { pos, ref: 9, max: 140, prio: 2, fast: true });
      // בלמים: תאוטה חזקה בלי החלקה
      const decel = ((p.kmh - T.kmh) / 3.6) / Math.max(0.03, now - p.t || dt);
      if (decel > 5 && T.kmh > 4 && slip < 0.3 && T.onGround !== false) S.loop('brake:' + key, 'brake', { sq: T.kmh < 35 ? 0.8 : 0.25, scrub: cl(decel / 14), v: mine ? 0.9 : 0.7 }, mine ? { sub: 'player', prio: 3, fast: true } : { pos, ref: 8, max: 90, prio: 1, fast: true });
      // ניטרו: לפי האירוע vehicle:nitro אם המערכת פולטת אותו; אחרת לפי telemetry (בגיבוי: 1 כשלוחצים)
      // סדר העדיפות: telemetry.nitroOn (סבב 3) → האירוע vehicle:nitro → nitro > 0 (גיבוי / engine() ידני)
      nOn = T.nitroOn !== undefined ? !!T.nitroOn : nitroSeen ? !!nitroOn.get(v.id) : T.nitro > 0;
      if (nOn) {
        if (!(p.nitro > 0)) { if (mine) S.play('nitroOn', { v: 0.9 }, { sub: 'player', prio: 4 }); else S.play('nitroOn', { v: 0.7 }, { pos, ref: 8, max: 100, prio: 2 }); } S.loop('nitro:' + key, 'nitro', { v: mine ? 1 : 0.8 }, mine ? { sub: 'player', prio: 4 } : { pos, ref: 8, max: 100, prio: 1 }); }
    }
    p.kmh = T.kmh; p.gear = T.gear; p.load = T.load; p.nitro = nOn ? 1 : 0; p.x = v.x; p.z = v.z; p.t = now;
    prev.set(v.id, p);
  }

  return {
    tick,
    setMax(n) { maxE = Math.max(1, Math.min(MAX_ENGINES, n)); },
    manual(vid, q, now) { manual.set(vid, { ...q, until: now + 0.6 }); },
    nitroEvent(vid, on) { nitroSeen = true; nitroOn.set(vid, !!on); },
    stats: () => ({ engines: out.engines, list: out.list.slice() }),
  };
}
