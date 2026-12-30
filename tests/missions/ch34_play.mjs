#!/usr/bin/env node
// משחק משימות כמו שחקן (ברירת מחדל m11–m20) ומצלם כל צעד, עם ה-HUD — לבמאי ולבונים. מבוסס על playthrough_ch46.mjs.
//  · נהיגה / שיט / הליכה / צלילה במקשים אמיתיים (__TC3D.input), לפי מה שכתוב במטרה. כניסה למבנים בהליכה בדלת.
//  · אותו מצב (שלב/phase/מטרה) מעל 90 שנ' משחק בלי התקרבות ליעד — "תקוע", ורק אז solve, ואחריו force.
//    טלפורט רק כשתקועים ברגל יותר מ-20 שנ' (נרשם כממצא). בצלילה הבוט קורא את מקום הצולל והתיבה (‎__TC3D.dive) — זה העיניים שלו.
//  · צילומים JPG ‏1280×720: תחילת כל שלב, כל שינוי phase/need, כל 15 שנ' משחק בתנועה, ו-1.5 / 4 שנ' אחרי פעולה/שיחה.
//  · דוח: <shots>/report_<from>.json (מתעדכן בכל שלב חדש) — לכל שלב זמן, מרחק, זמן מת, שורות שהושמעו, כישלונות, תקיעות, טלפורטים; ושורת סיכום למשימה.
// שימוש:
//   npx vite build --outDir /tmp/dist
//   node tests/missions/ch34_play.mjs --dist=/tmp/dist --shots=/tmp/shots [--from=m11 --upto=m20] [--step=N] [--hold] [--headed]
//   --from/--upto  טווח משימות (מה שלפני --from מסומן כהושלם)    --step=N  מתחילים את --from מהשלב ה-N (0 = הראשון)
//   --max-min=N    תקרת זמן אמת לכל הריצה (ברירת מחדל 10 דק'; המתנה למנעול לא נספרת). מה שלא הספיק — "לא נבדק"
//   --probe=save@<שלב>[/phase],exit@…,abort@…  בדיקות עמידות (ברירת מחדל: DEF_PROBES), נרשמות ב-report.probes; --noprobe מבטל
//   --nog          לא לוחצים G כשמוצע "דלג לשם" (נוסעים את כל הדרך)
//   --hold         גם לחיצות F רגילות מוחזקות שנייה (פעולות "החזק" מוחזקות תמיד עד הסוף)
// משימה שנכשלה ארבע פעמים — נכפית.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { loadWorld } from './world_node.mjs';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';
import * as THREE from 'three';

const argv = process.argv.slice(2);
const opt = (name, def = '') => { const a = argv.find((x) => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : def; };
const DIST = opt('dist');
const SHOTS = opt('shots');
if (!DIST || !SHOTS) { console.error('חובה: --dist=<תיקיית build> --shots=<תיקיית צילומים>'); process.exit(2); }
const FROM = opt('from', 'm11'), UPTO = opt('upto', 'm20'), STEP = +opt('step', '0'), HOLD = argv.includes('--hold');
const STUCK_S = 90, SHOT_EVERY = 15 * 60;
const NOG = argv.includes('--nog');
const HOURS = { evening: 18, morning: 8, noon: 12, night: 22, dawn: 5.3 };
const TOD = {};
for (const f of ['missions_ch3', 'missions_ch4']) for (const m of JSON.parse(fs.readFileSync(new URL(`../../data/story/${f}.json`, import.meta.url))).missions) if (m.start && m.start.time) TOD[m.id] = HOURS[m.start.time];
// בדיקות עמידות כברירת מחדל (אחת מכל סוג בכל משימה). הזמן שלהן לא נספר במדידה. --noprobe מבטל
const DEF_PROBES = {
  m11: 'save@m11.s2,exit@m11.s1,abort@m11.s2', m12: 'save@m12.s2,exit@m12.s4,abort@m12.s6', m13: 'save@m13.s1,exit@m13.s2,abort@m13.s2',
  m14: 'save@m14.s2,exit@m14.s2,abort@m14.s3', m15: 'exit@m15.s1,save@m15.s2,abort@m15.s2', m16: 'exit@m16.s2,save@m16.s3b,abort@m16.s4',
  m17: 'save@m17.s2,exit@m17.s2,abort@m17.s2b', m18: 'save@m18.s1,exit@m18.s1,abort@m18.s4', m19: 'exit@m19.s3,save@m19.s3b,abort@m19.s4',
  m20: 'save@m20.s2,abort@m20.s3,exit@m20.s4',
};
const PROBES = (argv.includes('--noprobe') ? '' : opt('probe') || DEF_PROBES[opt('from', 'm11')] || '').split(',').filter(Boolean).map((x) => { const [kind, at] = x.split('@'); return { kind, at, done: false }; });
// נקודות באונייה הטרופה (ch4_wreck.js: SHIP_M) — הפתח שבסיפון, מלמעלה ומבפנים
const SHIP_M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.035, 0.28, 0.13, 'YXZ')).setPosition(0, -17.6, 0);
const shipPt = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(SHIP_M); return { x: v.x, y: v.y, z: v.z }; };
const HATCH_UP = shipPt(0, 6.6, -1.1), HATCH_IN = shipPt(0, 3.6, -1.6);
fs.mkdirSync(SHOTS, { recursive: true });
const MAX_MIN = +opt('max-min', '10') || 10;
const DEADLINE = Date.now() + MAX_MIN * 60 * 1000;
const timeUp = () => Date.now() > DEADLINE;

const net = createRoadNet(loadWorld().roads);
function roadPath(a, b) {
  const r = net.route(a, b);
  const pts = r && r.length ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [[a.x, a.z]];
  pts.push([b.x, b.z]);
  return pts;
}

