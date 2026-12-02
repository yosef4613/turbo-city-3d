#!/usr/bin/env node
// [r7-ch3, סוכן 4 — המראה] פרק 3 (m11–m15) בבוט: ?test&rstill&keys — מקלדת אמיתית (page.keyboard), צעדים ידניים, ציור רק ב-render.
// m01–m10 נסגרות בכוח (M.start force + complete) — "קיצור כדי להגיע למקום". משם: G, נהיגה במקשים (W/A/S/D, Shift), F לרכב,
// הליכה (זמן הליכה אמיתי ואז טלפורט קצר). מצלם בכל התחלה/שלב/שורת דיבור/המראה/נחיתה/הצלחה/כישלון, ורושם את כל הטקסט שעל המסך.
// פלט: /tmp/ch3/look/<pfx>*.png, ‏/tmp/ch3/look/<pfx>bot_ui.json (שינויי טקסט), ‏<pfx>bot_events.json (אירועים עם tick)
// שימוש: node tests/chapters/ch3/look_bot.mjs [--night] [--upto=m15] [--from=m11] [--no-shots] [--big]
//   --night  — אחרי כל התחלת משימה השעה 21:30 (צילומי לילה, קידומת n_). ‏--big — גם 1280×720 ברגעים המרכזיים
import fs from 'node:fs';
import path from 'node:path';
import { openGame, shooter, BOT, OUT } from './look_lib.mjs';
import { loadWorld } from '../../missions/world_node.mjs';
import { createRoadNet } from '../../../src/systems/missions/roadnet.js';

const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const NIGHT = argv.includes('--night');
const SHOTS = !argv.includes('--no-shots');
const BIG = argv.includes('--big');
const UPTO = arg('upto', 'm15');
const FROM = arg('from', 'm11');
const PFX = NIGHT ? 'n_' : '';
const DEBUG = argv.includes('--debug');
const VW = 192, VH = 108; // גודל העבודה (בין הצילומים)

const world = loadWorld();
const net = createRoadNet(world.roads);
function roadPath(a, b) {
  const r = net.route(a, b);
  const pts = r && r.length ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [[a.x, a.z]];
  pts.push([b.x, b.z]);
  return pts;
}

const G = await openGame('?test&rstill&keys&nosave&tod=9', { w: VW, h: VH });
const { page } = G;
console.log(`עלה ב-${G.loadS.toFixed(1)} שנ'`);
await page.exposeFunction('kbd', (code, down) => (down ? page.keyboard.down(code) : page.keyboard.up(code)));
// הוק בתוך הנהג: עוצרים את הנסיעה כשקורה משהו ששווה צילום (שורת דיבור, שלב, המראה...)
await page.addScriptTag({ content: BOT.replace('ticks += N;', 'ticks += N; if (window.__onStep && window.__onStep()) { await off(); return { why: "hook", ticks, s, total, maxK, unstuck, trail }; }') });
await page.evaluate(() => {
  const T = window.__TC3D;
  const step0 = T.step;
  T.step = (n) => { const r = step0(n); if (window.__ui) window.__ui.tick = r.tick; return r; };
  window.__shotSeq = (T.events(1)[0] || { seq: 0 }).seq;
  window.__shotTypes = new Set(['mission:step', 'mission:started', 'mission:completed', 'mission:failed', 'story:chapter', 'audio:voice-start', 'vehicle:airborne', 'vehicle:landed', 'npc:converse-start', 'activity:collected']);
  window.__shotOn = false;
  window.__onStep = () => {
    if (!window.__shotOn) return false;
    let hit = false;
    for (const e of T.events(80)) if (e.seq > window.__shotSeq) {
      window.__shotSeq = e.seq;
      if (!window.__shotTypes.has(e.type)) continue;
      if ((e.type === 'vehicle:airborne' || e.type === 'vehicle:landed') && e.payload && e.payload.vid !== T.api('player').vehicle()) continue;
      hit = true;
    }
    return hit;
  };
});
const S = shooter(page, { test: true, w: VW, h: VH });
const ev = (fn, a) => page.evaluate(fn, a);
const step = (n) => ev((n) => { window.__TC3D.step(n); }, n);
const st = () => ev(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const p = P.position(), vid = P.vehicle(), v = vid ? V.get(vid) : null;
  return { tick: T.state().tick, a: M.active(), avail: M.available(), p: { x: p.x, z: p.z, h: p.heading }, vid, vtype: v ? v.type : null, kmh: v ? Math.round(Math.abs(v.speed) * 3.6) : 0 };
});
const TAPC = { use: 'KeyF', mission: 'KeyG', e: 'KeyE' };
const tap = async (a) => { await page.keyboard.down(TAPC[a]); await step(1); await page.keyboard.up(TAPC[a]); };

