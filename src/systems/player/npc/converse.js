// הבמאי של שיחה פנים אל פנים: יוסף ↔ דמות סיפור.
// השוט הראשון — שוט כפול מהצד (שני הראשים במסגרת); אחר כך "מעל הכתף" על מי שמדבר. כל המצלמות באותו צד של
// קו השיחה (כלל 180°), בגובה העיניים. הדמות מסתכלת על יוסף, מדברת בשורות שלה ומקשיבה (הנהונים) בשורות שלו.
// כל שורה: audio.say + ui.subtitle; המעבר לשורה הבאה — רק בסוף הקול (audio:voice-end). הקול נכנס לתור הקולות המשותף:
// אם תור אחר מדבר (comms), השורה מחכה לתורה ולא נזרקת (r3-voice: שורות נקטעו כשהטיימר רץ לפני שהקול התחיל).
// רשת ביטחון: משך השורה ×2 + 4 שנ' מתחילת הקול; קול שלא התחיל אחרי WAIT_MAX — מדלגים. בלי מערכת קול — טיימר (צעדי סימולציה).
// דובר שאינו הדמות שבסצנה (ולא יוסף), או שורה "בטלפון/בקשר/בשידור" — קול בלבד (מחוץ לתמונה): הדמות מקשיבה, שוט כפול.
// בסוף: המצלמה חוזרת, השליטה חוזרת, npc:converse-end.
import { clamp, wrapAngle, headingOf } from '../../../core/util.js';
import { spotFree, ringPts } from './scene.js';

const STAND_DIST = 1.45; // מרחק השיחה (מטרים, בין הגופים)
const STAND_DIST_SIT = 1.75; // מול שולחן
const GAP = 0.3; // הפסקה קצרה אחרי סוף הקול
const MIN_LINE = 1.8;
const WAIT_MAX = 30; // שניות שהקול יכול לחכות בתור לפני שמדלגים על השורה
// שורה שנאמרת מרחוק — לא מפי הדמות שעומדת מול יוסף
export const REMOTE_NOTE = /בטלפון|בקשר|בשידור|מרחוק|ברדיו/;
export const isRemote = (line) => !!(line && line.note && REMOTE_NOTE.test(String(line.note)));

// משך שורה (שניות) — לפי ms, או לפי האורך
export function lineDuration(line) {
  if (line && Number.isFinite(line.ms) && line.ms > 0) return line.ms / 1000;
  const n = String((line && line.text) || '').length;
  return Math.max(MIN_LINE, 0.075 * n + 0.4);
}