// ---------- בתוך הדף: מקליט, נהג, הולך ----------
const PAGE = `
window.__rec = (() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
  const R = { steps: {}, order: [], cur: null, seq: 0, voices: new Map(), lastTick: null, lastPos: null, lastObj: '', lastChange: 0, lastAction: 0, mission: null };
  R.seq = (T.events(1)[0] || { seq: 0 }).seq;
  const tick = () => T.state().tick;
  function step(key, info) {
    let s = R.steps[key];
    if (!s) {
      s = R.steps[key] = Object.assign({ help: [], deadDriveTicks: 0, key, type: '', objectives: [], phases: [], start: tick(), ticks: 0, deadTicks: 0, driveM: 0, walkM: 0, lines: [], fails: [], stuck: [], teleports: [], notes: [], shots: [], actions: [], arrived: null, end: null, forced: false }, info || {});
      R.order.push(key);
    }
    return s;
  }
  // הודעות טקסט (kind msg) לא משדרות אירוע — עוטפים את ui.phoneMessage
  { const U = T.api('ui'), pm = U.phoneMessage; U.phoneMessage = function (from, text, o) { if (R.cur && !R.probe && !(o && o.app === 'call') && text) { const now = tick(); R.cur.lines.push({ id: (o && o.lineId) || 'msg', who: from, text, channel: 'msg', start: now, end: now }); R.lastChange = now; } return pm.apply(this, arguments); }; }
  R.action = (name) => { R.lastAction = tick(); if (R.cur) R.cur.actions.push({ name, at: tick() - R.cur.start }); };
  R.sample = () => {
    const now = tick();
    if (R.probe) { R.lastTick = now; R.lastPos = null; R.lastChange = now; T.events(300).forEach((e) => { R.seq = Math.max(R.seq, e.seq); }); return { key: R.cur ? R.cur.key : 'probe', speaking: false }; }
    const dt = R.lastTick == null ? 0 : Math.max(0, now - R.lastTick);
    R.lastTick = now;
    const a = M.active();
    // בלי משימה פעילה: לפני ההתחלה — <id>.pre; אחרי כישלון — ממשיכים להירשם על השלב שבו נכשלו
    const after = !a && R.cur && R.cur.mission === R.mission && !R.cur.key.endsWith('.pre');
    const key = a ? a.id + '.' + a.stepId.replace(/^.*?\\./, '') : after ? R.cur.key : (R.mission || 'none') + '.pre';
    if (!R.cur || R.cur.key !== key) {
      if (R.cur) {
        R.cur.end = now;
        // שלב נסיעה נגמר ברגע ההגעה — הדגימה לא תמיד תופסת את זה
        if (R.cur.arrived == null && (R.cur.type === 'drive_to' || R.cur.type === 'boat_to') && a && a.id === R.cur.mission) R.cur.arrived = now;
      }
      R.cur = step(key, { mission: a ? a.id : R.mission, type: a ? a.type : 'pre' });
      R.lastChange = now;
    }
    const s = R.cur;
    for (const e of T.events(300)) {
      if (e.seq <= R.seq) continue;
      R.seq = e.seq;
      const p = e.payload || {};
      if (e.type === 'audio:voice-start') { const l = { id: p.lineId || p.id, who: p.who, text: p.text, channel: p.channel, start: now, end: null }; R.voices.set(p.id, l); s.lines.push(l); }
      else if (e.type === 'audio:voice-end') { const l = R.voices.get(p.id); if (l) { l.end = now; R.voices.delete(p.id); } }
      else if (e.type === 'mission:failed') s.fails.push(p.reason || p.code || '');
    }
    for (const [id, l] of R.voices) if (now - l.start > 60 * 30) { l.end = now; R.voices.delete(id); }
    const obj = a ? String(a.objective || '') : '';
    const norm = obj.replace(/[0-9:▰▱✓★]+/g, '') + '|' + (a ? (a.phase || '') + (a.need || '') : '');
    if (norm !== R.lastObj) { R.lastObj = norm; R.lastChange = now; }
    if (obj && !s.objectives.some((o) => o.replace(/[0-9:▰▱✓★]+/g, '') === obj.replace(/[0-9:▰▱✓★]+/g, ''))) s.objectives.push(obj);
    const ph = a ? [a.phase || '', a.need || ''].filter(Boolean).join('/') : '';
    if (ph && !s.phases.includes(ph)) s.phases.push(ph);
    const p = P.position(), vid = P.vehicle();
    if (R.lastPos) { const d = Math.hypot(p.x - R.lastPos.x, p.z - R.lastPos.z); if (d < 1.2 * Math.max(1, dt)) s[vid ? 'driveM' : 'walkM'] += d; }
    R.lastPos = { x: p.x, z: p.z };
    s.ticks += dt;
    const speaking = R.voices.size > 0;
    if (a && a.scene) R.lastChange = now;
    if (!speaking && now - R.lastChange > 180 && now - R.lastAction > 180) { s.deadTicks += dt; if (vid) s.deadDriveTicks += dt; }
    // עזרה אוטומטית — לפי מה שכתוב על המסך
    if (now - (R.helpAt || 0) >= 60) {
      R.helpAt = now;
      const txt = (document.querySelector('.tcui') || document.body).innerText || '';
      const m = txt.match(/[^\\n]*(החבל מוביל|עוזר לכוון|לוקח רגע את ההגה|השאיר לך מכונית|מצביע על העמוד|עוזר לך|מושך לבד|יוסף גומר)[^\\n]*/);
      if (m && !s.help.includes(m[0].trim())) s.help.push(m[0].trim());
    }
    if (a && a.target && !a.need && s.arrived == null && Math.hypot(p.x - a.target.x, p.z - a.target.z) <= (a.target.radius || 15) + 1) s.arrived = now;
    return { key, speaking };
  };
  // צעדים עם דגימה; fine — פריים לכל צעד (המצלמה זזה כמו אצל שחקן)
  R.step = (n, fine) => { const c = fine ? 1 : 15; for (let k = 0; k < n; k += c) { T.step(Math.min(c, n - k)); if (!fine || k % 15 === 0) R.sample(); } };
  return R;
})();

window.__bot = (() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), R = window.__rec;
  const I = T.input;
  const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
  const keys = {};
  const set = (k, v) => { if (!!keys[k] !== v) { keys[k] = v; v ? I.hold(k) : I.release(k); } };
  const off = () => { for (const k in keys) set(k, false); };
  const key = (a) => a ? [a.id, a.stepId, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|') : 'none';

  // נהיגה / שיט לאורך pts עד שינוי מצב / הגעה / תום המנה (o.max). o.st — המשך מהמנה הקודמת
  function drive(pts, o) {
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = lens[lens.length - 1];
    const k0 = key(M.active());
    const tkey = (t) => t ? Math.round(t.x) + ',' + Math.round(t.z) : '';
    const tg0 = tkey((M.active() || {}).target);
    const st = o.st || { s: 0, i: 1, stuck: 0, rev: 0, revs: 0, unstuck: 0, age: 0 };
    let ticks = 0;
    const N = 5;
    const end = (why, extra) => { if (why !== 'chunk') off(); return Object.assign({ why, ticks, s: st.s, total, st }, extra || {}); };
    const at = (d) => { d = Math.max(0, Math.min(total, d)); let j = 1; while (j < pts.length - 1 && lens[j] < d) j++; const t = (d - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]); return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]; };
    while (ticks < (o.max || 900)) {
      const vid = P.vehicle();
      const v = vid && V.get(vid);
      if (!v) return end('novehicle');
      let best = 1e18, bs = st.s;
      for (let j = Math.max(1, st.i - 2); j < Math.min(pts.length, st.i + 14); j++) {
        const ax = pts[j - 1][0], az = pts[j - 1][1], dx = pts[j][0] - ax, dz = pts[j][1] - az, L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((v.x - ax) * dx + (v.z - az) * dz) / L2));
        const d = (v.x - ax - dx * t) ** 2 + (v.z - az - dz * t) ** 2;
        if (d < best) { best = d; bs = lens[j - 1] + Math.sqrt(L2) * t; st.i = j; }
      }
      st.s = Math.max(st.s, bs);
      const spd = Math.abs(v.speed || 0), left = total - st.s, look = 6 + spd * 0.6;
      const tp = at(st.s + look);
      const err = wrap(Math.atan2(tp[0] - v.x, -(tp[1] - v.z)) - v.heading);
      const a1 = at(st.s + look), a2 = at(st.s + look + 25);
      const curv = Math.abs(wrap(Math.atan2(a2[0] - a1[0], -(a2[1] - a1[1])) - Math.atan2(a1[0] - v.x, -(a1[1] - v.z))));
      let vmax = (o.speed || 19) * (curv > 1.2 ? 0.35 : curv > 0.7 ? 0.5 : curv > 0.35 ? 0.75 : 1);
      const short = o.stopShort || 4;
      vmax = Math.min(vmax, 3 + Math.sqrt(Math.max(0, left - short)) * 2.2);
      if (o.slowEnd && left < 30) vmax = Math.min(vmax, 2.5);
      const endD = Math.hypot(pts[pts.length - 1][0] - v.x, pts[pts.length - 1][1] - v.z);
      if (!o.race && (left < short + 1 || endD < short + 1)) vmax = 0;
      if (o.race) vmax = Math.max(vmax, 12);
      if (spd < 0.8 && st.age > 60 && vmax > 0) st.stuck += N; else st.stuck = Math.max(0, st.stuck - N);
      if (st.stuck > 150 && !st.rev) { st.rev = 70; st.stuck = 0; st.revs++; }
      // אחרי 3 ניסיונות אחורה — חילוץ: 12 מ' קדימה על המסלול (נרשם כממצא)
      if (st.revs >= 3) {
        const q = at(st.s + 12), q2 = at(st.s + 16);
        R.cur.stuck.push({ kind: 'רכב', x: Math.round(v.x), z: Math.round(v.z) });
        V.teleport(vid, { x: q[0], z: q[1], heading: Math.atan2(q2[0] - q[0], -(q2[1] - q[1])) });
        R.cur.teleports.push({ why: 'חילוץ רכב', x: Math.round(q[0]), z: Math.round(q[1]) });
        st.revs = 0; st.unstuck++; T.step(2);
      }
      if (st.rev > 0) {
        st.rev -= N;
        set('up', false); set('down', true); set('left', err > 0); set('right', !(err > 0));
      } else {
        set('down', vmax === 0 ? spd > 0.3 : spd > vmax + 2);
        set('up', spd < vmax);
        set('left', err < -0.06); set('right', err > 0.06);
      }
      T.step(N); ticks += N; st.age += N;
      if (ticks % 15 === 0) R.sample();
      const a = M.active();
      if (key(a) !== k0 || (o.race && !o.chase && tkey(a && a.target) !== tg0)) return end('step');
      if (vmax === 0 && spd < 1.5) return end('end');
    }
    return end('chunk');
  }

  // מרדף (m13): כמו שחקן שרואה את הרכב שלפניו — נוסעים בעקבות שלו. העקבות נרשמות מהסמן שעל המסך; lead — הדרך אל העקבה הראשונה
  const trail = { pts: [], i: 0, rev: 0, stuck: 0, revs: 0 };
  function tail(id, lead, o) {
    const k0 = key(M.active()), C = trail.pts;
    let ticks = 0;
    const N = 3;
    while (ticks < o.max) {
      const m = (T.api('ui').markers() || []).find((q) => q.id === id), vid = P.vehicle(), v = vid && V.get(vid);
      if (!v) { off(); return { why: 'novehicle', ticks }; }
      if (m) {
        const l = C[C.length - 1];
        if (l && Math.hypot(l[0] - m.x, l[1] - m.z) > 40) { C.length = 0; trail.i = 0; } // קפץ ("נסה שוב")
        if (!C.length) { for (const q of lead || []) C.push(q); C.push([m.x, m.z]); trail.i = 0; } else if (Math.hypot(l[0] - m.x, l[1] - m.z) > 1.2) C.push([m.x, m.z]);
      }
      let b = 1e9, bi = trail.i;
      for (let j = Math.max(0, trail.i - 3); j < Math.min(C.length, trail.i + 30); j++) { const d = Math.hypot(C[j][0] - v.x, C[j][1] - v.z); if (d < b) { b = d; bi = j; } }
      trail.i = Math.max(trail.i, bi);
      const spd = Math.abs(v.speed || 0), ahead = (L) => { let j = trail.i, d = 0; while (j < C.length - 1 && d < L) { d += Math.hypot(C[j + 1][0] - C[j][0], C[j + 1][1] - C[j][1]); j++; } return C[j] || [v.x, v.z]; };
      const look = 4.5 + spd * 0.45, t1 = ahead(look), t2 = ahead(look + 9), t3 = ahead(look + 20), hd = (a, c) => Math.atan2(c[0] - a[0], -(c[1] - a[1]));
      const err = wrap(hd([v.x, v.z], t1) - v.heading), bend = Math.max(Math.abs(err), Math.abs(wrap(hd(t1, t2) - hd([v.x, v.z], t1))), 0.7 * Math.abs(wrap(hd(t2, t3) - hd([v.x, v.z], t1))));
      const gap = m ? Math.hypot(m.x - v.x, m.z - v.z) : 30;
      let vmax = (o.speed || 17) * (bend > 1.1 ? 0.28 : bend > 0.7 ? 0.38 : bend > 0.4 ? 0.55 : bend > 0.2 ? 0.8 : 1);
      if (gap < 12) vmax = Math.min(vmax, 5); if (gap < 7) vmax = 0;
      if (spd < 0.6 && vmax > 0 && !trail.rev) trail.stuck += N; else trail.stuck = Math.max(0, trail.stuck - N);
      if (trail.stuck > 75) { trail.stuck = 0; trail.rev = 60 + 25 * (trail.revs++ % 3); }
      if (trail.rev > 0) { trail.rev -= N; set('up', false); set('down', true); set('left', err > 0.05); set('right', err < -0.05); }
      else { set('down', vmax === 0 ? spd > 0.3 : spd > vmax + 1.5); set('up', spd < vmax); set('left', err < -0.05); set('right', err > 0.05); }
      T.step(N); ticks += N;
      if (ticks % 15 === 0) R.sample();
      if (key(M.active()) !== k0) { off(); return { why: 'step', ticks }; }
    }
    return { why: 'chunk', ticks, revs: trail.revs };
  }

  const extra = [];
  // מסלול ברגל: A* ברשת 1 מ' סביב השחקן, לפי הקופסאות של הבניינים, הרכבים והמים (מה שעין אנושית רואה)
  function footPath(tx, tz) {
    const p = P.position(), C = T.api('city'), R0 = 70;
    const dd = Math.hypot(tx - p.x, tz - p.z);
    const gx = dd > R0 - 8 ? p.x + (tx - p.x) / dd * (R0 - 8) : tx, gz = dd > R0 - 8 ? p.z + (tz - p.z) / dd * (R0 - 8) : tz;
    const N = R0 * 2 + 1, ox = p.x - R0, oz = p.z - R0, blk = new Uint8Array(N * N);
    const mark = (x, z) => { const i = Math.round(x - ox), j = Math.round(z - oz); if (i >= 0 && j >= 0 && i < N && j < N) blk[j * N + i] = 1; };
    const y = p.y || 0;
    for (const b of C.collidersNear(p.x, p.z, R0) || []) { const g = W.heightAt((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2); if (Number.isFinite(g) && g + (b.h || 8) < y - 0.1) continue; for (let x = Math.max(ox, b.minX - 0.6); x <= Math.min(ox + N, b.maxX + 0.6); x += 0.5) for (let z = Math.max(oz, b.minZ - 0.6); z <= Math.min(oz + N, b.maxZ + 0.6); z += 0.5) mark(x, z); }
    for (const b of extra) for (let x = Math.max(ox, b[0] - 0.45); x <= Math.min(ox + N, b[2] + 0.45); x += 0.5) for (let z = Math.max(oz, b[1] - 0.45); z <= Math.min(oz + N, b[3] + 0.45); z += 0.5) mark(x, z);
    for (const v of V.list() || []) { if (Math.abs(v.x - p.x) > R0 || Math.abs(v.z - p.z) > R0 || Math.abs(v.speed || 0) > 2) continue; const sp = V.spec(v.type) || { len: 4.6, w: 1.9 }, sn = Math.sin(v.heading), cs = Math.cos(v.heading); for (let a = -sp.w / 2 - 0.55; a <= sp.w / 2 + 0.56; a += 0.4) for (let l = -sp.len / 2 - 0.55; l <= sp.len / 2 + 0.56; l += 0.4) mark(v.x + cs * a + sn * l, v.z + sn * a - cs * l); }
    const water = (i, j) => { const x = ox + i, z = oz + j; return W.isWater(x, z) && !(W.deckAt && W.deckAt(x, z) != null) && W.heightAt(x, z) < -0.4; };
    const s0 = R0 * N + R0, ti = Math.round(gx - ox), tj = Math.round(gz - oz), g = new Float32Array(N * N).fill(1e9), prev = new Int32Array(N * N).fill(-1), open = [[0, s0]]; g[s0] = 0;
    let best = s0, bh = 1e9; const seen = new Uint8Array(N * N);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) blk[(R0 + dj) * N + R0 + di] = 0; // לא כלואים בתא של עצמנו
    while (open.length) {
      let m = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[m][0]) m = k;
      const [, c] = open[m]; open[m] = open[open.length - 1]; open.pop();
      if (seen[c]) continue; seen[c] = 1;
      const ci = c % N, cj = (c / N) | 0, h = Math.hypot(ci - ti, cj - tj); if (h < bh) { bh = h; best = c; } if (h < 1) break;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; const q = j * N + i; if (blk[q] || seen[q] || water(i, j)) continue; if (di && dj && (blk[cj * N + i] || blk[j * N + ci])) continue; const ng = g[c] + (di && dj ? 1.414 : 1); if (ng < g[q]) { g[q] = ng; prev[q] = c; open.push([ng + Math.hypot(i - ti, j - tj), q]); } }
    }
    const out = []; for (let c = best; c !== -1 && c !== s0; c = prev[c]) out.push([ox + c % N, oz + ((c / N) | 0)]);
    out.reverse(); if (bh < 1.5 && dd <= R0 - 8) out.push([tx, tz]);
    return { path: out, reach: bh < 2, partial: dd > R0 - 8 };
  }
  // הליכה במקשים אל t. כיוון המצלמה נגזר מכיוון הדמות פחות זווית המקשים. o.st — המשך
  function walk(t, o) {
    const k0 = key(M.active());
    let p = P.position();
    const st = o.st || { yaw: p.heading, ang: 0, prevAng: 0, best: 1e9, bestAt: 0, age: 0, det: 0, detSign: 1, dets: 0 };
    let ticks = 0;
    const N = 9;
    const end = (why) => { if (why !== 'chunk') off(); return { why, ticks, st }; };
    while (ticks < (o.max || 900)) {
      if (P.vehicle()) return end('invehicle');
      p = P.position();
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d <= (o.stop || 1)) return end('arrived');
      if (d < st.best - 1) { st.best = d; st.bestAt = st.age; }
      if (st.age - st.bestAt > 60 * 20) return end('stuck');
      let off2 = 0;
      if (st.det > 0) { st.det -= N; off2 = st.detSign * 1.45; }
      else if (st.age - st.bestAt > 90) { st.dets++; st.detSign = -st.detSign; st.det = 45 + st.dets * 30; if (st.dets < 4) st.bestAt = Math.max(st.bestAt, st.age - 60 * 8); }
      const want = Math.atan2(t.x - p.x, -(t.z - p.z)) + off2;
      const rel = wrap(want - st.yaw);
      const oct = Math.round(rel / (Math.PI / 4));
      set('up', Math.abs(oct) <= 1);
      set('down', Math.abs(oct) >= 3);
      set('right', oct >= 1 && oct <= 3);
      set('left', oct <= -1 && oct >= -3);
      set('boost', !o.walkOnly && d > 8);
      const ang = ((keys.down ? (keys.right ? 3 : keys.left ? -3 : 4) : keys.up ? (keys.right ? 1 : keys.left ? -1 : 0) : keys.right ? 2 : -2) * Math.PI) / 4;
      const turned = Math.abs(wrap(ang - st.ang));
      st.ang = ang;
      T.step(N); ticks += N; st.age += N;
      if (turned < 0.9) st.yaw = wrap(P.position().heading - ang);
      R.sample();
      if (key(M.active()) !== k0) return end('step');
    }
    return end('chunk');
  }

  // נתיב מים (A* על רשת 16 מ')
  function waterPath(a, b) {
    const S = 16, N = Math.ceil(4000 / S), idx = (i, j) => j * N + i;
    const wet = new Map();
    const isW = (i, j) => { const k = idx(i, j); let v = wet.get(k); if (v === undefined) { v = !!W.isWater(i * S + S / 2, j * S + S / 2); wet.set(k, v); } return v; };
    const si = Math.floor(a.x / S), sj = Math.floor(a.z / S), gi = Math.floor(b.x / S), gj = Math.floor(b.z / S);
    const open = [[0, si, sj]], g = new Map([[idx(si, sj), 0]]), from = new Map();
    let best = [si, sj], bh = 1e9, n = 0;
    const push = (e) => { open.push(e); let c = open.length - 1; while (c > 0) { const q = (c - 1) >> 1; if (open[q][0] <= open[c][0]) break; [open[q], open[c]] = [open[c], open[q]]; c = q; } };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let c = 0; for (;;) { let m = c; for (const k of [2 * c + 1, 2 * c + 2]) if (k < open.length && open[k][0] < open[m][0]) m = k; if (m === c) break; [open[m], open[c]] = [open[c], open[m]]; c = m; } } return top; };
    while (open.length && n++ < 60000) {
      const [, i, j] = pop();
      const h = Math.hypot(gi - i, gj - j);
      if (h < bh) { bh = h; best = [i, j]; }
      if (h < 1) break;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const x = i + di, y = j + dj;
        if ((!di && !dj) || x < 0 || y < 0 || x >= N || y >= N || !isW(x, y)) continue;
        let near = 0; for (const [u, w] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (!isW(x + u, y + w)) near = 2;
        const c = g.get(idx(i, j)) + Math.hypot(di, dj) + near;
        if (c < (g.get(idx(x, y)) ?? 1e18)) { g.set(idx(x, y), c); from.set(idx(x, y), [i, j]); push([c + Math.hypot(gi - x, gj - y), x, y]); }
      }
    }
    const out = [];
    for (let c = best; c; c = from.get(idx(c[0], c[1]))) out.unshift([c[0] * S + S / 2, c[1] * S + S / 2]);
    out[0] = [a.x, a.z];
    if (bh < 1.5) out.push([b.x, b.z]);
    return out.length > 1 ? out : [[a.x, a.z], [b.x, b.z]];
  }
  // הליכה בתוך מבנה (חדרים): במקשים — קדימה ופניות — לאורך המסלול של החדר
  function room(t, o) {
    const RM = T.api('city').rooms();
    const k0 = key(M.active());
    let ticks = 0, best = 1e9, bestAt = 0, path = null, at = 0;
    const end = (why) => { off(); return { why, ticks }; };
    while (ticks < (o.max || 2400)) {
      if (!RM.inside()) return end('outside');
      const p = RM.pos();
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d <= (o.stop || 0.5)) return end('arrived');
      if (o.id && RM.near() === o.id) return end('arrived');
      if (d < best - 0.3) { best = d; bestAt = ticks; }
      if (ticks - bestAt > 60 * 12) return end('stuck');
      if (!path || ticks - at > 90) { const q = RM.path(t.x, t.z); path = (q || []).map((w) => (Array.isArray(w) ? { x: w[0], z: w[1] } : w)); path.push({ x: t.x, z: t.z }); at = ticks; }
      while (path.length > 1 && Math.hypot(path[0].x - p.x, path[0].z - p.z) < 0.45) path.shift();
      const w = path[0];
      const err = wrap(Math.atan2(w.x - p.x, -(w.z - p.z)) - p.yaw);
      set('left', err < -0.1); set('right', err > 0.1); set('up', Math.abs(err) < 0.7);
      T.step(3); ticks += 3;
      if (ticks % 15 === 0) R.sample();
      if (o.id && key(M.active()) !== k0) return end('step');
    }
    return end('chunk');
  }

  // צלילה: A/D פונים, W קדימה, Space למעלה (בלי Space — שוקעים)
  function swim(t, o) {
    const k0 = key(M.active());
    let ticks = 0;
    const end = (why) => { off(); if (o.up !== false) {} return { why, ticks }; };
    while (ticks < (o.max || 600)) {
      const D = T.dive;
      if (!D || !D.p) return end('nodive');
      const p = D.p, dx = t.x - p.x, dz = t.z - p.z, h = Math.hypot(dx, dz), dy = t.y - p.y;
      if (h < (o.r || 0.7) && Math.abs(dy) < (o.ry || 0.7)) return end('arrived');
      const err = wrap(Math.atan2(dx, -dz) - D.yaw);
      set('left', h > 0.5 && err < -0.12); set('right', h > 0.5 && err > 0.12);
      set('up', h > (o.r || 0.7) * 0.6 && Math.abs(err) < 0.5);
      set('handbrake', dy > 0.35);
      T.step(4); ticks += 4;
      if (ticks % 20 === 0) { R.action('שחייה'); R.sample(); }
      if (key(M.active()) !== k0) return end('step');
    }
    return end('chunk');
  }
  return { drive, tail, walk, off, key, waterPath, room, swim, footPath };
})();
`;

