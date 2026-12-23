// ניתוח ציר הזמן של flow_probe.mjs. שימוש גם עצמאי: node tests/missions/flow_probe_analyze.mjs <out.json> [--timeline]
import fs from 'node:fs';
const S = (t) => Math.round(t / 6) / 10; // צעדים → שניות

export function analyze(file, { timeline = false } = {}) {
  const D = JSON.parse(fs.readFileSync(file));
  const E = D.events, Q = D.samples;
  const started = E.find((e) => e.type === 'mission:started' && e.p.id === D.mid);
  if (!started) return { mid: D.mid, error: 'לא התחילה', notes: D.notes };
  const done = E.find((e) => e.type === 'mission:completed' && e.p.id === D.mid);
  const t0 = started.tick, t1 = done ? done.tick : Q[Q.length - 1].tick;
  const nx = E.find((e) => e.type === 'mission:started' && e.p.id === D.next);
  const end = nx ? nx.tick + 60 * 30 : Q[Q.length - 1].tick;
  const at = (tick) => Q.find((q) => q.tick >= tick) || Q[Q.length - 1];
  const rel = (tick) => S(tick - t0);
  const where = (tick) => { const q = at(tick); return q.a ? `${q.a.id}/${q.a.intro ? 'intro' : q.a.step}` : 'בין משימות'; };
  // ---- קולות ----
  const lines = [];
  for (const e of E) {
    if (e.type === 'audio:voice-start' && e.p.channel !== 'radio') lines.push({ id: e.p.id, line: e.p.lineId, who: e.p.who, dur: e.p.duration, s: e.tick, e: null });
    if (e.type === 'audio:voice-end') { const l = lines.find((x) => x.id === e.p.id && x.e == null); if (l) l.e = e.tick; }
  }
  const inWin = lines.filter((l) => l.s >= t0 && l.s <= end);
  const cut = inWin.filter((l) => l.e != null && (l.e - l.s) / 60 < l.dur - 0.4).map((l) => ({ t: rel(l.s), line: l.line, dur: l.dur, played: S(l.e - l.s), at: where(l.s), endAt: where(l.e) }));
  // ---- זמנים ----
  let locked = 0, lockedIn = 0, cutCam = 0, fade = 0, standTalk = 0, standTalkDrive = 0, noMarker = 0, noObj = 0, black = [];
  let camMode = 'x';
  const camEv = E.filter((e) => e.type === 'player:camera');
  const modeAt = (tick) => { let m = 'drive'; for (const e of camEv) { if (e.tick > tick) break; m = e.p.mode; } return m; };
  const talking = (tick) => lines.some((l) => l.s <= tick && (l.e == null || l.e > tick));
  const longObj = new Map(), jumps = [], tps = [], npcTp = [], locks = [], noMk = [], silences = [];
  let sil = null, lockS = null;
  for (let i = 0; i < Q.length; i++) {
    const q = Q[i], pr = Q[i - 1], dt = pr ? q.tick - pr.tick : 0;
    if (q.tick < t0 || q.tick > end) continue;
    const inM = q.tick <= t1;
    camMode = modeAt(q.tick);
    const talk = talking(q.tick);
    if (!q.ctl) { if (inM) lockedIn += dt; locked += dt; if (lockS == null) lockS = q.tick; }
    else if (lockS != null) { locks.push({ t: rel(lockS), sec: S(q.tick - lockS), at: where(lockS) }); lockS = null; }
    if (camMode === 'cut' && inM) cutCam += dt;
    if (q.fade) { fade += dt; const b = black[black.length - 1]; if (b && b.end === pr?.tick) { b.end = q.tick; } else black.push({ start: q.tick - dt, end: q.tick }); }
    if (inM && talk && q.v < 0.5 && !q.walk) standTalk += dt;
    if (q.a && q.a.obj && q.a.obj.length > 55) longObj.set(q.a.obj.replace(/\d+:\d+|\d+/g, '#'), q.a.obj.length);
    if (inM && q.a && !q.a.tg && !q.a.intro && q.a.type !== 'talk') { noMarker += dt; const z = noMk[noMk.length - 1]; const k = q.a.step + ' "' + q.a.obj + '"'; if (z && z.k === k) z.sec += dt / 60; else noMk.push({ k, t: rel(q.tick), sec: dt / 60 }); }
    // שקט בנסיעה: מצטברים זמן נסיעה בלי דיבור (עצירות לא נספרות ולא מאפסות)
    if (inM && !talk) {
      if (q.vid && q.v > 3) {
        if (!sil) silences.push((sil = { t: rel(q.tick), len: 0, at: where(q.tick) }));
        sil.len += dt;
      }
    } else sil = null;
    if (pr && pr.tick >= t0) {
      const pd = Math.hypot(q.x - pr.x, q.z - pr.z), cd = Math.hypot(q.cam[0] - pr.cam[0], q.cam[1] - pr.cam[1], q.cam[2] - pr.cam[2]);
      const bot = q.tp !== pr.tp;
      if (pd > 6 && !bot) tps.push({ t: rel(q.tick), m: Math.round(pd), fade: q.fade || pr.fade, cut: camMode === 'cut' || modeAt(pr.tick) === 'cut', conv: q.conv, at: where(q.tick) });
      const pm = modeAt(pr.tick);
      if (!bot && cd - pd > 3) jumps.push({ t: rel(q.tick), m: Math.round(cd), pm, mode: camMode, fade: q.fade || pr.fade, at: where(q.tick) });
      for (const [id, p] of Object.entries(q.npcs)) {
        const vis = (pt) => { const dx = pt[0] - q.cam[0], dz = pt[1] - q.cam[2], d = Math.hypot(dx, dz); return d < 40 && (dx * q.fwd[0] + dz * q.fwd[1]) / (d || 1) > 0.6; };
        const o = pr.npcs[id];
        if (o && Math.hypot(p[0] - o[0], p[1] - o[1]) > 3 && (vis(p) || vis(o)) && !q.fade) npcTp.push({ t: rel(q.tick), id, what: 'קפצה ' + Math.round(Math.hypot(p[0] - o[0], p[1] - o[1])) + ' מ׳', at: where(q.tick), botTp: bot });
        if (!o && vis(p) && !q.fade && camMode !== 'cut' && pm !== 'cut') npcTp.push({ t: rel(q.tick), id, what: 'הופיעה מול המצלמה ' + Math.round(Math.hypot(p[0] - q.cam[0], p[1] - q.cam[2])) + ' מ׳', at: where(q.tick), botTp: bot });
      }
    }
  }
  if (lockS != null) locks.push({ t: rel(lockS), sec: S(end - lockS), at: where(lockS) });
  const spawns = E.filter((e) => e.type === 'vehicle:spawned' && e.tick >= t0 && e.tick <= end && e.p.camD < 40).map((e) => ({ t: rel(e.tick), type: e.p.vtype, d: e.p.camD, at: where(e.tick) }));
  // ---- שורות שנאמרות אחרי השלב שלהן ----
  const steps = E.filter((e) => e.type === 'mission:step' && e.p.id === D.mid).map((e) => ({ tick: e.tick, step: e.p.stepId, obj: e.p.objective }));
  const own = lineOwners(D.mid);
  const late = [];
  for (const l of inWin) {
    const o = own[l.line];
    if (!o || o === 'intro' || o === 'done') continue;
    const now = at(l.s).a;
    const stepId = o.replace(/:onDone$/, '');
    if (!o.endsWith(':onDone') && (!now || now.id !== D.mid || now.step !== stepId)) late.push({ t: rel(l.s), line: l.line, saidIn: stepId, now: where(l.s) });
  }
  // זמן מת: כניסה לשלב talk → שורה ראשונה
  const dead = [];
  for (const st of steps) { if (at(st.tick + 5).a?.type !== 'talk') continue; const l = lines.find((x) => own[x.line] === st.step && x.s >= st.tick - 5); const busy = lines.filter((x) => x.s < (l ? l.s : st.tick) && (x.e || end) > st.tick); if (l) dead.push({ step: st.step, t: rel(st.tick), waitFirstLine: S(l.s - st.tick), prevLinesStillPlaying: busy.length }); }
  // ---- בין משימות ----
  const avail = E.find((e) => e.type === 'mission:available' && e.p.id === D.next);
  const doneLines = inWin.filter((l) => l.s >= t1 - 5 && (!nx || l.s < nx.tick));
  const lastDone = doneLines.filter((l) => own[l.line] === 'done').reduce((a, l) => Math.max(a, l.e || l.s), 0);
  const gapNext = [];
  for (const q of Q) if (q.tick > t1 && (!nx || q.tick < nx.tick) && q.next && (!gapNext.length || gapNext[gapNext.length - 1].x.replace(/\d+/g, '#') !== q.next.replace(/\d+/g, '#'))) gapNext.push({ t: S(q.tick - t1), x: q.next });
  const out = {
    mid: D.mid, completed: D.completed, nextStarted: D.nextStarted, totalSec: S(t1 - t0),
    lockedSec: S(lockedIn), lockedSecInclTail: S(locked), cutCamSec: S(cutCam), blackSec: S(fade), black: black.map((b) => ({ t: rel(b.start), sec: S(b.end - b.start), at: where(b.start) })),
    locks: locks.filter((l) => l.sec >= 0.5), lines: inWin.length, truncated: cut, late, standTalkSec: S(standTalk), talkDead: dead,
    maxDriveSilenceSec: S(Math.max(0, ...silences.map((z) => z.len))), silencesOver25: silences.filter((z) => z.len >= 25 * 60).map((z) => ({ t: z.t, sec: S(z.len), at: z.at })),
    playerTeleports: tps, cameraJumps: jumps, npcPops: npcTp, spawnsNear: spawns,
    noMarkerSec: S(noMarker), noMarker: noMk.filter((z) => z.sec >= 1).map((z) => ({ ...z, sec: Math.round(z.sec * 10) / 10 })), longObjectives: [...longObj].map(([x, n]) => ({ n, x })),
    doneToAvailSec: done && avail ? S(avail.tick - t1) : null, doneToNextSec: done && nx ? S(nx.tick - t1) : null, doneSpeechEndSec: lastDone ? S(lastDone - t1) : null, between: gapNext, notes: D.notes, errors: D.errors,
  };
  if (timeline) {
    const rows = E.filter((e) => e.tick >= t0 - 5 && e.tick <= end && !/vehicle:/.test(e.type)).map((e) => `${String(rel(e.tick)).padStart(7)} ${e.type} ${JSON.stringify(e.p).slice(0, 150)}`);
    out.timeline = rows.join('\n');
  }
  return out;
}

function lineOwners(mid) {
  const own = {};
  const dir = new URL('../../data/story/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter((f) => /^missions_ch\d\.json$/.test(f))) {
    const j = JSON.parse(fs.readFileSync(new URL(f, dir)));
    const m = (j.missions || j).find((x) => x.id === mid);
    if (!m) continue;
    const walk = (o, tag) => { if (Array.isArray(o)) o.forEach((x) => walk(x, tag)); else if (o && typeof o === 'object') { if (o.id && o.text) own[o.id] = tag; Object.values(o).forEach((x) => walk(x, tag)); } };
    walk(m.intro, 'intro');
    walk(m.done, 'done');
    for (const s of m.steps) { const { onDone, ...rest } = s; walk(rest, s.id); walk(onDone, s.id + ':onDone'); }
  }
  return own;
}

if (process.argv[1] && process.argv[1].endsWith('flow_probe_analyze.mjs')) {
  const r = analyze(process.argv[2], { timeline: process.argv.includes('--timeline') });
  const { timeline, ...rest } = r;
  console.log(JSON.stringify(rest));
  if (timeline) console.log(timeline);
}