// host: { P(), A(), U(), V(), C(), W(), R(), emit, ensure(id), headOf(n, out), yosefHead(out), nameOf(char), env, setFocus(n, on), stepsPerSec }
export function createDirector(host) {
  let cur = null;
  let seq = 0;
  const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 };
  const shot = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 40, duration: 3, then: 'hold' };

  function stopVoice() {
    if (cur && cur.voice && !cur.voiceEnded) host.A().stopVoice(cur.voice);
    if (cur) cur.voice = null;
  }

  // מיקום יוסף מול הדמות (ברגל). בתוך רכב — לא זזים
  function placeYosef(n) {
    const P = host.P();
    if (P.vehicle && P.vehicle()) return;
    const p = P.position();
    if (!p || !Number.isFinite(p.x)) return;
    const sit = n.state === 'sit';
    const want = sit ? STAND_DIST_SIT : STAND_DIST;
    const d = Math.hypot(p.x - n.x, p.z - n.z);
    // עומדים כבר במרחק טוב מול דמות עומדת — רק מסתובבים אליה
    let dir;
    if (sit || d < 0.3) dir = n.h; else dir = headingOf(p.x - n.x, p.z - n.z);
    if (!sit && d > want - 0.35 && d < want + 0.9) {
      P.teleport(p.x, p.z, headingOf(n.x - p.x, n.z - p.z));
      return;
    }
    const tries = sit ? [0, 0.35, -0.35] : [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, Math.PI];
    const base = sit ? n.h : dir;
    const pts = ringPts(0.45, 6);
    for (const da of tries) {
      const a = base + da;
      const x = n.x + Math.sin(a) * want, z = n.z - Math.cos(a) * want;
      if (spotFree(host.env, x, z, 0, pts, 0.2)) { P.teleport(x, z, headingOf(n.x - x, n.z - z)); return; }
    }
    const x = n.x + Math.sin(n.h) * want, z = n.z - Math.cos(n.h) * want;
    P.teleport(x, z, headingOf(n.x - x, n.z - z));
  }

  // נקודה בתוך קופסה של בניין? (מצלמה לא נכנסת לקירות)
  function blocked(x, z) { return !spotFree(host.env, x, z, 0, [0, 0], 0.25); }
  function rayClear(fx, fy, fz, tx, ty, tz) {
    const dx = tx - fx, dy = ty - fy, dz = tz - fz, L = Math.hypot(dx, dy, dz);
    if (L < 1e-3) return 1;
    const r = host.C().raycast({ x: fx, y: fy, z: fz }, { x: dx / L, y: dy / L, z: dz / L }, L);
    if (!r || !r.point) return 1;
    const t = Math.hypot(r.point.x - fx, r.point.y - fy, r.point.z - fz) / L;
    return clamp(t, 0, 1);
  }

  // השוטים. kind: 'two' | 'npc' (הדמות מדברת — מאחורי יוסף) | 'yosef' (יוסף מדבר — מאחורי הדמות)
  function compute(kind, side, out) {
    const ux0 = B.x - A.x, uz0 = B.z - A.z;
    const D = Math.max(0.6, Math.hypot(ux0, uz0));
    const ux = ux0 / D, uz = uz0 / D; // מהדמות אל יוסף
    const sx = -uz * side, sz = ux * side; // ניצב — צד המצלמה
    const cam = host.R().camera();
    const aspect = cam && cam.aspect > 0 ? cam.aspect : 16 / 9;
    const car = cur && cur.inCar;
    if (kind === 'two') {
      const vf = 36;
      const hf = 2 * Math.atan(Math.tan((vf * Math.PI) / 360) * aspect);
      const L = clamp((D / 2 + 1.0) / Math.tan(hf / 2), 2.6, 10);
      // מעט אל צד יוסף — רואים יותר את פני הדמות
      let dx = sx + ux * 0.32, dz = sz + uz * 0.32;
      const dl = Math.hypot(dx, dz); dx /= dl; dz /= dl;
      const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, my = (A.y + B.y) / 2;
      let x = mx + dx * L, z = mz + dz * L;
      const y = my + 0.12;
      const t = rayClear(mx, my, mz, x, y, z);
      let fov = vf;
      if (t < 1) { const L2 = Math.max(1.4, L * t - 0.35); x = mx + dx * L2; z = mz + dz * L2; fov = clamp(vf * (L / L2), vf, 70); }
      Object.assign(out, { x, y, z, lx: mx - ux * 0.05, ly: my - 0.06, lz: mz - uz * 0.05, fov });
      return out;
    }
    if (kind === 'npc') {
      // הדמות מדברת. ברגל: מעל הכתף של יוסף. ברכב: מחוץ לחלון, בצד
      if (car) {
        const x = B.x + (A.x - B.x) * 0.35 + sx * 1.25, z = B.z + (A.z - B.z) * 0.35 + sz * 1.25;
        Object.assign(out, { x, y: A.y - 0.02, z, lx: A.x + ux * 0.1, ly: A.y - 0.06, lz: A.z + uz * 0.1, fov: 38 });
        return out;
      }
      const back = 0.95, sh = 0.44;
      const x = B.x + ux * back + sx * sh, z = B.z + uz * back + sz * sh;
      const y = B.y + 0.02;
      Object.assign(out, { x, y, z, lx: A.x - sx * 0.12, ly: A.y - 0.07, lz: A.z - sz * 0.12, fov: 34 });
      return out;
    }
    // יוסף מדבר: מעל הכתף של הדמות
    const back = n0().state === 'sit' ? 0.78 : 1.05, sh = 0.5;
    const x = A.x - ux * back + sx * sh, z = A.z - uz * back + sz * sh;
    const y = A.y + 0.04;
    Object.assign(out, { x, y, z, lx: B.x - sx * 0.12, ly: B.y - 0.07, lz: B.z - sz * 0.12, fov: car ? 30 : 34 });
    return out;
  }
  const n0 = () => cur.n;

  // בוחרים צד שבו המצלמות לא בתוך קירות
  // מרחק מנקודה לקטע (במישור)
  function segDist(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-6;
    const t = clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1);
    return Math.hypot(ax + dx * t - px, az + dz * t - pz);
  }
  const avoid = [];
  function chooseSide() {
    let best = 1, bestScore = -1;
    if (host.avoid) host.avoid(cur.n, avoid); else avoid.length = 0;
    for (const side of [1, -1]) {
      let score = 0;
      for (const k of ['two', 'npc', 'yosef']) {
        compute(k, side, shot);
        if (!blocked(shot.x, shot.z)) score += 2;
        score += rayClear(shot.lx, shot.ly, shot.lz, shot.x, shot.y, shot.z);
        // רכב בין המצלמה לדמויות
        for (const o of avoid) if (segDist(o.x, o.z, shot.x, shot.z, shot.lx, shot.lz) < o.r) score -= 1.5;
      }
      if (score > bestScore + 1e-6) { bestScore = score; best = side; }
    }
    return best;
  }

  function refreshHeads() {
    host.headOf(cur.n, A);
    host.yosefHead(B);
  }

  function cut(kind, dur) {
    refreshHeads();
    compute(kind, cur.side, shot);
    shot.duration = dur; shot.then = 'hold';
    cur.shot = kind;
    cur.cam.x = shot.x; cur.cam.z = shot.z;
    host.P().cameraCut(shot);
  }

  function next() {
    stopVoice();
    cur.i++;
    cur.t = 0; cur.gap = -1; cur.voiceEnded = false;
    if (cur.i >= cur.lines.length) { finish(false); return; }
    const line = cur.lines[cur.i];
    const who = line.char || cur.id;
    // מי מדבר בתמונה: הדמות שבסצנה (רק בשורות שלה), יוסף, או אף אחד (קול מחוץ לתמונה)
    const remote = isRemote(line) || (who !== 'yosef' && who !== cur.id);
    const npcTalks = who === cur.id && !remote;
    const n = cur.n;
    host.talk(n, npcTalks);
    n.listen = !npcTalks;
    if (npcTalks) host.expect(n); // הפה והידיים — כשהקול מתחיל
    host.listen(n, !npcTalks);
    cur.npcTalks = npcTalks;
    const Y = host.P();
    if (Y.listen) Y.listen(npcTalks || remote);
    n.listenT = 0;
    cur.dur = lineDuration(line);
    cur.started = false; cur.wait = 0;
    // השוט: הראשון — כפול; אחר כך על הדובר. אותו דובר שלוש פעמים ברצף — חוזרים לשוט הכפול. קול מחוץ לתמונה — כפול
    let kind = 'two';
    if (cur.i > 0 && !remote) {
      const sp = npcTalks ? 'npc' : 'yosef';
      if (who === cur.lastWho) { cur.run++; kind = cur.run % 3 === 2 ? 'two' : sp; } else { cur.run = 0; kind = sp; }
    }
    cur.lastWho = who;
    if (kind !== cur.shot || cur.i === 0) cut(kind, cur.dur);
    const text = String(line.text || '');
    let vid = null;
    try { vid = host.A().say(who, text, { lineId: line.id || undefined, note: line.note || null }); } catch { vid = null; }
    cur.voice = vid || null;
    // הקול יכול להתחיל כבר בתוך say (התור ריק) — audio:voice-start נשלח לפני שידענו את המזהה
    const early = cur.voice && recentStart.get(cur.voice);
    cur.sub = { name: (line.name || host.nameOf(who)) + (/בטלפון/.test(String(line.note || '')) ? ' (בטלפון)' : ''), text };
    // הכתובית — כשהקול מתחיל (onVoiceStart); בלי קול — מיד
    if (!cur.voice) { showSub(cur.dur); if (npcTalks) host.say(n, text, cur.dur); else if (who === 'yosef' && !remote && Y.speak) Y.speak(text, cur.dur); }
    else if (early) markStarted(early);
    host.emit('npc:line', { id: cur.id, index: cur.i, char: who, lineId: line.id || null, remote, voice: cur.voice });
  }

  const recentStart = new Map(); // voiceId → אירוע voice-start (האחרונים)
  function markStarted(e) {
    cur.started = true; cur.t = 0;
    const d = Number(e.duration);
    if (Number.isFinite(d) && d > cur.dur) cur.dur = d;
    showSub(cur.dur);
  }
  function showSub(sec) {
    if (!cur || !cur.sub) return;
    host.U().subtitle(cur.sub.name, cur.sub.text, Math.round(sec * 1000) + 300);
  }

  function finish(cancelled) {
    const c = cur;
    if (!c) return;
    stopVoice();
    host.talk(c.n, false);
    c.n.listen = false;
    host.listen(c.n, false);
    host.setFocus(c.n, false);
    cur = null;
    const P = host.P();
    if (P.lookAt) P.lookAt(null);
    if (P.listen) P.listen(false);
    P.cameraCut(null);
    P.setControlEnabled(c.prevCtl !== false);
    c.handle.done = true;
    c.handle.cancelled = !!cancelled;
    host.emit('npc:converse-end', { id: c.id, cancelled: !!cancelled, lines: c.lines.length, seq: c.seq });
  }

  return {
    // lines: [{id, char, text, ms?}] (SCHEMA). מחזיר {id, done}
    start(id, lines, opts = {}) {
      if (cur) finish(true);
      if (id == null) return null;
      const list = (Array.isArray(lines) ? lines : []).filter((l) => l && typeof l.text === 'string' && l.text.length);
      const handle = { id, done: false, cancelled: false };
      const n = host.ensure(id, opts);
      if (!n || !list.length) {
        host.emit('npc:converse-start', { id, lines: list.length, seq: ++seq });
        handle.done = true;
        host.emit('npc:converse-end', { id, cancelled: !n, lines: list.length, seq });
        return handle;
      }
      const P = host.P();
      const prevCtl = P.controlEnabled ? P.controlEnabled() : true;
      P.setControlEnabled(false);
      cur = { id, n, lines: list, i: -1, t: 0, dur: 0, gap: -1, voice: null, voiceEnded: false, handle, prevCtl, shot: null, lastWho: null, run: 0, side: 1, inCar: !!(P.vehicle && P.vehicle()), cam: { x: n.x, z: n.z }, seq: ++seq };
      if (opts.place !== false) placeYosef(n);
      host.setFocus(n, true);
      refreshHeads();
      cur.side = Number.isFinite(opts.side) ? (opts.side < 0 ? -1 : 1) : chooseSide();
      host.emit('npc:converse-start', { id, lines: list.length, seq: cur.seq });
      next();
      return handle;
    },
    cancel() { if (cur) finish(true); },
    // צעד סימולציה
    update(dt) {
      if (!cur) return;
      // יוסף מסתכל על בן השיחה (עיניים וראש; הגוף כבר פונה אליו)
      const P = host.P();
      if (P.lookAt) { host.headOf(cur.n, A); P.lookAt(A.x, A.y, A.z); }
      if (cur.gap >= 0) {
        cur.gap -= dt;
        if (cur.gap <= 0) next();
        return;
      }
      // בלי קול — טיימר לפי האורך
      if (!cur.voice) { cur.t += dt; if (cur.t >= cur.dur - 1e-9) next(); return; }
      // הקול מחכה בתור (שורה של שיחה אחרת מתנגנת) — מחכים, לא זורקים
      if (!cur.started) { cur.wait += dt; if (cur.wait >= WAIT_MAX) next(); return; }
      // רשת ביטחון: הקול לא הודיע שנגמר
      cur.t += dt;
      if (cur.t >= cur.dur * 2 + 4) next();
    },
    onVoiceStart(e) {
      if (!e || !e.id) return;
      recentStart.set(e.id, e);
      if (recentStart.size > 8) recentStart.delete(recentStart.keys().next().value);
      if (!cur || e.id !== cur.voice || cur.started) return;
      markStarted(e);
    },
    onVoiceEnd(e) {
      if (!cur || !e || e.id !== cur.voice) return;
      cur.voiceEnded = true;
      if (cur.gap < 0) cur.gap = GAP;
    },
    active: () => (cur ? cur.id : null),
    npc: () => (cur ? cur.n : null),
    cam: () => (cur ? cur.cam : null),
    state: () => (cur ? { id: cur.id, index: cur.i, shot: cur.shot, t: Math.round(cur.t * 1000) / 1000, side: cur.side, voice: cur.voice, started: !!cur.started, talking: !!cur.n.talking } : null),
    // שוטים לצילומים / בדיקות (בלי להפעיל)
    preview(kind, out) { if (!cur) return null; refreshHeads(); return compute(kind, cur.side, out || {}); },
  };
}