const server = await serve(path.resolve(DIST), 0);
const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('crash', () => console.log('    !! הדף קרס'));
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(server.url + '?test&rstill');
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
await page.addScriptTag({ content: PAGE });

const ev = (fn, a) => page.evaluate(fn, a);
const st = () => ev(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const p = P.position(), vid = P.vehicle(), v = vid ? V.get(vid) : null, sp = v && V.spec(v.type);
  return { tick: T.state().tick, a: M.active(), p: { x: p.x, z: p.z, h: p.heading }, vid, boat: !!(sp && sp.kind === 'boat'), kmh: p.kmh, retry: T.state().missions.retry };
});
const step = (n, fine) => ev(([n, f]) => window.__rec.step(n, f), [n, !!fine]);
const tap = (k) => ev((k) => { const T = window.__TC3D; window.__rec.action(k); T.input.tap(k); window.__rec.step(3); }, k);
const kd = (k) => ev((k) => { window.__rec.action(k + ' (החזקה)'); window.__TC3D.input.hold(k); }, k);
const ku = (k) => ev((k) => window.__TC3D.input.release(k), k);
const holdFor = async (k, ticks) => { await kd(k); await step(ticks, true); await ku(k); };
const obj1 = async () => String(((await st()).a || {}).objective || '');
const pressEdge = async (k) => { await kd(k); await step(6); await ku(k); await step(14); };
// החזקה עד שהמטרה משתנה (כמו שחקן שקורא את המסך)
async function holdWhile(k, obj, max = 900) {
  await kd(k);
  let t = 0, warn = false;
  while (t < max) {
    await step(6); t += 6;
    if ((await obj1()) !== obj) break;
    warn = await ev(() => /לאט! המכולה/.test((document.querySelector('.tcui') || document.body).innerText || ''));
    if (warn) break;
  }
  await ku(k);
  if (warn) await step(100);
}
const rooms = () => ev(() => { const C = window.__TC3D.api('city'), RM = C.rooms && C.rooms(); return { in: !!(RM && RM.inside()), b: RM && RM.building(), room: RM && RM.inside() ? RM.room() : null }; });
// כניסה למבנה: הולכים אל הדלת וחוצים את הסף (בלי כפתור)
async function enterDoor(id) {
  const door = await ev((id) => window.__TC3D.api('city').rooms().door(id), id);
  if (!door) { await note('אין דלת למבנה ' + id); return false; }
  if ((await st()).vid) await exitCar();
  const L = Math.hypot(door.nx, door.nz) || 1, nx = door.nx / L, nz = door.nz / L;
  const front = { x: door.wx + nx * 2.5, z: door.wz + nz * 2.5 };
  for (let k = 0; k < 8; k++) { const s = await st(); if (Math.hypot(s.p.x - front.x, s.p.z - front.z) < 1.8) break; await walk(Math.hypot(s.p.x - door.x, s.p.z - door.z) > 12 ? door : front, 1.4, 'door-' + id); }
  await shot('door');
  for (let k = 0; k < 6 && !(await rooms()).in; k++) {
    await ev((t) => window.__bot.walk(t, { stop: 0.3, max: 150, walkOnly: true }), { x: door.wx - nx * 2, z: door.wz - nz * 2 });
    for (let i = 0; i < 25 && !(await rooms()).in; i++) { await page.waitForTimeout(150); await step(3); }
  }
  await ev(() => window.__bot.off());
  if (!(await rooms()).in) { await note('הליכה בדלת לא הכניסה למבנה ' + id); await shot('door-fail'); await ev((id) => window.__TC3D.api('city').rooms().enter(id), id); for (let i = 0; i < 100 && !(await rooms()).in; i++) { await page.waitForTimeout(200); await step(3); } }
  await step(90, true);
  await shot('inside-' + id);
  return (await rooms()).in;
}
async function roomGo(t, o = {}) {
  const r = await ev(([t, o]) => window.__bot.room(t, o), [t, o]);
  if (r.why === 'stuck') { await note(`תקוע בתוך המבנה בדרך אל ${o.id || JSON.stringify(t)}`); await shot('stuck-room'); }
  return r;
}
async function leaveBuilding() {
  if (!(await rooms()).in) return;
  // בקומה בלי יציאה: קודם המעלית (הולכים אליה, F, ובוחרים 1)
  const lift = await ev(() => { const RM = window.__TC3D.api('city').rooms(), c = RM.pos().storey; if (RM.exits().some((e) => e.storey === c)) return null; const a = RM.actions().find((x) => x.id === 'lift' + c); return a ? { id: a.id, x: a.x, z: a.z } : null; });
  if (lift) { await roomGo({ x: lift.x, z: lift.z }, { id: lift.id, stop: 0.55 }); await tap('action'); await step(20); await page.keyboard.press('1'); await step(120); }
  for (let k = 0; k < 4 && (await rooms()).in; k++) {
    const e = await ev(() => { const RM = window.__TC3D.api('city').rooms(); const p = RM.pos(); return RM.exits().filter((e) => e.storey === p.storey).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] || null; });
    if (!e) break;
    const o = e.out || [0, 1], ox = Array.isArray(o) ? o[0] : o.x, oz = Array.isArray(o) ? o[1] : o.z;
    await roomGo({ x: e.x - ox * 1.2, z: e.z - oz * 1.2 }, { stop: 0.5 });
    await roomGo({ x: e.x + ox * 1.5, z: e.z + oz * 1.5 }, { stop: 0.3, max: 300 });
    await step(60);
  }
  if ((await rooms()).in) { await note('לא הצלחנו לצאת מהמבנה בהליכה'); await ev(() => window.__TC3D.api('city').rooms().exit()); await step(90); }
  else await shot('left-building');
}
const sheetOpen = () => ev(() => { const RM = window.__TC3D.api('city').rooms(); const R = RM && RM.R(); return !!(R && R._sheet && !R._sheet.menu); });
async function closeSheet() {
  await step(360); await shot('sheet');
  for (let k = 0; k < 3 && await sheetOpen(); k++) { await press('action'); await step(60); }
  if (await sheetOpen()) { await note('F לא סגר את הדף הפתוח בחדר'); await ev(() => window.__TC3D.api('city').rooms().R()._sheet.close(true)); }
}
async function roomAct(id) {
  const q = await ev((id) => { const RM = window.__TC3D.api('city').rooms(); const a = RM.actions().find((x) => x.id === id); return a ? { ...a, cur: RM.pos().storey } : null; }, id);
  if (!q) { await note('אין פעולה בחדר: ' + id); await step(120); return; }
  // קומה אחרת ויש מעלית: כמו שחקן — הולכים אליה, F, ובוחרים 1 בתפריט
  const lift = q.storey !== q.cur && (await ev((s) => { const a = window.__TC3D.api('city').rooms().actions().find((x) => x.id === 'lift' + s); return a ? { id: a.id, x: a.x, z: a.z } : null; }, q.cur));
  if (lift) {
    await roomGo({ x: lift.x, z: lift.z }, { id: lift.id, stop: 0.55 }); await shot('at-lift'); await tap('action'); await step(20); await shot('lift-menu');
    await page.keyboard.press('1'); await step(120); await shot('after-lift');
    q.cur = await ev(() => window.__TC3D.api('city').rooms().pos().storey); if (q.cur !== q.storey) await note('המעלית לא העלתה');
  }
  if (q.storey !== q.cur) { await note(`הפעולה ${id} בקומה אחרת (${q.storey}) — הונחנו שם`); await ev((q) => window.__TC3D.api('city').rooms().walkTo(q.x, q.z + 1, 0, q.storey), q); await step(10); }
  await roomGo({ x: q.x, z: q.z }, { id, stop: 0.55 });
  // פונים אל החפץ
  await shot('at-' + id);
  if ((await ev(() => window.__TC3D.api('city').rooms().near())) !== id) await note('ליד ' + id + ' לא הופיעה ההצעה F');
  await tap('action');
  await actionShots('room-' + id);
  if (await sheetOpen()) await closeSheet();
}
// מפת הבחירה: A = המקום הבא ברשימה, D = הקודם (ch3_archive / ch3_blueprint)
const mini = {};
async function pickTo(cur, want, n) {
  let up = (want - cur + n) % n, down = (cur - want + n) % n;
  for (let k = 0; k < Math.min(up, down); k++) { await pressEdge(up <= down ? 'left' : 'right'); }
  await step(30);
  await shot('pick');
  await press('action');
}
async function playSpecial(a, obj, s) {
  const tg = a.target;
  const R = await rooms();
  // דף / כרטיס פתוח בחדר: קוראים (6 שנ'), מצלמים וסוגרים ב-F
  if (R.in && await sheetOpen()) { await closeSheet(); return true; }
  // ---- מבנים ----
  if (/(היכנס|חזור) לארכיון/.test(obj)) { if (!R.in) await enterDoor('archive'); else await step(120); return true; }
  if (/מחסן 228|משרד של יעקב/.test(obj)) {
    if (!R.in) { if (tg && Math.hypot(tg.x - s.p.x, tg.z - s.p.z) > 60) return false; await enterDoor('port'); return true; }
    if (R.room !== 'office') { await roomGo({ x: -1.5, z: -1.6 }, { stop: 0.6 }); await step(30); if ((await rooms()).room === 'office') await actionShots('office'); }
    else { await step(120); if ((await st()).tick - lastShotTick > 300) await shot('office'); }
    return true;
  }
  // מטה המשטרה: דלת, מעלית לקומה 2, והנחת התיק אצל אלון
  if (/היכנס למטה/.test(obj)) { await enterDoor('police'); return true; }
  if (R.in && R.b === 'police') { if (/במעלית|הנח את התיק/.test(obj)) { await roomAct('evidence'); await step(300); return true; } if (a.type === 'alon_desk') { await step(60); if ((await st()).tick - lastShotTick > 150) await shot('hq'); return true; } }
  if (R.in && R.b === 'archive' && !/A\/D —/.test(obj)) {
    if (/במדף|מדף "|חדר המפות/.test(obj)) { const list = ['shelf_ships', 'map_table', 'shelf_recipes']; mini.shelf = (mini.shelf || 0) + 1; await roomAct(list[Math.min(2, mini.shelf - 1)]); await step(240); return true; }
    if (/קרא את היומן/.test(obj)) { await roomAct('read'); await step(300); return true; }
    if (/ספר המבקרים/.test(obj)) { await roomAct('guest_book'); await step(300); return true; }
    if (!/A\/D —/.test(obj)) { await step(120); return true; }
  }
  if (R.in && a.type !== 'archive_search' && !(R.b === 'port' && a.type === 'talk')) {
    // השלב כבר בחוץ: מחכים שהשיחה בפנים תיגמר, ואז יוצאים בדלת
    if (a.scene || a.intro) { await step(60); return true; }
    await leaveBuilding(); return true;
  }
  // הדיג עם נחום (m12): מטילים, מחכים למצוף, F, ומגלגלים — במקשים בלבד
  if (a.type === 'ch3_fishing' && /תפוס דג|יש דג/.test(obj)) {
    const ph = await ev(() => window.__TC3D.api('fishing').state().phase);
    if (ph !== mini.fishPh) { mini.fishPh = ph; await shot('fish-' + ph); }
    if (ph === 'aim') { await kd('action'); await step(50); await ku('action'); await step(10); }
    else if (ph === 'bite') { await press('action'); }
    else if (ph === 'fight') { await kd('action'); await step(45); await ku('action'); await step(9); }
    else if (ph === 'show') { await step(120); await shot('fish-card'); await press('action'); await step(30); }
    else await step(15);
    return true;
  }
  // ---- חידות ----
  if (/איזה מקום מתאים/.test(obj)) {
    mini.match = mini.match || { sel: 1, k: 0 };
    const m = mini.match, want = [0, 2, 4][m.k];
    await step(360); await shot('read-sentence');
    if (m.k === 0 && !m.wrong) { m.wrong = true; await press('action'); await actionShots('wrong'); return true; } // ניסיון שגוי אחד, לראות את המשוב
    await pickTo(m.sel, want, 6); m.sel = want; m.k++;
    await actionShots('match');
    return true;
  }
  let mm = obj.match(/^A\/D — בחר (מזח|שורה|מכולה)/);
  if (mm) { const [n, want] = { 'מזח': [9, 7], 'שורה': [6, 3], 'מכולה': [14, 11] }[mm[1]]; await step(240); await shot('read'); await pickTo(1, want, n); await actionShots('mark'); return true; }
  if (/^W — הבט/.test(obj)) { await step(60); await holdWhile('up', obj, 300); await shot('look-up'); return true; }
  if (/^A\/D — סובב/.test(obj)) {
    mini.ring = (mini.ring || 0) + 1;
    await step(90); await shot('ring');
    if (mini.ring === 1) await holdFor('left', Math.round((2.4 / 0.95) * 60) - 4);
    else await holdFor(mini.ring > 8 ? 'right' : 'left', 6);
    await step(100);
    return true;
  }
  if (/^W\/S — כוון/.test(obj)) {
    mini.scope = (mini.scope || 0) + 1;
    await step(60); await shot('scope');
    await holdFor(mini.scope === 1 ? 'down' : mini.scope > 4 ? 'up' : 'down', mini.scope === 1 ? 27 : 5);
    await step(120);
    return true;
  }
  mm = obj.match(/^([ADSW]) — /);
  if (mm) { await shot('lever-' + mm[1]); await holdWhile({ A: 'left', D: 'right', W: 'up', S: 'down' }[mm[1]], obj); await step(6); return true; }
  // ---- עמודי המזח: קודם עמוד לא נכון (לראות את המשוב), ואז הברזל (ch3_places.js: PIER) ----
  if (/מצא את עמוד הברזל|נסה עמוד אחר/.test(obj) && a.phase === 'mini_posts' && !a.target) {
    mini.post = (mini.post || 0) + 1;
    const x = mini.post < 2 ? 926 : 899;
    await ev((t) => window.__bot.walk(t, { stop: 0.6, max: 600, walkOnly: true }), { x, z: 1184.3 });
    await shot('post');
    if (/^F — /.test(await obj1())) { await press('action'); await actionShots('post-F'); }
    return true;
  }
  // ---- צלילה ----
  if (/צלול אל|שחה אל התיבה|עלה אל האור|צא דרך הפתח/.test(obj)) {
    const d = await ev(() => { const D = window.__TC3D.dive; if (!D || !D.p) return null; const c = D.chest && D.chest.group.position; return { p: { ...D.p }, inside: !!(D.pst && D.pst.inside), chest: c ? { x: c.x, y: c.y, z: c.z } : null, air: D.air }; });
    if (!d) { await step(60); return true; }
    if (!mini.dive) { mini.dive = 1; await step(180); await shot('dive-start'); }
    const swim = (t, o) => ev(([t, o]) => window.__bot.swim(t, o), [t, { max: 420, ...o }]);
    if (/עלה אל|צא דרך/.test(obj)) {
      if (d.inside) { await swim(HATCH_IN, { r: 0.6, ry: 0.8 }); await swim(HATCH_UP, { r: 0.8, ry: 0.6 }); }
      else await holdWhile('handbrake', obj, 420);
    } else if (!d.inside) {
      const h = Math.hypot(HATCH_UP.x - d.p.x, HATCH_UP.z - d.p.z);
      if (h > 0.9) await swim(d.p.y > HATCH_UP.y + 2 ? { ...HATCH_UP, y: HATCH_UP.y + 1 } : HATCH_UP, { r: 0.8, ry: 1.2 });
      else await swim(HATCH_IN, { r: 1, ry: 0.7 });
    } else await swim({ x: d.chest.x, y: d.chest.y + 0.9, z: d.chest.z + 0.9 }, { r: 0.9, ry: 0.9 });
    if ((await st()).tick - lastShotTick > 8 * 60) await shot('dive');
    return true;
  }
  return false;
}
const note = (text) => { console.log('    ! ' + text); return ev((t) => { window.__rec.sample(); window.__rec.cur.notes.push(t); }, text); };

// ---------- צילום ----------
const counters = {};
let lastShotTick = 0;
async function shot(tag) {
  const info = await ev(() => { window.__rec.sample(); return { key: window.__rec.cur.key, tick: window.__TC3D.state().tick }; });
  const base = `${info.key.replace('.', '_')}_${String(tag).replace(/[^\w-]+/g, '-')}`;
  counters[base] = (counters[base] || 0) + 1;
  const name = `${base}_${counters[base]}.jpg`;
  await ev(() => { for (let i = 0; i < 30; i++) window.__TC3D.render(); }); // המצלמה מתיישבת (בלי לקדם את המשחק)
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(250);
  // צעד אחד אחרי שינוי הגודל: שכבות DOM שמחשבות את גודלן בצעד (הקנה, המדים) מתעדכנות ל-1280×720
  await ev(() => { window.__TC3D.step(1); window.__TC3D.render(); window.__TC3D.render(); });
  await page.screenshot({ path: path.join(SHOTS, name), type: 'jpeg', quality: 80 });
  await page.setViewportSize({ width: 192, height: 108 });
  await ev(([name, key]) => { const s = window.__rec.steps[key]; const a = window.__TC3D.api('missions').active(); if (s) s.shots.push({ file: name, t: Math.round((window.__TC3D.state().tick - s.start) / 60), objective: a ? a.objective : '' }); }, [name, info.key]);
  lastShotTick = info.tick;
  console.log('    [צילום] ' + name);
}
// אחרי פעולה / תחילת שיחה: 1.5 שנ' ו-4 שנ' (פריים לכל צעד — המצלמה הקרובה כמו אצל שחקן)
async function actionShots(tag) {
  await step(90, true); await shot(tag + '-1s5');
  await step(150, true); await shot(tag + '-4s');
}

// ---------- השחקן ----------
async function press(k, holdTicks = 0) {
  if (!holdTicks) return tap(k);
  await ev((k) => { window.__rec.action(k + ' (החזקה)'); window.__TC3D.input.hold(k); }, k);
  await step(holdTicks);
  await ev((k) => window.__TC3D.input.release(k), k);
}
const walkStates = {}, walkSlow = {};
async function walk(t, stop, label, o = {}) {
  const key = label + ':' + Math.round(t.x / 4) + ',' + Math.round(t.z / 4);
  // מסלול שעוקף בניינים, רכבים ומים — קטע של עד 8 מ' בכל פעם. אם לא מתקדמים שש פעמים — הדרך הישנה (קו ישר, ובסוף "תקוע")
  if ((walkSlow[key] || 0) < 6) {
    const w = await ev((t) => { const p = window.__TC3D.api('player').position(); if (Math.hypot(t.x - p.x, t.z - p.z) < 3) return null; const f = window.__bot.footPath(t.x, t.z); if (f.path.length < 3) return null; const c = f.path[Math.min(7, f.path.length - 1)]; return { x: c[0], z: c[1] }; }, t);
    if (w) {
      const r = await ev(([w, o]) => window.__bot.walk(w, o), [w, { stop: 0.9, max: 260, walkOnly: !!o.walkOnly }]);
      if (r.why === 'chunk') { walkSlow[key] = (walkSlow[key] || 0) + 1; await ev(() => window.__bot.off()); }
      return { ...r, why: r.why === 'arrived' || r.why === 'chunk' ? 'chunk' : r.why };
    }
  }
  const r = await ev(([t, o]) => window.__bot.walk(t, o), [t, { stop, st: walkStates[key], max: 900, walkOnly: !!o.walkOnly }]);
  walkStates[key] = r.why === 'chunk' ? r.st : undefined;
  if (r.why === 'stuck') {
    const s = await st();
    const msg = `תקוע ברגל ב-(${Math.round(s.p.x)},${Math.round(s.p.z)}), ${Math.round(Math.hypot(t.x - s.p.x, t.z - s.p.z))} מ' מהיעד (${Math.round(t.x)},${Math.round(t.z)})`;
    console.log('    ! ' + msg);
    await shot('stuck-foot');
    await ev(([t, p]) => { const c = window.__rec.cur; c.stuck.push({ kind: 'ברגל', x: Math.round(p.x), z: Math.round(p.z), target: [Math.round(t.x), Math.round(t.z)] }); c.teleports.push({ why: 'תקוע ברגל', x: Math.round(t.x), z: Math.round(t.z) }); window.__TC3D.api('player').teleport(t.x, t.z, p.h || 0); window.__rec.lastPos = null; window.__rec.step(10); }, [t, s.p]);
  }
  return r;
}
async function exitCar() {
  if (!(await st()).vid) return true;
  await tap('use');
  for (let k = 0; k < 8 && (await st()).vid; k++) await step(30);
  await step(90);
  return !(await st()).vid;
}
async function enterVehicle(vid) {
  if ((await st()).vid === vid) return true;
  if (!(await exitCar())) return false;
  for (let k = 0; k < 28; k++) {
    { const c = (await st()).vid; if (c && c !== vid) await exitCar(); }
    const i = await ev((vid) => { const T = window.__TC3D, V = T.api('vehicles'), p = T.api('player').position(); const v = V.get(vid); if (!v) return null; const d = (V.doors ? V.doors(vid) : []).find((x) => x.role === 'driver'); return { door: d ? { x: d.x, z: d.z } : { x: v.x - Math.cos(v.heading) * 1.8, z: v.z - Math.sin(v.heading) * 1.8 }, d: Math.hypot(v.x - p.x, v.z - p.z) }; }, vid);
    if (!i) return false;
    // ההצעה "E — היכנס" כבר על המסך (סירה ליד המזח): לוחצים
    if (i.d > 4.5 && i.d < 9 && k % 2 === 0) { await tap('use'); await step(200); if ((await st()).vid === vid) return true; }
    if (i.d > 4.5) {
      const r = await walk(i.door, 1.2, 'door');
      if ((await st()).tick - lastShotTick >= SHOT_EVERY) await shot('walk');
      if (r.why === 'chunk') continue;
    }
    await tap('use');
    await step(200);
    if ((await st()).vid === vid) return true;
  }
  await note('E ליד הרכב לא הכניס אליו — נכנסנו בכוח (' + vid + ')');
  await ev((vid) => { window.__TC3D.api('player').enter(vid, true); window.__rec.step(30); }, vid);
  return (await st()).vid === vid;
}
const driveStates = {};
async function driveTo(t, o = {}) {
  const s = await st();
  const key = (o.id || '') + ':' + Math.round(t.x) + ',' + Math.round(t.z);
  let d = o.id && driveStates[key];
  // המרדף בסמטאות (m13): נוסעים אחרי האפור בדרך שלו, כמו שחקן שרואה אותו — ולא בעיקוף על הכבישים הגדולים
  if (o.chase && !s.boat) {
    const al = await ev(([p, t]) => { const P = window.__TC3D.m13path; if (!P) return null; const near = (q) => { let b = 0, d = 1e9; P.forEach((c, i) => { const e = Math.hypot(c[0] - q.x, c[1] - q.z); if (e < d) { d = e; b = i; } }); return [b, d]; }; const [i, di] = near(p), [j, dj] = near(t); return di < 35 && dj < 25 && j > i ? [[p.x, p.z], ...P.slice(i + 1, j + 1).map((c) => [c[0], c[1]]), [t.x, t.z]] : null; }, [{ x: s.p.x, z: s.p.z }, { x: t.x, z: t.z }]);
    if (al) o = { ...o, pts: al, speed: Math.min(o.speed || 30, 17) };
  }
  // מרדף: היעד זז, אבל מוני התקיעה (רוורס) נשמרים בין מנה למנה
  if (!d && o.chase && driveStates.chase) d = { pts: o.pts || roadPath({ x: s.p.x, z: s.p.z }, t), st: { ...driveStates.chase, s: 0, i: 1 } };
  if (!d) {
    const pts = o.pts || (s.boat ? await ev(([a, b]) => window.__bot.waterPath(a, b), [s.p, t]) : roadPath({ x: s.p.x, z: s.p.z }, t));
    d = { pts, st: null };
  }
  const left = Math.max(30, SHOT_EVERY - (s.tick - lastShotTick));
  const r = await ev(([pts, o]) => window.__bot.drive(pts, o), [d.pts, { ...o, pts: undefined, st: d.st, max: Math.min(o.max || left, left) }]);
  d.st = r.st;
  if (o.chase) driveStates.chase = r.st;
  if (o.id) driveStates[key] = r.why === 'chunk' ? d : undefined;
  return r;
}

// הולך / נוסע אל נקודה מחוץ למשימה (אל סמן ההתחלה)
async function goTo(t, radius) {
  const t0 = Date.now();
  while (Date.now() - t0 < 4 * 60 * 1000 && !timeUp()) {
    const s = await st();
    const d = Math.hypot(t.x - s.p.x, t.z - s.p.z);
    if (d <= radius) return true;
    if (s.vid) {
      const r = await driveTo(t, { id: 'start', stopShort: 6, slowEnd: true });
      if (s.tick - lastShotTick >= SHOT_EVERY || r.why === 'chunk') await shot('drive');
      if (r.why === 'end') { await step(60); return true; }
    } else {
      if (d > 150) { const car = await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 120, (o) => o.driver !== 'ai' && o.kind !== 'boat'), s.p); if (car && (await enterVehicle(car))) continue; }
      await walk(t, radius - 1, 'start');
      if ((await st()).tick - lastShotTick >= SHOT_EVERY) await shot('walk');
    }
  }
  return false;
}