// ---------- אירועים וצילומים ----------
let seq = await ev(() => (window.__TC3D.events(1)[0] || { seq: 0 }).seq);
const evlog = [];
let cur = ''; // המשימה הנוכחית
const shotCount = {};
async function snap(name, big = false) {
  if (!SHOTS) return;
  const n = PFX + name;
  shotCount[n] = (shotCount[n] || 0) + 1;
  const nm = shotCount[n] > 1 ? `${n}_${shotCount[n]}` : n;
  await S.shot(nm);
  if (big && BIG) await S.shot(nm + '_720', { W: 1280, H: 720 });
}
async function pull() {
  const evs = await ev((s) => {
    const T = window.__TC3D;
    return { tick: T.state().tick, evs: T.events(300).filter((e) => e.seq > s).map((e) => ({ seq: e.seq, type: e.type, p: e.payload })) };
  }, seq);
  const out = [];
  for (const e of evs.evs) {
    seq = Math.max(seq, e.seq);
    if (/^(vehicle:collision|traffic:|police:search|clock:|radio:nowplaying|ui:phone-app|money:changed|player:district|core:|render:)/.test(e.type)) continue;
    const slim = { tick: evs.tick, type: e.type, p: e.p && typeof e.p === 'object' ? JSON.parse(JSON.stringify(e.p, (k, v) => (k === 'target' && v ? { x: Math.round(v.x), z: Math.round(v.z), label: v.label } : v))) : e.p };
    evlog.push(slim);
    out.push(slim);
  }
  return out;
}
async function shotsFor(evs) {
  if (NIGHT) for (const e of evs) if (e.type === 'mission:started' || (e.type === 'mission:step')) await ev(() => { const T = window.__TC3D; if (T.state().tod < 20) T.setTime(21.5); });
  let did = false;
  for (const e of evs) {
    if (e.type === 'story:chapter') { await snap(`${cur || 'x'}_chapter_${e.p.chapter}`, true); did = true; }
    else if (e.type === 'mission:started') { cur = e.p.id; await snap(`${cur}_started`, true); did = true; }
    else if (e.type === 'mission:step') { await snap(`${e.p.id}_${e.p.stepId}`); did = true; }
    else if (e.type === 'audio:voice-start' && e.p.lineId && /^m1[1-5]\./.test(e.p.lineId)) { await snap(`${e.p.lineId.replace('.', '_')}`, /\.(01|04|07|10)$/.test(e.p.lineId)); did = true; }
    else if (e.type === 'vehicle:airborne' || e.type === 'vehicle:landed') { await snap(`${cur}_${e.type.slice(8)}`, true); did = true; }
    else if (e.type === 'mission:completed') { await step(20); await snap(`${e.p.id}_completed`, true); did = true; }
    else if (e.type === 'mission:failed') { await step(20); await snap(`${e.p.id}_failed_${e.p.code || ''}`, true); did = true; }
    else if (e.type === 'npc:converse-start') { await step(40); await snap(`${cur}_npc_${e.p.id}`, true); did = true; }
    else if (e.type === 'activity:collected') { await step(10); await snap(`${cur}_page_${e.p.id}`); did = true; }
  }
  return did;
}
async function tickAll(n) {
  // צעדים בחתיכות של 10, עם צילומים לפי האירועים
  for (let k = 0; k < n; k += 10) { await step(Math.min(10, n - k)); const evs = await pull(); if (evs.length) await shotsFor(evs); }
}