async function playStep(id) {
  // פעולה אחת של השחקן לפי מה שעל המסך; מחזיר false כשאין משימה
  const s = await st();
  const a = s.a;
  if (!a || a.id !== id) return false;
  const obj = a.objective || '';
  // במרדף אין target — השחקן רואה את הסמן של הרכב על המפה
  const tg = a.target || (/רדוף/.test(obj) ? await ev(() => { const m = (window.__TC3D.api('ui').markers() || []).find((q) => q.id === 'm13:grey'); return m ? { x: m.x, z: m.z, radius: 6 } : null; }) : null);
  const periodic = async (tag) => { if ((await st()).tick - lastShotTick >= SHOT_EVERY) await shot(tag); };

  // כמו שחקן: כתוב "הרכב תקוע · R" — לוחצים R
  if (s.vid && s.kmh < 3 && (await ev(() => /הרכב תקוע · R/.test((document.querySelector('.tcr-hint.on') || {}).textContent || '')))) { await ev(() => window.__bot.off()); await note('הרכב תקוע — R'); await tap('radio'); await step(60); for (const k in driveStates) delete driveStates[k]; return true; }
  if (a.intro) { await step(60); await periodic('intro'); return true; }
  if (await playSpecial(a, obj, s)) return true;
  if (!NOG && /· G — (דלג|ירידה)/.test(obj) && s.vid && !mini['g' + a.stepId]) { mini['g' + a.stepId] = 1; await shot('before-G'); await note('הוצע דילוג: ' + obj); await tap('mission'); await step(180); await shot('after-G'); return true; }
  if (/החזק Q/.test(obj)) {
    await kd('lookBack'); await step(20, true); await shot('lookback');
    if (tg && s.vid) await driveTo(tg, { speed: 8, max: 120 }); else await step(120);
    await ku('lookBack'); await step(30);
    return true;
  }
  // מעקב אחרי המשאית: מרחק 30–50 מ', עוצרים כשהיא עוצרת
  if (tg && s.vid && a.type === 'tail' && !/סע אל|חנתה/.test(obj)) {
    // "זוז הצידה, אתה חוסם את המשאית" (m16 ואז m17 ברצף): יורדים 7 מ' לצד שכבר נמצאים בו (מכונה 74)
    if (/זוז הצידה|חוסם את המשאית/.test(obj)) {
      const q = await ev((t) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), me = P.position(), id = V.nearest(t.x, t.z, 12, (v) => v.id !== P.vehicle()), v = id && V.get(id); if (!v) return null; const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), rx = Math.cos(v.heading), rz = Math.sin(v.heading), k = (me.x - v.x) * rx + (me.z - v.z) * rz < 0 ? -1 : 1; return { x: me.x + rx * k * 7 - fx * 6, z: me.z + rz * k * 7 - fz * 6 }; }, tg);
      if (q) { await driveTo(q, { pts: [[s.p.x, s.p.z], [q.x, q.z]], stopShort: 2, speed: 5, max: 150 }); await ev(() => window.__bot.off()); await holdFor('down', 10); await step(120); return true; }
    }
    const d = Math.hypot(tg.x - s.p.x, tg.z - s.p.z);
    // "הוא עוצר. עבור אותו או הסתתר": נסוגים לאחור עד שרחוקים ממנו, ומחכים
    if (/הוא עוצר/.test(obj)) { await ev(() => window.__bot.off()); if (d < 56) await holdFor('down', 60); else await step(45); await periodic('tail'); return true; }
    const stop = d < 32 || (/עצר|שמור מרחק/.test(obj) && d < 60) || (/מאט/.test(obj) && d < 50);
    if (stop) { await ev(() => window.__bot.off()); if (s.kmh > 3) await holdFor('down', 20); else await step(30); }
    else await driveTo(tg, { stopShort: 34, speed: d > 80 ? 22 : d > 50 ? 15 : 9, max: 120 });
    await periodic('tail');
    return true;
  }
  // שיעור שיט: עוברים דרך השער / נוסעים לאט
  if (tg && s.boat && a.type === 'boat_lesson' && !a.need) {
    const slow = /לאט|מרינה/.test(obj) && !/עצור/.test(obj), dock = /עצור|עגון|קשור/.test(obj);
    const d = Math.hypot(tg.x - s.p.x, tg.z - s.p.z);
    if (dock) {
      if (d < 7) { await ev(() => window.__bot.off()); if (s.kmh > 4) await holdFor('down', 15); else await step(60); }
      else await driveTo(tg, { stopShort: 3, slowEnd: true, speed: d > 80 ? 16 : 5, max: 150 });
    } else {
      const k = 40 / Math.max(1, d);
      const pts = d > 80 ? await ev(([a, b]) => window.__bot.waterPath(a, b), [s.p, tg]) : [[s.p.x, s.p.z], [tg.x, tg.z]];
      pts.push([tg.x + (tg.x - s.p.x) * k, tg.z + (tg.z - s.p.z) * k]);
      await ev(([pts, o]) => window.__bot.drive(pts, o), [pts, { speed: slow ? 2.8 : /גז מלא/.test(obj) ? 24 : 10, race: !slow, max: 150 }]);
      if (/גז מלא/.test(obj)) { await kd('boost'); await ev(([pts]) => window.__bot.drive(pts, { speed: 30, race: true, max: 90 }), [pts]); await ku('boost'); }
    }
    await periodic('boat');
    return true;
  }
  if (/^F — החזק/.test(obj)) {
    await ev(() => { window.__rec.action('F (החזקה)'); window.__TC3D.input.hold('action'); });
    await actionShots('hold');
    for (let k = 0; k < 20 && /החזק|%/.test(((await st()).a || {}).objective || ''); k++) await step(30);
    await ev(() => window.__TC3D.input.release('action'));
    await step(10);
    return true;
  }
  if (/^F — /.test(obj)) {
    await shot('before-F');
    await press('action', HOLD ? 60 : 0);
    await actionShots(a.phase || 'F');
    const b = (await st()).a;
    if (b && b.objective === obj && /^F — /.test(b.objective)) { await note(`לחיצה על F לא עשתה כלום: "${obj}"`); await step(120); }
    return true;
  }
  if (/^E — /.test(obj) && !a.need) { await tap('use'); await step(90); return true; }
  if (a.need === 'foot' || a.need === 'exit') { await exitCar(); return true; }
  if (a.need === 'role' || a.need === 'vehicle' || a.needVid) {
    const vid = a.needVid || (await ev((t) => { const V = window.__TC3D.api('vehicles'), p = t || window.__TC3D.api('player').position(); return V.nearest(p.x, p.z, t ? 8 : 40); }, tg));
    if (vid) { await enterVehicle(vid); return true; }
    await note(`נדרש רכב (${a.need}) ואין רכב בסביבה: "${obj}"`);
    await step(300);
    return true;
  }
  if (a.type === 'talk') { await step(60); await periodic('talk'); return true; }
  if (a.type === 'wait_time' && !tg) {
    await step(120);
    if (/G — /.test(obj)) await tap('mission');
    await step(60);
    await periodic('wait');
    return true;
  }
  if (/^G — /.test(obj)) { await tap('mission'); await step(60); return true; }

  if (tg && Number.isFinite(tg.heading) && s.vid && /קפוץ|רמפה/.test(obj)) {
    const h = tg.heading, fx = Math.sin(h), fz = -Math.cos(h);
    if (/G — לנקודת התנופה/.test(obj)) { await tap('mission'); await step(90); await shot('runup'); }
    const p = (await st()).p;
    await ev(() => window.__TC3D.input.hold('boost'));
    const pts = [[p.x, p.z], [tg.x, tg.z], [tg.x + fx * 120, tg.z + fz * 120]];
    // צילום באוויר / ליד הרמפה
    // צילומים: בגישה, ושניים באוויר (אם המריא)
    let dst = null, air = 0;
    for (let t = 0; t < 60 * 11; t += 20) {
      const r = await ev(([pts, st]) => window.__bot.drive(pts, { speed: 45, race: true, max: 20, st }), [pts, dst]);
      dst = r.st;
      const fly = await ev(() => { const T = window.__TC3D, V = T.api('vehicles'), v = T.api('player').vehicle(); const q = v && V.telemetry(v); return !!(q && q.airborne); });
      if (t === 60 * 3) await shot('approach');
      if (fly && air < 3) { air++; await shot('air'); }
      if (((await st()).a || {}).stepId !== a.stepId) break;
    }
    await ev(() => { window.__TC3D.input.release('boost'); window.__bot.off(); });
    await step(150);
    await shot('landed');
    return true;
  }

  // בתוך החניון של הקניון: ישר לאורכו אל היציאה שממול (הכבישים לא עוברים בו)
  if (tg && s.vid && a.type === 'mall_escape' && /סע פנימה/.test(obj)) { await driveTo(tg, { pts: [[s.p.x, s.p.z], [(s.p.x + tg.x) / 2, (s.p.z + tg.z) / 2], [tg.x, tg.z]], speed: 17, race: true, max: 120 }); return true; }
  if (a.type === 'chase' && !tg) {
    // בריחה בלי יעד: נוסעים רחוק ומהר
    if (!s.vid) { const car = await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 80, (o) => o.driver !== 'ai'), s.p); if (car) await enterVehicle(car); else await step(120); return true; }
    if (!playStep.flee || Math.hypot(playStep.flee.x - s.p.x, playStep.flee.z - s.p.z) < 80) {
      const k = (playStep.fleeK = (playStep.fleeK || 0) + 1);
      const q = net.nearest(Math.max(300, Math.min(3700, s.p.x + Math.cos(k * 2.3) * 900)), Math.max(300, Math.min(3700, s.p.z + Math.sin(k * 2.3) * 900)), { maxDist: 500 });
      playStep.flee = q ? { x: q.x, z: q.z } : { x: 2000, z: 2000 };
    }
    await driveTo(playStep.flee, { id: 'flee', speed: 22, race: true, chase: true });
    await periodic('flee');
    return true;
  }

  if (tg) {
    const d = Math.hypot(tg.x - s.p.x, tg.z - s.p.z);
    if ((tg.radius || 10) <= 5) {
      const tv = await ev((t) => { const T = window.__TC3D, id = T.api('vehicles').nearest(t.x, t.z, 4); return id && id !== T.api('player').vehicle() ? id : null; }, tg);
      if (tv && /רכב|E\)/.test(obj)) {
        if (s.vid && d > 25) { await driveTo(tg, { id: 'car', stopShort: 14, slowEnd: true }); return true; }
        await enterVehicle(tv);
        return true;
      }
    }
    if (!s.vid) {
      if (d > 150 && !/ברגל/.test(obj)) {
        const car = await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 120, (o) => o.driver !== 'ai'), s.p);
        if (car && (await enterVehicle(car))) return true;
      }
      const stop = Math.max(0.5, Math.min((tg.radius || 3) * 0.3, 5));
      if (d <= stop) await step(60);
      else await walk({ x: tg.x, z: tg.z }, stop, a.stepId, { walkOnly: /בשקט/.test(obj) });
      await periodic('walk');
      return true;
    }
    // ברגל נדרש (חפץ / בדיקה) והשלב בלי need — יוצאים מהרכב כשמגיעים
    if (tg.radius <= 3 && d < 25) { await exitCar(); return true; }
    if (a.type === 'follow') {
      if (d < 55 && !/סע אל/.test(obj)) { await step(30); }
      else await driveTo(tg, { stopShort: /סע אל/.test(obj) ? 20 : 45, speed: d > 90 ? 22 : 14, max: 150 });
      await periodic('follow');
      return true;
    }
    const race = a.type === 'race' && a.phase === 'run';
    const chase = (a.type === 'chase' && !/marina|מרינה/.test(obj)) || /רדוף/.test(obj);
    if (/רדוף אחרי הרכב האפור/.test(obj)) { await ev(([lead, o]) => window.__bot.tail('m13:grey', lead, o), [roadPath({ x: s.p.x, z: s.p.z }, tg).slice(0, -1), { max: 180 }]); await periodic('chase'); return true; }
    if (a.phase === 'count') { await step(60); return true; }
    if (d <= Math.min(6, (tg.radius || 10) * 0.5) && !race && !chase) {
      await ev(() => window.__bot.off());
      await step(45);
      if (a.type === 'collect') { await actionShots('winch'); await step(60); }
      await periodic(a.phase || a.type);
      return true;
    }
    const r = await driveTo(tg, {
      id: chase ? undefined : a.stepId + (a.phase || ''), stopShort: Math.min(4, (tg.radius || 10) * 0.3),
      slowEnd: a.type === 'deliver' || a.type === 'drive_to', speed: race || chase ? 30 : 19,
      race: race || chase, chase, max: chase ? 180 : undefined,
    });
    await periodic(s.boat ? 'boat' : 'drive');
    if (r.why === 'end') await step(60);
    return true;
  }
  await step(60);
  await periodic(a.type);
  return true;
}

const summaries = [];
const probes = [];
const snap = () => ev(() => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), a = M.active(), p = P.position(), v = P.vehicle(); const RM = T.api('city').rooms(); return { id: a && a.id, step: a && a.stepId, phase: (a && a.phase) || '', need: (a && a.need) || '', intro: !!(a && a.intro), objective: a && a.objective, target: a && a.target ? { x: Math.round(a.target.x), z: Math.round(a.target.z) } : null, x: Math.round(p.x), z: Math.round(p.z), vid: v || null, inside: !!(RM && RM.inside()), retry: T.state().missions.retry || null, available: M.available().map((q) => q.id) }; });
const seenState = {};
let probeTicks = 0;
async function runProbes(id, a) {
  const here = a.stepId + (a.phase ? '/' + a.phase : '');
  for (const pr of PROBES) {
    if (pr.done || !(pr.at === here || pr.at === a.stepId) || a.intro) continue;
    seenState[pr.kind] = (seenState[pr.kind] || 0) + 1;
    if (seenState[pr.kind] < 3) continue; // נותנים למצב לרוץ קצת לפני שמפריעים
    pr.done = true;
    const t0 = (await st()).tick;
    await ev(() => { window.__rec.sample(); window.__rec.probe = true; });
    await ev(() => window.__bot.off());
    await step(30);
    const before = await snap();
    console.log(`    [בדיקה] ${pr.kind} ב-${here}`);
    await shot('probe-' + pr.kind + '-before');
    const rec = { kind: pr.kind, at: here, before };
    if (pr.kind === 'save') {
      await ev(() => window.__TC3D.save('probe'));
      await step(180);
      rec.ok = await ev(() => window.__TC3D.load('probe'));
      for (let i = 0; i < 10; i++) { await page.waitForTimeout(100); await step(30); }
      rec.loaded = await snap();
      await shot('probe-save-after');
      // אחרי טעינה המשימה לא פעילה — השחקן לוחץ G ("המשך")
      if (rec.loaded.id !== id) {
        await step(120); await shot('probe-save-prompt');
        await tap('mission'); await step(180);
        if ((await snap()).id !== id) { await note('אחרי טעינה G לא המשיך את המשימה'); await ev((id) => { window.__TC3D.api('missions').start(id); window.__TC3D.step(60); }, id); }
      }
      rec.after = await snap();
      await shot('probe-save-resumed');
      for (const k in mini) delete mini[k];
    } else if (pr.kind === 'exit') {
      await exitCar();
      const p = (await st()).p;
      const q = net.nearest(p.x + 90, p.z + 40, { maxDist: 300 }) || { x: p.x + 90, z: p.z };
      if ((await rooms()).in) await leaveBuilding();
      for (let i = 0; i < 4; i++) { await ev((t) => window.__bot.walk(t, { stop: 3, max: 600 }), { x: q.x, z: q.z }); const n = (await st()).p; if (Math.hypot(n.x - p.x, n.z - p.z) > 70) break; }
      await ev(() => window.__bot.off()); await step(120);
      rec.after = await snap();
      rec.walked = Math.round(Math.hypot(rec.after.x - before.x, rec.after.z - before.z));
      await shot('probe-exit-away');
    } else if (pr.kind === 'abort') {
      await ev(() => window.__TC3D.api('missions').abort());
      await step(240);
      rec.afterAbort = await snap();
      await shot('probe-abort');
      if ((await rooms()).in) await leaveBuilding();
      const av = await ev((id) => window.__TC3D.api('missions').available().find((m) => m.id === id) || null, id);
      rec.marker = av ? { x: av.x, z: av.z, dist: Math.round(Math.hypot(av.x - before.x, av.z - before.z)) } : null;
      if (av && av.x != null) await goTo({ x: av.x, z: av.z }, 20);
      await tap('mission'); await step(180);
      rec.after = await snap();
      if (rec.after.id !== id) { await note('אחרי abort, G בסמן לא החזיר את המשימה'); await ev((id) => { window.__TC3D.api('missions').start(id); window.__TC3D.step(60); }, id); rec.after = await snap(); }
      await shot('probe-abort-back');
      for (const k in mini) delete mini[k];
    }
    console.log('    [בדיקה] ' + JSON.stringify(rec));
    probes.push(rec);
    probeTicks += (await st()).tick - t0;
    await ev(() => { window.__rec.sample(); window.__rec.probe = false; });
    await writeReport();
    return;
  }
}
async function playMission(id) {
  console.log(`— ${id}`);
  await ev((id) => { window.__rec.mission = id; window.__rec.sample(); }, id);
  let s = await st();
  const tStart = s.tick;
  const avail = () => ev((id) => window.__TC3D.api('missions').available().find((a) => a.id === id) || null, id);
  for (const k in mini) delete mini[k];
  await leaveBuilding();
  // שחקן היה מחכה לשעה הנדרשת; כאן מזיזים את השעון (לא נספר בזמן המשימה)
  if (id === FROM && TOD[id] != null) await ev((h) => window.__TC3D.setTime(h), TOD[id]);
  let av = await avail(), waited = 0;
  while (!av && waited < 60 * 120) { await step(120); waited += 120; av = await avail(); }
  if (!av) {
    await note('המשימה לא נפתחה אחרי 2 דק׳ — נוסף כסף והותחלה בכוח');
    await ev((id) => { const T = window.__TC3D; T.api('economy').add(2000, 'test'); window.__rec.step(120); }, id);
    av = await avail();
  } else await shot('waiting');
  if (av && av.x != null && !(STEP && id === FROM)) await goTo({ x: av.x, z: av.z }, 20);
  if (STEP && id === FROM) await ev(([id, k]) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); T.api('missions').start(id, { force: true, from: k }); T.step(5); const a = T.api('missions').active(); const vid = P.vehicle(); if (a && a.target && vid) { V.teleport(vid, { x: a.target.x + 30, z: a.target.z, heading: 0 }); T.step(30); } window.__rec.lastPos = null; }, [id, STEP]);
  else { await tap('mission'); await step(10); }
  if (((await st()).a || {}).id !== id) {
    await note('G לא התחיל את המשימה — הותחלה בכוח');
    await ev((id) => { window.__TC3D.api('missions').start(id, { force: true }); window.__rec.step(10); }, id);
  }
  const tPlay = (await st()).tick; // זמן המשימה נספר מרגע שהתחילה (בלי ההמתנה לפתיחה)
  let lastKey = '', lastStep = '', stKey = '', stepTick = 0, bestD = 1e9, tries = 0, lastPk = '', fails = 0, forced = 0, guard = 0;
  while (guard++ < 3000) {
    if (timeUp()) {
      await note(`נגמרה תקרת הזמן (${MAX_MIN} דק') — ההמשך לא נבדק`);
      await ev(() => window.__bot.off());
      await shot('time-up');
      return { id, secs: Math.round(((await st()).tick - tStart) / 60), fails, forcedSteps: forced, partial: true };
    }
    s = await st();
    if (!s.a) {
      if (s.retry === id) {
        fails++;
        console.log(`    ✗ ${id} נכשלה (${fails})`);
        await step(90);
        await shot('failed');
        if (fails < 4) { await tap('mission'); await step(120); if ((await st()).a) continue; }
        await note('נכשלה ארבע פעמים / לא חזרה מ"נסה שוב" — נכפתה');
        await ev((id) => { const M = window.__TC3D.api('missions'); M.start(id, { force: true }); M.complete(); window.__rec.step(30); }, id);
        forced++;
      }
      break;
    }
    if (s.a.id !== id) { await note('משימה אחרת פעילה: ' + s.a.id); break; }
    const a = s.a;
    const k = [a.stepId, a.phase || '', a.need || '', a.intro ? 'intro' : ''].join('|');
    // "אותו מצב": שלב, phase, need והמטרה (בלי מספרים). התקרבות ליעד ב-40 מ' — התקדמות
    const sk = k + '|' + (a.type === 'race' ? String(a.objective || '').replace(/ · מקום.*/, '') : String(a.objective || '').replace(/[0-9:▰▱✓★%]+/g, '')); // במירוץ — נקודה חדשה היא התקדמות
    const dT = a.target ? Math.hypot(a.target.x - s.p.x, a.target.z - s.p.z) : 1e9;
    if (sk !== stKey) { stKey = sk; stepTick = s.tick; bestD = dT; tries = 0; }
    else if (dT < bestD - 40) { bestD = dT; stepTick = s.tick; }
    const n0 = probes.length;
    await runProbes(id, a);
    if (probes.length !== n0) { stKey = ''; lastKey = ''; continue; }
    if (k !== lastKey) {
      console.log(`    ${String(Math.round((s.tick - tPlay) / 60)).padStart(4)} שנ׳ · ${a.stepId} ${a.type}${a.phase ? '/' + a.phase : ''}${a.need ? ' need=' + a.need : ''} — "${a.objective}"`);
      const newStep = a.stepId !== lastStep;
      lastKey = k;
      await step(newStep ? 30 : 6, true);
      const tag = a.intro ? 'intro' : a.phase || a.need || a.type;
      if (newStep) { lastStep = a.stepId; await writeReport(); }
      await shot(newStep ? 'start-' + tag : tag);
      // שיחה (שמתחילה לבד) — גם אחרי 1.5 ו-4 שנ'
      if (a.type === 'talk' && !a.intro && !/^F — /.test(a.objective) && lastPk !== a.stepId) { lastPk = a.stepId; await actionShots('talk'); }
      continue;
    }
    if (s.tick - stepTick > ((dT > 200 && dT < 1e8) || /רדוף/.test(a.objective || '') ? Math.max(STUCK_S, /האפור/.test(a.objective || '') ? 900 : 240) : STUCK_S) * 60) { // המרדף ב-m13 הוא 2.6 ק"מ של סמטאות, בלי שינוי במטרה // נסיעה ארוכה בכביש מתפתל: המרחק האווירי לא תמיד קטן
      const how = tries === 0 && a.phase && /^mini/.test(a.phase) ? 'solve' : tries < 2 && a.intro ? 'advance' : 'force';
      await note(`תקוע: ${Math.round((s.tick - stepTick) / 60)} שנ' משחק באותו מצב — ${how}. שלב ${a.stepId}${a.phase ? '/' + a.phase : ''}. מטרה: "${a.objective}"`);
      await shot('STUCK');
      await ev(([how, o]) => { window.__bot.off(); const c = window.__rec.cur; c.stuck.push({ kind: 'מצב', how, objective: o }); if (how !== 'solve') c.forced = true; const M = window.__TC3D.api('missions'); if (how === 'advance') M.advance(); else M.trigger(how); window.__rec.step(60); }, [how, a.objective || '']);
      forced++; tries++;
      stepTick = (await st()).tick; if (how === 'solve') stKey = sk;
      continue;
    }
    try { await playStep(id); }
    catch (e) { await note('חריגה בבוט: ' + e.message.split('\n')[0]); await step(120); }
  }
  await ev(() => window.__bot.off());
  await step(90, true);
  await shot('done');
  // אם המשימה עדיין פעילה (חריגה) — כופים
  if ((await st()).a) { await ev(() => { window.__TC3D.api('missions').complete(); window.__rec.step(30); }); forced++; await note('המשימה לא הסתיימה — נכפתה'); }
  const secs = Math.round(((await st()).tick - tPlay - probeTicks) / 60);
  return { id, secs, fails, forcedSteps: forced };
}