// ---------- השחקן ----------
const log = (...a) => console.log('   ', ...a);
const notes = [];
async function walkTo(t, { shoot = null } = {}) {
  const s = await st();
  if (s.vid) { await tap('use'); await tickAll(90); }
  const p = (await st()).p;
  const d = Math.hypot(t.x - p.x, t.z - p.z);
  const n = Math.round((d / 5) * 60);
  await tickAll(n);
  await ev((t) => window.__TC3D.api('player').teleport(t.x, t.z, t.h ?? 0), t);
  await tickAll(10);
  return d;
}
async function enterVehicle(vid) {
  const info = await ev((vid) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const v = V.get(vid); const p = P.position(); return v && { x: v.x, z: v.z, h: v.heading, cur: P.vehicle() }; }, vid);
  if (!info) return false;
  if (info.cur === vid) return true;
  if (info.cur) { await tap('use'); await tickAll(90); }
  await walkTo({ x: info.x + Math.cos(info.h) * 2.2, z: info.z + Math.sin(info.h) * 2.2 });
  for (let k = 0; k < 3; k++) {
    await tap('use');
    await tickAll(120);
    if ((await ev(() => window.__TC3D.api('player').vehicle())) === vid) return true;
  }
  notes.push('F ליד הרכב לא הכניס אליו — ' + vid);
  await ev((vid) => window.__TC3D.api('player').enter(vid), vid);
  await tickAll(90);
  return true;
}
async function drive(pts, o = {}) {
  // נסיעה עם עצירות לצילום (why:'hook') — ממשיכים מאותו מקום עד סוף השלב. כל קריאה לדף — עד 300 צעדים (התקדמות במסוף)
  const limit = o.max || 60 * 150;
  let used = 0;
  for (let k = 0; k < 400; k++) {
    await ev(() => { window.__shotOn = true; });
    const rt = Date.now();
    const r = await ev(([pts, o]) => window.__bot.drive(pts, o), [pts, { ...o, max: Math.min(300, limit - used) }]);
    used += r.ticks || 0;
    await ev(() => { window.__shotOn = false; });
    const evs = await pull();
    if (DEBUG) { const s = await st(); log(`      [${r.why}] ${r.ticks} צעדים ב-${Date.now() - rt} מ"ש · ${Math.round(s.p.x)},${Math.round(s.p.z)} ${s.kmh} קמ"ש · ${evs.map((e) => e.type + (e.p && e.p.lineId ? ':' + e.p.lineId : '')).join(' ')}`); }
    if (evs.length) await shotsFor(evs);
    if (r.why === 'timeout' && used < limit) {
      if (evs.some((e) => e.type === 'mission:step' || e.type === 'mission:completed' || e.type === 'mission:failed')) return { ...r, why: 'step' };
      if (o.chase) return r;
      const s = await st();
      let best = 0, bd = 1e18;
      pts.forEach((q, i) => { const d = (q[0] - s.p.x) ** 2 + (q[1] - s.p.z) ** 2; if (d < bd) { bd = d; best = i; } });
      pts = [[s.p.x, s.p.z], ...pts.slice(Math.min(best + 1, pts.length - 1))];
      continue;
    }
    if (r.why !== 'hook') return r;
    // השלב התחלף בזמן הנסיעה? חוזרים ללולאה הראשית
    if (evs.some((e) => e.type === 'mission:step' || e.type === 'mission:completed' || e.type === 'mission:failed')) return { ...r, why: 'step' };
    const s = await st();
    if (!o.chase && !o.race) { // מקצרים את הקו מהמקום הנוכחי
      let best = 0, bd = 1e18;
      pts.forEach((q, i) => { const d = (q[0] - s.p.x) ** 2 + (q[1] - s.p.z) ** 2; if (d < bd) { bd = d; best = i; } });
      pts = [[s.p.x, s.p.z], ...pts.slice(Math.min(best + 1, pts.length - 1))];
    } else if (o.chase) return r;
  }
  return { why: 'hooks' };
}
// קיצור כדי להגיע למקום (מותר): נסיעה ארוכה מ-220 מ' — הרכב מועבר על המסלול עד APPROACH מ' לפני היעד, ומשם נוהגים במקשים
const APPROACH = 130;
async function hop(t, back = APPROACH) {
  const s = await st();
  if (!s.vid) return false;
  const pts = roadPath({ x: s.p.x, z: s.p.z }, t);
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = lens[lens.length - 1];
  if (total < back + 90) return false;
  const want = total - back;
  let j = 1; while (j < pts.length - 1 && lens[j] < want) j++;
  const f = (want - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]);
  const x = pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * f, z = pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * f;
  const heading = Math.atan2(pts[j][0] - pts[j - 1][0], -(pts[j][1] - pts[j - 1][1]));
  await ev(([vid, x, z, heading]) => { const T = window.__TC3D; T.api('vehicles').teleport(vid, { x, z, heading }); }, [s.vid, x, z, heading]);
  await tickAll(20);
  log(`   (קיצור: ${Math.round(want)} מ' מתוך ${Math.round(total)} — ${Math.round(x)},${Math.round(z)})`);
  return true;
}
async function driveTo(t, o = {}) {
  if (!o.chase && !o.noHop) await hop(t, o.back || APPROACH);
  const s = await st();
  return drive(roadPath({ x: s.p.x, z: s.p.z }, t), o);
}
async function waitChange(maxTicks = 60 * 120) {
  const k0 = await ev(() => window.__bot.key(window.__TC3D.api('missions').active()));
  let n = 0;
  while (n < maxTicks) {
    await tickAll(30); n += 30;
    const k = await ev(() => window.__bot.key(window.__TC3D.api('missions').active()));
    if (k !== k0) return n;
  }
  return n;
}