function writeReport(extra = {}) {
  return ev(() => ({ steps: window.__rec.order.map((k) => window.__rec.steps[k]) })).then(({ steps }) => {
    const sec = (t) => Math.round(t / 6) / 10;
    const out = steps.map((s) => ({
      id: s.key, mission: s.mission, type: s.type, objective: s.objectives[0] || '', objectives: s.objectives, phases: s.phases,
      gameSec: sec(s.ticks), deadDriveSec: sec(s.deadDriveTicks), help: s.help, driveM: Math.round(s.driveM), walkM: Math.round(s.walkM), deadSec: sec(s.deadTicks),
      arrivedSec: s.arrived == null ? null : sec(s.arrived - s.start),
      lines: s.lines.map((l) => ({ id: l.id, who: l.who, channel: l.channel, text: l.text, startSec: sec(l.start - s.start), endSec: l.end == null ? null : sec(l.end - s.start), endedAfterArrival: s.arrived != null && (l.end == null || l.end > s.arrived) })),
      // חיובי — הדיבור נמשך אחרי ההגעה (שניות); שלילי — נגמר לפניה
      speechAfterArrivalSec: s.arrived != null && s.lines.some((l) => l.channel !== 'msg') ? sec(Math.max(...s.lines.filter((l) => l.channel !== 'msg').map((l) => l.end ?? s.start + s.ticks)) - s.arrived) : null,
      actions: s.actions, fails: s.fails, stuck: s.stuck, teleports: s.teleports, notes: s.notes, forced: s.forced, shots: s.shots,
    }));
    const missions = summaries.map((m) => {
      const mine = out.filter((s) => s.mission === m.id && !s.id.endsWith('.pre'));
      const sum = (f) => Math.round(mine.reduce((x, s) => x + f(s), 0));
      return { ...m, deadSec: sum((s) => s.deadSec), deadDriveSec: sum((s) => s.deadDriveSec), help: mine.flatMap((s) => s.help), driveM: sum((s) => s.driveM), walkM: sum((s) => s.walkM), lines: sum((s) => s.lines.length), stuck: sum((s) => s.stuck.length), teleports: sum((s) => s.teleports.length),
        summary: `${m.id}: ${m.secs} שנ' · מת ${sum((s) => s.deadSec)} שנ' · נסיעה ${sum((s) => s.driveM)} מ' · ברגל ${sum((s) => s.walkM)} מ' · שורות ${sum((s) => s.lines.length)} · כישלונות ${m.fails} · כפויים ${m.forcedSteps} · תקיעות ${sum((s) => s.stuck.length)}` };
    });
    fs.writeFileSync(path.join(SHOTS, `report_${FROM}.json`), JSON.stringify({ from: FROM, upto: UPTO, probes, ...extra, missions, steps: out }, null, 1));
    return missions;
  });
}