async function playMission(id) {
  let s = await st();
  let waited = 0;
  while (!s.avail.some((a) => a.id === id) && waited < 60 * 180) { await tickAll(60); waited += 60; s = await st(); }
  const av = s.avail.find((a) => a.id === id);
  if (!av) { notes.push(`${id}: לא נפתחה`); return false; }
  cur = id;
  console.log(`— ${id}: מתחילים (${s.vid ? 'ברכב ' + s.vtype : 'ברגל'}, ${Math.round(s.p.x)},${Math.round(s.p.z)}) סמן=${av.x == null ? 'שיחה' : Math.round(av.x) + ',' + Math.round(av.z)}`);
  if (av.x != null) {
    const d = Math.hypot(av.x - s.p.x, av.z - s.p.z);
    if (d > 20) {
      if (s.vid) { const r = await driveTo({ x: av.x, z: av.z }, { stopShort: 6, slowEnd: true }); log(`נסיעה לסמן: ${Math.round(r.s || 0)} מ' (${r.why})`); }
      else await walkTo({ x: av.x + 3, z: av.z });
    }
  }
  await tickAll(30);
  await snap(`${id}_before_G`, true); // ההנחיה "G" / "שיחה נכנסת" לפני ההתחלה
  await tap('mission');
  await tickAll(5);
  s = await st();
  if (!s.a || s.a.id !== id) { notes.push(`${id}: G לא התחיל — ${JSON.stringify(s.a)}`); return false; }
  let guard = 0, last = '', same = 0, chaseShots = 0;
  while (guard++ < 1500) {
    s = await st();
    if (!s.a) break;
    if (s.a.id !== id) { notes.push(`${id}: פעילה אחרת ${s.a.id}`); break; }
    const k = [s.a.stepId, s.a.phase, s.a.need, s.a.intro].join('|');
    if (k !== last) { log(`${s.a.stepId} ${s.a.type}${s.a.need ? ' need=' + s.a.need : ''}${s.a.intro ? ' (פתיח)' : ''} — "${s.a.objective}"${s.a.target ? ` → ${Math.round(s.a.target.x)},${Math.round(s.a.target.z)} r${s.a.target.radius} "${s.a.target.label || ''}"` : ''}`); last = k; same = 0; } else same++;
    if (same > (['chase', 'follow', 'race'].includes(s.a.type) ? 400 : 25)) { notes.push(`${id}: תקוע ב-${k}`); break; }
    const a = s.a;
    if (a.intro || a.type === 'talk') { await waitChange(60 * 90); continue; }
    if (a.need === 'role' || a.need === 'vehicle' || a.needVid) {
      const vid = a.needVid || (a.target && (await ev((t) => window.__TC3D.api('vehicles').nearest(t.x, t.z, 8), a.target)));
      if (vid) { await enterVehicle(vid); continue; }
      if (a.need === 'vehicle') { // ברגל ליד הרמז — חוזרים לרכב הקרוב
        const car = await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 120, (o) => o.driver !== 'ai'), s.p);
        if (car) { await enterVehicle(car); continue; }
      }
    }
    if (a.need === 'foot' || a.need === 'exit') { await snap(`${id}_${a.stepId}_need_foot`); await tap('use'); await tickAll(90); continue; }
    if (a.type === 'stunt' && a.target && Number.isFinite(a.target.heading) && s.vid) {
      const tg = a.target, h = tg.heading, fx = Math.sin(h), fz = -Math.cos(h);
      const run = { x: tg.x - fx * 300, z: tg.z - fz * 300 };
      await driveTo(run, { stopShort: 6, slowEnd: true });
      await snap(`${id}_ramp_runup`, true);
      await page.keyboard.down('ShiftLeft');
      let pts = [[run.x, run.z], [tg.x, tg.z], [tg.x + fx * 150, tg.z + fz * 150]];
      let r = null, nearShot = false;
      for (let k = 0; k < 12; k++) {
        await ev(() => { window.__shotOn = true; });
        r = await ev(([pts]) => window.__bot.drive(pts, { speed: 45, race: true, max: 60 * 40, until: undefined }), [pts]);
        await ev(() => { window.__shotOn = false; });
        const evs = await pull();
        if (evs.length) await shotsFor(evs);
        if (r.why !== 'hook') break;
        const s2 = await st();
        if (!nearShot && Math.hypot(s2.p.x - tg.x, s2.p.z - tg.z) < 60) { nearShot = true; await snap(`${id}_ramp_near`, true); }
        pts = [[s2.p.x, s2.p.z], [tg.x + fx * 150, tg.z + fz * 150]];
        if (evs.some((e) => e.type === 'mission:step')) break;
      }
      await page.keyboard.up('ShiftLeft');
      log(`   קפיצה: שיא ${r && r.maxK} קמ"ש (${r && r.why})`);
      await tickAll(120);
      continue;
    }
    if (a.target) {
      const tg = a.target;
      if ((tg.radius || 10) <= 5 && a.type !== 'collect') {
        const tv = await ev((t) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const id = V.nearest(t.x, t.z, 5); return id && id !== P.vehicle() ? id : null; }, tg);
        if (tv) { await enterVehicle(tv); continue; }
      }
      if (!s.vid) {
        const far = Math.hypot(tg.x - s.p.x, tg.z - s.p.z) > 150;
        const car = far && (await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 80, (o) => o.driver !== 'ai'), s.p));
        if (car && (await enterVehicle(car))) continue;
        if (a.type === 'collect') {
          // הרמז: מתקרבים ל-12 מ', מצלמים את הסמן, ואז הולכים אליו
          const d = Math.hypot(tg.x - s.p.x, tg.z - s.p.z);
          const ux = (s.p.x - tg.x) / (d || 1), uz = (s.p.z - tg.z) / (d || 1);
          const ax = tg.x + ux * 12, az = tg.z + uz * 12;
          await walkTo({ x: ax, z: az, h: Math.atan2(tg.x - ax, -(tg.z - az)) });
          await snap(`${id}_${a.stepId}_clue_12m`, true);
          await walkTo({ x: tg.x + ux * 5.5, z: tg.z + uz * 5.5, h: Math.atan2(-ux, uz) });
          await snap(`${id}_${a.stepId}_clue_5m`);
          await walkTo({ x: tg.x + ux * 1.5, z: tg.z + uz * 1.5, h: Math.atan2(-ux, uz) });
          await tickAll(20);
          await snap(`${id}_${a.stepId}_clue_got`, true);
          await waitChange(60 * 3);
          continue;
        }
        await walkTo({ x: tg.x, z: tg.z });
        await waitChange(60 * 3);
        continue;
      }
      const slow = a.type === 'deliver' || a.type === 'drive_to';
      const chase = a.type === 'chase' || a.type === 'follow';
      if (chase && chaseShots < 6) { chaseShots++; await snap(`${id}_chase`, chaseShots === 1); }
      const r = await driveTo({ x: tg.x, z: tg.z }, { stopShort: Math.min(4, (tg.radius || 10) * 0.3), slowEnd: slow, speed: chase ? 30 : 19, race: chase, chase, max: chase ? 60 * 3 : undefined });
      if (r.why === 'swap') notes.push(`${id}/${a.stepId}: הרכב נתקע — עברנו לרכב אחר`);
      if (r.why === 'end' || r.why === 'timeout') await tickAll(90);
      continue;
    }
    await waitChange(60 * 30);
  }
  await tickAll(60 * 4);
  return true;
}

// ---------- ריצה ----------
const order = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15'];
const t0 = Date.now();
try {
  await step(60);
  for (const id of order) {
    if (id < FROM) { await ev((id) => { const M = window.__TC3D.api('missions'); M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); window.__TC3D.step(5); }, id); continue; }
    if (id === FROM) {
      // ברכב, ליד המקום שבו פרק 2 נגמר (המוסך) — כמו שחקן שסיים את m10
      // הסגירה בכוח של m01–m10 משאירה שורות/סצנות בתור (m02...) — מבטלים את הסצנה ומריצים זמן משחק בחתיכות גדולות (ציור אחד לכל 600 צעדים)
      await ev(() => { const T = window.__TC3D; try { T.api('npc').converse(null); } catch { /* */ } for (let i = 0; i < 12; i++) T.step(600); });
      const q = net.nearest(1414 + 40, 2185, { maxDist: 200 });
      await ev((q) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); let vid = P.vehicle(); if (!vid) { vid = V.spawn('oldpickup', { x: q.x, z: q.z, heading: q.heading }); T.step(2); P.enter(vid); T.step(30); } V.teleport(vid, { x: q.x, z: q.z, heading: q.heading }); T.step(60); }, q);
      // השורות שנשארו בתור (מהסגירה בכוח) — E מדלג עליהן (input.tap — בלי ציור)
      await ev(() => { const T = window.__TC3D; for (let i = 0; i < 80 && T.state().missions.comms > 0; i++) { T.input.tap('action'); for (let k = 0; k < 30; k++) T.input.tap('noop'); } T.step(60); });
      const left = await ev(() => window.__TC3D.state().missions.comms);
      log(`אחרי הסגירה בכוח: ${left} שורות בתור`);
      await pull();
    }
    const ok = await playMission(id);
    const evs = await pull(); if (evs.length) await shotsFor(evs);
    if (!ok) { await ev((id) => { const M = window.__TC3D.api('missions'); if (M.active()) M.complete(); else { M.start(id, { force: true }); M.complete(); } }, id); await step(30); }
    if (id === UPTO) break;
  }
  // אחרי m15: הרדיו של מרדכי וסוף הפרק — עוד קצת זמן
  await tickAll(60 * 20);
} catch (e) { console.error(e); notes.push('חריגה: ' + e.message); }
await pull();
const ui = await ev(() => window.__ui.log);
const se = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
fs.writeFileSync(path.join(OUT, PFX + 'bot_ui.json'), JSON.stringify(ui, null, 1));
fs.writeFileSync(path.join(OUT, PFX + 'bot_events.json'), JSON.stringify(evlog, null, 1));
console.log(`\nצילומים: ${S.taken.length} · שינויי טקסט: ${ui.length} · אירועים: ${evlog.length} · ${Math.round((Date.now() - t0) / 1000)} שנ' אמת`);
console.log('שגיאות מערכת:', se.length ? se.join(' | ') : 'אין');
console.log('קונסול:', G.errors.length ? G.errors.slice(0, 5).join(' | ') : 'אין שגיאות', G.warns.length ? `· ${G.warns.length} אזהרות: ${G.warns.slice(0, 3).join(' | ')}` : '');
if (notes.length) console.log('הערות:\n  ' + notes.join('\n  '));
await G.close();