// הדילוג (complete) משאיר בתור את כל שיחות הסיום של המשימות שדולגו — מריצים אותן עד הסוף לפני שמתחילים למדוד,
// אחרת הן מתנגנות על המשימה הראשונה ומזייפות את המדידה
async function drainSkipped() {
  for (let k = 0; k < 400; k++) {
    const busy = await ev(() => { const T = window.__TC3D; T.step(120); return T.state().missions.comms > 0 || T.api('audio').speaking(); });
    if (!busy) break;
  }
  await ev(() => { const R = window.__rec; R.order.length = 0; R.steps = {}; R.cur = null; R.lastPos = null; R.lastTick = null; R.voices.clear(); R.seq = (window.__TC3D.events(1)[0] || { seq: 0 }).seq; });
}

// משימות המוסך והבית נכנסות לרצף אחרי הפרקים האלה והבאה בתור מחכה להן; כאן הן מדולגות (הן נבדקות ב-sequence.mjs וב-real_actions.mjs)
const SIDE_AFTER = { m05: 'h1', m10: 'g2', m15: 'g3', m19: 'h2', m20: 'g4' };
const skipMission = (id) => ev((id) => { const M = window.__TC3D.api('missions'); if (M.isDone(id)) return; M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); window.__TC3D.step(5); }, id);
const order = Array.from({ length: 30 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'));
try {
  await step(60);
  for (const id of order) {
    if (id < FROM) { await skipMission(id); if (SIDE_AFTER[id]) await skipMission(SIDE_AFTER[id]); continue; }
    if (id === FROM) {
      // נקודת פתיחה: ברכב ליד המוסך, ואחרי שהשיחות מהדילוג נגמרו
      const g = await ev(() => window.__TC3D.api('world').poi('garage_turbo'));
      const q = g && net.nearest(g.x, g.z, { maxDist: 200 });
      await ev((q) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); if (q) { let vid = P.vehicle(); if (!vid) { vid = V.spawn('sedan', { x: q.x, z: q.z, heading: q.heading || 0 }); T.step(2); P.enter(vid, true); T.step(30); } V.teleport(vid, { x: q.x, z: q.z, heading: q.heading || 0 }); } window.__rec.mission = 'skip'; T.step(60); window.__rec.order.length = 0; window.__rec.steps = {}; window.__rec.cur = null; window.__rec.lastPos = null; }, q ? { x: q.x, z: q.z, heading: q.heading || 0 } : null);
    }
    if (id === FROM) await drainSkipped();
    const r = await playMission(id);
    summaries.push(r);
    const ms = await writeReport();
    console.log('סיכום ' + ms[ms.length - 1].summary + (r.partial ? ' · חלקי' : ''));
    if (id === UPTO) break;
    if (timeUp()) break;
    if (SIDE_AFTER[id]) await skipMission(SIDE_AFTER[id]);
  }
} catch (e) {
  console.error(e);
  summaries.push({ id: 'crash', secs: 0, fails: 0, forcedSteps: 0, error: e.message });
}
const notTested = order.filter((id) => id >= FROM && id <= UPTO && !summaries.some((m) => m.id === id));
if (notTested.length) console.log('לא נבדק: ' + notTested.join(', '));
const se = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; '))).catch(() => []);
const missions = await writeReport({ systemErrors: se, consoleErrors: errors.slice(0, 20), notTested }).catch(() => []);
console.log('\n' + missions.map((m) => 'סיכום ' + m.summary).join('\n'));
console.log('שגיאות מערכת: ' + (se.join(' | ') || 'אין') + ' · שגיאות קונסול: ' + errors.length);
console.log('דוח: ' + path.join(SHOTS, `report_${FROM}.json`));
await browser.close();
await server.close?.();
process.exit(0);
